#!/usr/bin/env node
/**
 * Controlled ingestion for the TanyaEkonomi reference deployment.
 *
 * Only registered HTTPS URLs are fetched. Every download is validated before
 * it can replace the last-known-good snapshot. No third-party sources are
 * accepted. See docs/data.md for the review checklist.
 */
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const DATA_DIR = process.env.TANYAEKONOMI_DATA_DIR
  ? path.resolve(process.env.TANYAEKONOMI_DATA_DIR)
  : path.join(ROOT, "data");
const SNAPSHOT_DIR = path.join(DATA_DIR, "snapshots");
const MANIFEST_PATH = path.join(DATA_DIR, "manifest.json");
const CATALOGUE_BASE = "https://data.bnm.gov.my/data-catalogue";
const DOWNLOAD_BASE = "https://data.bnm.gov.my/dataset";
const TERMS_URL = "https://data.bnm.gov.my/terms-of-use";
const USER_AGENT =
  "TanyaEkonomi-Ingestion/0.1 (+https://github.com/; independent open-source project)";

const DATASETS = [
  {
    id: "opr_decisions",
    columns: ["date", "opr", "corridor_ceiling", "corridor_floor"],
    numeric: ["opr", "corridor_ceiling", "corridor_floor"],
    minRows: 100,
    title: "Overnight Policy Rate (OPR) Decisions",
  },
  {
    id: "federal_finance_annual",
    columns: ["date", "item", "item_level", "value"],
    numeric: ["item_level", "value"],
    minRows: 700,
    title: "Annual Federal Government Finance",
  },
  {
    id: "payment_channels_monthly",
    columns: ["date", "channel", "channel_level", "volume", "value"],
    numeric: ["channel_level", "volume", "value"],
    minRows: 400,
    title: "Payment Channels",
  },
  {
    id: "external_reserves_monthly",
    columns: ["date", "item", "item_level", "value"],
    numeric: ["item_level", "value"],
    minRows: 2000,
    title: "International Reserves",
  },
  {
    id: "kijang_emas_monthly",
    columns: [
      "date",
      "weight",
      "selling_end_of_period",
      "selling_average",
      "buying_end_of_period",
      "buying_average",
    ],
    numeric: [
      "selling_end_of_period",
      "selling_average",
      "buying_end_of_period",
      "buying_average",
    ],
    minRows: 700,
    title: "Kijang Emas Prices",
  },
  {
    id: "srr_decisions",
    columns: [
      "date",
      "institution",
      "srr",
      "liquidity_ratio",
      "liquidity_ratio_upper",
      "primary_liquidity_ratio",
    ],
    numeric: [
      "srr",
      "liquidity_ratio",
      "liquidity_ratio_upper",
      "primary_liquidity_ratio",
    ],
    minRows: 50,
    title: "Statutory Reserve Requirement (SRR) Decisions",
  },
  {
    id: "exchangerates",
    columns: [
      "date",
      "indicator",
      "USD",
      "EUR",
      "JPY",
      "GBP",
      "SGD",
      "AUD",
      "CAD",
      "CNY",
      "CHF",
      "THB",
      "IDR",
      "VND",
      "KHR",
      "MMK",
      "PHP",
      "BND",
      "KRW",
      "HKD",
      "TWD",
      "INR",
      "PKR",
      "NPR",
      "SAR",
      "AED",
      "EGP",
      "NZD",
      "XDR",
    ],
    numeric: [
      "USD",
      "EUR",
      "JPY",
      "GBP",
      "SGD",
      "AUD",
      "CAD",
      "CNY",
      "CHF",
      "THB",
      "IDR",
      "VND",
      "KHR",
      "MMK",
      "PHP",
      "BND",
      "KRW",
      "HKD",
      "TWD",
      "INR",
      "PKR",
      "NPR",
      "SAR",
      "AED",
      "EGP",
      "NZD",
      "XDR",
    ],
    minRows: 1500,
    title: "Exchange Rates",
  },
  {
    id: "monetary_aggregates_monthly",
    columns: ["date", "aggregate", "value"],
    numeric: ["value"],
    minRows: 900,
    title: "Monetary Aggregates",
  },
];

function usage() {
  console.log(`Usage: node scripts/ingest.mjs [options]

Options:
  --all                 Refresh every registered dataset (default)
  --dataset=<id>        Refresh one dataset; repeatable
  --check               Validate files against the manifest without fetching
  --help                Show this message

Only the registered BNM CSV endpoints are eligible. The script never follows
redirects to other hosts and refuses responses over 8 MiB.`);
}

function parseArgs(argv) {
  const selected = [];
  let check = false;
  for (const arg of argv) {
    if (arg === "--all") continue;
    if (arg === "--check") check = true;
    else if (arg === "--help" || arg === "-h") {
      usage();
      process.exit(0);
    } else if (arg.startsWith("--dataset=")) {
      selected.push(arg.slice("--dataset=".length));
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (selected.length === 0) return { ids: DATASETS.map((d) => d.id), check };
  const unknown = selected.filter((id) => !DATASETS.some((d) => d.id === id));
  if (unknown.length) throw new Error(`Unknown dataset: ${unknown.join(", ")}`);
  return { ids: [...new Set(selected)], check };
}

function decodeHtml(value) {
  return value
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

function metadataValue(html, key) {
  const decoded = decodeHtml(html);
  const match = decoded.match(new RegExp(`"${key}":\\[0,"((?:[^"\\\\]|\\\\.)*)"\\]`));
  return match ? match[1] : null;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }
  return rows;
}

function validateDataset(def, csvText) {
  if (!csvText.startsWith("date,")) {
    throw new Error("CSV does not start with the expected date column");
  }
  const rows = parseCsv(csvText);
  if (rows.length < 2) throw new Error("CSV contains no observations");
  const header = rows[0];
  if (new Set(header).size !== header.length) throw new Error("Duplicate CSV column");
  for (const column of def.columns) {
    if (!header.includes(column)) throw new Error(`Missing required column: ${column}`);
  }
  const dateIndex = header.indexOf("date");
  const numericIndexes = def.numeric.map((column) => {
    const index = header.indexOf(column);
    if (index === -1) throw new Error(`Missing numeric column: ${column}`);
    return index;
  });
  const body = rows.slice(1);
  for (let i = 0; i < body.length; i += 1) {
    const row = body[i];
    if (row.length !== header.length) {
      throw new Error(`Row ${i + 2} has ${row.length} fields, expected ${header.length}`);
    }
    const date = row[dateIndex];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error(`Row ${i + 2} has invalid date: ${date}`);
    }
    for (const index of numericIndexes) {
      const value = row[index];
      if (value === "") continue;
      if (!Number.isFinite(Number(value))) {
        throw new Error(`Row ${i + 2} has non-numeric value: ${value}`);
      }
    }
  }
  if (body.length < def.minRows) {
    throw new Error(`Only ${body.length} rows; expected at least ${def.minRows}`);
  }
  const dates = body.map((row) => row[dateIndex]).sort();
  return {
    rows: body.length,
    columns: header,
    first_obs: dates[0],
    last_obs: dates[dates.length - 1],
  };
}

async function fetchBuffer(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: "error",
      headers: {
        "user-agent": USER_AGENT,
        accept: "text/csv,application/json,text/html;q=0.8",
      },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
    const contentLength = Number(response.headers.get("content-length") ?? 0);
    if (contentLength > 8 * 1024 * 1024) throw new Error(`Response too large: ${url}`);
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength > 8 * 1024 * 1024) throw new Error(`Response too large: ${url}`);
    return {
      buffer,
      lastModified: response.headers.get("last-modified"),
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function loadManifest() {
  if (!existsSync(MANIFEST_PATH)) return null;
  return JSON.parse(await readFile(MANIFEST_PATH, "utf8"));
}

function contentSnapshotId(datasets) {
  const material = Object.keys(datasets)
    .sort()
    .map((id) => `${id}:${datasets[id].sha256}`)
    .join("\n");
  return `bnm-${createHash("sha256").update(material).digest("hex").slice(0, 12)}`;
}

async function ingestOne(def) {
  const csvUrl = `${DOWNLOAD_BASE}/${def.id}.csv`;
  const catalogueUrl = `${CATALOGUE_BASE}/${def.id}`;
  console.log(`Fetching ${def.id} ...`);

  const [csvResponse, pageResponse] = await Promise.all([
    fetchBuffer(csvUrl),
    fetchBuffer(catalogueUrl).catch(() => null),
  ]);
  const csvText = csvResponse.buffer.toString("utf8");
  const validation = validateDataset(def, csvText);

  const pageHtml = pageResponse ? pageResponse.buffer.toString("utf8") : "";
  const metadata = {
    title: metadataValue(pageHtml, "title") ?? def.title,
    description: metadataValue(pageHtml, "description") ?? null,
    frequency: metadataValue(pageHtml, "frequency") ?? null,
    first_obs: metadataValue(pageHtml, "first_obs") ?? validation.first_obs,
    last_obs: metadataValue(pageHtml, "last_obs") ?? validation.last_obs,
    data_as_of: metadataValue(pageHtml, "data_as_of") ?? null,
    last_updated: metadataValue(pageHtml, "last_updated") ?? null,
    next_update: metadataValue(pageHtml, "next_update") ?? null,
  };

  await mkdir(SNAPSHOT_DIR, { recursive: true });
  const finalPath = path.join(SNAPSHOT_DIR, `${def.id}.csv`);
  const tempPath = `${finalPath}.tmp`;
  await writeFile(tempPath, csvResponse.buffer);
  await rename(tempPath, finalPath);

  return {
    id: def.id,
    file: `${def.id}.csv`,
    source_url: csvUrl,
    csv_url: csvUrl,
    parquet_url: `${DOWNLOAD_BASE}/${def.id}.parquet`,
    catalogue_url: catalogueUrl,
    terms_url: TERMS_URL,
    fetched_at: new Date().toISOString(),
    last_modified: csvResponse.lastModified,
    bytes: csvResponse.buffer.byteLength,
    rows: validation.rows,
    columns: validation.columns,
    sha256: createHash("sha256").update(csvResponse.buffer).digest("hex"),
    metadata,
  };
}

function manifestDatasetPath(manifest, id) {
  return manifest?.datasets?.[id]?.file
    ? path.join(SNAPSHOT_DIR, manifest.datasets[id].file)
    : null;
}

async function checkManifest() {
  const manifest = await loadManifest();
  if (!manifest) throw new Error("No data/manifest.json found; run ingestion first");
  let failures = 0;
  for (const def of DATASETS) {
    const entry = manifest.datasets?.[def.id];
    const file = manifestDatasetPath(manifest, def.id);
    if (!entry || !file || !existsSync(file)) {
      console.error(`MISSING ${def.id}`);
      failures += 1;
      continue;
    }
    const buffer = await readFile(file);
    const hash = createHash("sha256").update(buffer).digest("hex");
    if (hash !== entry.sha256) {
      console.error(`CHECKSUM ${def.id}`);
      failures += 1;
      continue;
    }
    try {
      const validation = validateDataset(def, buffer.toString("utf8"));
      if (validation.rows !== entry.rows) {
        console.error(`ROW COUNT ${def.id}: ${validation.rows} != ${entry.rows}`);
        failures += 1;
      } else {
        console.log(`OK ${def.id} (${entry.rows} rows)`);
      }
    } catch (error) {
      console.error(`INVALID ${def.id}: ${error.message}`);
      failures += 1;
    }
  }
  if (failures) process.exitCode = 1;
}

async function main() {
  const { ids, check } = parseArgs(process.argv.slice(2));
  await mkdir(SNAPSHOT_DIR, { recursive: true });
  if (check) {
    await checkManifest();
    return;
  }

  const previous = await loadManifest();
  const datasets = { ...(previous?.datasets ?? {}) };
  for (const id of ids) {
    const def = DATASETS.find((entry) => entry.id === id);
    if (!def) throw new Error(`Unknown dataset: ${id}`);
    datasets[id] = await ingestOne(def);
  }

  const manifest = {
    schema_version: 1,
    snapshot_id: contentSnapshotId(datasets),
    generated_at: new Date().toISOString(),
    source: "Bank Negara Malaysia",
    source_url: "https://data.bnm.gov.my/",
    terms_url: TERMS_URL,
    attribution: "Source: Bank Negara Malaysia",
    terms_statement:
      "Data and information are subject to Terms of Use for BNM Datasets",
    datasets,
  };
  const tempPath = `${MANIFEST_PATH}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(manifest, null, 2)}\n`);
  await rename(tempPath, MANIFEST_PATH);
  console.log(`Wrote ${path.relative(ROOT, MANIFEST_PATH)} (${manifest.snapshot_id})`);
}

main().catch((error) => {
  console.error(`Ingestion failed: ${error.message}`);
  process.exitCode = 1;
});
