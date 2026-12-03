import type { LoadedLayerGroup } from "../types";
import { isGraduatedRenderer, isUniqueValueRenderer } from "../symbolization";
import type { MapCompositionLayout } from "./layoutTypes";

export interface CompositionLegendItem {
  id: string;
  label: string;
  color: string;
  shape: "point" | "line" | "polygon" | "raster";
}

export function compositionLegendItems(
  groups: LoadedLayerGroup[],
): CompositionLegendItem[] {
  const items: CompositionLegendItem[] = [];
  for (const group of groups) {
    if (!group.visible) continue;
    for (const layer of group.children) {
      if (!layer.visible) continue;
      if (layer.layerType === "raster") {
        if (layer.symbolization.mode === "unique") {
          for (const entry of layer.symbolization.uniqueValues) {
            items.push({
              id: `${layer.id}-raster-${entry.value}`,
              label: entry.label || String(entry.value),
              color: entry.color,
              shape: "raster",
            });
          }
        } else {
          items.push({
            id: layer.id,
            label: layer.name,
            color: rasterPaletteColor(layer.symbolization.palette),
            shape: "raster",
          });
        }
        continue;
      }
      const renderer = layer.symbolization.renderer;
      if (renderer && isUniqueValueRenderer(renderer)) {
        for (const entry of renderer.classes.filter((item) => item.visible)) {
          items.push({
            id: `${layer.id}-${entry.id}`,
            label: entry.label || layer.name,
            color: entry.color,
            shape: geometryShape(layer.geometryType),
          });
        }
        continue;
      }
      if (renderer && isGraduatedRenderer(renderer)) {
        for (const entry of renderer.classes.filter((item) => item.visible)) {
          items.push({
            id: `${layer.id}-${entry.id}`,
            label: entry.label || layer.name,
            color: entry.color,
            shape: geometryShape(layer.geometryType),
          });
        }
        continue;
      }
      items.push({
        id: layer.id,
        label: layer.name,
        color: singleLayerColor(layer),
        shape: geometryShape(layer.geometryType),
      });
    }
  }
  return items;
}

export function resizeCompositionLegend(
  layout: MapCompositionLayout,
  dx: number,
  dy: number,
): MapCompositionLayout {
  const legend = layout.legend;
  const { xMm, yMm, widthMm, heightMm } = legend;
  const horizontal = dx / widthMm;
  const vertical = dy / heightMm;
  const delta =
    Math.abs(horizontal) >= Math.abs(vertical) ? horizontal : vertical;
  const maximum = Math.min(
    (layout.page.widthMm - xMm) / widthMm,
    (layout.page.heightMm - yMm) / heightMm,
    100 / legend.scale,
  );
  const minimum = Math.min(
    maximum,
    Math.max(2 / widthMm, 2 / heightMm, 0.001 / legend.scale),
  );
  const factor = Math.min(maximum, Math.max(minimum, 1 + delta));
  if (factor === 1) return layout;
  return {
    ...layout,
    legend: {
      ...legend,
      widthMm: Math.min(layout.page.widthMm - xMm, widthMm * factor),
      heightMm: Math.min(layout.page.heightMm - yMm, heightMm * factor),
      scale: legend.scale * factor,
    },
  };
}

function singleLayerColor(layer: LoadedLayerGroup["children"][number]): string {
  if (layer.layerType === "raster") {
    return rasterPaletteColor(layer.symbolization.palette);
  }
  const geometry = layer.geometryType.toLowerCase();
  if (geometry.includes("line")) return layer.symbolization.line.lineColor;
  if (geometry.includes("polygon")) return layer.symbolization.fill.fillColor;
  return layer.symbolization.pointMode === "symbol"
    ? layer.symbolization.symbol.iconColor
    : layer.symbolization.circle.circleColor;
}

function geometryShape(geometryType: string): CompositionLegendItem["shape"] {
  const normalized = geometryType.toLowerCase();
  if (normalized.includes("line")) return "line";
  if (normalized.includes("polygon")) return "polygon";
  return "point";
}

function rasterPaletteColor(palette: string) {
  const colors: Record<string, string> = {
    poplar: "#2f7d62",
    viridis: "#3b528b",
    terrain: "#8a9a5b",
    thermal: "#f97316",
  };
  return colors[palette] ?? "#64748b";
}
