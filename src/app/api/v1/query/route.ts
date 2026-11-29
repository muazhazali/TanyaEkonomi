import { proxyToBackend } from "@/lib/backend";
import { executePlan, QueryError } from "@/lib/engine/query";
import { apiError, jsonResponse, requestId } from "@/lib/http";
import {
  acquireConcurrency,
  checkLimit,
  clientKey,
  limitHeaders,
  releaseConcurrency,
} from "@/lib/rate-limit";
import { getSourceRef } from "@/lib/snapshot";
import { parseQueryPlan, readJsonBody, ValidationError } from "@/lib/validate";

export async function POST(request: Request) {
  const proxied = await proxyToBackend(request, "/api/v1/query");
  if (proxied) return proxied;

  const id = requestId();
  const limit = checkLimit(clientKey(request));
  if (!limit.allowed) {
    return apiError(429, "rate_limited", "Too many requests. Please wait before trying again.", id, {
      retryAfter: limit.retryAfter,
      headers: limitHeaders(limit),
    });
  }
  if (!acquireConcurrency()) {
    return apiError(429, "busy", "Too many concurrent analytical requests.", id, { retryAfter: 2 });
  }
  try {
    const body = await readJsonBody(request);
    const plan = parseQueryPlan(body);
    const execution = executePlan(plan);
    const sourceIds = [...new Set(execution.results.map((result) => result.dataset.id))];
    return jsonResponse(
      {
        request_id: id,
        status: "ok",
        query_plan: execution.plan,
        snapshot_id: execution.snapshot_id,
        series: execution.results.map((result) => ({
          ref: result.ref,
          dataset_id: result.dataset.id,
          series_id: result.series.id,
          label: result.series.label,
          unit: result.unit,
          statistics: result.statistics,
          missing: result.missing,
        })),
        chart_specs: [execution.chart],
        tables: [execution.table],
        sources: sourceIds.map(getSourceRef),
        warnings: execution.warnings,
      },
      id,
    );
  } catch (error) {
    if (error instanceof ValidationError) {
      return apiError(422, error.code, error.message, id);
    }
    if (error instanceof QueryError) {
      return apiError(400, error.code, error.localized.en, id);
    }
    return apiError(500, "internal_error", "The query could not be completed.", id);
  } finally {
    releaseConcurrency();
  }
}
