/* The Client Overview Studio's Presentation, the screen: a full-screen, read-only view of what the PDF sent to the client holds (the figures come from ov-calc.js, the same code), for the meeting.
   Design approved by Paul on 22 November: a white page, a top bar (logo, client, "Client Overview · Presentation · date"), nine pill tabs (a tab with nothing to show is greyed), an Overview page of cards with ONE factual
   sentence each (js/ov-pres.js, the wording table), quote tables like the PDF (grid lines, totals, the blue premium bar), pills that highlight a column and a Key points on / off switch, key points as small cards that
   slide in on the right (private library found by the page itself; placeholders until then), Severe illness in two sections. There is NO voice. It never scrolls (a page is drawn at one width and scaled to fit) and it
   never changes the overview. Nothing for Sitamah and Paul only is shown: no checks, no amber statuses, no income figure. */
(function () {
  var FF = window.FF, OV = window.OV, schema = OV.schema, calc = OV.calc, P = OV.pres;
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var KP_KEY = 'wr-keypoints', SLIDE_W = 1240, KP_W = 316;
  var drawn = [];
  var ps = { tab: 'map', qi: 0, sub: 'quote', pol: null, pil: null, rows: [], keys: false, exShut: {}, svm: null };          /* Studio 3.10.49 (retest fault 1): Key points start OFF */
  var root = null, open = false, kp = null, kpNote = '', prevOverflow = '', fsOff = 0;

  function state() { return OV.app.state; }
  /* The View buttons (0.95): the same button as the entry screen's, larger; one that cannot open its file is hidden here (nothing greyed in front of a client). */
  function vp(path) { var h = OV.view && path ? OV.view.button(state(), path, 'pres') : ''; return h || nolink(); }          /* Studio 3.9.2 (item 6): never no button */
  function nolink() { return '<button type="button" class="dvbtn dvp nolinkdoc" disabled title="Document not linked">' + (OV.view && OV.view.NOT_LINKED || 'Document not linked') + '</button>'; }
  /* Studio 4.0 (Paul's GO 04/12 14:50, corrected 14:54): the Application button beside View quote, only on a NEW quote pending or accepted; it opens the real application over the Presentation (OV.app.openApplication) */
  function apb(path) { var x = path && String(path).split('.').reduce(function (o, k) { return o ? o[k] : undefined; }, state()); return x && calc.appFor(state(), x) ? '<button type="button" class="pchip appbtn" data-act="appq" data-p="' + esc(path) + '"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M9 14h6M9 18h4"/></svg>Application</button>' : ''; }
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
  function poiP(v, poi) { if (v === 'N/A' || v === calc.NOT_ON_FILE) return '<span class="na' + (v === 'N/A' ? '' : ' notdoc') + '">' + v + '</span>'; return poi && !(calc.isNum(v) && v > 0) ? '<span class="na notdoc">POI needed</span>' : PMP(v) + (poi ? '<small>POI needed</small>' : ''); }          // Studio 3.1: the same as the Studio and the PDF
  function PM(v) { return calc.isNum(v) ? '<span class="a pmv">' + calc.fmtR(v) + '</span> <small class="pm">p.m.</small>' : A(v); }          /* Studio 3.10 (item 6): the figure and its p.m. are kept on one line by present.css (td:has(> .pmv)), so the quote table's markup is unchanged (the golden) */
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
  /* Studio 3.10.16 (item 4, Paul's GO 11/12 11:01): the tab the page is drawn under (Needs & shortfall shows a servicing FNA's block, whose own tab is Servicing quotes) */
  function curTab() { var id = ps.tab === 'needs' ? 'needs' : ps.tab === 'retire' ? 'retirement' : P.TAB_OF[ps.tab]; return P.TABS.filter(function (t) { return t.id === id; })[0] || null; }
  function head(b, right) { var t = curTab(), sv = t ? t.id === 'servicing' : P.TAB_OF[b.id] === 'servicing';          /* Studio 3.9.2 (Paul: never "change"): every servicing page is headed "Servicing quotes", as its tab, with the servicing icon */
    /* Studio 3.10.16 (item 4): a page is headed with its TAB's label (Needs & shortfall, never "Servicing quotes" for the servicing FNA shown there; Your risk policy); a tab that holds several pages, each with its own button
       (New policy quotes, Investments & goals), keeps each page's own name over those buttons; the Business page keeps the business's name after the label ("Business: <name>", nothing removed, rule 17) */
    var title = sv ? 'Servicing quotes' : t && (t.blocks.length === 1 || t.id === 'needs') ? (b.id === 'business' && b.title && b.title !== 'Your business' ? t.l + ': ' + b.title : P.tabLabel(state(), t)) : b.title, icon = sv ? 'policies' : t && t.id === 'needs' && !IC[b.id] ? 'fna' : b.id;
    return '<div class="phead"><span class="pico">' + ico(icon) + '</span><h2 class="ptitle">' + esc(title) + '</h2>' + blockChips(b) + '<span class="sp"></span>' + (right || '') + '</div>'; }
  function empty(text) { return '<p class="pempty">' + esc(text) + '</p>'; }
  function note(text) { return '<p class="pnote">' + esc(text) + '</p>'; }
  function ageText(age) { return age ? '\nAge ' + age : ''; }
  var PILL_ROW = [['life', 'Life cover'], ['sev', 'Severe illness'], ['lsd', 'Lump sum disability'], ['ip', 'Income protector']];
  var BUTTONS = PILL_ROW.concat([['wait', 'Waiting period'], ['aci', 'ACI'], ['abi', 'ABI'], ['prem', 'Premium']]);          // Studio 3.3 (item 6): the Premium button highlights the Premium column and every Monthly premium row
  function pillBtns() { return BUTTONS.map(function (p) { return '<button type="button" class="pbtn" data-act="pil" data-p="' + p[0] + '">' + ico(p[0]) + '<span>' + p[1] + '</span></button>'; }).join(''); }
  function keySwitch() { return '<button type="button" class="pswitch' + (ps.keys ? ' on' : '') + '" data-act="keys" role="switch" aria-checked="' + ps.keys + '"><span class="sw"></span><span class="st">Key points: ' + (ps.keys ? 'on' : 'off') + '</span></button>'; }
  /* The pills; the Key points switch only where key points can show (a quote, a policy's lines). */
  function hb() { return '<span class="pbtns2">' + pillBtns() + '</span>'; }          /* Studio 3.10.49 (retest fault 1): the Key points switch sits in the top bar, on every page */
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
    return th(h.need, '', 'l') + th(h.term, '', 'l') + rf(th(h.life, 'life'), 'life') + rf(th(h.sev, 'sev'), 'sev') + rf(th(h.lsd + ag, 'lsd'), 'lsd') + rf(th(h.ip + ag, 'ip'), 'ip') + (calc.stdTable(c, state()).retrCol ? th(calc.RETR_LABEL, 'retr') : '') + th(h.wait, 'wait') + th(h.aci, 'aci') + th(h.abi, 'abi') + th(h.prem, '', 'prem');
  }
  function linesTable(c, isPolicy, age) {
    var T = calc.stdTable(c, state()), n = T.rows.length;
    var body = T.rows.map(function (r, k) {
      var l = r.line;
      var pill = function (pid) {
        var cell = r.cells[pid]; if (cell.na) return td('<span class="na">N/A</span>', '', pid);
        if (pid === 'ip') return td(PM(cell.monthly) + (cell.bname ? '<small class="bname">' + esc(cell.bname) + '</small>' : '') + (cell.instalment ? (cell.cede && cell.cede.done ? '<small class="red ipced">Instalment Protector</small>' + (OV.view && OV.view.link ? OV.view.link(state(), idxOf('policies', 'items', c) + '.cessions.' + cell.cede.at, '<small class="ipced ok">\u2713 ' + esc(cell.cede.text) + '</small>', 'pres') : '<small class="ipced ok">\u2713 ' + esc(cell.cede.text) + '</small>') : '<small class="red ipced">Instalment Protector, ' + esc(cell.cede ? cell.cede.text.replace(/^To/, 'to') : 'to be ceded to the bank') + '</small>') : '') + (cell.xben ? cell.xben.map(function (t) { return '<small class="xbenip">' + esc(t) + '</small>'; }).join('') : ''), '', 'ip');          /* Studio 3.10.5 (item 4) */
        var hasM = 'monthly' in cell;
        if (!calc.isNum(cell.lump) && !calc.isNum(cell.monthly) && cell.lump !== calc.NOT_ON_DOC && cell.monthly !== calc.NO_INFO) return td('<span class="none">&ndash;</span>', '', pid);
        return td(A(cell.lump) + (cell.bname ? '<small class="bname">' + esc(cell.bname) + '</small>' : '') + (cell.xben ? cell.xben.map(function (t) { return '<small class="xbenip parts">' + esc(t) + '</small>'; }).join('') : '') + (hasM ? (cell.monthly === 'N/A' ? '<span class="na">N/A</span>' : A(cell.monthly, 'red')) + (r.mneed && pid === 'life' ? '<small class="need">' + esc(r.mlabel) + '</small>' : '<small>' + esc(r.mneed ? 'Income portion p.m.' : r.mlabel) + '</small>') : ''), '', pid);
      };
      var sp = T.pol && r.other;          /* Studio 3.10.8: the other life's row of a joint policy is greyed and never counted */
      return '<tr data-keys="' + esc(P.lineKeys(l).join('|')) + '" data-ben="' + esc(P.lineBenefits(l).join(',')) + '" data-label="' + esc(lineLabel(l)) + '"' + (sp ? ' class="spouse"' : '') + '>' +
        td('<b>' + esc(r.need) + '</b>' + (sp ? '<small class="spnote">Joint life - not counted in ' + esc(T.client || 'the client') + '\'s totals</small>' : T.pol && calc.isJoint(c) ? '<small class="selfnote">Joint life - counted for ' + esc(T.client || 'the client') + '</small>' : '') + (r.sub ? '<small>' + esc(r.sub) + '</small>' : '') + (r.bankNA ? '<small class="amb banknk">Bank not known</small>' : '') + (r.payNote ? '<small class="red paynote">' + esc(r.payNote) + '</small>' : '') +          /* Studio 3.7 (item 5) */ (r.chip ? '<small class="cov">' + esc(r.chip) + '</small>' : ''), 'l') + td(r.termNA ? '<span class="na">N/A</span>' : esc(r.term), 'l term') +
        pill('life') + pill('sev') + pill('lsd') + pill('ip') + (T.retrCol ? td(calc.isNum(r.retr) ? PM(r.retr) : '<span class="na">N/A</span>', '', 'retr') : '') + td(r.wait.na ? '<span class="na">N/A</span>' : esc(r.wait.v || '-'), '', 'wait') +
        (k === 0 ? td(T.aci ? '<span class="a aci" title="' + esc(T.aci) + '">' + esc(T.aci) + '</span>' : '<span class="na notdoc">' + calc.NOT_ON_DOC + '</span>', 'mid', 'aci', ' rowspan="' + n + '"') : '') +
        td(r.abi.na ? '<span class="na">N/A</span>' : calc.isAbiWord(r.abi.v) ? '<span class="a abiw">' + esc(r.abi.v) + '</span>' : PC(r.abi.v), '', 'abi') +          /* Studio 3.10.18 (item q) */
        (k === 0 ? td(AP(T.premium) + (T.premiumLabel ? '<small class="jprem">' + esc(T.premiumLabel) + '</small>' : '') + (T.premiumOther ? '<small class="jprem">' + esc(T.premiumOther) + '</small>' : ''), 'mid', 'prem', ' rowspan="' + n + '"') : '') + '</tr>';
    }).join('');
    if (T.ownerRow) body += '<tr class="spouse owner" data-keys="owner"><td class="l"><b>' + esc(T.ownerRow.name) + '</b><small class="spnote">' + esc(T.ownerRow.note) + '</small></td><td class="c" colspan="' + ((T.ncol || 10) - 2) + '"><span class="na">' + esc(T.ownerRow.cell) + '</span></td>' + td('<small class="jprem">' + esc(T.premiumLabel) + '</small>', '', 'prem') + '</tr>';          /* Studio 3.10.9 (item 8) */
    if (n || !isPolicy) {          // Studio 3.1 (spec 0.1, 4.4): every table has the same totals rows (no totals of nothing)
      var cv = T.totals[0], iv = T.totals[1], rc = function () { return ''; }, rf = c.terms && !isPolicy ? ['life', 'sev', 'lsd', 'ip'].map(function (pid) { return calc.refsTotal(c, pid).map(refSmall).join(''); }) : [];
      var polP = isPolicy && T.pol, tail = '<td></td>' + td('', '', 'aci') + td('', '', 'abi') + td('', '', 'prem'), ptail = polP ? '<td></td>' + td('', '', 'aci') + td('', '', 'abi') + td(T.ownerRow ? '<small class="jprem">' + esc(T.premiumLabel) + '</small>' : AP(T.premium), '', 'prem') : tail, N = T.ncol || 10, rq = function (v) { return T.retrCol ? td(v, '', 'retr') : ''; };          /* Studio 3.10.8 */
      body += (rf.some(Boolean) ? '<tr class="tot refs" data-keys="total-refs"><td class="l" colspan="2">Loadings and exclusions</td>' + td(rf[0], '', 'life') + td(rf[1], '', 'sev') + td(rf[2], '', 'lsd') + td(rf[3], '', 'ip') + rq('') + tail + '</tr>' : '') +
        (T.show.covers ? '<tr class="tot' + (T.pol ? ' ptotal' : '') + '" data-keys="total-lump"><td class="l" colspan="2">' + esc(cv.label) + '</td>' + td(A(cv.life), '', 'life') + td(A(cv.sev), '', 'sev') + td(A(cv.lsd), '', 'lsd') + td(PM(cv.ip), '', 'ip') + rq(PM(cv.retr)) + ptail + '</tr>' : '') +          /* Studio 3.10.9 (the mock-up): a policy's premium in its Policy total row */
        (T.show.income ? '<tr class="tot" data-keys="total-ip"><td class="l" colspan="2">' + esc(iv.label) + '</td>' + td(PM(iv.life), rc('life'), 'life') + td('<span class="na">N/A</span>', '', 'sev') + td(PM(iv.lsd), rc('lsd'), 'lsd') + td(PM(iv.ip), rc('ip'), 'ip') + rq('') + tail + '</tr>' : '') +
        /* Studio 3.10.20 (Paul's answer A, 11/12 16:51): the FNA balance sentence and its red marking are on the Studio only, never here */
        (T.extras ? '<tr class="xben" data-keys="total-extras"><td class="l" colspan="' + N + '"><small>' + esc(T.extras) + '</small></td></tr>' : '') +          /* Studio 3.10.3 (item 6) */
        (T.premNote ? '<tr class="xben" data-keys="total-premium"><td class="l" colspan="' + N + '"><small class="pnote">' + esc(T.premNote) + '</small></td></tr>' : '') +          /* Studio 3.10.10 (rows 4, 7) */
        (T.own && T.own.length ? '<tr class="xben ownrow" data-keys="total-own"><td class="l" colspan="' + N + '"><span class="ownlbl">' + esc(T.ownLabel) + '</span>' + T.own.map(function (o) { return '<span class="ownchip">' + esc(o.client || o.text) + '</span>'; }).join('') + '</td></tr>' : '') +          /* Studio 3.10.10 (row 6) */
        (polP ? (T.feeNote ? '<tr class="xben" data-keys="total-premium"><td class="l" colspan="' + N + '"><small class="feeln">' + esc(T.feeNote.replace(/ \(not printed.*$/, '')) + '</small></td></tr>' : '') : '<tr class="prem" data-keys="total-premium"><td class="l" colspan="' + (N - 1) + '">Monthly premium' + (T.feeNote ? ' <small class="feeln">' + esc(T.feeNote.replace(/ \(not printed.*$/, '')) + '</small>' : '') + '</td>' + td(AP(T.premium), '', 'prem') + '</tr>');
    }
    drawn.push({ item: c, quote: !isPolicy });          /* Studio 3.5.2 (item 6): every standard table on a slide says whose it is, so the key points know the insurer, the product and the quote on every page */
    return tbl(T.retrCol ? POL_W : T.pol ? POLNR_W : STD_W, stdHeadP(c, age, isPolicy), body, 'lines std' + (isPolicy ? ' pgrid' : '')).replace('<div class="ptw">', '<div class="ptw" data-uni="table" data-std="' + (drawn.length - 1) + '">');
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
      (T.exclusions.length ? '<h3>Exclusions</h3>' + T.exclusions.map(function (e) { return '<div class="tvex"><p class="tvh"><b class="redno">' + esc(e.label) + '</b> ' + esc([e.type, e.benefit].filter(Boolean).join(' · ')) + '</p><p class="tvw">' + esc(e.what) + '</p></div>'; }).join('') : '') +
      (function () { var rs = calc.reasonShown(T.reason, true); return rs ? '<h3>Reason</h3><p class="uwreason tvreason">' + esc(String(rs.text).trim()) + (rs.src && calc.reasonSrcWords(rs) ? ' <small>(' + esc(calc.reasonSrcWords(rs)) + ')</small>' : '') + '</p>' : ''; })() + '</div>';          /* Studio 3.10.41: the reason for the loadings, once Paul ticked it */
    tvEl.addEventListener('click', function (e) { if (e.target === tvEl || e.target.closest('[data-tvclose]')) closeTerms(); });
    (document.fullscreenElement || document.getElementById('pres') || document.body).appendChild(tvEl);
  }
  window.addEventListener('keydown', function (e) { if (tvEl && e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); closeTerms(); } }, true);

  var POLNR_W = STD_W;          /* Studio 3.10.13 (item 2): an all-BrightRock policies table has no Retrenchment protector column: the quote tables' ten columns exactly (Paul's uniformity rule) */
  var POL_W = [12, 8, 12, 10, 12, 10, 10, 8, 5, 5, 8];          /* Studio 3.10.12 (Paul, golden proposal: the Retrenchment protector heading never bleeds into Waiting period): its column wider */          /* Studio 3.10.9: the same shares as the Studio card grid */          /* Studio 3.10.8 (Paul's approved mock-up): a policy's table has the Retrenchment column */

  /* ---------- a quote: its tabs ---------- */
  var KIND = { fna: 'FNA', shortfall: 'Shortfall quote', reduced: 'Reduced quote', comparative: 'Comparative quote', svfna: 'Servicing FNA quote', svshortfall: 'Servicing shortfall quote', svreduced: 'Servicing reduced quote', svincrease: 'Straight increase', svreduction: 'Straight reduction' };
  /* Studio 3.9.1 (Paul 15:16, 15:17): ONE way to present a policy and a quote. The rates in RED beside the number (as printed, else the Fact Find's, marked), the same detail line (rates, disability age, ACI, monthly premium), the same
     Instalment Protector note; every element carries data-uni so the uniformity test can compare a policy, a servicing quote and a new quote. */
  function ratesTag(x) { var r = calc.ratesOf(state(), x); return r ? '<span class="rates red" data-uni="rates">' + esc(r.label) + '</span>' : ''; }
  function detLine(x) {
    var r = calc.ratesOf(state(), x), det = [r ? 'Rates: ' + r.label : '', calc.fmtAci(x) ? 'ACI ' + calc.fmtAci(x) : '', calc.isNum(x.premium) ? 'Monthly premium ' + calc.fmtPrem(x.premium) : ''].filter(Boolean);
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
  /* Studio 3.9.4 (Paul 05/12, item 1a): a quote's status badge is a button in the Presentation: it opens the Studio's own status list; a choice applies at once (every slide and the Studio redraw) and the overview is saved in place.
     The Presentation changes nothing else (the Fact Find panel is the one other thing it writes). */
  function stBadge(qid, cls, text) { return '<button type="button" class="badge stbtn ' + esc(cls) + '" data-act="stmenu" data-q="' + esc(qid) + '" aria-haspopup="menu" title="Change the status of this quote">' + esc(text) + ' <span class="stcaret" aria-hidden="true">&#9662;</span></button>'; }
  var st = { menu: null, msg: '', warn: false, undo: null, timer: null };
  function stMenuOpen(btn) {
    var q = OV.store.findQuote(state(), btn.getAttribute('data-q')); if (!q) return;
    var m = document.getElementById('pStMenu'), cur = calc.statusChoice(q), list = calc.STATUS_CHOICES.filter(function (c) { return !q.counterOf || c.id === 'pending' || c.id === 'accepted' || c.id === 'notaccepted'; });
    m.innerHTML = list.map(function (c) { return '<button type="button" role="menuitemradio" aria-checked="' + (c.id === cur) + '" class="stopt' + (c.id === cur ? ' on' : '') + '" data-act="stset" data-q="' + esc(q.id) + '" data-v="' + esc(c.id) + '">' + esc(q.counterOf && c.id === 'accepted' ? 'Accepted' : c.l) + '</button>'; }).join('');
    var r = btn.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 300)) + 'px'; m.style.top = (r.bottom + 4) + 'px'; m.hidden = false; st.menu = q.id;
  }
  function stMenuClose() { var m = document.getElementById('pStMenu'); if (m) { m.hidden = true; m.innerHTML = ''; } st.menu = null; }
  function stSay(msg, warn, undo) {
    var t = document.getElementById('pStMsg'); if (!t) return; clearTimeout(st.timer); st.undo = undo || null;
    t.innerHTML = msg ? '<span>' + esc(msg) + '</span>' + (undo ? '<button type="button" class="pb" data-act="stundo">Undo</button>' : '') : ''; t.className = 'pstmsg' + (warn ? ' warn' : ''); t.hidden = !msg;
    if (msg) st.timer = setTimeout(function () { t.hidden = true; st.undo = null; }, undo ? 12000 : 7000);
  }
  function stSet(qid, choice, prev) {
    stMenuClose();
    return OV.app.setQuoteStatus(qid, choice, prev).then(function (r) {
      render(); var q = OV.store.findQuote(state(), qid);
      stSay((prev ? 'Status put back' : 'Status: ' + calc.statusText(q, state())) + '. Saved to ' + r.name + '.' + (r.history && !prev ? ' The quote is not taken up, so it moves to History (not shown).' : ''), false, prev ? null : { qid: qid, prev: r.prev });
      return r;
    }, function (e) { render(); stSay('Status changed on the screen but NOT saved: ' + ((e && e.message) || 'the overview could not be written') + '.', true, e && e.prev && !prev ? { qid: qid, prev: e.prev } : null); return null; });
  }
  /* Studio 3.10.19 (item u): the approved client text of the covers on a page, one line each under the table (never a raw note, source tag or check) */
  function inShortList(list) { var li = (list || []).filter(function (x) { return x && calc.clientShown(x.item); }).map(function (x) { return '<li><b>' + esc(x.name) + '</b> ' + esc(calc.clientShown(x.item)) + '</li>'; }); return li.length ? '<ul class="inshortl" data-inshort="1">' + li.join('') + '</ul>' : ''; }
  function inShortTail(html, list) { return html + inShortList(list); }
  function hcard(o) {
    return '<div class="hcard" data-uni="head"><div class="hcl">' + (o.back || '') + (o.signed ? '<span class="badge accepted signedmark" data-signed="1">' + esc(o.signed) + '</span>' : '') + (o.qid ? stBadge(o.qid, o.cls, o.badge) : '<span class="badge ' + esc(o.cls) + '">' + esc(o.badge) + '</span>') + '<h3 class="htitle">' + esc(o.title) + '</h3>' +
      (o.meta.length ? '<p class="hmeta" data-uni="meta">' + esc(o.meta.join(' \u00b7 ')) + '</p>' : '') + (o.say ? '<p class="inshort" data-uni="say">' + esc(o.say) + '</p>' : '') + (o.why ? '<p class="qwhy" data-why="1"><b>Why this quote:</b> ' + esc(o.why) + '</p>' : '') + (o.view ? '<span class="hview">' + o.view + '</span>' : '') + (o.extra || '') + '</div>' +
      '<div class="hr"><b class="hprem">' + (calc.isNum(o.premium) ? esc(calc.fmtPrem(o.premium)) + ' <small>p.m.</small>' : '<span class="none">Premium not on file</span>') + (o.starts ? ' <small class="qstarts" data-starts="1">' + esc(o.starts) + '</small>' : '') + '</b>' + (o.rates || '') + (o.terms || '') + '</div></div>';
  }
  function quoteCard(q, view, extra, over) {          /* Studio 3.10.29: over = 'Signed' on the signed quote that heads a counter offer chain */
    var s = state(), age0 = q.disabilityAge || s.header.disabilityAge, pol = calc.isServicing(q) ? calc.servicingPolicy(s, q) : null, o = q.onPolicy || {};
    var kt = q.counterOf ? calc.colLabel(q) : KIND_TITLE[q.kind] || 'Quote';          // Studio 3.10.49 item 2
    var meta = [q.date ? 'Dated ' + q.date : 'Date not on file'];
    if (calc.isServicing(q)) { var no = String((pol && pol.policyNo) || o.number || '').trim(); meta.push(pol || no ? 'changes ' + [calc.tradeName((pol && pol.insurer) || o.insurer || q.insurer), 'policy', no || 'number not on file'].filter(Boolean).join(' ') : 'not tied to a current policy'); }
    /* Studio 3.10.53 (item 3b): the start moves beside the premium ('Starts dd/mm/yyyy'), never twice */          // Studio 3.9.4 (Paul 05/12, item 1b): no disability age on the heading card's dated line (the column headings still say Age 65)
    var qt = calc.quoteTerms(s, q);
    var cbg = q.counterOf ? calc.counterBadge(s, q) : '';
    /* Studio 3.10.62: 'over' (Signed on a chain's top card) is now the Signed mark every signed quote carries, beside its stage badge */
    return hcard({ signed: calc.isSigned(q) ? calc.signedText(q) : '', cls: cbg ? (q.status === 'notaccepted' ? 'notaccepted' : q.status === 'accepted' ? 'accepted' : 'pending') : calc.statusClass(q, s), badge: cbg || (calc.counterDead(s, q) && calc.liveCounter(s, q) ? 'Counter offer not accepted' : calc.statusText(q, s)), title: [calc.tradeName(q.insurer), kt].filter(Boolean).join(' ') + ' \u00b7 ' + calc.cpRef(q), meta: meta, view: view, extra: extra, qid: q.id,
      premium: q.premium, starts: calc.startsText(q), why: calc.clientWhy(q), rates: ratesTag(q), terms: qt ? termsBtn(qt, (qt.item && qt.item.id) || 'q-' + q.id) : '' });
  }
  function policyCard(it, view, back) {
    var s = state(), age0 = it.ipAge || it.disabilityAge || s.header.disabilityAge, bk = calc.brokerOf(it, 'policy');
    var meta = [calc.policyTypeLabel(s, it, true), it.product, calc.polStart(it), calc.schedWord(it),          /* Studio 3.10 (item 11): the type first */ bk && bk.text ? (bk.st === 'unknown' ? bk.text : 'Broker on record: ' + bk.text) : ''].filter(Boolean);          // Studio 3.9.4 (item 1b): no disability age; item 2: Broker on record: Paul Kafentzis
    return hcard({ back: back, cls: 'accepted', badge: 'Current policy', title: (calc.tradeName(it.insurer) || 'Policy') + ' Policy schedule \u00b7 ' + (String(it.policyNo || '').trim() || 'policy number not on file'), meta: meta, view: view, extra: (function () { var bb = calc.bizBadge(s, it); return bb ? '<span class="bizbadge">' + esc(bb.text + (bb.owner ? ' \u00b7 ' + bb.owner : '')) + '</span>' : ''; })() + (OV.view && OV.view.cessionList ? OV.view.cessionList(s, idxOf('policies', 'items', it), it, 'pres') : ''),          /* Studio 3.10.10 (row 7) */
      premium: it.premium, rates: ratesTag(it), terms: termsBtn(calc.policyTermsShown(it), it.id), say: calc.clientShown(it) });          /* Studio 3.10.19 (item u) */          /* Studio 3.10.9 (item 6) */          /* Studio 3.10.5 (item 4) */
  }
  /* The terms line under the table only where neither the button nor the green label can say it: terms not checked (the amber line stays). */
  function termsLeft(it, T0) { var T = T0 || calc.policyTermsShown(it); return (T.has || (T.standard && !T.warn)) ? '' : termsView(it, T); }
  /* Studio 3.9.2 (item 4): the servicing kind switcher only when there is more than one servicing quote, as a compact "1 of 3" selector */
  function svList() { var out = []; P.TABS.filter(function (t) { return t.id === 'servicing'; })[0].blocks.forEach(function (id) { if (!P.blockOn(state(), id)) return; calc.clientQuotes(state(), id).forEach(function (q, i) { out.push({ b: id, i: i, q: q }); }); }); return out; }
  function svSwitch(b, q) {
    if (P.TAB_OF[b.id] !== 'servicing') return '';
    var L = svList(); if (L.length < 2) return '';
    var at = 0; L.forEach(function (x, k) { if (x.q === q) at = k; });
    var btn = function (k, t, l) { return k < 0 || k >= L.length ? '<button type="button" class="pchip" disabled aria-label="' + l + '">' + t + '</button>' : '<button type="button" class="pchip" data-act="svgo" data-b="' + L[k].b + '" data-i="' + L[k].i + '" aria-label="' + l + '">' + t + '</button>'; };
    return '<span class="svsw" data-uni="svswitch">' + btn(at - 1, '&lsaquo;', 'Previous servicing quote') + '<b>' + (at + 1) + ' of ' + L.length + '</b>' + btn(at + 1, '&rsaquo;', 'Next servicing quote') + '</span>';
  }
  function quoteHead(q, right) {          // Studio 3.0 (spec 8 parts 1 and 2): the kind chip and "<Insurer> <kind> <number> · <date> · R<premium> p.m."
    var cbg = q.counterOf ? calc.counterBadge(state(), q) : '';
    return '<div class="qhead" data-uni="head">' + (calc.isSigned(q) ? '<span class="badge accepted signedmark" data-signed="1">' + esc(calc.signedText(q)) + '</span>' : '') + stBadge(q.id, cbg ? (q.status === 'notaccepted' ? 'notaccepted' : q.status === 'accepted' ? 'accepted' : 'pending') : calc.statusClass(q, state()), cbg || (calc.counterDead(state(), q) && calc.liveCounter(state(), q) ? 'Counter offer not accepted' : calc.statusText(q, state()))) + '<span class="qkind">' + esc(calc.kindLabel(q)) + '</span><span class="qinfo">' + esc(calc.quoteHeading(q, state())) + '</span>' + ratesTag(q) + (right || '') + '</div>';
  }
  function cmpView(q) {          /* Studio 3.5 (Paul 14:47): BrightRock's own summary: heading, the grey band over Today / Projected / Pay-out date, the rows as printed (amounts as printed, a date only where the guide prints one), the guide's own lines */
    var m = q.cmp, H = '<h3 class="plines cmph">' + esc(calc.cmpHeading(state())) + '</h3>';
    if (calc.cmpNone(q) && !(m && m.rows && m.rows.length)) return H + '<p class="pnote cmpnone">' + esc(calc.cmpNoneLine(q)) + '</p>';          /* Studio 3.5.1 (Paul 16:23) */
    if (!m) return '';          /* Studio 3.10.20: "guide not on file" / "not read" are internal checks (Checks panel only): no pay-out tab without a guide */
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
      row(esc(calc.compareLabels(state(), q).now), c.view.now) + row(esc(calc.compareLabels(state(), q).quote), c.view.quote) + row('Difference', c.view.diff, true) + (c.after ? row(esc(c.after.label), c.view.after) : '')) + (c.notes && c.notes.length ? '<p class="pnote jnote"><small>What you have now ' + esc(c.notes.join('; ')) + '.</small></p>' : '');
  }
  function currentQuote(b) { var qs = calc.clientQuotes(state(), b.id); var r = qs[Math.min(ps.qi, Math.max(0, qs.length - 1))]; return r ? (svTabBar(b, r, svOpen(b, r)) ? svOpen(b, r) : calc.liveQuote(state(), r)) : r; }          // Studio 3.10.40: the open servicing tab          /* Studio 3.10.29: the chain's live quote (the sub-tabs) */
  /* A servicing quote: the one policy it is about and why (round 2.0); round 2.4: no table of what changes on the policy; the comparison, then "What changed, need by need" (calc.servicingChanges: the same sentences as the screen and the PDF). */
  function svIntro(q) {
    var pol = calc.servicingPolicy(state(), q);
    var tn = calc.servicingTermsNote(state(), q, { client: true });          /* Studio 3.9 (Paul, rule 5; 14:25: every output) */
    if (tn && /included in this quote$/.test(tn)) tn = '';          /* Studio 3.9.2: the red line goes when the quote prints every term (the marks show it); the warning stays when something is missing */
    return (tn ? '<p class="rednote svterms">' + esc(tn) + '</p>' : '') + (calc.clientReason(q) ? '<p class="pnote svreason"><b>Why:</b> ' + esc(calc.clientReason(q)) + '</p>' : '');
  }
  function svChanges(q) {
    var c = calc.servicingChanges(state(), q); if (!c.bright) return '';
    return '<h3 class="psvh">What changes</h3>' + (c.sentences.length ? '<ul class="psvchg">' + c.sentences.map(function (x) { return '<li class="' + x.status + '">' + esc(x.text) + '</li>'; }).join('') + '</ul>' : note('Nothing changed on any need.'));
  }
  /* Studio 3.10.40 (Paul 14/12 12:38-12:39): on the Servicing quotes screen ONE TAB PER QUOTE of a policy (the signed quote, its counter offer, a reduced counter offer, other servicing quotes on the same policy), in the
     policy sub-tab style; the live one first open; one quote = no tab row. Each tab is drawn at the normal size: never two full quote tables stacked on one slide. ps.svm: the quote id of the open tab (null = the live one). */
  function svPolKey(q) { var p = calc.servicingPolicy(state(), q); p = p && (p.item || p); return p ? 'p:' + (p.id || p.policyNo || '') : 'q:' + q.id; }
  function svMembers(b, root) {
    if (!root) return [];
    if (P.TAB_OF[b.id] !== 'servicing') {          /* Studio 3.10.49 item 2: a NEW-BUSINESS quote with a counter offer gets the same tabs: 'Signed quote', 'Counter offer (COL)', 'Reduced COL' */
      if (!calc.counterOffers(state(), root).length) return [];
      var qi = calc.clientQuotes(state(), b.id).indexOf(root); return calc.clientChain(state(), root).map(function (m) { return { b: b.id, i: qi < 0 ? ps.qi : qi, q: m, root: root }; });
    }
    var key = svPolKey(root), out = [];
    svList().forEach(function (x) { if (x.q !== root && svPolKey(x.q) !== key) return; calc.clientChain(state(), x.q).forEach(function (m) { if (!out.some(function (o) { return o.q === m; })) out.push({ b: x.b, i: x.i, q: m, root: x.q }); }); });
    if (!out.some(function (o) { return o.root === root; })) calc.clientChain(state(), root).forEach(function (m) { out.push({ b: b.id, i: ps.qi, q: m, root: root }); });
    var roots = calc.byDate(out.filter(function (o) { return o.q === o.root; }), function (o) { return o.q; });          /* Studio 3.10.54 (rule 50): the tabs in date order, each chain together; the live one still opens first */
    return roots.reduce(function (a, r) { return a.concat(out.filter(function (o) { return o.root === r.root; })); }, []).concat(out.filter(function (o) { return !roots.some(function (r) { return r.root === o.root; }); }));
  }
  function svOpen(b, root) {
    var M = svMembers(b, root), live = calc.liveQuote(state(), root), hit = ps.svm && M.filter(function (x) { return x.q.id === ps.svm && x.root === root; })[0];
    return hit ? hit.q : live;
  }
  function svTabLabel(m) {
    var kind = m.counterOf || calc.parentOf(state(), m) ? calc.colLabel(m) : (calc.counterOffers(state(), m).length ? 'Signed quote' : (KIND_TITLE[m.kind] || 'Quote'));          // Studio 3.10.49 item 2: 'Counter offer (COL)', 'Reduced COL'
    return kind + (m.number ? ' ' + m.number : '');
  }
  function svTabBar(b, root, open) {
    var M = svMembers(b, root); if (M.length < 2) return '';
    return '<div class="polsubs svtabs" data-svtabs="1">' + M.map(function (x) { var on = x.q === open; return '<button type="button" class="psub poltab' + (on ? ' on' : '') + '" data-act="svtab" data-b="' + esc(x.b) + '" data-i="' + x.i + '" data-m="' + esc(x.q.id) + '" data-svtab="' + esc(x.q.id) + '">' + esc(svTabLabel(x.q)) + '</button>'; }).join('') + '</div>';
  }
  function svOwnTerms(q) {          /* Studio 3.10.40: the 'Counter offer terms' sub-tab in the signed quote's tab shows that quote's own terms */
    var h = uwView(q); if (h) return h;
    var qt = calc.quoteTerms(state(), q); if (qt) return '<div class="uwv"><h4>Terms of this quote</h4>' + termsLeft(qt.item || { id: 'q-' + q.id }, qt) + '</div>';
    return '<div class="uwv"><h4>Terms of this quote</h4><p class="uwok">Standard rates: no loadings or exclusions on this quote.</p></div>';
  }
  function quotesView(b, more) {
    var qs = calc.clientQuotes(state(), b.id);          // Studio 3.10.29 (item 1): one page per quote and its chain; 3.10.21's "the replaced quote is never shown to the client" is withdrawn
    if (!qs.length) return head(b) + empty(b.id === 'shortfallQuote' && !calc.hasGroupRisk(state()) ? 'The client has no group risk, so no shortfall quote is needed.' : 'Nothing to show here for this client.');
    var cur = Math.min(ps.qi, qs.length - 1), root = qs[cur], svT = svTabBar(b, root, svOpen(b, root)), chain = svT ? [svOpen(b, root)] : calc.clientChain(state(), root), q = svT ? chain[0] : calc.liveQuote(state(), root), hasCmp = !!cmpView(q), sv = calc.isServicing(q), svCol = !!(svT && svMembers(b, root).some(function (x) { return x.q.counterOf; })), extra = svT && q.counterOf ? counterView(q) + counterClient(q) + uwView(q) : (counterView(q) + uwView(q) + (sv ? '' : replView(q))) || (svCol ? svOwnTerms(q) : ''), redT = svT ? redView(q) : '', sub = (ps.sub === 'cmp' && !hasCmp) || (ps.sub === 'uw' && !extra) || (ps.sub === 'red' && !redT) || ps.sub === 'fna' || !ps.sub ? 'quote' : ps.sub;
    var chips = qs.length > 1 ? '<span class="sp"></span><span class="pchips">' + qs.map(function (x, i) { return '<button type="button" class="pchip' + (i === cur ? ' on' : '') + '" data-act="q" data-i="' + i + '">' + esc((x.counterOf ? calc.colLabel(x) : (x.insurer || 'Quote')) + (x.number ? ' ' + x.number : '') + (calc.counterOffers(state(), x).length ? ' + counter offer' : '')) + '</button>'; }).join('') + '</span>' : '';
    var subs = [['quote', 'The quote']].concat(hasCmp ? [['cmp', 'Your change moment pay-out']] : [], (q.counterOf && !calc.activeLines(q).length ? [] : [['cmpr', 'Compared with what you have now']]), extra ? [['uw', q.counterOf || svCol ? 'Counter offer terms' : 'Underwriting and replacements']] : [], redT ? [['red', 'Cover difference']] : []);          // the terms and the replacements have a tab of their own: on the quote page they made the page too small to read (round 1.1)
    var qpath = idxOf(b.id, 'quotes', q), out = head(b, sub !== 'cmp' && sub !== 'uw' ? hb(true) : '');
    if (sub === 'quote') {          /* Studio 3.10.29 (items 1-3): the SIGNED quote in full first, the COL in full below it with its highlighted premium line, a Reduced COL below that with the cover difference table */
      out += svT + tools('<span class="psubs">' + subs.map(function (s) { return '<button type="button" class="psub' + (s[0] === sub ? ' on' : '') + '" data-act="sub" data-s="' + s[0] + '">' + s[1] + '</button>'; }).join('') + (more || '') + '</span>');
      var age1 = root.disabilityAge || state().header.disabilityAge;
      return out + chain.map(function (m, j) {
        var mp = idxOf(b.id, 'quotes', m), h = '<div class="pchain" data-chain="' + esc(m.id) + '">' + quoteCard(m, vp(mp) + (m.counterOf && m.offer && m.offer.letter ? vp(mp + '.letter') : '') + apb(mp), j ? '' : chips + svSwitch(b, root), (chain.length > 1 && !j) || (svT && m === root && calc.counterOffers(state(), root).length) ? 'Signed' : '');
        h += (calc.isServicing(m) ? svIntro(m) : '') + linesTable(m, false, m.disabilityAge || age1);
        { var qt1 = calc.quoteTerms(state(), m); if (qt1) h += termsLeft(qt1.item || { id: 'q-' + m.id }, qt1); }
        if (m.counterOf) h += counterPrem(m) + (svT ? '' : counterClient(m));          // Studio 3.10.40: in a servicing quote's own tab the before / after terms and the exclusion wording are under Counter offer terms
        /* Studio 3.10.49 item 3: no amber 'Compared with the signed quote' line: the premium line above and the Counter offer terms say it once */
        return h + (svT ? '' : redView(m)) + '</div>';          // and the cover difference table under its own sub-tab
      }).join('');
    }
    out += svT + quoteCard(q, (sub === 'cmp' ? vp(qpath && qpath + '.cmp') : vp(qpath) + (q.counterOf && q.offer && q.offer.letter ? vp(qpath + '.letter') : '')) + apb(qpath), chips + svSwitch(b, root));          // Studio 3.10.21 (item 5): View quote and View letter on a counter offer
    out += tools('<span class="psubs">' + subs.map(function (s) { return '<button type="button" class="psub' + (s[0] === sub ? ' on' : '') + '" data-act="sub" data-s="' + s[0] + '">' + s[1] + '</button>'; }).join('') + (more || '') + '</span>');
    if (sub === 'cmp') return out + cmpView(q);
    if (sub === 'cmpr') return out + compareView(q) + (sv ? svChanges(q) : '');
    if (sub === 'uw') return out + extra;
    if (sub === 'red') return out + redT;
    var age0 = q.disabilityAge || state().header.disabilityAge;
    out += (sv ? svIntro(q) : '') + linesTable(q, false, age0);          // spec 8 parts 3 to 5; Studio 3.9.2: the detail line's facts are all in the heading card and the table
    { var qt = calc.quoteTerms(state(), q); if (qt) out += termsLeft(qt.item || { id: 'q-' + q.id }, qt); }
    if (q.counterOf) out += counterPrem(q) + counterClient(q);
    return out;          /* Studio 3.9.2: the Instalment Protector sentence is in the Income protector key points; the cell says "Instalment Protector, ceded to the bank" in red */
  }
  /* The insurer's terms, and which of the client's policies a quote replaces (round 1.1): the same words as the screen and the PDF. */
  /* A counter offer (round 1.2): premium before and after, and what its letter says beyond the terms. */
  function premP(pr) {
    if (!pr || !calc.isNum(pr.before) || !calc.isNum(pr.after)) return '';
    return 'Premium: before ' + calc.fmtR(pr.before) + ' p.m.   |   after ' + calc.fmtR(pr.after) + ' p.m.   |   difference ' + calc.fmtDiff(pr.diff) + (calc.isNum(pr.pct) ? ' (' + (pr.pct > 0 ? '+' : pr.pct < 0 ? '\u2212' : '') + Math.abs(pr.pct) + '%)' : '');
  }
  /* Studio 3.10.21 (item 10): the counter offer for the client: one line why it replaces the signed quote, a before / after table per pillar, each exclusion in plain words, the premium, the expiry date */
  function counterClient(q) {
    if (!calc.parentOf(state(), q)) return '';
    var ba = calc.counterBeforeAfter(state(), q), ex = calc.counterExpiry(q), sm = calc.termsSummary(q, { client: true });
    var h = '<div class="pcounter" data-counterview="' + esc(q.id) + '"><p class="pnote cwhy">' + esc(calc.counterReplaces(state(), q)) + '</p>';
    if (ba.length) h += '<table class="ptbl cba"><thead><tr><th class="l">Benefit</th><th class="l">Before</th><th class="l">After</th></tr></thead><tbody>' + ba.map(function (r) { return '<tr' + (r.changed ? ' class="chg"' : '') + '><td class="l"><b>' + esc(r.label) + '</b></td><td class="l">' + esc(r.before) + '</td><td class="l">' + esc(r.after) + '</td></tr>'; }).join('') + '</tbody></table>';
    if (sm.exclusions.length) h += '<ul class="cexcl">' + sm.exclusions.map(function (e) { return '<li><b>' + esc(e.label) + (e.benefit ? ' (' + esc(e.benefit) + ')' : '') + ':</b> ' + esc(e.what || 'the wording is in the letter') + '</li>'; }).join('') + '</ul>';
    return h + '<p class="pnote cexp">' + esc(ex ? 'This offer expires on ' + ex + '.' : calc.NO_EXPIRY + '.') + '</p></div>';
  }
  /* Studio 3.10.29 (item 3): the cover difference table directly below a Reduced COL quote; a reduction is highlighted only here */
  function redView(r) {
    var T = calc.reducedTable(state(), r); if (!T) return '';
    var v = function (x, m) { return calc.isNum(x) ? (m ? PM(x) : A(x)) : '<span class="na">Not in this quote</span>'; };
    return '<div class="predtab" data-redtab="' + esc(r.id) + '"><h3 class="plines">Cover difference: signed quote, counter offer and reduced counter offer</h3>' + tbl([22, 18, 20, 20, 20], th('Need', '', 'l') + th('Benefit', '', 'l') + T.cols.map(function (c) { return th(esc(c)); }).join(''),
      T.rows.map(function (x) { return '<tr' + (x.less ? ' class="less"' : '') + '>' + td('<b>' + esc(x.need) + '</b>', 'l') + td(esc(x.label), 'l') + td(v(x.v[0], x.monthly)) + td(v(x.v[1], x.monthly)) + td(v(x.v[2], x.monthly), x.less ? 'lessv' : '') + '</tr>'; }).join('') +
      '<tr class="premrow">' + td('<b>Monthly premium</b>', 'l') + td('', 'l') + T.premium.map(function (x) { return td('<b>' + (calc.isNum(x) ? esc(calc.fmtR2(x)) : 'Not on file') + '</b>'); }).join('') + '</tr>', 'redcmp') + '</div>';
  }
  function counterPrem(q) { var t = premP(calc.counterPremium(state(), q)); return t ? '<p class="cprem">' + esc(t) + '</p>' : ''; }
  function counterView(q) {
    var root = calc.parentOf(state(), q); if (!root) return '';
    var off = q.offer || {}, h = '<div class="uwv counterv"><h4>Counter offer to ' + esc(calc.quoteRef(root)) + '</h4>' + '<p class="uwok">' + esc(off.expires ? 'The revised proposal expires ' + off.expires + '.' : calc.NO_EXPIRY + '.') + '</p>' + counterPrem(q);
    /* Studio 3.10.19 (item u): the letter's raw notes stay on the Studio, never on the Presentation */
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
    if (calc.declined(q)) { var dr = calc.declineReason(q, { client: true }); return '<div class="uwv declined"><h4>Underwriting decision</h4><p class="rednote declinedby"><b>' + esc(calc.declinedBy(q)) + '</b></p>' + (dr ? '<p class="uwreason"><b>Reason for the decline</b> ' + esc(dr.text) + '</p>' : '') + '</div>'; }          // item 4c
    var counter = !!q.counterOf, tm0 = q.terms || {}, u = counter ? ((tm0.loadings || []).length || (tm0.exclusions || []).length ? 'both' : null) : calc.uwOf(q); if (!u || u === 'pending' || u === 'reduction' || schema.UW_DECLINED.indexOf(u) >= 0) return '';
    var h = '<div class="uwv"><h4>' + (counter ? 'Underwriting terms of the counter offer' : 'Underwriting outcome') + '</h4>' + (counter ? '' : '<p class="uwok">' + esc((u === 'standard' ? calc.uwText(state(), q, u) : schema.uwLabel[u]) + '.') + '</p>'), tm = q.terms || {}, ls = Array.isArray(tm.loadings) ? tm.loadings : [], es = Array.isArray(tm.exclusions) ? tm.exclusions : [];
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
  /* Studio 3.10.1 (Paul 08/12 10:57): the policies a tab draws: the personal ones, or (Business tab) the business ones, drawn by the same code with their own totals */
  function polList(s) { return ps.tab === 'business' ? calc.bizEntries(s) : calc.policies(s); }
  /* Studio 3.10.2 (Paul 08/12 12:42, item 3: "far too small on the presentation screen ... different tabs for different current policy schedules"): Your risk policy has SUB-TABS: All policies (the summary and its Total row),
     ONE per current personal risk policy (insurer + policy number: only that policy, its card, table, key points and pay-out sub-tab), and Capital Legacy when there is a plan; Business cover the same when it has more than
     one business policy. ps.pol: null = All policies, a number = that policy, 'legacy' = the Capital Legacy card. The arrow keys step through them. */
  function polSubs(s) {
    if (ps.tab !== 'policies' && ps.tab !== 'business') return null;
    var biz = ps.tab === 'business', L = polList(s); if (biz && L.length < 2) return null; if (!L.length) return null;
    var out = [null].concat(L.map(function (e, i) { return i; })); return out;          /* Studio 3.10.5: no Capital Legacy sub-tab under Your risk policy */
  }
  function polSubBar(s) {
    var subs = polSubs(s); if (!subs) return '';
    var L = polList(s), lab = function (k) { if (k === null) return 'All policies'; if (k === 'legacy') return 'Capital Legacy'; var it = L[k].item; return [calc.tradeName(it.insurer) || it.insurer || 'Policy', it.policyNo || ''].filter(Boolean).join(' '); };
    return '<div class="polsubs" data-polsubs="1">' + subs.map(function (k) { var key = k === null ? 'all' : String(k), on = (ps.pol == null ? 'all' : String(ps.pol)) === key; return '<button type="button" class="psub poltab' + (on ? ' on' : '') + '" data-act="poltab" data-k="' + esc(key) + '">' + esc(lab(k)) + '</button>'; }).join('') + '</div>';
  }
  /* Studio 3.10.9 (item 1): on All policies a joint policy shows the other life on its own greyed row under the client's (never counted), the premium once on the client's row */
  function otherLifeRow(it) {
    if (!calc.isJoint(it)) return '';
    var T = calc.stdTable(it, state()), o = T.rows.filter(function (r) { return r.other; }); if (!o.length) return '';
    var sum = function (pid, k) { var v = null; o.forEach(function (r) { var c = r.cells[pid]; if (c && !c.na && calc.isNum(c[k])) v = (v || 0) + c[k]; }); return v; };
    var rt = o.reduce(function (a, r) { return calc.isNum(r.retr) ? (a || 0) + r.retr : a; }, null), nm = calc.lifeName(calc.jointNames(it, state()).other, state().header && state().header.sname);
    return '<tr class="spouse jother"><td class="l" colspan="2"><b>' + esc(nm) + '</b><small class="spnote">Joint life - not counted in ' + esc(T.client || 'the client') + '\'s totals</small></td>' + td(A(sum('life', 'lump')), '', 'life') + td(A(sum('sev', 'lump')), '', 'sev') + td(A(sum('lsd', 'lump')), '', 'lsd') + td(PM(sum('ip', 'monthly')), '', 'ip') + (T.retrCol ? td(calc.isNum(rt) ? PM(rt) : '<span class="na">N/A</span>', '', 'retr') : '') + '<td></td><td></td><td></td>' + td('', '', 'prem') + '</tr>';
  }
  function policiesView(b, biz, pre, post) {
    var s = state(), ps0 = biz ? calc.bizEntries(s) : calc.policies(s), L = biz ? ps0 : null, pt = calc.policyTotals(s, L), age = s.header.disabilityAge;
    var RT = calc.sectionRetr(s, !!biz), PW = RT ? POL_W : POLNR_W, NC = RT ? 11 : 10, rtd = function (v) { return RT ? td(v, '', 'retr') : ''; }, rth = RT ? th(calc.RETR_LABEL, 'retr') : '';          /* Studio 3.10.13 (item 2): ONE rule for the section */
    pre = pre || ''; post = post || '';
    if (!ps0.length) return head(b) + pre + (biz ? '' : empty('No personal risk policies in place.')) + post;          /* Studio 3.10.5: the Capital Legacy plan is on the Medical aid, will & short-term page */          /* Studio 3.10.1: the Capital Legacy plan after the personal policies */
    var bar = polSubBar(s);
    if (!biz && ps.pol === 'legacy') ps.pol = null;          /* Studio 3.10.2 (item 3): the Capital Legacy plan on its own sub-tab, still not counted in totals */
    var one = typeof ps.pol === 'number' ? ps0[ps.pol] : null;
    if (one) {
      var it = one.item, ppath = idxOf('policies', 'items', it), cmpH = cmpView(it), psub = cmpH && ps.sub === 'cmp' ? 'cmp' : 'quote';          /* Studio 3.9.1 (Paul's ruling 15:48, option B): the pay-out sits behind a sub-tab, as on a quote */
      var ptabs = cmpH ? tools('<span class="psubs">' + [['quote', 'The policy'], ['cmp', 'Your change moment pay-out']].map(function (x) { return '<button type="button" class="psub' + (x[0] === psub ? ' on' : '') + '" data-act="psub" data-s="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</span>') : '';
      var backB = '<button type="button" class="pchip back" data-act="polall">&larr; All policies</button>';
      if (psub === 'cmp') return head(b, '') + bar + policyCard(it, vp(ppath && ppath + '.cmp'), backB) + ptabs + cmpH;
      return head(b, hb(true)) + bar + policyCard(it, vp(ppath), backB) + (function () { var pc1 = calc.pendingChange(s, one.item), pn1 = calc.policyNote(s, one, calc.replacementInfo(s)); return (calc.cancelText(one.item) ? '<p class="rednote cancelnote">' + esc(calc.cancelText(one.item)) + '</p>' : '') + (pc1 ? '<p class="pendnote">Pending: ' + esc(pc1.text) + '</p>' : '') + (pn1 ? '<p class="rednote">' + esc(pn1.text) + '</p>' + (pn1.brokerText ? '<p class="' + (pn1.record === 'moves' && !pn1.date ? 'rednote' : 'bnote') + '">' + esc(pn1.brokerText) + '</p>' : '') : ''); })() + ptabs + linesTable(it, true, it.ipAge || age) + termsLeft(it);
    }
    var ageH = ageText(age), ri = calc.replacementInfo(s), rows = ps0.map(function (e, i) {
      var pc = calc.pendingChange(s, e.item), pn = calc.policyNote(s, e, ri), pnote = (calc.cancelText(e.item) ? '<small class="rednote cancelnote">' + esc(calc.cancelText(e.item)) + '</small>' : '') + (pc ? '<small class="pendnote">Pending: ' + esc(pc.text) + '</small>' : '') + (pn ? '<small class="rednote">' + esc(pn.text) + '</small>' + (pn.brokerText ? '<small class="' + (pn.record === 'moves' && !pn.date ? 'rednote' : 'bnote') + '">' + esc(pn.brokerText) + '</small>' : '') : '');
      var it = e.item, tt = calc.totals(it), lines = calc.activeLines(it), has = lines.length, bn = it.benefits || {}, bd = function (k) { return bn[k] ? '<small class="bdesc">' + esc(bn[k]) + '</small>' : ''; };
      var su = calc.policySummary(it);          /* Studio 3.5.2 (item 3): the row is the policy's own Total covers; an income protector of R0 or none is N/A */
      return '<tr' + (has ? ' data-act="pol" data-i="' + i + '"' : '') + '>' + tickCell('<b>' + esc(calc.polName(it)) + '</b>' + (function () { var bb = calc.bizBadge(s, it); return bb ? '<span class="bizbadge">' + esc(bb.text + (bb.owner ? ' \u00b7 ' + bb.owner : '')) + '</span>' : ''; })() + '<small>' + esc([calc.policyTypeLabel(s, it, true), it.product, calc.polStart(it), calc.schedWord(it)].filter(Boolean).join('  |  ')) + '</small>' + (calc.ratesOf(s, it) ? '<small class="red rates">' + esc(calc.ratesOf(s, it).label) + '</small>' : '') + pnote + vp(idxOf('policies', 'items', it)), it, 2) +          /* Studio 3.4: a policy's name spans the standard table's Need and Term columns */
        td((has ? A(su.life) : A(null)) + bd('life'), '', 'life') + td((has ? A(su.sev) : A(null)) + bd('sev'), '', 'sev') + td((has ? A(su.lsd) : A(null)) + bd('lsd'), '', 'lsd') + td((has ? PM(su.ip) : A(null)) + bd('ip'), '', 'ip') + rtd(has ? PM(su.retr) : A(null)) + td(esc((has && su.wait) || '-'), '', 'wait') + td(AC(it), '', 'aci')          /* Studio 3.4: the document's words, clamped, the whole wording on hover */ + td(calc.abiList(it) ? calc.abiList(it).split(' / ').filter(function (v, k, a) { return a.indexOf(v) === k; }).map(function (v) { return '<span class="a abil abv">' + esc(v) + '</span>'; }).join('') : PC(it.abi), '', 'abi')          /* Studio 3.10.12 (golden audit G): each ABI once, one under the other, as on the Studio's closed card */ + td((calc.premWord(it) ? '<span class="word prate">' + esc(calc.premWord(it)) + '</span>' : AP(it.premium)) + (calc.isJoint(it) && it.joint.premium !== 'perLife' ? '<small class="jprem">joint premium</small>' : calc.insuredOnly(it) ? '<small class="jprem">' + esc(calc.insuredPremium(it)) + '</small>' : ''), '', 'prem')          /* Studio 3.1: the same ABI list as the Studio and the PDF */ + '</tr>' + otherLifeRow(it);
    }).join('');
    /* Studio 3.10.8 (Paul's approved mock-up, 09/12 12:45): ONE Total covers row at the BOTTOM of the page, below the last policy: a heading, the client's own figures (the Retrenchment protector in its own column) and a note */
    var st = calc.policySummaryTotals(s, L);
    var totRows = '<tr class="tot grand" data-totcov="1"><td class="l" colspan="2">' + (biz ? 'Total business cover' : calc.TOTAL_COVERS) + '</td>' + td(A(st.life), '', 'life') + td(A(st.sev), '', 'sev') + td(A(st.lsd), '', 'lsd') + td(PM(st.ip), '', 'ip') + rtd(PM(st.retr)) + '<td></td><td></td><td></td>' + td(AP(pt.premium.all), '', 'prem') + '</tr>' +
      (calc.totalCoversNote(s, L) ? '<tr class="totnote"><td class="l" colspan="' + NC + '"><small>' + esc(calc.totalCoversNote(s, L)) + '</small></td></tr>' : '');
    var jn = calc.jointNotes(s, L); if (jn.length) totRows += '<tr class="jnote"><td class="l" colspan="' + NC + '"><small>Total premium ' + esc(jn.join('; ')) + '.</small></td></tr>';          /* Studio 3.10 (item 2) */
    var totTbl = tbl(PW, th(calc.totalCoversHeading(s, L, biz), '', 'l tch', ' colspan="2"') + th('Life cover', 'life') + th('Severe illness', 'sev') + th('Lump sum disability', 'lsd') + th('Income protector', 'ip') + rth + th('Waiting period', 'wait') + th('ACI', 'aci') + th('ABI', 'abi') + th('Premium', '', 'prem'), totRows, 'pols totcov');          /* Studio 3.10.12 (golden audit I): the headings in words, as in the table above */          /* Studio 3.10.9 (item 4): the same eleven columns as every policy table */
    /* Studio 3.2 (item 6): every BrightRock policy shows ALL its lines on the slide, with its totals, without a click (the PDF prints the same) */
    var lineTabs = ps0.filter(function (e) { return (/bright/i.test(e.item.insurer || '') && calc.activeLines(e.item).some(function (l) { return l.type !== 'other'; })) || calc.isJoint(e.item); })          /* Studio 3.10 (item 2): a joint policy shows both lives' rows */.map(function (e) {
      var it = e.item, pi = ps0.indexOf(e); return policyCard(it, vp(idxOf('policies', 'items', it))) + gridLinesTable(it, it.ipAge || age) + termsLeft(it) + (cmpView(it) ? '<p class="pnote"><button type="button" class="psub" data-act="pcmp" data-i="' + pi + '">Your change moment pay-out</button></p>' : '');          /* Studio 3.9.1 (Paul's ruling 15:48): the pay-out is one click away, behind the policy's own sub-tab, not under its lines */
    }).join('');
    if (bar) lineTabs = '';          /* Studio 3.10.2 (item 3): each policy's full table is on its own sub-tab now (nothing removed) */
    return head(b, hb(!!lineTabs)) + bar + pre + tools('<span class="phint">Click a policy to see it on its own</span>') +          /* Studio 3.5.2 (item 6): the page shows every BrightRock policy's lines, so it has the Key points switch too */
      tbl(PW, th('Policy', '', 'l', ' colspan="2"') + th('Life cover', 'life') + th('Severe illness', 'sev') + th('Lump sum disability' + ageH, 'lsd') + th('Income protector' + ageH, 'ip') + rth + th('Waiting period', 'wait') + th('ACI', 'aci') + th('ABI', 'abi') + th('Premium', '', 'prem'), rows, 'pols' + (biz ? ' bizpols' : '')) + lineTabs + totTbl + inShortList(ps0.map(function (e) { return { item: e.item, name: calc.polName(e.item) }; })) + post;
  }
  /* Studio 3.10.1: the Capital Legacy card and its own benefit table (never the four pillars, never in a total) */
  function legacyView(s) {
    var c = calc.legacyCard(s); if (!c) return '';
    var meta = [c.product, c.underwriter ? 'Underwritten by ' + c.underwriter : '', c.start ? 'Start date ' + c.start : '', c.scheduleDate ? 'Schedule ' + c.scheduleDate : ''].filter(Boolean).join('  |  ');
    var rows = c.benefits.map(function (bn) { return '<tr><td class="l">' + esc(bn.name + (calc.isNum(bn.pct) ? ' (' + bn.pct + '%)' : '')) + '</td><td class="l">' + esc(calc.legacyWhat(bn.name)) + '</td><td>' + esc(calc.isNum(bn.amount) ? calc.fmtR2(bn.amount) : '-') + '</td></tr>'; }).join('') +
      (c.planValue != null ? '<tr class="tot"><td class="l" colspan="2">Plan value</td><td>' + esc(calc.fmtR2(c.planValue)) + '</td></tr>' : '');
    var bk = calc.brokerOf(c.item, 'legacy');
    return '<div class="legcard" data-legacy="1"><div class="legchips"><span class="legchip">' + esc(calc.LEGACY_LABEL) + '</span><span class="legchip nc">' + esc(calc.LEGACY_NOT_COUNTED) + '</span></div>' +
      '<div class="leghead"><b>' + esc('Capital Legacy ' + (c.item.policyNo || '')) + '</b>' + (c.premium != null ? '<span class="legprem">' + esc(calc.fmtPrem(c.premium)) + ' <small>p.m.</small></span>' : '') + '</div>' +
      (meta ? '<small class="legmeta">' + esc(meta) + '</small>' : '') + '<small class="legmeta">' + esc(bk.st === 'unknown' ? bk.text : 'Broker on record: ' + bk.text) + '</small>' +
      (c.linkedWill ? '<small class="legwill">Linked to your Capital Legacy will</small>' : '') + vp(idxOf('other', 'items', c.item)) +
      (rows ? '<table class="ptbl legben"><thead><tr><th class="l">Benefit</th><th class="l">What it does</th><th>Benefit amount</th></tr></thead><tbody>' + rows + '</tbody></table>' : '') +
      (c.facts.length ? '<ul class="legfacts">' + c.facts.map(function (f) { return '<li><b>' + esc(f[0]) + ':</b> ' + esc(f[1]) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
  }
  /* ---------- Studio 3.0 (spec 15): the slides of Where you are now, the same tables as the Studio ---------- */
  function srcTxt(vs, date) { var k = vs && vs.kind, d = (vs && vs.date) || date || '', w = k === 'astute' ? 'Astute' : k === 'factfind' ? 'Fact Find' : k ? 'Statement' : '', y = calc.olderYear(state(), d); return w ? esc(w + (d ? ' ' + d : '')) + (y ? ' <span class="ychip">' + y + '</span>' : '') : '<span class="none">&ndash;</span>'; }
  function groupView(b) {
    var s = state(), gs = calc.groupItems(s).filter(function (g) { return g.kind === 'risk'; });
    if (!gs.length) return head(b) + empty('No group benefits in place.');
    var det = []; calc.groupItems(s).forEach(function (g) { calc.groupDetail(g).forEach(function (d) { det.push('<li>' + esc((calc.tradeName(g.provider) || 'Group scheme') + ': ' + d.text) + '</li>'); }); });
    calc.groupItems(s).filter(function (g) { return g.kind === 'risk' && calc.groupHasFigures(g); }).forEach(function (g) { det.push('<li class="grpsum"><b>' + esc(calc.tradeName(g.provider) || 'Group scheme') + '</b><ul>' + calc.groupSummary(g).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></li>'); });          // Studio 3.10.24 (item 5): one line per benefit (a scheme with no figures keeps "No group benefit figures are on file.")
    gs = gs.filter(calc.groupHasFigures);          // Studio 3.3 (item 3): never a table of nothing
    if (!gs.length) { var v0 = grpViews(calc.groupItems(s).filter(function (g) { return g.kind === 'risk'; })); return head(b) + (v0 ? '<p class="pnote grpviews">' + v0 + '</p>' : '') + (det.length ? '<ul class="cmplines grpdetail">' + det.join('') + '</ul>' : empty('No group benefit figures are on file.')); }
    var ROWS = [['life', 'Group life cover'], ['sev', 'Severe illness'], ['lsd', 'Lump sum disability'], ['ip', 'Income disability (p.m.)'], ['funeral', 'Funeral cover']];
    var rows = ROWS.map(function (r) {
      var lines = function (f) { return gs.map(function (g) { return '<div class="gl">' + f(g) + '</div>'; }).join(''); };
      var cell = function (g) { var c = g[r[0]], zero = g.astuteZero && g.astuteZero.list && g.astuteZero.list.indexOf(r[0]) >= 0; return c && calc.isNum(c.amount) && c.amount > 0 ? (r[0] === 'ip' ? PM(c.amount) : A(c.amount)) : (zero ? '<span class="na notdoc">Not supplied</span>' : '<span class="na">N/A</span>'); };
      var ends = function (g) { var c = g[r[0]]; return c && c.endAge != null && c.endAge !== '' && c.endAge !== 'Not found' ? esc(/^\d+$/.test(String(c.endAge)) ? 'To age ' + c.endAge : c.endAge) : '<span class="na">N/A</span>'; };
      var src = function (g) { var c = g[r[0]]; if (!(c && calc.isNum(c.amount) && c.amount > 0)) return '<span class="na">N/A</span>'; return c.from === 'astute' ? srcTxt({ kind: 'astute', date: c.date }) : vl(idxOf('group', 'items', g), srcTxt({ kind: 'group', date: g.statementDate })); };
      return '<tr data-keys="g-' + r[0] + '">' + td('<b>' + esc(r[1]) + '</b>', 'l') + td(lines(function (g) { var bb = calc.brokerOf(g); return '<i class="bkg ' + BKC[bb.st] + '" data-bk="' + bb.st + '" title="' + esc('Broker on record: ' + bb.text) + '">' + BKI[bb.st] + '</i> ' + esc(calc.tradeName(g.provider) || 'Group scheme'); }), 'l') + td(lines(cell)) + td(lines(ends)) + td(lines(function (g) { return r[0] === 'ip' || r[0] === 'lsd' ? esc(calc.groupWait(g, r[0]) || '-') : '<span class="na">N/A</span>'; })) + td(lines(src), 'l') + '</tr>';
    }).join('');
    var views = grpViews(gs), gsay = inShortList(gs.map(function (g) { return { item: g, name: calc.tradeName(g.provider) || 'Group scheme' }; }));          /* Studio 3.10.19 (item u) */
    return head(b) + (calc.groupYearNote(s) ? '<p class="pnote yearnote">' + esc(calc.groupYearNote(s)) + '</p>' : '') + (views ? '<p class="pnote grpviews">' + views + '</p>' : '') + (det.length ? '<ul class="cmplines grpdetail">' + det.join('') + '</ul>' : '') + tbl([22, 18, 16, 14, 12, 18], th('Benefit', '', 'l') + th('Provider', '', 'l') + th('Amount') + th('Ends at') + th('Waiting period') + th('Source and date', '', 'l'), rows) + gsay;
  }
  /* Studio 3.9.2 (Paul's redesign, item 6): a View statement button for each provider, also when its statement holds no figures */
  function grpViews(gs) {
    return gs.map(function (g) { var gp = idxOf('group', 'items', g), v = (Array.isArray(g.statements) && g.statements.length ? g.statements.map(function (st, k) { return vp(gp + '.statements.' + k); }).join(' ') : vp(gp)); return v ? '<span class="grpview"><b>' + esc(calc.tradeName(g.provider) || 'Group scheme') + '</b> ' + v + '</span>' : ''; }).join('');          /* Studio 3.5.1 (item 15): View statement for each provider whose statement is on file */
  }
  function investmentsView(b) {
    var items = calc.discretionary(state()), pi = calc.personalInvestments(state()), ir = '';          /* Studio 3.10.20: the endowment-in-risk note is an internal check (Checks panel only) */          /* Studio 3.10.10 (row 12) */
    if (!items.length) return head(b) + ir + empty('No personal investments in place.');
    var rows = items.map(function (i) {
      return '<tr>' + tickCell('<b>' + esc(calc.tradeName(i.provider) || 'Investment') + '</b><small>' + esc(i.product || '') + '</small>' + vp(idxOf('investments', 'items', i)), i) + td(calc.numShown(i).astute ? '<small>' + esc(calc.numShown(i).text) + '</small>' : esc(calc.numShown(i).text || 'Not on file'), 'c') + td(esc(i.startDate || 'Not on file'), 'c') + td(A(i.gross)) + td(vl(idxOf('investments', 'items', i), srcTxt(i.valueSource, i.valueDate)), 'l') + td(calc.isNum(i.monthly) ? PMP(i.monthly) : A(null)) + td(calc.isNum(i.returnRate) ? PC(i.returnRate) + (i.returnBasis ? '<small>' + esc(i.returnBasis) + '</small>' : '') : (i.returnBasis ? '<small>' + esc(i.returnBasis) + '</small>' : '<span class="none">&ndash;</span>')) + '</tr>';
    }).join('') + '<tr class="tot"><td class="l">Total</td><td></td><td></td>' + td(calc.isNum(calc.invShow(pi).gross) ? A(pi.gross) : '<span class="na notdoc">' + calc.NOT_ON_FILE + '</span>') + '<td></td>' + td(calc.isNum(calc.invShow(pi).monthly) ? PMP(pi.monthly) : '<span class="na notdoc">' + calc.NOT_ON_FILE + '</span>') + '<td></td></tr>';
    return head(b) + ir + inShortTail(tbl([22, 12, 11, 13, 16, 13, 13], th('Investment', '', 'l') + th('Policy number') + th('Start date') + th('Value') + th('Value date and source', '', 'l') + th('Contribution p.m.') + th('Rate of return'), rows), items.map(function (i) { return { item: i, name: calc.nameNo(i.provider, i.policyNo) || i.product || 'Investment' }; }));
  }
  function retireView() {
    var s = state(), fs = calc.retirementFunds(s), tt = calc.fundTotals(s), b = { id: 'retire', title: 'Retirement and pension / provident funds' }, poi = '<span class="na notdoc">POI needed</span>';
    if (!fs.length) return head(b) + empty('No retirement funds in place.');
    var rows = fs.map(function (f) {
      var ee = f.employee === 'N/A' ? '<span class="na">N/A</span>' : calc.isNum(f.employee) ? PMP(f.employee) + (f.employeeFrom ? '<small class="d">' + esc(f.employeeFrom) + '</small>' : '') : (f.employerFund ? poi : A(null)), er = f.employer === 'N/A' ? '<span class="na">N/A</span>' : (calc.isNum(f.employer) ? PMP(f.employer) : poi);
      return '<tr>' + tickCell('<b>' + esc(calc.tradeName(f.provider) || 'Fund') + '</b><small>' + esc(f.product || '') + (f.administrator ? ' · administered by ' + esc(f.administrator) : '') + (f.employerFund ? ' · Through employer' : '') + (f.item && calc.isNum(f.item.deathBenefit) ? ' · Death benefit ' + calc.fmtR(f.item.deathBenefit) : '') + '</small>' + vp(idxOf(f.block, 'items', f.item)), f.item)          /* Studio 3.4 (item 12): every fund has its View button (its schedule or statement, or the Astute report at its page) */ + td(esc(f.type), 'c') + td(calc.numShown(f).astute ? '<small>' + esc(calc.numShown(f).text) + '</small>' : esc(calc.numShown(f).text || 'Not on file'), 'c') + td(esc(f.startDate || 'Not on file'), 'c') + td(A(f.value)) + td(vl(idxOf(f.block, 'items', f.item), srcTxt(f.source, f.date)), 'l') + td(ee + (f.words ? '<small class="wrapw cwords">' + esc(calc.contribLine(f.words)) + '</small>' : '')) + td(er) + td(calc.isNum(f.rate) ? PC(f.rate) + (f.basis ? '<small>' + esc(f.basis) + '</small>' : '') : (f.basis ? '<small>' + esc(f.basis) + '</small>' : '<span class="none">&ndash;</span>')) + '</tr>';
    }).join('') + '<tr class="tot"><td class="l">Total</td><td></td><td></td><td></td>' + td(calc.isNum(calc.fundShow(tt).value) ? A(tt.value) : '<span class="na notdoc">' + calc.NOT_ON_FILE + '</span>') + '<td></td>' + td(poiP(calc.fundShow(tt).employee, tt.poiNeeded)) + td(poiP(calc.fundShow(tt).employer, tt.poiNeeded)) + '<td></td></tr>';
    return head(b) + tbl([17, 8, 10, 10, 11, 14, 11, 10, 9], th('Fund', '', 'l') + th('Type') + th('Policy number') + th('Start date') + th('Value') + th('Value date and source', '', 'l') + th('Employee contribution p.m.') + th('Employer contribution p.m.') + th('Rate of return'), rows) + inShortList(fs.map(function (f) { return { item: f.item, name: calc.nameNo(f.provider, f.policyNo) || f.product || 'Fund' }; }));          /* Studio 3.10.19 (item u) */
  }
  /* Needs & shortfall (spec 7.6): the FNA the shortfall is worked from (the last one, with its sentence, when no FNA was done this review) and the shortfall. */
  function needsView() {
    var s = state(), fs = calc.fnaShown(s), sf = calc.shortfall(s), b = { id: 'shortfall', title: 'Needs & shortfall' }, yr = schema.reviewYear(s);
    if (!fs) return head(b) + empty('No FNA on file.');
    if (!fs.last && ps.sub !== 'sf') return quotesView({ id: schema.blockOfQuote[fs.quote.kind], title: 'Needs & shortfall' }, '<button type="button" class="psub" data-act="nsub" data-s="sf">The shortfall</button>');          /* Studio 3.8 (item 9): an FNA of this review is shown here as every quote is (its counter offers, underwriting and replacements, pay-out, comparison), with the shortfall beside it */
    var q = fs.quote, d = schema.parseDMY(q.date), sub = ps.sub === 'sf' ? 'sf' : ps.sub === 'cmpr' && !fs.last ? 'cmpr' : (ps.sub === 'cmp' && cmpView(q) ? 'cmp' : 'fna');
    var line = fs.last ? calc.fnaHeadline(s, fs) :          /* Studio 3.5.5: the FNA's CP number and date, with Paul's sentence when it is from an earlier review, the same as the Studio and the PDF */ 'Your needs analysis: ' + calc.quoteId(q) + '.';
    var out = head(b, sub === 'fna' ? hb(true) : hb(false)) + quoteCard(q, vp(idxOf(schema.blockOfQuote[q.kind], 'quotes', q)) + apb(idxOf(schema.blockOfQuote[q.kind], 'quotes', q))) + (fs.last ? '<p class="pnote fnaline"><small>' + esc('No ' + yr + ' FNA on file; the latest FNA is from ' + (d ? d.y : 'an earlier year')) + '</small></p>' : '') +          /* Studio 3.9.2: only what the card does not say (no CP or date twice) */          /* Studio 3.9.2: the same heading card as every quote; Paul's sentence under it */
      tools('<span class="psubs"><button type="button" class="psub' + (sub === 'fna' ? ' on' : '') + '" data-act="nsub" data-s="fna">The needs analysis</button><button type="button" class="psub' + (sub === 'sf' ? ' on' : '') + '" data-act="nsub" data-s="sf">The shortfall</button>' + (fs.last ? '' : '<button type="button" class="psub' + (sub === 'cmpr' ? ' on' : '') + '" data-act="nsub" data-s="cmpr">Compared with what you have now</button>') + (q.cmp || q.cmpFile || calc.cmpApplies(q) ? '<button type="button" class="psub' + (sub === 'cmp' ? ' on' : '') + '" data-act="nsub" data-s="cmp">Your change moment pay-out</button>' : '') + '</span>');          /* Studio 3.3 (item 4): the FNA's pay-out block, the same as the Studio and the PDF */
    if (sub === 'cmp') return out + cmpView(q);
    if (sub === 'cmpr' && !fs.last) return out + compareView(q);
    if (sub === 'fna') return out + linesTable(q, false, q.disabilityAge || s.header.disabilityAge);          /* Studio 3.9.2: status, rates, ACI and premium are in the heading card and the table; the Instalment Protector sentence is in the key points */
    var rows = PILL_ROW.map(function (r) {
      var p = r[0], life = p === 'life', v = function (n) { return p === 'ip' ? PM(n) : A(n); };
      return '<tr data-pil="' + p + '">' + td('<b>' + (p === 'ip' ? 'Income protector (R p.m.)' : r[1]) + '</b>', 'l') + td(v(sf.fna[p])) + td(sf.group[p] ? v(sf.group[p]) : '<span class="na">N/A</span>') + td(life && sf.pi.gross ? A(sf.pi.gross) : '<span class="na">N/A</span>') + td(life && sf.rf.value ? A(sf.rf.value) : '<span class="na">N/A</span>') + td(v(sf.cover[p])) + td(v(sf.short[p]), 'sf') + '</tr>';
    }).join('');
    return out + tbl([20, 13, 13, 13, 14, 13, 14], th('', '', 'l') + th('Need') + th('Group risk benefits') + th('Investments') + th('Retirement & pension funds') + th('Current cover') + th('Shortfall'), rows) +
      note('Worked out from the ' + calc.quoteId(q) + '. Your investments and retirement funds count towards the life cover shortfall; your group benefits count towards their own cover. Your personal risk policies are not counted.');
  }
  function proposedView(b) {
    var items = calc.shownProposed(state());
    if (!items.length) return head(b) + empty(calc.requestedProposals(state()).length ? calc.REQUESTED : 'No investment quotes this review.');          // Studio 3.10.43 (4)
    return head(b) + tbl([20, 18, 14, 12, 12, 13, 11], th('Type', '', 'l') + th('Provider', '', 'l') + th('Quote number', '', 'l') + th('Lump sum') + th('Monthly') + th('Net invested') + th('ACI'),
      items.map(function (i) { return '<tr>' + td('<b>' + esc(i.type) + '</b>' + vp(idxOf('proposed', 'items', i)) + apb(idxOf('proposed', 'items', i)), 'l') + td(esc(calc.tradeName(i.provider) || '-'), 'l') + td(esc(i.quote || '-'), 'l') + td(A(i.lump)) + td(calc.isNum(i.monthly) ? PMP(i.monthly) : A(null)) + td(A(i.netInvested)) + td(PC(i.aci)) + '</tr>'; }).join(''));
  }
  function goalsView(b) {
    var items = calc.active(state().blocks.goals.items);
    return head(b) + '<div class="ocards">' + items.map(function (g, n) {
      var name = g.kind === 'rgar' ? 'Retirement Goal Analysis Report (RGAR)' : 'Education Goal Analysis Report (EGAR)', figs = [calc.isNum(g.currentValuePm) ? 'Current value ' + calc.fmtR(g.currentValuePm) + ' p.m.' : '', calc.isNum(g.futureValuePm) ? 'Future value ' + calc.fmtR(g.futureValuePm) + ' p.m.' : '', calc.isNum(g.premium) ? 'Premium ' + calc.fmtR(g.premium) + ' p.m.' : ''].filter(Boolean);
      return '<div class="ocard" style="--i:' + n + '"><div class="oh"><span class="pico">' + ico('goals') + '</span><b>' + esc(calc.goalName(state(), g)) + '</b></div>' + vp(idxOf('goals', 'items', g)) + '<p class="osay">' + esc(calc.goalLine(state(), g, true)) + '</p></div>';          // Studio 3.10 (item 12): the date it was done
    }).join('') + '</div>';
  }
  var OTHER_ICON = { medical: 'medical', gap: 'medical', will: 'will', legacy: 'policies', shortterm: 'home' }, OTHER_SAY = { medical: 'medical', will: 'will', shortterm: 'shortterm' };
  function otherView(b) {
    var all = state().blocks.other.items.filter(function (i) { return !i.removed; }), wl = all.filter(function (i) { return i.key === 'will'; })[0], lg = all.filter(function (i) { return i.key === 'legacy'; })[0];
    var holds = function (i) { return !!(i && (i.company || i.product || i.policyNo || calc.isNum(i.premium))); };
    var merged = calc.willLegacySame(wl, lg);          /* Studio 3.10.36 (C4) */          // spec 4.2 / fault 11: the legacy plan is part of the Will card when it is the same provider
    var cards = all.filter(function (i) { return !(merged && i === lg); }).filter(function (i) { return i.company || i.product || i.note || i.policyNo || calc.isNum(i.premium) || OTHER_SAY[i.key]; }).map(function (i, n) {
      var nm = merged && i === wl ? calc.WILL_LEGACY : (schema.OTHER_KEYS.filter(function (k) { return k.key === i.key; })[0] || { l: i.key }).l, not = P.notHeld(state(), i), has = !not && (i.company || i.product || i.note), say = not ? P.notHeldSentence(state(), i.key, nm) : OTHER_SAY[i.key] ? P.sentenceFor(state(), OTHER_SAY[i.key]) : '', fromFF = i.st === 'ff' && !!say;          /* Studio 3.10.22 (E): a cover the client does not have says so, with no broker line */
      var rows = [i.company || i.product ? '<p><span>Company</span>' + esc([i.company, i.product].filter(Boolean).join('   ')) + '</p>' : '', i.policyNo ? '<p><span>Policy number</span>' + esc(i.policyNo) + '</p>' : '', i.startDate ? '<p><span>Start date</span>' + esc(i.startDate) + '</p>' : '',          /* Studio 3.7 (item 9) */
        !not && (has || i.ffBroker) ? (function () { var bb = calc.brokerOf(i, i.key); return '<p><span>Broker</span><b class="' + BKC[bb.st] + '" data-bk="' + bb.st + '">' + BKI[bb.st] + ' ' + esc(bb.text) + '</b></p>'; })() : '',
        calc.clientShown(i) ? '<p class="inshort"><span>In short</span>' + esc(calc.clientShown(i)) + '</p>' : '',          /* Studio 3.10.19 (item u): never the raw note, only the approved client text */
        merged && i === wl ? '<p><span>Legacy plan</span>' + esc([lg.company && !i.company ? calc.tradeName(lg.company) : '', lg.product, lg.policyNo].filter(Boolean).join('   ')) + '</p>' : ''].join('');
      return '<div class="ocard" style="--i:' + n + '"><div class="oh"><span class="pico">' + ico(OTHER_ICON[i.key] || 'other') + '</span><b>' + esc(nm) + '</b></div>' + (i.key === 'legacy' ? vp(idxOf('other', 'items', i)) : (merged || (lg && lg.plan)) && i === wl ? vp(idxOf('other', 'items', lg)) : i.key === 'will' ? vp(idxOf('other', 'items', i)) : '') + (say ? '<p class="osay">' + esc(say) + '</p>' : '') + (rows ? '<div class="orows">' + rows + '</div>' : '') + '</div>';
    }).join('');
    return head(b) + '<div class="ocards">' + cards + '</div>' + legacyView(state());          /* Studio 3.10.20: the Capital Legacy amber line is an internal check (Checks panel only) */          /* Studio 3.10.5 (Paul 08/12 18:30): the Capital Legacy plan beside the Will */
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
    var pre = (facts.length ? tbl([35, 65], th('The business', '', 'l') + th('', '', 'l'), facts.map(function (x) { return '<tr>' + td('<b>' + esc(x[0]) + '</b>', 'l') + td(esc(x[1]), 'l') + '</tr>'; }).join('')) : '');
    if (bz.partners.length) pre += tbl([70, 30], th('Partners and shareholders', '', 'l') + th('Shareholding'), bz.partners.map(function (p) { return '<tr>' + td(esc(p.name), 'l') + td(esc(pct(p.pct))) + '</tr>'; }).join(''));
    /* Studio 3.10.1: each business policy of the Overview is drawn exactly like a personal one (policiesView, its own totals); a Fact Find row with no document keeps its short row */
    var be = calc.bizEntries(state()), ffo = bz.policies.filter(function (p) { return !p.fromDoc; }), post = '';
    if (be.length && typeof ps.pol === 'number') return policiesView(b, true);
    post += ffo.length ? tbl([30, 30, 20, 20], th(be.length ? 'In the Fact Find, no schedule yet' : 'Business policies in place', '', 'l') + th('Insurer', '', 'l') + th('Cover') + th('Premium'), ffo.map(function (p) { return '<tr>' + tickCell('<b>' + esc(p.type || '-') + '</b>', { ffBroker: p.broker }, 0, 'business') + td(esc(p.insurer || '-'), 'l') + td(A(p.cover)) + td(AP(p.premium)) + '</tr>'; }).join('')) : (be.length ? '' : empty('There are no business policies in place.'));
    if (bz.quotes.length) post += tbl([75, 25], th('This review\'s business quotes', '', 'l') + th('Amount'), bz.quotes.map(function (q) { return '<tr>' + td('<b>' + esc(q.type) + '</b>' + (q.keyman ? '<small>' + esc(q.keyman) + '</small>' : '') + (q.lender ? '<small>' + esc(q.lender) + '</small>' : ''), 'l') + td(A(q.amount)) + '</tr>'; }).join(''));
    return be.length ? policiesView(b, true, pre, post) : head(b) + pre + post;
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
        if (c.go) return '<button type="button" class="pcard bright pcounterc" data-act="cq" data-b="' + esc(c.go.b) + '" data-i="' + c.go.i + '"' + stl + '>' + inner + '</button>';          // Studio 3.10.21 (item 10): opens the counter offer itself
        return c.opens ? '<button type="button" class="pcard bright" data-act="tab" data-tab="' + c.opens + '"' + stl + '>' + inner + '</button>' : '<div class="pcard soft"' + stl + '>' + inner + '</div>';
      }).join('') + '</div></section>';
    }).join('');
    return '<div class="phero"><span class="hlogo"><img src="assets/logo.png" alt="Wealth Revolution"></span><div class="hn"><div class="ov">CLIENT OVERVIEW</div><div class="nm">' + esc(schema.clientFull(s) || 'New client') + '</div></div><div class="dt">' + esc(s.header.overviewDate || schema.todayDMY()) + '</div></div>' +
      '<h2 class="pwelcome">' + esc(st.heading) + '</h2>' + secs + (st.left ? '<p class="pleft">' + esc(st.left) + '</p>' : '');
  }

  /* ---------- drawing ---------- */
  function slide() { return $('#pSlide'); }
  /* Studio 3.10.13 (item 4, Paul 10/12 15:27): the section's comment at the bottom of its tab; nothing when it is empty */
  function commentP(st) {
    var sec = schema.sectionOfTab(P.TAB_OF[ps.tab] || ps.tab), v = sec ? schema.sectionComment(st, sec.key) : '';
    return v ? '<div class="pcmt" data-pcmt="' + sec.key + '"><b>Comments</b><p>' + esc(v).replace(/\r?\n/g, '<br>') + '</p></div>' : '';
  }
  function render() {
    var sl = slide(), b = tabBlock(), st = state(); drawn = []; ps.at = null;
    root.classList.toggle('onmap', ps.tab === 'map');
    sl.className = 'pslide' + (ps.tab === 'map' ? ' pmap' : ''); sl.innerHTML = '<div class="pin">' + (ps.tab === 'map' ? mapView() : VIEWS[ps.tab](b) + commentP(st)) + '</div>';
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
    { var ft = $('#pFFTab'); if (ft) ft.classList.toggle('on', ff.open); }          // Studio 3.9.3: the green Fact Find tab, at the right end of the top bar
    $('#pWho').innerHTML = '<b>' + esc(schema.clientFull(st) || 'New client') + '</b><small>Client Overview \u00b7 Presentation \u00b7 ' + esc(st.header.overviewDate || schema.todayDMY()) + '</small>';
    syncButtons(); paintHL(); paintPanel(); paintState(); paintFF(); polFloor = null; if (OV.view) OV.view.paint(); fit();
  }
  /* The key-points column is there on a quote or a policy that has the pills, while the switch is on (the library, or the placeholder cards until it is found). */
  function panelOn() { var c = context(), sl = slide(); return ps.tab !== 'map' && ps.keys && !!(c && c.insurer) && !!(sl && sl.querySelector('.pbtn:not([hidden])')); }
  /* An amount never touches or runs into the next column (totals rows too): where a figure is wider than its cell, its type is made smaller (down to 10px) until it fits. Measured at the slide's own size, before it is scaled. */
  function fitAmounts(sl) {
    [].forEach.call(sl.querySelectorAll('.ptbl td'), function (cell) {
      var nums = [].slice.call(cell.querySelectorAll('.a:not(.aci)')); if (!nums.length) return;
      nums.forEach(function (n) { n.style.fontSize = ''; });
      nums = nums.filter(function (n) { return n.getClientRects().length; }); if (!nums.length || !cell.clientWidth) return;          /* Studio 3.10.12: a hidden figure is never measured (it has no width) */
      var cs = getComputedStyle(cell), room = cell.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), fs = parseFloat(getComputedStyle(nums[0]).fontSize) || 17.5;
      var wide = function (n) {
        var rg = document.createRange(); rg.selectNodeContents(n); var w = rg.getBoundingClientRect().width;          /* Studio 3.10.12 (golden audit F): the text's own width */
        if (n.classList.contains('pmv') && n.nextElementSibling && getComputedStyle(n.nextElementSibling).display !== 'block') w += n.nextElementSibling.getBoundingClientRect().width + 4;          // "R25,000" and its "p.m." are one line (in a BrightRock table p.m. sits under the figure: golden audit H)
        return w > room - 1;
      };
      while (fs > 10 && nums.some(wide)) { fs -= 0.5; nums.forEach(function (n) { n.style.fontSize = fs + 'px'; }); }
    });
    /* Studio 3.10.12 (golden audit H): in a BrightRock table (a policy's lines, the policies, a quote's lines) every figure of the COVER columns has one size in the lines and one size in the totals rows, the smallest any of their cells needs, as on the Studio */
    [].forEach.call(sl.querySelectorAll('.ptbl.std, .ptbl.pols'), function (t) {
      var rows = [].slice.call(t.querySelectorAll('tbody tr'));
      [rows.filter(function (r) { return !/\btot\b/.test(r.className); }), rows.filter(function (r) { return /\btot\b/.test(r.className); })].forEach(function (rs) {
        var nums = []; rs.forEach(function (r) { [].push.apply(nums, [].slice.call(r.querySelectorAll('td[data-pil=life] .a, td[data-pil=sev] .a, td[data-pil=lsd] .a, td[data-pil=ip] .a, td[data-pil=retr] .a')).filter(function (n) { return /R\s?[\d,]/.test(n.textContent) && n.getClientRects().length && !n.classList.contains('red'); })); });
        if (nums.length < 2) return;
        var fs = Math.min.apply(null, nums.map(function (n) { return parseFloat(getComputedStyle(n).fontSize) || 17.5; }));
        nums.forEach(function (n) { if ((parseFloat(getComputedStyle(n).fontSize) || 17.5) !== fs) n.style.fontSize = fs + 'px'; });
      });
    });
  }
  /* Studio 3.10.49 (WR Skills Fixes 1, Paul's yes 15/12 14:19, his choice B, answer A): ONE SIZING STANDARD FOR EVERY PAGE. Every page of the Presentation is drawn at ONE scale, the WIDTH fit (the stage's width over the
     slide's 1240 px, at most 1.5), never shrunk to fit the height (until 3.10.48 a long page was scaled down to the screen's height and became a narrow strip of small text; 3.10.42's one scale for the quote slides is now the
     rule for all pages). A page taller than the screen is SPLIT, never shrunk, never scrolled: the parts under the main table (Total covers, In short, notes, each policy's own table) move to their own sub-tabs in the
     3.10.40 tab style, under the page's heading; a table that is still too tall is shown in pages of whole rows ('Policies 1-3', 'Lines 1-6'), its heading row on every page. Nothing is removed: a part not on the open
     sub-tab is only hidden. The Studio screen, the PDF and the tables' look are unchanged (both goldens). */
  var PG_LEAD = '.hcard, .ptools, .polsubs, .phead, h2, h3, h4, h5, h6, .pendnote', PG_CONTENT = '.ptw, .psec, .legcard, .pcmt, .inshortl, .pcards, .pchain, table', PG_NOTE = 'p, small, span';
  var pgKey = '', pages = null;
  function pgViewKey() { return [ps.tab, ps.qi, ps.pol, ps.sub, ps.svm].join('|'); }
  function outerH(el) { var cs = getComputedStyle(el); return el.getBoundingClientRect().height + (parseFloat(cs.marginTop) || 0) + (parseFloat(cs.marginBottom) || 0); }
  /* The parts and rows of the other pages are hidden by one style sheet of their own (by position), never by touching a table: a table's own markup stays exactly as drawn (the goldens). */
  var pgHidden = [];
  function pgSheet() { var e = document.getElementById('pgStyle'); if (!e) { e = document.createElement('style'); e.id = 'pgStyle'; document.head.appendChild(e); } return e; }
  function pgPath(el) { var p = []; while (el && el.id !== 'pSlide') { var i = 1, x = el; while ((x = x.previousElementSibling)) i++; p.unshift(':nth-child(' + i + ')'); el = el.parentElement; } return '#pSlide > ' + p.join(' > '); }
  function unpage(sl) {
    [].forEach.call(sl.querySelectorAll('[data-ppages], [data-pgclone]'), function (b) { b.parentNode.removeChild(b); });
    pgSheet().textContent = ''; pgHidden = []; pages = null;
  }
  function pgHide(el) { if (el && pgHidden.indexOf(el) < 0) pgHidden.push(el); }
  function pgApply() { pgSheet().textContent = pgHidden.map(pgPath).join(',\n') + (pgHidden.length ? ' { display: none !important; }' : ''); }
  function pgLabel(el) {
    if (el.matches('.totcov') || el.querySelector('.totcov')) return 'Total covers';
    if (el.matches('.inshortl') || el.querySelector('.inshortl')) return 'In short';
    if (el.matches('.pcmt')) return 'Comments';
    if (el.matches('.legcard')) return 'Capital Legacy';
    if (el.matches('h3.pst')) return el.textContent.trim();
    if (el.matches('.psec')) { var h3 = el.querySelector('.pst'); return h3 ? h3.textContent.trim() : ''; }
    if (el.matches('.hcard')) { var ht = el.querySelector('.htitle'); return ht ? ht.textContent.trim() : ''; }
    var tb = el.matches('table') ? el : el.querySelector('table');
    if (tb) return tb.classList.contains('pols') ? 'Policies' : tb.classList.contains('std') ? 'Lines' : ((tb.querySelector('th') || {}).textContent || '').trim();
    var hx = el.matches('h4, h5, h6') ? el : el.querySelector('h4, h5, h6'), hs = hx ? hx.textContent.trim() : '';
    return hs.length > 40 ? hs.slice(0, 38).replace(/\s+\S*$/, '') + ' …' : hs;
  }
  function rowNoun(tb) { return tb.classList.contains('pols') ? 'Policies' : tb.classList.contains('std') ? 'Lines' : 'Rows'; }
  /* the table's rows in groups: a row that belongs to the one above it (the other life of a joint policy, a totals row, a note row) stays with it */
  /* Studio 3.10.49: a table's rows in groups that are never cut apart: a person's other-life / owner row, the totals, notes and the premium row stay with the line above; a band heading with the line below; a cell spanning several lines (rowspan, e.g. one premium for all lines) is drawn again at the top of the next page (spanCarry), so no row is ever cut. */
  function rowGroups(tb) {
    var out = [], glueNext = false;
    [].forEach.call(tb.tBodies.length ? tb.tBodies[0].rows : [], function (r, i) {
      if (r.style.display === 'none') return;
      var tail = /\b(jother|spouse|tot|totnote|jnote|sub|more|xben|prem|premrow|pmore|pterms)\b/.test(r.className);
      if (out.length && (tail || glueNext)) out[out.length - 1].rows.push(r); else out.push({ rows: [r], line: !tail });
      glueNext = /\b(band|phd)\b/.test(r.className);
    });
    out.forEach(function (g) { g.h = g.rows.reduce(function (a, r) { return a + r.getBoundingClientRect().height; }, 0); });
    return out;
  }
  /* a cell that spans rows from a line on an earlier page is drawn again in the first row of this page, in its own column, spanning only the rows it still covers */
  function spanCarry(tb, row) {
    var rows = [].slice.call(tb.tBodies[0].rows), f = rows.indexOf(row), occ = [], put = [], cols = [];
    rows.forEach(function (r, i) {
      occ[i] = occ[i] || []; var col = 0;
      [].forEach.call(r.cells, function (c) {
        while (occ[i][col]) col++;
        for (var y = i; y < i + Math.max(1, c.rowSpan); y++) { occ[y] = occ[y] || []; for (var x = col; x < col + Math.max(1, c.colSpan); x++) occ[y][x] = 1; }
        if (i < f && c.rowSpan > 1 && i + c.rowSpan > f) put.push({ c: c, col: col, span: i + c.rowSpan - f });
        if (i === f) cols.push({ c: c, col: col });
        col += Math.max(1, c.colSpan);
      });
    });
    put.forEach(function (p) {
      var k = p.c.cloneNode(true), before = cols.filter(function (q) { return q.col > p.col; }).map(function (q) { return q.c; })[0];
      k.rowSpan = p.span; k.setAttribute('data-pgclone', ''); row.insertBefore(k, before || null);
    });
  }
  /* Studio 3.10.49: the cards of a grid in rows (cards side by side share a row); a row's height runs to the next row's top */
  function cardRows(el) {
    var out = [];
    [].forEach.call(el.children, function (c) {
      if (!c.getClientRects().length) return;
      var t = c.offsetTop, r = out.filter(function (x) { return Math.abs(x.top - t) < 2; })[0];
      if (r) r.rows.push(c); else out.push({ top: t, rows: [c], line: true });
    });
    out.sort(function (a, b) { return a.top - b.top; });
    out.forEach(function (r, i) { r.h = i + 1 < out.length ? out[i + 1].top - r.top : Math.max.apply(null, r.rows.map(function (c) { return c.offsetTop + c.offsetHeight; })) - r.top; });          // layout positions: a card still sliding in (its transform) is never measured where it is drawn
    return out;
  }
  function paginate(sl, avail) {
    var pin = sl.querySelector('.pin'); if (!pin) return;
    var kids = [].slice.call(pin.children), hn = -1, i;
    for (i = 0; i < kids.length; i++) if (kids[i].matches(PG_CONTENT) || kids[i].querySelector('table')) { hn = i; break; }
    if (hn < 0) hn = Math.min(1, kids.length);
    if (sl.classList.contains('pmap')) hn = 0;          /* the front page: the client's name and the welcome line are its title, on the first sub-tab only (never repeated above every part) */
    var headKids = kids.slice(0, hn), body = kids.slice(hn); if (!body.length) return;
    var bar = document.createElement('div'); bar.className = 'ppages'; bar.setAttribute('data-ppages', '1'); bar.innerHTML = '<button type="button" class="ppg on">Page</button>';
    if (headKids.length) pin.insertBefore(bar, headKids[headKids.length - 1].nextSibling); else pin.insertBefore(bar, pin.firstChild);
    var top = function (el) { var t = 0; while (el && el !== sl) { t += el.offsetTop; el = el.offsetParent; } return t; };          // layout positions: the page sliding in (its transform) is never measured
    var b0 = body[0], bz = body.filter(function (el) { return el.getClientRects().length; }).pop() || b0, headH = top(b0) - (parseFloat(getComputedStyle(b0).marginTop) || 0);
    var endH = Math.max(parseFloat(getComputedStyle(sl).paddingBottom) || 0, sl.offsetHeight - (top(bz) + bz.offsetHeight + (parseFloat(getComputedStyle(bz).marginBottom) || 0)));
    var room = avail - headH - endH - 6;
    if (room < 120) room = 120;
    /* the parts: a wrapper too tall for one page is opened into its own parts (a servicing quote's chain: its card, its table, its notes) */
    var wraps = [];
    var flat = function (el) {
      if (!el.getClientRects().length) return [];
      var ch = [].slice.call(el.children);
      if (outerH(el) > room && !el.matches('.ptw, table, .pcmt, .inshortl, .pcards') && ch.length > 1 && ch.every(function (c) { return getComputedStyle(c).display !== 'inline'; })) { wraps.push(el); return [].concat.apply([], ch.map(flat)); }
      return [el];
    };
    var pieces = [].concat.apply([], body.map(flat));
    /* groups: a card, a tool row or a heading goes with the part under it; a note goes with the part above it */
    var groups = [], lead = [];
    pieces.forEach(function (el) {
      if (el.matches(PG_LEAD)) { lead.push(el); return; }
      if (lead.length && el.matches(PG_NOTE)) { lead.push(el); return; }          // a heading's own line (e.g. 'Approved as applied') stays with it
      if (!el.matches(PG_NOTE) || el.matches(PG_CONTENT) || el.querySelector('table') || !groups.length) { groups.push({ els: lead.concat([el]) }); lead = []; return; }
      groups[groups.length - 1].els.push(el);          // a note goes with the part above it
    });
    if (lead.length) { if (groups.length) [].push.apply(groups[groups.length - 1].els, lead); else groups.push({ els: lead }); }
    groups.forEach(function (g) { g.h = g.els.reduce(function (a, el) { return a + outerH(el); }, 0); g.label = g.els.map(pgLabel).filter(Boolean)[0] || ''; });
    var P2 = [], cur = { items: [], h: 0 };
    var push = function () { if (cur.items.length) P2.push(cur); cur = { items: [], h: 0 }; };
    groups.forEach(function (g) {
      if (g.h <= room - cur.h) { cur.items.push({ g: g }); cur.h += g.h; return; }
      push();
      if (g.h <= room) { cur.items.push({ g: g }); cur.h = g.h; return; }
      var tw = g.els.filter(function (el) { return el.querySelector('table') || el.matches('table'); }).pop(), tb = tw && (tw.matches('table') ? tw : tw.querySelector('table'));
      if (!tb) { tw = g.els.filter(function (el) { return el.matches('.pcards'); }).pop(); tb = tw; }          /* a grid of cards (the front page) is split by whole rows of cards, like a table */
      var RG = tb ? (tb.matches('table') ? (tb.matches('table.pols') ? rowGroups(tb) : []) : cardRows(tb)) : [];          /* Studio 3.10.55 (rule 51, Paul 16/12 17:33): ONE table (a policy's or a quote's lines, a group, retirement or investment table) is never split into 'Lines' / 'Rows' sub-tabs: it stays whole on its own sub-tab and the stage scrolls; only the All policies list ('Policies 1-4') and a grid of cards are still split by rows */
      if (RG.length < 2) { cur.items.push({ g: g }); push(); return; }          // one part taller than the page and no rows to split: on a page of its own
      var ti = g.els.indexOf(tw), sumR = RG.reduce(function (a, r) { return a + r.h; }, 0), over = outerH(tw) - sumR;
      var leadH = g.els.slice(0, ti).reduce(function (a, el) { return a + outerH(el); }, 0), trailH = g.els.slice(ti + 1).reduce(function (a, el) { return a + outerH(el); }, 0);
      var first = 0, n = 0, acc = 0, k;
      for (k = 0; k < RG.length; k++) {
        var lim = room - over - trailH - (n === 0 ? leadH : 0);
        if (k > first && acc + RG[k].h > lim) { cur.items.push({ g: g, tw: tw, tb: tb, from: first, to: k, rg: RG, chunk: n++ }); push(); first = k; acc = 0; }
        acc += RG[k].h;
      }
      cur.items.push({ g: g, tw: tw, tb: tb, from: first, to: RG.length, rg: RG, chunk: n, last: true }); push();
    });
    push();
    if (P2.length < 2) { bar.parentNode.removeChild(bar); return; }
    /* the sub-tabs' names */
    var names = P2.map(function (pg, j) {
      var L = [];
      pg.items.forEach(function (it) {
        var t = it.g.label;
        if (it.tb && it.rg && !it.tb.matches('table')) t = it.g.label;          // a split grid of cards keeps its section's name (a second page gets ' (2)')
        else if (it.tb && it.rg) { var lines = function (n) { return it.rg.slice(0, n).filter(function (r) { return r.line; }).length; }, a = lines(it.from) + 1, z = Math.max(a, lines(it.to)); t = rowNoun(it.tb) + ' ' + a + (z > a ? '-' + z : ''); if (it.from === 0 && it.to === it.rg.length) t = it.g.label; }          // numbered by the lines themselves (totals and notes are not counted)
        if (t && L.indexOf(t) < 0) L.push(t);
      });
      return L.length ? (L.length > 2 ? L.slice(0, 2).join(' & ') + ' …' : L.join(' & ')) : 'Page ' + (j + 1);
    });
    names = names.map(function (nm, j) { var c = names.slice(0, j).filter(function (x) { return x === nm; }).length; return c ? nm + ' (' + (c + 1) + ')' : nm; });
    if (!(ps.pg >= 0 && ps.pg < P2.length)) ps.pg = 0;
    var on = P2[ps.pg], shown = [];
    on.items.forEach(function (it) {
      var ti = it.tb ? it.g.els.indexOf(it.tw) : -1;
      it.g.els.forEach(function (el, x) { if (!it.tb || x === ti || (x < ti && it.chunk === 0) || (x > ti && it.last)) shown.push(el); });
      if (it.tb) { it.rg.forEach(function (r, x) { if (x < it.from || x >= it.to) r.rows.forEach(pgHide); }); if (it.from > 0 && it.tb.matches('table')) spanCarry(it.tb, it.rg[it.from].rows[0]); }
    });
    pieces.forEach(function (el) { if (shown.indexOf(el) < 0) pgHide(el); });
    wraps.slice().reverse().forEach(function (w) { if (![].some.call(w.children, function (c) { return pgHidden.indexOf(c) < 0 && c.getClientRects().length; })) pgHide(w); });
    pgApply();
    bar.innerHTML = names.map(function (nm, j) { return '<button type="button" class="ppg' + (j === ps.pg ? ' on' : '') + '" data-act="ppg" data-pg="' + j + '">' + esc(nm) + '</button>'; }).join('');
    pages = names;
  }
  /* Studio 3.10.49 (retest fault 2): the largest scale at which a split policy table still shows 3 policy rows (fewer when it has fewer) on a sub-tab, with the heading above it and the sub-tab row.
     Measured once per screen size on the policy pages (All policies), drawn out of sight at the slide's own size; 0 = no policy table. */
  var polFloor2 = 0, polFloor = null, polFloorKey = '';
  function polRowsScale(availPx, rows) {
    var stg = $('#pStage'), st = state(); if (!stg || !(availPx > 0)) return 0;
    var keep = {}, k; for (k in ps) keep[k] = ps[k]; var keepDrawn = drawn, box = document.createElement('div'), need = 0;
    box.className = 'pslide'; box.setAttribute('aria-hidden', 'true'); box.style.visibility = 'hidden'; box.style.pointerEvents = 'none'; box.style.transform = 'none'; box.setAttribute('data-measure', '1'); stg.appendChild(box);
    try {
      ['policies', 'business'].forEach(function (t) {
        ps.tab = t; ps.pol = null; ps.sub = 'quote'; ps.svm = null; ps.qi = 0; drawn = [];
        var b = tabBlock(); if (!b || !P.blockOn(st, t)) return;
        box.innerHTML = '<div class="pin">' + VIEWS[t](b) + commentP(st) + '</div>'; fitAmounts(box);
        var tb = box.querySelector('table.pols:not(.totcov)'); if (!tb) return;
        var pin = box.querySelector('.pin'), kids = [].slice.call(pin.children), tw = kids.filter(function (c) { return c === tb || c.contains(tb); })[0] || tb, hn = -1, i;
        for (i = 0; i < kids.length; i++) if (kids[i].matches(PG_CONTENT) || kids[i].querySelector('table')) { hn = i; break; }
        if (hn < 0) hn = Math.min(1, kids.length);
        var bar = document.createElement('div'); bar.className = 'ppages'; bar.innerHTML = '<button type="button" class="ppg on">Policies 1-3</button>';
        if (hn > 0) pin.insertBefore(bar, kids[hn - 1].nextSibling); else pin.insertBefore(bar, pin.firstChild);
        var RG = rowGroups(tb); if (!RG.length) return;
        var n = Math.min(rows || 3, RG.length), win = 0, j, x;
        for (j = 0; j + n <= RG.length; j++) { var w = 0; for (x = j; x < j + n; x++) w += RG[x].h; if (w > win) win = w; }
        var sumR = RG.reduce(function (a, r) { return a + r.h; }, 0), over = outerH(tw) - sumR, top = tw.getBoundingClientRect().top - (parseFloat(getComputedStyle(tw).marginTop) || 0) - box.getBoundingClientRect().top, trail = 0, nx = tw.nextElementSibling;
        while (nx && nx.matches(PG_NOTE) && !nx.matches(PG_CONTENT) && !nx.querySelector('table')) { trail += outerH(nx); nx = nx.nextElementSibling; }
        var h = top + over + win + trail + (parseFloat(getComputedStyle(box).paddingBottom) || 0) + 8;
        if (h > need) need = h;
      });
    } catch (e) { need = 0; }
    finally { box.parentNode.removeChild(box); for (k in keep) ps[k] = keep[k]; drawn = keepDrawn; }
    return need > 0 ? availPx / need : 0;
  }
  /* Studio 3.10.55 (WR Skills Fixes 1, Paul's word 16/12 17:21, rule 51): ONE QUOTE = ONE SCREEN. 'I can't have one quote going over 2 pages ... when it comes to one quote, it must be on one screen, the entire
     quote ... And it can scroll down if needed.' On a quote's screen (the FNA on Needs & shortfall, every new-policy and servicing quote tab, its counter offer / COL / Reduced COL tabs and its sub-tabs) the slide is
     never split (3.10.49's 'split, never scroll' no longer applies there): every line, Total covers, Total income protected and the Monthly premium on one slide at the one width-fit scale, and the stage scrolls
     vertically when the slide is taller than the screen. Each quote keeps its own tab (never two quotes on one screen). ADDED (Paul 16/12 17:33, 'the entire presentation'): one policy's own tab is one
     screen too, and on every other page ONE table is never split into 'Lines' sub-tabs (paginate keeps it whole on its own sub-tab, the stage scrolls); the All policies list and the tabs per policy stay as built. */
  var QUOTE_TABS = { needs: 1, fna: 1, shortfallQuote: 1, reduced: 1, comparative: 1, svFna: 1, svShortfall: 1, svReduced: 1, svIncrease: 1, svReduction: 1, svChange: 1 };
  function quoteScreen() { return !!QUOTE_TABS[ps.tab] || ((ps.tab === 'policies' || ps.tab === 'business') && typeof ps.pol === 'number'); }          /* Studio 3.10.55 (Paul 16/12 17:33): one policy's own tab (its schedule) is one screen too */
  function fit() {
    var st = $('#pStage'), sl = slide(); if (!st || !sl) return;
    $('#pMain').classList.toggle('haspanel', panelOn());
    var key = pgViewKey(); if (key !== pgKey) { pgKey = key; ps.pg = 0; st.scrollTop = 0; }
    var oneQ = quoteScreen(); st.classList.toggle('pscroll', oneQ); if (!oneQ) st.scrollTop = 0;          /* Studio 3.10.55 (rule 51, Paul 16/12 17:21): a quote screen is never split into 'Lines' sub-tabs; the whole quote on one slide, the stage scrolls down */
    sl.style.transform = 'none'; unpage(sl); fitAmounts(sl);
    var sw = st.clientWidth, sh = st.clientHeight, pad = ps.tab === 'map' ? 0 : 10, mw = $('#pMain').clientWidth - ($('#pMain').classList.contains('haspanel') ? KP_W : 0), sc = Math.min(Math.min(sw, mw) / SLIDE_W, 1.5);          /* Studio 3.10.49 (retest fault 1): space for the Key points column only while the column shows */
    if (!(sc > 0) || !isFinite(sc)) sc = 1;
    var fk = sw + 'x' + sh; if (polFloor === null || polFloorKey !== fk) { polFloorKey = fk; polFloor = polRowsScale(sh - 10); polFloor2 = polRowsScale(sh - 10, 2); }
    if (polFloor > 0 && sc >= 1.5 - 1e-9) sc = Math.min(sc, Math.max(1, polFloor));          /* Studio 3.10.49 (retest fault 2): where the page would be drawn at the 1.5 cap (a wide screen), the one scale comes down just enough for 3 policy rows on a sub-tab, never below 1.0; a page that fills the width keeps it */
    else if (polFloor2 > 0 && polFloor2 < sc) sc = Math.max(1, polFloor2);          /* Studio 3.10.66 (cosmetic 3, WR Skills Fixes 1 15/12): below the cap (1600x900), a policy table whose rows are tall gets at least 2 policies per sub-tab, the one scale down just enough, never below 1.0 */
    if (!oneQ && sl.offsetHeight > (sh - pad) / sc + 0.5) paginate(sl, (sh - pad) / sc);
    if (!oneQ && sl.offsetHeight > (sh - pad) / sc + 0.5) st.classList.add('pscroll');          /* Studio 3.10.55 (rule 51): a sub-tab still taller than the screen (one whole table) scrolls down, never split into lines */
    var h = sl.offsetHeight;
    sl.style.transform = 'translate(' + Math.round((sw - SLIDE_W * sc) / 2) + 'px,' + (ps.tab === 'map' ? Math.max(0, Math.round((sh - h * sc) / 2)) : 4) + 'px) scale(' + sc + ')';
  }
  function setPage(n) { if (!pages || !(n >= 0 && n < pages.length)) return false; ps.pg = n; ps.pil = null; ps.rows = []; fit(); syncButtons(); paintHL(); paintPanel(); return true; }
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
    if ((b.id === 'policies' || b.id === 'business') && typeof ps.pol === 'number') { var e = polList(state())[ps.pol]; if (e) return { insurer: e.item.insurer, product: e.item.product, src: e.item }; }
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
  function paintSwitch() { var on = !!ps.keys; [].forEach.call(document.querySelectorAll('#pres .pswitch'), function (b) { b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.querySelector('.st').textContent = 'Key points: ' + (on ? 'on' : 'off'); }); }
  function setKeys(on) {
    on = !!on; if (on === ps.keys) return;
    ps.keys = on; paintSwitch();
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
    ps.tab = tab; ps.qi = qi !== undefined ? qi : (same ? ps.qi : 0); ps.pol = pol !== undefined ? pol : (same ? ps.pol : null); ps.sub = 'quote'; ps.svm = null; ps.pil = null; ps.rows = [];
    render();
  }
  function setSub(sub) {
    var b = tabBlock();
    if (b && (b.id === 'policies' || b.id === 'business') && typeof ps.pol === 'number' && (sub === 'cmp' || sub === 'quote')) { var pe = polList(state())[ps.pol]; if (!pe || (sub === 'cmp' && !cmpView(pe.item))) return false; ps.sub = sub; ps.pil = null; ps.rows = []; render(); return true; }          // Studio 3.9.1: a policy's pay-out sub-tab
    if (!b || b.kind !== 'quotes') return false;
    var q = currentQuote(b); if (!q || (sub === 'cmp' && !cmpView(q))) return false;          // Studio 3.5: the tab opens to say the guide is not on file too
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
      else if (m.step) {
        if (pages && setPage(ps.pg + m.step)) return;          /* Studio 3.10.49: the arrow keys step through a split page's sub-tabs first */
        var subs = polSubs(state()), k = subs ? subs.indexOf(ps.pol == null ? null : ps.pol) : -1, j = k + m.step;          /* Studio 3.10.2 (item 3): the arrow keys step through the policy sub-tabs, then on to the next page */
        if (subs && k >= 0 && j >= 0 && j < subs.length) { ps.pol = subs[j]; ps.sub = 'quote'; ps.pil = null; ps.rows = []; render(); return; }
        var ord = P.shownOrder(state()), i = ord.indexOf(ps.tab) + m.step; if (i >= 0 && i < ord.length) go(ord[i]);
      }
      else if (m.tab) go(m.tab, m.qi, m.pol);
      else if (m.sub) setSub(m.sub);
      else if (m.pil) setPil(m.pil, false);
      else if (m.line) setRows([m.line], false);
    });
  }

  /* ---------- Studio 3.9.3 (Paul 05/12, item 5, option A): the LIVE FACT FIND panel ----------
     A green "Fact Find" tab at the end of the tabs opens the client's linked Fact Find INSIDE the Presentation (no Chrome tab, no window), sectioned as the Fact Find is, with its sections down the left. Read-only until Edit;
     then the boxes are changed by TYPING (this panel has no microphone, no dictation and no speech: the Fact Find page keeps all its voice features). A changed box turns amber. Save to the Fact Find writes the SAME file
     (OV.app.saveFactFindText: renamed in place "- updated dd.mm.yy", never copied) and the overview fills from it at once (a figure a document gives still wins). Close, Esc or another tab closes the panel; with unsaved
     changes it is blocked with a message (Save to the Fact Find, or Discard changes). The logic (what is shown, what is written) is OV.ffpanel. */
  var ff = { open: false, sec: null, edit: false, edits: {}, orig: {}, msg: '', warn: false };
  function FFS() { return window.FF && FF.schema; }
  function ffText() { return OV.app && OV.app.ffText; }
  function ffDirty() { return Object.keys(ff.edits).some(function (k) { return ff.edits[k] !== ff.orig[k]; }); }
  function ffKey(it, r, c) { return it.kind === 'list' ? 'l:' + it.key + ':' + r.idx + ':' + c.k : 'f:' + it.id; }
  function ffInput(key, val, opts, free, area, type) {
    var v = ff.edits.hasOwnProperty(key) ? ff.edits[key] : val, a = ' data-ffk="' + esc(key) + '" aria-label="' + esc(key) + '"';
    if (area || type === 'area') return '<textarea class="ffin" rows="3"' + a + '>' + esc(v) + '</textarea>';
    if (opts && opts.length && !free && type !== 'multi') {
      var list = [''].concat(opts); if (v && list.indexOf(v) < 0) list.push(v);
      return '<select class="ffin"' + a + '>' + list.map(function (o) { return '<option' + (o === v ? ' selected' : '') + ' value="' + esc(o) + '">' + esc(o || '(not answered)') + '</option>'; }).join('') + '</select>';
    }
    return '<input type="text" class="ffin" value="' + esc(v) + '"' + a + '>';
  }
  function ffShown(key, val) { var v = ff.edits.hasOwnProperty(key) ? ff.edits[key] : val; return v ? esc(v) : '<span class="ffempty">-</span>'; }
  function ffChanged(key) { return ff.edits.hasOwnProperty(key) && ff.edits[key] !== ff.orig[key]; }
  function ffBody(sec) {
    return sec.items.map(function (it) {
      if (it.kind === 'head') return '<h4 class="ffh">' + esc(it.title) + '</h4>';
      if (it.kind === 'field') {
        var k = 'f:' + it.id; ff.orig[k] = it.value;
        return '<div class="fff' + (it.type === 'area' ? ' wide' : '') + (ffChanged(k) ? ' ffchg' : '') + '" data-ffbox="' + esc(k) + '"><label>' + esc(it.label) + (it.ro ? ' <small>(worked out by the Fact Find)</small>' : '') + '</label>' +
          (ff.edit && !it.ro ? ffInput(k, it.value, it.opts, it.free, false, it.type) : '<div class="ffv">' + ffShown(k, it.value) + '</div>') + '</div>';
      }
      var head = '<tr>' + it.cols.map(function (c) { return '<th>' + esc(c.label) + '</th>'; }).join('') + '</tr>';
      var rows = it.rows.length ? it.rows.map(function (r) {
        return '<tr>' + it.cols.map(function (c) { var k = ffKey(it, r, c); ff.orig[k] = OV.ffpanel.str(r.d[c.k]); return '<td class="' + (ffChanged(k) ? 'ffchg' : '') + '" data-ffbox="' + esc(k) + '">' + (ff.edit ? ffInput(k, ff.orig[k], c.opts, c.free, c.area) : ffShown(k, ff.orig[k])) + '</td>'; }).join('') + '</tr>';
      }).join('') : '<tr><td colspan="' + it.cols.length + '" class="ffempty">None recorded.</td></tr>';
      return '<div class="ffl"><h4 class="ffh">' + esc(it.title) + '</h4><div class="fflw"><table class="fft"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div></div>';
    }).join('');
  }
  function paintFF() {
    var el = $('#pFF'), main = $('#pMain'); if (!el) return;
    el.hidden = !ff.open; if (main) main.hidden = ff.open;
    if (!ff.open) { el.innerHTML = ''; return; }
    var t = ffText(), S = FFS(), j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
    var name = (state().factFind && state().factFind.file) || '';
    var bar = '<div class="ffbar"><b>Fact Find</b><small>' + esc(name) + '</small><span class="sp"></span>' + (ff.msg ? '<span class="ffmsg' + (ff.warn ? ' warn' : '') + '" role="status">' + esc(ff.msg) + '</span>' : '') +
      (j && S ? (ff.edit ? '<button type="button" class="pb ffsave" data-ffact="save">Save to the Fact Find</button>' + (ffDirty() ? '<button type="button" class="pb" data-ffact="discard">Discard changes</button>' : '<button type="button" class="pb" data-ffact="view">Stop editing</button>') : '<button type="button" class="pb ffedit" data-ffact="edit">Edit</button>') : '') +
      '<button type="button" class="pb" data-ffact="close">Close &#10005;</button></div>';
    if (!j || !S) { el.innerHTML = bar + '<div class="ffnone">' + esc(!S ? 'The Fact Find’s form could not be loaded on this page.' : 'No Fact Find is linked to this overview yet. Close the Presentation and use Link Fact Find… at the top of the Studio.') + '</div>'; return; }
    var secs = OV.ffpanel.model(j, S); if (!ff.sec || !secs.some(function (x) { return x.id === ff.sec; })) ff.sec = secs.length ? secs[0].id : null;
    var cur = secs.filter(function (x) { return x.id === ff.sec; })[0];
    var nav = '<nav class="ffnav">' + secs.map(function (x) { var chg = Object.keys(ff.edits).some(function (k) { return ffChanged(k) && x.items.some(function (it) { return (it.kind === 'field' && k === 'f:' + it.id) || (it.kind === 'list' && k.indexOf('l:' + it.key + ':') === 0); }); }); return '<button type="button" class="ffsec' + (x.id === ff.sec ? ' on' : '') + (chg ? ' ffchg' : '') + '" data-ffact="sec" data-s="' + esc(x.id) + '">' + esc(x.title) + '</button>'; }).join('') + '</nav>';
    el.innerHTML = bar + '<div class="ffwrap">' + nav + '<div class="ffpage' + (ff.edit ? ' editing' : '') + '"><h3>' + esc(cur ? cur.title : '') + '</h3>' + (cur ? ffBody(cur) : '') + '</div></div>';
  }
  function openFF() { ff.open = true; ff.msg = ''; ff.warn = false; render(); }
  /* closes the panel unless typed changes are not saved: then it stays, with the message */
  function closeFF(force) {
    if (!ff.open) return true;
    if (!force && ffDirty()) { ff.msg = 'Unsaved changes in the Fact Find: Save to the Fact Find, or Discard changes, before you leave this panel.'; ff.warn = true; paintFF(); return false; }
    ff = { open: false, sec: ff.sec, edit: false, edits: {}, orig: {}, msg: '', warn: false }; render(); return true;
  }
  function saveFF() {
    var t = ffText(), S = FFS(); if (!t || !S) return Promise.resolve(false);
    var edits = Object.keys(ff.edits).filter(function (k) { return ff.edits[k] !== ff.orig[k]; }).map(function (k) {
      var p = k.split(':'); return p[0] === 'f' ? { kind: 'f', id: p.slice(1).join(':'), v: ff.edits[k] } : { kind: 'l', list: p[1], idx: +p[2], col: p.slice(3).join(':'), v: ff.edits[k] };
    });
    var res; try { res = OV.ffpanel.apply(t, edits, S); } catch (e) { ff.msg = 'Not saved: ' + (e.message || e); ff.warn = true; paintFF(); return Promise.resolve(false); }
    if (!res.changes.length) { ff.edit = false; ff.edits = {}; ff.msg = 'Nothing was changed.'; ff.warn = false; render(); return Promise.resolve(true); }
    ff.msg = 'Saving…'; ff.warn = false; paintFF();
    return OV.app.saveFactFindText(res.text).then(function (r) {
      ff.edit = false; ff.edits = {}; ff.msg = 'Saved to the Fact Find (' + r.name + '): ' + res.changes.length + (res.changes.length === 1 ? ' change' : ' changes') + '. The overview is updated from it.'; ff.warn = false; render(); return true;
    }, function (e) { ff.msg = 'Not saved: ' + ((e && e.message) || 'the Fact Find could not be written') + '. Your changes are still here.'; ff.warn = true; paintFF(); return false; });
  }
  function onFFClick(el) {
    var a = el.getAttribute('data-ffact');
    if (a === 'sec') { ff.sec = el.getAttribute('data-s'); paintFF(); }
    else if (a === 'edit') { ff.edit = true; ff.msg = ''; ff.warn = false; paintFF(); }
    else if (a === 'view') { ff.edit = false; ff.edits = {}; ff.msg = ''; paintFF(); }
    else if (a === 'discard') { ff.edits = {}; ff.edit = false; ff.msg = 'Changes discarded.'; ff.warn = false; paintFF(); }
    else if (a === 'save') saveFF();
    else if (a === 'close') closeFF();
  }
  function onFFInput(el) {
    var k = el.getAttribute('data-ffk'); ff.edits[k] = el.value;
    var box = el.closest('[data-ffbox]'); if (box) box.classList.toggle('ffchg', ff.edits[k] !== ff.orig[k]);
    var nb = $('#pFF [data-ffact="view"], #pFF [data-ffact="discard"]');
    if (nb && (nb.getAttribute('data-ffact') === 'view') === ffDirty()) paintBarOnly();
  }
  function paintBarOnly() {          // the bar's buttons follow (Stop editing / Discard changes) without drawing the boxes again (the box being typed in keeps its focus)
    var b = $('#pFF .ffbar'); if (!b) return;
    var x = b.querySelector('[data-ffact="view"], [data-ffact="discard"]'); if (!x) return;
    if (ffDirty()) { x.setAttribute('data-ffact', 'discard'); x.textContent = 'Discard changes'; } else { x.setAttribute('data-ffact', 'view'); x.textContent = 'Stop editing'; }
  }

  /* ---------- the screen's chrome and the clicks ---------- */
  function build() {
    root = document.createElement('div'); root.className = 'pres'; root.id = 'pres'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Presentation');
    root.innerHTML = '<div class="pbar"><img class="plogo" src="assets/logo.png" alt="Wealth Revolution"><div class="pwho" id="pWho"></div><span class="sp"></span><span class="pkstate" id="pKpState"></span>' +
      keySwitch() +
      '<button type="button" class="ptab fftab" id="pFFTab" data-act="ffpanel" title="The client\u2019s Fact Find, inside the Presentation">Fact Find</button>' +
      '<button type="button" class="pb" id="pBtnFull" title="Fill the whole screen with the Presentation: the client sees no Chrome tabs, address bar or bookmarks">Full screen</button>' +
      '<button type="button" class="pb" id="pBtnClose" title="Back to the overview (Esc)">Close &#10005;</button></div><div class="ptabs" id="pTabs"></div>' +
      '<div class="pmain" id="pMain"><div class="pstage" id="pStage"><div class="pslide" id="pSlide"></div></div><aside class="ppanel" id="pPanel" hidden></aside></div><div class="pff" id="pFF" hidden></div><div class="pstmenu" id="pStMenu" role="menu" hidden></div><div class="pstmsg" id="pStMsg" role="status" hidden></div>';
    document.body.appendChild(root);
    root.addEventListener('click', function (ev) {
      var vw = ev.target.closest('[data-vw]');                                                       // a View button: the document opens inside the page (a click on it never opens the row behind it)
      if (vw) { ev.preventDefault(); ev.stopPropagation(); if (OV.view) OV.view.open(vw.getAttribute('data-vw'), vw, 'pres'); return; }
      var tr = ev.target.closest('tr[data-keys]'), el = ev.target.closest('[data-act]'), hd = ev.target.closest('th[data-pil]'), act = el && el.getAttribute('data-act');
      var ptw = ev.target.closest('.ptw[data-std]'); if (ptw) ps.at = +ptw.getAttribute('data-std');          // Studio 3.5.2 (item 6): the table clicked decides whose key points show
      if (act === 'stset') { stSet(el.getAttribute('data-q'), el.getAttribute('data-v')); return; }          // Studio 3.9.4 (item 1a)
      if (act === 'stundo') { if (st.undo) stSet(st.undo.qid, null, st.undo.prev); return; }
      if (act === 'stmenu') { ev.stopPropagation(); if (st.menu === el.getAttribute('data-q')) stMenuClose(); else stMenuOpen(el); return; }
      if (st.menu) stMenuClose();
      var ffa = ev.target.closest('[data-ffact]'); if (ffa) { onFFClick(ffa); return; }          // Studio 3.9.3: the Fact Find panel
      if (ev.target.closest('#pFF')) return;
      if (ev.target.closest('#pBtnClose')) { if (closeFF()) close(); return; }
      if (ev.target.closest('#pBtnFull')) { toggleFs(); return; }
      if (!act && hd) { setPil(hd.getAttribute('data-pil'), true); return; }
      if (!act && !tr) return;
      if (act === 'ffpanel') { if (!ff.open) openFF(); return; }
      if (ff.open && (act === 'tab' || act === 'blk' || act === 'svgo' || act === 'cq') && !closeFF()) return;          // another tab closes the panel (blocked while typed changes are not saved)
      if (act === 'tab') { var tb = P.firstBlock(state(), el.getAttribute('data-tab')); if (tb) go(tb); }
      else if (act === 'cq') go(el.getAttribute('data-b'), +el.getAttribute('data-i') || 0);          // Studio 3.10.21 (item 10)
      else if (act === 'blk') go(el.getAttribute('data-b'));
      else if (act === 'svgo') go(el.getAttribute('data-b'), +el.getAttribute('data-i'));          // Studio 3.9.2
      else if (act === 'keys') setKeys(!ps.keys);
      else if (act === 'ppg') setPage(+el.getAttribute('data-pg'));          // Studio 3.10.49: a page's own sub-tab (a long page split, never shrunk)
      else if (act === 'svtab') { var sb = el.getAttribute('data-b'), si = +el.getAttribute('data-i'), sm = el.getAttribute('data-m'), sk = ps.sub; if (sb !== ps.tab || si !== ps.qi) go(sb, si); ps.svm = sm; ps.sub = sk === 'cmpr' || sk === 'uw' || sk === 'red' ? sk : 'quote'; ps.pil = null; ps.rows = []; if (ps.sub !== 'quote' && !setSub(ps.sub)) ps.sub = 'quote'; render(); }          // Studio 3.10.40: one tab per servicing quote
      else if (act === 'q') { ps.svm = null; ps.qi = +el.getAttribute('data-i'); ps.sub = 'quote'; ps.pil = null; ps.rows = []; render(); }
      else if (act === 'sub') setSub(el.getAttribute('data-s'));
      else if (act === 'nsub') { ps.sub = el.getAttribute('data-s'); ps.pil = null; ps.rows = []; render(); }
      else if (act === 'tview') { openTerms(el.getAttribute('data-k')); }          // Studio 3.9.1
      else if (act === 'appq') { if (OV.app && OV.app.openApplication) OV.app.openApplication(el.getAttribute('data-p')); }          // Studio 4.0
      else if (act === 'tsee') { var tk = el.getAttribute('data-k'); ps.termsOpen = ps.termsOpen || {}; ps.termsOpen[tk] = !ps.termsOpen[tk]; render(); }
      else if (act === 'exw') { var xk = el.getAttribute('data-k'); ps.exShut[xk] = !ps.exShut[xk]; render(); }
      else if (act === 'pil') setPil(el.getAttribute('data-p'), true);
      else if (act === 'pol') go(ps.tab === 'business' ? 'business' : 'policies', undefined, +el.getAttribute('data-i'));
      else if (act === 'psub') { ps.sub = el.getAttribute('data-s'); ps.pil = null; ps.rows = []; render(); }          // Studio 3.9.1: a policy's sub-tabs
      else if (act === 'pcmp') { go(ps.tab === 'business' ? 'business' : 'policies', undefined, +el.getAttribute('data-i')); ps.sub = 'cmp'; render(); }
      else if (act === 'polall') { ps.pol = null; ps.pil = null; ps.rows = []; render(); }
      else if (act === 'poltab') { var pk = el.getAttribute('data-k'); ps.pol = pk === 'all' ? null : pk === 'legacy' ? 'legacy' : +pk; ps.sub = 'quote'; ps.pil = null; ps.rows = []; render(); }          // Studio 3.10.2 (item 3)
      else if (tr) { var keys = tr.getAttribute('data-keys').split('|'); setRows([keys[keys.length - 1]], true); }
    });
    root.addEventListener('input', function (ev) { var t = ev.target.closest && ev.target.closest('[data-ffk]'); if (t) onFFInput(t); });
    root.addEventListener('change', function (ev) { var t = ev.target.closest && ev.target.closest('[data-ffk]'); if (t) onFFInput(t); });
    window.addEventListener('resize', function () { if (open) fit(); });
    document.addEventListener('ov-view-painted', function () { if (open) fit(); });          // Studio 3.9.2: the View buttons' labels can change after the slide was sized
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (n) { document.addEventListener(n, onFs); });
    document.addEventListener('keydown', function (ev) {
      if (!open) return;
      if (ff.open) {          // Studio 3.9.3: in the Fact Find panel Esc closes the panel (blocked while changes are not saved); the arrow keys move the cursor in a box, never the slides
        if (ev.key === 'Escape') { ev.preventDefault(); closeFF(); }
        return;
      }
      if (st.menu && ev.key === 'Escape') { ev.preventDefault(); stMenuClose(); return; }          // Studio 3.9.4: Esc closes the status list first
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
    ps = { tab: 'map', qi: 0, sub: 'quote', pil: null, rows: [], pol: null, keys: false, exShut: {}, svm: null }; ff = { open: false, sec: null, edit: false, edits: {}, orig: {}, msg: '', warn: false };
    paintSwitch(); render(); setTimeout(fit, 30); paintFs();
    if (OV.view && OV.view.warm) OV.view.warm();                                                          // a click opened this: the client's files are listed (no question to Chrome) so a button that cannot open its file is not shown
    if (wantFull === true) enterFs();                                                                   // "Present full screen": this click is what lets the browser do it
    refreshKeyPoints(!kp);                                                                          // the click that opened this is what lets the browser ask, and only when nothing is kept yet
  }
  function close() {
    if (!open) return;
    if (ff.open && !closeFF()) return;          // Studio 3.9.3: the Presentation does not close over unsaved Fact Find changes
    stMenuClose();
    exitFs(); open = false; root.hidden = true; document.body.style.overflow = prevOverflow;
  }
  var btn = $('#btnPresent'); if (btn) btn.addEventListener('click', function () { openPres(); });
  var btnFull = $('#btnPresentFull'); if (btnFull) btnFull.addEventListener('click', function () { openPres(true); });
  OV.present = { open: openPres, close: close, enterFullScreen: enterFs, exitFullScreen: exitFs, toggleFullScreen: toggleFs, get isFullScreen() { return !!fsEl() && fsEl() === root; }, get isOpen() { return open; }, get ps() { return ps; }, applyMoves: applyMoves, go: go, setKeys: setKeys, loadKeyPoints: loadKeyPoints, refreshKeyPoints: refreshKeyPoints, get keyPoints() { return kp; }, kpText: kpText, render: render, get ff() { return ff; }, openFF: openFF, closeFF: closeFF, saveFF: saveFF };
})();
