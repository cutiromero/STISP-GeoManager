import { render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import {
  defaultCompositionLayout,
  type MapCompositionLayout,
} from "../../map-composition/layout";
import type { CompositionLegendItem } from "../../map-composition/legend";
import CompositionCanvas from "./CompositionCanvas";

const entries: CompositionLegendItem[] = Array.from(
  { length: 48 },
  (_, index) => ({
    id: `unit-${index}`,
    color: index === 47 ? "#f00082" : "#baab57",
    label: `地质单元 ${index + 1} 石英闪长岩与变质沉积岩`,
    shape: "polygon",
  }),
);

function Harness() {
  const [layout, setLayout] = useState(() => {
    const initial = defaultCompositionLayout(
      "地质专题图",
      [95.7, 35.8, 96.3, 36.4],
    );
    initial.overview.enabled = false;
    initial.northArrow.enabled = false;
    initial.legend = { ...initial.legend, yMm: 22, heightMm: 155, columns: 2 };
    return initial;
  });
  return (
    <div style={{ width: 1100 }}>
      <CompositionCanvas
        layout={layout}
        frames={{ mapFrame: { pending: false }, overview: { pending: false } }}
        legendItems={entries}
        liveMapBounds={layout.mapFrame.bounds}
        onChange={setLayout}
        onUndo={() => {}}
        onRedo={() => {}}
        canUndo={false}
        canRedo={false}
      />
      <output data-testid="layout">{JSON.stringify(layout)}</output>
    </div>
  );
}

function swatch(
  canvas: HTMLCanvasElement,
  legend: MapCompositionLayout["legend"],
) {
  const pxPerMm = canvas.width / 297;
  const x = Math.floor(legend.xMm * pxPerMm);
  const y = Math.floor(legend.yMm * pxPerMm);
  const width = Math.floor(legend.widthMm * pxPerMm);
  const height = Math.floor(legend.heightMm * pxPerMm);
  const { data } = canvas.getContext("2d")!.getImageData(x, y, width, height);
  let left = width;
  let top = height;
  let right = 0;
  let bottom = 0;
  for (let index = 0; index < data.length; index += 4) {
    if (data[index] !== 240 || data[index + 1] !== 0 || data[index + 2] !== 130)
      continue;
    const column = (index / 4) % width;
    const row = Math.floor(index / 4 / width);
    left = Math.min(left, column);
    right = Math.max(right, column);
    top = Math.min(top, row);
    bottom = Math.max(bottom, row);
  }
  return { left, right, top, bottom };
}

it("keeps all legend classes visible and scales their layout with a pointer drag", async () => {
  render(<Harness />);
  const read = (): MapCompositionLayout =>
    JSON.parse(screen.getByTestId("layout").textContent!);
  const target = screen.getByRole("button", { name: "制图要素：图例" });
  const canvas = screen.getByRole("img", {
    name: "专题图预览",
  }) as HTMLCanvasElement;
  await userEvent.click(target);
  const wrapping = screen.getByRole("switch", { name: "图例文字换行" });
  expect(wrapping).toHaveAttribute("aria-checked", "true");
  await userEvent.click(wrapping);
  expect(read().legend.wrapLabels).toBe(false);
  await userEvent.click(wrapping);
  const columns = screen.getByRole("spinbutton", { name: "图例列数" });
  await userEvent.fill(columns, "3");
  await userEvent.keyboard("{Tab}");
  expect(read().legend.columns).toBe(3);
  await userEvent.fill(columns, "2");
  await userEvent.keyboard("{Tab}");
  const spacing = screen.getByRole("spinbutton", { name: "条目间距 (mm)" });
  await userEvent.fill(spacing, "0.4");
  await userEvent.keyboard("{Tab}");
  expect(read().legend.itemGapMm).toBe(0.4);
  const before = read().legend;
  const initialSwatch = swatch(canvas, before);
  expect(initialSwatch.right).toBeGreaterThan(initialSwatch.left);
  const resize = screen.getByRole("button", { name: "等比缩放图例" });
  const bounds = target.getBoundingClientRect();
  await userEvent.dragAndDrop(resize, target, {
    targetPosition: { x: bounds.width * 0.82, y: bounds.height * 0.82 },
  });
  const after = read().legend;
  const factor = after.widthMm / before.widthMm;
  expect(factor).toBeLessThan(0.95);
  expect(after.heightMm / before.heightMm).toBeCloseTo(factor, 8);
  expect(after.scale / before.scale).toBeCloseTo(factor, 8);
  expect(after.columns).toBe(before.columns);
  const resizedSwatch = swatch(canvas, after);
  expect(resizedSwatch.right).toBeGreaterThan(resizedSwatch.left);
  expect(resizedSwatch.left).toBeCloseTo(initialSwatch.left * factor, -1);
  expect(resizedSwatch.top).toBeCloseTo(initialSwatch.top * factor, -1);
});
