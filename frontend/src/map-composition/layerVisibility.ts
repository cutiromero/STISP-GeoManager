import type { StyleSpecification } from "mapbox-gl";
import { omitMapExportBasemap } from "../map/mapExport";
import type { LoadedLayerGroup } from "../types";
import { sourceIdFor } from "../utils/geometry";
import type { FrameLayerSettings } from "./layoutTypes";

export function compositionLayerVisible(
  visibility: FrameLayerSettings["layerVisibility"],
  layerId: string,
  inherited: boolean,
): boolean {
  return Object.prototype.hasOwnProperty.call(visibility, layerId)
    ? Boolean(visibility[layerId])
    : inherited;
}

export function compositionLegendGroups(
  groups: LoadedLayerGroup[],
  visibility: FrameLayerSettings["layerVisibility"],
): LoadedLayerGroup[] {
  return groups.map((group) => ({
    ...group,
    visible: true,
    children: group.children.map((layer) => ({
      ...layer,
      visible: compositionLayerVisible(
        visibility,
        layer.id,
        group.visible && layer.visible,
      ),
    })),
  }));
}

export function compositionFrameStyle(
  style: StyleSpecification,
  basemapVisible: boolean,
  visibility: FrameLayerSettings["layerVisibility"],
): StyleSpecification {
  const base = basemapVisible ? style : omitMapExportBasemap(style);
  const sources = new Map(
    Object.entries(visibility).map(([id, shown]) => [sourceIdFor(id), shown]),
  );
  return {
    ...base,
    layers: base.layers.map((layer) => {
      if (!("source" in layer) || typeof layer.source !== "string")
        return layer;
      const shown = sources.get(layer.source);
      return shown === undefined
        ? layer
        : {
            ...layer,
            layout: {
              ...layer.layout,
              visibility: shown ? "visible" : "none",
            },
          };
    }),
  };
}
