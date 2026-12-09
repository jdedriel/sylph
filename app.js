/* Sylph — offline-first personal financial workspace. Zero dependencies.
   All data lives on this device (IndexedDB, with localStorage fallback). */
'use strict';

/* =====================================================================
   Helpers
   ===================================================================== */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (v) => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : 0; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const midnight = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const today = () => ymd(new Date());
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const diffDays = (a, b) => Math.round((midnight(b) - midnight(a)) / 86400000);
const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + f(x), 0);

const nfCache = {};
function money(n, dec) {
  const cur = S.profile.currency || 'USD';
  if (dec === undefined) dec = Math.abs(n) >= 10000 ? 0 : 2;
  const k = cur + dec;
  if (!nfCache[k]) {
    try { nfCache[k] = new Intl.NumberFormat(undefined, { style: 'currency', currency: cur, minimumFractionDigits: dec, maximumFractionDigits: dec }); }
    catch (e) { nfCache[k] = { format: (v) => cur + ' ' + v.toFixed(dec) }; }
  }
  const v = Math.abs(n) < 0.005 ? 0 : n;
  return nfCache[k].format(v).replace('-', '−');
}
const curSymbol = () => {
  try { return (new Intl.NumberFormat(undefined, { style: 'currency', currency: S.profile.currency || 'USD' }).formatToParts(0).find((p) => p.type === 'currency') || {}).value || '$'; }
  catch (e) { return '$'; }
};
const dlabel = (s) => {
  if (s === today()) return 'Today';
  if (s === ymd(addDays(new Date(), -1))) return 'Yesterday';
  return parse(s).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
};
const dshort = (d) => d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const mshort = (d) => d.toLocaleDateString(undefined, { month: 'short' });

/* =====================================================================
   Constants
   ===================================================================== */
const WALLET_TYPES = ['Cash', 'Bank', 'Mobile money', 'Card', 'Savings', 'Other'];
const WALLET_COLORS = ['#4C8DFF', '#2DD4A0', '#C6D0DE', '#F2656B', '#7FB0FF', '#5FE0B8'];
const INCOME_TYPES = {
  salary: { label: 'Salaried', sub: 'Regular pay on a set date', cycle: 'monthly' },
  allowance: { label: 'Student / allowance', sub: 'Allowance or support from others', cycle: 'monthly' },
  freelance: { label: 'Freelancer', sub: 'Project-based, varies month to month', cycle: 'none' },
  irregular: { label: 'Irregular income', sub: 'Money arrives when it arrives', cycle: 'none' },
  limited: { label: 'Limited funds', sub: 'Making a fixed amount last', cycle: 'none' }
};
const CURRENCIES = ['USD', 'EUR', 'GBP', 'NGN', 'GHS', 'KES', 'ZAR', 'INR', 'PKR', 'BDT', 'PHP', 'IDR', 'BRL', 'MXN', 'CAD', 'AUD', 'JPY', 'CNY', 'AED', 'SAR', 'EGP', 'TRY'];
const EXP_CATS = ['Food', 'Transport', 'Housing', 'Bills', 'Health', 'Shopping', 'Education', 'Fun', 'Subscriptions', 'Other'];
const INC_CATS = ['Salary', 'Allowance', 'Freelance', 'Business', 'Gift', 'Refund', 'Other'];
const CAT_COL = { Food: '#4C8DFF', Transport: '#7FB0FF', Housing: '#2BCB9A', Bills: '#F2656B', Health: '#FF8F8F', Shopping: '#A9B4C6', Education: '#6C7BFF', Fun: '#5FE0B8', Subscriptions: '#C7D0DD', Other: '#7B879B', Salary: '#2DD4A0', Allowance: '#5FE0B8', Freelance: '#4C8DFF', Business: '#7FB0FF', Gift: '#C6D0DE', Refund: '#A9B4C6', Transfer: '#C6D0DE' };
const PAL = ['#4C8DFF', '#2DD4A0', '#C6D0DE', '#F2656B', '#7FB0FF', '#5FE0B8', '#6C7BFF', '#A9B4C6'];
const catColor = (c) => {
  if (CAT_COL[c]) return CAT_COL[c];
  let h = 0; for (const ch of String(c || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PAL[h % PAL.length];
};
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const ICON = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/></svg>',
  plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
  debt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 8h13l-3-3M17 16H4l3 3"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};
const LOGO = '<svg class="logo" viewBox="0 0 512 512"><defs><linearGradient id="lg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2F6BFF"/><stop offset=".55" stop-color="#1F8FD6"/><stop offset="1" stop-color="#19C39A"/></linearGradient><linearGradient id="lg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#BAC5D6"/></linearGradient></defs><rect width="512" height="512" rx="116" fill="url(#lg1)"/><path d="M352 168C306 118 192 124 190 196c-2 68 140 56 140 128 0 70-114 78-168 28" fill="none" stroke="url(#lg2)" stroke-width="46" stroke-linecap="round" stroke-linejoin="round"/><circle cx="386" cy="132" r="19" fill="#F2545B"/></svg>';

/* =====================================================================
   State & persistence
   ===================================================================== */
const defaultState = () => ({
  v: 1,
  profile: { name: '', type: 'salary', cycle: 'monthly', payDay: 1, expected: 0, currency: 'USD', buffer: 0, horizon: 30, theme: 'auto', onboarded: false },
  wallets: [], txns: [], budgets: [], goals: [], debts: [], loans: []
});
let S = defaultState();
const UI = { tab: 'home', planSeg: 'budgets', debtSeg: 'owe', actFilter: 'all', actQ: '', actLimit: 60, insRange: 'month', fcDays: 30, lastWallet: null, showSettled: false };

const Store = {
  db: null,
  async init() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('sylph', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
        r.onblocked = () => rej(new Error('blocked'));
      });
    } catch (e) { this.db = null; }
  },
  async load() {
    if (this.db) {
      try {
        const v = await new Promise((res, rej) => {
          const q = this.db.transaction('kv').objectStore('kv').get('state');
          q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
        });
        if (v) return v;
      } catch (e) { /* fall through */ }
    }
    try { const s = localStorage.getItem('sylph-state'); return s ? JSON.parse(s) : null; } catch (e) { return null; }
  },
  async save(state) {
    if (this.db) {
      try {
        await new Promise((res, rej) => {
          const tx = this.db.transaction('kv', 'readwrite');
          tx.objectStore('kv').put(JSON.parse(JSON.stringify(state)), 'state');
          tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
        });
        return;
      } catch (e) { /* fall back */ }
    }
    try { localStorage.setItem('sylph-state', JSON.stringify(state)); } catch (e) { /* storage full / blocked */ }
  }
};
let saveTimer;
function persist() { clearTimeout(saveTimer); saveTimer = setTimeout(() => Store.save(S), 150); }
function mergeState(loaded) {
  const d = defaultState();
  const s = Object.assign(d, loaded || {});
  s.profile = Object.assign(defaultState().profile, (loaded && loaded.profile) || {});
  ['wallets', 'txns', 'budgets', 'goals', 'debts', 'loans'].forEach((k) => { if (!Array.isArray(s[k])) s[k] = []; });
  return s;
}
function commit() { persist(); render(); }

/* =====================================================================
   Finance engine
   ===================================================================== */
function balances() {
  const b = {};
  S.wallets.forEach((w) => { b[w.id] = Number(w.opening) || 0; });
  S.txns.forEach((t) => {
    if (t.type === 'income') { if (t.wallet in b) b[t.wallet] += t.amount; }
    else if (t.type === 'expense') { if (t.wallet in b) b[t.wallet] -= t.amount; }
    else if (t.type === 'transfer') { if (t.wallet in b) b[t.wallet] -= t.amount; if (t.to in b) b[t.to] += t.amount; }
  });
  Object.keys(b).forEach((k) => { b[k] = r2(b[k]); });
  return b;
}
function nextMonthly(day, from) {
  const f = midnight(from);
  const mk = (y, m) => new Date(y, m, Math.min(day, daysIn(y, m)));
  let d = mk(f.getFullYear(), f.getMonth());
  if (d < f) d = mk(f.getFullYear(), f.getMonth() + 1);
  return d;
}
function nextPay() {
  const p = S.profile; const now = midnight();
  if (p.cycle === 'weekly') { const diff = (p.payDay - now.getDay() + 7) % 7; return addDays(now, diff === 0 ? 7 : diff); }
  if (p.cycle === 'monthly') { const d = nextMonthly(p.payDay || 1, now); return d.getTime() === now.getTime() ? nextMonthly(p.payDay || 1, addDays(now, 1)) : d; }
  return null;
}
function isPayday(d) {
  const p = S.profile;
  if (p.cycle === 'weekly') return d.getDay() === p.payDay;
  if (p.cycle === 'monthly') return d.getDate() === Math.min(p.payDay || 1, daysIn(d.getFullYear(), d.getMonth()));
  return false;
}
function paidThisCycle(d, nextDue) {
  const prev = ymd(new Date(nextDue.getFullYear(), nextDue.getMonth() - 1, Math.min(d.due, daysIn(nextDue.getFullYear(), nextDue.getMonth() - 1))));
  return sum(S.txns.filter((t) => t.ref && t.ref.mode === 'pay' && t.ref.kind === 'debt' && t.ref.id === d.id && t.date > prev), (t) => t.amount);
}
function compute() {
  const p = S.profile; const B = balances();
  let owned = 0, spendable = 0, locked = 0;
  S.wallets.forEach((w) => { const v = B[w.id] || 0; owned += v; if (w.spend === false) locked += v; else spendable += v; });
  const reserved = r2(sum(S.goals, (g) => g.saved || 0));
  const reservedEff = r2(Math.max(0, reserved - Math.max(0, locked)));
  const debtTotal = r2(sum(S.debts, (d) => Math.max(0, d.balance)));
  const loanTotal = r2(sum(S.loans, (l) => Math.max(0, l.balance)));
  const t0 = midnight(); const np = nextPay();
  const horizon = np ? Math.max(1, diffDays(t0, np)) : Math.max(1, p.horizon || 30);
  const end = addDays(t0, horizon);
  let obligations = 0; const dues = [];
  S.debts.forEach((d) => {
    if (!(d.balance > 0) || !(d.minPay > 0)) return;
    const pay = Math.min(d.minPay, d.balance);
    if (d.due) {
      const nd = nextMonthly(d.due, t0);
      const amt = Math.max(0, pay - paidThisCycle(d, nd));
      if (amt > 0) { dues.push({ d, date: nd, amount: amt }); if (nd < end) obligations += amt; }
    } else obligations += (pay * horizon) / 30;
  });
  obligations = r2(obligations);
  const free = r2(spendable - reservedEff - obligations - (p.buffer || 0));
  const safe = Math.max(0, free);
  const td = today();
  const spentToday = r2(sum(S.txns.filter((t) => t.type === 'expense' && !t.excl && t.date === td), (t) => t.amount));
  const allowance = r2(Math.max(0, free + spentToday) / horizon);
  return { B, owned: r2(owned), spendable: r2(spendable), locked: r2(locked), reserved, reservedEff, debtTotal, loanTotal, np, horizon, obligations, dues, free, safe, allowance, spentToday, leftToday: r2(allowance - spentToday), netWorth: r2(owned + loanTotal - debtTotal) };
}
function monthRange(off = 0) {
  const n = new Date(); const s = new Date(n.getFullYear(), n.getMonth() + off, 1); const e = new Date(n.getFullYear(), n.getMonth() + off + 1, 0);
  return [ymd(s), ymd(e)];
}
const ordinary = (t) => !t.excl && t.type !== 'transfer';
const sumType = (type, from, to) => r2(sum(S.txns.filter((t) => ordinary(t) && t.type === type && t.date >= from && t.date <= to), (t) => t.amount));
function spentByCat(from, to) {
  const m = {};
  S.txns.forEach((t) => { if (t.type === 'expense' && !t.excl && t.date >= from && t.date <= to) { const c = t.cat || 'Other'; m[c] = (m[c] || 0) + t.amount; } });
  return m;
}
function incomeBase() {
  const p = S.profile;
  if (p.expected > 0 && p.cycle !== 'none') return p.cycle === 'weekly' ? r2((p.expected * 52) / 12) : p.expected;
  const vals = [];
  for (let o = -3; o <= -1; o++) { const [a, b] = monthRange(o); const v = sumType('income', a, b); if (v > 0) vals.push(v); }
  if (vals.length) return r2(sum(vals) / vals.length);
  const [a, b] = monthRange(0); const cur = sumType('income', a, b);
  if (cur > 0) return cur;
  return p.expected > 0 ? p.expected : 0;
}
const budgetLimit = (b) => (b.mode === 'percent' ? r2((incomeBase() * b.value) / 100) : b.value);

function forecast(days) {
  const C = compute(); const now = midnight(); const td = today();
  const since = ymd(addDays(now, -60));
  const hist = S.txns.filter((t) => ordinary(t) && t.date >= since && t.date <= td);
  const first = S.txns.length ? S.txns.reduce((m, t) => (t.date < m ? t.date : m), '9999-12-31') : td;
  const span = clamp(diffDays(parse(first), now) + 1, 7, 60);
  let dailyExp = sum(hist.filter((t) => t.type === 'expense'), (t) => t.amount) / span;
  const dailyInc = sum(hist.filter((t) => t.type === 'income'), (t) => t.amount) / span;
  let confidence = span >= 28 ? 'good' : span >= 14 ? 'fair' : 'low';
  if (!hist.some((t) => t.type === 'expense') && S.budgets.length) { dailyExp = sum(S.budgets.filter((b) => b.mode === 'fixed'), (b) => b.value) / 30; confidence = 'low'; }
  const sched = S.profile.cycle !== 'none' && S.profile.expected > 0;
  const rem = {}, credit = {}; S.debts.forEach((d) => { rem[d.id] = d.balance; credit[d.id] = d.due ? paidThisCycle(d, nextMonthly(d.due, now)) : 0; });
  let bal = C.owned; const pts = [{ date: td, bal: r2(bal) }];
  for (let i = 1; i <= days; i++) {
    const d = addDays(now, i); let delta = -dailyExp;
    if (sched) { if (isPayday(d)) delta += S.profile.expected; } else delta += dailyInc;
    S.debts.forEach((db) => {
      if (rem[db.id] > 0 && db.minPay > 0 && db.due && d.getDate() === Math.min(db.due, daysIn(d.getFullYear(), d.getMonth()))) {
        const full = Math.min(db.minPay, rem[db.id]); const pay = Math.max(0, full - credit[db.id]); credit[db.id] = 0; delta -= pay; rem[db.id] -= full;
      }
    });
    bal += delta; pts.push({ date: ymd(d), bal: r2(bal) });
  }
  const low = pts.reduce((m, p) => (p.bal < m.bal ? p : m), pts[0]);
  const runout = pts.find((p) => p.bal < 0) || null;
  return { pts, dailyExp, dailyInc, sched, confidence, low, runout, end: pts[pts.length - 1] };
}

/* =====================================================================
   Charts (inline SVG)
   ===================================================================== */
function donut(items, total, size = 132, stroke = 17) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r; let off = 0;
  const segs = items.map((i) => {
    const len = c * (i.value / total);
    const s = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${i.color}" stroke-width="${stroke}" stroke-dasharray="${Math.max(0, len - 3)} ${c}" stroke-dashoffset="${-off}" stroke-linecap="round" transform="rotate(-90 ${size / 2} ${size / 2})"/>`;
    off += len; return s;
  }).join('');
  return `<svg class="donut" viewBox="0 0 ${size} ${size}"><circle class="track" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}"/>${segs}</svg>`;
}
function monthBars(n = 6) {
  const data = [];
  for (let o = -(n - 1); o <= 0; o++) {
    const [a, b] = monthRange(o); const d = parse(a);
    data.push({ label: mshort(d), inc: sumType('income', a, b), exp: sumType('expense', a, b) });
  }
  const max = Math.max(1, ...data.map((d) => Math.max(d.inc, d.exp)));
  const W = 340, H = 150, base = 128, top = 10, gw = W / n, bw = Math.min(16, gw / 3);
  const bars = data.map((d, i) => {
    const x = i * gw + gw / 2; const hi = ((d.inc / max) * (base - top)), he = ((d.exp / max) * (base - top));
    return `<rect x="${x - bw - 1.5}" y="${base - hi}" width="${bw}" height="${Math.max(hi, 1.5)}" rx="4" fill="var(--green)" opacity=".9"/>
            <rect x="${x + 1.5}" y="${base - he}" width="${bw}" height="${Math.max(he, 1.5)}" rx="4" fill="var(--red)" opacity=".85"/>
            <text x="${x}" y="${base + 16}" text-anchor="middle">${d.label}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}"><line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="var(--line)"/>${bars}</svg>`;
}
let chartSeq = 0;
function lineChart(pts) {
  const W = 340, H = 170, pl = 6, pr = 6, pt = 12, pb = 22;
  const vals = pts.map((p) => p.bal); let mn = Math.min(...vals, 0), mx = Math.max(...vals, 0);
  if (mx === mn) mx = mn + 1; const pad_ = (mx - mn) * 0.08; mn -= pad_; mx += pad_;
  const X = (i) => pl + (i / (pts.length - 1)) * (W - pl - pr);
  const Y = (v) => pt + (1 - (v - mn) / (mx - mn)) * (H - pt - pb);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p.bal).toFixed(1)}`).join('');
  const area = `${line}L${X(pts.length - 1).toFixed(1)} ${Y(0).toFixed(1)}L${X(0).toFixed(1)} ${Y(0).toFixed(1)}Z`;
  const id = 'c' + (++chartSeq); const zy = Y(0);
  const neg = mn < 0;
  const labels = [0, Math.floor((pts.length - 1) / 2), pts.length - 1].map((i) => `<text x="${X(i)}" y="${H - 4}" text-anchor="${i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}">${parse(pts[i].date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</text>`).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">
    <defs>
      <linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--blue)" stop-opacity=".35"/><stop offset="1" stop-color="var(--blue)" stop-opacity="0"/></linearGradient>
      <clipPath id="${id}u"><rect x="0" y="0" width="${W}" height="${zy}"/></clipPath>
      <clipPath id="${id}d"><rect x="0" y="${zy}" width="${W}" height="${H - zy}"/></clipPath>
    </defs>
    <line x1="${pl}" x2="${W - pr}" y1="${zy}" y2="${zy}" stroke="var(--silver)" stroke-opacity=".5" stroke-dasharray="3 4"/>
    <path d="${area}" fill="url(#${id}a)" clip-path="url(#${id}u)"/>
    ${neg ? `<path d="${area}" fill="var(--red)" fill-opacity=".18" clip-path="url(#${id}d)"/>` : ''}
    <path d="${line}" fill="none" stroke="var(--blue)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" clip-path="url(#${id}u)"/>
    ${neg ? `<path d="${line}" fill="none" stroke="var(--red)" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" clip-path="url(#${id}d)"/>` : ''}
    ${labels}
  </svg>`;
}

/* =====================================================================
   Views
   ===================================================================== */
const empty = (title, sub, btn) => `<div class="empty"><b>${esc(title)}</b>${esc(sub)}${btn || ''}</div>`;

function txRow(t) {
  const w = S.wallets.find((x) => x.id === t.wallet); const w2 = S.wallets.find((x) => x.id === t.to);
  const sign = t.type === 'income' ? '+' : t.type === 'expense' ? '−' : '';
  const cls = t.type === 'income' ? 'pos' : t.type === 'expense' ? 'neg' : 'neu';
  const title = t.note || (t.type === 'transfer' ? `${w ? w.name : '?'} → ${w2 ? w2.name : '?'}` : t.cat || 'Uncategorized');
  const meta = [t.type === 'transfer' ? 'Transfer' : t.cat, t.type === 'transfer' ? '' : (w ? w.name : ''), t.items && t.items.length ? `${t.items.length} items` : ''].filter(Boolean).join(' · ');
  return `<button class="row" data-act="edit-tx" data-id="${t.id}"><span class="dot" style="--c:${catColor(t.type === 'transfer' ? 'Transfer' : t.cat)}"></span><span class="grow"><b>${esc(title)}${t.excl ? '<span class="tag">loan/debt</span>' : ''}</b><small>${esc(meta)}</small></span><span class="amt ${cls}">${sign}${money(t.amount)}</span></button>`;
}

function header(C) {
  const names = { home: '', activity: 'Activity', plan: 'Plan', debts: 'Debts & loans', insights: 'Insights' };
  let title = names[UI.tab], subtitle = '';
  if (UI.tab === 'home') {
    const h = new Date().getHours(); const g = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    title = S.profile.name ? `${g}, ${S.profile.name}` : g;
    subtitle = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  } else subtitle = { activity: 'Every movement of money', plan: 'Budgets, goals and what’s ahead', debts: 'What you owe and what you’re owed', insights: 'Where your money really goes' }[UI.tab];
  return `<header class="top"><div class="who">${LOGO}<div style="min-width:0"><h1>${esc(title)}</h1><small>${esc(subtitle)}</small></div></div><button class="icon-btn" data-act="settings" aria-label="Settings">${ICON.gear}</button></header>`;
}
function navHtml() {
  const items = [['home', 'Home', ICON.home], ['activity', 'Activity', ICON.list], ['plan', 'Plan', ICON.plan], ['debts', 'Owe', ICON.debt], ['insights', 'Insights', ICON.chart]];
  return `<nav class="nav">${items.map(([k, l, i]) => `<button class="${UI.tab === k ? 'on' : ''}" data-act="tab" data-tab="${k}" aria-label="${l}">${i}<span>${l}</span></button>`).join('')}</nav><button class="fab" data-act="add-tx" aria-label="Add transaction">${ICON.plus}</button>`;
}

function signals(C) {
  const out = [];
  const [a, b] = monthRange(0); const spent = spentByCat(a, b);
  S.budgets.forEach((bd) => {
    const lim = budgetLimit(bd); if (!(lim > 0)) return; const pct = ((spent[bd.cat] || 0) / lim) * 100;
    if (pct >= 100) out.push({ tone: 'red', p: 1, t: `<b>${esc(bd.cat)}</b> is over budget by ${money((spent[bd.cat] || 0) - lim)}.` });
    else if (pct >= 85) out.push({ tone: 'red', p: 3, t: `<b>${esc(bd.cat)}</b> has used ${Math.round(pct)}% of its budget.` });
  });
  const fc = forecast(60);
  if (fc.runout && S.txns.length >= 5) out.push({ tone: 'red', p: 0, t: `At your current pace, money runs out around <b>${dshort(parse(fc.runout.date))}</b>. Trim spending or plan extra income.` });
  C.dues.filter((x) => diffDays(new Date(), x.date) <= 7).forEach((x) => out.push({ tone: 'blue', p: 2, t: `<b>${esc(x.d.name)}</b> payment of ${money(x.amount)} is due ${diffDays(new Date(), x.date) === 0 ? 'today' : 'in ' + diffDays(new Date(), x.date) + ' days'}.` }));
  S.loans.filter((l) => l.balance > 0 && l.due && l.due < today()).forEach((l) => out.push({ tone: 'blue', p: 2, t: `<b>${esc(l.person)}</b> owes you ${money(l.balance)} — ${diffDays(parse(l.due), new Date())} days overdue.` }));
  S.goals.filter((g) => g.target > 0 && g.saved / g.target >= 0.8 && g.saved < g.target).forEach((g) => out.push({ tone: 'green', p: 4, t: `<b>${esc(g.name)}</b> is ${Math.round((g.saved / g.target) * 100)}% funded — nearly there.` }));
  const wk = ymd(addDays(new Date(), -7));
  if (S.txns.length && !S.txns.some((t) => t.date >= wk)) out.push({ tone: 'blue', p: 5, t: 'Nothing logged this week. A quick entry keeps Sylph accurate.' });
  return out.sort((x, y) => x.p - y.p).slice(0, 3);
}

function viewHome(C) {
  const prof = S.profile; const sched = !!C.np;
  const until = sched ? `until ${dshort(C.np)}` : `next ${C.horizon} days`;
  const used = C.allowance > 0 ? clamp((C.spentToday / C.allowance) * 100, 0, 100) : (C.spentToday > 0 ? 100 : 0);
  const over = C.leftToday < 0;
  const sg = signals(C);
  const recent = [...S.txns].sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id)).slice(0, 5);
  let i = 0;
  const calc = `<div><span>Spendable wallets</span><b>${money(C.spendable)}</b></div>
    ${C.reservedEff > 0 ? `<div><span>Set aside for goals</span><b>− ${money(C.reservedEff)}</b></div>` : ''}
    ${C.obligations > 0 ? `<div><span>Debt payments before ${sched ? 'payday' : 'then'}</span><b>− ${money(C.obligations)}</b></div>` : ''}
    ${prof.buffer > 0 ? `<div><span>Your safety buffer</span><b>− ${money(prof.buffer)}</b></div>` : ''}
    <div class="tot"><span>Safe to spend</span><b>${money(C.safe)}</b></div>
    ${C.locked > 0 ? `<div><span>Locked away (not spendable)</span><b>${money(C.locked)}</b></div>` : ''}`;
  return `
  <section class="card hero rise" style="--i:${i++}">
    <div class="eyebrow">Safe to spend <span class="pill">${esc(until)}</span></div>
    <div class="big ${C.safe <= 0 ? 'zero' : ''}">${money(C.safe)}</div>
    <div class="sub">${C.safe > 0 ? `About <b style="color:var(--text)">${money(C.allowance)}</b> a day for ${C.horizon} day${C.horizon > 1 ? 's' : ''}` : (S.wallets.length ? 'You’re fully committed — nothing is free to spend right now.' : 'Add a wallet to see what you can safely spend.')}</div>
    <div class="meter ${over ? 'over' : ''}"><i style="width:${used}%"></i></div>
    <div class="meter-l"><span>Today</span><span>${over ? `Over by ${money(-C.leftToday)}` : `${money(C.leftToday)} left of ${money(C.allowance)}`}</span></div>
    <details class="why"><summary>How this is calculated</summary><div class="calc">${calc}</div></details>
  </section>
  <div class="stats rise" style="--i:${i++}">
    <div class="card stat"><small><i style="--c:var(--green)"></i>You own</small><div class="v">${money(C.owned)}</div></div>
    <div class="card stat"><small><i style="--c:var(--red)"></i>You owe</small><div class="v ${C.debtTotal > 0 ? 'neg' : ''}">${money(C.debtTotal)}</div></div>
    <div class="card stat"><small><i style="--c:var(--blue)"></i>Owed to you</small><div class="v">${money(C.loanTotal)}</div></div>
    <div class="card stat"><small><i style="--c:var(--silver)"></i>Net worth</small><div class="v ${C.netWorth < 0 ? 'neg' : ''}">${money(C.netWorth)}</div></div>
  </div>
  <div class="strip rise" style="--i:${i++}">
    ${S.wallets.map((w, k) => `<button class="wallet" style="--c:${w.color || WALLET_COLORS[k % 6]}" data-act="edit-wallet" data-id="${w.id}"><small>${esc(w.type)}</small><b>${money(C.B[w.id] || 0)}</b><span style="display:block;margin-top:2px;font-size:13px;font-weight:550">${esc(w.name)}</span>${w.spend === false ? '<em>Locked · not spendable</em>' : '<em>Spendable</em>'}</button>`).join('')}
    <button class="wallet add" data-act="add-wallet"><span><b style="margin:0;font-size:22px">+</b><small>Add wallet</small></span></button>
  </div>
  ${sg.length ? `<div class="signals rise" style="--i:${i++}">${sg.map((s) => `<div class="signal ${s.tone}"><div>${s.t}</div></div>`).join('')}</div>` : ''}
  <section class="card rise" style="--i:${i++}">
    <h3>Recent <button class="link" data-act="tab" data-tab="activity">See all</button></h3>
    ${recent.length ? `<div class="list">${recent.map(txRow).join('')}</div>` : empty('Nothing here yet', 'Log your first income or expense to bring Sylph to life.', '<button class="btn primary" data-act="add-tx">Add transaction</button>')}
  </section>`;
}

function filteredTxns() {
  const q = UI.actQ.trim().toLowerCase();
  return [...S.txns].filter((t) => (UI.actFilter === 'all' || t.type === UI.actFilter) && (!q || [t.note, t.cat, (S.wallets.find((w) => w.id === t.wallet) || {}).name, ...(t.items || []).map((i) => i.n)].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id));
}
function actList() {
  const all = filteredTxns(); const list = all.slice(0, UI.actLimit);
  if (!all.length) return empty('No matches', S.txns.length ? 'Try a different filter or search.' : 'Your transactions will appear here.', '');
  let html = '', cur = '';
  list.forEach((t) => { if (t.date !== cur) { cur = t.date; html += `<div class="day">${dlabel(t.date)}</div>`; } html += txRow(t); });
  if (all.length > list.length) html += `<button class="btn block" style="margin-top:12px" data-act="more-act">Show more</button>`;
  return `<div class="list card" style="padding:6px 16px 14px">${html}</div>`;
}
function viewActivity() {
  return `<input type="search" id="act-q" placeholder="Search notes, items, categories…" value="${esc(UI.actQ)}" class="rise">
  <div class="seg rise" style="--i:1">${[['all', 'All'], ['expense', 'Spent'], ['income', 'Earned'], ['transfer', 'Moved']].map(([k, l]) => `<button class="${UI.actFilter === k ? 'on' : ''}" data-act="act-filter" data-k="${k}">${l}</button>`).join('')}</div>
  <div id="act-list" class="rise" style="--i:2">${actList()}</div>`;
}

function budgetCard(b, spent, i) {
  const lim = budgetLimit(b); const pct = lim > 0 ? (spent / lim) * 100 : 0; const left = r2(lim - spent);
  const n = new Date(); const frac = n.getDate() / daysIn(n.getFullYear(), n.getMonth()); const dl = Math.max(1, daysIn(n.getFullYear(), n.getMonth()) - n.getDate() + 1);
  let tone = 'ok', tag = 'On track';
  if (pct >= 100) { tone = 'over'; tag = 'Over budget'; } else if (pct >= 50 && pct > frac * 100 + 15) { tone = 'warn'; tag = 'Ahead of pace'; }
  return `<button class="card item-card rise" style="--i:${i};text-align:left" data-act="edit-budget" data-id="${b.id}">
    <div class="item-top"><div><b>${esc(b.cat)}</b><div><small>${b.mode === 'percent' ? `${b.value}% of income · ` : ''}<span class="${tone === 'ok' ? 'pos' : 'neg'}">${tag}</span></small></div></div>
    <div class="r"><b>${money(spent)}</b><small>of ${money(lim)}</small></div></div>
    <div class="bar ${tone}"><i style="width:${clamp(pct, 0, 100)}%"></i><u style="left:${frac * 100}%"></u></div>
    <small>${left >= 0 ? `${money(left)} left · about ${money(left / dl)} a day` : `${money(-left)} over`}</small></button>`;
}
function viewPlan(C) {
  let i = 1, body = '';
  if (UI.planSeg === 'budgets') {
    const [a, b] = monthRange(0); const spent = spentByCat(a, b);
    const totLim = sum(S.budgets, budgetLimit), totSp = sum(S.budgets, (x) => spent[x.cat] || 0);
    const unb = Object.entries(spent).filter(([c]) => !S.budgets.some((x) => x.cat === c)).sort((x, y) => y[1] - x[1]).slice(0, 4);
    body = S.budgets.length ? `
      <section class="card rise" style="--i:${i++}"><h3>This month</h3>
        <div class="item-top"><div><b style="font-size:26px;letter-spacing:-.02em">${money(totSp)}</b><div><small>spent of ${money(totLim)} budgeted</small></div></div><div class="r"><b class="${totLim - totSp >= 0 ? 'pos' : 'neg'}">${money(Math.abs(totLim - totSp))}</b><small>${totLim - totSp >= 0 ? 'unspent' : 'over'}</small></div></div>
        <div class="bar ${totSp > totLim ? 'over' : 'ok'}" style="margin-top:12px"><i style="width:${clamp(totLim ? (totSp / totLim) * 100 : 0, 0, 100)}%"></i></div></section>
      ${S.budgets.map((x) => budgetCard(x, spent[x.cat] || 0, i++)).join('')}
      ${unb.length ? `<section class="card rise" style="--i:${i++}"><h3>Spending without a budget</h3><div class="chips">${unb.map(([c, v]) => `<button class="chip" data-act="quick-budget" data-cat="${esc(c)}">${esc(c)} · ${money(v, 0)}</button>`).join('')}</div></section>` : ''}
      ${S.budgets.some((x) => x.mode === 'percent') ? `<p class="hint">Percentage budgets adapt to you: they use a monthly income base of <b>${money(incomeBase())}</b> ${S.profile.cycle !== 'none' && S.profile.expected > 0 ? 'from your expected pay' : 'from your recent average income'}.</p>` : ''}
      <button class="btn block" data-act="add-budget">Add budget</button>`
      : `<section class="card rise" style="--i:${i++}">${empty('No budgets yet', 'Set a limit per category — as a fixed amount, or as a percentage that adapts to the money you actually receive.', '<button class="btn primary" data-act="add-budget">Create a budget</button>')}</section>`;
  } else if (UI.planSeg === 'goals') {
    body = (S.goals.length ? S.goals.map((g) => {
      const pct = g.target > 0 ? clamp((g.saved / g.target) * 100, 0, 100) : 0; const done = g.saved >= g.target;
      let hint = done ? 'Goal reached 🎉'.replace(' 🎉', '') : 'Add a date to see a monthly pace';
      if (!done && g.deadline) {
        const months = Math.max(1, Math.ceil(diffDays(new Date(), parse(g.deadline)) / 30.44));
        hint = diffDays(new Date(), parse(g.deadline)) < 0 ? 'Past its target date' : `Save ${money((g.target - g.saved) / months)} a month to finish by ${parse(g.deadline).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`;
      }
      return `<section class="card item-card rise" style="--i:${i++}">
        <div class="item-top"><div><b>${esc(g.name)}</b><div><small>${done ? '<span class="pos">Complete</span>' : `${Math.round(pct)}% funded`}</small></div></div><div class="r"><b>${money(g.saved)}</b><small>of ${money(g.target)}</small></div></div>
        <div class="bar ${done ? 'ok' : 'blue'}"><i style="width:${pct}%"></i></div><small>${esc(hint)}</small>
        <div class="btn-row"><button class="btn sm" data-act="fund-goal" data-id="${g.id}">Add / withdraw</button><button class="btn sm ghost" data-act="edit-goal" data-id="${g.id}">Edit</button></div></section>`;
    }).join('') + `<button class="btn block" data-act="add-goal">Add goal</button>`
      : `<section class="card rise" style="--i:${i++}">${empty('No goals yet', 'Give your savings a purpose — an emergency fund, a laptop, a trip.', '<button class="btn primary" data-act="add-goal">Create a goal</button>')}</section>`)
      + (S.goals.length ? `<p class="hint">Money you set aside for goals is treated as untouchable, so it never inflates your safe-to-spend number.</p>` : '');
  } else {
    const fc = forecast(UI.fcDays); const endBal = fc.end.bal;
    body = `<div class="seg rise" style="--i:${i++}">${[30, 60, 90].map((d) => `<button class="${UI.fcDays === d ? 'on' : ''}" data-act="fc-days" data-d="${d}">${d} days</button>`).join('')}</div>
      <section class="card rise" style="--i:${i++}"><h3>Projected balance</h3>
        <div class="item-top" style="margin-bottom:8px"><div><b style="font-size:26px;letter-spacing:-.02em" class="${endBal < 0 ? 'neg' : ''}">${money(endBal)}</b><div><small>by ${dshort(parse(fc.end.date))}</small></div></div><div class="r"><b class="${fc.low.bal < 0 ? 'neg' : ''}">${money(fc.low.bal)}</b><small>lowest point</small></div></div>
        ${lineChart(fc.pts)}
      </section>
      <section class="card rise" style="--i:${i++}"><h3>What this assumes</h3>
        <div class="calc"><div><span>Typical daily spending</span><b>${money(fc.dailyExp)}</b></div>
        <div><span>Income</span><b>${fc.sched ? `${money(S.profile.expected)} on each payday` : `${money(fc.dailyInc)} a day (recent average)`}</b></div>
        <div><span>Debt payments</span><b>${S.debts.some((d) => d.minPay > 0 && d.balance > 0) ? 'Minimums on due dates' : 'None scheduled'}</b></div>
        <div><span>Confidence</span><b>${fc.confidence === 'good' ? 'Good' : fc.confidence === 'fair' ? 'Fair' : 'Low — log more activity'}</b></div></div>
        ${fc.runout ? `<p class="hint" style="margin:12px 0 0;color:var(--red)">Money runs out around ${dshort(parse(fc.runout.date))} at this pace.</p>` : `<p class="hint" style="margin:12px 0 0;color:var(--green)">You stay above zero for the whole period.</p>`}
      </section>`;
  }
  return `<div class="seg rise">${[['budgets', 'Budgets'], ['goals', 'Goals'], ['forecast', 'Forecast']].map(([k, l]) => `<button class="${UI.planSeg === k ? 'on' : ''}" data-act="plan-seg" data-k="${k}">${l}</button>`).join('')}</div>${body}`;
}

function payoff(d) {
  const r = (d.rate || 0) / 100 / 12; const P = d.minPay || 0; const B = d.balance;
  if (!(P > 0) || !(B > 0)) return null;
  if (r === 0) { const n = Math.ceil(B / P); return { months: n, interest: 0 }; }
  if (P <= r * B) return { never: true };
  const n = Math.ceil(-Math.log(1 - (r * B) / P) / Math.log(1 + r));
  return { months: n, interest: r2(P * n - B) };
}
function viewDebts(C) {
  let i = 1, body = '';
  if (UI.debtSeg === 'owe') {
    const list = S.debts;
    body = `<section class="card rise" style="--i:${i++}"><h3>Total you owe</h3><div class="big ${C.debtTotal <= 0 ? '' : ''}" style="margin:0;font-size:38px">${money(C.debtTotal)}</div>${C.obligations > 0 ? `<small>${money(C.obligations)} of payments due ${C.np ? 'before payday' : 'soon'}</small>` : '<small>Nothing urgent</small>'}</section>`
      + (list.length ? list.map((d) => {
        const paid = d.principal > 0 ? clamp((1 - d.balance / d.principal) * 100, 0, 100) : 0; const po = payoff(d);
        const nd = d.due && d.balance > 0 ? nextMonthly(d.due, new Date()) : null;
        return `<section class="card item-card rise" style="--i:${i++}">
          <div class="item-top"><div><b>${esc(d.name)}</b><div><small>${d.rate ? d.rate + '% APR' : 'No interest'}${d.minPay ? ` · min ${money(d.minPay)}` : ''}${nd ? ` · due ${dshort(nd)}` : ''}</small></div></div><div class="r"><b class="${d.balance > 0 ? 'neg' : 'pos'}">${money(d.balance)}</b><small>${d.balance > 0 ? 'remaining' : 'paid off'}</small></div></div>
          <div class="bar ok"><i style="width:${paid}%"></i></div>
          <small>${d.balance <= 0 ? 'Fully paid — well done.' : po ? (po.never ? 'The minimum doesn’t cover the interest — pay more to make progress.' : `At the minimum: about ${po.months} month${po.months > 1 ? 's' : ''} to clear, ~${money(po.interest)} in interest.`) : `${Math.round(paid)}% paid off`}</small>
          <div class="btn-row">${d.balance > 0 ? `<button class="btn sm" data-act="pay-debt" data-id="${d.id}">Make a payment</button>` : ''}<button class="btn sm ghost" data-act="edit-debt" data-id="${d.id}">Edit</button></div></section>`;
      }).join('') : `<section class="card rise" style="--i:${i++}">${empty('Debt-free', 'Nothing owed. If that changes, add it here and Sylph will plan around it.', '')}</section>`)
      + `<button class="btn block" data-act="add-debt">Add a debt</button>`;
  } else {
    body = `<section class="card rise" style="--i:${i++}"><h3>Total owed to you</h3><div class="big" style="margin:0;font-size:38px">${money(C.loanTotal)}</div><small>Not counted as spendable until it’s repaid.</small></section>`
      + (S.loans.length ? S.loans.filter((l) => l.balance > 0 || UI.showSettled).map((l) => {
        const back = l.amount > 0 ? clamp((1 - l.balance / l.amount) * 100, 0, 100) : 0; const od = l.balance > 0 && l.due && l.due < today();
        return `<section class="card item-card rise" style="--i:${i++}">
          <div class="item-top"><div><b>${esc(l.person)}${od ? '<span class="tag red">overdue</span>' : l.balance <= 0 ? '<span class="tag green">settled</span>' : ''}</b><div><small>${l.note ? esc(l.note) + ' · ' : ''}${l.due ? 'due ' + dlabel(l.due) : 'no due date'}</small></div></div><div class="r"><b>${money(l.balance)}</b><small>of ${money(l.amount)}</small></div></div>
          <div class="bar blue"><i style="width:${back}%"></i></div>
          <div class="btn-row">${l.balance > 0 ? `<button class="btn sm" data-act="repay-loan" data-id="${l.id}">Record repayment</button>` : ''}<button class="btn sm ghost" data-act="edit-loan" data-id="${l.id}">Edit</button></div></section>`;
      }).join('') + (S.loans.some((l) => l.balance <= 0) ? `<button class="btn ghost block" data-act="toggle-settled">${UI.showSettled ? 'Hide' : 'Show'} settled</button>` : '')
        : `<section class="card rise" style="--i:${i++}">${empty('Nobody owes you', 'Lent money to a friend? Track it here so it never slips.', '')}</section>`)
      + `<button class="btn block" data-act="add-loan">Lend / track money owed</button>`;
  }
  return `<div class="seg rise">${[['owe', 'I owe'], ['owed', 'Owed to me']].map(([k, l]) => `<button class="${UI.debtSeg === k ? 'on' : ''}" data-act="debt-seg" data-k="${k}">${l}</button>`).join('')}</div>${body}`;
}

function rangeDates(k) {
  const now = new Date();
  if (k === 'month') return monthRange(0);
  if (k === 'last') return monthRange(-1);
  if (k === '90') return [ymd(addDays(now, -89)), today()];
  return [`${now.getFullYear()}-01-01`, today()];
}
function viewInsights(C) {
  const [from, to] = rangeDates(UI.insRange); let i = 1;
  const inc = sumType('income', from, to), exp = sumType('expense', from, to), net = r2(inc - exp);
  const rate = inc > 0 ? Math.round((net / inc) * 100) : null;
  const byCat = Object.entries(spentByCat(from, to)).sort((a, b) => b[1] - a[1]);
  const total = sum(byCat, (x) => x[1]);
  const top = byCat.slice(0, 5).map(([c, v]) => ({ label: c, value: v, color: catColor(c) }));
  const rest = sum(byCat.slice(5), (x) => x[1]); if (rest > 0) top.push({ label: 'Everything else', value: rest, color: 'var(--silver)' });
  const itemMap = {};
  S.txns.forEach((t) => { if (t.type === 'expense' && !t.excl && t.date >= from && t.date <= to) (t.items || []).forEach((it) => { const k = String(it.n || '').trim().toLowerCase(); if (!k) return; itemMap[k] = itemMap[k] || { n: it.n.trim(), v: 0, c: 0 }; itemMap[k].v += it.q * it.p; itemMap[k].c += it.q; }); });
  const items = Object.values(itemMap).sort((a, b) => b.v - a.v).slice(0, 6);
  const wtot = Math.max(1, sum(S.wallets, (w) => Math.max(0, C.B[w.id] || 0)));
  const days = Math.max(1, diffDays(parse(from), parse(to < today() ? to : today())) + 1);
  return `<div class="seg rise">${[['month', 'This month'], ['last', 'Last month'], ['90', '90 days'], ['year', 'This year']].map(([k, l]) => `<button class="${UI.insRange === k ? 'on' : ''}" data-act="ins-range" data-k="${k}">${l}</button>`).join('')}</div>
  <div class="kpis rise" style="--i:${i++}">
    <div class="card stat"><small><i style="--c:var(--green)"></i>Earned</small><div class="v pos">${money(inc)}</div></div>
    <div class="card stat"><small><i style="--c:var(--red)"></i>Spent</small><div class="v neg">${money(exp)}</div></div>
    <div class="card stat"><small><i style="--c:var(--blue)"></i>Net</small><div class="v ${net < 0 ? 'neg' : ''}">${money(net)}</div></div>
    <div class="card stat"><small><i style="--c:var(--silver)"></i>Savings rate</small><div class="v">${rate === null ? '—' : rate + '%'}</div></div>
  </div>
  <section class="card rise" style="--i:${i++}"><h3>Where it went</h3>
    ${total > 0 ? `<div class="donut-wrap">${donut(top, total)}<div class="legend">${top.map((t) => `<div><i style="--c:${t.color}"></i><span>${esc(t.label)}</span><b>${Math.round((t.value / total) * 100)}%</b></div>`).join('')}</div></div>
    <div class="catbar" style="margin-top:18px">${byCat.slice(0, 6).map(([c, v]) => `<div><div class="l"><span>${esc(c)}</span><b>${money(v)}</b></div><div class="bar" style="--c:${catColor(c)}"><i style="width:${(v / byCat[0][1]) * 100}%"></i></div></div>`).join('')}</div>
    <p class="hint" style="margin:14px 0 0">About ${money(exp / days)} a day on average.</p>` : empty('No spending in this period', 'Log some expenses to see the breakdown.', '')}
  </section>
  <section class="card rise" style="--i:${i++}"><h3>Earned vs spent <span style="display:flex;gap:10px;text-transform:none;letter-spacing:0;font-weight:500"><span style="color:var(--green)">● in</span><span style="color:var(--red)">● out</span></span></h3>${monthBars(6)}</section>
  ${items.length ? `<section class="card rise" style="--i:${i++}"><h3>Top itemized purchases</h3><div class="list">${items.map((x) => `<div class="row"><span class="dot" style="--c:var(--blue)"></span><span class="grow"><b>${esc(x.n)}</b><small>${x.c} bought</small></span><span class="amt">${money(x.v)}</span></div>`).join('')}</div></section>` : ''}
  <section class="card rise" style="--i:${i++}"><h3>Where your money lives</h3>
    ${S.wallets.length ? `<div class="stack">${S.wallets.map((w, k) => `<i style="--c:${w.color || WALLET_COLORS[k % 6]};width:${(Math.max(0, C.B[w.id] || 0) / wtot) * 100}%"></i>`).join('')}</div>
    <div class="list">${S.wallets.map((w, k) => `<div class="row"><span class="dot" style="--c:${w.color || WALLET_COLORS[k % 6]}"></span><span class="grow"><b>${esc(w.name)}</b><small>${esc(w.type)}${w.spend === false ? ' · locked' : ''}</small></span><span class="amt">${money(C.B[w.id] || 0)}</span></div>`).join('')}</div>` : empty('No wallets', 'Add a wallet to see how your money is spread.', '')}
  </section>`;
}

function render(animate) {
  applyTheme();
  const app = $('#app'); const y = window.scrollY;
  if (!S.profile.onboarded) { app.innerHTML = viewOnboarding(); return; }
  const C = compute();
  const views = { home: viewHome, activity: viewActivity, plan: viewPlan, debts: viewDebts, insights: viewInsights };
  app.innerHTML = `${header(C)}<main class="${animate ? 'anim' : ''}">${views[UI.tab](C)}</main>${navHtml()}`;
  if (!animate) window.scrollTo(0, y);
}
function applyTheme() {
  const t = S.profile.theme; const dark = t === 'dark' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const m = $('#theme-color'); if (m) m.content = dark ? '#070C16' : '#F1F5FA';
}

/* =====================================================================
   Sheets, toast
   ===================================================================== */
function openSheet(title, body, onMount) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="backdrop" data-act="close-sheet"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="grab"></div><header class="sh"><h2>${esc(title)}</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${ICON.x}</button></header><div class="sbody">${body}</div></div>`;
  document.body.classList.add('lock');
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('open')));
  if (onMount) onMount($('.sheet', root));
}
function closeSheet(instant) {
  const root = $('#sheet-root'); root.classList.remove('open'); document.body.classList.remove('lock');
  if (instant) { root.innerHTML = ''; return; }
  setTimeout(() => { if (!root.classList.contains('open')) root.innerHTML = ''; }, 320);
}
let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2300); }

const walletOpts = (sel, skipLocked) => S.wallets.map((w) => `<option value="${w.id}" ${w.id === sel ? 'selected' : ''}>${esc(w.name)}</option>`).join('');
const catList = (kind) => {
  const base = kind === 'income' ? INC_CATS : EXP_CATS;
  const used = [...new Set(S.txns.filter((t) => t.type === kind && t.cat).map((t) => t.cat))];
  return [...new Set([...used, ...base])];
};

/* ---------- transaction ---------- */
function itemRow(it = {}) {
  return `<div class="item"><input name="in" placeholder="Item" value="${esc(it.n || '')}"><input name="iq" inputmode="decimal" placeholder="Qty" value="${it.q || ''}"><input name="ip" inputmode="decimal" placeholder="Price" value="${it.p || ''}"></div>`;
}
function openTxSheet(id, preset) {
  if (!S.wallets.length) { toast('Add a wallet first'); openWalletSheet(); return; }
  const t = id ? S.txns.find((x) => x.id === id) : null;
  if (t && t.ref) { openLinkedTx(t); return; }
  const kind = t ? t.type : 'expense';
  const defW = (t && t.wallet) || (S.wallets.some((w) => w.id === UI.lastWallet) ? UI.lastWallet : S.wallets[0].id);
  const hasItems = t && t.items && t.items.length;
  const body = `<form data-form="txn" data-id="${t ? t.id : ''}" autocomplete="off">
    <div class="seg" style="margin-bottom:6px">${[['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer']].map(([k, l]) => `<label><input type="radio" name="kind" value="${k}" ${kind === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
    <div class="amount-box"><span>${esc(curSymbol())}</span><input name="amount" inputmode="decimal" placeholder="0.00" value="${t ? t.amount : ''}" ${hasItems ? 'readonly' : ''}></div>
    <div class="two"><label class="f"><span data-lbl="wallet">Wallet</span><select name="wallet">${walletOpts(defW)}</select></label>
      <label class="f" data-box="to" hidden><span>To wallet</span><select name="to">${walletOpts((t && t.to) || (S.wallets.find((w) => w.id !== defW) || {}).id)}</select></label>
      <label class="f" data-box="date"><span>Date</span><input type="date" name="date" value="${t ? t.date : today()}"></label></div>
    <label class="f" data-box="cat"><span>Category</span><input name="cat" list="catlist" placeholder="e.g. Food" value="${t && t.type !== 'transfer' ? esc(t.cat) : ''}"><datalist id="catlist"></datalist></label>
    <div class="chips" data-box="chips" style="margin:-4px 0 14px"></div>
    <label class="f"><span>Note</span><input name="note" placeholder="Optional" value="${t ? esc(t.note) : ''}"></label>
    <div data-box="items-wrap"><div class="items" data-box="items" ${hasItems ? '' : 'hidden'}>${hasItems ? t.items.map(itemRow).join('') : ''}</div>
      <div class="btn-row" style="margin-bottom:16px"><button type="button" class="btn sm" data-act="add-item">${hasItems ? '+ Add item' : 'Itemize this purchase'}</button></div></div>
    <button class="btn primary block" type="submit">${t ? 'Save changes' : 'Save'}</button>
    ${t ? `<button type="button" class="btn danger block" style="margin-top:10px" data-act="del-tx" data-id="${t.id}">Delete</button>` : ''}
  </form>`;
  openSheet(t ? 'Edit transaction' : 'New transaction', body, (sh) => {
    const f = $('form', sh); const e = f.elements;
    const sync = () => {
      const k = e.kind.value;
      $('[data-box=to]', f).hidden = k !== 'transfer'; $('[data-box=cat]', f).hidden = k === 'transfer'; $('[data-box=chips]', f).hidden = k === 'transfer';
      $('[data-box=items-wrap]', f).hidden = k !== 'expense';
      $('[data-lbl=wallet]', f).textContent = k === 'transfer' ? 'From wallet' : k === 'income' ? 'Into wallet' : 'Pay from';
      const cats = catList(k === 'income' ? 'income' : 'expense');
      $('#catlist', f).innerHTML = cats.map((c) => `<option value="${esc(c)}">`).join('');
      $('[data-box=chips]', f).innerHTML = cats.slice(0, 8).map((c) => `<button type="button" class="chip ${e.cat.value === c ? 'on' : ''}" data-act="pick-cat" data-v="${esc(c)}">${esc(c)}</button>`).join('');
    };
    f.addEventListener('change', (ev) => { if (ev.target.name === 'kind') sync(); });
    f.addEventListener('input', (ev) => {
      if (ev.target.name === 'cat') $$('.chip', f).forEach((c) => c.classList.toggle('on', c.dataset.v === e.cat.value));
      if (ev.target.closest('.items')) syncItems(f);
    });
    sync(); if (!t) setTimeout(() => e.amount.focus(), 350);
  });
}
function collectItems(f) {
  return $$('.item', f).map((r) => ({ n: r.children[0].value.trim(), q: num(r.children[1].value) || 1, p: num(r.children[2].value) })).filter((x) => x.p > 0 || x.n);
}
function syncItems(f) {
  const items = collectItems(f).filter((x) => x.p > 0);
  if (items.length) { f.elements.amount.value = r2(sum(items, (x) => x.q * x.p)); f.elements.amount.readOnly = true; }
  else f.elements.amount.readOnly = false;
}
function openLinkedTx(t) {
  openSheet('Linked transaction', `<p style="color:var(--muted);margin-bottom:6px">${esc(t.note || t.cat)} · ${money(t.amount)} · ${dlabel(t.date)}</p>
    <p class="hint" style="margin-left:0">This entry came from a ${esc(t.ref.kind)} record. Deleting it ${t.ref.mode === 'pay' ? 'also restores the balance you paid off.' : 'removes the money movement only.'}</p>
    <button class="btn danger block" data-act="del-tx" data-id="${t.id}">Delete</button>`);
}

/* ---------- wallet ---------- */
function openWalletSheet(id) {
  const w = id ? S.wallets.find((x) => x.id === id) : null; const C = compute(); const cur = w ? C.B[w.id] || 0 : 0;
  const body = `<form data-form="wallet" data-id="${w ? w.id : ''}" autocomplete="off">
    <label class="f"><span>Name</span><input name="name" placeholder="e.g. Everyday account" value="${w ? esc(w.name) : ''}" required></label>
    <div class="two"><label class="f"><span>Type</span><select name="type">${WALLET_TYPES.map((x) => `<option ${w && w.type === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label class="f"><span>${w ? 'Opening balance' : 'Current balance'}</span><input name="opening" inputmode="decimal" placeholder="0.00" value="${w ? w.opening : ''}"></label></div>
    <label class="check"><input type="checkbox" name="spend" ${!w || w.spend !== false ? 'checked' : ''}><span><b>Counts as spendable money</b><small>Turn off for savings you don’t want in your safe-to-spend number.</small></span></label>
    ${w ? `<label class="f"><span>Fix the balance — what does this wallet really hold now? (currently ${money(cur)})</span><input name="actual" inputmode="decimal" placeholder="Leave blank to keep"></label>` : ''}
    <button class="btn primary block" type="submit">${w ? 'Save wallet' : 'Add wallet'}</button>
    ${w ? `<button type="button" class="btn danger block" style="margin-top:10px" data-act="del-wallet" data-id="${w.id}">Delete wallet</button>` : ''}
  </form>`;
  openSheet(w ? w.name : 'New wallet', body, (sh) => {
    if (w) return; const f = $('form', sh);
    f.elements.type.addEventListener('change', () => { f.elements.spend.checked = f.elements.type.value !== 'Savings'; });
  });
}

/* ---------- budget ---------- */
function openBudgetSheet(id, cat) {
  const b = id ? S.budgets.find((x) => x.id === id) : null;
  const body = `<form data-form="budget" data-id="${b ? b.id : ''}" autocomplete="off">
    <label class="f"><span>Category</span><input name="cat" list="bcats" placeholder="e.g. Food" value="${esc(b ? b.cat : cat || '')}" required><datalist id="bcats">${catList('expense').map((c) => `<option value="${esc(c)}">`).join('')}</datalist></label>
    <div class="seg" style="margin-bottom:14px"><label><input type="radio" name="mode" value="fixed" ${!b || b.mode === 'fixed' ? 'checked' : ''}><span>Fixed amount</span></label><label><input type="radio" name="mode" value="percent" ${b && b.mode === 'percent' ? 'checked' : ''}><span>% of income</span></label></div>
    <label class="f"><span data-lbl="val">Monthly limit</span><input name="value" inputmode="decimal" placeholder="0" value="${b ? b.value : ''}" required></label>
    <p class="hint" data-box="preview"></p>
    <button class="btn primary block" type="submit">${b ? 'Save budget' : 'Add budget'}</button>
    ${b ? `<button type="button" class="btn danger block" style="margin-top:10px" data-act="del-budget" data-id="${b.id}">Delete</button>` : ''}
  </form>`;
  openSheet(b ? 'Edit budget' : 'New budget', body, (sh) => {
    const f = $('form', sh); const e = f.elements;
    const sync = () => {
      const pct = e.mode.value === 'percent'; $('[data-lbl=val]', f).textContent = pct ? 'Percent of monthly income' : 'Monthly limit';
      $('[data-box=preview]', f).textContent = pct ? `Based on a monthly income base of ${money(incomeBase())}${num(e.value.value) ? ` → ${money((incomeBase() * num(e.value.value)) / 100)} a month` : ''}. It adapts as your income does.` : 'A steady limit that doesn’t change month to month.';
    };
    f.addEventListener('input', sync); f.addEventListener('change', sync); sync();
  });
}

/* ---------- goals ---------- */
function openGoalSheet(id) {
  const g = id ? S.goals.find((x) => x.id === id) : null;
  openSheet(g ? 'Edit goal' : 'New goal', `<form data-form="goal" data-id="${g ? g.id : ''}" autocomplete="off">
    <label class="f"><span>What are you saving for?</span><input name="name" placeholder="e.g. Emergency fund" value="${g ? esc(g.name) : ''}" required></label>
    <div class="two"><label class="f"><span>Target</span><input name="target" inputmode="decimal" placeholder="0" value="${g ? g.target : ''}" required></label>
      <label class="f"><span>By (optional)</span><input type="date" name="deadline" value="${g ? g.deadline || '' : ''}"></label></div>
    ${g ? '' : `<label class="f"><span>Already set aside</span><input name="saved" inputmode="decimal" placeholder="0"></label>`}
    <button class="btn primary block" type="submit">${g ? 'Save goal' : 'Create goal'}</button>
    ${g ? `<button type="button" class="btn danger block" style="margin-top:10px" data-act="del-goal" data-id="${g.id}">Delete goal</button>` : ''}
  </form>`);
}
function openFundSheet(id) {
  const g = S.goals.find((x) => x.id === id); const C = compute();
  openSheet(g.name, `<form data-form="fund" data-id="${g.id}" autocomplete="off">
    <p style="color:var(--muted);margin-bottom:4px">${money(g.saved)} of ${money(g.target)} · ${money(Math.max(0, C.free))} free to set aside</p>
    <div class="seg" style="margin:10px 0"><label><input type="radio" name="dir" value="add" checked><span>Set aside</span></label><label><input type="radio" name="dir" value="out"><span>Withdraw</span></label></div>
    <div class="amount-box"><span>${esc(curSymbol())}</span><input name="amount" inputmode="decimal" placeholder="0.00"></div>
    <button class="btn primary block" type="submit">Confirm</button></form>`, (sh) => setTimeout(() => $('input[name=amount]', sh).focus(), 350));
}

/* ---------- debts & loans ---------- */
function dayOptions(sel) { return `<option value="">No fixed day</option>` + Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${sel === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join(''); }
function openDebtSheet(id) {
  const d = id ? S.debts.find((x) => x.id === id) : null;
  openSheet(d ? 'Edit debt' : 'New debt', `<form data-form="debt" data-id="${d ? d.id : ''}" autocomplete="off">
    <label class="f"><span>Who or what do you owe?</span><input name="name" placeholder="e.g. Student loan" value="${d ? esc(d.name) : ''}" required></label>
    <div class="two"><label class="f"><span>Balance owed</span><input name="balance" inputmode="decimal" placeholder="0" value="${d ? d.balance : ''}" required></label>
      <label class="f"><span>Interest (APR %)</span><input name="rate" inputmode="decimal" placeholder="0" value="${d ? d.rate || '' : ''}"></label></div>
    <div class="two"><label class="f"><span>Minimum payment</span><input name="minPay" inputmode="decimal" placeholder="0" value="${d ? d.minPay || '' : ''}"></label>
      <label class="f"><span>Due day of month</span><select name="due">${dayOptions(d ? d.due : 0)}</select></label></div>
    ${d ? '' : `<label class="f"><span>Did the money land in a wallet?</span><select name="intoWallet"><option value="">No / not tracked</option>${walletOpts('')}</select></label>`}
    <button class="btn primary block" type="submit">${d ? 'Save debt' : 'Add debt'}</button>
    ${d ? `<button type="button" class="btn danger block" style="margin-top:10px" data-act="del-debt" data-id="${d.id}">Delete</button>` : ''}
  </form>`);
}
function openPaySheet(kind, id) {
  const isDebt = kind === 'debt'; const o = (isDebt ? S.debts : S.loans).find((x) => x.id === id);
  if (!S.wallets.length) { toast('Add a wallet first'); return; }
  openSheet(isDebt ? `Pay ${o.name}` : `Repayment from ${o.person}`, `<form data-form="pay" data-kind="${kind}" data-id="${id}" autocomplete="off">
    <p style="color:var(--muted);margin-bottom:4px">${money(o.balance)} ${isDebt ? 'remaining' : 'still owed to you'}</p>
    <div class="amount-box"><span>${esc(curSymbol())}</span><input name="amount" inputmode="decimal" placeholder="0.00" value="${isDebt && o.minPay ? Math.min(o.minPay, o.balance) : ''}"></div>
    <div class="two"><label class="f"><span>${isDebt ? 'Pay from' : 'Received into'}</span><select name="wallet">${walletOpts(UI.lastWallet)}</select></label>
      <label class="f"><span>Date</span><input type="date" name="date" value="${today()}"></label></div>
    <button class="btn primary block" type="submit">${isDebt ? 'Record payment' : 'Record repayment'}</button></form>`, (sh) => setTimeout(() => $('input[name=amount]', sh).focus(), 350));
}
function openLoanSheet(id) {
  const l = id ? S.loans.find((x) => x.id === id) : null;
  openSheet(l ? 'Edit loan' : 'Money owed to me', `<form data-form="loan" data-id="${l ? l.id : ''}" autocomplete="off">
    <label class="f"><span>Who owes you?</span><input name="person" placeholder="e.g. Ada" value="${l ? esc(l.person) : ''}" required></label>
    <div class="two"><label class="f"><span>${l ? 'Still owed' : 'Amount'}</span><input name="amount" inputmode="decimal" placeholder="0" value="${l ? l.balance : ''}" required></label>
      <label class="f"><span>Due (optional)</span><input type="date" name="due" value="${l ? l.due || '' : ''}"></label></div>
    <label class="f"><span>Note</span><input name="note" placeholder="Optional" value="${l ? esc(l.note || '') : ''}"></label>
    ${l ? '' : `<label class="f"><span>Did it leave one of your wallets?</span><select name="fromWallet"><option value="">No / not tracked</option>${walletOpts('')}</select></label>`}
    <button class="btn primary block" type="submit">${l ? 'Save' : 'Add'}</button>
    ${l ? `<button type="button" class="btn danger block" style="margin-top:10px" data-act="del-loan" data-id="${l.id}">Delete</button>` : ''}
  </form>`);
}

/* ---------- settings ---------- */
function payDayOptions(cycle, sel) {
  if (cycle === 'weekly') return WEEKDAYS.map((d, i) => `<option value="${i}" ${sel === i ? 'selected' : ''}>${d}</option>`).join('');
  return Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}" ${sel === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('');
}
function openSettings() {
  const p = S.profile;
  openSheet('Settings', `<form data-form="settings" autocomplete="off">
    <label class="f"><span>Your name</span><input name="name" value="${esc(p.name)}" placeholder="Optional"></label>
    <label class="f"><span>How money reaches you</span><select name="type">${Object.entries(INCOME_TYPES).map(([k, v]) => `<option value="${k}" ${p.type === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
    <div class="two"><label class="f"><span>Income schedule</span><select name="cycle">${[['monthly', 'Monthly'], ['weekly', 'Weekly'], ['none', 'No fixed schedule']].map(([k, l]) => `<option value="${k}" ${p.cycle === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="f" data-box="pd"><span data-lbl="pd">Pay day</span><select name="payDay">${payDayOptions(p.cycle, p.payDay)}</select></label>
      <label class="f" data-box="hz"><span>Planning window (days)</span><input name="horizon" inputmode="numeric" value="${p.horizon || 30}"></label></div>
    <div class="two"><label class="f"><span>Usual income per payday</span><input name="expected" inputmode="decimal" placeholder="Optional" value="${p.expected || ''}"></label>
      <label class="f"><span>Safety buffer</span><input name="buffer" inputmode="decimal" placeholder="0" value="${p.buffer || ''}"></label></div>
    <div class="two"><label class="f"><span>Currency</span><select name="currency">${[...new Set([p.currency, ...CURRENCIES])].map((c) => `<option ${p.currency === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label class="f"><span>Appearance</span><select name="theme">${[['auto', 'Match device'], ['dark', 'Dark'], ['light', 'Light']].map(([k, l]) => `<option value="${k}" ${p.theme === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <button class="btn primary block" type="submit">Save settings</button>
  </form>
  <h3 style="margin:26px 0 10px;font-size:13px;color:var(--muted);letter-spacing:.04em;text-transform:uppercase">Your data</h3>
  <p class="hint" style="margin-left:0">Everything stays on this device. Export a backup now and then — clearing browser data or removing the app erases it.</p>
  <div class="stack-gap">
    <button class="btn block" data-act="export-json">Download backup (JSON)</button>
    <button class="btn block" data-act="export-csv">Export transactions (CSV)</button>
    <button class="btn block" data-act="import-json">Restore from backup</button>
    <input type="file" id="import-file" accept="application/json,.json" hidden>
    <button class="btn block" data-act="install" id="install-btn" hidden>Install Sylph on this device</button>
    <button class="btn block" data-act="demo">Load sample data</button>
    <button class="btn danger block" data-act="reset">Erase everything</button>
  </div>
  <p class="hint" style="margin:18px 0 0;text-align:center">Sylph 1.0 · offline-first · made to be yours</p>`, (sh) => {
    const f = $('form', sh); const e = f.elements;
    const sync = () => {
      const c = e.cycle.value; $('[data-box=pd]', f).hidden = c === 'none'; $('[data-box=hz]', f).hidden = c !== 'none';
      $('[data-lbl=pd]', f).textContent = c === 'weekly' ? 'Pay weekday' : 'Pay day of month';
    };
    e.cycle.addEventListener('change', () => { const c = e.cycle.value; e.payDay.innerHTML = payDayOptions(c, c === 'weekly' ? 5 : 1); sync(); });
    e.type.addEventListener('change', () => { e.cycle.value = INCOME_TYPES[e.type.value].cycle; e.cycle.dispatchEvent(new Event('change')); });
    sync();
    const ib = $('#install-btn', sh); if (ib && window.__installEvt) ib.hidden = false;
    else if (ib && /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone) { ib.hidden = false; ib.textContent = 'How to install on iPhone'; ib.dataset.act = 'ios-help'; }
    $('#import-file', sh).addEventListener('change', importFile);
  });
}

/* =====================================================================
   Form handlers
   ===================================================================== */
const FORMS = {
  txn(f) {
    const e = f.elements; const kind = e.kind.value; const items = kind === 'expense' ? collectItems(f).filter((x) => x.p > 0) : [];
    let amount = items.length ? r2(sum(items, (x) => x.q * x.p)) : r2(num(e.amount.value));
    if (!(amount > 0)) return toast('Enter an amount');
    const wallet = e.wallet.value; let to = '';
    if (kind === 'transfer') { to = e.to.value; if (to === wallet) return toast('Pick two different wallets'); }
    const rec = { type: kind, amount, wallet, to, cat: kind === 'transfer' ? 'Transfer' : (e.cat.value.trim() || 'Other'), date: e.date.value || today(), note: e.note.value.trim(), items };
    if (f.dataset.id) Object.assign(S.txns.find((x) => x.id === f.dataset.id), rec); else S.txns.push({ id: uid(), ...rec });
    UI.lastWallet = wallet; closeSheet(); commit(); toast(f.dataset.id ? 'Updated' : 'Saved');
  },
  wallet(f) {
    const e = f.elements; const name = e.name.value.trim(); if (!name) return toast('Give it a name');
    const rec = { name, type: e.type.value, opening: r2(num(e.opening.value)), spend: e.spend.checked };
    if (f.dataset.id) {
      const w = S.wallets.find((x) => x.id === f.dataset.id); Object.assign(w, rec);
      if (e.actual && e.actual.value.trim() !== '') {
        const diff = r2(num(e.actual.value) - (balances()[w.id] || 0));
        if (diff !== 0) S.txns.push({ id: uid(), type: diff > 0 ? 'income' : 'expense', amount: Math.abs(diff), wallet: w.id, to: '', cat: 'Adjustment', date: today(), note: 'Balance adjustment', items: [], excl: true });
      }
    } else { rec.id = uid(); rec.color = WALLET_COLORS[S.wallets.length % WALLET_COLORS.length]; S.wallets.push(rec); }
    closeSheet(); commit(); toast('Saved');
  },
  budget(f) {
    const e = f.elements; const cat = e.cat.value.trim(); const value = num(e.value.value); if (!cat || !(value > 0)) return toast('Add a category and amount');
    const rec = { cat, mode: e.mode.value, value };
    if (f.dataset.id) Object.assign(S.budgets.find((x) => x.id === f.dataset.id), rec);
    else { if (S.budgets.some((x) => x.cat.toLowerCase() === cat.toLowerCase())) return toast('That category already has a budget'); S.budgets.push({ id: uid(), ...rec }); }
    closeSheet(); commit(); toast('Saved');
  },
  goal(f) {
    const e = f.elements; const name = e.name.value.trim(); const target = r2(num(e.target.value)); if (!name || !(target > 0)) return toast('Add a name and target');
    const rec = { name, target, deadline: e.deadline.value || '' };
    if (f.dataset.id) Object.assign(S.goals.find((x) => x.id === f.dataset.id), rec);
    else S.goals.push({ id: uid(), saved: r2(num(e.saved && e.saved.value)), ...rec });
    closeSheet(); commit(); toast('Saved');
  },
  fund(f) {
    const g = S.goals.find((x) => x.id === f.dataset.id); const amt = r2(num(f.elements.amount.value)); if (!(amt > 0)) return toast('Enter an amount');
    if (f.elements.dir.value === 'add') {
      const C = compute(); if (amt > Math.max(0, C.free) + 0.001) return toast(`Only ${money(Math.max(0, C.free))} is free right now`);
      g.saved = r2(g.saved + amt);
    } else { if (amt > g.saved) return toast('That’s more than is set aside'); g.saved = r2(g.saved - amt); }
    closeSheet(); commit(); toast('Updated');
  },
  debt(f) {
    const e = f.elements; const name = e.name.value.trim(); const balance = r2(num(e.balance.value)); if (!name || !(balance >= 0)) return toast('Add a name and balance');
    const rec = { name, balance, rate: num(e.rate.value), minPay: r2(num(e.minPay.value)), due: Number(e.due.value) || 0 };
    if (f.dataset.id) { const d = S.debts.find((x) => x.id === f.dataset.id); Object.assign(d, rec); d.principal = Math.max(d.principal || 0, balance); }
    else {
      const d = { id: uid(), principal: balance, ...rec }; S.debts.push(d);
      if (e.intoWallet && e.intoWallet.value) S.txns.push({ id: uid(), type: 'income', amount: balance, wallet: e.intoWallet.value, to: '', cat: 'Borrowed', date: today(), note: `Borrowed: ${name}`, items: [], excl: true, ref: { kind: 'debt', id: d.id, mode: 'open' } });
    }
    closeSheet(); commit(); toast('Saved');
  },
  loan(f) {
    const e = f.elements; const person = e.person.value.trim(); const amount = r2(num(e.amount.value)); if (!person || !(amount > 0)) return toast('Add a name and amount');
    const rec = { person, due: e.due.value || '', note: e.note.value.trim() };
    if (f.dataset.id) { const l = S.loans.find((x) => x.id === f.dataset.id); Object.assign(l, rec); l.balance = amount; l.amount = Math.max(l.amount || 0, amount); }
    else {
      const l = { id: uid(), amount, balance: amount, ...rec }; S.loans.push(l);
      if (e.fromWallet && e.fromWallet.value) S.txns.push({ id: uid(), type: 'expense', amount, wallet: e.fromWallet.value, to: '', cat: 'Lent', date: today(), note: `Lent to ${person}`, items: [], excl: true, ref: { kind: 'loan', id: l.id, mode: 'open' } });
    }
    closeSheet(); commit(); toast('Saved');
  },
  pay(f) {
    const isDebt = f.dataset.kind === 'debt'; const o = (isDebt ? S.debts : S.loans).find((x) => x.id === f.dataset.id);
    const amt = r2(num(f.elements.amount.value)); if (!(amt > 0)) return toast('Enter an amount');
    if (amt > o.balance + 0.001) return toast(`That’s more than the ${money(o.balance)} remaining`);
    const wallet = f.elements.wallet.value;
    if (isDebt && amt > (balances()[wallet] || 0) + 0.001 && !confirm('This wallet doesn’t hold that much. Record it anyway?')) return;
    o.balance = r2(o.balance - amt);
    S.txns.push({ id: uid(), type: isDebt ? 'expense' : 'income', amount: amt, wallet, to: '', cat: isDebt ? 'Debt payment' : 'Loan repayment', date: f.elements.date.value || today(), note: isDebt ? `Payment: ${o.name}` : `Repaid by ${o.person}`, items: [], excl: true, ref: { kind: isDebt ? 'debt' : 'loan', id: o.id, mode: 'pay' } });
    UI.lastWallet = wallet; closeSheet(); commit(); toast(o.balance <= 0 ? (isDebt ? 'Paid off!' : 'Settled') : 'Recorded');
  },
  settings(f) {
    const e = f.elements; const p = S.profile;
    Object.assign(p, { name: e.name.value.trim(), type: e.type.value, cycle: e.cycle.value, payDay: Number(e.payDay.value) || 1, expected: r2(num(e.expected.value)), buffer: r2(num(e.buffer.value)), horizon: clamp(parseInt(e.horizon.value, 10) || 30, 1, 365), currency: e.currency.value, theme: e.theme.value });
    Object.keys(nfCache).forEach((k) => delete nfCache[k]);
    closeSheet(); commit(); toast('Settings saved');
  }
};
document.addEventListener('submit', (e) => { const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault(); if (FORMS[f.dataset.form]) FORMS[f.dataset.form](f); });

/* =====================================================================
   Actions
   ===================================================================== */
const confirmDo = (msg, fn) => { if (confirm(msg)) fn(); };
function deleteTxn(id) {
  const t = S.txns.find((x) => x.id === id); if (!t) return;
  if (t.ref && t.ref.mode === 'pay') {
    const o = (t.ref.kind === 'debt' ? S.debts : S.loans).find((x) => x.id === t.ref.id);
    if (o) o.balance = r2(o.balance + t.amount);
  }
  S.txns = S.txns.filter((x) => x.id !== id);
}
const A = {
  tab(el) { UI.tab = el.dataset.tab; render(true); window.scrollTo(0, 0); },
  settings: () => openSettings(),
  'close-sheet': () => closeSheet(),
  'add-tx': () => openTxSheet(),
  'edit-tx': (el) => openTxSheet(el.dataset.id),
  'del-tx': (el) => confirmDo('Delete this transaction?', () => { deleteTxn(el.dataset.id); closeSheet(); commit(); toast('Deleted'); }),
  'add-item'(el) { const f = el.closest('form'); const box = $('[data-box=items]', f); box.hidden = false; box.insertAdjacentHTML('beforeend', itemRow()); el.textContent = '+ Add item'; $$('.item', box).slice(-1)[0].children[0].focus(); },
  'pick-cat'(el) { const f = el.closest('form'); f.elements.cat.value = el.dataset.v; $$('.chip', f).forEach((c) => c.classList.toggle('on', c === el)); },
  'add-wallet': () => openWalletSheet(),
  'edit-wallet': (el) => openWalletSheet(el.dataset.id),
  'del-wallet'(el) {
    const id = el.dataset.id; if (S.txns.some((t) => t.wallet === id || t.to === id)) return toast('Move or delete its transactions first');
    confirmDo('Delete this wallet?', () => { S.wallets = S.wallets.filter((w) => w.id !== id); closeSheet(); commit(); });
  },
  'plan-seg'(el) { UI.planSeg = el.dataset.k; render(true); },
  'fc-days'(el) { UI.fcDays = Number(el.dataset.d); render(); },
  'add-budget': () => openBudgetSheet(),
  'quick-budget': (el) => openBudgetSheet(null, el.dataset.cat),
  'edit-budget': (el) => openBudgetSheet(el.dataset.id),
  'del-budget': (el) => confirmDo('Delete this budget?', () => { S.budgets = S.budgets.filter((b) => b.id !== el.dataset.id); closeSheet(); commit(); }),
  'add-goal': () => openGoalSheet(),
  'edit-goal': (el) => openGoalSheet(el.dataset.id),
  'fund-goal': (el) => openFundSheet(el.dataset.id),
  'del-goal': (el) => confirmDo('Delete this goal? The money stays in your wallets.', () => { S.goals = S.goals.filter((g) => g.id !== el.dataset.id); closeSheet(); commit(); }),
  'debt-seg'(el) { UI.debtSeg = el.dataset.k; render(true); },
  'add-debt': () => openDebtSheet(),
  'edit-debt': (el) => openDebtSheet(el.dataset.id),
  'pay-debt': (el) => openPaySheet('debt', el.dataset.id),
  'del-debt': (el) => confirmDo('Delete this debt?', () => { S.debts = S.debts.filter((d) => d.id !== el.dataset.id); closeSheet(); commit(); }),
  'add-loan': () => openLoanSheet(),
  'edit-loan': (el) => openLoanSheet(el.dataset.id),
  'repay-loan': (el) => openPaySheet('loan', el.dataset.id),
  'del-loan': (el) => confirmDo('Delete this record?', () => { S.loans = S.loans.filter((l) => l.id !== el.dataset.id); closeSheet(); commit(); }),
  'toggle-settled'() { UI.showSettled = !UI.showSettled; render(); },
  'act-filter'(el) { UI.actFilter = el.dataset.k; UI.actLimit = 60; render(); },
  'more-act'() { UI.actLimit += 60; $('#act-list').innerHTML = actList(); },
  'ins-range'(el) { UI.insRange = el.dataset.k; render(); },
  'export-json'() { download(`sylph-backup-${today()}.json`, JSON.stringify(S, null, 2), 'application/json'); toast('Backup downloaded'); },
  'export-csv'() {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`; const name = (id) => (S.wallets.find((w) => w.id === id) || {}).name || '';
    const rows = [['date', 'type', 'amount', 'wallet', 'to_wallet', 'category', 'note', 'items', 'loan_debt_flow']].concat([...S.txns].sort((a, b) => a.date.localeCompare(b.date)).map((t) => [t.date, t.type, t.amount, name(t.wallet), name(t.to), t.cat, t.note, (t.items || []).map((i) => `${i.n} x${i.q} @${i.p}`).join('; '), t.excl ? 'yes' : '']));
    download(`sylph-transactions-${today()}.csv`, rows.map((r) => r.map(q).join(',')).join('\n'), 'text/csv'); toast('CSV exported');
  },
  'import-json': () => $('#import-file').click(),
  async install() { const ev = window.__installEvt; if (!ev) return; ev.prompt(); await ev.userChoice; window.__installEvt = null; closeSheet(); },
  'ios-help': () => toast('Tap Share, then “Add to Home Screen”'),
  demo: () => confirmDo('Replace your current data with sample data?', () => { S = mergeState(demoData()); UI.tab = 'home'; closeSheet(true); commit(); toast('Sample data loaded'); }),
  reset: () => confirmDo('Erase ALL Sylph data on this device? This cannot be undone.', () => confirmDo('Really erase everything?', () => { S = defaultState(); OB.step = 0; closeSheet(true); persist(); render(true); }))
};
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function importFile(ev) {
  const file = ev.target.files[0]; if (!file) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result); if (!d || !Array.isArray(d.wallets) || !d.profile) throw new Error('bad');
      confirmDo('Replace your current data with this backup?', () => { S = mergeState(d); S.profile.onboarded = true; closeSheet(true); commit(); toast('Backup restored'); });
    } catch (e) { toast('That file isn’t a Sylph backup'); }
  };
  rd.readAsText(file);
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = A[el.dataset.act] || OBA[el.dataset.act]; if (!fn) return;
  if (el.tagName === 'BUTTON' && el.type !== 'submit') e.preventDefault();
  fn(el, e);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'act-q') { UI.actQ = e.target.value; UI.actLimit = 60; $('#act-list').innerHTML = actList(); }
  if (e.target.dataset && e.target.dataset.ob) { const k = e.target.dataset.ob; OB[k] = ['payDay', 'expected', 'wbal'].includes(k) ? num(e.target.value) : e.target.value; }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

/* =====================================================================
   Onboarding
   ===================================================================== */
const OB = { step: 0, name: '', type: 'salary', cycle: 'monthly', payDay: 1, expected: 0, currency: 'USD', wname: 'Everyday', wtype: 'Bank', wbal: 0 };
try { const c = new Intl.NumberFormat().resolvedOptions(); const loc = (navigator.language || 'en-US').split('-')[1]; const map = { US: 'USD', GB: 'GBP', NG: 'NGN', GH: 'GHS', KE: 'KES', ZA: 'ZAR', IN: 'INR', PK: 'PKR', BD: 'BDT', PH: 'PHP', ID: 'IDR', BR: 'BRL', MX: 'MXN', CA: 'CAD', AU: 'AUD', JP: 'JPY', CN: 'CNY', AE: 'AED', SA: 'SAR', EG: 'EGP', TR: 'TRY', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', IE: 'EUR' }; if (map[loc]) OB.currency = map[loc]; } catch (e) { /* ignore */ }

function viewOnboarding() {
  const dots = `<div class="steps">${[0, 1, 2, 3].map((i) => `<i class="${i <= OB.step ? 'on' : ''}"></i>`).join('')}</div>`;
  let inner = '';
  if (OB.step === 0) inner = `<svg class="mark" viewBox="0 0 512 512">${LOGO.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>
    <div><h1>Meet Sylph.</h1><p style="margin-top:10px">A calm, private home for your money. It works offline, lives on your device, and adapts to how you actually earn and spend.</p></div>
    <label class="f" style="margin:0"><span>What should we call you?</span><input data-ob="name" value="${esc(OB.name)}" placeholder="Your name (optional)"></label>
    <div class="stack-gap"><button class="btn primary block" data-act="ob-next">Continue</button><button class="btn ghost block" data-act="ob-demo">Explore with sample data</button></div>`;
  if (OB.step === 1) inner = `<div><h1>How does money reach you?</h1><p style="margin-top:10px">There’s no wrong answer. Sylph plans around your reality, not a fixed salary.</p></div>
    <div>${Object.entries(INCOME_TYPES).map(([k, v]) => `<button class="opt ${OB.type === k ? 'on' : ''}" data-act="ob-type" data-v="${k}"><span class="dot"></span><span><b>${v.label}</b><small>${v.sub}</small></span></button>`).join('')}</div>
    <div class="stack-gap"><button class="btn primary block" data-act="ob-next">Continue</button><button class="btn ghost block" data-act="ob-back">Back</button></div>`;
  if (OB.step === 2) inner = `<div><h1>Your rhythm</h1><p style="margin-top:10px">This sets how far ahead “safe to spend” looks.</p></div>
    <div class="seg">${[['monthly', 'Monthly'], ['weekly', 'Weekly'], ['none', 'No schedule']].map(([k, l]) => `<button class="${OB.cycle === k ? 'on' : ''}" data-act="ob-cycle" data-v="${k}">${l}</button>`).join('')}</div>
    <div>${OB.cycle !== 'none' ? `<label class="f"><span>${OB.cycle === 'weekly' ? 'Which weekday?' : 'Day of the month'}</span><select data-ob="payDay">${payDayOptions(OB.cycle, OB.payDay)}</select></label>
      <label class="f"><span>How much usually arrives? (optional)</span><input data-ob="expected" inputmode="decimal" value="${OB.expected || ''}" placeholder="0.00"></label>` : `<p class="hint" style="margin:0 0 14px">No problem. Sylph will look at the next 30 days and adapt to what you actually receive.</p>`}
      <label class="f"><span>Currency</span><select data-ob="currency">${[...new Set([OB.currency, ...CURRENCIES])].map((c) => `<option ${OB.currency === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>
    <div class="stack-gap"><button class="btn primary block" data-act="ob-next">Continue</button><button class="btn ghost block" data-act="ob-back">Back</button></div>`;
  if (OB.step === 3) inner = `<div><h1>Where does your money sit?</h1><p style="margin-top:10px">Start with one wallet — add more any time.</p></div>
    <div><label class="f"><span>Wallet name</span><input data-ob="wname" value="${esc(OB.wname)}"></label>
      <div class="two"><label class="f"><span>Type</span><select data-ob="wtype">${WALLET_TYPES.map((x) => `<option ${OB.wtype === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label class="f"><span>Balance now</span><input data-ob="wbal" inputmode="decimal" value="${OB.wbal || ''}" placeholder="0.00"></label></div></div>
    <div class="stack-gap"><button class="btn primary block" data-act="ob-finish">Start using Sylph</button><button class="btn ghost block" data-act="ob-back">Back</button></div>`;
  return `<div class="ob">${dots}${inner}</div>`;
}
const OBA = {
  'ob-next'() { if (OB.step === 1) { OB.cycle = INCOME_TYPES[OB.type].cycle; OB.payDay = OB.cycle === 'weekly' ? 5 : 1; } OB.step++; render(true); window.scrollTo(0, 0); },
  'ob-back'() { OB.step = Math.max(0, OB.step - 1); render(true); },
  'ob-type'(el) { OB.type = el.dataset.v; render(); },
  'ob-cycle'(el) { OB.cycle = el.dataset.v; OB.payDay = OB.cycle === 'weekly' ? 5 : 1; render(); },
  'ob-demo': () => { S = mergeState(demoData()); UI.tab = 'home'; persist(); render(true); },
  'ob-finish'() {
    const w = { id: uid(), name: OB.wname.trim() || 'Main wallet', type: OB.wtype, opening: r2(OB.wbal), spend: OB.wtype !== 'Savings', color: WALLET_COLORS[0] };
    Object.assign(S.profile, { name: OB.name.trim(), type: OB.type, cycle: OB.cycle, payDay: OB.payDay || 1, expected: r2(OB.expected), currency: OB.currency, onboarded: true });
    S.wallets = [w]; UI.lastWallet = w.id; UI.tab = 'home'; Object.keys(nfCache).forEach((k) => delete nfCache[k]); persist(); render(true); toast('Welcome to Sylph');
  }
};

/* =====================================================================
   Sample data
   ===================================================================== */
function demoData() {
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const pick = (a) => a[Math.floor(rnd() * a.length)]; const between = (a, b) => r2(a + rnd() * (b - a));
  const w = { bank: uid(), cash: uid(), mob: uid(), sav: uid() };
  const st = defaultState();
  st.profile = { name: 'Alex', type: 'salary', cycle: 'monthly', payDay: 1, expected: 2400, currency: 'USD', buffer: 100, horizon: 30, theme: 'auto', onboarded: true };
  st.wallets = [
    { id: w.bank, name: 'Everyday', type: 'Bank', opening: 0, spend: true, color: '#4C8DFF' },
    { id: w.cash, name: 'Pocket cash', type: 'Cash', opening: 0, spend: true, color: '#2DD4A0' },
    { id: w.mob, name: 'Mobile wallet', type: 'Mobile money', opening: 0, spend: true, color: '#7FB0FF' },
    { id: w.sav, name: 'Rainy-day vault', type: 'Savings', opening: 0, spend: false, color: '#C6D0DE' }
  ];
  const now = midnight();
  for (let i = 89; i >= 0; i--) {
    const d = addDays(now, -i); const ds = ymd(d); const dow = d.getDay();
    if (d.getDate() === 1) st.txns.push({ id: uid(), type: 'income', amount: 2400, wallet: w.bank, to: '', cat: 'Salary', date: ds, note: 'Monthly salary', items: [] });
    if (d.getDate() === 3) st.txns.push({ id: uid(), type: 'expense', amount: 780, wallet: w.bank, to: '', cat: 'Housing', date: ds, note: 'Rent', items: [] });
    if (d.getDate() === 8) st.txns.push({ id: uid(), type: 'expense', amount: 64, wallet: w.bank, to: '', cat: 'Bills', date: ds, note: 'Internet & phone', items: [] });
    if (d.getDate() === 12) st.txns.push({ id: uid(), type: 'expense', amount: 24, wallet: w.bank, to: '', cat: 'Subscriptions', date: ds, note: 'Streaming', items: [] });
    if (d.getDate() === 20 && i > 5) st.txns.push({ id: uid(), type: 'income', amount: between(180, 420), wallet: w.mob, to: '', cat: 'Freelance', date: ds, note: 'Design gig', items: [] });
    if (dow === 6 || dow === 3) {
      const items = [['Rice', 1, between(3, 6)], ['Eggs', 1, between(2, 4)], ['Vegetables', 1, between(5, 11)], ['Chicken', 1, between(6, 12)], ['Milk', 2, between(1, 2)]].filter(() => rnd() > 0.2).map(([n, q, p]) => ({ n, q, p }));
      st.txns.push({ id: uid(), type: 'expense', amount: r2(sum(items, (x) => x.q * x.p)), wallet: pick([w.bank, w.bank, w.mob]), to: '', cat: 'Food', date: ds, note: 'Groceries', items });
    }
    if (rnd() > 0.45) st.txns.push({ id: uid(), type: 'expense', amount: between(2.5, 14), wallet: pick([w.cash, w.cash, w.mob]), to: '', cat: pick(['Food', 'Food', 'Fun']), date: ds, note: pick(['Coffee', 'Lunch', 'Snacks', 'Cinema', '']), items: [] });
    if (rnd() > 0.6) st.txns.push({ id: uid(), type: 'expense', amount: between(2, 18), wallet: pick([w.cash, w.mob]), to: '', cat: 'Transport', date: ds, note: pick(['Bus', 'Ride', 'Fuel', '']), items: [] });
    if (rnd() > 0.93) st.txns.push({ id: uid(), type: 'expense', amount: between(20, 70), wallet: w.bank, to: '', cat: pick(['Shopping', 'Health']), date: ds, note: '', items: [] });
    if (dow === 1 && rnd() > 0.5) st.txns.push({ id: uid(), type: 'transfer', amount: 40, wallet: w.bank, to: w.cash, cat: 'Transfer', date: ds, note: 'Cash top-up', items: [] });
  }
  const bal = {}; st.wallets.forEach((x) => { bal[x.id] = 0; });
  st.txns.forEach((t) => { if (t.type === 'income') bal[t.wallet] += t.amount; else if (t.type === 'expense') bal[t.wallet] -= t.amount; else { bal[t.wallet] -= t.amount; bal[t.to] += t.amount; } });
  const target = { [w.bank]: 2650, [w.cash]: 140, [w.mob]: 210, [w.sav]: 2200 };
  st.wallets.forEach((x) => { x.opening = r2(target[x.id] - bal[x.id]); });
  st.budgets = [{ id: uid(), cat: 'Food', mode: 'fixed', value: 420 }, { id: uid(), cat: 'Transport', mode: 'fixed', value: 90 }, { id: uid(), cat: 'Fun', mode: 'percent', value: 6 }, { id: uid(), cat: 'Shopping', mode: 'fixed', value: 120 }];
  st.goals = [{ id: uid(), name: 'Emergency fund', target: 3000, saved: 1500, deadline: '' }, { id: uid(), name: 'New laptop', target: 1400, saved: 620, deadline: ymd(addDays(now, 150)) }];
  st.debts = [{ id: uid(), name: 'Student loan', principal: 8200, balance: 7480, rate: 5.2, minPay: 140, due: 15 }, { id: uid(), name: 'Credit card', principal: 900, balance: 640, rate: 21, minPay: 45, due: 22 }];
  st.loans = [{ id: uid(), person: 'Sam', amount: 120, balance: 120, due: ymd(addDays(now, 9)), note: 'Concert tickets' }, { id: uid(), person: 'Ada', amount: 60, balance: 40, due: ymd(addDays(now, -6)), note: 'Lunch & cab' }];
  return st;
}

/* =====================================================================
   Boot
   ===================================================================== */
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__installEvt = e; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(saveTimer); Store.save(S); } else render(); });
window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').addEventListener && window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme());

(async function boot() {
  await Store.init();
  S = mergeState(await Store.load());
  if (S.wallets[0]) UI.lastWallet = S.wallets[0].id;
  render(true);
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { /* ignore */ }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  if (S.profile.onboarded && new URLSearchParams(location.search).get('add') === '1') setTimeout(() => openTxSheet(), 400);
})();
