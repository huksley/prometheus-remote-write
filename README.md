# Push timeseries to Prometheus via remote_write

<span class="badge-npmversion"><a href="https://npmjs.com/package/prometheus-remote-write" title="View this project on NPM"><img src="https://img.shields.io/npm/v/prometheus-remote-write.svg" alt="NPM version" /></a></span> <span class="badge-npmsize"><a href="https://npmjs.com/package/prometheus-remote-write" title="View this project on NPM"><img src="https://img.shields.io/bundlephobia/min/prometheus-remote-write.svg" alt="NPM Size" /></a></span> <span class="badge-npmstats"><a href="https://npmjs.com/package/prometheus-remote-write" title="View this project on NPM"><img src="https://img.shields.io/npm/dw/prometheus-remote-write.svg" alt="NPM Downloads" /></a></span>

Using remote_write facility (see https://prometheus.io/docs/prometheus/latest/configuration/configuration/#remote_write) to send metrics to remote Prometheus from NodeJS app.

Pretty much anything from https://prometheus.io/docs/operating/integrations/#remote-endpoints-and-storage should be supported, but tested only with Grafana Cloud, Grafana Mimir Prometheus, AWS AMP and VictoriaMetrics.

- [AppOptics](https://github.com/solarwinds/prometheus2appoptics)
- [AWS Timestream](https://github.com/dpattmann/prometheus-timestream-adapter)
- [AWS AMP - Managed Prometheus](https://aws.amazon.com/prometheus/) -  Use function "createSignedFetcher" from NPM package [aws-sigv4-fetch](https://www.npmjs.com/package/aws-sigv4-fetch) and provide it in options as customized fetcher.
- [Azure Data Explorer](https://github.com/cosh/PrometheusToAdx)
- [Azure Event Hubs](https://github.com/bryanklewis/prometheus-eventhubs-adapter)
- [Chronix](https://github.com/ChronixDB/chronix.ingester)
- [Cortex](https://github.com/cortexproject/cortex)
- [CrateDB](https://github.com/crate/crate_adapter)
- [Elasticsearch](https://www.elastic.co/guide/en/beats/metricbeat/master/metricbeat-metricset-prometheus-remote_write.html)
- [Gnocchi](https://gnocchi.xyz/prometheus.html)
- [Google BigQuery](https://github.com/KohlsTechnology/prometheus_bigquery_remote_storage_adapter)
- [Google Cloud Spanner](https://github.com/google/truestreet)
- [Graphite](https://github.com/prometheus/prometheus/tree/main/documentation/examples/remote_storage/remote_storage_adapter)
- [InfluxDB](https://docs.influxdata.com/influxdb/v1.8/supported_protocols/prometheus)
- [Instana](https://www.instana.com/docs/ecosystem/prometheus/#remote-write)
- [IRONdb](https://github.com/circonus-labs/irondb-prometheus-adapter)
- [Kafka](https://github.com/Telefonica/prometheus-kafka-adapter)
- [M3DB](https://m3db.io/docs/integrations/prometheus/)
- [New Relic](https://docs.newrelic.com/docs/set-or-remove-your-prometheus-remote-write-integration)
- [OpenTSDB](https://github.com/prometheus/prometheus/tree/main/documentation/examples/remote_storage/remote_storage_adapter)
- [PostgreSQL/TimescaleDB](https://github.com/timescale/promscale)
- [QuasarDB](https://doc.quasardb.net/master/user-guide/integration/prometheus.html)
- [SignalFx](https://github.com/signalfx/metricproxy#prometheus)
- [Splunk](https://github.com/kebe7jun/ropee)
- [Sysdig Monitor](https://docs.sysdig.com/en/docs/installation/prometheus-remote-write/)
- [TiKV](https://github.com/bragfoo/TiPrometheus)
- [Thanos](https://github.com/thanos-io/thanos)
- [VictoriaMetrics](https://github.com/VictoriaMetrics/VictoriaMetrics) - [docs](https://docs.victoriametrics.com/vmagent/#prometheus-remote_write-proxy)
- [Wavefront](https://github.com/wavefrontHQ/prometheus-storage-adapter)

(List copied from https://github.com/prometheus/docs/blob/main/content/docs/operating/integrations.md)

## Remote Write 2.0 Support

This library supports **Prometheus Remote Write 2.0**, which offers improved efficiency through symbol table deduplication, native histogram support, and enhanced metadata capabilities.

The v2 protocol is automatically used when your data includes v2-specific features (histograms, exemplars, metadata, start_timestamp). You can also explicitly specify the protocol version using the `version` option.

📖 **[Read the Migration Guide](MIGRATION_V2.md)** for detailed information about v2.0 features.

See the [Prometheus Remote Write 2.0 Specification](https://prometheus.io/docs/specs/prw/remote_write_spec_2_0/) for more details.

## Usage

### Simple Metrics

```js
import { pushTimeseries, pushMetrics } from "prometheus-remote-write";

// Just push some simple metrics
await pushMetrics(
  {
    queue_depth_total: 100,
  },
  {
    url: process.env.GRAFANA_PUSH_URL || "http://localhost:9201",
    labels: { service: "queue-worker" },
  }
);
```

### Timeseries with Full Control (v1 Protocol)

```js
// Follows remote_write payload format (see https://github.com/prometheus/prometheus/blob/main/prompb/types.proto)
await pushTimeseries(
  {
    labels: {
      // Name should conform to https://prometheus.io/docs/practices/naming/
      __name__: "queue_depth_total",
      instance: "dev.example.com",
      service: "SQS",
    },
    samples: [
      {
        value: 150,
        timestamp: Date.now(),
      },
    ],
  },
  config
);
```

### Using Remote Write 2.0 Features

The v2 protocol is automatically enabled when you use v2-specific features:

```js
import { pushTimeseries, pushMetrics, createExemplar, createHistogram } from "prometheus-remote-write";

// Auto-detects v2 protocol due to metadata
await pushTimeseries(
  {
    labels: {
      __name__: "http_requests_total",
      instance: "localhost:8080",
      job: "api-server",
    },
    samples: [
      {
        value: 150,
        timestamp: Date.now(),
        start_timestamp: Date.now() - 3600000, // Counter started 1 hour ago
      },
    ],
    metadata: {
      type: 1, // COUNTER
      help: "Total number of HTTP requests",
      unit: "requests",
    },
    exemplars: [
      createExemplar(150, { trace_id: "abc123def456" }),
    ],
  },
  config
);

// Or explicitly specify v2 protocol
await pushMetrics(
  { my_metric: 42 },
  { ...config, version: 2 }
);

// Push native histograms (requires v2)
await pushTimeseries(
  {
    labels: {
      __name__: "http_request_duration_seconds",
      instance: "localhost:8080",
    },
    histograms: [
      createHistogram({
        count_int: 100,
        sum: 45.5,
        schema: 0, // Base-2 exponential buckets
        zero_threshold: 0.001,
        zero_count_int: 5,
        positive_spans: [{ offset: 0, length: 3 }],
        positive_deltas: [10, 15, 20],
        timestamp: Date.now(),
      }),
    ],
  },
  config
);
```

## Configuration

### Full config - only url is required
```js
const config = {
  // Remote url
  url: "http://localhost:9201",
  // Auth settings
  auth: {
    username: "...",
    password: "...",
  },
  // Protocol version (1 or 2, auto-detected if not specified)
  version: 2,
  // Optional prometheus protocol descripton .proto/.json
  proto: undefined,
  // Override default console.name(...log) used
  console: undefined,
  // Be verbose
  verbose: false,
  timing: false,
  // Override used node-fetch
  fetch: undefined,
  // Additional labels to apply to each timeseries
  labels: { service: "my-service" },
  // Additional HTTP headers to send with each request
  headers: undefined
};
```

**Note:** When using v2 protocol (automatically or via `version: 2`), the following headers are automatically added:
- `Content-Type: application/x-protobuf;proto=io.prometheus.write.v2.Request`
- `X-Prometheus-Remote-Write-Version: 2.0.0`
- `Content-Encoding: snappy`

## API Reference

### Main Functions

- `pushTimeseries(timeseries, options)` - Push timeseries with full control (auto-detects protocol version)
- `pushMetrics(metrics, options)` - Push simple key-value metrics (auto-detects protocol version)
- `serialize(payload, options)` - Serialize to protobuf
- `deserialize(buffer, options)` - Deserialize from protobuf

### Helper Functions (v2 Features)

- `createHistogram(options)` - Create a histogram sample for native histogram support
- `createExemplar(value, labels, timestamp)` - Create an exemplar to attach to samples
- `buildSymbolTable(timeseries)` - Build symbol table from timeseries (internal utility)
- `labelsToRefs(labels, symbolMap)` - Convert labels to refs array (internal utility)

## Protocol Version Selection

The library automatically chooses the appropriate protocol version:

1. **Explicit version**: Use `version: 1` or `version: 2` in options
2. **Auto-detection**: v2 is used if data contains:
   - Histograms
   - Exemplars
   - Metadata
   - Samples with `start_timestamp`
3. **Default**: v1 protocol for simple samples

## Migration Guide

### From v1 to v2 Protocol

The transition is seamless - the same methods work for both protocols:

```js
// v1.x protocol (default for simple data)
await pushMetrics({ my_metric: 42 }, config);

// v2 protocol (explicit)
await pushMetrics({ my_metric: 42 }, { ...config, version: 2 });

// v2 protocol (auto-detected with metadata)
await pushTimeseries({
  labels: { __name__: "my_metric" },
  samples: [{ value: 42 }],
  metadata: { type: 1, help: "My metric" }
}, config);
```

### Key Benefits of v2:

1. **Reduced bandwidth**: Symbol deduplication reduces payload size for high-cardinality metrics
2. **Better observability**: Metadata and exemplars provide richer context
3. **Native histograms**: More accurate histogram representation with better compression
4. **Improved accuracy**: Start timestamps enable more precise rate calculations
5. **Response feedback**: Get counts of samples/histograms/exemplars written

## Testing

### Unit Tests

```bash
npm test
```

### Integration Tests

Run tests against a local Prometheus instance:

```bash
# Start Prometheus with remote write enabled
npm run docker:up

# Run integration tests
npm run test:integration

# View metrics in Prometheus UI
open http://localhost:9090

# Stop Prometheus
npm run docker:down
```

The integration tests verify:
- Remote Write v1.x protocol works correctly
- Remote Write v2.0 protocol works correctly  
- Metrics are successfully written to Prometheus
- Symbol table deduplication functions properly
- Metadata and exemplars are preserved
- Native histograms are supported

## Links

- https://prometheus.io/docs/prometheus/latest/configuration/configuration/#remote_write
- https://prometheus.io/docs/specs/prw/remote_write_spec_2_0/
- https://grafana.com/docs/grafana-cloud/metrics-prometheus/
- https://docs.newrelic.com/docs/infrastructure/prometheus-integrations/install-configure-remote-write/set-your-prometheus-remote-write-integration/
- https://prometheus.io/docs/operating/integrations/#remote-endpoints-and-storage

