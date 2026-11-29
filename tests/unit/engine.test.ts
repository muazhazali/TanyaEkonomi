import assert from "node:assert/strict";
import test from "node:test";

import { handleChat } from "../../src/lib/engine/orchestrator";
import type { ConversationContext } from "../../src/lib/types";

function ask(question: string, context?: ConversationContext | null) {
  return handleChat({
    messages: [{ role: "user", content: question }],
    language: "auto",
    context: context ?? null,
  });
}

test("latest OPR is computed from the validated snapshot", () => {
  const response = ask("What is the latest OPR?");
  assert.equal(response.status, "ok");
  assert.equal(response.intent, "latest");
  assert.equal(response.query_plan?.series[0].dataset_id, "opr_decisions");
  assert.equal(response.query_plan?.series[0].series_id, "opr");
  const headline = response.answer_blocks.find((block) => block.type === "headline");
  assert.ok(headline && headline.type === "headline");
  assert.match(headline.text.en, /2\.75%/);
  assert.equal(response.sources[0]?.dataset_id, "opr_decisions");
  assert.ok(response.sources[0]?.snapshot_id.startsWith("bnm-"));
});

test("last change reports the decision date and basis-point movement", () => {
  const response = ask("When did the OPR last change?");
  assert.equal(response.status, "ok");
  assert.equal(response.intent, "last_change");
  const headline = response.answer_blocks.find((block) => block.type === "headline");
  assert.ok(headline && headline.type === "headline");
  assert.match(headline.text.en, /9 Jul 2025/);
  const paragraph = response.answer_blocks.find((block) => block.type === "paragraph");
  assert.ok(paragraph && paragraph.type === "paragraph");
  assert.match(paragraph.text.en, /25 bps/);
});

test("trend applies the requested start date and uses a step chart for OPR", () => {
  const response = ask("Show the OPR trend since 2004.");
  assert.equal(response.status, "ok");
  assert.equal(response.intent, "trend");
  assert.equal(response.query_plan?.start_date, "2004-01-01");
  const chart = response.answer_blocks.find((block) => block.type === "chart");
  assert.ok(chart && chart.type === "chart");
  assert.equal(chart.spec.type, "step");
  assert.equal(chart.spec.series[0]?.points.length, 142);
});

test("value_at resolves an annual year range and reports the annual value", () => {
  const response = ask("What was federal government revenue in 2024?");
  assert.equal(response.status, "ok");
  assert.equal(response.intent, "value_at");
  assert.equal(response.query_plan?.start_date, "2024-01-01");
  assert.equal(response.query_plan?.end_date, "2024-12-31");
  const headline = response.answer_blocks.find((block) => block.type === "headline");
  assert.ok(headline && headline.type === "headline");
  assert.match(headline.text.en, /324\.62 billion/);
});

test("comparison resolves two FX series with explicit quote direction", () => {
  const response = ask("Compare USD/MYR and SGD/MYR from 2020 to 2025.");
  assert.equal(response.status, "ok");
  assert.equal(response.intent, "compare");
  assert.deepEqual(
    response.query_plan?.series.map((ref) => ref.series_id),
    ["usd_myr_avg", "sgd_myr_avg"],
  );
  const chart = response.answer_blocks.find((block) => block.type === "chart");
  assert.ok(chart && chart.type === "chart");
  assert.equal(chart.spec.series.length, 2);
  assert.match(chart.spec.title.en, /USD\/MYR/);
});

test("glossary answers explain SRR without inventing a value", () => {
  const response = ask("Apakah maksud SRR?");
  assert.equal(response.status, "ok");
  assert.equal(response.intent, "glossary");
  const headline = response.answer_blocks.find((block) => block.type === "headline");
  assert.ok(headline && headline.type === "headline");
  assert.match(headline.text.en, /Statutory Reserve Requirement/);
  assert.equal(response.query_plan, null);
});

test("unsupported topics are declined instead of guessed", () => {
  const response = ask("What is inflation?");
  assert.equal(response.status, "unsupported");
  assert.equal(response.intent, "unsupported");
  const paragraph = response.answer_blocks.find((block) => block.type === "paragraph");
  assert.ok(paragraph && paragraph.type === "paragraph");
  assert.match(paragraph.text.en, /validated/i);
});

test("refinement carries the previous series and changes only the period", () => {
  const first = ask("What is the latest OPR?");
  assert.ok(first.context);
  const second = ask("What about 2024?", first.context);
  assert.equal(second.status, "ok");
  assert.equal(second.intent, "value_at");
  assert.equal(second.query_plan?.series[0].series_id, "opr");
  assert.equal(second.query_plan?.start_date, "2024-01-01");
  assert.equal(second.query_plan?.end_date, "2024-12-31");
});

test("compare-with follow-up keeps the previous series", () => {
  const first = ask("Show the USD/MYR trend.");
  assert.ok(first.context);
  const second = ask("Compare with SGD.", first.context);
  assert.equal(second.status, "ok");
  assert.equal(second.intent, "compare");
  assert.deepEqual(
    second.query_plan?.series.map((ref) => ref.series_id),
    ["usd_myr_avg", "sgd_myr_avg"],
  );
});
