// Miqrish on the web: one chat, one key, cards that save only after confirm. Claude is faked (no network).
// Run: node tests/web/ai-session.test.mjs
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
const SECRET = 'sk-ant-api03-TEST-SECRET-KEY-1234567890';
// An older version saved the key per company; it must still be found, and be dropped on the next write.
mem.set('pocketta-ai', JSON.stringify({ provider: 'GEMINI', keys: { CLAUDE: SECRET, GEMINI: 'g-key' }, models: { CLAUDE: 'x' }, notes: ['كشري = أكل'] }));

const R = await import('../../web/js/store.js');
const C = await import('../../web/js/core.js');
const AI = await import('../../web/js/ai.js');
const M = await import('../../web/js/miqrish.js');

assert.equal(AI.cfg.key(), SECRET, 'the old Claude key is still found');
assert.deepEqual(AI.cfg.notes(), [{ t: 'كشري = أكل', d: 0 }], 'old string notes are read');
AI.cfg.addNote('بيحب الرد قصير');
const stored = JSON.parse(mem.get('pocketta-ai'));
assert.ok(!('provider' in stored) && !('models' in stored) && !('keys' in stored), 'old provider, model and per-company keys are dropped');
assert.equal(stored.key, undefined, 'the key is only dropped when it is not copied: re-save it');
AI.cfg.setKey(SECRET);
assert.equal(JSON.parse(mem.get('pocketta-ai')).key, SECRET);

// ---- a scripted Claude ----
const sent = [];
let script = [];
const answer = (content, { model = M.MODEL, usage = { input_tokens: 100, output_tokens: 20, cache_creation_input_tokens: 2000, cache_read_input_tokens: 0 } } = {}) => ({ model, content, usage });
globalThis.fetch = async (url, init) => {
  sent.push({ url, init, body: JSON.parse(init.body) });
  const next = script.shift();
  if (next.status) return { ok: false, status: next.status, json: async () => ({}) };
  return { ok: true, status: 200, json: async () => next };
};
const call = (id, name, input) => ({ type: 'tool_use', id, name, input });
const coffee = { type: 'expense', amount_egp: 60, category: 'أكل', date: C.isoOf(C.todayEpoch()), note: 'كشري' };

const shown = [], cards = [];
const make = (reviewFn) => AI.createSession({ review: reviewFn, confirm: async () => true, show: (r, t) => shown.push([r, t]) });

// 1) The user edits the amount, then confirms: the EDITED card is saved, once.
const before = R.data.txns.length;
script = [answer([call('t1', 'propose_transactions', { transactions: [coffee] })]), answer([{ type: 'text', text: 'تمام' }])];
let s = make(async (items, warnings) => { cards.push({ items: JSON.parse(JSON.stringify(items)), warnings }); return items.map((p) => ({ ...p, amount: 75.5 })); });
await s.send('كشري ٦٠');
assert.equal(sent[0].url, 'https://api.anthropic.com/v1/messages');
assert.equal(sent[0].init.headers['x-api-key'], SECRET);
assert.equal(sent[0].init.redirect, 'error');
assert.equal(sent[0].body.model, 'claude-haiku-5-5');
assert.equal(sent[0].body.messages[0].content[0].text, 'كشري ٦٠', 'the message is sent exactly as typed');
assert.ok(!JSON.stringify(sent[0].body.messages).includes('today='), 'no today= in front of the message');
assert.ok(sent[0].body.system[0].text.includes(`Today is ${C.isoOf(C.todayEpoch())}`), 'the date is in the instructions');
assert.ok(sent[0].body.system[0].text.includes('كشري = أكل') && sent[0].body.system[0].text.includes('بيحب الرد قصير'), 'notes are in the instructions');
assert.deepEqual(sent[0].body.tools.map((t) => t.name).sort(), ['add_circle', 'can_afford', 'delete_transaction', 'get_summary', 'list_commitments', 'list_recent', 'pay_bill', 'pay_circle_share', 'pay_installment', 'propose_transactions', 'receive_circle_payout', 'remember', 'spent_by_category', 'tag_totals', 'update_transaction']);
assert.equal(cards.length, 1);
assert.equal(R.data.txns.length, before + 1, 'saved once, after confirm');
const saved = R.data.txns.at(-1);
assert.equal(saved.amount, 75.5, 'the edited amount, not the 60 from the model');
assert.equal(saved.type, 'EXPENSE');
assert.ok(shown.some(([r, t]) => r === 'done' && t.startsWith('Saved ')));
assert.deepEqual(shown.at(-1), ['ai', 'تمام']);
// the result sent back to the model tells it what was saved
assert.ok(sent[1].body.messages.at(-1).content[0].content.startsWith('Saved 1'));

// 2) A same-amount expense a moment later is flagged as a possible duplicate.
script = [answer([call('t2', 'propose_transactions', { transactions: [{ ...coffee, amount_egp: 75.5 }] })]), answer([{ type: 'text', text: 'ok' }])];
s = make(async (items, warnings) => { cards.push({ items, warnings }); return null; });
const n2 = R.data.txns.length;
await s.send('كشري ٧٥٫٥');
assert.ok(cards.at(-1).warnings[0], 'duplicate warning shown');
assert.equal(R.data.txns.length, n2, 'cancelled: nothing saved');
assert.ok(sent.at(-1).body.messages.at(-1).content[0].content.startsWith('The user cancelled'));

// 3) The model sends something invalid: nothing is shown, the model is told why.
script = [answer([call('t3', 'propose_transactions', { transactions: [{ type: 'expense', amount_egp: 0, date: coffee.date }] })]), answer([{ type: 'text', text: 'كام؟' }])];
let reviewed = 0;
s = make(async () => { reviewed++; return []; });
await s.send('اشتريت حاجة');
assert.equal(reviewed, 0);
assert.ok(sent.at(-1).body.messages.at(-1).content[0].content.startsWith('Not valid'));

// 4) A card that is invalid (loan without a person) cannot be saved, and nothing else is saved with it.
script = [answer([call('t4', 'propose_transactions', { transactions: [coffee, { type: 'loan_given', amount_egp: 5, date: coffee.date }] })]), answer([{ type: 'text', text: 'x' }])];
const n4 = R.data.txns.length;
s = make(async (items) => items);
await s.send('x');
assert.equal(R.data.txns.length, n4, 'one bad card: nothing saved');
assert.ok(sent.at(-1).body.messages.at(-1).content[0].content.startsWith('Could not save'));

// 5) A loan: lent money is saved as a loan with the person and due date.
script = [answer([call('t5', 'propose_transactions', { transactions: [{ type: 'loan_given', amount_egp: 500, person: 'باسم', date: coffee.date, due_date: C.isoOf(C.todayEpoch() + 10), note: 'سلفة' }] })]), answer([{ type: 'text', text: 'ok' }])];
s = make(async (items) => items);
await s.send('سلفت باسم ٥٠٠');
const loan = R.data.loans.at(-1);
assert.equal(loan.person, 'باسم'); assert.equal(loan.direction, 'LENT'); assert.equal(loan.amount, 500);
// ...and its repayment needs that open loan.
script = [answer([call('t6', 'propose_transactions', { transactions: [{ type: 'loan_repaid_received', amount_egp: 200, person: 'باسم', date: coffee.date }] })]), answer([{ type: 'text', text: 'ok' }])];
s = make(async (items) => { assert.equal(AI.problem(items[0]), null); return items; });
await s.send('باسم رجعلي ٢٠٠');
assert.equal(R.data.loans.at(-1).repaid, 200);
assert.ok(AI.problem({ type: 'loan_repaid_given', amount: 5, person: 'سامي', date: coffee.date, dueDate: null }), 'repaying a loan that does not exist is flagged');

// 6) remember: saves a note and shows it.
script = [answer([call('t7', 'remember', { note: 'الفراخ = بقالة' })]), answer([{ type: 'text', text: 'ok' }])];
s = make(async () => null);
await s.send('الفراخ بقالة');
assert.ok(AI.cfg.notes().some((n) => n.t === 'الفراخ = بقالة' && n.d === C.todayEpoch()));

// 7) The chat is saved (words + tool calls), restored, and never contains the key.
assert.ok(AI.cfg.chat().length > 4);
assert.ok(AI.savedBubbles().some(([r, t]) => r === 'me' && t === 'كشري ٦٠'));
assert.ok(!mem.get('pocketta-ai').includes('sk-ant') || mem.get('pocketta-ai').split(SECRET).length === 2, 'the key is stored once, never inside the chat');
assert.ok(!JSON.stringify(AI.cfg.chat()).includes(SECRET));
AI.cfg.clearChat(); assert.deepEqual(AI.cfg.chat(), []);

// 8) Cost: usage is counted per month including cache tokens.
assert.ok(AI.monthRequests() >= 10);
assert.ok(AI.monthCost() > 0 && AI.monthCost() < 0.01, `cost ${AI.monthCost()}`);

// 9) Errors: a wrong model is thrown away (and still counted); HTTP errors are friendly and hold no key.
const requests = AI.monthRequests();
script = [answer([{ type: 'text', text: 'hi' }], { model: 'claude-sonnet-5-5' })];
await assert.rejects(() => make(async () => null).send('x'), (e) => e instanceof AI.WrongModelError);
assert.equal(AI.monthRequests(), requests + 1);
for (const [code, word] of [[401, 'key is not accepted'], [429, 'Too many requests'], [500, 'busy'], [400, 'balance']]) {
  script = [{ status: code }];
  await assert.rejects(() => make(async () => null).send('x'), (e) => e instanceof AI.AiError && e.friendly().includes(word) && !e.friendly().includes('sk-ant'));
}

// 9b) Deeper thinking: one message asks for the smart model, the next goes back to the everyday one; a photo is sent once and never saved.
script = [answer([{ type: 'text', text: 'deep' }], { model: M.SMART_MODEL })];
let costSeen = 0;
await make(async () => null).send('hard question', { smart: true, onCost: (c) => { costSeen = c; } });
assert.equal(sent.at(-1).body.model, M.SMART_MODEL);
assert.ok(costSeen > 0.005, `smart cost ${costSeen}`);
assert.ok(AI.cfg.usage().at(-1).s === true);
script = [answer([{ type: 'text', text: 'quick' }])];
await make(async () => null).send('easy question');
assert.equal(sent.at(-1).body.model, M.MODEL);
script = [answer([{ type: 'text', text: 'a smart answer from the wrong model' }], { model: M.MODEL })];
await assert.rejects(() => make(async () => null).send('x', { smart: true }), (e) => e instanceof AI.WrongModelError);
script = [answer([{ type: 'text', text: 'read it' }])];
const sess = make(async () => null);
await sess.send('', { image: 'QUJD' });
const imgMsg = sent.at(-1).body.messages.at(-1).content;
assert.equal(imgMsg[0].type, 'image'); assert.equal(imgMsg[0].source.data, 'QUJD'); assert.match(imgMsg[1].text, /receipt/);
assert.ok(!JSON.stringify(AI.cfg.chat()).includes('QUJD') && !JSON.stringify(sess.history()).includes('QUJD'), 'the photo is never kept');

// 10) The key test is tiny and pinned; a different model is refused.
script = [answer([{ type: 'text', text: 'h' }])];
await AI.testKey('sk-ant-NEW');
assert.deepEqual(Object.keys(sent.at(-1).body).sort(), ['max_tokens', 'messages', 'model']);
assert.equal(sent.at(-1).body.max_tokens, 1);
script = [answer([{ type: 'text', text: 'h' }], { model: 'claude-opus-5-5' })];
await assert.rejects(() => AI.testKey('sk-ant-NEW'), (e) => e instanceof AI.WrongModelError);

// 11) History trimming keeps pairs valid and old results short.
const long = [];
for (let i = 0; i < 10; i++) long.push({ role: 'user', text: `u${i}` }, { role: 'assistant', text: '', calls: [{ id: `c${i}`, name: 'list_recent', args: {} }] }, { role: 'results', results: [{ callId: `c${i}`, name: 'list_recent', content: 'x'.repeat(500) }] });
const t = AI.trimHistory(long);
assert.equal(t[0].role, 'user'); assert.equal(t.filter((m) => m.role === 'user').length, 8);
assert.ok(t.filter((m) => m.role === 'results').slice(0, -1).every((m) => m.results[0].content.length <= 301));
console.log('MIQRISH SESSION (web) PASS');
