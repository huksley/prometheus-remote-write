const SnappyJS = require("snappyjs");
const protobuf = require("protobufjs");
const btoa = (s) => Buffer.from(s, "binary").toString("base64");
const prom = require("./prom");
const prom_v2 = require("./prom_v2");

const __holder = {
  type: null,
};

const __holder_v2 = {
  type: null,
};

const kv = (o) =>
  typeof o === "object"
    ? Object.entries(o).map((e) => ({
        name: e[0],
        value: e[1],
      }))
    : undefined;

/** Loads protocol definition, cache it */
async function loadProto(options) {
  if (__holder.root) {
    return __holder.type;
  }

  if (options?.proto) {
    const root = await protobuf.load(options?.proto);
    if (options?.verbose) {
      console.info("Loaded protocol definitions", options?.proto, root);
    }
    const WriteRequest = root.lookupType("prometheus.WriteRequest");
    __holder.type = WriteRequest;
    return WriteRequest;
  }

  return prom.prometheus.WriteRequest;
}

/** Loads protocol definition for v2, cache it */
async function loadProto_V2(options) {
  if (__holder_v2.root) {
    return __holder_v2.type;
  }

  if (options?.proto) {
    const root = await protobuf.load(options?.proto);
    if (options?.verbose) {
      console.info("Loaded v2 protocol definitions", options?.proto, root);
    }
    const Request = root.lookupType("io.prometheus.write.v2.Request");
    __holder_v2.type = Request;
    return Request;
  }

  return prom_v2.io.prometheus.write.v2.Request;
}

/**
 * Builds a symbol table from timeseries data and returns the symbols array
 * and a map for quick lookup (used internally for v2)
 */
function buildSymbolTable(timeseries) {
  const symbols = [""]; // Must start with empty string per spec
  const symbolMap = new Map();
  symbolMap.set("", 0);

  let symbolIndex = 1;

  // Collect all unique strings from labels, metadata help/unit
  timeseries.forEach((ts) => {
    // Process labels
    if (ts.labels) {
      const labelEntries = Array.isArray(ts.labels)
        ? ts.labels
        : Object.entries(ts.labels);

      labelEntries.forEach(([name, value]) => {
        if (!symbolMap.has(name)) {
          symbolMap.set(name, symbolIndex++);
          symbols.push(name);
        }
        if (!symbolMap.has(value)) {
          symbolMap.set(value, symbolIndex++);
          symbols.push(value);
        }
      });
    }

    // Process exemplar labels
    if (ts.exemplars) {
      ts.exemplars.forEach((ex) => {
        if (ex.labels) {
          const exemplarLabels = Array.isArray(ex.labels)
            ? ex.labels
            : Object.entries(ex.labels);

          exemplarLabels.forEach(([name, value]) => {
            if (!symbolMap.has(name)) {
              symbolMap.set(name, symbolIndex++);
              symbols.push(name);
            }
            if (!symbolMap.has(value)) {
              symbolMap.set(value, symbolIndex++);
              symbols.push(value);
            }
          });
        }
      });
    }

    // Process metadata
    if (ts.metadata) {
      if (ts.metadata.help && !symbolMap.has(ts.metadata.help)) {
        symbolMap.set(ts.metadata.help, symbolIndex++);
        symbols.push(ts.metadata.help);
      }
      if (ts.metadata.unit && !symbolMap.has(ts.metadata.unit)) {
        symbolMap.set(ts.metadata.unit, symbolIndex++);
        symbols.push(ts.metadata.unit);
      }
    }
  });

  return { symbols, symbolMap };
}

/**
 * Converts labels object/array to refs array (used internally for v2)
 */
function labelsToRefs(labels, symbolMap) {
  const entries = Array.isArray(labels) ? labels : Object.entries(labels);
  const refs = [];

  // Sort lexicographically by label name as required by spec
  const sortedEntries = [...entries].sort((a, b) => {
    const nameA = Array.isArray(a) ? a[0] : a.name;
    const nameB = Array.isArray(b) ? b[0] : b.name;
    return nameA.localeCompare(nameB);
  });

  sortedEntries.forEach(([name, value]) => {
    refs.push(symbolMap.get(name));
    refs.push(symbolMap.get(value));
  });

  return refs;
}

/** Serializes JSON as protobuf buffer */
async function serialize(payload, options) {
  const type = await loadProto(options);
  const errMsg = type.verify(payload);
  if (errMsg) {
    throw new Error(errMsg);
  }
  const buffer = type.encode(payload).finish();
  return buffer;
}

/** Serializes JSON as protobuf buffer for v2 format */
async function serialize_V2(payload, options) {
  const type = await loadProto_V2(options);
  const errMsg = type.verify(payload);
  if (errMsg) {
    throw new Error(errMsg);
  }
  const buffer = type.encode(payload).finish();
  return buffer;
}

async function deserialize(buffer, options) {
  const type = await loadProto(options);
  return type.decode(buffer);
}

async function deserialize_V2(buffer, options) {
  const type = await loadProto_V2(options);
  return type.decode(buffer);
}

/**
 * Sends metrics over HTTP(s)
 *
 * @param {import("./types").Timeseries | import("./types").Timeseries[]} timeseries
 * @param {import("./types").Options} options
 * @return {Promise<import("./types").Result>}
 */
async function pushTimeseries(timeseries, options) {
  const orig = timeseries;
  // Brush up a little
  timeseries = !Array.isArray(timeseries) ? [timeseries] : timeseries;

  // Nothing to do
  if (timeseries.length === 0) {
    return {
      status: 200,
      statusText: "OK",
    };
  }

  // Determine protocol version from options or from data features
  const useV2 = options?.version === 2 || options?.version === "2.0" || 
    // Auto-detect v2 features
    timeseries.some(ts => 
      ts.histograms || ts.exemplars || ts.metadata || 
      (ts.samples && ts.samples.some(s => s.start_timestamp !== undefined))
    );

  if (useV2) {
    return pushTimeseries_V2(timeseries, options);
  }

  const start1 = Date.now();
  const writeRequest = {
    timeseries: timeseries.map((t) => ({
      labels: Array.isArray(t.labels)
        ? [t.labels, ...(kv(options?.labels) || [])]
        : kv({
            ...options?.labels,
            ...t.labels,
          }),
      samples: t.samples.map((s) => ({
        value: s.value,
        timestamp: s.timestamp ? s.timestamp : Date.now(),
      })),
    })),
  };
  const buffer = await serialize(writeRequest, options?.proto);

  const logger = options?.console || console;

  const start2 = Date.now();
  if (options?.timing) {
    logger.info("Serialized in", start2 - start1, "ms");
  }

  if (options?.url) {
    /** @type import("./types").MinimalFetch */
    let fetch = options.fetch || require("node-fetch").default;
    return fetch(options?.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-protobuf",
        ...(options?.auth?.username && options?.auth?.password
          ? {
              Authorization: "Basic " + btoa(options?.auth.username + ":" + options?.auth?.password),
            }
          : undefined),
        ...(options.headers || {}),
      },
      body: SnappyJS.compress(buffer),
      timeout: options.timeout,
    }).then(async (r) => {
      const text = await r.text();

      if (options?.verbose && r.status != 200 && r.status != 204) {
        logger.warn("Failed to send write request, error", r.status + " " + r.statusText + " " + text, writeRequest);
      } else if (options?.verbose && !options?.timing) {
        logger.info("Write request sent", r.status + " " + r.statusText + " " + text, writeRequest);
      } else if (options?.verbose && options?.timing) {
        logger.info(
          "Write request sent",
          r.status + " " + r.statusText + " in",
          Date.now() - start2,
          "ms",
          writeRequest
        );
      }

      return {
        status: r.status,
        statusText: r.statusText,
        errorMessage: r.status !== 200 ? text : undefined,
      };
    });
  } else {
    return {
      status: 400,
      statusText: "Bad request",
      errorMessage: "No endpoint configured",
    };
  }
}

/**
 * Sends metrics over HTTP(s)
 *
 * @param {Record<string,number>} metrics
 * @param {import("./types").Options=} options
 * @return {Promise<import("./types").Result>}
 */
async function pushMetrics(metrics, options) {
  return pushTimeseries(
    Object.entries(metrics).map((c) => ({
      labels: { __name__: c[0] },
      samples: [{ value: c[1] }],
    })),
    options
  );
}

/**
 * Create a histogram sample for use with v2 protocol
 * 
 * @param {import("./types").HistogramOptions} options
 * @return {import("./types").Histogram}
 */
function createHistogram(options) {
  const histogram = {
    count_int: options.count_int,
    count_float: options.count_float,
    sum: options.sum,
    schema: options.schema !== undefined ? options.schema : -53,
    zero_threshold: options.zero_threshold || 0,
    zero_count_int: options.zero_count_int || 0,
    zero_count_float: options.zero_count_float || 0,
    timestamp: options.timestamp || Date.now(),
  };

  if (options.negative_spans) histogram.negative_spans = options.negative_spans;
  if (options.negative_deltas) histogram.negative_deltas = options.negative_deltas;
  if (options.negative_counts) histogram.negative_counts = options.negative_counts;
  if (options.positive_spans) histogram.positive_spans = options.positive_spans;
  if (options.positive_deltas) histogram.positive_deltas = options.positive_deltas;
  if (options.positive_counts) histogram.positive_counts = options.positive_counts;
  if (options.reset_hint !== undefined) histogram.reset_hint = options.reset_hint;
  if (options.custom_values) histogram.custom_values = options.custom_values;
  if (options.start_timestamp) histogram.start_timestamp = options.start_timestamp;

  return histogram;
}

/**
 * Create an exemplar for use with v2 protocol
 * 
 * @param {number} value
 * @param {Record<string, string>=} labels
 * @param {number=} timestamp
 * @return {import("./types").Exemplar}
 */
function createExemplar(value, labels, timestamp) {
  return {
    value,
    labels: labels || {},
    timestamp: timestamp || Date.now(),
  };
}

/**
 * Internal implementation for Remote Write 2.0 protocol
 */
async function pushTimeseries_V2(timeseries, options) {
  const start1 = Date.now();

  // Apply additional labels from options
  if (options?.labels) {
    timeseries = timeseries.map((ts) => ({
      ...ts,
      labels: {
        ...(Array.isArray(ts.labels)
          ? Object.fromEntries(ts.labels)
          : ts.labels),
        ...options.labels,
      },
    }));
  }

  // Build symbol table
  const { symbols, symbolMap } = buildSymbolTable(timeseries);

  // Build the Request message
  const request = {
    symbols,
    timeseries: timeseries.map((ts) => {
      const tsMessage = {
        labelsRefs: labelsToRefs(ts.labels, symbolMap),
      };

      // Add samples
      if (ts.samples && ts.samples.length > 0) {
        tsMessage.samples = ts.samples.map((s) => ({
          value: s.value,
          timestamp: s.timestamp ? s.timestamp : Date.now(),
          startTimestamp: s.start_timestamp || 0,
        }));
      }

      // Add histograms
      if (ts.histograms && ts.histograms.length > 0) {
        tsMessage.histograms = ts.histograms;
      }

      // Add exemplars
      if (ts.exemplars && ts.exemplars.length > 0) {
        tsMessage.exemplars = ts.exemplars.map((ex) => ({
          labelsRefs: ex.labels ? labelsToRefs(ex.labels, symbolMap) : [],
          value: ex.value,
          timestamp: ex.timestamp,
        }));
      }

      // Add metadata
      if (ts.metadata) {
        tsMessage.metadata = {
          type: ts.metadata.type || 0,
          helpRef: ts.metadata.help
            ? symbolMap.get(ts.metadata.help)
            : 0,
          unitRef: ts.metadata.unit
            ? symbolMap.get(ts.metadata.unit)
            : 0,
        };
      }

      return tsMessage;
    }),
  };

  const buffer = await serialize_V2(request, options?.proto);

  const logger = options?.console || console;

  const start2 = Date.now();
  if (options?.timing) {
    logger.info("Serialized in", start2 - start1, "ms");
  }

  if (options?.url) {
    /** @type {import("./types").MinimalFetch} */
    let fetch = options.fetch || require("node-fetch").default;
    return fetch(options?.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-protobuf;proto=io.prometheus.write.v2.Request",
        "X-Prometheus-Remote-Write-Version": "2.0.0",
        "Content-Encoding": "snappy",
        ...(options?.auth?.username && options?.auth?.password
          ? {
              Authorization:
                "Basic " +
                btoa(
                  options?.auth.username + ":" + options?.auth?.password
                ),
            }
          : undefined),
        ...(options.headers || {}),
      },
      body: SnappyJS.compress(buffer),
      timeout: options.timeout,
    }).then(async (r) => {
      const text = await r.text();

      // Parse response headers for written counts
      const samplesWritten = r.headers?.get?.(
        "X-Prometheus-Remote-Write-Samples-Written"
      );
      const histogramsWritten = r.headers?.get?.(
        "X-Prometheus-Remote-Write-Histograms-Written"
      );
      const exemplarsWritten = r.headers?.get?.(
        "X-Prometheus-Remote-Write-Exemplars-Written"
      );

      if (options?.verbose && r.status != 200 && r.status != 204) {
        logger.warn(
          "Failed to send write request, error",
          r.status + " " + r.statusText + " " + text,
          request
        );
      } else if (options?.verbose && !options?.timing) {
        logger.info(
          "Write request sent",
          r.status + " " + r.statusText + " " + text,
          request
        );
      } else if (options?.verbose && options?.timing) {
        logger.info(
          "Write request sent",
          r.status + " " + r.statusText + " in",
          Date.now() - start2,
          "ms",
          request
        );
      }

      return {
        status: r.status,
        statusText: r.statusText,
        errorMessage: r.status !== 200 && r.status !== 204 ? text : undefined,
        samplesWritten: samplesWritten ? parseInt(samplesWritten) : undefined,
        histogramsWritten: histogramsWritten
          ? parseInt(histogramsWritten)
          : undefined,
        exemplarsWritten: exemplarsWritten
          ? parseInt(exemplarsWritten)
          : undefined,
      };
    });
  } else {
    return {
      status: 400,
      statusText: "Bad request",
      errorMessage: "No endpoint configured",
    };
  }
}

module.exports = {
  serialize,
  deserialize,
  loadProto,
  pushTimeseries,
  pushMetrics,
  // Utility functions for advanced usage (v2 features)
  buildSymbolTable,
  labelsToRefs,
  createHistogram,
  createExemplar,
};
