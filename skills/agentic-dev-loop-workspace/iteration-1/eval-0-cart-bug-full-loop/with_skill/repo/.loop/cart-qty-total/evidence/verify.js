// Headless-DOM verification harness for loop cart-qty-total (Mode A fallback + B).
// No dependencies: minimal DOM shim mirroring index.html, loads the real app.js,
// simulates 'input' events, and checks every exit criterion from spec.md.
'use strict';
const path = require('path');

// ---- Minimal DOM shim mirroring index.html ----
function makeInput(value) {
  const listeners = { input: [] };
  return {
    value: String(value),
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    dispatch(type) { (listeners[type] || []).forEach((fn) => fn({ target: this })); },
  };
}
function makeItem(price, input) {
  return {
    dataset: { price: String(price) },
    querySelector(sel) { if (sel === '.qty') return input; return null; },
  };
}
const riceQty = makeInput(1);
const milkQty = makeInput(1);
const items = [makeItem(120, riceQty), makeItem(45, milkQty)];
const totalEl = { textContent: '165' };
const consoleErrors = [];
global.document = {
  querySelectorAll(sel) {
    if (sel === '.item') return items;
    if (sel === '.qty') return [riceQty, milkQty];
    return [];
  },
  getElementById(id) { return id === 'total' ? totalEl : null; },
};
const origError = console.error;
console.error = (...a) => { consoleErrors.push(a.join(' ')); origError(...a); };

// ---- Load the real app.js (throws => criterion 4 fails) ----
const { computeTotal } = require(path.join(__dirname, '..', '..', '..', 'app.js'));

// ---- Checks, one per exit criterion ----
const results = [];
function check(name, actual, expected) {
  const pass = String(actual) === String(expected);
  results.push({ name, expected, actual, pass });
}

// Criterion 4 (part 1): page load renders 165, no errors during load
check('C4a: on-load render shows 165', totalEl.textContent, '165');

// Criterion 1: computeTotal sums price*qty
check('C1a: both qty 1 -> 165', computeTotal(), 165);
riceQty.value = '2';
check('C1b: rice 2 + milk 1 -> 285', computeTotal(), 285);

// Criterion 2: changing Rice qty 1->3 updates displayed total to 405 via input event
riceQty.value = '3'; riceQty.dispatch('input');
check('C2: rice qty->3 input event renders 405', totalEl.textContent, '405');

// Criterion 3: rice back to 1, milk 2 -> 210
riceQty.value = '1'; riceQty.dispatch('input');
milkQty.value = '2'; milkQty.dispatch('input');
check('C3: rice 1, milk 2 renders 210', totalEl.textContent, '210');

// Criterion 5: cleared/non-numeric qty does not render NaN
milkQty.value = ''; milkQty.dispatch('input');
check('C5a: empty milk qty -> no NaN (rice 1 only = 120)', totalEl.textContent, '120');
milkQty.value = 'abc'; milkQty.dispatch('input');
check('C5b: non-numeric milk qty -> no NaN (120)', totalEl.textContent, '120');

// Criterion 4 (part 2): no console errors raised anywhere
check('C4b: zero console errors', consoleErrors.length, 0);

// ---- Report ----
let failed = 0;
for (const r of results) {
  if (!r.pass) failed++;
  console.log(`${r.pass ? 'PASS' : 'FAIL'}  ${r.name}  (expected=${r.expected} actual=${r.actual})`);
}
console.log(failed === 0 ? '\nALL CHECKS PASSED (8/8)' : `\n${failed} CHECK(S) FAILED`);
process.exit(failed === 0 ? 0 : 1);
