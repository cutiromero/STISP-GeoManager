import type { ResourceListItem } from "../types";

export function resourceFixture(
  overrides: Partial<ResourceListItem> = {},
): ResourceListItem {
  return {
    id: 7,
    name: "测试资源",
    code: "test-resource",
    dataType: "vector",
    spatialClass: "spatial",
    domainType: "vector",
    category: null,
    categoryPath: [],
    classificationStatus: "classified",
    availableViews: ["map", "table", "metadata"],
    defaultView: "map",
    source: "测试",
    provider: "测试",
    dataDate: null,
    spatialExtent: "",
    coordinateSystem: "EPSG:4326",
    fileFormat: "GPKG",
    description: "",
    qualityNote: "",
    sizeBytes: 0,
    itemCount: 0,
    status: "active",
    isQueryable: true,
    isRenderable: true,
    updatedAt: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}
