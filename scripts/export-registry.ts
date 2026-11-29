import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { DATASETS, GLOSSARY } from "../src/lib/registry";
import { UNITS } from "../src/lib/units";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUTPUT = path.join(ROOT, "data", "registry.json");

const payload = {
  schema_version: 1,
  source:
    "Generated from src/lib/registry.ts. Do not edit by hand; run pnpm registry:export.",
  datasets: DATASETS,
  glossary: GLOSSARY,
  units: UNITS,
};

const text = `${JSON.stringify(payload, null, 2)}\n`;

if (process.argv.includes("--check")) {
  if (!existsSync(OUTPUT)) {
    console.error("data/registry.json is missing. Run pnpm registry:export.");
    process.exit(1);
  }
  const current = readFileSync(OUTPUT, "utf8");
  if (current !== text) {
    console.error("data/registry.json is out of date. Run pnpm registry:export.");
    process.exit(1);
  }
  console.log("data/registry.json is up to date.");
} else {
  writeFileSync(OUTPUT, text);
  console.log(`Wrote ${path.relative(ROOT, OUTPUT)}`);
}
