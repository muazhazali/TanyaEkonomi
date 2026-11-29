import assert from "node:assert/strict";
import test from "node:test";

import { escapeCsvCell, toCsv } from "../../src/lib/csv";
import { buildExportCsv } from "../../src/lib/export";
import { makePlan } from "../../src/lib/engine/answer";

test("CSV export includes provenance and exactly the selected observations", () => {
  const plan = makePlan(
    "trend",
    [{ dataset_id: "opr_decisions", series_id: "opr" }],
    "2020-01-01",
    "2020-12-31",
  );
  const { csv, filename } = buildExportCsv(plan);
  const lines = csv.trim().split("\r\n");
  assert.match(filename, /^tanyaekonomi-bnm-[a-f0-9]+-\d{8}T\d{6}Z\.csv$/);
  assert.match(
    lines[0],
    /dataset_id,dataset_title,series_id,series_label,date,value,unit,source,source_url,terms_url,snapshot_id,as_of,transformation/,
  );
  const body = lines.slice(1);
  assert.ok(body.length >= 1);
  for (const line of body) {
    assert.match(line, /^opr_decisions,/);
    assert.match(line, /Bank Negara Malaysia/);
    assert.match(line, /data\.bnm\.gov\.my/);
    assert.match(line, /bnm-[a-f0-9]+/);
  }
  assert.ok(body.some((line) => line.includes("2020-03-03,2.5")));
  assert.ok(body.every((line) => line.slice(0, 10) >= "2020-01-01"));
});

test("CSV cells neutralise formula-like text but not numbers", () => {
  assert.equal(escapeCsvCell("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(escapeCsvCell("+cmd"), "'+cmd");
  assert.equal(escapeCsvCell(-1), "-1");
  assert.equal(escapeCsvCell(2.75), "2.75");
  assert.equal(escapeCsvCell('a,b"c'), '"a,b""c"');
  assert.equal(toCsv([["a", "b"], [1, null]]), "a,b\r\n1,\r\n");
});
