# Architecture

## Reference topology

```mermaid
flowchart LR
  B[Browser] --> N[Next.js UI]
  N -->|same-origin /api/v1| P[Next.js API proxy]
  P --> F[FastAPI backend]
  F --> R[Shared registry]
  F --> M[Manifest + CSV snapshots]
  P -. fallback when FastAPI is absent .-> T[Deterministic TypeScript engine]
  T --> M
```

The reference deployment deliberately keeps the analytical boundary small and inspectable:

1. The browser sends a bounded question. Conversation history lives in browser local storage; it is not retained server-side.
2. Next.js `/api/v1/*` routes proxy to FastAPI when `TANYAEKONOMI_BACKEND_URL` is configured. If the backend is unreachable, the routes fall back to the TypeScript engine for local UI work and tests.
3. FastAPI validates the request with Pydantic, applies rate limits and concurrency caps, resolves a registered series, executes a fixed query and returns typed evidence.
4. The response contains localized answer blocks, a chart specification, an accessible table, sources, warnings and the snapshot ID. The UI renders structured blocks; it never renders raw model HTML.

## Why two engines?

- **FastAPI is the production path.** It owns request contracts, rate limiting, provenance and API tests. Python dependencies are locked with **uv** in `backend/pyproject.toml` + `backend/uv.lock`; `uv sync --dev` creates `backend/.venv`.
- **The TypeScript engine is a deterministic reference/fallback.** It keeps the demo usable without Python and exercises the same contracts in the test suite. It is not a second production service.
- **The registry is shared.** `src/lib/registry.ts` is the reviewed source; `pnpm registry:export` generates `data/registry.json`; `pnpm registry:check` fails CI if they drift.

## Data path

```text
Registered BNM HTTPS CSV
  -> scripts/ingest.mjs
     - allowlist, no redirects, 8 MiB cap
     - column/date/number/row-count validation
     - atomic write
  -> data/snapshots/*.csv
  -> data/manifest.json (snapshot ID, SHA-256, row counts, source metadata)
  -> query engine (series filters + registered measures)
  -> typed evidence + chart + table + sources
```

No raw dataset rows are sent to a language model. No user or model text is used as SQL, Python, a file path or a URL.

## Deployment path

The PRD's production target is an unprivileged Proxmox LXC with native systemd services and Cloudflare Tunnel. Example units are in [`deploy/systemd/`](../deploy/systemd/README.md); tunnel configuration, backups, monitoring and host hardening remain deployment tasks, not committed infrastructure.

Recommended process layout:

- `tanyaekonomi-web`: Next.js on a private loopback port.
- `tanyaekonomi-api`: FastAPI on a private loopback port.
- `tanyaekonomi-ingest`: scheduled ingestion with write access to `data/snapshots` and `data/manifest.json`.
- The API and web processes read the snapshot; only ingestion publishes new snapshots.
- Put Cloudflare Tunnel in front of the local reverse proxy. Do not expose the Proxmox UI, host SSH or database ports.

## Deviations from the PRD

| PRD proposal | Reference implementation |
|---|---|
| Separate restricted query worker + DuckDB | In-process deterministic engine over small CSVs. A separate worker and DuckDB remain the hardening path. |
| FastAPI backend | Implemented in `backend/`. Next.js proxies to it; a TS fallback exists for development. |
| LLM provider integration | Not enabled. The deterministic answer path is complete and safer for the reference. |
| Monorepo `apps/web` + `services/*` | Frontend remains at the repository root; backend is `backend/`; shared data is `data/`. |
| 10–20 validated datasets | 8 validated queryable datasets + 4 catalogue-only entries. Expansion is intentionally review-gated. |

## Known constraints

- No cross-dataset joins beyond registered comparisons.
- Event series (OPR, SRR) are not joined point-for-point; comparisons show separate lines and warn.
- Missing values are skipped, not interpolated.
- Trend and comparison charts downsample to 500 points; statistics and CSV use all observations.
- The stale-data warning is based on the latest full-snapshot observation, not the selected query window.
