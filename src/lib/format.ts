import type { Frequency, Lang, LocalizedText, SeriesDef, UnitDef } from "./types";

const numberFormatters = new Map<string, Intl.NumberFormat>();

function numberFormatter(min: number, max: number): Intl.NumberFormat {
  const key = `${min}:${max}`;
  const cached = numberFormatters.get(key);
  if (cached) return cached;
  const formatter = new Intl.NumberFormat("en-MY", {
    minimumFractionDigits: min,
    maximumFractionDigits: max,
  });
  numberFormatters.set(key, formatter);
  return formatter;
}

function compactCurrency(value: number, lang: Lang, precision: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1e12) {
    return `${sign}RM ${numberFormatter(2, 2).format(abs / 1e12)} ${
      lang === "ms" ? "trilion" : "trillion"
    }`;
  }
  if (abs >= 1e9) {
    return `${sign}RM ${numberFormatter(2, 2).format(abs / 1e9)} ${
      lang === "ms" ? "bilion" : "billion"
    }`;
  }
  if (abs >= 1e6) {
    return `${sign}RM ${numberFormatter(2, 2).format(abs / 1e6)} ${
      lang === "ms" ? "juta" : "million"
    }`;
  }
  return `${sign}RM ${numberFormatter(precision, precision).format(abs)}`;
}

export function formatValue(
  value: number,
  unit: UnitDef,
  lang: Lang,
  series?: SeriesDef,
  precisionOverride?: number,
): string {
  const precision = precisionOverride ?? series?.precision ?? unit.precision;
  switch (unit.format) {
    case "rate":
      return `${numberFormatter(precision, precision).format(value)}%`;
    case "percentage_point":
      return `${numberFormatter(precision, precision).format(value)} ${
        lang === "ms" ? "mp" : "pp"
      }`;
    case "currency":
      return compactCurrency(value, lang, precision);
    case "fx":
      return `${numberFormatter(precision, precision).format(value)}`;
    case "index":
      return numberFormatter(precision, precision).format(value);
    case "number":
      if (Math.abs(value) >= 1e9) {
        return `${numberFormatter(2, 2).format(value / 1e9)} ${
          lang === "ms" ? "bilion" : "billion"
        }`;
      }
      if (Math.abs(value) >= 1e6) {
        return `${numberFormatter(2, 2).format(value / 1e6)} ${
          lang === "ms" ? "juta" : "million"
        }`;
      }
      return numberFormatter(0, 0).format(value);
    default:
      return String(value);
  }
}

export function unitLabel(
  unit: UnitDef,
  lang: Lang,
  series?: SeriesDef,
): string {
  return series?.unitLabel?.[lang] ?? unit.label[lang];
}

const monthNames = {
  en: [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ],
  ms: [
    "Jan",
    "Feb",
    "Mac",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Ogos",
    "Sep",
    "Okt",
    "Nov",
    "Dis",
  ],
};

export function formatObservationDate(
  iso: string,
  frequency: Frequency,
  lang: Lang,
): string {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return iso;
  if (frequency === "annual") return String(year);
  if (frequency === "monthly") return `${monthNames[lang][month - 1]} ${year}`;
  return `${day} ${monthNames[lang][month - 1]} ${year}`;
}

export function formatTimestamp(iso: string | null | undefined, lang: Lang): string {
  if (!iso) return lang === "ms" ? "Tidak tersedia" : "Not available";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const formatted = new Intl.DateTimeFormat(lang === "ms" ? "ms-MY" : "en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kuala_Lumpur",
  }).format(date);
  return formatted;
}

export function formatDateRange(
  start: string | null | undefined,
  end: string | null | undefined,
  frequency: Frequency,
  lang: Lang,
): string {
  if (!start && !end) return lang === "ms" ? "semua tempoh" : "all periods";
  if (start && end && start === end) {
    return formatObservationDate(start, frequency, lang);
  }
  const left = start ? formatObservationDate(start, frequency, lang) : "—";
  const right = end ? formatObservationDate(end, frequency, lang) : "—";
  return `${left} – ${right}`;
}

export function formatBasisPoints(change: number): string {
  const bps = Math.round(change * 100);
  return `${bps > 0 ? "+" : ""}${bps} bps`;
}

export function formatPercentChange(change: number): string {
  return `${change > 0 ? "+" : ""}${numberFormatter(2, 2).format(change)}%`;
}

export function text(pair: LocalizedText, lang: Lang): string {
  return pair[lang];
}

export function plural(
  count: number,
  en: [string, string],
  ms: [string, string],
  lang: Lang,
): string {
  return lang === "ms"
    ? `${numberFormatter(0, 0).format(count)} ${count === 1 ? ms[0] : ms[1]}`
    : `${numberFormatter(0, 0).format(count)} ${count === 1 ? en[0] : en[1]}`;
}
