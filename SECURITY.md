# Security policy

## Supported versions

The `main` branch and the latest tagged release are supported with security fixes. The reference deployment is not a hosted managed service.

## Reporting a vulnerability

Do not open a public issue containing a vulnerability, secret, production data or personal information. Use GitHub's private vulnerability reporting/advisory for this repository, or contact the maintainers through the private contact listed in the repository profile.

Please include:

- A concise description and impact.
- Reproduction steps or a proof of concept that does not contain real personal data.
- Affected commit/version and configuration.
- Whether the issue is already public.

We will acknowledge a report as soon as practical, investigate, and coordinate disclosure. No bounty is implied.

## Scope

In scope:

- The Next.js frontend and `/api/v1` routes.
- The FastAPI service in `backend/`.
- Ingestion and snapshot handling.
- Query-plan validation, CSV export, rate limiting and provenance.
- Data-integrity and stale-data behavior.

Out of scope:

- Vulnerabilities in upstream BNM systems or third-party providers.
- Denial-of-service through unrealistic resource exhaustion without a relevant control gap.
- Social engineering, physical access or already-public data.

## Security expectations for contributors

- Never commit secrets, `.env` files, production data or personal records.
- Do not add arbitrary SQL, Python, shell or URL-fetch tools.
- Do not put provider keys in `NEXT_PUBLIC_*` variables.
- Keep request and row limits enforced at the API boundary.
- Add tests for validation and failure cases.

See [`docs/security.md`](./docs/security.md) for the implemented controls and the pre-launch checklist.
