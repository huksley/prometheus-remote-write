/**
 * Example usage of Prometheus Remote Write 2.0
 * 
 * This demonstrates the new features in v2.0:
 * - Symbol table deduplication
 * - Metadata (type, help, unit)
 * - Exemplars (for trace correlation)
 * - Native histograms
 * - Start timestamps for counters
 */

const { pushTimeseriesV2, pushMetricsV2 } = require("./index");

// Configuration
const config = {
  url: process.env.PROMETHEUS_URL || "http://localhost:9090/api/v1/write",
  auth: {
    username: process.env.PROM_USERNAME,
    password: process.env.PROM_PASSWORD,
  },
  verbose: true,
  timing: true,
  labels: {
    environment: "production",
    service: "example-app",
  },
};

// Example 1: Simple metrics (easiest way to get started)
async function example1_SimpleMetrics() {
  console.log("\n=== Example 1: Simple Metrics ===");
  
  await pushMetricsV2(
    {
      active_users: 42,
      requests_per_second: 156.7,
      error_rate_total: 3,
    },
    config
  );
}

// Example 2: Counter with metadata and start timestamp
async function example2_CounterWithMetadata() {
  console.log("\n=== Example 2: Counter with Metadata ===");
  
  const counterStartTime = Date.now() - 3600000; // Started 1 hour ago
  
  await pushTimeseriesV2(
    {
      labels: {
        __name__: "http_requests_total",
        method: "GET",
        status: "200",
      },
      samples: [
        {
          value: 1523,
          timestamp: Date.now(),
          start_timestamp: counterStartTime,
        },
      ],
      metadata: {
        type: 1, // METRIC_TYPE_COUNTER
        help: "Total number of HTTP requests",
        unit: "requests",
      },
    },
    config
  );
}

// Example 3: Metric with exemplar (trace correlation)
async function example3_MetricWithExemplar() {
  console.log("\n=== Example 3: Metric with Exemplar ===");
  
  await pushTimeseriesV2(
    {
      labels: {
        __name__: "http_request_duration_seconds",
        method: "POST",
        endpoint: "/api/users",
      },
      samples: [
        {
          value: 0.234,
          timestamp: Date.now(),
        },
      ],
      exemplars: [
        {
          labels: {
            trace_id: "4bf92f3577b34da6a3ce929d0e0e4736",
            span_id: "00f067aa0ba902b7",
          },
          value: 0.234,
          timestamp: Date.now(),
        },
      ],
      metadata: {
        type: 2, // METRIC_TYPE_GAUGE
        help: "Duration of HTTP requests in seconds",
        unit: "seconds",
      },
    },
    config
  );
}

// Example 4: Native histogram
async function example4_NativeHistogram() {
  console.log("\n=== Example 4: Native Histogram ===");
  
  await pushTimeseriesV2(
    {
      labels: {
        __name__: "response_size_bytes",
        handler: "/api/data",
      },
      histograms: [
        {
          count_int: 150,
          sum: 45678.5,
          schema: 0, // Base-2 exponential buckets
          zero_threshold: 0.001,
          zero_count_int: 5,
          
          // Positive buckets (most observations)
          positive_spans: [
            { offset: 0, length: 5 },
          ],
          positive_deltas: [10, 15, 30, 20, 10],
          
          // Negative buckets (if any)
          negative_spans: [],
          negative_deltas: [],
          
          timestamp: Date.now(),
          start_timestamp: Date.now() - 3600000,
        },
      ],
      metadata: {
        type: 3, // METRIC_TYPE_HISTOGRAM
        help: "Distribution of response sizes",
        unit: "bytes",
      },
    },
    config
  );
}

// Example 5: Multiple timeseries with shared labels
async function example5_MultipleTimeseries() {
  console.log("\n=== Example 5: Multiple Timeseries (Symbol Deduplication) ===");
  
  // Note: v2.0 will deduplicate common label names/values like "instance", "job", etc.
  await pushTimeseriesV2(
    [
      {
        labels: {
          __name__: "cpu_usage_percent",
          instance: "server-01",
          job: "node-exporter",
        },
        samples: [{ value: 45.2, timestamp: Date.now() }],
        metadata: {
          type: 2, // GAUGE
          help: "CPU usage percentage",
          unit: "percent",
        },
      },
      {
        labels: {
          __name__: "memory_usage_bytes",
          instance: "server-01",
          job: "node-exporter",
        },
        samples: [{ value: 8589934592, timestamp: Date.now() }],
        metadata: {
          type: 2, // GAUGE
          help: "Memory usage in bytes",
          unit: "bytes",
        },
      },
      {
        labels: {
          __name__: "disk_usage_bytes",
          instance: "server-01",
          job: "node-exporter",
        },
        samples: [{ value: 107374182400, timestamp: Date.now() }],
        metadata: {
          type: 2, // GAUGE
          help: "Disk usage in bytes",
          unit: "bytes",
        },
      },
    ],
    config
  );
}

// Example 6: Custom histogram with explicit buckets
async function example6_CustomHistogram() {
  console.log("\n=== Example 6: Custom Histogram ===");
  
  await pushTimeseriesV2(
    {
      labels: {
        __name__: "request_latency_custom",
        service: "api",
      },
      histograms: [
        {
          count_int: 100,
          sum: 12.5,
          schema: -53, // Custom buckets
          zero_threshold: 0,
          zero_count_int: 0,
          
          // Custom bucket boundaries: 0.01, 0.05, 0.1, 0.5, 1.0, 5.0, 10.0
          custom_values: [0.01, 0.05, 0.1, 0.5, 1.0, 5.0, 10.0],
          
          // Positive spans reference the custom_values indices
          positive_spans: [
            { offset: 0, length: 7 },
          ],
          positive_deltas: [5, 10, 15, 25, 20, 15, 10],
          
          timestamp: Date.now(),
        },
      ],
      metadata: {
        type: 3, // HISTOGRAM
        help: "Request latency with custom buckets",
        unit: "seconds",
      },
    },
    config
  );
}

// Run examples
async function runExamples() {
  try {
    await example1_SimpleMetrics();
    await new Promise(resolve => setTimeout(resolve, 100));
    
    await example2_CounterWithMetadata();
    await new Promise(resolve => setTimeout(resolve, 100));
    
    await example3_MetricWithExemplar();
    await new Promise(resolve => setTimeout(resolve, 100));
    
    await example4_NativeHistogram();
    await new Promise(resolve => setTimeout(resolve, 100));
    
    await example5_MultipleTimeseries();
    await new Promise(resolve => setTimeout(resolve, 100));
    
    await example6_CustomHistogram();
    
    console.log("\n=== All examples completed! ===\n");
  } catch (error) {
    console.error("Error running examples:", error);
  }
}

// Only run if executed directly
if (require.main === module) {
  if (!process.env.PROMETHEUS_URL) {
    console.log("Note: Set PROMETHEUS_URL environment variable to send to a real endpoint.");
    console.log("Otherwise, examples will fail with 'No endpoint configured'.\n");
  }
  runExamples();
}

module.exports = {
  example1_SimpleMetrics,
  example2_CounterWithMetadata,
  example3_MetricWithExemplar,
  example4_NativeHistogram,
  example5_MultipleTimeseries,
  example6_CustomHistogram,
};
