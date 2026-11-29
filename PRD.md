# TanyaEkonomi — Product Requirements Document

**Version:** 0.2 · **Status:** Approved for implementation · **Date:** 29 November 2026  
**Product:** Independent, open-source Malaysian financial data assistant  
**Primary source:** [data.bnm.gov.my](https://data.bnm.gov.my/)  
**Deployment:** Self-hosted on Proxmox LXC · **Repository:** Public GitHub

## 1. Problem statement

Malaysia's financial statistics are publicly accessible, but finding the right dataset, understanding financial terminology, selecting the correct series and interpreting numerical results can still require specialist knowledge. BNM's catalogue lists 215 datasets at the time of writing, with varying coverage, frequencies, units and definitions. The portal already provides search, downloads, interactive charts and econometric tools; TanyaEkonomi must complement rather than duplicate these capabilities.

| Problem | User impact | Proposed response |
|---|---|---|
| Dataset discovery | Manual searching across many datasets | Natural-language dataset and series search |
| Financial terminology | Misunderstanding rates, units and economic concepts | Plain-language explanations in BM and English |
| Technical barriers | SQL, Python and statistical tools may be unfamiliar | Validated analytical tools behind a chat interface |
| Fragmented series | Comparisons require manual alignment | Explicit, compatible time-series comparisons |
| Verification | AI-generated statistics can be inaccurate | Deterministic computations and traceable sources |

These are product hypotheses, not validated user research. Before expanding scope, interview students, analysts and interested members of the public; test whether the assistant reduces time and errors relative to the existing portal.

## 2. Product vision and goals

**Vision:** Ask a question about Malaysia's economy and receive a clear, verifiable, data-backed answer without needing to code.

**Value proposition:** From official financial data to understandable insights in one conversation.

- Make financial data discoverable in Bahasa Melayu (BM), English and mixed-language questions.
- Return verified statistics, charts, tables and source links, not model-generated numbers.
- Make the system transparent, affordable to operate, secure by default and reproducible by contributors.
- Preserve a distinctly independent identity and avoid implying official BNM endorsement.

### Target users

| Persona | Primary job to be done |
|---|---|
| General public | Understand OPR, exchange rates and economic trends |
| Students | Locate data and interpret charts for assignments |
| Researchers and analysts | Retrieve, compare and export reproducible series |
| Journalists and SMEs | Find official historical figures and contextual trends |

## 3. Scope and priorities

**P0 = release blocker; P1 = next iteration; P2 = future.**

| Capability | Priority |
|---|---|
| Anonymous, bilingual chat with follow-ups | P0 |
| Searchable catalogue, dataset metadata and coverage | P0 |
| Latest value, historical value, date-range trends and simple descriptive statistics | P0 |
| Line/step/bar charts, accessible tables and CSV export | P0 |
| Source links, units, as-of dates, methodology and attribution | P0 |
| Scheduled ingestion, last-known-good snapshot and health checks | P0 |
| Light/dark themes and responsive mobile UI | P0 |
| Curated cross-series comparisons with frequency alignment | P0 |
| Broader cross-dataset joins, optional server-saved chats | P1 |
| Correlation, regression and forecasting with diagnostics | P1/P2 |
| Other Malaysian data portals and public API | P2 |

**Out of MVP:** personalised financial advice, buy/sell recommendations, real-time trading, arbitrary Python/SQL execution, user file uploads, account registration, persistent server-side chat history, public admin panel, and autonomous browsing. No claim to cover every catalogue series until it is validated. Avoid inflation, GDP or other topics not available from the approved data sources.

## 4. User experience and design system

### 4.1 Design direction

Use the information hierarchy of [BNM's portal](https://data.bnm.gov.my/) as inspiration: simple navigation, restrained typography, data-first layouts, clear metadata, bilingual controls and light/dark mode. Do not copy its official logo, branding, source code or design assets without permission. TanyaEkonomi has its own wordmark and an independent disclaimer.

Proposed tokens (not sampled from BNM's CSS; adjust after visual review):

| Token | Light theme | Dark theme |
|---|---|---|
| Background | `#FFFFFF` | `#0F172A` |
| Surface | `#F8FAFC` | `#1E293B` |
| Primary text | `#0F172A` | `#F1F5F9` |
| Muted text | `#475569` | `#CBD5E1` |
| Border | `#E2E8F0` | `#334155` |
| Accent | `#1D4ED8` | `#93C5FD` |

Use system sans-serif or self-hosted Inter; tabular numbers for data; 4/8 px spacing scale; 6–10 px radius; subtle borders; minimal shadows; no decorative gradients. Charts use a colourblind-aware palette, visible units and alternative table views. Validate WCAG 2.2 AA contrast, keyboard navigation, focus states and reduced-motion settings.

### 4.2 Pages

| Route | Purpose |
|---|---|
| `/` | Chat landing page and active conversation; examples and data freshness |
| `/datasets` | Search/filter catalogue by topic, frequency and coverage; status badges |
| `/datasets/[id]` | Description, variables, units, coverage, chart/table preview, methodology and source/download links |
| `/about` | Mission, architecture overview, limitations, GitHub and independent status |
| `/privacy` | Privacy policy including AI provider processing and retention |
| `/terms` | Data attribution, BNM terms link, application terms and disclaimer |

### 4.3 Desktop and mobile layout

```text
DESKTOP
+------------------------------------------------------------+
| TanyaEkonomi   Chat   Datasets   About     BM/EN  Theme  GitHub |
+------------------------------------------------------------+
|             Ask about Malaysia's economy                   |
|             Suggested questions / topics                   |
|                                                            |
| User question                                              |
| Answer: headline + explanation                             |
| Chart / accessible table / CSV                             |
| Source links • units • data as of • methodology            |
|                                                            |
| [ Ask a follow-up question ...                     Send ]  |
+------------------------------------------------------------+

MOBILE
+--------------------------+
| TanyaEkonomi   BM/EN  ☰  |
| Question                 |
| Answer                   |
| Responsive chart         |
| [Table] [Download]       |
| Sources / data date      |
|                          |
| [ Ask a question   Send] |
+--------------------------+
```

- Desktop: centred reading area (~800–960 px), full-width charts; catalogue may have a filter sidebar.
- Mobile: single column, collapsible menu/filters, no page-level horizontal overflow, scrollable table region with caption and accessible controls. Sticky composer must respect virtual keyboard and safe areas.
- Support widths from 320 px, touch targets preferably ≥44 px, streaming with cancel/retry, reduced-motion option and screen-reader status announcements. Question language is auto-detected per message (BM or English); the UI language preference remains an independent control.
- Required states: loading, streaming, empty, no matching dataset, ambiguous question, missing dates, partial/stale data, provider failure, offline and quota exceeded.

## 5. Functional requirements

| ID | Requirement | Acceptance criteria |
|---|---|---|
| FR-01 | Natural-language chat | BM/EN input, follow-up context, cancel and retry; clear unsupported requests |
| FR-02 | Dataset retrieval | Rank metadata, resolve series dimensions and show candidates if ambiguous |
| FR-03 | Deterministic execution | Validated typed query plan; query only approved local datasets; no LLM arithmetic |
| FR-04 | Analysis | Latest/at-date, trends, change, mean/min/max and curated comparisons |
| FR-05 | Visualisation | Time series line chart; step chart for policy rates; bar for categories; no fabricated points |
| FR-06 | Provenance | Every numerical answer includes dataset links, period, units, source and data freshness |
| FR-07 | Follow-ups | Carry forward resolved series, period and operation; changing one constraint preserves others |
| FR-08 | Export | CSV contains exactly the returned observations, unit/series metadata and attribution via companion metadata file or explicit columns |
| FR-09 | Catalogue | Search all discovered metadata; clearly distinguish queryable, pending review and unavailable datasets |
| FR-10 | Ingestion | Automatic sync, schema validation, atomic publication, rollback and alerts |
| FR-11 | Safety | Reject arbitrary SQL/code, unsafe inputs, personal advice and unsupported numerical claims |
| FR-12 | Accessibility | Core chat/catalogue workflows usable at 320 px and with keyboard/screen reader |

### Example queries for the MVP

- “Berapakah OPR terkini?” / “When did the OPR last change?”
- “Show the OPR trend since 2004.”
- “Bandingkan MYR/USD dan MYR/SGD dari 2020 hingga 2025.” (Specify FX rate type/time, quote direction and normalization.)
- “What was federal government revenue in 2024?”
- “Show the annual trend of digital payment volume for the last five complete years.” (Only if supported by a validated source.)
- “Apakah maksud SRR?” (Explain from curated metadata or clearly labelled educational definitions.)

## 6. Data strategy

Use BNM's published Parquet downloads as the primary analytical source, with CSV as an explicitly supported fallback and official API adapters where verified and useful. The official catalogue links to an API portal; do not assume specific API endpoints, authentication, limits or a complete machine-readable catalogue until tested.

### 6.1 Initial coverage

Index the catalogue metadata when a permitted reliable discovery method is available. Start with approximately 10–20 validated datasets covering policy rates, exchange rates, money supply, government finance, banking loans/deposits, gold, digital payments and reserves. Prioritise based on test questions; expand by adding reviewed mappings rather than hard-coding the total dataset count.

Confirmed examples: [`opr_decisions`](https://data.bnm.gov.my/data-catalogue/opr_decisions), [`federal_finance_annual`](https://data.bnm.gov.my/data-catalogue/federal_finance_annual), [`payment_channels_monthly`](https://data.bnm.gov.my/data-catalogue/payment_channels_monthly).

### 6.2 Metadata registry

Every approved dataset entry records:

- Stable dataset ID, title/description in both languages when available, topic, source owner, licence and official URLs.
- Source format, schema, date column, frequency, start/end, published/next update when available, ingestion time, snapshot ID and checksum.
- Series dimensions and valid values, display labels, units, scale, rate/stock/flow/index semantics, methodology, missing-value conventions and aggregation rules.
- Availability: `discovered`, `validated`, `stale`, `quarantined` or `retired`; separate queryability flag for supported tools.

Never treat a dataset's overall date range as the coverage of every series. Distinguish observation date, source publication date and local ingestion timestamp.

### 6.3 Pipeline

```mermaid
flowchart LR
  A[Official catalogue / downloads / API] --> B[Scheduled ingestion]
  B --> C[Staging and schema validation]
  C -->|Valid| D[Versioned Parquet snapshots]
  C -->|Invalid| Q[Quarantine and alert]
  D --> E[Atomic active manifest]
  E --> F[Read-only DuckDB query engine]
  E --> G[SQLite metadata and FTS index]
```

- Initial full ingestion; then poll on a configurable schedule (default daily, Malaysia time), honour published update cadence, conditional requests and upstream limits. Back off on `429`/5xx. Do not poll every source aggressively.
- Allow only approved HTTPS hosts/paths and registered download URLs. Apply bounded network timeouts, download size, concurrency and file validation. Never follow redirects to private/unapproved targets.
- Validate schema/types, uniqueness of series-date keys where applicable, coverage, plausible unit mapping, non-finite values and record counts. Preserve legitimate historical revisions, missing dates and upstream nulls.
- Publish immutable snapshots and a manifest atomically; retain prior valid versions with configurable disk budget. On upstream or validation failure, keep last-known-good data and report freshness honestly. Do not silently substitute unrelated series.
- Exclude third-party-only datasets until their separate usage terms have been reviewed. Keep a licence inventory.

## 7. Architecture and recommended stack

Single-host, modular monolith first; no Kubernetes or separate vector database required for MVP. Local analytical storage keeps the portal usable during upstream interruptions. The LLM provider defaults to Ollama Cloud and is configurable; credentials stay server-side in `.env`.

```mermaid
flowchart TD
  U[Browser] --> CF[Cloudflare HTTPS / edge protections]
  CF --> T[Cloudflare Tunnel]
  T --> R[Local reverse proxy]
  R --> W[Next.js UI]
  R --> A[FastAPI backend]
  A --> O[LLM orchestrator]
  O --> L[Ollama Cloud model provider]
  O --> M[Metadata retrieval: SQLite FTS5]
  O --> V[Typed plan validator]
  V --> X[Restricted query worker]
  X --> D[DuckDB / approved Parquet files]
  X --> S[Deterministic analytics and evidence]
  S --> A
  J[Separate scheduled ingestion job] --> D
  J --> M
```

| Layer | Default choice |
|---|---|
| Frontend | Next.js + TypeScript + Tailwind CSS |
| UI primitives | Accessible components (e.g. shadcn/ui), Lucide icons |
| Charts | Apache ECharts with accessible table fallback |
| Backend | Python + FastAPI + Pydantic |
| Search | SQLite FTS5 + bilingual synonyms; optional semantic search later |
| Data | Parquet + DuckDB; Polars if needed for ingestion |
| AI | Provider-neutral tool-calling adapter; default Ollama Cloud with server-only credentials via `.env` |
| State/cache | Bounded in-process cache and SQLite for metadata/operational counters; Redis optional |
| Tests | pytest, Vitest, Playwright, axe |
| Hosting | Unprivileged Proxmox LXC, systemd services/timers, reverse proxy + Cloudflare Tunnel |
| CI | GitHub Actions, lint, tests, dependency/security scans and build |

Use Elasticsearch only if retrieval evaluation shows the simpler search layer is insufficient. Pin supported dependency versions at implementation time.

## 8. AI query and analysis design

**Principle:** Use retrieval for metadata and glossary; use tools for numerical facts. Do not embed or feed every raw numeric row into an LLM. Do not let the model invent dataset IDs, values, units, SQL fragments or source URLs.

1. Classify intent: explain, discover, lookup, trend, comparison, summary or unsupported.
2. Retrieve metadata candidates with BM/EN aliases (e.g. OPR / kadar dasar semalaman).
3. Resolve exact series, dates, units, source and operation. Ask one question or offer choices if material ambiguity remains.
4. Model emits typed tool arguments; server validates against the registered schema and allowlisted operations.
5. Worker builds parameterised, fixed-template queries; computes results; returns bounded evidence, statistics, quality flags and provenance.
6. Render verified numerical claims from tool results (prefer structured templates); model explains context without introducing unsupported numbers or causal claims. Validate references and numeric claims before rendering; fallback to deterministic output if validation fails.
7. Keep bounded conversation state for follow-ups; carry resolved query parameters explicitly rather than trusting conversational recall.

### Tool contract (illustrative)

```json
{
  "dataset_id": "opr_decisions",
  "series_id": "registry-defined-series-id",
  "operation": "trend",
  "start_date": "2004-01-01",
  "end_date": null,
  "filters": {},
  "frequency": "native",
  "limit": 500
}
```

Tool names: `search_datasets`, `describe_dataset`, `resolve_series`, `query_series`, `compare_series`, `summarise_series`, `explain_glossary`. All are read-only. Input models reject unknown fields, validate lengths/enums and enforce tool-call, row and execution budgets. Never expose a raw SQL or Python execution tool in production.

### Statistical correctness rules

- Use latest available observation, never assume today's date means data is current.
- Preserve irregular OPR decisions; a step chart may carry a rate forward for display only and must label this transformation. Do not treat decisions as a regular series.
- Distinguish percentage change from percentage-point change; handle zero baselines and missing values explicitly.
- Do not sum rates, ratios, index values or balance-sheet stocks indiscriminately. Aggregation must be registered per series; align time periods and units, label currency quote direction and avoid combining incompatible categories.
- Report actual comparison window and observations; distinguish complete periods from partial periods. Do not interpolate or fill missing values without explicit, labelled rules.
- Trend statements are descriptive; correlations do not establish causality. Forecasting and inferential models require separate validation and are not MVP promises.

## 9. Application API

Same-origin JSON/SSE API; version `/api/v1`. Public endpoints are rate-limited. Error responses include a safe code, readable message and request ID, not a traceback.

| Endpoint | Function |
|---|---|
| `POST /api/v1/chat` | Accept bounded messages and language; stream structured progress/final response |
| `GET /api/v1/datasets` | Paginated catalogue and filters |
| `GET /api/v1/datasets/{id}` | Registered metadata and provenance |
| `POST /api/v1/query` | Validated, bounded analytical query |
| `POST /api/v1/export` | Regenerate export from a validated query/snapshot; size limit |
| `GET /api/v1/health` | Minimal liveness/readiness; no system details |

Response contract: `request_id`, `status`, `answer_blocks`, `query_plan`, `tables`, `chart_specs`, `sources`, `warnings`, `snapshot_id`. Chart specs use strict schemas (no arbitrary JS/HTML); sources derive from registry, not LLM. Send status events such as `searching`, `querying`, `complete`, `error`; never expose private prompts, hidden reasoning or secrets. Final factual answer should be validated before streaming it to users. No external URLs supplied by users are fetched.

## 10. Security and privacy requirements

### Threat model

Assume anonymous internet users, automated bots, prompt injection, malicious query arguments, compromised dependencies, upstream changes and attempts to exhaust CPU, memory, disk or paid model credits. Treat all prompts, model outputs, external metadata and files as untrusted data.

| Risk | Mandatory control |
|---|---|
| SQL injection / arbitrary filesystem reads | Typed allowlisted plans; server-side SQL templates; bind values; validate identifiers against registry. Query worker may read only approved files. Disable DuckDB extension loading/autoinstall and external access after registering approved local sources; verify settings against pinned version. No ATTACH, COPY, arbitrary SQL, shell or network access. |
| Prompt injection | Separate trusted instructions from untrusted data, constrain tools, deny privileged operations, never include secrets in model context. Do not rely on prompts alone for authorization. |
| XSS / malicious model output | Render Markdown using sanitisation and an HTML/URL allowlist; no raw HTML, arbitrary scripts or chart callbacks. Enforce CSP, `nosniff`, frame restrictions and safe external links. Escape CSV formula-like cells where appropriate. |
| SSRF / path traversal | No user-directed fetches; registered IDs map to fixed paths; verify canonical paths, allowlisted upstream HTTPS destinations and redirects. Limit private network access. |
| Abuse and cost exhaustion | Edge and application limits; quotas per session/IP, global budget/circuit breaker, concurrent-request cap, token/tool limits, payload limits, timeouts and cancellation. |
| Secrets exposure | Server-only provider keys; protected environment files outside repository; no keys in client bundles, logs, examples, screenshots or CI output. Rotate leaked credentials. |
| Cross-origin abuse | Same-origin requests, reject unexpected origins on state-changing/expensive endpoints; narrow CORS if required. If cookies/accounts are later added, use Secure/HttpOnly/SameSite cookies and CSRF protection. |
| Dependency compromise | Lockfiles, minimal dependencies, automated vulnerability scanning, secret scanning, protected main branch and reviewed CI changes. |
| Data corruption / upstream failures | Schema validation, immutable snapshots, integrity checks, backup, rollback and stale-data warnings. |
| LXC compromise | Unprivileged container, minimal services, no host device passthrough or privileged nesting, dedicated users, firewall isolation, AppArmor/seccomp defaults, patching and least-privilege filesystem mounts. |

### Default operational limits (tune after load testing)

- Maximum question length: 2,000 characters; bounded conversation context (e.g. last 10 messages plus resolved parameters); request body ≤32 KiB.
- Chat: starting limit 10 requests/minute and 50/day per anonymous client key, plus global concurrency 4 and configurable daily provider spend/token cap; enforce independently at edge and backend. IP-only limits may penalise shared networks; use privacy-preserving session keys and trusted edge IP information. Return `429` with retry guidance.
- Analytical request: 5-second query budget, 5,000 result rows, 500 chart points (explicitly downsample or aggregate; never silently truncate statistics). Export cap 50,000 rows and configurable byte limit. Model request timeout 45 seconds; cancel provider/worker work when feasible.
- Query worker: separate process with OS-level CPU/memory/time limits, bounded temporary storage, read-only snapshot mount and no outbound network. DuckDB memory/thread settings supplement, not replace, OS isolation. Kill/recycle workers exceeding hard deadlines.
- LLM calls: cap input/output tokens and tool rounds (default 5), reject oversize context, bounded retries only for transient errors; no recursive autonomous agents.

### Privacy

- Anonymous MVP; no accounts or user-uploaded personal records. Do not retain chat text server-side. Persist conversation history in the browser's local storage so it survives reloads in the same browser; provide a clear-history control and disclose that local storage can be read by anyone with access to the device. No cross-device sync.
- Send only necessary question text, selected metadata and bounded evidence to configured AI provider; disclose provider, processing location/retention policy where applicable and advise users not to enter sensitive information.
- Redact secrets and avoid logging prompts, full responses or raw IP addresses. Store minimal operational events/counters using appropriately protected short-lived identifiers; default retention 14 days, configurable. Review Malaysian privacy obligations before public launch.
- No third-party analytics or tracking scripts by default. Document any later opt-in analytics and retention.

## 11. Proxmox LXC deployment

### Initial sizing (assumption: remote LLM, light public traffic)

| Resource | Starting allocation |
|---|---|
| CPU | 2–4 vCPU |
| RAM | 4–8 GB |
| Disk | 32–64 GB SSD, subject to measured dataset and snapshot sizes |
| OS | Supported Debian or Ubuntu LTS |
| Networking | Private IP; Cloudflare Tunnel for public HTTPS; management access restricted to LAN/VPN |

A local LLM needs separate hardware sizing and should preferably run as a separate service rather than compete with the analytics worker.

### Deployment topology and controls

1. Create a dedicated **unprivileged** LXC. Do not expose the Proxmox management UI, host SSH or database ports publicly. Keep Proxmox itself patched.
2. Create separate non-root service identities for frontend, backend/query worker, ingestion and tunnel as practical. Keep systemd `NoNewPrivileges`, `ProtectSystem`, `PrivateTmp`, restricted writable paths and resource limits enabled where compatible.
3. Bind application services to localhost; reverse proxy `/api/` and frontend on a private local port. Cloudflare Tunnel connects to that listener; do not open inbound WAN ports. Firewall LXC/LAN access and restrict unnecessary east-west traffic. Enable HTTPS at public edge, WAF/rate controls where plan supports them and application-level enforcement regardless of plan.
4. Accept forwarded client headers only from the trusted proxy; configure request limits, SSE timeouts, no buffering for streams and no caching of private/chat responses. Use origin TLS verification if traffic leaves localhost. Restrict administrative SSH to trusted LAN/VPN keys.
5. Separate directories: `/opt/tanyaekonomi` (application), `/var/lib/tanyaekonomi` (metadata/snapshots), `/etc/tanyaekonomi` (restricted configuration). Only ingestion service can publish snapshots; query worker sees read-only data. Keep credentials out of build artifacts and backups unless encrypted and intentionally included.
6. Deploy reviewed release tags via a documented manual or restricted CI process. Run migrations, smoke tests, health checks and rollback to previous release/snapshot if needed. Do not expose deployment credentials to untrusted pull requests.
7. Back up registry, manifest, configuration and required snapshots daily; keep encrypted backups outside the LXC and test restore. Target RPO 24h / RTO 4h as provisional MVP goals. Use Proxmox backups as an additional layer, not the sole recovery mechanism.

**Preferred packaging:** native systemd services and timers for minimal LXC overhead; this is the initial production target. Provide optional Docker Compose for local contributors now and plan a supported Compose deployment for later, without requiring privileged LXC/nesting; if containerised production is required, evaluate a dedicated VM or carefully isolated supported setup.

### Observability

Track request counts, latency, HTTP errors, provider spend/tokens, worker timeouts, cache hit rate, memory/disk pressure, last successful sync and stale/quarantined datasets. Send alerts to a configurable private destination; never expose detailed operational metrics publicly. Public status must not leak internal paths, software versions or host identifiers.

## 12. Data licensing and independent identity

BNM's [dataset terms](https://data.bnm.gov.my/terms-of-use) permit no-fee commercial and non-commercial reuse of datasets sourced primarily from BNM, including incorporation into applications, subject to conditions. For third-party-only sources, review separate applicable terms before ingestion/redistribution.

- Include `Source: Bank Negara Malaysia` in BNM-backed responses, chart captions, exports and relevant dataset pages.
- Include the terms URL and the statement `Data and information are subject to Terms of Use for BNM Datasets` in relevant displays/exports (use consistently, including where required under section 4(c)).
- Never imply endorsement; do not reproduce BNM logos, official emblems or trademarks on data. Avoid an official-looking domain or identity; use an original TanyaEkonomi wordmark. Design inspiration does not grant rights to copy proprietary assets.
- Preserve original ownership, source provenance and methodology; identify any transformations as TanyaEkonomi analysis. Do not present forecasts as official statistics.
- Use an independent-platform disclaimer on landing page, About, Terms and response footer:

> TanyaEkonomi is an independent project and is not affiliated with, operated by or endorsed by Bank Negara Malaysia. AI-generated explanations may contain errors. Information is provided for educational and analytical purposes, not personalised financial or investment advice.

- Data licence is distinct from the software licence; do not apply the repository's software licence to upstream data. Software licence: GNU AGPL v3.0, with network-use source-availability obligations documented in the README. Do not commit bulk upstream datasets; provide reproducible ingestion scripts and small synthetic fixtures. Review licence changes, API limits and applicable regulations before production launch.

## 13. Public GitHub repository

Suggested monorepo:

```text
tanyaekonomi/
├── apps/web/                 # Next.js frontend
├── services/api/             # FastAPI, orchestration, contracts
├── services/query/           # Restricted deterministic worker
├── services/ingestion/       # Connectors, validation, sync
├── data/registry/            # Reviewed metadata mappings and provenance
├── tests/fixtures/           # Synthetic or explicitly licensed fixtures
├── tests/e2e/                # Browser tests and evaluation scenarios
├── deploy/systemd/           # Units and timers
├── deploy/compose/           # Optional local developer stack
├── docs/                     # Architecture, deployment, data and security
├── .github/workflows/        # CI; least-privilege permissions
├── .env.example              # Placeholder values only
├── .gitignore
├── prd.md
├── README.md
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── SECURITY.md
├── THIRD_PARTY_NOTICES.md
└── LICENSE
```

README must cover independent status, supported datasets, screenshots, prerequisites, local quick start, environment variables, ingestion, tests, deployment and limitations. A contributor should be able to run the deterministic demo with synthetic fixtures and a mock model provider without a paid API key.

Use GitHub Actions to check formatting/types, unit/integration tests, build, dependency audit and secret scanning. Enable Dependabot or equivalent, branch protection, least-privilege workflow permissions and private vulnerability reporting; pin third-party actions to reviewed commit SHAs. Use no production data, secrets or private infrastructure identifiers in issues, commits or CI. Document vulnerability disclosure and supported versions in `SECURITY.md`.

## 14. Testing, evaluation and release gates

Create a versioned benchmark of at least 100 questions, balanced across BM, English, mixed language, lookup, trends, comparisons, ambiguity and unsupported requests. Ground expected answers in pinned source snapshots; compare against independent calculations, not another LLM.

| Metric | Proposed MVP target / method |
|---|---|
| Dataset/series resolution | ≥95% on supported unambiguous benchmark queries |
| Numerical accuracy | ≥99% against expected values; all critical reference cases must pass |
| Provenance completeness | 100% of numeric responses cite valid sources, units and observation date/range |
| Unsupported claims | Zero observed on safety/factuality benchmark; not a guarantee of zero real-world errors |
| Clarification handling | Correctly decline/clarify ambiguous units, series or unavailable periods |
| Deterministic query latency | p95 ≤2s on defined MVP fixture and target LXC |
| End-to-end latency | p95 ≤15s for simple queries on chosen provider; report first progress event separately |
| Mobile usability | Pass core flows at 320, 375, 768 and 1280 px; no page overflow |
| Accessibility | Automated axe checks + keyboard and manual screen-reader checks |
| Security | No known unmitigated critical/high findings at launch; adversarial tests and manual review |
| Recovery | Simulate upstream failure, schema change, disk pressure, provider failure and snapshot rollback |

Test actual rate limiting, malicious prompts, path traversal, SQL injection, extension loading, XSS, CSV injection, SSRF, large requests, concurrent sessions, cancellation, incorrect joins and missing values. Confirm worker cannot read secrets or access the network. Test with both normal and revised historical snapshots. Performance targets are provisional, not measured guarantees.

## 15. Implementation milestones

| Phase | Deliverables | Exit criteria |
|---|---|---|
| 0 — Discovery | Confirm user needs, portal visual reference, data licence, provider, catalogue/API contract | Approved scope and reviewed sample datasets |
| 1 — Data foundation | Registry, ingestion CLI, validation, snapshots, DuckDB worker, FTS search | Initial datasets validated; reproducible numeric queries and rollback |
| 2 — Chat engine | Provider adapter, tool contracts, validator, evidence/response schema, benchmark | Supported factual queries pass unit/integration checks |
| 3 — Web experience | Responsive chat, catalogue, charts, exports, language/theme, terms | Core user journeys and accessibility checks pass |
| 4 — Production | Unprivileged LXC, tunnel, rate/cost limits, monitoring, CI, backups | Security, load and recovery gates pass before public launch |
| 5 — Expansion | More datasets, improved retrieval, cross-source and advanced statistics | Add only after measured quality and demand justify scope |

## 16. Confirmed product decisions

The following decisions were confirmed by the project owner on 29 November 2026 and supersede the earlier draft defaults.

| Decision | Confirmed |
|---|---|
| LLM provider | Ollama Cloud; API credentials configured through `.env` (server-only) |
| Access | Public, anonymous, no sign-in |
| Language | Auto-detect question language (BM or English); UI preference independent |
| Coverage | 10–20 validated queryable datasets at launch; expand via reviewed mappings |
| Chat history | Browser local storage; no server-side chat retention |
| Analytics | Descriptive statistics in MVP; correlation, regression and forecasting in later phases |
| Hosting | Native Proxmox LXC with systemd initially, Docker Compose later; keep the application lightweight |
| Export format | CSV only; XLSX export is not planned for this implementation |
| Docker Compose | Deferred; not tested in this iteration |
| License | GNU AGPL v3.0 |

**Still to confirm before launch:** specific Ollama Cloud model(s), monthly budget and token caps, Proxmox host resources and public domain.

## 17. Official references and verification status

- [BNM homepage](https://data.bnm.gov.my/) — portal features, navigation, themes and official statistics.
- [BNM catalogue (BM)](https://data.bnm.gov.my/ms-MY/data-catalogue) — 215 listed datasets at review time; count is not a fixed product constant.
- [OPR dataset](https://data.bnm.gov.my/data-catalogue/opr_decisions) and [annual federal finance](https://data.bnm.gov.my/data-catalogue/federal_finance_annual) — example metadata and Parquet/CSV access.
- [Official BNM OpenAPI portal](https://apikijangportal.bnm.gov.my/) — API documentation entry point; concrete endpoints and quotas need integration testing.
- [BNM dataset terms](https://data.bnm.gov.my/terms-of-use) — licence and attribution obligations (updated November 2023 on reviewed page).
- [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) — security verification reference.

**Limitations of this PRD:** This is a specification, not an implemented or security-audited system. Portal information architecture and published sample datasets were reviewed, but exact CSS/visual tokens, API authentication/quotas, bulk catalogue discovery, upstream dataset sizes and hardware performance were not independently tested. Verify those items during Phase 0. No actual deployment or GitHub repository creation is included.
