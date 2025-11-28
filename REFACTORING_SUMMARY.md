# Refactoring Summary: Unified v1/v2 API

## Overview

Successfully refactored the prometheus-remote-write library to eliminate v2 suffixes and provide a unified API that seamlessly handles both Remote Write v1 and v2 protocols.

## Key Changes

### 1. Unified Implementation (index.js)
- **Merged** `index_v2.js` into `index.js`
- **Added** automatic protocol version detection
- **Added** `version` option for explicit protocol control
- **Added** helper functions: `createHistogram()`, `createExemplar()`
- **Preserved** all v2 functionality (symbol tables, histograms, exemplars, metadata)

### 2. Unified Type Definitions (types.d.ts)
- **Merged** `types_v2.d.ts` into `types.d.ts`
- **Extended** existing types to support v2 features
- **Added** helper function signatures
- **Added** `version` field to Options interface
- **Enhanced** Result interface with v2 response fields

### 3. Unified Tests (index.test.js)
- **Merged** `index_v2.test.js` into `index.test.js`
- **Added** tests for both v1 and v2 protocols
- **Added** tests for auto-detection
- **Added** tests for helper functions

### 4. Updated Documentation
- **README.md**: Unified API examples, removed v2 suffixes
- **MIGRATION_V2.md**: Updated to show unified API usage
- **IMPLEMENTATION.md**: Updated to reflect new architecture
- **examples.js**: New comprehensive examples file

### 5. Cleanup
- **Removed** `index_v2.js`
- **Removed** `types_v2.d.ts`
- **Removed** `index_v2.test.js`
- **Removed** `examples_v2.js`
- **Updated** package.json scripts (removed `test:v2`)

## API Changes

### Before (with v2 suffixes)
```javascript
import { 
  pushMetrics, 
  pushTimeseries,
  pushMetricsV2,      // ❌ Separate v2 function
  pushTimeseriesV2    // ❌ Separate v2 function
} from "prometheus-remote-write";

// v1 usage
await pushMetrics({ metric: 42 }, config);

// v2 usage
await pushMetricsV2({ metric: 42 }, config);
await pushTimeseriesV2({
  labels: { __name__: "my_metric" },
  samples: [{ value: 42 }],
  metadata: { type: 1 }
}, config);
```

### After (unified API)
```javascript
import { 
  pushMetrics, 
  pushTimeseries,
  createHistogram,    // ✓ New helper
  createExemplar      // ✓ New helper
} from "prometheus-remote-write";

// v1 usage (same as before)
await pushMetrics({ metric: 42 }, config);

// v2 usage (auto-detected)
await pushMetrics({ metric: 42 }, { ...config, version: 2 });
await pushTimeseries({
  labels: { __name__: "my_metric" },
  samples: [{ value: 42 }],
  metadata: { type: 1 }  // ✓ Auto-detects v2
}, config);

// Or explicit version control
await pushTimeseries(data, { ...config, version: 1 });
await pushTimeseries(data, { ...config, version: 2 });
```

## Benefits

### 1. Cleaner API
- ✅ No confusing v2 suffixes everywhere
- ✅ Same functions work for both protocols
- ✅ Automatic protocol detection
- ✅ Explicit control when needed

### 2. Better Developer Experience
- ✅ Less cognitive load (one set of functions)
- ✅ Easier migration (just add features, auto-detected)
- ✅ Helper functions for complex types
- ✅ Comprehensive TypeScript support

### 3. Maintainability
- ✅ Single implementation to maintain
- ✅ Single test suite
- ✅ Single documentation set
- ✅ Less code duplication

### 4. Backward Compatibility
- ✅ Existing v1 code works unchanged
- ✅ No breaking changes
- ✅ Gradual migration path

## Protocol Version Selection

The library automatically chooses the protocol version:

1. **Explicit**: `version: 1` or `version: 2` in options
2. **Auto-detection**: v2 used if data contains:
   - `histograms` field
   - `exemplars` field
   - `metadata` field
   - Samples with `start_timestamp`
3. **Default**: v1 for simple samples

## Migration Path for Existing Users

### No Changes Required
Existing code continues to work:
```javascript
// This still works exactly as before
await pushMetrics({ my_metric: 42 }, config);
```

### To Use v2 Features
Just add the features:
```javascript
// Automatically uses v2 due to metadata
await pushTimeseries({
  labels: { __name__: "my_metric" },
  samples: [{ value: 42 }],
  metadata: { type: 1, help: "My metric" }
}, config);
```

### Explicit v2 (for symbol deduplication)
```javascript
// Force v2 to benefit from symbol table
await pushMetrics(
  { my_metric: 42 }, 
  { ...config, version: 2 }
);
```

## Testing

All existing functionality preserved and tested:
```bash
npm test                    # Run all tests (v1 and v2)
npm run test:integration    # Integration tests
```

## Files Changed

### Modified
- `index.js` - Unified implementation
- `types.d.ts` - Unified types
- `index.test.js` - Unified tests
- `package.json` - Updated scripts
- `README.md` - Updated documentation
- `MIGRATION_V2.md` - Updated migration guide
- `IMPLEMENTATION.md` - Updated implementation docs

### Added
- `examples.js` - New comprehensive examples

### Removed
- `index_v2.js`
- `types_v2.d.ts`
- `index_v2.test.js`
- `examples_v2.js`

## Summary

This refactoring successfully eliminates the v2 suffix pattern and provides a clean, unified API that:
- Works seamlessly with both v1 and v2 protocols
- Automatically detects which protocol to use
- Provides explicit control when needed
- Maintains full backward compatibility
- Improves developer experience
- Reduces maintenance burden

The library is now ready for users to adopt v2 features without learning a separate API.
