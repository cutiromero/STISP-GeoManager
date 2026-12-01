import { App as AntApp, ConfigProvider } from "antd";
import zhCN from "antd/locale/zh_CN";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { Map as MapboxMap } from "mapbox-gl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { defaultCompositionLayout } from "../../map-composition/layout";
import {
  renderCompositionMapFrame,
  renderCompositionPng,
} from "../../map-composition/render";
import type { MapComposition } from "../../types";
import MapCompositionEditor from "./MapCompositionEditor";

vi.mock("../../api/client", () => ({
  api: {
    updateMapComposition: vi.fn(),
    createMapCompositionVersion: vi.fn(),
    downloadMapCompositionVersion: vi.fn(),
    mapComposition: vi.fn(),
  },
}));

vi.mock("../../map-composition/render", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../map-composition/render")>();
  return {
    ...actual,
    renderCompositionMapFrame: vi.fn(),
    renderCompositionPng: vi.fn(),
  };
});

const renderPreview = vi.mocked(renderCompositionMapFrame);
const emptyGroups: import("../../types").LoadedLayerGroup[] = [];
async function sampleMapImage() {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 4;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#dbf0ff";
  ctx.fillRect(0, 0, 4, 4);
  return await new Promise<Blob>((resolve) =>
    canvas.toBlob((blob) => resolve(blob!)),
  );
}
function selectPaperElement(name: string) {
  fireEvent.keyDown(screen.getByRole("button", { name: "制图要素：" + name }), {
    key: "Enter",
  });
}

function mapStub() {
  return { on: vi.fn(), off: vi.fn() } as unknown as MapboxMap;
}

const composition: MapComposition = {
  id: 31,
  projectId: 12,
  projectName: "联调工程",
  name: "联调专题图",
  description: "",
  status: "draft",
  layout: defaultCompositionLayout("联调专题图", [80, 35, 90, 45]),
  owner: { id: 1, username: "owner", displayName: "制图员" },
  audienceGroups: [],
  currentVersion: null,
  publishedVersion: null,
  versions: [],
  isOwner: true,
  canPreview: false,
  canDownload: false,
  canEditLayout: true,
  canPublish: false,
  canUnpublish: false,
  canRestoreProject: false,
  canLoadSourceProject: true,
  canDelete: true,
  createdAt: "2026-07-14T10:00:00+08:00",
  updatedAt: "2026-07-14T10:00:00+08:00",
};

function editor(
  bounds: [number, number, number, number],
  map: MapboxMap | null = null,
  value: MapComposition = composition,
) {
  return (
    <ConfigProvider locale={zhCN}>
      <AntApp>
        <MapCompositionEditor
          open
          composition={value}
          map={map}
          groups={emptyGroups}
          workspaceSnapshot={{
            version: 2,
            groups: [],
            selectedLayerId: null,
            mapView: null,
          }}
          fallbackBounds={bounds}
          sourceText="数据来源：联调数据"
          canExport
          onClose={vi.fn()}
          onSaved={vi.fn()}
        />
      </AntApp>
    </ConfigProvider>
  );
}

describe("MapCompositionEditor", () => {
  beforeEach(async () => {
    renderPreview.mockReset();
    renderPreview.mockResolvedValue(await sampleMapImage());
    vi.mocked(renderCompositionPng).mockReset();
  });

  it("keeps unsaved layout edits when the live map bounds change", async () => {
    const view = render(editor([80, 35, 90, 45]));
    selectPaperElement("主地图");
    const gridLabel = await screen.findByText("格网");
    const gridToggle = within(
      gridLabel.closest("label") as HTMLElement,
    ).getByRole("switch");

    expect(gridToggle).toHaveAttribute("aria-checked", "false");
    fireEvent.click(gridToggle);
    await waitFor(() =>
      expect(gridToggle).toHaveAttribute("aria-checked", "true"),
    );

    view.rerender(editor([81, 36, 91, 46]));

    await waitFor(() =>
      expect(gridToggle).toHaveAttribute("aria-checked", "true"),
    );
  });

  it("lets the user reuse and adjust the live workspace map range", async () => {
    render(editor([81, 36, 91, 46]));

    selectPaperElement("主地图");
    fireEvent.click(
      await screen.findByRole("button", { name: "使用当前工作台范围" }),
    );
    const westInput = screen.getAllByLabelText("西")[0] as HTMLInputElement;
    const eastInput = screen.getAllByLabelText("东")[0] as HTMLInputElement;
    await waitFor(() => expect(Number(westInput.value)).toBe(81));
    expect(Number(eastInput.value)).toBe(91);

    fireEvent.click(screen.getByRole("button", { name: "地图范围向右平移" }));
    await waitFor(() => expect(Number(westInput.value)).toBe(82.2));

    fireEvent.click(screen.getByRole("button", { name: "放大地图范围" }));
    await waitFor(() => expect(Number(westInput.value)).toBeGreaterThan(82.2));
  });

  it("requests only the latest extent and reuses the map when only the title changes", async () => {
    const layout = composition.layout as ReturnType<
      typeof defaultCompositionLayout
    >;
    const withoutOverview = {
      ...composition,
      layout: { ...layout, overview: { ...layout.overview, enabled: false } },
    };
    render(editor([81, 36, 91, 46], mapStub(), withoutOverview));
    await waitFor(() =>
      expect(screen.queryByText("主地图加载中…")).not.toBeInTheDocument(),
    );
    renderPreview.mockClear();

    selectPaperElement("主地图");
    fireEvent.click(screen.getByRole("button", { name: "使用当前工作台范围" }));
    const moveRight = screen.getByRole("button", {
      name: "地图范围向右平移",
    });
    fireEvent.click(moveRight);
    fireEvent.click(moveRight);
    await waitFor(() => expect(renderPreview).toHaveBeenCalledTimes(1));
    expect(renderPreview.mock.calls[0]![1].bounds).toEqual([
      83.4, 36, 93.4, 46,
    ]);

    selectPaperElement("标题");
    fireEvent.change(screen.getByLabelText("选中要素文字"), {
      target: { value: "更新标题" },
    });
    await waitFor(() =>
      expect(screen.queryByText("主地图加载中…")).not.toBeInTheDocument(),
    );
    expect(renderPreview).toHaveBeenCalledTimes(1);
    expect(renderCompositionPng).not.toHaveBeenCalled();
  });

  it("redraws the actual title pixels before a slow map returns at a narrow width", async () => {
    renderPreview.mockImplementation(() => new Promise(() => {}));
    await page.viewport(390, 844);
    render(editor([80, 35, 90, 45], mapStub()));
    try {
      const dialog = screen.getByRole("dialog", { name: /联调专题图/ });
      const canvas = within(dialog).getByRole("img", {
        name: "专题图预览",
      }) as HTMLCanvasElement;
      const pixels = () =>
        canvas.getContext("2d")!.getImageData(0, 0, canvas.width, 96).data;
      expect(dialog.scrollWidth).toBe(dialog.clientWidth);
      expect(within(dialog).queryByText("出图检查")).not.toBeInTheDocument();
      await waitFor(() =>
        expect(within(dialog).getByText("主地图加载中…")).toBeVisible(),
      );
      await waitFor(() => expect(renderPreview).toHaveBeenCalledTimes(1));
      const prior = pixels();
      selectPaperElement("标题");
      fireEvent.change(screen.getByLabelText("选中要素文字"), {
        target: { value: "版面实时标题" },
      });
      expect(pixels().some((value, index) => prior[index] !== value)).toBe(
        true,
      );
      expect(screen.getByText("主地图加载中…")).toBeVisible();
      expect(renderPreview).toHaveBeenCalledTimes(1);

      fireEvent.click(
        within(dialog).getByRole("button", { name: /^出\s*图$/ }),
      );
      await waitFor(() => expect(screen.getByLabelText("DPI")).toBeVisible());
    } finally {
      await page.viewport(1100, 800);
    }
  });

  it("still loads the overview after the main map preview fails", async () => {
    renderPreview.mockRejectedValueOnce(new Error("主图瓦片获取失败"));
    render(editor([80, 35, 90, 45], mapStub()));
    await screen.findByText("主地图预览失败");
    await waitFor(() => expect(renderPreview).toHaveBeenCalledTimes(2));
    expect(renderPreview.mock.calls[1]![1].bounds).not.toEqual(
      renderPreview.mock.calls[0]![1].bounds,
    );
    await waitFor(() =>
      expect(screen.queryByText("鹰眼图加载中…")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("主地图预览失败")).toBeVisible();
  });

  it("automatically retries preview when the source style changes after an error", async () => {
    const map = mapStub();
    renderPreview.mockRejectedValueOnce(new Error("底图样式加载超时"));
    const view = render(editor([80, 35, 90, 45], map));
    await screen.findByText("主地图预览失败");
    const requests = renderPreview.mock.calls.filter(
      (call) => call[1].bounds[0] === 80,
    );
    expect(requests).toHaveLength(1);
    const handler = vi
      .mocked(map.on)
      .mock.calls.find(([event]) => event === "style.load")?.[1] as () => void;
    expect(handler).toBeTypeOf("function");
    act(handler);
    await waitFor(() =>
      expect(
        renderPreview.mock.calls.filter((call) => call[1].bounds[0] === 80),
      ).toHaveLength(2),
    );
    view.unmount();
    expect(map.off).toHaveBeenCalledWith("style.load", handler);
  });
});
