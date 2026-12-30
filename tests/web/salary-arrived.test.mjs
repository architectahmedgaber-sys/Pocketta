// "Salary arrived": the salary is never written by itself; the button writes it and starts the new month that day.
// Run: node tests/web/salary-arrived.test.mjs
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
const R = await import('../../web/js/store.js');
const C = await import('../../web/js/core.js');
const d = (y, m, day) => C.epochOf(y, m, day);
const sal = (cycle) => R.data.txns.filter((t) => t.source === 'SALARY' && cycle.contains(t.epochDay));

R.ensureSeeded(); R.data.wallets.push({ id: 1, name: 'Money', type: 'CASH', currency: 'EGP', opening: 0, sort: 0, archived: false });
R.setSetting('onboarded', true); R.setSetting('salary', 10000); R.setSetting('salaryDay', 1); R.setSetting('cycleStart', 1);

// Existing data: the running month (Dec 2026) already has its salary. The first run only saves that month as the first start.
const dec1 = d(2026, 12, 1);
R.data.txns.push({ id: 900, type: 'INCOME', amount: 10000, currency: 'EGP', rate: 1, walletId: 1, categoryId: 0, note: 'Salary', epochDay: dec1, source: 'SALARY' });
R.ensureSalary(d(2026, 12, 20));
assert.equal(R.S().cycleStarts, String(dec1), 'the running month is saved as the first month');
const before = R.home(d(2026, 12, 20));
R.ensureSalary(d(2026, 12, 20));
assert.equal(R.S().cycleStarts, String(dec1), 'saving the first month happens once');
assert.deepEqual(R.home(d(2026, 12, 20)).cycle.start, before.cycle.start);

// January 1 comes and the salary does NOT appear by itself; December just keeps going.
R.ensureSalary(d(2027, 1, 1)); R.ensureSalary(d(2027, 1, 5));
assert.equal(R.data.txns.filter((t) => t.source === 'SALARY').length, 1, 'no automatic salary');
const late = R.home(d(2027, 1, 5));
assert.equal(late.cycle.start, dec1); assert.equal(late.cycle.nextStart, d(2027, 1, 6));
assert.deepEqual(R.salaryWatch(d(2027, 1, 5)), { expected: d(2027, 1, 1), late: 4 });

// An early payment dated on the expected day moves to the arrival day when the salary comes later.
R.data.txns.push({ id: 901, type: 'EXPENSE', amount: 300, currency: 'EGP', rate: 1, walletId: 1, categoryId: 0, note: 'early bill', epochDay: d(2027, 1, 1), source: 'BILL', sourceId: 5 });
R.data.txns.push({ id: 902, type: 'EXPENSE', amount: 40, currency: 'EGP', rate: 1, walletId: 1, categoryId: 0, note: 'lunch', epochDay: d(2027, 1, 4) });

// Rules: not the same day as the last start, not in the future, no empty amount.
assert.equal(R.salaryArrived(dec1, 10000, d(2027, 1, 5)), false);
assert.equal(R.salaryArrived(d(2027, 1, 6), 10000, d(2027, 1, 5)), false);
assert.equal(R.salaryArrived(d(2027, 1, 5), 0, d(2027, 1, 5)), false);

// Salary arrived on Jan 5.
assert.equal(R.salaryArrived(d(2027, 1, 5), 10500, d(2027, 1, 5)), true);
assert.equal(R.S().cycleStarts, `${dec1},${d(2027, 1, 5)}`);
const decCycle = C.cycleFor(d(2027, 1, 4), 1), janCycle = C.cycleFor(d(2027, 1, 6), 1);
assert.deepEqual([decCycle.start, decCycle.nextStart], [dec1, d(2027, 1, 5)], 'old month ends the day the salary arrived');
assert.deepEqual([janCycle.start, janCycle.nextStart], [d(2027, 1, 5), d(2027, 2, 1)]);
assert.equal(sal(janCycle).length, 1); assert.equal(sal(janCycle)[0].amount, 10500);
assert.equal(sal(decCycle).length, 1, 'December keeps its own salary only');
assert.equal(R.data.txns.find((t) => t.id === 901).epochDay, d(2027, 1, 5), 'early payment moved into the new month');
assert.equal(R.data.txns.find((t) => t.id === 902).epochDay, d(2027, 1, 4), 'a normal expense stays where it was');
const h = R.home(d(2027, 1, 6));
assert.equal(h.cycle.start, d(2027, 1, 5)); assert.equal(h.salaryExpected, 0);
assert.deepEqual(R.salaryWatch(d(2027, 1, 6)).late, 0);
assert.equal(R.salaryYm(d(2027, 1, 6)), R.salaryYm(d(2027, 1, 20)), 'same month name for the whole month');

// Backup keeps it: the saved text travels with the settings.
const json = R.exportJson();
assert.ok(JSON.parse(json).settings.cycleStarts.includes(String(d(2027, 1, 5))));
assert.equal(R.importJson(json), true);
assert.equal(C.cycleFor(d(2027, 1, 6), 1).start, d(2027, 1, 5), 'after import the months are the same');
console.log('salary-arrived: ok');
