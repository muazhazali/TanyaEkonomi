import { formatObservationDate, formatValue, unitLabel } from "../format";
import { getDataset, getSeries } from "../registry";
import { getSeriesObservations, getSnapshotInfo } from "../snapshot";
import { UNITS } from "../units";
import type {
  ChartKind,
  ChartSeriesSpec,
  ChartSpec,
  ComparisonPoint,
  ComparisonResult,
  DatasetDef,
  LocalizedText,
  Observation,
  QueryPlan,
  SeriesDef,
  SeriesRef,
  SeriesResult,
  SeriesStatistics,
  TableRow,
  TableSpec,
  UnitDef,
} from "../types";

const MAX_CHART_POINTS = 500;
const MAX_TABLE_ROWS = 24;
const MAX_EXPORT_ROWS = 50_000;

export class QueryError extends Error {
  code: string;
  localized: LocalizedText;

  constructor(code: string, localized: LocalizedText) {
    super(localized.en);
    this.name = "QueryError";
    this.code = code;
    this.localized = localized;
  }
}

export type QueryExecution = {
  plan: QueryPlan;
  results: SeriesResult[];
  comparison?: ComparisonResult;
  chart: ChartSpec;
  table: TableSpec;
  warnings: LocalizedText[];
  snapshot_id: string;
};

function filterRange(
  observations: Observation[],
  start: string | null | undefined,
  end: string | null | undefined,
): Observation[] {
  return observations.filter(
    (observation) =>
      (!start || observation.date >= start) && (!end || observation.date <= end),
  );
}

function computeStatistics(observations: Observation[]): SeriesStatistics {
  if (observations.length === 0) return { count: 0 };
  const first = observations[0];
  const last = observations[observations.length - 1];
  let min = observations[0];
  let max = observations[0];
  let sum = 0;
  for (const observation of observations) {
    sum += observation.value;
    if (observation.value < min.value) min = observation;
    if (observation.value > max.value) max = observation;
  }
  const change = last.value - first.value;
  return {
    count: observations.length,
    first,
    last,
    min,
    max,
    mean: sum / observations.length,
    change,
    change_pct: first.value !== 0 ? (change / first.value) * 100 : undefined,
    change_pp: change,
  };
}

function resolveRefs(plan: QueryPlan): Array<{ ref: SeriesRef; dataset: DatasetDef; series: SeriesDef }> {
  return plan.series.map((ref) => {
    const dataset = getDataset(ref.dataset_id);
    const series = getSeries(ref.dataset_id, ref.series_id);
    if (!dataset || !series) {
      throw new QueryError("unknown_series", {
        en: `The series "${ref.series_id}" is not registered in dataset "${ref.dataset_id}".`,
        ms: `Siri "${ref.series_id}" tidak didaftarkan dalam set data "${ref.dataset_id}".`,
      });
    }
    if (!dataset.queryable) {
      throw new QueryError("not_queryable", {
        en: `${dataset.title.en} is catalogued but not available for queries yet.`,
        ms: `${dataset.title.ms} telah dikatalogkan tetapi belum tersedia untuk pertanyaan.`,
      });
    }
    return { ref, dataset, series };
  });
}

function makeSeriesResult(
  ref: SeriesRef,
  dataset: DatasetDef,
  series: SeriesDef,
  observations: Observation[],
  fullLatest: Observation | undefined,
  missing: number,
): SeriesResult {
  return {
    ref,
    dataset,
    series,
    unit: UNITS[series.unit],
    observations,
    statistics: computeStatistics(observations),
    fullLatest,
    missing,
    notes: series.notes ?? [],
  };
}

function downsample<T>(items: T[], max: number): T[] {
  if (items.length <= max) return items;
  const step = (items.length - 1) / (max - 1);
  const result: T[] = [];
  for (let i = 0; i < max; i += 1) {
    result.push(items[Math.round(i * step)]);
  }
  return result;
}

function axisLabels(frequency: DatasetDef["frequency"]): { x: LocalizedText; date: LocalizedText } {
  if (frequency === "annual") {
    return {
      x: { en: "Year", ms: "Tahun" },
      date: { en: "Year", ms: "Tahun" },
    };
  }
  return {
    x: { en: "Date", ms: "Tarikh" },
    date: { en: "Date", ms: "Tarikh" },
  };
}

function chartTypeFor(series: SeriesDef[]): ChartKind {
  if (series.every((item) => item.chart === "bar")) return "bar";
  if (series.every((item) => item.chart === "step")) return "step";
  return "line";
}

function buildSingleChart(result: SeriesResult, warnings: LocalizedText[]): ChartSpec {
  const dataset = result.dataset;
  const series = result.series;
  const unit = result.unit;
  const points = downsample(result.observations, MAX_CHART_POINTS).map((observation) => ({
    x: observation.date,
    y: observation.value,
  }));
  if (result.observations.length > MAX_CHART_POINTS) {
    warnings.push({
      en: `The chart shows ${MAX_CHART_POINTS} evenly spaced points from ${result.observations.length} observations. Statistics and CSV export use all observations.`,
      ms: `Carta menunjukkan ${MAX_CHART_POINTS} titik berselang secara seragam daripada ${result.observations.length} pemerhatian. Statistik dan eksport CSV menggunakan semua pemerhatian.`,
    });
  }
  const notes = [...result.notes];
  if (series.chart === "step") {
    notes.push({
      en: "The step chart carries each value forward for display only. The table and export list the actual observations.",
      ms: "Carta langkah membawa setiap nilai ke hadapan untuk paparan sahaja. Jadual dan eksport menyenaraikan pemerhatian sebenar.",
    });
  }
  if (result.missing > 0) {
    notes.push({
      en: `${result.missing} missing or non-numeric source value(s) were skipped; no values were interpolated.`,
      ms: `${result.missing} nilai sumber yang hilang atau bukan angka telah dilangkau; tiada nilai diinterpolasi.`,
    });
  }
  const labels = axisLabels(dataset.frequency);
  return {
    id: `${dataset.id}-${series.id}`,
    type: series.chart,
    title: series.label,
    x_label: labels.x,
    y_label: series.unitLabel ?? unit.label,
    unit: unit.id,
    unit_label: series.unitLabel ?? unit.label,
    frequency: dataset.frequency,
    precision: series.precision ?? unit.precision,
    series: [
      {
        id: series.id,
        label: series.label,
        points,
        chart: series.chart,
      },
    ],
    notes,
  };
}

function tableRowsFor(
  result: SeriesResult,
  limit: number,
): { rows: TableRow[]; total: number } {
  const total = result.observations.length;
  const selected =
    result.dataset.frequency === "annual"
      ? result.observations.slice(-Math.max(limit, 60))
      : result.observations.slice(-limit);
  const rows = selected.map((observation) => ({
    date: {
      en: formatObservationDate(observation.date, result.dataset.frequency, "en"),
      ms: formatObservationDate(observation.date, result.dataset.frequency, "ms"),
    },
    value: {
      en: formatValue(observation.value, result.unit, "en", result.series),
      ms: formatValue(observation.value, result.unit, "ms", result.series),
    },
  }));
  return { rows, total };
}

function buildSingleTable(result: SeriesResult, plan: QueryPlan): TableSpec {
  const { rows, total } = tableRowsFor(result, MAX_TABLE_ROWS);
  const isAnnual = result.dataset.frequency === "annual";
  return {
    id: `${result.dataset.id}-${result.series.id}-table`,
    caption: {
      en: `${result.series.label.en} (${unitLabel(result.unit, "en", result.series)}) — ${total} observation(s). Showing ${rows.length}.`,
      ms: `${result.series.label.ms} (${unitLabel(result.unit, "ms", result.series)}) — ${total} pemerhatian. Memaparkan ${rows.length}.`,
    },
    columns: [
      { key: "date", label: { en: isAnnual ? "Year" : "Date", ms: isAnnual ? "Tahun" : "Tarikh" } },
      {
        key: "value",
        label: { en: "Value", ms: "Nilai" },
        numeric: true,
      },
    ],
    rows,
    total_rows: total,
    shown_rows: rows.length,
    export_plan: { ...plan, limit: MAX_EXPORT_ROWS },
  };
}

function indexSeries(
  result: SeriesResult,
  baseDate: string,
): { points: Array<{ x: string; y: number }>; ok: boolean } {
  const base = result.observations.find((observation) => observation.date === baseDate);
  if (!base || base.value === 0) return { points: [], ok: false };
  return {
    points: result.observations.map((observation) => ({
      x: observation.date,
      y: (observation.value / base.value) * 100,
    })),
    ok: true,
  };
}

function buildComparison(
  plan: QueryPlan,
  results: SeriesResult[],
  warnings: LocalizedText[],
): {
  comparison: ComparisonResult;
  chart: ChartSpec;
  table: TableSpec;
} {
  if (results.length < 2) {
    throw new QueryError("comparison_needs_two", {
      en: "A comparison needs at least two resolved series.",
      ms: "Perbandingan memerlukan sekurang-kurangnya dua siri yang telah diselesaikan.",
    });
  }
  const [left, right] = results;
  const sameUnit = left.unit.id === right.unit.id;
  const sameFrequency = left.dataset.frequency === right.dataset.frequency;
  const irregular = left.dataset.frequency === "event" || right.dataset.frequency === "event";
  const canAlign = sameFrequency && !irregular;

  if (!sameFrequency) {
    warnings.push({
      en: "The two series have different frequencies. They are shown separately and are not joined point-for-point.",
      ms: "Kedua-dua siri mempunyai kekerapan berbeza. Ia dipaparkan secara berasingan dan tidak digabungkan titik demi titik.",
    });
  }
  if (irregular) {
    warnings.push({
      en: "Irregular event series cannot be aligned point-for-point. Each series is plotted on its own observation dates.",
      ms: "Siri peristiwa tidak tetap tidak boleh diselaraskan titik demi titik. Setiap siri diplot pada tarikh pemerhatiannya sendiri.",
    });
  }

  if (canAlign) {
    const rightByDate = new Map(right.observations.map((observation) => [observation.date, observation]));
    const common = left.observations.filter((observation) => rightByDate.has(observation.date));
    if (common.length === 0) {
      warnings.push({
        en: "The series have no common observation dates. They are shown separately.",
        ms: "Siri ini tidak mempunyai tarikh pemerhatian yang sama. Ia dipaparkan secara berasingan.",
      });
    } else {
      const commonStart = common[0].date;
      const commonEnd = common[common.length - 1].date;
      const forceIndex = !sameUnit || Boolean(plan.normalize);
      let indexed = forceIndex;
      let leftPoints: Array<{ x: string; y: number }> = [];
      let rightPoints: Array<{ x: string; y: number }> = [];
      if (indexed) {
        const leftIndexed = indexSeries(left, commonStart);
        const rightIndexed = indexSeries(right, commonStart);
        if (!leftIndexed.ok || !rightIndexed.ok) {
          warnings.push({
            en: "One series has a zero base value, so an index cannot be computed. Levels are shown instead.",
            ms: "Satu siri mempunyai nilai asas sifar, jadi indeks tidak boleh dikira. Tahap dipaparkan sebagai ganti.",
          });
          indexed = false;
          if (!sameUnit) {
            throw new QueryError("incompatible_units", {
              en: "The series use different units and cannot be compared as levels. Choose comparable series or request an index.",
              ms: "Siri ini menggunakan unit berbeza dan tidak boleh dibandingkan sebagai tahap. Pilih siri yang setanding atau minta indeks.",
            });
          }
        } else {
          leftPoints = leftIndexed.points;
          rightPoints = rightIndexed.points;
        }
      }
      if (!indexed) {
        leftPoints = common.map((observation) => ({ x: observation.date, y: observation.value }));
        rightPoints = common.map((observation) => {
          const other = rightByDate.get(observation.date);
          return { x: observation.date, y: other?.value ?? 0 };
        });
      }
      if (indexed) {
        warnings.push({
          en: `The comparison is indexed to 100 at ${commonStart}. It shows relative change, not absolute levels or currency values.`,
          ms: `Perbandingan diindekskan kepada 100 pada ${commonStart}. Ia menunjukkan perubahan relatif, bukan tahap mutlak atau nilai mata wang.`,
        });
      }
      const unit = indexed ? UNITS.index : left.unit;
      const precision = indexed ? 1 : Math.max(left.unit.precision, right.unit.precision);
      const chartSeries: ChartSeriesSpec[] = [
        { id: left.series.id, label: left.series.label, points: leftPoints, chart: "line" },
        { id: right.series.id, label: right.series.label, points: rightPoints, chart: "line" },
      ];
      const chart: ChartSpec = {
        id: `compare-${left.series.id}-${right.series.id}`,
        type: "line",
        title: {
          en: `${left.series.label.en} vs ${right.series.label.en}`,
          ms: `${left.series.label.ms} vs ${right.series.label.ms}`,
        },
        x_label: { en: "Date", ms: "Tarikh" },
        y_label: indexed ? UNITS.index.label : left.unit.label,
        unit: unit.id,
        unit_label: indexed ? UNITS.index.label : left.unit.label,
        frequency: left.dataset.frequency,
        precision,
        series: chartSeries,
        notes: [
          ...(indexed
            ? [
                {
                  en: "Index: first common observation = 100.",
                  ms: "Indeks: pemerhatian sepunya pertama = 100.",
                } satisfies LocalizedText,
              ]
            : []),
          ...left.notes,
          ...right.notes,
        ],
      };
      const alignedPoints: ComparisonPoint[] = leftPoints.map((point, index) => ({
        date: point.x,
        values: [point.y, rightPoints[index]?.y ?? null],
      }));
      const rows = alignedPoints.slice(-MAX_TABLE_ROWS).map((point) => ({
        date: {
          en: formatObservationDate(point.date, left.dataset.frequency, "en"),
          ms: formatObservationDate(point.date, left.dataset.frequency, "ms"),
        },
        left:
          point.values[0] === null
            ? ""
            : {
                en: formatValue(point.values[0], unit, "en", undefined, precision),
                ms: formatValue(point.values[0], unit, "ms", undefined, precision),
              },
        right:
          point.values[1] === null
            ? ""
            : {
                en: formatValue(point.values[1], unit, "en", undefined, precision),
                ms: formatValue(point.values[1], unit, "ms", undefined, precision),
              },
      }));
      const table: TableSpec = {
        id: `compare-${left.series.id}-${right.series.id}-table`,
        caption: {
          en: `${left.series.label.en} vs ${right.series.label.en} (${indexed ? "index" : unit.label.en}) — ${alignedPoints.length} common observation(s).`,
          ms: `${left.series.label.ms} vs ${right.series.label.ms} (${indexed ? "indeks" : unit.label.ms}) — ${alignedPoints.length} pemerhatian sepunya.`,
        },
        columns: [
          { key: "date", label: { en: left.dataset.frequency === "annual" ? "Year" : "Date", ms: left.dataset.frequency === "annual" ? "Tahun" : "Tarikh" } },
          { key: "left", label: left.series.label, numeric: true },
          { key: "right", label: right.series.label, numeric: true },
        ],
        rows,
        total_rows: alignedPoints.length,
        shown_rows: rows.length,
        export_plan: { ...plan, limit: MAX_EXPORT_ROWS },
      };
      return {
        comparison: {
          mode: indexed ? "indexed" : "levels",
          series: [left.ref, right.ref],
          points: alignedPoints,
          unit: unit.id,
          commonStart,
          commonEnd,
          note: indexed
            ? {
                en: "Indexed to 100 at the first common observation.",
                ms: "Diindekskan kepada 100 pada pemerhatian sepunya pertama.",
              }
            : undefined,
        },
        chart,
        table,
      };
    }
  }

  const forceIndex = !sameUnit;
  const indexed = forceIndex;
  let leftPoints = left.observations.map((observation) => ({ x: observation.date, y: observation.value }));
  let rightPoints = right.observations.map((observation) => ({ x: observation.date, y: observation.value }));
  if (indexed) {
    const leftIndexed = indexSeries(left, left.observations[0]?.date ?? "");
    const rightIndexed = indexSeries(right, right.observations[0]?.date ?? "");
    if (!leftIndexed.ok || !rightIndexed.ok) {
      throw new QueryError("incompatible_units", {
        en: "The series use different units and cannot be compared as levels. Choose comparable series.",
        ms: "Siri ini menggunakan unit berbeza dan tidak boleh dibandingkan sebagai tahap. Pilih siri yang setanding.",
      });
    }
    leftPoints = leftIndexed.points;
    rightPoints = rightIndexed.points;
    warnings.push({
      en: "Each series is indexed to 100 at its own first observation in the selected period because the units differ.",
      ms: "Setiap siri diindekskan kepada 100 pada pemerhatian pertamanya dalam tempoh dipilih kerana unitnya berbeza.",
    });
  }
  const unit = indexed ? UNITS.index : left.unit;
  const precision = indexed ? 1 : Math.max(left.unit.precision, right.unit.precision);
  const chartType = chartTypeFor([left.series, right.series]);
  const chart: ChartSpec = {
    id: `compare-${left.series.id}-${right.series.id}`,
    type: chartType,
    title: {
      en: `${left.series.label.en} vs ${right.series.label.en}`,
      ms: `${left.series.label.ms} vs ${right.series.label.ms}`,
    },
    x_label: { en: "Date", ms: "Tarikh" },
    y_label: indexed ? UNITS.index.label : left.unit.label,
    unit: unit.id,
    unit_label: indexed ? UNITS.index.label : left.unit.label,
    frequency: left.dataset.frequency,
    precision,
    series: [
      { id: left.series.id, label: left.series.label, points: downsample(leftPoints, MAX_CHART_POINTS), chart: chartType },
      { id: right.series.id, label: right.series.label, points: downsample(rightPoints, MAX_CHART_POINTS), chart: chartType },
    ],
    notes: [
      {
        en: "The series are not aligned point-for-point. Each line uses its own observation dates.",
        ms: "Siri ini tidak diselaraskan titik demi titik. Setiap garis menggunakan tarikh pemerhatiannya sendiri.",
      },
      ...left.notes,
      ...right.notes,
    ],
  };
  const rows: TableRow[] = [];
  for (const result of [left, right]) {
    for (const observation of result.observations.slice(-12).reverse()) {
      rows.push({
        date: {
          en: formatObservationDate(observation.date, result.dataset.frequency, "en"),
          ms: formatObservationDate(observation.date, result.dataset.frequency, "ms"),
        },
        series: result.series.label,
        value: {
          en: formatValue(observation.value, result.unit, "en", result.series),
          ms: formatValue(observation.value, result.unit, "ms", result.series),
        },
      });
    }
  }
  const table: TableSpec = {
    id: `compare-${left.series.id}-${right.series.id}-table`,
    caption: {
      en: `${left.series.label.en} and ${right.series.label.en}, latest 12 observations per series.`,
      ms: `${left.series.label.ms} dan ${right.series.label.ms}, 12 pemerhatian terkini setiap siri.`,
    },
    columns: [
      { key: "date", label: { en: "Date", ms: "Tarikh" } },
      { key: "series", label: { en: "Series", ms: "Siri" } },
      { key: "value", label: { en: "Value", ms: "Nilai" }, numeric: true },
    ],
    rows,
    total_rows: left.observations.length + right.observations.length,
    shown_rows: rows.length,
    export_plan: { ...plan, limit: MAX_EXPORT_ROWS },
  };
  return {
    comparison: {
      mode: indexed ? "indexed" : "levels",
      series: [left.ref, right.ref],
      points: [],
      unit: unit.id,
      note: indexed
        ? {
            en: "Each series is indexed to 100 at its own first observation.",
            ms: "Setiap siri diindekskan kepada 100 pada pemerhatian pertamanya sendiri.",
          }
        : undefined,
    },
    chart,
    table,
  };
}

export function executePlan(plan: QueryPlan): QueryExecution {
  if (!plan.series || plan.series.length === 0) {
    throw new QueryError("no_series", {
      en: "No series were resolved for this question.",
      ms: "Tiada siri diselesaikan untuk soalan ini.",
    });
  }
  if (plan.operation === "compare" && plan.series.length < 2) {
    throw new QueryError("comparison_needs_two", {
      en: "A comparison needs two series.",
      ms: "Perbandingan memerlukan dua siri.",
    });
  }
  const normalizedPlan: QueryPlan = {
    ...plan,
    limit: Math.min(Math.max(plan.limit ?? MAX_EXPORT_ROWS, 1), MAX_EXPORT_ROWS),
  };
  const refs = resolveRefs(normalizedPlan);
  const warnings: LocalizedText[] = [];
  const results: SeriesResult[] = refs.map(({ ref, dataset, series }) => {
    const { observations, missing } = getSeriesObservations(dataset.id, series);
    const filtered = filterRange(observations, normalizedPlan.start_date, normalizedPlan.end_date);
    if (filtered.length === 0) {
      throw new QueryError("no_observations", {
        en: `No observations for ${series.label.en} in the selected period.`,
        ms: `Tiada pemerhatian untuk ${series.label.ms} dalam tempoh dipilih.`,
      });
    }
    return makeSeriesResult(
      ref,
      dataset,
      series,
      filtered,
      observations[observations.length - 1],
      missing,
    );
  });

  let comparison: ComparisonResult | undefined;
  let chart: ChartSpec;
  let table: TableSpec;
  if (normalizedPlan.operation === "compare") {
    const built = buildComparison(normalizedPlan, results, warnings);
    comparison = built.comparison;
    chart = built.chart;
    table = built.table;
  } else {
    chart = buildSingleChart(results[0], warnings);
    table = buildSingleTable(results[0], normalizedPlan);
  }

  if (normalizedPlan.operation === "trend" || normalizedPlan.operation === "stats") {
    for (const result of results) {
      if (result.observations.length === 1) {
        warnings.push({
          en: `Only one observation is available for ${result.series.label.en} in this period; a trend cannot be described.`,
          ms: `Hanya satu pemerhatian tersedia untuk ${result.series.label.ms} dalam tempoh ini; trend tidak dapat dihuraikan.`,
        });
      }
    }
  }

  return {
    plan: normalizedPlan,
    results,
    comparison,
    chart,
    table,
    warnings,
    snapshot_id: getSnapshotInfo().snapshot_id,
  };
}

export function getLastChange(result: SeriesResult): {
  current: Observation;
  previous: Observation;
  change: number;
} | null {
  const observations = result.observations;
  for (let index = observations.length - 1; index > 0; index -= 1) {
    if (observations[index].value !== observations[index - 1].value) {
      return {
        current: observations[index],
        previous: observations[index - 1],
        change: observations[index].value - observations[index - 1].value,
      };
    }
  }
  return null;
}

export function getUnitForSeries(series: SeriesDef): UnitDef {
  return UNITS[series.unit];
}
