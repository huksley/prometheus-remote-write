# Remote Write 2.0 Migration Guide

## What's New in v2.0

The Prometheus Remote Write 2.0 protocol introduces several improvements that are now seamlessly integrated into the library. The same `pushTimeseries` and `pushMetrics` functions automatically use v2 when needed, or you can explicitly specify `version: 2` in options.

### 1. Symbol Table Deduplication
Labels and metadata strings are deduplicated using a symbol table, reducing payload size for high-cardinality metrics.

**Before (v1.x):**
```json
{
  "timeseries": [
    {"labels": [{"name": "instance", "value": "server-01"}, {"name": "job", "value": "app"}]},
    {"labels": [{"name": "instance", "value": "server-01"}, {"name": "job", "value": "app"}]}
  ]
}
```

**After (v2.0):**
```json
{
  "symbols": ["", "instance", "server-01", "job", "app"],
  "timeseries": [
    {"labels_refs": [1, 2, 3, 4]},
    {"labels_refs": [1, 2, 3, 4]}
  ]
}
```

### 2. Native Histogram Support
Support for Prometheus native histograms with exponential or custom bucketing.

```javascript
import { pushTimeseries, createHistogram } from "prometheus-remote-write";

await pushTimeseries({
  labels: { __name__: "response_time_seconds" },
  histograms: [
    createHistogram({
      count_int: 150,
      sum: 45.5,
      schema: 0, // Exponential buckets
      positive_spans: [{ offset: 0, length: 5 }],
      positive_deltas: [10, 15, 30, 20, 10],
      timestamp: Date.now()
    })
  ]
}, config);
```

### 3. Enhanced Metadata
Include metric type, help text, and units with your samples.

```javascript
await pushTimeseries({
  labels: { __name__: "http_requests_total" },
  samples: [{ value: 100 }],
  metadata: {
    type: 1, // COUNTER
    help: "Total HTTP requests",
    unit: "requests"
  }
}, config);
```

### 4. Exemplar Support
Link metrics to traces for better observability.

```javascript
import { pushTimeseries, createExemplar } from "prometheus-remote-write";

await pushTimeseries({
  labels: { __name__: "request_duration_seconds" },
  samples: [{ value: 0.234 }],
  exemplars: [
    createExemplar(0.234, { trace_id: "abc123" })
  ]
}, config);
```

### 5. Start Timestamps
Include counter start times for more accurate rate calculations.

```javascript
await pushTimeseries({
  labels: { __name__: "requests_total" },
  samples: [{
    value: 1523,
    timestamp: Date.now(),
    start_timestamp: Date.now() - 3600000 // Started 1h ago
  }]
}, config);
```

### 6. Response Headers
Get feedback on what was written.

```javascript
const result = await pushMetrics({ my_metric: 42 }, { ...config, version: 2 });
console.log(`Samples written: ${result.samplesWritten}`);
console.log(`Histograms written: ${result.histogramsWritten}`);
console.log(`Exemplars written: ${result.exemplarsWritten}`);
```

## Migration Steps

### Step 1: No Changes Required for Basic Usage

The library now automatically handles protocol versioning. Your existing code continues to work:

```javascript
import { pushMetrics, pushTimeseries } from "prometheus-remote-write";

// Works as before - uses v1 by default
await pushMetrics({ active_users: 42 }, config);

await pushTimeseries({
  labels: { __name__: "test_metric" },
  samples: [{ value: 100 }]
}, config);
```

### Step 2: Enable v2 Features (Optional)

To use v2 features, either:

**Option A: Auto-detection** - Just add v2 features and they'll be automatically detected:
```javascript
await pushTimeseries({
  labels: { __name__: "http_requests_total", method: "GET" },
  samples: [{
    value: 1523,
    timestamp: Date.now(),
    start_timestamp: counterStartTime // v2 auto-detected
  }],
  metadata: { // v2 auto-detected
    type: 1, // COUNTER
    help: "Total HTTP requests",
    unit: "requests"
  }
}, config);
```

**Option B: Explicit version** - Specify version in config:
```javascript
await pushMetrics({ my_metric: 42 }, { ...config, version: 2 });
```

### Step 3: Use Helper Functions for Advanced Features

```javascript
import { pushTimeseries, createExemplar, createHistogram } from "prometheus-remote-write";

await pushTimeseries({
  labels: { __name__: "request_duration_seconds" },
  samples: [{ value: 0.234 }],
  exemplars: [
    createExemplar(0.234, { trace_id: "abc123" })
  ]
}, config);

// Or use native histograms
await pushTimeseries({
  labels: { __name__: "response_size_bytes" },
  histograms: [
    createHistogram({
      count_int: 150,
      sum: 45.5,
      schema: 0,
      positive_spans: [{ offset: 0, length: 5 }],
      positive_deltas: [10, 15, 30, 20, 10],
    })
  ]
}, config);
```

## Protocol Differences

### Headers

**v1.x:**
```
Content-Type: application/x-protobuf
Content-Encoding: snappy
```

**v2.0:**
```
Content-Type: application/x-protobuf;proto=io.prometheus.write.v2.Request
Content-Encoding: snappy
X-Prometheus-Remote-Write-Version: 2.0.0
```

### Message Format

**v1.x:** Uses `prometheus.WriteRequest`
**v2.0:** Uses `io.prometheus.write.v2.Request`

Both are automatically handled by this library based on the `version` option or auto-detection.

## Compatibility

- **Same functions** work for both v1 and v2 protocols
- Protocol version is **auto-detected** from your data or specified via `version` option
- Both protocols can coexist in the same application
- Receivers must support v2.0 to use advanced features (check your Prometheus/receiver version)

## Recommended Migration Path

1. **Continue using existing code** - No changes needed for basic metrics
2. **Add metadata** to improve observability (auto-enables v2)
3. **Enable exemplars** for trace correlation (auto-enables v2)
4. **Add start timestamps** for better rate accuracy (auto-enables v2)
5. **Use native histograms** for better histogram representation (requires v2)
6. **Explicit v2** using `version: 2` option for all metrics to benefit from symbol deduplication

## When to Use v2.0

Use v2.0 (via `version: 2` or auto-detection) if:
- ✅ You have high-cardinality metrics (symbol deduplication helps)
- ✅ You want to correlate metrics with traces (exemplars)
- ✅ You use histograms (native histograms are more efficient)
- ✅ Your receiver supports v2.0

Stick with v1.x if:
- ⚠️ Your receiver doesn't support v2.0 yet
- ⚠️ You need maximum compatibility

## Troubleshooting

### "No endpoint configured" error
Make sure to provide the `url` option:
```javascript
await pushMetrics({ my_metric: 42 }, { url: "http://localhost:9090/api/v1/write" });
```

### Receiver rejects v2.0 requests
Check if your Prometheus/receiver version supports v2.0. Explicitly use `version: 1` if needed:
```javascript
await pushMetrics({ my_metric: 42 }, { ...config, version: 1 });
```

### Symbol table issues
The library automatically builds the symbol table. No manual intervention needed.

## Examples

See the `index.test.js` file for comprehensive examples covering:
- Simple metrics (v1 and v2)
- Counters with metadata
- Metrics with exemplars
- Native histograms
- Multiple timeseries
- Helper functions (`createHistogram`, `createExemplar`)

## Further Reading

- [Prometheus Remote Write 2.0 Specification](https://prometheus.io/docs/specs/prw/remote_write_spec_2_0/)
- [Native Histograms](https://prometheus.io/docs/specs/native_histograms/)
- [Exemplars](https://prometheus.io/docs/practices/instrumentation/#exemplars)
