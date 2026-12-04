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

// Ahmed's case: 6000 in hand, installment marked paid this month, salary already in. Payments come back to unpaid and come off Available.
const cyc = C.cycleFor(today, R.S().cycleStart || 1);
R.data.installments[0].firstDue = cyc.start; R.data.installments[0].paid = 1; // this month's payment was ticked
R.data.bills[0].nextDue = C.addMonths(cyc.start, 1, 1); R.data.bills[0].anchorDay = 1; // this month's bill was ticked
const before = R.data.installments[0].paid;
R.finishFreshStart(6000, true, 0);
assert.equal(R.data.installments[0].paid, 0, 'this month installment is unpaid again (was ' + before + ')');
assert.equal(R.data.bills[0].nextDue, cyc.start, 'monthly bill due again this month');
let total = Object.values(R.balances()).reduce((a, v) => a + v, 0);
assert.ok(Math.abs(total - 16000) < 0.011, 'left from last month 6000 + salary 10000: ' + total);
let h = R.home();
assert.equal(h.salaryExpected, 0, 'salary counted once');
assert.ok(h.budget.committed >= 500 + 300 - 0.01, 'installment and bill count as commitments: ' + h.budget.committed);
assert.ok(Math.abs(h.budget.left - (16000 - h.budget.committed)) < 1, 'available = 16000 - commitments, got ' + h.budget.left);
assert.equal(R.S().reconciles.at(-1).kind, 'MATCH');

// Salary still coming: not recorded, not added to the 6000, and ensureSalary does not post it by itself.
R.finishFreshStart(6000, false, 1);
R.ensureSalary();
assert.equal(R.data.txns.filter((t) => t.source === 'SALARY').length, 0);
total = Object.values(R.balances()).reduce((a, v) => a + v, 0);
assert.ok(Math.abs(total - 6000) < 0.011, 'still 6000: ' + total);
assert.equal(R.home().salaryExpected, 10000, 'salary still coming is shown as expected');
R.finishFreshStart(6000, true, 1); // changed his mind: salary arrived
assert.equal(R.data.txns.filter((t) => t.source === 'SALARY').length, 1);
assert.equal(R.home().salaryExpected, 0);
total = Object.values(R.balances()).reduce((a, v) => a + v, 0);
assert.ok(Math.abs(total - 6000) < 0.011, 'still 6000: ' + total);

// Wiping everything on the list.
R.freshStart({ txns: true, goals: true, piggy: true, gold: true, reserves: true, limits: true, history: true, installments: true, bills: true, circles: true, loans: true, salary: true, notes: true });
assert.equal(R.data.installments.length + R.data.bills.length + R.data.circles.length, 0);
assert.equal(R.S().salary, 0);

// Undo brings the first state back.
assert.ok(R.restoreFreshBackup());
assert.equal(R.data.installments.length, 1); assert.equal(R.data.wallets[0].opening, 777);
console.log('fresh-start ok');

// Ahmed typed 0 as balance and then his salary by hand: fixing the month must not add the salary a second time.
R.freshStart({ ...R.FRESH_USUAL });
R.finishFreshStart(0, false, 1);
R.saveTxn({ type: 'INCOME', amount: 10000, currency: 'EGP', rate: 1, epochDay: today, note: 'مرتب', categoryId: R.categoryNamed('Salary', 'INCOME') });
R.data.installments[0].firstDue = C.cycleFor(today, 1).start; R.data.installments[0].paid = 1;
R.finishFreshStart(6000, true, 0);
assert.equal(R.data.txns.filter((t) => t.type === 'INCOME' && t.source !== 'OPENING').length, 1, 'salary not doubled');
assert.equal(R.data.installments[0].paid, 0);
const hh = R.home();
assert.ok(Math.abs(hh.budget.left - (16000 - hh.budget.committed)) < 1, 'available = 16000 - commitments: ' + hh.budget.left);
assert.ok(Math.abs(Object.values(R.balances()).reduce((a, v) => a + v, 0) - 16000) < 0.011);
console.log('fresh-start 2 ok');

// A loan repayment ticked this month goes back to unpaid too.
R.data.loans.push({ id: 9001, person: 'Sara', direction: 'BORROWED', amount: 1200, repaid: 400, epochDay: today - 60, dueDay: today, note: '', closed: false, recordedIncome: false, scheduleType: 'INSTALLMENTS', countInBudget: true });
R.data.loanInstallments.push({ id: 9002, loanId: 9001, dueDay: today, amount: 400, paidAmount: 400, paidDay: today, walletId: null });
R.finishFreshStart(6000, true, 0);
assert.equal(R.data.loans.find((l) => l.id === 9001).repaid, 0);
assert.equal(R.data.loanInstallments.find((r) => r.id === 9002).paidAmount, 0);
console.log('fresh-start 3 ok');

// Ahmed's numbers: salary 37000, installment 5000 paid this month (due this month), balance typed 0 then 6000.
{
  R.freshStart({ ...R.FRESH_USUAL });
  R.setSetting('salary', 37000); R.setSetting('salaryDay', 1);
  R.data.bills = []; R.data.circles = []; R.data.loans = []; R.data.loanInstallments = [];
  const cy = C.cycleFor(today, 1);
  R.data.installments = [{ id: 7001, name: 'A', type: 'x', amount: 5000, total: 12, paid: 3, firstDue: C.addMonths(cy.start, -2, 1), remindDays: 1 }]; // Oct, Nov, Dec paid
  const total = () => Math.round(Object.values(R.balances()).reduce((a, v) => a + v, 0));
  // Paid, balance is from before the salary and the payments: 0 + 37000 - 5000.
  R.finishFreshStart(0, true, R.FRESH_PAID_FROM_START);
  assert.equal(total(), 32000); assert.equal(R.data.installments[0].paid, 3, 'still counted paid, now with a record');
  assert.equal(R.data.txns.filter((t) => t.source === 'INSTALLMENT').length, 1);
  assert.equal(Math.round(R.home().budget.left), 32000);
  // Same with 6000: 6000 + 37000 - 5000.
  R.data.txns = R.data.txns.filter((t) => t.source !== 'INSTALLMENT' && t.source !== 'SALARY'); R.data.installments[0].paid = 3;
  R.finishFreshStart(6000, true, R.FRESH_PAID_FROM_START);
  assert.equal(total(), 38000); assert.equal(R.data.txns.filter((t) => t.source === 'INSTALLMENT').length, 1);
  // Paid and the balance is what is in hand now: nothing more comes off, salary not added on top.
  R.data.txns = []; R.data.installments[0].paid = 3;
  R.finishFreshStart(6000, true, R.FRESH_PAID_NOW);
  assert.equal(total(), 6000); assert.equal(R.data.installments[0].paid, 3);
  assert.equal(R.data.txns.filter((t) => t.source === 'INSTALLMENT').length, 1, 'the paid payment shows in the month');
  const g = R.home(); assert.equal(Math.round(g.budget.left), 6000, 'nothing more comes off');
  // Not paid yet: 6000 left from last month + salary 37000, the installment comes off as a commitment.
  R.finishFreshStart(6000, true, R.FRESH_UNPAID);
  assert.equal(total(), 43000); assert.equal(R.data.installments[0].paid, 2);
  assert.equal(Math.round(R.home().budget.left), 38000);
  console.log('fresh-start 4 ok');
}

// Repeating the flow must pay the gam'eya (and everything else) exactly once a month.
{
  R.freshStart({ ...R.FRESH_USUAL });
  const cy = C.cycleFor(today, 1);
  R.data.installments = []; R.data.bills = []; R.data.loans = []; R.data.loanInstallments = [];
  R.data.circles = [{ id: 8001, name: 'Gam', share: 1000, months: 10, myTurn: 7, paid: 1, firstDue: cy.start, payoutReceived: false, walletId: null, remindDays: 1 }];
  R.data.installments = [{ id: 8002, name: 'Phone', type: 'x', amount: 500, total: 12, paid: 1, firstDue: cy.start, remindDays: 1 }];
  const n = (src) => R.data.txns.filter((t) => t.source === src && cy.contains(t.epochDay)).length;
  for (const mode of [R.FRESH_PAID_NOW, R.FRESH_PAID_NOW, R.FRESH_PAID_FROM_START, R.FRESH_PAID_FROM_START, R.FRESH_PAID_NOW]) {
    R.finishFreshStart(6000, true, mode);
    assert.equal(n('CIRCLE'), 1, 'one gam\'eya record after mode ' + mode);
    assert.equal(n('INSTALLMENT'), 1, 'one installment record after mode ' + mode);
    assert.equal(R.data.circles[0].paid, 1); assert.equal(R.data.installments[0].paid, 1);
  }
  // Duplicates already made by earlier runs are cleaned.
  for (let k = 0; k < 3; k++) R.data.txns.push({ id: 90000 + k, type: 'EXPENSE', amount: 1000, currency: 'EGP', rate: 1, walletId: R.data.wallets[0].id, categoryId: null, note: 'Gam share', epochDay: cy.start, source: 'CIRCLE', sourceId: 8001, createdAt: 0 });
  assert.equal(n('CIRCLE'), 4);
  R.finishFreshStart(6000, true, R.FRESH_PAID_NOW);
  assert.equal(n('CIRCLE'), 1, 'duplicates removed');
  assert.equal(Math.round(Object.values(R.balances()).reduce((a, v) => a + v, 0)), 6000);
  // Unpaid then paid again still gives exactly one.
  R.finishFreshStart(6000, true, R.FRESH_UNPAID);
  assert.equal(n('CIRCLE'), 0); assert.equal(R.data.circles[0].paid, 0);
  R.finishFreshStart(6000, true, R.FRESH_PAID_NOW);
  assert.equal(n('CIRCLE'), 0, 'nothing is marked paid after "not paid", so nothing is written');
  console.log('fresh-start 5 ok');
}

// Screenshot numbers: paid commitments 44,049, typed balance 6,240. Nothing is "left from last month", repeating changes nothing.
{
  R.freshStart({ ...R.FRESH_USUAL });
  R.setSetting('salary', 0);
  const cy = C.cycleFor(today, 1);
  R.data.bills = []; R.data.loans = []; R.data.loanInstallments = [];
  R.data.installments = [{ id: 8101, name: 'valU', type: 'x', amount: 30000, total: 12, paid: 1, firstDue: cy.start, remindDays: 1 }];
  R.data.circles = [{ id: 8102, name: 'Gam', share: 14049, months: 10, myTurn: 9, paid: 1, firstDue: cy.start, payoutReceived: false, walletId: null, remindDays: 1 }];
  const total = () => Math.round(Object.values(R.balances()).reduce((a, v) => a + v, 0));
  for (let k = 0; k < 3; k++) {
    R.finishFreshStart(6240, false, R.FRESH_PAID_NOW);
    assert.equal(R.cashBefore(cy.start), 0, 'Left from last month is 0');
    assert.equal(total(), 6240, 'balance is what he typed');
    const paid = R.data.txns.filter((t) => ['INSTALLMENT', 'CIRCLE'].includes(t.source) && cy.contains(t.epochDay)).reduce((a, t) => a + t.amount, 0);
    assert.equal(paid, 44049, 'commitments paid once');
    const start = R.data.txns.filter((t) => t.source === 'OPENING');
    assert.equal(start.length, 1); assert.equal(start[0].amount, 50289, 'month starts with 6,240 + 44,049');
  }
  console.log('fresh-start 6 ok');
}
