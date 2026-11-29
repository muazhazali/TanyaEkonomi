import { proxyToBackend } from "@/lib/backend";
import { handleChat } from "@/lib/engine/orchestrator";
import { apiError, requestId, sseResponse } from "@/lib/http";
import {
  acquireConcurrency,
  checkLimit,
  clientKey,
  limitHeaders,
  releaseConcurrency,
} from "@/lib/rate-limit";
import { parseChatRequest, readJsonBody, ValidationError } from "@/lib/validate";

export async function POST(request: Request) {
  const proxied = await proxyToBackend(request, "/api/v1/chat");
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
    return apiError(429, "busy", "The service is handling the maximum number of concurrent requests.", id, {
      retryAfter: 2,
      headers: limitHeaders(limit),
    });
  }
  const started = performance.now();
  try {
    const body = await readJsonBody(request);
    const parsed = parseChatRequest(body);
    const result = handleChat(parsed);
    const response = {
      ...result,
      request_id: id,
      timing_ms: Math.round(performance.now() - started),
    };
    return sseResponse(
      [
        { event: "status", data: { stage: "searching" } },
        { event: "status", data: { stage: "querying" } },
        { event: "final", data: response },
        { event: "status", data: { stage: "complete" } },
      ],
      id,
    );
  } catch (error) {
    if (error instanceof ValidationError) {
      return apiError(422, error.code, error.message, id);
    }
    return apiError(500, "internal_error", "The answer could not be generated.", id);
  } finally {
    releaseConcurrency();
  }
}
