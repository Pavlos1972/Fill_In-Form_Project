/* Builds the Client Overview PDF (stage 3): the same eleven blocks, tables and figures as the screen (the figures come from ov-calc.js, the same code), in a fresh, simple look made to be read on a screen:
   a cover (a blue strip with the client's name on white, so the logo stands out), then one page for each block that has something to say (a page with nothing in it is left out and its tab is greyed); each page is A4 wide (landscape) and as tall as its content needs, so a quote's change moment pay-out and its comparison always stay on the same
   page as the quote. Every page has a row of tabs (Cover and one for each block, the current one highlighted), each tab a link to its page, and the PDF opens in single-page view, so the client moves by tabs and
   never has to scroll. Amounts never split over two lines. What is for Sitamah and Paul only (the checks, the amber statuses) is never printed. */
(function () {
  var FF = window.FF, OV = window.OV, schema = OV.schema, calc = OV.calc, store = OV.store;

  var W = 297, M = 12, CW = W - 2 * M, MIN_H = 210, TAB_Y = 6.5, TAB_H = 8, TOP = 22;
  var ACCENT = [39, 168, 224], DEEP = [18, 118, 168], INK = [38, 41, 46], MUTED = [100, 110, 118], LINE = [200, 218, 230], HEAD = [213, 236, 248], ORANGE = [253, 239, 224], BLUE = [225, 243, 251], RED = [179, 38, 30], GREEN = [45, 106, 62], PALE = [243, 249, 252];
  var FS = { body: 9.5, head: 9, small: 7, h1: 19, name: 43, sub: 11 };
  /* The tab row (round 2.0, Paul 25 November): the cover and every page that has something to say, under the FOUR headings (Where you are now, Servicing your current policies, New business quotes, Investments & goals); a page with nothing in it is not in the document at all. */
  var TAB_SHORT = { policies: 'Policies', group: 'Group', investments: 'Investments', other: 'Other', shortfall: 'Shortfall', svFna: 'Serv. FNA', svShortfall: 'Serv. shortfall', svReduced: 'Serv. reduced', svIncrease: 'Increase', svReduction: 'Reduction', fna: 'FNA', shortfallQuote: 'Shortfall quote', reduced: 'Reduced', comparative: 'Comparative', proposed: 'Proposed', goals: 'Goals' };
  var TABS = ['Cover'].concat(schema.PAGES.map(function (p) { return p.title; }));

  /* Standard PDF fonts cannot show every character. Keep to what they can. */
  function t(s) {
    return String(s == null ? '' : s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—‐‑‒−]/g, '-').replace(/[\xa0 -   ]/g, ' ')
      .replace(/[​‌‍﻿]/g, '').replace(/…/g, '...').replace(/[•‣◦⁃▪●]/g, '-').replace(/→/g, '->').replace(/←/g, '<-')
      .replace(/[^\x09\x0a\x0d\x20-\x7e\xa1-\xff]/g, '?');
  }
  var A = function (v) { return calc.isNum(v) ? calc.fmtR(v) : (v === 'N/A' || v === calc.NO_INFO ? v : v === 'Not found' || v === calc.NOT_ON_DOC ? calc.NOT_ON_DOC : '-'); };          // Studio 3.2 (item 10): "No information available" as it is          // Studio 3.0 (spec 4.1): "Not on document", never "Not found"
  var PM = function (v) { return calc.isNum(v) ? calc.fmtR(v) + ' p.m.' : A(v); };
  var AP = function (v) { return calc.isNum(v) ? calc.fmtPrem(v) : A(v); }, PMP = function (v) { return calc.isNum(v) ? calc.fmtPrem(v) + ' p.m.' : A(v); };          // Studio 3.1: premiums and monthly contributions with two decimals
  var PC = function (v) { return calc.isNum(v) ? calc.fmtPct(v) : (v === 'N/A' ? v : v === 'Not found' || v === calc.NOT_ON_DOC ? calc.NOT_ON_DOC : '-'); };
  var AC = function (x) { var p = calc.aciPoints(x); return !p.length ? '-' : (p.length === 1 && p[0] === calc.fmtAci(x) ? p[0] : p.map(function (t) { return '- ' + t; }).join('\n')); };          // the ACI as 1 to 3 short points (round 4), or the short wording itself                                          // the ACI as the document words it, or "10% fixed"
  var right = function (s, extra) { return Object.assign({ content: t(s), styles: Object.assign({ halign: 'right' }, extra || {}) }); };
  var center = function (s, extra) { return { content: t(s), styles: Object.assign({ halign: 'center' }, extra || {}) }; };

  function setText(doc, c, size, bold) { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(c[0], c[1], c[2]); }
  function table(doc, y, o) {
    var cs = {}; o.colw.forEach(function (w, i) { cs[i] = { cellWidth: w, halign: o.align && o.align[i] || 'right' }; });
    doc.autoTable({ startY: y, margin: { left: M, right: M, top: 4, bottom: 4 }, theme: 'grid', head: o.head, body: o.body, tableWidth: CW, columnStyles: cs,
      styles: { font: 'helvetica', fontSize: FS.body, cellPadding: { top: 2, bottom: 2, left: 2.2, right: 2.2 }, lineColor: LINE, lineWidth: 0.25, textColor: INK, overflow: 'linebreak', valign: 'middle' },
      headStyles: { fillColor: HEAD, textColor: DEEP, fontStyle: 'bold', fontSize: FS.head, halign: 'center', valign: 'bottom' }, didDrawCell: o.draw || undefined, rowPageBreak: 'avoid' });
    return doc.lastAutoTable.finalY;
  }

  /* ---------- the tab row ---------- */
  function tabRow(doc, current, pages, measuring) {
    var tabs = (pages && pages.tabs) || [{ id: 'cover', name: 'Cover', group: null, page: 1 }], w = CW / tabs.length, i = 0, j, g, width = function (txt, sz) { return typeof doc.getTextWidth === 'function' ? doc.getTextWidth(t(txt)) : String(txt).length * sz * 0.18; },
      fit = function (txt, maxW, size, min, bold, color) { var sz = size; setText(doc, color || DEEP, sz, bold); while (sz > min && width(txt, sz) > maxW) { sz -= 0.5; doc.setFontSize(sz); } return sz; };
    while (i < tabs.length) {                                                                                  // a heading over the tabs of each group that has a page
      g = tabs[i].group; j = i; while (j + 1 < tabs.length && tabs[j + 1].group === g) j++;
      if (g && (PDF_GROUP[g] || schema.groupsById[g])) {
        var x0 = M + i * w + 0.4, x1 = M + (j + 1) * w - 0.4, title = PDF_GROUP[g] || schema.groupsById[g].pdf;
        fit(title, x1 - x0, 6.5, 5, true); doc.text(t(title), (x0 + x1) / 2, TAB_Y - 1.4, { align: 'center' });
        doc.setDrawColor.apply(doc, ACCENT); doc.setLineWidth(0.3); doc.line(x0, TAB_Y - 0.6, x1, TAB_Y - 0.6); doc.setLineWidth(0.25); doc.setDrawColor.apply(doc, LINE);
      }
      i = j + 1;
    }
    tabs.forEach(function (tb, k) {
      var x = M + k * w, on = tb.id === current;
      doc.setFillColor.apply(doc, on ? ACCENT : PALE);
      doc.roundedRect(x + 0.4, TAB_Y, w - 0.8, TAB_H, 1.6, 1.6, 'F');
      fit(tb.name, w - 2, 7.5, 5, on, on ? [255, 255, 255] : DEEP);
      doc.text(t(tb.name), x + w / 2, TAB_Y + TAB_H / 2 + 1.1, { align: 'center' });
      if (!measuring) doc.link(x + 0.4, TAB_Y, w - 0.8, TAB_H, { pageNumber: tb.page });
    });
  }
  /* Studio 3.0 (docs/OVERVIEW-STUDIO-SPEC.md section 15): the PDF follows the MENU, page for page: Where the client is now (always printed; an empty page says so in one line), This review and Investments & goals (only when they
     hold something), Business (only when there is one). A page or tab with nothing to show is left off, never greyed. The number a page carries is its place among the pages printed. */
  var PDF_GROUP = { now: 'Where you are now', review: 'This review', biz: 'Business' };
  var PDF_PAGE = { 'policies': 'policies', 'group': 'group', 'investments': 'investments', 'now:retire': 'retire', 'other': 'other', 'now:needs': 'needs', 'review:servicing': 'servicing', 'review:new': 'newq', 'review:goals': 'goals', 'biz:main': 'business' };
  var SHORT = { policies: 'Risk policies', group: 'Group', investments: 'Investments', retire: 'Retirement', other: 'Medical aid etc.', needs: 'Needs & shortfall', servicing: 'Servicing', newq: 'New policies', goals: 'Investments & goals', business: 'Business' };
  function svQuotes(state) { var out = []; schema.BLOCKS.forEach(function (b) { if (b.servicing) calc.reviewQuotes(state, b.id).forEach(function (q) { out.push(q); }); }); return out; }
  function nbQuotes(state) { var out = []; ['fna', 'shortfallQuote', 'reduced', 'comparative'].forEach(function (id) { calc.reviewQuotes(state, id).forEach(function (q) { out.push(q); }); }); return out; }
  function goalsHold(state) { return calc.shownProposed(state).length > 0 || calc.active(state.blocks.goals.items).some(function (g) { return g.requested; }); }
  function seqOf(state) {
    return schema.PAGES.filter(function (p) {
      if (p.group === 'now') return true;
      if (p.id === 'review:servicing') return svQuotes(state).length > 0;
      if (p.id === 'review:new') return nbQuotes(state).length > 0;
      if (p.id === 'review:goals') return goalsHold(state);
      if (p.id === 'biz:main') return calc.business(state).shown;
      return false;
    }).map(function (p) { return { id: PDF_PAGE[p.id], page: p.id, title: p.title, group: p.group }; });
  }
  function pn(state, b) { return seqOf(state).map(function (x) { return x.id; }).indexOf(b.id) + 1; }
  function pageTitle(doc, text) { setText(doc, DEEP, FS.h1, true); doc.text(t(text), M, TOP + 6); return TOP + 14; }
  var AMBERTXT = [179, 107, 0];
  function note(doc, y, text, color) {
    setText(doc, color || MUTED, 8.5, false);
    var lines = doc.splitTextToSize ? doc.splitTextToSize(t(text), CW) : [t(text)];
    doc.text(lines, M, y + 3); return y + 3 + 4 * lines.length + 1;
  }
  function empty(doc, y, text) { setText(doc, MUTED, 10.5, false); doc.text(t(text), M, y + 5); return y + 10; }

  /* ---------- the cover ---------- */
  function cover(doc, state, H, measuring, pages) {
    tabRow(doc, 'cover', pages, measuring);
    var name = schema.clientFull(state) || 'New client', h = state.header, lg = FF.logo, top = H / 2 - 22, bottom = H / 2 + 33;
    doc.setFillColor(ACCENT[0], ACCENT[1], ACCENT[2]); doc.rect(0, top, W, bottom - top, 'F');
    if (lg && lg.data) { try { doc.addImage(lg.data, 'PNG', M, H - 34, 40, 40 * lg.h / lg.w); } catch (e) { /* the logo is optional */ } }
    setText(doc, [255, 255, 255], FS.name, true); doc.text(t(name), W / 2, H / 2 - 4, { align: 'center' });
    setText(doc, [255, 255, 255], 20, false); doc.text('Your financial overview', W / 2, H / 2 + 12, { align: 'center' });
    setText(doc, [255, 255, 255], 12, false);
    var bits = ['Prepared ' + (h.overviewDate || schema.todayDMY()), h.broker ? 'by Broker ' + h.broker : '', h.astuteDate ? 'Astute report: ' + h.astuteDate : ''].filter(Boolean).join('     ');
    doc.text(t(bits), W / 2, H / 2 + 26, { align: 'center' });
    return H;
  }

  /* ---------- the lines of a quote or a policy ---------- */
  function lineCells(l, aci, owner) {
    var tp = schema.lineTypesById[l.type] || schema.lineTypesById.other, need = l.type === 'child' ? 'Child care\n' + ((l.name || '') + ' ' + (l.sname || '')).trim() : l.type === 'debt' ? 'Debt\n' + [l.debt, l.bank].filter(Boolean).join(' - ') : l.type === 'other' ? (l.label || '') : tp.l;
    if (l.type !== 'other') need += '\n' + calc.accText(l);                  // spec 4.3: every need line says Accelerated or Standalone (Standalone unless the document says accelerated)
    var isNA = function (p, lump, monthly) { return l[p] === 'N/A' || (p === 'ip' && calc.cellVal(l, 'ip', 'monthly') === 'N/A') || (calc.notPart(l.type, p) && (!lump || calc.cellVal(l, p, 'lump') === 'N/A') && (!monthly || calc.cellVal(l, p, 'monthly') === 'N/A')); };          // spec 4.1: the benefit map
    var hasIP = l.type === 'debt' && calc.isNum(l.ip && l.ip.monthly) && l.ip.monthly > 0, any = !isNA('life', true, true) || !isNA('lsd', true, true);
    var tall = any ? (hasIP ? 22 : 17) : 9; if (l.type !== 'other') tall = Math.max(tall, 17);
    var pill = function (p, lump, monthly) {
      if (isNA(p, lump, monthly)) return right('N/A', { textColor: MUTED });
      var o = { p: p, lump: lump ? calc.cellVal(l, p, 'lump') : undefined, monthly: monthly ? calc.cellVal(l, p, 'monthly', owner) : undefined, label: tp.monthly, protector: p === 'ip' && hasIP };
      return { content: '', ov: o, styles: { minCellHeight: tall } };
    };
    var w = calc.waitVal(l), ab = calc.abiVal(l, owner || aci);
    return [{ content: t(need), styles: { halign: 'left', fontStyle: 'bold', minCellHeight: tall } }, { content: t(calc.termText(l, owner || aci, curState)), styles: { halign: 'left' } }, pill('life', true, true), pill('sev', true, false), pill('lsd', true, true), pill('ip', false, true),
      w === 'N/A' ? right('N/A', { textColor: MUTED }) : right(w || '-'), right(aci ? AC(aci) : '-'), right(PC(ab), ab === calc.NOT_ON_DOC ? { textColor: AMBERTXT } : undefined)];
  }
  /* The amounts of a BrightRock line are drawn by hand, in the cell: the lump sum, the monthly figure under it (in red) and what the monthly figure is called; an income protector amount ends in p.m., and a debt's carries the Instalment Protector note. */
  /* A green tick (we are the broker) or a red cross (another broker), drawn with lines: the standard PDF fonts have neither. */
  function mark(d, x, y, yes) {
    d.setLineWidth(0.75); var col = yes ? GREEN : RED; d.setDrawColor(col[0], col[1], col[2]);
    if (yes) { d.line(x, y + 1.7, x + 1.4, y + 3.1); d.line(x + 1.4, y + 3.1, x + 4.3, y - 0.3); } else { d.line(x, y, x + 3.4, y + 3.4); d.line(x + 3.4, y, x, y + 3.4); }
    d.setLineWidth(0.25); d.setDrawColor(LINE[0], LINE[1], LINE[2]);
  }
  function drawOv(data) {
    var o = data.cell && data.cell.raw && data.cell.raw.ov; if (!o || data.section !== 'body') return;
    var d = data.doc, c = data.cell, x = c.x + c.width - 2.2, y = c.y + 4.6;
    if (o.tick !== undefined) {
      mark(d, o.center ? c.x + c.width / 2 - 2 : c.x + 2.6, c.y + c.height / 2 - 1.7, o.tick);
      return;
    }
    function one(txt, size, color, bold) { setText(d, color, size, bold); d.text(t(txt), x, y, { align: 'right' }); y += size > 8 ? 4.5 : 3.4; }
    if (o.pol !== undefined) { one(o.pol, FS.body, INK, false); (o.desc || []).forEach(function (l) { one(l, FS.small, MUTED, false); }); return; }                  // a policy's amount with the description of the benefit under it
    if (o.p === 'ip') { one(PM(o.monthly), FS.body, INK, false); if (o.protector) { one('Instalment Protector', FS.small, MUTED, false); one('To be ceded to the bank', FS.small, RED, true); } return; }
    if (!calc.isNum(o.lump) && !calc.isNum(o.monthly) && o.lump !== calc.NOT_ON_DOC) { one('-', FS.body, MUTED, false); return; }
    one(A(o.lump), FS.body, INK, false);
    if (o.monthly === calc.NO_INFO) { one('No information', FS.small, RED, true); one('available', FS.small, RED, true); one(o.label, FS.small, MUTED, false); return; }          // Studio 3.2 (item 10)
    if (o.monthly !== undefined) { one(A(o.monthly), FS.body, RED, false); one(o.label, FS.small, MUTED, false); }
  }
  var LINES_W = [54, 30, 32, 26, 31, 33, 20, 29, 18];
  function ageHead(age) { return age ? '\nAge ' + age : ''; }
  function linesHead(age) { return [['Need', 'Term', 'Life cover', 'Severe illness', 'Lump sum disability' + ageHead(age), 'Income protector / sickness benefit' + ageHead(age), 'Waiting period', 'ACI', 'ABI']]; }
  function totalRows(tt, premium, rates, q, policy, bal) {
    var lc = policy === 'grid' ? 1 : 2;          // Studio 3.3 (item 2): the policy grid's label sits in its first column only
    var tot = function (label, cells, fill, reds) { return [{ content: t(label), colSpan: lc, styles: { halign: 'left', fontStyle: 'bold', fillColor: fill } }].concat(cells.map(function (c, i) { return { content: t(c), styles: { halign: 'right', fontStyle: 'bold', fillColor: fill, textColor: reds && reds[i] ? RED : INK } }; }), [{ content: '', colSpan: 4, styles: { fillColor: fill } }]); };
    var red = bal && !bal.ok ? [bal.red.life, false, bal.red.lsd, bal.red.ip] : null;          // Studio 3.2 (item 10): the income balance rule
    var rows = [tot('Total lump sum', [A(tt.life.lump), A(tt.sev.lump), A(tt.lsd.lump), ''], ORANGE), tot('Total income protected', [PM(tt.life.monthly), 'N/A', PM(tt.lsd.monthly), PM(tt.ip.monthly)], ORANGE, red)];
    if (red) rows.push([{ content: t(bal.sentence), colSpan: 9, styles: { halign: 'left', fontStyle: 'bold', textColor: RED, fillColor: [255, 255, 255], fontSize: FS.small + 1 } }]);
    var rf = q && q.terms ? ['life', 'sev', 'lsd', 'ip'].map(function (p) { return calc.refsTotal(q, p).map(function (r) { return r.text; }).join('\n'); }) : [];
    if (rf.some(Boolean)) rows.splice(2, 0, [{ content: t('Loadings and exclusions'), colSpan: 2, styles: { halign: 'left', fontStyle: 'bold', fillColor: [255, 255, 255] } }].concat(rf.map(function (c) { return { content: t(c), styles: { halign: 'right', fontStyle: 'bold', textColor: RED, fillColor: [255, 255, 255], fontSize: FS.small + 1 } }; }), [{ content: '', colSpan: 4, styles: { fillColor: [255, 255, 255] } }]));
    if (policy === 'grid') { rows.push([{ content: t('Monthly premium'), colSpan: 8, styles: { halign: 'left', fontStyle: 'bold', fillColor: BLUE } }, { content: t(AP(premium)), styles: { halign: 'right', fontStyle: 'bold', fillColor: BLUE } }]); return rows; }
    if (policy) { rows.push([{ content: t('Monthly premium'), colSpan: 7, styles: { halign: 'left', fontStyle: 'bold', fillColor: BLUE } }, { content: t(AP(premium)), colSpan: 2, styles: { halign: 'right', fontStyle: 'bold', fillColor: BLUE } }]); return rows; }          /* Studio 3.2 (item 3): a policy's premium at the right end */
    rows.push([{ content: t('Monthly premium' + (rates ? '   ' + rates : '')), colSpan: 3, styles: { halign: 'left', fontStyle: 'bold', fillColor: BLUE } }, { content: t(AP(premium)), colSpan: 2, styles: { halign: 'right', fontStyle: 'bold', fillColor: BLUE } }, { content: '', colSpan: 4, styles: { fillColor: BLUE } }]);
    return rows;
  }
  /* Studio 3.3 (item 2): a policy's lines use the policies table's own nine columns (Need with its term under it, the four pillars, Waiting period, ACI, ABI, Premium), so every pillar and total sits under that table's
     column; a quote's table is not touched (the quote table never changes). */
  var POL_W = [48, 32, 32, 32, 34, 19, 24, 14, 38];
  function gridRow(cells) { var need = cells[0], term = cells[1]; var n = Object.assign({}, need, { content: need.content + (term && term.content ? '\n' + term.content : '') }); return [n].concat(cells.slice(2), [right('')]); }
  function linesTable(doc, y, c, isPolicy, age) {
    var lines = calc.activeLines(c), body = lines.map(function (l) { return isPolicy ? gridRow(lineCells(l, c, c)) : lineCells(l, c, c); });
    if (isPolicy) {
      if (lines.length) body = body.concat(totalRows(calc.shownTotals(c), c.premium, null, c, 'grid', calc.incomeBalance(c)));
      if (!body.length) return y;
      return table(doc, y, { head: [['Need\nTerm', 'Life cover', 'Severe illness', 'Lump sum disability' + ageHead(age), 'Income protector / sickness benefit' + ageHead(age), 'Waiting period', 'ACI', 'ABI', 'Premium'].map(function (h, i) { return i ? { content: h, styles: { halign: 'right' } } : h; })], body: body, colw: POL_W, align: ['left'], draw: drawOv });
    }          // spec 4.3: a policy's lines show its ACI too
    if (!isPolicy || lines.length) body = body.concat(totalRows(calc.shownTotals(c), c.premium, isPolicy ? null : c.rates, c, isPolicy, calc.incomeBalance(c)));          // spec 4.4 (Studio 3.1: a policy too): the printed totals where the document printed them
    if (!body.length) return y;
    return table(doc, y, { head: linesHead(age), body: body, colw: LINES_W, align: ['left', 'left'], draw: drawOv });
  }

  /* ---------- quotes ---------- */
  var BADGE = { pending: [[253, 239, 207], [143, 82, 0]], accepted: [[223, 240, 227], GREEN], notaccepted: [[251, 227, 224], RED], declined: [[251, 227, 224], RED], medical: [[251, 227, 224], RED], underwriting: [[225, 242, 250], DEEP] };
  function quoteHeader(doc, y, q, state) {
    var b = BADGE[calc.statusClass(q, state)] || BADGE.pending, got = state && calc.liveCounter(state, q), refused = !!got && calc.counterDead(state, q), label = refused ? 'Counter offer not accepted' : calc.statusText(q), bw = Math.max(48, label.length * 2.5 + 8);          // the badge stays short: a counter offer received is said in the line beside it
    doc.setFillColor.apply(doc, b[0]); doc.setDrawColor.apply(doc, b[1]); doc.setLineWidth(0.4); doc.roundedRect(M, y, bw, 8, 1.8, 1.8, 'FD');
    setText(doc, b[1], 9.5, true); doc.text(t(label), M + bw / 2, y + 5.4, { align: 'center' });
    var n = '', kind = '';
    setText(doc, INK, FS.sub, true);
    doc.text(t(calc.quoteHeading(q)), M + bw + 5, y + 5.6);          // Studio 3.0 (spec 8 parts 1 and 2): "<Insurer> <kind> <number> · <date> · R<premium> p.m."
    if (got && !refused) { setText(doc, DEEP, FS.sub, true); doc.text(t(got.status === 'accepted' ? 'Counter offer accepted' : 'Counter offer received'), M + 1, y + 13); return y + 17; }          // said on a line of its own: beside the long badge it ran off the page
    return y + 12;
  }
  function cmpTable(doc, y, q) {
    var m = q.cmp; if (!m) return y;
    setText(doc, DEEP, FS.sub, true); doc.text('Your change moment pay-out', M, y + 5); y += 8;
    if (!(m.rows && m.rows.length)) return note(doc, y, m.reason || 'The insurer gave no change moment pay-out for this quote.');
    var cb = calc.cmpBlock(m);          // Studio 3.3 (item 4): the guide's own summary block
    y = table(doc, y, { head: [['', 'Today', 'Projected value at your change moment date', 'Pay-out date']], colw: [90, 50, 80, 53], align: ['left', 'right', 'right', 'right'],
      body: cb.rows.map(function (r) { return [{ content: t(r.label), styles: { halign: 'left', fontStyle: r.key === 'total' ? 'bold' : 'normal' } }, right(A(r.today)), right(A(r.projected)), right(r.payout)]; }) });
    cb.lines.forEach(function (x) { y = note(doc, y + 1, x); });
    return note(doc, y + 1, 'Retirement part: paid monthly for 10 years from the month after the policy anniversary that follows age 65 (so about 65 to 75), growing 5% a year. Childcare part: a once-off lump sum for each child when their childcare cover ends. Only paid if you are alive and the linked cover is still in place.');
  }
  function compareTable(doc, y, state, q) {
    var c = calc.compare(state, q); setText(doc, DEEP, FS.sub, true); doc.text('Compared with what you have now', M, y + 5); y += 8;
    var row = function (label, r, d) { var f = function (v) { return right(d ? calc.fmtDiff(v) : A(v), d ? { fontStyle: 'bold', fillColor: PALE } : {}); }; return [{ content: label, styles: { halign: 'left', fontStyle: d ? 'bold' : 'normal', fillColor: d ? PALE : [255, 255, 255] } }, f(r.life), f(r.sev), f(r.lsd), f(r.ip), f(r.premium)]; };
    return table(doc, y, { head: [['', 'Life cover', 'Severe illness', 'Lump sum disability', 'Income protector p.m.', 'Monthly premium']], colw: [63, 42, 42, 42, 42, 42], align: ['left', 'right', 'right', 'right', 'right', 'right'],
      body: [row('What you have now', c.now), row('This quote', c.quote), row('Difference', c.diff, true)].concat(c.after ? [row(c.after.label, c.after)] : []) });
  }
  /* The underwriting decision of a counter offer (round 1.3, Paul 25 November): the decision and ONE plain summary, "Underwriting terms of the counter offer letter": the loadings of the pillars that carry one, the ONE reason for them, and every exclusion
     once with the pillars it covers and the insurer's own wording. The same words as the screen and the Presentation (calc.termsSummary). A reason read from the e-mail and not yet checked prints too, as an amber term does. */
  function uwSummaryPDF(doc, y, q) {
    var sm = calc.termsSummary(q, { client: true }); if (!sm.loadings.length && !sm.exclusions.length) return y;
    setText(doc, DEEP, FS.sub, true); doc.text('Underwriting decision', M, y + 5); y += 8;
    if (sm.decision) y = note(doc, y, 'Decision: ' + sm.decision + '.', GREEN);
    y = note(doc, y + 1, 'Underwriting terms of the counter offer letter: ' + sm.heading + '.', DEEP);
    if (sm.loadings.length) y = table(doc, y + 1, { head: [['Loading on', 'Loading']], colw: [60, 213], align: ['left', 'left'],
      body: sm.loadings.map(function (l) { return [{ content: t(l.label), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(l.texts.join(', ')), styles: { halign: 'left', fontStyle: 'bold', textColor: RED } }]; }) }) + 2;
    var rs = sm.reason; if (rs) y = note(doc, y, 'Reason: ' + rs.text + (rs.src && rs.src.kind === 'uwemail' ? ' (underwriter\'s e-mail' + (rs.src.date ? ', ' + rs.src.date : '') + ')' : ''), INK) + 1;
    if (sm.exclusions.length) y = table(doc, y + 1, { head: [['No.', 'Benefits it covers', 'What it means']], colw: [16, 52, 205], align: ['left', 'left', 'left'],
      body: sm.exclusions.map(function (e) { return [{ content: t(e.no), styles: { halign: 'left', fontStyle: 'bold', textColor: RED } }, { content: t(e.benefit), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(e.what), styles: { halign: 'left' } }]; }) }) + 2;
    return y;
  }
  /* The insurer's terms once the client has accepted and the insurer has answered (round 1.1): standard rates say just that; loadings and exclusions are listed with their reasons. Nothing for a quote still pending or declined. */
  function uwBlock(doc, y, q) {
    if (q.counterOf) return uwSummaryPDF(doc, y, q);
    var counter = !!q.counterOf, tm0 = q.terms || {}, u = counter ? ((tm0.loadings || []).length || (tm0.exclusions || []).length ? 'both' : null) : calc.uwOf(q); if (!u || u === 'pending' || schema.UW_DECLINED.indexOf(u) >= 0) return y;
    setText(doc, DEEP, FS.sub, true); doc.text(counter ? 'Underwriting terms of the counter offer' : 'Underwriting outcome', M, y + 5); y += 8;
    if (u === 'standard') return note(doc, y, 'Accepted at standard rates.', GREEN);
    if (!counter) y = note(doc, y, schema.uwLabel[u] + '.', GREEN);
    var tm = q.terms || {}, ls = Array.isArray(tm.loadings) ? tm.loadings : [], es = Array.isArray(tm.exclusions) ? tm.exclusions : [];
    if ((u === 'loadings' || u === 'both') && ls.length) y = table(doc, y + 1, { head: [['Loading on', 'Percentage added', 'Reason', 'The reason in words']], colw: [60, 36, 36, 141], align: ['left', 'right', 'left', 'left'],
      body: ls.map(function (r) { var ng = schema.needGroupById[r.need]; return [{ content: t((calc.termBenefit(r) || '') + (ng ? '\n' + ng.l : '')), styles: { halign: 'left', fontStyle: 'bold' } }, right(calc.isNum(r.pct) ? calc.fmtPct(r.pct) : '-'), { content: t(schema.loadingKindLabel[r.kind] || ''), styles: { halign: 'left' } }, { content: t(r.reason || ''), styles: { halign: 'left' } }]; }) }) + 2;
    var withNo = es.some(function (r) { return r && r.no; });
    if ((u === 'exclusions' || u === 'both') && es.length) y = table(doc, y + 1, withNo ? { head: [['No.', 'Benefit', 'What is excluded', 'Type']], colw: [16, 52, 126, 79], align: ['left', 'left', 'left', 'left'],
      body: es.map(function (r) { return [{ content: t(r.no || ''), styles: { halign: 'left', fontStyle: 'bold', textColor: RED } }, { content: t(calc.termBenefit(r)), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(r.what || ''), styles: { halign: 'left' } }, { content: t(r.why || ''), styles: { halign: 'left' } }]; }) } : { head: [['Benefit', 'What is excluded', 'Why']], colw: [60, 108, 105], align: ['left', 'left', 'left'],
      body: es.map(function (r) { return [{ content: t(r.benefit || ''), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(r.what || ''), styles: { halign: 'left' } }, { content: t(r.why || ''), styles: { halign: 'left' } }]; }) }) + 2;
    return y;
  }
  /* The head of a counter offer (round 1.2): what it is, the letter, its expiry, the premium before and after, and what the letter says beyond the terms. */
  function counterHead(doc, y, state, q) {
    var root = calc.parentOf(state, q); if (!root) return y;
    var off = q.offer || {}, pr = calc.counterPremium(state, q), parts = ['Counter offer to ' + calc.quoteRef(root), off.expires ? 'the revised proposal expires ' + off.expires : ''].filter(Boolean);
    y = note(doc, y, parts.join('   |   '), DEEP);
    if (pr && calc.isNum(pr.before) && calc.isNum(pr.after)) y = note(doc, y, 'Premium: before ' + A(pr.before) + ' p.m.   |   after ' + A(pr.after) + ' p.m.   |   difference ' + calc.fmtDiff(pr.diff) + (calc.isNum(pr.pct) ? ' (' + (pr.pct > 0 ? '+' : pr.pct < 0 ? '-' : '') + Math.abs(pr.pct) + '%)' : ''), INK);
    if (off.notes) y = note(doc, y, 'The letter also says: ' + off.notes, RED);
    return y;
  }
  /* Which of the client's current policies a quote replaces, in red (round 1.1). A quote the client did not accept, or the insurer declined, prints nothing about it. */
  function replLines(doc, y, state, q) {
    if (calc.dead(q) || q.counterOf || calc.counterDead(state, q)) return y;                                          // a counter offer is the same replacement: it is told once, under the quote the client accepted, naming the counter offer
    var r = calc.replOf(q), ids = {}, live = calc.effectiveQuote(state, q); calc.policies(state).forEach(function (e) { ids[e.item.id] = e; });
    if (r.answer === 'no') return note(doc, y, 'This quote does not replace any of your existing policies.');
    var picks = r.answer === 'yes' ? r.policies.map(function (id) { return ids[id]; }).filter(function (e) { return e && !calc.chainIds(state, q)[e.item.id]; }) : [];
    if (!picks.length) return y;
    setText(doc, DEEP, FS.sub, true); doc.text('Replacing your existing policies', M, y + 5); y += 8;
    picks.forEach(function (e) { y = note(doc, y, calc.policyRef(e.item) + ' will be replaced by ' + calc.quoteRef(live), RED); });
    return y;
  }
  function changesPart(doc, y, state, q) {
    var c = calc.servicingChanges(state, q); if (!c.bright) return y;
    setText(doc, DEEP, FS.sub, true); doc.text('What changes', M, y + 5); y += 8;
    if (!c.sentences.length) return note(doc, y, 'Nothing changed on any need.', INK);
    c.sentences.forEach(function (x) { y = note(doc, y, '\u2022 ' + x.text, INK); });
    return y;
  }

  /* ---------- the other blocks ---------- */
  function policiesPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), ps = calc.policies(state), pt = calc.policyTotals(state), age = state.header.disabilityAge ? '\nAge ' + state.header.disabilityAge : '';
    if (!ps.length) return empty(doc, y, 'No personal risk policies in place.');
    var ri = calc.replacementInfo(state);
    var tickCell = function (e) {
      var it = e.item;
      var src = it.src && it.src.kind === 'astute' ? 'Astute' + (it.src.date ? ' ' + it.src.date : '') : '';
      return { content: t(calc.nameNo(it.insurer, it.policyNo) + '\n' + [it.product, it.doc ? 'Start ' + it.doc : '', calc.schedWord(it)].filter(Boolean).join('  |  ')), ov: { tick: !!it.wr }, styles: { halign: 'left', fontStyle: 'bold', cellPadding: { top: 2, bottom: 2, left: 9, right: 2 } } };
    };
    /* the red notes of a policy (replaced by a quote / will not be replaced, then the broker on record) are a table row of their own under it, so the table makes the room and nothing is drawn over the policy's text (round 1.1) */
    var noteRows = function (e) {
      var pn = calc.policyNote(state, e, ri), out = [], mk = function (txt, red) { return [{ content: t(txt), colSpan: 9, styles: { halign: 'left', fontStyle: red ? 'bold' : 'normal', textColor: red ? RED : MUTED, fontSize: FS.small + 1, fillColor: [255, 255, 255], cellPadding: { top: 1.2, bottom: 1.6, left: 9, right: 2 } } }]; };
      var pc = calc.pendingChange(state, e.item); if (pc) out.push([{ content: t('Pending: ' + pc.text), colSpan: 9, styles: { halign: 'left', fontStyle: 'bold', textColor: AMBERTXT, fontSize: FS.small + 1, fillColor: [255, 255, 255], cellPadding: { top: 1.2, bottom: 1.6, left: 9, right: 2 } } }]);          // round 2.7: an accepted change not in force yet
      if (!pn) return out;
      out.push(mk(pn.text, true)); if (pn.brokerText) out.push(mk(pn.brokerText, pn.record === 'moves' && !pn.date));
      return out;
    };
    var rows = ps.map(function (e) {
      var tt = calc.totals(e.item), has = calc.activeLines(e.item).length, w = (calc.activeLines(e.item).filter(function (l) { return l.waiting && l.waiting !== 'N/A'; })[0] || {}).waiting;
      /* a very short description of each benefit, read from the schedule, in small grey under its amount (up to three short lines, never cut mid-word) */
      var bn = e.item.benefits || {}, cw = { life: 32, sev: 32, lsd: 32, ip: 34 }, dl = {}, most = 0;
      ['life', 'sev', 'lsd', 'ip'].forEach(function (k) { dl[k] = []; if (bn[k]) { setText(doc, MUTED, FS.small, false); dl[k] = doc.splitTextToSize(t(bn[k]), cw[k] - 3.5); if (dl[k].length > 3) { dl[k] = dl[k].slice(0, 3); dl[k][2] = dl[k][2].replace(/\s*\S*$/, '') + '...'; } } most = Math.max(most, dl[k].length); });
      var amtCell = function (k, txt) { return most ? { content: '', ov: { pol: txt, desc: dl[k] }, styles: { minCellHeight: 7.6 + 3.4 * most } } : right(txt); };
      return [[tickCell(e), amtCell('life', has ? A(tt.life.lump) : '-'), amtCell('sev', has ? A(tt.sev.lump) : '-'), amtCell('lsd', has ? A(tt.lsd.lump) : '-'), amtCell('ip', has ? PM(tt.ip.monthly) : '-'), right(w || '-'), right(AC(e.item)), right(calc.abiList(e.item) || '-'), right(AP(e.item.premium))]].concat(noteRows(e));
    }).reduce(function (a, b) { return a.concat(b); }, []);
    var tot = function (label, tt, prem, fill) { var f = function (s) { return right(s, { fontStyle: 'bold', fillColor: fill }); }; return [{ content: t(label), styles: { halign: 'left', fontStyle: 'bold', fillColor: fill } }, f(A(tt.life.lump)), f(A(tt.sev.lump)), f(A(tt.lsd.lump)), f(PM(tt.ip.monthly)), f(''), f(''), f(''), f(AP(prem))]; };
    rows.push(tot('Total', pt.all, pt.premium.all, ORANGE));          // Studio 3.0 (spec 3): one Total row
    /* round 2.4: a heading sits over its figures (right-aligned like them), and the totals rows sit under the same columns */
    y = table(doc, y, { head: [['Policy', 'Life cover', 'Severe illness', 'Lump sum disability' + age, 'Income protector / sickness benefit' + age, 'Waiting period', 'ACI', 'ABI', 'Premium'].map(function (h, i) { return i ? { content: h, styles: { halign: 'right' } } : h; })], colw: POL_W, align: ['left'], body: rows, draw: drawOv });
    ps.forEach(function (e) {
      var lines = calc.activeLines(e.item); if (!lines.length) return;          // Studio 3.1 (fault 1): every policy with lines has its table and its three totals rows
      setText(doc, DEEP, FS.sub, true); doc.text(t(calc.nameNo(e.item.insurer, e.item.policyNo) + (e.item.product ? ' \u00b7 ' + e.item.product : '')), M, y + 10);
      y = linesTable(doc, y + 12, e.item, true, e.item.ipAge || state.header.disabilityAge);
      if (e.item.cmp) y = cmpTable(doc, y + 4, e.item);                                                // a BrightRock policy whose pay-out guide is on file shows it under its lines
    });
    return y;
  }
  /* Round 2.9: Retirement funds (rulebook section 5): Fund / Start date / Value / Date (year in brackets when older) / Contributions / Rate of return, with a total. */
  /* Round 2.9: the Business (rulebook section 9), from the Fact Find: the business, its partners, its policies and this review's business quotes (what is still needed is for the adviser: not printed). */
  /* ---------- Studio 3.0: every quote in the nine parts of spec section 8 (the amber notes and checks are never printed) ---------- */
  /* the Instalment Protector note is part of the quote table (golden): every page that prints a quote's lines prints it */
  function ipNote(doc, y, q) {
    return calc.activeLines(q).some(function (l) { return l.type === 'debt' && calc.isNum(l.ip && l.ip.monthly) && l.ip.monthly > 0; }) ? note(doc, y, 'Instalment Protector: if you are retrenched, the insurer pays each debt\'s instalment straight to the bank, for a period set by the insurer\'s rules.') : y;
  }
  function quoteBlock(doc, y, state, q) {
    y = quoteHeader(doc, y, q, state);
    var er = calc.earlierOf(state, q); if (er) y = note(doc, y, er.text, AMBERTXT);
    var sv = calc.isServicing(q);
    if (sv) { var pol = calc.servicingPolicy(state, q); y = note(doc, y, pol ? 'On ' + calc.policyRef(pol) : 'Not tied to a current policy', DEEP); if (String(q.reason || '').trim()) y = note(doc, y, 'Reason: ' + String(q.reason).trim(), INK); }
    var age = q.disabilityAge || state.header.disabilityAge, det = [q.rates ? 'Rates: ' + q.rates : '', age ? 'Disability to age ' + age : '', calc.fmtAci(q) ? 'ACI ' + calc.fmtAci(q) : '', calc.isNum(q.premium) ? 'Monthly premium ' + calc.fmtPrem(q.premium) : ''].filter(Boolean);
    if (det.length) y = note(doc, y, det.join('   |   '), INK);
    y = linesTable(doc, y, q, false, age) + 3;
    y = ipNote(doc, y, q);
    if (q.counterOf) y = counterHead(doc, y + 2, state, q);
    y = cmpTable(doc, y + 2, q);
    if (!(q.counterOf && !calc.activeLines(q).length)) y = compareTable(doc, y + 3, state, q);
    if (sv) y = changesPart(doc, y + 3, state, q);
    y = uwBlock(doc, y + 3, q);
    if (!sv) y = replLines(doc, y + 2, state, q);
    return y;
  }
  function chainOf(state, q, block) { return [q].concat(calc.counterOffers(state, q).filter(function (c) { return calc.shownQuotes(state, block).indexOf(c) >= 0; })); }
  function servicingPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), by = {}, order = [];
    svQuotes(state).forEach(function (q) { var pol = calc.servicingPolicy(state, q), k = pol ? pol.id : 'none'; if (!by[k]) { by[k] = { pol: pol, qs: [] }; order.push(k); } by[k].qs.push(q); });
    order.forEach(function (k, gi) {
      var g = by[k]; if (gi) y += 6;
      setText(doc, DEEP, FS.sub + 2, true); doc.text(t(g.pol ? calc.policyRef(g.pol) : 'Not tied to a current policy'), M, y + 6); y += 10;
      g.qs.forEach(function (q, i) { chainOf(state, q, schema.blockOfQuote[q.kind]).forEach(function (x, j) { if (i || j) y += 6; y = quoteBlock(doc, y, state, x); }); });
    });
    return y;
  }
  function newPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title);
    nbQuotes(state).forEach(function (q, i) { chainOf(state, q, schema.blockOfQuote[q.kind]).forEach(function (x, j) { if (i || j) y += 6; y = quoteBlock(doc, y, state, x); }); });
    return y;
  }
  /* ---------- 7.2 Group benefits: the five fixed rows, one line per scheme ---------- */
  function groupPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), gs = calc.groupItems(state).filter(function (g) { return g.kind === 'risk'; });
    if (!gs.length) return empty(doc, y, 'No group benefits in place.');
    if (!gs.some(calc.groupHasFigures) && !calc.groupItems(state).some(function (g) { return calc.isNum(g.lifeMultiple); })) return empty(doc, y, 'No group benefit figures are on file.');          // Studio 3.3 (item 3): never a table of nothing
    if (calc.groupYearNote(state)) y = note(doc, y, calc.groupYearNote(state), INK);          /* Studio 3.2 (item 4): which year these benefits are */
    calc.groupItems(state).forEach(function (g) { calc.groupDetail(g).forEach(function (d) { y = note(doc, y, (calc.tradeName(g.provider) || 'Group scheme') + ': ' + d.text, d.check ? AMBERTXT : INK); }); });
    var ROWS = [['life', 'Group life cover'], ['sev', 'Severe illness'], ['lsd', 'Lump sum disability'], ['ip', 'Income disability (p.m.)'], ['funeral', 'Funeral cover']];
    var cellOf = function (g, k) {
      var c = g[k], zero = g.astuteZero && g.astuteZero.list && g.astuteZero.list.indexOf(k) >= 0, has = c && calc.isNum(c.amount) && c.amount > 0;
      var src = c && c.from === 'astute' ? 'Astute ' + (c.date || '') : (g.statementDate ? 'Statement ' + g.statementDate : (g.src && g.src.kind === 'factfind' ? 'Fact Find' : '')), d = c && c.from === 'astute' ? c.date : g.statementDate, yr = calc.olderYear(state, d);
      return { amount: has ? (k === 'ip' ? PM(c.amount) : A(c.amount)) : (zero ? 'Not supplied' : '-'), ends: c && c.endAge != null && c.endAge !== '' && c.endAge !== 'Not found' ? (/^\d+$/.test(String(c.endAge)) ? 'To age ' + c.endAge : String(c.endAge)) : '-', wait: k === 'ip' ? (g.ipWaiting || '-') : 'N/A', src: has || zero ? src + (yr ? '  [' + yr + ']' : '') : '-' };
    };
    var body = ROWS.map(function (r) {
      var cs = gs.map(function (g) { return cellOf(g, r[0]); }), join = function (f) { return cs.map(f).join('\n'); };
      return [{ content: t(r[1]), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(gs.map(function (g) { return calc.tradeName(g.provider) || 'Group scheme'; }).join('\n')), styles: { halign: 'left' } }, right(join(function (c) { return c.amount; })), right(join(function (c) { return c.ends; })), right(join(function (c) { return c.wait; })), { content: t(join(function (c) { return c.src; })), styles: { halign: 'left' } }];
    });
    return table(doc, y, { head: [['Benefit', 'Provider', 'Amount', 'Ends at', 'Waiting period', 'Source and date']], colw: [55, 50, 40, 32, 30, 66], align: ['left', 'left'], body: body });
  }
  /* ---------- 7.3 Investments (discretionary only) ---------- */
  function srcLine(vs, date, state) { var k = vs && vs.kind, d = (vs && vs.date) || date || '', w = k === 'astute' ? 'Astute' : k === 'factfind' ? 'Fact Find' : k ? 'Statement' : '', yr = calc.olderYear(state, d); return w ? w + (d ? ' ' + d : '') + (yr ? '  [' + yr + ']' : '') : '-'; }
  function investmentsPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), items = calc.discretionary(state), pi = calc.personalInvestments(state);
    if (!items.length) return empty(doc, y, 'No personal investments in place.');
    var rows = items.map(function (i) {
      return [{ content: t(calc.tradeName(i.provider) + '\n' + (i.product || '')), ov: { tick: !!i.wr }, styles: { halign: 'left', fontStyle: 'bold', cellPadding: { top: 2, bottom: 2, left: 9, right: 2 } } }, center(i.policyNo || '-'), center(i.startDate || '-'), right(A(i.gross)), { content: t(srcLine(i.valueSource, i.valueDate, state)), styles: { halign: 'left' } },
        right(calc.isNum(i.monthly) ? PMP(i.monthly) : '-'), right(calc.isNum(i.returnRate) ? PC(i.returnRate) + (i.returnBasis ? '\n' + t(i.returnBasis) : '') : '-')];
    });
    var f = function (s2) { return right(s2, { fontStyle: 'bold', fillColor: ORANGE }); };
    rows.push([{ content: 'Total', styles: { halign: 'left', fontStyle: 'bold', fillColor: ORANGE } }, f(''), f(''), f(A(pi.gross)), f(''), f(PMP(pi.monthly)), f('')]);
    return table(doc, y, { head: [['Investment', 'Policy number', 'Start date', 'Value', 'Value date and source', 'Contribution p.m.', 'Rate of return']], colw: [62, 32, 28, 34, 48, 34, 35], align: ['left'], body: rows, draw: drawOv });
  }
  /* ---------- 7.4 Retirement funds ---------- */
  function retirePage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), fs = calc.retirementFunds(state), tt = calc.fundTotals(state);
    if (!fs.length) return empty(doc, y, 'No retirement funds in place.');
    var rows = fs.map(function (f) {
      var ee = calc.isNum(f.employee) ? PMP(f.employee) : (f.employerFund ? 'R p.m. - POI needed' : '-'), er = f.employer === 'N/A' ? 'N/A' : (calc.isNum(f.employer) ? PMP(f.employer) : 'R p.m. - POI needed');
      return [{ content: t(calc.tradeName(f.provider) + '\n' + (f.product || '') + (f.employerFund ? '\nThrough employer' : '')), styles: { halign: 'left', fontStyle: 'bold' } }, center(f.type), center(f.policyNo || '-'), center(f.startDate || '-'), right(A(f.value)), { content: t(srcLine(f.source, f.date, state)), styles: { halign: 'left' } },
        right(ee + (f.words ? '\n' + t(f.words) : '')), right(er), right(calc.isNum(f.rate) ? PC(f.rate) + (f.basis ? '\n' + t(f.basis) : '') : '-')];
    });
    var f2 = function (s2) { return right(s2, { fontStyle: 'bold', fillColor: ORANGE }); };
    rows.push([{ content: 'Total', styles: { halign: 'left', fontStyle: 'bold', fillColor: ORANGE } }, f2(''), f2(''), f2(''), f2(A(tt.value)), f2(''), f2(tt.poiNeeded && !(calc.isNum(tt.employee) && tt.employee > 0) ? 'POI needed' : PMP(tt.employee) + (tt.poiNeeded ? '\nPOI needed' : '')), f2(tt.poiNeeded && !(calc.isNum(tt.employer) && tt.employer > 0) ? 'POI needed' : PMP(tt.employer) + (tt.poiNeeded ? '\nPOI needed' : '')), f2('')]);
    y = table(doc, y, { head: [['Fund', 'Type', 'Policy number', 'Start date', 'Value', 'Value date and source', 'Employee contribution p.m.', 'Employer contribution p.m.', 'Rate of return']], colw: [46, 22, 26, 24, 28, 36, 32, 30, 29], align: ['left'], body: rows });
    y = note(doc, y + 1, 'Total employee contributions: ' + calc.poiTotal(tt.employee, tt.poiNeeded, ' (POI needed for a fund with no payslip)') + '.', INK);
    return note(doc, y, 'Total employer contributions: ' + calc.poiTotal(tt.employer, tt.poiNeeded, ' (POI needed)') + '.', INK);
  }
  /* ---------- 7.5 Medical aid, will & short-term: one row each ---------- */
  function otherPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), items = calc.active(state.blocks.other.items), by = function (k) { return items.filter(function (x) { return x.key === k; })[0]; };
    var holds = function (it) { return !!it && (['company', 'product', 'policyNo'].some(function (k) { return String(it[k] == null ? '' : it[k]).trim() !== ''; }) || calc.isNum(it.premium)); };
    var fo = (state.factFind && state.factFind.facts && state.factFind.facts.other) || {}, ans = { medical: fo.ma, gap: fo.gap, will: fo.will, shortterm: fo.shortterm };
    var will = by('will'), leg = by('legacy'), same = will && holds(leg) && (!holds(will) || calc.norm(calc.tradeName(will.company)) === calc.norm(calc.tradeName(leg.company)));
    var rows = [['medical', 'Medical aid', 'No medical aid.'], ['gap', 'Gap cover', 'No gap cover.'], ['will', 'Will', 'No will recorded.'], ['legacy', 'Legacy protection plan', ''], ['shortterm', 'Short-term insurance', 'No short-term insurance recorded.']].filter(function (r) { var it = by(r[0]); return it && (r[0] !== 'legacy' || (holds(it) && !same)); }).map(function (r) {
      var it = by(r[0]), w = r[0] === 'will' && same ? leg : null, has = holds(it) || !!w, a = String((ans[r[0]] || {}).value || ''), bk = (ans[r[0]] || {}).broker;
      var prov = has ? (calc.tradeName(it.company) || (w && calc.tradeName(w.company)) || '-') : (/^(no|none)$/i.test(a) ? r[2] : '-')          /* "No gap cover." only when the Fact Find says none */;
      var plan = [it.product, it.policyNo].filter(Boolean).join('  |  ') + (w ? ' Legacy plan ' + [w.product, w.policyNo].filter(Boolean).join(' ') : '');
      var broker = it.wr ? 'WR (Paul K)' : (bk && !/^(other broker|paul k)$/i.test(bk) ? bk : (has ? 'Another broker' : '-'));
      return [{ content: t(r[1]), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(prov), styles: { halign: 'left' } }, { content: t(plan || '-'), styles: { halign: 'left' } }, { content: t(broker), styles: { halign: 'left' } }, { content: t(String(it.note || '') + (r[0] === 'shortterm' ? (it.note ? '  |  ' : '') + 'Managed by Cameron Maritz' : '')), styles: { halign: 'left', fontSize: FS.small + 1 } }];
    });
    return table(doc, y, { head: [['Item', 'Provider', 'Plan / detail', 'Broker', 'Note']], colw: [48, 52, 52, 36, 85], align: ['left', 'left', 'left', 'left', 'left'], body: rows });
  }
  /* ---------- 7.6 Needs & shortfall ---------- */
  function needsPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), fs = calc.fnaShown(state), s = calc.shortfall(state), ry = schema.reviewYear(state);
    if (!fs) return empty(doc, y, 'No FNA on file.');
    var q = fs.quote, d = schema.parseDMY(q.date);
    setText(doc, fs.last ? AMBERTXT : DEEP, FS.sub + 1, true);
    doc.text(t(fs.last ? 'No ' + ry + ' FNA on file - the latest FNA is from ' + (d ? d.y : 'an earlier year') + (q.date ? ' (' + q.date + ')' : '') : (d ? d.y : ry) + ' FNA' + (q.date ? ' (' + q.date + ')' : '')), M, y + 5); y += 8;
    y = note(doc, y, [calc.tradeName(q.insurer), 'FNA', q.number].filter(Boolean).join(' ') + '', INK);          /* no premium on the Needs page: the Studio and the Presentation show none (and a last FNA carries none: the rulebook); the quote's premium is on New policy quotes */
    y = ipNote(doc, linesTable(doc, y, q, false, q.disabilityAge || state.header.disabilityAge) + 3, q) + 1;
    if (q.cmp) y = cmpTable(doc, y + 2, q) + 2;          // Studio 3.3 (item 4): the FNA's change moment pay-out, as on the Studio and the Presentation
    setText(doc, DEEP, FS.sub + 1, true); doc.text('Shortfall', M, y + 5); y += 8;
    var rows = [['life', 'Life cover'], ['sev', 'Severe illness'], ['lsd', 'Lump sum disability'], ['ip', 'Income protector (R p.m.)']].map(function (r) {
      var k = r[0], life = k === 'life', v = function (n) { return k === 'ip' ? PM(n) : A(n); };
      return [{ content: r[1], styles: { halign: 'left', fontStyle: 'bold' } }, right(v(s.fna[k])), right(s.group[k] ? v(s.group[k]) : '-'), right(life && s.pi.gross ? A(s.pi.gross) : '-'), right(life && s.rf.value ? A(s.rf.value) : '-'), right(v(s.cover[k])), right(v(s.short[k]), { fontStyle: 'bold', fillColor: ORANGE })];
    });
    y = table(doc, y, { head: [['Pillar', 'Need', 'Group benefits', 'Investments', 'Retirement funds', 'Current cover', 'Shortfall']], colw: [55, 36, 36, 36, 38, 36, 36], align: ['left'], body: rows });
    y = note(doc, y + 1, 'Worked out from the ' + (d ? d.y + ' ' : '') + 'FNA' + (q.date ? ' (' + q.date + ')' : '') + '. Your investments and retirement funds count towards the life cover shortfall; your group benefits count towards their own cover. Your personal risk policies are not counted.');
    var sq = calc.mainQuotes(state, 'shortfallQuote').length ? 'New policy quotes' : (calc.mainQuotes(state, 'svShortfall').length ? 'Servicing quotes' : '');
    return sq ? note(doc, y, 'Shortfall quote: see ' + sq + '.', INK) : y;
  }
  /* ---------- 11 Investments & goals ---------- */
  function goalsPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), items = calc.shownProposed(state), gl = calc.active(state.blocks.goals.items);
    if (items.length) {
      setText(doc, DEEP, FS.sub + 1, true); doc.text('Proposed investments', M, y + 5); y += 8;
      y = table(doc, y, { head: [['Type', 'Provider', 'Quote number', 'Lump sum', 'Monthly', 'Net invested', 'ACI']], colw: [55, 50, 38, 34, 34, 34, 28], align: ['left', 'left', 'left'],
        body: items.map(function (i) { return [{ content: t(i.type), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(calc.tradeName(i.provider) || '-'), styles: { halign: 'left' } }, { content: t(i.quote || '-'), styles: { halign: 'left' } }, right(A(i.lump)), right(calc.isNum(i.monthly) ? PMP(i.monthly) : '-'), right(A(i.netInvested)), right(PC(i.aci))]; }) }) + 4;
    }
    if (gl.length) {
      setText(doc, DEEP, FS.sub + 1, true); doc.text('Goal analysis reports', M, y + 5); y += 8;
      gl.forEach(function (g) {
        var name = g.kind === 'rgar' ? 'Retirement Goal Analysis Report (RGAR)' : 'Education Goal Analysis Report (EGAR)', figs = [calc.isNum(g.currentValuePm) ? 'current value ' + calc.fmtR(g.currentValuePm) + ' p.m.' : '', calc.isNum(g.futureValuePm) ? 'future value ' + calc.fmtR(g.futureValuePm) + ' p.m.' : '', calc.isNum(g.premium) ? 'premium ' + calc.fmtR(g.premium) + ' p.m.' : ''].filter(Boolean).join(', ');
        y = note(doc, y, name + ': ' + (g.requested ? (figs ? 'requested this review: ' + figs + '.' : 'requested this review.') : 'Client did not request one at this time.'), INK);
      });
    }
    return y;
  }
  function businessPage(doc, state, b) {
    var bz = calc.business(state), y = pageTitle(doc, pn(state, b) + '. Business cover' + (bz.name ? ' - ' + bz.name : ''));   /* the menu's name first */
    var facts = [['Type of ownership', bz.structure], ['What it does', bz.does], ['Your shareholding', bz.share ? (/%/.test(bz.share) ? bz.share : bz.share + '%') : ''], ['Business loans / surety signed', bz.loans]].filter(function (x) { return x[1]; });
    if (facts.length) y = table(doc, y, { head: [['The business', '']], colw: [80, 193], align: ['left', 'left'], body: facts.map(function (x) { return [{ content: t(x[0]), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(x[1]), styles: { halign: 'left' } }]; }) }) + 4;
    if (bz.partners.length) y = table(doc, y, { head: [['Partners and shareholders', 'Shareholding']], colw: [193, 80], align: ['left'], body: bz.partners.map(function (p) { return [{ content: t(p.name), styles: { halign: 'left' } }, right(p.pct ? (/%/.test(p.pct) ? p.pct : p.pct + '%') : '-')]; }) }) + 4;
    y = bz.policies.length ? table(doc, y, { head: [['Existing business policies', 'Insurer', 'Cover', 'Premium']], colw: [80, 73, 60, 60], align: ['left', 'left'], body: bz.policies.map(function (p) { return [{ content: t(p.type || '-'), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(p.insurer || '-'), styles: { halign: 'left' } }, right(A(p.cover)), right(AP(p.premium))]; }) }) + 4 : empty(doc, y, 'There are no business policies in place.');
    if (bz.quotes.length) y = table(doc, y, { head: [['This review\'s business quotes', 'Amount']], colw: [213, 60], align: ['left'], body: bz.quotes.map(function (q) { return [{ content: t(q.type + (q.keyman ? ' (' + q.keyman + ')' : '') + (q.lender ? ' (' + q.lender + ')' : '')), styles: { halign: 'left', fontStyle: 'bold' } }, right(A(q.amount))]; }) });
    return y;
  }
  var PAGES = { policies: policiesPage, group: groupPage, investments: investmentsPage, retire: retirePage, other: otherPage, needs: needsPage, servicing: servicingPage, newq: newPage, goals: goalsPage, business: businessPage };

  /* One page, drawn on a page of height H. Returns how far down the content reached (so the page can be made exactly that tall). */
  function drawPage(doc, state, id, H, measuring, pages) {
    if (id === 'cover') return cover(doc, state, H, measuring, pages);
    var b = seqOf(state).filter(function (x) { return x.id === id; })[0] || { id: id, title: id };
    tabRow(doc, id, pages, measuring);
    return PAGES[id](doc, state, b);
  }
  /* The pages there are: the cover and every block whose page has something to say (ov-calc.js pageShown); no[i] is the page number of tab i, 0 for a page that is left out. */
  function pagesOf(state) {
    var shown = seqOf(state), ids = ['cover'].concat(shown.map(function (b) { return b.id; }));
    var tabs = [{ id: 'cover', name: 'Cover', group: null, page: 1 }].concat(shown.map(function (b, k) { return { id: b.id, name: (k + 1) + ' ' + (SHORT[b.id] || b.title), group: b.group, page: k + 2 }; }));
    return { ids: ids, no: ids.map(function (x, i) { return i + 1; }), tabs: tabs, titles: shown.map(function (b) { return b.title; }) };
  }
  var curState = null;          // the overview being printed (the term wording reads its disability age)
  function build(state) {
    curState = state;
    var jsPDF = window.jspdf.jsPDF, pages = pagesOf(state), ids = pages.ids, orient = function (h) { return h > W ? 'portrait' : 'landscape'; };
    var heights = ids.map(function (id) {
      if (id === 'cover') return MIN_H;
      var scratch = new jsPDF({ unit: 'mm', format: [W, 4000], orientation: 'portrait' });
      return Math.max(MIN_H, Math.ceil(drawPage(scratch, state, id, 4000, true, pages) + M));
    });
    var doc = new jsPDF({ unit: 'mm', format: [W, heights[0]], orientation: orient(heights[0]) });
    ids.forEach(function (id, i) { if (i) doc.addPage([W, heights[i]], orient(heights[i])); drawPage(doc, state, id, heights[i], false, pages); });
    if (doc.setDisplayMode) doc.setDisplayMode('fullpage', 'single');
    if (doc.setProperties) doc.setProperties({ title: schema.fileName(state), subject: 'Client Overview', author: 'Wealth Revolution' });
    return doc;
  }
  OV.pdf = { build: build, pagesOf: pagesOf, TABS: TABS, W: W, MIN_H: MIN_H };
})();
