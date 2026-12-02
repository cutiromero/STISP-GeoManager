# 开发者指南（Developer Guide）

> 时空智能服务平台。当前规则见 [current-platform-rules.md](current-platform-rules.md)，接口结构以 [openapi.yaml](openapi.yaml) 为准。

## 保存工程的分类栅格恢复

工程快照的组节点保存名称、顺序、显隐和组级样式，资源身份由子图层的 `sourceResource` 和实际图层、数据集引用给出。创建、覆盖、分享和专题图使用统一的快照规范化规则，读取旧快照时移除组节点冗余的 `sourceResource`。工程新建与覆盖均核对实际依赖当前的项目、功能和资料权限，包括隐藏图层。覆盖请求携带最后读取的 `updatedAt`，并发冲突返回 409。

分类栅格恢复前调用既有异步渲染入口确认静态瓦片就绪，即使保存地址包含当前renderer版本也不能直接视为缓存存在。请求可使用datasetId和styleHash引用服务端已注册规则；禁止同时提交rules或custom模式。该路径保留栅格加载权限、项目和资料ACL，仅复用既有配色；重新创建客户端自定义规则仍需自定义符号化权限。完整金字塔和在途任务沿用既有复用机制。准备失败时保留图层与具体错误，不请求已失效瓦片。


## 遥感监测产品

大屏框架、成果来源与图层更新遵循[公共展示规则](monitoring-shared-presentation.md)。

地表覆盖场景、GPU运行、分类图例与大屏任务入口见[环江油田地表覆盖解译](landcover-interpretation.md)。大屏通过既有业务流模块创建同一智能体会话，不增加独立调度器。


`GET /api/ecology/monitoring/`必须登录并显式携带`X-Project-Id`，需要`core.browse_data`、项目访问和已开启的`ecology_monitor`场景。`scene`支持`landcover`、`spartina`、`wildfire`和`glacier`，`limit`为1至60，`beforeId`使用前页`nextBeforeId`。响应只读现有`RemoteSensingProduct`的交接元数据，不打开影像或运行模型；地图资源及全部来源资源均须同项目、启用、可见且不是内部任务资料。任一来源撤权后，产品和派生统计不再返回。无权访问的项目遵循共享中间件返回404；未登录访问公开项目返回401，未配置场景返回403。

项目`monitorConfig.source`可选`tarim_poplar_mock`或`remote_sensing_products`，可选`scenes`显式启用地表覆盖、互花米草、野火、冰川监测的若干场景。真实产品源省略scenes时启用两场景；胡杨源省略时保持原演示。未知源或重复/未知场景被拒绝。页面选择产品后复用catalog profile和后端栅格/矢量瓦片，不在浏览器符号化科学栅格。空值不等于零；登记日期不替代观测日期，权重标签不推导预测时效。

超级管理员用`register_monitor_product --project <code> --actor <username> --manifest <path>`登记已标准入库的资源，清单遵循`MonitoringProductManifest`；同编码相同内容幂等，内容变化使用新编码。模型结果必须有真实模型版本及权重SHA-256；预测有效期须与输入截至时间、提前天数和证据一致。登记不替代计算中心质量门禁，不自动发布业务流。完整路线、原始资料核验与接入配置见[remote-sensing-monitoring.md](remote-sensing-monitoring.md)及`examples/monitoring/`。

`GET /api/ecology/monitoring/official/?scene=glacier` 使用相同的项目、功能和来源权限。第一项来源为配对原始栅格；该栅格有已登记默认瓦片样式时响应附带 `comparison` 的资源和瓦片参数。`references` 提供同项目、已授权的 PDF/JPEG 等参考资料目录信息。分类有效覆盖率与类别码占比都来自交接原生网格；冰川场景不开放在线解译或预测成果登记。

`GET /api/ecology/monitoring/glacier-inventory/` 返回当前冰川监测项目获准访问、具有 RGI 7.0 DOI 登记的分区及证据等级统计。`GET /api/ecology/monitoring/glacier-inventory/{resourceId}/outlines/` 逐次核对资源权限，按 WGS84 视窗和可选 `surgeType` 读取标准 GeoPackage，返回有要素数及坐标数上限的简化 GeoJSON。

## 效率回归与并发复用

资源概况、可视化统计和显示查询的前端读取统一由`ReadFlights`合并相同在途请求；登录、项目、资源修订、参数及写入边界隔离。完整响应不在完成后缓存，取消与数据副本按使用者隔离。瓦片就绪与未就绪状态只在当前会话短期复用，实际请求仍鉴权。

无属性筛选显示查询的缓存检查、进程间锁和执行槽按顺序处理：只有真正的缓存缺失计算占执行槽；相同缓存目标的并发请求复用先完成的结果，版本分别核验，原503重试协议保留。输入版本与显示缓存共用存储锁入口，栅格摘要不重复读取像元来取得掩膜，科学摘要协议不变。完整边界及必过命令见[重复工作治理与效率回归](efficiency-contracts.md)。

## 卡片图片规则

展示卡片只使用 `CardCover` 的 `thumbnailUrl`，不引用 `coverUrl`、`previewUrl`、下载地址或原始静态图片，也不在缺图时回退原图。正文、详情预览与下载继续使用原文件。封面组件预留尺寸、显示加载/失败占位，默认懒加载；首屏封面可通过 `priority` 显式优先加载。无可视内容的工程、项目不应为了装饰而触发地图渲染。

后端共用入口为 `apps.catalog.thumbnails`。`ResultArtifact`、`Asset`、`MapCompositionVersion` 的普通模型写入自动准备小图；文章保存自动补齐封面，封面的条件更新路径也必须显式调用 `prepare_instance_thumbnail`。不要用 `bulk_create` 或 `QuerySet.update` 绕过文件内容更新的预生成入口。地图成果从保存的 PNG 母图生成，只有版式、尚无母图的草稿显示占位，不在卡片读取时重新渲染地图。

普通卡片最长边 640 像素，静态成员肖像最长边 320 像素；均为 WebP，初始质量 76，每张最多 48 KiB，超限依次降低质量至 64、52、40，必要时再缩小。PDF 首页在写入/回填时通过现有 `pdftoppm` 渲染；非可视文件使用统一的 64 字节 WebP 类型占位图，界面保留文件类型标签。生成失败不影响原文件保存，读取返回不缓存的占位，不返回原图。

缓存位于 TOML 的 `application.storage.app_data` 下 `cache/thumbnails`，按对象和内容版本寻址。编码使用进程间文件锁及原子替换；列表序列化不读取原图、不计算文件摘要，读取接口只打开一个缓存文件。原件存在但缓存缺失时，前端在图片进入可视范围后读取pending状态并有界等待，后台就绪后更新为真实小图；原件与缓存均缺失时返回404并显示明确的不可用提示，不进入补生成队列。缺失缓存交给单线程后台队列补生成，队列最多 64 项，同版本合并，失败冷却 60 秒；进程退出后可由后续访问或幂等回填命令恢复。现有配置没有缩略图容量上限，本入口不另设隐式配额。

缩略图沿用原媒体接口，先检查原有项目、发布状态、功能权限、暂存所有者及专题版本可见性，再查缓存或比较 ETag。地址携带内容版本，旧版本不能读取新内容。受控媒体使用一年存储期但必须重验证的 `Cache-Control`，不使用 `immutable`；登录或私有项目响应仍由中间件覆盖为 `no-store`，撤权/下架后旧地址不得命中 304。公开静态资产由 Vite 的内容哈希控制缓存。

静态小图由 `scripts/prepare_card_assets.py` 调用同一后端编码器生成到 `frontend/.cache/card-assets`，Vite 开发启动和构建前自动运行。原图不修改，生成物不入 Git。发布工具已有的四项本机构建素材仍须在本机存在：三张未跟踪肖像用于生成小图，成果页横幅仍作为非卡片横幅使用；素材只作为本机构建输入，不提交原图。构建命令的 `PATH` 必须包含项目后端 Python 环境。浏览器检查入口自动准备并复制这些派生图片到其既有测试镜像，不修改源码或 Mock。

升级后先执行 `python backend/manage.py backfill_card_thumbnails --dry-run`，再执行 `python backend/manage.py backfill_card_thumbnails`；两者均读取已选 TOML，不切换数据根目录。命令覆盖所有项目、文章媒体及全部地图版本，重复运行跳过已完成版本；可用 `--kind result|asset|composition --after-id N --limit N` 分批续跑。失败项输出主键并使命令非零退出。前端 AST 防回退检查和检查器回归始终接入 `make verify-fast`。

本机在仓库根目录使用项目解释器执行回填：

```sh
PY=/opt/homebrew/Caskroom/miniconda/base/envs/stisp-geomanager/bin/python
"$PY" backend/manage.py backfill_card_thumbnails --dry-run
"$PY" backend/manage.py backfill_card_thumbnails
"$PY" backend/manage.py backfill_card_thumbnails --kind result --after-id 100 --limit 100
```

回填是全平台维护操作，包含私有项目，不受当前页面所选项目限制。每 25 项输出进度，每类结束及整体结束输出 `scanned/ready/missing/generated/failed`。可中断后重跑；`--after-id` 跳过已处理主键，`--limit` 分别作用于每类来源，分批时应显式指定 `--kind`。修复失败来源后直接重跑，不清空缓存，也不修改原始科研文件。

## 科研智能体地图操作（2026-11-08）

普通智能体的流式授权与历史轮询按当前资源集合批量查询，重复依据去重，任务内部资料继续逐项核对真实绑定。业务来源查询计划仅在一次授权检查内复用；不跨轮询缓存可见行，下一次检查重新核对项目、owner_only、账号、策略和来源。流式实时检查间隔保持0.5秒上限，思考、正文及证据不裁剪，任务预算与思考模式不改。运行轮询支持gzip，减少重复证据传输。

工程链接恢复时只读取一次工程详情，同一工程的并发恢复合并，恢复期间暂停旧图层的视口请求。无筛选大矢量优先使用已预生成MVT，无瓦片时先恢复引用、视角和配色，再按最终视野读取，不先做全量精确查询；有筛选的原查询条件保留。页面的显示读取串行，503按Retry-After有界退避，移动地图或切换项目取消等待，权限拒绝和业务错误不重试。精确属性查询和导出不自动重放。

显示查询仍检查全部坐标的有限性与经纬度范围，但跳过与显示无关的逐顶点小数精度估算。ValidationWarning始终返回code/message对象；显示简化和体积说明保留在响应中，不作为“地理坐标数据警告”弹出，缺失和越界仍可见。prepare_vector_tiles扩展纯面数据的离线MVT准备，保留属性和FID，拒绝缺失、越界或无效面几何，不修改原GeoPackage；HTTP只读缓存，原项目、owner_only和功能权限保留。

科研智能体使用 `get_map_data_profile` 读取授权矢量的实际字段、完整类别和数量，或分类栅格的整数类别；`prepare_map_workspace` 保存个人地图工程，`get_platform_link` 生成当前项目的固定页面入口。详见 [智能体平台展示工具](agent-platform-tools.md)。快速聊天提示用户切换科研智能体。

既有运行详情与会话详情的 AgentRun 增加可选 `platformActions`。服务端从真实工具证据及当前仍可访问的本人工程重建按钮；前端只使用 `kind`、`projectId`、`sceneId` 或 `page` 枚举生成相对地址。不会执行模型提供的网址。未登录401、权限拒绝403、他人运行404沿用原接口；工具参数错误保留为本轮错误证据，不创建工程。

策略新增可选 `mapDisplayEnabled`，默认 true，后台“地图展示工具”开关控制。保存还要求原有个人工程新增/查看和图层加载权限，自定义样式要求 `core.custom_symbolization`。不需要启用计算算子，也不提高数据访问权限。工程只存引用、查询、配色，不写回 DataResource 的默认显示配置，不修改原始数据。栅格渲染继续由后台统一接口执行。

## 预生成矢量显示瓦片（API-20261107-004）

点资源同时提供rawTileUrl，关闭聚合或热力图使用aggregate=0读取原始点显示瓦片。原始属性查询增加可选布尔sourceFeatureIds（默认false），true保留源GeoPackage FID以关联瓦片；不改变几何和查询上限。公开项目保留原有游客只读语义，非公开项目仍须认证和项目授权。

资源profile的可选vectorTiles描述已准备好的同源MVT缓存，未准备或修订后为null。无筛选普通地图可直接使用tileUrl/sourceLayer/minZoom/maxZoom/bounds，点聚合节点携带point_count及point_count_abbreviated。瓦片不是业务查询结果，属性表和导出按当前视野查询原始数据，遵循既有查询上限；聚合节点不可导出成原始点。

GET `/api/catalog/resources/{id}/vector-tiles/{revision}/{z}/{x}/{y}.pbf`沿用query_data、load_vector_layer、当前单项目和owner_only授权；项目通过projectTagId或X-Project-Id传递，页面会话沿用原同源协议。HTTP不生成瓦片；空瓦片204、失效版本404、非法坐标400、正常200/gzip，ETag鉴权后可返回304。响应private,no-cache，不能共享缓存。

离线命令 `python manage.py prepare_vector_tiles --project-id 2 --resource-id 148 --resource-id 149 --resource-id 150` 从一致性只读快照生成缓存，原子发布；数据源、权限和目录仍由现有TOML及项目上下文控制。预览0～10级，放大可过缩放；WebMercator范围±85.051129度。实现及测试边界见vector-preview-tiles-20261107.md。

## 普通数据目录与任务材料

平台普通资源目录、全局搜索和图层列表依据统一的内部 `source` 前缀及注册规则 `code` 标识，隐藏任务上传、工作副本、冻结规则、批准或模型修改表、场景参照及评价材料。后台资源列表、导出、资源/图层统计和未指定 `resourceId` 的计算输入目录复用这一排除规则。普通业务上传、`compute-output:` 计算成果、`workflow-report:` 报告和未绑定资源的默认图层保留；不按资料名称中的“测试”“演示”“test”或“demo”过滤。资源不被删除，已绑定工作流和历史证据继续按真实项目、ACL及任务绑定通过编号读取。

普通平台目录只按已明确登记的内部标识收敛，不将所有计算输出视为内部材料。普通智能体的数据候选继续执行下面更严格的状态和成果溯源检查。

## 智能体数据发现边界

普通智能体搜索、统计、目录、元信息、直接编号读取和手选候选统一使用当前单项目、资源 ACL、`active` 与数据准备 `ready` 共同限定的业务资料集合，仅包含正常业务上传和有真实任务、阶段及明确入库证据的用户成果。排除 `trial`、临时任务资料、工作副本、冻结规则、修改表、过程结果和评价真值；不按名称中的“测试”“演示”“test”或“demo”过滤。筛选后为空即返回空列表及零总数，不回退通用目录、历史资料或其他项目。

`GET /api/agent/resources/` 和 `GET /api/agent/workflow-uploads/references/` 接受可选的 `source=registered|computed`。业务流选数时默认请求 `registered`。登记数据沿用业务资料的准入规则；计算成果沿用明确入库和终端成果的溯源规则。省略 `source` 时搜索两类。逻辑推理的目录和总数按所选来源计算，加入批次时仍按实际资源编号重新授权。

任务上传和内部材料只在真实所有者及当前 `workflow`、`batch`、`task` 绑定下使用，不进入无关新任务的普通上下文。历史授权仍通过时，旧会话、证据和工作流继续可读；查看历史不等于准许新任务复用其中内部材料。算法候选要求 `enabled`、`published` 和智能体调用许可；知识独立执行已发布状态与领域 ACL，草稿只用于明确绑定场景。专用场景接口在明确的 `scenario` 与 `rules` 角色下可提供服务端注册规则，任务创建再次核对场景和知识绑定；不将规则编号追加到普通数据手选。接口、前端候选与正反例见 [agent-data-boundary.md](agent-data-boundary.md)。

## 蚀变栅格组、审批与对比分页

综合推理算子1.1.0启用`alteration-pixels-v1`：岩性、构造仍使用对象级矢量流程；蚀变由逐像元规则生成有界归类组。栅格结构、规则优先级、稳定ID和完整表字段见`examples/compute/geology-multi-core/README.md`。旧任务保留其冻结算法版本、批准记录和矢量成果，不迁移或回写科研数据。

`GET /api/agent/workflows/{workflowId}/?view=compare&element=alteration&offset=0&limit=25`在要素过滤后分页。`plan.pagination.total`是当前要素总数，`counts`是all/lithology/structure/alteration的全局总数，`alterationPixels/alterationAreaM2`是全部蚀变修改像元与面积。蚀变新任务按组计数，旧任务按图斑计数。`revision`绑定冻结批准和实际changes输出校验和，与页码及无关状态更新无关；只有它确实改变时要求刷新。刷新保留当前要素、分页及已保存讲解位置。

`plan.multiElementMap.alterationRasters`按矿物提供beforeOutputId/afterOutputId/changesOutputId。这些是计算输出ID，沿用计算结果map-preview接口重新鉴权、生成后端PNG；不是catalog资源ID。矿物前后使用模型核验的正式类别颜色表，同一矿物同色、不同矿物异色、0值透明，变更按A-01至A-05编码固定配色，分类预览用nearest。前端只叠加后端影像，不做栅格判别或符号化。

`POST /api/agent/workflows/{workflowId}/confirm/`仍绑定当前planHash、本人和当前项目。综合推理review_modifications支持`selectedSuggestionIds`或互斥的紧凑选择`{"suggestionSelection":{"base":"suggested","excludedIds":[],"includedIds":[]}}`。基集只含冻结方案中可执行普通建议；待裁定、例外不随基集选中，只能由includedIds明确纳入。所有编号重验，越界409并显示中文原因。传统场景的30项边界不变；该端点请求体安全上限1 MiB，超限400；紧凑全选通常小于200字节。

可额外提交`alterationActions:{"AG-稳定组编号":"downweight"}`覆盖已选栅格组的动作，值仅限keep/downweight/exclude，权重为1/0.5/0。后端校验组身份、已选范围和允许动作，随批准记录冻结，执行前重新验证；不能借此改变岩性、构造、历史图斑或未选择的组。每个蚀变组须由模型明确给出 suggested、keep、review 或 reject；遗漏组不能由算子默认建议补齐。系统按冻结的模型建议和用户批准范围生成执行清单。栅格初检与完整成员审阅的输入上限为15000 token，并服从更小的有效策略额度；实际生成额度采用有效策略的`maxOutputTokens`，思考与正文共同使用。综合推理的复检、关系分析、远景比较和最终分析先使用专用执行证据视图，再按有效输入策略、字节保护和模型窗口减去生成预留及安全余量计量。必要证据无法容纳时进入预算审核，不发送超限请求。完整预算与恢复规则见[logic-agent-execution.md](logic-agent-execution.md)。

综合检查报告读取规则统计、质量统计和实际变更，不读取逐像元/逐图斑问题几何。读取上限为单表64 MiB、十万行；文件过期与超过安全上限使用不同中文说明。权限、TOML数据根及旧矢量渲染不变。

### 算子与规则登记

以下命令使用项目解释器、独立新目录和实际配置；不覆盖旧发布包、旧规则资源或业务数据库。native worker先检查scipy；Docker模式需按更新后的`deploy/compute/Dockerfile`重建并登记新digest，不能复用旧digest声明新依赖。

```bash
<worker-python> -c "import numpy, rasterio, scipy; from scipy import ndimage; print(scipy.__version__)"
<project-python> examples/compute/geology-multi-core/build.py <新算子包目录>
<project-python> scripts/prepare_geology_complete_story.py --prepared <原17条或现有20条准备目录> --lithology <本次待检查岩性文件> --output <全新栅格案例目录> --alteration-raster
<project-python> backend/manage.py prepare_geology_multi_case --manifest <全新栅格案例目录>/manifest.json --project-id 3 --user-id <实际管理员ID> --packages <新算子包目录> --record <新回执路径> --dry-run --config <正式TOML>
```

核对预检后去掉`--dry-run`登记，后台验收并发布四个1.1.0算子版本；不覆盖1.0.8。准备命令保留20条包中的岩性、构造规则原文和版本，只更新A-01至A-05及P-02为逐像元试用修订，保持现有参数；新规则资源编码为`geology-multi-rules-raster-20261105`。已有知识若不是draft，登记会停止，须先人工审查，不能绕过。P-02从缓冲邻近改为加权覆盖比例，须在候选站核对min_types的适用性，不以旧远景区面积为新结果真值。发布后新建工作流并重新批准，不恢复旧任务来替代新流程验收。

## 模型分析校验与审计响应

工作流的发现、待核实项接受字符串或对象，转换为中文文本并去空去重；每项最多2000字，超过12项保留前11项并将其余合并到第12项。问题、判断、依据、结果摘要及修改理由超长时带标记截断，不截断动作名称、对象标识、修改值或证据身份。普通场景的可执行修改数量上限仍严格执行，避免静默丢弃操作；引用全部校验真实性及修订后去重，展示最多30条，必要结果和知识引用要求不变。

每次模型尝试在 `analysis_model_attempt` 步骤的 `outputRefs.modelResponse` 保存脱敏原始正文，包含规整前的完整发现和待核实项；审计正文的UTF-8上限为2 MiB，超出附中文截断说明，`sizeBytes` 为脱敏后截断前大小。流式异常保留已收到的部分，无正文时保存空内容。只保存模型输出，不保存请求消息或系统提示词；已知凭据格式脱敏。审计产物随工作流步骤持久化，不另建目录；沿用工作流所有者、项目及资料访问检查。`view=inspection&part=steps` 保留该产物，失败步骤可展开查看具体校验原因和对应响应。精简阶段信息仅返回 `responseSaved` 与 `validationError`，不重复传输正文。历史未保存的响应无法追补。

## 工作流卡片与逻辑推理成果

工作流详情支持 `view=compare`（摘要默认 `limit=0`）和 `view=inspection`（默认50项），`offset` 从0开始，`limit` 为0–50。inspection 的 `part=suggestions|steps` 分别读取审批对象与执行步骤；compare 仅支持 `part=changes`，按要素、规则、动作排序，只返回已批准且实际执行成功的对象。`plan.pagination` 包含 total、offset、limit 和分组索引（key、element、ruleId、action、offset、count）；`plan.compareFeatures` 是当前页显示几何，不能用于计算。inspection 的 `plan.reviewIndex` 提供 suggestedIds、candidateIds，前者默认勾选，后者只有用户明确选择才可提交。完整原因随对象页返回，完整执行输出仍保存在计算成果中。所有投影沿用本人、当前项目和资源授权，不扩大数据可见范围。

岩性审批页使用 `observations.lithology_display` 的当前单元、目标单元和本项关联符号标签说明实际地质对象。既有要素编号、冻结目标和规则键仍供地图定位、审批及数据导出，不能用显示名称替代执行键。审批索引与过程页不读取图斑属性；对象页在已授权的本次原工作副本中按页一次性读取符号属性，不取几何。

`card` 与 `inspection` 均保留 `plan.fieldMappingReview` 和 `plan.reusedConfiguration`，用于字段确认卡与沿用配置提示；沿用不等于已批准本次计划。普通计划确认不自动读取过程，只有修改审批自动读取建议；展开过程时读取步骤。对比摘要就绪后自动按需读取首个实际修改页并定位；单页展示“全部修改”，多页展示“本页修改”并提供全量分组和翻页。

`displayGeometry=true` 采用5位坐标及自适应保拓扑简化，压缩响应目标为280 KiB；最大容差0.001度，无法达到预算时保留最后一档，不删除对象或继续降低精度。无过滤显示查询持久缓存于 TOML 业务数据根目录下的 `cache/vector-display/`，按项目 GeoPackage 路径、资源 ID、查询参数及资源 `updated_at`、存储图层和压缩算法版本隔离；版本变更后原缓存不再命中，相同查询原子替换缓存。命中时不重读原始几何或重复简化，仍由查询入口先执行权限校验。成果登记 worker 预热工作台的10000对象显示查询，不占用地图 HTTP 请求；预热失败不阻止成果登记。过滤查询及原精度查询不复用显示缓存。该选项不修改存储数据，编辑、计算、精确导出必须使用默认原精度查询。

成果配色仅使用本次工作流所选模型。Mock 模型、已关闭策略、未授权或未在线模型不调用服务；调用失败或超预算时使用确定性配色，不切换其他模型。

逻辑推理项目先按首句生成标题，资料任务可附主资料名，不加入固定任务模板、时间或编号。首轮成功后，所选模型在后台将首句和已授权资料名概括为简短标题；最多一个并发请求、8秒超时，失败保留原标题，不影响回答。手动命名优先于异步摘要。界面在首轮完成后最多用10秒、4次元数据读取等待标题，切换会话或手动命名即停止。正式环境使用应用现有 Conda 和正式配置运行 `python manage.py backfill_logic_titles --config <正式配置路径>` 预览旧自动模板待回填数量，追加 `--apply` 写入；重复执行不会改写已回填或自定义标题。其他项目不适用该规则。

逻辑推理、科研智能体个人地图及输入展示共用 `result_colors.category_style` 和 `color_library.reference_entries`，精确单元名称优先于宽泛岩类。模型核对分类字段和实际类别，命中色表时原样采用，未覆盖时才建议新色；原表同色类别保留，以图例名称区分。`lithology_colors.json` 是岩性色值的唯一来源，按单元全名登记 `ExportedFiles.lyrx`（海德乌拉）及 `核能开发图层成果.lyrx`（都兰_30m重建、诺木洪）中 CIMUniqueValueRenderer 的填充色；`alteration_colors.json` 是蚀变色值的唯一来源。`result_color_library.json` 仅保存两者的名称、别名、来源索引，以及在该索引独立维护的等级和常见岩类条目，不再复制岩性或蚀变色值。蚀变、等级及常见岩类为项目参考约定，不宣称国家或行业强制标准。

通用地图工具可用 `mode=reference` 直接绑定平台规则，不重复生成完整色表；`unique` 提供的颜色同样通过共用函数校验。`colorPolicy.revision` 由唯一色表及匹配/校验实现的内容产生。规则变化后，已绑定的工程、成果详情和蚀变预览在刷新时按当前规则投影；栅格颜色变化后改用后台渲染缓存。该过程不读完整要素、不写原始快照或科学文件，不重新调用模型和算子。未绑定的普通手工配色不自动覆盖。

全部建议必须类别全覆盖、无重复取值、颜色为合法六位十六进制；模型建议色与系统补色须与其它类别颜色不重复，CIELAB D65 的 ΔE76 不低于12，面填充对深色边框 `#202938` 对比不低于1.25，线、点符号对白背景对比不低于3；色表条目之间不做色差校正，冲突时调整非色表一方，图例名称非空且最多80字。对所有类别两两校验，涵盖相邻和相近类别。首次不合格时反馈具体问题及上次方案，最多修正一次；两次请求共用8秒截止时间，模型不可用、调用失败或预算不足不阻塞登记。Mock、关闭策略及未授权或未在线模型不发探测、分词或生成请求，整套采用色表加确定性调色板；仍不合格的模型类别也优先由有效色表色补齐，无可用条目才系统补色。极多类别导致调色板无法维持色差下限时保留唯一颜色并在 `remainingIssues` 明示，不伪称全部通过。请求复用阶段输入预算投影，先去重，再删弱相关候选、每类保留一个精确候选，最后仅保留完整类别；每档均受字节、实际分词与模型窗口/生成预留限制，按任务预算启用时同时服从本次预算。

资源 `default_visualization.colorAdvice.classes` 逐类记录 `source=library_selected|model_suggestion|system_palette`、色表编号/来源、原始参考色与校正原因、模型替换原因及最终未满足约束；离线命中色表同样是 `library_selected`。`attempts` 保留模型方案、逐类问题和请求预算，`result_color_advice` 审计保存最终方案。普通工作台与对比/讲解共用资源分类颜色、图例名称、填充透明度与边框；不新增界面控件。已有成果可运行 `python manage.py style_logic_results --workflow <完整工作流UUID> --config <正式配置路径>` 预览完整新方案，预览不写资源或业务审计，追加 `--apply` 强制重新配色并保存；`--no-model` 使用色表与确定性调色板。预览和应用分别运行模型，不保证两次模型建议相同。命令只处理指定任务的矢量输出，不改原始上传与计算数据。

`GET /api/agent/workflows/{workflowId}/?view=card` 复用完整详情的本人、项目与资源鉴权，只返回卡片需要的状态、阶段名称/状态/任务、已入库成果引用、`stepCount` 和可选的轻量 `modelActivity`；`steps`、`evidence` 为空，`parameters` 为空，不返回原始模型交互、完整阶段结果、`finalStage` 或 `modificationReview`。省略 `view` 或 `view=full` 返回原有完整详情。无效 `view` 返回标准 400 错误。对话历史先读 card，展开过程或审核时按需读 `view=inspection&part=steps|suggestions` 分页；展开实际思考直接使用card快照，不补读明细。已完成任务不轮询，也不再次读取原始对话任务。

综合推理族 `geology_multi_element_reasoning` 与 `geology_generic` 自动入库的成果为 `check.issues`、`apply.lithology/faults/alterations/changes`、`relations.intersections`、`prospect.before_zones/after_zones/evidence`。其余输出仍保留在计算任务中，可下载、用于模型判断、复查、报告和评价，但不创建资源或成果记录。输入绑定所需输出均在上述保留集合内。

上述综合推理仍有工作流步骤引用的计算任务，其全部输出不参与普通计算临时文件的到期清理；删除工作流引用后恢复普通保留周期。此规则不恢复已经过期或已删除的历史文件，也不自动删除历史已入库的中间资源。

对比及讲解的原始蚀变、原始断裂交汇、问题空间范围和实际修改空间范围，按阶段 `results[].outputId` 调用 `GET /api/compute/outputs/{outputId}/preview/?view=map`，直接读取经过 checksum 校验的矢量文件，返回 `geojson`（WGS84），不创建资源。该视图最多 30000 要素，超限、校验失败或缺少 CRS 返回 409，非矢量或无效视图返回 400；原属性预览保持不变。访问仍须实时通过计算输出的项目、任务或已接受共享权限校验。

智能体成果地图入口使用新标签页和 `noopener`，链接携带 `projectTagId` 与工作流标识，不传令牌。新页面优先通过同源 `BroadcastChannel` 交接；原页繁忙或通道不可用时，使用有效Cookie与CSRF通过join加入仍在线的会话。交接失败不注销原页面。

岩性工作副本与修正后成果通过 `default_visualization.symbolization` 的 `uniqueValue` renderer 按实际分类字段分类（优先 `name`）。工作副本初始参考色来自海德乌拉 ArcGIS 图层的38类 CIMSolidFill RGB；逻辑推理成果登记后使用上述全类别智能体建议流程的最终符号化。`GET /api/catalog/resources/{id}/profile/` 的 `defaultVisualization` 返回默认方案及可选 `colorAdvice`（未配置为 `{}`），资源列表不附带方案。常规工作台、对比/讲解页均读取这一矢量符号化；用户已经手动修改的图层样式不覆盖。不涉及栅格前端处理。
> 版本：v0.1.0

## 通用地质推理与任务资料上传（2026-11-03）

逻辑推理项目（code为`02`或`demo-geology-reasoning`）在对话输入区上传资料，发送`AgentRunInput.uploadBatchId`，无需打开工作流抽屉。批次限本人当前项目且不能重复关联其他研究请求，普通项目和演示入口不变。返回的`researchIntent`使用`geology_generic`场景；模型识别的角色完整、唯一且包含地质图时直接进入资料与字段核对。存在未识别资料或缺失地质图时保留角色问题，问题键为`upload_资源ID`，答案为角色键或`skip`；`parameters.roleAnswers`为可编辑建议，完整提交表示明确确认，重复角色或缺失地质图拒绝创建。关联的真实`AgentWorkflow`继续保留本次资料、角色和字段及其确认记录。

字段确认接口可提交`executeAfterMapping=true`，仅允许`geology_generic`的`review_mapping`阶段、`decision=approve`且同时提供`fieldMapping`。用户点击“确认资料并开始分析”后，服务端保存绑定本次字段与输入的执行授权，完成工作副本及已发布算法计划校验后自动启动。省略或false仅确认字段，后续仍需确认初始计划；其他阶段、reject、缺少字段或非布尔值返回400。实际修改仍须逐项或按组批准；质量异常、预算不足和需要专业裁定的事项继续等待处理。资料核对前展示全部文件的角色与名称；未授权执行时可点击“调整资料角色”重新核对，旧计划取消但历史保留，重新确认创建新的工作流与幂等请求，不复用已取消记录。

研究交互`answer`可在待核对角色阶段修改“把第3份资料改为构造线”；完整且唯一的真实模型识别可直接绑定工作流，其他情况经“确认资料角色”后创建。字段阶段“确认字段含义”只确认字段；“确认资料并开始分析”按钮同时提交executeAfterMapping授权。单独计划阶段“确认计划”、建议阶段“只批准岩性类建议”仅作用于当前修订，仍检查字段、计划哈希及建议范围。不能精确识别的文字仅提示使用当前卡片，不由模型推断批准。通用地质明确回答返回200及已完成的后续对话运行，幂等重试返回202；新增回答沿用每日额度，超限429且不执行批准。上传需求最多12000字。会话历史保存同一研究任务与工作流关联，重开时先取轻量card；审批按需读取inspection，执行中轮询card，完成后停止。

批量入口 `POST /api/agent/workflow-uploads/batch/` 接收 multipart 的 `batchId` 和重复 `files` 字段，支持多个文件或一个含子目录的总ZIP。ZIP先完成安全预检，拒绝绝对路径、父目录、符号链接、特殊文件、重复路径与加密条目；累计最多512条目、解压总量不超过 `min(uploadMaxMb, 512MiB)`，不展开嵌套ZIP。系统文件、锁文件及 `.aux.xml`、`.shp.xml` 旁车文件忽略；同目录同名Shapefile组成文件合为一份。每批最多12份资料，沿用单文件导入校验。返回200 `{items, errors}`：成功资料与逐份 `{fileName, detail}` 错误可同时存在；不安全ZIP整包不登记，其他文件继续。请求格式错误或整体上传超限返回400，未登录401，权限不足403，已绑定批次409；旧单文件接口响应不变。

上传完成后请求 `POST /api/agent/workflow-uploads/recognize/`，JSON为 `{batchId, model}`。权限与上传一致，且核验模型授权；仅识别本人当前项目未绑定批次。响应 `{items:[{uploadId,resourceId,role,reason}],questions,source}`，`source` 为 `model` 或 `rules`。模型读取文件名、类型、几何、坐标系、字段与取值示例、要素数和波段数；非法角色、重复角色、错误几何/资料类型或模型失败均退回规则，理由明确“按文件名、类型和几何判断”。未识别地质图返回提示问题。用户可修改建议，生成任务仍走字段含义及执行计划两次确认，不自动执行。

`GET /api/agent/workflows/active/` 在当前项目智能体与MH-workflow授权后，读取本账号唯一活动任务（含暂停），返回 `{item:null}` 或含 `id/goal/workflowType/status/updatedAt/projectId` 的本人摘要。账号并发限制跨项目生效，摘要不含数据或计划。查看与取消使用既有详情、取消接口，并以目标项目ID重新授权；不绕过项目成员、模型或资料权限。前端提供任务名称、场景、状态、更新时间、查看及二次确认取消，取消中的任务在安全边界停止。

逻辑推理项目使用 `ReasoningEffortControl` 的“轻量 / 标准 / 深度”滑杆，不显示“深度思考”开关。默认标准明确发送 `thinkingMode=deep` 与 `reasoningEffort=medium`；轻量为 `deep+low`，深度为 `deep+xhigh`，三档均开启思考。“使用默认强度”恢复标准，用户明确恢复的历史配置优先。模型或策略不支持深度思考时隐藏控件并采用快速模式。业务流启动面板使用同一三档设置，聊天入口的两处控件同步；任务全部执行、审核、返修及上下文归纳请求使用父运行的相同选择，分词与生成一致。固定通用场景不请求算法目录、算子候选、项目资料、场景目录与预设；上传和目标输入不等待历史任务或bootstrap。其他项目保持原控件和任务预算行为。

`POST /api/agent/workflow-uploads/` 以 multipart 上传一个文件和客户端生成的 `batchId`（32位小写十六进制）。矢量支持 Shapefile ZIP、GeoPackage、GeoJSON，栅格支持 GeoTIFF，表格支持 CSV、XLSX，校验和大小限制沿用既有导入服务。栅格大小上限为平台 `uploadMaxMb`。资料登记为 `owner_only` 数据资源（栅格在导入写入时即为 `owner_only`），来源标记 `workflow-upload:<batchId>`，不出现在数据目录、搜索、算子输入候选、地图图层列表、后台数据管理列表与导出、首页和看板统计中；返回识别结果（类型、坐标系、几何、要素数、字段与示例取值）和推荐角色 `roleHint`。每个批次最多12个文件。`GET ...?batchId=` 列出本人当前项目该批次的上传；`DELETE .../{uploadId}/` 只能删除尚未绑定任务的上传，否则返回409。上传需要智能体访问、MH-workflow、智能体调用算子及当前项目 `catalog.add_dataresource` 权限。

`POST /api/agent/workflows/` 使用 `workflowType=geology_generic` 时必须提供 `uploadBatchId`，`inputs` 只能引用该批次资料：`lithology` 必需，`faults`、`coverage`、`units` 与五类蚀变角色可选。规则由服务端选用当前项目已绑定的综合推理试用规则，客户端不传 `rules`。`maxResources` 在创建时按实际运行所用资源核对：三份矢量工作副本、已上传的蚀变栅格、缺失蚀变共用的一份全零栅格和规则表。批次在创建时绑定，已绑定批次再次使用返回409。

worker 首先由模型提出字段对应，任务进入 `waiting_approval`，`plan.fieldMappingReview` 给出各资料的规范字段、建议字段与理由。确认接口在该环节须提交 `fieldMapping`（角色 → 规范字段 → 原始字段或 null）；必需字段必须对应真实字段，否则返回400。确认后平台生成字段规范化的工作副本并进入原有计划确认、执行、建议批准与复查流程。设计说明见 [agent-generic-workflow-20261103.md](agent-generic-workflow-20261103.md)。

## 页面登录生命周期（2026-10-20）

所有角色使用当前页面会话，登录页移除“记住登录状态”。`remember`仅兼容旧请求字段，不再产生持久登录Cookie。登录、注册和游客登录后，客户端生成32字节随机令牌，通过`POST /api/auth/browser-session/`的`start`动作登记页面，再读取私有数据。自动化验收也须完成此步骤，不应仅植入Cookie作为真实登录验收。

令牌保存在`sessionStorage`，不写入URL或持久存储。正常刷新凭原页面标识及令牌resume；新标签优先通过仍在线的同源页面交接。通道不可用或原页未及时响应时，join要求已有有效页面、有效Cookie及CSRF。新打开或浏览器恢复的文档不会直接接受旧会话存储；没有在线页面时不能通过join恢复登录。abandon只结束当前新访问的恢复尝试，不注销其他页面，也不发送可能覆盖新登录Cookie的删除指令。

在线页面每30秒heartbeat，访问租约120秒。后台定时器节流、系统休眠及短暂断网不等于关闭页面：已登记且未显式挂起的页面，可在最后租约到期后12小时内凭原令牌续期。没有有效租约时，Cookie重放仍不能访问私有接口。pagehide通过suspend立即挂起当前页，刷新可在120秒内凭原令牌续接；挂起后heartbeat不能复活页面。主动退出继续立即撤销整个登录会话。

回到前台、页面恢复及请求数据前会按需续期，并合并同时发起的续期。续期请求超时或临时网络失败保留本地登录状态，后续可重试；受保护JSON请求遇到401时，仅在合法续期成功后重试一次。权限撤销、错误令牌与恢复期限耗尽不自动绕过。familyId只用于同次登录下的跨标签退出通知，不承担鉴权，旧登录的迟到通知不能影响新登录。文件、图片及地图瓦片继续使用原Cookie，不在URL传递会话令牌。后台科学任务按其自身持久状态执行，不随浏览器临时断联被取消。

页面登记与续期在短事务中先取得当前Session行的写入位置，再读取并核验最新页面注册信息。SQLite WAL下不能先读旧快照、等待后台worker写入后再升级写事务；这会触发SQLITE_BUSY_SNAPSHOT，普通等待超时不能修复该快照。写入预约本身不更新租约、令牌或序号，后续校验通过后才保存页面状态；同一Cookie的多个页面串行合并，避免丢失其他页面的续期或关闭记录。

## 智能体额度与思考状态（2026-10-16）

`AgentPolicy.dailyRuns/maxSteps/maxResources` 支持 `0` 表示不限每日次数、工具步骤或详细读取资源数。用户及组额度中的 `dailyRuns=0` 表示该条不限制，所有匹配的正数额度取最小值；均为0时不作每日次数限制。工作流资源校验与工具读取使用同一语义，仍逐次核对当前项目、可见性和功能权限。

对话手选数据数量服从`maxResources`，去除旧版固定3项限制；手选算法允许选择一个或多个已发布版本，每项分别核验权限。前端选择框与服务端校验一致，附件数量使用已保存的`maxAttachments`。

任务预算关闭时，问题长度按`min(maxContextTokens*4, maxContextBytes/4)`估算字符额度，去除固定12000字限制；完整请求仍由实际模型分词校验。

输入字节、输入/生成token、任务时限、工作流判断/算子步骤、协议重试和附件数量可由管理员按研究任务设置，不再受旧版固定档位上限限制。角色预算和任务默认值同样放开固定上界，仍要求角色窗口容纳生成额度和输入余量。模型服务的实际窗口、分词检查、取消与超时、并发保护、附件文件大小及全部读写权限保持生效。配置高于实际模型容量不会扩大模型能力。

深度模式仅展示服务真实返回并持久化的思考内容；没有收到思考内容时准确说明该状态，工具结果与最终答复继续独立展示。

Qwen深度工具调用使用提示约束及后端严格JSON协议验证，不发送会压制思考流的`response_format=json_object`；快速模式仍可使用JSON约束。实际服务A/B验证表明，同一问题在开启该约束时没有返回思考内容，去掉后返回原生思考分隔及正文；启用深度开关本身不能证明已收到思考。

## 双Demo科研工作流（2026-10-10）

POST /api/agent/workflows/ 支持 ecology_investigation（植被变化与调查排序）和 geology_correction（初图检查、几何候选、受约束编辑与复核）。同样要求本人智能体权限、当前单项目范围和幂等键。创建先生成可确认计划，不直接执行。

inputs 使用明确资源角色。生态为 early_image、late_image、valid_mask、zones、context；地质为 initial_map、surveys、rules。resourceIds覆盖角色资源，后台maxResources默认3，可配置正数或0（不限）。knowledgeSelection支持auto/manual/all/none，manual领域沿用知识分区协议。两期日期、波段、阈值和权重放parameters，按实际算法manifest验证。

AgentWorkflowStep.decision 为可空公开判断摘要，包含问题、发现、当前判断、待核实项、下一动作、算法理由和实际引用；modelMode区分real/mock。知识引用带整数revision，资源/任务/输出通过实际对象及内部内容校验和核验。摘要用于回查依据，不保存或公开模型内部思维链。

真实模型的结构、最新统计引用或受约束修改校验失败时，每步最多追加一次具体错误反馈，由模型重新作答。plan 保存初始完整请求与各次响应审计；每次请求重新核对完整上下文和权限，actualModelCallCount 累计受原 maxIterations 预算限制，网络、取消和权限异常直接停止。

确认入口仍提交planHash。输入修订、知识版本、算法checksum及下游入库资源在执行前重新授权。needs_review候选会暂停并更新计划哈希；人工批准分析与批准质量产物分别记录，避免跨步骤复用批准。计算成功后完整读取有限统计表，将真实结果保存为下一步输入，再形成下一判断。刷新/重试复用持久步骤和原taskId。

生态更新可传previousWorkflowId，必须引用本人同项目已成功的生态分析。两期影像、掩膜、分区、日期及计算参数保持原绑定；新的context保留原观测并增加证据。更新核实原change产物及入库资源，只重新执行调查排序，plan.previousAnalysis保存旧判断、原统计和新增证据。操作说明见[双Demo本机演示](dual-demo-20261010.md)。

地图支持 /map?resourceIds=资源列表&projectTagId=项目，使用已授权项目切换和既有后端栅格渲染。矢量结果从计算卡进入已入库图层；原始地质图和修正图可一起加载。模拟地图中的参考图及设错清单不登记为业务资源，不进入模型和算子。

## 地质工作流预设与输入校验（2026-10-21）

`GET /api/compute/inputs/` 提供 `fileFormat`，从实际入库文件读取 `fields`、`geometryTypes`、`crs`。源文件无法读取时，列表保留候选及 `unavailableReason`，用于显示原因并禁用选择。按 `resourceId` 精确读取时直接返回问题。工作流资料列表按 `total` 读取全部候选并排除不可用项。地质图与覆盖范围还需校验各自字段及面几何。

`GET /api/agent/research-demos/`仅对请求的当前项目条目返回可选`preset`，其中`inputs`按活动资源稳定code唯一匹配，`parameters`来自已发布算法参数默认值。其他项目保持导航摘要，不公开输入标识。预设缺失或重复时不随意选择旧版本。

`POST /api/agent/workflows/`对`geology_map_review`在创建活动任务前校验三个输入角色、坐标系及参数；返回400与具体角色说明。worker准备时重新验证，计算任务仍执行完整内容、空间关系、规则条件和获批范围检查。修改当前资料、目标、参数或知识范围后，旧计划不可执行；用户重新生成时仅作废尚未执行的初始计划。

重新生成使用`POST /api/agent/workflows/{workflowId}/cancel/`的可选`replacePlanHash`（64字符）。后端在事务内核对当前摘要、`review_plan`阶段、`waiting_approval`状态、尚未授权执行及没有计算任务；条件变化返回409且保留原计划。空请求仍表示普通取消。

制图范围是本次应完整覆盖的面边界，以及水体、未调查区等例外；专家规则是算法执行的结构化条件表，知识依据是供模型对照的具体条目、来源、前提与例外。当前检查支持符合完整覆盖条件的内部漏填及适用地层的时代属性一致性。新图须按输入协议整理字段、覆盖资料与规则；知识不直接包含图斑答案，运行阶段不读取独立验收参考图。阶段顺序固定，模型选择检索词、比较证据、提出允许操作并读取真实结果；规则表目标值与知识正文的语义一致性仍由模型判断，尚无通用的确定性语义校验器。

真实检查没有可直接修正项时，`plan.reviewOutcome`记录`no_changes`或`requires_evidence`及实际检查任务。修正、复核阶段标为跳过，模型继续读取检查输出形成报告；不创建修正结果或修改后的地图。正常修正分支仍逐项批准，且每项引用绑定检索到的知识编号、修订及真实算法版本。

## 用户思考强度（2026-09-24）

智能体 bootstrap 返回 `defaultReasoningEffort`。提交接口在 `thinkingMode=deep` 时接受可选 `reasoningEffort`（`low/medium/xhigh`）。显式选择优先于预算方案强度和后台默认强度；省略时沿用原默认策略。快速模式传入强度返回 400。强度持久化到本轮任务并参与幂等校验，worker 在预算解析后、上下文计数及模型请求前应用。后台深度思考开关与模型能力检查继续生效。

新建后台策略默认强度为 `medium`，逻辑推理项目的新会话默认选择“标准”（`deep` 与 `medium`）；已保存的管理员策略和明确选择继续有效。聊天发起的工作流从绑定的 `requestRunId`（无则 `originRunId`）继承模式、显式强度和任务预算；业务流目录启动从冻结的父运行 `runId` 继承同一设置。核对本人、项目、会话、所选模型及工作流绑定，不接受任意运行编号。后续授权重新核查策略与额度，来源停止、归档或授权收窄即停止执行；执行者和审核者分别核对其实际模型是否支持所选思考模式，不能静默关闭。分词、生成和审计使用一致的模式和强度，思考与正文共用有效生成额度。完整成员审阅和后续非编辑阶段的证据投影与预算规则见[logic-agent-execution.md](logic-agent-execution.md)。

> 本文保留历史业务接入说明。历史 `accessGroupIds`、`audienceGroupIds`、`availableAccessGroups` 只用于兼容元数据，不授予或限制项目内对象访问。项目、内容、工程规则以本文最新章节及上述当前规则为准；不要沿用早期按角色共享、四大类或 all 聚合的示例。

---

## 目录

1. [快速开始](#1-快速开始)
2. [认证与会话管理](#2-认证与会话管理)
3. [数据浏览与目录](#3-数据浏览与目录)
4. [数据导入](#4-数据导入)
5. [数据查询](#5-数据查询)
6. [数据导出](#6-数据导出)
7. [地图图层](#7-地图图层)
8. [栅格数据管理](#8-栅格数据管理)
9. [异步任务管理](#9-异步任务管理)
10. [搜索](#10-搜索)
11. [后台管理](#11-后台管理)
12. [最佳实践](#12-最佳实践)
13. [常见问题（FAQ）](#13-常见问题faq)
14. [版本控制与变更历史](#14-版本控制与变更历史)

---

## 1. 快速开始

### 功能简介

时空智能服务平台是一个用于管理、计算和共享多领域科研数据的综合系统。平台支持矢量数据、栅格数据、表格数据等多种数据类型的导入、查询、可视化和导出。

### 技术架构

| 层级 | 技术栈 |
|------|--------|
| 前端 | React + Vite + Ant Design + Mapbox GL JS |
| 后端 | Python + Django + GeoPandas + GDAL + Rasterio |
| 数据存储 | SQLite（业务数据）、GeoPackage（矢量数据）、原始栅格文件 |

### 核心概念

**数据资源（DataResource）**：平台中的基本数据单元，代表一个独立的数据集，如"胡杨林分布图"或"DEM高程数据"。

**数据目录（DataCatalog）**：用于组织数据资源的分类树结构，支持多级目录。

**地图图层（MapLayer）**：数据资源在地图上的可视化表现形式，分为矢量图层和栅格图层。

**栅格数据集（RasterDataset）**：经过预处理的栅格文件，支持瓦片服务和符号化渲染。

### 首次接入流程

```
1. 获取系统配置
   ↓
2. 用户注册/登录
   ↓
3. 浏览数据目录
   ↓
4. 查询/导出数据
```

### SDK 示例

**JavaScript / TypeScript（Hey API）**

前端项目使用 `@hey-api/openapi-ts` 生成 `frontend/src/api/generated/` 下的类型、SDK 和 fetch client。业务代码优先使用 `frontend/src/api/client.ts` 导出的 `api` 对象；新增 API 方法时应通过 Hey API 生成的 SDK 函数调用 OpenAPI 中定义的路径。

```typescript
import { getBootstrap } from "../frontend/src/api/generated";
import { client } from "../frontend/src/api/generated/client.gen";

// 平台浏览器端默认使用同源入口，避免跨域与 CSP 配置漂移。
client.setConfig({ baseUrl: "", credentials: "include" });

// 获取系统配置
const { data: config, error } = await getBootstrap();

if (error) {
  throw new Error(error.detail);
}

console.log("系统名称:", config.systemName);
console.log("是否开放注册:", config.allowRegistration);
```

`docs/openapi.yaml` 的首个 `servers` 条目必须保持为同源 `/`，因此重新生成的默认客户端不会写死 `localhost`。只有独立脚本或外部系统直连后端时，才应显式把 `baseUrl` 覆盖为目标 API 地址。

OpenAPI 规范更新后，在前端目录运行：

```bash
pnpm run generate:api
pnpm run check:api
pnpm run api:docs
```

`api:docs` 和 `api:bundle` 的输出属于前端生成物，保存在 `frontend/generated/`，不作为人工维护文档编辑。

### API 契约规范

Hermes 网页入口使用上游 Sessions、Runs 和 SSE。浏览器通过 Django 同源代理访问。SSE 提供工具进展和运行状态，会话记录通过 `tool_call_id` 关联原生调用与回执，重连后可从记录读取任务清单、来源与成果。模型、技能、工具和平台业务流的接入见 [Hermes 网页开发](hermes-web.md)。

逻辑推理审核的 `reviewIndex.candidateIds` 保存统一待核查疑点的冻结 ID；分页时以索引维持全选。`candidateAction: review` 表示所选对象由实际算子重新核对并保持原状，不计为数据修改。未选择对象不产生处置授权。

Agent能力准入、参数与执行规则见[平台API与Agent能力开放规范](agent-api-governance.md)。`GET /api/agent/capabilities/`要求正式登录、当前单项目及智能体权限，返回经当前策略过滤的工具合同，不读取业务资料或执行业务操作。目录中的参数Schema和运行合同由OpenAPI的`x-agent-tools`生成，构建必须通过`agent:contracts:check`，发现能力不授予执行或对象访问权。

`GET /api/agent/runs/{runId}/tool-calls/`按offset和limit读取本人的当前项目调用回执，limit为1至100。回执不返回实际参数值；成功调用仍通过resultRefs指向真实任务或对象。通用工具执行使用同一生成参数合同及可用性判断，失败提供兼容detail的code、retryable、requestId和fieldErrors；参数修正与同参数重试分别处理，权限和结构故障不盲目重试。动态算法输入继续由冻结manifest校验。

超管项目删除先通过 `GET /api/projects/{projectTagId}/deletion-preview/` 检查范围，再提交 `DELETE /api/projects/{projectTagId}/`，携带完整名称、独占内容清理确认及短期令牌。公开项目、有活动任务、内容或共享关联已变化时拒绝删除。独占的原始资料、任务、成果及可确认归属的文件会清理；其他项目引用、共享邀请、共用存储及无法确认独占的内容保留，不扩大其访问范围。项目从可用和分配清单移除，内部保留停用的审计身份及原编码；不能通过普通编辑重新启用，也不复用该编码。共享文件通过真实路径和文件身份核对，符号链接与硬链接不能导致共用文件或数据库被误删。新增可空 `Project.deleted_at` 列，通过标准 full 发布及兼容检查。

业务流定义的 `BusinessFlowNode.contract` 为可选节点执行合同，缺省保持旧节点行为；运行状态增加有界 `toolProgress` 和 `recovery`。节点决定沿用原接口，`retry_recovery` 携带当前节点 `recoveryInputs / recoveryParameters`，`skip_node` 仅供定义允许且无人工门禁的通用节点；不批准科研结果、不重置额度。工具观察正文只保留在节点私有证据中，公共轮询与事件仅投影摘要。完整合同和权限约束见 `business-flows.md`。

`docs/openapi.yaml` 是唯一权威 API 契约，使用 OpenAPI 3.1.0。新增、删除或修改接口时，先更新契约，再同步后端实现、前端类型、mock 示例和文档说明。

业务流的可选`executionMode=main_agent`启用任务级主执行循环，旧定义省略时保留节点执行。可选`skill`只保存短核心和节点说明，随不可变版本固定。运行及节点trace的`mainAgent`仅返回身份与技能摘要；trace的`nodeId=_main`按需聚合同一主执行会话，普通节点仍按节点筛选，独立审核不混入主执行调用。

强制规则：

- `operationId` 使用唯一 camelCase 名称。
- 公共接口显式声明 `security: []`，登录后接口声明 `sessionAuth`。
- 所有参数、请求体、响应 schema 和错误响应都必须有清晰 `description`。
- 错误响应统一使用 `ErrorResponse`，至少包含 `detail` 字段。
- API 未认证返回 JSON `401 {"detail":"请先登录"}`，CSRF 失败返回 JSON `403 {"detail":"CSRF 验证失败"}`，不得返回登录页 HTML 或 Django HTML 错误页。
- OpenAPI 3.1 可空字段使用 JSON Schema 语义，例如 `type: [integer, "null"]`，不使用 `nullable: true`。
- Prism 示例维护在 `mock/prism/examples/*.json`，生成的 `mock/prism/openapi.prism.json` 不手写维护。

修改 API 后运行：

```bash
cd frontend
pnpm run generate:api
pnpm run check:api
pnpm run api:changes:check
pnpm run api:docs
pnpm run api:lint
```

### Prism Mock Server

前端可在没有真实后端的情况下使用 Prism mock server：

```bash
cd frontend
pnpm run mock:build
pnpm run mock:api
pnpm run dev:mock
```

也可以一条命令同时启动 Prism 和 Vite：

```bash
cd frontend
pnpm run dev:with-mock
```

`dev:mock` 会通过 `.env.mock` 将 Vite `/api` 代理到 `http://127.0.0.1:4010`。Mock 响应样例位于 `mock/prism/examples/`，由 `pnpm run mock:build` 注入到 `mock/prism/openapi.prism.json`。

### 登录页公开概览接口

新版登录页包含平台品牌、能力标签、数据统计卡片、服务状态点阵和版本信息。为避免前端硬编码统计口径，后端需要提供公共概览接口：

```typescript
const { data: overview, error } = await client.GET("/api/login/overview/");

if (error) {
  throw new Error(error.detail);
}

console.log(overview.platform.chineseName);
console.log(overview.metrics.map((item) => item.displayValue));
```

`GET /api/login/overview/` 无需认证，专门服务登录页公开展示内容；它不同于 `/api/admin/dashboard/`，后者需要登录和后台权限，不能直接用于未登录的首页。该接口不得返回敏感路径、用户信息、权限组明细、内部服务器资源或未公开数据清单。

登录页字段和前端展示关系：

| 前端区域 | OpenAPI 字段 | 后端实现口径 |
| --- | --- | --- |
| 中文名称、英文名称、GPEDSP、版本型号 | `platform` | 来自系统设置或后端常量，需与软件发布版本保持一致 |
| 主标题上方标签、一句话概述、能力标签 | `hero` | 后端返回可配置文案，前端只负责排版展示 |
| 四个统计卡片 | `metrics` | 当前需要 `dataResources`、`thematicLayers`、`monitoringSites`、`coveredBasins` 四项，返回原始 `value` 和格式化 `displayValue` |
| 平台服务状态 | `serviceStatus.services` | 返回资源目录、图层服务、权限认证三个公开状态，不暴露内部错误堆栈 |
| 点阵图例与数量 | `serviceStatus.nodeSummary` | 返回 `normal`、`warning`、`risk` 数量和图例，前端据此渲染状态点阵 |
| 底部统计说明 | `footer.statisticsNotice` | 说明统计口径是否已接入后端概览接口 |

推荐后端将该接口结果短时间缓存，例如 60 秒到 5 分钟；数据资源、图层和监测站点数量不要求实时到秒级，但应与后台 Dashboard 或数据管理统计口径保持一致。

### 地图缩略图同源瓦片

主界面右侧“当前视角平面缩略图”必须通过平台同源接口加载底图瓦片，禁止前端直接把 Mapbox、OSM 等第三方瓦片域名写入 `<img>`。同源接口为：

```text
GET /api/map/thumbnail-tiles/{z}/{x}/{y}.png
```

后端按当前 `application.map` 配置选择 Mapbox 或 OSM 源，成功获取后缓存到业务数据目录下的 `media/map-thumbnail-tiles/`，缓存命中时按图片文件头保留真实 MIME 类型。当外部瓦片源暂时不可达且本地无缓存时，接口仍返回本地生成的 Web Mercator 2D 世界地图瓦片，避免无缓存的新电脑访问平台时出现黑屏或仅显示前端内置兜底图。

前端缩略图只需要生成同源 URL，例如：

```typescript
const tileUrl = `/api/map/thumbnail-tiles/${z}/${x}/${y}.png`;
```

该接口不暴露敏感业务数据；返回内容可能是 `image/png`、`image/jpeg`、`image/webp`、`image/avif` 或本地兜底 `image/svg+xml`，非法瓦片坐标返回标准 `ErrorResponse`。

制图预览、鹰眼与正式导出统一使用 `?purpose=export`。此模式只返回真实 Mapbox/OSM 瓦片或真实缓存；上游失败且无缓存时返回 `503 {"detail":"制图底图服务暂时不可用，请稍后重试或检查服务器到 Mapbox/OSM 的网络连接"}`，设置 `Cache-Control: no-store` 和 `Retry-After: 2`。上游连接超时为 10 秒，前端等待完整瓦片后再合成，并有一次自动重试。普通缩略图缺省 `purpose=thumbnail` 维持 4 秒超时与简化背景行为。未知 purpose 返回 400。两种模式 URL 不同，制图不会命中浏览器之前缓存的简化背景。

### 浏览器底图访问凭证

Mapbox 与天地图的浏览器端访问凭证统一保存在运行 TOML 的 `[application.map]` 中：

```toml
[application.map]
default_basemap = "satellite"
mapbox_access_token = ""
tianditu_access_token = ""
```

`tianditu_access_token` 是可选配置。旧配置文件没有该键时，后端按空字符串加载，`GET /api/bootstrap/` 和 `GET /api/admin/settings/` 仍会返回 `map.tiandituAccessToken: ""`，因此现有部署无需配置迁移即可启动。具备 `core.manage_system_settings` 权限的管理员可通过 `POST /api/admin/settings/` 的 `map.tiandituAccessToken` 更新或清空该值，修改会与其他 application 设置一样原子写回启动时指定的源 TOML。

`default_basemap` 的正式选项为 `satellite`、`mapbox-streets`、`tianditu-vector` 和 `tianditu-imagery`；其中 `tianditu-imagery` 使用天地图球面墨卡托 `img_w + cia_w` 影像与中文影像注记组合。`img_w` 固定以 z16 作为平台可靠影像上限，地图继续放大时由 Mapbox GL overscale 最后一级影像，不再请求会返回“该区域无影像”占位图的 z17；`cia_w` 注记继续使用其 z18 上限。历史 `osm` 值只作为兼容输入，并在管理员下次保存系统设置时迁移为 `satellite`。OSM 匿名公共瓦片只在四项正式底图均不可用时作为隐藏技术兜底。

这两个字段都会通过公共 Bootstrap 接口下发给浏览器，只能保存供应商明确允许公开使用的浏览器端 Token/Key，不得保存 Mapbox `sk.*`、下载账户密码或其他服务端私密凭证。管理员接口只接受 Mapbox `pk.*` 公开 Token，并要求天地图 Key 为控制台签发的 32 位字母数字串；该格式校验不能替代供应商控制台中的“浏览器端”类型、生产域名白名单和配额检查。生产环境应为开发、测试和生产分别申请凭证，并在供应商控制台配置可用的域名来源限制和配额告警。天地图瓦片请求使用 `tk` 参数；平台接入球面墨卡托 WMTS 时应使用 `_w` 服务。服务端代理、长期缓存或 CDN 分发需要单独的服务端凭证及供应商书面许可，不使用本浏览器配置替代。

**Python**

```python
import requests

session = requests.Session()
base_url = "http://localhost:8000/api"

# 获取系统配置
config = session.get(f"{base_url}/bootstrap/").json()
print(f"系统名称: {config['systemName']}")
print(f"是否开放注册: {config['allowRegistration']}")
```

---

## 2. 认证与会话管理

### 功能简介

平台采用 Django 内建的 Session 认证机制，基于 Cookie 维持会话。所有需要身份验证的操作都依赖于有效的会话。

### 使用场景

- 用户首次访问系统需要注册账号
- 已有账号的用户登录系统
- 前端应用检查用户登录状态
- 用户退出系统

### 前置条件

- 系统已正常运行
- 首次迁移后系统会自动创建用户名为 `admin` 的完整功能账号和 `超级管理员` 角色；该账号是普通用户，完整功能来自角色权限。未设置 `HUYANG_SUPERADMIN_PASSWORD` 时，随机初始密码写入业务数据目录；服务器启动时会向控制台打印账号用户名和初始/配置密码，可通过 `docker logs` 查看。
- 注册功能已开放（可通过 `/api/bootstrap/` 接口查询 `allowRegistration` 字段）

### 集成流程

```
获取 CSRF Token
   ↓
用户登录/游客登录/注册
   ↓
获取用户信息
   ↓
后续请求携带凭证
```

### 实现步骤

#### Step 1: 获取 CSRF Token

在执行任何写操作（POST）之前，必须先获取 CSRF Token。系统会设置 `csrftoken` Cookie，后续请求需从 Cookie 中读取此值并通过 `X-CSRFToken` 请求头传递。

```javascript
// JavaScript
await fetch("/api/auth/csrf/", { credentials: "include" });
```

```python
# Python
session.get(f"{base_url}/auth/csrf/")
```

如果未携带有效 CSRF Token，后端返回 JSON `403`：

```json
{"detail": "CSRF 验证失败"}
```

受保护 API 未登录时返回 JSON `401`：

```json
{"detail": "请先登录"}
```

API 不应返回登录页 HTML 或 Django HTML 错误页，前后端和 mock server 都按 `ErrorResponse.detail` 处理错误。

#### Step 2: 用户登录

使用用户名和密码进行登录。登录成功后，系统会建立会话并返回用户信息。

```javascript
// JavaScript
const response = await fetch("/api/auth/login/", {
  method: "POST",
  credentials: "include",
  headers: {
    "Content-Type": "application/json",
    "X-CSRFToken": getCookie("csrftoken"),
  },
  body: JSON.stringify({
    username: "researcher1",
    password: "your_password",
    remember: true, // true: 持久会话; false: 关闭浏览器即失效
  }),
});
const { user } = await response.json();
```

```python
# Python
response = session.post(f"{base_url}/auth/login/", json={
    "username": "researcher1",
    "password": "your_password",
    "remember": True,
})
user = response.json()["user"]
```

#### Step 3: 游客登录

无需输入账号密码，可使用系统维护的专用游客账号建立会话。游客账号用户名固定为 `guest`，显示名为“游客”，不可使用密码登录；账号只归属 `游客` 角色。游客角色默认不具备任何功能权限。管理员可在认证授权中调整游客角色权限，但游客系统账号不能被删除、停用、重置密码、改角色或单独授予直授权限，`游客` 内置角色也不能删除或重命名。

```javascript
// JavaScript
const response = await fetch("/api/auth/guest-login/", {
  method: "POST",
  credentials: "include",
  headers: {
    "Content-Type": "application/json",
    "X-CSRFToken": getCookie("csrftoken"),
  },
});
const { user } = await response.json();
```

```python
# Python
response = session.post(f"{base_url}/auth/guest-login/")
user = response.json()["user"]
```

#### Step 4: 用户注册

如果系统开放了注册功能，新用户可以通过注册接口创建普通账号。完整功能账号由首次初始化流程自动创建，并自动归属 `超级管理员` 角色。自助注册邮箱必填，后端统一保存为小写并保证非空邮箱唯一；当前过渡阶段不发送验证邮件。

`accountPurpose` 只表达账号用途：`standard` 直接注册普通用户，`research` 仍先注册为普通用户，同时提交一条待审核的科研用户角色申请。注册请求不能直接授予科研用户、平台管理员或超级管理员权限。

```javascript
// JavaScript
const response = await fetch("/api/auth/register/", {
  method: "POST",
  credentials: "include",
  headers: {
    "Content-Type": "application/json",
    "X-CSRFToken": getCookie("csrftoken"),
  },
  body: JSON.stringify({
    username: "researcher1",
    email: "researcher1@example.com",
    password: "SecurePass123!",
    passwordConfirm: "SecurePass123!",
    accountPurpose: "research",
    displayName: "张研究员",
    department: "生态监测组",
    applicationReason: "需要上传和导出长期监测数据",
  }),
});
```

```python
# Python
response = session.post(f"{base_url}/auth/register/", json={
    "username": "researcher1",
    "email": "researcher1@example.com",
    "password": "SecurePass123!",
    "passwordConfirm": "SecurePass123!",
    "accountPurpose": "research",
    "displayName": "张研究员",
    "department": "生态监测组",
    "applicationReason": "需要上传和导出长期监测数据",
})
```

具备 `core.manage_auth` 的管理员通过 `GET /api/admin/role-applications/` 查看申请，并通过 `POST /api/admin/role-applications/{applicationId}/review/` 提交 `approve` 或 `reject`。批准后系统移除普通用户角色并加入科研用户角色，同时保留该用户已有的其他自定义角色；拒绝不会改变现有普通用户权限。

平台管理员和超级管理员都不能通过自助注册或角色申请获得。平台管理员角色只能由超级管理员在后台创建用户或调整角色时分配；超级管理员继续由系统初始化和受保护的管理员流程维护。

当前阶段尚未接入邮件验证码和邮件找回密码。登录页“忘记密码”入口应提示用户联系平台管理员；管理员继续通过 `POST /api/users/{userId}/password/reset/` 生成一次性展示的新密码。

超级管理员在后台 `POST /api/users/` 创建账号时邮箱选填；普通管理员仍须填写邮箱，自助注册要求保持。非空邮箱继续校验格式并规范化去重。仅超级管理员可同时提交 `projectIds`（启用私有项目数组）和 `allowPublicProject`（默认true）设置可见项目；普通管理员提交任一项目配置字段返回403。关闭公开项目须至少选择一个启用私有项目。账号、角色、资料和项目成员关系在同一事务保存，验证失败不会留下半成品账号；省略项目配置保留默认公开行为。初始密码仅在创建响应展示/复制一次，登录密码按单向哈希保存。

后台用户操作新增“修改用户名”：仅超级管理员可在 `POST /api/users/{userId}/` 单独提交 `username`；`UserInfo.canRenameUsername`提供可用性标记。用户名按Django字段规则及唯一性校验，改名保留用户ID、密码哈希、项目、工程和聊天关系；新登录使用新名。初始化管理员与系统游客仍以系统专用名称识别，禁止改名或将其他账号改为其保留名。普通管理员提交username返回403。状态更新和删除规则保持。

#### Step 5: 检查登录状态

前端应用可以通过此接口检查当前用户的登录状态和权限信息。

```javascript
// JavaScript
const response = await fetch("/api/auth/me/", { credentials: "include" });
const data = await response.json();

if (data.authenticated) {
  console.log("当前用户:", data.user.displayName);
  console.log("用户权限:", data.user.permissions);
} else {
  // 未登录，跳转到登录页
}
```

```python
# Python
response = session.get(f"{base_url}/auth/me/")
data = response.json()

if data["authenticated"]:
    print(f"当前用户: {data['user']['displayName']}")
else:
    print("未登录")
```

### 权限系统

平台采用两层权限模型：

**功能权限**：控制用户可以执行的操作类型，如浏览数据、查询数据、加载图层等。

**数据访问权限**：控制用户可以访问的具体数据资源，通过角色进行管理；后端实现仍使用 Django Group。

| 权限标识 | 权限分组 | 功能说明 |
|----------|----------|----------|
| `core.view_operation_logs` | 后台权限 | 查看操作日志 |
| `core.view_system_logs` | 后台权限 | 查看系统日志 |
| `core.manage_system_settings` | 后台权限 | 修改系统设置 |
| `core.manage_data_backup` | 后台权限 | 管理数据备份；默认仅超级管理员角色具备 |
| `core.view_all_operation_logs` | 日志权限 | 查看所有用户日志 |
| `core.view_own_operation_logs` | 日志权限 | 只能查看自己的日志 |
| `core.view_group_operation_logs` | 日志权限 | 查看已配置角色成员的日志 |
| `core.view_dashboard_resource_card` | 概览权限 | 查看概览数据资源卡片 |
| `core.view_dashboard_layer_card` | 概览权限 | 查看概览图层数卡片 |
| `core.view_dashboard_raster_card` | 概览权限 | 查看概览栅格数量卡片 |
| `core.view_dashboard_user_card` | 概览权限 | 查看概览用户数量卡片 |
| `core.view_dashboard_active_users_card` | 概览权限 | 查看概览活跃用户卡片 |
| `core.view_dashboard_system_card` | 概览权限 | 查看概览系统信息 |
| `core.view_data_overview` | 概览权限 | 查看数据概览中的“我可见”范围、兼容旧版全局统计和上传用户统计；“我上传”概览无需此权限 |
| `core.browse_data` | 数据权限 | 浏览数据目录和资源 |
| `core.query_data` | 数据权限 | 执行数据查询 |
| `core.load_vector_layer` | 数据权限 | 加载矢量图层 |
| `core.load_raster_layer` | 数据权限 | 加载栅格图层 |
| `core.custom_symbolization` | 数据权限 | 自定义符号化规则 |
| `core.ai_interpretation` | 数据权限 | 使用 AI 智能解译 |
| `catalog.export_dataresource` | 数据权限 | 导出数据资源 |
| `catalog.add_dataresource` | 数据权限 | 新增数据资源和提交导入 |
| `catalog.view_dataresource` | 数据权限 | 查看存量数据资源清单 |
| `catalog.change_dataresource` | 数据权限 | 编辑数据资源、启停状态、默认可视化和访问范围 |
| `catalog.delete_dataresource` | 数据权限 | 删除数据资源 |
| `catalog.add_workspacescene` | 数据权限 | 新增工程或专题 |
| `catalog.view_workspacescene` | 数据权限 | 查看工程或专题 |
| `catalog.change_workspacescene` | 数据权限 | 编辑工程或专题 |
| `catalog.delete_workspacescene` | 数据权限 | 删除工程或专题 |
| `catalog.add_mapcomposition` | 数据权限 | 新建专题出图稿 |
| `catalog.view_mapcomposition` | 数据权限 | 查看专题出图稿 |
| `catalog.change_mapcomposition` | 数据权限 | 编辑专题出图稿 |
| `catalog.delete_mapcomposition` | 数据权限 | 永久删除专题出图稿、全部版本记录和成果文件 |
| `catalog.export_mapcomposition` | 数据权限 | 导出专题图成果 |
| `catalog.publish_mapcomposition` | 数据权限 | 发布或下架专题图成果 |
| `catalog.view_resultartifact` | 成果权限 | 查看访问角色范围内的导入成果和平台分析成果；进入成果管理的前置权限 |
| `catalog.add_resultartifact` | 成果权限 | 导入成果文件；导入操作还必须同时具备成果查看和发布权限 |
| `catalog.download_resultartifact` | 成果权限 | 下载成果原文件；不影响在线预览权限 |
| `catalog.publish_resultartifact` | 成果权限 | 直接发布、更新发布范围或下架成果文件 |
| `catalog.delete_resultartifact` | 成果权限 | 永久删除本人或管理范围内的成果记录和对应文件 |
| `raster.manage_raster_dataset` | 数据权限 | 管理栅格数据集 |
| `core.manage_feature_permissions` | 人员权限 | 配置角色和功能权限 |
| `core.create_user` | 人员权限 | 在后台新建用户账号 |
| `core.manage_auth` | 人员权限 | 修改认证授权 |

初始化会自动创建 `超级管理员`、`平台管理员`、`科研用户`、`普通用户` 和 `游客` 五个内置角色。`超级管理员` 默认拥有全部平台功能权限；`平台管理员` 负责日常用户、权限、日志和数据运维；`科研用户` 具备上传、导出、专题制图和科研分析能力；`普通用户` 默认用于浏览、查询、加载图层和查看共享成果；`游客` 只通过专用游客会话访问明确公开的内容。对象包含 `游客` 访问角色即表示公开共享，普通用户、科研用户和管理员登录后仍继承该公开可见范围。管理员新建用户时必须指定至少一个角色，自助注册用户始终先加入 `普通用户` 角色。

成果相关默认权限矩阵如下。访问角色决定“能看到哪一项成果”，功能权限决定“能对已经可见的成果做什么”；两者必须同时满足。

| 用户类型 | 专题图成果 | 导入/分析成果 | 默认管理范围 |
|----------|------------|---------------|--------------|
| 超级管理员 | 查看、制图、导出、发布、还原、删除 | 查看、导入、下载、发布/下架、删除 | 全部对象 |
| 平台管理员 | 查看、制图、导出、发布、还原、删除 | 查看、导入、下载、发布/下架、删除 | 全部对象 |
| 科研用户 | 查看、制图、导出、发布、还原、删除 | 查看、导入、下载、发布/下架、删除 | 本人创建对象可管理；他人成果按发布角色查看/下载 |
| 普通用户 | 查看发布范围包含自身角色的专题图 | 查看发布范围包含自身角色的成果 | 默认不可导入、下载、发布或删除 |
| 游客 | 查看明确发布给游客角色的专题图 | 查看明确发布给游客角色的成果 | 默认不可导入、下载、发布或删除 |

成果导入是“导入并正式发布”这一原子业务动作，因此账号必须同时具备 `catalog.view_resultartifact`、`catalog.add_resultartifact` 和 `catalog.publish_resultartifact`。成果下载独立由 `catalog.download_resultartifact` 控制。删除只允许对象所属用户或平台管理主体执行，并仍要求 `catalog.delete_resultartifact`；给普通查看者单独授予删除权限不会扩大其对象管理范围。

用户最终生效的功能权限由角色权限和单用户直授权限合并得到，再扣除用户主动关闭的权限。后台用户列表返回 `groupPermissions` 表示角色继承权限，`directPermissions` 表示单独授予该用户的功能权限，`disabledPermissions` 表示单独关闭权限，`effectivePermissions` 表示最终生效权限；具备 `core.manage_auth` 和 `core.manage_feature_permissions` 的管理员可通过 `POST /api/users/{userId}/permissions/` 写入其他用户的 `directPermissions`、`disabledPermissions` 和 `operationLogGroupIds`。关闭继承权限时不修改角色本身，只写入该用户的单独关闭列表。当前登录用户不能在认证授权页修改自己的权限，应在用户设置中调整主动关闭权限。

角色配置采用二次授权边界：新建角色并设置权限需要同时具备 `core.manage_auth` 和 `core.manage_feature_permissions`；更新角色时，改名或删除等不含 `permissions` 的操作只要求 `core.manage_auth`，请求体只要包含 `permissions` 就必须额外具备 `core.manage_feature_permissions`。五个内置角色均不可删除或重命名；超级管理员角色对非超级管理员隐藏且权限集合锁定，其他内置角色的权限可由具备双权限的管理员调整。

系统账号和管理目标还有独立保护：`游客` 角色只允许专用 guest 账号持有，guest 不能删除、停用、重置密码、修改角色或配置直授权限；平台管理员角色只能由超级管理员分配，平台管理员账号作为受保护目标，非超级管理员不能修改其状态、密码、角色、权限或删除账号。

### 最佳实践

- **CSRF Token 管理**：建议在应用初始化时获取一次 CSRF Token，后续请求自动从 Cookie 中读取。
- **会话持久化**：对于长期使用的应用，设置 `remember: true` 以保持会话。
- **权限检查**：在执行操作前，先检查用户是否具备相应权限，避免不必要的 API 调用。
- **错误处理**：妥善处理 401（未认证）和 403（权限不足）响应，引导用户进行相应操作。

### FAQ

**Q: 为什么收到 401 错误？**

A: 401 表示未认证。可能原因：
- 未登录或会话已过期
- Cookie 未正确携带（确保设置了 `credentials: "include"`）

**Q: 为什么收到 403 错误？**

A: 403 表示权限不足。可能原因：
- 用户不具备该功能权限
- 数据资源设置了访问限制，用户不在允许的角色中

**Q: 如何处理会话过期？**

A: 当收到 401 响应时，应引导用户重新登录。可以在前端全局拦截 401 响应并跳转到登录页。

**Q: 注册时提示"当前系统未开放自助注册"怎么办？**

A: 系统管理员可以在后台配置中关闭注册功能。如需注册，请联系管理员。

### API Reference

详见 API Reference（OpenAPI）。

---

## 3. 数据浏览与目录

### 功能简介

数据目录功能用于组织和浏览平台中的所有数据资源。支持树形目录结构，便于用户按分类查找所需数据。

### 使用场景

- 构建数据目录树导航
- 浏览特定分类下的数据资源
- 按条件筛选数据资源
- 获取数据资源的详细元数据

### 前置条件

- 用户已登录
- 用户具备 `core.browse_data` 权限

### 集成流程

```
获取数据目录树
   ↓
浏览/筛选数据资源
   ↓
获取资源详情（可选）
```

### 实现步骤

#### Step 1: 获取数据目录树

获取所有已激活的数据目录及其关联的数据资源，用于构建前端导航树。

```javascript
// JavaScript
const response = await fetch("/api/catalog/directories/", {
  credentials: "include",
});
const { items } = await response.json();

// items 为目录数组，每个目录包含 resources 字段
items.forEach((dir) => {
  console.log(`目录: ${dir.name}`);
  dir.resources.forEach((res) => {
    console.log(`  - ${res.name} (${res.dataType})`);
  });
});
```

```python
# Python
response = session.get(f"{base_url}/catalog/directories/")
directories = response.json()["items"]

for dir in directories:
    print(f"目录: {dir['name']}")
    for res in dir["resources"]:
        print(f"  - {res['name']} ({res['dataType']})")
```

#### Step 1.1: 获取平台数据分类架构

`GET /api/data-schema/summary/` 返回甲方确认的四大类权威业务分类、数据库分层、核心实体和前端目录树。四个一级类为基础地理信息数据、胡杨生境数据、胡杨空间分布信息和胡杨专题数据；资源只能挂接到可选择的叶节点。该接口只读，需要登录态和 `core.browse_data` 权限。`taxonomyVersion` 标识当前分类版本，`catalogTree` 节点提供稳定 `categoryCode`、完整路径和 `selectable` 状态。

```javascript
// JavaScript
const response = await fetch("/api/data-schema/summary/", {
  credentials: "include",
});
const schema = await response.json();

console.log(schema.domains.map((domain) => domain.name));
console.log(schema.taxonomyVersion);
console.log(schema.catalogTree);
```

该接口用于前端展示“平台到底管理哪些数据”和“这些数据对应哪些核心表”，不替代实际数据资源列表。实际文件、表格、图层仍通过 `DataResource`、`MapLayer`、`RasterDataset` 等既有资源接口管理；标准业务实体通过新增的 `standards`、`ecology`、`omics` 后端模型承接。

#### Step 2: 筛选数据资源

支持按权威业务分类、物理数据类型、空间属性、兼容业务标签、来源、提供者和日期范围筛选数据资源。业务分类与展示能力正交：同一个土壤分类可以同时包含矢量、栅格和普通表格。

```javascript
// JavaScript
  const params = new URLSearchParams({
    spatialClass: "spatial", // 技术展示能力: spatial / non_spatial
    dataType: "vector",      // 数据类型: vector / raster / gene / table / document / image
  categoryCode: "distribution_vector", // 权威业务分类；父节点自动包含后代
  q: "胡杨",              // 名称模糊搜索
});

const response = await fetch(`/api/catalog/resources/?${params}`, {
  credentials: "include",
});
const { items } = await response.json();

// items 只包含业务库登记的 DataResource，id 为 number
```

```python
# Python
response = session.get(f"{base_url}/catalog/resources/", params={
    "spatialClass": "spatial",
    "dataType": "vector",
    "categoryCode": "distribution_vector",
    "q": "胡杨",
})
resources = response.json()["items"]
```

`categoryCode` 是 V1 权威主分类。传一级节点时返回其全部后代资源，传叶节点时精确筛选；`classificationStatus=pending` 可查看尚待人工归类的历史资源。旧 `category` 查询参数在兼容期保留。

`spatialClass` 和 `dataType` 仍用于决定资源怎样存储、能否进入地图工作台；`domainType` 仅作为历史接口和既有可视化模板的兼容标签，不再驱动一级导航。资源响应中的 `categoryPath`、`availableViews` 和 `defaultView` 应作为前端面包屑与动作分发依据。

#### Step 2.1: 查询种质资源清单

`GET /api/germplasm/accessions/` 返回标准化种质资源清单，当前用于承接 DNA 样品清单中的样品编号、采集地点、性别、经纬度、海拔、资源类型和核心资源标记。接口支持 `q`、`taxon`、`site`、`isCore`、`current`、`pageSize` 查询参数；需要登录态和 `core.browse_data` 权限。无数据时返回 `{ items: [], total: 0, current, pageSize }`。

```javascript
// JavaScript
const params = new URLSearchParams({
  q: "GA1",
  taxon: "胡杨",
  site: "阿克苏",
  isCore: "true",
  current: "1",
  pageSize: "20",
});
const response = await fetch(`/api/germplasm/accessions/?${params}`, {
  credentials: "include",
});
const page = await response.json();

page.items.forEach((item) => {
  console.log(item.accessionCode, item.sampleCode, item.sourceSite?.name);
});
```

种质资源通过 `GermplasmAccession` 关联 `BiologicalSample`、`Taxon`、`Site` 和来源 `DataResource`。如果来源资源设置了访问角色，接口会沿用现有数据资源可见性规则；来源资源为空的记录视为尚未完成资源归档，但仍可作为待治理业务记录返回。

#### Step 3: 获取资源详情

获取指定数据资源的完整元数据，包括字段信息、空间范围等。

```javascript
// JavaScript
const resource = items[0];
const response = await fetch(`/api/catalog/resources/${resource.id}/profile/`, {
  credentials: "include",
});
const profile = await response.json();

console.log("资源名称:", profile.resource.name);
console.log("要素数量:", profile.featureCount);
console.log("几何类型:", profile.geometryType);
console.log("空间范围:", profile.bounds);
console.log("字段列表:", profile.fields);
```

```python
# Python
resource_id = 1
response = session.get(f"{base_url}/catalog/resources/{resource_id}/profile/")
profile = response.json()

print(f"资源名称: {profile['resource']['name']}")
print(f"要素数量: {profile['featureCount']}")
print(f"几何类型: {profile['geometryType']}")
print(f"空间范围: {profile['bounds']}")
print(f"字段列表: {profile['fields']}")
```

#### Step 3.1: 获取资源可视化聚合摘要

`GET /api/catalog/resources/{id}/visualization-summary/` 返回右侧数据洞察面板使用的轻量聚合摘要。该接口只读，不返回原始 GeoJSON、栅格像元数组或查询结果数据本体；矢量资源基于 GeoPackage 图层计算分类 TopN、数值分布、空间覆盖和质量问题，栅格资源基于栅格元数据生成分辨率、波段范围和质量提示。接口需要登录态、`core.browse_data` 权限，并沿用资源访问范围校验。

```javascript
// JavaScript
const params = new URLSearchParams({
  topN: "8",
  histogramBins: "8",
});
const response = await fetch(
  `/api/catalog/resources/${resource.id}/visualization-summary/?${params}`,
  { credentials: "include" },
);
const summary = await response.json();

console.log(summary.categoryStats);
console.log(summary.numericStats);
console.log(summary.qualityIssues);
```

该接口对应地理数据右侧栏“第二阶段”的后端聚合能力。第一阶段在前端仍可利用当前已加载图层的 GeoJSON、资源 profile 和栅格 metadata 做即时本地洞察；当后端摘要可用时，前端应优先使用接口返回的聚合结果，并将本地图层数据作为当前视图或选中要素补充。

矢量资源摘要还会返回 `recommendedSymbolizations`。该字段由后端按资源 `domainType`、字段别名命中和字段统计生成推荐符号化模板，当前覆盖种质、个体、种群、群落、野外调查五类含坐标表格数据。接口本身只读，仅要求 `core.browse_data` 和资源访问权限；前端“应用推荐方案”和保存工作台仍沿用现有自定义符号化权限与快照保存流程，不新增独立写接口。

### 最佳实践

- **缓存目录数据**：数据目录结构变化不频繁，建议在前端缓存，减少重复请求。
- **分页处理**：资源列表可能较多，建议配合分页参数使用。
- **字段元数据**：获取资源详情后，可以展示字段说明和样本值，帮助用户理解数据结构。
- **可视化摘要**：右侧数据洞察面板应优先使用可视化聚合摘要接口，避免为了图表展示重复拉取大量原始要素。

### FAQ

**Q: 如何判断一个资源是矢量还是栅格？**

A: 资源的 `dataType` 字段标识数据类型：`vector` 为矢量，`raster` 为栅格。

**Q: 资源的 `isQueryable` 和 `isRenderable` 字段是什么意思？**

A: `isQueryable` 表示该资源支持属性和空间查询（通常是有存储路径的矢量数据）；`isRenderable` 表示该资源支持地图渲染（通常是有存储路径的栅格数据）。

### API Reference

详见 API Reference（OpenAPI）。

---

## 4. 数据导入

### 功能简介

数据导入功能支持将 Excel/CSV 文件中的数据导入到平台中。系统会自动识别地理数据（含经纬度）和非地理数据，并分别存储到不同的数据存储中。

### 使用场景

- 导入野外调查采集的样地数据
- 批量导入研究数据表格
- 更新已有数据集

### 前置条件

- 用户已登录
- 用户具备 `catalog.add_dataresource` 权限
- 准备好要导入的 Excel 或 CSV 文件

`POST /api/catalog/scan/` 是维护性目录扫描入口，不是普通浏览动作，同样要求 `catalog.add_dataresource`；普通浏览用户和游客不能触发。已有目录扫描运行时接口返回 409，调用方应等待当前扫描结束后再刷新资源列表。

### 集成流程

```
上传文件预检
   ↓
数据校验
   ↓
提交导入
```

### 实现步骤

#### Step 1: 上传文件预检

上传文件后，系统会自动解析第一张表，识别字段并推测经纬度列。此步骤不写入数据，仅返回文件结构信息。

```javascript
// JavaScript
const formData = new FormData();
formData.append("file", fileInput.files[0]);

const response = await fetch("/api/catalog/import/preview/", {
  method: "POST",
  credentials: "include",
  headers: { "X-CSRFToken": getCookie("csrftoken") },
  body: formData,
});
const preview = await response.json();

console.log("字段列表:", preview.columns);
console.log("数据行数:", preview.rowCount);
console.log("是否地理数据:", preview.detected.isGeographic);
console.log("推测的经度列:", preview.detected.longitudeColumn);
console.log("推测的纬度列:", preview.detected.latitudeColumn);
```

```python
# Python
with open("survey_data.xlsx", "rb") as f:
    response = session.post(
        f"{base_url}/catalog/import/preview/",
        files={"file": f},
    )
preview = response.json()

print(f"字段列表: {preview['columns']}")
print(f"数据行数: {preview['rowCount']}")
print(f"是否地理数据: {preview['detected']['isGeographic']}")
```

#### Step 2: 数据校验

根据用户选择的导入类型和经纬度列进行数据校验。此步骤不写入数据，仅返回校验结果。

```javascript
// JavaScript
const formData = new FormData();
formData.append("file", fileInput.files[0]);
formData.append("payload", JSON.stringify({
  name: "样地调查点",
  importMode: "geographic",      // "geographic" 或 "table"
  tableName: preview.suggestedTableName,
  longitudeColumn: "longitude",  // 地理数据必填
  latitudeColumn: "latitude",    // 地理数据必填
}));

const response = await fetch("/api/catalog/import/validate/", {
  method: "POST",
  credentials: "include",
  headers: { "X-CSRFToken": getCookie("csrftoken") },
  body: formData,
});
const validation = await response.json();

if (validation.validationIssues.length > 0) {
  console.warn("校验问题:", validation.validationIssues);
}
console.log("坐标统计:", validation.coordinateStats);
```

```python
# Python
import json

with open("survey_data.xlsx", "rb") as f:
    response = session.post(
        f"{base_url}/catalog/import/validate/",
        files={"file": f},
        data={"payload": json.dumps({
            "importMode": "geographic",
            "name": "样地调查点",
            "tableName": preview["suggestedTableName"],
            "longitudeColumn": "longitude",
            "latitudeColumn": "latitude",
        })},
    )
validation = response.json()
```

#### Step 3: 提交导入

校验通过后，提交正式导入请求。系统会将数据写入相应的存储位置，并创建新的 `DataResource` 记录。

```javascript
// JavaScript
const formData = new FormData();
formData.append("file", fileInput.files[0]);
formData.append("payload", JSON.stringify({
  name: "样地调查点",
  domainType: "field_survey",
  tableName: preview.suggestedTableName,  // 后台存储标识建议值；后端冲突时会自动改写为唯一值
  importMode: "geographic",
  longitudeColumn: "longitude",
  latitudeColumn: "latitude",
  duplicateConfirmed: false,             // 前端显示名已存在时，用户是否已在校验阶段确认继续导入
  includedColumns: ["species", "height", "longitude", "latitude"],  // 可选，省略则导入全部
  fieldMetadata: {
    species: "中文名称：物种；数据来源：野外调查",
    height: "中文名称：株高；单位：m",
  },
  accessGroupIds: [3],               // 额外可见角色；上传者本人和超级管理员始终可见
}));

const response = await fetch("/api/catalog/import/commit/", {
  method: "POST",
  credentials: "include",
  headers: { "X-CSRFToken": getCookie("csrftoken") },
  body: formData,
});
const result = await response.json();

console.log("导入行数:", result.importedRows);
console.log("资源名称:", result.resourceName);
if (result.mode === "geographic") {
  console.log("资源ID:", result.resourceId);
  console.log("GeoPackage 图层名:", result.layerName);
  console.log("空间范围:", result.bounds);
} else {
  console.log("资源ID:", result.resourceId);
  console.log("表名:", result.tableName);
}
```

```python
# Python
import json

with open("survey_data.xlsx", "rb") as f:
    response = session.post(
        f"{base_url}/catalog/import/commit/",
        files={"file": f},
        data={"payload": json.dumps({
            "name": "样地调查点",
            "domainType": "field_survey",
            "tableName": preview["suggestedTableName"],
            "importMode": "geographic",
            "longitudeColumn": "longitude",
            "latitudeColumn": "latitude",
            "duplicateConfirmed": False,
            "fieldMetadata": {
                "species": "中文名称：物种；数据来源：野外调查",
                "height": "中文名称：株高；单位：m",
            },
        })},
    )
result = response.json()
print(f"导入行数: {result['importedRows']}")
print(f"资源名称: {result['resourceName']}")
if result["mode"] == "geographic":
    print(f"资源ID: {result['resourceId']}")
    print(f"GeoPackage 图层名: {result['layerName']}")
else:
    print(f"资源ID: {result['resourceId']}")
```

### 数据导入模式

**地理数据（Geographic）**：包含经纬度坐标的数据，系统会将其写入统一 GeoPackage 矢量文件，并创建新的 `DataResource`。提交响应返回 `mode: "geographic"`、`resourceId`、`resourceName`、`layerName`、`tableName`、`bounds`、`coordinateStats` 和 `validationIssues`。资源列表会显示 `resourceName` 对应的用户填写数据名称，`tableName/layerName` 是后端生成的唯一存储标识。

**非地理数据（Table）**：不包含坐标信息的纯表格数据，系统会将其写入 SQLite 数据库，并创建新的 `DataResource`。提交响应返回 `mode: "table"`、`resourceId`、`resourceName`、`tableName`，且 `layerId` 和 `coordinateStats` 为 `null`。

后台存储标识每次预检都会生成不同建议值；提交时若后端发现该标识已被占用，会自动改写为唯一 GeoPackage 图层名或 SQLite 表名。重复目标检测按前端显示的数据名称执行：预检使用 `suggestedName`，校验和提交使用 payload 中的 `name`。`duplicateTarget.targetType` 固定为 `data_resource_name`。提交时若同名数据已存在且 `duplicateConfirmed=false`，后端会以 `400` 和 `duplicate_target` 问题阻止导入；用户在数据校验阶段确认重复名称并传入 `duplicateConfirmed=true` 后，后端允许继续导入并创建新的数据资源记录和唯一后台存储标识，旧数据资源不会被覆盖。`domainType` 必须来自 `DataDomainType`，可选择 `other` 作为暂未归入专门专题的数据类型；缺失或无效编码都会返回结构化 400 错误。

### 字段元数据规范

建议为每个字段提供以下元数据信息：

- 中文名称
- 单位（如有）
- 计算方式（如有）
- 数据来源

格式示例：`"中文名称：株高；单位：m；数据来源：野外调查"`

### 最佳实践

- **预检先行**：在正式导入前，务必先调用预检接口了解文件结构。
- **后台存储标识规范**：`tableName` 仅支持英文字母、数字和下划线，且以字母或下划线开头。前端应优先使用预检返回的 `suggestedTableName`，不要用显示名手写生成。
- **字段选择**：使用 `includedColumns` 参数只导入需要的字段，减少数据冗余。
- **元数据完善**：为字段提供详细的元数据说明，便于其他用户理解数据含义。

### FAQ

**Q: 导入时提示"经纬度不是小数格式"怎么办？**

A: 确保经纬度列使用十进制小数格式，如 `87.600`、`43.800`，而非度分秒格式。

**Q: 如何处理坐标不确定性警告？**

A: 当坐标不确定性最大/最小差距超过 200 倍时会触发警告。可以在导入请求中设置 `ignoreCoordinateUncertainty: true` 来忽略此警告。

**Q: 同名数据已存在怎么办？**

A: 在数据校验阶段确认重复名称后，提交时设置 `duplicateConfirmed: true` 继续导入同名显示数据。后台存储标识会保持唯一，已有数据不会被覆盖。

**Q: Excel 文件有多个工作表怎么办？**

A: 系统只读取 Excel 文件的第一张工作表。如需导入其他工作表，请将其移至第一张或单独保存为新文件。

### API Reference

详见 API Reference（OpenAPI）。

---

## 5. 数据查询

### 功能简介

数据查询功能支持对矢量数据资源执行属性和空间联合查询，返回 GeoJSON 格式的查询结果，可直接用于地图可视化。

### 使用场景

- 按属性条件筛选矢量数据
- 按空间范围查询数据
- 组合属性和空间条件进行复杂查询
- 获取查询结果用于地图展示或数据分析

### 前置条件

- 用户已登录
- 用户具备 `core.query_data` 和 `core.load_vector_layer` 权限
- 目标数据资源为矢量类型且 `isQueryable` 为 `true`

### 集成流程

```
确定查询目标
   ↓
构建查询条件
   ↓
执行查询
   ↓
处理结果
```

### 实现步骤

#### Step 1: 构建查询条件

查询条件包含属性过滤器和空间过滤器两部分。

```javascript
// JavaScript
const queryBody = {
  // 属性过滤条件（可选）
  attributeFilters: [
    {
      field: "species",           // 字段名
      operator: "eq",             // 操作符: eq/ne/gt/gte/lt/lte/contains/between
      value: "Populus euphratica",
    },
    {
      field: "area_ha",
      operator: "between",        // between 操作符需要 value 和 valueTo
      value: "10",
      valueTo: "100",
    },
  ],
  // 空间过滤条件（可选）
  spatialFilter: {
    mode: "rectangle",            // rectangle/circle/ellipse/polygon
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [87.5, 41.5],
          [88.0, 41.5],
          [88.0, 42.0],
          [87.5, 42.0],
          [87.5, 41.5],
        ],
      ],
    },
  },
  limit: 1000, // 返回记录上限，默认取系统配置
};
```

#### Step 2: 执行查询

```javascript
// JavaScript
const resource = selectedResource;
const response = await fetch(`/api/catalog/resources/${resource.id}/query/`, {
  method: "POST",
  credentials: "include",
  headers: {
    "Content-Type": "application/json",
    "X-CSRFToken": getCookie("csrftoken"),
  },
  body: JSON.stringify(queryBody),
});
const result = await response.json();

console.log("总记录数:", result.totalCount);
console.log("返回记录数:", result.returnedCount);
console.log("是否超过上限:", result.limitExceeded);
console.log("返回结果范围:", result.bounds);
console.log("查询耗时(ms):", result.elapsedMs);
console.log("GeoJSON:", result.geojson);
```

```python
# Python
resource_id = 1
response = session.post(
    f"{base_url}/catalog/resources/{resource_id}/query/",
    json={
        "attributeFilters": [
            {"field": "species", "operator": "eq", "value": "Populus euphratica"},
        ],
        "spatialFilter": None,
        "limit": 1000,
    },
)
result = response.json()

print(f"总记录数: {result['totalCount']}")
print(f"返回记录数: {result['returnedCount']}")
print(f"是否超过上限: {result['limitExceeded']}")
print(f"返回结果范围: {result['bounds']}")
print(f"查询耗时(ms): {result['elapsedMs']}")
print(f"GeoJSON: {result['geojson']}")
```

业务库资源使用 `/api/catalog/resources/{resourceId}/query/`，`QueryResponse.resourceId` 固定为数值型资源 ID。响应中的 `limitExceeded` 表示命中数量超过返回上限，`bounds` 是本次返回有效要素的 WGS84 边界，`elapsedMs` 是后端查询耗时，前端空间查询工作台可用这些字段展示真实命中摘要、截断状态和定位范围。生产示例的查询硬上限为 5,000 条；空间候选在服务端分块过滤，单个 Web 进程同时只执行一个重型查询。繁忙时接口返回 503 和 `Retry-After`，客户端应按该响应头退避，不能立即并发重试；查询 JSON 超过 1 MiB 返回 413。

更换或清空空间查询范围会清空临时结果，并使此前查询的迟到响应失效。调整范围后重新执行查询即可查看与导出新结果。已加载到图层树的结果可继续作为图层使用。

#### Step 3: 处理查询结果

查询结果为标准的 GeoJSON FeatureCollection 格式，可直接用于 Mapbox GL JS 等地图库。

```javascript
// JavaScript - 在地图上展示查询结果
map.addSource("query-result", {
  type: "geojson",
  data: result.geojson,
});

map.addLayer({
  id: "query-result-layer",
  type: "fill",
  source: "query-result",
  paint: {
    "fill-color": "#228B22",
    "fill-opacity": 0.5,
  },
});
```

### 属性过滤操作符

| 操作符 | 说明 | 示例 |
|--------|------|------|
| `eq` | 等于 | `value: "胡杨"` |
| `ne` | 不等于 | `value: "灌木"` |
| `gt` | 大于 | `value: "100"` |
| `gte` | 大于等于 | `value: "100"` |
| `lt` | 小于 | `value: "50"` |
| `lte` | 小于等于 | `value: "50"` |
| `contains` | 包含 | `value: "杨"` |
| `between` | 范围 | `value: "10", valueTo: "100"` |

### 空间过滤模式

| 模式 | 说明 | 几何类型 |
|------|------|----------|
| `rectangle` | 矩形范围 | Polygon |
| `circle` | 圆形范围 | Point + radius |
| `ellipse` | 椭圆范围 | Point + axes |
| `polygon` | 多边形范围 | Polygon |

### 非地理表格查询与分析

在数据资源目录和任务成果中选择「查看表格」，通过 `/nongeo?resourceId=<id>&projectTagId=<id>` 打开对应项目的真实数据，按页查看字段与记录。普通 Excel/CSV 在未识别到经纬度列时默认以 `table` 入库，用户从数据资源目录打开。符合演示范围的项目可从未指定资源的 `/nongeo` 进入胡杨分析示例。

非地理工作台使用两个已定稿接口，均要求登录、`core.query_data`、启用的 `table` 或 `gene` 资源以及对象访问范围：

- `GET /api/catalog/resources/{id}/nongeo-analysis/`：返回资源元数据、字段画像、分类/数值分布、最多六个数值字段的相关矩阵、前 80 条明细预览和分析提示。最多分析 10,000 条真实记录；`summary.rowCount` 始终保留全量计数，`analyzedRowCount` 和 `sampled` 明确统计口径。
- `POST /api/catalog/resources/{id}/nongeo-query/`：分页返回真实明细，`limit` 范围 1–500（默认 80），`offset` 范围 0–10,000,000；`sortDirection` 仅允许 `asc|desc`，`sortField` 必须是实际字段。SQLite 后台表使用字段白名单，不能把客户端字段名直接拼入 SQL。

在线分析支持 SQLite 后台表以及 CSV、TSV、XLS、XLSX、FASTA、FASTQ、VCF、GFF/GFF3、GB/GBK 文件。直接文件分析的大小上限取系统上传限制与 64 MB 的较小值，超过上限应先导入平台表格库。参数错误、不支持的资源/文件格式返回 400，未登录返回 401，功能或对象权限不足返回 403，资源不存在或未启用返回 404。

```javascript
const analytics = await fetch(`/api/catalog/resources/${resourceId}/nongeo-analysis/`, {
  credentials: "include",
}).then((response) => response.json());

const page = await fetch(`/api/catalog/resources/${resourceId}/nongeo-query/`, {
  method: "POST",
  credentials: "include",
  headers: {
    "Content-Type": "application/json",
    "X-CSRFToken": getCookie("csrftoken"),
  },
  body: JSON.stringify({ limit: 80, offset: 0, sortField: "height", sortDirection: "desc" }),
}).then((response) => response.json());
```

### 最佳实践

- **限制查询范围**：使用 `limit` 参数控制返回记录数，避免一次性加载过多数据。
- **组合条件**：结合属性和空间过滤，精确定位所需数据。
- **处理警告**：检查响应中的 `warnings` 字段，了解是否有数据被忽略。
- **处理截断**：检查响应中的 `limitExceeded` 字段；为 true 时应提示用户缩小空间范围或提高筛选精度。
- **字段验证**：查询前可通过资源详情接口确认字段名称和类型。

### FAQ

**Q: 查询返回的数据不完整怎么办？**

A: 检查响应中的 `limitExceeded`、`returnedCount` 和 `totalCount`。如果 `limitExceeded=true`，说明达到了查询上限；`limit` 不能突破平台配置的硬上限，应缩小空间范围或增加属性条件。

**Q: 为什么查询结果中没有某些数据？**

A: 后端会自动忽略无几何、经度越界（-180到180之外）、纬度越界（-90到90之外）的数据。检查响应中的 `warnings` 字段了解详情。

**Q: 如何查询非矢量数据？**

A: 矢量查询接口返回 GeoJSON，仅支持空间或矢量属性查询。表格和基因资源应使用 `/nongeo-analysis/` 获取字段画像与统计，再使用 `/nongeo-query/` 分页读取真实明细；不要把非空间资源提交到矢量 `/query/` 接口。

### API Reference

详见 API Reference（OpenAPI）。

---

## 6. 数据导出

### 功能简介

数据导出功能支持将平台中的数据资源导出为标准 GIS 格式，矢量图层可选择 GeoJSON 或 Shapefile，栅格图层导出为 GeoTIFF，最终打包为 ZIP 文件下载。同步和异步导出 JSON 请求体均限制为 10 MiB；服务端直接把 ZIP 写到临时文件并以文件流下载，不在 Web 进程内构造完整 ZIP bytes 副本。

未裁切的GeoTIFF在保持原坐标系时直接复制完整原文件，保留原生像元、掩膜、金字塔和元信息；显式选择与原件相同的EPSG也采用该路径。依赖外部掩膜或地理参考的文件先合成为独立GeoTIFF，实际改变坐标系或裁切范围时仍由GDAL处理。

### 使用场景

- 导出查询结果用于本地分析
- 导出数据供其他 GIS 软件使用
- 批量导出多个图层数据
- 导出带有坐标系转换的数据

### 前置条件

- 用户已登录
- 用户具备 `catalog.export_dataresource` 权限

### 集成流程

```
选择导出数据
   ↓
配置导出参数
   ↓
执行导出（同步或异步）
   ↓
下载文件
```

### 实现步骤

#### Step 1: 同步导出

适用于小规模数据导出，直接返回 ZIP 文件。

```javascript
// JavaScript
const exportBody = {
  epsg: 4326,           // 目标坐标系，默认 4326
  reproject: true,      // 是否重投影
  clip: false,          // 是否裁剪
  format: "shapefile",  // 矢量导出格式：shapefile 或 geojson
  items: [
    {
      layerType: "vector",
      name: "胡杨林分布",
      resourceId: 1,
      geojson: null,    // 可传入查询结果进行筛选导出
    },
    {
      layerType: "raster",
      name: "DEM高程",
      resourceId: 5,
      datasetId: 1,
    },
  ],
};

const response = await fetch("/api/catalog/export/", {
  method: "POST",
  credentials: "include",
  headers: {
    "Content-Type": "application/json",
    "X-CSRFToken": getCookie("csrftoken"),
  },
  body: JSON.stringify(exportBody),
});

// 处理文件下载
const blob = await response.blob();
const url = URL.createObjectURL(blob);
const a = document.createElement("a");
a.href = url;
a.download = "export.zip";
a.click();
```

导出的 ZIP 中，矢量图层会包含空间文件（GeoJSON 或 Shapefile 组件文件）以及同名 `*-attributes.csv` 属性表。空间查询结果传入 `items[].geojson` 时，查询命中的 `features[].properties` 会写入该属性表，便于在 Excel/WPS 或统计软件中继续分析。

```python
# Python
response = session.post(
    f"{base_url}/catalog/export/",
    json={
        "epsg": 4326,
        "reproject": True,
        "clip": False,
        "format": "geojson",
        "items": [
            {
                "layerType": "vector",
                "name": "胡杨林分布",
                "resourceId": 1,
            },
        ],
    },
)

# 保存文件
with open("export.zip", "wb") as f:
    f.write(response.content)
```

#### Step 2: 异步导出

适用于大规模数据导出，提交任务后轮询状态。

```javascript
// JavaScript
const response = await fetch("/api/catalog/export/async/", {
  method: "POST",
  credentials: "include",
  headers: {
    "Content-Type": "application/json",
    "X-CSRFToken": getCookie("csrftoken"),
  },
  body: JSON.stringify(exportBody),
});
const job = await response.json();

// 顺序轮询任务状态：前一次请求完成后再等待，避免慢请求重叠。
const controller = new AbortController();
const deadline = Date.now() + 120_000;
while (Date.now() < deadline) {
  await new Promise((resolve) => setTimeout(resolve, 1000));
  const statusRes = await fetch(`/api/raster/jobs/${job.id}/`, {
    credentials: "include",
    signal: controller.signal,
  });
  const status = await statusRes.json();

  if (status.status === "ready") {
    const downloadUrl = status.result.downloadUrl;
    window.open(downloadUrl);
    break;
  } else if (status.status === "failed") {
    console.error("导出失败:", status.error);
    break;
  }
}
controller.abort();
```

```python
# Python
import time

response = session.post(f"{base_url}/catalog/export/async/", json=export_body)
job = response.json()

# 轮询任务状态
while True:
    status = session.get(f"{base_url}/raster/jobs/{job['id']}/").json()
    if status["status"] == "ready":
        download_url = status["result"]["downloadUrl"]
        # 下载文件
        file_response = session.get(f"{base_url}{download_url}")
        with open("export.zip", "wb") as f:
            f.write(file_response.content)
        break
    elif status["status"] == "failed":
        print(f"导出失败: {status['error']}")
        break
    time.sleep(1)
```

### 最佳实践

- **选择合适的导出方式**：小数据量使用同步导出，大数据量使用异步导出。
- **坐标系转换**：导出时指定目标 EPSG 代码，系统会自动进行坐标系转换。
- **筛选导出**：结合查询结果，只导出需要的数据子集。
- **异步轮询**：异步导出必须使用完成后再延时的顺序轮询，设置 AbortController 和总超时；不要用异步 `setInterval` 产生重叠请求。

### FAQ

**Q: 同步导出和异步导出有什么区别？**

A: 同步导出直接返回文件，适用于小数据量；异步导出返回任务 ID，通过轮询获取结果，适用于大数据量。

**Q: 导出的文件格式是什么？**

A: 矢量数据可导出为 Shapefile 或 GeoJSON，栅格数据导出为 GeoTIFF，均打包为 ZIP 文件。

**Q: 如何导出查询结果？**

A: 在导出请求的 `items` 中传入查询返回的 `geojson` 数据，系统会只导出这些数据。

### API Reference

详见 API Reference（OpenAPI）。

---

## 7. 地图图层

### 功能简介

地图图层功能用于管理和获取平台中的地图图层信息，支持矢量图层和栅格图层。图层是数据资源在地图上的可视化表现形式。

`GET /api/layers/` 只返回当前用户可见的启用图层。图层自身可见且关联数据资源也对当前用户可见时才会返回；如果关联数据资源被角色访问范围隐藏，即使图层自身未设置访问角色也不会出现在列表中。目录接口 `/api/catalog/directories/` 返回目录下资源时同样会按当前用户的数据资源可见范围裁剪。

### 使用场景

- 构建地图图层列表
- 加载矢量图层要素到地图
- 管理图层的显示状态和样式

### 前置条件

- 用户已登录
- 用户具备 `core.browse_data` 权限（浏览图层列表）
- 用户具备 `core.load_vector_layer` 权限（加载矢量要素）

### 集成流程

```
获取图层列表
   ↓
加载图层数据
   ↓
渲染到地图
```

### 实现步骤

#### Step 1: 获取图层列表

```javascript
// JavaScript
const response = await fetch("/api/layers/", { credentials: "include" });
const { items } = await response.json();

items.forEach((layer) => {
  console.log(`图层: ${layer.name}`);
  console.log(`  类型: ${layer.layerType}`);
  if ("defaultVisible" in layer) {
    console.log(`  默认可见: ${layer.defaultVisible}`);
    console.log(`  默认透明度: ${layer.defaultOpacity}%`);
  } else {
    console.log(`  要素数: ${layer.featureCount}`);
    console.log(`  几何类型: ${layer.geometryType}`);
  }
});
```

```python
# Python
response = session.get(f"{base_url}/layers/")
layers = response.json()["items"]

for layer in layers:
    print(f"图层: {layer['name']}")
    print(f"  类型: {layer['layerType']}")
    if "defaultVisible" in layer:
        print(f"  默认可见: {layer['defaultVisible']}")
    else:
        print(f"  要素数: {layer['featureCount']}")
```

#### Step 2: 加载矢量图层要素

```javascript
// JavaScript
const layerName = "survey_points_2026";
const response = await fetch(
  `/api/layers/${encodeURIComponent(layerName)}/features/?limit=10000`,
  {
    credentials: "include",
  },
);
const geojson = await response.json();

// 添加到地图
map.addSource(`layer-${layerName}`, {
  type: "geojson",
  data: geojson,
});

map.addLayer({
  id: `layer-${layerName}`,
  type: "fill",
  source: `layer-${layerName}`,
  paint: {
    "fill-color": "#228B22",
    "fill-opacity": 0.6,
  },
});
```

### 图层类型

**矢量图层（Vector）**：来自业务库 `MapLayer`，关联正式 `DataResource`，属性查询和空间查询通过 `/api/catalog/resources/{resourceId}/...` 完成。

**栅格图层（Raster）**：来自业务库 `MapLayer`，包含栅格数据，通过瓦片服务进行渲染。

### 符号化配置

图层的符号化配置存储在 `symbolization` 字段中，包含：

- `opacity`：图层透明度百分比。
- `pointMode`：点图层基础表达方式，支持 `circle`、`symbol`、`heatmap`。
- `renderer.type=single`：单一符号渲染，继续使用 `circle`、`symbol`、`line`、`fill` 中的基础样式。
- `renderer.type=uniqueValue`：按字段唯一值分类渲染，`field` 指定分类字段，`classes[].values` 可包含多个原始字段值，用于“分类值合并/别名归一化”。
- `renderer.type=graduated`：按连续数值字段分级渲染，`field` 指定海拔、NDVI、盐分等字段，`method` 支持 `equalInterval` 等距分级、`quantile` 分位数分级和 `manual` 自定义分级，`classes[].min/max` 记录区间端点。
- `renderer.classes[].iconImage`：平台内置图标必须使用 `gm-*` 英文 ID。前端在写入 Mapbox `icon-image` 前会按“图标 ID + 颜色”生成运行时图片 ID，并通过 `map.addImage()` 注册。
- `renderer.defaultClass`：未匹配值、空值或其他值的默认图例类，避免数据因未分类而不可见。
- `cluster.enabled`：点图层是否启用 Mapbox source 聚合，默认 `false`。
- `cluster.maxZoom`：聚合生效的最大瓦片缩放级别，默认 `12`。
- `cluster.radius`：聚合半径，默认 `50`。

平台当前为五类含坐标表格业务数据内置推荐默认模板。前端加载图层时会先根据 `domainType` 套用首选默认方案；打开符号化面板时再从 `GET /api/catalog/resources/{id}/visualization-summary/` 读取后端推荐模板，供用户一键应用并继续细调。

| 业务类型 | 首选字段 | 默认表达 | 图标 |
| --- | --- | --- | --- |
| 种质数据 `germplasm` | `性别` | 唯一值分类，合并雌雄别名 | `gm-tree` |
| 个体数据 `individual` | `物种中文名`，备用 `科中文名` | 唯一值分类 | `gm-species` |
| 种群数据 `population` | `重要值`，备用 `密度` | 数值分级，备用生境分类 | `gm-populus` |
| 群落数据 `community` | `Shannon 多样性指数`，备用 `物种丰富度` | 数值分级，备用样方分组或盐分分级 | `gm-community` |
| 野外调查数据 `field_survey` | `栖息地类型`，备用 `分布方式` | 唯一值分类，备用重要值/密度分级 | `gm-sample` |

种质数据模板 `germplasm.dna-sex-tree.v1` 会使用树形图标按 `性别` 唯一值分类：

| 图例类别 | 原始值 | 图标 | 默认颜色 |
| --- | --- | --- | --- |
| 雌性 | `雌株`、`雌株珠`、`雌性`、`♀` | `gm-tree` | `#D65A8A` |
| 雄性 | `雄株`、`雄性`、`♂` | `gm-tree` | `#2878B5` |
| 未知/其他 | 未匹配值和空值 | `gm-tree` | `#8A8F98` |

该模板不修改原始属性值，只在 `symbolization.renderer.classes[].values` 中记录“多个原始值映射到同一图例类别”的关系。用户具备 `core.custom_symbolization` 权限时，可在前端符号化面板中调整类别名称、颜色、图标、大小、显隐和原始值归并关系；保存工作台快照时会保存修改后的 `symbolization`。

数值分级不新增后端接口或数据库结构。前端基于当前加载要素的字段统计生成区间、计数和默认无数值类，并在 Mapbox 中转换为 `case` 表达式；后端继续按 JSON 对象保存和序列化 `symbolization`。用户具备 `core.custom_symbolization` 权限时，可调整分级字段、方法、级数、小数位、色带、区间范围、颜色、图标、大小和显隐。选择 `manual` 后，平台不再自动重算区间边界，只根据用户维护的 `classes[].min/max` 刷新计数和地图表达式。

### 最佳实践

- **按需加载**：只加载用户可见范围内的图层，减少数据传输量。
- **透明度控制**：通过图层透明度配置，实现多图层叠加显示。
- **错误处理**：加载图层时注意处理权限不足（403）和图层不存在（404）的情况。
- **工作台保存边界**：图层树、排序、显隐和符号化的实时保存只写入浏览器本地 IndexedDB，防止刷新或切换界面后清空；服务器端仅在用户显式“保存为工程”或“保存为专题”时写入。

### 工程和专题快照

工程和专题是服务器端轻量工作台快照，保存当前图层组、顺序、查询条件、空间范围、资源引用、可视化方案、栅格渲染引用元数据、底图和地图视图。工程默认仅创建者可见，接受邀请后授予该工程只读访问；普通平台管理员、同项目成员和游客不自动获得访问。超级管理员保留当前项目管理能力，历史 `accessGroupIds` 不授予访问；每次读取仍须核验项目、功能和底层数据权限。服务器端快照不能保存原始 GeoJSON 要素集合、属性表行或查询结果数据本体，矢量图层恢复时按资源引用和查询条件重新查询。

关键接口：

- `GET /api/catalog/workspaces/?kind=project|topic&q=关键词&limit=24&offset=0`：返回当前项目中可访问的启用工程摘要，含 total/limit/offset，不含 snapshot；limit 为 1–100。需要 `catalog.view_workspacescene`；超管在业务工作台也只操作当前项目。
- `POST /api/catalog/workspaces/`：在当前项目创建工程或专题，需要 `catalog.add_workspacescene`，提交 kind/name/description/snapshot；快照的可选 basemapId 保存底图选择。
- `GET /api/catalog/workspaces/{id}/`：读取当前项目中有权访问的单个启用工程及完整 snapshot，需要 `catalog.view_workspacescene`。
- `POST /api/catalog/workspaces/{id}/`：普通工作台保留所有者编辑规则；更新必须提供最后读取的 expectedUpdatedAt，陈旧版本返回 409，不覆盖内容。名称、说明、类型和快照更新需要 `catalog.change_workspacescene`；提交 `{"action":"delete"}` 删除需要 `catalog.delete_workspacescene`。后台更新也要求版本字段。被出图稿引用的工程删除转为停用，保留成果来源。历史角色字段不改变可见性。

`snapshot` 是前端工作台轻量 JSON 对象。后端做可见范围、所有权、JSON 对象、请求体大小和嵌入原始数据检查；出现 `geojson` 或 `FeatureCollection.features` 等原始要素集合时返回 400，超大请求体返回 413。共享用户只能加载，不能在普通工作台修改或删除他人对象；禁用对象仅保留在后台管理中。

### 专题制图与成果版本

正式专题制图与工程/专题工作台快照分离。`WorkspaceScene(kind=project)` 保存可恢复的地图工作状态；`MapComposition` 保存纸张、地图框、范围、图例、指北针、比例尺、区位副图、格网、数据来源和制图说明等轻量版式；`MapCompositionVersion` 保存每次正式生成的不可变成果版本和版式快照。

进入专题编辑时先显示可编辑版面，地图从专题快照加载。标题、图例、比例尺和注记随编辑立即重绘，地图范围、地图框大小、底图或图层变化时更新相应地图框。在纸面选择要素可查看其属性，格式、DPI 和版式检查位于「出图」。预览和导出共用版式、实际地图范围和整饰绘制逻辑。

- `GET /api/catalog/map-compositions/`：列出当前用户拥有的出图稿，可按 `projectId` 和 `status=draft|completed|published` 筛选，需要 `catalog.view_mapcomposition`。
- `POST /api/catalog/map-compositions/`：从当前用户拥有且启用的 project 工程创建出图稿，需要 `catalog.add_mapcomposition`。
- `GET /api/catalog/map-compositions/{compositionId}/`：读取出图稿和版本，需要 `catalog.view_mapcomposition`。
- `POST /api/catalog/map-compositions/{compositionId}/`：`action=update` 更新轻量版式，需要 `catalog.change_mapcomposition`；发布/下架使用独立接口并需要 `catalog.publish_mapcomposition`；`action=delete` 永久删除专题、版本记录和成果文件，需要 `catalog.delete_mapcomposition`。
- `POST /api/catalog/map-compositions/{compositionId}/versions/`：以 multipart 上传前端渲染的 PNG 母图和 JSON `payload`，后端校验格式、DPI、宽高和最大像素后，在 TOML 驱动的 `app_data/exports/map-compositions/{id}/v{version}/` 下生成 PNG、JPG 或 PDF，需要 `catalog.export_mapcomposition`。
- `GET /api/catalog/map-compositions/{compositionId}/versions/{versionNumber}/file/?variant=preview|artifact`：预览需要查看权限；正式成果下载还需要导出权限。

版式 JSON 最大 512KB，不得包含 `FeatureCollection.features`、原始属性表、Data URL 或 Blob URL。单边像素不得超过 8192，总像素不得超过 3600 万。前端 Mapbox 离屏渲染只组合当前已授权图层；栅格数据继续消费后端 XYZ 瓦片，禁止在浏览器中读取原始栅格重新符号化。出图稿的新建、更新、版本生成、发布、下架和归档均写入 `OperationLog`，结构化目标类型为 `map_composition`。

### FAQ

**Q: 矢量图层和栅格图层有什么区别？**

A: 矢量图层包含离散的几何要素（点、线、面），支持属性查询；栅格图层包含连续的像素数据，通过瓦片服务渲染。

**Q: 如何判断图层是否可查询？**

A: 检查图层关联的数据资源的 `isQueryable` 字段。

### API Reference

详见 API Reference（OpenAPI）。

---

## 8. 栅格数据管理

### 功能简介

栅格数据管理功能用于导入、处理和渲染栅格数据（如 DEM、遥感影像等）。系统会自动将栅格文件预处理为 COG（Cloud Optimized GeoTIFF）格式，并提供瓦片服务。

### 使用场景

- 导入新的栅格数据文件
- 扫描未处理的栅格文件
- 渲染栅格数据为地图瓦片
- 自定义栅格符号化规则

### 前置条件

- 用户已登录
- 用户具备 `raster.manage_raster_dataset` 或 `catalog.change_dataresource` 权限
- 栅格文件可通过后台页面上传，或已放置在研究数据目录中供脚本按路径导入

### 集成流程

```
导入/扫描栅格文件
   ↓
等待预处理完成
   ↓
注册渲染样式；分类栅格等待完整静态金字塔发布
   ↓
加载瓦片到地图
```

### 实现步骤

#### Step 1: 导入栅格文件

支持两种导入方式。后台管理页面使用 `multipart/form-data` 上传本地文件；服务端保存到科研数据根目录 `raster/original/uploaded/` 后立即提交异步预处理任务。运维脚本也可以继续传入研究数据目录中已有栅格文件的 `sourcePath`。两种方式都通过 `/api/raster/jobs/{job_id}/` 轮询 `progressPercent`、`messages` 和最终状态。

`name` 始终是前端显示的数据名称，应写入 `RasterDataset.name`、`DataResource.name` 和 `MapLayer.name`。后端为避免文件冲突将浏览器上传源文件保存为 `uploaded/<uuid><suffix>`，该文件名只属于 `source_relative_path`、`processed_relative_path`、`code` 等后台存储标识，不包含原始文件名，也不得展示给用户；如果 `name` 为空，浏览器上传栅格默认回退到原始上传文件名。

栅格上传必须在前后端同时校验限制。前端使用系统启动配置 `limits.uploadMaxMb` 检查文件大小，并使用 `limits.maxRasterSidePixels` 和 `geotiff.js` 读取本地栅格首图像尺寸；文件大小超过配置上限、宽或高超过配置的单边像素上限、或无法读取尺寸时，不提交上传。后端仍是最终校验边界：上传文件大小超过 `application.limits.upload_max_mb`、源栅格宽或高超过 `application.limits.max_raster_side_pixels`、或无法读取栅格尺寸时，返回 `400 {"detail":"..."}`，不会创建异步任务；按 `sourcePath` 导入和目录扫描同样复用像素尺寸限制。可配置上传上限的硬范围为 1–1024 MB；1024 MB 主要服务于落盘处理的栅格和独立成果文件。矢量导入因 GeoPandas 需要整层读入内存，继续取平台配置与 120 MB 的较小值；表格在线解析继续取平台配置与 16 MB 的较小值；专题出图 PNG 固定使用独立 128 MB 上限并在完整解码前检查字节数和像素边界，不随 `uploadMaxMb` 变化。

```javascript
// JavaScript - 浏览器上传本地栅格文件
const formData = new FormData();
formData.append("file", fileInput.files[0]);
formData.append("name", "2026 胡杨林遥感影像");

const response = await fetch("/api/raster/import/", {
  method: "POST",
  credentials: "include",
  headers: {
    "X-CSRFToken": getCookie("csrftoken"),
  },
  body: formData,
});
const job = await response.json();
console.log("任务ID:", job.id);
```

```javascript
// JavaScript - 导入研究数据目录中已有文件
const response = await fetch("/api/raster/import/", {
  method: "POST",
  credentials: "include",
  headers: {
    "Content-Type": "application/json",
    "X-CSRFToken": getCookie("csrftoken"),
  },
  body: JSON.stringify({
    sourcePath: "raw/new_dem.tif",  // 相对于研究数据根目录的路径
    name: "新 DEM 数据",
    async: true,                    // 推荐使用异步模式
  }),
});
const job = await response.json();
console.log("任务ID:", job.id);
```

```python
# Python - 导入研究数据目录中已有文件
response = session.post(f"{base_url}/raster/import/", json={
    "sourcePath": "raw/new_dem.tif",
    "name": "新 DEM 数据",
    "async": True,
})
job = response.json()
print(f"任务ID: {job['id']}")
```

#### Step 2: 扫描栅格源目录

扫描研究数据目录中的未处理栅格文件，自动创建数据集。调用方必须具备 `raster.manage_raster_dataset` 或 `catalog.change_dataresource`；普通浏览用户和游客不能触发。同一进程已有排队或运行中的扫描时，后端返回同一个活动任务，前端继续轮询该任务即可。

```javascript
// JavaScript
const response = await fetch("/api/raster/scan/", {
  method: "POST",
  credentials: "include",
  headers: {
    "Content-Type": "application/json",
    "X-CSRFToken": getCookie("csrftoken"),
  },
  body: JSON.stringify({}),
});
const job = await response.json();
```

```python
# Python
response = session.post(f"{base_url}/raster/scan/", json={})
job = response.json()
```

#### Step 3: 注册渲染样式

为栅格图层注册瓦片样式，获取 XYZ 瓦片 URL、原生缩放范围和客户端采样规则。分类栅格会在导入时为默认样式预生成完整的最近邻 MBTiles 金字塔；更改唯一值颜色后，异步渲染任务在新样式的瓦片全部生成并原子发布后返回 `ready`。地理工作台同时切换瓦片和图例。查询任务状态遇到一次非 JSON 成功响应时，客户端补读同一任务一次。连续栅格和普通影像仍按请求动态渲染。

```javascript
// JavaScript - 使用默认样式
const response = await fetch("/api/raster/render/", {
  method: "POST",
  credentials: "include",
  headers: {
    "Content-Type": "application/json",
    "X-CSRFToken": getCookie("csrftoken"),
  },
  body: JSON.stringify({
    layerId: 3,
    rulesMode: "default",
  }),
});
const renderResult = await response.json();

// 使用瓦片 URL
const tileUrl = renderResult.tileUrl;
// 例如: /api/raster/tiles/1/a1b2c3d4/{z}/{x}/{y}.png
```

```python
# Python
response = session.post(f"{base_url}/raster/render/", json={
    "layerId": 3,
    "rulesMode": "default",
})
render_result = response.json()
tile_url = render_result["tileUrl"]
```

#### Step 4: 在地图上加载瓦片

```javascript
// JavaScript
map.addSource("raster-tiles", {
  type: "raster",
  tiles: [`${baseUrl}${renderResult.tileUrl}`],
  tileSize: 256,
  bounds: renderResult.bounds4326,
  minzoom: renderResult.minZoom,
  maxzoom: renderResult.maxZoom,
});

const categorical = renderResult.tileSampling === "nearest";
map.addLayer({
  id: "raster-layer",
  type: "raster",
  source: "raster-tiles",
  paint: {
    "raster-opacity": categorical ? 1 : 0.8,
    "raster-resampling": renderResult.tileSampling,
    "raster-fade-duration": categorical ? 0 : 300,
  },
});
```

前端加载 XYZ 栅格源时必须同时传入 `bounds4326`、`minZoom` 和 `maxZoom`。这样既避免在影像范围外反复请求，也避免 Mapbox 按默认 z22 请求并长时间使用父瓦片兜底。`tileSampling=nearest` 必须在第一次 `addLayer` 时就设置，同时关闭分类栅格淡入；不得等 profile 或符号化面板异步完成后再切换。项目补丁还会让 nearest 路径跳过 GPU mipmap，并把当前、父级、回退和极区纹理的各向异性过滤固定为 1。后端对不在栅格空间范围内的瓦片请求返回 `204 No Content`；对超过分类栅格原生最大级别、过期样式或尚未完整发布的分类静态金字塔返回 `404`，不会动态补画分类瓦片。

分类栅格 COG 的重投影和内部概览统一使用最近邻，显式传播 NoData。启动扫描会识别缺少当前预处理版本标记的既有分类 COG，并保留名称、权限、业务分类和当前唯一值规则后重新处理；仅升级前端包或更换瓦片 URL 不能修复历史双线性概览中已经生成的非法类别值。

### 自定义符号化

对于需要自定义渲染规则的场景，可以使用唯一值分类符号化。

```javascript
// JavaScript - 获取唯一值列表
const uniqueValuesRes = await fetch("/api/raster/unique-values/", {
  method: "POST",
  credentials: "include",
  headers: {
    "Content-Type": "application/json",
    "X-CSRFToken": getCookie("csrftoken"),
  },
  body: JSON.stringify({
    datasetId: 1,
    band: 1,
  }),
});
const { items } = await uniqueValuesRes.json();

// items 包含每个唯一值的默认颜色和标签
// 可以在此基础上自定义颜色
```

### 渲染模式

| 模式 | 说明 | 适用场景 |
|------|------|----------|
| `grayscale` | 灰度渲染 | 连续数据（如 DEM） |
| `unique` | 唯一值分类 | 分类数据（如土地利用） |

### 最佳实践

- **异步处理**：栅格导入和渲染建议使用异步模式，避免请求超时。
- **COG 格式**：系统会自动转换为 COG 格式，优化瓦片加载性能。
- **样式缓存**：相同 COG 指纹和样式规则会生成相同的 `styleHash`；分类样式复用完整的内容寻址 MBTiles，连续影像复用瓦片 URL 与进程内缓存。
- **进度监控**：异步任务可以通过轮询接口获取进度信息，及时反馈给用户。

### FAQ

**Q: 栅格文件支持哪些格式？**

A: 浏览器支持 GeoTIFF/COG、ERDAS IMG、VRT 数据包，以及 ENVI DAT/BSQ/BIL/BIP + HDR。DAT 等二进制栅格必须与同名 HDR 一起上传；VRT 必须同时上传全部包内相对引用文件。前端只整理数据包，格式、CRS、尺寸和波段由 `/api/raster/import/preview/` 使用 GDAL 权威校验。

**Q: 为什么多波段影像导入后颜色不正确？**

A: 不同传感器的自然色波段顺序不同。预检页允许确认 RGB 波段；标准 WorldView 8 波段影像可使用 R=5、G=3、B=2，自然色规则会随数据集保存并由后端瓦片服务渲染。

**Q: 栅格导入任务刷新页面后还能查询吗？**

A: 可以。任务状态、阶段、进度检查点和结果已写入业务元数据库；当前进程仍负责实际 GDAL 执行，服务意外退出时未完成任务会保留最后检查点并显示为未完成，而不会丢失任务 ID。

**Q: 渲染状态显示 "failed" 怎么办？**

A: 检查任务的 `error` 字段了解失败原因。常见原因包括文件损坏、坐标系信息缺失等。

**Q: 如何更新栅格的渲染样式？**

A: 重新调用渲染接口并传入新的规则，系统会生成新的 `styleHash` 和瓦片 URL。

### API Reference

详见 API Reference（OpenAPI）。

---

## 9. 异步任务管理

### 功能简介

异步任务管理功能用于监控和管理平台中的长时间运行操作，如栅格导入、扫描、渲染和导出等。

### 使用场景

- 监控异步任务执行进度
- 获取任务执行结果
- 处理任务失败情况

### 前置条件

- 用户已登录
- 已提交异步任务（栅格导入、扫描、渲染或导出）

### 集成流程

```
提交异步任务
   ↓
获取任务 ID
   ↓
轮询任务状态
   ↓
处理任务结果
```

### 实现步骤

#### Step 1: 提交异步任务

异步任务通过相应功能的接口提交，返回统一的任务对象。

```javascript
// JavaScript - 示例：提交栅格渲染任务
const response = await fetch("/api/raster/render/async/", {
  method: "POST",
  credentials: "include",
  headers: {
    "Content-Type": "application/json",
    "X-CSRFToken": getCookie("csrftoken"),
  },
  body: JSON.stringify({
    layerId: 3,
    rulesMode: "default",
  }),
});
const job = await response.json();
console.log("任务ID:", job.id);
console.log("任务类型:", job.kind);
console.log("初始状态:", job.status);
```

#### Step 2: 轮询任务状态

```javascript
// JavaScript
async function pollJobStatus(jobId, onComplete, onError) {
  const pollInterval = setInterval(async () => {
    const response = await fetch(`/api/raster/jobs/${jobId}/`, {
      credentials: "include",
    });
    const status = await response.json();

    // 更新进度
    console.log(`进度: ${status.progressPercent}%`);
    console.log("消息:", status.messages);

    if (status.status === "ready") {
      clearInterval(pollInterval);
      onComplete(status.result);
    } else if (status.status === "failed") {
      clearInterval(pollInterval);
      onError(status.error);
    }
  }, 1000); // 每秒轮询一次

  return pollInterval;
}

// 使用示例
pollJobStatus(
  job.id,
  (result) => {
    console.log("任务完成:", result);
  },
  (error) => {
    console.error("任务失败:", error);
  }
);
```

```python
# Python
import time

def poll_job_status(job_id, timeout=300):
    start_time = time.time()
    while time.time() - start_time < timeout:
        response = session.get(f"{base_url}/raster/jobs/{job_id}/")
        status = response.json()

        print(f"进度: {status['progressPercent']}%")
        print(f"消息: {status['messages']}")

        if status["status"] == "ready":
            return status["result"]
        elif status["status"] == "failed":
            raise Exception(f"任务失败: {status['error']}")

        time.sleep(1)

    raise Exception("任务超时")

# 使用示例
try:
    result = poll_job_status(job["id"])
    print(f"任务完成: {result}")
except Exception as e:
    print(f"错误: {e}")
```

### 任务状态

| 状态 | 说明 |
|------|------|
| `queued` | 排队中 |
| `running` | 执行中 |
| `ready` | 已完成 |
| `failed` | 已失败 |

### 任务类型

| 类型 | 说明 | 结果格式 |
|------|------|----------|
| `import` | 栅格导入 | `RasterDataset` 对象 |
| `scan` | 栅格扫描 | `{ items: RasterDataset[], count: int }` |
| `render` | 栅格渲染 | `RasterRenderResult` 对象 |
| `export` | 数据导出 | `{ filename: string, downloadUrl: string }` |

### 最佳实践

- **合理轮询**：建议轮询间隔为 1-2 秒，避免过于频繁的请求。
- **超时处理**：设置合理的超时时间，避免无限等待。
- **进度展示**：利用 `progressPercent` 和 `messages` 字段为用户提供进度反馈。
- **错误处理**：妥善处理任务失败情况，展示错误信息并提供重试选项。

### FAQ

**Q: 任务长时间停留在 "queued" 状态怎么办？**

A: 可能是系统繁忙，请耐心等待。如果持续较长时间，可以联系管理员检查系统状态。

**Q: 任务失败后如何重试？**

A: 重新提交相同的任务请求即可。

**Q: 任务 ID 会过期吗？**

A: 任务记录会保留一段时间，建议在任务完成后及时获取结果。

### API Reference

详见 API Reference（OpenAPI）。

---

## 10. 搜索

### 功能简介

搜索功能支持全局搜索数据资源。

### 使用场景

- 快速查找数据资源

### 前置条件

- 用户已登录
- 用户具备 `core.browse_data` 权限

### 实现步骤

#### 全局搜索

```javascript
// JavaScript
const query = "胡杨";
const response = await fetch(`/api/search/?q=${encodeURIComponent(query)}`, {
  credentials: "include",
});
const { resources } = await response.json();

console.log("找到数据资源:", resources.length, "个");
// resources 只包含正式登记的数据资源
```

```python
# Python
query = "胡杨"
response = session.get(f"{base_url}/search/", params={"q": query})
result = response.json()

print(f"找到数据资源: {len(result['resources'])} 个")
```

### 最佳实践

- **搜索建议**：在用户输入时提供搜索建议，提升用户体验。
- **结果展示**：展示业务数据资源的名称、类型、来源和更新时间，便于用户快速定位。
- **空结果处理**：搜索关键词为空时返回空结果，前端应妥善处理。

### FAQ

**Q: 搜索支持哪些字段？**

A: 搜索会匹配数据资源的名称、描述、来源等字段。

**Q: 搜索结果如何排序？**

A: 搜索结果按相关性排序，与关键词匹配度越高的结果越靠前。

### API Reference

详见 API Reference（OpenAPI）。

---

## 11. 后台管理

### 功能简介

后台管理位于 `/admin/`，前端基于 Ant Design Pro 组件实现，提供用户设置、日志管理、系统设置、认证授权和数据管理能力。

### 使用场景

- 管理用户账号和权限
- 配置系统参数
- 管理数据资源和目录
- 查看日志管理

### 前置条件

- 用户已登录

### 管理功能

| 功能模块 | 说明 |
|----------|------|
| 用户设置 | 用户可维护用户名、头像、邮箱、部门等个人信息，查看已授予权限，并主动关闭或重新开启已授予权限 |
| Dashboard | 后台通过 `/api/admin/dashboard/?period=day\|week\|month` 查询数据资源、图层、栅格、用户数量、指定周期活跃账号和成功登录次数；通过 `/api/admin/dashboard/server/` 查询 Windows、Linux、macOS 的 CPU、内存、硬盘和可选 GPU 监控快照，GPU 支持单卡和多卡明细。活跃账号按已认证 API 访问去重，跨日保持会话的账号在继续访问时计入当天活跃；成功登录次数仅统计新建会话，包含账号密码、游客和自助注册自动登录。只有具备至少一项运维权限的账号显示后台入口并可进入运行概览；普通用户、科研用户和游客仅保留个人设置入口。数据统计卡片由 `core.view_dashboard_*_card` 权限独立控制，服务器信息整段由 `core.view_dashboard_system_card` 控制；未授权内容不会出现在接口响应和页面中，前端每 5 秒刷新服务器信息 |
| 日志管理 | 后台通过 `/api/admin/operation-logs/` 查询真实审计日志，支持筛选、分页和 CSV 导出；所有登录用户始终可查看自己的操作日志，更大日志范围由所有用户、指定角色日志范围权限控制；具备 `core.view_system_logs` 的用户可通过 `/api/admin/system-logs/` 查看业务数据根目录 `logs/` 下的后台运行日志文件尾部内容。操作日志只记录用户主动行为，目录扫描、启动扫描、后台数据发现和任务内部进度进入系统日志或任务日志 |
| 系统设置 | 新版后台只展示用户可配置的 application 设置，并将修改直接写入启动时传入的源 TOML 配置文件；地图配置支持可公开下发到浏览器的 Mapbox Token 与可选天地图 Key，未配置天地图 Key 时返回空字符串；前后端共同限制可配置的栅格与独立成果上传为 1–1024 MB、查询结果为 100–10,000 条、栅格单边为 1–12,000 像素、栅格任务超时为 10–600 秒。矢量上传另取平台配置与 120 MB 的较小值，表格在线解析另取平台配置与 16 MB 的较小值；专题出图 PNG 固定使用独立 128 MB 上限且不随上传设置变化。配置目录必须可写并整体挂载到容器 `/config`，单文件 bind mount 不支持原子保存 |
| 数据备份 | 后台通过 `/api/admin/backups/*` 仅向内置 `超级管理员` 主体开放本地和云端对象存储备份配置、连接测试、手动备份、自动计划、任务进度和历史记录；普通用户、平台管理员、科研用户以及被误授予 `core.manage_data_backup` 的非超级管理员主体都不能执行备份 |
| 认证授权 | 后台提供用户创建、启用停用、删除、重置密码、角色分配、角色增删和功能权限配置；非超级管理员主体不会在用户、角色、日志角色等认证授权接口中看到超级管理员账号或角色；管理员创建用户不受自助注册开关影响 |
| 数据管理 / 存量数据 | 后台通过 `/api/admin/data/resources/` 分页查询当前用户可见或本人上传的已登记数据资源，支持数据资源重命名、快速检索、高级筛选、内容组别、启用/禁用、默认可视化方案保存、项目组/仅上传者可见切换、删除确认以及 CSV/Excel 清单导出；上传默认 `ownerOnly=false`，项目成员可见；切换为 `ownerOnly=true` 后仅上传者和超级管理员可见，后端在目录、查询、图层、导出和数据智能体入口统一强制过滤；超级管理员可查看和维护全部资源。历史访问角色字段保留兼容但不参与可见性判断。 |
| 数据管理 / 数据与成果导入 | 数据资源导入由 `catalog.add_dataresource` 控制；成果导入要求 `catalog.view_resultartifact + add_resultartifact + publish_resultartifact`，并直接发布到至少一个访问角色 |
| 数据管理 / 工程与成果 | 工程管理继续通过 `/api/admin/workspaces/` 维护工程；成果管理统一展示 `MapComposition` 和 `ResultArtifact`，分别按专题图权限和独立成果权限提供预览、下载、发布/下架和删除 |

### 存量数据管理

存量数据管理入口为 `/admin/data/inventory`。具备 `catalog.view_dataresource`、`catalog.change_dataresource`、`catalog.delete_dataresource` 或 `catalog.export_dataresource` 的用户可以查看当前用户可见或本人上传且符合筛选条件的存量数据；超级管理员角色可查看全部存量数据；仅具备 `catalog.add_dataresource` 的上传者可以进入该页查看自己上传的数据并修改其可见范围。界面按权威四大类及其叶节点展示系统分组，并继续展示用户新建的自定义分组；“全部数据”默认展开，顶层分组和叶节点分别采用单分支展开，打开 LUCC 等分类时会自动收起先前明细，避免同一资源在“全部数据”、大类和小类中同时堆叠。分组汇总表与资源明细表使用独立横向宽度，长资源名称在明细表内部滚动且不挤压状态、来源和操作列。历史未分类资源进入“未分组（其他）”；自定义分组不改变权威业务分类。接口的 `summary` 和 `groupSummaries` 始终按当前筛选与权限范围统计完整结果，不受明细分页影响；`items` 只承载当前页明细。前端统计卡片和分组规模必须使用完整汇总，不能再用当前页 `items` 推算全量数值。列表接口同时包含 `domainType`、`sizeBytes`、`itemCount`、结构化 `uploader`、持久化自定义组别 `inventoryGroups`、资源自定义组别 `inventoryGroupId` 和当前用户是否可修改可见范围的 `canManageAccess`；可手动配置的访问角色列表不会返回超级管理员角色，后台仍强制保留该访问范围；常规业务目录 `/api/catalog/resources/` 仍只返回启用且用户可访问的数据资源，因此禁用资源会从业务查询、加载和搜索流程中隐藏，但保留在系统中。

关键接口：

- `GET /api/admin/data/resources/`：按关键词、数据类型、状态、来源、提供单位和日期范围筛选当前用户可见或本人上传的存量数据。`items` 返回当前页明细；`summary` 返回筛选范围内的总数、启停数、受限访问数、数据大小和条目数；`groupSummaries` 返回“全部数据”、十个业务类型组及全部自定义组的完整规模。接口还返回当前主体可见的数据访问角色、上传用户、业务类型 `domainType`、用户自定义组 `inventoryGroups`、资源自定义组 `inventoryGroupId` 和 `canManageAccess`。超级管理员可查看全部资源；仅具备 `catalog.add_dataresource` 时只返回当前用户上传的数据资源。若资源维护人是当前主体不可见的超级管理员用户，`maintainer` 返回空字符串且 `uploader` 返回 `null`。
- `POST /api/admin/data/resource-groups/`：新建存量数据内容组别，需要 `catalog.change_dataresource`。组别只用于管理表格分组，不影响访问权限。
- `POST /api/admin/data/resource-groups/{groupId}/`：通过 `action=update` 改名或 `action=delete` 删除自定义组别，需要 `catalog.change_dataresource`。删除组别时，后端将组内资源的 `inventoryGroupId` 置为 `null`；资源仍保留在“全部数据”和对应业务类型系统分组中，数据本身不会被删除。
- `POST /api/admin/data/resources/{id}/`：通过 `action` 执行 `setStatus`、`saveVisualization`、`updateAccess`、`updateInventoryGroup`、`update` 或 `delete`。`update` 可通过 `name` 重命名数据资源；名称去除首尾空白后必须为 1–160 个字符。重命名只改变目录、搜索和存量数据中展示的 `DataResource.name`，不改变稳定编号 `code`、物理存储标识 `storage_path`、文件/数据表或地图默认图层名称。目标数据必须对当前用户可见或由当前用户上传；不可见数据按不存在处理；超级管理员不受对象可见范围限制。上传者本人或具备 `catalog.change_dataresource` 的用户可执行 `updateAccess`；重命名、启停、内容组别、默认可视化和普通编辑需要 `catalog.change_dataresource`；删除需要 `catalog.delete_dataresource` 并提交与数据名称完全一致的 `confirmationName`。
- `GET /api/admin/data/resources/export/?format=csv|xlsx`：按当前筛选条件导出当前用户可见或本人上传的存量数据清单，需要 `catalog.export_dataresource`；超级管理员可导出全部资源。

数据可见范围：

- 用户导入数据时，上传者本人强制可见，超级管理员角色强制可见。
- `accessGroupIds` 表示额外可见角色；后端会自动补齐超级管理员角色。访问角色列表不返回超级管理员角色，所有用户都不能选择或取消后台强制可见规则。
- 选择游客角色表示该对象公开：无需账号即可通过游客会话浏览和查询，其他已登录角色也保留访问权；前端必须给出醒目提示。

默认可视化方案保存在 `DataResource.default_visualization`。空间资源存在或创建关联 `MapLayer` 时，会同步默认图层名称、默认显隐、默认透明度、矢量符号化和栅格规则。对栅格数据只保存规则和图层配置，栅格符号化仍由后端渲染流程完成，不在前端执行。

敏感操作审计：

- 启用/禁用、内容组别新增/改名/删除、资源组别移动、默认可视化保存、访问权限配置、删除和导出都会写入 `OperationLog`，模块为“数据管理”。
- 删除用户导入的矢量/表格资源时，接口会清理对应 GeoPackage 图层或 SQLite 表；栅格等可能复用的原始文件只删除资源登记和关联图层，避免误删共享研究数据。

### 数据备份

数据备份入口位于 `/admin/backup`，仅内置 `超级管理员` 可见和可调用。后端所有 `/api/admin/backups/*` 接口除登录态和 `core.manage_data_backup` 外，还会校验当前主体是否属于系统维护的 `超级管理员`，避免普通账号通过直授权限执行备份。

备份支持两种目标：

- `local`：保存到本地目录。目录为空时使用业务数据根目录下的 `backups/local/`。本地备份只作为临时导出或内网选项，不应作为唯一容灾手段。
- `object_storage`：上传到 S3 兼容对象存储。超级管理员通过前端配置 endpoint、region、bucket、prefix、access key 和 secret；后端只在保存和连接测试时接收 `secretAccessKey`，读取配置时仅返回 `secretConfigured` 和脱敏 `secretPreview`。

备份计划分为：

- `platform`：平台业务数据，覆盖业务数据根目录中的 `database/`、`media/`、`uploads/`、`config/`，可选包含 `logs/`，并将启动源 TOML 配置加入归档。
- `research`：科研数据，覆盖科研数据根目录中的 `vector/`、`raster/`、`gene/` 和 `table/`。

关键接口：

- `GET /api/admin/backups/overview/`：返回当前备份配置、数据范围摘要、运行中任务和最近历史。
- `GET/POST /api/admin/backups/settings/`：读取或保存本地目标、对象存储目标和两类备份计划。
- `POST /api/admin/backups/targets/test/`：测试本地目录写入或对象存储上传/删除能力。
- `GET /api/admin/backups/runs/`：分页查询备份历史。
- `POST /api/admin/backups/runs/`：手动发起备份任务，返回 `202 AdminBackupRun`。
- `GET /api/admin/backups/runs/{runId}/`：轮询任务状态。
- `GET /api/admin/backups/runs/{runId}/download/`：下载本地目标成功生成的归档；对象存储目标不做代理下载。

备份任务状态为 `queued -> running -> success/failed`。任务内部进度、文件清单、manifest 和错误信息写入 `BackupRun`；用户主动保存配置、测试目标、发起备份会写入 `OperationLog(module="数据备份")`。自动计划由后端轻量调度线程按 TOML 中的 `dailyAt` 检查触发，部署环境也可以改用管理命令配合 Windows 任务计划、Linux cron 或容器定时任务执行。

### 工程与成果管理

工程管理入口位于 `/resources/manage/projects`；统一成果管理继续使用稳定路径 `/resources/manage/topics`，但菜单名称为“成果管理”。成果管理通过页签分别展示工作台专题图成果和导入/分析成果，并按对象类型提供对应操作。

关键接口：

- `GET /api/admin/workspaces/`：按关键词、类型、状态和分页参数查询工程专题，返回 `accessGroups`、`owner` 和 `canManageAccess`。
- `POST /api/admin/workspaces/{workspaceId}/`：通过 `action` 执行 `setStatus`、`updateAccess`、`update` 或 `delete`，仅拥有者本人或超级管理员可维护。启停和信息修改需要 `catalog.change_workspacescene`，删除需要 `catalog.delete_workspacescene`；`updateAccess`仅兼容旧元数据，实际分享通过邀请接受。删除必须提交与工程专题名称完全一致的 `confirmationName`；无关联工程会移除记录，已被专题出图稿引用的工程会转为停用隐藏。

工程访问规则统一用于工作台、搜索、后台列表和直接 ID 请求：创建者及超级管理员可维护，接受邀请的用户只读；普通平台管理员不能绕过。未获授权的直接 ID 请求返回404。分享需收件人明确接受，并在读取时重验双方及依赖权限；旧角色字段不承担公开授权。前端菜单和按钮控制只作为可用性提示，不能替代后端权限校验。

工程和成果的启停/发布、信息修改、访问范围配置和删除都应写入 `OperationLog`；前端分别使用“工程管理”和“成果管理”，动作和说明使用中文。

### 访问方式

通过浏览器访问 `/admin/` 进入管理后台。

### 配置文件生命周期

后端启动和管理命令通过 `--config /path/to/app.toml` 参数接收 TOML 配置，并将该文件作为唯一持久化配置来源。后台设置页面直接修改源配置文件。`django_secret_key` 由后端自动生成并写入业务数据目录的 `database/.secret_key`。

内置账号和内置角色不是部署运行参数，集中维护在 `backend/apps/core/configuration/builtins.py`。如需调整 `超级管理员`、`普通用户`、`游客`、`guest`、初始管理员环境变量名或默认功能权限集合，应修改该文件并补充权限初始化测试；业务视图和前端页面不得重复硬编码这些名称。

### 权限与密码管理

- 超级管理员角色由系统维护，默认拥有全部平台功能权限；角色不可删除或重命名，初始化的 `admin` 用户也不能从该角色移除。`GET /api/groups/` 的 `lockedPermissions` 返回该角色必须保留的关键功能权限。
- 普通用户角色由系统初始化维护，默认授予全部科研数据相关权限；默认权限只在首次创建时应用，后续权限允许在后台调整，角色不能删除或重命名。
- 游客角色由系统初始化维护，默认不授予任何功能权限；默认权限只在首次创建时应用，后续权限允许在后台调整，角色不能删除或重命名。专用游客账号 `guest` 由系统维护，只能通过 `POST /api/auth/guest-login/` 建立会话，不能被删除、停用、重置密码、改角色或单独授予直授权限。
- 后台认证授权入口由 `core.manage_auth` 控制；“新建用户”还需要 `core.create_user`，创建角色和配置角色/单用户功能权限还需要 `core.manage_feature_permissions`。仅具备认证授权但不具备新建用户权限的账号不能调用 `POST /api/users/` 创建用户；调用 `POST /api/users/` 创建用户时 `groupIds` 必填且至少包含一个非超级管理员角色。启用/停用用户通过 `POST /api/users/{userId}/` 写入 `isActive`，删除用户通过同一接口提交 `action=delete` 完成；角色成员通过 `POST /api/users/{userId}/groups/` 更新，但当前登录用户、游客用户和超级管理员用户的角色不能在认证授权页修改；单用户功能权限和指定日志角色通过 `POST /api/users/{userId}/permissions/` 写入 `directPermissions`、`disabledPermissions`、`operationLogGroupIds`，但当前登录用户不能在认证授权页修改自己的权限；角色通过 `POST /api/groups/{groupId}/` 更新或提交 `action=delete` 删除；当前登录用户、游客用户和初始化管理员不能被停用或删除。重置密码通过 `POST /api/users/{userId}/password/reset/` 生成随机密码，密码规则与后台创建用户一致，`generatedPassword` 仅在响应中返回一次，当前登录用户和游客用户不能重置密码。
- Dashboard 对所有登录用户开放；数据资源、图层数、栅格数量、用户信息和活跃账号卡片分别由 `core.view_dashboard_*_card` 权限独立控制，服务器信息整段由 `core.view_dashboard_system_card` 控制，接口只返回已授权内容。数据概览拆分为 `ownUploads` 与 `visibleResources` 两个分组：`ownUploads` 仅统计当前用户上传的数据，登录用户无需额外功能权限即可查看；`visibleResources` 按数据可见范围和上传者本人规则裁剪后统计当前用户可见的数据，仅具备 `core.view_data_overview` 权限时返回。每个分组都包含资源总数、启用资源数、总大小、总条目数、按数据类型聚合，以及用于数据概览页空间可视化的 `spatialSummary`。`spatialSummary` 只基于对应分组内已授权数据计算，包含有效空间资源数量、缺失空间范围数量、合并 bbox、最多 80 项资源范围框、Top 10 覆盖面积排行和中心点聚合热力网格；没有有效经纬度范围时返回空数组与 0 计数。兼容旧版的系统总量字段也仅随 `core.view_data_overview` 返回，且不额外返回全局空间摘要。超级管理员在具备该权限时额外获得按上传用户聚合的资源数、大小和条目数。用户信息卡返回系统用户总数、启用账号数、停用账号数和角色数量。活跃账号定义为统计周期内至少发起过一次已认证 API 请求的去重账号，按小时记录并在日、周、月周期内去重，因此跨午夜保持已有会话的用户继续访问时仍会计入当天活跃；柱状图显示各小时或各日期的去重活跃账号数。登录次数单独使用稳定认证事件编码统计成功建立会话的次数，包含账号密码登录、游客登录和自助注册后的自动登录；右侧排名仅按成功登录次数排序。历史成功操作日志会在数据库迁移时回填为小时活跃记录，历史认证日志会回填稳定事件编码。
- 系统设置由 `core.manage_system_settings` 控制。`GET /api/admin/operation-logs/` 对所有登录用户开放，并始终返回当前用户自己的操作日志；`core.view_all_operation_logs` 可查看非超级管理员主体产生的所有用户日志，`core.view_group_operation_logs` 可查看当前用户 `operationLogGroupIds` 配置的可见角色成员日志。非超级管理员主体不会看到超级管理员用户产生的日志，也不能将超级管理员角色配置为日志角色。`userId` 和 `operator` 筛选只在已授权范围内生效，不能扩大可见范围。操作日志只记录登录退出、账号权限维护、数据/工程/专题的增删查改、导入导出、渲染配置和系统配置等用户主动行为；目录扫描、启动扫描、后台数据发现和任务内部进度不写入 `OperationLog`。数据资源、工程/专题相关日志必须写入结构化目标字段：数据资源使用 `targetType=data_resource` 和 `DataResource.id/code/name`，工程/专题使用 `targetType=workspace_scene` 和 `WorkspaceScene.id/kind/name`；删除后仍保留删除前的目标 ID 和名称。日志接口支持 `targetType` 与 `targetId` 精确筛选，`keyword` 也会匹配目标类型、编码和名称。`GET /api/admin/system-logs/?file=application.log&lines=500` 读取业务数据根目录 `logs/` 下的后台日志文件列表和指定文件尾部内容，由 `core.view_system_logs` 控制，只允许按文件名访问 `.log` 与轮转 `.log.N` 文件，不返回服务器绝对路径。
- 当前用户可通过 `POST /api/admin/profile/password/` 修改密码，通过 `POST /api/admin/profile/permissions/` 更新主动关闭的已授予权限。修改密码接口会校验当前密码、新密码至少 6 位和确认密码，并将成功或失败写入操作日志。头像通过 `POST /api/admin/profile/avatar/` 上传 JPG/PNG 文件并压缩入库，用户资料中的 `avatarUrl` 指向 `GET /api/users/{userId}/avatar/` 返回的图片资源。

### 最佳实践

- **权限最小化**：只授予用户必要的权限，避免权限滥用。
- **定期审计**：定期查看操作日志，监控系统使用情况。
- **数据备份**：定期备份数据库和重要数据文件。

### FAQ

**Q: 如何创建新的管理员账号？**

A: 使用初始化生成的 `admin` 登录后，可在新版后台“认证授权 / 用户管理”创建账号并分配具备对应管理功能权限的角色。`admin` 是普通用户，完整功能来自 `超级管理员` 角色权限。

**Q: 如何配置用户的数据访问权限？**

A: 在角色管理中，设置角色的 "Data access groups" 关联，然后将用户添加到相应角色。

### API Reference

后台接口详见 OpenAPI 中“管理后台”标签。

---

## 12. 最佳实践

### 认证与安全

- **CSRF 保护**：所有写操作必须携带 CSRF Token，从 Cookie 中读取 `csrftoken` 值。
- **会话管理**：使用 `remember` 参数控制会话持久性，敏感操作建议使用非持久会话。
- **权限检查**：在执行操作前检查用户权限，避免不必要的 API 调用。
- **错误处理**：妥善处理 401（未认证）和 403（权限不足）响应。

### 前端 API 契约

- **先改 OpenAPI**：新增或修改接口时，先更新 `docs/openapi.yaml`，再实现后端和前端调用。
- **使用 Hey API SDK**：前端业务代码通过 `frontend/src/api/client.ts` 暴露的 `api` 方法访问后端，不直接手写 `fetch("/api/...")`。
- **同步类型**：OpenAPI 变更后运行 `cd frontend && pnpm run generate:api`，提交前运行 `pnpm run check:api`。
- **查阅文档**：运行 `pnpm run api:docs` 生成 Redoc HTML 文档，运行 `pnpm run api:bundle` 生成单文件 OpenAPI bundle。

### 数据导入

- **预检先行**：在正式导入前，务必先调用预检接口了解文件结构。
- **数据校验**：在导入前调用校验接口，确保数据质量。
- **表名规范**：使用有意义的表名，仅包含英文字母、数字和下划线。
- **字段元数据**：为字段提供完整的元数据说明。

### 矢量源文件导入

- **独立接口链路**：Shapefile、GeoJSON 和 GeoPackage 使用 `/api/catalog/vector-import/preview/`、`validate/`、`commit/`，不要调用 Excel/CSV 导入接口。
- **Shapefile 打包**：浏览器上传时使用 ZIP，并至少包含同名 `.shp`、`.shx`、`.dbf`；建议同时包含 `.prj` 和 `.cpg`。
- **中文编码**：优先读取 `.cpg`，无声明时可在预检页面指定 `GB18030`、`GBK`、`CP936` 或 `UTF-8` 后重新预览。
- **坐标系**：源文件缺少 CRS 时必须在校验请求中传 `sourceCrs`；成功导入的地图图层统一标准化为 EPSG:4326。
- **几何质量**：无效、空和 null 几何会作为结构化问题返回；修复或跳过必须通过请求字段明确确认，后端不会静默修改。
- **业务归类**：`DataDomainType` 新增 `vector`。矢量导入默认使用该业务类型，也允许根据数据实际语义选择种群、群落、野外调查或遥感影像等现有类型。
- **物理存储**：原始上传文件保存为单文件归档；标准化几何和属性写入统一 `vector/vector.gpkg`，资源和图层元数据写入 Django 业务库。

### 数据查询

- **限制查询范围**：使用 `limit` 参数控制返回记录数，避免一次性加载过多数据。
- **组合条件**：结合属性和空间过滤，精确定位所需数据。
- **结果缓存**：对于频繁查询的相同条件，考虑缓存查询结果。

### 数据导出

- **选择合适的导出方式**：小数据量使用同步导出，大数据量使用异步导出。
- **坐标系转换**：导出时指定目标坐标系，确保数据与其他系统兼容。
- **筛选导出**：只导出需要的数据子集，减少文件大小。

### 栅格数据

- **异步处理**：栅格导入和渲染建议使用异步模式，避免请求超时。
- **进度监控**：为异步任务提供进度反馈，提升用户体验。
- **样式缓存**：复用相同的渲染样式，减少重复计算。

### 异步任务

- **合理轮询**：轮询间隔建议 1-2 秒，避免过于频繁的请求。
- **超时处理**：设置合理的超时时间，避免无限等待。
- **错误重试**：任务失败后提供重试机制，但避免无限重试。

### 性能优化

- **减少请求次数**：合并相关请求，使用批量操作。
- **数据分页**：大数据量使用分页加载，避免一次性加载全部数据。
- **缓存策略**：对不常变化的数据进行缓存，减少服务器压力。
- **按需加载**：只加载用户当前需要的数据，延迟加载其他数据。

---

## 13. 常见问题（FAQ）

### 认证相关

**Q: 为什么收到 401 错误？**

A: 401 表示未认证。可能原因：
- 未登录或会话已过期
- Cookie 未正确携带（确保设置了 `credentials: "include"`）
- CSRF Token 未正确传递

**Q: 为什么收到 403 错误？**

A: 403 表示权限不足。可能原因：
- 用户不具备该功能权限
- 数据资源设置了访问限制，用户不在允许的角色中

**Q: 如何处理会话过期？**

A: 当收到 401 响应时，应引导用户重新登录。可以在前端全局拦截 401 响应并跳转到登录页。

**Q: 为什么收到 429 错误？**

A: 429 表示请求过于频繁。请降低请求频率，或联系管理员调整限流配置。

### 数据导入相关

**Q: 导入时提示"经纬度不是小数格式"怎么办？**

A: 确保经纬度列使用十进制小数格式，如 `87.600`、`43.800`，而非度分秒格式。

**Q: 如何处理坐标不确定性警告？**

A: 当坐标不确定性最大/最小差距超过 200 倍时会触发警告。可以在导入请求中设置 `ignoreCoordinateUncertainty: true` 来忽略此警告。

**Q: 同名数据已存在怎么办？**

A: 在数据校验阶段确认重复名称后，提交时设置 `duplicateConfirmed: true` 继续导入同名显示数据。后台存储标识由后端保持唯一，已有数据不会被覆盖。

### 数据查询相关

**Q: 查询返回的数据不完整怎么办？**

A: 检查响应中的 `returnedCount` 和 `totalCount`。如果 `returnedCount < totalCount`，说明达到了查询上限，可以增大 `limit` 参数或缩小查询范围。

**Q: 为什么查询结果中没有某些数据？**

A: 后端会自动忽略无几何、经度越界（-180到180之外）、纬度越界（-90到90之外）的数据。检查响应中的 `warnings` 字段了解详情。

### 数据导出相关

**Q: 同步导出和异步导出有什么区别？**

A: 同步导出直接返回文件，适用于小数据量；异步导出返回任务 ID，通过轮询获取结果，适用于大数据量。

**Q: 导出的文件格式是什么？**

A: 矢量数据可导出为 Shapefile 或 GeoJSON，栅格数据导出为 GeoTIFF，均打包为 ZIP 文件。

### 栅格数据相关

**Q: 栅格文件支持哪些格式？**

A: 系统支持 GDAL 能够读取的常见栅格格式，如 GeoTIFF、IMG 等。建议使用 GeoTIFF 格式以获得最佳兼容性。

**Q: 渲染状态显示 "failed" 怎么办？**

A: 检查任务的 `error` 字段了解失败原因。常见原因包括文件损坏、坐标系信息缺失等。

### 异步任务相关

**Q: 任务长时间停留在 "queued" 状态怎么办？**

A: 可能是系统繁忙，请耐心等待。如果持续较长时间，可以联系管理员检查系统状态。

**Q: 任务失败后如何重试？**

A: 重新提交相同的任务请求即可。

---

## 14. 版本控制与变更历史

### 版本策略

- 遵循 [Semantic Versioning](https://semver.org/spec/v2.0.0.html)（语义化版本）
- 格式：`MAJOR.MINOR.PATCH`
  - **MAJOR**：破坏性 API 或部署基线变更
  - **MINOR**：新增当前版本功能
  - **PATCH**：当前版本缺陷修复

### 变更历史

#### v0.1.0（2026-05-28）

初始版本，包含以下功能模块：

- **认证**：登录、注册、登出、当前用户查询、CSRF
- **数据目录**：目录树、资源列表、资源详情、矢量查询、数据导出（同步/异步）
- **图层**：已登记图层列表
- **搜索**：全局搜索
- **栅格**：数据集列表、导入、扫描、渲染（同步/异步）、唯一值分类、XYZ 瓦片服务
- **异步任务**：统一任务状态查询
- **后台管理**：用户设置、日志管理、系统设置、认证授权、数据导入

### 版本策略

- 当前部署只承诺 `docs/openapi.yaml` 描述的最新 API 合同。
- 旧端点、旧权限和旧数据结构不作为运行兼容目标；重新部署应使用空业务数据库执行迁移。
- 接入方升级时应先重新生成 OpenAPI 客户端类型，并按当前合同调整调用代码。

---

> 本文档由 API 文档重构生成，面向开发者提供接入指导。详细的接口参数和响应格式请参考 API Reference（OpenAPI）。

## 15. 九大门户与成果文件（2026-07-22）

当前一级页面固定为：首页 `/data`、数据资源 `/resources`、地理工作台 `/map`、数据分析 `/nongeo`、成果展示 `/results`、智能预警 `/warning`、后台管理 `/admin`、胡杨科普 `/knowledge`、关于我们 `/about/*`。

首页承担数据发现和权威分类浏览，数据资源承担治理、存量维护和导入；两者不再共用同一入口。四大权威分类使用 `categoryCode/categoryPath`，`domainType` 仅保留为兼容业务标签，`dataType` 仅表示矢量、栅格、表格、图片等物理形态。

数据导入页提供两个互不替代的目标：

- “导入为数据资源”继续使用原表格、矢量和栅格导入流程。
- “导入并发布成果”调用 `POST /api/catalog/results/`，支持 PNG、JPG/JPEG、PDF、CSV、XLSX；导入时必须直接发布并至少选择一个访问角色，不再创建新的导入草稿。账号需要独立的成果查看、导入和发布权限。

成果上传以真实内容而不是浏览器 Content-Type 为准：PNG/JPG/JPEG 由 Pillow 解码且扩展名必须匹配实际 PNG/JPEG；PDF 必须具备 `%PDF-` 文件头和尾部 `%%EOF`；CSV 必须非空、无 NUL，编码仅接受 UTF-8/UTF-8-SIG 或 GB18030；XLSX 必须是含 `[Content_Types].xml` 与 `xl/workbook.xml` 的有效工作簿 ZIP，并受 10,000 条目及解压规模限制。后端保存可信 MIME。所有成功文件响应包含 `X-Content-Type-Options: nosniff`；PNG/JPG/JPEG/PDF 的 `variant=preview` 还包含沙箱 CSP 和 `Referrer-Policy: no-referrer`，CSV/XLSX 只提供具备下载权限的 artifact 下载。

成果展示页聚合已发布 `MapComposition` 与已发布 `ResultArtifact`。图片和 PDF 可在线预览，CSV/XLSX 仅允许授权下载。成果文件按访问角色共享；选择游客角色的成果视为公开成果，游客与其他已登录角色均可见；历史草稿或被下架成果仅创建者、超级管理员和平台管理员可见。

数据资源模块原“专题管理”入口升级为“成果管理”，同一页面分别管理工作台生成的专题图成果和导入/分析成果。专题图继续支持打开来源工程、预览、下载、选择版本发布、更新范围、下架和删除；导入成果支持预览、下载、发布历史草稿、更新范围、下架和永久删除。`POST /api/catalog/results/{resultId}/` 使用 `publish|unpublish|delete` 动作完成这些管理操作并写入审计日志。


## 项目标签与内容 API（2026-09-18）

本节更新前述首页、统一登录后访问和按旧角色共享的约定。根路径/登录默认进入 `/map`，`/resources/catalog` 承接数据发现；默认项目公开阅读无需登录。已有账号、角色功能权限仍保留。

### 上下文与权限

- 请求携带 `X-Project-Id`，图片/瓦片/文件 URL 可携带 `projectTagId`；二者相异返回 400。未指定时优先公开项目 1；用户被关闭公开访问后使用首个启用授权项目，与项目列表的 `defaultProjectId` 一致。上传提交必须显式指定。`all` 已取消并返回 400。
- 业务 `projectTagId` 与地图工程 `projectId` 不同。业务对象只能归属一个项目；用户可加入多个项目。
- 公开项目默认允许用户和游客浏览启用资源和已发布成果；超管可按用户设置 `allowPublicProject=false`，该账号登录后仅可访问获分配项目。私有项目要求有效账户与成员关系。仅超管分配标签、管理与读取所有项目，其他管理角色仍须获得项目授权。匿名公开内容仍可读，此开关是账号项目范围配置。
- 所有业务读写均使用一个具体项目。文件预览 URL 包含对象所属标签。科普与团队动态属于平台公共内容，独立于项目切换。
- 写入与原文件下载仍检查功能权限；草稿、未共享工程、未发布版本、下架内容/附件不随默认标签公开。
- 匿名可使用默认项目资源查询及默认栅格渲染，不得自定义符号化、导入、导出或管理。异步 render 状态只对同浏览器会话发起的最近至多 20 个任务开放。
- 私有响应和已登录响应为 `private, no-store`；撤回标签后下一次请求重新授权。工作线程继承上下文并重查账户/成员状态；扫描任务仅在同项目内合并，启动扫描只处理默认项目。

### 管理端点

#### 项目功能开关与内容配置

通用项目功能使用 `projects.ProjectFeature` 注册表和 `ProjectFeatureSetting` 单项目设置，不与账号功能权限或项目成员授权混用。`GET /api/projects/` 的项目项返回有效 `enabledFeatures`、单项目 `configuredFeatures` 与 `monitorConfig`；超管还可读 `featureCatalog`。前端只按后端有效清单决定入口和路由，不维护项目代码白名单；项目停用时有效清单为空。全局开启不会授予任何项目访问权限。

仅超级管理员可调用 `POST /api/projects/{projectTagId}/features/{featureKey}/` 设置 `enabled` 或 `config`；省略保留、`config: null` 清空。`POST /api/projects/features/{featureKey}/` 的 `enabled` 控制全局开关。全局开启优先，关闭后恢复各项目原设置；配置不跨项目回退。设置与审计同事务。后台项目标签管理提供各已注册功能的项目与全局开关。

命令 `python manage.py project_feature ecology_monitor --project 05 --enable --actor <超管用户名>` 开启单项目；换成 `--disable` 关闭；将 `--project 05` 换成 `--all-projects` 控制全局开关。新功能先用 `project_feature <功能标识> --register --actor <超管用户名>` 注册，默认全局及所有项目关闭，无需再加项目代码常量；具体功能的业务接口仍须独立校验账号权限、项目授权和功能状态。监测内容配置格式、安全迁移和完整命令见 [生态监测说明](ecology-monitor.md)。

| API | 行为与权限 |
| --- | --- |
| GET `/api/projects/` | `items` 是可读取标签；`defaultProjectId` 是授权默认项目或 null；`assignableItems` 是管理员可分配列表，两者不要混用 |
| POST `/api/projects/` | 超管创建；name/code/description/isActive/sortOrder |
| POST `/api/projects/{projectTagId}/` | 超管维护；内置“公开”项目不能改名/停用 |
| GET/POST `/api/projects/assignments/{userId}/` | 仅超管；POST 的 projectIds 替换私有标签集合，allowPublicProject 控制公开访问；省略保留旧策略；关闭需至少一个启用私有项目，超管不可关闭 |
| GET `/api/content/articles/` | kind、category、q、offset、limit；manage=1 需编辑权限 |
| POST `/api/content/articles/` | 创建内容，编辑权限=超管或 core.manage_auth |
| GET/POST `/api/content/articles/{articleId}/` | 读取/保存；POST 必须带当前 revision，冲突 409 |
| POST `/api/content/articles/{articleId}/assets/` | multipart file，图片/PDF，上限 30 MiB；新附件暂存 24 小时，仅上传者预览 |
| GET `/api/content/assets/{assetId}/` | 暂存附件仅上传者可读，过期拒绝；正式附件跟随文章发布状态 |
| DELETE `/api/content/assets/{assetId}/` | 仅上传者撤销自己的暂存附件；正式附件移除随文章保存提交 |

内容保存字段包括 `commitAssetIds`、`coverAssetId`（null 清除）、`removeAssetIds`、`assetCaptions`（id/caption 数组）。正文、封面、附件提交/说明/移除共用 revision 条件更新与事务；失败不产生部分保存。新上传先暂存；命中同一文章既有正式附件时可复用。取消编辑删除暂存附件；异常离开留下的暂存件在 24 小时后不可访问，由后续上传或 `cleanup_content_assets` 命令清理。目前未配置周期清理任务。初始化内容的 owner 可为空，管理员仍可维护。

布局更新 `POST /api/catalog/map-compositions/{compositionId}/` 支持 `expectedUpdatedAt`，编辑器每次保存发送当前值，陈旧版本返回 409 并保留本地草稿。布局 schema 仍为 version=1，新增 editor.order/editor.locked 和 extraTexts；旧稿读取补默认值。

### 存储与初始化

TOML 仍提供 app_data 与 research_data_root。默认研究文件保留原目录；私有研究文件在 `projects/<id>/`；内容附件在业务根 `projects/<id>/content/<articleId>/`。旧成果与缓存保留全局唯一对象 ID 目录，通过项目授权端点读取。

`manage.py seed_editorial --source <素材根> --config <配置>` 初始化默认项目科普与会议新闻；按 seed_key 幂等跳过已存在条目，不覆盖用户编辑。不修改源 PPTX、照片或 PDF。模型迁移先于种子命令。

API 以 `docs/openapi.yaml` 为准，生成代码实际位于 `frontend/src/api/generated/`，旧文档的 schema.d.ts 路径已不再使用。Mock 来自 `mock/prism/examples/90-platform-upgrade.json`。操作步骤与测试证据见 `platform-upgrade-acceptance.md`。


## API-20260918-002 — 分类与项目授权复核

- Status: Implementing
- Owner: 本任务顺序完成契约、后端、前端交接。
- Endpoints: catalog/standards 资源、工程、成果及导入下载接口；projects/assignments；content/articles。
- Contract: 数据分类改 spatial/non_spatial；资源依据解析后的空间类型与坐标信息自动归类。AdminDataResource 返回 projectTagId。项目成员关系是业务对象访问范围，角色只负责操作权限，历史 accessGroupIds/audienceGroupIds 保留存储兼容但不授权或限制对象阅读。草稿仍限作者或项目内管理员。仅超管维护和分配标签；默认标签自动可读。科普请求固定默认项目 1，禁止创建私有科普；新闻保持项目隔离。
- Frontend reason: 去除胡杨分类和角色共享误导，展示对象所属标签、创建目标标签；切项目科普保持可见。
- Mock: mock/prism/examples/90-platform-upgrade.json 和分类示例随新结构更新。
- Verification: 成员/非成员/超管的列表、详情、查询、工程与成果文件；新用户默认、撤权、切项目科普；真实退出跳转与默认底图。

# 2026-09-18 需求复核：数据分类与项目访问

- 科普是平台公共内容，其列表、详情、维护及附件请求固定默认标签；新闻保留项目隔离。禁止在私有标签创建科普。
- 最新要求将标签维护和成员分配收紧为超管专属；新用户只有默认标签。ProjectScopedModel 和成员范围覆盖列表、对象及文件路径；业务角色控制动作，历史角色共享字段不再授予或限制阅读。草稿/停用状态与所有者写入约束保留。
- 数据分类为 spatial/non_spatial，两个可选择根节点；资源导入/扫描保存时按空间类型及已解析坐标系统自动归类。0017 迁移保留文件路径和对象标签、停用旧字典。坐标表转换为矢量；普通表格入口进入现有真实数据分析。
- 退出清理请求与身份并 replace 到 /login；认证状态代次阻止旧请求回写。底图偏好 v2 使升级后默认使用 Mapbox，随后允许用户自行选择。
- 修复目录概览按同一分类统计时被原 queryset 排序拆组的问题。标签管理选择用户时用请求序号防止分配表单被前一个用户的响应覆盖。
- 本任务依次承担契约、后端、前端和测试角色；验收、数据保留、文件位置及执行限制见 2026-09-18-review-fixes-acceptance.md。


## 2026-09-18 上传显式指定所属项目标签

- 表格提交、矢量提交、栅格提交及成果导入的 POST 必须带 `X-Project-Id`，不再允许静默缺省；缺失、空值或 all 返回 400。未登录仍返回 401，未授权或不存在的目标返回 404。
- 上传页面独立提供必填“所属项目标签”，初始为默认（ID=1），用户在选择文件前确定标签。表单选择优先于顶部浏览项目；预检、校验、重名检查、提交和后台任务轮询保持同一项目。
- 标签选项来自 GET /api/projects/ 的 items；超管能选所有标签，普通用户只能选默认及本人被授权的有效标签。服务端每次重新验证权限，撤权立即生效。
- 每份数据仍属于一个项目；“默认”是最低初始归属，不给私有数据额外添加公共标签。数据、关联图层和导入文件均按所选项目落库/落盘。
- 存量数据增加独立项目列、详情归属和项目筛选；既有数据/工程/文件的归属保留。用户项目分配在项目管理完成，资料夹不授予项目访问权限。
- 受影响接口：POST /api/catalog/import/commit/、/api/catalog/vector-import/commit/、/api/raster/import/、/api/catalog/results/。Mock 示例：mock/prism/examples/90-platform-upgrade.json。前端生成类型位于 frontend/src/api/generated/。
- 验收：默认账号、多个标签成员与超管的选项；顶部项目不同于上传目标；跨项目列表/文件拒绝；上传期间撤权；缺失标签拒绝；异步栅格任务保持归属。


## 2026-09-18 单项目工作范围与公共团队动态

- 项目管理移动至 /admin/projects，后台侧栏由超管权限控制，原 /projects/manage 链接跳转至新位置。移除页面顶部与内容页的独立项目管理按钮。
- 顶部项目选择和存量项目筛选取消 all。业务请求读写均必须只处于单个项目，all 返回 400；认证、项目管理及内容属于平台功能，不进行多项目业务汇总。旧会话 all 自动归一为公开项目 1。
- 内置项目展示名由“默认”改为“公开”。保留 ID=1、code=default、isDefault、已有对象外键和目录结构。新用户自动可访问公开项目，超管仍能分别访问每个项目。
- 科普与团队动态及附件固定归属公开项目 1，不受顶部项目或成员关系影响。已发布内容所有人（包括未登录访问者）可读；草稿/下架内容和写入仍受内容管理权限限制。
- 迁移将历史内容及附件归属统一为公开，保留文章 ID、正文、发布状态和附件物理路径，不移动文件。冲突 seed_key 生成包含文章 ID 的唯一迁移标记，避免丢失文章。数据库约束阻止新建私有内容。
- 原上传表单仍显式指定一个目标标签，可选公开和当前用户获授权项目；不会批量在多个项目操作。栅格符号化和数据目录不变。

## 2026-09-18 当前接口与开发规则

以 [当前有效规则](current-platform-rules.md) 为准。工程 GET 列表按 q/limit/offset 分页，返回 total/limit/offset 和不含 snapshot 的摘要；打开时 GET 详情。更新普通和后台工程必须传 expectedUpdatedAt，冲突 409 不覆盖。历史角色字段不参与项目可见性。

内容上传先暂存，只有上传者可预览。保存用 commitAssetIds 提交附件，revision 保护正文与附件的一致提交；取消时 DELETE /api/content/assets/{id}/。24 小时过期，运行 cleanup_content_assets 清理，上传也触发清理。底图代理仅接受 allowlist 标识，不接受任意上游 URL；Mapbox 22、天地图 18、OSM 19 为最高原始层级。

备份平台目录：database/media/uploads/config/projects/exports；科研备份完整 research 根（含 projects）。不备份应用缓存及备份自身。恢复应在独立目录校验 manifest SHA256、SQLite integrity_check 与文件引用，再安排正式恢复。

## 2026-09-19 计算中心 API

`/api/compute/` 接口定义见 OpenAPI。算法清单驱动输入与参数表单；上传 ZIP 不执行代码。任务绑定算法版本、项目、用户及参数；输入固定时记录 SHA256。提交需 compute.submit_task，维护需 compute.manage_algorithms，发布需 compute.publish_algorithm，源码下载需 compute.download_algorithm，管理员任务访问需 compute.manage_tasks 且项目授权；结果下载叠加 catalog.export_dataresource，入库叠加 catalog.add_dataresource（现有上传权限）。POST 显式传 X-Project-Id。没有任务历史的算法登记可通过 DELETE 删除其版本包；已有任务历史的算法只能归档停用。503 表示隔离环境或独立worker未就绪，不会回退为主机执行。结果导入异步且幂等；源任务成功与入库状态分别显示。

算子制作规范见 [operator-authoring.md](operator-authoring.md)。新包使用第2版语义清单，上传检查包内自检资料；第1版继续接受并返回升级提示，不对历史数据库清单追加验证。`new_operator` 生成骨架，`check_operator` 通过既有运行环境验证实际小样例。提交可带语义 `fieldMappings` 和具名集合，失败400返回 `gaps`；任务查询的 `failure` 提供结构化错误，原 `error` 字符串保留。数据库迁移为 `compute.0007_operator_protocol`，运行器需同时提供 `deploy/compute/operator_sdk.py`。

只读目录服务为 `apps.compute.operator_catalog.operator_catalog(user, project, operation=None, data_type=None, keyword="", max_bytes=8192, limit=50)`；筛选当前授权范围内最新、已发布且允许智能体调用的版本。每项 UTF-8 紧凑 JSON 有字节硬上限，截断时返回 `truncated` 和 `summaryCounts`；按 `versionId` 可在原有授权边界读取完整清单。不在模型目录中展开自检资料或上传代码。

## 智能体接口（2026-09-21）

`/api/agent/` 接口使用 Session + CSRF，并要求 X-Project-Id 指定单个项目。bootstrap 返回当前用户能力；conversations 仅管理本人会话；runs 提交后返回 202，前端用 after 游标短轮询，终态停止。取消不重放任务，失联任务标记 interrupted。幂等键重复且参数相同返回原任务，参数不同返回 409。

同一账号的快速对话与科研智能体跨项目合计允许三个 `queued/running` 任务；同一会话保持串行。等待回答、审核或计算的任务释放模型名额，仍保留会话及已完成步骤。问题卡回答恢复须重新申请名额，满额返回409并保留卡片；计算完成后名额暂满时保持等待，自动续接。提交和恢复共用数据库事务队列锁，幂等重试不占新名额。全站队列及每日额度沿用429，授权拒绝使用401/403，状态不能混用。模型实际同时执行数量仍受worker与各模型并发配置约束；MH-workflow继续使用独立队列和账号活动工作流限制。

权限引导只在进入页面、切换项目或账号状态变化时重新读取。同一范围的暂时网络异常或不完整响应保留上次已确认权限；首次读取失败提供重试，不显示“未获准”。明确撤权立即生效，旧项目的慢响应不能覆盖新项目状态。运行轮询网络异常保留已有聊天并重试，账号登出或明确权限拒绝仍按后端响应处理。

普通聊天要求 core.use_local_model；数据智能体另需 core.use_data_agent、core.browse_data、core.query_data。游客永远拒绝。默认正式用户有聊天权限，科研用户和管理员有数据智能体权限。超管在 /api/agent/admin/ 管理总开关、用户/组范围、模型、配额、上下文/生成参数、附件和互联网检索开关，策略仅收窄权限。管理更新带 revision；端口和服务 ID 仅由部署 TOML 注册。启用算子后，服务端仍只允许计算中心已登记且通过权限、manifest 和项目隔离校验的操作。

数据、证据、历史及后续生成均重新授权；资源撤权后旧会话返回 403。统计默认最多读取 10000 条并明确标记全量或前缀样本；模型不能把截断数据视为总体。长任务由独立 agent_worker 执行，不占用 Waitress 请求线程。新表随业务 SQLite 备份，科研目录布局不变。

模型注册的 `context_window_tokens` 用于显示和上下文安全预算，默认 Qwen3.8-27B 为 32768 token。超级管理员可以在 `/api/agent/admin/` 修改 UTF-8 上下文字节预算、回答 token 上限、Temperature、Top P、工具/算子步骤上限、协议纠错次数、单次运行时限、附件大小/数量和互联网检索策略；worker 会按模型窗口为回答预留空间。运行提交可带 `thinkingMode=fast|deep`、`attachmentIds` 和 `internetEnabled`，服务端会重新核对模型能力和策略。深度模式只接受注册为支持思考的模型。模型真实返回的 `reasoning_content`、`reasoning`、`thinking` 或 `<think>` 片段只写入 `thinking` 事件，并持久化为思考摘要和耗时；前端生成时展开 bordered 面板，完成后收起并显示耗时，不混入最终回答。

普通运行的可选 `answerPreview` 最多24000个Unicode字符。普通 `chat` 允许预览模型真实返回的自然语言正文；`agent` 仅预览已经确认 `action=final` 的 `answer` 字符串增量解码结果，不展示工具参数或原始JSON。最终校验前以纯文本显示并标注状态，不解析Markdown、链接或引用。成功后使用完整 `answer`，重试和工具调用重置预览，失败、取消或断流保留已接收片段。内部 `answer_preview` 事件存当前小型快照，空串表示重置；客户端不将其显示为进度日志，也不拼接事件文本，而是使用轮询或会话恢复返回的 `run.answerPreview`。普通运行的首个非空真实思考片段立即持久化，后续思考按时间和字符批量保存；开始接收正文时立即保存剩余思考尾部，使短思考也能在运行中恢复和展示。

工作流详情的可选 `modelActivity` 在 `card`、`inspection` 和 `full` 中提供实际请求阶段、六态模型状态及真实接收字符计数。`thinkingText` 只保留模型实际返回的最近12000个思考字符，`truncated` 仅标记省略较早思考，`thinkingChars` 为累计数；`outputChars` 只报告真实正文字符数，不暴露原始JSON。前端通过现有轻量card轮询更新，展开思考不读取工作流完整计划或过程。算子计算、人工确认、暂停和终态优先于最近一次模型请求，停止后保留实际内容并停止动效；`complete`只代表单次模型分析完成。

`POST /api/agent/attachments/` 接收当前项目内的文档或图片，附件只能由上传者及有权管理员引用；服务端执行 MIME、大小和项目权限校验，并在提交时再次复核。支持的文档会提取文本，图片仅在实际探测到模型视觉能力时发送给多模态模型。互联网检索默认关闭，打开后仅通过受控 HTTP 检索器访问公开地址，结果必须带来源和时间，不能绕过数据权限。

科研工作流使用 `/api/agent/workflows/`，同样要求 Session、CSRF 和 `X-Project-Id`。提交返回 202，并保存目标、模型、资源 ID、策略快照和幂等键；独立 `workflow_worker` 负责节点执行。首期默认只生成数据发现和算法计划，`executeOperators` 必须同时满足请求开关、超级管理员 `operatorEnabled` 策略、已发布且标记为 `agent.enabled` 的算法版本以及计算中心可用，不能绕过计算中心直接运行代码。

`GET /api/agent/workflows/{workflowId}/` 返回当前状态、步骤、checkpoint 引用和结果 ID；`POST /api/agent/workflows/{workflowId}/cancel/` 原子结束工作流后续调度并返回轻量card，排队算子取消、运行算子进入cancelling，计算worker释放资源；只有本人同项目真实绑定算子可被影响。工作流 worker 重启不会重新提交处于 `waiting_compute` 的算子任务；每次恢复仍重新检查项目成员、账号和数据资源权限。当前工作流实现为 LangGraph 可选编排适配器，未安装 LangGraph 时使用同一节点契约的兼容运行路径。

每账号仅一个计算或排队中的工作流（`queued/running/waiting_compute`）。`waiting_approval/paused`为停放状态，可并存且不阻挡新建；取消、暂停及恢复仍适用于未结束的停放任务。迁移`agent.0022_parked_workflow_slots`仅调整唯一约束，不删除或改写历史数据；回退旧约束前必须先结束同账号多余的未结束任务。

`GET /api/agent/workflows/active/`返回`{item,parked}`：item为本人唯一计算任务或null，parked按更新时间倒序返回本人停放任务。摘要包含任务目标、场景、状态、项目、更新时间，以及可空的conversationId/conversationTitle；独立任务不关联对话。跨项目不返回资料和计划，详情与结束仍校验目标项目权限。入口提示区分别显示“正在计算或排队”和“已停放，不阻挡新任务”，均支持查看及确认结束。

新建、批准计划/处置、恢复计算使用相同账号事务锁申请计算名额。若本人另一任务正在计算，返回409标准ErrorResponse，detail给出任务名称、ID、项目和来源对话，提示通过活动任务区查看或结束后重试，不自动取消旧任务；原计划、选择和暂停点不变。拒绝处置及恢复至waiting_approval不申请名额，计划和处置批准仍须每次人工完成。

## 2026-09-22 智能体生成控制与算法

maxOutputTokens为每次调用的思考与正文合计上限；maxContextTokens限制输入。reasoningEffort通过Qwen模板传递low/medium/xhigh。worker开始时读取生成策略，新保存的参数作用于之后开始的运行，权限和取消仍实时核验。

完整请求通过模型服务/tokenize计数，以/v1/models返回的max_model_len作为真实窗口，并预留256 token余量。优先裁剪旧历史和旧工具对，再截短附件文字，保留当前问题。maxContextBytes是独立文本大小保护。AgentRun.generationParameters显示最近实际参数及累计生成量，旧记录为空对象。

科研工作流目前执行一次已登记算法的计划和计算；maxIterations保留兼容，在界面标为预留。算法列表按分类sortOrder、分类名、算法名、ID分页前排序。模板5为NDWI水体指数，模板6为矢量面积与周长，均需试运行核对后发布。


### v0.1.15 任务预算

模型对话和数据智能体支持 normal/materials/reasoning 三种方案。管理员通过 `/api/agent/admin/` 配置各方案默认生成量、思考强度和任务时限，并设置 standard/superadmin 两档总窗口、生成量、时限上限。平台管理员归 standard；超级管理员身份沿用既有 Django 用户和超级管理员组判定。

`/api/agent/bootstrap/` 的 budgets 给出当前用户可用方案、默认值和上限。提交运行可带 `budgetProfile` 和可选 `maxOutputTokens`；未提供生成量时采用方案默认值，并收窄至角色上限及实际模型窗口的一半；显式设置允许更大的生成量，但必须给输入及安全余量至少留下512 token。输入预算等于可用总窗口减生成预留和256 token余量。完整消息含系统、历史、附件和工具结果，使用服务端 tokenizer 计数。

预算在提交时持久化到 AgentRun；修改方案默认值不改变已有运行。运行期间降低角色额度、撤销权限或关闭预算会停止超过新授权范围的任务。新字段不接受客户端角色声明；幂等重试要求方案和显式生成量相同。

实际参数位于 generationParameters：contextWindowTokens 为用户本次可用窗口，serviceContextWindowTokens 为服务报告窗口；inputTokens 为最近请求计数，lastGeneratedTokens 为最近一次服务回报生成量，generatedTokens 为累计生成量，modelCalls 为收到用量回报的调用次数。思考和正文共同计入生成额度，预留量不等于消耗量。服务未提供 usage 时不伪造用量。

本次预算作用于对话和数据智能体。科研工作流使用持久化状态机生成和执行可确认计划，算法调用受现有策略、权限及计算配额控制。附件仍有独立格式、大小和数量限制；扩大文本提取量不会令图片、栅格或整个数据库自动变成模型输入。


### MHGDAL多文件结果（2026-09-24）

计算输出声明支持`kind: archive`、`.zip`文件。服务端校验单层文件名、重复项、链接、CRC和解压总大小；仅供下载与元数据预览。对压缩包调用结果入库接口返回400，用户解压后按支持的数据格式分别导入。公开资源匿名读取继续只返回当前公开项目中启用且非owner_only的数据。

### 本人功能与科研用户申请
登录后通过 `/api/auth/access/` 展示本人功能及智能体开放操作；升级差异按现有科研角色计算，单独展示。普通用户通过 `/api/auth/research-application/` 提交姓名、单位和理由；pending不可重复，rejected可重提。超级管理员在角色申请列表审核，申请人可读取本人状态及审核意见。个人资料权限目录只列当前有效项。
### 2026-09-29 知识库与编排接口

`GET/POST /api/knowledge/entries/`、`GET/PATCH /api/knowledge/entries/{entryId}/` 提供格式化知识检索与维护。读取需登录；范围为当前项目和公共已发布基础知识。维护要求超级管理员或 `knowledge.change_knowledgeentry`，且只能修改当前项目内容。发布需要来源，修改携带最后读取的 revision；冲突返回 409。检索支持 q/category/offset/limit（最多200）与 manage=true（维护者查看当前项目未发布条目）。

`POST /api/knowledge/check/` 以 facts 和可选 entryIds 核查显式事实，返回 conflict/pass/needs_context 及条目版本和来源。矿物共存核查要求明确 minerals、equilibrium 和体系 system；缺失条件返回 needs_context。来源权限与图谱页面使用同一知识服务。知识图谱由条目关系派生，当前检索方式为关键词/别名匹配。

`GET /api/agent/runs/{runId}/compute-tasks/` 返回本人运行关联计算的实时状态和自动入库跟踪；复用 ComputeTask 契约。`GET /api/agent/workflows/` 恢复当前项目本人最近30个工作流。预览可传 inputs（端口到资源ID）与 importResults；`POST /api/agent/workflows/{workflowId}/confirm/` 以 planHash 确认冻结计划，重新校验权限、输入、算法与预算后执行。plan、planHash、importResults、resultResourceIds 在工作流响应中始终返回。

跨模块分工：根任务负责知识服务、OpenAPI/生成类型及集成；编排子任务负责 agent/compute 与其前端；科普/知识界面子任务负责内容刷新与知识页面。详见 [知识库与编排说明](knowledge-orchestration-20260929.md)。

### 2026-10-04 文档检索、自动 Wiki 与质量报告

知识库增加 `GET/POST /api/knowledge/documents/`、`POST /api/knowledge/documents/{documentId}/retry/`、`POST /api/knowledge/documents/search/` 与 `GET /api/knowledge/wiki/`。上传使用 multipart：file/title/visibility/sourceUrl，最大20MiB；PDF按页、DOCX按段提取可检索文字。原件和SHA256保留，WeKnora负责向量/关键词混合检索、资料索引及自动Wiki。扫描PDF须先提供可提取文字。重试处理限有知识维护权限者及当前项目。

每个项目的共享资料和各用户的owner_only资料使用独立知识空间；服务端核实当前项目和成员关系，检索只传入授权文档。公共资料来自公开项目；私有空间只对本人开放。Wiki合成在空间内进行，每页引用再映射到本地文档，未通过可见性校验的内容不返回。前端仅收到平台资料ID，不接触WeKnora凭据。配置见 `config/knowledge.example.toml`，模型与索引文件独立于源码和业务数据库，备份时一并保留。

Wiki为自动整理内容，保留来源、修订号及主题关联；既有格式化知识及可执行条件规则维持独立审核。`KnowledgeDocumentSearch.score` 表示该次匹配得分，不是知识正确率。引擎不可用时返回明确状态，结构化知识仍可使用。

智能体继续使用 `search_knowledge`：结果的items为结构化条目、documents为真实检索原文、documentSearch说明引擎可用状态。每项citation对应本轮实际证据序号，documentId/entryId仅作为平台标识。每段最多1400字，总返回不超过24KB；截断会标记。历史资料证据按可见性及文档SHA重新检查。纯知识问题直接检索知识，涉及数据才发现数据资源。回答结束时平台追加当时计算及入库状态，使用确定性查询，不增加一次模型调用；后续状态由任务卡继续刷新。

资料检索仅将原文 `text/parent_text` 分块作为证据，生成摘要、实体及 Wiki 不冒充原文；目录点线和出版联系信息降权。智能体可用 `read_knowledge_document(documentId, offset, limit)` 分页读知识资料原文，每次最多8000字，返回真实引用和续读位置。此工具使用知识资料编号，与数据目录的 `read_document(resourceId)` 分开；读取时重新核对资料权限、SHA及文档读取开关。`list_compute_algorithms` 可按目标查询并返回完整算法清单；总结果超过48KB时要求缩小检索范围。

用户明确请求字段清单而正文遗漏时，平台依据本轮数据概况证据补齐真实字段和引用号，不增加模型调用。原文检索成功与模型转述准确性分别验收；当前真实模型测试仍观察到自行补充作者首字母、矿物译名的错误，来源面板提供原文复核依据。

计算清单增加可选 `qualityReport: {file: "quality.json"}`；报告最大64KiB，字段为version=1、status=passed|needs_review、summary、metrics与knowledgeFacts。worker验证报告并将qualityCheck/knowledgeFacts写入输出元数据。声明的报告缺失、格式无效或需要复核时，直接智能体、后续计算、工作流和导入worker均阻止自动入库，原件与审计成果仍可下载。人工显式入库沿用权限控制。模板7提供面几何修复，先真实试运行再发布；算子接收已登记数据，保留原输入，输出逐要素修复日志、汇总及审核包。

入库worker仅对SQLite的BUSY/LOCKED结果码（含BUSY_SNAPSHOT）按0.2/0.5/1秒退避重试，最多额外3次；每次刷新账号、权限及自动入库意图，并按原storage_key复用资源和图层。最后登记事务先取得写锁，再读取当前权限，避免读快照升级写锁与心跳竞争。普通格式/权限/IO错误仍直接失败；持续繁忙时保留原计算成果，用户可重试入库，无需重算。未新增HTTP字段或状态。

## 聊天计算闭环（2026-10-09）

AgentRun.computeIntent 保存算法版本、输入、已确认参数和修订摘要。GET/POST `/api/agent/runs/{runId}/compute-intent/` 仅允许本用户原项目操作。POST action 为 update/submit/cancel，必须带 planRevision；资源或版本变更、后续消息替代计划返回409。band参数须由用户文字或参数卡确认。提交幂等，真实任务与会话绑定，默认完成后由用户选择入库。查询和入库仅使用本会话关联任务，不猜测最近相似任务。

GET `/api/compute/outputs/{outputId}/map-preview/` 返回后端PNG地址和WGS84四角，image子路径返回PNG。两者必须带projectTagId，每次检查用户、项目、任务、输入与文件身份，临时过期则404。前端仅放置临时图层，不入库、不保存工程。

## 普通智能体原任务交互与结果续读（2026-10-16）

模型可用 `ask_user` 提出通用问题卡，包含标题、原因、后续安排和单选、多选或文字问题。默认值只预填。普通模型对话同样可澄清，但不获得平台资源、知识或计算权限。数据智能体沿用原工具与选择范围，地图编辑仍须通过既有逐项批准机制。

`AgentRun` 返回 `interaction` 和 `interactionHistory`；`waiting_input`、`waiting_review`、`waiting_compute` 分别表示等待回答、等待审核和等待真实计算。这些状态不会被当作完成，也不占用模型执行槽。服务端保存原消息、实际工具返回、已有方案及回答，刷新和切会话从原运行恢复。

`POST /api/agent/runs/{runId}/interaction/` 使用 Session、CSRF、本人及原单项目授权，请求包含 `action=answer|cancel`、`questionId`、`revision`、`submissionKey`，可附 `answers` 和 `text`。原任务当前状态为 `queued` 时返回202，其余成功情况返回200；正文均为原任务及问题历史。取消或拒绝返回已停止状态，幂等重试返回请求处理时的真实任务状态。单选值为字符串，多选为字符串数组；输入问题允许用补充文字回答，由模型理解。审核必须显式选择 `approval=approve|reject`，文字不能代替批准。相同提交键和相同内容幂等返回当前状态；旧问题、变更内容复用提交键或并发状态冲突返回409。模型离线或worker不可用返回503，卡片保留供恢复。未授权读取返回401/403/404，沿用原资源隐私边界。

回答后原运行重新排队，模型结合此前证据和新条件继续；再次缺信息时可再提问。同会话存在等待任务时不能另建一轮绕过。取消或拒绝会明确停止后续操作；已提交算子需从计算任务卡单独停止。通用问题卡待回答时优先展示，旧算法参数卡不能抢先执行非参数审核。

算法成功后 `waiting_compute` 读取真实终态，重新交给原模型解释。内部只读工具 `read_compute_output` 对实际输出重新鉴权并核对SHA256；CSV可分页读取，栅格通过统一GDAL接口返回注明“近似”的统计，其他格式返回元数据及已有预览入口。计算成功与科学解释分别判断，近似统计不能代替生态因果证据。地图、下载、预览及入库继续使用原输出入口。

`AgentEvidence.resourceId` 对知识、计算输出等非目录证据为 null；真实对象编号保存在对应工具结果中，不将 outputId 或知识编号当作数据资源编号。

## 历史计算结果确认清理（2026-10-16）

智能体删除会话时默认保留任务数据。删除弹窗通过 `GET /api/agent/conversations/{conversationId}/deletion-preview/` 显示可清理成果、输出文件和估算容量；用户勾选后，`DELETE` 请求携带 `deleteGeneratedData=true` 和短期 `confirmationToken`。服务端从真实运行关联确定范围，不接收任意资源编号或文件路径。会话存在活动或等待任务时拒绝删除；原始输入、其他会话或计算的引用、已保存工程和成果展示继续保护。已入库成果仍要求现有数据删除权限。删除会话后逐项复核数据及文件，返回实际删除、保留及失败计数；计算与科研任务的历史及删除凭据保留，不能将清理失败报告为成功删除。

`POST /api/catalog/resources/delete-preview/` 接收当前项目的 `resourceIds`，返回逐项 `deletable|confirmation_required|blocked|not_found`、影响说明、历史引用数和 `confirmationToken`。沿用目录删除权限，跨项目和不可见资源统一隐藏名称。10分钟令牌绑定用户、项目、资源和当时引用状态；依赖变化或令牌过期需重新预览。

原 `POST /api/catalog/resources/delete/` 额外接收 `historyConfirmationToken`。仅计算结果允许确认后解除已结束计算和科研工作流历史引用；运行、等待回答/审核/计算、入库中，以及成果和已保存工程等有效引用继续保护。预览时被阻止或不可见的项目不因等待期间状态变化而被顺带删除。普通上传原始数据沿用原保护。

确认后保留具名删除凭据、来源、校验和与旧关联记录；历史输入置空，不能据此重试计算。已删除的入库输出使用 `importStatus=deleted`，不再提供失效地图/目录入口或重复入库。工作流移除可执行资源引用，在 `plan.deletedResources` 保留凭据。详见 [计算结果清理说明](computation-result-cleanup-20261016.md)。

## 知识领域与智能体工具选择（2026-10-10）

独立 `domain` 将结构化条目与文档分为 remote_sensing（遥感基础）、pipelines（油气管道相关）、geology（遥感地质填图逻辑推理）、arid_ecology（干旱区生态安全治理）。原 `category` 细分类保持。历史资料迁移只补领域，不改原文、文件、来源或版本。条目、文档、Wiki列表支持可选 `domain` 查询；文档检索支持 `domains` 数组。上传资料可带 domain；`PATCH /api/knowledge/documents/{documentId}/` 以 `{domain}` 调整资料分区，复核当前项目知识维护权限及本人隐私边界。新领域上传使用独立上游Wiki空间，旧空间中的页面只在全部引用通过当前领域与权限校验时返回。

运行提交及返回新增 `knowledgeSelection:{mode,domains}`、`algorithmSelectionMode`、`algorithmVersionIds`、`dataSelectionMode`，返回也包含 `resourceIds` 与 `resolvedKnowledgeDomains`。知识支持 auto/manual/all/none；manual须选择1至4个领域，其他模式domains为空。auto实际按本轮主题和所选算法限定检索领域；NDVI/NDMI/EVI/SAVI覆盖遥感基础与干旱生态，管道场景可同时匹配管道领域。无明确主题时使用可见领域。none关闭知识检索、原文读取与规则核查工具，并排除含历史知识证据的上下文。分区选择不扩展项目、发布状态或owner_only权限。

算法与数据支持 auto/manual。算法manual须选择1至3个实际已发布安全版本，数据manual须选择1至3项resourceIds；auto对应列表为空。旧客户端非空resourceIds兼容为手选。手选范围由服务端同时限定工具返回、输入读取、执行和计算卡候选。手选一个算法后，用户用“处理/运行/计算”即可进入该算法参数卡；多选且未明确算法时提示选择，不猜测执行。知识none模式仍可按计算清单完成计算，既有质量报告和入库验证继续生效。

偏好保存于每轮AgentRun；会话详情的runs及运行轮询可恢复，幂等比较包含所有偏好。bootstrap新增knowledgeDomains（id/label/description/count）与algorithmOptions（versionId/algorithmId/name/version/description）。普通模型聊天继续无平台工具，应在智能体模式呈现选择控件。

科研会话的auto模式还结合已绑定任务的实际知识依据：同用户、同项目、同会话的流程重新授权后，将自动使用领域保存为本轮有效范围，补证据和短进度询问持续关联原流程。manual、none及数据和算法手选范围继续逐轮核验；一般聊天保持原有主题筛选。

## 计算结果目录与统一参数表单（2026-10-10）

`GET /api/data-schema/summary/` 返回地理数据、非地理数据和计算结果三个根节点，目录版本为 `2026.10`。`compute_results` 节点的 `selectable=false`、`spatialClass=null`：普通上传不能选择该类别，计算结果自身的空间属性和数据类型保持。`GET /api/catalog/resources/?categoryCode=compute_results` 筛选当前项目可访问的已入库计算结果，空间结果继续可在地理工作台查看；未入库成果仍在原任务中。

内部 `DataResource.is_compute_result` 标记由计算入库维护，不作为客户端可写字段。栅格、矢量、表格、图片和报告入库均归入计算结果；历史回填只依据 `ComputeImport.resource` 的真实关联并核对任务与资源项目一致，不按名称或来源文字推断。迁移仅新增分类、结果标记并更新匹配资源的分类，保留原始文件、资源状态、时间戳、隐私与项目权限。计算输出 `resourceLocation` 返回项目下的“数据资源 / 计算结果 / 资源名称”。

计算中心和智能体参数卡共用 `ComputeAlgorithmFields`，按已发布算法清单展示输入数据、算法参数和结果概览。两处采用相同的波段名称、帮助说明、默认参考值和范围提示；更换输入后清空关联波段或字段。智能体仍要求用户明确确认波段，展示默认参考值不等于授权使用默认波段。

## 自然语言科研案例与在线澄清（2026-10-11）

`GET /api/agent/research-demos/` 返回本人有权进入的案例项目和就绪状态，目录查询无需当前项目头，不扩大项目访问权。成果展示入口先选择该授权项目，再创建独立智能体会话，以自然语言和可选 `demoScenario` 提交任务。模拟资料、参数预设和保存目标写在可见提示中；用户变更由模型重新解析，既有科研工作流参数页继续保留。

`AgentRun.researchIntent` 保存原运行、修订、目标、输入角色和真实工作流关联。尚未创建 `workflowId` 为 null；普通聊天字段缺省或 null。澄清问题可选 choice/text/number/resource；前端以可读标签展示，按问题键提交字符串答案。`POST /api/agent/runs/{runId}/research-intent/` 带 `action` 与 `revision`，answer 可附 `answers` 和自由文本 `answer`，返回202后续模型解析运行；confirm 和 cancel 返回200原运行最新状态。重复相同修订和答案复用已有解析及计算，不从聊天文字猜测任务。

接口要求 Session、CSRF、原用户和原单项目 `X-Project-Id`；引用每次重新授权，修订或输入变化返回409。确认用于用户明确批准当前真实审核结果，几何质量审核继续暂停至确认。聊天通过已有工作流详情展示实际判断、计算、入库与地图；刷新只恢复关联，不再次提交启动指令。

## 真实底图地质时代纠偏与成果关联（2026-10-12）

科研场景新增 `geology_age_correction`，输入角色仍为 `initial_map`、`surveys`、`rules`；其中 surveys 为空间背景与资料说明，实际编辑依据为有地区及地层适用条件的辞书规则。流程调用已发布的地层时代检查、受约束编辑和复查算法。入口 `sampleNature=real_map_with_demonstration_errors` 明示真实图件副本和少量演示录入错误。原生态及地质模拟案例保持独立，模型只读取初图、资料和知识；人工精修、正确参考及设错清单用于独立验收。

成果创建 multipart payload 可带 `resourceIds`；成果详情的 publish 请求也可更新该数组。关联限当前项目可读数据资源，最多30个且不重复；创建省略为无关联，publish省略保留原关联、空数组清除关联，其他动作不接受关联更新。响应 `relatedResources` 为 `{id,name,dataType}` 列表，读取时重新过滤项目、资源状态和 owner_only 权限。成果详情据此打开地理工作台或数据资源，成果文件本身的预览、下载与发布权限保持原规则。

## 科研工作流成果文件与暂停（2026-10-12）

原生态、地质模拟案例采用预设阶段图；模型在每阶段依据真实输入、知识引用、统计与计算结果判断，并在允许的操作内选择执行或请求复核。前端已完成步骤默认折叠，计算历史与最终文件分开呈现。

新增 POST `/api/agent/workflows/{workflowId}/pause/`、`resume/`，空请求体。本人/原项目与输入权限保持。paused 和 pauseRequested 为持久状态；已有计算允许完成，暂停停止后续调度，继续复用原taskId。waiting_approval恢复后仍需原确认，结束任务返回409。科研意图仍映射为running，前端使用所关联真实workflow.status展示已暂停。

新增 POST `.../report/` 生成成功工作流的持久Markdown报告，幂等且不调用模型或计算；GET `.../report/preview/` 返回UTF8文本；GET `.../report/download/` 需数据导出权限，返回真实attachment；POST `.../report/import/` 需数据新增权限，幂等登记document/MD、is_compute_result。所有接口检查本人、当前单项目、所有输入及关联任务/结果可见性，文件和伴随清单在TOML指定研究目录保存并核对SHA256。原始模型请求和内部思考不进入报告。缺报告404，未完成或校验异常409。前端预览受控Markdown，禁用原始HTML。

报告汇总多个真实任务，不伪造ComputeOutput或挂到单一计算任务。已有CSV输出继续真实预览、下载和登记为表格；地图动作沿用既有栅格/矢量链路。本轮规范Markdown与CSV输出，未新增算法清单的DOCX/XLSX格式。

## 目录文件管理与审核反馈（2026-10-14）

POST `/api/catalog/resources/delete/` 使用 Session/CSRF 与唯一 `X-Project-Id`，需要 `catalog.delete_dataresource`，前端按钮沿用 `canDeleteDataResources`。请求为 `{resourceIds:[...],confirmed:true}`，最多100项、正整数、去重后按原顺序处理。响应 `items` 包含 `resourceId/name/status/detail`，并返回 `deletedIds/deletedCount/failedCount`；200可以部分成功。引用中的资源返回 blocked，存储或数据库失败返回 failed；不存在、跨项目或 owner_only 不可见统一 not_found 且名称为 null。成功才清除选中项并刷新目录。无登录401、无功能权限403、参数或项目上下文错误400。

删除清理真实资源登记、目录成员、关联地图图层、矢量/栅格数据集、独占的受控导入文件与存储层，保留统一数据库容器及其他表。受控路径由TOML及当前项目决定，不接受客户端路径。现有计算输入/入库结果、成果、已保存工程和科研工作流引用阻止删除；引用原因只返回类型，不泄露其他用户对象名称。共享检查读取所有项目登记，保守保留共享存储和外部原始材料。后台已有单项删除仍要求匹配资源名，并委托同一受保护删除服务。

渲染和导出任务提交前，将精简的资源/图层/栅格数据集标识保存到 `RasterProcessingJob.result.inputRefs`，不保存导出的完整几何。任务排队或运行时，相关资源不可删除；ready/failed 后解除这项临时保护，其他永久引用继续生效。初始引用持久化失败时停止任务提交并反馈数据库错误。文件先隔离，SQLite/GPKG 存储表与业务元数据参加同一个数据库事务，提交成功后清理隔离文件；回滚恢复原文件。逐项反馈区分共用存储保留、隔离文件清理失败和原文件恢复失败。

科研工作流 confirm 请求使用 `AgentWorkflowConfirmation`：必填 `planHash`；可选 `decision=approve|reject` 默认approve，`feedback` 最多4000字。approve延续原确认；reject仅在waiting_approval停止后续，保留计算及候选输出。审核意见保存到步骤和检查点，用于判断依据；不作为算法参数或编辑指令。原本人、项目、资源授权与计划哈希检查保持，暂停/状态冲突/旧计划409，参数无效400。

### 地质成果检查与批准范围（2026-10-14）

`geology_map_review`绑定`initial_map`（待检查地质图）、`coverage`（明确制图范围与排除条件）、`rules`（结构化专家规则）。初始确认仅授权检索和检查；模型以实际资料形成`decision.knowledgeQuery`，工作流调用项目范围内知识检索并保存实际条目与修订。该字段仅知识查询阶段提供。

编辑前必须进入`review_modifications`，返回可选`AgentWorkflow.modificationReview`。建议包含实际图斑、当前与建议状态、理由、知识、规则、平方米面积和WGS84范围预览。批准请求在原`planHash`、`decision`、`feedback`之外提供`selectedSuggestionIds`，只允许当前方案中至少一项；后端保存确切批准范围，生成该子集的修改表。拒绝时停止后续编辑。修改建议、原输入、知识或算法版本变化需重新确认；客户端不能传入修改坐标或目标属性替换批准记录。

计算在既有隔离运行器执行，真实输出和新输入继续绑定任务、校验和与资源修订；模型读取修正和复核统计形成最终说明。报告和地图沿用本人、单项目、资源与输出访问授权。建议JSON只支持预览，不替代真实差异图层。

## 海德乌拉多要素推理演示（2026-10-23）

新增 `geology_multi_element_reasoning`，统一使用原工作流创建、读取、确认及报告端点。`parameters.segment` 为 `all`、`lithology`、`structure`、`alteration`，分别对应综合及三个简短入口。资料绑定使用 `lithology`、`faults`、`coverage`、`rules` 和五类矿物栅格 `hematite`、`chlorite`、`hydromica`、`calcite`、`dolomite`。分段须保存实际使用的上游资源版本。

`plan.trialRuleBindings`保存服务端核验的知识ID、修订、规则编号、版本及实际参数。条目仍为草稿，仅显式绑定的当前项目/场景可读取，普通知识检索继续按原发布权限过滤。建议以 `kind=multi_element` 扩展原批准协议，附 `element/action/observations/ruleConditions/exceptions/ruleRefs/lengthM/status`。确认仍只传当前 `planHash` 与 `selectedSuggestionIds`，不接受客户端新坐标、目标类别或动作；方案改变须重新批准。综合场景允许 `selectedSuggestionIds: []`，表示不修改并继续真实复核；传统地质修正场景继续要求至少一项。

`plan.multiElementMap`仅引用本轮真实任务的输入和输出：before/after岩性与构造，changes、checks、蚀变状态、交汇点及前后远景区。WGS84用于显示，EPSG:32646用于米制计算。交汇点由inferred区分几何相交与推测交汇；A/B为本场景的证据组合等级，显示为优先核查远景区。交付包参考图片和独立评价材料不进入运行成果。

地图默认读取基础双图、构造、交汇与远景区；密集检查记录和矿物状态按勾选读取，继续验证返回完整性。改前矿物读取检查阶段真实输出，改后矿物读取获批处理输出。可选图层读取失败单独提示并允许重试，基础双图保留；切换图层保持当前视角。双图首次按真实研究区边界留白缩放，仅在主地图完成初始化后保存视角，避免React StrictMode首次清理将默认视角误作已恢复视角；综合场景详细岩性图例默认折叠。

### 逻辑推理系统数据引用与干净成果（v0.1.58）

`geology_generic` 与 `geology_multi_element_reasoning` 的疑点建议和批准对象不设30项上限。完整检查清单按要素、规则、建议动作、目标代号、状态及快照分组，模型接收数量、实测范围、代表样本、条件和例外，输出 `{group_id,disposition,excluded_issue_ids,reason}`。`disposition=suggested` 采用整组实测建议，`review` 保留整组待裁定；review/exception 组不得整组执行。后端展开后逐对象校验规则、动作、目标代号、快照和知识引用，同对象多组按原检查清单顺序采用首条已选择建议。少量对象仍可逐项建议。返回的 `modificationReview.suggestions[].groupId` 对应稳定分组；审批卡片支持整组选择、展开对象、单独取消，提交仍为原有 `selectedSuggestionIds`。修改记录、复查、报告及远景区读取实际逐对象获批操作。模型后续读取完整分组批准数量及代表ID，不以样本数代替总量。公开工作流 plan 不包含内部全量检查行、重复建议和模型请求，但保留 approvedEdits 与完整 changes 行，供实际修改范围逐对象核验；完整审批对象在 modificationReview 中返回。综合推理工作流详情支持gzip，其他场景响应保持原行为。

`POST /api/catalog/resources/{id}/query/` 可显式传 `displayGeometry=true`：在WGS84统一1e-5度网格上量化，全体图斑边界共同节点化后按同一网格处理并重建各图斑，保证不同分段的共享边界仍一致；不做Douglas–Peucker或自适应形状简化，只清理连续重复点和零面积退化环。塌缩对象保留要素记录并返回空几何，不回退到旧精度。gzip目标为280 KiB，超过目标仅返回警告，不提高量化网格、不删减形状顶点；共同节点化可能补入共享顶点。缓存算法版本为2，旧简化缓存自动失效。资源属性、对象数、存储几何、编辑及计算输入不变。未传或false返回原精度；非布尔值返回400标准错误。显示几何不用于精确量测、编辑或精确导出。无过滤显示结果按资源修订持久缓存，显示查询最多两路并发，原查询单路限流与gzip保持。综合推理算子成果 mapUrl 带 displayGeometry=1，工作台只对链接指定资源启用显示几何。对比页并行读取两张岩性图及其元信息，主图就绪即可操作，再独立补载首个实际修改页并定位；补载期间显示“正在加载修改记录…”，完整读取后才判定空态。构造、蚀变、交汇及调查建议默认不请求，勾选辅助图层时加载；浏览构造或蚀变修改时只按需补载对应要素，核对修改前后属性。相同资源及辅助要素请求复用，失败请求允许重试；辅助图层失败不清空主图。综合推理工作流公开计划使用完整分组摘要，避免重复传输内部全量清单。对比时隐藏两侧面板与空间查询底栏，退出恢复原状态。修正后使用岩性、final_faults、final_alterations，获批剔除对象不再出现；修改记录和实际修改范围默认关闭，可勾选。

对比讲解按“要素+规则+动作”选择分组，显示数量与说明，支持跳到组内第N处及组内上一处/下一处。首次进入及切换修改时双图自动定位到当前对象范围。临时轮廓独立于修改范围开关，保留底图单元配色且不添加面填充；修正后定位到结果对象或融合宿主，剔除对象以修改前范围提示删除位置。切换讲解只更新当前对象及修改范围源，不重建Mapbox实例，也不重复发送整张岩性图。对比标题栏位于工作台全局导航下方，讲解区可滚动，地图区域填满剩余高度。

`GET /api/agent/workflow-uploads/references/?q=&page=1&pageSize=20&directoryId=` 仅在逻辑推理项目使用，要求明确 `X-Project-Id`，按 `resource_access_filter`、当前项目、活动状态及策略允许的数据类型搜索目录矢量/栅格/表格。排除任务上传和工作副本，按更新时间、登记时间、ID倒序；名称及说明支持搜索。返回 `{items,total,page,pageSize,directories}`，每项含类型、`directoryId/directoryName`、`createdAt/updatedAt`。`page`从1开始，`pageSize`默认20、上限50；参数非法返回400，不静默截断。目录利用现有 `inventory_group`（存量数据组别），0表示未分组，目录选项只包含当前有权访问资源所在的目录。需与上传一致的智能体、MH-workflow、算子及数据登记权限；401/403/404沿用平台规范。

### 逻辑推理配置与输入区

审批展示按“要素+规则+动作”合并可执行建议。默认只渲染组标题、数量、说明及整组勾选；展开组后每次渲染50个对象，可继续显示更多，收起时移除对象行。组内支持按对象编号搜索，搜索及显示数量不改变批准集合；整组批准选择全部合格成员，而非当前显示的对象，也可搜索后单独取消。提交仍为完整selectedSuggestionIds，后端继续按目标代号及快照校验。可执行组置前；待裁定、例外按“要素+规则”汇总于默认折叠的“待裁定与例外（共N组/M个对象）”，不纳入自动批准。剔除统一表示“剔除（从修正后成果删除）”，降权保留对象，重分类与改代号明确目标单元。修正记录的action、target_code/new_code及actual_changed分别表示获批动作、目标代号和实际变化；剔除不删除原始资料。活动任务提示使用当前账号可见的项目名称和对话标题，不展示数字ID；查看及取消仍按任务所属项目鉴权。

“逻辑推理”打开紧凑资料面板；“选择系统数据”和“上传文件/ZIP”并列，列表显示来源、类型、角色。收起保留资料，输入区显示已选数量；“清空”仅解除本批引用或移除临时上传，不删除系统原数据。要求文案可直接编辑。上次失败状态独立展示、可关闭并定位任务，不拼接到入口按钮。

`GET /api/agent/logic-configuration/`读取本人当前逻辑推理项目最近已确认配置。`POST`接受 `{batchId}`，把仍有效的系统数据引用恢复至新批次。两者返回 `{configuration,unavailableResourceIds,items}`；GET的items为空，无配置时configuration为null。配置包含resourceIds、roles、fieldMapping、prompt和reasoningEffort。权限、Session/CSRF和项目头与上传一致；不能指定他人用户ID。失效、变化或无权访问的资源只返回ID，不暴露名称；界面要求重新选择。400为非法批次或非逻辑项目，401/403/404沿用平台约定，已绑定或发送批次恢复返回409。

`LogicConfiguration`按用户与项目唯一持久化，在字段确认后仅保存系统数据引用及其角色、字段、要求和强度；混合批次中的临时资料及其角色、字段不保存。没有系统数据的批次不覆盖可复用配置；若地质图为临时上传，下次要求重新选择地质图。发送时显式携带 `reuseConfirmedConfiguration=true`；服务端再次核对当前资源权限、完整系统资源集合、更新时间及真实画像，完全一致且包含系统地质图才沿用角色和字段。资料变化或新增上传会回到角色及字段核对，不自动执行。`plan.reusedConfiguration=true`显示“沿用上次已确认的角色和字段”。初始执行在本次对话明确授权：字段确认时同时授权启动，或单独确认计划；处置批准仍在本次对话完成。尚未授权执行的沿用计划可一键“修改角色和字段”，通过既有research-intent的answer明确发送同文案，停止未执行计划并重新核对，保留原任务历史。

`POST /api/agent/workflow-uploads/references/` 接受 `{batchId,resourceIds}`，原子加入1至12份不重复的目录资源；与上传项合计最多12份，返回 `{items: AgentWorkflowUpload[]}`。同批次重试返回已有条目；无权、跨项目、失效或不存在资源统一404，不部分加入；已发送/绑定批次409。资料条目增加 `source=upload|catalog`，旧客户端未返回时按upload理解。迁移 `agent.0020_workflow_catalog_references` 将resource改为ForeignKey；多个任务/批次可引用同一目录资源。`DELETE /api/agent/workflow-uploads/{uploadId}/` 对catalog只删除引用，不停用、删除或更改目录资源。现有上传删除行为不变。

资料画像使用平台已有读取器；栅格读取真实计算源数据而非显示COG，须有CRS且为单波段；显示预处理文件可能有额外alpha波段，不能据此拒绝合法源数据。原始数据缺失则拒绝，不引入兼容分支。后续发送、字段确认、工作副本和计算继续检查资源授权，目录来源与TASK_RESOURCE_SOURCES隔离。

`geology_generic`与`geology_multi_element_reasoning`使用算子1.0.5：岩性重分类及相邻同单元代号修正并入最长共享边界宿主，宿主属性与编号保留，原编号进入独立修正记录。最终岩性不带处理字段；`final_faults`删除获批剔除线，`final_alterations`只含有效图斑。`faults/alterations`保留旧计算契约及降权信息，作为隐藏工作资料供后续算子使用，不作为最终展示。远景区只保留编号、A/B等级和面积，依据在evidence表；修正记录以修改前几何保存实际动作、代号前后、宿主、规则及批准理由，统一橙色。全剔除时不生成假要素，也不回退到原数据。具体字段和成果键见 `docs/agent-generic-workflow-20261103.md`。

### 按项目组织可用算法（2026-10-23）

计算目录与普通科研智能体共用服务端项目筛选。逻辑推理项目保留地质及逻辑推理相关共享工具；干旱区生态项目保留植被、水体指数、生态风险及通用矢量统计修复工具。各项目自行登记的工具保留，公开项目目录不变。执行时使用同一筛选，已存在的历史任务继续可读，不因目录归类改变丢失记录。

### 完整地质对比与独立评价（2026-10-25）

`AgentMultiElementMap.beforeAlterations`可选引用本次检查采用的矿物面，`beforeIntersections`可选引用与修改后相同参数重建的修改前交汇点；历史任务未保存时省略。已有`alterations`和`intersections`继续表示修改后的真实成果。普通工作台按任务组织改前、改后和修改范围，图层名称保持数据目录原名，界面角色单独标识。代号、类别、构造参与状态或矿物权重变化也使用真实变化表定位。

`GET /api/agent/workflows/{workflowId}/validation/`返回`AgentWorkflowValidation`：`available/scope/summary`说明评价是否存在及模拟范围；`sections`按稳定`key`、中文`title`、统计口径`summary`、`columns[{key,label}]`及标量`rows`展示真实分规则、分关系、岩性对照和置信度标定。尚无评价返回200、`available=false`和空分项/文件，不运行评价算法或创建文件。

该接口沿用工作流的当前单项目、本人或管理查看授权。独立参考、准备记录和评价结果由专门只读接口提供，保持在`plan`、模型上下文、知识检索与正常算法输入之外；页面默认折叠，仅在展开时请求。

`files`包含受控`key`、真实文件名、媒体类型、字节数、SHA256、预览和下载地址及`canDownload`。`GET validation/files/{fileKey}/preview/`只预览Markdown并复用`AgentWorkflowReportPreview`，最多200000字符；其余文件`previewUrl=null`。`GET validation/files/{fileKey}/download/`下载完整原始字节，额外要求数据导出权限，返回attachment、nosniff和no-store。每次读取重验清单来源、大小和SHA256；文件键仅接受`[a-z0-9][a-z0-9_-]{0,63}`，不接受路径。未知文件404，内容变化409，其他错误使用统一`ErrorResponse`。

## 工程、专题及单计算输出邀请分享（2026-11-03）

使用Session/CSRF。POST `/api/sharing/check/`输入`{kind,objectId,username}`，用户名须完整准确且区分大小写，不提供用户列表。`kind`为`workspace/composition/compute_output`，`objectId`为整数；预检返回`eligible/detail`，可分享时另含`target/recipient`。POST `/api/sharing/invitations/`在同字段增加1至80字符`idempotencyKey`；每次重新核对，201表示已发出待接受邀请，200表示复用已有pending/accepted。相同键不同请求409。

创建仅原对象owner或已有管理该对象权限的管理员；工程仅创建者和超级管理员可发起。目标须已拥有功能和所属项目访问权、所有底层数据及计算输入读取权；owner_only不因分享改变。工程默认私有，工程、专题草稿和单计算输出只有接受后才授该对象只读；待接受或拒绝不授权，接受后不可修改、删除或转分享工程。单输出不授整任务、参数、输入快照、日志和其他输出；已入库资源仍按目录原权限管理。

GET `/api/sharing/invitations/?box=received|sent&limit=30&offset=0`返回本人跨仍有权项目的`items/total/unreadCount/limit/offset`。通知持久保存，`unread`区分收件通知和分享者收到的决定通知；POST `.../{id}/read/`分别标记本人一侧已读。列表不授任何对象访问。

分享通知按收件、发件及页码分别显示加载状态。接受、拒绝、打开和标为已读显示各自的进行中状态。接受工程或专题邀请后自动刷新工作台目录。同一工程邀请可重复打开，每次都按当前项目权限读取工程并恢复保存的图层。打开已失效的邀请时，通知和工作台目录按最新授权更新。

POST `.../{id}/respond/`输入`{decision:accept|reject,idempotencyKey}`，仅收件人处理pending。接受前重新核对双方功能、项目、对象和依赖；失效返回持久`unavailable`及原因，分享者可见结果。首次决定原子保存；重复同决定复用，不同决定409。拒绝不改变对象或授权。刷新恢复原邀请及决定。

GET `.../{id}/open/`仅接受后的参与人调用，再次实时核权，返回安全站内`target.openUrl`及可选单份`output:ComputeOutput`。计算统一从`/compute?sharedInvitation=id`打开独立单输出；地图/预览/下载沿用实际output接口及已接受授权，下载额外要求数据导出，入库额外要求数据新增，不授整任务。工程和专题打开保留原有页面；依赖权限变化后分享不继续生效。

邀请状态为`pending/accepted/rejected/unavailable`，`detail`说明当前反馈，`canRespond`仅表示本人待回应；真正接受仍以实时权限检查为准。跨项目对象、无管理权或第三方邀请统一不可访问，不泄露私有依赖名称。所有文件路径由后端对象生成，客户端不能传入打开URL或存储路径。

### 综合推理的用户裁定候选与稳定卡片

综合推理算子1.0.8的检查表包含`candidate_action`与`candidate_target_code`。岩性待裁定或例外的候选为共享边界最长相邻单元的重分类；构造、蚀变为剔除。`status`和原因保留原规则判断，候选不是新发现的确定性错误。

工作流详情`modificationReview.suggestions`对这些对象返回`candidateAction`及`candidateTargetCode`。候选从本次冻结检查快照补齐，不依赖模型是否列出；模型不得把待裁定或例外改为可执行建议。审批卡片“待裁定与例外”区默认保留，可按组或按对象选择“按候选处置/保留”；“选择全部可执行建议”和普通建议的“整组批准”不改变这些选择。审批仍只提交当前`planHash`和`selectedSuggestionIds`，不能另传目标代号或动作；相同对象不能同时选择多个处置。

确认和执行分别重验本人、项目、资源权限、检查结果、输入和知识版本、候选动作及目标。用户明确选择的候选在获批表和实际修改记录的`reason`前标记“用户裁定（规则为待裁定/例外）”。批准岩性重分类后沿现有宿主赋值和同单元融合流程执行，未经选择的天然残留体等仍保留；不要把候选全选视为准确的地质解释。

工作流卡片按工作流编号保持实例，轮询补读保留旧明细直到新明细就绪；摘要/完整详情切换不卸载内容。收起只隐藏已加载内容，过程、证据、建议组和对象的展开状态不随`updatedAt`、`planHash`、建议快照到达或阶段终态重置。新工作流和新区域使用默认状态。

L-06全新世冲积物形态异常与L-07孤立早期单元连续性疑点仅为海德乌拉演示案例试用规则，参数、知识依据、例外及独立评价口径见`docs/geology-multi-evaluation.md`。原1.0.7工作流快照不会补造候选；更新规则/算子后应新建检查并重新批准。

### 2026-11-03 项目访问与科研历史摘要

项目访问策略保存在 UserProfile.allow_public_project，迁移默认 true，保留现有用户和游客行为。后台“项目标签管理 → 分配用户标签”可关闭指定账号的公开项目。前端完成范围校验后才挂载业务页面，旧会话缓存的公开项目自动改为授权默认项目。显式请求禁用的公开项目返回404；worker在继续执行时实时重查，已接受分享受同一项目授权约束。知识条目、文档和数据检索只读当前选定项目；公开算法可作为共享工具使用，输入、结果和资料按授权项目隔离。科普和团队动态继续属于平台公共内容。旧聊天和任务保留记录，恢复访问仍需所属项目授权。

`GET /api/agent/workflows/?view=summary&workflowType=...&offset=0&limit=20` 返回 AgentWorkflowSummaryList（items/total/offset/limit/hasMore）。limit范围1–100，workflowType最长40字符；仅本人当前项目。摘要只读取状态、目标和时间，不携带plan/evidence/steps；打开详情后重验原数据权限。省略view仍返回原AgentWorkflowList。

`GET /api/agent/research-demos/?view=summary` 返回当前项目的 AgentResearchDemoSummaryList，条目只有scenario/projectId/projectName/title，通过存在性查询生成，不调用模型健康检测和算法扫描。`?scenario=...`按需获取当前项目该场景的完整预设，返回原AgentResearchDemoList；无参数保留跨本人授权项目的原有入口。

## 逻辑推理自动执行与结果读取

综合推理的新计划以measured_geology_v1标识固定执行图。三要素初检、修正后复查、构造交汇及远景计算按已确认资料、已发布算法和冻结规则自动提交；固定计算不再请求模型选择是否启动。处置建议和综合报告仍由真实模型生成，实际修改仍要求当前快照下的明确批准。没有任何建议和修改行时，记录no_modifications并生成空处置表继续，不创建用户批准记录；待裁定、例外和质量异常继续保留原有处理边界。

批量输出在读取开始和返回前重新授权，仍逐文件核对SHA-256和状态；出处索引只在单次检查范围内复用。入库意图一次成批登记，等待已有记录时不为每一项重复获取长写锁；detail返回“正在入库：已完成X/Y项成果”。进度变化只更新详情、心跳和更新时间，未变化时不重写大计划。compute worker每轮最多处理8项、约5秒的入库批次，每项继续独立核验权限与意图。

主分析过程保留资料确认、专业判断、处置范围及真实成果，连续编号；模型进度、完整响应和自动重试位于详细运行记录，保留原始序号及真实类型。已恢复的模型重试标为已重新分析。批准所选操作与本轮不修改均单次提交，所选数量、模型建议与用户裁定数量在按钮旁说明。

综合地质新计划使用rule_geology_v2：完整实际问题逐项核对绑定知识、修订、允许动作及目标，由确定性代码生成建议，不再逐批调用模型重复裁定。字段确认可选applyRuleSuggestions（默认false），仅executeAfterMapping=true时有效；true绑定到同次资料启动授权，在工作副本上自动执行无例外的有效规则建议。待裁定、例外、冲突及不完整依据保留并报告；选择false仍通过处置卡明确批准。执行前重读实际结果并核验授权，独立记录automatic_dispositions，不能冒充模型审阅或逐项人工批准。

逻辑推理对话提交可选combineInputReview（默认false）：完整且符合画像的角色建议合并到同一资料字段启动卡，不自动授予执行权限。已保存字段也在本次启动卡中核对。正式浏览器创建上传资料逻辑任务和确认工作流发送X-App-Entry（当前module入口路径）；后端对照实际构建，旧页面返回409提示刷新且保留资料与任务。前端检测新构建并提供刷新提示，不自动丢弃未发送文字。开发模式及非浏览器客户端保持原默认行为，权限每次仍由后端核验。

### 逻辑推理任务工作区

综合地质同族工作流响应新增可选taskSummary，card/full/inspection等视图共用已经保存的实际结果汇总。初检、复查、处置和保留数量分别统计；未知或部分读取返回null，只有完整A/B统计才显示远景区为零。首屏不预取长过程、计算文件或报告，详情按标签和抽屉加载。仅调整呈现，不改变计算、审批及权限边界。


保留对象核查使用POST /api/agent/workflows/{workflowId}/retained-review/（planHash必填），只允许本人当前项目已完成综合地质任务，生成waiting_approval核查状态，不提交计算。inspection的part=retained仅返回仍保留的待裁定与例外，按原限制分页并返回可定位几何。confirm提交人工选择ID，确定性处置由后端固定合入；复查与报告产生新一轮成果，历史成果及审批保留。


管理端数据整理可将明确的历史研发资料标记为geology-archived来源，使普通目录、搜索和候选隐藏，保留原输入及历史读取。原始栅格去重仅提供给管理员内部整理程序：必须指定同项目正式保留资源、重新逐像元核对像元/掩膜/网格/坐标系/范围，执行完整历史快照检查并保存替代凭据。公开删除接口不接受此内部参数，原始输入的默认保护不变；活动任务、工程及成果引用继续阻止删除。

入库失败可使用POST /api/agent/workflows/{workflowId}/retry-imports/（planHash必填），仅本人当前项目failed且waiting_compute、实际计算成功、确有失败入库记录时允许；复用原输出与入库身份，不重新计算或提高预算，权限与计划重验后自动继续。核查轮次的成果名称含轮次，避免与上一轮同名冲突。

### 2026-11-07 蚀变地图配色与输入复用

计算输出地图预览 metadata 的可选 `colorTable` 返回后台实际渲染的类别颜色表（value、label、#RRGGBBAA color）。前端只加载 PNG 并展示非透明类别图例。逻辑推理的五类矿物由已有模型配色服务统一选色、核验正式色表并审计，前后栅格复用同一表；模型不可用时如实记录 deterministic。0 和 NoData 透明，不改源 TIFF 或计算校验和。端点原权限、项目、输入访问和 400/401/403/404/409/503 错误语义不变。

复用角色/字段配置必须在创建任务的事务内保存，再交给 worker；不得在 worker 生成字段确认计划后用旧对象覆盖 plan。确认并开始仍要求当前 review_mapping、当前 planHash、实际字段与显式执行授权。

### 2026-11-07 资料角色与任务停止

inputSummary可选roleReason和roleSource展示本次角色判断依据与来源。模型判断须来自真实响应，沿用既有字段不冒充本次模型识别。取消接口立即返回cancelled card，晚到的模型或工作副本保存不能重新激活任务；停止不依赖源文件仍可读取，计算子任务只按本人、项目和真实工作流步骤绑定终止。replacePlanHash沿用原400/409校验，其他错误和项目/会话权限保持。

### 修正后远景区分析（2026-11-07）

`geology-multi-prospect@2.0.0`仅绑定修正后岩性、构造、矿物和批准权重，当前交汇、研究范围及冻结规则。P-02需明确声明`evidence_method=weighted_neighborhood_presence_v2`；旧覆盖比例规则不能直接输入新算子。矿物在分析格网及圆形邻域内各取最大有效权重，累加达到`min_types`后与有效构造及已知基岩岩性相交，有利岩性参与排序；按四邻域圈区并过滤最小面积。距离采用格网中心近似，邻域组合不表示同像元共存或矿化概率。

新证据CSV声明`schema_version=2,phase=after`，无grade字段；JSON依据为`schema_version=2,conditions,context,knowledge`。统计为单行`schema_version,phase,zone_count,area_km2`，质量报告保留逐层筛选数及空结果原因。地图返回`prospectProtocol=after_only_v2`，`beforeProspects`缺省；实际无目标时`afterProspects`亦缺省。结果页展示统一远景目标而非前后找矿比较。历史1.x证据与已完成任务保持原语义。

流程内待核查项仅显示当前成果单图，保留选中轮廓、定位和周边地质背景；需要前后比较时由独立对比页查看。地图切换和勾选复用已加载数据，不调用算子。

远景输出增加`prospect_support`连续栅格及`prospectHeatmapOutputId`引用。后端统一脚本按`colorRamp`蓝—黄—红连续插值生成PNG，浏览器只显示图片和同色图例；透明背景不扩大目标边界。相对置信度由已圈目标内的矿物组合与岩性支持归一化，非有矿概率。


### 2026-11-07 管线地图显示优化

QueryRequest 可显式传 `lineSimplifyTolerance`（有限数值，0至0.1，WGS84度），须同时 `displayGeometry=true`，非法参数返回400。0或省略时仍仅按1e-5度量化，不改变既有图斑显示语义。正值仅将LineString/MultiLineString按容差保拓扑简化，再量化；保留端点、ID、属性和对象数，空间命中仍按原始几何判断。前端普通大线图层按视野尺度选择容差并保留最多10000条（受系统查询上限约束），放大后请求更细显示。点和面不启用线简化，显式属性/空间查询保持原精度。量测、编辑、计算及精确导出须读取原始数据。

查询响应按Accept-Encoding协商gzip。空间显示预览按完整参数、资源修订和算法版本隔离缓存，每资源最多保留32条；属性过滤请求不缓存。权限检查仍在缓存读取之前。默认displayGeometry无过滤缓存保持，旧算法缓存失效。

显式线简化预览对原始坐标做完整的向量化范围校验，跳过逐顶点小数位不确定度估算；默认查询保留原精度估算。

### 输入版本复用与核查位置概览（2026-11-07）

核查分页`part=retained`的`plan.reviewIndex.automaticMap`仅用于显示已授权处置的位置，取自完整冻结建议及automaticSuggestionIds，人工候选仍由原candidateIds限定。total为完整授权数，locatedCount为有合法几何的位置数。最多返回2000个点，更多对象先按16×16地理网格汇聚，count保留数量；页面继续按视口距离聚合，不增添审批动作或模型请求。

计算输入按项目、资源、版本及源文件身份复用独立只读快照。共享SQLite/GeoPackage发生其他表变化时核对选定表的逻辑内容，不能按整个库地址直接授予算子访问。原资源权限和状态每次重验。任务副本使用文件系统写时复制；不支持时复制文件，禁止硬链接共享可写内容。内容或缓存身份变化不会继续信任旧标识。计算输出metadata.executionMetrics记录实际准备、执行与结果检查耗时及复用次数，便于区分计算与调度开销。

## 通用文件版本与计算结果读取

所有任务、算子和数据通过公共`packages.checksum`复用受管文件的带签名完整性证明，始终核对实时文件身份。计算结果分页及近似栅格统计使用`compute.result_reads`，不得为每页重新计算全文件摘要、CSV总行数或同版本栅格统计。访问前仍执行当前权限、项目、任务绑定和状态校验；证明及索引不能代替授权。缓存不改写原始数据或科学结果，详见[效率回归契约](efficiency-contracts.md)。

## 智能体持续事件流

bootstrap的`runStreamingEnabled`为true时，前端可通过`requestEventStream`读取本人当前项目的`GET /api/agent/runs/{runId}/stream/`。请求携带现有Cookie和X-Project-Id；不把令牌放入URL。snapshot使用AgentRunPoll，取代已有状态并设置事件游标；progress要求fromCursor与当前游标一致，仅追加真实事件。断线或25秒到期重新连接取得新快照，不重放模型、工具调用或计算提交。旧服务、通道满额和不支持流式的代理使用原进度读取；权限错误停止读取，不以回退绕过。

服务端以进程间锁限制同时3条流，保留普通WSGI请求容量。连接期间每0.5秒核对当前登录、页面会话、项目和历史依据访问权；退出或撤权发error后关闭。所有生成器恢复原项目上下文，关闭时释放连接及锁。事件流设置no-store/no-transform、identity和X-Accel-Buffering=no，避免压缩及代理缓冲。

answer_preview是可替换检查点，answer_delta为后续追加。普通chat可直接解析自然正文，科研agent只展示确认action=final后的answer字符串，最多1048576个Unicode字符；工具名、参数和JSON协议不进入正文。64Ki字符建立检查点，其他更新仅存增量，完整快照及增量在一次事件读取中合成。前端受控Markdown以React文本渲染，不执行HTML、远程图片或代码；预览仍标明生成中，正式答案经过原有协议、引用及真实输出校验。

浏览器回归通过`pnpm run test:browser`或`pnpm exec node scripts/run-browser-check.mjs <文件>`执行。Vitest在含非ASCII路径的工作区中存在模块mock与编码URL不匹配的问题；统一入口自动建立字节一致的ASCII临时源码镜像，复用现有依赖，保持全部断言，并核对运行前后源文件摘要。结束后保留测试回执和失败截图并清理临时源码，不安装依赖或修改共享node_modules。`make check-efficiency`沿用同一入口。

## 浏览器身份隔离与异常响应恢复

API JSON 元数据默认 `Cache-Control: private,no-store`，文件和瓦片的显式缓存规则保留。响应通过 `X-STISP-Build` 返回当前入口脚本路径，通过 `X-Request-Id` 返回随机关联号。浏览器诊断只保存路径、构建、字段结构和异常 HTML 的短前缀指纹，不保存 HTML 正文、Cookie、登录 token 或业务字段值。

浏览器可在 API 请求携带 `X-STISP-Session`（页面登录的 `familyId`，非凭据）。当前 Cookie 已切换到另一会话时，受保护操作进入业务处理前返回 `409 {"detail":"账号已在其他页面切换，请重新确认当前账号","code":"auth_context_changed"}`，并回传当前 family。bootstrap、CSRF、登录、注册、游客登录和页面会话管理豁免；没有此头的既有客户端仍按原 Session、项目和 ACL 规则鉴权。不能用此头代替登录或授予权限。

前端在请求发出和响应正文解析后核对登录代次、授权身份和当前项目。身份切换中止旧请求；迟到的成功正文及401/403都不能更新新身份页面。相同用户ID的角色或权限变化同样使旧页面及在途读取失效。跨标签页账号切换后清理旧上下文，重新读取实际 Cookie 用户和可访问项目。

成功 JSON 接口若返回 HTML、JSON解析失败或缺少启动配置、用户权限、计算运行环境、资源列表的关键结构，显示可重试错误并保留有效页面，不构造假权限或继续读取缺字段。真正的必需请求超时显示重试；因账号、项目切换取消的请求不显示超时。

发布前使用新版本命令 `python backend/manage.py archive_frontend_assets --source <上一正式版本>/frontend/dist` 归档完整公共构建依赖；也归档即将发布的构建。历史文件仅来源于生产构建的 `assets/`，通过签名清单登记，在当前 WhiteNoise 静态目录未命中时提供。保留上限为14天、64构建、512MiB，按完整构建清理并复用共享文件。历史缓存不包含科研资料，命中只核对清单与文件身份，不扫描历史发布目录或逐次计算文件摘要。旧到期页面通过明确的手动刷新提示恢复，不自动循环刷新。

## 业务流目录、版本和审核边界

`/api/business-flows/` 是独立的项目业务流目录。读取目录和定义要求当前项目可访问且已登录；它不授予模型、算子或数据执行能力。登记、元信息更新和新版本发布仅限应用组超级管理员或 Django 超级用户。名称与启用状态使用 `updatedAt` 乐观并发检查；冲突返回409。已发布版本不可覆盖，发布新版本只改变后续任务的默认选择。

登记和发布 `research_flow` 的主智能体版本时，`skill.instructions` 填写科研目的与判断依据，节点的 `description` 和 `instruction` 分别填写节点目的和判断与交付要求，`outputRequirements` 声明最终交付项。缺项以400返回可定位的提示。界面和调用方复用相同的定义校验。

`BusinessFlowSkill.knowledgeQuestions` 允许最多三条有界问题。带问题的主智能体任务可在选择节点时调用已有的 `search_knowledge`，每任务最多两次不同查询，并使用父运行的实际知识选择和权限。实际条目及文档来源通过既有工具日志和证据保存，下一步引用前重验版本与权限。

流程定义规范为 `BusinessFlowSpec`：最多32个无环节点、30个资料角色，节点声明数据规范、受控执行类型、绑定的已发布算法和独立的 `review.ai`、`review.human`、`review.maxRevisions`。AI审核和人工批准各自可选；返修最多3次。通用算子节点的参数默认值最多50键、嵌套8层，执行时仍通过计算中心的真实manifest、项目与当前用户权限检查。定义不接受程序代码、shell命令或平台内部状态字段。

专业逻辑推理的固定骨架是资料确认、一致性检查、处置建议、修正复核、构造关系、找矿远景和成果整理。注册定义可以调整说明，并在处置建议、成果整理两个实际模型决策边界配置AI审核；其余节点不虚设AI审核。人工决定固定为资料确认与处置批准，不凭流程图增删旧服务不存在的门禁。不能更换专业骨架、资料角色或绑定任意算法。通用research_flow的节点仍可自由组合AI审核和人工门禁。其科学运算与原有逻辑推理复用同一执行服务，不依据流程图中模型文字自行授权修改。

`POST /api/business-flows/{flowId}/start/` 绑定不可变发布版本、当前资料与唯一幂等键；返回真实 `AgentWorkflow` 执行。父会话与运行由 `conversationId`、`runId` 关联，`AgentRun.businessFlow` 在智能体中恢复完整业务流进度。客户端不能在 `parameters` 中注入 `_businessFlow`；地质上传批次可以从受控参数 `uploadBatchId` 传入旧适配器。

上传准备的 `/api/agent/workflow-uploads/recognize/` 接受相同的可选 `reasoningEffort`，AI资料用途建议沿用当前启动选择。启动字段 `reasoningEffort` 接受 `low / medium / xhigh`，目录启动默认 `medium`，对应轻量、标准、深度。显式强度要求执行和审核模型均支持思考；不支持时返回403，非法值返回400。幂等摘要包含思考设置，同键不同设置返回409。通过智能体工具启动时沿用发起运行的模式、强度和预算。逻辑推理新任务在五个真实计算阶段使用共享节点工具循环，查询已登记版本、绑定已确认输入、填写允许参数、预检相同方案后计算，并读取真实统计交付；完整清单按编号分段读取。科研参数、输入版本和处置批准属于已确认科学配方，改动须重新确认，不能靠放宽阈值恢复错误。

`GET /api/business-flows/runs/` 只返回当前项目本人最近30项轻量历史；详情按需读取真实执行、审核和事件。`/decide/` 只能由用户提交当前节点及 `revision` 对应的批准或返修决定；过期、重复不一致或其他账号的决定被拒绝。审核智能体的通过结论不能代替用户批准，停止与暂停也不会因为模型迟到响应而被覆盖。停止本人当前项目的任务不要求仍有智能体或源资料权限，响应清除模型正文、节点输出和事件，仅保留安全控制状态；实际计算任务取消仍通过原计算中心归属与权限检查。

内置业务流由部署阶段显式执行 `python backend/manage.py register_business_flows --project-id <项目ID> --user-id <超级管理员ID>` 登记，包括逻辑推理和默认无需审核的科研资料摘要。命令按规范摘要幂等发布；GET读取不创建定义或扫描科研文件。原始科研文件、资源属性、数据权限、TOML数据根和后端栅格渲染边界保持不变。


### 算子输入与前序输出连线

通用`research_flow`的operator节点可声明`inputBindings`，最多30个manifest输入键。每个来源只能为`{"role":"资料角色"}`或`{"nodeId":"前序算子节点","outputKey":"输出键"}`；前者必须引用已声明的输入角色，后者必须引用当前`dependsOn`依赖祖先中的operator。发布时批量核对全部算法版本、当前manifest输入键、上游输出键与kind，归档输出不能作为输入。数组位置不代替依赖关系，未知、自指、后继和其他任务输出均被拒绝。专业逻辑推理由既有适配器管理输入，不新增此字段。

后续算子只能使用本次业务流的实际前序任务及输出，调用已有`request_output_import`与ComputeImport worker等待真实ready资源；不另建导入调度，也不复用外部或他人输出。原有输出质量门禁、入库权限、项目和输入ACL仍然执行。`needs_review`或不支持自动入库时明确保留当前结果并停止推进；用户批准节点不等于质量报告通过。未声明`inputBindings`的旧通用定义保持现有按角色/唯一兼容资料匹配的行为。


业务流的站内入口由`get_platform_link(page="business_flows")`产生，对应`/business-flows?projectTagId=当前项目`；`AgentPlatformAction.page`包含该枚举。该按钮仅导航目录，不能因此取得业务流执行或人工批准能力。业务流启动的通用`parameters`只允许`nodeParameters`字典，键为已冻结定义中的operator节点ID，值为该节点已发布manifest声明的参数对象；不能传入任意根级键或未知节点让服务器忽略。节点默认值和本次覆盖值合并后仍由计算中心验证实际类型、范围、字段及波段。

### 主 Agent 监测业务流与正式成果登记

监测业务流采用 `BusinessFlowSpec.executionMode=main_agent`。从业务流目录进入智能体工作区，在任务准备卡中确认输入、观测参数和执行模型。主 Agent 沿用冻结的流程技能；检查实际资料，使用已登记适配能力或受控 `prepare_input` 衔接输入，再对拟执行的同一科学算子方案预检。独立模型只审核必要的适配脚本或配置的审核边界。完成需要实际成功输出、质量门禁与标准入库。业务流发布可在同一操作更新名称、用途和新版本，沿用 `updatedAt` 并发凭据。

数据中心通过 `GET /api/compute/result-groups/` 按实际业务任务或独立计算组织结果。资料目录请求 `excludeComputeResults=1`。在同一项目内，产出者通过 `POST /api/ecology/monitoring/registration/` 确认登记监测主地图；后端重验来源和质量、登记持久展示样式，不扩大访问范围。大屏使用 `GET /api/ecology/monitoring/official/` 获取已登记成果和瓦片描述，不调用计算或源图准备。完整操作见 [监测任务与算子维护](workflow-monitoring-3.2.md)。

### 业务流目录分页与搜索

`GET /api/business-flows/?q=...&offset=0&limit=50`按名称、说明和编码执行当前项目范围内的搜索，按名称、编号稳定排序。`limit`为1至50，`offset`为0至1000000。响应保持`items/canManage`；只有后续页存在时增加`nextOffset`。服务端只读取`limit+1`条判定是否有后续页，不另查总数。前端对搜索词防抖并取消旧请求，加载更多按编号去重；查询及翻页不重新读取当前已选流程详情，切换项目清除旧目录与选择。

前端共享`requestJson`对GET的成功HTTP/异常媒体或损坏JSON响应最多执行一次传输恢复，附加仅用于绕过异常中间缓存的`_stisp_read`地址标记，服务器不将该标记解释为业务参数。恢复前后及正文解析后仍核对账号、项目与取消状态，诊断保留实际响应来源。结构缺字段、HTTP权限拒绝及POST等写请求不通过此机制重放；任务启动和人工批准继续依赖原幂等键和实时权限。接口响应契约、模型预算及资料版本机制保持原有语义。

## 业务流通用输入适配

### 通用节点上下文恢复

`BusinessFlowNodeState`可选`contextManagement`与`contextRecovery`，由既有运行快照与事件传递，不另发上下文详情或轮询。`contextManagement`记录0至3档、实测token、预算、分词次数和不含正文的noticeSummary；`waiting_context`节点对应工作流`waiting_approval`，不设置科研人工门禁。`POST /api/business-flows/runs/{workflowId}/decide/`的`decision=retry_context`仅恢复该等待，可选`skipEvidenceIds`与`contextScope`；后者只允许收紧`maxItems`（1至10）与`maxTextCharacters`（80至1000）。必需、直接依赖或指令点名证据不能跳过，普通人工批准不能处理上下文等待；停止沿用cancel，权限和修订校验不变。实际发送快照、台账和完整证据不出现在状态响应中。详细投影、归纳调用预算与台账上限见`business-flows.md`的“上下文整理、台账与可恢复等待”。

所有业务流通过相同的输入规范与已发布能力目录规划资料，不按业务名称或固定类别列表匹配。inputRequirements声明dataTypes、requiredFields，可选semanticType（语义协议）与multiple。multiple允许role:resourceId形式的多个来源；单输入算子仍需明确的归并工具，不会静默丢掉其他来源。

`POST /api/business-flows/{flowId}/prepare-inputs/`接受versionId、inputs、可选inputAdapters与uploadBatchId。它是只读预检，返回ready与items，不启动模型、算子或任务。每项状态为direct、convert、needs_parameters、needs_choice或unavailable。明确目标语义且仅有一个兼容转换器时可自动规划；未声明语义时需要选择适合任务含义的转换器。字段只能选实际来源字段。

start接受同一inputAdapters对象：键是输入角色，值是versionId及parameters。未完成的方案在创建任务前被拒绝。启动固定原始来源的版本、转换器版本与校验和；后续计算沿用ComputeTask、质量检查与ComputeImport，重复唤醒不重复提交。暂停、停止、实时权限与预算沿用已有边界。科学参数不包含业务流内部状态。

新增转换能力在计算中心登记普通算子，通过真实试运行后发布。manifest的inputAdapter声明inputKey、outputKey、sourceKind、targetKind及可选targetSemantics、fieldHints、fieldTargets、metadataParameters、outputFields。只支持一个必需来源，其他输入必须可选；声明必须与manifest真实端口及参数一致。metadataParameters仅允许来源名称、来源类型和坐标系，不接受文件路径、代码或SQL。能力声明本身不授予任何额外权限。

派生输入来源标记为workflow-working，只有产生它的工作流真实绑定后才可读取，不进入普通任务候选。原始属性、几何、像元和文件保持只读。新增任务只需声明输入规范、登记匹配转换能力并验证，无需修改通用调度器。平台不能自动完成尚未登记的任意转换。

逻辑推理新增可多份的分类识别资料角色，矢量按真实类别字段栅格化，命名波段栅格按真实类别处理。类别名称不受预置五种矿物限制；64类和4000像素边长属于计算资源边界，超限需显式调整，不能静默截断或降低分辨率。旧流程版本、旧算子和旧审批保持可追溯。

命名类别结果的对比页按实际label和band绑定输出。计算输出map-preview及image支持可选band（缺省1，实时校验真实波段上限），后端统一渲染与共享配色，预览缓存包含完整波段和色表身份。已发布的通用inputAdapter能力可在各领域项目复用，仍受公共/本项目范围、启用状态和现有算法权限限制。


## 工作流模型活动的实时传递

父运行的generationParameters可含workflowModelActivity与workflowModelActivitySequence。前者沿用AgentWorkflowModelActivity的有界活动快照，后者标识实际活动记录。SSE的workflow_model_activity事件以text中的JSON传递workflowId、sequence、reset、activity和thinkingDelta；activity不重复携带thinkingText，浏览器在对应工作流和请求内拼接真实增量，最多保留最近12000个思考字符。新请求或reset会替换旧片段，complete只表示该次模型请求结束。

刷新或断线后从最新持久活动快照继续，不重发用户任务或模型请求。旧通道失败仍可使用既有进度读取；每次读取及流存续期继续核对登录、项目和实际权限。公开业务流执行者的decision保持审核字符串语义，专业执行者内部的结构化判断仅保存在原审计记录中。

页面会话的heartbeat在HTTP502、503或504时至多用同一序号重试一次。401、403及真实超时保留失败语义；诊断记录实际状态码和请求关联信息。续期成功后重新读取曾失败的项目范围，只有真实读取成功才清除提示。

## Agent自主编写资料衔接脚本

业务流在固定科研步骤之外提供统一的资料衔接环节。已有已发布工具可以满足输入规范时直接复用；不具备适配能力或实际转换失败时，执行智能体依据当前资料的真实字段、有界样本、文件格式及目标规范编写简短Python。脚本经受限执行、实际输出检查后形成工作副本，再继续原节点。初始输入和节点间数据使用相同的准备队列，支持字段映射、格式转换及明确要求的数据组织；不按矿物名称、数据编号或业务名称匹配。

脚本使用context.input_path读取本次授权快照，使用context.output_path生成声明的派生文件。平台专用python-data-script-v1解释器不执行上传包的Python入口，模型代码在独立低权限身份下运行，叠加内核文件和系统调用隔离，限制网络、外部程序、其他进程、写入原件、内存、CPU及运行时间。隔离不可用时拒绝执行，不切换到普通解释器。现用Linux native部署支持该能力；其他部署必须先具备相同受限运行条件。

失败原因、代码版本、真实任务与输入修订保存到原工作流。Agent最多返修两次，已成功准备的资料不重复提交或入库。同一来源版本和同一处理目标可复用本次任务内的工作结果，当前ACL、工具启用状态和停止控制每个边界仍重新检查。代码和错误日志属于资料，不授予新的工具或批准权限。规则及批准凭据保持原协议，关键科研节点的人工决定不被适配脚本或审核智能体替代。

流程可通过inputPreparation配置allowScripts、reviewScripts及maxRepairs。缺省允许脚本，独立脚本审阅沿用流程是否配置AI审核的选择；简单流程可以关闭审阅。只有含义、单位或坐标系确实不足以判断时才要求用户补充说明，补充说明不写入科研节点的human.approved。执行与审核的模型请求和脚本计算都计入同一任务预算。

运行界面以紧凑的“资料衔接”区域展示编写、审核、计算、就绪和必要说明。实际代码按需查看，状态帧只传摘要及代码SHA256；不会逐帧复制代码。GET input-script每次重新核对本人、项目与来源访问权；POST input-clarification采用当前控制修订和幂等键，迟到的模型回调不能覆盖新决定。

### 主执行业务流开发标准

新业务流统一采用 `executionMode: main_agent`，一个主执行智能体完成工具循环和报告分析，节点是目标与验收边界。合同默认动作/模型/算子/补救次数为32/32/6/4，累计主动处理时间3600秒；单次请求时限仍取实时策略。协议只把授权、实际输出及科学边界作为硬校验，写作风格和逐字验收不构成执行门槛。上下文整理、必要审核、报告分析及正式站验收要求见 [业务流开发规范](business-flow-development-standard.md)。

### 遥感监测资料与时序

[时空监测工作区](monitoring-temporal-workspace.md)使用独立用途、观测时段和原生时间索引表。新增接口以OpenAPI中的ResourceObservationProfile、MonitoringSourceCatalog、MonitoringSourceTimePage和MonitoringSourcePreview为准。来源和年份查询只读SQL；原生图层准备复用有界栅格后台队列。资料用途不改变原始文件来源标记，计算时相固定到输入快照。原图和成果时间轴独立浏览，原生时期允许省略年份按500项分页，野火趋势范围按实际日历日期换算；未指定研究区时从授权原始网格推导共同覆盖全域。显式streaming端口仅用于已配置的原生模型环境，VRT视图绑定原件物理身份与窗口，月份和同年规则由已发布模型声明。
