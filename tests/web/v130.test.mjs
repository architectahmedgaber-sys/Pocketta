import assert from 'node:assert/strict';
import * as C from '../../web/js/core.js';
import * as X from '../../web/js/extras.js';

const day = (y, m, d) => C.epochOf(y, m, d);

// Gam'eya: 10 members, 6000 a month, my turn is month 4; the turn month has no share and the payout is net.
{
  const c = C.circle({ share: 6000, months: 10, myTurn: 4, paid: 3, firstDue: day(2026, 10, 5) });
  assert.equal(c.payout, 54000);
  assert.equal(c.pot, 60000);
  assert.equal(c.plan.remainingCount, 6);
  assert.equal(c.skip, 3);
  assert.equal(c.plan.nextDue, day(2027, 2, 5));
  assert.deepEqual(c.plan.unpaidDueIn(day(2027, 1, 1), day(2027, 2, 1)), []);
  assert.equal(c.plan.unpaidDueIn(day(2027, 2, 1), day(2027, 3, 1)).length, 1);
  assert.equal(c.skipTurn(), 4);
  assert.equal(C.circle({ share: 6000, months: 10, myTurn: 4, paid: 2, firstDue: day(2026, 10, 5) }).skipTurn(), 2);
  assert.equal(c.dueMonthNumber(day(2027, 2, 5)), 5);
  // Turn is the last month: nothing left once the one before is paid.
  const last = C.circle({ share: 100, months: 3, myTurn: 3, paid: 2, firstDue: day(2026, 1, 1) });
  assert.equal(last.plan.remainingCount, 0);
  assert.ok(last.plan.done);
}

// Need / want split
{
  const s = X.needWantSplit([['NEED', 600], ['WANT', 300], ['', 100], ['NEED', 200]]);
  assert.equal(s.need, 800);
  assert.equal(s.want, 300);
  assert.equal(s.unmarked, 100);
  assert.equal(s.percent(s.need), 67);
  assert.ok(s.any);
  assert.ok(!X.needWantSplit([['', 50]]).any);
  assert.equal(X.needWantSplit([]).percent(0), 0);
}
console.log('v130 ok');
