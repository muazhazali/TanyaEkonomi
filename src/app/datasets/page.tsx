import { CatalogueBrowser } from "@/components/catalogue/catalogue-browser";
import { allDatasetSummaries } from "@/lib/catalogue";
import { getSnapshotInfo } from "@/lib/snapshot";

export const metadata = {
  title: "Datasets",
  description:
    "Browse validated and catalogue-only Bank Negara Malaysia datasets supported by TanyaEkonomi, including coverage, frequency, variables and provenance.",
};

export default function DatasetsPage() {
  const snapshot = getSnapshotInfo();
  return (
    <CatalogueBrowser
      datasets={allDatasetSummaries()}
      snapshotId={snapshot.snapshot_id}
      latestObservation={snapshot.latest_observation}
    />
  );
}
