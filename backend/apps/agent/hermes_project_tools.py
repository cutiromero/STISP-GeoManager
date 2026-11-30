"""Connect Hermes tool results to project data and knowledge services."""

from django.core.exceptions import PermissionDenied, ValidationError

from apps.knowledge.domains import DOMAINS, query_domains
from apps.knowledge.services import check_constraints
from .algorithm_catalog import compact_algorithms
from .catalog_tools import catalog_page, catalog_query, catalog_summary
from .knowledge_tools import read_source, search_sources
from .map_profiles import map_profile, require_map_read
from .project_data import brief, read_resource
from .resource_discovery import discover_resources, resolve_discoverable_resource


def execute_project_tool(name, args, user, policy, evidence):
    if name in {"search_resources", "summarize_resource_catalog"}:
        queryset = catalog_query(discover_resources(user, policy), args)
        if name == "search_resources":
            return catalog_page(queryset, args, brief)
        result = catalog_summary(queryset)
        return result, [(None, result)]

    if name == "list_compute_algorithms":
        result = compact_algorithms(user, args.get("query", "").strip())
        return result, [(None, result)]

    if name == "search_knowledge":
        query = args["query"].strip()
        if not query:
            raise ValidationError("请输入知识检索词")
        return search_sources(
            user,
            query,
            domains=query_domains(query) or list(DOMAINS),
            evidence_count=len(evidence),
            allow_documents=policy["allowDocuments"],
        )

    if name == "read_knowledge_document":
        return read_source(
            user, args, domains=list(DOMAINS), evidence_count=len(evidence)
        )

    if name == "check_knowledge_constraints":
        result = check_constraints(user, args["facts"], entry_ids=args.get("entryIds"))
        return result, [(None, result)]

    resource = resolve_discoverable_resource(user, policy, args["resourceId"])
    if not policy["allowCompare"] and any(
        item["resourceId"] is not None
        and item["resourceId"] != resource.pk
        and item["tool"] != "search_resources"
        for item in evidence
    ):
        raise PermissionDenied("跨资源读取已关闭")
    if name == "get_map_data_profile":
        require_map_read(user, resource)
        result = map_profile(resource, args)
        result.pop("limitation", None)
        result.get("colorPolicy", {}).pop("rules", None)
    else:
        result = read_resource(resource, name, args)
    return result, [(resource, result)]
