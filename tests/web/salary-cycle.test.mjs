// The same vectors as core/src/test/kotlin/.../SalaryCycleTest.kt, run against web/js/core.js.
// Run: node tests/web/salary-cycle.test.mjs
import assert from 'node:assert/strict';
import * as C from '../../web/js/core.js';

const d = (y, m, day) => C.epochOf(y, m, day);
const span = (c) => [c.start, c.nextStart];
const eq = (c, a, b) => assert.deepEqual(span(c), [a, b]);

// ---- no arrival saved: calendar months, the day chosen in settings ----
C.setArrivals([]);
eq(C.cycleFor(d(2026, 12, 15), 1), d(2026, 12, 1), d(2027, 1, 1));
eq(C.cycleFor(d(2026, 12, 15), 25), d(2026, 11, 25), d(2026, 12, 25));
assert.equal(C.salaryLateDays(d(2027, 1, 9), 1), 0);
assert.equal(C.expectedArrival(1), null);

// ---- one arrival (the running month is saved as the first one) ----
C.setArrivals([d(2026, 12, 1)]);
eq(C.cycleFor(d(2026, 12, 15), 1), d(2026, 12, 1), d(2027, 1, 1));
eq(C.cycleFor(d(2026, 11, 15), 1), d(2026, 11, 1), d(2026, 12, 1)); // old months stay calendar
eq(C.cycleFor(d(2026, 11, 30), 1), d(2026, 11, 1), d(2026, 12, 1));
// the salary day passes and nothing was pressed: the month keeps going, its end moves to tomorrow
eq(C.cycleFor(d(2027, 1, 1), 1), d(2026, 12, 1), d(2027, 1, 2));
eq(C.cycleFor(d(2027, 1, 5), 1), d(2026, 12, 1), d(2027, 1, 6));
assert.equal(C.cycleFor(d(2027, 1, 5), 1).daysLeftIncluding(d(2027, 1, 5)), 1);
assert.equal(C.expectedArrival(1), d(2027, 1, 1));
assert.equal(C.salaryLateDays(d(2026, 12, 31), 1), 0);
assert.equal(C.salaryLateDays(d(2027, 1, 1), 1), 0); // the expected day itself is not late yet
assert.equal(C.salaryLateDays(d(2027, 1, 2), 1), 1);
assert.equal(C.salaryLateDays(d(2027, 1, 5), 1), 4);

// ---- the salary came early (Dec 29): the old month ends there, the new one is named after January ----
C.setArrivals([d(2026, 12, 1), d(2026, 12, 29)]);
eq(C.cycleFor(d(2026, 12, 20), 1), d(2026, 12, 1), d(2026, 12, 29));
eq(C.cycleFor(d(2026, 12, 28), 1), d(2026, 12, 1), d(2026, 12, 29));
eq(C.cycleFor(d(2026, 12, 29), 1), d(2026, 12, 29), d(2027, 2, 1));
eq(C.cycleFor(d(2027, 1, 20), 1), d(2026, 12, 29), d(2027, 2, 1));
assert.equal(C.expectedArrival(1), d(2027, 2, 1));
assert.equal(C.labelMonthIdx(d(2026, 12, 29), 1), 2027 * 12 + 0);

// ---- the salary came late (Jan 3): the old month ran until then ----
C.setArrivals([d(2026, 12, 1), d(2027, 1, 3)]);
eq(C.cycleFor(d(2027, 1, 2), 1), d(2026, 12, 1), d(2027, 1, 3));
eq(C.cycleFor(d(2027, 1, 3), 1), d(2027, 1, 3), d(2027, 2, 1));
eq(C.cycleFor(d(2027, 1, 20), 1), d(2027, 1, 3), d(2027, 2, 1));
assert.equal(C.labelMonthIdx(d(2027, 1, 3), 1), 2027 * 12 + 0);

// ---- previous cycle of an arrival month ----
C.setArrivals([d(2026, 12, 1), d(2026, 12, 29)]);
const cur = C.cycleFor(d(2026, 12, 30), 1);
eq(C.previousCycle(cur, 1), d(2026, 12, 1), d(2026, 12, 29));
eq(C.previousCycle(C.previousCycle(cur, 1), 1), d(2026, 11, 1), d(2026, 12, 1));

// ---- the month after the running one is a guess until the salary arrives ----
C.setArrivals([d(2026, 12, 1)]);
const run = C.cycleFor(d(2026, 12, 15), 1);
eq(C.nextCycle(run, 1), d(2027, 1, 1), d(2027, 2, 1));
eq(C.nextCycle(C.nextCycle(run, 1), 1), d(2027, 2, 1), d(2027, 3, 1));
const lateRun = C.cycleFor(d(2027, 1, 5), 1); // late: ends tomorrow
eq(C.nextCycle(lateRun, 1), d(2027, 1, 6), d(2027, 2, 1));
C.setArrivals([d(2026, 12, 1), d(2026, 12, 29)]);
eq(C.nextCycle(C.cycleFor(d(2026, 12, 10), 1), 1), d(2026, 12, 29), d(2027, 2, 1)); // a month that has a real next one
C.setArrivals([]);
eq(C.nextCycle(C.cycleFor(d(2026, 12, 10), 1), 1), d(2027, 1, 1), d(2027, 2, 1));

// ---- saved text ----
assert.deepEqual(C.parseArrivals('20 , 10;30 x'), [20, 10, 30]);
assert.equal(C.formatArrivals([30, 10, 20, 10]), '10,20,30');
C.setArrivals([]);
console.log('salary-cycle: ok');
