import { App as AntApp } from "antd";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import type { KnowledgeEntry } from "../api/generated/types.gen";

const scope = vi.hoisted(() => ({ current: "2" }));
const chooseProject = vi.hoisted(() => vi.fn());
const api = vi.hoisted(() => ({
  entries: vi.fn(),
  entry: vi.fn(),
  save: vi.fn(),
  check: vi.fn(),
}));
vi.mock("../api/knowledge", () => ({ knowledgeApi: api }));
vi.mock("../contexts/AppContext", () => ({
  useAppContext: () => ({ user: { id: 1 } }),
}));
vi.mock("../projects/ProjectContext", () => ({
  useProjectContext: () => ({
    current: scope.current,
    projects: [
      { id: 1, name: "公开", isActive: true },
      { id: 2, name: "生态项目", isActive: true },
    ],
    choose: chooseProject,
  }),
}));
vi.mock("../components/WorkspaceHeader", () => ({
  default: () => <div>平台导航</div>,
}));
import KnowledgePage from "./KnowledgePage";

const publicEntry: KnowledgeEntry = {
  id: 1,
  projectTagId: 1,
  revision: 2,
  updatedAt: "2026-09-29T08:00:00Z",
  title: "矿物组合的条件核查",
  category: "矿物学",
  domain: "geology",
  subject: "石英",
  predicate: "条件互斥",
  object: "霞石",
  statement: "矿物关系须结合适用体系与形成阶段解释。",
  explanation: "保留原始观测并复核平衡条件。",
  conditions: ["同阶段平衡体系"],
  exceptions: ["继承矿物需另行判断"],
  aliases: ["矿物共生"],
  sources: [
    {
      title: "核查资料",
      url: "https://example.org/evidence",
      locator: "第 2 章",
      excerpt: "来源证据",
    },
  ],
  status: "published",
  ruleKind: "mineral_equilibrium",
  ruleConfig: { minerals: ["石英", "霞石"], system: "SiO2" },
};
const privateEntry: KnowledgeEntry = {
  ...publicEntry,
  id: 2,
  projectTagId: 2,
  title: "植被指数的数值范围",
  category: "遥感",
  domain: "arid_ecology",
  subject: "NDVI",
  predicate: "有效范围",
  object: "归一化指数",
  ruleKind: "numeric_range",
  ruleConfig: { field: "ndvi", minimum: -1, maximum: 1 },
};
const projectMineralEntry = { ...publicEntry, projectTagId: 2 };
function show(path = "/resources/knowledge-base") {
  return render(
    <AntApp>
      <MemoryRouter initialEntries={[path]}>
        <KnowledgePage />
      </MemoryRouter>
    </AntApp>,
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  scope.current = "2";
  api.entries.mockResolvedValue({
    items: [projectMineralEntry, privateEntry],
    total: 2,
    categories: ["矿物学", "遥感"],
    canEdit: false,
  });
});
afterEach(cleanup);
afterEach(() => vi.restoreAllMocks());

describe("knowledge network and records", () => {
  it("opens a cited entry directly in the knowledge drawer", async () => {
    api.entry.mockResolvedValue(privateEntry);
    show("/resources/knowledge-base?entryId=2&projectTagId=2");
    const panel = await screen.findByRole("dialog");
    expect(within(panel).getByText("知识依据")).toBeVisible();
    expect(
      within(panel).getByRole("heading", { name: privateEntry.title }),
    ).toBeVisible();
    expect(api.entry).toHaveBeenCalledWith(2, {
      signal: expect.any(AbortSignal),
    });
  });

  it("offers to switch to an accessible evidence project before reading the linked entry", async () => {
    show("/knowledge-base?entryId=1&projectTagId=1");
    const switchProject = await screen.findByRole("button", {
      name: "切换到条目项目",
    });
    expect(api.entry).not.toHaveBeenCalled();
    fireEvent.click(switchProject);
    expect(chooseProject).toHaveBeenCalledWith("1");
  });
  it("filters records by pointer and keyboard and resets the network", async () => {
    const { container } = show();
    const node = await screen.findByRole("button", { name: "筛选节点：石英" });
    await userEvent.click(node);
    const feedback = container.querySelector(".knowledge-network-feedback");
    expect(feedback).toHaveClass("is-node");
    expect(feedback).toHaveAttribute("aria-hidden", "true");
    expect(getComputedStyle(feedback!).pointerEvents).toBe("none");
    expect(
      getComputedStyle(feedback!.querySelector("circle")!).animationName,
    ).toBe(
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "none"
        : "knowledge-atlas-click-pulse",
    );
    expect(
      screen.getByRole("button", { name: publicEntry.title, exact: true }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: privateEntry.title, exact: true }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "重置知识网络" }));
    expect(container.querySelector(".knowledge-network-feedback")).toBeNull();
    expect(
      screen.getByRole("button", { name: privateEntry.title, exact: true }),
    ).toBeVisible();
    fireEvent.keyDown(node, { key: "Enter" });
    expect(
      screen.queryByRole("button", { name: privateEntry.title, exact: true }),
    ).not.toBeInTheDocument();
    expect(
      container.querySelectorAll(".knowledge-network-feedback"),
    ).toHaveLength(1);
    expect(
      screen.queryByRole("button", { name: "新建知识" }),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(
        container.querySelector(".knowledge-network-feedback"),
      ).not.toBeInTheDocument(),
    );
  });

  it("opens relation evidence while its short feedback clears", async () => {
    const { container } = show();
    const edge = await screen.findByRole("button", {
      name: `查看关系：${publicEntry.title}`,
    });
    fireEvent.click(edge);
    expect(container.querySelector(".knowledge-network-feedback")).toHaveClass(
      "is-edge",
    );
    expect(await screen.findByRole("dialog")).toBeVisible();
    expect(screen.getByRole("link", { name: /核查资料/ })).toHaveAttribute(
      "href",
      publicEntry.sources[0]!.url,
    );
    await waitFor(() =>
      expect(
        container.querySelector(".knowledge-network-feedback"),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("dialog")).toBeVisible();
  });

  it("clears the node filter on a blank tap after zoom, but keeps it when panning", async () => {
    vi.spyOn(Element.prototype, "setPointerCapture").mockImplementation(
      () => {},
    );
    const { container } = show();
    const node = await screen.findByRole("button", { name: "筛选节点：石英" });
    fireEvent.keyDown(node, { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "放大知识网络" }));
    const svg = container.querySelector<SVGSVGElement>(
      ".knowledge-network-svg",
    )!;
    const canvas = container.querySelector(".knowledge-network-canvas")!;
    const location = new DOMPoint(200, 120).matrixTransform(
      svg.getScreenCTM()!,
    );
    const drag = {
      pointerId: 9,
      button: 0,
      clientX: location.x,
      clientY: location.y,
    };
    fireEvent.pointerDown(canvas, drag);
    fireEvent.pointerMove(svg, { ...drag, clientX: location.x + 24 });
    fireEvent.pointerUp(svg, { ...drag, clientX: location.x + 24 });
    expect(node).toHaveAttribute("aria-pressed", "true");
    for (let pointerId = 1; pointerId <= 4; pointerId += 1) {
      const pointer = {
        pointerId,
        button: 0,
        clientX: location.x,
        clientY: location.y,
      };
      fireEvent.pointerDown(canvas, pointer);
      fireEvent.pointerUp(svg, pointer);
    }
    const feedback = container.querySelector<SVGGElement>(
      ".knowledge-network-feedback",
    )!;
    expect(feedback).toHaveClass("is-canvas");
    expect(
      container.querySelectorAll(".knowledge-network-feedback"),
    ).toHaveLength(1);
    const actual = new DOMPoint(0, 0).matrixTransform(feedback.getScreenCTM()!);
    expect(actual.x).toBeCloseTo(location.x, 1);
    expect(actual.y).toBeCloseTo(location.y, 1);
    expect(node).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByLabelText("知识网络缩放比例")).toHaveTextContent("120%");
    expect(
      screen.getByRole("complementary", { name: "概念索引" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: privateEntry.title, exact: true }),
    ).toBeVisible();
    await waitFor(() =>
      expect(
        container.querySelector(".knowledge-network-feedback"),
      ).not.toBeInTheDocument(),
    );
  });

  it("moves nodes without click feedback and discards cancelled gestures", async () => {
    vi.spyOn(Element.prototype, "setPointerCapture").mockImplementation(
      () => {},
    );
    const { container } = show();
    const node = await screen.findByRole("button", { name: "筛选节点：石英" });
    const svg = container.querySelector<SVGSVGElement>(
      ".knowledge-network-svg",
    )!;
    const start = node.getAttribute("transform");
    fireEvent.pointerDown(node, {
      pointerId: 7,
      button: 0,
      clientX: 400,
      clientY: 300,
    });
    fireEvent.pointerMove(svg, { pointerId: 7, clientX: 470, clientY: 340 });
    fireEvent.pointerUp(svg, { pointerId: 7, clientX: 470, clientY: 340 });
    expect(node.getAttribute("transform")).not.toBe(start);
    expect(node).toHaveAttribute("aria-pressed", "false");
    expect(container.querySelector(".knowledge-network-feedback")).toBeNull();
    const moved = node.getAttribute("transform");
    fireEvent.pointerDown(node, {
      pointerId: 8,
      button: 0,
      clientX: 470,
      clientY: 340,
    });
    fireEvent.pointerCancel(svg, { pointerId: 8 });
    fireEvent.pointerMove(svg, { pointerId: 8, clientX: 700, clientY: 500 });
    fireEvent.pointerUp(svg, { pointerId: 8 });
    expect(node.getAttribute("transform")).toBe(moved);
    expect(container.querySelector(".knowledge-network-feedback")).toBeNull();
    expect(
      screen.queryByRole("button", { name: /浮动/ }),
    ).not.toBeInTheDocument();
  });

  it("sends explicit search words to the server", async () => {
    show();
    await screen.findByRole("button", { name: publicEntry.title, exact: true });
    const search = screen.getByRole("searchbox", { name: "检索知识" });
    fireEvent.change(search, { target: { value: "石英" } });
    fireEvent.keyDown(search, { key: "Enter", code: "Enter", keyCode: 13 });
    await waitFor(() =>
      expect(api.entries).toHaveBeenLastCalledWith(
        expect.objectContaining({ q: "石英", offset: 0 }),
      ),
    );
  });

  it("keeps the graph and records scoped to the current project", async () => {
    api.entries.mockResolvedValue({
      items: [publicEntry, privateEntry],
      total: 2,
      categories: ["矿物学", "遥感"],
      canEdit: false,
    });
    show();
    const local = await screen.findByRole("region", { name: "项目知识库" });
    expect(
      within(local).getByRole("button", { name: privateEntry.title }),
    ).toBeVisible();
    const graph = screen.getByRole("region", { name: "知识关系网络" });
    expect(screen.getByText("项目知识库：生态项目")).toBeVisible();
    expect(
      within(graph).getByRole("button", { name: "筛选节点：NDVI" }),
    ).toBeVisible();
    expect(
      within(graph).queryByRole("button", { name: "筛选节点：石英" }),
    ).not.toBeInTheDocument();
    expect(
      within(graph).queryByRole("group", { name: "知识图谱领域" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "公开知识库" }),
    ).not.toBeInTheDocument();
  });

  it("clears knowledge and open details immediately on project switch", async () => {
    const view = show();
    const oldNode = await screen.findByRole("button", {
      name: "筛选节点：NDVI",
    });
    fireEvent.keyDown(oldNode, { key: "Enter" });
    fireEvent.click(screen.getByRole("button", { name: "放大知识网络" }));
    fireEvent.click(
      await screen.findByRole("button", { name: privateEntry.title }),
    );
    expect(screen.getByRole("dialog")).toBeVisible();
    scope.current = "1";
    api.entries.mockResolvedValue({
      items: [publicEntry],
      total: 1,
      categories: ["矿物学"],
      canEdit: false,
    });
    view.rerender(
      <AntApp>
        <MemoryRouter>
          <KnowledgePage />
        </MemoryRouter>
      </AntApp>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText(privateEntry.title)).not.toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: "筛选节点：石英" }),
    ).toBeVisible();
    expect(screen.getByLabelText("知识网络缩放比例")).toHaveTextContent("100%");
    expect(
      screen.queryByRole("button", { name: "筛选节点：NDVI" }),
    ).not.toBeInTheDocument();
    expect(
      await screen.findByRole("region", { name: "公开知识库" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("region", { name: "项目知识库" }),
    ).not.toBeInTheDocument();
  });

  it("offers editing only for current-project records", async () => {
    api.entries.mockResolvedValue({
      items: [publicEntry, privateEntry],
      total: 2,
      categories: ["矿物学", "遥感"],
      canEdit: true,
    });
    show();
    const record = await screen.findByRole("button", {
      name: privateEntry.title,
      exact: true,
    });
    expect(
      screen.queryByRole("button", { name: publicEntry.title, exact: true }),
    ).not.toBeInTheDocument();
    fireEvent.click(record);
    expect(
      await screen.findByRole("button", { name: /维护条目/ }),
    ).toBeVisible();
  });

  it("shows a recoverable error and retries instead of retaining stale data", async () => {
    api.entries.mockRejectedValueOnce(new Error("项目访问权限已撤回"));
    show();
    expect(await screen.findByText("项目访问权限已撤回")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: publicEntry.title, exact: true }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "重新加载" }));
    expect(
      await screen.findByRole("button", {
        name: publicEntry.title,
        exact: true,
      }),
    ).toBeVisible();
  });

  it("checks only the facts explicitly entered by the user", async () => {
    api.check.mockResolvedValue({
      checked: 1,
      findings: [
        {
          entryId: 1,
          title: publicEntry.title,
          status: "needs_context",
          detail: "需补充平衡条件",
          revision: 2,
          sources: publicEntry.sources,
        },
      ],
    });
    show();
    fireEvent.click(
      await screen.findByRole("button", {
        name: publicEntry.title,
        exact: true,
      }),
    );
    const facts = screen.getByRole("textbox", { name: "核查事实 JSON" });
    expect(facts).toHaveValue("{}");
    fireEvent.change(facts, { target: { value: '{"minerals":["石英"]}' } });
    fireEvent.click(screen.getByRole("button", { name: "核查条件" }));
    await waitFor(() =>
      expect(api.check).toHaveBeenCalledWith({
        facts: { minerals: ["石英"] },
        entryIds: [1],
      }),
    );
    expect(await screen.findByText("需补充平衡条件")).toBeVisible();
  });
});
