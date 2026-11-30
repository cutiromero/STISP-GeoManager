"""Project-authenticated browser access to Hermes's native API."""

from functools import wraps
import hashlib
import re
from time import monotonic
from urllib.parse import urlencode

from django.conf import settings
from django.core.exceptions import PermissionDenied
from django.http import HttpResponse, JsonResponse, StreamingHttpResponse
from django.utils import timezone

from apps.projects.context import project_scope
from . import hermes_gateway as gateway
from .hermes_research import tool_allowed
from .hermes_service import reasoning_efforts
from .hermes_tools import TOOLS, project_tools, reauthorize_transcript
from .models import HermesSession
from .policy import allowed, policy, require_access
from .run_stream import StreamDenied, live_browser_user
from .http import ApiProblem, body, endpoint

TERMINAL = {"completed", "failed", "cancelled", "interrupted"}
SESSION_MODES = ("chat", "agent")
MAX_INPUT = 12000
WEB_PREFIX = "/api/agent/hermes"
WEB_ENDPOINTS = {
    "/v1/capabilities",
    "/v1/skills",
    "/v1/toolsets",
    "/v1/runs",
    "/v1/runs/{run_id}",
    "/v1/runs/{run_id}/events",
    "/v1/runs/{run_id}/stop",
    "/v1/runs/{run_id}/resolve-unknown",
    "/v1/runs/{run_id}/clarify",
    "/v1/runs/{run_id}/approval",
    "/api/sessions",
    "/api/sessions/{session_id}",
    "/api/sessions/{session_id}/messages",
}


def browser(methods):
    def decorate(view):
        @endpoint(methods, require_project=True)
        @wraps(view)
        def handle(request, *args, **kwargs):
            if not gateway.gateway_key():
                raise ApiProblem("Hermes 网页入口未开启", 404)
            if not request.user.is_authenticated:
                raise ApiProblem("请先登录", 401)
            try:
                return view(request, *args, **kwargs)
            except gateway.GatewayError as exc:
                return JsonResponse(exc.payload, status=exc.status)

        return handle

    return decorate


def _mode(value):
    if value not in SESSION_MODES:
        raise ApiProblem("Hermes 会话模式无效")
    return value


def _session(user, session_id):
    identity = gateway.session_identity(session_id)
    session = (
        HermesSession.objects.filter(pk=identity, owner=user).first()
        if identity
        else None
    )
    if session is None:
        raise ApiProblem("Hermes 会话不存在", 404)
    require_access(user, session.mode)
    return session


def _session_value(session):
    return {
        "id": gateway.platform_session_id(session.pk),
        "title": session.title,
        "source": "api_server",
        "last_active": session.updated_at.timestamp(),
        "last_run_id": session.last_run_id or None,
        "internet_enabled": session.internet_enabled,
    }


def _require_any(user):
    permissions = policy()
    modes = [mode for mode in SESSION_MODES if allowed(user, mode, permissions)]
    if not modes:
        raise PermissionDenied("Hermes 智能体未对当前账号开放")
    return modes, permissions


@browser(["GET"])
def capabilities(request):
    modes, permissions = _require_any(request.user)
    result = gateway.request("GET", "/v1/capabilities")
    result["session_modes"] = modes
    result["public_web_enabled"] = permissions.get("internetEnabled", False)
    result["reasoning_efforts"] = reasoning_efforts(settings.PROJECT_CONFIG)
    result["auth"] = {"type": "session", "required": True}
    result["endpoints"] = {
        name: {**route, "path": WEB_PREFIX + route["path"]}
        for name, route in result.get("endpoints", {}).items()
        if route.get("path") in WEB_ENDPOINTS
        and (
            route["path"] != "/api/sessions/{session_id}"
            or route.get("method") in {"DELETE", "PATCH"}
        )
    }
    result["endpoints"]["run_clarify"] = {
        "method": "POST",
        "path": f"{WEB_PREFIX}/v1/runs/{{run_id}}/clarify",
    }
    return JsonResponse(result)


@browser(["GET"])
def discovery(request, kind):
    modes, permissions = _require_any(request.user)
    result = gateway.request("GET", f"/v1/{kind}")
    if kind == "toolsets":
        platform_tools = TOOLS | project_tools()
        web_allowed = permissions.get("internetEnabled", False)
        for toolset in result.get("data", []):
            if toolset["name"] == "web" and not web_allowed:
                toolset["enabled"] = False
            toolset["tools"] = [
                name
                for name in toolset.get("tools", [])
                if name != "skill_manage"
                and (
                    name not in platform_tools
                    or (
                        "agent" in modes
                        and tool_allowed(name, request.user, permissions)
                    )
                )
            ]
    return JsonResponse(result)


@browser(["GET", "POST"])
def sessions(request):
    if request.method == "GET":
        mode = _mode(request.GET.get("mode", "agent"))
        require_access(request.user, mode)
        limit = min(max(int(request.GET.get("limit", "50")), 1), 200)
        offset = min(max(int(request.GET.get("offset", "0")), 0), 1000000)
        rows = list(
            HermesSession.objects.filter(owner=request.user, mode=mode).order_by(
                "-updated_at", "id"
            )[offset : offset + limit + 1]
        )
        return JsonResponse(
            {
                "object": "list",
                "data": [_session_value(row) for row in rows[:limit]],
                "limit": limit,
                "offset": offset,
                "has_more": len(rows) > limit,
            }
        )
    value = body(request, {"title", "mode", "internet_enabled"})
    mode = _mode(value.get("mode", "agent"))
    require_access(request.user, mode)
    title = value.get("title", "新会话")
    if not isinstance(title, str) or not 1 <= len(title.strip()) <= 120:
        raise ApiProblem("会话标题须为 1 至 120 字")
    internet = _web_preference(request.user, mode, value.get("internet_enabled", False))
    session = HermesSession(
        owner=request.user, mode=mode, title=title.strip(), internet_enabled=internet
    )
    session_id = gateway.platform_session_id(session.pk)
    # Session titles can contain project data and remain in the platform database.
    gateway.request("POST", "/api/sessions", payload={"id": session_id})
    session.save()
    return JsonResponse(
        {"object": "hermes.session", "session": _session_value(session)}, status=201
    )


def _web_preference(user, mode, value):
    if type(value) is not bool:
        raise ApiProblem("联网设置须为布尔值")
    if value and not require_access(user, mode).get("internetEnabled", False):
        raise PermissionDenied("当前会话不可开启联网检索")
    return value


@browser(["PATCH", "DELETE"])
def session_detail(request, session_id):
    session = _session(request.user, session_id)
    if request.method == "PATCH":
        value = body(request, {"internet_enabled"})
        session.internet_enabled = _web_preference(
            request.user, session.mode, value.get("internet_enabled")
        )
        session.save(update_fields=["internet_enabled"])
        return JsonResponse(
            {"object": "hermes.session", "session": _session_value(session)}
        )
    if session.last_run_id:
        try:
            state = gateway.request("GET", f"/v1/runs/{session.last_run_id}")
        except gateway.GatewayError as exc:
            if exc.status != 404:
                raise
        else:
            if state.get("status") not in TERMINAL:
                raise ApiProblem("请先停止会话中的运行", 409)
    try:
        gateway.request("DELETE", f"/api/sessions/{session_id}")
    except gateway.GatewayError as exc:
        if exc.status != 404:
            raise
    session.delete()
    return HttpResponse(status=204)


@browser(["GET"])
def messages(request, session_id):
    session = _session(request.user, session_id)
    reauthorize_transcript(session, request.user, policy())
    params = {"inline_images": "false", "include_compacted": "true"}
    if request.GET.get("latest") == "true":
        params.update({"order": "latest", "limit": "100"})
    query = urlencode(params)
    return JsonResponse(
        gateway.request("GET", f"/api/sessions/{session_id}/messages?{query}")
    )


@browser(["POST"])
def runs(request):
    value = body(request, {"input", "session_id", "reasoning_effort"})
    session_id = value.get("session_id")
    session = _session(request.user, session_id)
    reauthorize_transcript(session, request.user, policy())
    prompt = value.get("input")
    if not isinstance(prompt, str) or not 1 <= len(prompt.strip()) <= MAX_INPUT:
        raise ApiProblem(f"消息须为 1 至 {MAX_INPUT} 字")
    key = request.headers.get("Idempotency-Key", "")
    if not re.fullmatch(r"[!-~]{1,255}", key):
        raise ApiProblem("请输入有效的 Idempotency-Key")
    effort = value.get("reasoning_effort")
    if effort is not None and effort not in reasoning_efforts(settings.PROJECT_CONFIG):
        raise ApiProblem("请选择当前模型支持的思考强度")
    upstream_key = hashlib.sha256(f"{session_id}:{key}".encode()).hexdigest()
    result = gateway.request(
        "POST",
        "/v1/runs",
        payload={
            "input": prompt,
            "session_id": session_id,
            **({"model_options": {"reasoning_effort": effort}} if effort else {}),
        },
        headers={"Idempotency-Key": upstream_key},
    )
    run_id = result.get("run_id")
    if not isinstance(run_id, str) or not gateway.RUN_ID.fullmatch(run_id):
        raise ApiProblem("Hermes 未返回有效运行编号", 502)
    _remember_run(session, session_id, run_id, prompt, replayed=result.get("replayed"))
    response = JsonResponse(result, status=202)
    if result.get("replayed"):
        response["Idempotency-Replayed"] = "true"
    return response


def _remember_run(session, session_id, run_id, prompt, *, replayed):
    query = HermesSession.objects.filter(pk=session.pk)
    if replayed:
        if session.last_run_id == run_id:
            return
        if session.last_run_id:
            try:
                state = gateway.request("GET", f"/v1/runs/{run_id}")
            except gateway.GatewayError:
                return
            created = state.get("created_at")
            if (
                state.get("session_id") != session_id
                or type(created) not in (int, float)
                or not created > session.updated_at.timestamp()
            ):
                return
        query = query.filter(last_run_id=session.last_run_id)
    updates = {"last_run_id": run_id, "updated_at": timezone.now()}
    if not session.last_run_id and session.title == "新会话":
        updates["title"] = " ".join(prompt.split())[:60]
    query.update(**updates)


def _owned_run(user, run_id):
    result = gateway.request("GET", f"/v1/runs/{run_id}")
    session = _session(user, result.get("session_id"))
    reauthorize_transcript(session, user, policy())
    return result, session


@browser(["GET"])
def run_status(request, run_id):
    result, _ = _owned_run(request.user, run_id)
    return JsonResponse(result)


@browser(["POST"])
def run_control(request, run_id, action):
    _owned_run(request.user, run_id)
    identity = {"request_id", "execution_generation"}
    fields = {
        "stop": set(),
        "clarify": identity | {"answer"},
        "approval": identity | {"choice"},
        "resolve-unknown": {"admission_id", "execution_generation"},
    }
    value = body(request, fields[action]) if request.body else {}
    if action == "approval" and value.get("choice") not in {"once", "deny"}:
        raise ApiProblem("共享网页网关仅支持本次批准或拒绝")
    return JsonResponse(
        gateway.request("POST", f"/v1/runs/{run_id}/{action}", payload=value)
    )


@browser(["GET"])
def events(request, run_id):
    _, session = _owned_run(request.user, run_id)
    since = request.headers.get("Last-Event-ID", request.GET.get("last_seq", ""))
    if since and not re.fullmatch(r"-?\d{1,15}", since):
        raise ApiProblem("Hermes 流事件序号无效")
    headers = {"Accept": "text/event-stream"}
    if since:
        headers["Last-Event-ID"] = since
    scope = request.project_scope

    def upstream_lines():
        next_check = 0.0
        # The upstream advertises a ten-second SSE keepalive, including during tools.
        try:
            with gateway.connect(
                "GET", f"/v1/runs/{run_id}/events", headers=headers
            ) as upstream:
                if upstream.status != 200:
                    return
                while line := upstream.readline(1024 * 1024 + 1):
                    if len(line) > 1024 * 1024:
                        return
                    if monotonic() >= next_check:
                        with project_scope(scope):
                            user = live_browser_user(request)
                            permissions = require_access(user, session.mode)
                            if not HermesSession.objects.filter(
                                pk=session.pk, owner=user
                            ).exists():
                                return
                            reauthorize_transcript(session, user, permissions)
                        next_check = monotonic() + 5
                    yield line
        except (gateway.GatewayError, PermissionDenied, StreamDenied):
            return

    response = StreamingHttpResponse(upstream_lines(), content_type="text/event-stream")
    response["Cache-Control"] = "no-store, no-transform"
    response["X-Accel-Buffering"] = "no"
    return response
