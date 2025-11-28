#!/usr/bin/env node

/**
 * Verification script to ensure the refactoring is complete and working
 */

const lib = require('./index.js');
const assert = require('assert');

console.log('=== Verifying Refactoring ===\n');

// Test 1: Check exports
console.log('Test 1: Verify exports');
const expectedExports = [
  'buildSymbolTable',
  'createExemplar',
  'createHistogram',
  'deserialize',
  'labelsToRefs',
  'loadProto',
  'pushMetrics',
  'pushTimeseries',
  'serialize'
];

const actualExports = Object.keys(lib).sort();
assert.deepStrictEqual(actualExports, expectedExports, 'Exports mismatch');
console.log('✅ All expected functions exported');

// Test 2: Verify no V2 suffixes
console.log('\nTest 2: Verify no V2 suffixes in exports');
const v2Suffixes = actualExports.filter(name => name.includes('V2') || name.includes('_v2'));
assert.strictEqual(v2Suffixes.length, 0, 'Found V2 suffixes in exports');
console.log('✅ No V2 suffixes found');

// Test 3: Verify helper functions exist
console.log('\nTest 3: Verify helper functions');
assert.strictEqual(typeof lib.createHistogram, 'function', 'createHistogram not a function');
assert.strictEqual(typeof lib.createExemplar, 'function', 'createExemplar not a function');
console.log('✅ Helper functions available');

// Test 4: Test createHistogram
console.log('\nTest 4: Test createHistogram helper');
const histogram = lib.createHistogram({
  count_int: 100,
  sum: 45.5,
  schema: 0,
  positive_spans: [{ offset: 0, length: 3 }],
  positive_deltas: [10, 15, 20],
});
assert.strictEqual(histogram.count_int, 100, 'Histogram count mismatch');
assert.strictEqual(histogram.sum, 45.5, 'Histogram sum mismatch');
assert.strictEqual(histogram.schema, 0, 'Histogram schema mismatch');
console.log('✅ createHistogram works correctly');

// Test 5: Test createExemplar
console.log('\nTest 5: Test createExemplar helper');
const exemplar = lib.createExemplar(42.5, { trace_id: 'abc123' });
assert.strictEqual(exemplar.value, 42.5, 'Exemplar value mismatch');
assert.deepStrictEqual(exemplar.labels, { trace_id: 'abc123' }, 'Exemplar labels mismatch');
assert.ok(exemplar.timestamp > 0, 'Exemplar timestamp not set');
console.log('✅ createExemplar works correctly');

// Test 6: Test symbol table building
console.log('\nTest 6: Test symbol table building');
const timeseries = [
  {
    labels: { __name__: 'metric1', instance: 'server1' },
    samples: [{ value: 1 }]
  },
  {
    labels: { __name__: 'metric2', instance: 'server1' },
    samples: [{ value: 2 }]
  }
];
const { symbols, symbolMap } = lib.buildSymbolTable(timeseries);
assert.strictEqual(symbols[0], '', 'First symbol should be empty string');
assert.ok(symbols.includes('__name__'), 'Symbol table should include __name__');
assert.ok(symbols.includes('metric1'), 'Symbol table should include metric1');
assert.ok(symbols.includes('instance'), 'Symbol table should include instance');
assert.ok(symbols.includes('server1'), 'Symbol table should include server1');
console.log('✅ Symbol table building works correctly');

// Test 7: Test labelsToRefs
console.log('\nTest 7: Test labelsToRefs');
const labels = { __name__: 'test', job: 'app' };
const { symbolMap: testMap } = lib.buildSymbolTable([{ labels, samples: [] }]);
const refs = lib.labelsToRefs(labels, testMap);
assert.strictEqual(refs.length % 2, 0, 'Refs should be pairs');
assert.ok(refs.length > 0, 'Refs should not be empty');
console.log('✅ labelsToRefs works correctly');

// Test 8: Verify no old files exist
console.log('\nTest 8: Verify old v2 files removed');
const fs = require('fs');
const oldFiles = [
  'index_v2.js',
  'types_v2.d.ts',
  'index_v2.test.js',
  'examples_v2.js'
];
const existingOldFiles = oldFiles.filter(f => fs.existsSync(f));
assert.strictEqual(existingOldFiles.length, 0, `Old files still exist: ${existingOldFiles.join(', ')}`);
console.log('✅ Old v2 files removed');

// Test 9: Verify new files exist
console.log('\nTest 9: Verify new files exist');
const newFiles = [
  'index.js',
  'types.d.ts',
  'index.test.js',
  'examples.js',
  'REFACTORING_SUMMARY.md',
  'CHANGELOG.md'
];
const missingFiles = newFiles.filter(f => !fs.existsSync(f));
assert.strictEqual(missingFiles.length, 0, `Missing files: ${missingFiles.join(', ')}`);
console.log('✅ All new files present');

// Test 10: Syntax validation
console.log('\nTest 10: Verify JavaScript syntax');
try {
  require('./index.js');
  require('./index.test.js');
  require('./test-integration.js');
  require('./examples.js');
  console.log('✅ All JavaScript files have valid syntax');
} catch (e) {
  assert.fail(`Syntax error: ${e.message}`);
}

console.log('\n' + '='.repeat(50));
console.log('🎉 ALL VERIFICATION TESTS PASSED!');
console.log('='.repeat(50));
console.log('\nRefactoring Summary:');
console.log('  • Unified API without v2 suffixes');
console.log('  • Auto-detection of protocol version');
console.log('  • Helper functions for v2 features');
console.log('  • Full backward compatibility');
console.log('  • Single test suite and documentation');
console.log('\nNext steps:');
console.log('  1. Run: npm test');
console.log('  2. Run: npm run test:integration');
console.log('  3. Review: CHANGELOG.md');
console.log('  4. Review: REFACTORING_SUMMARY.md');
