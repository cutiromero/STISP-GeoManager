import { fireEvent, render, screen, within } from "@testing-library/react";
import { App as AntApp, ConfigProvider } from "antd";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { api } from "../api/client";
import { AppContext } from "../contexts/AppContext";
import { cloneDefaultVectorSymbolization } from "../symbolization";
import { appTheme } from "../theme";
import type {
  Bootstrap,
  MapComposition,
  WorkspaceSceneSummary,
} from "../types";
import { createEmptyLayerGroup } from "../utils/layerFactory";
import { resourceFixture } from "../utils/resource.test-fixture";
import { workspaceSnapshot } from "../workspace/workspaceSnapshot";
import { restoreWorkspaceGroups } from "../workspace/workspaceRestore";
import "../styles.css";
import MapPage from "./MapPage";

vi.mock("../components/MapCanvas", () => ({ default: () => null }));
vi.mock("../workspace/workspaceRestore", { spy: true });
vi.mock("../components/map-composition/MapCompositionEditor", () => ({
  default: ({
    composition,
    groups,
    sourceLoading,
  }: {
    composition: { name: string };
    groups: { id: string; name: string }[];
    sourceLoading?: boolean;
  }) => (
    <div role="dialog" aria-label={composition.name}>
      {sourceLoading && <div role="status">正在恢复专题图层</div>}
      {groups.map((group) => (
        <div key={group.id}>{group.name}</div>
      ))}
    </div>
  ),
}));

const bootstrap: Bootstrap = {
  systemName: "时空智能服务平台",
  allowRegistration: false,
  map: {
    defaultCenter: [87.6, 41.7],
    defaultZoom: 6.5,
    defaultBasemap: "osm",
    mapboxAccessToken: "",
  },
  limits: {
    uploadMaxMb: 100,
    queryResultLimit: 30000,
    maxRasterSidePixels: 10000,
  },
};

const firstProject: WorkspaceSceneSummary = {
  id: 1,
  projectTagId: 1,
  kind: "project",
  name: "塔里木河生态调查工程",
  description: "调查区、植被与水系图层",
  owner: { id: 1, displayName: "项目成员", username: "member" },
  accessGroups: [],
  isOwner: false,
  canEdit: false,
  canDelete: false,
  canManageAccess: false,
  createdAt: "2026-11-20T10:00:00+08:00",
  updatedAt: "2026-11-20T10:00:00+08:00",
};

afterEach(async () => {
  vi.restoreAllMocks();
  await page.viewport(1600, 900);
});

it("loads a saved project into the current layer tree and keeps both sections visible", async () => {
  vi.spyOn(api, "resources").mockResolvedValue({
    items: [],
    total: 0,
    limit: 24,
    offset: 0,
  });
  vi.spyOn(api, "dataSchemaSummary").mockRejectedValue(new Error("No schema"));
  vi.spyOn(api, "mapCompositions").mockResolvedValue({
    items: [],
    availableAudienceGroups: [],
  });
  const projects = Array.from({ length: 16 }, (_, index) => ({
    ...firstProject,
    id: index + 1,
    name: index === 0 ? firstProject.name : `调查工程 ${index + 1}`,
  }));
  vi.spyOn(api, "workspaces").mockResolvedValue({
    items: projects,
    total: projects.length,
    limit: 24,
    offset: 0,
    availableAccessGroups: [],
  });
  const groups = Array.from({ length: 24 }, (_, index) =>
    createEmptyLayerGroup(`调查图层组 ${index + 1}`),
  );
  const source = resourceFixture({ name: "塔里木河调查记录" });
  const geojson = { type: "FeatureCollection" as const, features: [] };
  vi.spyOn(api, "resourceProfile").mockImplementation(async (resource) => ({
    resource,
    fields: [],
    featureCount: 0,
    geometryType: "Point",
    bounds: [],
  }));
  vi.spyOn(api, "queryResource").mockResolvedValue({
    resourceId: source.id,
    resourceName: source.name,
    totalCount: 0,
    returnedCount: 0,
    limit: 24,
    limitExceeded: false,
    bounds: [],
    elapsedMs: 0,
    fields: [],
    geojson,
    warnings: [],
  });
  groups[0]!.children = ["调查样点", "植被分区", "水系调查"].map(
    (name, index) => ({
      id: `survey-layer-${index}`,
      name,
      layerType: "vector",
      sourceResource: { ...source, id: source.id + index },
      geojson,
      geometryType: "Point",
      visible: true,
      summary: "",
      metadata: {},
      symbolization: cloneDefaultVectorSymbolization(),
      fields: [],
    }),
  );
  const workspace = vi.spyOn(api, "workspace").mockResolvedValue({
    ...firstProject,
    snapshot: workspaceSnapshot(groups, null, null),
  });

  render(
    <MemoryRouter initialEntries={["/map"]}>
      <ConfigProvider theme={appTheme}>
        <AntApp>
          <AppContext.Provider
            value={{
              bootstrap,
              user: null,
              setBootstrap: vi.fn(),
              setUser: vi.fn(),
            }}
          >
            <MapPage />
          </AppContext.Provider>
        </AntApp>
      </ConfigProvider>
    </MemoryRouter>,
  );

  expect(screen.queryByRole("tab", { name: /图层$/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: "工程" }));
  const current = screen.getByRole("region", { name: "当前工程" });
  const saved = screen.getByRole("region", { name: "已保存的工程" });
  function expectPriorityLayout() {
    const upper = current.getBoundingClientRect();
    const lower = saved.getBoundingClientRect();
    expect(upper.height / (lower.bottom - upper.top)).toBeGreaterThan(0.65);
    const heading = within(current)
      .getByRole("heading", { name: "当前工程" })
      .getBoundingClientRect();
    for (const name of ["保存为工程", "新建图层组"]) {
      const button = within(current).getByRole("button", { name });
      const bounds = button.getBoundingClientRect();
      expect(bounds.width).toBeLessThanOrEqual(36);
      expect(bounds.left).toBeGreaterThan(heading.right);
      expect(
        Math.abs(
          bounds.top + bounds.height / 2 - heading.top - heading.height / 2,
        ),
      ).toBeLessThan(1);
    }
  }
  expect(within(current).getByText("暂无已加载图层")).toBeVisible();
  expectPriorityLayout();
  expect(await within(saved).findByText(firstProject.name)).toBeVisible();
  fireEvent.click(
    within(saved).getAllByRole("button", { name: /加\s*载/ })[0]!,
  );

  const tree = await within(current).findByRole("tree");
  expect(within(tree).getByText("调查图层组 1")).toBeVisible();
  const layerRow = within(tree).getByRole("treeitem", { name: "调查样点" });
  expect(layerRow.getBoundingClientRect().height).toBeLessThanOrEqual(34);
  expect(workspace).toHaveBeenCalledWith(firstProject.id);
  expect(screen.getByRole("tab", { name: "工程" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  function expectBothSectionsScrollable() {
    const upper = current.querySelector<HTMLElement>(
      ".workspace-project-scroll",
    )!;
    const lower = saved.querySelector<HTMLElement>(
      ".workspace-project-scroll",
    )!;
    expect(upper.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      lower.getBoundingClientRect().top,
    );
    expect(lower.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      window.innerHeight,
    );
    for (const scroll of [upper, lower]) {
      expect(scroll.clientHeight).toBeGreaterThan(0);
      expect(scroll.scrollHeight).toBeGreaterThan(scroll.clientHeight);
      expect(getComputedStyle(scroll).overflowY).toBe("auto");
    }
  }

  expectBothSectionsScrollable();
  expectPriorityLayout();
  const spatialQuery = screen.getByRole("complementary", {
    name: "空间查询面板",
  });
  await page.screenshot({
    path: "../../test-results/map-projects-desktop.png",
  });
  await page.viewport(390, 844);
  fireEvent.click(screen.getByRole("button", { name: "数据与工程" }));
  expectBothSectionsScrollable();
  expectPriorityLayout();
  expect(spatialQuery).not.toBeVisible();
  await page.screenshot({ path: "../../test-results/map-projects-mobile.png" });
  fireEvent.click(screen.getByRole("button", { name: "地图" }));
  expect(spatialQuery).toBeVisible();
});

function OpenArchivedTopic() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate("/map?compositionId=17")}>
      打开历史专题
    </button>
  );
}

it("edits a thematic snapshot independently of a deactivated source workspace", async () => {
  vi.spyOn(api, "resources").mockResolvedValue({
    items: [],
    total: 0,
    limit: 24,
    offset: 0,
  });
  vi.spyOn(api, "dataSchemaSummary").mockRejectedValue(new Error("No schema"));
  vi.spyOn(api, "workspaces").mockResolvedValue({
    items: [],
    total: 0,
    limit: 24,
    offset: 0,
    availableAccessGroups: [],
  });
  vi.spyOn(api, "mapCompositions").mockResolvedValue({
    items: [],
    availableAudienceGroups: [],
  });
  const workspace = vi
    .spyOn(api, "workspace")
    .mockRejectedValue(new Error("来源工程已停用"));
  const composition: MapComposition = {
    id: 17,
    projectId: 42,
    projectTagId: 1,
    projectName: "来源工程",
    sourceProjectStatus: "inactive",
    name: "旧工程的独立专题",
    description: "",
    status: "draft",
    layout: {},
    owner: firstProject.owner,
    audienceGroups: [],
    versions: [],
    isOwner: true,
    canPreview: false,
    canDownload: false,
    canEditLayout: true,
    canPublish: false,
    canUnpublish: false,
    canRestoreProject: false,
    canLoadSourceProject: false,
    canDelete: true,
    createdAt: firstProject.createdAt,
    updatedAt: firstProject.updatedAt,
    editingWorkspaceSnapshot: workspaceSnapshot(
      [createEmptyLayerGroup("专题快照图层组")],
      null,
      null,
    ),
  };
  const getComposition = vi
    .spyOn(api, "mapComposition")
    .mockResolvedValue(composition);
  const restoredGroup = createEmptyLayerGroup("专题快照图层组");
  let resolveSource!: (
    value: Awaited<ReturnType<typeof restoreWorkspaceGroups>>,
  ) => void;
  vi.mocked(restoreWorkspaceGroups).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveSource = resolve;
      }),
  );
  render(
    <MemoryRouter initialEntries={["/map"]}>
      <ConfigProvider theme={appTheme}>
        <AntApp>
          <AppContext.Provider
            value={{
              bootstrap,
              user: null,
              setBootstrap: vi.fn(),
              setUser: vi.fn(),
            }}
          >
            <OpenArchivedTopic />
            <MapPage />
          </AppContext.Provider>
        </AntApp>
      </ConfigProvider>
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("tab", { name: "工程" }));
  const current = screen.getByRole("region", { name: "当前工程" });
  fireEvent.click(within(current).getByRole("button", { name: /新建图层组$/ }));
  const layerTreeBeforeOpening = (await within(current).findByRole("tree"))
    .textContent;
  fireEvent.click(screen.getByRole("button", { name: "打开历史专题" }));
  const editor = await screen.findByRole("dialog", { name: composition.name });
  expect(within(editor).getByRole("status")).toHaveTextContent(
    "正在恢复专题图层",
  );
  expect(within(editor).queryByText("专题快照图层组")).not.toBeInTheDocument();
  resolveSource({ groups: [restoredGroup], issues: [] });
  expect(await within(editor).findByText("专题快照图层组")).toBeVisible();
  expect(workspace).not.toHaveBeenCalled();
  expect(getComposition).toHaveBeenCalledOnce();
  expect(within(current).queryByRole("tree")?.textContent).toEqual(
    layerTreeBeforeOpening,
  );
});
