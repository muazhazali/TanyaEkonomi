const MAX_PROXY_BODY_BYTES = 32 * 1024;

export function backendBaseUrl(): string | null {
  const value = process.env.TANYAEKONOMI_BACKEND_URL?.trim();
  if (!value) return null;
  return value.replace(/\/+$/, "");
}

export async function proxyToBackend(
  request: Request,
  path: string,
): Promise<Response | null> {
  const base = backendBaseUrl();
  if (!base) return null;
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_PROXY_BODY_BYTES) {
    return new Response(
      JSON.stringify({
        error: {
          code: "payload_too_large",
          message: "The request body is larger than 32 KiB.",
          request_id: crypto.randomUUID(),
        },
      }),
      {
        status: 413,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
        },
      },
    );
  }
  const url = new URL(request.url);
  const target = `${base}${path}${url.search}`;
  const headers = new Headers();
  for (const name of ["content-type", "accept", "x-session-id"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const method = request.method.toUpperCase();
  const body = method === "GET" || method === "HEAD" ? undefined : await request.clone().text();
  try {
    const response = await fetch(target, {
      method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(60_000),
    });
    const responseHeaders = new Headers(response.headers);
    responseHeaders.delete("content-encoding");
    responseHeaders.delete("content-length");
    responseHeaders.delete("transfer-encoding");
    return new Response(response.body, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch {
    return null;
  }
}
