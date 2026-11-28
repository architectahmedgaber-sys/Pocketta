// Wealth chart worked out from the account, and gold buy/sell bookkeeping. Run: node tests/web/wealth-gold.test.mjs
import assert from 'node:assert/strict';
import * as C from '../../web/js/core.js';
const eq = assert.deepEqual;

// Opening 1000, +500 on day 98, -200 on day 99, and a record dated day 105 (the future) that must never show.
const moves = [[98, 500], [99, -200], [105, -9000]];
const h = C.wealthDerive(1000, moves, 100, 3);
eq(h.map((p) => p[0]), [97, 98, 99, 100]);
eq(h.map((p) => p[1]), [1000, 1500, 1300, 1300]);
// Fixing the balance by hand moves the opening: the whole line shifts, no jump.
const fixed = C.wealthDerive(1200, moves, 100, 3);
eq(fixed.map((p) => p[1]), h.map((p) => p[1] + 200));
assert.equal(C.wealthChange(fixed, 100, 3), C.wealthChange(h, 100, 3));

// Gold: oldest purchases go first.
const buys = [{ karat: '21', grams: 10, price: 3000, day: 50 }, { karat: '24', grams: 5, price: 3500, day: 60 }, { karat: '21', grams: 4, price: 3200, day: 40 }];
assert.equal(C.goldGramsOf(buys, '21'), 14);
const r = C.goldSell(buys, '21', 6);
assert.equal(r.cost, 4 * 3200 + 2 * 3000);
assert.equal(C.goldGramsOf(r.buys, '21'), 8);
assert.equal(C.goldGramsOf(r.buys, '24'), 5);
assert.equal(buys[0].grams, 10); // the original list is untouched
assert.equal(C.goldSell(buys, '21', 14.5), null);
assert.equal(C.goldSell(buys, '18', 1), null);
assert.equal(C.goldSell(buys, '21', 14).buys.filter((b) => b.karat === '21').length, 0);
console.log('wealth-gold ok');
