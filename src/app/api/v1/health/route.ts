import { proxyToBackend } from "@/lib/backend";
import { jsonResponse, requestId } from "@/lib/http";
import { getSnapshotInfo } from "@/lib/snapshot";

export async function GET(request: Request) {
  const proxied = await proxyToBackend(request, "/api/v1/health");
  if (proxied) return proxied;

  const snapshot = getSnapshotInfo();
  return jsonResponse(
    {
      status: "ok",
      snapshot_id: snapshot.snapshot_id,
      data_as_of: snapshot.data_as_of,
      latest_observation: snapshot.latest_observation,
      datasets: snapshot.dataset_count,
    },
    requestId(),
  );
}
