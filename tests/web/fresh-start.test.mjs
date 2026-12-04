// 1.43 Start over with choices: the usual choice wipes spending and old balances and keeps installments, bills, gam'eya, loans and the salary.
// Run: node tests/web/fresh-start.test.mjs
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
const R = await import('../../web/js/store.js');
const C = await import('../../web/js/core.js');
const today = C.todayEpoch();

R.ensureSeeded();
R.setSetting('salary', 10000); R.setSetting('salaryDay', 1);
R.saveTxn({ type: 'EXPENSE', amount: 50, currency: 'EGP', rate: 1, epochDay: today - 3, note: 'old' });
R.data.wallets[0].opening = 777;
R.saveInstallment({ name: 'Phone', type: 'Consumer finance', provider: 'valU', amount: 500, total: 12, paid: 4, firstDue: today - 120 });
R.saveBill({ name: 'Internet', amount: 300, currency: 'EGP', frequency: 'MONTHLY', everyN: 30, anchorDay: 1, nextDue: today + 10 });
R.saveCircle({ name: 'Gam', share: 1000, months: 10, myTurn: 5, paid: 2, firstDue: today - 60 });
R.setSetting('piggy', [{ epochDay: today - 2, amount: 100 }]);
R.setSetting('reconciles', [{ day: today - 1, walletId: 1, kind: 'ADJUST', amount: 5, note: '' }]);
const cats = R.data.categories.length;

assert.ok(R.freshBackup().includes('"txns"'));
assert.ok(R.hasFreshBackup());
R.freshStart({ ...R.FRESH_USUAL });
const d = R.data;
assert.equal(d.installments.length, 1); assert.equal(d.installments[0].paid, 4, 'paid count kept');
assert.equal(d.bills.length, 1); assert.equal(d.circles.length, 1); assert.equal(d.circles[0].paid >= 2, true);
assert.equal(d.txns.filter((t) => t.note === 'old').length, 0, 'old spending gone');
assert.equal(d.wallets[0].opening, 0, 'starting balance reset');
assert.equal(R.S().salary, 10000, 'salary setup kept');
assert.deepEqual(R.S().piggy, []); assert.deepEqual(R.S().reconciles, []);
assert.equal(d.categories.length, cats, 'categories stay');

// The real balance: the account total becomes exactly what the person types.
R.setStartingBalance(12345.5);
const total = Object.values(R.balances()).reduce((a, v) => a + v, 0);
assert.ok(Math.abs(total - 12345.5) < 0.011, 'balance matches ' + total);
assert.equal(R.S().reconciles.at(-1).kind, 'MATCH');

// Wiping everything on the list.
R.freshStart({ txns: true, goals: true, installments: true, bills: true, circles: true, loans: true, salary: true, notes: true });
assert.equal(R.data.installments.length + R.data.bills.length + R.data.circles.length, 0);
assert.equal(R.S().salary, 0);

// Undo brings the first state back.
assert.ok(R.restoreFreshBackup());
assert.equal(R.data.installments.length, 1); assert.equal(R.data.wallets[0].opening, 777);
console.log('fresh-start ok');
