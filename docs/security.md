# Security

This is a reference implementation, not a security-audited production service. The controls below are implemented; the pre-launch checklist lists what still needs independent review.

## Trust boundaries

- All questions, model output, upstream metadata and files are untrusted.
- The analytical engine accepts only registered identifiers and fixed operations.
- The browser never receives provider secrets.
- The API never executes arbitrary SQL, Python, shell or user-supplied URLs.
- Chat text is not retained server-side; history is browser-local.

## Implemented controls

| Risk | Control |
|---|---|
| SQL/command injection | Typed plans, registry lookups, fixed operations, strict identifiers; no SQL/exec tool exists. |
| Path traversal / SSRF | Snapshot paths derive from the manifest, not user input; ingestion allows only registered HTTPS hosts and refuses redirects. |
| Prompt injection | The deterministic path does not use a model. If narration is added, it must receive only bounded evidence and must not authorize tools. |
| XSS / malicious output | Responses render typed blocks; no raw HTML, scripts, chart callbacks or user URLs. The UI applies a CSP and `nosniff`/frame restrictions. |
| CSV injection | Text cells beginning with `= + - @` are prefixed; numeric values are not. |
| Abuse/cost exhaustion | Chat, query and export use per-session/IP minute and daily limits, a concurrency cap, payload cap, message/row/point limits and timeouts. Catalogue/health responses are cheap and not counted against the chat quota. Forwarded IP headers are ignored unless `TANYAEKONOMI_TRUST_PROXY=1` is set behind a proxy that strips client-supplied values. |
| Oversized input | 32 KiB request cap, 2,000-character messages, 12-message history, 4-series plans, 50,000-row export cap. |
| Cross-origin abuse | Same-origin API by default; optional explicit CORS allowlist; `SameSite`/CSRF applies if cookies are added later. |
| Secrets exposure | Server-only env; `.env*` ignored except examples; no secrets in client variables or logs. |
| Dependency compromise | Lockfile, reviewed dependency set, CI checks; add Dependabot/secret scanning before launch. |
| Data corruption | Schema validation, checksummed snapshots, atomic writes and a last-known-good manifest. Versioned snapshot history/rollback is a deployment task. |
| LXC compromise | Deployment guidance only: unprivileged container, loopback services, firewall, systemd hardening, least-privilege mounts. |

## API error handling

Errors return a safe code, readable message and request ID. They do not include tracebacks. Unexpected exceptions are logged server-side without prompt/response bodies.

## Pre-launch checklist

- [ ] Run the full PRD threat-model tests: malicious prompts, path traversal, SQL/extension loading, XSS, CSV injection, SSRF, large requests, concurrent sessions, cancellation, missing values and incorrect joins.
- [ ] Replace `'unsafe-inline'` in the CSP with a nonce/hash-based policy.
- [ ] Add Dependabot/secret scanning and pin GitHub Actions to reviewed commit SHAs.
- [ ] Add a restricted query worker with OS-level CPU/memory/time limits and no outbound network.
- [ ] Verify DuckDB extension loading/external access settings if DuckDB is introduced.
- [ ] Add encrypted off-host backups and test restore (target RPO 24h / RTO 4h).
- [ ] Configure trusted edge headers, WAF/rate controls and TLS at Cloudflare.
- [ ] Review Malaysian privacy and data-protection obligations before public launch.
- [ ] Arrange an independent security review of the deployed system.

## Reporting

Do not open a public issue containing a vulnerability, secret, production data or personal information. Use the repository's private security advisory or the maintainer contact documented in `SECURITY.md`.
