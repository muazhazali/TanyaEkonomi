import type { Lang } from "../types";

const BM_MARKERS = new Set([
  "apa",
  "apakah",
  "adakah",
  "berapa",
  "bilakah",
  "bila",
  "sejak",
  "hingga",
  "dari",
  "dan",
  "atau",
  "dengan",
  "untuk",
  "pada",
  "tahun",
  "bulan",
  "kadar",
  "harga",
  "hasil",
  "perbelanjaan",
  "rizab",
  "emas",
  "wang",
  "dasar",
  "semalaman",
  "terkini",
  "tunjukkan",
  "bandingkan",
  "maksud",
  "tidak",
  "ya",
  "ialah",
  "adalah",
  "berapa",
  "purata",
  "tertinggi",
  "terendah",
  "perubahan",
  "sekarang",
  "kini",
  "data",
  "set",
  "mata",
  "wang",
]);

const EN_MARKERS = new Set([
  "what",
  "when",
  "how",
  "since",
  "from",
  "to",
  "and",
  "or",
  "with",
  "for",
  "in",
  "year",
  "month",
  "rate",
  "price",
  "revenue",
  "expenditure",
  "reserves",
  "gold",
  "money",
  "policy",
  "overnight",
  "latest",
  "show",
  "compare",
  "meaning",
  "is",
  "the",
  "of",
  "did",
  "does",
  "last",
  "change",
  "average",
  "highest",
  "lowest",
  "current",
  "now",
  "data",
  "between",
]);

export function normalize(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9%]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokens(input: string): string[] {
  return normalize(input).split(" ").filter(Boolean);
}

export function detectLanguage(input: string): Lang {
  const words = tokens(input);
  let bm = 0;
  let en = 0;
  for (const word of words) {
    if (BM_MARKERS.has(word)) bm += 1;
    if (EN_MARKERS.has(word)) en += 1;
  }
  if (bm === en) {
    return /\b(apa|apakah|berapa|bila|sejak|hingga|tahun|bulan|kadar|harga|rizab|emas|wang)\b/.test(
      normalize(input),
    )
      ? "ms"
      : "en";
  }
  return bm > en ? "ms" : "en";
}

export function includesAny(text: string, phrases: string[]): boolean {
  return phrases.some((phrase) => text.includes(phrase));
}

export function hasAnyWord(text: string, words: string[]): boolean {
  const set = new Set(tokens(text));
  return words.some((word) => set.has(word));
}

export function phraseScore(text: string, phrase: string): number {
  const normalizedText = ` ${normalize(text)} `;
  const normalizedPhrase = normalize(phrase);
  if (!normalizedPhrase) return 0;
  if (normalizedText.includes(` ${normalizedPhrase} `)) {
    return 1 + normalizedPhrase.split(" ").length * 0.2;
  }
  const phraseTokens = normalizedPhrase.split(" ").filter(Boolean);
  if (phraseTokens.length === 0) return 0;
  const textTokens = new Set(tokens(text));
  const matched = phraseTokens.filter((token) => textTokens.has(token)).length;
  return (matched / phraseTokens.length) * 0.55;
}

export function stripStopwords(input: string): string[] {
  const stop = new Set([
    "what",
    "whats",
    "is",
    "are",
    "was",
    "were",
    "the",
    "of",
    "for",
    "in",
    "on",
    "at",
    "to",
    "from",
    "and",
    "or",
    "please",
    "show",
    "me",
    "tell",
    "give",
    "data",
    "dataset",
    "series",
    "value",
    "values",
    "how",
    "much",
    "many",
    "did",
    "does",
    "do",
    "since",
    "until",
    "between",
    "last",
    "past",
    "current",
    "latest",
    "trend",
    "chart",
    "graph",
    "compare",
    "versus",
    "vs",
    "average",
    "mean",
    "min",
    "max",
    "highest",
    "lowest",
    "change",
    "changed",
    "year",
    "years",
    "month",
    "months",
    "apa",
    "apakah",
    "adakah",
    "berapa",
    "bilakah",
    "bila",
    "ialah",
    "adalah",
    "yang",
    "untuk",
    "pada",
    "dalam",
    "dari",
    "sejak",
    "hingga",
    "sehingga",
    "dan",
    "atau",
    "dengan",
    "tunjukkan",
    "beri",
    "saya",
    "data",
    "set",
    "siri",
    "nilai",
    "bagaimana",
    "berapa",
    "tahun",
    "bulan",
    "terkini",
    "semasa",
    "trend",
    "graf",
    "carta",
    "bandingkan",
    "purata",
    "tertinggi",
    "terendah",
    "perubahan",
    "berubah",
  ]);
  return tokens(input).filter((token) => !stop.has(token));
}
