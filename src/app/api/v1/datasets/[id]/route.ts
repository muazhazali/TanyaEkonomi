import { proxyToBackend } from "@/lib/backend";
import { getDatasetDetail } from "@/lib/catalogue";
import { apiError, jsonResponse, requestId } from "@/lib/http";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const proxied = await proxyToBackend(request, `/api/v1/datasets/${encodeURIComponent(id)}`);
  if (proxied) return proxied;

  const requestIdentifier = requestId();
  const detail = getDatasetDetail(id);
  if (!detail) {
    return apiError(404, "not_found", "Dataset not found.", requestIdentifier);
  }
  return jsonResponse(
    {
      dataset: detail.dataset,
      coverage: detail.coverage,
      source: detail.source,
      manifest: detail.manifest,
      snapshot_id: detail.snapshot_id,
    },
    requestIdentifier,
  );
}
