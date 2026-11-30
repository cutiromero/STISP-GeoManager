"""Read registered RGI 7.0 outlines for the glacier monitoring dashboard."""

from math import isfinite

from django.core.exceptions import PermissionDenied, ValidationError
from django.http import Http404

from apps.catalog.models import DataResource, VectorDataset
from apps.core.storage import validate_vector_layer_name, vector_geopackage_path
from apps.projects.context import selected_project_id
from apps.projects.models import Project

from .monitoring import configured_scenes, visible_resources

DATASET_DOI = "10.5067/F6JMOVY5NAVZ"
EVIDENCE = ("无跃动证据", "可能跃动", "大概率跃动", "已观测到跃动")
REGION_CODES = {f"{index:02d}" for index in range(1, 20)}
MAX_LONGITUDE_SPAN = 16
MAX_LATITUDE_SPAN = 10
MAX_OUTLINES = 750
MAX_VERTICES = 150_000
OUTLINE_FIELDS = ["rgi_id", "glac_name", "area_km2", "src_date", "surge_type"]


def inventory_datasets(user):
    project = Project.objects.get(pk=selected_project_id(), is_active=True)
    if "glacier" not in configured_scenes(project):
        raise PermissionDenied("当前项目尚未配置冰川监测场景")
    resources = visible_resources(
        user, DataResource.objects.filter(data_type="vector").values("pk")
    )
    return VectorDataset.objects.filter(
        project_tag=project,
        resource__in=resources,
        normalized_epsg=4326,
        import_summary__datasetDoi=DATASET_DOI,
    )


def inventory_summary(user):
    regions = []
    for row in inventory_datasets(user).values(
        "resource_id", "resource__name", "bounds", "feature_count", "import_summary"
    ):
        summary = row["import_summary"]
        counts = summary.get("surgeTypeCounts")
        code = summary.get("regionCode")
        if not isinstance(code, str) or code not in REGION_CODES:
            continue
        if not isinstance(counts, dict):
            continue
        values = [counts.get(str(i), 0) for i in range(len(EVIDENCE))]
        if any(type(value) is not int or value < 0 for value in values):
            continue
        if sum(values) != row["feature_count"]:
            continue
        regions.append(
            {
                "resourceId": row["resource_id"],
                "name": row["resource__name"],
                "code": code,
                "bounds": row["bounds"],
                "outlineCount": row["feature_count"],
                "evidenceCounts": values,
            }
        )
    return {
        "doi": DATASET_DOI,
        "evidenceLabels": EVIDENCE,
        "regions": sorted(
            regions, key=lambda region: (region["code"], region["resourceId"])
        ),
    }


def parse_viewport(query):
    try:
        west, south, east, north = map(float, query["bbox"].split(","))
        surge = int(query["surgeType"]) if "surgeType" in query else None
    except (KeyError, ValueError) as error:
        raise ValidationError("请提供有效的 WGS84 视窗与跃动证据等级") from error
    if (
        not all(map(isfinite, (west, south, east, north)))
        or not (-180 <= west < 180 and west < east <= 196)
        or not (-90 <= south < north <= 90)
        or east - west > MAX_LONGITUDE_SPAN
        or north - south > MAX_LATITUDE_SPAN
        or (surge is not None and not 0 <= surge < len(EVIDENCE))
    ):
        raise ValidationError("请缩小查询范围并选择有效的跃动证据等级")
    bounds = [(west, south, min(east, 180), north)]
    if east > 180:
        bounds.append((-180, south, east - 360, north))
    return bounds, surge


def inventory_outlines(user, resource_id, query):
    bounds, surge = parse_viewport(query)
    layer = (
        inventory_datasets(user)
        .filter(resource_id=resource_id)
        .values_list("resource__storage_path", flat=True)
        .first()
    )
    if layer is None:
        raise Http404("当前项目没有可访问的冰川轮廓")
    return read_outlines(
        vector_geopackage_path(), validate_vector_layer_name(layer), bounds, surge
    )


def read_outlines(path, layer, bounds, surge):
    import pyogrio
    from shapely import get_num_coordinates

    features = []
    vertices = 0
    seen = set()
    width = sum(east - west for west, _, east, _ in bounds)
    for bbox in bounds:
        frame = pyogrio.read_dataframe(
            path,
            layer=layer,
            bbox=bbox,
            where=f"surge_type = {surge:d}" if surge is not None else None,
            columns=OUTLINE_FIELDS,
            datetime_as_string=True,
            max_features=MAX_OUTLINES + 1,
        )
        frame.geometry = frame.geometry.simplify(width / 6000, preserve_topology=True)
        for feature, coordinate_count in zip(
            frame.iterfeatures(), get_num_coordinates(frame.geometry), strict=True
        ):
            properties = feature["properties"]
            identity = properties["rgi_id"]
            if identity in seen:
                continue
            vertices += coordinate_count
            if len(features) == MAX_OUTLINES or vertices > MAX_VERTICES:
                return _outline_payload(features, limited=True)
            seen.add(identity)
            feature["id"] = identity
            features.append(feature)
    return _outline_payload(features, limited=False)


def _outline_payload(features, *, limited):
    return {
        "outlines": {"type": "FeatureCollection", "features": features},
        "limited": limited,
    }
