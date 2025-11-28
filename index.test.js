const push = require("./index");

console.log("=== Testing Prometheus Remote Write ===\n");

// ============================================================================
// Test 1: Basic functionality tests
// ============================================================================
console.log("Test 1: Basic pushMetrics");
push.pushMetrics({ users_total: 22 }, { timeout: 1 });

// ============================================================================
// Test 2: Symbol table building (v2 utility)
// ============================================================================
console.log("\nTest 2: Symbol table building");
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

const { symbols, symbolMap } = push.buildSymbolTable(testTimeseries);
console.log("Symbols:", symbols);
console.log("Symbol map size:", symbolMap.size);
console.log("Expected: Empty string at index 0:", symbols[0] === "");

// ============================================================================
// Test 3: Labels to refs conversion (v2 utility)
// ============================================================================
console.log("\nTest 3: Labels to refs conversion");
const labels = {
  __name__: "test_metric",
  job: "test",
  instance: "localhost",
};
const { symbolMap: testMap } = push.buildSymbolTable([{ labels, samples: [] }]);
const refs = push.labelsToRefs(labels, testMap);
console.log("Label refs:", refs);
console.log("Should be pairs (even length):", refs.length % 2 === 0);

// ============================================================================
// Test 4: Helper functions
// ============================================================================
console.log("\nTest 4: Helper functions");
const histogram = push.createHistogram({
  count_int: 100,
  sum: 550,
  schema: -53,
  custom_values: [0, 10, 50, 100, 500],
});
console.log("Created histogram:", histogram);

const exemplar = push.createExemplar(42.5, { trace_id: "abc123" });
console.log("Created exemplar:", exemplar);

// ============================================================================
// Configuration for real endpoint tests
// ============================================================================
const config = {
  url: process.env.GRAFANA_PUSH_URL,
  auth: {
    username: process.env.GRAFANA_INSTANCE_ID,
    password: process.env.GRAFANA_API_KEY,
  },
  verbose: true,
  timing: true,
  labels: {
    service: "bar",
  },
};

// ============================================================================
// Test 5: v1 protocol (classic remote write)
// ============================================================================
console.log("\n=== Testing Remote Write v1 (classic) ===\n");

push
  .pushTimeseries(
    {
      labels: {
        __name__: "test_metric_total",
        instance: "localhost:8090",
        job: "prometheus",
      },
      samples: [
        {
          value: Math.random() * 10,
          timestamp: Date.now(),
        },
      ],
    },
    { ...config, version: 1 }
  )
  .then((r) => {
    console.info("v1 Result:", r);
  });

// Send multiple samples
for (let i = 0; i < 10; i++) {
  push
    .pushTimeseries(
      {
        labels: {
          __name__: "test_batch_metric_total",
          instance: "localhost:8090",
          job: "prometheus",
        },
        samples: [
          {
            value: Math.random() * 10,
            timestamp: Date.now() + i,
          },
        ],
      },
      config
    )
    .then((r) => {
      if (i === 0) console.info("Batch result (first):", r);
    });
}

// ============================================================================
// Test 6: v2 protocol with auto-detection
// ============================================================================
console.log("\n=== Testing Remote Write v2 (auto-detect) ===\n");

// This will auto-detect v2 because of metadata
setTimeout(() => {
  push
    .pushTimeseries(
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
    )
    .then((r) => {
      console.log("v2 auto-detect result:", r);
      if (r.samplesWritten) {
        console.log("Samples written:", r.samplesWritten);
      }
    });
}, 500);

// ============================================================================
// Test 7: v2 protocol with exemplars
// ============================================================================
setTimeout(() => {
  push
    .pushTimeseries(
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
          push.createExemplar(Math.random() * 100, {
            trace_id: "abc123def456789",
          }),
        ],
      },
      config
    )
    .then((r) => {
      console.log("v2 with exemplar result:", r);
      if (r.exemplarsWritten) {
        console.log("Exemplars written:", r.exemplarsWritten);
      }
    });
}, 1000);

// ============================================================================
// Test 8: v2 protocol explicit version
// ============================================================================
setTimeout(() => {
  push
    .pushMetrics(
      {
        test_v2_gauge_1: Math.random() * 100,
        test_v2_gauge_2: Math.random() * 100,
        test_v2_counter_total: Math.random() * 1000,
      },
      {
        ...config,
        version: 2,
        headers: {
          "X-Custom-Header": "test-value",
        },
      }
    )
    .then((r) => {
      console.log("v2 explicit version result:", r);
      if (r.samplesWritten) {
        console.log("Samples written:", r.samplesWritten);
      }
    });
}, 1500);

// ============================================================================
// Test 9: Simple metrics without URL (should return error)
// ============================================================================
push.pushMetrics({ users_total: 11 }).then(r => {
  console.log("\nNo URL test result:", r);
});

// ============================================================================
// Test 10: Custom headers
// ============================================================================
setTimeout(
  () =>
    push.pushMetrics(
      { max_users_total: 31 },
      {
        headers: {
          "X-extra-key": "test2",
        },
        verbose: true,
      }
    ).then(r => console.log("\nCustom headers result:", r)),
  2000
);

if (!config.url) {
  console.log(
    "\n⚠️  Skipping real endpoint tests. Set GRAFANA_PUSH_URL, GRAFANA_INSTANCE_ID, and GRAFANA_API_KEY to test with a real endpoint."
  );
}
