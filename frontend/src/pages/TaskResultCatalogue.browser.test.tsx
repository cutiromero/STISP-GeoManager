import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { App } from "antd";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { requestJson } from "../api/client";
import TaskResultCatalogue from "./TaskResultCatalogue";
import { setActiveProject } from "../projects/session";

vi.mock("../api/client", async (original) => ({
  ...(await original<typeof import("../api/client")>()),
  requestJson: vi.fn(),
}));

it("按任务展示图表，明确确认后登记主成果", async () => {
  const groupId = "f6c850b0-0915-4d02-aaf6-174f33c62ebc";
  setActiveProject("2");
  let registered = false;
  vi.mocked(requestJson).mockImplementation(async (url) => {
    if (url.includes("registration")) {
      registered = true;
      return { id: 33, scene: "landcover" } as never;
    }
    return {
      hasMore: false,
      items: [
        {
          id: groupId,
          workflowId: groupId,
          name: "环江一次解译任务",
          createdAt: "2026-11-18T14:00:00Z",
          total: 2,
          items: [
            {
              id: 500,
              taskId: "f6c850b0-0915-4d02-aaf6-174f33c62ebd",
              taskName: "固定分类",
              name: "区域分类图",
              kind: "raster",
              resourceId: 77,
              canRegister: true,
              registered,
            },
            {
              id: 501,
              taskId: "f6c850b0-0915-4d02-aaf6-174f33c62ebe",
              taskName: "面积统计",
              name: "面积统计表",
              kind: "table",
              resourceId: 78,
              canRegister: false,
              registered: false,
            },
          ],
        },
      ],
    } as never;
  });
  render(
    <App>
      <MemoryRouter>
        <TaskResultCatalogue projectId="2" groupId={groupId} />
      </MemoryRouter>
    </App>,
  );
  const button = await screen.findByRole("button", { name: "登记为正式成果" });
  expect(screen.getByText("环江一次解译任务")).toBeVisible();
  expect(screen.getByText("面积统计表")).toBeVisible();
  expect(
    screen.getByRole("link", { name: "面积统计", exact: true }),
  ).toHaveAttribute(
    "href",
    "/compute?task=f6c850b0-0915-4d02-aaf6-174f33c62ebe&projectTagId=2",
  );
  fireEvent.click(button);
  const dialog = await screen.findByRole("dialog", {
    name: "确认登记为正式成果",
  });
  expect(registered).toBe(false);
  const confirm = within(dialog).getByRole("button", { name: "正式登记" });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  await waitFor(() =>
    expect(screen.getByText("正式成果", { exact: true })).toBeVisible(),
  );
  expect(requestJson).toHaveBeenCalledWith(
    "/api/ecology/monitoring/registration/",
    { method: "POST", body: { outputId: 500 } },
  );
  expect(
    vi
      .mocked(requestJson)
      .mock.calls.filter(([url]) => url.includes("/registration/")),
  ).toHaveLength(1);
});

it("直接从截断提示进入独立计算任务查看完整成果", async () => {
  const taskId = "e17fc0ef-2033-4505-81fd-da2a47c7ae09";
  vi.mocked(requestJson).mockResolvedValue({
    hasMore: false,
    items: [
      {
        id: taskId,
        workflowId: null,
        name: "单项计算任务",
        createdAt: "2026-11-18T14:00:00Z",
        total: 120,
        items: [
          {
            id: 502,
            taskId,
            taskName: "地物提取",
            name: "分类成果",
            kind: "raster",
            resourceId: 79,
            canRegister: false,
            registered: false,
          },
        ],
      },
    ],
  });
  render(
    <App>
      <MemoryRouter>
        <TaskResultCatalogue projectId="2" groupId={taskId} />
      </MemoryRouter>
    </App>,
  );
  const taskLink = await screen.findByRole("link", { name: "查看计算任务" });
  expect(taskLink).toHaveAttribute(
    "href",
    `/compute?task=${taskId}&projectTagId=2`,
  );
  expect(taskLink.closest(".ant-alert")).toHaveTextContent("此处显示前 1 项");
});
