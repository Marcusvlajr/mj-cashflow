/* MJ Cashflow — importação de extratos, avisos de vencimento e calendário */
'use strict';

/* =========================================================
   Avisos de vencimento
   ========================================================= */
function dueItems(days = 3) {
  const today = todayISO(), lim = addDays(today, days);
  const st = (d) => (d < today ? 'late' : d === today ? 'today' : 'soon');
  const out = [];
  for (const t of S.transactions) {
    if (t.type !== 'despesa' || !isPendable(t) || t.paid || t.date > lim) continue;
    out.push({ kind: 'tx', id: t.id, title: txMeta(t).title, amount: t.amount, date: t.date, status: st(t.date) });
  }
  for (const c of S.cards) {
    for (let i = -24; i <= 2; i++) {
      const K = addMonthsYM(curYM(), i);
      const inv = invoice(c, K);
      if (inv.remaining < 0.01 || inv.due > lim) continue;
      out.push({ kind: 'inv', cardId: c.id, K, title: `Fatura ${c.name}`, amount: inv.remaining, date: inv.due, status: st(inv.due) });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

function dueLabel(i) {
  const n = Math.round((new Date(i.date + 'T12:00:00') - new Date(todayISO() + 'T12:00:00')) / 864e5);
  if (n < 0) return `Atrasada há ${-n} dia${n === -1 ? '' : 's'} · ${fmtDate(i.date)}`;
  if (n === 0) return 'Vence hoje';
  if (n === 1) return `Vence amanhã · ${fmtDate(i.date)}`;
  return `Vence em ${n} dias · ${fmtDate(i.date)}`;
}

function alertsBanner() {
  const items = dueItems();
  if (!items.length) return '';
  const late = items.filter((i) => i.status === 'late').length;
  const today = items.filter((i) => i.status === 'today').length;
  const soon = items.length - late - today;
  const parts = [
    late && `<span class="badge neg">${late} atrasada${late > 1 ? 's' : ''}</span>`,
    today && `<span class="badge warn">${today} hoje</span>`,
    soon && `<span class="badge neutral">${soon} nos próximos 3 dias</span>`,
  ].filter(Boolean).join(' ');
  const showAll = UI.alertsAll || items.length <= 5;
  const list = showAll ? items : items.slice(0, 5);
  const canBadge = 'setAppBadge' in navigator && 'Notification' in window && Notification.permission === 'default';
  return `
    <div class="alerts ${late ? 'has-late' : ''}">
      <div class="alerts-head"><b>🔔 Vencimentos</b><span>${parts}</span></div>
      ${list.map((i) => `
        <div class="alert-row ${i.status}">
          <span class="al-dot"></span>
          <div class="grow">
            <div class="title">${esc(i.title)}</div>
            <div class="sub">${dueLabel(i)}</div>
          </div>
          <div class="al-right">
            <b class="num">${money(i.amount)}</b>
            <div class="al-btns">
              <button class="al-cal" data-action="ics-alert" data-kind="${i.kind}" data-id="${i.id || ''}" data-card="${i.cardId || ''}" data-k="${i.K || ''}" aria-label="Adicionar ao Calendário">📅</button>
              <button class="al-paid" data-action="alert-paid" data-kind="${i.kind}" data-id="${i.id || ''}" data-card="${i.cardId || ''}" data-k="${i.K || ''}">Paguei</button>
            </div>
          </div>
        </div>`).join('')}
      ${!showAll ? `<button class="al-more" data-action="alerts-all">Ver todos (${items.length})</button>` : ''}
      ${canBadge ? `<button class="al-more" data-action="badge-setup">🔴 Mostrar o número no ícone do app</button>` : ''}
    </div>`;
}

function updateBadge() {
  if (!('setAppBadge' in navigator)) return;
  const n = dueItems(0).filter((i) => i.status !== 'soon').length;
  try {
    const p = n ? navigator.setAppBadge(n) : navigator.clearAppBadge();
    p?.catch?.(() => {});
  } catch { /* sem suporte */ }
}

function badgeSetup() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const supported = 'setAppBadge' in navigator;
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  let msg, canAsk = false;
  if (!supported) msg = 'Este navegador não permite número no ícone. No iPhone funciona com iOS 16.4 ou mais novo, com o MJ Cashflow aberto pelo ícone da Tela de Início.';
  else if (perm === 'granted') msg = 'Ativado! O ícone mostra quantas contas estão atrasadas ou vencem hoje. O número é atualizado sempre que você abre o app.';
  else if (perm === 'denied') msg = 'A permissão foi negada. Para liberar: Ajustes do iPhone → Notificações → MJ Cashflow → Permitir Notificações.';
  else if (perm === 'unsupported' && !standalone) msg = 'Abra o MJ Cashflow pelo ícone da Tela de Início para ativar o número no ícone.';
  else { msg = 'O iPhone pede a permissão de notificações para mostrar o número no ícone. O app não envia notificações, só usa o número.'; canAsk = true; }
  const sh = openSheet(`
    <h2>Número no ícone<button data-x="close">Fechar</button></h2>
    <p class="muted" style="margin:-6px 0 16px">${msg}</p>
    <div class="form">${canAsk ? '<button class="btn" data-x="ask">Permitir</button>' : ''}<button class="btn secondary" data-x="close">OK</button></div>`);
  sh.addEventListener('click', async (e) => {
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'close') closeSheet();
    if (x === 'ask') {
      try {
        const r = await Notification.requestPermission();
        closeSheet();
        updateBadge();
        toast(r === 'granted' ? 'Número no ícone ativado' : 'Permissão não concedida');
        render();
      } catch { toast('Não foi possível pedir a permissão'); }
    }
  });
}

/* =========================================================
   Calendário (.ics)
   ========================================================= */
function icsEscape(s) {
  return String(s ?? '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
}
function icsFold(line) {
  const enc = new TextEncoder();
  let out = '', n = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (n + b > 74) { out += '\r\n '; n = 1; }
    out += ch; n += b;
  }
  return out;
}
function buildICS(events) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MJ Cashflow//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:MJ Cashflow'];
  for (const e of events) {
    const d = e.date.replace(/-/g, '');
    L.push('BEGIN:VEVENT', `UID:${e.uid}@mj-cashflow`, `DTSTAMP:${stamp}`,
      `DTSTART:${d}T090000`, `DTEND:${d}T093000`,
      `SUMMARY:${icsEscape(e.title)}`, `DESCRIPTION:${icsEscape(e.desc)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(e.title)}`, 'TRIGGER:PT0S', 'END:VALARM',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape('Amanhã: ' + e.title)}`, 'TRIGGER:-P1D', 'END:VALARM',
      'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(icsFold).join('\r\n') + '\r\n';
}
const txEvent = (t) => {
  const m = txMeta(t);
  return { uid: `tx-${t.id}`, date: t.date, title: `Vencimento: ${m.title} (${fmt(t.amount)})`, desc: `${m.sub}\nLembrete do MJ Cashflow.` };
};
const invEvent = (c, K) => {
  const inv = invoice(c, K);
  const v = inv.remaining > 0 ? inv.remaining : inv.total;
  return { uid: `inv-${c.id}-${K}`, date: inv.due, title: `Vencimento: Fatura ${c.name} (${fmt(v)})`, desc: `Fatura de ${monthLabel(K).toLowerCase()} · fechamento ${fmtDate(inv.close)}.\nLembrete do MJ Cashflow.` };
};

function downloadFile(name, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function deliverICS(name, events) {
  if (!events.length) return toast('Nada para adicionar ao Calendário');
  const ics = buildICS(events);
  const touch = matchMedia('(pointer: coarse)').matches;
  if (!touch) { downloadFile(name, ics, 'text/calendar'); toast('Arquivo .ics baixado: abra para adicionar ao Calendário'); return; }
  const sh = openSheet(`
    <h2>Adicionar ao Calendário<button data-x="close">Fechar</button></h2>
    <p class="muted" style="margin:-6px 0 16px">${events.length} vencimento${events.length > 1 ? 's' : ''}, com lembrete às 9h do dia e outro 1 dia antes.</p>
    <div class="form">
      <button class="btn" data-x="open">📅 Abrir no Calendário</button>
      <button class="btn secondary" data-x="share">Salvar ou compartilhar o arquivo</button>
      <p class="muted small" style="margin:0 4px">Se o Calendário não abrir, use a segunda opção, salve em Arquivos e toque no arquivo .ics para adicionar.</p>
    </div>`);
  sh.addEventListener('click', async (e) => {
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'close') closeSheet();
    if (x === 'open') { downloadFile(name, ics, 'text/calendar'); closeSheet(); }
    if (x === 'share') {
      const file = new File([ics], name, { type: 'text/calendar' });
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: 'Vencimentos MJ Cashflow' });
        else downloadFile(name, ics, 'text/calendar');
        closeSheet();
      } catch (err) { if (err.name !== 'AbortError') toast('Não foi possível compartilhar'); }
    }
  });
}
function calendarForTx(t) { deliverICS(`vencimento-${t.date}.ics`, [txEvent(t)]); }

function monthDueEvents(ym) {
  const ev = [];
  for (const t of S.transactions) {
    if (t.type === 'despesa' && isPendable(t) && !t.paid && ymOf(t.date) === ym) ev.push(txEvent(t));
  }
  for (const c of S.cards) {
    const inv = invoice(c, ym);
    if (inv.total > 0 && inv.remaining >= 0.01) ev.push(invEvent(c, ym));
  }
  return ev.sort((a, b) => a.date.localeCompare(b.date));
}
function openMonthICS() {
  const months = [0, 1, 2].map((i) => addMonthsYM(curYM(), i));
  const sh = openSheet(`
    <h2>Vencimentos no Calendário<button data-x="close">Fechar</button></h2>
    <p class="muted" style="margin:-6px 0 16px">Gera um único arquivo com as contas pendentes e as faturas que vencem no mês.</p>
    <div class="form">
      <div class="field"><label>Mês</label><select name="ym">${months.map((m) => `<option value="${m}">${monthLabel(m)}</option>`).join('')}</select></div>
      <div class="muted small" id="ics-count" style="margin:0 4px"></div>
      <button class="btn" data-x="go">Exportar para o Calendário</button>
    </div>`);
  const upd = () => { const n = monthDueEvents(val(sh, '[name=ym]')).length; $('#ics-count', sh).textContent = n ? `${n} vencimento${n > 1 ? 's' : ''} neste mês.` : 'Nenhum vencimento pendente neste mês.'; };
  upd();
  sh.querySelector('[name=ym]').addEventListener('change', upd);
  sh.addEventListener('click', (e) => {
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'close') closeSheet();
    if (x === 'go') { const ym = val(sh, '[name=ym]'); deliverICS(`vencimentos-${ym}.ics`, monthDueEvents(ym)); }
  });
}

/* =========================================================
   Importação de extratos
   ========================================================= */
const IMP = { step: 'start' };

function parseTarget(str) {
  const [kind, id] = String(str || '').split(':');
  if (kind === 'card' && cardById(id)) return { kind: 'card', id, name: cardById(id).name };
  if (kind === 'acc' && accById(id)) return { kind: 'acc', id, name: accById(id).name };
  if (S.accounts[0]) return { kind: 'acc', id: S.accounts[0].id, name: S.accounts[0].name };
  if (S.cards[0]) return { kind: 'card', id: S.cards[0].id, name: S.cards[0].name };
  return null;
}

function startImport(target) {
  if (!S.accounts.length && !S.cards.length) { toast('Cadastre uma conta ou um cartão primeiro'); location.hash = '#/contas'; return; }
  for (const k of Object.keys(IMP)) delete IMP[k];
  const t = parseTarget(target);
  Object.assign(IMP, { step: 'start', target: `${t.kind}:${t.id}`, model: 'auto', rate: prefs().usdRate || '', refunds: 'credit', invert: false });
  closeSheet();
  if (location.hash === '#/importar') render(); else location.hash = '#/importar';
}

const targetOptions = (sel) => `
  ${S.accounts.length ? `<optgroup label="Contas">${S.accounts.map((a) => `<option value="acc:${a.id}" ${sel === 'acc:' + a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</optgroup>` : ''}
  ${S.cards.length ? `<optgroup label="Cartões de crédito">${S.cards.map((c) => `<option value="card:${c.id}" ${sel === 'card:' + c.id ? 'selected' : ''}>💳 ${esc(c.name)}</option>`).join('')}</optgroup>` : ''}`;

function viewImport() {
  if (!IMP.target) { const t = parseTarget(); if (t) Object.assign(IMP, { step: 'start', target: `${t.kind}:${t.id}`, model: 'auto', rate: prefs().usdRate || '', refunds: 'credit' }); }
  if (!IMP.target) return { title: 'Importar extrato', back: '#/mais', html: empty('📥', 'Cadastre uma conta ou um cartão primeiro.') };
  if (IMP.step === 'map') return viewImportMap();
  if (IMP.step === 'preview') return viewImportPreview();
  if (IMP.step === 'done') return viewImportDone();
  const tgt = parseTarget(IMP.target);
  const ether = IMP.model === 'etherfi';
  return {
    title: 'Importar extrato',
    back: '#/mais',
    html: `
      <div class="card">
        <div class="form">
          <div class="field"><label>Os lançamentos vão para</label><select id="imp-target">${targetOptions(IMP.target)}</select></div>
          <div class="seg">
            <button data-action="imp-model" data-m="auto" class="${!ether ? 'on' : ''}">OFX ou CSV</button>
            <button data-action="imp-model" data-m="etherfi" class="${ether ? 'on' : ''}">Cartão ether.fi (US$)</button>
          </div>
          ${ether ? `
            <div class="field money"><label>Cotação do dólar (R$ por US$ 1)</label><input id="imp-rate" inputmode="decimal" placeholder="5,40" value="${esc(IMP.rate ? moneyInput(parseMoney(IMP.rate)) : '')}"></div>
            <div class="muted small" style="margin:-4px 4px 0">${prefs().usdRate ? 'Preenchido com a última cotação usada. ' : ''}Os valores serão convertidos para real e o valor em US$ fica na observação.</div>
            ${tgt.kind !== 'card' ? '<div class="badge warn" style="padding:8px 10px;border-radius:10px">O modelo ether.fi é para cartão: escolha o cartão acima.</div>' : ''}` : ''}
          <button class="btn" data-action="imp-pick">📂 Escolher arquivo</button>
          <input type="file" id="imp-file" class="hidden">
        </div>
      </div>
      <div class="section-title">Como funciona</div>
      <div class="card small muted" style="line-height:1.5">
        1. No app ou site do banco, exporte o extrato ou a fatura em <b>OFX</b> (melhor) ou <b>CSV</b> e salve no app Arquivos.<br>
        2. Escolha o arquivo aqui. O MJ Cashflow identifica as colunas, as datas e os valores.<br>
        3. Revise a prévia: desmarque o que não quiser e ajuste as categorias.<br>
        4. Lançamentos que já existem ficam desmarcados com o aviso <b>já existe</b>.<br>
        ${tgt.kind === 'card' ? '5. No cartão, cada compra cai na fatura certa pela data de fechamento. Pagamentos de fatura do arquivo são ignorados.' : ''}
      </div>`,
    after() {
      $('#imp-target')?.addEventListener('change', (e) => { IMP.target = e.target.value; render(); });
      $('#imp-rate')?.addEventListener('input', (e) => { IMP.rate = e.target.value; });
      $('#imp-file')?.addEventListener('change', async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (f) {
          try { await handleImportFile(f); } catch (err) { toast('Não consegui ler o arquivo: ' + (err.message || err)); }
        }
      });
    },
  };
}

async function handleImportFile(file) {
  const text = Importer.decode(await file.arrayBuffer());
  Object.assign(IMP, { fileName: file.name, kind: Importer.detectKind(text, file.name), table: null, map: null, items: [], invalid: 0, invert: false });
  if (IMP.kind === 'ofx') {
    const o = Importer.parseOFX(text);
    IMP.raw = o.rows.filter((r) => r.date && r.amount);
    IMP.invalid = o.rows.length - IMP.raw.length;
    if (!IMP.raw.length) return toast('Nenhum lançamento encontrado no arquivo OFX');
    IMP.purchasesPositive = false; // no OFX, compras e saídas vêm negativas
    return buildPreview();
  }
  const table = Importer.readCSV(text);
  if (!table.data.length) return toast('Não encontrei lançamentos no arquivo');
  IMP.table = table;
  const saved = (prefs().importProfiles || {})[table.signature];
  const map = saved || Importer.detectColumns(table.header, table.data);
  if (!map) { IMP.map = { date: 0, desc: 1, amount: Math.min(2, table.ncols - 1), debit: null, dateFmt: '', numFmt: '' }; IMP.step = 'map'; return render(); }
  applyMap(map);
}

function applyMap(map) {
  const r = Importer.rowsFromCSV(IMP.table, map);
  IMP.map = { ...map };
  if (!r.rows.length) { toast('Não consegui ler datas e valores com essas colunas'); IMP.step = 'map'; return render(); }
  IMP.raw = r.rows;
  IMP.invalid = r.invalid;
  IMP.purchasesPositive = r.rows.filter((x) => x.amount > 0).length >= r.rows.length / 2;
  buildPreview();
}

// Procura um lançamento já existente equivalente (cada existente casa com uma linha só)
function findDuplicate(it, ids, byDate, taken) {
  const byId = ids.get(it.importId);
  if (byId && !taken.has(byId.id)) { taken.add(byId.id); return { tx: byId, why: 'Mesmo arquivo já importado' }; }
  const sameVal = (t) => !taken.has(t.id) && t.type === it.type && Math.abs(t.amount - it.amount) < 0.01;
  // 1) mesma data, mesmo valor e descrição parecida
  let hit = (byDate.get(it.date) || []).find((t) => sameVal(t) && Importer.similarDesc(t.description, it.desc));
  if (hit) { taken.add(hit.id); return { tx: hit, why: 'Mesma data, valor e descrição' }; }
  // 2) mesmo valor com até 3 dias de diferença, mesmo com outra descrição
  for (const dd of [0, -1, 1, -2, 2, -3, 3]) {
    hit = (byDate.get(addDays(it.date, dd)) || []).find(sameVal);
    if (hit) {
      taken.add(hit.id);
      const n = Math.abs(dd);
      return { tx: hit, why: n === 0 ? 'Mesma data e valor' : `Mesmo valor, ${n} dia${n > 1 ? 's' : ''} de diferença` };
    }
  }
  return null;
}

function buildPreview(keep = false) {
  const tgt = parseTarget(IMP.target);
  const isCard = tgt.kind === 'card';
  const ether = IMP.model === 'etherfi';
  const rate = ether ? parseMoney(IMP.rate) : 1;
  const rules = prefs().catRules || {};
  const prev = keep ? new Map((IMP.items || []).map((i) => [i.idx, i])) : null;

  // índice dos lançamentos existentes para detectar duplicados
  const ids = new Map(), byDate = new Map(), taken = new Set();
  for (const t of S.transactions) {
    if (t.importId) ids.set(t.importId, t);
    const same = isCard ? t.cardId === tgt.id : t.accountId === tgt.id && !t.cardId;
    if (!same) continue;
    if (!byDate.has(t.date)) byDate.set(t.date, []);
    byDate.get(t.date).push(t);
  }
  const occ = {};
  IMP.items = IMP.raw.map((r, idx) => {
    const amt = IMP.invert && !isCard ? -r.amount : r.amount;
    const c = Importer.classify({ ...r, amount: amt }, {
      target: isCard ? 'card' : 'account',
      purchasesPositive: IMP.invert ? !IMP.purchasesPositive : IMP.purchasesPositive,
      refunds: IMP.refunds,
    });
    const type = c.kind === 'despesa' || c.kind === 'skip' ? 'despesa' : 'receita';
    const catType = c.kind === 'receita' ? 'receita' : 'despesa';
    const amount = round2(Math.abs(r.amount) * rate);
    const base = `${IMP.target}:${r.fitid ? 'ofx:' + r.fitid : 'csv:' + r.date + '|' + Importer.descKey(r.desc, 8) + '|' + r.raw}`;
    occ[base] = (occ[base] || 0) + 1;
    const importId = r.fitid ? base : `${base}#${occ[base]}`;
    const m = c.kind === 'skip' ? null : findDuplicate({ importId, date: r.date, amount, type, desc: r.desc }, ids, byDate, taken);
    const dup = !!m;
    const suggested = Importer.suggestCategory(r.desc, catType, S.categories, rules);
    const p = prev?.get(idx);
    const same = p && p.kind === c.kind;
    return {
      idx, date: r.date, desc: r.desc || '(sem descrição)', amount, usd: ether ? Math.abs(r.amount) : null,
      kind: c.kind, reason: c.reason, type, catType, importId, dup, suggested,
      dupOf: m ? m.tx.id : null, dupWhy: m ? m.why : '',
      catId: same && p.touched ? p.catId : suggested, touched: !!(same && p.touched),
      include: same ? p.include : c.kind !== 'skip' && !dup,
    };
  });
  IMP.step = 'preview';
  render();
}

function viewImportMap() {
  const t = IMP.table, m = IMP.map;
  const cols = Array.from({ length: t.ncols }, (_, c) => {
    const ex = (t.data.find((r) => r[c]) || [])[c] || '';
    const name = t.header?.[c] ? t.header[c] : `Coluna ${c + 1}`;
    return `${name}${ex ? ` (ex.: ${ex.length > 22 ? ex.slice(0, 21) + '…' : ex})` : ''}`;
  });
  const sel = (name, v, optional) => `<select name="${name}">${optional ? `<option value="" ${v == null ? 'selected' : ''}>Não tem</option>` : ''}${cols.map((l, c) => `<option value="${c}" ${Number(v) === c && v !== null && v !== '' ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const rows = [t.header, ...t.data.slice(0, 5)].filter(Boolean);
  return {
    title: 'Escolher colunas',
    back: '#/mais',
    html: `
      <div class="card small muted">Não consegui identificar as colunas de <b>${esc(IMP.fileName)}</b> sozinho. Diga qual é qual: vou lembrar dessa escolha nos próximos arquivos com o mesmo formato.</div>
      <div class="table-scroll"><table class="t raw">${rows.map((r, i) => `<tr>${Array.from({ length: t.ncols }, (_, c) => `<${i === 0 && t.header ? 'th' : 'td'}>${esc(r[c] ?? '')}</${i === 0 && t.header ? 'th' : 'td'}>`).join('')}</tr>`).join('')}</table></div>
      <div class="form" id="map-form" style="margin-top:12px">
        <div class="field"><label>Data</label>${sel('date', m.date)}</div>
        <div class="field"><label>Descrição</label>${sel('desc', m.desc)}</div>
        <div class="field"><label>Valor (ou entradas/créditos)</label>${sel('amount', m.amount)}</div>
        <div class="field"><label>Saídas/débitos (só se o banco usa 2 colunas)</label>${sel('debit', m.debit, true)}</div>
        <div class="field-row">
          <div class="field"><label>Formato da data</label><select name="dateFmt">${[['', 'Automático'], ['dmy', 'dd/mm/aaaa'], ['mdy', 'mm/dd/aaaa'], ['ymd', 'aaaa-mm-dd']].map(([k, l]) => `<option value="${k}" ${(m.dateFmt || '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          <div class="field"><label>Formato do número</label><select name="numFmt">${[['', 'Automático'], ['br', '1.234,56'], ['us', '1,234.56']].map(([k, l]) => `<option value="${k}" ${(m.numFmt || '') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        </div>
        <button class="btn" data-action="imp-map-ok">Continuar</button>
        <button class="btn secondary" data-action="imp-restart">Escolher outro arquivo</button>
      </div>`,
  };
}

function importCounts() {
  const items = IMP.items || [];
  return {
    total: items.length,
    selected: items.filter((i) => i.include && i.kind !== 'skip').length,
    dups: items.filter((i) => i.dup).length,
    skipped: items.filter((i) => i.kind === 'skip').length,
  };
}

function impRow(i) {
  const isSkip = i.kind === 'skip';
  const sign = isSkip ? '' : i.type === 'receita' ? '+' : '−';
  const badges = [
    i.dup ? `<span class="badge neg">já existe</span>` : '',
    i.kind === 'credito' ? '<span class="badge pos">Estorno · crédito na fatura</span>' : '',
    isSkip ? `<span class="badge neutral">${esc(i.reason)}: ignorado</span>` : '',
  ].join(' ');
  return `
    <div class="imp-row ${isSkip ? 'skip' : ''}" data-row="${i.idx}">
      <label class="imp-check"><input type="checkbox" data-idx="${i.idx}" ${i.include && !isSkip ? 'checked' : ''} ${isSkip ? 'disabled' : ''}><span></span></label>
      <div class="grow">
        <div class="imp-top"><span class="title">${esc(i.desc)}</span><b class="num ${i.type === 'receita' ? 'pos' : ''}">${sign}${money(i.amount)}</b></div>
        <div class="sub">${fmtDate(i.date)}${i.usd != null ? ` · US$ ${i.usd.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : ''} ${badges}</div>
        ${i.dup ? dupCompare(i) : ''}
        ${isSkip ? '' : `<select class="imp-cat" data-idx="${i.idx}">${catOptions(i.catType, i.catId)}</select>`}
      </div>
    </div>`;
}

function dupCompare(i) {
  const t = byId('transactions', i.dupOf);
  if (!t) return '';
  const m = txMeta(t);
  return `
    <div class="dup-box">
      <div class="dup-why">⚠️ ${esc(i.dupWhy)}. Marque a caixa para importar mesmo assim.</div>
      <div class="dup-cols">
        <div><small>No arquivo</small><b>${esc(i.desc)}</b><span>${fmtDate(i.date)}</span><span class="num">${money(i.amount)}</span></div>
        <div><small>Já existe no app</small><b>${esc(m.title)}</b><span>${fmtDate(t.date)}</span><span class="num">${money(t.amount)}</span>${t.imported ? '<span class="muted">importado</span>' : ''}</div>
      </div>
    </div>`;
}

function viewImportPreview() {
  const tgt = parseTarget(IMP.target);
  const isCard = tgt.kind === 'card';
  const ether = IMP.model === 'etherfi';
  const c = importCounts();
  const dates = IMP.items.map((i) => i.date).sort();
  return {
    title: 'Revisar importação',
    back: '#/mais',
    html: `
      <div class="card">
        <div style="font-weight:700">${esc(IMP.fileName)}</div>
        <div class="muted small">${c.total} lançamento${c.total === 1 ? '' : 's'} de ${fmtDate(dates[0])} a ${fmtDate(dates[dates.length - 1])} → ${isCard ? '💳 ' : ''}${esc(tgt.name)}</div>
        <div class="imp-stats">
          <div><b>${c.selected}</b><small>selecionados</small></div>
          <div><b>${c.dups}</b><small>já existem</small></div>
          <div><b>${c.skipped + (IMP.invalid || 0)}</b><small>ignorados</small></div>
        </div>
        <div class="form" style="margin-top:12px">
          ${ether ? `<div class="field money"><label>Cotação do dólar (R$)</label><input id="imp-rate2" inputmode="decimal" value="${esc(moneyInput(parseMoney(IMP.rate)))}"></div>` : ''}
          ${isCard ? `<div class="field"><label>Estornos e créditos</label><select id="imp-refunds">
            <option value="credit" ${IMP.refunds !== 'skip' ? 'selected' : ''}>Lançar como crédito na fatura</option>
            <option value="skip" ${IMP.refunds === 'skip' ? 'selected' : ''}>Ignorar</option></select></div>` : ''}
          ${IMP.kind === 'csv' ? `<div class="field toggle-row"><span>Inverter sinais (${isCard ? 'compras ↔ créditos' : 'entradas ↔ saídas'})</span><label class="switch"><input type="checkbox" id="imp-invert" ${IMP.invert ? 'checked' : ''}><i></i></label></div>` : ''}
        </div>
        <div class="btn-row">
          <button class="btn secondary sm" data-action="imp-all" data-v="1">Marcar todos</button>
          <button class="btn secondary sm" data-action="imp-all" data-v="0">Desmarcar todos</button>
          ${IMP.kind === 'csv' ? '<button class="btn secondary sm" data-action="imp-remap">Ajustar colunas</button>' : ''}
        </div>
      </div>
      <div class="list" id="imp-list" style="margin-top:12px">${IMP.items.map(impRow).join('')}</div>
      <div class="imp-bar">
        <button class="btn secondary" data-action="imp-restart">Cancelar</button>
        <button class="btn" data-action="imp-go" id="imp-go">Importar ${c.selected}</button>
      </div>`,
    after() {
      const list = $('#imp-list');
      const upd = () => { $('#imp-go').textContent = `Importar ${importCounts().selected}`; };
      list.addEventListener('change', (e) => {
        const idx = Number(e.target.dataset.idx);
        const it = IMP.items.find((x) => x.idx === idx);
        if (!it) return;
        if (e.target.type === 'checkbox') { it.include = e.target.checked; upd(); return; }
        if (e.target.classList.contains('imp-cat')) {
          it.catId = e.target.value; it.touched = true;
          // aplica a mesma categoria às outras linhas com a mesma descrição
          const key = Importer.descKey(it.desc, 3);
          for (const o of IMP.items) {
            if (o === it || o.touched || o.kind === 'skip' || o.catType !== it.catType || Importer.descKey(o.desc, 3) !== key) continue;
            o.catId = it.catId; o.touched = true;
            const s = list.querySelector(`select[data-idx="${o.idx}"]`);
            if (s) s.value = it.catId;
          }
        }
      });
      $('#imp-refunds')?.addEventListener('change', (e) => { IMP.refunds = e.target.value; buildPreview(true); });
      $('#imp-invert')?.addEventListener('change', (e) => { IMP.invert = e.target.checked; buildPreview(true); });
      $('#imp-rate2')?.addEventListener('change', (e) => {
        if (parseMoney(e.target.value) <= 0) return toast('Informe a cotação');
        IMP.rate = e.target.value; buildPreview(true);
      });
    },
  };
}

async function doImport() {
  const tgt = parseTarget(IMP.target);
  const card = tgt.kind === 'card' ? cardById(tgt.id) : null;
  const sel = IMP.items.filter((i) => i.include && i.kind !== 'skip');
  if (!sel.length) return toast('Nenhum lançamento selecionado');
  const rate = parseMoney(IMP.rate);
  const now = Date.now();
  const txs = sel.map((i, n) => {
    const t = {
      id: uid(), createdAt: now + n, type: i.type, description: i.desc, amount: i.amount, date: i.date,
      categoryId: i.catId || null, accountId: card ? null : tgt.id, toAccountId: null, cardId: card ? card.id : null,
      paid: true, notes: '', importId: i.importId, imported: true,
    };
    if (card) t.invoiceMonth = invoiceKey(card, i.date);
    if (i.usd != null) t.notes = `Valor original: US$ ${i.usd.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · cotação R$ ${rate.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
    return t;
  });
  // aprende as categorias corrigidas
  const rules = { ...(prefs().catRules || {}) };
  for (const i of IMP.items) {
    const k = Importer.descKey(i.desc, 3);
    if (i.touched && i.catId && k) rules[k] = i.catId;
  }
  await saveMany('transactions', txs);
  const p = { ...prefs(), catRules: rules };
  if (IMP.model === 'etherfi') p.usdRate = IMP.rate;
  await save('settings', p);

  const dups = IMP.items.filter((i) => i.dup && !i.include).length;
  const months = [...new Set(txs.map((t) => t.invoiceMonth).filter(Boolean))];
  IMP.result = {
    imported: txs.length, duplicates: dups, ignored: IMP.items.length - txs.length - dups + (IMP.invalid || 0),
    lastDate: txs.map((t) => t.date).sort().pop(),
    pastInvoices: card ? months.filter((K) => { const inv = invoice(card, K); return inv.due < todayISO() && inv.remaining >= 0.01; }) : [],
  };
  IMP.step = 'done';
  render();
}

function viewImportDone() {
  const r = IMP.result;
  const tgt = parseTarget(IMP.target);
  return {
    title: 'Importação concluída',
    back: '#/mais',
    html: `
      <div class="card" style="text-align:center">
        <div style="font-size:44px">✅</div>
        <div style="font-weight:800;font-size:19px">Pronto!</div>
        <div class="imp-stats">
          <div><b class="pos">${r.imported}</b><small>importados</small></div>
          <div><b>${r.ignored}</b><small>ignorados</small></div>
          <div><b>${r.duplicates}</b><small>duplicados</small></div>
        </div>
      </div>
      ${r.pastInvoices.length ? `
      <div class="card">
        <div style="font-weight:700">Faturas antigas em aberto</div>
        <div class="muted small" style="margin-top:4px">${r.pastInvoices.length} fatura${r.pastInvoices.length > 1 ? 's' : ''} já vencida${r.pastInvoices.length > 1 ? 's' : ''} ficou em aberto com as compras importadas. Se você já pagou, marque como paga${r.pastInvoices.length > 1 ? 's' : ''} sem mexer no saldo das contas.</div>
        <div class="btn-row"><button class="btn secondary" data-action="imp-paid-past">Marcar como pagas (fora do app)</button></div>
      </div>` : ''}
      <div class="form" style="margin-top:12px">
        <button class="btn" data-action="imp-see">Ver lançamentos</button>
        <button class="btn secondary" data-action="imp-again">Importar outro arquivo</button>
      </div>
      <p class="footer-note">${tgt.kind === 'card' ? 'As compras foram para as faturas certas pela data de fechamento do cartão.' : ''}</p>`,
  };
}

/* ---------- registro de telas e ações ---------- */
registerView('importar', viewImport);

Object.assign(ACTIONS, {
  'open-import': (d) => startImport(d.target),
  'imp-model': (d) => { IMP.model = d.m; if (d.m === 'etherfi' && !IMP.target.startsWith('card:') && S.cards[0]) IMP.target = `card:${S.cards[0].id}`; render(); },
  'imp-pick': async () => {
    const tgt = parseTarget(IMP.target);
    if (IMP.model === 'etherfi') {
      if (tgt.kind !== 'card') return toast('Escolha um cartão para o modelo ether.fi');
      const r = parseMoney($('#imp-rate')?.value || IMP.rate);
      if (r <= 0) return toast('Informe a cotação do dólar');
      IMP.rate = String(r);
      await setPref('usdRate', IMP.rate);
    }
    $('#imp-file')?.click();
  },
  'imp-map-ok': () => {
    const f = $('#map-form');
    const num = (n) => { const v = val(f, `[name=${n}]`); return v === '' ? null : Number(v); };
    const map = { ...IMP.map, date: num('date'), desc: num('desc'), amount: num('amount'), debit: num('debit'), dateFmt: val(f, '[name=dateFmt]'), numFmt: val(f, '[name=numFmt]') };
    if (new Set([map.date, map.desc, map.amount]).size < 3 || [map.date, map.desc, map.amount].includes(map.debit)) return toast('Escolha colunas diferentes');
    const profiles = { ...(prefs().importProfiles || {}), [IMP.table.signature]: map };
    setPref('importProfiles', profiles);
    applyMap(map);
  },
  'imp-remap': () => { IMP.step = 'map'; render(); },
  'imp-restart': () => startImport(IMP.target),
  'imp-again': () => startImport(IMP.target),
  'imp-all': (d) => { for (const i of IMP.items) if (i.kind !== 'skip') i.include = d.v === '1'; render(); },
  'imp-go': () => doImport(),
  'imp-see': () => {
    const tgt = parseTarget(IMP.target);
    if (tgt.kind === 'card') { location.hash = `#/cartao/${tgt.id}`; return; }
    if (IMP.result?.lastDate) UI.month = ymOf(IMP.result.lastDate);
    UI.filter = 'todos';
    location.hash = '#/lancamentos';
  },
  'imp-paid-past': async () => {
    const card = cardById(parseTarget(IMP.target).id);
    const pays = IMP.result.pastInvoices.map((K, n) => {
      const inv = invoice(card, K);
      return { id: uid(), createdAt: Date.now() + n, type: 'fatura', cardId: card.id, invoiceMonth: K, amount: inv.remaining, paid: true, accountId: null, date: inv.due, description: `Fatura ${card.name}` };
    }).filter((t) => t.amount > 0);
    await saveMany('transactions', pays);
    IMP.result.pastInvoices = [];
    toast(`${pays.length} fatura${pays.length > 1 ? 's' : ''} marcada${pays.length > 1 ? 's' : ''} como paga${pays.length > 1 ? 's' : ''}`);
    render();
  },
  'alerts-all': () => { UI.alertsAll = true; render(); },
  'alert-paid': async (d) => {
    if (d.kind === 'inv') return openPayInvoice(d.card, d.k);
    const t = byId('transactions', d.id);
    if (!t) return;
    await save('transactions', { ...t, paid: true });
    toast('Marcado como pago ✅');
    render();
  },
  'ics-alert': (d) => {
    if (d.kind === 'inv') { const c = cardById(d.card); return deliverICS(`fatura-${d.k}.ics`, [invEvent(c, d.k)]); }
    const t = byId('transactions', d.id);
    if (t) calendarForTx(t);
  },
  'ics-invoice': (d) => { const c = cardById(d.id); deliverICS(`fatura-${d.k}.ics`, [invEvent(c, d.k)]); },
  'ics-month': () => openMonthICS(),
  'badge-setup': () => badgeSetup(),
});
