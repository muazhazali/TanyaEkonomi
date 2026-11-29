# Evaluation

The PRD calls for a versioned benchmark of at least 100 questions. The reference repository starts with representative intent tests and a small regression set; it does not claim the full benchmark yet.

## Current automated coverage

TypeScript (`pnpm test`):

- Latest OPR.
- Last change date and basis-point movement.
- Trend with a requested start date and step chart.
- Annual value-at lookup.
- FX comparison resolution and quote direction.
- SRR glossary answer.
- Unsupported-topic refusal.
- Follow-up period refinement.
- Compare-with follow-up.
- CSV provenance and formula-injection handling.

Python (`pnpm test:api` and `backend/tests`):

- The same intents through the Python engine.
- FastAPI SSE chat, dataset list/detail, query, export and health.
- Validation failures and unregistered/injection-like identifiers.
- Stale-warning behavior using the full snapshot.

## What to add next

Build `tests/eval/questions.json` with at least 100 pinned cases balanced across:

- BM, English and mixed-language questions.
- Lookup, trend, comparison, ambiguity, unsupported and safety cases.
- Series with irregular decisions, annual items, monthly levels and FX quote directions.
- Missing dates, partial periods, zero baselines and revisions.

Expected answers must be grounded in pinned snapshots and independent calculations, not another model. Score:

- Series resolution.
- Numerical accuracy.
- Provenance completeness.
- Unsupported-claim rate.
- Clarification behavior.
- Deterministic latency (p95 ≤ 2 s).
- End-to-end latency (p95 ≤ 15 s).

## Known accuracy caveats

- A dataset's overall date range is not every series' coverage.
- Annual values are year-end reporting values, not "today".
- FX monthly averages are BNM-published indicators, not TanyaEkonomi aggregations.
- Event series are not regular time series; step charts are display transforms.
- Stale warnings are based on the full snapshot and may still lag upstream.
- The reference deployment does not enable an LLM; narration quality is therefore out of scope for these tests.
