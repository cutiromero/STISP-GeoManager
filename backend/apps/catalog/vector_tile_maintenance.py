"""Rebuild missing display tiles from committed vector catalog entries."""

import logging
import threading
import time
from contextlib import contextmanager

from django.db import close_old_connections
from django.db.models import Exists, OuterRef, Q

from apps.catalog.models import DataResource, MapLayer
from apps.catalog.vector_tiles import (
    LARGE_VECTOR_FEATURE_COUNT,
    LARGE_VECTOR_SIZE_BYTES,
    prepare_vector_tiles,
)
from apps.core.storage import vector_geopackage_path
from apps.core.storage_locks import StorageLockTimeout
from apps.projects.context import ProjectScope, project_scope

logger = logging.getLogger(__name__)
SCAN_INTERVAL_SECONDS = 60
FAILURE_RETRY_SECONDS = 15 * 60


def _candidates():
    polygon = MapLayer._base_manager.filter(
        data_resource_id=OuterRef("pk"),
        project_tag_id=OuterRef("project_tag_id"),
        layer_type=MapLayer.LayerType.VECTOR,
        geometry_type=MapLayer.GeometryType.POLYGON,
        is_active=True,
    )
    return (
        DataResource._base_manager.filter(
            Q(item_count__gte=LARGE_VECTOR_FEATURE_COUNT)
            | Q(size_bytes__gte=LARGE_VECTOR_SIZE_BYTES),
            Exists(polygon),
            data_type=DataResource.DataType.VECTOR,
            status=DataResource.Status.ACTIVE,
            project_tag__is_active=True,
        )
        .exclude(storage_path="")
        .order_by("-id")
    )


def _reconcile(stop, failures):
    candidates = _candidates()
    # Close the catalog cursor before doing any GeoPackage or GDAL work.
    rows = list(candidates.values_list("pk", "project_tag_id", "updated_at"))
    seen = {pk for pk, _, _ in rows}
    for pk in failures.keys() - seen:
        del failures[pk]
    for pk, project, updated_at in rows:
        if stop.is_set():
            return
        failed_version, retry_at = failures.get(pk, (None, 0))
        if failed_version == updated_at and time.monotonic() < retry_at:
            continue
        with project_scope(ProjectScope((project,), project)):
            if not vector_geopackage_path().is_file():
                continue
            resource = candidates.filter(pk=pk, updated_at=updated_at).first()
            if resource is None:
                continue
            try:
                prepare_vector_tiles(resource, cancelled=stop.is_set)
            except StorageLockTimeout:
                continue
            except InterruptedError:
                return
            except Exception:
                failures[pk] = (updated_at, time.monotonic() + FAILURE_RETRY_SECONDS)
                logger.warning(
                    "大面图层瓦片准备失败 project=%s resource=%s",
                    project,
                    pk,
                    exc_info=True,
                )
            else:
                failures.pop(pk, None)


def _serve(stop):
    failures = {}
    while not stop.is_set():
        close_old_connections()
        try:
            _reconcile(stop, failures)
        except Exception:
            logger.exception("大面图层瓦片检查失败，下一轮重试")
        finally:
            close_old_connections()
        stop.wait(SCAN_INTERVAL_SECONDS)


@contextmanager
def maintain_vector_tiles(stop, *, enabled):
    if not enabled:
        yield
        return
    thread = threading.Thread(
        target=_serve, args=(stop,), daemon=True, name="catalog-vector-tiles"
    )
    thread.start()
    try:
        yield
    finally:
        stop.set()
        thread.join(timeout=7)
