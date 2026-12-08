/* MJ Cashflow — leitura de extratos (OFX e CSV). Funções puras, sem acesso à tela. */
'use strict';

const Importer = (() => {
  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const pad2 = (n) => String(n).padStart(2, '0');

  /* ---------- texto ---------- */
  function decode(buf) {
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); }
    catch { text = new TextDecoder('windows-1252').decode(buf); }
    return text.replace(/^﻿/, '');
  }
  function detectKind(text, name = '') {
    if (/\.(ofx|qfx)$/i.test(name) || /OFXHEADER|<OFX>/i.test(text.slice(0, 3000))) return 'ofx';
    return 'csv';
  }
  function decodeEntities(s) {
    return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
  }

  /* ---------- números ---------- */
  function cleanNum(s) {
    s = String(s ?? '').trim();
    if (!s) return null;
    let neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    if (/\s[Dd]$/.test(s)) { neg = true; s = s.replace(/\s[Dd]$/, ''); }
    if (/\s[Cc]$/.test(s)) s = s.replace(/\s[Cc]$/, '');
    if (/-\s*$/.test(s)) { neg = true; s = s.replace(/-\s*$/, ''); }
    s = s.replace(/[^\d.,+-]/g, '');
    if (s.startsWith('-')) { neg = !neg; s = s.slice(1); }
    s = s.replace(/^\+/, '');
    if (!/^[\d.,]*\d[\d.,]*$/.test(s)) return null;
    return { s, neg };
  }
  const looksNumeric = (v) => {
    const t = String(v ?? '').trim();
    return !!t && /^[\s(+-]*([A-Za-z]{0,3}\$|BRL|USD)?\s*[+-]?\s*[\d.,]+\s*[)DdCc-]?$/.test(t) && /\d/.test(t);
  };
  function detectNumFmt(samples) {
    let br = 0, us = 0;
    for (const v of samples) {
      const c = cleanNum(v);
      if (!c) continue;
      const s = c.s;
      if (/,\d{1,2}$/.test(s)) br++;
      else if (/\.\d{1,2}$/.test(s)) us++;
      else if (/^\d{1,3}(\.\d{3})+$/.test(s)) br++;
      else if (/^\d{1,3}(,\d{3})+$/.test(s)) us++;
    }
    return us > br ? 'us' : 'br';
  }
  function parseNumber(v, fmt = 'br') {
    const c = cleanNum(v);
    if (!c) return null;
    let s = c.s;
    s = fmt === 'us' ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
    const n = parseFloat(s);
    if (isNaN(n)) return null;
    return Math.round((c.neg ? -n : n) * 100) / 100;
  }

  /* ---------- datas ---------- */
  const MONTHS = { jan: 1, feb: 2, fev: 2, mar: 3, apr: 4, abr: 4, may: 5, mai: 5, jun: 6, jul: 7, aug: 8, ago: 8, sep: 9, set: 9, oct: 10, out: 10, nov: 11, dec: 12, dez: 12 };
  const ymd = (y, m, d) => {
    y = Number(y); m = Number(m); d = Number(d);
    if (y < 100) y += 2000;
    if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31 && y > 1990 && y < 2200)) return null;
    return `${y}-${pad2(m)}-${pad2(d)}`;
  };
  function parseDate(v, fmt = 'dmy') {
    const s = norm(v);
    if (!s) return null;
    let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (m) return ymd(m[1], m[2], m[3]);
    m = s.match(/^(\d{4})(\d{2})(\d{2})(\d{6})?\b/);
    if (m && !/[/.-]/.test(s.slice(0, 8))) return ymd(m[1], m[2], m[3]);
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
    if (m) return fmt === 'mdy' ? ymd(m[3], m[1], m[2]) : ymd(m[3], m[2], m[1]);
    m = s.match(/^(\d{1,2})[\s/-]+([a-z]{3})[a-z]*\.?[\s/-]+(\d{2,4})/); // 08 dez 2026
    if (m && MONTHS[m[2]]) return ymd(m[3], MONTHS[m[2]], m[1]);
    m = s.match(/^(?:[a-z]{3},?\s+)?([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/); // Dec 8, 2026
    if (m && MONTHS[m[1]]) return ymd(m[3], MONTHS[m[1]], m[2]);
    return null;
  }
  const looksDate = (v) => !!parseDate(v, 'dmy') || !!parseDate(v, 'mdy');
  function detectDateFmt(samples) {
    let dmy = 0, mdy = 0, iso = 0;
    for (const v of samples) {
      const s = norm(v);
      if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(s)) { iso++; continue; }
      const m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/);
      if (!m) continue;
      if (Number(m[1]) > 12) dmy++;
      else if (Number(m[2]) > 12) mdy++;
    }
    if (iso && iso >= dmy + mdy) return 'ymd';
    return mdy > dmy ? 'mdy' : 'dmy';
  }

  /* ---------- OFX ---------- */
  function parseOFX(text) {
    const isCard = /<CREDITCARDMSGSRSV1>|<CCSTMTRS>/i.test(text);
    const tag = (b, t) => { const m = b.match(new RegExp('<' + t + '>([^<\\r\\n]*)', 'i')); return m ? decodeEntities(m[1].trim()) : ''; };
    const rows = text.split(/<STMTTRN>/i).slice(1).map((b) => {
      b = b.split(/<\/STMTTRN>/i)[0];
      const dt = tag(b, 'DTPOSTED') || tag(b, 'DTUSER');
      let amt = tag(b, 'TRNAMT').replace(/\s/g, '');
      if (amt.includes(',') && !amt.includes('.')) amt = amt.replace(',', '.');
      else amt = amt.replace(/,/g, '');
      const amount = parseFloat(amt);
      const name = tag(b, 'NAME'), memo = tag(b, 'MEMO');
      let desc = name || memo;
      if (name && memo && norm(name) !== norm(memo)) {
        if (norm(memo).includes(norm(name))) desc = memo;
        else if (!norm(name).includes(norm(memo))) desc = `${name} - ${memo}`;
      }
      return {
        date: /^\d{8}/.test(dt) ? ymd(dt.slice(0, 4), dt.slice(4, 6), dt.slice(6, 8)) : null,
        desc: desc.replace(/\s+/g, ' ').trim(),
        amount: isNaN(amount) ? null : Math.round(amount * 100) / 100,
        raw: tag(b, 'TRNAMT'),
        fitid: tag(b, 'FITID'),
        type: tag(b, 'TRNTYPE'),
      };
    });
    return { isCard, rows };
  }

  /* ---------- CSV ---------- */
  function countOutside(line, sep) {
    let n = 0, q = false;
    for (const ch of line) { if (ch === '"') q = !q; else if (ch === sep && !q) n++; }
    return n;
  }
  function detectSep(text) {
    const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 30);
    let best = ';', bestScore = -1;
    for (const sep of [';', ',', '\t', '|']) {
      const counts = lines.map((l) => countOutside(l, sep));
      const freq = {};
      counts.forEach((c) => { if (c > 0) freq[c] = (freq[c] || 0) + 1; });
      const top = Object.entries(freq).sort((a, b) => b[1] - a[1])[0];
      const score = top ? top[1] * 10 + Math.min(Number(top[0]), 9) : 0;
      if (score > bestScore) { best = sep; bestScore = score; }
    }
    return best;
  }
  function parseCSV(text, sep) {
    const rows = [];
    let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === sep) { row.push(cell.trim()); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell.trim()); rows.push(row); row = []; cell = '';
      } else cell += ch;
    }
    if (cell || row.length) { row.push(cell.trim()); rows.push(row); }
    return rows.filter((r) => r.some((c) => c !== ''));
  }
  function findHeader(rows) {
    const hasDate = (r) => r && r.some(looksDate);
    if (hasDate(rows[0])) return -1;
    for (let i = 0; i < Math.min(rows.length - 1, 20); i++) {
      if (rows[i].length >= 2 && !hasDate(rows[i]) && hasDate(rows[i + 1])) return i;
    }
    return 0;
  }
  const signature = (header, ncols) => header ? 'h:' + header.map(norm).join('|') : 'n:' + ncols;

  const KW = {
    date: /^(data|date|dt\b|dia\b)|data (da |de )?(compra|transa|lanc|mov)|transaction date|posted|created|timestamp/,
    desc: /descri|historico|estabelecimento|lancamento|title|merchant|description|memo|detalhe|nome|name|titulo|loja|payee/,
    amount: /valor|value|amount|quantia|montante|total|preco|price|usd|r\$/,
    credit: /credito|entrada|credit|deposit/,
    debit: /debito|saida|debit|withdraw/,
    status: /status|situa|state/,
    type: /^tipo|^type|categoria da transa|transaction type/,
  };

  // Detecta colunas; devolve null se não tiver certeza.
  function detectColumns(header, data) {
    const ncols = Math.max(...data.slice(0, 50).map((r) => r.length), header ? header.length : 0);
    const sample = data.slice(0, 80);
    const stats = [];
    for (let c = 0; c < ncols; c++) {
      const vals = sample.map((r) => r[c] ?? '').filter((v) => v !== '');
      const n = vals.length || 1;
      stats.push({
        c, h: header ? norm(header[c]) : '',
        fill: vals.length / (sample.length || 1),
        date: vals.filter(looksDate).length / n,
        num: vals.filter(looksNumeric).length / n,
        len: vals.reduce((a, v) => a + v.length, 0) / n,
      });
    }
    const used = new Set();
    const pick = (pred) => { const s = stats.find((x) => !used.has(x.c) && pred(x)); if (s) used.add(s.c); return s ? s.c : null; };

    const date = pick((s) => KW.date.test(s.h) && s.date >= 0.8) ?? pick((s) => s.date >= 0.8);
    if (date == null) return null;
    const status = pick((s) => s.h && KW.status.test(s.h));
    const type = pick((s) => s.h && KW.type.test(s.h) && s.num < 0.5);

    let amount = pick((s) => s.h && KW.amount.test(s.h) && !KW.credit.test(s.h) && !KW.debit.test(s.h) && s.num >= 0.8);
    let debit = null;
    if (amount == null) {
      const cr = stats.find((s) => !used.has(s.c) && KW.credit.test(s.h) && s.num >= 0.8);
      const db = stats.find((s) => !used.has(s.c) && KW.debit.test(s.h) && s.num >= 0.8);
      if (cr && db) { amount = cr.c; debit = db.c; used.add(cr.c); used.add(db.c); }
    }
    if (amount == null) {
      const nums = stats.filter((s) => !used.has(s.c) && s.num >= 0.9 && s.fill >= 0.8);
      if (nums.length === 1) { amount = nums[0].c; used.add(amount); }
    }
    if (amount == null) return null;
    const desc = pick((s) => s.h && KW.desc.test(s.h) && s.num < 0.5)
      ?? (() => { const t = stats.filter((s) => !used.has(s.c) && s.num < 0.5 && s.date < 0.5).sort((a, b) => b.len - a.len)[0]; if (t) used.add(t.c); return t ? t.c : null; })();
    if (desc == null) return null;
    return { date, desc, amount, debit, status, type };
  }

  // Prepara uma tabela CSV: separador, cabeçalho, linhas de dados
  function readCSV(text) {
    const sep = detectSep(text);
    const rows = parseCSV(text, sep);
    const h = findHeader(rows);
    const header = h >= 0 ? rows[h] : null;
    const data = rows.slice(h + 1).filter((r) => r.length >= 2);
    return { sep, header, data, ncols: Math.max(0, ...data.slice(0, 50).map((r) => r.length)), signature: signature(header, data[0]?.length || 0) };
  }

  // Aplica o mapeamento de colunas e devolve linhas normalizadas
  function rowsFromCSV(table, map) {
    const dateFmt = map.dateFmt || detectDateFmt(table.data.map((r) => r[map.date]));
    const numSamples = table.data.flatMap((r) => [r[map.amount], map.debit != null ? r[map.debit] : null]).filter(Boolean);
    const numFmt = map.numFmt || detectNumFmt(numSamples);
    let invalid = 0;
    const rows = [];
    for (const r of table.data) {
      const date = parseDate(r[map.date], dateFmt === 'ymd' ? 'dmy' : dateFmt);
      let amount = parseNumber(r[map.amount], numFmt);
      if (map.debit != null) {
        const d = parseNumber(r[map.debit], numFmt);
        if (amount == null && d == null) amount = null;
        else amount = Math.round(((amount || 0) - Math.abs(d || 0)) * 100) / 100;
      }
      const desc = String(r[map.desc] ?? '').replace(/\s+/g, ' ').trim();
      if (!date || amount == null || amount === 0) { if (r.some((c) => c) && !RX_BALANCE.test(norm(desc))) invalid++; continue; }
      rows.push({
        date, desc, amount,
        raw: map.debit != null ? `${r[map.amount] || ''}/${r[map.debit] || ''}` : String(r[map.amount]),
        status: map.status != null ? r[map.status] || '' : '',
        type: map.type != null ? r[map.type] || '' : '',
      });
    }
    return { rows, invalid, dateFmt, numFmt };
  }

  /* ---------- classificação ---------- */
  const RX_PAYMENT = /pagamento (de |da )?fatura|pagto fatura|pgto fatura|pag fatura|pagamento recebido|pagamento efetuado|payment received|bill payment|card payment|repayment|^pagamento$|^payment$|top ?up|^deposit|^dep[oó]sito/;
  const RX_REFUND = /estorno|reembolso|devolu|refund|reversal|reversed|chargeback|cashback|credito de|cr[eé]dito na fatura/;
  const RX_FAILED = /declin|recusad|negad|fail|falh|cancel|void|rejeit/;
  const RX_BALANCE = /^saldo|^sdo |saldo anterior|saldo do dia|saldo final|^total\b/;

  /**
   * Classifica cada linha conforme o destino.
   * opts: { target: 'account'|'card', purchasesPositive, refunds: 'credit'|'skip' }
   * Retorna { kind: 'despesa'|'receita'|'credito'|'skip', reason }
   */
  function classify(row, opts) {
    const d = norm(row.desc), st = norm(row.status), ty = norm(row.type);
    if (RX_BALANCE.test(d)) return { kind: 'skip', reason: 'Linha de saldo' };
    if (st && RX_FAILED.test(st)) return { kind: 'skip', reason: 'Transação recusada/cancelada' };
    if (opts.target === 'account') return { kind: row.amount < 0 ? 'despesa' : 'receita' };
    const out = opts.purchasesPositive ? row.amount > 0 : row.amount < 0;
    if (RX_PAYMENT.test(d) || RX_PAYMENT.test(ty)) return { kind: 'skip', reason: 'Pagamento da fatura' };
    if (out && !RX_REFUND.test(ty)) return { kind: 'despesa' };
    if (opts.refunds === 'skip') return { kind: 'skip', reason: 'Estorno ignorado' };
    return { kind: 'credito' };
  }

  /* ---------- categorias ---------- */
  const KEYWORDS = [
    ['despesa', 'Assinaturas', /netflix|spotify|disney|hbo|\bmax\b|prime video|amazon prime|youtube|apple\.com|icloud|deezer|globoplay|paramount|chatgpt|openai|google one|crunchyroll|assinatura/],
    ['despesa', 'Compras', /amazon|mercado ?livre|mercadolivre|mercadopago\*?ml|shopee|magalu|magazine luiza|americanas|aliexpress|shein|renner|zara|c&a|riachuelo|casas bahia|kabum/],
    ['despesa', 'Alimentação', /ifood|uber ?eats|rappi|restaurant|lanchonete|padaria|pizza|burger|mcdonald|mc donald|\bbk\b|starbucks|\bcafe|cafeteria|\bbar\b|churrasc|sushi|delivery|food|outback|subway|habib|giraffas|spoleto|madero|acai|sorvet/],
    ['despesa', 'Mercado', /mercado|supermerc|atacad|assai|carrefour|pao de acucar|hortifruti|sacolao|\bdia\b|grocery|walmart|big bompreco|sams club|oba hortifruti|st marche/],
    ['despesa', 'Transporte', /\buber\b|uber\s|\b99\b|99app|99 ?pop|99 ?taxi|cabify|\blyft\b|posto|combust|gasolina|shell|ipiranga|petrobras|br mania|estaciona|sem parar|conectcar|veloe|pedagio|metro|onibus|bilhete unico|\btaxi\b/],
    ['despesa', 'Saúde', /farmacia|drogaria|droga raia|drogasil|pague menos|panvel|hospital|clinica|laborat|unimed|amil|dentist|odonto|medic|pharma/],
    ['despesa', 'Moradia', /aluguel|condominio|imobiliaria/],
    ['despesa', 'Contas da casa', /energia|enel|cemig|\blight\b|copel|celesc|sabesp|saneamento|agua e esgoto|comgas|naturgy|\bvivo\b|\bclaro\b|\btim\b|\boi\b|internet|telefon/],
    ['despesa', 'Educação', /escola|faculdade|universidade|curso|udemy|alura|coursera|livraria|colegio/],
    ['despesa', 'Lazer', /cinema|cinemark|ingresso|sympla|eventim|steam|playstation|xbox|nintendo|\bshow\b|teatro|parque/],
    ['despesa', 'Viagem', /hotel|airbnb|booking|latam|\bgol\b|\bazul\b|decolar|hostel|pousada|123milhas|expedia/],
    ['despesa', 'Pets', /\bpet\b|petz|cobasi|petshop|veterin/],
    ['despesa', 'Impostos e taxas', /\biof\b|tarifa|anuidade|imposto|darf|ipva|iptu|juros|multa|\btaxa\b|encargo/],
    ['receita', 'Salário', /salario|folha|pagamento de salario|proventos|payroll|salary/],
    ['receita', 'Rendimentos', /rendimento|juros|dividend|jcp|rend pago|remuneracao/],
    ['receita', 'Reembolso', /reembolso|estorno|refund|devolu/],
  ];
  // Chave de aprendizado: primeiras palavras significativas da descrição
  function descKey(desc, n = 3) {
    return norm(desc).replace(/[^a-z0-9 ]+/g, ' ').replace(/\b\d+\b/g, ' ').split(/\s+/).filter((w) => w.length > 1).slice(0, n).join(' ');
  }
  /**
   * cats: [{id,name,type}], rules: { chave: categoryId }
   */
  function suggestCategory(desc, type, cats, rules = {}) {
    const ok = (id) => cats.some((c) => c.id === id && c.type === type);
    const k3 = descKey(desc, 3), k2 = descKey(desc, 2);
    if (k3 && ok(rules[k3])) return rules[k3];
    if (k2) {
      const hit = Object.keys(rules).find((k) => (k === k2 || k.startsWith(k2 + ' ')) && ok(rules[k]));
      if (hit) return rules[hit];
    }
    const d = norm(desc);
    for (const [t, name, rx] of KEYWORDS) {
      if (t !== type || !rx.test(d)) continue;
      const c = cats.find((x) => x.type === type && norm(x.name) === norm(name));
      if (c) return c.id;
    }
    const other = cats.find((x) => x.type === type && norm(x.name).startsWith('outro'));
    return other ? other.id : null;
  }

  /* ---------- duplicados ---------- */
  function similarDesc(a, b) {
    const A = norm(a).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const B = norm(b).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!A || !B) return true;
    const strip = (s) => s.replace(/\(\d+\/\d+\)/g, '').trim();
    if (A.includes(strip(B)) || B.includes(strip(A))) return true;
    const ta = new Set(A.split(' ').filter((w) => w.length > 2)), tb = new Set(B.split(' ').filter((w) => w.length > 2));
    if (!ta.size || !tb.size) return false;
    let inter = 0;
    ta.forEach((w) => { if (tb.has(w)) inter++; });
    return inter / Math.min(ta.size, tb.size) >= 0.5;
  }

  return {
    norm, decode, detectKind, parseOFX, readCSV, detectColumns, rowsFromCSV, detectDateFmt, detectNumFmt,
    parseDate, parseNumber, classify, suggestCategory, descKey, similarDesc,
  };
})();

if (typeof module !== 'undefined') module.exports = Importer;
