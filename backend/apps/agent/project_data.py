"""Read project resources and calculate table summaries."""

from contextlib import closing
import json
import math
import sqlite3
import time

import pandas as pd
from django.core.exceptions import PermissionDenied, ValidationError

from apps.core.storage import table_data_path, vector_geopackage_path

ROW_LIMIT = 10000
MAX_RESULT_BYTES = 24000


def brief(r):
    computed = getattr(r, "_agent_compute_result", r.is_compute_result)
    return {
        "id": r.id,
        "name": r.name,
        "dataType": r.data_type,
        "isComputeResult": computed,
        "origin": "compute_results" if computed else "uploaded_data",
        "description": r.description[:800],
    }


def _q(name):
    return '"' + name.replace('"', '""') + '"'


def frame(resource, *, limit=ROW_LIMIT):
    """Bound memory; never decode vector geometries or execute data file macros."""
    if type(limit) is not int or not 1 <= limit <= ROW_LIMIT:
        raise ValidationError("样本行数超出平台允许范围")
    if resource.data_type == "vector" or (
        resource.data_type == "table" and resource.file_format.upper() == "SQLITE"
    ):
        path = (
            vector_geopackage_path()
            if resource.data_type == "vector"
            else table_data_path("data.sqlite")
        )
        with closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True)) as db:
            started = time.monotonic()
            db.set_progress_handler(lambda: int(time.monotonic() - started > 5), 1000)
            table = resource.storage_path
            if not db.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table,)
            ).fetchone():
                raise ValidationError("数据表不可用")
            columns = [c[1] for c in db.execute(f"PRAGMA table_info({_q(table)})")]
            if resource.data_type == "vector":
                geometry = {
                    c[0]
                    for c in db.execute(
                        "SELECT column_name FROM gpkg_geometry_columns WHERE table_name=?",
                        (table,),
                    )
                }
                columns = [c for c in columns if c not in geometry]
            if len(columns) > 100:
                raise ValidationError("字段超过100个，请先在数据模块整理所需字段")
            data = pd.read_sql_query(
                f"SELECT {','.join(_q(c) for c in columns)} FROM {_q(table)} LIMIT ?",
                db,
                params=(limit + 1,),
            )
            descriptions = {}
            if db.execute(
                "SELECT 1 FROM sqlite_master WHERE name='data_columns'"
            ).fetchone():
                descriptions = dict(
                    db.execute(
                        "SELECT column_name,description FROM data_columns WHERE table_name=?",
                        (table,),
                    )
                )
    elif resource.data_type in {"table", "gene"}:
        from apps.catalog.nongeo import _resource_file_path, _read_resource_file

        path = _resource_file_path(resource)
        descriptions = {}
        if path.stat().st_size > 10 * 1024 * 1024:
            raise ValidationError("文件超过10MB，请先导入平台表格库后分析")
        if path.suffix.lower() in {".csv", ".tsv"}:
            data = pd.read_csv(
                path,
                sep="\t" if path.suffix.lower() == ".tsv" else ",",
                nrows=limit + 1,
            )
        elif path.suffix.lower() == ".xlsx":
            from openpyxl import load_workbook
            from itertools import islice

            workbook = load_workbook(
                path, read_only=True, data_only=True, keep_links=False
            )
            try:
                rows = workbook.active.iter_rows(values_only=True)
                headers = next(rows, ())
                if len(headers) > 100:
                    raise ValidationError("字段过多，请先导入平台表格库")
                data = pd.DataFrame(
                    islice(rows, limit + 1), columns=[str(c) for c in headers]
                )
            finally:
                workbook.close()
        elif path.stat().st_size <= 2 * 1024 * 1024:
            data = _read_resource_file(resource, path)
        else:
            raise ValidationError("该格式的直接解析上限为2MB，请先导入表格库")
    else:
        raise ValidationError("此类型仅支持元数据，不支持行统计")
    if len(data.columns) > 100 or data.memory_usage(deep=True).sum() > 32 * 1024 * 1024:
        raise ValidationError("数据过宽或内容过大，请缩小源数据")
    truncated = len(data) > limit
    data = data.iloc[:limit].copy()
    for column in data.columns:
        if data[column].map(lambda x: isinstance(x, bytes)).any():
            data = data.drop(columns=column)
    return data, {
        "scope": "prefix_sample" if truncated else "full",
        "truncated": truncated,
        "scannedRows": len(data),
        "rowLimit": limit,
        "fieldDescriptions": descriptions,
        "limitation": f"仅前{limit}条，不代表总体"
        if truncated
        else "完整读取；单位以字段说明为准",
    }


def filtered(data, args):
    filters = args.get("filters", [])
    if not isinstance(filters, list) or len(filters) > 8:
        raise ValidationError("最多8个结构化筛选条件")
    for f in filters:
        if (
            not isinstance(f, dict)
            or set(f) != {"field", "op", "value"}
            or f["field"] not in data.columns
        ):
            raise ValidationError("筛选字段不存在或格式无效")
        s = data[f["field"]]
        v = f["value"]
        if isinstance(v, (dict, list)) or (isinstance(v, str) and len(v) > 500):
            raise ValidationError("筛选值无效")
        if f["op"] == "eq":
            mask = s == v
        elif f["op"] == "ne":
            mask = s != v
        elif f["op"] in {"gt", "gte", "lt", "lte"}:
            if type(v) not in (int, float):
                raise ValidationError("范围筛选需要数值")
            numeric = pd.to_numeric(s, errors="coerce")
            mask = {
                "gt": numeric.gt,
                "gte": numeric.ge,
                "lt": numeric.lt,
                "lte": numeric.le,
            }[f["op"]](v)
        elif f["op"] == "contains":
            mask = s.astype(str).str.contains(str(v), regex=False, na=False)
        else:
            raise ValidationError("不支持的筛选运算")
        data = data[mask]
    return data


def clean(value):
    if isinstance(value, dict):
        return {str(k): clean(v) for k, v in value.items()}
    if isinstance(value, (tuple, list)):
        return [clean(v) for v in value]
    if hasattr(value, "item"):
        return clean(value.item())
    if value is None or (isinstance(value, float) and not math.isfinite(value)):
        return None
    if isinstance(value, (str, int, float, bool)):
        return value[:1000] if isinstance(value, str) else value
    return str(value)[:1000]


def read_resource(
    resource, name, args, *, allow_documents=False, include_guidance=False
):
    result = {
        "resource": brief(resource),
        "sourceUpdatedAt": resource.updated_at.isoformat(),
    }
    if name == "read_document":
        if not allow_documents:
            raise PermissionDenied("文档正文读取未开启")
        if resource.data_type != "document":
            raise ValidationError("请选择文档资源")
        from apps.catalog.nongeo import _resource_file_path

        path = _resource_file_path(resource)
        if path.suffix.lower() not in {".txt", ".md", ".csv"}:
            raise ValidationError("当前仅支持纯文本正文，PDF或扫描件尚不可读取")
        if path.stat().st_size > 256 * 1024:
            raise ValidationError("文档超过256KB正文读取上限")
        offset = args.get("offset", 0)
        if type(offset) is not int or not 0 <= offset <= 262144:
            raise ValidationError("正文位置无效")
        text = path.read_text(encoding="utf-8-sig")
        result.update(
            {
                "text": text[offset : offset + 6000],
                "offset": offset,
                "totalCharacters": len(text),
                "truncated": offset + 6000 < len(text),
            }
        )
    elif resource.data_type not in {"table", "vector", "gene"}:
        if name != "describe_resource":
            raise ValidationError("此类型只支持元数据读取")
        result.update(
            {
                "format": resource.file_format,
                "extent": resource.spatial_extent,
                "crs": resource.coordinate_system,
                "itemCount": resource.item_count,
                "contentRead": False,
            }
        )
        if resource.data_type == "raster":
            # The map's display product may differ from the source that compute
            # freezes. Keep the display cache distinct from actual input facts.
            from apps.compute.data import candidate
            from apps.raster.services.profile import get_raster_profile
            from apps.compute.packages import ComputeError
            from rasterio.errors import RasterioError

            profile = get_raster_profile(resource)
            result["mapDisplayMetadata"] = {
                "source": "map_display_profile",
                "extent": result.pop("extent"),
                "coordinateSystem": result.pop("crs"),
                "note": "地图显示资料，可能经过地图渲染处理；不是计算输入的尺寸和坐标系。",
            }
            if profile:
                metadata = profile.get("raster", {}).get("metadata", {})
                result["mapDisplayMetadata"].update(
                    {
                        "size": metadata.get("size", []),
                        "driver": metadata.get("driver", ""),
                        "coordinateSystem": metadata.get("coordinateSystem", ""),
                        "bands": [
                            {
                                key: band.get(key)
                                for key in ("band", "type", "min", "max", "isInteger")
                            }
                            for band in metadata.get("bands", [])[:32]
                        ],
                    }
                )
            try:
                actual = candidate(resource, raster_metadata=True)
            except (ComputeError, RasterioError, OSError):
                result["computeInput"] = {
                    "available": False,
                    "detail": "实际计算源文件尚不可读取，计算输入规格未知；地图显示元信息不能替代，请核查资源处理状态。",
                }
                result["crs"] = ""
            else:
                result["computeInput"] = {
                    "available": True,
                    "bands": actual["bands"],
                    "crs": actual["crs"],
                    "source": "actual_compute_input_file",
                }
                result["crs"] = actual["crs"]
                result["rasterMetadata"] = actual["rasterMetadata"]
    else:
        data, info = frame(resource)
        data = filtered(data, args)
        result.update(info)
        result.update({"filters": args.get("filters", []), "matchedRows": len(data)})
        fields = args.get("fields", list(data.columns)[:12])
        if (
            not isinstance(fields, list)
            or len(fields) > 12
            or any(not isinstance(f, str) or f not in data.columns for f in fields)
        ):
            raise ValidationError("字段不存在或超过12个")
        if name == "describe_resource":
            result["fields"] = [
                {
                    "name": str(c),
                    "type": str(data[c].dtype),
                    "description": info["fieldDescriptions"].get(c, ""),
                }
                for c in data.columns
            ]
        elif name == "read_rows":
            result["rows"] = data[fields].head(30).to_dict(orient="records")
            result["sampleRows"] = min(30, len(data))
        elif name == "summarize_data":
            stats = []
            for f in fields:
                s = data[f]
                numeric = pd.to_numeric(s, errors="coerce")
                entry = {
                    "field": f,
                    "count": len(s),
                    "validCount": int(s.notna().sum()),
                    "missingCount": int(s.isna().sum()),
                    "numericCount": int(numeric.notna().sum()),
                }
                if numeric.notna().any():
                    entry.update(
                        {
                            "sum": numeric.sum(),
                            "mean": numeric.mean(),
                            "min": numeric.min(),
                            "max": numeric.max(),
                            "stdSample": numeric.std(),
                        }
                    )
                entry["frequencies"] = [
                    {"value": str(k), "count": int(v)}
                    for k, v in s.value_counts(dropna=False).head(10).items()
                ]
                stats.append(entry)
            result["statistics"] = stats
        elif name == "aggregate_data":
            group, field, metric = (
                args.get("groupBy"),
                args.get("field"),
                args.get("metric", "count"),
            )
            if (
                not isinstance(group, str)
                or group not in data.columns
                or metric not in {"count", "sum", "mean", "min", "max"}
            ):
                raise ValidationError("分组字段或统计方法无效")
            if metric == "count":
                values = data.groupby(group, dropna=False, sort=True).size()
            else:
                if not isinstance(field, str) or field not in data.columns:
                    raise ValidationError("统计字段无效")
                values = (
                    pd.to_numeric(data[field], errors="coerce")
                    .groupby(data[group], dropna=False, sort=True)
                    .agg(metric)
                )
            result.update(
                {
                    "groupBy": group,
                    "field": field,
                    "metric": metric,
                    "groupsTruncated": len(values) > 50,
                    "groups": [
                        {"group": k, "value": v} for k, v in values.head(50).items()
                    ],
                }
            )
    if not include_guidance:
        result.pop("limitation", None)
        if "mapDisplayMetadata" in result:
            result["mapDisplayMetadata"].pop("note", None)
        if "computeInput" in result and not result["computeInput"]["available"]:
            result["computeInput"]["detail"] = "实际计算源文件暂不可读取"
    result = clean(result)
    if len(json.dumps(result, ensure_ascii=False).encode()) > MAX_RESULT_BYTES:
        raise ValidationError("工具结果过大，请减少字段或缩小筛选范围")
    return result
