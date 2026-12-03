// The same vectors as core/src/test/kotlin/.../TrajectoryTest.kt, ReconcileTest.kt and SuggestionsTest.kt, run against web/js/extras.js.
// Run: node tests/web/v135.test.mjs
import assert from 'node:assert/strict';
import * as X from '../../web/js/extras.js';

const near = (a, b, e = 0.001) => assert.ok(Math.abs(a - b) <= e, `${a} !~ ${b}`);
const month = (start, len, ...lumps) => ({ startDay: start, length: len, perDay: Object.fromEntries(lumps.map(([d, v]) => [start + d - 1, v])) });
const past = [
  month(0, 30, [3, 1000], [15, 2000], [28, 500]),
  month(30, 30, [1, 200], [20, 4000]),
  month(60, 30, [10, 1500], [12, 1500], [29, 3000]),
];

// ---- Trajectory ----
{
  const r = X.trajCompute(90, 30, 92, { 90: 100 }, past.slice(0, 2));
  assert.equal(r.enough, false); assert.equal(r.fullCycles, 2); assert.equal(r.needed, 3);
  assert.equal(r.now, null); assert.equal(r.band, null); assert.equal(r.endTotal, null); assert.equal(r.position, null);
  near(r.spent, 100);
  assert.equal(r.lastCycle.length, 30);
}
{ const r = X.trajCompute(30, 30, 32, {}, past.slice(0, 1)); assert.equal(r.enough, false); assert.equal(r.lastCycle.length, 30); }
{
  const r = X.trajCompute(90, 30, 105, { 94: 1000 }, past);
  assert.ok(r.enough); near(r.now.low, 200); near(r.now.high, 3000); assert.equal(r.position, 'INSIDE'); assert.equal(r.band.length, 30);
}
assert.equal(X.trajCompute(90, 30, 105, { 90: 5000 }, past).position, 'ABOVE');
assert.equal(X.trajCompute(90, 30, 125, {}, past.map((c) => ({ ...c, perDay: Object.fromEntries(Object.entries(c.perDay).map(([k, v]) => [k, v + 5000])) }))).position, 'BELOW');
{
  const r = X.trajCompute(90, 30, 105, { 90: 1000 }, past);
  near(r.further.low, 500); near(r.further.high, 4000); near(r.endTotal.low, 1500); near(r.endTotal.high, 5000);
}
{ const r = X.trajCompute(90, 30, 105, { 90: 700, 95: 300 }, past); near(r.spent, 1000); near(r.thisCycle[r.thisCycle.length - 1], 1000); }
{
  const six = [0, 1, 2, 3, 4, 5].map((i) => month(i * 30, 30, [10, 1000])).concat([month(180, 30, [10, 20000])]);
  const r = X.trajRange(six.map((c) => X.trajCumulative(c.startDay, c.length, c.perDay).at(-1)));
  assert.ok(r.high < 20000);
}
{
  const c = { startDay: 30, length: 30, perDay: {} };
  assert.ok(X.trajIsFull(c, 31, 60)); assert.ok(!X.trajIsFull(c, 31, 59)); assert.ok(!X.trajIsFull(c, 45, 100)); assert.ok(!X.trajIsFull(c, null, 100));
}

// ---- Reconcile ----
{
  near(X.reconDiff(12155, 12480), -325);
  assert.equal(X.reconSuggestedType(-325), 'EXPENSE'); assert.equal(X.reconSuggestedType(40), 'INCOME');
  assert.ok(X.reconMatched(0.001)); assert.ok(!X.reconMatched(0.5));
  const l = [{ day: 10, walletId: 1, kind: 'ADJUST', amount: -325, note: 'bank fee' }, { day: 12, walletId: 2, kind: 'MATCH', amount: 0, note: '' }];
  assert.equal(X.reconLastDay(l, 1), 10); assert.equal(X.reconLastDay(l, 2), 12); assert.equal(X.reconLastDay(l, 3), null);
  const days = [1, 5, 9, 10, 11];
  assert.deepEqual(X.reconSince(days, 9, 11, (x) => x), [11, 10, 9]);
  assert.deepEqual(X.reconSince(days, null, 11, (x) => x, 6), [11, 10, 9, 5]);
  assert.deepEqual(X.reconSince([20], 9, 11, (x) => x), []);
  let list = [];
  for (let i = 0; i < 250; i++) list = X.reconAdd(list, { day: i, walletId: 1, kind: 'MATCH', amount: 0, note: '' }, 200);
  assert.equal(list.length, 200); assert.equal(X.reconLastDay(list, 1), 249);
}

// ---- Repeating spending ----
const obs = (note, amt, cat, ...days) => days.map((d) => ({ epochDay: d, amount: amt, note, categoryId: cat }));
const today = 400;
const det = (o, bills = [], res = [], dis = []) => X.repeatDetect(o, bills, res, dis, today);
{
  const s = det(obs('Internet', 350, 1, 310, 340, 369));
  assert.equal(s.length, 1); assert.equal(s[0].kind, 'BILL'); assert.equal(s[0].count, 3); near(s[0].amount, 350);
  assert.equal(det(obs('Internet', 350, 1, 340, 369)).length, 0);
  const car = det(obs('Car service', 1200, 2, 100, 190, 280));
  assert.equal(car.length, 1); assert.equal(car[0].kind, 'RESERVE'); near(car[0].monthly, 1200 * 30.44 / 90, 0.01);
  assert.equal(det([{ epochDay: 310, amount: 350, note: 'Internet', categoryId: 1 }, { epochDay: 340, amount: 900, note: 'Internet', categoryId: 1 }, { epochDay: 369, amount: 1500, note: 'Internet', categoryId: 1 }]).length, 0);
  const net = obs('Internet', 350, 1, 310, 340, 369);
  assert.equal(det(net, [{ name: 'internet', categoryId: null, amount: 0 }]).length, 0);
  assert.equal(det(net, [{ name: 'WE', categoryId: 1, amount: 360 }]).length, 0);
  assert.equal(det(net, [], [{ name: 'Internet', categoryId: null, amount: 100 }]).length, 0);
  assert.equal(det(car2(), [], [{ name: 'Car', categoryId: 2, amount: 2000 }]).length, 0);
  const d = [X.repeatDismissKey(s[0])];
  assert.equal(det(net, [], [], d).length, 0);
  assert.equal(det(obs('Internet', 400, 1, 310, 340, 369), [], [], d).length, 0);
  assert.equal(det(obs('Internet', 900, 1, 310, 340, 369), [], [], d).length, 1);
  assert.equal(det(obs('Gym', 300, 3, 100, 130, 160)).length, 0);
}
function car2() { return obs('Car service', 1200, 2, 100, 190, 280); }

// ---- Exceptional ----
{
  const usual = (days, amount = 200) => Object.fromEntries(Array.from({ length: days }, (_, i) => [i + 1, amount]));
  assert.ok(X.unusualCheck(4800, 20, usual(19)).times >= 5);
  assert.equal(X.unusualCheck(4800, 20, usual(5)), null);
  assert.equal(X.unusualCheck(900, 20, usual(19)), null);
  assert.equal(X.unusualCheck(450, 20, usual(19, 20)), null);
  const irregular = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i + 1, (i + 1) % 3 === 0 ? 1000 : 0]));
  assert.equal(X.unusualCheck(1000, 31, irregular), null);
}
console.log('v135 ok');
