/* The Client Overview Studio's Presentation, the screen: a full-screen, read-only view of what the PDF sent to the client holds (the figures come from ov-calc.js, the same code), for the meeting.
   Design approved by Paul on 22 November: a white page, a top bar (logo, client, "Client Overview · Presentation · date"), nine pill tabs (a tab with nothing to show is greyed), an Overview page of cards with ONE factual
   sentence each (js/ov-pres.js, the wording table), quote tables like the PDF (grid lines, totals, the blue premium bar), pills that highlight a column and a Key points on / off switch, key points as small cards that
   slide in on the right (private library found by the page itself; placeholders until then), Severe illness in two sections. There is NO voice. It never scrolls (a page is drawn at one width and scaled to fit) and it
   never changes the overview. Nothing for Sitamah and Paul only is shown: no checks, no amber statuses, no income figure. */
(function () {
  var FF = window.FF, OV = window.OV, schema = OV.schema, calc = OV.calc, P = OV.pres;
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var KP_KEY = 'wr-keypoints', SLIDE_W = 1240;
  var drawn = [];
  var ps = { tab: 'map', qi: 0, sub: 'quote', pol: null, pil: null, rows: [], keys: true, exShut: {} };
  var root = null, open = false, kp = null, kpNote = '', prevOverflow = '', fsOff = 0;

  function state() { return OV.app.state; }
  /* The View buttons (0.95): the same button as the entry screen's, larger; one that cannot open its file is hidden here (nothing greyed in front of a client). */
  function vp(path) { var h = OV.view && path ? OV.view.button(state(), path, 'pres') : ''; return h || nolink(); }          /* Studio 3.9.2 (item 6): never no button */
  function nolink() { return '<button type="button" class="dvbtn dvp nolinkdoc" disabled title="Document not linked">' + (OV.view && OV.view.NOT_LINKED || 'Document not linked') + '</button>'; }
  function vl(path, html) { return OV.view && OV.view.link && path ? OV.view.link(state(), path, html, 'pres') : html; }          /* Studio 3.5.1 (item 15): a named source document opens with one click */
  function idxOf(block, list, o) { var i = state().blocks[block][list].indexOf(o); return i >= 0 ? 'blocks.' + block + '.' + list + '.' + i : ''; }
  function loadKP() { try { var j = JSON.parse(localStorage.getItem(KP_KEY) || 'null'); return j && Array.isArray(j.points) ? j : null; } catch (e) { return null; } }
  function saveKP(o) { try { if (o) localStorage.setItem(KP_KEY, JSON.stringify(o)); else localStorage.removeItem(KP_KEY); } catch (e) { /* kept for this visit only */ } kp = o; }

  /* ---------- the little icons (plain line drawings, the colour of the text around them) ---------- */
  var IC = {
    wait: 'M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9',          // Studio 3.9.2: the hourglass of the Waiting period
    instalment: 'M3 7h18v10H3z M12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z M6 10v.01 M18 14v.01',
    policies: 'M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z M9 12l2 2 4-4',
    fna: 'M7 4h10a1 1 0 011 1v15a1 1 0 01-1 1H7a1 1 0 01-1-1V5a1 1 0 011-1z M9 9h6 M9 13h6 M9 17h4',
    group: 'M9 11a3 3 0 100-6 3 3 0 000 6z M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6 M16 11a2.5 2.5 0 100-5 M17 14.2c2.3.5 4 2.6 4 5.8',
    shortfall: 'M5 20h14 M7 20v-9 M12 20V5 M17 20v-5',
    shortfallQuote: 'M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z M12 9v6 M9 12h6',
    reduced: 'M12 5v14 M6 13l6 6 6-6',
    comparative: 'M4 20V10h5v10z M15 20V5h5v15z M4 20h16',
    investments: 'M4 18l5-6 4 3 7-9 M15 6h5v5',
    proposed: 'M4 19l5-6 4 3 4-5 M17 3v6 M14 6h6',
    goals: 'M12 21a9 9 0 100-18 9 9 0 000 18z M12 16.5a4.5 4.5 0 100-9 4.5 4.5 0 000 9z M12 12.6a.6.6 0 100-1.2.6.6 0 000 1.2z',
    other: 'M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z',
    life: 'M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z',
    sev: 'M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z',
    lsd: 'M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z',
    ip: 'M3 7h18v10H3z M12 14a2 2 0 100-4 2 2 0 000 4z M6 10v.01 M18 14v.01',
    aci: 'M4 17l5-5 4 4 7-8 M15 8h5v5',
    abi: 'M5 19L19 5 M7.5 9a1.5 1.5 0 100-3 1.5 1.5 0 000 3z M16.5 18a1.5 1.5 0 100-3 1.5 1.5 0 000 3z',
    key: 'M12 3a6 6 0 00-3.5 10.9V17h7v-3.1A6 6 0 0012 3z M9.5 20h5',
    retire: 'M12 4v2 M5.6 8.6l1.4 1.4 M18.4 8.6L17 10 M4 15h16 M7 15a5 5 0 0110 0 M3 19h18',
    will: 'M7 3h8l4 4v14H7z M15 3v4h4 M10 12h6 M10 16h4',
    medical: 'M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z',
    home: 'M4 11l8-7 8 7v9H4z M10 20v-6h4v6'
  };
  [['svFna', 'fna'], ['svShortfall', 'shortfall'], ['svReduced', 'reduced'], ['svIncrease', 'policies'], ['svReduction', 'policies']].forEach(function (x) { IC[x[0]] = IC[x[1]]; });          // round 2.0: the servicing pages borrow the icon of what they re-quote
  function ico(id, cls) { return IC[id] ? '<svg class="' + (cls || 'ic') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + IC[id] + '"/></svg>' : ''; }

  /* ---------- the little pieces of every table (the same words and figures as the PDF) ---------- */
  var NA = function (v) { return v === 'N/A' || v === 'Not found' || v === calc.NOT_ON_DOC || v === calc.NO_INFO; };
  function naText(v) { return v === 'N/A' ? '<span class="na">N/A</span>' : v === calc.NO_INFO ? '<span class="na noinfo">' + calc.NO_INFO + '</span>' : '<span class="na notdoc">' + calc.NOT_ON_DOC + '</span>'; }          // Studio 3.2 (item 10): a death-related income portion that is nowhere          // Studio 3.0 (spec 4.1): never "Not found"
  function A(v, cls) { return calc.isNum(v) ? '<span class="a' + (cls ? ' ' + cls : '') + '">' + calc.fmtR(v) + '</span>' : NA(v) ? naText(v) : '<span class="none">&ndash;</span>'; }
  function AP(v) { return calc.isNum(v) ? '<span class="a">' + calc.fmtPrem(v) + '</span>' : A(v); }
  function PMP(v) { return calc.isNum(v) ? '<span class="a pmv">' + calc.fmtPrem(v) + '</span> <small class="pm">p.m.</small>' : A(v); }          // Studio 3.1: premiums and monthly contributions with two decimals
  function poiP(v, poi) { return poi && !(calc.isNum(v) && v > 0) ? '<span class="na notdoc">POI needed</span>' : PMP(v) + (poi ? '<small>POI needed</small>' : ''); }          // Studio 3.1: the same as the Studio and the PDF
  function PM(v) { return calc.isNum(v) ? '<span class="a pmv">' + calc.fmtR(v) + '</span> <small class="pm">p.m.</small>' : A(v); }
  function AC(x) { var t = calc.fmtAci(x); return t ? '<span class="a aci" title="' + esc(t) + '">' + esc(t) + '</span>' : '<span class="none">&ndash;</span>'; }          // Studio 3.4 (fault 2): the document's own words only
  function PC(v) { return calc.isNum(v) ? '<span class="a">' + calc.fmtPct(v) + '</span>' : NA(v) ? naText(v) : '<span class="none">&ndash;</span>'; }
  function td(inner, cls, pil, extra) { return '<td' + (cls ? ' class="' + cls + '"' : '') + (pil ? ' data-pil="' + pil + '"' : '') + (extra || '') + '>' + inner + '</td>'; }
  function th(text, pil, cls, attr) {
    return '<th' + (attr || '') + (cls ? ' class="' + cls + '"' : '') + (pil ? ' data-pil="' + pil + '" title="Click to highlight this column"' : '') + '>' + (pil && IC[pil] ? '<span class="hi">' + ico(pil) + '</span>' : '') + '<span class="ht">' + esc(text).replace(/\n/g, '<br>') + '</span></th>';
  }
  function tbl(widths, head, body, cls) {
    return '<div class="ptw"><table class="ptbl ' + (cls || '') + '"><colgroup>' + widths.map(function (w) { return '<col style="width:' + w + '%">'; }).join('') + '</colgroup><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  var BLOCK_SHORT = { goals: 'Goal analysis reports', svChange: 'Servicing change', shortfall: 'Shortfall', shortfallQuote: 'Shortfall quote', fna: 'FNA quote', reduced: 'Reduced quotes', comparative: 'Comparative quotes', investments: 'Current investments', proposed: 'Proposed investments', svFna: 'Servicing FNA', svShortfall: 'Servicing shortfall', svReduced: 'Servicing reduced', svIncrease: 'Straight increase', svReduction: 'Straight reduction' };
  /* A tab that holds two blocks has a small button for each (only the ones that can be opened). */
  function blockChips(b) {
    var bl = P.tabBlocks(state(), b.id); if (bl.length < 2 || P.TAB_OF[b.id] === 'servicing') return '';          /* Studio 3.9.2: the servicing quotes have one compact "1 of n" selector instead (svSwitch) */
    return '<span class="pchips blk">' + bl.map(function (id) { return '<button type="button" class="pchip' + (id === b.id ? ' on' : '') + '" data-act="blk" data-b="' + id + '">' + esc(BLOCK_SHORT[id] || id) + '</button>'; }).join('') + '</span>';
  }
  function head(b, right) { var sv = P.TAB_OF[b.id] === 'servicing';          /* Studio 3.9.2 (Paul: never "change"): every servicing page is headed "Servicing quotes", as its tab, with the servicing icon */
    return '<div class="phead"><span class="pico">' + ico(sv ? 'policies' : b.id) + '</span><h2 class="ptitle">' + esc(sv ? 'Servicing quotes' : b.title) + '</h2>' + blockChips(b) + '<span class="sp"></span>' + (right || '') + '</div>'; }
  function empty(text) { return '<p class="pempty">' + esc(text) + '</p>'; }
  function note(text) { return '<p class="pnote">' + esc(text) + '</p>'; }
  function ageText(age) { return age ? '\nAge ' + age : ''; }
  var PILL_ROW = [['life', 'Life cover'], ['sev', 'Severe illness'], ['lsd', 'Lump sum disability'], ['ip', 'Income protector']];
  var BUTTONS = PILL_ROW.concat([['wait', 'Waiting period'], ['aci', 'ACI'], ['abi', 'ABI'], ['prem', 'Premium']]);          // Studio 3.3 (item 6): the Premium button highlights the Premium column and every Monthly premium row
  function pillBtns() { return BUTTONS.map(function (p) { return '<button type="button" class="pbtn" data-act="pil" data-p="' + p[0] + '">' + ico(p[0]) + '<span>' + p[1] + '</span></button>'; }).join(''); }
  function keySwitch() { return '<button type="button" class="pswitch' + (ps.keys ? ' on' : '') + '" data-act="keys" role="switch" aria-checked="' + ps.keys + '"><span class="sw"></span><span class="st">Key points: ' + (ps.keys ? 'on' : 'off') + '</span></button>'; }
  /* The pills; the Key points switch only where key points can show (a quote, a policy's lines). */
  function hb(keys) { return '<span class="pbtns2">' + pillBtns() + (keys ? keySwitch() : '') + '</span>'; }
  function tools(left) { return left ? '<div class="ptools">' + left + '</div>' : ''; }

  /* ---------- the lines of a quote or a policy ---------- */
  /* Studio 3.4: the old line cells (needCell, pillCell, lineRow, LINE_W, linesHead) are gone: every table is drawn from calc.stdTable (linesTable below) */
  function lineLabel(l) {
    var tp = schema.lineTypesById[l.type] || schema.lineTypesById.other, name = l.type === 'child' ? ((l.name || '') + ' ' + (l.sname || '')).trim() : l.type === 'debt' ? (l.debt || l.bank || '') : '';
    return (l.type === 'other' ? (l.label || tp.l) : tp.l) + (name ? ' · ' + name : '');
  }
  /* The red references a quote's terms put on a PILLAR (round 1.2): in the Loadings and exclusions row under the totals, never on a line (Paul, 25 November). */
  function refSmall(r) { return '<small class="rednote ref">' + esc(r.text) + '</small>'; }

  /* ---------- Studio 3.4 (Paul, 2 December): THE STANDARD TABLE, drawn from calc.stdTable as the screen and the PDF draw it ---------- */
  var STD_W = [15, 11, 12, 11, 12, 10, 9, 6, 5, 9];
  function stdHeadP(c, age, pol) {
    var own = pol ? c : calc.isServicing(c) ? calc.quoteTermsItem(c) : null;          /* Studio 3.9.1: a servicing quote's own terms too */
    var h = calc.stdHead(c, state()), ag = age ? ageText(age) : '\n' + h.age, rf = function (x, pid) { var l = own ? calc.policyTermLabels(own, pid) : []; return l.length ? x.replace('</span></th>', '</span>' + l.map(function (t) { return '<small class="rednote ref polref">' + esc(t) + '</small>'; }).join('') + '</th>') : x; };          /* Studio 3.9 (Paul): a current policy's loadings and exclusions in small red under the pillar heading */
    return th(h.need, '', 'l') + th(h.term, '', 'l') + rf(th(h.life, 'life'), 'life') + rf(th(h.sev, 'sev'), 'sev') + rf(th(h.lsd + ag, 'lsd'), 'lsd') + rf(th(h.ip + ag, 'ip'), 'ip') + th(h.wait, 'wait') + th(h.aci, 'aci') + th(h.abi, 'abi') + th(h.prem, '', 'prem');
  }
  function linesTable(c, isPolicy, age) {
    var T = calc.stdTable(c, state()), n = T.rows.length;
    var body = T.rows.map(function (r, k) {
      var l = r.line;
      var pill = function (pid) {
        var cell = r.cells[pid]; if (cell.na) return td('<span class="na">N/A</span>', '', pid);
        if (pid === 'ip') return td(PM(cell.monthly) + (cell.instalment ? '<small class="red ipced">Instalment Protector, ceded to the bank</small>' : ''), '', 'ip');
        var hasM = 'monthly' in cell;
        if (!calc.isNum(cell.lump) && !calc.isNum(cell.monthly) && cell.lump !== calc.NOT_ON_DOC && cell.monthly !== calc.NO_INFO) return td('<span class="none">&ndash;</span>', '', pid);
        return td(A(cell.lump) + (hasM ? (cell.monthly === 'N/A' ? '<span class="na">N/A</span>' : A(cell.monthly, 'red')) + (r.mneed && pid === 'life' ? '<small class="need">' + esc(r.mlabel) + '</small>' : '<small>' + esc(r.mneed ? 'Income portion p.m.' : r.mlabel) + '</small>') : ''), '', pid);
      };
      return '<tr data-keys="' + esc(P.lineKeys(l).join('|')) + '" data-ben="' + esc(P.lineBenefits(l).join(',')) + '" data-label="' + esc(lineLabel(l)) + '">' +
        td('<b>' + esc(r.need) + '</b>' + (r.sub ? '<small>' + esc(r.sub) + '</small>' : '') + (r.bankNA ? '<small class="amb banknk">Bank not known</small>' : '') + (r.payNote ? '<small class="red paynote">' + esc(r.payNote) + '</small>' : '') +          /* Studio 3.7 (item 5) */ (r.chip ? '<small class="cov">' + esc(r.chip) + '</small>' : ''), 'l') + td(r.termNA ? '<span class="na">N/A</span>' : esc(r.term), 'l term') +
        pill('life') + pill('sev') + pill('lsd') + pill('ip') + td(r.wait.na ? '<span class="na">N/A</span>' : esc(r.wait.v || '-'), '', 'wait') +
        (k === 0 ? td(T.aci ? '<span class="a aci" title="' + esc(T.aci) + '">' + esc(T.aci) + '</span>' : '<span class="na notdoc">' + calc.NOT_ON_DOC + '</span>', 'mid', 'aci', ' rowspan="' + n + '"') : '') +
        td(r.abi.na ? '<span class="na">N/A</span>' : PC(r.abi.v), '', 'abi') +
        (k === 0 ? td(AP(T.premium), 'mid', 'prem', ' rowspan="' + n + '"') : '') + '</tr>';
    }).join('');
    if (n || !isPolicy) {          // Studio 3.1 (spec 0.1, 4.4): every table has the same totals rows (no totals of nothing)
      var cv = T.totals[0], iv = T.totals[1], bal = calc.incomeBalance(c), rc = function (pid) { return bal && bal.red[pid] ? 'unbal' : ''; }, rf = c.terms && !isPolicy ? ['life', 'sev', 'lsd', 'ip'].map(function (pid) { return calc.refsTotal(c, pid).map(refSmall).join(''); }) : [];
      var tail = '<td></td>' + td('', '', 'aci') + td('', '', 'abi') + td('', '', 'prem');
      body += (rf.some(Boolean) ? '<tr class="tot refs" data-keys="total-refs"><td class="l" colspan="2">Loadings and exclusions</td>' + td(rf[0], '', 'life') + td(rf[1], '', 'sev') + td(rf[2], '', 'lsd') + td(rf[3], '', 'ip') + tail + '</tr>' : '') +
        '<tr class="tot" data-keys="total-lump"><td class="l" colspan="2">' + esc(cv.label) + '</td>' + td(A(cv.life), '', 'life') + td(A(cv.sev), '', 'sev') + td(A(cv.lsd), '', 'lsd') + td(PM(cv.ip), '', 'ip') + tail + '</tr>' +
        '<tr class="tot" data-keys="total-ip"><td class="l" colspan="2">' + esc(iv.label) + '</td>' + td(PM(iv.life), rc('life'), 'life') + td('<span class="na">N/A</span>', '', 'sev') + td(PM(iv.lsd), rc('lsd'), 'lsd') + td(PM(iv.ip), rc('ip'), 'ip') + tail + '</tr>' +
        (bal && !bal.ok ? '<tr class="balnote" data-keys="total-ip"><td class="l" colspan="10"><small class="rednote">' + esc(bal.sentence) + '</small></td></tr>' : '') +          /* Studio 3.2 (item 10) */
        '<tr class="prem" data-keys="total-premium"><td class="l" colspan="9">Monthly premium</td>' + td(AP(T.premium), '', 'prem') + '</tr>';
    }
    drawn.push({ item: c, quote: !isPolicy });          /* Studio 3.5.2 (item 6): every standard table on a slide says whose it is, so the key points know the insurer, the product and the quote on every page */
    return tbl(STD_W, stdHeadP(c, age, isPolicy), body, 'lines std' + (isPolicy ? ' pgrid' : '')).replace('<div class="ptw">', '<div class="ptw" data-uni="table" data-std="' + (drawn.length - 1) + '">');
  }
  function gridLinesTable(c, age) { return linesTable(c, true, age); }
  /* Studio 3.9 (Paul): the "Loadings and exclusions" of a current policy, under its table and above its change moment pay-out, opening with See more / See less (kept in ps.termsOpen: render() draws the slide again). Nothing while the terms were not checked. */
  /* Studio 3.9.1 (Paul 15:13): the long wording made the slide too small to read. On the slide only a red Loadings and exclusions button (the small red pillar marks stay on the table); it opens a separate full-size view with only the terms in
     large text (each exclusion number, type, pillar and wording; each loading %, pillar); Close or Esc returns to the same view. No terms: only the plain line. The Studio and the PDF keep the full block. */
  var TV = {};
  function termsView(it, T0) {
    var T = T0 || calc.policyTerms(it); if (!T.has && !T.none) return '';
    if (T.standard && !T.warn) return '<p class="polterms" data-uni="terms"><span class="stdrates" title="' + esc(T.none) + '">' + calc.STANDARD + '</span></p>';          // Studio 3.9.1 (Paul 16:17): green, not a button
    if (!T.has) return '<p class="bnote polterms" data-uni="terms">' + esc(T.none) + '</p>';
    TV[it.id] = { T: T, title: (it.id && String(it.id).indexOf('q-') === 0 ? 'Loadings and exclusions of this quote' : 'Loadings and exclusions of this policy') };
    return '<div class="polterms" data-uni="terms"><button type="button" class="pchip termsbtn" data-act="tview" data-k="' + esc(it.id) + '">Loadings and exclusions</button><span class="bnote">' + esc(calc.termsPhrase(it.terms)) + '</span></div>';
  }
  var tvEl = null;
  function closeTerms() { if (tvEl) { tvEl.remove(); tvEl = null; } }
  function openTerms(k) {
    var d = TV[k]; if (!d) return; closeTerms(); var T = d.T;
    tvEl = document.createElement('div'); tvEl.className = 'termsov'; tvEl.setAttribute('role', 'dialog'); tvEl.setAttribute('aria-label', d.title);
    tvEl.innerHTML = '<div class="tvbox"><div class="tvbar"><h2>' + esc(d.title) + '</h2><button type="button" class="pchip" data-tvclose>Close</button></div>' +
      (T.loadings.length ? '<h3>Loadings</h3><ul class="tvld">' + T.loadings.map(function (l) { return '<li><b>' + esc(l.label) + '</b> <span class="rednote">' + esc(l.text) + '</span></li>'; }).join('') + '</ul>' : '') +
      (T.exclusions.length ? '<h3>Exclusions</h3>' + T.exclusions.map(function (e) { return '<div class="tvex"><p class="tvh"><b class="redno">' + esc(e.label) + '</b> ' + esc([e.type, e.benefit].filter(Boolean).join(' · ')) + '</p><p class="tvw">' + esc(e.what) + '</p></div>'; }).join('') : '') + '</div>';
    tvEl.addEventListener('click', function (e) { if (e.target === tvEl || e.target.closest('[data-tvclose]')) closeTerms(); });
    (document.fullscreenElement || document.getElementById('pres') || document.body).appendChild(tvEl);
  }
  window.addEventListener('keydown', function (e) { if (tvEl && e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); closeTerms(); } }, true);

  var POL_W = STD_W;

  /* ---------- a quote: its tabs ---------- */
  var KIND = { fna: 'FNA', shortfall: 'Shortfall quote', reduced: 'Reduced quote', comparative: 'Comparative quote', svfna: 'Servicing FNA quote', svshortfall: 'Servicing shortfall quote', svreduced: 'Servicing reduced quote', svincrease: 'Straight increase', svreduction: 'Straight reduction' };
  /* Studio 3.9.1 (Paul 15:16, 15:17): ONE way to present a policy and a quote. The rates in RED beside the number (as printed, else the Fact Find's, marked), the same detail line (rates, disability age, ACI, monthly premium), the same
     Instalment Protector note; every element carries data-uni so the uniformity test can compare a policy, a servicing quote and a new quote. */
  function ratesTag(x) { var r = calc.ratesOf(state(), x); return r ? '<span class="rates red" data-uni="rates">' + esc(r.label) + '</span>' : ''; }
  function detLine(x) {
    var age0 = x.disabilityAge || x.ipAge || state().header.disabilityAge, r = calc.ratesOf(state(), x), det = [r ? 'Rates: ' + r.label : '', age0 ? 'Disability to age ' + age0 : '', calc.fmtAci(x) ? 'ACI ' + calc.fmtAci(x) : '', calc.isNum(x.premium) ? 'Monthly premium ' + calc.fmtPrem(x.premium) : ''].filter(Boolean);
    return det.length ? '<p class="pnote qdet" data-uni="det">' + esc(det.join(' \u00b7 ')) + '</p>' : '';
  }
  function ipNoteP(x) { return calc.activeLines(x).some(function (l) { return l.type === 'debt' && calc.isNum(l.ip && l.ip.monthly) && l.ip.monthly > 0; }) ? '<p class="pnote" data-uni="ipnote">Instalment Protector: if you are retrenched, the insurer pays each debt\'s instalment straight to the bank, for a period set by the insurer\'s rules.</p>' : ''; }
  /* Studio 3.9.2 (Paul's redesign, item 3): ONE heading card, the same for a policy and every quote: a status badge, a title naming the kind and the number, one meta line, a View button; the premium big on the right with,
     under it, one red rates pill and EITHER the red Loadings & exclusions button OR the green Standard rates label. */
  var KIND_TITLE = { fna: 'FNA', shortfall: 'Shortfall quote', reduced: 'Reduced quote', comparative: 'Comparative quote', svfna: 'Servicing FNA quote', svshortfall: 'Servicing shortfall quote', svreduced: 'Servicing reduced quote', svincrease: 'Straight increase quote', svreduction: 'Straight reduction quote', svchange: 'Servicing quote' };
  function termsBtn(T, key) {
    if (!T) return '';
    if (T.standard && !T.warn) return '<span class="stdrates" data-uni="std" title="' + esc(T.none || '') + '">' + calc.STANDARD + '</span>';
    if (!T.has) return '';
    var n = (T.loadings || []).length + (T.exclusions || []).length;
    TV[key] = { T: T, title: String(key).indexOf('q-') === 0 ? 'Loadings and exclusions of this quote' : 'Loadings and exclusions of this policy' };
    return '<button type="button" class="pchip termsbtn" data-uni="terms" data-act="tview" data-k="' + esc(key) + '">Loadings &amp; exclusions (' + n + ')</button>';
  }
  function hcard(o) {
    return '<div class="hcard" data-uni="head"><div class="hcl">' + (o.back || '') + '<span class="badge ' + esc(o.cls) + '">' + esc(o.badge) + '</span><h3 class="htitle">' + esc(o.title) + '</h3>' +
      (o.meta.length ? '<p class="hmeta" data-uni="meta">' + esc(o.meta.join(' \u00b7 ')) + '</p>' : '') + (o.view ? '<span class="hview">' + o.view + '</span>' : '') + (o.extra || '') + '</div>' +
      '<div class="hr"><b class="hprem">' + (calc.isNum(o.premium) ? esc(calc.fmtPrem(o.premium)) + ' <small>p.m.</small>' : '<span class="none">Premium not on file</span>') + '</b>' + (o.rates || '') + (o.terms || '') + '</div></div>';
  }
  function quoteCard(q, view, extra) {
    var s = state(), age0 = q.disabilityAge || s.header.disabilityAge, pol = calc.isServicing(q) ? calc.servicingPolicy(s, q) : null, o = q.onPolicy || {};
    var kt = q.counterOf ? 'Counter offer' : KIND_TITLE[q.kind] || 'Quote';
    var meta = [q.date ? 'Dated ' + q.date : 'Date not on file'];
    if (calc.isServicing(q)) { var no = String((pol && pol.policyNo) || o.number || '').trim(); meta.push(pol || no ? 'changes ' + [calc.tradeName((pol && pol.insurer) || o.insurer || q.insurer), 'policy', no || 'number not on file'].filter(Boolean).join(' ') : 'not tied to a current policy'); }
    if (q.startDate) meta.push('starts ' + q.startDate);
    if (age0) meta.push('Disability to age ' + age0);
    var qt = calc.quoteTerms(s, q);
    return hcard({ cls: calc.statusClass(q, s), badge: calc.counterDead(s, q) && calc.liveCounter(s, q) ? 'Counter offer not accepted' : calc.statusText(q, s), title: [calc.tradeName(q.insurer), kt].filter(Boolean).join(' ') + ' \u00b7 ' + calc.cpRef(q), meta: meta, view: view, extra: extra,
      premium: q.premium, rates: ratesTag(q), terms: qt ? termsBtn(qt, (qt.item && qt.item.id) || 'q-' + q.id) : '' });
  }
  function policyCard(it, view, back) {
    var s = state(), age0 = it.ipAge || it.disabilityAge || s.header.disabilityAge, bk = calc.brokerOf(it, 'policy');
    var meta = [it.product, calc.polStart(it), calc.schedWord(it), age0 ? 'Disability to age ' + age0 : '', bk && bk.text ? 'Broker on record: ' + bk.text : ''].filter(Boolean);
    return hcard({ back: back, cls: 'accepted', badge: 'Current policy', title: (calc.tradeName(it.insurer) || 'Policy') + ' Policy schedule \u00b7 ' + (String(it.policyNo || '').trim() || 'policy number not on file'), meta: meta, view: view,
      premium: it.premium, rates: ratesTag(it), terms: termsBtn(calc.policyTerms(it), it.id) });
  }
  /* The terms line under the table only where neither the button nor the green label can say it: terms not checked (the amber line stays). */
  function termsLeft(it, T0) { var T = T0 || calc.policyTerms(it); return (T.has || (T.standard && !T.warn)) ? '' : termsView(it, T); }
  /* Studio 3.9.2 (item 4): the servicing kind switcher only when there is more than one servicing quote, as a compact "1 of 3" selector */
  function svList() { var out = []; P.TABS.filter(function (t) { return t.id === 'servicing'; })[0].blocks.forEach(function (id) { if (!P.blockOn(state(), id)) return; calc.shownQuotes(state(), id).forEach(function (q, i) { out.push({ b: id, i: i, q: q }); }); }); return out; }
  function svSwitch(b, q) {
    if (P.TAB_OF[b.id] !== 'servicing') return '';
    var L = svList(); if (L.length < 2) return '';
    var at = 0; L.forEach(function (x, k) { if (x.q === q) at = k; });
    var btn = function (k, t, l) { return k < 0 || k >= L.length ? '<button type="button" class="pchip" disabled aria-label="' + l + '">' + t + '</button>' : '<button type="button" class="pchip" data-act="svgo" data-b="' + L[k].b + '" data-i="' + L[k].i + '" aria-label="' + l + '">' + t + '</button>'; };
    return '<span class="svsw" data-uni="svswitch">' + btn(at - 1, '&lsaquo;', 'Previous servicing quote') + '<b>' + (at + 1) + ' of ' + L.length + '</b>' + btn(at + 1, '&rsaquo;', 'Next servicing quote') + '</span>';
  }
  function quoteHead(q, right) {          // Studio 3.0 (spec 8 parts 1 and 2): the kind chip and "<Insurer> <kind> <number> · <date> · R<premium> p.m."
    return '<div class="qhead" data-uni="head"><span class="badge ' + esc(calc.statusClass(q, state())) + '">' + esc(calc.counterDead(state(), q) && calc.liveCounter(state(), q) ? 'Counter offer not accepted' : calc.statusText(q, state())) + '</span><span class="qkind">' + esc(calc.kindLabel(q)) + '</span><span class="qinfo">' + esc(calc.quoteHeading(q, state())) + '</span>' + ratesTag(q) + (right || '') + '</div>';
  }
  function cmpView(q) {          /* Studio 3.5 (Paul 14:47): BrightRock's own summary: heading, the grey band over Today / Projected / Pay-out date, the rows as printed (amounts as printed, a date only where the guide prints one), the guide's own lines */
    var m = q.cmp, H = '<h3 class="plines cmph">' + esc(calc.cmpHeading(state())) + '</h3>';
    if (calc.cmpNone(q) && !(m && m.rows && m.rows.length)) return H + '<p class="pnote cmpnone">' + esc(calc.cmpNoneLine(q)) + '</p>';          /* Studio 3.5.1 (Paul 16:23) */
    if (!m) return calc.cmpApplies(q) || q.cmpFile ? H + '<p class="pnote amberline">' + esc(q.cmpFile ? calc.cmpUnread(q) : calc.cmpMissing(q)) + '</p>' : '';
    if (!(m.rows && m.rows.length)) return H + note(m.reason || 'The insurer gave no change moment pay-out for this quote.');
    var cb = calc.cmpBlock(m), cv = function (v) { return calc.isNum(v) ? '<span class="a">' + esc(calc.cmpAmt(v)) + '</span>' : ''; };
    return H + tbl([30, 17, 30, 23], th('', '', 'l') + th('Today') + th('Projected value at your change moment date') + th('Pay-out date'), cb.rows.map(function (r) {
      return '<tr>' + td('<b>' + esc(r.label) + '</b>', 'l') + td(cv(r.today)) + td(cv(r.projected)) + td(esc(r.payout || '')) + '</tr>';
    }).join(''), 'payout guide').replace('<thead><tr>', '<thead><tr class="band"><th colspan="4" class="l">Your change moment pay-out value</th></tr><tr>') + (cb.lines.length ? '<ul class="cmplines">' + cb.lines.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + cmpMoreView(cb);
  }
  /* Studio 3.5 (Paul 15:37): the monthly payments after the pay-out date; the year-by-year tables in a fold, closed until clicked, as on the screen */
  function cmpMoreView(cb) {
    if (cb) return '';          /* Studio 3.8 (Paul, item 10): the Presentation shows only the Value of your change moment pay-out table (the content standard) */
    var h = '', pt = function (title, last, rows) { return '<h5 class="projh">' + esc(title) + '</h5>' + tbl([34, 16, 50], th('Date', '', 'l') + th('Age next') + th(last), rows.map(function (r) { return '<tr>' + td(esc(r.date), 'l') + td(esc(r.age)) + td('<span class="a">' + esc(calc.cmpAmt(r.amount)) + '</span>') + '</tr>'; }).join(''), 'proj'); };
    if (cb.monthly.length) h += tbl([60, 40], th('', '', 'l') + th(''), cb.monthly.map(function (r) { return '<tr>' + td(esc(r[0]), 'l') + td(esc(r[1])) + '</tr>'; }).join(''), 'payout guide monthly').replace(/<thead>[\s\S]*?<\/thead>/, '<thead><tr class="band"><th colspan="2" class="l">Monthly payments after the pay-out date</th></tr></thead>');
    if (cb.hasProj) h += '<details class="projf"><summary>Year-by-year projections</summary>' + (cb.proj.growth.length ? pt('Growth before the pay-out date', 'Retirement change moment pay-out amount', cb.proj.growth) : '') + (cb.proj.monthly.length ? pt('Monthly pay-outs after the pay-out date', 'Monthly retirement change moment pay-out', cb.proj.monthly) : '') + cb.proj.child.map(function (c) { return pt(c.title, 'Childcare change moment pay-out amount', c.rows); }).join('') + '</details>';
    return h;
  }
  function compareView(q) {
    var c = calc.compare(state(), q), row = function (label, r, d) {
      var f = function (v, pm, p) { return td(v === 'N/A' ? '<span class="na">N/A</span>' : d ? '<span class="a">' + calc.fmtDiff(v) + '</span>' : (pm ? PM(v) : A(v)), '', p); };          /* Studio 3.5.3 (item 6) */
      return '<tr' + (d ? ' class="diff"' : '') + '>' + td('<b>' + label + '</b>', 'l') + f(r.life, false, 'life') + f(r.sev, false, 'sev') + f(r.lsd, false, 'lsd') + f(r.ip, true, 'ip') + f(r.premium) + '</tr>';
    };
    return tbl([22, 16, 16, 16, 16, 14], th('', '', 'l') + th('Life cover', 'life') + th('Severe illness', 'sev') + th('Lump sum disability', 'lsd') + th('Income protector p.m.', 'ip') + th('Monthly premium'),
      row('What you have now', c.view.now) + row('This quote', c.view.quote) + row('Difference', c.view.diff, true) + (c.after ? row(esc(c.after.label), c.view.after) : ''));
  }
  function currentQuote(b) { var qs = calc.quotes(state(), b.id); return qs[Math.min(ps.qi, Math.max(0, qs.length - 1))]; }
  /* A servicing quote: the one policy it is about and why (round 2.0); round 2.4: no table of what changes on the policy; the comparison, then "What changed, need by need" (calc.servicingChanges: the same sentences as the screen and the PDF). */
  function svIntro(q) {
    var pol = calc.servicingPolicy(state(), q);
    var tn = calc.servicingTermsNote(state(), q);          /* Studio 3.9 (Paul, rule 5; 14:25: every output) */
    if (tn && /included in this quote$/.test(tn)) tn = '';          /* Studio 3.9.2: the red line goes when the quote prints every term (the marks show it); the warning stays when something is missing */
    return (tn ? '<p class="rednote svterms">' + esc(tn) + '</p>' : '') + (String(q.reason || '').trim() ? '<p class="pnote svreason"><b>Why:</b> ' + esc(String(q.reason).trim()) + '</p>' : '');
  }
  function svChanges(q) {
    var c = calc.servicingChanges(state(), q); if (!c.bright) return '';
    return '<h3 class="psvh">What changes</h3>' + (c.sentences.length ? '<ul class="psvchg">' + c.sentences.map(function (x) { return '<li class="' + x.status + '">' + esc(x.text) + '</li>'; }).join('') + '</ul>' : note('Nothing changed on any need.'));
  }
  function quotesView(b, more) {
    var qs = calc.shownQuotes(state(), b.id);
    if (!qs.length) return head(b) + empty(b.id === 'shortfallQuote' && !calc.hasGroupRisk(state()) ? 'The client has no group risk, so no shortfall quote is needed.' : 'Nothing to show here for this client.');
    var cur = Math.min(ps.qi, qs.length - 1), q = qs[cur], hasCmp = !!(q.cmp || q.cmpFile || calc.cmpApplies(q)), sv = calc.isServicing(q), extra = counterView(q) + uwView(q) + (sv ? '' : replView(q)), sub = (ps.sub === 'cmp' && !hasCmp) || (ps.sub === 'uw' && !extra) || ps.sub === 'fna' || !ps.sub ? 'quote' : ps.sub;
    var chips = qs.length > 1 ? '<span class="sp"></span><span class="pchips">' + qs.map(function (x, i) { return '<button type="button" class="pchip' + (i === cur ? ' on' : '') + '" data-act="q" data-i="' + i + '">' + esc((x.counterOf ? 'Counter offer' : (x.insurer || 'Quote')) + (x.number ? ' ' + x.number : '')) + '</button>'; }).join('') + '</span>' : '';
    var subs = [['quote', 'The quote']].concat(hasCmp ? [['cmp', 'Your change moment pay-out']] : [], (q.counterOf && !calc.activeLines(q).length ? [] : [['cmpr', 'Compared with what you have now']]), extra ? [['uw', q.counterOf ? 'Counter offer terms' : 'Underwriting and replacements']] : []);          // the terms and the replacements have a tab of their own: on the quote page they made the page too small to read (round 1.1)
    var qpath = idxOf(b.id, 'quotes', q), out = head(b, sub !== 'cmp' && sub !== 'uw' ? hb(true) : '') + quoteCard(q, sub === 'cmp' ? vp(qpath && qpath + '.cmp') : vp(qpath), chips + svSwitch(b, q));
    out += tools('<span class="psubs">' + subs.map(function (s) { return '<button type="button" class="psub' + (s[0] === sub ? ' on' : '') + '" data-act="sub" data-s="' + s[0] + '">' + s[1] + '</button>'; }).join('') + (more || '') + '</span>');
    if (sub === 'cmp') return out + cmpView(q);
    if (sub === 'cmpr') return out + compareView(q) + (sv ? svChanges(q) : '');
    if (sub === 'uw') return out + extra;
    var age0 = q.disabilityAge || state().header.disabilityAge;
    out += (sv ? svIntro(q) : '') + linesTable(q, false, age0);          // spec 8 parts 3 to 5; Studio 3.9.2: the detail line's facts are all in the heading card and the table
    { var qt = calc.quoteTerms(state(), q); if (qt) out += termsLeft(qt.item || { id: 'q-' + q.id }, qt); }
    if (q.counterOf) out += counterPrem(q);
    return out;          /* Studio 3.9.2: the Instalment Protector sentence is in the Income protector key points; the cell says "Instalment Protector, ceded to the bank" in red */
  }
  /* The insurer's terms, and which of the client's policies a quote replaces (round 1.1): the same words as the screen and the PDF. */
  /* A counter offer (round 1.2): premium before and after, and what its letter says beyond the terms. */
  function premP(pr) {
    if (!pr || !calc.isNum(pr.before) || !calc.isNum(pr.after)) return '';
    return 'Premium: before ' + calc.fmtR(pr.before) + ' p.m.   |   after ' + calc.fmtR(pr.after) + ' p.m.   |   difference ' + calc.fmtDiff(pr.diff) + (calc.isNum(pr.pct) ? ' (' + (pr.pct > 0 ? '+' : pr.pct < 0 ? '\u2212' : '') + Math.abs(pr.pct) + '%)' : '');
  }
  function counterPrem(q) { var t = premP(calc.counterPremium(state(), q)); return t ? '<p class="cprem">' + esc(t) + '</p>' : ''; }
  function counterView(q) {
    var root = calc.parentOf(state(), q); if (!root) return '';
    var off = q.offer || {}, h = '<div class="uwv counterv"><h4>Counter offer to ' + esc(calc.quoteRef(root)) + '</h4>' + (off.expires ? '<p class="uwok">The revised proposal expires ' + esc(off.expires) + '.</p>' : '') + counterPrem(q);
    if (off.notes) h += '<p class="rednote">' + esc('The letter also says: ' + off.notes) + '</p>';
    return h + '</div>';
  }
  /* The underwriting decision of a counter offer (round 1.3, Paul 25 November): the same plain summary as the screen and the PDF (calc.termsSummary). Each exclusion's wording is in FULL and can be folded away with one click (open until the adviser
     folds it): the page is drawn at one size and scaled to fit, so a long paragraph folds to give the rest room. The fold is kept in ps.exShut, because render() draws the slide again. */
  function uwSummaryView(q) {
    var sm = calc.termsSummary(q, { client: true }); if (!sm.loadings.length && !sm.exclusions.length) return '';
    var h = '<div class="uwv uwsum"><h4>Underwriting decision</h4>' + (sm.decision ? '<p class="uwok">Decision: <b>' + esc(sm.decision) + '</b></p>' : '') + '<h5>Underwriting terms of the counter offer letter: ' + esc(sm.heading) + '</h5>';
    if (sm.loadings.length) h += '<h6>Loadings</h6><ul class="uwld">' + sm.loadings.map(function (l) { return '<li><b>' + esc(l.label) + '</b><span class="rednote">' + esc(l.texts.join(', ')) + '</span></li>'; }).join('') + '</ul>';
    var rs = sm.reason; if (rs) h += '<p class="uwreason"><b>Reason</b> ' + esc(rs.text) + (rs.src && rs.src.kind === 'uwemail' ? ' <small>(underwriter’s e-mail' + (rs.src.date ? ', ' + esc(rs.src.date) : '') + ')</small>' : '') + '</p>';
    if (sm.exclusions.length) h += '<h6>Exclusions</h6>' + sm.exclusions.map(function (e) {
      var k = q.id + '|' + e.index, shut = !!ps.exShut[k];
      return '<div class="uwex' + (shut ? ' shut' : '') + '"><button type="button" class="exh" data-act="exw" data-k="' + esc(k) + '" aria-expanded="' + (shut ? 'false' : 'true') + '"><i>' + (shut ? '▸' : '▾') + '</i><b class="redno">' + esc(e.no) + '</b><span>' + esc(e.benefit) + '</span><em>' + (shut ? 'Show wording' : 'Hide wording') + '</em></button>' + (shut ? '' : '<p class="exw">' + esc(e.what) + '</p>') + '</div>';
    }).join('');
    return h + '</div>';
  }
  function uwView(q) {
    if (q.counterOf) return uwSummaryView(q);
    var counter = !!q.counterOf, tm0 = q.terms || {}, u = counter ? ((tm0.loadings || []).length || (tm0.exclusions || []).length ? 'both' : null) : calc.uwOf(q); if (!u || u === 'pending' || schema.UW_DECLINED.indexOf(u) >= 0) return '';
    var h = '<div class="uwv"><h4>' + (counter ? 'Underwriting terms of the counter offer' : 'Underwriting outcome') + '</h4>' + (counter ? '' : '<p class="uwok">' + esc(u === 'standard' ? 'Accepted at standard rates.' : schema.uwLabel[u] + '.') + '</p>'), tm = q.terms || {}, ls = Array.isArray(tm.loadings) ? tm.loadings : [], es = Array.isArray(tm.exclusions) ? tm.exclusions : [];
    if ((u === 'loadings' || u === 'both') && ls.length) h += tbl([24, 14, 14, 48], th('Loading on', '', 'l') + th('Percentage added') + th('Reason') + th('The reason in words', '', 'l'),
      ls.map(function (r) { var ng = schema.needGroupById[r.need]; return '<tr>' + td('<b>' + esc(calc.termBenefit(r) || '') + '</b>' + (ng ? '<small>' + esc(ng.l) + '</small>' : ''), 'l') + td(calc.isNum(r.pct) ? esc(calc.fmtPct(r.pct)) : '-') + td(esc(schema.loadingKindLabel[r.kind] || '')) + td(esc(r.reason || ''), 'l') + '</tr>'; }).join(''), 'terms');
    var withNo = es.some(function (r) { return r && r.no; });
    if ((u === 'exclusions' || u === 'both') && es.length) h += withNo ? tbl([8, 22, 46, 24], th('No.', '', 'l') + th('Benefit', '', 'l') + th('What is excluded', '', 'l') + th('Type', '', 'l'),
      es.map(function (r) { return '<tr>' + td('<b class="redno">' + esc(r.no || '') + '</b>', 'l') + td('<b>' + esc(calc.termBenefit(r)) + '</b>', 'l') + td(esc(r.what || ''), 'l') + td(esc(r.why || ''), 'l') + '</tr>'; }).join(''), 'terms') : tbl([24, 38, 38], th('Benefit', '', 'l') + th('What is excluded', '', 'l') + th('Why', '', 'l'),
      es.map(function (r) { return '<tr>' + td('<b>' + esc(r.benefit || '') + '</b>', 'l') + td(esc(r.what || ''), 'l') + td(esc(r.why || ''), 'l') + '</tr>'; }).join(''), 'terms');
    return h + '</div>';
  }
  function replView(q) {
    if (calc.dead(q) || q.counterOf || calc.counterDead(state(), q)) return '';                                       // a counter offer is the same replacement, told under the quote the client accepted, naming the counter offer
    var r = calc.replOf(q), ids = {}, live = calc.effectiveQuote(state(), q); calc.policies(state()).forEach(function (e) { ids[e.item.id] = e; });
    if (r.answer === 'no') return note('This quote does not replace any of your existing policies.');
    var picks = r.answer === 'yes' ? r.policies.map(function (id) { return ids[id]; }).filter(function (e) { return e && !calc.chainIds(state(), q)[e.item.id]; }) : [];
    return picks.length ? '<div class="uwv"><h4>Replacing your existing policies</h4>' + picks.map(function (e) { return '<p class="rednote">' + esc(calc.policyRef(e.item) + ' will be replaced by ' + calc.quoteRef(live)) + '</p>'; }).join('') + '</div>' : '';
  }

  /* ---------- the other blocks ---------- */
  /* Studio 3.5.3 (items 4, 5): the broker on record (calc.brokerOf): a green tick for Wealth Revolution and its specialists (named), a red cross for another broker, amber when not known */
  var BKI = { wr: '&#10003;', not: '&#10005;', unknown: '?' }, BKC = { wr: 'yes', not: 'no', unknown: 'unk' };
  function bkLine(it, key) { var b = calc.brokerOf(it, key); return '<small class="bkt ' + BKC[b.st] + '" data-bkt="' + b.st + '">' + esc(b.st === 'unknown' ? b.text : 'Broker on record: ' + b.text) + '</small>'; }
  function tickCell(inner, it, span, key) { var b = typeof it === 'boolean' ? { st: it ? 'wr' : 'not', text: '' } : calc.brokerOf(it, key); return '<td class="l tick"' + (span ? ' colspan="' + span + '"' : '') + '><i class="' + BKC[b.st] + '" data-bk="' + b.st + '" title="' + esc(b.text ? 'Broker on record: ' + b.text : '') + '">' + BKI[b.st] + '</i>' + inner + (typeof it === 'boolean' ? '' : bkLine(it, key)) + '</td>'; }
  function policiesView(b) {
    var s = state(), ps0 = calc.policies(s), pt = calc.policyTotals(s), age = s.header.disabilityAge;
    if (!ps0.length) return head(b) + empty('No personal risk policies in place.');
    var one = ps.pol != null ? ps0[ps.pol] : null;
    if (one) {
      var it = one.item, ppath = idxOf('policies', 'items', it), cmpH = cmpView(it), psub = cmpH && ps.sub === 'cmp' ? 'cmp' : 'quote';          /* Studio 3.9.1 (Paul's ruling 15:48, option B): the pay-out sits behind a sub-tab, as on a quote */
      var ptabs = cmpH ? tools('<span class="psubs">' + [['quote', 'The policy'], ['cmp', 'Your change moment pay-out']].map(function (x) { return '<button type="button" class="psub' + (x[0] === psub ? ' on' : '') + '" data-act="psub" data-s="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</span>') : '';
      var backB = '<button type="button" class="pchip back" data-act="polall">&larr; All policies</button>';
      if (psub === 'cmp') return head(b, '') + policyCard(it, vp(ppath && ppath + '.cmp'), backB) + ptabs + cmpH;
      return head(b, hb(true)) + policyCard(it, vp(ppath), backB) + (function () { var pc1 = calc.pendingChange(s, one.item), pn1 = calc.policyNote(s, one, calc.replacementInfo(s)); return (pc1 ? '<p class="pendnote">Pending: ' + esc(pc1.text) + '</p>' : '') + (pn1 ? '<p class="rednote">' + esc(pn1.text) + '</p>' + (pn1.brokerText ? '<p class="' + (pn1.record === 'moves' && !pn1.date ? 'rednote' : 'bnote') + '">' + esc(pn1.brokerText) + '</p>' : '') : ''); })() + ptabs + linesTable(it, true, it.ipAge || age) + termsLeft(it);
    }
    var ageH = ageText(age), ri = calc.replacementInfo(s), rows = ps0.map(function (e, i) {
      var pc = calc.pendingChange(s, e.item), pn = calc.policyNote(s, e, ri), pnote = (pc ? '<small class="pendnote">Pending: ' + esc(pc.text) + '</small>' : '') + (pn ? '<small class="rednote">' + esc(pn.text) + '</small>' + (pn.brokerText ? '<small class="' + (pn.record === 'moves' && !pn.date ? 'rednote' : 'bnote') + '">' + esc(pn.brokerText) + '</small>' : '') : '');
      var it = e.item, tt = calc.totals(it), lines = calc.activeLines(it), has = lines.length, bn = it.benefits || {}, bd = function (k) { return bn[k] ? '<small class="bdesc">' + esc(bn[k]) + '</small>' : ''; };
      var su = calc.policySummary(it);          /* Studio 3.5.2 (item 3): the row is the policy's own Total covers; an income protector of R0 or none is N/A */
      return '<tr' + (has ? ' data-act="pol" data-i="' + i + '"' : '') + '>' + tickCell('<b>' + esc(calc.polName(it)) + '</b><small>' + esc([it.product, calc.polStart(it), calc.schedWord(it)].filter(Boolean).join('  |  ')) + '</small>' + (calc.ratesOf(s, it) ? '<small class="red rates">' + esc(calc.ratesOf(s, it).label) + '</small>' : '') + pnote + vp(idxOf('policies', 'items', it)), it, 2) +          /* Studio 3.4: a policy's name spans the standard table's Need and Term columns */
        td((has ? A(su.life) : A(null)) + bd('life'), '', 'life') + td((has ? A(su.sev) : A(null)) + bd('sev'), '', 'sev') + td((has ? A(su.lsd) : A(null)) + bd('lsd'), '', 'lsd') + td((has ? PM(su.ip) : A(null)) + bd('ip'), '', 'ip') + td(esc((has && su.wait) || '-'), '', 'wait') + td(AC(it), '', 'aci')          /* Studio 3.4: the document's words, clamped, the whole wording on hover */ + td(calc.abiList(it) ? '<span class="a abil">' + esc(calc.abiList(it)).replace(/ \/ /g, ' /&#8203; ') + '</span>' : PC(it.abi), '', 'abi') + td(AP(it.premium), '', 'prem')          /* Studio 3.1: the same ABI list as the Studio and the PDF */ + '</tr>';
    }).join('');
    var st = calc.policySummaryTotals(s), tot = function (label, tt, prem, cls) { return '<tr class="' + cls + '"><td class="l" colspan="2">' + label + '</td>' + td(A(st.life), '', 'life') + td(A(st.sev), '', 'sev') + td(A(st.lsd), '', 'lsd') + td(PM(st.ip), '', 'ip') + '<td></td>' + td('', '', 'aci') + td('', '', 'abi') + td(AP(prem), '', 'prem') + '</tr>'; };
    rows += tot('Total', pt.all, pt.premium.all, 'tot');          // Studio 3.0 (spec 3): one Total row
    /* Studio 3.2 (item 6): every BrightRock policy shows ALL its lines on the slide, with its totals, without a click (the PDF prints the same) */
    var lineTabs = ps0.filter(function (e) { return /bright/i.test(e.item.insurer || '') && calc.activeLines(e.item).some(function (l) { return l.type !== 'other'; }); }).map(function (e) {
      var it = e.item, pi = ps0.indexOf(e); return policyCard(it, vp(idxOf('policies', 'items', it))) + gridLinesTable(it, it.ipAge || age) + termsLeft(it) + (cmpView(it) ? '<p class="pnote"><button type="button" class="psub" data-act="pcmp" data-i="' + pi + '">Your change moment pay-out</button></p>' : '');          /* Studio 3.9.1 (Paul's ruling 15:48): the pay-out is one click away, behind the policy's own sub-tab, not under its lines */
    }).join('');
    return head(b, hb(!!lineTabs)) + tools('<span class="phint">Click a policy to see it on its own</span>') +          /* Studio 3.5.2 (item 6): the page shows every BrightRock policy's lines, so it has the Key points switch too */
      tbl(POL_W, th('Policy', '', 'l', ' colspan="2"') + th('Life cover', 'life') + th('Severe illness', 'sev') + th('Lump sum disability' + ageH, 'lsd') + th('Income protector' + ageH, 'ip') + th('Waiting period', 'wait') + th('ACI', 'aci') + th('ABI', 'abi') + th('Premium', '', 'prem'), rows, 'pols') + lineTabs;
  }
  /* ---------- Studio 3.0 (spec 15): the slides of Where you are now, the same tables as the Studio ---------- */
  function srcTxt(vs, date) { var k = vs && vs.kind, d = (vs && vs.date) || date || '', w = k === 'astute' ? 'Astute' : k === 'factfind' ? 'Fact Find' : k ? 'Statement' : '', y = calc.olderYear(state(), d); return w ? esc(w + (d ? ' ' + d : '')) + (y ? ' <span class="ychip">' + y + '</span>' : '') : '<span class="none">&ndash;</span>'; }
  function groupView(b) {
    var s = state(), gs = calc.groupItems(s).filter(function (g) { return g.kind === 'risk'; });
    if (!gs.length) return head(b) + empty('No group benefits in place.');
    var det = []; calc.groupItems(s).forEach(function (g) { calc.groupDetail(g).forEach(function (d) { det.push('<li>' + esc((calc.tradeName(g.provider) || 'Group scheme') + ': ' + d.text) + '</li>'); }); });
    gs = gs.filter(calc.groupHasFigures);          // Studio 3.3 (item 3): never a table of nothing
    if (!gs.length) { var v0 = grpViews(calc.groupItems(s).filter(function (g) { return g.kind === 'risk'; })); return head(b) + (v0 ? '<p class="pnote grpviews">' + v0 + '</p>' : '') + (det.length ? '<ul class="cmplines grpdetail">' + det.join('') + '</ul>' : empty('No group benefit figures are on file.')); }
    var ROWS = [['life', 'Group life cover'], ['sev', 'Severe illness'], ['lsd', 'Lump sum disability'], ['ip', 'Income disability (p.m.)'], ['funeral', 'Funeral cover']];
    var rows = ROWS.map(function (r) {
      var lines = function (f) { return gs.map(function (g) { return '<div class="gl">' + f(g) + '</div>'; }).join(''); };
      var cell = function (g) { var c = g[r[0]], zero = g.astuteZero && g.astuteZero.list && g.astuteZero.list.indexOf(r[0]) >= 0; return c && calc.isNum(c.amount) && c.amount > 0 ? (r[0] === 'ip' ? PM(c.amount) : A(c.amount)) : (zero ? '<span class="na notdoc">Not supplied</span>' : '<span class="na">N/A</span>'); };
      var ends = function (g) { var c = g[r[0]]; return c && c.endAge != null && c.endAge !== '' && c.endAge !== 'Not found' ? esc(/^\d+$/.test(String(c.endAge)) ? 'To age ' + c.endAge : c.endAge) : '<span class="na">N/A</span>'; };
      var src = function (g) { var c = g[r[0]]; if (!(c && calc.isNum(c.amount) && c.amount > 0)) return '<span class="na">N/A</span>'; return c.from === 'astute' ? srcTxt({ kind: 'astute', date: c.date }) : vl(idxOf('group', 'items', g), srcTxt({ kind: 'group', date: g.statementDate })); };
      return '<tr data-keys="g-' + r[0] + '">' + td('<b>' + esc(r[1]) + '</b>', 'l') + td(lines(function (g) { var bb = calc.brokerOf(g); return '<i class="bkg ' + BKC[bb.st] + '" data-bk="' + bb.st + '" title="' + esc('Broker on record: ' + bb.text) + '">' + BKI[bb.st] + '</i> ' + esc(calc.tradeName(g.provider) || 'Group scheme'); }), 'l') + td(lines(cell)) + td(lines(ends)) + td(lines(function (g) { return r[0] === 'ip' ? esc(g.ipWaiting || '-') : '<span class="na">N/A</span>'; })) + td(lines(src), 'l') + '</tr>';
    }).join('');
    var views = grpViews(gs);
    return head(b) + (calc.groupYearNote(s) ? '<p class="pnote yearnote">' + esc(calc.groupYearNote(s)) + '</p>' : '') + (views ? '<p class="pnote grpviews">' + views + '</p>' : '') + (det.length ? '<ul class="cmplines grpdetail">' + det.join('') + '</ul>' : '') + tbl([22, 18, 16, 14, 12, 18], th('Benefit', '', 'l') + th('Provider', '', 'l') + th('Amount') + th('Ends at') + th('Waiting period') + th('Source and date', '', 'l'), rows);
  }
  /* Studio 3.9.2 (Paul's redesign, item 6): a View statement button for each provider, also when its statement holds no figures */
  function grpViews(gs) {
    return gs.map(function (g) { var gp = idxOf('group', 'items', g), v = (Array.isArray(g.statements) && g.statements.length ? g.statements.map(function (st, k) { return vp(gp + '.statements.' + k); }).join(' ') : vp(gp)); return v ? '<span class="grpview"><b>' + esc(calc.tradeName(g.provider) || 'Group scheme') + '</b> ' + v + '</span>' : ''; }).join('');          /* Studio 3.5.1 (item 15): View statement for each provider whose statement is on file */
  }
  function investmentsView(b) {
    var items = calc.discretionary(state()), pi = calc.personalInvestments(state());
    if (!items.length) return head(b) + empty('No personal investments in place.');
    var rows = items.map(function (i) {
      return '<tr>' + tickCell('<b>' + esc(calc.tradeName(i.provider) || 'Investment') + '</b><small>' + esc(i.product || '') + '</small>' + vp(idxOf('investments', 'items', i)), i) + td(esc(i.policyNo || 'Not on file'), 'c') + td(esc(i.startDate || 'Not on file'), 'c') + td(A(i.gross)) + td(vl(idxOf('investments', 'items', i), srcTxt(i.valueSource, i.valueDate)), 'l') + td(calc.isNum(i.monthly) ? PMP(i.monthly) : A(null)) + td(calc.isNum(i.returnRate) ? PC(i.returnRate) + (i.returnBasis ? '<small>' + esc(i.returnBasis) + '</small>' : '') : '<span class="none">&ndash;</span>') + '</tr>';
    }).join('') + '<tr class="tot"><td class="l">Total</td><td></td><td></td>' + td(A(pi.gross)) + '<td></td>' + td(PMP(pi.monthly)) + '<td></td></tr>';
    return head(b) + tbl([22, 12, 11, 13, 16, 13, 13], th('Investment', '', 'l') + th('Policy number') + th('Start date') + th('Value') + th('Value date and source', '', 'l') + th('Contribution p.m.') + th('Rate of return'), rows);
  }
  function retireView() {
    var s = state(), fs = calc.retirementFunds(s), tt = calc.fundTotals(s), b = { id: 'retire', title: 'Retirement and pension / provident funds' }, poi = '<span class="na notdoc">POI needed</span>';
    if (!fs.length) return head(b) + empty('No retirement funds in place.');
    var rows = fs.map(function (f) {
      var ee = calc.isNum(f.employee) ? PMP(f.employee) + (f.employeeFrom ? '<small class="d">' + esc(f.employeeFrom) + '</small>' : '') : (f.employerFund ? poi : A(null)), er = f.employer === 'N/A' ? '<span class="na">N/A</span>' : (calc.isNum(f.employer) ? PMP(f.employer) : poi);
      return '<tr>' + tickCell('<b>' + esc(calc.tradeName(f.provider) || 'Fund') + '</b><small>' + esc(f.product || '') + (f.administrator ? ' · administered by ' + esc(f.administrator) : '') + (f.employerFund ? ' · Through employer' : '') + (f.item && calc.isNum(f.item.deathBenefit) ? ' · Death benefit ' + calc.fmtR(f.item.deathBenefit) : '') + '</small>' + vp(idxOf(f.block, 'items', f.item)), f.item)          /* Studio 3.4 (item 12): every fund has its View button (its schedule or statement, or the Astute report at its page) */ + td(esc(f.type), 'c') + td(esc(f.policyNo || 'Not on file'), 'c') + td(esc(f.startDate || 'Not on file'), 'c') + td(A(f.value)) + td(vl(idxOf(f.block, 'items', f.item), srcTxt(f.source, f.date)), 'l') + td(ee + (f.words ? '<small class="wrapw cwords">' + esc(calc.contribLine(f.words)) + '</small>' : '')) + td(er) + td(calc.isNum(f.rate) ? PC(f.rate) + (f.basis ? '<small>' + esc(f.basis) + '</small>' : '') : '<span class="none">&ndash;</span>') + '</tr>';
    }).join('') + '<tr class="tot"><td class="l">Total</td><td></td><td></td><td></td>' + td(A(tt.value)) + '<td></td>' + td(poiP(tt.employee, tt.poiNeeded)) + td(poiP(tt.employer, tt.poiNeeded)) + '<td></td></tr>';
    return head(b) + tbl([17, 8, 10, 10, 11, 14, 11, 10, 9], th('Fund', '', 'l') + th('Type') + th('Policy number') + th('Start date') + th('Value') + th('Value date and source', '', 'l') + th('Employee contribution p.m.') + th('Employer contribution p.m.') + th('Rate of return'), rows);
  }
  /* Needs & shortfall (spec 7.6): the FNA the shortfall is worked from (the last one, with its sentence, when no FNA was done this review) and the shortfall. */
  function needsView() {
    var s = state(), fs = calc.fnaShown(s), sf = calc.shortfall(s), b = { id: 'shortfall', title: 'Needs & shortfall' }, yr = schema.reviewYear(s);
    if (!fs) return head(b) + empty('No FNA on file.');
    if (!fs.last && ps.sub !== 'sf') return quotesView({ id: schema.blockOfQuote[fs.quote.kind], title: 'Needs & shortfall' }, '<button type="button" class="psub" data-act="nsub" data-s="sf">The shortfall</button>');          /* Studio 3.8 (item 9): an FNA of this review is shown here as every quote is (its counter offers, underwriting and replacements, pay-out, comparison), with the shortfall beside it */
    var q = fs.quote, d = schema.parseDMY(q.date), sub = ps.sub === 'sf' ? 'sf' : ps.sub === 'cmpr' && !fs.last ? 'cmpr' : (ps.sub === 'cmp' && (q.cmp || q.cmpFile || calc.cmpApplies(q)) ? 'cmp' : 'fna');
    var line = fs.last ? calc.fnaHeadline(s, fs) :          /* Studio 3.5.5: the FNA's CP number and date, with Paul's sentence when it is from an earlier review, the same as the Studio and the PDF */ 'Your needs analysis: ' + calc.quoteId(q) + '.';
    var out = head(b, sub === 'fna' ? hb(true) : hb(false)) + quoteCard(q, vp(idxOf(schema.blockOfQuote[q.kind], 'quotes', q))) + (fs.last ? '<p class="pnote fnaline"><small>' + esc('No ' + yr + ' FNA on file; the latest FNA is from ' + (d ? d.y : 'an earlier year')) + '</small></p>' : '') +          /* Studio 3.9.2: only what the card does not say (no CP or date twice) */          /* Studio 3.9.2: the same heading card as every quote; Paul's sentence under it */
      tools('<span class="psubs"><button type="button" class="psub' + (sub === 'fna' ? ' on' : '') + '" data-act="nsub" data-s="fna">The needs analysis</button><button type="button" class="psub' + (sub === 'sf' ? ' on' : '') + '" data-act="nsub" data-s="sf">The shortfall</button>' + (fs.last ? '' : '<button type="button" class="psub' + (sub === 'cmpr' ? ' on' : '') + '" data-act="nsub" data-s="cmpr">Compared with what you have now</button>') + (q.cmp || q.cmpFile || calc.cmpApplies(q) ? '<button type="button" class="psub' + (sub === 'cmp' ? ' on' : '') + '" data-act="nsub" data-s="cmp">Your change moment pay-out</button>' : '') + '</span>');          /* Studio 3.3 (item 4): the FNA's pay-out block, the same as the Studio and the PDF */
    if (sub === 'cmp') return out + cmpView(q);
    if (sub === 'cmpr' && !fs.last) return out + compareView(q);
    if (sub === 'fna') return out + linesTable(q, false, q.disabilityAge || s.header.disabilityAge);          /* Studio 3.9.2: status, rates, ACI and premium are in the heading card and the table; the Instalment Protector sentence is in the key points */
    var rows = PILL_ROW.map(function (r) {
      var p = r[0], life = p === 'life', v = function (n) { return p === 'ip' ? PM(n) : A(n); };
      return '<tr data-pil="' + p + '">' + td('<b>' + (p === 'ip' ? 'Income protector (R p.m.)' : r[1]) + '</b>', 'l') + td(v(sf.fna[p])) + td(sf.group[p] ? v(sf.group[p]) : '<span class="none">&ndash;</span>') + td(life && sf.pi.gross ? A(sf.pi.gross) : '<span class="none">&ndash;</span>') + td(life && sf.rf.value ? A(sf.rf.value) : '<span class="none">&ndash;</span>') + td(v(sf.cover[p])) + td(v(sf.short[p]), 'sf') + '</tr>';
    }).join('');
    return out + tbl([20, 13, 13, 13, 14, 13, 14], th('', '', 'l') + th('Need') + th('Group risk benefits') + th('Investments') + th('Retirement & pension funds') + th('Current cover') + th('Shortfall'), rows) +
      note('Worked out from the ' + calc.quoteId(q) + '. Your investments and retirement funds count towards the life cover shortfall; your group benefits count towards their own cover. Your personal risk policies are not counted.');
  }
  function proposedView(b) {
    var items = calc.shownProposed(state());
    if (!items.length) return head(b) + empty('No investment quotes this review.');
    return head(b) + tbl([20, 18, 14, 12, 12, 13, 11], th('Type', '', 'l') + th('Provider', '', 'l') + th('Quote number', '', 'l') + th('Lump sum') + th('Monthly') + th('Net invested') + th('ACI'),
      items.map(function (i) { return '<tr>' + td('<b>' + esc(i.type) + '</b>' + vp(idxOf('proposed', 'items', i)), 'l') + td(esc(calc.tradeName(i.provider) || '-'), 'l') + td(esc(i.quote || '-'), 'l') + td(A(i.lump)) + td(calc.isNum(i.monthly) ? PMP(i.monthly) : A(null)) + td(A(i.netInvested)) + td(PC(i.aci)) + '</tr>'; }).join(''));
  }
  function goalsView(b) {
    var items = calc.active(state().blocks.goals.items);
    return head(b) + '<div class="ocards">' + items.map(function (g, n) {
      var name = g.kind === 'rgar' ? 'Retirement Goal Analysis Report (RGAR)' : 'Education Goal Analysis Report (EGAR)', figs = [calc.isNum(g.currentValuePm) ? 'Current value ' + calc.fmtR(g.currentValuePm) + ' p.m.' : '', calc.isNum(g.futureValuePm) ? 'Future value ' + calc.fmtR(g.futureValuePm) + ' p.m.' : '', calc.isNum(g.premium) ? 'Premium ' + calc.fmtR(g.premium) + ' p.m.' : ''].filter(Boolean);
      return '<div class="ocard" style="--i:' + n + '"><div class="oh"><span class="pico">' + ico('goals') + '</span><b>' + esc(name) + '</b></div>' + vp(idxOf('goals', 'items', g)) + '<p class="osay">' + esc(g.requested ? (figs.length ? figs.join(' · ') : 'Requested this review.') : 'Client did not request one at this time.') + '</p></div>';
    }).join('') + '</div>';
  }
  var OTHER_ICON = { medical: 'medical', gap: 'medical', will: 'will', legacy: 'policies', shortterm: 'home' }, OTHER_SAY = { medical: 'medical', will: 'will', shortterm: 'shortterm' };
  function otherView(b) {
    var all = state().blocks.other.items.filter(function (i) { return !i.removed; }), wl = all.filter(function (i) { return i.key === 'will'; })[0], lg = all.filter(function (i) { return i.key === 'legacy'; })[0];
    var holds = function (i) { return !!(i && (i.company || i.product || i.policyNo || calc.isNum(i.premium))); };
    var merged = wl && lg && holds(lg) && (!holds(wl) || calc.norm(calc.tradeName(wl.company)) === calc.norm(calc.tradeName(lg.company)));          // spec 4.2 / fault 11: the legacy plan is part of the Will card when it is the same provider
    var cards = all.filter(function (i) { return !(merged && i === lg); }).filter(function (i) { return i.company || i.product || i.note || i.policyNo || calc.isNum(i.premium) || OTHER_SAY[i.key]; }).map(function (i, n) {
      var nm = (schema.OTHER_KEYS.filter(function (k) { return k.key === i.key; })[0] || { l: i.key }).l, has = i.company || i.product || i.note, say = OTHER_SAY[i.key] ? P.sentenceFor(state(), OTHER_SAY[i.key]) : '', fromFF = i.st === 'ff' && !!say;
      var rows = [i.company || i.product ? '<p><span>Company</span>' + esc([i.company, i.product].filter(Boolean).join('   ')) + '</p>' : '', i.policyNo ? '<p><span>Policy number</span>' + esc(i.policyNo) + '</p>' : '', i.startDate ? '<p><span>Start date</span>' + esc(i.startDate) + '</p>' : '',          /* Studio 3.7 (item 9) */
        has || i.ffBroker ? (function () { var bb = calc.brokerOf(i, i.key); return '<p><span>Broker</span><b class="' + BKC[bb.st] + '" data-bk="' + bb.st + '">' + BKI[bb.st] + ' ' + esc(bb.text) + '</b></p>'; })() : '',
        i.note && !fromFF ? '<p><span>Notes</span>' + esc(calc.noteNoBroker(i.note)) + '</p>' : '',
        merged && i === wl ? '<p><span>Legacy plan</span>' + esc([lg.company && !i.company ? calc.tradeName(lg.company) : '', lg.product, lg.policyNo].filter(Boolean).join('   ')) + '</p>' : ''].join('');
      return '<div class="ocard" style="--i:' + n + '"><div class="oh"><span class="pico">' + ico(OTHER_ICON[i.key] || 'other') + '</span><b>' + esc(nm) + '</b></div>' + (i.key === 'legacy' ? vp(idxOf('other', 'items', i)) : merged && i === wl ? vp(idxOf('other', 'items', lg)) : i.key === 'will' ? vp(idxOf('other', 'items', i)) : '') + (say ? '<p class="osay">' + esc(say) + '</p>' : '') + (rows ? '<div class="orows">' + rows + '</div>' : '') + '</div>';
    }).join('');
    return head(b) + '<div class="ocards">' + cards + '</div>';
  }
  /* The Instalment Protector slide: what it is, when it applies, how it pays, when it does not (BrightRock's own brief, in plain words: one wording table, WORDING.instalment), then the client's own debts that carry it. */
  function instalmentView() {
    var w = P.WORDING.instalment, ls = P.instalmentLines(state());
    var card = function (cls, title, items) { return '<section class="ipc ' + cls + '"><h3>' + esc(title) + '</h3><ul>' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></section>'; };
    return '<div class="phead"><span class="pico">' + ico('instalment') + '</span><h2 class="ptitle">' + esc(w.title) + '</h2><span class="sp"></span></div>' +
      '<div class="ipgrid">' + card('what', 'What it is', w.what) + card('when', 'When it applies', w.when) + card('how', 'How it pays', w.how) + card('not', 'When it does not pay', w.not) + '</div>' +
      '<section class="ipyours"><h3>' + esc(w.yours) + '</h3><ul>' + ls.map(function (x) { return '<li>' + esc(x.text) + '</li>'; }).join('') + '</ul></section><p class="pnote ipfoot">' + esc(w.footer) + '</p>';
  }
  /* Round 2.9 (rulebook sections 5, 9, 10): the last needs analysis (the Background FNA, its quote as it is), the retirement funds, and the business. */
  function businessView() {
    var bz = calc.business(state()), b = { id: 'business', title: bz.name || 'Your business' }, pct = function (x) { return x ? (/%/.test(x) ? x : x + '%') : '-'; };
    var facts = [['Type of ownership', bz.structure], ['What it does', bz.does], ['Your shareholding', bz.share ? pct(bz.share) : ''], ['Business loans / surety signed', bz.loans]].filter(function (x) { return x[1]; });
    var h = head(b) + (facts.length ? tbl([35, 65], th('The business', '', 'l') + th('', '', 'l'), facts.map(function (x) { return '<tr>' + td('<b>' + esc(x[0]) + '</b>', 'l') + td(esc(x[1]), 'l') + '</tr>'; }).join('')) : '');
    if (bz.partners.length) h += tbl([70, 30], th('Partners and shareholders', '', 'l') + th('Shareholding'), bz.partners.map(function (p) { return '<tr>' + td(esc(p.name), 'l') + td(esc(pct(p.pct))) + '</tr>'; }).join(''));
    h += bz.policies.length ? tbl([30, 30, 20, 20], th('Business policies in place', '', 'l') + th('Insurer', '', 'l') + th('Cover') + th('Premium'), bz.policies.map(function (p) { return '<tr>' + tickCell('<b>' + esc(p.type || '-') + '</b>', { ffBroker: p.broker }, 0, 'business') + td(esc(p.insurer || '-'), 'l') + td(A(p.cover)) + td(AP(p.premium)) + '</tr>'; }).join('')) : empty('There are no business policies in place.');
    if (bz.quotes.length) h += tbl([75, 25], th('This review\'s business quotes', '', 'l') + th('Amount'), bz.quotes.map(function (q) { return '<tr>' + td('<b>' + esc(q.type) + '</b>' + (q.keyman ? '<small>' + esc(q.keyman) + '</small>' : '') + (q.lender ? '<small>' + esc(q.lender) + '</small>' : ''), 'l') + td(A(q.amount)) + '</tr>'; }).join(''));
    return h;
  }
  var VIEWS = { needs: needsView, retire: retireView, business: businessView, instalment: instalmentView, policies: policiesView, fna: quotesView, group: groupView, shortfallQuote: quotesView, reduced: quotesView, comparative: quotesView, investments: investmentsView, proposed: proposedView, goals: goalsView, other: otherView,
    svFna: quotesView, svShortfall: quotesView, svReduced: quotesView, svIncrease: quotesView, svReduction: quotesView, svChange: quotesView };

  /* ---------- the Overview page: the client's name in a blue band, and one card for each area with ONE factual sentence (the wording table in js/ov-pres.js); no figures ---------- */
  function mapView() {
    var s = state(), st = P.story(s), n = 0;
    var secs = st.sections.map(function (sc) {
      return '<section class="psec" data-sec="' + sc.id + '"><h3 class="pst">' + esc(sc.title) + '</h3><div class="pcards">' + sc.cards.map(function (c) {
        var chip = c.chip ? '<span class="pyr ' + c.chip.kind + '">' + esc(c.chip.text) + '</span>' : '', stl = ' style="--i:' + (n++) + '"';
        var inner = '<span class="pico">' + ico(c.icon) + '</span><span class="ct"><span class="cth">' + esc(c.head) + '</span>' + chip + '</span><span class="cs">' + esc(c.text) + '</span>';
        return c.opens ? '<button type="button" class="pcard bright" data-act="tab" data-tab="' + c.opens + '"' + stl + '>' + inner + '</button>' : '<div class="pcard soft"' + stl + '>' + inner + '</div>';
      }).join('') + '</div></section>';
    }).join('');
    return '<div class="phero"><span class="hlogo"><img src="assets/logo.png" alt="Wealth Revolution"></span><div class="hn"><div class="ov">CLIENT OVERVIEW</div><div class="nm">' + esc(schema.clientFull(s) || 'New client') + '</div></div><div class="dt">' + esc(s.header.overviewDate || schema.todayDMY()) + '</div></div>' +
      '<h2 class="pwelcome">' + esc(st.heading) + '</h2>' + secs + (st.left ? '<p class="pleft">' + esc(st.left) + '</p>' : '');
  }

  /* ---------- drawing ---------- */
  function slide() { return $('#pSlide'); }
  function render() {
    var sl = slide(), b = tabBlock(), st = state(); drawn = []; ps.at = null;
    root.classList.toggle('onmap', ps.tab === 'map');
    sl.className = 'pslide' + (ps.tab === 'map' ? ' pmap' : ''); sl.innerHTML = '<div class="pin">' + (ps.tab === 'map' ? mapView() : VIEWS[ps.tab](b)) + '</div>';
    /* Studio 3.0 (spec 15): the tabs in the menu's order, real buttons, under their headings; a tab with nothing to show is left off, never greyed. */
    var tabBtn = function (t) {
      if (!P.tabOn(st, t.id)) return '';
      var cur = P.TAB_OF[ps.tab] === t.id || (t.id === 'map' && ps.tab === 'map') || (t.id === 'needs' && ps.tab === 'needs') || (t.id === 'retirement' && ps.tab === 'retire');
      return '<button type="button" class="ptab' + (cur ? ' on' : '') + '" data-act="tab" data-tab="' + t.id + '">' + esc(P.tabLabel(st, t)) + '</button>';
    };
    $('#pTabs').innerHTML = P.TABS.filter(function (t) { return !t.group; }).map(tabBtn).join('') + P.TAB_GROUPS.map(function (g) {
      var ts = P.TABS.filter(function (t) { return t.group === g.id && P.tabOn(st, t.id); }); if (!ts.length) return '';
      return '<span class="ptg" data-group="' + g.id + '">' + (g.title ? '<small class="ptgh">' + esc(g.title) + '</small>' : '<small class="ptgh">&nbsp;</small>') + '<span class="ptgt">' + ts.map(tabBtn).join('') + '</span></span>';
    }).join('');
    $('#pWho').innerHTML = '<b>' + esc(schema.clientFull(st) || 'New client') + '</b><small>Client Overview \u00b7 Presentation \u00b7 ' + esc(st.header.overviewDate || schema.todayDMY()) + '</small>';
    syncButtons(); paintHL(); paintPanel(); paintState(); if (OV.view) OV.view.paint(); fit();
  }
  /* The key-points column is there on a quote or a policy that has the pills, while the switch is on (the library, or the placeholder cards until it is found). */
  function panelOn() { var c = context(), sl = slide(); return ps.tab !== 'map' && ps.keys && !!(c && c.insurer) && !!(sl && sl.querySelector('.pbtn:not([hidden])')); }
  /* An amount never touches or runs into the next column (totals rows too): where a figure is wider than its cell, its type is made smaller (down to 10px) until it fits. Measured at the slide's own size, before it is scaled. */
  function fitAmounts(sl) {
    [].forEach.call(sl.querySelectorAll('.ptbl td'), function (cell) {
      var nums = [].slice.call(cell.querySelectorAll('.a:not(.aci)')); if (!nums.length) return;
      nums.forEach(function (n) { n.style.fontSize = ''; });
      var cs = getComputedStyle(cell), room = cell.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), fs = parseFloat(getComputedStyle(nums[0]).fontSize) || 17.5;
      var wide = function (n) {
        var w = Math.max(n.getBoundingClientRect().width, n.scrollWidth);
        if (n.classList.contains('pmv') && n.nextElementSibling) w = n.getBoundingClientRect().width + n.nextElementSibling.getBoundingClientRect().width + 4;          // "R25,000" and its "p.m." are one line
        return w > room + 0.5;
      };
      while (fs > 10 && nums.some(wide)) { fs -= 0.5; nums.forEach(function (n) { n.style.fontSize = fs + 'px'; }); }
    });
  }
  function fit() {
    var st = $('#pStage'), sl = slide(); if (!st || !sl) return;
    $('#pMain').classList.toggle('haspanel', panelOn());
    sl.style.transform = 'none'; fitAmounts(sl); var h = sl.offsetHeight, sw = st.clientWidth, sh = st.clientHeight, pad = ps.tab === 'map' ? 0 : 10, sc = Math.min(sw / SLIDE_W, (sh - pad) / h, 1.5);
    if (!(sc > 0) || !isFinite(sc)) sc = 1;
    sl.style.transform = 'translate(' + Math.round((sw - SLIDE_W * sc) / 2) + 'px,' + (ps.tab === 'map' ? Math.max(0, Math.round((sh - h * sc) / 2)) : 4) + 'px) scale(' + sc + ')';
  }
  /* A button is shown only where its column is on the page (the shortfall and the comparison have no ACI or ABI). */
  function syncButtons() {
    var sl = slide(); if (!sl) return;
    [].forEach.call(sl.querySelectorAll('.pbtn'), function (bt) { bt.hidden = !sl.querySelector('[data-pil="' + bt.getAttribute('data-p') + '"]') && !(bt.getAttribute('data-p') === 'prem' && sl.querySelector('tr[data-keys="total-premium"]')); });
  }
  function rowsOn() { var sl = slide(); return sl ? [].slice.call(sl.querySelectorAll('tr[data-keys]')).filter(function (r) { return ps.rows.some(function (k) { return ('|' + r.getAttribute('data-keys') + '|').indexOf('|' + k + '|') >= 0; }); }) : []; }
  function paintHL() {
    var sl = slide(); if (!sl) return;
    [].forEach.call(sl.querySelectorAll('[data-pil]'), function (el) { el.classList.toggle('hl', !!ps.pil && el.getAttribute('data-pil') === ps.pil); });
    [].forEach.call(sl.querySelectorAll('tr[data-keys="total-premium"] td:last-child'), function (el) { el.classList.toggle('hl', ps.pil === 'prem'); });          // Studio 3.3 (item 6): the Premium button also lights every quote's Monthly premium bar, with no change to the quote table's markup (Paul's hard rule)
    var on = rowsOn();
    [].forEach.call(sl.querySelectorAll('tr[data-keys]'), function (r) { r.classList.toggle('on', on.indexOf(r) >= 0); });
    [].forEach.call(sl.querySelectorAll('.pbtn'), function (bt) { bt.classList.toggle('on', bt.getAttribute('data-p') === ps.pil); });
  }
  /* Studio 3.5.2 (item 6): the key points stopped showing on the pages built from the standard table (Personal risk policies with every policy's lines, Needs & shortfall, Servicing quotes):
     the page's own block was not a quote block and no single policy was open, so no insurer was known and the panel stayed closed. Now the table that was clicked (a line, or the last table clicked)
     decides; with no click yet the first BrightRock table on the slide, else the first table. */
  function ofDrawn(d) { var it = d && d.item; return it && it.insurer ? { insurer: it.insurer, product: it.productName || it.product || '', quote: d.quote ? it : null, src: it } : null; }
  function context() {
    var b = tabBlock(); if (!b) return null;
    if (b.kind === 'quotes') { var q = currentQuote(b); if (q) return { insurer: q.insurer, product: q.productName || '', quote: q }; }
    if (b.id === 'policies' && ps.pol != null) { var e = calc.policies(state())[ps.pol]; if (e) return { insurer: e.item.insurer, product: e.item.product, src: e.item }; }
    if (ps.at != null && ofDrawn(drawn[ps.at])) return ofDrawn(drawn[ps.at]);
    var br = drawn.filter(function (d) { return ofDrawn(d) && /bright/i.test(d.item.insurer); })[0] || drawn.filter(ofDrawn)[0];
    return ofDrawn(br);
  }
  /* The key points of what is highlighted, for this insurer, as small cards that slide in on the right one after another (Severe illness in two sections with blue banners; ACI is one card built from the quote).
     Until the checked library is found, BrightRock quotes show placeholder cards in the same layout. Nothing shows when no card fits; the switch (Key points: on / off) hides the whole column. */
  function paintPanel() {
    var pn = $('#pPanel'); if (!pn) return;
    var on = panelOn(), main = $('#pMain'), was = main.classList.contains('haspanel');
    main.classList.toggle('haspanel', on); pn.hidden = !on;
    if (on !== was) fit();
    if (!on) { pn.innerHTML = ''; return; }
    var ctx = context(), rows = rowsOn(), extra = [], labels = [];
    rows.forEach(function (r) { (r.getAttribute('data-ben') || '').split(',').filter(Boolean).forEach(function (k) { extra.push(k); }); if (r.getAttribute('data-label')) labels.push(r.getAttribute('data-label')); });
    var res = ps.pil || rows.length ? P.keyCards({ kp: kp, insurer: ctx.insurer, product: ctx.product, pil: ps.pil, extra: extra, quote: ctx.quote || ctx.src }) : { sections: [], total: 0 };
    if (!res.total) { pn.innerHTML = '<div class="khint">' + (ps.pil || rows.length ? 'No key points for this yet.' : 'Click a column heading or a line to see its key points here.') + '</div>'; return; }
    var pl = (BUTTONS.filter(function (p) { return p[0] === ps.pil; })[0] || [0, ''])[1], what = [labels[0], pl].filter(Boolean).join('  \u00b7  '), n = 0;
    pn.innerHTML = '<div class="kwrap"><div class="kwhat">' + esc(what) + '<small>' + esc(calc.tradeName(ctx.insurer)) + '</small></div>' + res.sections.map(function (sec) {
      return (sec.label ? '<div class="ksec">' + esc(sec.label) + '</div>' : '') + sec.cards.map(function (c) { return '<div class="kcard' + (c.placeholder ? ' ph' : '') + '" style="--i:' + (n++) + '"><p>' + esc(c.text) + '</p><small>Source: ' + esc(c.source) + '</small></div>'; }).join('');
    }).join('') + '</div>';
    void pn.offsetWidth; [].forEach.call(pn.querySelectorAll('.kcard'), function (c) { c.classList.add('in'); });
    fitPanel();
  }
  /* The column never scrolls: a long list of cards is drawn a little smaller instead. */
  function fitPanel() {
    var pn = $('#pPanel'), w = pn && pn.querySelector('.kwrap'); if (!w) return;
    w.style.zoom = ''; var h = w.offsetHeight, avail = pn.clientHeight - 34, k = h > avail && avail > 0 ? Math.max(0.55, avail / h) : 1;
    if (k < 1) w.style.zoom = k;
  }
  /* The switch: Key points on / off. Off: the cards slide away, then the column closes and the page grows to fill the screen. */
  function setKeys(on) {
    on = !!on; if (on === ps.keys) return;
    ps.keys = on; [].forEach.call(document.querySelectorAll('#pres .pswitch'), function (b) { b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.querySelector('.st').textContent = 'Key points: ' + (on ? 'on' : 'off'); });
    if (on) { paintPanel(); return; }
    [].forEach.call(document.querySelectorAll('#pPanel .kcard'), function (c) { c.classList.remove('in'); c.classList.add('out'); });
    setTimeout(function () { if (!ps.keys) paintPanel(); }, 380);
  }
  function kpText() { return kpNote || (kp ? 'Key points ready \u00b7 ' + kp.points.length + (kp.tooLong || kp.noSource ? ' (' + ((kp.tooLong || 0) + (kp.noSource || 0)) + ' left out: too long or no source)' : '') : 'No key points file found \u00b7 placeholder cards shown'); }
  function paintState() { var el = $('#pKpState'); if (el) { el.textContent = kpText(); el.classList.toggle('none', !kp); el.hidden = true; } }          // Studio 3.1 fault 12: the state is kept for the adviser's own checks but never shown to the client

  /* ---------- the key-points library: found by the page itself, kept in this browser ---------- */
  function loadKeyPoints(text, name, from) {
    var r = P.parseKeyPoints(text);
    if (!r.ok) { kpNote = r.error; paintState(); return r; }
    kpNote = ''; saveKP({ file: name || P.KP_FILE, from: from || '', loaded: schema.todayDMY(), points: r.points, total: r.total, dropped: r.dropped, tooLong: r.tooLong, noSource: r.noSource });
    if (root) { paintPanel(); paintState(); } return r;
  }
  /* Looks for wr-keypoints.json at the top of a connected folder (New Business, then Client Files). Where the browser has to ask for a folder's permission (a click is behind it) is only when nothing is kept in this browser yet. */
  async function refreshKeyPoints(ask) {
    var got = null;
    try { got = FF.foldersUI && FF.foldersUI.rootFile ? await FF.foldersUI.rootFile(P.KP_FILE, !!ask) : null; } catch (e) { got = null; }
    if (got) loadKeyPoints(got.text, P.KP_FILE, got.from);
    else if (!kp && root) paintState();
    return !!got;
  }

  /* ---------- moving ---------- */
  /* Round 2.9: the Studio block a slide shows (Your last needs analysis is the FNA block, shown as it is). */
  function tabBlock() { if (ps.tab === 'needs') { var fs = calc.fnaShown(state()); if (fs && !fs.last) return schema.blocksById[schema.blockOfQuote[fs.quote.kind]]; } return schema.blocksById[ps.tab] || { id: ps.tab, title: ps.tab }; }          /* Studio 3.8 (item 9): an FNA of this review on Needs & shortfall is a quote: its sub-tabs work there */
  function go(tab, qi, pol) {
    if (tab === 'shortfall' || ((tab === 'fna' || tab === 'lastfna') && !P.blockOn(state(), 'fna'))) { if (tab === 'shortfall') ps.sub = 'sf'; tab = 'needs'; }          // Studio 3.0: the last FNA and the shortfall are on Needs & shortfall
    if (!schema.blocksById[tab] && tab !== 'map' && !VIEWS[tab]) return;
    if (tab !== 'map' && !P.blockOn(state(), tab)) return;                                         // a page with nothing to show cannot be opened (its tab is greyed)
    if (tab === ps.tab && qi === undefined && pol === undefined) return;
    var same = tab === ps.tab;
    ps.tab = tab; ps.qi = qi !== undefined ? qi : (same ? ps.qi : 0); ps.pol = pol !== undefined ? pol : (same ? ps.pol : null); ps.sub = 'quote'; ps.pil = null; ps.rows = [];
    render();
  }
  function setSub(sub) {
    var b = tabBlock();
    if (b && b.id === 'policies' && ps.pol != null && (sub === 'cmp' || sub === 'quote')) { var pe = calc.policies(state())[ps.pol]; if (!pe || (sub === 'cmp' && !cmpView(pe.item))) return false; ps.sub = sub; ps.pil = null; ps.rows = []; render(); return true; }          // Studio 3.9.1: a policy's pay-out sub-tab
    if (!b || b.kind !== 'quotes') return false;
    var q = currentQuote(b); if (!q || (sub === 'cmp' && !(q.cmp || q.cmpFile || calc.cmpApplies(q)))) return false;          // Studio 3.5: the tab opens to say the guide is not on file too
    ps.sub = sub; ps.pil = null; ps.rows = []; render(); return true;
  }
  function setPil(p, toggle) {
    var sl = slide(); if (!sl || (!sl.querySelector('[data-pil="' + p + '"]') && !(p === 'prem' && sl.querySelector('tr[data-keys="total-premium"]')))) return false;
    ps.pil = toggle && ps.pil === p ? null : p; paintHL(); paintPanel(); return true;
  }
  function setRows(keys, toggle) {
    ps.rows = toggle && ps.rows.length === keys.length && ps.rows[0] === keys[0] ? [] : keys;
    if (ps.rows.length && !rowsOn().length) { ps.rows = []; return false; }
    paintHL(); paintPanel(); return true;
  }
  function applyMoves(moves) {
    moves.forEach(function (m) {
      if (m.clear) { ps.pil = null; ps.rows = []; paintHL(); paintPanel(); }
      else if (m.step) { var ord = P.shownOrder(state()), i = ord.indexOf(ps.tab) + m.step; if (i >= 0 && i < ord.length) go(ord[i]); }
      else if (m.tab) go(m.tab, m.qi, m.pol);
      else if (m.sub) setSub(m.sub);
      else if (m.pil) setPil(m.pil, false);
      else if (m.line) setRows([m.line], false);
    });
  }

  /* ---------- the screen's chrome and the clicks ---------- */
  function build() {
    root = document.createElement('div'); root.className = 'pres'; root.id = 'pres'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Presentation');
    root.innerHTML = '<div class="pbar"><img class="plogo" src="assets/logo.png" alt="Wealth Revolution"><div class="pwho" id="pWho"></div><span class="sp"></span><span class="pkstate" id="pKpState"></span>' +
      '<button type="button" class="pb" id="pBtnFull" title="Fill the whole screen with the Presentation: the client sees no Chrome tabs, address bar or bookmarks">Full screen</button>' +
      '<button type="button" class="pb" id="pBtnClose" title="Back to the overview (Esc)">Close &#10005;</button></div><div class="ptabs" id="pTabs"></div>' +
      '<div class="pmain" id="pMain"><div class="pstage" id="pStage"><div class="pslide" id="pSlide"></div></div><aside class="ppanel" id="pPanel" hidden></aside></div>';
    document.body.appendChild(root);
    root.addEventListener('click', function (ev) {
      var vw = ev.target.closest('[data-vw]');                                                       // a View button: the document opens inside the page (a click on it never opens the row behind it)
      if (vw) { ev.preventDefault(); ev.stopPropagation(); if (OV.view) OV.view.open(vw.getAttribute('data-vw'), vw, 'pres'); return; }
      var tr = ev.target.closest('tr[data-keys]'), el = ev.target.closest('[data-act]'), hd = ev.target.closest('th[data-pil]'), act = el && el.getAttribute('data-act');
      var ptw = ev.target.closest('.ptw[data-std]'); if (ptw) ps.at = +ptw.getAttribute('data-std');          // Studio 3.5.2 (item 6): the table clicked decides whose key points show
      if (ev.target.closest('#pBtnClose')) { close(); return; }
      if (ev.target.closest('#pBtnFull')) { toggleFs(); return; }
      if (!act && hd) { setPil(hd.getAttribute('data-pil'), true); return; }
      if (!act && !tr) return;
      if (act === 'tab') { var tb = P.firstBlock(state(), el.getAttribute('data-tab')); if (tb) go(tb); }
      else if (act === 'blk') go(el.getAttribute('data-b'));
      else if (act === 'svgo') go(el.getAttribute('data-b'), +el.getAttribute('data-i'));          // Studio 3.9.2
      else if (act === 'keys') setKeys(!ps.keys);
      else if (act === 'q') { ps.qi = +el.getAttribute('data-i'); ps.sub = 'quote'; ps.pil = null; ps.rows = []; render(); }
      else if (act === 'sub') setSub(el.getAttribute('data-s'));
      else if (act === 'nsub') { ps.sub = el.getAttribute('data-s'); ps.pil = null; ps.rows = []; render(); }
      else if (act === 'tview') { openTerms(el.getAttribute('data-k')); }          // Studio 3.9.1
      else if (act === 'tsee') { var tk = el.getAttribute('data-k'); ps.termsOpen = ps.termsOpen || {}; ps.termsOpen[tk] = !ps.termsOpen[tk]; render(); }
      else if (act === 'exw') { var xk = el.getAttribute('data-k'); ps.exShut[xk] = !ps.exShut[xk]; render(); }
      else if (act === 'pil') setPil(el.getAttribute('data-p'), true);
      else if (act === 'pol') go('policies', undefined, +el.getAttribute('data-i'));
      else if (act === 'psub') { ps.sub = el.getAttribute('data-s'); ps.pil = null; ps.rows = []; render(); }          // Studio 3.9.1: a policy's sub-tabs
      else if (act === 'pcmp') { go('policies', undefined, +el.getAttribute('data-i')); ps.sub = 'cmp'; render(); }
      else if (act === 'polall') { ps.pol = null; ps.pil = null; ps.rows = []; render(); }
      else if (tr) { var keys = tr.getAttribute('data-keys').split('|'); setRows([keys[keys.length - 1]], true); }
    });
    window.addEventListener('resize', function () { if (open) fit(); });
    document.addEventListener('ov-view-painted', function () { if (open) fit(); });          // Studio 3.9.2: the View buttons' labels can change after the slide was sized
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (n) { document.addEventListener(n, onFs); });
    document.addEventListener('keydown', function (ev) {
      if (!open) return;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        if (fsEl()) exitFs();                                                                            // the first Esc leaves full screen (the browser usually does it before the page hears the key)
        else if (Date.now() - fsOff > 400) close();                                                      // the next one closes; an Esc that has just left full screen is not counted twice
      }
      else if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); applyMoves([{ step: ev.key === 'ArrowRight' ? 1 : -1 }]); }
    });
  }
  /* ---------- full screen (Paul presents in Microsoft Teams and does not want the client to see Chrome's tabs, address bar or bookmarks) ---------- */
  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function canFs() { return !!(root && (root.requestFullscreen || root.webkitRequestFullscreen)); }
  function enterFs() {                                                                                  // must run inside the click that asked for it
    if (!canFs() || fsEl()) return Promise.resolve(false);
    try { var r = root.requestFullscreen ? root.requestFullscreen() : root.webkitRequestFullscreen(); return Promise.resolve(r).then(function () { return true; }, function () { return false; }); } catch (e) { return Promise.resolve(false); }
  }
  function exitFs() {
    if (!fsEl()) return Promise.resolve(false);
    try { var r = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen(); return Promise.resolve(r).then(function () { return true; }, function () { return false; }); } catch (e) { return Promise.resolve(false); }
  }
  function toggleFs() { return fsEl() ? exitFs() : enterFs(); }
  function paintFs() {
    var b = $('#pBtnFull'); if (!b) return;
    var on = fsEl() === root;
    b.textContent = on ? 'Exit full screen' : 'Full screen'; b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.title = on ? 'Leave full screen (Esc)' : 'Fill the whole screen with the Presentation: the client sees no Chrome tabs, address bar or bookmarks';
    b.hidden = !canFs();
  }
  function onFs() { paintFs(); if (!fsEl()) fsOff = Date.now(); setTimeout(function () { if (open) fit(); }, 60); }
  function openPres(wantFull) {
    if (!root) { kp = loadKP(); build(); }
    if (open) return;
    open = true; prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; root.hidden = false;
    ps = { tab: 'map', qi: 0, sub: 'quote', pil: null, rows: [], pol: null, keys: true, exShut: {} };
    render(); setTimeout(fit, 30); paintFs();
    if (OV.view && OV.view.warm) OV.view.warm();                                                          // a click opened this: the client's files are listed (no question to Chrome) so a button that cannot open its file is not shown
    if (wantFull === true) enterFs();                                                                   // "Present full screen": this click is what lets the browser do it
    refreshKeyPoints(!kp);                                                                          // the click that opened this is what lets the browser ask, and only when nothing is kept yet
  }
  function close() {
    if (!open) return;
    exitFs(); open = false; root.hidden = true; document.body.style.overflow = prevOverflow;
  }
  var btn = $('#btnPresent'); if (btn) btn.addEventListener('click', function () { openPres(); });
  var btnFull = $('#btnPresentFull'); if (btnFull) btnFull.addEventListener('click', function () { openPres(true); });
  OV.present = { open: openPres, close: close, enterFullScreen: enterFs, exitFullScreen: exitFs, toggleFullScreen: toggleFs, get isFullScreen() { return !!fsEl() && fsEl() === root; }, get isOpen() { return open; }, get ps() { return ps; }, applyMoves: applyMoves, go: go, setKeys: setKeys, loadKeyPoints: loadKeyPoints, refreshKeyPoints: refreshKeyPoints, get keyPoints() { return kp; }, kpText: kpText, render: render };
})();
