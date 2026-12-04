// The same vectors as core/src/test/kotlin/.../MonthGlanceTest.kt, run against web/js/extras.js.
// Run: node tests/web/glance.test.mjs
import assert from 'node:assert/strict';
import * as X from '../../web/js/extras.js';

const near = (a, b, e = 0.001) => assert.ok(Math.abs(a - b) <= e, `${a} !~ ${b}`);
const item = (kind, sub, amount, paid, incoming) => ({ kind, sub, amount, paid, incoming });

{
  const g = X.monthGlance([
    item('INCOME', 'Received', 20000, true, true),
    item('INCOME', X.GAMEYA_SUB + ' · Received', 54000, true, true),
    item('CIRCLE', X.GAMEYA_SUB, 10000, false, true),
    item('LOAN', 'They owe you', 500, false, true),
    item('BILL', 'Paid', 3000, true, false),
    item('INSTALLMENT', 'x', 2000, false, false),
  ], 1000, 4000, 6000);
  near(g.salary.total, 20000); near(g.gameya.received, 54000); near(g.gameya.expected, 10000);
  near(g.external.total, 1500); near(g.commitments, 5000); near(g.commitmentsLeft, 2000);
  near(g.left, 20000 + 64000 + 1500 - 5000 - 6000);
  assert.equal(g.livingLevel, 'ok');
}
{
  const g = X.monthGlance([], 0, 7000, 6000);
  near(g.livingCounted, 7000); assert.equal(g.livingLevel, 'over');
  assert.equal(X.monthGlance([], 0, 5000, 6000).livingLevel, 'near');
  assert.equal(X.monthGlance([], 0, 100, 0).livingLevel, 'ok');
}
{
  const g = X.monthGlance([item('INCOME', 'Received', 1000, true, true)], 0, 100, 300, 8000);
  near(g.income, 9000); near(g.left, 8700); near(g.monthOnly, 700);
  near(X.monthGlance([], 0, 0, 0, -5).carry, 0);
}
console.log('glance ok');
