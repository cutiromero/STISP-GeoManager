import type { CompositionLegendItem } from "./legend";
import type { LayoutBox, MapCompositionLayout, TextElement } from "./layout";

export interface PixelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function pixelBox(box: LayoutBox, pxPerMm: number): PixelBox {
  return {
    x: box.xMm * pxPerMm,
    y: box.yMm * pxPerMm,
    width: box.widthMm * pxPerMm,
    height: box.heightMm * pxPerMm,
  };
}

export function drawImageCover(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  box: PixelBox,
) {
  const width = "width" in image ? Number(image.width) : box.width;
  const height = "height" in image ? Number(image.height) : box.height;
  const scale = Math.max(box.width / width, box.height / height);
  const sourceWidth = box.width / scale;
  const sourceHeight = box.height / scale;
  const sourceX = (width - sourceWidth) / 2;
  const sourceY = (height - sourceHeight) / 2;
  context.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    box.x,
    box.y,
    box.width,
    box.height,
  );
}

export function drawTextElement(
  context: CanvasRenderingContext2D,
  element: TextElement,
  pxPerMm: number,
) {
  if (!element.enabled || !element.text.trim()) return;
  const box = pixelBox(element, pxPerMm);
  context.save();
  context.fillStyle = element.color;
  context.font = `${pointsToPixels(element.fontSizePt, pxPerMm)}px "Microsoft YaHei", sans-serif`;
  context.textAlign = element.align;
  context.textBaseline = "top";
  const x =
    element.align === "center"
      ? box.x + box.width / 2
      : element.align === "right"
        ? box.x + box.width
        : box.x;
  drawWrappedText(context, element.text, x, box.y, box.width, box.height);
  context.restore();
}

export function drawLegend(
  context: CanvasRenderingContext2D,
  layout: MapCompositionLayout,
  items: CompositionLegendItem[],
  pxPerMm: number,
) {
  const legend = layout.legend;
  if (!legend.enabled) return;
  const box = pixelBox(legend, pxPerMm);
  const unitsPerMm = 10;
  const pixelsPerUnit = (pxPerMm * legend.scale) / unitsPerMm;
  const width = box.width / pixelsPerUnit;
  const height = box.height / pixelsPerUnit;
  const padding = Math.min(3 * unitsPerMm, width / 10, height / 10);
  const innerWidth = width - padding * 2;
  const fontSize = pointsToPixels(legend.fontSizePt, unitsPerMm);
  const titleSize = pointsToPixels(legend.fontSizePt + 2, unitsPerMm);
  const title = legend.title.trim();
  const titleSpace = title ? titleSize * 1.6 : 0;
  const lineHeight = fontSize * 1.3;
  const gap = legend.itemGapMm * unitsPerMm;
  const gutter = Math.min(3 * unitsPerMm, innerWidth / (legend.columns * 4));
  const columnWidth =
    (innerWidth - gutter * (legend.columns - 1)) / legend.columns;
  const entriesPerColumn = Math.max(
    1,
    Math.ceil(items.length / legend.columns),
  );
  const symbolSize = Math.min(lineHeight * 0.76, columnWidth * 0.22);
  const labelX = symbolSize + Math.min(1.3 * unitsPerMm, columnWidth * 0.1);
  const labelWidth = columnWidth - labelX;
  const entryFont = `${fontSize}px "Microsoft YaHei", sans-serif`;

  context.save();
  context.translate(box.x, box.y);
  context.scale(pixelsPerUnit, pixelsPerUnit);
  context.fillStyle = legend.backgroundColor;
  context.fillRect(0, 0, width, height);
  context.strokeStyle = legend.borderColor;
  context.lineWidth = unitsPerMm * 0.25;
  context.strokeRect(0, 0, width, height);
  context.beginPath();
  context.rect(0, 0, width, height);
  context.clip();
  context.textAlign = "left";
  context.textBaseline = "top";

  context.font = entryFont;
  const columns = Array.from({ length: legend.columns }, (_, index) => {
    const offset = index * entriesPerColumn;
    return items.slice(offset, offset + entriesPerColumn).map((item) => ({
      item,
      lines: legend.wrapLabels
        ? wrapLegendLabel(context, item.label, labelWidth)
        : [truncateText(context, item.label, labelWidth)],
    }));
  });
  const contentHeight =
    titleSpace +
    Math.max(
      0,
      ...columns.map(
        (column) =>
          column.reduce(
            (sum, { lines }) => sum + lines.length * lineHeight + gap,
            0,
          ) - gap,
      ),
    );
  const fit =
    contentHeight > 0 ? Math.min(1, (height - padding * 2) / contentHeight) : 1;
  if (title) {
    context.fillStyle = "#172a2d";
    context.font = `600 ${titleSize * fit}px "Microsoft YaHei", sans-serif`;
    context.fillText(
      truncateText(context, title, innerWidth),
      padding,
      padding,
    );
  }
  context.font = `${fontSize * fit}px "Microsoft YaHei", sans-serif`;
  for (const [index, column] of columns.entries()) {
    const x = padding + index * (columnWidth + gutter);
    let y = padding + titleSpace * fit;
    for (const { item, lines } of column) {
      drawLegendSymbol(
        context,
        item,
        x,
        y + (lineHeight - symbolSize) * 0.5 * fit,
        symbolSize * fit,
      );
      context.fillStyle = "#273b3f";
      for (const line of lines) {
        context.fillText(line, x + labelX * fit, y, labelWidth);
        y += lineHeight * fit;
      }
      y += gap * fit;
    }
  }
  context.restore();
}

function wrapLegendLabel(
  context: CanvasRenderingContext2D,
  label: string,
  width: number,
) {
  const tokens =
    label.match(/[A-Za-z0-9]+(?:[._–/-][A-Za-z0-9]+)*|[^\S\n]+|[\s\S]/gu) ?? [];
  const lines: string[] = [];
  let line = "";
  function append(token: string) {
    if (!token.trim() && !line) return;
    if (line && context.measureText(line + token).width > width) {
      lines.push(line.trimEnd());
      line = token.trimStart();
    } else line += token;
  }
  for (const token of tokens) {
    if (token === "\n") {
      lines.push(line.trimEnd());
      line = "";
    } else if (
      context.measureText(token).width <= width ||
      token.length === 1
    ) {
      append(token);
    } else {
      for (const character of token) append(character);
    }
  }
  if (line || !lines.length) lines.push(line.trimEnd());
  return lines;
}

export function drawNorthArrow(
  context: CanvasRenderingContext2D,
  box: PixelBox,
) {
  context.save();
  const centerX = box.x + box.width / 2;
  context.fillStyle = "#102a2e";
  context.font = `700 ${box.height * 0.28}px Arial, sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "top";
  context.fillText("N", centerX, box.y);
  context.beginPath();
  context.moveTo(centerX, box.y + box.height * 0.25);
  context.lineTo(box.x + box.width * 0.78, box.y + box.height * 0.9);
  context.lineTo(centerX, box.y + box.height * 0.72);
  context.lineTo(box.x + box.width * 0.22, box.y + box.height * 0.9);
  context.closePath();
  context.fill();
  context.restore();
}

function drawLegendSymbol(
  context: CanvasRenderingContext2D,
  item: CompositionLegendItem,
  x: number,
  y: number,
  size: number,
) {
  context.fillStyle = item.color;
  context.strokeStyle = item.color;
  context.lineWidth = size * 0.16;
  if (item.shape === "point") {
    context.beginPath();
    context.arc(x + size / 2, y + size / 2, size * 0.32, 0, Math.PI * 2);
    context.fill();
  } else if (item.shape === "line") {
    line(context, x, y + size / 2, x + size, y + size / 2);
  } else {
    context.fillRect(x, y, size, size * 0.72);
    context.strokeStyle = "#172a2d55";
    context.lineWidth = size * 0.065;
    context.strokeRect(x, y, size, size * 0.72);
  }
}

function drawWrappedText(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  maxHeight: number,
) {
  const lineHeight = parseFloat(context.font) * 1.35;
  let line = "";
  let currentY = y;
  for (const character of text) {
    const candidate = line + character;
    if (line && context.measureText(candidate).width > maxWidth) {
      context.fillText(line, x, currentY);
      currentY += lineHeight;
      if (currentY + lineHeight > y + maxHeight) return;
      line = character;
    } else {
      line = candidate;
    }
  }
  if (line) context.fillText(line, x, currentY);
}

function truncateText(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
) {
  if (context.measureText(text).width <= maxWidth) return text;
  let output = text;
  while (
    output.length > 1 &&
    context.measureText(`${output}…`).width > maxWidth
  ) {
    output = output.slice(0, -1);
  }
  return `${output}…`;
}

function pointsToPixels(points: number, pxPerMm: number) {
  return points * 0.352778 * pxPerMm;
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
