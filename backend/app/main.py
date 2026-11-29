from __future__ import annotations

import json
import logging
import time
import uuid
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response, StreamingResponse

from .config import ALLOWED_ORIGINS, MAX_BODY_BYTES
from .data import get_coverage, get_manifest_dataset, get_snapshot_info, get_source_ref
from .engine.orchestrator import handle_chat
from .engine.query import QueryError, execute_plan
from .export import build_export
from .models import ChatRequest, ExportRequest, QueryRequest
from .rate_limit import client_key, concurrency, limiter
from .registry import datasets, get_dataset, get_series, unit

logger = logging.getLogger("tanyaekonomi")
logging.basicConfig(level=logging.INFO)

app = FastAPI(
    title="TanyaEkonomi API",
    version="0.1.0",
    description="Deterministic, provenance-first API for validated BNM datasets.",
)

if ALLOWED_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=ALLOWED_ORIGINS,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "X-Session-Id"],
        max_age=600,
    )


def _request_id(request: Request) -> str:
    return getattr(request.state, "request_id", uuid.uuid4().hex)


def _api_error(
    status_code: int,
    code: str,
    message: str,
    request: Request,
    retry_after: int | None = None,
    headers: dict[str, str] | None = None,
) -> JSONResponse:
    response_headers = {
        "Cache-Control": "no-store",
        "X-Request-ID": _request_id(request),
        **(headers or {}),
    }
    if retry_after is not None:
        response_headers["Retry-After"] = str(retry_after)
    return JSONResponse(
        status_code=status_code,
        content={
            "error": {
                "code": code,
                "message": message,
                "request_id": _request_id(request),
            }
        },
        headers=response_headers,
    )


def _limit_headers(result: Any) -> dict[str, str]:
    return {
        "X-RateLimit-Remaining-Minute": str(result.remaining_minute),
        "X-RateLimit-Remaining-Day": str(result.remaining_day),
    }


@app.middleware("http")
async def security_middleware(request: Request, call_next):
    request.state.request_id = uuid.uuid4().hex
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > MAX_BODY_BYTES:
                return _api_error(
                    413,
                    "payload_too_large",
                    "The request body is larger than the configured limit.",
                    request,
                )
        except ValueError:
            return _api_error(400, "invalid_request", "Invalid Content-Length.", request)

    response = await call_next(request)
    response.headers["X-Request-ID"] = request.state.request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Cross-Origin-Resource-Policy"] = "same-origin"
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
        response.headers["Pragma"] = "no-cache"
    return response


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError):
    return _api_error(
        422,
        "invalid_request",
        "The request did not match the API contract. Check message count, content length, dates and identifiers.",
        request,
    )


@app.exception_handler(QueryError)
async def query_error_handler(request: Request, exc: QueryError):
    return _api_error(400, exc.code, exc.localized["en"], request)


@app.exception_handler(Exception)
async def unhandled_handler(request: Request, exc: Exception):
    logger.exception("Unhandled API error")
    return _api_error(
        500,
        "internal_error",
        "The request could not be completed.",
        request,
    )


def _sse(event: str, data: Any) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def _check_limit(request: Request) -> tuple[Any, JSONResponse | None]:
    result = limiter.allow(client_key(request))
    if not result.allowed:
        return result, _api_error(
            429,
            "rate_limited",
            "Too many requests. Please wait before trying again.",
            request,
            retry_after=result.retry_after,
            headers=_limit_headers(result),
        )
    return result, None


@app.post("/api/v1/chat")
def chat(payload: ChatRequest, request: Request):
    limit, blocked = _check_limit(request)
    if blocked:
        return blocked
    if not concurrency.acquire(blocking=False):
        return _api_error(
            429,
            "busy",
            "The service is handling the maximum number of concurrent requests.",
            request,
            retry_after=2,
            headers=_limit_headers(limit),
        )
    started = time.perf_counter()
    try:
        result = handle_chat(payload.model_dump())
    except Exception:
        logger.exception("Chat orchestration failed")
        return _api_error(500, "internal_error", "The answer could not be generated.", request)
    finally:
        concurrency.release()

    result["request_id"] = _request_id(request)
    result["timing_ms"] = int((time.perf_counter() - started) * 1000)

    async def stream():
        yield _sse("status", {"stage": "searching"})
        yield _sse("status", {"stage": "querying"})
        yield _sse("final", result)
        yield _sse("status", {"stage": "complete"})

    return StreamingResponse(
        stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
            **_limit_headers(limit),
        },
    )


@app.get("/api/v1/datasets")
def list_datasets(
    request: Request,
    q: str = "",
    topic: str | None = None,
    frequency: str | None = None,
    status: str | None = None,
    page: int = 1,
    page_size: int = 20,
):
    page = max(1, page)
    page_size = min(max(1, page_size), 50)
    snapshot = get_snapshot_info()
    query = q.strip().lower()

    items = []
    for dataset in datasets():
        haystack = " ".join(
            [
                dataset["title"]["en"],
                dataset["title"]["ms"],
                dataset["description"]["en"],
                dataset["description"]["ms"],
                *dataset.get("aliases", []),
                *dataset.get("keywords", []),
                *[
                    f"{series['label']['en']} {series['label']['ms']} {' '.join(series.get('aliases', []))}"
                    for series in dataset["series"]
                ],
            ]
        ).lower()
        if query and query not in haystack:
            continue
        if topic and dataset["topic"]["en"].lower() != topic.lower():
            continue
        if frequency and dataset["frequency"] != frequency:
            continue
        if status and dataset["status"] != status:
            continue
        coverage = get_coverage(dataset["id"]) if dataset.get("queryable") and get_manifest_dataset(dataset["id"]) else None
        items.append(
            {
                "id": dataset["id"],
                "title": dataset["title"],
                "description": dataset["description"],
                "topic": dataset["topic"],
                "subtopic": dataset["subtopic"],
                "frequency": dataset["frequency"],
                "status": dataset["status"],
                "queryable": dataset["queryable"],
                "coverage": coverage,
                "series": [
                    {
                        "id": series["id"],
                        "label": series["label"],
                        "unit": unit(series["unit"])["label"],
                        "aliases": series.get("aliases", []),
                    }
                    for series in dataset["series"]
                ],
                "source_url": dataset["sourceUrl"],
                "catalogue_url": dataset["catalogueUrl"],
            }
        )

    total = len(items)
    start = (page - 1) * page_size
    return {
        "items": items[start : start + page_size],
        "total": total,
        "page": page,
        "page_size": page_size,
        "snapshot_id": snapshot["snapshot_id"],
    }


@app.get("/api/v1/datasets/{dataset_id}")
def dataset_detail(dataset_id: str, request: Request):
    dataset = get_dataset(dataset_id)
    if dataset is None:
        return _api_error(404, "not_found", "Dataset not found.", request)
    manifest = get_manifest_dataset(dataset_id)
    coverage = get_coverage(dataset_id) if dataset.get("queryable") and manifest else None
    source = get_source_ref(dataset_id) if manifest else None
    return {
        "dataset": dataset,
        "coverage": coverage,
        "source": source,
        "manifest": manifest,
        "snapshot_id": get_snapshot_info()["snapshot_id"],
    }


@app.post("/api/v1/query")
def query(payload: QueryRequest, request: Request):
    limit, blocked = _check_limit(request)
    if blocked:
        return blocked
    if not concurrency.acquire(blocking=False):
        return _api_error(429, "busy", "Too many concurrent analytical requests.", request, retry_after=2)
    try:
        execution = execute_plan(payload.plan.model_dump())
    except QueryError as error:
        return _api_error(400, error.code, error.localized["en"], request)
    finally:
        concurrency.release()

    source_ids = []
    for result in execution["results"]:
        if result["dataset"]["id"] not in source_ids:
            source_ids.append(result["dataset"]["id"])
    return {
        "request_id": _request_id(request),
        "status": "ok",
        "query_plan": execution["plan"],
        "snapshot_id": execution["snapshot_id"],
        "series": [
            {
                "ref": result["ref"],
                "dataset_id": result["dataset"]["id"],
                "series_id": result["series"]["id"],
                "label": result["series"]["label"],
                "unit": result["unit"],
                "statistics": result["statistics"],
                "missing": result["missing"],
            }
            for result in execution["results"]
        ],
        "chart_specs": [execution["chart"]],
        "tables": [execution["table"]],
        "sources": [get_source_ref(dataset_id) for dataset_id in source_ids],
        "warnings": execution["warnings"],
    }


@app.post("/api/v1/export")
def export(payload: ExportRequest, request: Request):
    limit, blocked = _check_limit(request)
    if blocked:
        return blocked
    if not concurrency.acquire(blocking=False):
        return _api_error(429, "busy", "Too many concurrent export requests.", request, retry_after=2)
    try:
        data, filename = build_export(payload.plan.model_dump())
    except QueryError as error:
        return _api_error(400, error.code, error.localized["en"], request)
    finally:
        concurrency.release()
    return Response(
        content=data,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


@app.get("/api/v1/health")
def health():
    snapshot = get_snapshot_info()
    return {
        "status": "ok",
        "snapshot_id": snapshot["snapshot_id"],
        "data_as_of": snapshot["data_as_of"],
        "latest_observation": snapshot["latest_observation"],
        "datasets": snapshot["dataset_count"],
    }
