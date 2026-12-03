import assert from 'node:assert/strict';
import * as X from '../../web/js/extras.js';

const reserve = (o = {}) => ({ id: 1, name: 'Trip', amount: 1000, categoryId: 5, dueDay: null, gradual: false, createdDay: 100, done: false, ...o });

// Reserves shrink with real spending in their category, never below zero, and never count twice.
{
  const rows = [{ epochDay: 101, categories: [5], amount: 400 }, { epochDay: 101, categories: [9], amount: 50 }, { epochDay: 99, categories: [5], amount: 70 }];
  const m = X.reserveMatched(reserve(), rows, 90, 110);
  assert.equal(m, 400);
  assert.equal(X.reserveRemaining(reserve(), m), 600);
  assert.equal(X.reserveRemaining(reserve(), 1500), 0);
  assert.equal(X.freeMoney(4600 - 400, X.reserveRemaining(reserve(), 400)), 3600);
  const g = reserve({ amount: 3000, gradual: true, createdDay: 10 });
  const r2 = [{ epochDay: 20, categories: [5], amount: 500 }, { epochDay: 40, categories: [5], amount: 100 }];
  assert.equal(X.reserveMatched(g, r2, 35, 45), 100);
  assert.equal(X.reserveMatched(g, r2, 15, 25), 500);
  assert.equal(X.reserveMatched(reserve({ categoryId: null }), rows, 90, 110), 0);
  assert.equal(X.reserveRemaining(reserve({ done: true }), 0), 0);
  assert.ok(X.reserveCounts(reserve({ dueDay: 120 }), 130)); assert.ok(!X.reserveCounts(reserve({ dueDay: 140 }), 130)); assert.ok(X.reserveCounts(reserve(), 130));
}
// Pace: one big day does not drag the pace up; no prediction in the first days.
{
  assert.equal(X.paceRate([0, 100, 0, 100, 100, 1000]), 100);
  assert.equal(X.paceRate([100, 0]), 50);
  assert.equal(X.paceRate([]), 0);
  assert.equal(X.paceRunOutIn(1000, 100, 20, 2), null);
  assert.equal(X.paceRunOutIn(1000, 100, 20, 5), 10);
  assert.equal(X.paceRunOutIn(5000, 100, 20, 5), null);
}
// Tiers
{
  assert.equal(X.tierDefault('Delivery', 'Food'), 'OPTIONAL');
  assert.equal(X.tierDefault('Groceries', 'Food'), 'ESSENTIAL');
  assert.equal(X.tierDefault('Fuel', 'Transport'), 'ESSENTIAL');
  assert.equal(X.tierDefault('Clothes', 'Shopping'), 'OPTIONAL');
  assert.equal(X.tierDefault('Unknown', null), 'OPTIONAL');
  assert.ok(X.isFixedSource('BILL')); assert.ok(!X.isFixedSource(''));
}
// Gentle alerts show once
{
  const [s1, show1] = X.alertGate('', 100, 107, true);
  assert.ok(show1);
  assert.ok(X.alertGate(s1, 100, 108, false)[1]);
  assert.ok(!X.alertGate(s1, 100, 109, true)[1]);
  const closed = X.alertClose('', 100, 107);
  assert.ok(!X.alertGate(closed, 100, 107, true)[1]);
  assert.ok(X.alertGate(closed, 130, 135, true)[1]);
  assert.ok(!X.alertGate('', 100, 107, false)[1]);
  const a = X.paceAlert(7, 30, 3600, 9000);
  assert.equal(a.percent, 40); assert.equal(a.days, 7);
  assert.equal(X.paceAlert(7, 30, 2000, 9000), null);
  assert.equal(X.paceAlert(2, 30, 3600, 9000), null);
  assert.equal(X.paceAlert(20, 30, 8000, 9000), null);
  assert.equal(X.paceAlert(7, 30, 100, 0), null);
}
// Small leak
{
  const groups = [{ name: 'Delivery', count: 22, total: 1900 }, { name: 'Coffee', count: 31, total: 1300 }, { name: 'Fun', count: 2, total: 900 }];
  const commits = [["Gam'eya", 3500], ['Rent', 9000], ['Phone', 300]];
  const l = X.leakDetect(groups, commits);
  assert.equal(l.total, 3200); assert.equal(l.count, 53); assert.equal(l.versusName, "Gam'eya"); assert.equal(l.saveAt20, 640);
  assert.equal(X.leakDetect(groups, [['Rent', 9000]]), null);
  assert.equal(X.leakDetect([{ name: 'Coffee', count: 4, total: 3000 }], commits), null);
}
// Decision simulator
{
  const ahead = [[1, 1500], [2, 800], [3, 400]];
  const r = X.decisionSimulate('SPLIT', 3000, 3, 4600, 600, ahead);
  assert.equal(r.monthly, 1000); assert.equal(r.availableAfter, 3600); assert.equal(r.freeAfter, -400); assert.equal(r.ahead.length, 2);
  assert.equal(r.verdict, 'NO');
  assert.equal(X.decisionSimulate('SPLIT', 3000, 3, 4600, 600, [[1, 1500], [2, 1400]]).verdict, 'TIGHT');
  const good = X.decisionSimulate('ONCE', 300, 6, 4600, 600, ahead);
  assert.equal(good.verdict, 'GOOD'); assert.equal(good.ahead.length, 0);
  assert.equal(X.decisionSimulate('ONCE', 5000, 1, 4600, 600, ahead).verdict, 'NO');
  const sh = X.decisionSimulate('SHARE', 1000, 3, 9000, 5000, [[1, 700], [2, 900]]);
  assert.equal(sh.total, 3000); assert.equal(sh.verdict, 'NO');
}
// Buying power needs saved prices
{
  const before = [10, 48, 3000], now = [40, 50, 4000];
  const c = X.powerChange(1200, 1000, now, before);
  assert.ok(Math.abs(c.money - 0.2) < 1e-9); assert.ok(c.gold < 0); assert.ok(Math.abs(c.dollars - (1.2 / (50 / 48) - 1)) < 1e-9);
  assert.equal(X.powerChange(1200, 0, now, before), null);
  assert.equal(X.powerChange(1200, 1000, now, null).gold, null);
  assert.equal(X.powerChange(1200, 1000, [40, 0, 0], before).dollars, null);
  const log = X.priceAdd(X.priceAdd([], 10, 48, 3000), 40, 50, 4000);
  assert.equal(X.priceIn(log, 1, 20)[0], 10); assert.equal(X.priceIn(log, 50, 60), null);
  assert.equal(X.priceAdd(log, 40, 51, 4100).length, 2);
}
// Weekdays
{
  assert.equal(X.weekdayOf(4), 0); assert.equal(X.weekdayOf(10), 6); assert.equal(X.weekdayOf(0), 3);
  const spend = {}; for (let d = 0; d <= 40; d += 2) spend[d] = X.weekdayOf(d) === 4 ? 300 : 100;
  const r = X.weekdayDistribution(spend, 40);
  assert.ok(Math.abs(r.shares.reduce((a, v) => a + v, 0) - 1) < 1e-9); assert.equal(r.top, 4);
  const early = {}; for (const k of Object.keys(spend)) if (Number(k) < 12) early[k] = spend[k];
  assert.equal(X.weekdayDistribution(early, 12), null);
  assert.equal(X.weekdayDistribution({}, 40), null);
}
console.log('v134 ok');
