// Miqrish: the money assistant. The user brings their own Claude (Anthropic) key. The key stays in this browser only
// (never in the saved data or backups) and goes only to api.anthropic.com. Same tools, prompt and rules as the Android app.
import * as C from './core.js';
import * as R from './store.js';
import * as M from './miqrish.js';

const KEY = 'pocketta-ai';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
/** Keeps only what is used now: the old provider, model and per-company keys are dropped on the first write. */
const write = (o) => { const { provider, models, keys, ...rest } = o; try { localStorage.setItem(KEY, JSON.stringify(rest)); } catch { /* private mode */ } };
const MAX_USAGE = 600;
const ym = () => new Date().toISOString().slice(0, 7);
export const cfg = {
  /** The key. An older Claude key saved by the previous version is still found here. */
  key: () => { const o = read(); return o.key || o.keys?.CLAUDE || ''; },
  setKey: (k) => write({ ...read(), key: String(k || '').trim() }),
  notes: () => M.normNotes(read().notes),
  addNote: (text) => write({ ...read(), notes: M.addNote(cfg.notes(), text, C.todayEpoch()) }),
  removeNote: (i) => write({ ...read(), notes: M.removeNote(cfg.notes(), i) }),
  editNote: (i, text) => write({ ...read(), notes: M.editNote(cfg.notes(), i, text) }),
  clearNotes: () => write({ ...read(), notes: [] }),
  usage: () => (Array.isArray(read().usage) ? read().usage : []),
  addUsage: (u, ok, smart = false) => write({ ...read(), usage: [...cfg.usage(), { m: ym(), ...u, ok, ...(smart ? { s: true } : {}) }].slice(-MAX_USAGE) }),
  /** The last chat, so closing the page does not lose it. */
  chat: () => (Array.isArray(read().chat) ? read().chat : []),
  saveChat: (history) => write({ ...read(), chat: history.slice(-60) }),
  clearChat: () => write({ ...read(), chat: [] }),
};
export const hasKey = () => !!cfg.key();
export const monthCost = () => M.monthCostUsd(cfg.usage(), ym());
export const monthRequests = () => cfg.usage().filter((e) => e.m === ym()).length;

const P = (name, type, desc, required = false, choices) => ({ name, type, desc, required, choices });
const txSchema = {
  type: 'object',
  properties: {
    transactions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: M.TYPES },
          amount_egp: { type: 'number', description: 'Plain number in the base currency' },
          category: { type: 'string', description: 'A category name from the lists' },
          person: { type: 'string', description: 'The other person, for loans' },
          due_date: { type: 'string', description: 'YYYY-MM-DD, loans only' },
          date: { type: 'string', description: 'YYYY-MM-DD' },
          note: { type: 'string', description: 'Very short note' },
          tags: { type: 'string', description: 'Comma separated project tags, only if the user named one' },
        },
        required: ['type', 'amount_egp', 'date'],
      },
    },
  },
  required: ['transactions'],
};
export const TOOLS = [
  { name: 'get_summary', desc: "This month's money picture: income, spent, available to month end, reserved, free money, budget, upcoming payments.", params: [], write: false },
  { name: 'spent_by_category', desc: 'Total spent per category in one month.', params: [P('months_ago', 'integer', '0 = this month, 1 = last month')], write: false },
  { name: 'list_recent', desc: 'The latest transactions with their ids.', params: [P('limit', 'integer', 'How many, default 10')], write: false },
  { name: 'tag_totals', desc: 'Totals per tag (a project such as a wedding or a trip).', params: [], write: false },
  { name: 'list_commitments', desc: "Bills, installments, gam'eyas and open loans with amounts, progress and due dates.", params: [], write: false },
  { name: 'can_afford', desc: 'What buying something would do to this month (available money, free money and the plan).', params: [P('price', 'number', 'The price', true)], write: false },
  { name: 'remember', desc: 'Save one short lasting fact about the user or their words, for next time.', params: [P('note', 'string', 'The fact, one short sentence', true)], write: false },
  { name: 'propose_transactions', desc: 'Record money events. The app shows editable cards and the user confirms. Include every event in the message.', params: [], write: true, schema: txSchema },
  { name: 'pay_installment', desc: 'Mark the next installment of a plan as paid.', write: true, params: [P('name', 'string', 'Installment name', true)] },
  { name: 'pay_bill', desc: 'Mark a bill or subscription as paid now.', write: true, params: [P('name', 'string', 'Bill name', true)] },
  { name: 'pay_circle_share', desc: "Mark this month's share of a gam'eya as paid.", write: true, params: [P('name', 'string', "Gam'eya name", true)] },
  { name: 'receive_circle_payout', desc: "Mark that the user collected the gam'eya payout.", write: true, params: [P('name', 'string', "Gam'eya name", true)] },
  { name: 'add_circle', desc: "Start a new gam'eya (savings circle).", write: true, params: [P('name', 'string', 'Name', true), P('share', 'number', 'Monthly share', true), P('months', 'integer', 'Number of months', true), P('my_turn', 'integer', 'Which month the user collects, 1 = first', true), P('first_due', 'string', 'Date of the first share, YYYY-MM-DD', true)] },
  { name: 'update_transaction', desc: 'Change a transaction (id from list_recent).', write: true, params: [P('id', 'integer', 'Transaction id', true), P('amount', 'number', 'New amount'), P('note', 'string', 'New note'), P('category', 'string', 'New category name'), P('tags', 'string', 'Replace the tags (comma separated, empty removes them)')] },
  { name: 'delete_transaction', desc: 'Delete a transaction (id from list_recent).', write: true, params: [P('id', 'integer', 'Transaction id', true)] },
];
const schema = (t) => {
  if (t.schema) return t.schema;
  const properties = {};
  for (const p of t.params) properties[p.name] = { type: p.type, description: p.desc, ...(p.choices ? { enum: p.choices } : {}) };
  const s = { type: 'object', properties };
  const req = t.params.filter((p) => p.required).map((p) => p.name);
  if (req.length) s.required = req;
  return s;
};

/** An HTTP error from Anthropic. friendly() is a short message in Egyptian Arabic; it never holds the key or the answer. */
export class AiError extends Error {
  constructor(code) { super(`AI request failed (${code})`); this.code = code; }
  friendly() {
    const c = this.code;
    if (c === 401 || c === 403) return 'The key is not accepted. Check that you copied all of it and that it still works.';
    if (c === 400) return 'The request was refused. Most likely your Anthropic balance ran out or the key is not active yet.';
    if (c === 429) return 'Too many requests, or you reached the monthly limit you set. Try again in a little while.';
    if (c >= 500 && c < 600) return 'Anthropic is busy right now. Try again in a little while.';
    return `I could not reach the assistant (code ${c}).`;
  }
}
export const OFFLINE = 'No internet, or the connection is weak. Try again.';
export class WrongModelError extends Error { constructor(got) { super(`Answer from model '${got}' was discarded`); this.got = got; } }

const API = 'https://api.anthropic.com/v1/messages';
async function post(key, body) {
  const res = await fetch(API, {
    method: 'POST', redirect: 'error',
    headers: { 'Content-Type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new AiError(res.status);
  return res.json();
}

/** The tiny request behind the "Test" button: the pinned model, one output token, no user data. Throws AiError / WrongModelError. */
export async function testKey(key) {
  const res = await post(key, { model: M.MODEL, max_tokens: 1, messages: [{ role: 'user', content: 'hi' }] });
  const u = M.readUsage(res.usage);
  if (res.model !== M.MODEL) { if (u) cfg.addUsage(u, false); throw new WrongModelError(res.model); }
  return u;
}

// history items: {role:'user',text} | {role:'assistant',text,calls:[{id,name,args}]} | {role:'results',results:[{callId,name,content}]}
const KEEP_TURNS = 8, OLD_RESULT_MAX = 300;
/** Sends only the last few turns, and shortens old tool results, so a long chat does not cost more with every message. Always starts at a user message so tool calls and their results stay paired. */
export function trimHistory(history) {
  const users = history.map((m, i) => (m.role === 'user' ? i : -1)).filter((i) => i >= 0);
  if (!users.length) return history;
  const start = users.length > KEEP_TURNS ? users[users.length - KEEP_TURNS] : 0;
  const last = users[users.length - 1];
  return history.slice(start).map((m, i) => (m.role === 'results' && start + i < last
    ? { ...m, results: m.results.map((r) => ({ ...r, content: r.content.length > OLD_RESULT_MAX ? `${r.content.slice(0, OLD_RESULT_MAX)}…` : r.content })) } : m));
}

async function chat(system, fullHistory, tools = TOOLS, model = M.MODEL, onCost = () => {}) {
  if (!M.ALLOWED_MODELS.includes(model)) throw new Error('model not allowed');
  const smart = model === M.SMART_MODEL;
  const key = cfg.key();
  if (!key) throw new AiError(401);
  const messages = [];
  for (const m of trimHistory(fullHistory)) {
    if (m.role === 'user') messages.push({ role: 'user', content: m.image ? [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: m.image } }, { type: 'text', text: m.text }] : m.text });
    else if (m.role === 'assistant') {
      const content = [];
      if (m.text) content.push({ type: 'text', text: m.text });
      for (const c of m.calls) content.push({ type: 'tool_use', id: c.id, name: c.name, input: c.args });
      if (content.length) messages.push({ role: 'assistant', content });
    } else messages.push({ role: 'user', content: m.results.map((r) => ({ type: 'tool_result', tool_use_id: r.callId, content: r.content })) });
  }
  // Prompt caching: the instructions + tools, and the chat so far, are billed at a tenth of the price when sent again.
  const last = messages[messages.length - 1];
  if (last) {
    if (typeof last.content === 'string') last.content = [{ type: 'text', text: last.content }];
    last.content[last.content.length - 1].cache_control = { type: 'ephemeral' };
  }
  const res = await post(key, {
    model, max_tokens: 1200, system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }], messages,
    ...(tools.length ? { tools: tools.map((t) => ({ name: t.name, description: t.desc, input_schema: schema(t) })) } : {}),
  });
  const usage = M.readUsage(res.usage);
  if (usage) onCost(M.costUsd(usage, smart));
  if (res.model !== model) { if (usage) cfg.addUsage(usage, false, smart); throw new WrongModelError(res.model); }
  if (usage) cfg.addUsage(usage, true, smart);
  const content = res.content || [];
  return {
    text: content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim(),
    calls: content.filter((b) => b.type === 'tool_use').map((b) => ({ id: b.id, name: b.name, args: b.input || {} })),
  };
}

// ---------- Tools ----------

const money = (v) => (v % 1 === 0 ? String(v) : v.toFixed(2));
const toNum = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };
const str = (a, k) => (a[k] == null ? '' : String(a[k]).trim());

function describe(name, a) {
  switch (name) {
    case 'pay_installment': return `Mark the next installment of ${str(a, 'name')} as paid`;
    case 'pay_bill': return `Mark ${str(a, 'name')} as paid`;
    case 'pay_circle_share': return `Mark your share of ${str(a, 'name')} as paid`;
    case 'receive_circle_payout': return `Mark that you collected the payout of ${str(a, 'name')}`;
    case 'add_circle': return `Start a gam'eya ${str(a, 'name')}: ${money(toNum(a.share) ?? 0)} a month for ${a.months} months, your turn is month ${a.my_turn}`;
    case 'update_transaction': return `Change transaction #${a.id}${toNum(a.amount) != null ? ` · amount ${money(toNum(a.amount))}` : ''}${str(a, 'note') ? ` · note ${str(a, 'note')}` : ''}${str(a, 'category') ? ` · category ${str(a, 'category')}` : ''}`;
    case 'delete_transaction': return `Delete transaction #${a.id}`;
    default: return name;
  }
}

function categoryId(name, kind) {
  if (!name) return null;
  const n = name.toLowerCase(), all = R.categories().filter((c) => c.kind === kind);
  return (all.find((c) => c.name.toLowerCase() === n) || all.find((c) => c.name.toLowerCase().includes(n) || n.includes(c.name.toLowerCase())))?.id ?? null;
}
const byName = (list, name) => { const n = name.toLowerCase(); return list.find((x) => x.name.toLowerCase().includes(n) || n.includes(x.name.toLowerCase())); };
const tagsOf = (a) => R.normTags(str(a, 'tags').split(/[,،]/));
const nameMatches = (a, b) => !!a && !!b && (a.toLowerCase() === b.toLowerCase() || a.toLowerCase().includes(b.toLowerCase()) || b.toLowerCase().includes(a.toLowerCase()));

// ---------- Cards: what Miqrish proposes, saved only after the user confirms ----------

/** The open loan a repayment belongs to: the right direction, same person, oldest first. */
export function loanFor(p) {
  const lent = p.type === 'loan_repaid_received';
  return R.data.loans.filter((l) => !l.closed && R.remaining(l) > 0.004 && (l.direction === 'LENT') === lent && nameMatches(l.person, p.person)).sort((x, y) => x.epochDay - y.epochDay)[0] || null;
}
/** Null when the card can be saved, otherwise a short reason why not. */
export function problem(p) {
  const v = M.validate(p);
  if (v) return v;
  if ((p.type === 'loan_repaid_given' || p.type === 'loan_repaid_received') && !loanFor(p)) return `There is no open loan with ${p.person} to repay. Record it first or change the type.`;
  return null;
}
function saveProposal(p) {
  const day = C.fromIso(p.date), tags = R.normTags((p.tags || '').split(/[|,،]/));
  if (p.type === 'expense') {
    const cat = categoryId(p.category, 'EXPENSE') ?? R.guessCategory(p.note, 'EXPENSE') ?? R.guessCategory(p.category, 'EXPENSE') ?? (R.S().lastCategory || null);
    R.saveTxn({ type: 'EXPENSE', amount: p.amount, categoryId: cat, note: p.note || p.category, epochDay: day, tags, need: p.need || '', exceptional: !!p.exceptional });
  } else if (p.type === 'income') {
    R.saveTxn({ type: 'INCOME', amount: p.amount, categoryId: categoryId(p.category, 'INCOME') ?? R.guessCategory(p.note, 'INCOME') ?? R.categoryNamed('Other income', 'INCOME'), note: p.note || p.category, epochDay: day, tags });
  } else if (p.type === 'loan_received' || p.type === 'loan_given') {
    R.addLoan({ person: p.person, lent: p.type === 'loan_given', amount: p.amount, walletId: null, day, due: p.dueDate ? C.fromIso(p.dueDate) : null, note: p.note });
  } else {
    const loan = loanFor(p);
    if (loan) R.loanPayment(loan, p.amount, null, day);
  }
}
/** "Confirm all": validates every card first (nothing is saved if one is wrong), then saves exactly the cards given. */
export function saveAll(items) {
  if (!items.length) throw new Error('nothing to save');
  for (const p of items) { const v = problem(p); if (v) throw new Error(v); }
  for (const p of items) saveProposal(p);
  return items.length;
}
export const blankProposal = () => ({ type: 'expense', amount: 0, category: '', person: null, dueDate: null, date: C.isoOf(C.todayEpoch()), note: '', tags: '', need: '', exceptional: false });

function run(name, a) {
  const d = R.data;
  switch (name) {
    case 'get_summary': {
      const h = R.home(), b = h.budget;
      const up = h.upcoming.slice(0, 6).map((u) => `${u.title} ${money(u.amount)} on ${C.isoOf(u.due)}`).join('; ') || 'none';
      return `Income this month ${money(h.income)}; spent ${money(b.spent)}; budget ${money(b.budget)}; committed (still to pay) ${money(b.committed)}; available to month end ${money(b.left)}; reserved ${money(h.reserved)}; free ${money(h.free)}; days left ${b.daysLeft}; upcoming: ${up}`;
    }
    case 'spent_by_category': {
      const t = new Date(); t.setMonth(t.getMonth() - Math.max(0, Math.trunc(toNum(a.months_ago) || 0)), 1);
      const from = C.epochOf(t.getFullYear(), t.getMonth() + 1, 1), to = C.addMonths(from, 1, 1);
      const by = {};
      for (const x of d.txns.filter((x) => x.type === 'EXPENSE' && !x.spread && x.source !== 'PIGGY' && x.epochDay >= from && x.epochDay < to)) {
        const c = R.byId(d.categories, x.categoryId), top = c ? (c.parentId ? R.byId(d.categories, c.parentId) || c : c).name : 'Other';
        by[top] = (by[top] || 0) + R.base(x);
      }
      const rows = Object.entries(by).sort((p, q) => q[1] - p[1]);
      return `Month ${t.getFullYear()}-${t.getMonth() + 1}: ${rows.map(([k, v]) => `${k} ${money(v)}`).join('; ') || 'no spending'}; total ${money(rows.reduce((s, r) => s + r[1], 0))}`;
    }
    case 'list_recent': {
      const lim = Math.min(Math.max(Math.trunc(toNum(a.limit) || 10), 1), 30), today = C.todayEpoch();
      return JSON.stringify(d.txns.filter((x) => x.epochDay >= today - 45).sort((p, q) => q.epochDay - p.epochDay || q.createdAt - p.createdAt).slice(0, lim)
        .map((x) => ({ id: x.id, date: C.isoOf(x.epochDay), type: x.type, amount: R.base(x), note: x.note, category: R.byId(d.categories, x.categoryId)?.name || '', tags: x.tags || [] })));
    }
    case 'tag_totals': {
      const rows = R.tagTotals();
      return rows.length ? JSON.stringify(rows.map((r) => ({ tag: r.name, spent: Math.round(r.spent), earned: Math.round(r.earned), count: r.count, by_category: r.cats }))) : 'No tags yet';
    }
    case 'list_commitments': return JSON.stringify({
      bills: d.bills.map((b) => ({ name: b.name, amount: b.amount, next_due: C.isoOf(b.nextDue) })),
      installments: d.installments.map((i) => ({ name: i.name, amount: i.amount, paid: i.paid, total: i.total })),
      circles: d.circles.map((c) => ({ name: c.name, share: c.share, paid: c.paid, months: c.months, my_turn: c.myTurn, payout_received: c.payoutReceived })),
      loans: d.loans.filter((l) => !l.closed).map((l) => ({ person: l.person, direction: l.direction, remaining: R.remaining(l), due: l.dueDay != null ? C.isoOf(l.dueDay) : '' })),
    });
    case 'can_afford': {
      const price = toNum(a.price); if (!(price > 0)) return 'Missing price';
      const dd = R.planData(), s = R.S(), b = dd.home.budget;
      const r = C.canAfford(price, b.left, dd.home.free, s.goalAmount, s.goalSaved, s.savingsPerMonth || 0);
      return `Verdict ${r.verdict} (YES fits, TIGHT fits the month but takes from reserved money, NO does not fit this month). Price ${money(price)}; available to month end ${money(r.leftBefore)} -> ${money(r.leftAfter)}; free ${money(r.freeBefore)} -> ${money(r.freeAfter)}; shortfall ${money(r.shortfall)}; days left ${b.daysLeft}${r.goalDelayMonths ? `; the savings goal moves back ${r.goalDelayMonths} months if the shortfall comes from savings` : ''}`;
    }
    case 'remember': cfg.addNote(str(a, 'note')); return 'Saved.';
    case 'pay_installment': { const i = byName(d.installments, str(a, 'name')); if (!i) return 'No installment with that name'; R.payInstallment(i); return `Marked ${i.name} paid`; }
    case 'pay_bill': { const b = byName(d.bills, str(a, 'name')); if (!b) return 'No bill with that name'; R.payBill(b); return `Marked ${b.name} paid`; }
    case 'pay_circle_share': { const c = byName(d.circles, str(a, 'name')); if (!c) return "No gam'eya with that name"; R.payCircle(c); return `Marked the share of ${c.name} paid`; }
    case 'receive_circle_payout': { const c = byName(d.circles, str(a, 'name')); if (!c) return "No gam'eya with that name"; R.receivePayout(c); return `Marked the payout of ${c.name} collected`; }
    case 'add_circle': {
      const share = toNum(a.share), months = Math.trunc(toNum(a.months)), first = C.fromIso(str(a, 'first_due'));
      if (!(share > 0) || !(months > 0) || first == null) return 'Missing share, months or first_due';
      R.saveCircle({ name: str(a, 'name'), share, months, myTurn: Math.min(Math.max(Math.trunc(toNum(a.my_turn) || 1), 1), months), paid: 0, firstDue: first, payoutReceived: false, walletId: null, remindDays: 1 });
      return "Gam'eya saved";
    }
    case 'update_transaction': {
      const t = R.byId(d.txns, toNum(a.id)); if (!t) return 'No transaction with that id';
      const u = { ...t };
      if (toNum(a.amount) > 0) u.amount = toNum(a.amount);
      if (str(a, 'note')) u.note = str(a, 'note');
      const c = categoryId(str(a, 'category'), t.type); if (c) u.categoryId = c;
      if (a.tags != null) u.tags = tagsOf(a);
      R.saveTxn(u); return 'Updated';
    }
    case 'delete_transaction': { const t = R.byId(d.txns, toNum(a.id)); if (!t) return 'No transaction with that id'; R.deleteTxn(t); return 'Deleted'; }
    default: return 'Unknown tool';
  }
}

function systemPrompt() {
  const s = R.S(), cats = R.categories();
  return M.systemPrompt({
    today: C.isoOf(C.todayEpoch()), currency: s.baseCurrency,
    expense: cats.filter((c) => c.kind === 'EXPENSE' && !c.parentId).map((c) => c.name),
    income: cats.filter((c) => c.kind === 'INCOME').map((c) => c.name), notes: cfg.notes(),
  });
}

const RECEIPT_NOTE = '[A photo of a receipt is attached. Read the shop, the date and the total, and call propose_transactions with the expenses (one card per sensible category; if the items clearly belong to one category use one card). If the photo is unreadable or has no total, ask the user instead. Never guess an amount.]';

/** A receipt photo as a small JPEG (longest side 1280 px), base64. It goes only to Claude, with the user's own key. */
export async function encodePhoto(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8).split(',')[1];
}

/**
 * One chat. [review](items, warnings) shows editable cards and resolves with the cards as the user left them, or null when cancelled.
 * [confirm](text) resolves true/false for every other change. [show](role, text) draws a bubble.
 */
export function createSession({ review, confirm, show }) {
  let history = cfg.chat();
  const propose = async (args) => {
    const parsed = M.parseTransactions(args);
    if (parsed.error) return `Not valid (${parsed.error}). Every transaction needs type, amount_egp and date (YYYY-MM-DD). Fix it and call again, or ask the user.`;
    const now = Date.now();
    const recent = R.data.txns.filter((x) => now - x.createdAt <= M.DUPLICATE_WINDOW_MS && (x.type === 'EXPENSE' || x.type === 'INCOME')).map((x) => ({ type: x.type.toLowerCase(), amount: R.base(x), note: x.note, createdAt: x.createdAt }));
    const warnings = parsed.items.map((p) => { const d = M.duplicateOf(p, recent, now); return d ? `Looks like something you saved a moment ago (${d.note || 'same amount'}). Make sure it is not a duplicate.` : null; });
    const final = await review(parsed.items, warnings);
    if (!final) return 'The user cancelled. Nothing was saved.';
    try {
      const n = saveAll(final);
      show('done', `Saved ${n}`);
      return `Saved ${n}: ${final.map((p) => `${p.type} ${money(p.amount)} ${p.person || p.note}`.trim()).join('; ')}`;
    } catch (e) { return `Could not save: ${e.message || 'error'}`; }
  };
  return {
    history: () => history,
    reset: () => { history = []; cfg.clearChat(); },
    /** [image] is a receipt photo (JPEG, base64), never saved. [smart] uses the deeper-thinking model for this one message. [onCost](usd) gets the estimated cost. */
    async send(text, { image = null, smart = false, onCost = () => {} } = {}) {
      history.push(image ? { role: 'user', text: `${text}\n${RECEIPT_NOTE}`.trim(), image } : { role: 'user', text });
      let cost = 0;
      try {
        const system = systemPrompt();
        for (let round = 0; round < 6; round++) {
          const reply = await chat(system, history, TOOLS, smart ? M.SMART_MODEL : M.MODEL, (c) => { cost += c; });
          history.push({ role: 'assistant', text: reply.text, calls: reply.calls });
          if (reply.text) show('ai', reply.text);
          if (!reply.calls.length) return;
          const results = [];
          for (const c of reply.calls) {
            const tool = TOOLS.find((t) => t.name === c.name);
            let out;
            if (!tool) out = 'Unknown tool';
            else if (c.name === 'propose_transactions') out = await propose(c.args);
            else if (tool.write) {
              const what = describe(c.name, c.args);
              if (await confirm(what)) {
                try { out = run(c.name, c.args); } catch (e) { out = `Failed: ${e.message || 'error'}`; }
                show('done', what);
              } else out = 'The user said no. Nothing was saved.';
            } else { try { out = run(c.name, c.args); } catch (e) { out = `Failed: ${e.message || 'error'}`; } }
            results.push({ callId: c.id, name: c.name, content: out });
          }
          history.push({ role: 'results', results });
        }
      } finally {
        // The photo is never kept: not in memory, not in the saved chat.
        const i = history.findLastIndex((m) => m.role === 'user' && m.image);
        if (i >= 0) history[i] = { role: 'user', text: `${history[i].text.replace(RECEIPT_NOTE, '').trim() || '(receipt photo)'} [receipt photo]` };
        cfg.saveChat(history);
        onCost(cost);
      }
    },
  };
}

/** The saved chat as bubbles: only the words of the user and of Miqrish. */
export const savedBubbles = () => cfg.chat().flatMap((m) => (m.role === 'user' ? [['me', m.text]] : m.role === 'assistant' && m.text ? [['ai', m.text]] : []));

// ---------- Friday summary ----------

/** One short Friday summary in the user's language: how much was spent, the biggest category and one tip. Needs the user's own key. */
export async function weeklySummary(stats, arabic) {
  const system = `You are Miqrish (مِقرِش), a friendly money advisor inside the Pocketta app. Write the Friday summary in ${arabic ? 'short, simple Egyptian Arabic' : 'plain English'}. Exactly three short lines: 1) how much was spent in the last 7 days (compare with the 7 days before if given), 2) the biggest category, 3) one practical tip. No greeting, no markdown, no lists.`;
  const text = `Currency ${stats.currency}. Last 7 days: spent ${Math.round(stats.spent)}${stats.previous > 0 ? `, the 7 days before: ${Math.round(stats.previous)}` : ''}. Biggest category: ${stats.topCategory || 'none'}${stats.topAmount ? ` (${Math.round(stats.topAmount)})` : ''}. Free money this month: ${Math.round(stats.free)} (available to month end: ${Math.round(stats.available)}).`;
  const reply = await chat(system, [{ role: 'user', text }], []);
  return reply.text.trim();
}
