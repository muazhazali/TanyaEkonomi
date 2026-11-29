# Data snapshots

This directory contains a small, reviewed snapshot of official Bank Negara
Malaysia (BNM) datasets used by the TanyaEkonomi reference deployment. It is
deliberately limited to the datasets listed in `manifest.json`; it is **not** a
mirror of the BNM catalogue.

- Source: Bank Negara Malaysia, <https://data.bnm.gov.my/>
- Terms: <https://data.bnm.gov.my/terms-of-use>
- Attribution: `Source: Bank Negara Malaysia`
- Terms statement: `Data and information are subject to Terms of Use for BNM Datasets`
- Software licence: GNU AGPL-3.0. **The software licence does not apply to the
  upstream data.**

## Refresh

```bash
pnpm ingest
pnpm ingest:check
```

The ingestion script fetches only registered HTTPS CSV endpoints, refuses
redirects, caps responses at 8 MiB, validates columns, dates, numbers and
minimum row counts, and writes atomically. It updates `manifest.json` with the
checksum, row count, fetch time and the catalogue metadata.

Do not add bulk upstream datasets to Git. Add a reviewed registry entry and a
small validated snapshot for each new dataset instead. Do not add
third-party-only data until its separate terms have been reviewed.

## Snapshot ID

`snapshot_id` is derived from the SHA-256 checksums of all included CSV files.
It changes only when the data changes. `generated_at` records when the manifest
was last refreshed.

## Known limitations

- A dataset's overall date range is not the coverage of every series.
- `data_as_of`, source publication time and local fetch time are distinct.
- Historical revisions are preserved as published; the snapshot is not
  backfilled or interpolated.
- The small CSVs are committed to make the demo reproducible offline. This is
  not a bulk redistribution of the BNM catalogue.
- The repository keeps the current checksummed snapshot. Versioned snapshot
  history and rollback are deployment tasks; keep encrypted off-host backups
  before relying on the service in production.
