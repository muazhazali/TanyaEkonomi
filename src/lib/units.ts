import type { UnitDef, UnitId } from "./types";

export const UNITS: Record<UnitId, UnitDef> = {
  percent: {
    id: "percent",
    label: { en: "% per annum", ms: "% setahun" },
    precision: 2,
    format: "rate",
    suffix: { en: "%", ms: "%" },
  },
  percentage_point: {
    id: "percentage_point",
    label: { en: "percentage points", ms: "mata peratus" },
    precision: 2,
    format: "percentage_point",
    suffix: { en: " pp", ms: " mp" },
  },
  rm: {
    id: "rm",
    label: { en: "ringgit (RM)", ms: "ringgit (RM)" },
    precision: 2,
    format: "currency",
  },
  myr_per_fx: {
    id: "myr_per_fx",
    label: { en: "RM per unit of foreign currency", ms: "RM per unit mata wang asing" },
    precision: 4,
    format: "fx",
  },
  myr_per_ounce: {
    id: "myr_per_ounce",
    label: { en: "RM per ounce", ms: "RM per auns" },
    precision: 0,
    format: "currency",
  },
  transactions: {
    id: "transactions",
    label: { en: "transactions", ms: "transaksi" },
    precision: 0,
    format: "number",
  },
  index: {
    id: "index",
    label: { en: "index (first common period = 100)", ms: "indeks (tempoh sepunya pertama = 100)" },
    precision: 1,
    format: "index",
  },
};
