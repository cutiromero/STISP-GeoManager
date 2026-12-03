import type { MapBounds, MapCompositionLayout } from "./layout";
import type { PixelBox } from "./canvasElements";

export function drawGrid(
  context: CanvasRenderingContext2D,
  frame: PixelBox,
  bounds: MapBounds,
  grid: MapCompositionLayout["grid"],
  pxPerMm: number,
) {
  if (!grid.enabled || !Number.isFinite(grid.interval) || grid.interval <= 0)
    return;
  const ticks = grid.presentation === "ticks";
  context.save();
  if (!ticks) {
    context.beginPath();
    context.rect(frame.x, frame.y, frame.width, frame.height);
    context.clip();
  }
  context.strokeStyle = grid.color;
  context.fillStyle = grid.labelColor;
  context.lineWidth = Math.max(1, pxPerMm * 0.15);
  const fontSize = grid.fontSizePt * 0.352778 * pxPerMm;
  context.font = `${fontSize}px "Microsoft YaHei", sans-serif`;
  context.textBaseline = "top";
  const projected = grid.type === "projected";
  const west = projected ? mercatorX(bounds[0]) : bounds[0];
  const east = projected ? mercatorX(bounds[2]) : bounds[2];
  const south = projected ? mercatorY(bounds[1]) : bounds[1];
  const north = projected ? mercatorY(bounds[3]) : bounds[3];
  const label = (value: number) =>
    projected
      ? `${formatNumber(value / 1000)} km`
      : ticks
        ? formatDegrees(value, grid.interval)
        : `${formatNumber(value)}°`;
  const tickLength = pxPerMm * 1.15;
  const labelWidth = Math.max(
    context.measureText(label(west)).width,
    context.measureText(label(east)).width,
    context.measureText(label(south)).width,
    context.measureText(label(north)).width,
  );
  const labelGap = Math.max(labelWidth + fontSize, 1);
  const xInterval = readableInterval(
    west,
    east,
    grid.interval,
    frame.width,
    labelGap,
  );
  const yInterval = readableInterval(
    south,
    north,
    grid.interval,
    frame.height,
    ticks ? labelGap : fontSize * 1.5,
  );
  for (
    let value = Math.ceil(west / xInterval) * xInterval;
    value < east;
    value += xInterval
  ) {
    const x = frame.x + ((value - west) / (east - west)) * frame.width;
    if (ticks) drawFrameTick(context, frame, x, label(value), tickLength, true);
    else {
      line(context, x, frame.y, x, frame.y + frame.height);
      context.fillText(label(value), x + 2, frame.y + 2);
    }
  }
  for (
    let value = Math.ceil(south / yInterval) * yInterval;
    value < north;
    value += yInterval
  ) {
    const ratio = projected
      ? (north - value) / (north - south)
      : latitudeRatio(value, bounds);
    const y = frame.y + ratio * frame.height;
    if (ticks)
      drawFrameTick(context, frame, y, label(value), tickLength, false);
    else {
      line(context, frame.x, y, frame.x + frame.width, y);
      context.fillText(label(value), frame.x + 2, y + 2);
    }
  }
  context.restore();
}

function readableInterval(
  start: number,
  end: number,
  interval: number,
  span: number,
  labelGap: number,
) {
  const labelCount = Math.max(1, Math.floor(span / Math.max(1, labelGap)));
  return (
    interval * Math.max(1, Math.ceil((end - start) / (labelCount * interval)))
  );
}

function drawFrameTick(
  context: CanvasRenderingContext2D,
  frame: PixelBox,
  position: number,
  label: string,
  length: number,
  longitude: boolean,
) {
  const right = frame.x + frame.width;
  const bottom = frame.y + frame.height;
  const gap = length * 1.35;
  context.textAlign = "center";
  if (longitude) {
    line(context, position, frame.y, position, frame.y - length);
    line(context, position, bottom, position, bottom + length);
    context.textBaseline = "bottom";
    context.fillText(label, position, frame.y - gap);
    context.textBaseline = "top";
    context.fillText(label, position, bottom + gap);
    return;
  }
  line(context, frame.x, position, frame.x - length, position);
  line(context, right, position, right + length, position);
  context.save();
  context.translate(frame.x - gap, position);
  context.rotate(-Math.PI / 2);
  context.textBaseline = "bottom";
  context.fillText(label, 0, 0);
  context.restore();
  context.save();
  context.translate(right + gap, position);
  context.rotate(Math.PI / 2);
  context.textBaseline = "bottom";
  context.fillText(label, 0, 0);
  context.restore();
}

function formatDegrees(value: number, interval: number) {
  if (interval >= 1 || interval < 1 / 3600) return `${formatNumber(value)}°`;
  const total = Math.round(Math.abs(value) * 3600);
  const degrees = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const sign = value < 0 ? "−" : "";
  return `${sign}${degrees}°${minutes ? `${minutes}′` : ""}${seconds ? `${seconds}″` : ""}`;
}

export function drawOverviewExtent(
  context: CanvasRenderingContext2D,
  frame: PixelBox,
  overviewBounds: MapBounds,
  mainBounds: MapBounds,
  color: string,
) {
  const extent = overviewExtentPixelBox(frame, overviewBounds, mainBounds);
  const lineWidth = Math.max(2, frame.width * 0.012);
  const inset = lineWidth / 2;
  const x1 = clamp(extent.x, frame.x + inset, frame.x + frame.width - inset);
  const y1 = clamp(extent.y, frame.y + inset, frame.y + frame.height - inset);
  const x2 = clamp(
    extent.x + extent.width,
    frame.x + inset,
    frame.x + frame.width - inset,
  );
  const y2 = clamp(
    extent.y + extent.height,
    frame.y + inset,
    frame.y + frame.height - inset,
  );
  context.save();
  context.beginPath();
  context.rect(frame.x, frame.y, frame.width, frame.height);
  context.clip();
  context.strokeStyle = color;
  context.lineWidth = lineWidth;
  context.strokeRect(x1, y1, Math.max(0, x2 - x1), Math.max(0, y2 - y1));
  context.restore();
}

export function overviewExtentPixelBox(
  frame: PixelBox,
  overviewBounds: MapBounds,
  mainBounds: MapBounds,
): PixelBox {
  const extent = projectExtent(frame, overviewBounds, mainBounds);
  const left = clamp(extent.x, frame.x, frame.x + frame.width);
  const right = clamp(extent.x + extent.width, frame.x, frame.x + frame.width);
  const top = clamp(extent.y, frame.y, frame.y + frame.height);
  const bottom = clamp(
    extent.y + extent.height,
    frame.y,
    frame.y + frame.height,
  );
  return {
    x: left,
    y: top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

/** Locate another Mercator extent in the frame, including portions outside it. */
export function projectExtent(
  frame: PixelBox,
  bounds: MapBounds,
  extent: MapBounds,
): PixelBox {
  const left = longitudeRatio(extent[0], bounds);
  const right = longitudeRatio(extent[2], bounds);
  const top = latitudeRatio(extent[3], bounds);
  const bottom = latitudeRatio(extent[1], bounds);
  return {
    x: frame.x + frame.width * left,
    y: frame.y + frame.height * top,
    width: frame.width * (right - left),
    height: frame.height * (bottom - top),
  };
}

function longitudeRatio(longitude: number, bounds: MapBounds) {
  return (longitude - bounds[0]) / (bounds[2] - bounds[0]);
}

function latitudeRatio(latitude: number, bounds: MapBounds) {
  const north = normalizedMercatorY(bounds[3]);
  const south = normalizedMercatorY(bounds[1]);
  return (normalizedMercatorY(latitude) - north) / (south - north);
}

function normalizedMercatorY(latitude: number) {
  const radians =
    (Math.max(-85.05112878, Math.min(85.05112878, latitude)) * Math.PI) / 180;
  return (
    (1 - Math.log(Math.tan(radians) + 1 / Math.cos(radians)) / Math.PI) / 2
  );
}

function mercatorX(longitude: number) {
  return 6_378_137 * ((longitude * Math.PI) / 180);
}

function mercatorY(latitude: number) {
  const radians =
    (Math.max(-85.05112878, Math.min(85.05112878, latitude)) * Math.PI) / 180;
  return 6_378_137 * Math.log(Math.tan(Math.PI / 4 + radians / 2));
}

function line(
  context: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.stroke();
}

function formatNumber(value: number) {
  return Number(value.toFixed(5)).toString();
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}
