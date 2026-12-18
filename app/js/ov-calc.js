/* The Client Overview's figures: everything the page works out (nobody types them). Totals of a quote or a policy, the policies of block 1 (with an issued quote moved in), the group benefits, the personal
   investments, the shortfall (block 4) and the "compared with what you have now" table. The screen, the PDF and the Presentation all take their figures from here, so they cannot disagree.
   A figure is a number, null (not known yet), or the text "N/A" / "Not found" (docs/OVERVIEW-DATA-CONTRACT.md section 2). Loads in the browser (window.OV.calc) and in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./ov-schema.js'));
  else { root.OV = root.OV || {}; root.OV.calc = factory(root.OV.schema); }
})(typeof self !== 'undefined' ? self : this, function (schema) {
  var P = schema.PILLARS;
  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function r2(n) { return Math.round(n * 100) / 100; }
  /* Capitals, accents and repeated spaces do not matter when two names are compared. */
  function norm(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  /* R1,034,800 and R637.85: cents only when there are some; a thousands comma; no space after the R (it is never split over two lines: the screen keeps it together). */
  function fmtR(n) {
    if (!isNum(n)) return '';
    var a = Math.abs(n), s = a.toFixed(2), p = s.split('.');          /* Studio 3.10 (Paul, item 6): two decimals on EVERY rand amount, cover amounts too (was: whole rands without cents) */
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (n < 0 ? '-' : '') + 'R' + p.join('.');
  }
  /* Studio 3.0 (spec 8 parts 1 and 2): the kind chip and the heading of every quote, "<Insurer> <kind label> <CP number> · <date> · R<premium> p.m.". */
  var KIND_LABEL = { svfna: 'Servicing FNA', svshortfall: 'Servicing shortfall', svreduced: 'Servicing reduced', svincrease: 'Straight increase', svreduction: 'Straight reduction', svchange: 'Servicing change', fna: 'FNA', shortfall: 'Shortfall', reduced: 'Reduced', comparative: 'Comparative' };
  function kindLabel(q) { return q && q.counterOf ? colLabel(q) : (q && KIND_LABEL[q.kind]) || 'Quote'; }
  /* Studio 3.10.49 item 2: a counter offer's chip, heading and tab read 'Counter offer (COL)', a reduced one 'Reduced COL' (Studio, PDF, Presentation; new business and servicing alike) */
  function colLabel(q) { return q && q.reducedFrom ? 'Reduced COL' : 'Counter offer (COL)'; }
  /* Studio 3.5.5 (Paul, 3 December: "the number and the date on everything"): a quote's number as the insurer calls it (BrightRock's Cover Proposal: "CP 100200300"; another insurer's "Quote 123"), else a plain words gap. */
  function cpRef(q) { var n = String(q && q.number != null ? q.number : '').trim(), br = /bright/i.test((q && q.insurer) || ''); return n ? (br ? 'CP ' : 'Quote ') + n : (br ? 'CP number not on file' : 'quote number not on file'); }
  function dateRef(d, gap) { var x = String(d == null ? '' : d).trim(); return x || gap || 'date not on file'; }
  /* The quote's own identity: "<Insurer> <kind> CP <number> · <date compiled>" (the same on the Studio, the PDF and the Presentation). */
  function quoteId(q) { return [tradeName(q.insurer), kindLabel(q), cpRef(q)].filter(Boolean).join(' ') + ' \u00b7 ' + dateRef(q.date); }
  /* A servicing quote names the policy it is on as well: "on BrightRock policy 700100200" (the policy as the page has it, else the number the folder or the reading gave). */
  function onPolicyRef(q, state) {
    if (!isServicing(q)) return '';
    var it = state ? servicingPolicy(state, q) : null, o = (q && q.onPolicy) || {}, ins = (it && it.insurer) || o.insurer || q.insurer, no = String((it && it.policyNo) || o.number || '').trim();
    return 'on ' + [tradeName(ins), 'policy', no || 'number not on file'].filter(Boolean).join(' ');
  }
  /* Studio 3.10.53 (item 3a, Paul 16/12 15:07): 'Why this quote', typed by Paul on the quote (why a second quote was needed), shown under it in the PDF and in the Presentation; '' when none */
  /* Studio 3.10.57 (Paul 17/12 09:54): 'Cancellation in progress - fully cancelled by dd/mm/yyyy' under a policy whose cancellation is requested, not confirmed by the insurer (Studio, PDF, Presentation): the date Paul typed, else the
     request's signed / sent date, else no date. '' for any other policy. */
  /* Studio 3.10.57 (Paul 17/12 10:15): the date is the date the policy will be FULLY CANCELLED: Paul's typed 'Fully cancelled by' (fullBy), else the effective / end date a cancellation document prints (ends);
     never the date the request was signed or sent. */
  function cancelText(it) { var c = it && it.cancelling; if (!c || it.removed) return ''; var d = String(c.fullBy || c.ends || '').trim(); return 'Cancellation in progress' + (d ? ' - fully cancelled by ' + d : ''); }
  var CANCEL_MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function cancelDate(t) {
    var m = /^\s*:?\s*(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4}|\d{2})\b/.exec(t), d, mo, y;
    if (m) { d = +m[1]; mo = +m[2]; y = +m[3]; }
    else if ((m = /^\s*:?\s*(\d{4})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\b/.exec(t))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = /^\s*:?\s*(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\s+(\d{4})\b/.exec(t)) && CANCEL_MONTHS[m[2].slice(0, 3).toLowerCase()]) { d = +m[1]; mo = CANCEL_MONTHS[m[2].slice(0, 3).toLowerCase()]; y = +m[3]; }
    else return '';
    if (y < 100) y += 2000; if (!(d >= 1 && d <= 31 && mo >= 1 && mo <= 12 && y >= 2000 && y <= 2100)) return '';
    return (d < 10 ? '0' : '') + d + '/' + (mo < 10 ? '0' : '') + mo + '/' + y;
  }
  /* The effective / end date a cancellation document prints after words that say WHEN THE POLICY ENDS ('effective date', 'cancellation date', 'date of cancellation', 'cancelled with effect from', 'end date',
     'will be cancelled on / from', 'cover ends on'); a date after 'signed', 'date signed', 'date:' alone or any other word is never taken. The latest such date, or ''. */
  var CANCEL_END_WORDS = /(effective\s+date(?:\s+of\s+(?:the\s+)?cancellation)?|cancellation\s+(?:effective\s+)?date|date\s+of\s+cancellation|(?:cancel(?:l?ed|lation)|terminat(?:ed|ion))\s+(?:will\s+be\s+effective\s+|is\s+effective\s+|takes?\s+effect\s+|with\s+effect\s+)?(?:on|from|as\s+(?:of|at))|with\s+effect\s+from|end\s+date|(?:cover|policy)\s+(?:will\s+)?(?:end|ends|cease|ceases|terminates?)\s+(?:on|from)|(?:will\s+be|to\s+be)\s+cancell?ed\s+(?:on|from|by)|last\s+day\s+of\s+cover)/gi;
  function cancelEnd(text) {
    var t = String(text || '').replace(/\s+/g, ' '), m, best = '', key = function (d) { return d ? d.slice(6) + d.slice(3, 5) + d.slice(0, 2) : ''; };
    CANCEL_END_WORDS.lastIndex = 0;
    while ((m = CANCEL_END_WORDS.exec(t))) { var d = cancelDate(t.slice(m.index + m[0].length, m.index + m[0].length + 40)); if (d && key(d) > key(best)) best = d; }
    return best;
  }
  function whyText(q) { return String((q && q.why) || '').replace(/\s+/g, ' ').trim(); }
  /* Studio 3.10.59 (item 1, Paul 17/12 15:06): a 'Why this quote' written before a change is flagged, never changed. whyBase (saved) = what the reason was written against: the quote's status choice and the quote numbers
     it names that were SHOWN then. A number that named no shown quote (a policy number, a date) is not kept, so it never flags. */
  function whyNums(t) { var out = []; (String(t || '').match(/\d[\d ]{3,}\d/g) || []).forEach(function (m) { var d = m.replace(/\D/g, ''); if (d.length >= 5 && out.indexOf(d) < 0) out.push(d); }); return out; }
  function whyNow(state, q) {
    var shown = state ? allQuotes(state).filter(function (o) { return o && o !== q && !o.removed; }) : [];
    return { status: statusChoice(q), refs: whyNums(whyText(q)).filter(function (n) { return shown.some(function (o) { return String(o.number == null ? '' : o.number).replace(/\D/g, '') === n; }); }) };
  }
  function whyMark(state, q) { if (!q) return; if (whyText(q)) q.whyBase = whyNow(state, q); else delete q.whyBase; }          // typed, cleared or 'Still correct'
  function whyBaseAll(state) { if (state) rawAll(state).forEach(function (q) { if (q && whyText(q) && (!q.whyBase || typeof q.whyBase !== 'object')) whyMark(state, q); }); }          // a reason saved before 3.10.59: today's status and numbers, no false amber
  function whyStale(state, q) {
    var b = q && whyText(q) && q.whyBase; if (!b || typeof b !== 'object') return null;
    var now = whyNow(state, q), out = [];
    if (b.status && b.status !== now.status) { var c = STATUS_CHOICES.filter(function (x) { return x.id === now.status; })[0]; out.push('the status changed to ' + (c ? c.l : now.status)); }
    (Array.isArray(b.refs) ? b.refs : []).forEach(function (n) { if (now.refs.indexOf(String(n)) >= 0) return; var o = rawAll(state).concat(allRemoved(state)).filter(function (x) { return String(x.number == null ? '' : x.number).replace(/\D/g, '') === String(n); })[0]; out.push((o ? cpRef(o) : (/bright/i.test(q.insurer || '') ? 'CP ' : 'quote ') + n) + ' was removed or is no longer shown'); });
    return out.length ? out : null;
  }
  function allRemoved(state) { return schema.QUOTE_KINDS.reduce(function (a, k) { var b = state && state.blocks && state.blocks[schema.blockOfQuote[k]]; return a.concat(((b && b.quotes) || []).filter(function (q) { return q && q.removed; })); }, []); }
  /* Studio 3.10.53 (item 3b, Paul 16/12 15:07): the quote's start (its printed effective date, or the date typed) beside its premium: "... · R2 420.00 p.m. · Starts 01/02/2027" (Studio, PDF, Presentation) */
  function startsText(q) { var d = String((q && q.startDate) || '').trim(); return d ? 'Starts ' + d : ''; }
  function quoteHeading(q, state) { var on = onPolicyRef(q, state), st = startsText(q); return quoteId(q) + (on ? ' \u00b7 ' + on : '') + (isNum(q.premium) ? ' \u00b7 ' + fmtPrem(q.premium) + ' p.m.' : '') + (st ? ' \u00b7 ' + st : ''); }
  /* The FNA the Needs & shortfall page is worked from, with its number and date, and Paul's sentence (30 November) when it is from an earlier review:
     "BrightRock FNA CP 100200300 · 12/12/2025 - no 2026 FNA on file, the latest FNA is from 2025". */
  function fnaHeadline(state, fs) {
    if (!fs || !fs.quote) return 'No FNA on file.';
    var q = fs.quote, d = schema.parseDMY(q.date), yr = schema.reviewYear(state);
    return quoteId(q) + (fs.last ? ' - no ' + yr + ' FNA on file, the latest FNA is from ' + (d ? d.y : 'an earlier year') : '');
  }
  /* A policy's identity: "<Insurer> <policy number> · Start <date of commencement>". */
  function policyId(it) { return [tradeName(it && it.insurer) || 'Policy', String((it && it.policyNo) || '').trim() || 'policy number not on file'].join(' ') + ' \u00b7 ' + (it && it.doc ? 'Start ' + String(it.doc).trim() : 'start date not on file'); }
  function polName(it) { return [tradeName(it && it.insurer) || 'Policy', String((it && it.policyNo) || '').trim() || 'policy number not on file'].join(' '); }
  function polStart(it) { return it && it.doc ? 'Start ' + String(it.doc).trim() : 'Start date not on file'; }
  /* An investment's or retirement fund's identity: "<Provider> <contract number> · Start <date>" (else the date its value is from). */
  function contractId(it) {
    var x = it || {}, vs = x.valueSource || x.source || null, vd = x.valueDate || x.date || (vs && vs.date) || x.statementDate;
    return [tradeName(x.provider) || 'Investment', String(x.policyNo || '').trim() || 'contract number not on file'].join(' ') + ' \u00b7 ' + (x.startDate ? 'Start ' + String(x.startDate).trim() : vd ? 'value at ' + String(vd).trim() : 'date not on file');
  }
  /* A premium, a monthly amount or a value (spec 4.2): R, thousands comma, 2 decimals. */
  function fmtPrem(n) { if (!isNum(n)) return ''; var p = Math.abs(n).toFixed(2).split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','); return (n < 0 ? '-' : '') + 'R' + p.join('.'); }
  /* Studio 3.1: the ABI of a policy or quote as ONE text, the same in the Studio, the PDF and the Presentation: the item's own ABI, else each line's ABI in turn ("5% / 0% / 3% / 3%"), else empty. */
  function abiList(it) { if (!it) return ''; var v = stdRows(it).map(function (l) { return abiVal(l, it); }).filter(isNum); return v.length ? v.map(fmtPct).join(' / ') : (isNum(it.abi) ? fmtPct(it.abi) : (abiWordOf(it) || '')); }          /* Studio 3.4: each need's ABI (base + tracker), in the standard order; a debt has none */
  /* Studio 3.1: a contributions total when a fund has no payslip: "POI needed" when nothing is known, else the amount p.m. and the note. */
  function poiTotal(v, poi, note) { if (v === 'N/A' || v === 'Not on file') return v; return poi && !(isNum(v) && v > 0) ? 'POI needed' : !isNum(v) ? 'Not on file' : fmtPrem(v) + ' p.m.' + (poi ? note : ''); }          // 3.10.17 (e): never R0.00 for nothing
  function fmtPct(n) { return isNum(n) ? String(Math.round(n * 100) / 100) + '%' : ''; }
  /* The ACI as the document words it ("7.5% + age rater": every insurer has its own terms); a document that gives only a figure reads "10% fixed". */
  function fmtAci(x) {
    if (!x) return '';
    var t = typeof x.aciText === 'string' ? x.aciText.trim() : '';
    if (!t && Array.isArray(x.lines)) { var w = x.lines.filter(function (l) { return l && !l.removed && typeof l.aciText === 'string' && l.aciText.trim(); })[0]; if (w) t = w.aciText.trim(); }          // a file whose lines carry the words (the skill may write them there): the quote shows them too, so the top and the lines always read the same
    if (t) return t;
    return isNum(x.aci) ? fmtPct(x.aci) + ' fixed' : (x.aci === 'N/A' || x.aci === 'Not found' ? x.aci : '');
  }
  /* Studio 3.10.9 (item 5): a current policy's ACI cell is short, as printed ("Age rated", "10% fixed", "7.5% + age rated"), never a long sentence broken in the narrow column; the full wording stays in the details */
  function aciShort(t) {
    var s = String(t || '').trim(); if (!s || s.length <= 18) return s;
    var pc = /(\d+(?:[.,]\d+)?)\s*%/.exec(s), age = /age[\s-]*(rat|adjust|relat|bas)|with\s+(?:(?:your|the|his|her)\s+)?age\b|age\s+next\s+birthday|grows?\s+older|gets?\s+older/i.test(s)          /* Studio 3.10.9 (audit fault 4): "Each year with age and ..." is age rated */, fx = /fixed|level/i.test(s);
    if (age) return pc ? pc[1].replace(',', '.') + '% + age rated' : 'Age rated';
    if (pc) return pc[1].replace(',', '.') + '%' + (fx ? ' fixed' : '');
    var w = s.split(/[.;(]/)[0].trim().split(/\s+/), o = ''; for (var i = 0; i < w.length && (o + ' ' + w[i]).trim().length <= 22; i++) o = (o + ' ' + w[i]).trim(); return (o || w[0]) + '\u2026';          /* whole words only, the full wording in the details and on hover */
  }
  /* What a cell shows: a number as rand, "N/A" and "Not found" as they are, nothing known as an empty string. */
  function show(v) { return isNum(v) ? fmtR(v) : (v === 'N/A' || v === 'Not found' ? v : ''); }

  /* ---------- Studio 3.0: the display standard (docs/OVERVIEW-STUDIO-SPEC.md section 4), ONE set of rules for the screen, the PDF and the Presentation ----------
     The benefit map (4.1): the cells that are NOT part of a need. Such a cell that is empty or holds 0 shows N/A (a real amount the document prints is always shown). A figure the document should give and does not shows
     "Not on document" (amber; the saved file keeps "Not found"). A policy of any other insurer is one "other" row: nothing is N/A there. */
  var NOT_PART = { household: ['life', 'sev'], child: ['sev', 'ip', 'waiting'], debt: ['sev', 'ip'], death: ['sev', 'lsd', 'ip', 'waiting'], dread: ['life', 'lsd', 'ip', 'waiting'] };
  var NOT_ON_DOC = 'Not on document';
  function notPart(type, pid) { return (NOT_PART[type] || []).indexOf(pid) >= 0; }
  /* What one cell of a need line shows: a number, "N/A", "Not on document", or null (blank). */
  function cellVal(l, pid, k, owner) {
    var v = lineVal(l, pid, k);
    if (owner && !owner.kind && Array.isArray(owner.lines) && l && k === 'monthly' && (pid === 'life' || pid === 'lsd') && (l.type === 'household' || l.type === 'child' || l.type === 'death') && (v === null || v === undefined || v === '' || v === 0 || v === 'Not found')) return 'N/A';          /* Studio 3.8.1 (Paul, item 2): a CURRENT POLICY's need with no income portion (none printed, or R0) does not have one: N/A, never R0.00, never Not available */
    if (owner && noInfo(owner, l, pid, k)) return NO_INFO;          // Studio 3.2 (item 10): never R0, never Not found
    if (v === 'N/A') return 'N/A';
    if (l && notPart(l.type, pid) && (!isNum(v) || v === 0)) return 'N/A';
    if (l && l.type === 'household' && pid === 'ip' && v === 0) return 'N/A';
    if (l && l.type === 'household' && pid === 'ip' && k === 'monthly' && owner && Array.isArray(owner.lines) && (v === null || v === undefined || v === '') && !activeLines(owner).some(function (x) { var c = x.ip; return c && typeof c === 'object' && isNum(c.monthly) && c.monthly > 0; })) return 'N/A';          /* Studio 3.5: a policy with no income protector at all: N/A, never an empty box */          // Studio 3.1 (ruling 13a, spec 4.1): a household income protector printed as R0 is shown N/A, never R0
    if (v === 'Not found') return NOT_ON_DOC;
    return v;
  }
  /* The waiting period: as the document prints it; N/A where it is not part of the need, or where the document prints none on a need line. */
  /* Studio 3.10.10 (Fault B, Paul's rule): a current policy's Waiting period cell shows only the number and unit ("1 month"), never the words "waiting period", never two periods joined (the income protector's own, the first) */
  function waitShort(t) {
    var x = String(t == null ? '' : t).trim(); if (!x || x === 'N/A' || x === NOT_ON_DOC) return x;
    var re = /(\d+)\s*(day|week|month|year)s?/i, m = re.exec(x.split(/;|,|\band\b/i)[0]) || re.exec(x);
    return m ? m[1] + ' ' + m[2].toLowerCase() + (m[1] === '1' ? '' : 's') : x.replace(/\s*waiting\s*periods?\s*/ig, ' ').trim();
  }
  /* Studio 3.10.10 (Fault B): a current policy's ACI cell shows only the percentage (a fixed increase) or "Age rated"; a COVER (benefit) increase is the ABI, never the ACI */
  function isCoverIncrease(t) { var x = String(t || ''); return /(cover|benefit)\s*increase|increase\s*(in|of)\s*(cover|benefit)/i.test(x) && !/premium|age/i.test(x); }          /* "each year with age and benefit increases" is an age-rated premium, never a cover increase */
  function aciPolicy(t) {
    var x = String(t || '').trim(); if (!x || isCoverIncrease(x)) return '';
    if (/age[\s-]*(rat|adjust|relat|bas)|with\s+(?:(?:your|the|his|her)\s+)?age\b|age\s+next\s+birthday|grows?\s+older|gets?\s+older/i.test(x)) return 'Age rated';
    var pc = /(\d+(?:[.,]\d+)?)\s*%/.exec(x);
    if (pc && /\bcpi\b/i.test(x)) return 'CPI + ' + pc[1].replace(',', '.') + '%';          /* an inflation-linked increase keeps its CPI */
    if (pc) return pc[1].replace(',', '.') + '%';
    return aciShort(x);
  }
  /* Studio 3.10.13 (item 1, Paul's rule 10/12 15:15): the "Premium structure" (also printed as premium pattern, premium escalation or premium increase) holds BOTH the ACI and the ABI: the premium pattern is the ACI ("Age rated",
     "10% fixed", "7.5% + age rated"; "AGE" over "LIFE COVER RATED" on two lines is Age rated), the cover or benefit increase ("Cover Increase 7 %", benefit increase, cover escalation) is the ABI as a number, never the ACI.
     readPremStructure(text) -> { aciText, abi } from any wording; settleAciAbi(item, raw) puts both in their boxes (never a box Paul typed), run on every Load by check.settleAll and by every reader. */
  var PS_LBL = /premium\s*(?:structure|pattern|escalation|increases?|growth)\s*(?:\(aci\))?[\s:|\-]*/i, CI_RE = /(?:cover|benefit)\s*(?:increase|escalation|growth)s?\s*(?:\(abi\))?[\s:|\-]*(\d+(?:[.,]\d+)?)\s*%/i;
  var CI_CUT = /[,;]|(?:cover|benefit)\s*(?:increase|escalation|growth)/i;
  function aciWords(v) {
    var x = String(v || '').replace(/\|/g, ' ').replace(/\s+/g, ' ').trim(); if (!x) return null;
    var pc = /(\d+(?:[.,]\d+)?)\s*%/.exec(x), p = pc ? pc[1].replace(',', '.') : null;
    if (/\bage\b/i.test(x) && (/rat|relat|adjust|bas/i.test(x) || /^age$/i.test(x))) return p ? p + '% + age rated' : 'Age rated';
    if (p && /\bcpi\b/i.test(x)) return 'CPI + ' + p + '%';
    if (p) return p + '%' + (/fixed|level/i.test(x) ? ' fixed' : '');
    return x.charAt(0).toUpperCase() + x.slice(1).toLowerCase();
  }
  /* Studio 3.10.18 (item r, Paul's GO 11/12 13:52): documents printed in AFRIKAANS are shown in ENGLISH. ONE table of words (a new word is added here, nowhere else): the insurer's own English names first (Old Mutual Greenlight),
     the longest phrase first. toEnglish(text) translates a text a reading returned; figures and dates are never touched. englishData(data) translates every text of a reading (product, benefit names and descriptions, extras, terms,
     aciText / abiText, notes) and is run only on a document just read: a saved file is never translated on opening (it is translated when its document is read again). */
  var AF_EN = [
    ['Uitgebreide Ongeskiktheidsvoordeel (Eie)', 'Comprehensive Disability Benefit (Own occupation)'], ['Uitgebreide Ongeskiktheidsvoordeel', 'Comprehensive Disability Benefit'],
    ['Laaste Uitgawes-voordeel', 'Funeral (Last Expenses) Benefit'], ['Laaste Uitgawesvoordeel', 'Funeral (Last Expenses) Benefit'], ['Premiebeskermervoordeel', 'Premium Protector Benefit'],
    ['Doodsvoordeel', 'Life Cover (Death Benefit)'], ['Ongeskiktheidsvoordeel', 'Disability Benefit'], ['Ernstige Siektevoordeel', 'Severe Illness Benefit'], ['Ernstige Siekte', 'Severe Illness'],
    ['Inkomstebeskermingsvoordeel', 'Income Protection Benefit'], ['Inkomstebeskerming', 'Income Protection'], ['Lewensdekking', 'Life Cover'], ['Lewenslank', 'Whole of life'], ['Ongeskiktheid', 'Disability'],
    ['Inflasie-gekoppel', 'Inflation-linked (CPI)'], ['Inflasiegekoppel', 'Inflation-linked (CPI)'], ['Gelykblywend', 'Level'], ['VPI', 'CPI'], ['per jaar', 'per annum'], ['per maand', 'per month'],
    ['Maandelikse premie', 'Monthly premium'], ['Premie', 'Premium'], ['Dekking', 'Cover'], ['Voordeel', 'Benefit'], ['Eie beroep', 'Own occupation']
  ];
  var AF_RE = AF_EN.map(function (p) { return [new RegExp('(^|[^A-Za-z\u00C0-\u017F])' + p[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+') + '(?![A-Za-z\u00C0-\u017F])', 'gi'), p[1]]; });
  function toEnglish(text) {
    if (typeof text !== 'string' || !text) return text;
    var t = text, up = t === t.toUpperCase() && /[A-Z]{3}/.test(t);
    AF_RE.forEach(function (r) { t = t.replace(r[0], function (m0, pre) { return pre + r[1]; }); });
    if (t === text) return text;
    t = t.replace(/([A-Za-z][^()]*?)\s*\(\s*\1\s*\)/g, '$1');          // "Level (Level)": said once
    return up && t !== text ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  }
  var EN_SKIP = { file: 1, date: 1, doc: 1, startDate: 1, scheduleDate: 1, reportDate: 1, valueDate: 1, policyNo: 1, number: 1, quoteNo: 1, owner: 1, lifeAssured: 1, livesAssured: 1, life: 0, name: 0, insurer: 1, provider: 1, broker: 1, beneficiary: 1, lender: 1 };
  function englishData(d, key) {
    if (typeof d === 'string') return EN_SKIP[key] ? d : toEnglish(d);
    if (Array.isArray(d)) return d.map(function (x) { return englishData(x, key === 'livesAssured' ? key : ''); });
    if (d && typeof d === 'object') { Object.keys(d).forEach(function (k) { d[k] = englishData(d[k], k); }); return d; }
    return d;
  }
  /* Studio 3.10.18 (item q): a benefit increase printed as WORDS ("CPI per annum", "Inflation-linked", VPI / Inflasie-gekoppel): abiWords gives the few words ("CPI p.a."), shown in the ABI cell; a plain number ("0% p.a.", "5%")
     is not a word (it stays a number in abi). abiWordOf(item): the item's own abiText when it is a word. */
  function abiWords(v) {
    var x = toEnglish(String(v == null ? '' : v)).replace(/\s+/g, ' ').trim(); if (!x || /^n\/?a$|not\s+(?:found|supplied|on\s+(?:document|file))/i.test(x)) return null;
    if (/^\d+(?:[.,]\d+)?\s*%?\s*(?:p\.?\s*a\.?|per\s+annum|per\s+year|a\s+year|yearly|fixed)?$/i.test(x)) return null;          // a number is a number
    if (!/[A-Za-z]{2}/.test(x)) return null;
    x = x.replace(/\bper\s+annum\b|\bper\s+year\b|\byearly\b/gi, 'p.a.').replace(/\bp\s*\/\s*a\b/gi, 'p.a.').replace(/\binflation[\s-]*linked\s*\(cpi\)/i, 'Inflation-linked (CPI)');
    x = x.replace(/^annual\s+benefit\s+increase\s*[:\-]?\s*/i, '');
    return x.length > 48 ? x.slice(0, 47).replace(/\s+\S*$/, '') + '\u2026' : x;
  }
  function abiNum(v) { var x = String(v == null ? '' : v).trim(), m = /^(\d+(?:[.,]\d+)?)\s*%?\s*(?:p\.?\s*a\.?|per\s+annum|per\s+year|a\s+year|yearly|fixed)?$/i.exec(x); return m ? parseFloat(m[1].replace(',', '.')) : null; }
  function abiWordOf(it) { return it && typeof it.abiText === 'string' && !isNum(it.abi) ? abiWords(it.abiText) : null; }
  function isAbiWord(v) { return typeof v === 'string' && v !== '' && v !== 'N/A' && v !== 'Not found' && v !== NOT_ON_DOC && /[A-Za-z]{2}/.test(v); }
  function readPremStructure(text) {
    var t = String(text || '').replace(/\r/g, ''), out = { aciText: null, abi: null }, ci = CI_RE.exec(t), m = PS_LBL.exec(t), rest = null;
    if (ci) out.abi = parseFloat(ci[1].replace(',', '.'));
    if (m) rest = t.slice(m.index + m[0].length); else if (/^\s*age\b/i.test(t)) rest = t.replace(/^\s+/, '');          // the bare pattern ("AGE RATED", "AGE" over "LIFE COVER RATED")
    if (rest != null) {
      var ls = rest.split('\n'), v = ls[0].split(CI_CUT)[0].replace(/\|/g, ' ').trim(), nx = String(ls[1] || '').replace(/\|/g, ' ').trim();
      if (/^(?:age|age\s*\/)$/i.test(v) && /rated/i.test(nx) && !CI_RE.test(nx)) v = v.replace(/\/$/, '') + ' ' + nx;          // "AGE" / "LIFE COVER RATED" over two lines
      if (v && !CI_RE.test(v)) out.aciText = aciWords(v);
    }
    return out;
  }
  function settleAciAbi(it, raw) {
    if (!it || it.kind || it.removed) return 0;
    var tA = !!(it.typed && (it.typed.aciText || it.typed.aci)), tB = !!(it.typed && it.typed.abi), own = typeof it.aciText === 'string' ? it.aciText : '', t = [String(raw || '').trim(), own].filter(Boolean).join('\n');
    if (!t || !(PS_LBL.test(t) || CI_RE.test(t) || isCoverIncrease(t) || /^\s*age\b[\s\S]{0,40}\brated\b/i.test(t) || /^\s*age\s*$/i.test(t))) return 0;
    var r = readPremStructure(t), n = 0;
    if (r.abi != null && !tB && !isNum(it.abi)) { it.abi = r.abi; n++; }
    if (!tA) {
      var aci = r.aciText;
      if (aci && it.aciText !== aci) { it.aciText = aci; n++; }
      else if (!aci && own && (CI_RE.test(own) || isCoverIncrease(own))) { it.aciText = null; n++; }
      if (r.abi != null && isNum(it.aci) && it.aci === r.abi && !(it.aciText && it.aciText.indexOf(r.abi + '%') >= 0)) { it.aci = null; n++; }
    }
    return n;
  }
  function coverIncreasePct(owner) { var t = owner && typeof owner.aciText === 'string' ? owner.aciText : ''; if (!isCoverIncrease(t)) return null; var pc = /(\d+(?:[.,]\d+)?)\s*%/.exec(t); return pc ? parseFloat(pc[1].replace(',', '.')) : null; }
  function waitVal(l) {
    if (!l) return '';
    var w = l.waiting;
    if (w === 'N/A') return 'N/A';
    if (notPart(l.type, 'waiting')) return 'N/A';
    var t = w == null ? '' : String(w).trim(); if (t === 'Not found') return NOT_ON_DOC;
    return t || (l.type && l.type !== 'other' ? 'N/A' : '');
  }
  /* The term, in the same words everywhere whatever the document says (4.2): household "To age 65" (or 70), debt "<n> months", death-related "On death", additional expense "Whole of life", child care "To age <n>". */
  function termText(l, owner, state) {
    if (!l) return '';
    var raw = String(l.term == null ? '' : l.term).trim(), low = raw.toLowerCase(), num = /(\d+(?:[.,]\d+)?)/.exec(raw), n = num ? parseFloat(num[1].replace(',', '.')) : null;
    if (l.type === 'death') return 'On death';
    if (l.type === 'dread') return 'Whole of life';
    if (l.type === 'debt') { if (n == null) return raw; if (/year|yr/.test(low)) n = Math.round(n * 12); return Math.round(n) + ' months'; }
    if (l.type === 'household') { var a = n != null && n >= 40 && n <= 100 ? n : ((owner && (owner.ipAge || owner.disabilityAge)) || (state && state.header && state.header.disabilityAge) || 65); return 'To age ' + a; }
    if (l.type === 'child') return n != null && n < 40 ? 'To age ' + n : raw;
    if (/whole\s*of\s*life\s*\(wol\)/.test(low) || /99\s*\/\s*99\s*\/\s*9999|no cease date/.test(low)) return WOL;          // Studio 3.10.7 (Paul 10:25): a 99/99/9999 cease date
    if (owner && !owner.kind && /whole\s*(?:of\s*)?life|\bwol\b/.test(low)) return WOL;
    if (owner && !owner.kind && !raw && l.type === 'other' && /whole\s*(?:of\s*)?life|\bwol\b/i.test(String(l.label || '') + ' ' + String(owner.product || ''))) return WOL;          /* Studio 3.10.9 (re-audit A): a policy filled from an Astute report that prints only "Whole Life" / "Whole Life Ordinary" as its product */          /* Studio 3.10.9 (audit fault 3): a current policy's "Whole Life" (Astute's words) reads Whole of life (WOL); a quote's table is unchanged (golden) */
    if (/whole\s*of\s*life/.test(low)) return 'Whole of life';          // Studio 3.10.7 (Paul 10:25): a 99/99/9999 cease date; Studio 3.10.9 (audit fault 3): Astute's "Whole Life" too
    if (/death/.test(low)) return 'On death';
    return raw;
  }
  /* The ABI of a line (4.3): its own; when the document gave one ABI for the whole policy or quote, that one; else "Not on document" for a line read from a document (blank for one nobody has read yet). */
  /* Studio 3.4 (Paul, 2 December): the ABI of a need = the policy's or quote's yearly base increase PLUS that need's own tracker (base 3% + tracker 2% = 5%; tracker 0% = 3%), the same on a policy, a servicing quote, an FNA and in the
     Presentation; a debt has no ABI (N/A). The base is `baseIncrease` (else the ABI the document gave once for the whole item); the tracker is a line's `tracker`. An older file kept one figure per line in `abi`: a figure below the
     base is a tracker (the base is added), the base or more is already the whole ABI. The base increase is never the ACI. */
  function abiBase(owner) { return owner ? (isNum(owner.baseIncrease) ? owner.baseIncrease : (isNum(owner.abi) ? owner.abi : null)) : null; }
  function abiVal(l, owner) {
    if (!l) return null;
    if (owner && !owner.kind && l.type === 'other' && !isNum(l.abi) && !isNum(owner.abi) && coverIncreasePct(owner) != null) return coverIncreasePct(owner);          /* Studio 3.10.10 (Fault B): a cover increase is the ABI */
    if (l.type === 'debt') return isNum(l.abi) && owner && !owner.kind ? l.abi : 'N/A';          // Studio 3.7 (item 8): a debt's increase as the policy schedule prints it (0%), else N/A
    var base = l.type === 'other' ? null : abiBase(owner);
    if (base != null && isNum(l.tracker)) return base + l.tracker;
    if (base != null && isNum(l.abi)) return l.abi < base ? base + l.abi : l.abi;
    if (base != null && l.abi !== 'N/A') return base;
    if (isNum(l.abi) || l.abi === 'N/A') return l.abi;
    if (owner && isNum(owner.abi)) return owner.abi;
    if (owner && abiWordOf(owner)) return abiWordOf(owner);          /* Studio 3.10.18 (item q): the increase in words ("CPI p.a."), never blank or Not on document */
    if (l.abi === 'Not found') return NOT_ON_DOC;
    var read = owner && owner.src && owner.src.kind && owner.src.kind !== 'factfind' && owner.st !== 'empty' && owner.st !== 'ff';
    return read && l.type !== 'other' ? NOT_ON_DOC : null;
  }
  /* The type box (4.3): Standalone unless the document says accelerated. The saved file is left as it is (an unknown stays unknown there). */
  function accText(l) { return l && l.accelerated === true ? 'Accelerated' : 'Standalone'; }
  /* One short trade name per insurer (4.2), always shown with the number. */
  var TRADE = [[/bright\s*rock/i, 'BrightRock'], [/momentum/i, 'Momentum'], [/ninety\s*-?\s*one|investec\s+investment/i, 'Ninety One'], [/stanlib/i, 'STANLIB'], [/alex(ander)?\s*forbes/i, 'Alexander Forbes'], [/discovery\s*health/i, 'Discovery Health'],
    [/capital\s*legacy/i, 'Capital Legacy'], [/old\s*mutual|^om$/i, 'Old Mutual'], [/sanlam/i, 'Sanlam'], [/liberty/i, 'Liberty'], [/allan\s*gray/i, 'Allan Gray'], [/coronation/i, 'Coronation'], [/satrix/i, 'Satrix'], [/discovery/i, 'Discovery'], [/hollard/i, 'Hollard'], [/assupol/i, 'Assupol'], [/10x/i, '10X'], [/sygnia/i, 'Sygnia']];
  function tradeName(s) { var t = String(s == null ? '' : s).trim(); if (!t) return ''; for (var i = 0; i < TRADE.length; i++) if (TRADE[i][0].test(t)) return TRADE[i][1]; return t; }
  /* Studio 3.10.15 (item G1, the Fix Skills chat): one insurer under its several printed names (BrightRock = BrightRock Life Ltd = BrightRock Life Limited): compared by this key, never a check */
  function insurerKey(v) { var t = tradeName(v); return String(t || '').toLowerCase().replace(/\(pty\)|\bltd\b\.?|\blimited\b|\bcompany\b|\bassurance\b|\binsurance\b|\bgroup\b|\blife\b/g, ' ').replace(/[^a-z0-9]+/g, ''); }
  /* Studio 3.10.15 (item H, the Fix Skills chat): Paul's Accept tick on a check is kept by the check's id, its place and a STABLE subject: its words with every amount as its value (R12,000.00 = R12 000 = R12000) and
     every count left out ("3 lines" = "4 lines"), so a tick survives a change of wording format or of a count, and comes back only when a figure really changes. Older keys (the full words) are read the same way. */
  var COUNT_WORDS = 'one|two|three|four|five|six|seven|eight|nine|ten|\\d+';
  var COUNT_NOUN = 'lines?|quotes?|checks?|documents?|policies|policy|debts?|schedules?|files?|figures?|items?|cells?|differences?|times?|lives|people|children|child|benefits?|needs?|rows?|pages?';
  function subjectOf(t) {
    var x = String(t == null ? '' : t).replace(/[\u00a0\u2009\u202f]/g, ' ');
    x = x.replace(/R\s?(-?\d{1,3}(?:[ ,]\d{3})+|-?\d+)(?:[.,](\d{1,2}))?(?!\d)/g, function (m, a, c) { var v = Number(a.replace(/[ ,]/g, '')) + (c ? Number('0.' + c) : 0); return 'R' + (Math.round(v * 100) / 100); });
    x = x.replace(new RegExp('\\b(' + COUNT_WORDS + ')\\s+(' + COUNT_NOUN + ')\\b', 'gi'), function (m, n, w) { return '# ' + w.toLowerCase().replace(/ies$/, 'y').replace(/ren$/, '').replace(/s$/, ''); });
    x = x.replace(/\((\d+)\)/g, '(#)');
    return x.replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function acceptKey(id, where, message) { return 'k2|' + String(id || '') + '|' + subjectOf(where) + '|' + subjectOf(message); }
  function stableAcceptKey(k) { k = String(k || ''); if (k.indexOf('k2|') === 0) return k; var a = k.indexOf('|'), b = a < 0 ? -1 : k.indexOf('|', a + 1); if (b < 0) return 'k2|' + subjectOf(k); return acceptKey(k.slice(0, a), k.slice(a + 1, b), k.slice(b + 1)); }
  function nameNo(ins, no) { return [tradeName(ins), String(no == null ? '' : no).trim()].filter(Boolean).join(' '); }

  /* A line's figure for one pillar and key ("life", "lump"). The text "N/A" on a whole pillar gives "N/A". */
  function lineVal(line, p, k) {
    var c = line && line[p];
    if (c === 'N/A') return 'N/A';
    if (!c || typeof c !== 'object') return null;
    var v = c[k]; return v === undefined ? null : v;
  }
  function active(list) { return (list || []).filter(function (x) { return x && !x.removed; }); }
  /* The rules about a need line that hold whoever wrote it (Paul, 23 November; round 2.4, 30 November): the additional expense (dread) line has no life cover cell (N/A), a need whose lump sum is 0 has an income portion of 0, and
     severe illness is not part of a household, child care, debt or death-related need, so a severe illness cell that holds R0 there is N/A. THE DISPLAY RULE, the same in every table of the screen, the PDF and the Presentation: N/A = the benefit is not part
     of that need; R0 = it is part of the need and is zero; blank = it is not on the document (to check). A real amount stays whatever the need. Returns how many things changed. */
  /* Studio 3.10.7 (Paul 10:25, relayed by the Fix Skills chat): a cease date printed as 99/99/9999 (any insurer) is WHOLE OF LIFE. "99/99/9999", "no cease date" and "(99/99/9999)" are never shown: a term reads
     "Whole of life (WOL)", a description "..., whole of life (WOL)". One function, for every reading, the classic overview and files saved before (settleWol, run by check.settleAll). */
  var WOL = 'Whole of life (WOL)', NINES = /99\s*\/\s*99\s*\/\s*9999/;
  function wolTerm(t) { var s = String(t == null ? '' : t); return NINES.test(s) || /no cease date/i.test(s) || /(^|[^\d])9999([^\d]|$)/.test(s) ? WOL : t; }          // a term or cease date of 9999 too (any insurer)
  function wolText(t) {
    if (typeof t !== 'string' || !(NINES.test(t) || /no cease date/i.test(t))) return t;
    var s = t.replace(/\s*,?\s*(?:with\s+)?no cease date(?:\s+printed)?\s*\(?\s*99\s*\/\s*99\s*\/\s*9999\s*\)?/gi, ', whole of life (WOL)')
      .replace(/whole of life\s*\(\s*no cease date\s*\)/gi, 'whole of life (WOL)')
      .replace(/\s*,?\s*\(?\s*(?:cease(?:s| date)?\s*:?\s*)?99\s*\/\s*99\s*\/\s*9999\s*\)?/gi, ', whole of life (WOL)')
      .replace(/\s*,?\s*(?:with\s+)?no cease date(?:\s+printed)?/gi, ', whole of life (WOL)')
      .replace(/(?:,\s*)?whole of life,\s*whole of life \(WOL\)/gi, ', whole of life (WOL)').replace(/(whole of life \(WOL\))(?:,\s*whole of life \(WOL\))+/gi, '$1')
      .replace(/^\s*,\s*/, '').replace(/\s{2,}/g, ' ').trim();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function settleWol(x) {
    if (!x || typeof x !== 'object') return 0; var n = 0, set = function (o, k, v) { if (o[k] !== v) { o[k] = v; n++; } };
    (x.lines || []).forEach(function (l) { if (l.term != null) set(l, 'term', wolTerm(l.term)); if (typeof l.label === 'string') set(l, 'label', wolText(l.label)); });
    if (x.benefits && typeof x.benefits === 'object') Object.keys(x.benefits).forEach(function (k) { set(x.benefits, k, wolText(x.benefits[k])); });
    (x.extras || []).forEach(function (e) { ['period', 'wording', 'name'].forEach(function (k) { if (typeof e[k] === 'string') set(e, k, wolText(e[k])); }); });
    ['product', 'note', 'aciText'].forEach(function (k) { if (typeof x[k] === 'string') set(x, k, wolText(x[k])); });
    return n;
  }
  function settleLine(l) {
    var n = 0; if (!l || typeof l !== 'object') return 0;
    if ((l.type === 'household' || l.type === 'child' || l.type === 'debt' || l.type === 'death') && l.sev && typeof l.sev === 'object' && l.sev.lump === 0) { l.sev = 'N/A'; n++; }
    if (l.type === 'dread') n += settleDread(l);
    if (l.type === 'debt' && l.lsd && typeof l.lsd === 'object' && l.life && typeof l.life === 'object' && isNum(l.life.monthly) && (l.lsd.monthly === null || l.lsd.monthly === undefined || l.lsd.monthly === '' || l.lsd.monthly === 'Not found')) {
      l.lsd.monthly = l.life.monthly; n++;                                                                       // round 4 (23 November): the debt's instalment is one figure; the Lump sum disability box is never left empty beside it
    }
    if ((l.type === 'household' || l.type === 'child' || l.type === 'death') && l.life && typeof l.life === 'object' && l.life.lump === 0 && (l.life.monthly === null || l.life.monthly === undefined || l.life.monthly === '')) { l.life.monthly = 0; n++; }
    if (l.type === 'household' && l.lsd && typeof l.lsd === 'object' && l.lsd.lump === 0 && (l.lsd.monthly === null || l.lsd.monthly === undefined || l.lsd.monthly === '' || l.lsd.monthly === 'Not found')) { l.lsd.monthly = 0; n++; }          // Studio 3.0 (spec 4.1): the household figures are lump sum disability, so the same rule holds there
    return n;
  }
  /* Studio 3.5.6 (Paul, 3 December): the additional expense (dread) amount is ALWAYS severe illness. BrightRock's Cover Summary has no severe illness column: it prints the dread amount under "That's permanent" (lump sum
     disability), sometimes under the other two groups, so a reading can put it in lsd, life or ip. When the line's severe illness is empty, the first figure found in lsd, life or ip moves there; then every other cell of the line
     is N/A (it has one cell: severe illness). A figure that cannot move (severe illness already holds one) is kept where it is: it is never counted (sumLines) and the check names it. */
  function settleDread(l) {
    var n = 0, sevNum = l.sev && typeof l.sev === 'object' && isNum(l.sev.lump) && l.sev.lump !== 0;
    if (!sevNum) {
      var from = [['lsd', 'lump'], ['life', 'lump'], ['ip', 'monthly'], ['lsd', 'monthly'], ['life', 'monthly']].filter(function (r) { var c = l[r[0]]; return c && typeof c === 'object' && isNum(c[r[1]]) && c[r[1]] !== 0; })[0];
      if (from) { if (!l.sev || typeof l.sev !== 'object') l.sev = { lump: null }; l.sev.lump = l[from[0]][from[1]]; l[from[0]][from[1]] = null; n++; }
    }
    if (l.life !== 'N/A') { l.life = 'N/A'; n++; }                                                                     // the rule since 23 November: the dread line has no life cover cell, whatever it held
    ['lsd', 'ip'].forEach(function (p) { var c = l[p]; if (c === 'N/A') return; var held = c && typeof c === 'object' && Object.keys(c).some(function (k) { return isNum(c[k]) && c[k] !== 0; }); if (!held) { l[p] = 'N/A'; n++; } });
    if (l.waiting !== 'N/A') { l.waiting = 'N/A'; n++; }
    return n;
  }
  /* Studio 3.5.6 (item 7): is this line THIS Fact Find debt? Its name is the debt's own, or every word of its name is a word (or the start of one: Rev = Revolving) of that debt and of no other (House - Riverside is not the
     Fact Find's House). The one test the debt-name clean-up (check.fillDebtNames) and the overview's bank fill use. */
  function debtNamed(l, d, ffDebts) {
    var blank = function (v) { return v == null || String(v).trim() === ''; };
    if (!l || !d || blank(l.debt)) return false;
    if ([norm(d.desc), norm(d.type), norm(d.prov + ' ' + d.type)].filter(Boolean).indexOf(norm(l.debt)) >= 0) return true;
    var words = function (t) { return norm(t).split(' ').filter(function (w) { return w.length > 1; }); }, mine = words([d.desc, d.type, d.prov].join(' '));
    var covered = function (x) { var ws = words([x.desc, x.type, x.prov].join(' ')); return words(l.debt).every(function (t) { return ws.some(function (w) { return w === t || (t.length >= 3 && w.indexOf(t) === 0) || (w.length >= 3 && t.indexOf(w) === 0); }); }); };
    return !!mine.length && covered(d) && (ffDebts || [d]).filter(covered).length === 1;
  }
  /* Studio 3.8 (Paul, item 7): is this line THIS Fact Find debt, by its name (debtNamed) or else by its balance (the debt cover) and, when both give one, its term: the quote's "House - <town A>" is the Fact Find's
     "House - <town B> (Primary)" when the balance is the same; a new bond (another balance) is never taken for an old one. The one test of the bank fill and its clean-up. */
  function termMonths(t) { var m = /(\d+(?:[.,]\d+)?)\s*(y|year)/i.exec(String(t || '')), k = /(\d+)/.exec(String(t || '')); return m ? Math.round(parseFloat(m[1].replace(',', '.')) * 12) : (k ? +k[1] : null); }
  function debtIs(l, d, ffDebts) {
    if (debtNamed(l, d, ffDebts)) return true;
    if (!l || !d) return false;
    var g = lineVal(l, 'life', 'lump'); if (!(isNum(g) && isNum(d.bal) && d.bal > 0 && Math.abs(g - d.bal) < 1)) return false;
    var a = termMonths(l.term), b = termMonths(d.term); return a == null || b == null || a === b;
  }
  /* Studio 3.10.58 (WR Skills Fixes 1, Paul's GO 17/12 13:53): a quote's debt line printed in generic words ('Bond', 'Vehicle', 'Home loan') or with another term ('Maximum term (to age 70)' against '144 months') is
     the current Fact Find's debt when its cover lump sum AND its monthly instalment both equal exactly ONE Fact Find debt. Generic = no word of its own beyond the kind of debt (a place or a bank name is not generic: a quote
     naming 'House - Hilltop' over another term may be a new bond and keeps the 3.10.24 rule). figureDebts gives every Fact Find debt with those two figures (two or more: no guess, an amber check). */
  var DEBT_GENERIC = ['bond', 'bonds', 'home', 'house', 'loan', 'loans', 'mortgage', 'property', 'vehicle', 'vehicles', 'car', 'cars', 'motor', 'finance', 'debt', 'debts', 'credit', 'card', 'cards', 'overdraft', 'personal', 'student', 'study', 'revolving', 'facility', 'account', 'needs', 'need', 'and', 'of', 'the', 'a', 'on', 'for', 'other'];
  function debtGeneric(name) { return norm(name).split(' ').filter(Boolean).every(function (w) { return DEBT_GENERIC.indexOf(w) >= 0; }); }
  function figureDebts(l, ffDebts) {
    var g = lineVal(l, 'life', 'lump'), m = lineVal(l, 'life', 'monthly'), near = function (a, b) { return isNum(a) && isNum(b) && b > 0 && Math.abs(a - b) < 1; };
    if (!l || l.type !== 'debt' || !(isNum(g) && g > 0) || !(isNum(m) && m > 0)) return [];
    return (ffDebts || []).filter(function (d) { return d && near(g, d.bal) && near(m, d.inst); });
  }
  /* Studio 3.10.58 (retest NOT PASSED 17/12 14:23, the rule changed by WR Skills Fixes 1 with Paul's yes): on a real file the Fact Find's bond BALANCE is lower than every quote's cover (the client covers extra), so cover = balance
     cannot be the only test. A quote's GENERIC debt line ('Bond', 'Home loan', 'Vehicle', 'Credit card') is the Fact Find debt that (a) is the ONE Fact Find debt of that kind (bond = home loan = mortgage) with the same monthly
     instalment, or (b) an earlier quote of this review already matched by its own name with the same cover AND instalment (debtPrior), or (c) has the line's cover as its balance and the same instalment (figureDebts). Each source
     that gives exactly one debt names it; one debt named = that debt; two different debts named, or a source with two or more and none naming one, = twins: no guess, an amber check (debt.twin). Term and cover stay as printed. */
  function debtPrior(state) {
    var ff = (state && state.factFind && state.factFind.facts && state.factFind.facts.debts) || [], out = [];
    if (!ff.length) return out;
    allQuotes(state).forEach(function (q) { activeLines(q).forEach(function (l) {
      if (l.type !== 'debt' || debtGeneric(l.docDebt || l.debt)) return;
      var g = lineVal(l, 'life', 'lump'), m = lineVal(l, 'life', 'monthly'); if (!(isNum(g) && g > 0 && isNum(m) && m > 0)) return;
      var hit = ff.filter(function (d) { return d && debtIs(l, d, ff); }); if (hit.length === 1) out.push({ lump: g, inst: m, d: hit[0] });
    }); });
    return out;
  }
  /* Studio 3.10.61 (Paul's standing rule 17/12 17:41-17:42): a death-related line with a lump sum and no income portion of its own takes it from a MATCHING source, the same rule for every quote kind. Order: the quote it comes
     from (a reduced COL: its COL, then the signed quote; a COL: the signed quote), then any other shown quote of this review or the current policy with EXACTLY the same death-related lump sum (to the cent). R0 is never a
     figure; a figure this rule borrowed is never a source. Returns null (nothing), { pick: { v, from, parent, policy } } or { twin: [{ v, from }] } (two different figures: no guess). */
  var DEATH_BORROW = /^from (CP |the current policy )[^,]*, same lump sum$/;
  function deathSrcs(state, q) {
    var dOf = function (x) { var d = activeLines(x).filter(function (l) { return l.type === 'death'; }); return d.length === 1 ? d[0] : null; };
    var ql = q && dOf(q); if (!ql) return null;
    var lump = lineVal(ql, 'life', 'lump'); if (!isNum(lump) || !(lump > 0)) return null;
    var fig = function (x) {
      var l = dOf(x); if (!l) return null; var g = lineVal(l, 'life', 'lump'); if (!isNum(g) || Math.round(g * 100) !== Math.round(lump * 100)) return null;
      var m = lineVal(l, 'life', 'monthly'); if (!isNum(m) || !(m > 0)) return null;
      var v = l.via && l.via['life.monthly']; if (typeof v === 'string' && DEATH_BORROW.test(v)) return null; return m;
    };
    var qName = function (x) { return 'CP ' + (x.number || x.id || '?'); };
    var chain = [];
    if (q.reducedFrom) { var r0 = reducedOf(state, q); if (r0) chain.push(r0); }
    if (q.counterOf) { var p0 = parentOf(state, q); if (p0 && chain.indexOf(p0) < 0) chain.push(p0); }
    for (var i = 0; i < chain.length; i++) { var pv = fig(chain[i]); if (pv !== null) return { pick: { v: pv, from: 'from ' + qName(chain[i]) + ', same lump sum', parent: true } }; }
    var seen = [], add = function (v, from, pol) { if (!seen.some(function (s) { return Math.round(s.v * 100) === Math.round(v * 100); })) seen.push({ v: v, from: from, policy: !!pol }); };
    allQuotes(state).forEach(function (x) { if (!x || x === q || x.removed || chain.indexOf(x) >= 0 || historyWhy(state, x)) return; var v = fig(x); if (v !== null) add(v, 'from ' + qName(x) + ', same lump sum'); });
    var pols = [], sp = servicingPolicy(state, q);
    if (sp) pols.push(sp); else { var ik = insurerKey(q.insurer || (q.counterOf && (parentOf(state, q) || {}).insurer) || ''); if (ik) pols = active(state.blocks.policies.items).filter(function (p) { return insurerKey(p.insurer || '') === ik; }); }
    pols.forEach(function (p) { var v = fig(p); if (v !== null) add(v, 'from the current policy ' + (p.policyNo || '') + ', same lump sum', true); });
    if (!seen.length) return null;
    return seen.length === 1 ? { pick: seen[0] } : { twin: seen };
  }
  function debtCands(l, ffDebts, prior) {
    var none = { a: [], b: [], f: [] };
    if (!l || l.type !== 'debt' || !debtGeneric(l.docDebt || l.debt)) return none;
    var g = lineVal(l, 'life', 'lump'), m = lineVal(l, 'life', 'monthly'), near = function (x, y) { return isNum(x) && isNum(y) && y > 0 && Math.abs(x - y) < 1; }, k = debtKind(l.docDebt || l.debt);
    var kindOf = function (d) { return debtKind(d.type) || debtKind(d.desc); };
    var a = k && isNum(m) && m > 0 ? (ffDebts || []).filter(function (d) { return d && kindOf(d) === k && near(m, d.inst); }) : [];
    var b = []; (prior || []).forEach(function (p) { if (near(g, p.lump) && near(m, p.inst) && b.indexOf(p.d) < 0) b.push(p.d); });
    return { a: a, b: b, f: figureDebts(l, ffDebts) };
  }
  function quoteDebt(l, ffDebts, prior) {
    var c = debtCands(l, ffDebts, prior), picks = [];
    [c.b, c.a, c.f].forEach(function (xs) { if (xs.length === 1 && picks.indexOf(xs[0]) < 0) picks.push(xs[0]); });
    if (picks.length === 1) return { d: picks[0], twins: [] };
    if (picks.length > 1) return { d: null, twins: picks };
    var many = [c.b, c.a, c.f].filter(function (xs) { return xs.length > 1; })[0];
    return { d: null, twins: many || [] };
  }
  function debtByFigures(l, d, ffDebts, prior) { return !!l && !!d && quoteDebt(l, ffDebts, prior).d === d; }
  /* Studio 3.5.6 (item 7): a debt line's bank that is ANOTHER Fact Find debt's bank (never its own): carried by an older version (the reading was given the Fact Find's debts and banks, and the page filled them) and never
     removed when the file came from before 3.5.4 because it had no mark. A bank the newest overview gave (oldsrc.bank) or the adviser typed is kept. */
  /* Studio 3.10.24 (retest fault 2): the KNOWN BrightRock household misread (life cover lump AND monthly = lump sum disability lump AND monthly); settled by check.settleHousehold, read again by docs.staleQuote */
  function houseMisread(x) {
    if (!x || !/bright/i.test(String(x.insurer || ''))) return null;
    var hs = activeLines(x).filter(function (l) { return l.type === 'household'; }); if (hs.length !== 1) return null;
    var h = hs[0], lf = h.life, ld = h.lsd, c = function (v) { return Math.round(v * 100); };
    if (!lf || !ld || typeof lf !== 'object' || typeof ld !== 'object' || !isNum(lf.lump) || !isNum(ld.lump) || !(lf.lump > 0) || c(lf.lump) !== c(ld.lump)) return null;
    if (!isNum(lf.monthly) || !isNum(ld.monthly) || c(lf.monthly) !== c(ld.monthly)) return null;
    if (h.typed && (h.typed['life.lump'] || h.typed['life.monthly'])) return null;
    return h;
  }
  function foreignBank(state, l) {
    var ff = (state && state.factFind && state.factFind.facts && state.factFind.facts.debts) || [];
    if (!l || l.type !== 'debt' || !l.bank || !String(l.bank).trim() || (l.oldsrc && l.oldsrc.bank) || (l.via && l.via.bank === 'typed')) return false;
    var b = norm(l.bank), same = ff.filter(function (d) { return norm(d.prov) === b; });
    return same.length > 0 && !same.some(function (d) { return debtIs(l, d, ff); });
  }
  /* The figures a need line holds in a cell its table shows as N/A (Studio 3.5.6): never counted in a total, and named by the check. */
  function misplaced(x) {
    var out = [];
    activeLines(x).forEach(function (l) { if (l.type === 'other') return; P.forEach(function (p) { if (!stdNA(l, p.id)) return; p.keys.forEach(function (k) { var v = lineVal(l, p.id, k); if (isNum(v) && v !== 0) out.push({ line: l, pid: p.id, k: k, v: v }); }); }); });
    return out;
  }
  /* The ACI in short points (round 4, 23 November): another insurer's ACI wording can be a whole paragraph. Every screen shows 1 to 3 short points and keeps the whole wording for the hover text and the policy card. The points are the
     ones the reading gave (aciPoints); for an older file they are cut from the wording: its first sentences or clauses, each at most 56 characters. A short wording ("7.5% + age rater", "10% fixed") is its own single point. */
  function cutWords(t, n) { t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); if (t.length <= n) return t; var c = t.slice(0, n - 1), i = c.lastIndexOf(' '); if (i > n * 0.5) c = c.slice(0, i); return c.replace(/[ ,;:.\-]+$/, '') + '\u2026'; }
  function aciPoints(x) {
    var full = fmtAci(x); if (!full) return [];
    var own = x && Array.isArray(x.aciPoints) ? x.aciPoints.map(function (p) { return cutWords(p, 60); }).filter(Boolean).slice(0, 3) : [];
    if (own.length) return own;
    if (full.length <= 38) return [full];
    var parts = full.split(/\s*(?:\r?\n|[;\u2022]|\.\s+(?=[A-Za-z0-9])|\s-\s)\s*/).map(function (p) { return p.trim(); }).filter(function (p) { return p.length > 2; });
    if (parts.length < 2) parts = full.split(/\s*,\s+/).map(function (p) { return p.trim(); }).filter(function (p) { return p.length > 2; });
    if (parts.length < 2 && full.length <= 90) return [full];                                               // one clause of a normal length stays whole
    return (parts.length ? parts : [full]).slice(0, 3).map(function (p) { return cutWords(p, 56); });
  }
  /* Debt names that mean the same thing (round 4): "FNB Rev Credit" and "Revolving credit" are one debt. A name is lower-cased, its abbreviations are spelled out (rev, cc, veh, fin, pers, hl, od, mtg), bank names are dropped, and two
     names match when their words are the same or all the words of one are in the other. */
  var DEBT_WORDS = { rev: 'revolving', revolv: 'revolving', revolve: 'revolving', cc: 'credit card', crd: 'credit', cr: 'credit', veh: 'vehicle', fin: 'finance', pers: 'personal', hl: 'home loan', od: 'overdraft', ovd: 'overdraft', ln: 'loan',
    mtg: 'home loan', mortgage: 'home loan', bond: 'home loan', acc: '', account: '', facility: '', fnb: '', absa: '', nedbank: '', capitec: '', investec: '', tyme: '', tymebank: '', wesbank: '', mfc: '', std: '', standard: '', bank: '',
    first: '', national: '', discovery: '', african: '', bidvest: '' };
  function debtWords(s) {
    var out = [];
    norm(s).split(' ').forEach(function (w) { if (!w) return; var m = Object.prototype.hasOwnProperty.call(DEBT_WORDS, w) ? DEBT_WORDS[w] : w; m.split(' ').forEach(function (x) { if (x && out.indexOf(x) < 0) out.push(x); }); });
    return out;
  }
  function sameDebtName(a, b) {
    var x = debtWords(a), y = debtWords(b); if (!x.length || !y.length) return false;
    var sub = function (p, q) { return p.every(function (w) { return q.indexOf(w) >= 0; }); };
    return sub(x, y) || sub(y, x);
  }
  function activeLines(x) { return active(x && x.lines); }
  function emptyTotals() { return { life: { lump: 0, monthly: 0 }, sev: { lump: 0 }, lsd: { lump: 0, monthly: 0 }, ip: { monthly: 0 } }; }
  function sumLines(lines) {
    var t = emptyTotals();
    lines.forEach(function (l) { P.forEach(function (p) { if (l && l.type !== 'other' && stdNA(l, p.id)) return; p.keys.forEach(function (k) { var v = lineVal(l, p.id, k); if (isNum(v)) t[p.id][k] = r2(t[p.id][k] + v); }); }); });          // Studio 3.5.6: a cell the table shows as N/A is never counted
    return t;
  }
  /* Total lump sum and total income protected of a quote or a policy, from the lines that are not removed (never from the totals a document printed). */
  /* Studio 3.10 (Paul, item 2): JOINT LIFE. One schedule covering two lives is ONE policy; each life's benefits are lines of their own and the other life's lines carry assured: 'other'. In THIS person's Overview only their own benefits
     count (totals, Total covers, the shortfall, Compared with what you have now); the other life's rows are shown, never added. */
  function ownLines(x) { if (x && x.spouseOwn && typeof x.spouseOwn === 'object' && !isJoint(x)) return [];          /* Studio 3.10.18: the spouse's own policy is never the client's cover, also before the lines are marked 'other' (a fresh reading) */
    return activeLines(x).filter(function (l) { return !l || l.assured !== 'other'; }); }
  /* Studio 3.10.9 (item 8): the client is an insured life on a policy someone else owns (insuredOnly { owner, self }): her own life's figures count in her Total covers; the owner pays the premium (shown, not counted) */
  function insuredOnly(x) { return !!(x && x.insuredOnly && typeof x.insuredOnly === 'object'); }
  /* Studio 3.10.17 (j): the spouse's own policy (owner and life assured), the client at most the beneficiary: who is insured, as the document prints it */
  function spouseOwnText(x) { var o = x && x.spouseOwn; if (!o || typeof o !== 'object') return ''; var ins = String(o.insured || o.owner || 'the spouse').trim(), own = String(o.owner || '').trim(); return ins + ' insured' + (own && own === ins ? ' and owner' : own ? ', owned by ' + own : '') + (o.beneficiary ? '; ' + String(o.beneficiary).trim() + ' beneficiary' : '') + ' (not counted in this client\u2019s totals)'; }
  /* Studio 3.10.18 (the Fix Skills chat's guard, Paul 11/12 14:27): a two-lives policy OWNED by the other life (the client an insured life, not the owner) keeps the 3.10.9 rule: the client's own cover counts, the premium is
     paid by the owner (shown, never in the client's total) */
  function personWords(v) { return String(v || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(function (w) { return w && !/^(mr|mrs|ms|miss|dr|prof)$/.test(w); }).sort().join(' '); }
  function ownerIsOther(x) { return !!(isJoint(x) && x.owner && x.joint.other && personWords(x.owner) && personWords(x.owner) === personWords(x.joint.other)); }
  function ownerPays(x) { return insuredOnly(x) || ownerIsOther(x); }
  function insuredPremium(x) { return insuredOnly(x) ? 'paid by the owner, ' + String(x.insuredOnly.owner || 'the owner').trim() : ownerIsOther(x) ? 'paid by the owner, ' + String(x.owner).trim() : ''; }
  function isJoint(x) { return !!(x && x.joint && typeof x.joint === 'object'); }
  function jointNames(x, state) { var j = (x && x.joint) || {}, h = state && state.header, me = String(j.self || [h && h.fname, h && h.sname].filter(Boolean).join(' ') || 'the client').trim(); return { self: me, other: String(j.other || 'the other life').trim() }; }
  /* The premium is NEVER split (Paul's choice): a premium printed per life (BrightRock) is each life's own (premium = this person's, joint.otherPremium the other's, shown, not counted); one premium for both (Liberty) is shown in full,
     labelled, and counted in the total with a note. Returns { label, note, otherLine } (empty strings when the policy is not joint). */
  function jointPremium(x, state) {
    if (!isJoint(x)) return { label: '', note: '', otherLine: '' };
    var nm = jointNames(x, state), j = x.joint, per = j.premium === 'perLife';
    if (ownerIsOther(x)) return { label: 'Premium ' + insuredPremium(x) + ' (not counted here)', note: '', otherLine: '' };
    if (per) return { label: '', note: '', otherLine: isNum(j.otherPremium) ? nm.other + "'s own premium " + fmtR2(j.otherPremium) + ' p.m. (not counted here)' : '' };
    return { label: 'Joint premium, covers both lives (no split on the schedule)', note: isNum(x.premium) ? 'includes the joint ' + (tradeName(x.insurer) || x.insurer || '') + ' ' + (x.policyNo || '') + ' premium of ' + fmtR2(x.premium) + ', shared with ' + nm.other : '', otherLine: '' };
  }
  function fmtR2(v) { return isNum(v) ? 'R' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''; }
  /* the notes the policies' total premium carries (one per joint policy whose one premium covers both lives) */
  function jointNotes(state, list) { return (list || policies(state)).map(function (e) { return jointPremium(e.item, state).note; }).filter(Boolean); }
  function totals(x) { return sumLines(ownLines(x)); }
  /* Studio 3.10.3 (Paul 08/12 15:46, item 6): the extra benefits of a policy (a Retrenchment Protector): each its own item, NEVER in Total covers, Total income protected, the shortfall or the comparison; one small line under the
     totals, "Other benefits (not in the totals): Retrenchment Protector R1,200.00 p.m. · 12 months". Each life's own on a joint policy (the other life's named). '' when there are none. */
  function extrasOf(x) { return (x && Array.isArray(x.extras) ? x.extras : []).filter(function (e) { return e && String(e.name || '').trim() && !needEcho(x, e); }); }
  /* Studio 3.10.11 (item 10, Paul 10/12 09:58): a need line's own cover read back as an "extra" (a child's "temporary expenses needs cover", the household's income protector) is not an extra benefit: it is already in its column on its
     own line, so it is never placed under another line's amount nor listed again */
  function needEcho(x, e) {
    if (!x || !Array.isArray(x.lines)) return false;
    var nm = String(e.name || ''), own = (x.lines || []).filter(function (l) { return l && !l.removed && l.type && l.type !== 'other'; });
    if (!own.length) return false;
    if (/needs?\s+cover|temporary\s+expenses|household|child\s*care|death[\s-]*related|additional\s+expense|instalment|debt\b/i.test(nm)) return true;
    return own.some(function (l) { var n = String(l.name || l.label || '').trim(); return (n.length > 1 && nm.toLowerCase().indexOf(n.toLowerCase()) >= 0) || (isNum(e.monthly) && l.ip && isNum(l.ip.monthly) && Math.abs(l.ip.monthly - e.monthly) < 0.01); });
  }
  /* Studio 3.10.18 (item l): what a welcome letter gives an investment plan beyond the value: "Welcome letter 01/03/2019 · premium term to 01/03/2039 · escalation 10% p.a." */
  /* Studio 3.10.19 (item u): a cover's client-facing text reaches the Presentation and the PDF only once Paul approved it; any edit makes it unapproved (amber) again. Raw notes, source tags and checks never reach them. */
  function clientShown(it) { var t = it && typeof it.clientText === 'string' ? it.clientText.trim() : ''; return t && it.clientTextApproved === true ? t : ''; }
  function clientWaiting(it) { return !!(it && typeof it.clientText === 'string' && it.clientText.trim() && it.clientTextApproved !== true); }
  function clientCovers(state) {
    var B = (state && state.blocks) || {}, out = [], add = function (block, list, name) { (list || []).forEach(function (it) { if (it && !it.removed) out.push({ block: block, item: it, name: name(it) }); }); };
    add('policies', riskItems(state), function (it) { return nameNo(it.insurer, it.policyNo) || tradeName(it.insurer) || 'A policy'; });
    add('investments', active(B.investments && B.investments.items).filter(function (it) { return !notActive(state, it); }), function (it) { return nameNo(it.provider, it.policyNo) || it.product || 'An investment'; });          /* Studio 3.10.34 (item 3): an item that is not shown (Astute: no active policy) gets no client text */
    add('group', active(B.group && B.group.items).filter(function (it) { return !notActive(state, it); }), function (it) { return nameNo(it.provider, it.policyNo) || 'A group benefit'; });
    var liw = legacyInWill(state);
    var oth = active(B.other && B.other.items), wl0 = oth.filter(function (x) { return x.key === 'will'; })[0], lg0 = oth.filter(function (x) { return x.key === 'legacy'; })[0], one0 = willLegacySame(wl0, lg0) && otherHasCover(wl0);          /* Studio 3.10.36 (C4): one row, one client text (the Will row's) */
    add('other', oth.filter(function (it) { return otherHasCover(it) && !(liw && it === liw.leg) && !(one0 && it === lg0); }),          /* Studio 3.10.34 (item 11): the empty legacy copy of the Will's plan gets no client text */ function (it) { return ({ medical: 'Medical aid', gap: 'Gap cover', will: 'Will', legacy: 'Legacy plan', shortterm: 'Short-term insurance' })[it.key] || 'Other cover'; });
    return out;
  }
  /* Studio 3.10.34 (item 2, the Fix Skills chat 13/12): an EMPTY block-11 item (no company, product or number, no premium) is not cover and gets no client text; a note alone ("No legacy plan") is not cover. A Will may be in place
     with only its note (where it is kept not typed), unless the note says there is none. */
  function otherHasCover(it) { if (!it) return false; var t = function (v) { return v != null && String(v).trim() !== ''; };
    if (t(it.company) || t(it.product) || t(it.policyNo) || (isNum(it.premium) && it.premium > 0)) return true;
    return it.key === 'will' && t(it.note) && !/^\s*no\b/i.test(String(it.note)); }
  function letterText(i) { if (!i || !i.letter) return ''; return ['Welcome letter' + (i.letter.date ? ' ' + i.letter.date : ''), i.premiumTerm ? 'premium term ' + i.premiumTerm : '', i.escalation ? 'escalation ' + i.escalation : ''].filter(Boolean).join(' \u00b7 '); }
  function extraText(e) { return [e.name, isNum(e.monthly) ? fmtR2(e.monthly) + ' p.m.' : isNum(e.lump) ? fmtR2(e.lump) : '', e.period, isNum(e.premium) ? '(premium ' + fmtR2(e.premium) + ')' : ''].filter(Boolean).join(' ')          /* Studio 3.10.18 (item n): the premium as printed, R0.00 too */ + (e.assured === 'other' && e.life ? ' (' + e.life + ')' : ''); }
  /* Studio 3.10.3 (Paul 08/12 15:51, item 6): the insurer's product guide is looked up ONLINE by client-overview-skill and written as productGuide { insurer, product, url, version, checked, benefits: [{ name, what, pays, period }] }
     on a policy or quote (contract revision oo); the Studio never browses. guideMissing: every benefit the schedule names (its extra benefits, and another insurer's benefit lines) that the guide does not list. */
  function lowl(v) { return String(v || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function guideOf(x) { var g = x && x.productGuide; return g && typeof g === 'object' ? g : null; }
  function scheduleBenefits(x) {
    var out = extrasOf(x).map(function (e) { return e.name; });
    if (x && !/bright/i.test(String(x.insurer || ''))) activeLines(x).forEach(function (l) { if (l.type === 'other' && String(l.label || '').trim()) out.push(l.label); });
    return out.filter(function (v, i) { return out.map(lowl).indexOf(lowl(v)) === i; });
  }
  function guideMissing(x) {
    var g = guideOf(x); if (!g) return [];
    var bs = (Array.isArray(g.benefits) ? g.benefits : []).map(function (b) { return lowl(b && b.name); }).filter(Boolean);
    return scheduleBenefits(x).filter(function (nm) { var k = lowl(nm); return !bs.some(function (b) { return b.indexOf(k) >= 0 || k.indexOf(b) >= 0; }); });
  }
  function guideLine(x) {
    var g = guideOf(x); if (!g) return { has: false, text: 'Product guide not checked', url: '' };
    return { has: true, text: 'Product guide: ' + [g.insurer, g.product].filter(Boolean).join(' ') + (g.version ? ' \u00b7 ' + g.version : '') + (g.checked ? ' \u00b7 checked ' + g.checked : ''), url: /^https?:\/\//i.test(String(g.url || '')) ? String(g.url) : '' };
  }
  function extrasLine(x, skip) { var es = extrasOf(x).filter(function (e) { return !(skip && skip.indexOf(e) >= 0); }); return es.length ? 'Other benefits (not in the totals): ' + es.map(extraText).join(' \u00b7 ') : ''; }
  /* Studio 3.10.7 (the Fix Skills chat, Paul's real joint Liberty client): a monthly extra benefit (a Retrenchment Protector) is shown under ITS life's income protector figure in small type, as the classic overview does
     ("R1,234.56 p.m. Retrenchment Protector"); never in a total. Returns the extras placed (the rest stay on the Other benefits line). */
  function xbenText(e) { return fmtR2(e.monthly) + ' p.m. ' + e.name; }
  function placeExtras(x, rows, skip) {
    var placed = [];
    extrasOf(x).forEach(function (e) {
      if (!isNum(e.monthly) || (skip && skip.indexOf(e) >= 0)) return;
      var oth = e.assured === 'other', r = rows.filter(function (rw) { return !!rw.other === oth && rw.type === 'other' && rw.cells.ip && !rw.cells.ip.na; })[0];          /* Studio 3.10.11 (item 10): only under a one-line policy's own income protector, never under a BrightRock need line (it stays on the Other benefits line) */
      if (!r) return;
      (r.cells.ip.xben = r.cells.ip.xben || []).push(xbenText(e)); placed.push(e);
    });
    return placed;
  }
  /* ---------- Studio 3.4 (Paul, 2 December): THE STANDARD TABLE ----------
     Every policy schedule, FNA, servicing quote and new quote, on the screen, in the PDF and in the Presentation, is drawn from this ONE model: the same ten columns, the same row order, the same words, the same N/A cells; only
     the content changes with the client (children, debts). Columns: Need | Term | Life cover | Severe illness | Lump sum disability | Income protector | Waiting period | ACI | ABI | Premium. ACI is ONE text for the whole table in
     the document's words (never the base increase); Premium is ONE merged cell beside the needs, with the Monthly premium bar under the totals. Rows: Household, each child, each debt, Death-related, Additional expense, then
     another insurer's benefit lines. A cell that is not part of the need is N/A (no box); the additional expense need has ONE cell, severe illness. Totals: "Total covers" and "Total income protected". */
  var STD_COLS = ['need', 'term', 'life', 'sev', 'lsd', 'ip', 'wait', 'aci', 'abi', 'prem'];
  var STD_ORDER = { household: 0, child: 1, debt: 2, death: 3, dread: 4, other: 5 };
  var STD_KEYS = { life: ['lump', 'monthly'], sev: ['lump'], lsd: ['lump', 'monthly'], ip: ['monthly'] };
  var DREAD_ONLY = ['sev'];
  function stdHead(owner, state) {
    var a = (owner && (owner.disabilityAge || owner.ipAge)) || (state && state.header && state.header.disabilityAge) || 65;
    return { need: 'Need', term: 'Term', life: 'Life cover', sev: 'Severe illness', lsd: 'Lump sum disability', ip: 'Income protector', wait: 'Waiting period', aci: 'ACI', abi: 'ABI', prem: 'Premium', age: 'Age ' + a };
  }
  function stdNA(l, pid) {
    if (!l) return false;
    if (l.type === 'dread') return DREAD_ONLY.indexOf(pid) < 0;                                                        // the additional expense need: severe illness only
    if (l.type === 'other') return false;
    if (l[pid] === 'N/A') return true;
    return STD_KEYS[pid].every(function (k) { return cellVal(l, pid, k) === 'N/A'; });
  }
  /* Studio 3.5.1 (Paul, 2 December 16:14): a BrightRock line that a reading gave as a plain benefit line but whose label names a need ("Additional expense needs", "Household needs", "Death related needs") IS that need: the rules of
     the need (the additional expense line has severe illness only) follow the type, so the type is set from the label. Only for BrightRock documents (another insurer's policy is one benefit line on purpose). */
  var NEED_LABELS = [[/additional\s+expense|\bdread\b/i, 'dread'], [/^\s*household/i, 'household'], [/death[\s-]*related/i, 'death']];
  function isBrightDoc(x) { return !!x && /bright\s*rock/i.test(String(x.insurer || '')); }
  function needTypeOf(l) { if (!l || l.type !== 'other') return null; var lab = String(l.label || ''); for (var i = 0; i < NEED_LABELS.length; i++) if (NEED_LABELS[i][0].test(lab)) return NEED_LABELS[i][1]; return null; }
  function retypeLines(x) {
    if (!isBrightDoc(x)) return 0; var n = 0;
    (x.lines || []).forEach(function (l) { var t = needTypeOf(l); if (t) { l.type = t; if (t === 'dread' || t === 'household' || t === 'death') delete l.label; n++; } });
    return n;
  }
  function stdRows(x) {
    if (isJoint(x)) {          /* Studio 3.10 (item 2): the other life's row directly under the same row of this life */
      var srt = function (arr) { return arr.map(function (l, i) { return { l: l, i: i }; }).sort(function (a, b) { return ((STD_ORDER[a.l.type] == null ? 9 : STD_ORDER[a.l.type]) - (STD_ORDER[b.l.type] == null ? 9 : STD_ORDER[b.l.type])) || (a.i - b.i); }).map(function (o) { return o.l; }); };
      var mine = srt(ownLines(x)), theirs = srt(activeLines(x).filter(function (l) { return l && l.assured === 'other'; })), out = [];
      mine.forEach(function (l) { out.push(l); var k = theirs.filter(function (t) { return t.type === l.type; })[0]; if (k) { out.push(k); theirs.splice(theirs.indexOf(k), 1); } });
      return out.concat(theirs);
    }
    return activeLines(x).map(function (l, i) { return { l: l, i: i }; }).sort(function (a, b) { return ((STD_ORDER[a.l.type] == null ? 9 : STD_ORDER[a.l.type]) - (STD_ORDER[b.l.type] == null ? 9 : STD_ORDER[b.l.type])) || (a.i - b.i); }).map(function (o) { return o.l; });
  }
  var PAY_NOTE = { spouse: 'Monthly instalment paid by spouse', joint: '50% of instalment paid by spouse' };
  /* Studio 3.9 (Paul, 04/12 14:29): who pays a Fact Find debt, from ALL its boxes (the same reading as the Fact Find's own, calc.js debtPayer): both instalments filled = joint (the client's own Instalment is the line's instalment), only the
     spouse's = paid by the spouse, only the client's = the client; neither = the Payer box. A debt paid by the business or an ex-spouse keeps its Payer box. clash: the Payer box says otherwise (an amber check). */
  function payerOf(d) {
    d = d || {}; var p = String(d.payer || '').trim(), pl = p.toLowerCase(), mine = isNum(d.inst) && d.inst > 0, sp = isNum(d.sinst) && d.sinst > 0, box = pl === 'spouse' ? 'spouse' : pl === 'joint' ? 'joint' : pl === '' || pl === 'client' ? '' : 'other';
    if (box === 'other' || (!mine && !sp)) return { who: box === 'other' ? '' : box, clash: '', spouse: sp ? d.sinst : null };
    var who = mine && sp ? 'joint' : sp ? 'spouse' : '';
    var words = { joint: 'both instalments are filled - shown as joint', spouse: 'only the spouse instalment is filled - shown as paid by spouse', '': 'only the client\'s instalment is filled - shown as paid by the client' };
    return { who: who, spouse: sp ? d.sinst : null, client: mine ? d.inst : null, clash: p && who !== box ? 'Payer box says ' + p + ' but ' + words[who] + '; please correct the Fact Find\'s Payer' : '' };
  }
  /* the red note under a debt the spouse pays all or part of */
  function payNoteOf(l, state) {
    if (!l || l.type !== 'debt' || !l.paidBy) return '';
    if (l.paidBy === 'joint' && isNum(l.spouseInst)) {          /* Studio 3.10.4 (Paul 08/12 17:18): equal halves keep Paul's own words; unequal halves name who pays what (3.9's "Spouse pays R x of the instalment" read as if the spouse paid the client's part) */
      var mine = isNum(l.clientInst) ? l.clientInst : (isNum(l.life && l.life.monthly) ? l.life.monthly : null);
      if (mine != null && Math.abs(mine - l.spouseInst) > 0.004) { var fn = String((state && state.header && state.header.fname) || '').trim().split(/\s+/)[0] || 'The client'; return fn + ' pays ' + fmtR(mine) + ', spouse pays ' + fmtR(l.spouseInst) + ' of the instalment'; }
    }
    return PAY_NOTE[l.paidBy] || '';
  }          // Studio 3.7 (item 5): red, under the debt's name, on the screen, in the PDF and in the Presentation
  /* Studio 3.10.9 (item 5): each life's name written ONE way, whatever the source printed: "Mr R Jansen van Vuuren" (title, initials, the surname with its small words lower case) */
  var PARTICLE = /^(van|der|den|de|du|le|la|von|ter|da|dos|del)$/i;
  function capW(w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }
  function lifeName(raw, sname) {
    var t = String(raw || '').replace(/[,]/g, ' ').replace(/\s+/g, ' ').trim(); if (!t) return '';
    var w = t.split(' '), title = '';
    if (/^(mr|mrs|ms|miss|dr|prof)\.?$/i.test(w[0])) { title = capW(w.shift().replace('.', '')); }
    if (!w.length) return title;
    var sn = String(sname || '').replace(/\s+/g, ' ').trim().toLowerCase(), low = w.join(' ').toLowerCase(), sw;
    if (sn && low.length > sn.length && low.slice(-sn.length) === sn && low.charAt(low.length - sn.length - 1) === ' ') sw = sn.split(' ').length;
    else { sw = 1; while (w.length - sw - 1 >= 1 && PARTICLE.test(w[w.length - sw - 1])) sw++; }
    if (sw >= w.length) sw = w.length - 1 > 0 ? w.length - 1 : w.length;
    var firsts = w.slice(0, w.length - sw), sur = w.slice(w.length - sw);
    var surname = sur.map(function (x, i) { return PARTICLE.test(x) && (i > 0 || sur.length > 1) ? x.toLowerCase() : capW(x); }).join(' ');
    var ini = firsts.map(function (x) { return x.replace(/\./g, ''); }).filter(Boolean).map(function (x) { return x.length <= 3 && x === x.toUpperCase() && x.length > 1 ? x : x.charAt(0).toUpperCase(); }).join('');
    return [title, ini, surname].filter(Boolean).join(' ');
  }
  /* Studio 3.10.9 (the Fix Skills chat's real-file audit, fault 2): a single-life policy's card names the client one way ("Mrs L Voss"): the life the document prints when it names the client, else the title (as the applications work it out) + initial + surname */
  function clientLife(state, x) {
    var h = (state && state.header) || {}, fh = (state && state.factFind && state.factFind.facts && state.factFind.facts.header) || {}, sn = String(h.sname || fh.sname || '').trim();
    var cands = [].concat((x && x.lines || []).filter(function (l) { return l && !l.removed && l.assured !== 'other'; }).map(function (l) { return l.lifeAssured; }), x && Array.isArray(x.livesAssured) ? x.livesAssured : [], x && x.owner ? [x.owner] : []);
    var U = typeof FF !== 'undefined' && FF.util && FF.util.titleFor ? FF.util : null, t = U ? U.titleFor(fh.gender, fh.marital).title : '';
    var hit = cands.filter(function (c) { return c && sn && norm(c).indexOf(norm(sn)) >= 0; })[0];
    if (hit) { var ln = lifeName(String(hit).replace(/\([^)]*\)/g, ' '), sn); return t && !/^(Mr|Mrs|Ms|Miss|Dr|Prof)\b/.test(ln) ? t + ' ' + ln : ln; }          /* Studio 3.10.9 (re-audit B): a printed name with no title gets the client's title (Ms for a divorced woman), the same on every card */
    var fn = String(h.fname || fh.fname || '').trim(); if (!sn) return fn;
    return [t, fn ? fn.charAt(0).toUpperCase() : '', sn].filter(Boolean).join(' ');
  }
  function jointNeed(x, l, base, state) { if (!isJoint(x)) return base; var nm = jointNames(x, state), sn = state && state.header && state.header.sname;
    if (l && l.type === 'other') return lifeName(l.assured === 'other' ? nm.other : nm.self, sn) || base;          /* Studio 3.10.9 (item 1, the mock-up): a joint policy's row is named by the life it covers */ b = String(base || 'Cover'); if (b.split(' ').length <= 4) b = b.replace(/\b([a-z])/g, function (m, c) { return c.toUpperCase(); }); return (/^joint\b/i.test(b) ? b : 'Joint ' + b.charAt(0).toLowerCase() + b.slice(1)).replace(/^Joint ([a-z])/, function (m, c) { return 'Joint ' + c.toUpperCase(); }) + ' - ' + (l && l.assured === 'other' ? nm.other : nm.self); }
  function stdTable(x, state) {
    retypeLines(x); (x && x.lines || []).forEach(function (l) { if (l && l.type === 'dread') settleDread(l); });          // Studio 3.5.6: the dread amount is severe illness, however it was read
    var head = stdHead(x, state), lt = { household: 'Household needs', child: 'Child care', debt: 'Debt', death: 'Death-related needs', dread: 'Additional expense needs (dread)' };
    var mlab = { household: 'Income portion p.m.', child: 'Income portion p.m.', debt: 'Monthly instalment', death: 'Income portion p.m.', dread: 'Monthly', other: 'Monthly' };
    /* Studio 3.10.8 (audit 4): on a POLICY, a benefit line (another insurer's) shows N/A in a pillar no line of the policy has (never an empty box); a quote's table is unchanged */
    var polNone = {}; if (x && !x.kind) ['life', 'sev', 'lsd', 'ip'].forEach(function (pid) { polNone[pid] = !activeLines(x).some(function (l) { return STD_KEYS[pid].some(function (k) { var v = cellVal(l, pid, k, x); return isNum(v) || (typeof v === 'string' && v.trim() && v !== 'N/A'); }); }); });
    var rows = stdRows(x).map(function (l) {
      var cells = {};
      ['life', 'sev', 'lsd', 'ip'].forEach(function (pid) {
        if (stdNA(l, pid) || (l.type === 'other' && polNone[pid])) { cells[pid] = { na: true }; return; }
        var c = {}, nas = 0; STD_KEYS[pid].forEach(function (k) { var v = cellVal(l, pid, k, x); if (v === 'N/A') nas++; c[k] = v === 'N/A' ? (k === 'monthly' && l.type === 'debt' && l.paidBy === 'spouse' ? 'N/A' : null) : v; });          /* Studio 3.7 (item 5): a debt the spouse pays shows its instalment as N/A */
        if (nas && nas === STD_KEYS[pid].length) { cells[pid] = { na: true }; return; }          /* Studio 3.5: a cell the rule makes N/A (a household income protector printed R0, or none on the policy) shows N/A, never an empty white box */
        if (pid === 'ip' && l.type === 'debt' && isNum(c.monthly) && c.monthly > 0) c.instalment = true;
        if (c.instalment) { var ce = x && !x.kind ? cessionFor(x, l) : null; c.cede = ce ? { done: true, bank: ce.letter.bank || l.bank || '', date: ce.letter.date || '', at: ce.at, text: cededText(ce.letter, l) } : { done: false, bank: String(l.bank || '').trim(), text: toCedeText(l) }; }          /* Studio 3.10.5 (Paul 08/12 18:39, item 4): a cession letter on file turns the red note green */
        if (l.type === 'other' && pid !== 'ip' && 'monthly' in c && c.monthly == null) delete c.monthly;          /* Studio 3.4: another insurer's single benefit line has no monthly part unless the document printed one */
        cells[pid] = c;
      });
      var w = l.type === 'dread' || cells.ip.na ? 'N/A' : (x && !x.kind ? waitShort(waitVal(l)) : waitVal(l)), ab = abiVal(l, x), tt = termText(l, x, state), tna = l.type === 'household' && cells.life.na;          /* Studio 3.5.1 (fault 1b): a household line with no life cover has no term */
      /* Studio 3.5.2 (item 5): a line whose income protector is N/A has no waiting period either. (item 4): a death-related line with a lump sum and no income portion (blank, R0, not on the document) is named in red: "Income portion p.m. needed". */
      var lc = cells.life, mneed = l.type === 'death' && lc && !lc.na && isNum(lc.lump) && lc.lump > 0 && !(isNum(lc.monthly) && lc.monthly > 0);
      return { payNote: l.type === 'debt' ? payNoteOf(l, state) : '', bankNA: l.type === 'debt' && !String(l.bank || '').trim(), mneed: mneed, termNA: tna, line: l, type: l.type, need: x && !x.kind && l.type === 'other' && !isJoint(x) ? (clientLife(state, x) || l.label || '') : jointNeed(x, l, l.type === 'other' ? (l.label || '') : lt[l.type] || l.label || '', state), other: !!(l && l.assured === 'other'), sub: x && !x.kind && l.type === 'other' && !isJoint(x) && clientLife(state, x) ? String(l.label || x.product || '') : l.type === 'child' ? [l.name, l.sname].filter(Boolean).join(' ') : l.type === 'debt' ? [l.debt, l.bank].filter(Boolean).join(' \u00b7 ') : '',
        chip: l.type === 'other' ? (x && !x.kind && /discovery/i.test(String(x.insurer || '')) && cells.sev && !cells.sev.na && (l.accelerated === true || l.accelerated === false) ? 'Severe illness: ' + accText(l) : '') : accText(l),          /* Studio 3.10.10 (row 5): a Discovery severe illness is tagged Accelerated or Standalone */ term: tna ? 'N/A' : tt, cells: cells, mlabel: mneed ? 'Income portion p.m. needed' : mlab[l.type] || 'Monthly', wait: w === 'N/A' ? { na: true } : { v: w }, abi: ab === 'N/A' ? { na: true } : { v: ab } };
    });
    var t = shownTotals(x);
    /* Studio 3.5.1 (faults 2 and 3): a totals cell is the lines of its column added up; a column whose lines hold nothing there (every cell N/A, or none at all) is N/A, never an empty cell. Total covers under Income protector = the
       income protector lines added up (a monthly figure: "R12,345 p.m."). */
    var has = function (pid, k) { return rows.some(function (r) { var c = r.cells[pid]; if (r.other) return false; return c && !c.na && k in c && isNum(c[k]); }); };
    var tv = function (pid, k) { return has(pid, k) ? t[pid][k] : 'N/A'; };
    var jp = jointPremium(x, state);
    /* Studio 3.10.3 (Paul 08/12 15:49, item 7, standing rule): a joint-life policy's own table shows NO totals rows (two people's covers added give cover that does not exist); "Total income protected" is shown only on a BrightRock
       table. The figures are still worked out (the policies summary counts each person's own lines). */
    var br = /bright/i.test(String(x && x.insurer || '')), joint = isJoint(x), pol = !!x && !x.kind, show = { covers: !joint || pol, income: !joint && br };
    /* Studio 3.10.13 (item 2, Paul 10/12 15:21): BrightRock has NO separate Retrenchment protector: a table whose policies are all BrightRock has no Retrenchment column; a table that mixes BrightRock with another insurer keeps it (N/A on the BrightRock row) */
    var retrCol = pol && (!br || (state ? sectionRetr(state, isBusiness(state, x)) : false));
    /* Studio 3.10.8 (Paul's approved mock-up, 09/12 12:45): a POLICY's table has its own Retrenchment column (each life's Retrenchment Protector on that life's first row with an income protector, else its first row), and its
       totals row is "Policy total" (on a joint policy "Policy total (<client>)", the client's own life only; the other life's row is greyed and never counted). A quote's table is unchanged. */
    var retr = null, placed = [];
    if (pol) {
      retr = { self: null, other: null };
      extrasOf(x).forEach(function (e) {
        if (!/retrench/i.test(String(e.name || '')) || !isNum(e.monthly)) return;
        var oth = e.assured === 'other', mine = rows.filter(function (rw) { return !!rw.other === oth; }), r = mine.filter(function (rw) { return rw.cells.ip && !rw.cells.ip.na; })[0] || mine[0];
        if (!r) return;
        r.retr = r2((isNum(r.retr) ? r.retr : 0) + e.monthly); placed.push(e);
        retr[oth ? 'other' : 'self'] = r2((retr[oth ? 'other' : 'self'] || 0) + e.monthly);
      });
      rows.forEach(function (r) { if (!isNum(r.retr)) r.retr = 'N/A'; });
    }
    placed = placed.concat(placeExtras(x, rows, placed));          /* Studio 3.10.7 */
    if (pol && lifePartsText(x)) { var lr = rows.filter(function (rw) { return !rw.other && rw.cells.life && !rw.cells.life.na; })[0]; if (lr) (lr.cells.life.xben = lr.cells.life.xben || []).push(lifePartsText(x)); }          /* Studio 3.10.10 (row 3): the old layout's life cover parts, small under the total */
    /* Studio 3.10.11 (item 2, Paul 10/12 09:34): another insurer's policy names each benefit under its amount as the schedule prints it (Absolute Protector Plus (OOD) under lump sum disability), short; only Waiting, ACI and ABI are kept to the figure */
    if (pol && isOtherInsurer(x) && x.benefits) rows.forEach(function (r) { if (r.type !== 'other') return; ['life', 'sev', 'lsd', 'ip'].forEach(function (pid) { var c = r.cells[pid], b = String(x.benefits[pid] || '').trim(); if (c && !c.na && b && !/^not\s+on\s+document$/i.test(b)) c.bname = b.length > 48 ? b.slice(0, 46).replace(/\s+\S*$/, '') + '\u2026' : b; }); });
    var ptLabel = POLICY_TOTAL + (pol && (joint || insuredOnly(x)) ? ' (' + lifeShort(state, x) + ')' : '');
    var oi = pol && insuredOnly(x) && x.insuredOnly.ownerInsured, ownerRow = pol && insuredOnly(x) ? { name: String(x.insuredOnly.owner || 'the owner').trim(), note: (oi ? 'owner and life assured' : 'policy owner') + ', not counted in ' + lifeShort(state, x) + '\'s totals', cell: oi ? 'Owner and life assured: not counted in ' + lifeShort(state, x) + '\'s totals' : 'Policy owner: not an insured life here' } : null;          /* Studio 3.10.9 (item 8; audit fault 7: the owner who is also the primary insured) */
    return { show: show, pol: pol, retrCol: retrCol, ncol: retrCol ? 11 : 10, extras: extrasLine(x, placed), cols: STD_COLS, head: head, rows: rows, aci: x && !x.kind ? (/bright/i.test(String(x.insurer || '')) ? aciShort(fmtAci(x)) : aciPolicy(fmtAci(x))) : fmtAci(x),          /* Studio 3.10.10 (Fault B): another insurer's policy shows only the percentage or Age rated; BrightRock's own ACI words stay as 3.10.9 */ aciFull: fmtAci(x), client: x && !x.kind ? lifeShort(state, x) : '', premium: x ? x.premium : null, feeNote: feeLine(x), ownerRow: ownerRow, premNote: pol ? premNote(x) : '', own: pol ? ownChips(x) : [], ownLabel: OWN_LABEL, premiumLabel: insuredOnly(x) ? insuredPremium(x) : jp.label, premiumOther: jp.otherLine, rates: x ? x.rates : null,
      totals: [{ key: 'covers', label: pol ? ptLabel : 'Total covers', life: tv('life', 'lump'), sev: tv('sev', 'lump'), lsd: tv('lsd', 'lump'), ip: tv('ip', 'monthly'), retr: retr && isNum(retr.self) ? retr.self : 'N/A' },
               { key: 'income', label: 'Total income protected', life: tv('life', 'monthly'), sev: 'N/A', lsd: tv('lsd', 'monthly'), ip: tv('ip', 'monthly') }] };
  }
  /* Studio 3.10.5 (Paul 08/12 18:39, item 4): BrightRock's cession confirmation letters on a policy (it.cessions, read on this computer from the letter's text by docs.cessionFromText). A letter belongs to the policy whose NUMBER it prints
     (never by name) and to the debt line on it whose bank matches and whose cover the ceded amount fits. */
  function cessionsOf(it) { return (it && Array.isArray(it.cessions) ? it.cessions : []).filter(function (c) { return c && !c.removed; }); }
  function bankKey(b) { return norm(String(b || '').replace(/\b(bank|limited|ltd|of south africa|south africa|sa|home loans?|group)\b/gi, ' ')); }
  function sameBank(a, b) { var x = bankKey(a), y = bankKey(b); return !!x && !!y && (x === y || x.indexOf(y) >= 0 || y.indexOf(x) >= 0); }
  var CEDE_PILLAR = function (name) { var n = String(name || '').toLowerCase(); return /perman|disab/.test(n) ? ['lsd', 'lump'] : /tempor|recover|income|instal/.test(n) ? ['ip', 'monthly'] : /death|life/.test(n) ? ['life', 'lump'] : /severe|dread|illness/.test(n) ? ['sev', 'lump'] : null; };
  /* does the letter's ceded amount fit the line's cover (each benefit not above the line's cover in its pillar; a benefit the line has no cover for does not fit) */
  function cessionFits(letter, l) {
    var bs = (letter && letter.benefits) || []; if (!bs.length) return true;
    return bs.every(function (b) { var pk = CEDE_PILLAR(b.name); if (!pk || !isNum(b.amount)) return true; var c = l && l[pk[0]], v = c && typeof c === 'object' ? c[pk[1]] : null; return isNum(v) && b.amount <= v + 0.5; });
  }
  function cessionFor(it, l) {
    if (!l || l.type !== 'debt') return null;
    var list = cessionsOf(it), hit = null;
    list.forEach(function (c, i) { if (hit || !sameBank(c.bank, l.bank)) return; if (cessionFits(c, l)) hit = { letter: c, at: (it.cessions || []).indexOf(c) }; });
    return hit;
  }
  function cededText(c, l) { return 'Ceded to ' + (String((c && c.bank) || (l && l.bank) || 'the bank').trim()) + (c && c.date ? ' \u00b7 ' + c.date : ''); }
  function toCedeText(l) { var b = String((l && l.bank) || '').trim(); return 'To be ceded to ' + (b || 'the bank'); }
  function cessionPDF(cd) { return cd && cd.done ? 'Ceded to ' + (cd.bank || 'the bank') + (cd.date ? ' (' + cd.date + ')' : '') : (cd ? cd.text : 'To be ceded to the bank'); }
  function cessionLine(c) {
    var bs = (c.benefits || []).map(function (b) { return (isNum(b.amount) ? fmtR2(b.amount) : '') + (isNum(b.pct) ? ' (' + b.pct + '%)' : '') + (b.name ? ' of ' + b.name : ''); }).filter(Boolean).join(' and ');
    return [c.bank, c.account ? 'account ' + c.account : '', c.kind === 'partial' ? 'partial cession' : c.kind === 'full' ? 'full cession' : '', bs, c.date].filter(Boolean).join(' \u00b7 ');
  }
  /* Every quote of a block that is not removed, whether or not it is shown (round 2.4: an older FNA is kept in the file and never shown). `quotes` below is what EVERY consumer asks (the screen, the PDF, the Presentation, the checks, the counts, the acceptance rule,
     the replacements): the quotes a section SHOWS, so a quote that is not shown can hold no dot amber, add no "to check" row and decide no card's wording. */
  function rawQuotes(state, blockId) { return active(state && state.blocks && state.blocks[blockId] && state.blocks[blockId].quotes); }
  function rawAll(state) { return schema.QUOTE_KINDS.reduce(function (a, k) { return a.concat(rawQuotes(state, schema.blockOfQuote[k])); }, []); }
  function quotes(state, blockId) { return shownQuotes(state, blockId); }
  function allQuotes(state) { return schema.QUOTE_KINDS.reduce(function (a, k) { return a.concat(quotes(state, schema.blockOfQuote[k])); }, []); }

  /* ---------- counter offers (round 1.2, 24 November) ---------- */
  /* A counter offer is a quote of the same kind and block (counterOf = the id of the quote the client accepted, which is the ROOT of the chain). Everything that must treat a quote and its counter offers as one thing asks these. */
  function parentOf(state, q) {
    var cur = q, seen = {}, n = 0;
    while (cur && cur.counterOf && !seen[cur.id] && n++ < 20) {                                                // a counter offer of a counter offer belongs to the root; a loop (a hand-edited file) belongs to nobody
      seen[cur.id] = 1; var hit = null; rawAll(state).forEach(function (x) { if (x.id === cur.counterOf && x !== cur) hit = x; });
      if (!hit) return null;                                                                                   // a counter offer whose quote is gone is an ordinary quote again
      if (!hit.counterOf) return hit;
      cur = hit;
    }
    return null;
  }
  function isCounter(state, q) { return !!parentOf(state, q); }
  function mainQuotes(state, blockId) { return (blockId ? quotes(state, blockId) : allQuotes(state)).filter(function (q) { return !parentOf(state, q); }); }
  /* Round 2.4 (Paul, 30 November 12:47): each section shows ONLY its own quote, and the FNA is always the LATEST one. When a block of FNA quotes (the new business FNA, or the servicing FNA) holds more than one, only the newest main quote is shown, with its
     counter offers: by its date; two dated ones on the same date, or any pair where one has no date (nothing can be compared), the one ADDED LAST; for a servicing FNA the newest of EACH policy it is tied to. The older ones stay in the file (nothing is deleted) but are not
     shown, not printed and not counted: this ONE function is what `quotes`, and so the screen, the PDF, the Presentation, the shortfall, the checks, the counts and the checklist, all go through. */
  function quoteKey(q) { var d = schema.parseDMY(q && q.date); return d ? d.y * 10000 + d.m * 100 + d.d : 0; }
  /* Studio 3.10.54 (rule 50, Paul 16/12 16:38: 'the oldest date first ... the most recent date must be at the bottom so that there's a nice order of progression'): every list of quotes in DATE ORDER, by the quote's own
     printed date (never the file's date, never the start date); the same date: the lower CP / quote number first; undated last; otherwise as stored. Display order only: nothing in the file changes. get(x) gives the quote of an entry. */
  function noKey(q) { var n = String((q && (q.number || q.quote)) || '').replace(/\D/g, ''); return n ? +n.slice(-15) : Infinity; }
  function byDate(list, get) {
    get = get || function (x) { return x; };
    return (list || []).map(function (x, i) { return { x: x, i: i, q: get(x) }; }).sort(function (a, b) {
      var ka = quoteKey(a.q), kb = quoteKey(b.q);
      if (ka !== kb) return !ka ? 1 : (!kb ? -1 : ka - kb);
      var na = noKey(a.q), nb = noKey(b.q); if (na !== nb) return na < nb ? -1 : 1;
      return a.i - b.i;
    }).map(function (o) { return o.x; });
  }
  /* ---------- roles (Studio 2.5, the Overview framework rulebook approved by Paul on 1 December, sections 1 to 3) ----------
     Every quote has ONE role: current (it became a policy), pending (accepted, not in force yet), proposal (this review, not decided), background (the latest FNA when there is none this review) or history (superseded, declined, not
     taken up, or from an earlier review). History is never shown, printed, presented or counted: it is listed, folded, under "History (not shown)". The role is worked out, never stored. This is the ONE place: `shownQuotes` keeps the rest. */
  function rawCounters(state, root) {
    var l = rawAll(state).filter(function (x) { return x !== root && parentOf(state, x) === root; }), has = function (c) { return !!c.reducedFrom && l.some(function (x) { return x !== c && x.id === c.reducedFrom; }); };
    return l.filter(function (c) { return !has(c); }).concat(l.filter(has));          /* Studio 3.10.29 (item 3): a Reduced COL quote always follows the COL it was reduced from (it is the newest of the chain) */
  }
  function rawLive(state, root) { var c = rawCounters(state, root); return c.length ? c[c.length - 1] : root; }
  function isFnaKind(q) { return !!q && (q.kind === 'fna' || q.kind === 'svfna'); }
  function overviewKey(state) { var h = state && state.header, d = schema.parseDMY(h && h.overviewDate) || schema.parseDMY(h && h.meetingDate); return d ? d.y * 10000 + d.m * 100 + d.d : 0; }
  /* The year THIS review started: the earliest of the meeting, the Fact Find's Date completed and the overview date (a review whose Fact Find was in November and whose overview is dated in January started in November: its quotes of that
     autumn are this review's, not an earlier one's; the lesson of 30 November). A quote is from an earlier review only when it is older than that year. */
  function startYear(state) {
    if (state && state.header && +state.header.reviewYear) return +state.header.reviewYear;          // Studio 3.6: a next review started early
    var h = state && state.header, f = state && state.factFind && state.factFind.facts && state.factFind.facts.header, ys = [h && h.meetingDate, f && f.date, h && h.overviewDate].map(function (x) { var d = schema.parseDMY(x); return d ? d.y : 0; }).filter(Boolean);
    return ys.length ? Math.min.apply(null, ys) : +schema.reviewYear(state);
  }
  /* The year of a figure that is not from this review (a group statement of an earlier year gets a small year chip, rulebook section 3): its year, else null. */
  function olderYear(state, date) { var d = schema.parseDMY(date); return d && d.y < startYear(state) ? d.y : null; }
  function thisYearFna(state) {
    var yr = startYear(state);
    return ['fna', 'svFna'].some(function (b) { return rawQuotes(state, b).some(function (q) { var d = schema.parseDMY(q.date); return !q.fromReview && !parentOf(state, q) && !dead(q) && d && d.y === yr; }); });
  }
  /* Why a main quote is history, or null when it is not (counter offers follow the quote they belong to). */
  function historyWhy(state, q) {
    if (!q || q.removed) return null;
    var d = schema.parseDMY(q.date), yr = startYear(state);
    /* Studio 3.10.3 (Paul 08/12 14:37, item 4): a quote of THIS review the client did not accept (the quote itself, or its counter offer) is never sent to History: it stays on its page with its red Not accepted badge (the FNA keeps
       working the shortfall). Only a quote from an earlier review, or one a newer quote of the same kind replaces, goes to History. */
    /* Paul 08/12 14:44 (standing rule, widened): Not accepted NEVER hides a quote of any kind (FNA, every servicing kind, shortfall, reduced, comparative, counter offer, investment proposal): the decision is never a reason for History. */
    /* Paul 08/12 15:22 (standing rule, item 4c): a quote DECLINED BY THE INSURER never goes to History either: it stays with its red Declined by <insurer> badge and the reason for the decline. */
    var live = rawLive(state, q);
    if (q.fromReview && typeof q.fromReview === 'object') {          // Studio 3.6 (Paul 03/12): a quote carried from last review's overview is History, whatever its date (or none)
      if (!isFnaKind(q)) return 'From the last review' + (q.fromReview.date ? ' (' + q.fromReview.date + ')' : '');          /* Studio 3.10.41 (Paul's GO 15:38, hard rule): only the FNA may be from an earlier review */
      if (accepted(q) && issued(live) && !isServicing(q)) return null;
      if (accepted(q)) { var s0 = schema.parseDMY(live.startDate), sk0 = s0 ? s0.y * 10000 + s0.m * 100 + s0.d : 0, ok0 = overviewKey(state); if (sk0 && (!ok0 || sk0 >= ok0)) return null; }
      if (isFnaKind(q) && !thisYearFna(state)) return null;          // last review's FNA stays as Background while this review has none (the newest of them only: shownQuotes)
      return 'From the last review' + (q.fromReview.date ? ' (' + q.fromReview.date + ')' : '');
    }
    if (!d || d.y >= yr) return null;                                                                     // a quote with no date cannot be told apart from this review's: it stays
    /* Studio 3.10.41 (Paul's GO 14/12 15:38, a HARD rule, from a real client: last year's accepted and not-accepted servicing reduced quotes were shown beside this year's servicing change): a servicing or new-policy quote dated before
       this review started is History, WHATEVER its status (an accepted one is already in the policy, a not-accepted one is dead); never shown, printed, presented, counted, checked or dotted. ONLY the FNA (fna, svFna) may be from an earlier
       review, and only as the client's latest FNA (below, unchanged). Undated quotes: unchanged (above). */
    if (!isFnaKind(q)) return 'From ' + d.y + ', an earlier review';
    if (accepted(q) && issued(live) && !isServicing(q)) return null;                                     // it became a policy: it is current (block 1), whatever its year
    if (accepted(q)) { var s = schema.parseDMY(live.startDate), sk = s ? s.y * 10000 + s.m * 100 + s.d : 0, ok = overviewKey(state); if (sk && (!ok || sk >= ok)) return null; }   // accepted and not in force yet: pending
    if (isFnaKind(q)) return thisYearFna(state) ? 'An older FNA: there is a ' + yr + ' FNA' : null;      // the latest FNA of an earlier review stays as Background while there is none this review
    if ((q.kind === 'svreduced' || q.kind === 'svshortfall') && q.onPolicy) {          /* Studio 3.10.36 (a): a reduced (or shortfall) proposal priced beside the FNA that is shown (same policy, same date) belongs to that FNA's review: never History while it is shown */
      var pk0 = String(q.onPolicy.id || q.onPolicy.number || ''), mate = rawQuotes(state, 'svFna').filter(function (f) { var fd = schema.parseDMY(f.date); return f && !f.removed && !f.counterOf && f.onPolicy && String(f.onPolicy.id || f.onPolicy.number || '') === pk0 && fd && sameReview(f.date, q.date); })[0];          // Studio 3.10.37 (1): the same review, not the same day
      if (mate && !historyWhy(state, mate)) return null;
    }
    return 'From ' + d.y + ', an earlier review';
  }
  /* Studio 3.10.37 (1, the Fix Skills chat: proposals of one review dated 12/12/2025 and 15/12/2025): two documents belong to the SAME review when their dates are within 120 days of each other (a review's quotes are issued over a few weeks) */
  function sameReview(a, b) { var x = schema.parseDMY(a), y = schema.parseDMY(b); if (!x || !y) return true; var t = function (v) { return Date.UTC(v.y, v.m - 1, v.d); }; return Math.abs(t(x) - t(y)) <= 120 * 86400000; }
  /* Studio 3.10.32 (item 6): the pillar a non-BrightRock benefit's own name gives: severe illness (Living Lifestyle, Critical illness, Dread disease) or lump sum disability (Absolute Protector, Capital disability); else null */
  function labelPillar(label) { var x = String(label || '').toLowerCase(); if (!x || /income|temporary|monthly/.test(x)) return null; if (/severe|critical|dread|living\s*lifestyle|illness/.test(x)) return 'sev'; if (/disab|absolute\s*protector|impairment/.test(x)) return 'lsd'; return null; }
  /* Studio 3.10.32 (item 14): a quote with nothing in it */
  /* Studio 3.10.36 (E17) / 3.10.37 (7): a list of payments, a payment or premium history or a debit-order advice is never a policy, schedule or quote */
  var PAYMENTS_RE = /(^|[^a-z])(icb[ _-]+)?payments([^a-z]|$)|payment[ _-]+(history|advice|list)|premium[ _-]+history|debit[ _-]+order[ _-]+(advice|history|schedule)/;
  function paymentsList(name) { return PAYMENTS_RE.test(String(name == null ? '' : name).toLowerCase()); }
  /* Studio 3.10.43 (5, the Fix Skills chat's sweep of 3.10.42): a claim payment letter or statement (an income disability / ICB payment, a once-off claim pay-out) is never a current risk policy: by its file name, or by a reading that says so (claim: true) */
  var CLAIM_RE = /claim[ _-]*(?:payment|pay[ _-]?out|paid|statement|settlement|letter|advice|approval|confirmation)|(?:payment|pay[ _-]?out|settlement)[ _-]*of[ _-]*(?:your[ _-]*|the[ _-]*)?claim|icb[ _-]*(?:claim|payment)|disability[ _-]*claim|we[ _-]*have[ _-]*paid[ _-]*your[ _-]*claim/;
  /* Studio 3.10.45 (1, the Fix Skills chat's retest of 3.10.44: 'Lib Income Disability Payment - <no> - dd.mm.yy' was ticked on Load and then asked 'What are these documents?'): an income disability / income protection payment or pay-out
     in the NAME is a claim payment too (never a bare 'pay-out': a change moment pay-out guide is not one) */
  var CLAIM_RE2 = /(?:income[ _-]*)?disability[ _-]*(?:income[ _-]*|benefit[ _-]*)?pay(?:ments?|[ _-]?outs?)(?![a-z])|income[ _-]*protect(?:ion|or)[ _-]*(?:benefit[ _-]*)?pay(?:ments?|[ _-]?outs?)(?![a-z])|(^|[^a-z])icb([^a-z]|$)/;
  function claimPaper(name) { var x = String(name == null ? '' : name).toLowerCase(); return CLAIM_RE.test(x) || (CLAIM_RE2.test(x) && !/change[ _-]*moment|cmpo/.test(x)); }
  /* Studio 3.10.45 (1): a Fact Find personal risk row (or its waiting item) whose own words say it is a claim payment: a claim, an ICB / disability payment, a pay-out (never 'no claims', never a change moment pay-out guide) */
  function claimWords(text) { var x = String(text == null ? '' : text).toLowerCase(); if (!x.trim() || /change[ _-]*moment|cmpo/.test(x)) return false; return claimPaper(x) || /(^|[^a-z])(?:icb|pay[ _-]?outs?)([^a-z]|$)/.test(x) || (/(^|[^a-z])claim(?:s|ed)?([^a-z]|$)/.test(x) && !/(^|[^a-z])no[ _-]+claims?([^a-z]|$)/.test(x)); }
  /* Studio 3.10.43 (1, the Fix Skills chat 14/12): a quote READ FROM A FILE that gave no date, no line and no premium (e.g. 'FNA <8-digit number>.pdf') is empty whatever its number (taken from the file name) or status (accepted by a signed copy or by Paul): never shown */
  function lineFigure(l) { var p = function (v) { return isNum(v) && v > 0; }; return !!(l && !l.removed && ((l.life && (p(l.life.lump) || p(l.life.monthly))) || (l.sev && p(l.sev.lump)) || (l.lsd && (p(l.lsd.lump) || p(l.lsd.monthly))) || (l.ip && p(l.ip.monthly)))); }
  function emptyRead(q) {
    if (!q || q.removed || q.counterOf || !(q.src && q.src.file)) return false;          // a quote added by hand (no file) is Paul's: never dropped here
    if (String(q.date || '').trim() || (isNum(q.premium) && q.premium > 0) || (isNum(q.amount) && q.amount > 0) || (isNum(q.lump) && q.lump > 0)) return false;          // a quote started from its file name's date waits for its reading
    return !(q.lines || []).some(lineFigure);          // the Fact Find's blank need lines do not make a quote: a read gives a date, a premium or a figure
  }
  function emptyQuote(q) {
    if (emptyRead(q)) return true;
    if (!q || q.removed || q.counterOf || q.statusBy === 'person' || q.status === 'accepted') return false;
    /* Studio 3.10.37 (7, a file saved by an earlier build): a quote whose only 'number' is the date in its file name ('FNA 12112013.pdf') has no number; a document read that gave no number, premium or line is empty too */
    var nm0 = String(q.number || '').replace(/\D/g, ''), fd0 = String((q.src && q.src.file) || '').replace(/\D/g, ''); if (/^\d{8}$/.test(nm0) && fd0 === nm0 && !(isNum(q.premium) && q.premium > 0)) { var dd0 = +nm0.slice(0, 2), mm0 = +nm0.slice(2, 4), yy0 = +nm0.slice(4); if (dd0 >= 1 && dd0 <= 31 && mm0 >= 1 && mm0 <= 12 && yy0 >= 1990 && yy0 <= 2100) nm0 = ''; } else nm0 = String(q.number || '').trim();
    if (nm0 || (isNum(q.premium) && q.premium > 0) || q.signedFile || q.cmp || (q.onPolicy && (q.onPolicy.id || q.onPolicy.number)) || String(q.reason || '').trim()) return false;          // the insurer alone (a new quote is BrightRock) is not a quote
    return !(q.lines || []).some(function (l) { return l && !l.removed; }) && !(isNum(q.amount) && q.amount > 0) && !(isNum(q.lump) && q.lump > 0);          // no line at all (a line typed by hand, even without figures yet, keeps it)
  }

  var ALL_OF_REVIEW = { svReduced: 1, svShortfall: 1, reduced: 1, shortfallQuote: 1 }, SET_PAIR = { svReduced: 'svShortfall', svShortfall: 'svReduced' };
  function shownQuotes(state, id) {
    var all = rawQuotes(state, id), mains = all.filter(function (q) { return !parentOf(state, q) && !historyWhy(state, q); });
    /* Studio 3.10.45 (Paul's rule 15/12 07:22: 'A client can always request more than 1 quote. If the quote is in the folder and it is recent, we include it to present to the client. If we don't want it, we remove it from the
       folder and then we don't want it in the Overview.'): the newest-only rule for quotes of one kind on one policy is GONE, servicing and new business alike (3.10.32's re-issued-set rule too): every quote of THIS review is
       shown (earlier reviews are History above, historyWhy). Only the FNA keeps its rule (the latest, the one Needs & shortfall, the PDF and the Presentation are built on) */
    var keep = mains;
    if ((id === 'fna' || id === 'svFna') && mains.length > 1) {          // the FNA only: the latest (of each policy for a servicing FNA), the one the Needs & shortfall page works from
      var best = {};
      mains.forEach(function (q) { var sv = id === 'svFna', g = sv ? String((q.onPolicy && (q.onPolicy.id || q.onPolicy.number)) || '') : '', b = best[g], kq = quoteKey(q), kb = b ? quoteKey(b) : 0; if (!b || !kq || !kb || kq >= kb) best[g] = q; });
      keep = Object.keys(best).map(function (g) { return best[g]; });
    }
    var mine = all.filter(function (q) { return keep.indexOf(parentOf(state, q) || q) >= 0; });
    return byDate(mine.filter(function (q) { return !parentOf(state, q); })).reduce(function (o, r) { return o.concat([r], mine.filter(function (q) { return q !== r && parentOf(state, q) === r; })); }, []);          /* Studio 3.10.54 (rule 50): oldest first, each chain behind its quote in its own order */
  }
  /* The quotes kept in the file but not shown: all of them, and only the main ones. */
  function supersededQuotes(state, id) { var sh = shownQuotes(state, id); return rawQuotes(state, id).filter(function (q) { return sh.indexOf(q) < 0; }); }
  /* The role of a quote and, for history, the reason (one line). */
  function quoteRole(state, q) {
    if (!q || q.removed) return { role: 'history', why: 'Removed' };
    var root = parentOf(state, q) || q, b = schema.blockOfQuote[root.kind], why = historyWhy(state, root);
    if (why) return { role: 'history', why: why };
    if (b && shownQuotes(state, b).indexOf(root) < 0) return { role: 'history', why: 'Replaced by a newer ' + ((schema.blocksById[b] && schema.blocksById[b].one) || 'quote') };
    var live = rawLive(state, root);
    if (accepted(root) && !dead(live)) return { role: issued(live) && !isServicing(root) ? 'current' : 'pending', why: '' };
    if (isFnaKind(root) && earlierOf(state, root)) return { role: 'background', why: '' };
    return { role: 'proposal', why: '' };
  }
  /* Everything the page keeps but does not show (the "History (not shown)" list), newest first: { q, block, why, path }. */
  function historyList(state) {
    var out = [];
    schema.QUOTE_KINDS.forEach(function (k) {
      var b = schema.blockOfQuote[k], list = (state && state.blocks && state.blocks[b] && state.blocks[b].quotes) || [];
      if (out.some(function (o) { return o.block === b; })) return;
      list.forEach(function (q, i) { if (q.removed || parentOf(state, q)) return; var r = quoteRole(state, q); if (r.role === 'history') out.push({ q: q, block: b, why: r.why, path: 'blocks.' + b + '.quotes.' + i }); });
    });
    return out.sort(function (a, b) { return quoteKey(b.q) - quoteKey(a.q); });
  }
  function hiddenQuotes(state, id) { return supersededQuotes(state, id).filter(function (q) { return !parentOf(state, q); }); }
  /* Every FNA the client has that the page shows, of EITHER kind (the new business FNA and the servicing FNA), main quotes only: "on file" is a claim about the client, not about one block. */
  function fnaAll(state) { return shownQuotes(state, 'fna').concat(shownQuotes(state, 'svFna')).filter(function (q) { return !parentOf(state, q); }); }
  function anyFna(state) { return fnaAll(state).length > 0; }
  /* The latest FNA the client has, when it is older than the year of this review (Paul's rule of 30 November 13:16): it is still the one used, and the page says plainly "No <review year> FNA on file - the latest FNA is from <year> (<date>)" on
     the menu, the block page, the PDF and the front page. The years come from the review year and the FNA's own date. The sentence is said only of the client's LATEST FNA of either kind (a servicing FNA of an earlier year does not say it while a
     newer new business FNA exists, and the other way round), only when every FNA shown can be dated (an undated one might be this year's), and never on a counter offer. */
  function earlierOf(state, q) {
    if (!q || (q.kind !== 'fna' && q.kind !== 'svfna') || parentOf(state, q)) return null;
    var d = schema.parseDMY(q.date); if (!d) return null;
    var top = 0, undated = false; fnaAll(state).forEach(function (x) { var kx = quoteKey(x); if (!kx) undated = true; else if (kx > top) top = kx; });
    if (undated || quoteKey(q) < top) return null;
    var yr = +schema.reviewYear(state), t = 'No ' + yr + ' FNA on file - the latest FNA is from ' + d.y + ' (' + String(q.date).trim() + ')';
    return d.y < yr ? { year: d.y, thisYear: yr, text: t, short: t } : null;
  }
  function earlierFna(state, id) { var r = null; shownQuotes(state, id).forEach(function (q) { if (!r && !parentOf(state, q)) r = earlierOf(state, q); }); return r; }
  /* The counter offers of a quote, oldest first (the order of the block's list); the last one is the live one. */
  function counterOffers(state, root) { return !root ? [] : rawCounters(state, root); }          // Studio 2.5: from every quote, so a quote in History keeps its counter offers and its words
  function liveCounter(state, root) { var c = counterOffers(state, root); return c.length ? c[c.length - 1] : null; }
  function effectiveQuote(state, root) { return liveCounter(state, root) || root; }                            // the quote that will become the policy: the newest counter offer, else the quote itself
  function counterDead(state, root) { var c = liveCounter(state, root); return !!c && dead(c); }               // the client did not accept the counter offer: nothing comes of the quote
  function chainIds(state, q) { var root = (q && parentOf(state, q)) || q, o = {}; if (!root) return o; o[root.id] = 1; counterOffers(state, root).forEach(function (c) { o[c.id] = 1; }); return o; }
  /* The quote that has become a policy: the live counter offer when it is accepted (policy number and start date from it, else from the quote it came from), or the quote itself when it has no counter offer. null: none. */
  function chainIssued(state, root) {
    var c = liveCounter(state, root);
    if (!c) return issued(root) ? root : null;
    if (!accepted(c) || !accepted(root)) return null;
    var no = c.policyNo || root.policyNo, sd = c.startDate; if (!no || !sd) return null;                           // the same policy number; the start date is the counter offer's own (the letter's proposed date is in offer.startDate)
    var own = activeLines(c).length > 0, off = c.offer || {};                                                  // a counter offer known only from its letter has no lines yet: the policy keeps the quote's lines, benefits and ACI so it is not an empty policy
    return Object.assign({}, c, { policyNo: no, startDate: sd, insurer: c.insurer || root.insurer, productName: c.productName || root.productName,
      lines: own ? c.lines : root.lines, aci: own ? c.aci : root.aci, aciText: own ? c.aciText : root.aciText, benefits: own ? c.benefits : root.benefits, cmp: c.cmp || (own ? null : root.cmp),
      premium: isNum(c.premium) ? c.premium : isNum(off.revPremium) ? off.revPremium : root.premium });
  }
  /* Whether a quote can have a counter offer added: the client accepted it and underwriting came back with loadings, exclusions or both. */
  function canCounter(state, q) { var u = uwOf(q); return !!q && !q.counterOf && !parentOf(state, q) && accepted(q) && (u === 'loadings' || u === 'exclusions' || u === 'both'); }
  /* Before, after and the difference of a counter offer's premium: the quotes' own printed premiums (rule 39), else the letter's, the premium of the quote before it in the chain and the counter offer's own premium. */
  function counterPremium(state, c) {
    var root = parentOf(state, c); if (!root) return null;
    var chain = [root].concat(counterOffers(state, root)), prev = c.reducedFrom ? root : chain[Math.max(0, chain.indexOf(c) - 1)], off = c.offer || {};          /* Studio 3.10.29: a Reduced COL against the SIGNED quote too (rule 39) */
    var feeBasis = isNum(prev.premium) && isNum(off.origPremium) && cents(prev.premium) !== cents(off.origPremium) && cents(exFee(prev)) === cents(off.origPremium);          // the letter prints the signed premium without the policy fee: its own figure keeps before and after on one basis
    var before = isNum(prev.premium) && !feeBasis ? prev.premium : isNum(off.origPremium) ? off.origPremium : isNum(prev.premium) ? prev.premium : null, after = isNum(c.premium) ? c.premium : isNum(off.revPremium) ? off.revPremium : null;          // Studio 3.10.23 (rule 39, Paul 12/12 10:21): before is the SIGNED quote's premium (the quote before it in the chain), to the cent; the letter's original premium only when the quote has none. After: the counter offer quote's own printed premium (3.10.49 item 1), the letter's only when it has none
    var diff = isNum(before) && isNum(after) ? r2(after - before) : null;
    return { before: before, after: after, diff: diff, pct: isNum(diff) && before > 0 ? Math.round(diff / before * 10000) / 100 : null, prev: prev };
  }
  /* ---------- Studio 3.10.21 (Paul's yes 16:37, items 7-10): the counter offer is the LIVE quote ----------
     A counter offer the client has not turned down is the quote of its block: on top, with its badge; the quote it replaces stays in the file, folded and greyed under it ('Replaced by counter offer CP <n>'), never deleted.
     Turned down (not accepted): the original is on top again (for a servicing quote the current policy stays as it is) and the counter offer folds under it with its red badge. Only the live quote is shown to the client. */
  function replacedBy(state, root) { if (!root || root.counterOf || parentOf(state, root)) return null; var c = liveCounter(state, root); return c && !dead(c) ? c : null; }
  function liveQuote(state, root) { return replacedBy(state, root) || root; }
  /* Studio 3.10.29 (Paul's GO 12/12 22:44, item 1): the 3.10.21 rule "the quote a live counter offer replaces is never shown to the client" is WITHDRAWN. The client sees each quote with its whole chain: the SIGNED quote in full first,
     the counter offer (COL) in full below it, and a Reduced COL below that. clientQuotes: the main quotes (one per chain); clientChain: the chain in that order (a counter offer an even newer COL replaced, not reduced, stays out). */
  function clientQuotes(state, blockId) { return shownQuotes(state, blockId).filter(function (q) { return !parentOf(state, q); }); }
  function clientChain(state, root) {
    if (!root) return []; root = parentOf(state, root) || root;
    var b = schema.blockOfQuote[root.kind], sh = shownQuotes(state, b), cs = counterOffers(state, root).filter(function (c) { return sh.indexOf(c) >= 0; }), live = replacedBy(state, root);
    if (!live || cs.indexOf(live) < 0) return [root].concat(cs);
    var col = reducedOf(state, live); return [root].concat(cs.filter(function (c) { return c === live || c === col; }));
  }
  /* Studio 3.10.29 (item 3): a Reduced COL quote ('BR Reduced COL Quote - <CP> - ...') is a counter offer of the SIGNED quote (counterOf) that names the COL it was reduced from (reducedFrom, contract revision iii). */
  function reducedOf(state, c) { var root = c && c.reducedFrom ? parentOf(state, c) : null; return root ? counterOffers(state, root).filter(function (x) { return x !== c && x.id === c.reducedFrom; })[0] || null : null; }
  function reducedBy(state, c) { var root = c && c.counterOf ? parentOf(state, c) : null; if (!root) return null; var r = counterOffers(state, root).filter(function (x) { return x !== c && x.reducedFrom === c.id && !dead(x); }); return r.length ? r[r.length - 1] : null; }
  function signedPct(d, b) { return isNum(d) && isNum(b) && b > 0 ? (d / b * 100) : null; }
  function signedR(v) { return !isNum(v) ? '' : (cents(v) > 0 ? '+' : cents(v) < 0 ? '-' : '') + fmtR2(Math.abs(v)); }
  function signedP(v) { return !isNum(v) ? '' : (Math.round(v * 10) > 0 ? '+' : Math.round(v * 10) < 0 ? '-' : '') + Math.abs(Math.round(v * 10) / 10).toFixed(1) + '%'; }
  /* Studio 3.10.29 (item 2): the highlighted line under a COL quote: its premium against the SIGNED quote's (rule 39) in rand and per cent, and each loading or exclusion it adds, by pillar. Screen, PDF and Presentation.
     { before, after, diff, pct, added: [{ pillar, label, items }], text } or null */
  function colLine(state, c) {
    var root = c && c.counterOf && !c.reducedFrom ? parentOf(state, c) : null; if (!root) return null;
    var pr = counterPremium(state, c) || {}, before = isNum(root.premium) ? root.premium : isNum(pr.before) ? pr.before : null, after = isNum(pr.after) ? pr.after : isNum(c.premium) ? c.premium : null;
    var diff = isNum(before) && isNum(after) ? r2(after - before) : null, pct = signedPct(diff, before);
    var sv = isServicing(root), pol = sv ? servicingPolicy(state, root) : null;
    var baseT = root.printedTerms && termsCount(root.printedTerms) ? root.printedTerms : sv && pol && pol.terms && termsCount(pol.terms) && !(pol.terms.src && pol.terms.src.kind === 'counteroffer') ? pol.terms : { loadings: [], exclusions: [] };
    var added = [];
    PILLAR_IDS.forEach(function (pid) {
      var a = pillarTerms(baseT, pid), b = pillarTerms(c.terms, pid), items = [];
      b.loadings.forEach(function (x) { if (!a.loadings.some(function (y) { return y.pct === x.pct; })) items.push('a ' + x.text); });
      b.exclusions.forEach(function (x) { if (!a.exclusions.some(function (y) { return y.key === x.key; })) items.push(x.text); });
      if (items.length) added.push({ pillar: pid, label: schema.PILLAR_SHORT[pid], items: items });
    });
    var prem = isNum(before) && isNum(after) ? 'premium ' + fmtR2(before) + ' → ' + fmtR2(after) + ', ' + signedR(diff) + (isNum(pct) ? ', ' + signedP(pct) : '') : isNum(after) ? 'premium ' + fmtR2(after) + ' (the signed quote’s premium is not on file)' : 'premium not on the letter or the quote';
    var text = 'Compared with the signed quote' + (root.number ? ' CP ' + String(root.number).trim() : '') + ': ' + prem + '. ' + (added.length ? 'Added: ' + added.map(function (x) { return x.label + ': ' + x.items.join(', '); }).join('; ') + '.' : 'No loading or exclusion added.');
    return { before: before, after: after, diff: diff, pct: pct, added: added, text: text };
  }
  /* Studio 3.10.29 (item 3): the cover difference table directly below the Reduced COL quote: each need line by pillar, the signed quote / the COL / the Reduced COL, reductions highlighted (the ONLY place a decrease in cover is
     highlighted), and a premium row. { cols: [signed, col, reduced labels], rows: [{ need, pillar, label, monthly, v: [s, c, r], less }], premium: [s, c, r] } or null */
  function reducedTable(state, r) {
    var col = reducedOf(state, r), root = col ? parentOf(state, r) : null; if (!root) return null;
    var keyOf = function (l) { return l.type + '|' + norm(l.type === 'debt' ? (l.docDebt || l.debt || '') : ((l.name || '') + ' ' + (l.sname || ''))); };
    var nameOf = function (l) { var t = (schema.lineTypesById[l.type] || {}).l || l.label || l.type; return l.type === 'debt' && l.debt ? t + ' ' + l.debt : (l.name ? t + ' (' + l.name + ')' : t); };
    var Ls = activeLines(root), Lc = activeLines(col).length ? activeLines(col) : Ls, Lr = activeLines(r), keys = [], names = {};
    [Ls, Lc, Lr].forEach(function (L) { L.forEach(function (l) { var k = keyOf(l); if (keys.indexOf(k) < 0) { keys.push(k); names[k] = nameOf(l); } }); });
    var val = function (L, k, pid) { var tot = null; L.forEach(function (l) { if (keyOf(l) !== k) return; var v = lineVal(l, pid, pid === 'ip' ? 'monthly' : 'lump'); if (isNum(v)) tot = r2((tot || 0) + v); }); return tot; };
    var rows = [];
    keys.forEach(function (k) {
      PILLAR_IDS.forEach(function (pid) {
        var v = [val(Ls, k, pid), val(Lc, k, pid), val(Lr, k, pid)]; if (!v.some(isNum)) return;
        var base = isNum(v[1]) ? v[1] : v[0], less = isNum(base) && base > 0 && (!isNum(v[2]) || cents(v[2]) < cents(base));
        rows.push({ key: k, need: names[k], pillar: pid, label: schema.PILLAR_SHORT[pid], monthly: pid === 'ip', v: v, less: less });
      });
    });
    var cp = counterPremium(state, col) || {}, colPrem = isNum(cp.after) ? cp.after : isNum(col.premium) ? col.premium : null;
    var cols = ['Signed quote' + (root.number ? ' CP ' + String(root.number).trim() : ''), 'Counter offer' + (counterNo(col) ? ' CP ' + counterNo(col) : ''), 'Reduced counter offer' + (r.number ? ' CP ' + String(r.number).trim() : '')];
    return { cols: cols, rows: rows, premium: [isNum(root.premium) ? root.premium : null, colPrem, isNum(r.premium) ? r.premium : null], signed: root, col: col, reduced: r };
  }
  function counterNo(c) { var o = c && c.offer && typeof c.offer === 'object' ? c.offer : {}; return String(o.revisedNumber || (c && c.number) || '').trim(); }
  var NO_EXPIRY = 'Expiry date not printed on the letter';
  function counterExpiry(c) { var o = c && c.offer && typeof c.offer === 'object' ? c.offer : {}; return String(o.expires || '').trim(); }
  function counterBadge(state, c) {
    if (!c || !c.counterOf) return '';
    if (c.status === 'notaccepted') return 'Counter offer not accepted';
    { var rb = reducedBy(state, c); if (rb) return 'Replaced by reduced counter offer' + (rb.number ? ' CP ' + String(rb.number).trim() : '') + ''; }          /* Studio 3.10.29 (item 3): one acceptance for the whole chain (the Studio's card says the decision is on the Reduced COL) */
    if (c.reducedFrom && reducedOf(state, c)) { if (c.status === 'accepted') return 'Reduced counter offer accepted'; var rx = counterExpiry(c); return 'Reduced counter offer \u00b7 Pending client decision (' + (rx ? 'expires ' + rx : NO_EXPIRY) + ')'; }          /* Studio 3.10.62 (Paul's answer A, 18/12 09:07) */
    if (c.status === 'accepted') return 'Counter offer accepted';
    if (c.signedFile || (c.offer && c.offer.signed)) return 'Counter offer signed';          /* Studio 3.10.26 (item 2): Signed once a signed copy exists */
    var ex = counterExpiry(c); return 'Counter offer \u00b7 Pending client decision (' + (ex ? 'expires ' + ex : NO_EXPIRY) + ')';          /* Studio 3.10.62 (Paul's answer A, 18/12 09:07): the same words on the Studio, the PDF and the Presentation */
  }
  /* Studio 3.10.62 (Paul's standing rule, 18/12 09:04): a SIGNED quote (the client accepted it; servicing or new business; never a counter offer itself) shows two markers, the same on the Studio, the PDF and the Presentation:
     'Signed' and its stage. Stage 1 no counter offer: 'Accepted \u00b7 Pending underwriting'; stage 2 a counter offer (COL or reduced COL) of it is waiting: 'Underwriting terms issued'; stage 3 the client accepted the counter
     offer: 'Replaced by counter offer CP <n>' (kept, greyed). Only from the plain acceptance (underwriting pending): an outcome chosen by hand (Standard rates, loadings, declined, Reduction in progress) keeps its own words;
     a counter offer the client turned down keeps the existing wording. Display only: worked out at every draw, never stored. */
  function isSigned(q) { return !!q && !q.counterOf && !q.removed && q.status === 'accepted'; }
  /* Studio 3.10.64 (Paul's standing rule 18/12 12:03): the mark reads 'Signed dd/mm/yyyy' when the date the client signed is on file (read from the signed copy, or typed), else 'Signed' */
  function signedText(q) { var d = String((q && q.signedDate) || '').trim(); return 'Signed' + (d ? ' ' + d : ''); }
  /* Studio 3.10.64: a reason drafted on Load from the client's notes (q.whySrc / q.reasonSrc st 'verify') is amber on the Studio only; the PDF and the Presentation show it once ticked or typed */
  function draftOpen(src) { return !!src && typeof src === 'object' && src.st === 'verify'; }
  function clientWhy(q) { return q && draftOpen(q.whySrc) ? '' : whyText(q); }
  function clientReason(q) { return q && draftOpen(q.reasonSrc) ? '' : String((q && q.reason) || '').trim(); }
  function signedStage(state, q) {
    if (!isSigned(q) || !state) return null;
    var u = uwOf(q); if (u && u !== 'pending') return null;
    var c = liveCounter(state, q); if (!c || dead(c)) return null;
    return c.status === 'accepted' ? { stage: 3, text: replacedBadge(c), cls: 'replaced' } : { stage: 2, text: 'Underwriting terms issued', cls: 'underwriting' };
  }
  function replacedBadge(c) { var n = counterNo(c); return 'Replaced by counter offer' + (n ? ' CP ' + n : ''); }
  /* the terms of one pillar as plain items: loadings { key, text, pct } and exclusions { key, text, what } */
  function pillarTerms(t, pid) {
    t = t && typeof t === 'object' ? t : {}; var out = { loadings: [], exclusions: [] };
    (t.loadings || []).forEach(function (l) { if (!l || !isNum(l.pct) || !(l.pct > 0)) return; var col = schema.cellOf(l.need, l.column), pil = col ? col.pillars : PILLAR_IDS.indexOf(l.pillar) >= 0 ? [l.pillar] : (schema.BENEFIT_PILLARS[l.benefit] || PILLAR_IDS); if (pil.indexOf(pid) >= 0 && !out.loadings.some(function (x) { return x.pct === l.pct; })) out.loadings.push({ pct: l.pct, text: pctText(l.pct) + ' loading' }); });
    termRefs({ terms: { exclusions: t.exclusions || [] } }).forEach(function (r, i) {
      if (r.pillars.indexOf(pid) < 0) return;
      var no = r.text.replace(/^Exclusion\s+/, '').replace(/\*/g, '').trim(), e = (t.exclusions || []).filter(function (x) { return x && exNo(x) === no; })[0] || {}, what = String(e.what || e.words || '').trim();
      var key = what ? what.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() : 'no ' + no;
      if (!out.exclusions.some(function (x) { return x.key === key; })) out.exclusions.push({ key: key, no: no, what: what, text: 'Exclusion ' + no + (what ? ' (' + (what.length > 90 ? what.slice(0, 87).replace(/\s+\S*$/, '') + '…' : what) + ')' : '') });
    });
    return out;
  }
  /* What a counter offer changes, pillar by pillar, against a base: a servicing counter offer against the policy's CURRENT terms (item 4), a new business one against the quote it replaces. Both are shown; nothing is decided.
     { base: 'policy' | 'quote', baseKnown, policy, pillars: [{ pillar, label, added: [], removed: [], changed: [], text }], none } */
  function counterChanges(state, c) {
    var root = c && c.counterOf ? parentOf(state, c) : null; if (!root) return null;
    var sv = isServicing(root), pol = sv ? servicingPolicy(state, root) : null, baseT = null, known = true;
    if (sv) {
      var own = pol && pol.terms && typeof pol.terms === 'object' && !(pol.terms.src && pol.terms.src.kind === 'counteroffer' && pol.terms.src.quote === c.id) ? pol.terms : null, tc = pol && pol.termsCheck && typeof pol.termsCheck === 'object' ? pol.termsCheck : null;
      baseT = own && termsCount(own) ? own : { loadings: [], exclusions: [] };
      known = !!pol && (!!(own && termsCount(own)) || !!(tc && (tc.status === 'none' || tc.status === 'absent' || tc.status === 'printed')));
    } else baseT = root.printedTerms && typeof root.printedTerms === 'object' ? root.printedTerms : { loadings: [], exclusions: [] };
    var out = [];
    PILLAR_IDS.forEach(function (pid) {
      var a = pillarTerms(baseT, pid), b = pillarTerms(c.terms, pid), added = [], removed = [], changed = [];
      if (a.loadings.length === 1 && b.loadings.length === 1 && a.loadings[0].pct !== b.loadings[0].pct) changed.push('the loading changes from ' + pctText(a.loadings[0].pct) + ' to ' + pctText(b.loadings[0].pct));
      else { b.loadings.forEach(function (x) { if (!a.loadings.some(function (y) { return y.pct === x.pct; })) added.push('a ' + x.text); }); a.loadings.forEach(function (x) { if (!b.loadings.some(function (y) { return y.pct === x.pct; })) removed.push('the ' + x.text); }); }
      b.exclusions.forEach(function (x) { if (!a.exclusions.some(function (y) { return y.key === x.key; })) added.push(x.text); });
      a.exclusions.forEach(function (x) { if (!b.exclusions.some(function (y) { return y.key === x.key; })) removed.push(x.text); });
      if (!added.length && !removed.length && !changed.length) return;
      var parts = [].concat(added.length ? [added.join(' and ') + (added.length > 1 ? ' are' : ' is') + ' added'] : [], removed.length ? [removed.join(' and ') + (removed.length > 1 ? ' are' : ' is') + ' removed'] : [], changed);
      out.push({ pillar: pid, label: schema.PILLAR_SHORT[pid], added: added, removed: removed, changed: changed, before: a, after: b, text: schema.PILLAR_SHORT[pid] + ': ' + parts.join('; ') });
    });
    return { base: sv ? 'policy' : 'quote', baseKnown: known, policy: pol, pillars: out, none: !out.length };
  }
  /* Studio 3.10.23 fix (4) (rule 39, Paul 12/12 10:21 and 10:24): the signed quote a counter offer counters, against the letter's "original Cover Proposal". BrightRock re-issues and re-prices the signed quote under a new CP when the
     start date moves, so the letter may name a CP that is not the signed one. And a counter offer with NO loading (exclusions only, or nothing) must cost exactly what the signed quote costs, to the cent.
     { signed, signedNo, signedPremium, signedStart, reissued: { no, premium, start } | null, loading, explained: 'start' | 'rates' | null, noLoadDiff: the difference in rand when there is no loading, nothing printed explains it and the premiums differ by a cent or more, else null } */
  function counterSigned(state, c) {
    var root = c && c.counterOf ? parentOf(state, c) : null; if (!root) return null;
    var off = c.offer && typeof c.offer === 'object' ? c.offer : {}, dg = function (v) { return String(v == null ? '' : v).replace(/\D/g, ''); };
    var sNo = String(root.number || '').trim(), oNo = String(off.originalNumber || '').trim();
    var reissued = oNo && dg(oNo) !== dg(sNo) ? { no: oNo, premium: isNum(off.origPremium) ? off.origPremium : null, start: String(off.startDate || '').trim() } : null;
    var loading = ((c.terms && c.terms.loadings) || []).some(function (l) { return l && isNum(l.pct) && l.pct > 0; });
    var pr = counterPremium(state, c), after = pr && isNum(pr.after) ? pr.after : null;
    var sStart = String(root.startDate || '').trim(), cStart = String(c.startDate || off.startDate || '').trim(), dk = function (d) { var x = schema.parseDMY(d); return x ? x.y * 10000 + x.m * 100 + x.d : 0; };
    var sRates = norm(normRates(root.rates)), cRates = norm(normRates(c.rates));
    /* Paul 12/12 10:28: a no-loading difference the printed documents explain (the start date moved, so a policy anniversary may fall in between; the rate set changed) shows NOTHING: the overview never highlights a decrease in cover */
    var explained = (dk(sStart) && dk(cStart) && dk(sStart) !== dk(cStart)) ? 'start' : (sRates && cRates && sRates !== cRates) ? 'rates' : null;
    var noLoadDiff = !c.reducedFrom && !loading && !explained && isNum(root.premium) && isNum(after) && cents(after) !== cents(root.premium) ? r2(after - root.premium) : null;
    return { signed: root, signedNo: sNo, signedPremium: isNum(root.premium) ? root.premium : null, signedStart: sStart, counterNo: counterNo(c), counterPremium: after, counterStart: cStart, reissued: reissued, loading: loading, explained: explained, noLoadDiff: noLoadDiff };
  }
  /* The Studio banner on the live counter offer's card (item 8): 'BrightRock counter offer: <what changed per pillar>. Premium <unchanged at R x / R x to R y>. Offer expires <date>. Not yet signed.' */
  function counterBanner(state, c) {
    if (!c || !c.counterOf || dead(c)) return '';
    var ch = counterChanges(state, c), pr = counterPremium(state, c), ex = counterExpiry(c);
    var what = !ch ? '' : ch.none ? 'no change to the terms' + (ch.base === 'policy' ? ' of the current policy' : '') : ch.pillars.map(function (p) { return p.text; }).join('; ');
    var prem = !pr || !isNum(pr.after) ? 'not on the letter' : isNum(pr.before) && cents(pr.before) === cents(pr.after) ? 'unchanged at ' + fmtR2(pr.after) : isNum(pr.before) ? fmtR2(pr.before) + ' to ' + fmtR2(pr.after) : fmtR2(pr.after);
    return [tradeName(c.insurer || (parentOf(state, c) || {}).insurer) + ' counter offer: ' + what, 'Premium ' + prem, ex ? 'Offer expires ' + ex : NO_EXPIRY, c.status === 'accepted' ? 'Signed' : 'Not yet signed'].join('. ') + '.';
  }
  /* Studio 3.10.24 (item 4, Paul 12/12 14:53): the counter offer card's "What changed from the signed quote" box, three lines: (1) the premium and the start date, (2) the exclusions added, kept and fallen away, (3) the needs and
     benefits the same or changed. Against the SIGNED quote (the quote it counters); its exclusions are its own printed ones, else (servicing) the policy's current ones. Facts only, never a judgement. */
  function exclList(t) {          // one entry per exclusion wording: { key, no, what, short, pillars }
    var out = []; t = t && typeof t === 'object' ? t : {};
    termRefs({ terms: { exclusions: t.exclusions || [] } }).forEach(function (r) {
      var no = r.text.replace(/^Exclusion\s+/, '').replace(/\*/g, '').trim(), e = (t.exclusions || []).filter(function (x) { return x && exNo(x) === no; })[0] || {}, what = String(e.what || e.words || '').trim();
      var key = what ? what.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() : 'no ' + no, have = out.filter(function (x) { return x.key === key; })[0];
      if (have) { r.pillars.forEach(function (pp) { if (have.pillars.indexOf(pp) < 0) have.pillars.push(pp); }); return; }
      out.push({ key: key, no: String(e.no == null ? no : e.no).trim() || no, what: what, type: String(e.why || e.type || '').trim(), short: what.length > 90 ? what.slice(0, 87).replace(/\s+\S*$/, '') + '…' : what, pillars: r.pillars.slice() });
    });
    out.forEach(function (x) { x.pillars = PILLAR_IDS.filter(function (pp) { return x.pillars.indexOf(pp) >= 0; }); x.on = x.pillars.map(function (pp, i) { var w = schema.PILLAR_SHORT[pp] || pp; return i ? w.charAt(0).toLowerCase() + w.slice(1) : w; }).join(', '); });
    return out;
  }
  function counterExclusions(c) { return exclList(c && c.terms); }
  function counterWhatChanged(state, c) {
    var root = c && c.counterOf ? parentOf(state, c) : null; if (!root) return null;
    var sg = counterSigned(state, c) || {}, sv = isServicing(root), pol = sv ? servicingPolicy(state, root) : null;
    var prem = !isNum(sg.counterPremium) ? 'Premium: not on the letter' : isNum(sg.signedPremium) && cents(sg.signedPremium) === cents(sg.counterPremium) ? 'Premium: unchanged at ' + fmtR2(sg.counterPremium) : isNum(sg.signedPremium) ? 'Premium: ' + fmtR2(sg.signedPremium) + ' → ' + fmtR2(sg.counterPremium) : 'Premium: ' + fmtR2(sg.counterPremium);
    var dk = function (d) { var x = schema.parseDMY(d); return x ? x.y * 10000 + x.m * 100 + x.d : 0; };
    prem += sg.signedStart && sg.counterStart && dk(sg.signedStart) !== dk(sg.counterStart) ? ' (start date moved from ' + sg.signedStart + ' to ' + sg.counterStart + ')' : sg.counterStart ? ' (start date ' + sg.counterStart + ', the same)' : '';
    var baseT = root.printedTerms && termsCount(root.printedTerms) ? root.printedTerms : sv && pol && pol.terms && termsCount(pol.terms) && !(pol.terms.src && pol.terms.src.kind === 'counteroffer') ? pol.terms : null;
    var a = exclList(baseT), b = exclList(c.terms), has = function (l, x) { return l.some(function (y) { return y.key === x.key; }); }, nm = function (x) { return 'Exclusion ' + x.no + (x.short ? ' (' + x.short + ')' : '') + (x.on ? ' on ' + x.on : ''); };
    var add = b.filter(function (x) { return !has(a, x); }), kept = b.filter(function (x) { return has(a, x); }), gone = a.filter(function (x) { return !has(b, x); });
    var ex = !a.length && !b.length ? 'Exclusions: none on either' : 'Exclusions: ' + [add.length ? 'added ' + add.map(nm).join('; ') : '', kept.length ? 'kept ' + kept.map(function (x) { return 'Exclusion ' + x.no; }).join(', ') : '', gone.length ? 'fallen away ' + gone.map(function (x) { return 'Exclusion ' + x.no; }).join(', ') : ''].filter(Boolean).join(' · ');
    var keyOf = function (l) { return l.type + '|' + norm(l.type === 'debt' ? (l.docDebt || l.debt || '') : ((l.name || '') + ' ' + (l.sname || ''))); };
    var figs = function (l) { return ['life', 'sev', 'lsd'].map(function (pp) { var v = lineVal(l, pp, 'lump'); return isNum(v) ? cents(v) : null; }).concat([isNum(lineVal(l, 'ip', 'monthly')) ? cents(lineVal(l, 'ip', 'monthly')) : null]); };
    var nameOf = function (l) { var t = (schema.lineTypesById[l.type] || {}).l || l.label || l.type; return l.type === 'debt' && l.debt ? t + ' ' + l.debt : (l.name ? t + ' (' + l.name + ')' : t); };
    var ra = activeLines(root), rb = activeLines(c), ch = [];
    if (!rb.length) ch.push('the counter offer quote is not loaded yet');
    else {
      /* Studio 3.10.49 item 4: lines are paired one to one; a DEBT line first by bank + cover + instalment + term (a quote may print its debts in another order, or a name with '/' another way round), then any line by its name */
      var dsig = function (l) { var v = lineVal(l, 'life', 'lump'), m = lineVal(l, 'life', 'monthly'), t = termMonths(l.term); return l.type !== 'debt' ? null : [norm(l.bank || ''), isNum(v) ? cents(v) : '', isNum(m) ? cents(m) : '', t == null ? '' : t].join('|'); };
      var pair = new Map(), usedA = [];
      [function (x, l) { var k = dsig(l); return k !== null && dsig(x) === k && (norm(l.bank || '') || isNum(lineVal(l, 'life', 'lump'))); }, function (x, l) { return keyOf(x) === keyOf(l); }].forEach(function (same) {
        rb.forEach(function (l) { if (pair.has(l)) return; var m = ra.filter(function (x) { return usedA.indexOf(x) < 0 && same(x, l); })[0]; if (m) { pair.set(l, m); usedA.push(m); } });
      });
      rb.forEach(function (l) { var m = pair.get(l); if (!m) ch.push(nameOf(l) + ' is new'); else if (JSON.stringify(figs(m)) !== JSON.stringify(figs(l))) ch.push(nameOf(l) + ' changes'); });
      ra.forEach(function (l) { if (usedA.indexOf(l) < 0) ch.push(nameOf(l) + ' falls away'); });
    }
    var nb = !rb.length || ch.length ? 'Needs and benefits: ' + ch.join('; ') : 'Needs and benefits: the same as the signed quote';
    return { lines: [prem, ex, nb], signed: root };
  }
  /* The front page / counter offer view line (item 10): 'This replaces the quote you signed on <date> because <reason>'. The date only from the file (signed or accepted date); the reason only from the letter or the e-mail. */
  var COUNTER_REASON = 'BrightRock’s underwriters revised the terms';
  function counterReplaces(state, c) {
    var root = c && c.counterOf ? parentOf(state, c) : null; if (!root) return '';
    var d = String(root.signedDate || '').trim(), rs = termsReason(c), why = rs && rs.st !== 'verify' && rs.text ? String(rs.text).trim().replace(/[.\s]+$/, '') : COUNTER_REASON.replace('BrightRock', tradeName(c.insurer || root.insurer) || 'BrightRock');          // the insurer's own name (the approved wording names BrightRock)
    return 'This replaces the quote you signed' + (d ? ' on ' + d : '') + ' because ' + (/^[A-Z][a-z]*(?=[\s,.;:]|$)/.test(why) ? why.charAt(0).toLowerCase() + why.slice(1) : why) + '.';
  }
  /* before / after per pillar for the client (item 10): every pillar with terms on either side */
  function counterBeforeAfter(state, c) {
    var ch = counterChanges(state, c); if (!ch) return [];
    var root = parentOf(state, c), sv = ch.base === 'policy';
    return PILLAR_IDS.map(function (pid) {
      var a = sv ? pillarTerms(ch.policy && ch.policy.terms, pid) : pillarTerms(root.printedTerms, pid), b = pillarTerms(c.terms, pid);
      var w = function (x) { var t = x.loadings.map(function (l) { return l.text; }).concat(x.exclusions.map(function (e) { return 'Exclusion ' + e.no; })); return t.length ? t.join(', ') : 'Standard terms'; };
      return { pillar: pid, label: schema.PILLAR_SHORT[pid], before: w(a), after: w(b), changed: w(a) !== w(b) };
    }).filter(function (r) { return r.changed || r.before !== 'Standard terms'; });
  }
  /* Studio 3.10.49 item 1 (rule 39, Paul 10/12): the QUOTE's own printed 'Total premium (including the policy fee)' is the premium, compared to the cent; the letter never replaces it (until 3.10.48 the letter's revised premium
     did, Paul 25 November). The figure the revised Cover Proposal printed is kept in offer.quotePremium; premiumWarning names both when the letter differs, even by a cent (Studio only). A file saved before, whose counter offer took the
     letter's figure, gets its printed figure back. The quote BEFORE the counter offer keeps its own premium too. Runs when a document is read and when a file opens (settleAll). Returns how many premiums it changed. */
  function cents(v) { return Math.round(v * 100); }
  /* Studio 3.10.14 (Paul 10/12 17:12): "In all BrightRock, either policy schedules or quotes, be it FNA quotes, reduced quotes, shortfall quotes, it says total premium (including policy fee). Therefore, the program must not add
     on an additional 20 Rand policy fee, but it must also make sure that it double checks its premium against what it's entering into the overview studio." The premium is the printed "Total premium (including the policy fee)"
     (premIncl); the reader also gives the printed total excluding the fee (premExcl) and the printed fee (policyFee). Only when the document prints the excluding total and no including total is the printed fee added, once.
     Nothing is ever added on Open or Load (3.10.2's settleFee added R20.00 to every BrightRock premium without its marker, also to a file saved before, and to an including total). The double check (feeChecks): including =
     excluding + fee, and = the premium in the file name (BrightRock's file names carry it, e.g. "BR Serv FNA - 900000032 - R2345.59 - ..."), each within R0.05; a difference is a red check, never a silent change. A premium
     the page topped up with 3.10.2 to 3.10.13 (feeIn = premium, no premIncl / premExcl key) loses the R20.00 again when the file name's premium proves it; with no premium in the file name it stays, with an amber line until
     the next Load reads the document again. A premium Paul typed (feeTyped) is never touched. */
  var BR_FEE = 20;
  function isBR(x) { return !!x && /bright\s*rock/i.test(String(x.insurer || '')); }
  function feeApplies(x) { if (!isBR(x)) return false; if (x.kind) return true; return !!(x.src && (x.src.kind === 'schedule' || x.src.kind === 'policy')); }
  function feeOf(x) { return isNum(x && x.policyFee) ? { amount: x.policyFee, assumed: false } : { amount: BR_FEE, assumed: true }; }
  function feeRead(x) { return !!x && (Object.prototype.hasOwnProperty.call(x, 'premIncl') || Object.prototype.hasOwnProperty.call(x, 'premExcl')); }          // read under 3.10.14 (the keys are there, null when not printed)
  function oldTopUp(x) { return feeApplies(x) && !feeRead(x) && !x.feeTyped && isNum(x.feeIn) && isNum(x.premium) && cents(x.premium) === cents(x.feeIn); }          // 3.10.2 to 3.10.13 added the fee to this premium
  function feeIncluded(x) { return !!x && isNum(x.premium) && (x.feeTyped || (feeRead(x) && (isNum(x.premIncl) || (isNum(x.premExcl) && isNum(x.policyFee)))) || oldTopUp(x)); }
  function exFee(x) {          // the premium WITHOUT the policy fee, for comparing with a figure printed without it (a Fact Find, a counter offer letter); never shown as the premium
    if (!x) return null; if (isNum(x.premExcl)) return x.premExcl; if (isNum(x.premIncl) && isNum(x.policyFee)) return r2(x.premIncl - x.policyFee);
    return oldTopUp(x) ? r2(x.premium - feeOf(x).amount) : x.premium;
  }
  function filePremium(f) {          // the premium a file name carries: "... - R2345.59 - ...", "R 2,345.59", "R2345"
    var name = String(f || '').replace(/^.*[\\\/]/, '').replace(/\.[A-Za-z0-9]{2,5}$/, ''), m = /(?:^|[\s(\-–])R\s?(\d{1,3}(?:[ ,]\d{3})+|\d+)(?:[.,](\d{1,2}))?(?=$|[\s)\-–])/i.exec(name);
    if (!m) return null; var v = parseFloat(m[1].replace(/[ ,]/g, '') + (m[2] ? '.' + m[2] : '')); return isNum(v) && v >= 50 ? v : null;
  }
  function premFile(x) { return x && x.src && x.src.file ? String(x.src.file) : ''; }
  function near5(a, b) { return isNum(a) && isNum(b) && Math.abs(a - b) <= 0.05 + 1e-9; }
  /* A reading's premium (applyQuote / applyPolicy): data.premIncl, data.premExcl, data.policyFee as printed. Sets the three keys (null when not printed) and the premium. */
  function readFee(x, data) {
    if (!x || !data || !isBR(x)) return 0;
    var num = function (v) { if (v === null || v === undefined || v === '') return null; var n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[R\s,]/g, '')); return isNum(n) ? n : null; };
    var inc = num(data.premIncl), exc = num(data.premExcl), fee = num(data.policyFee);
    x.premIncl = inc; x.premExcl = exc; if (isNum(fee)) x.policyFee = fee;
    if (isNum(inc)) x.premium = inc; else if (isNum(exc)) x.premium = isNum(fee) ? r2(exc + fee) : exc;
    delete x.feeIn; delete x.feeAssumed; return 1;
  }
  function settleFee(x) {          // on every Open and Load: never adds; only takes back 3.10.2-3.10.13's R20.00 when the file name's premium proves it
    if (!oldTopUp(x)) return 0;
    var fp = filePremium(premFile(x)), fee = feeOf(x).amount;
    if (isNum(fp) && !near5(x.premium, fp) && near5(r2(x.premium - fee), fp)) { x.premium = r2(x.premium - fee); delete x.feeIn; delete x.feeAssumed; x.feeBack = fee; return 1; }
    return 0;
  }
  function feeLine(x) {
    if (!x || x.feeTyped || !feeApplies(x)) return '';
    if (feeRead(x) && !isNum(x.premIncl) && isNum(x.premExcl) && isNum(x.policyFee)) return 'the document prints ' + fmtR2(x.premExcl) + ' excluding the policy fee; + the policy fee ' + fmtR2(x.policyFee) + ' it prints';
    if (feeRead(x) && isNum(x.premIncl)) return 'including the policy fee' + (isNum(x.policyFee) ? ' of ' + fmtR2(x.policyFee) : '') + ', as printed';
    return '';
  }
  /* The double check (Paul 10/12 17:12): [{ red: true|false, short, message }] for one BrightRock policy or quote. */
  function feeChecks(x) {
    var out = []; if (!feeApplies(x) || !isNum(x.premium) || x.feeTyped) return out;
    if (feeRead(x) && isNum(x.premIncl) && isNum(x.premExcl) && isNum(x.policyFee) && !near5(x.premIncl, r2(x.premExcl + x.policyFee)))
      out.push({ red: true, short: 'Premium does not add up', message: 'The document prints a total premium of ' + fmtR2(x.premIncl) + ' including the policy fee, but ' + fmtR2(x.premExcl) + ' excluding it + the policy fee ' + fmtR2(x.policyFee) + ' is ' + fmtR2(r2(x.premExcl + x.policyFee)) + ': check the premium on the document.' });
    if (feeRead(x) && !isNum(x.premIncl) && isNum(x.premExcl) && !isNum(x.policyFee))
      out.push({ red: true, short: 'Policy fee not printed', message: 'The document prints only the total premium excluding the policy fee (' + fmtR2(x.premExcl) + ') and no policy fee: the premium shown is that figure; check the premium with the policy fee on the document.' });
    var fp = x.feeIn === true || (x.offer && isNum(x.offer.revPremium) && cents(x.offer.revPremium) === cents(x.premium)) ? null : filePremium(premFile(x));          // a premium from a report or an overview (feeIn true), or a counter offer letter's, is not the document's own
    if (isNum(fp) && !near5(x.premium, fp)) out.push({ red: true, short: 'Premium differs from the file name', message: 'The premium entered is ' + fmtR2(x.premium) + '; the file name says ' + fmtR2(fp) + ' (' + premFile(x).replace(/^.*[\\\/]/, '') + '): check which is right.' });
    else if (!isNum(filePremium(premFile(x))) && oldTopUp(x)) out.push({ red: false, short: 'Premium: read the document again', message: 'The premium ' + fmtR2(x.premium) + ' was saved by an earlier Studio, which added the BrightRock policy fee to it; the file name gives no premium to check it against: the next Load reads the document again.' });
    return out;
  }
  function settleFees(state) { var n = 0; active(state.blocks.policies.items).concat(allQuotes(state)).forEach(function (x) { n += settleFee(x); }); return n; }
  function alignPremiums(state) {
    var n = 0, near = function (a, b) { return isNum(a) && isNum(b) && a !== b && Math.abs(a - b) <= 0.05; };
    mainQuotes(state).forEach(function (root) {
      var chain = [root].concat(counterOffers(state, root));
      for (var i = 1; i < chain.length; i++) {
        var c = chain[i], p = chain[i - 1], off = c.offer && typeof c.offer === 'object' ? c.offer : {};
        if (isNum(c.premium)) {
          if (off.quotePremium == null || !isNum(off.quotePremium)) off.quotePremium = c.premium;                      // a file nobody has read the quote into (the skill's, or 1.2's): the quote's premium is what the proposal printed
          else if (isNum(off.revPremium) && cents(c.premium) === cents(off.revPremium) && cents(off.quotePremium) !== cents(off.revPremium)) { c.premium = off.quotePremium; delete c.feeIn; n++; }          // Studio 3.10.49 item 1: a file saved before took the letter's figure; the quote's own printed premium comes back
        }
      }
    });
    return n;
  }
  /* The amber warning of a counter offer whose revised Cover Proposal prints another premium than the letter (even a cent): both figures named. '' when they agree or one of them is not known. Used by the card and by the check. */
  function premiumWarning(state, q) {
    var off = q && q.counterOf && q.offer && typeof q.offer === 'object' ? q.offer : null;
    if (!off || !isNum(off.revPremium) || !isNum(off.quotePremium) || cents(off.quotePremium) === cents(off.revPremium)) return '';
    var m2 = function (v) { return 'R' + v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };          // both figures with their cents: they can differ by one
    return 'The counter offer letter says ' + m2(off.revPremium) + '; the revised quote prints ' + m2(off.quotePremium) + ': query BrightRock.';          // Studio 3.10.49 item 1: the quote's printed figure is the one used
  }
  /* The red references a quote's terms put on the pillar columns: [{ kind, text, pillars }]. A loading or an exclusion belongs to PILLARS (Paul, 25 November: "a loading would apply NOT to individual line items BUT to pillars: life, disability,
     severe and ICB"), so it is shown once per pillar, in the Loadings and exclusions row under the totals, never on a line. A loading is a cell of BrightRock's letter (a need group and a column group) or a benefit a person typed; an exclusion
     is numbered as the insurer numbers it and lists the cells it applies to. Derived: nothing is stored per line. */
  function pctText(p) { return (Math.round(p * 100) / 100) + '%'; }
  var PILLAR_IDS = ['life', 'sev', 'lsd', 'ip'];
  function termRefs(q) {
    var out = [], t = q && q.terms || {};
    (t.loadings || []).forEach(function (l) {
      if (!l || !isNum(l.pct) || !(l.pct > 0)) return;
      var col = schema.cellOf(l.need, l.column), pil = col ? col.pillars : PILLAR_IDS.indexOf(l.pillar) >= 0 ? [l.pillar] : (schema.BENEFIT_PILLARS[l.benefit] || schema.BENEFIT_PILLARS['All benefits']);          // the need group decides the pillar where the table says so (round 1.3); Studio 3.9 (contract revision ii): a loading may name its pillar
      out.push({ kind: 'loading', text: '+' + pctText(l.pct) + ' loading', pillars: pil });
    });
    (t.exclusions || []).forEach(function (e, i) {
      if (!e) return;
      var label = 'Exclusion ' + (String(e.no == null ? '' : e.no).trim() || (i + 1)), cells = Array.isArray(e.applies) ? e.applies.filter(function (a) { return a && schema.columnGroupById[a.column]; }) : [];
      var own = Array.isArray(e.pillars) ? e.pillars.filter(function (x) { return PILLAR_IDS.indexOf(x) >= 0; }) : [];          // Studio 3.9 (contract revision ii): an exclusion may list its pillars
      if (!cells.length) { out.push({ kind: 'exclusion', text: label, pillars: own.length ? own : schema.BENEFIT_PILLARS[e.benefit] || schema.BENEFIT_PILLARS['All benefits'] }); return; }
      cells.forEach(function (a) { out.push({ kind: 'exclusion', text: label, pillars: schema.cellOf(a.need, a.column).pillars }); });
    });
    return out;
  }
  /* The references of ONE pillar (the Loadings and exclusions row under the totals, in the pillar's column): duplicates (the same text) are shown once. */
  function refsTotal(q, pillarId) { var seen = {}, out = []; termRefs(q).forEach(function (r) { if (r.pillars.indexOf(pillarId) < 0 || seen[r.text]) return; seen[r.text] = 1; out.push(r); }); return out; }
  /* The benefit a term row is about, DERIVED from the column group (a loading) or the cells it applies to (an exclusion), so a correction of the mapping reaches every file; a typed row keeps what was typed. */
  function termBenefit(r) {
    if (!r) return '';
    if (r.column && schema.columnGroupById[r.column]) return schema.cellOf(r.need, r.column).benefit;          // round 1.3: the need group decides (needs + recover = income protector, dread + recover = severe illness); a file saved by 1.2 opens with the new label because the stored `benefit` is never read here
    var cells = Array.isArray(r.applies) ? r.applies.filter(function (a) { return a && schema.columnGroupById[a.column]; }) : [];
    if (cells.length) return schema.cellsBenefit(cells);
    if (Array.isArray(r.pillars) && r.pillars.length) { var nm = { life: 'Life cover', sev: 'Severe illness', lsd: 'Lump sum disability', ip: 'Income protector' }, ps = PILLAR_IDS.filter(function (x) { return r.pillars.indexOf(x) >= 0; }); return ps.length === 4 ? 'All benefits' : ps.map(function (x, i) { return i ? nm[x].charAt(0).toLowerCase() + nm[x].slice(1) : nm[x]; }).join(', '); }          // Studio 3.9: an exclusion that names its pillars
    if (r.pillar && PILLAR_IDS.indexOf(r.pillar) >= 0) return { life: 'Life cover', sev: 'Severe illness', lsd: 'Lump sum disability', ip: 'Income protector' }[r.pillar];
    return r.benefit || '';
  }
  /* The letter's text can put an exclusion's own number (with its asterisk) in the middle of the paragraph that explains it. The number is never part of the wording: out it goes, but only when it carries a mark that is not a digit or a letter
     (a bare 4 could be real text) or when it stands alone on a line. Used when the letter is read and when a file read by 1.2 is opened. */
  function ownNumberOut(what, no) {
    var w = String(what == null ? '' : what), tok = String(no == null ? '' : no).trim(); if (!tok || !w) return w;
    var esc = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    w = /[^0-9A-Za-z]/.test(tok) ? w.replace(new RegExp('(^|\\s)' + esc + '(?=\\s|$)', 'g'), '$1') : w.replace(new RegExp('(^|\\n)[ \\t]*' + esc + '[ \\t]*(?=\\n|$)', 'g'), '$1');
    return w.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').trim();          // the wording is one paragraph: a number taken out of the middle never leaves a blank line
  }
  /* The terms a counter offer read from the letter that nobody has checked yet. */
  function termsToCheck(q) { var t = q && q.terms || {}, n = 0; ['loadings', 'exclusions'].forEach(function (k) { (t[k] || []).forEach(function (r) { if (r && r.st === 'verify') n++; }); }); if (t.reason && typeof t.reason === 'object' && t.reason.st === 'verify' && String(t.reason.text || '').trim()) n++; return n; }
  /* The ONE reason for the loadings (Paul, 25 November: "one reason for all the loadings", from the underwriter's e-mail): terms.reason { text, kind, src, st, by }. A file built before it has the reason typed in each loading row: the distinct ones are shown
     once, so nothing typed is lost. null when there is none. */
  function termsReason(q) {
    var t = q && q.terms || {}, r = t.reason;
    if (r && typeof r === 'object' && String(r.text || '').trim()) return { text: String(r.text).trim(), kind: r.kind || null, src: r.src && typeof r.src === 'object' ? r.src : null, st: r.st || 'verify', by: r.by || null, own: true };
    var seen = {}, parts = []; (Array.isArray(t.loadings) ? t.loadings : []).forEach(function (l) { var x = l && typeof l.reason === 'string' ? l.reason.trim() : ''; if (x && !seen[x.toLowerCase()]) { seen[x.toLowerCase()] = 1; parts.push(x); } });
    return parts.length ? { text: parts.join('; '), kind: null, src: null, st: 'confirmed', by: 'person', own: false } : null;
  }
  /* What a counter offer's underwriting terms say, in the plain form the screen, the PDF and the Presentation all draw (Paul, 25 November): a heading (loadings and exclusions, loadings, exclusions), the loadings of the pillars that carry one (from
     refsTotal, so this can never disagree with the Loadings and exclusions row under the totals; a pillar can carry two percentages), the reason once, and every exclusion once with its number, the pillars it covers and the insurer's own wording. */
  function termsSummary(q, opts) {
    var t = q && q.terms || {}, loadings = [], exclusions = [];
    schema.PILLARS.forEach(function (p) { var l = refsTotal(q, p.id).filter(function (r) { return r.kind === 'loading'; }); if (l.length) loadings.push({ pillar: p.id, label: schema.PILLAR_SHORT[p.id] || p.l, texts: l.map(function (r) { return r.text; }) }); });
    (Array.isArray(t.exclusions) ? t.exclusions : []).forEach(function (e, i) {
      if (!e || typeof e !== 'object') return;
      var what = typeof e.what === 'string' ? e.what.trim() : typeof e.words === 'string' ? e.words.trim() : '', no = String(e.no == null ? '' : e.no).trim();          // Studio 3.9: a policy's row may say words / type
      if (!what && !no) return;
      exclusions.push({ no: no || String(i + 1), label: 'Exclusion ' + (no || (i + 1)), benefit: termBenefit(e), what: what, page: isNum(e.page) ? e.page : null, type: typeof e.why === 'string' && e.why.trim() ? e.why.trim() : typeof e.type === 'string' ? e.type.trim() : '', st: e.st || null, index: i });
    });
    var heading = loadings.length && exclusions.length ? 'loadings and exclusions' : loadings.length ? 'loadings' : exclusions.length ? 'exclusions' : '',
      kind = loadings.length && exclusions.length ? 'both' : loadings.length ? 'loadings' : exclusions.length ? 'exclusions' : null;
    var reason = loadings.length || termsReason(q) ? termsReason(q) : null;
    if (reason && opts && opts.client && reason.st === 'verify') reason = null;          // Paul, 25 November (question 1): a reason read from an e-mail waits for his tick before the PDF or the Presentation shows it to the client; the Studio shows it, in amber
    return { heading: heading, kind: kind, decision: kind ? schema.uwLabel[kind] : '', loadings: loadings, reason: reason, exclusions: exclusions };
  }

  /* ---------- Studio 3.9 (Paul, 4 December): loadings and exclusions on a CURRENT POLICY (contract revision ii) ----------
     A current policy carries terms { loadings, exclusions, src } in the same shape as a quote's (revisions n and o); a loading may name its pillar, an exclusion its pillars. They come ONLY from that policy's own documents: the newest schedule that
     prints them always wins; otherwise the newest of the documents of THAT policy number that print them: a servicing quote's own Underwriting terms page (printedTerms), the accepted quote it was issued from (printedTerms) or its counter offer letter
     (a counter offer's terms carry over when the policy number matches). Nothing is typed. */
  function termsCount(t) { t = t && typeof t === 'object' ? t : {}; return (Array.isArray(t.loadings) ? t.loadings.filter(function (l) { return l && isNum(l.pct) && l.pct > 0; }).length : 0) + (Array.isArray(t.exclusions) ? t.exclusions.filter(function (e) { return e && (String(e.no == null ? '' : e.no).trim() || String(e.what || e.words || '').trim()); }).length : 0); }
  function exNo(e) { return String(e && e.no != null ? e.no : '').replace(/\*/g, '').trim(); }
  var digits = function (v) { return String(v == null ? '' : v).replace(/\D/g, ''); };
  /* every document of THIS policy that prints terms: [{ terms, src: { kind, quote, number, file, date } }] */
  function termsCandidates(state, it) {
    var pn = digits(it && it.policyNo), cp = digits(it && it.quoteNo), out = [];
    if (!pn && !cp) return out;
    var push = function (q, t, kind) { if (!termsCount(t)) return; out.push({ terms: t, src: { kind: kind, quote: q.id, number: q.number || '', file: (q.src && q.src.file) || (q.offer && q.offer.letter) || '', date: (kind === 'counteroffer' && q.offer && q.offer.readAt) || q.date || (q.src && q.src.date) || '' } }); };
    allQuotes(state).forEach(function (q) {
      if (!q || q.removed) return;
      var onIt = isServicing(q) && (servicingPolicy(state, q) === it || (pn.length >= 5 && digits(q.onPolicy && q.onPolicy.number) === pn));
      var root = q.counterOf ? parentOf(state, q) : q, rootNo = digits(root && root.number), issuedNo = digits(q.policyNo) || digits(root && root.policyNo);
      var mine = onIt || (pn && issuedNo === pn) || (cp && (digits(q.number) === cp || rootNo === cp || digits(q.offer && q.offer.revisedNumber) === cp));
      if (!mine) return;
      if (q.counterOf) { if (!counterDead(state, root) && (!isServicing(q) || accepted(q))) push(q, q.terms, 'counteroffer'); return; }          // Studio 3.10.21 (item 4): a servicing counter offer the client has not signed is not the policy's current terms
      push(q, q.printedTerms, isServicing(q) ? 'servicing' : 'quote');
    });
    return out;
  }
  /* settle every current policy's terms from its documents (run when a file opens and after a load): returns how many policies changed */
  function settlePolicyTerms(state) {
    var n = 0;
    active(state && state.blocks && state.blocks.policies && state.blocks.policies.items).forEach(function (it) {
      var cur = it.terms && typeof it.terms === 'object' ? it.terms : null, ck = cur && cur.src && cur.src.kind, tc = it.termsCheck && typeof it.termsCheck === 'object' ? it.termsCheck : null;
      if (ck === 'schedule') return;                                                                      // the newest schedule printed its Underwriting terms (or printed them all No): it always wins (the Fix Skills chat, 4 December: read a scanned page as an image, never skip it)
      if (tc && tc.status === 'none') return;                                                             // the schedule's grid says No everywhere: no quote is asked
      var best = null;
      termsCandidates(state, it).forEach(function (c) { if (!best || dk(c.src.date) >= dk(best.src.date)) best = c; });          // only when the newest schedule has no Underwriting terms section (or none was read): the newest quote, servicing quote or counter offer of THAT policy
      if (cur && termsCount(cur) && ck && ck !== 'quote' && ck !== 'servicing' && ck !== 'counteroffer' && (!best || dk(cur.src.date) >= dk(best.src.date))) return;          // a document the skill read (a counter offer letter, acceptance documents) that is newer
      if (!best) { if (cur && (ck === 'quote' || ck === 'servicing' || ck === 'counteroffer') && !termsCandidates(state, it).length) { delete it.terms; n++; } return; }          // the quote it came from is gone
      var next = { loadings: JSON.parse(JSON.stringify(best.terms.loadings || [])), exclusions: JSON.parse(JSON.stringify(best.terms.exclusions || [])), src: best.src };
      if (cur && JSON.stringify({ l: cur.loadings, e: cur.exclusions, s: cur.src }) === JSON.stringify({ l: next.loadings, e: next.exclusions, s: next.src })) return;
      keepReason(cur, next, best.terms); it.terms = next; n++;          /* Studio 3.10.41: the reason for the loading stays with the policy (a typed or checked one always; else the one the new source carries) */
    });
    return n;
  }
  /* ---------- Studio 3.10.41 (the Fix Skills chat, Paul's GO 14/12 15:08): THE REASON FOR A LOADING OR EXCLUSION, on every policy and quote (contract revision ooo) ----------
     terms.reason { text, kind, src { kind 'uwemail', file, subject, sender, date }, st 'verify' | 'confirmed', by } (the revision o shape) may now sit on a CURRENT POLICY's terms and on any quote's terms, not only a counter offer's.
     The Load hunts for it (docs.reasonMatch / applyReason); it is never made up; amber on the Studio until Paul ticks it; the PDF and the Presentation show it only once ticked. */
  function reasonObj(t) { var r = t && typeof t === 'object' ? t.reason : null; return r && typeof r === 'object' && !Array.isArray(r) && String(r.text || '').trim() ? r : null; }
  /* Studio 3.10.56 (rule 52, Paul 16/12 20:43): a term or reason read from the INSURER'S OWN document is checked by the page from the document (st 'confirmed', by 'page', match 'document': marks the Studio already uses, no new
     key); it prints and is presented at once. What Paul typed or ticked (by 'person') is never changed; a newer reading of an insurer document may replace one the page confirmed. */
  function docConfirm(r) { if (r && typeof r === 'object' && r.by !== 'person') { r.st = 'confirmed'; r.by = 'page'; r.match = 'document'; } return r; }
  function docOwned(r) { return !!r && r.by !== 'person' && (r.st === 'verify' || (r.st === 'confirmed' && r.match === 'document')); }
  /* the e-mail is the insurer's own: read on this computer from the wording of an insurer's underwriting reply (o.local), or its sender names an insurer (name or address); else it stays amber (a forwarded note, an unknown sender) */
  var INSURER_MAIL = /bright\s*rock|momentum|sanlam|liberty|discovery|old\s*mutual|hollard|assupol|capital\s*legacy|\bfmi\b|\bpps\b|clientele|1life|metropolitan|bidvest\s*life|absa\s*life|stangen|avbob/i;
  function isInsurerName(f) { f = String(f || '').trim(); return !!f && INSURER_MAIL.test(f.replace(/[._@-]+/g, ' ')); }
  /* Studio 3.10.56 (added by WR Skills Fixes 1): Paul and Sitamah often save the underwriter's e-mail as their own FORWARD ('FW: ...', the sender their own address): it is the insurer's own e-mail when the forwarded message inside it
     (a 'From:' line of the text, after a forward marker) is from an insurer and the e-mail names this quote's or policy's number (o.numbered: the caller matched it by number). Returns the inner sender, or ''. */
  function forwardedFrom(text) {
    var t = String(text || ''); if (!/^[ \t>]*(?:subject:[ \t]*)?(?:fw|fwd)[ \t]*:|-{2,}[ \t]*(?:forwarded message|original message)|begin forwarded message/im.test(t)) return '';
    var re = /^[ \t>]*from:[ \t]*(.+)$/gim, m; while ((m = re.exec(t))) { if (isInsurerName(m[1])) return m[1].trim(); } return '';
  }
  function insurerMail(data, o) { o = o || {}; if (o.local) return true; if (isInsurerName(data && (data.from || data.sender))) return true; return !!(o.text && o.numbered && forwardedFrom(o.text)); }
  /* the source of a term or reason is the insurer's own document: its counter offer letter, a schedule or quote's terms page, or an e-mail whose sender is an insurer */
  function insurerSrc(r) { var x = r && r.src; if (!x) return false; if (x.kind === 'counteroffer' || x.kind === 'schedule') return true; return x.kind === 'uwemail' && insurerMail({ from: x.sender }); }
  function reasonFixed(r) { return !!(r && (r.by === 'person' || r.st === 'confirmed')); }
  /* the old terms' reason carried into new terms: a typed or checked one always wins; else the one the new source carries (a counter offer's own), else the one read before */
  function keepReason(cur, next, from) { var a = reasonObj(cur), b = reasonObj(from); var r = reasonFixed(a) ? a : b || a; if (r) next.reason = JSON.parse(JSON.stringify(r)); return next; }
  /* the reason of a policy or a quote (a quote: its own terms; a counter offer: its letter's terms) */
  function itemReason(x) { return reasonObj(x && x.terms); }
  /* Every live policy and quote that carries a loading or an exclusion: { item, kind 'policy' | 'quote', keys: [CP / policy numbers, digits only], loadings, exclusions }. A policy's keys: its number, the cover proposal it was issued from
     (quoteNo) and every number of a counter offer chain that proposal belongs to; a quote's keys: its number and, for a counter offer, the quote it counters and the letter's original and revised numbers. */
  function reasonTargets(state) {
    var out = [], dg = function (v) { return String(v == null ? '' : v).replace(/\D/g, ''); }, add = function (a, v) { v = dg(v); if (v.length >= 6 && a.indexOf(v) < 0) a.push(v); };
    var chains = allQuotes(state).filter(function (q) { return q && q.counterOf && !q.removed; }).map(function (c) { var root = parentOf(state, c), off = c.offer || {}, k = []; [c.number, root && root.number, off.originalNumber, off.revisedNumber].forEach(function (v) { add(k, v); }); return k; });
    var count = function (t) { t = t && typeof t === 'object' ? t : {}; return { l: (t.loadings || []).filter(function (l) { return l && isNum(l.pct) && l.pct > 0; }).length, e: (t.exclusions || []).filter(function (e) { return e && (exNo(e) || String(e.what || e.words || '').trim()); }).length }; };
    active(state.blocks.policies.items).forEach(function (it) {
      var c = count(it.terms); if (!c.l && !c.e) return;
      var k = []; add(k, it.policyNo); add(k, it.quoteNo); chains.forEach(function (ch) { if (ch.some(function (v) { return k.indexOf(v) >= 0 && v !== dg(it.policyNo); })) ch.forEach(function (v) { add(k, v); }); });
      out.push({ item: it, kind: 'policy', keys: k, policyNo: dg(it.policyNo), loadings: c.l, exclusions: c.e });
    });
    allQuotes(state).forEach(function (q) {
      if (!q || q.removed) return; var c = q.counterOf ? count(q.terms) : count(q.printedTerms); if (!c.l && !c.e) return;
      var k = []; add(k, q.number); if (q.counterOf) { var root = parentOf(state, q), off = q.offer || {}; add(k, root && root.number); add(k, off.originalNumber); add(k, off.revisedNumber); }
      var pol = servicingPolicy(state, q); pol = pol && (pol.item || pol);
      out.push({ item: q, kind: 'quote', keys: k, policyNo: dg(pol && pol.policyNo), loadings: c.l, exclusions: c.e });
    });
    return out;
  }
  /* Studio 3.10.42 (1, Paul's GO 14/12 16:46): a quote on a current policy (a servicing quote or its counter offer) that carries EXACTLY the policy's loadings (each pillar AND percentage, no more, no fewer; no exclusion the policy
     does not have) and has no reason of its own takes the POLICY's reason: its source 'from the policy's underwriting reason', ticked when the policy's is ticked, else amber like the policy. Worked out, never saved (a later tick or
     a newer reason on the policy follows by itself). A quote with a different loading, or with its own reason, keeps its own. */
  function ldSet(t) { return ((t && t.loadings) || []).filter(function (l) { return l && isNum(l.pct) && l.pct > 0; }).map(function (l) { return ldPillars(l).join(',') + '@' + r2(l.pct); }).sort(); }
  function inheritedReason(state, q) {
    if (!q || q.removed || itemReason(q)) return null;
    var own = q.counterOf ? q.terms : q.printedTerms, a = ldSet(own); if (!a.length) return null;
    var pol = servicingPolicy(state, q); pol = pol && (pol.item || pol); var pr = pol && itemReason(pol); if (!pr) return null;
    if (a.join('|') !== ldSet(pol.terms).join('|')) return null;
    var pex = ((pol.terms && pol.terms.exclusions) || []).map(function (e) { return exNo(e) + ':' + exPillars(e).join(','); });
    if (((own && own.exclusions) || []).some(function (e) { return e && pex.indexOf(exNo(e) + ':' + exPillars(e).join(',')) < 0; })) return null;
    var x = pr.src || {};
    return { text: pr.text, kind: pr.kind || null, src: { kind: 'policy', policyNo: pol.policyNo || '', file: x.file || '', date: x.date || '', sender: x.sender || '' }, st: pr.st, by: pr.by, inherited: true, policyId: pol.id };
  }
  /* the reason as shown: null when there is none; for the client (the PDF and the Presentation) only once ticked */
  function reasonShown(r, client) { r = r && typeof r === 'object' && String(r.text || '').trim() ? r : null; return r && client && !reasonFixed(r) ? null : r; }
  function reasonSrcWords(r) { var x = r && r.src; if (!x) return r && r.by === 'person' ? 'typed in' : ''; return x.kind === 'uwemail' ? 'underwriter\u2019s e-mail' + (x.date ? ', ' + x.date : '') : x.kind === 'policy' ? 'from the policy\u2019s underwriting reason' : ''; }
  /* the red words under a policy's pillar heading: each loading ("25% loading"), then the exclusions as one ("Exclusion 1&2") */
  function policyTermLabels(it, pid) {
    var t = it && it.terms; if (!termsCount(t)) return [];
    var out = [], nos = [];
    (t.loadings || []).forEach(function (l) { if (!l || !isNum(l.pct) || !(l.pct > 0)) return; var col = schema.cellOf(l.need, l.column), pil = col ? col.pillars : PILLAR_IDS.indexOf(l.pillar) >= 0 ? [l.pillar] : (schema.BENEFIT_PILLARS[l.benefit] || PILLAR_IDS); if (pil.indexOf(pid) >= 0) { var x = pctText(l.pct) + ' loading'; if (out.indexOf(x) < 0) out.push(x); } });
    termRefs({ terms: { exclusions: t.exclusions || [] } }).forEach(function (r) { if (r.pillars.indexOf(pid) < 0) return; var no = r.text.replace(/^Exclusion\s+/, '').replace(/\*/g, '').trim(); if (no && nos.indexOf(no) < 0) nos.push(no); });
    if (nos.length) out.push((nos.length > 1 ? 'Exclusion ' : 'Exclusion ') + nos.join('&'));
    return out;
  }
  /* "Exclusions 1-5" / "Exclusion 3" / "25% loading on life cover": the policy's terms in a few words */
  function termsPhrase(t) {
    if (!termsCount(t)) return '';
    var nos = (t.exclusions || []).map(exNo).filter(Boolean), parts = [], nm = { life: 'life cover', sev: 'severe illness', lsd: 'lump sum disability', ip: 'income protector' };
    (t.loadings || []).forEach(function (l) { if (!l || !isNum(l.pct) || !(l.pct > 0)) return; var b = termBenefit(l); parts.push(pctText(l.pct) + ' loading' + (b ? ' on ' + b.charAt(0).toLowerCase() + b.slice(1) : '')); });
    if (nos.length) {
      var num = nos.map(Number), run = nos.length > 2 && num.every(function (x, i) { return isFinite(x) && (!i || x === num[i - 1] + 1); });
      parts.push((nos.length > 1 ? 'Exclusions ' : 'Exclusion ') + (run ? nos[0] + '-' + nos[nos.length - 1] : nos.join(', ').replace(/, ([^,]*)$/, ' and $1')));
    }
    return parts.join('; ');
  }
  /* the lines of the "Loadings and exclusions" block of a current policy, the same on the screen, in the PDF and in the Presentation */
  var NO_TERMS = 'No loadings or exclusions apply to this policy.';
  function policyTerms(it) {
    var t = it && it.terms, has = termsCount(t) > 0, nm = { life: 'Life cover', sev: 'Severe illness', lsd: 'Lump sum disability', ip: 'Income protector' };
    var tc = it && it.termsCheck && typeof it.termsCheck === 'object' ? it.termsCheck : null, warn = termsUnchecked(it);
    if (!has) return { has: false, none: tc && (tc.status === 'none' || tc.status === 'absent') ? NO_TERMS : '', standard: !!(tc && (tc.status === 'none' || tc.status === 'absent')), warn: warn, notYet: !tc ? NOT_YET : '', loadings: [], exclusions: [], src: null };          // the "no terms" line ONLY when a schedule was actually read and shows none
    var loadings = [];
    PILLAR_IDS.forEach(function (pid) { policyTermLabels({ terms: { loadings: t.loadings || [] } }, pid).forEach(function (x) { loadings.push({ pillar: pid, label: nm[pid], text: x }); }); });
    var exclusions = (t.exclusions || []).filter(function (e) { return e && (exNo(e) || String(e.what || e.words || '').trim()); }).map(function (e, i) {
      return { no: exNo(e) || String(i + 1), label: 'Exclusion ' + (exNo(e) || (i + 1)), type: String(e.why || e.type || '').trim(), benefit: termBenefit(e), what: String(e.what || e.words || '').trim() };
    });
    return { has: true, none: '', warn: warn, notYet: '', loadings: loadings, exclusions: exclusions, src: t.src || null, reason: reasonObj(t) };          /* Studio 3.10.41: the reason for the loadings / exclusions */
  }
  /* ---------- Studio 3.10.9 (Paul 09/12 16:26, item 6): LOADINGS AND EXCLUSIONS ON EVERY CURRENT POLICY OF ANOTHER INSURER ----------
     A choice Standard rates / Loadings and/or exclusions (Not read yet until chosen or read: it.termsChoice 'standard' | 'terms'), and with Loadings a box of the terms (it.termsText { text, src { kind 'typed' | 'schedule', file, date } }),
     typed or read from the schedule; never made up; each names its source and date; a choice the document disagrees with is an amber check; never overwritten by a Re-read (the reading never writes these keys). BrightRock is unchanged. */
  function isOtherInsurer(it) { return !!it && !it.kind && !/bright/i.test(String(it.insurer || '')); }
  function termsTextLines(it) { var x = it && it.termsText; return String((x && x.text) || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean); }
  function termsTextSrc(it) {
    var s = it && it.termsText && it.termsText.src; if (!s) return '';
    return s.kind === 'schedule' ? 'Read from the policy schedule' + (s.file ? ': ' + s.file : '') + (s.date ? ' (' + s.date + ')' : '') : 'Typed by Paul' + (s.date ? ' on ' + s.date : '') + (s.from ? ', from ' + s.from : '');
  }
  function otherTerms(it) {
    if (!isOtherInsurer(it)) return { applies: false };
    var T = policyTerms(it), doc = T.has ? 'terms' : T.standard ? 'standard' : '', ch = it.termsChoice === 'standard' || it.termsChoice === 'terms' ? it.termsChoice : '', lines = termsTextLines(it);
    if (doc !== 'terms' && lines.length && it.termsText.src && it.termsText.src.kind === 'schedule') doc = 'terms';          /* Studio 3.10.44 (3): loadings read from the policy schedule into the box ARE the schedule's terms: never 'the schedule reads none' */
    var clash = ch && doc && ch !== doc ? (ch === 'standard' ? 'You chose Standard rates, but the policy schedule reads loadings or exclusions' : 'You chose Loadings and/or exclusions, but the policy schedule reads none') + ': check the schedule' : '';
    return { applies: true, choice: ch, doc: doc, eff: ch || doc, lines: lines, src: termsTextSrc(it), clash: clash, T: T };
  }
  /* what the PDF and the Presentation show: the document's own terms first; else the choice (Standard rates; or the typed / read terms, each line as printed) */
  function policyTermsShown(it) {
    var T = policyTerms(it), O = otherTerms(it); if (!O.applies || T.has) return T;
    if (O.choice === 'standard') return { has: false, standard: true, none: NO_TERMS, warn: '', notYet: '', loadings: [], exclusions: [], src: null, chosen: true };
    if (O.choice === 'terms' && O.lines.length) return { has: true, none: '', warn: '', notYet: '', loadings: [], typed: true, srcText: O.src,
      exclusions: O.lines.map(function (l, i) { var m = /^((?:exclusion\s*\d+\*?)|(?:\d+(?:[.,]\d+)?\s*%\s*loading))\s*[-:\u2013]?\s*(.*)$/i.exec(l); return { no: String(i + 1), label: m ? m[1] : 'Term ' + (i + 1), type: '', benefit: '', what: m ? m[2] : l }; }), src: null };
    return T;
  }
  /* a schedule page that could not be read leaves the terms NOT checked (an amber check, never the "no terms" line) */
  var NOT_YET = 'Loadings and exclusions not checked yet: the policy schedule has not been read for them.';
  function termsUnchecked(it) {
    var tc = it && it.termsCheck; if (!tc || tc.status !== 'unreadable') return '';
    var pg = Array.isArray(tc.pages) && tc.pages.length ? (tc.pages.length > 1 ? ' pages ' + tc.pages.join(', ') : ' page ' + tc.pages[0]) : '';
    return 'Loadings and exclusions not checked: ' + (tc.file || 'the policy schedule') + pg + ' could not be read';
  }
  /* where the terms of a policy were read from (Studio only): "BrightRock servicing quote CP 127000000 (05/11/2026)" */
  function termsSource(it) {
    var s = it && it.terms && it.terms.src; if (!s) return '';
    var what = s.kind === 'own' ? 'this quote\'s Underwriting terms' : s.kind === 'schedule' ? 'the policy schedule' : s.kind === 'servicing' ? 'the servicing quote' : s.kind === 'counteroffer' ? 'the counter offer letter' : s.kind === 'quote' ? 'the quote the policy was issued from' : s.kind === 'acceptance' ? 'the acceptance documents' : 'a document';
    return 'Read from ' + what + (s.number ? ' CP ' + s.number : '') + (s.file ? ': ' + s.file : '') + (isNum(s.page) ? ', page ' + s.page : '') + (s.date ? ' (' + s.date + ')' : '');
  }
  /* Paul's rule 5: a servicing quote on a policy that has terms carries a red note; when the quote prints its own terms, the policy's terms it leaves out are named (an amber check) */
  /* Studio 3.9.1 (Paul 15:11): a servicing quote on a policy with terms is compared with the policy item by item (an exclusion by its number AND its pillars, a loading by its % AND its pillar). BrightRock carries the policy's terms into a
     servicing quote by itself, so all present is the usual case. Returns null (not a servicing quote on a policy with terms) or { checked: the quote's terms page was read, missing: ['Exclusion 4 (severe illness)' ...], all: checked and nothing missing }. */
  var PIL_WORD = { life: 'life cover', sev: 'severe illness', lsd: 'lump sum disability', ip: 'income protector' };
  function exPillars(e) { return termRefs({ terms: { exclusions: [e] } }).reduce(function (a, r) { r.pillars.forEach(function (p) { if (a.indexOf(p) < 0) a.push(p); }); return a; }, []).sort(); }
  function ldPillars(l) { return PILLAR_IDS.filter(function (pid) { return policyTermLabels({ terms: { loadings: [l] } }, pid).length; }); }
  function termsMatch(state, q) {
    if (!isServicing(q)) return null;
    var it = servicingPolicy(state, q); if (!it || !termsCount(it.terms)) return null;
    var pt = q.printedTerms, checked = !!pt && pt.status !== 'unreadable', out = [];
    (it.terms.loadings || []).forEach(function (l) {
      if (!l || !isNum(l.pct) || !(l.pct > 0)) return;
      var want = ldPillars(l).join(','), has = checked && (pt.loadings || []).some(function (x) { return x && isNum(x.pct) && Math.abs(x.pct - l.pct) < 0.005 && ldPillars(x).join(',') === want; });
      if (!has) out.push(pctText(l.pct) + ' loading on ' + ldPillars(l).map(function (p) { return PIL_WORD[p]; }).join(', '));
    });
    (it.terms.exclusions || []).forEach(function (e) {
      var no = exNo(e); if (!no) return;
      var want = exPillars(e).join(','), hit = checked ? (pt.exclusions || []).filter(function (x) { return exNo(x) === no; })[0] : null;
      if (!hit || exPillars(hit).join(',') !== want) out.push('Exclusion ' + no + ' (' + exPillars(e).map(function (p) { return PIL_WORD[p]; }).join(', ') + ')');
    });
    return { checked: checked, missing: out, all: checked && !out.length };
  }
  /* Paul's rule 5 (3.9) and 3.9.1: the red note on a servicing quote whose policy has terms: "...: included in this quote" when the quote prints them all, else the full warning */
  function servicingTermsNote(state, q, o) {
    if (q && q.counterOf) return '';                                                                       // Studio 3.10.23: on a counter offer the letter's terms ARE the terms (the banner lists what is added and removed)
    var m = termsMatch(state, q); if (!m) return '';
    if (o && o.client && !m.all) return '';                                                                // Studio 3.10.23 (the rule of 3.10.20): "make sure they are included..." is an instruction to the adviser: never on the PDF or the Presentation
    var it = servicingPolicy(state, q);
    return 'This policy has loadings / exclusions (' + termsPhrase(it.terms) + '): ' + (m.all ? 'included in this quote' : 'make sure they are included in this quote before it is loaded into the overview');
  }
  function missingTerms(state, q) { var m = termsMatch(state, q); return m && m.checked ? m.missing : []; }
  /* the quote's OWN terms as a policy-like item for the red marks and the block (only what the quote prints) */
  function quoteTermsItem(q) {
    if (q && q.counterOf && termsCount(q.terms)) {                                                          // Studio 3.10.23 (fix 3, Paul's rule): on a counter offer the LETTER is the only source of loadings and exclusion numbers, never the proposal's own numbering
      var lt = q.terms; return { id: 'q-' + q.id, terms: { loadings: lt.loadings || [], exclusions: lt.exclusions || [], reason: lt.reason, src: { kind: 'counteroffer', file: (lt.src && lt.src.file) || '', page: null, number: q.number || '', date: q.date || '' } }, termsCheck: { status: 'printed', file: (lt.src && lt.src.file) || '', pages: [] } };
    }
    var pt = q && q.printedTerms; if (!pt) return null;
    return { id: 'q-' + q.id, terms: termsCount(pt) ? { loadings: pt.loadings || [], exclusions: pt.exclusions || [], reason: q.terms && q.terms.reason, src: { kind: 'own', file: pt.file || (q.src && q.src.file) || '', page: isNum(pt.page) ? pt.page : null, number: q.number || '', date: q.date || '' } } : null, termsCheck: { status: pt.status || 'printed', file: pt.file || '', pages: pt.pages || [] } };
  }
  /* the block of a servicing quote: shown when the quote prints terms or its policy has them; in the quote's words */
  var STANDARD = 'Standard rates';          /* Studio 3.9.1 (Paul 16:17): a document read with no loadings and no exclusions: a green label, never a button */
  function quoteTerms(state, q) {
    var pt = q && q.printedTerms, std = !!(q && !q.counterOf && pt && (pt.status === 'none' || (pt.status === 'printed' && !termsCount({ loadings: pt.loadings, exclusions: pt.exclusions }))));
    var STD = { has: false, none: 'This quote prints no loadings or exclusions.', standard: true, warn: '', notYet: '', loadings: [], exclusions: [], src: null, item: { id: 'q-' + (q && q.id) } };
    if (!isServicing(q)) {          /* Studio 3.10.60 (Paul 17/12 16:50): EVERY quote with a loading and/or exclusion gets the block (the red button): a counter offer / reduced COL from its letter, a new quote from its own printed terms, else its typed underwriting outcome */
      var nq = quoteTermsItem(q);
      if (!(nq && termsCount(nq.terms)) && q && !q.counterOf && termsCount(q.terms) && /^(loadings|exclusions|both)$/.test(String(q.uw || ''))) nq = { id: 'q-' + q.id, terms: { loadings: q.terms.loadings || [], exclusions: q.terms.exclusions || [], reason: q.terms.reason, src: { kind: 'own', file: (q.src && q.src.file) || '', page: null, number: q.number || '', date: q.date || '' } }, termsCheck: { status: 'printed', file: '', pages: [] } };
      if (!(nq && termsCount(nq.terms))) return std && !hasTerms(state, q) ? STD : null;          // Studio 3.10.63: never the green label on a quote with terms (e.g. a counter offer's)          // a new quote with none: the green label when its own terms page was read and prints none
      var NT = policyTerms(nq); NT.warn = ''; NT.none = ''; NT.standard = false; NT.notYet = ''; NT.item = nq;
      if (!NT.reason) { var nr = inheritedReason(state, q); if (nr) NT.reason = nr; }
      return NT;
    }
    var m = termsMatch(state, q), qi = quoteTermsItem(q), printed = qi && termsCount(qi.terms);
    if (!printed && !m) return std && !hasTerms(state, q) ? STD : null;          // a servicing quote on a policy with no terms
    var T = printed ? policyTerms(qi) : { has: false, loadings: [], exclusions: [], src: null };
    T.warn = m && !m.checked ? 'Terms not checked in this quote' : '';
    T.none = !printed && m && m.checked ? 'This quote prints no loadings or exclusions.' : ''; T.standard = !!T.none && !T.warn && !m;          // Studio 3.10.63: the policy it changes has terms: never the green Standard rates label
    T.notYet = ''; T.item = qi;
    if (printed && !T.reason) { var ir = inheritedReason(state, q); if (ir) T.reason = ir; }          /* Studio 3.10.42 (1) */
    return T;
  }

  /* Block 1: the policies that are not removed, and every accepted quote that has been issued (policy number and start date): it is shown here as a WR policy and no longer as a quote.
     A schedule with the same policy number wins over the quote. Each entry is { item, derived }. */
  /* Studio 3.10 (Paul, item 10): every current risk policy is PERSONAL or BUSINESS. Definite: Paul's own choice (use / bizType); the schedule, the Astute report, the Fact Find's notes or the file name says keyman,
     key person, buy and sell, contingent liability or business assurance; the owner or payer is a company, close corporation or trust; the Fact Find's business policies list holds its insurer (and its
     personal list does not); a schedule read in the client's own name. NOT definite: a policy known only from an Astute report (Paul is asked once; his answer is saved). */
  var BIZ_TYPES = { keyman: 'Keyman', buysell: 'Buy and sell', contingent: 'Contingent liability', business: 'Business assurance', other: 'Business - other' };
  /* Studio 3.10 (item 11): the Type of policy box and the label on each policy's row and heading card. ONE saved key, policyType (Paul's choice): personal | keyman | buysell | contingent | other */
  var POLICY_TYPES = [{ id: 'personal', l: 'Personal cover' }, { id: 'keyman', l: 'Business - Keyman' }, { id: 'buysell', l: 'Business - Buy and sell' }, { id: 'contingent', l: 'Business - Contingent liability' }, { id: 'other', l: 'Business - other' }];
  var TYPE_LABEL = { personal: 'Personal cover', keyman: 'Keyman policy', buysell: 'Buy and sell policy', contingent: 'Contingent liability policy', other: 'Business policy', business: 'Business policy' };
  function policyTypeOf(state, it) { var u = policyUse(state, it); return u.definite ? (u.use === 'personal' ? 'personal' : (u.type === 'business' ? 'other' : u.type)) : ''; }
  function policyTypeLabel(state, it, client) { var k = policyTypeOf(state, it); return k ? TYPE_LABEL[k] : client ? '' : 'Personal or business? - ask Paul'; }          // client: the PDF and the Presentation never say "ask Paul"
  var CO_RE = /\(pty\)|\bpty\b|\bltd\b|\blimited\b|\bcc\b|\bc\.\s?c\.|close corporation|\btrust\b|\binc\b|incorporated|\bcorp(?:oration)?\b|\bcompany\b|\bnpc\b|partnership|holdings/i;          /* Studio 3.10.43 (3): C.C., Incorporated, Corporation, Company, NPC, Partnership too */
  function bizWord(txt) {
    var x = String(txt || '');
    if (/key[\s-]*(?:wo)?(?:man|men|person|people)\b|keyman/i.test(x)) return 'keyman';
    if (/buy[\s-]*(?:and|&|n)[\s-]*sell|buy[\s]*\/[\s]*sell/i.test(x)) return 'buysell';
    if (/contingent[\s-]*liabilit/i.test(x)) return 'contingent';
    if (/business\s+(?:assurance|cover|insurance|policy|life\s+plan|protector|overheads?|expenses?)|shareholder\s*(?:protection|assurance|cover)|partnership\s+(?:assurance|policy|cover|insurance)/i.test(x)) return 'business';          /* Studio 3.10.43 (3): Business Protector, business overheads / expenses, shareholder protection, partnership assurance */          /* Studio 3.10.10 (row 7): Discovery's Business Life Plan */
    return null;
  }
  function bizTypeOf(ffType) { var w = bizWord(ffType); if (w) return w; return /buy/i.test(ffType || '') ? 'buysell' : /contingent/i.test(ffType || '') ? 'contingent' : /key/i.test(ffType || '') ? 'keyman' : 'business'; }
  function policyUse(state, it) {
    if (!it) return { use: 'personal', definite: true };
    /* Studio 3.10.43 (3, the Fix Skills chat's sweep of 3.10.42): a stored 'personal' (set by an Astute insured-not-owner policy or frozen by a tick while it was personal by default) never beats a schedule that names a business
       product or a business owner: such a policy is business cover */
    if (it.policyType === 'personal') { var bw = bizWord([it.assuranceType, it.product, it.purpose, it.label, it.src && it.src.file].join(' ')), bo = String(it.owner || it.payer || ''); if (bw) return { use: 'business', type: bw, definite: true, why: 'it says ' + BIZ_TYPES[bw] }; if ((bo && CO_RE.test(bo)) || /company|juristic|close\s*corporation|trust/i.test(String(it.ownerType || ''))) return { use: 'business', type: 'business', definite: true, why: 'it is owned or paid by ' + (bo || String(it.ownerType).toLowerCase()) }; }
    if (it.policyType && TYPE_LABEL[it.policyType]) return { use: it.policyType === 'personal' ? 'personal' : 'business', type: it.policyType === 'personal' ? null : it.policyType, definite: true, by: 'person', why: 'chosen by Paul' };
    var facts = (state && state.factFind && state.factFind.facts) || {}, ffRow = it.ffKey ? (facts.risk || []).filter(function (r) { return r && r.ffKey === it.ffKey; })[0] : null;
    var pk1 = String(it.policyNo || '').replace(/\D/g, '').replace(/^0+/, ''), ownDocs = pk1.length >= 6 ? ((state && state.documents) || []).filter(function (d) { return d && d.block === 'policies' && String(d.file || '').replace(/\D/g, '').indexOf(pk1) >= 0; }).map(function (d) { return String(d.file || '').replace(/\.[a-z0-9]{2,5}$/i, ''); }) : [];          /* Studio 3.10.36 (B2): every schedule file read for THIS policy number ('Disco Business Keyman Life PS - <no>') */
    var w = bizWord([it.assuranceType, it.product, it.purpose, it.label, it.src && it.src.file, ffRow && notesOwnWords(ffRow.notes, it.policyNo)].concat(activeLines(it).map(function (l) { return l && l.label; }), ownDocs).join(' '));
    if (w) return { use: 'business', type: w, definite: true, why: 'it says ' + BIZ_TYPES[w] };
    /* Studio 3.10.11 (item 5, Paul 10/12 09:34): the schedule's FILE NAME decides when it says so ("Disco Business Keyman Life PS - <no>", "Disco Personal Life PS - <no>"): Business there is a business policy, Personal (after the owner checks below) personal */
    var fnames = [it.src && it.src.kind === 'schedule' ? it.src.file : ''].concat((Array.isArray(it.figSrc) ? it.figSrc : []).filter(function (x) { return x && x.kind === 'schedule'; }).map(function (x) { return x.file; })).map(function (f) { return String(f || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/\s*-?\s*\([^()]*\)\s*$/, ''); }).filter(Boolean).concat(ownDocs).join(' ');
    if (/\bbusiness\b/i.test(fnames)) return { use: 'business', type: 'business', definite: true, why: 'its schedule\u2019s file name says Business' };
    var own = String(it.owner || it.payer || '');
    if (/company|juristic|close\s*corporation|trust/i.test(String(it.ownerType || ''))) return { use: 'business', type: bizWord([it.assuranceType, it.purpose].join(' ')) || 'business', definite: true, why: 'its owner is a ' + String(it.ownerType).toLowerCase() };          /* Studio 3.10.10 (row 7): the schedule's owner type */
    if (/personal/i.test(String(it.assuranceType || '')) && /natural|individual|person/i.test(String(it.ownerType || '')) && !CO_RE.test(own)) return { use: 'personal', definite: true, why: 'Personal Assurance with a natural-person owner' };
    if (own && CO_RE.test(own)) return { use: 'business', type: bizWord(own) || 'business', definite: true, why: 'it is owned or paid by ' + own };
    if (/\bpersonal\b/i.test(fnames) || /^personal\b/i.test(String(it.assuranceType || ''))) return { use: 'personal', definite: true, why: /\bpersonal\b/i.test(fnames) ? 'its schedule\u2019s file name says Personal' : 'its schedule says Personal Assurance' };          /* Studio 3.10.11 (item 5) */
    var same = active(state && state.blocks && state.blocks.policies && state.blocks.policies.items).filter(function (x) { return x && it.insurer && x.insurer && norm(tradeName(x.insurer)) === norm(tradeName(it.insurer)); }).length;
    var bm = ((facts.business && facts.business.policies) || []).filter(function (p) { return p && p.insurer && it.insurer && norm(tradeName(p.insurer)) === norm(tradeName(it.insurer)); })[0];
    if (bm && same <= 1) return { use: 'business', type: bizTypeOf(bm.type), definite: true, why: 'the Fact Find lists it under business policies' };
    { var bms = ((facts.business && facts.business.policies) || []).filter(function (p) { return p && p.insurer && it.insurer && norm(tradeName(p.insurer)) === norm(tradeName(it.insurer)) && isNum(p.premium) && isNum(it.premium) && Math.abs(p.premium - it.premium) <= 1; });          /* Studio 3.10.32 (item 9): several policies of that insurer: the business one by its premium */
      var pms = facts.risk ? (facts.risk || []).filter(function (r) { return r && isNum(r.spend) && isNum(it.premium) && Math.abs(r.spend - it.premium) <= 1 && norm(tradeName(r.prov || r.insurer || '')) === norm(tradeName(it.insurer || '')); }) : [];
      if (bms.length === 1 && !pms.length) return { use: 'business', type: bizTypeOf(bms[0].type), definite: true, why: 'the Fact Find lists it under business policies (same premium)' }; }
    /* the Fix Skills chat's correction (08/12): the Fact Find's personal risk list alone settles nothing (every policy is listed there and its rows hold no owner); personal without asking ONLY when the schedule names the client as owner */
    var h = (state && state.header) || {}, me = [h.fname, h.sname].map(function (x) { return norm(String(x || '').split(/\s+/)[0]); }).filter(Boolean), ow = norm(own);
    var ownW = String(own).toLowerCase().replace(/[^a-z\s'-]/g, ' ').split(/\s+/).filter(function (x) { return x && !/^(mr|mrs|ms|miss|dr|prof)$/.test(x); }), fnW = String(h.fname || '').toLowerCase().split(/\s+/)[0] || '';
    var byInitial = !!fnW && ownW.some(function (x) { return x === fnW || (x.length === 1 && x === fnW.charAt(0)); });          /* Studio 3.10.8 (audit 4): a schedule printing the owner as "MRS L VOSS" names the client by her initial */
    if (it.src && it.src.kind === 'schedule' && own && h.sname && ow.indexOf(norm(h.sname)) >= 0 && (!me[0] || ow.indexOf(me[0]) >= 0 || byInitial)) return { use: 'personal', definite: true, why: 'its schedule names you as the owner' };
    /* Studio 3.10.9 (the Fix Skills chat's real-file audit, fault 7): an Astute report whose owner is the client (a natural person) and whose insured life is the client settles it as Personal cover: no question */
    var lives = Array.isArray(it.livesAssured) ? it.livesAssured : [], lifeIsMe = !lives.length || lives.some(function (x) { var lw = norm(x); return !!h.sname && lw.indexOf(norm(h.sname)) >= 0; });
    if (it.ownerFrom === 'astute' && own && !CO_RE.test(own) && h.sname && ow.indexOf(norm(h.sname)) >= 0 && (!me[0] || ow.indexOf(me[0]) >= 0 || byInitial) && lifeIsMe) return { use: 'personal', definite: true, why: 'the Astute report names you as the owner and the life assured' };
    /* Studio 3.10.8 (re-audit 2, relayed): an UNKNOWN owner on a policy the Fact Find lists under personal risk, with the client as a life assured and no business word (checked above), is Personal cover: no question. Only a company or another person as owner, or a business purpose, asks. */
    var inFF = !!ffRow || (!!it.ffKey && (facts.risk || []).some(function (r) { return r && r.ffKey === it.ffKey; }));
    if (!own && inFF && ownLines(it).length && it.src && it.src.kind === 'schedule') return { use: 'personal', definite: true, why: 'the Fact Find lists it under your personal risk policies and you are a life assured' };
    /* Studio 3.10.36 (B2, Paul 13/12 19:43): a risk policy is PERSONAL unless a document or file name labels it business; never asked */
    if (own && !(h.sname && ow.indexOf(norm(h.sname)) >= 0)) return { use: 'personal', definite: true, why: 'personal: no document says business (its owner is ' + own + ')' };
    return { use: 'personal', definite: true, byDefault: true, why: it.src && it.src.kind === 'astute' ? 'known only from the Astute report: no owner shown' : it.src && it.src.kind === 'schedule' ? 'the file name and the schedule do not say whether this is personal or business' : 'only the Fact Find lists it (no owner shown)' };
  }
  /* Studio 3.10 (Paul, item 12): every document carries the date it was DONE. A goal analysis report (RGAR / EGAR): its own date (read from the report, else the date in its file name), never the load date;
     the heading says "- done dd/mm/yyyy"; an older report says the year it was done (never "this review"); a report with no date says "date not on document" on the Studio only. */
  function goalDone(state, g) { var d = g && g.date, p = d && schema.parseDMY(d); if (!p) return null; var sy = startYear(state); return { date: d, year: p.y, older: !!sy && p.y < sy }; }
  function goalName(state, g) { var n = g && g.kind === 'egar' ? 'Education Goal Analysis Report (EGAR)' : 'Retirement Goal Analysis Report (RGAR)', dn = goalDone(state, g); return n + (dn ? ' - done ' + dn.date : ''); }
  function goalLine(state, g, client) {
    if (!g || !g.requested) return 'Client did not request one at this time.';
    var figs = [isNum(g.currentValuePm) ? 'current value ' + fmtR(g.currentValuePm) + ' p.m.' : '', isNum(g.futureValuePm) ? 'future value ' + fmtR(g.futureValuePm) + ' p.m.' : '', isNum(g.aci) ? 'annual contribution increase ' + fmtPct(g.aci) : '', isNum(g.premium) ? 'premium ' + fmtR(g.premium) + ' p.m.' : ''].filter(Boolean).join(' · ');          /* Studio 3.10.30 (item 2): as the classic overview shows a goal report: current value, future value, annual contribution increase, premium */
    var dn = goalDone(state, g), read = !!(g.src && g.src.file);
    var end = function (x) { return x.replace(/\.*$/, '') + '.'; };
    if (dn) return end((dn.older ? 'Done in ' + dn.year + ', an earlier review' : 'Done this review') + (figs ? ': ' + figs : ''));
    if (read) return client ? (figs ? end(figs.charAt(0).toUpperCase() + figs.slice(1)) : '') : end('Date not on document' + (figs ? ': ' + figs : ''));
    return figs ? end('Requested this review: ' + figs) : 'Requested this review: waiting for the report.';
  }
  function isBusiness(state, it) { return policyUse(state, it).use === 'business'; }
  /* Studio 3.10.1 (Paul 08/12 11:21): the Capital Legacy (estate protection) card: block 11's legacy item once a plan schedule has been read (item.plan). It is shown after the personal policies and NEVER enters a total, the shortfall, the comparison or the needs: it lives in block 11, which none of them reads. */
  function legacyCard(state) {
    var it = active(state && state.blocks && state.blocks.other && state.blocks.other.items).filter(function (x) { return x.key === 'legacy' && ((x.plan && typeof x.plan === 'object') || (x.ffPlan && typeof x.ffPlan === 'object') || (x.src && x.src.kind === 'factfind' && x.policyNo)); })[0];
    if (!it) return null;          // Fact Find 6.4: before a plan schedule is read, the Fact Find's Estate protection block fills the card (ffPlan: its plan value)
    var will = active(state.blocks.other.items).filter(function (x) { return x.key === 'will'; })[0];
    var p = it.plan || Object.assign({ benefits: [] }, it.ffPlan || {}), heading = [tradeName(it.company) || it.company || 'Capital Legacy', it.policyNo].filter(Boolean).join(' ');
    return { item: it, heading: heading, product: p.product || it.product || '', underwriter: p.underwriter || '', start: it.startDate || '', scheduleDate: p.scheduleDate || '', premium: isNum(it.premium) ? it.premium : null, benefits: p.benefits || [], planValue: isNum(p.planValue) ? p.planValue : null,
      facts: [['Term', p.term], ['Premium increases', p.increases], ['Capitalisation benefits', p.capitalisation], ['Beneficiary of Immediate Liquidity', p.beneficiary ? [p.beneficiary.name, isNum(p.beneficiary.pct) ? p.beneficiary.pct + '%' : ''].filter(Boolean).join(' - ') : '']].filter(function (f) { return f[1]; }),
      linkedWill: !!(will && /capital\s*legacy/i.test(String(will.company || ''))) };
  }
  /* Studio 3.10.7 (Fix Skills chat, Paul 09/12, item B): a client who has a Capital Legacy plan (the Fact Find says so, the will is held there, or the legacy line names Capital Legacy) but whose schedule is not on file: one amber line on the Will / legacy row
     (Studio, PDF, Presentation) and one check. Returns the line, or ''. */
  var LEGACY_MISSING = 'No Capital Legacy schedule found in the client\'s folder - request it from Capital Legacy';
  function legacyMissing(state) {          /* Studio 3.10.32 (item 21): the Fact Find's preset provider is no answer (factsFrom leaves it out) */
    var items = active(state && state.blocks && state.blocks.other && state.blocks.other.items), lg = items.filter(function (x) { return x.key === 'legacy'; })[0], will = items.filter(function (x) { return x.key === 'will'; })[0];
    if (lg && (lg.plan || (lg.src && lg.src.file && lg.src.kind !== 'factfind' && lg.src.kind !== 'ff'))) return '';
    var f = (state && state.factFind && state.factFind.facts) || {}, fl = f.legacy || {}, fw = (f.other && f.other.will) || {};
    var cl = /capital\s*legacy/i, has = fl.value === 'Yes' || cl.test(String(lg && lg.company || '')) || cl.test(String(will && will.company || '')) || cl.test(String(fw.where || '')) || cl.test(String(fl.provider || ''));
    return has ? LEGACY_MISSING : '';
  }
  var LEGACY_LABEL = 'Capital Legacy - estate protection', LEGACY_NOT_COUNTED = 'Not counted in totals', LEGACY_TOTAL_NOTE = 'The Capital Legacy plan below is not in these totals', LEGACY_PDF_NOTE = 'Not part of your cover totals', LEGACY_WILL = 'Linked to the client\'s Capital Legacy will';
  /* what each legacy benefit does (Paul's mock-up wording), by its printed name */
  function legacyWhat(name) {
    var x = String(name || '').toLowerCase();
    return /fee/.test(x) ? 'Pays the executor\'s and legal fees' : /liquidity/.test(x) ? 'Cash paid to the beneficiary' : /overhead/.test(x) ? 'The estate\'s running costs' : /gap/.test(x) ? 'Other estate costs and taxes' : '';
  }
  /* Studio 3.10.1 (Paul 08/12 10:57): the business policies as the same entries calc.policies gives for the personal ones, so every output draws them with the same code */
  function bizEntries(state) { return businessPolicies(state).map(function (i) { return { item: i, derived: false, biz: true }; }); }
  /* Studio 3.10.6 (Fix Skills chat, Paul's screenshots 09/12): a Capital Legacy / legacy protection plan from ANY source (a Fact Find personal risk row, a schedule, Astute, Load) is never a personal or business risk policy: it lives only in block 11 */
  function isLegacyItem(it) { if (!it || typeof it !== 'object') return false; var t = [it.insurer, it.product, it.company, it.provider].map(function (v) { return String(v || ''); }).join(' '); return /capital\s*legacy|legacy\s*protection/i.test(t); }
  /* Studio 3.10.10 (Paul's GO 09/12, Discovery schedules, row 12): an Endowment or a Retirement Optimiser listed in the Fact Find's personal risk list is NEVER a personal risk policy: it is left out of Personal risk policies
     (and every total) and named under Investments with one amber check. Told by the product, the label or the Fact Find row's notes; a life plan that only mentions an endowment benefit stays a risk policy. */
  function isInvestItem(it, state) {
    if (!it || typeof it !== 'object' || calc_hasRiskLines(it)) return false;
    var facts = (state && state.factFind && state.factFind.facts) || {}, ffRow = it.ffKey ? (facts.risk || []).filter(function (r) { return r && r.ffKey === it.ffKey; })[0] : null;
    var t = [it.product, it.label, ffRow && ffRow.notes, ffRow && ffRow.type].map(function (v) { return String(v || ''); }).join(' ');
    return (INVEST_RE.test(t) || /\bRA\b/.test(t)) && !/life\s*plan|life\s*cover|classic\s*life|personal\s*cover/i.test(t);          /* Studio 3.10.50 (item 5): a retirement annuity, investment, savings plan, unit trust or tax-free plan too */
  }
  var INVEST_RE = /endowment|retirement\s*optimi[sz]er|\boptimi[sz]er\b|retirement\s*annuit|\binvestment|savings?\s*plan|unit\s*trust|tax[\s-]*free/i;
  function calc_hasRiskLines(it) { return (it.lines || []).some(function (l) { return l && !l.removed && ['life', 'sev', 'lsd', 'ip'].some(function (k) { return l[k] && (isNum(l[k].lump) || isNum(l[k].monthly)); }); }); }
  function investFromRisk(state) { return active(state && state.blocks && state.blocks.policies && state.blocks.policies.items).filter(function (it) { return !isLegacyItem(it) && isInvestItem(it, state); }); }
  function investFromRiskText(it, state) { var r = !it.product && state ? ffRowOf(state, it) : null; return [tradeName(it.insurer) || it.insurer || '', it.product || (r && String(r.notes || '').trim().split('\n')[0]), it.policyNo].filter(Boolean).join(' ') + ': listed in the Fact Find under risk; it is an investment / retirement product - move it in the Fact Find'; }          /* Studio 3.10.50 (item 5): the wording of the brief */
  /* Studio 3.10.10 (rows 3, 4, 6, 7, 11): a Discovery policy's own items. lifeParts: the old Classic Life Plan's life cover is the TOTAL benefit amount (Fund + Financial Integrator + Cover Integrator), its parts shown small under the figure;
     paidUpPremium: the paid-up premium the total includes; ownItems: Vitality Fund, Cash Conversion, Paid-up benefit, Immediate Expense Benefit (shown, NEVER added into any pillar or total); payback: the Integrator PayBack statement
     (paid to date, next amount and due date); premiumSteps: a business plan's future premium steps. */
  var OWN_LABEL = 'Own items (shown, never added into any total)';
  function lifePartsText(it) { var ps = (it && Array.isArray(it.lifeParts) ? it.lifeParts : []).filter(function (x) { return x && x.name && isNum(x.amount); }); return ps.length > 1 ? ps.map(function (x) { return x.name + ' ' + fmtR2(x.amount); }).join(' + ') : ''; }
  function paidUpText(it) { return it && isNum(it.paidUpPremium) && it.paidUpPremium > 0 ? 'incl. Paid-up ' + fmtR2(it.paidUpPremium) : ''; }
  function premiumStepsText(it) { return (it && Array.isArray(it.premiumSteps) ? it.premiumSteps : []).filter(function (x) { return x && isNum(x.premium); }).map(function (x) { return (x.from ? 'from ' + x.from + ': ' : '') + fmtR2(x.premium); }).join(' \u00b7 '); }
  function premNote(it) { var a = paidUpText(it), b = premiumStepsText(it); return [a ? 'Premium ' + a : '', b ? 'Premium steps ' + b : ''].filter(Boolean).join(' \u00b7 '); }
  function ownItemText(o) { return [o.name, isNum(o.amount) ? fmtR2(o.amount) : '', isNum(o.monthly) ? fmtR2(o.monthly) + ' p.m.' : '', o.endDate ? 'ends ' + o.endDate : '', o.note || ''].filter(Boolean).join(' \u00b7 '); }
  function dueKey(d) { var p = schema.parseDMY(d); return p ? p.y * 10000 + p.m * 100 + p.d : 0; }
  function todayKey(today) { var t = today instanceof Date ? today : new Date(); return t.getFullYear() * 10000 + (t.getMonth() + 1) * 100 + t.getDate(); }
  function paybackDue(it, today) { var p = it && it.payback, k = p && dueKey(p.nextDue); return !!k && k < todayKey(today); }
  function ownChips(it, today) {
    var out = (it && Array.isArray(it.ownItems) ? it.ownItems : []).filter(function (o) { return o && String(o.name || '').trim(); }).map(function (o) { return { text: ownItemText(o), amber: false }; });
    var p = it && it.payback;
    if (p && typeof p === 'object') {
      if (isNum(p.paid)) out.push({ text: 'PayBack paid to date ' + fmtR2(p.paid), amber: false });
      if (p.nextDue || isNum(p.nextAmount)) out.push({ text: 'Next PayBack ' + [isNum(p.nextAmount) ? fmtR2(p.nextAmount) : '', p.nextDue ? (paybackDue(it, today) ? 'was due ' : 'due ') + p.nextDue : ''].filter(Boolean).join(' ') + (paybackDue(it, today) ? ' (date passed: check it was paid)' : ''), amber: paybackDue(it, today), client: 'Next PayBack ' + [isNum(p.nextAmount) ? fmtR2(p.nextAmount) : '', p.nextDue ? (paybackDue(it, today) ? 'was due ' : 'due ') + p.nextDue : ''].filter(Boolean).join(' ') });          /* Studio 3.10.20: client: the words the Presentation and the PDF print (no check wording, no amber) */
    }
    return out;
  }
  /* Studio 3.10.10 (row 7): the blue business badge with the owner company */
  function bizBadge(state, it) {
    var u = policyUse(state, it); if (u.use !== 'business') return null;
    var t = POLICY_TYPES.filter(function (x) { return x.id === (u.type === 'business' ? 'other' : u.type); })[0], own = String(it.owner || it.payer || '').trim();
    return { text: t ? t.l : 'Business', owner: own && (CO_RE.test(own) || /company|juristic/i.test(String(it.ownerType || ''))) ? own : '' };
  }
  function riskItems(state) { return active(state && state.blocks && state.blocks.policies && state.blocks.policies.items).filter(function (it) { return !isLegacyItem(it) && !isInvestItem(it, state) && !it.ffNotHeld; }); }          // Studio 3.10.50 (item 6): a row naming a cover none of its insurer's schedules holds is no card
  function businessPolicies(state) { return riskItems(state).filter(function (it) { return isBusiness(state, it); }); }
  function useAsks(state) { return riskItems(state).filter(function (it) { return !it.ffAmbig && !policyUse(state, it).definite; }); }
  /* Studio 3.10.11 (item 6, Paul 10/12 09:34): a Fact Find personal risk row with NO policy number (only the insurer) is the schedule of the same insurer (and product, when both name one) that no other Fact Find row holds:
     it is joined to it (the schedule takes the row's ffKey and its broker; the empty row goes) and never asked about as a policy of its own. Several such schedules: the schedules stay and the row is an amber note
     (ffAmbig), never a question. A business schedule is never this row's. Returns how many rows changed. */
  function ffSkeleton(it) { return !!it && !it.removed && !!it.ffKey && !String(it.policyNo || '').trim() && (!it.src || it.src.kind === 'factfind' || (it.src.kind === 'previous' && !it.src.file)) && !(Array.isArray(it.figSrc) && it.figSrc.length) && !activeLines(it).length; }
  /* Studio 3.10.13 (item 0, the Fix Skills chat's report 10/12; Paul chose A): several numberless rows of one insurer. Each row's product words come from the row itself and from its Fact Find notes (the risk list has no product
     box); a row is joined to the ONE schedule its words leave, again and again until nothing changes (a schedule joined is no other row's); a business schedule joins only a row whose notes say business, never a personal row;
     rows left with several schedules are held back (ffAmbig) and shown as ONE amber note per insurer (ffAmbigNotes); a row left with none is asked about like any Fact Find row. */
  /* Studio 3.10.50 (item 1, WR Skills Fixes 1): the policy number a Fact Find personal risk row names in its notes ('From Overview dd/mm: policy number <no>', or typed 'policy number / policy no <no>'): digits only, leading
     zeros dropped; '' when the notes name none, or two different ones */
  function ffRowNo(r) {
    var t = String((r && r.notes) || ''), re = /policy\s*(?:number|no\.?|nr\.?|#)\s*:?\s*([0-9](?:[0-9]|[ \-\/](?=[0-9]))*)/gi, m, seen = [];
    while ((m = re.exec(t))) { var v = m[1].replace(/\D/g, '').replace(/^0+/, ''); if (v.length >= 4 && seen.indexOf(v) < 0) seen.push(v); }
    return seen.length === 1 ? seen[0] : '';
  }
  /* Studio 3.10.50 (item 2): the row's notes with every part that names ANOTHER policy number taken out ('keyman <no>' on a personal row), so a business word there never sets this row's type; a part naming no number, or
     this policy's own number, stays. Amounts (R ...) are not numbers here. */
  function notesOwnWords(notes, own) {
    own = String(own || '').replace(/\D/g, '').replace(/^0+/, '');
    return String(notes || '').split(/[\n;]|\.(?:\s|$)/).filter(function (part) {
      var nums = (part.replace(/R\s?[0-9][0-9 ,.]*/gi, ' ').replace(/\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b/g, ' ').match(/[0-9](?:[0-9]|[ \-](?=[0-9]))*[0-9]/g) || []).map(function (v) { return v.replace(/\D/g, '').replace(/^0+/, ''); }).filter(function (v) { return v.length >= 5; });
      return !nums.some(function (v) { return v !== own; });
    }).join('; ');
  }
  function ffRowOf(state, it) { var facts = (state && state.factFind && state.factFind.facts) || {}; return it && it.ffKey ? (facts.risk || []).filter(function (r) { return r && r.ffKey === it.ffKey; })[0] || null : null; }
  var LINK_NK = function (v) { return norm(tradeName(v) || v || '').replace(/ /g, ''); };
  function numberlessRows(state, it) { var ins = LINK_NK(it && it.insurer); return ins ? riskItems(state).filter(function (sk) { return sk !== it && ffSkeleton(sk) && !isLegacyItem(sk) && LINK_NK(sk.insurer) === ins; }) : []; }
  /* Studio 3.10.50 (items 4 and 6, WR Skills Fixes 1, Paul's rule A 15/12 21:59: documents decide): the covers a numberless Fact Find row's own words name (income protection / disability, severe illness, life cover) and
     whether a schedule holds one of them; a schedule not read yet (no lines) is never taken to lack a cover */
  var COVER_WORDS = [['ipdis', /income\s*protect|disabilit|income\s*(?:cover|benefit)|\bIP\b/i], ['sev', /severe\s*illness|dread|critical\s*illness|trauma/i], ['life', /life\s*cover|death\s*(?:cover|benefit)/i]];
  function rowCovers(state, sk) { var r = ffRowOf(state, sk), t = r ? notesOwnWords(r.notes, '') : ''; return COVER_WORDS.filter(function (c) { return c[1].test(t); }).map(function (c) { return c[0]; }); }
  function holdsCover(d, kinds) {
    if (!kinds.length || !activeLines(d).length) return true;
    var t = totals(d), real = function (v) { return isNum(v) && v > 0; };
    return kinds.some(function (k) { return k === 'ipdis' ? real(t.ip.monthly) || real(t.lsd.lump) || real(t.lsd.monthly) : k === 'sev' ? real(t.sev.lump) : real(t.life.lump); });
  }
  function linkFfRows(state) {
    var items = state && state.blocks && state.blocks.policies && state.blocks.policies.items; if (!items) return 0;
    var n = 0, wasNH = JSON.stringify(items.map(function (x) { return x.ffNotHeld || null; })); items.forEach(function (x) { delete x.ffNotHeld; });
    var nk = LINK_NK, words = function (v) { return String(v || '').toLowerCase().split(/[^a-z]+/).filter(function (w) { return w.length > 3 && !/^(plan|policy|cover|life|personal)$/.test(w); }); };
    var skWords = function (sk) { var r = ffRowOf(state, sk); return words([sk.product, r && r.notes].join(' ')); };
    var docsOf = function (sk) {
      var ins = nk(sk.insurer), biz = isBusiness(state, sk);
      var docs = items.filter(function (d) { return d !== sk && !d.removed && d.src && (d.src.kind === 'schedule' || d.src.kind === 'astute') && (!d.ffKey || d.notInFF) && nk(d.insurer) === ins && isBusiness(state, d) === biz && !isLegacyItem(d); });
      var kinds = rowCovers(state, sk); docs = docs.filter(function (d) { return holdsCover(d, kinds); });          // Studio 3.10.50 (item 6): a row naming a cover joins only a schedule holding it
      var sw = skWords(sk); if (sw.length) { var narrowed = docs.filter(function (d) { var dw = words(d.product); return !dw.length || dw.some(function (w) { return sw.indexOf(w) >= 0; }); }); if (narrowed.length) docs = narrowed; }
      return docs;
    };
    var sks = function () { return items.filter(function (sk) { return ffSkeleton(sk) && !isLegacyItem(sk) && nk(sk.insurer) && !ffRowNo(ffRowOf(state, sk)) && !isInvestItem(sk, state); }); };          // Studio 3.10.50 (item 5): a row of an investment / retirement product joins no risk schedule          // Studio 3.10.50 (item 1): a row naming a policy number joins only the policy of that number (store.relinkByNumber), never one by words or order
    for (var guard = 0, moved = true; moved && guard < 50; guard++) {
      moved = false;
      sks().forEach(function (sk) {
        if (items.indexOf(sk) < 0) return; var docs = docsOf(sk); if (docs.length !== 1) return;
        var d = docs[0]; d.ffKey = sk.ffKey; delete d.notInFF; if (!String(d.broker || '').trim() && sk.broker) d.broker = sk.broker; if (d.wr == null && sk.wr != null) d.wr = sk.wr; if (sk.ffBroker && !d.ffBroker) d.ffBroker = sk.ffBroker;
        items.splice(items.indexOf(sk), 1); n++; moved = true;
      });
    }
    /* Studio 3.10.50 (item 4, WR Skills Fixes 1): a numberless row whose own words name a product ('Classic life plan') is taken by ONE schedule of its insurer whose product carries those words, the oldest start date first when
       several match (one schedule per row); a schedule no row describes stays 'Not in the Fact Find' (Save gives it a row of its own) */
    var startKey = function (d) { var m = String(d.doc || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? +m[3] * 10000 + +m[2] * 100 + +m[1] : 99999999; };
    for (var g2 = 0, moved2 = true; moved2 && g2 < 50; g2++) {
      moved2 = false;
      sks().forEach(function (sk) {
        if (items.indexOf(sk) < 0) return; var sw = skWords(sk); if (!sw.length) return;
        var hit = docsOf(sk).filter(function (d) { var dw = words(d.product); return dw.length && dw.some(function (w) { return sw.indexOf(w) >= 0; }); });
        if (!hit.length) return;
        var d = hit.slice().sort(function (a, b) { return startKey(a) - startKey(b); })[0];
        d.ffKey = sk.ffKey; delete d.notInFF; if (!String(d.broker || '').trim() && sk.broker) d.broker = sk.broker; if (d.wr == null && sk.wr != null) d.wr = sk.wr; if (sk.ffBroker && !d.ffBroker) d.ffBroker = sk.ffBroker;
        items.splice(items.indexOf(sk), 1); n++; moved2 = true;
      });
    }
    /* Studio 3.10.18 (item m): a row with ONLY the insurer (no number, no product words, no figures) is taken by one of that insurer's schedules: several empty rows, each by one schedule, in turn (a schedule a worded row could
       still claim is left for it); no blank duplicate is left beside the schedules, so the row and "to check" counts follow */
    var bare = function (sk) { var r = ffRowOf(state, sk); return !skWords(sk).length && !(isNum(sk.premium) && sk.premium > 0) && !(r && isNum(r.spend) && r.spend > 0); };
    sks().filter(bare).forEach(function (sk) {
      if (items.indexOf(sk) < 0) return; var docs = docsOf(sk); if (!docs.length) return;
      var worded = sks().filter(function (o) { return o !== sk && !bare(o) && nk(o.insurer) === nk(sk.insurer); }), claimed = function (d) { var dw = words(d.product); return worded.some(function (o) { var ow = skWords(o); return dw.some(function (w) { return ow.indexOf(w) >= 0; }); }); };
      var free = docs.filter(function (d) { return !claimed(d); }), d = (free.length ? free : (worded.length ? [] : docs))[0]; if (!d) return;
      d.ffKey = sk.ffKey; delete d.notInFF; if (!String(d.broker || '').trim() && sk.broker) d.broker = sk.broker; if (d.wr == null && sk.wr != null) d.wr = sk.wr; if (sk.ffBroker && !d.ffBroker) d.ffBroker = sk.ffBroker;
      items.splice(items.indexOf(sk), 1); n++;
    });
    /* Studio 3.10.32 (item 7, the Fix Skills chat's audit of real clients: 4 numberless rows of one insurer stayed beside the same 4 schedules marked 'Not in the Fact Find'): the rows still left with no number are matched to that insurer's
       schedules still unlinked, first by premium (to the cent, or the row's Fact Find premium within R1), then in order when the rows and the schedules left are as many (the Fact Find's row order, the schedules in the order they were read); a business schedule never joins a personal row */
    var byIns = {}; sks().forEach(function (sk) { var k0 = nk(sk.insurer) + '|' + (isBusiness(state, sk) ? 'b' : 'p'); (byIns[k0] = byIns[k0] || []).push(sk); });
    Object.keys(byIns).forEach(function (k0) {
      var rows = byIns[k0].filter(function (sk) { return items.indexOf(sk) >= 0; }); if (!rows.length) return;
      var pool = docsOf(rows[0]).slice(); rows.slice(1).forEach(function (sk) { docsOf(sk).forEach(function (d) { if (pool.indexOf(d) < 0) pool.push(d); }); });
      if (!pool.length) return;
      var prem = function (sk) { var r = ffRowOf(state, sk); return isNum(sk.premium) && sk.premium > 0 ? sk.premium : r && isNum(r.spend) && r.spend > 0 ? r.spend : null; };
      var join = function (sk, d) { d.ffKey = sk.ffKey; delete d.notInFF; if (!String(d.broker || '').trim() && sk.broker) d.broker = sk.broker; if (d.wr == null && sk.wr != null) d.wr = sk.wr; if (sk.ffBroker && !d.ffBroker) d.ffBroker = sk.ffBroker; items.splice(items.indexOf(sk), 1); pool.splice(pool.indexOf(d), 1); delete sk.ffAmbig; n++; };
      rows.slice().forEach(function (sk) { var p = prem(sk); if (!isNum(p)) return; var hit = pool.filter(function (d) { return isNum(d.premium) && Math.abs(d.premium - p) <= 1 && holdsCover(d, rowCovers(state, sk)); }); if (hit.length === 1) join(sk, hit[0]); });
      var left = rows.filter(function (sk) { return items.indexOf(sk) >= 0; }); if (left.length === pool.length) left.forEach(function (sk) { var d0 = pool.filter(function (d) { return holdsCover(d, rowCovers(state, sk)); })[0]; if (d0) join(sk, d0); });          // Studio 3.10.50 (item 6): never to a schedule without the row's cover          // in order only when the rows and the schedules left are as many (else the amber note: which row is which cannot be told)
    });
    /* Studio 3.10.43 (2, the Fix Skills chat's sweep of 3.10.42: N numberless rows of an insurer stayed beside the N schedules of that insurer): the insurer is matched loosely (the trade name, or one name inside the other, as
       Load matches a schedule), a business schedule may take a Fact Find row (the schedule's own words still put it under Business), and when the rows left and that insurer's schedules still without a row are as many, each
       schedule takes one row: by premium first (within R1), then in order. Never when the numbers differ (the amber note stays). */
    var insLike = function (a, b) { var x = nk(a), y = nk(b); return !!x && !!y && (x === y || (Math.min(x.length, y.length) >= 4 && (x.indexOf(y) >= 0 || y.indexOf(x) >= 0))); };
    var groups = []; sks().forEach(function (sk) { var g = groups.filter(function (g0) { return insLike(g0[0].insurer, sk.insurer); })[0]; if (g) g.push(sk); else groups.push([sk]); });
    groups.forEach(function (rows) {
      rows = rows.filter(function (sk) { return items.indexOf(sk) >= 0; }); if (!rows.length) return;
      var pool = items.filter(function (d) { return rows.indexOf(d) < 0 && !d.removed && d.src && (d.src.kind === 'schedule' || d.src.kind === 'astute') && String(d.policyNo || '').trim() && (!d.ffKey || d.notInFF) && !isLegacyItem(d) && insLike(d.insurer, rows[0].insurer); });
      if (!pool.length || pool.length !== rows.length) return;
      var prem = function (sk) { var r = ffRowOf(state, sk); return isNum(sk.premium) && sk.premium > 0 ? sk.premium : r && isNum(r.spend) && r.spend > 0 ? r.spend : null; };
      var join = function (sk, d) { d.ffKey = sk.ffKey; delete d.notInFF; if (!String(d.broker || '').trim() && sk.broker) d.broker = sk.broker; if (d.wr == null && sk.wr != null) d.wr = sk.wr; if (sk.ffBroker && !d.ffBroker) d.ffBroker = sk.ffBroker; items.splice(items.indexOf(sk), 1); pool.splice(pool.indexOf(d), 1); delete sk.ffAmbig; n++; };
      rows.slice().forEach(function (sk) { var p = prem(sk); if (!isNum(p)) return; var hit = pool.filter(function (d) { return isNum(d.premium) && Math.abs(d.premium - p) <= 1 && holdsCover(d, rowCovers(state, sk)); }); if (hit.length === 1) join(sk, hit[0]); });
      rows.filter(function (sk) { return items.indexOf(sk) >= 0; }).forEach(function (sk) { var d0 = pool.filter(function (d) { return holdsCover(d, rowCovers(state, sk)); })[0]; if (d0) join(sk, d0); });
    });
    sks().forEach(function (sk) {
      var docs = docsOf(sk);
      if (docs.length > 1) { var a = { n: docs.length, insurer: tradeName(sk.insurer) || sk.insurer }; if (JSON.stringify(sk.ffAmbig) !== JSON.stringify(a)) { sk.ffAmbig = a; n++; } }
      else if (sk.ffAmbig) { delete sk.ffAmbig; n++; }
    });
    /* Studio 3.10.50 (item 6, Paul's rule A): a row still waiting that names a cover NONE of its insurer's schedules on file holds (each read) is no card and counts nothing: one amber Studio-only Checks line. An insurer with no
       schedule on file keeps the waiting card as before. */
    sks().forEach(function (sk) {
      var kinds = rowCovers(state, sk); if (!kinds.length) return;
      var all = items.filter(function (d) { return d !== sk && !d.removed && d.src && (d.src.kind === 'schedule' || d.src.kind === 'astute') && String(d.policyNo || '').trim() && !isLegacyItem(d) && insLike(d.insurer, sk.insurer); });
      if (!all.length || all.some(function (d) { return !activeLines(d).length || holdsCover(d, kinds); })) return;
      var r = ffRowOf(state, sk); sk.ffNotHeld = { words: String((r && r.notes) || '').trim(), insurer: tradeName(sk.insurer) || sk.insurer, n: all.length };
    });
    if (JSON.stringify(items.map(function (x) { return x.ffNotHeld || null; })) !== wasNH) n++;
    return n;
  }
  /* ONE amber note per insurer for the rows that could not be told apart: [{ insurer, rows, schedules, text, items }] */
  function ffAmbigNotes(state) {
    var by = {}, out = [];
    riskItems(state).forEach(function (it) { if (!it.ffAmbig) return; var k = LINK_NK(it.insurer); if (!by[k]) { by[k] = { insurer: it.ffAmbig.insurer, rows: 0, items: [] }; out.push(by[k]); } by[k].rows++; by[k].items.push(it); });
    out.forEach(function (g) {
      var k = LINK_NK(g.items[0].insurer); g.schedules = riskItems(state).filter(function (d) { return !d.ffAmbig && d.src && (d.src.kind === 'schedule' || d.src.kind === 'astute') && LINK_NK(d.insurer) === k; }).length;
      g.text = 'The Fact Find lists ' + g.rows + ' ' + g.insurer + (g.rows === 1 ? ' policy' : ' policies') + ' with no policy number; ' + g.schedules + ' ' + g.insurer + (g.schedules === 1 ? ' schedule is' : ' schedules are') + ' on file, so which ' + (g.rows === 1 ? 'one it is' : 'row is which') + ' cannot be told (the schedules are used).';
    });
    return out;
  }
  /* "Not in the Fact Find - add it there too" only when the Fact Find does not list the insurer at all (a numberless row of the same insurer is the Fact Find's own listing) */
  function notInFF(state, it) { return !!(it && it.notInFF) && !numberlessRows(state, it).length; }
  /* Studio 3.10.13 (item 3): the policy the Personal or business question is about: insurer and number, else the Fact Find row's product and cover (its notes) and premium */
  function askName(state, it) {
    var ins = tradeName(it && it.insurer) || (it && it.insurer) || 'A policy';
    if (String(it.policyNo || '').trim()) return ins + ' ' + it.policyNo + (it.product ? ' (' + it.product + ')' : '');
    var r = ffRowOf(state, it), bits = [it.product, r && r.notes].map(function (x) { return String(x || '').trim(); }).filter(Boolean);
    var tl = (it.lines || []).length ? totals(it) : null, cov = tl && tl.life && isNum(tl.life.lump) && tl.life.lump > 0 ? 'life cover ' + fmtR(tl.life.lump) : '';
    if (cov) bits.push(cov);
    return ins + ', the Fact Find row with no policy number' + (bits.length ? ': ' + bits.join(' \u00b7 ') : '') + (isNum(it.premium) ? ' \u00b7 premium ' + fmtR(it.premium) + ' p.m.' : '');
  }
  /* Studio 3.10.13 (item 2): ONE rule for every table of a section (Personal risk policies, or Business cover) and its Total covers: the Retrenchment protector column only when a policy there is not BrightRock */
  function sectionRetr(state, biz) { var L = biz ? bizEntries(state) : policies(state); return L.some(function (e) { return e && e.item && !/bright/i.test(String(e.item.insurer || '')); }); }
  function ffAmbigNote(it) { return it && it.ffAmbig ? 'The Fact Find lists a ' + it.ffAmbig.insurer + ' policy with no policy number; ' + it.ffAmbig.n + ' ' + it.ffAmbig.insurer + ' schedules are on file, so which one it is cannot be told (the schedules are used).' : ''; }
  function policies(state) {
    var items = riskItems(state).filter(function (it) { return !isBusiness(state, it) && !it.ffAmbig; }), out = items.map(function (i) { return { item: i, derived: false }; });
    var have = {}; items.forEach(function (i) { if (i.policyNo) have[norm(i.policyNo)] = 1; });
    var mq = mainQuotes(state);
    rawAll(state).forEach(function (q) { if (q && !q.removed && !parentOf(state, q) && mq.indexOf(q) < 0 && !isServicing(q) && accepted(q) && historyWhy(state, q)) mq.push(q); });          /* Studio 3.10.41: an earlier review's accepted quote is History, but the policy it became stays in block 1 */
    mq.forEach(function (root) {
      if (isServicing(root)) return;                                                                          // round 2.0: an accepted servicing quote changes the policy it is about: it never becomes a second policy
      var q = chainIssued(state, root);                                                                       // round 1.2: when the insurer sent a counter offer, the policy that issues is the counter offer the client accepted
      if (!q || have[norm(q.policyNo)]) return;
      out.push({ derived: true, item: { id: q.id, wr: true, insurer: q.insurer, product: q.productName || (q.kind === 'fna' ? 'FNA' : q.kind), policyNo: q.policyNo, doc: q.startDate, premium: q.premium, aci: q.aci, aciText: q.aciText || null, rates: q.rates || null, abi: null,
        ipAge: q.disabilityAge, benefits: q.benefits || {}, lines: q.lines || [], cmp: q.cmp || null, st: q.st, src: q.src, by: q.by, fromQuote: q.id } });
    });
    return out;
  }

  /* ---------- a quote's state: ONE place (round 1.1, 24 November) ---------- */
  /* The client decides first (status: pending, accepted, notaccepted); only an accepted quote goes to underwriting (uw: pending, then an outcome). Everything that needs to know whether a quote counts as accepted (the badge, the policy
     an issued quote becomes, the one-acceptance rule, the replacement notes) asks these functions. Returns how many things settleQuote changed in a quote that was read from an older file or typed. */
  function settleQuote(q) {
    var n = 0; if (!q || typeof q !== 'object') return 0;
    var lg = schema.LEGACY_STATUS[q.status];
    if (lg) { q.status = lg[0]; if (!q.uw) q.uw = lg[1]; n++; }                                           // an older file: the insurer's answer was a status of its own
    if (!schema.statusLabel[q.status]) { q.status = 'pending'; n++; }
    if (q.uw != null && !schema.uwLabel[q.uw]) { q.uw = null; n++; }
    if (q.uw === undefined) { q.uw = null; n++; }
    if (typeof q.second !== 'boolean') { q.second = q.second === true || q.second === 'true'; n++; }
    if (q.counterOf === undefined) q.counterOf = null; else if (q.counterOf === '' || (q.counterOf !== null && typeof q.counterOf !== 'string')) { q.counterOf = null; n++; }          // an older file has no counterOf: that is not a change worth counting
    if (q.counterOf) { if (q.uw) { q.uw = null; n++; } if (!q.offer || typeof q.offer !== 'object') { q.offer = {}; n++; } } else if (q.offer === undefined) q.offer = null;
    if (schema.isServicingKind(q.kind)) {                                                                // round 2.0 (contract revision p): a servicing quote is tied to ONE current policy and says why
      if (q.servicing !== true) { q.servicing = true; n++; }
      if (q.onPolicy === undefined) q.onPolicy = null; else if (q.onPolicy !== null && (typeof q.onPolicy !== 'object' || Array.isArray(q.onPolicy))) { q.onPolicy = null; n++; }
      if (typeof q.reason !== 'string') { q.reason = ''; n++; }
    }
    var t = q.terms && typeof q.terms === 'object' ? q.terms : (q.terms = { loadings: [], exclusions: [] }, n++);
    if (!Array.isArray(t.loadings)) { t.loadings = []; n++; } if (!Array.isArray(t.exclusions)) { t.exclusions = []; n++; }
    if (t.reason !== undefined) { if (t.reason === null || typeof t.reason !== 'object' || Array.isArray(t.reason)) { delete t.reason; n++; } else if (typeof t.reason.text !== 'string') { t.reason.text = ''; n++; } }          // round 1.3 (contract revision o): the one reason for the loadings; a hand-edited file never breaks the page
    if (q.counterOf) t.exclusions.forEach(function (e) { if (e && e.no && typeof e.what === 'string' && docOwned(e)) { var w = ownNumberOut(e.what, e.no); if (w !== e.what) { e.what = w; n++; } } });          // round 1.3: a row read by 1.2 may carry its own number in the wording; nothing a person typed or checked is touched
    var r = q.repl && typeof q.repl === 'object' ? q.repl : (q.repl = { answer: null, policies: [] }, n++);
    if (r.answer !== 'yes' && r.answer !== 'no' && r.answer !== null) { r.answer = null; n++; } if (r.answer === undefined) r.answer = null;
    if (!Array.isArray(r.policies)) { r.policies = []; n++; }
    return n;
  }
  /* Studio 3.10.63 (Paul's standing rule, 18/12 10:48): 'Accepted at standard rates' ONLY when an accepted quote has no loading and no exclusion of any kind: none of its own (printed, typed or read), none
     carried from the current policy it changes, none from a counter offer on it. With any, it reads 'Accepted with terms', the same on the Studio, the PDF and the Presentation. Paul's hand choice stays in the
     file (uw 'standard'); only the words follow the terms on file. Display only: worked out at every draw, never stored. */
  var WITH_TERMS = 'Accepted with terms';
  function hasTerms(state, q) {
    if (!q) return false;
    if (termsCount(q.terms)) return true;
    var pt = q.printedTerms; if (pt && termsCount({ loadings: pt.loadings, exclusions: pt.exclusions })) return true;
    if (state && isServicing(q)) { var it = servicingPolicy(state, q); if (it && termsCount(it.terms)) return true; }
    if (state && !q.counterOf) { if (counterOffers(state, q).some(function (c) { return c && !c.removed && termsCount(c.terms); })) return true; }
    return false;
  }
  function uwText(state, q, u) { u = u || uwOf(q); return u === 'standard' && hasTerms(state, q) ? WITH_TERMS : (schema.uwLabel[u] || ''); }
  function uwOf(q) { return q && !q.counterOf && q.status === 'accepted' && schema.uwLabel[q.uw] ? q.uw : null; }               // the underwriting step counts only for a quote the client accepted
  function declined(q) { return schema.UW_DECLINED.indexOf(uwOf(q)) >= 0; }
  /* Studio 3.10.3 (Paul 08/12 15:22, item 4c): the badge of a quote the insurer declined, "Declined by <insurer> · Medical" or "· Other". */
  function declinedBy(q) { if (!declined(q)) return ''; return 'Declined by ' + (tradeName(q.insurer) || 'the insurer') + ' \u00b7 ' + (uwOf(q) === 'declinedHealth' ? 'Medical' : 'Other'); }
  var NO_DECLINE_REASON = 'Reason for the decline not on file';
  /* The reason for the decline (uwReason { text, src, st, by }; contract revision oo): read amber from the underwriter's e-mail or decline letter until the adviser ticks it, or typed by him. opts.client: the PDF and the Presentation
     show it only once it is checked (like terms.reason). null when there is none to show. */
  function declineReason(q, opts) {
    var r = q && q.uwReason; if (!r || typeof r !== 'object' || !String(r.text || '').trim()) return null;
    if (opts && opts.client && r.st === 'verify') return null;
    return r;
  }
  /* "In an accepted state": the client accepted it and the insurer has not declined it (pending underwriting counts; a removed quote never does). */
  function accepted(q) { return !!q && !q.removed && q.status === 'accepted' && !declined(q); }
  function dead(q) { return !q || !!q.removed || q.status === 'notaccepted' || declined(q); }                  // not accepted by the client, or declined by the insurer: it will not come about
  function issued(q) { return accepted(q) && !!q.policyNo && !!q.startDate; }                               // an accepted quote the insurer has issued as a policy
  /* Studio 3.9.4 (Paul 05/12 11:58, item 3): was an OLDER quote of this review accepted? Only for a quote still at Pending whose status nobody set (statusBy), dated before this review or carried from the last one. The proof, strongest first:
     the current policy's own cover proposal number (quoteNo: the CP the policy was issued from) is THIS quote's: accepted (it is the live policy now); a schedule dated on or after the quote names ANOTHER CP: not accepted; a later quote of the same
     kind (on the same policy) was accepted: not accepted; a signed copy, or a document named with this CP and "accept" or "signed": accepted. Nothing: { verdict: null } and the Studio shows an amber check. Worked out at every draw,
     never stored; Paul's own choice of status (Studio or Presentation, statusBy "person") always wins. Returns null (not an older pending quote) or { verdict: 'accepted' | 'notaccepted' | null, why, policy }. */
  function acceptanceOf(state, q) {
    if (!q || q.removed || q.counterOf || q.status !== 'pending' || q.statusBy === 'person') return null;
    var d = schema.parseDMY(q.date); if (!(q.fromReview || (d && d.y < startYear(state)))) return null;
    var cp = digits(q.number), qk = quoteKey(q), looked = [], ins = norm(tradeName(q.insurer) || '');
    var pols = isServicing(q) ? [servicingPolicy(state, q)].filter(Boolean) : policies(state).map(function (e) { return e.item; }).filter(function (p) { return !ins || norm(tradeName(p.insurer) || '') === ins; });
    var schedOf = function (p) { var f = (p.src && p.src.file) || '', dd = (p.src && p.src.docDate) || ''; return (f ? f : 'the ' + (tradeName(p.insurer) || '') + ' policy schedule') + (dd ? ' (dated ' + dd + ')' : ''); };
    if (cp) {
      var same = pols.filter(function (p) { return digits(p.quoteNo) === cp; })[0];
      if (same) return { verdict: 'accepted', policy: same, why: schedOf(same) + ' says policy ' + (same.policyNo || '') + ' was issued from CP ' + cp + ': this quote is the live policy now.' };
      var other = pols.filter(function (p) { var pq = digits(p.quoteNo), sd = schema.parseDMY(p.src && p.src.docDate), sk = sd ? sd.y * 10000 + sd.m * 100 + sd.d : 0; return pq && pq !== cp && (!sk || !qk || sk >= qk); })[0];
      if (other) return { verdict: 'notaccepted', policy: other, why: schedOf(other) + ' says policy ' + (other.policyNo || '') + ' was issued from CP ' + digits(other.quoteNo) + ', not from this quote (CP ' + cp + ').' };
    }
    /* 3.9.4 fix (a): for a servicing quote, a later ACCEPTED quote in ANY servicing block on the same policy (not only the same block); a new business quote: a later accepted quote of the same block */
    var polKey = function (x) { var sp = isServicing(x) ? servicingPolicy(state, x) : null; return sp ? 'i:' + sp.id : String((x.onPolicy && (x.onPolicy.id || x.onPolicy.number)) || ''); };
    var blocks = isServicing(q) ? schema.BLOCKS.filter(function (bl) { return bl.servicing; }).map(function (bl) { return bl.id; }) : [schema.blockOfQuote[q.kind]];
    var later = [].concat.apply([], blocks.map(function (bid) { return rawQuotes(state, bid); })).filter(function (x) { if (x === q || x.removed || parentOf(state, x) || !accepted(x)) return false; var xk = quoteKey(x); if (!xk || !qk || xk <= qk) return false; return !isServicing(q) || polKey(x) === polKey(q); }).sort(function (a, c) { return quoteKey(a) - quoteKey(c); })[0];
    if (later) return { verdict: 'notaccepted', why: 'A later quote on the same policy was accepted: ' + quoteId(later) + ' (' + (schema.statusLabel[later.status] || 'Accepted') + ').' };
    if (q.signed) return { verdict: 'accepted', why: 'A signed copy of this quote is on file' + (q.src && q.src.file ? ' (' + q.src.file + ')' : '') + '.' };
    var doc = cp ? (state.documents || []).filter(function (x) { var f = String((x && (x.file || x.name)) || ''); return f.replace(/\D/g, ' ').split(/\s+/).indexOf(cp) >= 0 && /signed|accept/i.test(f); })[0] : null;
    if (doc) return { verdict: 'accepted', why: (doc.file || doc.name) + ' names this quote (CP ' + cp + ') as signed or accepted.' };
    /* 3.9.4 fix (b): a current schedule dated on or after the quote whose monthly premium AND cover do not match the quote's: the quote was not taken up */
    var qt = activeLines(q).length ? totals(q) : null, qp = Number(q.premium);
    var cov = function (t) { return [t.life.lump, t.sev.lump, t.lsd.lump, t.ip.monthly].map(function (v) { return Number(v) || 0; }); };
    var R = fmtR;          // Studio 3.10 (item 6): two decimals
    if (qt && isFinite(qp) && qp > 0) {
      var miss = pols.filter(function (p) { var sd = schema.parseDMY(p.src && p.src.docDate), sk = sd ? sd.y * 10000 + sd.m * 100 + sd.d : 0, pp = Number(p.premium); if (!sk || !qk || sk < qk || !isFinite(pp) || pp <= 0 || !activeLines(p).length) return false; var a = cov(totals(p)), c = cov(qt); return Math.abs(pp - qp) > 1 && a.some(function (v, i) { return Math.abs(v - c[i]) > 1; }); })[0];
      if (miss) { var mt = totals(miss); return { verdict: 'notaccepted', policy: miss, why: schedOf(miss) + ' does not match this quote' + (cp ? ' (CP ' + cp + ')' : '') + ': premium ' + R(Number(miss.premium)) + ' p.m. against the quote\'s ' + R(qp) + ', life cover ' + R(Number(mt.life.lump) || 0) + ' against ' + R(Number(qt.life.lump) || 0) + '. The quote was not taken up.' }; }
    }
    pols.forEach(function (p) { looked.push(schedOf(p) + (digits(p.quoteNo) ? ' names CP ' + digits(p.quoteNo) + ' and is dated before the quote' : ' prints no cover proposal number')); });
    return { verdict: null, why: 'Acceptance not confirmed: ' + (cp ? '' : 'the quote has no CP number; ') + (looked.length ? looked.join('; ') : 'no current policy of this insurer is on file') + '; no later accepted quote, no signed copy or acceptance letter of CP ' + (cp || '-') + ' found. Set the status on the quote.' };
  }
  /* Studio 3.9.4 (item 1a): the status list the Presentation offers on a quote's badge: the Studio's own client decision and underwriting outcome, as one list. A counter offer has only the client's decision. */
  var STATUS_CHOICES = [{ id: 'pending', status: 'pending', uw: null }, { id: 'accepted', status: 'accepted', uw: 'pending' }, { id: 'uw:reduction', status: 'accepted', uw: 'reduction' }].concat(['standard', 'loadings', 'exclusions', 'both', 'declinedHealth', 'declinedOther'].map(function (u) { return { id: 'uw:' + u, status: 'accepted', uw: u }; })).concat([{ id: 'notaccepted', status: 'notaccepted', uw: null }]);
  STATUS_CHOICES.forEach(function (c) { c.l = c.id === 'pending' ? schema.statusLabel.pending : c.id === 'accepted' ? 'Accepted \u00b7 Pending underwriting' : c.id === 'uw:reduction' ? 'Accepted \u00b7 Reduction in progress' : c.id === 'notaccepted' ? schema.statusLabel.notaccepted : schema.uwLabel[c.uw]; });
  function statusChoice(q) { if (!q) return 'pending'; if (q.status === 'notaccepted') return 'notaccepted'; if (q.status !== 'accepted') return 'pending'; return q.counterOf || !q.uw || q.uw === 'pending' ? 'accepted' : 'uw:' + q.uw; }
  function statusText(q, state) {
    if (!q) return '';
    var ac = state && acceptanceOf(state, q);
    if (ac && ac.verdict === 'accepted') return 'Accepted' + (ac.policy && ac.policy.policyNo ? ' \u00b7 now policy ' + ac.policy.policyNo : '');
    if (ac && ac.verdict === 'notaccepted') return schema.statusLabel.notaccepted;
    if (q.counterOf && state && parentOf(state, q)) return counterBadge(state, q);          // Studio 3.10.62: one wording for a counter offer everywhere
    if (q.counterOf) return 'Counter offer · ' + (schema.statusLabel[q.status] || schema.statusLabel.pending);               // a counter offer carries only the client's decision
    var base = q.status === 'notaccepted' ? schema.statusLabel.notaccepted : q.status !== 'accepted' ? schema.statusLabel.pending : (function () { var u = uwOf(q); return !u ? 'Accepted' : u === 'pending' ? 'Accepted · Pending underwriting' : u === 'reduction' ? 'Accepted · Reduction in progress' : declined(q) ? declinedBy(q) : uwText(state, q, u); })();          // Studio 3.10.63: 'Accepted with terms' when any terms are on file
    { var sg = signedStage(state, q); if (sg) return sg.text; }          // Studio 3.10.62
    var live = state && liveCounter(state, q);
    return live ? base + (live.status === 'accepted' ? ' · Counter offer accepted' : live.status === 'notaccepted' ? ' · Counter offer not accepted' : ' · Counter offer received') : base;
  }
  /* The class of a quote's badge (the colours already exist: pending, accepted, notaccepted, underwriting, medical, declined). */
  function statusClass(q, state) {
    var ac = state && acceptanceOf(state, q); if (ac && ac.verdict) return ac.verdict === 'accepted' ? 'accepted' : 'notaccepted';          // Studio 3.9.4 (item 3)
    if (!q || q.status === 'pending' || !schema.statusLabel[q.status]) return 'pending';
    { var sg = signedStage(state, q); if (sg) return sg.cls; }          // Studio 3.10.62
    if (state && counterDead(state, q)) return 'notaccepted';                                                        // the client turned the counter offer down: nothing comes of the quote
    if (q.status === 'notaccepted') return 'notaccepted';
    var u = uwOf(q); return u === 'pending' || u === 'reduction' ? 'underwriting' : u === 'declinedHealth' ? 'medical' : u === 'declinedOther' ? 'declined' : 'accepted';
  }
  function acceptedQuotes(state) { return mainQuotes(state).filter(function (q) { return !isServicing(q) && accepted(q) && !counterDead(state, q); }); }          // round 2.0: the one-acceptance rule is about NEW BUSINESS quotes; a servicing quote changes an existing policy          // a quote and its counter offers are ONE acceptance; a counter offer the client did not accept ends it
  /* The one-acceptance rule: across the FNA, shortfall, reduced and comparative quotes only one may be in an accepted state, unless the adviser has ticked "second policy alongside the first" on a quote. Every accepted quote that is not
     ticked is in conflict when there are two or more of them. Returns [{ quote, others }]. */
  function acceptanceConflicts(state) {
    var one = acceptedQuotes(state).filter(function (q) { return !q.second; });
    return one.length < 2 ? [] : one.map(function (q) { return { quote: q, others: one.filter(function (x) { return x !== q; }) }; });
  }
  /* ---------- replacements (round 1.1) ---------- */
  function replOf(q) { var r = q && q.repl; return { answer: r && (r.answer === 'yes' || r.answer === 'no') ? r.answer : null, policies: r && Array.isArray(r.policies) ? r.policies : [] }; }
  function quoteRef(q) { var n = q.number ? (/bright/i.test(q.insurer || '') ? 'CP ' : '') + q.number : ''; return [tradeName(q.insurer), 'quote', n].filter(Boolean).join(' '); }
  function policyRef(it) { return [tradeName(it.insurer) || 'Policy', it.policyNo].filter(Boolean).join(' '); }          // spec 4.2: one trade name per insurer, always with the number
  /* The current policies a quote can replace: every policy of block 1 except the one the quote itself became. */
  function replaceable(state, q) { var ids = chainIds(state, q); return policies(state).filter(function (e) { return !ids[e.item.id]; }); }
  /* Which quotes replace which policy, from the quotes that are still alive (not removed, not declined by the client or the insurer); answered: at least one such quote has had its replacement question answered. */
  function replacementInfo(state) {
    var live = mainQuotes(state).filter(function (q) { return !isServicing(q) && !dead(q) && !counterDead(state, q); }), ids = {}, by = {};          // a servicing quote replaces nothing: it changes the policy it is about
    policies(state).forEach(function (e) { ids[e.item.id] = 1; });
    live.forEach(function (q) {
      var r = replOf(q), eff = effectiveQuote(state, q), own = chainIds(state, q); if (r.answer !== 'yes') return;                // the answer is given on the quote the client accepted; a counter offer is the same replacement, named by its own number
      r.policies.forEach(function (id) { if (!ids[id] || own[id]) return; (by[id] = by[id] || []).push(eff.number ? eff : q); });
    });
    return { answered: live.some(function (q) { return !!replOf(q).answer; }), by: by };
  }
  /* The red note of a policy (the screen, the PDF and the Presentation all print this one): replaced by a quote, or "Will not be replaced" once a quote's question has been answered (never before: nothing is decided yet),
     with the broker question for a policy of another broker. null: no note. */
  function policyNote(state, entry, info) {
    info = info || replacementInfo(state); var it = entry.item, by = info.by[it.id];
    if (by && by.length) return { kind: 'replaced', red: true, text: policyRef(it) + ' will be replaced by ' + by.map(quoteRef).join(' and '), quotes: by.map(function (q) { return q.id; }) };
    if (entry.derived || !info.answered) return null;
    var out = { kind: 'not', red: true, text: 'Will not be replaced', broker: !it.wr, record: null, date: null, brokerText: '' };
    if (out.broker) {
      out.record = it.brokerRecord === 'stays' || it.brokerRecord === 'moves' ? it.brokerRecord : null; out.date = it.brokerChangedDate || null;
      out.brokerText = out.record === 'moves' ? (out.date ? 'Broker changed on ' + out.date : 'Broker on record to be changed') : out.record === 'stays' ? 'Broker on record stays with the current broker' : '';
    }
    return out;
  }
  /* Totals of the policies of block 1: per group (WR, other brokers) and all together, with the premium. */
  function policyTotals(state, list) {          // Studio 3.10.1: list = the business policies (their own totals, never added to the personal ones)
    var res = { wr: emptyTotals(), other: emptyTotals(), all: emptyTotals(), premium: { wr: 0, other: 0, all: 0 }, count: { wr: 0, other: 0, all: 0 } };
    (list || policies(state)).forEach(function (e) {
      var t = totals(e.item), g = e.item.wr ? 'wr' : 'other', pr = isNum(e.item.premium) && !ownerPays(e.item) ? e.item.premium : 0;          /* Studio 3.10.9 (item 8): a policy the client is insured on but does not own: its premium is paid by the owner, never in her total */
      P.forEach(function (p) { p.keys.forEach(function (k) { res[g][p.id][k] = r2(res[g][p.id][k] + t[p.id][k]); res.all[p.id][k] = r2(res.all[p.id][k] + t[p.id][k]); }); });
      res.premium[g] = r2(res.premium[g] + pr); res.premium.all = r2(res.premium.all + pr); res.count[g]++; res.count.all++;
    });
    return res;
  }
  /* ---------- Studio 3.10.8 (Paul 09/12 13:04, the Fix Skills chat): LATEST INFORMATION WINS FOR A CURRENT POLICY ----------
     REPLACES "a schedule always wins" (Studio 1.1) and "the classic overview fills only a missing figure" for a current policy's cover, premium, ACI, ABI and extra benefits. Every source a policy has is kept as a snapshot,
     it.figSrc = [{ kind: 'schedule' | 'astute' | 'oldfig' | 'letter', date: 'dd/mm/yyyy', file, page, v: { life, sev, lsd, ip, waiting, premium, aci, aciText, abi, extras: [{ name, monthly, lump }] } }] (one per kind, the newest);
     per figure the LATEST-DATED source wins; a same-date tie goes to the schedule; R0, blank or Not supplied never wins. Paul's ticked or typed figures are never replaced (a difference is listed). it.figWin names the
     winning source of each figure, it.figDiff lists every figure the sources disagree on (one amber check), it.latestSrc the source the row names. Covers are written only where the policy has ONE line of its own life
     (another insurer's policy, a joint policy's own life); a BrightRock policy's need lines are never overwritten by a single total (the difference is listed). */
  var FIG_KEYS = [['life', 'Life cover'], ['sev', 'Severe illness'], ['lsd', 'Lump sum disability'], ['ip', 'Income protector'], ['waiting', 'Waiting period'], ['premium', 'Premium'], ['aci', 'ACI'], ['abi', 'ABI']];
  var FIG_WORD = { schedule: 'Schedule', astute: 'Astute', oldfig: 'Classic overview', letter: 'Anniversary letter' };
  function figKey(d) { var m = /(\d{1,2})\D(\d{1,2})\D(\d{2,4})/.exec(String(d || '')); if (!m) return 0; var y = +m[3]; if (y < 100) y += 2000; return y * 10000 + (+m[2]) * 100 + (+m[1]); }
  function figFileDate(f) { var m = /(\d{1,2})[.\-](\d{1,2})[.\-](\d{2,4})(?!\d)/.exec(String(f || '')); if (!m) return ''; var y = +m[3]; if (y < 100) y += 2000; return ('0' + m[1]).slice(-2) + '/' + ('0' + m[2]).slice(-2) + '/' + y; }
  function figOk(k, v) { if (k === 'waiting' || k === 'aciText' || k === 'term' || k === 'rates' || k === 'name') return typeof v === 'string' && v.trim() !== '' && !/^n\/?a$|not\s+(supplied|on\s+document|found)/i.test(v); return isNum(v) && v > 0; }
  function ownCoverLines(it) { return ownLines(it).filter(function (l) { return l && !l.removed; }); }
  function figSnap(it) {
    var own = ownCoverLines(it), sum = function (pid, k) { var t = null; own.forEach(function (l) { var c = l[pid]; if (c && typeof c === 'object' && isNum(c[k])) t = r2((t || 0) + c[k]); }); return t; };
    var w = own.map(function (l) { return l.waiting; }).filter(function (x) { return figOk('waiting', x); })[0] || null;
    return { life: sum('life', 'lump'), sev: sum('sev', 'lump'), lsd: sum('lsd', 'lump'), ip: sum('ip', 'monthly'), waiting: w, premium: isNum(it.premium) ? it.premium : null, aci: isNum(it.aci) ? it.aci : null, aciText: it.aciText || null, abi: isNum(it.abi) ? it.abi : null,
      extras: extrasOf(it).filter(function (e) { return e.assured !== 'other'; }).map(function (e) { return { name: e.name, monthly: isNum(e.monthly) ? e.monthly : null, lump: isNum(e.lump) ? e.lump : null }; }),
      term: (own.map(function (l) { return l.term; }).filter(function (x) { return figOk('term', x); })[0]) || null, rates: figOk('rates', it.rates) ? it.rates : null,
      benefits: it.benefits && typeof it.benefits === 'object' ? ['life', 'sev', 'lsd', 'ip'].reduce(function (o, k) { if (figOk('name', it.benefits[k])) o[k] = it.benefits[k]; return o; }, {}) : {} };          /* Studio 3.10.11 (item 3): the stable details a schedule prints */
  }
  /* Studio 3.10.11 (item 3, Paul 10/12 09:34): when a newer Astute report gives the live amounts, the STABLE details (ACI words, ABI, term, waiting period, benefit names, smoker rates) come from the older schedule when the report
     does not give them. A detail is only ever filled where the policy has none (or "Not on document"): never replaced, never one Paul typed. The newest source that has it gives it, a schedule before a report on the same date. */
  function settleStable(it, srcs) {
    var n = 0, by = srcs.slice().sort(function (a, b) { return (figKey(b.date) - figKey(a.date)) || ((FIG_RANK[b.kind] || 0) - (FIG_RANK[a.kind] || 0)); }).filter(function (x) { return x.kind !== 'oldfig' && x.kind !== 'letter'; });
    var first = function (get, k) { for (var i = 0; i < by.length; i++) { var v = get(by[i].v); if (figOk(k, v)) return v; } return null; };
    var typed = function (k) { return !!(it.typed && it.typed[k]); };
    if (!figOk('aciText', it.aciText) && !isNum(it.aci) && !typed('aciText') && !typed('aci')) { var at = first(function (v) { return v.aciText; }, 'aciText'); if (at) { it.aciText = at; n++; } }
    if (!isNum(it.abi) && !typed('abi')) { var ab = first(function (v) { return v.abi; }, 'abi'); if (ab != null) { it.abi = ab; n++; } }
    if (!figOk('rates', it.rates)) { var rt = first(function (v) { return v.rates; }, 'rates'); if (rt) { it.rates = rt; n++; } }
    it.benefits = it.benefits && typeof it.benefits === 'object' ? it.benefits : {};
    ['life', 'sev', 'lsd', 'ip'].forEach(function (k) { if (!figOk('name', it.benefits[k])) { var b = first(function (v) { return v.benefits && v.benefits[k]; }, 'name'); if (b) { it.benefits[k] = b; n++; } } });
    var own = ownCoverLines(it), one = own.length === 1 ? own[0] : null;
    if (one && !figOk('term', one.term) && !(one.typed && one.typed.term)) { var tm = first(function (v) { return v.term; }, 'term'); if (tm) { one.term = tm; n++; } }
    if (one && !figOk('waiting', one.waiting) && one.ip && isNum(one.ip.monthly) && one.ip.monthly > 0 && !(one.typed && one.typed.waiting)) { var wt = first(function (v) { return v.waiting; }, 'waiting'); if (wt) { one.waiting = wt; n++; } }
    return n;
  }
  function addFigSrc(it, src) {
    if (!it || !src || !src.kind) return;
    it.figSrc = (Array.isArray(it.figSrc) ? it.figSrc : []).filter(function (x) { return x && !(x.kind === src.kind && figKey(x.date) <= figKey(src.date)); });
    if (!it.figSrc.some(function (x) { return x.kind === src.kind; })) it.figSrc.push(src);
  }
  var FIG_RANK = { schedule: 3, letter: 2, astute: 1, oldfig: 0 };
  function figWinner(cands, valOf) {
    var srt = function (arr) { return arr.slice().sort(function (a, b) { return (figKey(b.date) - figKey(a.date)) || ((FIG_RANK[b.kind] || 0) - (FIG_RANK[a.kind] || 0)); }); };
    var list = srt(cands), w = list[0] || null; if (!w || !valOf) return w;
    /* Studio 3.10.10 (Fault A, the Fix Skills chat from Paul's laptop): a classic overview is a CROSS-CHECK, never a newer policy document: when a schedule of the policy is on file, the overview never wins (the schedule or a newer Astute report does); the difference stays an amber check with both values */
    if (w.kind === 'oldfig' && list.some(function (c) { return c.kind === 'schedule'; })) return srt(list.filter(function (c) { return c.kind !== 'oldfig'; }))[0];
    /* Studio 3.10.8 (Paul 14:02, his choice A): a classic overview's figure that only REPEATS an older source's figure is not newer information: when an Astute report or a schedule dated after that older source has a different figure, that one wins */
    if (w.kind === 'oldfig') {
      var wv = valOf(w), copyOf = list.filter(function (c) { return c !== w && c.kind !== 'oldfig' && String(valOf(c)) === String(wv); }).map(function (c) { return figKey(c.date); });
      if (copyOf.length) { var oldest = Math.min.apply(null, copyOf), newer = list.filter(function (c) { return c.kind !== 'oldfig' && String(valOf(c)) !== String(wv) && figKey(c.date) > oldest; }); if (newer.length) return srt(newer)[0]; }
    }
    return w;
  }
  function figShow(k, v) { return k === 'waiting' || k === 'aciText' ? String(v) : k === 'aci' || k === 'abi' ? v + '%' : k === 'ip' ? fmtR2(v) + ' p.m.' : fmtR2(v); }
  function settleLatest(state, it) {
    if (!it || it.kind || !Array.isArray(it.figSrc) || !it.figSrc.length) return 0;
    it.figSrc.forEach(function (x) { if (x && x.v && typeof x.v === 'object') settleAciAbi(x.v); });          /* Studio 3.10.13 (the retest of 8287caf): every saved reading follows Paul's rule too (a cover increase read as the ACI before 3.10.13 is the ABI), so an old snapshot never wins the ACI with a cover increase */
    var srcs = it.figSrc.filter(function (x) { return x && x.v && figKey(x.date); }); if (!srcs.length) return 0;
    if (it.src && it.src.kind === 'schedule' && !srcs.some(function (x) { return x.kind === 'schedule'; })) { delete it.figWin; delete it.figDiff; delete it.latestSrc; return 0; }          // a schedule with no date (none printed, none in its file name): nothing to compare it with, it stays
    var typedIt = function (k) { return !!(it.typed && (it.typed[k] || (k === 'aci' && it.typed.aciText))); }, own = ownCoverLines(it), one = own.length === 1 ? own[0] : null, cur = figSnap(it), n = 0, win = {}, diff = [];
    /* Studio 3.10.10 (Fault A, the retest of 71d691c): on a joint policy a classic overview figure that is the OTHER life's own figure (the spouse's row read as the block's) is not this client's: it is left out */
    var oth = it.joint ? activeLines(it).filter(function (l) { return l.assured === 'other'; }) : [], othV = function (k) { var t = null; oth.forEach(function (l) { var pid = k, ck = k === 'ip' ? 'monthly' : 'lump', c = l[pid]; if (c && typeof c === 'object' && isNum(c[ck])) t = r2((t || 0) + c[ck]); }); return t; };
    var spouseFig = function (x, k) { return x.kind === 'oldfig' && oth.length && ['life', 'sev', 'lsd', 'ip'].indexOf(k) >= 0 && isNum(othV(k)) && String(othV(k)) === String(x.v[k]) && String(ownRef(k)) !== String(x.v[k]); };
    var ownRef = function (k) { var sc = srcs.filter(function (x) { return x.kind === 'schedule' && figOk(k, x.v[k]); })[0]; return sc ? sc.v[k] : cur[k]; };
    /* Studio 3.10.13 (the retest of 8287caf): the ACI is a figure in words too ("Age rated"): a source holding the ACI words is a candidate, and its words are the value compared */
    var fv = function (x, k) { return k === 'aci' && figOk('aciText', x.v.aciText) ? x.v.aciText : x.v[k]; };
    FIG_KEYS.forEach(function (kk) {
      var k = kk[0], cands = srcs.filter(function (x) { return (figOk(k, x.v[k]) || (k === 'aci' && figOk('aciText', x.v.aciText))) && !spouseFig(x, k); }); if (!cands.length) return;
      var w = figWinner(cands, function (x) { return fv(x, k); }); win[k] = { kind: w.kind, date: w.date };
      var vals = cands.map(function (x) { return fv(x, k); }), differs = vals.some(function (v) { return String(v) !== String(vals[0]); });
      if (differs) diff.push({ what: kk[1], key: k, list: cands.map(function (x) { return { kind: x.kind, date: x.date, v: fv(x, k), used: x === w }; }) });
      var have = k === 'aci' && figOk('aciText', w.v.aciText) ? it.aciText : cur[k]; if (String(have) === String(fv(w, k))) return;
      /* the schedule's own figures are already on the policy (with its fee, its settled lines), UNLESS the policy still holds another source's figure (a file saved by 3.10.9, where a later classic overview had won): then the schedule's figure goes back (the retest of 71d691c) */
      /* Studio 3.10.10 (the retest of f934f81): on Load the overview is read again and its new snapshot replaces the old one, so no source holds the line's stale figure any more; a cover figure on a one-line policy still takes the schedule's (the schedule wins) */
      var coverK = ['life', 'sev', 'lsd', 'ip', 'waiting'].indexOf(k) >= 0;
      if (w.kind === 'schedule' && !(coverK && one) && !srcs.some(function (x) { return x !== w && String(x.v[k]) === String(have); })) return;
      if (['life', 'sev', 'lsd', 'ip', 'waiting'].indexOf(k) >= 0) {
        if (!one || (one.typed && one.typed[k === 'waiting' ? 'waiting' : k + (k === 'ip' ? '.monthly' : '.lump')])) { if (diff.length && diff[diff.length - 1].key === k) diff[diff.length - 1].kept = one ? 'typed' : 'lines'; return; }
        if (k === 'waiting') one.waiting = w.v[k];
        else { var pid = k, ck = k === 'ip' ? 'monthly' : 'lump'; if (!one[pid] || typeof one[pid] !== 'object') one[pid] = {}; one[pid][ck] = w.v[k]; }
        one.st = 'verify'; delete one.match; n++;
      } else {
        if (typedIt(k)) { if (diff.length && diff[diff.length - 1].key === k) diff[diff.length - 1].kept = 'typed'; return; }
        it[k] = k === 'aci' && !figOk('aci', w.v.aci) ? null : w.v[k]; if (k === 'aci' && figOk('aciText', w.v.aciText)) it.aciText = w.v.aciText; if (k === 'premium') { it.feeIn = true; delete it.feeAssumed; } n++;          // a report's or overview's premium is the full premium paid
      }
    });
    /* the extra benefits (a Guaranteed Dependant Protector, a Retrenchment Protector): each by its name, the latest-dated source that names it */
    var names = {}; srcs.forEach(function (x) { (x.v.extras || []).forEach(function (e) { if (e && String(e.name || '').trim()) names[lowl(e.name)] = e.name; }); });
    Object.keys(names).forEach(function (nk) {
      var cands = srcs.filter(function (x) { return (x.v.extras || []).some(function (e) { return lowl(e.name) === nk && (figOk('x', e.monthly) || figOk('x', e.lump)); }); }); if (!cands.length) return;
      var amt = function (e) { return e ? (isNum(e.monthly) ? e.monthly : e.lump) : null; }, w = figWinner(cands, function (x) { return amt(x.v.extras.filter(function (e) { return lowl(e.name) === nk; })[0]); }), we = w.v.extras.filter(function (e) { return lowl(e.name) === nk; })[0];
      var vals = cands.map(function (x) { return amt(x.v.extras.filter(function (e) { return lowl(e.name) === nk; })[0]); });
      if (vals.some(function (v) { return v !== vals[0]; })) diff.push({ what: names[nk], key: 'x:' + nk, list: cands.map(function (x, i) { return { kind: x.kind, date: x.date, v: vals[i], used: x === w, pm: isNum(we.monthly) }; }) });
      it.extras = Array.isArray(it.extras) ? it.extras : [];
      var ex = it.extras.filter(function (e) { return lowl(e.name) === nk && e.assured !== 'other'; })[0];
      if (!ex) { it.extras.push({ name: we.name, monthly: isNum(we.monthly) ? we.monthly : null, lump: isNum(we.lump) ? we.lump : null, period: '', wording: '', src: { kind: w.kind, date: w.date, file: w.file || '' }, st: 'verify', by: 'page' }); n++; }
      else if (amt(ex) !== amt(we) && !(ex.st === 'confirmed' && ex.by === 'person')) { ex.monthly = isNum(we.monthly) ? we.monthly : null; ex.lump = isNum(we.lump) ? we.lump : null; ex.src = { kind: w.kind, date: w.date, file: w.file || '' }; ex.st = 'verify'; n++; }
    });
    n += settleStable(it, srcs);          /* Studio 3.10.11 (item 3) */
    it.figWin = win; if (diff.length) it.figDiff = diff; else delete it.figDiff;
    var lw = win.life || win.premium || win.ip; if (lw) it.latestSrc = lw; else delete it.latestSrc;          /* Studio 3.10.8 (audit 3): the row names the winning source and its date, the schedule too ("Schedule 19/03/2026"), never the day it was read */
    return n;
  }
  function settleLatestAll(state) { var n = 0; active(state && state.blocks && state.blocks.policies && state.blocks.policies.items).forEach(function (it) { if (!isLegacyItem(it)) n += settleLatest(state, it); }); return n; }
  /* Studio 3.10.10 (the retest of c92f06b): say which source is used; a schedule wins over a classic overview, which is only a cross-check */
  function figDiffLead(it) {
    var used = []; ((it && it.figDiff) || []).forEach(function (x) { (x.list || []).forEach(function (c) { if (c.used && used.indexOf(c.kind) < 0) used.push(c.kind); }); });
    if (used.length === 1 && used[0] === 'schedule') return 'The sources differ (the schedule is used; a classic overview is only a cross-check)';
    if (used.length && used.every(function (k) { return k === 'schedule' || k === 'astute'; })) return 'The sources differ (the schedule, or a newer Astute report, is used)';
    return 'The sources differ (the latest-dated is used)';
  }
  function figDiffText(it) {
    var d = it && it.figDiff; if (!d || !d.length) return '';
    return d.map(function (x) { var pm = x.key === 'ip' || (x.list[0] && x.list[0].pm); return x.what + ': ' + x.list.map(function (c) { return (FIG_WORD[c.kind] || c.kind) + ' ' + c.date.slice(0, 5) + ': ' + (x.key.indexOf('x:') === 0 ? fmtR2(c.v) + (pm ? ' p.m.' : '') : figShow(x.key, c.v)) + (c.used && !x.kept ? ' (used)' : ''); }).join(', ') + (x.kept === 'typed' ? ' (your own figure is kept)' : x.kept === 'lines' ? ' (the need lines are kept)' : ''); }).join('; ');
  }
  /* the policy anniversary (the commencement day and month) that has passed since the latest source and today, with no later source: never work out the increased figures */
  function anniversaryDue(state, it, today) {
    if (!it || it.kind) return null;
    var dk = figKey(it.doc); if (!dk) return null;
    var dates = (Array.isArray(it.figSrc) ? it.figSrc : []).map(function (x) { return x && x.date; }).concat([it.src && it.src.kind === 'schedule' ? (it.src.docDate || figFileDate(it.src.file)) : it.src && it.src.date]).filter(function (d) { return figKey(d); });
    if (!dates.length) return null;
    var latest = dates.sort(function (a, b) { return figKey(b) - figKey(a); })[0];
    var t = today || (state && state.header && state.header.date) || '', tk = figKey(t);
    if (!tk) { var nd = new Date(); tk = nd.getFullYear() * 10000 + (nd.getMonth() + 1) * 100 + nd.getDate(); }
    var md = dk % 10000, y = Math.floor(tk / 10000), ak = y * 10000 + md; if (ak > tk) ak -= 10000;
    if (ak <= figKey(latest) || ak <= dk) return null;
    var src = (Array.isArray(it.figSrc) ? it.figSrc : []).filter(function (x) { return x && x.date === latest; })[0], word = src ? (FIG_WORD[src.kind] || src.kind) : 'Schedule';
    var ad = ('0' + (ak % 100)).slice(-2) + '/' + ('0' + Math.floor(ak / 100) % 100).slice(-2) + '/' + Math.floor(ak / 10000);
    return { date: ad, text: 'Anniversary ' + ad + ' has passed since ' + word + ' ' + latest + ' - cover and premium may have increased; request an updated schedule' };
  }
  /* Studio 3.5.2 (item 3): a policy's row in the policies summary (screen, PDF, Presentation) is its standard table's Total covers row: a pillar the lines leave N/A is N/A, and an income protector of R0 or none is N/A,
     never "R0 p.m."; the waiting period is the first line's whose income protector is not N/A. The Total row adds the policies up; a pillar no policy has is N/A. */
  /* Studio 3.10.8 (Paul 09/12 12:38): the Retrenchment Protector of a policy, each life's own (a monthly extra benefit whose name says retrenchment); it is totalled in its OWN column, never added into the income protector.
     REPLACES the 3.10.3 rule that it is never in a total. */
  var TOTAL_COVERS = 'Total covers', POLICY_TOTAL = 'Policy total', RETR_LABEL = 'Retrenchment protector';
  /* the short name of a life on the page (Paul's mock-up: "Policy total (Ryno)", "Lea's figures are never added"): the client's first name, the spouse's from the Fact Find, else the name the schedule prints */
  function lifeShort(state, x, other) {
    var h = (state && state.header) || {}, sp = state && state.factFind && state.factFind.facts && state.factFind.facts.header && state.factFind.facts.header.spouse, nm = jointNames(x, state);
    var w = other ? String(sp || '').trim().split(/\s+/)[0] : String(h.fname || '').trim().split(/\s+/)[0];
    return w || (other ? nm.other : nm.self);
  }
  function retrOf(it) {
    var out = { self: null, other: null };
    extrasOf(it).forEach(function (e) { if (!/retrench/i.test(String(e.name || '')) || !isNum(e.monthly)) return; var k = e.assured === 'other' ? 'other' : 'self'; out[k] = r2((out[k] || 0) + e.monthly); });
    return out;
  }
  function retrText(v) { return isNum(v) ? fmtR2(v) + ' p.m.' : 'N/A'; }
  function policySummary(it) {
    var T = stdTable(it), cv = T.totals[0], out = {}, rt = retrOf(it);
    ['life', 'sev', 'lsd', 'ip'].forEach(function (k) { var v = cv[k]; out[k] = isNum(v) && !(k === 'ip' && v === 0) ? v : 'N/A'; });
    out.retr = isNum(rt.self) ? rt.self : 'N/A'; out.retrOther = rt.other;
    out.wait = (T.rows.filter(function (r) { return !r.wait.na && r.wait.v; })[0] || { wait: {} }).wait.v || '';
    out.lines = T.rows.length;
    return out;
  }
  /* Studio 3.10.8 (Paul's approved mock-up, 09/12 12:45): ONE Total covers row at the BOTTOM of the page, below the last policy: its heading and the note under it (screen, PDF, Presentation alike). */
  function totalCoversHeading(state, list, biz) {
    var L = list || policies(state), n = L.length, fn = String((state && state.header && state.header.fname) || '').trim().split(/\s+/)[0] || 'The client';
    var what = biz ? 'business polic' : 'personal risk polic';
    return (biz ? 'TOTAL BUSINESS COVER: ' : 'TOTAL COVERS: ') + fn + ', ' + (n === 1 ? 'across 1 ' + what + 'y' : 'across all ' + n + ' ' + what + 'ies');
  }
  function totalCoversNote(state, list) {
    var L = list || policies(state), lifes = [], out = [], joint = null;
    L.forEach(function (e) { var s = policySummary(e.item); if (isNum(s.life)) lifes.push(fmtR2(s.life)); if (!joint && isJoint(e.item)) joint = e.item; });
    if (lifes.length > 1) out.push('Life cover ' + lifes.join(' + '));
    if (L.some(function (e) { return e && e.item && !/bright/i.test(String(e.item.insurer || '')); })) out.push('Retrenchment protector in its own column, never added to the income protector');          /* Studio 3.10.13 (item 2): said only where the column is drawn */
    if (joint) out.push('on a joint policy only ' + lifeShort(state, joint) + '\'s life is counted: ' + lifeShort(state, joint, true) + '\'s figures are never added');
    if (!out.length) return '';          /* Studio 3.10.13: nothing to say, no note row */
    var t = out.join(' \u00b7 '); return t.charAt(0).toUpperCase() + t.slice(1) + '.';
  }
  function policySummaryTotals(state, list) {
    var out = { life: 'N/A', sev: 'N/A', lsd: 'N/A', ip: 'N/A', retr: 'N/A' };
    (list || policies(state)).forEach(function (e) { var s = policySummary(e.item); ['life', 'sev', 'lsd', 'ip', 'retr'].forEach(function (k) { if (isNum(s[k])) out[k] = r2((isNum(out[k]) ? out[k] : 0) + s[k]); }); });
    return out;
  }
  function groupItems(state) { return active(state && state.blocks && state.blocks.group && state.blocks.group.items); }
  function hasGroupRisk(state) { return groupItems(state).some(function (g) { return g.kind === 'risk'; }); }
  /* The group risk benefits added up per pillar (life, severe illness and lump sum disability are lump sums; income protector is R p.m.). */
  function groupTotals(state) {
    var t = { life: 0, sev: 0, lsd: 0, ip: 0 };
    groupItems(state).forEach(function (g) { if (g.kind !== 'risk') return; P.forEach(function (p) { var c = g[p.id]; if (c && isNum(c.amount)) t[p.id] = r2(t[p.id] + c.amount); }); });
    return t;
  }
  function investments(state) { return active(state && state.blocks && state.blocks.investments && state.blocks.investments.items); }
  /* Studio 3.0 (spec 7.3 and 7.4, Paul 01/12/2026): retirement annuities (and a preservation fund) are RETIREMENT FUNDS, shown with the pension and provident funds; Investments holds the discretionary money only
     (tax-free savings, unit trusts, endowments, other investment plans). The items stay where the saved file keeps them (an RA in block investments, a fund in block group): this is how they are SHOWN and COUNTED. */
  var RA_RE = /retirement\s*annuit|(^|[^a-z])ra([^a-z]|$)|preserv/i;
  function isRA(it) { return !!it && (it.kind === 'ra' || /^ret_ra:/.test(String(it.ffKey || '')) || RA_RE.test(String(it.product || '')) || RA_RE.test(String(it.type || ''))); }          // Studio 3.10.37 (3): a row of the Fact Find's RA list is an RA whatever the product name a document gives ('Flexible Investment Plan/1 (Xtra)')
  /* Studio 3.10.38 (Paul 14/12 08:41): an Astute policy, benefit or fund whose printed status (its status line or a benefit line) says Lapsed, Cancelled / Canceled (any wording), Not taken up / NTU, Surrendered, Matured, Claimed /
     Paid out, Transferred out, Declined, Withdrawn or Inactive is NOT LIVE. Paid-up is live (marked paid-up); blank or unknown is live. Returns the status words to print, or null when live. */
  var NOT_LIVE_RE = /\b(laps(e|ed|ing)|cancell?(ed|ation)?|cancel|not\s+taken\s+up|ntu|surrender(ed)?|matured?|claim(ed)?|paid\s*out|transferred\s+out|declined?|withdrawn|inactive|terminated|discontinued)\b/i;
  function notLive(status) {          // the status line decides; a benefit line's word ("CANCELED") decides only when no status line is printed (one cancelled benefit of an in-force policy leaves it live)
    var parts = String(status || '').split('|').map(function (x) { return x.replace(/\s+/g, ' ').trim(); }), main = parts[0], rest = parts.slice(1).filter(Boolean);
    if (main) return NOT_LIVE_RE.test(main.replace(/^\s*active\b(?!\s*:)/i, '')) && !/^\s*(active|in\s*force)\s*$/i.test(main) ? main : null;
    var hit = rest.filter(function (x) { return NOT_LIVE_RE.test(x); })[0]; return hit || null;
  }
  function paidUp(status) { return /paid[\s-]*up/i.test(String(status || '')) && !notLive(status); }
  /* Studio 3.10.30 (item 1, Paul 13/12 08:32): the newest Astute report prints, for a provider, "Unable to match this client with any active policies / products" (header.astuteNone: { date, file, providers }). A Fact Find investment or
     retirement row of THAT provider with no document of its own newer than the Astute is NOT shown as a current investment or fund (Studio, PDF, Presentation): go with the Astute, it is the most recent. The item is never deleted
     (it stays in the saved file and the Fact Find row gets a note on Save); a row with its own newer (or undated) document still shows. */
  var NA_SKIP = { factfind: 1, astute: 1, oldfig: 1, previous: 1 };
  function naKey(v) { var m = /(\d{1,2})\D(\d{1,2})\D(\d{2,4})/.exec(String(v || '')); if (!m) return 0; var y = +m[3]; if (y < 100) y += 2000; return y * 10000 + (+m[2]) * 100 + (+m[1]); }
  function astuteNone(state) { var a = state && state.header && state.header.astuteNone; return a && typeof a === 'object' && Array.isArray(a.providers) && a.providers.length ? a : null; }
  function provHit(a, b) { var x = LINK_NK(a), y = LINK_NK(b); if (x.length < 3 || y.length < 3) return false; return x === y || (Math.min(x.length, y.length) >= 4 && (x.indexOf(y) >= 0 || y.indexOf(x) >= 0)); }
  function notActive(state, it) {
    if (it && !it.removed && it.kind !== 'risk' && it.astuteInactive && typeof it.astuteInactive === 'object' && !ownNewer(it, it.astuteInactive.date)) return { date: it.astuteInactive.date || '', provider: it.provider || it.administrator || '', file: it.astuteInactive.file || '', inactive: true, status: it.astuteInactive.status || '' };          /* Studio 3.10.34 (item 10): the Astute lists THIS product as Inactive */
    var a = astuteNone(state); if (!a || !it || it.removed || it.kind === 'risk') return null;
    var prov = it.provider || it.administrator || ''; if (!s0(prov)) return null;
    var who = a.providers.filter(function (p) { return provHit(p, prov); })[0]; if (!who) return null;
    if (activeOnAstute(state, it, a, who)) return null;          /* Studio 3.10.31 (item 5): an item the same (or a newer) Astute lists as ACTIVE is never hidden, nor one a different product of the same insurer */
    var own = [it.src, it.valueSource, it.docv].some(function (x) { return x && x.kind && !NA_SKIP[x.kind]; }) || !!(it.letter && it.letter.file);
    if (own) {
      var ds = [it.valueSource && !NA_SKIP[it.valueSource.kind] ? it.valueSource.date : null, it.docv && !NA_SKIP[it.docv.kind] ? it.docv.date : null, it.src && !NA_SKIP[it.src.kind] ? it.src.docDate : null, it.statementDate, it.letter ? it.letter.date : null].map(naKey).filter(Boolean);
      if (!ds.length) return null;          // its own document has no date: it shows (never hidden on a guess)
      if (Math.max.apply(null, ds) > naKey(a.date)) return null;          // its own document is newer than the Astute: it shows
    }
    return { date: a.date || '', provider: who, file: a.file || '' };
  }
  function s0(v) { return v != null && String(v).trim() !== ''; }
  /* Studio 3.10.34 (item 10): the item has a document of its own (not the Fact Find, not an Astute) dated after this date */
  function ownNewer(it, date) {
    var ds = [it.valueSource && !NA_SKIP[it.valueSource.kind] ? it.valueSource.date : null, it.docv && !NA_SKIP[it.docv.kind] ? it.docv.date : null, it.src && !NA_SKIP[it.src.kind] ? it.src.docDate : null, it.statementDate, it.letter ? it.letter.date : null].map(naKey).filter(Boolean);
    return !!ds.length && Math.max.apply(null, ds) > naKey(date);
  }
  /* Studio 3.10.31 (item 5, the Fix Skills chat 13/12): the 3.10.30 rule hid an ACTIVE item of the same insurer ('Momentum Wealth' not active hid an active 'Momentum Investo RA': the trade name made both "Momentum"). An item is
     active when Astute itself added it (fromAstute), when an Astute report of that date or newer gave its value, when the newest Astute's list of active entries holds its number, or when the inactive name Astute printed is
     not in the item's own provider and product words (the printed words, never the trade name). */
  function activeOnAstute(state, it, a, who) {
    if (it.fromAstute) return true;
    var ak = naKey(a.date); if ([it.valueSource, it.docv, it.src].some(function (x) { return x && x.kind === 'astute' && ak && naKey(x.date) >= ak; })) return true;
    var h = (state && state.header) || {}, rec = h.astuteNums, me = digitsOf(it.policyNo || it.memberNo);
    if (rec && Array.isArray(rec.list) && (!a.date || !rec.date || naKey(rec.date) >= ak) && me && rec.list.some(function (e) { return e && digitsOf(e.no) === me; })) return true;
    var GEN = /\b(ltd|limited|life|assurance|insurance|insurers?|company|co|group|investments?|sa|south|africa|the|of|and|pty|holdings)\b/g, words = function (v) { return norm(v || '').replace(/[^a-z0-9 ]/g, ' ').replace(GEN, ' ').split(/\s+/).filter(Boolean); };
    var wk = words(who), mine = words((it.provider || it.administrator || '') + ' ' + (it.product || ''));
    return wk.length > 0 && wk.some(function (x) { return mine.indexOf(x) < 0; });          // a word of the inactive name the item does not carry: another product of that insurer, shown
  }
  /* Studio 3.10.31 (items 1-4, the Fix Skills chat 13/12, a real client audit): figures that cannot be right are never kept. ABI is a percentage: above 100 is rejected (an R100,000 benefit amount stored as ABI). A funeral benefit is
     never above R1,000,000 (a child scale whose figures ran together, 14200006). */
  var ABI_MAX = 100, FUNERAL_MAX = 1000000;
  function badAbi(v) { return isNum(v) && v > ABI_MAX; }
  function badFuneral(v) { return isNum(v) && v > FUNERAL_MAX; }
  function childScaleText(sc) { return Array.isArray(sc) ? sc.filter(function (b) { return b && s0(b.band) && isNum(b.amount); }).map(function (b) { return String(b.band).trim() + ' ' + fmtR(b.amount); }).join('; ') : ''; }
  /* Studio 3.10.30 (item 4, Paul's yes 13/12 08:35): the policy number safeguard. The newest Astute report's and the newest classic overview's numbers per insurer / provider (header.astuteNums, header.classicNums: { date, file,
     list: [{ who, product, no }] }) are compared with each policy's, investment's and fund's own number, digits only. digitsOf: the digits; oneEdit: one digit missing, one extra, or two neighbours swapped. */
  /* Studio 3.10.52 (fault 1, Paul's yes 16/12 12:17): a number printed with a product code after a slash ('12345678/LSESI1MC' or '12345678/LSESI1MC/1', as an Astute report prints it) is the SAME policy as the bare number:
     the part before the first '/' when the code holds a letter and that part keeps at least five digits. Anything else is returned as it is. */
  function baseNo(v) {
    var t = String(v == null ? '' : v), m = t.match(/^\s*([^\/]*\d[^\/]*?)\s*\/\s*([A-Za-z0-9 ]*[A-Za-z][A-Za-z0-9 ]*)(?:\s*\/\s*\d{1,3})?\s*$/);
    return m && m[1].replace(/\D/g, '').length >= 5 ? m[1].trim() : t;
  }
  function digitsOf(v) { return baseNo(v).replace(/\D/g, ''); }
  function oneEdit(a, b) {
    a = digitsOf(a); b = digitsOf(b); if (!a || !b || a === b) return false;
    if (a.length === b.length) { var d = []; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) d.push(i); return d.length === 2 && d[1] === d[0] + 1 && a[d[0]] === b[d[1]] && a[d[1]] === b[d[0]]; }
    if (Math.abs(a.length - b.length) !== 1) return false;
    var L = a.length > b.length ? a : b, S = a.length > b.length ? b : a;
    for (var j = 0; j < L.length; j++) if (L.slice(0, j) + L.slice(j + 1) === S) return true;
    return false;
  }
  /* Studio 3.10.34 (item 9, the Fix Skills chat 13/12): two numbers are the SAME number when their digits agree once leading zeros are set aside, or when the shorter is the longer with only zeros dropped (a schedule read
     '01 4780508' for Astute's '01004780508': the space hid two zeros). The shorter must keep at least six digits and at most three zeros may be missing. */
  function sameNo(a, b) {
    a = digitsOf(a); b = digitsOf(b); if (!a || !b) return false;
    if (a.replace(/^0+/, '') === b.replace(/^0+/, '')) return true;
    var L = a.length >= b.length ? a : b, S = a.length >= b.length ? b : a; if (S.replace(/^0+/, '').length < 6 || L.length - S.length > 3) return false;
    var i = 0, j = 0; for (; i < L.length; i++) { if (j < S.length && L[i] === S[j]) j++; else if (L[i] !== '0') return false; }
    return j === S.length;
  }
  /* Studio 3.10.34 (item 9): ONE item per provider and number among the investments and the retirement funds (the same RA showed twice: its schedule's '01 4780508' and Astute's '01004780508'). The item with a Fact Find row, else
     a document of its own, stays; it keeps the policy folder's number when the folder names one (else the longer); every box it lacks is copied from the copy, which is marked removed (never deleted). Two Fact Find rows both stay. */
  /* Studio 3.10.52 (fault 1, Paul's yes 16/12 12:17): ONE card per insurer and policy number among the current policies. An item ADDED from an Astute report (fromAstute, no Fact Find row, nothing typed) whose number is
     another item's of the same insurer (the Astute's '12345678/LSESI1MC/1' for the schedule's '12345678') is merged into that item: its figures become one more dated source (the newest dated source wins, settleLatest), the
     copy is marked removed (never deleted), one Checks line. Returns how many were merged. */
  function onePolicyPerNumber(state) {
    var items = (state && state.blocks && state.blocks.policies && state.blocks.policies.items) || [], n = 0;
    var insOk = function (a, b) { var x = norm(tradeName(a) || a || ''), y = norm(tradeName(b) || b || ''); return !!x && !!y && (x === y || x.indexOf(y) >= 0 || y.indexOf(x) >= 0); };
    items.forEach(function (lose) {
      if (!lose || lose.removed || !lose.fromAstute || lose.ffKey || (lose.typed && Object.keys(lose.typed).length) || digitsOf(lose.policyNo).length < 5) return;
      var win = items.filter(function (w) { return w && w !== lose && !w.removed && !w.fromAstute && insOk(w.insurer, lose.insurer) && digitsOf(w.policyNo).length >= 5 && sameNo(w.policyNo, lose.policyNo); })[0];
      if (!win) return;
      var fa = lose.fromAstute || {}, v = figSnap(lose);
      if (fa.date) addFigSrc(win, { kind: 'astute', date: fa.date, file: String(fa.file || ''), page: fa.page || null, v: v });
      (Array.isArray(lose.figSrc) ? lose.figSrc : []).forEach(function (x) { if (x && x.kind && x.v) addFigSrc(win, x); });
      if (String(lose.policyNo) !== String(win.policyNo) && !win.astuteNo) win.astuteNo = String(lose.policyNo);
      lose.removed = true; n++;
      settleLatest(state, win);
      (state.guardFix = Array.isArray(state.guardFix) ? state.guardFix : []).push({ kind: 'onecard', block: 'policies', id: win.id, who: nameNo(win.insurer, win.policyNo) || 'A policy', text: (nameNo(win.insurer, win.policyNo) || 'A policy') + ': one card (the Astute\u2019s ' + lose.policyNo + ' is the same policy; the newest dated source\u2019s figures are used).' });
    });
    return n;
  }
  /* Studio 3.10.52 (fault 2): the premium of the NEWEST dated source of a policy (schedule, Astute, letter, classic overview), or null */
  function newestPremium(it) {
    var list = (it && Array.isArray(it.figSrc) ? it.figSrc : []).filter(function (x) { return x && x.v && isNum(x.v.premium) && x.v.premium > 0 && figKey(x.date); });
    list.sort(function (a, b) { return (figKey(b.date) - figKey(a.date)) || ((FIG_RANK[b.kind] || 0) - (FIG_RANK[a.kind] || 0)); });
    return list.length ? { v: list[0].v.premium, date: list[0].date, kind: list[0].kind } : null;
  }
  function oneInvestPerNumber(state) {
    var B = (state && state.blocks) || {}, n = 0, h = (state && state.header) || {}, fold = (h.folderNums && Array.isArray(h.folderNums.list)) ? h.folderNums.list : [];
    var lists = [(B.investments && B.investments.items) || [], ((B.group && B.group.items) || []).filter(function (g) { return g && g.kind !== 'risk'; })];
    var nos = function (x) { return [x.policyNo, x.astuteNo, x.memberNo].filter(function (v) { return digitsOf(v).length >= 6; }); };
    var score = function (x) { return (x.ffKey ? 100 : 0) + (x.src && x.src.kind && x.src.kind !== 'astute' && x.src.kind !== 'factfind' ? 20 : 0) + (x.valueSource && x.valueSource.kind !== 'astute' ? 10 : 0) + (x.fromAstute ? -50 : 0) + (isNum(x.gross) || isNum(x.value) ? 1 : 0); };
    lists.forEach(function (items) {
      items.forEach(function (a, ia) {
        if (!a || a.removed) return;
        items.forEach(function (b, ib) {
          if (ib <= ia || !b || b.removed || a.removed) return;
          if (!provHit(a.provider || a.administrator || '', b.provider || b.administrator || '') && norm(tradeName(a.provider) || '') !== norm(tradeName(b.provider) || '')) return;
          if (!nos(a).some(function (x) { return nos(b).some(function (y) { return sameNo(x, y); }); })) return;
          if (a.ffKey && b.ffKey) return;
          if ((a.typed && Object.keys(a.typed).length && b.typed && Object.keys(b.typed).length)) return;
          var win = score(b) > score(a) ? b : a, lose = win === a ? b : a;
          var all = [win.policyNo, lose.policyNo].filter(function (v) { return digitsOf(v).length >= 6; }), fn = fold.filter(function (e) { return e && all.some(function (v) { return sameNo(v, e.no); }); })[0];
          var pick = fn ? String(fn.no) : all.sort(function (x, y) { return digitsOf(y).length - digitsOf(x).length; })[0];
          if (!(win.typed && win.typed.policyNo) && pick) win.policyNo = pick;
          Object.keys(lose).forEach(function (k) { if (['id', 'removed', 'st', 'by', 'src', 'fromAstute', 'notInFF', 'policyNo', 'typed'].indexOf(k) >= 0) return; var v = win[k]; if ((v === undefined || v === null || v === '') && lose[k] !== undefined && lose[k] !== null && lose[k] !== '') win[k] = lose[k]; });
          if (lose.ffKey && !win.ffKey) { win.ffKey = lose.ffKey; delete win.notInFF; }
          if (win.astuteNo && sameNo(win.astuteNo, win.policyNo)) delete win.astuteNo;
          lose.removed = true; n++;
          var fix = state.guardFix = Array.isArray(state.guardFix) ? state.guardFix : [], txt = (tradeName(win.provider) || win.provider || 'An investment') + ' ' + (win.policyNo || '') + ': one item (a copy under the number ' + (lose.policyNo || lose.astuteNo || '') + ' was merged into it).';
          if (!fix.some(function (x) { return x.text === txt; })) fix.push({ kind: 'oneinvest', block: items === lists[0] ? 'investments' : 'group', id: win.id, who: tradeName(win.provider) || 'An investment', text: txt });
        });
      });
    });
    return n;
  }
  /* Studio 3.10.34 (item 11, the Fix Skills chat 13/12): the legacy plan item that is only an empty copy of the Will's Capital Legacy plan (no number, no premium, no plan schedule; no provider or the Will's): the Will row is
     the ONE row "Will & legacy protection plan"; this item gets no row and no client text of its own. Returns { will, leg } or null. */
  function legacyInWill(state) {
    var B = (state && state.blocks && state.blocks.other && state.blocks.other.items) || [], will = active(B).filter(function (x) { return x.key === 'will'; })[0], leg = active(B).filter(function (x) { return x.key === 'legacy'; })[0];
    if (!will || !leg || !s0(will.company) || !(s0(will.policyNo) || (isNum(will.premium) && will.premium > 0))) return null;
    if (s0(leg.policyNo) || leg.plan || (isNum(leg.premium) && leg.premium > 0) || s0(leg.startDate)) return null;
    var wc = norm(tradeName(will.company) || will.company), lc = norm(tradeName(leg.company) || leg.company || '');
    if (lc && lc !== wc) return null;
    var words = norm(String(leg.product || '') + ' ' + String(leg.note || ''));
    if (!lc && words && !/legacy|estate/.test(words) && words.indexOf(wc) < 0) return null;
    return { will: will, leg: leg };
  }
  /* Studio 3.10.45 (2, the Fix Skills chat's retest of 3.10.44: a BrightRock schedule 'BR Cover Summary - <9 digits> - dd.mm.yy' in 'BR Personal Covers - <the same 9 digits>' was saved with 8 digits): when the item's number differs from the
     number in its OWN document's file name AND that number is the policy folder's (header.folderNums, the same insurer), the two agree and win: the item takes it, numFixed names both (one Checks line). Run on opening a file and after
     every Load; a typed number is never changed; never a number another item of that insurer already holds. Returns the items corrected. */
  function fileFolderNo(state) {
    var fo = state && state.header && state.header.folderNums, out = [], z = function (v) { return digitsOf(v).replace(/^0+/, ''); };
    if (!fo || !Array.isArray(fo.list) || !fo.list.length) return out;
    var all = numItems(state);
    all.forEach(function (it) {
      if (it.typed && (it.typed.policyNo || it.typed.memberNo)) return;
      if (!it.src || !/^(schedule|letter|statement)$/.test(String(it.src.kind || '')) || !s0(it.src.file)) return;
      var runs = String(it.src.file).replace(/\.[A-Za-z0-9]{2,5}$/, '').match(/\d{6,12}/g) || []; if (runs.length !== 1) return;
      var fn = z(runs[0]), old = String(it.policyNo || it.memberNo || ''), od = z(old); if (!fn || !od || fn === od) return;
      var f = fo.list.filter(function (e) { return e && z(e.no) === fn && provHit(e.who, numWho(it)); })[0]; if (!f) return;
      if (all.some(function (x) { return x !== it && provHit(numWho(x), numWho(it)) && z(x.policyNo || x.memberNo) === fn; })) return;
      if (s0(it.policyNo)) it.policyNo = String(f.no); else it.memberNo = String(f.no);
      if (it.astuteNo && (z(it.astuteNo) === od || z(it.astuteNo) === fn)) delete it.astuteNo;
      it.numFixed = { old: old, new: String(f.no), astute: null, classic: null, agree: 'the document\u2019s file name (' + String(it.src.file) + ') and the policy folder\u2019s name' };
      out.push(it);
    });
    return out;
  }
  function numItems(state) { var B = state && state.blocks; if (!B) return []; return [].concat(active(B.policies && B.policies.items), active(B.investments && B.investments.items), active(B.group && B.group.items).filter(function (g) { return g.kind !== 'risk' || s0(g.policyNo); })); }
  function numWho(it) { return it.insurer || it.provider || it.administrator || ''; }
  /* the entry of one document's list that is THIS item's: the same insurer / provider and the same number (digits), else one digit apart, else the provider's only entry when the item is the provider's only item */
  function numEntry(state, it, rec) {
    if (!rec || !Array.isArray(rec.list) || !s0(numWho(it))) return null;
    var mine = rec.list.filter(function (e) { return e && s0(e.no) && provHit(e.who, numWho(it)); }); if (!mine.length) return null;
    var me = digitsOf(it.policyNo || it.memberNo);
    var same = mine.filter(function (e) { return me && digitsOf(e.no) === me; })[0]; if (same) return same;
    var near = mine.filter(function (e) { return me && oneEdit(e.no, me); }); if (near.length === 1) return near[0];
    var peers = numItems(state).filter(function (x) { return provHit(numWho(x), numWho(it)); });
    return mine.length === 1 && peers.length === 1 ? mine[0] : null;
  }
  function numSources(state, it) { var h = (state && state.header) || {}; return [['Astute', h.astuteNums], ['classic overview', h.classicNums], ['folder name', h.folderNums]].map(function (x) { var e = numEntry(state, it, x[1]); return e ? { doc: x[0], date: x[1].date || '', no: String(e.no), entry: e } : null; }).filter(Boolean); }
  /* the numbers one document gives that differ from the item's (Astute's own account number kept apart, astuteNo, is not a difference) */
  function numDiffs(state, it) {
    var me = digitsOf(it.policyNo || it.memberNo); if (!me) return [];
    var settled = it.numFixed && digitsOf(it.numFixed.new) === me ? digitsOf(it.numFixed.old) : '';          /* Studio 3.10.36 (E14): a number the safeguard settled stays settled: the old number a document still prints is not raised again on every Load */
    return numSources(state, it).filter(function (x) { var d = digitsOf(x.no); return d !== me && !(settled && (d === settled || sameNo(d, settled))) && !(x.doc === 'Astute' && it.astuteNo && digitsOf(it.astuteNo) === d); });
  }
  function shownInvestments(state) { return investments(state).filter(function (i) { return !notActive(state, i); }); }
  function notActiveItems(state) { return [].concat(investments(state), groupItems(state).filter(function (g) { return FUND_KINDS[g.kind]; })).filter(function (i) { return !!notActive(state, i); }); }
  function discretionary(state) { return shownInvestments(state).filter(function (i) { return !isRA(i); }); }
  var FUND_KINDS = { pension: 'Pension', provident: 'Provident', preservation: 'Preservation' };
  /* Every retirement fund as one entry: { item, block, type, provider, product, policyNo, startDate, value, date, source, employee, employer, rate, basis, wr }. An RA's employee contribution is the client's own (with its
     yearly increase) and it has no employer (N/A); a provident or pension fund's two contributions come from the payslip (POI): null = "R p.m. - POI needed". */
  /* Studio 3.10.32 (item 18): a group benefit row's waiting period: the income benefit's from ipWaiting, the lump sum disability's its own lsd.waiting (Studio, PDF and Presentation tables), else N/A */
  function sv(v) { return v == null ? '' : String(v).trim(); }
  function groupWait(g, k) { if (!g) return ''; if (k === 'ip') return sv(g.ipWaiting); if (k === 'lsd') return g.lsd && typeof g.lsd === 'object' ? sv(g.lsd.waiting) : ''; return 'N/A'; }
  /* Studio 3.10.32 (item 20, Paul's rule 56): an RA or investment whose Astute block or schedule names the EMPLOYER as Premium Payer: its monthly premium is the employer's contribution */
  var EMPLOYER_W = /\bemployer\b|\bcompany\b|\(pty\)|\bpty\b|\bltd\b|\blimited\b|\bcc\b|\binc\b|holdings|corporation|\bgroup\b/i;
  function employerPaid(state, i) {
    var p = sv(i && i.premiumPayer); if (!p) return false;
    var h = (state && state.header) || {}, sn = String(h.sname || '').trim().toLowerCase();
    if (sn && p.toLowerCase().indexOf(sn) >= 0 && !EMPLOYER_W.test(p)) return false;
    if (EMPLOYER_W.test(p)) return true;
    var facts = (state && state.factFind && state.factFind.facts) || {}, emp = [facts.employer, facts.header && facts.header.employer].concat(active(state && state.blocks && state.blocks.group && state.blocks.group.items).map(function (g) { return g.employerName; })).map(function (x) { return norm(x || ''); }).filter(function (x) { return x.length > 2; });
    return emp.some(function (e) { var q = norm(p); return q.indexOf(e) >= 0 || e.indexOf(q) >= 0; });
  }
  function retirementFunds(state) {
    var out = [];
    shownInvestments(state).forEach(function (i) {
      if (!isRA(i)) return;
      var vs = i.valueSource || null;
      out.push({ item: i, block: 'investments', type: /preserv/i.test(String(i.product || '')) ? 'Preservation' : 'RA', provider: i.provider || '', product: i.product || 'Retirement annuity', policyNo: i.policyNo || '', astuteNo: i.astuteNo || '', startDate: i.startDate || null,
        value: i.gross, date: i.valueDate || (vs && vs.date) || null, source: vs, employee: employerPaid(state, i) ? 'N/A' : i.monthly, employer: employerPaid(state, i) ? (isNum(i.monthly) ? i.monthly : null) : 'N/A', employerFrom: employerPaid(state, i) ? 'premium payer: ' + sv(i.premiumPayer) : '', increase: i.aci, rate: i.returnRate, basis: i.returnBasis || '', wr: !!i.wr });
    });
    groupItems(state).forEach(function (g) {
      if (!FUND_KINDS[g.kind] || notActive(state, g)) return;
      var vs = g.valueSource || (g.statementDate ? { kind: 'group', date: g.statementDate } : null);
      var fk = /preserv/i.test(String(g.provider || '') + ' ' + String(g.product || '')) && FUND_KINDS.preservation ? 'preservation' : g.kind;          /* Studio 3.10.17 (i): a "Preserver Provident Fund" / "Preservation" name is a preservation fund, never Pension */
      out.push({ item: g, block: 'group', type: FUND_KINDS[fk], provider: g.provider || '', product: g.product || (FUND_KINDS[fk] + ' fund'), policyNo: g.policyNo || g.memberNo || '', astuteNo: g.astuteNo || '', startDate: g.startDate || null,
        value: g.value, date: (vs && vs.date) || g.statementDate || null, source: vs, administrator: g.administrator || '', employee: isNum(g.employee) ? g.employee : (isNum(g.contribTotal) && g.contribTotal > 0 ? g.contribTotal : null), employeeFrom: !isNum(g.employee) && isNum(g.contribTotal) && g.contribTotal > 0 ? 'Fact Find' : '', employer: isNum(g.employer) ? g.employer : null, words: g.contribWords || '', rate: g.returnRate, basis: g.returnBasis || '', wr: false, employerFund: true });          /* Studio 3.8 (3.7.1 a): the Fact Find's ONE contribution figure shows as the employee contribution, labelled Fact Find; POI needed stays for the missing employer split */
    });
    return out;
  }
  function fundTotals(state) {
    var v = 0, ee = 0, er = 0, poi = false, list = retirementFunds(state), nv = 0, nee = 0, ner = 0, erNA = 0;
    list.forEach(function (f) { if (isNum(f.value)) { v = r2(v + f.value); nv++; } if (isNum(f.employee)) { ee = r2(ee + f.employee); nee++; } else if (f.employerFund) poi = true; if (isNum(f.employer)) { er = r2(er + f.employer); ner++; } else if (f.employer === 'N/A') erNA++; else if (f.employerFund) poi = true; });
    return { value: v, employee: ee, employer: er, poiNeeded: poi, count: list.length, nValue: nv, nEmployee: nee, nEmployer: ner, employerNA: erNA };
  }
  /* Studio 3.10.17 (e, Paul's rule D3: a value or total that is not on file is "N/A" or "Not on file", never R0.00; an RA with no value showed a Total of R0.00 and an employer total of R0.00 p.m.): the totals as they are SHOWN on
     the Studio, the PDF and the Presentation. A figure added up from at least one fund is a figure; none: "Not on file" (POI needed where a payslip is missing, as before); an employer total of funds that all have no employer
     (RAs): "N/A". The numbers themselves (fundTotals) are unchanged for the shortfall. */
  var NOT_ON_FILE = 'Not on file';
  /* Studio 3.10.25 (item 1, WR Skills Fixes 1, Paul's GO 12/12 17:26): an investment's, RA's or fund's number is the one its policy folder's name or the provider's own statement gives; Astute's "Account Number" (astuteNo) only when
     neither gives one, then shown small as "Astute account <n>". Returns { text, astute } ('' when there is none). */
  /* Studio 3.10.25 (item 3, WR Skills Fixes 1): the will and the legacy plan of ONE provider are ONE row "Will & legacy protection plan"; its Plan / detail cell keeps a separator between every part (it ran "start 01/02/2021Legacy plan"). */
  var WILL_LEGACY = 'Will & legacy protection plan';
  /* Studio 3.10.36 (C4, the Fix Skills chat's sweep: Capital Legacy shown as TWO rows on 6 clients): the Will and the legacy plan are ONE row "Will & legacy protection plan" when the legacy plan holds something and the Will is
     empty, or either names no provider, or both name the same provider, or both are Capital Legacy (a 'PN' number, 'CL', 'Capital Legacy' in any wording) */
  function willLegacySame(will, leg) {
    var holds = function (it) { return !!it && (['company', 'product', 'policyNo'].some(function (k) { return String(it[k] == null ? '' : it[k]).trim() !== ''; }) || isNum(it.premium)); };
    if (!will || !holds(leg)) return false; if (!holds(will)) return true;
    var wc = norm(tradeName(will.company) || will.company || ''), lc = norm(tradeName(leg.company) || leg.company || ''); if (!wc || !lc || wc === lc) return true;
    var cl = function (it) { return /capital\s*legacy|(^|[^a-z])cl([^a-z]|$)/i.test(String(it.company || '') + ' ' + String(it.product || '')) || /^\s*pn\s*\d/i.test(String(it.policyNo || '')); };
    return cl(will) && cl(leg);
  }
  function willPlan(it, w, sep) {
    sep = sep || ' \u00b7 '; it = it || {};
    return [it.product, it.policyNo, it.startDate ? 'start ' + it.startDate : '', w ? ('Legacy plan ' + [w.product, w.policyNo].filter(Boolean).join(' ')).trim() : ''].map(function (x) { return String(x == null ? '' : x).trim(); }).filter(function (x) { return x && x !== 'Legacy plan'; }).join(sep);
  }
  /* Studio 3.10.25 (item 3): an EMPTY second will (or legacy plan) item of the SAME provider (or with no provider) is merged into the one that holds the figures on opening: every box it has that the other lacks is copied, then it is
     marked removed (never deleted). Returns how many it merged. */
  function settleOther(state) {
    var B = (state && state.blocks && state.blocks.other && state.blocks.other.items) || [], n = 0, filled = function (x) { return ['company', 'product', 'policyNo', 'startDate'].filter(function (k) { return String(x[k] == null ? '' : x[k]).trim() !== ''; }).length + (isNum(x.premium) ? 1 : 0) + (x.plan ? 1 : 0); };
    ['will', 'legacy'].forEach(function (key) {
      var list = active(B).filter(function (x) { return x.key === key; }); if (list.length < 2) return;
      list.sort(function (a, b) { return filled(b) - filled(a); });
      var keep = list[0], co = norm(tradeName(keep.company) || keep.company || '');
      list.slice(1).forEach(function (x) {
        var xc = norm(tradeName(x.company) || x.company || ''); if (xc && co && xc !== co) return;
        if (filled(x) > 2) return;          // a second plan with its own figures is not an empty copy
        Object.keys(x).forEach(function (k) { if (['id', 'key', 'removed', 'st', 'by', 'src'].indexOf(k) >= 0) return; var v = keep[k]; if ((v === undefined || v === null || v === '') && x[k] !== undefined && x[k] !== null && x[k] !== '') keep[k] = x[k]; });
        x.removed = true; n++;
      });
    });
    return n;
  }
  /* Studio 3.10.25 (item 5, WR Skills Fixes 1): the start of this review (the meeting, the Fact Find or the overview date, the earliest), as yyyymmdd; 0 when none is known. */
  function reviewStart(state) {
    var h = (state && state.header) || {}, f = state && state.factFind && state.factFind.facts && state.factFind.facts.header, ks = [h.meetingDate, f && f.date, h.overviewDate].map(function (x) { var d = schema.parseDMY(x); return d ? d.y * 10000 + d.m * 100 + d.d : 0; }).filter(Boolean);
    return ks.length ? Math.min.apply(null, ks) : 0;
  }
  /* A file name's own date (dd.mm.yy, dd.mm.yyyy) or its year folder, as yyyymmdd (a year alone: its 31 December); 0 when none. */
  function fileDateKey(name, rel) {
    var m = /\b(\d{1,2})[.\-](\d{1,2})[.\-](\d{2}|\d{4})\b/.exec(String(name || '')); if (m) { var y = +m[3]; if (y < 100) y += 2000; return y * 10000 + +m[2] * 100 + +m[1]; }
    var ys = (rel || []).map(String).filter(function (x) { return /^(19|20)\d{2}\b/.test(x.trim()); }); return ys.length ? +ys[ys.length - 1].trim().slice(0, 4) * 10000 + 1231 : 0;
  }
  /* Studio 3.10.25 (item 5): a counter offer whose letter (or COL quote) is dated BEFORE this review belongs to the policy's start (history): it is never tied to a quote of this review. */
  function counterOld(state, c) {
    if (!c || !c.counterOf) return false;
    var start = reviewStart(state); if (!start) return false;
    var off = c.offer || {}, ks = [fileDateKey(String(off.letter || '').replace(/^.*[\\\/]/, '')), (function () { var d = schema.parseDMY(c.date || ''); return d ? d.y * 10000 + d.m * 100 + d.d : 0; })(), (function () { var d = schema.parseDMY(off.expires || ''); return d ? d.y * 10000 + d.m * 100 + d.d : 0; })()].filter(Boolean);
    return ks.length > 0 && ks.every(function (k) { return k < start; });
  }
  function numShown(x) {
    var k = function (v) { return String(v == null ? '' : v).replace(/[^0-9a-z]/gi, '').toLowerCase().replace(/^0+/, ''); }, pn = String((x && x.policyNo) || '').trim(), an = String((x && x.astuteNo) || '').trim();
    if (an && (!pn || k(pn) === k(an))) return { text: 'Astute account ' + an, astute: true };
    return { text: pn, astute: false };
  }
  function invShow(pi) { pi = pi || {}; return { gross: pi.nGross ? pi.gross : NOT_ON_FILE, monthly: pi.nMonthly ? pi.monthly : NOT_ON_FILE }; }          // 3.10.17 (e): the investments' Total row likewise
  /* Studio 3.10.17 (g, WR Skills Fixes 1: the classic overview's second reference for a debt instalment read a COVER amount, "R1,350,092.00" or "R68,398.00" against a Fact Find instalment of a few thousand): a figure is a
     monthly instalment only when it is not a lump sum. It is a lump sum when it equals a cover amount of the policy or quote (any line's lump, within R1), the debt row's own amount the overview prints, or the debt's balance
     in the Fact Find, or when it is a fifth or more of this line's own lump sum (no instalment is that large). */
  function lumpLike(v, l, owner, extra) {
    if (!isNum(v) || v <= 0) return false;
    var lumps = [].concat(extra || []);
    (owner && Array.isArray(owner.lines) ? owner.lines : l ? [l] : []).forEach(function (x) { ['life', 'sev', 'lsd'].forEach(function (p) { var c = x && x[p]; if (c && typeof c === 'object' && isNum(c.lump) && c.lump > 0) lumps.push(c.lump); }); });
    if (lumps.some(function (a) { return isNum(a) && a > 0 && Math.abs(a - v) < 1; })) return true;
    var own = l ? ['life', 'lsd'].map(function (p) { var c = l[p]; return c && typeof c === 'object' && isNum(c.lump) ? c.lump : 0; }).reduce(function (a, b) { return Math.max(a, b); }, 0) : 0;
    return own > 0 && v >= own * 0.2;
  }
  /* Studio 3.10.17 (h, the Fix Skills chat, Paul's GO 13:23): CREDIT LIFE is a risk policy, never an investment or a fund. Its names and its own words. */
  var CREDIT_LIFE = /credit[\s_-]*life|debt[\s_-]*protection|loan[\s_-]*protection|balance[\s_-]*protection|account[\s_-]*protection|outstanding\s+balance\s+of\s+the\s+credit\s+agreement/i;
  function isCreditLife(x) { if (!x) return false; if (x.creditLife === true) return true; return CREDIT_LIFE.test([x.product, x.docKind, x.kind, x.plan, x.name, x.label, x.provider, x.insurer, x.covers].filter(function (v) { return typeof v === 'string'; }).join(' ')); }
  /* the premium as the document prints it: a rand figure, else (credit life) the rate per R1000 as printed, never a worked-out figure */
  function premWord(it) { return it && !isNum(it.premium) && typeof it.premiumRate === 'string' && it.premiumRate.trim() ? it.premiumRate.trim() : ''; }
  function fundShow(tt) {
    tt = tt || {};
    return { value: tt.nValue ? tt.value : NOT_ON_FILE, employee: tt.nEmployee ? tt.employee : (tt.poiNeeded ? null : NOT_ON_FILE), employer: tt.nEmployer ? tt.employer : tt.count && tt.employerNA === tt.count ? 'N/A' : (tt.poiNeeded ? null : NOT_ON_FILE) };
  }
  /* "Personal investments": the discretionary investments (Studio 3.0: an RA is a retirement fund now), the gross values and the monthly contributions. */
  function personalInvestments(state) {
    var g = 0, m = 0, p = 0, list = discretionary(state), ng = 0, nm = 0;
    list.forEach(function (i) { if (isNum(i.gross)) { g = r2(g + i.gross); ng++; } if (isNum(i.monthly)) { m = r2(m + i.monthly); nm++; } if (isNum(i.penalty)) p = r2(p + i.penalty); });
    return { gross: g, monthly: m, penalty: p, net: r2(g - p), count: list.length, nGross: ng, nMonthly: nm };
  }
  /* The FNA the shortfall is worked from (spec 7.6): this review's FNA when there is one (a servicing FNA counts as this year's FNA), the newest of them; otherwise the LAST FNA (Background, from an earlier year). Never a counter offer. */
  /* The quotes of THIS review in a block (spec 6 and 9): the last FNA of an earlier year (Background) is shown only on Needs & shortfall, never as a change or a quote of this review. */
  function reviewQuotes(state, blockId) { if (blockId === 'fna' || blockId === 'svFna') return [];          /* Studio 3.8 (Paul, item 9): an FNA, servicing or new business, is shown ONLY under Needs & shortfall */ var fs = fnaShown(state); return mainQuotes(state, blockId).filter(function (q) { return !(fs && fs.last && fs.quote === q); }); }
  /* Studio 3.9.1 (Paul 15:16: "a very important point"): every policy and every quote shows its rates in RED beside its number: as the document prints them, else the Fact Find's smoker answer (marked as from the Fact Find), else nothing
     (an amber check). Returns { text: 'Non-smoker rates' | 'Smoker rates', from: 'doc' | 'ff', label } or null. The Presentation lost the rates from its quote heading in Studio 3.0 (they went to a grey detail line); policies never had them. */
  function normRates(v) { var t = String(v == null ? '' : v).trim(); if (!t) return ''; return /non[\s-]*smok/i.test(t) ? 'Non-smoker rates' : /smok/i.test(t) ? 'Smoker rates' : t; }
  /* a policy or quote a document filled (a schedule, a quote, Astute): only then can its smoker status be "not on the document" */
  function readFromDoc(x) { return !!x && (x.by === 'page' || x.by === 'skill' || !!(x.src && x.src.file)) && x.st !== 'ff' && x.st !== 'empty'; }
  /* Studio 3.9.3 (Paul 05/12, item 2): the POLICY SCHEDULE first (each policy its own), then the quote (a quote that prints none takes the schedule of the policy it is on; a new quote the schedules of the client's
     policies when they all agree), the Fact Find's smoker answer ONLY when no document prints it. The label is ALWAYS just "Non-smoker rates" / "Smoker rates": no source wording anywhere (from: 'doc' | 'policy' | 'ff' stays
     for the checks). A schedule and the Fact Find that disagree are an amber check on the Studio screen only (ratesClash). */
  /* Studio 3.9.3 (Paul 05/12, item 1): the rows of "Compared with what you have now" name what they are: a servicing quote's "What you have now (BrightRock 702…)" and every quote's "This quote (CP …)"; the same on the screen, the PDF and the Presentation. */
  function compareLabels(state, q) {
    var pol = q && isServicing(q) ? servicingPolicy(state, q) : null, n = String(q && q.number != null ? q.number : '').trim();
    return { now: 'What you have now' + (pol ? ' (' + policyRef(pol) + ')' : ''), quote: 'This quote' + (n ? ' (' + cpRef(q) + ')' : '') };
  }
  function ffSmoker(state) { var h = state && state.factFind && state.factFind.facts && state.factFind.facts.header; return normRates(h && h.smoker); }
  function policyRates(state, x) {
    if (!state || !x || !KIND_LABEL[x.kind]) return '';          // only a quote takes a schedule's rates
    var pol = isServicing(x) ? servicingPolicy(state, x) : null, d = pol && normRates(pol.rates); if (d) return d;
    if (isServicing(x)) return '';
    var all = policies(state).map(function (e) { return normRates(e.item.rates); }).filter(Boolean);
    return all.length && all.every(function (v) { return v === all[0]; }) ? all[0] : '';
  }
  function ratesOf(state, x) {
    if (!x) return null;
    var d = normRates(x.rates); if (d) return { text: d, from: 'doc', label: d };
    var p = policyRates(state, x); if (p) return { text: p, from: 'policy', label: p };
    var t = ffSmoker(state);
    return t ? { text: t, from: 'ff', label: t } : null;
  }
  /* the schedules that print rates which the Fact Find's smoker answer contradicts: [{ item, doc, ff }] (Studio screen only) */
  function ratesClash(state) {
    var ff = ffSmoker(state); if (!ff) return [];
    return policies(state).map(function (e) { return { item: e.item, doc: normRates(e.item.rates), ff: ff }; }).filter(function (c) { return c.doc && /smoker rates$/i.test(c.doc) && c.doc !== ff; });
  }
  /* Studio 4.0 (Paul's GO 04/12 14:50, corrected 14:54): the Application button. ONLY a NEW quote has one: a new business FNA, shortfall, reduced or comparative quote (another insurer's too) opens the Risk Application, a proposed
     investment (RA, tax-free, living annuity, endowment, unit trusts, transfer) opens the Investment Application; pending a decision or accepted; never a SERVICING quote (the existing policy is serviced, no application), never one not
     accepted, declined, superseded or in History. Returns 'risk', 'invest' or null. */
  function appFor(state, x) {
    if (!x || x.removed) return null;
    if (x.type !== undefined && x.kind === undefined) return x.provider || x.monthly != null || x.lump != null || x.quote ? 'invest' : null;          // a proposed investment
    if (isServicing(x) || schema.NB_KINDS.indexOf(x.kind) < 0) return null;
    var root = x.counterOf ? parentOf(state, x) : x;
    if (dead(x) || (x.status !== 'pending' && x.status !== 'accepted')) return null;
    var rl = root && quoteRole(state, root).role; if (rl === 'history' || rl === 'background') return null;          // History, or an FNA of an earlier review shown for reference: nothing to apply for
    if (shownQuotes(state, schema.blockOfQuote[x.kind]).indexOf(root || x) < 0) return null;          // superseded (an older FNA of the same kind) or hidden
    return 'risk';
  }
  /* what the Application button hands to the form that opens: the quote's own details (the client comes from the Fact Find as always) */
  function appQuote(state, x) {
    var app = appFor(state, x); if (!app) return null;
    if (app === 'invest') {
      var amt = x.contribution === 'lump' ? x.lump : x.monthly, kind = /transfer/i.test(x.type || '') ? 'transfer' : x.contribution;
      return { app: app, insurer: x.provider || '', number: x.quote || '', name: [tradeName(x.provider) || x.provider, x.type, 'quote', x.quote].filter(Boolean).join(' ') + (x.date ? ', ' + x.date : ''), product: x.type || '', contribution: kind || '', amount: isNum(amt) ? amt : null, startDate: x.startDate || '' };
    }
    return { app: app, insurer: x.insurer || '', number: x.number || '', name: [tradeName(x.insurer) || x.insurer, kindLabel(x), cpRef(x)].filter(Boolean).join(' ') + (x.date ? ', ' + x.date : ''), premium: isNum(x.premium) ? x.premium : null, startDate: x.startDate || '' };
  }
  /* Studio 3.9 (Paul's choice A, 04/12 14:25): the menu line of Needs & shortfall (now at the top of This review) says which FNA is used: "2026 FNA", "No 2026 FNA - using the 2025 FNA (dd/mm/yyyy)" (the FNA's own date), or "No FNA on file" */
  function needsLabel(state) {
    var fs = fnaShown(state), y = schema.reviewYear(state); if (!fs) return 'No FNA on file';
    var d = schema.parseDMY(fs.quote.date);
    return fs.last ? 'No ' + y + ' FNA - using the ' + (d ? d.y + ' FNA (' + fs.quote.date + ')' : 'last FNA') : (d ? d.y : y) + ' FNA';
  }
  function fnaShown(state) {
    var c = mainQuotes(state, 'fna').concat(mainQuotes(state, 'svFna')).filter(function (q) { return !q.counterOf; }), ry = +schema.reviewYear(state);
    var thisYear = c.filter(function (q) { var d = schema.parseDMY(q.date); return quoteRole(state, q).role !== 'background' && (!d || d.y >= startYear(state)); }).sort(function (a, b) { return quoteKey(b) - quoteKey(a); });
    if (thisYear.length) return { quote: thisYear[0], last: false, year: ry };
    var bg = c.filter(function (q) { return quoteRole(state, q).role === 'background'; }).sort(function (a, b) { return quoteKey(b) - quoteKey(a); })[0] || c.sort(function (a, b) { return quoteKey(b) - quoteKey(a); })[0];
    return bg ? { quote: bg, last: true, year: ry } : null;
  }
  /* Needs & shortfall (spec 7.6, Paul 01/12/2026): the need (the FNA shown) less what the client already has, per pillar. Current cover = group benefits + investments + retirement funds (RAs, provident, pension and preservation
     funds); the client's personal risk policies are NEVER counted (they are what we review or replace). Paul's answer (b): the investment and retirement fund VALUES reduce LIFE COVER only; group severe illness, lump sum disability
     and income disability reduce their own pillars. Never below nothing. */
  function shortfall(state) {
    var fs = fnaShown(state), f = fs && fs.quote, g = groupTotals(state), pi = personalInvestments(state), rf = fundTotals(state);
    if (!f) return { has: false, fna: null, group: g, pi: pi, rf: rf, short: null, last: false };
    var t = shownTotals(f), floor = function (n) { return Math.max(0, r2(n)); };
    var fna = { life: t.life.lump, sev: t.sev.lump, lsd: t.lsd.lump, ip: t.ip.monthly };
    return { has: true, quote: f, last: fs.last, fna: fna, group: g, pi: pi, rf: rf, cover: { life: r2(g.life + pi.gross + rf.value), sev: g.sev, lsd: g.lsd, ip: g.ip },
      short: { life: floor(fna.life - (g.life + pi.gross + rf.value)), sev: floor(fna.sev - g.sev), lsd: floor(fna.lsd - g.lsd), ip: floor(fna.ip - g.ip) } };
  }
  /* The totals a table shows: Studio 3.3 (item 1, Paul 02/12/2026): ALWAYS the lines of each column added up (income portions and instalments included, a figure filled from an old document too); a document's printed total
     never replaces the sum: it only feeds the amber check "the schedule prints X; the lines add up to Y" (ov-check.js). */
  function shownTotals(x) { return totals(x); }
  /* Studio 3.3 (item 4): the change moment pay-out block exactly as the guide's own summary block: its rows in its order with its wording, Today, Projected value at your change moment date, each row's Pay-out date as the
     guide prints it (a row that prints none shows none: never invented, never carried from another row), and the guide's own lines (values as at, activation date, yearly growth rate). The Studio, PDF and Presentation all draw this. */
  var CMP_LBL = { total: 'Total for all your needs', retirement: 'Your retirement needs', childcare: 'Your childcare needs' };
  /* Studio 3.5 (Paul 14:47, the real guide's page 2 Summary): amounts as the guide prints them (R77,992: whole rands stay whole, no cents added) */
  function cmpAmt(v) { if (!isNum(v)) return ''; return Math.round(v) === v ? 'R' + String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : fmtR(v); }
  function cmpHeading(state) { var h = (state && state.header) || {}, who = ((h.fname || '') + ' ' + (h.sname || '')).trim(); return 'Value of your change moment pay-out' + (who ? ' - ' + who : ''); }
  /* which documents carry the block: every BrightRock quote with a household (retirement) need, and a current BrightRock policy */
  function cmpApplies(x) { return !!(x && !x.removed && /bright/i.test(String(x.insurer || '')) && (!x.kind || activeLines(x).some(function (l) { return l.type === 'household'; }))); }
  /* Studio 3.5.1 (Paul 16:23): does this policy or quote have a change moment pay-out? The document's own statement (cmpStatus, read with the schedule or quote), else the guide (no rows and BrightRock's reason = none). A missing guide never says "does not have". */
  function cmpNone(x) { return !!x && (x.cmpStatus === 'none' || !!(x.cmp && !(x.cmp.rows && x.cmp.rows.length) && x.cmp.reason)); }
  function cmpNoneLine(x) { var r = (x && (x.cmpReason || (x.cmp && x.cmp.reason))) || ''; return 'This ' + (x && x.kind ? 'quote' : 'policy') + ' does not have a change moment pay-out' + (r ? ': ' + String(r).replace(/\.$/, '') + '.' : '.'); }
  function cmpMissing(x) { var cp = String((x.kind ? x.number : x.quoteNo) || '').trim(), w = x.kind ? 'quote' : 'policy', ref = cp ? 'CP ' + cp : x.policyNo ? 'policy ' + x.policyNo : 'no CP number';
    return x.cmpStatus === 'has' ? 'The ' + (x.kind ? 'quote' : 'schedule') + ' says this ' + w + ' has a change moment pay-out, but its guide is not on file (' + ref + ')' : 'No change moment pay-out guide on file, and the ' + (x.kind ? 'quote does not say whether it' : 'schedule does not say whether this policy') + ' has one (' + ref + ')'; }
  /* Studio 3.5.1 (Paul 16:19): a pay-out block read from a guide before the guide's other figures were read (a file saved by an older version) lacks them: it is read again from its guide on Load */
  function cmpStale(m) { if (!m || !(m.rows && m.rows.length)) return false; return ['generated', 'asAt', 'activationText', 'monthlyBegin', 'retirementAge'].some(function (k) { return m[k] == null || m[k] === ''; }) || !(m.projGrowth && m.projGrowth.length); }
  function cmpBlock(m) {
    if (!m) return null;
    var rows = (m.rows || []).map(function (r) {
      var lab = r.label ? String(r.label) : r.key === 'child' ? ((r.name || '') + ' ' + (r.sname || '')).trim() : (CMP_LBL[r.key] || r.key);
      var pay = r.payoutText ? String(r.payoutText) : (r.payoutDate || '');
      return { key: r.key, label: lab, today: r.today, projected: r.projected, payout: pay };
    });
    var lines = [];
    if (m.generated) lines.push('Date this document was generated ' + m.generated);
    if (m.asAt) lines.push('Pay-out values and projections as at ' + m.asAt);
    if (m.activationText || m.activationDate) lines.push('Date your change moment pay-out will be activated ' + (m.activationText || m.activationDate));
    if (m.growthText) lines.push(String(m.growthText)); else if (m.growth) lines.push('Your current pay-out amount will grow by ' + m.growth + ' at each policy anniversary');
    if (m.retirementAge) lines.push('Retirement age ' + m.retirementAge);          // Studio 3.5 (Paul 15:37)
    /* the monthly payments after the pay-out date: only what the guide prints (the number of years is read off its own two dates) */
    var first = isNum(m.firstMonthly) ? m.firstMonthly : (m.projMonthly && m.projMonthly[0] && m.projMonthly[0].amount), yrs = null, pb = /(\d{4})$/.exec(m.monthlyBegin || ''), pe = /(\d{4})$/.exec(m.monthlyEnd || '');
    if (pb && pe) yrs = +pe[1] - +pb[1];
    var monthly = (m.monthlyBegin || isNum(first) || m.monthlyIncrease || m.monthlyEnd) ? [['Monthly payments begin', m.monthlyBegin || ''], ['First monthly payment', isNum(first) ? cmpAmt(first) : ''], ['Yearly increase of the monthly payment', m.monthlyIncrease || ''], ['Monthly payments end' + (yrs ? ' (' + yrs + ' years)' : ''), m.monthlyEnd || '']] : [];
    var proj = { growth: m.projGrowth || [], monthly: m.projMonthly || [], child: (m.projChild || []).filter(function (c) { return c && c.rows && c.rows.length; }) };
    return { rows: rows, lines: lines, monthly: monthly, proj: proj, hasProj: !!(proj.growth.length || proj.monthly.length || proj.child.length) };
  }
  /* ---------- Studio 3.2 (item 10, Paul 02/12/2026 09:42): the BrightRock income balance rule ----------
     On the INITIAL BrightRock FNA quote (kind fna or svfna, never a counter offer) and on a current BrightRock policy schedule, the Total income protected under life cover, lump sum disability and income protector must be
     exactly equal: the quote protects the client's net income, and the income protector total IS the net income. Any later quote (servicing change, reduced, shortfall, comparative) may differ and is never judged. The rule only
     flags: it never works out a missing figure. A death-related income portion that is nowhere shows "No information available" (life cover only: lump sum disability has no whole of life income portion). */
  var NO_INFO = 'Not available';          /* Studio 3.8 (Paul, item 6): the words when no source on file has the figure */
  /* Studio 3.5 (Paul 14:47): a missing figure is taken ONLY from the client's NEWEST overview (never an older one, never an old Fact Find). The rank of an overview is its date, else the year of its folder or name;
     an older file's pick lists (oldv) are dropped when it opens (the figure shown keeps ONE source, `oldsrc`, which only the Checks panel names). */
  function oldDkey(d) { var x = schema.parseDMY(d || ''); return x ? x.y * 10000 + x.m * 100 + x.d : 0; }
  function overviewRank(name, date, dir) {
    var k = oldDkey(date); if (k) return k;
    var ys = (String(name || '') + ' ' + String(dir || '')).match(/\b(19|20)\d{2}\b/g); if (ys) return Math.max.apply(null, ys.map(Number)) * 10000;
    var m = /(\d{2})[.\-](\d{2})[.\-](\d{2})\b/.exec(String(name || '')); return m ? (2000 + +m[3]) * 10000 + +m[2] * 100 + +m[1] : 0;
  }
  function oldRank(file, date) { return oldDkey(date); }
  function oldWord() { return 'the overview'; }
  function settleOldv(l) {
    if (!l || !l.oldv) return;
    Object.keys(l.oldv).forEach(function (key) { var list = l.oldv[key]; if (!Array.isArray(list) || !list.length) return; var top = list.slice().sort(function (a, b) { return oldDkey(b.date) - oldDkey(a.date); })[0]; l.oldsrc = l.oldsrc || {}; if (!l.oldsrc[key]) l.oldsrc[key] = { file: String(top.file || ''), date: top.date || '' }; });
    delete l.oldv;
  }
  function blank(v) { return v === null || v === undefined || v === '' || v === 'Not found' || v === NOT_ON_DOC; }
  function balanceApplies(x) {
    if (!x || x.removed || !/bright/i.test(String(x.insurer || ''))) return false;
    return !!x.kind && (x.kind === 'fna' || x.kind === 'svfna') && !x.counterOf;          /* Studio 3.5 (Paul): ONLY the initial BrightRock FNA; a current policy schedule is never judged (its protected income legitimately differs from pillar to pillar) */
  }
  function noInfoApplies(x) { return !!(x && !x.removed && Array.isArray(x.lines) && /bright/i.test(String(x.insurer || ''))); }          /* Studio 3.5 (Paul 14:47): every BrightRock policy and quote: a figure neither the document nor the newest overview gives reads No information available, in plain amber */
  /* the cells the newest overview may fill (a debt's monthly instalment, the death-related income portion), when no document gave them */
  function noInfo(owner, l, pid, k) {
    if (!l || k !== 'monthly' || !noInfoApplies(owner)) return false;
    var zeroBeside = function (p) { var c = l[p]; return c && typeof c === 'object' && c.monthly === 0 && isNum(c.lump) && c.lump > 0 && !(l.oldsrc && l.oldsrc[p + '.monthly']) && !(l.via && l.via[p + '.monthly']) && !(l.st === 'confirmed' && l.by === 'person'); };          /* Studio 3.8 (Paul, item 6): R0 beside a lump sum is not a figure the quote gave: Not available until a source gives it */
    if (l.type === 'death') return !!owner.kind && pid === 'life' && (blank(lineVal(l, 'life', 'monthly')) || zeroBeside('life'));          /* Studio 3.8.1: on a quote only; a current policy's missing income portion is N/A */
    if (l.type === 'debt') return (pid === 'life' || pid === 'lsd') && (blank(lineVal(l, pid, 'monthly')) || zeroBeside(pid));          /* Studio 3.10.32 (item 8): a schedule that prints only the lump sum: never R0 */
    return false;
  }
  function incomeBalance(x) {
    if (!balanceApplies(x)) return null;
    var lines = activeLines(x).filter(function (l) { return l.type === 'household' || l.type === 'child' || l.type === 'debt' || l.type === 'death'; });
    if (!lines.length) return null;
    var t = shownTotals(x), tot = { life: r2(t.life.monthly || 0), lsd: r2(t.lsd.monthly || 0), ip: r2(t.ip.monthly || 0) };
    var name = function (l) { var tp = schema.lineTypesById[l.type] || {}; return l.type === 'debt' ? (l.debt || l.bank || 'a debt') : l.type === 'child' ? 'child care ' + ((l.name || '') + ' ' + (l.sname || '')).trim() : (tp.l || l.type).toLowerCase(); };
    var behind = { life: [], lsd: [], ip: [] }, missing = [];
    lines.forEach(function (l) {
      [['life', 'monthly'], ['lsd', 'monthly'], ['ip', 'monthly']].forEach(function (pk) {
        var v = lineVal(l, pk[0], 'monthly'); if (isNum(v) && v !== 0) behind[pk[0]].push(name(l) + ' ' + fmtR(v));
      });
      if (l.type === 'debt' && (blank(lineVal(l, 'life', 'monthly')) || blank(lineVal(l, 'lsd', 'monthly')))) missing.push({ line: l.id, pillars: ['life', 'lsd'], text: 'the monthly instalment of ' + name(l) });
      if (l.type === 'death' && blank(lineVal(l, 'life', 'monthly'))) missing.push({ line: l.id, pillars: ['life'], text: 'the death-related income portion' });
      if (l.type === 'household' && blank(lineVal(l, 'lsd', 'monthly'))) missing.push({ line: l.id, pillars: ['lsd'], text: 'the household income portion under lump sum disability' });
      if (l.type === 'household' && blank(lineVal(l, 'ip', 'monthly'))) missing.push({ line: l.id, pillars: ['ip'], text: 'the household income protector' });
      if (l.type === 'child' && blank(lineVal(l, 'life', 'monthly'))) missing.push({ line: l.id, pillars: ['life'], text: 'the income portion of ' + name(l) });
    });
    var eq = function (a, b) { return Math.abs(a - b) < 0.005; }, ok = eq(tot.life, tot.ip) && eq(tot.lsd, tot.ip);
    var red = { life: !ok && (!eq(tot.life, tot.ip) || !tot.ip), lsd: !ok && (!eq(tot.lsd, tot.ip) || !tot.ip), ip: !ok && !tot.ip };
    return { ok: ok, totals: tot, red: red, behind: behind, missing: missing, printed: !!(x.balCheck && x.balCheck.printed), sentence: ok ? '' : balanceSentence(x, missing, tot) };
  }
  /* Studio 3.10.7 (the Fix Skills chat, Paul 09:54, a real BrightRock FNA R1 apart): "Does not balance: information is missing" is said ONLY when a figure is really missing (and names it). Otherwise docs.balanceFix has checked
     every figure against the quote's own text layer: a misread figure is corrected there (and the FNA balances); when the quote itself prints figures that do not balance (x.balCheck.printed) that is said, with the three totals. */
  /* ONE place for the order of the rule (Paul 09:57): (a) a DEBT line's instalment against the Fact Find (check.findBalanceMistake does it, before this); (b) an INCOME PORTION line (household, child care, death-related)
     against the quote's OWN text layer: a figure the quote does not print, whose replacement by a figure it does print makes the three totals agree, was read wrong and is corrected (amber, line.fixed[key] = { was, now, from:
     'quote' }); (c) still not balancing: x.balCheck says what was found (the quote prints every figure: printed; a figure it does not print: unprinted). Nothing is sent anywhere. */
  function amountIn(text, v) {
    if (!isNum(v)) return false;
    var whole = Math.floor(Math.round(v * 100) / 100), cents = Math.round((v - whole) * 100), g = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, '#').split('#').join('[ , ]?');
    return new RegExp('(^|[^\\d.,])' + g + (cents ? '[.,]' + (cents < 10 ? '0' : '') + cents : '(?:[.,]00)?') + '(?![\\d]|[.,]\\d)').test(String(text || ''));
  }
  function numbersIn(text) {
    var out = [], re = /(\d{1,3}(?:[ , ]\d{3})+|\d+)(?:[.,](\d{2}))?(?![\d])/g, m;
    while ((m = re.exec(String(text || '')))) { var v = Number(m[1].replace(/[ , ]/g, '') + (m[2] ? '.' + m[2] : '')); if (isNum(v) && v > 0 && out.indexOf(v) < 0) out.push(v); }
    return out;
  }
  /* Studio 3.10.15 (item G3, the Fix Skills chat): an income portion whose source is the BrightRock e-mail or the classic overview (or the Fact Find) is not the quote's: never "not printed on the quote"; its source note says where it came from */
  function otherSrc(l, pid) { var k = pid + '.monthly'; return !!(l && ((l.oldsrc && l.oldsrc[k]) || (l.via && l.via[k]))); }
  function unprintedOf(x, list) { return (Array.isArray(list) ? list : []).filter(function (u) { var l = activeLines(x).filter(function (y) { return y.id === u.line; })[0]; return !!l && !otherSrc(l, u.pillar); }); }
  var INCOME_CELLS = { household: ['life', 'lsd', 'ip'], child: ['life', 'lsd'], death: ['life'] };
  function fixIncomePortions(x, text) {
    var b = incomeBalance(x); if (!b || b.ok) return 0;
    var t = String(text || ''); if (!t.trim()) return 0;
    var nums = numbersIn(t), sols = [], unprinted = [];
    activeLines(x).forEach(function (l) {
      (INCOME_CELLS[l.type] || []).forEach(function (pid) {
        var c = l[pid]; if (!c || typeof c !== 'object' || !isNum(c.monthly) || c.monthly <= 0 || amountIn(t, c.monthly) || otherSrc(l, pid)) return;
        unprinted.push({ l: l, pid: pid, v: c.monthly });
        var was = c.monthly;
        nums.forEach(function (w) { if (Math.abs(w - was) < 0.005 || Math.abs(w - was) > Math.max(1000, was * 0.5)) return; c.monthly = w; var bb = incomeBalance(x); if (bb && bb.ok) sols.push({ l: l, pid: pid, was: was, now: w }); });
        c.monthly = was;
      });
    });
    var ways = sols.filter(function (s, i) { return sols.findIndex(function (o) { return o.l === s.l && o.pid === s.pid && o.now === s.now; }) === i; });
    if (ways.length === 1) {
      var f = ways[0]; f.l[f.pid].monthly = f.now; f.l.fixed = f.l.fixed || {}; f.l.fixed[f.pid + '.monthly'] = { was: f.was, now: f.now, from: 'quote' };
      if (!(f.l.st === 'confirmed' && f.l.by === 'person')) { f.l.st = 'verify'; delete f.l.match; }
      delete x.balCheck; return 1;
    }
    x.balCheck = { printed: !unprinted.length, unprinted: unprinted.map(function (u) { return { line: u.l.id, pillar: u.pid, v: u.v }; }) };
    return 0;
  }
  /* Studio 3.10.7 (Paul 10:36, rule 2): every OTHER BrightRock quote (shortfall, reduced, comparative, any new business quote, every servicing quote) need not balance, but each income portion must be the figure the quote
     prints: one that is not printed is corrected from the ONE printed figure within 1% of it (amber, was / now), else named (x.printCheck). Returns the number corrected. */
  function lineQuoteCheck(x) { return !!(x && !x.removed && x.kind && /bright/i.test(String(x.insurer || '')) && !balanceApplies(x)); }
  function checkPrinted(x, text) {
    if (!lineQuoteCheck(x)) return 0; var t = String(text || ''); if (!t.trim()) return 0;
    var nums = numbersIn(t), n = 0, left = [];
    activeLines(x).forEach(function (l) {
      (INCOME_CELLS[l.type] || []).forEach(function (pid) {
        if (l.type === 'debt') return;          // a debt's instalment is the Fact Find's (checked there)
        var c = l[pid]; if (!c || typeof c !== 'object' || !isNum(c.monthly) || c.monthly <= 0 || amountIn(t, c.monthly) || otherSrc(l, pid)) return;
        var near = nums.filter(function (w, i, a) { return a.indexOf(w) === i && Math.abs(w - c.monthly) >= 0.005 && Math.abs(w - c.monthly) <= Math.max(1, c.monthly * 0.01); });
        if (near.length === 1) { l.fixed = l.fixed || {}; l.fixed[pid + '.monthly'] = { was: c.monthly, now: near[0], from: 'quote' }; c.monthly = near[0]; if (!(l.st === 'confirmed' && l.by === 'person')) { l.st = 'verify'; delete l.match; } n++; }
        else left.push({ line: l.id, pillar: pid, v: c.monthly });
      });
    });
    if (left.length) x.printCheck = left; else delete x.printCheck;
    return n;
  }
  var CELL_WORD = { life: 'life cover', lsd: 'lump sum disability', ip: 'income protector' };
  function behindOf(x) {
    var out = { life: [], lsd: [], ip: [] };
    activeLines(x).filter(function (l) { return l.type === 'household' || l.type === 'child' || l.type === 'debt' || l.type === 'death'; }).forEach(function (l) {
      ['life', 'lsd', 'ip'].forEach(function (p) { var v = lineVal(l, p, 'monthly'); if (isNum(v) && v !== 0) out[p].push(lineName(x, l.id) + ' ' + fmtR2(v)); });
    });
    return out;
  }
  function lineName(x, id) { var l = activeLines(x).filter(function (y) { return y.id === id; })[0]; if (!l) return 'A line'; var tp = schema.lineTypesById[l.type] || {}; var nm = l.type === 'debt' ? (l.debt || 'Debt') : l.type === 'child' ? 'Child care ' + ((l.name || '') + ' ' + (l.sname || '')).trim() : (tp.l || l.type); return nm.charAt(0).toUpperCase() + nm.slice(1); }
  function balanceSentence(x, missing, tot) {
    var three = 'life cover ' + fmtR2(tot.life) + ', lump sum disability ' + fmtR2(tot.lsd) + ', income protector ' + fmtR2(tot.ip);
    var gap = r2(Math.max(tot.life, tot.lsd, tot.ip) - Math.min(tot.life, tot.lsd, tot.ip));
    if (missing.length) return 'Does not balance: ' + missing.map(function (m) { return m.text; }).join('; ') + (missing.length === 1 ? ' is' : ' are') + ' missing (No information available).';          /* Studio 3.10.7 (Paul 09:54, point 5): only a figure really missing, named; never the vague sentence */
    var un = x && x.balCheck ? unprintedOf(x, x.balCheck.unprinted) : [];
    if (un.length) return 'Does not balance: ' + un.map(function (u) { return lineName(x, u.line) + ': the ' + CELL_WORD[u.pillar] + ' income portion ' + fmtR2(u.v) + ' is not printed on the quote'; }).join('; ') + ' (Total income protected is ' + three + ').';
    if (x && x.balCheck && x.balCheck.printed) {          /* the pillar that differs from the other two, and the lines behind it, as the quote prints them */
      var ks = ['life', 'lsd', 'ip'], odd = ks.filter(function (k) { return ks.filter(function (o) { return o !== k && Math.abs(tot[o] - tot[k]) < 0.005; }).length === 0 && ks.filter(function (o) { return o !== k; }).every(function (o, i, a) { return Math.abs(tot[a[0]] - tot[o]) < 0.005; }); })[0];
      var bh = behindOf(x), word = { life: 'life cover', lsd: 'lump sum disability', ip: 'income protector' };
      if (odd) { var rest = ks.filter(function (k) { return k !== odd; }); return 'Does not balance on the quote itself: ' + word[odd] + ' ' + fmtR2(tot[odd]) + ' against ' + fmtR2(tot[rest[0]]) + ' under ' + word[rest[0]] + ' and ' + word[rest[1]] + '; the quote prints these ' + word[odd] + ' lines: ' + (bh[odd].join(' + ') || 'none') + '.'; }
      return 'Does not balance on the quote itself: Total income protected is ' + three + ' (the quote prints these figures).';
    }
    return 'Does not balance: Total income protected is ' + three + ' (' + fmtR2(gap) + ' apart); one figure was probably read wrong: compare the lines with the quote.';
  }
  /* ---------- Studio 3.0: where a figure comes from and which one wins (spec 5.2) ----------
     An item keeps what each source said: ffv (the Fact Find: { date, v: { key: n } }) and docv (the newest document read for it: { date, kind, file, page, v }). For each figure the source with the LATEST date wins; on the same
     date the document wins; a document with no date counts as the newest. A figure a person checked by hand is never replaced (the check still names both). settleSources writes the winners into the item; sourceConflicts lists every
     figure where the loser differs by more than R1 and 1%. */
  function dk(v) { var d = schema.parseDMY(v); return d ? d.y * 10000 + d.m * 100 + d.d : 0; }
  function srcWord(kind) { return kind === 'factfind' ? 'Fact Find' : kind === 'astute' ? 'Astute' : 'Statement'; }
  function winnerOf(item, k) {
    var d = item && item.docv, f = item && item.ffv, dv = d && d.v ? d.v[k] : null, fv = f && f.v ? f.v[k] : null;
    if (!isNum(dv) && !isNum(fv)) return null;
    if (isNum(dv) && dv === 0 && isNum(fv) && fv !== 0) return { from: 'ff', value: fv };          // Studio 3.6 (Fix Skills chat, 3 December): a document's 0 (an Astute R0) is not a value; the Fact Find's figure shows
    if (!isNum(fv)) return { from: 'doc', value: dv };
    if (!isNum(dv)) return { from: 'ff', value: fv };
    var a = dk(d.date), b = dk(f.date), gap = Math.abs(dv - fv), same = gap <= 1 || gap <= Math.max(Math.abs(dv), Math.abs(fv)) * 0.01;
    return !a || a >= b || same ? { from: 'doc', value: dv, other: fv } : { from: 'ff', value: fv, other: dv };          // the two agree: the document is shown as the source (no check either way)
  }
  function settleSources(item, keys, valueKey) {
    if (!item) return 0; var n = 0, locked = item.st === 'confirmed' && item.by === 'person';
    (keys || []).forEach(function (k) {
      var w = winnerOf(item, k); if (!w || locked) return;
      if (item[k] !== w.value) { item[k] = w.value; n++; }
      if (k === valueKey) {
        var s = w.from === 'doc' ? { kind: item.docv.kind || 'schedule', date: item.docv.date || null, file: item.docv.file || '', page: item.docv.page || null } : { kind: 'factfind', date: item.ffv.date || null, file: item.ffv.file || '', page: null };
        if (JSON.stringify(item.valueSource || null) !== JSON.stringify(s)) { item.valueSource = s; n++; }
        if (item.valueDate !== undefined || valueKey === 'gross') item.valueDate = s.date;
      }
    });
    return n;
  }
  function sourceConflicts(item, keys) {
    var out = []; if (!item || !item.docv || !item.ffv) return out;
    if (item.st === 'confirmed' && item.by === 'person') return out;          // Studio 3.0 (Paul 19:52): once Paul has picked or typed the figure, the difference is settled
    (keys || []).forEach(function (k) {
      var dv = item.docv.v && item.docv.v[k], fv = item.ffv.v && item.ffv.v[k]; if (!isNum(dv) || !isNum(fv) || dv === 0) return;
      var gap = Math.abs(dv - fv), big = Math.max(Math.abs(dv), Math.abs(fv)); if (gap <= 1 || gap <= big * 0.01) return;
      var w = winnerOf(item, k), doc = { word: srcWord(item.docv.kind), date: item.docv.date || '', value: dv }, ff = { word: 'Fact Find', date: item.ffv.date || '', value: fv }, win = w.from === 'doc' ? doc : ff, lose = w.from === 'doc' ? ff : doc;
      out.push({ key: k, win: win, lose: lose, text: lose.word + (lose.date ? ' ' + lose.date : '') + ' ' + fmtR(lose.value) + (dk(lose.date) < dk(win.date) || !lose.date ? ' is older than ' : ' differs from ') + win.word + (win.date ? ' ' + win.date : '') + ' ' + fmtR(win.value) + ' - ' + win.word + ' used' });
    });
    return out;
  }
  /* "Compared with what you have now": three rows (what you have now; this quote; the difference) for the lump sums, the income protector (R p.m.) and the monthly premium, for EVERY quote (round 2.4, Paul 30 November 12:47).
     A servicing quote is compared with the ONE policy it is on; a new business quote with all of the client's current personal cover (block 1) and, when its Replacing existing policies question names policies, a fourth row
     "After replacing <those policies>" = what the client has now, less the replaced policies, plus this quote. The screen, the PDF and the Presentation all draw this one result. */
  function compare(state, q) {
    var sv = isServicing(q), pol = sv ? servicingPolicy(state, q) : null, pt = policyTotals(state), qt = totals(q), pick = function (t) { return { life: t.life.lump, sev: t.sev.lump, lsd: t.lsd.lump, ip: t.ip.monthly }; };
    var nowT = sv ? (pol ? totals(pol) : emptyTotals()) : pt.all, nowPrem = sv ? (pol && isNum(pol.premium) ? pol.premium : 0) : pt.premium.all;
    var now = pick(nowT); now.premium = nowPrem;
    var me = pick(qt); me.premium = isNum(q && q.premium) ? q.premium : 0;
    var diff = {}; ['life', 'sev', 'lsd', 'ip', 'premium'].forEach(function (k) { diff[k] = r2(me[k] - now[k]); });
    var after = null;
    if (!sv) {
      var rp = replOf(q), gone = rp.answer === 'yes' && rp.policies.length ? replaceable(state, q).filter(function (e) { return rp.policies.indexOf(e.item.id) >= 0; }) : [];
      if (gone.length) {
        var af = { label: 'After replacing ' + gone.map(function (e) { return policyRef(e.item); }).join(' and ') };
        ['life', 'sev', 'lsd', 'ip', 'premium'].forEach(function (k) { var lost = 0; gone.forEach(function (e) { var v = k === 'premium' ? (isNum(e.item.premium) ? e.item.premium : 0) : pick(totals(e.item))[k]; lost = r2(lost + (isNum(v) ? v : 0)); }); af[k] = r2(now[k] - lost + me[k]); });
        after = af;
      }
    }
    /* Studio 3.5.3 (item 6): an income protector nobody has (no line of the policies, or of the quote, carries one) is N/A in the comparison, never R0. The figures stay numbers (the saved comparison); `view` is what is shown */
    var hasIp = function (items) { return items.some(function (it) { return activeLines(it).some(function (l) { var c = l.ip; return c && typeof c === 'object' && isNum(c.monthly) && c.monthly > 0; }); }); };
    var nowNA = !hasIp(sv ? (pol ? [pol] : []) : policies(state).map(function (e) { return e.item; })), meNA = !hasIp([q || {}]);
    var na = function (r, on) { return on ? Object.assign({}, r, { ip: 'N/A' }) : r; };
    var view = { now: na(now, nowNA), quote: na(me, meNA), diff: na(diff, nowNA && meNA), after: after ? na(after, !isNum(after.ip) || (after.ip === 0 && meNA)) : null };
    ['now', 'quote', 'diff', 'after'].forEach(function (k) { if (view[k]) view[k] = Object.assign({}, view[k]); });          /* Studio 3.10.18: never touch the saved figures */
    /* Studio 3.10.18 (the Fix Skills chat's real-file finding, rule D3): a cover the client does not have now (nothing current carries it) is N/A in the comparison, never R0.00; the same for the quote's own row; a
       difference between two N/A cells is N/A. Every column, not only the income protector. */
    ['life', 'sev', 'lsd', 'ip'].forEach(function (k) {
      var nN = !(isNum(now[k]) && now[k] > 0), qN = !(isNum(me[k]) && me[k] > 0);
      if (nN) view.now[k] = 'N/A'; if (qN) view.quote[k] = 'N/A'; if (nN && qN) view.diff[k] = 'N/A';
      if (view.after && qN && !(isNum(after[k]) && after[k] > 0)) view.after[k] = 'N/A';
    });
    var notes = sv ? [jointPremium(pol, state).note].filter(Boolean) : jointNotes(state);          /* Studio 3.10 (item 2): a joint premium counted in full, said */
    return { notes: notes, now: now, quote: me, diff: diff, nowCount: sv ? (pol ? 1 : 0) : pt.count.all, servicing: sv, policy: pol, after: after, view: view };
  }

  /* ---------- servicing quotes (round 2.0, Paul 25 November) ---------- */
  /* A servicing quote is about ONE current policy of block 1 (q.onPolicy: { id, insurer, number }). The policy is found by its id, else by its policy number. null: none tied, or the policy is gone. */
  function isServicing(q) { return !!q && schema.isServicingKind(q.kind); }
  function servicingPolicy(state, q) {
    var own = ownPolicy(state, q); if (own || !q || !q.counterOf) return own;
    var root = parentOf(state, q); return root && isServicing(root) ? ownPolicy(state, root) : null;          // Studio 3.10.23 (fix 1): a counter offer is on its countered quote's policy
  }
  function ownPolicy(state, q) {
    var o = q && q.onPolicy; if (!o || typeof o !== 'object') return null;
    var all = policies(state), hit = null, k = String(o.number == null ? '' : o.number).replace(/\D/g, '');
    all.forEach(function (e) { if (!hit && o.id && e.item.id === o.id) hit = e.item; });
    if (!hit && k.length >= 5) all.forEach(function (e) { if (!hit && String(e.item.policyNo == null ? '' : e.item.policyNo).replace(/\D/g, '') === k) hit = e.item; });
    if (!hit && k.length >= 5) {          /* Studio 3.10.32 (item 3): a policy number read one digit short (or long, or swapped) still ties its servicing quotes: the ONE policy of that insurer one digit away */
      var ins = norm(tradeName(o.insurer) || o.insurer || ''), near = all.filter(function (e) { var pk = String(e.item.policyNo == null ? '' : e.item.policyNo).replace(/\D/g, ''); return pk.length >= 5 && oneEdit(pk, k) && (!ins || norm(tradeName(e.item.insurer) || e.item.insurer || '') === ins); });
      if (near.length === 1) hit = near[0].item;
    }
    return hit;
  }
  /* Studio 3.10.23 (fix 1): a counter offer is on the policy of the quote it counters (counterOf). Its own onPolicy (the folder of its file) may be empty or name no policy on file:
     then it takes the countered quote's, on Load and when a saved file opens. Returns how many were tied. */
  function tieCounters(state) {
    var n = 0; if (!state || !state.blocks) return 0;
    rawAll(state).forEach(function (q) {
      if (!q || !q.counterOf || !isServicing(q) || ownPolicy(state, q)) return;
      var root = parentOf(state, q), ro = root && isServicing(root) ? root.onPolicy : null;
      if (!ro || typeof ro !== 'object' || !(ro.id || ro.number)) return;
      q.onPolicy = { id: ro.id || null, insurer: ro.insurer || '', number: ro.number || '' }; n++;
    });
    return n;
  }
  function svKey(l) {
    if (l.type === 'debt') return 'debt|' + norm(l.debt || '');
    if (l.type === 'child') return 'child|' + norm(((l.name || '') + ' ' + (l.sname || '')).trim());
    if (l.type === 'other') return 'other|' + norm(l.label || '');
    return l.type;
  }
  /* What a servicing quote changes, line by line, premium and totals: the policy's own lines (its schedule) against the quote's lines. Nothing is stored: it is worked out at every draw from the two sets of lines, so it can never disagree with them.
     A line is matched by its need (a debt by its name, a child by hers); a line only in the quote is NEW, a line only in the policy is REMOVED. Returns { policy, rows, totals: { now, next, delta }, premium: { now, next, diff, pct }, changed }. */
  function servicingDiff(state, q) {
    var pol = servicingPolicy(state, q), now = pol ? activeLines(pol) : [], next = activeLines(q), used = [], rows = [];
    function settled(l) { if (!l) return l; var c = JSON.parse(JSON.stringify(l)); settleLine(c); return c; }          // the two rules every line obeys (a debt's instalment is also its disability income portion), so a policy line and a quote line are compared like for like
    function cellsOf(a, b) {
      var out = []; a = settled(a); b = settled(b);
      P.forEach(function (p) { p.keys.forEach(function (k) {
        var x = a ? lineVal(a, p.id, k) : null, y = b ? lineVal(b, p.id, k) : null, d = null;
        if (isNum(x) || isNum(y)) d = r2((isNum(y) ? y : 0) - (isNum(x) ? x : 0));
        out.push({ pillar: p.id, key: k, now: x, next: y, delta: d });
      }); });
      return out;
    }
    function textOf(status, cells) {
      if (status === 'added') return 'New';
      if (status === 'removed') return 'Removed';
      var ch = cells.filter(function (x) { return isNum(x.delta) && Math.abs(x.delta) >= 0.005; }).map(function (x) { return schema.PILLAR_SHORT[x.pillar] + (x.key === 'monthly' && x.pillar !== 'ip' ? ' income portion' : '') + ' ' + fmtDiff(x.delta) + (x.key === 'monthly' ? ' p.m.' : ''); });
      return ch.length ? ch.join(', ') : 'No change';
    }
    next.forEach(function (l) {
      var key = svKey(l), at = -1, i;
      for (i = 0; i < now.length && at < 0; i++) if (used.indexOf(i) < 0 && svKey(now[i]) === key) at = i;
      if (at < 0 && l.type === 'debt') for (i = 0; i < now.length && at < 0; i++) {                       // a debt named a little differently is the same debt only when its cover is the same too (a bond and a home loan are the same kind of debt, but a NEW bond is another debt)
        var wl = lineVal(now[i], 'life', 'lump'), nl = lineVal(l, 'life', 'lump');
        if (used.indexOf(i) < 0 && now[i].type === 'debt' && now[i].debt && l.debt && sameDebtName(now[i].debt, l.debt) && isNum(wl) && isNum(nl) && Math.abs(wl - nl) < 0.005) at = i;
      }
      if (at < 0 && l.type === 'debt') for (i = 0; i < now.length && at < 0; i++) {          /* Studio 3.10.24 (item 1): the quote's debt carries the current Fact Find's name, the schedule its printed one: the same debt when either printed name agrees and the cover is the same */
        var w2 = lineVal(now[i], 'life', 'lump'), n2 = lineVal(l, 'life', 'lump'), nmA = [now[i].debt, now[i].docDebt].filter(Boolean), nmB = [l.debt, l.docDebt].filter(Boolean);
        if (used.indexOf(i) < 0 && now[i].type === 'debt' && isNum(w2) && isNum(n2) && Math.abs(w2 - n2) < 0.005 && nmA.some(function (a) { return nmB.some(function (b) { return sameDebtName(a, b); }); })) at = i;
      }
      if (at >= 0) used.push(at);
      var was = at >= 0 ? now[at] : null, cells = cellsOf(was, l), status = !was ? 'added' : cells.some(function (x) { return isNum(x.delta) && Math.abs(x.delta) >= 0.005; }) ? 'changed' : 'same';
      rows.push({ type: l.type, label: l.label, debt: l.debt || '', name: ((l.name || '') + ' ' + (l.sname || '')).trim(), bank: l.bank || '', now: was, next: l, status: status, cells: cells, text: textOf(status, cells) });
    });
    now.forEach(function (l, i) {
      if (used.indexOf(i) >= 0) return;
      var cells = cellsOf(l, null); rows.push({ type: l.type, label: l.label, debt: l.debt || '', name: ((l.name || '') + ' ' + (l.sname || '')).trim(), bank: l.bank || '', now: l, next: null, status: 'removed', cells: cells, text: textOf('removed', cells) });
    });
    var tn = pol ? totals(pol) : emptyTotals(), tx = totals(q), dl = emptyTotals();
    P.forEach(function (p) { p.keys.forEach(function (k) { dl[p.id][k] = r2(tx[p.id][k] - tn[p.id][k]); }); });
    var before = pol && isNum(pol.premium) ? pol.premium : null, after = isNum(q && q.premium) ? q.premium : null, diff = isNum(before) && isNum(after) ? r2(after - before) : null;
    return { policy: pol, rows: rows, totals: { now: tn, next: tx, delta: dl }, premium: { now: before, next: after, diff: diff, pct: isNum(diff) && before > 0 ? Math.round(diff / before * 10000) / 100 : null }, changed: rows.filter(function (r) { return r.status !== 'same'; }).length };
  }
  /* Studio 3.0 (spec 9, Paul 01/12/2026): the kind of a STRAIGHT servicing quote follows what its lines do against the policy it is on, never the file name: only adds or raises lines = Straight increase; only removes or lowers
     = Straight reduction; adds AND removes (one bond swapped for another) = Servicing change. A servicing FNA, shortfall or reduced quote keeps its kind. null: nothing to tell (no policy, no lines, nothing changed). */
  var STRAIGHT = { svincrease: 1, svreduction: 1, svchange: 1 };
  function linesKind(state, q) {
    if (!q || !STRAIGHT[q.kind] || q.counterOf || !activeLines(q).length || !servicingPolicy(state, q)) return null;
    var d = servicingDiff(state, q), up = false, down = false;
    d.rows.forEach(function (r) {
      if (r.status === 'added') up = true; else if (r.status === 'removed') down = true;
      else if (r.status === 'changed') r.cells.forEach(function (c) { if (!isNum(c.delta) || Math.abs(c.delta) < 0.005 || (c.key === 'monthly' && c.pillar !== 'ip')) return; if (c.delta > 0) up = true; else down = true; });
    });
    return up && down ? 'svchange' : up ? 'svincrease' : down ? 'svreduction' : null;
  }
  /* "What changed, need by need" (round 2.4, Paul 30 November 12:47): for a servicing quote where both sides are BrightRock, one plain sentence for each need that changed or is new or removed (a need that is the same is not listed).
     One function: the screen, the PDF and the Presentation all print these sentences. */
  function servicingChanges(state, q) {
    var d = servicingDiff(state, q), pol = d.policy, bright = !!pol && /bright/i.test(pol.insurer || '') && /bright/i.test(q.insurer || ''), out = [];
    if (!bright) return { policy: pol, bright: false, sentences: [] };
    var NAME = { life: 'life cover', sev: 'severe illness', lsd: 'lump sum disability', ip: 'income protector' };
    function needName(r) {
      var t = (r.next || r.now).type;
      if (t === 'household') return 'Household needs';
      if (t === 'child') return 'Child care' + (r.name ? ' (' + r.name + ')' : '');
      if (t === 'debt') return 'Debt' + (r.debt || r.bank ? ' (' + [r.debt, r.bank].filter(Boolean).join(', ') + ')' : '');
      if (t === 'death') return 'Death-related needs';
      if (t === 'dread') return 'Additional expense needs';
      return r.label || t;
    }
    function what(r, c) {
      if (c.pillar === 'ip') return r.type === 'debt' ? 'Instalment Protector' : NAME.ip;
      return NAME[c.pillar] + (c.key === 'monthly' ? ' income portion' : '');
    }
    /* Studio 3.0 (spec 8 part 8): plain sentences of what the quote adds, removes or changes, e.g. "Adds debt House - Riverside R3,900,000 (240 months)." "Removes debt House - Oakview R1,100,000." */
    var MAIN = { household: 'lsd', child: 'life', debt: 'life', death: 'life', dread: 'sev', other: 'life' };
    function plain(r) { var t = (r.next || r.now).type; return t === 'debt' ? 'debt ' + (r.debt || 'a debt') : t === 'child' ? 'child care' + (r.name ? ' for ' + r.name : '') : t === 'household' ? 'household needs' : t === 'death' ? 'death-related needs' : t === 'dread' ? 'additional expense needs' : (r.label || 'a benefit'); }
    function mainVal(l) { if (!l) return null; var k = MAIN[l.type] || 'life', v = lineVal(l, k, 'lump'); return isNum(v) ? v : null; }
    d.rows.forEach(function (r) {
      if (r.status === 'same') return;
      var nm = needName(r), n = function (v) { return isNum(v) ? v : 0; };
      if (r.status === 'added' || r.status === 'removed') {
        var l = r.status === 'added' ? r.next : r.now, v = mainVal(l), term = r.status === 'added' && l && (l.type === 'debt' || l.type === 'child') ? termText(l, q, state) : '';
        out.push({ status: r.status, need: nm, text: ((r.status === 'added' ? 'Adds ' : 'Removes ') + plain(r) + (isNum(v) ? ' ' + fmtR(v) : '') + (term ? ' (' + term + ')' : '') + '.').replace(/\.\.$/, '.') });
      } else {
        var ch = r.cells.filter(function (c) { return isNum(c.delta) && Math.abs(c.delta) >= 0.005 && !(c.key === 'monthly' && c.pillar !== 'ip'); }).map(function (c) {          // a lump sum's income portion moves with it: the lump sum is said
          return what(r, c) + ' from ' + fmtR(n(c.now)) + (c.key === 'monthly' ? ' p.m.' : '') + ' to ' + fmtR(n(c.next)) + (c.key === 'monthly' ? ' p.m.' : '');
        });
        if (ch.length) out.push({ status: 'changed', need: nm, text: ('Changes ' + plain(r) + ': ' + ch.join('; ') + '.').replace(/\.\.$/, '.') });          // an amount ending in p.m. keeps one full stop
      }
    });
    return { policy: pol, bright: true, sentences: out };
  }
  /* Round 2.8 (the approved boards, relayed by the Fix Skills chat): a group risk item's member funeral cover, shown as a line of its own under the item: amount, the age it ends, its source and a year chip when older. null when there is none. */
  /* Studio 3.3 (item 3): what a group certificate or fund statement says beyond the four pillars: the annual benefit salary, the death benefit as a multiple of salary, the funeral cover of spouse and children, the income benefit's
     initial period, and a fund that states its group life ONLY as a multiple (shown as a multiple of salary, to check: the rand amount is never worked out). */
  function groupDetail(g) {
    if (!g) return [];
    var out = [], ends = function (e) { return e == null || e === '' || e === 'Not found' ? '' : (/^\d+$/.test(String(e)) ? ' to age ' + e : ' ' + e); };
    if (isNum(g.salary)) out.push({ text: 'Annual benefit salary: ' + fmtR(g.salary) });
    if (g.life && isNum(g.life.multiple)) out.push({ text: 'Death benefit: ' + g.life.multiple + ' x salary' + (isNum(g.life.amount) ? ' = ' + fmtR(g.life.amount) : '') + ends(g.life.endAge) });
    var csc = g.funeral ? childScaleText(g.funeral.childScale) : '';          /* Studio 3.10.31 (item 1): the children's funeral scale by age, band by band as printed */
    if (g.funeral && (g.funeral.spouse != null || g.funeral.children != null || csc)) out.push({ text: 'Funeral cover: member ' + (isNum(g.funeral.amount) ? fmtR(g.funeral.amount) : '-') + (g.funeral.spouse != null ? ', spouse ' + (isNum(g.funeral.spouse) ? fmtR(g.funeral.spouse) : g.funeral.spouse) : '') + (csc ? ', children by age: ' + csc : g.funeral.children != null ? ', children ' + (isNum(g.funeral.children) ? fmtR(g.funeral.children) : g.funeral.children) : '') + ends(g.funeral.endAge) });
    if (g.ip && g.ip.period) out.push({ text: 'Income disability: ' + (isNum(g.ip.amount) ? fmtR(g.ip.amount) + ' p.m.' : '') + ' initial period ' + g.ip.period + ends(g.ip.endAge) });
    if (isNum(g.lifeMultiple)) out.push({ text: 'Group life: ' + g.lifeMultiple + ' x pensionable salary' + (isNum(g.salary) ? ' (salary ' + fmtR(g.salary) + ')' : ''), check: true });          /* Studio 3.8.1 (content standard): "to check" is the Studio's word only; the PDF and the Presentation never print it */
    return out;
  }
  /* Studio 3.10.24 (item 5, Paul 12/12 14:53): the group risk summary, ONE line per benefit, the same on the Studio, the PDF and the Presentation: life cover, severe illness, lump sum disability, income disability (amount,
     waiting period, initial period, age), funeral; "none" where the scheme has no such benefit (Astute's R0 is "not supplied", never none; a multiple of salary only is said as the multiple). */
  function groupSummary(g) {
    if (!g) return [];
    var to = function (e) { return e == null || e === '' || e === 'Not found' ? '' : (/^\d+$/.test(String(e)) ? ', to age ' + e : ', ' + String(e)); };
    var zero = function (k) { return !!(g.astuteZero && g.astuteZero.list && g.astuteZero.list.indexOf(k) >= 0); };
    var one = function (k, label) {
      var c = g[k], has = c && isNum(c.amount) && c.amount > 0;
      if (k === 'life' && !has && ((c && isNum(c.multiple)) || isNum(g.lifeMultiple))) return label + ': ' + (c && isNum(c.multiple) ? c.multiple : g.lifeMultiple) + ' x salary' + to(c && c.endAge);
      if (!has) return label + ': ' + (zero(k) ? 'not supplied' : c && c.amount === 'Not found' ? 'not on the statement' : 'none');
      if (k === 'ip') return label + ': ' + fmtR(c.amount) + ' p.m., waiting period ' + (g.ipWaiting ? String(g.ipWaiting) : 'not on the statement') + ', initial period ' + (c.period ? String(c.period) : 'not on the statement') + to(c.endAge);
      return label + ': ' + fmtR(c.amount) + (k === 'lsd' && c.waiting ? ', waiting period ' + String(c.waiting) : '') + to(c.endAge);          /* Studio 3.10.31 (item 2): the lump sum disability's own waiting period, with it */
    };
    return [one('life', 'Life cover'), one('sev', 'Severe illness'), one('lsd', 'Lump sum disability'), one('ip', 'Income disability'), one('funeral', 'Funeral')];
  }
  function groupHasFigures(g) { return !!g && (['life', 'sev', 'lsd', 'ip', 'funeral'].some(function (k) { return g[k] && isNum(g[k].amount) && g[k].amount > 0; }) || (g.life && isNum(g.life.multiple)) || isNum(g.lifeMultiple)); }
  function funeralLine(state, g) {
    var c = g && g.kind === 'risk' && g.funeral; if (!c || !(isNum(c.amount) || c.amount === 'Not found')) return null;
    var d = c.from === 'astute' ? c.date : (g.statementDate || (g.src && g.src.kind === 'astute' ? g.src.date : '')), src = c.from === 'astute' || (!g.statementDate && g.src && g.src.kind === 'astute') ? 'Astute ' + (d || '') : (g.statementDate ? 'statement ' + g.statementDate : '');
    var ends = c.endAge == null || c.endAge === '' ? '' : (/^\d+$/.test(String(c.endAge)) ? 'to age ' + c.endAge : String(c.endAge));
    return { amount: c.amount, text: 'Funeral (member): ' + (isNum(c.amount) ? fmtR(c.amount) : 'Not found') + (ends ? ' · ' + ends : '') + (src ? ' · ' + src : ''), year: olderYear(state, d) };
  }
  /* Round 2.8 (rulebook section 9): the Business section, from the Fact Find. Shown only for a business owner, or when there is business cover (in place, listed, or a quote asked for).
     Every requested quote says what is still needed (an empty box of its own in the Fact Find); existing business policies ask for their schedules. Nothing is stored: it is worked out from factFind.facts.business. */
  function business(state) {
    var b = state && state.factFind && state.factFind.facts && state.factFind.facts.business;
    if (!b || typeof b !== 'object') b = {};
    if (!Object.keys(b).length && !businessPolicies(state).length) return { shown: false };
    var asked = (b.quotes || []).filter(function (q) { return q.req === 'Request a quote'; }), pols = (b.policies || []).slice();
    businessPolicies(state).forEach(function (it) {          /* Studio 3.10 (item 10): a current policy that is business shows here, with its type, never under personal risk */
      var u = policyUse(state, it), tt = totals(it), row = { type: TYPE_LABEL[policyTypeOf(state, it)] || 'Business policy', insurer: tradeName(it.insurer) || it.insurer || '', policyNo: it.policyNo || '', cover: isNum(tt.life.lump) && tt.life.lump > 0 ? tt.life.lump : null, premium: isNum(it.premium) ? it.premium : null, broker: it.broker || it.ffBroker || '', fromDoc: it.id };
      var i = -1; pols.forEach(function (p, k) { if (i < 0 && !p.fromDoc && p.insurer && norm(tradeName(p.insurer)) === norm(tradeName(row.insurer))) i = k; });
      if (i >= 0) pols[i] = Object.assign({}, pols[i], row, { type: pols[i].type && pols[i].type !== 'Other' && !it.policyType ? pols[i].type : row.type }); else pols.push(row);
    });
    var shown = b.owner === 'Yes' || b.assurance === 'Yes' || asked.length > 0 || pols.length > 0;
    var NEED = { 'Buy & sell': [['amount', 'the agreed cover value'], ['insurer', 'the insurer'], ['basis', 'the basis of the value']], 'Contingent liability': [['lender', 'the lender'], ['amount', 'the loan account balance'], ['life', 'the life to be insured']], 'Keyman': [['keyman', 'the keyman\'s name'], ['amount', 'the cover amount'], ['basis', 'the basis of the cover amount']] };
    var quotes = asked.map(function (q) {
      var still = (NEED[q.type] || []).filter(function (k) { var v = q[k[0]]; return v == null || v === ''; }).map(function (k) { return k[1]; });
      if (q.type === 'Buy & sell' && b.hasPartners === 'Yes' && !(b.partners || []).length) still.push('the partners\' names and shareholding');
      return Object.assign({}, q, { still: still });
    });
    var schedules = pols.length ? pols.map(function (p) { return [p.insurer, p.type].filter(Boolean).join(' ') || 'business policy'; }) : (b.assurance === 'Yes' ? ['the business assurance in place (not listed in the Fact Find)'] : []);
    return { shown: shown, name: b.name || '', owner: b.owner, structure: b.structure || '', does: b.does || '', share: b.share || '', hasPartners: b.hasPartners, partners: b.partners || [], loans: b.loans || '', assurance: b.assurance || '', policies: pols, quotes: quotes, schedules: schedules, priority: b.priority || '' };
  }
  /* Round 2.7 (the Overview framework rulebook, section 7): an accepted servicing quote that is not in force yet is a Pending change on the current policy it is about.
     One banner per policy: "Accepted change: from <date> this policy becomes R<premium> a month (<kind> <number>): <what changes>. The new schedule replaces these lines when it arrives."
     A schedule dated on or after the change's start date has it folded in: no banner. null when there is none. */
  function pendingChange(state, item) {
    if (!item) return null; var hit = null;
    schema.BLOCKS.forEach(function (b) {
      if (!b.servicing || hit) return;
      shownQuotes(state, b.id).forEach(function (q) {
        if (hit || isCounter(state, q) || servicingPolicy(state, q) !== item || quoteRole(state, q).role !== 'pending') return;
        var live = effectiveQuote(state, q) || q, sd = schema.parseDMY(live.startDate), src = item.src && schema.parseDMY(item.src.date);
        if (sd && src && (src.y * 10000 + src.m * 100 + src.d) >= (sd.y * 10000 + sd.m * 100 + sd.d)) return;          // the new schedule has arrived: the change is part of it
        hit = { q: q, live: live, block: b };
      });
    });
    if (!hit) return null;
    var live = hit.live, ref = 'Servicing quote' + (live.number ? ' \u00b7 ' + (/bright/i.test(live.insurer || hit.q.insurer || '') ? 'CP ' : '') + live.number : '') + (hit.q.signedDate ? ', signed ' + hit.q.signedDate : '');          /* Studio 3.9.3 (Paul 05/12, item 4: never "change"): "Servicing quote · CP <number>" */          // Studio 3.0 (spec 6): the banner in the spec's words; "signed" once the adviser typed the date (Paul, answer g)
    if (live.counterOf && !accepted(live)) {                                                                 // Studio 3.10.23 (fix 2): the live quote is a counter offer not yet signed: never an "Accepted change"
      var cref = 'Counter offer' + (counterNo(live) ? ' \u00b7 ' + (/bright/i.test(live.insurer || hit.q.insurer || '') ? 'CP ' : '') + counterNo(live) : ''), exp = counterExpiry(live);
      return { text: 'Counter offer waiting for the client\u2019s signature' + (exp ? ' (expires ' + exp + ')' : '') + ': if it is signed, this policy becomes ' + (isNum(live.premium) ? fmtPrem(live.premium) + ' p.m.' : 'the new premium') + ' (' + cref + '). Nothing changes until it is signed.', quote: hit.q, counter: live, waiting: true, startDate: null, premium: isNum(live.premium) ? live.premium : null };
    }
    var text = 'Accepted change: ' + (live.startDate ? 'from ' + live.startDate + ' ' : '') + 'this policy becomes ' + (isNum(live.premium) ? fmtPrem(live.premium) + ' p.m.' : 'the new premium') + ' (' + ref + '). The new schedule replaces these lines when it arrives.';
    return { text: text, quote: hit.q, startDate: live.startDate || null, premium: isNum(live.premium) ? live.premium : null };
  }
  /* A "+R1,234" or "−R1,234" for a difference; "R0" when there is none. */
  function fmtDiff(n) { if (!isNum(n)) return ''; if (Math.abs(n) < 0.005) return 'R0.00'; return (n > 0 ? '+' : '−') + fmtR(Math.abs(n)); }
  function pillarOfBlock() { return P; }

  /* The Fact Find's children and debts against the lines of a quote (the checks, the automatic match and the reading all use this one matching).
     A child: the full name, else the first name alone (loose: the surname differs). A debt: by what it is called (the description, the type, the provider and the type), by part of that name, and last by the amount
     (the instalment, or the balance against the lump sum). Returns { pairs: [{ line, ff, loose }], missing: [Fact Find rows with no line], extra: [lines with no Fact Find row] }. */
  function matchChildren(lines, ffKids) {
    var kids = lines.filter(function (l) { return l.type === 'child'; }), seen = {}, pairs = [], missing = [];
    (ffKids || []).forEach(function (c) {
      var nm = norm(c.name + ' ' + c.sname), l = kids.filter(function (x) { return !seen[x.id] && norm((x.name || '') + ' ' + (x.sname || '')) === nm; })[0], loose = false;
      if (!l && norm(c.name)) { var first = function (n) { return norm(n).split(' ')[0] || ''; };          /* Studio 3.10.12 (item 4): the quote prints the first name only, the Fact Find also a middle name: the SAME child when first name and surname agree (no check) */
        l = kids.filter(function (x) { return !seen[x.id] && first(x.name) && first(x.name) === first(c.name) && norm(x.sname || c.sname) === norm(c.sname || x.sname); })[0];
        if (!l) { l = kids.filter(function (x) { return !seen[x.id] && norm(x.name) === norm(c.name); })[0]; loose = !!l; } }
      if (!l) { missing.push(c); return; }
      seen[l.id] = 1; pairs.push({ line: l, ff: c, loose: loose });
    });
    return { pairs: pairs, missing: missing, extra: kids.filter(function (l) { return !seen[l.id]; }) };
  }
  function matchDebts(lines, ffDebts, opts) {
    var debts = lines.filter(function (l) { return l.type === 'debt'; }), used = {}, pairs = [], missing = [];
    (ffDebts || []).forEach(function (d) {
      var keys = [norm(d.desc), norm(d.type), norm(d.prov + ' ' + d.type)].filter(Boolean);
      var same = debts.filter(function (x) { return !used[x.id] && keys.indexOf(norm(x.debt)) >= 0; });
      if (same.length > 1) {                                                                              // two debts with the same name (two vehicle loans): the one whose debt cover is this debt's balance, then the one whose instalment is this debt's
        var byBal = same.filter(function (x) { var g = lineVal(x, 'life', 'lump'); return isNum(g) && isNum(d.bal) && d.bal > 0 && Math.abs(g - d.bal) < 1; })[0], byInst = same.filter(function (x) { var m = lineVal(x, 'life', 'monthly'); return isNum(m) && isNum(d.inst) && d.inst > 0 && Math.abs(m - d.inst) < 1; })[0];
        same = [byBal || byInst || same[0]];
      }
      var l = same[0] || debts.filter(function (x) { var nd = norm(x.debt); return !used[x.id] && nd.length > 2 && keys.some(function (k) { return k.length > 2 && (nd.indexOf(k) >= 0 || k.indexOf(nd) >= 0); }); })[0];
      var near = function (a, b) { return isNum(a) && isNum(b) && b > 0 && Math.abs(a - b) < 1; };
      if (!l) {                                                                                           // the same debt under another spelling (FNB Rev Credit = Revolving credit): abbreviations and bank names set aside
        var cands = debts.filter(function (x) { return !used[x.id] && x.debt && [d.desc, d.type, d.prov + ' ' + d.type].some(function (k) { return sameDebtName(k, x.debt); }); });
        l = cands.filter(function (x) { return near(lineVal(x, 'life', 'lump'), d.bal); })[0] || cands.filter(function (x) { return near(lineVal(x, 'life', 'monthly'), d.inst); })[0] || cands[0];
      }
      if (!l) l = debts.filter(function (x) {                                                           // a line with no name (or another one) but the same instalment, or the same balance as its lump sum
        return !used[x.id] && !norm(x.debt) && (near(lineVal(x, 'life', 'monthly'), d.inst) || near(lineVal(x, 'life', 'lump'), d.bal));
      })[0];
      if (!l) {                                                                                           // same amounts, whatever the names say (the quote's name wins): the balance and the instalment both, else the balance, else the one line with this instalment
        var open = debts.filter(function (x) { return !used[x.id]; }), byBoth = open.filter(function (x) { return near(lineVal(x, 'life', 'lump'), d.bal) && near(lineVal(x, 'life', 'monthly'), d.inst); }),
          byBal = open.filter(function (x) { return near(lineVal(x, 'life', 'lump'), d.bal); }), byInst = open.filter(function (x) { return near(lineVal(x, 'life', 'monthly'), d.inst); });
        l = byBoth[0] || byBal[0] || (byInst.length === 1 ? byInst[0] : null);
      }
      if (!l) { missing.push(d); return; }
      used[l.id] = 1; pairs.push({ line: l, ff: d });
    });
    /* Studio 3.10.22 (F, Paul 11/12 17:30: "always go with the latest Fact Find"): a printed debt the Fact Find no longer names (an older home debt with another town, balance and term) is that Fact Find debt when they are the
       SAME KIND (home loan to home loan, vehicle to vehicle) and each side has exactly one of that kind left; two of a kind are never guessed (the amber check stays). Only for a CURRENT POLICY's schedule (opts.byKind): a
       quote, a servicing change above all, may add a NEW debt the Fact Find does not have yet (a new bond is never taken for the old one, Studio 3.8). */
    if (opts && opts.byKind) missing.slice().forEach(function (d) {
      var k = debtKind([d.type, d.desc].join(' ')); if (!k) return;
      if ((ffDebts || []).filter(function (x) { return debtKind([x.type, x.desc].join(' ')) === k; }).length !== 1) return;
      var open = debts.filter(function (x) { return !used[x.id] && debtKind(x.debt) === k; });
      if (open.length !== 1 || debts.filter(function (x) { return debtKind(x.debt) === k; }).length !== 1) return;
      used[open[0].id] = 1; pairs.push({ line: open[0], ff: d, byKind: k }); missing.splice(missing.indexOf(d), 1);
    });
    /* the same pair found by its amounts (the Fact Find's instalment, filled on the line, now matches) is still that kind match when its name and balance do not prove it */
    if (opts && opts.byKind) pairs.forEach(function (p) {
      if (p.byKind || debtIs(p.line, p.ff, ffDebts)) return;
      var k = debtKind(p.line.debt); if (!k || k !== debtKind([p.ff.type, p.ff.desc].join(' '))) return;
      if ((ffDebts || []).filter(function (x) { return debtKind([x.type, x.desc].join(' ')) === k; }).length === 1 && debts.filter(function (x) { return debtKind(x.debt) === k; }).length === 1) p.byKind = k;
    });
    return { pairs: pairs, missing: missing, extra: debts.filter(function (l) { return !used[l.id]; }) };
  }
  var DEBT_KINDS = [['home', /\b(home|house|bond|mortgage|property|residence|residential|flat|townhouse|apartment|primary)\b/], ['vehicle', /\b(vehicle|car|motor|auto|bakkie|truck|vaf)\b/], ['card', /\b(credit ?card|cc)\b/], ['overdraft', /\boverdraft\b/], ['student', /\b(student|study|education)\b/]];
  function debtKind(t) { var x = String(t == null ? '' : t).toLowerCase(); for (var i = 0; i < DEBT_KINDS.length; i++) if (DEBT_KINDS[i][1].test(x)) return DEBT_KINDS[i][0]; return ''; }

  /* Which pages the PDF and the Presentation have (Paul, 25 November, round 2.1, replacing the 22 November rule): the five blocks of "Where you are now" ALWAYS have a page, and an empty one says so in ONE line (There are no current investments in place.);
     every QUOTE page (the five servicing pages and FNA, Shortfall, Reduced and Comparative quotes) is there only when it holds a quote; Proposed investments and Goal analysis reports keep the 22 November rule (there only when they hold something: a proposal, or a report that was asked for or has figures). */
  function asked(state) { var f = state && state.factFind && state.factFind.facts; return (f && f.asked) || {}; }
  function pageShown(state, id) {
    var B = (state && state.blocks) || {}, bd = schema.blocksById[id];
    if (bd && bd.group === 'now') return true;                                                               // round 2.1: where the client is now always prints
    if (bd && bd.kind === 'quotes') return quotes(state, id).length > 0;                                     // round 2.1: a quote page prints only when it holds a quote
    if (id === 'proposed') return active(B.proposed && B.proposed.items).length > 0;
    if (id === 'goals') return active(B.goals && B.goals.items).some(function (g) { return g.requested === true || ['currentValuePm', 'futureValuePm', 'aci', 'premium'].some(function (k) { return isNum(g[k]); }); });
    return true;
  }
  /* Round 2.4 (Paul, 30 November 12:47): the "needed" tick boxes are GONE, so "needed" is DERIVED and never stored. A quote block is needed when the Fact Find asks for it (factFind.facts.asked.blocks, written when the Fact Find is read)
     OR it holds a quote: one the adviser added with + Add quote, or one that Load found without being asked and that he chose with Add it (shown as "Added"). Where the Fact Find asked for nothing (its request boxes are blank, or no Fact Find has
     been read: asked.blocks is missing or holds no true) nothing is known: on is null and Load looks for every quote, as before 2.2. */
  function holds(state, id) { return id === 'proposed' ? proposalsLoaded(state).length : shownQuotes(state, id).length; }
  function askedBlocks(state) { var ab = asked(state).blocks; return ab && typeof ab === 'object' && Object.keys(ab).some(function (k) { return ab[k] === true; }) ? ab : null; }
  function needed(state, id) {
    var ab = askedBlocks(state);
    if (ab && ab[id] === true) return { on: true, by: 'factfind' };
    if (ab) return holds(state, id) ? { on: true, by: 'added' } : { on: false, by: 'factfind' };
    return { on: null, by: 'none' };
  }
  /* A proposed investment counts as LOADED only when a document or the adviser filled it: the Fact Find's own skeleton row (st ff) is only the request. */
  /* Studio 3.0 (spec 11): the proposed investments of THIS review only; a quote dated before the year this review started is History (never shown, printed or presented). One without a date is shown. */
  /* Studio 3.10.43 (7, the Fix Skills chat's sweep of 3.10.42): the client's premium budget comes from the NEWEST evidence: the newest Fact Find's reduced-quote request, Follow-Up Summary Notes, a meeting transcript, an
     e-mail; each source carries its date and the latest wins (a saved budget with no source is replaced by any dated one); header.premiumBudgetSrc = { kind, file, date } (contract revision ppp) */
  function settleBudget(state, amount, src) {
    var h = state && state.header; if (!h || !isNum(amount) || amount <= 0) return false; src = src || {};
    var dk = function (v) { var d = schema.parseDMY(v); return d ? d.y * 10000 + d.m * 100 + d.d : fileDateKey(v); }, cur = h.premiumBudgetSrc, k = dk(src.date), kc = cur ? dk(cur.date) : -1;
    if (isNum(h.premiumBudget) && cur && k < kc) return false;
    if (h.premiumBudget === amount && cur && cur.file === (src.file || '') && cur.date === (src.date || null)) return false;
    h.premiumBudget = amount; h.premiumBudgetSrc = { kind: src.kind || 'doc', file: src.file || '', date: src.date || null }; return true;
  }
  /* Studio 3.10.44 (2, the Fix Skills chat's retest of 3.10.43; Paul's rule: a reduced quote is what the client wants to spend): the NEWEST reduced quote of this review (new business or servicing; never a counter offer), dated
     after the latest budget source, gives the premium budget; a note or e-mail dated later than it still wins (settleBudget keeps the newest). Returns the quote used, or null. */
  function budgetQuote(state) {
    var best = null, bk = -1;
    ['reduced', 'svReduced'].forEach(function (id) { shownQuotes(state, id).forEach(function (q) { if (!q || q.removed || q.counterOf || !isNum(q.premium) || q.premium <= 0) return; var d = schema.parseDMY(q.date); if (!d) return; var k = d.y * 10000 + d.m * 100 + d.d; if (k > bk) { bk = k; best = q; } }); });
    return best;
  }
  function budgetFromReduced(state) {
    var h = state && state.header, q = budgetQuote(state); if (!h || !q) return null;
    var cur = h.premiumBudgetSrc, dk = function (v) { var d = schema.parseDMY(v); return d ? d.y * 10000 + d.m * 100 + d.d : fileDateKey(v); };
    if (isNum(h.premiumBudget) && cur && cur.kind !== 'reducedquote' && dk(cur.date) >= dk(q.date)) return null;          // a source of the same day or later (a note, an e-mail) stays
    settleBudget(state, q.premium, { kind: 'reducedquote', file: (q.src && q.src.file) || ('Reduced quote ' + (q.number || '')).trim(), date: q.date });
    return h.premiumBudgetSrc && h.premiumBudgetSrc.kind === 'reducedquote' ? q : null;
  }
  /* Studio 3.10.43 (4, the Fix Skills chat's sweep of 3.10.42): a quote or proposal is shown ONLY when a real document of this review is on file; a Fact Find request alone (a proposal row the Fact Find made, no document read,
     nothing typed by Paul) is never an empty proposal with no provider: the section shows one plain line instead */
  var REQUESTED = 'Requested, not received yet';
  function requestOnly(it) { return !!it && !it.removed && (it.st === 'ff' || it.st === 'empty') && !(it.src && it.src.file && it.src.kind !== 'factfind') && !(it.typed && Object.keys(it.typed).some(function (k) { return it.typed[k]; })); }
  function proposedThisReview(state) { return active(((state && state.blocks) || {}).proposed && state.blocks.proposed.items).filter(function (it) { var d = schema.parseDMY(it.date); return !d || d.y >= startYear(state) || it.status === 'accepted'; }); }          // Studio 3.10.24 (item 6): an earlier review's proposal shows only when accepted
  function shownProposed(state) { return byDate(proposedThisReview(state).filter(function (it) { return !requestOnly(it); })); }          // Studio 3.10.54 (rule 50): oldest first
  function requestedProposals(state) { return proposedThisReview(state).filter(requestOnly); }
  /* the quote sections: asked for in the Fact Find and nothing of this review shown */
  function requestedNone(state, ids) { var ab = askedBlocks(state); return !!ab && ids.some(function (id) { return ab[id] === true; }) && !ids.some(function (id) { return shownQuotes(state, id).length > 0; }); }
  /* Studio 3.10.24 (item 6, Paul 12/12 14:53): ONE copy of an investment or a proposal. A real file held 5 identical copies of one proposal, one per Load. Copies of the SAME document (its file name), or for a proposal the same
     provider and quote number, keep the newest (latest source date, else the last one loaded); the others are marked removed, never deleted (no new key). A Fact Find row is never removed. Returns how many it marked. */
  function docFileKey(x) { var f = (x && x.src && x.src.file) || (x && x.valueSource && x.valueSource.file) || ''; return norm(String(f).replace(/^.*[\\\/]/, '').replace(/\.[a-z0-9]{2,5}$/i, '')); }
  function dedupeDocs(state) {
    var b = (state && state.blocks) || {}, n = 0;
    [['proposed', function (x) { return x.quote && x.provider ? 'q|' + norm(tradeName(x.provider)) + '|' + String(x.quote).replace(/\D/g, '') : ''; }], ['investments', function () { return ''; }]].forEach(function (bk) {
      var items = (b[bk[0]] && b[bk[0]].items) || [], groups = {};
      items.forEach(function (x, i) {
        if (!x || x.removed || x.ffKey || x.st === 'ff') return;
        [docFileKey(x) ? 'f|' + docFileKey(x) : '', bk[1](x)].filter(Boolean).forEach(function (k) { (groups[k] = groups[k] || []).push(i); });
      });
      Object.keys(groups).forEach(function (k) {
        var ix = groups[k].filter(function (i) { return !items[i].removed; }); if (ix.length < 2) return;
        var dk = function (i) { var x = items[i], d = schema.parseDMY((x.src && x.src.date) || (x.valueSource && x.valueSource.date) || ''); return d ? d.y * 10000 + d.m * 100 + d.d : 0; };
        var keep = ix.reduce(function (a, i) { return dk(i) >= dk(a) ? i : a; }, ix[0]);
        ix.forEach(function (i) { if (i !== keep) { items[i].removed = true; n++; } });
      });
    });
    return n;
  }
  function proposalsLoaded(state) { return shownProposed(state).filter(function (it) { return it.st !== 'ff' && it.st !== 'empty'; }); }
  /* The checklist: for each quote line of the menu its state (outstanding: asked for and nothing loaded; loaded: asked for and loaded; added: not asked for but a quote was added or loaded; notasked; unknown: no request known and nothing loaded), its quote count and its words. */
  function checklist(state) {
    var rows = {}, askedN = 0, loadedN = 0, outN = 0, addedN = 0, known = !!askedBlocks(state);
    schema.NEED_BLOCKS.forEach(function (id) {
      var nd = needed(state, id), n = holds(state, id), st, text;
      if (id === 'shortfallQuote' && !n && !hasGroupRisk(state)) { rows[id] = { id: id, on: nd.on, by: nd.by, n: 0, state: 'nogroup', text: '' }; return; }          // no group risk: the menu says "Not needed: no group risk" itself, and the line is neither asked for nor outstanding
      if (nd.by === 'factfind' && nd.on) { askedN++; if (n) { loadedN++; st = 'loaded'; text = 'Asked for \u00b7 loaded (' + n + ')'; } else { outN++; st = 'outstanding'; text = 'Asked for \u00b7 outstanding'; } }
      else if (nd.by === 'added') { addedN++; st = 'added'; text = 'Not asked for in the Fact Find \u00b7 loaded (' + n + ')'; }          // Studio 3.7 (item 4)
      else if (nd.on === false) { st = 'notasked'; text = 'Not asked for'; }
      else if (n) { st = 'loaded'; text = 'Loaded (' + n + ')'; } else { st = 'unknown'; text = ''; }
      var er = n ? earlierFna(state, id) : null; if (er) text = er.short;                                     // round 2.4: an FNA of an earlier review says so on the menu line
      rows[id] = { id: id, on: nd.on, by: nd.by, n: n, state: st, text: text, earlier: !!er };
    });
    return { rows: rows, asked: askedN, loaded: loadedN, outstanding: outN, added: addedN, known: known };
  }
  var PAGE_WHY = { svFna: 'Left out: no servicing FNA quote.', svShortfall: 'Left out: no servicing shortfall quote.', svReduced: 'Left out: no servicing reduced quote.', svIncrease: 'Left out: no straight increase.', svReduction: 'Left out: no straight reduction.', svChange: 'Left out: no servicing change quote.', fna: 'Left out: no FNA quote.', shortfallQuote: 'Left out: no shortfall quote.', reduced: 'Left out: no reduced quote.', comparative: 'Left out: no comparative quote.', proposed: 'Left out: there are no proposed investments.', goals: 'Left out: no goal analysis report was asked for.' };
  function pageWhy(id) { return PAGE_WHY[id] || ''; }

  /* Studio 3.1 ruling 13b: a policy row names the schedule's own date; the date it was read is never called the schedule's date. */
  /* Studio 3.2 (item 4): the group benefits come from the newest statement found, even an older year's; a plain note says which year they are until a statement of this review's year replaces them */
  function groupYearNote(state) {
    var best = null; groupItems(state).filter(function (g) { return g.kind === 'risk'; }).forEach(function (g) { var d = schema.parseDMY(g.statementDate || (g.src && g.src.docDate) || ''); if (d && (!best || d.y * 10000 + d.m * 100 + d.d > best.k)) best = { k: d.y * 10000 + d.m * 100 + d.d, y: d.y, t: g.statementDate || g.src.docDate }; });
    if (!best || best.y >= startYear(state)) return '';
    return 'These are ' + best.y + ' benefits (the newest group statement found, dated ' + best.t + '); a ' + startYear(state) + ' statement will replace them.';
  }
  function schedWord(it) {
    if (it && it.latestSrc && it.latestSrc.kind) return ({ schedule: 'Schedule', astute: 'Astute', oldfig: 'Classic overview', letter: 'Anniversary letter' }[it.latestSrc.kind] || 'Document') + (it.latestSrc.date ? ' ' + it.latestSrc.date : '');          /* Studio 3.10.8 (Paul 13:04): the latest-dated source */
    var s = (it && it.src) || {};
    if (s.kind === 'astute') return 'Astute' + (s.date ? ' ' + s.date : '');
    if (s.kind === 'schedule') return s.docDate ? 'Schedule ' + s.docDate : 'Schedule date not printed';
    return '';
  }
  /* Studio 3.5.3 (items 4, 5, Paul): the broker on record of an item, from (in this order) the policy folder's name ("(Linked to PK)" / "(Not linked to PK)"), the broker the document names, the Fact Find's answer, and the
     overview's own mark (wr). Our specialists count as us and are named: medical aid and gap cover with Valerie, short-term with Cameron (Cameron Maritz, Vision Insure). Nothing known: amber, never a guess.
     key: the kind of item ('medical', 'gap', 'will', 'legacy', 'shortterm', 'business' or ''). Returns { st: 'wr' | 'not' | 'unknown', text, from }. */
  /* Studio 3.9.4 (Paul 05/12, item 2): where the broker on record is Wealth Revolution (or Paul / WR in any spelling) it says Paul Kafentzis; another broker is shown as the document prints it */
  var PAUL = 'Paul Kafentzis';
  var US = /paul ?k\b|paul ?kafentzis|kafentzis|wealth ?revolution|liferisk|\bwr\b/i, VAL = /valerie/i, CAM = /cameron|maritz|vision insure/i;
  function brokerWord(raw, key) {
    var b = String(raw == null ? '' : raw).trim(); if (!b) return null;
    if (VAL.test(b)) return { st: 'wr', text: 'Wealth Revolution (Valerie)' };
    if (CAM.test(b)) return { st: 'wr', text: 'Wealth Revolution (Cameron)' };
    if (US.test(b)) return { st: 'wr', text: key === 'medical' || key === 'gap' ? 'Wealth Revolution (Valerie)' : key === 'shortterm' ? 'Wealth Revolution (Cameron)' : PAUL };
    if (/^through (the )?company$/i.test(b)) return { st: 'not', text: 'Through the company' };
    if (/^none$/i.test(b)) return { st: 'not', text: 'No broker' };
    if (/^(other|another) broker$/i.test(b)) return { st: 'not', text: 'Another broker' };
    return { st: 'not', text: b };
  }
  /* Studio 3.5.4 (item 1, Paul): the mark ALWAYS follows what the documents say, and the mark and any words beside it come from the same source. When the Fact Find and a document (the folder's name, the schedule
     or statement) disagree about whether Wealth Revolution is the broker, the page does not choose: amber, "Broker on record differs: Fact Find says X, schedule says Y". A Fact Find box nobody touched is not known (the store). */
  function brokerOf(it, key) {
    if (!it || typeof it !== 'object') return { st: 'unknown', text: 'Broker on record not known', from: '' };
    key = key || it.key || '';
    var wrText = key === 'medical' || key === 'gap' ? 'Wealth Revolution (Valerie)' : key === 'shortterm' ? 'Wealth Revolution (Cameron)' : PAUL;
    var doc = null, docSays = '';
    if (it.brokerFolder === 'pk') { doc = { st: 'wr', text: wrText, from: 'the policy folder (Linked to PK)' }; docSays = 'folder says Linked to PK'; }
    else if (it.brokerFolder === 'not') { doc = { st: 'not', text: 'Another broker', from: 'the policy folder (Not linked to PK)' }; docSays = 'folder says Not linked to PK'; }
    else { var d = brokerWord(it.docBroker, key); if (d) { doc = Object.assign(d, { from: 'the document' }); docSays = docWord(it) + ' says ' + d.text; } }
    var f = brokerWord(it.ffBroker != null ? it.ffBroker : it.broker, key); if (f) f.from = 'the Fact Find';
    if (doc && f && doc.st !== f.st) return { st: 'unknown', differs: true, text: 'Broker on record differs: Fact Find says ' + f.text + ', ' + docSays, from: 'the Fact Find and the ' + docWord(it) };
    if (doc) return doc;
    if (f) return f;
    if (it.brokerPrinted === false && !it.brokerFolder) return { st: 'unknown', text: 'Broker not printed', from: 'the schedule' };          /* Studio 3.10.10 (row 10): the new Discovery schedule prints no broker; the Fact Find or the folder settles it, never a guess */
    if (it.wr === true) return { st: 'wr', text: wrText, from: 'the overview' };
    return { st: 'unknown', text: 'Broker on record not known', from: '' };
  }
  /* Studio 3.5.4 (item 2, Paul): the contributions a statement prints (often only as percentages of salary) on a line of their own, labelled, never run into the amount cell: "Statement shows: employee 0.00%, employer 3.450%". */
  function contribLine(words) {
    var w = String(words == null ? '' : words).trim().replace(/^statement( shows)?:\s*/i, ''); if (!w) return '';
    w = w.replace(/\bEE\b\s*/g, 'employee ').replace(/\bER\b\s*/g, 'employer ').replace(/(\d%)\s+(?=employer)/g, '$1, ');
    return 'Statement shows: ' + w;
  }
  /* Studio 3.5.4 (item 3, Paul 08:36): a guide on file whose pay-out was not read says WHY, in plain words, and never blames a scan unless its text layer is empty:
     'open' the file could not be opened (OneDrive may still be fetching it); 'scan' a scanned copy with no text (needs the Anthropic key); 'scankey' the same, and the key could not read it either; 'table' it was opened and has text,
     but the pay-out table was not found in it; nothing recorded (a file saved by 3.5.3 or older): not read yet, Load reads it again. */
  function cmpUnread(o) {
    var f = (o && o.cmpFile) || 'the guide', w = o && o.cmpWhy, g = 'The change moment pay-out guide ' + f;
    if (w === 'open') return g + ' is on file but could not be opened: OneDrive may still be fetching it. Open the client\u2019s folder once and press Load again.';
    if (w === 'scan') return g + ' is a scanned copy with no text: it needs your Anthropic key (More, then Settings) to be read.';
    if (w === 'scankey') return g + ' is a scanned copy with no text, and it could not be read with your Anthropic key either: open it with View guide.';
    if (w === 'table') return g + ' was opened, but the reader could not find the pay-out table in it: open it with View guide.';
    return g + ' is on file but has not been read yet: press Load from client folder to read it.';
  }
  function docWord(it) { var k = String((it && it.src && it.src.kind) || ''); return /statement|group|invest|astute/i.test(k) || (it && (it.kind || it.valueSource)) ? 'statement' : 'schedule'; }
  /* Studio 3.5.4 (item 1): an older note may still say "broker <name>" (it came from the Fact Find before 3.5.4): left off, because the broker column and its mark say who the broker is, from one source. */
  function noteNoBroker(note) {
    var out = [], tag = '';
    String(note == null ? '' : note).split(/;\s*/).forEach(function (x) { var m = /^broker\s.*?(\s*\((?:Fact Find|Summary Notes)[^)]*\).*)?$/i.exec(x.trim()); if (m) { if (m[1]) tag = m[1]; } else out.push(x); });
    var t = out.join('; '); return tag && t ? t + tag : t;
  }
  return { byDate: byDate, colLabel: colLabel, groupWait: groupWait, employerPaid: employerPaid, clientChain: clientChain, reducedOf: reducedOf, reducedBy: reducedBy, colLine: colLine, reducedTable: reducedTable, replacedBy: replacedBy, liveQuote: liveQuote, clientQuotes: clientQuotes, counterNo: counterNo, counterExpiry: counterExpiry, counterBadge: counterBadge, replacedBadge: replacedBadge, isSigned: isSigned, signedStage: signedStage, pillarTerms: pillarTerms, counterChanges: counterChanges, counterBanner: counterBanner, counterReplaces: counterReplaces, counterBeforeAfter: counterBeforeAfter, counterSigned: counterSigned, counterWhatChanged: counterWhatChanged, counterExclusions: counterExclusions, dedupeDocs: dedupeDocs, groupSummary: groupSummary, NO_EXPIRY: NO_EXPIRY, COUNTER_REASON: COUNTER_REASON,
    digitsOf: digitsOf, baseNo: baseNo, onePolicyPerNumber: onePolicyPerNumber, newestPremium: newestPremium, oneEdit: oneEdit, numItems: numItems, numSources: numSources, numDiffs: numDiffs,
    notLive: notLive, paidUp: paidUp, ownNewer: ownNewer,
    astuteNone: astuteNone, notActive: notActive, shownInvestments: shownInvestments, notActiveItems: notActiveItems, provHit: provHit,
    docConfirm: docConfirm, docOwned: docOwned, insurerMail: insurerMail, forwardedFrom: forwardedFrom, insurerSrc: insurerSrc, startsText: startsText, whyText: whyText, signedText: signedText, draftOpen: draftOpen, clientWhy: clientWhy, clientReason: clientReason, whyNums: whyNums, whyNow: whyNow, whyMark: whyMark, whyBaseAll: whyBaseAll, whyStale: whyStale, cancelText: cancelText, cancelEnd: cancelEnd, labelPillar: labelPillar, emptyQuote: emptyQuote, emptyRead: emptyRead, lineFigure: lineFigure, badAbi: badAbi, badFuneral: badFuneral, childScaleText: childScaleText, willLegacySame: willLegacySame, sameReview: sameReview, paymentsList: paymentsList, claimPaper: claimPaper, claimWords: claimWords, fileFolderNo: fileFolderNo, activeOnAstute: activeOnAstute, ABI_MAX: ABI_MAX, FUNERAL_MAX: FUNERAL_MAX, clientShown: clientShown, tieCounters: tieCounters, clientWaiting: clientWaiting, clientCovers: clientCovers, otherHasCover: otherHasCover, sameNo: sameNo, oneInvestPerNumber: oneInvestPerNumber, legacyInWill: legacyInWill, letterText: letterText, AF_EN: AF_EN, toEnglish: toEnglish, englishData: englishData, abiWords: abiWords, abiNum: abiNum, abiWordOf: abiWordOf, isAbiWord: isAbiWord, TRADE: TRADE, fundShow: fundShow, spouseOwnText: spouseOwnText, CREDIT_LIFE: CREDIT_LIFE, isCreditLife: isCreditLife, premWord: premWord, lumpLike: lumpLike, invShow: invShow, numShown: numShown, rawAll: rawAll, reviewStart: reviewStart, fileDateKey: fileDateKey, counterOld: counterOld, WILL_LEGACY: WILL_LEGACY, willPlan: willPlan, settleOther: settleOther, NOT_ON_FILE: NOT_ON_FILE, readPremStructure: readPremStructure, settleAciAbi: settleAciAbi, aciWords: aciWords, ffAmbigNotes: ffAmbigNotes, holdsCover: holdsCover, rowCovers: rowCovers, notInFF: notInFF, askName: askName, sectionRetr: sectionRetr, numberlessRows: numberlessRows, ffRowOf: ffRowOf, ffRowNo: ffRowNo, notesOwnWords: notesOwnWords, waitShort: waitShort, aciPolicy: aciPolicy, isCoverIncrease: isCoverIncrease, coverIncreasePct: coverIncreasePct, isInvestItem: isInvestItem, investFromRisk: investFromRisk, investFromRiskText: investFromRiskText, OWN_LABEL: OWN_LABEL, lifePartsText: lifePartsText, paidUpText: paidUpText, premiumStepsText: premiumStepsText, premNote: premNote, ownItemText: ownItemText, ownChips: ownChips, paybackDue: paybackDue, bizBadge: bizBadge, lineQuoteCheck: lineQuoteCheck, checkPrinted: checkPrinted, WOL: WOL, wolTerm: wolTerm, wolText: wolText, settleWol: settleWol, legacyMissing: legacyMissing, LEGACY_MISSING: LEGACY_MISSING, isLegacyItem: isLegacyItem, riskItems: riskItems, cessionsOf: cessionsOf, cessionFor: cessionFor, cessionFits: cessionFits, sameBank: sameBank, cededText: cededText, toCedeText: toCedeText, cessionPDF: cessionPDF, cessionLine: cessionLine, BR_FEE: BR_FEE, isBR: isBR, feeRead: feeRead, oldTopUp: oldTopUp, filePremium: filePremium, readFee: readFee, feeChecks: feeChecks, feeApplies: feeApplies, feeOf: feeOf, feeIncluded: feeIncluded, exFee: exFee, settleFee: settleFee, settleFees: settleFees, feeLine: feeLine, ownLines: ownLines, isJoint: isJoint, lifeName: lifeName, insuredOnly: insuredOnly, insuredPremium: insuredPremium, ownerPays: ownerPays, ownerIsOther: ownerIsOther, policyUse: policyUse, goalDone: goalDone, goalName: goalName, goalLine: goalLine, POLICY_TYPES: POLICY_TYPES, TYPE_LABEL: TYPE_LABEL, policyTypeOf: policyTypeOf, policyTypeLabel: policyTypeLabel, isBusiness: isBusiness, businessPolicies: businessPolicies, bizEntries: bizEntries, legacyCard: legacyCard, legacyWhat: legacyWhat, LEGACY_LABEL: LEGACY_LABEL, LEGACY_NOT_COUNTED: LEGACY_NOT_COUNTED, LEGACY_TOTAL_NOTE: LEGACY_TOTAL_NOTE, LEGACY_PDF_NOTE: LEGACY_PDF_NOTE, LEGACY_WILL: LEGACY_WILL, useAsks: useAsks, linkFfRows: linkFfRows, ffSkeleton: ffSkeleton, ffAmbigNote: ffAmbigNote, BIZ_TYPES: BIZ_TYPES, bizWord: bizWord, jointNames: jointNames, clientLife: clientLife, jointPremium: jointPremium, jointNotes: jointNotes, fmtR2: fmtR2, appFor: appFor, appQuote: appQuote, STANDARD: STANDARD, readFromDoc: readFromDoc, normRates: normRates, ratesOf: ratesOf, ratesClash: ratesClash, ffSmoker: ffSmoker, compareLabels: compareLabels, payerOf: payerOf, payNoteOf: payNoteOf, needsLabel: needsLabel, termsCount: termsCount, termsCandidates: termsCandidates, settlePolicyTerms: settlePolicyTerms, policyTermLabels: policyTermLabels, termsPhrase: termsPhrase, NO_TERMS: NO_TERMS, policyTerms: policyTerms, isOtherInsurer: isOtherInsurer, otherTerms: otherTerms, policyTermsShown: policyTermsShown, termsTextLines: termsTextLines, termsTextSrc: termsTextSrc, termsUnchecked: termsUnchecked, NOT_YET: NOT_YET, termsSource: termsSource, servicingTermsNote: servicingTermsNote, missingTerms: missingTerms, termsMatch: termsMatch, quoteTermsItem: quoteTermsItem, quoteTerms: quoteTerms, debtIs: debtIs, houseMisread: houseMisread, termMonths: termMonths, debtNamed: debtNamed, foreignBank: foreignBank, settleDread: settleDread, misplaced: misplaced, cpRef: cpRef, quoteId: quoteId, onPolicyRef: onPolicyRef, fnaHeadline: fnaHeadline, policyId: policyId, polName: polName, polStart: polStart, contractId: contractId, cmpUnread: cmpUnread, contribLine: contribLine, noteNoBroker: noteNoBroker, docWord: docWord, brokerOf: brokerOf, brokerWord: brokerWord, cmpNone: cmpNone, cmpNoneLine: cmpNoneLine, cmpStale: cmpStale, retypeLines: retypeLines, needTypeOf: needTypeOf, cmpAmt: cmpAmt, cmpHeading: cmpHeading, cmpApplies: cmpApplies, cmpMissing: cmpMissing, overviewRank: overviewRank, oldRank: oldRank, oldWord: oldWord, settleOldv: settleOldv, stdTable: stdTable, PAY_NOTE: PAY_NOTE, stdHead: stdHead, stdNA: stdNA, stdRows: stdRows, STD_COLS: STD_COLS, abiBase: abiBase, groupDetail: groupDetail, groupHasFigures: groupHasFigures, cmpBlock: cmpBlock, NO_INFO: NO_INFO, balanceApplies: balanceApplies, noInfo: noInfo, incomeBalance: incomeBalance, balanceSentence: balanceSentence, amountIn: amountIn, numbersIn: numbersIn, fixIncomePortions: fixIncomePortions, groupYearNote: groupYearNote, schedWord: schedWord, KIND_LABEL: KIND_LABEL, kindLabel: kindLabel, quoteHeading: quoteHeading, fmtPrem: fmtPrem, linesKind: linesKind, shownProposed: shownProposed, settleBudget: settleBudget, budgetQuote: budgetQuote, budgetFromReduced: budgetFromReduced, requestOnly: requestOnly, requestedProposals: requestedProposals, requestedNone: requestedNone, REQUESTED: REQUESTED, NOT_ON_DOC: NOT_ON_DOC, notPart: notPart, cellVal: cellVal, waitVal: waitVal, termText: termText, abiVal: abiVal, accText: accText, tradeName: tradeName, nameNo: nameNo, isRA: isRA, discretionary: discretionary, retirementFunds: retirementFunds, fundTotals: fundTotals, fnaShown: fnaShown, abiList: abiList, poiTotal: poiTotal, reviewQuotes: reviewQuotes, shownTotals: shownTotals, settleSources: settleSources, sourceConflicts: sourceConflicts, srcWord: srcWord, funeralLine: funeralLine, business: business, pendingChange: pendingChange, olderYear: olderYear, startYear: startYear, quoteRole: quoteRole, historyList: historyList, historyWhy: historyWhy, rawQuotes: rawQuotes, shownQuotes: shownQuotes, hiddenQuotes: hiddenQuotes, supersededQuotes: supersededQuotes, earlierOf: earlierOf, earlierFna: earlierFna, fnaAll: fnaAll, anyFna: anyFna, needed: needed, checklist: checklist, proposalsLoaded: proposalsLoaded, alignPremiums: alignPremiums, ownNumberOut: ownNumberOut, settleQuote: settleQuote, parentOf: parentOf, isCounter: isCounter, mainQuotes: mainQuotes, counterOffers: counterOffers, liveCounter: liveCounter, effectiveQuote: effectiveQuote, counterDead: counterDead, chainIds: chainIds, chainIssued: chainIssued, canCounter: canCounter, counterPremium: counterPremium, premiumWarning: premiumWarning, termsSummary: termsSummary, termsReason: termsReason, reasonTargets: reasonTargets, itemReason: itemReason, inheritedReason: inheritedReason, ldSet: ldSet, reasonShown: reasonShown, reasonSrcWords: reasonSrcWords, keepReason: keepReason, reasonFixed: reasonFixed, cents: cents, termRefs: termRefs, termBenefit: termBenefit, refsTotal: refsTotal, termsToCheck: termsToCheck, uwOf: uwOf, extrasOf: extrasOf, extraText: extraText, extrasLine: extrasLine, placeExtras: placeExtras, xbenText: xbenText, guideOf: guideOf, scheduleBenefits: scheduleBenefits, guideMissing: guideMissing, guideLine: guideLine, declined: declined, declinedBy: declinedBy, declineReason: declineReason, NO_DECLINE_REASON: NO_DECLINE_REASON, accepted: accepted, dead: dead, issued: issued, rawLive: rawLive, statusText: statusText, statusClass: statusClass, hasTerms: hasTerms, uwText: uwText, WITH_TERMS: WITH_TERMS, acceptanceOf: acceptanceOf, STATUS_CHOICES: STATUS_CHOICES, statusChoice: statusChoice, acceptedQuotes: acceptedQuotes, acceptanceConflicts: acceptanceConflicts, replOf: replOf, quoteRef: quoteRef, policyRef: policyRef, replaceable: replaceable, replacementInfo: replacementInfo, policyNote: policyNote, settleLine: settleLine, aciPoints: aciPoints, sameDebtName: sameDebtName, debtGeneric: debtGeneric, figureDebts: figureDebts, debtByFigures: debtByFigures, debtPrior: debtPrior, debtCands: debtCands, deathSrcs: deathSrcs, DEATH_BORROW: DEATH_BORROW, quoteDebt: quoteDebt, isNum: isNum, r2: r2, norm: norm, fmtR: fmtR, fmtPct: fmtPct, fmtAci: fmtAci, aciShort: aciShort, matchChildren: matchChildren, matchDebts: matchDebts, debtKind: debtKind, pageShown: pageShown, pageWhy: pageWhy, fmtDiff: fmtDiff, show: show, lineVal: lineVal, active: active, activeLines: activeLines, totals: totals, sumLines: sumLines,
    insurerKey: insurerKey, subjectOf: subjectOf, acceptKey: acceptKey, stableAcceptKey: stableAcceptKey, otherSrc: otherSrc, unprintedOf: unprintedOf, policySummary: policySummary, policySummaryTotals: policySummaryTotals, figSnap: figSnap, addFigSrc: addFigSrc, figFileDate: figFileDate, settleLatest: settleLatest, settleStable: settleStable, settleLatestAll: settleLatestAll, figDiffText: figDiffText, figDiffLead: figDiffLead, anniversaryDue: anniversaryDue, FIG_WORD: FIG_WORD, totalCoversHeading: totalCoversHeading, totalCoversNote: totalCoversNote, lifeShort: lifeShort, retrOf: retrOf, retrText: retrText, TOTAL_COVERS: TOTAL_COVERS, POLICY_TOTAL: POLICY_TOTAL, RETR_LABEL: RETR_LABEL, isServicing: isServicing, servicingPolicy: servicingPolicy, servicingDiff: servicingDiff, servicingChanges: servicingChanges, quotes: quotes, allQuotes: allQuotes, policies: policies, policyTotals: policyTotals, groupItems: groupItems, hasGroupRisk: hasGroupRisk, groupTotals: groupTotals, investments: investments,
    personalInvestments: personalInvestments, shortfall: shortfall, compare: compare, pillars: pillarOfBlock };
});
