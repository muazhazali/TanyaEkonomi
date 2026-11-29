export type Lang = "en" | "ms";

export type LocalizedText = {
  en: string;
  ms: string;
};

export type Frequency = "event" | "monthly" | "annual" | "quarterly" | "daily" | "snapshot";

export type DatasetStatus =
  | "validated"
  | "discovered"
  | "stale"
  | "quarantined"
  | "retired";

export type UnitId =
  | "percent"
  | "percentage_point"
  | "rm"
  | "myr_per_fx"
  | "myr_per_ounce"
  | "transactions"
  | "index";

export type UnitDef = {
  id: UnitId;
  label: LocalizedText;
  precision: number;
  format: "rate" | "percentage_point" | "currency" | "fx" | "number" | "index";
  suffix?: LocalizedText;
};

export type MeasureKind = "rate" | "flow" | "stock" | "price" | "count" | "index";

export type Aggregation = "none" | "sum" | "average" | "last";

export type ChartKind = "line" | "step" | "bar";

export type DimensionValue = {
  value: string;
  label: LocalizedText;
};

export type DimensionDef = {
  name: string;
  label: LocalizedText;
  values: DimensionValue[];
};

export type MeasureDef = {
  name: string;
  label: LocalizedText;
  unit: UnitId;
};

export type SeriesDef = {
  id: string;
  datasetId: string;
  label: LocalizedText;
  description: LocalizedText;
  filters: Record<string, string>;
  measure: string;
  unit: UnitId;
  unitLabel?: LocalizedText;
  kind: MeasureKind;
  aggregation: Aggregation;
  chart: ChartKind;
  aliases: string[];
  keywords: string[];
  precision?: number;
  default?: boolean;
  displayMultiplier?: number;
  transform?: "step_carry_forward" | "index_to_100" | "absolute_outflow" | "none";
  notes?: LocalizedText[];
};

export type DatasetDef = {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  topic: LocalizedText;
  subtopic: LocalizedText;
  frequency: Frequency;
  status: DatasetStatus;
  queryable: boolean;
  coverage?: LocalizedText;
  sourceUrl: string;
  catalogueUrl: string;
  csvUrl: string;
  parquetUrl: string;
  termsUrl: string;
  methodology: LocalizedText;
  variables: DimensionDef[];
  measures: MeasureDef[];
  series: SeriesDef[];
  aliases: string[];
  keywords: string[];
  defaultSeriesId?: string;
  notes: LocalizedText[];
};

export type GlossaryEntry = {
  id: string;
  term: LocalizedText;
  definition: LocalizedText;
  aliases: string[];
  datasetId?: string;
  seriesId?: string;
  related?: string[];
};

export type SeriesRef = {
  dataset_id: string;
  series_id: string;
};

export type Operation =
  | "latest"
  | "value_at"
  | "trend"
  | "stats"
  | "compare"
  | "last_change"
  | "explain"
  | "discover";

export type QueryPlan = {
  operation: Operation;
  series: SeriesRef[];
  start_date?: string | null;
  end_date?: string | null;
  limit?: number;
  normalize?: boolean;
};

export type Observation = {
  date: string;
  value: number;
  raw: Record<string, string | number | null>;
};

export type SeriesStatistics = {
  count: number;
  first?: Observation;
  last?: Observation;
  min?: Observation;
  max?: Observation;
  mean?: number;
  change?: number;
  change_pct?: number;
  change_pp?: number;
};

export type SeriesResult = {
  ref: SeriesRef;
  dataset: DatasetDef;
  series: SeriesDef;
  unit: UnitDef;
  observations: Observation[];
  statistics: SeriesStatistics;
  fullLatest?: Observation;
  missing: number;
  notes: LocalizedText[];
};

export type ComparisonPoint = {
  date: string;
  values: Array<number | null>;
};

export type ComparisonResult = {
  mode: "levels" | "indexed";
  series: SeriesRef[];
  points: ComparisonPoint[];
  unit: UnitId;
  commonStart?: string;
  commonEnd?: string;
  note?: LocalizedText;
};

export type ChartPoint = {
  x: string;
  y: number;
};

export type ChartSeriesSpec = {
  id: string;
  label: LocalizedText;
  points: ChartPoint[];
  chart: ChartKind;
};

export type ChartSpec = {
  id: string;
  type: "line" | "step" | "bar";
  title: LocalizedText;
  x_label: LocalizedText;
  y_label: LocalizedText;
  unit: UnitId;
  unit_label: LocalizedText;
  frequency: Frequency;
  precision: number;
  series: ChartSeriesSpec[];
  notes: LocalizedText[];
};

export type TableColumn = {
  key: string;
  label: LocalizedText;
  numeric?: boolean;
};

export type TableRow = Record<string, LocalizedText | string | number | null>;

export type TableSpec = {
  id: string;
  caption: LocalizedText;
  columns: TableColumn[];
  rows: TableRow[];
  total_rows: number;
  shown_rows: number;
  export_plan: QueryPlan;
};

export type SourceRef = {
  dataset_id: string;
  title: LocalizedText;
  source: string;
  url: string;
  terms_url: string;
  data_as_of?: string | null;
  last_updated?: string | null;
  snapshot_id: string;
  citation: LocalizedText;
  transformation?: LocalizedText;
};

export type StatItem = {
  label: LocalizedText;
  value: LocalizedText;
  note?: LocalizedText;
};

export type ChoiceOption = {
  label: LocalizedText;
  question: LocalizedText;
};

export type AnswerBlock =
  | { type: "headline"; text: LocalizedText }
  | { type: "paragraph"; text: LocalizedText }
  | { type: "stats"; items: StatItem[] }
  | { type: "chart"; spec: ChartSpec }
  | { type: "table"; spec: TableSpec }
  | { type: "choices"; options: ChoiceOption[] }
  | {
      type: "links";
      items: Array<{
        label: LocalizedText;
        href: string;
        description?: LocalizedText;
      }>;
    }
  | { type: "note"; text: LocalizedText; tone?: "info" | "warning" };

export type ConversationContext = {
  series: SeriesRef[];
  start_date?: string | null;
  end_date?: string | null;
  operation?: Operation;
  detected_language?: Lang;
};

export type ChatRequest = {
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  language?: "auto" | Lang;
  context?: ConversationContext | null;
};

export type ChatStatus =
  | "ok"
  | "clarify"
  | "unsupported"
  | "error"
  | "rate_limited";

export type ChatResponse = {
  request_id: string;
  status: ChatStatus;
  intent: Operation | "glossary" | "discover" | "clarify" | "unsupported";
  detected_language: Lang;
  answer_blocks: AnswerBlock[];
  sources: SourceRef[];
  warnings: LocalizedText[];
  query_plan?: QueryPlan | null;
  context?: ConversationContext | null;
  snapshot_id: string;
  timing_ms: number;
};

export type DatasetSummary = {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  topic: LocalizedText;
  subtopic: LocalizedText;
  frequency: Frequency;
  status: DatasetStatus;
  queryable: boolean;
  coverage: { start?: string | null; end?: string | null; label: LocalizedText };
  series: Array<{
    id: string;
    label: LocalizedText;
    unit: LocalizedText;
    aliases: string[];
  }>;
  source_url: string;
  catalogue_url: string;
};

export type ManifestDataset = {
  id: string;
  file: string;
  source_url: string;
  csv_url: string;
  parquet_url: string;
  catalogue_url: string;
  terms_url: string;
  fetched_at: string;
  last_modified: string | null;
  bytes: number;
  rows: number;
  columns: string[];
  sha256: string;
  metadata: {
    title: string;
    description: string | null;
    frequency: string | null;
    first_obs: string | null;
    last_obs: string | null;
    data_as_of: string | null;
    last_updated: string | null;
    next_update: string | null;
  };
};

export type Manifest = {
  schema_version: number;
  snapshot_id: string;
  generated_at: string;
  source: string;
  source_url: string;
  terms_url: string;
  attribution: string;
  terms_statement: string;
  datasets: Record<string, ManifestDataset>;
};

export type SnapshotInfo = {
  snapshot_id: string;
  generated_at: string;
  dataset_count: number;
  data_as_of: string | null;
  latest_observation: string | null;
  manifest: Manifest;
};

export type QueryRequest = {
  plan: QueryPlan;
};

export type ExportRequest = {
  plan: QueryPlan;
};

export type ExportFormat = "csv";
