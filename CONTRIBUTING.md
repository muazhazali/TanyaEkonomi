# Contributing

TanyaEkonomi is a provenance-first project. A contribution that adds an answer is only useful if the source, unit, series and transformation are defensible.

## Setup

```bash
pnpm install
cd backend
uv sync --dev
cd ..
pnpm ingest:check
pnpm registry:check
```

Requires [uv](https://docs.astral.sh/uv/) 0.10+; it creates `backend/.venv` from the lockfile.

Run the app:

```bash
pnpm dev:api   # FastAPI on :8000
pnpm dev       # Next.js on :3000
```

Without `TANYAEKONOMI_BACKEND_URL`, the Next.js API routes use the deterministic TypeScript fallback.

## Before opening a pull request

```bash
pnpm lint
pnpm typecheck
pnpm registry:check
pnpm test
pnpm test:api
pnpm build
```

Or `pnpm check` for the TypeScript gates.

## Data rules

- Do not add bulk upstream datasets to Git.
- Do not add a series without reviewing its metadata, units, coverage and aggregation semantics.
- Do not sum rates, ratios, indices, overlapping monetary aggregates or hierarchical totals.
- Label transformations. Preserve upstream nulls and revisions.
- Keep third-party-only data out until its separate terms are reviewed.
- Update `data/manifest.json` through `pnpm ingest`, not by hand.
- Update the shared registry with `pnpm registry:export`; CI checks for drift.

## Code rules

- Keep the analytical boundary typed. No raw SQL/Python execution tools.
- Validate at the API boundary; keep the registry as the source of truth.
- Add tests for new intents, series resolution, ambiguity and failure states.
- Preserve bilingual content. New user-facing strings need English and Bahasa Melayu.
- Do not add tracking scripts or commit secrets, `.env` files or personal data.
- Keep the UI accessible: keyboard paths, focus states, 320 px layouts, reduced motion and accessible tables.

## Commit and review

- Use a clear, focused commit message.
- Include the data source and expected behavior in the PR description.
- Security-sensitive changes need a short threat note.
- Do not merge a dataset expansion without a measured quality/demand justification.

## Reporting issues

Use the repository issue templates if present. Never include credentials, production data, personal records or unpublished vulnerability details in a public issue.
