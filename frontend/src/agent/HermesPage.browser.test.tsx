import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { App } from "antd";
import { Suspense } from "react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { ApiError, requestEventStream, requestJson } from "../api/client";
import AgentRuntimeRoute from "./AgentRuntimeRoute";
import HermesPage from "./HermesPage";

vi.mock("../components/WorkspaceHeader", () => ({ default: () => null }));
vi.mock("../contexts/AppContext", () => ({
  useAppContext: () => ({ user: { id: 17, permissions: {} } }),
}));
vi.mock("../projects/ProjectContext", () => ({
  useProjectContext: () => ({
    current: "1",
    projects: [{ id: 1, name: "公开" }],
  }),
}));
vi.mock("./AgentPage", () => ({
  default: ({ runtimeSwitch }: { runtimeSwitch?: React.ReactNode }) => (
    <div>原有记录页面{runtimeSwitch}</div>
  ),
}));
vi.mock("../api/client", async (load) => ({
  ...(await load<typeof import("../api/client")>()),
  requestJson: vi.fn(),
  requestEventStream: vi.fn(),
}));

it("uses the platform workspace and composer with native Hermes sessions and an on-demand tools panel", async () => {
  const prefix = "/api/agent/hermes";
  const session = {
    id: "stisp_test",
    title: "新会话",
    last_run_id: null,
    internet_enabled: true,
  };
  const output =
    "已读取业务流目录 【证据 3、99】 [证据 4]\n[公开来源](https://science.nasa.gov/mission/landsat-9/)\n[面积表](/api/compute/outputs/47/file/?projectTagId=1)\n/api/compute/outputs/48/file/?projectTagId=1，另见 /api/compute/outputs/49/file/?projectTagId=2\n[历史知识链接](/resources/knowledge-base?entryId=12&projectTagId=1)\n[其他项目知识](/resources/knowledge-base?entryId=13&projectTagId=2)";
  const runId = "run_test";
  let completed = false;
  const request = vi.mocked(requestJson);
  request.mockImplementation(async (address, options) => {
    switch (address.slice(prefix.length)) {
      case "/v1/capabilities":
        return {
          session_modes: ["agent"],
          public_web_enabled: true,
          reasoning_efforts: ["none", "low", "medium", "xhigh"],
        };
      case "/api/sessions?mode=agent":
        return { data: [], has_more: false };
      case "/api/sessions":
        expect(options?.method).toBe("POST");
        expect(options?.body).toEqual({
          mode: "agent",
          internet_enabled: true,
        });
        return { session };
      case `/api/sessions/${session.id}`:
        expect(options).toMatchObject({
          method: "PATCH",
          body: { internet_enabled: false },
        });
        return { session: { ...session, internet_enabled: false } };
      case "/v1/skills":
        return {
          data: [{ name: "research-workflow", description: "科研业务流指南" }],
        };
      case "/v1/toolsets":
        return {
          data: [
            {
              name: "web",
              label: "Web",
              enabled: true,
              configured: true,
              tools: ["web_search", "web_extract"],
            },
            {
              name: "skills",
              label: "Skills",
              enabled: true,
              tools: ["skill_view"],
            },
            {
              name: "unavailable",
              label: "不可用工具",
              enabled: false,
              tools: [],
            },
          ],
        };
      case "/v1/runs":
        expect(options?.body).toEqual({
          input: "查看发布流程",
          session_id: session.id,
          reasoning_effort: "xhigh",
        });
        expect(options?.idempotencyKey).toBeTruthy();
        return { run_id: runId, status: "started" };
      case `/v1/runs/${runId}`:
        return {
          status: completed ? "completed" : "running",
          output,
        };
      case `/api/sessions/${session.id}/messages`:
        return {
          data: [
            { id: 1, role: "user", content: "查看发布流程", timestamp: 10 },
            {
              id: 2,
              role: "assistant",
              content: "先检索项目知识",
              timestamp: 12,
              finish_reason: "tool_calls",
              reasoning_content: "核对当前项目。",
              tool_calls: [
                {
                  id: "first",
                  function: {
                    name: "tool_call",
                    arguments: JSON.stringify({
                      calls: [
                        {
                          name: "search_knowledge",
                          arguments: { query: "发布" },
                        },
                      ],
                    }),
                  },
                },
                {
                  id: "output",
                  function: {
                    name: "tool_call",
                    arguments: JSON.stringify({
                      name: "read_research_output",
                      arguments: { outputId: 47 },
                    }),
                  },
                },
                { id: "web", function: { name: "web_search" } },
              ],
            },
            {
              id: 3,
              role: "tool",
              tool_name: "tool_call",
              tool_call_id: "first",
              timestamp: 14,
              content: [
                {
                  type: "text",
                  text: JSON.stringify({
                    items: [
                      {
                        evidenceId: 3,
                        title: "研究目录",
                        sources: [
                          {
                            title: "公开手册",
                            url: "https://example.org/reference",
                          },
                        ],
                      },
                      {
                        id: 12,
                        evidenceId: 4,
                        title: "项目规则",
                        summary: "适用范围说明",
                      },
                    ],
                  }),
                },
              ],
            },
            {
              id: 4,
              role: "tool",
              tool_name: "tool_call",
              tool_call_id: "output",
              content: JSON.stringify({
                taskId: "f8c01bb8-b122-4e13-b480-aee6f4862d98",
                output: {
                  id: 47,
                  label: "冰川面积",
                  downloadUrl: "/api/compute/outputs/47/file/?projectTagId=1",
                },
              }),
            },
            {
              id: 5,
              role: "tool",
              tool_name: "web_search",
              tool_call_id: "web",
              content: JSON.stringify({
                results: [
                  { url: "https://example.org/glacier", title: "冰川网页资料" },
                ],
              }),
            },
            {
              id: 6,
              role: "assistant",
              content: [{ type: "text", text: output }],
              timestamp: 20,
            },
          ],
        };
      default:
        throw new Error(`Unexpected request ${address}`);
    }
  });
  let finish = () => {};
  vi.mocked(requestEventStream).mockImplementation(async (url, onEvent) => {
    expect(url).toBe(`${prefix}/v1/runs/${runId}/events?last_seq=-1`);
    onEvent("message", {
      seq: 1,
      event: "reasoning.delta",
      delta: "核对当前项目。",
    });
    onEvent("message", {
      seq: 2,
      event: "message.interim",
      text: "先检索项目知识",
    });
    onEvent("message", {
      seq: 3,
      event: "tool.started",
      tool: "search_knowledge",
      tool_call_id: "first",
    });
    onEvent("message", {
      seq: 4,
      event: "tool.completed",
      tool: "search_knowledge",
      tool_call_id: "first",
    });
    onEvent("message", {
      seq: 5,
      event: "message.delta",
      delta: "正在读取目录",
    });
    await new Promise<void>((resolve) => {
      finish = resolve;
    });
    completed = true;
  });

  const { container } = render(
    <App>
      <MemoryRouter initialEntries={["/agent/workbench?runtime=hermes"]}>
        <HermesPage />
      </MemoryRouter>
    </App>,
  );
  const message = await screen.findByRole("textbox", { name: "输入消息" });
  expect(message).toHaveAttribute("placeholder", "输入问题或任务");
  expect(message).toHaveAccessibleDescription("Enter 发送 · Shift+Enter 换行");
  expect(
    container.querySelector(".agent-main .agent-composer")?.contains(message),
  ).toBe(true);
  expect(
    container.querySelector("#agent-conversation-sidebar .agent-history"),
  ).toBeTruthy();
  expect(request.mock.calls.some(([path]) => path.endsWith("/v1/skills"))).toBe(
    false,
  );

  const tools = screen.getByRole("button", { name: "技能与工具" });
  expect(tools.closest(".agent-composer-tools")).toBeTruthy();
  fireEvent.click(tools);
  const skill = await screen.findByText("research-workflow");
  await waitFor(() => expect(skill).toBeVisible());
  expect(screen.getByText("科研业务流指南")).toBeVisible();
  expect(screen.getByText("skill_view")).toBeVisible();
  expect(screen.getByText("web_search")).toBeVisible();
  expect(screen.queryByText("不可用工具")).toBeNull();
  fireEvent.click(tools);
  const internet = screen.getByRole("button", { name: "联网检索" });
  expect(internet).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(internet);
  expect(internet).toHaveAttribute("aria-pressed", "true");

  const effort = screen.getByRole("button", { name: "调整思考强度" });
  expect(effort).toHaveTextContent("标准");
  fireEvent.click(effort);
  fireEvent.click(await screen.findByRole("menuitem", { name: "深度" }));
  fireEvent.change(message, { target: { value: "查看发布流程" } });
  fireEvent.click(screen.getByRole("button", { name: "发送" }));
  expect(await screen.findByText("正在读取目录")).toBeVisible();
  fireEvent.click(screen.getByText("思考过程"));
  expect(screen.getByText("核对当前项目。")).toBeVisible();
  expect(screen.getByText("先检索项目知识")).toBeVisible();
  expect(
    screen.getByText("检索知识", { selector: "summary span" }),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "停止回答" })).toBeVisible();
  finish();
  await waitFor(() => expect(screen.queryByText("正在读取目录")).toBeNull());
  const transcript = container.querySelector<HTMLElement>(".agent-messages")!;
  expect(await within(transcript).findByText(/已读取业务流目录/)).toBeVisible();
  fireEvent.click(
    within(transcript).getByRole("button", { name: "用时 10 秒" }),
  );
  expect(within(transcript).getByText("先检索项目知识")).toBeVisible();
  const cite = within(transcript).getByRole("link", { name: /证据 3/ });
  expect(cite).toHaveAttribute("href", "https://example.org/reference");
  fireEvent.click(cite);
  expect(await screen.findByRole("link", { name: "公开手册" })).toHaveAttribute(
    "href",
    "https://example.org/reference",
  );
  expect(
    within(transcript).queryByRole("link", { name: /证据 99/ }),
  ).not.toBeInTheDocument();
  expect(
    within(transcript).getByRole("link", { name: /证据 4/ }),
  ).toHaveAttribute("href", "/knowledge-base?entryId=12&projectTagId=1");
  expect(
    within(transcript).getByRole("link", { name: "历史知识链接" }),
  ).toHaveAttribute("href", "/knowledge-base?entryId=12&projectTagId=1");
  expect(
    within(transcript).queryByRole("link", { name: "其他项目知识" }),
  ).toBeNull();
  expect(
    within(transcript).getByRole("link", { name: "面积表" }),
  ).toHaveAttribute("href", "/api/compute/outputs/47/file/?projectTagId=1");
  expect(
    within(transcript).getByRole("link", { name: /outputs\/48/ }),
  ).toBeVisible();
  expect(
    within(transcript).queryByRole("link", { name: /outputs\/49/ }),
  ).toBeNull();
  expect(
    within(transcript).getByRole("link", { name: "下载冰川面积" }),
  ).toBeVisible();
  fireEvent.click(within(transcript).getByText("网页来源"));
  expect(
    within(transcript).getByRole("link", { name: "冰川网页资料" }),
  ).toHaveAttribute("href", "https://example.org/glacier");
  expect(within(transcript).getByText("查看发布流程")).toHaveClass(
    "agent-user-message",
  );
  expect(within(transcript).getAllByText("MH-Agent")).toHaveLength(1);
  expect(
    within(transcript).getByRole("link", { name: "公开来源" }),
  ).toHaveAttribute("target", "_blank");
  fireEvent.click(internet);
  await waitFor(() =>
    expect(internet).toHaveAttribute("aria-pressed", "false"),
  );
});

it("keeps the classic runtime as the default and allows explicit switching", async () => {
  const request = vi.mocked(requestJson);
  request.mockClear();
  request.mockImplementation(async (address) => {
    if (address.endsWith("/v1/capabilities"))
      return { session_modes: ["agent"] };
    if (address.includes("/api/sessions")) return { data: [], has_more: false };
    throw new Error(`Unexpected request ${address}`);
  });
  render(
    <App>
      <MemoryRouter initialEntries={["/agent/workbench?projectTagId=1"]}>
        <Suspense>
          <AgentRuntimeRoute />
        </Suspense>
      </MemoryRouter>
    </App>,
  );
  expect(await screen.findByText("原有记录页面")).toBeVisible();
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("新版"));
  expect(
    await screen.findByRole("textbox", { name: "输入消息" }),
  ).toBeVisible();
  expect(screen.getByRole("button", { name: "联网检索" })).toBeDisabled();
  fireEvent.click(screen.getByText("经典版"));
  expect(await screen.findByText("原有记录页面")).toBeVisible();
});

it("keeps an explicit Hermes route in Hermes when a classic conversation parameter is present", async () => {
  vi.mocked(requestJson).mockImplementation(async (address) => {
    if (address.endsWith("/v1/capabilities"))
      return { session_modes: ["agent"] };
    if (address.includes("/api/sessions")) return { data: [] };
    throw new Error(`Unexpected request ${address}`);
  });
  render(
    <App>
      <MemoryRouter
        initialEntries={["/agent/workbench?runtime=hermes&conversationId=17"]}
      >
        <Suspense>
          <AgentRuntimeRoute />
        </Suspense>
      </MemoryRouter>
    </App>,
  );
  expect(
    await screen.findByRole("textbox", { name: "输入消息" }),
  ).toBeVisible();
  expect(screen.queryByText("原有记录页面")).toBeNull();
});

it("offers the authorized mode before opening a session", async () => {
  const request = vi.mocked(requestJson);
  request.mockClear();
  request.mockImplementation(async (address) => {
    if (address.endsWith("/v1/capabilities"))
      return { session_modes: ["chat"] };
    if (address.endsWith("/api/sessions?mode=chat")) return { data: [] };
    throw new Error(`Unexpected request ${address}`);
  });
  render(
    <App>
      <MemoryRouter initialEntries={["/agent/workbench?runtime=hermes"]}>
        <HermesPage key="mode-check" />
      </MemoryRouter>
    </App>,
  );
  const chat = await screen.findByRole("link", { name: "打开快速对话" });
  expect(chat).toHaveAttribute("href", "/agent/chat?runtime=hermes");
  expect(
    request.mock.calls.some(([address]) => address.includes("/api/sessions")),
  ).toBe(false);
});

it("opens a versioned research task with the shared data picker and native task list", async () => {
  const session = { id: "stisp_research", title: "新会话", last_run_id: null };
  const taskId = "f8c01bb8-b122-4e13-b480-aee6f4862d98";
  const longTitle =
    "核对字段值并整理每份调查样点的日期、海拔、定位坐标和原始登记表";
  const plan = {
    revision: 1,
    todos: [
      { id: "inspect", content: "检查样点字段", status: "in_progress" },
      {
        id: "validate",
        content: longTitle,
        status: "pending",
        parent: "inspect",
      },
    ],
  };
  const path = {
    versionId: 17,
    name: "科研资料摘要",
    suggestedSteps: [
      {
        id: "collect",
        title: "整理调查样点",
        direction: "确认样点表完整",
        after: [],
      },
      {
        id: "summarize",
        title: "汇总调查资料",
        direction: "按调查日期汇总字段",
        after: ["collect"],
      },
    ],
  };
  const savedMessages = [
    {
      id: 1,
      role: "tool",
      tool_name: "get_research_workflow",
      content: JSON.stringify(path),
    },
    {
      id: 2,
      role: "tool",
      tool_name: "get_research_workflow",
      content: JSON.stringify({
        ...path,
        versionId: 90,
        name: "玛纳斯冰川解译",
      }),
    },
    {
      id: 3,
      role: "tool",
      tool_name: "submit_research_compute",
      content: JSON.stringify({ taskId }),
    },
  ];
  const finishedPlan = {
    revision: 3,
    todos: [
      ...plan.todos.map((task) => ({ ...task, status: "completed" })),
      { id: "report", content: "交付调查报告", status: "completed" },
    ],
  };
  const linkMessage = {
    id: 5,
    role: "tool",
    tool_name: "get_platform_link",
    content: JSON.stringify({
      page: "compute",
      title: "打开计算中心",
      projectId: 1,
      url: "/compute?projectTagId=1",
    }),
  };
  let platformLinkReady = false;
  let runningPlan: typeof plan | undefined;
  let finished = false;
  let submitted = "";
  const transcript = () => [
    { id: 0, role: "user", content: submitted },
    ...savedMessages,
    ...(runningPlan
      ? [
          {
            id: 7,
            role: "assistant",
            tool_calls: [
              {
                id: "call_todo",
                function: {
                  name: "tool_call",
                  arguments: JSON.stringify({
                    calls: [
                      {
                        name: "todo_list",
                        arguments: { todos: runningPlan.todos },
                      },
                    ],
                  }),
                },
              },
            ],
          },
          {
            id: 8,
            role: "tool",
            tool_name: "tool_call",
            tool_call_id: "call_todo",
            content: JSON.stringify(finished ? finishedPlan : runningPlan),
          },
        ]
      : []),
    ...(platformLinkReady ? [linkMessage] : []),
  ];
  vi.mocked(requestJson).mockImplementation(async (address, options) => {
    if (address.endsWith("/v1/capabilities"))
      return { session_modes: ["agent"] };
    if (address.endsWith("/api/sessions?mode=agent")) return { data: [] };
    if (address.endsWith("/api/sessions")) return { session };
    if (address.includes("/workflow-uploads/references/")) {
      return {
        total: 1,
        directories: [{ id: 5, name: "样地" }],
        items: [
          {
            id: 42,
            name: "调查样点",
            dataType: "table",
            description: "野外样点",
          },
        ],
      };
    }
    if (address.endsWith("/v1/runs")) {
      const body = options?.body as { input?: string } | undefined;
      expect(body).toMatchObject({
        input: expect.stringMatching(/版本编号 17[\s\S]*核对调查资料[\s\S]*42/),
        session_id: session.id,
      });
      submitted = body?.input ?? "";
      return { run_id: "run_research", status: "started" };
    }
    if (address.endsWith("/v1/runs/run_research"))
      return {
        status: finished ? "completed" : "running",
        output: "已完成资料检查",
      };
    if (address.endsWith(`/api/sessions/${session.id}/messages?latest=true`))
      return { data: transcript() };
    if (address.endsWith(`/api/sessions/${session.id}/messages`)) {
      return {
        data: [
          ...transcript(),
          { id: 9, role: "assistant", content: "已完成资料检查" },
        ],
      };
    }
    throw new Error(`Unexpected request ${address}`);
  });

  let complete = () => {};
  let startPlan = () => {};
  let update = () => {};
  let deliverLink = () => {};
  vi.mocked(requestEventStream).mockImplementation(async (_, onEvent) => {
    onEvent("message", {
      seq: 1,
      event: "tool.completed",
      tool: "get_research_workflow",
      preview: '{"versionId":17,"suggestedSteps":[...',
      error: false,
    });
    startPlan = () => {
      runningPlan = plan;
      onEvent("message", {
        seq: 2,
        event: "tool.completed",
        tool: "todo_list",
        tool_call_id: "call_todo",
        preview: "",
        error: false,
      });
    };
    update = () => {
      runningPlan = {
        revision: 2,
        todos: plan.todos.map((task) => ({ ...task, status: "completed" })),
      };
      onEvent("message", {
        seq: 3,
        event: "tool.completed",
        tool: "todo_list",
      });
    };
    deliverLink = () => {
      platformLinkReady = true;
      onEvent("message", {
        seq: 4,
        event: "tool.completed",
        tool: "get_platform_link",
        preview: linkMessage.content,
        error: false,
      });
    };
    await new Promise<void>((resolve) => {
      complete = resolve;
    });
    finished = true;
  });

  render(
    <App>
      <MemoryRouter
        initialEntries={[
          {
            pathname: "/agent/workbench",
            search: "?runtime=hermes",
            state: {
              hermesWorkflow: {
                title: "科研资料摘要",
                goal: "核对调查资料",
                versionId: 17,
                projectId: "1",
              },
            },
          },
        ]}
      >
        <HermesPage />
      </MemoryRouter>
    </App>,
  );
  expect(await screen.findByRole("textbox", { name: "输入消息" })).toHaveValue(
    "核对调查资料",
  );
  expect(screen.queryByRole("complementary", { name: "任务进度" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "选择系统数据" }));
  fireEvent.click(
    await screen.findByRole("checkbox", { name: "选择调查样点" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "加入本次任务" }));
  fireEvent.click(screen.getByRole("button", { name: "发送" }));
  await waitFor(() =>
    expect(requestJson).toHaveBeenCalledWith(
      expect.stringContaining(
        `/api/sessions/${session.id}/messages?latest=true`,
      ),
      expect.anything(),
    ),
  );
  expect(screen.queryByRole("complementary", { name: "任务进度" })).toBeNull();
  act(startPlan);
  const progress = await screen.findByRole("complementary", {
    name: "任务进度",
  });
  const task = await within(progress).findByRole("button", {
    name: `${longTitle} 待处理`,
  });
  expect(task).toBeVisible();
  const label = within(task).getByText(longTitle);
  expect(getComputedStyle(label).textOverflow).toBe("ellipsis");
  expect(label.scrollWidth).toBeGreaterThan(label.clientWidth);
  expect(
    within(progress).queryByRole("region", { name: "节点详情" }),
  ).toBeNull();
  const main = screen.getByRole("textbox", { name: "输入消息" });
  expect(progress.getBoundingClientRect().left).toBeGreaterThan(
    main.getBoundingClientRect().right,
  );
  fireEvent.click(task);
  const inlineDetail = within(progress).getByRole("region", {
    name: "节点详情",
  });
  expect(within(inlineDetail).getByText(longTitle)).toBeVisible();
  expect(
    within(inlineDetail).getByRole("button", { name: "检查样点字段" }),
  ).toBeVisible();
  act(update);
  expect(await within(progress).findByText("2 / 2")).toBeVisible();
  expect(within(inlineDetail).getByText("已完成")).toBeVisible();
  act(deliverLink);
  expect(
    await screen.findByRole("link", { name: /打开计算中心/ }),
  ).toHaveAttribute("href", "/compute?projectTagId=1");

  fireEvent.click(within(progress).getByRole("tab", { name: "业务流" }));
  expect(within(progress).queryByText("玛纳斯冰川解译")).toBeNull();
  fireEvent.click(
    await within(progress).findByRole("button", {
      name: "汇总调查资料 建议步骤",
    }),
  );
  const workflowDetail = within(progress).getByRole("region", {
    name: "节点详情",
  });
  expect(within(workflowDetail).getByText("按调查日期汇总字段")).toBeVisible();
  fireEvent.click(
    within(progress).getByRole("button", { name: "展开任务进度" }),
  );
  const drawer = await screen.findByRole("dialog", { name: "任务进度" });
  const expanded = within(drawer).getByRole("region", { name: "节点详情" });
  expect(within(expanded).getByText("按调查日期汇总字段")).toBeVisible();
  fireEvent.click(
    within(expanded).getByRole("button", { name: "整理调查样点" }),
  );
  expect(within(expanded).getByText("确认样点表完整")).toBeVisible();
  fireEvent.keyDown(drawer, { key: "Escape", code: "Escape", keyCode: 27 });
  await waitFor(() => expect(drawer).not.toBeVisible());
  await page.viewport(390, 844);
  try {
    expect(within(progress).queryByRole("tab", { name: "业务流" })).toBeNull();
    fireEvent.click(
      within(progress).getByRole("button", { name: "展开任务进度" }),
    );
    const narrowDrawer = await screen.findByRole("dialog", {
      name: "任务进度",
    });
    expect(within(narrowDrawer).getByText("确认样点表完整")).toBeVisible();
    fireEvent.click(
      within(narrowDrawer).getByRole("button", { name: "Close" }),
    );
    await waitFor(() => expect(narrowDrawer).not.toBeVisible());
  } finally {
    await page.viewport(1600, 900);
  }
  complete();
  expect(
    await screen.findByRole("link", { name: "查看计算任务" }),
  ).toHaveAttribute("href", `/compute?task=${taskId}&projectTagId=1`);
  expect(
    await screen.findByRole("link", { name: /打开计算中心/ }),
  ).toHaveAttribute("href", "/compute?projectTagId=1");
  expect(await within(progress).findByText("本轮已结束")).toBeVisible();
  fireEvent.click(within(progress).getByRole("tab", { name: "任务清单" }));
  expect(within(progress).getByText("3 / 3")).toBeVisible();
  expect(
    within(progress).getByRole("button", { name: "交付调查报告 已完成" }),
  ).toBeVisible();
});

it("selects data in ordinary conversations and keeps selection within a single turn", async () => {
  const session = {
    id: "stisp_material",
    title: "验收会话",
    last_run_id: null,
  };
  const submissions: { input: string; session_id: string }[] = [];
  vi.mocked(requestJson).mockImplementation(async (address, options) => {
    if (address.endsWith("/v1/capabilities"))
      return { session_modes: ["agent"] };
    if (address.endsWith("/api/sessions?mode=agent")) return { data: [] };
    if (address.endsWith("/api/sessions")) return { session };
    if (address.includes("/workflow-uploads/references/")) {
      return {
        total: 1,
        directories: [],
        items: [{ id: 42, name: "调查样点", dataType: "table" }],
      };
    }
    if (address.endsWith("/v1/runs")) {
      submissions.push(options?.body as (typeof submissions)[number]);
      return { run_id: `run_material_${submissions.length}` };
    }
    if (address.includes("/v1/runs/run_material_")) {
      return { status: "completed", output: "已核对资料" };
    }
    if (address.endsWith(`/api/sessions/${session.id}/messages`)) {
      return {
        data: submissions.flatMap(({ input }, index) => [
          { id: index * 2 + 1, role: "user", content: input },
          { id: index * 2 + 2, role: "assistant", content: "已核对资料" },
        ]),
      };
    }
    throw new Error(`Unexpected request ${address}`);
  });
  render(
    <App>
      <MemoryRouter initialEntries={["/agent/workbench?runtime=hermes"]}>
        <HermesPage />
      </MemoryRouter>
    </App>,
  );
  const picker = await screen.findByRole("button", { name: "选择系统数据" });
  async function selectMaterial() {
    fireEvent.click(picker);
    fireEvent.click(
      await screen.findByRole("checkbox", { name: "选择调查样点" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "加入本次任务" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "选择系统数据" })).toBeNull(),
    );
  }
  function send(input: string) {
    fireEvent.change(screen.getByRole("textbox", { name: "输入消息" }), {
      target: { value: input },
    });
    fireEvent.click(screen.getByRole("button", { name: "发送" }));
  }
  await selectMaterial();
  send("核对资料");
  expect(await screen.findByText("已核对资料")).toBeVisible();
  expect(submissions[0]).toMatchObject({
    input: "核对资料\n\n本次选择的资料编号：42",
    session_id: session.id,
  });
  expect(screen.queryByText("调查样点", { exact: true })).toBeNull();
  await selectMaterial();
  send("补充调查样点");
  await waitFor(() =>
    expect(screen.getAllByText("已核对资料")).toHaveLength(2),
  );
  expect(submissions[1]).toMatchObject({
    input: "补充调查样点\n\n本次选择的资料编号：42",
    session_id: session.id,
  });
  await selectMaterial();
  fireEvent.click(screen.getByRole("button", { name: /新建会话/ }));
  expect(screen.queryByText("调查样点", { exact: true })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "验收会话" }));
  expect(await screen.findAllByText("已核对资料")).toHaveLength(2);
  expect(screen.queryByText("调查样点", { exact: true })).toBeNull();
});

it("keeps workflow lookups and read-only task snapshots out of task progress", async () => {
  const session = {
    id: "stisp_lookup",
    title: "业务流查询",
    last_run_id: "run_lookup",
  };
  vi.mocked(requestJson).mockImplementation(async (address) => {
    if (address.endsWith("/v1/capabilities"))
      return { session_modes: ["agent"] };
    if (address.endsWith("/api/sessions?mode=agent"))
      return { data: [session] };
    if (address.endsWith("/v1/runs/run_lookup"))
      return { status: "completed", output: "已找到候选流程" };
    if (address.endsWith(`/api/sessions/${session.id}/messages`)) {
      const previousPlan = JSON.stringify({
        revision: 8,
        todos: [{ id: "old", content: "旧任务", status: "completed" }],
      });
      return {
        data: [
          { id: 1, role: "user", content: "试算调查表" },
          {
            id: 2,
            role: "tool",
            tool_name: "todo_list",
            content: previousPlan,
          },
          { id: 3, role: "user", content: "查找冰川解译业务流" },
          {
            id: 4,
            role: "tool",
            tool_name: "get_research_workflow",
            content: JSON.stringify({
              versionId: 90,
              name: "玛纳斯冰川解译",
              suggestedSteps: [],
            }),
          },
          {
            id: 5,
            role: "assistant",
            tool_calls: [
              {
                id: "call_read",
                function: { name: "todo_list", arguments: "{}" },
              },
            ],
          },
          {
            id: 6,
            role: "tool",
            tool_name: "todo_list",
            tool_call_id: "call_read",
            content: previousPlan,
          },
          { id: 7, role: "assistant", content: "已找到候选流程" },
        ],
      };
    }
    throw new Error(`Unexpected request ${address}`);
  });
  render(
    <App>
      <MemoryRouter initialEntries={["/agent/workbench?runtime=hermes"]}>
        <HermesPage />
      </MemoryRouter>
    </App>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "业务流查询" }));
  expect(await screen.findByText("已找到候选流程")).toBeVisible();
  expect(screen.queryByRole("complementary", { name: "任务进度" })).toBeNull();
});

it("answers queued Hermes questions from the composer with native reply payloads", async () => {
  const prefix = "/api/agent/hermes";
  const run = "/v1/runs/run_control";
  const session = {
    id: "stisp_control",
    title: "需要补充资料",
    last_run_id: "run_control",
  };
  const prompt = (
    prompt_id: string,
    question: string,
    choices: string[] = [],
    multi_select = false,
  ) => ({
    kind: "clarify",
    prompt_id,
    question,
    choices,
    multi_select,
    execution_generation: 4,
  });
  const first = prompt("first", "核对哪些资料？", ["岩性图", "断层线"], true);
  const second = prompt("second", "填写研究区");
  const third = prompt("third", "补充日期");
  const post = vi.fn();
  let replyAttempts = 0;
  vi.mocked(requestJson).mockImplementation(async (address, options) => {
    switch (address.slice(prefix.length)) {
      case "/v1/capabilities":
        return { session_modes: ["agent"] };
      case "/api/sessions?mode=agent":
        return { data: [session] };
      case run:
        return {
          status: "waiting_for_clarify",
          pending_controls: [first, second],
        };
      case `/api/sessions/${session.id}/messages`:
        return { data: [] };
      case `${run}/clarify`:
        post(options?.body);
        if (++replyAttempts === 1) throw new ApiError("回复发送失败", 503);
        return { status: "resolved" };
      case `${run}/approval`:
        post(options?.body);
        return { status: "resolved" };
      default:
        throw new Error(`Unexpected request ${address}`);
    }
  });
  let emit = (_event: Record<string, unknown>) => {};
  vi.mocked(requestEventStream).mockImplementation(
    async (_, onEvent, signal) => {
      emit = (event) => onEvent("message", event);
      await new Promise<void>((resolve) =>
        signal?.addEventListener("abort", () => resolve(), { once: true }),
      );
    },
  );
  render(
    <App>
      <MemoryRouter initialEntries={["/agent/workbench?runtime=hermes"]}>
        <HermesPage />
      </MemoryRouter>
    </App>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "需要补充资料" }));
  const question = await screen.findByRole("region", { name: first.question });
  const main = screen.getByRole("textbox", { name: "输入消息" });
  expect(question.getBoundingClientRect().bottom).toBeLessThan(
    main.getBoundingClientRect().top,
  );
  expect(question.closest(".agent-messages")).toBeNull();
  expect(within(question).getByRole("button", { name: "发送" })).toBeDisabled();
  fireEvent.click(within(question).getByRole("button", { name: "岩性图" }));
  fireEvent.click(within(question).getByRole("button", { name: "断层线" }));
  fireEvent.click(within(question).getByRole("button", { name: "岩性图" }));
  fireEvent.click(within(question).getByRole("button", { name: "收起问题" }));
  fireEvent.click(screen.getByRole("button", { name: "查看待答问题 (2)" }));
  const opened = within(screen.getByRole("region", { name: first.question }));
  expect(opened.getByRole("button", { name: "断层线" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(opened.getByRole("button", { name: "发送" }));
  expect(await opened.findByText("回复发送失败")).toBeVisible();
  await waitFor(() =>
    expect(opened.getByRole("button", { name: "发送" })).toBeEnabled(),
  );
  fireEvent.click(opened.getByRole("button", { name: "发送" }));
  expect(post).toHaveBeenLastCalledWith({
    request_id: "first",
    execution_generation: 4,
    answer: '["断层线"]',
  });
  const next = await screen.findByRole("region", { name: second.question });
  act(() => {
    emit({ seq: 1, event: "clarify.request", ...third });
    emit({
      seq: 2,
      event: "clarify.settled",
      prompt_id: "first",
      execution_generation: 4,
    });
    emit({
      seq: 3,
      event: "approval.request",
      prompt_id: "fourth",
      execution_generation: 4,
      description: "登记计算成果",
      choices: ["once", "deny", "always"],
    });
  });
  fireEvent.change(
    within(next).getByRole("textbox", { name: "自行填写回复" }),
    { target: { value: "都兰" } },
  );
  fireEvent.click(within(next).getByRole("button", { name: "发送" }));
  expect(post).toHaveBeenLastCalledWith({
    request_id: "second",
    execution_generation: 4,
    answer: "都兰",
  });
  const last = await screen.findByRole("region", { name: third.question });
  fireEvent.click(within(last).getByRole("button", { name: "跳过" }));
  expect(post).toHaveBeenLastCalledWith({
    request_id: "third",
    execution_generation: 4,
    answer: "",
  });
  const approval = await screen.findByRole("region", { name: "登记计算成果" });
  expect(within(approval).queryByRole("textbox")).toBeNull();
  const deny = within(approval).getByRole("button", { name: "拒绝" });
  fireEvent.click(deny);
  fireEvent.click(within(approval).getByRole("button", { name: "批准一次" }));
  expect(deny).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(within(approval).getByRole("button", { name: "确认" }));
  expect(post).toHaveBeenLastCalledWith({
    request_id: "fourth",
    execution_generation: 4,
    choice: "once",
  });
  await waitFor(() => expect(approval).not.toBeInTheDocument());
});

it("reads the final run status after the last stream reconnect", async () => {
  let statusReads = 0;
  const stream = vi.mocked(requestEventStream);
  stream.mockClear().mockResolvedValue(undefined);
  vi.mocked(requestJson).mockImplementation(async (address) => {
    if (address.endsWith("/v1/capabilities"))
      return { session_modes: ["agent"] };
    if (address.endsWith("/api/sessions?mode=agent"))
      return {
        data: [
          {
            id: "stisp_reconnect",
            last_run_id: "run_reconnect",
            title: "恢复会话",
          },
        ],
      };
    if (address.endsWith("/v1/runs/run_reconnect"))
      return ++statusReads < 4
        ? { status: "running" }
        : { status: "completed", output: "调查完成" };
    if (address.endsWith("/api/sessions/stisp_reconnect/messages"))
      return {
        data:
          statusReads < 4
            ? []
            : [{ id: 9, role: "assistant", content: "调查完成" }],
      };
    throw new Error(`Unexpected request ${address}`);
  });
  render(
    <App>
      <MemoryRouter initialEntries={["/agent/workbench?runtime=hermes"]}>
        <HermesPage />
      </MemoryRouter>
    </App>,
  );
  expect(await screen.findByText("调查完成")).toBeVisible();
  expect(stream).toHaveBeenCalledTimes(3);
  expect(screen.queryByRole("button", { name: "恢复连接" })).toBeNull();
});

it("confirms an unresolved Hermes run by its admission and generation", async () => {
  const path = "/v1/runs/run_unknown";
  const identity = { admission_id: "admission_1", execution_generation: 4 };
  let settled = false;
  const post = vi.fn();
  vi.mocked(requestJson).mockImplementation(async (address, options) => {
    if (address.endsWith("/v1/capabilities"))
      return { session_modes: ["agent"] };
    if (address.endsWith("/api/sessions?mode=agent"))
      return {
        data: [
          {
            id: "stisp_unknown",
            title: "上轮会话",
            last_run_id: "run_unknown",
          },
        ],
      };
    if (address.endsWith(path))
      return { status: settled ? "cancelled" : "unknown", ...identity };
    if (address.endsWith(`${path}/resolve-unknown`)) {
      post(options);
      settled = true;
      return { status: "terminal" };
    }
    if (address.endsWith("/api/sessions/stisp_unknown/messages"))
      return { data: [] };
    throw new Error(`Unexpected request ${address}`);
  });
  render(
    <App>
      <MemoryRouter initialEntries={["/agent/workbench?runtime=hermes"]}>
        <HermesPage />
      </MemoryRouter>
    </App>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "结束上轮运行" }));
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole("button", { name: "确认结束" }));
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith({ method: "POST", body: identity }),
  );
  fireEvent.change(screen.getByRole("textbox", { name: "输入消息" }), {
    target: { value: "继续研究" },
  });
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "发送" })).toBeEnabled(),
  );
});

it("opens saved history and unlocks the composer after a previous run expires", async () => {
  vi.mocked(requestJson).mockImplementation(async (address) => {
    if (address.endsWith("/v1/capabilities"))
      return { session_modes: ["agent"] };
    if (address.endsWith("/api/sessions?mode=agent"))
      return {
        data: [
          { id: "stisp_past", title: "既有会话", last_run_id: "run_expired" },
        ],
      };
    if (address.endsWith("/v1/runs/run_expired"))
      throw new ApiError("运行已结束", 404);
    if (address.endsWith("/api/sessions/stisp_past/messages"))
      return { data: [{ id: 9, role: "assistant", content: "历史答复" }] };
    throw new Error(`Unexpected request ${address}`);
  });
  render(
    <App>
      <MemoryRouter initialEntries={["/agent/workbench?runtime=hermes"]}>
        <HermesPage />
      </MemoryRouter>
    </App>,
  );
  expect(await screen.findByText("历史答复")).toBeVisible();
  fireEvent.change(screen.getByRole("textbox", { name: "输入消息" }), {
    target: { value: "继续研究" },
  });
  expect(screen.getByRole("button", { name: "发送" })).toBeEnabled();
});

it("shows an empty history search and restores the loaded conversations", async () => {
  vi.mocked(requestJson).mockImplementation(async (address) => {
    if (address.endsWith("/v1/capabilities"))
      return { session_modes: ["agent"] };
    if (address.endsWith("/api/sessions?mode=agent"))
      return {
        data: [{ id: "stisp_history", title: "资料核对", last_run_id: null }],
        has_more: true,
      };
    if (address.endsWith("/api/sessions/stisp_history/messages"))
      return { data: [] };
    throw new Error(`Unexpected request ${address}`);
  });
  render(
    <App>
      <MemoryRouter initialEntries={["/agent/workbench?runtime=hermes"]}>
        <HermesPage />
      </MemoryRouter>
    </App>,
  );
  expect(await screen.findByRole("button", { name: "资料核对" })).toBeVisible();
  const search = screen.getByRole("searchbox", { name: "搜索会话" });
  fireEvent.change(search, { target: { value: "冰川" } });
  expect(screen.getByRole("status")).toHaveTextContent(
    "已加载的会话中没有匹配结果",
  );
  expect(screen.getByRole("button", { name: "更多会话" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "清除搜索" }));
  expect(search).toHaveValue("");
  expect(screen.getByRole("button", { name: "资料核对" })).toBeVisible();
});
