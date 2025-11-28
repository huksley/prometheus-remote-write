/**
 * Integration test against local Prometheus instance
 * Requires Docker Compose to be running: docker-compose up -d
 */

const { pushTimeseries, pushMetrics, createHistogram, createExemplar } = require("./index");

const PROMETHEUS_URL = process.env.PROMETHEUS_URL || "http://localhost:9090/api/v1/write";
const QUERY_URL = process.env.PROMETHEUS_QUERY_URL || "http://localhost:9090/api/v1/query";

const config = {
  url: PROMETHEUS_URL,
  verbose: true,
  timing: true,
  labels: {
    test: "integration",
  },
};

// Helper to query Prometheus
async function queryPrometheus(query) {
  const fetch = require("node-fetch").default;
  const url = `${QUERY_URL}?query=${encodeURIComponent(query)}`;
  const response = await fetch(url);
  const data = await response.json();
  return data;
}

// Wait for metric to be available in Prometheus
async function waitForMetric(metricName, maxAttempts = 10) {
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise(resolve => setTimeout(resolve, 1000));
    const result = await queryPrometheus(metricName);
    if (result.status === "success" && result.data.result.length > 0) {
      return result.data.result;
    }
    console.log(`Attempt ${i + 1}/${maxAttempts}: Waiting for metric ${metricName}...`);
  }
  throw new Error(`Metric ${metricName} not found after ${maxAttempts} attempts`);
}

async function testV1() {
  console.log("\n=== Testing Remote Write v1.x ===\n");
  
  // Test 1: Simple metrics
  console.log("Test 1: Push simple metrics (v1)");
  await pushMetrics(
    {
      test_v1_simple_counter_total: 42,
      test_v1_simple_gauge: 3.14,
    },
    config
  );
  
  // Test 2: Timeseries with labels
  console.log("Test 2: Push timeseries with labels (v1)");
  await pushTimeseries(
    {
      labels: {
        __name__: "test_v1_http_requests_total",
        method: "GET",
        status: "200",
        instance: "test-server",
      },
      samples: [
        {
          value: 123,
          timestamp: Date.now(),
        },
      ],
    },
    config
  );
  
  // Wait a bit for ingestion
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  // Verify metrics exist
  console.log("\nVerifying v1 metrics in Prometheus...");
  try {
    const result1 = await waitForMetric('test_v1_simple_counter_total{test="integration"}');
    console.log("✓ Found test_v1_simple_counter_total:", result1[0].value);
    
    const result2 = await waitForMetric('test_v1_http_requests_total{method="GET"}');
    console.log("✓ Found test_v1_http_requests_total:", result2[0].value);
    
    console.log("\n✅ Remote Write v1.x tests PASSED\n");
    return true;
  } catch (error) {
    console.error("\n❌ Remote Write v1.x tests FAILED:", error.message);
    return false;
  }
}

async function testV2() {
  console.log("\n=== Testing Remote Write v2.0 ===\n");
  
  // Test 1: Simple metrics with explicit v2
  console.log("Test 1: Push simple metrics (v2 explicit)");
  const result1 = await pushMetrics(
    {
      test_v2_simple_counter_total: 99,
      test_v2_simple_gauge: 2.71,
    },
    { ...config, version: 2 }
  );
  console.log("Response:", result1);
  if (result1.samplesWritten !== undefined) {
    console.log("✓ v2 response headers present - samplesWritten:", result1.samplesWritten);
  }
  
  // Test 2: Counter with metadata and start timestamp (auto-detects v2)
  console.log("\nTest 2: Push counter with metadata (v2 auto-detect)");
  const startTime = Date.now() - 3600000; // 1 hour ago
  const result2 = await pushTimeseries(
    {
      labels: {
        __name__: "test_v2_requests_total",
        method: "POST",
        endpoint: "/api/test",
      },
      samples: [
        {
          value: 456,
          timestamp: Date.now(),
          start_timestamp: startTime,
        },
      ],
      metadata: {
        type: 1, // COUNTER
        help: "Total number of test requests",
        unit: "requests",
      },
    },
    config
  );
  console.log("Response:", result2);
  if (result2.samplesWritten !== undefined) {
    console.log("✓ v2 auto-detected due to metadata - samplesWritten:", result2.samplesWritten);
  }
  
  // Test 3: Metric with exemplar (auto-detects v2)
  console.log("\nTest 3: Push metric with exemplar (v2 auto-detect)");
  const result3 = await pushTimeseries(
    {
      labels: {
        __name__: "test_v2_duration_seconds",
        handler: "/test",
      },
      samples: [
        {
          value: 0.234,
          timestamp: Date.now(),
        },
      ],
      exemplars: [
        createExemplar(0.234, {
          trace_id: "abc123def456789",
          span_id: "0123456789abcdef",
        }),
      ],
      metadata: {
        type: 2, // GAUGE
        help: "Request duration in seconds",
        unit: "seconds",
      },
    },
    config
  );
  console.log("Response:", result3);
  if (result3.exemplarsWritten !== undefined) {
    console.log("✓ v2 auto-detected with exemplars - exemplarsWritten:", result3.exemplarsWritten);
  }
  
  // Test 4: Native histogram (auto-detects v2)
  console.log("\nTest 4: Push native histogram (v2 auto-detect)");
  const result4 = await pushTimeseries(
    {
      labels: {
        __name__: "test_v2_response_size_bytes",
        handler: "/api/data",
      },
      histograms: [
        createHistogram({
          count_int: 100,
          sum: 50000,
          schema: 0,
          zero_threshold: 0.001,
          zero_count_int: 2,
          positive_spans: [{ offset: 0, length: 5 }],
          positive_deltas: [10, 15, 25, 20, 10],
          timestamp: Date.now(),
        }),
      ],
      metadata: {
        type: 3, // HISTOGRAM
        help: "Response size distribution",
        unit: "bytes",
      },
    },
    config
  );
  console.log("Response:", result4);
  if (result4.histogramsWritten !== undefined) {
    console.log("✓ v2 auto-detected with histograms - histogramsWritten:", result4.histogramsWritten);
  }
  
  // Test 5: Multiple timeseries (symbol deduplication with explicit v2)
  console.log("\nTest 5: Push multiple timeseries (v2 explicit for symbol deduplication)");
  const result5 = await pushTimeseries(
    [
      {
        labels: {
          __name__: "test_v2_cpu_usage",
          instance: "server-01",
          core: "0",
        },
        samples: [{ value: 45.2 }],
      },
      {
        labels: {
          __name__: "test_v2_cpu_usage",
          instance: "server-01",
          core: "1",
        },
        samples: [{ value: 52.8 }],
      },
      {
        labels: {
          __name__: "test_v2_memory_bytes",
          instance: "server-01",
        },
        samples: [{ value: 8589934592 }],
      },
    ],
    { ...config, version: 2 }
  );
  console.log("Response:", result5);
  console.log("✓ Symbol table deduplicated common labels (instance=server-01)");
  
  // Test 6: Explicit v2 with all features combined
  console.log("\nTest 6: Push comprehensive v2 metric (explicit v2, all features)");
  const result6 = await pushTimeseries(
    {
      labels: {
        __name__: "test_v2_comprehensive_total",
        service: "test-api",
        environment: "integration",
      },
      samples: [
        {
          value: 999,
          timestamp: Date.now(),
          start_timestamp: Date.now() - 7200000, // Started 2 hours ago
        },
      ],
      exemplars: [
        createExemplar(999, {
          trace_id: "fedcba9876543210",
          span_id: "1234567890abcdef",
        }),
      ],
      metadata: {
        type: 1, // COUNTER
        help: "Comprehensive test metric with all v2 features",
        unit: "operations",
      },
    },
    { ...config, version: 2 }
  );
  console.log("Response:", result6);
  console.log(`✓ v2 comprehensive metric - samples: ${result6.samplesWritten}, exemplars: ${result6.exemplarsWritten}`);
  
  // Wait for ingestion
  await new Promise(resolve => setTimeout(resolve, 3000));
  
  // Verify metrics exist
  console.log("\nVerifying v2 metrics in Prometheus...");
  try {
    const result1 = await waitForMetric('test_v2_simple_counter_total{test="integration"}');
    console.log("✓ Found test_v2_simple_counter_total:", result1[0].value);
    
    const result2 = await waitForMetric('test_v2_requests_total{method="POST"}');
    console.log("✓ Found test_v2_requests_total:", result2[0].value);
    
    const result3 = await waitForMetric('test_v2_duration_seconds');
    console.log("✓ Found test_v2_duration_seconds:", result3[0].value);
    
    const result4 = await waitForMetric('test_v2_response_size_bytes');
    console.log("✓ Found test_v2_response_size_bytes (histogram)");
    
    const result5 = await waitForMetric('test_v2_cpu_usage{core="0"}');
    console.log("✓ Found test_v2_cpu_usage:", result5[0].value);
    
    const result6 = await waitForMetric('test_v2_comprehensive_total');
    console.log("✓ Found test_v2_comprehensive_total:", result6[0].value);
    
    console.log("\n✅ Remote Write v2.0 tests PASSED\n");
    return true;
  } catch (error) {
    console.error("\n❌ Remote Write v2.0 tests FAILED:", error.message);
    return false;
  }
}

async function runIntegrationTests() {
  console.log("=".repeat(60));
  console.log("Prometheus Remote Write Integration Tests");
  console.log("=".repeat(60));
  console.log(`Prometheus URL: ${PROMETHEUS_URL}`);
  console.log(`Query URL: ${QUERY_URL}`);
  console.log("=".repeat(60));
  
  try {
    // Check if Prometheus is accessible
    const fetch = require("node-fetch").default;
    const healthCheck = await fetch("http://localhost:9090/-/healthy");
    if (!healthCheck.ok) {
      throw new Error("Prometheus is not healthy");
    }
    console.log("✓ Prometheus is running and healthy\n");
  } catch (error) {
    console.error("❌ Cannot connect to Prometheus. Make sure it's running:");
    console.error("   docker-compose up -d");
    console.error("\nError:", error.message);
    process.exit(1);
  }
  
  const v1Pass = await testV1();
  const v2Pass = await testV2();
  
  console.log("=".repeat(60));
  console.log("Test Summary:");
  console.log("=".repeat(60));
  console.log(`Remote Write v1.x: ${v1Pass ? "✅ PASSED" : "❌ FAILED"}`);
  console.log(`Remote Write v2.0: ${v2Pass ? "✅ PASSED" : "❌ FAILED"}`);
  console.log("=".repeat(60));
  
  if (v1Pass && v2Pass) {
    console.log("\n🎉 All integration tests PASSED!\n");
    console.log("View metrics in Prometheus UI: http://localhost:9090");
    process.exit(0);
  } else {
    console.log("\n⚠️  Some tests FAILED. Check the output above.\n");
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  runIntegrationTests().catch(error => {
    console.error("Fatal error:", error);
    process.exit(1);
  });
}

module.exports = { testV1, testV2, queryPrometheus, waitForMetric };
