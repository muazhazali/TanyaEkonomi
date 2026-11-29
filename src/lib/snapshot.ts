import { readFileSync, statSync } from "node:fs";
import path from "node:path";

import { parseCsv } from "./csv";
import { formatObservationDate } from "./format";
import { getDataset } from "./registry";
import type {
  DatasetDef,
  LocalizedText,
  Manifest,
  ManifestDataset,
  Observation,
  SeriesDef,
  SnapshotInfo,
  SourceRef,
} from "./types";

export type DataRow = {
  date: string;
  [key: string]: string | number | null;
};

const DATA_DIR = process.env.TANYAEKONOMI_DATA_DIR
  ? path.resolve(process.env.TANYAEKONOMI_DATA_DIR)
  : path.join(process.cwd(), "data");

const NUMERIC_COLUMNS: Record<string, string[]> = {
  opr_decisions: ["opr", "corridor_ceiling", "corridor_floor"],
  federal_finance_annual: ["item_level", "value"],
  payment_channels_monthly: ["channel_level", "volume", "value"],
  external_reserves_monthly: ["item_level", "value"],
  kijang_emas_monthly: [
    "selling_end_of_period",
    "selling_average",
    "buying_end_of_period",
    "buying_average",
  ],
  srr_decisions: [
    "srr",
    "liquidity_ratio",
    "liquidity_ratio_upper",
    "primary_liquidity_ratio",
  ],
  monetary_aggregates_monthly: ["value"],
  exchangerates: [],
};

let manifestCache: Manifest | null = null;
const rowsCache = new Map<string, DataRow[]>();
let snapshotCache: SnapshotInfo | null = null;

function dataFile(name: string): string {
  return path.join(DATA_DIR, name);
}

export function getManifest(): Manifest {
  if (manifestCache) return manifestCache;
  const file = dataFile("manifest.json");
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as Manifest;
    if (parsed.schema_version !== 1) {
      throw new Error(`Unsupported manifest schema: ${parsed.schema_version}`);
    }
    manifestCache = parsed;
    return parsed;
  } catch (error) {
    throw new Error(
      `Unable to read data/manifest.json. Run "pnpm ingest" first. ${
        error instanceof Error ? error.message : ""
      }`.trim(),
    );
  }
}

export function getManifestDataset(datasetId: string): ManifestDataset | undefined {
  return getManifest().datasets[datasetId];
}

function loadRows(datasetId: string): DataRow[] {
  const entry = getManifestDataset(datasetId);
  if (!entry) throw new Error(`Dataset is not in the snapshot manifest: ${datasetId}`);
  const file = dataFile(path.join("snapshots", entry.file));
  const csv = readFileSync(file, "utf8");
  const table = parseCsv(csv);
  if (!table.header.includes("date")) {
    throw new Error(`Snapshot ${entry.file} has no date column`);
  }

  if (datasetId === "exchangerates") {
    const dataset = getDataset(datasetId);
    const currencies = dataset?.measures.map((measure) => measure.name) ?? [];
    const rows: DataRow[] = [];
    for (const raw of table.rows) {
      const source: Record<string, string> = {};
      table.header.forEach((column, index) => {
        source[column] = raw[index] ?? "";
      });
      for (const currency of currencies) {
        const value = Number(source[currency]);
        if (!Number.isFinite(value)) continue;
        rows.push({
          date: source.date,
          indicator: source.indicator,
          currency,
          value,
        });
      }
    }
    return rows;
  }

  const numericColumns = new Set(NUMERIC_COLUMNS[datasetId] ?? []);
  return table.rows.map((raw) => {
    const row: DataRow = { date: raw[table.header.indexOf("date")] ?? "" };
    table.header.forEach((column, index) => {
      const value = raw[index] ?? "";
      if (column === "date") return;
      row[column] = numericColumns.has(column)
        ? value === ""
          ? null
          : Number.isFinite(Number(value))
            ? Number(value)
            : null
        : value;
    });
    return row;
  });
}

export function getDatasetRows(datasetId: string): DataRow[] {
  const cached = rowsCache.get(datasetId);
  if (cached) return cached;
  const rows = loadRows(datasetId);
  rowsCache.set(datasetId, rows);
  return rows;
}

export function getSeriesObservations(
  datasetId: string,
  series: SeriesDef,
): { observations: Observation[]; missing: number } {
  const rows = getDatasetRows(datasetId);
  const filterEntries = Object.entries(series.filters);
  const valueColumn = datasetId === "exchangerates" ? "value" : series.measure;
  let missing = 0;
  const byDate = new Map<string, Observation>();

  for (const row of rows) {
    if (!filterEntries.every(([key, value]) => String(row[key]) === value)) continue;
    if (datasetId === "exchangerates" && row.currency !== series.measure) continue;
    const raw = row[valueColumn];
    const value = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(value)) {
      missing += 1;
      continue;
    }
    const adjusted = value * (series.displayMultiplier ?? 1);
    byDate.set(row.date, {
      date: row.date,
      value: adjusted,
      raw: row,
    });
  }

  const observations = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  return { observations, missing };
}

export function getCoverage(datasetId: string): {
  start: string | null;
  end: string | null;
  label: LocalizedText;
} {
  const rows = getDatasetRows(datasetId);
  if (rows.length === 0) {
    return { start: null, end: null, label: { en: "Not available", ms: "Tiada" } };
  }
  let start = rows[0].date;
  let end = rows[0].date;
  for (const row of rows) {
    if (row.date < start) start = row.date;
    if (row.date > end) end = row.date;
  }
  const frequency = getDataset(datasetId)?.frequency ?? "daily";
  const startEn = formatObservationDate(start, frequency, "en");
  const endEn = formatObservationDate(end, frequency, "en");
  const startMs = formatObservationDate(start, frequency, "ms");
  const endMs = formatObservationDate(end, frequency, "ms");
  return {
    start,
    end,
    label: {
      en: `${startEn} to ${endEn}`,
      ms: `${startMs} hingga ${endMs}`,
    },
  };
}

export function getSnapshotInfo(): SnapshotInfo {
  if (snapshotCache) return snapshotCache;
  const manifest = getManifest();
  let latest: string | null = null;
  let latestAsOf: string | null = null;
  for (const datasetId of Object.keys(manifest.datasets)) {
    const asOf = manifest.datasets[datasetId]?.metadata.data_as_of;
    if (asOf && (!latestAsOf || asOf > latestAsOf)) latestAsOf = asOf;
    try {
      const rows = getDatasetRows(datasetId);
      for (const row of rows) {
        if (!latest || row.date > latest) latest = row.date;
      }
    } catch {
      // A single unreadable snapshot must not hide the freshness of the rest.
    }
  }
  snapshotCache = {
    snapshot_id: manifest.snapshot_id,
    generated_at: manifest.generated_at,
    dataset_count: Object.keys(manifest.datasets).length,
    data_as_of: latestAsOf,
    latest_observation: latest,
    manifest,
  };
  return snapshotCache;
}

export function getSourceRef(datasetId: string): SourceRef {
  const dataset = getDataset(datasetId);
  const entry = getManifestDataset(datasetId);
  if (!dataset || !entry) {
    throw new Error(`Unknown dataset source: ${datasetId}`);
  }
  const snapshot = getSnapshotInfo();
  const asOf = entry.metadata.data_as_of ?? entry.metadata.last_obs;
  return {
    dataset_id: dataset.id,
    title: dataset.title,
    source: "Bank Negara Malaysia",
    url: dataset.catalogueUrl,
    terms_url: dataset.termsUrl,
    data_as_of: asOf,
    last_updated: entry.metadata.last_updated,
    snapshot_id: snapshot.snapshot_id,
    citation: {
      en: `Bank Negara Malaysia. ${dataset.title.en}. data.bnm.gov.my. TanyaEkonomi snapshot ${snapshot.snapshot_id}.`,
      ms: `Bank Negara Malaysia. ${dataset.title.ms}. data.bnm.gov.my. Snapshot TanyaEkonomi ${snapshot.snapshot_id}.`,
    },
  };
}

export function getDatasetSourceSummary(dataset: DatasetDef): {
  manifest: ManifestDataset | undefined;
  dataAsOf: string | null;
  lastUpdated: string | null;
  fetchedAt: string | null;
  checksum: string | null;
} {
  const manifest = getManifestDataset(dataset.id);
  return {
    manifest,
    dataAsOf: manifest?.metadata.data_as_of ?? null,
    lastUpdated: manifest?.metadata.last_updated ?? null,
    fetchedAt: manifest?.fetched_at ?? null,
    checksum: manifest?.sha256 ?? null,
  };
}

export function dataFileMtime(datasetId: string): number | null {
  const entry = getManifestDataset(datasetId);
  if (!entry) return null;
  try {
    return statSync(dataFile(path.join("snapshots", entry.file))).mtimeMs;
  } catch {
    return null;
  }
}

export function clearSnapshotCache(): void {
  manifestCache = null;
  rowsCache.clear();
  snapshotCache = null;
}
