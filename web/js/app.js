import * as C from './core.js';
import * as R from './store.js';
import { shareMonth } from './share.js';
import { startArabic, isArabic, tr } from './i18n.js';
import { PRIVACY } from './privacy.js';
import { COUNTRIES, OTHER_CURRENCIES, FLAGS, CURRENCY_AR, decimalsOf } from './countries.js';
import * as P from './plan.js';
import * as AI from './ai.js';
import * as Sync from './sync.js';
import * as X from './extras.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const VERSION = '1.40.0'; // overwritten from version.txt at publish time (pages.yml)

const ICON = {
  home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
  spend: 'M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z',
  bills: 'M9 11H7v2h2v-2zm4 0h-2v2h2v-2zm4 0h-2v2h2v-2zm2-7h-1V2h-2v2H8V2H6v2H5c-1.11 0-2 .9-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11z',
  owe: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  commit: 'M9 11H7v2h2v-2zm4 0h-2v2h2v-2zm4 0h-2v2h2v-2zm2-7h-1V2h-2v2H8V2H6v2H5c-1.11 0-2 .9-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11z',
  settings: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
  more: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z',
  add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
  del: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
  left: 'M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z',
  right: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
  share: 'M16 5l-1.42 1.42-1.59-1.59V16h-1.98V4.83L9.42 6.42 8 5l4-4 4 4zm4 5v11c0 1.1-.9 2-2 2H6a2 2 0 0 1-2-2V10c0-1.11.89-2 2-2h3v2H6v11h12V10h-3V8h3a2 2 0 0 1 2 2z',
};
// Thin line icons for the bar and the lists (emoji stay for categories only).
const LINE = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  spend: 'M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4',
  commit: 'M9 6h11 M9 12h11 M9 18h11 M3.5 6l1.5 1.5L7 5 M3.5 12l1.5 1.5L7 11 M3.5 18l1.5 1.5L7 17',
  assistant: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z M19 16v4 M17 18h4',
  more: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 11v6 M12 7.5v.5',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z M20 20l-4-4',
  wallet: 'M3 7a2 2 0 0 1 2-2h13v4 M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z M16 14.5h.5',
  tag: 'M3 12V4h8l10 10-8 8z M7.5 8v.5',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  chart: 'M4 20V4 M4 20h16 M8 16v-5 M13 16V8 M18 16v-8',
  bell: 'M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15z M10 21h4',
  cloud: 'M7 18a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17 8.5a4.75 4.75 0 0 1 0 9.5z',
  scale: 'M12 4v16 M7 20h10 M5 7h14 M5 7l-3 7a3 3 0 0 0 6 0z M19 7l-3 7a3 3 0 0 0 6 0z',
  coins: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M9 9.5c0-1 1-1.5 3-1.5s3 .5 3 1.5-1 1.5-3 1.5-3 .5-3 1.5 1 1.5 3 1.5 3-.5 3-1.5',
};
const licon = (n, size = 24) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${LINE[n]}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const icon = (n, size = 24) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${ICON[n]}" fill="currentColor"/></svg>`;

// Five tabs: Today, Month, Commitments, Miqrish, More. Adding is the green Add button on Today, Month and Commitments.
const TABS = [['home', 'Today'], ['spend', 'Month'], ['commit', 'Commitments'], ['assistant', 'Miqrish'], ['more', 'More']];
// Pages that draw their own top bar (so they are not wrapped in the usual page container).
const SELF_WRAPPED = new Set(['more', 'assistant']);

// ---------- UI state ----------

const ui = {
  stack: [{ r: 'home' }],
  spendOffset: 0, spendFilter: null, spendSearch: '', tlOpen: false, tlSort: 'new',
  commitTab: 0, catKind: 'EXPENSE',
  details: false, more: false, quickText: '', quickHint: false, quickSaved: null, heroShown: 0, hideGuide: false,
  conv: { amount: '1', from: 'USD', to: '' },
  plan: { price: '', months: '3', mode: 'ONCE', cat: null, pct: 20 },
  locked: false, hiddenAt: 0,
  hideInstall: false, updateReady: false,
  mp: { open: null },
  search: null,
  chat: { bubbles: [], busy: false, settings: null, draft: '', session: null, review: null, init: false, voice: '', msg: '', replacing: false, testing: false },
};
try { ui.hideInstall = localStorage.getItem('pocketta-hide-install') === '1'; ui.hideGuide = localStorage.getItem('pocketta-hide-guide') === '1'; } catch { /* private mode */ }
const cur = () => ui.stack[ui.stack.length - 1];
const isTab = (r) => TABS.some((t) => t[0] === r);
function go(r, params = {}) { ui.stack = isTab(r) ? [{ r }] : [...ui.stack, { r, ...params }]; render(); window.scrollTo(0, 0); }
function back() { ui.stack = ui.stack.length > 1 ? ui.stack.slice(0, -1) : [{ r: 'home' }]; render(); }

// ---------- Small pieces ----------

const money = (v) => C.short(v);
const base = () => R.S().baseCurrency;
const card = (inner, cls = '', attrs = '') => `<section class="card ${cls}" ${attrs}>${inner}</section>`;
const label = (t) => `<div class="label">${esc(t)}</div>`;
const pill = (t, tone = '') => `<span class="pill ${tone}">${esc(t)}</span>`;
const progress = (f, tone = '') => `<div class="bar"><i class="${tone}" style="width:${Math.max(0, Math.min(1, f)) * 100}%"></i></div>`;
const hue = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 360; };
/** First character of a name, whole (never half an emoji); an emoji at the start of a short name is shown as it is. */
function avatarText(s) {
  const t = String(s || '?').trim();
  if (!t) return '?';
  const first = Array.from(t)[0];
  if (/[\p{L}\p{N}]/u.test(first) || first.charCodeAt(0) < 0x80) return first.toUpperCase();
  const token = t.split(' ')[0];
  return token.length <= 12 ? token : first;
}
const initial = (s) => `<span class="avatar" style="--h:${hue(s)}">${esc(avatarText(s))}</span>`;
/** The icon the user chose for a category, if any. */
const catEmoji = (c) => (c && c.emoji ? c.emoji : '');
function row(title, sub, { icon: ic, act, data = '', trailing = '' } = {}) {
  return `<div class="row ${act ? 'tap' : ''}" ${act ? `data-act="${act}" ${data}` : ''}>
    ${ic != null ? initial(ic) : ''}
    <div class="row-main"><div class="row-title">${esc(title)}</div>${sub ? `<div class="row-sub">${esc(sub)}</div>` : ''}</div>
    ${trailing}</div>`;
}
const fab = (text, act, data = '') => `<button class="fab" data-act="${act}" ${data}>${icon('add')}<span>${esc(text)}</span></button>`;
function chips(group, options, selected, cls = '') {
  return `<div class="chips ${cls}" data-group="${group}">${options.map(([v, l]) =>
    `<button type="button" class="chip ${String(v) === String(selected) ? 'on' : ''}" data-act="chip" data-val="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
}
const chipVal = (root, group) => $(`[data-group="${group}"] .chip.on`, root)?.dataset.val ?? null;
const field = (name, lbl, value = '', { type = 'text', mode, suffix, ph = '' } = {}) =>
  `<label class="field"><span>${esc(lbl)}</span><div class="input-wrap"><input name="${name}" type="${type}" ${mode ? `inputmode="${mode}"` : ''} value="${esc(value)}" placeholder="${esc(ph)}" autocomplete="off">${suffix ? `<em>${esc(suffix)}</em>` : ''}</div></label>`;
const numField = (name, lbl, value, opts = {}) => field(name, lbl, value === 0 || value == null ? (opts.keepZero ? '0' : '') : String(value), { mode: opts.int ? 'numeric' : 'decimal', ...opts });
const dateField = (name, lbl, ed) => `<label class="field"><span>${esc(lbl)}</span><div class="input-wrap"><input name="${name}" type="date" value="${ed != null ? C.isoOf(ed) : ''}"></div></label>`;
const check = (name, lbl, on) => `<label class="check"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}><span>${esc(lbl)}</span></label>`;
const val = (root, name) => $(`[name="${name}"]`, root)?.value ?? '';
const num = (root, name) => C.parseNumber(val(root, name));
const checked = (root, name) => !!$(`[name="${name}"]`, root)?.checked;

function toast(msg, ms = 3200) {
  const t = $('#toast');
  t.classList.remove('act'); ui.undoFn = null;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('show'), ms);
}

/** "Saved · Undo" for 5 seconds, instead of asking "are you sure?". fn must put everything back. */
function toastUndo(msg, fn, ms = 5000) {
  const t = $('#toast');
  ui.undoFn = fn;
  t.innerHTML = `<span>${esc(msg)}</span> · <button class="toast-undo" data-act="toast-undo">Undo</button>`;
  t.classList.add('show', 'act');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.classList.remove('show', 'act'); ui.undoFn = null; }, ms);
}
/** Runs a payment and offers Undo for it. */
function payWithUndo(msg, fn) {
  const undo = R.trackPay(fn);
  if (undo.txnIds.length || undo.bills.length) toastUndo(msg, () => R.undoPayGroup(undo)); else toast(msg);
}

// ---------- Sheets (dialogs) ----------

function sheet({ title, body, saveLabel = 'Save', onSave, onDelete, deleteLabel = 'Delete', extra = '', onClose, onOpen }) {
  const el = document.createElement('div');
  el.className = 'scrim';
  el.innerHTML = `<div class="sheet" role="dialog" aria-label="${esc(title)}">
    <div class="grip"></div><h2>${esc(title)}</h2>
    <form class="sheet-body" onsubmit="return false">${body}</form>
    <div class="sheet-actions">
      ${onDelete ? `<button class="btn text danger" data-s="del">${esc(deleteLabel)}</button>` : ''}
      <span class="grow"></span>${extra}
      <button class="btn text" data-s="cancel">Cancel</button>
      ${onSave ? `<button class="btn filled" data-s="save">${esc(saveLabel)}</button>` : ''}
    </div></div>`;
  document.body.appendChild(el);
  document.body.classList.add('noscroll');
  requestAnimationFrame(() => el.classList.add('open'));
  if (onOpen) onOpen(el);
  const close = () => { el.classList.remove('open'); document.body.classList.remove('noscroll'); setTimeout(() => el.remove(), 200); if (onClose) onClose(); };
  el.addEventListener('click', (e) => {
    if (e.target === el) return close();
    const b = e.target.closest('[data-s]');
    if (!b) return;
    if (b.dataset.s === 'cancel') close();
    if (b.dataset.s === 'del') {
      if (b.dataset.armed) { onDelete(el); close(); } else { b.dataset.armed = '1'; b.textContent = 'Tap again to delete'; }
    }
    if (b.dataset.s === 'save') {
      const err = onSave(el);
      if (typeof err === 'string') toast(err); else close();
    }
  });
  return { el, close };
}
/** Delete absolutely everything: two steps. Step one lists what goes (and offers a backup), step two asks to type a word. */
function fullReset() {
  const ar = R.S().lang === 'AR';
  const word = ar ? 'امسح' : 'DELETE';
  const synced = Sync.signedIn();
  sheet({
    title: 'Start over?',
    body: `<p>This deletes everything on this phone:</p>
      <ul class="small"><li>Spending, income and wallets</li><li>Bills, installments, gam'eya and loans</li><li>Goals, piggy bank and tags</li><li>Miqrish notes</li>${synced ? '<li>Your cloud copy</li>' : ''}</ul>
      <p><b>This cannot be undone.</b> Your AI key and the look you chose stay.</p>
      <button type="button" class="btn tonal" data-act="backup">💾 Save a backup first</button>`,
    saveLabel: 'Continue',
    onSave: () => {
      setTimeout(() => sheet({
        title: 'Last check',
        body: `<p>Type <b>${esc(word)}</b> to confirm.</p><input id="reset-word" class="inp" autocomplete="off" autocapitalize="characters" placeholder="${esc(word)}">`,
        saveLabel: 'Delete everything',
        onSave: (el) => {
          const v = el.querySelector('#reset-word').value.trim();
          if (v.toUpperCase() !== 'DELETE' && v !== 'امسح') return 'Type the word exactly';
          (async () => {
            if (synced) { try { await Sync.deleteCloud(); } catch { /* offline: still sign out so the old data does not come back */ } Sync.signOut(); }
            AI.cfg.clearNotes(); AI.cfg.clearChat();
            R.wipe();
            try { for (const k of ['pocketta.icons', 'pocketta-safety-copy', 'pocketta-hide-install', 'pocketta-hide-guide']) localStorage.removeItem(k); } catch { /* fine */ }
            ui.chat = { bubbles: [], busy: false, settings: null, draft: '', session: null, review: null, init: false, voice: '', msg: '', replacing: false, testing: false };
            ui.hideInstall = false; ui.hideGuide = false;
            ui.stack = [{ r: 'home' }]; render(); toast('Everything was deleted');
          })();
        },
      }), 250);
    },
  });
}

function confirmSheet(title, text, yes, onYes) {
  sheet({ title, body: `<p>${esc(text)}</p>`, saveLabel: yes, onSave: () => { onYes(); } });
}

// ---------- 1.43: Start over with choices ----------

const FRESH_ROWS = [
  ['txns', 'Spending and income', 'Spending, income and old balances', 'Every record, the starting balance, corrections and month-end notes'],
  ['goals', 'Goals', 'Goals', ''],
  ['piggy', 'Piggy bank', 'Piggy bank', ''],
  ['gold', 'Gold', 'Gold', 'What you bought and saved'],
  ['reserves', 'Reserved money', 'Reserved money', 'Money you set aside by hand'],
  ['limits', 'Category limits', 'Category limits', 'The categories stay, only their monthly limits go'],
  ['history', 'Saved history', 'Saved history', 'Wealth history and saved prices'],
  ['installments', 'Installments', 'Installments', 'Kept with how many you have paid'],
  ['bills', 'Bills', 'Bills and subscriptions', ''],
  ['circles', "Gam'eya", "Gam'eya", ''],
  ['loans', 'Loans', 'Loans', 'Lent and borrowed money with its repayments'],
  ['salary', 'Salary setup', 'Salary and living cost setup', 'Salary, raises, savings per month, living cost'],
  ['notes', 'Miqrish notes', 'Miqrish notes and chat', ''],
];
function freshStartPage() {
  if (!ui.fresh) ui.fresh = { o: { ...R.FRESH_USUAL }, stage: 0 };
  const f = ui.fresh, o = f.o;
  const cur = base();
  if (f.stage === 1) {
    return topbar('Start over') + `<main class="page form">` +
      card(`<b>Done ✓</b><div class="small">A backup was saved before deleting.</div>`) +
      (o.txns ? card(label('Money you have this month') +
        `<label class="field"><span>Money you have now, before salary (0 if nothing)</span><div class="input-wrap"><input id="fresh-bal" inputmode="decimal" autocomplete="off"><span class="suffix">${esc(cur)}</span></div></label>
        <label class="check"><input type="checkbox" id="fresh-sal" checked><span><b>This month's salary has already arrived</b><div class="small">It is added on top of this money. Leave it unticked if it is still coming: it is then counted as expected.</div></span></label>
        ${label("This month's installments and bills")}
        <label class="check"><input type="radio" name="fresh-paid" value="2" checked><span><b>Paid</b><div class="small">They show in the month as paid, once, and come off the money.</div></span></label>
        <label class="check"><input type="radio" name="fresh-paid" value="0"><span><b>Not paid yet</b><div class="small">They come off what is left.</div></span></label>
        <button class="btn filled" data-act="fresh-bal-save">Save my balance</button>`) : '') +
      `<div class="row-flex"><button class="btn tonal" data-act="fresh-undo">Undo everything</button><button class="btn text" data-act="back">${o.txns ? 'Later' : 'Close'}</button></div></main>`;
  }
  const row = ([k, , title, sub]) => `<label class="check"><input type="checkbox" data-act="fresh-tick" data-k="${k}" ${o[k] ? 'checked' : ''}>
    <span><b>${esc(title)}</b><div class="small ${o[k] ? 'danger-t' : ''}">${o[k] ? 'Will be deleted' : 'Stays'}${sub ? ' · ' + esc(sub) : ''}</div></span></label>`;
  const R_ = (k) => FRESH_ROWS.find((r) => r[0] === k);
  return topbar('Start over') + `<main class="page form">
    <p>Tick what you want deleted. Whatever you leave unticked stays exactly as it is.</p>` +
    card(row(R_('txns')) + row(R_('goals')) + row(R_('piggy')) + row(R_('gold')) + row(R_('reserves')) + row(R_('limits')) + row(R_('history'))) +
    card(label('Commitments') + row(R_('installments')) + row(R_('bills')) + row(R_('circles')) + row(R_('loans'))) +
    card(row(R_('salary')) + row(R_('notes'))) +
    `<div class="small">Categories, tags, your AI key and the look you chose always stay. A backup is saved automatically first, and you can undo right after.</div>
    <button class="btn tonal" data-act="open" data-r="explainPage">Check my numbers first (deletes nothing)</button>
    <button class="btn filled danger" data-act="fresh-go" ${Object.values(o).some(Boolean) ? '' : 'disabled'}>Start over with these choices</button>
    <button class="btn tonal" data-act="fresh-fix">I already started over: fix this month's balance, salary and payments</button>
    <button class="btn text danger" data-act="fresh-full">Delete absolutely everything instead</button></main>`;
}

// ---------- Render ----------

function render() {
  const app = $('#app');
  if (ui.locked) { app.innerHTML = lockScreen(); $('#pin')?.focus(); return; }
  if (!R.S().onboarded) { app.innerHTML = onboarding(); return; }
  const c = cur();
  const pages = { freshStart: freshStartPage, home, spend, commit, more, add, income, tagsPage, tagDetail, catMonth, categories, currencyPage, settings, plan, layers: layersPage, trajectoryPage, reconcilePage, wealthPage, explainPage, piggyPage, goalsPage, monthPlanPage, reportPage, searchPage, assistant: assistantPage };
  const page = pages[c.r === 'currencies' ? 'currencyPage' : c.r] || home;
  if (isTab(c.r)) {
    const tabBtn = ([r, l]) => `<button class="tab ${c.r === r ? 'on' : ''}" data-act="tab" data-r="${r}"><span class="ti">${licon(r)}</span><span>${esc(l)}</span></button>`;
    app.innerHTML = (SELF_WRAPPED.has(c.r) ? page(c) : `<main class="page wide">${page(c)}</main>`) +
      `<nav class="tabs">${TABS.map(tabBtn).join('')}</nav>`;
  } else {
    app.innerHTML = page(c);
  }
  applyTheme();
  afterRender(c);
  updateBadge();
}

function topbar(title, actions = '') {
  return `<header class="topbar"><button class="icon-btn" data-act="back" aria-label="Back">${icon('back')}</button><h1>${esc(title)}</h1>${actions}</header>`;
}

// ---------- Today ----------

const CHART_COLORS = ['#17493A', '#C2571A', '#2B5FB0', '#8E3B8C', '#E8A33D', '#00687A', '#B3261E', '#6D7B74'];
const isDark = () => document.documentElement.dataset.theme === 'dark' || (document.documentElement.dataset.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
function applyTheme() {
  const t = R.S().theme;
  const el = document.documentElement;
  if (t === 'DARK') el.dataset.theme = 'dark'; else if (t === 'LIGHT') el.dataset.theme = 'light'; else delete el.dataset.theme;
  const dark = isDark();
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#0b100e' : '#17493a'));
}

const EXPLAIN = {"Free": "Available minus reserved. Spend it freely without touching your commitments or plans.", "Actual balance": "All the money you really have now in your wallets and accounts.", "Available": "What is left until the end of the month after the commitments you have not paid yet.", "Reserved": "Money kept apart for something coming (a trip, a gift, a month of orders). It comes off the free money until you really spend it."};
/** The salary card on Home: when the next salary is expected, and the "Salary arrived" button that starts the new month. Late = a gentle warning. */
function salaryArrivalCard() {
  const st = R.S();
  if (!st.onboarded || !(st.salary > 0)) return '';
  const w = R.salaryWatch();
  if (w.expected == null) return '';
  const late = w.late;
  const when = C.fmtDay(w.expected);
  if (late > 0) {
    return card(`<div class="row-flex"><div class="grow"><b>Your salary is ${late} ${late === 1 ? 'day' : 'days'} late</b><div class="small">This month keeps going until you press the button. It was expected on ${esc(when)}.</div></div>
      <button class="btn filled" data-act="salary-arrived">Salary arrived</button></div>`, 'warn');
  }
  return card(`<div class="row-flex"><div class="grow"><b>Next salary: ${esc(when)}</b><div class="small">Press when it reaches you. A new month starts then.</div></div>
    <button class="btn tonal" data-act="salary-arrived">Salary arrived</button></div>`, 'tonal');
}
/** "Salary arrived": the day (today, or an earlier day) and the amount. Saves the salary and starts the new month on that day. */
function salaryArrivedSheet() {
  const st = R.S(), today = C.todayEpoch();
  sheet({
    title: 'Salary arrived',
    body: `<p class="small">Spending before this day stays in the old month. From this day on it is the new month.</p>
      ${dateField('day', 'The day it arrived', today)}
      ${numField('amount', 'Amount', R.salaryFor(today) || st.salary || '', { suffix: st.baseCurrency })}`,
    saveLabel: 'Start the new month',
    onSave: (el) => {
      const day = C.fromIso(val(el, 'day')), amount = num(el, 'amount');
      if (day == null) return 'Pick the day';
      if (!(amount > 0)) return 'Type the salary amount';
      if (day > today) return 'The day can not be in the future';
      if (!R.salaryArrived(day, amount)) return 'Pick a day after this month started';
      toast('Done. A new month started');
      render();
    },
  });
}
function home() {
  R.ensureSalary();
  runAutoPost();
  const s = R.home();
  const b = s.budget;
  const cur = base();
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !navigator.standalone;
  let html = `<div class="head"><div class="grow"><h1 class="title">${C.fmtMonth(s.cycle.end)}</h1><div class="small">${b.daysLeft} days left in this month</div></div>
    <button class="icon-btn emoji" data-act="toggle-theme" aria-label="Night mode">${isDark() ? '☀️' : '🌙'}</button>
    <button class="icon-btn" data-act="open" data-r="more" aria-label="Settings and more">${icon('settings')}</button></div>`;
  if (ui.updateReady) {
    html += card(`<div class="row-flex"><div class="grow"><b>A new version of Pocketta is ready</b><div class="small">Tap Update to get it. Your data stays as it is.</div></div>
      <button class="btn filled" data-act="apply-update">Update</button></div>`, 'tonal');
  }
  if (ios && !ui.hideInstall) {
    html += card(`<div class="row-flex"><div class="grow"><b>Put Pocketta on your home screen</b><div class="small">In Safari tap ${icon('share', 16)} Share, then <b>Add to Home Screen</b>. It then opens like an app and works offline.</div></div>
      <button class="btn text" data-act="hide-install">OK</button></div>`, 'tonal');
  }
  html += salaryArrivalCard();
  if (b.budget <= 0 && s.salaryExpected <= 0) {
    html += card(`<b>Add your salary to see your available and free money</b><div class="small">Tap here to set it</div>`, 'tap', 'data-act="open" data-r="income"');
  }
  // The one big number: what is free (available minus reserved). Under it the three numbers behind it; each opens a short explanation.
  const freeMode = b.budget > 0;
  const heroV = freeMode ? s.free : b.left;
  html += card(`<div class="row-flex"><div class="hero-t grow">${freeMode ? 'Free this month' : 'Available until the end of the month'}</div>${licon('info', 20)}</div>
    <div class="hero-n ${heroV < 0 ? 'over' : ''}"><span id="hero-amt" data-v="${heroV}">${money(heroV)}</span><span class="hero-c"> ${esc(cur)}</span></div>
    <div class="small hero-s">${freeMode ? 'Spend it without touching bills or reserved money' : `${b.daysLeft} days left · Income minus spending and commitments`}</div>`, 'hero green tap', 'data-act="explain" data-k="Free"');
  if (freeMode) {
    const actual = Object.values(R.balances()).reduce((x, v) => x + v, 0);
    const chip = (l, v, cls, k) => `<button class="numchip" data-act="explain" data-k="${k}"><span class="small">${esc(l)}</span><b class="${cls}">${money(v)}</b></button>`;
    html += `<div class="numchips">${chip('Actual balance', actual, 'good-t', 'Actual balance')}${chip('Reserved', s.reserved, 'warn-t', 'Reserved')}${chip('Available', b.left, '', 'Available')}</div>`;
  }
  if (b.budget > 0) html += freeBlock(s);
  if (R.S().gentleAlerts !== false) {
    if (s.pace) html += paceCard(s.pace);
    if (s.leak) html += leakCard(s.leak);
    html += suggestionCards();
  }
  html += forecastCard(s);
  html += `<div class="mini3 two">${card(`<span class="small">Income</span><b>${money(s.income + s.salaryExpected)}</b>`)}${card(`<span class="small">Commitments</span><b>${money(b.committed)}</b>`)}</div>`;
  html += startGuide(s);
  if (s.upcoming.length) {
    const list = s.upcoming.slice(0, 3);
    ui.homeUpcoming = list;
    html += card(label('Coming up') + list.map((u, i) => {
      const late = u.due < s.today;
      const can = u.due <= s.today + 3;
      return `<div class="row-flex line"><div class="grow"><div class="ellipsis">${esc(u.title)}</div><div class="small ${late ? 'bad-t' : ''}">${late ? 'Late · ' : ''}${C.fmtDay(u.due)}</div></div>
        <b class="${u.incoming ? 'good-t' : ''}">${u.incoming ? '+' : ''}${money(u.amount)}</b>
        ${can ? `<button class="btn text" data-act="pay-up" data-i="${i}">${u.incoming ? 'Got it' : 'Paid'}</button>` : ''}</div>`;
    }).join('') + `<div class="small">Amounts in ${esc(cur)}</div>`);
  }
  // The last days of the month: this must not hide under "More".
  html += monthEndCard(s);
  const recent = R.data.txns.filter((t) => s.cycle.contains(t.epochDay)).sort((a, b2) => b2.epochDay - a.epochDay || b2.createdAt - a.createdAt).slice(0, 5);
  if (recent.length) html += card(`<div class="row-flex"><div class="grow">${label('Last transactions')}</div><button class="btn text" data-act="tab" data-r="spend">All ›</button></div>` + recent.map(txnRow).join(''));
  // Everything else lives below the fold.
  html += `<button class="btn text" data-act="toggle-more">${ui.more ? 'Hide extras' : 'More: insights, converter, goals, details'}</button>`;
  if (ui.more) {
    html += streakCard(s);
    html += quickCard();
    html += converterCard();
    html += planEntryCard();
    html += wealthEntry();
    html += gameyaCards(s);
    html += weekCard(s);
    html += limitCard(s);
    html += piggyAutoCard();
    html += goalCard();
    html += `<button class="btn text" data-act="toggle-details">${ui.details ? 'Hide details' : 'Show details (forecast, days, how it is calculated)'}</button>`;
  }
  if (ui.more && ui.details) {
    html += card(`<div class="row-flex"><div class="grow">${label('Month-end forecast')}<div class="mid">${money(b.forecastSpend)} ${esc(cur)}</div></div>
      ${b.forecastDiff >= 0 ? pill(`${money(b.forecastDiff)} under`, 'good') : pill(`${money(-b.forecastDiff)} over`, 'bad')}</div>`);
    if (s.days.length) html += card(label('This month, day by day') + dayBars(s));
    const line = (l, v, bold) => `<div class="kv ${bold ? 'bold' : ''}"><span>${esc(l)}</span><span>${v}</span></div>`;
    html += card(label('How the budget is made') +
      line('Income received', money(s.income)) +
      (s.salaryExpected > 0 ? line('Salary still coming', money(s.salaryExpected)) : '') +
      (s.setAside > 0 ? line('Set aside (yearly bills, savings)', '−' + money(s.setAside)) : '') +
      line('Spent so far', '−' + money(b.spent)) +
      line('Still to pay this month', '−' + money(b.committed)) +
      line('Left', money(b.left), true));
  }
  return html + '<div class="spacer"></div>' + fab('Add', 'open', 'data-r="add"');
}

function dayBars(s) {
  const days = s.days.slice(-31);
  const max = Math.max(...days.map((d) => d[1]), s.dayReference, 1);
  return `<div class="days">${days.map(([d, v]) => {
    // A heavy day (twice the usual one) is only shown in amber. There is no limit per day.
    const lv = v <= 0 ? 'empty' : (s.dayReference > 0 && v > s.dayReference * 2 ? 'near' : 'ok');
    const h = v <= 0 ? 4 : Math.max(4, (v / max) * 64);
    return `<i class="${lv}" style="height:${h}px" title="${C.fmtDay(d)}: ${money(v)}"></i>`;
  }).join('')}</div>`;
}

/** Type a sentence ("koshary 60", "yesterday taxi 85") or tap a repeated expense to log it in one step. */
function quickCard() {
  const sug = R.suggestions();
  const saved = ui.quickSaved && ui.quickSaved.until > Date.now() ? ui.quickSaved : null;
  return card(`${label('Quick add')}
    <div class="row-flex"><div class="input-wrap grow"><input id="qa" value="${esc(ui.quickText)}" placeholder="koshary 60  or  yesterday taxi 85" autocomplete="off" enterkeyhint="done"></div>
      <button class="btn filled" data-act="qa-add">Add</button></div>
    ${ui.quickHint ? `<div class="small bad-t">Type what you spent, with the amount</div>` : ''}
    ${saved ? `<div class="row-flex"><b class="grow good-t">✓ Saved ${esc(saved.text)}</b><button class="btn text" data-act="qa-undo">Undo</button></div>` : ''}
    ${sug.length && !saved ? `<div class="small">Your usual: tap to add, hold to remove</div><div class="chips">${sug.map((g, i) => `<button class="chip" data-act="qa-chip" data-i="${i}">${esc(g.note)} ${C.fmt(g.amount)}</button>`).join('')}</div>` : ''}`);
}
function quickAdd(note, amount, daysAgo) {
  const t = R.quickExpense(note, amount, daysAgo);
  const cat = R.byId(R.data.categories, t.categoryId)?.name ?? 'No category';
  const saved = { id: t.id, text: `${C.fmt(amount)} · ${cat}`, until: Date.now() + 7000 };
  ui.quickSaved = saved; ui.quickHint = false;
  setTimeout(() => { if (ui.quickSaved === saved) { ui.quickSaved = null; if (cur().r === 'home') render(); } }, 7000);
  try { navigator.vibrate && navigator.vibrate(15); } catch { /* no haptics */ }
  render();
  checkOverBudget();
}
function quickSubmit() {
  const q = C.parseIntent(ui.quickText);
  if (!(q.amount > 0)) { ui.quickHint = true; render(); return; }
  ui.quickText = '';
  // A loan is never saved from a sentence: the form opens with the repayment schedule first.
  if (q.kind === 'BORROWED' || q.kind === 'LENT') { render(); return newLoan({ dir: q.kind, person: q.person, amount: q.amount }); }
  if (q.kind === 'INCOME') {
    const cat = R.guessCategory(q.note, 'INCOME');
    if (!cat) { ui.quickText = ''; return go('add', { type: 'INCOME' }); }
    const t = R.saveTxn({ type: 'INCOME', amount: q.amount, categoryId: cat, note: q.note, epochDay: C.todayEpoch() - q.daysAgo });
    render();
    return toastUndo(`Saved ${C.fmt(q.amount)} income`, () => { const x = R.byId(R.data.txns, t.id); if (x) R.deleteTxn(x); });
  }
  quickAdd(q.note, q.amount, q.daysAgo);
}

// ----- Converter: money and gold, with today's rates -----

function convUnits() {
  const s = R.S();
  const out = [[base(), base(), 1]];
  const pref = ['USD', 'EUR', 'SAR', 'AED', 'KWD', 'GBP', 'QAR'];
  const codes = [...new Set([...pref, ...s.autoCurrencies, ...Object.keys(s.rates).sort(), ...Object.keys(s.onlineRates).sort()])]
    .filter((c) => c !== base() && (s.rates[c] || (s.autoRates && s.onlineRates[c])));
  for (const c of codes) out.push([c, c, R.rateOf(c)]);
  for (const k of ['24', '21', '18']) if (s.gold[k]) out.push([`GOLD${k}`, `Gold ${k}k (gram)`, s.gold[k]]);
  return out;
}
function fmtResult(v) {
  if (!v) return '0';
  if (v < 0.01) return v.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  if (v < 10) return v.toFixed(4).replace(/0+$/, '').replace(/\.$/, '');
  return C.fmt(v);
}
function convCompute() {
  const all = convUnits();
  const c = ui.conv;
  const from = all.find((u) => u[0] === c.from) || all.find((u) => u[0] === 'USD') || all[1] || all[0];
  const to = all.find((u) => u[0] === c.to) || all[0];
  const a = C.parseNumber(c.amount) || 0;
  return { all, from, to, result: to[2] > 0 ? a * from[2] / to[2] : 0, one: to[2] > 0 ? from[2] / to[2] : 0 };
}
function ratesStrip() {
  const s = R.S();
  const usd = s.rates.USD || s.onlineRates.USD, g21 = s.gold['21'];
  if (!usd && !g21) return '';
  const chip = (name, value, change) => {
    let ch = '';
    if (change != null) {
      const pct = Math.abs(change) * 100;
      ch = pct < 0.05 ? `<span class="muted">＝</span>` : change > 0 ? `<span class="good-t">▲ ${pct.toFixed(1)}%</span>` : `<span class="bad-t">▼ ${pct.toFixed(1)}%</span>`;
    }
    return `<div class="rate"><div class="small">${name}</div><div class="row-flex"><b class="mid">${C.fmt(value)}</b><span class="small">${ch}</span></div>${change != null ? `<div class="small tiny">vs yesterday</div>` : ''}</div>`;
  };
  return `<div class="rates">${usd ? chip('Dollar', usd, s.rates.USD ? null : R.rateChange('USD')) : ''}${g21 ? chip('Gold 21k', g21, R.goldChange('21')) : ''}</div>`;
}
function converterCard() {
  const { all, from, to, result, one } = convCompute();
  const sel = (id, cur) => `<select id="${id}" class="select">${all.map((u) => `<option value="${esc(u[0])}" ${u[0] === cur[0] ? 'selected' : ''}>${esc(u[1])}</option>`).join('')}</select>`;
  let html = `<div class="semi">Convert money and gold</div>` + ratesStrip();
  if (all.length < 2) return card(html + `<div class="small">Turn on today's rates in More → Currencies & gold, or add your own rate, to convert.</div>`);
  html += `<div class="two"><label class="field"><span>Amount</span><div class="input-wrap"><input id="conv-amt" inputmode="decimal" value="${esc(ui.conv.amount)}" autocomplete="off"></div></label>
      <label class="field"><span>From</span>${sel('conv-from', from)}</label></div>
    <div class="swap"><button class="btn tonal" data-act="conv-swap" aria-label="Swap">⇅</button></div>
    <div class="two"><div><div class="small">Result</div><div class="big" id="conv-out">${fmtResult(result)}</div></div><label class="field"><span>To</span>${sel('conv-to', to)}</label></div>
    <div class="small" id="conv-one">1 ${esc(from[1])} = ${fmtResult(one)} ${esc(to[1])}</div>
    ${R.S().ratesUpdated ? `<div class="small">Rates of ${esc(String(R.S().ratesUpdated).slice(0, 10))}</div>` : ''}`;
  return card(html);
}
function convRefresh() {
  const { from, to, result, one } = convCompute();
  const o = $('#conv-out'), n = $('#conv-one');
  if (o) o.textContent = fmtResult(result);
  if (n) n.textContent = `1 ${from[1]} = ${fmtResult(one)} ${to[1]}`;
}

/** On Friday and Saturday: how the last 7 days went, against the 7 before. */
function weekCard(s) {
  const wd = C.ymd(s.today).wd;
  if (wd !== 5 && wd !== 6) return '';
  const d = R.week(s.today, s.dayReference);
  if (d.spent <= 0) return '';
  let tag = '';
  if (d.previous > 0) {
    const pct = Math.trunc((d.spent - d.previous) / d.previous * 100);
    tag = pct > 0 ? pill(`▲ ${pct}% vs last week`, 'bad') : pct < 0 ? pill(`▼ ${-pct}% vs last week`, 'good') : pill('＝ vs last week');
  }
  const pct = d.previous > 0 ? Math.trunc((d.spent - d.previous) / d.previous * 100) : null;
  const [first, second] = C.weekSentences(d.spent, pct, d.topCategory, d.daysUnder, base());
  const wk = weekKey(s.today), saved = R.S().weeklyAi || {};
  const ai = saved.week === wk ? saved.text : '';
  if (!ai) maybeWeeklyAi(s, d, wk);
  const b = s.budget;
  const body = ai ? `<div class="pre">${esc(ai)}</div>`
    : ui.weeklyBusy ? `<div class="small">Miqrish is writing your summary...</div>`
    : `<div>${esc(first)}</div><div>${esc(second)}</div><div class="tipline">💡 ${esc(C.weeklyTip(d.spent, d.previous, d.topCategory, s.free, b.daysLeft))}</div>` +
      (AI.hasKey() ? '' : `<div class="small">Add your own key in Miqrish to get this written for you every Friday.</div>`);
  return card(`${label(ai ? 'Your week · from Miqrish' : 'Your week')}<div class="row-flex"><div class="big grow">${money(d.spent)} ${esc(base())}</div>${tag}</div>${body}`, 'tonal');
}
const weekKey = (today) => today - ((C.ymd(today).wd - 5 + 7) % 7);
/** Friday summary written by the user's own AI key, once per week. Without a key the card keeps the plain numbers. */
function maybeWeeklyAi(s, d, wk) {
  if (!AI.hasKey() || R.S().weeklyAiOn === false || ui.weeklyBusy || ui.weeklyFailed === wk) return;
  ui.weeklyBusy = true;
  AI.weeklySummary({ currency: base(), spent: d.spent, previous: d.previous, topCategory: d.topCategory, topAmount: d.topAmount, free: s.free, available: s.budget.left }, R.S().lang === 'AR')
    .then((text) => { if (text) { R.S().weeklyAi = { week: wk, text }; R.changed(); } else ui.weeklyFailed = wk; })
    .catch(() => { ui.weeklyFailed = wk; })
    .finally(() => { ui.weeklyBusy = false; if (cur().r === 'home') render(); });
}

/** The saving challenge: days in a row where the last 7 days stayed under the weekly share of the flexible money. */
function streakCard(s) {
  const k = s.streak;
  if (!k) return '';
  const frac = Math.min(Math.max(k.weekSpent / k.target, 0), 1);
  const head = k.days > 0 ? `🔥 ${k.days} ${k.days === 1 ? 'day' : 'days'} in a row` : 'Saving challenge';
  const sub = k.days > 0 ? `<span>Every day the last 7 days stayed under</span> <b>${money(k.target)} ${esc(base())}</b>` : `<span>Keep the last 7 days under</span> <b>${money(k.target)} ${esc(base())}</b> <span>to start a streak.</span>`;
  return card(`<div class="row-flex"><b class="grow">${head}</b>${k.best > k.days ? `<span class="small">best ${k.best}</span>` : ''}</div>
    <div class="small">${sub}</div>${progress(frac, k.weekSpent > k.target ? 'over' : '')}
    <div class="small">${k.weekLeft >= 0 ? `<b>${money(k.weekLeft)} ${esc(base())}</b> <span>left for this week</span>` : `<b>${money(-k.weekLeft)} ${esc(base())}</b> <span>over this week</span>`}</div>`);
}

/** A ring that fills as you save towards one goal (Umra, a car, a wedding...). */
function goalCard() {
  const s = R.S();
  if (!(s.goalAmount > 0)) return '';
  const frac = Math.max(0, Math.min(1, s.goalSaved / s.goalAmount));
  const r = 36, c = 2 * Math.PI * r;
  return card(`<div class="row-flex gap16"><div class="goal"><svg viewBox="0 0 84 84" width="84" height="84"><circle cx="42" cy="42" r="${r}" class="gt"/>
      <circle cx="42" cy="42" r="${r}" class="gr" style="stroke:${frac >= 1 ? 'var(--good)' : 'var(--primary)'}" stroke-dasharray="${frac * c} ${c}" transform="rotate(-90 42 42)"/></svg><b>${Math.floor(frac * 100)}%</b></div>
    <div class="grow">${label('Savings goal')}<div class="mid">${esc(s.goalName || 'Savings goal')}</div>
      <div class="small">${frac >= 1 ? 'Goal reached!' : `Saved ${money(s.goalSaved)} of ${money(s.goalAmount)}`}</div>
      <button class="btn text" data-act="goal-add">Add to goal</button></div></div>`);
}
/** A category went over its monthly limit. Nothing is shown while every category is under its limit. */
function limitCard(s) {
  const st = R.S();
  if (st.limitAlert === false || st.limitDismissed === String(s.cycle.start)) return '';
  const items = R.limitedCategorySpend(s.today).map((i) => ({ ...i, level: X.limitAlertLevel(i.spent, i.limit) }));
  const over = items.filter((i) => i.level === 100), near = items.filter((i) => i.level === 80);
  if (!over.length && !near.length) return '';
  const rowOf = (o, tone) => `<div class="row-flex line"><div class="grow"><b>${esc(o.name)}</b></div><span class="${tone}">${money(o.spent)} of ${money(o.limit)} ${esc(base())}</span></div>`;
  return card((over.length ? label('Over the limit') + over.map((o) => rowOf(o, 'bad-t')).join('') : '') +
    (near.length ? label('Close to the limit') + near.map((o) => rowOf(o, 'warn-t')).join('') : '') +
    `<div class="btns"><button class="btn text" data-act="limit-skip">OK</button></div>`, 'tonal');
}
/** Free money = available − reserved: the three numbers, the free money, and what is set apart by hand. */
function freeBlock(s) {
  const b = s.budget, cur = base();
  const cell = (l, v, cls = '') => `<div class="eq-c ${cls}"><span>${esc(l)}</span><b>${money(v)}</b></div>`;
  const rows = s.reserves.filter((v) => !v.reserve.done).map((v) => {
    const r = v.reserve, emoji = v.categoryName ? catEmojiFor(v.categoryName) : '📌';
    const sub = v.matched > 0 && r.gradual ? `Spent ${money(v.matched)} · taken off little by little`
      : v.matched > 0 ? `Spent ${money(v.matched)} of ${money(r.amount)}`
      : r.gradual ? 'Spent 0 · taken off little by little' : r.dueDay != null ? `Expected ${C.fmtDay(r.dueDay)}` : 'Set apart';
    return `<div class="row-flex line tap" data-act="edit-reserve" data-id="${r.id}"><div class="grow"><div class="ellipsis">${esc(emoji + ' ' + r.name)}</div><div class="small">${esc(sub)}</div>${r.gradual && r.amount > 0 ? progress(v.matched / r.amount, 'warn') : ''}</div><b class="warn-t">${money(v.remaining)}</b></div>`;
  }).join('');
  const household = s.householdLeft > 0 ? `<div class="row-flex line"><div class="grow"><div class="ellipsis">🛒 Household shopping</div><div class="small">Groceries use it first · taken off little by little</div></div><b class="warn-t">${money(s.householdLeft)}</b></div>` : '';
  return card(`<div class="row-flex"><div class="grow">${label('Reserved for what is coming')}</div><button class="btn text" data-act="add-reserve">+ Add</button></div>` +
      (household + rows || `<div class="small">Money you set apart for a trip, a gift or a month of orders. It comes off the free money until you really spend it.</div>`));
}
const catEmojiFor = (name) => { const c = R.data.categories.find((x) => x.name === name); return (c && c.emoji) || '📌'; };
function paceCard(a) {
  return card(`<div class="row-flex"><div class="grow"><b>🌤️ A glimpse of your spending pace</b><div class="pad-t">You spent ${a.percent}% of your essential and optional money in the first ${a.days} days of the month.</div></div><button class="btn text" data-act="close-alert" data-k="pace" aria-label="Close">✕</button></div>
    ${progress(a.percent / 100)}<div class="row-flex"><span class="small grow">Spent ${money(a.spent)}</span><span class="small">of ${money(a.total)}</span></div>
    <div class="small">The first week is often higher than the rest of the month. This is only a heads-up so you see the picture.</div>
    <button class="btn tonal wide" data-act="open" data-r="layers">See the details</button>`, 'tonal pace');
}
function leakCard(l) {
  const cur = base();
  return card(`<div class="row-flex"><div class="grow"><b>💧 Small spending that adds up</b><div class="pad-t">${esc(l.groups.map((g) => g.name).join(' and '))} this month came to ${money(l.total)} ${esc(cur)}, close to ${esc(l.versusName)}.</div></div><button class="btn text" data-act="close-alert" data-k="leak" aria-label="Close">✕</button></div>
    <div class="eq-row"><div class="eq-c"><span>${esc(l.groups.map((g) => g.name).join(' + '))}</span><b>${money(l.total)}</b></div><i>≈</i><div class="eq-c"><span>${esc(l.versusName)}</span><b>${money(l.versusAmount)}</b></div></div>
    <div class="small">${l.count} small purchases, each one hardly shows on its own.</div>
    ${l.groups.map((g) => `<div class="row-flex line"><span class="grow">${esc(catEmojiFor(g.name) + ' ' + g.name)}</span><span class="small">${g.count} times · ${money(g.total)}</span></div>`).join('')}
    <div class="small good-t">If you cut them by 20% you would save about ${money(l.saveAt20)} ${esc(cur)} a month. Only a suggestion, the choice is yours.</div>
    <button class="btn tonal wide" data-act="open" data-r="layers">See spending layers</button>`, 'tonal leak');
}
/** Add or edit money kept apart: amount, what for, a rough date, once or monthly, and a preview of the numbers. */
function reserveSheet(existing) {
  const s = R.home(), cats = R.reserveCategories(), cur = base();
  const old = existing ? (s.reserves.find((v) => v.reserve.id === existing.id)?.remaining || 0) : 0;
  const st = { cat: existing?.categoryId ?? null, gradual: !!existing?.gradual };
  const body = () => numField('amount', 'Amount', existing?.amount, { suffix: cur }) + label('What for?') +
    chips('rcat', cats.map((c) => [c.id, (c.emoji ? c.emoji + ' ' : '') + c.name]), st.cat) +
    field('name', 'Name', existing?.name || '') + dateField('due', 'Rough date (optional)', existing?.dueDay ?? null) +
    chips('rmode', [['once', 'One time'], ['gradual', 'Spent little by little, every month']], st.gradual ? 'gradual' : 'once') +
    `<div class="small" id="rpreview"></div><div class="small">When you really spend in that category, this turns into real spending by itself. It is never counted twice.</div>`;
  const preview = (el) => {
    const v = num(el, 'amount') || 0, after = Math.max(s.reserved - old + v, 0);
    $('#rpreview', el).textContent = `After setting it apart: Available ${money(s.budget.left)} · Reserved ${money(after)} · Free ${money(s.budget.left - after)}`;
  };
  sheet({
    title: existing?.id ? 'Edit what is set apart' : 'Set money apart for something coming', body: body(), saveLabel: 'Set it apart',
    onOpen: (el) => {
      preview(el);
      el.addEventListener('input', () => preview(el));
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.chip'); if (!b) return;
        const g = b.closest('[data-group]')?.dataset.group;
        if (g === 'rcat') {
          const id = +b.dataset.val; st.cat = st.cat === id ? null : id;
          el.querySelectorAll('[data-group="rcat"] .chip').forEach((x) => x.classList.toggle('on', st.cat != null && +x.dataset.val === st.cat));
          const c = cats.find((x) => x.id === st.cat), n = $('[name="name"]', el);
          if (!n.value || cats.some((x) => x.name === n.value)) n.value = c ? c.name : '';
        }
        if (g === 'rmode') { st.gradual = b.dataset.val === 'gradual'; el.querySelectorAll('[data-group="rmode"] .chip').forEach((x) => x.classList.toggle('on', x === b)); }
      });
    },
    onSave: (el) => {
      const v = num(el, 'amount'), name = val(el, 'name').trim();
      if (!(v > 0)) return 'Type an amount first';
      if (st.cat == null && !name) return 'Pick what it is for';
      const cat = cats.find((c) => c.id === st.cat);
      R.saveReserve({ ...(existing?.id ? { id: existing.id } : {}), name: name || cat?.name || 'Reserved', amount: v, categoryId: st.cat, dueDay: C.fromIso(val(el, 'due')) ?? null, gradual: st.gradual });
    },
    onDelete: existing?.id ? () => R.deleteReserve(existing.id) : null,
  });
}

// ---------- 1.35: spending path, matching a balance, suggestions ----------

/** Quiet suggestions on Today: an expense that looks exceptional, and spending that repeats. Nothing happens until you tap. */
function suggestionCards() {
  const cur = base();
  let html = '';
  const ex = R.exceptionalSuggestion();
  if (ex) {
    const t = ex.txn;
    html += card(`<b>🔶 This looks exceptional</b><div class="pad-t">${esc((t.note || 'Expense') + ' · ' + money(R.base(t)) + ' ' + cur)}</div>
      <div class="small">It is about ${Math.trunc(ex.times)} times your usual day. Marked exceptional, it still comes off your balance but is left out of your usual spending and the money-lasts guess.</div>
      <div class="btns"><button class="btn filled" data-act="exc-yes" data-id="${t.id}">Yes, exceptional</button><button class="btn tonal" data-act="exc-no" data-id="${t.id}">No, normal</button></div>`, 'tonal');
  }
  const sg = R.repeatSuggestions()[0];
  if (sg) {
    const bill = sg.kind === 'BILL';
    html += card(`<b>${bill ? '💡 This looks like a monthly bill' : '💡 This keeps coming back'}</b><div class="pad-t">${esc(sg.name + ' · ' + money(sg.amount) + ' ' + cur)}</div>
      <div class="small">Seen ${sg.count} times: ${esc(sg.days.slice(-3).map((d) => C.fmtDay(d)).join(', '))}</div>
      <div class="small">${bill ? 'Suggestion: add it as a monthly bill so it is planned.' : `Suggestion: set aside ${money(sg.monthly)} a month so it does not surprise you.`}</div>
      <div class="btns"><button class="btn filled" data-act="rep-add" data-key="${esc(sg.key)}">${bill ? 'Add as a bill' : 'Set it aside'}</button><button class="btn tonal" data-act="rep-ignore" data-key="${esc(sg.key)}">Ignore</button></div>`);
  }
  return html;
}
function repeatAdd(sg) {
  const today = C.todayEpoch();
  if (sg.kind === 'BILL') {
    let due = C.addMonths(sg.days[sg.days.length - 1], 1, sg.dayOfMonth);
    while (due < today) due = C.addMonths(due, 1, sg.dayOfMonth);
    billEditor({ id: 0, name: sg.name, amount: sg.amount, currency: base(), frequency: 'MONTHLY', everyN: 30, anchorDay: sg.dayOfMonth, nextDue: due, categoryId: sg.categoryId, walletId: null, remindDays: 1, variable: false, kind: 'BILL', autoPost: false });
  } else {
    reserveSheet({ name: sg.name, amount: Math.round(sg.monthly), categoryId: sg.categoryId, dueDay: null, gradual: true });
  }
}

const upDown = (v) => (v > 0 ? '+' : '−') + C.fmt(Math.abs(v));
/** Everyday spending so far against the same point of earlier months: a range, never a limit and never a daily number. */
function trajectoryChart(v) {
  const r = v.result, W = 300, H = 150, pad = 6, n = Math.max(v.cycleLength, 2);
  const maxV = Math.max(1, ...(r.band || []).map((b) => b.high), ...(r.lastCycle || [0]), ...(r.thisCycle.length ? r.thisCycle : [0]), r.endTotal ? r.endTotal.high : 0) * 1.08;
  const x = (day) => (pad + (day - 1) / (n - 1) * (W - pad * 2)).toFixed(1);
  const y = (val) => (H - pad - val / maxV * (H - pad * 2)).toFixed(1);
  let g = `<line x1="${pad}" y1="${H - 1}" x2="${W - pad}" y2="${H - 1}" stroke="var(--outline)" stroke-width="1.5"/>`;
  if (r.band) {
    const up = r.band.map((b, i) => `${x(i + 1)},${y(b.high)}`), lo = r.band.map((b, i) => `${x(i + 1)},${y(b.low)}`).reverse();
    g += `<polygon points="${up.concat(lo).join(' ')}" fill="var(--good, #2e8b57)" opacity="0.18"/>`;
  } else if (r.lastCycle && r.lastCycle.length) {
    g += `<polyline points="${r.lastCycle.map((val, i) => `${x(i + 1)},${y(val)}`).join(' ')}" fill="none" stroke="var(--outline)" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 8"/>`;
  }
  const mine = r.thisCycle;
  if (mine.length) {
    g += `<polyline points="${mine.map((val, i) => `${x(i + 1)},${y(val)}`).join(' ')}" fill="none" stroke="var(--good, #2e8b57)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    g += `<circle cx="${x(mine.length)}" cy="${y(mine[mine.length - 1])}" r="5" fill="var(--good, #2e8b57)"/>`;
  }
  for (const d of v.pins) if (d >= 1 && d <= mine.length) g += `<circle cx="${x(d)}" cy="${y(mine[d - 1])}" r="5" fill="var(--warn, #d9a620)"/>`;
  return `<svg class="fc-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Spending path" style="direction:ltr">${g}</svg>`;
}
function trajectoryPage() {
  const v = R.trajectory(), r = v.result, cur = base();
  const pos = r.position === 'INSIDE' ? pill('Inside your usual range', 'good') : r.position === 'ABOVE' ? pill('Above your usual range', 'warn') : r.position === 'BELOW' ? pill('Below your usual range', 'good') : '';
  let h = card(label('Everyday spending so far this month') +
    `<div class="row-flex"><div class="grow"><b class="big-n">${money(r.spent)} ${esc(cur)}</b><div class="small">Day ${r.dayIndex} of ${v.cycleLength}</div></div>${pos}</div>` +
    (r.now ? `<div class="small">The same point in earlier months:</div><b>${money(r.now.low)} – ${money(r.now.high)} ${esc(cur)}</b>` : '') +
    trajectoryChart(v) +
    `<div class="small">${r.enough ? '▮ Range of earlier months' : r.lastCycle ? '··· Last full month' : ''} &nbsp; — This month${v.pins.length ? ' &nbsp; ● Exceptional' : ''}</div>`);
  if (!r.enough) {
    h += card(`<b>The range is not ready yet</b><div class="small">A range needs at least ${r.needed} full months, so it is honest and not a guess from one month. A guess for the end of the month shows with it.</div>` +
      progress(r.fullCycles / r.needed) + `<div class="small">${r.fullCycles} of ${r.needed} full months</div>` +
      (v.lastSamePoint != null ? `<div class="row-flex line"><span class="grow small">Last full month, same day</span><b>${money(v.lastSamePoint)} ${esc(cur)}</b></div><div class="small">Only to compare, not a measure.</div>` : ''));
    h += `<div class="small">Meanwhile, the guess for when your money lasts on Today works as before.</div>`;
  }
  if (v.exceptional > 0.004) {
    h += card(`<div class="row-flex line"><span class="grow">Exceptional this month</span><b class="warn-t">${money(v.exceptional)} ${esc(cur)}</b></div>
      <div class="small">It came off your balance, but it is left out of the usual path.</div>
      <div class="row-flex line"><span class="grow">Everything that left your balance</span><b>${money(r.spent + v.exceptional)} ${esc(cur)}</b></div><div class="small">Everyday plus exceptional</div>`);
  }
  if (r.enough && r.endTotal && r.further) {
    h += card(label('Likely by the end of the month (a guess)') +
      `<div class="row-flex line"><span class="grow">Everyday spending in total</span><b>${money(r.endTotal.low)} – ${money(r.endTotal.high)}</b></div>
       <div class="row-flex line"><div class="grow">Left of your available money<div class="small">If the rest of the month goes like earlier months</div></div><b>${money(v.left - r.further.high)} – ${money(v.left - r.further.low)}</b></div>`, 'tonal green-soft');
  }
  h += `<div class="small">Spending comes in lumps, so this is a range, not a line. It is information only: no limit, no daily number.</div>`;
  h += `<button class="btn text" data-act="traj-how">${ui.trajHow ? 'Hide how it is worked out' : 'How is this worked out?'}</button>`;
  if (ui.trajHow) {
    h += card(`<div class="small">Counted: everyday spending (food, transport and so on).</div>
      <div class="small">Not counted in the usual path (but still off your balance): exceptional spending, bills, instalments, circles, loans, piggy bank and transfers.</div>
      <div class="small">The range: for each day, the total spent by that day in every earlier full month. With fewer than 6 months it is the lowest to the highest; with 6 or more it is the middle 80%.</div>
      <div class="small">The guess for the end: what you have spent, plus what earlier months spent after this day.</div>`);
  }
  return topbar('Spending path') + `<main class="page">${h}</main>`;
}

// ---- Match my balance ----
function reconBlank() { return { wallet: 0, actual: '', ticked: [] }; }
function reconState() {
  if (!ui.recon) ui.recon = reconBlank();
  const ws = R.reconcileWallets();
  if (!ws.some((w) => w.id === ui.recon.wallet)) ui.recon.wallet = (ws.find((w) => w.id === R.S().lastWallet) || ws[0] || {}).id || 0;
  return ui.recon;
}
function reconOut() {
  const f = reconState(), cur = base();
  const actual = C.parseNumber(f.actual), bal = R.walletBalance(f.wallet);
  if (actual == null) return '';
  const diff = X.reconDiff(actual, bal);
  if (X.reconMatched(diff)) return card(`<b>It matches ✓</b><div class="btns"><button class="btn filled" data-act="recon-match">Save this match</button></div>`, 'tonal green-soft');
  return card(label('Difference') + `<div class="big-n ${diff < 0 ? 'bad-t' : 'good-t'}">${upDown(diff)} ${esc(cur)}</div>
    <div class="small">${diff < 0 ? 'The app shows more than there is. Maybe an expense was not recorded.' : 'The app shows less than there is. Maybe an income was not recorded.'}</div>`, 'tonal') +
    `<div class="btns"><button class="btn tonal" data-act="recon-add">Add a missing record</button><button class="btn filled" data-act="recon-fix">Fix the difference</button></div>`;
}
function reconcilePage() {
  const f = reconState(), cur = base(), ws = R.reconcileWallets();
  const bal = R.walletBalance(f.wallet), recs = R.reconcileRecords(f.wallet);
  const last = X.reconLastDay(R.S().reconciles || [], f.wallet);
  const hist = (R.S().reconciles || []).filter((e) => e.walletId === f.wallet).slice(-5).reverse();
  let h = ws.length > 1 ? chips('recon-wallet', ws.map((w) => [w.id, w.name]), f.wallet) : '';
  h += card(label('Balance in the app') + `<b class="big-n">${C.fmt(bal)} ${esc(cur)}</b><div class="small">${last == null ? 'Never matched' : 'Matched ' + C.fmtDay(last)}</div>`);
  h += `<label class="field"><span>Real balance (from your bank app or your pocket)</span><div class="input-wrap"><input id="recon-in" inputmode="decimal" value="${esc(f.actual)}" autocomplete="off"><span class="suffix">${esc(cur)}</span></div></label>`;
  h += `<div id="recon-out">${reconOut()}</div>`;
  h += card(label(last == null ? 'Records from the last 30 days' : 'Records since the last match') + `<div class="small">Tick the ones you see on your bank list.</div>` +
    (recs.length ? '' : `<div class="small">No records in this time.</div>`) +
    recs.map((t) => {
      const plus = t.type === 'INCOME' || (t.type === 'TRANSFER' && t.toWalletId === f.wallet);
      return `<label class="check recon-row"><input type="checkbox" data-act="recon-tick" data-id="${t.id}" ${f.ticked.includes(t.id) ? 'checked' : ''}>
        <span class="grow"><div class="ellipsis">${esc(t.note || (t.type === 'INCOME' ? 'Income' : t.type === 'TRANSFER' ? 'Transfer' : 'Expense'))}</div><div class="small">${esc(C.fmtDay(t.epochDay))}</div></span>
        <b class="${plus ? 'good-t' : ''}">${plus ? '+' : '−'}${C.fmt(R.base(t))}</b></label>`;
    }).join('') + (recs.length ? `<div class="small" id="recon-count">${f.ticked.length} of ${recs.length} ticked</div>` : ''));
  if (hist.length) h += card(label('Match history') + hist.map((e) => `<div class="row-flex line"><span class="grow small">${esc(C.fmtDay(e.day))}</span><span class="small">${e.kind === 'ADJUST' ? 'Fixed ' + upDown(e.amount) : 'Matched'}</span></div>`).join(''));
  h += `<div class="small">Nothing is sent to a bank. You type the number yourself and it stays on your phone.</div>`;
  return topbar('Match my balance') + `<main class="page form">${h}</main>`;
}
function reconFixSheet() {
  const f = reconState(), cur = base(), actual = C.parseNumber(f.actual);
  if (actual == null) return;
  const bal = R.walletBalance(f.wallet), delta = actual - bal;
  sheet({
    title: 'Fix the difference', saveLabel: 'Write down the fix',
    body: `<div class="small">Not sure where the difference came from? The balance becomes the real one and the fix is written down with its day.</div>
      <div class="row-flex line"><span class="grow">Before</span><span>${C.fmt(bal)} ${esc(cur)}</span></div>
      <div class="row-flex line"><span class="grow">Fix</span><span>${upDown(delta)} ${esc(cur)}</span></div>
      <div class="row-flex line"><span class="grow">After</span><b>${C.fmt(actual)} ${esc(cur)}</b></div>
      <div class="small">This changes the recorded account balance and may change Available. It stays separate from income and spending, so your spending history stays accurate.</div>` + field('note', 'Note (optional)', ''),
    onSave: (el) => { R.reconcileAdjust(f.wallet, actual, val(el, 'note')); ui.recon = reconBlank(); },
  });
}

// ---------- 1.34: spending layers, weekdays, buying power ----------

const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const pctText = (x) => `${Math.round(Math.abs(x) * 100)}%`;
function weekdaysCard() {
  const w = R.weekdays();
  if (!w) return card(label('Which days you spend on') + `<div class="small">This shows after a few weeks of spending, so one odd week doesn't decide it.</div>`);
  const max = Math.max(...w.shares, 0.01);
  return card(label('Which days you spend on') + `<div class="small">Most of your spending happens on</div>
    <div class="chips"><span class="pill good">${WD[w.top]}</span><span class="pill good">${WD[w.second]}</span></div>
    <div class="wd-bars">${w.shares.map((v, i) => `<div class="wd-col"><span class="small">${Math.round(v * 100)}%</span><i class="${i === w.top || i === w.second ? 'top' : ''}" style="height:${Math.max(3, 52 * v / max)}px"></i><span class="small">${WD[i]}</span></div>`).join('')}</div>
    <div class="small">Everyday spending only, without bills, instalments and exceptional ones. Information, not a limit.</div>`);
}
function powerLine(l, c) {
  return `<div class="pline"><span>${esc(l)}</span>` + (c == null ? `<span class="muted">Not available</span>` : `<span class="b ${c > 0.005 ? 'warn-t' : c < -0.005 ? 'good-t' : ''}">${c >= 0 ? '+' : '−'}${pctText(c)}</span>`) + `</div>`;
}
function powerCard() {
  const p = R.power(), c = p.change;
  if (!c) return card(label('Spending and buying power') + `<div class="small">This needs spending in the same days of last month to compare with.</div>`);
  const g = c.gold, m = c.money, cur = base();
  const line = g == null ? '' : `<div class="b">${m > 0.005 && g < -0.005 ? `You spent ${pctText(m)} more in ${esc(cur)}, but less in gold.` : m > 0.005 ? `You spent ${pctText(m)} more in ${esc(cur)}, and more in gold too.` : m < -0.005 && g > 0.005 ? `You spent ${pctText(m)} less in ${esc(cur)}, but more in gold.` : m < -0.005 ? `You spent ${pctText(m)} less in ${esc(cur)}, and less in gold too.` : 'About the same as last month.'}</div>`;
  return card(label('Spending and buying power') + `<div class="small">The first ${p.days} days of this month against the same days of last month</div>` +
    powerLine(`In ${cur}`, c.money) + powerLine('In dollars', c.dollars) + powerLine('In gold', c.gold) + line +
    `<div class="small">Prices are the ones the app saved each day on this device. A price that was not saved shows Not available.</div>`);
}
function layersPage() {
  const l = R.layers(), cur = base();
  const col = { FIXED: '#8A97A1', ESSENTIAL: '#1D6A50', OPTIONAL: '#D9A620' };
  const head = { FIXED: '🔒 Fixed', ESSENTIAL: '🍽️ Essential', OPTIONAL: '🎈 Optional' };
  const note = { FIXED: 'Fixed, nothing to cut', ESSENTIAL: 'Needed, a little saving may be possible', OPTIONAL: '⭐ This is the layer you can cut from' };
  let h = card(`<div class="small">Spent this month</div><div class="hero-n" style="color:inherit">${money(l.total)} <span class="hero-c" style="color:inherit">${esc(cur)}</span></div><div class="small">Split into 3 layers</div>`, 'tonal');
  if (l.total > 0) h += `<div class="stack">${l.tiers.filter((t) => t.total > 0).map((t) => `<i style="flex:${t.total};background:${col[t.tier]}"></i>`).join('')}</div>`;
  for (const t of l.tiers) {
    h += card(`<div class="row-flex"><b class="grow">${head[t.tier]}</b>${l.total > 0 ? `<span class="pill">${Math.round(t.total / l.total * 100)}%</span>` : ''}<b>${money(t.total)}</b></div>` +
      l.items.filter((i) => i.tier === t.tier).map((i) => `<div class="row-flex line ${i.catId != null ? 'tap' : ''}" ${i.catId != null ? `data-act="move-tier" data-id="${i.catId}" data-t="${i.tier}" data-n="${esc(i.name)}"` : ''}><span class="grow ellipsis">${esc(catEmojiFor(i.name) === '📌' ? '• ' + i.name : catEmojiFor(i.name) + ' ' + i.name)}</span><span>${money(i.amount)}</span></div>`).join('') +
      `<div class="small">${note[t.tier]}</div>`, t.tier === 'OPTIONAL' ? 'tonal amber' : '');
  }
  h += `<div class="small">Only a picture of the month, with no limit and no daily numbers. Tap a line to move it to another layer.</div>`;
  return topbar('Spending layers') + `<main class="page">${h}${weekdaysCard()}${powerCard()}</main>`;
}
function moveTierSheet(id, tier, name) {
  const st = { t: tier };
  sheet({
    title: name, body: `<p class="small">Which layer does it belong to?</p>` + chips('tier', [['ESSENTIAL', '🍽️ Essential'], ['OPTIONAL', '🎈 Optional']], tier), saveLabel: 'Close',
    onOpen: (el) => el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-group="tier"] .chip'); if (!b) return;
      R.setTier(id, b.dataset.val); st.t = b.dataset.val;
      el.querySelector('[data-s="cancel"]')?.click();
    }),
    onSave: () => {},
  });
}

/** Month-end forecast on Today: three states, and when the money runs out at today's pace. */
function forecastCard(s) {
  const b = s.budget;
  if (!(b.budget > 0)) return '';
  const st = X.forecastStatus(b.forecastDiff, b.budget), cur = base();
  const d = s.runOutDays;
  const tone = st === 'over' ? 'var(--error)' : st === 'tight' ? 'var(--warn)' : 'var(--good, #2e8b57)';
  const head = st === 'over' ? `You will go over the budget by ${money(-b.forecastDiff)} ${cur}`
    : st === 'tight' ? `Small margin left: ${money(b.forecastDiff)} ${cur}` : `You will finish ${money(b.forecastDiff)} ${cur} under budget`;
  const pl = st === 'over' ? pill('Over budget', 'bad') : st === 'tight' ? pill('Close', 'warn') : pill('On track', 'good');
  let lines = `<div class="small fc-line">${esc(b.forecastDiff >= 0 ? `Usual day ${money(s.usualDay)} ${cur}. Expected left at month end: ${money(b.forecastDiff)} ${cur}` : `Usual day ${money(s.usualDay)} ${cur}. Expected over budget at month end: ${money(-b.forecastDiff)} ${cur}`)}</div>`;
  // By your usual pace (the middle of your days, without the exceptional ones), until when does the money last?
  if (!s.predictionReady) lines += `<div class="small fc-line">The guess for when your money runs out shows after a few days of spending.</div>`;
  else if (d == null) lines += `<div class="fc-line">At your usual pace your money lasts to the end of the month</div>`;
  else {
    lines += `<div class="fc-line">${d === 0 ? 'At your usual pace your money has run out' : 'At your usual pace your money lasts until'}</div>`;
    if (d > 0) {
      lines += `<div class="fc-line"><b>${esc(C.fmtDay(C.todayEpoch() + d))}</b></div>`;
      const short = s.cycle.end - (C.todayEpoch() + d);
      if (short > 0) lines += `<div class="small fc-line">${short} days before the month ends</div>`;
    }
  }
  lines += `<div class="small fc-line">Based on the middle of your days, without exceptional spending.</div>`;
  lines += forecastChart(s, tone);
  lines += `<button class="btn text" data-act="open" data-r="trajectoryPage">Compare with earlier months ›</button>`;
  return card(label('Month-end forecast') + `<div class="row-flex"><div class="grow mid">${esc(head)}</div>${pl}</div>${lines}`, st === 'over' ? 'tonal' : '');
}
/** Solid line: spending so far. Dashed: the budget. Dotted in the state colour: where today's pace ends. Dot: today. */
function forecastChart(s, tone) {
  const b = s.budget, n = Math.max(s.cycle.length, 2);
  let run = 0;
  const cum = s.days.map((d) => (run += d[1]));
  if (!cum.length) return '';
  const endY = cum[cum.length - 1] + Math.max(b.forecastSpend - b.spent, 0);
  const top = Math.max(b.budget, endY, cum[cum.length - 1], 1) * 1.08;
  const W = 300, H = 110, pad = 6, w = W - pad * 2, h = H - pad * 2;
  const x = (i) => (pad + i / (n - 1) * w).toFixed(1), y = (v) => (pad + h - v / top * h).toFixed(1);
  const pts = cum.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const tx = x(cum.length - 1), ty = y(cum[cum.length - 1]);
  return `<svg class="fc-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Month-end forecast" style="direction:ltr">
    <line x1="${pad}" y1="${y(b.budget)}" x2="${W - pad}" y2="${y(b.budget)}" stroke="var(--outline)" stroke-width="1.5" stroke-dasharray="6 4"/>
    <polyline points="${pts}" fill="none" stroke="var(--good, #2e8b57)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <line x1="${tx}" y1="${ty}" x2="${x(n - 1)}" y2="${y(endY)}" stroke="${tone}" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.1 8"/>
    <circle cx="${tx}" cy="${ty}" r="7" fill="#fff"/><circle cx="${tx}" cy="${ty}" r="5" fill="${tone}"/></svg>`;
}
let autoPostBusy = false;
/** Records the fixed bills that are due and set to record themselves. One toast says what happened. */
function runAutoPost() {
  if (autoPostBusy) return;
  autoPostBusy = true;
  try {
    const done = R.autoPostBills();
    if (done.length === 1) toast(`Recorded: ${done[0].name} ${C.short(done[0].amount)} ${done[0].currency}`);
    else if (done.length > 1) toast(`Recorded ${done.length} payments`);
  } finally { autoPostBusy = false; }
}
/** After the salary arrives: asks before moving the planned amount to the piggy bank. Nothing moves until the user taps yes. */
function piggyAutoCard() {
  const amt = R.piggyAutoDue();
  if (!(amt > 0)) return '';
  return card(`<div class="grow"><b>Move to your piggy bank?</b><div class="big piggy-t">${money(amt)} ${esc(base())}</div><div class="small">Your monthly saving, now that the salary is in.</div></div>
    <div class="btns"><button class="btn filled" data-act="pig-auto-yes">Yes, move it</button><button class="btn text" data-act="pig-auto-no">Not this month</button></div>`, 'tonal');
}
/** Last 2 days of the month. What is left carries on by itself; the only question is how much of it to move to the piggy bank. */
function monthEndCard(s) {
  const st = R.S(), b = s.budget;
  if (st.monthEndReminder === false || b.daysLeft > 2 || st.monthEndDismissed === C.isoOf(s.cycle.end)) return '';
  if (!(b.left >= 1)) return '';
  const key = C.isoOf(s.cycle.end);
  const mode = ['PIGGY', 'CARRY', 'FIXED', 'PCT'].includes(st.monthEndMode) ? st.monthEndMode : 'ASK';
  // A saved choice is done by itself on the last day.
  if (mode !== 'ASK' && b.daysLeft <= 1) { setTimeout(() => monthEndDo(mode, b.left, key, st.monthEndValue, false), 0); return ''; }
  const goalAmt = C.suggestMove(b.left, st.goalAmount, st.goalSaved);
  ui.monthEnd = { left: b.left, goalAmt, key };
  const typed = C.parseNumber(ui.meAmt || '') || 0, move = C.monthEndAmount('FIXED', typed, b.left);
  return card(`<div class="grow"><b>${b.daysLeft > 1 ? 'The month ends tomorrow' : 'The month ends today'}</b>
    <div class="mini3" style="gap:8px"><div><div class="small">Spent</div><b>${money(b.spent)}</b></div><div><div class="small">Budget</div><b>${money(b.budget)}</b></div><div><div class="small">Left</div><b class="good-t">${money(b.left)}</b></div></div>
    <div class="small">What is left carries on to next month by itself.</div></div>
    ${numField('meamt', 'Move some to the piggy bank (optional)', ui.meAmt || '', { suffix: base() })}
    <div class="small" id="me-prev">${move > 0 ? `${money(move)} moves to the piggy bank, ${money(b.left - move)} carries on` : ''}</div>
    <button class="btn filled wide" id="me-go" data-act="month-amt" ${move > 0 ? '' : 'disabled'}>Move this amount</button>
    <div class="gap8"></div>
    <div class="btns"><button class="btn tonal" data-act="month-piggy">🐷 All to the piggy bank</button><button class="btn tonal" data-act="month-carry">Let it all carry on</button></div>
    <div class="btns">${goalAmt > 0 ? `<button class="btn tonal" data-act="month-move">Move to goal</button>` : ''}<button class="btn text" data-act="month-skip">Not now</button></div>
    <label class="switch-row"><span class="small">Always do this (you can change it in Settings)</span><input type="checkbox" id="me-always"></label>`, 'tonal');
}
/** End of the month: the chosen part goes to the piggy bank (once), the rest carries on by itself. */
function monthEndDo(choice, left, key, value, always) {
  const moved = R.monthEndApply(key, left, choice, value, always);
  ui.meAmt = '';
  toast(moved > 0 ? 'Put in your piggy bank' : 'It carries on to next month');
  render();
}
function goalSheet() {
  sheet({
    title: 'Add to goal', body: numField('amount', 'Amount', null, { suffix: base() }),
    onSave: (root) => { const v = num(root, 'amount'); if (v > 0) R.savePiggyTxn({ amount: v, goalId: 0 }); },
  });
}

// ---------- Piggy bank and goals ----------

function piggySheet(dir) {
  const total = C.piggyTotal(R.S().piggy || []);
  sheet({
    title: dir > 0 ? 'Put in' : 'Take out',
    body: numField('amount', 'Amount', null, { suffix: base() }) + (dir < 0 ? `<div class="small">In your piggy bank: ${money(total)} ${esc(base())}</div>` : ''),
    onSave: (root) => { let v = num(root, 'amount'); if (dir < 0) v = Math.min(v, total); if (v > 0) { if (dir > 0) R.savePiggyTxn({ amount: v }); else R.takeFromPiggy({ amount: v }); } },
  });
}
function piggyAutoSheet() {
  const st = R.S();
  sheet({
    title: 'Automatic piggy bank',
    body: `<div class="small">When your salary arrives, Pocketta asks if it should move this to the piggy bank. It only moves after you say yes.</div>` +
      numField('amount', 'Fixed amount each month (0 to turn off)', st.piggyAuto || null, { suffix: base() }) + numField('pct', 'Or a share of the salary, in %', st.piggyAutoPct || null, { suffix: '%' }),
    onSave: (root) => { st.piggyAuto = Math.max(0, num(root, 'amount') || 0); st.piggyAutoPct = Math.min(100, Math.max(0, num(root, 'pct') || 0)); R.changed(); },
  });
}
function piggyTargetSheet() {
  sheet({
    title: 'Monthly target',
    body: numField('amount', 'Amount each month (0 to remove)', R.S().piggyTarget || null, { suffix: base() }),
    onSave: (root) => R.setSetting('piggyTarget', Math.max(0, num(root, 'amount'))),
  });
}
/** Gold lives next to the piggy bank: what you hold, what it is worth, and buy / sell buttons that move the account balance. */
function goldPiggyCard() {
  const s = R.S(), buys = s.goldBuys || [], sum = C.goldSummary(buys, s.gold || {}), cur = esc(base());
  const grams = buys.reduce((a, b) => a + b.grams, 0);
  let html = label('My gold');
  if (!buys.length) html += `<div class="small">No gold yet. Tap Bought gold when you buy some, and the money comes out of your balance.</div>`;
  else {
    html += `<div class="mid"><bdi>${C.fmt(grams)} g</bdi></div>`;
    if (sum) html += `<div class="small">Worth ${money(sum.value)} ${cur} today · Paid ${money(sum.cost)}</div><div class="${sum.profit >= 0 ? 'good-t' : 'bad-t'} b">${sum.profit >= 0 ? 'Profit' : 'Loss'} ${money(Math.abs(sum.profit))} ${cur}</div>`;
    else html += `<div class="small">Today's gold price isn't downloaded yet.</div>`;
    html += ['24', '21', '18'].map((k) => (C.goldGramsOf(buys, k) > 0 ? `<div class="small">Karat ${k} · ${C.fmt(C.goldGramsOf(buys, k))} g</div>` : '')).join('');
  }
  html += `<div class="btns"><button class="btn filled" data-act="gold-buy">Bought gold</button><button class="btn tonal" data-act="gold-sell" ${grams > 0 ? '' : 'disabled'}>Sold gold</button></div>`;
  return card(html);
}
function goldSheet(dir) {
  const s = R.S(), price = (s.gold || {})['21'];
  sheet({
    title: dir > 0 ? 'Bought gold' : 'Sold gold',
    body: chips('gkarat', [['24', 'Karat 24'], ['21', 'Karat 21'], ['18', 'Karat 18']], '21') +
      numField('gGrams', 'Grams', null) + numField('gPrice', dir > 0 ? 'Price per gram' : 'Sold at, per gram', price ? Math.round(price * 100) / 100 : null, { suffix: base() }) +
      (dir > 0 ? `<label class="switch-row"><span>Take it from my balance</span><input type="checkbox" name="gFrom" checked></label><div class="small">Switch it off to only write the gold down (a gift, or gold you already had).</div>`
        : `<div class="small">The money is added to your balance, and the grams leave your gold (oldest first).</div>`),
    onSave: (root) => {
      const g = num(root, 'gGrams'), pr = num(root, 'gPrice'), k = chipVal(root, 'gkarat') || '21';
      if (!(g > 0) || !(pr > 0)) return 'Type the grams and the price per gram';
      if (dir > 0) R.buyGold({ karat: k, grams: g, price: pr, fromBalance: root.querySelector('[name=gFrom]').checked });
      else if (!R.sellGold({ karat: k, grams: g, price: pr })) return "You don't have that many grams of this karat.";
    },
  });
}
function piggyPage() {
  const s = R.S(), hist = s.piggy || [], total = C.piggyTotal(hist), months = C.piggyMonths(hist, C.todayEpoch());
  const avg = C.piggyAverage(months);
  const hero = card(`${label('In your piggy bank')}<div class="huge">${money(total)} ${esc(base())}</div>
    ${avg != null ? `<div class="small">Saved over ${months.length} months, about ${money(avg)} a month</div>` : ''}
    <div class="btns"><button class="btn filled" data-act="piggy-in">Put in</button><button class="btn tonal" data-act="piggy-out" ${total > 0 ? '' : 'disabled'}>Take out</button></div>`, 'primary');
  let body = hero + goldPiggyCard();
  const cover = C.coverMonths(total, R.monthlySpend());
  if (cover != null) body += card(`${label('How long it lasts')}<div class="mid">Your piggy bank covers ${cover} months of your spending</div><div class="small">You spend about ${money(R.monthlySpend())} a month</div>`);
  body += card(`<div class="row-flex"><div class="grow">${label('Automatic piggy bank')}<div class="small">${s.piggyAuto > 0 ? `<b>${money(s.piggyAuto)} ${esc(base())}</b> each month, after you say yes` : s.piggyAutoPct > 0 ? `<b>${s.piggyAutoPct}%</b> of the salary each month, after you say yes` : 'Off. Choose an amount and Pocketta asks you when the salary arrives.'}</div></div><button class="btn tonal" data-act="piggy-auto">Set</button></div>`);
  const target = s.piggyTarget || 0;
  if (!(target > 0)) {
    body += card(`${label('Monthly target')}<div class="small">Pick an amount to put in every month and see how many months in a row you hit it.</div><div class="btns"><button class="btn filled" data-act="piggy-target">Set a monthly target</button></div>`);
  } else {
    const got = C.piggyThisMonth(months, C.todayEpoch()), hit = got >= target, run = C.piggyStreak(months, target, C.todayEpoch()) + (hit ? 1 : 0);
    body += card(`${label('Monthly target')}<div><b>This month: ${money(got)} of ${money(target)} ${esc(base())}</b></div>
      <div class="bar"><i style="width:${Math.min(100, got / target * 100)}%${hit ? ';background:var(--good)' : ''}"></i></div>
      <div class="${hit ? 'good-t' : 'small'}">${hit ? "You hit this month's target" : `Still ${money(target - got)} to go this month`}</div>
      <div><b>${run === 0 ? 'No streak yet. Hit the target this month to start one.' : run === 1 ? '1 month in a row' : `${run} months in a row`}</b></div>
      <div class="btns"><button class="btn text" data-act="piggy-target">Change target</button></div>`);
  }
  if (!months.length) body += card(`<div class="small">Nothing in your piggy bank yet. Tap Put in when you set money aside.</div>`);
  else {
    const shown = months.slice(-6), top = Math.max(1, ...shown.map((m) => m.saved));
    body += card(`${label('Saved each month')}<div class="bars">${shown.map((m, i) => `<div class="barcol"><span class="small">${money(m.saved)}</span>
      <i class="${i === shown.length - 1 ? 'last' : ''}" style="height:${Math.max(3, Math.round(96 * Math.max(0, m.saved) / top))}px"></i><span class="small">${esc(C.fmtMonthName(m.y, m.m).slice(0, 3))}</span></div>`).join('')}</div>`);
    body += card(label('Month by month') + [...months].reverse().map((m, i) =>
      `<div class="pline"><span><b>${esc(C.fmtMonthName(m.y, m.m))}</b>${i === 0 ? `<div class="small">so far</div>` : ''}</span>
       <span style="text-align:end"><b class="${m.saved < 0 ? 'bad-t' : 'good-t'}">${m.saved > 0 ? '+' : m.saved < 0 ? '−' : ''}${money(Math.abs(m.saved))}</b><div class="small">Total ${money(m.total)}</div></span></div>`).join(''));
  }
  return topbar('Piggy bank') + `<main class="page">${body}</main>`;
}
function allGoals() {
  const s = R.S();
  const main = s.goalAmount > 0 ? [{ id: 0, name: s.goalName || 'Savings goal', target: s.goalAmount, saved: s.goalSaved || 0, monthly: s.savingsPerMonth || 0 }] : [];
  return [...main, ...(s.goals || [])];
}
function goalsPage() {
  const s = R.S(), goals = allGoals(), sorted = C.goalsByFinish(goals), today = C.todayEpoch();
  const firstId = (sorted.find((g) => !C.goalReached(g) && C.goalMonthsLeft(g) != null) || {}).id;
  const perMonth = goals.reduce((a, g) => a + (g.monthly || 0), 0);
  const r = 26, c = 2 * Math.PI * r;
  let body = card(`<div class="row-flex"><div class="grow">${label('Piggy bank')}<div class="mid">${money(C.piggyTotal(s.piggy || []))} ${esc(base())}</div></div><span class="chev">›</span></div>`, 'tonal tap', 'data-act="open" data-r="piggyPage"');
  if (!goals.length) body += card(`<div class="small">No goals yet. Add one (Umra, a car, a laptop) and see when you will reach it.</div><div class="btns"><button class="btn filled" data-act="goal-new">Add a goal</button></div>`);
  else {
    body += `<div class="small">${goals.length === 1 ? `1 goal. You put ${money(perMonth)} a month towards it.` : `${goals.length} goals. You put ${money(perMonth)} a month towards them.`}</div>`;
    body += sorted.map((g) => {
      const f = C.goalFraction(g), done = C.goalReached(g), m = C.goalMonthsLeft(g), sooner = C.monthsSoonerWith(g, 1000);
      return card(`<div class="row-flex gap16" data-act="goal-edit" data-id="${g.id}"><div class="goal" style="width:72px;height:72px"><svg viewBox="0 0 72 72" width="72" height="72"><circle cx="36" cy="36" r="${r}" class="gt" style="stroke-width:9"/>
        <circle cx="36" cy="36" r="${r}" class="gr" style="stroke:${done ? 'var(--good)' : 'var(--primary)'};stroke-width:9" stroke-dasharray="${f * c} ${c}" transform="rotate(-90 36 36)"/></svg><b style="font-size:15px">${Math.floor(f * 100)}%</b></div>
        <div class="grow">${g.id === firstId && goals.length > 1 ? `<div class="label good-t">Finishes first</div>` : ''}<div class="mid">${esc(g.name)}</div>
        <div class="small">${money(g.saved)} of ${money(g.target)} ${esc(base())}</div>
        ${g.deadline != null ? `<div class="small">Target: ${money(g.target)} ${esc(base())} · by ${esc(C.fmtDay(g.deadline))}, ${C.ymd(g.deadline).y}</div>` : ''}
        ${done ? `<div class="good-t b">Goal reached!</div>` : `${g.monthly > 0 ? `<div class="small">${money(g.monthly)} a month</div>` : ''}
          ${m != null ? `<div class="b">Done by ${esc(C.fmtMonthYear(C.goalDateAfter(today, m)))}</div>` : `<div class="small">No date yet. Put an amount towards it each month.</div>`}
          ${sooner != null && sooner >= 6 ? `<div class="small">Add 1,000 a month and it moves up ${sooner} months</div>` : ''}`}</div></div>
        ${goalNeedLine(g, today)}
        ${done ? '' : `<div class="btns"><button class="btn text" data-act="goal-addto" data-id="${g.id}">Add to goal</button></div>`}`, g.id === firstId && goals.length > 1 ? 'primary' : '');
    }).join('');
  }
  return topbar('Goals', `<button class="btn text" data-act="goal-new">Add a goal</button>`) + `<main class="page">${body}</main>`;
}
/** Under a goal that has a target date: how much it needs each month, and whether you save that much. */
function goalNeedLine(g, today) {
  if (g.deadline == null) return '';
  const n = X.goalNeed(g.target, g.saved, g.monthly || 0, g.deadline, today), cur = base();
  if (n.status !== 'ontrack' && n.status !== 'behind') return '';
  const ok = n.status === 'ontrack';
  const text = ok ? `You need ${money(n.needed)} ${cur} a month and you save ${money(g.monthly || 0)} ${cur}`
    : `You need ${money(n.needed)} ${cur} a month to finish by then (${n.months} months). You save ${money(g.monthly || 0)} ${cur} now.`;
  return `<div class="row-flex line"><div class="grow">${esc(text)}</div>${ok ? pill('On track', 'good') : pill('Behind', 'warn')}</div>`;
}
function goalAddSheet(id) {
  sheet({
    title: 'Add to goal', body: numField('amount', 'Amount', null, { suffix: base() }) + `<div class="small">Also goes into your piggy bank</div>`,
    onSave: (root) => { const v = num(root, 'amount'); if (v > 0) R.savePiggyTxn({ amount: v, goalId: id }); },
  });
}
function goalEditSheet(id) {
  const s = R.S(), g = id == null ? null : allGoals().find((x) => x.id === id);
  sheet({
    title: g ? 'Edit goal' : 'New goal',
    body: field('gName', 'Goal name', g ? (id === 0 ? s.goalName : g.name) : '') + numField('gTarget', 'Goal amount', g?.target, { suffix: base() }) +
      numField('gSaved', 'Saved so far', g?.saved, { suffix: base() }) + numField('gMonthly', 'Put towards it each month', g?.monthly, { suffix: base() }) +
      (id === 0 ? '' : dateField('gDeadline', 'Target date (optional)', g?.deadline ?? null)),
    onDelete: g ? () => { if (id === 0) { s.goalName = ''; s.goalAmount = 0; s.goalSaved = 0; R.changed(); } else R.deleteGoal(id); } : null,
    deleteLabel: 'Delete this goal',
    onSave: (root) => {
      const target = num(root, 'gTarget'), saved = num(root, 'gSaved') || 0, monthly = num(root, 'gMonthly') || 0, name = val(root, 'gName').trim();
      if (!(target > 0)) return 'Type the goal amount';
      if (id === 0) { s.goalName = name; s.goalAmount = target; s.goalSaved = saved; s.savingsPerMonth = monthly; R.changed(); }
      else R.saveGoal({ id: g ? id : 0, name: name || 'Savings goal', target, saved, monthly, deadline: C.fromIso(val(root, 'gDeadline')) ?? null });
    },
  });
}

/** First-run guide: three steps that tell a new user what to do. It hides itself when done. */
function startGuide(s) {
  const hasIncome = s.budget.budget > 0 || s.salaryExpected > 0;
  const hasExpense = s.days.some((d) => d[1] > 0);
  const hasCommit = s.upcoming.length > 0;
  if (ui.hideGuide || (hasIncome && hasExpense && hasCommit)) return '';
  const step = (n, title, hint, done, r) => `<div class="step tap" data-act="open" data-r="${r}"><span class="dot ${done ? 'done' : ''}">${done ? '✓' : n}</span><div class="grow"><b>${title}</b><div class="small">${hint}</div></div></div>`;
  return card(`<div class="row-flex"><b class="mid grow">Start here</b><button class="btn text" data-act="hide-guide">Hide</button></div>
    <div class="small">Three quick steps and Pocketta works for you.</div>
    ${step(1, 'Put in your salary', 'So it can show your available and free money', hasIncome, 'income')}
    ${step(2, 'Add what you spent today', 'Tap Add expense, type the amount, pick a category', hasExpense, 'add')}
    ${step(3, "Add a bill, installment or gam'eya", 'Pocketta reminds you and counts it in your budget', hasCommit, 'commit')}`, 'primary-c');
}

// ---------- Spend ----------

function spendData() {
  const s = R.S();
  let cycle = C.cycleFor(C.todayEpoch(), s.cycleStart);
  for (let i = 0; i < ui.spendOffset; i++) cycle = C.previousCycle(cycle, s.cycleStart);
  for (let i = 0; i > ui.spendOffset; i--) cycle = C.nextCycle(cycle, s.cycleStart);
  const txns = R.data.txns.filter((t) => cycle.contains(t.epochDay));
  return { cycle, txns };
}
const topOf = (id) => { const c = R.byId(R.data.categories, id); return c ? (c.parentId ?? c.id) : null; };

function spend() {
  const { cycle, txns } = spendData();
  const s = R.S();
  const prev = C.previousCycle(cycle, s.cycleStart);
  const prevExp = R.data.txns.filter((t) => prev.contains(t.epochDay) && t.type === 'EXPENSE' && t.source !== 'PIGGY' && t.source !== 'LOAN');
  const exp = txns.filter((t) => t.type === 'EXPENSE' && t.source !== 'PIGGY' && t.source !== 'LOAN');
  const saved = txns.filter((t) => t.source === 'PIGGY').reduce((a, t) => a + R.base(t), 0);
  const spent = exp.reduce((a, t) => a + R.base(t), 0);
  const income = txns.filter((t) => t.type === 'INCOME').reduce((a, t) => a + R.base(t), 0);
  const per = {}, prevPer = {};
  for (const t of exp) { const k = topOf(t.categoryId) ?? 'none'; per[k] = (per[k] || 0) + R.base(t); }
  for (const t of prevExp) { const k = topOf(t.categoryId) ?? 'none'; prevPer[k] = (prevPer[k] || 0) + R.base(t); }
  const perList = Object.entries(per).sort((a, b) => b[1] - a[1]);
  const nameOf = (k) => (k === 'none' ? null : R.byId(R.data.categories, +k)?.name) ?? 'No category';
  const limitOf = (k) => (k === 'none' ? 0 : R.byId(R.data.categories, +k)?.monthlyLimit || 0);
  ui.shareData = { month: `${C.fmtMonth(cycle.end)} ${C.ymd(cycle.end).y}`, currency: base(), spent, income, previousSpent: prevExp.reduce((a, t) => a + R.base(t), 0), categories: perList.map(([k, v]) => [nameOf(k), v]) };
  let html = `<div class="month-nav"><button class="icon-btn" data-act="spend-prev" aria-label="Previous month">${icon('left')}</button>
    <div class="center"><div class="mid">${C.fmtMonth(cycle.end)} ${C.ymd(cycle.end).y}</div><div class="small">${C.fmtDay(cycle.start)} → ${C.fmtDay(cycle.end)}</div></div>
    <button class="icon-btn" data-act="spend-next" ${ui.spendOffset <= -12 ? 'disabled' : ''} aria-label="Next month">${icon('right')}</button>
    <button class="btn text" data-act="open" data-r="searchPage">Search</button>
    <button class="btn text" data-act="open" data-r="reportPage">Report ›</button>
    ${spent > 0 ? `<button class="btn text" data-act="share-month">Share</button>` : ''}</div>
    ${glanceCard(-ui.spendOffset)}
    ${monthSummary(cycle, exp.filter((t) => !['BILL', 'INSTALLMENT', 'CIRCLE', 'LOAN'].includes(t.source)).reduce((a, t) => a + R.base(t), 0), income)}
    ${saved > 0 ? card(label('Put in piggy bank') + `<div class="big piggy-t">🐷 ${money(saved)}</div><div class="small">Counted against what is left, but not as everyday spending.</div>`) : ''}`;
  if (perList.length) {
    ui.spendOpen = ui.spendOpen || {};
    const sorted = (list) => list.slice().sort((x, y) => y.epochDay - x.epochDay || y.createdAt - x.createdAt);
    html += card(label('By category · tap to open') + perList.map(([k, total]) => {
      const limit = limitOf(k);
      const open = !!ui.spendOpen[k];
      const frac = limit > 0 ? total / limit : spent > 0 ? total / spent : 0;
      const lv = C.level(total, limit);
      const mine = exp.filter((t) => String(topOf(t.categoryId) ?? 'none') === String(k));
      return `<div class="catline"><div class="catline-h tap" data-act="spend-open" data-k="${k}"><div class="row-flex"><span class="grow">${esc(nameOf(k))}</span>
        <b>${limit > 0 ? `${money(total)} / ${money(limit)}` : `${money(total)} · ${spent > 0 ? Math.floor(total / spent * 100) : 0}%`}</b><span class="muted">${open ? '⌃' : '⌄'}</span></div>
        <div class="small">${mine.length} ${mine.length === 1 ? 'purchase' : 'purchases'}</div>${progress(frac, lv === 'ok' ? '' : lv)}</div>
        ${open ? sorted(mine).map(txnRow).join('') + (k !== 'none' ? `<button class="btn text" data-act="open-catmonth" data-key="c:${k}">Details ›</button>` : '') : ''}</div>`;
    }).join(''));
  }
  if (perList.length) {
    html += `<button class="btn text" data-act="toggle-insights">${ui.insights ? 'Hide insights' : 'More insights ›'}</button>`;
  }
  if (perList.length && ui.insights) {
    html += donutCard(perList.map(([k, v]) => [nameOf(k), v, limitOf(k)]), spent);
    html += needWantCard(X.needWantSplit(exp.map((t) => [t.need || '', R.base(t)])));
    const sums = {};
    for (const t of exp) sums[t.epochDay] = (sums[t.epochDay] || 0) + R.base(t);
    const vals = []; for (let d = cycle.start; d < cycle.nextStart; d++) vals.push(sums[d] || 0);
    html += daysCard(vals);
    html += compareCard(perList.slice(0, 5).map(([k, v]) => [nameOf(k), v, prevPer[k] || 0]));
    html += trendCard(cycle, spent);
    const bs = X.budgetsSummary(R.limitedCategorySpend(cycle.start));
    if (bs.total > 0) {
      html += card(label('Budgets') + `<div class="row-flex"><div class="grow mid">${bs.total} categories</div>${bs.ok > 0 ? pill(`${bs.ok} on track`, 'good') : ''}${bs.near > 0 ? pill(`${bs.near} close`, 'warn') : ''}${bs.over > 0 ? pill(`${bs.over} over`, 'bad') : ''}</div>`);
    }
  }
  html += `<div class="pad"><input class="search" id="spend-search" type="search" placeholder="Search notes and categories" value="${esc(ui.spendSearch)}"></div>
    <div id="spend-list">${spendList(txns)}</div>${txns.length ? timelineCard(txns) : ''}<div class="spacer"></div>` + fab('Add', 'open', 'data-r="add"');
  return html;
}

/** The month in one look: what comes in, commitments, what is left of the living cost number, and what is kept at the end. */
function glanceCard(off) {
  const { out, cycle } = commitItems(off);
  const st = R.S(), cur = base();
  const txns = R.data.txns.filter((t) => cycle.contains(t.epochDay));
  const fixed = ['BILL', 'INSTALLMENT', 'CIRCLE', 'LOAN'];
  const living = txns.filter((t) => t.type === 'EXPENSE' && t.source !== 'PIGGY' && !fixed.includes(t.source)).reduce((a, t) => a + R.base(t), 0);
  const other = txns.filter((t) => t.type === 'INCOME' && !['SALARY', 'CIRCLE', 'PIGGYOUT'].includes(t.source)).reduce((a, t) => a + R.base(t), 0);
  const ym = P.ymOf(cycle.end);
  const limit = st.livingOverrides && st.livingOverrides[ym] != null ? st.livingOverrides[ym] : (st.livingBase || 0);
  const current = off === 0;
  const g = X.monthGlance(out, other, living, limit, current ? R.cashBefore(cycle.start) : 0);
  const row = (name, sub, chip, v, plus) => `<div class="row-flex line"><div class="grow"><b>${esc(name)}</b>${sub ? `<div class="small">${esc(sub)}</div>` : ''}</div>${chip ? `<span class="small">${esc(chip)}</span>` : ''}<b class="${plus ? 'good-t' : ''}">${v > 0 ? (plus ? '+' : '−') : ''}${money(v)}</b></div>`;
  const chipOf = (l) => (l.expected > 0 ? 'Expected' : l.received > 0 ? 'Received' : '');
  const tone = g.livingLevel === 'over' ? 'var(--error, #b3261e)' : g.livingLevel === 'near' ? 'var(--warn)' : 'var(--good, #1f5c48)';
  const frac = limit > 0 ? Math.min(Math.max(living / limit, 0), 1) : 0;
  const left = limit - living;
  const hero = limit > 0
    ? `<div class="glance-hero" data-act="glance-living" data-ym="${ym}"><div class="label">${esc(left < 0 ? 'Over the living cost by' : 'Living cost left')}</div>
        <div class="glance-big" ${left < 0 ? 'style="color:var(--error, #b3261e)"' : ''}>${money(Math.abs(left))} ${cur}</div>
        <div class="hbar"><i style="width:${Math.round(frac * 100)}%;background:${tone}"></i></div>
        <div class="small">${esc(`Spent ${money(living)} · limit ${money(limit)}`)}</div>
        ${g.livingLevel === 'near' ? `<div class="small" style="color:${tone}">You are close to the living cost limit</div>` : ''}
        ${g.livingLevel === 'over' ? `<div class="small" style="color:${tone}">You went over the living cost</div>` : ''}</div>`
    : `<div class="glance-hero" data-act="glance-living" data-ym="${ym}"><div class="label">Living cost</div><b>Set the amount you will not go over this month</b>
        <div class="small">${esc(`Tap to set it. Spent so far ${money(living)}`)}</div></div>`;
  return card(label('This month at a glance') +
    (current ? row('Left from last month', '', '', g.carry, true) : '') +
    row('Salary', '', chipOf(g.salary), g.salary.total, true) + row("Gam'eya", '', chipOf(g.gameya), g.gameya.total, true) +
    row('Other income', g.external.expected > 0 ? `Received ${money(g.external.received)} · expected ${money(g.external.expected)}` : '', '', g.external.total, true) +
    `<div class="row-flex line"><b class="grow">Total income</b><b class="good-t">${money(g.income)}</b></div>` +
    row('Commitments this month', `Paid ${money(g.commitments - g.commitmentsLeft)} · ${money(g.commitmentsLeft)} left`, '', g.commitments, false) +
    hero +
    `<div class="glance-end"><div class="label">${esc(current ? 'Kept at the end of the month' : 'This month adds')}</div>
      <div class="glance-big ${g.left < 0 ? 'bad-t' : 'good-t'}">${money(g.left)} ${cur}</div>
      <div class="small">${esc(`Income ${money(g.income)} − commitments ${money(g.commitments)} − living ${money(g.livingCounted)}`)}</div>
      <div class="small">Counts that you stay inside the living cost</div></div>`);
}
function glanceLivingSheet(ym) {
  const s = R.S(), has = s.livingOverrides && s.livingOverrides[ym] != null;
  sheet({
    title: 'Living cost',
    body: `<div class="small">The amount you will not go over this month. Next months keep the normal one.</div>` + numField('living', 'Living cost', has ? s.livingOverrides[ym] : (s.livingBase || null), { suffix: base() }),
    onDelete: has ? () => { const o = { ...s.livingOverrides }; delete o[ym]; R.setSetting('livingOverrides', o); } : null,
    onSave: (root) => {
      const v = num(root, 'living'); if (!(v >= 0)) return 'Type the amount';
      if (!(s.livingBase > 0) && !Object.keys(s.livingOverrides || {}).length) R.setSetting('livingBase', v);
      else R.setSetting('livingOverrides', { ...(s.livingOverrides || {}), [ym]: v });
    },
  });
}

/** Income against commitments for a month, then every income and commitment of that month by date. */
function monthSummary(cycle, spent = 0, incomeNow = 0) {
  const { out } = commitItems(-ui.spendOffset);
  const items = out.slice();
  for (const t of R.data.txns) if (t.type === 'INCOME' && t.source === 'LOAN' && cycle.contains(t.epochDay)) {
    items.push({ kind: 'LOAN', refId: t.sourceId, name: t.note || 'Loan', sub: 'Borrowed', amount: R.base(t), date: t.epochDay, paid: true, incoming: true });
  }
  items.sort((a, b) => a.date - b.date || (a.paid ? 1 : 0) - (b.paid ? 1 : 0));
  const income = items.filter((i) => i.incoming).reduce((a, i) => a + i.amount, 0);
  const commits = items.filter((i) => !i.incoming).reduce((a, i) => a + i.amount, 0);
  const left = items.filter((i) => !i.incoming && !i.paid).reduce((a, i) => a + i.amount, 0);
  const today = C.todayEpoch();
  // The month in layers: what was really spent, the fixed commitments, what is reserved and what is still free.
  const paidSum = commits - left;
  const h = ui.spendOffset === 0 ? R.home() : null;
  const rows = [['Actual spending', 'Everyday spending so far', spent, 'var(--primary)'],
    ['Fixed commitments', `Paid ${money(paidSum)} · ${money(left)} left`, commits, 'var(--info)']];
  if (h) { rows.push(['Reserved', 'Set apart for what is coming', h.reserved, 'var(--warn)']); rows.push(['Free', 'What is left to spend', h.free, 'var(--outline-v)']); }
  const tot = rows.reduce((a, r) => a + Math.max(r[2], 0), 0);
  let html = card(label(ui.spendOffset < 0 ? 'Planned for this month' : 'This month in layers') +
    (tot > 0 ? `<div class="stack">${rows.filter((r) => r[2] > 0).map((r) => `<i style="flex:${r[2] / tot};background:${r[3]}"></i>`).join('')}</div>` : '') +
    rows.map((r) => `<div class="row-flex line"><span class="dot" style="background:${r[3]}"></span><div class="grow"><b>${esc(r[0])}</b><div class="small">${esc(r[1])}</div></div><b>${money(r[2])}</b></div>`).join('') +
    `<div class="small">Income ${money(income)}</div>`);
  html += card(`<div class="row-flex"><div class="grow"><b>Spending path</b><div class="small">Everyday spending so far against earlier months, as a range</div></div><span class="chev">›</span></div>`, 'tap', 'data-act="open" data-r="trajectoryPage"');
  html += `<div class="link-row"><button class="btn text" data-act="open" data-r="monthPlanPage">Month plan ›</button><button class="btn text" data-act="open" data-r="goalsPage">Goals ›</button><button class="btn text" data-act="open" data-r="piggyPage">Piggy bank ›</button></div>`;
  return html;
}

/** A coloured ring that shows at a glance which categories take the biggest share. */
function donutCard(items, total) {
  if (total <= 0) return '';
  const shown = items.slice(0, 7);
  if (items.length > 7) shown.push(['Other', items.slice(7).reduce((a, i) => a + i[1], 0), 0]);
  const r = 62, c = 2 * Math.PI * r;
  let off = 0;
  const arcs = shown.map(([, v], i) => {
    const full = v / total * c;
    const len = Math.max(full - 2, 0.8);
    const el = `<circle cx="75" cy="75" r="${r}" fill="none" stroke="${CHART_COLORS[i % CHART_COLORS.length]}" stroke-width="26" stroke-dasharray="${len} ${c}" stroke-dashoffset="${-off}" transform="rotate(-90 75 75)"/>`;
    off += full;
    return el;
  }).join('');
  const legend = shown.map(([name, v, limit], i) => `<div class="lg"><div class="row-flex"><i class="dot-c" style="background:${CHART_COLORS[i % CHART_COLORS.length]}"></i><span class="grow ellipsis">${esc(name)}</span><b>${Math.floor(v / total * 100)}%</b></div>
    ${limit > 0 ? `${progress(v / limit, C.level(v, limit) === 'ok' ? '' : C.level(v, limit))}<div class="small tiny">${money(v)} / ${money(limit)}</div>` : ''}</div>`).join('');
  return card(`${label('Where it went')}<div class="row-flex gap16"><div class="donut"><svg viewBox="0 0 150 150" width="150" height="150">${arcs}</svg><span>Spent</span></div><div class="grow legend-col">${legend}</div></div>`);
}

/** Spending marked need or want in the month; hidden when nothing was marked. Only for looking at. */
function needWantCard(sp) {
  if (!sp.any) return '';
  const bar = [[sp.need, 'var(--good, #2e7d4f)'], [sp.want, 'var(--warn, #9a5b00)'], [sp.unmarked, 'var(--outline, #8a948e)']].filter(([v]) => v > 0).map(([v, c]) => `<i style="flex:${v};background:${c}"></i>`).join('');
  const line = (name, v, c) => (v > 0 ? `<div class="row-flex lg"><i class="dot-c" style="background:${c}"></i><span class="grow">${name}</span><span>${money(v)}</span><b>${sp.percent(v)}%</b></div>` : '');
  return card(label('Need or want?') + `<div class="seg3">${bar}</div>` + line('Need', sp.need, 'var(--good, #2e7d4f)') + line('Want', sp.want, 'var(--warn, #9a5b00)') + line('Not marked', sp.unmarked, 'var(--outline, #8a948e)'));
}

/** One bar per day of the month: tall bars are the expensive days. */
function daysCard(values) {
  if (!values.some((v) => v > 0)) return '';
  const max = Math.max(...values);
  return card(`${label('Which days cost the most')}<div class="days tall">${values.map((v) =>
    `<i class="${v <= 0 ? 'empty' : v >= max * 0.85 ? 'over' : ''}" style="height:${v <= 0 ? 4 : Math.max(4, v / max * 90)}px"></i>`).join('')}</div>`);
}

/** The last 6 months as bars, with how this month compares to the one before. */
function trendCard(cycle, spent) {
  const s = R.S();
  const cycles = [cycle];
  for (let i = 0; i < 5; i++) cycles.unshift(C.previousCycle(cycles[0], s.cycleStart));
  const totals = cycles.map((c) => R.data.txns.filter((t) => t.type === 'EXPENSE' && !t.spread && t.source !== 'PIGGY' && t.source !== 'LOAN' && c.contains(t.epochDay)).reduce((a, t) => a + R.base(t), 0));
  const prev = totals[totals.length - 2];
  if (totals.filter((v) => v > 0).length < 2) return '';
  const max = Math.max(...totals, 1);
  let pillHtml = '';
  if (prev > 0) {
    const pct = Math.round((spent - prev) / prev * 100);
    pillHtml = pct > 0 ? pill(`▲ ${pct}% vs last month`, 'bad') : pct < 0 ? pill(`▼ ${-pct}% vs last month`, 'good') : pill('＝ same as last month');
  }
  const bars = totals.map((v, i) => `<div class="tcol"><small>${v > 0 ? money(v) : ''}</small><i class="${i === totals.length - 1 ? 'now' : ''}" style="height:${v > 0 ? Math.max(4, v / max * 84) : 3}px"></i><span>${esc(C.fmtMonth(cycles[i].end).slice(0, 3))}</span></div>`).join('');
  return card(`<div class="row-flex"><div class="label grow">Last 6 months</div>${pillHtml}</div><div class="trend">${bars}</div>`);
}

/** This month against last month for the biggest categories: two bars each, longer bar = more money. */
function compareCard(items) {
  if (!items.length || items.every((i) => i[2] <= 0)) return '';
  const max = Math.max(1, ...items.map((i) => Math.max(i[1], i[2])));
  return card(`${label('This month vs last month')}
    <div class="legend"><span><i style="background:var(--primary)"></i>This month</span><span><i style="background:var(--outline)"></i>Last month</span></div>` +
    items.map(([name, now, before]) => `<div class="cmp"><b>${esc(name)}</b>${progress(now / max, before > 0 && now > before * 1.2 ? 'over' : '')}<div class="bar grey"><i style="width:${before / max * 100}%"></i></div></div>`).join(''));
}

// ---------- Monthly report (1.24) ----------

/** Spent, income, net, the month before, top 3 categories and top 3 expenses for the month shown on the Month tab. */
function reportPage() {
  const { cycle, txns } = spendData();
  const s = R.S(), cur = base();
  const prev = C.previousCycle(cycle, s.cycleStart);
  const topName = (id) => { const c = R.byId(R.data.categories, id); if (!c) return ''; const p = c.parentId ? R.byId(R.data.categories, c.parentId) : null; return (p || c).name; };
  const conv = (list) => list.map((t) => ({ type: t.type, base: R.base(t), cat: topName(t.categoryId), note: t.note || topName(t.categoryId), epochDay: t.epochDay, source: t.source || '' }));
  const now = conv(txns);
  const r = X.monthReport(now, conv(R.data.txns.filter((t) => prev.contains(t.epochDay))), cycle.length);
  const monthName = `${C.fmtMonth(cycle.end)} ${C.ymd(cycle.end).y}`;
  const per = {};
  for (const t of now) if (t.type === 'EXPENSE' && t.source !== 'PIGGY' && t.source !== 'LOAN') per[t.cat] = (per[t.cat] || 0) + t.base;
  ui.shareData = { month: monthName, currency: cur, spent: r.spent, income: r.income, previousSpent: r.prevSpent, categories: Object.entries(per).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k || 'No category', v]) };
  let html = topbar('Monthly report') + `<main class="page"><div class="month-nav"><button class="icon-btn" data-act="spend-prev" aria-label="Previous month">${icon('left')}</button>
    <div class="center"><div class="mid">Report ${esc(C.fmtMonth(cycle.end))}</div><div class="small">${C.fmtDay(cycle.start)} → ${C.fmtDay(cycle.end)}</div></div>
    <button class="icon-btn" data-act="spend-next" ${ui.spendOffset <= -12 ? 'disabled' : ''} aria-label="Next month">${icon('right')}</button></div>`;
  const sign = r.net >= 0 ? '+' : '−';
  html += card(`<div class="rp-top"><div><div class="hero-t">Spent</div><div class="hero-n"><span>${money(r.spent)}</span></div></div>
    <div class="rp-inc"><div class="hero-t">Income</div><div class="rp-n">${money(r.income)}</div></div></div>
    <div class="hero-s">Net: ${sign}${money(Math.abs(r.net))} ${esc(cur)}</div>`, 'hero green');
  if (r.spent <= 0) return html + card(`<div class="muted">No spending recorded this month</div>`) + '</main>';
  const prevName = C.fmtMonth(prev.end), diff = r.spent - r.prevSpent;
  html += card(`<div class="row-flex"><div class="grow"><b>Compared with ${esc(prevName)}</b><div class="small">${r.changePct == null ? 'No data for the month before'
    : diff >= 0 ? `You spent ${money(diff)} ${esc(cur)} more than the month before` : `You spent ${money(-diff)} ${esc(cur)} less than the month before`}</div></div>
    ${r.changePct == null ? '' : r.changePct > 0 ? pill(`▲ ${r.changePct}%`, 'bad') : r.changePct < 0 ? pill(`▼ ${-r.changePct}%`, 'good') : pill('0%')}</div>`);
  html += card(label('Top 3 categories') + r.topCategories.map((c) => `<div class="catline"><div class="row-flex"><span class="grow">${esc(c.name || 'No category')}</span><b>${money(c.amount)} · ${c.share}%</b></div>${progress(c.share / 100)}</div>`).join(''));
  html += card(label('Top 3 expenses') + r.topExpenses.map((t) => `<div class="row-flex line"><div class="grow"><div class="ellipsis">${esc(t.note || '—')}</div><div class="small">${C.fmtDay(t.day)}</div></div><b>${money(t.amount)}</b></div>`).join('') +
    ``);
  html += `<div class="btns"><button class="btn outline" data-act="share-month">Share picture</button></div>`;
  return html + '<div class="spacer"></div></main>';
}

// ---------- Search and filters (1.24) ----------

const searchBlank = (q = '') => ({ q, types: [], catIds: [], min: '', max: '', from: null, to: null, need: '', tag: '' });
const SEARCH_CAP = 300;
function searchFilter() {
  const f = ui.search;
  return { q: f.q, types: f.types, catIds: f.catIds, min: C.parseNumber(f.min) ?? null, max: C.parseNumber(f.max) ?? null, from: f.from, to: f.to, need: f.need, tag: f.tag };
}
function searchOut() {
  const ts = R.data.txns.map((t) => ({ id: t.id, type: t.type, base: R.base(t), note: t.note || '', categoryId: t.categoryId ?? null, walletId: t.walletId, epochDay: t.epochDay, need: t.need || '', tags: R.tagsOf(t) }));
  const res = X.filterTxns(ts, searchFilter(), (id) => R.categoryLabel(id));
  const f = ui.search, any = f.types.length || f.catIds.length || f.min || f.max || f.from != null || f.to != null || f.need || f.tag;
  if (!res.list.length) return f.q.trim() || any ? `<p class="empty">Nothing found</p>` : '';
  const byId = new Map(R.data.txns.map((t) => [t.id, t]));
  return card(`<div class="row-flex"><div class="grow">${res.list.length} results</div><b>Total spent ${money(res.total)} ${esc(base())}</b></div>`, 'tonal') +
    card(res.list.slice(0, SEARCH_CAP).map((t) => txnRow(byId.get(t.id))).join('')) +
    (res.list.length > SEARCH_CAP ? `<div class="small pad">Showing the first 300</div>` : '');
}
function searchChip(label_, value, act, key) {
  return `<button type="button" class="chip ${value ? 'on' : ''}" data-act="${act}">${esc(value ? `${label_}: ${value}` : label_)}</button>` +
    (value && key ? `<button type="button" class="chip-x" data-act="sr-clear-one" data-k="${key}" aria-label="Clear">×</button>` : '');
}
function searchPage() {
  if (!ui.search) ui.search = searchBlank();
  const f = ui.search;
  const any = f.types.length || f.catIds.length || f.min || f.max || f.from != null || f.to != null || f.need || f.tag;
  const amountText = (C.parseNumber(f.min) != null || C.parseNumber(f.max) != null) ? `${f.min || '…'} – ${f.max || '…'}` : '';
  const dateText = f.from != null || f.to != null ? `${f.from != null ? C.fmtDay(f.from) : '…'} – ${f.to != null ? C.fmtDay(f.to) : '…'}` : '';
  return topbar('Search') + `<main class="page"><div class="pad"><input class="search" id="sr-q" type="search" placeholder="Search notes, categories, tags or amounts" value="${esc(f.q)}"></div>
    <div class="fchips sr-chips">
      <button type="button" class="chip ${f.types.includes('EXPENSE') ? 'on' : ''}" data-act="sr-type" data-k="EXPENSE">Expense</button>
      <button type="button" class="chip ${f.types.includes('INCOME') ? 'on' : ''}" data-act="sr-type" data-k="INCOME">Income</button>
      ${searchChip('Category', f.catIds.length ? String(f.catIds.length) : '', 'sr-cat', 'cat')}
      ${searchChip('Amount', amountText, 'sr-amount', 'amount')}
      ${searchChip('Date', dateText, 'sr-date', 'date')}
      ${searchChip('Need/Want', f.need === 'NEED' ? 'Need' : f.need === 'WANT' ? 'Want' : '', 'sr-need', 'need')}
      ${searchChip('Tag', f.tag ? '#' + f.tag : '', 'sr-tag', 'tag')}
      ${any ? `<button type="button" class="btn text" data-act="sr-clear">Clear all</button>` : ''}
    </div><div id="sr-out">${searchOut()}</div><div class="spacer"></div></main>`;
}
function searchCatSheet() {
  const cats = R.categories(), sel = new Set(ui.search.catIds);
  const row = (c) => `<label class="check"><input type="checkbox" name="cat" value="${c.id}" ${sel.has(c.id) ? 'checked' : ''}><span>${esc(R.categoryLabel(c.id))}</span></label>`;
  const ordered = cats.filter((c) => !c.parentId).sort((a, b) => a.sort - b.sort).flatMap((c) => [c, ...cats.filter((x) => x.parentId === c.id).sort((a, b) => a.sort - b.sort)]);
  sheet({
    title: 'Category', body: ordered.map(row).join(''),
    onSave: (root) => {
      const ids = [...root.querySelectorAll('[name="cat"]:checked')].map((x) => +x.value);
      // A top-level category also picks the ones inside it.
      const all = new Set(ids);
      for (const id of ids) for (const c of cats) if (c.parentId === id) all.add(c.id);
      ui.search.catIds = [...all]; render();
    },
  });
}
function searchAmountSheet() {
  sheet({
    title: 'Amount', body: numField('smin', 'From', ui.search.min, { suffix: base() }) + numField('smax', 'To', ui.search.max, { suffix: base() }),
    onSave: (root) => { ui.search.min = val(root, 'smin').trim(); ui.search.max = val(root, 'smax').trim(); render(); },
  });
}
function searchDateSheet() {
  sheet({
    title: 'Date', body: dateField('sfrom', 'From', ui.search.from) + dateField('sto', 'To', ui.search.to),
    onSave: (root) => { ui.search.from = C.fromIso(val(root, 'sfrom')) ?? null; ui.search.to = C.fromIso(val(root, 'sto')) ?? null; render(); },
  });
}
function searchNeedSheet() {
  sheet({
    title: 'Need/Want', body: chips('sneed', [['', 'Either'], ['NEED', 'Need'], ['WANT', 'Want']], ui.search.need),
    onSave: (root) => { ui.search.need = chipVal(root, 'sneed') || ''; render(); },
  });
}
function searchTagSheet() {
  const tags = R.allTags().map((x) => x.name);
  sheet({
    title: 'Tag', body: tags.length ? chips('stag', [['', 'Any'], ...tags.map((x) => [x, '#' + x])], ui.search.tag) : `<p class="empty">Nothing found</p>`,
    onSave: (root) => { ui.search.tag = chipVal(root, 'stag') || ''; render(); },
  });
}

/** Every transaction of the month at the very bottom. Closed until you open it; newest first unless you pick another order. */
function timelineCard(txns) {
  const sorts = [['new', 'Newest'], ['old', 'Oldest'], ['big', 'Biggest'], ['cat', 'By category']];
  const cmp = {
    new: (a, b) => b.epochDay - a.epochDay || b.createdAt - a.createdAt,
    old: (a, b) => a.epochDay - b.epochDay || a.createdAt - b.createdAt,
    big: (a, b) => R.base(b) - R.base(a),
    cat: (a, b) => R.categoryLabel(a.categoryId).localeCompare(R.categoryLabel(b.categoryId)) || b.epochDay - a.epochDay,
  }[ui.tlSort] || ((a, b) => b.epochDay - a.epochDay);
  const head = `<button type="button" class="btn text wide" data-act="tl-toggle"><b>Timeline (${txns.length})</b> ${ui.tlOpen ? '▲' : '▼'}</button>`;
  if (!ui.tlOpen) return card(head);
  return card(head + `<div class="chips">${sorts.map(([v, l]) => `<button type="button" class="chip ${ui.tlSort === v ? 'on' : ''}" data-act="tl-sort" data-v="${v}">${l}</button>`).join('')}</div>`) +
    txns.slice().sort(cmp).map(txnRow).join('');
}

function spendList(txns) {
  const q = ui.spendSearch.trim().toLowerCase();
  const shown = txns.filter((t) => (ui.spendFilter == null || String(topOf(t.categoryId) ?? 'none') === String(ui.spendFilter)) &&
    (!q || t.note.toLowerCase().includes(q) || R.categoryLabel(t.categoryId).toLowerCase().includes(q)));
  if (!q) return '';
  if (!shown.length) return `<p class="empty">Nothing here yet.</p>`;
  const groups = {};
  for (const t of shown) (groups[t.epochDay] ||= []).push(t);
  const today = C.todayEpoch();
  return Object.keys(groups).map(Number).sort((a, b) => b - a).map((d) => {
    const list = groups[d].sort((a, b) => b.createdAt - a.createdAt);
    const dayTotal = list.filter((t) => t.type === 'EXPENSE').reduce((a, t) => a + R.base(t), 0);
    const title = d === today ? 'Today' : d === today - 1 ? 'Yesterday' : C.fmtWeekday(d);
    return `<div class="day-h">${title} · ${money(dayTotal)}</div>` + list.map(txnRow).join('');
  }).join('');
}

function txnRow(t) {
  const cat = R.byId(R.data.categories, t.categoryId);
  const title = (t.source === 'PIGGY' ? (t.sourceId === R.GOLD_BUCKET ? '🪙 ' : '🐷 ') : '') + (t.note || cat?.name || (t.type === 'TRANSFER' ? 'Transfer' : '—'));
  const tagText = R.tagsOf(t).map((g) => `#${g}`).join(' ');
  const extra = [t.need === 'NEED' ? 'Need' : t.need === 'WANT' ? 'Want' : '', t.how === 'CASH' ? 'Cash' : t.how === 'CARD' ? 'Card' : t.how === 'WALLET' ? 'Wallet' : '', t.where || ''].filter(Boolean);
  const sub = t.type === 'TRANSFER' ? 'Transfer' : R.categoryLabel(t.categoryId) + (t.exceptional ? ' · Exceptional' : '') + (tagText ? ` · ${tagText}` : '') + (extra.length ? ` · ${extra.join(' · ')}` : '');
  const sign = t.type === 'INCOME' ? '+' : t.type === 'EXPENSE' ? '−' : '';
  const cls = t.source === 'PIGGY' ? 'piggy-t' : t.type === 'INCOME' ? 'good-t' : t.type === 'TRANSFER' ? 'muted' : '';
  return row(title, sub, { icon: cat?.name ?? title, act: 'edit-txn', data: `data-id="${t.id}"`, trailing: `<b class="${cls}">${sign}${C.fmt(t.amount)}${t.currency !== base() ? ' ' + esc(t.currency) : ''}</b>` });
}


// ---------- Category by month ----------

/** Month, category (or tag), total, every day, and all the spending in it. */
function catMonth() {
  const s = R.S();
  ui.cmOffset = ui.cmOffset || 0;
  let cycle = C.cycleFor(C.todayEpoch(), s.cycleStart);
  for (let i = 0; i < ui.cmOffset; i++) cycle = C.previousCycle(cycle, s.cycleStart);
  const prev = C.previousCycle(cycle, s.cycleStart);
  const tops = R.categories().filter((x) => x.kind === 'EXPENSE' && x.parentId == null && x.name !== 'Piggy bank').sort((a, b) => a.sort - b.sort);
  const tags = R.allTags().map((g) => g.name);
  const sel = ui.cmKey || (tops[0] ? `c:${tops[0].id}` : null);
  const mine = (t) => t.type === 'EXPENSE' && t.source !== 'PIGGY' && t.source !== 'LOAN' && (sel?.startsWith('t:') ? R.tagsOf(t).includes(sel.slice(2)) : topOf(t.categoryId) === +(sel || '').slice(2));
  const now = R.data.txns.filter((t) => cycle.contains(t.epochDay) && mine(t)).sort((a, b) => b.epochDay - a.epochDay || b.createdAt - a.createdAt);
  const before = R.data.txns.filter((t) => prev.contains(t.epochDay) && mine(t));
  const total = now.reduce((a, t) => a + R.base(t), 0), was = before.reduce((a, t) => a + R.base(t), 0);
  const cat = sel?.startsWith('c:') ? R.byId(R.data.categories, +sel.slice(2)) : null;
  const name = cat ? cat.name : sel ? `#${sel.slice(2)}` : '';
  const pct = was > 0 ? Math.round((total - was) / was * 100) : null;
  let html = topbar('Category by month') + `<main class="page">
    <div class="month-nav"><button class="icon-btn" data-act="cm-prev" aria-label="Previous month">${icon('left')}</button>
    <div class="center"><div class="mid">${C.fmtMonth(cycle.end)} ${C.ymd(cycle.end).y}</div><div class="small">${C.fmtDay(cycle.start)} → ${C.fmtDay(cycle.end)}</div></div>
    <button class="icon-btn" data-act="cm-next" ${ui.cmOffset === 0 ? 'disabled' : ''} aria-label="Next month">${icon('right')}</button></div>`;
  if (!sel) return html + `<p class="empty">No categories yet.</p></main>`;
  html += card(chips('cmpick', [...tops.map((x) => [`c:${x.id}`, x.name]), ...tags.map((g) => [`t:${g}`, `#${g}`])], sel));
  html += card(`${label('Spent')}<div class="mid">${esc(name)}</div><div class="big">${money(total)} ${esc(base())}</div>` +
    `<div class="small">${was > 0 ? `Last month ${money(was)}` : 'Nothing last month'}</div>` +
    (pct != null ? (pct > 0 ? pill(`▲ ${pct}% vs last month`, 'bad') : pct < 0 ? pill(`▼ ${-pct}% vs last month`, 'good') : pill('＝ same as last month')) : '') +
    (cat && cat.monthlyLimit > 0 ? `<div class="small pad-t">Monthly limit ${money(cat.monthlyLimit)}</div><div class="small">${total > cat.monthlyLimit ? 'Over by ' + money(total - cat.monthlyLimit) : 'Left ' + money(cat.monthlyLimit - total)}</div>${progress(total / cat.monthlyLimit, C.level(total, cat.monthlyLimit) === 'ok' ? '' : C.level(total, cat.monthlyLimit))}` : ''));
  if (!now.length) return html + `<p class="empty">Nothing spent here this month.</p></main>`;
  const per = {};
  for (const t of now) per[t.epochDay] = (per[t.epochDay] || 0) + R.base(t);
  const vals = []; for (let d = cycle.start; d < cycle.nextStart; d++) vals.push(per[d] || 0);
  html += daysCard(vals);
  const top = Object.entries(per).sort((a, b) => b[1] - a[1])[0];
  html += `<div class="small pad-t">Most expensive day</div><div><b>${C.fmtDay(+top[0])} · ${money(top[1])} ${esc(base())}</b></div>`;
  if (cat) {
    const subs = {};
    for (const t of now) { const sc = R.byId(R.data.categories, t.categoryId); const k = sc && sc.parentId ? sc.name : 'Other'; subs[k] = (subs[k] || 0) + R.base(t); }
    const list = Object.entries(subs).sort((a, b) => b[1] - a[1]);
    if (list.length > 1) html += card(label('Inside it') + list.map(([k, v]) => `<div class="catline"><div class="row-flex"><span class="grow">${esc(k)}</span><b>${money(v)} · ${Math.floor(v / total * 100)}%</b></div>${progress(v / total)}</div>`).join(''));
  }
  const biggest = [...now].sort((a, b) => R.base(b) - R.base(a)).slice(0, 3);
  html += card(label('Biggest three') + biggest.map(txnRow).join(''));
  html += label('All of it, newest first') + now.map(txnRow).join('');
  return html + '<div class="spacer"></div></main>';
}

// ---------- Tags (projects) ----------

function tagsPage() {
  const rows = R.tagTotals();
  const max = Math.max(1, ...rows.map((r) => r.spent));
  return topbar('Tags') + `<main class="page">` +
    `<p class="small pad">Add a tag to any spending or income (like a wedding or a trip) and see its total here, across all categories.</p>` +
    (rows.length ? rows.map((r) => `<section class="card tap" data-act="open-tag" data-name="${esc(r.name)}"><div class="row-flex"><b class="grow">#${esc(r.name)}</b><b>${money(r.spent)} ${esc(base())}</b></div>
      ${progress(r.spent / max)}<div class="small">${r.count} ${r.count === 1 ? 'record' : 'records'}${r.earned > 0 ? ` · received ${money(r.earned)}` : ''}</div></section>`).join('')
      : `<p class="empty">No tags yet. When you add an expense, write a tag in the Tags box.</p>`) + `</main>`;
}

function tagDetail(c) {
  const name = c.name;
  const t = R.tagTotals().find((x) => x.name === name);
  const txns = R.data.txns.filter((x) => R.tagsOf(x).includes(name)).sort((a, b) => b.epochDay - a.epochDay);
  if (!t) return topbar(`#${name}`) + `<main class="page"><p class="empty">Nothing with this tag.</p></main>`;
  const cats = Object.entries(t.cats).sort((a, b) => b[1] - a[1]);
  return topbar(`#${name}`, `<button class="icon-btn" data-act="tag-menu" data-name="${esc(name)}" aria-label="Rename or remove">${icon('settings')}</button>`) + `<main class="page">` +
    card(`${label('Spent on this tag')}<div class="big">${money(t.spent)} ${esc(base())}</div>${t.earned > 0 ? `<div class="small">Received ${money(t.earned)} ${esc(base())}</div>` : ''}`, 'primary') +
    (cats.length ? card(label('Where it went') + `<div class="seg3">${cats.map(([, v], i) => `<i style="flex:${v};background:${CHART_COLORS[i % CHART_COLORS.length]}"></i>`).join('')}</div>` +
      cats.map(([k, v], i) => `<div class="row-flex lg"><i class="dot-c" style="background:${CHART_COLORS[i % CHART_COLORS.length]}"></i><span class="grow">${esc(k)}</span><b>${money(v)}</b><span class="small">${Math.round(v / t.spent * 100)}%</span></div>`).join('')) : '') +
    label('Records') + txns.map(txnRow).join('') + `</main>`;
}

function tagMenu(name) {
  const { el, close } = sheet({
    title: `#${name}`, body: field('newname', 'Rename tag', name),
    saveLabel: 'Rename', onSave: (root) => { const n = val(root, 'newname').trim().replace(/^#/, ''); if (!n) return 'Type a name'; R.renameTag(name, n); ui.stack = [{ r: 'more' }, { r: 'tagsPage' }]; render(); },
    onDelete: () => { R.removeTag(name); ui.stack = [{ r: 'more' }, { r: 'tagsPage' }]; render(); }, deleteLabel: 'Remove tag from everything',
  });
}

// ---------- Mark a whole group as paid ----------

function bulkSheet() {
  const today = C.todayEpoch(), cycle = C.cycleFor(today, R.S().cycleStart);
  let month = ui.bulkMonth || 0;
  const startOf = () => (month === 0 ? today : cycle.nextStart);
  const body = () => {
    const gs = R.groupPayments(startOf());
    return chips('bmonth', [[0, 'This month'], [1, 'Next month']], month, 'seg') +
      (gs.length ? gs.map((g, i) => `<div class="row tap" data-bulk="${i}"><div class="row-main"><div class="row-title"><b>${esc(g.title)}</b></div>
        <div class="row-sub">${g.items.length} ${g.items.length === 1 ? 'item' : 'items'}</div></div><b>${money(g.total)}</b><span class="chev">›</span></div>`).join('')
        : '<p class="empty">Nothing to pay in this month.</p>');
  };
  const { el, close } = sheet({ title: 'Mark a whole group as paid', body: body() });
  const redraw = () => { el.querySelector('.sheet-body').innerHTML = body(); };
  el.addEventListener('click', (e) => {
    const m = e.target.closest('[data-group="bmonth"] .chip');
    if (m) { month = +m.dataset.val; ui.bulkMonth = month; redraw(); return; }
    const r = e.target.closest('[data-bulk]');
    if (!r) return;
    const g = R.groupPayments(startOf())[+r.dataset.bulk];
    if (!g) return;
    sheet({
      title: `${g.title}: mark all as paid`,
      body: `<p>These payments will be recorded as paid now:</p>` + g.items.map((it) => `<div class="pline"><span>${esc(it.name)}${it.n > 1 ? ` × ${it.n}` : ''}</span><b>${money(it.amount)}</b></div>`).join('') +
        `<div class="pline"><span><b>Total</b></span><b>${money(g.total)} ${esc(base())}</b></div><p class="small">You can undo it right after.</p>`,
      saveLabel: 'Mark all as paid',
      onSave: () => {
        const undo = R.payGroup(g);
        ui.bulkUndo = { undo, text: `${g.title}: ${g.items.length} ${g.items.length === 1 ? 'item' : 'items'} paid · ${money(g.total)} ${base()}` };
        close(); render();
      },
    });
  });
}

// ---------- Add / edit a transaction ----------

function add(c) {
  const editing = c.id ? R.byId(R.data.txns, c.id) : null;
  const st = c.st || (c.st = initAdd(c, editing));
  const s = R.S();
  const af = s.addFields || {};
  const piggy = st.type === 'PIGGY', income = st.type === 'INCOME';
  const title = editing ? 'Edit' : income ? 'Add income' : piggy ? 'Put in piggy bank' : st.type === 'TRANSFER' ? 'Move money' : 'Add expense';
  const types = st.type === 'TRANSFER' ? [['TRANSFER', 'Transfer']] : editing ? [['EXPENSE', 'Expense'], ['INCOME', 'Income']] : [['EXPENSE', 'Expense'], ['INCOME', 'Income'], ['PIGGY', '🐷 Piggy bank']];
  const today = C.todayEpoch();
  const otherDay = st.showDate || (st.date !== today && st.date !== today - 1);
  const recent = !editing && st.type === 'EXPENSE' ? R.recentItems() : [];
  const favs = !editing && st.type === 'EXPENSE' ? R.suggestions() : [];
  const writing = false; // one step: name and amount together
  const simple = !editing && st.type !== 'PIGGY' && st.type !== 'TRANSFER';
  const hid = (on) => (on ? ' hidden' : '');
  const showPad = true; // the phone's own keyboard, always: no custom keypad
  const goals = [[-1, 'General piggy bank']].concat(s.goalAmount > 0 ? [[0, s.goalName || 'My goal']] : [], (s.goals || []).map((g) => [g.id, g.name]));
  return `${topbar(title, editing ? `<button class="icon-btn" data-act="del-txn" aria-label="Delete">${icon('del')}</button>` : '')}
  <main class="page form" id="add">
    ${editing?.source ? `<p class="small">This was recorded from a bill, installment, gam'eya, loan or your piggy bank.</p>` : ''}
    ${favs.length ? `<div class="small">Your usual: tap to add, hold to remove</div><div class="chips favs">${favs.map((g, i) => `<button type="button" class="chip" data-act="fav-add" data-i="${i}">${esc(g.note)} ${C.fmt(g.amount)}</button>`).join('')}</div>` : ''}
    <div class="small" id="intent"></div>
    ${chips('type', types, st.type, 'seg')}
    <div hidden><div class="amount" id="amt"></div><div class="small" id="qnote"></div></div>
    ${piggy ? '' : field('note', income ? 'What is it?' : 'What did you buy?', st.noteField, { ph: income ? 'salary' : 'koshary' })}
    <label class="field"><span>Amount</span>
      <div class="input-wrap"><input id="quick" name="quick" value="${esc(st.input)}" placeholder="0" autocomplete="off" enterkeyhint="done" inputmode="decimal"></div></label>
    ${recent.length ? `<div class="small">Bought before: tap one</div><div class="chips recent">${recent.map((r, i) => `<button type="button" class="chip" data-act="recent-pick" data-i="${i}">${esc(r.note)} · ${C.fmt(r.amount)}</button>`).join('')}</div>` : ''}
    <div id="cats"${hid(writing)}></div>
    <div id="borrow"></div>
    ${piggy ? label('Goes to') + chips('goal', goals, st.goal ?? -1) + field('note', 'Note (optional)', st.noteField) : ''}
    <div${hid(writing)}>
    ${R.currencies().length > 1 ? label('Currency') + chips('currency', R.currencies().map((x) => [x, x]), st.currency) + `<div class="small" id="conv"></div>` : ''}
    ${label('Date')}${chips('day', [[today, 'Today'], [today - 1, 'Yesterday'], ['other', 'Other day']], otherDay ? 'other' : st.date)}
    ${otherDay ? dateField('date', 'Pick a day', st.date) : `<input type="hidden" name="date" value="${C.isoOf(st.date)}">`}
    ${simple ? `<div class="opt-toggle" data-act="add-opt"><div class="grow"><b>${esc(tr('Optional details'))}</b><div class="small">${esc(tr('Need or want, tags, one-off, how and where'))}</div></div><span>${st.optOpen ? '⌃' : '⌄'}</span></div>` : ''}
    <div${hid(simple && !st.optOpen)} class="opt-box">
    ${!piggy && st.type === 'EXPENSE' ? `<label class="switch-row"><span>Exceptional (one-off)<span class="small">A big one-off, like a trip or a repair. It still comes off your balance, but it is left out of your usual pace and the "money runs out" guess.</span></span><input type="checkbox" name="exceptional" ${st.exceptional ? 'checked' : ''}></label>` : ''}
    ${piggy ? '' : tagField(st.tags)}
    ${!piggy && af.need && st.type === 'EXPENSE' ? label('Need or want?') + chips('need', [['NEED', 'Need'], ['WANT', 'Want']], st.need || '') : ''}
    ${!piggy && af.how ? label(income ? 'Received how?' : 'Paid how?') + chips('how', [['CASH', 'Cash'], ['CARD', 'Card'], ['WALLET', 'Mobile wallet']], st.how || '') : ''}
    ${!piggy && af.where ? field('where', income ? 'Came from' : 'Where', st.where || '', { ph: income ? 'who or what' : 'shop or place' }) : ''}
    </div></div>
    ${writing ? `<button class="btn filled wide" data-act="add-review">${esc(tr('Review before saving'))}</button>`
      : `<button class="btn filled wide" data-act="save-txn">${piggy ? 'Save in piggy bank' : 'Save'}</button>${simple ? `<button class="btn outline wide" data-act="save-txn-more">${esc(tr('Save and add another'))}</button>` : ''}`}
    <div class="spacer"></div>
  </main>`;
}

/** A tag (project) field: type words separated by commas, or tap one you used before. */
function tagField(tags) {
  const known = R.allTags().slice(0, 10).map((g) => g.name);
  return field('tags', 'Tags (optional)', (tags || []).join(', '), { ph: 'wedding, trip' }) +
    (known.length ? `<div class="chips tagpick">${known.map((n) => `<button type="button" class="chip" data-act="tag-pick" data-name="${esc(n)}">#${esc(n)}</button>`).join('')}</div>` : '');
}
const parseTags = (text) => R.normTags(String(text).split(/[,،]/));

function initAdd(c, t) {
  const s = R.S();
  if (t) {
    const cat = R.byId(R.data.categories, t.categoryId);
    return { exceptional: !!t.exceptional, type: t.type, input: String(t.amount), noteField: t.note, categoryId: t.categoryId, parentId: cat ? (cat.parentId ?? cat.id) : null, byHand: true, walletId: t.walletId, toWalletId: t.toWalletId, currency: t.currency, date: t.epochDay, person: '', due: null, tags: t.tags || [], need: t.need || '', how: t.how || '', where: t.where || '', goal: -1 };
  }
  const st = { type: c.type === 'INCOME' ? 'INCOME' : c.type === 'PIGGY' ? 'PIGGY' : 'EXPENSE', need: '', how: '', where: '', goal: -1, showDate: false, input: '', noteField: '', categoryId: null, parentId: null, byHand: false, walletId: 0, toWalletId: null, currency: s.baseCurrency, date: c.date ?? C.todayEpoch(), person: '', due: null, tags: [] };
  if (st.type === 'EXPENSE' && s.lastCategory) {
    const cat = R.categories().find((x) => x.id === s.lastCategory);
    if (cat) { st.categoryId = cat.id; st.parentId = cat.parentId ?? cat.id; }
  }
  if (c.amount) st.input = String(c.amount);
  if (c.wallet) st.walletId = c.wallet;
  st.step = 'review';
  return st;
}

function addRefresh() {
  const c = cur();
  const st = c.st;
  const root = $('#add');
  if (!root) return;
  const q0 = C.parseQuick(st.input);
  // Typing a sentence in the first field works too: "koshary 60", "salary 9000", "borrowed 3000 from Sam".
  const si = st.type === 'PIGGY' ? null : C.parseIntent(st.noteField);
  const q = q0.amount != null ? q0 : { amount: si?.amount ?? null, note: q0.note };
  $('#amt').textContent = `${q.amount != null ? C.fmt(q.amount) : '0'} ${st.currency}`;
  $('#amt').classList.toggle('muted', q.amount == null);
  $('#qnote').textContent = q0.note && !st.noteField ? `Note: ${q0.note}` : '';
  const hint = $('#intent');
  if (hint) {
    const loan = !c.id && !st.typeHand && si && (si.kind === 'BORROWED' || si.kind === 'LENT');
    hint.textContent = !st.noteField.trim() || c.id ? '' : loan ? (si.kind === 'BORROWED' ? 'A loan: you borrowed. You will see the repayment schedule before anything is saved.' : 'A loan: you lent. You will see the repayment schedule before anything is saved.')
      : '';
  }
  const itemName = (si && q0.amount == null ? si.note : st.noteField.trim()) || q0.note;
  if (!st.byHand && itemName && st.type !== 'TRANSFER' && st.type !== 'PIGGY') {
    const g = R.guessCategory(itemName, st.type);
    if (g) { st.categoryId = g; const cat = R.byId(R.data.categories, g); st.parentId = cat.parentId ?? cat.id; }
  }
  if (st.type !== 'TRANSFER' && st.type !== 'PIGGY') {
    const kind = st.type === 'INCOME' ? 'INCOME' : 'EXPENSE';
    const cats = R.categories().filter((x) => x.kind === kind && x.name !== 'Piggy bank' && x.name !== 'From piggy bank').sort((a, b) => a.sort - b.sort);
    const parents = cats.filter((x) => x.parentId == null);
    const subs = cats.filter((x) => x.parentId != null && x.parentId === st.parentId);
    $('#cats').innerHTML = label('Category') + chips('parent', parents.map((x) => [x.id, (catEmoji(x) ? catEmoji(x) + ' ' : '') + x.name]), st.parentId) +
      (subs.length ? chips('sub', subs.map((x) => [x.id, (catEmoji(x) ? catEmoji(x) + ' ' : '') + x.name]), st.categoryId, 'subs') : '');
  } else $('#cats').innerHTML = '';
  const catName = R.byId(R.data.categories, st.categoryId)?.name ?? '';
  const isBorrowed = st.type === 'INCOME' && catName.toLowerCase() === 'borrowed' && !c.id;
  const bw = $('#borrow');
  if (isBorrowed && !bw.dataset.on) {
    bw.dataset.on = '1';
    bw.innerHTML = field('person', 'Borrowed from', st.person) + dateField('due', 'Pay back by (optional)', st.due) + `<p class="small">This also goes to Owe → Loans as money you owe.</p>`;
  } else if (!isBorrowed) { bw.dataset.on = ''; bw.innerHTML = ''; }
  const conv = $('#conv');
  if (conv) conv.textContent = st.currency !== base() && q.amount != null ? `= ${C.fmt(q.amount * R.rateOf(st.currency))} ${base()}` : '';
  st.isBorrowed = isBorrowed;
}

function saveTxn(another = false) {
  const c = cur();
  const st = c.st;
  const root = $('#add');
  st.noteField = val(root, 'note');
  // A sentence can mean income or a loan. A loan always opens its form with the schedule first.
  if (!c.id && !st.typeHand && st.type === 'EXPENSE' && st.noteField.trim()) {
    const si = C.parseIntent(st.noteField);
    const pq = C.parseQuick(st.input);
    const amt = pq.amount ?? si.amount;
    if ((si.kind === 'BORROWED' || si.kind === 'LENT') && amt > 0) { back(); return newLoan({ dir: si.kind, person: si.person, amount: amt }); }
    if (si.kind === 'INCOME' && si.confident) { st.type = 'INCOME'; st.categoryId = R.guessCategory(si.note, 'INCOME'); st.byHand = false; if (!st.categoryId) { st.parentId = null; toast('Pick a category'); return render(); } }
  }
  if (st.type === 'PIGGY') {
    const pq = C.parseQuick(st.input);
    if (!(pq.amount > 0)) return toast('Type an amount first');
    R.savePiggyTxn({ amount: pq.amount * R.rateOf(st.currency), goalId: st.goal ?? -1, epochDay: st.date, note: st.noteField.trim() });
    toast('Saved in your piggy bank');
    return back();
  }
  if (st.isBorrowed) { st.person = val(root, 'person'); st.due = C.fromIso(val(root, 'due')); }
  const q0 = C.parseQuick(st.input);
  const sq = q0.amount == null && st.noteField.trim() ? C.parseIntent(st.noteField) : null;
  const amount = q0.amount ?? sq?.amount ?? null;
  const note = (sq ? sq.note : st.noteField.trim()) || q0.note;
  if (!(amount > 0)) return toast('Type an amount first');
  if (st.type !== 'TRANSFER' && !st.categoryId) return toast('Pick a category');
  if (st.isBorrowed && !st.person.trim()) return toast('Who did you borrow from?');
  if (st.isBorrowed) {
    R.addLoan({ person: st.person.trim(), lent: false, amount: amount * R.rateOf(st.currency), walletId: 0, day: st.date, due: st.due, note });
  } else {
    const oldCopy = c.id ? { ...R.byId(R.data.txns, c.id) } : null;
    const saved = R.saveTxn({
      ...(c.id ? { id: c.id } : {}), type: st.type, amount, currency: st.currency, rate: R.rateOf(st.currency), walletId: st.walletId || 0,
      toWalletId: st.type === 'TRANSFER' ? st.toWalletId : null, tags: parseTags(val(root, 'tags')),
      ...(st.type === 'EXPENSE' ? { exceptional: checked(root, 'exceptional') } : { exceptional: false }),
      ...($('[data-group="need"]', root) ? { need: chipVal(root, 'need') || '' } : {}), ...($('[data-group="how"]', root) ? { how: chipVal(root, 'how') || '' } : {}), ...($('[name="where"]', root) ? { where: val(root, 'where').trim() } : {}), categoryId: st.type === 'TRANSFER' ? null : st.categoryId, note, epochDay: st.date,
    });
    if (st.type === 'EXPENSE' && !c.id) checkOverBudget();
    if (another && !c.id) { delete c.st; render(); } else back();
    // Undo puts it back the way it was: a new entry is removed, an edited one gets its old values.
    if (saved) toastUndo('Saved', () => { if (oldCopy) R.saveTxn(oldCopy); else { const x = R.byId(R.data.txns, saved.id); if (x) R.deleteTxn(x); } });
    return;
  }
  back();
}

function checkOverBudget() {
  const s = R.S();
  if (!s.budgetAlert) return;
  const h = R.home();
  const b = h.budget;
  if (h.free >= 0 || b.budget <= 0) return;
  const today = C.isoOf(h.today);
  if (s.overAlert === today) return;
  s.overAlert = today;
  R.changed();
  setTimeout(() => toast(`Your free money is used up by ${money(-h.free)} ${base()}.`, 6000), 300);
}

// ---------- Bills ----------

function billsTab() {
  const s = R.S();
  const today = C.todayEpoch();
  const cycle = C.cycleFor(today, s.cycleStart);
  const list = [...R.data.bills].sort((a, b) => a.nextDue - b.nextDue);
  const monthly = list.reduce((a, b) => a + C.monthlyShare(b.amount * R.rateOf(b.currency), b.frequency, b.everyN), 0);
  const leftThis = list.reduce((a, b) => a + C.occurrences(b.nextDue, b.frequency, b.everyN, b.nextDue, cycle.nextStart, b.anchorDay).length * b.amount * R.rateOf(b.currency), 0);
  let html = card(`<div class="row-flex"><div class="grow">${label('Per month on average')}<div class="big">${money(monthly)} ${base()}</div></div>
    <div class="right"><div class="small">left to pay this month</div><b>${money(leftThis)}</b></div></div>
    <div class="small">Yearly and quarterly bills are spread over the months, so they never surprise you.</div>`, 'primary');
  if (!list.length) html += `<p class="empty">No bills yet. Add internet, mobile, electricity, Netflix, the gym...</p>`;
  html += list.map((b) => {
    const days = b.nextDue - today;
    const p = days < 0 ? pill('late', 'bad') : days === 0 ? pill('today', 'warn') : days <= 3 ? pill(`in ${days} d`, 'warn') : '';
    return row(b.name, `${C.describeFreq(b.frequency, b.everyN)} · due ${C.fmtDay(b.nextDue)}${b.kind === 'SUB' ? ' · subscription' : ''}`, {
      icon: b.name, act: 'edit-bill', data: `data-id="${b.id}"`,
      trailing: `${p}<b>${b.variable ? '~' : ''}${C.fmt(b.amount)}</b><button class="btn text" data-act="pay-bill" data-id="${b.id}">Paid</button>`,
    });
  }).join('');
  return html + '<div class="spacer"></div>' + fab('Bill', 'edit-bill', 'data-id="0"');
}

function billEditor(b) {
  const isNew = !b || !b.id;
  const today = C.todayEpoch();
  b = b || { id: 0, name: '', amount: 0, currency: base(), frequency: 'MONTHLY', everyN: 30, anchorDay: C.ymd(today).d, nextDue: today, categoryId: null, walletId: null, remindDays: 1, variable: false, kind: 'BILL', autoPost: false };
  const body = chips('kind', [['BILL', 'Bill'], ['SUB', 'Subscription']], b.kind, 'seg') +
    field('name', 'Name', b.name) +
    numField('amount', 'Amount', b.amount, { suffix: b.currency }) +
    check('variable', 'Amount changes (use the average of the last 3)', b.variable) +
    check('autoPost', 'Record it by itself', !!b.autoPost && !b.variable) +
    `<div class="small" id="autopost-note"></div>` +
    (R.currencies().length > 1 ? chips('currency', R.currencies().map((x) => [x, x]), b.currency) : '') +
    label('Repeats') + chips('freq', C.FREQS, b.frequency) +
    `<div id="everyn" ${b.frequency === 'EVERY_N_DAYS' ? '' : 'hidden'}>${numField('everyN', 'Every how many days', b.everyN, { int: true })}</div>
    <div class="small" id="share"></div>` +
    dateField('due', 'Next due date', b.nextDue) +
    numField('remind', 'Remind me days before', b.remindDays, { int: true, keepZero: true }) +

    (isNew ? '' : `<button type="button" class="btn tonal" data-act="skip-bill" data-id="${b.id}">Skip this time</button>`);
  const { el } = sheet({
    title: isNew ? 'New bill' : b.name, body,
    onDelete: isNew ? null : () => R.deleteBill(b),
    onSave: (root) => {
      const amount = num(root, 'amount');
      const name = val(root, 'name').trim();
      if (!name) return 'Give it a name';
      if (!(amount > 0)) return 'Type the amount';
      const due = C.fromIso(val(root, 'due')) ?? today;
      const freq = chipVal(root, 'freq') || 'MONTHLY';
      R.saveBill({
        ...b, name, amount, kind: chipVal(root, 'kind') || 'BILL', frequency: freq, everyN: Math.max(parseInt(val(root, 'everyN')) || 30, 1),
        nextDue: due, anchorDay: C.ymd(due).d, walletId: null,
        remindDays: Math.min(Math.max(parseInt(val(root, 'remind')) || 0, 0), 30), variable: checked(root, 'variable'), autoPost: checked(root, 'autoPost') && !checked(root, 'variable'),
        currency: chipVal(root, 'currency') || b.currency, categoryId: b.categoryId ?? R.guessCategory(name, 'EXPENSE'),
      });
    },
  });
  const upd = () => {
    const f = chipVal(el, 'freq');
    $('#everyn', el).hidden = f !== 'EVERY_N_DAYS';
    const vary = checked(el, 'variable'), ap = $('[name="autoPost"]', el);
    if (vary) ap.checked = false;
    ap.disabled = vary;
    $('#autopost-note', el).textContent = vary ? 'Not available when the amount changes every time (like electricity), because the app does not know the amount.' : 'On the due day the app records it as an expense by itself. You will get a notice when it does.';
    const a = num(el, 'amount'), n = Math.max(parseInt(val(el, 'everyN')) || 30, 1);
    $('#share', el).textContent = a > 0 ? `≈ ${C.fmt(C.monthlyShare(a, f, n))} a month · ${C.fmt(C.monthlyShare(a, f, n) * 12)} a year` : '';
  };
  el.addEventListener('input', upd);
  el.addEventListener('click', () => setTimeout(upd));
  upd();
}

function payVariableBill(b) {
  sheet({
    title: `Pay ${b.name}`, saveLabel: 'Paid',
    body: numField('amount', 'Amount this time', Math.round(R.estimate(b) * 100) / 100, { suffix: b.currency }),
    onSave: (root) => { const a = num(root, 'amount'); if (!(a > 0)) return 'Type the amount'; R.payBill(b, a); },
  });
}

// ---------- Commitments: bills, installments, gam'eya, loans ----------

function commit() {
  const tabs = ['This month', 'Bills', 'Installments', "Gam'eya", 'Loans'];
  return `<h1 class="title pad-t">Commitments</h1><div class="subtabs">${tabs.map((t, i) => `<button class="${ui.commitTab === i ? 'on' : ''}" data-act="commit-tab" data-i="${i}">${t}</button>`).join('')}</div>` +
    [commitOverview, billsTab, installmentsTab, circlesTab, loansTab][ui.commitTab]();
}

// ---------- Commitments overview: left to pay, calendar, later / paid ----------

const WEEK = ['Sa', 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr'];
const iconStore = {
  get() { try { return JSON.parse(localStorage.getItem('pocketta.icons') || '{}'); } catch { return {}; } },
  set(k, v) {
    const m = iconStore.get();
    if (v) m[k] = v; else delete m[k];
    try { localStorage.setItem('pocketta.icons', JSON.stringify(m)); } catch { toast('Not enough room to keep the picture'); }
  },
};
/** Which collapsible group an item belongs to: [key, title]. */
function commitGroupOf(kind, refId, name) {
  if (kind === 'SUB') return ['subs', 'Subscriptions'];
  if (kind === 'BILL') return ['bills', 'Bills'];
  if (kind === 'CIRCLE') return ['circles', "Gam'eya"];
  if (kind === 'LOAN') return ['loans', 'Loans'];
  if (kind === 'CARD') return ['cards', 'Credit cards'];
  if (kind === 'INCOME') return ['income', 'Income'];
  const inst = R.data.installments.find((x) => x.id === refId);
  const lab = inst && inst.provider && inst.provider.trim() ? inst.provider.trim() : (inst ? inst.type : name || 'Installments');
  return ['p:' + lab.toLowerCase(), lab];
}
const payKind = (k) => (k === 'SUB' || k === 'BILL' ? 'BILL' : k === 'CARD' || k === 'INSTALLMENT' ? 'INSTALLMENT' : k === 'CIRCLE' ? 'CIRCLE' : null);
const iconKey = (i) => ({ BILL: 'b', SUB: 'b', INSTALLMENT: 'i', CARD: 'i', CIRCLE: 'c', LOAN: 'l' }[i.kind] || 's') + (i.kind === 'INCOME' ? '' : i.refId);

function commitBadge(i, size = 44) {
  const img = iconStore.get()[iconKey(i)];
  const b = C.badgeFor(i.name, i.kind);
  const st = `width:${size}px;height:${size}px;border-radius:${Math.round(size * 0.3)}px`;
  if (img) return `<img class="cbadge" style="${st}" src="${img}" alt="">`;
  if (b.letter) return `<span class="cbadge" style="${st};background:${b.color};font-size:${Math.round(size * (b.letter.length > 1 ? 0.34 : 0.46))}px">${esc(b.letter)}</span>`;
  return `<span class="cbadge emo" style="${st};font-size:${Math.round(size * 0.5)}px">${b.emoji}</span>`;
}

function commitItems(off = 0) {
  const s = R.S(), today = C.todayEpoch();
  let cycle = C.cycleFor(today, s.cycleStart);
  for (let k = 0; k < off; k++) cycle = C.nextCycle(cycle, s.cycleStart);
  for (let k = 0; k > off; k--) cycle = C.previousCycle(cycle, s.cycleStart);
  const lo = off === 0 ? -1e9 : cycle.start; // other months: only that month's own payments
  const out = [];
  const push = (o) => { const [gk, gt] = commitGroupOf(o.kind, o.refId, o.name); out.push({ incoming: false, payable: false, paid: false, gk, gt, ...o }); };
  for (const b of off < 0 ? [] : R.data.bills) {
    C.occurrences(b.nextDue, b.frequency, b.everyN, b.nextDue, cycle.nextStart, b.anchorDay).forEach((d, idx) => {
      if (d >= lo) push({ kind: b.kind === 'SUB' ? 'SUB' : 'BILL', refId: b.id, name: b.name, sub: C.describeFreq(b.frequency, b.everyN), amount: b.amount * R.rateOf(b.currency), date: d, payable: idx === 0 && (off === 0 || off === 1) });
    });
  }
  for (const i of off < 0 ? [] : R.data.installments) {
    const kind = String(i.type).toLowerCase() === 'credit card' ? 'CARD' : 'INSTALLMENT';
    C.plan(i.amount, i.total, i.paid, i.firstDue).unpaidDueIn(lo, cycle.nextStart).forEach((d, idx) =>
      push({ kind, refId: i.id, name: i.name, sub: `${i.paid + idx + 1} of ${i.total}`, amount: i.amount, date: d, payable: idx === 0 && (off === 0 || off === 1) }));
  }
  for (const c of off < 0 ? [] : R.data.circles) {
    const cir = C.circle(c);
    cir.plan.unpaidDueIn(lo, cycle.nextStart).forEach((d, idx) =>
      push({ kind: 'CIRCLE', refId: c.id, name: c.name, sub: `Gam'eya · ${cir.dueMonthNumber(d)} of ${c.months}`, amount: c.share, date: d, payable: idx === 0 && (off === 0 || off === 1) }));
  }
  for (const l of off < 0 ? [] : R.data.loans) {
    if (l.closed) continue;
    const lent = l.direction === 'LENT';
    if (!lent && !R.loanRecorded(l) && l.countInBudget === false) continue;
    const rows = R.loanRows(l.id), done = rows.filter(C.instIsPaid).length;
    rows.filter((r) => !C.instIsPaid(r)).forEach((r, k) => {
      if (r.dueDay >= cycle.nextStart || r.dueDay < lo) return;
      push({ kind: 'LOAN', refId: l.id, name: l.person, sub: rows.length > 1 ? `${done + k + 1} of ${rows.length}` : lent ? 'They owe you' : 'You owe', amount: C.instRemaining(r), date: r.dueDay, incoming: lent });
    });
  }
  // Your gam'eya turn: the payout is money coming in, in the month of your turn, until you mark it received.
  for (const c of off < 0 ? [] : R.data.circles) {
    if (c.payoutReceived) continue;
    const cc = C.circle(c), d = cc.payoutDate;
    if (d < lo || d >= cycle.nextStart) continue;
    push({ kind: 'CIRCLE', refId: c.id, name: c.name, sub: "Gam'eya payout", amount: cc.payout, date: d, incoming: true });
  }
  const inCycle = R.data.txns.filter((t) => cycle.contains(t.epochDay));
  for (const t of inCycle) {
    if (t.type !== 'EXPENSE') continue;
    let kind;
    if (t.source === 'BILL') kind = R.data.bills.find((b) => b.id === t.sourceId)?.kind === 'SUB' ? 'SUB' : 'BILL';
    else if (t.source === 'INSTALLMENT') kind = String(R.data.installments.find((i) => i.id === t.sourceId)?.type).toLowerCase() === 'credit card' ? 'CARD' : 'INSTALLMENT';
    else if (t.source === 'CIRCLE') kind = 'CIRCLE';
    else continue;
    push({ kind, refId: t.sourceId, name: t.note, sub: 'Paid', amount: t.amount * (t.rate || 1), date: t.epochDay, paid: true });
  }
  // Gam'eya payout already collected this cycle stays on the list as received money.
  for (const t of inCycle) if (t.type === 'INCOME' && t.source === 'CIRCLE') push({ kind: 'INCOME', refId: t.sourceId, name: t.note || "Gam'eya", sub: X.GAMEYA_SUB + ' · Received', amount: R.base(t), date: t.epochDay, paid: true, incoming: true });
  const got = inCycle.find((t) => t.source === 'SALARY');
  if (got) push({ kind: 'INCOME', refId: 0, name: 'Salary', sub: 'Received', amount: got.amount * (got.rate || 1), date: got.epochDay, paid: true, incoming: true });
  else if (off >= 0) {
    const d = R.salaryDateIn(cycle, s.salaryDay);
    if (d != null && R.salaryFor(d) > 0) push({ kind: 'INCOME', refId: 0, name: 'Salary', sub: 'Expected', amount: R.salaryFor(d), date: d, incoming: true });
  }
  return { out, cycle, today };
}

/** Everyday expenses and income (not bill/installment payments) on one day, so a tapped calendar day shows what was added. */
const plainTxnsOn = (d) => R.data.txns.filter((t) => t.epochDay === d && !t.source && t.type !== 'TRANSFER');

/** An item can be ticked when it is an unpaid payment of this month (not income, not a loan). */
const selectable = (i, off) => (off === 0 || (off === 1 && i.payable)) && !i.paid && !i.incoming && payKind(i.kind) != null;
const selKey = (i) => `${i.kind}:${i.refId}:${i.date}`;

/** Selected items as payment lines for R.payGroup: one line per item with a count. */
function selectedLines(items) {
  const m = new Map();
  for (const i of items) {
    const k = payKind(i.kind) + i.refId;
    const l = m.get(k) || { kind: payKind(i.kind), id: i.refId, name: i.name, n: 0, amount: 0 };
    l.n++; l.amount += i.amount; m.set(k, l);
  }
  return [...m.values()];
}

/** "Done by" and what is left, for a group of installments. */
function groupPayoff(gk) {
  let end = null, left = 0;
  const upd = (p) => { if (p.done) return; left += p.remainingAmount; end = end == null || p.endDate > end ? p.endDate : end; };
  if (gk === 'circles') R.data.circles.forEach((c) => upd(C.circle(c).plan));
  else if (gk === 'cards' || gk.startsWith('p:')) {
    R.data.installments.forEach((i) => { if (commitGroupOf(String(i.type).toLowerCase() === 'credit card' ? 'CARD' : 'INSTALLMENT', i.id, i.name)[0] === gk) upd(C.plan(i.amount, i.total, i.paid, i.firstDue)); });
  } else return null;
  return end == null ? null : { end, left };
}

function commitOutlook(off) {
  const s = R.S(), rows = [];
  for (let o = 0; o < 4; o++) {
    const { out, cycle } = commitItems(o);
    rows.push({ o, name: C.fmtMonth(cycle.start), total: out.filter((i) => !i.incoming).reduce((a, i) => a + i.amount, 0) });
  }
  const max = Math.max(...rows.map((r) => r.total), 1);
  const bars = rows.map((r) => `<button class="ob ${r.o === off ? 'on' : ''}" data-act="commit-goto" data-o="${r.o}"><i style="height:${Math.max(6, Math.round(r.total / max * 70))}px"></i><span>${esc(r.name)}</span><b>${money(r.total)}</b></button>`).join('');
  let note = '';
  if (s.salary > 0 && rows[1].total > 0) note = `<div class="small">${esc(rows[1].name)} · ${Math.round(rows[1].total / s.salary * 100)}% of your salary</div>`;
  const drop = rows.slice(1).findIndex((r, k) => k + 1 < rows.length && rows[k].total - r.total >= 1);
  if (drop >= 0 && rows[drop].total - rows[drop + 1].total >= 1) note += `<div class="small good-t">${esc(rows[drop + 1].name)} is lighter by ${money(rows[drop].total - rows[drop + 1].total)}</div>`;
  return card(`${label('Coming months')}<div class="obars">${bars}</div>${note}`);
}

function commitOverview() {
  const off = ui.cOff || 0;
  const { out: all, cycle, today } = commitItems(off);
  ui.cFilter = ui.cFilter || 'ALL';
  ui.cSel = ui.cSel || {};
  ui.cOpen = ui.cOpen || {};
  const filtered = all.filter((i) => C.commitMatches(ui.cFilter, i));
  const shown = ui.cDay != null ? filtered.filter((i) => i.date === ui.cDay) : filtered;
  const left = C.commitLeft(all), n = C.commitLeftCount(all);
  const total = all.filter((i) => !i.incoming).reduce((a, i) => a + i.amount, 0);
  const sd = C.ymd(cycle.start);
  const monthName = sd.d === 1 ? `${C.fmtMonth(cycle.start)} ${sd.y}` : `${C.fmtDay(cycle.start)} – ${C.fmtDay(cycle.end)}`;
  const sel = (i) => !!ui.cSel[selKey(i)];
  const line = (i) => {
    const can = selectable(i, off), late = !i.paid && !i.incoming && i.date < today;
    const box = can ? `<button class="cbox ${sel(i) ? 'on' : ''}" data-act="csel" data-key="${selKey(i)}" aria-label="Select">${sel(i) ? '✓' : ''}</button>` : i.paid && !i.incoming ? '<span class="cbox on dim">✓</span>' : '';
    const open = i.kind === 'INCOME' ? '' : `data-act="commit-open" data-k="${i.kind}" data-id="${i.refId}"`;
    return `<div class="row crow ${i.kind === 'INCOME' ? '' : 'tap'} ${i.paid ? 'paid' : ''}" ${can ? `data-swipe="${selKey(i)}"` : ''}>
      ${box}
      <button class="cbtn" data-act="commit-icon" data-k="${i.kind}" data-id="${i.refId}" data-name="${esc(i.name)}" aria-label="Change picture">${commitBadge(i, 38)}</button>
      <div class="row-main" ${open}><div class="row-title"><b>${esc(i.name)}</b></div><div class="row-sub ${late ? 'bad-t' : ''}">${esc(C.fmtWeekday(i.date))} · ${late ? 'Late · ' : ''}${esc(i.sub)}</div></div>
      <b class="${i.incoming ? 'good-t' : i.paid ? 'muted' : ''}">${i.incoming ? '+' : ''}${C.fmt(i.amount)}</b></div>`;
  };
  const statusLine = (i) => {
    const can = selectable(i, off), late = !i.paid && !i.incoming && i.date < today;
    const open = i.kind === 'INCOME' ? '' : `data-act="commit-open" data-k="${i.kind}" data-id="${i.refId}"`;
    return `<div class="row crow ${i.kind === 'INCOME' ? '' : 'tap'} ${i.paid ? 'paid' : ''}">
      ${can ? `<button class="checkc" data-act="pay-one" data-key="${selKey(i)}" aria-label="Mark as paid">${licon('check', 22)}</button>` : `<span class="checkc ${i.paid ? 'on' : ''}">${licon('check', 22)}</span>`}
      <button class="cbtn" data-act="commit-icon" data-k="${i.kind}" data-id="${i.refId}" data-name="${esc(i.name)}" aria-label="Change picture">${commitBadge(i, 38)}</button>
      <div class="row-main" ${open}><div class="row-title"><b>${esc(i.name)}</b></div><div class="row-sub ${late ? 'bad-t' : ''}">${esc(C.fmtWeekday(i.date))} · ${late ? 'Late · ' : ''}${esc(i.sub)}</div></div>
      <b class="${i.incoming ? 'good-t' : i.paid ? 'muted' : ''}">${i.incoming ? '+' : ''}${C.fmt(i.amount)}</b></div>`;
  };
  // today / late card
  const dueNow = off === 0 ? all.filter((i) => selectable(i, 0) && i.date <= today) : [];
  let html = glanceCard(off) + card(`${label(off === 0 ? 'Left to pay this month' : 'Commitments this month')}<div class="big hero-n">${money(off === 0 ? left : total)} ${base()}</div>
    <div>${off !== 0 ? `${all.filter((i) => !i.incoming).length} payments` : n === 0 ? 'Nothing left to pay. Well done!' : `${n} ${n === 1 ? "payment" : "payments"} to go`}</div><div class="small">${esc(monthName)}</div>
    ${off === 0 && total > 0 ? `<div class="hbar"><i style="width:${Math.round((total - left) / total * 100)}%"></i></div><div class="small">Paid ${money(total - left)} of ${money(total)}</div>` : ''}
    ${off === 0 && n > 0 ? `<button class="btn filled wide pad-t" data-act="pay-all">Pay all of ${esc(C.fmtMonth(cycle.start))} (${money(left)})</button>` : ''}
    ${off === 1 && all.some((i) => selectable(i, 1)) ? `<div class="small pad-t">Already got paid? Tick what you want to pay now. It is dated the 1st of next month so it counts there.</div><button class="btn tonal wide pad-t" data-act="pay-next-all">Pay all of next month now</button>` : ''}`, 'primary');
  if (ui.bulkUndo) html += card(`<div class="row-flex"><div class="grow"><b class="good-t">✓ ${esc(ui.bulkUndo.text)}</b></div><button class="btn text" data-act="bulk-undo">Undo</button><button class="btn text" data-act="bulk-dismiss">OK</button></div>`, 'tonal');
  if (dueNow.length) {
    const sum = dueNow.reduce((a, i) => a + i.amount, 0), lateN = dueNow.filter((i) => i.date < today).length;
    html += card(`<div><b>⚠ Due today or late</b></div><div class="small">${dueNow.length} ${dueNow.length === 1 ? 'payment' : 'payments'} · ${money(sum)} ${esc(base())}${lateN ? ` · ${lateN} late` : ''}</div>
      <div class="row-flex gap8 pad-t"><button class="btn filled" data-act="due-pay">Pay them all</button><button class="btn text" data-act="due-review">Review first</button></div>`, 'warn-c');
  }
  html += `<div class="fchips"><button class="chip ${ui.cMode !== 'provider' ? 'on' : ''}" data-act="commit-mode" data-v="status">By status</button><button class="chip ${ui.cMode === 'provider' ? 'on' : ''}" data-act="commit-mode" data-v="provider">By provider</button><button class="chip ${ui.cCal ? 'on' : ''}" data-act="commit-mode" data-v="cal">Calendar and coming months</button></div>`;
  if (ui.cCal) html += commitOutlook(off);
  const hint = off !== 0 ? 'This month is only for viewing. Go to "This month" to mark payments as paid.' : n > 0 ? 'Tick what you paid, then tap Mark as paid. Or tap Pay all on a group.' : '';
  if (hint) html += `<p class="small pad-t">${esc(hint)}</p>`;
  html += `<div class="fchips">${C.COMMIT_FILTERS.map(([v, l]) => `<button class="chip ${ui.cFilter === v ? 'on' : ''}" data-act="commit-filter" data-v="${v}">${l}</button>`).join('')}</div>`;
  html += `<div class="month-nav"><button class="icon-btn" data-act="commit-prev" aria-label="Previous month">${icon('left')}</button>
    <div class="center"><div class="mid">${esc(monthName)}</div>${off !== 0 ? '<button class="btn text" data-act="commit-goto" data-o="0">This month</button>' : ''}</div>
    <button class="icon-btn" data-act="commit-next" aria-label="Next month">${icon('right')}</button></div>`;
  const byDay = {};
  filtered.forEach((i) => (byDay[i.date] = byDay[i.date] || []).push(i));
  const offset = (C.ymd(cycle.start).wd + 1) % 7;
  let cells = WEEK.map((w) => `<div class="cal-w">${w}</div>`).join('');
  for (let k = 0; k < offset; k++) cells += '<div></div>';
  for (let k = 0; k < cycle.length; k++) {
    const d = cycle.start + k, its = byDay[d] || [];
    const spentDay = plainTxnsOn(d).length > 0;
    cells += `<button class="cal-d ${d === today ? 'today' : ''} ${ui.cDay === d ? 'sel' : ''}" data-act="commit-day" data-d="${d}"><span>${C.ymd(d).d}${spentDay ? '<i class="cal-dot"></i>' : ''}</span>
      <span class="cal-i">${its.slice(0, 2).map((i) => commitBadge(i, 17)).join('')}</span>${its.length > 2 ? `<small>+${its.length - 2}</small>` : ''}</button>`;
  }
  if (ui.cCal) html += card(`<div class="cal">${cells}</div>`);
  if (ui.cDay != null) {
    html += `<div class="row-flex pad-t"><div class="grow small">Showing ${esc(C.fmtDay(ui.cDay))}</div><button class="btn text" data-act="commit-day" data-d="${ui.cDay}">Show all</button></div>
      <button class="btn tonal wide" data-act="commit-add-day" data-d="${ui.cDay}">Add expense on ${esc(C.fmtDay(ui.cDay))}</button>`;
    const plain = plainTxnsOn(ui.cDay);
    if (plain.length) html += `<div class="day-h">Spent that day</div>` + plain.map(txnRow).join('');
  }
  // groups: by company / type, each can be opened and closed
  const groups = new Map();
  for (const i of shown) {
    if (i.incoming && i.kind === 'INCOME') continue;
    if (i.paid) continue;
    const g = groups.get(i.gk) || { key: i.gk, title: i.gt, items: [] };
    g.items.push(i); groups.set(i.gk, g);
  }
  const glist = [...groups.values()].sort((x, y) => y.items.reduce((a, i) => a + i.amount, 0) - x.items.reduce((a, i) => a + i.amount, 0));
  const paidAll = shown.filter((i) => i.paid && i.kind !== 'INCOME');
  const incomes = shown.filter((i) => i.kind === 'INCOME');
  if (!glist.length && !paidAll.length) html += '<p class="empty">Nothing here.</p>';
  if (ui.cMode !== 'provider') {
    const openL = shown.filter((i) => !i.paid && i.kind !== 'INCOME' && !i.incoming).sort((x, y) => x.date - y.date);
    const late = off === 0 ? openL.filter((i) => i.date < today) : [];
    const soon = off === 0 ? openL.filter((i) => i.date >= today && i.date <= today + 5) : [];
    const later = openL.filter((i) => !late.includes(i) && !soon.includes(i));
    for (const [t, cls, list] of [['Late', 'late', late], ['Coming in 5 days', 'soon', soon], ['Later this month', 'later', later]]) {
      if (list.length) html += `<div class="statushead ${cls}"><span class="cnt">${list.length}</span><span class="grow">${esc(t)}</span><span class="small">${money(list.reduce((a, i) => a + i.amount, 0))}</span></div>` + list.map(statusLine).join('');
    }
  }
  for (const g of (ui.cMode !== 'provider' ? [] : glist)) {
    g.items.sort((x, y) => x.date - y.date);
    const gTotal = g.items.reduce((a, i) => a + i.amount, 0);
    const paidIn = all.filter((i) => i.paid && i.gk === g.key && !i.incoming).reduce((a, i) => a + i.amount, 0);
    const pick = g.items.filter((i) => selectable(i, off));
    const nSel = pick.filter(sel).length;
    const state = nSel === 0 ? '' : nSel === pick.length ? 'on' : 'part';
    const hasLate = g.items.some((i) => !i.paid && !i.incoming && i.date < today);
    const open = ui.cOpen[g.key] != null ? ui.cOpen[g.key] : hasLate;
    const po = groupPayoff(g.key);
    html += `<div class="cgrp"><div class="cg-h">
      ${pick.length ? `<button class="cbox ${state}" data-act="cg-sel" data-g="${esc(g.key)}" aria-label="Select all">${state === 'on' ? '✓' : state === 'part' ? '−' : ''}</button>` : ''}
      <div class="row-main tap" data-act="cg-toggle" data-g="${esc(g.key)}"><div class="row-title"><b>${esc(g.title)}</b>${hasLate ? ' <span class="bad-t small">Late</span>' : ''}</div>
        <div class="row-sub">${g.items.length} ${g.items.length === 1 ? 'payment' : 'payments'} · ${money(gTotal)} left${paidIn > 0 ? ` · ${money(paidIn)} paid` : ''}</div>
        ${po ? `<div class="row-sub">Done by ${esc(C.fmtMonthYear(po.end))} · ${money(po.left)} left in total</div>` : ''}</div>
      ${pick.length ? `<button class="btn outline" data-act="cg-pay" data-g="${esc(g.key)}">Pay all</button>` : ''}
      <button class="icon-btn" data-act="cg-toggle" data-g="${esc(g.key)}" aria-label="Open or close">${open ? '⌃' : '⌄'}</button></div>
      ${open ? g.items.map(line).join('') : ''}</div>`;
  }
  if (paidAll.length) {
    const open = ui.cOpen.paid;
    html += `<div class="cgrp paid-g"><div class="cg-h"><div class="row-main tap" data-act="cg-toggle" data-g="paid"><div class="row-title"><b>Paid</b></div><div class="row-sub">${paidAll.length} ${paidAll.length === 1 ? 'payment' : 'payments'} · ${money(paidAll.reduce((a, i) => a + i.amount, 0))}</div></div>
      <button class="icon-btn" data-act="cg-toggle" data-g="paid" aria-label="Open or close">${open ? '⌃' : '⌄'}</button></div>
      ${open ? C.commitDone(paidAll).map(ui.cMode !== 'provider' ? statusLine : line).join('') : ''}</div>`;
  }
  if (incomes.length) html += `<div class="day-h">Income</div>` + incomes.map(line).join('');
  const picked = all.filter((i) => selectable(i, off) && sel(i));
  if (picked.length) {
    const sum = picked.reduce((a, i) => a + i.amount, 0);
    html += `<div class="selbar"><div><b>${picked.length} selected</b><div class="small">${money(sum)} ${esc(base())}</div></div><button class="btn filled" data-act="sel-pay">Mark as paid</button></div>`;
  }
  return html + '<div class="spacer"></div>' + (picked.length ? '' : fab('Add', 'commit-add'));
}

/** Confirm sheet: amounts (bills can change), the total, and what is left after. */
function confirmPaySheet(items, off = 0) {
  const payDay = off === 1 ? commitItems(1).cycle.start : null; // next month's payments are dated on that month's first day so they count there
  const lines = selectedLines(items);
  if (!lines.length) return;
  const bal = Object.values(R.balances()).reduce((a, v) => a + v, 0);
  const rowOf = (l, k) => {
    const b = l.kind === 'BILL' ? R.byId(R.data.bills, l.id) : null;
    const input = b && b.variable ? `<input class="pamt" data-k="${k}" inputmode="decimal" value="${Math.round(l.amount / l.n)}">` : `<b>${money(l.amount)}</b>`;
    return `<div class="pline"><span>${esc(l.name)}${l.n > 1 ? ` × ${l.n}` : ''}</span>${input}</div>`;
  };
  const total = (el) => lines.reduce((a, l, k) => {
    const inp = el ? el.querySelector(`.pamt[data-k="${k}"]`) : null;
    return a + (inp ? (parseFloat(inp.value) || 0) * l.n : l.amount);
  }, 0);
  const sum = (el) => { const t = total(el); return `<div class="pline"><span><b>Total</b></span><b>${money(t)} ${esc(base())}</b></div><div class="pline small"><span>Money left after paying</span><span>${money(bal - t)} ${esc(base())}</span></div>`; };
  const { el, close } = sheet({
    title: `Mark ${items.length} ${items.length === 1 ? 'payment' : 'payments'} as paid`,
    body: lines.map(rowOf).join('') + '<div id="psum"></div><p class="small">You can undo it right after.</p>',
    saveLabel: 'Mark as paid',
    onSave: (root) => {
      const ls = lines.map((l, k) => {
        const inp = root.querySelector(`.pamt[data-k="${k}"]`);
        const each = inp ? parseFloat(inp.value) : NaN;
        return { ...l, each: inp && each > 0 ? each : null };
      });
      const undo = R.payGroup({ items: ls }, payDay);
      ui.cSel = {};
      ui.bulkUndo = { undo, text: `${items.length} ${items.length === 1 ? 'payment' : 'payments'} paid · ${money(total(root))} ${base()}` };
      render();
    },
  });
  const upd = () => { el.querySelector('#psum').innerHTML = sum(el); };
  el.addEventListener('input', upd); upd();
}

/** Swipe a row to pay it; hold a changing bill to type the real amount. */
function paySingle(key) {
  const { out } = commitItems(0);
  const it = out.find((i) => selectable(i, 0) && selKey(i) === key);
  if (!it) return;
  const earlier = out.filter((i) => selectable(i, 0) && i.kind === it.kind && i.refId === it.refId && i.date <= it.date);
  const lines = selectedLines(earlier);
  const undo = R.payGroup({ items: lines });
  ui.bulkUndo = { undo, text: `${it.name} paid · ${money(it.amount)} ${base()}` };
  render();
}
(function swipeSetup() {
  let sx = 0, sy = 0, key = null, timer = null, hold = false, moved = false;
  const clear = () => { clearTimeout(timer); timer = null; };
  document.addEventListener('touchstart', (e) => {
    const r = e.target.closest('[data-swipe]');
    if (!r || e.target.closest('button')) { key = null; return; }
    key = r.dataset.swipe; sx = e.touches[0].clientX; sy = e.touches[0].clientY; hold = false; moved = false;
    timer = setTimeout(() => {
      hold = true;
      const { out } = commitItems(0);
      const it = out.find((i) => selKey(i) === key);
      if (it) confirmPaySheet([it]);
    }, 600);
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!key) return;
    const dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) { moved = true; clear(); }
  }, { passive: true });
  document.addEventListener('touchend', (e) => {
    clear();
    if (!key) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    const k = key; key = null;
    if (hold) { ui.suppress = Date.now(); return; }
    if (Math.abs(dx) > 90 && Math.abs(dy) < 40) { ui.suppress = Date.now(); paySingle(k); }
  }, { passive: true });
})();

function commitAddSheet() {
  const types = [['bill', 'Bill', '🧾'], ['sub', 'Subscription', '🔁'], ['inst', 'Installment', '📆'], ['card', 'Credit card', '💳'], ['circle', "Gam'eya", '🤝'], ['loan', 'Loan', '💸']];
  const { el, close } = sheet({
    title: 'Add', body: `<div class="addgrid">${types.map(([k, l, e]) => `<button type="button" class="addtype" data-new="${k}"><span>${e}</span>${l}</button>`).join('')}</div>`,
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-new]');
    if (!b) return;
    close();
    const k = b.dataset.new, today = C.todayEpoch();
    setTimeout(() => {
      if (k === 'bill') billEditor(null);
      else if (k === 'sub') billEditor({ id: 0, name: '', amount: 0, currency: base(), frequency: 'MONTHLY', everyN: 30, anchorDay: C.ymd(today).d, nextDue: today, categoryId: null, walletId: null, remindDays: 1, variable: false, kind: 'SUB', autoPost: false });
      else if (k === 'inst') instEditor(null);
      else if (k === 'card') instEditor({ id: 0, name: '', type: 'Credit card', provider: '', amount: 0, total: 12, paid: 0, firstDue: today, walletId: null, remindDays: 1 });
      else if (k === 'circle') circleEditor(null);
      else newLoan();
    }, 220);
  });
}

function commitIconSheet(i) {
  const key = iconKey(i), has = !!iconStore.get()[key];
  const { el, close } = sheet({
    title: `Picture for ${i.name}`,
    body: `<div class="row-flex gap16">${commitBadge(i, 64)}<div class="small">Pick a photo or logo from your gallery to show here.</div></div>
      <input type="file" accept="image/*" hidden id="cpick">
      <div class="btns"><button type="button" class="btn outline" data-pick="1">Pick from gallery</button>${has ? '<button type="button" class="btn text" data-pick="0">Use default</button>' : ''}</div>`,
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]');
    if (!b) return;
    if (b.dataset.pick === '0') { iconStore.set(key, null); close(); render(); return; }
    $('#cpick', el).click();
  });
  $('#cpick', el).addEventListener('change', (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height), cv = document.createElement('canvas');
      cv.width = cv.height = 96;
      cv.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 96, 96);
      iconStore.set(key, cv.toDataURL('image/png'));
      URL.revokeObjectURL(url); close(); render();
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast('Could not read that picture'); };
    img.src = url;
  });
}

function installmentsTab() {
  const today = C.todayEpoch();
  const cycle = C.cycleFor(today, R.S().cycleStart);
  const items = R.data.installments;
  const circles = R.data.circles;
  const pl = (i) => C.plan(i.amount, i.total, i.paid, i.firstDue);
  const thisMonth = items.reduce((a, i) => a + pl(i).unpaidDueIn(-1e9, cycle.nextStart).length * i.amount, 0) +
    circles.reduce((a, c) => a + C.circle(c).plan.unpaidDueIn(-1e9, cycle.nextStart).length * c.share, 0);
  const owed = items.reduce((a, i) => a + pl(i).remainingAmount, 0) + circles.reduce((a, c) => a + C.circle(c).plan.remainingAmount, 0);
  const active = items.filter((i) => !pl(i).done), finished = items.filter((i) => pl(i).done);
  let html = card(`<div class="row-flex"><div class="grow">${label('Due this month')}<div class="big">${money(thisMonth)}</div></div>
    <div class="right"><div class="small">still owed in total</div><b>${money(owed)}</b></div></div>`, 'primary');
  if (!active.length && !circles.length) html += `<p class="empty">No installments yet. Add valU, Aman, Contact, a credit card plan, or your own type.</p>`;
  const instRow = (title, sub, p, amount, act, id, payAct) => {
    const late = p.nextDue != null && p.nextDue < today;
    return `<div>${row(title, sub, {
      icon: title, act, data: `data-id="${id}"`,
      trailing: `<div class="right"><b>${C.fmt(amount)}</b>${p.nextDue != null ? `<div class="small ${late ? 'bad-t' : ''}">${late ? 'late' : C.fmtDay(p.nextDue)}</div>` : ''}</div>
        <button class="btn text" data-act="${payAct}" data-id="${id}">Pay</button>`,
    })}<div class="row-bar">${progress(p.progress)}</div></div>`;
  };
  html += active.map((i) => instRow(i.name + (i.provider ? ` · ${i.provider}` : ''), `${i.type} · ${i.paid} of ${i.total} · ends ${C.fmtMonthYear(pl(i).endDate)}`, pl(i), i.amount, 'edit-inst', i.id, 'pay-inst')).join('');
  html += circles.filter((c) => c.paid < c.months).map((c) => instRow(c.name, `Gam'eya share · ${c.paid} of ${c.months}`, C.circle(c).plan, c.share, 'commit-tab" data-i="3', c.id, 'pay-circle')).join('');
  if (finished.length) html += `<div class="day-h">Finished</div>` + finished.map((i) => row(i.name, `${i.type} · paid off`, { icon: i.name, act: 'edit-inst', data: `data-id="${i.id}"`, trailing: pill('done', 'good') })).join('');
  return html + '<div class="spacer"></div>' + fab('Installment', 'edit-inst', 'data-id="0"');
}

const INST_TYPES = ['Consumer finance', 'Credit card', 'Phone / device', 'Car', 'Apartment'];
const PROVIDERS = ['valU', 'Aman', 'Contact', 'Souhoola', 'Halan', 'Sympl', 'Bank'];

function instEditor(it) {
  const isNew = !it || !it.id;
  it = it || { id: 0, name: '', type: 'Consumer finance', provider: '', amount: 0, total: 12, paid: 0, firstDue: C.todayEpoch(), walletId: null, remindDays: 1 };
  const types = [...new Set([...INST_TYPES, ...R.data.installments.map((x) => x.type)])];
  const body = field('name', 'What is it (fridge, laptop...)', it.name) +
    label('Type') + chips('type', types.map((t) => [t, t]), it.type) + field('newType', 'Or a new type', '') +
    field('provider', 'Company / bank (optional)', it.provider) + chips('prov', PROVIDERS.map((p) => [p, p]), it.provider) +
    numField('amount', 'Monthly payment', it.amount) +
    `<div class="two">${numField('total', 'Months in total', it.total, { int: true })}${numField('paid', 'Already paid', it.paid, { int: true, keepZero: true })}</div>` +
    dateField('first', 'First payment date', it.firstDue) + `<div class="small" id="sum"></div>` +
    numField('remind', 'Remind me days before', it.remindDays, { int: true, keepZero: true });
  const { el } = sheet({
    title: isNew ? 'New installment' : it.name, body,
    onDelete: isNew ? null : () => R.deleteInstallment(it),
    onSave: (root) => {
      const name = val(root, 'name').trim(), a = num(root, 'amount'), t = parseInt(val(root, 'total'));
      if (!name) return 'What is it?';
      if (!(a > 0)) return 'Type the monthly payment';
      if (!(t > 0)) return 'How many months?';
      R.saveInstallment({
        ...it, name, type: val(root, 'newType').trim() || chipVal(root, 'type') || it.type, provider: val(root, 'provider').trim(),
        amount: a, total: t, paid: Math.min(Math.max(parseInt(val(root, 'paid')) || 0, 0), t), firstDue: C.fromIso(val(root, 'first')) ?? it.firstDue,
        walletId: null, remindDays: Math.min(Math.max(parseInt(val(root, 'remind')) || 0, 0), 30),
      });
    },
  });
  const upd = () => {
    const a = num(el, 'amount'), t = parseInt(val(el, 'total')), first = C.fromIso(val(el, 'first'));
    const pv = chipVal(el, 'prov');
    if (pv && document.activeElement?.name !== 'provider') $('[name="provider"]', el).value = pv;
    if (a > 0 && t > 0 && first != null) {
      const p = C.plan(a, t, parseInt(val(el, 'paid')) || 0, first);
      $('#sum', el).textContent = `Total ${C.fmt(a * t)} · ends ${C.fmtMonthYear(p.endDate)} · ${C.fmt(p.remainingAmount)} left`;
    } else $('#sum', el).textContent = '';
  };
  el.addEventListener('input', upd);
  el.addEventListener('click', () => setTimeout(upd));
  upd();
}

function circlesTab() {
  const today = C.todayEpoch();
  const list = R.data.circles;
  let html = list.length ? '' : `<p class="empty">No gam'eya yet. Add your share, how many months, and your turn.</p>`;
  html += list.map((c) => {
    const cc = C.circle(c);
    const turns = Array.from({ length: Math.min(c.months, 24) }, (_, k) => {
      const m = k + 1;
      const cls = m === c.myTurn ? 'mine' : m <= c.paid ? 'done' : '';
      return `<i class="${cls} ${m === c.paid + 1 ? 'now' : ''}">${m}</i>`;
    }).join('');
    const payoutPast = cc.payoutDate <= today;
    return card(`<div class="row-flex"><b class="grow mid">${esc(c.name)}</b>${c.paid >= c.months ? pill('finished', 'good') : pill(`Month ${cc.currentMonth} of ${c.months}`)}</div>
      <div class="small">${C.fmt(c.share)} a month · pot ${C.fmt(cc.pot)} ${base()}</div>
      <div class="turns">${turns}</div>
      <div>${c.payoutReceived ? `You collected ${C.fmt(cc.payout)} (month ${c.myTurn}).` : `Your turn: month ${c.myTurn} · ${C.fmtMonthYear(cc.payoutDate)} · +${C.fmt(cc.payout)}`}</div>
      ${c.payoutReceived && cc.plan.remainingCount > 0 ? `<div class="small">Still to pay after collecting: ${C.fmt(cc.plan.remainingCount * c.share)}</div>` : ''}
      <div class="btns">${cc.plan.nextDue != null ? `<button class="btn outline" data-act="pay-circle" data-id="${c.id}">Pay share · ${C.fmtDay(cc.plan.nextDue)}</button>` : ''}
      ${!c.payoutReceived && payoutPast ? `<button class="btn outline" data-act="payout" data-id="${c.id}">Got payout</button>` : ''}</div>`, 'tap', `data-act="edit-circle" data-id="${c.id}"`);
  }).join('');
  return html + '<div class="spacer"></div>' + fab("Gam'eya", 'edit-circle', 'data-id="0"');
}

function circleEditor(c) {
  const isNew = !c;
  c = c || { id: 0, name: '', share: 0, months: 10, myTurn: 1, paid: 0, firstDue: C.todayEpoch(), payoutReceived: false, walletId: null, remindDays: 1 };
  const body = field('name', 'Name (office, family...)', c.name) + numField('share', 'My share per month', c.share) +
    `<div class="two">${numField('months', 'Months / members', c.months, { int: true })}${numField('turn', 'My turn', c.myTurn, { int: true })}</div>` +
    dateField('first', 'First payment date', c.firstDue) + numField('paid', 'Shares already paid', c.paid, { int: true, keepZero: true }) +
    check('received', 'I already collected my payout', c.payoutReceived) + `<div class="small" id="sum"></div><div class="small">No share is paid in your turn month, so you receive the pot minus that share.</div>` +
    numField('remind', 'Remind me days before', c.remindDays, { int: true, keepZero: true });
  const { el } = sheet({
    title: isNew ? "New gam'eya" : c.name, body,
    onDelete: isNew ? null : () => R.deleteCircle(c),
    onSave: (root) => {
      const name = val(root, 'name').trim(), s = num(root, 'share'), m = parseInt(val(root, 'months')), t = parseInt(val(root, 'turn'));
      if (!name) return 'Give it a name';
      if (!(s > 0)) return 'Type your monthly share';
      if (!(m > 0)) return 'How many months?';
      if (!(t >= 1 && t <= m)) return `Your turn must be 1 to ${m}`;
      R.saveCircle({
        ...c, name, share: s, months: m, myTurn: t, paid: Math.min(Math.max(parseInt(val(root, 'paid')) || 0, 0), m),
        firstDue: C.fromIso(val(root, 'first')) ?? c.firstDue, payoutReceived: checked(root, 'received'),
        walletId: null, remindDays: Math.min(Math.max(parseInt(val(root, 'remind')) || 0, 0), 30),
      });
    },
  });
  const upd = () => {
    const s = num(el, 'share'), m = parseInt(val(el, 'months')), t = parseInt(val(el, 'turn')), f = C.fromIso(val(el, 'first'));
    $('#sum', el).textContent = s > 0 && m > 0 && t >= 1 && t <= m && f != null
      ? `You collect ${C.fmt(C.circle({ share: s, months: m, myTurn: t, paid: 0, firstDue: f }).payout)} in ${C.fmtMonthYear(C.circle({ share: s, months: m, myTurn: t, paid: 0, firstDue: f }).payoutDate)}` : '';
  };
  el.addEventListener('input', upd);
  upd();
}

function loansTab() {
  const today = C.todayEpoch();
  const cycle = C.cycleFor(today, R.S().cycleStart || 1);
  const iOweTab = ui.loanTab !== 'owed';
  const loans = [...R.data.loans].sort((a, b) => (a.closed - b.closed) || b.epochDay - a.epochDay);
  const owedToMe = loans.filter((l) => l.direction === 'LENT' && !l.closed).reduce((a, l) => a + R.remaining(l), 0);
  const iOwe = loans.filter((l) => l.direction !== 'LENT' && !l.closed).reduce((a, l) => a + R.remaining(l), 0);
  const shown = loans.filter((l) => (l.direction !== 'LENT') === iOweTab);
  const thisMonth = shown.filter((l) => !l.closed).reduce((a, l) => a + R.loanRows(l.id).filter((r) => !C.instIsPaid(r) && r.dueDay < cycle.nextStart).reduce((x, r) => x + C.instRemaining(r), 0), 0);
  let html = `<div class="chips seg">${[['owe', 'I owe'], ['owed', 'Owed to me']].map(([v, l]) => `<button type="button" class="chip ${(iOweTab ? 'owe' : 'owed') === v ? 'on' : ''}" data-act="loan-tab" data-v="${v}">${esc(l)}</button>`).join('')}</div>` +
    `<div class="two">${card(label(iOweTab ? 'Total I owe' : 'Total owed to me') + `<div class="big ${iOweTab ? 'bad-t' : 'good-t'}">${money(iOweTab ? iOwe : owedToMe)}</div>`)}${card(label('This month') + `<div class="big">${money(thisMonth)}</div>`)}</div>`;
  if (!shown.length) html += `<p class="empty">No loans. Money you lend or borrow shows up here.</p>`;
  html += shown.map((l) => {
    const lent = l.direction === 'LENT';
    const rows = R.loanRows(l.id), next = C.loanNext(rows);
    const frac = l.amount > 0 ? Math.min(l.repaid / l.amount, 1) : 0;
    const list = l.closed ? '' : rows.map((r) => {
      const paid = C.instIsPaid(r);
      const p = paid ? pill('paid', 'good') : r.dueDay < today ? pill('late', 'bad') : r.dueDay < cycle.nextStart ? pill('This month', 'good') : '';
      return `<div class="inst-row"><span>${esc(C.fmtDay(r.dueDay))}</span>${p}<b class="${paid ? 'muted' : lent ? 'good-t' : 'bad-t'}">${lent ? '+' : '−'}${C.fmt(paid ? r.amount : C.instRemaining(r))}</b></div>`;
    }).join('');
    return `<div class="card loan-card" data-act="open-loan" data-id="${l.id}"><div class="loan-head"><div><b>${esc(l.person)}</b><div class="small muted">${esc(`${lent ? 'Lent' : 'Borrowed'} ${C.fmtDay(l.epochDay)} · ${C.fmt(l.amount)}${l.note ? ' · ' + l.note : ''}`)}</div></div>${l.closed ? pill('settled', 'good') : rows.length > 1 ? pill(`Instalment ${rows.filter(C.instIsPaid).length + 1} of ${rows.length}`, 'good') : ''}</div>
      <div class="bar"><i style="width:${Math.round(frac * 100)}%"></i></div>
      <div class="small muted">${esc(`Repaid ${C.fmt(l.repaid)} · ${C.fmt(R.remaining(l))} left`)}</div>${list}
      ${!l.closed && !rows.length ? `<p class="small">${esc('No repayment date yet. Set one so it counts in your budget.')}</p><button class="btn outline" data-act="set-repay" data-id="${l.id}">${esc('Set repayment date')}</button>` : ''}
      ${!l.closed && next ? `<button class="btn filled" data-act="pay-loan-inst" data-id="${l.id}">${esc(lent ? 'Got the instalment' : 'I paid the instalment')}</button>` : ''}</div>`;
  }).join('');
  return html + '<div class="spacer"></div>' + fab('Loan', 'new-loan');
}

/** The "What will happen" box: what the loan does to each month, shown before anything is saved. */
function loanPreviewHtml(lent, total, day, schedule, recorded) {
  const lines = C.loanPreview(lent, total, day, schedule, recorded);
  const name = (ym) => C.fmtMonth(P.ymStart(ym));
  let h = `<div class="notice"><b>${esc('What will happen')}</b>`;
  if (lent && recorded) h += `<div class="bad-t">${esc(name(P.ymOf(day)) + ': −' + C.fmt(total))}</div>`;
  for (const l of lines) {
    if (l.income > 0) h += `<div class="good-t">${esc(`${name(l.ym)}: +${C.fmt(l.income)} ${lent ? 'coming back' : 'income'}`)}</div>`;
    if (l.commitment > 0) h += `<div class="bad-t">${esc(`${name(l.ym)}: −${C.fmt(l.commitment)} commitment`)}</div>`;
  }
  if (!schedule.length) h += `<div class="small muted">${esc('No repayment date yet. You will be asked to set one.')}</div>`;
  return h + '</div>';
}

function newLoan(pre = {}) {
  const body = chips('dir', [['BORROWED', 'I borrowed'], ['LENT', 'I lent']], pre.dir || '', 'seg') +
    field('person', 'Who', pre.person || '') + numField('amount', 'Amount', pre.amount ?? null, { suffix: base() }) +
    label('Repay') + chips('mode', [['LUMP', 'One payment'], ['INST', 'Instalments']], 'LUMP', 'seg') +
    `<div data-w="lump">${dateField('due', 'Pay back on (optional)', null)}</div>` +
    `<div data-w="inst" hidden>${numField('count', 'Number of instalments', 3, { int: true })}${dateField('first', 'First instalment', C.addMonths(C.todayEpoch(), 1))}</div>` +
    dateField('date', 'Date', C.todayEpoch()) + '<div data-w="preview"></div>' + field('note', 'Note (optional)', '') +
    check('record', 'The money came to my wallet (counts as income)', true) +
    `<div data-w="budget" hidden>${check('budget', 'Count the repayments in my budget', true)}</div>` +
    `<p class="small muted">${esc('You can turn off recording as income if the money did not come into your wallet.')}</p>`;
  const plan = (root) => {
    const a = num(root, 'amount');
    if (!(a > 0)) return [];
    if (chipVal(root, 'mode') === 'INST') return C.loanGenerate(a, Math.max(1, Math.min(60, Math.floor(num(root, 'count')) || 1)), C.fromIso(val(root, 'first')) ?? C.todayEpoch());
    const d = C.fromIso(val(root, 'due'));
    return d != null ? [{ due: d, amount: a }] : [];
  };
  sheet({
    title: 'New loan', body,
    onSave: (root) => {
      const person = val(root, 'person').trim(), a = num(root, 'amount');
      if (!chipVal(root, 'dir')) return 'Pick: I borrowed or I lent';
      if (!person) return 'Who is it?';
      if (!(a > 0)) return 'Type the amount';
      R.addLoan({ person, lent: chipVal(root, 'dir') === 'LENT', amount: a, walletId: null, day: C.fromIso(val(root, 'date')) ?? C.todayEpoch(), note: val(root, 'note').trim(), record: checked(root, 'record'), schedule: plan(root), countInBudget: checked(root, 'budget') || checked(root, 'record') });
    },
    onOpen: (root) => {
      const upd = () => {
        const lump = chipVal(root, 'mode') !== 'INST', lent = chipVal(root, 'dir') === 'LENT', rec = checked(root, 'record');
        $('[data-w="lump"]', root).hidden = !lump; $('[data-w="inst"]', root).hidden = lump;
        $('[data-w="budget"]', root).hidden = rec || lent;
        const a = num(root, 'amount');
        $('[data-w="preview"]', root).innerHTML = chipVal(root, 'dir') && a > 0 ? loanPreviewHtml(lent, a, C.fromIso(val(root, 'date')) ?? C.todayEpoch(), plan(root), rec) : '';
      };
      root.addEventListener('input', upd); root.addEventListener('click', () => setTimeout(upd, 0)); upd();
    },
  });
}

function setRepayment(l) {
  const rem = R.remaining(l);
  const body = chips('mode', [['LUMP', 'One payment'], ['INST', 'Instalments']], 'LUMP', 'seg') +
    numField('count', 'Number of instalments', 3, { int: true }) + dateField('first', 'First instalment', C.addMonths(C.todayEpoch(), 1)) + '<div data-w="preview"></div>';
  sheet({
    title: 'Repayment date', body,
    onSave: (root) => {
      const first = C.fromIso(val(root, 'first'));
      if (first == null) return 'Pick a date';
      R.setRepayment(l, first, chipVal(root, 'mode') === 'INST' ? Math.max(1, Math.floor(num(root, 'count')) || 1) : 1);
    },
    onOpen: (root) => {
      const upd = () => {
        const first = C.fromIso(val(root, 'first'));
        const n = chipVal(root, 'mode') === 'INST' ? Math.max(1, Math.floor(num(root, 'count')) || 1) : 1;
        $('[data-w="preview"]', root).innerHTML = first != null ? loanPreviewHtml(l.direction === 'LENT', rem, C.todayEpoch(), C.loanGenerate(rem, n, first), false) : '';
      };
      root.addEventListener('input', upd); root.addEventListener('click', () => setTimeout(upd, 0)); upd();
    },
  });
}

function loanDialog(l) {
  const lent = l.direction === 'LENT';
  const rem = R.remaining(l);
  const msg = `Hi ${l.person}, just a friendly reminder about the ${C.fmt(rem)} ${base()}${l.dueDay != null ? ` (due ${C.fmtDay(l.dueDay)})` : ''}. Thanks!`;
  const body = `<p>${esc(lent ? `${l.person} owes you ` : `You owe ${l.person} `)}<b>${C.fmt(rem)} ${base()}</b>${l.repaid > 0 ? esc(` (paid ${C.fmt(l.repaid)} of ${C.fmt(l.amount)})`) : ''}</p>` +
    (l.closed ? '' : numField('pay', lent ? 'Amount they paid back' : 'Amount you paid back', Math.round((C.loanNext(R.loanRows(l.id)) ? C.instRemaining(C.loanNext(R.loanRows(l.id))) : rem) * 100) / 100)) +
    (R.loanRows(l.id).length ? R.loanRows(l.id).map((r) => `<p class="small">${esc(C.fmtDay(r.dueDay) + ' · ' + C.fmt(r.amount) + (C.instIsPaid(r) ? ' · paid' : ''))}</p>`).join('') : dateField('due', 'Pay back by', l.dueDay)) +
    `<details><summary class="small">Fix name or amount</summary>${field('person', 'To / from whom', l.person)}${numField('amount', 'Loan amount', l.amount, { suffix: base() })}</details>` +
    (lent && !l.closed ? `<a class="btn outline" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">Send a WhatsApp reminder</a>` : '');
  sheet({
    title: l.person, body, saveLabel: l.closed ? 'Save' : lent ? 'Got it back' : 'I paid',
    onDelete: () => R.deleteLoan(l),
    onSave: (root) => {
      const due = C.fromIso(val(root, 'due'));
      // Only a loan with no schedule gets its date here; scheduled loans change through their instalments.
      if (!R.loanRows(l.id).length && due != null) R.setRepayment(l, due, 1);
      const person = val(root, 'person').trim(), amt = num(root, 'amount');
      if (!person) return 'Who is it?';
      if (person !== l.person || (amt > 0 && amt !== l.amount)) R.editLoan(l, { person, amount: amt > 0 ? amt : l.amount });
      if (!l.closed) { const a = num(root, 'pay'); if (a > 0) R.loanPayment(l, a); }
    },
  });
}


// ---------- Month plan ----------

function monthCard(m, nowYm) {
  const isNow = m.ym === nowYm, rem = P.remainingOf(m), open = ui.mp.open === m.ym;
  const kind = m.actual ? 'Actual' : isNow ? 'This month' : 'Expected';
  let detail = '';
  if (open) {
    const rows = [['Salary / income', m.salary, 1], ['Gam\'eya payout', m.payout, 1], ['Loans coming back', m.loansIn, 1], ['Bills and subscriptions', m.bills, 0],
      ['Installments', m.installments, 0], ['Credit cards', m.cards, 0], ["Gam'eya shares", m.circleShares, 0], ['Loans to pay back', m.loansOut, 0], ['Living', m.living, 0]];
    detail = `<div class="mpd">` + rows.filter((r) => r[1] !== 0).map(([l, v, plus]) =>
      `<div class="row-flex"><div class="grow">${esc(l)}</div><span class="${plus ? 'good-t' : ''}">${plus ? '+' : '−'} ${money(v)} ${esc(base())}</span></div>`).join('') +
      (m.lines?.length ? `<div class="small">${m.lines.map((x) => `${esc(x.name)} ${money(x.amount)}`).join(' · ')}</div>` : '') +
      (!m.actual ? `<div class="btns"><button class="btn tonal" data-act="mp-living" data-ym="${m.ym}">Change living cost</button></div>` : '') + `</div>`;
  }
  return card(`<div class="row-flex"><div class="grow"><div class="mid">${esc(P.ymLabel(m.ym))}</div>
    <div class="small">${esc(kind)} · In ${money(P.incomeOf(m))} · Out ${money(P.committedOf(m) + m.living)}</div></div>
    <div style="text-align:end"><b class="${rem < 0 ? 'bad-t' : 'good-t'}" style="font-size:1.25rem">${money(rem)}</b><div class="small">Total ${money(m.cumulative)}</div></div></div>${detail}`,
  `tap ${isNow ? 'tonal' : ''}`, `data-act="mp-open" data-ym="${m.ym}" ${isNow ? 'id="mp-now"' : ''}`);
}
function monthPlanPage() {
  const s = R.S(), months = R.monthPlan(3, 24), nowYm = P.ymOf(C.todayEpoch());
  const head = card(label('Living cost in a normal month') + `<div class="small">Food, transport, everyday things. Used for every coming month.</div>` +
    numField('living', 'Living cost', s.livingBase || null, { suffix: base() }) +
    `<div class="btns"><button class="btn filled" data-act="mp-save">Save</button></div>` +
    `<div class="small">Salary and raises: change them in More, Income & salary.</div>`);
  return topbar('Month plan') + `<main class="page" id="monthplan">${head}${months.map((m) => monthCard(m, nowYm)).join('')}</main>`;
}
function livingSheet(ym) {
  const s = R.S(), has = s.livingOverrides && s.livingOverrides[ym] != null;
  sheet({
    title: `Living cost · ${P.ymLabel(ym)}`,
    body: `<div class="small">Only for this month. Other months keep the normal living cost.</div>` + numField('living', 'Living cost', has ? s.livingOverrides[ym] : (s.livingBase || null), { suffix: base() }),
    onDelete: has ? () => { const o = { ...s.livingOverrides }; delete o[ym]; R.setSetting('livingOverrides', o); } : null,
    onSave: (root) => { const v = num(root, 'living'); if (!(v >= 0)) return 'Type the amount'; R.setSetting('livingOverrides', { ...(s.livingOverrides || {}), [ym]: v }); },
  });
}
// ---------- Miqrish (the money assistant) ----------

const QUICK_REPLIES = ['How much did I spend today?', 'What is coming up?', 'How much is left this month?', 'Can I afford a phone for 8000?', 'Undo the last thing I saved'];
const RV_TYPES = [['expense', 'Expense'], ['income', 'Income'], ['loan_received', 'I borrowed'], ['loan_given', 'I lent'], ['loan_repaid_given', 'I paid back'], ['loan_repaid_received', 'Paid me back']];
const MIC_SVG = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M12,14c1.66,0 2.99,-1.34 2.99,-3L15,5c0,-1.66 -1.34,-3 -3,-3S9,3.34 9,5v6c0,1.66 1.34,3 3,3zM17.3,11c0,3 -2.54,5.1 -5.3,5.1S6.7,14 6.7,11L5,11c0,3.41 2.72,6.23 6,6.72L11,21h2v-3.28c3.28,-0.48 6,-3.3 6,-6.72h-1.7z"/></svg>';
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
const usd = (v) => (v < 0.01 ? v.toFixed(5) : v.toFixed(3));

function chatBubble([role, text]) {
  return `<div class="bubble-row ${role === 'me' ? 'me' : ''}"><div class="bubble ${role}">${role === 'done' && !text.startsWith('🧠') ? '<span>✓</span> ' : ''}<span>${esc(text)}</span></div></div>`;
}

/** One editable card for a money event Miqrish understood. */
function reviewCard(p, i, warn) {
  const money = p.type === 'expense' || p.type === 'income', loan = p.type === 'loan_received' || p.type === 'loan_given';
  const cats = R.categories().filter((c) => c.kind === (p.type === 'income' ? 'INCOME' : 'EXPENSE') && !c.archived);
  const names = [...new Set([...(p.category && !cats.some((c) => c.name === p.category) ? [p.category] : []), ...cats.map((c) => c.name)])];
  return card(
    `<div class="row-flex"><select class="inp" data-rv="type" data-i="${i}">${RV_TYPES.map(([v, l]) => `<option value="${v}" ${v === p.type ? 'selected' : ''}>${esc(tr(l))}</option>`).join('')}</select><span class="grow"></span><button class="btn text" data-act="rv-del" data-i="${i}">Delete</button></div>` +
    `<label class="field"><span>Amount</span><div class="input-wrap"><input data-rv="amount" data-i="${i}" inputmode="decimal" value="${esc(p.amount ? String(p.amount) : '')}" autocomplete="off"></div></label>` +
    (money ? `<label class="field"><span>Category</span><div class="input-wrap"><select data-rv="category" data-i="${i}"><option value="">—</option>${names.map((n) => `<option ${n === p.category ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div></label>` : `<label class="field"><span>Person</span><div class="input-wrap"><input data-rv="person" data-i="${i}" value="${esc(p.person || '')}" autocomplete="off"></div></label>`) +
    `<label class="field"><span>Note</span><div class="input-wrap"><input data-rv="note" data-i="${i}" value="${esc(p.note)}" autocomplete="off"></div></label>` +
    (p.type === 'expense' ? `<div class="chips">${[['NEED', 'Need'], ['WANT', 'Want']].map(([v, l]) => `<button type="button" class="chip ${p.need === v ? 'on' : ''}" data-act="rv-need" data-i="${i}" data-v="${v}">${esc(tr(l))}</button>`).join('')}</div>` +
      `<label class="check-row"><input type="checkbox" data-rv="exceptional" data-i="${i}" ${p.exceptional ? 'checked' : ''}> <span>${esc(tr('Exceptional (one-off)'))}</span></label>` : '') +
    `<label class="field"><span>Date</span><div class="input-wrap"><input data-rv="date" data-i="${i}" type="date" value="${esc(p.date)}"></div></label>` +
    (loan ? `<label class="field"><span>Pay back by</span><div class="input-wrap"><input data-rv="dueDate" data-i="${i}" type="date" value="${esc(p.dueDate || '')}"></div></label>` : '') +
    (warn ? `<div class="small warn-t">⚠ ${esc(warn)}</div>` : '') + `<div class="small bad-t" data-rvp="${i}">${esc(AI.problem(p) || '')}</div>`);
}
function reviewHtml(rv) {
  return label('Review and confirm') + rv.items.map((p, i) => reviewCard(p, i, rv.warnings[i])).join('') +
    `<div class="btns"><button class="btn tonal" data-act="rv-add">＋ Add one</button></div>` +
    `<div class="btns"><button class="btn filled" data-act="rv-ok" id="rv-ok" ${rvReady(rv) ? '' : 'disabled'}>${esc(tr('Confirm all'))} (${rv.items.length})</button><button class="btn text" data-act="rv-cancel">Cancel</button></div>`;
}
const rvReady = (rv) => rv.items.length > 0 && rv.items.every((p) => !AI.problem(p));
/** Updates the problem lines and the confirm button without redrawing, so typing in a card keeps its focus. */
function rvRefresh() {
  const rv = ui.chat.review;
  if (!rv) return;
  rv.items.forEach((p, i) => { const el = $(`[data-rvp="${i}"]`); if (el) el.textContent = AI.problem(p) || ''; });
  const ok = $('#rv-ok'); if (ok) ok.disabled = !rvReady(rv);
}

function aiSettingsHtml() {
  const ch = ui.chat, has = AI.hasKey(), notes = AI.cfg.notes();
  const key = AI.cfg.key();
  return `<main class="page" id="aiset">` +
    card(has && !ch.replacing
      ? label('Assistant is on') + `<div class="mid"><span>Saved key:</span> <bdi>${esc('••••••••' + key.slice(-4))}</bdi></div><div class="small">Stored on this browser only. It is not part of backups or sync.</div><div class="btns"><button class="btn filled" data-act="ai-replace">Replace</button><button class="btn tonal" data-act="ai-remove">Remove</button></div>`
      : label('Set up the AI assistant') +
        `<div>Write anything in your own words and Miqrish turns it into cards you review and confirm before anything is saved.</div><div class="small">Everyone uses their own Anthropic key. It costs cents a month (small model only). Make a new key just for this and set a small monthly spending limit (for example $5) in your Anthropic settings, at console.anthropic.com.</div>` +
        field('key', 'Key (sk-ant-...)', '', { type: 'password' }) +
        `<div class="btns"><button class="btn filled" data-act="ai-save" ${ch.testing ? 'disabled' : ''}>Test</button>${has ? `<button class="btn text" data-act="ai-cancel-replace">Cancel</button>` : ''}</div>` +
        `<div class="small">The key is saved after the test passes. The test sends one tiny request to api.anthropic.com only. Never share your key with anyone.${ch.msg ? '' : ''}</div>${ch.msg ? `<div class="small bad-t">${esc(ch.msg)}</div>` : ''}`) +
    (has ? card(label('Cost') + `<div class="small">This month: about $${usd(AI.monthCost())} (${AI.monthRequests()} requests). Estimated at $0.1 per million input tokens and $0.5 per million output tokens.</div><div class="small">Model: claude-haiku-5-5 (fixed).</div>`) +
      card(label('Friday summary') + `<label class="switch-row"><span>Let Miqrish write my Friday summary (uses a little of your key's balance)</span><input type="checkbox" data-act="toggle-weekly" ${R.S().weeklyAiOn !== false ? 'checked' : ''}></label>`) : '') +
    card(label('What Miqrish learned about you') + (notes.length
      ? notes.map((n, i) => `<div class="row-flex"><div class="grow"><div>${esc(n.t)}</div>${n.d ? `<div class="small">${esc(C.fmtDay(n.d))}, ${C.ymd(n.d).y}</div>` : ''}</div><button class="btn text" data-act="note-edit" data-i="${i}">Edit</button><button class="btn text" data-act="note-del" data-i="${i}">Delete</button></div>`).join('')
      : `<div class="small">Nothing yet. When you correct it or tell it a habit, it remembers here.</div>`) +
      `<div class="btns"><button class="btn tonal" data-act="note-add">＋ Add a note</button>${notes.length ? `<button class="btn text" data-act="ai-forget">Forget everything</button>` : ''}</div>`) + `</main>`;
}

function assistantPage() {
  const ch = ui.chat;
  if (!ch.init) { ch.init = true; ch.bubbles = AI.savedBubbles(); }
  const settings = ch.settings ?? !AI.hasKey();
  const bar = topbar('Miqrish', `${!settings && ch.bubbles.length ? `<button class="btn text" data-act="ai-new" ${ch.busy ? 'disabled' : ''}>＋ New chat</button>` : ''}${AI.hasKey() ? `<button class="btn text" data-act="ai-toggle">${settings ? 'Chat' : 'Settings'}</button>` : ''}`);
  if (settings) return bar + aiSettingsHtml();
  const intro = ch.bubbles.length ? '' : card(`<div class="mid">Hi, I'm Miqrish, your money assistant.</div><div class="small">Write anything in your own words: record, ask or change. I ask when I am not sure, and nothing is saved until you confirm.</div>`);
  const quick = !ch.busy && !ch.draft && !ch.review ? `<div class="qchips">${QUICK_REPLIES.map((q) => `<button type="button" class="chip" data-act="ai-quick" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : '';
  return bar + `<main class="page chatpage"><div id="chat">${intro}${ch.bubbles.map(chatBubble).join('')}${ch.review ? `<div class="rv">${reviewHtml(ch.review)}</div>` : ''}${ch.busy && !ch.review ? '<div class="small">…</div>' : ''}</div>
    ${ch.voice ? `<div class="small">${esc(ch.voice)}</div>` : ''}
    <div class="chatbar">${quick}${ch.smart ? `<div class="small">Deeper thinking (Sonnet) for the next message only. About 15 times the cost of a normal reply.</div>` : ''}<div class="chatrow"><button class="icon-btn" data-act="ai-photo" data-cam="1" aria-label="Camera" ${ch.busy ? 'disabled' : ''}>📷</button><button class="icon-btn" data-act="ai-photo" aria-label="Photo" ${ch.busy ? 'disabled' : ''}>🖼</button><button class="icon-btn" data-act="ai-smart" aria-label="Think deeper" ${ch.busy ? 'disabled' : ''}>${ch.smart ? '🧠' : '💡'}</button>${SpeechRec ? `<button class="icon-btn" data-act="ai-mic" aria-label="${esc(tr('Speak'))}" ${ch.busy ? 'disabled' : ''}>${MIC_SVG}</button>` : ''}<textarea id="ai-in" rows="1" dir="auto" placeholder="Write to Miqrish" autocomplete="off">${esc(ch.draft)}</textarea><button class="btn filled" data-act="ai-send" ${ch.busy ? 'disabled' : ''}>Send</button></div></div></main>`;
}
function aiSession() {
  const ch = ui.chat;
  if (!ch.session) {
    ch.session = AI.createSession({
      review: (items, warnings) => new Promise((resolve) => { ch.review = { items: items.map((p) => ({ ...p })), warnings, resolve }; render(); window.scrollTo(0, document.body.scrollHeight); }),
      confirm: (what) => new Promise((resolve) => sheet({ title: 'Save this?', body: `<p>${esc(what)}</p>`, saveLabel: 'Yes, save', onSave: () => { resolve(true); }, onClose: () => resolve(false) })),
      show: (role, text) => { ch.bubbles.push([role, text]); if (cur().r === 'assistant') render(); },
    });
  }
  return ch.session;
}
async function aiSend(text, image = null) {
  const ch = ui.chat;
  text = (text ?? $('#ai-in')?.value ?? '').trim();
  if ((!text && !image) || ch.busy) return;
  const smart = !!ch.smart;
  ch.draft = ''; ch.voice = ''; ch.smart = false;
  ch.bubbles.push(['me', `${image ? '🧾 ' : ''}${smart ? '🧠 ' : ''}${text || 'Receipt photo'}`]);
  ch.busy = true;
  render();
  try {
    await aiSession().send(text, { image, smart, onCost: (c) => { if (smart || image) ch.bubbles.push(['cost', `This reply cost about $${usd(c)}${smart ? ' (deeper thinking)' : ''}`]); } });
  }
  catch (e) {
    ch.bubbles.push(['error', e instanceof AI.AiError ? e.friendly() : e instanceof AI.WrongModelError ? 'The reply came from an unexpected model, so I ignored it. Nothing was saved.' : AI.OFFLINE]);
  }
  ch.busy = false;
  render();
}
function aiPhoto(camera) {
  const ch = ui.chat;
  if (ch.busy) return;
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/*';
  if (camera) inp.setAttribute('capture', 'environment');
  inp.onchange = async () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    try { aiSend(undefined, await AI.encodePhoto(f)); } catch { ch.voice = 'I could not read the photo. Try another one.'; render(); }
  };
  inp.click();
}
function aiMic() {
  const ch = ui.chat;
  if (!SpeechRec || ch.busy) return;
  const r = new SpeechRec();
  r.lang = isArabic() ? 'ar-EG' : 'en-US'; r.interimResults = false; r.maxAlternatives = 1;
  r.onresult = (e) => { const t = e.results[0]?.[0]?.transcript || ''; ch.draft = `${ch.draft} ${t}`.trim(); ch.voice = ''; render(); $('#ai-in')?.focus(); };
  r.onerror = () => { ch.voice = tr('Voice entry did not work. Type instead.'); render(); };
  r.onend = () => { if (ch.voice === tr('Listening...')) { ch.voice = ''; render(); } };
  ch.voice = tr('Listening...'); render();
  if (!localStorage.getItem('pocketta-mic-note')) { try { localStorage.setItem('pocketta-mic-note', '1'); } catch { /* fine */ } toast(tr('On the web the browser turns your voice into text, using its own speech service.'), 5000); }
  try { r.start(); } catch { ch.voice = ''; render(); }
}
function noteSheet(i) {
  const notes = AI.cfg.notes();
  sheet({ title: i >= 0 ? 'Edit note' : 'Add a note', body: field('note', 'Note', i >= 0 ? notes[i]?.t || '' : '', { ph: 'koshary = Food' }), saveLabel: 'Save',
    onSave: (root) => { const t = val(root, 'note').trim(); if (!t) return 'Type the note'; if (i >= 0) AI.cfg.editNote(i, t); else AI.cfg.addNote(t); render(); } });
}

// ---------- More ----------

/** One card per running gam'eya: when it's your turn, how much you collect, how many installments are left. */
function gameyaCards(s) {
  const cur = base();
  return R.data.circles.map((c) => {
    const k = C.circle(c);
    const left = k.plan.remainingCount, next = k.plan.nextDue;
    const days = k.payoutDate - s.today;
    const collectNow = !c.payoutReceived && days <= 0;
    if (k.plan.done && c.payoutReceived) return '';
    const ln = (l, v, tone = '') => `<div class="pline"><span>${esc(l)}</span><span class="${tone} b">${esc(v)}</span></div>`;
    let h = `${label("Gam'eya")}<div class="mid">${esc(c.name)}</div><div class="gap8"></div>`;
    if (c.payoutReceived) h += `<div class="good-t b">You collected your turn</div>`;
    else if (collectNow) h += `<div class="good-t b">It's your turn! Collect ${money(k.payout)} ${esc(cur)}</div>`;
    else h += ln('Your turn', `${C.fmtDay(k.payoutDate)}, ${C.ymd(k.payoutDate).y}`) + ln('Days to your turn', String(days)) + ln('You collect', `${money(k.payout)} ${cur}`, 'good-t');
    h += ln('Installments left', `${left} / ${c.months}`);
    if (next != null) h += ln('Next installment', `${money(c.share)} ${cur} · ${C.fmtDay(next)}`);
    h += progress(c.months > 0 ? c.paid / c.months : 0);
    const btns = (collectNow ? `<button class="btn filled" data-act="gameya-payout" data-id="${c.id}">Got my payout</button>` : '') +
      (next != null && next <= s.today + 7 ? `<button class="btn tonal" data-act="gameya-pay" data-id="${c.id}">Paid installment</button>` : '');
    return card(h + (btns ? `<div class="btns">${btns}</div>` : ''), collectNow ? 'tonal' : '');
  }).join('');
}

function risesCard(d) {
  const rises = d.rises.slice(0, 3);
  if (!rises.length) return '';
  return card(`${label('Prices are rising')}` + rises.map((r) => `<div class="pline"><b>${esc(r.name)}</b><span class="bad-t b">▲ ${r.percent}% vs your usual</span></div>`).join('') +
    `<div class="small">At this pace, compared with your average of the last 3 months</div>`, 'tonal');
}

// ---------- Everything I own ----------

function wealthEntry() {
  const w = R.wealth();
  return card(`${label('Everything I own')}<div class="row-flex"><div class="big grow">${money(w.total)} ${esc(base())}</div><span class="chev">›</span></div>${w.dollars != null ? `<div class="small">≈ $${money(w.dollars)}</div>` : ''}`, 'tap', 'data-act="open" data-r="wealthPage"');
}
function sparkline(values) {
  const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1, W = 320, H = 110;
  const pts = values.map((v, i) => [i * W / Math.max(values.length - 1, 1), H - 8 - (v - lo) / span * (H - 16)]);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" aria-hidden="true"><polyline fill="none" stroke="var(--primary)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${pts.map((p) => p.join(',')).join(' ')}"/><circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="5" fill="var(--primary)"/></svg>`;
}
function wealthPage() {
  const w = R.wealth(), cur = base(), today = C.todayEpoch();
  const ln = (l, v, tone = '') => `<div class="pline"><span>${esc(l)}</span><span class="${tone} b">${esc(v)}</span></div>`;
  let total = `${label('Total')}<div class="huge">${money(w.total)} ${esc(cur)}</div><div class="gap8"></div>` + ln('Money I have', `${money(w.cash)} ${cur}`) + (w.piggyHeld > 0 ? ln('In my piggy bank', `${money(w.piggyHeld)} ${cur}`) : '') + ln("Gold I bought, at today's price", `${money(w.gold)} ${cur}`);
  if (w.dollars != null) total += ln('In dollars', `$${money(w.dollars)}`);
  if (w.goldGrams != null) total += ln('In gold (21k)', `${C.fmt(Math.round(w.goldGrams * 10) / 10)} g`);
  if (w.dollars == null && w.goldGrams == null) total += `<div class="small">Turn on today's rates in Currencies & gold to see dollars and gold</div>`;
  let time = label('Over time');
  if (w.history.length < 2) time += `<div class="small">Nothing to draw yet.</div>`;
  else {
    time += sparkline(w.history.map((p) => p[1]));
    for (const [l, d] of [['Last 7 days', 7], ['Last 30 days', 30], ['Last 90 days', 90]]) {
      const ch = C.wealthChange(w.history, today, d);
      if (ch != null) time += ln(l, `${ch >= 0 ? '+' : '−'}${money(Math.abs(ch))} ${cur}`, ch >= 0 ? 'good-t' : 'bad-t');
    }
  }
  if (w.salaryComing > 0) total += ln('Salary still coming (not counted above)', `${money(w.salaryComing)} ${cur}`);
  if (w.cash < 0) total += `<div class="small bad-t">Your money is below zero because Pocketta only counts what you typed. Tap Change my balance and type what you really have.</div><div class="gap8"></div>`;
  total += `<button class="btn tonal wide" data-act="open" data-r="explainPage">See income, spending and balance corrections</button><div class="gap8"></div><button class="btn tonal wide" data-act="edit-balance">Change my balance</button><div class="small">A change is saved as a balance correction, separate from income and spending.</div>`;
  return topbar('Everything I own') + `<main class="page">${card(total)}${card(time)}</main>`;
}

function explainPage() {
  const e = R.explainBalances(), cur = base();
  const line = (x) => {
    const items = x.items || [];
    const rows = items.map((i) => {
      const date = i.day == null ? '' : `<div class="small">${esc(C.fmtDay(i.day))}</div>`;
      const v = i.direction === 0 ? i.amount : i.amount * i.direction;
      const val = `${i.direction === 0 ? '' : v > 0.004 ? '+' : v < -0.004 ? '−' : ''}${money(Math.abs(v))} ${esc(cur)}`;
      const cls = i.direction === 0 ? '' : v > 0.004 ? 'good-t' : v < -0.004 ? 'bad-t' : '';
      const can = !!(i.id || i.destination);
      const attrs = i.id ? `data-act="edit-txn" data-id="${i.id}"` : i.destination ? `data-act="open" data-r="${i.destination === 'commit' ? 'commit' : i.destination === 'goals' ? 'goalsPage' : 'income'}"` : '';
      const inner = `<div class="grow"><div>${esc(i.title)}</div>${date}</div><b class="${cls}"><bdi dir="ltr">${val}</bdi></b>${can ? '<span class="epill">Edit</span>' : ''}`;
      return can ? `<button class="eitem tap" ${attrs}>${inner}</button>` : `<div class="eitem">${inner}</div>`;
    }).join('');
    const sign = x.amount > 0.004 ? '+' : x.amount < -0.004 ? '−' : '';
    const summary = `<div class="eline"><span class="grow"><span>${esc(x.title)}</span>${items.length ? ' ▸' : ''}${x.note ? `<div class="small">${esc(x.note)}</div>` : ''}</span><b><bdi dir="ltr">${x.bold ? '' : sign}${money(Math.abs(x.amount))} ${esc(cur)}</bdi></b></div>`;
    const fix = { 'Balance you started with': 'edit-balance', 'Money in my account': 'edit-balance', 'Money from before this month': 'edit-balance', 'Salary still expected': 'open|income', 'In my piggy bank': 'open|piggyPage', "Gold at today's price": 'open|currencyPage' }[x.title];
    const fixBtn = fix ? `<button class="btn tonal" ${fix.startsWith('open|') ? `data-act="open" data-r="${fix.slice(5)}"` : `data-act="${fix}"`}>Edit</button>` : '';
    return items.length ? `<details class="line"><summary>${summary}</summary><div class="inset">${rows}${fixBtn}</div></details>` : summary + fixBtn;
  };
  const section = (title, total, lines, note) => card(`${label(title)}<div class="big-n">${money(total)} ${esc(cur)}</div><div class="small">${note}</div><div class="gap8"></div>${lines.map(line).join('')}`);
  return topbar('Where the balance comes from') + `<main class="page">
    <div class="small">Open a line to see its entries. Tap an entry, or Edit, to change it.</div>
    ${section('Available', e.available, e.availableLines, 'What remains for this month after spending, commitments and money set aside.')}
    ${section('Everything I own', e.mine, e.mineLines, 'Your account, piggy bank and gold. Balance corrections are separate from income and spending.')}
    <button class="btn filled wide" data-act="edit-balance">Correct my real balance</button>
  </main>`;
}

// ---------- Plan ahead: can I afford this, what if I save, emergency mode ----------

const monthsText = (m) => m <= 0 ? 'now' : m === 1 ? '1 month' : `${m} months`;
const pline = (l, v, tone = '', bold = false) => `<div class="pline"><span>${esc(l)}</span><span class="${tone} ${bold ? 'b' : ''}">${esc(v)}</span></div>`;
const goalDateText = (today, months) => C.fmtMonthYear(C.goalDateAfter(today, months));

function emergencyCard(d, full) {
  const e = d.emergency, cur = base();
  if (!e) return full ? card(`${label('Emergency mode')}<div class="good-t b">Your money should last until the end of the month</div>`) : '';
  let h = `${label('Emergency mode')}<div class="mid">Your money may run out</div>` +
    pline('Money runs out around', C.fmtDay(e.runOutDate), '', true) + pline('Days before the month ends', String(e.daysShort)) +
    pline('Missing by month end', `${money(e.shortfall)} ${cur}`, 'bad-t', true);
  if (full) {
    if (e.postpone.length) h += `<div class="gap8">${label('Postpone if you can')}</div>` + e.postpone.map((p) => pline(`${p.name} · ${C.fmtDay(p.due)}`, `${money(p.amount)} ${cur}`)).join('');
    if (e.cuts.length) h += `<div class="gap8">${label('Spend less on')}</div>` + e.cuts.map((c) => pline(c.name, `−${money(c.amount)} ${cur}`)).join('');
    h += e.uncovered > 0
      ? `<div class="gap8">${pline('Still missing after this', `${money(e.uncovered)} ${cur}`, 'bad-t', true)}<div class="small">Think about extra income or moving money from savings</div></div>`
      : `<div class="gap8 good-t b">Do both and you reach the end of the month.</div>`;
  } else h += `<div class="small">Tap to see what to postpone or cut</div>`;
  return card(h, 'tonal' + (full ? '' : ' tap'), full ? '' : 'data-act="open" data-r="plan"');
}

/** Try a decision before making it: a big purchase, paying over some months, or a new gam'eya. Nothing is saved or sent anywhere. */
function affordBox() {
  const chipRow = (act, items, on) => `<div class="chips">${items.map(([v, l]) => `<button type="button" class="chip ${String(v) === String(on) ? 'on' : ''}" data-act="${act}" data-val="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
  return `<div class="small">A big purchase, paying over some months, or a new gam'eya. See what it does before you decide.</div>` +
    chipRow('plan-mode', [['ONCE', 'Pay it now'], ['SPLIT', 'Pay over months'], ['SHARE', "New gam'eya"]], ui.plan.mode) +
    numField('price', ui.plan.mode === 'SHARE' ? 'Share each month' : 'Price', ui.plan.price, { suffix: base() }) +
    (ui.plan.mode !== 'ONCE' ? numField('months', 'Number of months', ui.plan.months, { int: true }) : '') +
    `<div id="afford-out">${affordOut()}</div>`;
}
function affordOut() {
  const d = R.planData(), s = R.S(), b = d.home.budget, cur = base();
  const amount = C.parseNumber(ui.plan.price) || 0;
  if (!(amount > 0)) return `<div class="small">Type an amount to see what it does to this month and the next ones</div>`;
  const months = Math.min(Math.max(Math.floor(C.parseNumber(ui.plan.months) || 1), 1), 60);
  const ahead = R.planAhead();
  const r = X.decisionSimulate(ui.plan.mode, amount, months, b.left, d.home.free, ahead);
  const tone = r.verdict === 'GOOD' ? 'good-t' : r.verdict === 'NO' ? 'bad-t' : 'warn-t';
  let h = `<div class="mid ${tone}">${{ GOOD: 'Yes, it fits', TIGHT: 'It fits, but it takes from what you set apart', NO: 'It does not fit' }[r.verdict]}</div>` +
    (r.months > 1 ? pline('Each month', `${money(r.monthly)} ${cur}`) : '') +
    pline('Available now', `${money(b.left)} ${cur}`) + pline('Available after', `${money(r.availableAfter)} ${cur}`, tone, true) +
    pline('Free now', `${money(d.home.free)} ${cur}`) + pline('Free after', `${money(r.freeAfter)} ${cur}`, tone, true);
  if (r.ahead.length) {
    h += `<div class="gap8">${label('What is left in the coming months')}</div>` +
      r.ahead.map((m) => pline(C.fmtMonthYear(P.ymStart(m.ym)), `${money(m.before)} → ${money(m.after)} ${cur}`, m.after < 0 ? 'bad-t' : '', m.after < 0)).join('');
    if (ahead.length < r.months - 1) h += `<div class="small">The plan only looks ${ahead.length} months ahead.</div>`;
  }
  if (ui.plan.mode === 'SHARE') h += `<div class="small">The payout when it is your turn is not counted here.</div>`;
  if (r.availableAfter < 0) {
    const delay = C.canAfford(r.monthly, b.left, b.left, s.goalAmount, s.goalSaved, s.savingsPerMonth || 0).goalDelayMonths;
    h += `<div class="small">It would have to come out of your savings: ${money(-r.availableAfter)} ${esc(cur)}</div>`;
    if (delay > 0) h += `<div class="small">Your goal moves back ${monthsText(delay)}</div>`;
  }
  return h + `<div class="small">Worked out on this device only. Nothing is saved or sent.</div>`;
}

function simOut() {
  const d = R.planData(), s = R.S(), cur = base();
  const cats = d.categories.filter((c) => !C.FIXED_CATEGORIES.includes(c.name) && c.monthly > 0).slice(0, 8);
  if (!cats.length) return `<div class="small">Add some spending first, then try cutting a category</div>`;
  const cat = cats.find((c) => c.name === ui.plan.cat) || cats[0];
  const sim = C.simulateCut(cat.monthly, ui.plan.pct, s.goalAmount, s.goalSaved, s.savingsPerMonth || 0);
  const chipRow = (act, items, on) => `<div class="chips">${items.map(([v, l]) => `<button type="button" class="chip ${String(v) === String(on) ? 'on' : ''}" data-act="${act}" data-val="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
  let h = chipRow('plan-cat', cats.map((c) => [c.name, c.name]), cat.name) + `<div class="gap8"></div>` + chipRow('plan-pct', [10, 20, 30, 50].map((p) => [p, `${p}%`]), ui.plan.pct) + `<div class="gap8"></div>` +
    pline('You spend per month', `${money(cat.monthly)} ${cur}`) + pline('You would save per month', `${money(sim.extraPerMonth)} ${cur}`, 'good-t', true) +
    pline('You would save per year', `${money(sim.extraPerMonth * 12)} ${cur}`);
  if (!(s.goalAmount > 0)) h += `<div class="small">Set a savings goal in Settings to see the date</div>`;
  else if (s.goalSaved >= s.goalAmount) h += `<div class="good-t b">Goal reached!</div>`;
  else if (sim.monthsAfter != null) {
    if (sim.monthsBefore != null) h += pline('Goal date now', goalDateText(d.home.today, sim.monthsBefore));
    h += pline('Goal date with this cut', goalDateText(d.home.today, sim.monthsAfter), 'good-t', true);
    if (sim.monthsSooner > 0) h += `<div class="good-t b">Sooner by ${monthsText(sim.monthsSooner)}</div>`;
    else if (sim.monthsBefore == null) h += `<div class="small">Without a monthly saving the goal has no date. This cut gives it one.</div>`;
  }
  return h;
}

function plan() {
  const d = R.planData();
  return topbar('Plan ahead') + `<main class="page">` + emergencyCard(d, true) +
    card(`${label('Try a decision')}<div id="afford-box">${affordBox()}</div>`) +
    card(`${label('What if I save?')}<div id="sim-out">${simOut()}</div>`) + `</main>`;
}
function planEntryCard() {
  const d = R.planData();
  return emergencyCard(d, false) + risesCard(d) + card(`<div class="row-flex gap16"><span class="bigicon">🧮</span><div class="grow"><b>Plan ahead</b><div class="small">Can I afford this? What if I save?</div></div><span class="chev">›</span></div>`, 'tap', 'data-act="open" data-r="plan"');
}

function more() {
  const row = (ic, title, sub, r) => `<div class="more-row tap" data-act="open" data-r="${r}"><span class="more-ic">${licon(ic, 22)}</span>
    <div class="grow"><div>${esc(title)}</div><div class="small">${esc(sub)}</div></div><span class="chev">›</span></div>`;
  const group = (title, rows) => card(label(title) + rows);
  return topbar('More') + `<main class="page more">` +
    `<div class="card tap more-search" data-act="open" data-r="searchPage">${licon('search', 22)}<span class="muted">Search every screen and setting</span></div>` +
    group('Accounts & wallets', row('wallet', 'Match my balance', 'Type your real balance, see the difference, add what is missing or fix it', 'reconcilePage') + row('coins', 'Currencies & gold', "Convert money and gold, today's prices, your own rates", 'currencies')) +
    group('Categories & tags', row('tag', 'Categories', 'Categories, sub-categories and monthly limits', 'categories') + row('tag', 'Tags', 'Weddings, trips, projects: see the total of each across categories', 'tagsPage') + row('chart', 'Category by month', 'Pick a category or tag: total, every day, and all its spending', 'catMonth')) +
    group('Goals & saving', row('target', 'Goals', 'Umra, a car, a laptop, each with its own date', 'goalsPage') + row('wallet', 'Piggy bank', 'Everything you saved, month by month', 'piggyPage') + row('spend', 'Month plan', 'Every month like your spreadsheet: income, installments, living, what is left', 'monthPlanPage') + row('wallet', 'Income & salary', 'Your monthly salary, other income, money set aside', 'income') + row('coins', 'Everything I own', 'Your money and gold in one number, in dollars and gold, and how it changed', 'wealthPage')) +
    group('Reports & insights', row('chart', 'Spending path', 'Everyday spending so far against earlier months, as a range', 'trajectoryPage') + row('more', 'Spending layers', 'Fixed, essential and optional, the days you spend on, and your buying power', 'layers') + row('scale', 'Plan ahead', 'Can I afford this? What if I save? When money runs short', 'plan')) +
    group('Look & settings', row('cloud', 'Settings', 'Month start, look, savings goal, PIN lock, backup', 'settings')) +
    `<div class="card bigcard tap dangercard" data-act="open" data-r="freshStart"><span class="bigicon">🗑️</span>
    <div class="grow"><div class="mid" style="color:var(--error)">Start over</div><div class="small">Choose what to wipe and what to keep, then enter your real balance</div></div><span class="chev">›</span></div></main>`;
}

function income() {
  const s = R.S();
  const cycle = C.cycleFor(C.todayEpoch(), s.cycleStart);
  const incomes = R.data.txns.filter((t) => t.type === 'INCOME' && cycle.contains(t.epochDay)).sort((a, b) => b.epochDay - a.epochDay);
  const curYm = R.salaryYm();
  const steps = Object.entries(s.salarySteps || {}).map(([k, v]) => [+k, v]).sort((a, b) => a[0] - b[0]);
  return topbar('Income & salary') + `<main class="page" id="income">` +
    card(label('Monthly salary') + `<div class="small">Added by itself every month on its day. Change it here, in one place.</div>` +
      numField('salary', 'Salary', P.stepAt(s.salarySteps, curYm) ?? s.salary, { suffix: base() }) +
      dateField('salaryFrom', 'The new salary counts from', P.ymStart(curYm)) +
      `<div class="small">This month or earlier: the salary already recorded is corrected too. A later month: it changes then, and nothing before it moves.</div>` +
      numField('salaryDay', 'Day of the month it arrives', s.salaryDay, { int: true }) +
      numField('savings', 'Set aside for savings each month (optional)', s.savingsPerMonth, { suffix: base() }) +
      numField('household', 'Household shopping each month (optional)', s.household, { suffix: base() }) +
      `<div class="small">Counted inside Reserved on Today. Groceries you add use this amount first.</div>` +
      `<button class="btn filled" data-act="save-income">Save</button>`) +
    (steps.length ? card(label('Planned salary changes') + steps.map(([k, v]) => `<div class="row-flex"><div class="grow small">From ${esc(P.ymLabel(k))}: ${money(v)} ${esc(base())}</div><button class="btn text" data-act="rm-step" data-ym="${k}">Remove</button></div>`).join('')) : '') +
    `<div class="row-flex pad"><div class="label grow">Income this month · ${money(incomes.reduce((a, t) => a + R.base(t), 0))}</div><button class="btn outline" data-act="open" data-r="add" data-type="INCOME">Add income</button></div>` +
    (incomes.length ? incomes.map(txnRow).join('') : `<p class="empty">Nothing yet this month.</p>`) +
    `<p class="small pad">Other income: gam'eya payout, borrowed money (also saved as a debt), side work, gifts. Pick the category when you add it.</p></main>`;
}

function categories() {
  const list = R.categories().filter((c) => c.kind === ui.catKind).sort((a, b) => a.sort - b.sort);
  const parents = list.filter((c) => c.parentId == null);
  return topbar('Categories', `<button class="icon-btn" data-act="edit-cat" data-id="0" aria-label="Add category">${icon('add')}</button>`) + `<main class="page">` +
    `<div class="pad">${chips('catkind', [['EXPENSE', 'Spending'], ['INCOME', 'Income']], ui.catKind, 'seg')}</div>` +
    parents.map((p) => row(p.name, p.monthlyLimit > 0 ? `Limit ${C.fmt(p.monthlyLimit)} a month` : '', {
      icon: p.emoji || p.name, act: 'edit-cat', data: `data-id="${p.id}"`,
      trailing: ui.catKind === 'EXPENSE' ? `<button class="btn text" data-act="add-sub" data-id="${p.id}">+ Sub</button>` : '',
    }) + list.filter((c) => c.parentId === p.id).map((c) => `<div class="indent">${row(c.name, '', { act: 'edit-cat', data: `data-id="${c.id}"` })}</div>`).join('')).join('') + `</main>`;
}

function catEditor(c, parentId = null) {
  const isNew = !c;
  c = c || { id: 0, name: '', parentId, kind: ui.catKind, monthlyLimit: 0, sort: R.data.categories.length, archived: false };
  const body = field('name', 'Name', c.name) +
    field('emoji', 'Emoji (empty = chosen from the name)', c.emoji || '') +
    `<div class="small">Pick one, or type or paste your own.</div>` +
    `<div class="emoji-row">${C.EMOJI_CHOICES.map((e) => `<button type="button" class="emoji-pick ${e === c.emoji ? 'on' : ''}" data-act="pick-emoji" data-e="${e}">${e}</button>`).join('')}</div>` +
    (c.parentId == null && c.kind === 'EXPENSE' ? numField('limit', 'Monthly limit (optional)', c.monthlyLimit) + `<div class="small">The bar turns amber near the limit and red when you go over.</div>` : '') +
    (isNew ? '' : `<div class="small">Deleting hides it. Past records keep it.</div>`);
  sheet({
    title: isNew ? (parentId ? 'New sub-category' : 'New category') : c.name, body,
    onDelete: isNew ? null : () => { R.byId(R.data.categories, c.id).archived = true; R.changed(); },
    onSave: (root) => {
      const name = val(root, 'name').trim();
      if (!name) return 'Give it a name';
      const nc = { ...c, name, monthlyLimit: num(root, 'limit') || 0, emoji: val(root, 'emoji').trim().slice(0, 12) };
      if (isNew) R.data.categories.push({ ...nc, id: R.nextId() }); else Object.assign(R.byId(R.data.categories, c.id), nc);
      R.changed();
    },
  });
}

function currencyPage() {
  const s = R.S();
  const rates = Object.entries(s.rates).sort();
  const online = Object.keys(s.onlineRates).sort();
  const goldRows = ['24', '21', '18'].filter((k) => s.gold[k]).map((k) => `<div class="kv"><span>Karat ${k}</span><b>${money(s.gold[k])} ${esc(s.baseCurrency)}</b></div>`).join('');
  return topbar('Currencies & gold') + `<main class="page" id="cur">` +
    card(label("Today's rates and gold") + `<label class="switch-row"><span>Update rates from the internet</span><input type="checkbox" data-act="toggle-auto" ${s.autoRates ? 'checked' : ''}></label>
      ${s.autoRates ? `<div class="small">${s.ratesUpdated ? `Rates of ${esc(String(s.ratesUpdated).slice(0, 16))}` : 'No rates yet. Tap Update now.'}</div>
      ${online.length ? `<div class="small">Currencies to show:</div><div class="chips">${online.map((c) => `<button type="button" class="chip ${s.autoCurrencies.includes(c) ? 'on' : ''}" data-act="auto-cur" data-c="${c}">${c}</button>`).join('')}</div>` : ''}
      ${s.autoCurrencies.filter((c) => s.onlineRates[c]).map((c) => `<div class="kv"><span>1 ${c}</span><b>${C.fmt(s.onlineRates[c])} ${esc(s.baseCurrency)}${R.isManual(c) ? ` (you set ${C.fmt(s.rates[c])})` : ''}</b></div>`).join('')}
      ${goldRows ? `<div class="label pad-t">Gold, per gram</div>${goldRows}<div class="small">From the world gold price and the dollar rate. Shops may differ a little.</div>` : ''}
      <button class="btn text" data-act="update-rates">Update now</button>` : `<div class="small">Turned off. Only the rates you type below are used.</div>`}`) +
    goldCard() +
    card(label('Your own rates') + `<div class="small">A rate you type here always wins over the internet one.</div>` +
      rates.map(([c, r]) => `<div class="row-flex line"><span class="grow">1 ${esc(c)} = ${C.fmt(r)} ${esc(s.baseCurrency)}</span><button class="btn text" data-act="edit-rate" data-c="${esc(c)}">Edit</button><button class="btn text" data-act="del-rate" data-c="${esc(c)}">Remove</button></div>`).join('') +
      `<div class="two">${field('code', 'Code (USD)', '')}${numField('rate', 'Rate', null)}</div><button class="btn filled" data-act="save-rate">Save rate</button>`) +
    card(label('Main currency') + mainCurrencyBody(s)) + `</main>`;
}

function goldCard() {
  const s = R.S(), buys = s.goldBuys || [], sum = C.goldSummary(buys, s.gold), cur = esc(s.baseCurrency);
  const tone = (v) => (v >= 0 ? 'good-t' : 'bad-t');
  let html = label('My gold') + `<div class="small">Your gold and its profit or loss against today's price. Buy and sell in the piggy bank.</div>`;
  if (sum) {
    html += `<div class="mid ${tone(sum.profit)}">${sum.profit >= 0 ? 'Profit' : 'Loss'} ${money(Math.abs(sum.profit))} ${cur}</div>
      <div class="small ${tone(sum.profit)}"><bdi>${sum.profit >= 0 ? '+' : '−'}${C.fmt(Math.abs(Math.round(sum.percent * 10) / 10))}%</bdi></div>
      <div class="small">${C.fmt(sum.grams)} g · Paid ${money(sum.cost)} · Worth ${money(sum.value)} ${cur}</div>`;
  } else if (buys.length) html += `<div class="small">Today's gold price isn't downloaded yet.</div>`;
  html += buys.map((b, i) => {
    const pr = C.goldProfit(b, s.gold);
    return `<div class="row-flex line"><div class="grow"><b>Karat ${esc(b.karat)} · ${C.fmt(b.grams)} g</b><div class="small">Bought at ${C.fmt(b.price)} per gram</div>
      ${pr == null ? '' : `<div class="small ${tone(pr)}">${pr >= 0 ? 'Profit' : 'Loss'} ${money(Math.abs(pr))} ${cur}</div>`}</div>
      <button class="btn text" data-act="gold-del" data-i="${i}">Remove</button></div>`;
  }).join('');
  html += `<button class="btn filled" data-act="open" data-r="piggyPage">Bought or sold gold? Go to the piggy bank</button>`;
  return card(html);
}

// ---------- Settings ----------

function settings() {
  const s = R.S();
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  return topbar('Settings') + `<main class="page" id="settings">` +
    card(label('Month') + `<div class="row-flex">${numField('start', 'My month starts on day', s.cycleStart, { int: true })}<button class="btn text" data-act="save-start">Save</button></div>`) +
    card(label('Look') + `<div class="small">Night mode</div>` + chips('theme', [['AUTO', 'Auto'], ['LIGHT', 'Light'], ['DARK', 'Dark']], s.theme, 'seg') + `<div class="small pad-t">Language</div>` + chips('lang', [['EN', 'English'], ['AR', 'العربية']], s.lang || 'EN', 'seg')) +
    card(label('Savings goal') + `<div class="small">Set a goal (Umra, car, wedding...) and watch the ring fill up on Today.</div>` +
      field('goalName', 'Name', s.goalName) + `<div class="two">${numField('goalAmount', 'Goal amount', s.goalAmount, { suffix: base() })}${numField('goalSaved', 'Saved so far', s.goalSaved, { suffix: base() })}</div>` +
      `<button class="btn filled" data-act="save-goal">Save</button>`) +
    card(label('Add screen') + `<div class="small">Show more boxes when you add something, so you can see where money goes and where it comes from.</div>` +
      [['need', 'Need or want?'], ['how', 'Paid how? (cash, card, wallet)'], ['where', 'Where, or who it came from']].map(([k, l]) => `<label class="switch-row"><span>${esc(l)}</span><input type="checkbox" data-act="toggle-addfield" data-k="${k}" ${(s.addFields || {})[k] ? 'checked' : ''}></label>`).join('')) +
    card(label('Alerts') + `<label class="switch-row"><span>Tell me when my free money is used up</span><input type="checkbox" data-act="toggle-alert" ${s.budgetAlert ? 'checked' : ''}></label>
      <label class="switch-row"><span>Gentle alerts on Today (spending pace, small spending that adds up)</span><input type="checkbox" data-act="toggle-gentle" ${s.gentleAlerts !== false ? 'checked' : ''}></label>
      <label class="switch-row"><span>Tell me when a category goes over its monthly limit</span><input type="checkbox" data-act="toggle-limit" ${s.limitAlert !== false ? 'checked' : ''}></label>
      <label class="switch-row"><span>At month end, ask what to do with what's left</span><input type="checkbox" data-act="toggle-monthend" ${s.monthEndReminder !== false ? 'checked' : ''}></label>
      <div class="chips">${[['ASK', 'Ask me'], ['PIGGY', 'Always all to piggy bank'], ['CARRY', 'Always let it carry on'], ['FIXED', 'Always a fixed amount'], ['PCT', 'Always a percent']].map(([v, l]) => `<button type="button" class="chip ${(s.monthEndMode || 'ASK') === v ? 'on' : ''}" data-act="monthend-mode" data-v="${v}">${l}</button>`).join('')}</div>
      ${s.monthEndMode === 'FIXED' || s.monthEndMode === 'PCT' ? numField('monthEndValue', s.monthEndMode === 'PCT' ? 'Percent of what is left' : 'Amount to move', s.monthEndValue || '', { suffix: s.monthEndMode === 'PCT' ? '%' : base() }) : ''}
      <div class="small">Bills, installments and gam'eya shares that are due soon (by the days you choose on each one) show on Home and as a number on the app icon.</div>`) +
    card(label('Privacy') + (s.pinHash
      ? `<div class="row-flex"><span class="grow">PIN lock is on</span><button class="btn text" data-act="pin-set">Change</button><button class="btn text danger" data-act="pin-off">Turn off</button></div>`
      : `<div class="row-flex"><span class="grow">Lock the app with a PIN</span><button class="btn tonal" data-act="pin-set">Set PIN</button></div>`) +
      (s.pinHash ? `<div class="small pad-t">Lock after I leave</div>` + chips('lockgrace', [[0, 'Right away'], [30, '30 seconds'], [60, '1 minute'], [300, '5 minutes']], s.lockGrace ?? 60, 'seg') : '') +
      `<div class="small">${s.pinHash ? 'Asked when you open the app or come back after the time you chose.' : 'Asked when you open the app or come back after a minute.'}</div>`) +
    csvCard() +
    card(label('Sync and backup') + syncCard()) +
    card(label('Backup') + `<div class="small">Everything is on this phone only, inside the browser. Save a backup file now and then (to Files, Drive, or WhatsApp to yourself). If you clear Safari's website data, the app's data goes too.</div>
      <div class="btns"><button class="btn outline" data-act="backup">Save backup</button><button class="btn outline" data-act="restore">Restore</button></div>
      <input type="file" id="restore-file" accept=".json,application/json" hidden>`) +
    card(label('About') + `<div>Pocketta web ${VERSION}${standalone ? ' · on home screen' : ''}</div>
      <div class="small">Updates come by themselves the next time you open it with internet.</div>
      <button class="btn text" data-act="privacy">Privacy policy</button>`) + `</main>`;
}


/** Settings card: the transactions of a date range as a CSV file (opens in Excel and Google Sheets). */
function csvCard() {
  const cy = C.cycleFor(C.todayEpoch(), R.S().cycleStart);
  return card(label('Export to Excel (CSV)') + `<div class="small">A CSV file with all your transactions. Opens in Excel and Google Sheets.</div>` +
    dateField('csvFrom', 'From', cy.start) + dateField('csvTo', 'To', cy.nextStart - 1) +
    `<div class="chips pad-t"><button type="button" class="chip" data-act="csv-range" data-k="this">This month</button><button type="button" class="chip" data-act="csv-range" data-k="last">Last month</button><button type="button" class="chip" data-act="csv-range" data-k="all">Everything</button></div>
    <div class="btns"><button class="btn filled" data-act="csv-save">Save file</button></div>`);
}
function syncCard() {
  const i = Sync.info();
  const note = `<div class="lock-note">🔒 Your money data is locked on this device before it is sent. Only you can open it, with your encryption key. Nobody else can, not even us.</div>`;
  if (!Sync.signedIn()) {
    return `<div class="small">Optional. Pocketta works exactly the same without an account. Sign in to keep your phone and laptop in sync and to have an automatic backup.</div>
      <button class="btn outline google" data-act="sync-in"><span class="gdot"></span>Sign in with Google</button>${note}`;
  }
  const when = i.lastSyncAt ? ago(i.lastSyncAt) : 'not yet';
  const st = i.busy ? 'Syncing...' : i.error === 'offline' ? 'No internet. It will sync when you are back online.' : i.error ? esc(i.error) : i.status === 'paused' ? 'Paused. Tap Sync now to choose.' : 'Sync is on';
  return `<div class="row-flex"><b class="grow">${st}</b></div>
    <div class="small">${esc(i.email)}</div>
    ${i.encrypted ? '<div class="small">Encrypted on this device</div>' : ''}
    <div class="small">Last sync: ${esc(when)}</div>
    <div class="btns"><button class="btn filled" data-act="sync-now">Sync now</button><button class="btn outline" data-act="sync-out">Sign out</button></div>
    <div class="small">If you sign out, your data stays on this device and sync stops.</div>
    <label class="row-flex"><span class="grow"><b>Use cloud always</b><div class="small">On: it syncs by itself and asks only when this device and the cloud hold different data. Off: it also asks before the first upload.</div></span><input type="checkbox" data-act="cloud-always" ${i.cloudAlways ? 'checked' : ''}></label>${note}
    ${Sync.hasKeys() ? `<div class="label">Encryption</div><div class="btns"><button class="btn outline" data-act="enc-newkey">New encryption key</button></div>` : ''}
    <button class="btn text danger" data-act="sync-delete">Delete my data from the cloud</button>`;
}
function ago(t) {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString();
}
function fmtAt(t) { return t ? new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : ''; }


function syncSetup({ recovery }) {
  return new Promise((resolve) => {
    let done = false;
    const fin = (v) => { if (!done) { done = true; resolve(v); } };
    const { el } = sheet({
      title: 'Lock your data',
      body: `<p>Your data is locked on this device before it goes to the cloud. The app made your encryption key for you. Nobody can read your data without it, not even us.</p>
        <div class="recovery">${esc(recovery)}</div>
        <button type="button" class="btn text" data-act="copy-text" data-text="${esc(recovery)}">Copy</button>
        <button type="button" class="btn text" data-act="download-text" data-text="${esc(recovery)}">Download as a file</button>
        <p class="small">Copy it or download it as a file, and keep it somewhere safe. A new device needs it once. If you lose it, your cloud copy cannot be opened. The data on your devices stays.</p>`,
      saveLabel: 'Lock and continue',
      onSave: (root) => {
        if (!root.dataset.saved) return 'Copy or download the key first';
        fin({ password: recovery });
      },
      onClose: () => fin(null),
    });
    el.addEventListener('click', (e) => { if (e.target.closest('[data-act="copy-text"],[data-act="download-text"]')) el.dataset.saved = '1'; });
  });
}

function syncUnlock({ bad }) {
  return new Promise((resolve) => {
    let done = false, switching = false;
    const fin = (v) => { if (!done) { done = true; resolve(v); } };
    const main = sheet({
      title: 'Open your data',
      body: `<p>This account's data is locked. Paste your encryption key, or choose the key file you downloaded. If you set a password in an older version, type that instead. You will not be asked again on this device.</p>` +
        (bad ? `<p class="err">That did not work. Try again.</p>` : '') + field('pw', 'Encryption key', '', { ph: 'XXXXX-XXXXX-XXXXX-XXXXX' }) +
        `<button type="button" class="btn outline" data-s="pick">Choose the key file</button><input type="file" accept=".txt,text/plain" hidden data-s="file">`,
      saveLabel: 'Open',
      extra: `<button type="button" class="btn text danger" data-s="wipe">I lost the key</button>`,
      onSave: (root) => { const v = val(root, 'pw').trim(); if (!v) return 'Paste your key or choose the file'; fin({ mode: 'auto', secret: v }); },
      onClose: () => { if (!switching) fin(null); },
    });
    const file = main.el.querySelector('input[data-s=file]');
    main.el.querySelector('button[data-s=pick]').addEventListener('click', (e) => { e.stopPropagation(); file.click(); });
    file.addEventListener('change', async () => {
      const f = file.files[0]; if (!f) return;
      const m = /[A-Za-z0-9]{5}(?:-[A-Za-z0-9]{5}){3}/.exec(await f.text());
      if (!m) return toast('No key found in that file');
      const inp = main.el.querySelector('[name=pw],#pw,input[type=text]'); if (inp) { inp.value = m[0]; }
      toast('Key loaded. Tap Open');
    });
    main.el.querySelector('button[data-s=wipe]').addEventListener('click', (e) => {
      e.stopPropagation(); switching = true; main.close();
      sheet({ title: 'Delete the cloud copy?', body: `<p>${esc('Without the key the cloud copy cannot be opened. It is deleted for good. The data on this device stays and is uploaded again with a new key.')}</p>`, saveLabel: 'Delete', onSave: () => { fin({ wipe: true }); }, onClose: () => fin(null) });
    });
  });
}

/** Asked only when it is really needed: first upload, or two different copies of the same account. */
function syncChoose({ kind, local, cloud, newest }) {
  return new Promise((resolve) => {
    let done = false;
    const fin = (v) => { if (!done) { done = true; resolve(v); } };
    const line = (x) => `${x.txns} records · ${x.commitments} commitments`;
    let body, saveLabel;
    if (kind === 'first-upload') {
      body = `<p>Your data is on this device and nothing is in the cloud yet.</p><div class="pick sel"><b>On this device</b><div class="small">${esc(line(local))}</div></div><p class="small">It is uploaded to your own private space.</p>`;
      saveLabel = 'Upload my data';
      const { el } = sheet({ title: 'First sync', body, saveLabel, onSave: () => { fin('local'); }, onClose: () => fin(null) });
      return el;
    }
    body = `<p>This account already has data in the cloud, and this device has different data. Pick the one you want to keep. Nothing is merged.</p>
      <label class="pick"><input type="radio" name="keep" value="local" ${newest === 'cloud' ? '' : 'checked'}><div><b>Keep this device</b><div class="small">${esc(line(local))}${local.at ? ' · changed ' + esc(fmtAt(local.at)) : ''}<br>Replaces what is in the cloud</div></div></label>
      <label class="pick"><input type="radio" name="keep" value="cloud" ${newest === 'cloud' ? 'checked' : ''}><div><b>Keep the cloud copy</b><div class="small">${esc(line(cloud))} · saved ${esc(fmtAt(cloud.at))}${cloud.device ? ' from ' + esc(cloud.device) : ''}<br>Replaces what is on this device</div></div></label>
      <p class="small">Before anything is replaced, a safety copy of that side is kept.</p>`;
    sheet({ title: 'Your data is different', body, saveLabel: 'Continue', onSave: (el) => { fin($('input[name=keep]:checked', el).value); }, onClose: () => fin(null) });
  });
}

// ---------- Onboarding & lock ----------

// ---------- Country and currency ----------

const isAr = () => R.S().lang === 'AR';
const countryName = (c) => (isAr() ? c[1] : c[2]);
const curName = (code, en) => (isAr() ? CURRENCY_AR[code] || code : en || code);
function countryRows(selected) {
  const row = (key, flag, name, cur, dec) => `<button type="button" class="crow ${key === selected ? 'on' : ''}" data-act="pick-country" data-k="${key}" data-q="${esc((name + ' ' + cur).toLowerCase())}"><span class="flag">${flag}</span><span class="grow">${esc(name)}</span><small>${esc(cur)}${dec === 3 ? ' · 3' : dec === 0 ? ' · 0' : ''}</small></button>`;
  return COUNTRIES.map((c) => row(c[0], FLAGS[c[0]], countryName(c), c[3], c[4])).join('') +
    OTHER_CURRENCIES.map((o) => row('CUR:' + o[0], FLAGS.XX, curName(o[0], o[2]), o[0], o[3])).join('');
}
const countrySearch = () => `<input class="csearch" type="search" placeholder="${isAr() ? 'ابحث عن بلدك' : 'Search your country'}" data-act-input="csearch" autocomplete="off">`;
/** key -> [currency code, country code] for a row key like 'JO' or 'CUR:USD'. */
function pickedCurrency(key) {
  if (key.startsWith('CUR:')) return [key.slice(4), ''];
  const c = COUNTRIES.find((x) => x[0] === key);
  return c ? [c[3], c[0]] : ['EGP', 'EG'];
}

function mainCurrencyBody(s) {
  const c = R.country(), cur = s.baseCurrency;
  const where = c ? `${FLAGS[c[0]]} ${esc(countryName(c))} · ` : '';
  return `<div class="row-flex"><b class="grow">${where}${esc(curName(cur))} (${esc(cur)})</b><button class="btn text" data-act="change-country">${isAr() ? 'تغيير' : 'Change'}</button></div>
    <div class="small">${isAr() ? 'شكل الأرقام' : 'Numbers look like'}: <b>${esc(C.fmt(1234.5678))} ${esc(cur)}</b></div>
    <div class="small">${isAr() ? 'كل حاجة بتتحسب بالعملة دي. أسعار الدولار والذهب من النت بتتحول ليها.' : 'Everything is totalled in this currency. Internet rates and gold are converted to it.'}</div>
    <details class="small pad-t"><summary>${isAr() ? 'عملة تانية' : 'Another currency'}</summary><div class="row-flex">${field('base', 'Code', cur)}<button class="btn text" data-act="save-base">Save</button></div></details>`;
}
function countrySheet() {
  const sel = R.country() ? R.country()[0] : 'CUR:' + R.S().baseCurrency;
  sheet({
    title: isAr() ? 'اختار بلدك' : 'Pick your country',
    body: `${countrySearch()}<div class="clist" id="clist" data-sel="${esc(sel)}">${countryRows(sel)}</div>
      <div class="small">${isAr() ? 'تغيير العملة مش بيحوّل مبالغك القديمة، بيغيّر الرمز وعدد الخانات بس.' : 'Changing the currency does not convert your old amounts, only the symbol and decimals.'}</div>`,
    onSave: (root) => { const [cur, cc] = pickedCurrency($('#clist', root)?.dataset.sel || sel); R.setCurrency(cur, cc); toast('Saved'); },
  });
}

function onboarding() {
  return `<main class="page onboard" id="onb"><h1 class="brand">Pocketta</h1>
    ${chips('lang', [['EN', 'English'], ['AR', 'العربية']], R.S().lang || 'EN', 'seg')}
    <p>Four answers and you are in. Everything else is offered later, when it is useful. Your data stays on your phone.</p>
    <div class="field"><span>${isAr() ? 'بلدك وعملتك' : 'Your country and currency'}</span></div>
    ${countrySearch()}<div class="clist" id="clist" data-sel="EG">${countryRows('EG')}</div>
    ${numField('salary', 'Monthly salary (optional)', null, { suffix: 'EGP' })}
    ${numField('salaryDay', 'Salary day of the month', 1, { int: true })}
    <div class="small">Your month starts on the salary day.</div>
    <button class="btn filled wide" data-act="start">Start</button>
    <div class="small">You can change all of this later in More.</div>
    <div class="card pad-t"><div class="small">Already use Pocketta? Bring your data back from your Google account.</div>
      <button class="btn outline google" data-act="sync-in"><span class="gdot"></span>Sign in with Google</button></div></main>`;
}

function lockScreen() {
  return `<main class="lock"><h1 class="brand">Pocketta</h1><p>Enter your PIN</p>
    <input id="pin" class="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off">
    <div class="small" id="pin-msg"></div>
    <p class="small muted">Forgot it? Remove the app's website data in Safari settings to start over (this deletes your data).</p></main>`;
}

async function hashPin(pin, salt) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function pinSheet() {
  sheet({
    title: 'Set a PIN', body: numField('p1', 'New PIN (4 to 8 digits)', null, { int: true, type: 'password' }) + numField('p2', 'Type it again', null, { int: true, type: 'password' }),
    onSave: (root) => {
      const p1 = val(root, 'p1'), p2 = val(root, 'p2');
      if (!/^\d{4,8}$/.test(p1)) return 'Use 4 to 8 digits';
      if (p1 !== p2) return "The two PINs don't match";
      const salt = crypto.getRandomValues(new Uint32Array(2)).join('-');
      hashPin(p1, salt).then((h) => { R.S().pinSalt = salt; R.setSetting('pinHash', h); toast('PIN lock is on'); });
    },
  });
}

// ---------- After render hooks ----------

/** Long press on a chip removes it from "your usual" (it stays removed). */
function holdToRemove() {
  document.querySelectorAll('[data-act="fav-add"],[data-act="qa-chip"]').forEach((el) => {
    let timer = null;
    const start = () => { timer = setTimeout(() => { el.dataset.held = '1'; const g = R.suggestions()[+el.dataset.i]; if (g) { R.hideFavourite(g); toast('Removed'); } }, 600); };
    const stop = () => clearTimeout(timer);
    el.addEventListener('pointerdown', start); el.addEventListener('pointerup', stop); el.addEventListener('pointerleave', stop); el.addEventListener('pointercancel', stop);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  });
}

function afterRender(c) {
  if (c.r === 'reconcilePage') {
    const i = $('#recon-in');
    if (i) i.addEventListener('input', () => { reconState().actual = i.value; $('#recon-out').innerHTML = reconOut(); });
  }
  if (c.r === 'searchPage') {
    const q = $('#sr-q');
    q.addEventListener('input', () => { ui.search.q = q.value; $('#sr-out').innerHTML = searchOut(); });
    if (!c.focused) { c.focused = true; setTimeout(() => q.focus(), 60); }
  }
  if (c.r === 'add') {
    addRefresh();
    const q = $('#quick');
    const nf = $('[name="note"]');
    if (!c.id && !c.focused) { c.focused = true; setTimeout(() => (nf || q).focus(), 60); }
    q.addEventListener('input', () => { c.st.input = q.value; addRefresh(); });
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveTxn(); } });
    nf?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); q.focus(); } });
    holdToRemove();
    $('[name="date"]')?.addEventListener('change', (e) => { const d = C.fromIso(e.target.value); if (d != null) { c.st.date = d; } });
    $('[name="note"]')?.addEventListener('input', (e) => { c.st.noteField = e.target.value; addRefresh(); });
  }
  if (c.r === 'home') {
    holdToRemove();
    const el = $('#hero-amt');
    if (el) {
      const to = +el.dataset.v, from = ui.heroShown;
      ui.heroShown = to;
      if (from !== to && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const t0 = performance.now();
        const tick = (now) => {
          const k = Math.min((now - t0) / 700, 1), e = 1 - Math.pow(1 - k, 3);
          if (!el.isConnected) return;
          el.textContent = money(from + (to - from) * e);
          if (k < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }
    }
  }
  if (c.r === 'assistant') { const el = $('#chat'); if (el) window.scrollTo(0, document.body.scrollHeight); }
  if (c.r === 'monthPlanPage' && !ui.mp.scrolled) { ui.mp.scrolled = true; $('#mp-now')?.scrollIntoView({ block: 'center' }); }
  if (c.r === 'spend') {
    const s = $('#spend-search');
    s.addEventListener('input', () => { ui.spendSearch = s.value; $('#spend-list').innerHTML = spendList(spendData().txns); });
  }
}
function syncChips(group, v) { document.querySelectorAll(`[data-group="${group}"] .chip`).forEach((b) => b.classList.toggle('on', b.dataset.val === String(v))); }

async function updateBadge() {
  try {
    const n = R.S().onboarded ? R.dueSoon().length : 0;
    if (navigator.setAppBadge) n ? await navigator.setAppBadge(n) : await navigator.clearAppBadge();
  } catch { /* not supported */ }
}

// ---------- Actions ----------

const actions = {
  'salary-arrived': () => salaryArrivedSheet(),
  'mp-open': (el) => { const ym = +el.dataset.ym; ui.mp.open = ui.mp.open === ym ? null : ym; render(); },
  'mp-save': () => { const v = C.parseNumber($('#monthplan [name="living"]').value); R.setSetting('livingBase', v > 0 ? v : 0); toast('Saved'); },
  'mp-living': (el) => livingSheet(+el.dataset.ym),
  'glance-living': (el) => glanceLivingSheet(+el.dataset.ym),
  'ai-toggle': () => { ui.chat.settings = !(ui.chat.settings ?? !AI.hasKey()); ui.chat.replacing = false; ui.chat.msg = ''; render(); },
  'ai-save': async () => {
    const root = $('#aiset'), key = val(root, 'key').trim(), ch = ui.chat;
    if (!key) return toast('Paste your key first');
    // The key is saved only after a tiny test request passes, so a wrong key is explained here and not in the middle of a chat.
    ch.testing = true; ch.msg = ''; render();
    try { await AI.testKey(key); AI.cfg.setKey(key); ch.settings = false; ch.replacing = false; ch.session = null; }
    catch (e) { ch.msg = e instanceof AI.AiError ? e.friendly() : e instanceof AI.WrongModelError ? 'The reply came from an unexpected model, so I ignored it. The key was not saved.' : AI.OFFLINE; }
    ch.testing = false; render();
  },
  'ai-replace': () => { ui.chat.replacing = true; ui.chat.msg = ''; render(); },
  'ai-cancel-replace': () => { ui.chat.replacing = false; ui.chat.msg = ''; render(); },
  'ai-remove': () => { AI.cfg.setKey(''); ui.chat.replacing = false; ui.chat.session = null; ui.chat.settings = null; render(); },
  'ai-new': () => {
    if (ui.chat.busy) return;
    sheet({ title: 'Start a new chat?', body: `<p>This clears the current chat only. Your spending and what Miqrish learned about you stay saved.</p>`, saveLabel: 'Yes, start new',
      onSave: () => { ui.chat.review?.resolve(null); ui.chat.review = null; ui.chat.bubbles = []; ui.chat.session?.reset(); ui.chat.session = null; AI.cfg.clearChat(); ui.chat.draft = ''; render(); } });
  },
  'ai-quick': (el) => aiSend(tr(el.dataset.q)),
  'ai-mic': () => aiMic(),
  'ai-photo': (el) => aiPhoto(!!(el && el.dataset && el.dataset.cam)),
  'ai-smart': () => { ui.chat.smart = !ui.chat.smart; render(); },
  'rv-del': (el) => { const rv = ui.chat.review; if (rv) { rv.items.splice(+el.dataset.i, 1); rv.warnings.splice(+el.dataset.i, 1); render(); } },
  'rv-need': (el) => { const rv = ui.chat.review; const p = rv?.items[+el.dataset.i]; if (!p) return; p.need = p.need === el.dataset.v ? '' : el.dataset.v; render(); },
  'rv-add': () => { const rv = ui.chat.review; if (rv) { rv.items.push(AI.blankProposal()); rv.warnings.push(null); render(); } },
  'rv-cancel': () => { const rv = ui.chat.review; ui.chat.review = null; rv?.resolve(null); render(); },
  'rv-ok': () => { const rv = ui.chat.review; if (!rv || !rvReady(rv)) return; ui.chat.review = null; rv.resolve(rv.items); render(); },
  'note-add': () => noteSheet(-1),
  'note-edit': (el) => noteSheet(+el.dataset.i),
  'note-del': (el) => { AI.cfg.removeNote(+el.dataset.i); render(); },
  'toggle-weekly': (el) => R.setSetting('weeklyAiOn', el.checked),
  'ai-forget': () => { AI.cfg.clearNotes(); render(); },
  'ai-send': () => aiSend(),
  tab: (el) => go(el.dataset.r),
  open: (el) => { if (el.dataset.r === 'freshStart') ui.fresh = null; go(el.dataset.r, el.dataset.type ? { type: el.dataset.type } : {}); },
  back: () => back(),
  'hide-install': () => { ui.hideInstall = true; try { localStorage.setItem('pocketta-hide-install', '1'); } catch { /* fine */ } render(); },
  'toggle-theme': () => R.setSetting('theme', isDark() ? 'LIGHT' : 'DARK'),
  'apply-update': () => location.reload(),
  'toggle-details': () => { ui.details = !ui.details; render(); },
  'commit-mode': (el) => { const v = el.dataset.v; if (v === 'cal') ui.cCal = !ui.cCal; else ui.cMode = v; render(); },
  'pay-one': (el) => paySingle(el.dataset.key),
  'toggle-insights': () => { ui.insights = !ui.insights; render(); },
  'toggle-more': () => { ui.more = !ui.more; render(); },
  'hide-guide': () => { ui.hideGuide = true; try { localStorage.setItem('pocketta-hide-guide', '1'); } catch { /* fine */ } render(); },
  'qa-add': () => quickSubmit(),
  'qa-undo': () => { const t = R.byId(R.data.txns, ui.quickSaved?.id); ui.quickSaved = null; if (t) R.deleteTxn(t); else render(); },
  'qa-chip': (el) => { if (el.dataset.held) { el.dataset.held = ''; return; } const g = R.suggestions()[+el.dataset.i]; if (g) quickAdd(g.note, g.amount, 0); },
  'fav-add': (el) => {
    if (el.dataset.held) { el.dataset.held = ''; return; }
    const g = R.suggestions()[+el.dataset.i];
    if (!g) return;
    const t = R.saveTxn({ type: 'EXPENSE', amount: g.amount, categoryId: g.categoryId, note: g.note, epochDay: C.todayEpoch() });
    back();
    toastUndo(`Saved ${g.note}`, () => { const x = R.byId(R.data.txns, t.id); if (x) R.deleteTxn(x); });
    checkOverBudget();
  },
  'toast-undo': () => { const f = ui.undoFn; ui.undoFn = null; const t = $('#toast'); t.classList.remove('show', 'act'); if (f) { f(); toast('Undone'); render(); } },
  'gameya-pay': (el) => { const c = R.byId(R.data.circles, +el.dataset.id); if (c) R.payCircle(c); },
  'gameya-payout': (el) => { const c = R.byId(R.data.circles, +el.dataset.id); if (c) R.receivePayout(c); },
  'plan-mode': (el) => { ui.plan.mode = el.dataset.val; $('#afford-box').innerHTML = affordBox(); },
  'plan-cat': (el) => { ui.plan.cat = el.dataset.val; $('#sim-out').innerHTML = simOut(); },
  'plan-pct': (el) => { ui.plan.pct = +el.dataset.val; $('#sim-out').innerHTML = simOut(); },
  'conv-swap': () => { const { from, to } = convCompute(); ui.conv.from = to[0]; ui.conv.to = from[0]; render(); },
  'goal-add': () => goalSheet(),
  'gold-buy': () => goldSheet(1),
  'gold-sell': () => goldSheet(-1),
  'piggy-in': () => piggySheet(1),
  'piggy-out': () => piggySheet(-1),
  'goal-new': () => goalEditSheet(null),
  'goal-edit': (el) => goalEditSheet(+el.dataset.id),
  'goal-addto': (el) => goalAddSheet(+el.dataset.id),
  'month-move': () => { const m = ui.monthEnd; if (!m) return; R.S().monthEndDismissed = m.key; R.savePiggyTxn({ amount: m.goalAmt, goalId: 0 }); toast('Moved to your goal'); },
  'month-piggy': () => { const m = ui.monthEnd; if (m) monthEndDo('PIGGY', m.left, m.key, 0, !!$('#me-always')?.checked); },
  'month-amt': () => { const m = ui.monthEnd; if (m) monthEndDo('FIXED', m.left, m.key, C.parseNumber($('[name="meamt"]')?.value || '') || 0, !!$('#me-always')?.checked); },
  'tl-toggle': () => { ui.tlOpen = !ui.tlOpen; render(); },
  'tl-sort': (el) => { ui.tlSort = el.dataset.v; render(); },
  'month-carry': () => { const m = ui.monthEnd; if (m) monthEndDo('CARRY', m.left, m.key, 0, !!$('#me-always')?.checked); },
  'monthend-mode': (el) => { R.setSetting('monthEndMode', el.dataset.v); render(); },
  'limit-skip': () => { const c = R.home().cycle; R.setSetting('limitDismissed', String(c.start)); },
  'toggle-limit': (el) => R.setSetting('limitAlert', el.checked),
  'toggle-gentle': (el) => R.setSetting('gentleAlerts', el.checked),
  'add-reserve': () => reserveSheet(null),
  'exc-yes': (el) => { const t = R.byId(R.data.txns, +el.dataset.id); if (t) R.markExceptional(t, true); },
  'exc-no': (el) => { const t = R.byId(R.data.txns, +el.dataset.id); if (t) R.markExceptional(t, false); },
  'rep-add': (el) => { const sg = R.repeatSuggestions().find((x) => x.key === el.dataset.key); if (sg) repeatAdd(sg); },
  'rep-ignore': (el) => { const sg = R.repeatSuggestions().find((x) => x.key === el.dataset.key); if (sg) R.dismissRepeat(sg); },
  'traj-how': () => { ui.trajHow = !ui.trajHow; render(); },
  'recon-match': () => { R.reconcileMatched(reconState().wallet); ui.recon = reconBlank(); },
  'recon-add': () => { const f = reconState(), a = C.parseNumber(f.actual); if (a == null) return; const d = X.reconDiff(a, R.walletBalance(f.wallet)); go('add', { type: X.reconSuggestedType(d), amount: Math.abs(Math.round(d * 100) / 100), wallet: f.wallet }); },
  'recon-fix': () => reconFixSheet(),
  'recon-tick': (el) => { const f = reconState(), id = +el.dataset.id; f.ticked = el.checked ? [...f.ticked, id] : f.ticked.filter((x) => x !== id); const n = $('#recon-count'); if (n) n.textContent = `${f.ticked.length} of ${R.reconcileRecords(f.wallet).length} ticked`; },
  'edit-reserve': (el) => { const r = (R.S().reserves || []).find((x) => x.id === +el.dataset.id); if (r) reserveSheet(r); },
  'close-alert': (el) => R.closeAlert(el.dataset.k),
  'move-tier': (el) => moveTierSheet(+el.dataset.id, el.dataset.t, el.dataset.n),
  'csv-range': (el) => {
    const root = $('#settings'), cy = C.cycleFor(C.todayEpoch(), R.S().cycleStart);
    let from = cy.start, to = cy.nextStart - 1;
    if (el.dataset.k === 'last') { const p = C.previousCycle(cy, R.S().cycleStart); from = p.start; to = p.nextStart - 1; }
    if (el.dataset.k === 'all') {
      const days = R.data.txns.map((t) => t.epochDay);
      from = days.length ? Math.min(...days) : cy.start; to = Math.max(C.todayEpoch(), ...(days.length ? days : [0]));
    }
    $('[name="csvFrom"]', root).value = C.isoOf(from); $('[name="csvTo"]', root).value = C.isoOf(to);
  },
  'csv-save': () => {
    const root = $('#settings');
    let a = C.fromIso(val(root, 'csvFrom')), b = C.fromIso(val(root, 'csvTo'));
    if (a == null || b == null) return toast('Could not save the file');
    if (a > b) [a, b] = [b, a];
    try {
      const text = X.toCsv(R.csvRows(a, b), base());
      const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `pocketta-${C.isoOf(C.todayEpoch())}.csv`;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 4000);
      toast('Saved');
    } catch { toast('Could not save the file'); }
  },
  'sr-type': (el) => { const t = ui.search.types, k = el.dataset.k; ui.search.types = t.includes(k) ? t.filter((x) => x !== k) : [...t, k]; render(); },
  'sr-clear': () => { ui.search = searchBlank(ui.search.q); render(); },
  'sr-clear-one': (el) => { const k = el.dataset.k; const b = searchBlank(); if (k === 'cat') ui.search.catIds = []; else if (k === 'amount') { ui.search.min = ''; ui.search.max = ''; } else if (k === 'date') { ui.search.from = null; ui.search.to = null; } else ui.search[k] = b[k]; render(); },
  'sr-cat': () => searchCatSheet(),
  'sr-amount': () => searchAmountSheet(),
  'sr-date': () => searchDateSheet(),
  'sr-need': () => searchNeedSheet(),
  'sr-tag': () => searchTagSheet(),
  'piggy-target': () => piggyTargetSheet(),
  'piggy-auto': () => piggyAutoSheet(),
  'pig-auto-yes': () => { R.piggyAutoAnswer(true); toast('Moved to your piggy bank'); },
  'pig-auto-no': () => R.piggyAutoAnswer(false),
  'month-skip': () => { if (ui.monthEnd) R.setSetting('monthEndDismissed', ui.monthEnd.key); },
  'toggle-monthend': (el) => R.setSetting('monthEndReminder', el.checked),
  'gold-del': (el) => R.setSetting('goldBuys', R.S().goldBuys.filter((_, i) => i !== +el.dataset.i)),
  'share-month': () => shareMonth(ui.shareData).then((r) => { if (r === 'saved') toast('Picture saved'); }).catch(() => toast("Couldn't make the picture")),
  'toggle-auto': (el) => { R.setSetting('autoRates', el.checked); if (el.checked) R.refreshRates(true); },
  'auto-cur': (el) => { const l = R.S().autoCurrencies; R.setSetting('autoCurrencies', l.includes(el.dataset.c) ? l.filter((x) => x !== el.dataset.c) : [...l, el.dataset.c]); },
  'update-rates': () => { toast('Updating...'); R.refreshRates(true).then((ok) => toast(ok ? 'Rates updated' : "Couldn't reach the internet")); },
  'save-goal': () => {
    const root = $('#settings');
    R.S().goalName = val(root, 'goalName').trim(); R.S().goalAmount = num(root, 'goalAmount') || 0; R.S().goalSaved = num(root, 'goalSaved') || 0;
    R.changed(); toast('Saved');
  },
  'pay-up': (el) => { const u = ui.homeUpcoming?.[+el.dataset.i]; if (u) payWithUndo(u.incoming ? 'Marked received' : 'Marked paid', () => R.payUpcoming(u)); },
  chip: (el) => {
    const g = el.closest('[data-group]');
    const group = g.dataset.group;
    const multiOff = ['wallet', 'prov'].includes(group) && el.classList.contains('on') && el.closest('.sheet');
    g.querySelectorAll('.chip').forEach((b) => b.classList.toggle('on', b === el && !multiOff));
    const c = cur();
    if (c.r === 'add' && !el.closest('.sheet')) {
      const st = c.st, v = el.dataset.val;
      if (group === 'type' && v !== st.type) { st.type = v; st.typeHand = true; st.categoryId = null; st.parentId = null; st.byHand = false; render(); return; }
      if (group === 'parent') { st.parentId = +v; st.categoryId = +v; st.byHand = true; addRefresh(); }
      if (group === 'sub') { st.categoryId = st.categoryId === +v ? st.parentId : +v; st.byHand = true; addRefresh(); }
      if (group === 'currency') { st.currency = v; addRefresh(); }
      if (group === 'day') { if (v === 'other') { st.showDate = true; render(); return; } st.date = +v; st.showDate = false; $('[name="date"]').value = C.isoOf(+v); }
      if (group === 'goal') st.goal = +v;
      if (group === 'need' || group === 'how') st[group] = el.classList.contains('on') ? v : '';
    }
    if (group === 'recon-wallet') { ui.recon = { wallet: +el.dataset.val, actual: '', ticked: [] }; render(); }
    if (group === 'cmpick') { ui.cmKey = el.dataset.val; render(); }
    if (group === 'catkind') { ui.catKind = el.dataset.val; render(); }
    if (group === 'theme') { R.setSetting('theme', el.dataset.val); }
    if (group === 'lockgrace') { R.setSetting('lockGrace', +el.dataset.val); }
    if (group === 'lang') { R.S().lang = el.dataset.val; R.changed(); setTimeout(() => location.reload(), 250); }
  },
  'save-txn': () => saveTxn(),
  'save-txn-more': () => saveTxn(true),
  'add-review': () => { const c = cur(); const root = $('#add'); c.st.noteField = val(root, 'note'); c.st.input = val(root, 'quick') || c.st.input; if (!c.st.noteField.trim() && !c.st.input) return toast('Write what you spent first'); c.st.step = 'review'; render(); },
  'add-opt': () => { const c = cur(); c.st.optOpen = !c.st.optOpen; c.st.noteField = val($('#add'), 'note'); render(); },
  'recent-pick': (el) => {
    const c = cur(), r = R.recentItems()[+el.dataset.i];
    if (!r || c.r !== 'add') return;
    c.st.input = String(r.amount); c.st.noteField = r.note;
    const cat = R.byId(R.data.categories, r.categoryId);
    if (cat) { c.st.categoryId = cat.id; c.st.parentId = cat.parentId ?? cat.id; c.st.byHand = true; }
    render();
  },
  'toggle-addfield': (el) => { const f = { ...(R.S().addFields || {}) }; f[el.dataset.k] = el.checked; R.setSetting('addFields', f); },
  'edit-txn': (el) => go('add', { id: +el.dataset.id }),
  'del-txn': () => {
    const t = R.byId(R.data.txns, cur().id);
    if (t) { const copy = { ...t }; R.deleteTxn(t); back(); toastUndo('Deleted', () => R.restoreTxn(copy)); }
  },
  'cm-prev': () => { ui.cmOffset = (ui.cmOffset || 0) + 1; render(); },
  'cm-next': () => { ui.cmOffset = Math.max(0, (ui.cmOffset || 0) - 1); render(); },
  'open-catmonth': (el) => { ui.cmKey = el.dataset.key; ui.cmOffset = Math.max(0, ui.spendOffset || 0); go('catMonth'); },
  'spend-prev': () => { ui.spendOffset++; ui.spendFilter = null; ui.spendOpen = {}; render(); },
  'spend-next': () => { if (ui.spendOffset > -12) { ui.spendOffset--; ui.spendFilter = null; ui.spendOpen = {}; render(); } },
  'spend-open': (el) => { ui.spendOpen = ui.spendOpen || {}; ui.spendOpen[el.dataset.k] = !ui.spendOpen[el.dataset.k]; render(); },
  'spend-filter': (el) => { ui.spendFilter = String(ui.spendFilter) === el.dataset.k ? null : el.dataset.k; render(); },
  'edit-bill': (el) => billEditor(R.byId(R.data.bills, +el.dataset.id)),
  'pay-bill': (el) => { const b = R.byId(R.data.bills, +el.dataset.id); if (!b) return; if (b.variable) payVariableBill(b); else payWithUndo(`${b.name} paid`, () => R.payBill(b)); },
  'skip-bill': (el) => { const b = R.byId(R.data.bills, +el.dataset.id); if (b) { R.skipBill(b); document.querySelector('.scrim [data-s="cancel"]')?.click(); toast('Skipped to the next date'); } },
  'commit-tab': (el) => { ui.commitTab = +el.dataset.i; render(); },
  'commit-filter': (el) => { ui.cFilter = el.dataset.v; ui.cDay = null; render(); },
  'commit-day': (el) => { const d = +el.dataset.d; ui.cDay = ui.cDay === d ? null : d; render(); },
  'commit-prev': () => { ui.cOff = (ui.cOff || 0) - 1; ui.cDay = null; ui.cSel = {}; render(); },
  'commit-next': () => { ui.cOff = (ui.cOff || 0) + 1; ui.cDay = null; ui.cSel = {}; render(); },
  'commit-add-day': (el) => go('add', { date: +el.dataset.d }),
  'commit-add': () => commitAddSheet(),
  'bulk-open': () => bulkSheet(),
  'csel': (el) => {
    const { out } = commitItems(0);
    const it = out.find((i) => selKey(i) === el.dataset.key);
    if (!it) return;
    const same = out.filter((i) => selectable(i, 0) && i.kind === it.kind && i.refId === it.refId);
    ui.cSel = ui.cSel || {};
    const on = !ui.cSel[selKey(it)];
    // a payment of the same item always goes in date order, so earlier ones are ticked together
    same.forEach((i) => { if (on ? i.date <= it.date : i.date >= it.date) { if (on) ui.cSel[selKey(i)] = 1; else delete ui.cSel[selKey(i)]; } });
    render();
  },
  'cg-sel': (el) => {
    const { out } = commitItems(0);
    const its = out.filter((i) => selectable(i, 0) && i.gk === el.dataset.g);
    const all = its.every((i) => ui.cSel && ui.cSel[selKey(i)]);
    ui.cSel = ui.cSel || {};
    its.forEach((i) => { if (all) delete ui.cSel[selKey(i)]; else ui.cSel[selKey(i)] = 1; });
    render();
  },
  'cg-toggle': (el) => {
    ui.cOpen = ui.cOpen || {};
    const g = el.dataset.g, { out, today } = commitItems(ui.cOff || 0);
    const cur = ui.cOpen[g] != null ? ui.cOpen[g] : out.some((i) => i.gk === g && !i.paid && !i.incoming && i.date < today);
    ui.cOpen[g] = !cur; render();
  },
  'sel-pay': () => { const o = ui.cOff || 0, { out } = commitItems(o); confirmPaySheet(out.filter((i) => selectable(i, o) && ui.cSel && ui.cSel[selKey(i)]), o); },
  'pay-next-all': () => { const { out } = commitItems(1); confirmPaySheet(out.filter((i) => selectable(i, 1)), 1); },
  'cg-pay': (el) => { const o = ui.cOff || 0, { out } = commitItems(o); confirmPaySheet(out.filter((i) => i.gk === el.dataset.g && selectable(i, o)), o); },
  'pay-all': () => { const { out } = commitItems(0); confirmPaySheet(out.filter((i) => selectable(i, 0))); },
  'due-pay': () => { const { out, today } = commitItems(0); confirmPaySheet(out.filter((i) => selectable(i, 0) && i.date <= today)); },
  'due-review': () => {
    const { out, today } = commitItems(0);
    ui.cSel = ui.cSel || {}; ui.cOpen = ui.cOpen || {};
    out.filter((i) => selectable(i, 0) && i.date <= today).forEach((i) => { ui.cSel[selKey(i)] = 1; ui.cOpen[i.gk] = true; });
    render();
  },
  'commit-goto': (el) => { ui.cOff = +el.dataset.o; ui.cDay = null; ui.cSel = {}; render(); },
  'bulk-undo': () => { if (ui.bulkUndo) { R.undoPayGroup(ui.bulkUndo.undo); ui.bulkUndo = null; toast('Undone'); render(); } },
  'bulk-dismiss': () => { ui.bulkUndo = null; render(); },
  'open-tag': (el) => go('tagDetail', { name: el.dataset.name }),
  'tag-menu': (el) => tagMenu(el.dataset.name),
  'tag-pick': (el) => {
    const inp = $('[name="tags"]');
    const list = parseTags(inp.value);
    const n = el.dataset.name;
    inp.value = (list.includes(n) ? list.filter((x) => x !== n) : [...list, n]).join(', ');
  },
  'commit-icon': (el) => commitIconSheet({ kind: el.dataset.k, refId: +el.dataset.id, name: el.dataset.name }),
  'commit-pay': (el) => {
    const id = +el.dataset.id;
    if (el.dataset.k === 'BILL' || el.dataset.k === 'SUB') actions['pay-bill']({ dataset: { id } });
    else if (el.dataset.k === 'CIRCLE') actions['pay-circle']({ dataset: { id } });
    else actions['pay-inst']({ dataset: { id } });
  },
  'commit-open': (el) => {
    const id = +el.dataset.id, k = el.dataset.k;
    if (k === 'BILL' || k === 'SUB') actions['edit-bill']({ dataset: { id } });
    else if (k === 'CIRCLE') actions['edit-circle']({ dataset: { id } });
    else if (k === 'LOAN') actions['open-loan']({ dataset: { id } });
    else actions['edit-inst']({ dataset: { id } });
  },
  'edit-balance': () => sheet({
    title: 'How much money do I have now?',
    body: numField('bal', 'My money', R.wealth().cash, { suffix: base(), keepZero: true }) + `<div class="small">Type the exact total of your cash, bank and mobile wallet. Pocketta records the difference as a balance correction, not income or spending.</div>`,
    onSave: (root) => { const v = num(root, 'bal'); if (v == null || isNaN(v)) return 'Type a number'; R.setBalance(v); },
  }),
  'edit-inst': (el) => instEditor(R.byId(R.data.installments, +el.dataset.id)),
  'pay-inst': (el) => { const i = R.byId(R.data.installments, +el.dataset.id); if (i) payWithUndo('Marked paid', () => R.payInstallment(i)); },
  'edit-circle': (el) => circleEditor(R.byId(R.data.circles, +el.dataset.id)),
  'pay-circle': (el) => { const c = R.byId(R.data.circles, +el.dataset.id); if (c) { R.payCircle(c); toast('Share paid'); } },
  payout: (el) => { const c = R.byId(R.data.circles, +el.dataset.id); if (c) { R.receivePayout(c); toast('Payout recorded'); } },
  'new-loan': () => newLoan(),
  'loan-tab': (el) => { ui.loanTab = el.dataset.v; render(); },
  'pay-loan-inst': (el) => { const l = R.byId(R.data.loans, +el.dataset.id); if (l) payWithUndo(l.direction === 'LENT' ? 'Marked received' : 'Marked paid', () => R.payNextInstalment(l)); },
  'set-repay': (el) => { const l = R.byId(R.data.loans, +el.dataset.id); if (l) setRepayment(l); },
  'open-loan': (el) => { const l = R.byId(R.data.loans, +el.dataset.id); if (l) loanDialog(l); },
  'save-income': () => {
    const root = $('#income');
    R.S().salaryDay = Math.min(Math.max(parseInt(val(root, 'salaryDay')) || 1, 1), 31);
    R.S().savingsPerMonth = num(root, 'savings') || 0;
    R.S().household = num(root, 'household') || 0;
    const from = C.fromIso(val(root, 'salaryFrom'));
    R.changeSalary(num(root, 'salary') || 0, from != null ? P.ymOf(from) : R.salaryYm());
    toast('Saved');
  },
  'pick-emoji': (el) => { const inp = el.closest('.sheet, .scrim, form, body').querySelector('[name="emoji"]'); if (inp) { inp.value = el.dataset.e; el.parentElement.querySelectorAll('.emoji-pick').forEach((b) => b.classList.toggle('on', b === el)); } },
  'rm-step': (el) => { const o = { ...(R.S().salarySteps || {}) }; delete o[+el.dataset.ym]; R.setSetting('salarySteps', o); },
  'edit-cat': (el) => catEditor(R.byId(R.data.categories, +el.dataset.id)),
  'add-sub': (el) => catEditor(null, +el.dataset.id),
  'pick-country': (el) => {
    const list = el.closest('.clist'), key = el.dataset.k;
    list.dataset.sel = key;
    list.querySelectorAll('.crow').forEach((b) => b.classList.toggle('on', b === el));
    const cur = pickedCurrency(key)[0];
    document.querySelectorAll('#onb .input-wrap em').forEach((e) => { e.textContent = cur; });
  },
  'change-country': () => countrySheet(),
  'save-base': () => { const v = val($('#cur'), 'base').trim().toUpperCase().slice(0, 4); if (v) { R.setCurrency(v, ''); toast('Saved'); } },
  'edit-rate': (el) => { const root = $('#cur'); $('[name="code"]', root).value = el.dataset.c; $('[name="rate"]', root).value = R.S().rates[el.dataset.c]; },
  'del-rate': (el) => { const r = { ...R.S().rates }; delete r[el.dataset.c]; R.setSetting('rates', r); },
  'save-rate': () => {
    const root = $('#cur');
    const code = val(root, 'code').trim().toUpperCase().slice(0, 4), r = num(root, 'rate');
    if (!code || !(r > 0) || code === base()) return toast('Type a code and a rate');
    R.setSetting('rates', { ...R.S().rates, [code]: r });
  },
  'save-start': () => { R.setSetting('cycleStart', Math.min(Math.max(parseInt(val($('#settings'), 'start')) || 1, 1), 31)); toast('Saved'); },
  'toggle-alert': (el) => R.setSetting('budgetAlert', el.checked),
  'pin-set': () => pinSheet(),
  'pin-off': () => confirmSheet('Turn off the PIN?', 'Anyone with your phone can open Pocketta.', 'Turn off', () => { R.S().pinSalt = ''; R.setSetting('pinHash', ''); }),
  'sync-in': () => Sync.signIn(),
  'download-text': (el) => {
    try {
      const txt = 'Pocketta encryption key\n\n' + el.dataset.text + '\n\nKeep this file somewhere safe (not only on this device). A new device asks for this key once, to open your cloud backup. Anyone who has it and your Google account can open your backup. If you lose it, nobody can open your cloud backup.\n';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' }));
      a.download = 'pocketta-encryption-key.txt';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('Saved to your downloads');
    } catch (e) { toast('Could not save the file'); }
  },
  'explain': (el) => {
    const k = el.dataset.k;
    sheet({ title: k === 'Free' ? 'Free this month' : k, body: `<p>${esc(EXPLAIN[k] || '')}</p>`, saveLabel: 'OK', onSave: () => {} });
  },
  'copy-text': (el) => { navigator.clipboard?.writeText(el.dataset.text).then(() => toast('Copied')).catch(() => {}); },
  'privacy': () => {
    const p = PRIVACY[isArabic() ? 'ar' : 'en'];
    sheet({ title: p.title, body: `<div class="policy"${isArabic() ? ' dir="rtl"' : ''}><p class="small">${p.updated}</p>${p.html}</div>` });
  },
  'sync-now': () => Sync.syncNow(),
  'enc-newkey': () => sheet({
    title: 'New encryption key',
    body: `<p>The app makes a new encryption key for you. The old key stops working for new devices. Type your current key to continue.</p>` + field('cur', 'Current encryption key', '', { ph: 'XXXXX-XXXXX-XXXXX-XXXXX' }),
    saveLabel: 'Make a new key',
    onSave: (root) => {
      const cur = val(root, 'cur').trim();
      if (!cur) return 'Type your current key';
      Sync.newRecoveryKey(cur).then((rec) => {
        if (!rec) return toast('That key does not work');
        sheet({
          title: 'Your new encryption key',
          body: `<div class="recovery">${esc(rec)}</div>
            <button type="button" class="btn text" data-act="copy-text" data-text="${esc(rec)}">Copy</button>
            <button type="button" class="btn text" data-act="download-text" data-text="${esc(rec)}">Download as a file</button>
            <p class="small">Save it now. It is shown only once. The old key no longer works for new devices.</p>`,
          saveLabel: 'Done',
          onSave: () => {},
        });
      });
    },
  }),
  'sync-out': () => confirmSheet('Sign out?', 'Your data stays on this device. Sync stops until you sign in again.', 'Sign out', () => Sync.signOut()),
  'sync-delete': () => confirmSheet('Delete your data from the cloud?', 'This removes the copy in the cloud and its safety copy. Your data on this device is not touched.', 'Delete from cloud', () => { Sync.deleteCloud().then(() => toast('Deleted from the cloud')).catch(() => toast('Could not delete. Check your internet.')); }),
  backup: () => backup(),
  restore: () => $('#restore-file').click(),
  'fresh-tick': (el) => { ui.fresh.o[el.dataset.k] = el.checked; render(); },
  'fresh-go': () => {
    const o = ui.fresh.o, rows = FRESH_ROWS.map(([k, t]) => [t, o[k]]);
    const wiped = rows.filter((r) => r[1]).map((r) => r[0]).join(', ') || 'nothing', kept = rows.filter((r) => !r[1]).map((r) => r[0]).join(', ') || 'nothing';
    sheet({
      title: 'Start over?', saveLabel: 'Delete now',
      body: `<p><b>Deleted:</b> ${esc(wiped)}</p><p><b>Stays:</b> ${esc(kept)}</p><p class="small">A backup is saved first.</p>`,
      onSave: () => {
        const text = R.freshBackup();
        try {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
          a.download = `pocketta-before-fresh-start-${C.isoOf(C.todayEpoch())}.json`;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        } catch { /* the copy kept in this browser is enough */ }
        if (o.notes) { AI.cfg.clearNotes(); AI.cfg.clearChat(); }
        R.freshStart(o);
        ui.fresh.stage = 1; render();
      },
    });
  },
  'fresh-bal-save': () => {
    const v = C.parseNumber($('#fresh-bal')?.value || '');
    if (v == null) return toast('Type a number');
    R.finishFreshStart(v, !!$('#fresh-sal')?.checked, +(document.querySelector('input[name=fresh-paid]:checked')?.value || 0)); ui.fresh = null; ui.stack = [{ r: 'home' }]; render(); toast('Saved');
  },
  'fresh-undo': () => confirmSheet('Undo?', 'Everything goes back to how it was before you started over.', 'Undo', () => {
    if (R.restoreFreshBackup()) { ui.fresh = null; ui.stack = [{ r: 'home' }]; render(); toast('Everything is back'); } else toast('No backup found');
  }),
  'fresh-fix': () => { ui.fresh.o.txns = true; ui.fresh.stage = 1; render(); },
  'fresh-full': () => fullReset(),
  start: () => {
    const root = $('#onb');
    const [cur, cc] = pickedCurrency($('#clist')?.dataset.sel || 'EG');
    R.setCurrency(cur, cc);
    R.ensureSeeded();
    const s = R.S();
    s.salary = num(root, 'salary') || 0;
    s.salaryDay = Math.min(Math.max(parseInt(val(root, 'salaryDay')) || 1, 1), 31);
    s.cycleStart = s.salaryDay;
    s.onboarded = true;
    R.changed();
    R.ensureSalary();
  },
};

async function backup() {
  const text = R.exportJson();
  const name = `pocketta-backup-${C.isoOf(C.todayEpoch())}.json`;
  const file = new File([text], name, { type: 'application/json' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Pocketta backup' }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

document.addEventListener('change', (e) => {
  if (e.target.id !== 'restore-file') return;
  const f = e.target.files[0];
  if (!f) return;
  f.text().then((text) => text.startsWith('SQLite format 3') ? toast("That is the phone's own backup (.db). On the phone use Settings > Save a copy for the web app, then restore that .json file here.") : confirmSheet('Restore this backup?', 'Everything in the app now will be replaced by the backup.', 'Restore', () => {
    if (R.importJson(text)) { ui.stack = [{ r: 'home' }]; toast('Backup restored'); render(); } else toast("That file isn't a Pocketta backup");
  }));
  e.target.value = '';
});

document.addEventListener('click', (e) => {
  if (ui.suppress && Date.now() - ui.suppress < 500) { ui.suppress = 0; e.stopPropagation(); return; }
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  if (el.tagName === 'INPUT') return; // checkboxes handled on change
  e.stopPropagation();
  actions[el.dataset.act]?.(el, e);
});
document.addEventListener('change', (e) => {
  const a = e.target.dataset?.act;
  if (a === 'toggle-alert' || a === 'toggle-gentle' || a === 'toggle-weekly' || a === 'toggle-auto' || a === 'toggle-monthend' || a === 'toggle-addfield') actions[a](e.target);
  if (a === 'cloud-always') Sync.setCloudAlways(e.target.checked);
  if (e.target.name === 'exceptional' && cur().st) cur().st.exceptional = e.target.checked;
  if (e.target.id === 'conv-from') { ui.conv.from = e.target.value; convRefresh(); }
  if (e.target.id === 'conv-to') { ui.conv.to = e.target.value; convRefresh(); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'qa') { ui.quickText = e.target.value; ui.quickHint = false; }
  if (e.target.id === 'ai-in') { ui.chat.draft = e.target.value; e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 140) + 'px'; }
  if (e.target.id === 'conv-amt') { ui.conv.amount = e.target.value; convRefresh(); }
  if (e.target.name === 'price' && cur().r === 'plan') { ui.plan.price = e.target.value; $('#afford-out').innerHTML = affordOut(); }
  if (e.target.name === 'months' && cur().r === 'plan') { ui.plan.months = e.target.value; $('#afford-out').innerHTML = affordOut(); }
});
/** Editing a card: the change goes into the card; the type decides which boxes exist, so it redraws. */
function rvEdit(e) {
  const f = e.target.dataset?.rv, rv = ui.chat.review;
  if (!f || !rv) return;
  const p = rv.items[+e.target.dataset.i];
  if (!p) return;
  const v = e.target.value;
  if (f === 'amount') p.amount = C.parseNumber(v) || 0;
  else if (f === 'type') { p.type = v; if (v !== 'loan_received' && v !== 'loan_given') p.dueDate = null; if (e.type === 'change') { render(); return; } }
  else if (f === 'person') p.person = v.trim() || null;
  else if (f === 'dueDate') p.dueDate = v || null;
  else if (f === 'exceptional') p.exceptional = e.target.checked;
  else p[f] = v;
  rvRefresh();
}
document.addEventListener('input', rvEdit);
document.addEventListener('change', rvEdit);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'qa') { e.preventDefault(); quickSubmit(); }
  if (e.key === 'Enter' && e.target.id === 'ai-in' && !e.shiftKey && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); aiSend(); }
});

document.addEventListener('input', async (e) => {
  if (e.target.id !== 'pin') return;
  const v = e.target.value;
  const s = R.S();
  if (v.length < 4) return;
  if ((await hashPin(v, s.pinSalt)) === s.pinHash) { ui.locked = false; render(); }
  else if (v.length >= 8) { e.target.value = ''; $('#pin-msg').textContent = 'Wrong PIN'; }
});

document.addEventListener('input', (e) => {
  if (e.target.name === 'meamt' && ui.monthEnd) {
    ui.meAmt = e.target.value;
    const left = ui.monthEnd.left, mv = C.monthEndAmount('FIXED', C.parseNumber(e.target.value) || 0, left);
    const prev = $('#me-prev'); if (prev) prev.textContent = mv > 0 ? tr(`${money(mv)} moves to the piggy bank, ${money(left - mv)} carries on`) : '';
    const go = $('#me-go'); if (go) go.disabled = !(mv > 0);
    return;
  }
  if (e.target.name === 'monthEndValue') { R.setSetting('monthEndValue', Math.max(C.parseNumber(e.target.value) || 0, 0)); return; }
  if (!e.target.classList || !e.target.classList.contains('csearch')) return;
  const q = e.target.value.trim().toLowerCase();
  document.querySelectorAll('.clist .crow').forEach((b) => { b.hidden = !!q && !b.dataset.q.includes(q); });
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { ui.hiddenAt = Date.now(); return; }
  if (R.S().pinHash && ui.hiddenAt && X.shouldRelock(ui.hiddenAt, Date.now(), R.S().lockGrace ?? 60)) { ui.locked = true; document.querySelectorAll('.scrim').forEach((x) => x.remove()); }
  R.ensureSalary();
  if (!ui.locked) runAutoPost();
  render();
  R.refreshRates();
});
window.addEventListener('popstate', () => { if (ui.stack.length > 1) back(); });

// Re-render on data changes, except while typing on the Add page.
R.onChange(() => { if (cur().r !== 'add') render(); });

(async function main() {
  await R.load();
  const returned = Sync.handleRedirect();
  if (R.S().lang === 'AR') startArabic();
  applyTheme();
  ui.locked = !!R.S().pinHash;
  // Long-press shortcuts on the home-screen icon: ?go=add or ?go=income
  const goto = new URLSearchParams(location.search).get('go');
  if (goto && R.S().onboarded && !ui.locked) { ui.stack = [{ r: 'home' }, goto === 'income' ? { r: 'add', type: 'INCOME' } : { r: 'add' }]; history.replaceState(null, '', location.pathname); }
  render();
  Sync.onStatus(() => { if (cur().r === 'settings' && !ui.locked && !document.querySelector('.scrim')) render(); });
  Sync.start({ choose: syncChoose, setup: syncSetup, unlock: syncUnlock, done: () => { if (!ui.locked && cur().r !== 'add' && !document.querySelector('.scrim')) render(); } });
  if (returned) { ui.stack = [{ r: 'home' }, { r: 'settings' }]; render(); }
  R.refreshRates();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    // A new version installs in the background; when it takes over, say so and offer the update.
    const had = !!navigator.serviceWorker.controller;
    // A new version took over: reload quietly when nothing is being typed (no sheet open, not on the Add page), so an installed copy that stays open is never old. Otherwise offer the Update button.
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!had || reloaded) return;
      const busy = document.querySelector('.scrim') || cur().r === 'add' || ui.locked || ui.chat.busy;
      if (!busy) { reloaded = true; location.reload(); return; }
      ui.updateReady = true; if (!ui.locked) render(); toast('A new version is ready. Tap Update on Today.', 6000);
    });
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
      const check = () => reg.update().catch(() => {});
      check();
      document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
      setInterval(check, 30 * 60 * 1000);
    }).catch(() => {});
  }
})();
