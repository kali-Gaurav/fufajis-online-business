const assert = require('assert');
const { applyCoupon } = require('../src/discount');

// 10% of 1000 = 100, under cap 150 -> 900
assert.strictEqual(applyCoupon(1000, { percent: 10, maxDiscount: 150 }), 900);

// 20% of 5000 = 1000, but cap is 200 -> expect 4800
assert.strictEqual(applyCoupon(5000, { percent: 20, maxDiscount: 200 }), 4800);

console.log('all tests passed');
