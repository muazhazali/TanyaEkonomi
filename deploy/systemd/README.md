# systemd deployment examples

These units are examples for the PRD's preferred single-host deployment. They are not installed automatically and are not a complete hardening guide.

## Assumed paths

```text
/opt/tanyaekonomi                 application checkout + built Next.js app
/opt/tanyaekonomi/backend         FastAPI service
/opt/tanyaekonomi/backend/.venv   uv-managed Python virtual environment
/var/lib/tanyaekonomi             manifest, registry and snapshots
/etc/tanyaekonomi/api.env         API environment (mode 0640, owner root:tanyaekonomi)
/etc/tanyaekonomi/web.env         web environment (mode 0640, owner root:tanyaekonomi)
/etc/tanyaekonomi/ingest.env      ingestion environment
```

Suggested users:

- `tanyaekonomi` runs the web and API processes and can read `/var/lib/tanyaekonomi`.
- `tanyaekonomi-ingest` runs the timer and is the only identity that can write `/var/lib/tanyaekonomi`.
- Keep both non-root. Put the web/API in the same group as the ingest user only if the ingest user needs to read build outputs; prefer group-readable snapshots.

## Environment files

`api.env`:

```env
TANYAEKONOMI_DATA_DIR=/var/lib/tanyaekonomi
TANYAEKONOMI_ALLOWED_ORIGINS=https://your-domain.example
TANYAEKONOMI_RATE_LIMIT_PER_MINUTE=10
TANYAEKONOMI_RATE_LIMIT_PER_DAY=50
TANYAEKONOMI_MAX_CONCURRENCY=4
TANYAEKONOMI_TRUST_PROXY=0
```

Set `TANYAEKONOMI_TRUST_PROXY=1` only if the local reverse proxy overwrites/strips client-supplied `X-Forwarded-For`. With Cloudflare Tunnel, ensure the tunnel/proxy configuration supplies trusted client information and the application is not directly exposed.

`web.env`:

```env
TANYAEKONOMI_BACKEND_URL=http://127.0.0.1:8000
TANYAEKONOMI_DATA_DIR=/var/lib/tanyaekonomi
NEXT_PUBLIC_SITE_URL=https://your-domain.example
NEXT_PUBLIC_REPOSITORY_URL=https://github.com/your-org/tanyaekonomi
```

`ingest.env`:

```env
TANYAEKONOMI_DATA_DIR=/var/lib/tanyaekonomi
```

## Install outline

```bash
sudo cp deploy/systemd/tanyaekonomi-*.service deploy/systemd/tanyaekonomi-ingest.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now tanyaekonomi-api.service tanyaekonomi-web.service
sudo systemctl enable --now tanyaekonomi-ingest.timer
systemctl list-timers tanyaekonomi-ingest.timer
```

Before enabling the units, initialise `/var/lib/tanyaekonomi` from the repository's `data/` directory (manifest, registry and snapshots) or run the ingest unit once with the correct `TANYAEKONOMI_DATA_DIR`. Run `pnpm build` and `cd backend && uv sync --frozen --dev` (or `uv sync --frozen`) before enabling the web/API units. Review `ProtectSystem`, writable paths and the reverse proxy/Cloudflare Tunnel configuration for your host. Do not expose the Proxmox UI, host SSH, API or Next.js ports publicly.
