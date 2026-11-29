import { proxyToBackend } from "@/lib/backend";
import { QueryError } from "@/lib/engine/query";
import { buildExportCsv } from "@/lib/export";
import { apiError, requestId } from "@/lib/http";
import {
  acquireConcurrency,
  checkLimit,
  clientKey,
  limitHeaders,
  releaseConcurrency,
} from "@/lib/rate-limit";
import { parseQueryPlan, readJsonBody, ValidationError } from "@/lib/validate";

export async function POST(request: Request) {
  const proxied = await proxyToBackend(request, "/api/v1/export");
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
    return apiError(429, "busy", "Too many concurrent export requests.", id, { retryAfter: 2 });
  }
  try {
    const body = await readJsonBody(request);
    const plan = parseQueryPlan(body);
    const { csv, filename } = buildExportCsv(plan);
    return new Response(csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${filename}"`,
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
        "x-request-id": id,
      },
    });
  } catch (error) {
    if (error instanceof ValidationError) {
      return apiError(422, error.code, error.message, id);
    }
    if (error instanceof QueryError) {
      return apiError(400, error.code, error.localized.en, id);
    }
    return apiError(500, "internal_error", "The export could not be generated.", id);
  } finally {
    releaseConcurrency();
  }
}
