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
  var TABS = ['Cover'].concat(schema.BLOCKS.map(function (b) { return TAB_SHORT[b.id] || b.title; }));

  /* Standard PDF fonts cannot show every character. Keep to what they can. */
  function t(s) {
    return String(s == null ? '' : s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—‐‑‒−]/g, '-').replace(/[\xa0 -   ]/g, ' ')
      .replace(/[​‌‍﻿]/g, '').replace(/…/g, '...').replace(/[•‣◦⁃▪●]/g, '-').replace(/→/g, '->').replace(/←/g, '<-')
      .replace(/[^\x09\x0a\x0d\x20-\x7e\xa1-\xff]/g, '?');
  }
  var A = function (v) { return calc.isNum(v) ? calc.fmtR(v) : (v === 'N/A' ? v : v === 'Not found' || v === calc.NOT_ON_DOC ? calc.NOT_ON_DOC : '-'); };          // Studio 3.0 (spec 4.1): "Not on document", never "Not found"
  var PM = function (v) { return calc.isNum(v) ? calc.fmtR(v) + ' p.m.' : A(v); };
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
      if (g && schema.groupsById[g]) {
        var x0 = M + i * w + 0.4, x1 = M + (j + 1) * w - 0.4, title = schema.groupsById[g].pdf;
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
  /* The number a page carries in its title: its place among the pages that are there (round 2.0: a page with nothing in it is left out, so the numbers follow what is printed). */
  /* Round 2.9 (rulebook step 5): the pages in order: every block whose page has something to say, Retirement funds after Current investments (when there is a pension or provident fund) and the Business at the end
     (for a business owner or business cover). Retirement funds and the Business are not Studio blocks: they are pages of their own here. */
  var EXTRA = { retire: { id: 'retire', title: 'Retirement funds', group: 'now' }, business: { id: 'business', title: 'Business', group: null } };
  function seqOf(state) {
    var out = [];
    schema.BLOCKS.forEach(function (b) { if (!calc.pageShown(state, b.id)) return; out.push(b); if (b.id === 'investments' && retireFunds(state).length) out.push(EXTRA.retire); });
    if (calc.business(state).shown) out.push(EXTRA.business);
    return out;
  }
  function retireFunds(state) { return calc.groupItems(state).filter(function (g) { return g.kind === 'pension' || g.kind === 'provident'; }); }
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
    var isNA = function (p, lump, monthly) { return l[p] === 'N/A' || (calc.notPart(l.type, p) && (!lump || calc.cellVal(l, p, 'lump') === 'N/A') && (!monthly || calc.cellVal(l, p, 'monthly') === 'N/A')); };          // spec 4.1: the benefit map
    var hasIP = l.type === 'debt' && calc.isNum(l.ip && l.ip.monthly) && l.ip.monthly > 0, any = !isNA('life', true, true) || !isNA('lsd', true, true);
    var tall = any ? (hasIP ? 22 : 17) : 9; if (l.type !== 'other') tall = Math.max(tall, 17);
    var pill = function (p, lump, monthly) {
      if (isNA(p, lump, monthly)) return right('N/A', { textColor: MUTED });
      var o = { p: p, lump: lump ? calc.cellVal(l, p, 'lump') : undefined, monthly: monthly ? calc.cellVal(l, p, 'monthly') : undefined, label: tp.monthly, protector: p === 'ip' && hasIP };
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
    if (o.monthly !== undefined) { one(A(o.monthly), FS.body, RED, false); one(o.label, FS.small, MUTED, false); }
  }
  var LINES_W = [54, 30, 32, 26, 31, 33, 20, 29, 18];
  function ageHead(age) { return age ? '\nAge ' + age : ''; }
  function linesHead(age) { return [['Need', 'Term', 'Life cover', 'Severe illness', 'Lump sum disability' + ageHead(age), 'Income protector / sickness benefit' + ageHead(age), 'Waiting period', 'ACI', 'ABI']]; }
  function totalRows(tt, premium, rates, q) {
    var tot = function (label, cells, fill, bold) { return [{ content: t(label), colSpan: 2, styles: { halign: 'left', fontStyle: 'bold', fillColor: fill } }].concat(cells.map(function (c) { return { content: t(c), styles: { halign: 'right', fontStyle: 'bold', fillColor: fill } }; }), [{ content: '', colSpan: 4, styles: { fillColor: fill } }]); };
    var rows = [tot('Total lump sum', [A(tt.life.lump), A(tt.sev.lump), A(tt.lsd.lump), ''], ORANGE), tot('Total income protected', [PM(tt.life.monthly), 'N/A', PM(tt.lsd.monthly), PM(tt.ip.monthly)], ORANGE)];
    var rf = q && q.terms ? ['life', 'sev', 'lsd', 'ip'].map(function (p) { return calc.refsTotal(q, p).map(function (r) { return r.text; }).join('\n'); }) : [];
    if (rf.some(Boolean)) rows.splice(2, 0, [{ content: t('Loadings and exclusions'), colSpan: 2, styles: { halign: 'left', fontStyle: 'bold', fillColor: [255, 255, 255] } }].concat(rf.map(function (c) { return { content: t(c), styles: { halign: 'right', fontStyle: 'bold', textColor: RED, fillColor: [255, 255, 255], fontSize: FS.small + 1 } }; }), [{ content: '', colSpan: 4, styles: { fillColor: [255, 255, 255] } }]));
    rows.push([{ content: t('Monthly premium' + (rates ? '   ' + rates : '')), colSpan: 3, styles: { halign: 'left', fontStyle: 'bold', fillColor: BLUE } }, { content: t(A(premium)), colSpan: 2, styles: { halign: 'right', fontStyle: 'bold', fillColor: BLUE } }, { content: '', colSpan: 4, styles: { fillColor: BLUE } }]);
    return rows;
  }
  function linesTable(doc, y, c, isPolicy, age) {
    var lines = calc.activeLines(c), body = lines.map(function (l) { return lineCells(l, c, c); });          // spec 4.3: a policy's lines show its ACI too
    if (!isPolicy) body = body.concat(totalRows(calc.shownTotals(c), c.premium, c.rates, c));          // spec 4.4: the printed totals where the document printed them
    if (!body.length) return y;
    return table(doc, y, { head: linesHead(age), body: body, colw: LINES_W, align: ['left', 'left'], draw: drawOv });
  }

  /* ---------- quotes ---------- */
  var BADGE = { pending: [[253, 239, 207], [143, 82, 0]], accepted: [[223, 240, 227], GREEN], notaccepted: [[251, 227, 224], RED], declined: [[251, 227, 224], RED], medical: [[251, 227, 224], RED], underwriting: [[225, 242, 250], DEEP] };
  function quoteHeader(doc, y, q, state) {
    var b = BADGE[calc.statusClass(q, state)] || BADGE.pending, got = state && calc.liveCounter(state, q), refused = !!got && calc.counterDead(state, q), label = refused ? 'Counter offer not accepted' : calc.statusText(q), bw = Math.max(48, label.length * 2.5 + 8);          // the badge stays short: a counter offer received is said in the line beside it
    doc.setFillColor.apply(doc, b[0]); doc.setDrawColor.apply(doc, b[1]); doc.setLineWidth(0.4); doc.roundedRect(M, y, bw, 8, 1.8, 1.8, 'FD');
    setText(doc, b[1], 9.5, true); doc.text(t(label), M + bw / 2, y + 5.4, { align: 'center' });
    var n = q.number ? (/bright/i.test(q.insurer) ? 'CP ' : 'Quote ') + q.number : '', kind = q.counterOf ? 'Counter offer' : { fna: 'FNA', shortfall: 'Shortfall quote', reduced: 'Reduced quote', comparative: 'Comparative quote', svfna: 'Servicing FNA quote', svshortfall: 'Servicing shortfall quote', svreduced: 'Servicing reduced quote', svincrease: 'Straight increase', svreduction: 'Straight reduction' }[q.kind];
    setText(doc, INK, FS.sub, true);
    doc.text(t([q.insurer, kind, n, q.date, q.rates, q.servicing && !calc.isServicing(q) ? 'Servicing quote' : ''].filter(Boolean).join('   |   ')), M + bw + 5, y + 5.6);
    if (got && !refused) { setText(doc, DEEP, FS.sub, true); doc.text(t(got.status === 'accepted' ? 'Counter offer accepted' : 'Counter offer received'), M + 1, y + 13); return y + 17; }          // said on a line of its own: beside the long badge it ran off the page
    return y + 12;
  }
  function cmpTable(doc, y, q) {
    var m = q.cmp; if (!m) return y;
    setText(doc, DEEP, FS.sub, true); doc.text('Your change moment pay-out', M, y + 5); y += 8;
    if (!(m.rows && m.rows.length)) return note(doc, y, m.reason || 'The insurer gave no change moment pay-out for this quote.');
    var lbl = { total: 'Total for all your needs', retirement: 'Your retirement needs', childcare: 'Your childcare needs' };
    y = table(doc, y, { head: [['', 'Today', 'Projected value at your change moment date', 'Pay-out date']], colw: [90, 50, 80, 53], align: ['left', 'right', 'right', 'right'],
      body: m.rows.map(function (r) { return [{ content: t(r.key === 'child' ? ((r.name || '') + ' ' + (r.sname || '')).trim() : (lbl[r.key] || r.key)), styles: { halign: 'left' } }, right(A(r.today)), right(A(r.projected)), right(r.payoutDate || '')]; }) });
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
  /* A servicing quote: the one policy it is about and why (round 2.0); round 2.4: the table of what changes on the policy is gone, the page ends with the comparison and "What changed, need by need" (calc.servicingChanges). */
  function servicingIntro(doc, y, state, q) {
    var pol = calc.servicingPolicy(state, q), ref = pol ? [pol.insurer || 'Policy', pol.policyNo].filter(Boolean).join(' ') + (pol.product ? ' (' + pol.product + ')' : '') : 'No current policy chosen';
    y = note(doc, y, schema.SV_MEANING[q.kind] + '   On: ' + ref + '.', DEEP);
    if (String(q.reason || '').trim()) y = note(doc, y, 'Reason: ' + String(q.reason).trim(), INK);
    return y;
  }
  function changesPart(doc, y, state, q) {
    var c = calc.servicingChanges(state, q); if (!c.bright) return y;
    setText(doc, DEEP, FS.sub, true); doc.text('What changed, need by need', M, y + 5); y += 8;
    if (!c.sentences.length) return note(doc, y, 'Nothing changed on any need.', INK);
    c.sentences.forEach(function (x) { y = note(doc, y, '\u2022 ' + x.text, INK); });
    return y;
  }
  function quotesPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), qs = calc.shownQuotes(state, b.id);
    if (!qs.length) return empty(doc, y, b.id === 'shortfallQuote' && !calc.hasGroupRisk(state) ? 'The client has no group risk, so no shortfall quote is needed.' : 'Nothing to show here for this client.');
    qs.forEach(function (q, i) {
      if (i) y += 6;
      y = quoteHeader(doc, y, q, state);
      var er = calc.earlierOf(state, q); if (er) y = note(doc, y, er.text, AMBERTXT);                              // round 2.4: an FNA of an earlier review says so
      var sv = calc.isServicing(q);
      if (sv) y = servicingIntro(doc, y, state, q);
      y = linesTable(doc, y, q, false, q.disabilityAge || state.header.disabilityAge) + 3;
      if (calc.activeLines(q).some(function (l) { return l.type === 'debt' && calc.isNum(l.ip && l.ip.monthly) && l.ip.monthly > 0; })) y = note(doc, y, 'Instalment Protector: if you are retrenched, the insurer pays each debt\'s instalment straight to the bank, for a period set by the insurer\'s rules.') + 1;
      if (q.counterOf) y = counterHead(doc, y + 2, state, q);                                                    // the premium before and after sits UNDER the quote's own table, like the terms
      y = cmpTable(doc, y + 2, q);
      if (!(q.counterOf && !calc.activeLines(q).length)) y = compareTable(doc, y + 3, state, q);          // a counter offer known only from its letter compares nothing
      if (sv) y = changesPart(doc, y + 3, state, q);                                                          // round 2.4: what changed, need by need, right after the comparison
      y = uwBlock(doc, y + 3, q);
      if (!sv) y = replLines(doc, y + 2, state, q);
    });
    return y;
  }

  /* ---------- the other blocks ---------- */
  function policiesPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), ps = calc.policies(state), pt = calc.policyTotals(state), age = state.header.disabilityAge ? '\nAge ' + state.header.disabilityAge : '';
    if (!ps.length) return empty(doc, y, 'There are no current policies in place.');
    var ri = calc.replacementInfo(state);
    var tickCell = function (e) {
      var it = e.item;
      var src = it.src && it.src.kind === 'astute' ? 'Astute' + (it.src.date ? ' ' + it.src.date : '') : '';
      return { content: t((it.insurer || 'Policy') + (it.policyNo ? '   ' + it.policyNo : '') + '\n' + [it.product, it.doc ? 'DOC ' + it.doc : '', src].filter(Boolean).join('  |  ')), ov: { tick: !!it.wr }, styles: { halign: 'left', fontStyle: 'bold', cellPadding: { top: 2, bottom: 2, left: 9, right: 2 } } };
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
      return [[tickCell(e), amtCell('life', has ? A(tt.life.lump) : '-'), amtCell('sev', has ? A(tt.sev.lump) : '-'), amtCell('lsd', has ? A(tt.lsd.lump) : '-'), amtCell('ip', has ? PM(tt.ip.monthly) : '-'), right(w || '-'), right(AC(e.item)), right(PC(e.item.abi)), right(A(e.item.premium))]].concat(noteRows(e));
    }).reduce(function (a, b) { return a.concat(b); }, []);
    var tot = function (label, tt, prem, fill) { var f = function (s) { return right(s, { fontStyle: 'bold', fillColor: fill }); }; return [{ content: t(label), styles: { halign: 'left', fontStyle: 'bold', fillColor: fill } }, f(A(tt.life.lump)), f(A(tt.sev.lump)), f(A(tt.lsd.lump)), f(PM(tt.ip.monthly)), f(''), f(''), f(''), f(A(prem))]; };
    if (pt.count.wr) rows.push(tot('Total: policies where we are the broker', pt.wr, pt.premium.wr, BLUE)); if (pt.count.other) rows.push(tot('Total: other brokers', pt.other, pt.premium.other, BLUE));
    rows.push(tot('Grand total (all policies)', pt.all, pt.premium.all, ORANGE));
    /* round 2.4: a heading sits over its figures (right-aligned like them), and the totals rows sit under the same columns */
    y = table(doc, y, { head: [['Policy', 'Life cover', 'Severe illness', 'Lump sum disability' + age, 'Income protector / sickness benefit' + age, 'Waiting period', 'ACI', 'ABI', 'Premium'].map(function (h, i) { return i ? { content: h, styles: { halign: 'right' } } : h; })], colw: [48, 32, 32, 32, 34, 19, 24, 14, 38], align: ['left'], body: rows, draw: drawOv });
    ps.forEach(function (e) {
      var lines = calc.activeLines(e.item); if (!lines.length || (lines.length === 1 && lines[0].type === 'other' && !e.item.wr)) return;
      setText(doc, DEEP, FS.sub, true); doc.text(t((e.item.insurer || 'Policy') + (e.item.policyNo ? '   ' + e.item.policyNo : '') + (e.item.product ? '   ' + e.item.product : '')), M, y + 10);
      y = linesTable(doc, y + 12, e.item, true, e.item.ipAge || state.header.disabilityAge);
      if (e.item.cmp) y = cmpTable(doc, y + 4, e.item);                                                // a BrightRock policy whose pay-out guide is on file shows it under its lines
    });
    return y;
  }
  function groupPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), items = calc.groupItems(state), pi = calc.personalInvestments(state), gt = calc.groupTotals(state), prem = 0, age = state.header.disabilityAge ? '\nAge ' + state.header.disabilityAge : '';
    var cell = function (g, p) { var c = g[p]; if (!c || !calc.isNum(c.amount)) return right(c && c.amount === 'Not found' ? 'Not found' : '-'); return right((p === 'ip' ? PM(c.amount) : A(c.amount)) + (c.endAge != null && c.endAge !== '' ? '\n' + (/^\d+$/.test(String(c.endAge)) ? 'To age ' + c.endAge : c.endAge) : '')); };
    var red = function (text) { setText(doc, RED, 11, true); doc.text(t(text), M, y + 5); y += 11; };
    if (!items.length) red('There are no group benefits in place.');
    if (!items.length && !pi.count) { red('There are no personal investments in place.'); return y; }
    var rows = items.map(function (g) {
      var p2 = g.kind === 'risk' ? g.monthlyCost : (calc.isNum(g.employer) || calc.isNum(g.employee) ? calc.r2((g.employer || 0) + (g.employee || 0)) : g.contribTotal); if (calc.isNum(p2)) prem = calc.r2(prem + p2);
      var label = (schema.GROUP_KINDS[g.kind] || g.kind) + '   ' + (g.provider || '');
      if (g.kind === 'risk') { var fl = calc.funeralLine(state, g), main = [{ content: t(label + (calc.olderYear(state, g.statementDate) ? '  [' + calc.olderYear(state, g.statementDate) + ']' : '') + (g.statementDate ? '\nStatement ' + g.statementDate : (g.src && g.src.kind === 'astute' ? '\nAstute ' + (g.src.date || '') : '')) + (g.paidBy ? '  |  paid by ' + g.paidBy : '')), styles: { halign: 'left', fontStyle: 'bold' } }, cell(g, 'life'), cell(g, 'sev'), cell(g, 'lsd'), cell(g, 'ip'), right(g.ipWaiting || '-'), right(PC(g.aci)), right(PC(g.abi)), right(A(p2))]; return fl ? [main, [{ content: t(fl.text + (fl.year ? '  [' + fl.year + ']' : '')), colSpan: 9, styles: { halign: 'left', textColor: MUTED, fontSize: FS.small + 1, cellPadding: { top: 1, bottom: 1.6, left: 9, right: 2 } } }]] : [main]; }
      return [[{ content: t(label + '\n' + (calc.isNum(g.value) ? 'Fund value ' + A(g.value) + '  |  ' : '') + (calc.isNum(g.employer) || calc.isNum(g.employee) ? 'employer ' + A(g.employer || 0) + ', employee ' + A(g.employee || 0) : 'POI needed')), styles: { halign: 'left', fontStyle: 'bold' } }, right('-'), right('-'), right('-'), right('-'), right('N/A'), right(PC(g.aci)), right('N/A'), right(A(p2))]];
    }).reduce(function (a, r) { return a.concat(r); }, []);          // round 2.8: a risk item may bring its funeral line
    prem = calc.r2(prem + pi.monthly);
    if (pi.count) rows.push([{ content: t('Personal investments\nThe total of the current investments (block 8)'), styles: { halign: 'left', fontStyle: 'bold' } }, right(A(pi.gross)), right(''), right(''), right(''), right('N/A'), right('N/A'), right('N/A'), right(A(pi.monthly))]);
    var f = function (s2) { return right(s2, { fontStyle: 'bold', fillColor: ORANGE }); };
    rows.push([{ content: 'Total', styles: { halign: 'left', fontStyle: 'bold', fillColor: ORANGE } }, f(A(calc.r2(gt.life + pi.gross))), f(A(gt.sev)), f(A(gt.lsd)), f(PM(gt.ip)), f(''), f(''), f(''), f(A(prem))]);
    y = table(doc, y, { head: [['Item', 'Life cover', 'Severe illness', 'Lump sum disability' + age, 'Income protector / sickness benefit' + age, 'Waiting period', 'ACI', 'ABI', 'Total monthly premium']], colw: [66, 30, 28, 30, 32, 20, 14, 14, 39], align: ['left'], body: rows });
    if (!pi.count) { y += 3; red('There are no personal investments in place.'); }
    return y;
  }
  function shortfallPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), s = calc.shortfall(state);
    if (!s.has) return empty(doc, y, 'There is no FNA quote yet, so the shortfall cannot be worked out.');
    var rows = [['life', 'Life cover'], ['sev', 'Severe illness'], ['lsd', 'Lump sum disability'], ['ip', 'Income protector (R p.m.)']].map(function (r) {
      var pi = r[0] === 'life' ? s.pi.gross : 0;
      return [{ content: r[1], styles: { halign: 'left', fontStyle: 'bold' } }, right(A(s.fna[r[0]])), right(s.group[r[0]] ? A(s.group[r[0]]) : 'none'), right(pi ? A(pi) : 'none'), right(A(s.short[r[0]]), { fontStyle: 'bold', fillColor: ORANGE })];
    });
    y = table(doc, y, { head: [['', 'FNA', 'Less group benefits', 'Less personal investments', 'Shortfall']], colw: [63, 52, 52, 52, 54], align: ['left'], body: rows });
    return note(doc, y + 1, 'The FNA assumes you have nothing in place. The shortfall takes off what you already have through your group benefits and your personal investments (your retirement annuities and other investments count towards the life cover shortfall).');
  }
  function investmentsPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), items = calc.investments(state), pi = calc.personalInvestments(state);
    if (!items.length) return empty(doc, y, 'There are no current investments in place.');
    var rows = items.map(function (i) {
      var vs = i.valueSource || {}, src = vs.kind ? (vs.kind === 'astute' ? 'Astute report' : 'Investment schedule') + (vs.date ? '\n' + vs.date : '') : '-';
      return [{ content: t((i.provider || 'Investment') + '\n' + [i.product, i.policyNo ? 'Policy ' + i.policyNo : ''].filter(Boolean).join('  |  ')), ov: { tick: !!i.wr }, styles: { halign: 'left', fontStyle: 'bold', cellPadding: { top: 2, bottom: 2, left: 9, right: 2 } } }, center(i.startDate || '-'), center((i.valueDate || '-') + (vs.kind ? '\n' + (vs.kind === 'astute' ? 'Astute report' : 'Investment schedule') + (vs.date && vs.date !== i.valueDate ? ' ' + vs.date : '') : '')), right(A(i.gross)), right(A(i.penalty)),
        right(calc.isNum(i.gross) ? A(calc.r2(i.gross - (calc.isNum(i.penalty) ? i.penalty : 0))) : '-'), right(calc.isNum(i.returnRate) ? PC(i.returnRate) + (i.returnBasis ? '\n' + t(i.returnBasis) : '') : '-'), right(PC(i.aci)), right(A(i.monthly))];
    });
    var f = function (s) { return right(s, { fontStyle: 'bold', fillColor: ORANGE }); };
    rows.push([{ content: 'Total investments', styles: { halign: 'left', fontStyle: 'bold', fillColor: ORANGE } }, f(''), f(''), f(A(pi.gross)), f(A(pi.penalty)), f(A(pi.net)), f(''), f(''), f(A(pi.monthly))]);
    return table(doc, y, { head: [['Investment', 'Start date', 'Values at', 'Gross fund value', 'Penalties', 'Net fund value', 'Rate of return', 'ACI', 'Premium']], colw: [56, 22, 40, 30, 26, 30, 24, 15, 30], align: ['left'], body: rows, draw: drawOv });
  }
  function proposedPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), items = calc.active(state.blocks.proposed.items);
    if (!items.length) return empty(doc, y, 'No proposed investments.');
    return table(doc, y, { head: [['Investment type', 'Provider & quote', 'Contribution', 'Lump sum', 'Monthly premium', 'Boost', 'Net amount invested', 'ACI']], colw: [44, 52, 36, 28, 28, 20, 38, 27], align: ['left', 'left', 'left'],
      body: items.map(function (i) { return [{ content: t(i.type), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t([i.provider, i.quote ? 'Quote ' + i.quote : ''].filter(Boolean).join('   ')), styles: { halign: 'left' } }, { content: t(schema.contributionLabel[i.contribution] || ''), styles: { halign: 'left' } }, right(A(i.lump)), right(A(i.monthly)), right(PC(i.boostPct)), right(A(i.netInvested)), right(PC(i.aci))]; }) });
  }
  function goalsPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), items = calc.active(state.blocks.goals.items);
    if (!items.length) return empty(doc, y, 'No goal analysis reports.');
    return table(doc, y, { head: [['Report', 'Requested', 'Note', 'Current value (R p.m. gross)', 'Future value (R p.m. gross)', 'ACI', 'Premium']], colw: [80, 28, 60, 30, 30, 15, 30], align: ['left', 'center', 'left'],
      body: items.map(function (i) { return [{ content: t(i.kind === 'rgar' ? 'Retirement Goal Analysis Report (RGAR)' : 'Education Goal Analysis Report (EGAR)'), styles: { halign: 'left', fontStyle: 'bold' } }, center(i.requested ? 'Yes' : 'No'), { content: t(i.note || ''), styles: { halign: 'left' } }, right(A(i.currentValuePm)), right(A(i.futureValuePm)), right(PC(i.aci)), right(A(i.premium))]; }) });
  }
  function otherPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title);
    var recorded = state.blocks.other.items.some(function (i) { return !i.removed && (i.company || i.product || i.note || i.policyNo || calc.isNum(i.premium)); });
    if (!recorded) return empty(doc, y, 'No medical aid, gap cover, will, legacy plan or short-term insurance is recorded.');   // round 2.1: an empty page of Where you are now says so in one line
    return table(doc, y, { head: [['Item', 'Company & product', 'Policy number', 'Broker', 'Premium', 'Notes']], colw: [50, 70, 40, 24, 30, 59], align: ['left', 'left', 'left', 'center'], draw: drawOv,
      body: state.blocks.other.items.filter(function (i) { return !i.removed; }).map(function (i) {
        var nm = (schema.OTHER_KEYS.filter(function (k) { return k.key === i.key; })[0] || { l: i.key }).l;
        return [{ content: t(nm), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t([i.company, i.product].filter(Boolean).join('   ') || '-'), styles: { halign: 'left' } }, { content: t(i.policyNo || '-'), styles: { halign: 'left' } }, (i.company || i.product || i.note ? { content: '', ov: { tick: !!i.wr, center: true } } : center('-')), right(A(i.premium)), { content: t(i.note || ''), styles: { halign: 'left' } }];
      }) });
  }
  /* Round 2.9: Retirement funds (rulebook section 5): Fund / Start date / Value / Date (year in brackets when older) / Contributions / Rate of return, with a total. */
  function retirePage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), fs = retireFunds(state), tv = 0, tc = 0;
    var rows = fs.map(function (g) {
      var d = g.statementDate || (g.src && g.src.kind === 'astute' ? g.src.date : ''), yr = calc.olderYear(state, d), con = calc.isNum(g.employer) || calc.isNum(g.employee) ? calc.r2((g.employer || 0) + (g.employee || 0)) : null;
      if (calc.isNum(g.value)) tv = calc.r2(tv + g.value); if (calc.isNum(con)) tc = calc.r2(tc + con);
      return [{ content: t((schema.GROUP_KINDS[g.kind] || g.kind) + '\n' + (g.provider || '')), styles: { halign: 'left', fontStyle: 'bold' } }, center(g.startDate || '-'), right(A(g.value)), center(d ? d + (yr ? '  [' + yr + ']' : '') : '-'), right(calc.isNum(con) ? A(con) : 'POI needed'), right(calc.isNum(g.returnRate) ? PC(g.returnRate) + (g.returnBasis ? '\n' + t(g.returnBasis) : '') : '-')];
    });
    var f = function (s) { return right(s, { fontStyle: 'bold', fillColor: ORANGE }); };
    rows.push([{ content: 'Total', styles: { halign: 'left', fontStyle: 'bold', fillColor: ORANGE } }, f(''), f(A(tv)), f(''), f(A(tc)), f('')]);
    return table(doc, y, { head: [['Fund', 'Start date', 'Value', 'Date', 'Contributions (p.m.)', 'Rate of return']], colw: [70, 30, 40, 40, 42, 51], align: ['left'], body: rows });
  }
  /* Round 2.9: the Business (rulebook section 9), from the Fact Find: the business, its partners, its policies and this review's business quotes (what is still needed is for the adviser: not printed). */
  function businessPage(doc, state, b) {
    var bz = calc.business(state), y = pageTitle(doc, pn(state, b) + '. ' + (bz.name || 'Business'));
    var facts = [['Type of ownership', bz.structure], ['What it does', bz.does], ['Your shareholding', bz.share ? (/%/.test(bz.share) ? bz.share : bz.share + '%') : ''], ['Business loans / surety signed', bz.loans]].filter(function (x) { return x[1]; });
    if (facts.length) y = table(doc, y, { head: [['The business', '']], colw: [80, 193], align: ['left', 'left'], body: facts.map(function (x) { return [{ content: t(x[0]), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(x[1]), styles: { halign: 'left' } }]; }) }) + 4;
    if (bz.partners.length) y = table(doc, y, { head: [['Partners and shareholders', 'Shareholding']], colw: [193, 80], align: ['left'], body: bz.partners.map(function (p) { return [{ content: t(p.name), styles: { halign: 'left' } }, right(p.pct ? (/%/.test(p.pct) ? p.pct : p.pct + '%') : '-')]; }) }) + 4;
    y = bz.policies.length ? table(doc, y, { head: [['Existing business policies', 'Insurer', 'Cover', 'Premium']], colw: [80, 73, 60, 60], align: ['left', 'left'], body: bz.policies.map(function (p) { return [{ content: t(p.type || '-'), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(p.insurer || '-'), styles: { halign: 'left' } }, right(A(p.cover)), right(A(p.premium))]; }) }) + 4 : empty(doc, y, 'There are no business policies in place.');
    if (bz.quotes.length) y = table(doc, y, { head: [['This review\'s business quotes', 'Amount']], colw: [213, 60], align: ['left'], body: bz.quotes.map(function (q) { return [{ content: t(q.type + (q.keyman ? ' (' + q.keyman + ')' : '') + (q.lender ? ' (' + q.lender + ')' : '')), styles: { halign: 'left', fontStyle: 'bold' } }, right(A(q.amount))]; }) });
    return y;
  }
  var PAGES = { retire: retirePage, business: businessPage, policies: policiesPage, fna: quotesPage, group: groupPage, shortfall: shortfallPage, shortfallQuote: quotesPage, reduced: quotesPage, comparative: quotesPage, investments: investmentsPage, proposed: proposedPage, goals: goalsPage, other: otherPage,
    svFna: quotesPage, svShortfall: quotesPage, svReduced: quotesPage, svIncrease: quotesPage, svReduction: quotesPage };

  /* One page, drawn on a page of height H. Returns how far down the content reached (so the page can be made exactly that tall). */
  function drawPage(doc, state, id, H, measuring, pages) {
    if (id === 'cover') return cover(doc, state, H, measuring, pages);
    var b = schema.blocksById[id] || EXTRA[id];
    tabRow(doc, id, pages, measuring);
    return PAGES[id](doc, state, b);
  }
  /* The pages there are: the cover and every block whose page has something to say (ov-calc.js pageShown); no[i] is the page number of tab i, 0 for a page that is left out. */
  function pagesOf(state) {
    var shown = seqOf(state), ids = ['cover'].concat(shown.map(function (b) { return b.id; })), no = [], all = ['cover'].concat(schema.BLOCKS.map(function (b) { return b.id; }));
    all.forEach(function (id) { no.push(ids.indexOf(id) + 1); });
    var tabs = [{ id: 'cover', name: 'Cover', group: null, page: 1 }].concat(shown.map(function (b, k) { return { id: b.id, name: (k + 1) + ' ' + (TAB_SHORT[b.id] || (b.id === 'business' ? 'Business' : b.title)), group: b.group, page: k + 2 }; }));
    return { ids: ids, no: no, tabs: tabs };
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
