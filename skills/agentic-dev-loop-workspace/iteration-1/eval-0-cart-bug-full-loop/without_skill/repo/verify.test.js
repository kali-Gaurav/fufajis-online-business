// Verification harness for computeTotal() — runs under plain Node, no deps.
// Stubs the minimal DOM surface app.js touches.
'use strict';

function makeDocument(items) {
  // items: [{ price: "120", qty: "2" }, ...]
  const itemEls = items.map(function (it) {
    return {
      dataset: { price: it.price },
      querySelector: function (sel) {
        if (sel === '.qty') return { value: it.qty };
        return null;
      },
    };
  });
  return {
    querySelectorAll: function (sel) {
      if (sel === '.item') return itemEls;
      if (sel === '.qty') {
        return items.map(function (it) {
          return { value: it.qty, addEventListener: function () {} };
        });
      }
      return [];
    },
    getElementById: function () {
      return { textContent: '' };
    },
  };
}

// app.js runs render() at load time, so install a stub before requiring it.
global.document = makeDocument([]);
const { computeTotal } = require('./app.js');

const cases = [
  { name: 'defaults (1,1) -> 165', items: [{ price: '120', qty: '1' }, { price: '45', qty: '1' }], expect: 165 },
  { name: 'rice x2, milk x1 -> 285', items: [{ price: '120', qty: '2' }, { price: '45', qty: '1' }], expect: 285 },
  { name: 'rice x2, milk x3 -> 375', items: [{ price: '120', qty: '2' }, { price: '45', qty: '3' }], expect: 375 },
  { name: 'empty qty treated as 1 -> 165', items: [{ price: '120', qty: '' }, { price: '45', qty: '1' }], expect: 165 },
  { name: 'non-numeric qty treated as 1 -> 165', items: [{ price: '120', qty: 'abc' }, { price: '45', qty: '1' }], expect: 165 },
  { name: 'zero qty clamped to 1 -> 165', items: [{ price: '120', qty: '0' }, { price: '45', qty: '1' }], expect: 165 },
  { name: 'negative qty clamped to 1 -> 165', items: [{ price: '120', qty: '-2' }, { price: '45', qty: '1' }], expect: 165 },
  { name: 'large qty rice x10, milk x10 -> 1650', items: [{ price: '120', qty: '10' }, { price: '45', qty: '10' }], expect: 1650 },
];

let failed = 0;
cases.forEach(function (c) {
  global.document = makeDocument(c.items);
  const got = computeTotal();
  const ok = got === c.expect && !Number.isNaN(got);
  if (!ok) failed++;
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + c.name + '  (got ' + got + ', expected ' + c.expect + ')');
});

console.log(failed === 0 ? '\nAll ' + cases.length + ' cases passed.' : '\n' + failed + ' case(s) FAILED.');
process.exit(failed === 0 ? 0 : 1);
