// Available and Everything I own are worked out once, from the same account, and every line of the explanation adds up.
// Run: node tests/web/balance-explain.test.mjs
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
const R = await import('../../web/js/store.js');
const C = await import('../../web/js/core.js');
const near = (a, b, m = '') => assert.ok(Math.abs(a - b) < 0.011, `${m} ${a} !~ ${b}`);
const sum = (lines) => lines.reduce((a, l) => a + l.amount, 0);

const today = C.todayEpoch();
const cycle = C.cycleFor(today, R.S().cycleStart || 1);
R.saveTxn({ type: 'INCOME', amount: 1, currency: R.S().baseCurrency || 'EGP', rate: 1, epochDay: cycle.start - 40, note: 'seed' }); // creates the wallet
const wid = R.data.wallets[0].id;
R.data.wallets[0].opening = 999; // 999 + the 1 above = 1000 at the start
// Earlier month: spent 400 and earned 200 (money from before this month).
R.saveTxn({ type: 'EXPENSE', amount: 400, currency: R.S().baseCurrency || 'EGP', rate: 1, epochDay: cycle.start - 5, note: 'old spend', walletId: wid });
R.saveTxn({ type: 'INCOME', amount: 200, currency: R.S().baseCurrency || 'EGP', rate: 1, epochDay: cycle.start - 4, note: 'old income', walletId: wid });
// This month: income 500 and spending 120 (dated at the start of the month so they are never in the future).
R.saveTxn({ type: 'INCOME', amount: 500, currency: R.S().baseCurrency || 'EGP', rate: 1, epochDay: Math.min(cycle.start, today), note: 'pay', walletId: wid });
R.saveTxn({ type: 'EXPENSE', amount: 120, currency: R.S().baseCurrency || 'EGP', rate: 1, epochDay: Math.min(cycle.start, today), note: 'food', walletId: wid });

function check(label) {
  const e = R.explainBalances(), w = R.wealth(), h = R.home();
  near(e.mine, w.total, label + ' mine = wealth');
  near(e.available, h.budget.left, label + ' available = home');
  // Every line of Everything I own adds up to the account it explains (cash lines only).
  const cashLines = e.mineLines.filter((l) => ['Balance you started with', 'Balance corrections', 'All income until today', 'All spending until today'].includes(l.title));
  near(sum(cashLines), w.cash, label + ' cash lines add up');
  // The money from before this month plus corrections is exactly what the account held when the month began.
  const before = e.availableLines.find((l) => l.title === 'Money from before this month');
  const corr = e.availableLines.find((l) => l.title === 'Balance corrections');
  near(before.amount + (corr ? corr.amount : 0), R.cashBefore(cycle.start), label + ' before + corrections');
  // The starting-balance entry is shown with its own sign, even when negative.
  const start = before.items.find((i) => i.title.startsWith('Starting balance'));
  assert.equal(start.direction, 1);
  return e;
}

let e = check('initial');
near(e.mine, 1000 - 400 + 200 + 500 - 120);
assert.equal(e.availableLines.find((l) => l.title === 'Balance corrections'), undefined, 'no correction yet');

// Fixing the balance records ONE correction, moves Everything I own to the typed number, and keeps both numbers consistent.
R.setBalance(1500);
e = check('after fix');
near(R.wealth().cash, 1500);
const adj = (R.S().reconciles || []).filter((x) => x.kind === 'ADJUST');
assert.equal(adj.length, 1);
near(adj[0].amount, 1500 - (1000 - 400 + 200 + 500 - 120));
near(e.availableLines.find((l) => l.title === 'Balance corrections').amount, adj[0].amount);
// A correction is neither income nor spending.
near(e.mineLines.find((l) => l.title === 'All income until today').amount, 701);
near(e.mineLines.find((l) => l.title === 'All spending until today').amount, -520);

// Typing the same number again changes nothing and records nothing.
R.setBalance(1500);
assert.equal((R.S().reconciles || []).filter((x) => x.kind === 'ADJUST').length, 1);
check('same number');

// A second correction (also below zero) keeps everything adding up.
R.setBalance(-50);
e = check('negative');
near(R.wealth().cash, -50);
assert.equal((R.S().reconciles || []).filter((x) => x.kind === 'ADJUST').length, 2);
console.log('balance-explain ok');
