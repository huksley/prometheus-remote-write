/// <reference types="node" />

// Remote Write v2.0 Types

export interface SampleV2 {
  value: number;
  timestamp?: number;
  /** 
   * Optional start timestamp for cumulative metrics (counters, histograms).
   * Represents when the counter started counting.
   * Use 0 to indicate not set.
   */
  start_timestamp?: number;
}

export interface ExemplarV2 {
  /** Labels for the exemplar (e.g., trace_id) */
  labels?: Record<string, string>;
  /** Exact example value */
  value: number;
  /** Timestamp in milliseconds */
  timestamp: number;
}

export enum MetricType {
  METRIC_TYPE_UNSPECIFIED = 0,
  METRIC_TYPE_COUNTER = 1,
  METRIC_TYPE_GAUGE = 2,
  METRIC_TYPE_HISTOGRAM = 3,
  METRIC_TYPE_GAUGEHISTOGRAM = 4,
  METRIC_TYPE_SUMMARY = 5,
  METRIC_TYPE_INFO = 6,
  METRIC_TYPE_STATESET = 7,
}

export interface MetadataV2 {
  /** Type of the metric */
  type?: MetricType;
  /** Help text for the metric */
  help?: string;
  /** Unit for the metric */
  unit?: string;
}

export enum ResetHint {
  RESET_HINT_UNSPECIFIED = 0,
  RESET_HINT_YES = 1,
  RESET_HINT_NO = 2,
  RESET_HINT_GAUGE = 3,
}

export interface BucketSpan {
  /** Gap to previous span, or starting point for 1st span */
  offset: number;
  /** Length of consecutive buckets */
  length: number;
}

export interface HistogramV2 {
  /** Count of observations (use either count_int or count_float) */
  count_int?: number;
  count_float?: number;
  /** Sum of observations */
  sum: number;
  /** 
   * Schema defines bucket layout:
   * -53 = custom buckets
   * -4 to 8 = exponential buckets
   */
  schema: number;
  /** Breadth of the zero bucket */
  zero_threshold?: number;
  /** Zero bucket count (use either zero_count_int or zero_count_float) */
  zero_count_int?: number;
  zero_count_float?: number;
  
  // Negative buckets
  negative_spans?: BucketSpan[];
  negative_deltas?: number[];
  negative_counts?: number[];
  
  // Positive buckets
  positive_spans?: BucketSpan[];
  positive_deltas?: number[];
  positive_counts?: number[];
  
  reset_hint?: ResetHint;
  /** Timestamp in milliseconds */
  timestamp: number;
  /** Custom bucket boundaries for schema -53 */
  custom_values?: number[];
  /** Optional start timestamp */
  start_timestamp?: number;
}

export interface TimeseriesV2 {
  /** Labels for the timeseries */
  labels: Record<string, string>;
  /** List of samples (mutually exclusive with histograms) */
  samples?: SampleV2[];
  /** List of native histogram samples (mutually exclusive with samples) */
  histograms?: HistogramV2[];
  /** Optional exemplars attached to samples */
  exemplars?: ExemplarV2[];
  /** Optional metadata for the series */
  metadata?: MetadataV2;
}

export interface OptionsV2 {
  url?: string;
  auth?: {
    username?: string;
    password?: string;
  };
  verbose?: boolean;
  timing?: boolean;
  proto?: string;
  /** Additional labels to apply to each timeseries */
  labels?: Record<string, string>;
  timeout?: number;
  console?: Console;
  fetch?: MinimalFetchV2;
  /** Additional HTTP headers */
  headers?: Record<string, string>;
}

export interface ResultV2 {
  status: number;
  statusText: string;
  errorMessage?: string;
  /** Number of samples successfully written (from response header) */
  samplesWritten?: number;
  /** Number of histograms successfully written (from response header) */
  histogramsWritten?: number;
  /** Number of exemplars successfully written (from response header) */
  exemplarsWritten?: number;
}

type MinimalFetchV2 = (
  url: string,
  init?: {
    method: string;
    headers: { [key: string]: string };
    timeout?: number;
    body: ArrayBufferLike | Buffer;
  }
) => Promise<{ 
  status: number; 
  statusText: string; 
  text: () => Promise<string>;
  headers?: {
    get?: (name: string) => string | null;
  };
}>;

// Legacy type alias for compatibility
type MinimalFetch = MinimalFetchV2;

/** Push timeseries entries to Prometheus using Remote Write 2.0 */
export function pushTimeseriesV2(
  timeseries: TimeseriesV2 | TimeseriesV2[],
  options?: OptionsV2
): Promise<ResultV2>;

/** Push simpler key:value metrics to Prometheus using Remote Write 2.0 */
export function pushMetricsV2(
  metrics: Record<string, number>,
  options?: OptionsV2
): Promise<ResultV2>;

/** Deserialize a protobuf buffer to a Request object (v2) */
export function deserializeV2(
  buffer: ArrayBufferLike,
  options?: OptionsV2
): Promise<any>;

/** Serialize a Request object to a protobuf buffer (v2) */
export function serializeV2(
  payload: any,
  options?: OptionsV2
): Promise<ArrayBufferLike>;

/** Load v2 protocol definition */
export function loadProtoV2(options?: OptionsV2): Promise<any>;

/** Build symbol table from timeseries (internal utility) */
export function buildSymbolTable(timeseries: TimeseriesV2[]): {
  symbols: string[];
  symbolMap: Map<string, number>;
};

/** Convert labels to refs array (internal utility) */
export function labelsToRefs(
  labels: Record<string, string>,
  symbolMap: Map<string, number>
): number[];
