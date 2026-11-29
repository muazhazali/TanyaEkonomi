import { ChatShell } from "@/components/chat/chat-shell";
import { SUGGESTED_QUESTIONS } from "@/lib/engine/orchestrator";
import { getSnapshotInfo } from "@/lib/snapshot";

export default function HomePage() {
  const snapshot = getSnapshotInfo();
  return (
    <ChatShell
      freshness={{
        snapshotId: snapshot.snapshot_id,
        generatedAt: snapshot.generated_at,
        datasetCount: snapshot.dataset_count,
        dataAsOf: snapshot.data_as_of,
        latestObservation: snapshot.latest_observation,
      }}
      suggestions={SUGGESTED_QUESTIONS}
    />
  );
}
