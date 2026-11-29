import { toCsv } from "./csv";
import { QueryError } from "./engine/query";
import { getDataset, getSeries } from "./registry";
import { getManifestDataset, getSeriesObservations, getSnapshotInfo } from "./snapshot";
import type { QueryPlan } from "./types";
import { UNITS } from "./units";

const MAX_EXPORT_ROWS = 50_000;

export function buildExportCsv(plan: QueryPlan): { csv: string; filename: string } {
  const rows: Array<Array<string | number | null>> = [
    [
      "dataset_id",
      "dataset_title",
      "series_id",
      "series_label",
      "date",
      "value",
      "unit",
      "source",
      "source_url",
      "terms_url",
      "snapshot_id",
      "as_of",
      "transformation",
    ],
  ];
  const snapshot = getSnapshotInfo();
  for (const ref of plan.series) {
    const dataset = getDataset(ref.dataset_id);
    const series = getSeries(ref.dataset_id, ref.series_id);
    if (!dataset || !series) {
      throw new QueryError("unknown_series", {
        en: `The series "${ref.series_id}" is not registered in dataset "${ref.dataset_id}".`,
        ms: `Siri "${ref.series_id}" tidak didaftarkan dalam set data "${ref.dataset_id}".`,
      });
    }
    if (!dataset.queryable) {
      throw new QueryError("not_queryable", {
        en: `${dataset.title.en} is catalogued but not available for queries yet.`,
        ms: `${dataset.title.ms} telah dikatalogkan tetapi belum tersedia untuk pertanyaan.`,
      });
    }
    const manifest = getManifestDataset(ref.dataset_id);
    const asOf = manifest?.metadata.data_as_of ?? "";
    const { observations } = getSeriesObservations(ref.dataset_id, series);
    const selected = observations.filter(
      (observation) =>
        (!plan.start_date || observation.date >= plan.start_date) &&
        (!plan.end_date || observation.date <= plan.end_date),
    );
    if (rows.length - 1 + selected.length > MAX_EXPORT_ROWS) {
      throw new QueryError("export_too_large", {
        en: `The export would exceed ${MAX_EXPORT_ROWS} rows. Narrow the period or choose one series.`,
        ms: `Eksport akan melebihi ${MAX_EXPORT_ROWS} baris. Sempitkan tempoh atau pilih satu siri.`,
      });
    }
    for (const observation of selected) {
      rows.push([
        ref.dataset_id,
        dataset.title.en,
        ref.series_id,
        series.label.en,
        observation.date,
        observation.value,
        series.unitLabel?.en ?? UNITS[series.unit].label.en,
        "Bank Negara Malaysia",
        dataset.catalogueUrl,
        dataset.termsUrl,
        snapshot.snapshot_id,
        asOf,
        series.transform ?? "",
      ]);
    }
  }
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  return {
    csv: toCsv(rows),
    filename: `tanyaekonomi-${snapshot.snapshot_id}-${stamp}.csv`,
  };
}
