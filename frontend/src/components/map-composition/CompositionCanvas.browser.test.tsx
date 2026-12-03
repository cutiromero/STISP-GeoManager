import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { defaultCompositionLayout } from "../../map-composition/layout";
import {
  defaultGroupSymbolization,
  defaultVectorSymbolization,
} from "../../symbolization";
import type { LoadedLayerGroup, ResourceListItem } from "../../types";
import CompositionCanvas from "./CompositionCanvas";

const themedGroup: LoadedLayerGroup = {
  id: "geology",
  name: "地质资料",
  visible: true,
  summary: "",
  createdAt: "",
  metadata: {},
  symbolization: defaultGroupSymbolization,
  children: ["岩性单元", "断裂"].map((name, index) => ({
    id: `geology-${index}`,
    name,
    layerType: "vector",
    sourceResource: {
      id: index + 1,
      name,
      spatialExtent: "95.7,35.8,96.3,36.4",
    } as ResourceListItem,
    geojson: { type: "FeatureCollection", features: [] },
    geometryType: index === 0 ? "Polygon" : "LineString",
    visible: index === 0,
    summary: "",
    metadata: {},
    symbolization: defaultVectorSymbolization,
    fields: [],
  })),
};

function Harness({ groups }: { groups?: LoadedLayerGroup[] }) {
  const [layout, setLayout] = useState(() =>
    defaultCompositionLayout("地图标题", [80, 30, 90, 40]),
  );
  return (
    <div style={{ width: 1000 }}>
      <CompositionCanvas
        layout={layout}
        frames={{ mapFrame: { pending: true }, overview: { pending: true } }}
        legendItems={[]}
        groups={groups}
        liveMapBounds={[80, 30, 90, 40]}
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
describe("paper interaction", () => {
  it("commits a drag once, supports keyboard movement, and locks the element", async () => {
    const capture = vi
      .spyOn(HTMLElement.prototype, "setPointerCapture")
      .mockImplementation(() => {});
    render(<Harness />);
    const title = screen.getByRole("button", { name: "制图要素：标题" });
    const read = () => JSON.parse(screen.getByTestId("layout").textContent!);
    const canvas = screen.getByRole("img", {
      name: "专题图预览",
    }) as HTMLCanvasElement;
    const pixels = () =>
      canvas.getContext("2d")!.getImageData(0, 0, canvas.width, 95).data;
    const beforePixels = pixels();
    const before = read().title.xMm;
    fireEvent.pointerDown(title, {
      button: 0,
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerMove(title, { pointerId: 1, clientX: 160, clientY: 120 });
    expect(read().title.xMm).toBe(before);
    await waitFor(() =>
      expect(
        pixels().some((value, index) => beforePixels[index] !== value),
      ).toBe(true),
    );
    fireEvent.pointerUp(title, { pointerId: 1 });
    expect(read().title.xMm).toBeGreaterThan(before);
    const moved = read().title.xMm;
    fireEvent.keyDown(title, { key: "ArrowLeft" });
    expect(read().title.xMm).toBe(moved - 1);
    fireEvent.click(screen.getByRole("button", { name: /更\s*多/ }));
    fireEvent.click(await screen.findByRole("button", { name: /锁\s*定/ }));
    fireEvent.keyDown(title, { key: "ArrowLeft" });
    expect(read().title.xMm).toBe(moved - 1);
    capture.mockRestore();
  });
  it("adds editable text and persists its layer order", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "添加文字" }));
    fireEvent.change(screen.getByLabelText("选中要素文字"), {
      target: { value: "区域概况" },
    });
    fireEvent.click(screen.getByRole("button", { name: /更\s*多/ }));
    fireEvent.click(await screen.findByRole("button", { name: /置\s*底/ }));
    const layout = JSON.parse(screen.getByTestId("layout").textContent!);
    expect(layout.extraTexts[0].text).toBe("区域概况");
    expect(layout.editor.order[0]).toBe(layout.extraTexts[0].id);
  });

  it("lets a user edit layout elements and restores a thematic layer in only the selected map", async () => {
    render(<Harness groups={[themedGroup]} />);
    const tree = screen.getByRole("tree", { name: "制图图层" });
    const read = () => JSON.parse(screen.getByTestId("layout").textContent!);
    const treeRow = (name: string) =>
      within(tree)
        .getByText(name, { exact: true })
        .closest("[role=treeitem]") as HTMLElement;
    const checkbox = (name: string) =>
      within(treeRow(name)).getByRole("checkbox");
    expect(checkbox("底图")).toHaveAttribute("aria-checked", "false");
    await userEvent.click(checkbox("底图"));
    expect(read().mapFrame.basemapVisible).toBe(true);
    expect(read().overview.basemapVisible).toBe(false);
    await userEvent.click(checkbox("标题"));
    expect(screen.queryByRole("button", { name: "制图要素：标题" })).toBeNull();
    await userEvent.click(within(tree).getByText("标题", { exact: true }));
    const title = screen.getByRole("textbox", { name: "选中要素文字" });
    await userEvent.fill(title, "地质图");
    await userEvent.click(checkbox("标题"));
    expect(read().title).toMatchObject({ enabled: true, text: "地质图" });
    const geology = treeRow("地质资料");
    expect(checkbox("地质资料")).toHaveAttribute("aria-checked", "mixed");
    await userEvent.click(
      geology.querySelector(".ant-tree-switcher") as HTMLElement,
    );
    await userEvent.click(checkbox("断裂"));
    expect(read().mapFrame.layerVisibility).toEqual({ "geology-1": true });
    expect(read().overview.layerVisibility).toEqual({});
    await userEvent.click(within(tree).getByText("断裂", { exact: true }));
    await userEvent.click(screen.getByRole("button", { name: "使用图层范围" }));
    expect(read().mapFrame.bounds).toEqual([95.7, 35.8, 96.3, 36.4]);
  });
});
