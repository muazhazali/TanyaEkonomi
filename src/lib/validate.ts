import type {
  ChatRequest,
  ConversationContext,
  QueryPlan,
  SeriesRef,
} from "./types";

export class ValidationError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "ValidationError";
    this.code = code;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertAllowedKeys(
  value: Record<string, unknown>,
  allowed: string[],
  label: string,
) {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      throw new ValidationError("unknown_field", `${label} contains an unknown field.`);
    }
  }
}

function assertString(value: unknown, label: string, max: number): string {
  if (typeof value !== "string" || value.length === 0 || value.length > max) {
    throw new ValidationError("invalid_field", `${label} must be a non-empty string of at most ${max} characters.`);
  }
  return value;
}

function assertDate(value: unknown, label: string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ValidationError("invalid_date", `${label} must use YYYY-MM-DD.`);
  }
  return value;
}

function parseSeriesRef(value: unknown): SeriesRef {
  if (!isRecord(value)) throw new ValidationError("invalid_series", "Each series must be an object.");
  assertAllowedKeys(value, ["dataset_id", "series_id"], "Series");
  const datasetId = assertString(value.dataset_id, "dataset_id", 64);
  const seriesId = assertString(value.series_id, "series_id", 64);
  if (!/^[a-z0-9_]+$/.test(datasetId) || !/^[a-z0-9_]+$/.test(seriesId)) {
    throw new ValidationError("invalid_series", "Series identifiers may contain only lowercase letters, digits and underscores.");
  }
  return { dataset_id: datasetId, series_id: seriesId };
}

function parseContext(value: unknown): ConversationContext | null {
  if (value === null || value === undefined) return null;
  if (!isRecord(value)) throw new ValidationError("invalid_context", "context must be an object.");
  assertAllowedKeys(
    value,
    ["series", "start_date", "end_date", "operation", "detected_language"],
    "context",
  );
  const seriesValue = value.series;
  if (!Array.isArray(seriesValue) || seriesValue.length > 4) {
    throw new ValidationError("invalid_context", "context.series must be an array of at most 4 series.");
  }
  const series = seriesValue.map(parseSeriesRef);
  const language = value.detected_language;
  if (language !== undefined && language !== null && language !== "en" && language !== "ms") {
    throw new ValidationError("invalid_context", "context.detected_language must be en or ms.");
  }
  const operations = [
    "latest",
    "value_at",
    "trend",
    "stats",
    "compare",
    "last_change",
    "explain",
    "discover",
  ];
  return {
    series,
    start_date: assertDate(value.start_date, "context.start_date"),
    end_date: assertDate(value.end_date, "context.end_date"),
    operation:
      typeof value.operation === "string" && operations.includes(value.operation)
        ? (value.operation as ConversationContext["operation"])
        : undefined,
    detected_language: (language as "en" | "ms" | undefined) ?? undefined,
  };
}

export function parseChatRequest(body: unknown): ChatRequest {
  if (!isRecord(body)) throw new ValidationError("invalid_body", "The request body must be a JSON object.");
  assertAllowedKeys(body, ["messages", "language", "context"], "Request");
  if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 12) {
    throw new ValidationError("invalid_messages", "messages must contain between 1 and 12 entries.");
  }
  const messages = body.messages.map((message) => {
    if (!isRecord(message)) throw new ValidationError("invalid_messages", "Each message must be an object.");
    assertAllowedKeys(message, ["role", "content"], "Message");
    if (message.role !== "user" && message.role !== "assistant") {
      throw new ValidationError("invalid_messages", "Message role must be user or assistant.");
    }
    return {
      role: message.role as "user" | "assistant",
      content: assertString(message.content, "Message content", 2000),
    };
  });
  const language = body.language ?? "auto";
  if (language !== "auto" && language !== "en" && language !== "ms") {
    throw new ValidationError("invalid_language", "language must be auto, en or ms.");
  }
  return {
    messages,
    language: language as "auto" | "en" | "ms",
    context: parseContext(body.context),
  };
}

export function parseQueryPlan(body: unknown): QueryPlan {
  if (!isRecord(body)) throw new ValidationError("invalid_body", "The request body must be a JSON object.");
  assertAllowedKeys(body, ["plan"], "Request");
  const plan = body.plan;
  if (!isRecord(plan)) throw new ValidationError("invalid_plan", "plan must be an object.");
  assertAllowedKeys(
    plan,
    ["operation", "series", "start_date", "end_date", "normalize", "limit"],
    "plan",
  );
  const operations = [
    "latest",
    "value_at",
    "trend",
    "stats",
    "compare",
    "last_change",
  ];
  if (typeof plan.operation !== "string" || !operations.includes(plan.operation)) {
    throw new ValidationError("invalid_operation", "Unsupported operation.");
  }
  if (!Array.isArray(plan.series) || plan.series.length === 0 || plan.series.length > 4) {
    throw new ValidationError("invalid_series", "plan.series must contain between 1 and 4 series.");
  }
  if (plan.operation === "compare" && plan.series.length < 2) {
    throw new ValidationError("invalid_series", "A comparison needs at least two series.");
  }
  const limit = plan.limit ?? 5000;
  if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 50000) {
    throw new ValidationError("invalid_limit", "limit must be an integer between 1 and 50000.");
  }
  if (plan.normalize !== undefined && typeof plan.normalize !== "boolean") {
    throw new ValidationError("invalid_normalize", "normalize must be a boolean.");
  }
  return {
    operation: plan.operation as QueryPlan["operation"],
    series: plan.series.map(parseSeriesRef),
    start_date: assertDate(plan.start_date, "start_date"),
    end_date: assertDate(plan.end_date, "end_date"),
    normalize: Boolean(plan.normalize),
    limit,
  };
}

export async function readJsonBody(request: Request): Promise<unknown> {
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 32 * 1024) {
    throw new ValidationError("payload_too_large", "The request body is larger than 32 KiB.");
  }
  const text = await request.text();
  if (text.length > 32 * 1024) {
    throw new ValidationError("payload_too_large", "The request body is larger than 32 KiB.");
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ValidationError("invalid_json", "The request body is not valid JSON.");
  }
}
