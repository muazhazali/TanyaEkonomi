# TanyaEkonomi FastAPI backend

This is the production API path for TanyaEkonomi. It validates requests, applies rate/concurrency limits, resolves registered series, executes fixed deterministic queries and returns typed evidence, charts, tables and provenance.

## Run with uv

From the repository root:

```bash
cd backend
uv sync --dev
cd ..
pnpm dev:api
```

Or from this directory:

```bash
uv sync --dev
uv run uvicorn app.main:app --reload --port 8000
```

`uv sync` creates `backend/.venv` from `pyproject.toml` + `uv.lock`. `uv run` uses that environment. The `requirements*.txt` files remain as a compatibility fallback for environments without uv.

The service reads `../data` by default (manifest, registry and snapshots). Override with `TANYAEKONOMI_DATA_DIR`.

The Next.js frontend proxies `/api/v1/*` to `http://127.0.0.1:8000` when `TANYAEKONOMI_BACKEND_URL` is set. Without it, the Next.js fallback engine is used.

## Endpoints

- `POST /api/v1/chat` — SSE progress and final structured answer.
- `GET /api/v1/datasets` — catalogue search/filter/pagination.
- `GET /api/v1/datasets/{id}` — metadata, coverage, manifest and provenance.
- `POST /api/v1/query` — bounded analytical query.
- `POST /api/v1/export` — CSV with provenance columns.
- `GET /api/v1/health` — minimal liveness/readiness.

Interactive docs are available locally at `http://127.0.0.1:8000/docs`; do not expose the API port publicly.

## Tests

```bash
uv sync --dev
uv run pytest -q
```

## Configuration

Copy `.env.example` to `.env` for local development. Key variables:

- `TANYAEKONOMI_DATA_DIR` — manifest/registry/snapshot directory.
- `TANYAEKONOMI_ALLOWED_ORIGINS` — optional direct-browser CORS allowlist.
- `TANYAEKONOMI_RATE_LIMIT_PER_MINUTE`, `..._PER_DAY` — per-key limits.
- `TANYAEKONOMI_MAX_CONCURRENCY` — in-process concurrency cap.
- `TANYAEKONOMI_TRUST_PROXY` — trust `X-Forwarded-For` only behind a proxy that strips client values.
- `TANYAEKONOMI_RATE_LIMIT_DISABLED` — tests/local only.

## Safety

- Pydantic rejects unknown fields, invalid identifiers, malformed dates and oversized plans.
- No SQL, Python, shell or user-URL execution.
- CSV text starting with formula characters is neutralised; numbers are not.
- Error responses contain a safe code/message/request ID.
- Chat text is not stored server-side.

This is a reference implementation, not a security-audited deployment. See [`../docs/security.md`](../docs/security.md).
