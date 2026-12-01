import threading
from unittest.mock import Mock

import pytest

from apps.catalog import vector_tile_maintenance as maintenance
from apps.catalog.models import DataResource, MapLayer
from apps.core.storage_locks import StorageLockTimeout
from apps.projects.context import selected_project_id
from apps.projects.models import Project


def register(project, code, *, count=1500, size=0, status="active", geometry="polygon"):
    resource = DataResource.objects.create(
        project_tag=project,
        name=code,
        code=code,
        data_type="vector",
        storage_path=code,
        status=status,
        item_count=count,
        size_bytes=size,
    )
    MapLayer.objects.create(
        project_tag=project,
        name=code,
        code=code,
        data_resource=resource,
        layer_type="vector",
        geometry_type=geometry,
    )
    return resource


@pytest.mark.django_db
@pytest.mark.efficiency
def test_reconcile_finds_committed_large_polygon_imports_in_their_source_projects(
    monkeypatch, tmp_path
):
    first = Project.objects.create(name="First", code="tile-first")
    second = Project.objects.create(name="Second", code="tile-second")
    archived = Project.objects.create(name="Archived", code="tile-old", is_active=False)
    by_count = register(first, "by-count")
    by_size = register(second, "by-size", count=610, size=2 * 1024 * 1024)
    register(first, "small", count=1499)
    register(first, "inactive", status="inactive")
    register(first, "line", geometry="line")
    register(archived, "archived-project")
    gpkg = tmp_path / "source.gpkg"
    gpkg.touch()
    monkeypatch.setattr(maintenance, "vector_geopackage_path", lambda: gpkg)
    built = []
    build = Mock(
        side_effect=lambda resource, **_: built.append(
            (selected_project_id(), resource.pk)
        )
    )
    monkeypatch.setattr(maintenance, "prepare_vector_tiles", build)

    maintenance._reconcile(threading.Event(), {})

    assert built == [(second.pk, by_size.pk), (first.pk, by_count.pk)]


@pytest.mark.django_db
@pytest.mark.efficiency
def test_reconcile_retries_lock_contention_and_retries_failed_updated_sources(
    monkeypatch, tmp_path
):
    project = Project.objects.create(name="Project", code="tile-retry")
    resource = register(project, "retry")
    path = tmp_path / "source.gpkg"
    path.touch()
    monkeypatch.setattr(maintenance, "vector_geopackage_path", lambda: path)
    build = Mock(side_effect=[StorageLockTimeout, ValueError, None])
    monkeypatch.setattr(maintenance, "prepare_vector_tiles", build)
    stop = threading.Event()
    failures = {}

    maintenance._reconcile(stop, failures)
    assert failures == {}
    maintenance._reconcile(stop, failures)
    assert resource.pk in failures
    maintenance._reconcile(stop, failures)
    assert build.call_count == 2
    resource.save(update_fields=["updated_at"])
    maintenance._reconcile(stop, failures)
    assert build.call_count == 3
    assert failures == {}
