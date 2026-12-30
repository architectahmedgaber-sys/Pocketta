// All data lives in one object, saved to IndexedDB on this phone. Ported from the Android Repo.
import * as C from './core.js';
import * as P from './plan.js';
import * as X from './extras.js';
import { countryFor } from './countries.js';

const DB_NAME = 'pocketta', STORE = 'kv', KEY = 'data';

export const EXPENSE_SEED = [
  ['Food', ['Groceries', 'Eating out', 'Delivery', 'Coffee']],
  ['Transport', ['Uber / Careem', 'Microbus / Metro', 'Fuel', 'Parking', 'Car service']],
  ['Home', ['Rent', 'Maintenance', 'Cleaning', 'Furniture']],
  ['Bills', ['Electricity', 'Water', 'Gas', 'Internet', 'Mobile']],
  ['Subscriptions', []],
  ['Health', ['Doctor', 'Pharmacy', 'Lab tests']],
  ['Shopping', ['Clothes', 'Electronics', 'Home stuff']],
  ['Family', []], ['Education', []],
  ['Fun', ['Outings', 'Trips', 'Games']],
  ['Personal care', []], ['Gifts & charity', []], ['Installments', []], ["Gam'eya", []], ['Loans', []], ['Other', []],
];
export const INCOME_SEED = ['Salary', "Gam'eya payout", 'Borrowed', 'Loan repaid', 'Side work', 'Gift', 'Other income'];

const DEFAULT_SETTINGS = {
  onboarded: false, cycleStart: 1, baseCurrency: 'EGP', country: '', salary: 0, salaryDay: 1, salaryWallet: 0, salaryHeld: 0, cycleStarts: '',
  savingsPerMonth: 0, budgetAlert: true, rates: {}, lastCategory: 0, lastWallet: 0, pinHash: '', pinSalt: '', overAlert: '',
  // 1.3: look, savings goal, today's rates from the internet (your own rates still win)
  theme: 'AUTO', goalName: '', goalAmount: 0, goalSaved: 0, goals: [], piggy: [], piggyTarget: 0, piggyAuto: 0, piggyAutoPct: 0, piggyAutoDone: 0, limitAlert: true, limitDismissed: '', addFields: {},
  lang: 'EN', goldBuys: [], monthEndReminder: true, monthEndDismissed: '', monthEndMode: 'ASK', monthEndValue: 0, carries: {},
  // 1.14: flexible money, household shopping reserve, weekly summary from Miqrish
  household: 0, weeklyAi: { week: '', text: '' }, weeklyAiOn: true,
  salarySteps: {}, livingBase: 0, livingOverrides: {},
  // 1.34: reserved money, spending layers moved by hand, gentle alerts, prices saved once a day (this device only)
  gentleAlerts: true, reserves: [], tiers: {}, paceAlert: '', leakAlert: '', priceLog: [],
  // 1.35: when each wallet was matched with the real balance, dismissed suggestions (this device only)
  reconciles: [], repeatDismissed: [], exceptionalDismissed: [],
  wealthHistory: [], autoRates: true, autoCurrencies: ['USD', 'EUR', 'SAR'], onlineRates: {}, prevOnlineRates: {}, gold: {}, prevGold: {}, ratesUpdated: '', ratesFetchedAt: 0,
};

function empty() {
  return { app: 'pocketta', v: 2, seq: 1, settings: { ...DEFAULT_SETTINGS }, wallets: [], categories: [], txns: [], bills: [], installments: [], circles: [], loans: [], loanInstallments: [] };
}

export let data = empty();
const listeners = new Set();
export const onChange = (f) => listeners.add(f);

// ---------- Persistence ----------

function openDb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
let dbp = null;
async function idb(mode, fn) {
  dbp = dbp || openDb();
  const db = await dbp;
  return new Promise((res, rej) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => res(req && req.result);
    tx.onerror = () => rej(tx.error);
  });
}

export async function load() {
  let raw = null;
  try { raw = await idb('readonly', (s) => s.get(KEY)); } catch (e) { console.warn(e); }
  if (!raw) { try { raw = JSON.parse(localStorage.getItem('pocketta-data') || 'null'); } catch { raw = null; } }
  data = normalize(raw) || empty();
  S();
  C.setCurrencyFormat(data.settings.baseCurrency);
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch { /* fine */ }
}

let saveTimer = null;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const copy = JSON.parse(JSON.stringify(data));
    try { await idb('readwrite', (s) => s.put(copy, KEY)); }
    catch (e) { try { localStorage.setItem('pocketta-data', JSON.stringify(copy)); } catch { console.error(e); } }
  }, 50);
}

export function changed() { persist(); listeners.forEach((f) => f()); }

function normalize(raw) {
  if (!raw || raw.app !== 'pocketta' || !Array.isArray(raw.txns)) return null;
  const d = empty();
  for (const k of Object.keys(d)) if (raw[k] !== undefined) d[k] = raw[k];
  d.settings = { ...DEFAULT_SETTINGS, ...(raw.settings || {}) };
  // 1.23: loans have a repayment schedule. Older data (and older cloud copies) get the same derivation as the Android migration:
  // one instalment for what is left on every open loan that had a date; loans without a date get none.
  for (const l of d.loans) {
    if (l.recordedIncome === undefined) {
      const first = l.direction === 'LENT' ? 'EXPENSE' : 'INCOME';
      l.recordedIncome = d.txns.some((t) => t.source === 'LOAN' && t.sourceId === l.id && t.type === first);
    }
    if (!l.scheduleType) l.scheduleType = 'LUMP';
    if (l.countInBudget === undefined) l.countInBudget = true;
  }
  if (!Array.isArray(raw.loanInstallments)) {
    d.loanInstallments = d.loans.filter((l) => !l.closed && l.dueDay != null && l.amount - l.repaid > 0.004)
      .map((l) => ({ id: nextId(), loanId: l.id, dueDay: l.dueDay, amount: l.amount - l.repaid, paidAmount: 0, paidDay: null, walletId: null }));
  }
  // 1.24: a bill can record itself on its due date. Older data has no flag.
  for (const b of d.bills) if (b.autoPost === undefined) b.autoPost = false;
  d.v = 2;
  return d;
}

// Ids are unique across devices (time + random), so a later Google-account sync can merge records safely.
let lastId = 0;
export const nextId = () => (lastId = Math.max(lastId + 1, Date.now() * 1000 + Math.floor(Math.random() * 1000)));
let lastStarts = null;
/** The settings. Also keeps the month starts (the days the salary arrived) in step with what is saved, so every month is worked out the same way. */
export const S = () => {
  const st = data.settings;
  if (st.cycleStarts !== lastStarts) { lastStarts = st.cycleStarts; C.setArrivals(C.parseArrivals(st.cycleStarts)); }
  return st;
};
export function setSetting(k, v) { data.settings[k] = v; changed(); }
/** The country picked in the app (old data has none, so it is read from the currency: Egypt for EGP). */
export const country = () => countryFor(S().country, S().baseCurrency);
/** Change the main currency. Old amounts are not converted: only the symbol and decimals change. */
export function setCurrency(cur, countryCode = '') {
  const s = S();
  cur = String(cur || '').trim().toUpperCase().slice(0, 4);
  if (!cur) return;
  const was = s.baseCurrency;
  s.country = countryCode;
  if (cur !== was) {
    s.baseCurrency = cur;
    // Online rates and gold were converted into the old currency: drop them and fetch again.
    s.onlineRates = {}; s.prevOnlineRates = {}; s.gold = {}; s.prevGold = {}; s.ratesFetchedAt = 0;
    s.autoCurrencies = [...new Set([...s.autoCurrencies.filter((c) => c !== cur), ...(cur === 'USD' ? [] : ['USD'])])];
  }
  C.setCurrencyFormat(cur);
  changed();
  if (cur !== was) refreshRates(true);
}
export const rateOf = (cur) => cur === S().baseCurrency ? 1 : (S().rates[cur] || (S().autoRates ? S().onlineRates[cur] : 0) || 1);
export const currencies = () => [...new Set([S().baseCurrency, ...Object.keys(S().rates).sort(),
  ...(S().autoRates ? S().autoCurrencies.filter((c) => S().onlineRates[c]) : [])])];
export const isManual = (cur) => !!S().rates[cur];
/** Change since yesterday as a fraction (0.01 = up 1%), or null when yesterday is not known. */
export function rateChange(cur) { const n = S().onlineRates[cur], b = S().prevOnlineRates[cur]; return n && b ? (n - b) / b : null; }
export function goldChange(k) { const n = S().gold[k], b = S().prevGold[k]; return n && b ? (n - b) / b : null; }

// ---------- Today's rates and gold (a small file the project publishes every day) ----------

const RATES_URL = 'https://raw.githubusercontent.com/architectahmedgaber-sys/pocketta/rates/rates.json';
const readMap = (o) => { const out = {}; for (const [k, v] of Object.entries(o || {})) if (v > 0) out[k.toUpperCase()] = +v; return out; };
export async function refreshRates(force = false) {
  const s = S();
  if (!s.autoRates) return false;
  if (!force && Date.now() - s.ratesFetchedAt < 6 * 3600000) return true;
  try {
    const res = await fetch(RATES_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    const j = await res.json();
    // The file is in EGP; turn it into the main currency (rate of X = EGP per X / EGP per main currency).
    const inBase = (r, g) => {
      const rates = readMap(r), gold = readMap(g), b = s.baseCurrency;
      if (b === 'EGP') return [rates, gold];
      const f = rates[b];
      if (!f) throw new Error('no rate for ' + b);
      const rr = { EGP: 1 / f }, gg = {};
      for (const [k, v] of Object.entries(rates)) if (k !== b) rr[k] = v / f;
      for (const [k, v] of Object.entries(gold)) gg[k] = v / f;
      return [rr, gg];
    };
    const [rates, gold] = inBase(j.rates, j.gold);
    if (!Object.keys(rates).length) throw new Error('empty');
    if (j.previous) { [s.prevOnlineRates, s.prevGold] = inBase(j.previous.rates, j.previous.gold); }
    else if (Object.keys(s.onlineRates).length && String(s.ratesUpdated).slice(0, 10) !== String(j.updated).slice(0, 10)) { s.prevOnlineRates = s.onlineRates; s.prevGold = s.gold; }
    s.onlineRates = rates; s.gold = gold; s.ratesUpdated = String(j.updated || ''); s.ratesFetchedAt = Date.now();
    // One saved price a day (dollar and 21k gold), so later months can be compared in dollars and gold.
    if (rates.USD > 0 || gold['21'] > 0) s.priceLog = X.priceAdd(s.priceLog, C.todayEpoch(), rates.USD || 0, gold['21'] || 0);
    changed();
    return true;
  } catch (e) { return false; }
}
export const base = (t) => t.amount * (t.rate || 1);

// ---------- Backup ----------

export function exportJson() { return JSON.stringify({ ...data, exportedAt: new Date().toISOString() }); }
export function importJson(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return false; }
  const d = normalize(raw);
  if (!d) return false;
  data = d;
  S();
  C.setCurrencyFormat(data.settings.baseCurrency);
  changed();
  return true;
}
export function wipe() { const { theme, lang } = data.settings; data = empty(); data.settings.theme = theme; data.settings.lang = lang; C.setCurrencyFormat(data.settings.baseCurrency); changed(); }

// ---------- 1.43: Start over with choices ----------

/** Same lists as FreshStart.kt (core). Web-only alert flags are added to the first list. */
export const FRESH_TXN_KEYS = ['reconciles', 'carries', 'monthEndDone', 'monthEndDismissed', 'wealthHistory', 'paceAlert', 'leakAlert', 'limitAlerted', 'limitDismissed', 'overAlert', 'riseAlerted', 'repeatDismissed', 'exceptionalDismissed', 'smsSeen', 'piggyAutoDone', 'salaryHeld'];
export const FRESH_GOAL_KEYS = ['goalName', 'goalAmount', 'goalSaved', 'goals'];
export const FRESH_PIGGY_KEYS = ['piggy', 'piggyTarget', 'piggyAuto', 'piggyAutoPct', 'piggyAutoDone'];
export const FRESH_GOLD_KEYS = ['goldBuys'];
export const FRESH_RESERVE_KEYS = ['reserves'];
export const FRESH_HISTORY_KEYS = ['wealthHistory', 'priceLog'];
export const FRESH_SALARY_KEYS = ['salary', 'salaryDay', 'salaryWallet', 'salarySteps', 'savingsPerMonth', 'livingBase', 'livingOverrides', 'household'];
/** The usual choice: wipe spending and old balances, keep installments, bills, gam'eya, loans and salary. true = wipe. */
export const FRESH_USUAL = { txns: true, goals: true, piggy: true, gold: true, reserves: true, limits: false, history: true, installments: false, bills: false, circles: false, loans: false, salary: false, notes: false };
export function freshKeys(o) {
  return [...(o.txns ? FRESH_TXN_KEYS : []), ...(o.goals ? FRESH_GOAL_KEYS : []), ...(o.piggy ? FRESH_PIGGY_KEYS : []), ...(o.gold ? FRESH_GOLD_KEYS : []), ...(o.reserves ? FRESH_RESERVE_KEYS : []), ...(o.history ? FRESH_HISTORY_KEYS : []), ...(o.salary ? FRESH_SALARY_KEYS : [])];
}
export const FRESH_COPY_KEY = 'pocketta-fresh-backup';
/** A copy of everything, kept in this browser until the next fresh start. Returns the JSON text (the app also offers it as a file). */
export function freshBackup() {
  const text = exportJson();
  try { localStorage.setItem(FRESH_COPY_KEY, JSON.stringify({ at: Date.now(), text })); } catch { /* too big: the downloaded file is the copy */ }
  return text;
}
export function hasFreshBackup() { try { return !!localStorage.getItem(FRESH_COPY_KEY); } catch { return false; } }
export function restoreFreshBackup() {
  try { const j = JSON.parse(localStorage.getItem(FRESH_COPY_KEY) || 'null'); return !!j && importJson(j.text); } catch { return false; }
}
/** Wipes what [o] says (true = wipe). Categories and wallets stay; with the records wiped the starting balance goes back to zero. */
export function freshStart(o) {
  const d = data, def = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  if (o.txns) { d.txns = []; for (const w of d.wallets) w.opening = 0; }
  if (o.limits) for (const c of d.categories) c.monthlyLimit = 0;
  if (o.installments) d.installments = [];
  if (o.bills) d.bills = [];
  if (o.circles) d.circles = [];
  if (o.loans) { d.loans = []; d.loanInstallments = []; }
  for (const k of freshKeys(o)) d.settings[k] = def[k];
  ensureSeeded();
  changed();
}
export const FRESH_UNPAID = 0, FRESH_PAID_NOW = 1, FRESH_PAID_FROM_START = 2;
/**
 * After a fresh start: what is true right now. `paidMode` says what the typed `balance` means for this month's payments:
 * FRESH_UNPAID they are not paid yet (they go back to unpaid and come off Available);
 * FRESH_PAID_NOW they are paid and the balance is what is in hand now (they show in the month as paid, nothing more comes off);
 * FRESH_PAID_FROM_START they are paid but the balance is the money before the month's salary and payments: the salary is added
 * and the payments are written back as real records, so they come off it.
 * Salary not arrived: no salary record, it stays "still coming" (counted once).
 */
export function finishFreshStart(balance, salaryArrived, paidMode) {
  const today = C.todayEpoch(), cycle = C.cycleFor(today, S().cycleStart);
  // Starting money typed in an earlier run is replaced, never added to. Unless the balance is "from before the month", nothing is carried over from last month.
  data.txns = data.txns.filter((t) => t.source !== 'OPENING');
  if (paidMode === FRESH_PAID_NOW) for (const w of data.wallets) w.opening = 0;
  const replay = { inst: new Map(), circle: new Map(), bills: [] };
  const orig = { inst: new Map(), circle: new Map(), bill: new Map() };
  const inCycle = (d) => d >= cycle.start && d < cycle.nextStart;
  const records = (source, id) => data.txns.filter((t) => t.type === 'EXPENSE' && t.source === source && t.sourceId === id && inCycle(t.epochDay));
  // Repeating this flow must not pay anything twice: an installment, gam'eya share or monthly bill is recorded once per month.
  // Records beyond the number of due dates in this month (left by earlier runs) are removed first.
  const dropExtra = (list, keep) => { const extra = new Set(list.sort((a, b) => a.id - b.id).slice(Math.max(keep, 1))); if (extra.size) data.txns = data.txns.filter((t) => !extra.has(t)); };
  for (const i of data.installments) { const p = C.plan(i.amount, i.total, i.paid, i.firstDue); let n = 0; for (let k = 0; k < i.total; k++) if (inCycle(p.dueOf(k))) n++; dropExtra(records('INSTALLMENT', i.id), n); }
  for (const c of data.circles) { const p = C.plan(c.share, c.months, c.paid, c.firstDue), skip = C.circle(c).skip; let n = 0; for (let k = 0; k < c.months; k++) if (k !== skip && inCycle(p.dueOf(k))) n++; dropExtra(records('CIRCLE', c.id), n); }
  for (const b of data.bills) if (b.frequency === 'MONTHLY') dropExtra(records('BILL', b.id), 1);
  {
    const back = (x, amount, total, map, origMap) => { const was = x.paid; while (x.paid > 0 && C.plan(amount, total, x.paid, x.firstDue).dueOf(x.paid - 1) >= cycle.start) x.paid--; if (x.paid !== was) { map.set(x.id, was - x.paid); origMap.set(x.id, was); } };
    for (const i of data.installments) back(i, i.amount, i.total, replay.inst, orig.inst);
    for (const c of data.circles) back(c, c.share, c.months, replay.circle, orig.circle);
    for (const r of data.loanInstallments) {
      if (r.paidDay == null || r.paidDay < cycle.start || r.paidDay >= cycle.nextStart || !((r.paidAmount || 0) > 0.004)) continue;
      const l = byId(data.loans, r.loanId);
      if (l) { l.repaid = Math.max(l.repaid - r.paidAmount, 0); l.closed = false; }
      r.paidAmount = 0; r.paidDay = null;
    }
    for (const b of data.bills) {
      if (b.frequency !== 'MONTHLY' || b.nextDue < cycle.nextStart) continue;
      const prev = C.addMonths(b.nextDue, -1, b.anchorDay);
      if (prev >= cycle.start && prev < cycle.nextStart) { orig.bill.set(b.id, b.nextDue); b.nextDue = prev; replay.bills.push(b.id); }
    }
  }
  const cat = categoryNamed('Salary', 'INCOME');
  const mine = () => data.txns.filter((t) => t.type === 'INCOME' && cycle.contains(t.epochDay));
  if (paidMode !== FRESH_PAID_NOW) {
    // The balance is the money before this month's salary: take the salary record out first, it is added back below.
    data.txns = data.txns.filter((t) => !(t.type === 'INCOME' && cycle.contains(t.epochDay) && (t.source === 'SALARY' || (cat != null && t.categoryId === cat && !t.source))));
  } else if (salaryArrived) {
    // A salary the person already typed in by hand this month counts as the salary record, so it is never added twice.
    if (!mine().some((t) => t.source === 'SALARY')) { const t = mine().find((x) => cat != null && x.categoryId === cat && !x.source); if (t) t.source = 'SALARY'; }
  } else data.txns = data.txns.filter((t) => !(t.source === 'SALARY' && cycle.contains(t.epochDay)));
  S().salaryHeld = salaryArrived ? 0 : cycle.start;
  const wid = defaultWallet(), w = byId(data.wallets, wid);
  const setOpening = () => { const delta = balance - walletBalance(wid); if (!X.reconMatched(delta)) w.opening += delta / rateOf(w.currency); };
  const replayAll = () => {
    // Only what has no record yet this month is written, then the paid count goes back to what it was.
    for (const i of data.installments.slice()) {
      const k = replay.inst.get(i.id); if (!k) continue;
      for (let n = k - records('INSTALLMENT', i.id).length; n > 0; n--) payInstallment(byId(data.installments, i.id));
      byId(data.installments, i.id).paid = orig.inst.get(i.id);
    }
    for (const c of data.circles.slice()) {
      const k = replay.circle.get(c.id); if (!k) continue;
      for (let n = k - records('CIRCLE', c.id).length; n > 0; n--) payCircle(byId(data.circles, c.id));
      byId(data.circles, c.id).paid = orig.circle.get(c.id);
    }
    for (const id of replay.bills) { const b = byId(data.bills, id); if (!b) continue; if (records('BILL', id).length) b.nextDue = orig.bill.get(id); else payBill(b, null, b.nextDue); }
  };
  if (paidMode === FRESH_UNPAID) {
    // "Not paid yet": the records of what went back to unpaid are removed, so nothing is counted as both paid and due.
    const drop = new Set();
    for (const [id, k] of replay.inst) records('INSTALLMENT', id).sort((a, b) => b.id - a.id).slice(0, k).forEach((t) => drop.add(t));
    for (const [id, k] of replay.circle) records('CIRCLE', id).sort((a, b) => b.id - a.id).slice(0, k).forEach((t) => drop.add(t));
    for (const id of replay.bills) records('BILL', id).forEach((t) => drop.add(t));
    if (drop.size) data.txns = data.txns.filter((t) => !drop.has(t));
  }
  if (paidMode !== FRESH_PAID_NOW) {
    // The typed money is this month's money (never "left from last month"), then salary and payments on top.
    { const delta = balance - walletBalance(wid);
      if (delta > 0.005) data.txns.push(txn({ type: 'INCOME', amount: delta, currency: S().baseCurrency, rate: 1, walletId: wid, note: 'Starting balance', epochDay: cycle.start, source: 'OPENING' }));
      else setOpening(); }
    if (salaryArrived) postSalaryNow();
    if (paidMode === FRESH_PAID_FROM_START) replayAll();
  } else {
    if (salaryArrived) postSalaryNow();
    // Paid payments are written as real records (so the month shows them), then the balance is set to what the person typed.
    if (paidMode === FRESH_PAID_NOW) replayAll();
    // The typed balance is the whole truth: money this month starts with, not "left from last month".
    const delta = balance - walletBalance(wid);
    if (delta > 0.005) data.txns.push(txn({ type: 'INCOME', amount: delta, currency: S().baseCurrency, rate: 1, walletId: wid, note: 'Starting balance', epochDay: cycle.start, source: 'OPENING' }));
    else setOpening();
  }
  logReconcile({ day: today, walletId: wid, kind: 'MATCH', amount: 0, note: 'Starting balance after a fresh start' });
  changed();
}

// ---------- Seed ----------

export function ensureSeeded() {
  if (data.categories.length) return;
  let sort = 0;
  for (const [name, subs] of EXPENSE_SEED) {
    const pid = nextId();
    data.categories.push({ id: pid, name, parentId: null, kind: 'EXPENSE', monthlyLimit: 0, sort: sort++, archived: false });
    subs.forEach((s, i) => data.categories.push({ id: nextId(), name: s, parentId: pid, kind: 'EXPENSE', monthlyLimit: 0, sort: i, archived: false }));
  }
  for (const name of INCOME_SEED) data.categories.push({ id: nextId(), name, parentId: null, kind: 'INCOME', monthlyLimit: 0, sort: sort++, archived: false });
  changed();
}

export const wallets = () => data.wallets.filter((w) => !w.archived).sort((a, b) => a.sort - b.sort);
export const categories = () => data.categories.filter((c) => !c.archived);
export const byId = (list, id) => list.find((x) => x.id === id);

export function categoryNamed(name, kind) {
  const n = name.toLowerCase();
  return (data.categories.find((c) => c.name.toLowerCase() === n && c.kind === kind && !c.archived) ||
    data.categories.find((c) => c.name.toLowerCase() === n && c.kind === kind))?.id ?? null;
}
/** All money lives in one account. Old data may still hold several wallets; their ids stay but nothing shows them. */
function defaultWallet() {
  if (!data.wallets.length) data.wallets.push({ id: nextId(), name: 'Money', type: 'CASH', currency: S().baseCurrency, opening: 0, sort: 0, archived: false });
  const ws = data.wallets.filter((w) => !w.archived).sort((a, b) => a.sort - b.sort);
  const all = ws.length ? ws : data.wallets;
  return (all.find((w) => w.id === S().lastWallet) || all[0]).id;
}

export function categoryLabel(id) {
  const c = byId(data.categories, id);
  if (!c) return 'No category';
  const p = c.parentId ? byId(data.categories, c.parentId) : null;
  return p ? `${p.name} · ${c.name}` : c.name;
}

// ---------- Transactions ----------

function txn(t) {
  return {
    id: nextId(), type: 'EXPENSE', amount: 0, currency: S().baseCurrency, rate: 1, walletId: 0, toWalletId: null,
    categoryId: null, note: '', epochDay: C.todayEpoch(), createdAt: Date.now(), source: '', sourceId: 0, spread: false, tags: [], exceptional: false, ...t,
  };
}

export function saveTxn(t) {
  if (!t.walletId) t = { ...t, walletId: defaultWallet() };
  if (t.tags) t = { ...t, tags: normTags(t.tags) };
  let saved = null;
  if (!t.id) { saved = txn(t); data.txns.push(saved); }
  else {
    const i = data.txns.findIndex((x) => x.id === t.id);
    if (i >= 0) {
      const old = data.txns[i];
      data.txns[i] = { ...old, ...t };
      saved = data.txns[i];
      if (old.source === 'PIGGY') piggyApply(old.sourceId, base(data.txns[i]) - base(old));
      if (old.source === 'PIGGYOUT') piggyApply(old.sourceId, base(old) - base(data.txns[i]));
      if (old.source === 'LOAN') loanFollowsTxn(old, data.txns[i]);
    }
  }
  if (t.type === 'EXPENSE' && t.categoryId && !t.source) S().lastCategory = t.categoryId;
  S().lastWallet = t.walletId;
  changed();
  return saved;
}

export function deleteTxn(t) {
  data.txns = data.txns.filter((x) => x.id !== t.id);
  if (t.source === 'PIGGY') piggyApply(t.sourceId, -base(t));
  if (t.source === 'PIGGYOUT') piggyApply(t.sourceId, base(t));
  if (t.source === 'INSTALLMENT') { const i = byId(data.installments, t.sourceId); if (i) i.paid = Math.max(i.paid - 1, 0); }
  if (t.source === 'CIRCLE') {
    const c = byId(data.circles, t.sourceId);
    if (c) { if (t.type === 'INCOME') c.payoutReceived = false; else { c.paid = Math.max(c.paid - 1, 0); if (c.paid > 0 && c.paid === C.circle(c).skip) c.paid--; } }
  }
  if (t.source === 'LOAN') {
    const l = byId(data.loans, t.sourceId);
    if (l) {
      const lent = l.direction === 'LENT';
      if ((lent && t.type === 'INCOME') || (!lent && t.type === 'EXPENSE')) {
        l.repaid = Math.max(l.repaid - t.amount, 0);
        applyToInstalments(l.id, -t.amount, t.epochDay, t.walletId);
        l.closed = l.repaid >= l.amount - 0.001;
      }
    }
  }
  changed();
}

/** Things bought lately (same name, last price): the add screen offers them as one-tap chips. */
export function recentItems(limit = 6) {
  const today = C.todayEpoch(), seen = new Map();
  for (const t of [...data.txns].sort((a, b) => b.epochDay - a.epochDay || b.createdAt - a.createdAt)) {
    if (t.type !== 'EXPENSE' || t.source || !t.note.trim() || t.epochDay < today - 90) continue;
    const k = t.note.trim().toLowerCase();
    const o = seen.get(k) || { note: t.note.trim(), amount: t.currency === S().baseCurrency ? t.amount : base(t), categoryId: t.categoryId, n: 0 };
    o.n++; seen.set(k, o);
  }
  return [...seen.values()].sort((a, b) => b.n - a.n).slice(0, limit);
}

/** Guesses the category for a quick note like "koshary". It learns: the category used most often for the same word wins (a tie goes to the latest). */
export function guessCategory(note, type) {
  if (!note.trim()) return null;
  const key = C.normKey(note);
  const count = new Map(), last = new Map();
  for (const t of data.txns) {
    if (t.type !== type || !t.categoryId || t.source || C.normKey(t.note) !== key) continue;
    count.set(t.categoryId, (count.get(t.categoryId) || 0) + 1);
    last.set(t.categoryId, Math.max(last.get(t.categoryId) || 0, t.epochDay));
  }
  let best = null;
  for (const [id, n] of count) if (best == null || n > count.get(best) || (n === count.get(best) && last.get(id) > last.get(best))) best = id;
  if (best != null) return best;
  const ALIAS = { 'مرتب': 'salary', 'مرتبي': 'salary', 'راتب': 'salary', 'راتبي': 'salary', 'قبضت': 'salary' };
  const words = key.split(' ').map((w) => ALIAS[w] || w).filter((w) => w.length >= 3);
  return categories().filter((c) => c.kind === type).find((c) => {
    const cn = c.name.toLowerCase();
    return words.some((w) => cn === w || cn.startsWith(w) || w.startsWith(cn));
  })?.id ?? null;
}

/** Saves an expense typed as a sentence ("koshary 60"): category from the words, else the last one used. */
export function quickExpense(note, amount, daysAgo = 0) {
  const cat = guessCategory(note, 'EXPENSE') || S().lastCategory || null;
  const t = txn({ type: 'EXPENSE', amount, walletId: defaultWallet(), categoryId: cat, note: note.trim(), epochDay: C.todayEpoch() - daysAgo });
  data.txns.push(t);
  changed();
  return t;
}

/** The chips on the add sheet: what you add most often in the last 60 days (2 times or more), up to 6. Removed chips stay removed. */
export function suggestions(today = C.todayEpoch(), limit = 6) {
  const hidden = new Set(S().favHidden || []);
  const groups = new Map();
  for (const t of data.txns) {
    if (t.type !== 'EXPENSE' || t.source || !t.note.trim() || t.currency !== S().baseCurrency || t.epochDay <= today - 60 || t.epochDay > today) continue;
    const k = `${C.normKey(t.note)}|${Math.round(t.amount * 100)}|${t.categoryId || 0}`;
    const g = groups.get(k) || { note: t.note.trim(), amount: t.amount, categoryId: t.categoryId, n: 0, last: 0, key: `${C.normKey(t.note)}|${Math.round(t.amount * 100)}` };
    g.n++; g.last = Math.max(g.last, t.epochDay); groups.set(k, g);
  }
  return [...groups.values()].filter((g) => g.n >= 2 && !hidden.has(g.key)).sort((a, b) => b.n - a.n || b.last - a.last).slice(0, limit);
}
export function hideFavourite(g) { S().favHidden = [...(S().favHidden || []), g.key].slice(-100); changed(); }

/** Puts back a transaction that was just deleted and redoes what deleting it reversed. For Undo. */
export function restoreTxn(t) {
  if (byId(data.txns, t.id)) return;
  data.txns.push(t);
  if (t.source === 'PIGGY') piggyApply(t.sourceId, base(t));
  if (t.source === 'PIGGYOUT') piggyApply(t.sourceId, -base(t));
  if (t.source === 'INSTALLMENT') { const i = byId(data.installments, t.sourceId); if (i) i.paid += 1; }
  if (t.source === 'CIRCLE') { const c = byId(data.circles, t.sourceId); if (c) { if (t.type === 'INCOME') c.payoutReceived = true; else { c.paid += 1; skipTurn(c); } } }
  if (t.source === 'LOAN') {
    const l = byId(data.loans, t.sourceId);
    if (l) {
      const lent = l.direction === 'LENT';
      if ((lent && t.type === 'INCOME') || (!lent && t.type === 'EXPENSE')) {
        l.repaid += t.amount;
        applyToInstalments(l.id, t.amount, t.epochDay, t.walletId);
        l.closed = l.repaid >= l.amount - 0.001;
      }
    }
  }
  changed();
}

/** Runs a payment and returns what Undo needs: the new money records and the bills' old due dates. */
export function trackPay(fn) {
  const before = new Set(data.txns.map((t) => t.id));
  const dues = data.bills.map((b) => [b.id, b.nextDue]);
  fn();
  return { txnIds: data.txns.filter((t) => !before.has(t.id)).map((t) => t.id), bills: dues.filter(([id, d]) => byId(data.bills, id)?.nextDue !== d) };
}

/** The last 7 days against the 7 before, for the Friday/Saturday card. */
export function week(today, dayReference) {
  const from = today - 6;
  const ex = (a, b) => data.txns.filter((t) => t.type === 'EXPENSE' && !t.spread && t.source !== 'PIGGY' && t.source !== 'LOAN' && t.epochDay >= a && t.epochDay < b);
  const now = ex(from, today + 1), before = ex(from - 7, from);
  const top = {};
  for (const t of now) { const c = byId(data.categories, t.categoryId); if (!c) continue; const p = c.parentId ? byId(data.categories, c.parentId) : c; top[p.name] = (top[p.name] || 0) + base(t); }
  const perDay = {};
  for (const t of now) perDay[t.epochDay] = (perDay[t.epochDay] || 0) + base(t);
  let under = 0;
  if (dayReference > 0) for (let d = from; d <= today; d++) if ((perDay[d] || 0) <= dayReference) under++;
  const best = Object.entries(top).sort((a, b) => b[1] - a[1])[0];
  return { spent: now.reduce((a, t) => a + base(t), 0), previous: before.reduce((a, t) => a + base(t), 0), topCategory: best ? best[0] : null, topAmount: best ? best[1] : 0, daysUnder: under };
}

// ---------- Tags (projects): one word per tag, any transaction can have several ----------

export const normTags = (list) => [...new Set((list || []).map((x) => String(x).trim().replace(/^#/, '')).filter(Boolean))].slice(0, 5);
export const tagsOf = (t) => t.tags || [];
export function allTags() {
  const m = {};
  for (const t of data.txns) for (const g of tagsOf(t)) m[g] = (m[g] || 0) + 1;
  return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, n }));
}
/** Per tag: money spent, money earned, number of transactions and the split by category. */
export function tagTotals() {
  const m = new Map();
  const nm = (id) => { const c = byId(data.categories, id); if (!c) return 'No category'; const p = c.parentId ? byId(data.categories, c.parentId) : c; return (p || c).name; };
  for (const t of data.txns) {
    if (t.type === 'TRANSFER') continue;
    for (const g of tagsOf(t)) {
      const o = m.get(g) || { name: g, spent: 0, earned: 0, count: 0, cats: {}, last: 0 };
      if (t.type === 'EXPENSE') { o.spent += base(t); const k = nm(t.categoryId); o.cats[k] = (o.cats[k] || 0) + base(t); } else o.earned += base(t);
      o.count++; o.last = Math.max(o.last, t.epochDay);
      m.set(g, o);
    }
  }
  return [...m.values()].sort((a, b) => b.last - a.last);
}
export function renameTag(from, to) {
  to = String(to).trim().replace(/^#/, '');
  if (!to) return;
  for (const t of data.txns) if (tagsOf(t).includes(from)) t.tags = normTags(tagsOf(t).map((x) => (x === from ? to : x)));
  changed();
}
export function removeTag(name) { for (const t of data.txns) if (tagsOf(t).includes(name)) t.tags = tagsOf(t).filter((x) => x !== name); changed(); }

// ---------- Pay a whole group at once ----------

/** Payments of one group (a provider, credit cards, gam'eya, bills...) that fall due up to the end of the month starting at [monthStart]. */
export function groupPayments(monthStart) {
  const s = S();
  const cycle = C.cycleFor(monthStart, s.cycleStart);
  const end = cycle.nextStart;
  const groups = new Map();
  const add = (key, title, o) => { const g = groups.get(key) || { key, title, items: [], total: 0 }; g.items.push(o); g.total += o.amount; groups.set(key, g); };
  for (const b of data.bills) {
    if (b.active === false) continue;
    const n = C.occurrences(b.nextDue, b.frequency, b.everyN, b.nextDue, end, b.anchorDay).length;
    if (n > 0) add(b.kind === 'SUB' ? 'subs' : 'bills', b.kind === 'SUB' ? 'Subscriptions' : 'Bills', { kind: 'BILL', id: b.id, name: b.name, n, amount: estimate(b) * rateOf(b.currency) * n });
  }
  for (const i of data.installments) {
    const n = C.plan(i.amount, i.total, i.paid, i.firstDue).unpaidDueIn(-1e9, end).length;
    if (!n) continue;
    const card = String(i.type).toLowerCase() === 'credit card';
    const label = i.provider && i.provider.trim() ? i.provider.trim() : i.type;
    add(card ? 'cards' : 'p:' + label.toLowerCase(), card ? 'Credit cards' : label, { kind: 'INSTALLMENT', id: i.id, name: i.name, n, amount: i.amount * n });
  }
  for (const c of data.circles) {
    const n = C.circle(c).plan.unpaidDueIn(-1e9, end).length;
    if (n > 0) add('circles', "Gam'eya", { kind: 'CIRCLE', id: c.id, name: c.name, n, amount: c.share * n });
  }
  return [...groups.values()].sort((a, b) => b.total - a.total);
}
/** Marks every item of a group as paid. Returns what is needed to undo it. */
export function payGroup(group, day = null) {
  const undo = { txnIds: [], bills: [] };
  const before = new Set(data.txns.map((t) => t.id));
  for (const it of group.items) {
    for (let k = 0; k < it.n; k++) {
      if (it.kind === 'BILL') { const b = byId(data.bills, it.id); if (b) { undo.bills.push([b.id, b.nextDue]); payBill(b, it.each ?? null, day ?? C.todayEpoch()); } }
      if (it.kind === 'INSTALLMENT') { const x = byId(data.installments, it.id); if (x) payInstallment(x, day); }
      if (it.kind === 'CIRCLE') { const x = byId(data.circles, it.id); if (x) payCircle(x, day); }
    }
  }
  undo.txnIds = data.txns.filter((t) => !before.has(t.id)).map((t) => t.id);
  return undo;
}
export function undoPayGroup(undo) {
  for (const id of [...undo.txnIds].reverse()) { const t = byId(data.txns, id); if (t) deleteTxn(t); }
  for (const [id, due] of [...undo.bills].reverse()) { const b = byId(data.bills, id); if (b) b.nextDue = due; }
  changed();
}

// ---------- Bills ----------

export function saveBill(b) {
  if (!b.id) data.bills.push({ ...b, id: nextId() });
  else { const i = data.bills.findIndex((x) => x.id === b.id); data.bills[i] = b; }
  changed();
}
export function deleteBill(b) { data.bills = data.bills.filter((x) => x.id !== b.id); changed(); }
export function estimate(b) {
  if (!b.variable) return b.amount;
  const last = data.txns.filter((t) => t.source === 'BILL' && t.sourceId === b.id).sort((a, c) => c.epochDay - a.epochDay).slice(0, 3);
  return last.length ? last.reduce((s, t) => s + t.amount, 0) / last.length : b.amount;
}
export function payBill(b, amount = null, day = C.todayEpoch()) {
  data.txns.push(txn({
    type: 'EXPENSE', amount: amount ?? estimate(b), currency: b.currency, rate: rateOf(b.currency),
    walletId: b.walletId || defaultWallet(),
    categoryId: b.categoryId || categoryNamed(b.kind === 'SUB' ? 'Subscriptions' : 'Bills', 'EXPENSE'),
    note: b.name, epochDay: day, source: 'BILL', sourceId: b.id, spread: C.isSpread(b.frequency, b.everyN),
  }));
  skipBill(b);
}
let autoPosting = false;
/** Records every fixed bill with autoPost that is due, each on its own due date (at most 12 per bill). Returns [{name, amount, currency, day}]. */
export function autoPostBills(today = C.todayEpoch()) {
  if (autoPosting) return [];
  // Web bills have no `active` flag unless they were paused: a missing flag means active.
  if (!X.autoPostPlan(data.bills.map((b) => ({ ...b, active: b.active !== false })), today, C.nextDue).length) return [];
  autoPosting = true;
  const posted = [];
  try {
    for (const start of data.bills.slice()) {
      if (!start.autoPost || start.variable || start.active === false) continue;
      let b = start, n = 0;
      while (b && n < 12 && b.nextDue <= today) {
        const day = b.nextDue;
        const amount = estimate(b);
        payBill(b, null, day);
        posted.push({ name: b.name, amount, currency: b.currency, day });
        b = byId(data.bills, start.id);
        n++;
      }
    }
  } finally { autoPosting = false; }
  return posted;
}
/** Rows for the CSV file: the transactions from fromDay to toDay (both included), oldest first. */
export function csvRows(fromDay, toDay) {
  return data.txns.filter((t) => t.epochDay >= fromDay && t.epochDay <= toDay)
    .sort((a, b) => a.epochDay - b.epochDay || a.id - b.id)
    .map((t) => ({
      epochDay: t.epochDay, type: t.type, amount: t.amount, currency: t.currency || S().baseCurrency, rate: t.rate || 1,
      categoryLabel: t.categoryId == null ? '' : categoryLabel(t.categoryId),
      walletName: byId(data.wallets, t.walletId)?.name || '', note: t.note || '', tags: tagsOf(t),
    }));
}
export function skipBill(b) {
  const x = byId(data.bills, b.id);
  if (x) x.nextDue = C.nextDue(x.nextDue, x.frequency, x.everyN, x.anchorDay);
  changed();
}

// ---------- Installments ----------

export function saveInstallment(it) {
  if (!it.id) data.installments.push({ ...it, id: nextId() });
  else { const i = data.installments.findIndex((x) => x.id === it.id); data.installments[i] = it; }
  changed();
}
export function deleteInstallment(it) { data.installments = data.installments.filter((x) => x.id !== it.id); changed(); }
export function payInstallment(it, dayArg = null) {
  const x = byId(data.installments, it.id);
  if (!x || x.paid >= x.total) return;
  // Recorded on the day it was due when that day has passed, so old installments land in their own months.
  const due = C.plan(x.amount, x.total, x.paid, x.firstDue).dueOf(x.paid), today = C.todayEpoch();
  const day = dayArg ?? (due < today ? due : today);
  data.txns.push(txn({
    type: 'EXPENSE', amount: x.amount, walletId: x.walletId || defaultWallet(), categoryId: categoryNamed('Installments', 'EXPENSE'),
    note: x.name, epochDay: day, source: 'INSTALLMENT', sourceId: x.id,
  }));
  x.paid++;
  changed();
}

// ---------- Circles ----------

/** Moves a circle's paid count past my turn month (that share is never paid). */
const skipTurn = (c) => { c.paid = C.circle(c).skipTurn(); };
/** Old gam'eyas: normalised once at start. */
export function skipCircleTurns() {
  let any = false;
  for (const c of data.circles) { const n = C.circle(c).skipTurn(); if (n !== c.paid) { c.paid = n; any = true; } }
  if (any) changed();
}
export function saveCircle(c) {
  c = { ...c }; skipTurn(c);
  if (!c.id) data.circles.push({ ...c, id: nextId() });
  else { const i = data.circles.findIndex((x) => x.id === c.id); data.circles[i] = c; }
  changed();
}
export function deleteCircle(c) { data.circles = data.circles.filter((x) => x.id !== c.id); changed(); }
export function payCircle(c, dayArg = null) {
  const x = byId(data.circles, c.id);
  if (!x) return;
  skipTurn(x);
  if (x.paid >= x.months) { changed(); return; }
  const due = C.circle(x).plan.dueOf(x.paid), today = C.todayEpoch();
  const day = dayArg ?? (due < today ? due : today);
  data.txns.push(txn({
    type: 'EXPENSE', amount: x.share, walletId: x.walletId || defaultWallet(), categoryId: categoryNamed("Gam'eya", 'EXPENSE'),
    note: `${x.name} share`, epochDay: day, source: 'CIRCLE', sourceId: x.id,
  }));
  x.paid++;
  skipTurn(x);
  changed();
}
export function receivePayout(c, dayArg = null) {
  const x = byId(data.circles, c.id);
  if (!x || x.payoutReceived) return;
  const pd = C.circle(x).payoutDate, today = C.todayEpoch();
  const day = dayArg ?? (pd < today ? pd : today);
  data.txns.push(txn({
    type: 'INCOME', amount: C.circle(x).payout, walletId: x.walletId || defaultWallet(), categoryId: categoryNamed("Gam'eya payout", 'INCOME'),
    note: `${x.name} payout`, epochDay: day, source: 'CIRCLE', sourceId: x.id,
  }));
  x.payoutReceived = true;
  changed();
}

// ---------- Loans ----------

export const loanRows = (loanId) => data.loanInstallments.filter((r) => r.loanId === loanId).sort((a, b) => a.dueDay - b.dueDay);

/**
 * Borrowing: the money is income in the month it came; every repayment is a commitment in the month it is due.
 * Lending is the mirror. [schedule] is [{ due, amount }]; with only [due] it is one lump; with neither the loan has no date yet.
 */
export function addLoan({ person, lent, amount, walletId, day, due, note, record = true, schedule = [], countInBudget = true }) {
  const id = nextId();
  const plan = schedule.length ? schedule : due != null ? [{ due, amount }] : [];
  data.loans.push({
    id, person, direction: lent ? 'LENT' : 'BORROWED', amount, repaid: 0, epochDay: day, dueDay: plan.length ? plan[0].due : null, note: note || '', closed: false,
    recordedIncome: !!record, scheduleType: plan.length > 1 ? 'INSTALLMENTS' : 'LUMP', countInBudget,
  });
  for (const s of plan) data.loanInstallments.push({ id: nextId(), loanId: id, dueDay: s.due, amount: s.amount, paidAmount: 0, paidDay: null, walletId: null });
  if (record) {
    data.txns.push(txn({
      type: lent ? 'EXPENSE' : 'INCOME', amount, walletId: walletId || defaultWallet(),
      categoryId: lent ? categoryNamed('Loans', 'EXPENSE') : categoryNamed('Borrowed', 'INCOME'),
      note: lent ? `Lent to ${person}` : `Borrowed from ${person}`, epochDay: day, source: 'LOAN', sourceId: id,
    }));
  }
  changed();
  return id;
}
/** Was the loan's first money record made? (Switching "the money came to my wallet" off makes none.) */
export function loanRecorded(l) {
  if (l.recordedIncome !== undefined) return !!l.recordedIncome;
  const first = l.direction === 'LENT' ? 'EXPENSE' : 'INCOME';
  return data.txns.some((t) => t.source === 'LOAN' && t.sourceId === l.id && t.type === first);
}
/** Moves paid amounts on the instalments: delta > 0 settles the oldest unpaid first, < 0 takes back from the latest paid. */
function applyToInstalments(loanId, delta, day, walletId) {
  const rows = loanRows(loanId);
  if (!rows.length) return;
  if (delta > 0.004) {
    for (const [id, amt] of C.loanAllocate(rows, delta).parts) { const r = byId(data.loanInstallments, id); r.paidAmount = (r.paidAmount || 0) + amt; r.paidDay = day; r.walletId = walletId || r.walletId || null; }
  } else if (delta < -0.004) {
    for (const [id, amt] of C.loanUnallocate(rows, -delta)) { const r = byId(data.loanInstallments, id); r.paidAmount = Math.max((r.paidAmount || 0) - amt, 0); if (r.paidAmount < 0.005) r.paidDay = null; }
  }
}
/** Editing a loan's money record in the transactions list keeps the loan itself in step. */
function loanFollowsTxn(old, now) {
  const l = byId(data.loans, old.sourceId);
  if (!l) return;
  const lent = l.direction === 'LENT';
  const isRepayment = (lent && old.type === 'INCOME') || (!lent && old.type === 'EXPENSE');
  if (isRepayment) { l.repaid = Math.max(l.repaid + now.amount - old.amount, 0); applyToInstalments(l.id, now.amount - old.amount, now.epochDay, now.walletId); }
  else l.amount = now.amount;
  l.closed = l.repaid >= l.amount - 0.001;
}
/** Changes a loan's person, amount or note. Its first money record follows, so the balance stays right; only the unpaid instalments are rebuilt. */
export function editLoan(l, { person, amount, note }) {
  const x = byId(data.loans, l.id);
  if (!x) return;
  const lent = x.direction === 'LENT';
  const first = lent ? 'EXPENSE' : 'INCOME';
  const oldPerson = x.person;
  const oldAmount = x.amount;
  x.person = person; x.note = note ?? x.note;
  if (amount > 0) x.amount = amount;
  for (const t of data.txns) {
    if (t.source !== 'LOAN' || t.sourceId !== x.id) continue;
    if (t.type === first) { if (amount > 0) t.amount = amount; t.note = lent ? `Lent to ${person}` : `Borrowed from ${person}`; }
    else if (person !== oldPerson) t.note = lent ? `${person} paid back` : `Paid back ${person}`;
  }
  if (amount > 0 && Math.abs(amount - oldAmount) > 0.004) {
    const rows = loanRows(x.id);
    const open = rows.filter((r) => C.instRemaining(r) > 0.004);
    if (open.length) {
      // A part-paid instalment is cut down to what was paid; untouched ones are rebuilt for what is left.
      for (const r of open) if ((r.paidAmount || 0) > 0.004) r.amount = r.paidAmount;
      const gone = new Set(open.filter((r) => (r.paidAmount || 0) <= 0.004).map((r) => r.id));
      data.loanInstallments = data.loanInstallments.filter((r) => !gone.has(r.id));
      const paidSum = rows.reduce((a, r) => a + (r.paidAmount || 0), 0);
      const left = Math.round((amount - paidSum) * 100) / 100;
      if (left > 0.004) for (const s of C.loanGenerate(left, Math.max(open.length, 1), Math.min(...open.map((r) => r.dueDay)))) {
        data.loanInstallments.push({ id: nextId(), loanId: x.id, dueDay: s.due, amount: s.amount, paidAmount: 0, paidDay: null, walletId: null });
      }
    }
  }
  x.closed = x.repaid >= x.amount - 0.001;
  changed();
}
export const remaining = (l) => Math.max(l.amount - l.repaid, 0);
/** Gives a loan that had no date a repayment plan: [count] monthly instalments from [first] for what is still owed. */
export function setRepayment(l, first, count = 1) {
  const x = byId(data.loans, l.id);
  if (!x) return;
  data.loanInstallments = data.loanInstallments.filter((r) => !(r.loanId === x.id && (r.paidAmount || 0) <= 0.004));
  const plan = C.loanGenerate(remaining(x), count, first);
  for (const s of plan) data.loanInstallments.push({ id: nextId(), loanId: x.id, dueDay: s.due, amount: s.amount, paidAmount: 0, paidDay: null, walletId: null });
  x.dueDay = first; x.scheduleType = plan.length > 1 ? 'INSTALLMENTS' : 'LUMP';
  changed();
}
export function loanPayment(l, amount, walletId = null, day = C.todayEpoch()) {
  const x = byId(data.loans, l.id);
  if (!x) return;
  const lent = x.direction === 'LENT';
  // If the loan never touched the balance, paying it back must not touch it either.
  if (loanRecorded(x)) data.txns.push(txn({
    type: lent ? 'INCOME' : 'EXPENSE', amount, walletId: walletId || defaultWallet(),
    categoryId: lent ? categoryNamed('Loan repaid', 'INCOME') : categoryNamed('Loans', 'EXPENSE'),
    note: lent ? `${x.person} paid back` : `Paid back ${x.person}`, epochDay: day, source: 'LOAN', sourceId: x.id,
  }));
  applyToInstalments(x.id, amount, day, walletId);
  x.repaid += amount;
  x.closed = x.repaid >= x.amount - 0.001;
  changed();
}
/** "I paid" / "Got it": settles the next unpaid instalment (all that is left when the loan has no schedule). */
export function payNextInstalment(l, walletId = null, day = C.todayEpoch()) {
  const x = byId(data.loans, l.id);
  if (!x) return;
  const next = C.loanNext(loanRows(x.id));
  loanPayment(x, next ? C.instRemaining(next) : remaining(x), walletId, day);
}
/** Deleting a loan also removes the money records it made, so wallets and the budget stay right. */
export function deleteLoan(l) {
  data.txns = data.txns.filter((t) => !(t.source === 'LOAN' && t.sourceId === l.id));
  data.loanInstallments = data.loanInstallments.filter((r) => r.loanId !== l.id);
  data.loans = data.loans.filter((x) => x.id !== l.id);
  changed();
}

// ---------- Salary ----------

export function salaryDateIn(cycle, day) {
  // A month that began the day the salary arrived: that day is the salary day.
  if (C.isArrival(cycle.start)) return cycle.start;
  const { y, m } = C.ymd(cycle.start);
  const next = m === 12 ? [y + 1, 1] : [y, m + 1];
  return [C.startIn(y, m, day), C.startIn(next[0], next[1], day)].find((d) => cycle.contains(d)) ?? null;
}
/** The salary for the month of [d]: the latest planned change at or before it, else the normal salary. */
export const salaryFor = (d) => P.stepAt(S().salarySteps, P.ymOf(d)) ?? S().salary;
/** The month (as a P.ymOf number) the current salary belongs to. */
export function salaryYm(today = C.todayEpoch()) {
  const s = S();
  const cycle = C.cycleFor(today, s.cycleStart);
  if (C.isArrival(cycle.start)) { const i = C.labelMonthIdx(cycle.start, s.cycleStart); return P.ymOf(C.epochOf(Math.floor(i / 12), (i % 12) + 1, 1)); }
  return P.ymOf(salaryDateIn(cycle, s.salaryDay) ?? today);
}
/**
 * The one place the salary changes. From this month (or earlier): the normal salary becomes [amount] and the salary already
 * recorded this month is corrected, so it is not counted twice. From a later month: it changes then and nothing else moves.
 */
export function changeSalary(amount, fromYm) {
  const s = S(), cur = salaryYm();
  if (fromYm <= cur) {
    s.salary = amount;
    const kept = {};
    for (const [k, v] of Object.entries(s.salarySteps || {})) if (+k > cur) kept[k] = v;
    s.salarySteps = kept;
    const cycle = C.cycleFor(C.todayEpoch(), s.cycleStart);
    const t = data.txns.find((x) => x.source === 'SALARY' && cycle.contains(x.epochDay));
    if (t && Math.abs(t.amount - amount) > 0.004) t.amount = amount;
  } else {
    s.salarySteps = { ...(s.salarySteps || {}), [fromYm]: amount };
  }
  changed();
  ensureSalary();
}
/** Writes the salary record of [cycle] on [d] unless this month already has one. */
function postSalaryRecord(cycle, d, amount) {
  if (!(amount > 0)) return false;
  if (data.txns.some((t) => t.source === 'SALARY' && cycle.contains(t.epochDay))) return false;
  data.txns.push(txn({ type: 'INCOME', amount, walletId: defaultWallet(), categoryId: categoryNamed('Salary', 'INCOME'), note: 'Salary', epochDay: d, source: 'SALARY' }));
  changed();
  return true;
}
/**
 * The salary is never recorded by itself any more: the person presses "Salary arrived" (salaryArrived).
 * This only runs once: it saves the month that is running now as the first month that starts on a saved day, so nothing in it changes.
 * (A brand new install gets this month's salary written once, the way it always was.)
 */
export function ensureSalary(today = C.todayEpoch()) {
  skipCircleTurns();
  const s = S();
  if (!s.onboarded || (s.cycleStarts || '').trim()) return;
  const cycle = C.cycleFor(today, s.cycleStart);
  const d = salaryDateIn(cycle, s.salaryDay);
  if (d != null && s.salaryHeld !== cycle.start && today >= d) postSalaryRecord(cycle, d, salaryFor(d));
  s.cycleStarts = C.formatArrivals([cycle.start]);
  changed();
}
/** Start over: writes this month's salary now (it has arrived), in the month that is running. */
export function postSalaryNow(today = C.todayEpoch()) {
  ensureSalary(today);
  const s = S(), cycle = C.cycleFor(today, s.cycleStart);
  const d = salaryDateIn(cycle, s.salaryDay) ?? cycle.start;
  postSalaryRecord(cycle, d, salaryFor(d));
}
/** When the next salary is expected and how many days late it is (0 = not late). */
export function salaryWatch(today = C.todayEpoch()) {
  const s = S();
  return { expected: C.expectedArrival(s.cycleStart), late: C.salaryLateDays(today, s.cycleStart) };
}
/**
 * "Salary arrived": writes the salary on [day] and starts the new month that day. What was spent before [day] stays in the old month,
 * from [day] on it is the new one. Payments made early for next month on the day the salary was expected move to [day].
 * Returns false if [day] is not after the last month's start, is in the future, or the amount is empty.
 */
export function salaryArrived(day, amount, today = C.todayEpoch()) {
  ensureSalary(today);
  const s = S();
  const starts = C.arrivalDays();
  const last = starts[starts.length - 1];
  if (last == null) return false;
  const running = C.cycleFor(today, s.cycleStart);
  if (running.start === last && !data.txns.some((t) => t.source === 'SALARY' && running.contains(t.epochDay)) && amount > 0 && day >= running.start && day <= today) {
    // This month began without its salary (after "Start over"): the salary belongs to the month that is running.
    postSalaryRecord(running, day, amount); s.salaryHeld = 0; changed();
    return true;
  }
  if (day <= last || day > today || !(amount > 0)) return false;
  const expected = C.expectedArrival(s.cycleStart);
  s.cycleStarts = C.formatArrivals([...starts, day]);
  S();
  data.txns.push(txn({ type: 'INCOME', amount, walletId: defaultWallet(), categoryId: categoryNamed('Salary', 'INCOME'), note: 'Salary', epochDay: day, source: 'SALARY' }));
  if (expected != null && expected < day) {
    for (const t of data.txns) if (t.epochDay === expected && (t.source === 'BILL' || t.source === 'INSTALLMENT' || t.source === 'CIRCLE' || t.source === 'LOAN')) t.epochDay = day;
  }
  s.salaryHeld = 0;
  changed();
  return true;
}

// ---------- Totals ----------

/** Everything unpaid that falls due before [to], including anything overdue. */
export function upcoming(to) {
  const out = [];
  for (const b of data.bills) {
    const est = estimate(b) * rateOf(b.currency);
    for (const d of C.occurrences(b.nextDue, b.frequency, b.everyN, b.nextDue, to, b.anchorDay)) {
      out.push({ kind: 'BILL', id: b.id, title: b.name, sub: C.describeFreq(b.frequency, b.everyN), amount: est, due: d, spread: C.isSpread(b.frequency, b.everyN), remind: b.remindDays });
    }
  }
  for (const i of data.installments) {
    C.plan(i.amount, i.total, i.paid, i.firstDue).unpaidDueIn(-1e9, to).forEach((d, k) => {
      out.push({ kind: 'INSTALLMENT', id: i.id, title: i.name, sub: `${i.paid + k + 1} of ${i.total} · ${i.type}`, amount: i.amount, due: d, remind: i.remindDays });
    });
  }
  for (const c of data.circles) {
    C.circle(c).plan.unpaidDueIn(-1e9, to).forEach((d, k) => {
      out.push({ kind: 'CIRCLE', id: c.id, title: `${c.name} share`, sub: `Month ${C.circle(c).dueMonthNumber(d)} of ${c.months}`, amount: c.share, due: d, remind: c.remindDays });
    });
  }
  for (const l of data.loans) {
    if (l.closed) continue;
    const lent = l.direction === 'LENT';
    // Borrowed money that never came to the wallet counts in the budget only when the person chose so.
    if (!lent && !loanRecorded(l) && l.countInBudget === false) continue;
    const rows = loanRows(l.id), done = rows.filter(C.instIsPaid).length;
    rows.filter((r) => !C.instIsPaid(r) && r.dueDay < to).forEach((r, k) => {
      out.push({ kind: 'LOAN', id: l.id, title: lent ? `${l.person} pays you back` : `Pay back ${l.person}`, sub: rows.length > 1 ? `${done + k + 1} of ${rows.length}` : lent ? 'They owe you' : 'You owe', amount: C.instRemaining(r), due: r.dueDay, incoming: lent, remind: 1 });
    });
  }
  return out.sort((a, b) => a.due - b.due);
}

export function payUpcoming(u) {
  if (u.kind === 'BILL') { const b = byId(data.bills, u.id); if (b) payBill(b); }
  if (u.kind === 'INSTALLMENT') { const i = byId(data.installments, u.id); if (i) payInstallment(i); }
  if (u.kind === 'CIRCLE') { const c = byId(data.circles, u.id); if (c) payCircle(c); }
  if (u.kind === 'LOAN') { const l = byId(data.loans, u.id); if (l) payNextInstalment(l); }
}

export function setAside() {
  return data.bills.filter((b) => C.isSpread(b.frequency, b.everyN))
    .reduce((s, b) => s + C.monthlyShare(b.amount * rateOf(b.currency), b.frequency, b.everyN), 0) + (S().savingsPerMonth || 0) + (S().goals || []).reduce((a, g) => a + (g.monthly || 0), 0);
}

/** Money in all wallets just before `startEpoch`: what you started with, plus income, minus spending, of every earlier day.
 *  Available starts from this (it can be less than zero), so it matches Everything I own. */
export function cashBefore(startEpoch) {
  let total = data.wallets.reduce((a, w) => a + w.opening * rateOf(w.currency), 0);
  for (const t of data.txns) {
    if (t.epochDay >= startEpoch) continue;
    if (t.type === 'EXPENSE') total -= base(t);
    else if (t.type === 'INCOME') total += base(t);
  }
  return total;
}

export function home(today = C.todayEpoch()) {
  const s = S();
  const cycle = C.cycleFor(today, s.cycleStart);
  const txns = data.txns.filter((t) => cycle.contains(t.epochDay));
  const income = txns.filter((t) => t.type === 'INCOME').reduce((a, t) => a + base(t), 0);
  const spending = txns.filter((t) => t.type === 'EXPENSE' && !t.spread && t.epochDay <= today);
  const sum = (l) => l.reduce((a, t) => a + base(t), 0);
  const spentBefore = sum(spending.filter((t) => t.epochDay < today));
  const spentToday = sum(spending.filter((t) => t.epochDay === today));
  // An exceptional one-off still comes off the balance, but it is not part of the usual everyday pace.
  const everyday = sum(spending.filter((t) => !t.source && !t.exceptional));
  // Bills, installments, circle shares and loan payments cover the whole month: no day's own spending.
  const isFixed = (t) => t.source === 'BILL' || t.source === 'INSTALLMENT' || t.source === 'CIRCLE' || t.source === 'LOAN';
  const salaryPosted = txns.some((t) => t.source === 'SALARY');
  const sdate = salaryDateIn(cycle, s.salaryDay);
  const salaryExpected = sdate != null && !salaryPosted && salaryFor(sdate) > 0 ? salaryFor(sdate) : 0;
  const all = upcoming(cycle.nextStart + 35);
  const commitments = all.filter((u) => !u.incoming && !u.spread && u.due < cycle.nextStart).reduce((a, u) => a + u.amount, 0);
  const aside = setAside();
  const groceries = categoryNamed('Groceries', 'EXPENSE');
  const householdSpent = s.household > 0 && groceries ? sum(spending.filter((t) => !t.source && !t.exceptional && t.categoryId === groceries)) : 0;
  const b = C.computeBudget({ cycle, today, incomeReceived: income, salaryExpected, setAside: aside, spentBeforeToday: spentBefore, spentToday, commitments, everydaySpent: everyday, household: s.household || 0, householdSpent, carryIn: cashBefore(cycle.start) });
  const perDay = {};
  for (const t of spending.filter((t) => !isFixed(t))) perDay[t.epochDay] = (perDay[t.epochDay] || 0) + base(t);
  const days = [];
  for (let d = cycle.start; d <= today && d < cycle.nextStart; d++) days.push([d, perDay[d] || 0]);
  // 1.34: reserved money, free money, the "money runs out" guess and the gentle alerts.
  const reserves = reserveViews(cycle, today);
  const counted = reserves.filter((v) => X.reserveCounts(v.reserve, cycle.nextStart));
  // Household shopping kept apart each month is a reserve too: what is left of it comes off the free money.
  const householdLeft = s.household > 0 ? Math.max(s.household - householdSpent, 0) : 0;
  const reserved = counted.reduce((a, v) => a + v.remaining, 0) + householdLeft;
  const usualPerDay = [];
  for (let d = cycle.start; d <= today && d < cycle.nextStart; d++) usualPerDay.push(sum(spending.filter((t) => t.epochDay === d && !t.source && !t.exceptional)));
  const usualDay = X.paceRate(usualPerDay);
  const dayIndex = cycle.dayIndex(today);
  const once = counted.filter((v) => !v.reserve.gradual).reduce((a, v) => a + v.remaining, 0);
  const runOutDays = X.paceRunOutIn(b.left - once, usualDay, b.daysLeft, dayIndex);
  let pace = null, leak = null;
  if (s.gentleAlerts !== false) {
    const pa = X.paceAlert(dayIndex, cycle.length, b.flexSpent, b.flexTotal);
    const [ps, paceShow] = X.alertGate(s.paceAlert, cycle.start, today, pa != null);
    if (ps !== s.paceAlert) { s.paceAlert = ps; persist(); }
    if (paceShow) pace = pa;
    const lk = leakNow(spending, b.budget);
    const [ls, leakShow] = X.alertGate(s.leakAlert, cycle.start, today, lk != null);
    if (ls !== s.leakAlert) { s.leakAlert = ls; persist(); }
    if (leakShow) leak = lk;
  }
  return {
    cycle, today, budget: b, days, dayReference: usualDay,
    upcoming: all.filter((u) => u.due < today + 35), setAside: aside, income, salaryExpected,
    streak: streakNow(today, b, cycle),
    reserved, free: X.freeMoney(b.left, reserved), reserves, householdLeft, usualDay, runOutDays, predictionReady: dayIndex >= X.PACE_MIN_DAYS && usualDay > 0, pace, leak,
  };
}

// ---------- 1.34: reserved money, spending layers, weekdays, buying power, decisions ----------

const catIds = (id) => { const c = byId(data.categories, id); return id == null ? [] : c && c.parentId ? [id, c.parentId] : [id]; };

/** Every reserve with what was really spent from it (spending in its category, not counting bills and instalments). */
function reserveViews(cycle, today) {
  const list = S().reserves || [];
  if (!list.length) return [];
  const rows = data.txns.filter((t) => t.type === 'EXPENSE' && !t.spread && !t.source && t.epochDay <= today)
    .map((t) => ({ epochDay: t.epochDay, categories: catIds(t.categoryId), amount: base(t) }));
  return list.map((r) => {
    const matched = X.reserveMatched(r, rows, cycle.start, today);
    return { reserve: r, matched, remaining: X.reserveRemaining(r, matched), categoryName: r.categoryId != null ? byId(data.categories, r.categoryId)?.name || null : null };
  });
}
export function saveReserve(r) {
  const list = S().reserves || [];
  if (!r.id) S().reserves = [...list, { ...r, id: (list.reduce((a, x) => Math.max(a, x.id), 0)) + 1, createdDay: C.todayEpoch(), done: false }];
  else S().reserves = list.map((x) => (x.id === r.id ? { ...x, ...r } : x));
  changed();
}
export function deleteReserve(id) { S().reserves = (S().reserves || []).filter((x) => x.id !== id); changed(); }
export const reserveCategories = () => data.categories.filter((c) => !c.archived && c.kind === 'EXPENSE' && !c.parentId);
// ---------- 1.35: spending path, matching a wallet, suggestions ----------

/** Everyday spending: no bills, instalments, loans, piggy, spread bills or exceptional ones. */
const isEveryday = (t) => t.type === 'EXPENSE' && !t.spread && !t.source && !t.exceptional;

/** Everyday spending so far against the same point of earlier full months (a range). Same shape as the Android TrajectoryView. */
export function trajectory(today = C.todayEpoch()) {
  const st = S();
  const cycle = C.cycleFor(today, st.cycleStart);
  const first = data.txns.length ? Math.min(...data.txns.map((t) => t.epochDay)) : null;
  const every = data.txns.filter(isEveryday);
  const perDay = (c) => {
    const m = {};
    for (const t of every) if (t.epochDay >= c.start && t.epochDay < c.nextStart) m[t.epochDay] = (m[t.epochDay] || 0) + base(t);
    return m;
  };
  const past = [];
  let c = cycle;
  for (let i = 0; i < 12; i++) {
    c = C.previousCycle(c, st.cycleStart);
    const pc = { startDay: c.start, length: c.length, perDay: perDay(c) };
    if (X.trajIsFull(pc, first, today)) past.unshift(pc);
  }
  const result = X.trajCompute(cycle.start, cycle.length, today, perDay(cycle), past);
  const exceptional = data.txns.filter((t) => t.type === 'EXPENSE' && !t.spread && !t.source && t.exceptional && t.epochDay >= cycle.start && t.epochDay <= today);
  const prev = past.length ? past[past.length - 1] : null;
  let lastSamePoint = null;
  if (prev) { const cum = X.trajCumulative(prev.startDay, prev.length, prev.perDay); lastSamePoint = cum[result.dayIndex - 1] ?? cum[cum.length - 1] ?? null; }
  return {
    result, cycleStart: cycle.start, cycleLength: cycle.length, exceptional: exceptional.reduce((a, t) => a + base(t), 0),
    pins: exceptional.map((t) => t.epochDay - cycle.start + 1), lastSamePoint, left: home(today).budget.left,
  };
}

/** Wallets shown when matching: the ones not archived. */
export const reconcileWallets = () => data.wallets.filter((w) => !w.archived);
export function walletBalance(walletId, today = C.todayEpoch()) {
  const w = byId(data.wallets, walletId);
  let total = w ? w.opening * rateOf(w.currency) : 0;
  for (const t of data.txns) {
    if (t.epochDay > today) continue;
    if (t.type === 'EXPENSE') { if (t.walletId === walletId) total -= base(t); }
    else if (t.type === 'INCOME') { if (t.walletId === walletId) total += base(t); }
    else { if (t.walletId === walletId) total -= base(t); if (t.toWalletId === walletId) total += base(t); }
  }
  return total;
}
/** Records on this wallet from its last match (or the last 30 days) until today. */
export function reconcileRecords(walletId, today = C.todayEpoch()) {
  const last = X.reconLastDay(S().reconciles || [], walletId);
  return X.reconSince(data.txns.filter((t) => t.walletId === walletId || t.toWalletId === walletId), last, today, (t) => t.epochDay);
}
function logReconcile(e) { S().reconciles = X.reconAdd(S().reconciles || [], e); }
/** The balance already matches (or a missing record was added): only write it down. */
export function reconcileMatched(walletId, kind = 'MATCH', today = C.todayEpoch()) {
  logReconcile({ day: today, walletId, kind, amount: 0, note: '' });
  changed();
}
/** An explicit fix: the wallet's balance becomes `actual` (main currency). Not spending, not income: only the opening balance moves, and the fix is written down. */
export function reconcileAdjust(walletId, actual, note = '', today = C.todayEpoch()) {
  const w = byId(data.wallets, walletId);
  if (!w) return;
  const delta = actual - walletBalance(walletId, today);
  if (X.reconMatched(delta)) { reconcileMatched(walletId, 'MATCH', today); return; }
  w.opening += delta / rateOf(w.currency);
  logReconcile({ day: today, walletId, kind: 'ADJUST', amount: delta, note: String(note || '').trim() });
  changed();
}
/** Repeating spending, as suggestions only. */
export function repeatSuggestions(today = C.todayEpoch()) {
  const st = S();
  const obs = data.txns.filter((t) => isEveryday(t) && t.note && t.note.trim()).map((t) => ({ epochDay: t.epochDay, amount: base(t), note: t.note, categoryId: t.categoryId ?? null }));
  const bills = data.bills.map((b) => ({ name: b.name, categoryId: b.categoryId ?? null, amount: b.amount * rateOf(b.currency) }));
  const reserves = (st.reserves || []).filter((r) => !r.done).map((r) => ({ name: r.name, categoryId: r.categoryId ?? null, amount: r.amount }));
  return X.repeatDetect(obs, bills, reserves, st.repeatDismissed || [], today);
}
export function dismissRepeat(sg) { S().repeatDismissed = [...(S().repeatDismissed || []), X.repeatDismissKey(sg)].slice(-200); changed(); }
/** The newest recent expense that looks exceptional and was not decided yet: { txn, times, usualDay } or null. */
export function exceptionalSuggestion(today = C.todayEpoch()) {
  const st = S(), done = new Set(st.exceptionalDismissed || []);
  const every = data.txns.filter(isEveryday);
  const candidates = every.filter((t) => t.epochDay >= today - 3 && t.epochDay <= today && !done.has(t.id)).sort((a, b) => (b.id > a.id ? 1 : b.id < a.id ? -1 : 0));
  for (const t of candidates) {
    const perDay = {};
    for (const o of every) if (o.id !== t.id && o.epochDay < t.epochDay) perDay[o.epochDay] = (perDay[o.epochDay] || 0) + base(o);
    const v = X.unusualCheck(base(t), t.epochDay, perDay);
    if (v) return { txn: t, times: v.times, usualDay: v.usualDay };
  }
  return null;
}
export function markExceptional(t, yes) {
  if (yes) saveTxn({ ...t, exceptional: true });
  else { S().exceptionalDismissed = [...(S().exceptionalDismissed || []), t.id].slice(-300); changed(); }
}

export function closeAlert(kind, today = C.todayEpoch()) {
  const cs = C.cycleFor(today, S().cycleStart).start;
  if (kind === 'pace') S().paceAlert = X.alertClose(S().paceAlert, cs, today); else S().leakAlert = X.alertClose(S().leakAlert, cs, today);
  changed();
}
/** The layer of a category: your own choice for it or its parent, else the default by name. */
function tierOf(id) {
  const c = byId(data.categories, id);
  if (!c) return 'OPTIONAL';
  const parent = c.parentId ? byId(data.categories, c.parentId) : null;
  const t = S().tiers || {};
  return t[c.id] || (parent && t[parent.id]) || X.tierDefault(c.name, parent ? parent.name : null);
}
export function setTier(categoryId, tier) { S().tiers = { ...(S().tiers || {}), [categoryId]: tier }; changed(); }
/** Big monthly items to compare small spending with: bills (monthly share), instalments and circle shares still running. */
function monthlyCommitments() {
  const out = [];
  for (const b of data.bills.filter((x) => x.active !== false)) out.push([b.name, C.monthlyShare(b.amount * rateOf(b.currency), b.frequency, b.everyN)]);
  for (const i of data.installments) if (i.paid < i.total) out.push([i.name, i.amount]);
  for (const c of data.circles) if (c.paid < c.months) out.push([c.name, c.share]);
  return out.filter((x) => x[1] > 0);
}
function leakNow(spending, budget) {
  const small = X.smallLimit(budget), groups = {};
  for (const t of spending) {
    if (t.source || base(t) > small || tierOf(t.categoryId) !== 'OPTIONAL') continue;
    const name = byId(data.categories, t.categoryId)?.name || 'Other';
    const g = groups[name] || (groups[name] = { name, count: 0, total: 0 });
    g.count++; g.total += base(t);
  }
  return X.leakDetect(Object.values(groups), monthlyCommitments());
}
/** This month's spending split into fixed, essential and optional. Piggy bank moves and salary are not spending. */
export function layers(today = C.todayEpoch()) {
  const cycle = C.cycleFor(today, S().cycleStart);
  const spend = data.txns.filter((t) => t.type === 'EXPENSE' && !t.spread && t.source !== 'PIGGY' && t.source !== 'SALARY' && cycle.contains(t.epochDay));
  const items = [];
  for (const [src, name] of [['BILL', 'Bills'], ['INSTALLMENT', 'Installments'], ['CIRCLE', "Gam'eya"], ['LOAN', 'Loan payments']]) {
    const sum = spend.filter((t) => t.source === src).reduce((a, t) => a + base(t), 0);
    if (sum > 0) items.push({ catId: null, name, amount: sum, tier: 'FIXED' });
  }
  const by = new Map();
  for (const t of spend.filter((x) => !x.source)) by.set(t.categoryId ?? null, (by.get(t.categoryId ?? null) || 0) + base(t));
  for (const [id, amount] of by) items.push({ catId: id, name: id == null ? 'Other' : byId(data.categories, id)?.name || 'Other', amount, tier: tierOf(id) });
  items.sort((a, b) => b.amount - a.amount);
  const tiers = ['FIXED', 'ESSENTIAL', 'OPTIONAL'].map((tier) => ({ tier, total: items.filter((i) => i.tier === tier).reduce((a, i) => a + i.amount, 0) }));
  return { total: items.reduce((a, i) => a + i.amount, 0), tiers, items };
}
/** Which days of the week the everyday spending happens on (null until there is enough data). */
export function weekdays(today = C.todayEpoch()) {
  const perDay = {};
  for (const t of data.txns) if (t.type === 'EXPENSE' && !t.spread && !t.source && !t.exceptional) perDay[t.epochDay] = (perDay[t.epochDay] || 0) + base(t);
  return X.weekdayDistribution(perDay, today);
}
/** Everyday spending so far this month against the same days last month, in money, dollars and gold (prices saved once a day on this device). */
export function power(today = C.todayEpoch()) {
  const s = S(), cycle = C.cycleFor(today, s.cycleStart), prev = C.previousCycle(cycle, s.cycleStart);
  const days = Math.max(cycle.dayIndex(today), 1);
  const everyday = (from, to) => data.txns.filter((t) => t.type === 'EXPENSE' && !t.spread && !t.source && t.epochDay >= from && t.epochDay < to).reduce((a, t) => a + base(t), 0);
  const now = everyday(cycle.start, today + 1), before = everyday(prev.start, prev.start + days);
  const usd = (s.autoRates ? s.onlineRates.USD : 0) || s.rates.USD || 0;
  const nowSnap = [today, usd, (s.gold && s.gold['21']) || 0];
  const beforeSnap = X.priceIn(s.priceLog, prev.start, prev.nextStart - 1);
  return { change: X.powerChange(now, before, nowSnap, beforeSnap), spentNow: now, spentBefore: before, days };
}
/** What the plan leaves in each of the next months: [[ym, remaining]]. */
export function planAhead(today = C.todayEpoch()) {
  const nowYm = P.ymOf(today);
  return monthPlan(0, 36, today).filter((m) => m.ym > nowYm).map((m) => [m.ym, P.remainingOf(m)]);
}

/** Flexible spending per day: everyday expenses, without the household shopping that has its own reserve. */
function flexPerDay(from, to) {
  const groceries = S().household > 0 ? categoryNamed('Groceries', 'EXPENSE') : null;
  const m = {};
  for (const t of data.txns) {
    if (t.type !== 'EXPENSE' || t.spread || t.source || t.exceptional || t.epochDay < from || t.epochDay > to) continue;
    if (groceries && t.categoryId === groceries) continue;
    m[t.epochDay] = (m[t.epochDay] || 0) + base(t);
  }
  return m;
}
/** The saving challenge: days in a row where the last 7 days stayed under the weekly share of the flexible money. */
function streakNow(today, b, cycle) {
  if (!(b.flexTotal > 0)) return null;
  const spendDays = data.txns.filter((t) => t.type === 'EXPENSE' && !t.source).map((t) => t.epochDay);
  if (!spendDays.length) return null;
  const first = Math.min(...spendDays);
  if (today - first < 2) return null;
  const perDay = flexPerDay(today - 130, today);
  return C.streak(perDay, today, b.flexTotal / cycle.length * 7, first);
}

/** Everything the planning tools need: the home numbers, spending per top-level category now and usually, and bills that could wait. */
export function planData(today = C.todayEpoch()) {
  const h = home(today), s = S();
  const topName = (id) => { const c = byId(data.categories, id); if (!c) return 'Other'; const p = c.parentId ? byId(data.categories, c.parentId) : c; return (p || c).name; };
  const totals = (from, toExcl, upTo = null) => {
    const m = {};
    for (const t of data.txns) {
      if (t.type !== 'EXPENSE' || t.spread || t.source === 'PIGGY' || t.source === 'LOAN' || t.epochDay < from || t.epochDay >= toExcl || (upTo != null && t.epochDay > upTo)) continue;
      const n = topName(t.categoryId); m[n] = (m[n] || 0) + base(t);
    }
    return m;
  };
  const now = totals(h.cycle.start, h.cycle.nextStart, today);
  const past = [];
  let c = h.cycle;
  for (let i = 0; i < 3; i++) { c = C.previousCycle(c, s.cycleStart); past.push(totals(c.start, c.nextStart)); }
  const withData = past.filter((m) => Object.keys(m).length);
  const names = [...new Set([...Object.keys(now), ...withData.flatMap((m) => Object.keys(m))])];
  const dayIndex = h.cycle.dayIndex(today);
  const categories = names.map((name) => {
    const usual = withData.length ? withData.reduce((a, m) => a + (m[name] || 0), 0) / withData.length : 0;
    const spentSoFar = now[name] || 0;
    return { name, spentSoFar, usual, monthly: usual > 0 ? usual : (dayIndex > 0 ? spentSoFar / dayIndex * h.cycle.length : spentSoFar) };
  }).sort((a, b) => Math.max(b.usual, b.spentSoFar) - Math.max(a.usual, a.spentSoFar));
  const everyday = data.txns.filter((t) => t.type === 'EXPENSE' && !t.spread && !t.source && !t.exceptional && t.epochDay >= h.cycle.start && t.epochDay <= today).reduce((a, t) => a + base(t), 0);
  const postponable = h.upcoming.filter((u) => u.kind === 'BILL' && !u.incoming && !u.spread && u.due > today && u.due < h.cycle.nextStart).map((u) => ({ name: u.title, amount: u.amount, due: u.due }));
  const emergency = C.emergency(today, h.cycle, h.budget, everyday, dayIndex, postponable, categories.map((x) => ({ name: x.name, spent: x.spentSoFar })));
  const rises = C.priceRises(categories, dayIndex, h.cycle.length);
  return { home: h, categories, everydaySpent: everyday, dayIndex, postponable, emergency, rises };
}

/** Current balance of every wallet, in the base currency. */
export function balances() {
  const m = {};
  for (const w of data.wallets) m[w.id] = w.opening * rateOf(w.currency);
  const today = C.todayEpoch();
  for (const t of data.txns) {
    if (t.epochDay > today) continue; // not happened yet
    if (t.type === 'EXPENSE') m[t.walletId] = (m[t.walletId] || 0) - base(t);
    else if (t.type === 'INCOME') m[t.walletId] = (m[t.walletId] || 0) + base(t);
    else { m[t.walletId] = (m[t.walletId] || 0) - base(t); if (t.toWalletId) m[t.toWalletId] = (m[t.toWalletId] || 0) + base(t); }
  }
  return m;
}

/** "How much do I have now?": shifts the opening balance so the one total matches what the person says. */
export function setBalance(target) {
  const wid = defaultWallet();
  const cur = Object.values(balances()).reduce((a, v) => a + v, 0);
  const w = byId(data.wallets, wid);
  const delta = target - cur;
  if (Math.abs(delta) >= 0.005) {
    w.opening += delta / rateOf(w.currency);
    logReconcile({ day: C.todayEpoch(), walletId: wid, kind: 'ADJUST', amount: delta, note: 'Balance correction from Everything I own' });
  }
  changed();
}

/** A traceable breakdown of the two balances shown on the home screen. */
export function explainBalances(today = C.todayEpoch()) {
  const h = home(today), w = wealth(), cycle = h.cycle, txns = data.txns;
  const item = (t) => ({ id: t.id, title: t.note || categoryLabel(t.categoryId) || (t.type === 'INCOME' ? 'Income' : 'Expense'), day: t.epochDay, amount: base(t), direction: t.type === 'INCOME' ? 1 : -1 });
  const cycleTxns = txns.filter((t) => cycle.contains(t.epochDay));
  const prior = txns.filter((t) => t.epochDay < cycle.start && t.type !== 'TRANSFER');
  const incomes = txns.filter((t) => t.type === 'INCOME' && t.epochDay <= today);
  const expenses = txns.filter((t) => t.type === 'EXPENSE' && t.epochDay <= today);
  const adjustments = (S().reconciles || []).filter((e) => e.kind === 'ADJUST');
  const correctionTotal = adjustments.reduce((a, e) => a + e.amount, 0);
  const opening = data.wallets.reduce((a, x) => a + x.opening * rateOf(x.currency), 0) - correctionTotal;
  const commits = upcoming(cycle.nextStart + 35).filter((u) => !u.incoming && !u.spread && u.due < cycle.nextStart);
  const asideItems = data.bills.filter((b) => C.isSpread(b.frequency, b.everyN)).map((b) => ({ title: b.name, amount: C.monthlyShare(b.amount * rateOf(b.currency), b.frequency, b.everyN), direction: -1, destination: 'commit' }));
  if (S().savingsPerMonth > 0) asideItems.push({ title: 'Savings', amount: S().savingsPerMonth, direction: -1, destination: 'income' });
  for (const g of S().goals || []) if (g.monthly > 0) asideItems.push({ title: g.name, amount: g.monthly, direction: -1, destination: 'goals' });
  const available = [
    { title: 'Income received this month', amount: cycleTxns.filter((t) => t.type === 'INCOME').reduce((a, t) => a + base(t), 0), items: cycleTxns.filter((t) => t.type === 'INCOME').sort((a, b) => b.epochDay - a.epochDay).map(item) },
    { title: 'Money from before this month', note: cashBefore(cycle.start) < -0.005 ? 'Below zero: more was spent before this month than the starting balance and income you recorded. Open the line, then add the missing starting balance or income' : 'What you had when this month started: starting balance plus earlier income, minus earlier spending', amount: cashBefore(cycle.start) - correctionTotal, items: [...prior.sort((a, b) => b.epochDay - a.epochDay).map(item), { title: 'Starting balance (older corrections are inside it)', amount: opening, direction: 1 }] },
    { title: 'Balance corrections', amount: correctionTotal, items: adjustments.map((e) => ({ title: e.note || 'Balance correction', day: e.day, amount: Math.abs(e.amount), direction: e.amount >= 0 ? 1 : -1 })) },
    { title: 'Salary still expected', amount: h.salaryExpected, items: [] },
    { title: 'Set aside every month', amount: -h.setAside, items: asideItems },
    { title: 'Spent so far this month', amount: -h.budget.spent, items: cycleTxns.filter((t) => t.type === 'EXPENSE' && !t.spread && t.epochDay <= today).sort((a, b) => b.epochDay - a.epochDay).map(item) },
    { title: 'Bills and installments not paid yet', amount: -h.budget.committed, items: commits.map((u) => ({ title: u.title, day: u.due, amount: u.amount, direction: -1, destination: 'commit' })) },
  ].filter((x) => Math.abs(x.amount) >= 0.005 || x.items.length);
  const mine = [
    { title: 'Balance you started with', amount: opening, items: [] },
    { title: 'Balance corrections', amount: correctionTotal, items: adjustments.map((e) => ({ title: e.note || 'Balance correction', day: e.day, amount: Math.abs(e.amount), direction: e.amount >= 0 ? 1 : -1 })) },
    { title: 'All income until today', amount: incomes.reduce((a, t) => a + base(t), 0), items: incomes.sort((a, b) => b.epochDay - a.epochDay).map(item) },
    { title: 'All spending until today', amount: -expenses.reduce((a, t) => a + base(t), 0), items: expenses.sort((a, b) => b.epochDay - a.epochDay).map(item) },
    { title: 'Money in my account', amount: w.cash, bold: true, items: [] },
    { title: 'In my piggy bank', amount: w.piggyHeld, items: [] },
    { title: "Gold at today's price", amount: w.gold, items: [] },
  ].filter((x) => Math.abs(x.amount) >= 0.005 || x.bold);
  return { available: h.budget.left, mine: w.total, availableLines: available, mineLines: mine };
}

/** Items to remind about today: due within each item's reminder window, or late. */
export function dueSoon(today = C.todayEpoch()) {
  return upcoming(today + 31).filter((u) => u.due - today <= (u.remind ?? 1));
}

/** What you own: the account balance, the piggy bank, and gold at today's price, also in dollars and gold. */
export function wealth() {
  const s = S();
  const today = C.todayEpoch();
  const bal = balances();
  const cash = Object.values(bal).reduce((a, v) => a + v, 0);
  const gs = C.goldSummary(s.goldBuys || [], s.gold || {});
  const gold = gs ? gs.value : 0;
  // Piggy money is already out of the account balance, so it is added back once. Gold has its own line.
  const inPiggy = (t) => t.epochDay <= today && t.sourceId !== GOLD_BUCKET;
  const piggyHeld = data.txns.reduce((a, t) => a + (!inPiggy(t) ? 0 : t.source === 'PIGGY' ? base(t) : t.source === 'PIGGYOUT' ? -base(t) : 0), 0);
  const total = cash + piggyHeld + gold;
  const usd = s.rates.USD || s.onlineRates.USD;
  const cycle = C.cycleFor(today, s.cycleStart);
  const sd = salaryDateIn(cycle, s.salaryDay);
  const salaryComing = sd != null && !data.txns.some((t) => t.source === 'SALARY' && cycle.contains(t.epochDay)) && salaryFor(sd) > 0 ? salaryFor(sd) : 0;
  return { cash, piggyHeld, gold, total, salaryComing, dollars: usd > 0 ? total / usd : null, goldGrams: s.gold && s.gold['21'] > 0 ? total / s.gold['21'] : null, history: wealthHistory(today) };
}
/** The chart is worked out from the account (not from saved snapshots), so a balance you fix by hand moves the whole line and nothing jumps. */
function wealthHistory(today) {
  const s = S();
  const opening = data.wallets.reduce((a, w) => a + w.opening * rateOf(w.currency), 0);
  const moves = [];
  for (const t of data.txns) {
    if ((t.source === 'PIGGY' || t.source === 'PIGGYOUT') && t.sourceId !== GOLD_BUCKET) continue; // into the piggy bank: you still own it
    if (t.type === 'EXPENSE') moves.push([t.epochDay, -base(t)]);
    else if (t.type === 'INCOME') moves.push([t.epochDay, base(t)]);
  }
  for (const b of s.goldBuys || []) if (s.gold && s.gold[b.karat]) moves.push([b.day || 0, b.grams * s.gold[b.karat]]);
  return C.wealthDerive(opening, moves, today);
}

// ---------- Category limits and spending level ----------

/** Top-level expense categories whose spending this cycle is above their monthly limit: [{ name, spent, limit }]. */
export function categoriesOverLimit(today = C.todayEpoch()) {
  const cycle = C.cycleFor(today, S().cycleStart);
  const cats = data.categories.filter((c) => c.kind === 'EXPENSE');
  const byTop = {};
  for (const t of data.txns) {
    if (t.type !== 'EXPENSE' || t.spread || t.source === 'PIGGY' || t.source === 'LOAN' || !cycle.contains(t.epochDay)) continue;
    const c = byId(cats, t.categoryId);
    if (!c) continue;
    const top = c.parentId || c.id;
    byTop[top] = (byTop[top] || 0) + base(t);
  }
  return cats.filter((c) => !c.parentId && c.monthlyLimit > 0 && !c.archived && C.limitOver(byTop[c.id] || 0, c.monthlyLimit))
    .map((c) => ({ id: c.id, name: c.name, spent: byTop[c.id], limit: c.monthlyLimit }));
}

/** Every top-level expense category with a monthly limit and what it spent this cycle: [{id, name, spent, limit}]. */
export function limitedCategorySpend(today = C.todayEpoch()) {
  const cycle = C.cycleFor(today, S().cycleStart);
  const cats = data.categories.filter((c) => c.kind === 'EXPENSE');
  const byTop = {};
  for (const t of data.txns) {
    if (t.type !== 'EXPENSE' || t.spread || t.source === 'PIGGY' || t.source === 'LOAN' || !cycle.contains(t.epochDay)) continue;
    const c = byId(cats, t.categoryId);
    if (!c) continue;
    const top = c.parentId || c.id;
    byTop[top] = (byTop[top] || 0) + base(t);
  }
  return cats.filter((c) => !c.parentId && c.monthlyLimit > 0 && !c.archived)
    .map((c) => ({ id: c.id, name: c.name, spent: byTop[c.id] || 0, limit: c.monthlyLimit }));
}

/** What you spend in a normal month: average of the last 3 finished cycles that had spending, else this cycle so far. */
export function monthlySpend(today = C.todayEpoch()) {
  const s = S();
  const total = (c) => data.txns.filter((t) => t.type === 'EXPENSE' && !t.spread && t.source !== 'PIGGY' && t.source !== 'LOAN' && c.contains(t.epochDay)).reduce((a, t) => a + base(t), 0);
  let c = C.cycleFor(today, s.cycleStart);
  const cur = total(c), past = [];
  for (let i = 0; i < 3; i++) { c = C.previousCycle(c, s.cycleStart); const v = total(c); if (v > 0) past.push(v); }
  return past.length ? past.reduce((a, v) => a + v, 0) / past.length : cur;
}

// ---------- Piggy bank and goals ----------

/** Puts [amount] into the piggy bank (negative takes it out), dated today. */
export function piggyAdd(amount) {
  if (!amount) return;
  data.settings.piggy = C.piggyAdd(S().piggy || [], C.todayEpoch(), amount);
  changed();
}
/** Moves [amount] into (or out of) the piggy bank and the goal it belongs to. goalId: -1 = general piggy, 0 = main goal, n = extra goal. */
function piggyApply(goalId, amount) {
  if (!amount || goalId === GOLD_BUCKET) return;
  if (goalId === 0) data.settings.goalSaved = Math.max((S().goalSaved || 0) + amount, 0);
  else if (goalId > 0) data.settings.goals = (S().goals || []).map((g) => (g.id === goalId ? { ...g, saved: Math.max(g.saved + amount, 0) } : g));
  data.settings.piggy = C.piggyAdd(S().piggy || [], C.todayEpoch(), amount);
}
/** Piggy bank category (created on first use, so old data works too). */
function piggyCategory(kind) {
  const name = kind === 'INCOME' ? 'From piggy bank' : 'Piggy bank';
  ensureSeeded();
  let id = categoryNamed(name, kind);
  if (id == null) {
    id = nextId();
    data.categories.push({ id, name, parentId: null, kind, monthlyLimit: 0, sort: 99, archived: false });
  }
  return id;
}
/** "Piggy" as a kind of spending: recorded with the expenses, counts against what is left, and goes into the piggy bank by itself. */
/**
 * End of the month: moves the chosen part of what is left to the piggy bank, once per month. The rest carries on by itself
 * (Available starts from the real balance), so nothing else is recorded. Returns the amount moved.
 */
export function monthEndApply(key, left, mode, value = 0, remember = false) {
  const s = S();
  if (s.monthEndDismissed === key) return 0;
  const amount = C.monthEndAmount(mode, value, left);
  if (amount > 0) savePiggyTxn({ amount, note: 'Piggy bank (end of month)' });
  s.monthEndDismissed = key;
  if (remember) { s.monthEndMode = mode; if (mode === 'FIXED' || mode === 'PCT') s.monthEndValue = Number(value) || 0; }
  changed();
  return amount;
}
export function savePiggyTxn({ amount, goalId = -1, epochDay = C.todayEpoch(), note = '', tags = [] }) {
  if (!(amount > 0)) return false;
  data.txns.push(txn({ type: 'EXPENSE', amount, walletId: defaultWallet(), categoryId: piggyCategory('EXPENSE'), note: note || 'Piggy bank', epochDay, source: 'PIGGY', sourceId: goalId, tags: normTags(tags) }));
  piggyApply(goalId, amount);
  changed();
  return true;
}
/** Takes money back out of the piggy bank and records it as income "From piggy bank". */
export function takeFromPiggy({ amount, goalId = -1, epochDay = C.todayEpoch() }) {
  if (!(amount > 0)) return false;
  data.txns.push(txn({ type: 'INCOME', amount, walletId: defaultWallet(), categoryId: piggyCategory('INCOME'), note: 'From piggy bank', epochDay, source: 'PIGGYOUT', sourceId: goalId }));
  piggyApply(goalId, -amount);
  changed();
  return true;
}
/** Gold bought or sold is a PIGGY / PIGGYOUT record with this sourceId: saved like the piggy bank, but it never touches the piggy bank's own total. */
export const GOLD_BUCKET = -2;
function goldCategory(kind) {
  const name = kind === 'INCOME' ? 'Gold sold' : 'Gold';
  ensureSeeded();
  let id = categoryNamed(name, kind);
  if (id == null) {
    id = nextId();
    data.categories.push({ id, name, parentId: null, kind, monthlyLimit: 0, sort: 99, archived: false });
  }
  return id;
}
/** Bought gold: written down, and (unless it was a gift or old gold) the money leaves the account. Saved, not spent. */
export function buyGold({ karat, grams, price, fromBalance = true, epochDay = C.todayEpoch() }) {
  if (!(grams > 0) || !(price > 0)) return false;
  data.settings.goldBuys = [...(S().goldBuys || []), { karat, grams, price, day: epochDay }];
  if (fromBalance) data.txns.push(txn({ type: 'EXPENSE', amount: grams * price, walletId: defaultWallet(), categoryId: goldCategory('EXPENSE'), note: `Gold bought: ${C.fmt(grams)} g karat ${karat}`, epochDay, source: 'PIGGY', sourceId: GOLD_BUCKET }));
  changed();
  return true;
}
/** Sold gold: the grams leave the list (oldest first) and the money comes into the account. False when you hold less. */
export function sellGold({ karat, grams, price, epochDay = C.todayEpoch() }) {
  if (!(grams > 0) || !(price > 0)) return false;
  const r = C.goldSell(S().goldBuys || [], karat, grams);
  if (!r) return false;
  data.settings.goldBuys = r.buys;
  data.txns.push(txn({ type: 'INCOME', amount: grams * price, walletId: defaultWallet(), categoryId: goldCategory('INCOME'), note: `Gold sold: ${C.fmt(grams)} g karat ${karat}`, epochDay, source: 'PIGGYOUT', sourceId: GOLD_BUCKET }));
  changed();
  return true;
}
/** After the salary arrives: the amount the user planned to move to the piggy bank this cycle (0 = nothing to ask). Never moves by itself. */
export function piggyAutoDue(today = C.todayEpoch()) {
  const s = S();
  if (!(s.piggyAuto > 0 || s.piggyAutoPct > 0)) return 0;
  const cycle = C.cycleFor(today, s.cycleStart);
  if (s.piggyAutoDone === cycle.start) return 0;
  const sal = data.txns.find((t) => t.source === 'SALARY' && cycle.contains(t.epochDay));
  if (!sal) return 0;
  const amt = s.piggyAuto > 0 ? s.piggyAuto : Math.round(base(sal) * s.piggyAutoPct / 100);
  return amt > 0 ? amt : 0;
}
export function piggyAutoAnswer(yes, today = C.todayEpoch()) {
  const amt = piggyAutoDue(today);
  if (amt <= 0) return;
  if (yes) savePiggyTxn({ amount: amt, note: 'Piggy bank (monthly)' });
  data.settings.piggyAutoDone = C.cycleFor(today, S().cycleStart).start;
  changed();
}
/** Adds to the main savings goal; the money also goes into the piggy bank. */
export function addToMainGoal(amount) {
  if (!(amount > 0)) return;
  data.settings.goalSaved = (S().goalSaved || 0) + amount;
  piggyAdd(amount);
}
/** Adds to one of the extra goals; the money also goes into the piggy bank. */
export function addToGoal(id, amount) {
  if (!(amount > 0)) return;
  data.settings.goals = (S().goals || []).map((g) => (g.id === id ? { ...g, saved: g.saved + amount } : g));
  piggyAdd(amount);
}
export function saveGoal(goal) {
  const list = S().goals || [];
  const id = goal.id > 0 ? goal.id : Math.max(0, ...list.map((g) => g.id)) + 1;
  const next = { ...goal, id };
  data.settings.goals = list.some((g) => g.id === id) ? list.map((g) => (g.id === id ? next : g)) : [...list, next];
  changed();
}
export function deleteGoal(id) { data.settings.goals = (S().goals || []).filter((g) => g.id !== id); changed(); }

// ---------- Month plan ----------

/** Past months from what really happened, this month as what happened plus what is still due, then expected months. */
export function monthPlan(past = 3, future = 12, today = C.todayEpoch()) {
  const s = S(), nowYm = P.ymOf(today);
  const input = {
    salaryBase: s.salary, salarySteps: s.salarySteps || {}, livingBase: s.livingBase || 0, livingOverrides: s.livingOverrides || {},
    bills: data.bills.filter((b) => b.active !== false).map((b) => ({ name: b.name, amount: b.amount * rateOf(b.currency), frequency: b.frequency, everyN: b.everyN, nextDue: b.nextDue, anchorDay: b.anchorDay })),
    installments: data.installments.map((i) => ({ name: i.name, amount: i.amount, total: i.total, paid: i.paid, firstDue: i.firstDue, card: String(i.type).toLowerCase() === 'credit card' })),
    circles: data.circles,
    // One line per unpaid instalment, so every future month shows its own repayment.
    loans: data.loans.filter((l) => !l.closed && (l.direction === 'LENT' || loanRecorded(l) || l.countInBudget !== false))
      .flatMap((l) => loanRows(l.id).filter((r) => !C.instIsPaid(r)).map((r) => ({ person: l.person, remaining: C.instRemaining(r), due: r.dueDay, lent: l.direction === 'LENT' }))),
  };
  const proj = Object.fromEntries(P.project(input, nowYm, future + 1).map((m) => [m.ym, m]));
  const rows = [];
  for (let ym = nowYm - past; ym <= nowYm + future; ym++) {
    const from = P.ymStart(ym), to = P.ymEnd(ym);
    const tx = data.txns.filter((t) => t.type !== 'TRANSFER' && t.epochDay >= from && t.epochDay < to);
    const a = actualMonth(ym, tx);
    const p = proj[ym];
    if (ym < nowYm || !p) rows.push(a);
    else rows.push({
      ...p, salary: a.salary + (a.salary > 0 ? 0 : p.salary), payout: a.payout + p.payout, loansIn: a.loansIn + p.loansIn,
      bills: a.bills + p.bills, installments: a.installments + p.installments, cards: a.cards + p.cards,
      circleShares: a.circleShares + p.circleShares, loansOut: a.loansOut + p.loansOut, living: Math.max(p.living, a.living),
    });
  }
  return P.withCumulative(rows);
}
function actualMonth(ym, tx) {
  const inc = tx.filter((t) => t.type === 'INCOME'), exp = tx.filter((t) => t.type === 'EXPENSE');
  const sum = (l, src) => l.filter((t) => t.source === src).reduce((a, t) => a + base(t), 0);
  const payout = sum(inc, 'CIRCLE'), loansIn = sum(inc, 'LOAN');
  const committed = ['BILL', 'INSTALLMENT', 'CIRCLE', 'LOAN', 'PIGGY'];
  return {
    ym, actual: true, salary: inc.reduce((a, t) => a + base(t), 0) - payout - loansIn - sum(inc, 'PIGGYOUT'), payout, loansIn,
    bills: sum(exp, 'BILL'), installments: sum(exp, 'INSTALLMENT'), cards: 0, circleShares: sum(exp, 'CIRCLE'), loansOut: sum(exp, 'LOAN'),
    living: exp.filter((t) => !committed.includes(t.source)).reduce((a, t) => a + base(t), 0), lines: [],
  };
}

