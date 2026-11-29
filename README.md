# TanyaEkonomi

**Ask questions about Malaysia's economy and get verified, source-linked answers from official Bank Negara Malaysia (BNM) data.**

TanyaEkonomi is an independent, bilingual, open-source financial data assistant. It combines a Next.js interface with a FastAPI backend and a small, validated BNM snapshot. Numbers are produced by deterministic, typed queries, not by a language model.

> TanyaEkonomi is an independent project and is not affiliated with, operated by or endorsed by Bank Negara Malaysia. AI-generated explanations may contain errors. Information is provided for educational and analytical purposes, not personalised financial or investment advice.

---

## What is implemented

- Anonymous, bilingual (Bahasa Melayu / English) chat with follow-up context, cancel, retry and browser-local history.
- Eight validated queryable datasets with registered series, units, transformations and provenance:
  - OPR decisions
  - Annual federal government finance
  - Payment channels (monthly)
  - International reserves (monthly)
  - Kijang Emas prices (monthly)
  - SRR decisions
  - Exchange rates (monthly)
  - Monetary aggregates (monthly)
- Four catalogue-only datasets marked `discovered` and excluded from answers until reviewed.
- Latest value, value at a date, trend, descriptive statistics, last change and compatible comparisons.
- Accessible SVG charts (line, step, bar), bilingual accessible tables and full CSV export with provenance columns.
- Catalogue search/filter, dataset detail pages, methodology, variables, official download links and data freshness.
- Deterministic FastAPI backend with Pydantic validation, bounded payloads, rate limits and CORS/security headers.
- Next.js `/api/v1/*` routes proxy to FastAPI; a deterministic TypeScript engine is kept as an offline fallback for UI development and tests.
- Reproducible ingestion with schema validation, checksums, a manifest and atomic writes.
- Unit tests for both engines, API tests, lint, typecheck and a production build.

### Not implemented yet

- Optional LLM narration/provider integration (the reference deployment is deterministic-only).
- Installation and hardening of the example systemd units, backups, monitoring and the full Proxmox/Cloudflare deployment. Example units are in `deploy/systemd/`.
- Versioned snapshot history and a one-command rollback. The manifest and files are written atomically and checksummed, but deployment-level backups are currently required for rollback to an older upstream revision.
- DuckDB query worker, OS-level worker isolation and the full threat-model test suite.
- Playwright/axe end-to-end and accessibility automation.
- The full 100-question benchmark; the current tests cover representative intents and edge cases.
- Accounts, server-side chat retention, arbitrary SQL/Python, uploads and forecasts (intentionally out of MVP scope).

See [`PRD.md`](./PRD.md) for the full product specification and roadmap.

---

## Architecture

```text
Browser
  │
  ▼
Next.js (root)  ── /api/v1/* proxy ──►  FastAPI (backend/)
  │                                      │
  │                                      ├── shared registry  data/registry.json
  │                                      ├── manifest         data/manifest.json
  │                                      └── validated CSVs   data/snapshots/
  │
  └── deterministic TypeScript fallback (src/lib/engine) when FastAPI is not configured
```

- **Frontend:** Next.js 16, React 19, Tailwind CSS v4, custom accessible SVG charts.
- **Backend:** FastAPI, Pydantic, Python 3.11+ managed by **uv** (`.venv` + `uv.lock`), standard-library CSV loading. The reference snapshot is small enough to run offline.
- **Shared registry:** `src/lib/registry.ts` is the reviewed source. `pnpm registry:export` generates `data/registry.json` for Python; `pnpm registry:check` prevents drift.
- **Data:** `data/manifest.json` contains the snapshot ID, checksums, row counts, source URLs and catalogue metadata. `pnpm ingest` refreshes it.

The PRD proposes a split query worker and DuckDB. Those remain a production-hardening path; this reference uses a bounded in-process deterministic engine so the full demo can run on a laptop or a small LXC.

---

## Quick start

### Prerequisites

- Node.js 24+
- pnpm 11+
- [uv](https://docs.astral.sh/uv/) 0.10+ (Python 3.11+; uv creates `backend/.venv`)

### 1. Install

```bash
pnpm install
cd backend
uv sync --dev
cd ..
```

`uv sync --dev` creates `backend/.venv` and installs the locked runtime and test dependencies from `backend/uv.lock`. The `requirements*.txt` files are kept as a compatibility fallback for environments without uv.

For convenience: `pnpm api:sync` runs the uv sync step; `pnpm api:lock` refreshes the lockfile.

### 2. Use the included snapshot

A small validated snapshot is included under `data/snapshots/`. To refresh it from the registered BNM CSV endpoints:

```bash
pnpm ingest
pnpm ingest:check
```

Only registered HTTPS endpoints are fetched. The script refuses redirects, caps responses at 8 MiB, validates columns/dates/numbers/row counts, writes atomically and updates the manifest checksum.

### 3. Run the backend

```bash
pnpm dev:api
```

This runs `uv run uvicorn app.main:app` from `backend/` on `http://127.0.0.1:8000`, using the uv-managed `backend/.venv`.

### 4. Run the frontend

Create `.env.local` (never commit it):

```env
TANYAEKONOMI_BACKEND_URL=http://127.0.0.1:8000
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_REPOSITORY_URL=https://github.com/your-org/tanyaekonomi
```

Then:

```bash
pnpm dev
```

Open <http://localhost:3000>. If `TANYAEKONOMI_BACKEND_URL` is unset or the backend is unreachable, the Next.js API routes use the deterministic TypeScript fallback. This is convenient for UI work; the FastAPI service is the production path.

### Production build

```bash
pnpm build
pnpm start
```

---

## Environment variables

| Variable | Side | Purpose |
|---|---|---|
| `TANYAEKONOMI_BACKEND_URL` | Server | FastAPI base URL used by the Next.js proxy. Empty means use the TS fallback. |
| `TANYAEKONOMI_DATA_DIR` | Server | Override the data directory (default: `./data`). |
| `NEXT_PUBLIC_SITE_URL` | Browser | Canonical site URL for metadata. |
| `NEXT_PUBLIC_REPOSITORY_URL` | Browser | GitHub link in the header, About page and footer. |
| `TANYAEKONOMI_RATE_LIMIT_PER_MINUTE` | Server | Fallback chat/query/export limit (default 10). |
| `TANYAEKONOMI_RATE_LIMIT_PER_DAY` | Server | Daily limit (default 50). |
| `TANYAEKONOMI_MAX_CONCURRENCY` | Server | Fallback concurrency cap (default 4). |
| `TANYAEKONOMI_RATE_LIMIT_DISABLED` | Server | Set to `1` only for local tests. |
| `TANYAEKONOMI_TRUST_PROXY` | Server | Set to `1` only behind a trusted proxy that strips client-supplied `X-Forwarded-For`. |

Backend-specific variables are documented in [`backend/.env.example`](./backend/.env.example). Never put provider keys in `NEXT_PUBLIC_*` variables.

---

## API

All endpoints are under `/api/v1`. Error bodies contain a safe `code`, `message` and `request_id`.

| Endpoint | Purpose |
|---|---|
| `POST /api/v1/chat` | SSE progress events and a final structured answer. |
| `GET /api/v1/datasets` | Paginated catalogue with search and filters. |
| `GET /api/v1/datasets/{id}` | Registered metadata, coverage, provenance and manifest. |
| `POST /api/v1/query` | Validated, bounded analytical query. |
| `POST /api/v1/export` | CSV export with dataset/series metadata and attribution. |
| `GET /api/v1/health` | Minimal liveness/readiness response. |

`POST /api/v1/chat` accepts at most 12 messages of 2,000 characters each plus bounded follow-up context. Plans accept only registered dataset/series IDs, fixed operations, ISO dates and a limit up to 50,000 rows. There is no raw SQL, Python, shell or user-supplied URL tool.

Example:

```bash
curl -N http://localhost:8000/api/v1/chat \
  -H 'content-type: application/json' \
  -H 'x-session-id: demo-1' \
  -d '{"messages":[{"role":"user","content":"What is the latest OPR?"}],"language":"en"}'
```

---

## Data and licensing

- Source: **Bank Negara Malaysia**, <https://data.bnm.gov.my/>.
- Terms: <https://data.bnm.gov.my/terms-of-use>.
- Required attribution: `Source: Bank Negara Malaysia`.
- Required statement: `Data and information are subject to Terms of Use for BNM Datasets`.
- The software is licensed under **GNU AGPL v3.0**. The software licence does **not** apply to upstream data.
- Do not commit bulk upstream datasets. This repository includes only small validated snapshots for reproducibility; see [`data/README.md`](./data/README.md).

TanyaEkonomi does not reproduce BNM logos, emblems or trademarks on data, and does not imply endorsement.

---

## Testing and quality gates

```bash
pnpm lint
pnpm typecheck
pnpm registry:check
pnpm test          # TypeScript engine + CSV tests
pnpm test:api      # FastAPI API + engine tests
pnpm check         # lint + typecheck + registry + TS tests
pnpm build
```

The TS tests cover latest/last-change/trend/value-at/comparison/glossary/unsupported intents, follow-up context, compare-with follow-ups and CSV provenance/injection handling. The Python tests cover the same intents through the FastAPI boundary, validation failures, SSE, query, export and health.

---

## Repository layout

```text
├── backend/                 # FastAPI service, deterministic Python engine, tests
│   ├── app/
│   │   ├── engine/          # intent, dates, resolution, query, answers
│   │   ├── data.py          # manifest + CSV snapshot reader
│   │   ├── main.py          # API routes, middleware, error handling
│   │   └── models.py        # Pydantic request contracts
│   └── tests/
├── data/
│   ├── manifest.json        # snapshot ID, checksums, provenance
│   ├── registry.json        # generated shared registry for Python
│   └── snapshots/           # small validated BNM CSVs
├── deploy/systemd/          # example service units and daily ingest timer
├── scripts/
│   ├── ingest.mjs           # controlled ingestion + validation
│   └── export-registry.ts   # TS registry -> data/registry.json
├── src/
│   ├── app/                 # Next.js pages and /api/v1 routes
│   ├── components/          # chat, charts, tables, catalogue, design system
│   └── lib/                 # registry, snapshot loader, TS fallback engine
├── tests/unit/              # TypeScript tests
└── PRD.md
```

---

## Security and limitations

- Chat, analytical query and export requests are bounded by payload limits, timeouts, rate limits and a concurrency cap. Catalogue and health responses are lightweight and not counted against the chat quota.
- The analytical engine accepts only registered identifiers and fixed operations; it never executes arbitrary SQL/Python.
- Responses are rendered from typed blocks; no raw model HTML, chart callbacks or user-supplied URLs.
- Secrets stay server-side in `.env` files that are not committed.
- The reference deployment is not security-audited. Review [`docs/security.md`](./docs/security.md) before a public launch.
- Coverage is intentionally small. Unsupported topics are declined rather than guessed.
- Descriptive answers only: no forecasts, causal claims or personalised financial advice.
- Upstream revisions, missing values and publication delays are preserved honestly; always verify important figures against the official BNM source.

---

## Contributing

See [`CONTRIBUTING.md`](./CONTRIBUTING.md). In short: keep data provenance explicit, do not add unsupported series, add tests for new intents, and run `pnpm check` plus `pnpm test:api` before opening a pull request.

Security issues: see [`SECURITY.md`](./SECURITY.md). Do not include secrets, production data or personal information in public issues.

## Licence

Software: **GNU AGPL v3.0** — see [`LICENSE`](./LICENSE). Data: subject to BNM's terms; see [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).
