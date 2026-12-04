// Pocketta v3 pure logic. No DOM, no storage. Kotlin ports live in core/src/main/kotlin/app/pocketta/core/ (see the brief).
import { epochOf, ymd, addMonths } from './core.js';

const r2 = (v) => Math.round(v * 100) / 100;

// ---- 1. Category budgets: alert levels (80 = near, 100 = over) ----
export function limitAlertLevel(spent, limit) {
  if (!(limit > 0)) return 0;
  const sc = Math.round(spent * 100), lc = Math.round(limit * 100); // whole cents: no float edge cases
  if (sc > lc) return 100;
  if (sc * 5 >= lc * 4) return 80;
  return 0;
}
// State text: "<cycleStartEpochDay>|<id>:<level>,<id>:<level>". Old state "<day>|1,2" (no colon) means level 100.
export function parseAlertState(s) {
  const [d, rest = ''] = String(s || '').split('|');
  const day = Number(d);
  if (!Number.isFinite(day) || d === '') return { day: 0, levels: {} };
  const levels = {};
  for (const part of rest.split(',')) {
    if (!part) continue;
    const [id, lv] = part.split(':');
    if (!Number.isFinite(Number(id))) continue;
    levels[id] = lv === undefined ? 100 : Number(lv);
  }
  return { day, levels };
}
export function formatAlertState(day, levels) {
  const ids = Object.keys(levels).sort((a, b) => Number(a) - Number(b));
  return `${day}|` + ids.map((id) => `${id}:${levels[id]}`).join(',');
}
// items: [{id, spent, limit}]. Returns {fresh: [{id, level}], state} . A category alerts again only when its level goes up.
export function freshLimitAlerts(cycleDay, state, items) {
  const cur = parseAlertState(state);
  const known = cur.day === cycleDay ? { ...cur.levels } : {};
  const fresh = [];
  for (const it of items) {
    const lv = limitAlertLevel(it.spent, it.limit);
    if (lv > (known[it.id] || 0)) { fresh.push({ id: it.id, level: lv }); known[it.id] = lv; }
  }
  return { fresh, state: formatAlertState(cycleDay, known) };
}
// Budgets card numbers: categories that have a limit.
export function budgetsSummary(items) {
  const withLimit = items.filter((i) => i.limit > 0);
  const over = withLimit.filter((i) => limitAlertLevel(i.spent, i.limit) === 100).length;
  const near = withLimit.filter((i) => limitAlertLevel(i.spent, i.limit) === 80).length;
  return { total: withLimit.length, over, near, ok: withLimit.length - over - near };
}

// ---- 2. Month-end forecast ----
// left = budget - spent - unpaid commitments. avg = everyday spending per elapsed day. daysLeft counts today.
// Returns days from today until the money runs out, or null when it lasts to the end of the cycle (floor(left / avg) >= daysLeft - 1: today's spending is already in left).
export function runOutIn(left, avg, daysLeft) {
  if (!(avg > 0)) return null;
  if (left <= 0) return 0;
  const d = Math.floor(left / avg);
  return d >= daysLeft - 1 ? null : d;
}
// forecastDiff = budget - forecastSpend (computeBudget). Tight = under by less than 10% of the budget.
export function forecastStatus(forecastDiff, budget) {
  if (forecastDiff < 0) return 'over';
  if (budget > 0 && forecastDiff < budget * 0.1) return 'tight';
  return 'ok';
}

// ---- 3. Recurring bills that record themselves ----
// bills: [{id, active, autoPost, variable, nextDue, frequency, everyN, anchorDay}], nextFn = nextDue(ed, freq, everyN, anchor).
// Returns [{billId, day}] in order: every occurrence due on or before today, dated on its due date, at most 12 per bill per run.
export function autoPostPlan(bills, today, nextFn) {
  const out = [];
  for (const b of bills) {
    if (!b.active || !b.autoPost || b.variable) continue;
    let due = b.nextDue, n = 0;
    while (due <= today && n < 12) { out.push({ billId: b.id, day: due }); due = nextFn(due, b.frequency, b.everyN, b.anchorDay); n++; }
  }
  return out;
}

// ---- 4. Savings goal with a deadline ----
// deadline and today are epoch days. Whole calendar months between them, at least 1.
export function monthsUntil(today, deadline) {
  const a = ymd(today), b = ymd(deadline);
  return Math.max(1, (b.y * 12 + b.m) - (a.y * 12 + a.m));
}
export function goalNeed(target, saved, monthly, deadline, today) {
  if (target > 0 && saved >= target) return { status: 'reached', needed: 0, months: 0 };
  if (!deadline) return { status: 'nodate', needed: null, months: null };
  const months = monthsUntil(today, deadline);
  const needed = Math.ceil((target - saved) / months);
  return { status: monthly >= needed ? 'ontrack' : 'behind', needed, months };
}
// Goal lines: id, name, target, saved, monthly, deadline (6th field, epoch day, empty = none). 5-field lines still read.
export function parseGoals(s) {
  return String(s || '').split('\n').map((line) => {
    const p = line.split('\t');
    if (p.length !== 5 && p.length !== 6) return null;
    const id = Number(p[0]), t = Number(p[2]), sv = Number(p[3]), m = Number(p[4]);
    if (![id, t, sv, m].every(Number.isFinite) || p[0] === '' || p[2] === '' || p[3] === '' || p[4] === '') return null;
    const dl = p.length === 6 && p[5] !== '' && Number.isFinite(Number(p[5])) ? Number(p[5]) : null;
    return { id, name: p[1], target: t, saved: sv, monthly: m, deadline: dl };
  }).filter(Boolean);
}
export function formatGoals(list) {
  return list.map((g) => [g.id, g.name.replace(/[\t\n]/g, ' ').trim(), g.target, g.saved, g.monthly, g.deadline ?? ''].join('\t')).join('\n');
}

// ---- 5. Monthly report ----
// txns: [{type, base, cat (top-level category name or ''), note, epochDay, source}]. Piggy and loan money and transfers are not spending.
export function monthReport(txns, prevTxns, cycleLengthDays) {
  const spendOf = (list) => list.filter((t) => t.type === 'EXPENSE' && t.source !== 'PIGGY' && t.source !== 'LOAN');
  const exp = spendOf(txns);
  const spent = r2(exp.reduce((a, t) => a + t.base, 0));
  const income = r2(txns.filter((t) => t.type === 'INCOME' && t.source !== 'PIGGYOUT' && t.source !== 'LOAN').reduce((a, t) => a + t.base, 0));
  const prevSpent = r2(spendOf(prevTxns).reduce((a, t) => a + t.base, 0));
  const byCat = new Map();
  for (const t of exp) byCat.set(t.cat || '', (byCat.get(t.cat || '') || 0) + t.base);
  const cats = [...byCat.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3)
    .map(([name, v]) => ({ name, amount: r2(v), share: spent > 0 ? Math.round(v / spent * 100) : 0 }));
  const top = exp.slice().sort((a, b) => b.base - a.base || a.epochDay - b.epochDay).slice(0, 3).map((t) => ({ note: t.note, amount: r2(t.base), day: t.epochDay }));
  const byDay = new Map();
  for (const t of exp) byDay.set(t.epochDay, (byDay.get(t.epochDay) || 0) + t.base);
  let bestDay = null;
  for (const [day, v] of byDay) if (!bestDay || v > bestDay.amount || (v === bestDay.amount && day < bestDay.day)) bestDay = { day, amount: r2(v) };
  return {
    spent, income, net: r2(income - spent), prevSpent,
    changePct: prevSpent > 0 ? Math.round((spent - prevSpent) / prevSpent * 100) : null,
    perDay: cycleLengthDays > 0 ? r2(spent / cycleLengthDays) : 0,
    topCategories: cats, topExpenses: top, biggestDay: bestDay,
  };
}

// ---- 7. CSV export ----
const CSV_HEAD = ['Date', 'Type', 'Amount', 'Currency', 'Rate', 'Amount (base)', 'Category', 'Wallet', 'Note', 'Tags'];
const iso = (ed) => { const { y, m, d } = ymd(ed); return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; };
function cell(v) {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // a spreadsheet must not run it as a formula
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
// rows: [{epochDay, type, amount, currency, rate, categoryLabel, walletName, note, tags: []}] already sorted by the caller (date ascending, then id).
export function toCsv(rows, baseCurrency) {
  const head = CSV_HEAD.map((h, i) => (i === 5 ? `Amount (${baseCurrency})` : h));
  const lines = [head.map(cell).join(',')];
  for (const r of rows) {
    lines.push([iso(r.epochDay), r.type, r.amount.toFixed(2), r.currency, String(r.rate), (r.amount * r.rate).toFixed(2), r.categoryLabel, r.walletName, r.note, r.tags.join('|')].map(cell).join(','));
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

// ---- 8. Lock grace ----
export const LOCK_GRACE_OPTIONS = [0, 30, 60, 300];
export function shouldRelock(leftAtMs, nowMs, graceSec) {
  if (!leftAtMs) return true;
  return nowMs - leftAtMs >= graceSec * 1000;
}

// ---- 10. Search and filters ----
// f: {q, types:[], catIds:[], walletId, min, max, from, to, need, tag}. All given parts must match. Returns {list, total}.
// t: {id, type, base, note, categoryId, walletId, epochDay, need, tags: []}. catName(id) gives the category label (parent and child).
// 60 -> "60", 60.5 -> "60.5", 60.25 -> "60.25" (whole cents, no trailing zeros)
export const amountText = (v) => String(Math.round(v * 100) / 100);
export function filterTxns(txns, f, catName) {
  const q = String(f.q || '').trim().toLowerCase();
  const list = txns.filter((t) => {
    if (f.types && f.types.length && !f.types.includes(t.type)) return false;
    if (f.catIds && f.catIds.length && !f.catIds.includes(t.categoryId)) return false;
    if (f.walletId && t.walletId !== f.walletId) return false;
    if (f.min != null && t.base < f.min) return false;
    if (f.max != null && t.base > f.max) return false;
    if (f.from != null && t.epochDay < f.from) return false;
    if (f.to != null && t.epochDay > f.to) return false;
    if (f.need && t.need !== f.need) return false;
    if (f.tag && !t.tags.includes(f.tag)) return false;
    if (q) {
      const hay = [t.note, catName(t.categoryId), t.tags.join(' '), amountText(t.base)].join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => b.epochDay - a.epochDay || b.id - a.id);
  const total = r2(list.filter((t) => t.type === 'EXPENSE').reduce((a, t) => a + t.base, 0));
  return { list, total };
}

/** How much of the spending was marked "need" and how much "want" (port of core/NeedWant.kt). Only for looking at. */
export function needWantSplit(items) {
  const sum = (f) => items.filter(f).reduce((a, [, v]) => a + v, 0);
  const need = sum(([n]) => n === 'NEED'), want = sum(([n]) => n === 'WANT'), unmarked = sum(([n]) => n !== 'NEED' && n !== 'WANT');
  const total = need + want + unmarked;
  return { need, want, unmarked, total, any: need > 0 || want > 0, percent: (part) => (total <= 0 ? 0 : Math.round(part / total * 100)) };
}

// ---- 1.34: free money, reserves, pace, tiers, gentle alerts, decision simulator, buying power, weekdays (mirror of core/Spending.kt) ----
const num = (x) => (Number.isFinite(+x) ? +x : 0);

/** A reserve: { id, name, amount, categoryId|null, dueDay|null, gradual, createdDay, done }. rows: [{ epochDay, categories: [ids], amount }]. */
export function reserveMatched(r, rows, cycleStart, today) {
  if (r.categoryId == null) return 0;
  const from = r.gradual ? Math.max(r.createdDay, cycleStart) : r.createdDay;
  return rows.filter((x) => x.epochDay >= from && x.epochDay <= today && x.categories.includes(r.categoryId)).reduce((a, x) => a + x.amount, 0);
}
export const reserveCounts = (r, nextCycleStart) => !r.done && (r.dueDay == null || r.dueDay < nextCycleStart);
export const reserveRemaining = (r, matched) => (r.done ? 0 : Math.max(r.amount - matched, 0));
export const freeMoney = (available, reserved) => available - reserved;

/** A normal day: median-based. One big day is capped at 3x the usual spending day. perDay includes zero days. */
export function paceRate(perDay) {
  if (!perDay.length) return 0;
  const days = perDay.filter((v) => v > 0).sort((a, b) => a - b);
  if (days.length < 3) return perDay.reduce((a, v) => a + v, 0) / perDay.length;
  const n = days.length, median = n % 2 ? days[(n - 1) / 2] : (days[n / 2 - 1] + days[n / 2]) / 2, cap = 3 * median;
  return perDay.reduce((a, v) => a + Math.min(v, cap), 0) / perDay.length;
}
export const PACE_MIN_DAYS = 3;
export const paceRunOutIn = (pot, rate, daysLeft, dayIndex) => (dayIndex < PACE_MIN_DAYS ? null : runOutIn(pot, rate, daysLeft));

const ESSENTIAL_TOP = ['Transport', 'Home', 'Bills', 'Health', 'Education', 'Family'];
export function tierDefault(name, parentName) {
  if (['Eating out', 'Delivery', 'Coffee'].includes(name)) return 'OPTIONAL';
  if (name === 'Groceries' || ESSENTIAL_TOP.includes(name)) return 'ESSENTIAL';
  if (parentName && ESSENTIAL_TOP.includes(parentName)) return 'ESSENTIAL';
  return 'OPTIONAL';
}
export const isFixedSource = (s) => s === 'BILL' || s === 'INSTALLMENT' || s === 'CIRCLE' || s === 'LOAN';

/** state "cycleStart|firstDay|closed": a gentle alert shows on the first day its reason is true and the next day, once per cycle. Returns [newState, show]. */
export function alertGate(state, cycleStart, today, reason) {
  const p = String(state || '').split('|');
  const same = Number(p[0]) === cycleStart && p[0] !== '';
  const first = same && p[1] !== undefined && p[1] !== '' ? Number(p[1]) : null;
  if (same && p[2] === '1') return [state, false];
  if (first != null) return [state, today - first <= 1];
  if (!reason) return [state, false];
  return [`${cycleStart}|${today}|0`, true];
}
export function alertClose(state, cycleStart, today) {
  const p = String(state || '').split('|');
  const first = Number(p[0]) === cycleStart && p[1] ? Number(p[1]) : null;
  return `${cycleStart}|${first ?? today}|1`;
}
/** Everyday spending ran ahead of the calendar early in the month. */
export function paceAlert(dayIndex, cycleLength, spent, total) {
  if (!(total > 0) || dayIndex < 3 || cycleLength <= 0 || dayIndex > Math.floor(cycleLength / 2)) return null;
  const frac = spent / total, elapsed = dayIndex / cycleLength;
  if (frac < 0.30 || frac - elapsed < 0.15) return null;
  return { percent: Math.round(frac * 100), days: dayIndex, spent, total };
}
export const smallLimit = (budget) => (budget > 0 ? Math.max(budget * 0.008, 40) : 100);
/** groups: [{ name, count, total }], commitments: [[name, monthlyAmount]]. */
export function leakDetect(groups, commitments) {
  const top = groups.filter((g) => g.count >= 5 && g.total > 0).sort((a, b) => b.total - a.total).slice(0, 2);
  const count = top.reduce((a, g) => a + g.count, 0);
  if (!top.length || count < 8) return null;
  const total = top.reduce((a, g) => a + g.total, 0);
  const near = commitments.filter(([, v]) => v > 0 && total / v >= 0.6 && total / v <= 1.6).sort((a, b) => Math.abs(Math.log(total / a[1])) - Math.abs(Math.log(total / b[1])))[0];
  if (!near) return null;
  return { groups: top, total, count, versusName: near[0], versusAmount: near[1], saveAt20: total * 0.2 };
}

/** mode: ONCE | SPLIT | SHARE. aheadRemaining: [[ym, remaining]] for the months after this one. */
export function decisionSimulate(mode, amount, months, available, free, aheadRemaining) {
  const n = mode === 'ONCE' ? 1 : Math.min(Math.max(Math.floor(months) || 1, 1), 60);
  const monthly = mode === 'SPLIT' ? amount / n : amount;
  const ahead = aheadRemaining.slice(0, Math.max(n - 1, 0)).map(([ym, before]) => ({ ym, before, after: before - monthly }));
  const availableAfter = available - monthly, freeAfter = free - monthly;
  const verdict = availableAfter < 0 || ahead.some((m) => m.after < 0 && m.before >= 0) ? 'NO' : freeAfter < 0 || ahead.some((m) => m.after < 0) ? 'TIGHT' : 'GOOD';
  return { monthly, months: n, availableAfter, freeAfter, total: monthly * n, ahead, verdict };
}

/** Saved prices: [[day, usd, gold]]. One per day, the last 400 days. */
export function priceAdd(log, day, usd, gold) {
  return [...(log || []).filter((x) => x[0] !== day), [day, num(usd), num(gold)]].sort((a, b) => a[0] - b[0]).slice(-400);
}
export function priceIn(log, from, to) {
  const mid = (from + to) / 2;
  return (log || []).filter((x) => x[0] >= from && x[0] <= to).sort((a, b) => Math.abs(a[0] - mid) - Math.abs(b[0] - mid))[0] || null;
}
/** { money, dollars|null, gold|null } as fractions (0.2 = 20% more), or null with nothing spent before. now/before: [day, usd, gold] or null. */
export function powerChange(spentNow, spentBefore, now, before) {
  if (!(spentBefore > 0)) return null;
  const via = (a, b) => (a > 0 && b > 0 ? (spentNow / a) / (spentBefore / b) - 1 : null);
  return { money: spentNow / spentBefore - 1, dollars: now && before ? via(now[1], before[1]) : null, gold: now && before ? via(now[2], before[2]) : null };
}

/** 0 = Monday … 6 = Sunday. */
export const weekdayOf = (epochDay) => (((epochDay + 3) % 7) + 7) % 7;
/** perDay: { epochDay: everyday spending }. Null until 4 weeks and 10 spending days exist. */
export function weekdayDistribution(perDay, today) {
  const days = Object.entries(perDay).map(([d, v]) => [Number(d), v]).filter(([d, v]) => v > 0 && d <= today);
  if (days.length < 10 || today - Math.min(...days.map((x) => x[0])) < 28) return null;
  const totals = [0, 0, 0, 0, 0, 0, 0];
  for (const [d, v] of days) totals[weekdayOf(d)] += v;
  const sum = totals.reduce((a, v) => a + v, 0);
  if (!(sum > 0)) return null;
  const order = [0, 1, 2, 3, 4, 5, 6].sort((a, b) => totals[b] - totals[a]);
  return { totals, shares: totals.map((v) => v / sum), top: order[0], second: order[1] };
}

// ================= 1.35: spending path, matching a balance, suggestions (port of Trajectory.kt, Reconcile.kt, Suggestions.kt) =================

export const TRAJ_MIN_CYCLES = 3;
export const TRAJ_TRIM_FROM = 6;

/** Running total of everyday spending, one value per day of the month (index 0 = day 1). upTo stops the line. perDay: { epochDay: money }. */
export function trajCumulative(startDay, length, perDay, upTo = Infinity) {
  let sum = 0;
  const out = [];
  for (let i = 0; i < length; i++) {
    const d = startDay + i;
    if (d > upTo) break;
    sum += perDay[d] || 0;
    out.push(sum);
  }
  return out;
}
const trajAt = (cum, dayIndex) => (cum.length ? cum[Math.min(Math.max(dayIndex, 1) - 1, cum.length - 1)] : 0);
function percentile(sorted, q) {
  if (sorted.length === 1) return sorted[0];
  const pos = q * (sorted.length - 1), lo = Math.floor(pos), hi = Math.min(lo + 1, sorted.length - 1);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}
/** Lowest and highest, or (6 months or more) the 10th and 90th place. */
export function trajRange(values) {
  const s = [...values].sort((a, b) => a - b);
  return s.length >= TRAJ_TRIM_FROM ? { low: percentile(s, 0.10), high: percentile(s, 0.90) } : { low: s[0], high: s[s.length - 1] };
}
/** A month counts as full when it is over, and the first record is not later than 3 days after it began. c: { startDay, length, perDay }. */
export const trajIsFull = (c, firstRecordDay, today) => firstRecordDay != null && c.startDay + c.length <= today && firstRecordDay <= c.startDay + 3;
/** past: full earlier months, oldest first. Same result shape as Trajectory.Result in Kotlin. */
export function trajCompute(cycleStart, cycleLength, today, thisPerDay, past) {
  const dayIndex = Math.min(Math.max(today - cycleStart + 1, 1), Math.max(cycleLength, 1));
  const mine = trajCumulative(cycleStart, cycleLength, thisPerDay, today);
  const spent = mine.length ? mine[mine.length - 1] : 0;
  const cums = past.map((c) => trajCumulative(c.startDay, c.length, c.perDay));
  const last = cums.length ? cums[cums.length - 1] : null;
  if (past.length < TRAJ_MIN_CYCLES) {
    return { enough: false, fullCycles: past.length, needed: TRAJ_MIN_CYCLES, dayIndex, spent, now: null, position: null, band: null, lastCycle: last, thisCycle: mine, further: null, endTotal: null };
  }
  const now = trajRange(cums.map((c) => trajAt(c, dayIndex)));
  const position = spent < now.low - 0.005 ? 'BELOW' : spent > now.high + 0.005 ? 'ABOVE' : 'INSIDE';
  const band = Array.from({ length: cycleLength }, (_, i) => trajRange(cums.map((c) => trajAt(c, i + 1))));
  const remaining = cums.map((c) => Math.max((c.length ? c[c.length - 1] : 0) - trajAt(c, dayIndex), 0));
  const further = trajRange(remaining);
  return { enough: true, fullCycles: past.length, needed: TRAJ_MIN_CYCLES, dayIndex, spent, now, position, band, lastCycle: last, thisCycle: mine, further, endTotal: { low: spent + further.low, high: spent + further.high } };
}

// ---- Matching a wallet ----
export const reconDiff = (actual, app) => actual - app;
export const reconMatched = (diff) => Math.abs(diff) < 0.005;
export const reconLastDay = (list, walletId) => { const d = list.filter((e) => e.walletId === walletId).map((e) => e.day); return d.length ? Math.max(...d) : null; };
export const reconAdd = (list, e, max = 200) => [...list, e].slice(-max);
/** Records to tick: from the last match day (included) until today, newest first. Without a last match, the last fallbackDays days. */
export function reconSince(items, lastDay, today, dayOf, fallbackDays = 30, limit = 60) {
  const from = lastDay ?? today - fallbackDays;
  return items.filter((x) => dayOf(x) >= from && dayOf(x) <= today).sort((a, b) => dayOf(b) - dayOf(a)).slice(0, limit);
}
export const reconSuggestedType = (diff) => (diff < 0 ? 'EXPENSE' : 'INCOME');

// ---- Repeating spending ----
const TEXT_KEY_RE = /[ً-ْٰـ]/g;
export const textKey = (s) => String(s).trim().replace(TEXT_KEY_RE, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').toLowerCase().replace(/\s+/g, ' ');
const SAME_AMOUNT = 0.15, WINDOW_DAYS = 400, MIN_TIMES = 3;
const median = (v) => { const s = [...v].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
function sameName(a, b) {
  const x = textKey(a), y = textKey(b);
  if (!x.trim() || !y.trim()) return false;
  return x === y || (x.length >= 4 && y.includes(x)) || (y.length >= 4 && x.includes(y));
}
export const repeatDismissKey = (s) => `${s.key}|${Math.round(s.amount)}`;
function repeatDismissed(s, set) {
  return set.some((it) => {
    const i = it.lastIndexOf('|');
    if (i < 0) return false;
    const amt = parseFloat(it.slice(i + 1));
    if (!Number.isFinite(amt)) return false;
    return it.slice(0, i) === s.key && Math.abs(s.amount - amt) <= 0.5 * amt;
  });
}
/** obs: [{ epochDay, amount, note, categoryId }]; bills/reserves: [{ name, categoryId, amount }]; dismissed: array of "key|amount". Never creates anything. */
export function repeatDetect(obs, bills, reserves, dismissed, today) {
  const out = [];
  const groups = new Map();
  for (const o of obs) {
    if (!(o.amount > 0) || o.epochDay > today || o.epochDay < today - WINDOW_DAYS || textKey(o.note).length < 2) continue;
    const k = textKey(o.note);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(o);
  }
  for (const [key, rows0] of groups) {
    const med0 = median(rows0.map((o) => o.amount));
    const rows = rows0.filter((o) => Math.abs(o.amount - med0) <= SAME_AMOUNT * med0).sort((a, b) => a.epochDay - b.epochDay);
    const days = [...new Set(rows.map((o) => o.epochDay))];
    if (days.length < MIN_TIMES) continue;
    const amount = median(rows.map((o) => o.amount));
    const byCat = new Map();
    for (const o of rows) { const c = o.categoryId ?? null; byCat.set(c, (byCat.get(c) || 0) + 1); }
    let cat = null, best = 0;
    for (const [c, n] of byCat) if (n > best) { best = n; cat = c; }
    const name = rows[rows.length - 1].note.trim();
    const gaps = days.slice(1).map((d, i) => d - days[i]);
    const monthly = gaps.every((g) => g >= 24 && g <= 38) && today - days[days.length - 1] <= 45;
    const seasonal = !monthly && gaps.every((g) => g >= 45);
    if (!monthly && !seasonal) continue;
    const avgGap = gaps.reduce((a, g) => a + g, 0) / gaps.length;
    const s = {
      kind: monthly ? 'BILL' : 'RESERVE', key, name, amount, count: days.length, days, categoryId: cat,
      monthly: monthly ? amount : amount * 30.44 / avgGap, dayOfMonth: ymd(days[days.length - 1]).d,
    };
    if (repeatDismissed(s, dismissed)) continue;
    const haveBill = bills.some((b) => sameName(b.name, name) || (cat != null && b.categoryId === cat && Math.abs(b.amount - amount) <= SAME_AMOUNT * amount));
    const nameReserve = reserves.some((r) => sameName(r.name, name));
    const catReserve = cat != null && reserves.some((r) => r.categoryId === cat);
    if (haveBill || nameReserve || (!monthly && catReserve)) continue;
    out.push(s);
  }
  return out.sort((a, b) => b.amount * b.count - a.amount * a.count);
}

// ---- A big, unusual expense is offered as exceptional ----
export const UNUSUAL_TIMES = 5, UNUSUAL_MIN_AMOUNT = 500, UNUSUAL_MIN_SPEND_DAYS = 7;
/** perDay: { epochDay: everyday spending } without this record, exceptional ones and bills. Returns { times, usualDay } or null. */
export function unusualCheck(amount, day, perDay) {
  if (amount < UNUSUAL_MIN_AMOUNT) return null;
  const before = Object.entries(perDay).map(([d, v]) => [Number(d), v]).filter(([d, v]) => d < day && v > 0);
  if (before.length < UNUSUAL_MIN_SPEND_DAYS) return null;
  const from = Math.max(Math.min(...before.map((x) => x[0])), day - 60);
  const list = [];
  for (let d = from; d < day; d++) list.push(perDay[d] || 0);
  const rate = paceRate(list);
  if (!(rate > 0)) return null;
  const times = amount / rate;
  return times >= UNUSUAL_TIMES ? { times, usualDay: rate } : null;
}

// ---- Month at a glance (mirrors core/.../MonthGlance.kt) ----
export const GAMEYA_SUB = "Gam'eya payout";
/** items: the month's commitment rows. otherIncome: income already received that is not salary, gam'eya or piggy bank money. */
export function monthGlance(items, otherIncome, livingSpent, livingBudget, carry = 0) {
  let salaryIn = 0, salaryOut = 0, gamIn = 0, gamOut = 0, extOut = 0;
  for (const i of items) {
    if (!i.incoming) continue;
    if (String(i.sub).startsWith(GAMEYA_SUB)) { if (i.paid) gamIn += i.amount; else gamOut += i.amount; }
    else if (i.kind === 'INCOME') { if (i.paid) salaryIn += i.amount; else salaryOut += i.amount; }
    else if (i.kind === 'LOAN' && !i.paid) extOut += i.amount;
  }
  const commits = items.filter((i) => !i.incoming);
  const g = {
    salary: { received: salaryIn, expected: salaryOut, total: salaryIn + salaryOut },
    gameya: { received: gamIn, expected: gamOut, total: gamIn + gamOut },
    external: { received: otherIncome, expected: extOut, total: otherIncome + extOut },
    commitments: commits.reduce((a, i) => a + i.amount, 0),
    commitmentsLeft: commits.filter((i) => !i.paid).reduce((a, i) => a + i.amount, 0),
    livingSpent, livingBudget, carry: Math.max(carry, 0),
  };
  g.income = g.carry + g.salary.total + g.gameya.total + g.external.total;
  g.livingCounted = Math.max(livingSpent, livingBudget);
  g.left = g.income - g.commitments - g.livingCounted;
  g.monthOnly = g.left - g.carry;
  g.livingLevel = livingBudget <= 0 || livingSpent <= livingBudget * 0.8 ? 'ok' : livingSpent > livingBudget ? 'over' : 'near';
  return g;
}
