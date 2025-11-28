/// <reference types="node" />

// ============================================================================
// Common Types
// ============================================================================

interface Sample {
  value: number;
  timestamp?: number;
  /**
   * Optional start timestamp for cumulative metrics (counters, histograms).
   * Represents when the counter started counting. (Remote Write 2.0)
   * Use 0 to indicate not set.
   */
  start_timestamp?: number;
}

interface Exemplar {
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

interface Metadata {
  /** Type of the metric (Remote Write 2.0) */
  type?: MetricType;
  /** Help text for the metric (Remote Write 2.0) */
  help?: string;
  /** Unit for the metric (Remote Write 2.0) */
  unit?: string;
}

export enum ResetHint {
  RESET_HINT_UNSPECIFIED = 0,
  RESET_HINT_YES = 1,
  RESET_HINT_NO = 2,
  RESET_HINT_GAUGE = 3,
}

interface BucketSpan {
  /** Gap to previous span, or starting point for 1st span */
  offset: number;
  /** Length of consecutive buckets */
  length: number;
}

interface Histogram {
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

interface HistogramOptions {
  count_int?: number;
  count_float?: number;
  sum: number;
  schema?: number;
  zero_threshold?: number;
  zero_count_int?: number;
  zero_count_float?: number;
  negative_spans?: BucketSpan[];
  negative_deltas?: number[];
  negative_counts?: number[];
  positive_spans?: BucketSpan[];
  positive_deltas?: number[];
  positive_counts?: number[];
  reset_hint?: ResetHint;
  timestamp?: number;
  custom_values?: number[];
  start_timestamp?: number;
}

// ============================================================================
// Timeseries Types
// ============================================================================

interface Timeseries {
  /** Labels for the timeseries */
  labels: {
    /** Key for sample, should end with _total, etc, see https://prometheus.io/docs/practices/naming/ */
    __name__: string;
    /** Optional properties, i.e. instance, job, service */
    [key: string]: string;
  };
  /** List of samples (mutually exclusive with histograms for v2) */
  samples?: Sample[];
  /** List of native histogram samples (Remote Write 2.0, mutually exclusive with samples) */
  histograms?: Histogram[];
  /** Optional exemplars attached to samples (Remote Write 2.0) */
  exemplars?: Exemplar[];
  /** Optional metadata for the series (Remote Write 2.0) */
  metadata?: Metadata;
}

// ============================================================================
// Options and Results
// ============================================================================

type MinimalFetch = (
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

interface Options {
  url?: string;
  auth?: {
    username?: string;
    password?: string;
  };
  verbose?: boolean;
  timing?: boolean;
  proto?: string;
  /** Additional labels to apply to each timeseries */
  labels?: { [key: string]: string };
  timeout?: number;
  console?: Console;
  fetch?: MinimalFetch;
  /** Additional HTTP headers */
  headers?: { [key: string]: string };
  /**
   * Protocol version to use.
   * - 1 or "1.0": Remote Write 1.x (default for simple samples)
   * - 2 or "2.0": Remote Write 2.0 (required for histograms, exemplars, metadata)
   * - Auto-detected based on data features if not specified
   */
  version?: 1 | 2 | "1.0" | "2.0";
}

interface Result {
  /** HTTP status code */
  status: number;
  statusText: string;
  errorMessage?: string;
  /** Number of samples successfully written (Remote Write 2.0 response header) */
  samplesWritten?: number;
  /** Number of histograms successfully written (Remote Write 2.0 response header) */
  histogramsWritten?: number;
  /** Number of exemplars successfully written (Remote Write 2.0 response header) */
  exemplarsWritten?: number;
}

// ============================================================================
// Main API Functions
// ============================================================================

/** Push timeseries entries to Prometheus. Automatically uses v2 protocol if advanced features are detected. */
export function pushTimeseries(
  timeseries: Timeseries | Timeseries[],
  options?: Options
): Promise<Result>;

/** Push simpler key:value metrics to Prometheus, additional labels can be provided via options */
export function pushMetrics(
  metrics: Record<string, number>,
  options?: Options
): Promise<Result>;

/** Deserialize a protobuf buffer to a timeseries object */
export function deserialize(
  buffer: ArrayBufferLike,
  options?: Options
): Promise<Timeseries>;

/** Serialize a timeseries object to a protobuf buffer */
export function serialize(
  timeseries: Timeseries,
  options?: Options
): Promise<ArrayBufferLike>;

/** Load protocol definition */
export function loadProto(options?: Options): Promise<any>;

// ============================================================================
// Utility Functions (Advanced v2 Features)
// ============================================================================

/** Build symbol table from timeseries (internal utility for v2) */
export function buildSymbolTable(timeseries: Timeseries[]): {
  symbols: string[];
  symbolMap: Map<string, number>;
};

/** Convert labels to refs array (internal utility for v2) */
export function labelsToRefs(
  labels: Record<string, string>,
  symbolMap: Map<string, number>
): number[];

/** Create a histogram sample for use with v2 protocol */
export function createHistogram(options: HistogramOptions): Histogram;

/** Create an exemplar for use with samples or histograms */
export function createExemplar(
  value: number,
  labels?: Record<string, string>,
  timestamp?: number
): Exemplar;
