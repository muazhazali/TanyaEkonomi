import {
  formatBasisPoints,
  formatObservationDate,
  formatPercentChange,
  formatValue,
} from "../format";
import { getSourceRef } from "../snapshot";
import { UNITS } from "../units";
import type {
  AnswerBlock,
  ConversationContext,
  Lang,
  LocalizedText,
  Observation,
  Operation,
  QueryPlan,
  SeriesResult,
  SourceRef,
  StatItem,
} from "../types";
import { getLastChange, type QueryExecution } from "./query";

export type BuiltAnswer = {
  answer_blocks: AnswerBlock[];
  sources: SourceRef[];
  warnings: LocalizedText[];
  context: ConversationContext;
};

function valueText(result: SeriesResult, observation: Observation, lang: Lang): string {
  return formatValue(observation.value, result.unit, lang, result.series);
}

function dateText(result: SeriesResult, observation: Observation, lang: Lang): string {
  return formatObservationDate(observation.date, result.dataset.frequency, lang);
}

function changeWord(change: number): LocalizedText {
  if (change > 0) return { en: "increased", ms: "meningkat" };
  if (change < 0) return { en: "decreased", ms: "menurun" };
  return { en: "was unchanged", ms: "tidak berubah" };
}

function changeSentence(
  result: SeriesResult,
  previous: Observation,
  current: Observation,
): LocalizedText {
  const change = current.value - previous.value;
  if (change === 0) {
    return {
      en: `It was unchanged from the previous observation on ${dateText(result, previous, "en")}.`,
      ms: `Ia tidak berubah daripada pemerhatian sebelumnya pada ${dateText(result, previous, "ms")}.`,
    };
  }
  if (result.unit.format === "rate" || result.unit.format === "percentage_point") {
    const bps = Math.round(change * 100);
    return {
      en: `It ${change > 0 ? "increased" : "decreased"} by ${Math.abs(bps)} basis points from ${valueText(result, previous, "en")} on ${dateText(result, previous, "en")}.`,
      ms: `Ia ${change > 0 ? "meningkat" : "menurun"} sebanyak ${Math.abs(bps)} mata asas daripada ${valueText(result, previous, "ms")} pada ${dateText(result, previous, "ms")}.`,
    };
  }
  const pct = previous.value !== 0 ? (change / previous.value) * 100 : null;
  return {
    en: `It ${changeWord(change).en} by ${formatValue(Math.abs(change), result.unit, "en", result.series)} from ${valueText(result, previous, "en")} on ${dateText(result, previous, "en")}${pct === null ? "." : ` (${formatPercentChange(pct)}).`}`,
    ms: `Ia ${changeWord(change).ms} sebanyak ${formatValue(Math.abs(change), result.unit, "ms", result.series)} daripada ${valueText(result, previous, "ms")} pada ${dateText(result, previous, "ms")}${pct === null ? "." : ` (${formatPercentChange(pct)}).`}`,
  };
}

function lastChangeSentence(result: SeriesResult, last: Observation): LocalizedText {
  const change = getLastChange(result);
  if (!change) {
    return {
      en: "No change was observed in the selected period.",
      ms: "Tiada perubahan diperhatikan dalam tempoh dipilih.",
    };
  }
  if (change.current.date === last.date) {
    const sentence = changeSentence(result, change.previous, change.current);
    return {
      en: `The latest observation is itself the most recent change. ${sentence.en}`,
      ms: `Pemerhatian terkini itu sendiri ialah perubahan terakhir. ${sentence.ms}`,
    };
  }
  const bps = Math.round(change.change * 100);
  const isRate =
    result.unit.format === "rate" || result.unit.format === "percentage_point";
  const unitChangeEn = isRate
    ? `${Math.abs(bps)} bps (${formatValue(Math.abs(change.change), UNITS.percentage_point, "en", result.series)})`
    : formatValue(Math.abs(change.change), result.unit, "en", result.series);
  const unitChangeMs = isRate
    ? `${Math.abs(bps)} bps (${formatValue(Math.abs(change.change), UNITS.percentage_point, "ms", result.series)})`
    : formatValue(Math.abs(change.change), result.unit, "ms", result.series);
  return {
    en: `The most recent change was on ${dateText(result, change.current, "en")}: it ${change.change > 0 ? "increased" : "decreased"} by ${unitChangeEn}, from ${valueText(result, change.previous, "en")} to ${valueText(result, change.current, "en")}.`,
    ms: `Perubahan terakhir ialah pada ${dateText(result, change.current, "ms")}: ia ${change.change > 0 ? "meningkat" : "menurun"} sebanyak ${unitChangeMs}, daripada ${valueText(result, change.previous, "ms")} kepada ${valueText(result, change.current, "ms")}.`,
  };
}

function statItems(result: SeriesResult): StatItem[] {
  const stats = result.statistics;
  if (!stats.first || !stats.last) return [];
  const items: StatItem[] = [
    {
      label: { en: "Latest value", ms: "Nilai terkini" },
      value: {
        en: valueText(result, stats.last, "en"),
        ms: valueText(result, stats.last, "ms"),
      },
      note: {
        en: dateText(result, stats.last, "en"),
        ms: dateText(result, stats.last, "ms"),
      },
    },
    {
      label: { en: "Observations", ms: "Pemerhatian" },
      value: { en: String(stats.count), ms: String(stats.count) },
    },
  ];
  if (stats.first.date !== stats.last.date) {
    items.push({
      label: { en: "Change over period", ms: "Perubahan sepanjang tempoh" },
      value:
        result.unit.format === "rate" || result.unit.format === "percentage_point"
          ? { en: formatBasisPoints(stats.change ?? 0), ms: formatBasisPoints(stats.change ?? 0) }
          : {
              en: formatValue(stats.change ?? 0, result.unit, "en", result.series),
              ms: formatValue(stats.change ?? 0, result.unit, "ms", result.series),
            },
      note:
        stats.change_pct === undefined
          ? undefined
          : {
              en: `${formatPercentChange(stats.change_pct)} ${
                result.unit.format === "rate" ||
                result.unit.format === "percentage_point"
                  ? "relative change"
                  : "change"
              } from the first observation`,
              ms: `${formatPercentChange(stats.change_pct)} ${
                result.unit.format === "rate" ||
                result.unit.format === "percentage_point"
                  ? "perubahan relatif"
                  : "perubahan"
              } daripada pemerhatian pertama`,
            },
    });
  }
  if (stats.mean !== undefined) {
    items.push({
      label: { en: "Mean", ms: "Purata" },
      value: {
        en: formatValue(stats.mean, result.unit, "en", result.series),
        ms: formatValue(stats.mean, result.unit, "ms", result.series),
      },
    });
  }
  if (stats.min && stats.max) {
    items.push({
      label: { en: "Lowest", ms: "Terendah" },
      value: {
        en: valueText(result, stats.min, "en"),
        ms: valueText(result, stats.min, "ms"),
      },
      note: {
        en: dateText(result, stats.min, "en"),
        ms: dateText(result, stats.min, "ms"),
      },
    });
    items.push({
      label: { en: "Highest", ms: "Tertinggi" },
      value: {
        en: valueText(result, stats.max, "en"),
        ms: valueText(result, stats.max, "ms"),
      },
      note: {
        en: dateText(result, stats.max, "en"),
        ms: dateText(result, stats.max, "ms"),
      },
    });
  }
  return items;
}

function staleWarning(result: SeriesResult, now = new Date()): LocalizedText | null {
  const last = result.fullLatest ?? result.statistics.last;
  if (!last) return null;
  const lastDate = new Date(`${last.date}T00:00:00Z`);
  const days = Math.floor((now.getTime() - lastDate.getTime()) / 86_400_000);
  if (days <= 60) return null;
  const lastEn = formatObservationDate(last.date, result.dataset.frequency, "en");
  const lastMs = formatObservationDate(last.date, result.dataset.frequency, "ms");
  return {
    en: `The latest observation in this snapshot is ${lastEn}. The upstream dataset may be newer; check the official source before relying on this for a current decision.`,
    ms: `Pemerhatian terkini dalam snapshot ini ialah ${lastMs}. Set data sumber mungkin lebih baharu; semak sumber rasmi sebelum bergantung pada ini untuk keputusan semasa.`,
  };
}

function sourcesFor(execution: QueryExecution): SourceRef[] {
  const map = new Map<string, SourceRef>();
  for (const result of execution.results) {
    if (map.has(result.dataset.id)) continue;
    const source = getSourceRef(result.dataset.id);
    if (result.series.transform === "absolute_outflow") {
      source.transformation = {
        en: "Outflows are shown as positive amounts; the source stores them as negative.",
        ms: "Aliran keluar dipaparkan sebagai amaun positif; sumber menyimpannya sebagai negatif.",
      };
    } else if (result.series.chart === "step") {
      source.transformation = {
        en: "Step chart carries values forward for display only; the table lists actual observations.",
        ms: "Carta langkah membawa nilai ke hadapan untuk paparan sahaja; jadual menyenaraikan pemerhatian sebenar.",
      };
    }
    map.set(result.dataset.id, source);
  }
  return [...map.values()];
}

function disclaimer(): AnswerBlock {
  return {
    type: "note",
    tone: "info",
    text: {
      en: "Verified against the local BNM snapshot. AI-generated explanations may contain errors; this is educational information, not personalised financial or investment advice.",
      ms: "Disahkan terhadap snapshot BNM setempat. Penjelasan yang dijana AI mungkin mengandungi kesilapan; ini maklumat pendidikan, bukan nasihat kewangan atau pelaburan peribadi.",
    },
  };
}

function buildLatest(execution: QueryExecution): BuiltAnswer {
  const result = execution.results[0];
  const last = result.statistics.last;
  const previous = result.observations[result.observations.length - 2];
  if (!last) throw new Error("No observation");
  const headline: LocalizedText = {
    en: `${result.series.label.en}: ${valueText(result, last, "en")}`,
    ms: `${result.series.label.ms}: ${valueText(result, last, "ms")}`,
  };
  const enParts = [
    `The latest available observation is ${valueText(result, last, "en")} on ${dateText(result, last, "en")}.`,
  ];
  const msParts = [
    `Pemerhatian terkini yang tersedia ialah ${valueText(result, last, "ms")} pada ${dateText(result, last, "ms")}.`,
  ];
  if (previous) {
    const sentence = changeSentence(result, previous, last);
    enParts.push(sentence.en);
    msParts.push(sentence.ms);
  }
  const lastChange = lastChangeSentence(result, last);
  enParts.push(lastChange.en);
  msParts.push(lastChange.ms);
  const blocks: AnswerBlock[] = [
    { type: "headline", text: headline },
    { type: "paragraph", text: { en: enParts.join(" "), ms: msParts.join(" ") } },
    { type: "stats", items: statItems(result) },
    { type: "chart", spec: execution.chart },
    { type: "table", spec: execution.table },
    disclaimer(),
  ];
  const warnings = [...execution.warnings];
  const stale = staleWarning(result);
  if (stale) warnings.push(stale);
  return {
    answer_blocks: blocks,
    sources: sourcesFor(execution),
    warnings,
    context: {
      series: execution.plan.series,
      start_date: execution.plan.start_date,
      end_date: execution.plan.end_date,
      operation: "latest",
    },
  };
}

function buildValueAt(execution: QueryExecution): BuiltAnswer {
  const result = execution.results[0];
  const last = result.statistics.last;
  if (!last) throw new Error("No observation");
  const range = {
    en: `${dateText(result, result.observations[0], "en")} – ${dateText(result, last, "en")}`,
    ms: `${dateText(result, result.observations[0], "ms")} – ${dateText(result, last, "ms")}`,
  };
  const headline: LocalizedText = {
    en: `${result.series.label.en} in the selected period: ${valueText(result, last, "en")}`,
    ms: `${result.series.label.ms} dalam tempoh dipilih: ${valueText(result, last, "ms")}`,
  };
  const previous = result.observations[result.observations.length - 2];
  const enParts = [
    `The last observation in ${range.en} is ${valueText(result, last, "en")} on ${dateText(result, last, "en")}.`,
  ];
  const msParts = [
    `Pemerhatian terakhir dalam ${range.ms} ialah ${valueText(result, last, "ms")} pada ${dateText(result, last, "ms")}.`,
  ];
  if (previous) {
    const sentence = changeSentence(result, previous, last);
    enParts.push(sentence.en);
    msParts.push(sentence.ms);
  }
  const blocks: AnswerBlock[] = [
    { type: "headline", text: headline },
    { type: "paragraph", text: { en: enParts.join(" "), ms: msParts.join(" ") } },
    { type: "stats", items: statItems(result) },
    { type: "chart", spec: execution.chart },
    { type: "table", spec: execution.table },
    disclaimer(),
  ];
  const warnings = [...execution.warnings];
  const stale = staleWarning(result);
  if (stale) warnings.push(stale);
  return {
    answer_blocks: blocks,
    sources: sourcesFor(execution),
    warnings,
    context: {
      series: execution.plan.series,
      start_date: execution.plan.start_date,
      end_date: execution.plan.end_date,
      operation: "value_at",
    },
  };
}

function buildTrend(execution: QueryExecution): BuiltAnswer {
  const result = execution.results[0];
  const stats = result.statistics;
  if (!stats.first || !stats.last) throw new Error("No observation");
  const headline: LocalizedText = {
    en: `${result.series.label.en}: ${valueText(result, stats.first, "en")} → ${valueText(result, stats.last, "en")}`,
    ms: `${result.series.label.ms}: ${valueText(result, stats.first, "ms")} → ${valueText(result, stats.last, "ms")}`,
  };
  const changeText =
    result.unit.format === "rate" || result.unit.format === "percentage_point"
      ? `${formatBasisPoints(stats.change ?? 0)} (${formatValue(stats.change ?? 0, UNITS.percentage_point, "en", result.series)})`
      : `${formatValue(stats.change ?? 0, result.unit, "en", result.series)}${
          stats.change_pct === undefined ? "" : ` (${formatPercentChange(stats.change_pct)})`
        }`;
  const changeTextMs =
    result.unit.format === "rate" || result.unit.format === "percentage_point"
      ? `${formatBasisPoints(stats.change ?? 0)} (${formatValue(stats.change ?? 0, UNITS.percentage_point, "ms", result.series)})`
      : `${formatValue(stats.change ?? 0, result.unit, "ms", result.series)}${
          stats.change_pct === undefined ? "" : ` (${formatPercentChange(stats.change_pct)})`
        }`;
  const paragraph: LocalizedText = {
    en: `From ${dateText(result, stats.first, "en")} to ${dateText(result, stats.last, "en")}, ${result.series.label.en} moved from ${valueText(result, stats.first, "en")} to ${valueText(result, stats.last, "en")}, a change of ${changeText}. The highest value was ${valueText(result, stats.max!, "en")} on ${dateText(result, stats.max!, "en")}; the lowest was ${valueText(result, stats.min!, "en")} on ${dateText(result, stats.min!, "en")}; the mean was ${formatValue(stats.mean ?? 0, result.unit, "en", result.series)} across ${stats.count} observation(s).`,
    ms: `Dari ${dateText(result, stats.first, "ms")} hingga ${dateText(result, stats.last, "ms")}, ${result.series.label.ms} bergerak daripada ${valueText(result, stats.first, "ms")} kepada ${valueText(result, stats.last, "ms")}, perubahan ${changeTextMs}. Nilai tertinggi ialah ${valueText(result, stats.max!, "ms")} pada ${dateText(result, stats.max!, "ms")}; terendah ialah ${valueText(result, stats.min!, "ms")} pada ${dateText(result, stats.min!, "ms")}; purata ialah ${formatValue(stats.mean ?? 0, result.unit, "ms", result.series)} merentas ${stats.count} pemerhatian.`,
  };
  const warnings = [...execution.warnings];
  const stale = staleWarning(result);
  if (stale) warnings.push(stale);
  return {
    answer_blocks: [
      { type: "headline", text: headline },
      { type: "paragraph", text: paragraph },
      { type: "stats", items: statItems(result) },
      { type: "chart", spec: execution.chart },
      { type: "table", spec: execution.table },
      disclaimer(),
    ],
    sources: sourcesFor(execution),
    warnings,
    context: {
      series: execution.plan.series,
      start_date: execution.plan.start_date,
      end_date: execution.plan.end_date,
      operation: "trend",
    },
  };
}

function buildStats(execution: QueryExecution): BuiltAnswer {
  const result = execution.results[0];
  const stats = result.statistics;
  if (!stats.first || !stats.last) throw new Error("No observation");
  const headline: LocalizedText = {
    en: `Summary statistics: ${result.series.label.en}`,
    ms: `Statistik ringkasan: ${result.series.label.ms}`,
  };
  const paragraph: LocalizedText = {
    en: `Across ${stats.count} observation(s) from ${dateText(result, stats.first, "en")} to ${dateText(result, stats.last, "en")}, the mean was ${formatValue(stats.mean ?? 0, result.unit, "en", result.series)}, the highest was ${valueText(result, stats.max!, "en")} on ${dateText(result, stats.max!, "en")}, and the lowest was ${valueText(result, stats.min!, "en")} on ${dateText(result, stats.min!, "en")}.`,
    ms: `Merentas ${stats.count} pemerhatian dari ${dateText(result, stats.first, "ms")} hingga ${dateText(result, stats.last, "ms")}, purata ialah ${formatValue(stats.mean ?? 0, result.unit, "ms", result.series)}, tertinggi ialah ${valueText(result, stats.max!, "ms")} pada ${dateText(result, stats.max!, "ms")}, dan terendah ialah ${valueText(result, stats.min!, "ms")} pada ${dateText(result, stats.min!, "ms")}.`,
  };
  const warnings = [...execution.warnings];
  const stale = staleWarning(result);
  if (stale) warnings.push(stale);
  return {
    answer_blocks: [
      { type: "headline", text: headline },
      { type: "paragraph", text: paragraph },
      { type: "stats", items: statItems(result) },
      { type: "chart", spec: execution.chart },
      { type: "table", spec: execution.table },
      disclaimer(),
    ],
    sources: sourcesFor(execution),
    warnings,
    context: {
      series: execution.plan.series,
      start_date: execution.plan.start_date,
      end_date: execution.plan.end_date,
      operation: "stats",
    },
  };
}

function buildLastChange(execution: QueryExecution): BuiltAnswer {
  const result = execution.results[0];
  const last = result.statistics.last;
  if (!last) throw new Error("No observation");
  const change = getLastChange(result);
  const headline: LocalizedText = change
    ? {
        en: `${result.series.label.en} last changed on ${dateText(result, change.current, "en")}`,
        ms: `${result.series.label.ms} terakhir berubah pada ${dateText(result, change.current, "ms")}`,
      }
    : {
        en: `${result.series.label.en} did not change in the selected period`,
        ms: `${result.series.label.ms} tidak berubah dalam tempoh dipilih`,
      };
  const lastSentence = lastChangeSentence(result, last);
  const paragraph: LocalizedText = {
    en: `${lastSentence.en} The latest observation is ${valueText(result, last, "en")} on ${dateText(result, last, "en")}.`,
    ms: `${lastSentence.ms} Pemerhatian terkini ialah ${valueText(result, last, "ms")} pada ${dateText(result, last, "ms")}.`,
  };
  const items: StatItem[] = [];
  if (change) {
    items.push(
      {
        label: { en: "Change date", ms: "Tarikh perubahan" },
        value: {
          en: dateText(result, change.current, "en"),
          ms: dateText(result, change.current, "ms"),
        },
      },
      {
        label: { en: "Previous value", ms: "Nilai sebelumnya" },
        value: {
          en: valueText(result, change.previous, "en"),
          ms: valueText(result, change.previous, "ms"),
        },
      },
      {
        label: { en: "New value", ms: "Nilai baharu" },
        value: {
          en: valueText(result, change.current, "en"),
          ms: valueText(result, change.current, "ms"),
        },
      },
      {
        label: { en: "Change", ms: "Perubahan" },
        value:
          result.unit.format === "rate" || result.unit.format === "percentage_point"
            ? { en: formatBasisPoints(change.change), ms: formatBasisPoints(change.change) }
            : {
                en: formatValue(change.change, result.unit, "en", result.series),
                ms: formatValue(change.change, result.unit, "ms", result.series),
              },
      },
    );
  }
  items.push({
    label: { en: "Latest value", ms: "Nilai terkini" },
    value: {
      en: valueText(result, last, "en"),
      ms: valueText(result, last, "ms"),
    },
    note: { en: dateText(result, last, "en"), ms: dateText(result, last, "ms") },
  });
  const warnings = [...execution.warnings];
  const stale = staleWarning(result);
  if (stale) warnings.push(stale);
  return {
    answer_blocks: [
      { type: "headline", text: headline },
      { type: "paragraph", text: paragraph },
      { type: "stats", items },
      { type: "chart", spec: execution.chart },
      { type: "table", spec: execution.table },
      disclaimer(),
    ],
    sources: sourcesFor(execution),
    warnings,
    context: {
      series: execution.plan.series,
      start_date: execution.plan.start_date,
      end_date: execution.plan.end_date,
      operation: "last_change",
    },
  };
}

function buildComparisonAnswer(execution: QueryExecution): BuiltAnswer {
  const results = execution.results;
  const headline: LocalizedText = {
    en: `Comparison: ${results.map((result) => result.series.label.en).join(" vs ")}`,
    ms: `Perbandingan: ${results.map((result) => result.series.label.ms).join(" vs ")}`,
  };
  const sentences: LocalizedText[] = results.map((result) => {
    const stats = result.statistics;
    if (!stats.first || !stats.last) {
      return { en: "No observations.", ms: "Tiada pemerhatian." };
    }
    const changeEn =
      result.unit.format === "rate" || result.unit.format === "percentage_point"
        ? formatBasisPoints(stats.change ?? 0)
        : `${formatValue(stats.change ?? 0, result.unit, "en", result.series)}${
            stats.change_pct === undefined ? "" : ` (${formatPercentChange(stats.change_pct)})`
          }`;
    const changeMs =
      result.unit.format === "rate" || result.unit.format === "percentage_point"
        ? formatBasisPoints(stats.change ?? 0)
        : `${formatValue(stats.change ?? 0, result.unit, "ms", result.series)}${
            stats.change_pct === undefined ? "" : ` (${formatPercentChange(stats.change_pct)})`
          }`;
    return {
      en: `${result.series.label.en} moved from ${valueText(result, stats.first, "en")} on ${dateText(result, stats.first, "en")} to ${valueText(result, stats.last, "en")} on ${dateText(result, stats.last, "en")} (${changeEn}).`,
      ms: `${result.series.label.ms} bergerak daripada ${valueText(result, stats.first, "ms")} pada ${dateText(result, stats.first, "ms")} kepada ${valueText(result, stats.last, "ms")} pada ${dateText(result, stats.last, "ms")} (${changeMs}).`,
    };
  });
  const modeNote =
    execution.comparison?.mode === "indexed"
      ? {
          en: " The comparison is indexed to 100 at the first common observation because the units differ or an index was requested; it shows relative change, not absolute levels.",
          ms: " Perbandingan diindekskan kepada 100 pada pemerhatian sepunya pertama kerana unit berbeza atau indeks diminta; ia menunjukkan perubahan relatif, bukan tahap mutlak.",
        }
      : { en: "", ms: "" };
  const statsItems: StatItem[] = results.flatMap((result) => {
    const last = result.statistics.last;
    const stats = result.statistics;
    if (!last) return [];
    return [
      {
        label: { en: `${result.series.label.en}: latest`, ms: `${result.series.label.ms}: terkini` },
        value: {
          en: valueText(result, last, "en"),
          ms: valueText(result, last, "ms"),
        },
        note: { en: dateText(result, last, "en"), ms: dateText(result, last, "ms") },
      },
      {
        label: { en: `${result.series.label.en}: change`, ms: `${result.series.label.ms}: perubahan` },
        value:
          result.unit.format === "rate" || result.unit.format === "percentage_point"
            ? { en: formatBasisPoints(stats.change ?? 0), ms: formatBasisPoints(stats.change ?? 0) }
            : {
                en: formatValue(stats.change ?? 0, result.unit, "en", result.series),
                ms: formatValue(stats.change ?? 0, result.unit, "ms", result.series),
              },
      },
    ];
  });
  const warnings = [...execution.warnings];
  for (const result of results) {
    const stale = staleWarning(result);
    if (stale) warnings.push(stale);
  }
  return {
    answer_blocks: [
      { type: "headline", text: headline },
      {
        type: "paragraph",
        text: {
          en: `${sentences.map((sentence) => sentence.en).join(" ")}${modeNote.en}`,
          ms: `${sentences.map((sentence) => sentence.ms).join(" ")}${modeNote.ms}`,
        },
      },
      { type: "stats", items: statsItems },
      { type: "chart", spec: execution.chart },
      { type: "table", spec: execution.table },
      disclaimer(),
    ],
    sources: sourcesFor(execution),
    warnings,
    context: {
      series: execution.plan.series,
      start_date: execution.plan.start_date,
      end_date: execution.plan.end_date,
      operation: "compare",
    },
  };
}

function dedupeWarnings(warnings: LocalizedText[]): LocalizedText[] {
  const map = new Map<string, LocalizedText>();
  for (const warning of warnings) {
    if (!map.has(warning.en)) map.set(warning.en, warning);
  }
  return [...map.values()];
}

export function buildQueryAnswer(
  execution: QueryExecution,
  operation: Operation,
): BuiltAnswer {
  let built: BuiltAnswer;
  switch (operation) {
    case "value_at":
      built = buildValueAt(execution);
      break;
    case "trend":
      built = buildTrend(execution);
      break;
    case "stats":
      built = buildStats(execution);
      break;
    case "last_change":
      built = buildLastChange(execution);
      break;
    case "compare":
      built = buildComparisonAnswer(execution);
      break;
    case "latest":
    default:
      built = buildLatest(execution);
      break;
  }
  return { ...built, warnings: dedupeWarnings(built.warnings) };
}

export function makePlan(
  operation: Operation,
  series: QueryPlan["series"],
  start: string | null,
  end: string | null,
  normalize = false,
): QueryPlan {
  return {
    operation,
    series,
    start_date: start,
    end_date: end,
    normalize,
    limit: 50_000,
  };
}
