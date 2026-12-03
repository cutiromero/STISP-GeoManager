import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  cloneDefaultGroupSymbolization,
  cloneDefaultRasterSymbolization,
  cloneDefaultVectorSymbolization,
} from "../symbolization";
import type {
  DataResource,
  SavedWorkspaceLayer,
  SavedWorkspaceLayerGroup,
} from "../types";
import type { AppNotification } from "./workspaceNotifications";
import { restoreWorkspaceGroups } from "./workspaceRestore";

const { mockApi } = vi.hoisted(() => ({
  mockApi: {
    resourceProfile: vi.fn(),
    queryResource: vi.fn(),
    renderRaster: vi.fn(),
    renderRasterAsync: vi.fn(),
    rasterJob: vi.fn(),
  },
}));

vi.mock("../api/client", () => ({
  api: mockApi,
}));

function makeResource(overrides: Partial<DataResource> = {}): DataResource {
  return {
    id: 1,
    name: "测试资源",
    code: "test-resource",
    dataType: "vector",
    category: null,
    source: "测试来源",
    provider: "测试单位",
    dataDate: null,
    spatialExtent: "80,40,85,45",
    coordinateSystem: "EPSG:4326",
    fileFormat: "GPKG",
    description: "",
    qualityNote: "",
    status: "active",
    isQueryable: true,
    isRenderable: true,
    updatedAt: "2026-01-01",
    ...overrides,
  };
}

function makeGroup(children: SavedWorkspaceLayer[]): SavedWorkspaceLayerGroup {
  return {
    id: "group-1",
    name: "测试图层组",
    sourceResource: children[0]?.sourceResource ?? makeResource(),
    visible: true,
    summary: "测试",
    createdAt: "2026-01-01T00:00:00.000Z",
    metadata: {},
    symbolization: cloneDefaultGroupSymbolization(),
    children,
  };
}

function makeSavedVectorLayer(
  overrides: Partial<SavedWorkspaceLayer> = {},
): SavedWorkspaceLayer {
  return {
    id: "vector-1",
    name: "矢量图层",
    layerType: "vector",
    sourceResource: makeResource(),
    geometryType: "Point",
    visible: true,
    summary: "10/10 条",
    metadata: {},
    symbolization: cloneDefaultVectorSymbolization(),
    fields: [],
    query: {
      attributeFilters: [],
      spatialFilter: null,
    },
    ...overrides,
  };
}

function makeSavedRasterLayer(
  overrides: Partial<SavedWorkspaceLayer> = {},
): SavedWorkspaceLayer {
  return {
    id: "raster-1",
    name: "栅格图层",
    layerType: "raster",
    sourceResource: makeResource({ dataType: "raster", name: "栅格资源" }),
    geometryType: "Raster",
    visible: true,
    summary: "XYZ 瓦片已就绪",
    metadata: {},
    symbolization: cloneDefaultRasterSymbolization(),
    fields: [],
    tileUrl: "/api/raster/tiles/7/hash/{z}/{x}/{y}.png",
    rasterDatasetId: 7,
    rasterLayerId: 9,
    renderStatus: "ready",
    renderProgress: 100,
    renderMessages: [],
    ...overrides,
  };
}

const notification = {
  warning: vi.fn(),
} as unknown as AppNotification;

describe("restoreWorkspaceGroups", () => {
  it("restores the default group opacity for a partial engineering snapshot", async () => {
    const legacy = makeGroup([]);
    legacy.isManual = true;
    legacy.symbolization = {} as SavedWorkspaceLayerGroup["symbolization"];
    const result = await restoreWorkspaceGroups({
      savedGroups: [legacy],
      canQueryData: true,
      canLoadVectorLayer: true,
      canLoadRasterLayer: true,
      queryResultLimit: 30000,
      notification,
    });
    expect(result.groups[0]?.symbolization.opacity).toBe(100);
  });

  it("defers a large unfiltered saved layer until the final map viewport", async () => {
    const resource = makeResource({ sizeBytes: 10, itemCount: 1 });
    mockApi.resourceProfile.mockResolvedValue({
      resource: { ...resource, sizeBytes: 3706880, itemCount: 541 },
      fields: [],
      featureCount: 541,
      geometryType: "Polygon",
      bounds: [95, 35, 96, 36],
    });
    const result = await restoreWorkspaceGroups({
      savedGroups: [
        makeGroup([
          makeSavedVectorLayer({
            sourceResource: resource,
            metadata: { 视野查询键: "stale", 视野刷新时间: Date.now() },
          }),
        ]),
      ],
      canQueryData: true,
      canLoadVectorLayer: true,
      canLoadRasterLayer: true,
      queryResultLimit: 30000,
      notification,
    });
    expect(mockApi.queryResource).not.toHaveBeenCalled();
    expect(result.groups[0].children[0]).toMatchObject({
      viewportOnly: true,
      sourceResource: { sizeBytes: 3706880, itemCount: 541 },
      geojson: { features: [] },
      metadata: { 视野查询键: "", 视野刷新时间: 0 },
    });
  });
  it("restores a prepared pipeline without downloading full GeoJSON", async () => {
    const preview = {
      revision: "0".repeat(24),
      tileUrl: "/api/tile/{z}/{x}/{y}.pbf",
      sourceLayer: "features",
      minZoom: 0,
      maxZoom: 10,
      bounds: [-180, -80, 180, 80],
      clustered: false,
      featureCount: 3318,
    };
    mockApi.resourceProfile.mockResolvedValue({
      fields: [],
      featureCount: 3318,
      geometryType: "LineString",
      bounds: preview.bounds,
      vectorTiles: preview,
    });
    const result = await restoreWorkspaceGroups({
      savedGroups: [
        makeGroup([
          makeSavedVectorLayer({
            query: { attributeFilters: [], spatialFilter: null },
          }),
        ]),
      ],
      canQueryData: true,
      canLoadVectorLayer: true,
      canLoadRasterLayer: true,
      queryResultLimit: 30000,
      notification,
    });
    expect(result.issues).toEqual([]);
    expect(result.groups[0]!.children[0]).toMatchObject({
      vectorTiles: preview,
      metadata: { 加载方式: "分级矢量瓦片" },
      geojson: { features: [] },
    });
    expect(mockApi.queryResource).not.toHaveBeenCalled();
  });
  beforeEach(() => {
    mockApi.resourceProfile.mockReset();
    mockApi.queryResource.mockReset();
    mockApi.renderRaster.mockReset();
    mockApi.renderRasterAsync.mockReset();
    mockApi.rasterJob.mockReset();
  });

  it("reports skipped vector layers when query metadata is missing", async () => {
    const result = await restoreWorkspaceGroups({
      savedGroups: [makeGroup([makeSavedVectorLayer({ query: undefined })])],
      canQueryData: true,
      canLoadVectorLayer: true,
      canLoadRasterLayer: true,
      queryResultLimit: 30000,
      notification,
    });

    expect(result.groups).toEqual([]);
    expect(result.issues).toEqual([
      expect.objectContaining({
        layerName: "矢量图层",
        reason: "缺少原始查询条件",
        action: "skipped",
      }),
    ]);
  });

  it("reports skipped vector layers when the original resource query fails", async () => {
    mockApi.resourceProfile.mockRejectedValue(new Error("原始资源不存在"));

    const result = await restoreWorkspaceGroups({
      savedGroups: [makeGroup([makeSavedVectorLayer()])],
      canQueryData: true,
      canLoadVectorLayer: true,
      canLoadRasterLayer: true,
      queryResultLimit: 30000,
      notification,
    });

    expect(result.groups).toEqual([]);
    expect(result.issues).toEqual([
      expect.objectContaining({
        layerName: "矢量图层",
        reason: "原始资源不存在",
        action: "skipped",
      }),
    ]);
  });

  it("does not expose legacy categorical tiles when original raster validation fails", async () => {
    mockApi.resourceProfile.mockRejectedValue(new Error("栅格资源已停用"));

    const result = await restoreWorkspaceGroups({
      savedGroups: [
        makeGroup([
          makeSavedRasterLayer({
            rasterKind: "categorical",
            tileUrl: "/api/raster/tiles/7/v3-style/{z}/{x}/{y}.png?rv=3",
          }),
        ]),
      ],
      canQueryData: true,
      canLoadVectorLayer: true,
      canLoadRasterLayer: true,
      queryResultLimit: 30000,
      notification,
    });

    expect(result.groups).toHaveLength(1);
    expect(result.groups[0].children).toHaveLength(1);
    expect(result.groups[0].children[0]).toMatchObject({
      layerType: "raster",
      tileUrl: undefined,
      renderStatus: "failed",
      renderProgress: 0,
    });
    expect(result.issues).toEqual([
      expect.objectContaining({
        layerName: "栅格图层",
        reason: "栅格资源已停用",
        action: "restored-with-warning",
      }),
    ]);
  });

  it.each(["default", "custom"] as const)(
    "renders a new agent raster map without a saved tile URL (%s)",
    async (rulesMode) => {
      const symbolization = cloneDefaultRasterSymbolization();
      if (rulesMode === "custom") {
        symbolization.mode = "unique";
        symbolization.uniqueValues = [
          { value: 1, color: "#cc7722", label: "矿物" },
        ];
      } else {
        Reflect.deleteProperty(symbolization, "opacity");
      }
      mockApi.resourceProfile.mockResolvedValue({
        raster: { id: 7, mapLayerId: 9, rasterKind: "imagery" },
      });
      mockApi.renderRasterAsync.mockResolvedValue({
        status: "ready",
        result: {
          datasetId: 7,
          tileUrl: "/api/raster/tiles/7/new/{z}/{x}/{y}.png?rv=4",
          rules: symbolization,
        },
      });
      const result = await restoreWorkspaceGroups({
        savedGroups: [
          makeGroup([
            makeSavedRasterLayer({
              tileUrl: undefined,
              rasterRulesMode: rulesMode,
              symbolization,
            }),
          ]),
        ],
        canQueryData: true,
        canLoadVectorLayer: true,
        canLoadRasterLayer: true,
        queryResultLimit: 30000,
        notification,
      });
      expect(result.issues).toEqual([]);
      expect(mockApi.renderRasterAsync).toHaveBeenCalledWith({
        datasetId: 7,
        layerId: 9,
        rules: symbolization,
        rulesMode,
      });
      expect(result.groups[0].children[0]).toMatchObject({
        tileUrl: "/api/raster/tiles/7/new/{z}/{x}/{y}.png?rv=4",
        rasterRulesMode: rulesMode,
        rasterKind: rulesMode === "custom" ? "categorical" : "imagery",
      });
      expect(
        result.groups[0].children[0].symbolization.opacity,
      ).toBeGreaterThan(0);
    },
  );

  it("re-renders a legacy v3 categorical snapshot before exposing v4 tiles", async () => {
    const symbolization = cloneDefaultRasterSymbolization();
    symbolization.mode = "unique";
    symbolization.opacity = 72;
    symbolization.uniqueValues = [
      { value: 1, color: "#112233", label: "类别一" },
    ];
    mockApi.resourceProfile.mockResolvedValue({
      raster: {
        id: 7,
        mapLayerId: 9,
        rasterKind: "categorical",
        metadata: { size: [1024, 1024] },
      },
    });
    mockApi.renderRasterAsync.mockResolvedValue({
      status: "ready",
      result: {
        delivery: "xyz",
        datasetId: 7,
        layerId: 9,
        styleHash: "v4-style",
        tileUrl: "/api/raster/tiles/7/v4-style/{z}/{x}/{y}.png?rv=4",
        minZoom: 0,
        maxZoom: 16,
        tileSampling: "nearest",
        status: "ready",
        imageCoordinates: [
          [100, 40],
          [101, 40],
          [101, 39],
          [100, 39],
        ],
        rules: symbolization,
      },
    });

    const result = await restoreWorkspaceGroups({
      savedGroups: [
        makeGroup([
          makeSavedRasterLayer({
            rasterKind: "categorical",
            symbolization,
            tileUrl: "/api/raster/tiles/7/v3-style/{z}/{x}/{y}.png?rv=3",
          }),
        ]),
      ],
      canQueryData: true,
      canLoadVectorLayer: true,
      canLoadRasterLayer: true,
      queryResultLimit: 30000,
      notification,
    });

    expect(mockApi.renderRasterAsync).toHaveBeenCalledWith({
      datasetId: 7,
      layerId: 9,
      rules: symbolization,
      rulesMode: "custom",
    });
    const restoredLayer = result.groups[0]?.children[0];
    expect(restoredLayer).toMatchObject({
      layerType: "raster",
      tileUrl: "/api/raster/tiles/7/v4-style/{z}/{x}/{y}.png?rv=4",
      tileMinZoom: 0,
      tileMaxZoom: 16,
      tileSampling: "nearest",
      renderStatus: "ready",
      renderProgress: 100,
      symbolization: {
        opacity: 72,
        mode: "unique",
        uniqueValues: [{ value: 1, color: "#112233", label: "类别一" }],
      },
    });
    expect(result.issues).toEqual([]);
  });

  it("skips raster snapshot references when the current account cannot load rasters", async () => {
    const result = await restoreWorkspaceGroups({
      savedGroups: [makeGroup([makeSavedRasterLayer()])],
      canQueryData: true,
      canLoadVectorLayer: true,
      canLoadRasterLayer: false,
      queryResultLimit: 30000,
      notification,
    });

    expect(mockApi.resourceProfile).not.toHaveBeenCalled();
    expect(result.groups).toEqual([]);
    expect(result.issues).toEqual([
      expect.objectContaining({
        layerName: "栅格图层",
        reason: expect.stringContaining("申请权限"),
        action: "skipped",
      }),
    ]);
  });

  it("refreshes legacy RGB tile references as well as categorical snapshots", async () => {
    const symbolization = cloneDefaultRasterSymbolization();
    symbolization.mode = "rgb";
    mockApi.resourceProfile.mockResolvedValue({
      raster: {
        id: 7,
        mapLayerId: 9,
        rasterKind: "continuous",
        metadata: { size: [1024, 1024] },
      },
    });
    mockApi.renderRasterAsync.mockResolvedValue({
      status: "ready",
      result: {
        delivery: "xyz",
        datasetId: 7,
        tileUrl: "/api/raster/tiles/7/rgb-current/{z}/{x}/{y}.png?rv=4",
        tileSampling: "linear",
        minZoom: 0,
        maxZoom: 16,
        status: "ready",
        rules: symbolization,
      },
    });
    const result = await restoreWorkspaceGroups({
      savedGroups: [
        makeGroup([
          makeSavedRasterLayer({
            rasterKind: "continuous",
            symbolization,
            tileUrl: "/api/raster/tiles/7/rgb-old/{z}/{x}/{y}.png?rv=3",
          }),
        ]),
      ],
      canQueryData: true,
      canLoadVectorLayer: true,
      canLoadRasterLayer: true,
      queryResultLimit: 30000,
      notification,
    });
    expect(mockApi.renderRasterAsync).toHaveBeenCalledOnce();
    expect(result.groups[0]?.children[0]).toMatchObject({
      rasterKind: "continuous",
      tileSampling: "linear",
      renderStatus: "ready",
      tileUrl: expect.stringContaining("rgb-current"),
    });
    expect(result.issues).toEqual([]);
  });

  it.each([false, true])(
    "prepares current categorical snapshots from their registered style before exposing tiles (failure=%s)",
    async (failed) => {
      const symbolization = cloneDefaultRasterSymbolization();
      symbolization.mode = "unique";
      symbolization.opacity = 72;
      symbolization.uniqueValues = [
        { value: 1, color: "#112233", label: "类别一" },
      ];
      const tileUrl = `/api/raster/tiles/7/${"a".repeat(24)}/{z}/{x}/{y}.png?rv=4`;
      mockApi.resourceProfile.mockResolvedValue({
        raster: { id: 7, mapLayerId: 9, rasterKind: "categorical" },
      });
      mockApi.renderRasterAsync.mockResolvedValue({
        id: "prepare",
        status: "queued",
      });
      mockApi.rasterJob.mockResolvedValue(
        failed
          ? { status: "failed", error: "原始资料不可用" }
          : {
              status: "ready",
              result: { datasetId: 7, tileUrl, rules: symbolization },
            },
      );
      const pending = restoreWorkspaceGroups({
        savedGroups: [
          makeGroup([
            makeSavedRasterLayer({
              rasterKind: "categorical",
              tileUrl,
              symbolization,
            }),
          ]),
        ],
        canQueryData: true,
        canLoadVectorLayer: true,
        canLoadRasterLayer: true,
        queryResultLimit: 30000,
        notification,
      });
      let settled = false;
      void pending.then(() => {
        settled = true;
      });
      await vi.waitFor(() =>
        expect(mockApi.renderRasterAsync).toHaveBeenCalledWith({
          datasetId: 7,
          layerId: 9,
          styleHash: "a".repeat(24),
        }),
      );
      expect(settled).toBe(false);
      const result = await pending;
      expect(mockApi.rasterJob).toHaveBeenCalledWith("prepare");
      expect(result.groups[0].children[0]).toMatchObject({
        tileUrl: failed ? undefined : tileUrl,
        renderStatus: failed ? "failed" : "ready",
        symbolization: {
          opacity: 72,
          uniqueValues: symbolization.uniqueValues,
        },
      });
      expect(result.issues).toHaveLength(failed ? 1 : 0);
    },
  );

  it("only recreates missing registered styles through the ordinary custom permission boundary", async () => {
    const symbolization = cloneDefaultRasterSymbolization();
    symbolization.mode = "unique";
    mockApi.resourceProfile.mockResolvedValue({
      raster: { id: 7, mapLayerId: 9, rasterKind: "categorical" },
    });
    mockApi.renderRasterAsync
      .mockRejectedValueOnce(
        Object.assign(new Error("样式不存在"), { status: 404 }),
      )
      .mockRejectedValueOnce(
        Object.assign(new Error("无权自定义符号化"), { status: 403 }),
      );
    const result = await restoreWorkspaceGroups({
      savedGroups: [
        makeGroup([
          makeSavedRasterLayer({
            rasterKind: "categorical",
            tileUrl: `/api/raster/tiles/7/${"a".repeat(24)}/{z}/{x}/{y}.png?rv=4`,
            symbolization,
          }),
        ]),
      ],
      canQueryData: true,
      canLoadVectorLayer: true,
      canLoadRasterLayer: true,
      queryResultLimit: 30000,
      notification,
    });
    expect(mockApi.renderRasterAsync).toHaveBeenNthCalledWith(2, {
      datasetId: 7,
      layerId: 9,
      rules: symbolization,
      rulesMode: "custom",
    });
    expect(result.groups[0].children[0]).toMatchObject({
      tileUrl: undefined,
      renderStatus: "failed",
    });
    expect(result.issues[0].reason).toBe("无权自定义符号化");
  });

  it("skips forbidden raster snapshot references instead of requesting stale tiles", async () => {
    mockApi.resourceProfile.mockRejectedValue(
      Object.assign(new Error("Forbidden"), { status: 403 }),
    );

    const result = await restoreWorkspaceGroups({
      savedGroups: [makeGroup([makeSavedRasterLayer()])],
      canQueryData: true,
      canLoadVectorLayer: true,
      canLoadRasterLayer: true,
      queryResultLimit: 30000,
      notification,
    });

    expect(result.groups).toEqual([]);
    expect(result.issues).toEqual([
      expect.objectContaining({
        layerName: "栅格图层",
        reason: expect.stringContaining("申请权限"),
        action: "skipped",
      }),
    ]);
  });

  it("skips deleted legacy vectors and rasters before using saved geometry or tiles", async () => {
    mockApi.resourceProfile.mockRejectedValue(
      Object.assign(new Error("Not found"), { status: 404 }),
    );
    const result = await restoreWorkspaceGroups({
      savedGroups: [makeGroup([
        {
          ...makeSavedVectorLayer({ query: undefined }),
          geojson: { type: "FeatureCollection", features: [] },
        },
        makeSavedRasterLayer({ tileUrl: "/api/raster/tiles/7/old/{z}/{x}/{y}.png?rv=4" }),
      ])],
      canQueryData: true,
      canLoadVectorLayer: true,
      canLoadRasterLayer: true,
      queryResultLimit: 30000,
      notification,
    });
    expect(result.groups).toEqual([]);
    expect(result.issues).toHaveLength(2);
    for (const issue of result.issues) {
      expect(issue).toMatchObject({ action: "skipped", reason: "工程引用的资源已失效或已删除" });
    }
    expect(mockApi.resourceProfile).toHaveBeenCalledTimes(2);
    expect(mockApi.renderRasterAsync).not.toHaveBeenCalled();
  });

  it.each([true, false])("refreshes replaced imagery and rejects stale tile receipts (%s)", async (valid) => {
    const symbolization = cloneDefaultRasterSymbolization();
    const tile = "/api/raster/tiles/8/new/{z}/{x}/{y}.png?rv=4";
    mockApi.resourceProfile.mockResolvedValue({
      raster: { id: 8, mapLayerId: 10, rasterKind: "imagery" },
    });
    mockApi.renderRasterAsync.mockResolvedValue({
      status: "ready",
      result: {
        datasetId: valid ? 8 : 7,
        tileUrl: tile,
        rules: symbolization,
      },
    });
    const result = await restoreWorkspaceGroups({
      savedGroups: [makeGroup([
        makeSavedRasterLayer({
          tileUrl: "/api/raster/tiles/7/old/{z}/{x}/{y}.png?rv=4",
          rasterKind: "imagery",
          symbolization,
        }),
      ])],
      canQueryData: true,
      canLoadVectorLayer: true,
      canLoadRasterLayer: true,
      queryResultLimit: 30000,
      notification,
    });
    expect(mockApi.renderRasterAsync).toHaveBeenCalledOnce();
    expect(mockApi.renderRasterAsync.mock.calls[0][0]).toMatchObject({ datasetId: 8, layerId: 10 });
    expect(result.groups[0].children[0]).toMatchObject({
      rasterDatasetId: 8,
      tileUrl: valid ? tile : undefined,
      renderStatus: valid ? "ready" : "failed",
    });
  });

  it("restores manually created empty groups", async () => {
    const result = await restoreWorkspaceGroups({
      savedGroups: [{ ...makeGroup([]), isManual: true }],
      canQueryData: true,
      canLoadVectorLayer: true,
      canLoadRasterLayer: true,
      queryResultLimit: 30000,
      notification,
    });

    expect(result.groups).toHaveLength(1);
    expect(result.groups[0].isManual).toBe(true);
    expect(result.groups[0].children).toEqual([]);
    expect(result.issues).toEqual([]);
  });
});
