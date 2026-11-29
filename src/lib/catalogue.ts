import { DATASETS, getDataset } from "./registry";
import {
  getCoverage,
  getManifestDataset,
  getSnapshotInfo,
  getSourceRef,
} from "./snapshot";
import type { DatasetDef, DatasetSummary, ManifestDataset, SourceRef } from "./types";
import { UNITS } from "./units";

export function datasetSummary(dataset: DatasetDef): DatasetSummary {
  const manifest = getManifestDataset(dataset.id);
  const coverage =
    dataset.queryable && manifest
      ? getCoverage(dataset.id)
      : {
          start: null,
          end: null,
          label: {
            en: "Not yet ingested",
            ms: "Belum diingest",
          },
        };
  return {
    id: dataset.id,
    title: dataset.title,
    description: dataset.description,
    topic: dataset.topic,
    subtopic: dataset.subtopic,
    frequency: dataset.frequency,
    status: dataset.status,
    queryable: dataset.queryable,
    coverage,
    series: dataset.series.map((series) => ({
      id: series.id,
      label: series.label,
      unit: series.unitLabel ?? UNITS[series.unit].label,
      aliases: series.aliases,
    })),
    source_url: dataset.sourceUrl,
    catalogue_url: dataset.catalogueUrl,
  };
}

export function allDatasetSummaries(): DatasetSummary[] {
  return DATASETS.map(datasetSummary);
}

export function filterDatasetSummaries(
  summaries: DatasetSummary[],
  filters: {
    q?: string;
    topic?: string;
    frequency?: string;
    status?: string;
  },
): DatasetSummary[] {
  const query = filters.q?.trim().toLowerCase() ?? "";
  return summaries.filter((summary) => {
    const haystack = [
      summary.title.en,
      summary.title.ms,
      summary.description.en,
      summary.description.ms,
      summary.topic.en,
      summary.topic.ms,
      summary.subtopic.en,
      summary.subtopic.ms,
      ...summary.series.flatMap((series) => [
        series.label.en,
        series.label.ms,
        ...series.aliases,
      ]),
    ]
      .join(" ")
      .toLowerCase();
    if (query && !haystack.includes(query)) return false;
    if (filters.topic && summary.topic.en.toLowerCase() !== filters.topic.toLowerCase()) {
      return false;
    }
    if (filters.frequency && summary.frequency !== filters.frequency) return false;
    if (filters.status && summary.status !== filters.status) return false;
    return true;
  });
}

export type DatasetDetail = {
  dataset: DatasetDef;
  coverage: ReturnType<typeof getCoverage> | null;
  source: SourceRef | null;
  manifest: ManifestDataset | null;
  snapshot_id: string;
};

export function getDatasetDetail(id: string): DatasetDetail | null {
  const dataset = getDataset(id);
  if (!dataset) return null;
  const manifest = getManifestDataset(id) ?? null;
  return {
    dataset,
    coverage: dataset.queryable && manifest ? getCoverage(id) : null,
    source: manifest ? getSourceRef(id) : null,
    manifest,
    snapshot_id: getSnapshotInfo().snapshot_id,
  };
}
