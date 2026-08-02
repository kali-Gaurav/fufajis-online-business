// Unit tests for the pure search logic in notes.js.
// Run with: node notes.test.js
const assert = require('assert');
const { parseQuery, noteMatches, filterNotes, splitByMatches } = require('./notes.js');

const NOTES = [
  'Buy rice and dal',
  'Call supplier about Friday delivery',
  'Renew shop insurance'
];

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('ok - ' + name);
}

// parseQuery
test('parseQuery: splits and lowercases terms', function () {
  assert.deepStrictEqual(parseQuery('  Supplier   FRIDAY '), ['supplier', 'friday']);
});
test('parseQuery: empty/whitespace/null -> no terms', function () {
  assert.deepStrictEqual(parseQuery(''), []);
  assert.deepStrictEqual(parseQuery('   '), []);
  assert.deepStrictEqual(parseQuery(null), []);
});

// filterNotes
test('filterNotes: empty query returns all notes (copy, not same array)', function () {
  const out = filterNotes('', NOTES);
  assert.deepStrictEqual(out, NOTES);
  assert.notStrictEqual(out, NOTES);
});
test('filterNotes: simple substring match', function () {
  assert.deepStrictEqual(filterNotes('rice', NOTES), ['Buy rice and dal']);
});
test('filterNotes: case-insensitive', function () {
  assert.deepStrictEqual(filterNotes('RICE', NOTES), ['Buy rice and dal']);
});
test('filterNotes: multi-term AND, order-independent', function () {
  assert.deepStrictEqual(filterNotes('friday supplier', NOTES),
    ['Call supplier about Friday delivery']);
});
test('filterNotes: AND semantics exclude partial matches', function () {
  assert.deepStrictEqual(filterNotes('rice friday', NOTES), []);
});
test('filterNotes: no match -> empty array', function () {
  assert.deepStrictEqual(filterNotes('zzz', NOTES), []);
});
test('filterNotes: does not mutate input', function () {
  const copy = NOTES.slice();
  filterNotes('rice', NOTES);
  assert.deepStrictEqual(NOTES, copy);
});

// noteMatches
test('noteMatches: every term must be present', function () {
  assert.strictEqual(noteMatches('Call supplier about Friday delivery', ['supplier', 'friday']), true);
  assert.strictEqual(noteMatches('Call supplier about Friday delivery', ['supplier', 'rice']), false);
});

// splitByMatches
test('splitByMatches: empty query -> single non-match segment', function () {
  assert.deepStrictEqual(splitByMatches('Buy rice', ''), [{ text: 'Buy rice', match: false }]);
});
test('splitByMatches: marks matched substring, preserves original casing', function () {
  assert.deepStrictEqual(splitByMatches('Buy Rice and dal', 'rice'), [
    { text: 'Buy ', match: false },
    { text: 'Rice', match: true },
    { text: ' and dal', match: false }
  ]);
});
test('splitByMatches: segments reassemble to original text', function () {
  const text = 'Call supplier about Friday delivery';
  const joined = splitByMatches(text, 'supplier friday').map(s => s.text).join('');
  assert.strictEqual(joined, text);
});
test('splitByMatches: multiple occurrences all marked', function () {
  const segs = splitByMatches('aba aba', 'aba');
  assert.deepStrictEqual(segs, [
    { text: 'aba', match: true },
    { text: ' ', match: false },
    { text: 'aba', match: true }
  ]);
});
test('splitByMatches: overlapping terms merge into one segment', function () {
  // "abc" + "bcd" overlap inside "abcd"
  assert.deepStrictEqual(splitByMatches('xabcdy', 'abc bcd'), [
    { text: 'x', match: false },
    { text: 'abcd', match: true },
    { text: 'y', match: false }
  ]);
});
test('splitByMatches: match at start and end of string', function () {
  assert.deepStrictEqual(splitByMatches('rice', 'rice'), [{ text: 'rice', match: true }]);
});
test('splitByMatches: no hit -> single non-match segment', function () {
  assert.deepStrictEqual(splitByMatches('Buy rice', 'zzz'), [{ text: 'Buy rice', match: false }]);
});
test('splitByMatches: overlapping self-repeat (aaa in aaaa) merges', function () {
  assert.deepStrictEqual(splitByMatches('aaaa', 'aaa'), [{ text: 'aaaa', match: true }]);
});

console.log('\n' + passed + ' tests passed');
