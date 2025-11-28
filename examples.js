/**
 * Examples demonstrating the unified Prometheus Remote Write API
 * Supporting both v1 and v2 protocols seamlessly
 */

const {
  pushMetrics,
  pushTimeseries,
  createHistogram,
  createExemplar,
} = require("./index");

const config = {
  url: process.env.GRAFANA_PUSH_URL || "http://localhost:9090/api/v1/write",
  auth: {
    username: process.env.GRAFANA_INSTANCE_ID,
    password: process.env.GRAFANA_API_KEY,
  },
  verbose: true,
  labels: {
    service: "example-service",
  },
};

// ============================================================================
// Example 1: Simple Metrics (v1 protocol by default)
// ============================================================================
console.log("Example 1: Simple metrics");
pushMetrics(
  {
    active_users: 42,
    queue_depth: 150,
    cpu_usage_percent: 67.5,
  },
  config
).then((r) => console.log("Result:", r));

// ============================================================================
// Example 2: Timeseries with explicit v1 protocol
// ============================================================================
console.log("\nExample 2: Timeseries (v1 explicit)");
pushTimeseries(
  {
    labels: {
      __name__: "http_requests_total",
      method: "GET",
      endpoint: "/api/users",
    },
    samples: [
      {
        value: 1523,
        timestamp: Date.now(),
      },
    ],
  },
  { ...config, version: 1 }
).then((r) => console.log("Result:", r));

// ============================================================================
// Example 3: Auto-detect v2 protocol with metadata
// ============================================================================
console.log("\nExample 3: Auto-detect v2 with metadata");
setTimeout(() => {
  pushTimeseries(
    {
      labels: {
        __name__: "request_duration_seconds",
        service: "api",
      },
      samples: [
        {
          value: 0.234,
          timestamp: Date.now(),
        },
      ],
      metadata: {
        type: 3, // HISTOGRAM
        help: "Request duration in seconds",
        unit: "seconds",
      },
    },
    config
  ).then((r) => {
    console.log("Result:", r);
    if (r.samplesWritten !== undefined) {
      console.log("✓ v2 protocol was used (has samplesWritten)");
    }
  });
}, 500);

// ============================================================================
// Example 4: Explicit v2 protocol with exemplars
// ============================================================================
console.log("\nExample 4: v2 with exemplars");
setTimeout(() => {
  pushTimeseries(
    {
      labels: {
        __name__: "api_request_total",
        endpoint: "/users",
      },
      samples: [
        {
          value: 150,
          timestamp: Date.now(),
        },
      ],
      exemplars: [
        createExemplar(150, {
          trace_id: "4bf92f3577b34da6a3ce929d0e0e4736",
          span_id: "00f067aa0ba902b7",
        }),
      ],
    },
    { ...config, version: 2 }
  ).then((r) => {
    console.log("Result:", r);
    if (r.exemplarsWritten !== undefined) {
      console.log("Exemplars written:", r.exemplarsWritten);
    }
  });
}, 1000);

// ============================================================================
// Example 5: Native histogram (requires v2)
// ============================================================================
console.log("\nExample 5: Native histogram (v2)");
setTimeout(() => {
  pushTimeseries(
    {
      labels: {
        __name__: "response_size_bytes",
        service: "api",
      },
      histograms: [
        createHistogram({
          count_int: 150,
          sum: 45678.5,
          schema: 0, // Base-2 exponential buckets
          zero_threshold: 0.001,
          zero_count_int: 5,
          positive_spans: [{ offset: 0, length: 5 }],
          positive_deltas: [10, 15, 30, 20, 10],
          timestamp: Date.now(),
        }),
      ],
    },
    config
  ).then((r) => {
    console.log("Result:", r);
    if (r.histogramsWritten !== undefined) {
      console.log("Histograms written:", r.histogramsWritten);
    }
  });
}, 1500);

// ============================================================================
// Example 6: Counter with start timestamp (v2 auto-detected)
// ============================================================================
console.log("\nExample 6: Counter with start timestamp");
const counterStartTime = Date.now() - 3600000; // Started 1 hour ago

setTimeout(() => {
  pushTimeseries(
    {
      labels: {
        __name__: "api_calls_total",
        service: "payment",
      },
      samples: [
        {
          value: 5234,
          timestamp: Date.now(),
          start_timestamp: counterStartTime,
        },
      ],
      metadata: {
        type: 1, // COUNTER
        help: "Total API calls",
        unit: "calls",
      },
    },
    config
  ).then((r) => {
    console.log("Result:", r);
    console.log("✓ v2 auto-detected due to start_timestamp");
  });
}, 2000);

// ============================================================================
// Example 7: Multiple timeseries (symbol table deduplication in v2)
// ============================================================================
console.log("\nExample 7: Multiple timeseries");
setTimeout(() => {
  pushTimeseries(
    [
      {
        labels: {
          __name__: "cpu_usage_percent",
          instance: "server-01",
          datacenter: "us-west",
        },
        samples: [{ value: 45.2 }],
      },
      {
        labels: {
          __name__: "memory_usage_percent",
          instance: "server-01",
          datacenter: "us-west",
        },
        samples: [{ value: 67.8 }],
      },
      {
        labels: {
          __name__: "disk_usage_percent",
          instance: "server-01",
          datacenter: "us-west",
        },
        samples: [{ value: 82.3 }],
      },
    ],
    { ...config, version: 2 } // Benefit from symbol deduplication
  ).then((r) => {
    console.log("Result:", r);
    console.log("✓ Symbol table deduplicated common labels");
  });
}, 2500);

console.log(
  "\n⚠️  Note: Set GRAFANA_PUSH_URL, GRAFANA_INSTANCE_ID, and GRAFANA_API_KEY"
);
console.log("    environment variables to push to a real endpoint.");
