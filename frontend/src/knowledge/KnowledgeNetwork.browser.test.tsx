import { useState } from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { App as AntApp } from "antd";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import type {
  KnowledgeDomain,
  KnowledgeEntry,
} from "../api/generated/types.gen";
import KnowledgeNetwork from "./KnowledgeNetwork";
import { realKnowledgeEntries } from "./network.test-fixture";
import "./knowledge.css";

const groups: {
  domain: KnowledgeDomain;
  subject: string;
  objects: string[];
}[] = [
  {
    domain: "remote_sensing",
    subject: "遥感影像",
    objects: [
      "光谱分辨率",
      "空间分辨率",
      "大气校正",
      "几何校正",
      "反射率",
      "影像配准",
    ],
  },
  {
    domain: "pipelines",
    subject: "管道走廊",
    objects: [
      "地表形变",
      "滑坡迹象",
      "地质灾害",
      "走廊巡查",
      "风险复核",
      "地面调查",
    ],
  },
  {
    domain: "geology",
    subject: "地质填图",
    objects: [
      "岩性组合",
      "构造线索",
      "光谱解译",
      "矿物关系",
      "地层接触",
      "野外验证",
    ],
  },
  {
    domain: "arid_ecology",
    subject: "NDVI",
    objects: [
      "植被变化",
      "季节差异",
      "水分条件",
      "土壤背景",
      "生态监测",
      "覆盖度核查",
    ],
  },
];
const entries: KnowledgeEntry[] = groups.flatMap((group, groupIndex) =>
  group.objects.map((object, index) => ({
    id: groupIndex * 10 + index + 1,
    projectTagId: 1,
    revision: 1,
    updatedAt: "2026-10-10T00:00:00Z",
    title: `${group.subject}：${object}`,
    category: "测试夹具",
    domain: group.domain,
    subject: group.subject,
    object,
    predicate: "关联",
    statement: "用于验证布局与交互的测试关系",
    explanation: "",
    conditions: [],
    exceptions: [],
    aliases: [],
    sources: [],
    status: "published",
    ruleKind: "none",
    ruleConfig: {},
  })),
);

function show(shownEntries = entries) {
  const open = vi.fn();
  function Harness() {
    const [selected, setSelected] = useState<string | null>(null);
    return (
      <AntApp>
        <main
          style={{
            maxWidth: 1200,
            width: "calc(100% - 32px)",
            margin: "24px auto",
          }}
        >
          <KnowledgeNetwork
            entries={shownEntries}
            selected={selected}
            onSelect={setSelected}
            onOpen={open}
          />
        </main>
      </AntApp>
    );
  }
  return { ...render(<Harness />), open };
}
afterEach(async () => {
  vi.restoreAllMocks();
  await page.viewport(1600, 900);
});

it("presents the real 90-entry collection as one connected overview on desktop and mobile", async () => {
  const { container } = show(realKnowledgeEntries);
  await waitFor(() =>
    expect(
      container.querySelectorAll(".knowledge-navigation-link.is-library"),
    ).toHaveLength(4),
  );
  const stage = container.querySelector(".knowledge-network-stage")!;
  const overviewMarker = stage.querySelector(".knowledge-node-core")!;
  expect(getComputedStyle(overviewMarker).fill).toBe(
    getComputedStyle(overviewMarker).color,
  );
  expect(stage.querySelector("pattern")).not.toHaveAttribute(
    "patternTransform",
  );
  await waitFor(() => expect(stage).toHaveClass("is-opening"));
  const line = stage.querySelector(".knowledge-edge-line")!;
  expect(getComputedStyle(line).animationName).toBe(
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "none"
      : "knowledge-atlas-ink-in",
  );
  await waitFor(() => expect(stage).not.toHaveClass("is-opening"), {
    timeout: 1500,
  });
  await page.screenshot({
    path: "../../test-results/knowledge-atlas-real-desktop.png",
  });
  const index = screen.getByRole("complementary", { name: "概念索引" });
  fireEvent.click(within(index).getAllByRole("button")[0]!);
  expect(screen.getByRole("complementary", { name: "关联知识" })).toBeVisible();
  await waitFor(() =>
    expect(
      container.querySelectorAll(".knowledge-edge-trace").length,
    ).toBeGreaterThan(0),
  );
  const dot = container.querySelector(".is-selected .knowledge-node-core")!;
  const pulse = container.querySelector(".knowledge-click-outer")!;
  const marker = dot.getBoundingClientRect();
  const ripple = pulse.getBoundingClientRect();
  expect(ripple.x + ripple.width / 2).toBeCloseTo(
    marker.x + marker.width / 2,
    0,
  );
  expect(ripple.y + ripple.height / 2).toBeCloseTo(
    marker.y + marker.height / 2,
    0,
  );
  await page.screenshot({
    path: "../../test-results/knowledge-atlas-real-focus.png",
  });
  fireEvent.click(screen.getByRole("button", { name: "重置知识网络" }));
  await page.viewport(390, 844);
  const svg = container.querySelector<SVGSVGElement>(".knowledge-network-svg")!;
  await waitFor(() => expect(svg.viewBox.baseVal.width).toBeLessThan(390));
  await page.screenshot({
    path: "../../test-results/knowledge-atlas-real-mobile.png",
  });
});

it("keeps a restrained overview, reveals labels on focus and opens real relation evidence", async () => {
  const { container, open } = show();
  await screen.findByRole("button", { name: "筛选节点：NDVI" });
  await waitFor(() =>
    expect(
      container.querySelectorAll(".knowledge-network-anchor"),
    ).toHaveLength(5),
  );
  const labels = [
    ...container.querySelectorAll<SVGTextElement>(
      ".knowledge-network-node text",
    ),
  ];
  await page.getByRole("heading", { name: "知识图谱", exact: true }).hover();
  await waitFor(() =>
    expect(
      labels.filter((label) => getComputedStyle(label).opacity === "1").length,
    ).toBeLessThanOrEqual(9),
  );
  const minor = screen.getByRole("button", { name: "筛选节点：水分条件" });
  fireEvent.focus(minor);
  expect(getComputedStyle(minor.querySelector("text")!).opacity).toBe("1");
  fireEvent.keyDown(minor, { key: "Enter" });
  expect(minor).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText(/正在查看/)).toHaveTextContent("水分条件");
  const traces = container.querySelectorAll(".knowledge-edge-trace");
  expect(traces).toHaveLength(1);
  expect(traces[0]?.closest(".knowledge-network-edge")).toHaveAttribute(
    "aria-label",
    "查看关系：NDVI：水分条件",
  );
  fireEvent.click(
    screen.getByRole("button", { name: "打开知识：NDVI：水分条件" }),
  );
  expect(open).toHaveBeenCalledWith(
    entries.find((entry) => entry.object === "水分条件"),
  );
  fireEvent.click(screen.getByRole("button", { name: "清除筛选" }));
  expect(screen.queryByText(/正在查看/)).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /聚焦知识分区|全部领域/ }),
  ).not.toBeInTheDocument();
  expect(screen.getByText("选中概念，沿关系查看知识与来源。")).toBeVisible();
  fireEvent.blur(minor);
  await page.screenshot({
    path: "../../test-results/knowledge-atlas-desktop.png",
  });
});

it("zooms around the wheel pointer, pans blank space without selecting and resets to fit", async () => {
  vi.spyOn(Element.prototype, "setPointerCapture").mockImplementation(() => {});
  const { container } = show();
  const svg = container.querySelector<SVGSVGElement>(".knowledge-network-svg")!;
  const viewport = container.querySelector<SVGGElement>(
    ".knowledge-network-viewport",
  )!;
  const canvas = container.querySelector(".knowledge-network-canvas")!;
  await waitFor(() => expect(svg.viewBox.baseVal.width).toBeGreaterThan(850));
  const before = viewport.getScreenCTM()!;
  const position = new DOMPoint(360, 260).matrixTransform(before);
  fireEvent.wheel(svg, {
    clientX: position.x,
    clientY: position.y,
    deltaY: -100,
  });
  expect(screen.getByLabelText("知识网络缩放比例")).toHaveTextContent("122%");
  const after = new DOMPoint(360, 260).matrixTransform(
    viewport.getScreenCTM()!,
  );
  expect(Math.abs(after.x - position.x)).toBeLessThan(0.5);
  expect(Math.abs(after.y - position.y)).toBeLessThan(0.5);
  const original = viewport.getAttribute("transform");
  fireEvent.pointerDown(canvas, {
    pointerId: 1,
    button: 0,
    clientX: position.x,
    clientY: position.y,
  });
  fireEvent.pointerMove(svg, {
    pointerId: 1,
    clientX: position.x + 80,
    clientY: position.y + 40,
  });
  fireEvent.pointerUp(svg, {
    pointerId: 1,
    clientX: position.x + 80,
    clientY: position.y + 40,
  });
  expect(viewport.getAttribute("transform")).not.toBe(original);
  const panned = new DOMPoint(360, 260).matrixTransform(
    viewport.getScreenCTM()!,
  );
  expect(panned.x - after.x).toBeCloseTo(80, 1);
  expect(panned.y - after.y).toBeCloseTo(40, 1);
  expect(container.querySelector(".knowledge-network-feedback")).toBeNull();
  expect(
    container.querySelector(".knowledge-network-node.is-selected"),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "重置知识网络" }));
  expect(screen.getByLabelText("知识网络缩放比例")).toHaveTextContent("100%");
  expect(viewport).toHaveAttribute("transform", "translate(0 0) scale(1)");
  for (let index = 0; index < 5; index += 1)
    fireEvent.click(screen.getByRole("button", { name: "缩小知识网络" }));
  const unfocused = container.querySelector(
    ".knowledge-network-node:not(.is-selected)",
  )!;
  expect(getComputedStyle(unfocused.querySelector("text")!).opacity).toBe("0");
});

it("adapts the graph and controls to 390 pixels and keeps node positions stable", async () => {
  await page.viewport(390, 844);
  const { container } = show();
  const node = screen.getByRole("button", { name: "筛选节点：NDVI" });
  const svg = container.querySelector<SVGSVGElement>(".knowledge-network-svg")!;
  await waitFor(() => expect(svg.viewBox.baseVal.width).toBeLessThan(390));
  const start = node.getAttribute("transform");
  await new Promise((resolve) => window.setTimeout(resolve, 180));
  expect(node).toHaveAttribute("transform", start!);
  expect(container.scrollWidth).toBeLessThanOrEqual(390);
  const bounds = svg.getBoundingClientRect();
  for (const circle of container.querySelectorAll(
    ".knowledge-network-node > circle:not(.knowledge-node-halo)",
  )) {
    const box = circle.getBoundingClientRect();
    expect(box.left).toBeGreaterThanOrEqual(bounds.left);
    expect(box.right).toBeLessThanOrEqual(bounds.right + 0.1);
  }
  await page.screenshot({
    path: "../../test-results/knowledge-atlas-mobile.png",
  });
});

it("keeps the layout stable for a densely connected node and area markers are read-only", async () => {
  const dense = Array.from({ length: 60 }, (_, index) => ({
    ...entries[0]!,
    id: 200 + index,
    subject: "主概念",
    object: `知识${index}`,
  }));
  const { container, open } = show([...entries, ...dense]);
  const svg = container.querySelector<SVGSVGElement>(".knowledge-network-svg")!;
  await waitFor(() => expect(svg.viewBox.baseVal.width).toBeGreaterThan(850));
  const before = [...container.querySelectorAll(".knowledge-network-node")].map(
    (node) => node.getAttribute("transform"),
  );
  fireEvent.keyDown(screen.getByRole("button", { name: "筛选节点：主概念" }), {
    key: "Enter",
  });
  expect(
    [...container.querySelectorAll(".knowledge-network-node")].map((node) =>
      node.getAttribute("transform"),
    ),
  ).toEqual(before);
  expect(
    container.querySelectorAll(".knowledge-network-edge.is-focused").length,
  ).toBeGreaterThan(0);
  expect(
    container.querySelectorAll(".knowledge-network-node.is-muted").length,
  ).toBeGreaterThan(0);
  const anchor = container.querySelector(".knowledge-network-anchor.is-root")!;
  expect(anchor).not.toHaveAttribute("tabindex");
  fireEvent.click(anchor);
  expect(
    screen.getByRole("button", { name: "筛选节点：主概念" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(open).not.toHaveBeenCalled();
});

it.each([false, true])(
  "locates a searched concept in the center (reduced motion %s)",
  async (reduced) => {
    const matchMedia = window.matchMedia.bind(window);
    vi.spyOn(window, "matchMedia").mockImplementation((query) => {
      const result = matchMedia(query);
      if (query === "(prefers-reduced-motion: reduce)") {
        Object.defineProperty(result, "matches", { value: reduced });
      }
      return result;
    });
    const { container } = show();
    const svg = container.querySelector<SVGSVGElement>(
      ".knowledge-network-svg",
    )!;
    await waitFor(() => expect(svg.viewBox.baseVal.width).toBeGreaterThan(850));
    const node = screen.getByRole("button", { name: "筛选节点：NDVI" });
    const scale = screen.getByLabelText("知识网络缩放比例");
    const original = node.getAttribute("transform");
    const input = screen.getByRole("combobox", { name: "查找图中节点" });
    fireEvent.mouseDown(input);
    fireEvent.change(input, { target: { value: "NDVI" } });
    const option = await screen.findByText("NDVI", {
      selector: ".ant-select-item-option-content",
    });
    fireEvent.click(option);
    expect(node).toHaveAttribute("aria-pressed", "true");
    expect(node).toHaveAttribute("transform", original!);
    expect(scale).toHaveTextContent(reduced ? "145%" : "100%");
    await waitFor(() => {
      const center = new DOMPoint(0, 0).matrixTransform(
        (node as unknown as SVGGElement).getScreenCTM()!,
      );
      const box = svg.getBoundingClientRect();
      expect(scale).toHaveTextContent("145%");
      expect(center.x).toBeCloseTo(box.left + box.width / 2, 0);
      expect(center.y).toBeCloseTo(box.top + box.height / 2, 0);
    });
  },
);

it("clears a selected concept on a blank tap and keeps it selected while panning", async () => {
  vi.spyOn(Element.prototype, "setPointerCapture").mockImplementation(() => {});
  const { container } = show();
  const stage = container.querySelector(".knowledge-network-stage")!;
  const svg = stage.querySelector<SVGSVGElement>(".knowledge-network-svg")!;
  await waitFor(() => expect(svg.viewBox.baseVal.width).toBeGreaterThan(850));
  const viewport = svg.querySelector(".knowledge-network-viewport")!;
  const background = svg.querySelector(".knowledge-network-canvas")!;
  const node = screen.getByRole("button", { name: "筛选节点：NDVI" });
  const point = node
    .querySelector(".knowledge-node-core")!
    .getBoundingClientRect();
  const atNode = {
    pointerId: 1,
    clientX: point.x + point.width / 2,
    clientY: point.y + point.height / 2,
  };
  fireEvent.pointerDown(node, { button: 0, ...atNode });
  fireEvent.pointerUp(svg, atNode);
  expect(node).toHaveAttribute("aria-pressed", "true");

  const bounds = svg.getBoundingClientRect();
  const blank = {
    pointerId: 1,
    clientX: bounds.x + 18,
    clientY: bounds.y + 18,
  };
  const panned = { ...blank, clientX: blank.clientX + 65 };
  fireEvent.pointerDown(background, { button: 0, ...blank });
  fireEvent.pointerMove(svg, panned);
  fireEvent.pointerUp(svg, panned);
  expect(node).toHaveAttribute("aria-pressed", "true");

  const transform = viewport.getAttribute("transform");
  fireEvent.pointerDown(background, { button: 0, ...blank });
  fireEvent.pointerUp(svg, blank);
  expect(viewport).toHaveAttribute("transform", transform);
  expect(node).toHaveAttribute("aria-pressed", "false");
  expect(screen.getByRole("complementary", { name: "概念索引" })).toBeVisible();
});
