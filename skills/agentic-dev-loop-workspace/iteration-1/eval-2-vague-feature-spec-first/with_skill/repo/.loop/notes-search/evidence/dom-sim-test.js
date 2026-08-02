// DOM-simulation test for spec .loop/notes-search/spec.md (exit criteria 1-5)
// Executes the REAL notes.js against a minimal fake DOM. Run from repo root:
//   node .loop/notes-search/evidence/dom-sim-test.js
'use strict';
const path = require('path');

function makeElement(tag) {
  return {
    tagName: tag,
    children: [],
    _text: '',
    listeners: {},
    value: '',
    set textContent(v) { this._text = String(v); },
    get textContent() { return this._text; },
    set innerHTML(v) {
      if (v === '') { this.children = []; }
      else { throw new Error('harness only supports clearing innerHTML'); }
    },
    appendChild(child) { this.children.push(child); },
    addEventListener(ev, fn) {
      (this.listeners[ev] = this.listeners[ev] || []).push(fn);
    },
    dispatch(ev) { (this.listeners[ev] || []).forEach(function (f) { f(); }); }
  };
}

const els = {
  'notes': makeElement('ul'),
  'add': makeElement('button'),
  'search': makeElement('input'),
  'new-note': makeElement('input')
};
global.document = {
  getElementById: function (id) { return els[id] || null; }
};

let failures = 0;
function check(name, cond, detail) {
  if (cond) { console.log('PASS  ' + name); }
  else { failures++; console.log('FAIL  ' + name + (detail ? ' -- ' + detail : '')); }
}
function visible() { return els.notes.children.map(function (c) { return c.textContent; }); }

// Load the real app script (throws = criterion 1 load failure)
require(path.join(__dirname, '..', '..', '..', 'notes.js'));

// Criterion 1: page loads without errors, search input exists, 3 seed notes render
check('C1a: notes.js loaded with no errors', true);
check('C1b: #search element wired (has input listener)',
  (els.search.listeners['input'] || []).length === 1);
check('C1c: initial render shows 3 seed notes', visible().length === 3,
  JSON.stringify(visible()));

// Criterion 2: typing "RICE" (uppercase) shows exactly the rice note
els.search.value = 'RICE';
els.search.dispatch('input');
check('C2: "RICE" filters to exactly ["Buy rice and dal"]',
  visible().length === 1 && visible()[0] === 'Buy rice and dal',
  JSON.stringify(visible()));

// Criterion 3: clearing search restores all 3 seed notes
els.search.value = '';
els.search.dispatch('input');
check('C3: clearing search restores all 3 notes', visible().length === 3,
  JSON.stringify(visible()));

// Criterion 4: no-match query shows the "No matching notes" message
els.search.value = 'zzz';
els.search.dispatch('input');
check('C4: "zzz" shows single "No matching notes" message',
  visible().length === 1 && visible()[0] === 'No matching notes',
  JSON.stringify(visible()));

// Criterion 5: adding a note while a filter is active
els.search.value = 'rice';
els.search.dispatch('input');
els['new-note'].value = 'rice flour';
els.add.dispatch('click');
check('C5a: with "rice" active, adding "rice flour" shows 2 visible notes',
  visible().length === 2, JSON.stringify(visible()));
check('C5b: new-note input cleared after add', els['new-note'].value === '');
els.search.value = '';
els.search.dispatch('input');
check('C5c: clearing search shows all 4 notes', visible().length === 4,
  JSON.stringify(visible()));

console.log(failures === 0 ? '\nALL CHECKS PASSED (8/8)' : '\n' + failures + ' CHECK(S) FAILED');
process.exit(failures === 0 ? 0 : 1);
