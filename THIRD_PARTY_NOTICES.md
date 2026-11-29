# Third-party notices

## Data

- **Bank Negara Malaysia** datasets. Source: <https://data.bnm.gov.my/>. Data and information are subject to [Terms of Use for BNM Datasets](https://data.bnm.gov.my/terms-of-use). The software licence does not apply to upstream data. TanyaEkonomi does not reproduce BNM logos, emblems or trademarks on data and does not imply endorsement.

## Software

This project depends on open-source packages installed through `pnpm-lock.yaml` and Python requirements. The principal direct dependencies are:

| Package | Licence |
|---|---|
| Next.js | MIT |
| React / React DOM | MIT |
| Tailwind CSS | MIT |
| FastAPI | MIT |
| Pydantic | MIT |
| Uvicorn | BSD-3-Clause |
| tsx | MIT |

Transitive dependencies retain their own licences. Review the lockfiles and package metadata before redistribution. No BNM source code, CSS, design assets or logos are copied into this repository.

## Fonts and icons

The UI uses system sans-serif and monospace font stacks. Icons are original inline SVG paths in the project; no third-party icon bundle is shipped.

## Attribution in responses and exports

BNM-backed responses and exports include:

- `Source: Bank Negara Malaysia`
- The official dataset link and terms link
- The snapshot ID and observation date/range
- `Data and information are subject to Terms of Use for BNM Datasets`
- The independent-project disclaimer
