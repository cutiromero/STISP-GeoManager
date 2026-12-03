import { elementOrder, elementBox } from "./editing";
import {
  createMapRangePreview,
  type MapImageExportOptions,
} from "../map/mapExport";
import type { Map as MapboxMap } from "mapbox-gl";
import {
  drawLegend,
  drawNorthArrow,
  drawTextElement,
  pixelBox,
  type PixelBox,
} from "./canvasElements";
import { drawGrid, drawOverviewExtent, projectExtent } from "./canvasGrid";
import { drawScaleBar } from "./canvasScale";
import type { CompositionLegendItem } from "./legend";
import type { MapBounds, MapCompositionLayout } from "./layout";
import { compositionFrameStyle } from "./layerVisibility";
import { isBoxWithinPage } from "./layoutGeometry";
import {
  boundsImagePlan,
  fitOverviewBounds,
  renderBoundsImageBlob,
} from "./mapImage";

export interface CompositionIssue {
  level: "error" | "warning";
  message: string;
}

export interface CompositionRenderOptions {
  outputDpi?: number;
  mapDpi?: number;
  signal?: AbortSignal;
  sourcePrepared?: boolean;
}

export type CompositionPreviewFrameId = "mapFrame" | "overview";

export interface CompositionMapFrame {
  bounds: MapBounds;
  width: number;
  height: number;
  key: string;
}

type FrameImages = Partial<
  Record<CompositionPreviewFrameId, CanvasImageSource>
>;

export interface CompositionPreviewImage {
  bitmap: ImageBitmap;
  bounds: MapBounds;
}

type PreviewImages = Partial<
  Record<CompositionPreviewFrameId, CompositionPreviewImage>
>;

function mapFrame(
  bounds: MapBounds,
  width: number,
  height: number,
  basemapId: MapCompositionLayout["basemapId"],
): CompositionMapFrame {
  const pixelWidth = Math.ceil(width);
  const pixelHeight = Math.ceil(height);
  return {
    bounds,
    width: pixelWidth,
    height: pixelHeight,
    key: JSON.stringify([bounds, pixelWidth, pixelHeight, basemapId]),
  };
}

function displayedBounds(frame: CompositionMapFrame): MapBounds {
  return boundsImagePlan(frame.bounds, frame.width, frame.height).bounds;
}

export function createCompositionMapPreview(
  map: MapboxMap,
  options: Pick<
    MapImageExportOptions,
    "basemapId" | "accessToken" | "styleTransform" | "sourcePrepared"
  >,
) {
  const renderer = createMapRangePreview(map, options);
  return {
    async render(
      frame: CompositionMapFrame,
      signal: AbortSignal,
      onProgress: (image: CompositionPreviewImage) => void,
    ) {
      const plan = boundsImagePlan(frame.bounds, frame.width, frame.height);
      const bitmap = await renderer.render(plan, signal, (image) =>
        onProgress({ bitmap: image, bounds: plan.bounds }),
      );
      return { bitmap, bounds: plan.bounds };
    },
    dispose: renderer.dispose,
  };
}

export function getCompositionMapFrames(
  layout: MapCompositionLayout,
  mapDpi: number,
) {
  const mapPxPerMm = mapDpi / 25.4;
  const main = pixelBox(layout.mapFrame, mapPxPerMm);
  const map = mapFrame(
    layout.mapFrame.bounds,
    main.width,
    main.height,
    layout.basemapId,
  );
  if (!layout.overview.enabled) return { mapFrame: map };

  const box = pixelBox(layout.overview, mapPxPerMm);
  const bounds = fitOverviewBounds(
    layout.overview.bounds,
    displayedBounds(map),
    box.width,
    box.height,
  );
  return {
    mapFrame: map,
    overview: mapFrame(bounds, box.width, box.height, layout.basemapId),
  };
}

export function renderCompositionMapFrame(
  map: MapboxMap,
  frame: CompositionMapFrame,
  basemapId: MapCompositionLayout["basemapId"],
  accessToken?: string,
  signal?: AbortSignal,
  styleTransform?: MapImageExportOptions["styleTransform"],
  sourcePrepared?: boolean,
): Promise<Blob> {
  return renderBoundsImageBlob(
    map,
    frame.bounds,
    frame.width,
    frame.height,
    accessToken,
    signal,
    basemapId,
    styleTransform,
    sourcePrepared,
  );
}

export function drawCompositionPreview(
  canvas: HTMLCanvasElement,
  layout: MapCompositionLayout,
  legendItems: CompositionLegendItem[],
  images: PreviewImages,
  dpi: number,
): void {
  drawComposition(canvas, layout, legendItems, images, dpi, dpi);
}

export async function renderCompositionPng(
  map: MapboxMap,
  layout: MapCompositionLayout,
  legendItems: CompositionLegendItem[],
  accessToken?: string,
  options: CompositionRenderOptions = {},
): Promise<Blob> {
  const dpi = options.outputDpi ?? layout.page.dpi;
  const mapDpi = options.mapDpi ?? dpi;
  const frames = getCompositionMapFrames(layout, mapDpi);
  validateOutputSize(
    Math.round((layout.page.widthMm * dpi) / 25.4),
    Math.round((layout.page.heightMm * dpi) / 25.4),
  );
  async function imageFor(
    id: CompositionPreviewFrameId,
    frame: CompositionMapFrame,
  ) {
    const { basemapVisible, layerVisibility } = layout[id];
    const blob = await renderCompositionMapFrame(
      map,
      frame,
      layout.basemapId,
      accessToken,
      options.signal,
      (style) => compositionFrameStyle(style, basemapVisible, layerVisibility),
      options.sourcePrepared,
    );
    return createImageBitmap(blob);
  }

  const mainImage = layout.mapFrame.enabled
    ? await imageFor("mapFrame", frames.mapFrame)
    : undefined;
  let overviewImage: ImageBitmap | undefined;
  try {
    if (frames.overview)
      overviewImage = await imageFor("overview", frames.overview);
    const canvas = document.createElement("canvas");
    drawComposition(
      canvas,
      layout,
      legendItems,
      { mapFrame: mainImage, overview: overviewImage },
      dpi,
      mapDpi,
    );
    return await canvasBlob(canvas);
  } finally {
    mainImage?.close();
    overviewImage?.close();
  }
}

function drawFrameImage(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource | CompositionPreviewImage | undefined,
  box: PixelBox,
  targetBounds: MapBounds,
) {
  if (!image) return;
  context.save();
  context.beginPath();
  context.rect(box.x, box.y, box.width, box.height);
  context.clip();
  if ("bitmap" in image) {
    const placement = projectExtent(box, targetBounds, image.bounds);
    context.drawImage(
      image.bitmap,
      placement.x,
      placement.y,
      placement.width,
      placement.height,
    );
  } else {
    context.drawImage(image, box.x, box.y, box.width, box.height);
  }
  context.restore();
}

function drawComposition(
  canvas: HTMLCanvasElement,
  layout: MapCompositionLayout,
  legendItems: CompositionLegendItem[],
  images: FrameImages | PreviewImages,
  dpi: number,
  mapDpi: number,
) {
  const pxPerMm = dpi / 25.4;
  const width = Math.round(layout.page.widthMm * pxPerMm);
  const height = Math.round(layout.page.heightMm * pxPerMm);
  validateOutputSize(width, height);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("浏览器不支持专题图画布");
  context.clearRect(0, 0, width, height);
  context.fillStyle = layout.page.backgroundColor;
  context.fillRect(0, 0, width, height);

  const frames = getCompositionMapFrames(layout, mapDpi);
  const mainBounds = displayedBounds(frames.mapFrame);
  for (const id of elementOrder(layout)) {
    const element = elementBox(layout, id);
    if (element?.enabled === false) continue;
    if (id === "mapFrame") {
      const box = pixelBox(layout.mapFrame, pxPerMm);
      drawFrameImage(context, images.mapFrame, box, mainBounds);
      drawGrid(context, box, mainBounds, layout.grid, pxPerMm);
      context.strokeStyle = layout.mapFrame.borderColor;
      context.lineWidth = Math.max(
        1,
        layout.mapFrame.borderWidthPt * 0.352778 * pxPerMm,
      );
      context.strokeRect(box.x, box.y, box.width, box.height);
    } else if (id === "overview") {
      if (!frames.overview) continue;
      const box = pixelBox(layout.overview, pxPerMm);
      const overviewBounds = displayedBounds(frames.overview);
      drawFrameImage(context, images.overview, box, overviewBounds);
      context.strokeStyle = "#475569";
      context.lineWidth = Math.max(1, pxPerMm * 0.3);
      context.strokeRect(box.x, box.y, box.width, box.height);
      drawOverviewExtent(
        context,
        box,
        overviewBounds,
        mainBounds,
        layout.overview.borderColor,
      );
    } else if (["title", "subtitle", "source", "note"].includes(id)) {
      drawTextElement(
        context,
        layout[id] as MapCompositionLayout["title"],
        pxPerMm,
      );
    } else if (id === "legend")
      drawLegend(context, layout, legendItems, pxPerMm);
    else if (id === "northArrow")
      drawNorthArrow(context, pixelBox(layout.northArrow, pxPerMm));
    else if (id === "scaleBar")
      drawScaleBar(
        context,
        pixelBox(layout.scaleBar, pxPerMm),
        mainBounds,
        layout.scaleBar.color,
        layout.mapFrame.widthMm * pxPerMm,
      );
    else {
      const text = layout.extraTexts.find((t) => t.id === id);
      if (text) drawTextElement(context, text, pxPerMm);
    }
  }
}

export function compositionIssues(
  layout: MapCompositionLayout,
  legendItems: CompositionLegendItem[],
  english = false,
): CompositionIssue[] {
  const issues: CompositionIssue[] = [];
  const width = Math.round((layout.page.widthMm * layout.page.dpi) / 25.4);
  const height = Math.round((layout.page.heightMm * layout.page.dpi) / 25.4);
  if (width > 8192 || height > 8192 || width * height > 36_000_000) {
    issues.push({
      level: "error",
      message: english
        ? "The page exceeds the platform safety limit. Reduce DPI, paper size, or layout dimensions."
        : "页面尺寸超过平台安全限制，请降低 DPI、纸张规格或改用较小版式",
    });
  }
  if (layout.title.enabled && !layout.title.text.trim()) {
    issues.push({
      level: "warning",
      message: english ? "The thematic map has no title" : "专题图缺少标题",
    });
  }
  const [west, south, east, north] = layout.mapFrame.bounds;
  if (west >= east || south >= north) {
    issues.push({
      level: "error",
      message: english
        ? "The west/south coordinates must be smaller than the east/north coordinates"
        : "主地图范围的西/南坐标必须小于东/北坐标",
    });
  }
  if (layout.legend.enabled && legendItems.length === 0) {
    issues.push({
      level: "warning",
      message: english
        ? "The legend is enabled, but there are no visible layers"
        : "图例已启用，但当前没有可见图层",
    });
  }
  if (!layout.source.enabled || !layout.source.text.trim()) {
    issues.push({
      level: "warning",
      message: english ? "Add a data source" : "建议填写数据来源",
    });
  }
  if (!layout.note.enabled || !layout.note.text.trim()) {
    issues.push({
      level: "warning",
      message: english ? "Add cartographic notes" : "建议填写制图说明",
    });
  }
  if (!isBoxWithinPage(layout, layout.mapFrame)) {
    issues.push({
      level: "error",
      message: english
        ? "The main map frame extends beyond the page"
        : "主地图框超出纸张范围",
    });
  }
  for (const element of [
    layout.title,
    layout.subtitle,
    layout.legend,
    layout.overview,
    layout.northArrow,
    layout.scaleBar,
    layout.source,
    layout.note,
    ...layout.extraTexts,
  ]) {
    if (element.enabled && !isBoxWithinPage(layout, element)) {
      issues.push({
        level: "error",
        message: english
          ? "One or more map elements extend beyond the page"
          : "存在超出纸张范围的地图整饰要素",
      });
      break;
    }
  }
  return issues;
}

function validateOutputSize(width: number, height: number) {
  if (width > 8192 || height > 8192 || width * height > 36_000_000) {
    throw new Error("出图尺寸超过平台安全限制，请降低 DPI 或纸张规格");
  }
}

function canvasBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("专题图画布生成失败"));
    }, "image/png");
  });
}
