"""Resolve project-bound platform page links."""

from django.core.exceptions import ValidationError

PAGES = {
    "business_flows": ("打开业务流", "/business-flows"),
    "map": ("打开地理工作台", "/map"),
    "resources": ("打开数据资源", "/resources/catalog"),
    "compute": ("打开计算中心", "/compute"),
    "knowledge": ("打开知识库", "/resources/knowledge-base"),
}


def platform_page_link(project_id, page):
    if page not in PAGES:
        raise ValidationError("请选择地图、数据资源、计算中心、知识库或业务流")
    title, path = PAGES[page]
    return {
        "page": page,
        "title": title,
        "projectId": project_id,
        "url": f"{path}?projectTagId={project_id}",
    }
