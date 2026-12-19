/* Builds the Fact Find PDF from the saved answers, using the Wealth Revolution look.
   The PDF is generated, not filled into an old form, so lists grow onto extra pages as needed. */
(function () {
  var FF = window.FF, util = FF.util, schema = FF.schema, calc = FF.calc, store = FF.store;

  /* Colours taken from the Wealth Revolution logo: its blue (#27A8E0) and grey. DEEP is a darker blue for small text so it stays readable. */
  var ACCENT = [39, 168, 224], DEEP = [18, 118, 168], ACCENT_SOFT = [225, 243, 251], INK = [40, 40, 42], MUTED = [110, 110, 113], LINE = [205, 222, 232], PALE = [243, 249, 252];
  var GO = [31, 122, 66], STOP = [179, 38, 30], GO_SOFT = [226, 242, 231], STOP_SOFT = [250, 229, 226], MAYBE = [150, 110, 0], MAYBE_SOFT = [253, 243, 205];            // a priority area that is wanted, one that is not, and one the client is thinking about
  var M = 14, W = 210, PAGE_H = 297, CW = W - 2 * M;

  /* Standard PDF fonts cannot show every character. Keep to what they can. */
  function t(s) {
    return String(s == null ? '' : s).replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—‐‑‒−]/g, '-').replace(/[\xa0\u2002\u2003\u2009\u200a\u202f]/g, ' ').replace(/[\u200b\u200c\u200d\ufeff]/g, '')
      .replace(/…/g, '...').replace(/[•‣◦⁃▪●]/g, '-').replace(/→/g, '->').replace(/←/g, '<-').replace(/↔/g, '<->').replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/≈/g, '~')   // symbols the PDF's font has no shape for, as the plain text they stand for
      .replace(/[^\x09\x0a\x0d\x20-\x7e\xa1-\xff]/g, '?');
  }
  function fieldValue(f, state, ctx) { return f.calc ? calc.field(f.calc, ctx) + (f.calcNote && calc.fieldNote(f.calcNote, ctx) ? '\n' + calc.fieldNote(f.calcNote, ctx) : '') : (f.money ? util.formatMoney(state.f[f.id].v) : (f.t === 'multi' && !f.nona && !state.f[f.id].v ? '(not asked yet)' : state.f[f.id].v)); }

  /* label/value pairs two to a row; wide boxes (notes) take a full row */
  function fieldRows(items) {
    var rows = [], pending = null;
    function flush() { if (pending) { rows.push([pending[0], pending[1], '', '']); pending = null; } }
    items.forEach(function (it) {
      if (it.wide) { flush(); rows.push([it.label, { content: it.value, colSpan: 3 }]); return; }
      if (pending) { rows.push([pending[0], pending[1], it.label, it.value]); pending = null; } else pending = [it.label, it.value];
    });
    flush();
    return rows;
  }
  var GRID = {
    theme: 'grid', styles: { font: 'helvetica', fontSize: 8.5, cellPadding: { top: 1.6, bottom: 1.6, left: 2, right: 2 }, lineColor: LINE, lineWidth: 0.2, textColor: INK, overflow: 'linebreak', valign: 'middle' },
    headStyles: { fillColor: ACCENT_SOFT, textColor: DEEP, fontStyle: 'bold', fontSize: 8.5, lineColor: LINE }
  };
  var PAIR_COLS = { 0: { cellWidth: 37, textColor: MUTED, fillColor: PALE, fontSize: 8 }, 1: { cellWidth: 54 }, 2: { cellWidth: 37, textColor: MUTED, fillColor: PALE, fontSize: 8 }, 3: { cellWidth: 54 } };

  function build(state) {
    var jsPDF = window.jspdf.jsPDF, doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    var ctx = store.ctxFor(state), name = store.clientName(state) || 'New client', y = 0, firstAdvisor = true;

    function ensure(h) { if (y + h > PAGE_H - 18) { doc.addPage(); y = 22; } }
    function after() { y = doc.lastAutoTable.finalY + 4; }
    function table(opts) {
      doc.autoTable(Object.assign({ startY: y, margin: { left: M, right: M, top: 22, bottom: 18 }, rowPageBreak: 'avoid' }, GRID, opts));
      after();
    }
    /* ----- first page header ----- */
    var logo = FF.logo, lw = 46, lh = lw * logo.h / logo.w;
    doc.addImage(logo.data, 'PNG', M, 8, lw, lh);
    doc.setDrawColor.apply(doc, ACCENT); doc.setLineWidth(0.6); doc.line(M, 8 + lh + 3, W - M, 8 + lh + 3);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor.apply(doc, INK); var ty = 8 + lh + 12; doc.text('CLIENT FACT FIND', M, ty);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor.apply(doc, MUTED);
    doc.text(t(name), W - M, ty - 4, { align: 'right' });
    doc.text('Completed ' + t(state.f.date.v) + '  |  Advisor ' + t(schema.advisor), W - M, ty + 1, { align: 'right' });
    y = ty + 8;

    function sectionHeading(title) {
      ensure(52);
      doc.setFillColor.apply(doc, ACCENT); doc.rect(M, y, CW, 7, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(255, 255, 255); doc.text(t(title.toUpperCase()), M + 2.5, y + 4.9);
      y += 10;
    }
    function blockTitle(title) {
      ensure(34);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor.apply(doc, DEEP); doc.text(t(title), M, y + 3);
      y += 5;
    }
    /* A box of notes whose headings are bold (Current Client File Summary Notes): the label, then one line per row, a heading line (all capitals, see util.isHeadingLine) in bold, inside one frame. */
    function headsBox(f, text) {
      var lines = String((text != null ? text : fieldValue(f, state, ctx)) || '').split(/\r?\n/);
      ensure(Math.min(lines.length * 5 + 12, 60));
      var body = lines.map(function (ln, i) {
        var h = util.headingKind(f.heads, ln), big = h && util.headingBig(f.heads), st = { fontStyle: h ? 'bold' : 'normal', lineWidth: { top: 0, bottom: i === lines.length - 1 ? 0.2 : 0, left: 0.2, right: 0.2 } };
        if (big) { st.fontSize = 10.5; st.cellPadding = { top: i === 0 ? 1.6 : 3.4, bottom: 1.8, left: 2, right: 2 }; }                  // 4.8: the headings of the Priorities box and the Action Points are larger, with room under them
        return [{ content: t(ln.replace(/\s+$/, '')) || ' ', styles: st }];
      });
      table({ head: [[t(f.sl || f.l)]], body: body, columnStyles: { 0: { cellWidth: CW } }, rowPageBreak: 'auto' });
    }
    function fieldsTable(fields, head, sideBySide) {
      var heads = fields.filter(function (f) { return f.heads && !f.nopdf && calc.showIf(f.cond, ctx); });
      if (heads.length) { fields = fields.filter(function (f) { return !f.heads; }); }
      if (fields.length) fieldsTableOf(fields, head, sideBySide);
      heads.forEach(function (f) { headsBox(f); });
    }
    function fieldsTableOf(fields, head, sideBySide) {
      var items = fields.filter(function (f) { return !f.nopdf && calc.showIf(f.cond, ctx); }).map(function (f) { return { label: t(f.sl || f.l), value: t(fieldValue(f, state, ctx)), wide: (f.t === 'area' || f.wide) && !(sideBySide && f.t === 'area') }; });
      var rows = fieldRows(items); ensure(Math.min(rows.length * 7 + 4, 95));
      table({ body: rows, columnStyles: PAIR_COLS, head: head || undefined });
    }
    function listBlock(key) {
      var L = schema.lists[key], rows = state.l[key];
      if (!rows.length) { table({ body: [[{ content: 'None recorded.', styles: { textColor: MUTED, fontStyle: 'italic' } }]], columnStyles: { 0: { cellWidth: CW } } }); return; }
      function cellText(c, r) { return t(c.calc ? calc.rowCalc(c.calc, r, ctx) : (c.money ? util.formatMoney(r.d[c.k]) : r.d[c.k])); }
      function totals() {
        return Object.keys(L.sum).filter(function (k) { return calc.sumShown(L, k, rows); }).map(function (k) { return [t(L.sum[k]), util.money(rows.reduce(function (a, r) { return a + util.num(r.d[k]); }, 0))]; });
      }
      if (L.cards) {
        rows.forEach(function (r, i) {
          var items = L.cols.filter(function (c) { return !c.hide && calc.colShown(c, r); }).map(function (c) { return { label: t(c.l.replace(/ \(from date of birth\)/, '')), value: cellText(c, r), wide: !!c.wide }; });
          ensure(40);
          table({ head: [[{ content: L.cards + ' ' + (i + 1), colSpan: 4 }]], body: fieldRows(items), columnStyles: PAIR_COLS });
          y -= 2;
        });
        var tt = totals();
        if (tt.length) {
          var items2 = tt.map(function (x) { return { label: x[0], value: x[1] }; });
          table({ body: fieldRows(items2).map(function (row) { return row.map(function (c, ix) { return ix % 2 === 1 && c !== '' ? { content: c.content || c, styles: { fontStyle: 'bold' } } : c; }); }), columnStyles: PAIR_COLS });
        }
      } else {
        var body = rows.map(function (r) { return L.cols.filter(function (c) { return !c.hide; }).map(function (c) { return { content: cellText(c, r), styles: c.num ? { halign: 'right' } : {} }; }); });
        var foot = null;
        if (Object.keys(L.sum).length) foot = [L.cols.map(function (c, ix) { return { content: L.sum[c.k] ? util.money(rows.reduce(function (a, r) { return a + util.num(r.d[c.k]); }, 0)) : (ix === 0 ? 'Total' : ''), styles: { halign: c.num ? 'right' : 'left' } }; })];
        table({ head: [L.cols.filter(function (c) { return !c.hide; }).map(function (c) { return { content: t(c.l), styles: c.num ? { halign: 'right' } : {} }; })], body: body, foot: foot || undefined, footStyles: { fillColor: PALE, textColor: INK, fontStyle: 'bold' } });
      }
    }

    /* Income protection (fractured cover): age and insured amount, the instalment protector (a line for each debt with an instalment and whether it is protected, then the total of those that are), household needs, then the other boxes. */
    function protectorPdf(b) {
      var f = {}; b.fields.forEach(function (x) { f[x.id] = x; });
      var sp = calc.ipSplit(ctx), R = { halign: 'right' };
      fieldsTable([f.ip_age, f.ip_amt]);
      var body = sp.rows.map(function (r) {
        return [t(r.label + (r.prov ? ' (' + r.prov + ')' : '')), { content: r.on ? 'Protected' : 'Not protected', styles: r.on ? {} : { textColor: MUTED, fontStyle: 'italic' } }, { content: t(util.money(r.inst) + ' p.m.'), styles: r.on ? R : { halign: 'right', textColor: MUTED } }];
      });
      body.push([{ content: 'Total instalments protected', colSpan: 2, styles: { fontStyle: 'bold' } }, { content: t(util.money(sp.total) + ' p.m.'), styles: { halign: 'right', fontStyle: 'bold' } }]);
      if (sp.all > sp.total) body.push([{ content: 'Not protected (switched off)', colSpan: 2, styles: { textColor: MUTED } }, { content: t(util.money(sp.all - sp.total) + ' p.m.'), styles: { halign: 'right', textColor: MUTED } }]);
      if (sp.elsewhere) body.push([{ content: 'Paid by someone else, left out (' + sp.elsewhere + (sp.elsewhere === 1 ? ' debt' : ' debts') + ')', colSpan: 2, styles: { textColor: MUTED } }, { content: t(util.money(sp.elsewhereTotal) + ' p.m.'), styles: { halign: 'right', textColor: MUTED } }]);
      noteText('Instalment protector: ' + (!sp.count ? 'no debt with an instalment recorded.' : sp.on === sp.count ? 'all debts protected.' : sp.on === 0 ? 'no debt protected.' : sp.on + ' of ' + sp.count + ' debts protected.'));
      ensure(Math.min(body.length * 7 + 12, 60));
      table({ head: [[{ content: 'Instalment Protector' }, { content: 'Protected' }, { content: 'Instalment (R p.m.)', styles: R }]], body: sp.rows.length ? body : [[{ content: 'No debt with an instalment recorded.', colSpan: 3, styles: { textColor: MUTED, fontStyle: 'italic' } }]], columnStyles: { 0: { cellWidth: CW - 90 }, 1: { cellWidth: 40 }, 2: { cellWidth: 50 } } });
      fieldsTable([f.ip_hh]);
      fieldsTable(b.fields.filter(function (x) { return !/^ip_(?:age|amt|hh)$/.test(x.id); }));
    }
    /* A note shown on the screen (the guidance under a heading) is printed too, small and in italics. */
    function noteText(text) {
      doc.setFont('helvetica', 'italic'); doc.setFontSize(8); doc.setTextColor.apply(doc, MUTED);
      var lines = doc.splitTextToSize(t(text), CW); ensure(lines.length * 3.5 + 6);
      doc.text(lines, M, y + 3); y += lines.length * 3.5 + 3;
    }
    function paTitle() { var m = store.mtgPa(state); return 'Action points for Sitamah' + (m && m.date ? ' \u00b7 meeting held on ' + m.date : ''); }
    function lanePrefix(b) { return b.lane ? (b.lane === 'br' ? 'BrightRock Fractured: ' : 'Standard: ') : ''; }
    /* ----- 6.8 (Fact Find Life Cycle): what the new screens show, as they show it ----- */
    function decWord(v) { return v === schema.PRIORITY ? 'Priority' : v === schema.NOT_PRIORITY ? 'Not a priority' : v === schema.UNSURE ? 'Not sure' : v === schema.BUDGET ? 'Check budget' : 'Not discussed'; }
    function statusPdf(key) {          /* D10: the status lines of a card, a row or an area (FROM THE MEETING NOTES) */
      var a = store.statusLines(state, key); if (!a.length) return;
      table({ head: [[{ content: 'From the meeting notes', styles: { fillColor: PALE, textColor: MUTED, fontSize: 7.5 } }]], body: a.map(function (e) { return [t(e.step + (e.date ? ' ' + e.date : '') + (e.text ? ' \u00b7 ' + e.text : ''))]; }), columnStyles: { 0: { cellWidth: CW } } });
    }
    function prioStripPdf() {          /* D1: one strip, an area each, with what the client decided */
      var cells = schema.panels.map(function (P) { var on = calc.showIf(P.cond, ctx), v = P.dec ? state.f[P.dec].v : ''; return t(P.title + ': ' + (on ? decWord(v) : 'N/A')); });
      var rows = []; for (var i = 0; i < cells.length; i += 3) rows.push([cells[i] || '', cells[i + 1] || '', cells[i + 2] || '']);
      table({ body: rows, columnStyles: { 0: { cellWidth: CW / 3 }, 1: { cellWidth: CW / 3 }, 2: { cellWidth: CW / 3 } } });
    }
    function stampsPdf(b) {          /* B2: the meetings held, newest on top */
      blockTitle(b.title);
      var a = store.stamps(state);
      table({ body: a.length ? a.map(function (r) { var d = r.d, p = util.parseDate(d.date); return [t((p ? util.weekdayName(p) + ' ' + util.formatDate(p) : d.date) + ([d.time, d.type, d.kind].filter(Boolean).length ? ' \u00b7 ' + [d.time, d.type, d.kind].filter(Boolean).join(' \u00b7 ') : ''))]; }) : [[{ content: 'No meeting held yet. A stamp is added for each meeting whose notes are in Meeting notes.', styles: { textColor: MUTED, fontStyle: 'italic' } }]], columnStyles: { 0: { cellWidth: CW } } });
    }
    function mtgPdf(b) {          /* F3: every meeting of the year, newest on top, its notes in full */
      blockTitle(b.title);
      var L = schema.lists.mtg, rows = (state.l.mtg || []).map(function (r, i) { return { r: r, i: i }; }).sort(function (a, c) { var x = util.parseDate(a.r.d.date), z = util.parseDate(c.r.d.date); return (z ? z.y * 10000 + z.m * 100 + z.d : 0) - (x ? x.y * 10000 + x.m * 100 + x.d : 0) || c.i - a.i; });
      if (!rows.length) { table({ body: [[{ content: t(L.empty), styles: { textColor: MUTED, fontStyle: 'italic' } }]], columnStyles: { 0: { cellWidth: CW } } }); return; }
      rows.forEach(function (o) {
        var r = o.r, items = L.cols.map(function (c) { return { label: t(c.l), value: t(r.d[c.k]), wide: !!c.wide }; });
        ensure(40);
        table({ head: [[{ content: t('Meeting of ' + (r.d.date || '(no date)')), colSpan: 4 }]], body: fieldRows(items), columnStyles: PAIR_COLS, rowPageBreak: 'auto' });
        y -= 2;
      });
      y += 2;
    }
    var QD = [['Life cover', 'lc_sa', ['lc_term', 'lc_termv'], ['lc_aci', 'lc_aciv'], 'lc_abiv', null, 'lc_cmt'], ['Disability', 'pd_sa', ['pd_term', 'pd_termv'], ['pd_aci', 'pd_aciv'], 'pd_abiv', null, 'pd_cmt'],
      ['Income protection', 'ips_amt', ['ips_age'], ['ips_aci', 'ips_aciv'], 'ips_abiv', 'ips_wait', 'ips_cmt'], ['Dread disease', 'dds_cover', ['dds_term', 'dds_termv'], ['dds_aci', 'dds_aciv'], 'dds_abiv', null, 'dds_cmt']];
    function qdetPdf(key) {          /* Q1: the quote details per benefit of one card */
      var row = store.qdetRow(state, key, false), d = row ? row.d : {}, val = function (k) { var c = schema.QDET_COLS.filter(function (x) { return x.k === k; })[0]; var v = k in d ? d[k] : ''; return c && c.money ? (util.num(v) ? util.formatMoney(v) : '') : v; };          // retest 3: empty, R0 = empty
      var body = [];          /* retest 2: Amount | Term | ACI | ACI value | ABI | Waiting period, a benefit's comment on the line under it, as on the screen */
      QD.forEach(function (m) { body.push([{ content: m[0], styles: { fontStyle: 'bold' } }, t(val(m[1])), t(m[2].map(val).filter(Boolean).join(' / ')), t(val(m[3][0])), t(val(m[3][1])), t(val(m[4])), t(m[5] ? val(m[5]) : '-')]); if (val(m[6])) body.push(['', { content: t('Comment: ' + val(m[6])), colSpan: 6 }]); });
      table({ head: [['Quote details per benefit', 'Amount (R)', 'Term', 'ACI', 'ACI value', 'ABI', 'Waiting period']], body: body, columnStyles: { 0: { cellWidth: 34, textColor: MUTED, fillColor: PALE, fontSize: 8 } } });
    }
    var KIND_NOTE = { fna: schema.brBasis.fna, sf: schema.brBasis.sf, lfl: 'BR Like-for-like Quote based on the current policy schedule', red: schema.brBasis.red };
    function cardPdf(r, n) {          /* D5: one quote card */
      var d = r.d, br = d.lane === 'br', title = schema.CARD_KINDS[d.kind] + ' quote' + (n > 1 ? ' ' + n : '');
      var items = [{ label: 'Insurer', value: t(d.ins) }, { label: 'Policy / CP number', value: t(d.pol) }, { label: 'Quote', value: t(schema.CARD_KINDS[d.kind] || '') }, { label: 'Type', value: t(d.type) }];          // retest 4: the card's first line
      if (d.kind === 'red') items.push({ label: 'Sized at', value: t(d.size) }, { label: 'Amount (R p.m.)', value: t(util.formatMoney(d.amt)) });
      if (d.kind === 'chg') items.push({ label: 'What to change', value: t(d.what), wide: true });
      ensure(40);
      table({ head: [[{ content: t(title), colSpan: 4 }]], body: fieldRows(items), columnStyles: PAIR_COLS });
      if (br) noteText((KIND_NOTE[d.kind] ? KIND_NOTE[d.kind] + '. ' : '') + 'Built from the BrightRock Risk Calculation page.');
      else qdetPdf(d.key);
      statusPdf(d.key);
    }
    function lifeQuotesPdf() {
      fieldsTableOf([schema.fieldsById.pref_spend]);
      table({ body: [[{ content: 'Now in place', styles: { fontStyle: 'bold', textColor: DEEP, fillColor: ACCENT_SOFT } }, t(store.nowInPlace(state).join(' \u00b7 '))]], columnStyles: { 0: { cellWidth: 30 } } });
      blockTitle('Quotes to ask for');
      var any = false;
      var hasGroup = calc.showIf({ f: 'has_group', nin: ['No', 'Not sure'] }, ctx), sfOff = false;
      schema.CARD_ORDER.forEach(function (k) { var n = 0; state.l.rq.forEach(function (r) { if (r.d.kind !== k) return; if (k === 'sf' && !hasGroup) { sfOff = true; return; } any = true; cardPdf(r, ++n); }); });
      if (sfOff) noteText(schema.NO_GROUP_MSG);          /* a shortfall card waits while there is no group, as on the screen */
      if (!any && !sfOff) noteText('No quotes asked for yet.');
    }
    var BIZ_BOX = { bs: ['bs_value', 'bs_basis', 'bs_own'], cl: ['cl_lender', 'cl_bal', 'cl_life'], km: ['km_name', 'km_role', 'km_amt', 'km_basis'] };
    function bizQuotesPdf() {          /* D6: the business cards */
      blockTitle('Quotes to ask for');
      var any = false;
      schema.BIZ_ORDER.forEach(function (k) {
        state.l.rq.forEach(function (r) {
          if (r.d.kind !== k) return; any = true;
          var d = r.d, first = store.cards(state, k, 'biz')[0] === r, title = schema.BIZ_COVERS[k] + (d.type ? ' \u00b7 ' + d.type : '');
          ensure(40);
          table({ head: [[{ content: t(title), colSpan: 4 }]], body: fieldRows([{ label: 'Cover', value: t(schema.BIZ_COVERS[k]) }, { label: 'Quote', value: t(d.type) }, { label: 'Insurer', value: t(d.ins) }, { label: 'Policy or CP number', value: t(d.pol) }]), columnStyles: PAIR_COLS });
          if (first) fieldsTableOf(BIZ_BOX[k].map(function (id) { return schema.fieldsById[id]; })); else noteText('The cover\u2019s own details are on the first ' + schema.BIZ_COVERS[k] + ' card.');
          qdetPdf(d.key); statusPdf(d.key);
        });
      });
      if (!any) noteText('No business quote asked for yet.');
    }
    var QROW_COLS = ['purpose', 'product', 'ins', 'monthly', 'aci', 'aciv', 'lump'];
    function quoteRowsPdf(key, area) {          /* D7: RA and investment quote rows */
      var L = schema.lists[key], rows = state.l[key] || [], cols = QROW_COLS.map(function (k) { return L.cols.filter(function (c) { return c.k === k; })[0]; });
      blockTitle(key === 'raq' ? 'Retirement annuity quotes' : 'Investment quotes');
      if (!rows.length) { noteText('None asked for yet.'); return; }
      table({ head: [cols.map(function (c) { return { content: t(c.l), styles: c.num ? { halign: 'right' } : {} }; })], body: rows.map(function (r) { return cols.map(function (c) { return { content: t(c.money ? util.formatMoney(r.d[c.k]) : r.d[c.k]), styles: c.num ? { halign: 'right' } : {} }; }); }) });
      rows.forEach(function (r) { if (r.d.rid) statusPdf(area + '.' + key + '.' + r.d.rid); });
    }
    function blockPdf(b, sec, notitle) {
      if (b.prioStrip) { prioStripPdf(); return; }
      if (b.stamps) { stampsPdf(b); return; }
      if (b.mtg) { if (calc.showIf(b.cond, ctx)) mtgPdf(b); return; }
      if (b.strip) {                                                                 // the top of the BrightRock Risk Calculation page: what was asked for
        var asked = FF.actions.brightRockAsked(state);
        table({ body: [[{ content: 'Asked for on Client priorities and quotes needed', styles: { textColor: DEEP, fontStyle: 'bold', fillColor: ACCENT_SOFT } }, { content: t(asked.length ? 'BrightRock Fractured: ' + asked.join(', ') : 'No BrightRock Fractured quote asked for yet.'), styles: { fillColor: ACCENT_SOFT } }]], columnStyles: { 0: { cellWidth: 62 }, 1: { cellWidth: CW - 62 } } });
        return;
      }
      if (!calc.showIf(b.cond, ctx)) { if (b.pdfMsg && b.condMsg && !calc.showIf('own' in b ? b.own : b.cond, ctx)) { if (b.title) blockTitle(b.title); table({ body: [[{ content: t(b.condMsg), styles: { fontStyle: 'italic', textColor: MUTED } }]] }); } return; }    // a block that does not apply says so when it asks to
      if (b.endline) {                                                                // the line under the last debt ("No more debts"): only when it has been said, and then on its own line
        var endText = String((state.f[b.endline] || {}).v || '').trim();
        if (endText && (state.l.debts || []).length) { ensure(10); table({ body: [[{ content: t(endText), styles: { fontStyle: 'bolditalic', textColor: INK } }]], columnStyles: { 0: { cellWidth: CW } } }); }
        return;
      }
      if (b.fields && b.fields.length && b.fields.every(function (f) { return f.nopdf; })) return;     // a block of boxes that are left off the PDF has no heading either
      if (b.title && !notitle) blockTitle(sec.id === 'mtgnotes' && b.fields && b.fields[0] && b.fields[0].id === 'pa_actions' ? paTitle() : lanePrefix(b) + b.title);                                // a life quote says which kind it is
      if (sec.id === 'mtgnotes' && b.actions) {          /* retest 10: the latest meeting's points from Meeting notes, as on the screen; never a draft from the form */
        var mp = store.mtgPa(state);
        headsBox(b.fields[0], mp && mp.text ? mp.text : mp ? 'No action points for this meeting yet. They come with its summary.' : 'No action points yet. They come with the meeting\u2019s summary.');
        return;
      }
      if (b.help) noteText(b.help);
      if (b.protector) protectorPdf(b); else if (b.fields) fieldsTable(b.fields);
      if (b.followup) { var late = store.followUpLate(state); if (late) noteText(late); }
      if (b.list) { if (!b.title && !notitle && schema.lists[b.list].title !== sec.title) blockTitle(schema.lists[b.list].title); listBlock(b.list); }
    }
    /* Two blocks side by side (Medical aid and Gap cover): each a column of label and value. */
    function halvesPdf(blocks) {
      var gap = 4, w = (CW - gap) / 2, tops = [], i;
      var heights = blocks.map(function (b) { return (b.fields || []).length * 7 + 14; });
      ensure(Math.min(Math.max.apply(null, heights), 90));
      var top = y;
      blocks.forEach(function (b, k) {
        var x = M + k * (w + gap);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor.apply(doc, DEEP); doc.text(t(b.title), x, top + 3);
        var rows = (b.fields || []).filter(function (f) { return !f.nopdf && calc.showIf(f.cond, ctx); }).map(function (f) { return [t(f.sl || f.l), t(fieldValue(f, state, ctx))]; });
        doc.autoTable(Object.assign({ startY: top + 5, margin: { left: x, right: W - x - w, top: 22, bottom: 18 }, tableWidth: w, rowPageBreak: 'avoid', body: rows, columnStyles: { 0: { cellWidth: 30, textColor: MUTED, fillColor: PALE, fontSize: 8 }, 1: { cellWidth: w - 30 } } }, GRID));
        tops.push(doc.lastAutoTable.finalY);
      });
      y = Math.max.apply(null, tops) + 4;
    }
    /* One area of the Client priorities and quotes needed page, as on the screen: its name and what the client decided, the decision and comments boxes (with a short area's referral or request in the same row),
       what the client has (the summary), then its quotes and referrals. Business Assurance (number 2 since 5.9, with a decision) is one line, Not applicable, until the client is a business owner. */
    function panelPdf(sec, id) {
      var P = schema.panelsById[id], applies = calc.showIf(P.cond, ctx);
      var v = P.dec ? state.f[P.dec].v : '', on = v === schema.PRIORITY, off = v === schema.NOT_PRIORITY, maybe = v === schema.UNSURE || v === schema.BUDGET;
      ensure(applies ? 46 : 20);
      doc.setFillColor.apply(doc, on ? GO_SOFT : off ? STOP_SOFT : maybe ? MAYBE_SOFT : PALE); doc.rect(M, y, CW, 7, 'F');
      doc.setDrawColor.apply(doc, on ? GO : off ? STOP : maybe ? MAYBE : LINE); doc.setLineWidth(0.4); doc.line(M, y + 7, M + CW, y + 7);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor.apply(doc, INK); doc.text(t(schema.areaTitle(P)), M + 2.5, y + 4.9);
      var tw = doc.getTextWidth(t(schema.areaTitle(P)));
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor.apply(doc, MUTED); doc.text(t(P.sub), M + 2.5 + tw + 3, y + 4.9);
      if (P.dec && applies) { doc.setFontSize(8.5); doc.setTextColor.apply(doc, on ? GO : off ? STOP : maybe ? MAYBE : MUTED); doc.text(t(decWord(v)), M + CW - 2.5, y + 4.9, { align: 'right' }); }
      else { doc.setFontSize(8.5); doc.setTextColor.apply(doc, MUTED); doc.text(applies ? 'Business owner' : 'Not applicable', M + CW - 2.5, y + 4.9, { align: 'right' }); }      // business assurance: no decision box, so what the client is
      y += 10;
      if (!applies) { noteText(P.condMsg); return; }
      /* 6.8 (D2-D10): as on the screen: Not discussed one line; Not a priority the reason and a comment; Not sure / Check budget a comment; Priority the comment, the boxes and the status lines. */
      if (!v) { y += 2; return; }          // retest 8: Not discussed is one line, nothing to fill
      var cm = schema.fieldsById[P.cm], why = schema.fieldsById['pr_' + id + '_why'];
      fieldsTableOf(off ? [Object.assign({}, why, { cond: null }), Object.assign({}, cm, { sl: 'Comment' })] : [Object.assign({}, cm, { sl: 'Comment' })], null, true);
      if (!on) { y += 2; return; }
      if (id === 'life') lifeQuotesPdf();
      else if (id === 'biz') bizQuotesPdf();
      else if (id === 'ra' || id === 'inv') quoteRowsPdf(id === 'ra' ? 'raq' : 'invq', id);
      else sec.blocks.filter(function (b) { return b.pri === id && !b.head && b.fields; }).forEach(function (b) { if (calc.showIf(b.cond, ctx)) fieldsTable(b.fields); });
      statusPdf('area.' + id);
      y += 2;
    }
    schema.sections.forEach(function (sec) {
      if (!calc.showIf(sec.cond, ctx)) return;
      if (sec.adv && firstAdvisor) { firstAdvisor = false; doc.addPage(); y = 22; }                  // the pages after the client's answers start on a new page
      sectionHeading(sec.title);
      if (sec.intro) noteText(sec.intro);
      var done = {}, pair = [];
      var flush = function () { if (pair.length) { halvesPdf(pair); pair = []; } };                  // blocks marked half sit two to a row
      sec.blocks.forEach(function (b) {
        if (b.pri) { flush(); if (!done[b.pri]) { done[b.pri] = 1; panelPdf(sec, b.pri); } return; }
        if (b.half) { pair.push(b); return; }
        flush(); blockPdf(b, sec);
      });
      flush();
      y += 2;
    });

    /* ----- footer on every page ----- */
    var pages = doc.getNumberOfPages();
    for (var p = 1; p <= pages; p++) {
      doc.setPage(p);
      if (p > 1) {
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor.apply(doc, DEEP); doc.text('WEALTH REVOLUTION', M, 10);
        doc.setFont('helvetica', 'normal'); doc.setTextColor.apply(doc, MUTED); doc.text('Client Fact Find - ' + t(name), W - M, 10, { align: 'right' });
        doc.setDrawColor.apply(doc, LINE); doc.setLineWidth(0.2); doc.line(M, 12, W - M, 12);
      }
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, MUTED);
      doc.text('WR Fact Find v' + schema.version + ' - ' + schema.released, M, PAGE_H - 8);
      doc.text('Page ' + p + ' of ' + pages, W - M, PAGE_H - 8, { align: 'right' });
    }
    return doc;
  }
  FF.pdf = { build: build };
})();
