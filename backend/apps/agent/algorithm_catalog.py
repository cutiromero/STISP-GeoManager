"""Discover published compute algorithms for the current project."""

import re

from django.db.models import Q


def algorithm_list(user, search="", version_ids=None):
    from apps.compute.services import allowed_algorithms, agent_algorithm_allowed
    from apps.compute.access import project_id, permission
    from apps.compute.models import AlgorithmVersion

    project = project_id()
    eligible_versions = AlgorithmVersion.objects.filter(status="published").filter(
        Q(manifest__agent__enabled=True) | Q(manifest__agent__enabled__isnull=True)
    )
    if version_ids is not None:
        eligible_versions = eligible_versions.filter(pk__in=version_ids)
    query = (
        allowed_algorithms()
        .filter(enabled=True, versions__in=eligible_versions)
        .prefetch_related("versions")
        .distinct()
        .order_by("name", "id")
    )
    terms = re.split(r"[\s,，、;；/]+", search.strip()) if search.strip() else []
    if version_ids is not None:
        query = query.filter(versions__id__in=version_ids)
    if terms:
        matches = Q()
        for term in terms:
            matches |= (
                Q(name__icontains=term)
                | Q(description__icontains=term)
                | Q(identifier__icontains=term)
            )
        query = query.filter(matches)
    found = list(query[:51])
    manage = permission(user, "manage_algorithms")
    items = []
    for algorithm in found[:50]:
        versions = []
        for version in algorithm.versions.all():
            if (
                not agent_algorithm_allowed(version)
                or version.status != "published"
                or (version_ids is not None and version.id not in version_ids)
            ):
                continue
            manifest = version.manifest or {}
            versions.append(
                {
                    "id": version.id,
                    "version": version.version,
                    "status": version.status,
                    "manifest": manifest,
                    "description": manifest.get("description", ""),
                    "inputs": [
                        {
                            key: item.get(key)
                            for key in (
                                "key",
                                "label",
                                "kind",
                                "required",
                                "minBands",
                                "geometryTypes",
                            )
                            if key in item
                        }
                        for item in manifest.get("inputs", [])[:32]
                    ],
                    "parameters": [
                        {
                            key: item.get(key)
                            for key in (
                                "key",
                                "label",
                                "type",
                                "required",
                                "default",
                                "choices",
                                "min",
                                "max",
                            )
                            if key in item
                        }
                        for item in manifest.get("parameters", [])[:64]
                    ],
                    "agentEnabled": agent_algorithm_allowed(version),
                }
            )
        if not versions:
            continue
        items.append(
            {
                "id": algorithm.id,
                "projectTagId": algorithm.project_tag_id,
                "identifier": algorithm.identifier,
                "name": algorithm.name,
                "description": algorithm.description[:800],
                "category": algorithm.category,
                "author": algorithm.author,
                "canManage": manage and algorithm.project_tag_id == project,
                "versions": versions,
            }
        )
    return {
        "items": items,
        "projectTagId": project,
        "query": search,
        "truncated": len(found) > 50,
    }


def compact_algorithms(user, query, version_ids=None):
    result = algorithm_list(user, query, version_ids=version_ids)
    return {
        "items": [
            {
                "name": row["name"][:120],
                "identifier": row["identifier"],
                "description": row["description"][:180],
                "versions": [
                    {"id": version["id"], "version": version["version"]}
                    for version in row["versions"][:3]
                ],
            }
            for row in result["items"][:6]
        ],
        "truncated": result["truncated"] or len(result["items"]) > 6,
    }
