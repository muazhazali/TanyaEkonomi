import { DATASETS, getDataset, getSeries, GLOSSARY_BY_ID } from "../registry";
import { getSnapshotInfo, getSourceRef } from "../snapshot";
import type {
  AnswerBlock,
  ChatRequest,
  ChatResponse,
  ChoiceOption,
  ConversationContext,
  Lang,
  LocalizedText,
  Operation,
  QueryPlan,
  SeriesRef,
  SourceRef,
} from "../types";
import { extractRange, type ExtractedRange } from "./dates";
import { classifyIntent, isRefinement, type IntentKind } from "./intent";
import { buildQueryAnswer, makePlan, type BuiltAnswer } from "./answer";
import { executePlan, QueryError } from "./query";
import {
  resolveGlossary,
  resolveSeries,
  resolveSeriesCandidates,
  resolveDatasetCandidates,
  splitComparison,
  type SeriesCandidate,
} from "./resolve";
import { detectLanguage, normalize } from "./text";

export const SUGGESTED_QUESTIONS: LocalizedText[] = [
  { en: "What is the latest OPR?", ms: "Berapakah OPR terkini?" },
  { en: "Show the OPR trend since 2004.", ms: "Tunjukkan trend OPR sejak 2004." },
  {
    en: "What was federal government revenue in 2024?",
    ms: "Berapakah hasil kerajaan persekutuan pada 2024?",
  },
  {
    en: "Compare USD/MYR and SGD/MYR from 2020 to 2025.",
    ms: "Bandingkan USD/MYR dan SGD/MYR dari 2020 hingga 2025.",
  },
  {
    en: "Show the mobile banking transaction trend.",
    ms: "Tunjukkan trend transaksi perbankan mudah alih.",
  },
  { en: "Apakah maksud SRR?", ms: "Apakah maksud SRR?" },
];

export type EngineResult = Omit<ChatResponse, "request_id" | "timing_ms">;

function base(language: Lang): Pick<EngineResult, "detected_language" | "snapshot_id"> {
  return {
    detected_language: language,
    snapshot_id: getSnapshotInfo().snapshot_id,
  };
}

function choicesFromCandidates(candidates: SeriesCandidate[]): ChoiceOption[] {
  const seen = new Set<string>();
  const options: ChoiceOption[] = [];
  for (const candidate of candidates) {
    const key = `${candidate.dataset.id}:${candidate.series.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    options.push({
      label: {
        en: `${candidate.series.label.en} — ${candidate.dataset.title.en}`,
        ms: `${candidate.series.label.ms} — ${candidate.dataset.title.ms}`,
      },
      question: {
        en: `Show ${candidate.series.label.en} from ${candidate.dataset.title.en}`,
        ms: `Tunjukkan ${candidate.series.label.ms} daripada ${candidate.dataset.title.ms}`,
      },
    });
    if (options.length >= 4) break;
  }
  return options;
}

function suggestionChoices(): ChoiceOption[] {
  return SUGGESTED_QUESTIONS.map((question) => ({
    label: question,
    question,
  }));
}

function buildClarify(candidates: SeriesCandidate[], language: Lang): EngineResult {
  return {
    ...base(language),
    status: "clarify",
    intent: "clarify",
    answer_blocks: [
      {
        type: "headline",
        text: {
          en: "Which series do you mean?",
          ms: "Siri mana yang anda maksudkan?",
        },
      },
      {
        type: "paragraph",
        text: {
          en: "Your question matches more than one registered series. Choose one to continue, or add the dataset name and period.",
          ms: "Soalan anda sepadan dengan lebih daripada satu siri berdaftar. Pilih satu untuk meneruskan, atau tambahkan nama set data dan tempoh.",
        },
      },
      { type: "choices", options: choicesFromCandidates(candidates) },
    ],
    sources: [],
    warnings: [],
    query_plan: null,
    context: null,
  };
}

function buildUnsupported(language: Lang, detail?: LocalizedText): EngineResult {
  return {
    ...base(language),
    status: "unsupported",
    intent: "unsupported",
    answer_blocks: [
      {
        type: "headline",
        text: {
          en: "I can’t answer that from the validated data",
          ms: "Saya tidak dapat menjawabnya daripada data yang disahkan",
        },
      },
      {
        type: "paragraph",
        text: detail ?? {
          en: "TanyaEkonomi answers questions about the validated Bank Negara Malaysia datasets in this snapshot. It does not provide forecasts, personalised financial advice, or data that is not in the snapshot. Try one of these:",
          ms: "TanyaEkonomi menjawab soalan tentang set data Bank Negara Malaysia yang disahkan dalam snapshot ini. Ia tidak memberikan ramalan, nasihat kewangan peribadi, atau data yang tiada dalam snapshot. Cuba salah satu daripada ini:",
        },
      },
      { type: "choices", options: suggestionChoices() },
      {
        type: "links",
        items: [
          {
            label: { en: "Browse validated datasets", ms: "Semak imbas set data disahkan" },
            href: "/datasets",
            description: {
              en: "See coverage, variables, status and official sources.",
              ms: "Lihat liputan, pemboleh ubah, status dan sumber rasmi.",
            },
          },
          {
            label: { en: "About TanyaEkonomi", ms: "Tentang TanyaEkonomi" },
            href: "/about",
            description: {
              en: "Scope, architecture and limitations.",
              ms: "Skop, seni bina dan had.",
            },
          },
        ],
      },
    ],
    sources: [],
    warnings: [],
    query_plan: null,
    context: null,
  };
}

function buildDiscover(input: string, language: Lang): EngineResult {
  const candidates = resolveDatasetCandidates(input).filter(
    (candidate) => candidate.dataset.queryable,
  );
  const datasets =
    candidates.length > 0
      ? candidates.map((candidate) => candidate.dataset)
      : DATASETS.filter((dataset) => dataset.queryable);
  const seen = new Set<string>();
  const shown = datasets.filter((dataset) => {
    if (seen.has(dataset.id)) return false;
    seen.add(dataset.id);
    return true;
  });
  const links = shown.map((dataset) => ({
    label: dataset.title,
    href: `/datasets/${dataset.id}`,
    description: dataset.description,
  }));
  const defaultChoices: ChoiceOption[] = shown.slice(0, 3).map((dataset) => {
    const series = dataset.series.find((item) => item.default) ?? dataset.series[0];
    return {
      label: series.label,
      question: {
        en: `Show ${series.label.en} from ${dataset.title.en}`,
        ms: `Tunjukkan ${series.label.ms} daripada ${dataset.title.ms}`,
      },
    };
  });
  return {
    ...base(language),
    status: "ok",
    intent: "discover",
    answer_blocks: [
      {
        type: "headline",
        text: {
          en:
            shown.length > 0
              ? "Matching validated datasets"
              : "Validated datasets in this snapshot",
          ms:
            shown.length > 0
              ? "Set data disahkan yang sepadan"
              : "Set data disahkan dalam snapshot ini",
        },
      },
      {
        type: "paragraph",
        text: {
          en: `${shown.length} dataset(s) match “${input.trim()}”. Each dataset page lists coverage, variables, units, methodology, provenance and official download links.`,
          ms: `${shown.length} set data sepadan dengan “${input.trim()}”. Setiap halaman set data menyenaraikan liputan, pemboleh ubah, unit, metodologi, sumber dan pautan muat turun rasmi.`,
        },
      },
      { type: "links", items: links },
      { type: "choices", options: defaultChoices.length > 0 ? defaultChoices : suggestionChoices() },
      {
        type: "note",
        tone: "info",
        text: {
          en: "Catalogue entries marked “discovered” are listed for transparency but are not queryable until reviewed and validated.",
          ms: "Entri katalog yang ditanda “ditemui” disenaraikan untuk ketelusan tetapi tidak boleh ditanya sehingga disemak dan disahkan.",
        },
      },
    ],
    sources: [],
    warnings: [],
    query_plan: null,
    context: null,
  };
}

function buildGlossaryAnswer(id: string, language: Lang): EngineResult | null {
  const entry = GLOSSARY_BY_ID.get(id);
  if (!entry) return null;
  const dataset = entry.datasetId ? getDataset(entry.datasetId) : undefined;
  const series =
    entry.datasetId && entry.seriesId
      ? getSeries(entry.datasetId, entry.seriesId)
      : undefined;
  const sources: SourceRef[] = dataset ? [getSourceRef(dataset.id)] : [];
  const choices: ChoiceOption[] = [];
  if (dataset && series) {
    choices.push({
      label: {
        en: `Show the latest ${series.label.en}`,
        ms: `Tunjukkan ${series.label.ms} terkini`,
      },
      question: {
        en: `Show the latest ${series.label.en}`,
        ms: `Tunjukkan ${series.label.ms} terkini`,
      },
    });
    choices.push({
      label: {
        en: `Show the ${series.label.en} trend`,
        ms: `Tunjukkan trend ${series.label.ms}`,
      },
      question: {
        en: `Show the ${series.label.en} trend since 2000`,
        ms: `Tunjukkan trend ${series.label.ms} sejak 2000`,
      },
    });
  }
  for (const related of entry.related ?? []) {
    const relatedEntry = GLOSSARY_BY_ID.get(related);
    if (relatedEntry) {
      choices.push({
        label: relatedEntry.term,
        question: {
          en: `What is ${relatedEntry.term.en}?`,
          ms: `Apakah ${relatedEntry.term.ms}?`,
        },
      });
    }
  }
  const blocks: AnswerBlock[] = [
    { type: "headline", text: entry.term },
    { type: "paragraph", text: entry.definition },
    {
      type: "note",
      tone: "info",
      text: {
        en: "This is an educational definition from the curated glossary. It is not personalised financial or investment advice.",
        ms: "Ini definisi pendidikan daripada glosari terpilih. Ia bukan nasihat kewangan atau pelaburan peribadi.",
      },
    },
  ];
  if (choices.length > 0) blocks.push({ type: "choices", options: choices.slice(0, 4) });
  if (dataset) {
    blocks.push({
      type: "links",
      items: [
        {
          label: dataset.title,
          href: `/datasets/${dataset.id}`,
          description: dataset.description,
        },
      ],
    });
  }
  return {
    ...base(language),
    status: "ok",
    intent: "glossary",
    answer_blocks: blocks,
    sources,
    warnings: [],
    query_plan: null,
    context: null,
  };
}

function resolveForQuestion(
  question: string,
  context: ConversationContext | null,
): { series: SeriesRef[]; candidate: SeriesCandidate } | { clarify: SeriesCandidate[] } | null {
  const resolution = resolveSeries(question);
  if (resolution.status === "ambiguous") {
    return { clarify: resolution.candidates };
  }
  if (resolution.status === "resolved") {
    return {
      series: [
        {
          dataset_id: resolution.primary.dataset.id,
          series_id: resolution.primary.series.id,
        },
      ],
      candidate: resolution.primary,
    };
  }
  if (context?.series?.length && isRefinement(question)) {
    const first = context.series[0];
    const dataset = getDataset(first.dataset_id);
    const series = getSeries(first.dataset_id, first.series_id);
    if (dataset && series) {
      return {
        series: context.series,
        candidate: {
          dataset,
          series,
          score: 1,
          matched: "context",
          datasetOnly: false,
        },
      };
    }
  }
  return null;
}

function mergeRange(
  range: ExtractedRange,
  context: ConversationContext | null,
  question: string,
): { start: string | null; end: string | null } {
  if (range.explicit) return { start: range.start, end: range.end };
  if (context && isRefinement(question)) {
    return { start: context.start_date ?? null, end: context.end_date ?? null };
  }
  return { start: null, end: null };
}

function wantsIndex(question: string): boolean {
  return /\b(index|indexed|normalise|normalize|relative|indeks|dinormalkan)\b/.test(
    normalize(question),
  );
}

function planForSingle(
  operation: Operation,
  series: SeriesRef[],
  question: string,
  frequency: Parameters<typeof extractRange>[1],
  context: ConversationContext | null,
): QueryPlan {
  const range = extractRange(question, frequency);
  const merged = mergeRange(range, context, question);
  const finalOperation =
    operation === "value_at" && !range.explicit ? "latest" : operation;
  return makePlan(finalOperation, series, merged.start, merged.end);
}

function handleSeries(
  question: string,
  intent: IntentKind,
  context: ConversationContext | null,
  language: Lang,
): EngineResult {
  const resolved = resolveForQuestion(question, context);
  if (!resolved) return buildUnsupported(language);
  if ("clarify" in resolved) return buildClarify(resolved.clarify, language);
  const operation: Operation =
    intent === "glossary" || intent === "discover" || intent === "unsupported"
      ? "latest"
      : (intent as Operation);
  const plan = planForSingle(
    operation,
    resolved.series,
    question,
    resolved.candidate.dataset.frequency,
    context,
  );
  try {
    const execution = executePlan(plan);
    const built: BuiltAnswer = buildQueryAnswer(execution, plan.operation);
    return {
      ...base(language),
      status: "ok",
      intent: plan.operation,
      answer_blocks: built.answer_blocks,
      sources: built.sources,
      warnings: built.warnings,
      query_plan: plan,
      context: { ...built.context, detected_language: language },
    };
  } catch (error) {
    return buildQueryError(error, language);
  }
}

function handleCompare(
  question: string,
  context: ConversationContext | null,
  language: Lang,
): EngineResult {
  const parts = splitComparison(question);
  let left: SeriesCandidate | null = null;
  let right: SeriesCandidate | null = null;

  if (!parts && context?.series?.length) {
    const followUp = question.match(
      /^\s*(?:compare|bandingkan)\s+(?:(?:that|this|it)\s+)?(?:(?:with|dengan|terhadap)\s+)?(.+)$/i,
    );
    if (followUp) {
      const resolution = resolveSeries(followUp[1]);
      if (resolution.status === "resolved") {
        const first = context.series[0];
        const dataset = getDataset(first.dataset_id);
        const series = getSeries(first.dataset_id, first.series_id);
        if (dataset && series) {
          left = { dataset, series, score: 1, matched: "context", datasetOnly: false };
          right = resolution.primary;
        }
      }
    }
  }

  if (parts) {
    const leftResolution = resolveSeries(parts[0]);
    const rightResolution = resolveSeries(parts[1]);
    if (leftResolution.status === "resolved") left = leftResolution.primary;
    if (rightResolution.status === "resolved") right = rightResolution.primary;
    if (!left && context?.series?.length) {
      const first = context.series[0];
      const dataset = getDataset(first.dataset_id);
      const series = getSeries(first.dataset_id, first.series_id);
      if (dataset && series) {
        left = { dataset, series, score: 1, matched: "context", datasetOnly: false };
      }
    }
    if (!right && context?.series?.length) {
      const first = context.series[0];
      const dataset = getDataset(first.dataset_id);
      const series = getSeries(first.dataset_id, first.series_id);
      if (dataset && series) {
        right = { dataset, series, score: 1, matched: "context", datasetOnly: false };
      }
    }
  }
  if (parts && (!left || !right)) {
    const missingText = !left ? parts[0] : parts[1];
    const missingCandidates = resolveSeriesCandidates(missingText);
    if (missingCandidates.length > 0) return buildClarify(missingCandidates, language);
    return buildUnsupported(language, {
      en: "I couldn’t resolve one side of that comparison. Try naming both series explicitly, for example: “Compare USD/MYR and SGD/MYR”.",
      ms: "Saya tidak dapat menyelesaikan satu bahagian perbandingan itu. Cuba namakan kedua-dua siri secara jelas, contohnya: “Bandingkan USD/MYR dan SGD/MYR”.",
    });
  }
  if (!left || !right) {
    const candidates = resolveSeriesCandidates(question).filter((candidate) => candidate.score > 0.4);
    const distinct: SeriesCandidate[] = [];
    const seen = new Set<string>();
    for (const candidate of candidates) {
      const key = `${candidate.dataset.id}:${candidate.series.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      distinct.push(candidate);
    }
    if (!left) left = distinct[0] ?? null;
    if (!right) right = distinct.find((candidate) => candidate !== left) ?? null;
  }
  if (!left || !right) {
    const candidates = resolveSeriesCandidates(question);
    if (candidates.length > 0) return buildClarify(candidates, language);
    return buildUnsupported(language, {
      en: "I couldn’t resolve two compatible series for that comparison. Try naming both series explicitly, for example: “Compare OPR and SRR”.",
      ms: "Saya tidak dapat menyelesaikan dua siri yang setanding untuk perbandingan itu. Cuba namakan kedua-dua siri secara jelas, contohnya: “Bandingkan OPR dan SRR”.",
    });
  }
  if (left.dataset.id === right.dataset.id && left.series.id === right.series.id) {
    return buildClarify([left, ...resolveSeriesCandidates(question).slice(1)], language);
  }
  const range = extractRange(question, left.dataset.frequency);
  const merged = mergeRange(range, context, question);
  const plan = makePlan(
    "compare",
    [
      { dataset_id: left.dataset.id, series_id: left.series.id },
      { dataset_id: right.dataset.id, series_id: right.series.id },
    ],
    merged.start,
    merged.end,
    wantsIndex(question),
  );
  try {
    const execution = executePlan(plan);
    const built = buildQueryAnswer(execution, "compare");
    return {
      ...base(language),
      status: "ok",
      intent: "compare",
      answer_blocks: built.answer_blocks,
      sources: built.sources,
      warnings: built.warnings,
      query_plan: plan,
      context: { ...built.context, detected_language: language },
    };
  } catch (error) {
    return buildQueryError(error, language);
  }
}

function buildQueryError(error: unknown, language: Lang): EngineResult {
  const detail =
    error instanceof QueryError
      ? error.localized
      : {
          en: "The analytical query could not be completed. Please rephrase the question or choose a validated dataset.",
          ms: "Pertanyaan analitik tidak dapat diselesaikan. Sila ubah soalan atau pilih set data yang disahkan.",
        };
  return {
    ...base(language),
    status: "error",
    intent: "unsupported",
    answer_blocks: [
      {
        type: "headline",
        text: {
          en: "I couldn’t compute that answer",
          ms: "Saya tidak dapat mengira jawapan itu",
        },
      },
      { type: "paragraph", text: detail },
      { type: "choices", options: suggestionChoices() },
    ],
    sources: [],
    warnings: [],
    query_plan: null,
    context: null,
  };
}

export function handleChat(request: ChatRequest): EngineResult {
  const userMessages = request.messages.filter((message) => message.role === "user");
  const question = userMessages[userMessages.length - 1]?.content?.trim() ?? "";
  const language =
    request.language && request.language !== "auto"
      ? request.language
      : detectLanguage(question);
  if (!question) {
    return buildUnsupported(language, {
      en: "Please type a question about a validated dataset.",
      ms: "Sila taip soalan tentang set data yang disahkan.",
    });
  }
  const intent = classifyIntent(question);
  if (intent === "unsupported") return buildUnsupported(language);
  if (intent === "discover") return buildDiscover(question, language);

  if (intent === "glossary") {
    const matches = resolveGlossary(question);
    if (matches.length > 0) {
      const answer = buildGlossaryAnswer(matches[0].entry.id, language);
      if (answer) return answer;
    }
  }

  if (intent === "compare") {
    return handleCompare(question, request.context ?? null, language);
  }

  return handleSeries(question, intent, request.context ?? null, language);
}
