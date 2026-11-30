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
    "已读取业务流目录 [证据 3] [证据 99]\n[公开来源](https://science.nasa.gov/mission/landsat-9/)";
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
            },
            {
              id: 3,
              role: "tool",
              tool_name: "search_knowledge",
              timestamp: 14,
              content: JSON.stringify({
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
                ],
              }),
            },
            { id: 4, role: "assistant", content: output, timestamp: 20 },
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
      tool_name: "todo_list",
      content: JSON.stringify(plan),
    },
    {
      id: 3,
      role: "tool",
      tool_name: "submit_research_compute",
      content: JSON.stringify({ taskId }),
    },
  ];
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
  let submitted = "";
  const transcript = () => [
    { id: 0, role: "user", content: submitted },
    ...savedMessages,
    ...(platformLinkReady ? [linkMessage] : []),
  ];
  let finished = false;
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
          { id: 6, role: "assistant", content: "已完成资料检查" },
        ],
      };
    }
    throw new Error(`Unexpected request ${address}`);
  });

  let complete = () => {};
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
    onEvent("message", {
      seq: 2,
      event: "tool.completed",
      tool: "todo_list",
      preview: JSON.stringify(plan),
      error: false,
    });
    update = () =>
      onEvent("message", {
        seq: 3,
        event: "tool.completed",
        tool: "todo_list",
        preview: JSON.stringify({
          revision: 2,
          todos: plan.todos.map((task) => ({ ...task, status: "completed" })),
        }),
      });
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
  fireEvent.click(screen.getByRole("button", { name: "选择系统数据" }));
  fireEvent.click(
    await screen.findByRole("checkbox", { name: "选择调查样点" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "加入本次任务" }));
  fireEvent.click(screen.getByRole("button", { name: "发送" }));
  const progress = screen.getByRole("complementary", { name: "任务进度" });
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
  expect(within(progress).getByText("2 / 2")).toBeVisible();
  expect(within(inlineDetail).getByText("已完成")).toBeVisible();
  act(deliverLink);
  expect(
    await screen.findByRole("link", { name: /打开计算中心/ }),
  ).toHaveAttribute("href", "/compute?projectTagId=1");

  fireEvent.click(within(progress).getByRole("tab", { name: "业务流" }));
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
