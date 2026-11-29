import { randomUUID } from "node:crypto";

export function requestId(): string {
  return randomUUID();
}

export function apiError(
  status: number,
  code: string,
  message: string,
  id: string,
  init?: { retryAfter?: number; headers?: Record<string, string> },
): Response {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-request-id": id,
    ...(init?.headers ?? {}),
  });
  if (init?.retryAfter !== undefined) headers.set("retry-after", String(init.retryAfter));
  return new Response(
    JSON.stringify({
      error: {
        code,
        message,
        request_id: id,
      },
    }),
    { status, headers },
  );
}

export function jsonResponse(data: unknown, id: string, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-request-id": id,
    },
  });
}

export function sseEvent(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export function sseResponse(events: Array<{ event: string; data: unknown }>, id: string): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const event of events) {
        controller.enqueue(encoder.encode(sseEvent(event.event, event.data)));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
      "x-accel-buffering": "no",
      connection: "keep-alive",
      "x-request-id": id,
    },
  });
}
