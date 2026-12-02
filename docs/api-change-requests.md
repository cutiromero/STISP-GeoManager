# API Change Requests

## API-20261202-001 - 计算输入候选读取失败

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/compute/inputs/。
- Change type: 可选响应字段。
- OpenAPI change: 不可读取候选保留分页位置，并返回 `unavailableReason`。
- Mock examples: 正常表格和缺失影像同页，正常表格可选择。
- Frontend reason: 用户能查看问题原因并继续选择其他数据。
- Backend implementation notes: 列表逐候选处理读取失败。精确资源查询和任务预检仍校验真实数据。
- Verification: 缺源候选与可用资源同页，按 ID 读取缺源候选返回明确失败。
- Result: 无法读取的数据不再阻断同页候选。

## API-20261130-002 - Hermes 工具回执与运行续接

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/agent/hermes/v1/capabilities；GET /api/agent/hermes/api/sessions/{sessionId}/messages；GET /api/agent/hermes/v1/runs/{runId}/events；POST /api/agent/hermes/v1/runs；POST /api/agent/hermes/v1/runs/{runId}/resolve-unknown。
- Change type: 原生字段与状态传递。
- OpenAPI change: 会话模式、历史调用编号和原生运行确认纳入契约。
- Mock examples: 浏览器回归使用原生转发调用、内容分块和带项目的成果地址。
- Frontend reason: 实时和历史会话共用工具结果解析，可打开证据及成果。
- Backend implementation notes: 展示事件采用实际工具名和调用编号。幂等重试恢复对应运行记录。上轮状态待确认时，用户可按原生运行标识确认结束。项目和对象访问权限按请求核验。
- Verification: 控制请求、运行重试、证据、成果与会话历史。
- Result: 新版智能体稳定显示会话进展及可访问来源。

## API-20261130-001 - RGI 7.0 全球冰川编目展板

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/ecology/monitoring/glacier-inventory/；GET /api/ecology/monitoring/glacier-inventory/{resourceId}/outlines/。
- Change type: 冰川监测只读编目与轮廓视窗。
- OpenAPI change: 分区登记统计、证据等级及限量 GeoJSON。
- Mock examples: 编目大屏以已登记的原始 RGI 数据开展本地验收。
- Frontend reason: 从全球分区定位冰川，通过证据等级筛选并查看单条轮廓属性。
- Backend implementation notes: 每次检查冰川场景、项目权限及资源可见性。视窗读取标准 GeoPackage 的登记图层，保留 RGI 要素编号。
- Verification: 分区授权、跨日界线视窗、证据筛选、轮廓上限与冰川大屏回归。
- Result: 冰川遥感监测的「全球冰川编目」。

## API-20261125-001 - 新版智能体对话进展

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/agent/hermes/v1/capabilities；GET /api/agent/hermes/api/sessions/{sessionId}/messages；POST /api/agent/hermes/v1/runs；GET /api/agent/hermes/v1/runs/{runId}/events。
- Change type: 推理选项、会话消息与流事件。
- OpenAPI change: 运行接收 `reasoning_effort`，能力返回可用档位；历史提供时间、推理与工具字段，支持近期活动读取。
- Mock examples: Hermes 浏览器用例覆盖连续动作、推理与证据链接。
- Frontend reason: 在同一轮中展示实时进展、工具和来源。
- Backend implementation notes: Hermes 传输适配器将推理和阶段消息发布至运行流。联网权限由会话和平台策略共同提供。
- Verification: 运行参数、会话授权、活动顺序及历史回放。
- Result: 新版会话工作区。

## API-20261124-003 - 科研业务流资料选择

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/agent/workflow-uploads/references/。
- Change type: GET 查询参数扩展。
- OpenAPI change: 增加可选 `usage`，支持 `research` 和 `logic`。缺省值为 `logic`。
- Mock examples: 资料目录回归使用项目和目录数据。
- Frontend reason: 科研业务流和逻辑推理共用系统数据选择器。
- Backend implementation notes: 两种用途共用项目数据发现与分页。逻辑推理用途同时检查业务流权限。
- Verification: 项目授权、登记数据和计算成果筛选、目录搜索及资料选择。
- Result: 新版科研智能体使用资料目录。

## API-20261124-002 - 业务流共用系统数据选择

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/agent/workflow-uploads/references/。
- Change type: 增加可选资料类型筛选并支持当前项目的业务流资料选择。
- OpenAPI change: GET 增加 `dataType`，沿用原分页、目录和来源参数。
- Mock examples: 沿用目录分页响应，浏览器测试覆盖玛纳斯及冰川解译。
- Frontend reason: 在智能体里的任务资料区按目录和关键词选择原始影像。
- Backend implementation notes: GET 共用智能体的当前项目数据发现和访问控制。POST 的逻辑推理批次引用规则继续适用。
- Verification: 分项目目录搜索、资料类型筛选、原逻辑推理引用及冰川启动浏览器测试。
- Result: 逻辑推理和两条冰川解译使用同一个目录选择器。

## API-20261124-001 - 原始影像全景流式计算和波段顺序

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: 计算中心算子清单、预检、任务执行及监测成果读取。
- Change type: 栅格合同扩展两个可选能力。
- OpenAPI change: 可选的 `raster.bandNames` 匹配原始波段顺序；已授权的原生流式算子可省略窗口，沿用完整原始网格。
- Mock examples: 沿用既有端点与响应，真实示例见玛纳斯冰川算子及其自检样例。
- Frontend reason: 选一景玛纳斯原始影像即可处理全景。
- Backend implementation notes: 复用输入版本、源依赖、输出网格检查及现有正式登记接口。玛纳斯冰川成果采用二分类指标及真实观测日期。
- Verification: 栅格合同、冰川展示和算子小样例验证。
- Result: 玛纳斯冰川解译及监测展示。

## API-20261123-002 - 冰川登记期与变化指标

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/ecology/monitoring/official/?scene=glacier。
- Change type: 增量读取字段，仅冰川显示登记期和共同有效区变化。
- OpenAPI change: `registrationDate` 与实际观测时间分别保存；`glacierChange` 带前期登记、比较口径及计算指标。
- Mock examples: 大屏浏览器回归覆盖登记日期、标准图编码差异与卡片内滚动。
- Frontend reason: 大屏读真实已登记结果并自动刷新，不需要人工上传统计表。
- Backend implementation notes: 业务流完成后只登记已入库主分类图；仅比较同样区与任务、上个登记期的共同有效像元。前期在当前项目被撤权后不返回其指标。
- Verification: 区域错位和 NoData 工具自检、实算发布和访问回归、正式大屏页面。
- Result: 冰川场景和相应业务流，不修改其他业务流。

## API-20261123-001 - v2 通用业务流简版定义

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: 业务流注册、发布、版本详情及运行详情；使用原路径。
- Change type: 新增版本化定义格式，原 v1 定义、项目权限和执行行为不变。
- OpenAPI change: `BusinessFlowSpec.schemaVersion` 支持 2；v2 省略 `executionMode`。节点合同仍有具名成果，目标、补充验收条件与工具可沿用默认值。
- Mock examples: 冰川 v2 真实定义见 `examples/business-flows/glacier-monitoring-dynamic.json`；浏览器回归覆盖 v1 与 v2 的恢复界面。
- Frontend reason: 新建流程不必重复声明执行方式、节点职责和默认门槛；冰川用户可只选择原图。
- Backend implementation notes: 同一任务会话推进；单一路径直接进入下一节点，分支仍由智能体决定。审核、数据权限及真实成果校验沿用原边界。
- Verification: v2 规范与报告单测、旧版回归、冰川历史匹配集成测试、浏览器与正式站真实影像验收。
- Result: 先应用到冰川解译示范，不迁移其他已发布业务流。

## API-20261122-002 - Hermes 会话的公开网页检索

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/agent/hermes/v1/capabilities；POST /api/agent/hermes/api/sessions；PATCH /api/agent/hermes/api/sessions/{sessionId}。
- Change type: 新增会话级联网偏好。
- OpenAPI change: 会话请求与响应增加 `internet_enabled`，能力接口增加 `public_web_enabled`。
- Mock examples: 186-hermes-public-web.json。关闭与撤权使用代理集成回归和网页工具栏用例。
- Frontend reason: 在输入区开启或关闭当前会话的公开网页检索。
- Backend implementation notes: 管理策略与所有者的会话偏好共同生效。Hermes 原生网页工具在实际执行前复核账号、项目和设置。
- Verification: 同账号开启与关闭、跨账号限制、管理员撤权、公开检索与提取。
- Result: 独立本机开发分支。

## API-20261122-001 - Hermes 网页会话与运行

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: `/api/agent/hermes/api/sessions` 及会话消息与删除，`/api/agent/hermes/v1/runs` 及状态、SSE、停止、澄清和批准，`/v1/capabilities`、`/v1/skills`、`/v1/toolsets` 同一代理前缀。
- Change type: 新增本机 Hermes 网页接口。
- OpenAPI change: 会话、运行及工具发现使用 Hermes 的字段和状态。流透传原生 SSE，支持 `Last-Event-ID`。网页批准选择为 `once` 或 `deny`。
- Mock examples: Hermes 会话、运行和澄清由独立网关及代理回归测试覆盖。
- Frontend reason: 页面按本人及当前项目列出会话，显示工具状态和逐段回复，刷新后可继续接收。
- Backend implementation notes: 浏览器保留 Django 登录与项目授权；Hermes 持有会话历史、工具注册、模型循环及流。平台业务流由 Hermes 插件通过回环接口调用。
- Verification: API 契约、浏览器、DeepSeek 合成会话、技能、业务流工具与跨账号访问检查。
- Result: 独立本机开发分支。

## API-20261121-002 - 业务流科研目的校验

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: POST /api/business-flows/；POST /api/business-flows/{flowId}/versions/。
- Change type: 对登记和发布的主智能体通用流程补充既有字段校验。
- OpenAPI change: 缺流程科研目的、节点目的、判断与交付要求或最终交付项时返回400。可选 `BusinessFlowSkill.knowledgeQuestions` 保存最多三条任务特定检索问题，使用既有错误结构。
- Mock examples: 185-business-flow-authoring.json。
- Frontend reason: 按节点编辑时引导填写科研目的并定位不完整节点。
- Backend implementation notes: 使用既有冻结版本以及节点合同，目录和运行时读取仍支持历史定义。
- Verification: 新建与发布缺项、修订后成功创建、节点图编辑、已发布版本保护、真实知识检索与撤权核对。
- Result: 本地实现，正式站验收随发布执行。

## API-20261121-001 - 业务流系统数据来源筛选

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/agent/resources/；GET /api/agent/workflow-uploads/references/。
- Change type: 可选查询参数与来源响应字段。
- OpenAPI change: 可选 `source=registered|computed`，省略时查询两类；补录既有响应的来源字段。分页目录和总数按当前来源计算。
- Mock examples: 96-agent.json；104-agent-upload-bundle.json。
- Frontend reason: 业务流首次查找优先展示登记数据，按需切换可复用的计算成果。
- Backend implementation notes: 在共同发现边界内提前按来源筛选，登记数据查询跳过成果溯源；加入任务时重新核对资源。
- Verification: 来源分类、目录和分页、权限收回、历史入库标记、普通流程及批量弹窗切换。
- Result: 已通过后端定点回归。正式网站验收随发布执行。
## API-20261120-001 - 逻辑推理统一待核查疑点

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/agent/workflows/{workflowId}/；POST /api/agent/workflows/{workflowId}/confirm/。
- Change type: 不更改请求字段；扩展冻结动作枚举以支持原状复核和已有处置。
- OpenAPI change: `AgentModificationSuggestion.candidateAction` 支持 `review` 及已存在的处置动作；仅复核时 `knowledgeRefs` 可为空。`reviewIndex.candidateIds` 为统一待核查疑点编号。
- Mock examples: 沿用已有响应结构。
- Frontend reason: 同一列表可以明确选择每个疑点，并在确认后执行；不能用只读标记代替复核。
- Backend implementation notes: 保留原 `planHash`、冻结输出、所属项目和用户批准校验；保留原样的复核不计实际修改。
- Verification: 未确认不调 Apply；混合动作与复核的全选、空选、冲突合并和禁止超范围提交。
- Result: 待核查疑点默认不选；证据不足也可以执行保留原状的复核，不增加修改权限。

## API-20261119-001 - 科研用户新建和编辑业务流及算子登记

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET/POST /api/business-flows/；GET/PATCH /api/business-flows/{flowId}/；POST /api/business-flows/{flowId}/versions/；GET /api/compute/runtime/；GET/POST /api/compute/algorithms/；POST /api/compute/algorithms/{algorithmId}/；GET /api/compute/templates/{templateId}/。
- Change type: 科研用户默认获得两项定义维护权限；写入仍限定在当前已授权的所属项目。
- OpenAPI change: 更新 `canManage` 和运行权限表说明，新增权限键 `author_algorithms`，无响应结构变更。
- Mock examples: 沿用已有响应结构。
- Frontend reason: 业务流按目录和单条记录授权显示新建与编辑；计算中心按运行权限显示项目内的算子登记，不跳转管理后台。
- Backend implementation notes: 初始化为已有科研组增量授权，保持其他授权和后续撤权。算子包上传、试运行、发布、停用和删除不随新权限开放；业务流旧版本及执行权限保持不变。
- Verification: 科研用户保存新业务流、新版本及算子登记，未授权和跨项目写入、未授权算子包上传与试运行、删除均被拒绝。
- Result: 角色权限按当前项目实时校验。

## API-20261118-001 - 主 Agent 监测执行、任务成果组织与正式登记

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/ecology/monitoring/official/；POST /api/ecology/monitoring/registration/；GET /api/compute/result-groups/；既有资源列表、业务流发布和启动。
- Change type: 新增明确登记与只读展示；兼容旧业务流定义。
- OpenAPI change: 正式监测产品、任务成果分组、主 Agent 业务流使用原执行协议，可原子更新流程名称和说明。
- Mock examples: 184-official-monitoring.json。
- Frontend reason: 大屏不发起算子或渲染任务；从业务流启动，在数据中心检查及登记。
- Backend implementation notes: 复用冻结任务、既有质量门禁和入库队列；展示逐条重验地图与来源权限；统一登记不修改原始数据。
- Verification: 数据边界、最新版本、真实任务分组、主 Agent 预检、算子调用与入库、浏览器无计算请求。
- Result: 发布与运行验收依据独立回执。

## API-20261117-004 - 受控操作预览、真实用户决定与操作面板

- Status: Verified
- Owner: codex/xintao。
- Endpoints: GET/POST /api/agent/runs/{runId}/operations/；GET/POST /api/agent/operations/{operationId}/；既有成果发布和分享接口共用业务服务。
- Change type: 新增操作预览与真实用户决定；5项发现/预览工具不含确认工具。
- OpenAPI change: AgentOperation、AgentOperationPreview、AgentOperationList、AgentOperationDecision及5项参数合同，明确待确认、执行中、已完成、过期及结果待核对。
- Mock examples: 183-agent-operations-decisions.json。
- Frontend reason: 平台操作面板按需展示当前授权能力、真实回执与具体预览；用户核对范围后确认或拒绝，账号/项目/会话改变清除旧状态。
- Backend implementation notes: 新表保存绑定用户/项目/运行/参数/对象修订/范围及15分钟有效期的服务端预览；真实会话与CSRF边界决定，重验权限与版本，并发确认单次认领；未知中断不盲目重试外部存储写入。CSV仅新增独立私有表，5MiB、5000行、200列，不接受服务器路径或覆盖原件。
- Verification: 真实表格/地理表、发布、邀请，预览零业务写入、重复及并发确认、过期/换版/撤权/跨人跨项目、CSRF、模型不冒充执行、状态读取不重开CSV、浏览器确认与账号切换；标准full候选与正式复核。
- Result: 已通过集中回归、83项标准full候选检查及正式HTTP/公网界面验收，上线0.6.0 / 11342f9；原件记录与原始表摘要一致，候选和旧程序清理完成。

## API-20261117-003 - Agent个人工程、任务控制与异步导出

- Status: Verified
- Owner: codex/xintao。
- Endpoints: 既有catalog/workspaces、catalog/export/async、raster/jobs、agent/workflows及business-flows控制；新增POST /api/catalog/export/jobs/{job_id}/cancel/。
- Change type: 新增10项受控工具、导出取消及真实文件入口；保留已有HTTP字段。
- OpenAPI change: AgentTool工程/导出/任务参数、ExportCancellation、AsyncJobResponse.cancelRequested、ExportJobResult.inputRefs/retainDownloads、AgentPlatformAction.export/jobId、BusinessFlowEvent.agent；ErrorResponse.code保留既有小写认证错误。
- Mock examples: 182-agent-operations.json。
- Frontend reason: 从真实工程和已就绪文件提供站内入口，区分平台代办与人工的业务流控制。
- Backend implementation notes: 工程CAS及来源修订，导出复用重处理队列、真实执行者身份、按运行幂等和协作取消；任务控制epoch及来源审计不改变科学批准。
- Verification: 真实矢量ZIP、幂等与源文件哈希、修改冲突、执行及下载撤权、取消、跨进程归属、自动续接及人工门禁；SDK、浏览器与效率门禁。
- Result: 标准full候选、正式站及原件保护验收通过，上线0.5.0 / 650a1e4；发布临时目录和旧代码清理完成。

## API-20261117-002 - 通用工具执行合同与真实调用回执

- Status: Verified
- Owner: codex/xintao，契约、后端与SDK按顺序交接。
- Endpoints: GET /api/agent/runs/{runId}/tool-calls/；既有工具执行内部入口。
- Change type: 新增受授权调用审计；ErrorResponse新增可选机器字段，旧detail保持兼容。
- OpenAPI change: AgentToolCall、AgentToolCallList、AgentToolAttributeFilter；工具参数合同修订1.0.1，保留实际统计默认值和整数文献/证据编号。
- Mock examples: 180-agent-capabilities.json、181-agent-tool-calls.json。
- Frontend reason: 可读取真实工具调用、实际任务引用和可操作的错误，不显示敏感参数正文。
- Backend implementation notes: 新增独立AgentToolCall表；当前项目/本人/历史来源重新授权。执行前校验生成合同，动态算法信封仍由真实manifest核对；未知异常不返回路径或秘密。
- Verification: 类型与布尔混用、边界、嵌套及体积、原查询op语义、权限变化、审计隔离、错误关联、真实模型协议修正和原算子输入引导。
- Result: 已通过标准full和正式HTTP验收，上线0.4.1 / d24c838；基线原件保护记录一致。

## API-20261117-001 - Agent能力发现及唯一工具合同

- Status: Verified
- Owner: codex/xintao，按契约、后端、SDK顺序完成跨端交接。
- Endpoints: GET /api/agent/capabilities/。
- Change type: 新增只读授权能力目录；不改变已有工具执行和业务接口。
- OpenAPI change: AgentCapabilityCatalog、AgentCapability及26项工具参数schema；x-agent-tools登记影响、授权、幂等、重试和完成判据。
- Mock examples: 180-agent-capabilities.json。
- Frontend reason: SDK可读取当前账号与项目的能力合同，后续工具说明及操作预览沿用同一来源。
- Backend implementation notes: 当前单项目与Agent权限，策略及工具功能权限过滤；不返回资料、凭据或服务器路径，不触发模型或业务写入。
- Verification: 生成合同与实际注册表一致；未知operationId/参数漂移拒绝；未登录、缺项目、撤权及策略变化；业务对象数不变。
- Result: 已通过标准full与正式HTTP验收，上线0.4.0 / 8d544d3；原件保护记录一致。

## API-20261116-003 - 业务流启动固定参数准入

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: POST /api/business-flows/{flowId}/start/；POST /api/business-flows/runs/{workflowId}/decide/。
- Change type: 沿用400错误响应和既有parameters.nodeParameters；缺少必填固定参数或值类型/范围非法时在创建任务前拒绝。旧任务缺参以既有恢复结构返回NODE_PARAMETERS_MISSING，空白继续不能重新入队。
- OpenAPI change: BusinessFlowStart.parameters说明补充固定参数启动校验；DTO字段不变。
- Mock examples: 145-business-flow-node-recovery.json，沿用恢复响应与原启动参数。
- Frontend reason: 通用野火入口也选择真实产品、日期与趋势范围，避免只绑定立方体后让模型猜测时间索引；大屏已确认参数直接沿用。
- Backend implementation notes: 元信息校验，不扫描科学文件、不修改冻结算子和已有任务配置；确定的缺参错误直接诊断，不增加AI诊断调用，保留模型与算子预算。
- Verification: 缺参不创建任务、零索引及大于966的真实索引、非法索引、旧任务首次预检暂停、空恢复拒绝、通用日期选择与大屏选择复用、真实野火候选计算与入库。
- Result: 本地已实现，完成回归及候选验收后发布。


## API-20261116-002 - 保存工程的分类瓦片缓存恢复

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: POST /api/raster/render/async/。
- Change type: 请求新增可选styleHash，引用datasetId下服务端已经注册的显示规则；不能与客户端rules或custom模式混用。不存在返回404。
- OpenAPI change: RasterRenderAsyncRequest新增可选styleHash，不改变原有rules和rulesMode语义。
- Mock examples: 40-raster.json，沿用原有任务响应。
- Frontend reason: 已保存工程的分类样式地址即使为当前renderer版本，也可能因静态缓存清理而失效；恢复图层前先确保瓦片准备完成。
- Backend implementation notes: 保存样式只按当前项目与datasetId读取服务端规则，保持加载权限与资源ACL；允许只读用户恢复既有配色，不能借此修改规则。复用已有完整金字塔和同账号同样式在途任务，不重复进入重计算队列。未注册样式重建仍经过原有自定义符号化权限。
- Verification: 只读样式恢复、规则混用拒绝、跨数据集拒绝、撤权检查、准备完成前不暴露瓦片、失败不加载失效地址、真实32图层工程加载。
- Result: 后端与前端已实现，完成定点回归后进行标准候选与正式站验收。

## API-20261116-001 - 成果文件可用性与缩略图等待

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/catalog/map-compositions/；专题图详情/版本；GET /api/catalog/results/；既有文件与缩略图接口。
- Change type: MapCompositionVersion与ResultArtifact新增可选previewAvailable、artifactAvailable，表示真实文件存在性；版本提交补充可选expectedUpdatedAt；原件缺失的缩略图返回既有404，不进入无效补生成队列。
- OpenAPI change: 两个成果DTO补充文件存在性，既有URL和权限字段保持原语义。
- Mock examples: 50-map-compositions.json、55-results.json。
- Frontend reason: 不将后台pending占位当作最终成果图，不对缺失文件提供无效预览和下载，保留历史版本与来源信息。
- Backend implementation notes: 授权后只核对文件元信息，不读像元或文件摘要；一次响应内同版本只序列化一次，PNG预览与原件同路径只检查一次。禁止发布没有正式文件的版本。同一专题图写入通过有界存储锁串行；编码在数据库短写事务之外，写事务先预留SQLite写锁，避免并发版本重号或WAL升级失败。
- Verification: 冷缩略图后台就绪、同源在途共享与取消、版本/项目/账号隔离、源文件清理、发布门禁、版本列表的文件状态及正式站图像恢复。
- Result: 后端与前端已实现文件状态、发布门禁及缩略图有界等待，接口和权限回归通过；正式文件恢复与网站验收进行中。

## API-20261115-003 - 默认全域、原始时间浏览与明确统计范围

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/ecology/monitoring/source-times/；沿用计算预检、启动、入库与业务流接口。
- Change type: 真实时间索引允许省略年份分页；原生地理栅格合同增加显式streaming、defaultExtent、months和sameYear。
- OpenAPI change: ComputeInputSpec.raster补全window/cube合同，新增流式与默认全域声明；野火序列上限52期。
- Mock examples: 沿用172-monitoring-workspace，实际时间使用隔离与正式资料验证。
- Frontend reason: 原始数据按真实日期切换，未画研究区默认全域，趋势范围由实际日期计算。
- Backend implementation notes: 全域流式输入保留原始网格与依赖身份，固定大小工作集；斑块计数保持8连接。
- Verification: 全域缺省、原件引用版本与权限、跨块斑块、原始时间分页与日期参数。
- Result: 默认全域、原图时间浏览、统计范围说明和三阶段业务流已完成；正式站两类全域流程、桌面与窄屏、跨年循环和原生下载验证通过。


## API-20261115-002 - 监测资料用途、实际时相与动态输入目录

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/catalog/observation-metadata/；GET/PATCH /api/catalog/resources/{resourceId}/observation-metadata/；GET /api/ecology/monitoring/sources/；GET /api/ecology/monitoring/source-times/；POST /api/ecology/monitoring/source-preview/；GET /api/ecology/monitoring/source-preview/{jobId}/；GET /api/ecology/monitoring/source-preview/{jobId}/image/。
- Change type: 新增资料用途与科学时相元信息、实际时间索引和只读动态输入目录；新增型独立表，不改变原件来源属性。
- OpenAPI change: ResourceObservationProfile、MonitoringResourceUsage、MonitoringSourceCatalog、MonitoringInputSet、MonitoringSourceTimePage、MonitoringSourcePreview及相关结构。
- Mock examples: 目录空页与已登记元信息由契约生成，真实时间索引使用隔离资料验证。
- Frontend reason: 资料按用途和实际日期选择，绘制研究区前预览原始资料，结果时间轴与动态监测表单共用科学时相。
- Backend implementation notes: 元信息和索引独立存储；目录仅读SQL并逐次检查项目、成员、owner_only；方法输入数量、类型来自发布规范，不按文件名或固定年份匹配。
- Verification: 元信息维护权限、原件标识保留、月/年精度、原生有效掩膜、未来时间位置、无像元读取、查询数量上界、动态输入组合及撤权。
- Result: 目录、资料维护、绘区、原始图层、动态任务参数和成果时间轴完成接入；发布验收中。

## API-20261115-001 - 野火原生观测制图与真实时间目录

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/ecology/wildfire/catalog/；沿用观测产品读取、计算、业务流启动与入库接口。
- Change type: 原生Zarr输入合同、只读真实时间目录及可选观测依据；不新增数据库结构。
- OpenAPI change: WildfireObservationCatalog、WildfireObservation、WildfireSeriesPoint；MonitoringProduct.observation；配套classification/series资源；ComputeCandidate原生容器与时间数。
- Mock examples: 沿用遥感空产品页，具体输入和时序由隔离与真实资料验证。
- Frontend reason: 野火使用时期、物理观测概况、区域序列、任务、模型资料和成果卡；不复制互花米草二分类指标。
- Backend implementation notes: 原生1475按明确变量、时间索引和ROI固定为时间切片栈，依赖绑定实际相关分块及坐标；时间目录仅读已登记表。面积ha直接求和，FCCI按月平均重复值，FRP独立单位。
- Verification: 月度/周期窗口、有效掩膜、缺测与零、单位、分块变化、受控快照及原件不变；来源、任务、实际上色和正式浏览器。
- Result: 历史观测流程使用真实原始值与时段，模型风险流程待训练预处理与目标定义核实后独立发布。


## API-20261114-005 - 互花米草模型解译与配套成果

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/ecology/monitoring/；沿用业务流启动、计算与标准入库接口。
- Change type: 可选互花米草输入依据与同任务配套成果；不新增数据库结构。
- OpenAPI change: SpartinaExtraction；MonitoringProduct.extraction、attachments；现有businessFlow和inputResources用于三季节RF组合。
- Mock examples: 沿用171遥感空成果页，真实RF及来源关系由隔离测试与实际资料验证。
- Frontend reason: 展示研究区、RF任务、分布统计、图例、方法输入和成果说明；共用成果来源、任务抽屉及对比地图。
- Backend implementation notes: 发布端口声明WGS84研究区窗口，按窗口预算与固定输入版本读取大陆原件；窗口参与版本身份。受控CPU运行时沿用现有解释器，固定权重和实际依赖版本，沿用队列、取消和质量入库。
- Verification: 48特征顺序、共同有效区、椭球面积、窗口预算与隔离、模型资产身份、配套资料ACL；共享任务、来源、真实瓦片和下载。
- Result: 模型分类、概率和统计成为实际任务成果，真彩色窗口仅用于显示，不进入模型特征。



## API-20261114-004 - 业务流完整成果引用

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/business-flows/runs/{workflowId}/。
- Change type: 可选节点批量任务引用，补全已有终态输出引用的契约。
- OpenAPI change: BusinessFlowNodeState.outputs.taskIds；BusinessFlowRun.resultOutputIds、resultResourceIds。
- Mock examples: 业务流示例沿用已有字段，隔离用例验证六任务十二文件和无交付中间文件。
- Frontend reason: 报告与成果同时展示报告、分类图、统计等实际交付文件；批量成果显示真实样区名称。
- Backend implementation notes: 直接读取既有节点状态与终态注册信息，不执行科学计算；控制回执不携带成果引用。
- Verification: 全批次任务引用、控制回执、按需读取、文件去重和已消费输出过滤，以及浏览器查看与下载。
- Result: 通用业务流复用现有计算成果组件展示完整交付。

## API-20261114-003 - 公共大屏成果来源与批次

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/ecology/monitoring/。
- Change type: 增加只读来源信息和可选标准资料候选，不增加数据库结构。
- OpenAPI change: MonitoringProductProvenance；MonitoringProduct.provenance；MonitoringProductList.referenceResources；外部产品可选referenceRole。
- Mock examples: 171-remote-monitoring增加空referenceResources；来源关联、权限和多批次由隔离用例验证。
- Frontend reason: 本次解译按真实批次匹配，历史解译保留多版本，标准成果由明确选择区分；地图外统一展示状态和图例。
- Backend implementation notes: 计算入库和工作流步骤批量关联，不读取科学像元；私有工作流编号仅向本人提供，参考资料复用当前项目资源权限。
- Verification: 来源身份、当前与历史批次、标准资料和跨项目权限、查询次数；公共布局、地图外提示、取消与显示更新回归。
- Result: 项目大屏共用框架和来源选择，类别显示保留已有图层直至新瓦片就绪。

## API-20261114-002 - 地表覆盖产品与大屏任务

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: 沿用遥感产品读取、业务流启动和运行接口。
- Change type: 新增landcover场景及可选分类统计、业务流启动资料与合同字段。
- OpenAPI change: LandcoverClassification、MonitoringWorkflowLaunch；产品页可选businessFlow、inputResources、inputBoundary；节点合同增加sourceCoverage与importOutputs。
- Mock examples: 171-remote-monitoring使用空成果页及已登记资料入口，真实分类由计算任务验证。
- Frontend reason: 六卡片大屏显示真实分类，紧凑任务抽屉复用业务流与智能体会话，原图、叠加、卷帘和类别过滤复用地图表示。
- Backend implementation notes: 项目和本人权限逐边界检查；GPU运行配置、只读模型资产与机器租约；分类图例校验合并现有分块读取，入库失败保留成功计算。
- Verification: 原始网格合同、类别优先级与NoData、批量来源覆盖、入库恢复、项目隔离和元信息读取次数；共享任务读取及正式浏览器真实推理。
- Result: 数据与模型沿原计算中心执行，成果入库后成为项目大屏产品。

## API-20261114-001 - 业务流项目目录与公开共享

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: 沿用业务流目录、详情、资料准备、启动与运行接口，智能体工具使用同一目录范围。
- Change type: 目录和执行授权范围统一；请求响应字段及数据库结构不变。
- OpenAPI change: BusinessFlowDefinition说明公开共享与登记项目归属；projectId继续表示登记项目，运行projectId表示执行项目。
- Backend implementation notes: 当前项目与公开定义共用单次目录查询，本项目同编码定制优先；预置逻辑推理限定所属专题项目。共享定义只在登记项目维护，实际资料、会话、任务和成果逐执行边界重验当前项目权限；停用阻止后续步骤，既有本人历史记录保留。
- Frontend reason: 目录与详情标明本项目或所有项目，共享定义在其他项目只读，启动沿用当前项目。
- Mock examples: 沿用原有业务流字段，通过隔离测试覆盖公开定义、私有定制和项目切换。
- Verification: 跨项目目录与直接编号访问、资料准备、智能体工具、队列执行、共享停用、维护权限、元信息单次读取与浏览器项目切换。
- Result: 目录和执行边界采用同一项目范围，界面区分本项目与所有项目。

## API-20261113-004 - 遥感监测产品与场景

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: `GET /api/ecology/monitoring/`；项目配置沿用原项目功能接口。
- Change type: 新增只读产品接口，扩展原项目监测配置；不增加数据库结构。
- OpenAPI change: `ProjectMonitorConfig`增加`remote_sensing_products`源和可选scenes；新增`MonitoringProductManifest`、模型身份、时间依据、统计项及有界产品页。
- Frontend reason: 大屏按项目切换互花米草/野火，真实图层复用资源profile与瓦片；时间未知、统计缺失和质量状态明确表达，不生成模拟读数。
- Backend implementation notes: 复用RemoteSensingProduct，元数据只读查询；地图资源及全部来源同项目、启用、owner_only和任务资料范围重验。新模型产品须通过真实计算质量门禁并标准入库；管理命令内容幂等且不能覆盖原产品，不启动新调度器。
- Mock examples: `mock/prism/examples/171-remote-monitoring.json`使用空产品页，不以演示统计替代待传资料。
- Verification: 场景/项目/资源/来源撤权、空状态、未知时间、真实零、模型时效、分页、批量查询、前端场景切换与迟到响应隔离。
- Result: 遥感产品读取、登记与场景展示已实现；科学输入缺项通过准备检查明确报告，部署和真实数据验收独立留档。

## API-20261113-003 - 执行错误定位与统一人工交接

- Status: BackendReady
- Owner: codex/xintao，当前助手完成契约、实现与验证。
- Endpoints: 沿用业务流运行读取、节点trace与决定接口。
- Change type: 恢复状态可选结构化诊断，执行异常转等待。
- OpenAPI change: BusinessFlowFailureDiagnostic；contextRecovery及recovery可选diagnostic；execution_error等待类别。
- Mock examples: 延续现有恢复状态示例，以隔离测试补充字段映射缺失、服务不可用和无需人工审核的普通节点恢复。
- Frontend reason: 展示错误位置、实际差距、已尝试动作、原主执行者原因分析及需要用户处理的步骤；普通节点也可补充继续。
- Backend implementation notes: 至多一次有界诊断请求，沿原执行会话和预算；诊断失败保留平台事实；精确恢复资料准备、节点执行和任务结束检查点，不写人工批准。
- Verification: 输入及执行校验、未知异常、模型不可用、原会话续接与权限、暂停停止、前端显示和正式Chrome恢复验收。
- Result: 采用原决定通道交接及续接，页面区分实际错误与AI分析；本地回归和正式站操作证据随发布记录保存。

## API-20261112-002 - 业务流配套技能与持续主执行会话

- Status: BackendReady
- Owner: codex/xintao，当前助手完成契约、实现与验证。
- Endpoints: 沿用业务流定义、发布、启动、运行读取和节点trace接口，不增加轮询。
- Change type: 向后兼容的可选配套技能与主执行会话元信息。
- OpenAPI change: BusinessFlowSpec.skill为有界核心指导与节点专项说明；BusinessFlowRun及BusinessFlowNodeTrace可选mainAgent，模型记录可选executorSessionId。
- Mock examples: 沿用业务流示例，增加版本冻结、跨节点同一执行会话和技能大小约束的隔离测试。
- Frontend reason: 启动前可查看配套技能，节点详情可辨认持续主执行会话；类别映射参数提供填写说明。
- Backend implementation notes: 新任务冻结短技能与会话身份，模型输入按角色重建有界上下文；任务台账仅保存短摘要与成果引用，按需回顾已完成节点。专业参数按登记语义开放调整，核心算法及真实权限和人工批准保持。
- Verification: 跨节点延续、失败返修、暂停恢复、技能版本隔离、引用读取与越权拒绝、台账大小及科学一致性、契约和正式浏览器验收。
- Result: 任务级主执行选择合法目标，不派生节点执行智能体；定向路由、暂停恢复、技能版本及短台账检查通过，真实科学算子与换波段测试通过。正式网站验收与发布结果保存到精确提交的回执。

## API-20261112-001 - 按节点读取模型思考、正文和行动

- Status: BackendReady
- Owner: codex/xintao，单人完成相关契约与实现。
- Endpoints: GET /api/business-flows/runs/{workflowId}/nodes/{nodeId}/trace/
- Change type: 新增只读、按需分页的节点记录。
- OpenAPI change: BusinessFlowNodeTrace、BusinessFlowModelTraceRecord、BusinessFlowModelResponse；不扩充运行快照中的正文。
- Mock examples: 沿用已有业务流状态；节点记录用实际模型活动和隔离测试数据覆盖。
- Frontend reason: 点击右侧节点可查看执行者、审核者逐次思考与实际响应、真实工具动作及反馈。
- Backend implementation notes: 复用model_activity步骤，正文独立保存并脱敏；逐请求重验本人、当前项目及来源访问，历史未保存原文时明确标识。
- Verification: 节点隔离、分页、来源撤权、停止与切换、模型记录保存、节点面板及正式浏览器七节点验收。
- Result: 本地和正式站验收分别记录，不以后台运行代替网页验收。

## API-20261111-004 - 业务流思考设置与逻辑推理节点工具执行

- Status: BackendReady
- Owner: codex/xintao，单人完成契约、前后端与验证。
- Endpoints: POST /api/business-flows/{flowId}/start/、POST /api/agent/workflow-uploads/recognize/；沿用已有运行、事件与恢复决定接口。
- Change type: 启动请求新增可选reasoningEffort；逻辑推理新任务接入节点工具循环。
- OpenAPI change: BusinessFlowStart.reasoningEffort枚举low、medium、xhigh，默认medium；资料用途建议接受相同可选强度；更新逻辑项目默认思考说明。
- Mock examples: 沿用现有业务流示例；新增三档请求捕获、真实科学算子及故障恢复对照测试。
- Frontend reason: 默认标准，可选轻量、深度；启动面板和聊天设置同步，执行及审核实际生效。
- Backend implementation notes: 从绑定父运行继承思考模式和强度，逐角色重验模型能力，分词、生成和审计一致。专业计算复用node_loop；按已确认版本、科学参数与处置范围预检和提交，诊断恢复不重置计数或替代科研批准。
- Verification: 三档设置与无显式值、执行及审核、未知值和不支持模型、幂等、真实七节点及新旧科学对照、恢复和既有预算/控制/效率回归；契约及浏览器门禁。
- Result: 本地验证结果见logic-node-tools-validation-20261111.md；真实模型及生产发布另行验收。

## API-20261111-003 - 项目删除及通用数据保护

- Status: BackendReady
- Owner: codex/xintao，单人负责前后端、契约及定点验证。
- Endpoints: 新增 GET /api/projects/{projectTagId}/deletion-preview/；新增 DELETE /api/projects/{projectTagId}/。
- Change type: 超管再次确认后移除项目并清理独占内容，通用资料保留；新增可空 deleted_at 审计标记。
- OpenAPI change: ProjectDeletionSummary、ProjectDeletionPreview、ProjectDeletionInput、ProjectDeletionResult。
- Mock examples: mock/prism/examples/147-project-deletion.json。
- Frontend reason: 项目维护表提供删除入口，显示独占及保留范围，要求输入完整名称并显式确认清理。
- Backend implementation notes: 独立于当前项目请求头重新核对超管与目标；预览令牌绑定内容快照，活动任务、原始文件或关联变化拒绝。外部引用及无法证明归属的记录保留；已有共享存储保护扩展到批量事务，其他项目的路径、符号链接、硬链接及共用数据库保留。内部项目身份用于审计，已删除项目不能重新启用或复用编码。
- Verification: 按用户指定采用轻量定点验证：超管及公开项目、跨项目共用、批量存储、确认失效和回滚；大屏自转、背景动效、全球数据及紧凑头部浏览器回归；契约与类型检查。
- Result: 本轮定点验证、标准 full 发布及生产只读验收回执保存于运维验收目录。

## API-20261111-002 - 删除对话时可选清理任务数据

- Status: BackendReady
- Owner: codex/xintao，单人负责前后端、契约及验证。
- Endpoints: 新增 GET /api/agent/conversations/{conversationId}/deletion-preview/；扩展 DELETE /api/agent/conversations/{conversationId}/。
- Change type: 默认保留数据；新增可选删除参数、短期范围确认令牌和实际清理计数，无数据库迁移。
- OpenAPI change: AgentConversationDeletionPreview、AgentConversationDeleteInput、AgentConversationCleanupResult、AgentConversationDeleteResult。
- Mock examples: mock/prism/examples/146-conversation-cleanup.json；前后端专项夹具覆盖真实归属、默认保留、勾选清理、引用保护、预检查失败及确认过期。
- Frontend reason: 删除弹窗默认不勾选，显示可清理成果、文件数量和估算容量，执行后反馈实际结果。
- Backend implementation notes: 从会话运行、工作流步骤及计算后续记录确定任务，不接收外部资源或路径；已入库成果沿用删除数据权限及共享存储事务删除，跨对话、计算及工程引用保留；原始输入保持可用。会话删除和清理分阶段执行，逐项复核，失败保留并反馈，不声称全量成功。
- Verification: 归属与项目隔离、活动阻断、确认过期、资源换版、并发引用、原始资料及共享成果保护、真实文件清理、失败反馈；契约五项、相关浏览器和效率门禁。
- Result: 默认保留和显式勾选两条路径已接入；专项验证及生产回执记录于本轮验收目录。

## API-20261111-001 - 业务流节点工具合同与失败恢复

- Status: BackendReady
- Owner: codex/xintao，单人负责前后端、契约与专项验证。
- Endpoints: 既有业务流登记/发布、启动、运行读取与POST /api/business-flows/runs/{workflowId}/decide/；不新增HTTP入口。
- Change type: 增量可选合同、计量及恢复字段，原流程与原决定不变。
- OpenAPI change: BusinessFlowNode增加contract、allowSkip；BusinessFlowStart增加agentEnabled；BusinessFlowNodeState增加toolProgress、recovery及waiting_recovery语义；BusinessFlowDecision增加retry_recovery、skip_node、recoveryInputs、recoveryParameters。
- Mock examples: mock/prism/examples/145-business-flow-node-recovery.json。
- Frontend reason: 展示节点合同、调用耗用、工具活动与失败原因；从本节点恢复、回答、更换资料、调整参数、明确跳过或停止。
- Backend implementation notes: 节点私有状态保存循环与待执行动作；复用目录、真实预检、任务队列、脚本审核、上下文预算、台账及控制代次；失败计算不充当报告成果；专业适配器只接等待，不改科学与批准边界；无需迁移。
- Verification: 节点合同、工具范围/参数、原生与JSON协议、五类数据差异、额度/时限、上下文等待、暂停/取消/撤权/重启、专业预算和旧流程回归；契约五项与Mock生成。
- Result: 本地源码接入，实测与未验证事项见.runtime/task-reports/business-flow-j2.md。

## API-20261110-011 - 算子语义清单与结构化诊断

- Status: BackendReady
- Owner: codex/xintao，单人负责规范、计算模块、示例与验证。
- Endpoints: 既有POST /api/compute/algorithms/{algorithmId}/versions/、/api/compute/preflight/、/api/compute/tasks/及任务查询，不新增HTTP入口。
- Change type: 向后兼容的第2版清单、集合与语义映射、可选诊断字段；第1版及历史数据库清单继续可用。
- OpenAPI change: ComputeManifest接受v1/v2，补充能力、输入输出语义、参数调整、前置条件/错误码、资源与自检；ComputeTaskCreate允许具名输入数组和fieldMappings；ComputeTask返回failure、fieldMappings、inputCollections；ErrorResponse增加可选gaps；ComputeVersion增加warnings。
- Mock examples: mock/prism/examples/92-compute-operator-protocol.json。
- Frontend reason: 后续按实际gaps准备来源，按failure.code与remedy提供诊断；现有error字符串保留。
- Backend implementation notes: 上传静态检查不执行代码；check_operator在原运行边界执行小样例；SDK通过运行器提供；只读operator_catalog复用现有项目范围和权限、按UTF-8字节限长。agent与business_flows由后续任务接入，不改变其执行链。
- Verification: 第1/2版清单、真实进程错误分类、自检/脚手架、字段/类型/单位/CRS差距、集合与重试、旧矿物与集合逐字节结果、目录权限与体量；契约五项及计算模块回归。
- Result: 本地源码实现，验收细节见.runtime/task-reports/operator-authoring-j1.md；服务器尚未重新登记发布。

## API-20261110-010 - 通用项目功能与监测内容配置

- Status: BackendReady
- Owner: codex/xintao，单人负责契约、实现与验证。
- Endpoints: GET /api/projects/；POST /api/projects/{projectTagId}/features/{featureKey}/；POST /api/projects/features/{featureKey}/。
- Change type: 增量增加项目有效功能清单、项目配置和超管开关接口。
- OpenAPI change: ProjectTag 增加 enabledFeatures、configuredFeatures、monitorConfig；ProjectTagList 增加 featureCatalog；新增 ProjectFeature、ProjectMonitorConfig、ProjectFeatureInput。
- Mock examples: 90-platform-upgrade.json 项目列表；91-project-features.json 单项目与全局设置响应。
- Frontend reason: 入口和独立路由按服务端有效功能控制，未开启可返回，开启无配置为空状态；项目管理页提供单项目与全局开关。
- Backend implementation notes: 注册表和单项目设置存数据库，全局开关优先且不授予项目权限；配置独立不回退；仅超管操作，设置与现有审计同事务。0003_project_features 安全新增表，仅对已有 code=05 初始化，重复初始化不覆盖设置。
- Verification: 开关/全局恢复、权限、审计、参数校验、通用命令、迁移与缺失项目、批量读取次数；入口/路由、空状态、项目切换与管理开关；契约五项和项目要求门禁。
- Result: [项目功能交付记录](../.runtime/task-reports/project-features-report.md)。

## API-20261110-009 - 全站卡片预生成缩略图

- Status: BackendReady
- Owner: codex/xintao，单人负责契约、实现与验收。
- Endpoints: GET /api/catalog/results/{resultId}/file/；GET /api/catalog/map-compositions/{compositionId}/versions/{versionNumber}/file/；GET /api/content/assets/{assetId}/；内容列表与详情。
- Change type: ContentArticle增加可选thumbnailUrl；媒体读取增加thumbnail变体；已有成果thumbnail扩展到PDF及类型占位，读取不再生成。
- OpenAPI change: 缩略图带内容版本；WebP最长边640像素、最多48KiB；缺失返回小占位并后台补生成，原图预览和下载保持独立。
- Mock examples: 90-platform-upgrade.json增加文章小图；55-results.json与50-map-compositions.json补齐带版本的成果小图地址。
- Frontend reason: 全站卡片统一CardCover，不再回退原图；正文、详情、下载保持原文件。
- Backend implementation notes: 模型写入钩子同步预生成，条件更新封面显式补齐；读取沿用原资源权限与项目范围，长期缓存必须重验证，私有/登录响应no-store。
- Verification: 写入、只读、缺失补齐、版本、权限撤销、回填续跑、读取次数、防回退、契约五项与效率门禁。
- Result: [卡片缩略图交付记录](../.runtime/task-reports/card-thumbnails-report.md)。

## API-20261109-002 - 智能体持续事件流与增量正文

- Status: BackendReady
- Owner: codex/xintao，单人负责契约、后端、前端和验收。
- Endpoints: GET /api/agent/runs/{runId}/stream/；现有bootstrap、运行详情和事件类型。
- Change type: 新增可恢复SSE读取；bootstrap增加可选runStreamingEnabled；answer_delta扩展事件枚举，预览上限调整为1048576字符。
- OpenAPI change: SSE以AgentRunPoll一致快照开始，后续AgentStreamProgress按游标追加；错误与连接结束分别使用AgentStreamError和AgentStreamEnd。旧进度查询保持兼容。
- Mock examples: 真实流字节拆分、Unicode、断线重连、槽位忙回退、撤权、退出和跨项目/会话夹具。
- Frontend reason: 模型思考、正文和工具事件及时更新；只渲染确认final后的answer预览，工具参数及原始JSON不进入正文。
- Backend implementation notes: 原生WSGI采用3个进程间流槽、25秒连接期限及0.5秒实时访问核对；禁用压缩和代理缓冲，断开释放资源。正文增量落盘，64Ki字符稀疏检查点，避免按每帧保存整段正文。
- Verification: 真实响应迭代、首段早于完成、快照/增量一致、重连不重跑任务、权限/登录/项目失效、繁忙回退、取消、长文本、Markdown与真实浏览器；效率门禁及API生成检查。
- Result: 后端216项、前端587项单元与127项相关浏览器回归通过；正式链路验收结果另存本轮私有发布回执。

## API-20261109-001 - 并发显示缓存及资源读取复用

- Status: BackendReady
- Owner: codex/xintao，同一人依次负责契约、实现与验证。
- Endpoints: 现有资源query/profile/visualization-summary；无新增端点。
- Change type: 并发与缓存执行行为优化，返回字段及权限不变。
- OpenAPI change: QueryRequest.displayGeometry补充无属性筛选的显示缓存先命中/合并再占执行槽；沿用503及Retry-After，精确和属性查询语义不变。
- Mock examples: 沿用现有资源及查询示例；效率回归使用并发计数、真实SDK请求和科学摘要一致性夹具。
- Frontend reason: 多组件同时读取同一资源不重复请求，已有就绪描述符不立即再查，取消不会误伤其他使用者；写入后重新读取。
- Backend implementation notes: 固定数量进程间存储锁协调冷缓存、预热和Web请求，每个请求在共享计算前仍鉴权。相同缓存目标不同修订分别计算，旧计算不能覆盖新修订。输入准备沿用同一锁服务，掩膜阶段不重读像元，摘要不变。
- Verification: 并发一次计算、缓存命中不占槽、版本/项目/登录隔离、写入失效、取消、异常释放、跨进程、撤权、像元摘要和原始数据一致；make check-efficiency与既有相关回归。
- Result: 后端、前端及真实浏览器的效率契约回归通过，实际数据及发布结果另存验收回执。

## API-20261108-004 - 工程地图恢复与显示查询警告

- Status: BackendReady
- Owner: codex/xintao，单人依次负责契约、后端和前端。
- Endpoints: 既有资源query/profile/vector-tiles、工程详情及智能体运行轮询。
- Change type: 修复显示说明返回为字符串的契约偏差，支持离线纯面MVT；工程恢复与重试行为优化。
- OpenAPI change: ValidationWarning.code说明真实质量问题与display_geometry显示说明的区别，统一为code/message对象，缓存版本更新。无新增路径或权限。
- Mock examples: 沿用既有查询及瓦片示例；定向夹具验证真实面属性、FID、原始文件不变和503恢复。
- Frontend reason: 智能体地图链接不再先全量查询再按视口查询，显示体积说明不误报坐标问题；临时繁忙自动恢复。
- Backend implementation notes: 显示查询保持完整坐标范围检查，跳过逐顶点精度估计；纯面仅离线准备并原子发布。恢复暂停旧视口请求，显示请求串行且只重试503，移动或换项目取消；业务查询/导出不重放。智能体证据集合批量实时授权，单次检查复用业务来源查询计划、不复用已评估ACL行；不跨轮询缓存，内部资料绑定和0.5秒授权监测保留。轮询支持gzip，不删思考、正文或证据。
- Verification: 200真实地图、401/403不重试、404失效瓦片、503有界退避与Retry-After；保留筛选、真实坐标错误、源数据和原ACL，真实浏览器多页打开和缩放。
- Result: 定向后端、前端和浏览器测试结果由本轮验收回执记录；无数据库结构或科研算子改动。

## API-20261108-003 - 全平台共用配色规则及唯一色表

- Status: BackendReady
- Owner: codex/xintao，同一任务维护契约、后端、前端及验收。
- Endpoints: 既有资源profile、工程详情/专题来源工程、计算输出地图预览、科研智能体工具。
- Change type: 配色语义统一及已有显示绑定按当前规则投影，无新端点或数据编辑权限。
- OpenAPI change: ResourceProfileResponse.defaultVisualization及WorkspaceSceneSnapshot说明绑定平台配色时使用当前规则；ResultColorAdvice增加可选policyRevision，流程版本说明修正为3。
- Mock examples: 沿用既有profile和工程自由格式快照；真实色表38类别及单一来源编辑回归验证，不新增模拟数据。
- Frontend reason: 智能体配色和逻辑推理保持一致，精确岩性颜色不被宽泛岩类覆盖；允许原色表本来同色的类别。
- Backend implementation notes: category_style及reference_entries唯一实现；岩性色值仅lithology_colors.json，蚀变仅alteration_colors.json。索引不重复保存色值，内容修订驱动缓存失效。已绑定快照/成果只投影展示，栅格规则变化后使用后台重新渲染；不写科学文件、不重跑模型和算子。普通未绑定手工样式保留。
- Verification: 同一张色表修改后，逻辑推理、普通工具及已保存工程刷新同时生效；38类逐色一致、同色保留、未知类按共用校验、栅格后台渲染与原始文件不变。原接口200/401/403/404和当前项目、ACL、owner规则保留。
- Result: 共用规则、唯一来源、真实工程接口和逻辑推理相关103项定向测试通过；服务器显示一致性和发布由独立回执核对。

## API-20261108-002 - 科研智能体个人地图与站内操作按钮

- Status: BackendReady
- Owner: codex/xintao，同一任务依次维护契约、后端、前端及验收。
- Endpoints: 既有 GET /api/agent/runs/{runId}/、GET会话详情、GET/PUT智能体策略。
- Change type: AgentRun新增可选platformActions数组，AgentPolicy新增可选mapDisplayEnabled（默认true）。
- OpenAPI change: AgentPlatformAction限定workspace/page、当前projectId及真实sceneId或站内page枚举；不接受模型URL。三个注册工具沿用既有worker命令协议，无新公共工具执行端点。
- Mock examples: 无新增mock文件；真实GeoPackage/GeoTIFF夹具、worker调度及按钮浏览器测试覆盖新字段。
- Frontend reason: 用户可让科研智能体读取真实类别、设置配色并生成“在地理工作台查看”按钮；个人工程持久化，原始数据不变。
- Backend implementation notes: get_map_data_profile只读限量类别；prepare_map_workspace重验当前项目、ACL、普通业务集合、手选范围、数据修订及加载/配色/新增工程权限，按run与内容幂等创建私有引用工程；get_platform_link只允许固定页面。序列化按钮从真实工程重建，撤权不返回按钮。连续栅格沿用已有显示，分类栅格由原后台渲染颜色表。
- Verification: 200返回当前用户真实操作、401未登录、403功能/数据/项目拒绝、404他人运行；内部参数错误保留工具错误证据且不产生工程。验证原始字节和资源元信息不变、分类完整、撤权及跨用户隔离、幂等、地图恢复、真实模型调用与浏览器加载。
- Result: 本地后端工具及worker链路、前端按钮与地图恢复定向测试通过；服务器候选和正式验收另由发布回执记录。

## API-20261108-001 - 页面会话后台恢复与多标签交接

- Status: BackendReady
- Owner: 当前个人开发分支 codex/xintao；同一任务维护契约、前后端及验收。
- Endpoints: POST /api/auth/browser-session/，现有认证与受保护API调用。
- Change type: BrowserSessionRequest新增join动作；BrowserSessionResponse新增可选familyId；恢复及abandon行为修正。
- OpenAPI change: 120秒访问租约保留；未挂起的已登记页面在租约后12小时内凭正确令牌可恢复；suspend后刷新窗口120秒；join要求有效Cookie、CSRF及另一有效页面；abandon不注销仍可恢复的共享会话。
- Frontend reason: 后台节流、休眠和新对比页交接延迟不应使正在使用的页面突然退出。请求前合并续期，401只重试一次，主动退出仍立即生效。
- Mock examples: 使用真实Django Session与受控时钟、真实双标签浏览器验证，不生成科研计算或业务数据。
- Backend implementation notes: Session只保存令牌摘要；挂起页面不能由heartbeat复活；familyId不参与鉴权。Cookie重放、无在线页join、错令牌、撤权及CSRF继续拒绝。
- Verification: 后台超时恢复、刷新、多标签无BroadcastChannel交接、显式退出/旧登录竞态、权限及关闭最后标签回归。
- Result: 后端与浏览器定向回归通过；Cookie重放、关闭页面和CSRF边界保留，服务器发布由精确冻结回执确认。

## API-20261107-003 - 管线地图按尺度简化和压缩传输

- Status: BackendReady
- Owner: 同一任务先完成前端契约，再交接后端实现，最后接入前端并验收。
- Endpoints: POST /api/catalog/resources/{id}/query/。
- Change type: QueryRequest新增可选lineSimplifyTolerance，0至0.1度；须同时启用displayGeometry。省略保留现有量化语义。
- OpenAPI change: 仅线几何采用显式容差保拓扑简化；点、面、原精度请求、属性与对象数量保持。响应按Accept-Encoding协商gzip。
- Mock examples: mock/prism/requests/pipeline-display.json，包含保留属性及对象ID的线显示结果。
- Frontend reason: 全球管线139万顶点使传输和浏览器绘制缓慢；普通视野显示按像素选择容差，线显示预算提升至10000以避免全球线网600条截断。
- Backend implementation notes: 显示简化发生于WGS84转换后；原始命中判定不变。空间显示查询按完整参数及资源修订隔离缓存，每资源最多32条空间预览缓存；入口权限检查保持。禁止改写GeoPackage或将简化结果用于计算。
- Verification: 非法参数、默认量化、线端点/误差/属性/ID、点面不变、原始数据未修改、缓存隔离与修订失效、gzip、全球与三区/空海洋/快速移动真实浏览器。


- Result: 本机后端58项（另3个子测试）、前端9项和浏览器8项通过；生成契约、类型检查、lint及生产构建通过；服务器候选和正式公网待验收。

## API-20261106-005 - 资料确认与启动分析合并

- Status: BackendReady
- Owner: 同一任务依次负责契约、后端和前端。
- Endpoints: POST /api/agent/workflows/{workflowId}/confirm/；POST /api/agent/runs/{runId}/research-intent/；既有逻辑推理对话接入和工作流执行。
- Change type: 新增可选布尔字段executeAfterMapping，默认false，仅通用地质字段确认阶段approve允许。
- OpenAPI change: AgentWorkflowConfirmation.executeAfterMapping。true同时授权校验后执行初始分析计划，未提供时保留原有仅确认字段行为；其他阶段、reject、缺fieldMapping或类型错误均400。
- Mock examples: 107-agent-input-start.json展示确认后的排队状态。
- Frontend reason: 使用“确认资料并开始分析”一次完成输入确认及启动，避免紧接着重复确认固定计划；模型已唯一识别的完整角色建议直接进入资料与字段核对。
- Backend implementation notes: 授权绑定当前planHash、字段摘要与输入摘要，持久步骤证明并在工作副本及算法冻结后重验。固定计算阶段自动推进，专业建议生成、处置批准、质量、预算及权限边界保留。
- Verification: 默认false、显式true、篡改授权、撤权、阶段与类型错误、恢复及重复提交；浏览器按钮、过程摘要及完整审计；全套契约检查。
- Result: 输入授权、固定步骤直接执行、类型与防篡改边界定向测试通过；真实候选及正式浏览器验收单独记录。

## API-20261106-004 - 普通目录共享明确内部材料标识

- Status: BackendReady
- Owner: Frontend / Backend。
- Endpoints: GET /api/catalog/resources/；GET /api/search/；GET /api/layers/；未指定resourceId的GET /api/compute/inputs/；后台资源列表/导出及共用资源、图层统计。
- Change type: 普通目录可见集合收窄；响应结构、字段和按编号绑定读取不变。
- OpenAPI change: 说明普通目录依据source/code隐藏明确内部任务材料及注册规则；普通智能体继续执行更严格的成果溯源边界。
- Mock examples: 沿用现有目录与图层示例；集成夹具覆盖同名业务/内部资料、各内部source、注册规则code和命名空间、匿名列表及保留默认图层。
- Frontend reason: 全站普通数据目录与智能体候选对明确内部材料保持一致，避免将冻结规则、修改表和评价材料显示成普通业务资料。
- Backend implementation notes: catalog.models集中定义INTERNAL_SOURCE_PREFIXES与RESERVED_RULE_CODES；agent发现导入同一常量。task_resource_q同时处理资源字段及关联图层前缀，现有列表、导出和统计调用共用过滤。保留业务上传、计算成果、工作流报告和原有按ID/真实任务绑定读取，不做数据删除、迁移、名称过滤或全局ComputeImport溯源重构。
- Verification: resources/search/layers/admin列表逐类标识正反例；任务绑定读取、任务上传隔离、计算输入目录及匿名/默认图层回归；API生成、一致性、变更记录、文档与lint检查。
- Result: 后端78项专项通过，含26项新增目录边界测试；API生成、一致性、变更记录、文档与lint检查通过。普通业务和真实任务绑定读取保留；候选服务器的新目录边界尚待部署后复验。

## API-20261106-003 - 智能体普通发现与任务内部材料隔离

- Status: BackendReady
- Owner: Frontend / Backend。
- Endpoints: GET /api/agent/resources/；GET /api/agent/bootstrap/；GET/POST /api/agent/workflow-uploads/references/；现有运行提交、工具读取与工作流材料接口。
- Change type: 既有候选、直接读取及上下文权限语义收窄；响应字段与结构不变。
- OpenAPI change: 资源发现、目录页及引用、算法候选与知识选择说明统一普通业务边界和真实任务绑定；详见 docs/agent-data-boundary.md。
- Mock examples: 沿用 mock/prism/examples/96-agent.json、104-agent-upload-bundle.json；专项夹具覆盖真实空目录、业务演示名称及通用计算目录含内部材料时的候选交集。
- Frontend reason: 普通候选仅来自agent授权接口；通用计算详情不扩大资源或算法白名单。空集合不回退目录；任务上传及历史明细不合并到新任务普通候选。
- Backend implementation notes: 普通搜索、统计、目录、元信息、直接编号和手选统一当前项目ACL、active、ready的业务上传及明确成果集合；排除trial、工作副本、冻结规则、修改表、过程结果与评价真值，不按演示或测试名称过滤。内部材料限真实owner及workflow/batch/task绑定；旧历史保留原授权读取，新context重新验证。算法仅enabled/published/允许agent，知识独立published及领域ACL，草稿仅显式场景绑定。
- Verification: 正反来源、直传编号、手选、空目录及目录总数、业务演示名称、项目与owner隔离、任务绑定及历史恢复；专项浏览器、TypeScript与契约检查，不运行全量测试。
- Result: 后端来源与绑定专项、前端6项浏览器边界专项、两项TypeScript及API生成/一致性/变更记录/文档/lint/Prism构建通过；统一数据来源与授权语义，不改变原有批准流程或通用计算中心权限。真实模型与服务器验收另行进行。

## API-20261106-002 - 真实答复增量预览与轻量模型活动

- Status: BackendReady
- Owner: Frontend / Backend。
- Endpoints: GET /api/agent/runs/{runId}/；GET /api/agent/conversations/{conversationId}/；GET /api/agent/workflows/{workflowId}/。
- Change type: 既有响应增加可选字段；轮询、历史恢复与访问权限不变。
- OpenAPI change: AgentRun.answerPreview（最多24000字符）；AgentEvent.kind增加内部answer_preview快照事件；AgentWorkflow.modelActivity及AgentWorkflowModelActivity定义真实阶段、请求状态、思考内容与接收字符数，card/inspection/full详情均可包含，不扩大工作流列表摘要。
- Mock examples: mock/prism/examples/106-agent-generic-chat.json、105-agent-workflow-card.json。
- Frontend reason: 最终答复校验前显示真实增量纯文本，标明生成中或中断片段；工作流模型活动与算子进度分别显示，使用现有轻量card轮询。
- Backend implementation notes: 普通chat允许真实自然语言正文预览；agent仅在确认action=final后预览answer字符串增量解码结果，不返回工具参数或原始JSON。重试及工具调用重置，成功后清空，失败或取消保留。小型answer_preview事件保存当前快照，空串重置，前端进度日志隐藏且仅从run.answerPreview读取；预览截断不影响最终answer。普通运行思考首片立即持久化，正文开始时保存批量处理中剩余思考尾部。工作流仅实际模型回调提供思考，保留最近12000字符并以truncated标记省略早期思考，thinkingChars累计；outputChars仅计数。小型持久步骤保存快照，沿用本人、项目和工作流权限；暂停和终态优先于模型活动状态。
- Verification: 普通chat自然正文、agent最终answer首片、转义及拆分字符串、工具参数排除、成功替换、失败取消与恢复；短思考首片和尾部持久化；真实思考及接收计数、算子/终态优先、轻量轮询和按需明细；专项浏览器、真实UI与SSE模拟fixture端到端、两项TypeScript及五项契约检查。
- Result: 可选兼容契约与前端状态显示；增量片段只表示已接收文字，最终校验及原有审批继续生效。

## API-20261106-001 - 逻辑推理默认深入与科研任务思考选择继承

- Status: BackendReady
- Owner: Frontend / Backend。
- Endpoints: GET /api/agent/bootstrap/；POST /api/agent/conversations/{conversationId}/runs/；POST /api/agent/workflows/；POST /api/agent/workflow-uploads/recognize/。
- Change type: 既有模式、强度与预算的默认值和继承语义；请求、响应字段及权限不扩展。
- OpenAPI change: 补充 AgentBootstrap.defaultReasoningEffort、AgentRun.thinkingMode、AgentRunInput.thinkingMode 的默认选择与工作流继承说明。
- Mock examples: 沿用 mock/prism/examples/96-agent.json、106-agent-generic-chat.json、107-agent-logic-configuration.json；返回结构不变，模式传递由 HTTP 模型请求捕获与专项夹具验证。
- Frontend reason: 逻辑项目默认显示深入并明确发送 deep+xhigh；轻量发送 fast 且省略强度，标准发送 deep+medium。使用默认强度恢复深入，沿用已确认配置的显式选择，其他项目保留既有偏好。
- Backend implementation notes: 新建策略默认 xhigh；聊天工作流优先继承已绑定 requestRunId，无则 originRunId。核对本人、项目、会话、模型和工作流绑定，重新授权时复核当前策略与任务预算；来源停止、归档、模型不支持或策略禁用时拒绝继续。独立工作流及角色识别遵循当前后台策略，分词和生成使用同一模式与强度；栅格输入和输出上限保持不变。
- Verification: 默认与三档提交、配置及 bootstrap 恢复、模型与策略禁用、项目切换；工作流绑定隔离、策略与额度收窄、分词与生成参数一致；generate:api、check:api、api:changes:check、api:docs、api:lint。
- Result: 用户选定的思考模式、强度和预算贯通科研任务；原有审核、权限和生成额度约束继续生效。

## API-20261105-014 - 蚀变归类组审批与按要素对比分页

- Status: BackendReady
- Owner: 本任务显式贯通算子、契约、后端、前端及测试。
- Endpoints: GET /api/agent/workflows/{workflowId}/；POST /api/agent/workflows/{workflowId}/confirm/。
- Change type: 增加compare的element过滤、全局计数/面积/稳定revision、蚀变栅格输出引用和紧凑审批选择/组动作。
- OpenAPI change: AgentWorkflowPage、AgentMultiElementMap、AgentWorkflowConfirmation；generated类型由契约重新生成。
- Mock examples: mock/prism/examples/105-agent-workflow-card.json。
- Frontend reason: 任意要素可直接分页查看，数千项全选不提交冗长编号，组动作和失败原因在审批处可见。
- Backend implementation notes: 本人、当前项目和资源权限不变；紧凑选择仅在当前冻结方案展开，待裁定/例外须显式纳入；蚀变动作只能覆盖已选AG组，批准记录和执行CSV双重校验；旧对象任务仍可读取。
- Verification: 算子像元级测试、6268项审批、冻结越界检查、按要素投影与报告/预算测试；OpenAPI全流程；浏览器用例只更新，不运行。
- Result: 本地实现，未发布。真实模型token与正式资料效果须在候选站验收。

## API-20261105-013 - 模型尝试审计响应与精确校验反馈

- Status: BackendReady
- Owner: 本任务显式贯通模型校验、工作流审计及前端失败记录展示。
- Endpoints: GET /api/agent/workflows/{workflow_id}/（含 view=inspection&part=steps）
- Change type: 在已有 outputRefs 开放对象中增加可选 modelResponse 审计产物。
- OpenAPI change: AgentWorkflowStep.outputRefs.modelResponse 定义 content、truncated、sizeBytes；沿用工作流历史访问鉴权。
- Mock examples: 无新增端点；相关后端集成测试覆盖实际响应，浏览器用例更新但不执行。
- Frontend reason: 失败卡片须查看对应模型响应，避免将精简接口未携带正文误报为未保存。
- Backend implementation notes: 每次尝试使用持久步骤保存脱敏原始正文，UTF-8 上限2 MiB；流异常保留部分正文；发现和待核实项规整，引用真实性和动作权限严格校验。
- Verification: 相关后端测试；generate:api、check:api、api:changes:check、api:docs、api:lint。
- Result: 本地实现，未发布；历史未保存的响应不可补回。

## API-20261105-012 - 全类别成果配色与逐类来源审计

- Status: BackendReady
- Owner: 本任务显式贯通契约、后端及前端符号化读取。
- Endpoints: GET /api/catalog/resources/{id}/profile/。
- Change type: defaultVisualization 增加可选类型化 colorAdvice，原有空方案和旧审计保持有效；无端点或权限变化。
- OpenAPI change: ResultColorAdvice、ResultColorClassAdvice 定义逐类来源、色表引用、替换原因、最终约束问题及模型尝试。
- Mock examples: mock/prism/examples/30-catalog-vector.json，资源默认方案提供逐类配色审计示例。
- Frontend reason: 普通工作台与对比/讲解使用同一资源符号化、模型图例名称及边框/透明度，不自行决定成果颜色。
- Backend implementation notes: 全部类别提交本次所选模型，参考色表按相关性检索；预算投影、校验反馈修正一次及离线回退；管理命令预览不保存、应用强制重算。
- Verification: 38类岩性色表选择、未知模型建议、低对比/重复/非法色修正及补色、离线无请求、预算压缩、逐类来源、管理命令、前端共享符号化与API生成检查。
- Result: 后端实现及定向用例就绪；真实模型审美、服务器部署与业务数据重配色不在本次本机验证范围。

## API-20261105-011 - 显示几何统一网格与共享边界

- Status: BackendReady
- Owner: Frontend / Backend
- Endpoints: POST /api/catalog/resources/{id}/query/。
- Change type: displayGeometry 行为修正，字段及权限不变。
- OpenAPI change: 取消所有形状简化，统一1e-5度网格，共享边界共同节点化并量化；超出280 KiB gzip目标只警告，不再增加容差。
- Mock examples: 沿用 mock/prism/examples/30-catalog-vector.json，GeoJSON 响应结构不变；共享边界与退化环由后端单元测试覆盖。
- Frontend reason: 所有逻辑推理双图复用本地SVG，避免简化错边及外部底图服务依赖。
- Backend implementation notes: 保留要素与属性，仅清理重复点、零面积退化环；共同节点化可补入共享顶点，缓存算法版本2使旧简化结果失效；不改存储或计算输入。
- Verification: 后端共享边界、顶点、退化环、超预算及缓存测试；前端类型及API流程；独立对比与讲解浏览器用例。
- Result: 实现及回归用例已同步；浏览器与服务器验收独立进行。

## API-20261104-008 - 综合推理分组审批与显示几何

- Status: BackendReady
- Owner: Frontend / Backend
- Change type: 可选字段与显示参数；原逐对象审批请求保持兼容。
- Endpoints: GET /api/agent/workflows/{workflowId}/；POST /api/catalog/resources/{id}/query/。
- OpenAPI change: AgentModificationSuggestion 新增 groupId；QueryRequest 新增 displayGeometry，默认 false；selectedSuggestionIds 移除通用maxItems，综合推理同族不设数量上限，其他场景仍由后端保留30项限制。
- Frontend reason: 同类疑点按组审批、排除个别对象；前后图优先并发显示岩性，不等待其他成果。
- Mock examples: mock/prism/examples/105-agent-workflow-card.json；30-catalog-vector.json。
- Backend implementation notes: 模型分组建议绑定检查快照，完整展开后逐对象校验；review/exception 不得整组执行，同对象多规则按检查顺序执行首个已选择建议。审批仍提交 selectedSuggestionIds，报告和复查使用实际操作。综合推理公开 plan 不返回内部全量检查行、重复建议及模型请求，但保留 approvedEdits 和完整 changes 行，供地图逐对象核验；modificationReview 保留完整对象审批范围，详情支持gzip。displayGeometry 只影响返回几何，不改原数据、权限、属性与计数；显示请求最多并行2路，原查询限流及gzip保留。
- Verification: 7362对象分组展开、快照和动作校验、保护待裁定/例外、超过30对象批准执行、显示精度与存储隔离、双图首屏不等待后续图层、分组及快速多选浏览器回归。
- Result: 分组与显示几何已实现；验证结果见任务报告，未部署服务器。

## API-20261105-009 - 工作流计算名额与停放任务

- Status: BackendReady
- Owner: Frontend / Backend
- Change type: 活动任务摘要扩展与409行为说明。
- Endpoints: GET /api/agent/workflows/active/；POST /api/agent/workflows/、confirm/、resume/。
- OpenAPI change: item仅为queued/running/waiting_compute；新增parked数组返回waiting_approval/paused；摘要可含conversationId和conversationTitle。计算名额冲突的409 detail标明任务、项目及来源对话，原确认和暂停点保留。
- Frontend reason: 计算任务与待处理任务分开提示，提供查看与结束入口，停放任务不阻挡新任务。
- Mock examples: mock/prism/examples/104-agent-upload-bundle.json。
- Backend implementation notes: agent.0022_parked_workflow_slots收窄唯一约束；创建、批准、恢复通过同一账号事务锁校验名额；取消与暂停仍适用于所有未结束状态。拒绝批准和恢复至等待确认不占计算名额。
- Verification: 停放并存、新建、计算冲突身份、批准/恢复冲突保持状态、结束后继续、迁移保留旧记录、跨项目与本人隔离。
- Result: 计算状态约束、摘要、交互与回归已实现；服务器尚未部署。

## API-20261105-010 - 待裁定与例外的用户候选处置

- Status: BackendReady
- Owner: Frontend / Backend（本任务显式跨栈交接，依次完成契约、后端和前端）。
- Endpoints: GET /api/agent/workflows/{workflowId}/；POST /api/agent/workflows/{workflowId}/confirm/。
- Change type: 建议增加可选候选字段；人工确认语义扩展，不新增目标输入。
- OpenAPI change: AgentModificationSuggestion.candidateAction、candidateTargetCode；status保留检查规则判断。selectedSuggestionIds可含用户明确选择的冻结候选编号；全选普通建议不包含候选。
- Mock examples: mock/prism/examples/105-agent-workflow-card.json。
- Frontend reason: 待裁定与例外区按组或按对象选择候选处置/保留，默认保留；轮询更新不重建审批和证据区域。
- Backend implementation notes: 候选直接来自本次真实检查快照，不依赖模型提议。模型对待裁定/例外只能保留；确认和执行重新校验原输入、规则、知识修订、候选动作和目标，用户裁定记录写入批准理由及实际修改记录。算子1.0.8；原1.0.7快照不补造候选。
- Verification: 候选生成、默认保留、模型越权拒绝、用户选择执行与融合、目标及快照篡改拒绝、权限和项目隔离、修正记录标注、卡片状态及滚动位置保持。
- Result: 本地实现和定向验证；未修改正式站规则、数据或服务，旧工作流须重新检查才有新候选。

## API-20261104-007 - 逻辑推理分页选择与已确认配置复用

- Status: BackendReady
- Owner: 科研智能体。
- Change type: 选择器分页响应及查询参数；新增本人项目配置读取、恢复；提交增加显式复用标记。
- Endpoints: GET /api/agent/workflow-uploads/references/；GET/POST /api/agent/logic-configuration/；POST /api/agent/conversations/{conversationId}/runs/；POST /api/agent/runs/{runId}/research-intent/。
- OpenAPI change: 目录筛选directoryId，分页page/pageSize，返回total/directories及登记、更新时间；配置返回configuration/unavailableResourceIds/items；AgentRunInput.reuseConfirmedConfiguration默认false；plan.reusedConfiguration标明沿用；计划批准前支持“修改角色和字段”。
- Frontend reason: 演示数据默认可见、无静默截断；新会话跨电脑复用已确认的系统数据配置，避免重复核对。
- Mock examples: mock/prism/examples/104-agent-upload-bundle.json；mock/prism/examples/107-agent-logic-configuration.json。
- Backend implementation notes: LogicConfiguration按owner/project_tag唯一；字段确认后仅保存系统数据部分，排除临时上传及其角色、字段；临时地质图需下次补选。恢复、发送、字段沿用均重新鉴权并匹配资源更新时间和真实画像；只沿用角色及字段，不沿用任何计划和处置批准。
- Verification: 最近排序、分页总数、目录筛选、跨用户及跨项目隔离、失效引用提示、配置持久化与沿用、计划与批准保留人工确认、重新核对、临时资料不保存。
- Result: 相关后端104项、前端普通单测554项及类型检查通过；浏览器回归已覆盖恢复、收起、分页、强度和360px布局，Chromium在沙箱中启动受限，需外部复跑。

## API-20261104-006 - 逻辑推理选择系统数据

- Status: BackendReady
- Owner: Frontend / Backend。
- Change type: 新增接口，批次资料新增可选字段。
- Endpoints: GET/POST /api/agent/workflow-uploads/references/。
- OpenAPI change: 新增目录资源搜索与引用加入批次；批次资料新增可选 source（upload 或 catalog）。
- Frontend reason: 逻辑推理对话输入区可搜索、勾选当前项目的系统数据，与上传资料同批进入角色与字段确认；移除目录项只解除引用。
- Mock examples: mock/prism/examples/104-agent-upload-bundle.json。
- Backend implementation notes: 批次资料对资源改为可重复引用，同一资源可用于多个任务；目录原资源的状态、隐私与来源不变；创建、发送和执行时按当前项目与资源权限重新鉴权；资料画像读取计算用原始数据。
- Verification: 引用与重复引用、移除后原资源保持可用、跨用户与跨项目拒绝、对话流程、上传与目录资料混合识别。
- Result: 后端与前端回归通过；候选环境以目录中的演示岩性、构造和五类蚀变完成真实模型全流程，原资源保持可用。

## API-20261104-005 - 当前对话内通用地质推理

- Status: BackendReady
- Owner: phaseB；本任务显式贯通契约、后端与前端。
- Change type: 现有提交接口新增可选字段，扩展既有研究交互语义。
- Endpoints: POST /api/agent/conversations/{conversationId}/runs/；POST /api/agent/runs/{runId}/research-intent/。
- OpenAPI change: AgentRunInput新增可选uploadBatchId（需求最多12000字）；既有answer支持严格的阶段确认，返回200及持久化后续对话运行，重复回答返回202；补齐每日额度429。无法确定时保留卡片，无新增接口。
- Frontend reason: 上传、角色、字段、计划和批准均在当前对话，历史对话恢复真实AgentWorkflow。
- Mock examples: mock/prism/examples/106-agent-generic-chat.json。
- Backend implementation notes: 批次限本人、当前逻辑推理项目、单一研究任务；不绕过字段、计划、逐项处置和快照校验。
- Verification: 对话绑定、角色修改、阶段确认、重复提交、会话恢复及他人隔离；非逻辑项目保持原入口。
- Result: 本地后端确认点、权限及相关回归通过；前端单元550项通过，浏览器因沙箱Chromium MachPort权限未执行。未部署服务器；完整交互与公网加载耗时需外部复跑。

## API-20261104-004 - 轻量工作流卡片与任务矢量按需读取

- Status: BackendReady
- Owner: phaseA；本任务显式贯通契约、后端、前端。
- Change type: 默认兼容的详情投影、矢量输出地图读取和资源默认方案详情。
- Endpoints: GET /api/agent/workflows/{workflowId}/?view=card；GET /api/compute/outputs/{outputId}/preview/?view=map。
- OpenAPI change: AgentWorkflow新增可选view/stepCount；card投影清空steps/evidence，仅保留阶段状态与成果引用，不含modelAttempts、finalStage或modificationReview；默认full不变。ComputePreview新增可选geojson，map视图最多30000要素，超限409，不截断。
- Profile contract: GET /api/catalog/resources/{id}/profile/新增可选defaultVisualization（默认方案对象），仅详情返回，不扩大资源列表体积。mock/prism/examples/30-catalog-vector.json补充空方案示例。
- Frontend reason: 对话历史不预取过程、报告和计算详情；对比/讲解直接读取未入库中间文件。
- Mock examples: mock/prism/examples/105-agent-workflow-card.json。
- Backend implementation notes: 保持本人、项目及计算输出访问鉴权；map校验文件checksum，输出WGS84。综合推理族只自动入库九类用户成果，全部计算输出与报告追溯保留。
- Verification: 两个综合推理类型的入库集合、card大小与字段、默认详情、矢量校验/上限；新标签入口与页面会话租约、按需加载回归。
- Result: 后端相关122项与前端单元550项通过；TypeScript与契约生成一致。浏览器因沙箱Chromium MachPort权限失败未执行，部署与公网耗时未验收。

## API-20261104-003 - 任务资料批量上传、角色识别与活动任务摘要

- Status: BackendReady
- Owner: logic-upload-bundle；本任务显式贯通契约、后端、前端。
- Endpoints: POST /api/agent/workflow-uploads/batch/; POST /api/agent/workflow-uploads/recognize/; GET /api/agent/workflows/active/。
- Change type: 新增接口；已有单文件上传、工作流详情及取消响应不变。
- OpenAPI change: AgentWorkflowBatchResult、AgentWorkflowRoleResult、AgentActiveWorkflow；角色枚举、类型校验、逐份错误及跨项目本人摘要边界。
- Mock examples: mock/prism/examples/104-agent-upload-bundle.json，响应状态键仅使用小写字母数字和 `-_`。
- Frontend reason: 多资料与总ZIP上传后自动识别并供人工核查；可定位及取消挡路任务。
- Backend implementation notes: 安全解包最多512条目、总解压上限min(uploadMaxMb,512MiB)，每批最多12份；同目录同名Shapefile归组；模型无效或不可用退回规则。仅本人跨项目摘要，详情和取消仍按目标项目原权限校验。
- Verification: 解包安全、部分失败、批次上限、角色校验和规则退回、本人摘要隔离；前端上传、角色修改、取消确认、思考控件与固定场景惰性加载。
- Result: 本机相关后端81项、前端单元542项、TypeScript与契约检查通过；新增浏览器回归因沙箱Chromium启动权限未能执行。未部署服务器，真实模型与公网首开耗时未验收。

## API-20261104-002 - 超级管理员创建用户和修改登录名

- Status: BackendReady
- Owner: root 契约；workspace_privacy 后端；logout_frontend 后台表单。
- Endpoints: POST /api/users/、/api/users/{userId}/；复用 /api/projects/ 可分配项目与 /api/projects/assignments/{userId}/ 规则。
- Change type: UserCreateRequest邮箱改条件必填，新增仅超管projectIds/allowPublicProject；UserUpdateRequest增加username，UserInfo增加canRenameUsername。
- OpenAPI change: 超管邮箱选填、创建时配置启用项目，已有账号可改名；普通管理员保持限制。无配置默认公开，关闭公开须分配私有项目；系统专用账号保护。
- Mock examples: 后端隔离账号与浏览器创建表单fixtures；初始密码仍复用原一次性生成响应。
- Frontend reason: 超级管理员一次创建并分配用户可见项目，不需要先创建再去项目管理设置。
- Backend implementation notes: 复用项目分配校验；用户、角色、资料、成员关系原子保存，无数据库迁移；密码单向哈希不增加可逆存储。
- Verification: 超管无邮箱、多无邮箱、非空邮箱唯一性、普通管理员保持限制、项目有效性和原子失败、创建后访问范围；改名唯一性/保留名/关系及密码保持。
- Result: 后端135项与7个子测试、后台57项浏览器回归通过；契约、类型和构建核验，候选及正式验收另记。

## API-20261104-001 - 工程默认私有与接受分享只读

- Status: BackendReady
- Owner: root 契约和前端文案；workspace_privacy 后端及权限回归。
- Endpoints: GET/POST /api/catalog/workspaces/*；GET/POST /api/admin/workspaces/*；工程搜索；专题来源工程；/api/sharing/*。
- Change type: 收紧工程对象权限，保持请求、响应和数据库结构。
- OpenAPI change: 工程默认创建者私有，接受邀请只读，普通管理员不绕过，超级管理员保留当前项目管理；直接ID未授权404。
- Mock examples: 复用现有工程结构，后端隔离测试覆盖同项目多账号和真实邀请状态。
- Frontend reason: 用户保存的工程不自动暴露给同项目成员，页面说明与分享机制一致。
- Backend implementation notes: 集中工程访问判定，统一列表、搜索、后台、详情及来源快照路径；邀请待接受/拒绝不授权，已接受每次重验项目、双方和依赖；写入仅所有者或超管。
- Verification: 同项目隔离、直接ID、普通管理员、分享接受/拒绝/撤权、来源工程入口与现有专题回归。
- Result: 后端92项及前端106项定向浏览器回归通过，类型/格式/契约一致性和生产构建通过；候选及正式验收另行记录。

## API-20261102-001 - 普通对话账号三任务并发

- Status: BackendReady
- Owner: root；roles_monitor后端；agent_layout_modes前端。
- Endpoints: POST /api/agent/conversations/{conversationId}/runs/；POST /api/agent/runs/{runId}/interaction/；计算完成后的原任务恢复。
- Change type: 调整现有任务名额和冲突语义，保持请求与响应结构。
- OpenAPI change: 提交说明明确同账号快速与科研对话合计三条，同会话串行，账号名额满返回409，全站队列和每日额度返回429。
- Mock examples: 沿用现有AgentRun与ErrorResponse结构，HTTP模型fixture验证并发与恢复。
- Frontend reason: 多窗口和模式可独立提交，瞬时连接失败不再清空权限和历史。
- Backend implementation notes: 移除账号单活动任务唯一索引，保留会话唯一索引；提交与恢复在同一队列锁事务中核对名额，等待状态释放模型名额，幂等和取消保留。
- Verification: 三条混合模式任务、第四条冲突、同会话串行、跨账号与项目、等待恢复、真实并发抢位，以及权限错误与网络失败的独立状态。
- Result: 本地目标验证完成后进入独立候选与正式验收。

## API-20261025-001 - 地质完整对比与隔离独立评价

- Status: ContractReady
- Owner: haide_story前端与契约；root后端及数据；evaluation独立评价。
- Endpoints: GET /api/agent/workflows/{workflowId}/；GET /api/agent/workflows/{workflowId}/validation/；GET /api/agent/workflows/{workflowId}/validation/files/{fileKey}/preview/、download/。
- Change type: 现有地图资源增加可选改前交汇和矿物引用；新增隔离只读独立评价及文件访问。
- OpenAPI change: AgentMultiElementMap.beforeIntersections/beforeAlterations；AgentWorkflowValidation/Section/File；预览复用AgentWorkflowReportPreview。
- Mock examples: mock/prism/examples/102-agent-validation.json，仅为空评价可用性样例，不充当实测结论。
- Frontend reason: 两案例任务对比组完整保留改前、改后与修改范围；海德章节可核对交汇前后及展开独立评价。
- Backend implementation notes: 沿用当前项目、本人或管理工作流授权；独立评价不进入plan、模型、知识检索或正常算法输入。文件键来自受控清单，每次核验SHA256/大小/来源，下载额外验证数据导出权限；读取不创建新成果。
- Verification: 无评价200明确状态；跨项目/越权/路径/校验漂移拒绝；独立参考隔离；真实表格、文件预览下载及两案例工作台去重恢复。
- Result: 契约完成，后端与前端实现及必要检查进行中。

## API-20261023-001 - 海德乌拉多要素推理和试用规则

- Status: BackendReady
- Owner: multi_frontend 契约与地图；multi_workflow 持久流程与批准；multi_algorithms 隔离算子。
- Endpoints: GET /api/agent/research-demos/；POST /api/agent/workflows/；GET /api/agent/workflows/{workflowId}/；POST /api/agent/workflows/{workflowId}/confirm/；GET /api/compute/algorithms/。
- Change type: 扩展场景及建议字段，沿用统一端点、会话鉴权、原单项目和本人授权。
- OpenAPI change: geology_multi_element_reasoning；parameters.segment=all/lithology/structure/alteration；九类明确输入；plan.multiElementMap和trialRuleBindings；multi_element建议、实测值、条件、例外及具体规则版本引用。
- Frontend reason: 综合入口和三个分段共用持久任务，线点面双图与证据链可核对；明确上游版本和本案例试用性质。
- Mock examples: 新组件浏览器场景及隔离本机实际数据验证，不用交付包PNG代替运行结果。
- Backend implementation notes: 仅当前项目、当前场景、显式绑定条目及修订读取draft试用知识；普通知识检索权限不变。批准只传selectedSuggestionIds，后端重验快照和动作。未批准、待裁定、降权和剔除分开存储。算法发现与执行按稳定项目编码统一筛选相关共享工具及本项目登记工具；公开目录和历史任务读取不变。
- Verification: 旧案例不变；不同segment和输入影响计划；批准范围绑定；真实新图层和地图证据吻合；空输出正常显示。
- Result: 契约与生成类型已同步；前端角色、批准及线点面浏览器验证通过。本机四项1.0.1算法经真实试运行发布，完整工作流的五个真实计算任务及批准、报告预览下载通过；模型连接未恢复，模型判断仍单列为模拟验证。真实地图读取完整矢量，按需加载密集检查与矿物图层，改前矿物取检查输出、改后取获批处理输出。


## API-20261021-001 - 地质工作流预设与输入角色校验

- Status: BackendReady
- Owner: root 契约/预设；workflow_form 表单；cover_animation 后端角色校验。
- Endpoints: GET /api/compute/inputs/；GET /api/agent/research-demos/；POST /api/agent/workflows/；POST /api/agent/workflows/{workflowId}/cancel/。
- Change type: 扩展候选格式及当前项目活动预设；计划创建前验证地质输入。
- OpenAPI change: ComputeCandidate.fileFormat；AgentResearchDemoList.items[].preset（仅当前项目返回），含inputs和parameters；cancel可选replacePlanHash和400/409错误。
- Frontend reason: 预设按钮恢复实际活动资源，名称匹配可以重新选择，三个输入角色按真实字段和几何过滤；编辑输入后不能执行旧计划。
- Mock examples: 复用101-agent-research-demo与隔离数据库/浏览器样例，实际角色读取测试不以固定名称替代格式校验。
- Backend implementation notes: 当前项目预设依稳定code解析且继续校验可见性；其他项目不返回输入标识；地质图/范围需实际面几何、坐标系及各自必要字段，规则需结构化表字段，开始前报出具体角色错误；执行阶段保留完整文件与空间检查。
- Verification: 修改后预设恢复、名称匹配覆盖、歧义与缺资料反馈、候选分页、角色不互串、错误输入无任务副作用、计划变化重新生成、真实知识/算法依据。
- Result: 已实现；输入校验、知识引用及报告、预设发现测试通过，前端和真实模型/服务器验收分别记录。

## API-20261020-001 - 页面关闭后的登录生命周期

- Status: BackendReady
- Owner: portal_ui_cleanup，登录与认证前后端统一实现。
- Endpoints: POST /api/auth/browser-session/；POST /api/auth/login/、guest-login/、register/ 与 GET /api/auth/me/ 的页面登录生命周期。
- Change type: 增加页面租约；remember 保留为废弃输入且不再启用持久登录。
- OpenAPI change: BrowserSessionRequest/Response，start/resume/heartbeat/suspend/abandon动作。
- Frontend reason: 所有角色关闭最后平台页面后重开需登录，正常刷新及仍在线的多标签可续接。
- Mock examples: 使用真实Django Session、受控时钟与隔离浏览器验证，不写入业务数据。
- Backend implementation notes: 复用Django Session存储随机令牌摘要及各页面租约；页面退出挂起，20秒刷新续接，30秒心跳/120秒失联边界；下载和瓦片沿用Cookie并校验租约。
- Verification: 普通/超级用户、游客、刷新、多标签、浏览器会话恢复、Cookie重放、失联过期和匿名公开读取。
- Result: 本机真实login/start/suspend/resume、原始超级用户、游客、Cookie重放、失联、CSRF及既有认证权限回归54项通过；浏览器生命周期、API客户端及登录页33项通过，包含HTTP兼容随机数、刷新、多标签交接和浏览器恢复拒绝旧存储。契约已生成，统一API/类型/构建与候选发布由本轮总验收记录。

## API-20261016-002 - 普通智能体原任务交互与历史计算结果清理

- Status: ContractReady
- Owner: root 契约/智能体前端；generic_interaction_backend 任务恢复；historical_result_cleanup 删除服务/目录；ecology_knowledge_ingestion 审核资料接入。
- Endpoints: POST /api/agent/runs/{runId}/interaction/；GET /api/agent/runs/{runId}/；POST /api/catalog/resources/delete-preview/；POST /api/catalog/resources/delete/；GET /api/compute/tasks/{taskId}/。
- Change type: 新增同任务问题卡和删除影响预览，扩展等待状态与历史删除凭证。
- OpenAPI change: AgentInteraction/Question/Answer/Update；AgentRun.interaction/interactionHistory 与 waiting_input/waiting_review/waiting_compute；事件 interaction/continuation；interaction 成功响应按原任务当前状态区分 queued 返回202、其余返回200，正文均为 AgentRun；ResourceDeletePreviewRequest/Item/Response、historyConfirmationToken、ComputeOutput.importStatus=deleted，计算输入可含已删除资源凭据。
- Frontend reason: 普通对话中回答后续执行，刷新恢复并准确显示等待；清理历史计算结果前说明影响，保留具名历史。
- Mock examples: 由隔离数据库、浏览器问题卡、真实模型与真实算法链验证，不将固定对白视为模型验收。
- Backend implementation notes: 问题修订和提交键原子校验，等待释放执行资源；普通模型对话只有澄清权限；历史清理限计算结果，运行中任务、有效成果/地图及隐私保护继续生效，签名凭证绑定用户/项目/引用快照。
- Verification: 待回答恢复、单次提交与取消、参数影响真实计算、审核拒绝/批准；删除确认、活动保护、跨项目/隐私/快照变化和历史凭据；生态资料幂等入库及真实引用。
- Result: 本机后端交互、删除和生态导入定向测试通过；问题卡及页面回归进行中，真实模型与候选发布验收另行记录。

## API-20261016-001 - 智能体研究额度调整

- Status: BackendReady
- Owner: thinking_limits；root 协调目录统计与部署。
- Endpoints: GET/PUT /api/agent/admin/；GET /api/agent/bootstrap/；POST /api/agent/conversations/{conversationId}/runs/；POST /api/agent/workflows/。
- Change type: 放宽既有策略数值范围，保持字段与类型。
- OpenAPI change: AgentPolicy/AgentQuota 每日次数、工具步骤、详细资源数允许0表示不限；其余研究预算移除固定档位上界，实际模型窗口及安全校验保留；AgentBudgetPreset/Limit/Choice 同步范围。
- Frontend reason: 管理员可按研究需要调整额度，并取消次数、步骤与资源数量额度；显示模型未返回思考内容的真实状态。
- Mock examples: 以策略验证、真实HTTP模型替身及浏览器回归验证，响应结构未变。
- Backend implementation notes: 0直接短路数量限制；正数按原方式生效。保留权限、项目、隐私、批准写入、模型容量、并发和附件大小保护。
- Verification: 策略保存、0额度与正数收窄、真实窗口校验、深度流解析、类型生成及浏览器显示。
- Result: 后端策略、预算、协议与HTTP思考回归44项通过；浏览器思考显示2项通过；类型生成与类型检查通过，实际服务A/B验证确认JSON约束压制Qwen思考。发布验证另由回执记录。

## API-20261014-001 - 数据目录批量永久删除与人工审核反馈

- Status: BackendReady
- Owner: catalog_delete_backend 契约/删除服务；catalog_files_ui 目录；workflow_feedback 人工审核。
- Endpoints: POST /api/catalog/resources/delete/; POST /api/admin/data/resources/{id}/; POST /api/agent/workflows/{workflowId}/confirm/; POST /api/raster/render/async/; POST /api/catalog/export/async/; GET /api/raster/jobs/{job_id}/。
- Change type: 新增批量删除接口，扩展现有审核请求。
- OpenAPI change: ResourceBulkDeleteRequest/Response/Item；AgentWorkflowConfirmation 增加 decision 与 feedback；RasterJobInputReferences 保存运行中渲染/导出的精简输入引用。
- Frontend reason: 目录多选真实删除并逐项说明引用阻塞；审核用户可批准、拒绝并返回意见。
- Mock examples: 由后端临时存储集成测试与前端浏览器拦截样例验证，不新增第二份契约。
- Backend implementation notes: 单项目、删除功能权限及 owner_only 边界；保留任务/成果/工程/科研引用、共享存储及外部原始文件。正在渲染/导出的输入标识先持久化再提交，排队及处理中阻止删除，终态解除此临时保护。审核重新验证本人、原项目、当前计划哈希；拒绝只在 waiting_approval 停止后续，意见持久化并保留已有成果。
- Verification: 实际SQLite/GPKG/文件删除、部分成功、权限、跨项目、隐私、引用保护；审核通过/拒绝/意见保存与刷新；生成类型一致性。
- Result: 本机隔离存储删除、既有后台/导出及raster接口和持久化回归94项、16个参数子测试通过；API生成/lint/一致性及前端类型检查通过。真实删除仅在临时测试目录和测试数据库中进行，服务器验证由发布回执记录。

## API-20261012-001 - 真实地质材料案例与成果数据关联

- Status: ContractReady
- Owner: geology_platform_paths 契约与前端；root 编排、成果关联及验收。
- Endpoints: /api/agent/research-demos/; /api/agent/conversations/{conversationId}/runs/; /api/agent/workflows/; /api/catalog/results/; /api/catalog/results/{resultId}/。
- Change type: 新增地质时代纠偏场景枚举与可读成果数据关联，沿用既有接口。
- OpenAPI change: geology_age_correction；sampleNature 增加 real_map_with_demonstration_errors；成果创建及publish可选resourceIds，响应relatedResources。
- Mock examples: mock/prism/examples/101-agent-research-demo.json；成果关联由浏览器与后端权限测试验证。
- Frontend reason: 保留原两个模拟入口，新增真实图件副本上的少量时代录入纠偏；成果详情可打开对应地图或数据表。
- Backend implementation notes: 三阶段检查、受约束编辑、复查；论文及辞书依据保留适用范围；精修和设错清单独立验收。成果关联限同项目可读资源，撤权及owner_only不可见项不序列化，省略更新字段保留原关联。
- Verification: 三入口导航、手选资料、算法参数、公开判断标题、地图前后对比、成果关联及权限过滤；类型生成与必要浏览器检查。
- Result: 本轮开发；真实算法和服务器验证由交付回执记录。

## API-20261011-001 - 自然语言科研案例与在线澄清

- Status: ContractReady
- Owner: chat_demo_frontend 契约与界面；chat_demo_backend 模型解析与持久关联；root 授权案例目录及发布。
- Endpoints: GET /api/agent/research-demos/; POST /api/agent/conversations/{conversationId}/runs/; POST /api/agent/runs/{runId}/research-intent/; AgentRun。
- Change type: 新增授权案例目录与持久科研意图接口。
- OpenAPI change: 可选 demoScenario 与 researchIntent；答案返回202后续模型解析运行，审核/取消返回200；以 originRunId、revision 和 workflowId 保存真实关联。知识 auto 按本轮主题及已授权科研会话上下文筛选。
- Frontend reason: 成果展示一键进入独立智能体会话，必要时在线回答问题，自动展示判断、计算、报告和地图，刷新恢复已有任务。
- Mock examples: mock/prism/examples/101-agent-research-demo.json。
- Backend implementation notes: 仅本人原项目；每次重新授权；相同修订与答案幂等；用户变更预设由真实模型解析；几何审核仍需明确确认。auto 续接同用户、项目、会话的已授权科研工作流及实际知识依据，manual/none 与手选数据、算法继续限定调用范围。
- Verification: 项目授权、答案及冲突、重复提交、旧会话隔离、刷新不重复启动、在线澄清、真实工作流成果展示与窄屏。
- Result: 本轮开发，服务器是否生效以冻结验收回执为准。

## API-20261010-002 - 计算结果目录分类

- Status: BackendReady
- Owner: Root契约；result_classification_backend后端；catalog_ui_paths及unified_compute_forms前端。
- Endpoints: /api/data-schema/summary/; /api/catalog/resources/; /api/admin/data/resources/; /api/compute/outputs/{outputId}/import/。
- Change type: 既有目录节点与入库归类语义，HTTP字段形状保持。
- OpenAPI change: 三类目录、taxonomyVersion=2026.10、compute_results不可用于普通上传，已入库结果路径包含计算结果。
- Mock examples: mock/prism/examples/45-domain-schema.json。
- Frontend reason: 区分上传数据与已入库成果，同时保持地图能力和参数表单一致。
- Backend implementation notes: 内部结果标记由入库维护；历史根据真实ComputeImport关联并核对项目回填，保留权限、状态和原始文件。
- Verification: 五类输出入库、历史保留、跨项目及隐私、普通上传拒绝结果类别、两入口参数控件和窄屏。
- Result: 待候选与正式验收。

## API-20261010-001 - 知识领域与持久工具选择

- Status: BackendReady
- Owner: knowledge_backend（后端及明确授权契约）；knowledge_frontend（界面）；root（来源种子与发布）。
- Endpoints: /api/knowledge/entries/; /api/knowledge/documents/; /api/knowledge/documents/{documentId}/; /api/knowledge/documents/search/; /api/knowledge/wiki/; /api/agent/bootstrap/; /api/agent/conversations/{conversationId}/runs/。
- Change type: 领域字段与过滤；每轮工具选择字段；资料分类接口。
- OpenAPI change: KnowledgeDomain、KnowledgeDomainOption、AgentKnowledgeSelection、AgentAlgorithmOption与关联请求/响应；生成类型已同步。
- Mock examples: mock/prism/examples/96-agent.json; 98-knowledge-workflow.json; 99-knowledge-library.json; 100-agent-compute-intent.json。
- Frontend reason: 按四个主题查知识，显式选择知识、算法和数据，刷新会话后恢复选择。
- Backend implementation notes: 领域独立于项目权限；读取/搜索/Wiki/计算卡/执行服务端限定；none排除旧知识上下文；旧正文和来源保留。
- Verification: 知识与智能体全部相关188项通过；新增边界与多版本选择复验由root记录；契约lint、生成一致性、Prism与迁移检查通过。
- Result: 后端实现就绪，正式发布以本轮冻结候选及服务器回执为准。

## API-20261004-001 - 文档检索、自动Wiki与计算质量门控

- Status: Verified
- Owner: Root契约/前端；WeKnora子任务后端；几何子任务计算执行与门控。
- Endpoints: /api/knowledge/documents/; /api/knowledge/documents/{documentId}/retry/; /api/knowledge/documents/search/; /api/knowledge/wiki/; ComputeManifest。
- Change: 增加文档上传、状态、混合检索、自动Wiki及来源关系；manifest新增qualityReport声明。
- Frontend reason: 用户可直接积累资料、查原文、读自动Wiki；需要复核的计算结果暂停自动入库。
- Mock examples: mock/prism/examples/99-knowledge-library.json。
- Backend notes: 主平台鉴权，项目/本人空间分开索引与合成，原始文档保留；报告校验与入库时双重检查。
- Verification: 本地知识后端41项、智能体集成69项通过；开发候选的真实资料检索、Wiki、前端浏览器和几何计算已验证。正式发布另以冻结提交的候选与生产回执为准。

This document is the frontend-to-backend handoff queue for API contract changes.

Frontend owns `docs/openapi.yaml` and `mock/prism/examples/*.json`. Whenever frontend changes an endpoint, response field, request body, status code, permission behavior, or mock example that requires backend implementation, add or update one API change entry here. Backend uses these entries to update Django behavior and tests.

## Status Definitions

- `Proposed`: Frontend has identified a requirement, but the contract or mock example may still be incomplete.
- `ContractReady`: `docs/openapi.yaml`, generated API types, and mock examples are ready for backend implementation.
- `Implementing`: Backend is implementing the contract.
- `BackendReady`: Backend implementation and backend tests are complete.
- `Verified`: Frontend has verified the real backend against the contract.
- `Blocked`: Contract, implementation, data, or permission behavior needs a decision before continuing.
- `Superseded`: Replaced by a later API change request.

## API Change Status Matrix

### API-20260924-002 — 用户思考强度

Status: BackendReady。本任务依次完成契约、后端、前端三个职责：bootstrap 增加 `defaultReasoningEffort`，运行提交增加可选 `reasoningEffort`；仅深度模式允许 `low/medium/xhigh`，优先于后台和预算默认值。数据库迁移 `0010_user_reasoning_effort`；worker 上下文计数和生成使用同一强度。HTTP 模型捕获、接口校验与两种模式浏览器交互测试通过。真实远端模型尚未联调。

| ID | Status | Endpoint | Change Type | OpenAPI | Mock | Backend | Tests | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| API-20261202-001 | BackendReady | 计算输入目录 | 单条候选失败提示 | 可选 unavailableReason | 同页可用和不可用资源 | 保留分页和精确查询校验 | 候选、复制与预检 | 计算选择器 |
| API-20261130-002 | BackendReady | Hermes 会话及运行 | 进展同步 | 会话模式及调用编号 | 转发调用与历史回放 | 原生调用及幂等恢复 | 运行与结果回归 | 新版智能体 |
| API-20261129-001 | BackendReady | 工程创建与覆盖 | 快照资源引用 | 创建 403、图层组字段语义 | 复用原有快照对象 | 统一快照规范化与依赖校验 | 工程、分享、专题图、Agent 回归 | 支持旧快照 |
| API-20261130-001 | BackendReady | 冰川监测编目 | 分区总览与视窗读取 | 编目与轮廓 | 真实 RGI 数据验收 | 按项目与资源鉴权 | 分区、筛选、跨日界线 | 大屏全球编目 |
| API-20261125-001 | BackendReady | 新版智能体对话进展与推理档位 |
| API-20261124-003 | BackendReady | 科研业务流资料目录用途 |
| API-20261124-002 | BackendReady | 系统数据查询 | 可选资料类型 | 冰川影像筛选 | 复用目录分页 | 当前项目数据发现 | 目录与启动回归 | 共用资料选择器 |
| API-20261124-001 | BackendReady | 计算中心算子及预检 | 栅格合同 | 波段顺序与全景流式读取 | 算子自检 | 复用现有权限和快照 | 输入与大屏回归 | 玛纳斯冰川解译 |
| API-20261123-002 | BackendReady | 冰川登记期与变化指标 |
| API-20261123-001 | BackendReady | v2 通用业务流简版定义 |
| API-20261122-002 | BackendReady | Hermes 会话的公开网页检索 |
| API-20261122-001 | BackendReady | Hermes 网页会话、工具发现与 SSE |
| API-20261121-002 | BackendReady | 业务流科研目的校验与节点图编辑 |
| API-20261121-001 | BackendReady | 业务流选数来源筛选与登记数据查询优化 |
| API-20261120-001 | BackendReady | 逻辑推理统一待核查疑点与保留原状复核 |
| API-20261119-001 | BackendReady | 科研用户维护业务流与算子登记 |
| API-20261118-001 | BackendReady | 主 Agent 监测执行与成果正式登记 |
| API-20261117-004 | Verified | agent/operations | 新增真实确认与操作面板 | AgentOperation系列 | 183 | 已实现 | 并发、版本、权限及CSRF | 不注册模型确认能力 |
| API-20261117-003 | Verified | 工程/导出/科研任务控制 | 新增10项工具与取消 | AgentTool系列、ExportCancellation | 182 | 已实现 | 幂等、撤权、取消及续接 | 复用原业务与队列 |
| API-20261117-002 | Verified | agent/runs/tool-calls | 新增审计及可选错误字段 | AgentToolCallList、ErrorResponse | 180、181 | 已实现 | 执行合同及隔离 | 新增表，不保存原始参数 |
| API-20261117-001 | Verified | agent/capabilities | 新增只读能力发现 | AgentCapabilityCatalog及工具schema | 180 | 已实现 | 参数漂移及授权回归 | 目录不授予执行权 |
| API-20261116-003 | BackendReady | business-flow start/decide | 400准入及恢复语义 | BusinessFlowStart | 145 | 已实现 | 回归与真实候选验收 | 确认固定参数，不重复消耗调用 |
| API-20261116-002 | BackendReady | raster/render/async | additive请求字段 | RasterRenderAsyncRequest | 40 | 已实现 | 定点及正式工程验收 | 服务端保存样式恢复、ACL及缓存缺失 |
| API-20261116-001 | BackendReady | catalog成果/版本与文件 | additive字段及缺失404 | MapCompositionVersion、ResultArtifact | 50、55 | 已实现 | 后端及浏览器回归通过 | 文件状态、后台生成与原件缺失边界 |
| API-20261115-003 | BackendReady | 原始时间及栅格输入合同 | 默认全域与原图时间浏览 | Updated | 172-monitoring-workspace.json | Implemented | 正式站验证通过 | 当前期与趋势区间分离 |
| API-20261115-002 | BackendReady | 资料用途/时相/监测输入目录 | 动态监测、原图预览与时间轴 | Updated | 元信息及真实时序 | Implemented | 项目、来源、掩膜、时相与查询界限 | 工作区接入中 |
| API-20261115-001 | BackendReady | /api/ecology/wildfire/catalog/; 监测与业务流 | 原生时空观测、真实目录与独立野火大屏 | Updated | 遥感示例及真实观测 | Implemented | 时段、掩膜、单位、受控输入与来源 | 历史观测与模型结果独立 |
| API-20261114-005 | BackendReady | /api/ecology/monitoring/; 计算与业务流 | 互花米草输入依据、配套成果与RF任务 | Updated | 171-remote-monitoring.json及真实候选 | Implemented | 窗口冻结、科学统计、权限、来源与浏览器 | 现有环境与三季节组合 |
| API-20261114-004 | BackendReady | /api/business-flows/runs/{workflowId}/ | 完整成果引用与批量展示 | Updated | 原业务流示例及隔离用例 | Implemented | 引用、权限与按需读取 | 复用计算中心 |
| API-20261114-003 | BackendReady | /api/ecology/monitoring/ | 成果来源、批次与标准资料选择 | Updated | 171-remote-monitoring.json | Implemented | 权限、批量读取与公共组件 | 本人记录边界 |
| API-20261114-002 | BackendReady | /api/ecology/monitoring/; 业务流 | 地表覆盖产品、合同与大屏任务 | Updated | 171-remote-monitoring.json | Implemented | 科学分类、来源覆盖、入库恢复与浏览器 | 项目隔离、同一会话 |
| API-20261114-001 | BackendReady | 业务流目录、详情、准备、启动与运行 | 项目隔离与公开定义共享 | Updated | 沿用业务流示例 | Implemented | 项目隔离、共享执行、撤权及浏览器 | 定义共享，任务与数据归当前项目 |
| API-20261113-004 | BackendReady | /api/ecology/monitoring/；项目功能 | 遥感产品与场景 | Updated | 171-remote-monitoring.json | Implemented | 权限、来源、科学时间、批量读取及浏览器 | 空状态不生成模拟结果 |
| API-20261113-003 | BackendReady | Business flow recovery | 执行错误定位与人工续接 | Updated | 隔离恢复用例 | Implemented | 原会话、检查点与撤权回归 | 保留成果和原权限边界 |
| API-20261112-002 | BackendReady | Business flow skill and main agent | 任务级主执行循环与有界技能 | Updated | 146节点记录 | Implemented | 版本、会话、台账、调整与恢复 | 不扩大上下文或审批权限 |
| API-20261112-001 | BackendReady | Business flow node trace | 节点思考、实际响应和工具行动按需读取 | Updated | 146节点记录 | Implemented | 权限隔离、分页、节点切换及显示 | 不执行计算或科研批准 |
| API-20261111-004 | BackendReady | Business flow start | 思考设置与专业节点工具执行 | Updated | 现有示例 | Implemented | 三档请求及真实七节点对照 | 科学配方与批准保持有效 |
| API-20261111-003 | BackendReady | project deletion-preview / DELETE | 项目删除与通用资料保留 | 已更新 | 147-project-deletion | 已实现 | 定点权限、事务、引用、存储及浏览器 | 新增可空审计列，公开项目保护 |
| API-20261111-002 | BackendReady | conversation deletion-preview / DELETE | 可选任务数据清理 | 已更新 | 146-conversation-cleanup | 已实现 | 专项及门禁 | 默认保留、归属及引用保护、实际计数 |
| API-20261111-001 | BackendReady | Business flow define/start/run/decisions | 节点合同与失败恢复 | Updated | 145-business-flow-node-recovery.json | Implemented | 工具、五场景、控制、预算与旧流程回归 | 不重置额度、不替代人工批准 |
| API-20261110-010 | BackendReady | 项目清单与项目功能设置 | 通用项目灰度及监测配置 | Updated | 90-platform-upgrade.json、91-project-features.json | Implemented | 后端、迁移、前端与契约回归 | 全局开启不复制内容或授予权限 |
| API-20261110-011 | BackendReady | 计算版本/预检/任务 | 语义清单与结构化诊断 | Updated | 92-compute-operator-protocol.json | Implemented | 计算、自检、一致性、权限与契约回归 | 第1版继续有效；不自动替换已发布版本 |
| API-20261110-009 | BackendReady | Results, compositions and content media | 卡片预生成小图 | Updated | 90-platform-upgrade.json、50-map-compositions.json、55-results.json | Implemented | 写入、只读、ACL、回填与防回退 | 详情与下载保持原图 |
| API-20261110-007 | BackendReady | Agent run reads and SSE | Real workflow model deltas and bounded snapshots | Updated | 106-agent-generic-chat.json | Implemented | Stream, session, graph and budget regressions | No task replay or approval change |
| API-20261110-008 | BackendReady | Business flow run and decide | 上下文整理与可恢复等待 | Updated | 144-business-flow-context.json | Implemented | 桩模型、分词、链式引用与恢复回归 | 不替代科研人工批准 |
| API-20261109-001 | BackendReady | Existing resource reads/query | Concurrent reuse and cache admission | Updated | Existing fixtures | Shared locks and read coordinator | Efficiency contracts | ACL and scientific digests preserved |
| API-20261109-002 | BackendReady | Agent run SSE and bootstrap | Resumable read stream and answer deltas | Updated | Controlled byte streams | Bounded WSGI slots and live authorization | Stream and efficiency regressions | Local regressions passed; deployment receipt records live acceptance |
| API-20261109-003 | BackendReady | Business flow catalog and runs | Immutable versions and configurable review | Updated | Built-in declarations and regression fixtures | Shared workflow runtime and independent review | Catalog, access and execution regressions | Catalog checks passed; unified acceptance pending |
| API-20261108-004 | BackendReady | Resource query/profile/tiles and workspace | Stable map restore and structured display warnings | Updated | Scoped fixtures | Implemented | Scoped regression and actual browser | Original data and ACL preserved |
| API-20261108-003 | BackendReady | Resource profile / workspace / output map preview | Shared color policy and live bindings | Updated | Existing fixtures | Single source implemented | Canonical table edit regression | Read-only display projection |
| API-20261108-002 | BackendReady | AgentRun / AgentPolicy | Personal map actions | Updated | Real GIS fixtures | Implemented | Scoped worker and browser checks | Original data read-only |
| API-20261108-001 | BackendReady | /api/auth/browser-session/ | Recover live pages and join online sessions without global logout | Updated | Real Session and controlled clock | Implemented | Backend and browser regression | Existing Cookie, CSRF, account and project authorization |
| API-20261107-003 | BackendReady | Pipeline display LOD and gzip |
| API-20261107-002 | BackendReady | Workflow cancel and research inputSummary | Immediate stop and actual role reasons | Updated | Existing 105/106 optional compatible fixtures | Owner/project and bound task stop; model role audit | Targeted tests; real candidate separately | Current data and prior report versions preserved |
| API-20261107-001 | BackendReady | /api/agent/workflows/{workflowId}/retained-review/; workflow inspection/confirm | Explicit held-object review with fixed automatic scope | Updated | 105-agent-workflow-card.json | Implemented with owner/project and frozen evidence checks | Focused backend/browser checks; candidate separate | Previous reports preserved; budgets and permissions retained |
| API-20261106-005 | BackendReady | /api/agent/workflows/{workflowId}/confirm/ | Optional explicit start with input confirmation | Updated | 107-agent-input-start.json | Bound input authorization implemented | Targeted backend and browser regression | Modification and exceptional-case approval retained |
| API-20261106-004 | BackendReady | /api/catalog/resources/; /search/; /layers/; /compute/inputs/; shared admin catalog and counts | Hide explicitly marked internal packets from ordinary catalogs | Updated | Existing catalog examples; scoped source/code fixtures | Shared constants and catalog filters implemented | 78 focused cases including 26 new boundary cases; API checks passed | Bound ID access retained; agent provenance remains stricter |
| API-20261106-003 | BackendReady | /api/agent/resources/; /bootstrap/; /workflow-uploads/references/; existing tools and workflow material access | Ordinary discovery separated from real task-bound materials | Updated | Existing agent examples; scoped data-boundary fixtures | Backend focused and frontend 6 browser cases passed | TypeScript and API checks passed; real-model/server acceptance separate | Current project ACL, provenance, owner and real task bindings |
| API-20261106-002 | BackendReady | /api/agent/runs/{runId}/; /conversations/{conversationId}/; /workflows/{workflowId}/ | Real final-answer preview and persisted lightweight model activity | Updated | 105-agent-workflow-card; 106-agent-generic-chat | Implemented | Scoped browser, typechecks and API checks | Existing owner, project and workflow authorization |
| API-20261106-001 | BackendReady | /api/agent/bootstrap/; /conversations/{conversationId}/runs/; /workflows/; /workflow-uploads/recognize/ | Explicit deep default and verified run policy inheritance | Updated | Existing agent fixtures; scoped HTTP model captures | Implemented | Focused frontend and backend regression; API checks | Existing project, owner, model and budget authorization |
| API-20261105-014 | BackendReady | /api/agent/workflows/{workflowId}/; /confirm/ | Raster groups, compact approval and element pages | Updated | 105-agent-workflow-card.json | Implemented | Focused regression; browser cases prepared | Existing owner/project/resource authorization |
| API-20261105-013 | BackendReady | /api/agent/workflows/{workflow_id}/ | Model attempt audit response | Updated | Backend fixtures | Implemented | Focused backend tests; browser cases prepared | Existing workflow authorization |
| API-20261105-011 | BackendReady | /api/catalog/resources/{id}/query/ | Shared-boundary grid quantization without simplification | Updated | 30-catalog-vector.json; backend geometry fixtures | Implemented | Focused unit tests; browser cases prepared | Storage, permissions and precise queries unchanged |
| API-20261105-012 | BackendReady | /api/catalog/resources/{id}/profile/ | All-category model color advice and class provenance | Updated | 30-catalog-vector.json | Implemented | Focused color and shared-style tests | No permission or data-path change |
| API-20261104-008 | BackendReady | /api/agent/workflows/{workflowId}/; /api/catalog/resources/{id}/query/ | groupId and displayGeometry | Updated | 105-agent-workflow-card.json; 30-catalog-vector.json | Implemented | Focused regression | Per-object approval, immutable source geometry, original permissions |
| API-20261105-009 | BackendReady | /api/agent/workflows/active/; confirm/; resume/ | Compute slots and parked summaries | Updated | 104-agent-upload-bundle.json | Implemented | Focused regression | Parked tasks coexist; explicit conflict retains checkpoint |
| API-20261105-010 | BackendReady | /api/agent/workflows/{workflowId}/; confirm/ | Frozen candidates for explicit user adjudication | Updated | 105-agent-workflow-card.json | Implemented | Focused regression | Rule status preserved; model cannot adjudicate |
| API-20261104-007 | BackendReady | /api/agent/workflow-uploads/references/; /api/agent/logic-configuration/; /api/agent/conversations/{conversationId}/runs/; /api/agent/runs/{runId}/research-intent/ | Paginated catalog and user/project-owned confirmed configuration | Updated | 104-agent-upload-bundle.json; 107-agent-logic-configuration.json | Implemented | Backend 104 and unit 554 passed; browser sandbox-blocked | Reauthorize references; never reuse plan or disposition approval |
| API-20261104-006 | BackendReady | /api/agent/workflow-uploads/references/ | Catalog references in upload batches | Updated | 104-agent-upload-bundle.json | Implemented | Historical focused regression | Resource privacy unchanged |
| API-20261104-005 | BackendReady | /api/agent/conversations/{conversationId}/runs/; /api/agent/runs/{runId}/research-intent/ | Generic geology in current chat | Updated | 106-agent-generic-chat.json | Implemented | Historical focused regression | Explicit confirmation required |
| API-20261104-004 | BackendReady | /api/agent/workflows/{workflowId}/; /api/compute/outputs/{outputId}/preview/ | Card projection and map preview | Updated | 105-agent-workflow-card.json | Implemented | Historical focused regression | Owner and project isolation unchanged |
| API-20261104-003 | BackendReady | /api/agent/conversations/{conversationId}/runs/; /api/agent/runs/{runId}/research-intent/ | uploadBatchId and explicit generic answers | Updated | 106-agent-generic-chat.json | Implemented | Backend confirmation and isolation passed, unit 550; browser sandbox-blocked | Existing workflow approval and project/owner checks preserved |
| API-20261104-002 | BackendReady | /api/agent/workflows/{workflowId}/; /api/compute/outputs/{outputId}/preview/; /api/catalog/resources/{id}/profile/ | card view, vector map view, defaultVisualization | Updated | 105-agent-workflow-card.json; 30-catalog-vector.json | Implemented | Backend 122, unit 550; browser sandbox-blocked | Full view unchanged; project and owner checks preserved |
| API-20261104-001 | BackendReady | /api/agent/workflow-uploads/batch/; /recognize/; /api/agent/workflows/active/ | batch uploads, role suggestions, active task summary | Updated | 104-agent-upload-bundle.json | Implemented | Backend 81, unit 542, types and contract passed; browser sandbox-blocked | Existing responses unchanged; target-project authorization preserved |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| API-20261104-002 | BackendReady | POST /api/users/ 及单用户更新 | 新增输入及条件校验 | Updated | Existing fixtures | Implemented | Focused passed | 超管无邮箱创建、分配项目与改登录名 |
| API-20261104-001 | BackendReady | 工程、工程管理、搜索和分享 | 权限行为收紧 | Updated | Existing fixtures | Implemented | Focused passed | 默认私有，接受后只读，普通管理员不绕过 |
| API-20261103-002 | BackendReady | /api/projects/; /api/projects/assignments/{userId}/; /api/agent/workflows/; /api/agent/research-demos/ | per-user public scope and lightweight workflow history | Updated | Scoped backend and browser fixtures | Implemented | Project/sharing 72; project UI 6 passed | Default true, live authorization, authorized fallback and summary pagination; server acceptance separate |
| API-20261103-003 | BackendReady | /api/agent/workflow-uploads/; /api/agent/workflow-uploads/{uploadId}/; /api/agent/workflows/; /api/agent/workflows/{workflowId}/confirm/ | task uploads, geology_generic and field-mapping confirmation | Updated | 103-agent-generic-workflow.json | Implemented | Generic 9 backend, 2 browser; local mock end-to-end succeeded | Uploads owner_only and bound once; mapping proposed by model and confirmed by user |
| API-20261103-004 | BackendReady | /api/catalog/results/{resultId}/file/; /api/catalog/map-compositions/{compositionId}/versions/{versionNumber}/file/ | thumbnail variant and thumbnailUrl for result cards | Updated | Backend tests | Implemented | Thumbnail tests | WebP ≤640px cached under app cache; PDF keeps placeholder |
| API-20261103-001 | BackendReady | /api/sharing/check/; /api/sharing/invitations/; invitations/{id}/respond/; read/; open/ | exact username invitation and single-object read-only access | Updated | Sharing browser and backend fixtures | Passed | Backend 62; sharing browser 15; response unit 13 passed | Permission checks, accept/decline, notification and single-output isolation verified; release acceptance tracked separately |
| API-20261102-001 | BackendReady | /api/agent/conversations/{conversationId}/runs/; /api/agent/runs/{runId}/interaction/ | account admission and conflict semantics | Updated | Existing run/error fixtures | Passed | Focused passed | Three ordinary tasks; permission and transient failure states separated |
| API-20261025-001 | ContractReady | /api/agent/workflows/{workflowId}/validation/; validation/files/*; workflow map fields | isolated read-only evaluation and before-layer references | Updated | 102-agent-validation | Pending | Pending | Implementation in progress |
| API-20261023-001 | BackendReady | /api/agent/research-demos/; /api/agent/workflows/; /confirm/; /api/compute/algorithms/ | multi-element scenario, trial rule bindings, measured suggestions, real map outputs and project tools | Updated | Integration/browser fixtures | Passed | Focused browser, unit and real local workflow passed | Real algorithms and maps verified; model decisions use mock, recorded separately |
| API-20261021-001 | BackendReady | /api/compute/inputs/; /api/agent/research-demos/; /api/agent/workflows/; /cancel/ | current-project preset, actual input-role checks and conditional replacement | Updated | Integration/browser fixtures | Implemented | Focused verification | Preserve permissions; metadata before plan and complete runtime validation |
| API-20261020-001 | BackendReady | /api/auth/browser-session/; login/; guest-login/; register/; me/ | browser page leases and session lifecycle | Updated | HTTP/browser fixtures | Passed | 54 backend; 33 browser passed | 20-second refresh; 120-second lost-contact expiry; release acceptance separate |
| API-20261016-002 | ContractReady | /api/agent/runs/{runId}/interaction/; /api/catalog/resources/delete-preview/; resources/delete/ | persisted questions; confirmed history cleanup | Updated | HTTP/browser fixtures | Focused passed | In progress | Real model, compute and release acceptance recorded separately |
| API-20261016-001 | BackendReady | /api/agent/admin/; bootstrap/; conversations/{id}/runs/; workflows/ | configurable research quotas and manual selection | Updated | HTTP/browser fixtures | Passed | Focused passed | Actual model window and safety guards retained; deployment separate |
| API-20261014-003 | BackendReady | /api/agent/workflows/; /api/agent/workflows/{workflowId}/confirm/ | knowledge query; selected modification approval | Updated | Browser/integration fixtures | Passed | Focused passed | Persistent proposals and exact approved scope; real-model release validation separate |
| API-20261014-001 | BackendReady | /api/catalog/resources/delete/; /api/agent/workflows/{workflowId}/confirm/ | guarded bulk deletion; approve/reject feedback | Updated | HTTP/browser fixtures | Passed | Focused passed | Isolated real storage tests; no live business deletion |
| API-20261012-002 | BackendReady | /api/agent/workflows/{workflowId}/pause/; resume/; report/* | persistent MD reports and resumable pause | Updated | HTTP/browser fixtures | Passed | Focused passed | Real files and safe checkpoints; publication pending |
| API-20261012-001 | ContractReady | /api/agent/research-demos/; /api/catalog/results/ | real-map age correction; authorized result links | Updated | Updated | In progress | Pending | Original synthetic cases preserved; injected errors clearly labelled |
| API-20261011-001 | ContractReady | /api/agent/research-demos/; /api/agent/runs/{runId}/research-intent/; AgentRun | natural language demo and online clarification | Updated | Updated | In progress | Frontend focused passed | Real backend and candidate validation pending |
| API-20261010-003 | BackendReady | /api/agent/workflows/; /api/agent/workflows/{workflowId}/confirm/ | evidence decisions; multi-stage scenarios; observational updates | Updated | HTTP/browser fixtures | Passed | Focused passed | Local real compute; mock decisions separately labelled; remote deployment separate |
| API-20261010-002 | BackendReady | /api/data-schema/summary/; /api/catalog/resources/; /api/admin/data/resources/; /api/compute/outputs/{outputId}/import/ | compute result classification | Updated | Updated | Passed | Focused passed | Exact historical import links; candidate publication pending |
| API-20261010-001 | BackendReady | /api/knowledge/*; /api/agent/bootstrap/; /api/agent/conversations/{id}/runs/ | domain filters; persistent tool selection | Updated | Updated | Passed | Focused passed | Server-enforced selectors; candidate publication pending |
| API-20261009-001 | BackendReady | /api/agent/runs/{runId}/compute-intent/; /api/compute/outputs/{outputId}/map-preview/ | persistent plan; authorized preview | Updated | Added | In progress | Pending | Real execution and user-controlled import |
| API-20261004-001 | Verified | /api/knowledge/documents/; /api/knowledge/wiki/; ComputeManifest | document retrieval; automatic Wiki; quality gate | Updated | Added | Passed | Passed | Real development candidate; project and owner scopes isolated |
| API-20260924-001 | Verified | /api/agent/admin/; /api/agent/bootstrap/; /api/agent/conversations/{id}/runs/ | role ceilings; task budgets; usage | Updated | HTTP model fixtures | Passed | Passed | Local browser; backend request capture; v0.1.15 |
| API-20260922-001 | Verified | /api/agent/*; /api/compute/algorithms/ | generation controls; stable order | Updated | HTTP model fixtures | Passed | Passed | v0.1.13 server receipt; actual token accounting and two published algorithms |
| API-20260920-002 | Verified | `DELETE /api/compute/algorithms/{algorithmId}/` | management operation | Updated | Updated | Implemented | Passed | Deletes registrations without task history and protects algorithms referenced by task history |
| API-20260919-001 | Verified | /api/compute/* | generic algorithm registry and durable compute | Updated | Added | Passed | Passed | 应用/worker/真实Linux容器/浏览器端到端验收通过 |
| API-20260918-006 | Verified | 工程、内容附件、底图代理 | concurrency; pagination; staged assets; basemap | Updated | Updated | Implemented | Passed | A01–A14 整改，详见 2026-09-18-a-items-acceptance.md |
| API-20260918-005 | Verified | 制图底图瓦片 | purpose/export + 503 | Updated | Updated | Implemented | Passed | 禁止制图静默使用简化背景 |
| API-20260918-004 | Verified | 项目上下文、公共内容 | single project; public news | Updated | Updated | Implemented | Passed | 公开标签与平台团队动态 |
| API-20260918-003 | Verified | 表格/矢量/栅格/成果上传 | required project header | Updated | Updated | Implemented | Passed | 上传页面独立选择所属项目，服务端强制授权 |
| API-20260618-001 | Superseded | Non-geographic analytics workspace | endpoint design paused | Superseded | Demo only | N/A | N/A | Replaced by finalized real-data contract API-20260730-003 |
| API-20260623-001 | Verified | `POST /api/raster/import/`, bootstrap/settings limits | validation/config behavior | Updated | N/A | Implemented | Passed | Raster uploads now enforce configured size and configured pixel side limits |
| API-20260623-002 | Verified | `POST /api/raster/import/` | documentation clarification | Updated | N/A | Implemented | Passed | Raster upload storage names are unique identifiers without original filenames |
| API-20260628-001 | Verified | `GET /api/data-schema/summary/`, `GET /api/germplasm/accessions/` | new endpoint | Updated | Added | Implemented | Passed | Adds 甲方数据分类数据库架子 and seed query surface |
| API-20260629-001 | BackendReady | `GET /api/catalog/resources/`, `POST /api/catalog/import/commit/` | field/query addition | Updated | Added | Implemented | Focused passed | Adds DataResource.domainType so workspace navigation can filter by confirmed geo/non-geo data types |
| API-20260630-001 | Verified | `GET/POST /api/groups/`, `POST /api/groups/{groupId}/` | permission behavior | Updated | Updated | Implemented | Focused passed | Adds platform/research built-in roles, narrows normal-user defaults, and documents protected-role behavior |
| API-20260701-001 | ContractReady | `GET /api/layers/`, admin data-resource visualization payloads | response/request schema clarification | Updated | Added | Pending | Pending | Documents vector unique-value symbolization, alias merge classes, and germplasm DNA sex default template without adding new endpoints |
| API-20260701-002 | BackendReady | `GET /api/map/thumbnail-tiles/{z}/{x}/{y}.png` | new endpoint | Updated | N/A | Implemented | Focused passed | Adds same-origin thumbnail tile proxy/cache so new client machines do not depend on direct third-party tile access |
| API-20260703-001 | Verified | `GET/POST /api/admin/backups/*` | new endpoint | Updated | Added | Implemented | Focused passed | Adds superadmin-only local/cloud data backup configuration, task execution, history, and target test APIs |
| API-20260703-002 | Verified | `POST /api/catalog/resources/{id}/query/` | response fields | Updated | Updated | Implemented | Focused passed | Adds spatial-query-workbench summary fields for truncation, returned bounds, and backend elapsed time |
| API-20260703-003 | Verified | `GET /api/layers/`, admin data-resource visualization payloads | schema clarification | Updated | Added | N/A | Passed | Adds vector graduated numeric symbolization under existing symbolization renderer without new endpoints |
| API-20260704-001 | Verified | `GET /api/data-schema/summary/`, `GET /api/catalog/resources/`, `POST /api/catalog/import/commit/` | enum addition | Updated | Updated | Implemented | Focused passed | Adds `other` business data type across schema summary, resource filtering, and import commit |
| API-20260704-002 | Verified | `POST /api/catalog/export/`, `POST /api/catalog/export/async/`, export download | archive content behavior | Updated | N/A | Implemented | Focused passed | Adds per-vector `*-attributes.csv` files to export ZIP packages |
| API-20260710-001 | Verified | `GET /api/layers/`, admin data-resource visualization payloads | schema clarification | Updated | Updated | N/A | Passed | Adds manual graduated numeric classes under existing vector symbolization renderer |
| API-20260710-002 | Verified | `GET /api/admin/dashboard/` | response fields | Updated | Updated | Implemented | Focused passed | Adds permission-scoped data overview spatial summary for coverage map, heatmap, and coverage ranking |
| API-20260710-003 | Verified | `GET /api/catalog/resources/{id}/visualization-summary/` | response fields | Updated | Updated | Implemented | Focused passed | Adds recommended symbolization templates for five coordinate-bearing business table types |
| API-20260713-001 | Verified | `POST /api/catalog/vector-import/*`, schema summary and resource domain enum | new endpoints / enum addition | Updated | Added | Implemented | Focused passed | Adds vector source-file preview, validation, GeoPackage import, metadata registration, and the vector business domain type |
| API-20260713-002 | Verified | `POST /api/raster/import/preview/`, raster import/jobs/tiles | new endpoint / multipart and response fields | Updated | Added | Implemented | Passed | Adds GDAL-backed raster packages, DAT+HDR, persistent jobs/styles, configurable bands and stable tile caching |
| API-20260714-001 | Verified | `GET /api/admin/dashboard/` | statistics behavior clarification | Updated | Updated | Implemented | Focused passed | Separates authenticated activity from successful login events and fixes cross-midnight session undercounting |
| API-20260714-002 | Verified | `GET /api/catalog/resources/` | query parameter / response field | Updated | Updated | Implemented | Focused passed | Adds explicit spatial/non-spatial resource classification so map and non-geo workspaces receive isolated lists |
| API-20260713-003 | Verified | `GET /api/admin/data/resources/` | response field / grouping semantics | Updated | Updated | Implemented | Focused passed | Adds business type data for automatic inventory system groups while preserving custom groups |
| API-20260715-001 | Verified | `GET /api/admin/data/resources/` | response fields / aggregate semantics | Updated | Updated | Implemented | Focused passed | Separates full filtered statistics and group totals from paginated resource details |
| API-20260714-003 | Verified | `/api/catalog/map-compositions/*` | new endpoints / models / permissions / multipart export | Updated | Added | Implemented | Passed | Adds persisted map layouts, immutable output versions, PNG/JPG/PDF artifacts and publish workflow |
| API-20260714-004 | Verified | `GET/POST /api/catalog/workspaces/*`, `GET/POST /api/admin/workspaces/*` | visibility behavior / request and response fields | Updated | Updated | Implemented | Focused passed | Makes superadmin visibility unconditional, exposes shared active workspaces in the map, and adds uploader-managed access scopes |
| API-20260714-005 | Verified | `POST /api/auth/register/`, `GET/POST /api/admin/role-applications/*`, `POST /api/users/` | request validation / new endpoints / role workflow | Updated | Updated | Verified | Passed | Requires normalized unique email, fixed ordinary-user registration, research-role application review and transitional password recovery guidance |
| API-20260722-001 | Verified | data schema, catalog resources, all import commits, admin data resources | hierarchical classification / response and request fields | Updated | N/A | Implemented | Passed | Replaces geo/non-geo navigation taxonomy with the four confirmed client business categories while retaining technical compatibility fields |
| API-20260722-002 | Verified | `GET/POST /api/catalog/results/`, result file delivery | new endpoint / multipart and permission behavior | Updated | N/A | Implemented | Passed | Adds platform-analysis and direct-import result artifacts with draft/published visibility, preview and download |
| API-20260723-001 | Verified | `GET /api/admin/dashboard/` | response fields / aggregate semantics | Updated | Updated | Implemented | Passed | Separates physical format statistics from the four-major/fifteen-minor authoritative business taxonomy distribution |
| API-20260723-002 | Verified | `/api/catalog/results/*`, authenticated user permissions | permission/schema/management endpoint | Updated | Added | Implemented | Passed | Adds dedicated result permissions, direct-publication imports and unified result management |
| API-20260724-001 | Verified | `GET /api/login/overview/` | response value semantics / mock data | Updated | Updated | Implemented | Passed | Aligns the English name, abbreviation and edition with the current global platform identity |
| API-20260729-001 | Verified | guest login and permission-scoped catalog reads | permission behavior / documentation clarification | Updated | N/A | Implemented | Focused passed | Treats the guest audience as public so every authenticated role inherits publicly shared objects |
| API-20260729-002 | Verified | authenticated user permissions and login overview | permission/value semantics | Updated | Updated | Implemented | Passed | Hides operations admin from data-only roles and replaces hard-coded login statistics/service nodes with live platform values |
| API-20260730-001 | Verified | `POST /api/admin/data/resources/{resourceId}/` | request field / rename behavior | Updated | N/A | Implemented | Passed | Adds display-name-only data resource rename without changing stable identifiers, storage or default layer names |
| API-20260730-002 | Verified | `GET /api/bootstrap/`, `GET/POST /api/admin/settings/`, `GET /api/login/overview/` | response/request value normalization | Updated | N/A | Implemented | Passed | Normalizes known legacy Central Asia platform names to the confirmed global brand while preserving custom deployment names |
| API-20260730-003 | Verified | `GET /api/catalog/resources/{id}/nongeo-analysis/`, `POST /api/catalog/resources/{id}/nongeo-query/` | new endpoint / response and request schemas | Updated | N/A | Implemented | Passed | Replaces non-geographic demo statistics with permission-scoped real table/gene analysis and paginated querying |
| API-20260730-004 | Verified | `POST /api/catalog/scan/`, `POST /api/raster/scan/` | permission and concurrency behavior | Updated | N/A | Implemented | Passed | Documents maintenance-only scan permissions, catalog 409 conflicts and raster active-job reuse |
| API-20260730-005 | Verified | `POST /api/catalog/results/`, `GET /api/catalog/results/{resultId}/file/` | validation / permission / response headers | Updated | N/A | Implemented | Passed | Verifies real file formats, emits trusted MIME and hardens preview/download responses |
| API-20260730-006 | Verified | `/api/groups/*`, `/api/users/*` | permission and protected-principal behavior | Updated | N/A | Implemented | Passed | Enforces feature-permission second authorization plus guest and platform-admin protections |
| API-20260730-007 | Verified | generated browser SDK operations | client transport metadata / CSP compatibility | Updated | N/A | N/A | Passed | Defaults generated clients to the same-origin platform entry instead of hard-coded localhost |
| API-20260730-008 | Verified | vector query and catalog export endpoints | 413/503 status and resource-bound behavior | Updated | N/A | Implemented | Passed | Adds bounded query concurrency/body sizes and disk-streamed exports for OOM prevention |
| API-20260731-001 | BackendReady | `POST /api/admin/settings/` | validation / persistence / error response | Updated | N/A | Implemented | Focused passed | Bounds editable runtime limits and requires writable `/config` directory mounting for atomic saves |
| API-20260801-001 | Verified | `GET /api/bootstrap/`, `GET/POST /api/admin/settings/` | response/request field | Updated | Updated | Implemented | Passed | Adds an optional browser-safe Tianditu Key while keeping legacy TOML files valid |
| API-20260801-002 | Verified | `POST /api/raster/render/`, completed raster render jobs | response fields / tile delivery semantics | Updated | Updated | Implemented | Passed | Adds native zoom and sampling metadata; categorical styles become atomically published nearest-neighbor tile pyramids |
| API-20260802-001 | Verified | bootstrap/admin settings and upload endpoints | validation / deployment safety | Updated | N/A | Implemented | Passed | Raises the disk-backed upload ceiling to 1024 MB while retaining parser-specific memory limits |
| API-20260806-001 | Verified | bootstrap/admin settings map configuration | accepted configuration value / response enum | Updated | N/A | Implemented | Passed | Adds `tianditu-imagery` as the fourth formal and configurable default basemap |
| API-20260810-001 | Verified | `GET /api/bootstrap/`, `GET/POST /api/admin/settings/`, `GET /api/login/overview/` | response/example value normalization | Updated | N/A | Implemented | Passed | Temporarily presents the arid-region intelligent-monitoring brand while normalizing the previous canonical name and preserving unrelated custom deployments |
| API-20261105-001 | BackendReady | /api/agent/workflows/{workflowId}/; /api/catalog/resources/{resourceId}/query/ | compare/inspection projections and display geometry budget | Updated | Scoped integration and browser fixtures | Implemented | Local focused tests | Owner/project authorization and original computation geometry unchanged; browser and production verification separate |

## Entry Template

```markdown
## API-YYYYMMDD-001 - Short Change Title

- Status: Proposed | ContractReady | Implementing | BackendReady | Verified | Blocked | Superseded
- Owner: Frontend requester / backend implementer
- Endpoints: `METHOD /api/...`
- Change type: response fields | request body | status code | permission behavior | mock data | new endpoint | removed endpoint
- OpenAPI change: concise summary of schema/status/permission changes
- Mock examples: `mock/prism/examples/...json`
- Frontend reason: UI workflow or data requirement
- Backend implementation notes: expected service/view/test work
- Verification: commands or response checks required before marking implemented
- Result: current backend/frontend verification result
```

## API-20260810-001 - Temporary arid-region intelligent-monitoring brand

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/bootstrap/`, `GET/POST /api/admin/settings/`, `GET /api/login/overview/`
- Change type: response/example value normalization | frontend metadata
- OpenAPI change: Updates platform-name examples to `干旱区胡杨林生态智慧监测平台`, the English display name to `Arid-region Poplar Forest Ecological Intelligent Monitoring Platform`, the abbreviation to `APF-EIMP`, and the edition to `APF-EIMP · WebGIS Monitoring Edition`; response schemas, permissions and status codes are unchanged.
- Mock examples: N/A; response schemas and Prism examples are unchanged.
- Frontend reason: The temporary public release must present one consistent platform identity across the login page, browser title, workspace, data catalog and public login overview without changing platform functionality.
- Backend implementation notes: Treat the previous canonical name `全球胡杨林生态系统保护数据共享平台` as a known alias of the temporary display name so the mounted production TOML remains unchanged; continue preserving unrelated custom deployment names.
- Verification: Run the focused core API and frontend brand/browser tests; regenerate and compare API clients; run API lint, change tracking, TypeScript checks and a production build; visually verify the local login page and authenticated header before release.
- Result: Passed. All 584 backend tests and 52 subtests, all 390 frontend unit tests, and all 144 browser tests passed. OpenAPI lint, API change tracking, client/documentation/Prism regeneration and generated-file comparison passed; TypeScript application and node checks, Oxlint, focused formatting, brand consistency checks, and the production build passed. OpenAPI lint retains only six pre-existing unused-component warnings. The repository-wide frontend format check still reports 171 pre-existing unrelated files and untracked Playwright artifacts; all changed frontend sources pass focused formatting. Local browser verification passed for the login page, authenticated data catalog header, and About introduction after reloading the no-reload backend process.

## API-20260801-001 - Optional Tianditu browser access token

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/bootstrap/`, `GET/POST /api/admin/settings/`
- Change type: response field | request field | runtime configuration
- OpenAPI change: Adds optional string field `map.tiandituAccessToken` to `MapConfig`; the backend returns an empty string when the optional `application.map.tianditu_access_token` TOML key is absent. Keeping the contract field optional avoids forcing legacy generated clients to provide it immediately. The existing admin settings POST accepts the same field for partial map-setting updates.
- Mock examples: `mock/prism/examples/00-public-auth.json`, `mock/prism/examples/10-admin-auth.json`
- Frontend reason: The basemap selector needs a browser-safe Tianditu Key without replacing or weakening the existing Mapbox default path.
- Backend implementation notes: Load the optional TOML value with an empty-string default, expose it through Bootstrap and admin settings, persist trimmed administrator updates, and never seed a real Key in repository configuration or examples.
- Validation notes: Administrator writes accept only Mapbox `pk.*` public tokens and 32-character alphanumeric Tianditu browser keys. Formal default basemaps are `satellite`, `mapbox-streets`, and `tianditu-vector`; historical `osm` input is normalized to `satellite` on save.
- Verification: Focused Bootstrap/config/admin-setting Django tests; regenerated API types; `check:api`; `api:changes:check`; `api:lint`; `api:docs`; `mock:build`; frontend `typecheck`.
- Result: Passed. The focused backend run completed with 10 passed tests (101 deselected), followed by all 111 tests in `backend/tests/integration/core/test_api.py`; generated API files match the OpenAPI contract; change tracking, OpenAPI validation, documentation generation, Prism bundle generation, and TypeScript checks all passed. OpenAPI lint retains only the six pre-existing unused-component warnings.

## API-20260801-002 - LUCC native zoom and nearest-neighbor tile delivery

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `POST /api/raster/render/`, `POST /api/raster/render/async/`, `GET /api/raster/jobs/{jobId}/`
- Change type: response fields | tile delivery semantics | mock data
- OpenAPI change: `RasterRenderResult` now requires `minZoom`, `maxZoom`, and `tileSampling`. `maxZoom` is derived from the processed Web Mercator pixel size, and `tileSampling` explicitly tells the client to use `nearest` for categorical rasters or `linear` for continuous imagery.
- Mock examples: `mock/prism/examples/40-raster.json`
- Frontend reason: Mapbox otherwise assumes tiles exist through z22 and can keep overscaled parent tiles visible while higher levels load. An explicit native maximum and first-frame sampling rule are required to prevent LUCC interpolation colors during zoom transitions.
- Backend implementation notes: Build a complete content-addressed MBTiles pyramid for every categorical style, publish it atomically only after all levels are present, and keep render jobs non-ready until publication completes. Existing categorical COGs without the current nearest-neighbor preprocessing marker must be rebuilt during scan.
- Verification: Regenerate/check OpenAPI clients and Prism examples; run focused frontend raster-source tests, the Mapbox nearest-raster patch verifier, all raster backend tests, TypeScript checks, and a production build. Validate a real LUCC pyramid at every zoom for palette-only opaque pixels plus fully transparent NoData.
- Result: Backend raster tests pass (161 tests). A real `hjyt_tile_r1_c1` z0–16 pyramid built 2,575 tiles in 10.0 seconds (10.9 MiB); all levels contained zero partial-alpha pixels and zero colors outside the six-class palette plus transparent NoData. Focused frontend tests, TypeScript, the Mapbox nearest/mipmap/anisotropy verifier and production build all pass.

## API-20260730-001 - Data resource display-name rename

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `POST /api/admin/data/resources/{resourceId}/`
- Change type: request field | rename behavior
- OpenAPI change: Adds optional `name` to `AdminDataResourceUpdateRequest` for `action=update`, with a trimmed length of 1–160 characters.
- Mock examples: N/A; response schemas and Prism examples are unchanged.
- Frontend reason: The inventory configuration drawer previously exposed only the default map-layer name, so operators could not rename the data resource shown in inventory, catalog and search views.
- Backend implementation notes: Update only `DataResource.name`; preserve `code`, `storage_path`, physical files/tables, `MapLayer.name` and the default visualization layer name. Continue requiring `catalog.change_dataresource` and record the rename in the operation log.
- Verification: regenerate/check OpenAPI types, run API lint/change tracking, focused Django rename and validation tests, the focused Chromium inventory rename flow, TypeScript checks and production build.
- Result: Verified with the focused backend/frontend tests and API/build checks listed above.

## API-20260730-002 - Canonical global platform brand

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/bootstrap/`, `GET/POST /api/admin/settings/`, `GET /api/login/overview/`
- Change type: request/response value normalization | frontend metadata
- OpenAPI change: Documents that known legacy “Central Asia Populus euphratica” platform names are upgraded to `全球胡杨林生态系统保护数据共享平台`; unrelated custom deployment names remain supported.
- Mock examples: Existing bootstrap and login-overview examples already use the canonical global brand.
- Frontend reason: A legacy runtime TOML value could overwrite the correct static HTML title after bootstrap, causing browser tabs and a few runtime-driven labels to regress to the old name.
- Backend implementation notes: Centralize canonical Chinese/English names, abbreviation and edition; normalize known legacy names in bootstrap, login overview, admin settings and backup manifests; persist the canonical value when a legacy name is submitted through system settings.
- Verification: run the brand drift guard, backend bootstrap/settings tests, frontend normalization and Chromium tab-title tests, OpenAPI checks, TypeScript checks and production build.
- Result: Verified with the focused backend/frontend tests and consistency/build checks listed above.

## API-20260729-002 - Permission-scoped admin entry and live login overview

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/auth/me/`, `GET /api/login/overview/`
- Change type: permission behavior | response value semantics | mock data
- OpenAPI change: Clarifies that `canAccessAdmin` is true only when the current account has at least one operations-admin capability; the login overview continues using the existing schema but now drives the real login UI.
- Mock examples: `mock/prism/examples/05-login-overview.json`
- Frontend reason: Ordinary/research users must not enter an empty or sensitive operations dashboard, and public login statistics must not be hard-coded demo values.
- Backend implementation notes: Compute admin access from existing fine-grained permissions; keep the personal profile route available; count service-status nodes from the actual service list.
- Verification: Run focused auth/login overview tests, frontend typecheck, login/browser route checks and OpenAPI generation checks.
- Result: Verified with 481 backend tests, 197 frontend unit tests, 96 Chromium browser tests, frontend TypeScript checks, a production build, OpenAPI generation/consistency checks, API change tracking, Prism mock injection, and real local guest-route regression.

## API-20260722-001 - Four-Category Data Taxonomy V1

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/data-schema/summary/`, `GET /api/catalog/resources/`, `POST /api/catalog/import/commit/`, `POST /api/catalog/vector-import/commit/`, `POST /api/raster/import/`, `GET/POST /api/admin/data/resources/*`
- Change type: response fields | request fields | query parameters | classification behavior
- OpenAPI change: Adds taxonomy version, hierarchical category nodes, category paths, classification status, available views, descendant-aware category filtering and category selection for imports and inventory updates. Keeps `domainType`, `dataType`, `spatialClass` and the legacy `category` query parameter during the compatibility release.
- Mock examples: N/A; the canonical OpenAPI contract, generated client and live schema/catalog responses carry the confirmed category codes.
- Frontend reason: The client has confirmed four authoritative business categories; map/non-map distinctions must become presentation capabilities rather than top-level data categories.
- Backend implementation notes: Extend `DictionaryItem` with parent/selectable fields, keep `DataResource.category` as the single primary category, seed the fixed tree, backfill only unambiguous legacy resources, and never move or delete research files during classification.
- Verification: Rehearse migrations on a copied `meta.db`; verify archived compositions and all resource/layer counts do not decrease; run OpenAPI generation/lint/change checks, focused Django catalog/import/admin tests, frontend taxonomy/import/inventory tests and typecheck.
- Result: Verified on a copied database before the formal migration, then re-audited on the formal database with all 20 resources, 19 layers, 4 topics and 4 topic versions preserved. The two legacy archived topics retain their records, versions, snapshots and artifacts with status mapped to `completed`; 8 unambiguous resources were classified and 12 remain pending for manual review. Django system and migration checks, 13 focused taxonomy/import/archive/backup tests, OpenAPI lint and API change tracking, frontend typecheck, 191 frontend unit tests, targeted lint/format checks, production build, and signed-in browser checks for the four-category catalog, descendant filters, map-context handoff and inventory classification editor passed. The broader backend suite completed with 446 passing and 19 known baseline failures caused by existing Windows TOML/path/file-lock assumptions, an existing duplicate built-in-role fixture and one unrelated coordinate-format expectation.

## API-20260714-005 - Registration Email And Research Role Application

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `POST /api/auth/register/`, `GET /api/admin/role-applications/`, `POST /api/admin/role-applications/{applicationId}/review/`, `POST /api/users/`
- Change type: request body | validation behavior | new endpoints | permission behavior | mock data
- OpenAPI change: Makes registration and administrator-created account email mandatory, defines lowercase non-empty email uniqueness, adds `accountPurpose` and conditional research-application fields, returns the submitted application, and adds permission-gated list/review endpoints.
- Mock examples: `mock/prism/examples/00-public-auth.json`, `mock/prism/examples/10-admin-auth.json`
- Frontend reason: Self-registration must map safely to the existing built-in roles without allowing users to grant themselves elevated permissions, while the current no-mail transition still requires reliable contact data and a clear administrator-assisted password reset path.
- Backend implementation notes: Keep every self-registered account in the ordinary-user group, persist a separate pending research-role application, normalize and reserve unique email identities, approve by replacing the ordinary role with the research role while retaining custom roles, reject without changing permissions, and record review operations.
- Verification: Run OpenAPI lint/generation/change checks, Prism example injection, Django migration/system checks, focused registration/email/review tests, frontend registration/admin tests, typecheck and production build.
- Result: Verified with OpenAPI lint and regenerated client types, bundled YAML/HTML documentation, Prism example injection, API change tracking, Django system and migration checks, 13 focused registration/email/role-review permission tests, frontend typecheck, 185 frontend unit tests, production build, and targeted system-Chrome browser tests for research registration and administrator approval. The repository-wide browser command still requires its configured Playwright Chromium download; the broader existing core suite retains unrelated Windows TOML/path/encoding failures.

## API-20260714-003 - Formal Map Composition And Thematic Product Workflow

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET/POST /api/catalog/map-compositions/`, `GET/POST /api/catalog/map-compositions/{compositionId}/`, `POST /api/catalog/map-compositions/{compositionId}/versions/`, `GET /api/catalog/map-compositions/{compositionId}/versions/{versionNumber}/file/`
- Change type: new endpoint | new models | request/response schemas | multipart upload | permission behavior | binary download | mock data
- OpenAPI change: Adds typed map composition drafts linked to project workspaces, lightweight layout JSON, immutable exported versions, status transitions, PNG/JPG/PDF metadata, preview/download URLs, and six composition permission flags in the current-user response.
- Mock examples: `mock/prism/examples/50-map-compositions.json`
- Frontend reason: The geographic workspace needs a complete project-to-layout-to-thematic-product workflow with paper settings, map frames, legends, north arrows, scale bars, overview maps, grids, sources, notes, preview, versioning and export.
- Backend implementation notes: Persist composition metadata in the application database, store generated artifacts only under the TOML-driven business exports directory, reject embedded source data/Data URLs in layout JSON, validate uploaded PNG dimensions, convert the client-rendered master image to the selected output format, enforce Django permissions and record audit targets.
- Verification: Run OpenAPI lint/generation/check, Prism bundle/example injection, Django migrations/system checks, focused map-composition API/model/export tests, frontend typecheck/tests/build, and a signed-in browser workflow covering create, edit, version generation, preview, download and publish.
- Result: Verified with focused map-composition/workspace/auth Django tests, OpenAPI lint and regenerated types, API change tracking, Prism example injection, 179 frontend unit tests, frontend typecheck, production build and targeted lint. A signed-in real-browser workflow completed project creation, composition editing, geographic and Web Mercator grids, overview map, legend/source/note rendering, draft save, PNG V1 generation and preview, publish, unpublish and archive. The repository browser-test command remains unavailable because its configured Playwright Chromium executable is not installed.

## API-20260714-004 - Shared Workspace Visibility And Superadmin Invariant

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET/POST /api/catalog/workspaces/`, `GET/POST /api/catalog/workspaces/{workspaceId}/`, `GET /api/admin/workspaces/`, `POST /api/admin/workspaces/{workspaceId}/`
- Change type: permission behavior | response fields | request body | mock data | data migration
- OpenAPI change: Changes the normal workspace list/detail from owner-only to owner-or-role-visible active objects with a superadmin all-object bypass; adds access groups and per-object owner/edit/delete flags, returns selectable access groups, and accepts `accessGroupIds` on create/update while keeping the superadmin group server-controlled.
- Mock examples: `mock/prism/examples/30-catalog-vector.json`, `mock/prism/examples/25-admin-managed-assets.json`
- Frontend reason: Superadmins and explicitly shared users must be able to discover and load engineering/topic snapshots saved by other uploaders, while owners need to set visibility during save and shared viewers must not receive edit/delete controls.
- Backend implementation notes: Centralize workspace visibility filtering, force the protected superadmin group onto new and historical workspaces, keep normal updates owner-only, exclude the superadmin group from selectable scopes, and preserve inactive objects only in the admin management surface.
- Verification: Run migration checks, focused workspace API tests, OpenAPI generation/lint/change checks, frontend typecheck and focused workspace/admin tests, then verify list counts, shared loading, owner-only editing and admin map loading in a signed-in browser.
- Result: Verified with OpenAPI lint and generated types, Prism bundle/example injection, API change request validation, Django system/migration checks, focused map-composition/workspace/auth tests, frontend typecheck, 179 unit tests and production build. Browser workflow verification is tracked separately because it requires a running signed-in local stack with map tile access.

## API-20260714-001 - Reliable Active Account And Login Statistics

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/admin/dashboard/`
- Change type: statistics behavior clarification | mock data | documentation clarification
- OpenAPI change: Keeps the existing response shape but redefines `activeUsers.count` and `series[].count` as authenticated API activity metrics, while `loginCount` and `ranking[].loginCount` remain successful session-creation metrics. Successful authentication includes password login, guest login, and registration auto-login.
- Mock examples: `mock/prism/examples/20-admin-dashboard-data.json`
- Frontend reason: A session that remains signed in across midnight was shown as zero active users even while the account was actively querying and importing data, because the previous implementation treated login events as activity.
- Backend implementation notes: Record at most one activity row per user and local-time hour, backfill historical successful operation logs, identify authentication events with stable event codes instead of Chinese display text, preserve principal visibility rules, and keep login totals separate from activity counts.
- Verification: run the audit migration check, focused dashboard/auth tests, OpenAPI generation/checks, frontend route tests, typecheck, and formatting checks.
- Result: Verified by focused backend tests covering carried sessions, stable login events, daily series, and existing dashboard permissions, plus OpenAPI/frontend checks.

## API-20260714-002 - Geographic And Non-Geographic Resource Isolation

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/catalog/resources/`
- Change type: query parameter | response field | filtering behavior | mock data
- OpenAPI change: Adds `spatialClass=spatial|non_spatial` and `DataResource.spatialClass`; documents that vector/raster resources are spatial while table/gene/document/image resources are non-spatial, independently of `domainType`.
- Mock examples: `mock/prism/examples/30-catalog-vector.json`
- Frontend reason: Plain Excel/CSV imports without usable longitude/latitude columns must disappear from the map resource list and appear immediately in the non-geographic workspace resource list, including after manual refresh.
- Backend implementation notes: Derive the resource classification from `DataResource.data_type`, validate the query value, preserve existing permission and business-domain filters, and return the classification in serialized resources.
- Verification: run OpenAPI lint/generation, API change request check, focused catalog list/import tests, frontend typecheck and focused workspace tests, then validate both workspaces in the local browser.
- Result: Verified with OpenAPI lint and generated types, Prism bundle/example injection, API change request validation, focused Django resource/import tests, frontend typecheck and unit tests, and a real signed-in Chrome check confirming the imported SQLite table appears and refreshes in `/nongeo` while remaining absent from `/map`. The repository browser-test command remains unavailable because its configured Playwright Chromium binary is not installed.

## API-20260713-001 - Vector Source Import And Business Domain

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `POST /api/catalog/vector-import/preview/`, `POST /api/catalog/vector-import/validate/`, `POST /api/catalog/vector-import/commit/`, `GET /api/data-schema/summary/`, `GET /api/catalog/resources/`
- Change type: new endpoint | request body | response fields | enum addition | mock data | backend model
- OpenAPI change: Adds typed vector source preview, validation, and commit responses for Shapefile ZIP, GeoJSON, and GeoPackage; extends `DataDomainType` with `vector`; documents CRS, encoding, geometry quality, duplicate-name, access-group, and permission behavior.
- Mock examples: `mock/prism/examples/30-catalog-vector.json`, `mock/prism/examples/45-domain-schema.json`
- Frontend reason: The admin import page must replace the previous “vector import not yet supported” result with a complete typed workflow that previews source layers, allows encoding/CRS and geometry-quality decisions, and registers the imported resource for immediate use in the geographic workspace.
- Backend implementation notes: Add `VectorDataset`, retain original uploads under the configured research vector directory, normalize valid geometries to EPSG:4326 in the shared GeoPackage, create `DataResource`/`MapLayer`/`ResourceDomain`/`SourceDataset`, reuse existing access groups and audit logging, and keep existing Excel/CSV import endpoints unchanged.
- Verification: run OpenAPI lint/generation, API change request check, Prism mock build, Django migration/system checks, focused vector import integration tests, frontend API client tests, frontend typecheck, formatting checks, and production build.
- Result: Verified with OpenAPI lint and generated types, Prism bundle/example injection, API change request validation, Django system and focused migration checks, vector import/domain/schema integration tests, actual GB18030 Shapefile preview, frontend typecheck, targeted lint/format checks, mock example tests, and production build. Browser-mode API tests remain blocked because the configured Playwright Chromium executable is not installed; the broader legacy import suite still contains existing Windows GeoPackage/SQLite file-lock failures and one unrelated coordinate-format expectation failure.

## API-20260710-002 - Data Overview Spatial Summary

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/admin/dashboard/`
- Change type: response fields | mock data | documentation clarification
- OpenAPI change: Extends `AdminDashboardDataOverviewScope` with required `spatialSummary`, plus typed `AdminDashboardSpatialSummary`, `AdminDashboardResourceExtent`, and `AdminDashboardSpatialHeatmapCell` schemas. The field is returned separately under `ownUploads` and permission-gated `visibleResources`; legacy top-level system total fields remain unchanged.
- Mock examples: `mock/prism/examples/20-admin-dashboard-data.json`
- Frontend reason: The data management overview needs first-stage visualizations for spatial coverage, heatmap distribution, data type composition, coverage ranking, and uploader contribution without fetching full resource geometry or bypassing permission scope.
- Backend implementation notes: Compute `spatialSummary` only after the relevant queryset has been scoped to the current user (`maintainer=current user` for `ownUploads`, `filter_accessible(...)` for `visibleResources`). Use registered resource/layer/raster bbox metadata only; do not scan raw feature data in the dashboard request. Ordinary users must never receive all-platform spatial summaries or uploader rankings.
- Verification: run OpenAPI generation, Prism mock build, focused dashboard backend tests, frontend typecheck, and route/browser checks for the data overview page. Do not run scripts containing bulk delete commands.
- Result: Verified with OpenAPI lint/generation, Prism bundle/example injection, API change request check, focused dashboard backend tests, Django system check, frontend typecheck, targeted lint/format checks for touched frontend files, and Vite production build. Browser route test could not run because the local Playwright Chromium executable is not installed.

## API-20260710-001 - Vector Manual Graduated Symbolization

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/layers/`, `POST /api/admin/data/resources/{id}/`
- Change type: response fields | request body | mock data | documentation clarification
- OpenAPI change: Extends `GraduatedRenderer.method` with `manual`. Manual graduated symbolization continues to use existing `classes[].min/max/color/iconImage/size/visible` fields, with no new endpoint or backend model.
- Mock examples: `mock/prism/examples/30-catalog-vector.json` changes the elevation graduated vector example to `method="manual"` with custom range labels and custom min/max boundaries.
- Frontend reason: Users need to define non-equal, domain-specific numeric ranges for fields such as elevation, NDVI, and salinity, while still editing colors, icons, sizes, and visibility per class.
- Backend implementation notes: Existing JSONField storage and serializers should pass the documented `symbolization` object through unchanged. Permission behavior remains the same as other custom symbolization edits.
- Verification: run OpenAPI type generation, Prism mock build, API change request check, focused frontend symbolization tests, frontend typecheck, backend Django check, and production build.
- Result: Verified with OpenAPI type generation, Prism mock bundle injection, Redocly lint, API change request check, focused frontend symbolization tests, frontend TypeScript checks, Django system check, and Vite production build. Redocly still reports two pre-existing unused schema warnings unrelated to this change.

## API-20260704-001 - Other Business Data Type

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/data-schema/summary/`, `GET /api/catalog/resources/`, `POST /api/catalog/import/commit/`
- Change type: enum addition | response fields | request body | mock data | backend model choices
- OpenAPI change: Extends `DataDomainType` with `other`, documents that the data schema summary and resource filter support other-type resources, and keeps existing missing/invalid `domainType` error behavior unchanged.
- Mock examples: `mock/prism/examples/45-domain-schema.json`, `mock/prism/examples/30-catalog-vector.json`
- Frontend reason: The data import page needs a typed catch-all business classification for files that do not clearly match germplasm, community, survey, remote sensing, molecular, genome, or other specialized domains.
- Backend implementation notes: Add `other` to standards and catalog domain choices, expose it in `GET /api/data-schema/summary/`, allow resource filtering by `domainType=other`, and save it during Excel/CSV import commits without adding new permissions.
- Verification: run OpenAPI lint/generation, rebuild Prism mock, run API change request check, focused backend schema/resource/import tests, and focused frontend import tests/typecheck.
- Result: Verified with OpenAPI lint, generated API types, Prism mock rebuild, API docs rebuild, API change request check, Django system check, focused backend schema/resource/import tests, frontend TypeScript checks, import value unit test, and mock example tests. Browser route test could not run because the local Playwright Chromium executable is not installed.

## API-20260703-001 - Superadmin Data Backup

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/admin/backups/overview/`, `GET/POST /api/admin/backups/settings/`, `POST /api/admin/backups/targets/test/`, `GET/POST /api/admin/backups/runs/`, `GET /api/admin/backups/runs/{runId}/`, `GET /api/admin/backups/runs/{runId}/download/`
- Change type: new endpoint | request body | response fields | permission behavior | mock data | backend model
- OpenAPI change: Adds typed backup plans, local and S3-compatible object-storage target settings, target connection testing, manual backup task creation, task polling, history pagination, and local archive download. All endpoints require an authenticated built-in `超级管理员` subject; ordinary users remain forbidden even if mistakenly granted `core.manage_data_backup`.
- Mock examples: `mock/prism/examples/22-admin-backup.json`
- Frontend reason: The admin backup page needs a real typed workflow for configuring local/cloud targets, testing cloud parameters entered by superadmin users, starting backups, polling progress, and reviewing history without hand-written DTOs.
- Backend implementation notes: Add a persistent backup run model, TOML-backed backup configuration, local archive target, S3-compatible object-storage target, a lightweight scheduler/management command for automatic runs, operation-log writes for user-triggered configuration and backup actions, and strict response conformance to the new schemas.
- Verification: run OpenAPI lint/generation, Prism mock build, API change request check, focused backend backup API/service tests, frontend typecheck, and focused admin backup page tests.
- Result: OpenAPI lint, generated client typecheck, focused backend backup tests, Django check, mock example validation, and admin backup page lint/type checks passed. Browser rendering test remains dependent on the local Playwright Chromium binary.

## API-20260703-002 - Spatial Query Workbench Summary

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `POST /api/catalog/resources/{id}/query/`
- Change type: response fields | mock data | documentation clarification
- OpenAPI change: Extends `QueryResponse` with `limitExceeded`, `bounds`, and `elapsedMs` so the bottom spatial query workbench can display a real query status, hit summary, returned result extent, truncation warning, and backend timing without inventing frontend-only fields. The endpoint permission remains unchanged: authenticated users must have both `core.query_data` and `core.load_vector_layer`, and must be allowed to access the target resource.
- Mock examples: `mock/prism/examples/30-catalog-vector.json`
- Frontend reason: The new bottom spatial query workbench separates spatial-range querying from the left attribute query panel and needs typed result-summary fields before a temporary result is loaded into the layer tree.
- Backend implementation notes: Measure `vector_store.query_resource` elapsed time, set `limitExceeded` when filtered hits exceed the returned limit, compute `bounds` from returned valid GeoJSON features, and preserve the existing `totalCount`, `returnedCount`, `fields`, `geojson`, and `warnings` behavior.
- Verification: run OpenAPI lint/generation, Prism mock build, frontend typecheck, focused backend catalog query tests, and targeted frontend tests where practical.
- Result: OpenAPI lint, generated API client, Prism mock build, API change request check, frontend typecheck, focused backend query summary tests, and Django system check passed. Running the entire catalog query unit file still hits existing Windows GeoPackage file-lock cleanup failures in unrelated metadata tests.

## API-20260703-003 - Vector Graduated Numeric Symbolization Contract

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/layers/`, `POST /api/admin/data/resources/{id}/`
- Change type: response fields | request body | mock data | documentation clarification
- OpenAPI change: Extends `VectorRenderer` with `GraduatedRenderer` and `GraduatedSymbolClass` for existing `symbolization.renderer.type="graduated"`. The schema documents numeric field classification, `equalInterval` and `quantile` methods, class count, precision, color ramps, `classes[].min/max`, no-data default class, visibility, `gm-*` icon IDs, and existing `additionalProperties` compatibility.
- Mock examples: `mock/prism/examples/30-catalog-vector.json` adds a vector point layer whose `symbolization.renderer` classifies `海拔` into five equal-interval ranges using `gm-tree` and a green ramp.
- Frontend reason: The symbolization editor needs a typed continuous-field workflow for elevation, NDVI, salinity, and similar attributes that matches the existing unique-value editing model while preserving generated API contracts.
- Backend implementation notes: No new endpoint, permission, database migration, or server-side classifier is required. Existing JSONField storage, layer serialization, and admin default-visualization save behavior should pass this JSON object through unchanged and keep current permission behavior.
- Verification: run OpenAPI lint/generation, rebuild Prism mock, run focused frontend symbolization tests, frontend typecheck, backend Django check, and production build.
- Result: Verified with OpenAPI type generation, Prism mock bundle injection, Redocly lint, API change request check, focused frontend symbolization tests, frontend TypeScript checks, Django system check, and Vite production build. Redocly continues to report two pre-existing unused schema warnings unrelated to this change.

## API-20260701-002 - Same-Origin Map Thumbnail Tiles

- Status: Verified
- Owner: Backend implementer
- Endpoints: `GET /api/map/thumbnail-tiles/{z}/{x}/{y}.png`
- Change type: new endpoint
- OpenAPI change: Adds a public binary image endpoint for right-side map thumbnail tiles with `z/x/y` path parameters, `image/png`, `image/jpeg`, `image/webp`, `image/avif`, and `image/svg+xml` success responses, and standard error responses.
- Mock examples: N/A; binary tile responses are not represented in Prism examples.
- Frontend reason: Remote client browsers must not depend on direct access to third-party tile domains or stale browser cache for the main workspace thumbnail.
- Backend implementation notes: Proxy Mapbox/OSM according to `application.map`, cache successful tiles under the app data media directory while preserving the real image MIME type, and return a generated local Web Mercator 2D world map tile when the external source is unavailable and cache is empty.
- Verification: run focused frontend thumbnail tests, backend core thumbnail API tests, frontend typecheck, and production build.
- Result: Backend implementation and focused tests are complete; real deployment should verify that browser Network requests for the thumbnail use `/api/map/thumbnail-tiles/...`.

## API-20260618-001 - Non-Geographic Table Analytics

- Status: Superseded
- Owner: Frontend
- Endpoints: historical proposal only; replaced by API-20260730-003
- Change type: endpoint design paused
- OpenAPI change: The former `/nongeo-analytics/` and `/table-query/` proposal was removed; the finalized contract now uses `/nongeo-analysis/` and `/nongeo-query/` under API-20260730-003.
- Mock examples: Frontend demo only; no backend mock contract.
- Frontend reason: This entry recorded the earlier decision to defer field profiling, statistics and pagination until product semantics were confirmed.
- Backend implementation notes: No implementation is attached to the historical paths; use the permission-scoped real-data endpoints documented by API-20260730-003.
- Verification: run `cd frontend && pnpm run generate:api && pnpm run check:api && pnpm run api:changes:check`.
- Result: Superseded by the implemented and verified API-20260730-003 contract.

## API-20260623-001 - Raster Upload Size And Pixel Limits

- Status: Verified
- Owner: Frontend requester / backend implementer
- Endpoints: `POST /api/raster/import/`, `GET /api/bootstrap/`, `GET/POST /api/admin/settings/`
- Change type: status code | response fields | request body
- OpenAPI change: Documents upload validation for `application.limits.upload_max_mb` and `application.limits.max_raster_side_pixels`; adds `SystemLimits.maxRasterSidePixels` to bootstrap and admin settings payloads; validation failures continue to use the existing `400 ErrorResponse`.
- Mock examples: N/A; existing response schema is unchanged and the behavior is covered by frontend and backend tests.
- Frontend reason: Prevent unsupported large rasters from entering upload/preprocessing and surface immediate Chinese-facing validation feedback.
- Backend implementation notes: Uploaded files must be rejected before job creation when file size exceeds the configured limit or GDAL metadata reports width/height above the configured `max_raster_side_pixels`; `sourcePath` import and scan paths reuse the pixel-size limit.
- Verification: run `cd frontend && pnpm run generate:api && pnpm run check:api && pnpm run api:changes:check`; run focused frontend import tests and backend raster API tests.
- Result: Verified with `pnpm run generate:api`, `pnpm run check:api`, `pnpm run api:changes:check`, focused frontend raster upload tests, and backend raster API tests.

## API-20260623-002 - Raster Upload Storage Name Clarification

- Status: Verified
- Owner: Backend implementer
- Endpoints: `POST /api/raster/import/`
- Change type: request body
- OpenAPI change: Clarifies `name` descriptions so frontend display names are separate from backend unique storage filenames; request and response shapes are unchanged.
- Mock examples: N/A
- Frontend reason: Avoid showing or depending on backend storage names that no longer include original uploaded filenames.
- Backend implementation notes: Browser-uploaded rasters are stored as `uploaded/<uuid><suffix>` while `RasterDataset.name`, `DataResource.name`, and `MapLayer.name` continue to use the submitted display name or original upload stem.
- Verification: run `cd frontend && pnpm run api:changes:check`; run backend raster import tests.
- Result: Backend tests verify uploaded storage filenames do not include original upload names.

## API-20260628-001 - Domain Schema And Germplasm Database Scaffold

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/data-schema/summary/`, `GET /api/germplasm/accessions/`
- Change type: new endpoint | response fields | permission behavior | mock data
- OpenAPI change: Adds read-only schema summary response for the confirmed customer data categories and a paginated germplasm accession list response. Both endpoints require an authenticated session and `core.browse_data`; errors use the standard `ErrorResponse`.
- Mock examples: `mock/prism/examples/45-domain-schema.json`
- Frontend reason: Data management needs a stable typed source for the new data classification/catalog skeleton and a first query surface for germplasm resources without hand-written DTOs.
- Backend implementation notes: Add scaffold models for standards/ecology/omics domains, include apps in Django settings, expose read-only summary/accession views, and keep existing `DataResource`, import, raster, and catalog behavior unchanged.
- Verification: run `cd frontend && pnpm run generate:api && pnpm run check:api && pnpm run api:changes:check`; run backend model/API tests for the new endpoints and existing catalog smoke tests.
- Result: Verified with direct OpenAPI lint, OpenAPI type generation, API change request check, Prism mock bundle injection, Django check, focused backend endpoint tests, frontend TypeScript checks, and Vite build. `pnpm run check:api` was not run directly because the script contains `rm -rf`; existing catalog smoke coverage was sampled separately, with catalog startup/layer tests passing and `test_data_query.py` failing only during Windows temporary GeoPackage cleanup due locked files.

## API-20260629-001 - Catalog Resource Domain Type Filtering

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/catalog/resources/`, `POST /api/catalog/import/commit/`
- Change type: response fields | request body | status code | mock data
- OpenAPI change: Adds optional `DataResource.domainType`, `GET /api/catalog/resources/?domainType=` filtering, and `400 ImportErrorResponse` examples for missing or invalid import `domainType`. Import commit payload documentation now treats `domainType` as required business classification input and saves it on newly imported table/vector resources.
- Mock examples: `mock/prism/examples/30-catalog-vector.json`
- Frontend reason: The top workspace navigation needs typed geo/non-geo dropdown choices that can synchronize with the left data panel without hand-written DTOs or hidden backend fields.
- Backend implementation notes: Add `DataResource.domain_type`, serialize it as `domainType`, filter resources by valid domain codes, reject missing or invalid import domain codes, store import payload domain types, and default raster catalog sync to `remote_sensing` and scanned gene files to `genome`.
- Verification: run OpenAPI lint, regenerate API types, rebuild Prism mock, run frontend typecheck, Django check, and focused backend domain filter tests.
- Result: Backend and frontend type-level verification passed. Broader catalog tests still hit existing Windows file-lock cleanup failures on GeoPackage/SQLite files, so the domain filter was verified with a focused test class that does not touch those files.

## API-20260630-001 - Built-In Role Permission Baseline

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET/POST /api/groups/`, `POST /api/groups/{groupId}/`
- Change type: permission behavior | mock data | documentation clarification
- OpenAPI change: Documents the five built-in roles (`超级管理员`, `平台管理员`, `科研用户`, `普通用户`, `游客`), protected-role delete/rename restrictions, superadmin-only locked permissions, and the `400 ErrorResponse` cases for protected role changes.
- Mock examples: `mock/prism/examples/10-admin-auth.json`
- Frontend reason: The authorization page needs a simpler operational role model where platform administration and data/system administration are merged, while normal users can still upload and view allowed data.
- Backend implementation notes: Create platform-admin and research-user built-in groups, migrate untouched legacy normal-user defaults to the narrower baseline, protect all built-in role names from delete/rename, keep superadmin permissions fully locked, and preserve manually customized role permissions.
- Verification: run OpenAPI lint, regenerate API types, run API change request check, frontend typecheck, Django check, and focused core permission/API tests.
- Result: Verified with direct OpenAPI lint, OpenAPI type generation, API change request check, Prism mock bundle injection, frontend TypeScript checks, Django system check, and focused core permission/API tests. The broader `test_api.py` file still contains unrelated Windows TOML/path compatibility failures when run as a whole.

## API-20260701-001 - Vector Symbolization Unique Value Contract

- Status: ContractReady
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/layers/`, `POST /api/admin/data/resources/{id}/`
- Change type: response fields | request body | mock data | documentation clarification
- OpenAPI change: Defines `VectorSymbolization`, `VectorRenderer`, `UniqueValueRenderer`, and `UniqueValueSymbolClass` for the existing `symbolization` field while keeping `additionalProperties` compatibility with legacy loose style JSON. The schema documents category value merging through `classes[].values`, `gm-*` platform icon IDs, and the `germplasm.dna-sex-tree.v1` default template metadata.
- Mock examples: `mock/prism/examples/30-catalog-vector.json` adds a germplasm DNA point layer whose `symbolization.renderer` classifies `性别` into female, male, and other categories with tree icons.
- Frontend reason: The map symbolization editor needs typed, documented unique-value rules so business default templates and user edits share one contract instead of ad hoc frontend-only objects.
- Backend implementation notes: No new endpoint or database migration is required; existing JSONField storage and serializers should pass the documented `symbolization` object through unchanged. Admin save-visualization payloads should continue to accept this JSON shape under the existing `core.custom_symbolization` UI permission and existing resource-management permissions.
- Verification: run OpenAPI lint, regenerate API types, rebuild Prism mock, run focused frontend symbolization tests, frontend typecheck, and backend catalog layer serialization tests.
- Result: Pending implementation and verification.

## API-20260704-002 - Vector Export Attribute Table Packaging

- Status: BackendReady
- Owner: Frontend/backend implementer
- Endpoints: `POST /api/catalog/export/`, `POST /api/catalog/export/async/`, `GET /api/catalog/export/jobs/{job_id}/download/`
- Change type: documentation clarification | archive content behavior
- OpenAPI change: Clarifies that vector export ZIP files include the requested spatial file plus a same-name `*-attributes.csv` file generated from `GeoJSONFeatureCollection.features[].properties`; request and response schemas are unchanged.
- Mock examples: N/A; binary ZIP response schema is unchanged.
- Frontend reason: The spatial query result export should provide a directly usable attribute table instead of only a GeoJSON file.
- Backend implementation notes: While packaging each vector item, keep existing GeoJSON/Shapefile output and add a UTF-8 BOM CSV attribute table with one row per feature and stable property-column order.
- Verification: run OpenAPI lint, regenerate API types, rebuild Prism mock, run frontend typecheck, and run focused backend export tests.
- Result: Verified with direct OpenAPI lint, OpenAPI type generation, API change request check, Prism mock bundle injection, frontend TypeScript checks, backend export unit tests, and backend export API integration tests.

## API-20260710-003 - Recommended Vector Symbolization Templates

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/catalog/resources/{id}/visualization-summary/`
- Change type: response fields | schema fields | mock data | documentation clarification
- OpenAPI change: Adds required `recommendedSymbolizations` to `ResourceVisualizationSummaryResponse`, defines `RecommendedSymbolizationTemplate`, and documents `GraduatedRenderer.templateId/businessType` so unique-value and graduated recommended templates share the same metadata contract.
- Mock examples: `mock/prism/examples/30-catalog-vector.json` includes field-survey habitat and importance recommended symbolization examples under the visualization summary response.
- Frontend reason: The symbolization panel needs typed recommended default templates for germplasm, individual, population, community, and field-survey vector resources, while still allowing users to customize the applied style.
- Backend implementation notes: Generate recommendations from the existing visualization summary read path using resource `domainType`, field alias matching, category counts, numeric distributions, and the platform `gm-*` icon whitelist. No new write endpoint or database migration is required.
- Verification: run OpenAPI lint, regenerate API types, run frontend TypeScript checks, run focused frontend symbolization tests, run backend template unit tests, and compile the touched backend modules.
- Result: Verified with direct Redocly lint, direct OpenAPI type generation, frontend TypeScript checks, `src/symbolization.test.ts`, `backend/tests/unit/catalog/test_symbolization_templates.py`, and Python module compilation. `pnpm run check:api` was not run because the script contains `rm -rf`, which conflicts with the workspace deletion policy.

## API-20260713-002 - Raster Package Import And Persistent Jobs

- Status: BackendReady
- Owner: Frontend/backend implementer
- Endpoints: `POST /api/raster/import/preview/`, `POST /api/raster/import/`, `GET /api/raster/jobs/{job_id}/`, `POST /api/raster/render/`, `GET /api/raster/tiles/{dataset_id}/{style_hash}/{z}/{x}/{y}.png`
- Change type: new endpoint | multipart request | response fields | persistence | permission behavior | mock data
- OpenAPI change: Adds server-side raster package preview, multi-file `files + payload` import, DAT/BSQ/BIL/BIP + HDR and VRT dependency semantics, persistent job `stage`, source package metadata, raster kind, resampling, access groups, and display rules.
- Mock examples: `mock/prism/examples/40-raster.json`
- Frontend reason: IMG/VRT/ENVI files must not be parsed as GeoTIFF in the browser; users need GDAL-backed package validation, companion-file upload, RGB band selection, resampling, permissions, and refresh-safe job status.
- Backend implementation notes: Preserve the legacy single-file field, store new packages under UUID directories with a manifest and SHA256, persist sparse task checkpoints and raster styles in the metadata database, publish catalog records in a short transaction, and restrict server-path imports to `raster/original`.
- Verification: regenerate OpenAPI types, rebuild Prism examples, run frontend typecheck/browser tests, Django checks, raster unit/integration tests, and a real GeoTIFF preview/import smoke test.
- Result: Verified with OpenAPI lint and generated types, bundled YAML/HTML API documentation, Prism example rebuild, API change-request validation, Django system check, the applied raster database migration, 113 raster unit/integration tests, frontend TypeScript checks, 162 frontend tests, and a Vite production build. The provided `Tarim_worldview_1.tif` sample was preflighted as GTiff, 512 x 512, 8 bands, EPSG:32645, with the WorldView natural-color 5/3/2 preset. Browser-mode tests could not start because the configured Playwright Chromium executable is not installed. `makemigrations --check` also reports an unrelated pre-existing `core.BackupRun` index-name drift; no raster migration drift was reported.

## API-20260713-003 - Inventory Business Type Groups

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/admin/data/resources/`
- Change type: response field | mock data | documentation clarification
- OpenAPI change: Adds nullable `AdminDataResource.domainType` and clarifies that `inventoryGroups` / `inventoryGroupId` represent user-created custom groups, while “全部数据” and the ten business-type groups are derived system groups.
- Mock examples: `mock/prism/examples/20-admin-dashboard-data.json`
- Frontend reason: The inventory page needs stable automatic grouping by the ten import business types without duplicating those types as manually maintained database groups.
- Backend implementation notes: Serialize `DataResource.domain_type` as `domainType`; no model or migration change is required. Historical blank values remain null and are displayed under “其他类型”.
- Verification: run OpenAPI lint/type generation, API change-request validation, focused backend admin-resource tests, frontend inventory browser tests, and frontend typecheck.
- Result: OpenAPI lint and generated types passed; the API change request and Prism example injection passed; all 17 admin data-resource backend tests passed; frontend formatting, full TypeScript checking, and the production build passed. The browser test could not start because the configured Playwright Chromium executable is not installed.

## API-20260715-001 - Inventory Full Statistics And Group Summaries

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/admin/data/resources/`
- Change type: response fields | aggregate semantics | mock data | documentation clarification
- OpenAPI change: Adds required `summary` and `groupSummaries` to the admin data-resource list response. Both are calculated over the complete filtered and permission-scoped queryset, while `items` remains paginated.
- Mock examples: `mock/prism/examples/20-admin-dashboard-data.json`
- Frontend reason: The inventory page currently compares the full `total` with active/inactive counts derived from only the current page, and business/custom groups are sized from paginated items, making existing data appear missing.
- Backend implementation notes: Aggregate total, status, restricted-access, size, item-count, business-type groups, and custom groups before applying pagination. Keep permissions and filtering identical to the item queryset.
- Verification: run OpenAPI lint/type generation, API change-request validation, focused admin data-resource aggregation tests, frontend typecheck/build, and inventory browser tests when Chromium is available.
- Result: OpenAPI lint and generated types passed; API change-request validation, generated API documentation, and Prism example injection passed; all 19 admin data-resource backend tests passed; frontend TypeScript checking and the production build passed. The inventory browser test could not start because the configured Playwright Chromium executable is not installed.

## API-20260722-002 - Result Artifact Registration And Delivery

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET/POST /api/catalog/results/`, `GET /api/catalog/results/{resultId}/file/`
- Change type: new endpoint | multipart request | permission behavior | binary response
- OpenAPI change: Adds typed result source, result type and draft/published status enums; defines multipart `file + payload` registration, permission-scoped listing, preview and download variants.
- Mock examples: N/A; the page aggregates authenticated live results and retains an explicit empty state.
- Frontend reason: The data import page needs an independent “成果文件” target, and the成果展示 page must combine platform map compositions, platform analysis results and directly imported results without converting files into data resources.
- Backend implementation notes: Store files under `app_data/exports/results/{uuid}/`; allow PNG/JPG/PDF preview, allow CSV/XLSX download only, reuse data-upload permission for registration and专题成果发布 permission for direct publication, and enforce role visibility.
- Verification: OpenAPI generated client updated; five backend integration tests cover draft upload, publish permission, audience visibility, preview/download and invalid category/extension/size; frontend typecheck and browser navigation/import tests are included.
- Result: Backend integration tests and frontend TypeScript checks pass. Browser tests use installed system Chrome when the matching Playwright browser bundle is unavailable.

## API-20260723-001 - Dashboard Business Taxonomy Distribution

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/admin/dashboard/`
- Change type: response fields | aggregate semantics | UI statistics
- OpenAPI change: Extends `AdminDashboardDataOverviewScope` with required `categoryBreakdown` and `unclassifiedCount`, plus typed big-category and leaf-category aggregate schemas.
- Mock examples: `mock/prism/examples/20-admin-dashboard-data.json`
- Frontend reason: The data overview needs to distinguish physical resource formats from the authoritative four-major/fifteen-minor business classification system and display both distributions without mixing their meanings.
- Backend implementation notes: Aggregate the taxonomy over the same permission-scoped queryset used by each “我可见”/“我上传” scope. Return every active taxonomy root and leaf in configured order, including zero-count nodes, while keeping unclassified resources explicit.
- Verification: run OpenAPI lint/type generation, API change-request validation, focused dashboard integration tests, frontend typecheck/tests, and production build.
- Result: Verified with generated OpenAPI types, focused backend dashboard tests, frontend TypeScript checks, browser component tests, and production build.

## API-20260723-002 - Unified Result Permissions And Management

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET/POST /api/catalog/results/`, `GET/POST /api/catalog/results/{resultId}/`, `GET /api/catalog/results/{resultId}/file/`, authenticated user permission responses
- Change type: permission behavior | request schema | response fields | new management endpoint | destructive action | mock data
- OpenAPI change: Replaces borrowed data-resource/map-composition permissions with dedicated result view/import/download/publish/delete permissions; requires imported results to publish immediately with at least one audience role; adds result publish, unpublish and permanent delete actions; returns per-object capabilities, publisher and selectable access groups.
- Mock examples: `mock/prism/examples/55-results.json`
- Frontend reason: Result import must not create drafts without a release path, and the former topic-management page must manage both workbench map compositions and imported result artifacts without conflating their permissions.
- Backend implementation notes: Keep `draft` only as the state for historical or deliberately unpublished artifacts; reject new draft imports; allow owners and platform management subjects to publish/unpublish/delete when their dedicated permission allows it; remove only the explicitly addressed result file during delete and write an operation log.
- Verification: run OpenAPI lint/type generation, API change-request validation, Prism mock build, result artifact and core permission backend tests, result import/management browser tests, frontend typecheck, and production build.
- Result: Verified with OpenAPI lint and generated clients, tracked API change validation, Prism mock injection, Django migration/system checks, 37 focused permission/result backend tests, 33 frontend browser tests, frontend typecheck, and production build. The broader existing core API suite retained 11 unrelated Windows TOML/path separator failures while 83 tests and 2 subtests passed.

## API-20260724-001 - Platform Brand Naming Alignment

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/login/overview/`
- Change type: response value semantics | mock data | documentation clarification
- OpenAPI change: Keeps the existing `LoginOverviewPlatform` schema unchanged while updating the documented English name, abbreviation and edition examples to the approved global platform identity.
- Mock examples: `mock/prism/examples/05-login-overview.json`
- Frontend reason: The former `CAPFED` abbreviation reflected the earlier Central Asia naming and no longer matched the current global Chinese and English platform name shown in the navigation and login interface.
- Backend implementation notes: Return `Global Populus euphratica Forest Ecosystem Conservation Data Sharing Platform`, `GPEDSP` and `GPEDSP · WebGIS Research Edition` from the public login overview without changing authentication, response fields or caching behavior.
- Verification: regenerate/check OpenAPI types, rebuild Prism examples, run API lint and change-request validation, run the focused backend login-overview test, frontend typecheck/browser test and production build.
- Result: Verified with OpenAPI lint and generated clients, Prism bundle/example injection, API change-request validation, the focused Django login-overview test, the focused frontend browser test, TypeScript checks, production build, responsive browser inspection at 1280 px and 1024 px, and a 14-page PDF render review.

## API-20260729-001 - Public Guest Audience Inheritance

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: guest login; catalog resources, layers, workspaces, map compositions and result artifacts read endpoints
- Change type: permission behavior | documentation clarification
- OpenAPI change: Clarifies that selecting the built-in `游客` access role marks an object as public: it remains available through a guest session and is also inherited by every authenticated role.
- Mock examples: N/A; response schemas and example payloads are unchanged.
- Frontend reason: Logging in as a normal or research user must not hide content that is already visible to a guest.
- Backend implementation notes: Resolve the guest group as an additional effective audience for authenticated users across the shared access-filter helpers and the workspace/result/composition querysets. Keep owner and administrator bypass rules unchanged.
- Verification: run OpenAPI lint/type generation and API change-request validation; run focused concurrent guest-session and public-resource inheritance integration tests; verify resource loading through real browser sessions for guest, ordinary, research, platform-admin and superadmin roles.
- Result: Verified with focused backend and frontend browser tests plus real local role-based UI regression.

## API-20260730-003 - Real Non-Geographic Analysis And Query

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/catalog/resources/{id}/nongeo-analysis/`, `POST /api/catalog/resources/{id}/nongeo-query/`
- Change type: new endpoint | request body | response fields | permission behavior
- OpenAPI change: Adds typed field profiles, real row summaries, categorical/numeric distributions, correlation matrices, table previews and paginated/sorted table-query schemas; documents 10,000-row analysis sampling, 1–500 query limits and standard 400/401/403/404 responses.
- Mock examples: N/A; the non-geographic workspace consumes authenticated live resources and has explicit loading/error/empty states.
- Frontend reason: Selecting different table or gene resources must show each resource's own records and statistics instead of shared demo values, with stable pagination and safe sorting for the table view.
- Backend implementation notes: Read SQLite platform tables or supported CSV/TSV/Excel/FASTA/FASTQ/VCF/GFF/GenBank files; require `core.query_data` plus object access; cap direct-file analysis at the smaller of the runtime upload limit and 64 MB; validate SQLite sort fields against the real column allowlist.
- Verification: run OpenAPI lint/type generation and API change tracking; run focused non-geographic integration tests for resource-specific statistics, pagination/sort injection rejection, access permissions and FASTA parsing; run the role-based non-geographic browser flow.
- Result: Verified against the implemented real-data endpoints and focused backend/frontend role-flow tests.

## API-20260730-004 - Maintenance Scan Permission Boundaries

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `POST /api/catalog/scan/`, `POST /api/raster/scan/`
- Change type: permission behavior | status code | concurrency semantics
- OpenAPI change: Documents `catalog.add_dataresource` for catalog scans, `raster.manage_raster_dataset OR catalog.change_dataresource` for raster scans, catalog 409 conflicts and raster active-job reuse; explicitly excludes ordinary browsing users and guests.
- Mock examples: N/A; maintenance scans are authenticated live operations and do not need deterministic Prism payloads.
- Frontend reason: Scan controls must follow the actual import/inventory operator roles and must not be exposed as ordinary resource refresh actions to users who cannot maintain storage.
- Backend implementation notes: Keep catalog scans single-flight with a 409 conflict; reuse an existing queued/running raster scan job in the same process; enforce permissions before scheduling any filesystem discovery.
- Verification: run OpenAPI checks and focused catalog/raster permission and concurrent-scan tests; verify scan actions stay hidden or disabled in guest and ordinary-user browser sessions.
- Result: Verified against the implemented permission guards and concurrency behavior.

## API-20260730-005 - Result File Authenticity And Safe Delivery

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `POST /api/catalog/results/`, `GET /api/catalog/results/{resultId}/file/`
- Change type: validation | permission behavior | binary response headers
- OpenAPI change: Adds the required view permission to direct-publication imports; documents true-content validation for PNG/JPG/JPEG/PDF/CSV/XLSX, trusted server MIME assignment, `nosniff` on all successful file responses and preview-only sandbox CSP/referrer protection.
- Mock examples: N/A; multipart file authenticity and binary security headers are covered by backend integration tests rather than JSON mocks.
- Frontend reason: Renaming an arbitrary file to an allowed extension must not create a published artifact, and browser previews must not execute or leak content under attacker-controlled MIME metadata.
- Backend implementation notes: Decode image content with Pillow, verify PDF boundaries, restrict CSV encodings/NUL content, validate XLSX ZIP structure and expansion limits, then derive MIME server-side; allow previews only for PNG/JPG/JPEG/PDF and require `catalog.download_resultartifact` for artifacts.
- Verification: run OpenAPI generation/checks and focused result-artifact tests for disguised files, corrupt PDF/XLSX/CSV, trusted MIME, nosniff, CSP/referrer headers and preview/download permission separation.
- Result: Verified against the hardened upload and file-delivery implementation and integration coverage.

## API-20260730-006 - Role Second Authorization And Protected Principals

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET/POST /api/groups/`, `POST /api/groups/{groupId}/`, `POST /api/users/`, `POST /api/users/{userId}/*`
- Change type: permission behavior | validation | protected-account semantics
- OpenAPI change: Documents that creating roles and any role update containing `permissions` require `core.manage_feature_permissions` in addition to `core.manage_auth`; records immutable built-in names, locked/hidden superadmin behavior, guest-only role ownership and platform-admin target protection.
- Mock examples: N/A; response shapes are unchanged and the restrictions depend on the authenticated principal.
- Frontend reason: Authentication administrators who can maintain membership must not automatically gain authority to broaden feature permissions, and protected system/management accounts must not expose actions that the backend will reject.
- Backend implementation notes: Reject `permissions` writes without the second authorization; keep all five built-in roles non-deletable/non-renamable; reserve the guest role and account; restrict platform-admin assignment and all mutations of platform-admin targets to superadmins.
- Verification: run OpenAPI and API-change checks, focused core authorization tests, and real browser role flows for superadmin, platform admin, research user, ordinary user and guest.
- Result: Verified against focused backend authorization coverage and the completed 49-case role-based browser regression.

## API-20260730-007 - Same-Origin Default SDK Endpoint

- Status: Verified
- Owner: Frontend implementer
- Endpoints: all generated browser SDK operations
- Change type: client transport metadata | CSP compatibility | deployment safety
- OpenAPI change: Makes `/` the first server entry so generated clients default to the platform origin; keeps the direct local backend and external API server entries as explicit override targets.
- Mock examples: N/A; request and response payloads are unchanged.
- Frontend reason: Regenerating the SDK previously restored `http://localhost:8000` as its default base URL. During browser hot reload, requests could then bypass the platform proxy and be blocked by `connect-src 'self'`, breaking resource, workspace and composition loading.
- Backend implementation notes: No endpoint behavior changes. Browser calls continue through the same-origin `/api` reverse proxy; standalone clients may explicitly select another documented server URL.
- Verification: regenerate and compare the SDK, run API change validation and frontend type checks, then load catalog/workspace requests in a fresh browser session and confirm no CSP violations.
- Result: Verified with a generated client that has no hard-coded localhost base URL and a fresh same-origin browser regression.

## API-20260730-008 - Memory-Safe Query And Export Boundaries

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `POST /api/catalog/resources/{id}/query/`, `POST /api/catalog/export/`, `POST /api/catalog/export/async/`
- Change type: status code | request-size validation | concurrency behavior | binary delivery behavior
- OpenAPI change: Documents 413 for oversized query/export JSON, 503 plus `Retry-After` when the per-process vector-query slot is unavailable, and the 10 MiB export request limit. Successful response schemas remain unchanged.
- Mock examples: N/A; saturation, bounded stream reads and file-response cleanup require backend tests rather than deterministic mock payloads.
- Frontend reason: A stalled 30,000-feature query or large embedded export request previously created several simultaneous GeoDataFrame/JSON/ZIP copies and could exhaust a 4 GB server; clients need explicit backoff and size-limit semantics.
- Backend implementation notes: Limit the production query result count to 5,000; read spatial candidates in fixed chunks; validate geometry in one pass; serialize exports to a temporary path; stream ZIP responses; bound request reads even without `Content-Length`; preserve the existing in-memory export helper only as a compatibility wrapper outside production endpoints.
- Verification: run OpenAPI lint/generation/change checks, focused catalog query/export/body-limit tests, the complete backend suite, frontend typecheck/tests/build and Docker entrypoint/image checks.
- Result: OpenAPI lint/generation/change checks, focused query/export/request-limit tests, complete raster regression, complete frontend tests/typecheck/build and Django system check passed. The complete backend run exposed only three compatibility-message assertions; the original message was restored and the affected parameterized endpoints passed on rerun.

## API-20260731-001 - Bounded And Persistable Admin Runtime Limits

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `POST /api/admin/settings/`
- Change type: request validation | error response | deployment safety
- OpenAPI change: Adds partial update schemas and server-enforced ranges for upload size, query results, raster side length and raster task timeout; documents JSON 500 when the source TOML cannot be atomically replaced.
- Mock examples: N/A; validation boundaries and filesystem replacement failures are covered by focused backend and frontend tests.
- Frontend reason: Editable descriptions submit only the active field, so the page must merge it with current settings before saving and must not advertise values that the server or small-memory deployment cannot safely support.
- Backend implementation notes: Enforce 1–120 MB, 100–10,000 results, 1–12,000 pixels and 10–600 seconds before touching the TOML; keep atomic replacement and require a writable directory mounted at `/config` instead of a single-file bind mount.
- Verification: Run OpenAPI generation/lint/change checks, focused core admin-settings tests, frontend settings tests, typecheck and build.
- Result: Passed. All 384 frontend unit tests, 48 relevant browser tests and all 12 backend admin-settings integration tests passed; TypeScript, OpenAPI lint/generation/change checks, API documentation, Prism bundle generation and the production build passed. A real Chrome session confirmed four selectable basemaps, successful HTTP 200 tile requests from both `img_w` and `cia_w`, visible satellite imagery with Chinese labels after pan/zoom, and a successful switch back to Mapbox. OpenAPI lint retains only six pre-existing unused-component warnings.

## API-20260802-001 - One-GiB Disk-Backed Upload Ceiling

- Status: Verified
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/bootstrap/`, `GET /api/admin/settings/`, `POST /api/admin/settings/`, raster/vector/table/result/map-composition upload endpoints
- Change type: request validation | response constraint | deployment safety
- OpenAPI change: Raises the server-enforced `uploadMaxMb` maximum from 120 to 1024 MB and documents lower workflow-specific memory-safety limits; response shapes and status codes are unchanged.
- Mock examples: N/A; numeric boundaries, invalid hot-edited upload-limit fallback and disk-backed server limits are covered by focused tests.
- Frontend reason: Large GeoTIFF interpretation results can exceed 120 MB, while the small-memory production server must not expose GeoPandas or table parsers to 1 GiB in-memory workloads. The browser rejects table and vector files above their 16 MB and 120 MB parser-specific limits before upload.
- Backend implementation notes: Reuse one 1–1024 MB constant in startup config, runtime TOML reads and admin validation; give Waitress a 1152 MiB multipart ceiling and 720-second channel timeout; retain Django 10 MiB request/2 MiB file-memory thresholds; cap vector imports at `min(uploadMaxMb, 120)`, keep the existing 16 MB table parser limit, and preserve the former global protection for in-memory map-composition decoding with an independent 128 MB PNG ceiling. Deployment samples remain at the safe 64 MB default, and the mounted production TOML must be changed explicitly after the new image passes health checks.
- Verification: Run OpenAPI lint/generation/change checks, focused config/admin/vector/entrypoint tests, the admin browser regression, frontend typecheck and production build.
- Result: Passed. All 583 backend tests, all 305 frontend unit tests and all 43 admin browser tests passed; OpenAPI generation/lint/change tracking, generated-client comparison, API documentation and Prism bundle generation passed; TypeScript, focused frontend lint/format and the production build passed. OpenAPI lint retains only six pre-existing unused-component warnings. The repository-wide frontend format check still reports 139 pre-existing files outside this change, including untracked `.playwright-cli` records; the three edited frontend files pass focused formatting and lint checks.

## API-20260806-001 - Tianditu Imagery Default Basemap

- Status: BackendReady
- Owner: Frontend/backend implementer
- Endpoints: `GET /api/bootstrap/`, `GET /api/admin/settings/`, `POST /api/admin/settings/`
- Change type: accepted configuration value | response enum documentation
- OpenAPI change: Extends `MapConfig.defaultBasemap` with `tianditu-imagery` for the Tianditu spherical-Mercator `img_w + cia_w` imagery and Chinese-label combination; response fields, authentication and status codes are unchanged.
- Mock examples: N/A; existing `satellite` examples remain valid and the new accepted value is covered by focused frontend catalog and backend settings tests.
- Frontend reason: The geographic workbench now exposes Tianditu imagery as the fourth formal basemap and administrators need to select the same canonical ID as the platform default.
- Backend implementation notes: Accept and persist only the canonical `tianditu-imagery` value through the existing TOML-backed settings path; reuse the existing public Tianditu browser Key and do not add a proxy, credential field or database migration.
- Verification: Run OpenAPI lint/generation/change checks, focused frontend basemap/provider/browser tests, the focused backend settings test, TypeScript and the production build, then exercise the switch in a real browser.
- Result: Pending final verification.


## API-20260918-001 — 项目标签、公开内容与布局保存

- Status: Verified；后端 601 项 + 52 子测试、前端 398 单元/156 浏览器、构建与契约通过；明细见 `platform-upgrade-acceptance.md`。
- Owner: 本任务顺序承担契约、后端、前端与验证，完成跨层交接。
- Endpoints: 新增 `/api/projects/`、`/api/content/`；项目范围参数覆盖业务 API；默认项目资源、查询、渲染和已发布成果支持匿名阅读；地图出图稿保存新增 expectedUpdatedAt。
- Contract: `projectTagId` 明确区别于地图工程 projectId；all 只读；ProjectTagList 返回 items/assignableItems 与管理能力；文章 revision、封面/图注/附件操作；文件链接带标签参数。OpenAPI 同步参数、公开 security、错误和响应。
- Frontend: 顶部项目切换与管理、六方向科普和新闻、工作台默认入口、拖拽制图保存与冲突反馈。DTO 由 `frontend/src/api/generated/` 生成。
- Backend: 项目模型、范围 manager、外键/M2M/快照约束、默认公开与私有成员授权；原功能权限保留；匿名 render 任务绑定会话；任务合并按项目，启动扫描默认作用域；内容媒体跟随发布状态。
- Mock: `mock/prism/examples/90-platform-upgrade.json`；Prism bundle 从规范重新生成。
- Validation: 匿名/成员/管理员/超管、跨项目对象与任务、撤权、默认保护、附件事务、版本冲突，以及 OpenAPI 生成/比较/变更检查/文档/Mock。


## API-20260918-002 — 分类与项目授权复核

- Status: Verified；后端 604 项/52 子测试、前端 401 单元/156 浏览器、构建及契约通过。
- Owner: 本任务顺序完成契约、后端、前端交接。
- Endpoints: catalog/standards 资源、工程、成果及导入下载接口；projects/assignments；content/articles。
- Contract: 数据分类改 spatial/non_spatial；资源依据解析后的空间类型与坐标信息自动归类。AdminDataResource 返回 projectTagId。项目成员关系是业务对象访问范围，角色只负责操作权限，历史 accessGroupIds/audienceGroupIds 保留存储兼容但不授权或限制对象阅读。草稿仍限作者或项目内管理员。仅超管维护和分配标签；默认标签自动可读。科普请求固定默认项目 1，禁止创建私有科普；新闻保持项目隔离。
- Frontend reason: 去除胡杨分类和角色共享误导，展示对象所属标签、创建目标标签；切项目科普保持可见。
- Mock: mock/prism/examples/90-platform-upgrade.json 和分类示例随新结构更新。
- Verification: 成员/非成员/超管的列表、详情、查询、工程与成果文件；新用户默认、撤权、切项目科普；真实退出跳转与默认底图。


## API-20260918-003 - 上传显式指定所属项目标签

- Status: Verified
- Owner: 本任务按契约、后端、前端、测试顺序实施。
- Endpoints: POST /api/catalog/import/commit/、POST /api/catalog/vector-import/commit/、POST /api/raster/import/、POST /api/catalog/results/
- Change type: required request header; project authorization
- OpenAPI change: X-Project-Id 改为必填，记录缺失/空值/all 的 400 与未授权项目的 404；补齐上传错误响应示例。
- Mock examples: mock/prism/examples/30-catalog-vector.json、40-raster.json、90-platform-upgrade.json
- Frontend reason: 上传表单必须直接指定归属，预检、提交与任务查询不能被顶部项目覆盖；库存可按标签查看。
- Backend implementation notes: 中间件对四个上传 POST 检查显式请求头，复用既有项目成员鉴权、存储上下文和后台任务项目持久化；没有数据库迁移。
- Verification: 后端项目权限/导入/成果/栅格任务回归；客户端两个上传传输分支；表单与库存浏览器验证；真实超管和刘洋账号。
- Result: 后端 194 passed + 13 subtests、前端 399 单元 + 66 浏览器；构建、API 生成/校验/文档/Mock 通过。真实上传到管道院，默认项目不可见，库存按项目显示，临时资源与独立验证会话已清理。

- 表格提交、矢量提交、栅格提交及成果导入的 POST 必须带 `X-Project-Id`，不再允许静默缺省；缺失、空值或 all 返回 400。未登录仍返回 401，未授权或不存在的目标返回 404。
- 上传页面独立提供必填“所属项目标签”，初始为默认（ID=1），用户在选择文件前确定标签。表单选择优先于顶部浏览项目；预检、校验、重名检查、提交和后台任务轮询保持同一项目。
- 标签选项来自 GET /api/projects/ 的 items；超管能选所有标签，普通用户只能选默认及本人被授权的有效标签。服务端每次重新验证权限，撤权立即生效。
- 每份数据仍属于一个项目；“默认”是最低初始归属，不给私有数据额外添加公共标签。数据、关联图层和导入文件均按所选项目落库/落盘。
- 存量数据增加独立项目列、详情归属和项目筛选；既有数据/工程/文件的归属保留。用户项目分配在项目管理完成，资料夹不授予项目访问权限。
- 受影响接口：POST /api/catalog/import/commit/、/api/catalog/vector-import/commit/、/api/raster/import/、/api/catalog/results/。Mock 示例：mock/prism/examples/90-platform-upgrade.json。前端生成类型位于 frontend/src/api/generated/。
- 验收：默认账号、多个标签成员与超管的选项；顶部项目不同于上传目标；跨项目列表/文件拒绝；上传期间撤权；缺失标签拒绝；异步栅格任务保持归属。

## API-20260918-004 - 单项目操作与平台公共内容

- Status: Verified
- Owner: Full-stack implementer; contract → backend → frontend → testing handoff
- Endpoints: 项目范围覆盖的业务 API、`/api/projects/*`、`/api/content/*`
- Change type: project validation | public content permissions | project name
- OpenAPI change: 业务 API 读写仅接受一个项目，`all` 返回 400；内容接口与附件忽略项目 header/query，已发布内容平台公开，草稿、下架和维护仍受内容管理权限约束。内置项目显示为“公开”。
- Mock examples: `30-catalog-vector.json`, `40-raster.json`, `90-platform-upgrade.json`
- Frontend reason: 项目管理归入后台，用户每次在单个项目操作，团队动态与科普均不依赖业务项目成员关系。
- Backend implementation notes: 保留内置 ID=1/code=default 和业务文件路径；迁移文章/附件到项目 1，保留正文、状态、物理文件地址并处理 seed_key 冲突；数据库约束禁止新建私有内容。
- Verification: 业务 all 拒绝、权限隔离、公共内容状态/文件权限、真实历史迁移、旧会话恢复、后台路由权限、浏览器与构建/API 检查。
- Result: 完整后端 654 passed + 52 subtests、前端 399 单元 + 83 浏览器；迁移、构建、契约与生成检查通过。超管/刘洋/匿名真实页面验收通过，13 篇内容及 22 个附件保留。详见 2026-09-18-public-project-navigation-acceptance.md。

## API-20260918-005 - 制图底图不得静默替换为简化背景

- Status: Verified
- Owner: Full-stack implementer; contract → backend → frontend → testing
- Endpoints: `GET /api/map/thumbnail-tiles/{z}/{x}/{y}.png`
- Change type: optional query parameter | error response | rendering correctness
- OpenAPI change: 新增 purpose=thumbnail/export；export 模式仅返回真实瓦片或缓存，上游失败返回 503/no-store/Retry-After: 2，非法 purpose 返回 400。
- Mock examples: `90-platform-upgrade.json` 的制图底图 503 示例。
- Frontend reason: 缩略图接口上游失败时生成简化世界地图并返回 200，制图误认为底图完整并缓存，主图与低层级鹰眼表现不一致。
- Backend implementation notes: 普通缩略图行为保留；制图使用严格模式和 10 秒上游超时，缓存目录不变，连接错误不暴露凭证。
- Verification: 缓存命中、上游失败拒绝简化替代、失败后恢复、参数验证；真实浏览器预览及 300 DPI 导出、故障注入、构建与契约检查。
- Result: 后端 9 项瓦片回归、前端 399 项单元测试及构建/契约检查通过。真实工程预览与 3508×2480 输出显示 Mapbox 影像；503 故障注入成功阻止错误出图。见 2026-09-18-composition-basemap-fix.md。

## 2026-09-18 A01–A14 审核整改契约交接

本轮由同一执行者依次承担契约、后端、前端和验收职责。先更新 OpenAPI 与生成类型，再实现后端和前端；不修改 R01–R05 暂缓事项。当前规则见 current-platform-rules.md。

工程列表增加 q/limit/offset 和 total，仅返回 WorkspaceSceneSummary；详情返回 snapshot。普通/后台工程更新必须传 expectedUpdatedAt（删除除外），冲突 409。发布不再要求 audienceGroupIds，旧角色字段仅作为历史元数据。附件上传为 24 小时暂存，上传者独占预览；保存用 commitAssetIds 与 revision 同步提交，DELETE assets/{id} 撤销暂存附件。底图代理增加受控 basemap/labels 参数和服务商层级上限。非法 JSON、字段类型和日历日期返回标准 400。Mock：90-platform-upgrade.json、30-catalog-vector.json。

验证要求：过期保存不落库；暂存附件匿名不可读；取消与过期清理；跨项目不可读写；摘要不含快照；各底图不互相替换；独立目录恢复校验。

## API-20260918-006 - 审核整改：工程版本、分页、暂存附件与底图

- Status: Verified
- Owner: Single full-stack implementer, contract → backend → frontend → verification
- Endpoints: `/api/catalog/workspaces/*`, `/api/admin/workspaces/*`, `/api/content/*`, `/api/catalog/map-compositions/*`, `/api/map/thumbnail-tiles/*`
- Change type: concurrency | pagination | attachment staging | basemap selection | semantic cleanup
- OpenAPI change: 工程列表摘要分页；更新 expectedUpdatedAt 与 409；附件 pending/commitAssetIds/DELETE；底图 basemap/labels；历史角色字段废弃说明；分类示例 spatial/non_spatial。
- Mock examples: `30-catalog-vector.json`, `90-platform-upgrade.json`
- Frontend reason: 防止覆盖编辑、提前公开附件、错误底图及大快照反复加载；界面按单项目规则提供功能。
- Backend implementation notes: 工程条件更新适用于 SQLite；附件提交与文章 revision 原子写入；暂存附件上传者独占且 24 小时过期；底图代理仅接受固定标识。备份已在迁移前完成独立恢复核验。
- Verification: 全量测试、隔离备份恢复、真实浏览器制图、输入与权限回归；详见本轮验收文档。
- Result: 后端 673 项及 52 子测试通过；工程冲突、摘要分页、暂存附件、非法输入和底图选源回归通过。实际 Mapbox 影像预览、300 DPI 导出、街道底图快照恢复、503 故障注入通过，现有草稿未改变。前端最终结果及备份恢复记录见 2026-09-18-a-items-acceptance.md。

## API-20260919-001 - 通用计算中心

- Status: Verified
- Owner: Full-stack implementer; contract → backend → frontend → testing
- Endpoints: `/api/compute/*`
- Change type: new algorithm registry | durable tasks | result adapters
- OpenAPI change: 算法分类、算法/版本/包、运行环境、数据选择、预检、任务、下载/预览/异步入库。公开算法复用，输入/结果同项目。
- Mock examples: `95-compute.json`
- Frontend reason: 管理员可按统一规范新增算法，页面由版本清单生成，不增加专用接口。
- Backend implementation notes: 上传包不在Web进程执行。独立worker只接受Linux容器，草稿须隔离试运行成功才能发布。复用上传权限 catalog.add_dataresource；版本与任务元信息独立于DataResource。
- Verification: 三类样例数值检查、参数与权限、任务取消/恢复、队列配额和幂等入库、浏览器动态表单；真实Linux容器执行、隔离限制、实际worker和浏览器完整操作链路均已验收。
- Result: 本机应用、数据库、WSL2/Docker和worker已上线；最终后端701项及52子测试通过，额外5项真实容器验收通过；前端407单元和181浏览器回归通过，真实页面注册上传第四个算法、计算、下载、入库、项目权限及子系统重启恢复通过。四个示例已发布，旧数据不变，详细证据见 2026-09-19-compute-deployment.md。

## API-20260920-002 - 删除无任务历史的算法登记

- Status: Verified
- Owner: Full-stack implementer; contract → backend → frontend → testing
- Endpoint: `DELETE /api/compute/algorithms/{algorithmId}/`
- Change type: new management operation
- OpenAPI change: 增加删除算法登记接口；仅允许删除没有计算任务历史的算法，同时清理其不可变版本包；已有任务历史返回 409，必须归档停用。
- Frontend reason: 算法管理页补充删除操作和风险提示，避免用户只能停用而无法清理误登记算法。
- Backend implementation notes: 复用 `compute.manage_algorithms` 与显式 `X-Project-Id` 校验，删除前检查任务引用并保留任务历史保护。
- Mock examples: `95-compute.json`
- Verification: 后端删除/保护回归、前端类型生成和算法管理页面测试。
- Result: 后端计算集成测试 23 项通过；前端单元测试 405 项、类型检查、静态检查和生产构建通过。

## API-20260921-002 · 智能体附件、联网检索与思考回放

- Status: Proposed
- Owner: Frontend contract and backend agent implementation handoff
- Endpoints: `POST /api/agent/attachments/`, `/api/agent/conversations/{conversationId}/runs/`, `/api/agent/bootstrap/`, `/api/agent/admin/`
- Change type: multimodal attachment | optional internet retrieval | durable reasoning metadata
- OpenAPI change: 增加 `AgentAttachment` 上传响应；运行提交接受 `attachmentIds` 与 `internetEnabled`；运行返回 `attachments`、`thinkingText`、`thinkingDurationMs`；模型返回 `supportsVision`；bootstrap/policy 增加附件和联网开关及大小/数量限制。
- Frontend reason: 用户需要上传文档和图片，让已探测支持视觉的模型分析；管理员需要调整上下文、生成、附件和联网参数；深度思考生成中展开显示，完成后可在历史会话恢复摘要与耗时。
- Mock examples: `mock/prism/examples/96-agent.json` 增加附件上传、联网运行与思考回放字段。
- Backend implementation notes: 附件保存必须使用 TOML 数据根、当前用户/项目 ACL 和大小/MIME 校验；运行时重新授权 attachmentIds；互联网检索仅使用受控公共 HTTP 适配器并记录来源；thinkingText 只能来自模型实际 reasoning 字段，禁止伪造。
- Verification: 上传越权/大小/MIME、文档提取、真实视觉模型探测、联网关闭时拒绝、运行历史思考恢复、前端生成/构建/API 契约检查。


## API-20260920-001 · 平台品牌文档同步

- Status: Verified
- Endpoints: `GET /api/bootstrap/`, `GET /api/login/overview/`, `GET/PATCH /api/admin/system-settings/`.
- OpenAPI change: 仅将标题、品牌描述和示例同步为时空智能服务平台 / STISP；响应结构、状态码及权限不变。
- Frontend reason: 清理旧平台显示名称，保持契约、mock 与已运行的平台一致。
- Backend implementation notes: 当前品牌常量已生效，不修改后端行为及历史配置名称兼容。
- Verification: 重新生成 SDK/API 文档和 Prism mock，并检查契约与前端类型一致性。

## API-20260920-002 · 智能体模块

- Status: Implemented
- Owner: Single full-stack implementer; contract → generated types → backend → frontend → verification.
- Endpoints: `/api/agent/bootstrap/`, `/api/agent/conversations/`, `/api/agent/conversations/{conversationId}/`, `/api/agent/conversations/{conversationId}/runs/`, `/api/agent/runs/{runId}/`, `/api/agent/runs/{runId}/cancel/`, `/api/agent/resources/`, `/api/agent/admin/`.
- OpenAPI change: 增加模型能力、会话、幂等任务、事件轮询、只读证据、超管可见范围和额度策略。
- Frontend reason: 智能预警替换为智能体，提供模型对话和数据智能体。
- Mock examples: `96-agent.json`; deterministic model mock via mock_agent_model command.
- Backend implementation notes: 独立 worker；每次请求与每个工具步骤复核用户、项目和资源授权；模型端点由 TOML 注册。
- Verification: Mock 流式、取消、幂等、恢复、越权/撤权、统计口径；上下文策略和深度思考事件；前端权限、项目切换；服务器真实模型候选验收。

本模块继续增加科研工作流接口：`POST /api/agent/workflows/`、`GET /api/agent/workflows/{workflowId}/`、`POST /api/agent/workflows/{workflowId}/cancel/`。工作流使用独立持久化表、步骤和 checkpoint，默认只生成计划；算子调用必须由服务端策略、算法 manifest 和计算中心共同放行。前端生成类型已由 OpenAPI 重新生成，取消接口路径与 Django URL 保持一致。Mock 服务器暂不执行真实工作流，后端使用合成资源和 worker 集成测试验证状态机、幂等、取消和重启恢复。

## API-20260921-001 · 数据可见性、GPU 监控与智能体稳态修复

- Status: Verified
- Endpoints: `/api/admin/dashboard/server/`, `/api/admin/data/resources/{resourceId}/`
- OpenAPI change: 服务器快照增加可选 GPU 单卡/多卡明细；后台数据资源增加 `ownerOnly` 响应和更新字段；智能体 `maxSteps` 上限由 8 提高到 64。
- Frontend reason: 服务器信息展示 GPU；上传数据默认项目成员可见并可在存量数据中切换为仅上传者；后台下拉补齐算法与计算管理；智能体恢复历史会话。
- Backend implementation notes: `DataResource.owner_only` 默认 false，由后端权限过滤强制执行；上传者和超级管理员可见，平台管理员仍受该隐私边界约束。GPU 仅读取主机已有 `nvidia-smi`，CPU-only 主机省略卡片。Qwen 响应兼容隐藏思考块、Markdown JSON 包裹和扁平化参数，并在协议纠正时反馈安全的参数错误。
- Mock examples: `mock/prism/examples/97-data-visibility-gpu-agent.json`，包含 `ownerOnly` 请求/响应和单卡/多卡快照。
- Verification: 数据资源跨用户/项目权限回归（含平台管理员、图层和计算输入）、GPU 快照单卡/多卡解析、智能体协议解析和 maxSteps 迁移校验；前端类型检查与构建；服务器公网 Qwen 默认数据分析提示词。

## API-20260922-001 - 智能体参数与算法排序
- Status: Verified
- Owner: Codex（契约、前后端和验证）
- Endpoints: `/api/agent/admin/`、`/api/agent/runs/{runId}/`、`/api/compute/algorithms/`、`/api/compute/templates/{templateId}/`
- Change type: additive policy/run fields; stable list ordering; new templates
- OpenAPI change: AgentPolicy新增输入token预算和思考强度，生成上限32768；AgentRun新增实际参数和用量。
- Mock examples: 通过HTTP模拟模型验证真实请求，旧运行样例可省略新增可选字段。
- Frontend reason: 显示实际生效参数和用量；算法按分类排序值、分类名称、算法名称、ID稳定分页。
- Backend implementation notes: 完整请求通过/tokenize计数，/v1/models核实实际窗口；模板5为NDWI、6为矢量面积周长。
- Verification: 参数保存至HTTP请求、截断缓存、上下文边界、算法数值、排序、生成类型及浏览器验证。
- Result: 后端62项、前端406项测试通过；本地及正式浏览器参数保存和回答通过；真实模型65536窗口/16384生成，两个算法数值验收并发布。见docs/releases/0.1.13.md及同SHA服务器回执。

## API-20260924-001 - 任务预算与角色额度

- Status: Verified
- Owner: Codex, contract/backend/frontend sequential handoff
- Endpoints: /api/agent/admin/; /api/agent/bootstrap/; /api/agent/conversations/{id}/runs/
- Change type: additive policy, request and usage fields
- OpenAPI change: AgentBudget schemas; AgentPolicy/Bootstrap/RunInput/GenerationParameters
- Mock examples: tests/integration/test_agent_budgets.py HTTP model fixtures
- Frontend reason: select a task budget and show permitted/default/actual usage separately
- Backend implementation notes: persisted snapshot and server-authenticated role ceilings
- Verification: 86 backend tests; 409 frontend tests; local browser save and real HTTP submission
- Result: policy edits reach model requests; standard users cannot request superadmin limits


- 管理策略新增 taskBudgetsEnabled、defaultBudgetProfile、budgetProfiles、budgetLimits；默认关闭，部署时经管理员保存开启。
- bootstrap 返回当前用户预算选项；提交可选 budgetProfile/maxOutputTokens，由后端身份决定上限；任务保存生效参数快照，幂等键比较预算请求。
- 运行参数增加实际服务窗口、方案、时限、最近生成量和调用次数；累计生成量跨调用求和。
- 提交长度按当前用户额度检查，完整请求仍由实际分词校验。附件提取按额度扩大，不以文件字节数充当 token。
- 本任务按契约→后端→前端顺序完成跨模块交接。HTTP 模型样例使用 tests/integration/test_agent_budgets.py，验证管理员两次修改均传入真实 HTTP 请求。

## 2026-09-25 本人功能与科研用户申请
- 新增 GET /api/auth/access/ 和 POST /api/auth/research-application/：本人功能清单、升级差异、申请状态及重提。
- 个人权限目录只返回有效项；角色申请列表及审核限定超级管理员。前后端本次共同实现，验证包含越权、重复申请及审批后权限变化。
## 2026-09-29 知识库和科研编排闭环

- 新增知识条目检索、详情、维护和条件核查接口，契约为 KnowledgeEntry/KnowledgeEntryInput/KnowledgeCheckResult；当前项目与公共已发布知识明确分离。使用真实种子及集成测试校验，不新增虚构业务项目。
- 新增智能体关联计算状态、工作流列表和计划确认接口，扩展工作流计划哈希、明确输入、自动入库选项与实际结果资源 ID。前端消费生成类型，后端重查账号/项目/计算/写入授权。
- 实现与验证在本轮完成；源码、类型和对应后端/浏览器测试共同交付。服务器实际验收另行记录。


- Mock examples: `mock/prism/examples/98-knowledge-workflow.json`；知识样例来自已核查的种子条目，编排和关联任务默认返回空列表。
- ComputeManifest 可选 `agent.enabled` 控制算法是否接受智能体调用；未配置仍沿用发布状态、平台策略与权限约束。
- 修正原有 mock 构建失败：移除误把具体资源 ID 写作路由、且与 `20-admin-dashboard-data.json` 重复的资源更新样例，统一使用契约中的 `{id}` 路由及现有响应。

## API-20261009-001 - 聊天计算计划与临时地图结果

- Status: BackendReady
- Owner: Root契约；executor后端；compute_flow_frontend前端。
- Endpoints: /api/agent/runs/{runId}/compute-intent/; /api/compute/outputs/{outputId}/map-preview/; map-preview/image/。
- Change type: 持久参数交互与真实执行闭环。
- OpenAPI change: AgentRun.computeIntent、计划操作与ComputeMapPreview。
- Mock examples: mock/prism/examples/100-agent-compute-intent.json。
- Frontend reason: 波段选择、真实进度、预览和入库。
- Backend implementation notes: 本人/项目/输入授权、计划修订校验、幂等与后端受限PNG渲染。
- Verification: 参数提取、目标切换、执行证据、错任务、恢复、撤权、地图和真实数值。
- Result: 待本地与候选验收。

## API-20261010-003 - 双Demo持久判断与多阶段输入

- Status: BackendReady
- Owner: Root契约与序列化；backend多阶段编排；frontend展示与地图。
- Endpoints: /api/agent/workflows/; /api/agent/workflows/{workflowId}/; /confirm/。
- Change type: 新增可空 step.decision，新增场景类型 ecology_investigation / geology_correction；inputs按角色绑定，knowledgeSelection沿用知识分区选择协议。
- OpenAPI change: AgentWorkflowDecision绑定实际资源、知识修订、输出与任务引用；maxResources可配置上限12，默认仍3。
- Mock examples: 既有98-knowledge-workflow空历史样例保持；新字段由 backend/tests/integration/test_demo_workflow.py、test_dual_demo_workflow.py 与 DemoWorkflow.browser.test.tsx 验证真实序列化及可空兼容。
- Frontend reason: 展示发现、依据、行动、真实结果及模型模式；支持角色明确选择、历史恢复、矢量结果和多图层地图对比。
- Backend implementation notes: plan固定输入修订和算法校验和，实际输出入库后接下一阶段；人工分析批准与产物质量批准分开。参考图和设错清单仅科研目录独立验收。
- Verification: 模型结构响应、假引用/假修改拒绝、恢复/取消/撤权/质量审核、多阶段结果衔接；实际算法数值与本机真实任务分别记录。
- Result: 本机演示验证记录见 docs/dual-demo-20261010.md；服务器部署另行安排。

## API-20261012-002 - 工作流报告文件与可恢复暂停

- Status: BackendReady
- Owner: Root契约；workflow_report_backend报告；workflow_pause_backend控制；workflow_frontend界面。
- Endpoints: /api/agent/workflows/{workflowId}/pause/、resume/、report/、report/preview/、report/download/、report/import/。
- Change type: 新增持久Markdown文件与暂停控制，AgentWorkflow新增paused状态及可选pauseRequested/pausedFrom。
- OpenAPI change: AgentWorkflowReport、AgentWorkflowReportPreview；下载text/markdown。
- Mock examples: 后端报告/暂停集成测试与前端DemoWorkflow/ResearchChatDemo真实字段fixtures；旧98样例可省略可选字段。
- Frontend reason: 完成过程收起、末尾统一成果、在线预览下载入库、确认暂停与继续。
- Backend implementation notes: 本人/单项目/输入/真实关联任务权限重查；报告文件SHA与幂等登记；暂停保留taskId和人工审核。
- Verification: 持久文件预览/下载一致、CSV/地图动作、入库幂等/撤权、暂停安全点/恢复不重复提交、刷新恢复。
- Result: 相关后端257项、最终暂停/准备25项、最终报告22项及前端相关浏览器验证通过；两个已有Demo的真实报告预览/下载/幂等入库通过。服务器发布见同SHA独立验收回执。

## API-20261014-003 - 地质成果建议选择与批准后修正

- Status: BackendReady
- Owner: Root契约、案例、地图与报告；geology_review_workflow_v2后端；compute_tasks_layout_v2前端审核。
- Endpoints: /api/agent/workflows/、/api/agent/workflows/{workflowId}/、/confirm/、/api/agent/research-demos/。
- Change type: 新增geology_map_review场景，AgentWorkflow可选modificationReview；confirm新增selectedSuggestionIds；公开判断可选knowledgeQuery仅知识查询阶段使用。
- OpenAPI change: AgentModificationReview、AgentModificationSuggestion固定真实问题、图斑、实际知识修订、WGS84范围与批准子集；旧场景字段与行为保持。
- Mock examples: 新地质工作流与批准范围后端集成测试、GeologyReviewStory前端fixtures；历史空样例可省略新可选字段。
- Frontend reason: 观众可看短判断故事、逐项选择建议、查知识/地图范围，并在刷新后恢复批准和任务状态。
- Backend implementation notes: 模型形成检索意图后真实搜索；编辑前强制review_modifications。planHash及proposalHash绑定实际问题/输入/版本，后端只接收选择而非编辑坐标；拒绝零编辑、漂移重确认，结果返回模型复核。
- Verification: 真检索与引用、批准子集/拒绝/漂移/权限/恢复、实际修改和统计一致、位置变化与正常区域保护。
- Result: 本机后端新模块组合73项、审批前端及相关回归通过；契约生成、类型一致和文档检查通过。真实模型、隔离算法、地图和发布状态分别记录于本轮服务器验收回执。

## API-20261103-001 - 工程、专题及单计算输出邀请分享

- Status: BackendReady
- Owner: roles_monitor 后端/契约；map_panels_legends 分享与通知前端。
- Endpoints: POST /api/sharing/check/；GET/POST /api/sharing/invitations/；POST .../{invitationId}/respond/、read/；GET .../{invitationId}/open/。
- Change type: 精确用户名预检、持久待接受邀请、个人跨有权项目收发通知及单对象只读打开。
- OpenAPI change: ShareKind/Person/Target/CheckRequest/CreateRequest/CheckResponse/Invitation/List/ResponseRequest/OpenResponse；计算打开复用ComputeOutput，绝不返回整任务。
- Mock examples: frontend/src/sharing/sharingTestFixtures.ts、Sharing.browser.test.tsx、SharedOutputDrawer.browser.test.tsx及backend/tests/integration/catalog/test_sharing.py、test_share_contention.py中的隔离测试样例。
- Frontend reason: 工程、专题、计算结果可输入准确用户名发邀请，收件人接受/拒绝，分享者收到决定；计算输出独立预览/下载，不暴露兄弟输出。
- Backend implementation notes: 创建限原owner或既有有权管理员；不授项目、功能或owner_only权限。预检/创建/接受/每次打开均重验双方与底层依赖。pending/accepted同对象去重，提交和响应幂等；跨项目通知只返回本人且仍有权项目。接受仅授对象只读，下载/入库各自核权。
- Verification: 精确账号、自分享拒绝、账号停用/项目/功能/私有依赖失权、重复发送响应、拒绝无授权、单输出隔离、刷新及通知已读、对象失效反馈。
- Result: 后端62项定向与计算/专题回归通过，含真实文件预览下载及隔离WAL并发；Django检查与迁移一致性通过。仅增加ShareInvitation新表，未写本机业务数据。前端、浏览器及发布验收另计。

## API-20261103-002 - 用户公开项目范围与科研历史轻量读取

- Status: BackendReady
- Owner: roles_monitor 项目权限、后台UI及统一契约；Root 工作流摘要和场景读取；agent_layout_modes 普通智能体页面。
- Endpoints: GET /api/projects/；GET/POST /api/projects/assignments/{userId}/；GET /api/agent/workflows/；GET /api/agent/research-demos/。
- Change type: 默认兼容的按用户公开访问开关、授权默认项目、轻量历史分页与按需场景预设。
- OpenAPI change: ProjectAssignment.allowPublicProject（省略保留）；ProjectTagList.defaultProjectId；AgentWorkflowSummary/List和AgentResearchDemoSummaryList；view=summary与筛选分页查询。
- Mock examples: backend/tests/integration/test_project_public_policy.py、工作流摘要集成测试及frontend/src/projects/ProjectContext.browser.test.tsx使用隔离QA数据；保留原有无参数完整列表样例。
- Frontend reason: 超管可让指定用户仅访问所分配项目；首次加载不误选公开；历史与场景入口按需取详情，减少页面等待。
- Backend implementation notes: 默认true保留旧用户和游客，超管全部可见；业务API、worker、公开知识复用与分享重验同一范围，已有历史不删除。摘要只限本人当前项目，不带大字段，详情另验数据权限。平台公共图文独立于业务项目。
- Verification: 未授权账号不得改策略；禁公开后直接资源/历史/分享失败；默认项目一致、游客保持；摘要分页/类型/项目/本人隔离，刷新后恢复与按需读取。
- Result: 定向自动化与类型生成结果随本轮交付记录，服务器生效以同提交发布回执为准。

## API-20261103-003 - 通用地质推理：任务资料上传与字段确认

- Status: BackendReady
- Owner: codex/agent-generic-workflow（契约、后端与前端同一任务）。
- Endpoints: GET/POST /api/agent/workflow-uploads/；DELETE /api/agent/workflow-uploads/{uploadId}/；POST /api/agent/workflows/；POST /api/agent/workflows/{workflowId}/confirm/；GET /api/agent/workflows/{workflowId}/。
- Change type: 新增任务资料上传、识别与删除；新增 geology_generic 场景与 uploadBatchId；confirm 新增 fieldMapping；plan 新增 fieldMappingReview。
- OpenAPI change: AgentWorkflowUpload、AgentWorkflowUploadList、AgentWorkflowUploadProfile、AgentWorkflowUploadField、AgentFieldMappingReview、AgentFieldMappingRole、AgentFieldMappingTarget；AgentWorkflowInput.uploadBatchId；AgentWorkflowConfirmation.fieldMapping。原有场景的字段与行为不变。
- Mock examples: mock/prism/examples/103-agent-generic-workflow.json。
- Frontend reason: 用户在 MH-workflow 中上传自己的资料，无需按固定字段名整理；智能体判断字段含义，用户确认后执行。
- Backend implementation notes: 上传沿用既有矢量、栅格、表格导入服务，登记为 owner_only，来源标记 workflow-upload:<批次>；批次在创建任务时绑定且只能绑定一次。字段确认在 worker 中由模型提出，校验字段真实存在；确认后生成规范化工作副本，复用综合推理算子与审批流程。设计见 docs/agent-generic-workflow-20261103.md。
- Verification: 上传识别、批次隔离、重复绑定、删除已绑定、字段确认校验、工作副本字段与几何一致、Mock 模型下全流程走通；真实模型的字段判断在服务器验证。
- Result: 本机后端新增9项、前端浏览器新增2项通过；工作流相关回归179项通过。本机以模拟模型从上传到远景区比较完整运行成功（检查、执行、复查、交汇重建、远景区五步真实计算）。真实模型的字段判断与服务器运行待候选环境验证。

## API-20261103-004 - 成果与专题卡片缩略图

- Status: BackendReady
- Owner: codex/agent-generic-workflow（待改项 A3）。
- Endpoints: GET /api/catalog/results/{resultId}/file/；GET /api/catalog/map-compositions/{compositionId}/versions/{versionNumber}/file/；以及返回 ResultArtifact、MapCompositionVersion 的列表与详情接口。
- Change type: variant 新增 thumbnail；ResultArtifact、MapCompositionVersion 新增 thumbnailUrl。
- OpenAPI change: 两个文件端点的 variant 枚举、ResultArtifact.thumbnailUrl（PNG/JPG 有值，其余为 null）、MapCompositionVersion.thumbnailUrl；公开匿名访问的 preview/thumbnail 允许浏览器缓存；登录或私有项目仍由项目中间件设为 no-store。
- Mock examples: 无新增 mock 文件；结果列表示例中缺省字段由后端测试覆盖。
- Frontend reason: 成果展示卡片原来直接加载原图，图片多时加载很慢；卡片改用缩略图，详情仍看原图。
- Backend implementation notes: 缩略图首次请求时由原图（专题为 PNG 预览）生成长边640像素的 WebP，存于业务数据 cache/thumbnails，按文件大小和修改时间命名；权限与 preview 相同。没有 PDF 渲染器，PDF 不提供缩略图。
- Verification: 缩略图尺寸与缓存复用、权限与 preview 一致、非图片格式返回400、卡片使用 thumbnailUrl。
- Result: 后端测试通过；前端卡片改用缩略图。

## API-20261105-001 - 地质审批与对比的按需投影

- Status: BackendReady
- Owner: codex/logic-demo-ux（契约、后端与前端跨栈交接）。
- Endpoints: GET /api/agent/workflows/{workflowId}/；POST /api/catalog/resources/{resourceId}/query/。
- Change type: 新增 compare、inspection 视图及 part/offset/limit；displayGeometry 自适应压缩显示几何。
- OpenAPI change: AgentWorkflow.view 枚举；AgentWorkflowPage、AgentWorkflowGroup、AgentWorkflowReviewIndex；plan.pagination 保存页总数、分组索引、偏移；plan.compareFeatures 仅含本页实际修改几何；plan.reviewIndex 保存审批默认集合；suggestionId定位深链接对象。默认 full 语义不变。
- Mock examples: mock/prism/examples/105-agent-workflow-card.json；隔离集成样例覆盖5000对象、分页及权限边界。
- Frontend reason: 低带宽首屏不读取完整工作流和完整修改记录，审批默认选择模型建议但不代用户批准例外。
- Backend implementation notes: compare 只以已保存批准、执行明细与实际变化交集构造分页，inspection 不发送完整计算输入、模型请求和预览几何；card/inspection 保留 fieldMappingReview、reusedConfiguration，前端校验分页及卡片字段；显示几何不回写存储，无过滤显示结果按资源修订持久缓存，由成果登记 worker 预热。
- Verification: 摘要体积、实际修改分页、用户隔离、建议默认选择、对象完整原因按需、原精度查询不变。
- Result: 本地后端定向33项、前端单元573项、类型及完整契约流程通过。后端全套2411项通过、5项跳过、31项失败，其中20项为沙箱禁止端口绑定，其余11项未在此范围处理；离线成果与新对话复用旅程通过。缓存复测确认预热后同版查询不重读原始数据、不重复简化，资源修订或查询上限改变后重算。Chromium 因监听端口 EPERM 未启动，视口尺寸及交互断言仍需沙箱外复跑；未部署正式站。海德乌拉本地原始岩性显示投影gzip为230144字节，正式运行的修正后资源体积仍需部署后核验。

## 2026-11-06 规则建议自动执行授权

- 确认接口AgentWorkflowConfirmation增加可选布尔applyRuleSuggestions，默认false；只允许geology_generic字段确认、executeAfterMapping=true及approve。
- 原因：一次资料确认明确工作副本自动执行范围，省去确定性建议重复批准。
- 后端：绑定输入和本人项目，执行前核对实际问题、知识和授权；争议项保留，不伪造人工批准。
- 验证：默认路径、显式授权、防篡改、例外保留及实际241条问题回放。mock继续采用现有确认请求默认行为。

- 同次配套：AgentRunInput增加combineInputReview默认false；浏览器创建上传任务和工作流确认增加可选X-App-Entry头，用于正式构建版本衔接，旧页面409保留进度。AgentAnalysisDecision.modelMode增加rules，准确标识代码规则核验。

## 2026-11-06 单任务工作区轻量汇总

- AgentWorkflow增加可选taskSummary及AgentWorkflowTaskSummary，原接口路径、权限与动作不变。
- 原因：完成态首屏展示真实处置、复查和远景数量，避免为了概览加载完整过程。
- 后端仅汇总保存的全量实际输出，缺失、部分统计或不一致时为null，严禁从模型说明提取数字。
- 前端生成类型、契约与mock构建同步；105-agent-workflow-card.json提供实际汇总示例。已验证完整/缺失/部分统计、actual_changed为真才计作执行、待裁定实际处置扣除及card视图轻量读取；后端15项定向检查和相关浏览器回归通过。


## API-20261107-001 - 保留对象人工核查及正式地质规则

- Status: BackendReady
- Owner: 同一任务依次负责契约、后端和前端。
- Endpoints: POST /api/agent/workflows/{workflowId}/retained-review/；GET工作流inspection；既有confirm；POST /api/agent/workflows/{workflowId}/retry-imports/。
- Change type: 新增保留项核查动作及独立分页，固定已授权范围与人工候选组合。
- OpenAPI change: inspection增加part=retained，返回未实际处置的待裁定/例外及可定位几何；AgentModificationSuggestion补充allowedActions；新增retained-review请求planHash及状态/权限错误。
- Mock examples: 105-agent-workflow-card.json。
- Frontend reason: 自动处置无需逐项确认，用户能够单独勾选和定位保留对象，完成任务也可保存上一轮成果后核查。
- Backend implementation notes: 原本人、单项目、当前知识、输入、固定算法授权保留；只合入服务端固定自动范围与本次明确人工ID。未选对象保留，原报告和计算按轮次保存，不提高预算。正式知识发布仅元信息变化且实质语义与历史修订相同时可衔接旧冻结绑定。
- Verification: 默认不选、明确选择、自动范围不可篡改、过期计划、跨项目/他人拒绝、上一轮成果保留、分页几何与地图联动。
- Result: 后端91项及8项子检查通过，相关前端51项通过；候选实际处置197项、保留44项。核查轮次成果命名与入库恢复已同步完善，后续候选验收单独记录。

## 2026-11-07 逻辑推理蚀变预览颜色表

- 状态：implemented。端点：GET `/api/compute/outputs/{outputId}/map-preview/`；在现有 metadata 中明确可选 `colorTable[]`，每项必含 value（0–255整数）、label、color（#RRGGBBAA）。其他元信息与 URL 不变，无新增请求字段。前端仅展示图例，后台脚本渲染 PNG。
- 权限与状态矩阵：原任务本人/管理权限或已接受的单输出邀请，当前项目与原始输入仍逐次授权；200 成功，400 参数/格式错误，401 未登录，403 撤权，404 不可见/过期，409 文件身份变化，503 渲染暂不可用，均沿用现有错误体。
- 模型配色一次产生五类矿物色表及审计，校验后作为显示元信息保存；前后复用，0/NoData透明，科学像元和校验和不变。已有输出未登记时使用正式类别色表，不能标称模型结果。
- Mock：沿用现有计算预览示例，无新增路由。验证：实际 TIFF 到 PNG 像元颜色/透明度、前后同色、缓存换表失效及浏览器图例。

## API-20261107-002 - 停止响应与角色依据

- Status: BackendReady
- Owner: 同一任务依次负责契约、后端和前端。
- Endpoints: POST /api/agent/workflows/{workflowId}/cancel/；角色识别及会话运行详情。
- Change type: 取消提前结束调度并返回card；inputSummary增加可选字段。
- OpenAPI change: 普通取消活动任务原子返回cancelled card，已终态保留状态；本人同项目真实绑定排队算子取消、运行算子cancelling。replacePlanHash原条件保留。inputSummary新增可选roleReason、roleSource（model/saved/rules/user）。
- Mock examples: 沿用105-agent-workflow-card.json、106-agent-generic-chat.json；新增可选字段可省略，定向夹具覆盖真实来源与停止状态。
- Frontend reason: 停止不再等待模型或工作副本收尾，角色依据面向用户可见；不将沿用或人工调整冒充模型判断。
- Backend implementation notes: 取消不读取输入文件，只按所有者、项目和实际步骤绑定终止子任务；晚保存保留取消状态与冻结计划。模型角色实际调用及source绑定，字段复用单独核验。模型规划和最终解释沿用既有审计、预算与结果校验。
- Verification: 200取消或已终态幂等，400格式、401未登录、403当前功能/项目拒绝、404不存在或非本人、409初始计划替换条件变化；错误体detail不变。运行/等待/排队取消、子任务隔离、晚保存、模型实际思考与角色依据、浏览器及契约检查。
- Result: 本机停止/规划/权限/报告定向回归通过；候选真实模型、停止耗时和地图性能另记录验收回执。

## 2026-11-07 修正后远景区协议（已实施）

- `GET /api/agent/workflows/{workflowId}/`：`AgentMultiElementMap`新增可选`prospectProtocol=after_only_v2`。2.0算子不接收修正前找矿资料，不生成`beforeProspects`；`afterProspects`为空时表示实际无目标。统一P001编号，没有A/B分级。
- 前端按明确协议展示修正后目标数量、面积及逐区证据；历史1.x仍读取保存的分期分级证据。mock见`105-agent-workflow-card.json`。
- 后端从冻结算子版本投影协议，不根据结果是否为空猜测。验证包括实际空输出、仅修正后输入、历史证据读取与前端圈区定位。

远景输出增加`prospect_support`连续栅格及`prospectHeatmapOutputId`引用。后端统一脚本按`colorRamp`蓝—黄—红连续插值生成PNG，浏览器只显示图片和同色图例；透明背景不扩大目标边界。相对置信度由已圈目标内的矿物组合与岩性支持归一化，非有矿概率。

## API-20261107-004 矢量预生成显示瓦片（已实现，服务器验收单独记录）

- Status: BackendReady
- QueryRequest增加可选sourceFeatureIds（默认false）；聚合点同时提供rawTileUrl和aggregate=0，保留关闭聚合及热力图显示能力。

- 接口：GET资源profile新增可选vectorTiles；新增GET `/api/catalog/resources/{id}/vector-tiles/{revision}/{z}/{x}/{y}.pbf`。
- 原因：管线按级别和区域读取二进制瓦片，灾害点用全量聚合，减少每次视野查询和大GeoJSON传输。例子：`mock/prism/requests/vector-tiles.json`。
- 后端交接：离线管理命令只读原始GeoPackage生成0～10级缓存；revision隔离资源修订；瓦片按query_data/load_vector_layer、项目、owner_only授权后读私有缓存，空瓦片204、失效404、参数400，ETag检查在鉴权之后。
- 前端交接：已就绪且无筛选的普通显示使用vector source；聚合点点击放大；属性表/导出按当前范围读取原始数据。显隐、符号、属性点击、工程恢复须保留。
- 验证：聚合数量守恒、完整几何未修改、无运行时生成、缓存失效/跨项目/owner_only/撤权后304保护；真实MVT浏览器、属性表和精确导出。详情见`docs/vector-preview-tiles-20261107.md`。

## 2026-11-07 输入版本复用与自动处置位置（已实施）

- `GET /api/agent/workflows/{workflowId}/?view=inspection&part=retained`的`plan.reviewIndex`新增可选`automaticMap`。从完整冻结授权集合提取轻量位置，包含total、locatedCount及位置点/count；不扩大人工候选、审批集合或数据权限。前端低对比标记按当前视口聚合，缩放/勾选不重新请求。mock见105-agent-workflow-card.json。
- 计算输出metadata增加`executionMetrics`说明输入准备、算法执行、结果检查的耗时和输入物化/复用次数。输入快照缓存仅复用受控内容版本，每次使用仍重新授权和检查源文件身份，算法收到独立副本。内部SDK增加与文件身份绑定的证据标识读取，旧算子仍按既有协议执行。
- 验证：跨用户/项目与撤权、原地内容改动、共享数据库的其他图层变化、并发/损坏缓存、算子修改输入、冷/热准备、科学输出一致性；自动标记全量计数与分页独立、缩放聚合、人工勾选不受影响。

## 2026-11-09 浏览器稳定性和身份隔离

- 全部 API 的来源响应头：`X-STISP-Build`、`X-Request-Id`；JSON 元数据缺省私有且不存储，保留文件与瓦片显式缓存。
- 可选 `X-STISP-Session` 使用当前页面 familyId，发现 Cookie 被其他账号替换时在业务执行前返回409和`auth_context_changed`；不代替 Session、项目与ACL。OpenAPI认证章节说明公共规则，me、projects、compute/runtime入口显式引用公共参数。响应正文DTO保持兼容，无新增业务字段要求。
- 后端增加身份围栏及来源头；前端统一 JSON/SDK/上传/流式请求在读取结束和错误通知前再次核对身份与项目，不接受异常HTML成功响应或不完整关键元数据。
- 回归覆盖迟到正文/401、项目切换、同ID降权、跨标签页切换、HTML200、缺字段、可重试超时及完整历史静态依赖。无需修改业务 mock 示例；原有 JSON 正常示例继续有效。

## API-20261109-003 - 独立业务流模块和可配置双智能体审核

- Status: BackendReady
- Owner: codex/xintao；本项由主助手统一集成目录、执行、审核和界面。
- Endpoints: `/api/business-flows/`、`/{flowId}/`、`/{flowId}/versions/`、`/{flowId}/start/`、`/runs/`、`/runs/{workflowId}/`、`/decide/`及cancel/pause/resume。
- Change type: 项目业务流登记与不可变发布版本；AgentRun新增可选businessFlow，AgentEvent新增business_flow_state，AgentPlatformAction.page新增business_flows目录入口。执行沿用AgentWorkflow和现有worker队列。
- OpenAPI change: 输入规范、无环节点、算子固定版本、每节点可选AI/人工审核、有界返修、角色化过程事件及当前修订的用户决定。 operator节点新增可选inputBindings，互斥声明初始角色或依赖祖先算子输出，发布时批量校验manifest输入/输出键及类型。专业逻辑推理锁定骨架和必要人工门禁，通用资料摘要展示无审核配置。
- Permissions: 目录登录且项目有权可见；登记/发布仅超级管理员；执行和读取运行仍重验科研智能体、本人、当前项目、资料及算法权限。流程定义不授予额外能力。
- Backend implementation notes: 新business_flows app与0001_initial迁移；显式register_business_flows命令发布内置版本，不在GET写库。目录只读元数据；运行列表不读取完整步骤与证据。独立审核与用户批准分开记录。
- Verification: 不可变旧版本、乐观并发、项目隔离、无执行权的目录浏览、未知代码/环/无界返修拒绝、专业人工节点不可绕过、元数据读取次数、真实执行/审核/返修/用户批准与前端流程图回归。生成类型和API文档随契约更新。

- Mock examples: 业务流目录与骨架使用builtin_flows的真实声明；定向回归覆盖版本冲突、专业门禁、无审核摘要、返修和真实执行事件，不伪造科研结果。
- Frontend reason: 独立业务流入口、简洁节点主干图、执行/审核双方轨迹及明确的人在回路交互；普通智能体会话按真实运行恢复进度。
- Result: 目录/版本后端27项与专业适配器19项回归通过，包含不可变发布、撤权安全停止、轻量历史、审核返修与重入上限；OpenAPI类型生成、一致性和文档检查通过。完整执行、浏览器和部署验收由主助手统一记录。

## 2026-11-10 业务流目录完整可发现性

`listBusinessFlows`增加可选`q/offset/limit`查询参数：服务端按名称、说明及编码搜索并稳定分页，默认50、最多50。`BusinessFlowList`新增可选`nextOffset`，省略表示本查询结束；维持已有必需字段，采用`limit+1`探测而不COUNT。前端搜索防抖280ms，旧请求中止，分页去重追加；搜索与节点选择不重读选中定义。验证覆盖51项目录、编码搜索、跨项目、取消与迟到响应、无COUNT及详情请求计数。

## API-20261110-005 通用业务流输入适配

- Status: BackendReady
- Owner: codex/xintao；主助手统一完成契约、后端与前端。
- Endpoints: 新增只读 `POST /api/business-flows/{flowId}/prepare-inputs/`，start和智能体启动工具接受可选inputAdapters。预检只读取规范、当前授权元信息及已发布能力，不启动模型或计算。
- Change: 输入规范新增可选semanticType与multiple；多份来源使用role:resourceId键。返回direct、convert、needs_parameters、needs_choice、unavailable及真实可用版本、字段和参数。没有目标语义时不因只有一个转换器就擅自选择。启动冻结版本、参数和原始来源修订。
- Frontend reason: 用户可以选择类型不同的资料，查看转换工具、确认必要字段后开始；科研智能体使用同一预检与执行入口。
- Backend implementation: manifest保留经校验的inputAdapter能力，转换复用ComputeTask和ComputeImport队列。每次执行实时检查项目、来源和版本；派生资料仅本工作流可用，原件只读。节点状态可选inputPreparation；停止回执不返回撤权资料。
- Mock example: mock/prism/examples/143-business-flow-input-preparation.json。
- Verification: 非地质栅格转统计表、多类别矢量栅格化；预检零计算、实际队列提交/入库各一次，来源或版本变化、撤权、停止、预算、迟到响应和源文件未修改。OpenAPI、生成类型和API文档同步。

- 同期结果契约：alterationRasters新增可选label/band，map-preview与其image接口接受可选band。后端按真实命名波段生成PNG与共用色表，缓存身份包含波段和规则；前端不重做栅格符号化。旧单波段引用仍保持原协议。

## API-20261110-006 业务流自主编写衔接脚本

- Status: Planned；契约已补充，主助手统一实现和验收。
- Endpoints: 新增GET业务流input-script（按输入键与尝试序号读取真实代码/诊断），POST input-clarification（补充必要资料含义，不批准科研节点）。
- Contract: BusinessFlowSpec可选inputPreparation策略（脚本开关、可选独立AI审阅、最多两次返修）；输入规划/运行摘要增加真实脚本阶段与按需查看标记。Compute输入允许六种已登记资料，参数maxLength缺省仍为2000，仅显式声明可达16000；专用python-data-script-v1与inputScriptBridge规范固定受限执行器，不运行算法包自带入口。
- Frontend reason: 在普通对话宽度展示资料衔接进度，代码按需查看；只有资料含义确有歧义时提交说明，不增加常规审批。
- Backend implementation: 初始输入和节点间数据经同一准备服务；已有工具优先，必要时Agent依据真实字段/样本生成Python，受限运行、检查输出并按实际错误返修。固定科学算子、版本、人工批准和实时ACL不改变；原件只读，派生输入私有。脚本代码不随SSE状态重复传输。
- Verification: 无预置转换器的非地质数据实际生成代码并处理；已登记工具失败后的脚本修复；节点间类型/字段适配；越权文件/网络/进程拒绝，原件及元信息未改、停止/撤权、预算/版本隔离、实际人工说明与脚本按需读取次数。


## API-20261110-008 - 通用业务流上下文管理与恢复

- Status: BackendReady
- Owner: codex/xintao。
- Endpoints: GET /api/business-flows/runs/{workflowId}/；POST /api/business-flows/runs/{workflowId}/decide/；既有父运行事件通道。
- Change type: 向后兼容的可选运行元信息与显式上下文重试决定。
- OpenAPI change: BusinessFlowNodeState增加可选contextManagement/contextRecovery；BusinessFlowDecision增加retry_context及可选skipEvidenceIds/contextScope，不增加接口或轮询。
- Mock examples: mock/prism/examples/144-business-flow-context.json。
- Frontend reason: 展示实际整理档位、过大证据和不可跳过标记；允许收紧范围、跳过非必需证据后重试或停止。
- Backend implementation notes: 节点只传播自身产出，私有台账和实际发送快照分别维护；真实窗口和实测token控制0至3档，最多8次归纳及19次分词；归纳共用原调用额度。上下文等待复用waiting_approval与修订、幂等、控制代次，不写human.approved。撤权控制回执隐藏所有资料正文。
- Verification: 上下文、执行、审核、运行、编排、算子返修/运行及资料衔接定点测试118项通过；后端效率门禁136项通过；契约五条与typecheck通过。浏览器恢复检查和build:verify在Vite写共享node_modules/.vite-temp时受沙箱EPERM阻断。make verify-fast未全通过，失败明细见本地验收记录。
- Result: 已实现本地代码，尚未部署。Prism契约bundle已生成，完整mock:build因既有143-business-flow-input-preparation.json缺少操作路径包装而无法注入示例；真实模型窗口、分词与归纳质量需在获授权的服务器环境验收。

## API-20261110-007 - 工作流模型活动增量与刷新恢复

- Status: BackendReady
- Owner: codex/xintao，当前助手依次维护契约、后端、前端和验收。
- Endpoints: GET /api/agent/runs/{runId}/、GET /api/agent/runs/{runId}/stream/；原页面会话续期接口。
- Change type: 现有运行快照增加可选模型活动元信息，SSE增加workflow_model_activity事件。
- OpenAPI change: AgentGenerationParameters增加workflowModelActivity与workflowModelActivitySequence，复用AgentWorkflowModelActivity；AgentEvent.kind扩展新枚举。
- Mock examples: mock/prism/examples/106-agent-generic-chat.json；真实增量、重连、跨工作流拒绝和请求切换回归夹具。
- Frontend reason: 正在打开的实际模型思考随父运行实时更新，默认全图缩放，短暂页面续期失败可自动恢复项目列表。
- Backend implementation notes: 活动按原0.6秒节流持久化并发布真实思考增量；刷新从最新活动记录恢复，不重放生成。独立审核复用元信息去重与来源引用，坐标保留在完整输出。公开执行者不传内部结构化decision；权限和人工批准保持原边界。
- Verification: 分段到达早于完成、请求隔离、有界Unicode、刷新一致、实际token预算、原件与完整摘要一致、真实撤权及停止、健康通道不额外轮询。
- Result: 定向模型活动、业务流、页面续期和图形回归验证，正式验收记录独立保存。

## API-20261112-001 业务流合同额度与主执行完成语义

- Change type: 扩展现有BusinessFlowNodeContract的允许范围与默认值；不新增端点和数据库字段。
- Contract: maxSteps与maxModelCalls默认32、上限128；maxOperatorCalls默认6、上限32；maxRecoveries默认4、上限8；maxSeconds默认3600、上限14400。tools补齐既有read_task_record枚举，最多8项。已明确配置的旧发布版本保留其数值。
- Behavior: 主执行切换与最终结束请求只计任务额度；基础任务额度另外预留目标数加1次的必要调度开销，合计不超过256次；节点累计时间与单次请求时限分开。实际成果及批准仍严格核对，验收说明不要求逐字抄写。审核保留关键证据覆盖，辅助索引按实际引用。
- Frontend: 沿用现有节点合同与计数展示，同步缺省值。
- Reports: 沿用现有decision.findings作为主执行综合分析正文，渲染进实际下载报告；结果统计和详细处置继续来自真实任务。
- Verification: 主循环、故障恢复、上下文事实保护、审核关键引用、报告正文及契约生成检查；正式网站验收待远端服务恢复。

## API-20261113-001 业务流任务预算及恢复状态传输

- Change type: BusinessFlowStart新增可选budgetProfile与maxOutputTokens；沿用父AgentRun的预算字段，不新增数据库结构。
- Endpoints: POST业务流start解析和冻结预算；GET运行状态及POST decide传递可恢复等待信息。
- Contract: BusinessFlowContextRecovery可选kind、budgetScope、usedRequests、usedOperatorCalls和limit。kind区分model_call_limit、operator_call_limit及model_protocol_error。专业预算等待补齐nodeId、level、evidence；未实测token字段不输出null冒充数字。
- Behavior: 直接启动按执行和配置审核模型的较小可见窗口解析预算，执行时重验实际服务能力；会话工具启动继承父预算。任务额度提高后允许显式继续，保留计数及成果，节点合同上限保持有效。
- Frontend: 启动页预算控件、总窗口与可用输入分开展示；等待面板区分输入和请求次数，隐藏专业流程不支持的缩减操作。请求回复校验实际运行及版本身份；切换任务隔离旧思考和迟到错误。
- Defaults: 单次生成默认16384，标准账号任务生成可选上限32768，任务算子默认16次；输入上限49152、默认字节边界384000、任务平台请求上限256不变。已有显式策略不自动改写。
- Verification: HTTP启动预算落库、权限和幂等、实际请求继承、等待恢复、长引用及完整科学事实、本地浏览器任务切换；正式站验收待服务器恢复。

## API-20261113-002 专业最终审核恢复

- Change type: 原retry_context行为补齐，无新增字段或数据库结构。
- Endpoints: GET业务流运行状态及POST原decide接口；仅当前专业审核存在完整已接受执行响应和原model_protocol_error诊断时，允许从failed显式恢复审核，其他失败拒绝。
- Behavior: 等待与恢复保留执行请求原计划提示，最终分析与科学阶段分离；只合并保存请求完全一致的重复最终阶段，保留计算、计数和实际人工批准。审核非法引用或字段允许一次带证据编号诊断的修正，仍执行完整校验。
- Frontend: 未完成任务的合格审核恢复显示“重试本次审核”，通过原接口由用户决定后才重新排队，不能当作审核或科研批准。
- Verification: 缓存无模型重放、目标改变仍拒绝、正常与failed恢复、重复阶段冲突拒绝、无已接受响应拒绝，以及浏览器恢复按钮与正式任务续跑。

## 2026-11-13 业务流可恢复等待与人工补充

`BusinessFlowContextRecovery`增加可选actor、diagnosticCode、requestScope，区分执行响应、服务、审核返修及平台处理等待。沿用原decide接口的retry_context与feedback，不新增审批动作；模型等待的补充上限2000字，仅接入当前请求。maxRevisions约束连续自动返修，用户明确修改开启新周期，但不重置任何累计额度或改变冻结定义。

后端负责逐次权限、当前修订、幂等、预算及角色范围核验，并保留成果和旧响应审计；前端展示相应等待和补充说明，不把等待伪装为任务成功。验证覆盖原执行会话、重复人工返修、错误后等待、跨角色与任务范围隔离、撤权、取消和额度保持。

## API-20261119-GLACIER 冰川监测展板

- 合同：项目监测场景和只读监测查询新增 `glacier`。原有默认场景不变；实时计算成果登记接口不增加冰川场景。
- `getOfficialMonitoring` 在冰川场景返回可用的配对原始影像 `comparison` 和已授权参考资料 `references`；原有响应字段保留。主图层与任一关联来源的项目和访问校验仍在读取边界执行。
- 交接分类按历史成果登记，有效覆盖率和类别码占比不赋予冰川面积、变化趋势或预警语义。


## API-20261121 业务流编排与项目内检索

- 合同：业务流版本新增可选 `skill.knowledgeQuestions`，用于记录需要查证的科研问题。业务流输入搜索支持按登记数据和计算成果筛选。
- 能力目录：增加只读 `search_tools`，复用 `listAgentCapabilities` 的工具注册和策略授权。通用和专业业务流在实际模型请求内共享工具、数据和知识检索。
- 项目范围：知识条目、文献原文、图谱、Wiki 与智能体引用均按当前项目查询，公开项目使用独立选定范围。知识及数据在提交给模型前重新核验权限；算子计算和审核沿用冻结的流程合同。

## API-20261129-001 - 统一工程快照资源引用

- Status: BackendReady
- Owner: 工程工作台
- Endpoints: `POST /api/catalog/workspaces/`、`GET /api/catalog/workspaces/{workspaceId}/`、`POST /api/catalog/workspaces/{workspaceId}/`
- Change type: 快照字段语义与创建权限响应
- OpenAPI change: 工程创建明确 403。图层组保存组织信息，子图层保存资源引用，旧图层组的冗余 `sourceResource` 在读取或接收时移除。
- Mock examples: 沿用原有工程快照对象与通用 403 响应。
- Frontend reason: 拖动和手动分组只改变图层组织，工程恢复从实际子图层查询资源。
- Backend implementation notes: 新建与覆盖共用快照依赖校验，覆盖继续校验修订时间，分享与专题图使用同样的快照规范化。
- Verification: 覆盖旧格式工程、新建和覆盖拒绝私有隐藏图层、分享与 Agent 幂等专项。
- Result: 工程、分享与专题图统一使用实际图层依赖。

## 2026-12-01 工程删除与专题编辑快照

- Endpoints: GET /api/catalog/map-compositions/{compositionId}/；POST /api/catalog/map-compositions/{compositionId}/restore-project/；POST /api/catalog/workspaces/{workspaceId}/；POST /api/admin/workspaces/{workspaceId}/。
- Contract: 专题详情对有权编辑并读取资源的用户提供编辑快照。来源工程停用后，专题和版本仍可读取。删除工程响应说明是否因专题引用而保留工程记录，无法恢复任何依赖图层时返回 400。
- Compatibility: 列表保持轻量。新增字段均可选，专题版本、资源引用和项目权限沿用既有结构。
- Verification: 专题删除、来源工程停用、发布成果下载、快照编辑权限与还原校验。
