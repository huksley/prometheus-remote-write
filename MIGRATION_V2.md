# Remote Write 2.0 Migration Guide

## What's New in v2.0

The Prometheus Remote Write 2.0 protocol introduces several improvements:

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
await pushTimeseriesV2({
  labels: { __name__: "response_time_seconds" },
  histograms: [{
    count_int: 150,
    sum: 45.5,
    schema: 0, // Exponential buckets
    positive_spans: [{ offset: 0, length: 5 }],
    positive_deltas: [10, 15, 30, 20, 10],
    timestamp: Date.now()
  }]
});
```

### 3. Enhanced Metadata
Include metric type, help text, and units with your samples.

```javascript
await pushTimeseriesV2({
  labels: { __name__: "http_requests_total" },
  samples: [{ value: 100 }],
  metadata: {
    type: 1, // COUNTER
    help: "Total HTTP requests",
    unit: "requests"
  }
});
```

### 4. Exemplar Support
Link metrics to traces for better observability.

```javascript
await pushTimeseriesV2({
  labels: { __name__: "request_duration_seconds" },
  samples: [{ value: 0.234 }],
  exemplars: [{
    labels: { trace_id: "abc123" },
    value: 0.234,
    timestamp: Date.now()
  }]
});
```

### 5. Start Timestamps
Include counter start times for more accurate rate calculations.

```javascript
await pushTimeseriesV2({
  labels: { __name__: "requests_total" },
  samples: [{
    value: 1523,
    timestamp: Date.now(),
    start_timestamp: Date.now() - 3600000 // Started 1h ago
  }]
});
```

### 6. Response Headers
Get feedback on what was written.

```javascript
const result = await pushMetricsV2({ my_metric: 42 }, config);
console.log(`Samples written: ${result.samplesWritten}`);
console.log(`Histograms written: ${result.histogramsWritten}`);
console.log(`Exemplars written: ${result.exemplarsWritten}`);
```

## Migration Steps

### Step 1: Update Function Names

Simply add `V2` suffix to existing function calls:

```javascript
// Before
import { pushMetrics, pushTimeseries } from "prometheus-remote-write";

// After
import { pushMetricsV2, pushTimeseriesV2 } from "prometheus-remote-write";
```

### Step 2: Keep Your Existing Code (Mostly)

The v2 API is backward compatible for simple use cases:

```javascript
// This works with both v1 and v2!
await pushMetricsV2({ active_users: 42 }, config);

await pushTimeseriesV2({
  labels: { __name__: "test_metric" },
  samples: [{ value: 100 }]
}, config);
```

### Step 3: Enhance with v2 Features (Optional)

Add metadata, exemplars, or start timestamps where beneficial:

```javascript
await pushTimeseriesV2({
  labels: { __name__: "http_requests_total", method: "GET" },
  samples: [{
    value: 1523,
    timestamp: Date.now(),
    start_timestamp: counterStartTime // NEW in v2
  }],
  metadata: { // NEW in v2
    type: 1, // COUNTER
    help: "Total HTTP requests",
    unit: "requests"
  },
  exemplars: [{ // NEW in v2
    labels: { trace_id: "abc123" },
    value: 1523,
    timestamp: Date.now()
  }]
}, config);
```

## Protocol Differences

### Headers

**v1.x:**
```
Content-Type: application/x-protobuf
Content-Encoding: snappy
X-Prometheus-Remote-Write-Version: 0.1.0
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

Both are automatically handled by this library.

## Compatibility

- **v1.x functions** still work and use the old protocol
- **v2.0 functions** are new and use the new protocol
- Both can coexist in the same application
- Receivers must support v2.0 (check your Prometheus/receiver version)

## Recommended Migration Path

1. **Start testing** v2 in non-critical paths
2. **Add metadata** to improve observability
3. **Enable exemplars** for trace correlation
4. **Add start timestamps** for better rate accuracy
5. **Use native histograms** for better histogram representation
6. **Full migration** once validated

## When to Use v2.0

Use v2.0 if:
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
await pushMetricsV2({ my_metric: 42 }, { url: "http://localhost:9090/api/v1/write" });
```

### Receiver rejects v2.0 requests
Check if your Prometheus/receiver version supports v2.0. Fall back to v1.x functions if needed.

### Symbol table issues
The library automatically builds the symbol table. No manual intervention needed.

## Examples

See `examples_v2.js` for comprehensive examples covering:
- Simple metrics
- Counters with metadata
- Metrics with exemplars
- Native histograms
- Multiple timeseries
- Custom histograms

## Further Reading

- [Prometheus Remote Write 2.0 Specification](https://prometheus.io/docs/specs/prw/remote_write_spec_2_0/)
- [Native Histograms](https://prometheus.io/docs/specs/native_histograms/)
- [Exemplars](https://prometheus.io/docs/practices/instrumentation/#exemplars)
