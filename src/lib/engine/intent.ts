import type { Operation } from "../types";
import { includesAny, normalize } from "./text";

export type IntentKind = Operation | "glossary" | "discover" | "unsupported";

const ADVICE = [
  "should i buy",
  "should i sell",
  "should i invest",
  "buy or sell",
  "investment advice",
  "financial advice",
  "personal advice",
  "predict",
  "prediction",
  "forecast",
  "will the opr",
  "will usd",
  "guaranteed return",
  "make me rich",
  "patutkah saya beli",
  "patutkah saya jual",
  "nasihat pelaburan",
  "nasihat kewangan",
  "ramalan",
  "jangkaan",
  "akan opr",
];

const DISCOVER = [
  "what datasets",
  "which datasets",
  "what data do you have",
  "what data is available",
  "available datasets",
  "list datasets",
  "dataset about",
  "datasets about",
  "do you have data",
  "search dataset",
  "find dataset",
  "cari dataset",
  "senarai dataset",
  "set data apa",
  "data apa",
  "apakah dataset",
];

const GLOSSARY = [
  "what is",
  "what are",
  "what does",
  "meaning of",
  "definition",
  "define",
  "explain",
  "maksud",
  "apakah",
  "terangkan",
  "definisi",
  "ertinya",
  "maksudnya",
];

const LATEST = [
  "latest",
  "current",
  "currently",
  "now",
  "today",
  "as of",
  "terkini",
  "semasa",
  "kini",
  "sekarang",
  "setakat",
  "berapa",
  "how much",
  "what was",
  "what is the level",
  "value",
  "nilai",
  "level",
  "tahap",
];

const TREND = [
  "trend",
  "history",
  "historical",
  "since",
  "over time",
  "time series",
  "chart",
  "graph",
  "plot",
  "carta",
  "graf",
  "sejak",
  "sejarah",
  "dari masa ke masa",
];

const STATS = [
  "average",
  "mean",
  "median",
  "minimum",
  "maximum",
  "min",
  "max",
  "highest",
  "lowest",
  "statistics",
  "summary",
  "summarise",
  "summarize",
  "ringkasan",
  "purata",
  "tertinggi",
  "terendah",
  "statistik",
];

const COMPARE = ["compare", "comparison", "versus", " vs ", "bandingkan", "perbandingan"];

const LAST_CHANGE = [
  "last change",
  "last changed",
  "when did",
  "when was the last",
  "most recent change",
  "perubahan terakhir",
  "kali terakhir",
  "bila berubah",
  "bilakah berubah",
  "bila opr berubah",
];

export function classifyIntent(input: string): IntentKind {
  const text = ` ${normalize(input)} `;

  if (includesAny(text, ADVICE)) return "unsupported";
  if (includesAny(text, DISCOVER)) return "discover";

  const hasLatest = includesAny(text, LATEST);
  const hasTrend = includesAny(text, TREND);
  const hasStats = includesAny(text, STATS);
  const hasCompare = includesAny(text, COMPARE);
  const hasLastChange = includesAny(text, LAST_CHANGE);
  const hasGlossary = includesAny(text, GLOSSARY);
  const hasYear = /\b(?:19|20)\d{2}\b/.test(text);
  const hasBmChange = /\bbila(kah)?\b.*\bberubah\b/.test(text);
  const hasEnChange = /\bwhen\b.*\bchang(?:e|ed)\b/.test(text);

  if (hasBmChange || hasEnChange) return "last_change";
  if (hasCompare) return "compare";
  if (hasLastChange) return "last_change";
  if (hasStats) return "stats";
  if (hasTrend) return "trend";
  if (hasYear) return "value_at";
  if (hasLatest) return "latest";
  if (hasGlossary) return "glossary";
  return "latest";
}

export function isRefinement(input: string): boolean {
  const text = ` ${normalize(input)} `;
  return (
    /^\s*(and|what about|how about|dan|bagaimana dengan)\b/.test(text) ||
    includesAny(text, [
      "since",
      "from",
      "between",
      "last",
      "average",
      "highest",
      "lowest",
      "latest",
      "current",
      "trend",
      "sejak",
      "dari",
      "antara",
      "purata",
      "tertinggi",
      "terendah",
      "terkini",
    ])
  );
}
