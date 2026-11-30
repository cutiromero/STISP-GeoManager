import geopandas as gpd
from shapely.geometry import box

from apps.catalog.models import DataResource, VectorDataset
from apps.ecology import glacier_inventory
from apps.projects.features import set_feature

from tests.integration.test_ecology_monitoring import setup_monitor

__all__ = ["setup_monitor"]

SUMMARY = "/api/ecology/monitoring/glacier-inventory/"


def test_rgi_inventory_scope_filter_and_outline_budget(
    client, setup_monitor, tmp_path, monkeypatch
):
    admin, reader, project, other, feature, resource, _, _ = setup_monitor
    config = {
        "title": "冰川遥感监测",
        "source": "remote_sensing_products",
        "scenes": ["glacier"],
        "initialView": {"center": [72, 38], "zoom": 3, "regionZoom": 8},
    }
    set_feature(admin, feature, project=project, enabled=True, config=config)
    set_feature(admin, feature, project=other, enabled=True, config=config)
    path = tmp_path / "vector.gpkg"
    gpd.GeoDataFrame(
        {
            "rgi_id": ["west", "east", "remote"],
            "glac_name": ["示例冰川", None, None],
            "area_km2": [1.4, 2, 3],
            "src_date": ["2002-07-10", None, None],
            "surge_type": [3, 0, 3],
        },
        geometry=[
            box(179.1, 65, 179.2, 65.1),
            box(-179.2, 65, -179.1, 65.1),
            box(-168.2, 65, -168.1, 65.1),
        ],
        crs="EPSG:4326",
    ).to_file(path, layer=resource.storage_path, driver="GPKG")
    monkeypatch.setattr(glacier_inventory, "vector_geopackage_path", lambda: path)
    metadata = {
        "datasetDoi": glacier_inventory.DATASET_DOI,
        "regionCode": "10",
        "surgeTypeCounts": {"0": 1, "3": 2},
    }
    VectorDataset.objects.create(
        project_tag=project,
        resource=resource,
        feature_count=3,
        bounds=[-179.2, 65, 179.2, 65.1],
        import_summary=metadata,
    )
    unrelated = DataResource.objects.create(
        project_tag=project, code="unrelated", name="普通矢量", data_type="vector"
    )
    VectorDataset.objects.create(project_tag=project, resource=unrelated)
    outside = DataResource.objects.create(
        project_tag=other, code="other-rgi", name="其他项目", data_type="vector"
    )
    VectorDataset.objects.create(
        project_tag=other, resource=outside, feature_count=3, import_summary=metadata
    )

    def read(url=SUMMARY, **query):
        return client.get(url, query, HTTP_X_PROJECT_ID=str(project.pk))

    def outlines(resource_id=resource.pk, **query):
        return read(
            f"{SUMMARY}{resource_id}/outlines/",
            **{"bbox": "178,64,182,66", **query},
        )

    client.force_login(reader)
    assert read().json()["regions"] == [
        {
            "resourceId": resource.pk,
            "name": resource.name,
            "code": "10",
            "bounds": [-179.2, 65, 179.2, 65.1],
            "outlineCount": 3,
            "evidenceCounts": [1, 0, 0, 2],
        }
    ]
    both = outlines().json()
    assert {item["id"] for item in both["outlines"]["features"]} == {"west", "east"}
    assert both["limited"] is False
    only_observed = outlines(surgeType=3).json()["outlines"]["features"]
    assert len(only_observed) == 1
    assert only_observed[0]["properties"]["glac_name"] == "示例冰川"
    assert outlines(bbox="-180,-90,180,90").status_code == 400
    assert outlines(surgeType=5).status_code == 400
    assert outlines(resource_id=outside.pk).status_code == 404
    monkeypatch.setattr(glacier_inventory, "MAX_OUTLINES", 1)
    assert outlines().json()["limited"] is True
    resource.owner_only = True
    resource.save(update_fields=["owner_only"])
    assert read().json()["regions"] == []
    assert outlines().status_code == 404
    set_feature(admin, feature, project=project, enabled=False)
    assert read().status_code == 403
