"""Request parsing and HTTP error responses for both intelligent workspaces."""

import json
from functools import wraps

from django.core.exceptions import PermissionDenied, ValidationError
from django.db import IntegrityError, OperationalError
from django.http import Http404, JsonResponse

from apps.compute.packages import ComputeError
from apps.core.api import api_login_required


class ApiProblem(Exception):
    def __init__(self, detail, status=400):
        self.detail, self.status = detail, status


def endpoint(methods, *, require_project=True, on_success=None):
    def decorate(func):
        @api_login_required
        @wraps(func)
        def wrapped(request, *args, **kwargs):
            try:
                if request.method not in methods:
                    return JsonResponse({"detail": "不支持的请求方法"}, status=405)
                if require_project and not request.headers.get("X-Project-Id"):
                    raise ApiProblem("请显式选择当前项目")
                response = func(request, *args, **kwargs)
                if on_success is not None and response.status_code < 300:
                    on_success(request, kwargs)
                return response
            except ApiProblem as e:
                return JsonResponse({"detail": e.detail}, status=e.status)
            except ComputeError as e:
                return JsonResponse({"detail": str(e)}, status=e.status)
            except PermissionDenied as e:
                return JsonResponse({"detail": str(e)}, status=403)
            except Http404:
                return JsonResponse({"detail": "对象不存在或无权访问"}, status=404)
            except (ValidationError, ValueError, TypeError, KeyError) as e:
                detail = (
                    "；".join(e.messages)
                    if isinstance(e, ValidationError)
                    else "请求参数无效"
                )
                return JsonResponse({"detail": detail}, status=400)
            except IntegrityError:
                return JsonResponse({"detail": "已有活动运行，请稍后重试"}, status=409)
            except OperationalError:
                return JsonResponse({"detail": "服务正忙，请稍后重试"}, status=503)

        return wrapped

    return decorate


def body(request, keys, max_bytes=256000):
    if len(request.body) > max_bytes:
        raise ApiProblem("请求过大")
    value = json.loads(request.body)
    if not isinstance(value, dict) or set(value) - set(keys):
        raise ApiProblem("请求字段无效")
    return value
