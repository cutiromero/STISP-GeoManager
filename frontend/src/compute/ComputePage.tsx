import {
  App,
  Alert,
  Button,
  Card,
  Empty,
  Input,
  Pagination,
  Progress,
  Select,
  Space,
  Tabs,
  Tag,
  Typography,
} from "antd";
import {
  CalculatorOutlined,
  ExperimentOutlined,
  ReloadOutlined,
  PlayCircleOutlined,
  ClockCircleOutlined,
  FileTextOutlined,
  RightOutlined,
} from "@ant-design/icons";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import WorkspaceHeader from "../components/WorkspaceHeader";
import { useAppContext } from "../contexts/AppContext";
import { useProjectContext } from "../projects/ProjectContext";
import {
  computeApi,
  type ComputeAlgorithm,
  type ComputeRuntimeStatus,
  type ComputeTask,
  type ComputeVersion,
} from "../api/compute";
import AlgorithmManager from "./AlgorithmManager";
import ComputeTaskForm from "./ComputeTaskForm";
import ComputeTaskDetail, { OutputTable } from "./ComputeTaskDetail";
import { taskStatusLabels, statusText, useComputeText } from "./ui";
import "./compute.css";
import "./compute-tasks.css";
import SharedOutputDrawer from "../sharing/SharedOutputDrawer";

export default function ComputePage({ admin = false }: { admin?: boolean }) {
  const project = useProjectContext();
  const { user } = useAppContext();
  return (
    <ComputeWorkspace
      key={`${project?.current ?? "1"}:${user?.id ?? "anonymous"}`}
      admin={admin}
    />
  );
}

function ComputeWorkspace({ admin }: { admin: boolean }) {
  const ui = useComputeText();
  const { user } = useAppContext();
  const project = useProjectContext();
  const { message } = App.useApp();
  const [params, setParams] = useSearchParams();
  const sharedInvitation = params.get("sharedInvitation");
  const [tab, setTab] = useState(admin ? "manage" : "algorithms");
  const [openOperatorCreate, setOpenOperatorCreate] = useState(false);
  const [runtime, setRuntime] = useState<ComputeRuntimeStatus | null>(null);
  const [algorithms, setAlgorithms] = useState<ComputeAlgorithm[]>([]);
  const [tasks, setTasks] = useState<ComputeTask[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [category, setCategory] = useState<string>();
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState<string>();
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [taskPage, setTaskPage] = useState(1);
  const [taskTotal, setTaskTotal] = useState(0);
  const [resultPage, setResultPage] = useState(1);
  const [resultTasks, setResultTasks] = useState<ComputeTask[]>([]);
  const [resultTotal, setResultTotal] = useState(0);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [creating, setCreating] = useState<{
    version: ComputeVersion;
    trial: boolean;
    initial?: ComputeTask;
  } | null>(null);
  const [selectedTask, setSelectedTask] = useState<string | null>(
    params.get("task"),
  );
  const [selectedVersions, setSelectedVersions] = useState<
    Record<number, number | undefined>
  >({});
  useEffect(() => {
    let live = true;
    computeApi
      .algorithms({ page, q: keyword, category })
      .then((data) => {
        if (live) {
          setAlgorithms(data.items);
          setTotal(data.total);
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    computeApi
      .categories()
      .then((data) => {
        if (live) setCategories([...new Set(data.items.map((c) => c.name))]);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [page, keyword, category, revision]);
  const viewingResults = tab === "results";
  const requestedTaskPage = viewingResults ? resultPage : taskPage;
  const requestedTaskStatus = viewingResults ? "succeeded" : status;
  useEffect(() => {
    if (!user) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      try {
        const data = await computeApi.runtime();
        if (live) setRuntime(data);
        if (
          data.permissions.view_own_task ||
          (admin && data.permissions.manage_tasks)
        ) {
          const list = await computeApi.tasks({
            page: requestedTaskPage,
            status: requestedTaskStatus,
            manage: admin && data.permissions.manage_tasks ? 1 : undefined,
          });
          if (live) {
            if (viewingResults) {
              setResultTasks(list.items);
              setResultTotal(list.total);
            } else {
              setTasks(list.items);
              setTaskTotal(list.total);
            }
          }
        }
      } catch (e) {
        if (live && e instanceof Error) setError(e.message);
      } finally {
        if (live) timer = setTimeout(refresh, 5000);
      }
    };
    void refresh();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [
    user,
    requestedTaskPage,
    requestedTaskStatus,
    viewingResults,
    revision,
    admin,
  ]);
  const onSubmitted = (task: ComputeTask) => {
    setCreating(null);
    setSelectedTask(task.id);
    setTab("tasks");
    setOpenOperatorCreate(false);
    setRevision((r) => r + 1);
  };
  const permissions = runtime?.permissions ?? {};
  const lacksTaskAccess = Boolean(
    runtime &&
    !permissions.view_own_task &&
    !(admin && permissions.manage_tasks),
  );
  const canAuthorAlgorithms = Boolean(
    permissions.author_algorithms || permissions.manage_algorithms,
  );
  const algorithmsView = (
    <>
      <div className="compute-toolbar">
        <Input.Search
          allowClear
          placeholder={ui("搜索算法名称", "Search algorithms")}
          onSearch={(value) => {
            setKeyword(value);
            setPage(1);
          }}
          style={{ maxWidth: 360 }}
        />
        <Select
          allowClear
          placeholder={ui("全部分类", "All categories")}
          value={category}
          onChange={(value) => {
            setCategory(value);
            setPage(1);
          }}
          options={categories.map((c) => ({ value: c, label: ui(c) }))}
          style={{ minWidth: 180 }}
        />
      </div>
      <div className="compute-algorithm-grid">
        {algorithms.map((algorithm) => (
          <Card
            key={algorithm.id}
            className="compute-algorithm-card"
            title={
              <Space>
                <ExperimentOutlined />
                <span>{ui(algorithm.name)}</span>
              </Space>
            }
            extra={
              <Tag color={algorithm.projectTagId === 1 ? undefined : "gold"}>
                {algorithm.projectTagId === 1
                  ? ui("公开算法", "Public algorithm")
                  : ui("项目算法", "Project algorithm")}
              </Tag>
            }
          >
            <Typography.Paragraph>
              {ui(algorithm.description)}
            </Typography.Paragraph>
            <Space wrap>
              <Tag>
                {ui(algorithm.category) || ui("未分类", "Uncategorized")}
              </Tag>
              {algorithm.versions[0]?.manifest.inputs.map((input) => (
                <Tag key={input.key}>{input.kind}</Tag>
              ))}
            </Space>
            <div className="compute-card-footer">
              <Typography.Text type="secondary">
                {ui(algorithm.author)}
              </Typography.Text>
              <Select
                placeholder={ui(
                  "选择版本开始计算",
                  "Choose a version to compute",
                )}
                value={selectedVersions[algorithm.id]}
                disabled={!runtime?.available || !permissions.submit_task}
                onChange={(id) => {
                  setSelectedVersions((old) => ({
                    ...old,
                    [algorithm.id]: id,
                  }));
                }}
                options={algorithm.versions.map((v) => ({
                  value: v.id,
                  label: v.version,
                }))}
                style={{ minWidth: 150 }}
              />
              <Button
                type="primary"
                icon={<PlayCircleOutlined />}
                disabled={
                  !selectedVersions[algorithm.id] ||
                  !runtime?.available ||
                  !permissions.submit_task
                }
                onClick={() => {
                  const version = algorithm.versions.find(
                    (v) => v.id === selectedVersions[algorithm.id],
                  );
                  if (version) setCreating({ version, trial: false });
                }}
              >
                {ui("执行", "Run")}
              </Button>
            </div>
          </Card>
        ))}
      </div>
      {!algorithms.length && (
        <Empty
          description={ui(
            "当前项目暂无已发布算法；管理员可添加算法包，试运行后发布。",
            "No published algorithms are available. Administrators can add packages and publish after a trial.",
          )}
        />
      )}
      <Pagination
        current={page}
        total={total}
        pageSize={20}
        onChange={setPage}
        style={{ marginTop: 24 }}
      />
    </>
  );
  const tasksView = (
    <section
      className="compute-tasks"
      aria-label={ui("计算任务列表", "Compute task list")}
    >
      <div className="compute-tasks-toolbar">
        <div className="compute-tasks-heading">
          <Typography.Text strong>
            {ui("任务记录", "Task history")}
          </Typography.Text>
          <span>{ui(`共 ${taskTotal} 项`, `${taskTotal} tasks`)}</span>
        </div>
        <Select
          allowClear
          aria-label={ui("筛选任务状态", "Filter task status")}
          placeholder={ui("全部状态", "All statuses")}
          value={status}
          className="compute-tasks-filter"
          onChange={(value) => {
            setStatus(value);
            setTaskPage(1);
          }}
          options={Object.entries(taskStatusLabels).map(([value, label]) => ({
            value,
            label: ui(...label),
          }))}
        />
        <Typography.Text className="compute-tasks-scope" type="secondary">
          {admin
            ? ui(
                "显示当前项目内有权管理的任务",
                "Authorized tasks in the current project",
              )
            : ui(
                "仅显示当前项目内本人提交的任务",
                "Only your tasks in the current project",
              )}
        </Typography.Text>
      </div>
      {tasks.length ? (
        <ul className="compute-task-list">
          {tasks.map((task) => {
            const active = [
              "queued",
              "validating",
              "running",
              "cancelling",
            ].includes(task.status);
            const problem = ["failed", "interrupted"].includes(task.status);
            const openTask = () => {
              setSelectedTask(task.id);
              void computeApi.action(task.id, "read").catch(() => {});
            };
            return (
              <li key={task.id} className="compute-task-row">
                <div className="compute-task-subject">
                  <div className="compute-task-title-line">
                    {task.unread && (
                      <span
                        className="compute-task-unread"
                        aria-label={ui("未读任务", "Unread task")}
                      />
                    )}
                    <Button
                      type="text"
                      className="compute-task-title"
                      onClick={openTask}
                    >
                      <span>{task.name}</span>
                    </Button>
                  </div>
                  <div className="compute-task-algorithm">
                    <ExperimentOutlined aria-hidden />
                    <span>{ui(task.algorithmName)}</span>
                    <span className="compute-task-version">
                      v{task.version.version}
                    </span>
                    {task.trial && <Tag>{ui("试运行", "Trial")}</Tag>}
                  </div>
                  {task.name.length > 60 && (
                    <details className="compute-task-description">
                      <summary>
                        {ui("完整任务说明", "Full task description")}
                      </summary>
                      <p>{task.name}</p>
                    </details>
                  )}
                </div>
                <div className="compute-task-state">
                  <div className="compute-task-status-line">
                    <Tag
                      color={
                        task.status === "succeeded"
                          ? "success"
                          : problem
                            ? "error"
                            : active
                              ? "processing"
                              : "default"
                      }
                    >
                      {statusText(ui, task.status)}
                    </Tag>
                    {active && <span>{task.progress}%</span>}
                  </div>
                  <p
                    className={
                      problem
                        ? "compute-task-stage compute-task-stage-error"
                        : "compute-task-stage"
                    }
                  >
                    {task.error || task.stage || statusText(ui, task.status)}
                  </p>
                  {active && (
                    <Progress
                      percent={task.progress}
                      showInfo={false}
                      size="small"
                      status={task.status === "running" ? "active" : "normal"}
                      strokeColor="#2879c1"
                    />
                  )}
                </div>
                <div className="compute-task-meta">
                  <span>
                    <ClockCircleOutlined aria-hidden />{" "}
                    <time dateTime={task.createdAt}>
                      {new Date(task.createdAt).toLocaleString()}
                    </time>
                  </span>
                  <span>
                    <FileTextOutlined aria-hidden />{" "}
                    {ui(
                      `${task.outputs.length} 个结果文件`,
                      `${task.outputs.length} output files`,
                    )}
                  </span>
                </div>
                <Button
                  className="compute-task-open"
                  onClick={openTask}
                  icon={<RightOutlined aria-hidden />}
                  iconPlacement="end"
                >
                  {ui("查看详情", "View details")}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty
          className="compute-tasks-empty"
          description={ui(
            status ? "当前状态下没有任务" : "当前项目还没有计算任务",
            status
              ? "No tasks match this status"
              : "No compute tasks in this project yet",
          )}
        />
      )}
      <Pagination
        className="compute-tasks-pagination"
        current={taskPage}
        total={taskTotal}
        pageSize={20}
        showSizeChanger={false}
        onChange={setTaskPage}
        hideOnSinglePage
      />
    </section>
  );
  const resultView = (
    <>
      <Alert
        type="info"
        title={ui(
          "结果默认保留7天；入库后的数据长期保留。入库失败可以单独重试。",
          "Temporary results are retained for 7 days by default. Imported data remains available; imports can be retried independently.",
        )}
        style={{ marginBottom: 20 }}
      />
      <OutputTable
        outputs={resultTasks.flatMap((task) => task.outputs)}
        projectId={project?.current ?? "1"}
        permissions={permissions}
        onChanged={() => setRevision((r) => r + 1)}
      />
      <Pagination
        current={resultPage}
        total={resultTotal}
        pageSize={20}
        showSizeChanger={false}
        onChange={setResultPage}
        hideOnSinglePage
        style={{ marginTop: 24 }}
      />
    </>
  );
  const help = (
    <Space orientation="vertical" size={16}>
      <Typography.Title level={4}>
        {ui(
          "选择算法，让数据继续产生结果",
          "Choose an algorithm and compute with your data",
        )}
      </Typography.Title>
      <Typography.Paragraph>
        {ui(
          "1. 切换到要操作的项目。选择已发布算法和固定版本，平台会按清单生成数据选择器与参数表单。",
          "1. Select your project, then choose a published algorithm version. The platform builds its input and parameter form.",
        )}
      </Typography.Paragraph>
      <Typography.Paragraph>
        {ui(
          "2. 选择当前项目内有权访问的栅格、矢量或表格，填写参数后提交。关闭浏览器不影响已提交任务。",
          "2. Select authorized raster, vector or table inputs and submit parameters. Closing the browser does not stop submitted tasks.",
        )}
      </Typography.Paragraph>
      <Typography.Paragraph>
        {ui(
          "3. 在“我的任务”查看阶段、取消或重试。在结果列表预览属性与元数据，下载实际计算文件，或存入数据资源后继续分析和制图。",
          "3. Track, cancel or retry tasks. Preview attributes and metadata, download scientific files, or import results for further analysis and mapping.",
        )}
      </Typography.Paragraph>
      <Typography.Paragraph>
        {ui(
          "科研用户可在当前项目新建和编辑算子登记。算子包由版本维护者上传、试运行和核对，具备发布权限后才能上线。包内需有 operator.yaml、main.py、README.md，并使用模板中的 run(context) 接口；修改代码或参数声明需上传新版本。",
          "Researchers can create and edit operator registrations in the current project. Maintainers upload and trial ZIP packages; publishing requires separate permission. Packages use the run(context) template interface in operator.yaml, main.py and README.md. Changes require a new version.",
        )}
      </Typography.Paragraph>
      <Typography.Paragraph type="secondary">
        {ui(
          "任务一次只属于一个项目。公开算法可处理私有数据，但不会把数据或结果公开给算法作者。空间查询仍仅针对已加载的矢量图层。",
          "Each task belongs to one project. Public algorithms can process private inputs without sharing data or results with their authors. Spatial queries remain restricted to loaded vector layers.",
        )}
      </Typography.Paragraph>
    </Space>
  );
  const tabs = [
    ...(!admin
      ? [
          {
            key: "algorithms",
            label: ui("算法资源", "Algorithms"),
            children: algorithmsView,
          },
        ]
      : []),
    ...(admin || canAuthorAlgorithms
      ? [
          {
            key: "manage",
            label: admin
              ? ui("算法管理", "Algorithm management")
              : ui("算子维护", "Operator authoring"),
            children: (
              <AlgorithmManager
                openCreate={
                  admin ? params.get("newOperator") === "1" : openOperatorCreate
                }
                runtime={runtime}
                refreshKey={revision}
                onTrial={(version) => setCreating({ version, trial: true })}
              />
            ),
          },
        ]
      : []),
    {
      key: "tasks",
      label: admin
        ? ui("任务管理", "Task management")
        : ui("我的任务", "My tasks"),
      children: lacksTaskAccess ? (
        <Empty
          description={ui(
            "当前账号没有查看计算任务的权限",
            "Your account does not have permission to view compute tasks",
          )}
        />
      ) : user ? (
        tasksView
      ) : (
        <Empty description={ui("登录后查看任务", "Sign in to view tasks")} />
      ),
    },
    {
      key: "results",
      label: ui("计算结果", "Results"),
      children: lacksTaskAccess ? (
        <Empty
          description={ui(
            "当前账号没有查看计算结果的权限",
            "Your account does not have permission to view compute results",
          )}
        />
      ) : user ? (
        resultView
      ) : (
        <Empty
          description={ui("登录后查看计算结果", "Sign in to view results")}
        />
      ),
    },
    ...(admin
      ? [
          {
            key: "runtime",
            label: ui("运行环境", "Runtime"),
            children: (
              <Space orientation="vertical">
                <Alert
                  type={runtime?.available ? "success" : "warning"}
                  title={runtime?.detail ?? ui("正在检查", "Checking")}
                />
                <Typography.Paragraph>
                  {ui(
                    "运行环境由部署配置固定；算法包在本机 Python 子进程中执行，不能通过平台接口访问数据库。",
                    "The runtime is fixed by deployment configuration. Algorithm packages run in a local Python child process and cannot access the platform database through its APIs.",
                  )}
                </Typography.Paragraph>
                <pre className="compute-manifest">
                  {JSON.stringify(
                    { runtimes: runtime?.runtimes, limits: runtime?.limits },
                    null,
                    2,
                  )}
                </pre>
              </Space>
            ),
          },
        ]
      : []),
    { key: "help", label: ui("使用说明", "Help"), children: help },
  ];
  const content = (
    <div className="compute-content">
      {!admin && (
        <div className="compute-intro">
          <div>
            <Typography.Text className="compute-eyebrow">
              {ui("时空计算 / 算法与数据", "GEOSPATIAL COMPUTING")}
            </Typography.Text>
            <Typography.Title level={2}>
              <CalculatorOutlined /> {ui("计算中心", "Compute center")}
            </Typography.Title>
            <Typography.Paragraph>
              {ui(
                "选择算法，提交任务，让结果回到数据工作流。",
                "Choose an algorithm, submit a task and bring results back into your data workflow.",
              )}
            </Typography.Paragraph>
          </div>
          <Tag color="geekblue">
            {project?.projects.find((p) => String(p.id) === project.current)
              ?.name ?? ui("公开", "Public")}
          </Tag>
        </div>
      )}
      {user && runtime && !runtime.available && (
        <Alert
          type="warning"
          showIcon
          title={ui(
            "计算执行环境待就绪",
            "Compute execution environment is not ready",
          )}
          description={runtime.detail}
          style={{ marginBottom: 20 }}
        />
      )}
      {error && (
        <Alert
          type="error"
          title={error}
          closable
          onClose={() => setError("")}
          style={{ marginBottom: 16 }}
        />
      )}
      <Tabs
        activeKey={
          !admin && !canAuthorAlgorithms && tab === "manage"
            ? "algorithms"
            : tab
        }
        onChange={(key) => {
          setTab(key);
          setOpenOperatorCreate(false);
          if (key === "manage") setRevision((r) => r + 1);
        }}
        items={tabs}
        tabBarExtraContent={
          <Space>
            {!admin && canAuthorAlgorithms && tab !== "manage" && (
              <Button
                type="primary"
                onClick={() => {
                  setOpenOperatorCreate(true);
                  setTab("manage");
                }}
              >
                {ui("新建算子", "New operator")}
              </Button>
            )}
            <Button
              icon={<ReloadOutlined />}
              onClick={() => setRevision((r) => r + 1)}
            >
              {ui("刷新", "Refresh")}
            </Button>
          </Space>
        }
      />
      {creating && (
        <ComputeTaskForm
          version={creating.version}
          trial={creating.trial}
          initial={creating.initial}
          resourceId={Number(params.get("resourceId")) || undefined}
          onClose={() => setCreating(null)}
          onSubmitted={onSubmitted}
        />
      )}
      {sharedInvitation && /^[1-9]\d*$/.test(sharedInvitation) && (
        <SharedOutputDrawer
          invitationId={Number(sharedInvitation)}
          onClose={() => {
            const next = new URLSearchParams(params);
            next.delete("sharedInvitation");
            setParams(next, { replace: true });
          }}
        />
      )}
      {selectedTask && (
        <ComputeTaskDetail
          key={selectedTask}
          id={selectedTask}
          permissions={permissions}
          onClose={() => {
            setSelectedTask(null);
            setRevision((r) => r + 1);
          }}
          onRetried={(task) => {
            setSelectedTask(task.id);
            setStatus(undefined);
            setTaskPage(1);
            setTab("tasks");
            setRevision((r) => r + 1);
          }}
          onCopy={(task) => {
            if (!runtime?.available) {
              message.warning(
                ui("请先完成运行环境部署", "Complete runtime setup first"),
              );
              return;
            }
            setSelectedTask(null);
            setCreating({
              version: task.version,
              trial: task.trial,
              initial: task,
            });
          }}
        />
      )}
    </div>
  );
  return admin ? (
    content
  ) : (
    <div className="compute-shell">
      <WorkspaceHeader
        activeTab="compute"
        canBrowseData={!!user?.permissions.canBrowseData}
      />
      {content}
    </div>
  );
}
