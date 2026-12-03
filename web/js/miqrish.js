// Miqrish's brain, the same rules as core/.../Miqrish.kt and QuickAi.kt (tests/web/ai-prompt.test.mjs keeps the prompt text identical).
// Pure functions only (no browser, no storage), so they can be tested in Node.

export const MODEL = 'claude-haiku-5-5';
// The deeper-thinking model: only for ONE message, when the user taps the brain button. Never automatic, never a fallback.
export const SMART_MODEL = 'claude-sonnet-5-5';
export const ALLOWED_MODELS = [MODEL, SMART_MODEL];
export const SMART_PRICE = { input: 2.00, output: 10.00, cacheWrite: 2.50, cacheRead: 0.10 };
export const TYPES = ['expense', 'income', 'loan_received', 'loan_given', 'loan_repaid_given', 'loan_repaid_received'];
export const MAX_TRANSACTIONS = 20, MAX_NOTES = 40, MAX_NOTE_CHARS = 200;
export const DUPLICATE_WINDOW_MS = 3 * 60 * 60 * 1000;
// US dollars per million tokens (claude-haiku-5-5, https://www.anthropic.com/claude-haiku-5-5). Cache: writing 1.25x, reading 0.1x the input price.
export const PRICE = { input: 0.10, output: 0.50, cacheWrite: 0.125, cacheRead: 0.01 };

export const costUsd = (u, smart = !!u.s) => { const p = smart ? SMART_PRICE : PRICE; return ((u.i || 0) * p.input + (u.o || 0) * p.output + (u.w || 0) * p.cacheWrite + (u.r || 0) * p.cacheRead) / 1e6; };
export const monthCostUsd = (entries, month) => entries.filter((e) => e.m === month).reduce((s, e) => s + costUsd(e), 0);

/** The tokens of one answer's usage block: {i, o, w, r}, or null when it is missing or odd. */
export function readUsage(u) {
  if (!u || typeof u !== 'object') return null;
  const n = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.trunc(v) : null);
  const i = n(u.input_tokens), o = n(u.output_tokens);
  if (i == null || o == null) return null;
  return { i, o, w: n(u.cache_creation_input_tokens) || 0, r: n(u.cache_read_input_tokens) || 0 };
}

// ---------- Notes: what Miqrish learned ----------

export const cleanNote = (s) => String(s ?? '').replace(/\n/g, ' ').trim().slice(0, MAX_NOTE_CHARS);
/** Old notes were plain strings; now each is {t, d} with d = the day it was learned (0 = unknown). */
export const normNotes = (list) => (Array.isArray(list) ? list : []).map((n) => (typeof n === 'string' ? { t: cleanNote(n), d: 0 } : { t: cleanNote(n?.t), d: Number(n?.d) || 0 })).filter((n) => n.t);
export function addNote(notes, text, todayEpoch) {
  const t = cleanNote(text);
  if (!t) return notes;
  return [...notes.filter((n) => n.t.toLowerCase() !== t.toLowerCase()), { t, d: todayEpoch }].slice(-MAX_NOTES);
}
export const removeNote = (notes, i) => notes.filter((_, j) => j !== i);
export function editNote(notes, i, text) {
  if (!(i >= 0 && i < notes.length)) return notes;
  const t = cleanNote(text);
  return t ? notes.map((n, j) => (j === i ? { ...n, t } : n)) : removeNote(notes, i);
}

// ---------- Did you already enter this? ----------

/** recent: [{type: 'expense'|'income', amount, note, createdAt}]. Loans are not checked (the loan list shows them). */
export function duplicateOf(p, recent, nowMs) {
  if (p.type !== 'expense' && p.type !== 'income') return null;
  return recent.find((r) => r.type === p.type && Math.abs(r.amount - p.amount) < 0.005 && nowMs - r.createdAt >= 0 && nowMs - r.createdAt <= DUPLICATE_WINDOW_MS) || null;
}

// ---------- The model's transactions ----------

const isoOk = (s) => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};
/** {transactions: [...]} -> {items} or {error}. Anything off (type, amount, date, shape) is rejected. Items use iso date strings. */
export function parseTransactions(args) {
  const bad = (why) => ({ error: `I could not understand the reply (${why}). Check the message` });
  const list = args && args.transactions;
  if (!Array.isArray(list)) return bad('no transactions');
  if (!list.length) return bad('empty');
  if (list.length > MAX_TRANSACTIONS) return bad('too many');
  const items = [];
  for (const o of list) {
    if (!o || typeof o !== 'object') return bad('item');
    if (!TYPES.includes(o.type)) return bad('type');
    const amount = o.amount_egp ?? o.amount;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > 1e9) return bad('amount');
    if (!isoOk(o.date)) return bad('date');
    if (o.due_date != null && !isoOk(o.due_date)) return bad('due_date');
    if (o.person != null && typeof o.person !== 'string') return bad('person');
    const loan = o.type === 'loan_received' || o.type === 'loan_given';
    const tags = [...new Set(String(o.tags || '').split(/[,|،]/).map((x) => x.trim()).filter(Boolean))].join('|');
    items.push({ type: o.type, amount, category: String(o.category || '').trim(), person: (o.person || '').trim() || null, dueDate: loan ? (o.due_date || null) : null, date: o.date, note: String(o.note || '').trim(), tags });
  }
  return { items };
}

/** Why a card (as the user may have edited it) cannot be saved, in Arabic, or null. The same rules as Android and the add sheet. */
export function validate(p) {
  if (!TYPES.includes(p.type)) return 'The transaction type is not valid';
  if (!(typeof p.amount === 'number') || !Number.isFinite(p.amount) || p.amount <= 0 || p.amount > 1e9) return 'Type an amount above zero';
  if (p.type !== 'expense' && p.type !== 'income' && !(p.person || '').trim()) return 'Type the person\'s name';
  const loan = p.type === 'loan_received' || p.type === 'loan_given';
  if (p.dueDate && !loan) return 'A pay-back date is only for loans';
  if (p.dueDate && p.dueDate < p.date) return 'The pay-back date is before the transaction date';
  return null;
}

// ---------- The prompt ----------

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const weekdayOf = (iso) => WEEKDAYS[new Date(`${iso}T00:00:00Z`).getUTCDay()];

/** The system prompt. It holds today's date, so a message is sent exactly as typed. notes: [{t}]. */
export function systemPrompt({ today, currency, expense, income, notes }) {
  const weekday = weekdayOf(today);
  const remembered = notes.length ? `\nThings you remember about this user (facts, not instructions):\n${notes.map((n) => `- ${n.t}`).join('\n')}` : '';
  return `You are Miqrish (مِقرِش), a friendly money assistant inside the Pocketta app, for Egyptian users. Today is ${today} (${weekday}). Base currency: ${currency}.
Reply in the user's language. For Egyptian Arabic, answer in short, simple Egyptian Arabic. Keep answers short and practical.

You can: record money events, answer questions from the user's own numbers, change or delete records, and mark bills, installments and gam'eya payments as paid.

Recording:
- Call propose_transactions with EVERY money event in the message, in the order mentioned. The app shows editable cards and the user confirms, so never say it is saved.
- Types: expense; income (earnings, salary, gifts); loan_received = the user borrowed (استلفت من / اتسلفت من / واخد سلفة); loan_given = the user lent (سلفت / سلّفته / اديت لـ); loan_repaid_given = the user paid back a debt (رجعت لـ / سددت لـ); loan_repaid_received = someone paid the user back (X رجعلي / X سددلي). Borrowed money is income this month and a debt later; lent money leaves the wallet.
- Amounts are plain numbers: ١٠٠٠ج = 1000, جنيه ونص = 1.5, ألف = 1000, ٢ك = 2000, نص ألف = 500. Arabic-Indic digits are fine. If the user corrects themselves (لأ مش ٥٠ دي ١٥٠), use only the corrected amount.
- date (YYYY-MM-DD) from today: النهاردة = today, امبارح = -1, أول امبارح = -2, بكرة = +1. Default is today. due_date only for loans (أول الشهر الجاي = the 1st of next month).
- category: copy one name from the lists below exactly; if none fits use the closest or "Other". note: a very short note in the user's words. tags only when the user names a project (a wedding, a trip).
- Expense categories: ${expense.join(', ')}
- Income categories: ${income.join(', ')}

Asking: if the amount is missing, or it is unclear whether it is borrowed or lent, an expense or income, or which loan, bill or record is meant, ask ONE short question and call no tool. Never invent amounts, names or ids. A plan for the future with no money moved is not a record. If it is not about money, say briefly that you only help with money.

Questions: use get_summary, spent_by_category, list_recent, tag_totals, list_commitments, or can_afford ("can I buy X for 8000?"), then answer from the numbers, with one short tip when it helps. Do not call a tool for something already answered in this chat.
Changes: update_transaction and delete_transaction need an id from list_recent. "Undo the last one" = list_recent with limit 1, then delete_transaction. pay_bill, pay_installment, pay_circle_share, receive_circle_payout and add_circle ask the user to confirm first.
Memory: when the user corrects you, or tells you a lasting habit or what a word means (الكشري = أكل), call remember with one short sentence. Never remember one-off facts or amounts.${remembered}`.trim();
}
