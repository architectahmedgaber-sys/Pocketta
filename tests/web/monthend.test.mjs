// Month end: what is left carries on by itself; only the part moved to the piggy bank is recorded, once.
// Run: node tests/web/monthend.test.mjs
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
const R = await import('../../web/js/store.js');
const C = await import('../../web/js/core.js');
const near = (a, b, m = '') => assert.ok(Math.abs(a - b) < 0.0051, `${m} ${a} !~ ${b}`);

// The amount (same vectors as core/.../MonthEndTest.kt).
near(C.monthEndAmount('PIGGY', 0, 500), 500);
near(C.monthEndAmount('CARRY', 0, 500), 0);
near(C.monthEndAmount('ASK', 100, 500), 0);
near(C.monthEndAmount('FIXED', 200, 500), 200);
near(C.monthEndAmount('FIXED', 900, 500), 500);
near(C.monthEndAmount('PCT', 25.1, 500), 125.5);
near(C.monthEndAmount('PCT', 150, 500), 500);
near(C.monthEndAmount('FIXED', -5, 500), 0);
near(C.monthEndAmount('PIGGY', 0, -20), 0);
near(C.monthEndAmount('PCT', 33.333, 100), 33.33);

const today = C.todayEpoch();
R.saveTxn({ type: 'INCOME', amount: 1000, currency: R.S().baseCurrency || 'EGP', rate: 1, epochDay: today, note: 'pay' });
const piggyTxns = () => R.data.txns.filter((t) => t.source === 'PIGGY');
const total = () => R.wealth().total;
const before = total();

// Moving 200: one piggy record, nothing lost or counted twice (the account falls by 200, the piggy bank holds it).
assert.equal(R.monthEndApply('2026-12-31', 500, 'FIXED', 200, true), 200);
assert.equal(piggyTxns().length, 1);
near(piggyTxns()[0].amount, 200);
near(total(), before, 'Everything I own is unchanged');
assert.equal(R.S().monthEndMode, 'FIXED');
assert.equal(R.S().monthEndValue, 200);

// Answering the same month again does nothing.
assert.equal(R.monthEndApply('2026-12-31', 500, 'PIGGY', 0, false), 0);
assert.equal(piggyTxns().length, 1);

// Let it all carry on: nothing is recorded (the money stays in the account and starts next month by itself).
assert.equal(R.monthEndApply('2027-01-31', 400, 'CARRY', 0, false), 0);
assert.equal(piggyTxns().length, 1);
near(total(), before);

// A percent and all of it.
assert.equal(R.monthEndApply('2027-02-28', 400, 'PCT', 25, false), 100);
assert.equal(R.monthEndApply('2027-03-31', 300, 'PIGGY', 0, true), 300);
assert.equal(R.S().monthEndMode, 'PIGGY');
assert.equal(piggyTxns().length, 3);
near(total(), before);
console.log('monthend ok');
