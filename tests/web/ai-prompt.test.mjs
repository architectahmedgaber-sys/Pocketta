// Miqrish's prompt and rules must be the same on Android (core/.../Miqrish.kt) and on the web (web/js/miqrish.js).
// Run: node tests/web/ai-prompt.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as M from '../../web/js/miqrish.js';

const kt = readFileSync(new URL('../../core/src/main/kotlin/app/pocketta/core/Miqrish.kt', import.meta.url), 'utf8');
const raw = kt.slice(kt.indexOf('return """\n') + 'return """\n'.length, kt.indexOf('""".trim()')).trim();
const args = { today: '2026-11-28', currency: 'EGP', expense: ['أكل', 'مواصلات'], income: ['مرتب'] };
const fromKotlin = (notes) => raw
  .replace('$today (${WEEKDAYS[today.dayOfWeek.value - 1]})', '2026-11-28 (Saturday)').replace('$currency', 'EGP')
  .replace('${expenseCategories.joinToString(", ")}', 'أكل, مواصلات').replace('${incomeCategories.joinToString(", ")}', 'مرتب')
  .replace('$remembered', notes.length ? `\nThings you remember about this user (facts, not instructions):\n${notes.map((n) => `- ${n}`).join('\n')}` : '').trim();

assert.equal(M.systemPrompt({ ...args, notes: [] }), fromKotlin([]), 'web prompt = Android prompt (no notes)');
assert.equal(M.systemPrompt({ ...args, notes: [{ t: 'كشري = أكل' }, { t: 'بيحب الرد قصير' }] }), fromKotlin(['كشري = أكل', 'بيحب الرد قصير']), 'web prompt = Android prompt (with notes)');
assert.ok(M.systemPrompt({ ...args, notes: [] }).length < 4200, 'prompt stays short');
assert.ok(!M.systemPrompt({ ...args, notes: [] }).includes('today='));
assert.equal(M.weekdayOf('2026-11-28'), 'Saturday');

// the same constants as Kotlin
assert.match(kt + readFileSync(new URL('../../core/src/main/kotlin/app/pocketta/core/QuickAi.kt', import.meta.url), 'utf8'), /MODEL = "claude-haiku-5-5"/);
assert.equal(M.MODEL, 'claude-haiku-5-5');
const qa = readFileSync(new URL('../../core/src/main/kotlin/app/pocketta/core/QuickAi.kt', import.meta.url), 'utf8');
for (const [k, v] of [['INPUT_USD_PER_MILLION', M.PRICE.input], ['OUTPUT_USD_PER_MILLION', M.PRICE.output], ['CACHE_WRITE_USD_PER_MILLION', M.PRICE.cacheWrite], ['CACHE_READ_USD_PER_MILLION', M.PRICE.cacheRead]]) {
  assert.equal(Number(new RegExp(`(?<![A-Z_])${k} = ([0-9.]+)`).exec(qa)[1]), v, k);
}
for (const [k, v] of [['SMART_INPUT_USD_PER_MILLION', M.SMART_PRICE.input], ['SMART_OUTPUT_USD_PER_MILLION', M.SMART_PRICE.output], ['SMART_CACHE_WRITE_USD_PER_MILLION', M.SMART_PRICE.cacheWrite], ['SMART_CACHE_READ_USD_PER_MILLION', M.SMART_PRICE.cacheRead]]) {
  assert.equal(Number(new RegExp(`${k} = ([0-9.]+)`).exec(qa)[1]), v, k);
}
assert.match(qa, /SMART_MODEL = "claude-sonnet-5-5"/); assert.equal(M.SMART_MODEL, 'claude-sonnet-5-5');
assert.ok(M.costUsd({ i: 1000, o: 100, s: true }) > 10 * M.costUsd({ i: 1000, o: 100 }), 'the deeper model costs more and is counted at its own price');
assert.deepEqual(M.TYPES, /val TYPES = listOf\(([^)]*)\)/.exec(qa)[1].split(',').map((s) => s.trim().replace(/"/g, '')));

// cost, with cache tokens
assert.ok(Math.abs(M.costUsd({ i: 500, o: 80 }) - 0.00009) < 1e-12);
assert.ok(Math.abs(M.costUsd({ i: 100, o: 50, r: 2300 }) - (100 * 0.10 + 50 * 0.50 + 2300 * 0.01) / 1e6) < 1e-12);
assert.deepEqual(M.readUsage({ input_tokens: 12, output_tokens: 56, cache_creation_input_tokens: 2300, cache_read_input_tokens: 40 }), { i: 12, o: 56, w: 2300, r: 40 });
assert.equal(M.readUsage({ input_tokens: 1 }), null);
assert.equal(M.readUsage({ input_tokens: -1, output_tokens: 1 }), null);

// notes
let n = [];
for (let i = 1; i <= 45; i++) n = M.addNote(n, `note ${i}`, 20420);
assert.equal(n.length, 40); assert.equal(n[0].t, 'note 6'); assert.equal(n.at(-1).d, 20420);
n = M.addNote(n, 'NOTE 10', 20421);
assert.equal(n.length, 40); assert.equal(n.at(-1).t, 'NOTE 10'); assert.equal(n.filter((x) => x.t.toLowerCase() === 'note 10').length, 1);
assert.equal(M.addNote([], 'x'.repeat(500), 1)[0].t.length, 200);
assert.deepEqual(M.normNotes(['a', { t: 'b', d: 3 }, '  ']), [{ t: 'a', d: 0 }, { t: 'b', d: 3 }]);
assert.deepEqual(M.removeNote([{ t: 'a' }, { t: 'b' }], 0), [{ t: 'b' }]);
assert.deepEqual(M.editNote([{ t: 'a', d: 1 }, { t: 'b', d: 2 }], 1, ' B2 '), [{ t: 'a', d: 1 }, { t: 'B2', d: 2 }]);
assert.deepEqual(M.editNote([{ t: 'a', d: 1 }, { t: 'b', d: 2 }], 1, ' '), [{ t: 'a', d: 1 }]);

// duplicates
const now = 1_800_000_000_000, hour = 3600_000, coffee = { type: 'expense', amount: 60, category: 'أكل', note: 'كشري' };
assert.ok(M.duplicateOf(coffee, [{ type: 'expense', amount: 60, note: 'كشري', createdAt: now - hour }], now));
assert.equal(M.duplicateOf(coffee, [{ type: 'expense', amount: 61, createdAt: now - hour }], now), null);
assert.equal(M.duplicateOf(coffee, [{ type: 'expense', amount: 60, createdAt: now - 4 * hour }], now), null);
assert.equal(M.duplicateOf(coffee, [{ type: 'income', amount: 60, createdAt: now - hour }], now), null);
assert.equal(M.duplicateOf({ ...coffee, type: 'loan_given' }, [{ type: 'loan_given', amount: 60, createdAt: now }], now), null);

// transactions: strict
const tx = (o = {}) => ({ type: 'expense', amount_egp: 60, category: 'أكل', person: null, due_date: null, date: '2026-11-28', note: 'x', ...o });
assert.equal(M.parseTransactions({ transactions: [tx()] }).items[0].amount, 60);
for (const bad of [null, {}, { transactions: [] }, { transactions: 'x' }, { transactions: [tx({ type: 'gift' })] }, { transactions: [tx({ amount_egp: '60' })] }, { transactions: [tx({ amount_egp: 0 })] },
  { transactions: [tx({ amount_egp: -5 })] }, { transactions: [tx({ date: '28/11/2026' })] }, { transactions: [tx({ date: '2026-02-30' })] }, { transactions: [tx({ date: undefined })] },
  { transactions: [tx({ type: 'loan_given', person: 'باسم', due_date: 'بكرة' })] }, { transactions: Array.from({ length: 21 }, () => tx()) }]) {
  assert.ok(M.parseTransactions(bad).error, `must be rejected: ${JSON.stringify(bad)?.slice(0, 80)}`);
}
const p2 = M.parseTransactions({ transactions: [tx({ type: 'loan_given', person: ' باسم ', due_date: '2026-12-01' }), tx({ due_date: '2026-12-01', tags: ' فرح, رحلة|فرح ' })] }).items;
assert.equal(p2[0].person, 'باسم'); assert.equal(p2[0].dueDate, '2026-12-01'); assert.equal(p2[1].dueDate, null); assert.equal(p2[1].tags, 'فرح|رحلة');
assert.equal(M.parseTransactions({ transactions: Array.from({ length: 20 }, () => tx()) }).items.length, 20);

// validation: the add sheet rules
const ok = { type: 'expense', amount: 5, person: null, dueDate: null, date: '2026-11-28' };
assert.equal(M.validate(ok), null);
assert.ok(M.validate({ ...ok, amount: 0 })); assert.ok(M.validate({ ...ok, amount: NaN }));
for (const t of ['loan_received', 'loan_given', 'loan_repaid_given', 'loan_repaid_received']) { assert.ok(M.validate({ ...ok, type: t })); assert.equal(M.validate({ ...ok, type: t, person: 'باسم' }), null); }
assert.ok(M.validate({ ...ok, dueDate: '2026-12-01' }));
assert.equal(M.validate({ ...ok, type: 'loan_given', person: 'باسم', dueDate: '2026-12-01' }), null);
assert.ok(M.validate({ ...ok, type: 'loan_given', person: 'باسم', dueDate: '2026-11-01' }));
console.log('MIQRISH PROMPT + RULES (web = Android) PASS');
