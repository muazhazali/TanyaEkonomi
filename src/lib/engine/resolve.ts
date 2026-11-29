import {
  ALL_SERIES,
  DATASETS,
  GLOSSARY,
  getDefaultSeries,
  getSeries,
} from "../registry";
import type { DatasetDef, GlossaryEntry, SeriesDef } from "../types";
import { hasAnyWord, normalize, phraseScore } from "./text";

export type SeriesCandidate = {
  dataset: DatasetDef;
  series: SeriesDef;
  score: number;
  matched: string;
  datasetOnly: boolean;
};

export type GlossaryMatch = {
  entry: GlossaryEntry;
  score: number;
};

export type Resolution =
  | {
      status: "resolved";
      primary: SeriesCandidate;
      candidates: SeriesCandidate[];
    }
  | {
      status: "ambiguous";
      candidates: SeriesCandidate[];
    }
  | {
      status: "none";
      candidates: SeriesCandidate[];
    };

function datasetScore(text: string, dataset: DatasetDef): { score: number; matched: string } {
  let best = 0;
  let matched = "";
  for (const alias of dataset.aliases) {
    const score = phraseScore(text, alias);
    if (score > best) {
      best = score;
      matched = alias;
    }
  }
  for (const label of [dataset.title.en, dataset.title.ms]) {
    const score = phraseScore(text, label) * 0.7;
    if (score > best) {
      best = score;
      matched = label;
    }
  }
  for (const keyword of dataset.keywords) {
    if (hasAnyWord(text, [keyword])) {
      const score = 0.35;
      if (score > best) {
        best = score;
        matched = keyword;
      }
    }
  }
  return { score: best, matched };
}

function seriesScore(
  text: string,
  dataset: DatasetDef,
  series: SeriesDef,
): { score: number; matched: string; seriesMatch: number } {
  const datasetResult = datasetScore(text, dataset);
  let bestSeries = 0;
  let matched = datasetResult.matched;
  for (const alias of series.aliases) {
    const score = phraseScore(text, alias) * 2.2;
    if (score > bestSeries) {
      bestSeries = score;
      matched = alias;
    }
  }
  for (const label of [series.label.en, series.label.ms]) {
    const score = phraseScore(text, label) * 0.9;
    if (score > bestSeries) {
      bestSeries = score;
      matched = label;
    }
  }
  for (const keyword of series.keywords) {
    if (hasAnyWord(text, [keyword])) {
      const score = 0.45;
      if (score > bestSeries) {
        bestSeries = score;
        matched = keyword;
      }
    }
  }
  return {
    score: bestSeries + datasetResult.score * 0.45,
    matched,
    seriesMatch: bestSeries,
  };
}

export function resolveSeriesCandidates(input: string): SeriesCandidate[] {
  const text = normalize(input);
  const candidates: SeriesCandidate[] = [];
  for (const dataset of DATASETS) {
    if (!dataset.queryable) continue;
    for (const series of dataset.series) {
      const scored = seriesScore(text, dataset, series);
      if (scored.score <= 0.05) continue;
      candidates.push({
        dataset,
        series,
        score: scored.score,
        matched: scored.matched,
        datasetOnly: scored.seriesMatch < 0.2,
      });
    }
  }
  return candidates.sort((a, b) => b.score - a.score);
}

export function resolveDatasetCandidates(input: string): Array<{
  dataset: DatasetDef;
  score: number;
  matched: string;
}> {
  const text = normalize(input);
  return DATASETS.map((dataset) => {
    const scored = datasetScore(text, dataset);
    return { dataset, score: scored.score, matched: scored.matched };
  })
    .filter((candidate) => candidate.score > 0.05)
    .sort((a, b) => b.score - a.score);
}

export function resolveGlossary(input: string): GlossaryMatch[] {
  const text = normalize(input);
  const matches: GlossaryMatch[] = [];
  for (const entry of GLOSSARY) {
    let score = phraseScore(text, entry.term.en) * 2;
    score = Math.max(score, phraseScore(text, entry.term.ms) * 2);
    for (const alias of entry.aliases) {
      score = Math.max(score, phraseScore(text, alias) * 2.1);
    }
    if (entry.related?.some((related) => hasAnyWord(text, [related]))) {
      score += 0.1;
    }
    if (score > 0.05) matches.push({ entry, score });
  }
  return matches.sort((a, b) => b.score - a.score);
}

export function resolveSeries(
  input: string,
  options: { allowDatasetDefault?: boolean } = {},
): Resolution {
  const text = normalize(input);
  const candidates = resolveSeriesCandidates(text);
  if (candidates.length === 0) return { status: "none", candidates: [] };

  const top = candidates[0];
  const distinct = candidates.filter(
    (candidate) =>
      candidate.series.id !== top.series.id || candidate.dataset.id !== top.dataset.id,
  );
  const second = distinct[0];

  if (
    options.allowDatasetDefault !== false &&
    top.datasetOnly &&
    top.dataset.series.length > 1
  ) {
    const fallback = getDefaultSeries(top.dataset);
    if (fallback) {
      return {
        status: "resolved",
        primary: {
          dataset: top.dataset,
          series: fallback,
          score: top.score,
          matched: top.matched,
          datasetOnly: true,
        },
        candidates,
      };
    }
  }

  if (second && second.score > 0.5 && top.score - second.score < 0.18) {
    return { status: "ambiguous", candidates: candidates.slice(0, 5) };
  }

  if (top.score < 0.32) return { status: "none", candidates: candidates.slice(0, 5) };
  return { status: "resolved", primary: top, candidates };
}

export function splitComparison(input: string): [string, string] | null {
  const text = input.trim();
  const explicit = text.match(
    /\b(?:compare|bandingkan|contrast)\s+(.+?)\s+(?:with|against|and|dengan|dan|vs\.?|versus)\s+(.+)/i,
  );
  if (explicit) return [explicit[1], explicit[2]];
  const versus = text.match(/\b(.+?)\s+(?:vs\.?|versus)\s+(.+)/i);
  if (versus) return [versus[1], versus[2]];
  const malay = text.match(/\b(bandingkan)\s+(.+)/i);
  if (malay) {
    const rest = malay[2];
    const parts = rest.split(/\s+(?:dengan|dan)\s+/i);
    if (parts.length >= 2) return [parts[0], parts.slice(1).join(" ")];
  }
  return null;
}

export function findSeriesByRef(datasetId: string, seriesId: string) {
  return getSeries(datasetId, seriesId);
}

export function allSeriesForDataset(datasetId: string): SeriesDef[] {
  return ALL_SERIES.filter((series) => series.datasetId === datasetId);
}

export function isLikelyDatasetOnly(input: string): boolean {
  const text = normalize(input);
  return DATASETS.some((dataset) => {
    const scored = datasetScore(text, dataset);
    return scored.score > 0.55 && dataset.series.every((series) => seriesScore(text, dataset, series).seriesMatch < 0.2);
  });
}
