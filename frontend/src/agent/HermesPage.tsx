import {
  ApiOutlined,
  ArrowDownOutlined,
  CloseOutlined,
  CompassOutlined,
  DatabaseOutlined,
  DownOutlined,
  DeleteOutlined,
  GlobalOutlined,
  NodeIndexOutlined,
  PlusOutlined,
  RobotOutlined,
  SendOutlined,
  StopOutlined,
} from "@ant-design/icons";
import {
  Alert,
  Button,
  Flex,
  Input,
  Popconfirm,
  Popover,
  Dropdown,
  Tooltip,
  Space,
  Spin,
  Tag,
  Typography,
} from "antd";
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ApiError, requestEventStream, requestJson } from "../api/client";
import type {
  AgentWorkflowCatalogItem,
  HermesCapabilities,
  HermesMessage as Message,
  HermesMessageList,
  HermesRunAdmission,
  HermesRunCreate,
  HermesRunStatus,
  HermesSession as Session,
  HermesSessionEnvelope,
  HermesSessionList,
  HermesSkill,
  HermesSkillList,
  HermesToolset,
  HermesToolsetList,
} from "../api/generated";
import { useComputeText } from "../compute/ui";
import { useAppContext } from "../contexts/AppContext";
import { useProjectContext } from "../projects/ProjectContext";
import AgentRuntimeSwitch from "./AgentRuntimeSwitch";
import AgentWorkspaceLayout, {
  AgentComposerFrame,
  conversationTime,
} from "./AgentWorkspaceLayout";
import {
  emptyConversation,
  groupConversation,
  messageText,
  object as record,
  savedConversation,
  updateConversation,
} from "./hermesConversation";
import {
  HermesAnswer,
  HermesProgress,
  HermesResultLinks,
  readCitations,
  type Citations,
} from "./HermesTimeline";
import HermesQuestion, {
  pendingControl,
  type HermesControl,
} from "./HermesQuestion";
import HermesTaskProgress, {
  isTodoTool,
  latestTaskProgress,
  requestedWorkflowVersion,
  type ResearchPath,
  type TaskRunOutcome,
  type TodoPlan,
} from "./HermesTaskProgress";
import useAgentLayout from "./useAgentLayout";
import WorkflowCatalogPicker from "./WorkflowCatalogPicker";
import "../businessflows/business-flow-launch.css";
import "./hermes-workspace.css";

const api = "/api/agent/hermes";
const terminalStatuses = new Set([
  "completed",
  "failed",
  "cancelled",
  "interrupted",
]);

type Mode = "agent" | "chat";
type HermesEffort = NonNullable<HermesRunCreate["reasoning_effort"]>;
type ResearchWorkflow = {
  versionId: number;
  title: string;
  goal: string;
};

function selectedWorkflow(
  state: unknown,
  project: string,
): ResearchWorkflow | undefined {
  const value = record(record(state).hermesWorkflow);
  if (
    value.projectId === project &&
    typeof value.versionId === "number" &&
    Number.isSafeInteger(value.versionId) &&
    value.versionId > 0 &&
    typeof value.title === "string" &&
    typeof value.goal === "string"
  )
    return { versionId: value.versionId, title: value.title, goal: value.goal };
}

function errorText(error: unknown) {
  const body = error instanceof ApiError ? record(error.data) : {};
  const detail =
    typeof body.error === "string"
      ? body.error
      : (record(body.error).message ?? body.detail);
  return typeof detail === "string"
    ? detail
    : error instanceof Error
      ? error.message
      : "请求失败";
}

export default function HermesPage() {
  const ui = useComputeText();
  const { user } = useAppContext();
  const project = useProjectContext();
  const location = useLocation();
  const mode = location.pathname === "/agent/chat" ? "chat" : "agent";
  const state = record(location.state);
  if (!user)
    return (
      <Alert
        message={ui("请登录后使用新版智能体", "Sign in to use the new agent")}
        action={<Link to="/login">{ui("登录", "Sign in")}</Link>}
      />
    );
  return (
    <AgentRoute
      key={JSON.stringify([
        user.id,
        project?.current,
        mode,
        state.hermesWorkflow ? location.key : "",
      ])}
      mode={mode}
    />
  );
}

function AgentRoute({ mode }: { mode: Mode }) {
  const ui = useComputeText();
  const [runtime, setRuntime] = useState<"checking" | "hermes" | "unavailable">(
    "checking",
  );
  const [error, setError] = useState("");
  const [alternative, setAlternative] = useState<Mode>();
  const [publicWebAvailable, setPublicWebAvailable] = useState(false);
  const [reasoningEfforts, setReasoningEfforts] = useState<HermesEffort[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    requestJson<HermesCapabilities>(`${api}/v1/capabilities`, {
      signal: controller.signal,
    })
      .then((caps) => {
        setPublicWebAvailable(caps.public_web_enabled === true);
        setReasoningEfforts(caps.reasoning_efforts ?? []);
        if (
          Array.isArray(caps.session_modes) &&
          !caps.session_modes.includes(mode)
        ) {
          setAlternative(
            caps.session_modes.find(
              (value) => value === "agent" || value === "chat",
            ),
          );
          setRuntime("unavailable");
          return;
        }
        setRuntime("hermes");
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setError(errorText(error));
        setRuntime("unavailable");
      });
    return () => controller.abort();
  }, [mode]);
  if (runtime === "checking") return <Spin aria-label="加载智能体" />;
  if (runtime === "unavailable")
    return (
      <div style={{ padding: 24 }}>
        <AgentRuntimeSwitch modern />
        <Alert
          type="error"
          showIcon
          message={
            error ||
            (alternative === "chat"
              ? ui(
                  "当前账号可使用快速对话",
                  "This account has access to quick chat",
                )
              : alternative === "agent"
                ? ui(
                    "当前账号可使用智能体工作台",
                    "This account has access to the agent workspace",
                  )
                : ui(
                    "当前账号暂无智能体访问权限",
                    "This account has no agent access",
                  ))
          }
          action={
            alternative && (
              <Link
                to={`/agent/${alternative === "agent" ? "workbench" : "chat"}?runtime=hermes`}
              >
                {alternative === "agent"
                  ? ui("打开智能体", "Open agent")
                  : ui("打开快速对话", "Open quick chat")}
              </Link>
            )
          }
        />
      </div>
    );
  return (
    <Workspace
      mode={mode}
      publicWebAvailable={publicWebAvailable}
      reasoningEfforts={reasoningEfforts}
    />
  );
}

function Workspace({
  mode,
  publicWebAvailable,
  reasoningEfforts,
}: {
  mode: Mode;
  publicWebAvailable: boolean;
  reasoningEfforts: HermesEffort[];
}) {
  const ui = useComputeText();
  const { user } = useAppContext();
  const location = useLocation();
  const project = useProjectContext();
  const workflow =
    mode === "agent"
      ? selectedWorkflow(location.state, String(project?.current ?? ""))
      : undefined;
  const layout = useAgentLayout(`agent-layout:${user?.id ?? "anon"}:agent`);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selection, setSelection] = useState<
    { key: string; id?: string } | undefined
  >(() => (workflow ? { key: "workflow-draft" } : undefined));
  const [showHistory, setShowHistory] = useState(false);
  const [chosenEffort, setChosenEffort] = useState<HermesEffort>();
  const effort =
    chosenEffort ??
    (reasoningEfforts.includes("medium") ? "medium" : reasoningEfforts[0]);
  const [query, setQuery] = useState("");
  const [loadingSessions, setLoadingSessions] = useState(true);
  const historyCloseButton = useRef<HTMLButtonElement>(null);
  const draftNumber = useRef(0);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const selected = sessions.find((session) => session.id === selection?.id);
  useEffect(() => {
    const controller = new AbortController();
    requestJson<HermesSessionList>(`${api}/api/sessions?mode=${mode}`, {
      signal: controller.signal,
    })
      .then(({ data, has_more }) => {
        setSessions(data);
        setHasMore(has_more);
        setSelection(
          (current) =>
            current ??
            (data[0] ? { key: data[0].id, id: data[0].id } : { key: "draft" }),
        );
      })
      .catch((failure: unknown) => {
        if (controller.signal.aborted) return;
        setError(errorText(failure));
        setSelection((current) => current ?? { key: "draft" });
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingSessions(false);
      });
    return () => controller.abort();
  }, [mode]);

  async function create(key: string, internetEnabled: boolean) {
    const { session } = await requestJson<HermesSessionEnvelope>(
      `${api}/api/sessions`,
      {
        method: "POST",
        body: { mode, ...(internetEnabled ? { internet_enabled: true } : {}) },
      },
    );
    setSessions((previous) => [session, ...previous]);
    setSelection((current) =>
      current?.key === key ? { ...current, id: session.id } : current,
    );
    return session;
  }

  async function moreSessions() {
    setLoadingMore(true);
    try {
      const result = await requestJson<HermesSessionList>(
        `${api}/api/sessions?mode=${mode}&offset=${sessions.length}`,
      );
      setSessions((items) => [
        ...items,
        ...result.data.filter(
          (item) => !items.some((previous) => previous.id === item.id),
        ),
      ]);
      setHasMore(result.has_more);
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setLoadingMore(false);
    }
  }

  function newSession() {
    setError("");
    setSelection({ key: `draft-${++draftNumber.current}` });
    setShowHistory(false);
  }

  function track(id: string, runId: string, input: string) {
    const replace = (session: Session) =>
      session.id === id
        ? {
            ...session,
            last_run_id: runId,
            title:
              session.last_run_id === null && session.title === "新会话"
                ? input.replace(/\s+/g, " ").slice(0, 60)
                : session.title,
          }
        : session;
    setSessions((items) => items.map(replace));
  }

  async function remove(session: Session) {
    setError("");
    try {
      await requestJson(`${api}/api/sessions/${session.id}`, {
        method: "DELETE",
      });
      setSessions((items) => items.filter((item) => item.id !== session.id));
      setSelection((current) =>
        current?.id === session.id ? { key: "draft" } : current,
      );
    } catch (failure) {
      setError(errorText(failure));
    }
  }

  const matches = query.trim().toLocaleLowerCase();
  const visibleSessions = sessions.filter((session) =>
    session.title.toLocaleLowerCase().includes(matches),
  );
  const sidebar = (
    <aside
      id="agent-conversation-sidebar"
      aria-label={ui("会话侧栏", "Conversation sidebar")}
      className="agent-sidebar"
      style={{ width: layout.narrow ? undefined : layout.sidebar }}
    >
      <div className="agent-sidebar-heading">
        <span className="agent-sidebar-symbol">
          <RobotOutlined />
        </span>
        <div>
          <Typography.Title level={4}>{ui("智能体", "Agent")}</Typography.Title>
          <span>
            {ui("会话按项目查看", "Conversations are organized by project")}
          </span>
        </div>
        <Button
          ref={historyCloseButton}
          className="agent-sidebar-close"
          type="text"
          icon={<CloseOutlined />}
          aria-label={ui("关闭会话列表", "Close conversations")}
          onClick={() => setShowHistory(false)}
        />
      </div>
      <Button
        className="agent-new-conversation"
        block
        icon={<PlusOutlined />}
        onClick={newSession}
      >
        {ui("新建会话", "New conversation")}
      </Button>
      <Input.Search
        aria-label={ui("搜索会话", "Search conversations")}
        placeholder={ui("搜索会话", "Search conversations")}
        allowClear
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="agent-history-heading">
        {ui("会话记录", "Conversations")}
      </div>
      {error && <Alert type="error" message={error} showIcon />}
      <div className="agent-history">
        {!loadingSessions && !error && !visibleSessions.length && (
          <div className="hermes-history-empty">
            <p role="status">
              {matches
                ? ui(
                    "已加载的会话中没有匹配结果",
                    "No matches in loaded conversations",
                  )
                : ui("当前项目还没有会话", "No conversations in this project")}
            </p>
            {matches && (
              <Button type="link" size="small" onClick={() => setQuery("")}>
                {ui("清除搜索", "Clear search")}
              </Button>
            )}
          </div>
        )}
        {visibleSessions.map((session) => {
          const timestamp =
            typeof session.last_active === "number"
              ? new Date(session.last_active * 1000).toISOString()
              : undefined;
          return (
            <div
              key={session.id}
              className={`agent-history-item${selected?.id === session.id ? " selected" : ""}`}
            >
              <button
                className="agent-history-title"
                title={session.title}
                aria-current={selected?.id === session.id ? "true" : undefined}
                onClick={() => {
                  if (selection?.id !== session.id)
                    setSelection({ key: session.id, id: session.id });
                  setShowHistory(false);
                }}
              >
                {session.title}
                {timestamp && (
                  <time className="agent-history-time" dateTime={timestamp}>
                    {conversationTime(timestamp)}
                  </time>
                )}
              </button>
              <Space className="agent-history-actions" size={0}>
                <Popconfirm
                  title={ui("删除这段会话？", "Delete this conversation?")}
                  onConfirm={() => remove(session)}
                >
                  <Button
                    type="text"
                    size="small"
                    danger
                    icon={<DeleteOutlined />}
                    aria-label={ui("删除会话", "Delete conversation")}
                  />
                </Popconfirm>
              </Space>
            </div>
          );
        })}
        {hasMore && (
          <Button
            type="link"
            loading={loadingMore}
            onClick={() => void moreSessions()}
          >
            {ui("更多会话", "More conversations")}
          </Button>
        )}
      </div>
    </aside>
  );

  return (
    <AgentWorkspaceLayout
      layout={layout}
      sidebar={sidebar}
      historyOpen={showHistory}
      onHistoryOpen={setShowHistory}
      historyCloseButton={historyCloseButton}
      modeLabel={
        mode === "agent" ? ui("智能体", "Agent") : ui("快速对话", "Chat")
      }
      title={selected?.title}
      actions={<AgentRuntimeSwitch modern />}
    >
      {selection ? (
        <Thread
          key={selection.key}
          mode={mode}
          workflow={selection.key === "workflow-draft" ? workflow : undefined}
          session={selected}
          onCreate={(internetEnabled) => create(selection.key, internetEnabled)}
          onSessionChange={(updated) =>
            setSessions((items) =>
              items.map((item) =>
                item.id === updated.id
                  ? { ...item, internet_enabled: updated.internet_enabled }
                  : item,
              ),
            )
          }
          publicWebAvailable={publicWebAvailable}
          reasoningEfforts={reasoningEfforts}
          effort={effort}
          onEffort={setChosenEffort}
          onRun={track}
          layout={layout}
        />
      ) : (
        <div className="agent-messages">
          <Spin aria-label={ui("加载会话", "Loading conversations")} />
        </div>
      )}
    </AgentWorkspaceLayout>
  );
}

function Welcome({ mode }: { mode: Mode }) {
  const ui = useComputeText();
  const navigate = useNavigate();
  return (
    <div className="agent-welcome">
      <RobotOutlined />
      <Typography.Title level={2}>
        {mode === "agent"
          ? ui("从项目数据中寻找答案", "Find answers in your project data")
          : ui("开始一段对话", "Start a conversation")}
      </Typography.Title>
      {mode === "agent" && (
        <p>
          {ui(
            "可以直接提问，或从已发布的科研业务流开始任务。",
            "Ask a question or start a task from a published research workflow.",
          )}
        </p>
      )}
      <div className="agent-example-questions">
        {mode === "agent" && (
          <Button onClick={() => navigate("/business-flows?runtime=hermes")}>
            {ui("从业务流开始任务", "Start a task from a scientific workflow")}
          </Button>
        )}
      </div>
    </div>
  );
}

function Discovery({ publicWebAvailable }: { publicWebAvailable: boolean }) {
  const ui = useComputeText();
  const [visible, setVisible] = useState(false);
  const [skills, setSkills] = useState<HermesSkill[]>();
  const [toolsets, setToolsets] = useState<HermesToolset[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function open() {
    if (loading || skills) return;
    setLoading(true);
    try {
      const [skillList, toolsetList] = await Promise.all([
        requestJson<HermesSkillList>(`${api}/v1/skills`),
        requestJson<HermesToolsetList>(`${api}/v1/toolsets`),
      ]);
      setSkills(skillList.data);
      setToolsets(
        toolsetList.data.filter(
          (toolset) =>
            toolset.enabled &&
            toolset.configured !== false &&
            (toolset.name !== "web" || publicWebAvailable),
        ),
      );
      setError("");
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setLoading(false);
    }
  }
  const toolsetLabels: Record<string, [string, string]> = {
    skills: ["技能查阅", "Skill discovery"],
    clarify: ["澄清问题", "Clarifying questions"],
    web: ["公开网页检索", "Public web research"],
    todo: ["会话任务清单", "Conversation task list"],
    stisp_business_flows: ["科研业务流", "Research workflows"],
    stisp_research_compute: ["科研计算", "Research compute"],
    stisp_project_data: ["项目资料与知识", "Project data and knowledge"],
  };
  return (
    <Popover
      placement="topLeft"
      trigger="click"
      open={visible}
      title={ui("技能与工具", "Skills and tools")}
      onOpenChange={(next) => {
        setVisible(next);
        if (next) void open();
      }}
      content={
        <div className="agent-tools-panel">
          {loading && (
            <Spin
              size="small"
              aria-label={ui("加载技能与工具", "Loading skills and tools")}
            />
          )}
          {error && (
            <Alert
              type="error"
              message={error}
              action={
                <Button type="link" size="small" onClick={() => void open()}>
                  {ui("重试", "Retry")}
                </Button>
              }
            />
          )}
          {skills && (
            <>
              <section className="agent-tool-field">
                <Typography.Text strong>{ui("技能", "Skills")}</Typography.Text>
                {skills.length === 0 && (
                  <p>{ui("暂无可用技能", "No skills available")}</p>
                )}
                {skills.map((skill) => (
                  <div key={skill.name}>
                    <Typography.Text code>{skill.name}</Typography.Text>
                    <p>{skill.description}</p>
                  </div>
                ))}
              </section>
              <section className="agent-tool-field">
                <Typography.Text strong>
                  {ui("工具集", "Toolsets")}
                </Typography.Text>
                {toolsets.length === 0 && (
                  <p>{ui("暂无可用工具集", "No toolsets available")}</p>
                )}
                {toolsets.map((toolset) => {
                  const label = toolsetLabels[toolset.name];
                  return (
                    <div key={toolset.name}>
                      <Typography.Text>
                        {label ? ui(label[0], label[1]) : toolset.label}
                      </Typography.Text>
                      <Flex gap={4} wrap>
                        {toolset.tools.map((tool) => (
                          <Typography.Text code key={tool}>
                            {tool}
                          </Typography.Text>
                        ))}
                      </Flex>
                    </div>
                  );
                })}
              </section>
            </>
          )}
        </div>
      }
    >
      <Button
        type="text"
        icon={<ApiOutlined />}
        aria-label={ui("技能与工具", "Skills and tools")}
        aria-expanded={visible}
        className={visible ? "agent-tool-active" : undefined}
      >
        {ui("技能与工具", "Skills and tools")}
      </Button>
    </Popover>
  );
}

function Thread({
  mode,
  workflow,
  session,
  onCreate,
  onSessionChange,
  onRun,
  publicWebAvailable,
  reasoningEfforts,
  effort,
  onEffort,
  layout,
}: {
  mode: Mode;
  workflow?: ResearchWorkflow;
  session?: Session;
  onCreate: (internetEnabled: boolean) => Promise<Session>;
  onSessionChange: (session: Session) => void;
  onRun: (sessionId: string, runId: string, input: string) => void;
  publicWebAvailable: boolean;
  reasoningEfforts: HermesEffort[];
  effort?: HermesEffort;
  onEffort: (effort: HermesEffort) => void;
  layout: ReturnType<typeof useAgentLayout>;
}) {
  const ui = useComputeText();
  const navigate = useNavigate();
  const location = useLocation();
  const prefill = record(location.state).query;
  const [prompt, setPrompt] = useState(
    workflow?.goal ?? (typeof prefill === "string" ? prefill : ""),
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [plan, setPlan] = useState<TodoPlan>();
  const [path, setPath] = useState<ResearchPath>();
  const [outcome, setOutcome] = useState<TaskRunOutcome>();
  const [workflowDraft, setWorkflowDraft] = useState(workflow);
  const [materials, setMaterials] = useState<AgentWorkflowCatalogItem[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [runId, setRunId] = useState(session?.last_run_id ?? null);
  const [pendingInput, setPendingInput] = useState("");
  const [live, setLive] = useState(emptyConversation);
  const [startedAt, setStartedAt] = useState<number>();
  const [liveSources, setLiveSources] = useState<Message[]>([]);
  const [controls, setControls] = useState<HermesControl[]>([]);
  const [unknownRun, setUnknownRun] =
    useState<
      Pick<Required<HermesRunStatus>, "admission_id" | "execution_generation">
    >();
  const control = controls[0];
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(Boolean(runId));
  const [retry, setRetry] = useState(0);
  const [checkingHistory, setCheckingHistory] = useState(Boolean(session));
  const [draftInternet, setDraftInternet] = useState(false);
  const [changingInternet, setChangingInternet] = useState(false);
  const internetEnabled =
    publicWebAvailable && (session?.internet_enabled ?? draftInternet);
  const [showLatest, setShowLatest] = useState(false);
  const cursor = useRef(-1);
  const initialSessionId = useRef(session?.id);
  const viewport = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const lastScrollTop = useRef(0);
  const submission = useRef<
    { input: string; effort?: HermesEffort; key: string } | undefined
  >(undefined);
  const project = useProjectContext();

  async function toggleInternet() {
    if (!session) {
      setDraftInternet(!internetEnabled);
      return;
    }
    setChangingInternet(true);
    try {
      const { session: updated } = await requestJson<HermesSessionEnvelope>(
        `${api}/api/sessions/${session.id}`,
        {
          method: "PATCH",
          body: { internet_enabled: !internetEnabled },
        },
      );
      onSessionChange(updated);
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      setChangingInternet(false);
    }
  }

  function scrollToLatest() {
    const box = viewport.current;
    if (!box) return;
    followLatest.current = true;
    setShowLatest(false);
    box.scrollTop = box.scrollHeight;
    lastScrollTop.current = box.scrollTop;
  }

  useLayoutEffect(() => {
    if (followLatest.current && viewport.current) {
      const box = viewport.current;
      box.scrollTop = box.scrollHeight;
      lastScrollTop.current = box.scrollTop;
    }
  }, [messages, pendingInput, live, control, busy, error]);

  function receivePlan(next?: TodoPlan) {
    if (next)
      setPlan((previous) =>
        !previous || next.revision >= previous.revision ? next : previous,
      );
  }

  function receiveTaskProgress(
    turn: ReturnType<typeof groupConversation>[number] | undefined,
    input?: string,
    saved = false,
  ) {
    const version = requestedWorkflowVersion(turn?.user?.content ?? input);
    const { plan, path } = latestTaskProgress(turn?.messages ?? [], version);
    if (saved && plan) setPlan(plan);
    else receivePlan(plan);
    if (path) setPath(path);
  }

  async function history(
    sessionId: string,
    signal: AbortSignal,
    input?: string,
  ) {
    const { data } = await requestJson<HermesMessageList>(
      `${api}/api/sessions/${sessionId}/messages`,
      { signal },
    );
    setMessages(data);
    const turn = groupConversation(data).slice(-1)[0];
    const matches =
      !input || !turn?.user || messageText(turn.user.content) === input;
    receiveTaskProgress(matches ? turn : undefined, input, true);
    return data;
  }

  useEffect(() => {
    if (!initialSessionId.current || runId) return;
    const controller = new AbortController();
    void history(initialSessionId.current, controller.signal)
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(errorText(failure));
      })
      .finally(() => {
        if (!controller.signal.aborted) setCheckingHistory(false);
      });
    return () => controller.abort();
  }, []);

  const sessionId = session?.id;
  useEffect(() => {
    if (!runId || !sessionId) return;
    const controller = new AbortController();
    const { signal } = controller;
    const url = `${api}/v1/runs/${runId}`;
    let refreshTimer: number | undefined;
    let refreshing = false;
    let refreshNeeded = false;
    let activeTranscriptLoaded = false;
    let settling = false;
    let currentInput = pendingInput;
    function refreshToolResults(id: string) {
      if (settling) return;
      refreshNeeded = true;
      if (refreshTimer !== undefined || refreshing) return;
      refreshTimer = window.setTimeout(() => {
        refreshTimer = undefined;
        refreshNeeded = false;
        refreshing = true;
        void requestJson<HermesMessageList>(
          `${api}/api/sessions/${id}/messages?latest=true`,
          { signal },
        )
          .then(({ data }) => {
            if (signal.aborted || settling) return;
            const turn = groupConversation(data).slice(-1)[0];
            if (
              turn &&
              (!currentInput ||
                !turn.user ||
                messageText(turn.user.content) === currentInput)
            ) {
              setLiveSources(turn.messages);
              receiveTaskProgress(turn, currentInput);
            }
          })
          .catch(() => {})
          .finally(() => {
            refreshing = false;
            if (refreshNeeded && !signal.aborted) refreshToolResults(id);
          });
      }, 350);
    }
    async function connect(id: string) {
      setBusy(true);
      let last: unknown;
      try {
        const streamAttempts = 3;
        for (let attempt = 0; attempt <= streamAttempts; attempt++) {
          const state = await requestJson<HermesRunStatus>(url, { signal });
          if (terminalStatuses.has(state.status)) {
            settling = true;
            window.clearTimeout(refreshTimer);
            if (state.error) setError(state.error);
            setOutcome(state.status as TaskRunOutcome);
            setControls([]);
            setUnknownRun(undefined);
            const saved = await history(id, signal, currentInput);
            const savedTurn = groupConversation(saved).slice(-1)[0];
            const persisted =
              state.output &&
              savedTurn &&
              savedConversation(savedTurn.messages).answer === state.output;
            if (persisted || !state.output) setLive(emptyConversation);
            else
              setLive((previous) => ({
                ...previous,
                answer: state.output ?? previous.answer,
              }));
            setPendingInput("");
            setLiveSources([]);
            setCheckingHistory(false);
            setBusy(false);
            setRunId(null);
            return;
          }
          if (state.created_at !== undefined) setStartedAt(state.created_at);
          if (
            !activeTranscriptLoaded &&
            initialSessionId.current === id &&
            !pendingInput
          ) {
            activeTranscriptLoaded = true;
            const { data } = await requestJson<HermesMessageList>(
              `${api}/api/sessions/${id}/messages`,
              { signal },
            );
            const activeTurn = groupConversation(data).slice(-1)[0];
            const userTime = activeTurn?.user?.timestamp;
            if (
              activeTurn &&
              state.created_at !== undefined &&
              userTime !== undefined &&
              userTime >= state.created_at
            ) {
              const index = data.findIndex(
                (message) => message.id === activeTurn.id,
              );
              setMessages(data.slice(0, index));
              currentInput = messageText(activeTurn.user?.content) ?? "";
              setPendingInput(currentInput);
              setLiveSources(activeTurn.messages);
              receiveTaskProgress(activeTurn, currentInput);
            } else {
              setMessages(data);
            }
            setCheckingHistory(false);
          }
          if (
            state.status === "unknown" &&
            typeof state.admission_id === "string" &&
            typeof state.execution_generation === "number"
          ) {
            setUnknownRun({
              admission_id: state.admission_id,
              execution_generation: state.execution_generation,
            });
            setControls([]);
            setCheckingHistory(false);
            return;
          }
          setControls(
            (state.pending_controls ?? []).flatMap((value) => {
              const prompt = pendingControl(value);
              return prompt ? [prompt] : [];
            }),
          );
          if (attempt === streamAttempts) break;
          try {
            await requestEventStream(
              `${url}/events?last_seq=${cursor.current}`,
              (_, raw) => {
                const event = record(raw);
                const seq = event.seq;
                if (typeof seq === "number") {
                  if (seq <= cursor.current) return;
                  cursor.current = seq;
                }
                setLive((previous) => updateConversation(previous, event));
                if (event.event === "replay.truncated") refreshToolResults(id);
                if (event.event === "tool.completed" && !event.error) {
                  if (
                    isTodoTool(event.tool) ||
                    event.tool === "tool_call" ||
                    (event.tool === "get_research_workflow" &&
                      requestedWorkflowVersion(currentInput) !== undefined) ||
                    (typeof event.tool === "string" &&
                      [
                        "search_knowledge",
                        "read_knowledge_document",
                        "check_knowledge_constraints",
                        "submit_research_compute",
                        "get_research_compute",
                        "read_research_output",
                        "web_search",
                        "web_extract",
                        "get_platform_link",
                      ].includes(event.tool))
                  )
                    refreshToolResults(id);
                }
                const updated = pendingControl(event);
                if (updated) {
                  setControls((queued) =>
                    queued.some(
                      (prompt) => prompt.request_id === updated.request_id,
                    )
                      ? queued
                      : [...queued, updated],
                  );
                }
                if (
                  event.event === "clarify.settled" ||
                  event.event === "approval.settled"
                ) {
                  setControls((queued) =>
                    queued.filter(
                      (prompt) =>
                        prompt.request_id !== event.prompt_id ||
                        prompt.execution_generation !==
                          event.execution_generation,
                    ),
                  );
                }
              },
              signal,
            );
          } catch (failure) {
            signal.throwIfAborted();
            last = failure;
          }
        }
        throw last ?? new Error("实时连接中断，运行仍可恢复");
      } catch (failure) {
        if (signal.aborted) return;
        if (failure instanceof ApiError && failure.status === 404) {
          settling = true;
          window.clearTimeout(refreshTimer);
          try {
            await history(id, signal);
          } catch (historyFailure) {
            if (!signal.aborted) setError(errorText(historyFailure));
          }
          if (signal.aborted) return;
          setPendingInput("");
          setLive(emptyConversation);
          setLiveSources([]);
          setControls([]);
          setUnknownRun(undefined);
          setBusy(false);
          setRunId(null);
        } else {
          setError(errorText(failure));
        }
        setCheckingHistory(false);
      }
    }
    void connect(sessionId);
    return () => {
      window.clearTimeout(refreshTimer);
      controller.abort();
    };
  }, [runId, retry, sessionId]);

  async function send() {
    const goal = prompt.trim();
    if (!goal || busy || checkingHistory || changingInternet) return;
    const parts = [goal];
    if (workflowDraft)
      parts.unshift(
        ui(
          `科研业务流：${workflowDraft.title}（版本编号 ${workflowDraft.versionId}）`,
          `Research workflow: ${workflowDraft.title} (version ID ${workflowDraft.versionId})`,
        ),
      );
    if (materials.length)
      parts.push(
        ui(
          `本次选择的资料编号：${materials.map(({ id }) => id).join("、")}`,
          `Selected resource IDs: ${materials.map(({ id }) => id).join(", ")}`,
        ),
      );
    const input = parts.join("\n\n");
    if (input.length > 12000) {
      setError(
        ui(
          "请缩短任务描述后发送",
          "Shorten the task description before sending",
        ),
      );
      return;
    }
    if (
      submission.current?.input !== input ||
      submission.current.effort !== effort
    )
      submission.current = {
        input,
        effort,
        key: Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
          byte.toString(16).padStart(2, "0"),
        ).join(""),
      };
    setError("");
    setBusy(true);
    try {
      const target = session ?? (await onCreate(internetEnabled));
      const run = await requestJson<HermesRunAdmission>(`${api}/v1/runs`, {
        method: "POST",
        body: {
          input,
          session_id: target.id,
          ...(effort ? { reasoning_effort: effort } : {}),
        },
        idempotencyKey: submission.current.key,
      });
      cursor.current = -1;
      scrollToLatest();
      submission.current = undefined;
      setPrompt("");
      setWorkflowDraft(undefined);
      setMaterials([]);
      setPendingInput(input);
      setLive(emptyConversation);
      setLiveSources([]);
      setPlan(undefined);
      setPath(undefined);
      setOutcome(undefined);
      setStartedAt(Date.now() / 1000);
      onRun(target.id, run.run_id, input);
      setRunId(run.run_id);
    } catch (failure) {
      setBusy(false);
      setError(errorText(failure));
    }
  }

  async function stop() {
    if (!runId) return;
    try {
      await requestJson(`${api}/v1/runs/${runId}/stop`, {
        method: "POST",
        body: {},
      });
    } catch (failure) {
      setError(errorText(failure));
    }
  }

  async function resolveUnknownRun() {
    if (!runId || !unknownRun) return;
    try {
      await requestJson(`${api}/v1/runs/${runId}/resolve-unknown`, {
        method: "POST",
        body: unknownRun,
      });
      setError("");
      setRetry((attempt) => attempt + 1);
    } catch (failure) {
      setError(errorText(failure));
    }
  }

  async function replyToControl(prompt: HermesControl, reply: string) {
    if (!runId) return;
    try {
      await requestJson(`${api}/v1/runs/${runId}/${prompt.kind}`, {
        method: "POST",
        body: {
          request_id: prompt.request_id,
          execution_generation: prompt.execution_generation,
          ...(prompt.kind === "clarify"
            ? { answer: reply }
            : { choice: reply }),
        },
      });
      setControls((queued) =>
        queued.filter(
          (item) =>
            item.request_id !== prompt.request_id ||
            item.execution_generation !== prompt.execution_generation,
        ),
      );
    } catch (failure) {
      return errorText(failure);
    }
  }

  const active = Boolean(pendingInput || busy || live.answer || control);
  const effortNames = {
    none: ui("关闭", "Off"),
    low: ui("轻量", "Light"),
    medium: ui("标准", "Standard"),
    xhigh: ui("深度", "Deep"),
  };
  const projectId = String(project?.current ?? "");
  const { turns, citations } = useMemo(() => {
    let citations: Citations = new Map();
    const turns = groupConversation(messages).map((turn) => {
      citations = readCitations(turn.messages, projectId, citations);
      return { ...turn, content: savedConversation(turn.messages), citations };
    });
    return { turns, citations };
  }, [messages, projectId]);
  const activeCitations = useMemo(
    () => readCitations(liveSources, projectId, citations),
    [liveSources, projectId, citations],
  );
  return (
    <div className="hermes-thread">
      <div className="hermes-chat">
        <div
          className="agent-messages"
          ref={viewport}
          onScroll={(event) => {
            const box = event.currentTarget;
            if (box.scrollTop < lastScrollTop.current - 1)
              followLatest.current = false;
            if (box.scrollHeight - box.scrollTop - box.clientHeight < 96)
              followLatest.current = true;
            setShowLatest(!followLatest.current);
            lastScrollTop.current = box.scrollTop;
          }}
        >
          {checkingHistory && (
            <Spin aria-label={ui("加载会话", "Loading conversation")} />
          )}
          {!checkingHistory &&
            !messages.length &&
            !active &&
            !workflowDraft && <Welcome mode={mode} />}
          {turns.map((turn) => (
            <Fragment key={turn.id}>
              {messageText(turn.user?.content) && (
                <div className="agent-user-message">
                  {messageText(turn.user?.content)}
                </div>
              )}
              {(turn.content.activities.length > 0 || turn.content.answer) && (
                <section className="agent-turn agent-assistant-message">
                  <AssistantHeading />
                  <HermesProgress
                    busy={false}
                    activities={turn.content.activities}
                    startedAt={turn.user?.timestamp}
                    endedAt={turn.messages[turn.messages.length - 1]?.timestamp}
                  />
                  {turn.content.answer && (
                    <HermesAnswer
                      text={turn.content.answer}
                      citations={turn.citations}
                      project={projectId}
                    />
                  )}
                  <HermesResultLinks
                    messages={turn.messages}
                    project={projectId}
                  />
                </section>
              )}
            </Fragment>
          ))}
          {active && (
            <>
              {pendingInput && (
                <div className="agent-user-message">{pendingInput}</div>
              )}
              <section className="agent-turn agent-assistant-message">
                <AssistantHeading
                  status={
                    busy
                      ? control
                        ? ui("等待您回答", "Waiting for your reply")
                        : ui("生成中", "Generating")
                      : undefined
                  }
                />
                <HermesProgress
                  activities={live.activities}
                  busy={busy}
                  startedAt={startedAt}
                />
                {live.answer && (
                  <div aria-live="polite">
                    <HermesAnswer
                      text={live.answer}
                      citations={activeCitations}
                      project={projectId}
                    />
                  </div>
                )}
                <HermesResultLinks messages={liveSources} project={projectId} />
              </section>
            </>
          )}
          {error && (
            <Alert
              className="agent-run-notice"
              type="error"
              showIcon
              message={error}
              action={
                runId && (
                  <Button
                    onClick={() => {
                      setError("");
                      setRetry((attempt) => attempt + 1);
                    }}
                  >
                    {ui("恢复连接", "Reconnect")}
                  </Button>
                )
              }
            />
          )}
        </div>
        {showLatest && (
          <div className="agent-latest-bar">
            <Button icon={<ArrowDownOutlined />} onClick={scrollToLatest}>
              {ui("回到最新", "Jump to latest")}
            </Button>
          </div>
        )}
        {unknownRun && (
          <Alert
            className="agent-run-notice"
            type="warning"
            title={ui("上轮运行状态待确认", "Previous run needs confirmation")}
            action={
              <Popconfirm
                title={ui("结束上轮运行？", "Close the previous run?")}
                okText={ui("确认结束", "Close run")}
                cancelText={ui("取消", "Cancel")}
                onConfirm={resolveUnknownRun}
              >
                <Button size="small">
                  {ui("结束上轮运行", "Close previous run")}
                </Button>
              </Popconfirm>
            }
          />
        )}
        {control && (
          <HermesQuestion
            key={`${control.execution_generation}:${control.request_id}`}
            control={control}
            remaining={controls.length}
            onReply={(answer) => replyToControl(control, answer)}
          />
        )}
        <AgentComposerFrame layout={layout}>
          {(workflowDraft || materials.length > 0) && (
            <Flex gap="small" wrap align="center">
              {workflowDraft && <Tag>{workflowDraft.title}</Tag>}
              {materials.map(({ id, name }) => (
                <Tag
                  key={id}
                  closable
                  onClose={() =>
                    setMaterials((current) =>
                      current.filter((item) => item.id !== id),
                    )
                  }
                >
                  {name}
                </Tag>
              ))}
            </Flex>
          )}
          {pickerOpen && (
            <WorkflowCatalogPicker
              usage="research"
              polished
              disabled={false}
              attachedIds={[]}
              initialSelection={materials}
              onClose={() => setPickerOpen(false)}
              onConfirm={(items) => {
                setMaterials(items);
                setPickerOpen(false);
              }}
            />
          )}
          <div className="agent-input-row">
            <Input.TextArea
              id="agent-message-input"
              aria-label={ui("输入消息", "Message")}
              aria-describedby={
                busy ? undefined : "agent-message-keyboard-help"
              }
              placeholder={ui("输入问题或任务", "Enter a question or task")}
              value={prompt}
              style={{ height: layout.input, resize: "none" }}
              maxLength={12000}
              onChange={(event) => setPrompt(event.target.value)}
              onPressEnter={(event) => {
                if (event.shiftKey || event.nativeEvent.isComposing) return;
                event.preventDefault();
                void send();
              }}
            />
          </div>
          <div className="agent-composer-footer">
            <div className="agent-composer-tools">
              {mode === "agent" && (
                <>
                  <Button
                    type="text"
                    onClick={() => navigate("/business-flows?runtime=hermes")}
                    icon={<NodeIndexOutlined />}
                  >
                    {ui("业务流", "Scientific Workflows")}
                  </Button>
                  <Button
                    type="text"
                    onClick={() => setPickerOpen(true)}
                    icon={<DatabaseOutlined />}
                    aria-label={ui("选择系统数据", "Select project data")}
                    disabled={busy || checkingHistory}
                  >
                    {ui("选择系统数据", "Select project data")}
                  </Button>
                </>
              )}
              <Discovery publicWebAvailable={publicWebAvailable} />
              <Tooltip
                title={
                  publicWebAvailable
                    ? ui(
                        "在本会话使用公开网页检索",
                        "Use public web search in this chat",
                      )
                    : ui(
                        "由管理员在智能体设置中开启联网检索",
                        "An administrator can enable web search in Agent settings",
                      )
                }
              >
                <span>
                  <Button
                    type="text"
                    icon={<GlobalOutlined />}
                    aria-label={ui("联网检索", "Web research")}
                    aria-pressed={internetEnabled}
                    className={
                      internetEnabled ? "agent-tool-active" : undefined
                    }
                    loading={changingInternet}
                    disabled={!publicWebAvailable}
                    onClick={() => void toggleInternet()}
                  >
                    {ui("联网检索", "Web research")}
                  </Button>
                </span>
              </Tooltip>
              {effort && reasoningEfforts.length > 0 && (
                <Dropdown
                  trigger={["click"]}
                  menu={{
                    selectable: true,
                    selectedKeys: [effort],
                    items: reasoningEfforts.map((key) => ({
                      key,
                      label: effortNames[key],
                      onClick: () => onEffort(key),
                    })),
                  }}
                >
                  <Button
                    type="text"
                    icon={<CompassOutlined />}
                    aria-label={ui("调整思考强度", "Adjust reasoning effort")}
                    disabled={busy}
                  >
                    {ui("思考强度", "Effort")} {effortNames[effort]}{" "}
                    <DownOutlined />
                  </Button>
                </Dropdown>
              )}
            </div>
            {!busy && (
              <span
                id="agent-message-keyboard-help"
                className="agent-composer-keyboard-hint"
              >
                {ui(
                  "Enter 发送 · Shift+Enter 换行",
                  "Enter to send · Shift+Enter for a new line",
                )}
              </span>
            )}
            {busy && runId && !unknownRun ? (
              <Button
                className="agent-send-button"
                icon={<StopOutlined />}
                aria-label={ui("停止回答", "Stop response")}
                title={ui("停止回答", "Stop response")}
                onClick={() => void stop()}
              />
            ) : (
              <Button
                type="primary"
                className="agent-send-button"
                icon={<SendOutlined />}
                aria-label={ui("发送", "Send")}
                title={ui("发送", "Send")}
                onClick={() => void send()}
                disabled={
                  checkingHistory || busy || changingInternet || !prompt.trim()
                }
              />
            )}
          </div>
        </AgentComposerFrame>
      </div>
      {plan && plan.tasks.length > 0 && (
        <HermesTaskProgress plan={plan} path={path} outcome={outcome} />
      )}
    </div>
  );
}

function AssistantHeading({ status }: { status?: string }) {
  return (
    <Space className="agent-answer-heading">
      <RobotOutlined />
      <strong>MH-Agent</strong>
      {status && (
        <span className="agent-answer-status is-active">{status}</span>
      )}
    </Space>
  );
}
