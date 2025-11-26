const v2 = require("./index_v2");

console.log("=== Testing Remote Write 2.0 ===\n");

// Test 1: Symbol table building
console.log("Test 1: Symbol table building");
const testTimeseries = [
  {
    labels: {
      __name__: "test_metric",
      instance: "localhost",
      job: "test",
    },
    samples: [{ value: 42 }],
  },
  {
    labels: {
      __name__: "test_metric",
      instance: "localhost",
      job: "test2",
    },
    samples: [{ value: 43 }],
  },
];

const { symbols, symbolMap } = v2.buildSymbolTable(testTimeseries);
console.log("Symbols:", symbols);
console.log("Symbol map size:", symbolMap.size);
console.log("Expected: Empty string at index 0:", symbols[0] === "");
console.log("");

// Test 2: Labels to refs conversion
console.log("Test 2: Labels to refs conversion");
const labels = {
  __name__: "test_metric",
  job: "test",
  instance: "localhost",
};
const { symbolMap: testMap } = v2.buildSymbolTable([{ labels, samples: [] }]);
const refs = v2.labelsToRefs(labels, testMap);
console.log("Label refs:", refs);
console.log("Should be pairs (even length):", refs.length % 2 === 0);
console.log("");

// Test 3: Serialize and deserialize
console.log("Test 3: Serialize and deserialize v2");
const testData = {
  symbols: ["", "test_metric", "__name__", "localhost", "instance"],
  timeseries: [
    {
      labels_refs: [2, 1, 4, 3], // __name__: test_metric, instance: localhost
      samples: [
        {
          value: 100,
          timestamp: Date.now(),
          start_timestamp: 0,
        },
      ],
    },
  ],
};

v2.serializeV2(testData)
  .then((buffer) => {
    console.log("Serialized buffer length:", buffer.length);
    return v2.deserializeV2(buffer);
  })
  .then((decoded) => {
    console.log("Deserialized symbols:", decoded.symbols);
    console.log("Deserialized timeseries count:", decoded.timeseries.length);
    console.log("");
  })
  .catch((err) => {
    console.error("Serialization test failed:", err);
  });

// Test 4: Push simple metrics (won't actually send without valid URL)
console.log("Test 4: Push simple metrics v2 (dry run)");
v2.pushMetricsV2({ test_counter_total: 123 })
  .then((r) => {
    console.log("Result:", r);
    console.log("");
  })
  .catch((err) => {
    console.log("Expected error (no URL):", err.message || "No endpoint configured");
    console.log("");
  });

// Test 5: Push timeseries with metadata
console.log("Test 5: Push timeseries with metadata v2");
v2.pushTimeseriesV2(
  {
  labels: {
    __name__: "http_requests_total",
    instance: "localhost:8080",
    job: "api",
  },
  samples: [
    {
      value: 150,
      timestamp: Date.now(),
      start_timestamp: Date.now() - 3600000,
    },
  ],
  metadata: {
    type: 1, // COUNTER
    help: "Total HTTP requests",
    unit: "requests",
  },
},
  {} // Empty options
)
  .then((r) => {
    console.log("Result:", r);
  })
  .catch((err) => {
    console.log("Expected error (no URL):", err.message || "No endpoint configured");
  });

// Test 6: Real endpoint test (if configured)
const config = {
  url: process.env.GRAFANA_PUSH_URL,
  auth: {
    username: process.env.GRAFANA_INSTANCE_ID,
    password: process.env.GRAFANA_API_KEY,
  },
  verbose: true,
  timing: true,
  labels: {
    service: "test-v2",
  },
};

if (config.url) {
  console.log("\n=== Testing with real endpoint ===\n");

  // Test counter with metadata
  v2.pushTimeseriesV2(
    {
      labels: {
        __name__: "test_v2_counter_total",
        instance: "test-instance",
      },
      samples: [
        {
          value: Math.random() * 100,
          timestamp: Date.now(),
        },
      ],
      metadata: {
        type: 1, // COUNTER
        help: "Test counter for v2 protocol",
        unit: "total",
      },
    },
    config
  ).then((r) => {
    console.log("Counter push result:", r);
  });

  // Test with exemplar
  setTimeout(() => {
    v2.pushTimeseriesV2(
      {
        labels: {
          __name__: "test_v2_with_exemplar_total",
          instance: "test-instance",
        },
        samples: [
          {
            value: Math.random() * 100,
            timestamp: Date.now(),
          },
        ],
        exemplars: [
          {
            labels: {
              trace_id: "abc123def456789",
            },
            value: Math.random() * 100,
            timestamp: Date.now(),
          },
        ],
      },
      config
    ).then((r) => {
      console.log("Exemplar push result:", r);
    });
  }, 500);

  // Test multiple timeseries
  setTimeout(() => {
    v2.pushMetricsV2(
      {
        test_v2_gauge_1: Math.random() * 100,
        test_v2_gauge_2: Math.random() * 100,
        test_v2_counter_total: Math.random() * 1000,
      },
      {
        ...config,
        headers: {
          "X-Custom-Header": "test-value",
        },
      }
    ).then((r) => {
      console.log("Multiple metrics push result:", r);
      console.log("Samples written:", r.samplesWritten);
    });
  }, 1000);
} else {
  console.log(
    "\nSkipping real endpoint tests. Set GRAFANA_PUSH_URL, GRAFANA_INSTANCE_ID, and GRAFANA_API_KEY to test."
  );
}
