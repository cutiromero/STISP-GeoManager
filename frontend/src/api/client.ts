import type { WorkspaceDeletionResponse } from "./generated/types.gen";
import { moduleEntry } from "../routing/clientBuild";
import { consumeServerEvents } from "./eventStream";
import { jsonContentType, validateApiContract } from "./responseContract";
import { runMapDisplayQuery } from "./mapDisplayQuery";
import {
  canonicalReadKey,
  isReadOnlyRequest,
  ReadFlights,
} from "./readFlights";
import {
  getActiveProject,
  attachProjectHeader,
  projectSignal,
  fetchProjectRequest,
  releaseProjectResponse,
  requestScope,
  responseRequestUrl,
  responseRequestMethod,
} from "../projects/session";
import { combineAbortSignals } from "../utils/abortSignals";
import {
  recordResponseDiagnostic,
  ResponseFormatError,
  noteApiResponse,
} from "./responseDiagnostics";
import type {
  AdminDashboard,
  AdminDashboardServer,
  AdminBackupOverview,
  AdminBackupRun,
  AdminBackupRunCreate,
  AdminBackupRunFilters,
  AdminBackupSettings,
  AdminBackupSettingsUpdate,
  AdminBackupTargetTestPayload,
  AdminBackupTargetTestResult,
  AdminDataResource,
  AdminDataResourceGroup,
  AdminDataResourceGroupUpdate,
  AdminDataResourceExportFilters,
  AdminDataResourceFilters,
  AdminDataResourceList,
  AdminDataResourceUpdate,
  AdminOperationLog,
  AdminOperationLogQuery,
  AdminProfile,
  AdminProfilePasswordUpdate,
  AdminProfilePermissionsUpdate,
  AdminProfileUpdate,
  AdminSettings,
  AdminSettingsUpdate,
  AdminSystemLog,
  AdminSystemLogQuery,
  AdminWorkspaceFilters,
  AdminWorkspaceList,
  AdminWorkspaceScene,
  AdminWorkspaceUpdate,
  Bootstrap,
  DataCatalog,
  DataSchemaSummary,
  DataResourceProfile,
  ExportLayersPayload,
  GermplasmAccessionFilters,
  GermplasmAccessionList,
  Group,
  GroupCreateRequest,
  GroupListResponse,
  GroupUpdateRequest,
  ImportCommitPayload,
  ImportCommitResult,
  ImportPreview,
  ImportValidatePayload,
  ImportValidateResult,
  VectorImportCommitPayload,
  VectorImportCommitResult,
  VectorImportPreview,
  VectorImportValidatePayload,
  VectorImportValidateResult,
  MapLayerListItem,
  NonGeoAnalytics,
  NonGeoTableQueryPayload,
  NonGeoTableQueryResult,
  LoginOverviewResponse,
  MapComposition,
  MapCompositionCreateRequest,
  MapCompositionDeleteResponse,
  MapCompositionListResponse,
  MapCompositionPublishRequest,
  MapCompositionRestoreProjectRequest,
  MapCompositionRestoreProjectResponse,
  MapCompositionUpdateRequest,
  MapCompositionVersion,
  MapCompositionVersionCreatePayload,
  RasterJob,
  RasterImportCommitPayload,
  RasterImportPreview,
  RasterRenderResult,
  RasterUniqueValuesResult,
  RegisterRequest,
  RegisterResponse,
  ResourceFilters,
  ResourceListItem,
  ResourceQueryPayload,
  ResourceQueryResult,
  ResourceVisualizationSummary,
  ResultArtifact,
  ResultArtifactCreatePayload,
  ResultArtifactDeleteResponse,
  ResultArtifactListResponse,
  ResultArtifactSourceType,
  ResultArtifactType,
  ResultArtifactUpdateRequest,
  SearchResult,
  RoleApplicationListItem,
  RoleApplicationListResponse,
  RoleApplicationReviewRequest,
  RoleApplicationStatus,
  User,
  UserCreateRequest,
  UserCreateResponse,
  UserGroupUpdateRequest,
  UserPasswordResetResponse,
  UserPermissionUpdateRequest,
  UserUpdateRequest,
  WorkspaceScene,
  WorkspaceSceneCreateRequest,
  WorkspaceSceneKind,
  WorkspaceSceneListResponse,
  WorkspaceSceneUpdateRequest,
} from "../types";
import type * as sdkTypes from "./generated/sdk.gen";
import type {
  ResourceBulkDeleteRequest,
  ResourceBulkDeleteResponse,
  ResourceDeletePreviewRequest,
  ResourceDeletePreviewResponse,
} from "./generated/types.gen";
import { filenameFromHeaders } from "./downloadFilename";
import i18n, { currentLocale } from "../i18n";
import {
  endBrowserSession,
  resumeBrowserSession,
  refreshBrowserSession,
  browserSessionEpoch,
  browserSessionSignal,
  browserSessionFamily,
  observeResponseIdentity,
  startBrowserSession,
} from "../auth/browserSession";

interface ListResponse<T> {
  items: T[];
}

interface PaginatedListResponse<T> extends ListResponse<T> {
  total: number;
}

interface MeResponse {
  authenticated: boolean;
  user: User;
}

class ApiError extends Error {
  retryAfterMs?: number;
  status: number;
  data: unknown;

  constructor(
    message: string,
    status: number,
    data?: unknown,
    response?: Response,
  ) {
    super(message);
    this.status = status;
    this.data = data;
    const seconds = Number(response?.headers.get("Retry-After"));
    if (Number.isFinite(seconds) && seconds > 0)
      this.retryAfterMs = seconds * 1000;
  }
}

type SdkModule = typeof sdkTypes;
const resourceReads = new ReadFlights();
let readRecoverySequence = 0;

async function readAwareFetch(
  load: () => Promise<Response>,
  method: string,
  url: string,
) {
  const mutation = !isReadOnlyRequest(method, url);
  if (mutation) resourceReads.invalidate();
  try {
    return await load();
  } finally {
    if (mutation) resourceReads.invalidate();
  }
}

function resourceReadScope(resource: ResourceListItem) {
  return canonicalReadKey([
    browserSessionEpoch(),
    getActiveProject(),
    resource.id,
    resource.updatedAt,
    currentLocale(),
  ]);
}

function shareResourceRead<T>(
  kind: string,
  resource: ResourceListItem,
  params: unknown,
  load: (signal: AbortSignal, locale: string) => Promise<T>,
  signal?: AbortSignal,
) {
  const epoch = browserSessionEpoch();
  const project = getActiveProject();
  const locale = currentLocale();
  const ensureScope = () => {
    if (epoch !== browserSessionEpoch() || project !== getActiveProject())
      throw new DOMException("读取所属的登录或项目已变化", "AbortError");
  };
  const group = combineAbortSignals(
    signal ? [projectSignal(), signal] : [projectSignal()],
  );
  return resourceReads
    .run(
      canonicalReadKey([kind, resourceReadScope(resource), params]),
      async (owned) => {
        ensureScope();
        const result = await load(owned, locale);
        ensureScope();
        return result;
      },
      group.signal,
    )
    .finally(group.dispose);
}

export function hasCurrentVectorPreview(
  resource: ResourceListItem,
  preview: DataResourceProfile["vectorTiles"],
) {
  const scope = resourceReadScope(resource);
  return preview
    ? resourceReads.isVerified(preview, scope)
    : resourceReads.hasFreshAbsence(scope);
}
type SdkFunction = (...args: never[]) => Promise<HeyApiResponse>;
let sdkPromise: Promise<SdkModule> | null = null;
let sdkConfigured = false;
const sdk = new Proxy({} as SdkModule, {
  get(_target, property: keyof SdkModule) {
    return (...args: never[]) => {
      const check = requestScope();
      const options = (args[0] ?? {}) as { signal?: AbortSignal };
      const group = combineAbortSignals([
        browserSessionSignal(),
        projectSignal(),
        ...(options.signal ? [options.signal] : []),
      ]);
      const owned = [{ ...options, signal: group.signal }] as never[];
      return getSdk()
        .then((module) => {
          check();
          return (module[property] as SdkFunction)(...owned);
        })
        .then((result) => {
          try {
            check();
            return result;
          } finally {
            releaseProjectResponse(result.response);
          }
        })
        .finally(group.dispose);
    };
  },
});

function getSdk() {
  sdkPromise ??= Promise.all([
    import("./generated/client.gen"),
    import("./generated/sdk.gen"),
  ])
    .then(([clientModule, sdkModule]) => {
      if (!sdkConfigured) {
        clientModule.client.setConfig({
          baseUrl: "",
          credentials: "include",
          fetch: (request) =>
            readAwareFetch(
              () =>
                request instanceof Request
                  ? fetchProjectRequest(request)
                  : fetch(request),
              request instanceof Request ? request.method : "GET",
              request instanceof Request ? request.url : String(request),
            ),
        });
        clientModule.client.interceptors.request.use((request) => {
          const entry =
            typeof document === "undefined" ? "" : moduleEntry(document);
          if (entry) request.headers.set("X-App-Entry", entry);
          if (!request.headers.has("Accept-Language"))
            request.headers.set("Accept-Language", currentLocale());
          if (request.method !== "GET") {
            request.headers.set("X-CSRFToken", getCookie("csrftoken") ?? "");
          }
          return attachProjectHeader(request);
        });
        sdkConfigured = true;
      }
      return sdkModule;
    })
    .catch((error: unknown) => {
      sdkPromise = null;
      throw error;
    });
  return sdkPromise;
}

interface HeyApiResponse<T = unknown> {
  data?: T;
  error?: unknown;
  response?: Response;
}

interface RequestLifecycleOptions {
  signal?: AbortSignal;
}

async function unwrap<T>(request: Promise<HeyApiResponse>): Promise<T> {
  const { data, error, response } = await request;
  if (error !== undefined) {
    if (isAbortError(error)) {
      throw error;
    }
    const status = response?.status ?? 0;
    const url = response ? responseRequestUrl(response) : undefined;
    notifyAuthorizationFailure(status, url);
    if (response && url) {
      recordResponseDiagnostic(
        url,
        response,
        error,
        response.ok ? "invalid_json" : `http:${status}`,
      );
    }
    throw new ApiError(errorMessage(error, status), status, error, response);
  }
  if (response) {
    const url = responseRequestUrl(response);
    if (
      response.status !== 204 &&
      !jsonContentType(response.headers.get("Content-Type"))
    ) {
      recordResponseDiagnostic(url, response, data, "unexpected_content_type");
      throw new ResponseFormatError(
        "unexpected_content_type",
        "平台接口返回了非JSON内容，请重试。",
      );
    }
    try {
      if (response.status !== 204)
        validateApiContract(url, data, responseRequestMethod(response));
    } catch (error) {
      recordResponseDiagnostic(
        url,
        response,
        data,
        error instanceof ResponseFormatError
          ? error.issue
          : "invalid_structure",
      );
      throw error;
    }
  }
  return data as T;
}

async function unwrapBlob(
  request: Promise<HeyApiResponse>,
): Promise<{ blob: Blob; filename: string }> {
  const { data, error, response } = await request;
  const status = response?.status ?? 0;
  if (error !== undefined) {
    notifyAuthorizationFailure(status, response?.url);
    throw new ApiError(errorMessage(error, status), status, error);
  }
  if (!(data instanceof Blob)) {
    throw new ApiError(i18n.t("common.exportEmpty"), status, data);
  }
  return {
    blob: data,
    filename: response ? filenameFromHeaders(response.headers) : "download.bin",
  };
}

function errorMessage(error: unknown, status: number) {
  if (typeof error === "string" && error) {
    return readableErrorText(error, status);
  }
  if (isRecord(error) && typeof error.detail === "string") {
    return localizedServerDetail(error.detail);
  }
  return statusMessage(status);
}

/** What happened and what to do, without server internals; the code helps support. */
function statusMessage(status: number) {
  if (status <= 0) return i18n.t("common.networkFailed");
  if (status === 404) return i18n.t("common.notFound", { status });
  if ([502, 503, 504].includes(status))
    return i18n.t("common.serviceBusy", { status });
  if (status >= 500) return i18n.t("common.serverError", { status });
  return i18n.t("common.requestFailed", { status });
}

function localizedServerDetail(detail: string) {
  if (currentLocale() !== "en-US") return detail;
  const knownDetails: Record<string, string> = {
    请先登录: i18n.t("errors.unauthorized"),
    "CSRF 验证失败": i18n.t("errors.csrfFailed"),
    "请求体不是有效 JSON": i18n.t("errors.invalidJson"),
    账号或密码错误: i18n.t("auth.accountOrPasswordIncorrect"),
    当前系统未开放自助注册: "Self-registration is currently disabled",
    无权访问该图层: "You do not have access to this layer",
    无权访问该数据资源: "You do not have access to this data resource",
    无权查看该任务: "You do not have access to this task",
    该图层没有已预处理的栅格数据集:
      "This layer does not have a preprocessed raster dataset",
    栅格数据集不存在: "The raster dataset does not exist",
    用户不存在: "The user does not exist",
    角色不存在: "The role does not exist",
    角色名称已存在: "The role name already exists",
    账号已存在: "The account already exists",
    邮箱已被使用: "The email address is already in use",
    当前密码不正确: "The current password is incorrect",
    两次输入的新密码不一致: "The new passwords do not match",
    新密码不能与当前密码相同:
      "The new password must differ from the current password",
    密码已更新: "The password was updated",
    系统内置角色不能删除: "Built-in system roles cannot be deleted",
    "角色仍有关联用户，不能删除":
      "The role cannot be deleted while users are assigned to it",
    用户已删除: "The user was deleted",
    不能删除当前登录用户: "You cannot delete the signed-in account",
    不能停用当前登录用户: "You cannot disable the signed-in account",
    用户未设置头像: "The user has no profile image",
    请选择头像文件: "Select a profile image",
    "头像格式仅支持 JPG 和 PNG": "Profile images must be JPG or PNG",
    "头像文件大小不能超过 2MB": "The profile image cannot exceed 2 MB",
    头像文件不是有效图片: "The profile image is not valid",
    保存失败: "Save failed",
    "缺少 layerId 或 datasetId": "Missing layerId or datasetId",
    "缺少 sourcePath": "Missing sourcePath",
    角色申请不存在: "The role application does not exist",
    角色申请状态不存在: "The role-application status does not exist",
    已退出: "Signed out",
  };
  return knownDetails[detail] ?? detail;
}

function readableErrorText(text: string, status: number) {
  const trimmed = text.trim();
  // An HTML page is a server or proxy error page, never a message for users.
  if (/^<!doctype html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed))
    return statusMessage(status);
  return trimmed.length > 240 ? `${trimmed.slice(0, 240)}...` : trimmed;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isAbortError(error: unknown) {
  return isRecord(error) && error.name === "AbortError";
}

function getCookie(name: string): string | null {
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

export async function requestJson<T>(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    projectTagId?: string;
    signal?: AbortSignal;
    idempotencyKey?: string;
    validate?: (data: unknown) => void;
  } = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const path = new URL(url, window.location.origin).pathname;
  const independent = [
    "/api/bootstrap/",
    "/api/auth/csrf/",
    "/api/auth/login/",
    "/api/auth/guest-login/",
    "/api/auth/register/",
    "/api/auth/logout/",
  ].includes(path);
  const check = independent
    ? () => options.signal?.throwIfAborted()
    : requestScope();
  const headers = new Headers();
  headers.set("Accept", "application/json");
  headers.set("Accept-Language", currentLocale());
  const entry = typeof document === "undefined" ? "" : moduleEntry(document);
  if (entry) headers.set("X-App-Entry", entry);
  headers.set("X-Project-Id", options.projectTagId ?? getActiveProject());
  if (options.idempotencyKey)
    headers.set("Idempotency-Key", options.idempotencyKey);
  if (!independent && browserSessionFamily())
    headers.set("X-STISP-Session", browserSessionFamily());
  const cancellation = combineAbortSignals([
    ...(independent ? [] : [projectSignal(), browserSessionSignal()]),
    ...(options.signal ? [options.signal] : []),
  ]);
  const init: RequestInit = {
    method,
    credentials: "include",
    cache: "no-store",
    headers,
    signal: cancellation.signal,
  };
  if (method !== "GET") {
    headers.set("X-CSRFToken", getCookie("csrftoken") ?? "");
  }
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    init.body = JSON.stringify(options.body);
  }
  try {
    const authRequest = independent;
    const epoch = browserSessionEpoch();
    if (!authRequest) await refreshBrowserSession();
    if (!authRequest && epoch !== browserSessionEpoch())
      throw new DOMException("登录状态已变化，已取消旧请求", "AbortError");
    const request = new Request(url, init);
    let response = await readAwareFetch(
      () => fetch(request),
      method,
      request.url,
    );
    if (!authRequest && epoch !== browserSessionEpoch())
      throw new DOMException("登录状态已变化，已取消旧请求", "AbortError");
    if (
      !authRequest &&
      response.status === 401 &&
      (await refreshBrowserSession(true))
    ) {
      if (epoch !== browserSessionEpoch())
        throw new DOMException("登录状态已变化，已取消旧请求", "AbortError");
      response = await readAwareFetch(
        () => fetch(new Request(url, init)),
        method,
        request.url,
      );
    }
    if (!authRequest && epoch !== browserSessionEpoch())
      throw new DOMException("登录状态已变化，已取消旧请求", "AbortError");
    check();
    if (!independent)
      observeResponseIdentity(response.headers.get("X-STISP-Session"));
    const decode = async (current: Response, requestedUrl: string) => {
      let data: unknown;
      try {
        data = await parseResponseBody(current);
      } catch (error) {
        check();
        if (isAbortError(error)) throw error;
        recordResponseDiagnostic(
          requestedUrl,
          current,
          undefined,
          "invalid_json",
        );
        if (!current.ok)
          throw new ApiError(
            errorMessage(null, current.status),
            current.status,
          );
        throw new ResponseFormatError("response: invalid JSON");
      }
      check();
      if (!current.ok) {
        notifyAuthorizationFailure(current.status, requestedUrl);
        recordResponseDiagnostic(
          requestedUrl,
          current,
          data,
          `http:${current.status}`,
        );
        throw new ApiError(
          errorMessage(data, current.status),
          current.status,
          data,
        );
      }
      try {
        if (
          current.status !== 204 &&
          !jsonContentType(current.headers.get("Content-Type"))
        )
          throw new ResponseFormatError(
            "unexpected_content_type",
            "平台接口返回了非JSON内容，请重试。",
          );
        if (current.status !== 204)
          validateApiContract(request.url, data, method);
        options.validate?.(data);
      } catch (error) {
        recordResponseDiagnostic(
          requestedUrl,
          current,
          data,
          error instanceof ResponseFormatError
            ? error.issue
            : "invalid_structure",
        );
        throw error;
      }
      return data as T;
    };
    try {
      return await decode(response, request.url);
    } catch (error) {
      // Recover an occasional HTML/invalid-JSON transport reply once. Mutations,
      // permission failures and malformed JSON contracts are never replayed.
      if (
        method !== "GET" ||
        !response.ok ||
        !(error instanceof ResponseFormatError) ||
        !["unexpected_content_type", "response: invalid JSON"].includes(
          error.issue,
        )
      )
        throw error;
      check();
      const retryUrl = new URL(request.url);
      retryUrl.searchParams.set(
        "_stisp_read",
        `${Date.now().toString(36)}-${++readRecoverySequence}`,
      );
      const retry = new Request(retryUrl, init);
      response = await readAwareFetch(() => fetch(retry), method, request.url);
      check();
      if (!independent)
        observeResponseIdentity(response.headers.get("X-STISP-Session"));
      return await decode(response, retry.url);
    }
  } finally {
    cancellation.dispose();
  }
}

export async function requestEventStream(
  url: string,
  onEvent: (kind: string, data: unknown) => void,
  signal?: AbortSignal,
) {
  const epoch = browserSessionEpoch();
  const headers = new Headers({ Accept: "text/event-stream" });
  headers.set("Accept-Language", currentLocale());
  headers.set("X-Project-Id", getActiveProject());
  if (browserSessionFamily())
    headers.set("X-STISP-Session", browserSessionFamily());
  const entry = typeof document === "undefined" ? "" : moduleEntry(document);
  if (entry) headers.set("X-App-Entry", entry);
  const cancellation = combineAbortSignals([
    projectSignal(),
    browserSessionSignal(),
    ...(signal ? [signal] : []),
  ]);
  let streamedResponse: Response | undefined;
  const check = () => {
    cancellation.signal.throwIfAborted();
    if (epoch !== browserSessionEpoch())
      throw new DOMException("登录状态已变化", "AbortError");
  };
  try {
    await refreshBrowserSession();
    check();
    const send = () =>
      fetch(
        new Request(url, {
          headers,
          credentials: "include",
          signal: cancellation.signal,
        }),
      );
    let response = await readAwareFetch(send, "GET", url);
    streamedResponse = response;
    check();
    noteApiResponse(response);
    observeResponseIdentity(response.headers.get("X-STISP-Session"));
    if (response.status === 401 && (await refreshBrowserSession(true))) {
      check();
      response = await readAwareFetch(send, "GET", url);
      streamedResponse = response;
    }
    check();
    noteApiResponse(response);
    observeResponseIdentity(response.headers.get("X-STISP-Session"));
    if (!response.ok) {
      const data = await parseResponseBody(response);
      check();
      notifyAuthorizationFailure(response.status, url);
      throw new ApiError(
        errorMessage(data, response.status),
        response.status,
        data,
      );
    }
    await consumeServerEvents(
      response,
      (kind, value) => {
        check();
        onEvent(kind, value);
      },
      cancellation.signal,
    );
  } finally {
    await streamedResponse?.body?.cancel().catch(() => {});
    cancellation.dispose();
  }
}

interface FormRequestOptions {
  onUploadProgress?: (percent: number) => void;
  projectTagId?: number;
}

export async function requestForm<T>(
  url: string,
  formData: FormData,
  options: FormRequestOptions = {},
): Promise<T> {
  if (options.onUploadProgress) {
    resourceReads.invalidate();
    return requestFormWithUploadProgress<T>(url, formData, options);
  }
  const headers = new Headers();
  headers.set("Accept-Language", currentLocale());
  const entry = typeof document === "undefined" ? "" : moduleEntry(document);
  if (entry) headers.set("X-App-Entry", entry);
  headers.set(
    "X-Project-Id",
    String(options.projectTagId ?? getActiveProject()),
  );
  headers.set("X-CSRFToken", getCookie("csrftoken") ?? "");
  if (browserSessionFamily())
    headers.set("X-STISP-Session", browserSessionFamily());
  const cancellation = combineAbortSignals([
    projectSignal(),
    browserSessionSignal(),
  ]);
  const signal = cancellation.signal;
  const check = requestScope();
  const epoch = browserSessionEpoch();
  try {
    await refreshBrowserSession();
    if (epoch !== browserSessionEpoch())
      throw new DOMException("登录状态已变化，已取消旧请求", "AbortError");
    const response = await readAwareFetch(
      () =>
        fetch(
          new Request(url, {
            method: "POST",
            signal,
            credentials: "include",
            headers,
            body: formData,
          }),
        ),
      "POST",
      url,
    );
    check();
    observeResponseIdentity(response.headers.get("X-STISP-Session"));
    let data: unknown;
    try {
      data = await parseResponseBody(response);
    } catch (error) {
      check();
      if (isAbortError(error)) throw error;
      recordResponseDiagnostic(url, response, undefined, "invalid_json");
      throw new ResponseFormatError(
        "upload.invalid_json",
        "上传接口返回内容异常，请重试。",
      );
    }
    check();
    if (!response.ok) {
      notifyAuthorizationFailure(response.status, response.url || url);
      throw new ApiError(
        errorMessage(data, response.status),
        response.status,
        data,
      );
    }
    if (!jsonContentType(response.headers.get("Content-Type"))) {
      recordResponseDiagnostic(url, response, data, "unexpected_content_type");
      throw new ResponseFormatError(
        "upload.contentType",
        "上传接口返回了非JSON内容，请重试。",
      );
    }
    validateApiContract(url, data, "POST");
    return data as T;
  } finally {
    cancellation.dispose();
  }
}

async function requestFormWithUploadProgress<T>(
  url: string,
  formData: FormData,
  options: FormRequestOptions,
): Promise<T> {
  const group = combineAbortSignals([projectSignal(), browserSessionSignal()]);
  const signal = group.signal;
  const check = requestScope();
  const selectedProject = options.projectTagId ?? getActiveProject();
  const epoch = browserSessionEpoch();
  try {
    await refreshBrowserSession();
    if (epoch !== browserSessionEpoch())
      throw new DOMException("登录状态已变化，已取消旧请求", "AbortError");
    signal.throwIfAborted();
  } catch (error) {
    group.dispose();
    throw error;
  }
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    const abort = () => xhr.abort();
    signal.addEventListener("abort", abort, { once: true });
    xhr.addEventListener(
      "loadend",
      () => {
        resourceReads.invalidate();
        signal.removeEventListener("abort", abort);
        group.dispose();
      },
      { once: true },
    );
    xhr.setRequestHeader("Accept-Language", currentLocale());
    xhr.setRequestHeader("X-Project-Id", String(selectedProject));
    if (browserSessionFamily())
      xhr.setRequestHeader("X-STISP-Session", browserSessionFamily());
    xhr.withCredentials = true;
    xhr.setRequestHeader("X-CSRFToken", getCookie("csrftoken") ?? "");

    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable || event.total <= 0) {
        return;
      }
      options.onUploadProgress?.(
        Math.min(99, Math.round((event.loaded / event.total) * 100)),
      );
    };

    xhr.onerror = () => {
      reject(new ApiError("网络请求失败", xhr.status || 0));
    };
    xhr.onabort = () =>
      reject(signal.reason ?? new DOMException("请求已取消", "AbortError"));

    xhr.onload = () => {
      try {
        check();
        observeResponseIdentity(xhr.getResponseHeader("X-STISP-Session"));
      } catch (error) {
        reject(error);
        return;
      }
      const data = parseXhrBody(xhr);
      if (xhr.status < 200 || xhr.status >= 300) {
        notifyAuthorizationFailure(xhr.status, url);
        reject(new ApiError(errorMessage(data, xhr.status), xhr.status, data));
        return;
      }
      try {
        if (!jsonContentType(xhr.getResponseHeader("Content-Type")))
          throw new ResponseFormatError(
            "upload.contentType",
            "上传接口返回了非JSON内容，请重试。",
          );
        validateApiContract(url, data, "POST");
      } catch (error) {
        reject(error);
        return;
      }
      options.onUploadProgress?.(100);
      resolve(data as T);
    };

    xhr.send(formData);
  });
}

function parseXhrBody(xhr: XMLHttpRequest) {
  if (xhr.status === 204 || !xhr.responseText) {
    return undefined;
  }
  const contentType = xhr.getResponseHeader("Content-Type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      return JSON.parse(xhr.responseText);
    } catch {
      return xhr.responseText;
    }
  }
  return xhr.responseText;
}

async function parseResponseBody(response: Response) {
  noteApiResponse(response);
  if (response.status === 204) {
    return undefined;
  }
  const contentType = response.headers.get("Content-Type") ?? "";
  if (contentType.includes("application/json")) {
    return response.json();
  }
  return response.text();
}

type ForbiddenHandler = () => void | Promise<void>;
let onForbiddenHandler: ForbiddenHandler | null = null;
let authorizationRefreshInFlight = false;

const EXPECTED_UNAUTHENTICATED_PATHS = new Set([
  "/api/auth/csrf/",
  "/api/auth/me/",
  "/api/auth/login/",
  "/api/auth/guest-login/",
  "/api/auth/register/",
  "/api/auth/logout/",
]);

function notifyAuthorizationFailure(status: number, url?: string) {
  if (!onForbiddenHandler || (status !== 401 && status !== 403)) {
    return;
  }
  if (status === 401 && isExpectedUnauthenticatedRequest(url)) {
    return;
  }
  if (authorizationRefreshInFlight) {
    return;
  }
  authorizationRefreshInFlight = true;
  try {
    void Promise.resolve(onForbiddenHandler())
      .catch(() => undefined)
      .finally(() => {
        authorizationRefreshInFlight = false;
      });
  } catch {
    authorizationRefreshInFlight = false;
  }
}

function isExpectedUnauthenticatedRequest(url?: string) {
  if (!url) {
    return false;
  }
  try {
    return EXPECTED_UNAUTHENTICATED_PATHS.has(
      new URL(url, window.location.origin).pathname,
    );
  } catch {
    return false;
  }
}

export function registerForbiddenHandler(handler: ForbiddenHandler) {
  onForbiddenHandler = handler;
}

export function unregisterForbiddenHandler() {
  onForbiddenHandler = null;
  authorizationRefreshInFlight = false;
}

let pendingLogout: Promise<{ detail: string }> | null = null;

async function finishPreviousLogout() {
  // An earlier logout response may clear cookies; finish it before signing in.
  await pendingLogout?.catch(() => undefined);
}

export const api = {
  bootstrap: () => requestJson<Bootstrap>("/api/bootstrap/"),
  loginOverview: () => unwrap<LoginOverviewResponse>(sdk.getLoginOverview()),
  csrf: () => requestJson<{ detail: string }>("/api/auth/csrf/"),
  me: async () => {
    if (!(await resumeBrowserSession()))
      throw new ApiError(i18n.t("errors.unauthorized"), 401);
    return requestJson<MeResponse>("/api/auth/me/");
  },
  login: async (username: string, password: string, remember = false) => {
    await finishPreviousLogout();
    const response = await requestJson<{ user: User }>("/api/auth/login/", {
      method: "POST",
      body: { username, password, remember },
    });
    await startBrowserSession();
    return response;
  },
  guestLogin: async () => {
    await finishPreviousLogout();
    const response = await requestJson<{ user: User }>(
      "/api/auth/guest-login/",
      { method: "POST" },
    );
    await startBrowserSession();
    return response;
  },
  register: async (payload: RegisterRequest) => {
    await finishPreviousLogout();
    const response = await unwrap<RegisterResponse>(
      sdk.register({ body: payload }),
    );
    await startBrowserSession();
    return response;
  },
  logout: async () => {
    endBrowserSession(true, "logout");
    if (pendingLogout) return pendingLogout;
    const cancellation = new AbortController();
    const timeout = window.setTimeout(() => {
      cancellation.abort(new Error("退出确认超时，当前页面已退出"));
    }, 10_000);
    const operation = requestJson<{ detail: string }>("/api/auth/logout/", {
      method: "POST",
      signal: cancellation.signal,
    });
    pendingLogout = operation;
    try {
      return await operation;
    } finally {
      window.clearTimeout(timeout);
      if (pendingLogout === operation) pendingLogout = null;
    }
  },
  adminProfile: () => unwrap<AdminProfile>(sdk.getAdminProfile()),
  updateAdminProfile: (payload: AdminProfileUpdate) =>
    unwrap<AdminProfile>(sdk.updateAdminProfile({ body: payload })),
  updateAdminProfilePermissions: (payload: AdminProfilePermissionsUpdate) =>
    unwrap<AdminProfile>(sdk.updateAdminProfilePermissions({ body: payload })),
  updateAdminProfilePassword: (payload: AdminProfilePasswordUpdate) =>
    unwrap<{ detail: string }>(
      sdk.updateAdminProfilePassword({ body: payload }),
    ),
  adminOperationLogs: (filters: AdminOperationLogQuery = {}) =>
    unwrap<PaginatedListResponse<AdminOperationLog>>(
      sdk.listAdminOperationLogs({ query: filters }),
    ),
  adminSystemLogs: (filters: AdminSystemLogQuery = {}) =>
    unwrap<AdminSystemLog>(sdk.listAdminSystemLogs({ query: filters })),
  adminDashboard: (
    period: "day" | "week" | "month" = "day",
    options: RequestLifecycleOptions = {},
  ) =>
    unwrap<AdminDashboard>(
      sdk.getAdminDashboard({ query: { period }, signal: options.signal }),
    ),
  adminDashboardServer: (options: RequestLifecycleOptions = {}) =>
    unwrap<AdminDashboardServer>(
      sdk.getAdminDashboardServer({ signal: options.signal }),
    ),
  adminUsers: () => unwrap<ListResponse<User>>(sdk.listUsers()),
  roleApplications: (status?: RoleApplicationStatus) =>
    unwrap<RoleApplicationListResponse>(
      sdk.listRoleApplications({ query: status ? { status } : {} }),
    ),
  reviewRoleApplication: (
    applicationId: number,
    payload: RoleApplicationReviewRequest,
  ) =>
    unwrap<RoleApplicationListItem>(
      sdk.reviewRoleApplication({
        path: { applicationId },
        body: payload,
      }),
    ),
  createAdminUser: (payload: UserCreateRequest) =>
    unwrap<UserCreateResponse>(sdk.createUser({ body: payload })),
  updateAdminUserGroups: (userId: number, payload: UserGroupUpdateRequest) =>
    unwrap<User>(sdk.updateUserGroups({ path: { userId }, body: payload })),
  updateAdminUserPermissions: (
    userId: number,
    payload: UserPermissionUpdateRequest,
  ) =>
    unwrap<User>(
      sdk.updateUserPermissions({ path: { userId }, body: payload }),
    ),
  updateAdminUser: (userId: number, payload: UserUpdateRequest) =>
    unwrap<User>(sdk.updateUserOrDelete({ path: { userId }, body: payload })),
  resetAdminUserPassword: (userId: number) =>
    unwrap<UserPasswordResetResponse>(
      sdk.resetUserPassword({ path: { userId } }),
    ),
  deleteAdminUser: (userId: number) =>
    unwrap<{ detail: string }>(
      sdk.updateUserOrDelete({
        path: { userId },
        body: { action: "delete" },
      }),
    ),
  adminGroups: () => unwrap<GroupListResponse>(sdk.listGroups()),
  createAdminGroup: (payload: GroupCreateRequest) =>
    unwrap<Group>(sdk.createGroup({ body: payload })),
  updateAdminGroup: (groupId: number, payload: GroupUpdateRequest) =>
    unwrap<Group>(
      sdk.updateOrDeleteGroup({ path: { groupId }, body: payload }),
    ),
  deleteAdminGroup: (groupId: number) =>
    unwrap<{ detail: string }>(
      sdk.updateOrDeleteGroup({
        path: { groupId },
        body: { action: "delete" },
      }),
    ),
  adminSettings: () => unwrap<AdminSettings>(sdk.getAdminSettings()),
  updateAdminSettings: (payload: AdminSettingsUpdate) =>
    unwrap<AdminSettings>(sdk.updateAdminSettings({ body: payload })),
  adminBackupOverview: (options: RequestLifecycleOptions = {}) =>
    unwrap<AdminBackupOverview>(
      sdk.getAdminBackupOverview({ signal: options.signal }),
    ),
  adminBackupSettings: () =>
    unwrap<AdminBackupSettings>(sdk.getAdminBackupSettings()),
  updateAdminBackupSettings: (payload: AdminBackupSettingsUpdate) =>
    unwrap<AdminBackupSettings>(
      sdk.updateAdminBackupSettings({ body: payload }),
    ),
  testAdminBackupTarget: (payload: AdminBackupTargetTestPayload) =>
    unwrap<AdminBackupTargetTestResult>(
      sdk.testAdminBackupTarget({ body: payload }),
    ),
  adminBackupRuns: (
    filters: AdminBackupRunFilters = {},
    options: RequestLifecycleOptions = {},
  ) =>
    unwrap<PaginatedListResponse<AdminBackupRun>>(
      sdk.listAdminBackupRuns({ query: filters, signal: options.signal }),
    ),
  createAdminBackupRun: (payload: AdminBackupRunCreate) =>
    unwrap<AdminBackupRun>(sdk.createAdminBackupRun({ body: payload })),
  adminBackupRun: (runId: number, options: RequestLifecycleOptions = {}) =>
    unwrap<AdminBackupRun>(
      sdk.getAdminBackupRun({ path: { runId }, signal: options.signal }),
    ),
  downloadAdminBackupRun: (runId: number) =>
    unwrapBlob(
      sdk.downloadAdminBackupRun({
        path: { runId },
        parseAs: "blob",
      }),
    ),
  dataSchemaSummary: () =>
    unwrap<DataSchemaSummary>(sdk.getDataSchemaSummary()),
  germplasmAccessions: (filters: GermplasmAccessionFilters = {}) =>
    unwrap<GermplasmAccessionList>(
      sdk.listGermplasmAccessions({ query: filters }),
    ),
  adminDataResources: (filters: AdminDataResourceFilters = {}) =>
    unwrap<AdminDataResourceList>(
      sdk.listAdminDataResources({ query: filters }),
    ),
  updateAdminDataResource: (
    resourceId: number,
    payload: AdminDataResourceUpdate,
  ) =>
    unwrap<AdminDataResource | { detail: string }>(
      sdk.updateAdminDataResource({
        path: { id: resourceId },
        body: payload,
      }),
    ),
  createAdminDataResourceGroup: (payload: AdminDataResourceGroupUpdate) =>
    unwrap<AdminDataResourceGroup>(
      sdk.createAdminDataResourceGroup({
        body: payload,
      }),
    ),
  updateAdminDataResourceGroup: (
    groupId: number,
    payload: AdminDataResourceGroupUpdate,
  ) =>
    unwrap<AdminDataResourceGroup | { detail: string }>(
      sdk.updateAdminDataResourceGroup({
        path: { groupId },
        body: payload,
      }),
    ),
  exportAdminDataResources: (filters: AdminDataResourceExportFilters) =>
    unwrapBlob(
      sdk.exportAdminDataResources({
        query: filters,
        parseAs: "blob",
      }),
    ),
  adminWorkspaces: (filters: AdminWorkspaceFilters = {}) =>
    unwrap<AdminWorkspaceList>(sdk.listAdminWorkspaces({ query: filters })),
  updateAdminWorkspace: (workspaceId: number, payload: AdminWorkspaceUpdate) =>
    unwrap<AdminWorkspaceScene | WorkspaceDeletionResponse>(
      sdk.updateAdminWorkspace({
        path: { workspaceId },
        body: payload,
      }),
    ),
  catalogs: () => unwrap<ListResponse<DataCatalog>>(sdk.getDirectories()),
  resources: (filters: ResourceFilters = {}) =>
    unwrap<ListResponse<ResourceListItem>>(
      sdk.getResources({ query: filters }),
    ),
  previewResourceDeletion: (
    payload: ResourceDeletePreviewRequest,
    projectTagId: string = getActiveProject(),
  ) =>
    unwrap<ResourceDeletePreviewResponse>(
      sdk.previewResourceDeletion({
        body: payload,
        headers: { "X-Project-Id": Number(projectTagId) },
      }),
    ),
  deleteResources: (
    payload: ResourceBulkDeleteRequest,
    projectTagId: string = getActiveProject(),
  ) =>
    unwrap<ResourceBulkDeleteResponse>(
      sdk.bulkDeleteResources({
        body: payload,
        headers: { "X-Project-Id": Number(projectTagId) },
      }),
    ),
  scanCatalogSources: () =>
    unwrap<ListResponse<ResourceListItem> & { count: number }>(
      sdk.scanCatalogSources(),
    ),
  workspaces: (
    query: {
      kind?: WorkspaceSceneKind;
      q?: string;
      limit?: number;
      offset?: number;
    } = {},
  ) => unwrap<WorkspaceSceneListResponse>(sdk.listCatalogWorkspaces({ query })),
  createWorkspace: (payload: WorkspaceSceneCreateRequest) =>
    unwrap<WorkspaceScene>(sdk.createCatalogWorkspace({ body: payload })),
  workspace: (workspaceId: number) =>
    unwrap<WorkspaceScene>(sdk.getCatalogWorkspace({ path: { workspaceId } })),
  updateWorkspace: (
    workspaceId: number,
    payload: WorkspaceSceneUpdateRequest,
  ) =>
    unwrap<WorkspaceScene | { detail: string }>(
      sdk.updateCatalogWorkspace({
        path: { workspaceId },
        body: payload,
      }),
    ),
  deleteWorkspace: (workspaceId: number) =>
    unwrap<WorkspaceDeletionResponse>(
      sdk.updateCatalogWorkspace({
        path: { workspaceId },
        body: { action: "delete" },
      }),
    ),
  mapCompositions: (
    filters: {
      projectId?: number;
      status?: MapComposition["status"];
    } = {},
  ) =>
    unwrap<MapCompositionListResponse>(
      sdk.listMapCompositions({ query: filters }),
    ),
  resultArtifacts: (
    filters: {
      q?: string;
      sourceType?: ResultArtifactSourceType;
      resultType?: ResultArtifactType;
      categoryCode?: string;
    } = {},
  ) =>
    unwrap<ResultArtifactListResponse>(
      sdk.listResultArtifacts({ query: filters }),
    ),
  createResultArtifact: (
    file: File,
    payload: ResultArtifactCreatePayload,
    projectTagId: number = 1,
  ) =>
    unwrap<ResultArtifact>(
      sdk.createResultArtifact({
        headers: { "X-Project-Id": String(projectTagId) },
        body: { file, payload: JSON.stringify(payload) },
      }),
    ),
  resultArtifact: (resultId: number) =>
    unwrap<ResultArtifact>(sdk.getResultArtifact({ path: { resultId } })),
  updateResultArtifact: (
    resultId: number,
    payload: ResultArtifactUpdateRequest,
  ) =>
    unwrap<ResultArtifact | ResultArtifactDeleteResponse>(
      sdk.updateResultArtifact({ path: { resultId }, body: payload }),
    ),
  downloadResultArtifact: (
    resultId: number,
    variant: "artifact" | "preview" = "artifact",
  ) =>
    unwrapBlob(
      sdk.downloadResultArtifact({
        path: { resultId },
        query: { variant },
        parseAs: "blob",
      }),
    ),
  createMapComposition: (payload: MapCompositionCreateRequest) =>
    unwrap<MapComposition>(sdk.createMapComposition({ body: payload })),
  mapComposition: (compositionId: number) =>
    unwrap<MapComposition>(sdk.getMapComposition({ path: { compositionId } })),
  updateMapComposition: (
    compositionId: number,
    payload: MapCompositionUpdateRequest,
  ) =>
    unwrap<MapComposition | { detail: string }>(
      sdk.updateMapComposition({
        path: { compositionId },
        body: payload,
      }),
    ),
  deleteMapComposition: (compositionId: number) =>
    unwrap<MapCompositionDeleteResponse>(
      sdk.updateMapComposition({
        path: { compositionId },
        body: { action: "delete" },
      }),
    ),
  publishMapComposition: (
    compositionId: number,
    payload: MapCompositionPublishRequest,
  ) =>
    unwrap<MapComposition>(
      sdk.publishMapComposition({
        path: { compositionId },
        body: payload,
      }),
    ),
  unpublishMapComposition: (compositionId: number) =>
    unwrap<MapComposition>(
      sdk.unpublishMapComposition({ path: { compositionId } }),
    ),
  restoreMapCompositionProject: (
    compositionId: number,
    payload: MapCompositionRestoreProjectRequest,
  ) =>
    unwrap<MapCompositionRestoreProjectResponse>(
      sdk.restoreMapCompositionProject({
        path: { compositionId },
        body: payload,
      }),
    ),
  createMapCompositionVersion: (
    compositionId: number,
    image: Blob,
    payload: MapCompositionVersionCreatePayload,
  ) =>
    unwrap<MapCompositionVersion>(
      sdk.createMapCompositionVersion({
        path: { compositionId },
        body: { image, payload: JSON.stringify(payload) },
      }),
    ),
  downloadMapCompositionVersion: (
    compositionId: number,
    versionNumber: number,
    variant: "artifact" | "preview" = "artifact",
  ) =>
    unwrapBlob(
      sdk.downloadMapCompositionVersion({
        path: { compositionId, versionNumber },
        query: { variant },
        parseAs: "blob",
      }),
    ),
  importPreview: (
    file: File,
    sheetName?: string | null,
    projectTagId: number = 1,
  ) => {
    const formData = new FormData();
    formData.append("file", file);
    if (sheetName) {
      formData.append("sheetName", sheetName);
    }
    return requestForm<ImportPreview>(
      "/api/catalog/import/preview/",
      formData,
      { projectTagId },
    );
  },
  importCommit: (
    file: File,
    payload: ImportCommitPayload,
    projectTagId: number = 1,
  ) =>
    unwrap<ImportCommitResult>(
      sdk.importCommit({
        body: { file, payload: JSON.stringify(payload) },
        headers: { "X-Project-Id": String(projectTagId) },
      }),
    ),
  importValidate: (
    file: File,
    payload: ImportValidatePayload,
    projectTagId: number = 1,
  ) =>
    unwrap<ImportValidateResult>(
      sdk.importValidate({
        body: { file, payload: JSON.stringify(payload) },
        headers: { "X-Project-Id": String(projectTagId) },
      }),
    ),
  previewVectorImport: (
    file: File,
    encoding?: string | null,
    projectTagId: number = 1,
  ) =>
    unwrap<VectorImportPreview>(
      sdk.previewVectorImport({
        headers: { "X-Project-Id": String(projectTagId) },
        body: { file, encoding: encoding?.trim() || undefined },
      }),
    ),
  validateVectorImport: (
    file: File,
    payload: VectorImportValidatePayload,
    projectTagId: number = 1,
  ) =>
    unwrap<VectorImportValidateResult>(
      sdk.validateVectorImport({
        headers: { "X-Project-Id": String(projectTagId) },
        body: { file, payload: JSON.stringify(payload) },
      }),
    ),
  commitVectorImport: (
    file: File,
    payload: VectorImportCommitPayload,
    projectTagId: number = 1,
  ) =>
    unwrap<VectorImportCommitResult>(
      sdk.commitVectorImport({
        headers: { "X-Project-Id": String(projectTagId) },
        body: { file, payload: JSON.stringify(payload) },
      }),
    ),
  previewRasterImport: (
    files: File[],
    primaryFileName?: string,
    projectTagId: number = 1,
  ) => {
    const formData = new FormData();
    files.forEach((file) => formData.append("files", file));
    if (primaryFileName) {
      formData.append("primaryFileName", primaryFileName);
    }
    return requestForm<RasterImportPreview>(
      "/api/raster/import/preview/",
      formData,
      { projectTagId },
    );
  },
  importRaster: (
    fileOrFiles: File | File[],
    payloadOrName: RasterImportCommitPayload | string,
    onUploadProgress?: (percent: number) => void,
    projectTagId: number = 1,
  ) => {
    const formData = new FormData();
    const files = Array.isArray(fileOrFiles) ? fileOrFiles : [fileOrFiles];
    files.forEach((file) => formData.append("files", file));
    if (typeof payloadOrName === "string") {
      if (payloadOrName.trim()) {
        formData.append("name", payloadOrName.trim());
      }
    } else {
      formData.append("payload", JSON.stringify(payloadOrName));
    }
    return requestForm<RasterJob>("/api/raster/import/", formData, {
      onUploadProgress,
      projectTagId,
    });
  },
  resourceProfile: (
    resource: ResourceListItem,
    options: RequestLifecycleOptions = {},
  ) => {
    const id = resource.id;
    const generation = resourceReads.revision;
    const scope = resourceReadScope(resource);
    return shareResourceRead(
      "profile",
      resource,
      {},
      (signal, locale) =>
        unwrap<DataResourceProfile>(
          sdk.getResourceProfile({
            path: { id },
            signal,
            headers: { "Accept-Language": locale },
          }),
        ),
      options.signal,
    ).then((profile) => {
      if (profile.vectorTiles)
        resourceReads.markVerified(profile.vectorTiles, scope, generation);
      else resourceReads.markAbsent(scope, generation);
      return profile;
    });
  },
  resourceVisualizationSummary: (
    resource: ResourceListItem,
    params: { topN?: number; histogramBins?: number } = {},
  ) => {
    const id = resource.id;
    const query = { ...params };
    return shareResourceRead(
      "visualization-summary",
      resource,
      query,
      (signal, locale) =>
        unwrap<ResourceVisualizationSummary>(
          sdk.getResourceVisualizationSummary({
            path: { id },
            query,
            signal,
            headers: { "Accept-Language": locale },
          }),
        ),
    );
  },
  nonGeoAnalysis: (resourceId: number) =>
    requestJson<NonGeoAnalytics>(
      `/api/catalog/resources/${resourceId}/nongeo-analysis/`,
    ),
  nonGeoQuery: (
    resourceId: number,
    payload: NonGeoTableQueryPayload = {},
    signal?: AbortSignal,
  ) =>
    requestJson<NonGeoTableQueryResult>(
      `/api/catalog/resources/${resourceId}/nongeo-query/`,
      { method: "POST", body: payload, signal },
    ),
  queryResource: (
    resource: ResourceListItem,
    payload: ResourceQueryPayload,
    signal?: AbortSignal,
  ) => {
    const id = resource.id;
    const body = payload.displayGeometry ? structuredClone(payload) : payload;
    const cancellation = combineAbortSignals(
      signal ? [projectSignal(), signal] : [projectSignal()],
    );
    const request = () =>
      unwrap<ResourceQueryResult>(
        sdk.queryResource({
          path: { id },
          body,
          signal: cancellation.signal,
        }),
      );
    return (
      payload.displayGeometry
        ? shareResourceRead(
            "display-query",
            resource,
            body,
            (signal, locale) =>
              runMapDisplayQuery(
                () =>
                  unwrap<ResourceQueryResult>(
                    sdk.queryResource({
                      path: { id },
                      body,
                      signal,
                      headers: { "Accept-Language": locale },
                    }),
                  ),
                signal,
              ),
            cancellation.signal,
          )
        : request()
    ).finally(cancellation.dispose);
  },
  exportLayers: (payload: ExportLayersPayload) =>
    unwrapBlob(sdk.exportLayers({ body: payload, parseAs: "blob" })),
  exportLayersAsync: (payload: ExportLayersPayload) =>
    unwrap<RasterJob>(sdk.exportLayersAsync({ body: payload })),
  downloadExport: (jobId: string) =>
    unwrapBlob(
      sdk.downloadExport({
        path: { job_id: jobId },
        parseAs: "blob",
      }),
    ),
  layers: () => unwrap<ListResponse<MapLayerListItem>>(sdk.getLayers()),
  search: (query: string) =>
    unwrap<SearchResult>(sdk.search({ query: { q: query } })),
  renderRaster: (
    layerId: number,
    rulesMode: "default" | "custom" = "default",
    rules?: Record<string, unknown>,
  ) =>
    unwrap<RasterRenderResult>(
      sdk.renderRaster({ body: { layerId, rulesMode, rules } }),
    ),
  renderRasterAsync: (
    payload: {
      layerId?: number | null;
      datasetId?: number | null;
      styleHash?: string;
      rules?: Record<string, unknown>;
      rulesMode?: "default" | "custom";
    },
    options: RequestLifecycleOptions = {},
  ) =>
    unwrap<RasterJob>(
      sdk.renderRasterAsync({ body: payload, signal: options.signal }),
    ),
  monitoringSourcePreviewImage: (
    jobId: string,
    options: { signal?: AbortSignal } = {},
  ) =>
    unwrapBlob(
      sdk.getMonitoringSourcePreviewImage({
        headers: { "X-Project-Id": Number(getActiveProject()) },
        path: { jobId },
        parseAs: "blob",
        signal: options.signal,
      }),
    ),
  rasterJob: (
    jobId: string,
    options: RequestLifecycleOptions & { projectTagId?: number } = {},
  ) =>
    requestJson<RasterJob>(`/api/raster/jobs/${encodeURIComponent(jobId)}/`, {
      projectTagId: options.projectTagId?.toString(),
      signal: options.signal,
    }),
  classifyRasterUniqueValues: (datasetId: number, band: number) =>
    unwrap<RasterUniqueValuesResult>(
      sdk.getUniqueValues({ body: { datasetId, band } }),
    ),
  scanRasterSources: () => unwrap<RasterJob>(sdk.scanRasterSources()),
};

export { ApiError };
