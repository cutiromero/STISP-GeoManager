import { describe, expect, it } from "vitest";
import type { StyleSpecification } from "mapbox-gl";
import { createExportStyle } from "../map/mapExport";
import { defaultCompositionLayout, normalizeCompositionLayout } from "./layout";
import { applyPaperPreset } from "./layoutPaper";
import { compositionFrameStyle } from "./layerVisibility";
import { compositionIssues } from "./render";

describe("map composition visibility", () => {
  it("preserves legacy basemaps and gives new drafts a blank basemap", () => {
    const bounds = [80, 35, 90, 45] as const;
    const created = defaultCompositionLayout("地质图", [...bounds]);
    const old = normalizeCompositionLayout({}, "地质图", [...bounds]);

    expect(created.mapFrame.basemapVisible).toBe(false);
    expect(created.overview.basemapVisible).toBe(false);
    expect(old.mapFrame.basemapVisible).toBe(true);
    expect(old.overview.basemapVisible).toBe(true);
  });

  it("restores saved frame choices after reopening and changing paper", () => {
    const reopened = normalizeCompositionLayout(
      {
        mapFrame: {
          layerVisibility: { fault: true, geology: false, invalid: 5 },
        },
        overview: { basemapVisible: false },
        title: { enabled: false },
      },
      "地质图",
      [80, 35, 90, 45],
    );
    const resized = applyPaperPreset(reopened, "A3", "portrait");
    expect(resized.mapFrame.layerVisibility).toEqual({
      fault: true,
      geology: false,
    });
    expect(resized.overview.basemapVisible).toBe(false);
    expect(
      compositionIssues(resized, []).some(({ level }) => level === "error"),
    ).toBe(false);
  });

  it("removes basemap tiles while showing and hiding only designated data layers", () => {
    const sourceStyle: StyleSpecification = {
      version: 8,
      sources: {
        "loaded-polygon": {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        },
        "loaded-fault": {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        },
      },
      layers: [
        { type: "fill", id: "polygon-fill", source: "loaded-polygon" },
        {
          type: "line",
          id: "fault-line",
          source: "loaded-fault",
          layout: { visibility: "none" },
        },
      ],
    };
    const exportStyle = createExportStyle(sourceStyle, "tianditu-vector");
    const actual = compositionFrameStyle(exportStyle, false, {
      fault: true,
      polygon: false,
    });
    expect(Object.keys(actual.sources)).toEqual([
      "loaded-polygon",
      "loaded-fault",
    ]);
    expect(actual.layers).toMatchObject([
      { id: "polygon-fill", layout: { visibility: "none" } },
      { id: "fault-line", layout: { visibility: "visible" } },
    ]);
    expect(
      exportStyle.layers.find(({ id }) => id === "fault-line"),
    ).toMatchObject({
      layout: { visibility: "none" },
    });
  });
});
