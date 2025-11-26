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

This library now supports **Prometheus Remote Write 2.0**, which offers improved efficiency through symbol table deduplication, native histogram support, and enhanced metadata capabilities.

📖 **[Read the Migration Guide](MIGRATION_V2.md)** for detailed information about v2.0 features and how to upgrade.

See the [Prometheus Remote Write 2.0 Specification](https://prometheus.io/docs/specs/prw/remote_write_spec_2_0/) for more details.

## Usage:

### Remote Write 1.x (Classic)

```js
import { pushTimeseries, pushMetrics } from "prometheus-remote-write";

// Just push some metrics metrics
await pushMetrics(
  {
    queue_depth_total: 100,
  },
  {
    url: process.env.GRAFANA_PUSH_URL || "http://localhost:9201",
    labels: { service: "queue-worker" },
  }
);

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

### Remote Write 2.0 (New)

```js
import { pushTimeseriesV2, pushMetricsV2 } from "prometheus-remote-write";

// Push simple metrics with v2.0
await pushMetricsV2(
  {
    queue_depth_total: 100,
  },
  {
    url: process.env.GRAFANA_PUSH_URL || "http://localhost:9201",
    labels: { service: "queue-worker" },
  }
);

// Push timeseries with metadata and exemplars
await pushTimeseriesV2(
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
      {
        labels: {
          trace_id: "abc123def456",
        },
        value: 150,
        timestamp: Date.now(),
      },
    ],
  },
  config
);

// Push native histograms (new in v2.0)
await pushTimeseriesV2(
  {
    labels: {
      __name__: "http_request_duration_seconds",
      instance: "localhost:8080",
    },
    histograms: [
      {
        count_int: 100,
        sum: 45.5,
        schema: 0, // Base-2 exponential buckets
        zero_threshold: 0.001,
        zero_count_int: 5,
        positive_spans: [{ offset: 0, length: 3 }],
        positive_deltas: [10, 15, 20],
        timestamp: Date.now(),
      },
    ],
  },
  config
);
```

## Configuration

### Full config - only url is required
const config = {
  // Remote url
  url: "http://localhost:9201",
  // Auth settings
  auth: {
    username: "...",
    password: "...",
  },
  // Optional prometheus protocol descripton .proto/.json
  proto: undefined,
  // Override default console.name(...log) used
  console: undefined,
  // Be verbose
  verbose: false,
  timing: false,
  // Override used node-fetch
  fetch: undefined,
  // Additional labels to apply to each timeseries, i.e. [{ service: "SQS" }]
  labels: undefined,
  // Additional HTTP headers to send with each request
  headers: undefined
};

// V2 config (extends base config)
const configV2 = {
  // All options from config above, plus:
  // V2 automatically adds these headers:
  // - Content-Type: application/x-protobuf;proto=io.prometheus.write.v2.Request
  // - X-Prometheus-Remote-Write-Version: 2.0.0
  // - Content-Encoding: snappy
};
```

## API Reference

### Remote Write 1.x

- `pushTimeseries(timeseries, options)` - Push timeseries with full control
- `pushMetrics(metrics, options)` - Push simple key-value metrics
- `serialize(payload, options)` - Serialize to protobuf
- `deserialize(buffer, options)` - Deserialize from protobuf

### Remote Write 2.0

- `pushTimeseriesV2(timeseries, options)` - Push timeseries with v2.0 features
- `pushMetricsV2(metrics, options)` - Push simple metrics using v2.0
- `serializeV2(payload, options)` - Serialize to v2.0 protobuf format
- `deserializeV2(buffer, options)` - Deserialize from v2.0 protobuf
- `loadProtoV2(options)` - Load v2.0 protocol definition

## Migration from v1.x to v2.0

The v2.0 API is designed to be easy to adopt:

```js
// v1.x
import { pushMetrics } from "prometheus-remote-write";
await pushMetrics({ my_metric: 42 }, config);

// v2.0 - just add V2 suffix
import { pushMetricsV2 } from "prometheus-remote-write";
await pushMetricsV2({ my_metric: 42 }, config);
```

### Key Differences in v2.0:

1. **Symbol Table**: Labels and metadata strings are deduplicated using a symbol table for efficiency
2. **Native Histograms**: Support for Prometheus native histogram format
3. **Enhanced Metadata**: Include metric type, help text, and units
4. **Start Timestamps**: Counter created timestamps for better rate calculations
5. **Exemplars**: Attach trace IDs or request IDs to metrics
6. **Response Headers**: Get feedback on samples/histograms/exemplars written

### Benefits of v2.0:

- **Reduced bandwidth**: Symbol deduplication reduces payload size for high-cardinality metrics
- **Better observability**: Metadata and exemplars provide richer context
- **Native histograms**: More accurate histogram representation with better compression
- **Improved accuracy**: Start timestamps enable more precise rate calculations

## Testing

### Unit Tests

```bash
# Test v1.x implementation
npm test

# Test v2.0 implementation
npm run test:v2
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
- https://grafana.com/docs/grafana-cloud/metrics-prometheus/
- https://docs.newrelic.com/docs/infrastructure/prometheus-integrations/install-configure-remote-write/set-your-prometheus-remote-write-integration/
- https://prometheus.io/docs/operating/integrations/#remote-endpoints-and-storage
