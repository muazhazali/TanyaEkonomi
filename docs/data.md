# Data and registry

## Source

- Portal: <https://data.bnm.gov.my/>
- Terms: <https://data.bnm.gov.my/terms-of-use>
- Attribution: `Source: Bank Negara Malaysia`
- Terms statement: `Data and information are subject to Terms of Use for BNM Datasets`

The repository includes a small validated snapshot, not a mirror of the BNM catalogue. Do not add bulk upstream data. For third-party-only datasets, review their separate terms before ingestion or redistribution.

## Reviewed datasets

| ID | Frequency | Queryable | Notes |
|---|---|---|---|
| `opr_decisions` | event | yes | OPR decisions, corridor ceiling/floor. |
| `federal_finance_annual` | annual | yes | Federal items; outflows are stored negative. |
| `payment_channels_monthly` | monthly | yes | Channel levels overlap; no silent sums. |
| `external_reserves_monthly` | monthly | yes | Net/gross/component hierarchy. |
| `kijang_emas_monthly` | monthly | yes | Per-coin prices; 1 oz is per ounce. |
| `srr_decisions` | event | yes | SRR by institution. |
| `exchangerates` | monthly | yes | RM per unit of foreign currency. |
| `monetary_aggregates_monthly` | monthly | yes | M1/M2/M3 overlap. |
| `interest_rates_monthly` | monthly | no | Catalogue-only pending review. |
| `exchangerates_daily_1700` | daily | no | Catalogue-only pending review. |
| `federal_revenue_annual` | annual | no | Catalogue-only pending review. |
| `payment_instruments_monthly` | monthly | no | Catalogue-only pending review. |

## Registry fields

Each reviewed dataset records:

- Stable ID, bilingual title/description, topic, source URLs and terms.
- Frequency, coverage, methodology and notes.
- Dimensions and valid values.
- Measures and units.
- Queryable series with filters, measure, unit, aggregation, chart type, aliases, precision and transformations.
- A default series where a dataset-level question is unambiguous.

Each approved series must have a reviewed unit and transformation. Do not add a series merely because a column exists. Do not sum rates, ratios, indices, overlapping aggregates or hierarchical totals.

## Ingestion

```bash
pnpm ingest
pnpm ingest:check
```

`scripts/ingest.mjs`:

- Fetches only registered `https://data.bnm.gov.my/dataset/{id}.csv` URLs.
- Refuses redirects and responses over 8 MiB.
- Validates required columns, ISO dates, numeric fields and minimum row counts.
- Writes each file atomically and updates `data/manifest.json`.
- Records SHA-256, byte size, row count, fetch time, upstream metadata and the snapshot ID.

The snapshot ID is derived from the checksums of all included files, so it changes only when the data changes.

## Adding a dataset

1. Review the official catalogue entry and terms.
2. Add a dataset definition and explicit series to `src/lib/registry.ts`.
3. Add the dataset to `scripts/ingest.mjs` with required columns and validation rules.
4. Run `pnpm ingest --dataset=<id>` (or update the script's CLI as needed) and `pnpm ingest:check`.
5. Run `pnpm registry:export`.
6. Add fixtures/tests and a dataset page preview. Run `pnpm check`, `pnpm test:api` and `pnpm build`.
7. Update the README and data notes.

## Semantic rules

- **Latest** means the latest observation in the snapshot, not today's value.
- **Annual** observations use the year; **monthly** observations use the month; **event** series use the decision date.
- **OPR/SRR** decisions are irregular. Step charts carry values forward for display; tables list actual decisions.
- **Rates** use percentage points/basis points for changes. Other series may use percent change; the UI labels the difference.
- **FX** is quoted as ringgit per one unit of foreign currency. A question written as MYR/USD is clarified in the answer.
- **Comparisons** align dates only when frequencies match and neither series is irregular. Otherwise they are shown separately and warned.
- **Missing values** are skipped and reported; there is no interpolation.
- **Stale data** warnings compare the full-snapshot latest observation to the current date, not the selected query window.
