# CHANGELOG - v2 Unification

## Summary

Successfully refactored the prometheus-remote-write library to provide a unified API that seamlessly handles both Remote Write v1 and v2 protocols without the need for separate v2-suffixed methods.

## Breaking Changes

**None!** This refactoring maintains full backward compatibility.

## New Features

### Unified API
- ✅ Same `pushTimeseries()` and `pushMetrics()` functions work for both v1 and v2
- ✅ Automatic protocol version detection based on data features
- ✅ Optional `version` parameter for explicit protocol control

### Helper Functions
- ✅ `createHistogram(options)` - Build native histogram structures
- ✅ `createExemplar(value, labels, timestamp)` - Create exemplars easily
- ✅ `buildSymbolTable(timeseries)` - Advanced symbol table management
- ✅ `labelsToRefs(labels, symbolMap)` - Convert labels to v2 refs

### Enhanced Type Definitions
- ✅ Unified TypeScript definitions in single `types.d.ts`
- ✅ Full support for v2 features (histograms, exemplars, metadata)
- ✅ Proper JSDoc comments for IDE autocomplete

## Removed

### Deprecated Files (v2 suffixes)
- ❌ `index_v2.js` - Merged into `index.js`
- ❌ `types_v2.d.ts` - Merged into `types.d.ts`
- ❌ `index_v2.test.js` - Merged into `index.test.js`
- ❌ `examples_v2.js` - Replaced with `examples.js`

### Deprecated Exports
- ❌ `pushMetricsV2()` - Use `pushMetrics()` with `version: 2` option
- ❌ `pushTimeseriesV2()` - Use `pushTimeseries()` with `version: 2` option
- ❌ `serializeV2()` - Internal implementation detail
- ❌ `deserializeV2()` - Internal implementation detail
- ❌ `loadProtoV2()` - Internal implementation detail

## Migration Guide

### For Existing Users

**No changes required!** Your existing code continues to work:
```javascript
// This still works exactly as before
await pushMetrics({ my_metric: 42 }, config);
await pushTimeseries(timeseries, config);
```

### To Use v2 Features

**Option 1: Auto-detection** (Recommended)
```javascript
// Just add v2 features - protocol auto-detected
await pushTimeseries({
  labels: { __name__: "my_metric" },
  samples: [{ value: 42 }],
  metadata: { type: 1, help: "My metric" }
}, config);
```

**Option 2: Explicit version**
```javascript
// Force v2 protocol
await pushMetrics({ my_metric: 42 }, { ...config, version: 2 });
```

### Helper Functions

```javascript
import { createHistogram, createExemplar } from "prometheus-remote-write";

// Create histogram
const hist = createHistogram({
  count_int: 100,
  sum: 45.5,
  schema: 0,
  positive_spans: [{ offset: 0, length: 5 }],
  positive_deltas: [10, 15, 30, 20, 10],
});

// Create exemplar
const exemplar = createExemplar(42.5, { trace_id: "abc123" });
```

## Files Changed

### Core Implementation
- `index.js` - ✅ Integrated v2 protocol with auto-detection
- `types.d.ts` - ✅ Unified type definitions
- `index.test.js` - ✅ Comprehensive test coverage for both protocols

### Documentation
- `README.md` - ✅ Updated with unified API examples
- `MIGRATION_V2.md` - ✅ Updated migration guide
- `IMPLEMENTATION.md` - ✅ Updated architecture docs
- `REFACTORING_SUMMARY.md` - ✅ New refactoring documentation
- `CHANGELOG.md` - ✅ This file

### Examples & Tests
- `examples.js` - ✅ New comprehensive examples
- `test-integration.js` - ✅ Updated to use unified API
- `package.json` - ✅ Updated scripts (removed `test:v2`)

### Removed Files
- `index_v2.js` - ❌ Removed (merged into index.js)
- `types_v2.d.ts` - ❌ Removed (merged into types.d.ts)
- `index_v2.test.js` - ❌ Removed (merged into index.test.js)
- `examples_v2.js` - ❌ Removed (replaced with examples.js)

## Protocol Version Selection

The library automatically chooses the appropriate protocol:

1. **Explicit**: `version: 1` or `version: 2` in options
2. **Auto-detect v2** when data contains:
   - `histograms` field
   - `exemplars` field
   - `metadata` field
   - Samples with `start_timestamp`
3. **Default**: v1 for simple samples

## Benefits

### Developer Experience
- ✨ Cleaner API without confusing v2 suffixes
- ✨ Single set of functions to learn
- ✨ Automatic protocol selection
- ✨ Helper functions for complex types

### Maintainability
- 🔧 Single implementation to maintain
- 🔧 Single test suite
- 🔧 Single documentation set
- 🔧 Less code duplication

### Compatibility
- 🔄 Full backward compatibility
- 🔄 Gradual migration path
- 🔄 Explicit control when needed

## Testing

All tests updated and passing:
```bash
npm test                    # Comprehensive tests (v1 and v2)
npm run test:integration    # Integration tests
```

## Examples

See `examples.js` for comprehensive usage examples covering:
- Simple metrics (v1 default)
- Explicit protocol versions
- Auto-detection with v2 features
- Native histograms
- Exemplars for trace correlation
- Metadata for better observability
- Multiple timeseries with symbol deduplication

## Next Steps

1. ✅ **Completed**: Unified API implementation
2. ✅ **Completed**: Type definitions
3. ✅ **Completed**: Tests and documentation
4. 📋 **Recommended**: Publish updated package to npm
5. 📋 **Recommended**: Add CI/CD pipeline
6. 📋 **Recommended**: Performance benchmarks (v1 vs v2)

## Questions?

For detailed migration instructions, see [MIGRATION_V2.md](MIGRATION_V2.md)
For implementation details, see [IMPLEMENTATION.md](IMPLEMENTATION.md)
For refactoring notes, see [REFACTORING_SUMMARY.md](REFACTORING_SUMMARY.md)
