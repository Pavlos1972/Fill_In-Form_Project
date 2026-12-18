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
  var right = function (s, extra) { return Object.assign({ content: t(s), styles: Object.assign({ halign: 'right' }, extra || {}) }); };
  var center = function (s, extra) { return { content: t(s), styles: Object.assign({ halign: 'center' }, extra || {}) }; };

  function setText(doc, c, size, bold) { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(c[0], c[1], c[2]); }
  /* Studio 3.10 (Paul, item 5): the PDF speaks to the client: "you" and "your", never "the client" or the third person. Every string the PDF draws (text and table cells) passes through you(). */
  function you(s) {
    if (typeof s !== 'string' || !/client/i.test(s)) return s;
    return s.replace(/\bthe client(?:'|\u2019)s\b/g, 'your').replace(/\bThe client(?:'|\u2019)s\b/g, 'Your')
      .replace(/\b([Tt])he client (has|is|was|does)\b/g, function (m, T, v) { return (T === 'T' ? 'You' : 'you') + ' ' + ({ has: 'have', is: 'are', was: 'were', does: 'do' })[v]; })
      .replace(/\bThe client\b/g, 'You').replace(/\bthe client\b/g, 'you');
  }
  function speak(doc) {
    var text = doc.text, at = doc.autoTable, split = doc.splitTextToSize;
    var cell = function (c) { return c && typeof c === 'object' && !Array.isArray(c) ? (typeof c.content === 'string' ? Object.assign({}, c, { content: you(c.content) }) : c) : you(c); };
    var rows = function (rs) { return Array.isArray(rs) ? rs.map(function (r) { return Array.isArray(r) ? r.map(cell) : r; }) : rs; };
    doc.text = function (s) { var a = [].slice.call(arguments); a[0] = Array.isArray(s) ? s.map(you) : you(s); return text.apply(doc, a); };
    if (typeof split === 'function') doc.splitTextToSize = function (s) { var a = [].slice.call(arguments); a[0] = you(s); return split.apply(doc, a); };
    if (typeof at === 'function') doc.autoTable = function (o) { if (o && typeof o === 'object') o = Object.assign({}, o, { head: rows(o.head), body: rows(o.body) }); return at.call(doc, o); };
    return doc;
  }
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
  function nbQuotes(state) { var out = []; ['fna', 'shortfallQuote', 'reduced', 'comparative'].forEach(function (id) { calc.reviewQuotes(state, id).forEach(function (q) { out.push(q); }); }); return calc.byDate(out); }          // Studio 3.10.54 (rule 50): oldest first across the section
  function goalsHold(state) { return calc.shownProposed(state).length > 0 || calc.requestedProposals(state).length > 0 || calc.active(state.blocks.goals.items).some(function (g) { return g.requested; }); }
  function seqOf(state) {
    return schema.PAGES.filter(function (p) {
      if (p.group === 'now' || p.id === 'now:needs') return true;
      if (schema.sectionComment(state, PDF_PAGE[p.id])) return true;          /* Studio 3.10.13 (item 4): a section with a comment is printed */          // Studio 3.9: Needs & shortfall always prints, now at the top of This review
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
  /* Studio 3.10.19 (item u): the approved client text of the covers on a page, one line each */
  function sayPDF(doc, y, list) { (list || []).forEach(function (x) { var c = x && calc.clientShown(x.item); if (c) y = note(doc, y, 'In short - ' + x.name + ': ' + c, INK); }); return y; }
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
    var nsz = FS.name; setText(doc, [255, 255, 255], nsz, true);          /* Studio 3.10 (item 9): a long name shrinks (to 18) and wraps by whole words inside the page */
    var nl = doc.splitTextToSize ? doc.splitTextToSize(t(name), CW) : [t(name)];
    while (nl.length > 1 && nsz > 18) { nsz -= 2; doc.setFontSize(nsz); nl = doc.splitTextToSize(t(name), CW); }
    doc.text(nl, W / 2, H / 2 - 4 - (nl.length - 1) * nsz * 0.2, { align: 'center' });
    setText(doc, [255, 255, 255], 20, false); doc.text('Your financial overview', W / 2, H / 2 + 12, { align: 'center' });
    setText(doc, [255, 255, 255], 12, false);
    var bits = ['Prepared ' + (h.overviewDate || schema.todayDMY()), h.broker ? 'by Broker ' + h.broker : '', h.astuteDate ? 'Astute report: ' + h.astuteDate : ''].filter(Boolean).join('     ');
    doc.text(t(bits), W / 2, H / 2 + 26, { align: 'center' });
    return H;
  }

  /* ---------- the lines of a quote or a policy: Studio 3.4, THE STANDARD TABLE, drawn from calc.stdTable as the screen and the Presentation draw it ---------- */
  function stdBody(c) {
    var T = calc.stdTable(c, curState), n = T.rows.length;
    return T.rows.map(function (r, k) {
      var need = r.need + (r.sub ? '\n' + r.sub : '') + (r.bankNA ? '\nBank not known' : '') + (r.chip ? '\n' + r.chip : '');
      var hasMore = r.cells.ip && (r.cells.ip.instalment || r.cells.ip.xben), any = !r.cells.life.na || !r.cells.lsd.na, tall = Math.max(any ? (hasMore ? 27 : 17) : 9, r.chip ? 17 : 9) + (r.cells.life && r.cells.life.xben ? 18 : 0) + (['life', 'sev', 'lsd', 'ip'].some(function (k) { return r.cells[k] && r.cells[k].bname; }) ? 8 : 0);          /* Studio 3.10.11 (item 2): room for the benefit names */          /* Studio 3.10.10: room for the life cover parts */          // Studio 3.5.6: room for the Instalment Protector labels wrapped in their cell
      var pill = function (pid) {
        var cell = r.cells[pid]; if (cell.na) return right('N/A', { textColor: MUTED });
        return { content: '', ov: { p: pid, lump: cell.lump, monthly: cell.monthly, label: r.mneed && pid !== 'life' ? 'Income portion p.m.' : r.mlabel, need: r.mneed && pid === 'life', protector: !!cell.instalment, bname: cell.bname || '', xben: cell.xben || null, cede: cell.cede || null, pay: pid === 'life' ? r.payNote : '' }, styles: { minCellHeight: tall + (r.payNote ? 8 : 0) } };          /* Studio 3.7 (item 5): who pays the debt, in red under the life cover instalment */
      };
      var sp = T.pol && r.other, grey = sp ? { textColor: MUTED, fillColor: [250, 251, 252] } : null;          /* Studio 3.10.8: the other life's row of a joint policy is greyed and never counted */
      var row = [{ content: t(need + (sp ? '\nJoint life - not counted in ' + (T.client || 'the client') + '\'s totals' : T.pol && calc.isJoint(c) ? '\nJoint life - counted for ' + (T.client || 'the client') : '')),          /* Studio 3.10.9 (item 1) */ styles: { halign: 'left', fontStyle: 'bold', minCellHeight: tall, textColor: sp ? MUTED : INK } }, (r.termNA ? { content: 'N/A', styles: { halign: 'left', textColor: MUTED } } : { content: t(r.term), styles: { halign: 'left' } }), pill('life'), pill('sev'), pill('lsd'), pill('ip')];
      if (T.retrCol) row.push(calc.isNum(r.retr) ? right(PM(r.retr), grey || undefined) : right('N/A', { textColor: MUTED }));          /* Studio 3.10.8 (Paul's approved mock-up): the Retrenchment column of a policy */
      row.push(r.wait.na ? right('N/A', { textColor: MUTED }) : right(r.wait.v || '-'));
      if (k === 0) row.push({ content: t(T.aci || calc.NOT_ON_DOC), rowSpan: n, styles: { halign: 'center', valign: 'middle', fontSize: FS.small, textColor: T.aci ? INK : AMBERTXT } });          /* Studio 3.4: the small font keeps whole words in the narrow ACI column */
      row.push(r.abi.na ? right('N/A', { textColor: MUTED }) : calc.isAbiWord(r.abi.v) ? right(r.abi.v) : right(PC(r.abi.v), r.abi.v === calc.NOT_ON_DOC ? { textColor: AMBERTXT, fontSize: FS.small } : undefined));          /* Studio 3.10.18 (item q) */
      if (k === 0) row.push({ content: t(AP(T.premium) + (T.premiumLabel ? '\nJoint premium' : '') + (T.premiumOther ? '\n(per life)' : '')), rowSpan: n, styles: { halign: 'center', valign: 'middle', fontStyle: 'bold' } });          /* Studio 3.10 (item 9): the long joint label is a full-width row under the table, never squeezed into the narrow premium cell */
      return row;
    });
  }
  /* The amounts of a BrightRock line are drawn by hand, in the cell: the lump sum, the monthly figure under it (in red) and what the monthly figure is called; an income protector amount ends in p.m., and a debt's carries the Instalment Protector note. */
  /* A green tick (we are the broker) or a red cross (another broker), drawn with lines: the standard PDF fonts have neither. */
  function mark(d, x, y, yes) {
    if (yes === 'unknown') { setText(d, AMBERTXT, FS.body, true); d.text('?', x + 0.9, y + 3.2); return; }          /* Studio 3.5.3 (item 4): the broker on record is not known: amber, never a guess */
    yes = yes === true || yes === 'wr';
    d.setLineWidth(0.75); var col = yes ? GREEN : RED; d.setDrawColor(col[0], col[1], col[2]);
    if (yes) { d.line(x, y + 1.7, x + 1.4, y + 3.1); d.line(x + 1.4, y + 3.1, x + 4.3, y - 0.3); } else { d.line(x, y, x + 3.4, y + 3.4); d.line(x + 3.4, y, x, y + 3.4); }
    d.setLineWidth(0.25); d.setDrawColor(LINE[0], LINE[1], LINE[2]);
  }
  /* Studio 3.5.3 (items 4, 5): the broker on record of an item, as a mark and a line ("Broker on record: Wealth Revolution (Valerie)") */
  function bkOf(it, key) { return calc.brokerOf(it, key); }
  function bkLine(it, key) { var b = bkOf(it, key); return b.st === 'unknown' ? b.text : 'Broker on record: ' + b.text; }
  function drawOv(data) {
    var o = data.cell && data.cell.raw && data.cell.raw.ov; if (!o || data.section !== 'body') return;
    var d = data.doc, c = data.cell, x = c.x + c.width - 2.2, y = c.y + 4.6;
    if (o.tick !== undefined) {
      mark(d, o.center ? c.x + c.width / 2 - 2 : c.x + 2.6, c.y + c.height / 2 - 1.7, o.tick);
      return;
    }
    var room = Math.max(4, c.width - 3.4);          // Studio 3.5.6 (item 6): every small label wraps INSIDE its own cell (it never spills into the column to its left)
    function one(txt, size, color, bold) {
      setText(d, color, size, bold);
      var parts = size > 8 ? [t(txt)] : (d.splitTextToSize ? [].concat(d.splitTextToSize(t(txt), room)) : [t(txt)]);
      parts.forEach(function (p) { d.text(p, x, y, { align: 'right' }); y += size > 8 ? 4.5 : 3.4; });
    }
    if (o.pol !== undefined) { one(o.pol, FS.body, INK, false); (o.desc || []).forEach(function (l) { one(l, FS.small, MUTED, false); }); return; }                  // a policy's amount with the description of the benefit under it
    if (o.p === 'ip') { one(PM(o.monthly), FS.body, INK, false); if (o.bname) one(t(o.bname), FS.small, MUTED, false); if (o.protector) { one('Instalment Protector', FS.small, RED, false); one(t(calc.cessionPDF(o.cede)), FS.small, o.cede && o.cede.done ? GREEN : RED, true);          /* Studio 3.9.2: the note in red */ } (o.xben || []).forEach(function (xt) { one(t(xt), FS.small, MUTED, true); });          /* Studio 3.10.7 */ return; }
    if (!calc.isNum(o.lump) && !calc.isNum(o.monthly) && o.lump !== calc.NOT_ON_DOC) { one('-', FS.body, MUTED, false); return; }
    one(A(o.lump), FS.body, INK, false);
    if (o.bname) one(t(o.bname), FS.small, MUTED, false);          /* Studio 3.10.11 (item 2): the benefit's name under its amount */
    if (o.monthly === calc.NO_INFO) { one(calc.NO_INFO, FS.small, AMBERTXT, true); one(o.label, FS.small, o.need ? RED : MUTED, !!o.need); return; }          // Studio 3.2 (item 10)
    if (o.monthly === 'N/A') { one('N/A', FS.body, MUTED, false); one(o.label, FS.small, MUTED, false); }          // Studio 3.7 (item 5): paid by the spouse
    else if (o.monthly !== undefined) { one(A(o.monthly), FS.body, RED, false); one(o.label, FS.small, o.need ? RED : MUTED, !!o.need); }          // Studio 3.5.2 (item 4): Income portion p.m. needed, in red
    if (o.pay) one(o.pay, FS.small, RED, true);
    (o.xben || []).forEach(function (xt) { one(t(xt), FS.small, MUTED, true); });          /* Studio 3.10.10 (row 3): the life cover parts */
  }
  /* Studio 3.4: the ten columns of the standard table, the same widths as the screen's (Need 13%, Term 11%, Life 11%, Severe 10%, Lump sum 11%, Income 10%, Waiting 9%, ACI 9%, ABI 6%, Premium 10%) */
  var STD_W = [41, 30, 33, 30, 33, 28, 25, 16, 13, 24];
  function ageHead(age) { return age ? '\nAge ' + age : ''; }
  function stdHeadRow(c, age, first) {
    var h = calc.stdHead(c, curState), ag = age ? ageHead(age) : '\n' + h.age;
    var T = calc.stdTable(c, curState), cols = [first || h.need, h.term, h.life, h.sev, h.lsd + ag, h.ip + ag].concat(T.retrCol ? [calc.RETR_LABEL] : [], [h.wait, h.aci, h.abi, h.prem]);
    return [cols.map(function (x, i) { return i > 1 ? { content: x, styles: { halign: 'right' } } : x; })];
  }
  function totalRows(c, bal, isPolicy) {
    var T = calc.stdTable(c, curState), cv = T.totals[0], iv = T.totals[1];
    var N = T.ncol || 10;          /* Studio 3.10.8: a policy's table has the Retrenchment column */
    var polP = isPolicy && T.pol;          /* Studio 3.10.9 (the mock-up): a policy's premium sits in its Policy total row */
    var tot = function (label, cells, fill, reds, prem) { return [{ content: t(label), colSpan: 2, styles: { halign: 'left', fontStyle: 'bold', fillColor: fill } }].concat(cells.map(function (x, i) { return { content: t(x), styles: { halign: 'right', fontStyle: 'bold', fillColor: fill, textColor: reds && reds[i] ? RED : INK } }; }), prem != null ? [{ content: '', colSpan: 3, styles: { fillColor: fill } }, { content: t(prem), styles: { halign: 'right', fontStyle: 'bold', fillColor: fill } }] : [{ content: '', colSpan: 4, styles: { fillColor: fill } }]); };
    var red = null;          // Studio 3.10.20 (Paul's answer A, 16:51): the income balance sentence and red figures are on the Studio only
    var rows = [T.show.covers && tot(cv.label, [A(cv.life), A(cv.sev), A(cv.lsd), PM(cv.ip)].concat(T.retrCol ? [PM(cv.retr)] : []), ORANGE, null, polP ? (T.ownerRow ? T.premiumLabel : AP(T.premium)) : null), T.show.income && tot(iv.label, [PM(iv.life), 'N/A', PM(iv.lsd), PM(iv.ip)].concat(T.retrCol ? [''] : []), ORANGE, red)].filter(Boolean);          /* Studio 3.10.3 (item 7) */
    var rf = c && c.terms && !isPolicy ? ['life', 'sev', 'lsd', 'ip'].map(function (q) { return calc.refsTotal(c, q).map(function (r) { return r.text; }).join('\n'); }) : [];
    if (T.extras) rows.push([{ content: t(T.extras), colSpan: N, styles: { halign: 'left', fontStyle: 'normal', textColor: MUTED, fillColor: [255, 255, 255], fontSize: FS.small + 1 } }]);          /* Studio 3.10.3 (item 6) */
    if (T.premNote) rows.push([{ content: t(T.premNote), colSpan: N, styles: { halign: 'left', fontStyle: 'normal', textColor: MUTED, fillColor: [255, 255, 255], fontSize: FS.small + 1 } }]);          /* Studio 3.10.10 (rows 4, 7) */
    if (T.own && T.own.length) {          /* Studio 3.10.10 (row 6): own items, never in a total; a passed PayBack date in amber */
      var plain = T.own, amb = [];          /* Studio 3.10.20: the client's words, no amber check */
      if (plain.length) rows.push([{ content: t(T.ownLabel + ': ' + plain.map(function (o) { return o.client || o.text; }).join(' \u00b7 ')), colSpan: N, styles: { halign: 'left', fontStyle: 'normal', textColor: [91, 60, 140], fillColor: [244, 240, 251], fontSize: FS.small + 1 } }]);
      amb.forEach(function (o) { rows.push([{ content: t(o.text), colSpan: N, styles: { halign: 'left', fontStyle: 'bold', textColor: AMBERTXT, fillColor: [255, 247, 230], fontSize: FS.small + 1 } }]); });
    }
    if (rf.some(Boolean)) rows.splice((T.show.covers ? 1 : 0) + (T.show.income ? 1 : 0), 0, [{ content: t('Loadings and exclusions'), colSpan: 2, styles: { halign: 'left', fontStyle: 'bold', fillColor: [255, 255, 255] } }].concat(rf.map(function (x) { return { content: t(x), styles: { halign: 'right', fontStyle: 'bold', textColor: RED, fillColor: [255, 255, 255], fontSize: FS.small + 1 } }; }), (T.retrCol ? [''] : []), [{ content: '', colSpan: 4, styles: { fillColor: [255, 255, 255] } }]));
    if (polP) { if (T.feeNote) rows.push([{ content: t(T.feeNote), colSpan: N, styles: { halign: 'left', textColor: MUTED, fillColor: [255, 255, 255], fontSize: FS.small + 1 } }]); return rows; }
    rows.push([{ content: t('Monthly premium' + (T.feeNote ? ' \u00b7 ' + T.feeNote.replace(/ \(not printed.*$/, '') : ''))          /* Studio 3.9.2: the rates once, beside the number; Studio 3.10.2: the policy fee included */, colSpan: N - 1, styles: { halign: 'left', fontStyle: 'bold', fillColor: BLUE } }, { content: t(AP(T.premium)), styles: { halign: 'right', fontStyle: 'bold', fillColor: BLUE } }]);
    return rows;
  }
  var POL_W = [46, 19, 30, 24, 31, 29, 26, 17, 16, 11, 24];
  var POLNR_W = STD_W;          /* Studio 3.10.13 (item 2): an all-BrightRock policies section has no Retrenchment protector column: it takes the quote tables' ten columns exactly (Paul's uniformity rule) */
  var POL_SUM = [46, 19, 30, 24, 31, 29, 26, 17, 16, 11, 24];          /* Studio 3.10.8: the policies summary and its Total covers table keep the 71 mm name cell (the broker line on one line) */          /* Studio 3.10.8: a policy table's widths, with the Retrenchment column (the same 273 mm) */
  function linesTable(doc, y, c, isPolicy, age) {
    var T1 = calc.stdTable(c, curState), body = stdBody(c), W = T1.retrCol ? POL_W : T1.pol ? POLNR_W : STD_W;
    if (body.length || !isPolicy) body = body.concat(totalRows(c, calc.incomeBalance(c), isPolicy));          // spec 4.4: every table has its totals rows
    var T0 = calc.stdTable(c, curState);
    if (T0.ownerRow && body.length) body.splice(T0.rows.length, 0, [{ content: t(T0.ownerRow.name + '\n' + T0.ownerRow.note), styles: { halign: 'left', fontStyle: 'bold', textColor: MUTED } }, { content: t(T0.ownerRow.cell), colSpan: W.length - 1, styles: { halign: 'center', textColor: MUTED, fillColor: [250, 251, 252] } }]);          /* Studio 3.10.9 (item 8) */
    var JT = body.length && (calc.isJoint(c) || T0.ownerRow) ? T0 : null;          /* Studio 3.10 (item 2): the joint premium label in full, under the lines */
    if (JT && (JT.premiumLabel || JT.premiumOther)) body.push([{ content: t([JT.premiumLabel, JT.premiumOther].filter(Boolean).join('   ')), colSpan: W.length, styles: { halign: 'left', fontStyle: 'italic', textColor: DEEP } }]);
    if (!body.length) return y;
    var head = stdHeadRow(c, age);
    var tOwner = isPolicy ? c : calc.isServicing(c) ? calc.quoteTermsItem(c) : null;          /* Studio 3.9.1: a servicing quote's own terms too */
    if (tOwner) { var rl = ['life', 'sev', 'lsd', 'ip'].map(function (pid) { return calc.policyTermLabels(tOwner, pid).join('\n'); }); if (rl.some(Boolean)) head.push(['', ''].concat(rl.map(function (x) { return { content: t(x), styles: { halign: 'right', fontStyle: 'bold', textColor: RED, fillColor: [255, 255, 255], fontSize: FS.small + 1 } }; }), W === POL_W ? ['', '', '', '', ''] : ['', '', '', ''])); }          /* Studio 3.9 (Paul): a current policy's loadings and exclusions in small red under the pillar heading */
    return table(doc, y, { head: head, body: body, colw: W, align: ['left', 'left'], draw: drawOv });
  }
  /* Studio 3.9 (Paul): the "Loadings and exclusions" of a current policy, under its premium and above its change moment pay-out: each loading (pillar, %), each exclusion (number, type, the insurer's own wording). The PDF is the full record: printed open.
     Nothing is printed while the terms were not checked (a page that could not be read is an amber check in the Studio, never the "no terms" line). */
  function policyTermsPDF(doc, y, it, T0) {
    var T = T0 || calc.policyTermsShown(it); if (!T.has && !T.none) return y;          /* Studio 3.10.9 (item 6): another insurer's terms as chosen, typed or read */          /* Studio 3.9.1: T0 = a servicing quote's own terms (calc.quoteTerms) */
    if (T.standard && !T.warn) { setText(doc, GREEN, FS.sub, true); doc.text(t(calc.STANDARD), M, y + 5); setText(doc, INK, FS.body, false); return y + 8; }          // Studio 3.9.1 (Paul 16:17): green "Standard rates"
    setText(doc, DEEP, FS.sub, true); doc.text('Loadings and exclusions', M, y + 5); y += 8;
    if (!T.has) return note(doc, y, T.none);
    if (T.loadings.length) y = table(doc, y, { head: [['Loading on', 'Loading']], colw: [60, 213], align: ['left', 'left'], body: T.loadings.map(function (l) { return [{ content: t(l.label), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(l.text), styles: { halign: 'left', fontStyle: 'bold', textColor: RED } }]; }) }) + 2;
    if (T.exclusions.length) y = table(doc, y, { head: [['Exclusion', 'Type', 'Benefits it covers', 'What it means']], colw: [24, 26, 50, 173], align: ['left', 'left', 'left', 'left'],
      body: T.exclusions.map(function (e) { return [{ content: t(e.label), styles: { halign: 'left', fontStyle: 'bold', textColor: RED } }, { content: t(e.type), styles: { halign: 'left' } }, { content: t(e.benefit), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(e.what), styles: { halign: 'left' } }]; }) }) + 2;
    { var rs = calc.reasonShown(T.reason, true); if (rs) y = note(doc, y, 'Reason: ' + String(rs.text).trim() + (calc.reasonSrcWords(rs) && rs.src ? ' (' + calc.reasonSrcWords(rs).replace(/\u2019/g, '\'') + ')' : ''), INK) + 1; }          /* Studio 3.10.41: the reason for the loadings, once Paul ticked it */
    if (T.typed && T.srcText) y = note(doc, y, T.srcText, MUTED);
    return y;
  }

  /* ---------- quotes ---------- */
  var BADGE = { pending: [[253, 239, 207], [143, 82, 0]], accepted: [[223, 240, 227], GREEN], notaccepted: [[251, 227, 224], RED], declined: [[251, 227, 224], RED], medical: [[251, 227, 224], RED], underwriting: [[225, 242, 250], DEEP], replaced: [[238, 240, 243], [74, 85, 96]] };          // Studio 3.10.62: replaced = grey
  function quoteHeader(doc, y, q, state) {
    /* Studio 3.10.62 (Paul's standing rule 18/12 09:04, answer A 09:07): a signed quote prints 'Signed' and its stage (Accepted \u00b7 Pending underwriting, Underwriting terms issued, Replaced by counter offer CP <n>); a counter offer
       prints its own badge with the expiry ('Counter offer \u00b7 Pending client decision (expires dd/mm/yyyy)'), the same words as the Studio and the Presentation. A long badge puts the heading on the line below it. */
    var got = state && calc.liveCounter(state, q), refused = !!got && calc.counterDead(state, q), sg = state && calc.signedStage(state, q), co = !!(q.counterOf && state && calc.parentOf(state, q));
    var label = refused ? 'Counter offer not accepted' : co ? calc.counterBadge(state, q) : sg ? sg.text : ((calc.acceptanceOf(state, q) || {}).verdict ? calc.statusText(q, state) : (function (x) { return x === schema.uwLabel.standard && calc.hasTerms(state, q) ? calc.WITH_TERMS : x; })(calc.statusText(q)));          // Studio 3.10.63: the terms on file need the state (the policy, a counter offer)          // Studio 3.9.4 (item 3): an older quote's verdict (Accepted / Not accepted)
    var b = co ? (q.status === 'notaccepted' ? BADGE.notaccepted : q.status === 'accepted' ? BADGE.accepted : BADGE.pending) : BADGE[calc.statusClass(q, state)] || BADGE.pending, x = M;
    if (calc.isSigned(q)) { doc.setFillColor.apply(doc, BADGE.accepted[0]); doc.setDrawColor.apply(doc, BADGE.accepted[1]); doc.setLineWidth(0.4); var sgt = calc.signedText(q), sgw = sgt === 'Signed' ? 20 : 40; doc.roundedRect(x, y, sgw, 8, 1.8, 1.8, 'FD'); setText(doc, BADGE.accepted[1], 9.5, true); doc.text(t(sgt), x + sgw / 2, y + 5.4, { align: 'center' }); x += sgw + 3; }          // Studio 3.10.64: 'Signed dd/mm/yyyy'
    var bw = Math.max(48, label.length * 2.5 + 8);
    doc.setFillColor.apply(doc, b[0]); doc.setDrawColor.apply(doc, b[1]); doc.setLineWidth(0.4); doc.roundedRect(x, y, bw, 8, 1.8, 1.8, 'FD');
    setText(doc, b[1], 9.5, true); doc.text(t(label), x + bw / 2, y + 5.4, { align: 'center' });
    setText(doc, INK, FS.sub, true);
    var hx = x + bw + 5, below = hx > M + 95, ex = headWithRates(doc, t(calc.quoteHeading(q, state)), calc.ratesOf(state, q), below ? M : hx, below ? y + 15.6 : y + 5.6);          /* Studio 3.10 (item 9): the heading wraps whole words inside the page; the red rates go beside it or onto the next line */          // Studio 3.0 (spec 8 parts 1 and 2)
    return y + 12 + ex + (below ? 10 : 0);
  }
  /* Studio 3.10 (Paul, item 9): a heading and its red rates label inside the page: the heading wraps by whole words at the right margin; the rates sit beside its last line when they fit, else on a line of
     their own under it. Draws in INK (heading) and RED (rates) at size FS.sub, bold; returns the extra height used (0 when it all fits on one line). */
  function headWithRates(doc, head, rates, x, y, color) {
    var room = W - M - x, lh = FS.sub * 0.45, lines = doc.splitTextToSize ? doc.splitTextToSize(head, room) : [head], ex = (lines.length - 1) * lh;
    setText(doc, color || INK, FS.sub, true); doc.text(lines, x, y);
    if (rates) {
      var lab = t(rates.label), lw = doc.getTextWidth ? doc.getTextWidth(String(lines[lines.length - 1])) : 0, rw = doc.getTextWidth ? doc.getTextWidth(lab) : 0;
      setText(doc, RED, FS.sub, true);
      if (x + lw + 3 + rw <= W - M) doc.text(lab, x + lw + 3, y + ex); else { ex += lh; doc.text(lab, x, y + ex); }
      setText(doc, color || INK, FS.sub, true);
    }
    return ex;
  }
  function cmpTable(doc, y, q, st) {          /* Studio 3.5 (Paul 14:47): BrightRock's own summary: heading, a grey band over Today / Projected / Pay-out date, the rows as printed, the guide's own lines; a guide not on file says so */
    var m = q.cmp;
    if (calc.cmpNone(q) && !(m && m.rows && m.rows.length)) { setText(doc, DEEP, FS.sub, true); doc.text(t(calc.cmpHeading(st)), M, y + 5); return note(doc, y + 8, calc.cmpNoneLine(q)); }          /* Studio 3.5.1 (Paul 16:23) */
    if (!m) return y;          /* Studio 3.10.20: "guide not on file" / "not read" are internal checks (Checks panel only) */
    setText(doc, DEEP, FS.sub, true); doc.text(t(calc.cmpHeading(st)), M, y + 5); y += 8;
    if (!(m.rows && m.rows.length)) return note(doc, y, m.reason || 'The insurer gave no change moment pay-out for this quote.');
    var cb = calc.cmpBlock(m), cv = function (v) { return calc.isNum(v) ? calc.cmpAmt(v) : ''; }, LGREY = [241, 242, 244], ctr = function (x) { return { content: x, styles: { halign: 'center' } }; };          /* Studio 3.5.1 (Paul 16:15): light grey column headings, figures and dates centred, as the guide prints them */
    y = table(doc, y, { head: [[{ content: 'Your change moment pay-out value', colSpan: 4, styles: { halign: 'left', fillColor: [228, 231, 235], textColor: [40, 48, 58] } }], ['', 'Today', 'Projected value at your change moment date', 'Pay-out date'].map(function (x, i) { return { content: x, styles: { halign: i ? 'center' : 'left', fillColor: LGREY, textColor: [40, 48, 58] } }; })], colw: [90, 50, 80, 53], align: ['left', 'center', 'center', 'center'],
      body: cb.rows.map(function (r) { return [{ content: t(r.label), styles: { halign: 'left', fontStyle: r.key === 'total' ? 'bold' : 'normal' } }, ctr(cv(r.today)), ctr(cv(r.projected)), ctr(t(r.payout || ''))]; }) });
    cb.lines.forEach(function (x, i) { y = note(doc, i ? y - 3.5 : y + 1, x); });          // the guide's own lines, close together as on the guide
    /* Studio 3.5 (Paul 15:37): the monthly payments, then the guide's year-by-year tables printed open (the PDF is the full record) */
    var GREY = { halign: 'left', fillColor: [228, 231, 235], textColor: [40, 48, 58] };
    if (CONTENT_ONLY_VALUE) return y;          /* Studio 3.8 (Paul, item 10): the PDF shows only the Value of your change moment pay-out table (the content standard); the monthly payments and the year-by-year projections stay in the Studio */
    if (cb.monthly.length) y = table(doc, y + 2, { head: [[{ content: 'Monthly payments after the pay-out date', colSpan: 2, styles: GREY }]], colw: [120, 60], align: ['left', 'center'], body: cb.monthly.map(function (r) { return [t(r[0]), ctr(t(r[1]))]; }) });
    var pt = function (title, last, rows) { setText(doc, DEEP, FS.small + 1, true); doc.text(t(title), M, y + 6); y = table(doc, y + 8, { head: [['Date', 'Age next', last].map(function (x) { return { content: x, styles: { halign: 'center', fillColor: LGREY, textColor: [40, 48, 58] } }; })], colw: [60, 30, 90], align: ['center', 'center', 'center'], body: rows.map(function (r) { return [ctr(t(r.date)), ctr(t(r.age)), ctr(calc.cmpAmt(r.amount))]; }) }); };
    if (cb.hasProj) { setText(doc, DEEP, FS.sub, true); doc.text('Year-by-year projections', M, y + 7); y += 8;
      if (cb.proj.growth.length) pt('Growth before the pay-out date', 'Retirement change moment pay-out amount', cb.proj.growth);
      if (cb.proj.monthly.length) pt('Monthly pay-outs after the pay-out date', 'Monthly retirement change moment pay-out', cb.proj.monthly);
      cb.proj.child.forEach(function (c) { pt(c.title, 'Childcare change moment pay-out amount', c.rows); }); }
    return y;
  }
  var CONTENT_ONLY_VALUE = true;
  function compareTable(doc, y, state, q) {
    var c = calc.compare(state, q); setText(doc, DEEP, FS.sub, true); doc.text('Compared with what you have now', M, y + 5); y += 8;
    var row = function (label, r, d) { var f = function (v) { return right(v === 'N/A' ? 'N/A' : d ? calc.fmtDiff(v) : A(v), d ? { fontStyle: 'bold', fillColor: PALE } : {}); };          /* Studio 3.5.3 (item 6) */ return [{ content: label, styles: { halign: 'left', fontStyle: d ? 'bold' : 'normal', fillColor: d ? PALE : [255, 255, 255] } }, f(r.life), f(r.sev), f(r.lsd), f(r.ip), f(r.premium)]; };
    return table(doc, y, { head: [['', 'Life cover', 'Severe illness', 'Lump sum disability', 'Income protector p.m.', 'Monthly premium']], colw: [63, 42, 42, 42, 42, 42], align: ['left', 'right', 'right', 'right', 'right', 'right'],
      body: [row(calc.compareLabels(state, q).now, c.view.now), row(calc.compareLabels(state, q).quote, c.view.quote), row('Difference', c.view.diff, true)].concat(c.after ? [row(c.after.label, c.view.after)] : []).concat(c.notes && c.notes.length ? [[{ content: 'What you have now ' + c.notes.join('; ') + '.', colSpan: 6, styles: { halign: 'left', fontSize: FS.small, textColor: MUTED } }]] : []) });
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
  function uwBlock(doc, y, q, state) {
    if (q.counterOf) return uwSummaryPDF(doc, y, q);
    if (calc.declined(q)) {          // Studio 3.10.3 (item 4c): the decline and its reason (printed only once the adviser has checked it)
      setText(doc, DEEP, FS.sub, true); doc.text('Underwriting decision', M, y + 5); y += 8;
      y = note(doc, y, calc.declinedBy(q) + '.', RED);
      var dr = calc.declineReason(q, { client: true }); if (dr) y = note(doc, y + 1, 'Reason for the decline: ' + dr.text, INK);
      return y;
    }
    var counter = !!q.counterOf, tm0 = q.terms || {}, u = counter ? ((tm0.loadings || []).length || (tm0.exclusions || []).length ? 'both' : null) : calc.uwOf(q); if (!u || u === 'pending' || u === 'reduction' || schema.UW_DECLINED.indexOf(u) >= 0) return y;
    setText(doc, DEEP, FS.sub, true); doc.text(counter ? 'Underwriting terms of the counter offer' : 'Underwriting outcome', M, y + 5); y += 8;
    if (u === 'standard') return note(doc, y, calc.uwText(state, q, u) + '.', GREEN);          // Studio 3.10.63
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
    var off = q.offer || {}, pr = calc.counterPremium(state, q), parts = ['Counter offer to ' + calc.quoteRef(root), off.expires ? 'the revised proposal expires ' + off.expires : calc.NO_EXPIRY];
    y = note(doc, y, parts.join('   |   '), DEEP);
    y = note(doc, y, calc.counterReplaces(state, q), INK);          // Studio 3.10.21 (item 10): why it replaces the signed quote; before / after per pillar
    calc.counterBeforeAfter(state, q).forEach(function (r) { y = note(doc, y, r.label + ':   before ' + r.before + '   |   after ' + r.after, r.changed ? RED : INK); });
    if (pr && calc.isNum(pr.before) && calc.isNum(pr.after)) y = note(doc, y, 'Premium: before ' + A(pr.before) + ' p.m.   |   after ' + A(pr.after) + ' p.m.   |   difference ' + calc.fmtDiff(pr.diff) + (calc.isNum(pr.pct) ? ' (' + (pr.pct > 0 ? '+' : pr.pct < 0 ? '-' : '') + Math.abs(pr.pct) + '%)' : ''), INK);
    /* Studio 3.10.19 (item u): the letter's raw notes stay on the Studio */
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
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), ps = calc.policies(state);
    if (!ps.length) return empty(doc, y, 'No personal risk policies in place.');
    return polTablePDF(doc, y, state, ps, null);          /* Studio 3.10.5: the Capital Legacy plan is printed on the Medical aid, will & short-term page */
  }
  /* Studio 3.10.1 (Paul 08/12 11:21): the Capital Legacy plan, after the personal policies: its own card and benefit table (not the four pillars), never in a total */
  function legacyPDF(doc, y, state) {
    var c = calc.legacyCard(state); if (!c) return y;
    y += 8; setText(doc, DEEP, FS.sub + 2, true); doc.text(t(calc.LEGACY_LABEL), M, y + 4);
    setText(doc, AMBERTXT, FS.small + 1, true); doc.text(t(calc.LEGACY_PDF_NOTE), M + CW, y + 4, { align: 'right' }); y += 8;
    setText(doc, INK, FS.body + 1, true); doc.text(t('Capital Legacy ' + (c.item.policyNo || '')), M, y + 4); y += 6;
    var meta = [c.product, c.underwriter ? 'Underwritten by ' + c.underwriter : '', c.start ? 'Start date ' + c.start : '', c.scheduleDate ? 'Schedule ' + c.scheduleDate : '', c.premium != null ? 'Monthly premium ' + calc.fmtPrem(c.premium) : ''].filter(Boolean).join('   |   ');
    if (meta) y = note(doc, y, meta, INK);
    y = note(doc, y, bkLine(c.item, 'legacy'), MUTED);
    if (c.linkedWill) y = note(doc, y, 'Linked to your Capital Legacy will', DEEP);
    var rows = c.benefits.map(function (bn) { return [t(bn.name + (calc.isNum(bn.pct) ? ' (' + bn.pct + '%)' : '')), t(calc.legacyWhat(bn.name) || ''), right(calc.isNum(bn.amount) ? calc.fmtR2(bn.amount) : '-')]; });
    if (c.planValue != null) rows.push([{ content: 'Plan value', colSpan: 2, styles: { fontStyle: 'bold', halign: 'left' } }, right(calc.fmtR2(c.planValue), { fontStyle: 'bold' })]);
    if (rows.length) y = table(doc, y + 1, { head: [['Benefit', 'What it does', { content: 'Benefit amount', styles: { halign: 'right' } }]], colw: [CW * 0.32, CW * 0.43, CW * 0.25], align: ['left', 'left', 'right'], body: rows }) + 2;
    c.facts.forEach(function (f) { y = note(doc, y, f[0] + ': ' + f[1], INK); });
    return y;
  }
  /* Studio 3.10.1 (Paul 08/12 10:57): the personal risk policies and the business policies are printed by this same code (the summary table, its own Total row, each policy's lines, terms and pay-out); list = the business entries for Business cover */
  function polTablePDF(doc, y, state, ps, list) {
    var pt = calc.policyTotals(state, list), age = state.header.disabilityAge ? '\nAge ' + state.header.disabilityAge : '';
    var ri = calc.replacementInfo(state);
    var tickCell = function (e) {
      var it = e.item;
      var src = it.src && it.src.kind === 'astute' ? 'Astute' + (it.src.date ? ' ' + it.src.date : '') : '';
      return { content: t(calc.polName(it) + (calc.policyTypeLabel(curState, it, true) ? '\n' + calc.policyTypeLabel(curState, it, true) : '') + '\n' + [it.product, calc.polStart(it), calc.schedWord(it)].filter(Boolean).join('  |  ') + '\n' + bkLine(it)), colSpan: 2,          /* Studio 3.10 (item 11): the policy's type on its row */ ov: { tick: bkOf(it).st }, styles: { halign: 'left', fontStyle: 'bold', cellPadding: { top: 2, bottom: 2, left: 9, right: 2 } } };
    };
    /* the red notes of a policy (replaced by a quote / will not be replaced, then the broker on record) are a table row of their own under it, so the table makes the room and nothing is drawn over the policy's text (round 1.1) */
    var noteRows = function (e) {
      var pn = calc.policyNote(state, e, ri), out = [], mk = function (txt, red) { return [{ content: t(txt), colSpan: 11, styles: { halign: 'left', fontStyle: red ? 'bold' : 'normal', textColor: red ? RED : MUTED, fontSize: FS.small + 1, fillColor: [255, 255, 255], cellPadding: { top: 1.2, bottom: 1.6, left: 9, right: 2 } } }]; };
      var ct = calc.cancelText(e.item); if (ct) out.push(mk(ct, true));          /* Studio 3.10.57 (Paul 17/12): a requested, unconfirmed cancellation stays, with its note */
      var rp = calc.ratesOf(state, e.item); if (rp) out.push(mk(rp.label, true));          /* Studio 3.9.1 (Paul 15:16): the rates in red in the policy's cell */
      var pc = calc.pendingChange(state, e.item); if (pc) out.push([{ content: t('Pending: ' + pc.text), colSpan: 11, styles: { halign: 'left', fontStyle: 'bold', textColor: AMBERTXT, fontSize: FS.small + 1, fillColor: [255, 255, 255], cellPadding: { top: 1.2, bottom: 1.6, left: 9, right: 2 } } }]);          // round 2.7: an accepted change not in force yet
      if (!pn) return out;
      out.push(mk(pn.text, true)); if (pn.brokerText) out.push(mk(pn.brokerText, pn.record === 'moves' && !pn.date));
      return out;
    };
    /* Studio 3.10.9 (Paul's approved mock-up, 09/12 16:26): ONE CARD PER POLICY, no summary table: heading (insurer + number, start, rates in red), what it covers and the broker, the figures table with its Policy total,
       the loadings and exclusions, the details (the Studio's See more panel, printed open: the PDF is the full record) and the pay-out; the one TOTAL COVERS table below the last card. Every table shares POL_W. */
    var RT = calc.sectionRetr(state, !!list), NC = RT ? 11 : 10;          /* Studio 3.10.13 (item 2): ONE rule for the section */
    var st = calc.policySummaryTotals(state, list), F = function (s, al) { return { content: t(s), styles: { halign: al || 'right', fontStyle: 'bold', fillColor: ORANGE } }; };
    var totRows = [[{ content: t(list ? 'Total business cover' : calc.TOTAL_COVERS), colSpan: 2, styles: { halign: 'left', fontStyle: 'bold', fillColor: ORANGE } }, F(A(st.life)), F(A(st.sev)), F(A(st.lsd)), F(PM(st.ip))].concat(RT ? [F(PM(st.retr))] : [], [{ content: '', colSpan: 3, styles: { fillColor: ORANGE } }, F(AP(pt.premium.all))])];          /* the same columns as the policy tables above: every total under its pillar */
    if (calc.totalCoversNote(state, list)) totRows.push([{ content: t(calc.totalCoversNote(state, list)), colSpan: NC, styles: { halign: 'left', fontSize: FS.small, textColor: MUTED } }]);
    var jn = calc.jointNotes(state, list); if (jn.length) totRows.push([{ content: t('Total premium ' + jn.join('; ') + '.'), colSpan: NC, styles: { halign: 'left', fontSize: FS.small, textColor: MUTED } }]);          /* Studio 3.10 (item 2) */
    var sn = state.header && state.header.sname, lives = function (it) { if (calc.isJoint(it)) { var nm = calc.jointNames(it, state); return calc.lifeName(nm.self, sn) + ' and ' + calc.lifeName(nm.other, sn); } if (calc.insuredOnly(it)) return calc.lifeShort(state, it) + ' insured, owned by ' + it.insuredOnly.owner; return calc.lifeShort(state, it) + '\'s own life'; };
    ps.forEach(function (e, k) {
      var it = e.item, rpp = calc.ratesOf(state, it), j = calc.isJoint(it);
      var phd = t(calc.polName(it) + (j ? ' \u00b7 Joint life' : '') + ' \u00b7 ' + calc.polStart(it));
      y += headWithRates(doc, phd, rpp, M, y + (k ? 10 : 6), DEEP);          /* Studio 3.10 (item 9): wraps inside the page; the rates in red beside the number */
      y = note(doc, y + (k ? 10 : 6), [it.product, lives(it), (function () { var bb = calc.bizBadge(curState, it); return bb ? bb.text + (bb.owner ? ' (' + bb.owner + ')' : '') : calc.policyTypeLabel(curState, it, true); })(), calc.schedWord(it)].filter(Boolean).join('  |  '), MUTED);          /* Studio 3.10.10 (row 7): the business badge with the owner company */
      y = note(doc, y, bkLine(it), MUTED);
      noteRows(e).forEach(function (r) { y = note(doc, y, r[0].content, r[0].styles.textColor || MUTED); });
      if (calc.activeLines(it).length) y = linesTable(doc, y + 1, it, true, it.ipAge || state.header.disabilityAge); else y = note(doc, y, 'No figures read yet.', MUTED);
      y = policyTermsPDF(doc, y + 2, it);
      var X = calc.extrasOf(it).filter(function (x) { return !/retrench/i.test(String(x.name || '')); }).map(calc.extraText).join('; '), bn = it.benefits || {};
      var D = [['Insurer', it.insurer], ['Product', it.product], ['Policy number', it.policyNo], ['Date of commencement', it.doc], ['Type of policy', calc.policyTypeLabel(curState, it, true)], (j || calc.insuredOnly(it)) && ['Lives covered', lives(it)],
        ['Monthly premium', calc.isNum(it.premium) ? AP(it.premium) + (calc.ownerIsOther && calc.ownerIsOther(it) ? ' (' + calc.insuredPremium(it) + ')' : j && it.joint.premium !== 'perLife' ? ' (joint, no split on the schedule)' : calc.insuredOnly(it) ? ' (' + calc.insuredPremium(it) + ')' : '') : calc.premWord(it)], ['ACI', calc.fmtAci(it)], ['ABI', calc.isNum(it.abi) ? it.abi + '%' : calc.abiList(it)],
        ['Disability to age', it.ipAge || state.header.disabilityAge], ['Life cover description', bn.life], ['Severe illness description', bn.sev], ['Lump sum disability description', bn.lsd], ['Income protector description', bn.ip], ['Other benefit', X],
        ['Cession', calc.cessionsOf(it).length ? 'Ceded (' + calc.cessionsOf(it).length + ' cession letter' + (calc.cessionsOf(it).length > 1 ? 's' : '') + ' on file)' : it.cession === true || it.cession === 'true' ? 'Ceded' : it.cession === false || it.cession === 'false' ? 'Not ceded' : ''], ['Broker on record', bkOf(it).text]].filter(function (d) { return d && d[1] != null && String(d[1]).trim() !== ''; });
      if (D.length) { var DR = []; for (var i = 0; i < D.length; i += 2) DR.push([{ content: t(D[i][0]), styles: { halign: 'left', textColor: MUTED } }, { content: t(String(D[i][1])), styles: { halign: 'left' } }].concat(D[i + 1] ? [{ content: t(D[i + 1][0]), styles: { halign: 'left', textColor: MUTED } }, { content: t(String(D[i + 1][1])), styles: { halign: 'left' } }] : [{ content: '', colSpan: 2 }]));
        y = table(doc, y + 2, { head: [[{ content: 'Details', colSpan: 4, styles: { halign: 'left' } }]], colw: [CW * 0.17, CW * 0.33, CW * 0.17, CW * 0.33], align: ['left', 'left', 'left', 'left'], body: DR }); }
      if (calc.clientShown(it)) y = note(doc, y + 2, 'In short: ' + calc.clientShown(it), INK);          /* Studio 3.10.19 (item u): only the approved client text */
      y = cmpTable(doc, y + 4, it, state);                                                // a BrightRock policy whose pay-out guide is on file shows it under its lines
    });
    y = table(doc, y + 6, { head: [[{ content: t(calc.totalCoversHeading(state, list, !!list)), colSpan: 2, styles: { halign: 'left' } }].concat(['Life cover', 'Severe illness', 'Lump sum disability', 'Income protector'].concat(RT ? [calc.RETR_LABEL] : []).map(function (h) { return { content: h, styles: { halign: 'right' } }; }), [{ content: '', colSpan: 3 }, { content: 'Premium', styles: { halign: 'right' } }])], colw: RT ? POL_SUM : POLNR_W, align: ['left', 'left'], body: totRows });          /* Studio 3.10.8: its own table, below the last policy */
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
    if (sv) { var pol = calc.servicingPolicy(state, q); y = note(doc, y, pol ? 'On ' + calc.policyRef(pol) : 'Not tied to a current policy', DEEP); if (calc.clientReason(q)) y = note(doc, y, 'Reason: ' + calc.clientReason(q), INK); var tn = calc.servicingTermsNote(state, q, { client: true }); if (tn) y = note(doc, y, tn, RED); }          /* Studio 3.9 (Paul, rule 5; 14:25: every output) */
    var age = q.disabilityAge || state.header.disabilityAge, det = [q.rates ? 'Rates: ' + q.rates : '', age ? 'Disability to age ' + age : '', calc.fmtAci(q) ? 'ACI ' + calc.fmtAci(q) : '', calc.isNum(q.premium) ? 'Monthly premium ' + calc.fmtPrem(q.premium) : ''].filter(Boolean);
    if (det.length) y = note(doc, y, det.join('   |   '), INK);
    y = linesTable(doc, y, q, false, age) + 3;
    y = ipNote(doc, y, q);
    { var wy = calc.clientWhy(q); if (wy) y = note(doc, y + 1, 'Why this quote: ' + wy, INK); }          /* Studio 3.10.53 (item 3a, Paul 16/12 15:07): Paul's typed reason, printed under the quote */
    { var qt = calc.quoteTerms(state, q); if (qt) y = policyTermsPDF(doc, y + 2, qt.item || {}, qt); }          /* Studio 3.9.1: the servicing quote's own Loadings and exclusions, below its premium, above its pay-out */
    if (q.counterOf) y = counterHead(doc, y + 2, state, q);
    y = cmpTable(doc, y + 2, q, state);
    if (!(q.counterOf && !calc.activeLines(q).length)) y = compareTable(doc, y + 3, state, q);
    if (sv) y = changesPart(doc, y + 3, state, q);
    y = uwBlock(doc, y + 3, q, state);
    if (!sv) y = replLines(doc, y + 2, state, q);
    return y;
  }
  /* Studio 3.10.29 (Paul's GO 12/12 22:44, item 1): 3.10.21's "only the live counter offer" is WITHDRAWN: the SIGNED quote in full first, the COL in full below it (with its highlighted premium line, item 2), a Reduced COL below
     that with the cover difference table (item 3) */
  function chainOf(state, q) { return calc.clientChain(state, q); }
  function chainBlock(doc, y, state, x) { y = quoteBlock(doc, y, state, x); return reducedPdf(doc, y, state, x); }          /* Studio 3.10.49 item 3: the amber 'Compared with the signed quote' block is gone; the counter offer's head prints the premium before / after and the terms per pillar */
  function reducedPdf(doc, y, state, r) {
    var T = calc.reducedTable(state, r); if (!T) return y;
    setText(doc, DEEP, FS.sub, true); doc.text(t('Cover difference: signed quote, counter offer and reduced counter offer'), M, y + 7);
    var LESS = { fontStyle: 'bold', textColor: RED, fillColor: [253, 236, 234] }, v = function (x, m) { return calc.isNum(x) ? A(x) + (m ? ' p.m.' : '') : 'Not in this quote'; };
    return table(doc, y + 9, { head: [['Need', 'Benefit'].concat(T.cols)], colw: [62, 46, 55, 55, 55], align: ['left', 'left', 'right', 'right', 'right'],
      body: T.rows.map(function (x) { return [{ content: t(x.need), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(x.label), styles: { halign: 'left' } }, right(v(x.v[0], x.monthly)), right(v(x.v[1], x.monthly)), right(v(x.v[2], x.monthly), x.less ? LESS : {})]; })
        .concat([[{ content: 'Monthly premium', colSpan: 2, styles: { halign: 'left', fontStyle: 'bold', fillColor: BLUE } }].concat(T.premium.map(function (x) { return right(calc.isNum(x) ? A(x) : 'Not on file', { fontStyle: 'bold', fillColor: BLUE }); }))]) }) + 2;
  }
  function servicingPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), by = {}, order = [];
    svQuotes(state).forEach(function (q) { var pol = calc.servicingPolicy(state, q), k = pol ? pol.id : 'none'; if (!by[k]) { by[k] = { pol: pol, qs: [] }; order.push(k); } by[k].qs.push(q); });
    order.forEach(function (k, gi) {
      var g = by[k]; if (gi) y += 6;
      setText(doc, DEEP, FS.sub + 2, true); doc.text(t(g.pol ? calc.policyRef(g.pol) : 'Not tied to a current policy'), M, y + 6); y += 10;
      calc.byDate(g.qs).forEach(function (q, i) {          /* Studio 3.10.54 (rule 50): date order inside each policy group */ chainOf(state, q).forEach(function (x, j) { if (i || j) y += 6; y = chainBlock(doc, y, state, x); }); });
    });
    return y;
  }
  function newPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title);
    nbQuotes(state).forEach(function (q, i) { chainOf(state, q).forEach(function (x, j) { if (i || j) y += 6; y = chainBlock(doc, y, state, x); }); });
    return y;
  }
  /* ---------- 7.2 Group benefits: the five fixed rows, one line per scheme ---------- */
  function groupPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), gs = calc.groupItems(state).filter(function (g) { return g.kind === 'risk'; });
    if (!gs.length) return empty(doc, y, 'No group benefits in place.');
    if (!gs.some(calc.groupHasFigures) && !calc.groupItems(state).some(function (g) { return calc.isNum(g.lifeMultiple); })) return empty(doc, y, 'No group benefit figures are on file.');          // Studio 3.3 (item 3): never a table of nothing
    if (calc.groupYearNote(state)) y = note(doc, y, calc.groupYearNote(state), INK);          /* Studio 3.2 (item 4): which year these benefits are */
    calc.groupItems(state).forEach(function (g) { calc.groupDetail(g).forEach(function (d) { y = note(doc, y, (calc.tradeName(g.provider) || 'Group scheme') + ': ' + d.text, INK); }); });
    gs.forEach(function (g) { y = note(doc, y, (calc.tradeName(g.provider) || 'Group scheme') + ':', INK); calc.groupSummary(g).forEach(function (t) { y = note(doc, y, '   ' + t, INK); }); });          // Studio 3.10.24 (item 5): one line per benefit
    var ROWS = [['life', 'Group life cover'], ['sev', 'Severe illness'], ['lsd', 'Lump sum disability'], ['ip', 'Income disability (p.m.)'], ['funeral', 'Funeral cover']];
    var cellOf = function (g, k) {
      var c = g[k], zero = g.astuteZero && g.astuteZero.list && g.astuteZero.list.indexOf(k) >= 0, has = c && calc.isNum(c.amount) && c.amount > 0;
      var src = c && c.from === 'astute' ? 'Astute ' + (c.date || '') : (g.statementDate ? 'Statement ' + g.statementDate : (g.src && g.src.kind === 'factfind' ? 'Fact Find' : '')), d = c && c.from === 'astute' ? c.date : g.statementDate, yr = calc.olderYear(state, d);
      return { amount: has ? (k === 'ip' ? PM(c.amount) : A(c.amount)) : (zero ? 'Not supplied' : 'N/A'), ends: c && c.endAge != null && c.endAge !== '' && c.endAge !== 'Not found' ? (/^\d+$/.test(String(c.endAge)) ? 'To age ' + c.endAge : String(c.endAge)) : 'N/A', wait: calc.groupWait(g, k) || 'N/A',          /* Studio 3.10.32 (item 18) */ src: has || zero ? src + (yr ? '  [' + yr + ']' : '') : 'N/A' };          /* Studio 3.8 (3.7.1 b): N/A, never a dash */
    };
    var body = ROWS.map(function (r) {
      var cs = gs.map(function (g) { return cellOf(g, r[0]); }), join = function (f) { return cs.map(f).join('\n'); };
      return [{ content: t(r[1]), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(gs.map(function (g) { return calc.tradeName(g.provider) || 'Group scheme'; }).join('\n')), styles: { halign: 'left' } }, right(join(function (c) { return c.amount; })), right(join(function (c) { return c.ends; })), right(join(function (c) { return c.wait; })), { content: t(join(function (c) { return c.src; })), styles: { halign: 'left' } }];
    });
    y = table(doc, y, { head: [['Benefit', 'Provider', 'Amount', 'Ends at', 'Waiting period', 'Source and date']], colw: [55, 50, 40, 32, 30, 66], align: ['left', 'left'], body: body });
    /* Studio 3.5.3 (item 4): the broker on record of each scheme, once, under the table (one cell holds several schemes, so no mark in it) */
    return sayPDF(doc, table(doc, y + 2, { draw: drawOv, head: [['Scheme', 'Broker on record']], colw: [105, 168], align: ['left', 'left'], body: gs.map(function (g) { var bb = bkOf(g); return [{ content: t(calc.tradeName(g.provider) || 'Group scheme'), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(bb.text), ov: { tick: bb.st }, styles: { halign: 'left', cellPadding: { top: 2, bottom: 2, left: 10, right: 2 } } }]; }) }), gs.map(function (g) { return { item: g, name: calc.tradeName(g.provider) || 'Group scheme' }; }));          /* Studio 3.10.19 (item u) */
  }
  /* ---------- 7.3 Investments (discretionary only) ---------- */
  function srcLine(vs, date, state) { var k = vs && vs.kind, d = (vs && vs.date) || date || '', w = k === 'astute' ? 'Astute' : k === 'factfind' ? 'Fact Find' : k ? 'Statement' : '', yr = calc.olderYear(state, d); return w ? w + (d ? ' ' + d : '') + (yr ? '  [' + yr + ']' : '') : '-'; }
  function investmentsPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), items = calc.discretionary(state), pi = calc.personalInvestments(state);
          /* Studio 3.10.20: the endowment-in-risk note is an internal check (Checks panel only) */
    if (!items.length) return empty(doc, y, 'No personal investments in place.');
    var rows = items.map(function (i) {
      return [{ content: t(calc.tradeName(i.provider) + '\n' + (i.product || '') + '\n' + bkLine(i)), ov: { tick: bkOf(i).st }, styles: { halign: 'left', fontStyle: 'bold', cellPadding: { top: 2, bottom: 2, left: 9, right: 2 } } }, center(calc.numShown(i).text || 'Not on file'), center(i.startDate || 'Not on file'), right(A(i.gross)), { content: t(srcLine(i.valueSource, i.valueDate, state)), styles: { halign: 'left' } },
        right(calc.isNum(i.monthly) ? PMP(i.monthly) : '-'), right(calc.isNum(i.returnRate) ? PC(i.returnRate) + (i.returnBasis ? '\n' + t(i.returnBasis) : '') : (i.returnBasis ? t(i.returnBasis) : '-'))];
    });
    var f = function (s2) { return right(s2, { fontStyle: 'bold', fillColor: ORANGE }); };
    rows.push([{ content: 'Total', styles: { halign: 'left', fontStyle: 'bold', fillColor: ORANGE } }, f(''), f(''), f(calc.isNum(calc.invShow(pi).gross) ? A(pi.gross) : calc.NOT_ON_FILE), f(''), f(calc.isNum(calc.invShow(pi).monthly) ? PMP(pi.monthly) : calc.NOT_ON_FILE), f('')]);          // Studio 3.10.17 (e)
    return sayPDF(doc, table(doc, y, { head: [['Investment', 'Policy number', 'Start date', 'Value', 'Value date and source', 'Contribution p.m.', 'Rate of return']], colw: [62, 32, 28, 34, 48, 34, 35], align: ['left'], body: rows, draw: drawOv }), items.map(function (i) { return { item: i, name: calc.nameNo(i.provider, i.policyNo) || i.product || 'Investment' }; }));
  }
  /* ---------- 7.4 Retirement funds ---------- */
  function retirePage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), fs = calc.retirementFunds(state), tt = calc.fundTotals(state), sh = calc.fundShow(tt);          // Studio 3.10.17 (e): never R0.00 for nothing
    if (!fs.length) return empty(doc, y, 'No retirement funds in place.');
    var rows = fs.map(function (f) {
      var ee = f.employee === 'N/A' ? 'N/A' : calc.isNum(f.employee) ? PMP(f.employee) + (f.employeeFrom ? '\n(' + f.employeeFrom + ')' : '') : (f.employerFund ? 'POI needed' : '-'), er = f.employer === 'N/A' ? 'N/A' : (calc.isNum(f.employer) ? PMP(f.employer) : 'POI needed');
      return [{ content: t(calc.tradeName(f.provider) + '\n' + (f.product || '') + (f.administrator ? '\nadministered by ' + f.administrator : '') + (f.employerFund ? '\nThrough employer' : '') + '\n' + bkLine(f.item)), ov: { tick: bkOf(f.item).st }, styles: { halign: 'left', fontStyle: 'bold', cellPadding: { top: 2, bottom: 2, left: 9, right: 2 } } },          /* Studio 3.5.3 (item 4): the broker on record (Paul: the Retirement funds page had none) */ center(f.type), center(calc.numShown(f).text || 'Not on file'), center(f.startDate || 'Not on file'), right(A(f.value)), { content: t(srcLine(f.source, f.date, state)), styles: { halign: 'left' } },
        right(ee + (f.words ? '\n' + t(calc.contribLine(f.words)) : '')), right(er), right(calc.isNum(f.rate) ? PC(f.rate) + (f.basis ? '\n' + t(f.basis) : '') : (f.basis ? t(f.basis) : '-'))];
    });
    var f2 = function (s2) { return right(s2, { fontStyle: 'bold', fillColor: ORANGE }); };
    rows.push([{ content: 'Total', styles: { halign: 'left', fontStyle: 'bold', fillColor: ORANGE } }, f2(''), f2(''), f2(''), f2(calc.isNum(sh.value) ? A(sh.value) : sh.value), f2(''), f2(pdfPoi(sh.employee, tt.poiNeeded)), f2(pdfPoi(sh.employer, tt.poiNeeded)), f2('')]);
    y = table(doc, y, { draw: drawOv,  head: [['Fund', 'Type', 'Policy number', 'Start date', 'Value', 'Value date and source', 'Employee contribution p.m.', 'Employer contribution p.m.', 'Rate of return']], colw: [46, 22, 26, 24, 28, 36, 32, 30, 29], align: ['left'], body: rows });
    y = note(doc, y + 1, endDot('Total employee contributions: ' + calc.poiTotal(sh.employee, tt.poiNeeded, ' (POI needed for a fund with no payslip)')), INK);
    return sayPDF(doc, note(doc, y, endDot('Total employer contributions: ' + calc.poiTotal(sh.employer, tt.poiNeeded, ' (POI needed)')), INK), fs.map(function (f) { return { item: f.item, name: calc.nameNo(f.provider, f.policyNo) || f.product || 'Fund' }; }));
  }
  /* Studio 3.10.17 (f): a sentence ends with ONE full stop ("R1,200.00 p.m." took a second one: "p.m.."); (e): the Total row's contribution, N/A or Not on file when there is nothing */
  function endDot(t) { return /\.$/.test(t) ? t : t + '.'; }
  function pdfPoi(v, poi) { if (v === 'N/A' || v === calc.NOT_ON_FILE) return v; return poi && !(calc.isNum(v) && v > 0) ? 'POI needed' : PMP(v) + (poi ? '\nPOI needed' : ''); }
  /* ---------- 7.5 Medical aid, will & short-term: one row each ---------- */
  function otherPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), items = calc.active(state.blocks.other.items), by = function (k) { return items.filter(function (x) { return x.key === k; })[0]; };
    var holds = function (it) { return !!it && (['company', 'product', 'policyNo'].some(function (k) { return String(it[k] == null ? '' : it[k]).trim() !== ''; }) || calc.isNum(it.premium)); };
    var fo = (state.factFind && state.factFind.facts && state.factFind.facts.other) || {}, ans = { medical: fo.ma, gap: fo.gap, will: fo.will, shortterm: fo.shortterm };
    var will = by('will'), leg = by('legacy'), same = calc.willLegacySame(will, leg);          /* Studio 3.10.36 (C4) */
    var rows = [['medical', 'Medical aid', 'No medical aid.'], ['gap', 'Gap cover', 'No gap cover.'], ['will', 'Will', 'No will recorded.'], ['legacy', 'Legacy protection plan', ''], ['shortterm', 'Short-term insurance', 'No short-term insurance recorded.']].filter(function (r) { var it = by(r[0]); return it && (r[0] !== 'legacy' || (holds(it) && !same)); }).map(function (r) {
      var it = by(r[0]), w = r[0] === 'will' && same ? leg : null, has = holds(it) || !!w, a = String((ans[r[0]] || {}).value || ''), bk = (ans[r[0]] || {}).broker;
      var not = !w && OV.pres && OV.pres.notHeld ? OV.pres.notHeld(state, it) : false;          /* Studio 3.10.22 (E): a cover the client does not have says so, with no broker */
      var prov = has ? (calc.tradeName(it.company) || (w && calc.tradeName(w.company)) || '-') : not ? OV.pres.notHeldSentence(state, r[0], r[1]) : (/^(no|none)$/i.test(a) ? r[2] : '-')          /* "No gap cover." only when the Fact Find says none */;
      var plan = calc.willPlan(it, w, '  |  ');          // Studio 3.10.25 (item 3)
      var bob = bkOf(it, it.key), broker = !not && (has || it.ffBroker) ? bob.text : '-';          /* Studio 3.5.3 (items 4, 5): Wealth Revolution (Valerie / Cameron), another broker, or not known */
      return [{ content: t(w ? calc.WILL_LEGACY : r[1]), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(prov), styles: { halign: 'left' } }, { content: t(plan || '-'), styles: { halign: 'left' } }, (!not && (has || it.ffBroker) ? { content: t(broker), ov: { tick: bob.st }, styles: { halign: 'left', cellPadding: { top: 2, bottom: 2, left: 10, right: 2 } } } : { content: t(broker), styles: { halign: 'left' } }), { content: t(calc.clientShown(it) + (r[0] === 'shortterm' ? (calc.clientShown(it) ? '  |  ' : '') + 'Managed by Cameron Maritz' : '')),          /* Studio 3.10.19 (item u): the approved client text, never the raw note */ styles: { halign: 'left', fontSize: FS.small + 1 } }];
    });
    /* Studio 3.10.36 (C4, the Fix Skills chat's sweep): never a completely empty row (no provider, no plan, no broker, no note): the row the content standard keeps says 'Nothing on file' */
    var blank = function (c) { var v = String(c && typeof c === 'object' ? c.content : c == null ? '' : c).trim(); return v === '' || v === '-'; };
    rows.forEach(function (cells) { if (cells.slice(1).every(blank)) { if (cells[1] && typeof cells[1] === 'object') cells[1].content = t('Nothing on file'); else cells[1] = t('Nothing on file'); } });
    /* Studio 3.10.20: the Capital Legacy amber line is an internal check (Checks panel only): never in the Note column */
    return legacyPDF(doc, table(doc, y, { draw: drawOv,  head: [['Item', 'Provider', 'Plan / detail', 'Broker', 'Note']], colw: [48, 52, 52, 36, 85], align: ['left', 'left', 'left', 'left', 'left'], body: rows }), state);          /* Studio 3.10.5 (Paul 08/12 18:30): the Capital Legacy plan beside the Will */
  }
  /* ---------- 7.6 Needs & shortfall ---------- */
  function needsPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), fs = calc.fnaShown(state), s = calc.shortfall(state), ry = schema.reviewYear(state);
    if (!fs) return empty(doc, y, 'No FNA on file.');
    var q = fs.quote, d = schema.parseDMY(q.date);
    setText(doc, fs.last ? AMBERTXT : DEEP, FS.sub + 1, true);
    var hl = doc.splitTextToSize ? doc.splitTextToSize(t(calc.fnaHeadline(state, fs)), CW) : [t(calc.fnaHeadline(state, fs))]; doc.text(hl, M, y + 5); y += 3 + 5 * hl.length;          // Studio 3.5.5 (Paul): the FNA's CP number and date, with his sentence when it is from an earlier review
    if (fs.last && ((calc.acceptanceOf(state, q) || {}).verdict || q.status !== 'pending')) { setText(doc, calc.statusClass(q, state) === 'notaccepted' ? RED : INK, 9, true); doc.text(t('Status: ' + calc.statusText(q, state)), M, y + 5); y += 5; }          // Studio 3.9.4 (item 3): an older FNA's verdict (Accepted / Not accepted), once it is decided
    y += 8;          /* Studio 3.5.5: the FNA's name, CP number and date are on the heading line above; the table keeps its place on the page (the golden quote table is unchanged) */          /* no premium on the Needs page: the Studio and the Presentation show none (and a last FNA carries none: the rulebook); the quote's premium is on New policy quotes */
    if (!fs.last) { chainOf(state, q).forEach(function (x, j) { if (j) y += 6; y = chainBlock(doc, y, state, x); }); y += 2; }          /* with its counter offers, as every quote page */          /* Studio 3.8 (Paul, item 9): an FNA of this review is shown HERE only: its whole quote block (decision, table, premium, pay-out, comparison) */
    else { y = ipNote(doc, linesTable(doc, y, q, false, q.disabilityAge || state.header.disabilityAge) + 3, q) + 1;
    y = cmpTable(doc, y + 2, q, state) + 2; }          // Studio 3.3 (item 4): the FNA's change moment pay-out, as on the Studio and the Presentation
    setText(doc, DEEP, FS.sub + 1, true); doc.text('Shortfall', M, y + 5); setText(doc, INK, 8.5, false); doc.text(t('worked out from ' + calc.quoteId(q)), M + 24, y + 5); y += 8;
    var rows = [['life', 'Life cover'], ['sev', 'Severe illness'], ['lsd', 'Lump sum disability'], ['ip', 'Income protector (R p.m.)']].map(function (r) {
      var k = r[0], life = k === 'life', v = function (n) { return k === 'ip' ? PM(n) : A(n); };
      return [{ content: r[1], styles: { halign: 'left', fontStyle: 'bold' } }, right(v(s.fna[k])), right(s.group[k] ? v(s.group[k]) : 'N/A'), right(life && s.pi.gross ? A(s.pi.gross) : 'N/A'), right(life && s.rf.value ? A(s.rf.value) : 'N/A'), right(v(s.cover[k])), right(v(s.short[k]), { fontStyle: 'bold', fillColor: ORANGE })];
    });
    y = table(doc, y, { head: [['Pillar', 'Need', 'Group risk benefits', 'Investments', 'Retirement & pension funds', 'Current cover', 'Shortfall']], colw: [55, 36, 36, 36, 38, 36, 36], align: ['left'], body: rows });
    y = note(doc, y + 1, 'Worked out from the ' + calc.quoteId(q) + '. Your investments and retirement funds count towards the life cover shortfall; your group benefits count towards their own cover. Your personal risk policies are not counted.');
    var sq = calc.mainQuotes(state, 'shortfallQuote').length ? 'New policy quotes' : (calc.mainQuotes(state, 'svShortfall').length ? 'Servicing quotes' : '');
    return sq ? note(doc, y, 'Shortfall quote: see ' + sq + '.', INK) : y;
  }
  /* ---------- 11 Investments & goals ---------- */
  function goalsPage(doc, state, b) {
    var y = pageTitle(doc, pn(state, b) + '. ' + b.title), items = calc.shownProposed(state), gl = calc.active(state.blocks.goals.items);
    if (!items.length && calc.requestedProposals(state).length) { setText(doc, DEEP, FS.sub + 1, true); doc.text('Proposed investments', M, y + 5); y += 8; setText(doc, INK, FS.body, false); doc.text(calc.REQUESTED, M, y + 4); y += 10; }          // Studio 3.10.43 (4)
    if (items.length) {
      setText(doc, DEEP, FS.sub + 1, true); doc.text('Proposed investments', M, y + 5); y += 8;
      y = table(doc, y, { head: [['Type', 'Provider', 'Quote number', 'Lump sum', 'Monthly', 'Net invested', 'ACI']], colw: [55, 50, 38, 34, 34, 34, 28], align: ['left', 'left', 'left'],
        body: items.map(function (i) { return [{ content: t(i.type), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(calc.tradeName(i.provider) || '-'), styles: { halign: 'left' } }, { content: t(i.quote || '-'), styles: { halign: 'left' } }, right(A(i.lump)), right(calc.isNum(i.monthly) ? PMP(i.monthly) : '-'), right(A(i.netInvested)), right(PC(i.aci))]; }) }) + 4;
    }
    if (gl.length) {
      setText(doc, DEEP, FS.sub + 1, true); doc.text('Goal analysis reports', M, y + 5); y += 8;
      gl.forEach(function (g) {
        var name = g.kind === 'rgar' ? 'Retirement Goal Analysis Report (RGAR)' : 'Education Goal Analysis Report (EGAR)', figs = [calc.isNum(g.currentValuePm) ? 'current value ' + calc.fmtR(g.currentValuePm) + ' p.m.' : '', calc.isNum(g.futureValuePm) ? 'future value ' + calc.fmtR(g.futureValuePm) + ' p.m.' : '', calc.isNum(g.premium) ? 'premium ' + calc.fmtR(g.premium) + ' p.m.' : ''].filter(Boolean).join(', ');
        y = note(doc, y, calc.goalName(state, g) + ': ' + calc.goalLine(state, g, true), INK);          // Studio 3.10 (item 12): the date it was done, never "this review" for an older report
      });
    }
    return y;
  }
  function businessPage(doc, state, b) {
    var bz = calc.business(state), y = pageTitle(doc, pn(state, b) + '. Business cover' + (bz.name ? ' - ' + bz.name : ''));   /* the menu's name first */
    var facts = [['Type of ownership', bz.structure], ['What it does', bz.does], ['Your shareholding', bz.share ? (/%/.test(bz.share) ? bz.share : bz.share + '%') : ''], ['Business loans / surety signed', bz.loans]].filter(function (x) { return x[1]; });
    if (facts.length) y = table(doc, y, { head: [['The business', '']], colw: [80, 193], align: ['left', 'left'], body: facts.map(function (x) { return [{ content: t(x[0]), styles: { halign: 'left', fontStyle: 'bold' } }, { content: t(x[1]), styles: { halign: 'left' } }]; }) }) + 4;
    if (bz.partners.length) y = table(doc, y, { head: [['Partners and shareholders', 'Shareholding']], colw: [193, 80], align: ['left'], body: bz.partners.map(function (p) { return [{ content: t(p.name), styles: { halign: 'left' } }, right(p.pct ? (/%/.test(p.pct) ? p.pct : p.pct + '%') : '-')]; }) }) + 4;
    var be = calc.bizEntries(state), ffo = bz.policies.filter(function (p) { return !p.fromDoc; });          /* Studio 3.10.1: each business policy printed like a personal one, its own totals; a Fact Find row with no document keeps its short row */
    if (be.length) { y = note(doc, y, 'Existing business policies', DEEP); y = polTablePDF(doc, y, state, be, be) + 4; }
    y = ffo.length ? table(doc, y, { draw: drawOv, head: [[be.length ? 'In the Fact Find, no schedule yet' : 'Existing business policies', 'Insurer', 'Cover', 'Premium']], colw: [80, 73, 60, 60], align: ['left', 'left'], body: ffo.map(function (p) { var pb = { ffBroker: p.broker }; return [{ content: t((p.type || '-') + '\n' + bkLine(pb, 'business')), ov: { tick: bkOf(pb, 'business').st }, styles: { halign: 'left', fontStyle: 'bold', cellPadding: { top: 2, bottom: 2, left: 9, right: 2 } } }, { content: t(p.insurer || '-'), styles: { halign: 'left' } }, right(A(p.cover)), right(AP(p.premium))]; }) }) + 4 : (be.length ? y : empty(doc, y, 'There are no business policies in place.'));
    if (bz.quotes.length) y = table(doc, y, { head: [['This review\'s business quotes', 'Amount']], colw: [213, 60], align: ['left'], body: bz.quotes.map(function (q) { return [{ content: t(q.type + (q.keyman ? ' (' + q.keyman + ')' : '') + (q.lender ? ' (' + q.lender + ')' : '')), styles: { halign: 'left', fontStyle: 'bold' } }, right(A(q.amount))]; }) });
    return y;
  }
  var PAGES = { policies: policiesPage, group: groupPage, investments: investmentsPage, retire: retirePage, other: otherPage, needs: needsPage, servicing: servicingPage, newq: newPage, goals: goalsPage, business: businessPage };

  /* One page, drawn on a page of height H. Returns how far down the content reached (so the page can be made exactly that tall). */
  function drawPage(doc, state, id, H, measuring, pages) {
    if (id === 'cover') return cover(doc, state, H, measuring, pages);
    var b = seqOf(state).filter(function (x) { return x.id === id; })[0] || { id: id, title: id };
    tabRow(doc, id, pages, measuring);
    return commentPDF(doc, PAGES[id](doc, state, b), state, id);
  }
  /* Studio 3.10.13 (item 4, Paul 10/12 15:27): the section's comment under its last table; nothing when it is empty */
  function commentPDF(doc, y, state, id) {
    var v = schema.sectionComment(state, id); if (!v) return y;
    y += 6; setText(doc, DEEP, 11, true); doc.text(t('Comments'), M, y + 4); y += 7;
    setText(doc, INK, 9.5, false);
    var lines = []; v.split(/\r?\n/).forEach(function (p) { lines = lines.concat(doc.splitTextToSize ? doc.splitTextToSize(t(p) || ' ', CW) : [t(p)]); });
    doc.text(lines, M, y + 3); return y + 3 + 4.6 * lines.length + 1;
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
      var scratch = speak(new jsPDF({ unit: 'mm', format: [W, 4000], orientation: 'portrait' }));
      return Math.max(MIN_H, Math.ceil(drawPage(scratch, state, id, 4000, true, pages) + M));
    });
    var doc = speak(new jsPDF({ unit: 'mm', format: [W, heights[0]], orientation: orient(heights[0]) }));
    ids.forEach(function (id, i) { if (i) doc.addPage([W, heights[i]], orient(heights[i])); drawPage(doc, state, id, heights[i], false, pages); });
    if (doc.setDisplayMode) doc.setDisplayMode('fullpage', 'single');
    if (doc.setProperties) doc.setProperties({ title: schema.fileName(state), subject: 'Client Overview', author: 'Wealth Revolution' });
    return doc;
  }
  OV.pdf = { build: build, pagesOf: pagesOf, TABS: TABS, W: W, MIN_H: MIN_H, you: you };
})();
