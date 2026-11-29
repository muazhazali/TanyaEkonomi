import { formatDateRange } from "../format";
import type { Frequency, LocalizedText } from "../types";

export type ExtractedRange = {
  start: string | null;
  end: string | null;
  label: LocalizedText;
  explicit: boolean;
  years: number[];
  relative?:
    | "last_n_complete"
    | "last_n"
    | "last_year"
    | "this_year"
    | "last_n_months";
};

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  januari: 1,
  feb: 2,
  february: 2,
  februari: 2,
  mar: 3,
  march: 3,
  mac: 3,
  apr: 4,
  april: 4,
  may: 5,
  mei: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  julai: 7,
  aug: 8,
  august: 8,
  ogos: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  okt: 10,
  oktober: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
  dis: 12,
  desember: 12,
};

const WORD_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  satu: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  lapan: 8,
  sembilan: 9,
  sepuluh: 10,
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function iso(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function lastDay(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function monthRange(year: number, month: number): { start: string; end: string } {
  return { start: iso(year, month, 1), end: iso(year, month, lastDay(year, month)) };
}

function yearRange(year: number): { start: string; end: string } {
  return { start: iso(year, 1, 1), end: iso(year, 12, 31) };
}

function quarterRange(year: number, quarter: number): { start: string; end: string } {
  const startMonth = (quarter - 1) * 3 + 1;
  const endMonth = startMonth + 2;
  return { start: iso(year, startMonth, 1), end: iso(year, endMonth, lastDay(year, endMonth)) };
}

function parseCount(text: string): number | null {
  const digit = text.match(/\b(\d{1,2})\b/);
  if (digit) return Number(digit[1]);
  for (const [word, value] of Object.entries(WORD_NUMBERS)) {
    if (new RegExp(`\\b${word}\\b`).test(text)) return value;
  }
  return null;
}

function nowParts(now: Date): { year: number; month: number; day: number } {
  return {
    year: now.getUTCFullYear(),
    month: now.getUTCMonth() + 1,
    day: now.getUTCDate(),
  };
}

export function extractRange(
  input: string,
  frequency: Frequency,
  now: Date = new Date(),
): ExtractedRange {
  const text = input
    .toLowerCase()
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  const years = [...text.matchAll(/\b((?:19|20)\d{2})\b/g)].map((match) =>
    Number(match[1]),
  );
  const { year: currentYear, month: currentMonth, day: currentDay } = nowParts(now);

  const complete = /\b(complete|completed|full|penuh|lengkap)\b/.test(text);
  const lastCount = text.match(
    /\b(?:last|past|previous|terakhir|lepas|kebelakangan)\s+([\w-]+)\s+(?:complete|completed|full|penuh|lengkap\s+)?(years?|tahun|months?|bulan)\b/,
  );
  if (lastCount) {
    const count = parseCount(lastCount[1]) ?? 1;
    const unit = lastCount[2];
    if (unit.startsWith("month") || unit.startsWith("bulan")) {
      const end = new Date(Date.UTC(currentYear, currentMonth - 1, currentDay));
      const start = new Date(Date.UTC(currentYear, currentMonth - 1 - count, currentDay));
      const startIso = iso(start.getUTCFullYear(), start.getUTCMonth() + 1, start.getUTCDate());
      const endIso = iso(end.getUTCFullYear(), end.getUTCMonth() + 1, end.getUTCDate());
      return {
        start: startIso,
        end: endIso,
        label: { en: `${count} months to ${endIso}`, ms: `${count} bulan hingga ${endIso}` },
        explicit: true,
        years: [],
        relative: "last_n_months",
      };
    }
    if (complete) {
      const endYear = currentYear - 1;
      const startYear = endYear - count + 1;
      return {
        start: iso(startYear, 1, 1),
        end: iso(endYear, 12, 31),
        label: {
          en: `${count} complete calendar years (${startYear}–${endYear})`,
          ms: `${count} tahun kalendar penuh (${startYear}–${endYear})`,
        },
        explicit: true,
        years: [startYear, endYear],
        relative: "last_n_complete",
      };
    }
    const startYear = currentYear - count + 1;
    const start = iso(startYear, 1, 1);
    const end = iso(currentYear, 12, 31);
    return {
      start,
      end,
      label: {
        en: `last ${count} years (${startYear}–${currentYear})`,
        ms: `${count} tahun terakhir (${startYear}–${currentYear})`,
      },
      explicit: true,
      years: [startYear, currentYear],
      relative: "last_n",
    };
  }

  if (/\b(last year|previous year|tahun lepas|tahun sebelumnya)\b/.test(text)) {
    const year = currentYear - 1;
    const range = yearRange(year);
    return {
      ...range,
      label: { en: String(year), ms: String(year) },
      explicit: true,
      years: [year],
      relative: "last_year",
    };
  }

  if (/\b(this year|current year|tahun ini|tahun semasa)\b/.test(text)) {
    const range = { start: iso(currentYear, 1, 1), end: iso(currentYear, currentMonth, currentDay) };
    return {
      ...range,
      label: { en: String(currentYear), ms: String(currentYear) },
      explicit: true,
      years: [currentYear],
      relative: "this_year",
    };
  }

  const quarterMatch = text.match(/\bq([1-4])\s*((?:19|20)\d{2})\b/);
  const bmQuarterMatch = text.match(/\bsuku\s+(pertama|kedua|ketiga|keempat)\s+((?:19|20)\d{2})\b/);
  if (quarterMatch || bmQuarterMatch) {
    const quarter = quarterMatch
      ? Number(quarterMatch[1])
      : ({ pertama: 1, kedua: 2, ketiga: 3, keempat: 4 } as Record<string, number>)[
          bmQuarterMatch?.[1] ?? "pertama"
        ];
    const year = Number(quarterMatch?.[2] ?? bmQuarterMatch?.[2]);
    const range = quarterRange(year, quarter);
    return {
      ...range,
      label: {
        en: `Q${quarter} ${year}`,
        ms: `Suku ${quarter} ${year}`,
      },
      explicit: true,
      years: [year],
    };
  }

  const monthMatch = text.match(
    /\b(jan(?:uary|uari)?|feb(?:ruary|ruari)?|mar(?:ch|ac)?|apr(?:il)?|may|mei|jun(?:e)?|jul(?:y|ai)?|aug(?:ust)?|ogos|sep(?:t(?:ember)?)?|oct(?:ober)?|okt(?:ober)?|nov(?:ember)?|dec(?:ember)?|dis(?:ember)?)\s+((?:19|20)\d{2})\b/,
  );
  if (monthMatch) {
    const month = MONTHS[monthMatch[1]];
    const year = Number(monthMatch[2]);
    const range = monthRange(year, month);
    return {
      ...range,
      label: {
        en: `${monthMatch[1]} ${year}`,
        ms: `${monthMatch[1]} ${year}`,
      },
      explicit: true,
      years: [year],
    };
  }

  const rangeMatch = text.match(
    /\b((?:19|20)\d{2})\s*(?:-|to|until|through|hingga|sehingga|and|dan)\s*((?:19|20)\d{2})\b/,
  );
  if (rangeMatch) {
    const startYear = Number(rangeMatch[1]);
    const endYear = Number(rangeMatch[2]);
    const start = iso(Math.min(startYear, endYear), 1, 1);
    const end = iso(Math.max(startYear, endYear), 12, 31);
    return {
      start,
      end,
      label: {
        en: `${Math.min(startYear, endYear)}–${Math.max(startYear, endYear)}`,
        ms: `${Math.min(startYear, endYear)}–${Math.max(startYear, endYear)}`,
      },
      explicit: true,
      years: [startYear, endYear],
    };
  }

  if (years.length > 0) {
    const sorted = [...new Set(years)].sort((a, b) => a - b);
    const hasSince = /\b(since|sejak|from|dari|starting)\b/.test(text);
    const hasAsOf = /\b(as of|setakat|sehingga)\b/.test(text);
    if (sorted.length >= 2) {
      return {
        start: iso(sorted[0], 1, 1),
        end: iso(sorted[sorted.length - 1], 12, 31),
        label: {
          en: `${sorted[0]}–${sorted[sorted.length - 1]}`,
          ms: `${sorted[0]}–${sorted[sorted.length - 1]}`,
        },
        explicit: true,
        years: sorted,
      };
    }
    const year = sorted[0];
    if (hasSince) {
      return {
        start: iso(year, 1, 1),
        end: null,
        label: {
          en: `since ${year}`,
          ms: `sejak ${year}`,
        },
        explicit: true,
        years: [year],
      };
    }
    if (hasAsOf) {
      return {
        start: null,
        end: iso(year, 12, 31),
        label: {
          en: `up to ${year}`,
          ms: `hingga ${year}`,
        },
        explicit: true,
        years: [year],
      };
    }
    const range = yearRange(year);
    return {
      ...range,
      label: { en: String(year), ms: String(year) },
      explicit: true,
      years: [year],
    };
  }

  return {
    start: null,
    end: null,
    label: {
      en: formatDateRange(null, null, frequency, "en"),
      ms: formatDateRange(null, null, frequency, "ms"),
    },
    explicit: false,
    years: [],
  };
}

export function clampRange(
  start: string | null,
  end: string | null,
  frequency: Frequency,
): { start: string | null; end: string | null } {
  if (frequency === "annual") {
    return {
      start: start ? `${start.slice(0, 4)}-01-01` : null,
      end: end ? `${end.slice(0, 4)}-12-31` : null,
    };
  }
  if (frequency === "monthly") {
    return {
      start: start ? `${start.slice(0, 7)}-01` : null,
      end: end
        ? `${end.slice(0, 7)}-${pad(lastDay(Number(end.slice(0, 4)), Number(end.slice(5, 7))))}`
        : null,
    };
  }
  return { start, end };
}
