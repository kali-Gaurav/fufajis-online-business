const notes = [
  'Buy rice and dal',
  'Call supplier about Friday delivery',
  'Renew shop insurance'
];

// ---------------------------------------------------------------------------
// Pure search logic (unit-testable in Node, no DOM required)
// ---------------------------------------------------------------------------

// Split a query into lowercase terms ("supplier  Friday " -> ["supplier","friday"]).
function parseQuery(query) {
  return String(query || '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
}

// Case-insensitive AND-match: note must contain every term.
function noteMatches(note, terms) {
  const haystack = note.toLowerCase();
  return terms.every(function (t) { return haystack.indexOf(t) !== -1; });
}

// Filter a list of note strings by a raw query. Empty query returns all.
function filterNotes(query, list) {
  const terms = parseQuery(query);
  if (terms.length === 0) return list.slice();
  return list.filter(function (n) { return noteMatches(n, terms); });
}

// Split text into segments marking which parts matched any term.
// Returns [{ text, match }] covering the whole string, in order.
// Overlapping/adjacent term hits are merged into one match segment.
function splitByMatches(text, query) {
  const terms = parseQuery(query);
  if (terms.length === 0 || !text) return [{ text: text, match: false }];

  const lower = text.toLowerCase();
  const ranges = [];
  terms.forEach(function (term) {
    let from = 0;
    let idx;
    while ((idx = lower.indexOf(term, from)) !== -1) {
      ranges.push([idx, idx + term.length]);
      from = idx + 1;
    }
  });
  if (ranges.length === 0) return [{ text: text, match: false }];

  // Merge overlapping/adjacent ranges.
  ranges.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
  const merged = [ranges[0].slice()];
  for (let i = 1; i < ranges.length; i++) {
    const last = merged[merged.length - 1];
    if (ranges[i][0] <= last[1]) {
      last[1] = Math.max(last[1], ranges[i][1]);
    } else {
      merged.push(ranges[i].slice());
    }
  }

  const segments = [];
  let pos = 0;
  merged.forEach(function (r) {
    if (r[0] > pos) segments.push({ text: text.slice(pos, r[0]), match: false });
    segments.push({ text: text.slice(r[0], r[1]), match: true });
    pos = r[1];
  });
  if (pos < text.length) segments.push({ text: text.slice(pos), match: false });
  return segments;
}

// ---------------------------------------------------------------------------
// DOM rendering
// ---------------------------------------------------------------------------

function renderNotes(list, query) {
  const ul = document.getElementById('notes');
  ul.innerHTML = '';
  list.forEach(function (n) {
    const li = document.createElement('li');
    // XSS-safe highlighting: text nodes + <mark> elements, never innerHTML.
    splitByMatches(n, query).forEach(function (seg) {
      if (seg.match) {
        const mark = document.createElement('mark');
        mark.textContent = seg.text;
        li.appendChild(mark);
      } else {
        li.appendChild(document.createTextNode(seg.text));
      }
    });
    ul.appendChild(li);
  });
}

function render() {
  const query = document.getElementById('search').value;
  const active = parseQuery(query).length > 0;
  const visible = filterNotes(query, notes);

  renderNotes(visible, query);

  const count = document.getElementById('result-count');
  count.hidden = !active;
  count.textContent = active
    ? visible.length + ' of ' + notes.length + ' note' + (notes.length === 1 ? '' : 's')
    : '';

  const empty = document.getElementById('empty-state');
  empty.hidden = !(active && visible.length === 0);
  empty.textContent = empty.hidden ? '' : 'No notes match "' + query.trim() + '"';

  document.getElementById('clear-search').style.display = query ? 'inline' : 'none';
}

function clearSearch() {
  const search = document.getElementById('search');
  search.value = '';
  render();
  search.focus();
}

// ---------------------------------------------------------------------------
// Wiring (browser only; skipped when required under Node for tests)
// ---------------------------------------------------------------------------

if (typeof document !== 'undefined') {
  document.getElementById('add').addEventListener('click', function () {
    const input = document.getElementById('new-note');
    if (input.value.trim()) {
      notes.push(input.value.trim());
      input.value = '';
      render(); // keeps the active filter applied
    }
  });

  document.getElementById('search').addEventListener('input', render);
  document.getElementById('search').addEventListener('keydown', function (e) {
    if (e.key === 'Escape') clearSearch();
  });
  document.getElementById('clear-search').addEventListener('click', clearSearch);

  render();
}

// Node/CommonJS export for unit tests.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { parseQuery: parseQuery, noteMatches: noteMatches, filterNotes: filterNotes, splitByMatches: splitByMatches };
}
