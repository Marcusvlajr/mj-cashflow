/* MJ Cashflow — aplicativo */
'use strict';

/* =========================================================
   Utilidades
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = (n) => String(n).padStart(2, '0');
const round2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;
const sum = (arr, f = (x) => x.amount) => round2(arr.reduce((a, x) => a + (f(x) || 0), 0));

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const ymOf = (iso) => iso.slice(0, 7);
const curYM = () => ymOf(todayISO());
const daysIn = (y, m) => new Date(y, m, 0).getDate(); // m: 1..12

function addMonthsYM(ym, n) {
  let [y, m] = ym.split('-').map(Number);
  const idx = y * 12 + (m - 1) + n;
  return `${Math.floor(idx / 12)}-${pad((idx % 12) + 1)}`;
}
function addMonthsDate(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const ym = addMonthsYM(`${y}-${pad(m)}`, n);
  const [yy, mm] = ym.split('-').map(Number);
  return `${ym}-${pad(Math.min(d, daysIn(yy, mm)))}`;
}
function addDays(iso, n) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function addPeriod(iso, i, freq) {
  if (freq === 'semanal') return addDays(iso, 7 * i);
  if (freq === 'anual') return addMonthsDate(iso, 12 * i);
  return addMonthsDate(iso, i);
}
function dateInYM(ym, day) {
  const [y, m] = ym.split('-').map(Number);
  return `${ym}-${pad(Math.min(day, daysIn(y, m)))}`;
}
function monthsBetween(fromYM, toYM) {
  const [a, b] = fromYM.split('-').map(Number);
  const [c, d] = toYM.split('-').map(Number);
  return (c * 12 + d) - (a * 12 + b);
}

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fmt = (v) => BRL.format(round2(v || 0));
const money = (v) => `<span class="money num">${fmt(v)}</span>`;
const fmtPct = (v, sign = true) =>
  (sign && v > 0 ? '+' : '') + (v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
const moneyInput = (v) => (v || v === 0) && v !== '' ? round2(v).toFixed(2).replace('.', ',') : '';

function parseMoney(s) {
  if (typeof s === 'number') return round2(s);
  s = String(s || '').replace(/[R$\s]/g, '');
  if (!s) return 0;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const v = parseFloat(s);
  return isNaN(v) ? 0 : round2(v);
}
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
function monthLabel(ym) {
  const [y, m] = ym.split('-').map(Number);
  return cap(new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }));
}
function monthShort(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
}
function dayHead(iso) {
  const t = todayISO();
  if (iso === t) return 'Hoje';
  if (iso === addDays(t, -1)) return 'Ontem';
  if (iso === addDays(t, 1)) return 'Amanhã';
  return cap(new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }));
}
function shortMoney(v) {
  const a = Math.abs(v);
  if (a >= 1e6) return (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi';
  if (a >= 1e3) return (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
  return Math.round(v).toLocaleString('pt-BR');
}

/* =========================================================
   Ícones (SVG)
   ========================================================= */
const svg = (p, extra = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${p}</svg>`;
const IC = {
  home: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>'),
  list: svg('<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2.6"'),
  card: svg('<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>'),
  grid: svg('<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>'),
  eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: svg('<path d="M3 3l18 18"/><path d="M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>'),
  back: svg('<path d="M15 18l-6-6 6-6"/>'),
  left: svg('<path d="M15 18l-6-6 6-6"/>'),
  right: svg('<path d="M9 18l6-6-6-6"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'stroke-width="3"'),
  edit: svg('<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>'),
  more: svg('<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'),
};

/* =========================================================
   Constantes
   ========================================================= */
const ACC_TYPES = {
  corrente: { name: 'Conta corrente', icon: '🏦' },
  poupanca: { name: 'Poupança', icon: '🐷' },
  carteira: { name: 'Carteira', icon: '👛' },
  digital: { name: 'Conta digital', icon: '📱' },
  outros: { name: 'Outros', icon: '💼' },
};
const COLORS = ['#0FA37F', '#0B1F3A', '#257de0', '#6a4ce2', '#e24d8b', '#ec4647', '#f47230', '#d28e05', '#00897B', '#374151'];
const INV_TYPES = [
  { id: 'rf', name: 'Renda fixa / CDB', icon: '🏦', s: 1 },
  { id: 'tesouro', name: 'Tesouro Direto', icon: '🏛️', s: 2 },
  { id: 'acoes', name: 'Ações', icon: '📊', s: 3 },
  { id: 'fii', name: 'FIIs', icon: '🏢', s: 4 },
  { id: 'cripto', name: 'Cripto', icon: '🪙', s: 5 },
  { id: 'prev', name: 'Previdência', icon: '🛡️', s: 6 },
  { id: 'outros', name: 'Outros', icon: '💼', s: 7 },
];
const invType = (id) => INV_TYPES.find((t) => t.id === id) || INV_TYPES[INV_TYPES.length - 1];
const EMOJIS = ['🍽️', '🛒', '🚗', '⛽', '🏠', '💡', '💊', '🏥', '📚', '🎉', '🛍️', '📺', '✈️', '🐾', '🧾', '📦', '☕', '🍔', '🎮', '👕', '💇', '🏋️', '🎁', '👶', '📱', '💻', '💼', '📈', '💰', '↩️', '🏦', '🎓', '🚌', '🧹', '🔧', '❤️'];
const DEFAULT_CATS = [
  ['despesa', 'Alimentação', '🍽️', 2], ['despesa', 'Mercado', '🛒', 3], ['despesa', 'Transporte', '🚗', 1],
  ['despesa', 'Moradia', '🏠', 7], ['despesa', 'Contas da casa', '💡', 4], ['despesa', 'Saúde', '💊', 8],
  ['despesa', 'Educação', '📚', 1], ['despesa', 'Lazer', '🎉', 5], ['despesa', 'Compras', '🛍️', 2],
  ['despesa', 'Assinaturas', '📺', 7], ['despesa', 'Viagem', '✈️', 3], ['despesa', 'Pets', '🐾', 4],
  ['despesa', 'Impostos e taxas', '🧾', 8], ['despesa', 'Outros', '📦', 6],
  ['receita', 'Salário', '💼', 6], ['receita', 'Freelance', '💻', 1], ['receita', 'Rendimentos', '📈', 3],
  ['receita', 'Presentes', '🎁', 5], ['receita', 'Reembolso', '↩️', 7], ['receita', 'Outros', '💰', 4],
];
const sVar = (n) => `var(--s${n || 1})`;
const tint = (c, p = 16) => `color-mix(in srgb, ${c} ${p}%, transparent)`;

/* =========================================================
   Estado
   ========================================================= */
const S = { accounts: [], categories: [], transactions: [], cards: [], budgets: [], goals: [], recurrences: [], investments: [], settings: [] };
const UI = { month: curYM(), filter: 'todos', q: '', reportType: 'despesa', catType: 'despesa', cardMonth: {}, lastRoute: '' };

const prefs = () => S.settings.find((x) => x.id === 'prefs') || { id: 'prefs' };
async function setPref(k, v) { await save('settings', { ...prefs(), [k]: v }); }

async function save(store, item) {
  const arr = S[store];
  const i = arr.findIndex((x) => x.id === item.id);
  if (i >= 0) arr[i] = item; else arr.push(item);
  await DB.put(store, item);
}
async function saveMany(store, items) {
  for (const item of items) {
    const i = S[store].findIndex((x) => x.id === item.id);
    if (i >= 0) S[store][i] = item; else S[store].push(item);
  }
  await DB.putMany(store, items);
}
async function remove(store, ids) {
  ids = [].concat(ids);
  S[store] = S[store].filter((x) => !ids.includes(x.id));
  await DB.deleteMany(store, ids);
}

const byId = (store, id) => S[store].find((x) => x.id === id);
const catById = (id) => byId('categories', id);
const accById = (id) => byId('accounts', id);
const cardById = (id) => byId('cards', id);
const invById = (id) => byId('investments', id);

/* =========================================================
   Regras financeiras
   ========================================================= */
// Efeito de um lançamento no saldo de uma conta
function txEffect(t, accId, pendingUntil) {
  if (!t.paid && !(pendingUntil && t.date <= pendingUntil)) return 0;
  switch (t.type) {
    case 'receita': return !t.cardId && t.accountId === accId ? t.amount : 0;
    case 'despesa': return !t.cardId && t.accountId === accId ? -t.amount : 0;
    case 'transferencia': return (t.accountId === accId ? -t.amount : 0) + (t.toAccountId === accId ? t.amount : 0);
    case 'fatura':
    case 'aplicacao': return t.accountId === accId ? -t.amount : 0;
    case 'resgate': return t.accountId === accId ? t.amount : 0;
  }
  return 0;
}
function accBalance(acc, pendingUntil) {
  let b = acc.initial || 0;
  for (const t of S.transactions) b += txEffect(t, acc.id, pendingUntil);
  return round2(b);
}
const accountsTotal = (pendingUntil) => round2(S.accounts.reduce((a, acc) => a + accBalance(acc, pendingUntil), 0));
const isPendable = (t) => ['receita', 'despesa', 'transferencia'].includes(t.type) && !t.cardId;

// Cartões: a "fatura" é identificada pelo mês do vencimento (AAAA-MM)
function invoiceKey(card, iso) {
  const [y, m, d] = iso.split('-').map(Number);
  let ym = `${y}-${pad(m)}`;
  if (d >= card.closingDay) ym = addMonthsYM(ym, 1); // após o fechamento, vai para a próxima
  if (card.dueDay <= card.closingDay) ym = addMonthsYM(ym, 1); // vencimento no mês seguinte ao fechamento
  return ym;
}
function invoiceDates(card, K) {
  const closeYM = card.dueDay <= card.closingDay ? addMonthsYM(K, -1) : K;
  return { close: dateInYM(closeYM, card.closingDay), due: dateInYM(K, card.dueDay) };
}
function invoice(card, K) {
  const items = S.transactions.filter((t) => t.cardId === card.id && (t.type === 'despesa' || t.type === 'receita') && t.invoiceMonth === K)
    .sort((a, b) => b.date.localeCompare(a.date));
  const payments = S.transactions.filter((t) => t.type === 'fatura' && t.cardId === card.id && t.invoiceMonth === K);
  const total = round2(sum(items.filter((t) => t.type === 'despesa')) - sum(items.filter((t) => t.type === 'receita')));
  const paid = sum(payments);
  const { close, due } = invoiceDates(card, K);
  const today = todayISO();
  const remaining = round2(Math.max(0, total - paid));
  let status;
  if (total > 0 && remaining < 0.01) status = 'paga';
  else if (today > due && remaining >= 0.01) status = 'vencida';
  else if (today >= close) status = 'fechada';
  else status = 'aberta';
  return { K, items, payments, total, paid, remaining, close, due, status };
}
function cardUsed(card) {
  const purchases = sum(S.transactions.filter((t) => t.cardId === card.id && t.type === 'despesa'))
    - sum(S.transactions.filter((t) => t.cardId === card.id && t.type === 'receita'));
  const payments = sum(S.transactions.filter((t) => t.type === 'fatura' && t.cardId === card.id));
  return round2(Math.max(0, purchases - payments));
}
const currentInvoiceKey = (card) => invoiceKey(card, todayISO());
const STATUS_BADGE = {
  aberta: '<span class="badge neutral">Aberta</span>',
  fechada: '<span class="badge warn">Fechada</span>',
  paga: '<span class="badge pos">Paga</span>',
  vencida: '<span class="badge neg">Vencida</span>',
};

// Investimentos
function invMoves(inv) {
  return S.transactions.filter((t) => t.investmentId === inv.id && (t.type === 'aplicacao' || t.type === 'resgate'))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
}
function invStats(inv) {
  let aplic = 0, resg = 0, after = 0;
  const baseAt = inv.valueAt || 0;
  for (const t of invMoves(inv)) {
    if (t.type === 'aplicacao') aplic += t.amount; else resg += t.amount;
    if ((t.createdAt || 0) > baseAt) after += t.type === 'aplicacao' ? t.amount : -t.amount;
  }
  // valor atual = último valor informado + movimentações feitas depois dele
  const current = round2(Math.max(0, inv.valueAt ? (inv.value || 0) + after : aplic - resg));
  const gain = round2(current + resg - aplic);
  return { aplic: round2(aplic), resg: round2(resg), net: round2(aplic - resg), current, gain, gainPct: aplic > 0 ? (gain / aplic) * 100 : 0 };
}
function investmentsTotal() {
  const t = { aplic: 0, resg: 0, net: 0, current: 0, gain: 0 };
  for (const inv of S.investments) {
    const s = invStats(inv);
    t.aplic += s.aplic; t.resg += s.resg; t.net += s.net; t.current += s.current; t.gain += s.gain;
  }
  for (const k in t) t[k] = round2(t[k]);
  t.gainPct = t.aplic > 0 ? (t.gain / t.aplic) * 100 : 0;
  return t;
}

// Totais do mês (receitas e despesas; compras no cartão contam pela data)
function monthTotals(ym) {
  let inc = 0, exp = 0, incDone = 0, expDone = 0;
  for (const t of S.transactions) {
    if (ymOf(t.date) !== ym) continue;
    if (t.type === 'receita' && t.cardId) { exp -= t.amount; expDone -= t.amount; continue; } // estorno no cartão
    if (t.type === 'receita') { inc += t.amount; if (t.paid) incDone += t.amount; }
    if (t.type === 'despesa') { exp += t.amount; if (t.paid || t.cardId) expDone += t.amount; }
  }
  return { inc: round2(inc), exp: round2(exp), incDone: round2(incDone), expDone: round2(expDone), bal: round2(inc - exp) };
}
function spentByCategory(ym, type = 'despesa') {
  const m = new Map();
  for (const t of S.transactions) {
    if (ymOf(t.date) !== ym) continue;
    const credit = t.type === 'receita' && t.cardId; // estorno reduz o gasto da categoria
    if (type === 'despesa' ? !(t.type === 'despesa' || credit) : (t.type !== 'receita' || credit)) continue;
    const k = t.categoryId || '_none';
    m.set(k, round2((m.get(k) || 0) + (credit ? -t.amount : t.amount)));
  }
  for (const [k, v] of m) if (v <= 0) m.delete(k);
  return m;
}

// Lançamentos fixos: gera as ocorrências até o fim do mês informado
async function materialize(untilYM) {
  const end = `${untilYM}-31`;
  const news = [];
  for (const r of S.recurrences) {
    let changed = false;
    for (let guard = 0; guard < 600; guard++) {
      const i = r.next;
      if (r.endIndex != null && i >= r.endIndex) break;
      const date = addPeriod(r.start, i, r.freq);
      if (date > end) break;
      news.push(makeOccurrence(r, i, date));
      r.next = i + 1;
      changed = true;
    }
    if (changed) await save('recurrences', r);
  }
  if (news.length) await saveMany('transactions', news);
}
function makeOccurrence(r, i, date) {
  const t = { ...r.tpl, id: uid(), date, recurrenceId: r.id, recIndex: i, createdAt: Date.now(), paid: !!r.tpl.cardId };
  if (t.cardId) {
    const c = cardById(t.cardId);
    t.invoiceMonth = c ? invoiceKey(c, date) : ymOf(date);
  }
  return t;
}
const horizon = () => (UI.month > curYM() ? UI.month : curYM());

/* =========================================================
   Componentes de interface
   ========================================================= */
function toast(msg) {
  let el = $('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = msg;
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2200);
}

let sheetCloseResolver = null;
function openSheet(html) {
  $$('.sheet, .backdrop').forEach((n) => n.remove());
  if (sheetCloseResolver) { sheetCloseResolver(null); sheetCloseResolver = null; }
  const bd = document.createElement('div');
  bd.className = 'backdrop';
  const sh = document.createElement('div');
  sh.className = 'sheet';
  sh.innerHTML = `<div class="grab"></div>${html}`;
  bd.addEventListener('click', () => closeSheet());
  document.body.append(bd, sh);
  requestAnimationFrame(() => { bd.classList.add('show'); sh.classList.add('show'); });
  return sh;
}
function closeSheet() {
  const sh = $('.sheet'), bd = $('.backdrop');
  if (sheetCloseResolver) { sheetCloseResolver(null); sheetCloseResolver = null; }
  if (!sh) return;
  sh.classList.remove('show'); bd && bd.classList.remove('show');
  setTimeout(() => { sh.remove(); bd && bd.remove(); }, 250);
}
// Pergunta com botões; devolve o valor escolhido (ou null)
function ask(title, message, buttons) {
  const sh = openSheet(`
    <h2>${esc(title)}</h2>
    ${message ? `<p class="muted" style="margin:-6px 0 16px">${esc(message)}</p>` : ''}
    <div class="form">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}
    <button class="btn secondary" data-i="-1">Cancelar</button></div>`);
  return new Promise((resolve) => {
    sheetCloseResolver = resolve;
    sh.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.i);
      sheetCloseResolver = null;
      closeSheet();
      resolve(i < 0 ? null : buttons[i].value);
    }));
  });
}

const monthNav = () => `
  <div class="month-nav">
    <button data-action="month" data-d="-1" aria-label="Mês anterior">${IC.left}</button>
    <div class="m">${monthLabel(UI.month)}</div>
    <button data-action="month" data-d="1" aria-label="Próximo mês">${IC.right}</button>
  </div>`;

function catAvatar(cat) {
  if (!cat) return `<div class="avatar">🏷️</div>`;
  return `<div class="avatar" style="background:${tint(sVar(cat.color))}">${esc(cat.icon)}</div>`;
}
function accAvatar(acc) {
  const t = ACC_TYPES[acc.type] || ACC_TYPES.outros;
  return `<div class="avatar" style="background:${tint(acc.color || COLORS[0], 18)}">${t.icon}</div>`;
}
const cardBg = (c) => `linear-gradient(135deg, ${c} 0%, color-mix(in srgb, ${c} 55%, #000) 100%)`;
const empty = (icon, text) => `<div class="empty"><span class="big">${icon}</span>${text}</div>`;

function txMeta(t) {
  const cat = catById(t.categoryId);
  const acc = accById(t.accountId);
  const card = cardById(t.cardId);
  switch (t.type) {
    case 'receita':
      if (card) return { avatar: catAvatar(cat), title: t.description || 'Estorno', sub: ['Estorno', `💳 ${card.name}`].join(' · '), sign: '+', cls: 'pos' };
      return { avatar: catAvatar(cat), title: t.description || cat?.name || 'Receita', sub: [cat?.name, acc?.name].filter(Boolean).join(' · '), sign: '+', cls: 'pos' };
    case 'despesa': {
      const where = card ? `💳 ${card.name}` : acc?.name;
      return { avatar: catAvatar(cat), title: t.description || cat?.name || 'Despesa', sub: [cat?.name, where].filter(Boolean).join(' · '), sign: '−', cls: 'neg' };
    }
    case 'transferencia':
      return { avatar: `<div class="avatar">🔁</div>`, title: t.description || 'Transferência', sub: `${accById(t.accountId)?.name || '?'} → ${accById(t.toAccountId)?.name || '?'}`, sign: '', cls: '' };
    case 'fatura':
      return { avatar: `<div class="avatar">💳</div>`, title: `Pagamento da fatura ${card?.name || ''}`, sub: `${acc?.name || 'Pago fora do app'} · fatura de ${monthLabel(t.invoiceMonth).toLowerCase()}`, sign: '−', cls: '' };
    case 'aplicacao': {
      const inv = invById(t.investmentId);
      return { avatar: `<div class="avatar">📈</div>`, title: `Aplicação · ${inv?.name || 'Investimento'}`, sub: acc?.name || '', sign: '−', cls: '' };
    }
    case 'resgate': {
      const inv = invById(t.investmentId);
      return { avatar: `<div class="avatar">💰</div>`, title: `Resgate · ${inv?.name || 'Investimento'}`, sub: acc?.name || '', sign: '+', cls: '' };
    }
  }
  return { avatar: '<div class="avatar">•</div>', title: t.description || '', sub: '', sign: '', cls: '' };
}

function txRow(t, { showDate = false } = {}) {
  const m = txMeta(t);
  const overdue = isPendable(t) && !t.paid && t.date < todayISO();
  const badge = isPendable(t) && !t.paid ? `<span class="badge ${overdue ? 'neg' : 'warn'}">${overdue ? 'Atrasado' : 'Pendente'}</span> ` : '';
  const check = isPendable(t)
    ? `<button class="check-btn ${t.paid ? 'done' : ''}" data-action="toggle-paid" data-id="${t.id}" aria-label="${t.paid ? 'Marcar como pendente' : 'Efetivar'}">${IC.check}</button>`
    : '';
  return `
    <div class="row" data-action="edit-tx" data-id="${t.id}">
      ${m.avatar}
      <div class="grow">
        <div class="title">${esc(m.title)}</div>
        <div class="sub">${badge}${showDate ? fmtDate(t.date) + ' · ' : ''}${esc(m.sub)}</div>
      </div>
      <div class="amount ${m.cls}">${m.sign}${money(t.amount)}</div>
      ${check}
    </div>`;
}

/* ---------- gráficos (SVG) ---------- */
function donutChart(segs, { size = 190, stroke = 24, centerLabel = 'Total', id = 'donut' } = {}) {
  const total = segs.reduce((a, s) => a + s.value, 0);
  const r = (size - stroke) / 2, C = 2 * Math.PI * r, c = size / 2;
  const gap = segs.length > 1 ? 2 : 0;
  let off = 0;
  const arcs = segs.map((s, i) => {
    const len = (s.value / total) * C;
    const dash = Math.max(len - gap, 0.6);
    const el = `<circle class="seg-arc" data-action="donut-sel" data-chart="${id}" data-i="${i}" cx="${c}" cy="${c}" r="${r}" fill="none"
      stroke="${s.color}" stroke-width="${stroke}" stroke-dasharray="${dash} ${C - dash}" stroke-dashoffset="${-off}"
      transform="rotate(-90 ${c} ${c})"><title>${esc(s.label)}: ${fmt(s.value)}</title></circle>`;
    off += len;
    return el;
  }).join('');
  donutChart.data[id] = { segs, total, centerLabel };
  return `
    <svg id="${id}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Gráfico de rosca">
      <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="var(--surface-2)" stroke-width="${stroke}"/>
      ${arcs}
      <text class="donut-center-l" x="${c}" y="${c - 8}" text-anchor="middle" data-role="l">${esc(centerLabel)}</text>
      <text class="donut-center-v money" x="${c}" y="${c + 14}" text-anchor="middle" data-role="v">${fmt(total)}</text>
    </svg>`;
}
donutChart.data = {};

function barPath(x, y, w, h, r = 4) {
  if (h <= 0) return '';
  r = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}
function barsChart(months) {
  const W = 340, H = 190, top = 12, bottom = 24, left = 40, right = 6;
  const ph = H - top - bottom, pw = W - left - right;
  const max = Math.max(1, ...months.flatMap((m) => [m.inc, m.exp]));
  const step = niceStep(max / 3);
  const yMax = step * Math.ceil(max / step);
  const gw = pw / months.length, bw = Math.min(14, gw / 3);
  let grid = '';
  for (let v = 0; v <= yMax + 0.001; v += step) {
    const y = top + ph - (v / yMax) * ph;
    grid += `<line class="grid-l" x1="${left}" x2="${W - right}" y1="${y}" y2="${y}"/><text class="axis-t" x="${left - 6}" y="${y + 4}" text-anchor="end">${shortMoney(v)}</text>`;
  }
  const bars = months.map((m, i) => {
    const cx = left + gw * i + gw / 2;
    const h1 = (m.inc / yMax) * ph, h2 = (m.exp / yMax) * ph;
    return `
      <path d="${barPath(cx - bw - 1, top + ph - h1, bw, h1)}" style="fill:var(--s1)"/>
      <path d="${barPath(cx + 1, top + ph - h2, bw, h2)}" style="fill:var(--s2)"/>
      <text class="axis-t" x="${cx}" y="${H - 6}" text-anchor="middle">${monthShort(m.ym)}</text>
      <rect class="hit" data-action="bar-sel" data-i="${i}" x="${left + gw * i}" y="${top}" width="${gw}" height="${ph + bottom}"><title>${monthLabel(m.ym)}</title></rect>`;
  }).join('');
  barsChart.data = months;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Receitas e despesas dos últimos 6 meses">${grid}${bars}</svg>`;
}
function niceStep(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

/* =========================================================
   Telas
   ========================================================= */
function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

function viewHome() {
  const accTotal = accountsTotal();
  const inv = investmentsTotal();
  const ym = curYM();
  const mt = monthTotals(ym);
  const hide = prefs().hide;
  const endMonth = `${ym}-31`;
  const pend = S.transactions.filter((t) => isPendable(t) && !t.paid && t.date <= endMonth).sort((a, b) => a.date.localeCompare(b.date));

  const accounts = S.accounts.length
    ? `<div class="list">${S.accounts.map((a) => `
        <div class="row" data-action="edit-account" data-id="${a.id}">
          ${accAvatar(a)}
          <div class="grow"><div class="title">${esc(a.name)}</div><div class="sub">${(ACC_TYPES[a.type] || ACC_TYPES.outros).name}</div></div>
          <div class="amount">${money(accBalance(a))}</div>
        </div>`).join('')}</div>`
    : `<div class="list">${empty('🏦', 'Nenhuma conta cadastrada')}</div>`;

  const cards = S.cards.length
    ? `<div class="list">${S.cards.map((c) => {
        const inv = invoice(c, currentInvoiceKey(c));
        return `<a class="row" href="#/cartao/${c.id}" style="text-decoration:none;color:inherit">
          <div class="avatar" style="background:${cardBg(c.color)};color:#fff">💳</div>
          <div class="grow"><div class="title">${esc(c.name)}</div><div class="sub">Vence em ${fmtDate(inv.due)} · ${STATUS_BADGE[inv.status]}</div></div>
          <div class="amount">${money(inv.total)}<div class="sub">Disp. ${money(c.limit - cardUsed(c))}</div></div>
        </a>`;
      }).join('')}</div>`
    : `<div class="list"><button class="row" data-action="new-card">${'<div class="avatar">💳</div>'}<div class="grow"><div class="title">Adicionar cartão de crédito</div><div class="sub">Controle faturas e parcelas</div></div><span class="chev">${IC.right}</span></button></div>`;

  const budgets = S.budgets.map((b) => budgetInfo(b, ym)).sort((a, b) => b.pct - a.pct).slice(0, 3);
  const goals = S.goals.slice(0, 2);

  return {
    title: 'MJ Cashflow',
    right: `<button class="icon-btn" data-action="toggle-hide" aria-label="Ocultar valores">${hide ? IC.eyeOff : IC.eye}</button>`,
    html: `
      ${alertsBanner()}
      <div class="muted small" style="margin:0 4px 10px">${greeting()}! Hoje é ${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}.</div>
      <div class="hero">
        <div class="label">Patrimônio total</div>
        <div class="value">${money(accTotal + inv.current)}</div>
        <div class="split">
          <div><small>Saldo em contas</small><b>${money(accTotal)}</b></div>
          <div><small>Investimentos</small><b>${money(inv.current)}</b></div>
        </div>
      </div>
      <div class="tiles">
        <div class="tile"><small><span class="dot" style="background:var(--pos)"></span>Receitas do mês</small><b class="pos">${money(mt.inc)}</b><div class="sub">Recebido ${money(mt.incDone)}</div></div>
        <div class="tile"><small><span class="dot" style="background:var(--neg)"></span>Despesas do mês</small><b class="neg">${money(mt.exp)}</b><div class="sub">Pago ${money(mt.expDone)}</div></div>
      </div>
      <div class="quick">
        <button data-go="#/contas"><span class="q-ic">🏦</span>Contas</button>
        <button data-go="#/investimentos"><span class="q-ic">📈</span>Investir</button>
        <button data-go="#/orcamentos"><span class="q-ic">📊</span>Orçamentos</button>
        <button data-go="#/metas"><span class="q-ic">🎯</span>Metas</button>
        <button data-go="#/relatorios"><span class="q-ic">📑</span>Relatórios</button>
      </div>

      ${pend.length ? `
      <div class="section-title">Pendências <a href="#/lancamentos" data-action="show-pending">Ver todas</a></div>
      <div class="list">${pend.slice(0, 5).map((t) => txRow(t, { showDate: true })).join('')}</div>` : ''}

      <div class="section-title">Contas <a href="#/contas">Gerenciar</a></div>
      ${accounts}

      <div class="section-title">Cartões de crédito <a href="#/cartoes">Ver todos</a></div>
      ${cards}

      <div class="section-title">Investimentos <a href="#/investimentos">Abrir</a></div>
      <a class="card" href="#/investimentos" style="display:block;text-decoration:none;color:inherit">
        ${S.investments.length ? `
        <div class="kv" style="margin:0"><span>Valor atual</span><span>Rendimento</span></div>
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:2px">
          <b style="font-size:20px">${money(inv.current)}</b>
          <b class="${inv.gain >= 0 ? 'pos' : 'neg'}">${inv.gain >= 0 ? '+' : '−'}${money(Math.abs(inv.gain))} <span class="small">(${fmtPct(inv.gainPct)})</span></b>
        </div>` : `<div class="muted">📈 Cadastre seus investimentos e acompanhe o rendimento.</div>`}
      </a>

      ${budgets.length ? `
      <div class="section-title">Orçamentos do mês <a href="#/orcamentos">Ver todos</a></div>
      <div class="list">${budgets.map(budgetRow).join('')}</div>` : ''}

      ${goals.length ? `
      <div class="section-title">Metas <a href="#/metas">Ver todas</a></div>
      ${goals.map(goalCard).join('')}` : ''}
    `,
  };
}

function viewTransactions() {
  const mt = monthTotals(UI.month);
  const filters = [['todos', 'Todos'], ['receita', 'Receitas'], ['despesa', 'Despesas'], ['transferencia', 'Transferências'], ['pendentes', 'Pendentes'], ['cartao', 'Cartão'], ['invest', 'Investimentos']];
  return {
    title: 'Lançamentos',
    html: `
      ${monthNav()}
      <div class="summary3">
        <div><small>Receitas</small><b class="pos">${money(mt.inc)}</b></div>
        <div><small>Despesas</small><b class="neg">${money(mt.exp)}</b></div>
        <div><small>Balanço</small><b class="${mt.bal >= 0 ? 'pos' : 'neg'}">${money(mt.bal)}</b></div>
      </div>
      <input class="search" type="search" id="tx-search" placeholder="Buscar lançamento" value="${esc(UI.q)}">
      <div class="chips">${filters.map(([k, l]) => `<button class="chip ${UI.filter === k ? 'on' : ''}" data-action="filter" data-f="${k}">${l}</button>`).join('')}</div>
      <div id="tx-list">${txListHTML()}</div>`,
    after() {
      $('#tx-search')?.addEventListener('input', (e) => { UI.q = e.target.value; $('#tx-list').innerHTML = txListHTML(); });
    },
  };
}
function txListHTML() {
  const q = UI.q.trim().toLowerCase();
  let list = S.transactions.filter((t) => ymOf(t.date) === UI.month);
  const f = UI.filter;
  if (f === 'receita' || f === 'despesa' || f === 'transferencia') list = list.filter((t) => t.type === f);
  if (f === 'pendentes') list = list.filter((t) => isPendable(t) && !t.paid);
  if (f === 'cartao') list = list.filter((t) => t.cardId);
  if (f === 'invest') list = list.filter((t) => t.type === 'aplicacao' || t.type === 'resgate');
  if (q) list = list.filter((t) => { const m = txMeta(t); return (m.title + ' ' + m.sub + ' ' + (t.notes || '')).toLowerCase().includes(q); });
  list.sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
  if (!list.length) return `<div class="list">${empty('🗒️', 'Nenhum lançamento neste mês.<br>Toque no <b>+</b> para adicionar.')}</div>`;
  let html = '', day = null;
  for (const t of list) {
    if (t.date !== day) {
      if (day !== null) html += '</div>';
      day = t.date;
      html += `<div class="day-head">${dayHead(day)}</div><div class="list">`;
    }
    html += txRow(t);
  }
  return html + '</div>';
}

function viewCards() {
  return {
    title: 'Cartões',
    right: `<button class="icon-btn" data-action="new-card" aria-label="Novo cartão">${IC.plus}</button>`,
    html: S.cards.length
      ? S.cards.map((c) => {
          const K = currentInvoiceKey(c);
          const inv = invoice(c, K);
          const used = cardUsed(c);
          const pctUsed = c.limit > 0 ? Math.min(100, (used / c.limit) * 100) : 0;
          return `<a class="ccard" href="#/cartao/${c.id}" style="background:${cardBg(c.color)};text-decoration:none">
            <div style="display:flex;justify-content:space-between;align-items:center;position:relative;z-index:1">
              <span class="name">${esc(c.name)}</span><span class="chip-ic"></span>
            </div>
            <div class="meta">
              <div><small>Fatura atual · vence ${fmtDate(inv.due)}</small><b>${money(inv.total)}</b></div>
              <div style="text-align:right"><small>Disponível</small><b>${money(c.limit - used)}</b></div>
            </div>
            <div class="lim" style="position:relative;z-index:1"><i style="width:${pctUsed}%"></i></div>
          </a>`;
        }).join('') + `<div style="margin-top:16px"><button class="btn secondary" data-action="new-card">+ Adicionar cartão</button></div>`
      : `<div class="list">${empty('💳', 'Você ainda não cadastrou cartões.')}</div><div style="margin-top:12px"><button class="btn" data-action="new-card">Adicionar cartão</button></div>`,
  };
}

function viewCard(id) {
  const c = cardById(id);
  if (!c) return { title: 'Cartão', back: '#/cartoes', html: empty('💳', 'Cartão não encontrado.') };
  const K = UI.cardMonth[id] || currentInvoiceKey(c);
  const inv = invoice(c, K);
  const used = cardUsed(c);
  const pctUsed = c.limit > 0 ? Math.min(100, (used / c.limit) * 100) : 0;
  return {
    title: c.name,
    back: '#/cartoes',
    right: `<button class="icon-btn" data-action="edit-card" data-id="${c.id}" aria-label="Editar cartão">${IC.edit}</button>`,
    html: `
      <div class="ccard" style="background:${cardBg(c.color)}">
        <div style="display:flex;justify-content:space-between;align-items:center;position:relative;z-index:1"><span class="name">${esc(c.name)}</span><span class="chip-ic"></span></div>
        <div class="meta">
          <div><small>Limite usado</small><b>${money(used)}</b></div>
          <div style="text-align:right"><small>Disponível de ${money(c.limit)}</small><b>${money(c.limit - used)}</b></div>
        </div>
        <div class="lim" style="position:relative;z-index:1"><i style="width:${pctUsed}%"></i></div>
      </div>
      <div class="month-nav" style="margin-top:16px">
        <button data-action="card-month" data-id="${c.id}" data-d="-1" aria-label="Fatura anterior">${IC.left}</button>
        <div class="m">Fatura de ${monthLabel(K).toLowerCase()}</div>
        <button data-action="card-month" data-id="${c.id}" data-d="1" aria-label="Próxima fatura">${IC.right}</button>
      </div>
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div><div class="muted small">Total da fatura</div><div style="font-size:26px;font-weight:800">${money(inv.total)}</div></div>
          ${STATUS_BADGE[inv.status]}
        </div>
        <div class="inv-head">
          <div><small>Fechamento</small><b>${fmtDate(inv.close)}</b></div>
          <div><small>Vencimento</small><b>${fmtDate(inv.due)}</b></div>
          <div><small>Pago</small><b class="pos">${money(inv.paid)}</b></div>
          <div><small>A pagar</small><b class="${inv.remaining > 0 ? 'neg' : ''}">${money(inv.remaining)}</b></div>
        </div>
        <div class="btn-row">
          <button class="btn" data-action="pay-invoice" data-id="${c.id}" data-k="${K}" ${inv.remaining <= 0 ? 'disabled style="opacity:.5"' : ''}>Pagar fatura</button>
          <button class="btn secondary" data-action="new-tx" data-type="despesa" data-card="${c.id}">Nova compra</button>
        </div>
        <div class="btn-row">
          <button class="btn secondary sm" data-action="ics-invoice" data-id="${c.id}" data-k="${K}">📅 Adicionar ao Calendário</button>
          <button class="btn secondary sm" data-action="open-import" data-target="card:${c.id}">📥 Importar fatura</button>
        </div>
      </div>
      <div class="section-title">Lançamentos da fatura</div>
      <div class="list">${inv.items.length ? inv.items.map((t) => txRow(t, { showDate: true })).join('') : empty('🧾', 'Nenhuma compra nesta fatura.')}</div>
      ${inv.payments.length ? `<div class="section-title">Pagamentos</div><div class="list">${inv.payments.map((t) => txRow(t, { showDate: true })).join('')}</div>` : ''}`,
  };
}

function viewMore() {
  const items = [
    ['#/contas', '🏦', 'Contas', 'Saldos e contas bancárias'],
    ['#/investimentos', '📈', 'Investimentos', 'Aplicações, resgates e rendimento'],
    ['#/cartoes', '💳', 'Cartões de crédito', 'Faturas, limites e parcelas'],
    ['#/orcamentos', '📊', 'Orçamentos', 'Limites de gasto por categoria'],
    ['#/metas', '🎯', 'Metas de economia', 'Junte dinheiro para seus objetivos'],
    ['#/relatorios', '📑', 'Relatórios', 'Gastos por categoria e evolução'],
    ['#/importar', '📥', 'Importar extrato', 'OFX ou CSV do banco e do cartão'],
    ['#/vencimentos', '📅', 'Vencimentos no Calendário', 'Exportar os vencimentos do mês (.ics)'],
    ['#/aviso-icone', '🔴', 'Número no ícone do app', 'Contas atrasadas e que vencem hoje'],
    ['#/categorias', '🏷️', 'Categorias', 'Personalize receitas e despesas'],
    ['#/backup', '💾', 'Backup e dados', 'Exportar e restaurar em JSON'],
  ];
  return {
    title: 'Mais',
    html: `<div class="list menu-grid">${items.map(([h, i, t, s]) => `
      <a class="row" href="${h}" ${h.startsWith('#/importar') ? 'data-action="open-import"' : h === '#/vencimentos' ? 'data-action="ics-month"' : h === '#/aviso-icone' ? 'data-action="badge-setup"' : ''} style="text-decoration:none;color:inherit"><div class="avatar">${i}</div>
      <div class="grow"><div class="title">${t}</div><div class="sub">${s}</div></div><span class="chev">${IC.right}</span></a>`).join('')}</div>
      <p class="footer-note">MJ Cashflow · seus dados ficam somente neste aparelho.</p>`,
  };
}

function viewAccounts() {
  const endMonth = `${curYM()}-31`;
  return {
    title: 'Contas',
    back: '#/mais',
    right: `<button class="icon-btn" data-action="new-account" aria-label="Nova conta">${IC.plus}</button>`,
    html: `
      <div class="hero">
        <div class="label">Saldo total em contas</div>
        <div class="value">${money(accountsTotal())}</div>
        <div class="split"><div><small>Previsto para o fim do mês</small><b>${money(accountsTotal(endMonth))}</b></div></div>
      </div>
      <div class="section-title">Minhas contas</div>
      <div class="list">${S.accounts.length ? S.accounts.map((a) => `
        <div class="row" data-action="edit-account" data-id="${a.id}">
          ${accAvatar(a)}
          <div class="grow"><div class="title">${esc(a.name)}</div><div class="sub">${(ACC_TYPES[a.type] || ACC_TYPES.outros).name}</div></div>
          <div class="amount">${money(accBalance(a))}<div class="sub">Previsto ${money(accBalance(a, endMonth))}</div></div>
        </div>`).join('') : empty('🏦', 'Nenhuma conta.')}</div>
      <div style="margin-top:12px"><button class="btn secondary" data-action="new-account">+ Nova conta</button></div>
      <div style="margin-top:10px"><button class="btn secondary" data-action="new-tx" data-type="transferencia">🔁 Transferir entre contas</button></div>`,
  };
}

function viewInvestments() {
  const tot = investmentsTotal();
  const byType = INV_TYPES.map((t) => ({
    type: t,
    list: S.investments.filter((i) => (i.type || 'outros') === t.id),
  })).filter((g) => g.list.length);
  const segs = byType.map((g) => ({ label: g.type.name, value: round2(g.list.reduce((a, i) => a + invStats(i).current, 0)), color: sVar(g.type.s) })).filter((s) => s.value > 0);
  const segTotal = segs.reduce((a, s) => a + s.value, 0);

  return {
    title: 'Investimentos',
    back: '#/mais',
    right: `<button class="icon-btn" data-action="new-investment" aria-label="Novo investimento">${IC.plus}</button>`,
    html: `
      <div class="hero">
        <div class="label">Valor atual dos investimentos</div>
        <div class="value">${money(tot.current)}</div>
        <div class="split">
          <div><small>Total investido</small><b>${money(tot.net)}</b></div>
          <div><small>Rendimento</small><b>${tot.gain >= 0 ? '+' : '−'}${money(Math.abs(tot.gain))}</b><small>${fmtPct(tot.gainPct)}</small></div>
        </div>
      </div>
      <div class="btn-row">
        <button class="btn" data-action="inv-move" data-kind="aplicacao">Aplicar</button>
        <button class="btn secondary" data-action="inv-move" data-kind="resgate">Resgatar</button>
      </div>

      ${segs.length ? `
      <div class="section-title">Distribuição por tipo</div>
      <div class="card chart-wrap">
        ${donutChart(segs, { id: 'inv-donut', centerLabel: 'Valor atual' })}
        <div class="legend">${segs.map((s, i) => `
          <div class="row" data-action="donut-sel" data-chart="inv-donut" data-i="${i}">
            <span class="sw" style="background:${s.color}"></span>
            <div class="grow">${esc(s.label)}</div>
            <span class="muted small num">${fmtPct((s.value / segTotal) * 100, false)}</span>
            <b class="num" style="min-width:110px;text-align:right">${money(s.value)}</b>
          </div>`).join('')}</div>
      </div>` : ''}

      ${byType.length ? byType.map((g) => `
        <div class="section-title">${g.type.icon} ${g.type.name}</div>
        <div class="list">${g.list.map((i) => {
          const s = invStats(i);
          return `<a class="row" href="#/investimento/${i.id}" style="text-decoration:none;color:inherit">
            <div class="avatar" style="background:${tint(sVar(g.type.s))}">${g.type.icon}</div>
            <div class="grow"><div class="title">${esc(i.name)}</div><div class="sub">${esc(i.institution || 'Sem instituição')}</div></div>
            <div class="amount">${money(s.current)}<div class="sub ${s.gain >= 0 ? 'pos' : 'neg'}">${s.gain >= 0 ? '+' : '−'}${money(Math.abs(s.gain))} (${fmtPct(s.gainPct)})</div></div>
          </a>`;
        }).join('')}</div>`).join('')
      : `<div class="section-title">Meus investimentos</div><div class="list">${empty('📈', 'Nenhum investimento ainda.<br>Toque em <b>+</b> para cadastrar o primeiro.')}</div>`}
      <p class="footer-note">O rendimento compara o valor atual (que você informa) com o que foi aplicado, descontando os resgates.</p>`,
  };
}

function viewInvestment(id) {
  const inv = invById(id);
  if (!inv) return { title: 'Investimento', back: '#/investimentos', html: empty('📈', 'Investimento não encontrado.') };
  const t = invType(inv.type);
  const s = invStats(inv);
  const moves = invMoves(inv);
  const hist = (inv.history || []).slice().sort((a, b) => b.at - a.at);
  return {
    title: inv.name,
    back: '#/investimentos',
    right: `<button class="icon-btn" data-action="edit-investment" data-id="${inv.id}" aria-label="Editar">${IC.edit}</button>`,
    html: `
      <div class="card">
        <div style="display:flex;gap:12px;align-items:center">
          <div class="avatar" style="background:${tint(sVar(t.s))}">${t.icon}</div>
          <div class="grow"><div class="title" style="font-weight:700">${esc(inv.name)}</div>
          <div class="sub muted small">${t.name}${inv.institution ? ' · ' + esc(inv.institution) : ''}${inv.date ? ' · desde ' + fmtDate(inv.date) : ''}</div></div>
        </div>
        <div style="margin-top:14px" class="muted small">Valor atual${inv.valueDate ? ` (atualizado em ${fmtDate(inv.valueDate)})` : ''}</div>
        <div style="font-size:28px;font-weight:800">${money(s.current)}</div>
        <div class="inv-head">
          <div><small>Total aplicado</small><b>${money(s.aplic)}</b></div>
          <div><small>Total resgatado</small><b>${money(s.resg)}</b></div>
          <div><small>Rendimento (R$)</small><b class="${s.gain >= 0 ? 'pos' : 'neg'}">${s.gain >= 0 ? '+' : '−'}${money(Math.abs(s.gain))}</b></div>
          <div><small>Rendimento (%)</small><b class="${s.gain >= 0 ? 'pos' : 'neg'}">${fmtPct(s.gainPct)}</b></div>
        </div>
        <div class="btn-row">
          <button class="btn" data-action="update-value" data-id="${inv.id}">Atualizar valor</button>
        </div>
        <div class="btn-row">
          <button class="btn secondary" data-action="inv-move" data-kind="aplicacao" data-id="${inv.id}">Aplicar</button>
          <button class="btn secondary" data-action="inv-move" data-kind="resgate" data-id="${inv.id}">Resgatar</button>
        </div>
      </div>
      <div class="section-title">Movimentações</div>
      <div class="list">${moves.length ? moves.map((m) => txRow(m, { showDate: true })).join('') : empty('🔁', 'Nenhuma aplicação ou resgate.')}</div>
      ${hist.length ? `<div class="section-title">Histórico de valor</div>
      <div class="list">${hist.map((h) => `<div class="row"><div class="grow"><div class="title">${fmtDate(h.date)}</div></div><div class="amount">${money(h.value)}</div></div>`).join('')}</div>` : ''}
      ${inv.notes ? `<div class="section-title">Observações</div><div class="card">${esc(inv.notes)}</div>` : ''}`,
  };
}

function budgetInfo(b, ym) {
  const cat = catById(b.categoryId);
  const spent = spentByCategory(ym).get(b.categoryId) || 0;
  const pct = b.amount > 0 ? (spent / b.amount) * 100 : 0;
  return { b, cat, spent, pct, left: round2(b.amount - spent) };
}
function budgetRow(i) {
  const cls = i.pct > 100 ? 'neg' : i.pct >= 80 ? 'warn' : '';
  return `<div class="row" data-action="edit-budget" data-id="${i.b.id}" style="display:block">
    <div style="display:flex;gap:12px;align-items:center">
      ${catAvatar(i.cat)}
      <div class="grow"><div class="title">${esc(i.cat?.name || 'Categoria removida')}</div>
      <div class="sub">${money(i.spent)} de ${money(i.b.amount)}</div></div>
      <div class="amount small ${i.left < 0 ? 'neg' : ''}">${i.left < 0 ? 'Excedeu ' + money(-i.left) : 'Resta ' + money(i.left)}</div>
    </div>
    <div class="bar"><i class="${cls}" style="width:${Math.min(100, i.pct)}%"></i></div>
  </div>`;
}
function viewBudgets() {
  const infos = S.budgets.map((b) => budgetInfo(b, UI.month)).sort((a, b) => b.pct - a.pct);
  const total = sum(infos, (i) => i.b.amount), spent = sum(infos, (i) => i.spent);
  const pct = total > 0 ? (spent / total) * 100 : 0;
  return {
    title: 'Orçamentos',
    back: '#/mais',
    right: `<button class="icon-btn" data-action="new-budget" aria-label="Novo orçamento">${IC.plus}</button>`,
    html: `
      ${monthNav()}
      ${infos.length ? `
      <div class="card">
        <div class="muted small">Gasto nas categorias com orçamento</div>
        <div style="font-size:24px;font-weight:800">${money(spent)} <span class="muted small" style="font-weight:500">de ${money(total)}</span></div>
        <div class="bar"><i class="${pct > 100 ? 'neg' : pct >= 80 ? 'warn' : ''}" style="width:${Math.min(100, pct)}%"></i></div>
        <div class="kv"><span>${fmtPct(pct, false)} usado</span><span>${total - spent >= 0 ? 'Resta ' + money(total - spent) : 'Excedeu ' + money(spent - total)}</span></div>
      </div>
      <div class="section-title">Por categoria</div>
      <div class="list">${infos.map(budgetRow).join('')}</div>` : `<div class="list">${empty('📊', 'Defina um limite mensal de gastos por categoria.')}</div>`}
      <div style="margin-top:12px"><button class="btn secondary" data-action="new-budget">+ Novo orçamento</button></div>
      <p class="footer-note">Os orçamentos valem para todos os meses. Compras no cartão contam na data da compra.</p>`,
  };
}

function goalCard(g) {
  const pct = g.target > 0 ? Math.min(100, (g.saved / g.target) * 100) : 0;
  let hint = '';
  const left = round2(g.target - g.saved);
  if (left <= 0) hint = '🎉 Meta alcançada!';
  else if (g.deadline) {
    const months = Math.max(1, monthsBetween(curYM(), ymOf(g.deadline)) + (g.deadline.slice(8) >= todayISO().slice(8) ? 1 : 0));
    hint = g.deadline < todayISO() ? `Prazo encerrado em ${fmtDate(g.deadline)}` : `Guarde ${money(left / months)}/mês até ${fmtDate(g.deadline)}`;
  } else hint = `Faltam ${money(left)}`;
  return `<div class="card" data-action="goal-menu" data-id="${g.id}">
    <div style="display:flex;gap:12px;align-items:center">
      <div class="avatar" style="background:${tint(sVar(g.color))}">${esc(g.icon || '🎯')}</div>
      <div class="grow" style="min-width:0"><div style="font-weight:700">${esc(g.name)}</div><div class="muted small">${hint}</div></div>
      <b class="num">${fmtPct(pct, false)}</b>
    </div>
    <div class="bar"><i style="width:${pct}%;background:${sVar(g.color)}"></i></div>
    <div class="kv"><span>${money(g.saved)}</span><span>${money(g.target)}</span></div>
  </div>`;
}
function viewGoals() {
  const saved = sum(S.goals, (g) => g.saved), target = sum(S.goals, (g) => g.target);
  return {
    title: 'Metas',
    back: '#/mais',
    right: `<button class="icon-btn" data-action="new-goal" aria-label="Nova meta">${IC.plus}</button>`,
    html: `
      ${S.goals.length ? `<div class="hero"><div class="label">Total guardado nas metas</div><div class="value">${money(saved)}</div>
        <div class="split"><div><small>Objetivo somado</small><b>${money(target)}</b></div></div></div>
        <div style="margin-top:12px">${S.goals.map(goalCard).join('')}</div>`
        : `<div class="list">${empty('🎯', 'Crie metas para juntar dinheiro: viagem, reserva de emergência, carro...')}</div>`}
      <div style="margin-top:12px"><button class="btn secondary" data-action="new-goal">+ Nova meta</button></div>`,
  };
}

function viewReports() {
  const type = UI.reportType;
  const map = spentByCategory(UI.month, type);
  let rows = [...map.entries()].map(([id, v]) => {
    const c = catById(id);
    return { id, label: c?.name || 'Sem categoria', icon: c?.icon || '🏷️', color: c ? sVar(c.color) : 'var(--text-3)', value: v };
  }).sort((a, b) => b.value - a.value);
  if (rows.length > 7) {
    const rest = rows.slice(6);
    rows = rows.slice(0, 6).concat([{ id: '_rest', label: 'Outras categorias', icon: '➕', color: 'var(--text-3)', value: round2(rest.reduce((a, r) => a + r.value, 0)) }]);
  }
  const total = rows.reduce((a, r) => a + r.value, 0);
  const months = [];
  for (let i = 5; i >= 0; i--) { const ym = addMonthsYM(UI.month, -i); const m = monthTotals(ym); months.push({ ym, inc: m.inc, exp: m.exp }); }
  const mt = monthTotals(UI.month);

  return {
    title: 'Relatórios',
    back: '#/mais',
    html: `
      ${monthNav()}
      <div class="summary3">
        <div><small>Receitas</small><b class="pos">${money(mt.inc)}</b></div>
        <div><small>Despesas</small><b class="neg">${money(mt.exp)}</b></div>
        <div><small>Balanço</small><b class="${mt.bal >= 0 ? 'pos' : 'neg'}">${money(mt.bal)}</b></div>
      </div>
      <div class="section-title">Por categoria</div>
      <div class="card chart-wrap">
        <div class="seg" style="width:100%;margin-bottom:14px">
          <button class="${type === 'despesa' ? 'on t-despesa' : ''}" data-action="report-type" data-t="despesa">Despesas</button>
          <button class="${type === 'receita' ? 'on t-receita' : ''}" data-action="report-type" data-t="receita">Receitas</button>
        </div>
        ${rows.length ? `
          ${donutChart(rows, { id: 'cat-donut', centerLabel: type === 'despesa' ? 'Total gasto' : 'Total recebido' })}
          <div class="legend">${rows.map((r, i) => `
            <div class="row" data-action="donut-sel" data-chart="cat-donut" data-i="${i}">
              <span class="sw" style="background:${r.color}"></span>
              <span>${esc(r.icon)}</span>
              <div class="grow">${esc(r.label)}</div>
              <span class="muted small num">${fmtPct((r.value / total) * 100, false)}</span>
              <b class="num" style="min-width:100px;text-align:right">${money(r.value)}</b>
            </div>`).join('')}</div>` : empty('📊', `Sem ${type === 'despesa' ? 'despesas' : 'receitas'} neste mês.`)}
      </div>

      <div class="section-title">Últimos 6 meses</div>
      <div class="card">
        ${barsChart(months)}
        <div class="bars-legend"><span><i class="dot" style="background:var(--s1)"></i>Receitas</span><span><i class="dot" style="background:var(--s2)"></i>Despesas</span></div>
        <div class="chart-tip" id="bar-tip">Toque em um mês para ver os valores</div>
        <table class="t num">
          <thead><tr><th>Mês</th><th>Receitas</th><th>Despesas</th><th>Balanço</th></tr></thead>
          <tbody>${months.slice().reverse().map((m) => `<tr><td>${cap(monthShort(m.ym))}/${m.ym.slice(2, 4)}</td><td>${money(m.inc)}</td><td>${money(m.exp)}</td><td class="${m.inc - m.exp >= 0 ? 'pos' : 'neg'}">${money(m.inc - m.exp)}</td></tr>`).join('')}</tbody>
        </table>
      </div>`,
  };
}

function viewCategories() {
  const type = UI.catType;
  const list = S.categories.filter((c) => c.type === type).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  return {
    title: 'Categorias',
    back: '#/mais',
    right: `<button class="icon-btn" data-action="new-category" aria-label="Nova categoria">${IC.plus}</button>`,
    html: `
      <div class="seg" style="margin-bottom:12px">
        <button class="${type === 'despesa' ? 'on t-despesa' : ''}" data-action="cat-type" data-t="despesa">Despesas</button>
        <button class="${type === 'receita' ? 'on t-receita' : ''}" data-action="cat-type" data-t="receita">Receitas</button>
      </div>
      <div class="list">${list.map((c) => `
        <div class="row" data-action="edit-category" data-id="${c.id}">${catAvatar(c)}<div class="grow"><div class="title">${esc(c.name)}</div></div><span class="chev">${IC.right}</span></div>`).join('') || empty('🏷️', 'Nenhuma categoria.')}</div>
      <div style="margin-top:12px"><button class="btn secondary" data-action="new-category">+ Nova categoria</button></div>`,
  };
}

function viewBackup() {
  const p = prefs();
  const counts = [
    ['Contas', S.accounts.length], ['Lançamentos', S.transactions.length], ['Cartões', S.cards.length],
    ['Investimentos', S.investments.length], ['Orçamentos', S.budgets.length], ['Metas', S.goals.length], ['Categorias', S.categories.length],
  ];
  return {
    title: 'Backup e dados',
    back: '#/mais',
    html: `
      <div class="card">
        <div style="font-weight:700;margin-bottom:4px">💾 Seus dados ficam neste aparelho</div>
        <div class="muted small">Faça backups com frequência e guarde o arquivo no app Arquivos, iCloud Drive ou envie para você mesmo.
        ${p.lastBackup ? `<br><b>Último backup:</b> ${new Date(p.lastBackup).toLocaleString('pt-BR')}` : '<br><b>Nenhum backup feito ainda.</b>'}</div>
        <div class="btn-row"><button class="btn" data-action="export">Exportar backup (JSON)</button></div>
        <div class="btn-row"><button class="btn secondary" data-action="import">Restaurar backup</button></div>
        <input type="file" id="import-file" accept="application/json,.json" class="hidden">
      </div>
      <div class="section-title">Resumo</div>
      <div class="list">${counts.map(([l, n]) => `<div class="row"><div class="grow">${l}</div><b class="num">${n}</b></div>`).join('')}</div>
      <div class="section-title">Zona de perigo</div>
      <button class="btn danger" data-action="wipe">Apagar todos os dados</button>
      <p class="footer-note">MJ Cashflow v1.3 · funciona offline depois de instalado.</p>`,
    after() {
      $('#import-file')?.addEventListener('change', importBackup);
    },
  };
}

/* =========================================================
   Formulários
   ========================================================= */
const catOptions = (type, sel) =>
  S.categories.filter((c) => c.type === type).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    .map((c) => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.icon)} ${esc(c.name)}</option>`).join('');
const accOptions = (sel) => S.accounts.map((a) => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
const swatches = (name, sel, list) => `<div class="swatches" data-swatch="${name}">${list.map((c) => {
  const bg = typeof c === 'number' ? sVar(c) : c;
  return `<button type="button" data-v="${c}" class="${String(c) === String(sel) ? 'on' : ''}" style="background:${bg}"></button>`;
}).join('')}</div>`;
function bindSwatches(root) {
  root.querySelectorAll('[data-swatch]').forEach((w) => w.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    w.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  }));
}
const swatchVal = (root, name) => root.querySelector(`[data-swatch="${name}"] button.on`)?.dataset.v;
const val = (root, sel) => root.querySelector(sel)?.value ?? '';

/* ---------- lançamento ---------- */
function openTxForm(opts = {}) {
  if (!S.accounts.length && !S.cards.length) { toast('Cadastre uma conta primeiro'); location.hash = '#/contas'; return; }
  const editing = opts.id ? byId('transactions', opts.id) : null;
  if (editing && editing.type === 'fatura') return openPayInvoice(editing.cardId, editing.invoiceMonth, editing);
  if (editing && (editing.type === 'aplicacao' || editing.type === 'resgate')) return openInvMove(editing.type, editing.investmentId, editing);

  const d = editing ? { ...editing } : {
    type: opts.type || 'despesa',
    amount: '',
    description: '',
    date: todayISO(),
    accountId: opts.accountId || S.accounts[0]?.id,
    toAccountId: S.accounts[1]?.id || S.accounts[0]?.id,
    cardId: opts.cardId || null,
    paid: true,
    rep: 'nao', count: 2, freq: 'mensal',
  };
  if (!editing && d.type === 'despesa' && d.cardId == null && !S.accounts.length) d.cardId = S.cards[0]?.id;
  if (!d.categoryId) d.categoryId = S.categories.find((c) => c.type === (d.type === 'receita' ? 'receita' : 'despesa'))?.id;

  const sh = openSheet('<div id="txf"></div>');
  const root = $('#txf', sh);

  const read = () => {
    if (!root.querySelector('[name=amount]')) return;
    d.amount = val(root, '[name=amount]');
    d.description = val(root, '[name=description]');
    d.date = val(root, '[name=date]') || todayISO();
    d.notes = val(root, '[name=notes]');
    if (root.querySelector('[name=categoryId]')) d.categoryId = val(root, '[name=categoryId]');
    const src = val(root, '[name=source]');
    if (src) { const [k, id] = src.split(':'); if (k === 'card') { d.cardId = id; } else { d.cardId = null; d.accountId = id; } }
    if (root.querySelector('[name=toAccountId]')) d.toAccountId = val(root, '[name=toAccountId]');
    if (root.querySelector('[name=paid]')) d.paid = root.querySelector('[name=paid]').checked;
    if (root.querySelector('[name=rep]')) d.rep = val(root, '[name=rep]');
    if (root.querySelector('[name=count]')) d.count = parseInt(val(root, '[name=count]'), 10) || 2;
    if (root.querySelector('[name=freq]')) d.freq = val(root, '[name=freq]');
  };

  const draw = () => {
    const isCard = d.type !== 'transferencia' && !!d.cardId;
    const isCredit = isCard && d.type === 'receita'; // estorno no cartão
    const catType = isCredit ? 'despesa' : d.type;
    if (d.type !== 'transferencia' && catById(d.categoryId)?.type !== catType) d.categoryId = S.categories.find((c) => c.type === catType)?.id;
    const titles = { despesa: 'Despesa', receita: 'Receita', transferencia: 'Transferência' };
    let sourceField = '';
    if (d.type === 'despesa') {
      sourceField = `<div class="field"><label>Pagar com</label><select name="source">
        ${S.accounts.length ? `<optgroup label="Contas">${S.accounts.map((a) => `<option value="acc:${a.id}" ${!d.cardId && a.id === d.accountId ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</optgroup>` : ''}
        ${S.cards.length ? `<optgroup label="Cartões de crédito">${S.cards.map((c) => `<option value="card:${c.id}" ${d.cardId === c.id ? 'selected' : ''}>💳 ${esc(c.name)}</option>`).join('')}</optgroup>` : ''}
      </select></div>`;
    } else if (d.type === 'receita') {
      sourceField = `<div class="field"><label>${isCredit ? 'Cartão (estorno)' : 'Conta'}</label><select name="source">
        <optgroup label="Contas">${S.accounts.map((a) => `<option value="acc:${a.id}" ${!d.cardId && a.id === d.accountId ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</optgroup>
        ${S.cards.length ? `<optgroup label="Estorno em cartão">${S.cards.map((c) => `<option value="card:${c.id}" ${d.cardId === c.id ? 'selected' : ''}>💳 ${esc(c.name)}</option>`).join('')}</optgroup>` : ''}
      </select></div>`;
    } else {
      sourceField = `<div class="field-row">
        <div class="field"><label>De</label><select name="source">${S.accounts.map((a) => `<option value="acc:${a.id}" ${a.id === d.accountId ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>
        <div class="field"><label>Para</label><select name="toAccountId">${accOptions(d.toAccountId)}</select></div></div>`;
    }
    let invoiceHint = '';
    if (isCard) {
      const c = cardById(d.cardId);
      if (c) invoiceHint = `<div class="muted small" style="margin:-4px 4px 0">${isCredit ? 'Crédito na fatura de' : 'Entra na fatura de'} <b>${monthLabel(invoiceKey(c, d.date || todayISO()))}</b>${d.rep === 'parcelar' ? ' (1ª parcela)' : ''}.</div>`;
    }
    let repField = '';
    if (!editing && !isCredit) {
      const opts = isCard
        ? [['nao', 'À vista'], ['parcelar', 'Parcelado'], ['fixa', 'Fixa todo mês (assinatura)']]
        : [['nao', 'Não repetir'], ['fixa', 'Fixa (repete sem fim)'], ['repetir', 'Repetir um número de vezes']];
      if (!opts.some(([k]) => k === d.rep)) d.rep = 'nao';
      const showCount = d.rep === 'parcelar' || d.rep === 'repetir';
      const showFreq = d.rep === 'repetir' || (d.rep === 'fixa' && !isCard);
      repField = `<div class="field"><label>Repetição</label><select name="rep">${opts.map(([k, l]) => `<option value="${k}" ${d.rep === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        ${showCount || showFreq ? `<div class="field-row">
          ${showCount ? `<div class="field"><label>${d.rep === 'parcelar' ? 'Nº de parcelas' : 'Quantas vezes'}</label><input name="count" type="number" inputmode="numeric" min="2" max="120" value="${d.count}"></div>` : ''}
          ${showFreq ? `<div class="field"><label>Frequência</label><select name="freq">${[['mensal', 'Mensal'], ['semanal', 'Semanal'], ['anual', 'Anual']].map(([k, l]) => `<option value="${k}" ${d.freq === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}
        </div>` : ''}`;
    }
    const paidLabel = d.type === 'receita' ? 'Recebido' : d.type === 'transferencia' ? 'Transferido' : 'Pago';
    const instInfo = editing?.installment ? `<div class="muted small" style="margin:0 4px">Parcela ${editing.installment.n} de ${editing.installment.total}. A alteração vale só para esta parcela.</div>` : '';
    const recInfo = editing?.recurrenceId || editing?.groupId && !editing?.installment ? `<div class="muted small" style="margin:0 4px">Lançamento repetido. A alteração vale só para este.</div>` : '';

    root.innerHTML = `
      <h2>${editing ? 'Editar ' + titles[d.type].toLowerCase() : 'Nova ' + titles[d.type].toLowerCase()}<button data-x="close">Fechar</button></h2>
      <div class="form">
        ${!editing ? `<div class="seg">${['despesa', 'receita', 'transferencia'].map((t) => `<button type="button" data-type="${t}" class="${d.type === t ? 'on t-' + t : ''}">${titles[t]}</button>`).join('')}</div>` : ''}
        <div class="field money"><label>${d.rep === 'parcelar' ? 'Valor total da compra' : 'Valor'}</label><input name="amount" inputmode="decimal" placeholder="0,00" value="${typeof d.amount === 'number' ? moneyInput(d.amount) : esc(d.amount)}" autocomplete="off"></div>
        <div class="field"><label>Descrição</label><input name="description" value="${esc(d.description)}" placeholder="${d.type === 'transferencia' ? 'Transferência' : 'Ex.: Almoço, Salário...'}"></div>
        ${d.type !== 'transferencia' ? `<div class="field"><label>Categoria</label><select name="categoryId">${catOptions(catType, d.categoryId)}</select></div>` : ''}
        ${sourceField}
        <div class="field"><label>${isCard && !isCredit ? 'Data da compra' : 'Data'}</label><input name="date" type="date" value="${d.date}"></div>
        ${invoiceHint}
        ${!isCard ? `<div class="field toggle-row"><span>${paidLabel}</span><label class="switch"><input type="checkbox" name="paid" ${d.paid ? 'checked' : ''}><i></i></label></div>` : ''}
        ${repField}
        ${instInfo}${recInfo}
        <div class="field"><label>Observação</label><input name="notes" value="${esc(d.notes || '')}" placeholder="Opcional"></div>
        <button class="btn" data-x="save">${editing ? 'Salvar alterações' : 'Adicionar'}</button>
        ${editing && isPendable(editing) && !editing.paid ? `<button class="btn secondary" data-x="ics">📅 Adicionar ao Calendário</button>` : ''}
        ${editing ? `<button class="btn danger" data-x="delete">Excluir lançamento</button>` : ''}
      </div>`;
  };

  draw();
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.type) {
      read();
      d.type = b.dataset.type;
      if (d.type !== 'despesa') d.cardId = null;
      if (!d.accountId) d.accountId = S.accounts[0]?.id;
      const cat = catById(d.categoryId);
      if (d.type !== 'transferencia' && (!cat || cat.type !== d.type)) d.categoryId = S.categories.find((c) => c.type === d.type)?.id;
      draw();
    } else if (b.dataset.x === 'close') closeSheet();
    else if (b.dataset.x === 'save') { read(); await saveTx(d, editing); }
    else if (b.dataset.x === 'delete') await deleteTx(editing);
    else if (b.dataset.x === 'ics') calendarForTx(editing);
  });
  root.addEventListener('change', (e) => {
    if (['source', 'rep', 'date'].includes(e.target.name)) { read(); draw(); }
  });
  if (!editing) setTimeout(() => root.querySelector('[name=amount]')?.focus(), 300);
}

async function saveTx(d, editing) {
  const amount = parseMoney(d.amount);
  if (amount <= 0) return toast('Informe um valor maior que zero');
  if (d.type === 'transferencia' && d.accountId === d.toAccountId) return toast('Escolha contas diferentes');
  if (d.type === 'transferencia') d.cardId = null;
  if (d.type === 'receita' && d.cardId) d.rep = 'nao';
  if (!d.cardId && !d.accountId) return toast('Escolha uma conta');

  const base = {
    type: d.type,
    description: (d.description || '').trim(),
    amount,
    date: d.date,
    categoryId: d.type === 'transferencia' ? null : d.categoryId || null,
    accountId: d.cardId ? null : d.accountId,
    toAccountId: d.type === 'transferencia' ? d.toAccountId : null,
    cardId: d.cardId || null,
    notes: (d.notes || '').trim(),
    paid: d.cardId ? true : !!d.paid,
  };
  const card = base.cardId ? cardById(base.cardId) : null;

  if (editing) {
    const t = { ...editing, ...base };
    if (card) {
      const changed = editing.cardId !== base.cardId || editing.date !== base.date || !editing.invoiceMonth;
      if (changed) t.invoiceMonth = invoiceKey(card, base.date);
    } else delete t.invoiceMonth;
    await save('transactions', t);
    closeSheet(); toast('Lançamento atualizado'); render();
    return;
  }

  const now = Date.now();
  const list = [];
  if (d.rep === 'parcelar' && card) {
    const n = Math.max(2, Math.min(120, d.count));
    const cents = Math.round(amount * 100);
    const per = Math.floor(cents / n), extra = cents - per * n;
    const groupId = uid();
    const firstK = invoiceKey(card, base.date);
    for (let i = 0; i < n; i++) {
      list.push({
        ...base, id: uid(), createdAt: now + i,
        amount: (per + (i === 0 ? extra : 0)) / 100,
        date: addMonthsDate(base.date, i),
        invoiceMonth: addMonthsYM(firstK, i),
        description: `${base.description || catById(base.categoryId)?.name || 'Compra'} (${i + 1}/${n})`,
        groupId, installment: { n: i + 1, total: n }, totalAmount: amount,
      });
    }
  } else if (d.rep === 'repetir') {
    const n = Math.max(2, Math.min(120, d.count));
    const groupId = uid();
    for (let i = 0; i < n; i++) {
      const date = addPeriod(base.date, i, d.freq);
      const t = { ...base, id: uid(), createdAt: now + i, date, groupId, paid: i === 0 ? base.paid : !!card,
        description: `${base.description || catById(base.categoryId)?.name || 'Lançamento'} (${i + 1}/${n})` };
      if (card) t.invoiceMonth = invoiceKey(card, date);
      list.push(t);
    }
  } else if (d.rep === 'fixa') {
    const rec = { id: uid(), tpl: { ...base }, start: base.date, freq: card ? 'mensal' : d.freq, next: 1, createdAt: now };
    delete rec.tpl.paid;
    const first = { ...base, id: uid(), createdAt: now, recurrenceId: rec.id, recIndex: 0 };
    if (card) first.invoiceMonth = invoiceKey(card, base.date);
    await save('recurrences', rec);
    list.push(first);
  } else {
    const t = { ...base, id: uid(), createdAt: now };
    if (card) t.invoiceMonth = invoiceKey(card, base.date);
    list.push(t);
  }
  await saveMany('transactions', list);
  await materialize(horizon());
  closeSheet();
  toast(list.length > 1 ? `${list.length} lançamentos criados` : 'Lançamento adicionado');
  render();
}

async function deleteTx(t) {
  if (!t) return;
  let ids = [t.id];
  if (t.recurrenceId) {
    const choice = await ask('Excluir lançamento fixo', 'Este lançamento se repete.', [
      { label: 'Excluir só este', value: 'one', cls: 'secondary' },
      { label: 'Excluir este e os próximos', value: 'next', cls: 'danger' },
    ]);
    if (!choice) return;
    if (choice === 'next') {
      const r = byId('recurrences', t.recurrenceId);
      ids = S.transactions.filter((x) => x.recurrenceId === t.recurrenceId && x.recIndex >= t.recIndex).map((x) => x.id);
      if (r) {
        if (t.recIndex === 0) await remove('recurrences', r.id);
        else { r.endIndex = t.recIndex; await save('recurrences', r); }
      }
    }
  } else if (t.groupId) {
    const label = t.installment ? 'parcelas' : 'repetições';
    const choice = await ask('Excluir lançamento', `Este lançamento faz parte de um grupo de ${label}.`, [
      { label: 'Excluir só este', value: 'one', cls: 'secondary' },
      { label: `Excluir este e os próximos`, value: 'next', cls: 'danger' },
      { label: `Excluir todas as ${label}`, value: 'all', cls: 'danger' },
    ]);
    if (!choice) return;
    const group = S.transactions.filter((x) => x.groupId === t.groupId);
    if (choice === 'all') ids = group.map((x) => x.id);
    if (choice === 'next') ids = group.filter((x) => x.date >= t.date).map((x) => x.id);
  } else {
    const ok = await ask('Excluir lançamento?', 'Essa ação não pode ser desfeita.', [{ label: 'Excluir', value: true, cls: 'danger' }]);
    if (!ok) return;
  }
  await remove('transactions', ids);
  closeSheet();
  toast(ids.length > 1 ? `${ids.length} lançamentos excluídos` : 'Lançamento excluído');
  render();
}

/* ---------- pagamento de fatura ---------- */
function openPayInvoice(cardId, K, editing) {
  const c = cardById(cardId);
  if (!c) return;
  const inv = invoice(c, K);
  const amount = editing ? editing.amount : inv.remaining;
  const sh = openSheet(`
    <h2>${editing ? 'Pagamento de fatura' : 'Pagar fatura'}<button data-x="close">Fechar</button></h2>
    <div class="muted small" style="margin:-8px 0 12px">${esc(c.name)} · fatura de ${monthLabel(K).toLowerCase()} · total ${fmt(inv.total)}</div>
    <div class="form">
      <div class="field money"><label>Valor pago</label><input name="amount" inputmode="decimal" value="${moneyInput(amount)}"></div>
      <div class="field toggle-row"><span>Descontar do saldo de uma conta</span><label class="switch"><input type="checkbox" name="fromAcc" ${!editing || editing.accountId ? 'checked' : ''}><i></i></label></div>
      <div class="field" data-accf><label>Pagar com a conta</label><select name="accountId">${accOptions(editing?.accountId || c.accountId || S.accounts[0]?.id)}</select></div>
      <div class="muted small" style="margin:-4px 4px 0">Desligue se a fatura já foi paga fora do app e o saldo da conta já está certo.</div>
      <div class="field"><label>Data do pagamento</label><input type="date" name="date" value="${editing?.date || todayISO()}"></div>
      <button class="btn" data-x="save">${editing ? 'Salvar' : 'Confirmar pagamento'}</button>
      ${editing ? '<button class="btn danger" data-x="delete">Excluir pagamento</button>' : ''}
    </div>`);
  const syncAcc = () => { sh.querySelector('[data-accf]').classList.toggle('hidden', !sh.querySelector('[name=fromAcc]').checked); };
  syncAcc();
  sh.querySelector('[name=fromAcc]').addEventListener('change', syncAcc);
  sh.addEventListener('click', async (e) => {
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'close') closeSheet();
    if (x === 'delete') return deleteTx(editing);
    if (x !== 'save') return;
    const v = parseMoney(val(sh, '[name=amount]'));
    if (v <= 0) return toast('Informe o valor');
    const t = {
      ...(editing || { id: uid(), createdAt: Date.now() }),
      type: 'fatura', cardId: c.id, invoiceMonth: K, amount: v, paid: true,
      accountId: sh.querySelector('[name=fromAcc]').checked ? val(sh, '[name=accountId]') : null, date: val(sh, '[name=date]') || todayISO(),
      description: `Fatura ${c.name}`,
    };
    await save('transactions', t);
    closeSheet(); toast('Pagamento registrado'); render();
  });
}

/* ---------- conta ---------- */
function openAccountForm(id) {
  const a = id ? accById(id) : null;
  const bal = a ? accBalance(a) : 0;
  const sh = openSheet(`
    <h2>${a ? 'Editar conta' : 'Nova conta'}<button data-x="close">Fechar</button></h2>
    <div class="form">
      <div class="field"><label>Nome</label><input name="name" value="${esc(a?.name || '')}" placeholder="Ex.: Banco, Carteira"></div>
      <div class="field"><label>Tipo</label><select name="type">${Object.entries(ACC_TYPES).map(([k, t]) => `<option value="${k}" ${a?.type === k ? 'selected' : ''}>${t.icon} ${t.name}</option>`).join('')}</select></div>
      <div class="field money"><label>${a ? 'Saldo atual' : 'Saldo inicial'}</label><input name="balance" inputmode="decimal" value="${moneyInput(bal)}"></div>
      ${a ? '<div class="muted small" style="margin:-4px 4px 0">Alterar o saldo atual ajusta o saldo inicial da conta, sem criar lançamento.</div>' : ''}
      <div class="field"><label>Cor</label>${swatches('color', a?.color || COLORS[0], COLORS)}</div>
      <button class="btn" data-x="save">Salvar</button>
      ${a ? `<button class="btn secondary" data-action="open-import" data-target="acc:${a.id}">📥 Importar extrato desta conta</button>` : ''}
      ${a ? '<button class="btn danger" data-x="delete">Excluir conta</button>' : ''}
    </div>`);
  bindSwatches(sh);
  sh.addEventListener('click', async (e) => {
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'close') closeSheet();
    if (x === 'save') {
      const name = val(sh, '[name=name]').trim();
      if (!name) return toast('Dê um nome para a conta');
      const desired = parseMoney(val(sh, '[name=balance]'));
      const acc = a ? { ...a } : { id: uid(), initial: 0, createdAt: Date.now() };
      acc.name = name; acc.type = val(sh, '[name=type]'); acc.color = swatchVal(sh, 'color') || COLORS[0];
      acc.initial = a ? round2((a.initial || 0) + (desired - bal)) : desired;
      await save('accounts', acc);
      closeSheet(); toast('Conta salva'); render();
    }
    if (x === 'delete') {
      const related = S.transactions.filter((t) => t.accountId === a.id || t.toAccountId === a.id);
      const ok = await ask('Excluir conta?', related.length ? `Os ${related.length} lançamentos desta conta também serão excluídos.` : 'Essa ação não pode ser desfeita.', [{ label: 'Excluir conta', value: true, cls: 'danger' }]);
      if (!ok) return;
      await remove('transactions', related.map((t) => t.id));
      const recs = S.recurrences.filter((r) => r.tpl.accountId === a.id || r.tpl.toAccountId === a.id).map((r) => r.id);
      if (recs.length) await remove('recurrences', recs);
      await remove('accounts', a.id);
      toast('Conta excluída'); render();
    }
  });
}

/* ---------- cartão ---------- */
function openCardForm(id) {
  const c = id ? cardById(id) : null;
  const sh = openSheet(`
    <h2>${c ? 'Editar cartão' : 'Novo cartão'}<button data-x="close">Fechar</button></h2>
    <div class="form">
      <div class="field"><label>Nome do cartão</label><input name="name" value="${esc(c?.name || '')}" placeholder="Ex.: Cartão Nubank"></div>
      <div class="field money"><label>Limite</label><input name="limit" inputmode="decimal" value="${moneyInput(c?.limit ?? '')}" placeholder="0,00"></div>
      <div class="field-row">
        <div class="field"><label>Dia do fechamento</label><input name="closingDay" type="number" inputmode="numeric" min="1" max="31" value="${c?.closingDay || 1}"></div>
        <div class="field"><label>Dia do vencimento</label><input name="dueDay" type="number" inputmode="numeric" min="1" max="31" value="${c?.dueDay || 10}"></div>
      </div>
      <div class="field"><label>Conta padrão para pagar a fatura</label><select name="accountId">${accOptions(c?.accountId || S.accounts[0]?.id)}</select></div>
      <div class="field"><label>Cor</label>${swatches('color', c?.color || COLORS[3], COLORS)}</div>
      <button class="btn" data-x="save">Salvar</button>
      ${c ? '<button class="btn danger" data-x="delete">Excluir cartão</button>' : ''}
    </div>`);
  bindSwatches(sh);
  sh.addEventListener('click', async (e) => {
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'close') closeSheet();
    if (x === 'save') {
      const name = val(sh, '[name=name]').trim();
      const closingDay = parseInt(val(sh, '[name=closingDay]'), 10);
      const dueDay = parseInt(val(sh, '[name=dueDay]'), 10);
      if (!name) return toast('Dê um nome para o cartão');
      if (!(closingDay >= 1 && closingDay <= 31 && dueDay >= 1 && dueDay <= 31)) return toast('Dias devem estar entre 1 e 31');
      const card = { ...(c || { id: uid(), createdAt: Date.now() }), name, closingDay, dueDay,
        limit: parseMoney(val(sh, '[name=limit]')), accountId: val(sh, '[name=accountId]'), color: swatchVal(sh, 'color') || COLORS[3] };
      await save('cards', card);
      closeSheet(); toast('Cartão salvo');
      if (!c) location.hash = `#/cartao/${card.id}`; else render();
    }
    if (x === 'delete') {
      const related = S.transactions.filter((t) => t.cardId === c.id);
      const ok = await ask('Excluir cartão?', related.length ? `As ${related.length} compras e pagamentos deste cartão também serão excluídos.` : 'Essa ação não pode ser desfeita.', [{ label: 'Excluir cartão', value: true, cls: 'danger' }]);
      if (!ok) return;
      await remove('transactions', related.map((t) => t.id));
      const recs = S.recurrences.filter((r) => r.tpl.cardId === c.id).map((r) => r.id);
      if (recs.length) await remove('recurrences', recs);
      await remove('cards', c.id);
      toast('Cartão excluído'); location.hash = '#/cartoes';
    }
  });
}

/* ---------- investimentos ---------- */
function openInvestmentForm(id) {
  const inv = id ? invById(id) : null;
  const sh = openSheet(`
    <h2>${inv ? 'Editar investimento' : 'Novo investimento'}<button data-x="close">Fechar</button></h2>
    <div class="form">
      <div class="field"><label>Nome</label><input name="name" value="${esc(inv?.name || '')}" placeholder="Ex.: CDB 110% CDI, PETR4, Tesouro Selic 2029"></div>
      <div class="field"><label>Tipo</label><select name="type">${INV_TYPES.map((t) => `<option value="${t.id}" ${inv?.type === t.id ? 'selected' : ''}>${t.icon} ${t.name}</option>`).join('')}</select></div>
      <div class="field"><label>Instituição</label><input name="institution" value="${esc(inv?.institution || '')}" placeholder="Ex.: corretora ou banco"></div>
      <div class="field"><label>Data</label><input type="date" name="date" value="${inv?.date || todayISO()}"></div>
      ${!inv ? `
      <div class="field money"><label>Aplicação inicial (opcional)</label><input name="amount" inputmode="decimal" placeholder="0,00"></div>
      ${S.accounts.length ? `<div class="field"><label>Sair da conta</label><select name="accountId">${accOptions(S.accounts[0]?.id)}</select></div>` : ''}` : ''}
      <div class="field"><label>Observações</label><input name="notes" value="${esc(inv?.notes || '')}" placeholder="Opcional"></div>
      <button class="btn" data-x="save">Salvar</button>
      ${inv ? '<button class="btn danger" data-x="delete">Excluir investimento</button>' : ''}
    </div>`);
  sh.addEventListener('click', async (e) => {
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'close') closeSheet();
    if (x === 'save') {
      const name = val(sh, '[name=name]').trim();
      if (!name) return toast('Dê um nome para o investimento');
      const item = { ...(inv || { id: uid(), createdAt: Date.now(), history: [] }), name, type: val(sh, '[name=type]'),
        institution: val(sh, '[name=institution]').trim(), date: val(sh, '[name=date]') || todayISO(), notes: val(sh, '[name=notes]').trim() };
      await save('investments', item);
      if (!inv) {
        const amount = parseMoney(val(sh, '[name=amount]'));
        const accountId = val(sh, '[name=accountId]');
        if (amount > 0 && accountId) {
          await save('transactions', { id: uid(), createdAt: Date.now(), type: 'aplicacao', investmentId: item.id, accountId, amount, date: item.date, paid: true, description: '' });
        }
      }
      closeSheet(); toast('Investimento salvo');
      if (!inv) location.hash = `#/investimento/${item.id}`; else render();
    }
    if (x === 'delete') {
      const moves = invMoves(inv);
      const choice = await ask('Excluir investimento?', moves.length ? 'O que fazer com as aplicações e resgates registrados?' : 'Essa ação não pode ser desfeita.',
        moves.length ? [
          { label: 'Excluir e desfazer movimentações', value: 'undo', cls: 'danger' },
          { label: 'Excluir e manter o histórico nas contas', value: 'keep', cls: 'secondary' },
        ] : [{ label: 'Excluir', value: 'undo', cls: 'danger' }]);
      if (!choice) return;
      if (choice === 'undo') await remove('transactions', moves.map((m) => m.id));
      await remove('investments', inv.id);
      toast('Investimento excluído'); location.hash = '#/investimentos';
    }
  });
}

function openInvMove(kind, invId, editing) {
  if (!S.investments.length) { toast('Cadastre um investimento primeiro'); return openInvestmentForm(); }
  if (!S.accounts.length) return toast('Cadastre uma conta primeiro');
  let k = editing ? editing.type : kind || 'aplicacao';
  const sh = openSheet('<div id="imf"></div>');
  const root = $('#imf', sh);
  const draw = (keep = {}) => {
    const sel = keep.inv || invId || editing?.investmentId || S.investments[0].id;
    const cur = invById(sel);
    const st = cur ? invStats(cur) : null;
    root.innerHTML = `
      <h2>${editing ? 'Editar movimentação' : k === 'aplicacao' ? 'Nova aplicação' : 'Novo resgate'}<button data-x="close">Fechar</button></h2>
      <div class="form">
        ${!editing ? `<div class="seg"><button data-k="aplicacao" class="${k === 'aplicacao' ? 'on' : ''}">Aplicar</button><button data-k="resgate" class="${k === 'resgate' ? 'on' : ''}">Resgatar</button></div>` : ''}
        <div class="field"><label>Investimento</label><select name="inv">${S.investments.map((i) => `<option value="${i.id}" ${i.id === sel ? 'selected' : ''}>${invType(i.type).icon} ${esc(i.name)}</option>`).join('')}</select></div>
        ${st ? `<div class="muted small" style="margin:-4px 4px 0">Valor atual: ${fmt(st.current)}</div>` : ''}
        <div class="field money"><label>Valor</label><input name="amount" inputmode="decimal" placeholder="0,00" value="${keep.amount ?? (editing ? moneyInput(editing.amount) : '')}"></div>
        <div class="field"><label>${k === 'aplicacao' ? 'Tirar da conta' : 'Devolver para a conta'}</label><select name="accountId">${accOptions(keep.acc || editing?.accountId || S.accounts[0].id)}</select></div>
        <div class="field"><label>Data</label><input type="date" name="date" value="${keep.date || editing?.date || todayISO()}"></div>
        <button class="btn" data-x="save">${editing ? 'Salvar' : k === 'aplicacao' ? 'Aplicar' : 'Resgatar'}</button>
        ${editing ? '<button class="btn danger" data-x="delete">Excluir movimentação</button>' : ''}
      </div>`;
  };
  const keep = () => ({ inv: val(root, '[name=inv]'), amount: val(root, '[name=amount]'), acc: val(root, '[name=accountId]'), date: val(root, '[name=date]') });
  draw();
  root.addEventListener('change', (e) => { if (e.target.name === 'inv') draw(keep()); });
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.k) { const kp = keep(); k = b.dataset.k; draw(kp); return; }
    const x = b.dataset.x;
    if (x === 'close') closeSheet();
    if (x === 'delete') return deleteTx(editing);
    if (x !== 'save') return;
    const amount = parseMoney(val(root, '[name=amount]'));
    if (amount <= 0) return toast('Informe um valor maior que zero');
    const investmentId = val(root, '[name=inv]');
    if (k === 'resgate' && !editing) {
      const st = invStats(invById(investmentId));
      if (amount > st.current + 0.001) {
        const ok = await ask('Resgate maior que o valor atual', `O valor atual registrado é ${fmt(st.current)}. Deseja continuar?`, [{ label: 'Continuar', value: true }]);
        if (!ok) return;
      }
    }
    const t = {
      ...(editing || { id: uid(), createdAt: Date.now() }),
      type: k, investmentId, amount, accountId: val(root, '[name=accountId]'),
      date: val(root, '[name=date]') || todayISO(), paid: true, description: '',
    };
    await save('transactions', t);
    closeSheet(); toast(k === 'aplicacao' ? 'Aplicação registrada' : 'Resgate registrado'); render();
  });
}

function openUpdateValue(id) {
  const inv = invById(id);
  const st = invStats(inv);
  const sh = openSheet(`
    <h2>Atualizar valor<button data-x="close">Fechar</button></h2>
    <div class="muted small" style="margin:-8px 0 12px">${esc(inv.name)} · informe quanto o investimento vale hoje (veja no app do banco ou corretora).</div>
    <div class="form">
      <div class="field money"><label>Valor atual</label><input name="value" inputmode="decimal" value="${moneyInput(st.current)}"></div>
      <div class="field"><label>Data da consulta</label><input type="date" name="date" value="${todayISO()}"></div>
      <button class="btn" data-x="save">Salvar valor</button>
    </div>`);
  sh.addEventListener('click', async (e) => {
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'close') closeSheet();
    if (x !== 'save') return;
    const value = parseMoney(val(sh, '[name=value]'));
    if (value < 0) return toast('Valor inválido');
    const date = val(sh, '[name=date]') || todayISO();
    const at = Date.now();
    const item = { ...inv, value, valueAt: at, valueDate: date, history: [...(inv.history || []), { date, value, at }] };
    await save('investments', item);
    closeSheet(); toast('Valor atualizado'); render();
  });
}

/* ---------- orçamento ---------- */
function openBudgetForm(id) {
  const b = id ? byId('budgets', id) : null;
  const used = new Set(S.budgets.map((x) => x.categoryId));
  const cats = S.categories.filter((c) => c.type === 'despesa' && (!used.has(c.id) || c.id === b?.categoryId));
  if (!cats.length) return toast('Todas as categorias já têm orçamento');
  const sh = openSheet(`
    <h2>${b ? 'Editar orçamento' : 'Novo orçamento'}<button data-x="close">Fechar</button></h2>
    <div class="form">
      <div class="field"><label>Categoria</label><select name="categoryId">${cats.map((c) => `<option value="${c.id}" ${c.id === b?.categoryId ? 'selected' : ''}>${esc(c.icon)} ${esc(c.name)}</option>`).join('')}</select></div>
      <div class="field money"><label>Limite mensal</label><input name="amount" inputmode="decimal" placeholder="0,00" value="${moneyInput(b?.amount ?? '')}"></div>
      <button class="btn" data-x="save">Salvar</button>
      ${b ? '<button class="btn danger" data-x="delete">Excluir orçamento</button>' : ''}
    </div>`);
  sh.addEventListener('click', async (e) => {
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'close') closeSheet();
    if (x === 'save') {
      const amount = parseMoney(val(sh, '[name=amount]'));
      if (amount <= 0) return toast('Informe o limite');
      await save('budgets', { ...(b || { id: uid() }), categoryId: val(sh, '[name=categoryId]'), amount });
      closeSheet(); toast('Orçamento salvo'); render();
    }
    if (x === 'delete') { await remove('budgets', b.id); closeSheet(); toast('Orçamento excluído'); render(); }
  });
}

/* ---------- metas ---------- */
function openGoalForm(id) {
  const g = id ? byId('goals', id) : null;
  const icons = ['🎯', '✈️', '🏠', '🚗', '🛟', '🎓', '💍', '👶', '💻', '🏖️', '🎁', '💰'];
  const sh = openSheet(`
    <h2>${g ? 'Editar meta' : 'Nova meta'}<button data-x="close">Fechar</button></h2>
    <div class="form">
      <div class="field"><label>Nome da meta</label><input name="name" value="${esc(g?.name || '')}" placeholder="Ex.: Reserva de emergência"></div>
      <div class="field money"><label>Valor objetivo</label><input name="target" inputmode="decimal" placeholder="0,00" value="${moneyInput(g?.target ?? '')}"></div>
      ${!g ? '<div class="field"><label>Já tenho guardado</label><input name="saved" inputmode="decimal" placeholder="0,00"></div>' : ''}
      <div class="field"><label>Data limite (opcional)</label><input type="date" name="deadline" value="${g?.deadline || ''}"></div>
      <div class="field"><label>Ícone</label><div class="emoji-grid" data-emoji>${icons.map((i) => `<button type="button" data-v="${i}" class="${(g?.icon || '🎯') === i ? 'on' : ''}">${i}</button>`).join('')}</div></div>
      <div class="field"><label>Cor</label>${swatches('color', g?.color || 3, [1, 2, 3, 4, 5, 6, 7, 8])}</div>
      <button class="btn" data-x="save">Salvar</button>
      ${g ? '<button class="btn danger" data-x="delete">Excluir meta</button>' : ''}
    </div>`);
  bindSwatches(sh);
  sh.querySelector('[data-emoji]').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    sh.querySelectorAll('[data-emoji] button').forEach((x) => x.classList.toggle('on', x === b));
  });
  sh.addEventListener('click', async (e) => {
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'close') closeSheet();
    if (x === 'save') {
      const name = val(sh, '[name=name]').trim();
      const target = parseMoney(val(sh, '[name=target]'));
      if (!name) return toast('Dê um nome para a meta');
      if (target <= 0) return toast('Informe o valor objetivo');
      const goal = { ...(g || { id: uid(), saved: parseMoney(val(sh, '[name=saved]')), history: [], createdAt: Date.now() }),
        name, target, deadline: val(sh, '[name=deadline]') || null,
        icon: sh.querySelector('[data-emoji] .on')?.dataset.v || '🎯', color: Number(swatchVal(sh, 'color') || 3) };
      await save('goals', goal);
      closeSheet(); toast('Meta salva'); render();
    }
    if (x === 'delete') {
      const ok = await ask('Excluir meta?', 'Essa ação não pode ser desfeita.', [{ label: 'Excluir meta', value: true, cls: 'danger' }]);
      if (!ok) return;
      await remove('goals', g.id); toast('Meta excluída'); render();
    }
  });
}
async function goalMenu(id) {
  const g = byId('goals', id);
  const choice = await ask(g.name, `${fmt(g.saved)} de ${fmt(g.target)}`, [
    { label: '➕ Guardar dinheiro', value: 'in' },
    { label: '➖ Retirar dinheiro', value: 'out', cls: 'secondary' },
    { label: '✏️ Editar meta', value: 'edit', cls: 'secondary' },
  ]);
  if (choice === 'edit') return openGoalForm(id);
  if (!choice) return;
  const sh = openSheet(`
    <h2>${choice === 'in' ? 'Guardar na meta' : 'Retirar da meta'}<button data-x="close">Fechar</button></h2>
    <div class="form">
      <div class="field money"><label>Valor</label><input name="amount" inputmode="decimal" placeholder="0,00"></div>
      <button class="btn" data-x="save">Confirmar</button>
    </div>`);
  setTimeout(() => sh.querySelector('[name=amount]')?.focus(), 300);
  sh.addEventListener('click', async (e) => {
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'close') closeSheet();
    if (x !== 'save') return;
    const v = parseMoney(val(sh, '[name=amount]'));
    if (v <= 0) return toast('Informe o valor');
    const delta = choice === 'in' ? v : -v;
    const goal = { ...g, saved: round2(Math.max(0, g.saved + delta)), history: [...(g.history || []), { date: todayISO(), amount: delta }] };
    await save('goals', goal);
    closeSheet(); toast(choice === 'in' ? 'Valor guardado 💪' : 'Valor retirado'); render();
  });
}

/* ---------- categoria ---------- */
function openCategoryForm(id) {
  const c = id ? catById(id) : null;
  const type = c?.type || UI.catType;
  const sh = openSheet(`
    <h2>${c ? 'Editar categoria' : 'Nova categoria'}<button data-x="close">Fechar</button></h2>
    <div class="form">
      <div class="field"><label>Nome</label><input name="name" value="${esc(c?.name || '')}"></div>
      ${!c ? `<div class="field"><label>Tipo</label><select name="type"><option value="despesa" ${type === 'despesa' ? 'selected' : ''}>Despesa</option><option value="receita" ${type === 'receita' ? 'selected' : ''}>Receita</option></select></div>` : ''}
      <div class="field"><label>Ícone</label><div class="emoji-grid" data-emoji>${EMOJIS.map((i) => `<button type="button" data-v="${i}" class="${(c?.icon || '📦') === i ? 'on' : ''}">${i}</button>`).join('')}</div></div>
      <div class="field"><label>Cor</label>${swatches('color', c?.color || 1, [1, 2, 3, 4, 5, 6, 7, 8])}</div>
      <button class="btn" data-x="save">Salvar</button>
      ${c ? '<button class="btn danger" data-x="delete">Excluir categoria</button>' : ''}
    </div>`);
  bindSwatches(sh);
  sh.querySelector('[data-emoji]').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    sh.querySelectorAll('[data-emoji] button').forEach((x) => x.classList.toggle('on', x === b));
  });
  sh.addEventListener('click', async (e) => {
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'close') closeSheet();
    if (x === 'save') {
      const name = val(sh, '[name=name]').trim();
      if (!name) return toast('Dê um nome para a categoria');
      await save('categories', { ...(c || { id: uid(), type: val(sh, '[name=type]') }), name,
        icon: sh.querySelector('[data-emoji] .on')?.dataset.v || '📦', color: Number(swatchVal(sh, 'color') || 1) });
      closeSheet(); toast('Categoria salva'); render();
    }
    if (x === 'delete') {
      const n = S.transactions.filter((t) => t.categoryId === c.id).length;
      const ok = await ask('Excluir categoria?', n ? `${n} lançamentos ficarão "Sem categoria".` : '', [{ label: 'Excluir', value: true, cls: 'danger' }]);
      if (!ok) return;
      const changed = S.transactions.filter((t) => t.categoryId === c.id).map((t) => ({ ...t, categoryId: null }));
      if (changed.length) await saveMany('transactions', changed);
      const bud = S.budgets.filter((b) => b.categoryId === c.id).map((b) => b.id);
      if (bud.length) await remove('budgets', bud);
      await remove('categories', c.id);
      toast('Categoria excluída'); render();
    }
  });
}

/* ---------- menu do + ---------- */
function openPlusMenu() {
  const sh = openSheet(`
    <h2>Adicionar<button data-x="close">Fechar</button></h2>
    <div class="actions-grid">
      <button data-p="despesa"><span class="a-ic" style="background:var(--neg-bg)">💸</span>Despesa</button>
      <button data-p="receita"><span class="a-ic" style="background:var(--pos-bg)">💵</span>Receita</button>
      <button data-p="transferencia"><span class="a-ic" style="background:var(--surface-2)">🔁</span>Transferência</button>
      <button data-p="cartao"><span class="a-ic" style="background:var(--surface-2)">💳</span>Compra no cartão</button>
      <button data-p="aplicacao"><span class="a-ic" style="background:var(--surface-2)">📈</span>Aplicar</button>
      <button data-p="resgate"><span class="a-ic" style="background:var(--surface-2)">💰</span>Resgatar</button>
    </div>
    <div style="margin-top:12px"><button class="btn secondary" data-p="importar">📥 Importar extrato ou fatura</button></div>`);
  sh.addEventListener('click', (e) => {
    if (e.target.closest('[data-x]')) return closeSheet();
    const p = e.target.closest('[data-p]')?.dataset.p;
    if (!p) return;
    if (p === 'cartao') {
      if (!S.cards.length) { closeSheet(); toast('Cadastre um cartão primeiro'); return openCardForm(); }
      return openTxForm({ type: 'despesa', cardId: S.cards[0].id });
    }
    if (p === 'aplicacao' || p === 'resgate') return openInvMove(p);
    if (p === 'importar') { closeSheet(); return startImport(); }
    if (p === 'transferencia' && S.accounts.length < 2) { toast('Você precisa de pelo menos 2 contas'); return openAccountForm(); }
    openTxForm({ type: p });
  });
}

/* =========================================================
   Backup
   ========================================================= */
async function exportBackup() {
  const data = {};
  for (const s of STORES) data[s] = S[s];
  const payload = { app: 'MJ Cashflow', format: 'mj-cashflow-backup', version: 2, exportedAt: new Date().toISOString(), data };
  const json = JSON.stringify(payload, null, 2);
  const name = `mj-cashflow-backup-${todayISO()}.json`;
  const file = new File([json], name, { type: 'application/json' });
  const touch = matchMedia('(pointer: coarse)').matches;
  try {
    if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Backup MJ Cashflow' });
    } else {
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    await setPref('lastBackup', Date.now());
    toast('Backup exportado');
    render();
  } catch (e) {
    if (e.name !== 'AbortError') toast('Não foi possível exportar: ' + e.message);
  }
}
async function importBackup(e) {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  let payload;
  try { payload = JSON.parse(await file.text()); } catch { return toast('Arquivo inválido'); }
  const data = payload?.data;
  if (payload?.format !== 'mj-cashflow-backup' || !data || typeof data !== 'object') return toast('Este arquivo não é um backup do MJ Cashflow');
  const when = payload.exportedAt ? new Date(payload.exportedAt).toLocaleString('pt-BR') : 'data desconhecida';
  const ok = await ask('Restaurar backup?', `Backup de ${when}. Todos os dados atuais deste aparelho serão substituídos.`, [{ label: 'Restaurar', value: true, cls: 'danger' }]);
  if (!ok) return;
  const clean = {};
  for (const s of STORES) clean[s] = Array.isArray(data[s]) ? data[s].filter((x) => x && x.id) : [];
  await DB.replaceAll(clean);
  Object.assign(S, await DB.loadAll());
  await materialize(horizon());
  applyHide();
  toast('Backup restaurado ✅');
  render();
}
async function wipeAll() {
  const ok = await ask('Apagar todos os dados?', 'Contas, lançamentos, cartões, investimentos, metas e orçamentos serão apagados deste aparelho. Faça um backup antes.', [{ label: 'Apagar tudo', value: true, cls: 'danger' }]);
  if (!ok) return;
  const ok2 = await ask('Tem certeza?', 'Essa ação não pode ser desfeita.', [{ label: 'Sim, apagar tudo', value: true, cls: 'danger' }]);
  if (!ok2) return;
  await DB.replaceAll({});
  Object.assign(S, await DB.loadAll());
  await seed();
  toast('Dados apagados');
  location.hash = '#/';
  render();
}

/* =========================================================
   Roteamento e eventos
   ========================================================= */
const ROUTES = {
  '': viewHome, inicio: viewHome, lancamentos: viewTransactions, cartoes: viewCards, cartao: viewCard,
  mais: viewMore, contas: viewAccounts, investimentos: viewInvestments, investimento: viewInvestment,
  orcamentos: viewBudgets, metas: viewGoals, relatorios: viewReports, categorias: viewCategories, backup: viewBackup,
};
// Telas e ações extras (registradas por features.js)
const registerView = (name, fn) => { ROUTES[name] = fn; };
const TAB_OF = { '': 'home', inicio: 'home', lancamentos: 'tx', cartoes: 'cards', cartao: 'cards' };

function parseRoute() {
  const [name = '', param] = location.hash.replace(/^#\/?/, '').split('/');
  return { name: ROUTES[name] ? name : '', param };
}

function render() {
  const r = parseRoute();
  const v = ROUTES[r.name](r.param);
  const key = location.hash;
  const scroll = key === UI.lastRoute ? window.scrollY : 0;
  $('#app').innerHTML = `
    <header class="topbar">
      ${v.back ? `<a class="icon-btn" href="${v.back}" aria-label="Voltar">${IC.back}</a>` : ''}
      <h1>${esc(v.title)}</h1>
      ${v.right || ''}
    </header>
    <main class="page">${v.html}</main>`;
  const tab = TAB_OF[r.name] || 'more';
  $$('.tabbar [data-tab]').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  v.after?.();
  if (typeof updateBadge === 'function') updateBadge();
  window.scrollTo(0, scroll);
  UI.lastRoute = key;
}

function applyHide() { document.body.classList.toggle('blur-money', !!prefs().hide); }

const ACTIONS = {
  plus: () => openPlusMenu(),
  'toggle-hide': async () => { await setPref('hide', !prefs().hide); applyHide(); render(); },
  month: async (d) => { UI.month = addMonthsYM(UI.month, Number(d.d)); await materialize(horizon()); render(); },
  filter: (d) => { UI.filter = d.f; render(); },
  'show-pending': () => { UI.filter = 'pendentes'; UI.month = curYM(); },
  'toggle-paid': async (d) => {
    const t = byId('transactions', d.id);
    await save('transactions', { ...t, paid: !t.paid });
    toast(!t.paid ? (t.type === 'receita' ? 'Marcado como recebido' : 'Marcado como pago') : 'Marcado como pendente');
    render();
  },
  'new-tx': (d) => openTxForm({ type: d.type, cardId: d.card }),
  'edit-tx': (d) => openTxForm({ id: d.id }),
  'new-account': () => openAccountForm(),
  'edit-account': (d) => openAccountForm(d.id),
  'new-card': () => openCardForm(),
  'edit-card': (d) => openCardForm(d.id),
  'card-month': (d) => { const c = cardById(d.id); UI.cardMonth[d.id] = addMonthsYM(UI.cardMonth[d.id] || currentInvoiceKey(c), Number(d.d)); render(); },
  'pay-invoice': (d) => openPayInvoice(d.id, d.k),
  'new-investment': () => openInvestmentForm(),
  'edit-investment': (d) => openInvestmentForm(d.id),
  'inv-move': (d) => openInvMove(d.kind, d.id),
  'update-value': (d) => openUpdateValue(d.id),
  'new-budget': () => openBudgetForm(),
  'edit-budget': (d) => openBudgetForm(d.id),
  'new-goal': () => openGoalForm(),
  'goal-menu': (d) => goalMenu(d.id),
  'report-type': (d) => { UI.reportType = d.t; render(); },
  'cat-type': (d) => { UI.catType = d.t; render(); },
  'new-category': () => openCategoryForm(),
  'edit-category': (d) => openCategoryForm(d.id),
  export: () => exportBackup(),
  import: () => $('#import-file')?.click(),
  wipe: () => wipeAll(),
  'donut-sel': (d) => {
    const info = donutChart.data[d.chart];
    const svgEl = document.getElementById(d.chart);
    if (!info || !svgEl) return;
    const i = Number(d.i);
    const already = svgEl.querySelector(`.seg-arc.sel[data-i="${i}"]`);
    svgEl.querySelectorAll('.seg-arc').forEach((a) => a.classList.toggle('sel', !already && Number(a.dataset.i) === i));
    svgEl.classList.toggle('dim', !already);
    const s = info.segs[i];
    svgEl.querySelector('[data-role=l]').textContent = already ? info.centerLabel : s.label.length > 18 ? s.label.slice(0, 17) + '…' : s.label;
    svgEl.querySelector('[data-role=v]').textContent = already ? fmt(info.total) : fmt(s.value);
  },
  'bar-sel': (d) => {
    const m = barsChart.data[Number(d.i)];
    $('#bar-tip').innerHTML = `<b>${monthLabel(m.ym)}</b> · Receitas ${money(m.inc)} · Despesas ${money(m.exp)}`;
  },
};

document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (go) { location.hash = go.dataset.go; return; }
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const fn = ACTIONS[el.dataset.action];
  if (!fn) return;
  if (el.tagName !== 'A' || el.dataset.action !== 'show-pending') e.preventDefault();
  fn(el.dataset, el);
});
window.addEventListener('hashchange', () => { closeSheet(); render(); });

/* =========================================================
   Inicialização
   ========================================================= */
async function seed() {
  if (!S.categories.length) {
    await saveMany('categories', DEFAULT_CATS.map(([type, name, icon, color]) => ({ id: uid(), type, name, icon, color })));
  }
  if (!S.accounts.length && !prefs().seeded) {
    await save('accounts', { id: uid(), name: 'Conta principal', type: 'corrente', color: COLORS[0], initial: 0, createdAt: Date.now() });
  }
  if (!prefs().seeded) await setPref('seeded', true);
}

async function init() {
  try {
    await DB.open();
    Object.assign(S, await DB.loadAll());
    await seed();
    await materialize(horizon());
  } catch (err) {
    $('#app').innerHTML = `<div class="page"><div class="card" style="margin-top:40px">Não foi possível abrir o banco de dados deste aparelho.<br><small class="muted">${esc(err?.message || err)}</small></div></div>`;
    return;
  }
  applyHide();
  render();
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
document.addEventListener('DOMContentLoaded', init);
