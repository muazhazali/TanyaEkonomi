import { proxyToBackend } from "@/lib/backend";
import { allDatasetSummaries, filterDatasetSummaries } from "@/lib/catalogue";
import { jsonResponse, requestId } from "@/lib/http";
import { getSnapshotInfo } from "@/lib/snapshot";

export async function GET(request: Request) {
  const proxied = await proxyToBackend(request, "/api/v1/datasets");
  if (proxied) return proxied;

  const id = requestId();
  const url = new URL(request.url);
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1) || 1);
  const pageSize = Math.min(
    Math.max(1, Number(url.searchParams.get("page_size") ?? 20) || 20),
    50,
  );
  const filtered = filterDatasetSummaries(allDatasetSummaries(), {
    q: url.searchParams.get("q") ?? undefined,
    topic: url.searchParams.get("topic") ?? undefined,
    frequency: url.searchParams.get("frequency") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
  });
  const start = (page - 1) * pageSize;
  return jsonResponse(
    {
      items: filtered.slice(start, start + pageSize),
      total: filtered.length,
      page,
      page_size: pageSize,
      snapshot_id: getSnapshotInfo().snapshot_id,
    },
    id,
  );
}
