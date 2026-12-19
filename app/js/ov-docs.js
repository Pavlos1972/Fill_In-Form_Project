/* The Client Overview's documents (stage 4): a document is sorted into its block by its name, read (only when the adviser has switched reading on: it sends the document to Anthropic, so it is OFF until then) and
   what was read is put into the overview as rows that are amber "to check", each with the file it came from. With reading off the document is only recorded (and a quote started from the number and the date in
   its file name), and the figures are typed from it. Blocks 1, 3 and 8 follow the Fact Find: a document fills the details of an item that is already there and never adds or removes one.
   Everything read is a suggestion: nothing is ever marked "checked" here (docs/OVERVIEW-DATA-CONTRACT.md section 2). Loads in the browser (window.OV.docs) and in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./util.js'), require('./ov-schema.js'), require('./ov-calc.js'), require('./ov-store.js'));
  else { root.OV = root.OV || {}; root.OV.docs = factory(root.FF.util, root.OV.schema, root.OV.calc, root.OV.store); }
})(typeof self !== 'undefined' ? self : this, function (util, schema, calc, store) {
  var ENDPOINT = 'https://api.anthropic.com/v1/messages', API_VERSION = '2023-06-01';
  var BLOCK_LABEL = { followup: 'Follow-Up Summary Notes', policies: 'Current personal risk policies', fna: 'FNA quote', group: 'Group risk benefits', shortfallQuote: 'Shortfall quote', reduced: 'Reduced quote', comparative: 'Comparative quote', investments: 'Current investments', astute: 'Astute report', cmp: 'Change moment pay-out guide', proposed: 'Proposed investment', goals: 'Goal analysis report', other: 'Legacy protection plan', bremail: 'BrightRock email', counterletter: 'Counter offer letter', uwemail: 'Underwriter\'s e-mail', payback: 'Integrator PayBack statement',
    svFna: 'Servicing FNA quote', svShortfall: 'Servicing shortfall quote', svReduced: 'Servicing reduced quote', svIncrease: 'Straight increase quote', svChange: 'Servicing change quote', svReduction: 'Straight reduction quote' };
  var QUOTE_OF = { fna: 'fna', shortfallQuote: 'shortfall', reduced: 'reduced', comparative: 'comparative', svFna: 'svfna', svShortfall: 'svshortfall', svReduced: 'svreduced', svIncrease: 'svincrease', svReduction: 'svreduction', svChange: 'svchange' };

  /* ---------- sorting a document by its name ---------- */
  function two(n) { return (n < 10 ? '0' : '') + n; }
  /* The block a file belongs to, and what its name says: the quote number (6 to 12 digits), the date (dd.mm.yy). Returns null when the name does not say. */
  /* 1.7 (Paul, 25 November 14:55: "a mix"): a Review or Servicing folder directly inside a policy folder holds new review quotes AND paperwork about the change. A document there is a quote only when its NAME says so (a quote, a proposal, FNA, shortfall, reduced, a CP number);
     never a letter, a signed or accepted copy, an SROA or ROA, a premium increase, a schedule, an application, a form, a consent or the owner's manual. (1.8: a schedule or statement that the folder walk finds in a policy folder's Review folder is the policy's schedule candidate and never reaches this list; classify only sees what the walk did not take.) */
  var PAPERWORK = /signed|accept|letter|sroa|(^|[^a-z])roa([^a-z]|$)|premium increase|manual|owner|schedule|change ?of ?details|plan details|application|cancel|consent|terms|conditions|notice|invoice|receipt|e-?mail/;
  var WELCOME = /welcome[ _-]*(?:letter|pack)|policy[ _-]*welcome|acceptance[ _-]*letter|letter[ _-]*of[ _-]*acceptance|(^|[^a-z])welcome([^a-z]|$)/;          /* Studio 3.10.18 (item l) */
  var STRATEGY = /(investment|portfolio|wealth|asset)[ _-]*(strategy|allocation)|strategy[ _-]*(summary|document|report|overview)|portfolio[ _-]*(summary|overview|review|report)|model[ _-]*portfolio/;          /* Studio 3.10.18 (item o) */
  var QUOTEISH = /quote|proposal|illustration|(^|[^a-z])fna([^a-z]|$)|shortfall|reduced|(^|[^a-z])cp[\s_#:-]*\d{6,12}/;
  function reviewSegs(dirPath) { return String(dirPath == null ? '' : dirPath).split(/\s*\\\s*/).filter(Boolean); }
  /* A path with a segment that says schedule, statement or valuation is a schedule folder ("6. Policy Schedules\2026 - Review"): the folder says what its files are, so the rule does not apply there. */
  function inReviewOrServicing(dirPath) { var s = reviewSegs(dirPath); return s.some(function (g) { return /review|servic/i.test(g); }) && !s.some(function (g) { return /schedule|statement|valuation/i.test(g); }); }
  var REVIEW_KINDS = { fna: 1, shortfallQuote: 1, reduced: 1, comparative: 1, proposed: 1, investments: 1, policies: 1, svFna: 1, svShortfall: 1, svReduced: 1, svIncrease: 1, svReduction: 1, svChange: 1 };          // the rule may only touch what could be taken for a quote or a current policy / investment: never an e-mail, a pay-out guide, an Astute report, a goal report, follow-up notes or a group statement
  /* Studio 3.10.1 (Fix Skills chat, test of fef570a): an e-mail (.eml, .msg, or a .txt that says e-mail) whose name names Capital Legacy, or that sits in a Capital Legacy policy folder ("CL - PN<number>"), is paperwork:
     never a BrightRock e-mail, never read, listed unticked. Its "Ref" number is not a quote number. */
  var CL_DIR = /(^|\\)\s*cl\s*-\s*pn\s*\d+/i;
  function isMailName(fileName) { var n = String(fileName == null ? '' : fileName); return /\.(eml|msg)$/i.test(n) || (/\.txt$/i.test(n) && /e-?mail/i.test(n)); }
  function clPaperwork(fileName, dirPath) { var n = String(fileName == null ? '' : fileName).toLowerCase(); return isMailName(fileName) && (/capital[ _-]?legacy/.test(n) || CL_DIR.test(String(dirPath == null ? '' : dirPath))); }
  /* True for a document in a Review or Servicing folder whose name says it is paperwork about a change (never a quote): the list says so. */
  function reviewPaperwork(fileName, dirPath) { var low = String(fileName == null ? '' : fileName).replace(/\.[A-Za-z0-9]{2,5}$/, '').toLowerCase(); return inReviewOrServicing(dirPath) && PAPERWORK.test(low); }
  /* Round 2.0 (Paul, 25 November): a quote inside a policy folder of a LIFE policy is a SERVICING quote, tied to that policy, never a comparative quote. Its name says which: FNA, shortfall and reduced give the servicing FNA, shortfall and reduced quote; Increase gives a straight increase;
     Decrease or Reduction a straight reduction; Serv, Servicing, Service, Alteration or Amendment alone is a straight quote whose direction is told by its premium against the policy's when it is read (bare: true; up = increase, down = reduction, the same or unknown = increase, flagged).
     An investment, provident, pension, preservation or legacy policy folder is not a servicing folder (there is no servicing block for investments): its quotes stay as they were. One table. */
  var NOT_LIFE_FOLDER = /(^|[^a-z])(ra|invest(ment)?s?|tf|tax[\s-]*free|endowment|living annuity|unit trust|provident|pension|preservation|legacy)([^a-z]|$)/i;
  var SV_DEC = /decrease|reduction|(^|[^a-z])reduce([^a-z]|$)/, SV_INC = /increase/, SV_BARE = /(^|[^a-z])(serv|servicing|service|alteration|alterations|amendment)([^a-z]|$)/;
  var SV_OF_BLOCK = { fna: 'svFna', shortfallQuote: 'svShortfall', reduced: 'svReduced' };
  var COVER_PROPOSAL = /cover[ _\-\u2013\u2014]*proposal/;          // Studio 3.10.35: BrightRock's "Cover Proposal" (spaces, underscores or dashes between the words)
  /* Round 2.1 (Paul, 25 November 18:36): the new BrightRock quote naming guide. A quote is named  BR <Type> - <quote no> - R<premium> - dd.mm.yy - (<Initials Surname>)  with the Type one of FNA, Shortfall, Reduced, Quote, Serv FNA, Serv Shortfall, Serv Reduced, Serv Increase,
     Serv Decrease, or CMPO (the pay-out guide, with the SAME quote number as its quote), and  - SIGNED  at the end of the name of a signed copy. A name with Serv in front of its type is a servicing quote WHEREVER it sits (a servicing quote has its own block; its policy is tied from the folder's
     policy number, else the adviser chooses); a plain  BR Quote  is a comparative quote; a signed copy is told apart (classify's signed flag) and the pick list ticks it only when there is no unsigned copy of the same quote in the list. One table. */
  var SERV_NAMED = /(^|[^a-z])serv(?:ice|icing)?[\s_-]*(fna|shortfall|reduced|increase|decrease|reduction)([^a-z]|$)/;
  var SERV_NAMED_BLOCK = { fna: 'svFna', shortfall: 'svShortfall', reduced: 'svReduced', increase: 'svIncrease', decrease: 'svReduction', reduction: 'svReduction' };
  var SIGNED_WORD = /(^|[^a-z])signed([^a-z]|$)/;
  /* The guide ends a name with the client:  - (<Initials Surname>)  (before  - SIGNED  on a signed copy). A surname is not a word of the name: Vergara and Margaritis contain "rgar", Egarton "egar", a Mr Shortfalls "shortfall", a Mr Letterman "letter", and the
     substring tests below would class the quote as a goal report, a shortfall quote or paperwork. The bracket (two or more words of letters, never signed, accepted or copy) is cut out of the lower-case name before any test. */
  function withoutClient(low) { return low.replace(/\s-\s\((?![^)]*(signed|accept|copy))[a-z'\u2019.\-]+(?:\s+[a-z'\u2019.\-]+)+\)(?=\s*(?:-\s*signed\s*)?$)/, ''); }
  function servicingFolder(dirPath) {
    var segs = reviewSegs(dirPath); if (!segs.length) return false;
    var first = segs[0].trim();
    return !/^\d+\.\s/.test(first) && !/^(accepted )?quotes?(\s*\(.*\))?$|^comparative quotes?$/i.test(first) && !NOT_LIFE_FOLDER.test(first) && /\d{5,}/.test(first);          // a servicing quote is about ONE policy, so the folder must name it (its number); an older deal-style folder without a number keeps its quotes as new business
  }
  function servicingOf(low, dirPath, block, number) {
    if (!dirPath || !servicingFolder(dirPath) || (block && block !== 'comparative' && !SV_OF_BLOCK[block])) return null;
    if (SV_OF_BLOCK[block]) return { block: SV_OF_BLOCK[block] };
    var w = SV_DEC.test(low) ? 'svReduction' : SV_INC.test(low) ? 'svIncrease' : SV_BARE.test(low) ? 'bare' : '';
    /* Studio 3.10.35 (item 5 again, the Fix Skills chat's real test of 3.10.34): BrightRock's own name for a review proposal, "BrightRock - <Name>'s Cover Proposal - reference <CP>" (no FNA, reduced or shortfall word), in a policy folder is a
       SERVICING FNA quote by its name, its kind confirmed by its own pages when it is read (byPages: a reduced or shortfall proposal moves there); it was a comparative quote, and an earlier review's comparative quote is never ticked */
    if (!w && COVER_PROPOSAL.test(low) && number && !/(^|[^a-z])(fna|shortfall|reduced|col)([^a-z]|$)/.test(low)) return { block: 'svFna', byPages: true };
    if (!w || PAPERWORK.test(low) || !(QUOTEISH.test(low) || number)) return null;
    return w === 'bare' ? { block: 'svIncrease', bare: true } : { block: w };
  }
  var CL_FOLDER = /(^|[\\\/]\s*)(cl|capital\s*legacy)(\s+will)?\s*[-\u2013]\s*pn\s*\d{5,}/i, CHANGE_FORM = /change[ _-]*(of[ _-]*)?(form|request|instruction)|amendment[ _-]*form|alteration[ _-]*form/;
  /* Studio 3.10.26 (item 4): a PDF whose text comes out in a private font code (each character at U+F000 + its ASCII code, as Capital Legacy's letters do) is decoded by taking 0xF000 off; only when such characters are most of its letters. */
  function puaDecode(t) {
    var str = String(t == null ? '' : t), pua = (str.match(/[\uF020-\uF0FF]/g) || []).length, letters = (str.match(/[A-Za-z0-9]/g) || []).length;
    if (!pua || pua < letters) return str;
    return str.replace(/[\uF020-\uF0FF]/g, function (c) { var x = c.charCodeAt(0) - 0xF000; return x === 0x99 ? '\u2122' : String.fromCharCode(x); });          // 0x99 in the font = the TM sign
  }
  /* Studio 3.10.26 (item 4): a Capital Legacy Welcome Letter read on this computer from its (decoded) text: product, plan number, monthly premium, plan value, commencement date and the benefits listed with a rand amount. */
  function clPlanFromText(text) {
    var t = puaDecode(text), lines = t.split(/\r?\n/).map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean), out = { insurer: 'Capital Legacy', plan: [] };
    var R = '(R\\s?-?\\d[\\d\\s,]*(?:\\.\\d{1,2})?)', val = function (re) { for (var i = 0; i < lines.length; i++) { var m = re.exec(lines[i]); if (m) return m[1].trim(); } return ''; };
    var money = function (x) { var v = parseFloat(String(x || '').replace(/[R\s,]/g, '')); return isFinite(v) ? Math.round(v * 100) / 100 : null; };
    out.policyNo = val(/\b(?:plan|policy)\s*(?:number|no\.?)\s*[:\-]?\s*(PN\s*\d{5,}|\d{6,})/i).replace(/\s+/g, '') || ((/\bPN\s*(\d{5,})/i.exec(t) || [])[1] ? 'PN' + /\bPN\s*(\d{5,})/i.exec(t)[1] : '');
    /* Studio 3.10.26 (WR Skills Fixes 1's early check): the real letter prints a TABLE: "Product Name | Monthly Premium | Plan Value" then "<Product> | R 123.45 | R1 234 567.89"; "Commencement Date | yyyy-mm-dd";
       "Your total premium of R 123.45 will be debited". The product is the product name cell (e.g. Gold). */
    var tab = {};
    lines.forEach(function (l, n) {
      if (!/\|/.test(l) || n + 1 >= lines.length) return; var hd = l.split('|').map(function (c) { return c.trim().toLowerCase(); });
      if (!hd.some(function (h) { return /^(product\s*name|monthly\s*premium|plan\s*value|commencement\s*date)$/.test(h); })) return;
      if (hd.some(function (h) { return /\d/.test(h); })) return;          // a header row has no figures ("Commencement Date | 2019-03-01" is a pair, not a header)
      /* (C2) the table may have several rows ("Legacy Services | n/a | 3x Available", then "Gold | R 123.45 | R1 234 567.89"): the row whose premium is a rand amount; product, premium and plan value from that row */
      var pi = hd.indexOf('monthly premium'), vs = null;
      for (var r = n + 1; r < Math.min(lines.length, n + 6) && !vs; r++) { var row = lines[r].split('|').map(function (c) { return c.trim(); }); if (row.length < 2) break; if (pi < 0 || /^R\s?\d/.test(row[pi] || '')) vs = row; }
      if (!vs) return;
      hd.forEach(function (h, x) { if (vs[x] != null && vs[x] !== '' && tab[h] == null) tab[h] = vs[x]; });
    });
    var pair = function (re) { for (var n = 0; n < lines.length; n++) { var c = lines[n].split('|').map(function (x) { return x.trim(); }); for (var x = 0; x + 1 < c.length; x++) if (re.test(c[x])) return c[x + 1]; } return ''; };
    out.product = (tab['product name'] || val(/\b(?:product(?:\s*name)?|plan\s*type|plan\s*name)\s*[:\-]\s*(.+)$/i) || ((/(legacy\s+protection\s+plan|will\s+and\s+legacy[^\n|]*|legacy\s+plan)/i.exec(t) || [])[1] || '')).replace(/™/g, '').trim();
    out.premium = money(tab['monthly premium']) != null ? money(tab['monthly premium']) : money(val(new RegExp('\\b(?:monthly\\s*)?premium(?:\\s*\\(monthly\\))?\\s*[:\\-]?\\s*' + R, 'i')) || val(new RegExp('\\btotal\\s+premium\\s+of\\s+' + R, 'i')));
    out.planValue = money(tab['plan value']) != null ? money(tab['plan value']) : money(val(new RegExp('\\bplan\\s*value\\s*[:\\-]?\\s*' + R, 'i')));
    var dc = tab['commencement date'] || pair(/^commencement\s*date$/i) || val(/\b(?:commencement|start|inception)\s*date\s*[:\-|]?\s*(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4})/i);
    var di = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(dc), dd = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/.exec(dc);
    out.doc = di ? two(+di[3]) + '/' + two(+di[2]) + '/' + di[1] : dd ? two(+dd[1]) + '/' + two(+dd[2]) + '/' + dd[3] : '';
    /* Studio 3.10.27 (WR Skills Fixes 1): a benefit name only from a benefit TABLE row, never from a running sentence ("... accept your Application with restriction on the following Benefits: Immediate Liquidity of R16,302"):
       when the letter has cells, the row must be "<name> | R<amount>"; the name is short, has no colon and none of a sentence's small words */
    var piped = /\|/.test(t);
    var benName = function (nm, row) { var x = String(nm || '').replace(/\u2122/g, '').replace(/[\s|:\-]+$/, '').trim(); if (!x || /:/.test(x) || x.split(/\s+/).length > 6) return false; if (/\b(your|the|with|following|of|on|accept|application|restriction|will|be|is|are|to|we|you)\b/i.test(x)) return false; return !piped || /\|\s*R\s?\d/.test(row); };
    var inBen = false;
    lines.forEach(function (l) {
      if (/^benefits?\b/i.test(l)) { inBen = true; return; }
      if (inBen) { var m = new RegExp('^(.+?)\\s*[:\\-|]?\\s*' + R + '[\\s|]*$', 'i').exec(l); if (m && !/premium|plan value|total/i.test(m[1]) && benName(m[1], l)) out.plan.push({ name: m[1].replace(/\u2122/g, '').replace(/[\s|:\-]+$/, '').trim(), amount: money(m[2]), pct: null }); else if (out.plan.length) inBen = false; }
    });
    return out.policyNo || calc.isNum(out.premium) ? out : null;
  }
  /* Studio 3.10.47 (Paul's GO 15/12 09:40): an old overview or old Fact Find in the Load list says what it is (it showed "(undefined)": BLOCK_LABEL has no oldfig). Display only: how it is read is unchanged. */
  function oldLabel(fileName) {
    var n = String(fileName || ''), used = ': used only for a figure no newer document prints (the newest one only)';
    if (/fact ?find/i.test(n)) return 'earlier Fact Find' + used;
    if (/\.xls$/i.test(n)) return 'classic overview (.xls): cannot be read here, save it as .xlsx or PDF';
    if (/\.xlsx$/i.test(n)) return 'classic overview' + used;
    if (/^\s*WR\b/i.test(n)) return 'earlier overview' + used;
    return 'classic overview (PDF)' + used;
  }
  function classify(fileName, dirPath) {
    var n = String(fileName == null ? '' : fileName).replace(/\.[A-Za-z0-9]{2,5}$/, ''), low = withoutClient(n.toLowerCase()).replace(/presever/g, 'preserver'), m, date = '', number = '';
    if ((m = /(\d{6,12})/.exec(n))) number = m[1];
    if ((m = /(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{2}|\d{4})(?!\d)/.exec(n))) { var y = +m[3]; if (y < 100) y += 2000; date = two(+m[1]) + '/' + two(+m[2]) + '/' + y; }
    /* Studio 3.10.36 (D9, the Fix Skills chat's sweep: an empty quote '12112013' from 'FNA 12112013.pdf'): an 8-digit run that is a real date (ddmmyyyy, 1990 to this year), the only number in a name with no other date, is that DATE, never a CP number */
    if (!date && /^\d{8}$/.test(number) && (n.match(/\d{6,12}/g) || []).length === 1) { var dd8 = +number.slice(0, 2), mm8 = +number.slice(2, 4), yy8 = +number.slice(4); if (dd8 >= 1 && dd8 <= 31 && mm8 >= 1 && mm8 <= 12 && yy8 >= 1990 && yy8 <= new Date().getFullYear()) { date = two(dd8) + '/' + two(mm8) + '/' + yy8; number = ''; } }
    var block = null, viaReview = false, welcome = false;
    /* Studio 3.10.65 (Paul 19/12): an Astute Report Summary (its PDF or its data file) is NEVER a second Astute report, wherever it is saved: listed, never ticked; its data file gives the newest report's figures (summaryOf) */
    if (isAstuteSummary(fileName)) { var sumHome = !dirPath || /(^|\\)\s*_?summar(y|ies)\s*$/i.test(String(dirPath).trim()); return { block: 'astsum', number: '', date: date, label: (/\.json$/i.test(String(fileName)) ? 'Astute Report Summary data file: gives the figures of the Astute report it belongs to' : 'Astute Report Summary: its data file is used') + (sumHome ? '' : '; never read as a second Astute report: save it in 5. Astute\\_summaries'), viaReview: false, bare: false, signed: false, listOnly: true, astsum: true }; }
    if (clPaperwork(fileName, dirPath)) return null;                                                          /* Studio 3.10.1 (Fix Skills chat, test of fef570a): a Capital Legacy e-mail is paperwork, never a BrightRock e-mail */
    /* Studio 3.10.26 (item 4, WR Skills Fixes 1): in a Capital Legacy folder ("CL Will - PN<n>", "CL - PN<n>", "Capital Legacy - PN<n>") or naming Capital Legacy, the Welcome Letter IS the plan schedule; a change form is never one */
    var clCtx = CL_FOLDER.test(String(dirPath || '')) || /capital[ _-]?legacy/.test(low);
    if (clCtx && CHANGE_FORM.test(low)) return null;
    /* Studio 3.10.36 (E17, the Fix Skills chat's sweep: 'Lib ICB Payments - <no> - dd.mm.yy' made a policy row): a list of payments, a payment history or a debit-order advice is never a schedule, a quote or a policy */
    if (calc.paymentsList(low)) return null;
    if (calc.claimPaper(low)) return null;          // Studio 3.10.43 (5): a claim payment is never a policy
    if (clCtx && /welcome/.test(low)) return { block: 'other', number: (/pn[ _-]?(\d{5,})/i.exec(n) || /pn[ _-]?(\d{5,})/i.exec(String(dirPath || '')) || [])[1] || number, date: date, label: 'Legacy protection plan', viaReview: false, bare: false, signed: false, clWelcome: true };
    else if (/\.(eml|msg)$/i.test(String(fileName)) || (/\.txt$/i.test(String(fileName)) && /e-?mail|brightrock|\d{6,}/.test(low)) || /e-?mail/.test(low)) block = 'bremail';              // BrightRock's e-mail with the figures a quote does not print (round 4)
    else if (/cmpo|change[ _-]?moment/.test(low)) block = 'cmp';
    else if (/pay[ _-]?back/.test(low)) block = 'payback';          /* Studio 3.10.10 (row 11): a Discovery Integrator PayBack statement: a note on its policy, never cover */
    else if (SERV_NAMED.test(low)) block = SERV_NAMED_BLOCK[SERV_NAMED.exec(low)[2]];                        // round 2.1: BR Serv FNA / Shortfall / Reduced / Increase / Decrease: a servicing quote wherever it sits
    else if (/follow[ _-]?up|summary[ _-]?notes/.test(low) || (/transcript/.test(low) && !/fact ?find/.test(low) && !studioOwn(fileName))) block = 'followup';          // Studio 3.10.43 (7): a meeting transcript is read like the notes (its budget; the newest wins)
    else if ((/\.(xlsx|xls)$/i.test(String(fileName)) && (/overview/.test(low) || /^\s*\d+\.\s*overview\s*$/i.test(String(dirPath || '')))) && !studioOwn(fileName)) block = 'oldfig';          /* Studio 3.10.25 (item 4): the classic overview's Excel file at the top of 1. Overview, whatever its name */
    else if ((/\.(xlsx|xls)$/i.test(String(fileName)) && /overview/.test(low)) || (/\.pdf$/i.test(String(fileName)) && !studioOwn(fileName) && ((/overview/.test(low) && /overview/i.test(dirPath || '')) || (/fact ?find/.test(low) && /fact ?find/i.test(dirPath || ''))))) block = 'oldfig';          // Studio 3.2 (item 2): an OLD overview (Excel or PDF) or an old Fact Find PDF: read only for a figure the schedule or quote does not print                           // the Follow-Up Appointment Summary Notes of a later meeting (2. Fact Find folder)
    else if (/rgar|egar|goal[ _-]?analysis|goal[ _-]?report|retirement goal|education goal/.test(low)) block = 'goals';
    else if (/(^|[^a-z])fna([^a-z]|$)/.test(low)) block = 'fna';
    else if (/shortfall/.test(low)) block = 'shortfallQuote';
    else if (/reduced/.test(low)) block = 'reduced';
    else if (/^\s*br[\s_-]+quote([^a-z]|$)/.test(low)) block = 'comparative';                                  // round 2.1: BR Quote - ... is a comparative quote (the new naming guide)
    else if (/astute/.test(low)) block = 'astute';
    else if (/capital[ _-]?legacy|legacy[ _-]?protection[ _-]?plan/.test(low) || /^\s*cl[\s_-]+ps([^a-z]|$)/.test(low) || (/(^|[^a-z0-9])pn[ _-]?\d{6,}/.test(low) && !/welcome|letter|(^|[^a-z])will([^a-z]|$)|testament/.test(low))) block = 'other';          // a welcome letter or the will itself is never the plan schedule          // Studio 3.10.7 (item B): a Legacy Protection Plan or a PN<number> file anywhere in the folder          // Studio 3.10.1: a "CL PS - PN<number>" plan schedule too          // Studio 3.7 (item 9): a Capital Legacy document goes to the will line, never to Current personal risk policies
    else if (WELCOME.test(low) && !/(^|[^a-z])will([^a-z]|$)|testament|legacy/.test(low)) { block = 'policies'; welcome = true; }          /* Studio 3.10.18 (item l): an insurer's welcome / acceptance letter always registers an item */
    else if (calc.CREDIT_LIFE.test(low)) block = 'policies';          /* Studio 3.10.17 (h): a credit life / debt protection statement is a risk policy, never an investment (its "statement" word put it there) */
    else if (/group|funds ?at ?work|benefit statement|membership certificate|provident|pension|preservation|retirement fund|umbrella fund|fund booklet|member booklet|benefit booklet|alex(ander)?[ _-]?forbes/.test(low)) block = 'group';          // Studio 3.7 (item 3): a fund administrator's statement (Alex Forbes) is a retirement fund document, never an investment          // a provident, pension or preservation fund statement is a group-block document (Paul, 25 November)
    else if (/(optimal|tax[ _-]?free|retirement annuity|endowment|unit trust|living annuity|investment).*(quote|proposal|illustration)|(quote|proposal|illustration).*(optimal|tax[ _-]?free|retirement annuity|endowment|living annuity)/.test(low)) block = 'proposed';
    else if (/(momentum|sanlam|discovery|liberty|old mutual|hollard|assupol|metropolitan|absa|bidvest|clientele).*(quote|proposal|illustration)|comparative/.test(low)) block = 'comparative';
    else if (/schedule|policy|(^|[^a-z])ps([^a-z]|$)/.test(low)) block = 'policies';
    else if (/(liberty|momentum|sanlam|discovery|old mutual|hollard|assupol|metropolitan|clientele|bidvest|generali|santam).*(protector|lifestyle|life plan|life cover|plan|cover|benefit)/.test(low)) block = 'policies';          // an insurer's product name
    else if (/investment|s(a)?tatement|(^|[^a-z])(ra|irr|is)([^a-z]|$)|retirement annuity|tax.?free|endowment|unit trust|fund value/.test(low)) block = 'investments';          // "satatement" is how one real file spells it; IRR is an investment report, IS an investment statement
    if (!block && dirPath) {                                                                                 // the name does not say: the folder it sits in does (6. Policy Schedules, the Astute folder)
      var dl = String(dirPath).toLowerCase();
      if (/polic(y|ies)[ _-]*schedule|(^|[^a-z])schedules?([^a-z]|$)/.test(dl)) block = 'policies'; else if (/astute/.test(dl)) block = 'astute';
    }
    if (dirPath && !welcome && (block === 'investments' || block === 'policies')) {                                       // round 1.5: a quote is never a CURRENT investment or policy because its name has no "quote" in it: a file inside a folder called Comparative Quotes, Quotes or Quotes (Accepted) stays a quote
      var segs = String(dirPath).split(/\s*\\\s*/);
      if (segs.some(function (g) { return /^(\d+\.\s*)?comparative quotes?(\s*\(.*\))?$/i.test(g.trim()); })) block = 'comparative';
      else if (segs.some(function (g) { return /^(\d+\.\s*)?(accepted )?quotes?(\s*\(.*\))?$/i.test(g.trim()); })) block = block === 'investments' ? 'proposed' : 'comparative';
      /* (a Review or Servicing folder: handled below, 1.7) */
    }
    if (dirPath && !welcome && (!block || REVIEW_KINDS[block]) && inReviewOrServicing(dirPath)) {                                                              // 1.6 and 1.7: a document in a folder named Review or Servicing
      var rsegs = reviewSegs(dirPath);
      var accQ = QUOTEISH.test(low) && rsegs.some(function (g) { return /^(\d+\.\s*)?quotes?\s*\(\s*accepted\s*\)$|^accepted quotes?$/i.test(g.trim()); });          /* Studio 3.10.52 (fault 4): in Quotes (Accepted) (also its '2026 - Servicing' year folder) a signed QUOTE is the client's accepted quote, never paperwork */
      if (PAPERWORK.test(low) && !accQ) block = null;                                                                  // never a quote: a letter, a signed or accepted copy, an SROA, a schedule, the owner's manual ...
      else if (rsegs.length > 1 && !/^\d+\.\s/.test(rsegs[0].trim()) && QUOTEISH.test(low) && (!block || block === 'investments' || block === 'policies')) block = 'comparative';          // directly inside a policy folder: its name says it is a quote, so it is a quote (of the policy's review)
      else if (block === 'investments' || block === 'policies') { block = 'comparative'; viaReview = true; }          // its name says investment or policy and nothing says quote: listed as a comparative quote by its folder, NOT ticked (an RA Review, a Review Valuation)
    }
    var sv = welcome ? null : servicingOf(low, dirPath, block, number), bare = false, byPages = false; if (sv) { block = sv.block; bare = !!sv.bare; byPages = !!sv.byPages; viaReview = false; }
    var accDir = reviewSegs(dirPath).some(function (g) { return /^(\d+\.\s*)?quotes?\s*\(\s*accepted\s*\)$|^accepted quotes?$/i.test(g.trim()); });          // Studio 3.10.35: a copy in "Quotes (Accepted)" is the client's signed copy of its quote: it marks that quote accepted (signedCopies), never a second quote
    if (STRATEGY.test(low) && !/(^|[^a-z])(fna|cp[\s_#:-]*\d{6,12})([^a-z]|$)/.test(low)) return { block: 'investments', number: number, date: date, label: 'Investment strategy summary', viaReview: false, bare: false, signed: false, listOnly: true };          /* Studio 3.10.18 (item o): an investment strategy / portfolio summary is listed, never ticked, never a quote card */                 // round 2.0: a quote in a life policy folder is a servicing quote
    return block ? { block: block, number: number, date: date, label: welcome ? 'Welcome letter' : block === 'oldfig' ? oldLabel(fileName) : (BLOCK_LABEL[block] || 'document'), viaReview: viaReview, bare: bare, byPages: byPages || undefined, signed: SIGNED_WORD.test(low) || (accDir && !!QUOTE_OF[block]), letter: welcome || undefined } : null;          // viaReview: it is a comparative quote only because it sits in a Review folder (its name says investment or policy): listed as one, NOT ticked (1.6)
  }
  /* The items of an overview (this one, or a saved one read from its .json) the policy folders are compared with: current policies (block 1), current investments (block 6), the provident and pension funds of the group block (kind 'group') and the legacy protection plan of
     block 11 (kind 'legacy', only once the Fact Find says the client has one). A folder's statement goes to the block of the item it is compared with (Paul, 25 November). Returns [{ kind: 'policies' | 'investments' | 'group' | 'legacy', who, product, no, ref }]. */
  function comparableItems(st) {
    var B = (st && st.blocks) || {}, out = [], list = function (b) { return (B[b] && B[b].items) || []; };
    list('policies').forEach(function (i) { if (i && !i.removed) out.push({ kind: 'policies', who: String(i.insurer || ''), product: String(i.product || ''), no: String(i.policyNo || ''), ref: i }); });
    list('investments').forEach(function (i) { if (i && !i.removed) out.push({ kind: 'investments', who: String(i.provider || ''), product: String(i.product || ''), no: String(i.policyNo || ''), ref: i }); });
    list('group').forEach(function (i) { if (i && !i.removed && /provident|pension/.test(String(i.kind || ''))) out.push({ kind: 'group', who: String(i.provider || ''), product: String(i.kind || ''), no: '', ref: i }); });                       // a provident or pension fund: a statement goes to the group block
    list('other').forEach(function (i) { if (i && i.key === 'legacy' && (String(i.company || '').trim() || i.wr)) out.push({ kind: 'legacy', who: String(i.company || ''), product: 'legacy', no: String(i.policyNo || ''), ref: i }); });          // the legacy protection plan of block 11, once the Fact Find says the client has one
    return out;
  }

  /* ---------- reading with Claude (only when switched on) ---------- */
  var RULES = 'Answer with ONE JSON object and nothing else. Amounts are plain numbers in rand (no R, no spaces, no commas); percentages are plain numbers (10 means 10%); dates are dd/mm/yyyy. Copy only what the document says: if you cannot find ' +
    'a figure, write null, never a guess. Write "N/A" only where the document marks a cell as not applicable. Do not add, work out or round anything.' +
    ' LANGUAGE (Studio 3.10.18, Paul\'s rule): every text you return (product, benefit names and descriptions, extras, terms, aciText, abiText, notes) is in ENGLISH: a document printed in Afrikaans is translated, never copied, and its figures are copied exactly as printed; use the insurer\'s own English names: ' +
    calc.AF_EN.slice(0, 16).map(function (p) { return p[0] + ' = ' + p[1]; }).join('; ') + '.' +
    ' BENEFIT INCREASE IN WORDS (Studio 3.10.18): when the yearly benefit (cover) increase is printed as WORDS (CPI, inflation, inflation-linked, VPI / Inflasie-gekoppel), give "abi": null and "abiText": the increase in a few words, e.g. "CPI p.a.", "CPI + 1%", "Inflation-linked"; a number ("0% p.a.", "5%") stays a number in "abi".';
  var LINE = '{ "type": "household" | "child" | "debt" | "death" | "dread" | "other", "label": "text", "term": "text as printed", "name": "child first name, EXACTLY as printed for THIS child (each child has its own name: never repeat one child\'s name on another child\'s line)", "sname": "child surname", "age": n (the child\'s age as printed for THIS child, or null), "debt": "debt name as printed", "bank": "bank", "accelerated": true | false | null, ' +
    '"life": { "lump": n, "monthly": n }, "sev": { "lump": n }, "lsd": { "lump": n, "monthly": n }, "ip": { "monthly": n }, "premium": n (Studio 3.10.32: THIS line\'s own premium when the document prints a premium column; a premium is NEVER an income portion: never put it in any "monthly"), "waiting": "text as printed", "abi": n | "Not found", "tracker": n (this need\'s OWN need-specific tracker or extra benefit increase as printed, 0 when it has none; null when not printed) }';
  /* Studio 3.5.1 (Paul 16:23): whether the document itself says it has a change moment pay-out; the glossary's definition is never a statement */
  var CMP_Q = 'CHANGE MOMENT PAY-OUT (BrightRock): search EVERY page of the document for an explicit statement about THIS document\'s change moment pay-out; the glossary or a definition of what a change moment pay-out is, is NOT a statement. Give "cmpStatus": "has" when it says the pay-out applies or prints its value, "none" when it says there is no change moment pay-out or that the cover does not qualify for one, "not stated" when it says neither; and "cmpReason": the reason it gives when there is none, as printed, else null.';
  /* Studio 3.5.6 (Paul, 3 December): BrightRock's grid has no severe illness column, so every BrightRock reading is told what its column groups are and where the additional expense (dread) amount goes. */
  var BR_GRID = 'BRIGHTROCK GRID: a BrightRock Cover Summary, cover proposal or quote shows its needs in a grid headed "Cover for an illness or injury with a financial impact" with THREE column groups: "That you can recover from" = the INCOME PROTECTOR (ip), ' +
    '"That\'s permanent" = LUMP SUM DISABILITY (lsd), "That\'s caused by death" = LIFE COVER (life). There is NO severe illness column. The ADDITIONAL EXPENSE NEEDS (DREAD) row is ALWAYS SEVERE ILLNESS: give its amount in sev.lump ' +
    'WHATEVER column it is printed under (BrightRock usually prints it under "That\'s permanent"), and write "N/A" in that line\'s life, lsd and ip; never give the dread amount as lump sum disability, life cover or income protector. ' +
    'EACH PILLAR BY ITS COLUMN HEADING (Studio 3.10.24): copy every cell under its OWN column heading; a cell printed R0 or R0.00 is 0, never the amount of the column next to it. The HOUSEHOLD line\'s "That\'s permanent" amount is lump sum disability (lsd) and NEVER goes into life; its life cover is only the amount printed under "That\'s caused by death" (often R0).';
  var UW_TERMS = '"uwTerms": the document\'s own UNDERWRITING TERMS: { "status": "printed" when it prints an Underwriting terms grid with at least one additional charge (loading) or exclusion, "none" when it prints the grid and every Additional charge and every Exclusions cell says No (or Not selected), "absent" when the WHOLE document was read and it has no Underwriting terms section, "unreadable" when a page could not be read at all, "unreadablePages": [ n ] (the pages of THIS file that could not be read, the first page is 1), "termsPage": n (the page of the grid) or null, "exclusionsPage": n or null, "cells": [ { "need": "needs" | "dread", "column": "recover" | "permanent" | "death", "loading": n (the additional charge in percent, or null when it says No), "exclusions": [ "the exclusion numbers printed in that cell, as printed, for example 4*" ] } ], "exclusions": [ { "no": "the exclusion number as printed", "type": "the type as printed, for example Medical", "what": "what it means, copied in the insurer\'s own words", "page": n } ] }. ' +
    'READ EVERY PAGE, including a SCANNED page that is only a picture (read the picture): never skip a page because it has no text. The grid\'s ROWS are the need groups: "needs" = household, childcare, healthcare, debt and death-related needs; "dread" = additional expense needs. Its COLUMN GROUPS: "recover" = that you can recover from; "permanent" = that\'s permanent; "death" = that\'s caused by death. Give a cell only where the grid prints a loading or an exclusion. The exclusion number printed inside the paragraph that explains it is never part of "what". Never guess.';
  /* Studio 3.10.17 (h, the Fix Skills chat, Paul's GO 13:23): a credit life / debt protection plan is a RISK policy, read by its own words */
  var CREDIT_Q = 'CREDIT LIFE (Studio 3.10.17): if this document is a CREDIT LIFE, debt protection, loan protection, balance protection or account protection policy (a plan schedule or annual statement whose covered events are life cover and disability and whose cover is the outstanding balance of a credit agreement or loan, or its instalments), it is a RISK policy, never an investment or a fund: return { "creditLife": true, "provider": "the insurer as printed", "product": "text", "policyNo": "text" } and nothing else. ';
  var CREDIT_P = 'CREDIT LIFE (Studio 3.10.17): when the schedule or statement is a CREDIT LIFE, debt protection, loan protection, balance protection or account protection policy (its cover is the outstanding balance of a credit agreement, or its instalments), give "creditLife": true, "facility": "the credit facility it covers as printed, e.g. Home loan, Credit card, Personal loan", "lender": "the bank or lender as printed", and the four "benefits" as WORDS: life "Outstanding balance of <facility>", lsd the same when permanent disability is covered, ip "Instalments for up to 12 months" (or as printed) when temporary disability is covered, sev "N/A" unless printed; give NO line amounts unless the document prints a rand sum assured; "premium": the rand premium only when printed, else null and "premiumRate": the rate as printed (e.g. "R2.50 per R1000 of the average balance"); never work out a figure and never give a fund value. ';
  /* Studio 3.10.18 (items l and n): what the policy reading is told about a welcome letter and about extra benefits with a R0.00 premium */
  var LETTER_P = 'WELCOME LETTER (Studio 3.10.18): when the document is an insurer\'s welcome or acceptance letter, give "letter": true and "letterDate": "dd/mm/yyyy (the date printed on the letter)"; for an investment, endowment, savings or focussed investment plan give "docKind": "investment plan", "product", "policyNo" (the contract number), "premium" (the monthly premium), "doc" (the start date), "premiumTerm" (the premium end date or term as printed), "escalation" (the yearly premium increase as printed); a letter for a risk policy is read as a policy, as below. ';
  var CLAIM_P = 'CLAIM PAYMENT (Studio 3.10.43): when the document is a claim payment letter or statement (a claim paid out, an income disability / ICB payment, a once-off claim pay-out), it is NOT a policy schedule: give only "claim": true and nothing else. ';
  var EXTRA_P = 'EXTRA BENEFITS WITH A R0.00 PREMIUM (Studio 3.10.18): a benefit printed with a cover amount and a premium of R0.00 (e.g. a vitality fund, a cash conversion benefit) and a benefit with a premium but no cover amount are each their own entry in "extras" with "lump" (its cover amount), "monthly" and "premium" (0 for R0.00) as printed: NEVER drop one, NEVER add one into a line or the life cover unless the schedule\'s own printed total includes it. ';
  var SPECS = {
    /* Studio 3.10.1 (Paul 08/12 11:21): a Capital Legacy (or other legacy / estate) plan schedule: the Plan Summary pages only (2 and 3); never the medical questions, remuneration or FAIS pages */
    legacy: 'This is a legacy (estate protection) plan schedule, for example a Capital Legacy plan underwritten by Guardrisk Life. Read ONLY its first pages and its Plan Summary (usually pages 2 and 3); ignore pages of medical questions, remuneration and FAIS disclosures. Return { "insurer": "the plan provider, e.g. Capital Legacy", "product": "the plan name as printed, e.g. Platinum Legacy Protection Plan", "underwriter": "the underwriter as printed, e.g. Guardrisk Life", "policyNo": "the plan number as printed, e.g. PN12345678", "doc": "dd/mm/yyyy (the start / commencement date)", "scheduleDate": "dd/mm/yyyy (the date of this schedule)", "broker": "the Referrer or broker printed on page 1, as written", "premium": n (the monthly premium), ' +
      '"plan": [ { "name": "each benefit exactly as the Plan Summary prints it, e.g. Fee Indemnification, Immediate Liquidity, Estate Overheads Protector, Estate Gap Cover (Integrated)", "amount": n (its benefit amount), "pct": n (only for Fee Indemnification: the fee indemnity percentage, else null) } ], "planValue": n (the plan value printed under the benefits), "term": "the term as printed, e.g. Whole of life", "increases": "the premium increases as printed, e.g. Not guaranteed", "capitalisation": "the capitalisation benefits as printed, or null", "beneficiary": { "name": "the beneficiary of Immediate Liquidity as printed", "pct": n } or null }. Only what the schedule prints; null for anything that is not there. Never guess.',
    quote: 'EFFECTIVE DATE (Studio 3.10.53): give "effective": "dd/mm/yyyy", the date this quote\'s cover or change takes effect exactly as printed (e.g. "Date the policy changes will take effect: 1 February 2027" = "01/02/2027"; a printed commencement or start date of the proposed cover), else null; never the quote\'s own date. ' + 'POLICY FEE (Studio 3.10.14, Paul\'s rule): BrightRock prints "Total premium (including the policy fee)" and may also print "Total premium (excluding policy fee of R20.00)". Give "premIncl": the total premium INCLUDING the policy fee exactly as printed (null when the document prints no such total), "premExcl": the total premium EXCLUDING the policy fee exactly as printed (null when it prints none), "policyFee": n, the policy fee it prints (20 from "excluding policy fee of R20.00"), or null when it prints none, and "premium": the total premium including the policy fee when it is printed, else the total premium as printed. NEVER add or subtract a fee yourself. This is an insurance quote (BrightRock or another insurer). Return { "insurer": "text", "number": "the quote or CP number as printed", "date": "dd/mm/yyyy", "rates": "Non-smoker rates or Smoker rates: (Studio 3.9.3) the smoker status in ANY form it is printed, scanned pages included: a rates line, "Smoker status: Non-smoker", or the life assured\'s own line such as "Name: <name> (male, non-smoker)" (often on page 1): return it as "Non-smoker rates" or "Smoker rates"; null only when nothing on the document says it", "aci": n (the yearly premium increase as a number), "aciText": "the yearly premium increase EXACTLY as the quote words it, for example 7.5% + age rater, or CPI + 2%; null when the quote only gives a figure", "premium": n (the total monthly premium), ' +
      '"abi": n (only when the quote prints ONE annual benefit increase for the whole quote), "baseIncrease": n (the yearly BASE benefit increase printed once for the whole quote, e.g. 3; never the yearly premium increase), "servicing": true | false (true when the quote is for a policy the client already has, a review or servicing quote; false for new business), "proposalKind": "fna" | "reduced" | "shortfall" | null (Studio 3.10.35: what the document ITSELF calls this quote or proposal: a needs analysis, FNA or full needs-based cover proposal = "fna"; a reduced cover proposal = "reduced"; a shortfall proposal = "shortfall"; null when it does not say), "disabilityAge": n (the age lump sum disability and the income protector run to), "lines": [ ' + LINE + ' ], "printedTotals": { "life": { "lump": n, "monthly": n }, "sev": { "lump": n }, "lsd": { "lump": n, "monthly": n }, "ip": { "monthly": n } } }. ' +
      'Each need (household, each child, each debt, death-related needs, additional expense needs / dread) is one line; the monthly figure printed under a lump sum is "monthly". A child line has the child\'s name and surname; a debt line the debt\'s name and the bank. ' +
      'EACH CHILD HAS ITS OWN FIGURES (Studio 3.10.11): on "About the cover" a child\'s figures line is printed just ABOVE its "Child: <name>" line, and the detail pages repeat it per child as "Child <name> <surname> ... R<permanent> or R<death> / R<monthly> monthly"; tie each child\'s figures to THAT child\'s name and check them against its detail page; never give two children one set of figures. ' +
      'For a household, child or death-related line give the lump sum in life.lump and, in life.monthly, the INCOME PORTION p.m. printed with it (0 when the lump sum is 0; for the death-related line null when the document does not print its income portion, never 0: a BrightRock quote does not print it). For a debt line give the debt cover in life.lump and the debt\'s MONTHLY INSTALMENT in life.monthly. The additional expense needs (dread) line has ONLY a severe illness amount, in sev.lump: leave its life cover empty. ' +
      'A debt line has ONE instalment: give it in life.monthly AND, when the quote prints it, in lsd.monthly too (the same figure). For another insurer\'s quote whose ACI wording is long, also give "aciPoints": ONE to THREE very short points (at most 40 characters each); never a paragraph. ' +
      'Never copy a figure from anywhere but the quote; write null for a figure the quote does not print. ' +
      'EVERY need line (household, each child, each debt, death-related needs, additional expense needs / dread) says whether its cover is ACCELERATED ("accelerated": true: it is paid out of, and reduces, the life cover) or STANDALONE ("accelerated": false: a separate benefit on top of the life cover); BrightRock prints it in brackets after the need\'s name, for example HOUSEHOLD (Standalone), CHILD CARE - name (Standalone), DEATH RELATED NEEDS (WOL - Standalone), ADDITIONAL EXPENSE NEEDS (DREAD) (Standalone): copy it exactly; when the quote does not say, write null. ' +
      'EVERY line has its own "abi": the annual benefit increase of that need, as a number, and its own "tracker" (the need-specific tracker on top of the base increase: the ABI of a need is the base increase plus its tracker, e.g. 3% + 2% = 5%; a tracker of 0% gives 3%). The yearly premium increase is the ACI, never the base increase. BrightRock prints it for each need, or once for the whole quote: when it is printed once, copy it onto every line it covers (and also give it as "abi" of the quote). ' +
      'When the quote prints no annual benefit increase for a line, write "Not found" in that line\'s "abi", never null. Severe illness has an amount only on the lines where the quote gives one (the additional expense needs line); leave it null on the others. ' +
      'For a quote that does not list needs separately (other insurers), give one line of type "other" for each benefit with its label. printedTotals is only a figure the document itself LABELS as a total (Total, Total cover); never one need\'s own figure (the household\'s monthly figure is not a total); leave it null if it prints none. ' +
      'Also give the quote\'s own Underwriting terms page (Studio 3.9): it is kept APART from the quote\'s terms (a counter offer\'s loadings and exclusion numbers still come from its letter only) and tells the client\'s CURRENT POLICY its loadings and exclusions. ' + UW_TERMS + ' ' +
      CMP_Q + ' ' + BR_GRID,
    policy: CLAIM_P + LETTER_P + EXTRA_P + CREDIT_P + 'POLICY FEE (Studio 3.10.14, Paul\'s rule): BrightRock prints "Total premium (including the policy fee)" and may also print "Total premium (excluding policy fee of R20.00)". Give "premIncl": the total premium INCLUDING the policy fee exactly as printed (null when the document prints no such total), "premExcl": the total premium EXCLUDING the policy fee exactly as printed (null when it prints none), "policyFee": n, the policy fee it prints (20 from "excluding policy fee of R20.00"), or null when it prints none, and "premium": the total premium including the policy fee when it is printed, else the total premium as printed. NEVER add or subtract a fee yourself. PREMIUM STRUCTURE (Studio 3.10.13, Paul\'s rule): the "Premium structure" (also printed as premium pattern, premium escalation or premium increase) holds BOTH the ACI and the ABI. The premium pattern is the ACI: give it in "aciText" in a few words, e.g. "Age rated", "10% fixed", "7.5% + age rated" ("AGE" over "LIFE COVER RATED" on two lines is "Age rated"). The cover or benefit increase (e.g. "Cover Increase 7 %", benefit increase, cover escalation) is the ABI: give it in "abi" as a number (7), NEVER in "aciText". Also give "premiumStructure": the Premium structure line exactly as printed (both lines when it is split), or null. '+ 'CELLS (Studio 3.10.10, Paul\'s rule): a line\'s "waiting" is ONLY the income protector\'s own waiting period as a number and unit (e.g. "1 month"): never two periods joined, never the words waiting period (another benefit\'s period goes in that benefit\'s own entry); "aciText" is what the schedule says about PREMIUM increases only (e.g. "10% fixed" or "age rated"); a COVER or benefit increase (e.g. Cover Increase 5 %) is the ABI: give it in "abi" as a number, never in aciText. ' + 
      'DISCOVERY (Studio 3.10.10): a Discovery schedule comes in two layouts. The OLD Classic Life Plan prints a Principal life grid (Basic Fund, Financial Integrator, Cover Integrator, Total benefit amount, Monthly premium), Automatic benefits, a loadings table in rand per benefit (Health, Occupation, Hazardous, COVID-19) and Risk benefit exclusions. The NEW 2026 Policy Schedule prints a Benefit summary, Principal Details (start date, funding pattern, ABI, ACI, paid-up, integration type), BENEFIT DETAILS (cover and monthly premium), Personal details (owner, owner type, assurance type) and BENEFIT LOADINGS (rate and cost). For a Discovery policy: LIFE COVER is the TOTAL benefit amount (Basic Fund + Financial Integrator + Cover Integrator), NEVER the Basic Fund alone; on the old layout also give "lifeParts": [{ "name": "Basic Fund" | "Financial Integrator" | "Cover Integrator", "amount": n }] as printed (null when only one amount is printed); the new layout: the Life Cover / Life Fund amount. PREMIUM is the Total monthly premium / Total monthly Integrated risk premium, including loadings and any paid-up premium; NEVER a Non-Integrated or Illustrative Bank Integrate figure; give "paidUpPremium": n when the total includes a paid-up premium, else null. A Non-Accelerated Severe Illness benefit is severe illness with "accelerated": false on the line (an Accelerated one true). OWN ITEMS, never cover and never in a line or any figure: give "ownItems": [{ "name": "as printed (Vitality Fund, Cash Conversion option, Default Cash Conversion, Paid-up option or benefit, Immediate Expense Benefit, PayBack paid to date)", "amount": n or null, "monthly": n or null, "endDate": "dd/mm/yyyy or null", "note": "short, as printed, or null" }]. Give "ownerType" (the owner type as printed, e.g. Natural person, Company) and "assuranceType" (e.g. Personal Assurance, Key Person, Buy and sell, Contingent liability) when printed; a Business Life Plan, a company owner or a Key Person / Buy and sell / Contingent liability assurance type is business cover ("purpose" as printed). Give "premiumSteps": [{ "from": "dd/mm/yyyy", "premium": n }] when the schedule prints future premium steps, else null. ACI and ABI: "aciText" and "abiText" in the schedule\'s own words. LOADINGS AND EXCLUSIONS: give "termsLines": ["one line per loading (benefit, type, rate and/or rand cost) and per exclusion, exactly as printed"], "termsPage": n (the page they are on), and "termsStatus": "terms" when any are printed, "standard" when the schedule says standard rates and none are printed, else null; a standard pre-existing exclusion (Automatic Child Severe Illness, ParentCare) is copied as printed; never make one up. BROKER: the old layout names the financial adviser on the cover letter: give it in "broker"; when the schedule prints no broker or adviser at all, give "brokerPrinted": false. ' + 
      'WHOLE OF LIFE (Studio 3.10.7): a cease date printed as 99/99/9999 means whole of life: write the term as "Whole of life (WOL)" and never write 99/99/9999 or "no cease date" anywhere. ' + 'EXTRA BENEFITS (Studio 3.10.3): list every OTHER benefit the schedule prints, per life, that is not life cover, severe illness, lump sum disability or the income protector itself (e.g. a Retrenchment Protector, with its own monthly amount) in "extras": [{ "name": "the benefit\'s name exactly as printed", "monthly": n or null, "lump": n or null, "period": "its term or payment period as printed", "wording": "the schedule\'s own short description", "lifeAssured": "the life it covers, as printed" }]; NEVER add such a benefit into the income protector figure or any line; read the page images when the text layer is garbled' + 'POLICY FEE (Studio 3.10.2): give "premium" exactly as the schedule prints the total premium, and "policyFee": n, the policy fee it prints (BrightRock prints a premium excluding a policy fee of R20.00: give 20), or null when it prints none. This is a policy schedule from ANY insurer. OWNER AND PURPOSE (Studio 3.10, item 10): give "owner": the policy owner (or payer) exactly as printed, or null, and "purpose": "keyman" | "buy and sell" | "contingent liability" | "business assurance" when the schedule says the policy is one of these, else null; never guess. JOINT LIFE (Studio 3.10): when ONE schedule covers TWO lives assured (one policy number), give "joint": { "lives": ["each life assured EXACTLY as printed, with title and initials"], "premiumPerLife": [{ "life": "name", "premium": n }] ONLY when the schedule prints a premium per life, else null }, give each life\'s benefits as lines of their own with "lifeAssured": "that life\'s name EXACTLY as printed, with its title and initials (e.g. MR R SURNAME)", and give "premium" as the ONE premium printed for the policy; when the text layer is garbled or empty, read the PAGE IMAGES. Return { "docKind": "personal policy" when it is a policy the CLIENT owns (a schedule, cover summary or contract), or "group benefit statement" / "retirement fund statement" when it is an employer\'s group risk benefit statement, a membership certificate or a pension / provident / umbrella fund statement (then the other fields may be null), "insurer": "text", "product": "text", "policyNo": "text", "quoteNo": "the cover proposal (CP) number the policy was issued from, when the schedule prints one, else null", "doc": "dd/mm/yyyy (date of commencement)", "scheduleDate": "dd/mm/yyyy (the date printed on the schedule itself, or null)", "rates": "the rates the schedule prints, e.g. Non-smoker rates or Smoker rates; (Studio 3.9.3) the smoker status in ANY form it is printed, scanned pages included: a rates line, "Smoker status: Non-smoker", or the life assured\'s own line such as "Name: <name> (male, non-smoker)" (often on page 1): return it as "Non-smoker rates" or "Smoker rates"; null only when nothing on the document says it", "premium": n (monthly), "aci": n, "aciText": "the yearly premium increase as the schedule words it: a fixed increase as e.g. 10% fixed, an age-rated one as e.g. 7.5% + age rated, or null (never the yearly base increase)", "abi": n, "baseIncrease": n (the yearly BASE benefit increase printed for the policy, e.g. 3), "ipAge": n (the age disability and income cover run to: 65 unless the schedule says 70), "ceded": true only when the schedule says the policy or a benefit is ceded, else false, "broker": "the broker or financial adviser the schedule names as broker on record, as printed, or null", "benefits": { "life": "...", "sev": "...", "lsd": "...", "ip": "..." }, "lines": [ ' + LINE + ' ], "printedTotals": { "life": { "lump": n, "monthly": n }, "sev": { "lump": n }, "lsd": { "lump": n, "monthly": n }, "ip": { "monthly": n } } or null (only a figure the schedule itself LABELS as a total; never one need\'s own figure, such as the household\'s monthly) }. ' +
      '"aciPoints" is the yearly premium increase in ONE to THREE very short points, at most 40 characters each, the gist only (for example "Reviewed yearly after year 1", "Extra cover priced pro rata"); NEVER a paragraph; null when the schedule only gives a percentage. ' +
      'The four "benefits" are the NAME of each benefit exactly as the schedule prints it, for ANY insurer, kept short (at most about 45 characters, e.g. "Absolute Protector Plus (OOD)", "Living Lifestyle Plus (WOL)", "Income Protector"; leave out wording after a dash such as "- Payable Monthly Within The First 24 Months"), no amounts, null for a benefit the policy does not have (Studio 3.10.11). ' +
      'Life cover: whole of life or term, and to what age. Severe illness: the product name and type (for example Living Lifestyle Plus), standalone or accelerated, a top-up and an extended option if there are any, whole of life. ' +
      'Lump sum disability: the product name (for example Absolute Protector Plus), OOD (own occupation) or AOD/OD, accelerated or standalone, to what age (for example 65). ' +
      'Income protector: for example payable for the first 24 months, or after 24 months to age 65, with the waiting period. Say only what the schedule says. ' +
      CMP_Q + ' ' + BR_GRID + ' ' + UW_TERMS + ' ' +
      'ANNUAL BENEFIT INCREASE (Studio 3.7): a BrightRock schedule prints, NEED BY NEED, the annual (yearly) benefit increase of each need (in the cover summary or the benefit details pages; e.g. 5% for child care, 0% for a debt, 3% for death-related and additional expense needs). Search EVERY page and give it in each line\'s "abi" exactly as printed for THAT need; 0 is a value (a debt\'s 0% is written 0, never null); write "Not found" only when the schedule prints no increase for that need. ' +
      'The need-by-need lines (types household, child, debt, death, dread) belong ONLY to a BrightRock policy: for a BrightRock policy give one line for each need. For EVERY OTHER insurer (Liberty, Discovery, Old Mutual, Momentum, Sanlam, Hollard ...) a policy is ONE row with its benefits: give exactly ONE line of type "other", labelled with the product name, whose "life", "sev", "lsd" and "ip" cells hold the amounts of that policy\'s benefits (the lump sums, and the income protector a month). ' +
      'NEVER use the types household, child, debt, death or dread for a policy that is not BrightRock, whatever the schedule lists.',
    group: CREDIT_Q + 'This is a group risk benefit statement, a membership certificate or a pension / provident fund statement (it may be a scan or a print made of pictures: read the page images). Return { "provider": "text", "statementDate": "dd/mm/yyyy", "basis": "e.g. 1.5 x insurance salary", "paidBy": "employer" | "employee" | "both" | null, "monthlyCost": n (ONLY a premium or cost THIS document prints for the scheme, else null; never a premium from another policy), "ipWaiting": "text (ONLY the waiting period of THIS scheme\'s own INCOME disability / income protector benefit as printed; null when the scheme has no income benefit)", "aci": n, "abi": n, ' +
      '"salary": n (the annual benefit or pensionable salary as printed, or null), "life": { "amount": n, "endAge": "age or Whole of life as printed", "multiple": n (the death benefit as a multiple of salary when printed, e.g. 4 for 4x GLA, else null) }, "sev": { "amount": n, "endAge": "..." }, "lsd": { "amount": n, "endAge": "..." }, "ip": { "amount": n (a month), "endAge": "...", "period": "the initial period of the income disability benefit as printed, or null" }, "funeral": { "amount": n (the member\'s own funeral cover), "spouse": n, "children": n (ONE amount only when the certificate prints one amount for every child, else null), "childScale": [ { "band": "the age band exactly as printed, e.g. 14+, 6-13, 1-5, 0-11 months, Stillborn", "amount": n } ] (Studio 3.10.31: when the children\'s funeral cover is a SCALE BY AGE, one entry per band with its own amount; never run the figures of a column together into one number; null when there is no scale), "endAge": "..." }, "lsdWaiting": "the waiting period of the LUMP SUM disability benefit as printed (e.g. 6 months), or null", "value": n (fund value; NEVER the Single Payment / Single Premium / lump sum paid in: that goes in singlePremium (Studio 3.10.36)), "singlePremium": n or null (the Single Payment / Single Premium / lump sum paid in, as printed), "employerName": "the EMPLOYER (company) the statement or certificate is for, as printed, or null", "fundName": "the pension / provident / umbrella fund\'s own name, as printed, or null", "docType": "member" (a statement for THIS member: it prints the member\'s name or membership number and his or her OWN fund credit or benefit amounts, e.g. a Member Fund Credit Estimate or benefit statement) | "booklet" (general information for every member: a fund booklet, member guide, benefit fact sheet or rules, with general percentages and no figures of this member) | null, "memberName": "the member\'s name as printed on a member statement, or null", "policyNo": "the member or policy number as printed, or null", "broker": "the broker or financial adviser the statement names, as printed, or null", "contribWords": "the contributions exactly as the statement words them, e.g. EE 0.00% ER 3.450%, or null", "employer": n (a month, only as printed), "employee": n (a month, only as printed), "startDate": "dd/mm/yyyy (when the client joined the fund, or null)", "returnRate": n (ONLY a rate of return the statement itself states, else null; never work one out), "returnBasis": "how the statement words that rate, e.g. p.a. (IRR to 30/09/2026), or null" }. ' +
      'Write "Not found" in endAge when the statement does not give the age a benefit ends.',
    investment: CREDIT_Q + 'This is an investment or retirement annuity statement or schedule. Return { "provider": "text", "product": "text", "policyNo": "text", "valueDate": "dd/mm/yyyy", "valueKind": "schedule", "gross": n (fund value), "penalty": n (Section 14 transfer penalty), "startDate": "dd/mm/yyyy (the start or inception date, or null)", "returnRate": n (ONLY a rate of return the statement itself states, else null; never work one out), "returnBasis": "how the statement words that rate, e.g. p.a. (IRR to 30/09/2026), or null", "aci": n (the yearly contribution increase; write "Not found" if the schedule does not give it), "monthly": n (the monthly premium or contribution) }.',
    astute: 'CREDIT LIFE (Studio 3.10.17): a credit life, debt protection, loan, balance or account protection policy is a RISK policy: list it under "policies" with "creditLife": true, never under investments or group. ' + 'PREMIUM STRUCTURE (Studio 3.10.13, Paul\'s rule): the "Premium structure" (also printed as premium pattern, premium escalation or premium increase) holds BOTH the ACI and the ABI. The premium pattern is the ACI: give it in "aciText" in a few words, e.g. "Age rated", "10% fixed", "7.5% + age rated" ("AGE" over "LIFE COVER RATED" on two lines is "Age rated"). The cover or benefit increase (e.g. "Cover Increase 7 %", benefit increase, cover escalation) is the ABI: give it in "abi" as a number (7), NEVER in "aciText". Also give "premiumStructure": the Premium structure line exactly as printed (both lines when it is split), or null. '+ 'This is an Astute report. Return { "reportDate": "dd/mm/yyyy", "noActive": ["Studio 3.10.30: each provider (insurer or investment house) for which the report prints \"Unable to match this client with any active policies / products\" (or words to that effect), its name as printed; [] when none"], "investments": [ { "provider": "text", "product": "text", "policyNo": "text", "startDate": "dd/mm/yyyy or null", "gross": n (Studio 3.10.32: ONLY a VALUE the report prints: fund value, market value, termination / surrender value or death value; NEVER the Single Payment / Lump Sum / single premium amount, which is money PAID IN; null when no value is printed), "valueKind": "the label of the value given in gross, as printed (e.g. Fund value, Termination value, Death value), or null", "singlePremium": n (the Single Payment / Lump Sum amount paid in, or null), "premiumPayer": "the Premium Payer as printed (a person or the employer), or null", "broker": "the Broker line of this block as printed, or null", "status": "Active" or "Inactive" (Studio 3.10.34: as the report marks THIS product, e.g. listed under Inactive below a provider heading "Active 1 / Inactive 1"; Studio 3.10.38: a printed status such as Lapsed, Cancelled, Surrendered, Matured, Paid-up or Transferred out exactly as printed; null when the report does not say), "monthly": n, "page": n } ], ' +
      '"policies": [ { "insurer": "text", "broker": "the Broker line of this block as printed, or null", "status": "Studio 3.10.38: the status of THIS policy exactly as printed (the status line under its number, e.g. Active, In force, Lapsed, Cancelled - Customer Cancelled new business ap, Paid-up, Not taken up, Surrendered); add any status word printed on its benefit lines (e.g. CANCELED) after a \" | \"; null when none is printed", "product": "text", "policyNo": "text", "doc": "dd/mm/yyyy (date of commencement)", "premium": n (monthly), "life": n (life cover amount), "sev": n (severe illness amount), "lsd": n (lump sum disability amount), "ip": n (income protector, a month), "waiting": "text as printed", "term": "the term or cease date as printed, e.g. Whole Life, or null", ' +
      '"aci": n, "aciText": "the yearly premium increase (the premium pattern) as the report words it, or null", "premiumStructure": "the Premium structure line as printed, or null", "abi": n (the cover or benefit increase as a PERCENTAGE number, e.g. 6 for 6%; never a rand amount, never above 100), "ipAge": n, "extras": [ { "name": "any other benefit the report lists for this policy as printed, e.g. Guaranteed Dependant Protector or Retrenchment Protector", "monthly": n or null, "lump": n or null } ], "benefits": { "life": "...", "sev": "...", "lsd": "...", "ip": "..." }, "owner": "the policy owner or policyholder as printed, or null", "livesAssured": ["each life assured as printed, title and initials included"], "clientRole": "owner" | "insured" | null (insured when the report shows this person only as an insured life or insured spouse on another person\'s policy), "ownerRole": "the owner\'s role as printed, e.g. Primary Insured, or null", "page": n } ], ' +
      '"group": [ { "provider": "text", "broker": "the Broker line of this block as printed, or null", "status": "Studio 3.10.38: the status of THIS benefit or fund exactly as printed (the status line under its number, e.g. Active, In force, Lapsed, Cancelled - Customer Cancelled new business ap, Paid-up, Not taken up, Surrendered); add any status word printed on its benefit lines (e.g. CANCELED) after a \" | \"; null when none is printed", "kind": "risk" | "pension" | "provident" | "preservation", "startDate": "dd/mm/yyyy or null", "life": { "amount": n, "endAge": "age or Whole of life as printed" }, "sev": { "amount": n, "endAge": "..." }, "lsd": { "amount": n, "endAge": "..." }, "ip": { "amount": n (a month), "endAge": "..." }, "funeral": { "amount": n (the member\'s funeral cover), "endAge": "..." }, "value": n (fund value; NEVER the Single Payment / Single Premium / lump sum paid in: that goes in singlePremium (Studio 3.10.36)), "singlePremium": n or null (the Single Payment / Single Premium / lump sum paid in, as printed), "policyNo": "the member or policy number as printed, or null", "broker": "the broker or financial adviser the statement names, as printed, or null", "contribWords": "the contributions exactly as the statement words them, e.g. EE 0.00% ER 3.450%, or null", "employer": n (a month, only as printed), "employee": n (a month, only as printed), "page": n } ] } ' +
      'with every investment and retirement annuity, every risk policy of the client (life cover, severe illness, lump sum disability and income protector: the cover amounts the report prints for each policy) and every group risk, pension or provident fund benefit in it. ' +
      '"page" is the page of THIS PDF file on which that item is listed (the first page of the file is 1), or null when you cannot tell. Copy only what the report prints; write null for anything it does not.',
    proposal: 'This is a quote or proposal for an investment (a retirement annuity, a tax-free investment, an endowment, unit trusts, a Section 14 or pension / provident fund transfer, a living annuity). Return { "date": "dd/mm/yyyy (the date of the quote)", "provider": "text", "type": "Tax-free investment" | "Retirement annuity (RA)" | "Endowment" | "Unit trusts (open-ended)" | "Section 14 transfer" | "Pension / provident fund transfer", "number": "the quote number as printed", ' +
      '"contribution": "lump" | "monthly" | "both" | "transfer", "lump": n (a lump sum), "monthly": n (the monthly premium), "boostPct": n (the boost or bonus on the contribution as a percentage, only if printed), "netInvested": n (the net amount invested after charges and boost, only if printed), "aci": n (the yearly contribution increase) }.',
    goal: 'This is a Retirement Goal Analysis Report (RGAR) or an Education Goal Analysis Report (EGAR). Return { "date": "dd/mm/yyyy: the date the report was DONE, as printed (often on the cover page or in the footer), or null (Studio 3.10, item 12)", "kind": "rgar" | "egar", "note": "a short reason, only if the report says it could not be done or is not applicable, else null", "currentValuePm": n (the current value in rand a month, gross), "futureValuePm": n (the future value in rand a month, gross), "aci": n (Studio 3.10.30: the yearly increase of that contribution in %, as printed beside it, e.g. "Debit order increases every year at 10%"), "premium": n (Studio 3.10.30: the "Monthly recurring contribution required to fund remaining shortfall" in rand a month, the NEW contribution the report recommends; NEVER the client\'s existing retirement annuity or fund contribution from the assets table) }.',
    ffnotes: 'These are the notes a South African financial adviser typed on a Fact Find about a client\'s medical aid, gap cover, will (the legacy protection plan may be mentioned there) and short-term insurance. Return { "items": { "medical": { "company": "text", "product": "text", "premium": n (a month) }, "gap": { ... }, "will": { ... }, "legacy": { ... }, "shortterm": { ... } } }. ' +
      'Copy ONLY what the notes say about each cover (the company or insurer, the product or plan, the monthly premium as a number); write null for anything they do not say, and leave a cover out when the notes say nothing about it. Never guess.',
    oldfig: 'This is the client\'s latest CLIENT OVERVIEW (a spreadsheet or a PDF) or the client\'s latest older FACT FIND, read only for figures a newer document does not print. Return { "date": "dd/mm/yyyy (the date of the document)", "blocks": [ { "kind": "policy" | "fna" | "quote" | "factfind" (an overview: policy for a current policy schedule block, fna for the FNA quote block, quote for any other quote block; a Fact Find: ONE block of kind factfind with its debts section), "insurer": "text or null", "number": "the policy number (policy) or the CP / quote number (fna, quote) printed for that block, or null", "policyNo": "for a quote block on an existing policy (e.g. PROPOSED PERSONAL COVER / BRIGHTROCK SERVICING <quote no> on <policy no>): the policy number after on; the quote number goes in number; else null", "debts": [ { "name": "the debt as written, e.g. Home loan", "bank": "the lender, or null", "instalment": n (its monthly instalment in THAT block) } ], "deathIncomePortion": n or null (the death-related income portion per month in THAT block: the income portion of the death-related needs, a section also headed Whole of life or Death-related; a plain number), "householdWaiting": "the household income protector\'s waiting period in THAT block as printed, e.g. 1 month, or null", "life": n or null, "sev": n or null, "lsd": n or null, "ip": n or null, "premium": n or null, "abi": n or null, "aciText": "text or null" (for a current policy block: this client\'s own cover amounts, income protector a month, the monthly premium, the yearly benefit increase and the premium pattern as printed; PREMIUM STRUCTURE (Studio 3.10.13, Paul\'s rule): the "Premium structure" (also printed as premium pattern, premium escalation or premium increase) holds BOTH the ACI and the ABI. The premium pattern is the ACI: give it in "aciText" in a few words, e.g. "Age rated", "10% fixed", "7.5% + age rated" ("AGE" over "LIFE COVER RATED" on two lines is "Age rated"). The cover or benefit increase (e.g. "Cover Increase 7 %", benefit increase, cover escalation) is the ABI: give it in "abi" as a number (7), NEVER in "aciText". Also give "premiumStructure": the Premium structure line exactly as printed (both lines when it is split), or null.), "extras": [ { "name": "any other benefit printed for this client in THAT block, e.g. Guaranteed Dependant Protector or Retrenchment Protector", "monthly": n or null, "lump": n or null } ] } ], "investments": [ { "provider": "text", "policyNo": "the investment\'s, retirement annuity\'s or fund\'s policy number as printed", "returnRate": n or null (its rate of return in percent exactly as printed, e.g. 8.4), "returnText": "the return column\'s words when it prints words and no figure, e.g. Awaiting from <provider>, else null" } ] (Studio 3.10.25: every investment, retirement annuity, preservation or other fund row of the overview, with its rate of return as printed; never work one out), "will": { "company": "the will or legacy provider the document names for the client\'s will, e.g. Capital Legacy", "policyNo": "its number as printed, e.g. PN1234567", "startDate": "dd/mm/yyyy (its date of commencement)", "premium": n (a month) } or null }. JOINT LIFE (Studio 3.10.10, Paul\'s laptop): when a policy block lists TWO lives (e.g. "Joint Life Cover - Mrs X" and "Joint Life Cover - Mr X"), also give "rows": [ { "life": "the life exactly as printed on that row, with its title", "figures": [n, ...], "ip": n or null (that row\'s own income protector a month), "extras": [ { "name": "...", "monthly": n } ] } ], ONE per life in the order printed, every figure from its OWN row; give the block-level life / ip / extras ONLY from the row of THIS client (never simply the first row; null when you cannot tell which row is the client\'s); and "totalFor": { "life": "the name after TOTAL COVERS FOR", "ip": n or null } when such a row is printed. One entry per block of the overview; a figure belongs to the block it is printed in and never to another. Only figures the overview prints; null for anything that is not there. Never guess. ',
    bremail: 'This is an e-mail from BrightRock (or a copy of one) about quotes it prepared for a client. Return { "quotes": [ { "number": "the CP or quote number the e-mail names for that quote, as printed", "kind": "fna" | "shortfall" | "reduced" | null, "deathIncomePortion": n (the income portion per month of the death-related needs of THAT quote, a plain number), "note": "text or null" } ] }. ' +
      'Give one entry for every quote the e-mail states a death-related income portion for; copy the figure exactly as the e-mail states it; write null when the e-mail does not give it for a quote; never work anything out and never guess. ' +
      'ALSO (Studio 3.10.43) give "budget": { "amount": n (the monthly premium the CLIENT said they want to spend, can afford or set as a budget / target, a plain number; the LATEST statement in the thread), "date": "dd/mm/yyyy (the date of that message)" } or null; never take a quoted premium as the budget.',
    followup: 'These are Follow-Up Appointment Summary Notes written after a later meeting with a client of a South African financial adviser. Return { "date": "dd/mm/yyyy (the date of the meeting or of the notes)", "items": { "medical": "...", "gap": "...", "will": "...", "legacy": "...", "shortterm": "..." } }. ' +
      'ALSO (Studio 3.10.43) give "budget": { "amount": n (the monthly premium the CLIENT said they want to spend, can afford or set as a budget / target for risk cover, a plain number; when the text states it more than once, the LATEST statement), "date": "dd/mm/yyyy (the date that statement was made, else the date of the document)" } or null when nothing is said about a budget; never work it out and never take a quoted premium as the budget. ' +
      'Each item is ONE short sentence (up to about 160 characters) saying what has progressed or is still outstanding for that cover since the Fact Find, in the notes\' own words, for example: Capital Legacy to call to amend the will; everything sent to Cameron, feedback awaited; short-term R 2,539 p.m. split. ' +
      'medical = medical aid, gap = gap cover, will = the will, legacy = the legacy protection plan, shortterm = short-term insurance. Write null for an item the notes say nothing about. Never guess, never copy anything that is not about that item.',
    counterletter: 'This is an insurer\'s COUNTER OFFER LETTER, sent after underwriting when the client accepted a quote and the insurer came back with loadings or exclusions (for BrightRock the file is called "<Name>\'s cover terms (Cover Proposal <original number> <revised number>)"). ' +
      'Return { "originalNumber": "the original Cover Proposal or quote number as printed", "revisedNumber": "the revised Cover Proposal or quote number as printed", "origPremium": n (the original monthly premium), "revPremium": n (the revised monthly premium), "startDate": "dd/mm/yyyy (the revised policy start date)", ' +
      '"expires": "dd/mm/yyyy (the date the revised proposal expires) or null", "termsPage": n (the page of THIS PDF file that holds the grid of underwriting terms, the first page of the file is 1), "exclusionsPage": n (the page of THIS PDF file that lists the cover exclusions) or null, ' +
      '"cells": [ { "need": "needs" | "dread", "column": "recover" | "permanent" | "death", "decision": "the decision as printed, for example Accepted, Declined", "loading": n (the premium loading in percent, or null when there is none), "exclusions": [ "the exclusion numbers printed in that cell, as printed, for example 4*" ], "reduced": true | false } ], ' +
      '"exclusions": [ { "no": "the exclusion number as printed, for example 4*", "type": "the type as printed, for example Medical", "what": "what it means, copied in the insurer\'s own words", "page": n } ], "notes": "anything else the letter says about a declined or reduced cover or a condition, in one or two short sentences, or null" }. ' +
      'The grid\'s ROWS are the need groups: "needs" = cover for household, childcare, healthcare, debt and death-related needs; "dread" = cover for additional expense needs. Its three COLUMN GROUPS are: "recover" = cover that you can recover from; "permanent" = cover that is permanent; "death" = cover that is caused by death. ' +
      'Give one cell for each row and column group the letter prints. Copy every number exactly as printed; write null for anything the letter does not print; never work anything out and never guess. ' +
      'The text of a BrightRock PDF can show the two letters "ti" as odd characters (for example "underwri?ng"): write them as "ti". The exclusion number (for example 4*) can be printed in the middle of the paragraph that explains the exclusion: it is never part of the wording, leave it out of "what". ' +
      'Read the loadings, the exclusion numbers and the premiums from THIS letter only. The grid has no severe illness column: a cell of the "dread" row (additional expense needs) is SEVERE ILLNESS whatever column group it is printed under; give it with the column it is printed under, as asked.',
    clienttext: 'Studio 3.10.22 (D, Paul: "too much info for the presentation tile, it was good before"): write ONE short client-facing sentence about the cover below for the client\'s Presentation tile and PDF, from THE FACTS given after this: at most 15 words, addressed to the client as "you", in the style of these tile sentences: "You have medical aid in place.", "Your will is in place and up to date.", "You have life cover with BrightRock."; NO figures at all (no rand amounts, percentages, numbers or dates: the figures are already in the tables); FACTS ONLY: never invent, guess or advise; never copy a source tag, a file name, an internal check, a status word, a broker remark or a policy number. Return { "clientText": "the sentence" }.',
    payback: 'This is a Discovery Integrator PayBack benefit statement (Studio 3.10.10): it is NEVER cover. Return { "policyNo": "the policy number", "date": "dd/mm/yyyy (the statement date)", "paid": n (the PayBack paid to date), "nextAmount": n (the next PayBack amount) or null, "nextDue": "dd/mm/yyyy (the next PayBack due date) or null" }. Write null for anything not printed; never work a figure out.',
    uwemail: 'This is an e-mail (or a copy of one, or an e-mail thread) from an insurer\'s underwriters or consultants to a financial adviser, about why underwriting added a loading to the premium, or an exclusion to the cover, of a client\'s quote or policy, or changed those terms (for example: an exclusion was removed and the severe illness cover loaded instead). Return { "subject": "the subject line", "from": "the sender\'s name as printed", "date": "dd/mm/yyyy (the date the e-mail was sent)", ' +
      '"numbers": [ "every CP, cover proposal, quote or policy number the e-mail names, as printed" ], "reason": "the reason for the loading(s) or exclusion(s), in ONE or two short sentences in the e-mail\'s own words (for example: raised blood pressure at the medical)", "kind": "medical" | "occupational" | "other" | null }. ' +
      'A BrightRock reply may state the reason in ONE paragraph that starts "Our decision is based on the information we received -" and ends before "Here\'s a summary of the terms we offered": then return exactly those reasons, without the lead-in. Otherwise give the reason in whatever words the e-mail uses (Studio 3.10.41: any wording); when the e-mail gives no reason at all write null for the reason. ' +
      'Write null for anything the e-mail does not say. Copy the reason as the e-mail states it; never work anything out, never guess, and never copy the client\'s ID number, telephone number or e-mail address.',
    signeddate: 'Studio 3.10.64: this is the SIGNED copy of an insurance quote. Find the acceptance page where the client signed (for example the box \u2018Signature of the policy owner\u2019) and return { "date": "the date printed or written beside that signature, as dd/mm/yyyy" }. Write null when no date is printed or written there. Never give the quote\'s own date, the file\'s date or any other date of the document; never guess.',
    reasondraft: 'Studio 3.10.64: below are the adviser\'s own notes of this client\'s review (follow-up summary notes, a Fact Find summary, the Fact Find\'s action points and priorities, or a meeting transcript summary), newest first, each headed by its file name and date. The client SIGNED the quote described after this. ' +
      'Write WHY the client chose this quote, in ONE or two short plain sentences, facts only, taken from the notes (the newest note wins where they differ). Never invent anything the notes do not say; no figures the notes do not print; never the client\'s ID number, telephone number or e-mail address. ' +
      'Return { "reason": "the one or two sentences, or null when the notes do not say why", "source": "the file name (as headed below) the reason comes from" }.',
    cmp: 'This is a BrightRock change moment pay-out guide. Read the WHOLE guide, every page, not only the first table. Return { "number": "the CP number", "policyNo": "the policy number when the guide prints one, else null", "activationDate": "dd/mm/yyyy", "activationText": "the date the pay-out will be activated EXACTLY as the guide prints it", "asAt": "the date the guide gives its pay-out values and projections as at, EXACTLY as printed", "growth": "the yearly growth rate EXACTLY as printed, e.g. 5.0%", "growthText": "the growth sentence EXACTLY as printed, e.g. Your current pay-out amount will grow by 5.0% at each policy anniversary", "generated": "the date this document was generated, EXACTLY as printed", "retirementAge": "the Retirement age on page 1, as printed, or null", "monthlyBegin": "the date the regular monthly pay-outs will begin, EXACTLY as printed, or null", "monthlyEnd": "the date the monthly payments will end, EXACTLY as printed, or null", "monthlyIncrease": "the yearly pay-out increase EXACTLY as printed, e.g. 5.0%, or null", "projGrowth": [ { "date": "as printed", "age": "the age next, as printed", "amount": n } ] (the growth projection table before the pay-out date, EVERY row as printed, never a year the guide does not print), "projMonthly": [ { "date", "age", "amount": n } ] (the monthly pay-outs after the pay-out date, every row as printed), "projChild": [ { "title": "the childcare heading as printed", "rows": [ { "date", "age", "amount": n } ] } ] ([] when the guide has none), "reason": "BrightRock\'s reason, only if it gives no pay-out, else null", "rows": [ { "key": "total" | "retirement" | "childcare" | "child", "label": "the row\'s wording EXACTLY as printed, e.g. Total for all your needs, Your retirement needs, or a child\'s row", "name": "child first name, EXACTLY as printed for THIS child (each child has its own name: never repeat one child\'s name on another child\'s line)", "sname": "child surname", "age": n (the child\'s age as printed for THIS child, or null), "today": n, "projected": n, "payoutDate": "the pay-out date of THIS row exactly as printed, or null when this row prints none (never copy another row\'s date)" } ] }. The rows in the guide\'s own order, from its summary block (Total for all your needs first, then each need, with a child row for each child).'
  };
  var SPEC_OF = { oldfig: 'oldfig', fna: 'quote', shortfallQuote: 'quote', reduced: 'quote', comparative: 'quote', svFna: 'quote', svShortfall: 'quote', svReduced: 'quote', svIncrease: 'quote', svReduction: 'quote', svChange: 'quote', policies: 'policy', group: 'group', investments: 'investment', astute: 'astute', cmp: 'cmp', proposed: 'proposal', goals: 'goal', other: 'legacy', followup: 'followup', ffnotes: 'ffnotes', bremail: 'bremail', counterletter: 'counterletter', uwemail: 'uwemail', payback: 'payback', clienttext: 'clienttext', signeddate: 'signeddate', reasondraft: 'reasondraft' };
  /* What the Fact Find says about the client's debts and children, for the reading of a quote (the quote often prints no bank or the debt's name): Claude is asked to name each debt line from it. '' when there is nothing. */
  function factNote(state) {
    var f = state && state.factFind && state.factFind.facts; if (!f) return '';
    var debts = (f.debts || []).map(function (d) { return '- ' + [d.desc || d.type, d.prov ? 'bank: ' + d.prov : '', calc.isNum(d.bal) ? 'balance R' + d.bal : '', calc.isNum(d.inst) ? 'instalment R' + d.inst + ' a month' : ''].filter(Boolean).join(', '); });
    var kids = (f.children || []).map(function (c) { return '- ' + [c.name, c.sname].filter(Boolean).join(' '); });
    if (!debts.length && !kids.length) return '';
    return 'The adviser\'s Fact Find for this client lists these debts and children. Match each debt line and child line of the quote to one of them and use their names (and the bank of a debt) where the quote does not print them; do not invent a line the quote does not have.\n' +
      (debts.length ? 'Debts:\n' + debts.join('\n') + '\n' : '') + (kids.length ? 'Children:\n' + kids.join('\n') : '');
  }
  function promptFor(block, ctx) {
    return 'You read insurance documents for a South African financial adviser. ' + RULES + '\n\n' + SPECS[SPEC_OF[block]] + (ctx && ctx.clientNote ? '\n\n' + ctx.clientNote : '');
  }
  /* Studio 3.10.15 (item A, the Fix Skills chat's audit of a real Load): the FIRST BALANCED JSON object in the reply (string-aware brace matching), never first "{" to last "}": a reply with a sentence after the JSON that holds a brace
     was not read. The model may fence it. A failure carries why: 'none' (no object at all), 'cut' (the object never closes: the answer was cut off), 'json' (an object that is not valid JSON). */
  function firstObject(t) {
    var a = t.indexOf('{');
    while (a >= 0) {
      var depth = 0, inStr = false, esc = false, i;
      for (i = a; i < t.length; i++) {
        var ch = t.charAt(i);
        if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
        if (ch === '"') inStr = true; else if (ch === '{') depth++; else if (ch === '}') { depth--; if (depth === 0) break; }
      }
      if (depth !== 0 || i >= t.length) return { cut: true };
      var cand = t.slice(a, i + 1);
      try { return { obj: JSON.parse(cand) }; } catch (e) { var nx = t.indexOf('{', i + 1); if (nx < 0) return { bad: true }; a = nx; }          // a "{...}" in a sentence before the JSON is not the figures: try the next object after it (never one nested inside it)
    }
    return { none: true };
  }
  function readErr(msg, why) { var e = new Error(msg); e.why = why; return e; }
  function parseReply(text) {
    var t = String(text || '').replace(/```(?:json)?/gi, '');
    if (t.indexOf('{') < 0) throw readErr('Claude did not give anything that could be read.', 'none');
    var r = firstObject(t);
    if (r.obj !== undefined) return r.obj;
    if (r.cut) throw readErr('Claude\'s answer was cut off before the figures ended. Try again, or type them in.', 'cut');
    throw readErr('Claude\'s answer could not be read as figures (not JSON). Try again, or type them in.', 'json');
  }
  function friendly(status, body) {
    var msg = body && body.error && body.error.message ? body.error.message : '';
    if (status === 401) return 'The API key was not accepted. Check it in the Fact Find\'s Settings.';
    if (status === 413 || /too large|too many pages/i.test(msg)) return 'That document is too big for Claude to read. Type the figures in instead.';
    if (status === 429) return 'Too many requests just now. Wait a minute and try again.';
    return 'Anthropic said: ' + (msg || 'error ' + status);
  }
  /* o: { apiKey, model, fetch, mediaType, base64, block, ctx } -> resolves { data, usage } */
  /* Studio 3.10.19 (item u, Paul's GO 11/12 14:37; answers: 1 = B, a Claude reading drafts it from the cover's notes and documents, facts only; 2 = B, any edit unapproves): the facts a cover's client text is drafted from. The
     internal keys (sources, statuses, ticks, ids, file names, checks) are never sent; the notes are sent cleaned of their source tags. */
  var CT_SKIP = /^(id|st|by|src|latestSrc|riskSrc|valueSource|docv|docvOld|oldv|oldsrc|via|typed|match|ffKey|notInFF|ffAmbig|statements|documents|file|reader|removed|cmp|guide|clientText|clientTextApproved|wr|ffBroker|docBroker|brokerFolder|brokerRecord|brokerChangedDate|feeIn|feeTyped|feeAssumed|feeRead|premIncl|premExcl|terms|termsCheck|termsText|uwText|movedFrom|premiumFrom|unplaced|lines)$/;
  function cleanNote(t) { return String(t == null ? '' : t).split('\n').map(function (l) { return l.replace(/^\s*From (?:Overview|Fact Find)\s*\d\d\/\d\d(?:\/\d{2,4})?[^:]*:\s*/i, '').replace(/\s*\((?:Schedule|Astute|Statement|Fact Find|Classic overview|Document|Welcome letter)[^)]*\)\.?/gi, '').trim(); }).filter(Boolean).filter(function (l, i, a) { return a.indexOf(l) === i; }).join('\n'); }
  function clientFacts(state, it, block) {
    var out = { kind: block === 'policies' ? 'risk policy' : block === 'investments' ? 'investment' : block === 'group' ? 'employer group benefit or fund' : 'other cover' };
    Object.keys(it || {}).forEach(function (k) { if (CT_SKIP.test(k)) return; var v = it[k]; if (v == null || v === '' || (typeof v === 'object' && !Object.keys(v).length)) return; out[k] = /^notes?$/.test(k) ? cleanNote(v) : v; });
    var biz = block === 'policies' ? bizKind(state, it) : '';
    if (biz) { out.kind = 'BUSINESS risk policy: ' + biz + ' cover, owned for the business, NOT personal cover'; out.mustSay = 'the sentence must say it is ' + biz + ' cover for the business (for example: "Your business has ' + biz + ' cover with <insurer>."), never personal cover'; }          /* Studio 3.10.34 (item 4) */
    if (block === 'policies' && it) { var t = calc.totals(it); out.cover = { life: t.life.lump || null, severeIllness: t.sev.lump || null, lumpSumDisability: t.lsd.lump || null, incomeProtectorPerMonth: t.ip.monthly || null };
      out.benefitLines = calc.activeLines(it).map(function (l) { return { label: l.label || l.type, life: l.life && l.life.lump, sev: l.sev && l.sev.lump, lsd: l.lsd && l.lsd.lump, ip: l.ip && l.ip.monthly, term: l.term || null }; }); }
    return JSON.stringify(out, null, 1);
  }
  /* the source tags, file names and check words a draft must never carry: cut away if a reading slips one in */
  function cleanClientText(t) { return cleanNote(t).replace(/\s*\n\s*/g, ' ').replace(/\b(?:amber|to verify|confirmed)\b/gi, '').replace(/\S+\.(?:pdf|json|xlsx?|docx?)\b/gi, '').replace(/\s{2,}/g, ' ').trim(); }
  /* Studio 3.10.22 (D): a client text is ONE sentence of at most 15 words with no figure (no digit at all); a draft that breaks it is asked again once, then not used (the Save says so and tries again next time) */
  var CT_WORDS = 15;
  function clientTextOk(t) {
    t = String(t == null ? '' : t).trim(); if (!t) return false;
    if (/\d/.test(t)) return false;
    if (t.split(/\s+/).length > CT_WORDS) return false;
    return !/[.!?;]\s+\S/.test(t);
  }
  /* An unapproved draft that breaks the rule is drafted again; an approved text (Paul's) is never touched; an empty one is drafted */
  /* Studio 3.10.34 (item 4, the Fix Skills chat 13/12): a business policy's client text says it is business cover of its kind (keyman, buy and sell, contingent liability), never personal cover: an unapproved draft that does not say so is drafted again */
  var BIZ_KIND = { keyman: 'keyman', buysell: 'buy and sell', contingent: 'contingent liability', business: 'business', other: 'business' };
  function bizKind(state, it) { if (!it || !calc.policyUse) return ''; var u = calc.policyUse(state, it); return u && u.use === 'business' ? (BIZ_KIND[u.type] || 'business') : ''; }
  function bizTextOk(t, kind) { if (!kind) return true; t = String(t || '').toLowerCase(); if (/\bpersonal\b/.test(t)) return false; if (kind === 'keyman') return /key\s*-?\s*(?:man|person)/.test(t); if (kind === 'buy and sell') return /buy[\s-]*(?:and|&)[\s-]*sell/.test(t); if (kind === 'contingent liability') return /contingent/.test(t); return /business/.test(t); }
  function needsClientDraft(it, state, block) { if (!it) return false; var t = typeof it.clientText === 'string' ? it.clientText.trim() : ''; if (!t) return true; if (it.clientTextApproved === true) return false; return !clientTextOk(t) || ((!block || block === 'policies') && !bizTextOk(t, bizKind(state, it))); }
  function draftClientText(o) {
    var ask = function (again) { return readWithClaude({ apiKey: o.apiKey, model: o.model, fetch: o.fetch, block: 'clienttext', text: clientFacts(o.state, o.item, o.block) + (again ? '\n\nYOUR LAST ANSWER BROKE THE RULE ("' + again + '"): ONE sentence, at most 15 words, no figures' + (o.block === 'policies' && bizKind(o.state, o.item) ? ', and say it is ' + bizKind(o.state, o.item) + ' cover for the business, never personal cover' : '') + '.' : ''), textLabel: 'THE FACTS' }); };
    var usage = null;
    return ask('').then(function (r) {
      usage = r.usage || null; var t = cleanClientText(r && r.data && r.data.clientText); if (!t) throw new Error('Claude returned no client text.');
      var bk = o.block === 'policies' ? bizKind(o.state, o.item) : '', good = function (x) { return clientTextOk(x) && bizTextOk(x, bk); };
      if (good(t)) return { text: t, usage: usage };
      return ask(t).then(function (r2) { var t2 = cleanClientText(r2 && r2.data && r2.data.clientText); if (!good(t2)) throw new Error('Claude\u2019s client text was too long or held a figure.'); return { text: t2, usage: r2.usage || usage, retried: true }; });
    });
  }
  function setClientDraft(it, text) { if (!it || !String(text || '').trim()) return false; it.clientText = String(text).trim(); it.clientTextApproved = false; return true; }
  function readWithClaude(o) {
    var doFetch = o.fetch || (typeof fetch !== 'undefined' ? fetch.bind(typeof window !== 'undefined' ? window : globalThis) : null);
    if (!o.apiKey) return Promise.reject(new Error('Add your Anthropic API key in the Fact Find\'s Settings first.'));
    if (!SPEC_OF[o.block]) return Promise.reject(new Error('That kind of document cannot be read here.'));
    var kind = /^image\//.test(o.mediaType) ? 'image' : 'document';
    var content = Array.isArray(o.images) && o.images.length ? o.images.map(function (im) { return { type: 'image', source: { type: 'base64', media_type: im.mediaType || 'image/jpeg', data: im.base64 } }; }).concat([{ type: 'text', text: 'These are the pages of ONE scanned document, one picture per page, each turned upright (a page may still be upside down: read it either way). ' + promptFor(o.block, o.ctx) }])          /* Studio 3.10.9 (audit fault 9): a scan with no text layer, read as pictures */
      : o.base64 ? [{ type: kind, source: { type: 'base64', media_type: o.mediaType || 'application/pdf', data: o.base64 } }, { type: 'text', text: promptFor(o.block, o.ctx) }]
      : [{ type: 'text', text: promptFor(o.block, o.ctx) + (o.text ? '\n\n' + (o.textLabel || 'THE NOTES') + ':\n' + o.text : '') }];                    // the Fact Find's notes are sent as text, no document
    /* Studio 3.10.15 (item A): an answer cut off at max_tokens is asked again once with 16000 and "return only the JSON"; any other answer that cannot be read is asked again ONCE before an error. The error says why (e.why). */
    var ONLY = 'Return ONLY the JSON object: no words before or after it, no fences.';
    function call(maxTok, strict) {
      var c = strict ? content.slice(0, -1).concat([{ type: 'text', text: content[content.length - 1].text + '\n\n' + ONLY }]) : content;
      var body = { model: o.model, max_tokens: maxTok, messages: [{ role: 'user', content: c }] };
      return doFetch(ENDPOINT, { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': o.apiKey, 'anthropic-version': API_VERSION, 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify(body) }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (j) {
          if (!res.ok) throw new Error(friendly(res.status, j));
          if (j.stop_reason === 'refusal') throw new Error('Claude could not read this document.');
          var text = (j.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join(' ');
          try { return { data: calc.englishData(parseReply(text)), usage: j.usage || null };          /* Studio 3.10.18 (item r): every text of a reading in English */ }
          catch (e) { if (j.stop_reason === 'max_tokens') { e = readErr('Claude\'s answer was cut off before the figures ended (too long). Try again, or type them in.', 'cut'); } e.retry = true; e.usage = j.usage || null; throw e; }
        });
      }, function () { throw new Error('Could not reach Anthropic. Check the internet connection.'); });
    }
    function addUsage(a, b) { if (!a) return b; if (!b) return a; var u = {}; Object.keys(a).concat(Object.keys(b)).forEach(function (k) { if (typeof (a[k] || 0) === 'number' && typeof (b[k] || 0) === 'number') u[k] = (a[k] || 0) + (b[k] || 0); }); return u; }
    return call(8000, false).catch(function (e) {
      if (!e || !e.retry) throw e;
      var first = e.usage;
      return call(e.why === 'cut' ? 16000 : 8000, true).then(function (r) { r.usage = addUsage(first, r.usage); r.retried = e.why; return r; }, function (e2) { if (e2 && e2.retry) { e2.retried = true; e2.usage = addUsage(first, e2.usage); } throw e2; });
    });
  }

  /* ---------- putting what was read into the overview ---------- */
  function today() { return schema.todayDMY(); }
  function srcOf(kind, file, date) { return { kind: kind, file: String(file || ''), page: null, date: date || today() }; }
  function n(v) { return store.parseCell(v == null ? '' : (typeof v === 'number' ? String(v) : v), 'money'); }
  function s(v) { return v == null || v === '' ? null : String(v).trim().replace(/\b(p)resever/gi, '$1reserver') || null; }          /* Studio 3.10.36 (E15): the real file and product spelling 'Presever' is a preserver (every preservation rule reads 'preserv') */
  function dmy(v) { var t = s(v); if (!t) return null; var d = util.parseDate(t); return d ? util.formatDate(d) : t; }
  /* A line as the document gave it: only the known cells, as numbers; anything else is dropped. */
  function line(l, src, o) {
    o = o || {};
    l = l && typeof l === 'object' ? l : {};
    var t = schema.lineTypesById[l.type] ? l.type : 'other', out = store.newLine(t, { label: s(l.label) || schema.lineTypesById[t].l });
    if (s(l.term)) out.term = s(l.term);
    if (t === 'child') { out.name = s(l.name) || ''; out.sname = s(l.sname) || ''; if (calc.isNum(n(l.age)) && n(l.age) >= 0 && n(l.age) < 40) out.age = n(l.age); }          /* Studio 3.10.16 (item 6): the child's age as printed */
    if (t === 'debt') { out.debt = s(l.debt) || ''; out.bank = s(l.bank) || ''; }
    if (['household', 'child', 'debt', 'death', 'dread', 'other'].indexOf(t) >= 0) out.accelerated = l.accelerated === true || /^accelerated$/i.test(String(l.accelerated || '')) ? true : l.accelerated === false || /^stand ?alone$/i.test(String(l.accelerated || '')) ? false : null;          // every need line, as the quote prints it in brackets (round 4, fault 11)
    [['life', ['lump', 'monthly']], ['sev', ['lump']], ['lsd', ['lump', 'monthly']], ['ip', ['monthly']]].forEach(function (p) {
      if (out[p[0]] === 'N/A') return;
      var c = l[p[0]]; if (c === 'N/A') { out[p[0]] = 'N/A'; return; }
      if (c && typeof c === 'object') p[1].forEach(function (k) { if (c[k] !== undefined) out[p[0]][k] = n(c[k]); });
    });
    { var lpr = n(l.premium), dpr = n(o.premium); ['life', 'lsd'].forEach(function (pid) { var c = out[pid]; if (c && typeof c === 'object' && calc.isNum(c.monthly) && c.monthly > 0 && ((calc.isNum(lpr) && Math.abs(c.monthly - lpr) < 0.005) || (!o.bright && l.type !== 'debt' && calc.isNum(dpr) && dpr > 0 && Math.abs(c.monthly - dpr) < 0.005))) c.monthly = null; }); }          /* the policy's premium only on another insurer's benefit line (a BrightRock need's income portion or a debt instalment may equal it) */          /* Studio 3.10.32 (item 2): a premium column is never an income portion */
    if (t === 'other' && !o.bright) { var lpp = calc.labelPillar(out.label); if (lpp && out.life && typeof out.life === 'object' && calc.isNum(out.life.lump) && out.life.lump > 0 && out[lpp] && typeof out[lpp] === 'object' && !(calc.isNum(out[lpp].lump) && out[lpp].lump > 0)) { out[lpp].lump = out.life.lump; out.life.lump = null; } }          /* Studio 3.10.32 (item 6): a benefit's own name gives its pillar */
    if (t === 'dread' && out.sev && typeof out.sev === 'object' && !calc.isNum(out.sev.lump)) {                // Studio 3.5.6: BrightRock prints the dread amount under a column group (usually That's permanent); the amount is severe illness whatever it was read under
      var stray = [['lsd', 'lump'], ['life', 'lump'], ['ip', 'monthly']].map(function (r) { var c = l[r[0]]; return c && typeof c === 'object' ? n(c[r[1]]) : null; }).filter(function (v) { return calc.isNum(v) && v !== 0; })[0];
      if (stray !== undefined) out.sev.lump = stray;
    }
    if (t === 'child') out.waiting = 'N/A';                                                                    // Paul's rule (22 November): child care never has a waiting period, whatever the document says
    else if (out.waiting !== 'N/A' && s(l.waiting)) out.waiting = s(l.waiting);
    var hasAbi = function (v) { return v !== undefined && v !== null && v !== ''; };
    if (hasAbi(l.abi)) out.abi = n(l.abi); else if (hasAbi(o.abi)) out.abi = n(o.abi); else if (o.quote) out.abi = 'Not found';        // a quote's line always has an ABI; one the quote does not print says so
    if (hasAbi(l.tracker) && calc.isNum(n(l.tracker))) out.tracker = n(l.tracker);          // Studio 3.4: the need's own tracker (the ABI shown is the base increase plus it)
    if (o.quote && t !== 'dread' && out.sev !== 'N/A' && !calc.isNum(out.sev.lump)) out.sev = 'N/A';          // severe illness is N/A on every line except where the quote has an amount (the additional expense line IS that amount)
    if (t !== 'other') calc.settleLine(out);                                                                 // Studio 3.5.6: every need line, policy or quote: dread is severe illness only; a lump sum of 0 gives an income portion of 0
    if (o.quote && t !== 'other') {                                                                          // a BrightRock need line: the figures the quote has to give are there, or the box says "Not found" (Paul, 23 November: never an empty box)
      (schema.FIGURES[t] || []).forEach(function (r) { var c = out[r[0]]; if (c && typeof c === 'object' && (c[r[1]] === null || c[r[1]] === undefined || c[r[1]] === '')) c[r[1]] = 'Not found'; });
    }
    out.st = 'verify'; out.by = 'page'; out.src = src; return out;
  }
  function pillarsOf(c) {
    var o = {}; schema.PILLARS.forEach(function (p) { var v = c && c[p.id]; if (v && typeof v === 'object') { o[p.id] = {}; p.keys.forEach(function (k) { if (v[k] !== undefined) o[p.id][k] = n(v[k]); }); } });
    return Object.keys(o).length ? o : null;
  }
  /* Studio 3.9.3 (the Fix Skills chat, a real scanned Cover Summary whose only smoker text is the life assured's line "(male, non-smoker)" on page 1): the rates from a reading in ANY form it gives them (rates, smoker, smokerStatus,
     the life assured's line); "Non-smoker rates" / "Smoker rates", or '' when nothing says. */
  function smokerRates(data) {
    if (!data) return '';
    var c = [data.rates, data.smoker, data.smokerStatus, data.lifeAssured, data.name].map(function (v) { return v == null ? '' : String(v); }).filter(Boolean);
    for (var i = 0; i < c.length; i++) { var t = c[i]; if (/non[\s-]*smok/i.test(t)) return 'Non-smoker rates'; if (/\bsmok/i.test(t) && !/\bno\b|not stated|unknown/i.test(t)) return 'Smoker rates'; }
    return '';
  }
  function logDoc(state, file, block, how) {
    state.documents = state.documents || []; state.documents.push({ id: store.uid('d'), file: String(file || ''), block: block, how: how, at: new Date().toISOString(), reader: READER });          // Studio 3.9.2: the reader version that read it
  }
  /* Studio 3.9.2 (the Fix Skills chat's STOP, Paul: "nothing may be missing"): a document read by an OLDER reader lacks what the current reader reads (a policy's terms and rates: termsCheck; a BrightRock quote's own terms page:
     printedTerms). Load from client folder reads such a document again (ticked, never skipped as "already loaded"). */
  var READER = '3.10.38';          /* Studio 3.10.38 (Paul 14/12 08:41): an Astute policy's / benefit's printed status, Lapsed or Cancelled = not live (READS.astuteLive) */          /* Studio 3.10.36 (E15): an Astute fund's single premium apart from its value (READS.singlePremium) */          /* Studio 3.10.35 (item 5): a BrightRock Cover Proposal's own kind (READS.proposalKind) */                   /* Studio 3.10.34 (item 10): an Astute product's Active / Inactive status (READS.astuteStatus) */          /* 3.10.32: */          /* Studio 3.10.32: an Astute single payment is never a value, a premium column never an income portion, a benefit's pillar by its own name (READS.astuteValue, READS.linePrem) */          /* 3.10.31: */          /* Studio 3.10.31 (items 1-5): a group certificate's children funeral scale by age (childScale), the lump sum disability's own waiting period, a group's fields only from its own document; an Astute ABI only as a percentage; rule 49 (READS.groupOwn, READS.astuteActive) */          /* Studio 3.10.30 (items 1 and 2): an Astute report's "no active policy" providers (noActive); a goal report's premium = the remaining shortfall contribution and its yearly increase (READS.goal, READS.noActive) */          /* Studio 3.10.24 (retest fault 2): the household's life cover proved by the quote's own text (READS.household) */          /* Studio 3.10.18 (q, r): a benefit increase in words (abiText); every text in English */          /* Studio 3.10.17 (h, j): credit life read as a risk policy (creditLife, creditFacility, creditLender, premiumRate); the owner, lives assured and beneficiary (spouseOwn) */          /* Studio 3.10.16 (items 3 and 6): a child's age as printed (age); a group document's own kind (docType: a member's statement or a booklet) */          /* Studio 3.10.14: a BrightRock premium's three printed figures (premIncl, premExcl, policyFee) */          /* Studio 3.10.13: the Premium structure (premiumStructure) is a new field */          /* Studio 3.9.3: the READER's own version, not the page's: it moves only when what a reading takes from a document changes (3.9.2: terms, a quote's own terms page; 3.9.3: the smoker status in any form).
     Each field asks only for the reader that first read it: a document an older reader read is read again only when its item lacks THAT field, so a document already read with its rates is never read (or paid for) again. */
  var READS = { terms: '3.9.2', rates: '3.9.3', extras: '3.10.7', joint: '3.10.7', discovery: '3.10.10', benefits: '3.10.11', premStructure: '3.10.13', premFee: '3.10.14', childAge: '3.10.16', creditLife: '3.10.17', spouseOwn: '3.10.17', fundNewest: '3.10.17', household: '3.10.24', noActive: '3.10.30', goal: '3.10.30', groupOwn: '3.10.31', astuteActive: '3.10.31', astuteValue: '3.10.32', linePrem: '3.10.32', astuteStatus: '3.10.34', proposalKind: '3.10.35', singlePremium: '3.10.36', astuteLive: '3.10.38' };          /* Studio 3.10.7: a reading that asks for a NEW field moves READER and names the field here, or a document read before is never read again for it (the Retrenchment Protector was missed this way) */
  function verKey(v) { var p = String(v || '').split('.').map(function (x) { return parseInt(x, 10) || 0; }); return (p[0] || 0) * 1e6 + (p[1] || 0) * 1e3 + (p[2] || 0); }
  /* a document read by a reader at least as new as min (default: the current reader) is never stale for that field (a quote whose document has no terms page has no printedTerms, and must not be read, and paid for, at every Load) */
  function readNow(state, file, min) { var f = String(file || ''), m = verKey(min || READER); return !!(state && f && (state.documents || []).some(function (d) { return d && d.how === 'read' && d.reader && verKey(d.reader) >= m && d.file === f; })); }
  function feeStale(x) { return calc.feeApplies(x) && !calc.feeRead(x) && !x.feeTyped && x.feeIn !== true; }          /* Studio 3.10.14: a BrightRock premium not yet read as including / excluding / fee (never one Paul typed, or one from a report) */
  function noRates(x) { return !calc.normRates(x && x.rates); }
  function sameKidName(x) { var f = calc.activeLines(x).filter(function (l) { return l.type === 'child' && s(l.name); }).map(function (l) { return lnorm(s(l.name).split(/\s+/)[0]); }); return f.some(function (v, i) { return f.indexOf(v) !== i; }); }          /* Studio 3.10.16 (item 6, flaw 4) */
  function stalePolicy(it, state) {
    if (!(it && !it.removed && it.src && it.src.file && it.src.kind !== 'astute')) return false;
    return (!it.termsCheck && !calc.termsCount(it.terms) && !readNow(state, it.src.file, READS.terms)) || (noRates(it) && !readNow(state, it.src.file, READS.rates))
      || (!!state && it.src.kind !== 'oldfig' && !readNow(state, it.src.file, READS.extras))
      || (!!state && /discovery/i.test(String(it.insurer || '')) && it.src.kind === 'schedule' && !readNow(state, it.src.file, READS.discovery))
      || (!!state && it.src.kind === 'schedule' && calc.isOtherInsurer(it) && !['life', 'sev', 'lsd', 'ip'].some(function (k) { return it.benefits && s(it.benefits[k]); }) && !readNow(state, it.src.file, READS.benefits))
      || (!!state && it.src.kind === 'schedule' && !s(it.aciText) && !calc.isNum(it.aci) && !readNow(state, it.src.file, READS.premStructure))
      || (!!state && feeStale(it) && !readNow(state, it.src.file, READS.premFee)) || (!!state && sameKidName(it) && !readNow(state, it.src.file, READS.childAge))
      || (!!state && calc.isCreditLife(it) && !it.creditLife && !readNow(state, it.src.file, READS.creditLife)) || (!!state && otherOwner(state, it) && !it.spouseOwn && !readNow(state, it.src.file, READS.spouseOwn));          /* Studio 3.10.17 (h, j): a credit life plan, or a policy someone else owns, read before 3.10.17 is read again ONCE */          /* Studio 3.10.14 (Paul 10/12 17:12): a BrightRock schedule read before 3.10.14 is read once more for its premium including the policy fee */          /* Studio 3.10.13 (item 1; the retest of 8287caf): a schedule read before 3.10.13 whose ACI is empty (after the clean-up; an ABI does not stop it) is read again ONCE for its Premium structure */          /* Studio 3.10.11 (item 2): a schedule read with no benefit names is read again ONCE for them */          /* Studio 3.10.10: a Discovery schedule read before is read again ONCE for its parts, own items and loadings */          /* Studio 3.10.7: extras and joint lives: a schedule read by an older reader is read again ONCE */
  }
  function otherOwner(state, it) { var o = s(it && it.owner); if (!o || !it || it.insuredOnly || (it.src && it.src.kind !== 'schedule')) return false; var me = meOf(state); return !!(me.first || me.initial) && lifeScore(lifeOf(o, me.sname), me) < 0; }
  function staleQuote(q, state) {
    if (!(q && !q.removed && !q.counterOf && /bright/i.test(q.insurer || '') && quoteRead(q))) return false;
    var f = q.src && q.src.file;
    return (!q.printedTerms && !readNow(state, f, READS.terms)) || (noRates(q) && !readNow(state, f, READS.rates)) || (!!state && feeStale(q) && !readNow(state, f, READS.premFee)) || (!!state && sameKidName(q) && !readNow(state, f, READS.childAge)) || (!!state && !!calc.houseMisread(q) && !readNow(state, f, READS.household)) || (!!state && q.kind === 'svfna' && COVER_PROPOSAL.test(String(f || '').toLowerCase()) && !readNow(state, f, READS.proposalKind));          /* Studio 3.10.35 */          /* Studio 3.10.14 */
  }
  function staleFiles(state) {
    var out = {};
    calc.active(state && state.blocks && state.blocks.policies && state.blocks.policies.items).forEach(function (it) { if (stalePolicy(it, state)) out[String(it.src.file)] = 'policy'; });
    calc.allQuotes(state).forEach(function (q) { if (staleQuote(q, state) && q.src && q.src.file) out[String(q.src.file)] = 'quote'; });
    (state && state.documents || []).forEach(function (d) { if (d && d.how === 'read' && d.block === 'astute' && d.file && !readNow(state, d.file, READS.fundNewest)) out[String(d.file)] = 'astute'; });
    (state && state.documents || []).forEach(function (d) { if (d && d.how === 'read' && d.file && !readNow(state, d.file, READS.goal) && (d.block === 'goals' || d.block === 'astute') && !out[String(d.file)]) out[String(d.file)] = d.block === 'goals' ? 'goal' : 'astute'; });          /* Studio 3.10.30: a goal report (premium, increase) or an Astute report (noActive) read before 3.10.30 is read again ONCE */          /* Studio 3.10.18 (item s): an Astute report read before 3.10.17 is read again ONCE for rule A2 (the newest dated fund value wins) */
    (state && state.documents || []).forEach(function (d) { if (d && d.how === 'read' && d.file && !out[String(d.file)] && ((d.block === 'group' && !readNow(state, d.file, READS.groupOwn)) || (d.block === 'astute' && !readNow(state, d.file, READS.astuteActive)) || (d.block === 'astute' && !readNow(state, d.file, READS.astuteValue)) || (d.block === 'astute' && !readNow(state, d.file, READS.singlePremium)))) out[String(d.file)] = d.block; });          /* Studio 3.10.31: a group certificate (children scale, waiting periods) or an Astute report (ABI, rule 49) read before 3.10.31 is read again once */
    return out;
  }
  function qkey(num) { return calc.baseNo(num).replace(/\D/g, ''); }          /* Studio 3.10.52 (fault 1): '12345678/LSESI1MC/1' = '12345678' */
  /* The quote of this block with this number (the digits are compared), not removed. quoteRead: it holds figures from a document (not only the Fact Find's lines). */
  function quoteIn(state, block, num) {
    var k = qkey(num); if (!k) return null;
    var bd = schema.blocksById[block], blocks = bd && bd.servicing ? schema.SV_KINDS.map(function (x) { return schema.blockOfQuote[x]; }) : [block], hit = null;          // a servicing quote is one quote wherever it landed (a bare Serv quote is placed by its premium)
    blocks.forEach(function (b) { if (!hit) hit = calc.rawQuotes(state, b).filter(function (x) { return qkey(x.number) === k; })[0] || null; });          // round 2.4: raw: an older FNA that is not shown is still loaded
    return hit;
  }
  function quoteRead(q) { return calc.activeLines(q).some(function (l) { return l.st === 'verify' || l.st === 'confirmed'; }); }
  function findQuoteByNumber(state, num) {
    var k = qkey(num), hit = null; if (!k) return null;
    schema.QUOTE_KINDS.forEach(function (kd) { calc.rawQuotes(state, schema.blockOfQuote[kd]).forEach(function (q) { if (qkey(q.number) === k) hit = q; }); });
    return hit;
  }

  /* The Fact Find's children and debts against a quote that was read: a debt line the quote gives without its name or bank (or a child line without a surname) gets them from the matching Fact Find row (matched by name, then by the
     instalment or the balance). Only empty text boxes are filled: what the quote printed is never replaced, and no amount is invented. */
  function enrich(state, q) {
    var f = state && state.factFind && state.factFind.facts; if (!f) return 0;
    var lines = calc.activeLines(q), n2 = 0;
    calc.matchChildren(lines, f.children || []).pairs.forEach(function (p) { if (!s(p.line.sname) && s(p.ff.sname)) { p.line.sname = s(p.ff.sname); n2++; } });
    calc.matchDebts(lines, f.debts || []).pairs.forEach(function (p) {
      if (!s(p.line.debt) && (s(p.ff.desc) || s(p.ff.type))) { p.line.debt = s(p.ff.desc) || s(p.ff.type); n2++; }
    });
    return n2;
  }
  /* A quote. data: what was read (or, with reading off, { number, date } from the file name). o: { replaces: id } */
  /* Studio 3.10.53 (item 3b): the effective date a reading gives ("effective"), or the printed sentence itself when the reading carries the text */
  function effectiveOf(data) {
    if (!data) return null; var e = dmy(data.effective); if (e && /^\d{2}\/\d{2}\/\d{4}$/.test(e)) return e;
    var m = /date the policy changes? will take effect\s*:?\s*(\d{1,2}(?:\s+[A-Za-z]+\s+|[\/.\-]\d{1,2}[\/.\-])\d{4})/i.exec(String(data.text || data.effectiveText || ''));
    var d = m ? dmy(m[1]) : null; return d && /^\d{2}\/\d{2}\/\d{4}$/.test(d) ? d : null;
  }
  function applyQuote(state, block, data, file, o) {
    o = o || {}; data = data || {};
    var rt1 = o.counterOf ? store.findQuote(state, o.counterOf) : null; if (/bright/i.test(s(data.insurer) || (rt1 && rt1.insurer) || '')) glyphs(data);
    var kind = QUOTE_OF[block], src = srcOf('quote', file), q = store.newQuote(state, kind), read = !!(data.lines && data.lines.length);
    if (s(data.insurer)) q.insurer = calc.tradeName(s(data.insurer));          /* Studio 3.10.15 (item G1): one consistent name for the insurer (BrightRock, never BrightRock Life Ltd on one reading and BrightRock on the next) */
    q.number = s(data.number) || ''; q.date = dmy(data.date); { var qr = smokerRates(data); if (qr) q.rates = qr; }
    if (data.aci !== undefined) q.aci = n(data.aci);
    if (s(data.aciText)) q.aciText = s(data.aciText); cmpStatusOf(q, data);
    if (data.baseIncrease !== undefined && data.baseIncrease !== null && calc.isNum(n(data.baseIncrease))) q.baseIncrease = n(data.baseIncrease);          // Studio 3.4: the yearly base increase (the ABI of a need = it + the need's tracker)
    if (Array.isArray(data.aciPoints)) { var qp = data.aciPoints.map(s).filter(Boolean).slice(0, 3); if (qp.length) q.aciPoints = qp; }
    if (data.premium !== undefined && !o.nameOnly) q.premium = n(data.premium);
    if (data.policyFee !== undefined && data.policyFee !== null && calc.isNum(n(data.policyFee))) q.policyFee = n(data.policyFee);          // Studio 3.10.2 (item 2)
    if (data.servicing === true || data.servicing === false) q.servicing = data.servicing;
    if (schema.isServicingKind(kind)) {
      q.servicing = true;                                                                                  // round 2.0: a servicing quote is about ONE current policy (o.onPolicy: the policy folder the file was picked in)
      if (o.onPolicy && typeof o.onPolicy === 'object' && (o.onPolicy.id || o.onPolicy.number)) q.onPolicy = { id: o.onPolicy.id || null, insurer: o.onPolicy.insurer || '', number: o.onPolicy.number || '' };
    }
    if (data.disabilityAge !== undefined && calc.isNum(n(data.disabilityAge))) q.disabilityAge = n(data.disabilityAge);
    var unsure = false;
    if (o.bare && schema.isServicingKind(kind)) {                                                          // a bare Serv quote: its premium against the policy's decides straight increase or straight reduction
      var tied = calc.servicingPolicy(state, q), np = q.premium, op = tied && tied.premium;
      if (calc.isNum(np) && calc.isNum(op) && np !== op) kind = np < op ? 'svreduction' : 'svincrease'; else unsure = true;
      kind = kind || 'svincrease'; q.kind = kind; block = schema.blockOfQuote[kind];
    }
    /* Studio 3.10.35 (item 5): a BrightRock "Cover Proposal" of a servicing review is an FNA by its name; its OWN pages say when it is a reduced or a shortfall proposal */
    if (o.byPages && kind === 'svfna') {
      var pk = o.nameOnly ? '' : String(data.proposalKind || '').toLowerCase(); if (pk === 'reduced' || pk === 'shortfall') { kind = 'sv' + pk; q.kind = kind; block = schema.blockOfQuote[kind]; }
      if (kind === 'svfna') { var k1 = qkey(q.number), at1 = k1 ? ['svReduced', 'svShortfall'].filter(function (b1) { return state.blocks[b1].quotes.some(function (y) { return y && !y.removed && !y.counterOf && qkey(y.number) === k1; }); })[0] : null; if (at1 && pk !== 'fna') { kind = schema.blocksById[at1].qkind; q.kind = kind; block = at1; } }          /* Studio 3.10.36 (a): a proposal an earlier Load placed as reduced (or shortfall) stays there when read again, one quote */
      ['comparative', 'svFna'].forEach(function (b0) { if (b0 === block) return; var fa = state.blocks[b0].quotes, k0 = qkey(q.number), was0 = k0 ? fa.filter(function (x) { return x && !x.counterOf && qkey(x.number) === k0 && !(state.blocks[block].quotes.some(function (y) { return y && qkey(y.number) === k0; })); })[0] : null; if (was0) { fa.splice(fa.indexOf(was0), 1); was0.kind = kind; was0.servicing = true; state.blocks[block].quotes.push(was0); } });          // an earlier Load kept it as a comparative quote (or as the FNA): it moves with its ticks, one quote, never two
    }
    if (read) q.lines = data.lines.map(function (l) { return line(l, src, { quote: true, abi: data.abi, premium: data.premium, bright: /bright/i.test(String(data.insurer || q.insurer || '')) }); });
    if (read && calc.retypeLines(q)) q.lines.forEach(calc.settleLine);                                     // Studio 3.5.6: a BrightRock line read as Additional expense needs is the dread need, its amount severe illness
    if (!s(data.aciText) && read) { var lw = data.lines.filter(function (l) { return l && s(l.aciText); })[0]; if (lw) q.aciText = s(lw.aciText); }          // the ACI words belong to the quote: the lines show the same
    if (read) { enrich(state, q); childNames(state, q, ''); }
    if (data.printedTotals && typeof data.printedTotals === 'object') q.printedTotals = pillarsOf(data.printedTotals);
    if (read) fixHousehold(q, '');          // Studio 3.10.24 (item 2): the household's life cover proved by the quote's own printed total
    if (data.uwTerms && typeof data.uwTerms === 'object') { var pt0 = termsFromGrid(data.uwTerms, file), st0 = ['printed', 'none', 'absent', 'unreadable'].indexOf(data.uwTerms.status) >= 0 ? data.uwTerms.status : (pt0.loadings.length || pt0.exclusions.length ? 'printed' : 'none'); if (st0 === 'printed' && !(pt0.loadings.length || pt0.exclusions.length)) st0 = 'none';
      pt0.page = calc.isNum(n(data.uwTerms.termsPage)) ? n(data.uwTerms.termsPage) : null; pt0.status = st0; pt0.file = String(file || ''); pt0.pages = (Array.isArray(data.uwTerms.unreadablePages) ? data.uwTerms.unreadablePages : []).map(n).filter(calc.isNum);
      if (st0 === 'unreadable') { pt0.loadings = []; pt0.exclusions = []; } q.printedTerms = pt0; }          // Studio 3.9.1: what the quote's own Underwriting terms page says, with whether it was read          // Studio 3.9: the quote's own Underwriting terms page, kept APART from its terms (never drawn as the quote's: a counter offer's terms come from its letter)
    if (!o.nameOnly && (data.premium != null || data.premIncl != null || data.premExcl != null)) calc.readFee(q, data);          /* Studio 3.10.14 (Paul 10/12 17:12): the printed total INCLUDING the policy fee; never + R20 */
    q.st = 'verify'; q.by = 'page'; q.src = src; q.status = 'pending';
    { var ef = effectiveOf(data); if (ef && !s(q.startDate)) q.startDate = ef; }          /* Studio 3.10.53 (item 3b, Paul 16/12 15:07): the quote's own printed effective date ('Date the policy changes will take effect') is its start date, shown beside its premium; a typed date is never changed */
    if (o.counterOf && o.reducedFrom) {          /* Studio 3.10.29 (item 3, contract revision iii): a Reduced COL quote names the COL it was reduced from; until it prints its own, it carries the COL's terms and expiry */
      q.reducedFrom = String(o.reducedFrom); var col0 = store.findQuote(state, o.reducedFrom);
      if (col0) { if (!calc.termsCount(q.terms) && calc.termsCount(col0.terms)) q.terms = JSON.parse(JSON.stringify(col0.terms)); q.offer = q.offer || {}; if (col0.offer && col0.offer.expires) q.offer.expires = col0.offer.expires; }
    }
    if (o.counterOf) { q.counterOf = o.counterOf; q.uw = null; q.offer = q.offer || {}; if (!read) q.lines = []; var rt0 = store.findQuote(state, o.counterOf); if (rt0 && !s(data.insurer)) q.insurer = rt0.insurer; }                 // a counter offer quote (round 1.2): the same kind and block as the quote the client accepted, no lines of the Fact Find
    var place = null;
    if (o.replaces) {
      var old = store.findQuote(state, o.replaces);
      if (old) {
        if (old.counterOf) { q.counterOf = old.counterOf; q.offer = JSON.parse(JSON.stringify(old.offer || {})); q.terms = JSON.parse(JSON.stringify(old.terms || { loadings: [], exclusions: [] })); q.uw = null; if (!read) q.lines = []; place = old; }       // a counter offer that is replaced stays a counter offer, with its letter and terms
        if (schema.isServicingKind(kind)) { if (!q.onPolicy && old.onPolicy) q.onPolicy = JSON.parse(JSON.stringify(old.onPolicy)); if (!q.reason && old.reason) q.reason = old.reason; }          // Replace quote keeps the policy the quote is about and the adviser's reason
        calc.allQuotes(state).forEach(function (x) { if (x.counterOf === old.id) x.counterOf = q.id; });                                          // and the counter offers of a quote that is replaced follow the new quote
        old.removed = true; old.replacedBy = q.id; q.replaces = old.id;
      }
    }
    var same = o.replaces ? null : quoteIn(state, block, q.number);
    if (!same && !o.replaces && !qkey(q.number) && file) same = calc.rawQuotes(state, block).filter(function (x) { return x && x.id !== q.id && x.src && x.src.file === String(file) && !x.removed; })[0] || null;          /* Studio 3.10.18 (item o): the SAME file is never loaded twice (a quote with no number read again merges into its own card) */
    if (same && !!o.counterOf !== !!same.counterOf) same = null;                                          // a counter offer is never merged into an ordinary quote (or the other way round)                                         // the same number in the same block (not the quote that is being replaced): ONE quote, never two (Paul, 23 November)
    if (same) {
      if (!read && quoteRead(same)) return { quote: same, read: false, duplicate: same, merged: 'kept' };   // only a name and a number: what was read is never replaced by it
      var keep = { id: same.id, status: same.status, uw: same.uw, second: same.second, counterOf: same.counterOf, reducedFrom: same.reducedFrom || q.reducedFrom, offer: same.offer, terms: same.terms, repl: same.repl, policyNo: same.policyNo, startDate: same.startDate || q.startDate, why: same.why, cmp: same.cmp, replaces: same.replaces, replacedBy: same.replacedBy, onPolicy: same.onPolicy || q.onPolicy, reason: same.reason || q.reason, typed: same.typed };          // the adviser's choices (status, underwriting, terms, replacements) are never lost to a second reading
      var was = JSON.parse(JSON.stringify(same)); if (read) { keepMatchedChildren(was.lines, q.lines); keepPerson(was.lines, q.lines); } keepItem(was, q, ['premium', 'date', 'insurer']);          /* Studio 3.10.7 (Paul 10:41): a quote read again keeps what Paul ticked or typed */
      Object.keys(same).forEach(function (k) { delete same[k]; }); Object.assign(same, q, keep); if (!same.typed) delete same.typed; if (was.st === 'confirmed' && was.by === 'person' && !same.docWins) { same.st = 'confirmed'; same.by = 'person'; } notePrinted(same); calc.alignPremiums(state);
      return { quote: same, read: read, duplicate: same, merged: 'again' };
    }
    var dup = findQuoteByNumber(state, q.number);                                                           // a quote with this number (not removed) is already there: the caller says so
    var arr = state.blocks[schema.blockOfQuote[kind]].quotes; if (place && arr.indexOf(place) >= 0) arr.splice(arr.indexOf(place) + 1, 0, q); else arr.push(q);          // a replaced counter offer keeps its place: replacing the older one never makes the replacement the live one
    notePrinted(q); calc.alignPremiums(state);
    return { quote: q, read: read, duplicate: dup || null, unsure: unsure };
  }
  /* A policy schedule fills the details of one item of block 1. Returns the item, or null when none matches (the schedule is for a policy that is not in the Fact Find). */
  function matchItem(items, data, getName, block) {
    var pn = qkey(data.policyNo || ''), hits = items.filter(function (i) { return !i.removed; });
    var byNo = pn ? hits.filter(function (i) { return qkey(i.policyNo) === pn || (!!i.astuteNo && qkey(i.astuteNo) === pn); }) : [];
    if (!byNo.length && pn && pn.length >= 6) byNo = hits.filter(function (i) { return calc.sameNo(i.policyNo, pn) || (!!i.astuteNo && calc.sameNo(i.astuteNo, pn)); });          /* Studio 3.10.34 (item 9): the same number with its zeros lost or added */          // Studio 3.10.25 (item 1): Astute's account number kept apart
    if (byNo.length === 1) return byNo[0];
    var nk = function (v) { return calc.norm(calc.tradeName ? calc.tradeName(v) || v : v).replace(/ /g, ''); };          /* Studio 3.4 (item 12): "NinetyOne" and "Ninety One" are one provider */
    var who = nk(getName(data)), byName = who ? hits.filter(function (i) { var m = nk(getName(i)); return m && (m === who || who.indexOf(m) >= 0 || m.indexOf(who) >= 0); }) : [];
    if (byName.length <= 1) return byName.length ? byName[0] : null;
    /* more than one policy of this insurer (two Liberty policies): the policy number, then the premium (the Fact Find's monthly spend against the schedule's), then the one no document has filled yet */
    var prem = n(data.premium), byPrem = calc.isNum(prem) ? byName.filter(function (i) { return calc.isNum(i.premium) && Math.abs(i.premium - prem) <= 1 && !(block === 'policies' && pn && qkey(i.policyNo || '') && qkey(i.policyNo || '') !== pn); }) : [];          /* Studio 3.10.13: a schedule never takes a policy that carries ANOTHER number by its premium */
    if (byPrem.length === 1) return byPrem[0];
    var pool = byPrem.length ? byPrem : byName, open = pool.filter(function (i) { return i.st === 'ff' || i.st === 'empty' || (i.src && i.src.kind === 'astute' && i.st !== 'confirmed'); });          // a policy only Astute has filled is still open to its schedule
    if (byPrem.length > 1 && open.length >= 1) return open[0];                                              // the same premium twice: the first one nothing has filled yet
    /* Studio 3.10.13 (item 0, the Fix Skills chat's report; Paul chose A): a SCHEDULE with its own number, whose insurer's other entries are only numberless Fact Find rows (and policies with OTHER numbers), is added by its number
       (none), never "ambiguous": calc.linkFfRows then joins the rows by product words. Two real policies of one insurer still ask. */
    if (block === 'policies' && pn && byName.some(calc.ffSkeleton) && byName.every(function (i) { return calc.ffSkeleton(i) || (qkey(i.policyNo || '') && qkey(i.policyNo || '') !== pn); })) return null;
    return { ambiguous: byName };
  }
  /* Studio 3.9: a document's own Underwriting terms grid (the uwTerms of a schedule or a quote) as terms rows { loadings, exclusions } in the shape a counter offer's terms have (the four pillars from the one table, schema.cellOf). */
  function termsFromGrid(g, file) {
    g = g && typeof g === 'object' ? g : {}; var cells = Array.isArray(g.cells) ? g.cells : [], t = { loadings: [], exclusions: [] };
    var src = function (page) { var x = srcOf('schedule', file); x.page = calc.isNum(n(page)) ? n(page) : null; return x; };
    cells.forEach(function (cell) {
      if (!cell || !schema.needGroupById[cell.need] || !schema.columnGroupById[cell.column]) return;
      var pct = n(cell.loading); if (!calc.isNum(pct) || !(pct > 0)) return;
      if (t.loadings.some(function (x) { return x.need === cell.need && x.column === cell.column; })) return;
      t.loadings.push({ benefit: schema.cellOf(cell.need, cell.column).benefit, pct: pct, kind: null, reason: '', need: cell.need, column: cell.column, st: 'confirmed', by: 'page', match: 'document', src: src(g.termsPage) });
    });
    (Array.isArray(g.exclusions) ? g.exclusions : []).forEach(function (e) {
      if (!e || (!s(e.no) && !s(e.what))) return;
      var no = s(e.no), applies = [];
      cells.forEach(function (cell) { if (cell && schema.needGroupById[cell.need] && schema.columnGroupById[cell.column] && Array.isArray(cell.exclusions) && no && cell.exclusions.some(function (x) { return calc.norm(String(x).replace(/\*/g, '')) === calc.norm(no.replace(/\*/g, '')); })) applies.push({ need: cell.need, column: cell.column }); });
      if (t.exclusions.some(function (x) { return calc.norm(x.no) === calc.norm(no); })) return;
      t.exclusions.push({ no: no, benefit: schema.cellsBenefit(applies), what: calc.ownNumberOut(s(e.what), no) || '', why: s(e.type) || '', applies: applies, st: 'confirmed', by: 'page', match: 'document', src: src(e.page || g.exclusionsPage), page: calc.isNum(n(e.page)) ? n(e.page) : null });
    });
    /* an exclusion listed in a cell but missing from the exclusions table still counts, with its number only */
    cells.forEach(function (cell) { if (!cell || !schema.columnGroupById[cell.column] || !Array.isArray(cell.exclusions)) return; cell.exclusions.forEach(function (x) { var no = s(x); if (!no || t.exclusions.some(function (e) { return calc.norm(String(e.no).replace(/\*/g, '')) === calc.norm(no.replace(/\*/g, '')); })) return; var applies = cells.filter(function (c2) { return c2 && schema.columnGroupById[c2.column] && Array.isArray(c2.exclusions) && c2.exclusions.some(function (y) { return calc.norm(String(y).replace(/\*/g, '')) === calc.norm(no.replace(/\*/g, '')); }); }).map(function (c2) { return { need: c2.need, column: c2.column }; }); t.exclusions.push({ no: no, benefit: schema.cellsBenefit(applies), what: '', why: '', applies: applies, st: 'confirmed', by: 'page', match: 'document', src: src(g.termsPage), page: null }); }); });
    return t;
  }
  var TERMS_STATUS = ['printed', 'none', 'absent', 'unreadable'];
  /* what a schedule's reading said about its Underwriting terms: item.termsCheck { status, file, pages, date } and, when it prints them (or prints them all No), item.terms from the schedule; a newer schedule that has no such section takes an older schedule's terms away (the newest schedule decides) */
  function policyTermsFrom(item, data, file, schedDate) {
    var g = data && data.uwTerms && typeof data.uwTerms === 'object' ? data.uwTerms : null; if (!g) return;
    var t = termsFromGrid(g, file), st = TERMS_STATUS.indexOf(g.status) >= 0 ? g.status : null;
    if (!st) st = t.loadings.length || t.exclusions.length ? 'printed' : (g.cells || g.exclusions) ? 'none' : null;
    if (st === 'printed' && !(t.loadings.length || t.exclusions.length)) st = 'none';
    if (!st) return;
    var pages = (Array.isArray(g.unreadablePages) ? g.unreadablePages : []).map(n).filter(calc.isNum);
    item.termsCheck = { status: st, file: String(file || ''), pages: pages, date: schedDate || today() };
    if (st === 'printed' || st === 'none') { var t0 = item.terms; item.terms = { loadings: st === 'printed' ? t.loadings : [], exclusions: st === 'printed' ? t.exclusions : [], src: { kind: 'schedule', file: String(file || ''), page: calc.isNum(n(g.termsPage)) ? n(g.termsPage) : null, date: schedDate || today() } }; if (st === 'printed') calc.keepReason(t0, item.terms, null); }          /* Studio 3.10.41: a re-read schedule keeps the reason for its loadings */
    else if (item.terms && item.terms.src && item.terms.src.kind === 'schedule') delete item.terms;
  }
  /* Studio 3.10 (Paul, item 2): JOINT LIFE. A schedule that covers two lives (one policy number) is ONE policy: the life whose name is this client's is "self", the other is "other"; each line says whose benefit it is (lifeAssured).
     The premium is never split: a premium printed per life (BrightRock) gives this client's own premium (and the other's, shown, not counted); one premium for both (Liberty) is the joint premium, in full. */
  function nameWords(v) { return String(v || '').toLowerCase().replace(/\b(mr|mrs|ms|miss|dr|prof)\b\.?/g, ' ').replace(/[^a-z\s'-]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 1; }); }
  /* Studio 3.10.3 (Paul's real client, item 5): two lives printed with title + initial + the SAME surname ("MR R SURNAME" / "MRS L SURNAME") reduced to the surname alone and could not be told apart. A life is read whole:
     its title (Mr = male, Mrs / Ms / Miss = female), its first names, its initials (single letters kept; a first name gives its own initial), and the surname is left out (the client's surname, else the last word): a shared
     surname never decides. */
  function lnorm(v) { return String(v || '').toLowerCase().replace(/[^a-z]/g, ''); }
  /* two words the same, or one letter apart (a letter added, dropped or changed) when both are four letters or more */
  function nearWord(a, b) {
    a = String(a || ''); b = String(b || ''); if (a === b) return true; if (a.length < 4 || b.length < 4 || Math.abs(a.length - b.length) > 1) return false;
    var i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
    return d + (a.length - i) + (b.length - j) <= 1;
  }
  var TITLE_SEX = { mr: 'm', mrs: 'f', ms: 'f', miss: 'f', mev: 'f', mnr: 'm' };
  function lifeOf(v, surname) {
    var t = String(v || '').toLowerCase().replace(/[^a-z\s'-]/g, ' ').split(/\s+/).filter(Boolean), title = null;
    var ti = t.findIndex(function (w) { return /^(mr|mrs|ms|miss|mev|mnr)$/.test(w); }); if (ti > 0) t = t.slice(ti);          /* a label in front of the life ("Joint Life Cover - Mrs <surname>") is not part of it */
    while (t.length && /^(mr|mrs|ms|miss|dr|prof|mev|mnr|adv|rev)$/.test(t[0])) { if (TITLE_SEX[t[0]]) title = t[0]; t.shift(); }
    var sw = String(surname || '').toLowerCase().replace(/[^a-z\s'-]/g, ' ').split(/\s+/).filter(Boolean);
    /* the surname is taken off the end whole (a compound surname too), also when the schedule spells it one letter differently from the Fact Find; a life written as title + surname then has only its title to decide (the Fix Skills chat's
       real-file test of 8936dd3: "Joint Life Cover - Mrs <surname>") */
    if (sw.length && t.length >= sw.length && t.slice(-sw.length).every(function (w, i) { return nearWord(w, sw[i]); })) t = t.slice(0, -sw.length);
    else if (t.length > 1) t = t.slice(0, -1);
    else if (t.length === 1 && t[0].length > 1 && sw.some(function (x) { return nearWord(t[0], x); })) t = [];
    /* Studio 3.10.34 (item 1, the Fix Skills chat 13/12): initials written together in capitals ("LM <SURNAME>") are initials, never a first name: the client's own keyman policy was taken for the spouse's */
    var caps = {}; String(v || '').replace(/[^A-Za-z\s'-]/g, ' ').split(/\s+/).forEach(function (w) { if (/^[A-Z]{2,3}$/.test(w) && !/^(MR|MRS|MS|DR|MEV|MNR|ADV|REV)$/.test(w)) caps[w.toLowerCase()] = 1; });
    t = [].concat.apply([], t.map(function (w) { return caps[w] && !sw.some(function (x) { return nearWord(w, x); }) ? w.split('') : [w]; }));
    var first = t.filter(function (w) { return w.length > 1; }), initials = t.map(function (w) { return w.charAt(0); });
    return { title: title, sex: title ? TITLE_SEX[title] : null, first: first, initials: initials };
  }
  /* -1: clearly another person; 0: nothing tells; 1, 2, 3: the more it agrees (an initial, a first name, and the title's sex agreeing). me = { first, initial, sex } of this client. */
  function lifeScore(life, me) {
    var sc = 0;
    if (me.first && life.first.length) { if (life.first.indexOf(me.first) >= 0) sc += 2; else return -1; }
    else if (me.initial && life.initials.length) { if (life.initials[0] === me.initial) sc += 1; else return -1; }
    if (me.sex && life.sex) { if (life.sex === me.sex) sc += 1; else return -1; }
    return sc;
  }
  function meOf(state) {
    var h = (state && state.header) || {}, fh = (state && state.factFind && state.factFind.facts && state.factFind.facts.header) || {};
    var fn = nameWords(h.fname || fh.fname)[0] || null, g = String(fh.gender || '').toLowerCase();
    return { first: fn, initial: fn ? fn.charAt(0) : (String(h.fname || '').trim().charAt(0).toLowerCase() || null), sex: /^f/.test(g) ? 'f' : /^m/.test(g) ? 'm' : null, sname: h.sname || fh.sname || '' };
  }
  /* Is this line's life the OTHER life? It must agree with the other life and not with this client's (by what differs between the two: first name, initial, title). */
  function sameLife(a, b) {
    if (a.first.length && b.first.length) return a.first[0] === b.first[0] && (!a.sex || !b.sex || a.sex === b.sex);
    if (a.initials.length && b.initials.length && a.initials[0] !== b.initials[0]) return false;
    if (a.sex && b.sex && a.sex !== b.sex) return false;
    return !!(a.initials.length && b.initials.length) || !!(a.sex && b.sex);
  }
  function isOtherLife(nm, jn) {
    if (!s(nm)) return false;
    var sn = jn.sname || '', w = lifeOf(nm, sn), me = lifeOf(jn.self, sn), ot = lifeOf(jn.other, sn);
    if (lnorm(nm) === lnorm(jn.other) && lnorm(jn.other) !== lnorm(jn.self)) return true;
    if (lnorm(nm) === lnorm(jn.self)) return false;
    return sameLife(w, ot) && !sameLife(w, me);
  }
  /* Studio 3.10.9 (Paul 09/12 16:26, item 2): a row of a source with several lives (a classic overview's joint rows, an Astute report) is matched to each life by title + initial + name, NEVER by its position. true: this client's life;
     false: another person; null: nothing tells (and nothing is taken from it on a joint policy). */
  function rowIsSelf(life, o, state) {
    if (!s(life)) return null;
    var me = meOf(state);
    if (o && o.joint && o.joint.self) {
      var jn = { self: o.joint.self, other: o.joint.other, sname: me.sname };
      if (lnorm(life) === lnorm(jn.self) && lnorm(jn.self) !== lnorm(jn.other)) return true;
      if (isOtherLife(life, jn)) return false;
      var w = lifeOf(life, me.sname), ms = lifeOf(jn.self, me.sname), ot = lifeOf(jn.other, me.sname);
      return sameLife(w, ms) && !sameLife(w, ot) ? true : null;
    }
    var sc = lifeScore(lifeOf(life, me.sname), me); return sc > 0 ? true : sc < 0 ? false : null;
  }
  /* the client's own income protector in a classic overview's policy block: from the row named as this client; a joint policy's rows that name nobody give nothing (never the first row) */
  function ownRowIp(b, o, state) {
    var rows = Array.isArray(b && b.rows) ? b.rows.filter(function (r) { return calc.isNum(n(r.ip)); }) : [];
    if (!rows.length) {
      var tf = b && b.totalFor; if (o && o.joint) return tf && s(tf.life) && calc.isNum(n(tf.ip)) && rowIsSelf(tf.life, o, state) === true ? n(tf.ip) : (b && b.ipSelf === true && calc.isNum(n(b.ip)) ? n(b.ip) : null);          /* Studio 3.10.10 (Fault A, Paul's laptop): a joint block with no per-life rows gives no income protector (the reading may have taken the FIRST row: the spouse's); the client's TOTAL COVERS row does */
      return calc.isNum(n(b && b.ip)) ? n(b.ip) : n(b && b.ipFirst);
    }
    var named = rows.filter(function (r) { return s(r.life); });
    if (!named.length) return rows.length === 1 && !(o && o.joint) ? n(rows[0].ip) : null;
    var mine = rows.filter(function (r) { return rowIsSelf(r.life, o, state) === true; });
    return mine.length === 1 ? n(mine[0].ip) : null;
  }
  function ownExtra(x, o, state) { if (!s(x.life)) return !(o && o.joint); return rowIsSelf(x.life, o, state) === true; }
  function jointFrom(state, item, data) {
    var j = data && data.joint; if (!j || !Array.isArray(j.lives) || j.lives.filter(function (x) { return s(x); }).length < 2) return null;
    var me = meOf(state), lives = j.lives.map(s).filter(Boolean);
    var sc = lives.map(function (nm) { return lifeScore(lifeOf(nm, me.sname), me); });
    var best = sc.indexOf(Math.max.apply(null, sc)), sure = sc.filter(function (x) { return x === sc[best]; }).length === 1 && sc[best] >= 0 && (sc[best] > 0 || sc.some(function (x) { return x < 0; }));
    var self = lives[best], other = lives.filter(function (x, i) { return i !== best; })[0] || '';
    var jn = { self: self, other: other, sname: me.sname };
    var per = Array.isArray(j.premiumPerLife) ? j.premiumPerLife.filter(function (x) { return x && calc.isNum(n(x.premium)); }) : [], mineP = null, otherP = null;
    per.forEach(function (x) { if (!isOtherLife(x.life, jn) && (lnorm(x.life) === lnorm(self) || lifeScore(lifeOf(x.life, me.sname), me) > 0)) mineP = n(x.premium); else otherP = n(x.premium); });
    item.joint = { self: self, other: other, premium: calc.isNum(mineP) ? 'perLife' : 'joint', otherPremium: calc.isNum(otherP) ? otherP : null };
    if (!sure) item.joint.undecided = true;          /* never a silent guess: an amber check asks which life is the client */
    if (calc.isNum(mineP)) item.premium = mineP;
    return jn;
  }
  /* Studio 3.10.17 (h, the Fix Skills chat, Paul's GO 13:23): a credit life policy: its benefits as WORDS, never invented amounts; the premium as printed (a rate per R1000 kept as words); linked to the Fact Find's debt with the
     same lender and facility; not counted in the client's cover totals unless the document gives a rand sum assured (only then does it keep amount lines). */
  function creditLifeFill(state, item, data) {
    var fac = s(data.facility) || s(data.covers) || '', words = 'Outstanding balance of ' + (fac || 'the credit agreement');
    item.creditLife = true; if (fac) item.creditFacility = fac; if (s(data.lender)) item.creditLender = s(data.lender);
    if (s(data.premiumRate)) item.premiumRate = s(data.premiumRate);
    var b = data.benefits && typeof data.benefits === 'object' ? data.benefits : (data.benefits = {});
    if (!s(b.life)) b.life = words; if (!s(b.lsd)) b.lsd = words; if (!s(b.ip)) b.ip = 'Instalments for up to 12 months'; if (!s(b.sev)) b.sev = 'N/A';
    var rand = (Array.isArray(data.lines) ? data.lines : []).some(function (l) { return l && ['life', 'sev', 'lsd'].some(function (p) { return l[p] && typeof l[p] === 'object' && calc.isNum(n(l[p].lump)) && n(l[p].lump) > 0; }); });
    if (!rand) data.lines = [];
    ['gross', 'value', 'monthly'].forEach(function (k) { delete data[k]; });          // never a fund value
    var link = creditDebtOf(state, item, data); if (link) item.creditFor = link;
  }
  function creditDebtOf(state, item, data) {
    var debts = (state.factFind && state.factFind.facts && state.factFind.facts.debts) || [], bank = function (v) { var t = String(v || '').toLowerCase(); return /fnb|first\s*national|firstrand/.test(t) ? 'fnb' : /absa/.test(t) ? 'absa' : /nedbank/.test(t) ? 'nedbank' : /standard\s*bank|stanlib|liberty/.test(t) ? 'sb' : /capitec/.test(t) ? 'capitec' : /wesbank/.test(t) ? 'wesbank' : t.replace(/[^a-z]/g, ''); };
    var lb = bank(s(data.lender) || s(data.provider) || s(data.insurer) || item.insurer), fac = String(s(data.facility) || '').toLowerCase().split(/[^a-z]+/).filter(function (w) { return w.length > 3; });
    var hits = debts.filter(function (d) { return d && lb && bank(d.prov) === lb; });
    if (hits.length > 1 && fac.length) hits = hits.filter(function (d) { var t = String((d.desc || '') + ' ' + (d.type || '')).toLowerCase(); return fac.some(function (w) { return t.indexOf(w) >= 0; }); });
    return hits.length === 1 ? s(hits[0].desc || hits[0].type) : '';
  }
  /* Studio 3.10.18 (item n, Paul's GO 11/12 13:43): another insurer's benefit printed with a cover amount and a R0.00 premium (a vitality fund, a cash conversion benefit, a free funeral benefit), or a benefit with a premium and
     no cover, is its OWN line as printed (an extra benefit, shown, never in a total): it is never dropped and never added into the main life cover, unless the schedule's own printed life total includes it (then the lines stay and
     the schedule's total is what shows). */
  var EXTRA_LINE = /vitality|cash\s*conversion|funeral|last\s*expenses|premium\s*(?:protector|waiver)|waiver\s*of\s*premium|paid[\s-]*up|immediate\s*expense|pay\s*back|education\s*protector|guaranteed\s*dependant|accidental\s*death\s*benefit/i;
  function splitExtraLines(item, src, file) {
    if (!item || !Array.isArray(item.lines) || !s(item.insurer) || /bright/i.test(item.insurer)) return 0;
    var lump = function (l) { return l && l.life && typeof l.life === 'object' && calc.isNum(l.life.lump) ? l.life.lump : 0; };
    var cand = item.lines.filter(function (l) { return l && !l.removed && l.type === 'other' && EXTRA_LINE.test(String(l.label || '')); }); if (!cand.length) return 0;
    var pt = item.printedTotals && item.printedTotals.life && calc.isNum(item.printedTotals.life.lump) ? item.printedTotals.life.lump : null, all = item.lines.reduce(function (a, l) { return a + (l && !l.removed ? lump(l) : 0); }, 0);
    if (pt != null && Math.abs(pt - all) < 1 && cand.some(function (l) { return lump(l) > 0; })) return 0;          // the schedule's own total includes them
    var ex = Array.isArray(item.extras) ? item.extras : [], n0 = 0;
    cand.forEach(function (l) {
      var nm = String(l.label || '').trim(), cell = function (p, k) { return l[p] && typeof l[p] === 'object' && calc.isNum(l[p][k]) ? l[p][k] : null; };
      var lp = cell('life', 'lump') || cell('sev', 'lump') || cell('lsd', 'lump'), mo = cell('ip', 'monthly') || cell('life', 'monthly') || cell('lsd', 'monthly');
      if (!ex.some(function (e) { return e && lnorm(e.name) === lnorm(nm); })) ex.push({ name: nm, monthly: mo, lump: lp, premium: null, period: s(l.term) || '', wording: '', assured: l.assured === 'other' ? 'other' : null, life: '', src: { kind: 'schedule', file: String(file || '') }, st: 'verify', by: 'page' });
      item.lines.splice(item.lines.indexOf(l), 1); n0++;
    });
    if (ex.length) item.extras = ex; return n0;
  }
  function applyPolicy(state, item, data, file) {
    if (data && (data.creditLife === true || calc.isCreditLife(data))) creditLifeFill(state, item, data);          /* Studio 3.10.17 (h) */
    var before = JSON.parse(JSON.stringify({ lines: item.lines || [], st: item.st, by: item.by, premium: item.premium, feeIn: item.feeIn, feeAssumed: item.feeAssumed, feeTyped: item.feeTyped, policyNo: item.policyNo, doc: item.doc, aciText: item.aciText, abi: item.abi, product: item.product }));          /* Studio 3.10.7 (Paul 10:41): what Paul ticked or typed, before the fresh reading */
    if (state && state.blocks && state.blocks.group) unplaceGroup(state, file);          /* Studio 3.10 (item 1): one document is never in both */
    var src = srcOf('schedule', file); if (item) delete item.noSchedule;          /* Studio 3.10 (item 8): a schedule read again ends "No policy schedule on file" */
    ['insurer', 'product', 'policyNo'].forEach(function (k) { if (s(data[k])) item[k] = k === 'insurer' ? calc.tradeName(s(data[k])) : s(data[k]); });          /* Studio 3.10.15 (item G1) */
    ['owner', 'purpose'].forEach(function (k) { if (s(data[k])) item[k] = s(data[k]); });
    spouseOwnSet(state, item, s(data.owner), [].concat(data.livesAssured || [], data.lifeAssured || []), s(data.beneficiary));          /* Studio 3.10.17 (j) */          /* Studio 3.10 (item 10): who owns it and what it is for decide personal or business */
    if (s(data.quoteNo)) item.quoteNo = String(s(data.quoteNo)).replace(/\D/g, '');
    if (s(data.broker)) item.docBroker = s(data.broker);          /* Studio 3.5.3 (item 4): the broker the schedule names */
    cmpStatusOf(item, data);          /* Studio 3.5.1 (Paul 16:23) */          /* Studio 3.5: the cover proposal the schedule is built on (its change moment pay-out guide carries this number) */
    if (dmy(data.doc)) item.doc = dmy(data.doc);
    if (dmy(data.scheduleDate)) src.docDate = dmy(data.scheduleDate);          // Studio 3.0 (spec 5.1): the date on the schedule, shown with its figures
    ['premium', 'aci', 'abi', 'baseIncrease', 'policyFee'].forEach(function (k) { if (data[k] !== undefined && data[k] !== null) item[k] = n(data[k]); });          // Studio 3.10.2: policyFee          // Studio 3.4: baseIncrease
    if (data.premium != null || data.premIncl != null || data.premExcl != null) calc.readFee(item, data);          /* Studio 3.10.14 (Paul 10/12 17:12): the printed total INCLUDING the policy fee; never + R20 */
    if (s(data.aciText)) item.aciText = s(data.aciText);
    if (item.aciText && calc.isCoverIncrease(item.aciText)) { var cip = calc.coverIncreasePct(item); if (cip != null && !calc.isNum(item.abi)) item.abi = cip; if (cip != null && item.aci === cip) item.aci = null; delete item.aciText; }          /* Studio 3.10.10 (Fault B): a cover increase is the ABI, never the ACI */
    setAbiText(item, data);          /* Studio 3.10.18 (item q) */
    calc.settleAciAbi(item, s(data.premiumStructure));          /* Studio 3.10.13 (item 1, Paul's rule): the Premium structure is the ACI, the cover increase the ABI */
    { var pr = smokerRates(data); if (pr) item.rates = pr; }          /* Studio 3.9.1 (Paul 15:16); 3.9.3: the smoker status in any form ("(male, non-smoker)") */          /* Studio 3.9.1 (Paul 15:16): smoker or non-smoker rates, as the schedule prints them */
    if (Array.isArray(data.aciPoints)) { var ip = data.aciPoints.map(s).filter(Boolean).slice(0, 3); if (ip.length) item.aciPoints = ip; }
    if (data.ipAge !== undefined && calc.isNum(n(data.ipAge))) item.ipAge = n(data.ipAge) === 70 ? 70 : 65;
    else if (!calc.isNum(item.ipAge)) item.ipAge = 65;          // Studio 3.2 (item 3): disability to age 65 unless the schedule says 70
    item.cession = data.ceded === true || data.ceded === 'true';          // Studio 3.2 (item 3): Ceded only when the schedule says so, else Not ceded
    if (data.benefits && typeof data.benefits === 'object') { item.benefits = item.benefits || {}; ['life', 'sev', 'lsd', 'ip'].forEach(function (k) { if (s(data.benefits[k])) item.benefits[k] = s(data.benefits[k]); }); }
    var jn = jointFrom(state, item, data);          /* Studio 3.10 (Paul, item 2): a joint-life schedule */
    if (data.lines && data.lines.length) item.lines = data.lines.map(function (l) { var x = line(l, src, { premium: data.premium, bright: /bright/i.test(String(data.insurer || item.insurer || '')) }); if (jn && l && isOtherLife(l.lifeAssured, jn)) x.assured = 'other'; return x; });
    if (Array.isArray(data.extras)) {          /* Studio 3.10.3 (item 6): every extra benefit (a Retrenchment Protector) is its own item, never a line and never in a total */
      var ex = data.extras.filter(function (x) { return x && s(x.name); }).map(function (x) { return { name: s(x.name), monthly: calc.isNum(n(x.monthly)) ? n(x.monthly) : null, lump: calc.isNum(n(x.lump)) ? n(x.lump) : null, premium: calc.isNum(n(x.premium)) ? n(x.premium) : null, period: s(x.period) || '', wording: s(x.wording) || '', assured: jn && isOtherLife(x.lifeAssured, jn) ? 'other' : null, life: s(x.lifeAssured) || '', src: { kind: 'schedule', file: String(file || '') }, st: 'verify', by: 'page' }; });
      if (ex.length) item.extras = ex; else delete item.extras;
    }
    if (data.printedTotals && typeof data.printedTotals === 'object') item.printedTotals = pillarsOf(data.printedTotals);          // Studio 3.1 (spec 4.4): the schedule's own totals, shown under its lines
    if (data.lines && data.lines.length) fixHousehold(item, '');          // Studio 3.10.24 (item 2): the household's life cover proved by the schedule's own printed total
    splitExtraLines(item, src, file);          /* Studio 3.10.18 (item n) */
    if (data.letter === true) item.letter = { file: String(file || ''), date: dmy(data.letterDate) || null }; else delete item.letter;          /* Studio 3.10.18 (item l): a risk letter is read as a policy; a schedule read later ends it */
    store.flattenPolicyLines(item);                                                                         // the need-by-need lines are for a BrightRock policy only: any other insurer's policy is one row with its benefits
    if (calc.retypeLines(item)) (item.lines || []).forEach(calc.settleLine);                                  // Studio 3.5.6: a BrightRock line labelled Additional expense needs is the dread need, its amount severe illness
    policyTermsFrom(item, data, file, src.docDate);          /* Studio 3.9 (Paul, 4 December): the schedule's own Underwriting terms, a scanned page read as a picture */
    discoveryFrom(item, data, file, src.docDate);          /* Studio 3.10.10 (Paul's GO 09/12): Discovery's life parts, paid-up premium, own items, owner type, premium steps, broker printed, loadings and exclusions */
    childNames(state, item, '');          /* Studio 3.10.16 (item 6) */
    keepPerson(before.lines, item.lines); keepItem(before, item, ['premium', 'policyNo', 'doc', 'aciText', 'abi', 'product']);          /* Studio 3.10.7 (Paul 10:41) */
    { var sd = src.docDate || calc.figFileDate(file); if (sd) calc.addFigSrc(item, { kind: 'schedule', date: sd, file: String(file || ''), v: calc.figSnap(item) }); calc.settleLatest(state, item); }          /* Studio 3.10.8 (Paul 13:04): the schedule's figures as one source; the latest-dated source wins */
    if (before.st === 'confirmed' && before.by === 'person' && !item.docWins) { item.st = 'confirmed'; item.by = 'person'; return Object.assign(item, { src: src }); }
    item.st = 'verify'; item.by = 'page'; item.src = src; return item;
  }
  /* Studio 3.10.10 (Paul's GO 09/12, Discovery schedules, rows 3, 4, 6, 7, 8, 9, 10): what a Discovery (or any) schedule adds beyond the four pillars. Never a figure in a pillar or a total: lifeParts (the old layout's life cover parts,
     shown small under the total), paidUpPremium (shown under the premium), ownItems (Vitality Fund, Cash Conversion, Paid-up benefit, Immediate Expense Benefit: chips, never counted), premiumSteps, ownerType / assuranceType (decide
     personal or business), brokerPrinted (false: amber "Broker not printed"), abiText. The schedule's loadings and exclusions pre-fill the Loadings and/or exclusions box ONLY when it is empty (Paul's own text and choice are never replaced). */
  function discoveryFrom(item, data, file, docDate) {
    if (!item || !data) return;
    var num = function (v) { var x = n(v); return calc.isNum(x) ? x : null; };
    if (Array.isArray(data.lifeParts)) { var lp = data.lifeParts.filter(function (x) { return x && s(x.name) && calc.isNum(n(x.amount)); }).map(function (x) { return { name: s(x.name), amount: n(x.amount) }; }); if (lp.length > 1) item.lifeParts = lp; else delete item.lifeParts; }
    if (data.paidUpPremium !== undefined) { if (num(data.paidUpPremium) > 0) item.paidUpPremium = num(data.paidUpPremium); else delete item.paidUpPremium; }
    if (Array.isArray(data.ownItems)) { var oi = data.ownItems.filter(function (x) { return x && s(x.name); }).map(function (x) { return { name: s(x.name), amount: num(x.amount), monthly: num(x.monthly), endDate: dmy(x.endDate) || '', note: s(x.note) || '', src: { kind: 'schedule', file: String(file || '') } }; }); if (oi.length) item.ownItems = oi; else delete item.ownItems; }
    if (Array.isArray(data.premiumSteps)) { var ps = data.premiumSteps.filter(function (x) { return x && calc.isNum(n(x.premium)); }).map(function (x) { return { from: dmy(x.from) || '', premium: n(x.premium) }; }); if (ps.length) item.premiumSteps = ps; else delete item.premiumSteps; }
    ['ownerType', 'assuranceType'].forEach(function (k) { if (s(data[k])) item[k] = s(data[k]); });          /* abiText: setAbiText (Studio 3.10.18, item q) */
    if (data.brokerPrinted === false && !s(data.broker)) item.brokerPrinted = false; else if (s(data.broker)) delete item.brokerPrinted;
    if (/bright/i.test(String(item.insurer || ''))) return;          // BrightRock keeps its own terms rules (Studio 3.9)
    var tl = Array.isArray(data.termsLines) ? data.termsLines.map(s).filter(Boolean) : [], tt = item.termsText, mine = tt && tt.src && tt.src.kind === 'typed' && String(tt.text || '').trim();
    if (tl.length && !mine && !(tt && String(tt.text || '').trim())) item.termsText = { text: tl.join('\n'), src: { kind: 'schedule', file: String(file || ''), date: docDate || '', page: num(data.termsPage) } };
    if (!item.termsChoice) { if (tl.length || data.termsStatus === 'terms') item.termsChoice = 'terms'; else if (data.termsStatus === 'standard') item.termsChoice = 'standard'; }
  }
  /* Studio 3.10.7 (Paul 10:41): a document read AGAIN never undoes Paul's work: a line (or item) he ticked or typed keeps his figures; a fresh figure that differs is kept beside it as keptDiff { <cell>: { kept, doc } }
     (one amber check names both), never a silent overwrite. Lines are matched by need type, life (assured) and, for a debt, its name; then by their order among the same type. */
  var KEEP_CELLS = ['life.lump', 'life.monthly', 'sev.lump', 'lsd.lump', 'lsd.monthly', 'ip.monthly', 'waiting', 'term'];
  function cellGet(l, k) { var p = k.split('.'); return p.length > 1 ? (l[p[0]] && typeof l[p[0]] === 'object' ? l[p[0]][p[1]] : undefined) : l[k]; }
  function cellSet(l, k, v) { var p = k.split('.'); if (p.length > 1) { if (!l[p[0]] || typeof l[p[0]] !== 'object') l[p[0]] = {}; l[p[0]][p[1]] = v; } else l[k] = v; }
  /* Studio 3.10.17 (b, item G completed; WR Skills Fixes 1: "10% fixed" against "10.0%" and "Cover Summary" against "BrightRock Cover Summary" still raised "read again gives"): both sides are normalised before they are compared:
     case, spacing and punctuation; an insurer's name (any printed form) left out; a percentage compared as its number, with the words that only describe it (fixed, p.a., per annum, yearly, annual, increase) left out. A real change
     (another number, another product word) still differs. */
  var PCT_FILL = /\b(fixed|p\s*a|per\s+annum|per\s+year|yearly|annual(ly)?|annum|increases?|escalations?|compulsory|level)\b/g;
  function normText(v) {
    var t = String(v == null ? '' : v).replace(/[   ]/g, ' ').toLowerCase();
    calc.TRADE.forEach(function (x) { t = t.replace(new RegExp(x[0].source, 'gi'), ' '); });
    t = t.replace(/\b(life|ltd|limited|\(pty\))\b(?=\s*$)/g, ' ');
    return t.replace(/[^a-z0-9%.]+/g, ' ').replace(/(\D)\.|\.(\D|$)/g, '$1 $2').replace(/\s+/g, ' ').trim();
  }
  function pctOf(v) {
    if (calc.isNum(v)) return { n: v, rest: '' };
    var t = normText(v), m = t.match(/(\d+(?:\.\d+)?)\s*%/g); if (!m || m.length !== 1) return null;
    return { n: Number(m[0].replace(/[%\s]/g, '')), rest: t.replace(/(\d+(?:\.\d+)?)\s*%/, ' ').replace(PCT_FILL, ' ').replace(/\s+/g, ' ').trim() };
  }
  function sameVal(a, b) {
    if (calc.isNum(a) && calc.isNum(b)) return Math.abs(a - b) < 0.005;
    var x = String(a == null ? '' : a).trim(), y = String(b == null ? '' : b).trim(); if (x === y) return true;
    if (!x || !y) return false;
    var p = pctOf(a), q = pctOf(b);
    if (p && q && (/%/.test(x) || /%/.test(y))) return Math.abs(p.n - q.n) < 0.005 && p.rest === q.rest;
    var nx = normText(x), ny = normText(y); return !!nx && nx === ny;
  }
  /* Studio 3.10.11 (item 11, Paul 10/12 10:04): each child's own figures, read from the quote's TEXT. BrightRock prints per child, on its detail pages, "Child <name> <surname> ... R<permanent> or R<death> / R<monthly> monthly", and on
     "About the cover" the child's figures line just ABOVE its "Child: <name>" line. Returns { <first name, lower case>: { lsd, life, monthly } }. */
  var CH_AMT = 'R\\s?(\\d{1,3}(?:[ ,\\u00a0]?\\d{3})*(?:[.,]\\d{2})?)';
  function childFigsFromText(text) {
    var t = String(text || ''), out = {}, num = function (x) { return Number(String(x).replace(/[ ,\u00a0]/g, '').replace(/,(\d{2})$/, '.$1')); };
    var re = new RegExp('Child:?\\s+([A-Z][A-Za-z\'-]+)[^\\n]{0,160}?' + CH_AMT + '\\s+or\\s+' + CH_AMT + '\\s*\\/\\s*' + CH_AMT + '\\s*(?:p\\.?m\\.?\\s*)?monthly', 'g'), m;
    while ((m = re.exec(t))) { var k = m[1].toLowerCase(); if (!out[k]) out[k] = { lsd: num(m[2]), life: num(m[3]), monthly: num(m[4]) }; }
    var ls = t.split(/\r?\n/);
    /* the real text layer (OV.view.pdfLines, cells joined by " | "): (1) a detail page: "Child | <Name> <Surname> | ..." and, below it, the FIRST year row "... | R<permanent> or | R<death> or" with the next line
       "R<monthly> monthly | R<monthly> monthly" (later year rows are projections); (2) "About the cover": "Child: | <Name> | R<monthly> monthly | R<monthly> monthly", the two lump sums on a line of their own above it */
    var amts = function (l) { return (String(l).match(/R\s?\d{1,3}(?:[ ,\u00a0]?\d{3})*(?:[.,]\d{2})?/g) || []).map(function (x) { return num(x.replace(/^R\s?/, '')); }); };
    ls.forEach(function (l, i) {
      var c = /^\s*Child\s*\|\s*([A-Z][A-Za-z'-]+)/.exec(l); if (!c || out[c[1].toLowerCase()]) return;
      for (var j = i + 1; j < Math.min(ls.length, i + 25); j++) {
        if (/^\s*Child\s*:?\s*\|/.test(ls[j])) break;
        if (/R\s?[\d ,]+(?:[.,]\d{2})?\s+or\s*\|\s*R\s?[\d ,]+(?:[.,]\d{2})?\s+or/.test(ls[j])) {
          var m2 = /(R\s?[\d ,]+(?:[.,]\d{2})?)\s+or\s*\|\s*(R\s?[\d ,]+(?:[.,]\d{2})?)\s+or/.exec(ls[j]), mo = /(R\s?[\d ,]+(?:[.,]\d{2})?)\s+monthly/.exec(ls[j + 1] || '');
          out[c[1].toLowerCase()] = { lsd: num(m2[1].replace(/^R\s?/, '')), life: num(m2[2].replace(/^R\s?/, '')), monthly: mo ? num(mo[1].replace(/^R\s?/, '')) : null }; break;
        }
      }
    });
    ls.forEach(function (l, i) {
      var c = /^\s*Child:\s*\|\s*([A-Z][A-Za-z'-]+)\s*\|/.exec(l); if (!c || out[c[1].toLowerCase()]) return;
      var mo = /(R\s?[\d ,]+(?:[.,]\d{2})?)\s+monthly/.exec(l), lumps = null;
      for (var j = i - 1; j >= Math.max(0, i - 8); j--) { if (/^\s*Child:/.test(ls[j])) break; var a = amts(ls[j]); if (a.length === 2 && a.every(function (v) { return v >= 1000; }) && !/monthly|[A-Za-z]{3,}/.test(ls[j].replace(/R\s?[\d ,.]+/g, ''))) { lumps = a; break; } }
      if (lumps) out[c[1].toLowerCase()] = { lsd: lumps[0], life: lumps[1], monthly: mo ? num(mo[1].replace(/^R\s?/, '')) : null };
    });
    ls.forEach(function (l, i) {
      var c = /^\s*Child:\s*([A-Z][A-Za-z'-]+)/.exec(l); if (!c || out[c[1].toLowerCase()] || i === 0) return;
      var f = new RegExp(CH_AMT + '\\s+or\\s+' + CH_AMT + '\\s*\\/\\s*' + CH_AMT).exec(ls[i - 1]); if (f) out[c[1].toLowerCase()] = { lsd: num(f[1]), life: num(f[2]), monthly: num(f[3]) };
    });
    return out;
  }
  /* (b) a child line whose figures the quote's text gives otherwise takes the text's (an amber check names both); (c) two child lines with the same figures and different names: an amber check */
  /* Studio 3.10.32 (item 8): a quote's death-related income portion printed in its value table as "R <lump> or R <x> monthly": read from the quote's own text when the reading left it empty ('Not found') */
  function deathMonthly(q, text) {
    var ls = String(text || '').split(/\r?\n/), num = function (x) { return Number(String(x).replace(/^R\s?/, '').replace(/[ ,\u00a0]/g, '').replace(/,(\d{2})$/, '.$1')); }, n0 = 0;
    var dl = calc.activeLines(q).filter(function (l) { return l.type === 'death' && l.life && typeof l.life === 'object' && (l.life.monthly == null || l.life.monthly === '' || l.life.monthly === 'Not found' || l.life.monthly === calc.NO_INFO); });
    if (dl.length !== 1) return 0;
    for (var i = 0; i < ls.length; i++) {
      if (!/death/i.test(ls[i])) continue;
      for (var j = i; j < Math.min(ls.length, i + 8); j++) {
        if (j > i && /^\s*(Household|Child|Debt|Additional|Healthcare)\b/i.test(ls[j])) break;
        var m = /\bor\s*\|?\s*(R\s?\d[\d ,]*(?:[.,]\d{2})?)\s*\|?\s*(?:monthly|per\s+month|a\s+month|p\.?\s?m\.?)/i.exec(ls[j]);
        if (m && num(m[1]) > 0) { dl[0].life.monthly = num(m[1]); dl[0].via = dl[0].via || {}; dl[0].via['life.monthly'] = 'from the quote\u2019s value table ("or ' + m[1].replace(/\s+/g, ' ') + ' monthly")'; dl[0].st = 'verify'; delete dl[0].match; n0 = 1; break; }
      }
      if (n0) break;
    }
    return n0;
  }
  /* Studio 3.10.32 (item 8): a current BrightRock policy's debt line whose schedule prints only the lump sum takes the monthly instalment of the SAME debt on this review's FNA quote (the classic overview fills it first; never R0) */
  function policyDebtsFromFna(state) {
    var n0 = 0, fnas = [].concat(calc.quotes(state, 'fna') || [], calc.quotes(state, 'svFna') || []).filter(function (q) { return q && !q.removed && /bright/i.test(String(q.insurer || '')); });
    if (!fnas.length) return 0;
    calc.active(state.blocks.policies.items).filter(function (p) { return /bright/i.test(String(p.insurer || '')); }).forEach(function (p) {
      calc.activeLines(p).forEach(function (l) {
        if (l.type !== 'debt' || l.paidBy === 'spouse' || !l.life || typeof l.life !== 'object' || !(calc.isNum(l.life.lump) && l.life.lump > 0)) return;
        var m = l.life.monthly; if (!(m == null || m === '' || m === 0 || m === 'Not found') || (l.oldsrc && (l.oldsrc['life.monthly'] || l.oldsrc['lsd.monthly'])) || (l.st === 'confirmed' && l.by === 'person')) return;
        var hit = null; fnas.forEach(function (q) { if (hit) return; var mine = calc.activeLines(q).filter(function (x) { return x.type === 'debt' && x.life && typeof x.life === 'object' && calc.isNum(x.life.monthly) && x.life.monthly > 0 && ((l.debt && x.debt && calc.sameDebtName(x.debt, l.debt)) || (calc.isNum(x.life.lump) && Math.abs(x.life.lump - l.life.lump) < 1)); }); if (mine.length === 1) hit = { q: q, x: mine[0] }; });
        if (!hit) return;
        l.life.monthly = hit.x.life.monthly; if (l.lsd && typeof l.lsd === 'object') l.lsd.monthly = hit.x.life.monthly;
        l.oldsrc = l.oldsrc || {}; ['life.monthly', 'lsd.monthly'].forEach(function (k) { l.oldsrc[k] = { file: String((hit.q.src && hit.q.src.file) || 'the FNA'), date: hit.q.date || '', kind: 'fna' }; });
        if (!(l.st === 'confirmed' && l.by === 'person')) { l.st = 'verify'; delete l.match; } n0++;
      });
    });
    return n0;
  }
  /* Studio 3.10.34 (item 6, the Fix Skills chat 13/12; rule: the Fact Find first for a missing figure, a debt line beside a lump sum never R0): a current BrightRock policy's debt line with its lump sum but NO monthly figure (or R0), NO
     debt name and NO bank takes the name, bank and instalment of the ONE current Fact Find debt with that balance (and, when both give one, that term), into life and lump sum disability. Never a figure Paul typed. */
  function policyDebtsFromFF(state) {
    var n0 = 0, facts = state && state.factFind && state.factFind.facts, debts = ((facts && facts.debts) || []).filter(function (d) { return d && calc.isNum(d.bal) && d.bal > 0; });
    if (!debts.length) return 0;
    var near = function (a, b) { return calc.isNum(a) && calc.isNum(b) && Math.abs(a - b) < 1; }, bl = function (v) { return v == null || String(v).trim() === ''; };
    calc.active(state.blocks.policies.items).filter(function (p) { return /bright/i.test(String(p.insurer || '')); }).forEach(function (p) {
      calc.activeLines(p).forEach(function (l) {
        if (l.type !== 'debt' || l.paidBy === 'spouse' || !l.life || typeof l.life !== 'object' || !(calc.isNum(l.life.lump) && l.life.lump > 0) || (l.st === 'confirmed' && l.by === 'person')) return;
        var zero = function (m) { return m == null || m === '' || m === 0 || m === 'Not found'; };
        /* Studio 3.10.35 (item 6 again, the Fix Skills chat's real test of 3.10.34): a line that prints the debt's NAME ('House - <town>') with no bank and an instalment of 0 (an old classic overview's R0 beside the lump sum is not a value) takes the
           CURRENT Fact Find's instalment and bank too, when that one Fact Find debt has the same balance and term and the same name; the printed name stays */
        var bankOnly = !zero(l.life.monthly); if (bankOnly && !bl(l.bank)) return;          /* Studio 3.10.36 (c): an instalment found in a document of its time with no bank there: the bank of the current Fact Find's matched debt, the instalment unchanged */
        var sameBank = function (d) { return bl(l.bank) || (!!d.prov && String(d.prov).trim().toLowerCase() === String(l.bank).trim().toLowerCase()); };
        var lt = calc.termMonths(l.term), hit = debts.filter(function (d) { if (!near(d.bal, l.life.lump)) return false; var dt = calc.termMonths(d.term); return (!lt || !dt || lt === dt) && (bl(l.debt) || calc.sameDebtName(String(d.desc || d.type || ''), String(l.debt))) && sameBank(d); });
        if (hit.length !== 1) return;
        var d = hit[0]; if (bl(l.debt)) l.debt = d.desc || d.type || ''; if (d.prov && bl(l.bank)) { l.bank = d.prov; l.oldsrc = l.oldsrc || {}; l.oldsrc.bank = { file: String((state.factFind && state.factFind.file) || 'the Fact Find'), date: '', kind: 'factfind' }; }
        if (bankOnly) { if (d.prov) { n0++; } return; }
        if (l.ovInst && l.ovInst.v === 0) delete l.ovInst;
        if (l.ovFigs) ['life.monthly', 'lsd.monthly'].forEach(function (k) { if (Array.isArray(l.ovFigs[k])) { l.ovFigs[k] = l.ovFigs[k].filter(function (x) { return !(x && x.v === 0); }); if (!l.ovFigs[k].length) delete l.ovFigs[k]; } });
        if (calc.isNum(d.inst) && d.inst > 0) { l.life.monthly = d.inst; if (!l.lsd || typeof l.lsd !== 'object') l.lsd = { lump: null, monthly: null }; if (zero(l.lsd.monthly)) l.lsd.monthly = d.inst;
          l.oldsrc = l.oldsrc || {}; ['life.monthly', 'lsd.monthly'].forEach(function (k) { l.oldsrc[k] = { file: String((state.factFind && state.factFind.file) || 'the Fact Find'), date: '', kind: 'factfind' }; }); }
        l.st = 'verify'; delete l.match; n0++;
      });
    });
    return n0;
  }
  function fixChildren(q, text, state) {
    if (state) childNames(state, q, text);          /* Studio 3.10.16 (item 6): the names first, from the quote's own text, then each child's figures by its name */
    var figs = childFigsFromText(text), kids = calc.activeLines(q).filter(function (l) { return l.type === 'child'; }), n = 0;
    kids.forEach(function (l) {
      var nm = String(l.name || '').trim().split(/\s+/)[0].toLowerCase(), f = nm && figs[nm]; if (!f) return;
      var fix = [], set = function (pid, k, v) { if (!calc.isNum(v)) return; var c = l[pid] && typeof l[pid] === 'object' ? l[pid] : null; if (!c || !(k in c)) return; if (calc.isNum(c[k]) && Math.abs(c[k] - v) < 0.01) return; fix.push({ k: pid + '.' + k, was: c[k], now: v }); c[k] = v; };
      set('life', 'lump', f.life); set('lsd', 'lump', f.lsd); if (f.monthly != null) { set('life', 'monthly', f.monthly); set('lsd', 'monthly', f.monthly); }
      if (fix.length) { l.childFix = fix; l.st = 'verify'; delete l.match; n++; }
    });
    return n;
  }
  /* Studio 3.10.24 (item 2, Paul 12/12 14:53): a BrightRock household line whose life cover was read as its "That's permanent" (lump sum disability) amount. Two real quotes print the household's death cover as R0 and were read as
     life = lsd, doubling the total life cover. Corrected ONLY when the document itself proves it: (a) its own text layer prints the household row's two lump sums "R<permanent> or | R<death> or" (the same shape as a child's detail row),
     or (b) without such a row, its printed total life cover equals the other lines' life cover without the household's (to the cent). Returns 1 when corrected; the line keeps line.fixed['life.lump'] = { was, now, from: 'household-text' | 'household-total' } (an existing key) for the amber check. */
  function houseFigsFromText(text) {
    var ls = String(text || '').split(/\r?\n/), num = function (x) { return Number(String(x).replace(/^R\s?/, '').replace(/[ ,\u00a0]/g, '').replace(/,(\d{2})$/, '.$1')); };
    for (var i = 0; i < ls.length; i++) {
      if (!/^\s*Household\b/i.test(ls[i])) continue;
      for (var j = i; j < Math.min(ls.length, i + 25); j++) {
        if (j > i && /^\s*(Child|Debt|Death|Additional|Healthcare)\b/i.test(ls[j])) break;
        var m = /(R\s?[\d ,]+(?:[.,]\d{2})?)\s+or\s*\|?\s*(R\s?[\d ,]+(?:[.,]\d{2})?)\s+or/.exec(ls[j]);
        if (m) return { lsd: num(m[1]), life: num(m[2]) };
      }
    }
    return null;
  }
  function fixHousehold(x, text) {
    if (!x || !/bright/i.test(String(x.insurer || ''))) return 0;
    var hs = calc.activeLines(x).filter(function (l) { return l.type === 'household'; }); if (hs.length !== 1) return 0;
    var h = hs[0], lf = h.life && typeof h.life === 'object' ? h.life : null, ld = h.lsd && typeof h.lsd === 'object' ? h.lsd : null;
    if (!lf || !ld || !calc.isNum(lf.lump) || !calc.isNum(ld.lump) || !(lf.lump > 0) || Math.round(lf.lump * 100) !== Math.round(ld.lump * 100)) return 0;
    var tf = text ? houseFigsFromText(text) : null, now = null, how = null;
    if (tf && calc.isNum(tf.life) && Math.round(tf.lsd * 100) === Math.round(ld.lump * 100) && Math.round(tf.life * 100) !== Math.round(lf.lump * 100)) { now = tf.life; how = 'text'; }
    else if (!tf) {
      var pt = x.printedTotals && x.printedTotals.life && calc.isNum(x.printedTotals.life.lump) ? x.printedTotals.life.lump : null;
      var others = calc.activeLines(x).filter(function (l) { return l !== h; }).reduce(function (a, l) { var v = calc.lineVal(l, 'life', 'lump'); return a + (calc.isNum(v) ? v : 0); }, 0);
      if (calc.isNum(pt) && Math.round(pt * 100) === Math.round(others * 100) && Math.round(pt * 100) !== Math.round((others + lf.lump) * 100)) { now = 0; how = 'total'; }
    }
    if (now === null) return 0;
    h.fixed = h.fixed || {}; h.fixed['life.lump'] = { was: lf.lump, now: now, from: 'household-' + how }; lf.lump = now; if (now === 0 && calc.isNum(lf.monthly)) lf.monthly = 0; h.st = 'verify'; delete h.match; return 1;
  }
  /* Studio 3.10.16 (item 6, flaw 4): two child lines of one policy or quote that carry the SAME first name while the Fact Find has different children: each line takes its name from the Fact Find child it is, matched by the
     document's OWN figures for each named child (its text) or by the child's age as printed against the Fact Find's date of birth; a name is never copied from one child to the next. A line neither proves keeps the
     document's name and the Checks panel names both lines (child.samename). The name as read is kept in docName. Returns the number of lines renamed. */
  function ageOn(dob, on) { var b = schema.parseDMY(dmy(dob) || ''), d = schema.parseDMY(on || '') || (function () { var t = new Date(); return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() }; })(); if (!b) return null; var a = d.y - b.y; if (d.m < b.m || (d.m === b.m && d.d < b.d)) a--; return a; }
  function childNames(state, x, text) {
    var ff = (state && state.factFind && state.factFind.facts && state.factFind.facts.children) || [], first = function (v) { return lnorm(s(v).split(/\s+/)[0]); };
    var kids = calc.activeLines(x).filter(function (l) { return l.type === 'child' && s(l.name) && !(l.typed && l.typed.name); }); if (kids.length < 2 || ff.length < 2) return 0;
    var dup = kids.filter(function (l) { return kids.filter(function (o) { return first(o.name) === first(l.name); }).length > 1; }); if (!dup.length) return 0;
    var taken = kids.filter(function (l) { return dup.indexOf(l) < 0; }).map(function (l) { return first(l.name); }), figs = text ? childFigsFromText(text) : {}, on = x.date || x.scheduleDate || x.doc || '', n2 = 0, set = [];
    var near = function (a, b) { return calc.isNum(a) && calc.isNum(b) && Math.abs(a - b) < 1; };
    dup.forEach(function (l) {
      var hits = ff.filter(function (c) { var f = figs[first(c.name)]; return f && taken.indexOf(first(c.name)) < 0 && near(f.life, calc.lineVal(l, 'life', 'lump')) && (!calc.isNum(f.lsd) || near(f.lsd, calc.lineVal(l, 'lsd', 'lump'))); });
      if (hits.length !== 1 && calc.isNum(l.age)) hits = ff.filter(function (c) { return taken.indexOf(first(c.name)) < 0 && ageOn(c.dob, on) === l.age; });
      if (hits.length !== 1) return;
      var c = hits[0]; taken.push(first(c.name)); set.push({ l: l, c: c });
    });
    /* Studio 3.10.32 (item 11): children whose figures are the same (so no figure tells them apart) and no age: the lines in their order take the children still left in the order the quote's own text names them (nothing in the text: unproved, the Checks note stays) */
    { var left = dup.filter(function (l) { return !set.some(function (p) { return p.l === l; }); }), kidsLeft = ff.filter(function (c) { return taken.indexOf(first(c.name)) < 0; });
      if (left.length && left.length === kidsLeft.length) {
        var tl = lnorm(String(text || '')), at = function (c) { var i = first(c.name) ? tl.indexOf(first(c.name)) : -1; return i; };
        var ordered = kidsLeft.every(function (c) { return at(c) >= 0; }) ? kidsLeft.slice().sort(function (a, b) { return at(a) - at(b); }) : null;
        if (ordered) left.forEach(function (l, i) { taken.push(first(ordered[i].name)); set.push({ l: l, c: ordered[i] }); });
      } }
    set.forEach(function (p) { var l = p.l, c = p.c; if (first(l.name) === first(c.name) && (!s(c.sname) || lnorm(l.sname) === lnorm(c.sname))) return; if (!s(l.docName)) l.docName = s(l.name); l.name = s(c.name); if (s(c.sname)) l.sname = s(c.sname); l.via = l.via || {}; l.via.name = 'from the Fact Find'; l.st = 'verify'; delete l.match; n2++; });
    return n2;
  }
  /* (d) the SAME file read again: a child line the Fact Find match had confirmed keeps its figures when the new reading gives others (both shown in a check), never overwritten silently */
  function keepMatchedChildren(oldLines, newLines) {
    (newLines || []).forEach(function (nl) {
      if (nl.type !== 'child') return;
      var ol = (oldLines || []).filter(function (l) { return l && !l.removed && l.type === 'child' && l.match === 'factfind' && String(l.name || '').trim().toLowerCase() === String(nl.name || '').trim().toLowerCase(); })[0]; if (!ol) return;
      var kept = {};
      ['life.lump', 'lsd.lump', 'life.monthly', 'lsd.monthly'].forEach(function (k) { var o = cellGet(ol, k), f = cellGet(nl, k); if (!calc.isNum(o) || sameVal(o, f)) return; kept[k] = { kept: o, doc: f == null ? null : f }; cellSet(nl, k, o); });
      if (Object.keys(kept).length) { nl.childKept = kept; nl.st = 'verify'; delete nl.match; }
    });
  }
  function noFig(v) { return v === undefined || v === null || v === '' || v === 0 || /^\s*(not\s+(found|printed|on\s+(the\s+)?document|supplied)|n\/?a)\s*$/i.test(String(v)); }
  function termWord(v) { var t = String(v == null ? '' : v).toLowerCase().replace(/\s+/g, ' ').trim(); if (/^(pays\s*out:?\s*)?(on|own|on\s+your|upon)(\s*\/\s*(on|own))?\s+death$/.test(t)) return 'death'; return t; }
  function noDocFig(v) { return v === undefined || v === null || v === '' || /^\s*(not\s+(found|printed|on\s+(the\s+)?document|supplied)|n\/?a)\s*$/i.test(String(v)) || v === calc.NO_INFO; }
  function keepPerson(oldLines, newLines) {
    var mine = (oldLines || []).filter(function (l) { return l && !l.removed && l.st === 'confirmed' && l.by === 'person'; }), used = [];
    /* Studio 3.10.16 (item 5, flaw 2): a line is the SAME line only by its need type, its life and its own name (a debt's name as the document prints it, a child's first name and surname); never by its place among lines of one type:
       when more than one line on either side answers to the same key, none is matched (the document's figures stay, and Paul ticks again) */
    var key = function (l) { return [l.type, l.assured || '', l.type === 'debt' ? lnorm(l.docDebt || l.debt || '') : l.type === 'child' ? lnorm(String(l.name || '').trim().split(/\s+/)[0] + ' ' + String(l.sname || '').trim()) : ''].join('|'); };
    var nkeys = (newLines || []).filter(function (l) { return l && !l.removed; }).map(key), okeys = (oldLines || []).filter(function (l) { return l && !l.removed; }).map(key), once = function (arr, kk) { return arr.filter(function (x) { return x === kk; }).length === 1; };
    (newLines || []).forEach(function (nl) {
      var kk = key(nl); if (!once(nkeys, kk) || !once(okeys, kk)) return;
      var ol = mine.filter(function (l) { return used.indexOf(l) < 0 && key(l) === kk; })[0]; if (!ol) return; used.push(ol);
      var replaced = false;
      KEEP_CELLS.forEach(function (k) { var o = cellGet(ol, k), f = cellGet(nl, k); if (o === undefined || o === null || o === '') return;
        /* Studio 3.10.15 (item F, the Fix Skills chat's audit: a re-read that changed nothing added checks): a figure that is not the document's (a debt's Monthly instalment comes from the Fact Find; a figure an overview or the
           Fact Find filled) is kept with no "read again gives" check: the document never gave it, so it cannot differ */
        if ((nl.type === 'debt' && /\.monthly$/.test(k)) || (ol.oldsrc && ol.oldsrc[k]) || (ol.via && ol.via[k])) { cellSet(nl, k, o); if (ol.oldsrc && ol.oldsrc[k]) { nl.oldsrc = nl.oldsrc || {}; nl.oldsrc[k] = ol.oldsrc[k]; } if (ol.via && ol.via[k]) { nl.via = nl.via || {}; nl.via[k] = ol.via[k]; } return; }
        /* Studio 3.10.15 (item G2, the Fix Skills chat): a BrightRock quote does not print the death-related income portion (it comes from the BrightRock e-mail or the classic overview): a re-read that finds nothing there
           (null, R0, "Not found") is no difference and no check; Paul's figure stays */
        if (k === 'life.monthly' && nl.type === 'death' && noFig(f)) { cellSet(nl, k, o); return; }
        if (k === 'term' && termWord(o) === termWord(f)) { cellSet(nl, k, o); return; }          /* item G4: "On death" = "Own death" = "Pays out: On/Own death" = "On your death": the same term, never a check */
        if (sameVal(o, f)) { if (!calc.isNum(o)) cellSet(nl, k, o); return; }          /* 3.10.17 (b): the same value in another form keeps Paul's form */
        /* Studio 3.10.16 (item 7, flaw 10, Paul's rule A3): the newest document's figure replaces a figure Paul only TICKED; a figure he TYPED is never replaced (both named in Checks); a document that gives nothing here replaces nothing */
        if (!(ol.typed && ol.typed[k]) && !noDocFig(f)) { nl.docWins = nl.docWins || {}; nl.docWins[k] = { was: o, doc: f }; replaced = true; return; }
        nl.keptDiff = nl.keptDiff || {}; nl.keptDiff[k] = { kept: o, doc: f == null ? null : f }; cellSet(nl, k, o); });
      ['debt', 'docDebt', 'bank', 'label', 'accelerated'].forEach(function (k) { if (ol[k] != null && ol[k] !== '') nl[k] = ol[k]; });
      if (ol.typed && typeof ol.typed === 'object') nl.typed = JSON.parse(JSON.stringify(ol.typed));          // what Paul typed stays typed for the next reading too
      if (replaced) { nl.st = 'verify'; nl.by = 'page'; delete nl.match; return; }
      nl.st = 'confirmed'; nl.by = 'person'; delete nl.match;
    });
  }
  function keepItem(old, x, keys) {
    delete x.docWins;
    if (!old || !(old.st === 'confirmed' && old.by === 'person')) return;
    var topUp = function (o, f) { var fee = calc.isNum(x.policyFee) ? x.policyFee : calc.BR_FEE; return calc.isBR(x) && !old.feeTyped && calc.isNum(old.feeIn) && calc.isNum(o) && calc.isNum(f) && Math.round(old.feeIn * 100) === Math.round(o * 100) && Math.abs(o - fee - f) <= 0.05 + 1e-9; };          /* Studio 3.10.14: a premium an earlier Studio topped up with the policy fee is not Paul's figure: the document's comes back */
    keys.forEach(function (k) { var o = old[k], f = x[k]; if (o === undefined || o === null || o === '') return; if (k === 'premium' && topUp(o, f)) return; if (k === 'insurer' && calc.insurerKey(o) === calc.insurerKey(f)) { x[k] = calc.tradeName(o) || o; return; } if (!sameVal(o, f) && !(old.typed && old.typed[k]) && !(k === 'premium' && old.feeTyped) && !noDocFig(f)) { x.docWins = x.docWins || {}; x.docWins[k] = { was: o, doc: f }; return; }          /* Studio 3.10.16 (item 7, rule A3): only ticked: the newest document's figure stays */
      if (!sameVal(o, f)) { x.keptDiff = x.keptDiff || {}; x.keptDiff[k] = { kept: o, doc: f == null ? null : f }; x[k] = o; if (k === 'premium') { if (old.feeIn) x.feeIn = old.feeIn; else delete x.feeIn; if (old.feeAssumed) x.feeAssumed = old.feeAssumed; if (old.feeTyped) x.feeTyped = true; } } });          // a kept premium keeps its fee state (the fee is never added twice)
  }
  /* Studio 3.10.1 (Paul 08/12 11:21): the plan of a legacy schedule, kept on block 11's legacy item as item.plan: never a policy, never in a total */
  function legacyPlan(data, file) {
    var b = data.beneficiary && typeof data.beneficiary === 'object' ? { name: s(data.beneficiary.name), pct: n(data.beneficiary.pct) } : null;
    return { product: s(data.product), underwriter: s(data.underwriter), scheduleDate: dmy(data.scheduleDate) || '', file: file || '',
      benefits: (data.plan || []).filter(function (x) { return x && s(x.name); }).map(function (x) { return { name: s(x.name), amount: n(x.amount), pct: n(x.pct) }; }),
      planValue: n(data.planValue), term: s(data.term), increases: s(data.increases), capitalisation: s(data.capitalisation), beneficiary: b && (b.name || calc.isNum(b.pct)) ? b : null };
  }
  /* The legacy protection plan of block 11 (the only item there that takes a document): read like a policy schedule, put in the item's own boxes. */
  function applyOther(state, item, data, file) {
    var src = srcOf('schedule', file), b = (data && data.benefits) || {};
    if (s(data.insurer)) item.company = s(data.insurer); if (s(data.product)) item.product = s(data.product); if (s(data.policyNo)) item.policyNo = s(data.policyNo); if (s(data.broker)) item.docBroker = s(data.broker);
    if (data.premium !== undefined && data.premium !== null) item.premium = n(data.premium);
    if (dmy(data.doc)) item.startDate = dmy(data.doc);
    var note = [b.life, b.lsd, b.ip].filter(Boolean).join(' / '); if (note) item.note = note;
    if (Array.isArray(data.plan) && data.plan.length) item.plan = legacyPlan(data, file);          /* Studio 3.10.1: the estate protection card's benefits and facts (contract revision mm) */
    item.st = 'verify'; item.by = 'page'; item.src = src;
    if (/capital\s*legacy/i.test(s(data.insurer) + ' ' + String(file || '')) && item.key !== 'will') fillWill(state, { company: s(data.insurer) || 'Capital Legacy' }, file);          // Studio 3.10.17 (d): only the provider; the plan's number, start and premium stay on the legacy item alone (one item per policy number)          // Studio 3.7 (item 9): a Capital Legacy plan is also the will line
    return item;
  }
  /* The Follow-Up Appointment Summary Notes of a later meeting (round 2, 23 November): what each cover of block 11 has progressed since the Fact Find is added to that item's note, with where it came from, "(Summary Notes dd/mm)".
     Nothing is overwritten: the Fact Find's part of the note stays in front. Returns { filled: [item names], date }. */
  /* Studio 3.10.43 (7): the client's budget stated in a text (an e-mail, notes, a transcript), read on this computer: 'budget of R2 500', 'can afford R2,500 p.m.', 'wants to spend about R3 000', 'keep the premium under R1 800',
     'target premium R2 200'. The LAST statement in the text wins; a quoted premium is never a budget. Returns a number or null. */
  var BUDGET_RE = /(?:budget(?:\s+(?:of|is|at|around|about))?|afford(?:s|ed)?(?:\s+(?:about|around|up\s+to))?|(?:want|wants|willing|able|prepared)\s+to\s+(?:spend|pay)(?:\s+(?:about|around|up\s+to))?|target(?:\s+(?:premium|spend))?(?:\s+(?:of|is))?|keep\s+(?:it|the\s+premiums?|premiums?|the\s+cost)\s+(?:at|around|about|below|under|within|to)(?:\s+about)?)\s*:?\s*(?:of\s+)?R\s?(\d{1,3}(?:[ ,\u00a0]\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/gi;
  function budgetIn(text) { var m, last = null, t = String(text || ''); BUDGET_RE.lastIndex = 0; while ((m = BUDGET_RE.exec(t))) { var v = parseFloat(m[1].replace(/[ ,\u00a0]/g, '')); if (isFinite(v) && v > 0) last = v; } return last; }
  function applyBudget(state, data, file, date, kind) {
    var b = data && data.budget, amt = b && typeof b === 'object' ? n(b.amount) : n(b), d = (b && typeof b === 'object' && dmy(b.date)) || date || null;
    return calc.isNum(amt) && amt > 0 ? calc.settleBudget(state, amt, { kind: kind || 'doc', file: file || '', date: d }) : false;
  }
  function applyFollowUp(state, data, file, fileDate) {
    data = data || {}; var items = data.items && typeof data.items === 'object' ? data.items : {}, d = dmy(data.date) || fileDate || '', tag = ' (Summary Notes' + (d ? ' ' + dm(d) : '') + ')', src = srcOf('followup', file, d || undefined), out = [];
    applyBudget(state, data, file, d || null, 'followup');          // Studio 3.10.43 (7)
    state.blocks.other.items.forEach(function (it) {
      var t = s(items[it.key]); if (!t) return;
      t = t.replace(/\s*\(Summary Notes[^)]*\)\s*$/i, '');
      var base = s(it.note);
      if (base && base.indexOf(t) >= 0) return;                                                         // the same words are there already
      it.note = (base ? base + ' \u00b7 ' : '') + t + tag; it.st = 'verify'; it.by = 'page'; it.src = src; out.push(it.key);
    });
    return { filled: out, date: d };
  }
  /* The Fact Find's notes of the four covers as one text (only these four notes boxes leave the machine: no ID, phone or e-mail). '' when there is nothing. */
  /* Studio 3.10.43 (6): the Fact Find's own answer says the client has none of this cover (Medical aid: None; Gap cover: No, or no medical aid; Will: No; Short-term: None / No) */
  function ffSaysNone(state, key) {
    var o = (state && state.factFind && state.factFind.facts && state.factFind.facts.other) || {}, v = function (x) { return String((x && x.value) || '').trim(); }, no = function (t) { return /^(none|no)\b/i.test(t); };
    if (key === 'medical') return v(o.ma) === 'None';
    if (key === 'gap') return no(v(o.gap)) || (!v(o.gap) && v(o.ma) === 'None');
    if (key === 'will') return v(o.will) === 'No';
    if (key === 'shortterm') return no(v(o.shortterm));
    return false;
  }
  function factNotesText(state) {
    var od = state && state.factFind && state.factFind.facts && state.factFind.facts.otherDetail; if (!od) return '';
    var rows = [['Medical aid', od.ma && od.ma.note, 'medical'], ['Gap cover', od.gap && od.gap.note, 'gap'], ['Will and legacy protection plan', od.will && od.will.note, 'will'], ['Short-term insurance', od.shortterm && od.shortterm.note, 'shortterm']];
    return rows.filter(function (r) { return s(r[1]); }).map(function (r) { return r[0] + (ffSaysNone(state, r[2]) ? ' (the Fact Find answer: NONE, so anything named here is past, not current)' : '') + ': ' + s(r[1]); }).join('\n');
  }
  /* What the notes said goes into the boxes that are still EMPTY (company, product, premium); nothing typed or read before is overwritten, the status stays as it is (from the Fact Find, to be checked). Returns the keys filled. */
  function applyNotesRead(state, data) {
    var items = data && data.items && typeof data.items === 'object' ? data.items : {}, out = [];
    state.blocks.other.items.forEach(function (it) {
      var d = items[it.key]; if (!d || typeof d !== 'object') return; var did = false;
      if (ffSaysNone(state, it.key)) return;          /* Studio 3.10.43 (6): the Fact Find's own answer None beats an old provider or cost in its notes ('used to be on X, about R14,000'): never current cover */
      ['company', 'product'].forEach(function (k) { if (!s(it[k]) && s(d[k])) { it[k] = s(d[k]); did = true; } });
      var pr = n(d.premium); if (!calc.isNum(it.premium) && calc.isNum(pr)) { it.premium = pr; did = true; }
      if (did) out.push(it.key);
    });
    return out;
  }

  /* ---------- the BrightRock e-mail (round 4, 23 November) ---------- */
  /* The death-related income portion of a BrightRock quote is often only in BrightRock's e-mail. The page takes the e-mail as a saved file (.eml, .msg, .txt, or a PDF) found in the client's folder, or as text pasted into a quote.
     Only the text of that one e-mail is sent to Claude, which is asked for the CP numbers it names and the death-related income portion of each. */
  function decodeQP(t) {
    return String(t).replace(/=\r?\n/g, '').replace(/(=[0-9A-Fa-f]{2})+/g, function (m) {
      try { return decodeURIComponent(m.replace(/=/g, '%')); } catch (e) { return m.replace(/=([0-9A-Fa-f]{2})/g, function (x, h) { return String.fromCharCode(parseInt(h, 16)); }); }
    });
  }
  function b64text(t) {
    try { var bin = atob(String(t).replace(/[^A-Za-z0-9+\/=]/g, '')); try { return decodeURIComponent(escape(bin)); } catch (e) { return bin; } } catch (e) { return ''; }
  }
  function stripHtml(h) {
    return String(h).replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
      .replace(/&#(\d+);/g, function (m, c) { return String.fromCharCode(+c); }).replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n');
  }
  function mimePart(raw) {
    var i = raw.search(/\r?\n\r?\n/), head = i < 0 ? '' : raw.slice(0, i), body = i < 0 ? raw : raw.slice(i).replace(/^\r?\n\r?\n/, '');
    var hdr = head.replace(/\r?\n[ \t]+/g, ' '), type = ((/^content-type:\s*([^;\r\n]+)/im.exec(hdr) || [])[1] || '').trim().toLowerCase(), enc = ((/^content-transfer-encoding:\s*(\S+)/im.exec(hdr) || [])[1] || '').toLowerCase(), bnd = (/boundary="?([^";\r\n]+)"?/i.exec(hdr) || [])[1];
    if (/^multipart\//.test(type) && bnd) return body.split('--' + bnd).slice(1).filter(function (p) { return !/^--/.test(p.trim()); }).map(mimePart).filter(Boolean).join('\n');
    if (type && !/^text\//.test(type)) return '';
    var t = enc === 'quoted-printable' ? decodeQP(body) : enc === 'base64' ? b64text(body) : body;
    return /html/.test(type) ? stripHtml(t) : t;
  }
  /* The readable text of an e-mail saved as text (.eml, .txt) or pasted: headers kept as Subject / From / Date, MIME parts decoded (quoted-printable, base64), HTML turned into text. At most 60,000 characters. */
  function emailText(raw) {
    raw = String(raw == null ? '' : raw);
    var isMime = /^(received|from|subject|date|mime-version|content-type|message-id|to):/im.test(raw.slice(0, 3000)), out;
    if (isMime) {
      var cut = raw.search(/\r?\n\r?\n/), head = (cut < 0 ? raw : raw.slice(0, cut)).replace(/\r?\n[ \t]+/g, ' '), hv = function (h) { var m = new RegExp('^' + h + ':\\s*(.+)$', 'im').exec(head); return m ? m[1].trim() : ''; };
      out = ['Subject: ' + hv('subject'), 'From: ' + hv('from'), 'Date: ' + hv('date'), '', mimePart(raw)].join('\n');
    } else out = /<\/?(html|body|div|p|br)[\s>]/i.test(raw) ? stripHtml(raw) : raw;
    out = out.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    return out.length > 60000 ? out.slice(0, 60000) : out;
  }
  /* The readable text of an Outlook message (.msg: a compound file that keeps the text as UTF-16 or 8-bit strings): the runs of readable characters, once each. At most 60,000 characters. bytes: a Uint8Array. */
  function msgText(bytes) {
    var out = [], seen = {}, n = bytes.length, i, run = '', add = function (t) { t = t.replace(/[ \t]+/g, ' ').trim(); if (t.replace(/\s/g, '').length >= 6 && !seen[t]) { seen[t] = 1; out.push(t); } };
    for (i = 0; i + 1 < n; i += 2) {
      var c = bytes[i] | (bytes[i + 1] << 8);
      if ((c >= 32 && c < 127) || c === 9 || c === 10 || c === 13 || (c >= 160 && c <= 255) || c === 0x2018 || c === 0x2019 || c === 0x201C || c === 0x201D || c === 0x2013 || c === 0x2014 || c === 0x20AC) run += String.fromCharCode(c);
      else { add(run); run = ''; }
    }
    add(run); run = '';
    for (i = 0; i < n; i++) { var b = bytes[i]; if ((b >= 32 && b < 127) || b === 10 || b === 13 || b === 9) run += String.fromCharCode(b); else { if (run.length >= 12) add(run); run = ''; } }
    if (run.length >= 12) add(run);
    var text = out.join('\n');
    return text.length > 60000 ? text.slice(0, 60000) : text;
  }
  /* Studio 3.10.22 (A, the Fix Skills chat's real Load on 3.10.20): BrightRock's e-mail (an Outlook .msg or an .eml, often forwarded) lists several quotes, ONE line each:
       '<Quote kind> - CP <n> - Premium R<x>pm (HH WOL Value = R<y>pm)'
     where "HH WOL Value" is the death-related (whole of life) income portion per month of THAT CP. Read on this computer first (nothing is sent; no key needed); a line that does not have this shape is left to the model.
     Returns [{ kind, number, premium, wol, line }] once per CP (the first line of a CP wins). */
  var RAND = '(\\d{1,3}(?:[ ,\\u00a0]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';
  var BR_LINE = new RegExp('([A-Za-z][A-Za-z /&()\\u2019\'-]{0,60}?)\\s*[-\\u2013\\u2014:]\\s*CP\\s*(?:no\\.?|number)?\\s*:?\\s*(\\d{6,12})\\s*[-\\u2013\\u2014:,]?\\s*(?:total\\s+)?premium\\s*:?\\s*R\\s?' + RAND + '\\s*(?:pm|p\\.m\\.?|per month)?\\s*[(\\[]\\s*HH\\s*WOL\\s*(?:value)?\\s*[=:]?\\s*R\\s?' + RAND + '\\s*(?:pm|p\\.m\\.?|per month)?\\s*[)\\]]', 'gi');
  function randNum(t) { var x = String(t).replace(/[ , ](?=\d{3}(\D|$))/g, '').replace(',', '.'); var v = parseFloat(x); return calc.isNum(v) ? Math.round(v * 100) / 100 : null; }
  function brEmailLines(text) {
    /* Studio 3.10.26 (WR Skills Fixes 1, Paul's GO 18:45, item 3): the e-mail holds the whole thread, so each CP number owns only its OWN stretch of text (from its line to the next CP number, at most 4 lines), and the death-related
       income portion is taken from that stretch in any wording and spacing: "( HH WOL Value = R... pm)", "(HH WOL Value = ...)", "Value of HH WOL = ...", "HH WOL value R...". The first (newest) line of a CP wins. */
    var t = String(text == null ? '' : text).replace(/\r/g, ''), out = [], seen = {}, m, hits = [];
    var CPRE = /\bCP\s*(?:no\.?|number)?\s*[:#]?\s*(\d{6,12})\b/gi;
    while ((m = CPRE.exec(t))) hits.push({ at: m.index, end: CPRE.lastIndex, num: m[1] });
    var WOL = new RegExp('(?:HH\\s*WOL\\s*value|value\\s*of\\s*(?:the\\s*)?HH\\s*WOL|HH\\s*WOL)\\s*(?:is\\s*)?[=:]?\\s*R\\s?' + RAND + '\\s*(?:pm|p\\.m\\.?|per month)?\\s*[)\\]]?', 'i');
    var PREM = new RegExp('R\\s?' + RAND);
    hits.forEach(function (h, i) {
      if (seen[h.num]) return;
      var ls = t.lastIndexOf('\n', h.at) + 1, stop = i + 1 < hits.length ? hits[i + 1].at : t.length, nl = h.end, n = 0;
      while (n < 4) { var q = t.indexOf('\n', nl + 1); if (q < 0 || q >= stop) { nl = stop; break; } nl = q; n++; }
      var seg = t.slice(h.end, Math.min(stop, nl)), w = WOL.exec(seg); if (!w) return;
      var wol = randNum(w[1]); if (!calc.isNum(wol)) return;
      var before = seg.slice(0, w.index), pm = PREM.exec(before), prem = pm ? randNum(pm[1]) : null;
      seen[h.num] = 1;
      var kind = t.slice(ls, h.at).replace(/^[\s>]+/, '').replace(/[\s\-–—:]+$/, '').replace(/\s+/g, ' ').trim();
      var own = (t.slice(h.at, h.end) + seg.slice(0, w.index + w[0].length)).replace(/\s+/g, ' ').trim();
      out.push({ kind: kind, number: h.num, premium: prem, wol: wol, line: (kind ? kind + ' - ' : '') + own });
    });
    return out;
  }
  /* The lines go ONLY into the quote each names (by its CP number; never an unnumbered figure, never a figure for a CP the line does not name): the quote keeps its own excerpt (brEmail: the file, the date, its line, the e-mail's
     premium and HH WOL Value) for its "Paste BrightRock email" box and the premium double check (B), and the death-related income portion goes in through applyBrEmail (never over a printed or typed figure). */
  function applyBrEmailLines(state, lines, file, o) {
    o = o || {}; var date = o.date || today(), all = brightQuotes(state), set = [];
    (lines || []).forEach(function (e) {
      all.filter(function (q) { return qkey(q.number) === qkey(e.number); }).forEach(function (q) { q.brEmail = { file: String(file || ''), date: date, line: e.line, premium: e.premium, wol: e.wol }; if (set.indexOf(q) < 0) set.push(q); });
    });
    var res = applyBrEmail(state, { quotes: (lines || []).map(function (e) { return { number: e.number, deathIncomePortion: e.wol }; }) }, file, { date: date });
    res.set = set; return res;
  }
  /* The date of an e-mail for the source tag: the date in its file name, else its own Date line, else today */
  function emailDate(fileName, text) {
    var c = classify(fileName || ''); if (c && c.date) return c.date;
    var m = /^date:\s*(?:[a-z]{3},?\s*)?(\d{1,2})\s+([a-z]{3})[a-z]*\s+(\d{4})/im.exec(String(text || ''));
    var MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    if (m && MON[m[2].toLowerCase()]) return two(+m[1]) + '/' + two(MON[m[2].toLowerCase()]) + '/' + m[3];
    return null;
  }
  function brightQuotes(state) { return calc.allQuotes(state).filter(function (q) { return q.kind !== 'comparative' && /bright/i.test(q.insurer || ''); }); }
  /* What the e-mail said goes into the death-related line of the quote it names (by CP number; an unnumbered figure goes to the quote the e-mail was pasted into): the income portion p.m., only where the quote printed none; a figure a quote
     printed, or a person typed, is never replaced. The line says where the figure came from (via). Returns { filled: [quotes], unmatched: [numbers], nofigure }. */
  function applyBrEmail(state, data, file, o) {
    o = o || {};
    var res = { filled: [], unmatched: [], nofigure: 0 }, list = data && Array.isArray(data.quotes) ? data.quotes : [], date = o.date || today(), all = brightQuotes(state);
    list.forEach(function (e) {
      if (!e || typeof e !== 'object') return;
      var v = n(e.deathIncomePortion); if (!calc.isNum(v)) { res.nofigure++; return; }
      var num = qkey(e.number), qs = num ? all.filter(function (q) { return qkey(q.number) === num; }) : [];
      if (!qs.length && o.quote && (!num || list.length === 1)) qs = [o.quote];
      if (!qs.length) { res.unmatched.push(num || 'a quote'); return; }
      qs.forEach(function (q) {
        var line = calc.activeLines(q).filter(function (l) { return l.type === 'death'; })[0];
        if (!line) { res.unmatched.push((num || q.number || 'a quote') + ' (no death-related line)'); return; }
        var cur = line.life && typeof line.life === 'object' ? line.life.monthly : null;
        var via0 = String((line.via && line.via['life.monthly']) || '');
        if (calc.isNum(cur) && !(line.oldsrc && line.oldsrc['life.monthly']) && !/^from (policy |the BrightRock email|the FNA )/.test(via0) && !calc.DEATH_BORROW.test(via0)) return;          /* Studio 3.10.36 (D11): the e-mail comes before the FNA of the same review */          // the quote printed it, or a person typed it: kept. Studio 3.10.26 (item 3): the e-mail comes first, before the policy's figure, and a re-read e-mail updates its own
        if (line.oldsrc) delete line.oldsrc['life.monthly'];          /* Studio 3.8 (Paul, item 6): the quote's own e-mail comes before an overview or a Fact Find */
        if (!line.life || typeof line.life !== 'object') line.life = { lump: null, monthly: null };
        line.life.monthly = v; line.via = line.via || {}; line.via['life.monthly'] = 'from the BrightRock email' + (date ? ' ' + dm(date) : '');
        if (res.filled.indexOf(q) < 0) res.filled.push(q);
      });
    });
    return res;
  }
  /* The date of an Astute report goes into the overview's header (Client details: Astute report date): the date the report says, else the date in its file name; a later one replaces an earlier one. Returns the date set, or null. */
  function setAstuteDate(state, data, nameDate) {
    var d = dmy(data && data.reportDate) || nameDate || null; if (!d) return null;
    var key = function (v) { var m = /(\d{1,2})\D(\d{1,2})\D(\d{2,4})/.exec(String(v || '')); return m ? (+m[3]) * 10000 + (+m[2]) * 100 + (+m[1]) : 0; };
    if (state.header.astuteDate && key(state.header.astuteDate) >= key(d)) return null;
    state.header.astuteDate = d; return d;
  }
  /* "dd/mm/yyyy" as "dd/mm" for the source tag of a note. */
  function dm(v) { var m = /^(\d{1,2})\/(\d{1,2})\/\d{2,4}$/.exec(String(v || '')); return m ? two(+m[1]) + '/' + two(+m[2]) : String(v || ''); }
  function applyGroup(state, item, data, file) {
    var src = srcOf('group', file); if (s(data.broker)) item.docBroker = s(data.broker);          /* Studio 3.5.3 (item 4) */
    if (item.kind === 'risk') {
      ['statementDate'].forEach(function (k) { if (dmy(data[k])) item[k] = dmy(data[k]); });
      if (s(data.basis)) item.basis = s(data.basis);
      var ipHas = data.ip && typeof data.ip === 'object' && ((calc.isNum(n(data.ip.amount)) && n(data.ip.amount) > 0) || data.ip.amount === 'Not found');          // 'Not found': the document has the income benefit, its amount was not found          /* Studio 3.10.31 (item 2): the income waiting period only for a scheme with an income benefit; the lump sum disability's own waiting period with it */
      if (s(data.ipWaiting) && ipHas) item.ipWaiting = s(data.ipWaiting); else if (!ipHas && data.ip !== undefined && !(item.typed && item.typed.ipWaiting)) item.ipWaiting = null;
      if (s(data.lsdWaiting)) { item.lsd = item.lsd || { amount: null, endAge: null }; item.lsd.waiting = s(data.lsdWaiting); }
      if (['employer', 'employee', 'both'].indexOf(data.paidBy) >= 0) item.paidBy = data.paidBy;
      ['monthlyCost', 'aci', 'abi'].forEach(function (k) { if (data[k] !== undefined && data[k] !== null) item[k] = n(data[k]); });
      if (data.salary !== undefined && data.salary !== null) item.salary = n(data.salary);          // Studio 3.3 (item 3): the annual benefit salary, the life multiple, the funeral of spouse and children, the income benefit's initial period
      ['life', 'ip', 'funeral'].forEach(function (k) { var c = data[k]; if (!c || typeof c !== 'object') return; item[k] = item[k] || { amount: null, endAge: null };
        if (k === 'life' && c.multiple != null) item.life.multiple = n(c.multiple); if (k === 'ip' && s(c.period)) item.ip.period = s(c.period);
        if (k === 'funeral') { if (c.spouse != null) item.funeral.spouse = n(c.spouse) != null ? n(c.spouse) : s(c.spouse); if (c.children != null) item.funeral.children = n(c.children) != null ? n(c.children) : s(c.children);
          var sc = Array.isArray(c.childScale) ? c.childScale.filter(function (b) { return b && s(b.band) && calc.isNum(n(b.amount)) && !calc.badFuneral(n(b.amount)); }).map(function (b) { return { band: s(b.band), amount: n(b.amount) }; }) : [];          /* Studio 3.10.31 (item 1): the children's scale by age */
          if (sc.length) { item.funeral.childScale = sc; if (c.children == null || calc.badFuneral(n(c.children))) item.funeral.children = null; } } });
      schema.PILLARS.concat([{ id: 'funeral' }]).forEach(function (p) { var c = data[p.id]; if (c && typeof c === 'object') { item[p.id] = item[p.id] || { amount: null, endAge: null }; if (c.amount !== undefined) item[p.id].amount = n(c.amount); if (c.endAge !== undefined && c.endAge !== null && c.endAge !== '') item[p.id].endAge = String(c.endAge).trim(); } });
    } else {
      ['aci', 'returnRate'].forEach(function (k) { if (data[k] !== undefined && data[k] !== null) item[k] = n(data[k]); });
      if (data.returnRate !== undefined && data.returnRate !== null) { var rd0 = rateDocDate(data, file, null); if (rd0) item.returnDate = rd0; else delete item.returnDate; }          /* Studio 3.10.27 */
      if (data.salary !== undefined && data.salary !== null) item.salary = n(data.salary);          // Studio 3.3 (item 3): a fund statement that states only a group life multiple (4x GLA with the pensionable salary)
      if (data.life && typeof data.life === 'object' && data.life.multiple != null) item.lifeMultiple = n(data.life.multiple);
      if (dmy(data.statementDate)) item.statementDate = dmy(data.statementDate); if (dmy(data.startDate)) item.startDate = dmy(data.startDate); if (s(data.returnBasis)) item.returnBasis = s(data.returnBasis);          // round 2.7: a retirement fund's dates and stated rate
      if (s(data.policyNo)) item.policyNo = s(data.policyNo);
      if (s(data.note)) item.note = s(data.note);
      /* Studio 3.0 (spec 7.4, Paul 01/12/2026): the employee and employer contributions of a provident or pension fund come from the client's PAYSLIP (POI), typed by the adviser, never from the fund statement: the statement's own words
         ("EE 0.00% ER 3.450%", or the rand amounts it prints) are kept beneath them as the source. */
      var words = s(data.contribWords) || [n(data.employee) != null ? 'employee R' + n(data.employee) + ' p.m.' : '', n(data.employer) != null ? 'employer R' + n(data.employer) + ' p.m.' : ''].filter(Boolean).join(', ');
      if (words) item.contribWords = 'Statement: ' + words.replace(/^statement:\s*/i, '');
      if (!item.ffv && item.src && item.src.kind === 'factfind' && calc.isNum(item.value)) item.ffv = { date: (state.factFind && state.factFind.facts && state.factFind.facts.header && state.factFind.facts.header.date) || state.header.meetingDate || null, file: item.src.file || '', v: { value: item.value } };
      var stv = { date: item.statementDate || null, kind: 'group', file: String(file || ''), page: null, v: { value: data.value !== undefined && data.value !== null ? n(data.value) : (item.docv && item.docv.v ? item.docv.v.value : null) } };
      /* Studio 3.10.17 (i, rule A2): a NEWER Astute fund balance already on the item stays; this older statement's value is kept to be named in Checks (the statement stays attached as a View document) */
      if (item.docv && item.docv.kind === 'astute' && item.docv.v && calc.isNum(item.docv.v.value) && item.docv.v.value > 0 && dateKey(item.docv.date) > dateKey(stv.date)) { if (calc.isNum(stv.v.value)) item.docvOld = { date: stv.date, kind: 'group', file: stv.file, value: stv.v.value }; }
      else item.docv = stv;
      item.st = 'verify'; item.by = 'page'; item.src = src; calc.settleSources(item, ['value'], 'value'); return item;
    }
    item.st = 'verify'; item.by = 'page'; item.src = src; return item;
  }
  /* ---------- Studio 3.7 (Paul, 04/12/2026, items 1 to 3): every group-related document, placed by what it holds ----------
     A document with rand risk amounts (life, severe illness, lump sum disability, income protector) is a GROUP RISK source: it fills the group risk item only when it is the BEST source read so far (an analysis named "Group Risk
     Benefits <employer> - dd.mm.yy" first, then the one with the most risk amounts, then the newest); the provider comes from that document, never an old Fact Find name. A fund booklet or fund statement (a fund value, or a pension /
     provident / preservation fund with no rand risk amounts) fills the ONE pension or provident row of that fund (the Fact Find's row is updated, never a second row added), its kind from the document, maybe its death benefit. Every
     document is attached to the item it was placed on (`statements`: one entry per document, each viewable). Returns { item, role: 'risk' | 'fund', filled, added }. */
  function riskRands(d) { return ['life', 'sev', 'lsd', 'ip'].filter(function (k) { var c = d && d[k]; return c && typeof c === 'object' && calc.isNum(n(c.amount)) && n(c.amount) > 0; }).length; }
  function fundKindOf(d, file) { var t = (s(d && d.provider) + ' ' + s(d && d.kind) + ' ' + String(file || '')).toLowerCase(); return /preserv/.test(t) ? 'preservation' : /pension/.test(t) ? 'pension' : /provident/.test(t) ? 'provident' : /retirement fund|umbrella|alex(ander)?\s*forbes/.test(t) ? 'fund' : null; }
  function isGroupAnalysis(file) { return /group\s*risk\s*benefits?/i.test(String(file || '')); }
  function employerOf(file) { var m = /group\s*risk\s*benefits?\s+(.+?)\s+-\s+\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4}/i.exec(String(file || '')); return m ? m[1].trim() : ''; }
  function attachStatement(item, file, date, role, booklet) {
    var f = String(file || ''); if (!f) return;
    item.statements = Array.isArray(item.statements) ? item.statements : [];
    var had = item.statements.filter(function (x) { return x && x.file === f; })[0];
    if (had) { had.date = date || had.date || null; had.role = role; if (booklet) had.booklet = true; else delete had.booklet; }
    else item.statements.push(booklet ? { file: f, date: date || null, role: role, booklet: true } : { file: f, date: date || null, role: role });
    /* Studio 3.10.16 (item 3, rule A10): the member's own statements first (their View statement buttons come first), a booklet after them */
    var ord = item.statements.map(function (x, i) { return { x: x, i: i }; }); ord.sort(function (a, b) { return ((a.x && a.x.booklet) ? 1 : 0) - ((b.x && b.x.booklet) ? 1 : 0) || a.i - b.i; }); item.statements = ord.map(function (o) { return o.x; });
  }
  /* Studio 3.10.16 (item 3, Paul's rule A10): a member-specific statement (an administrator's Member Fund Credit Estimate, a benefit statement with the member's own fund credit) beats a general fund booklet or benefit fact sheet,
     even on the same date; a booklet is general information only and is NEVER the source of a figure, a broker on record or a contribution. Told apart by what it holds (the member's name, membership number or fund credit
     against general rules and percentages), the file name only as a second hint. */
  var BOOKLET_NAME = /booklet|fact\s*sheet|member\s*guide|benefit\s*(summary|guide)|brochure|\brules\b/i;
  function isBooklet(data, file) {
    data = data || {}; var member = calc.isNum(n(data.value)) || !!s(data.memberName) || data.docType === 'member' || isGroupAnalysis(file) || ['employee', 'employer', 'salary'].some(function (k) { return calc.isNum(n(data[k])) && n(data[k]) > 0; });          // the member's own fund credit, name, contributions in rand or salary: a member's document
    if (member) return false;
    return data.docType === 'booklet' || BOOKLET_NAME.test(String(file || '')) || (!s(data.policyNo) && !riskRands(data));
  }
  function blankGroup(kind, extra) { return Object.assign({ id: 'grp-' + Math.random().toString(36).slice(2, 9), kind: kind, provider: '', notInFF: true, st: 'empty', src: null, by: 'page', removed: false, life: { amount: null, endAge: null }, sev: { amount: null, endAge: null }, lsd: { amount: null, endAge: null }, ip: { amount: null, endAge: null }, funeral: { amount: null, endAge: null } }, extra || {}); }
  /* Studio 3.8 (Paul, items 2, 3, 5): the CURRENT employer: the employer of the newest Group Risk Benefits analysis named among the client's files (`names`), else the Fact Find's employer, else the employer a group risk item holds. */
  var EMP_STOP = { pty: 1, ltd: 1, limited: 1, inc: 1, the: 1, group: 1, holdings: 1, sa: 1, co: 1, company: 1, and: 1 };
  var empWords = function (t) { return String(t || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(function (w) { return w.length > 1 && !EMP_STOP[w]; }); };
  function sameEmployer(a, b) { var x = empWords(a), y = empWords(b); if (!x.length || !y.length) return true; return x.some(function (w) { return y.indexOf(w) >= 0; }); }
  function currentEmployer(state, names) {
    var best = '', bk = -1; (names || []).forEach(function (nm) { var e = employerOf(nm); if (!e) return; var c = classify(nm), k = dateKey(c && c.date); if (k > bk) { bk = k; best = e; } }); if (best) return best;          // Paul names the CURRENT employer's analysis Group Risk Benefits <employer> - dd.mm.yy: it comes first (a Fact Find can still name an old employer)
    var ff = state && state.factFind && state.factFind.facts && state.factFind.facts.header && s(state.factFind.facts.header.employer); if (ff) return ff;
    var g = ((state && state.blocks && state.blocks.group && state.blocks.group.items) || []).filter(function (x) { return x && !x.removed && x.kind === 'risk' && s(x.employer); })[0];
    return g ? s(g.employer) : '';
  }
  function hasFundPart(d) { return calc.isNum(n(d && d.value)) || calc.isNum(n(d && d.employee)) || calc.isNum(n(d && d.employer)) || !!s(d && d.contribWords); }
  /* Studio 3.8 (Paul, items 1 to 3 and 5): placed by what the document IS and holds. o: { employer, names }. An old employer's document is DROPPED (never shown); a combined statement (risk benefits + a fund) fills BOTH the group
     risk item and the fund row, the SAME document attached to each; a Group Risk Benefits analysis gives the EMPLOYER as the scheme's provider (never the administrator). Returns { item, items, role: 'risk' | 'fund' | 'both', filled,
     added, dropped, why }. */
  /* Studio 3.10 (Paul, item 1): GROUP vs PERSONAL. Only an employer or fund SCHEME (a group risk statement, membership certificate, benefit analysis, umbrella / pension / provident fund statement or booklet) is group risk; an insurer's
     policy schedule in the client's own name, or a policy the Fact Find lists under personal risk, is ALWAYS personal, wherever it sits. The cause on a real client: a personal insurer's "Policy Certificate" was named group by the word
     certificate (a group word since 3.7) while the Fact Find's own row listed it as a personal policy, so it showed in both. personalOwner returns the current personal policy the document belongs to, or null. */
  var SCHEME_RE = /group|funds ?at ?work|benefit statement|membership|provident|pension|preservation|retirement fund|umbrella|booklet|alex(ander)?[ _-]?forbes|employer|scheme/i;
  function personalOwner(state, data, file) {
    data = data || {}; var items = ((state && state.blocks && state.blocks.policies && state.blocks.policies.items) || []).filter(function (i) { return i && !i.removed; }); if (!items.length) return null;
    var nums = [qkey(data.policyNo || '')].concat((String(file || '').match(/\d{5,12}/g) || []).map(qkey)).filter(function (x) { return x && x.length >= 5; });
    var byNo = items.filter(function (i) { var k = qkey(i.policyNo || ''); return k && nums.indexOf(k) >= 0; }); if (byNo.length) return byNo[0];
    var name = String(file || ''), ins = s(data.insurer) || s(data.provider);
    if (SCHEME_RE.test(name) || SCHEME_RE.test(ins) || s(data.employerName) || calc.isNum(n(data.value))) return null;          // a scheme's own document stays group
    var nk = function (v) { return calc.norm(calc.tradeName ? calc.tradeName(v) || v : v).replace(/ /g, ''); }, who = nk(ins);
    if (!who) { var lowName = nk(name); who = items.map(function (i) { return nk(i.insurer); }).filter(function (m) { return m && lowName.indexOf(m) >= 0; })[0] || ''; }
    if (!who) return null;
    var byIns = items.filter(function (i) { var m = nk(i.insurer); return m && (m === who || who.indexOf(m) >= 0 || m.indexOf(who) >= 0); });
    return byIns.length === 1 ? byIns[0] : null;
  }
  /* one document is never in both: once a document is a personal policy's, it is taken off every group row (a row it alone had added goes) */
  function unplaceGroup(state, file) {
    var f = String(file || ''), items = (state.blocks.group && state.blocks.group.items) || [], gone = 0;
    items.forEach(function (g) {
      if (!g || g.removed || !Array.isArray(g.statements)) return;
      var had = g.statements.length; g.statements = g.statements.filter(function (x) { return !x || x.file !== f; }); if (g.statements.length === had) return; gone++;
      if (g.riskSrc && g.riskSrc.file === f) { g.riskSrc = null; if (g.notInFF) ['life', 'sev', 'lsd', 'ip', 'funeral'].forEach(function (k) { g[k] = { amount: null, endAge: null }; }); }
      if (g.notInFF && !g.statements.length) g.removed = true;
    });
    return gone;
  }
  function placeGroupDoc(state, data, file, o) {
    data = data || {}; o = o || {}; var items = state.blocks.group.items, live = calc.groupItems(state), risk = riskRands(data), fk = fundKindOf(data, file), analysis = isGroupAnalysis(file), date = dmy(data.statementDate) || null;
    var docEmp = employerOf(file) || s(data.employerName), cur = o.employer != null ? s(o.employer) : currentEmployer(state, o.names);
    if (cur && docEmp && !sameEmployer(cur, docEmp)) return { item: null, items: [], role: null, filled: false, added: false, dropped: true, why: 'it is from ' + docEmp + ', not the client’s current employer (' + cur + '), so it was not loaded' };
    if (isBooklet(data, file)) {          /* Studio 3.10.16 (item 3, rule A10): a booklet names the fund (its name, its kind, its administrator) and is attached to view, nothing more */
      var bf = live.filter(function (g) { return g.kind !== 'risk'; }), bh = matchItem(bf, { policyNo: null, provider: s(data.fundName) || s(data.provider) }, function (x) { return x.provider; });
      if (!bh || bh.ambiguous) { var bs = fk && fk !== 'fund' ? bf.filter(function (g) { return g.kind === fk; }) : []; bh = bf.length === 1 ? bf[0] : bs.length === 1 ? bs[0] : null; }
      if (!bh && (fk || s(data.fundName))) { bh = blankGroup(fk && fk !== 'fund' ? fk : 'provident'); items.push(bh); }
      if (!bh) bh = live.filter(function (g) { return g.kind === 'risk'; })[0] || null;
      if (!bh) return { item: null, items: [], role: null, filled: false, added: false, dropped: false, booklet: true };
      var bn = s(data.fundName), ADM = /alex(?:ander)?\s*forbes|alexforbes|administrat/i;
      if (bh.kind !== 'risk') { if (bn && !ADM.test(bn) && (!s(bh.provider) || ADM.test(s(bh.provider)))) bh.provider = bn; [s(data.provider), bn].forEach(function (nm) { if (ADM.test(nm) && !bh.administrator) bh.administrator = /forbes/i.test(nm) ? 'Alexander Forbes' : nm; }); }
      var bk = String(file || ''), fromIt = function (o) { return o && o.file === bk; };
      if (s(data.broker) && s(bh.docBroker) && calc.norm(bh.docBroker) === calc.norm(data.broker)) delete bh.docBroker;          // a fund consultant a booklet names is never the broker on record
      if (bh.src && bh.src.file === bk) { delete bh.docBroker; delete bh.contribWords; if (fromIt(bh.docv)) delete bh.docv; bh.src = null; bh.st = bh.st === 'confirmed' ? bh.st : 'verify'; }          // what an earlier reading took from the booklet goes
      attachStatement(bh, file, null, bh.kind === 'risk' ? 'risk' : 'fund', true);
      return { item: bh, items: [bh], role: bh.kind === 'risk' ? 'risk' : 'fund', filled: false, added: false, dropped: false, booklet: true };
    }
    var other = ['sev', 'lsd', 'ip'].filter(function (k) { var c = data[k]; return c && typeof c === 'object' && calc.isNum(n(c.amount)) && n(c.amount) > 0; }).length;          // a fund's own death benefit (life alone) is not group risk
    var fundPart = !analysis && (hasFundPart(data) || (!!fk && !risk)), riskPart = analysis || other > 0 || (risk > 0 && !fk) || !fundPart;
    var res = { item: null, items: [], role: fundPart && riskPart ? 'both' : fundPart ? 'fund' : 'risk', filled: false, added: false, dropped: false };
    if (fundPart) {
      var funds = live.filter(function (g) { return g.kind !== 'risk'; }), hit = matchItem(funds, { policyNo: data.policyNo, provider: s(data.fundName) || s(data.provider) }, function (x) { return x.provider; });
      if (!hit || hit.ambiguous) { var same = fk && fk !== 'fund' ? funds.filter(function (g) { return g.kind === fk; }) : []; hit = funds.length === 1 ? funds[0] : same.length === 1 ? same[0] : null; }          // the Fact Find's ONE fund row is this fund: updated, never a second row
      if (!hit) { hit = blankGroup(fk && fk !== 'fund' ? fk : 'provident'); items.push(hit); res.added = true; }
      var older = !!(date && Array.isArray(hit.statements) && hit.statements.some(function (x) { return x && x.role === 'fund' && !x.booklet && x.file !== String(file || '') && x.date && dateKey(date) < dateKey(x.date); }));          /* Studio 3.10.16 (item 3): only a NEWER member statement stops this one (a booklet never does) */          // only the newest statement of the fund fills it
      if (!older) {
        if (fk && fk !== 'fund') hit.kind = fk;          // the kind as the document says it (a Pension Fund is a pension fund)
        var fname = s(data.fundName) || s(data.provider);
        var ADMIN = /alex(?:ander)?\s*forbes|alexforbes|administrat/i;          /* Studio 3.8.1 (Paul, item 1): the fund row's provider is the FUND's own name; the administrator is a small line of its own */
        [s(data.provider), s(data.fundName), s(hit.provider)].forEach(function (nm) { if (ADMIN.test(nm) && !hit.administrator) hit.administrator = /forbes/i.test(nm) ? 'Alexander Forbes' : nm; });
        if (fname && !ADMIN.test(fname) && (!s(hit.provider) || ADMIN.test(s(hit.provider)) || /pension|provident|preservation|fund/i.test(fname))) hit.provider = fname;
        else if (fname && ADMIN.test(fname) && !s(hit.provider)) hit.provider = fname;
        var db = data.life && typeof data.life === 'object' ? n(data.life.amount) : null; if (calc.isNum(db) && db > 0 && !riskPart) hit.deathBenefit = db;
        applyGroup(state, hit, riskPart ? Object.assign({}, data, { life: null, sev: null, lsd: null, ip: null, funeral: null }) : data, file); res.filled = true;
      }
      attachStatement(hit, file, date || hit.statementDate, 'fund'); res.item = hit; res.items.push(hit);
      if (!riskPart) return res;
    }
    var who = s(data.employerName) || (/forbes|administrat|umbrella|fund/i.test(s(data.provider)) ? '' : s(data.provider)) || employerOf(file);          // the employer the document names, never the administrator
    var risks = live.filter(function (g) { return g.kind === 'risk'; }), rh = matchItem(risks, { provider: who }, function (x) { return x.provider; });
    if (!rh || rh.ambiguous) rh = risks.length === 1 ? risks[0] : risks.filter(function (g) { return !g.riskSrc; })[0] || null;
    if (!rh) { rh = blankGroup('risk'); items.push(rh); res.added = true; }
    attachStatement(rh, file, date, 'risk');
    if (docEmp) rh.employer = docEmp;
    var score = (analysis ? 1000 : 0) + risk * 10 + (data.life && data.life.multiple != null ? 1 : 0), dk = dateKey(date), was = rh.riskSrc;
    var better = (risk > 0 || score > 0) && (!was || score > was.score || (score === was.score && dk >= (was.dk || 0)));
    if (better) {
      ['life', 'sev', 'lsd', 'ip', 'funeral'].forEach(function (k) { rh[k] = { amount: null, endAge: null }; });          // the best source's figures only: never an old Fact Find's or a weaker document's left beside them
      if (who) rh.provider = who;
      applyGroup(state, rh, fundPart ? Object.assign({}, data, { value: null }) : data, file); rh.riskSrc = { file: String(file || ''), score: score, dk: dk }; res.filled = true;
    }
    var fn = s(data.fundName); if (fn && !/alex(?:ander)?\s*forbes|alexforbes|administrat/i.test(fn)) { var frs = calc.groupItems(state).filter(function (g) { return g.kind !== 'risk'; }); if (frs.length === 1 && (!s(frs[0].provider) || /alex(?:ander)?\s*forbes|alexforbes|administrat/i.test(s(frs[0].provider)))) { if (/forbes/i.test(s(frs[0].provider)) && !frs[0].administrator) frs[0].administrator = 'Alexander Forbes'; frs[0].provider = fn; } }          /* Studio 3.8.1: the analysis names the fund: its row takes that name */
    if (!res.item) res.item = rh; res.items.push(rh); return res;
  }
  /* Studio 3.10.18 (item l, Paul's GO 11/12 13:43): an insurer's welcome / acceptance letter that names a contract number ALWAYS registers an item, also with no fund value. An investment plan (an endowment, savings or focussed
     investment plan with a monthly premium, a start date and a premium end date) goes to Investments: insurer, product, number, premium p.m., start date, premium term, escalation, the value "Not on file"; a risk letter is read as
     a policy (as before). A letter older than this review: amber "Figures from the <year> welcome letter - request a current schedule" (check letter.old). No item possible: an amber check names the file (state.unplaced). */
  var INVEST_WORDS = /invest|endowment|savings|retirement\s*annuity|tax[\s-]*free|unit\s*trust|living\s*annuity|focus/i;
  function hasCover(data) { return (Array.isArray(data && data.lines) ? data.lines : []).some(function (l) { return l && ['life', 'sev', 'lsd', 'ip'].some(function (p) { var c = l[p]; return c && typeof c === 'object' && Object.keys(c).some(function (k) { return calc.isNum(n(c[k])) && n(c[k]) > 0; }); }); }); }
  function isInvestLetter(data, cls) {
    if (!data || typeof data !== 'object') return false;
    var letter = data.letter === true || !!(cls && cls.letter);
    if (/invest|endowment|savings/i.test(String(data.docKind || ''))) return true;
    return letter && !hasCover(data) && INVEST_WORDS.test([data.product, data.docKind].join(' '));
  }
  function unplacedSet(state, file, why) { state.unplaced = (state.unplaced || []).filter(function (u) { return u && u.file !== String(file || ''); }); if (why) state.unplaced.push({ file: String(file || ''), why: why }); if (!state.unplaced.length) delete state.unplaced; }
  function applyLetter(state, data, file) {
    var no = s(data.policyNo) || s(data.number) || s(data.contractNo);
    if (!no) { unplacedSet(state, file, 'no contract number was found in it'); return { none: true }; }
    unplacedSet(state, file, null);
    var items = state.blocks.investments.items, hit = matchItem(items, { policyNo: no, provider: s(data.insurer) || s(data.provider), premium: data.premium }, function (x) { return x.provider || x.insurer; }, 'investments'), added = false;
    if (hit && hit.ambiguous) hit = hit.ambiguous.filter(function (x) { return qkey(x.policyNo) === qkey(no); })[0] || null;
    if (!hit) { var lfk = calc.norm(String(file || '').replace(/^.*[\\\/]/, '').replace(/\.[a-z0-9]{2,5}$/i, '')); hit = lfk ? items.filter(function (i) { var f = (i.src && i.src.file) || (i.valueSource && i.valueSource.file) || ''; return !i.removed && calc.norm(String(f).replace(/^.*[\\\/]/, '').replace(/\.[a-z0-9]{2,5}$/i, '')) === lfk; }).pop() || null : null; }          // Studio 3.10.24 (item 6): the same letter loaded again is the same item
    if (!hit) { hit = store.addItem(state, 'investments', { id: 'let-' + Math.random().toString(36).slice(2, 9), ffKey: null, notInFF: true, wr: null, provider: '', product: '', policyNo: '', valueDate: null, valueSource: null, gross: null, penalty: null, returnRate: null, aci: null, monthly: null, st: 'empty', src: null, by: 'page', removed: false }); added = true; }
    if (!s(hit.provider) && s(data.insurer || data.provider)) hit.provider = calc.tradeName(s(data.insurer || data.provider));
    if (s(data.product)) hit.product = s(data.product); hit.policyNo = no;
    if (calc.isNum(n(data.premium)) && !(hit.typed && hit.typed.monthly)) hit.monthly = n(data.premium);
    if (dmy(data.doc || data.startDate)) hit.startDate = dmy(data.doc || data.startDate);
    if (s(data.premiumTerm)) hit.premiumTerm = s(data.premiumTerm);
    if (s(data.escalation) || s(data.aciText)) hit.escalation = s(data.escalation) || s(data.aciText);
    hit.letter = { file: String(file || ''), date: dmy(data.letterDate) || dmy(data.date) || null };
    if (!hit.valueSource) hit.valueSource = { kind: 'letter', date: hit.letter.date, file: String(file || ''), page: null };
    hit.src = srcOf('letter', file); hit.st = 'verify'; hit.by = 'page';
    return { item: hit, added: added };
  }
  /* Studio 3.10.25 (item 1): the number in a live policy folder's name ("<Provider> Invest - <number> - (Linked to PK)") is the investment's, RA's or fund's number. folders: the Load's parsed policy folders (folders.parsePolicyFolder).
     A folder whose number an item already has is that item's; otherwise the ONE item of that provider whose number is empty or only Astute's takes the folder's number (Astute's stays in astuteNo, shown small). A risk policy
     folder is never used. Returns how many numbers it set. */
  var FOLDER_PROD_W = /\b(ra|retirement\s*annuity|tax[\s-]*free(\s*(savings|investment))?|tfsa|tfi|endowment|living\s*annuity|la|preservation(\s*fund)?|invest(ment)?s?|unit\s*trusts?|savings|plan)\b/gi;
  function folderNumbers(state, folders) {
    var k = function (v) { return String(v == null ? '' : v).replace(/[^0-9a-z]/gi, '').toLowerCase().replace(/^0+/, ''); }, nk = function (v) { return calc.norm(calc.tradeName ? calc.tradeName(v) || v : v).replace(/ /g, ''); };
    var items = calc.active(state.blocks.investments.items).concat(calc.active(state.blocks.group.items).filter(function (g) { return g.kind !== 'risk'; }));
    var INV_W = /invest|endow|retire|\bra\b|annuity|tax[\s-]*free|tfsa|unit\s*trust|preserv|pension|provident|savings/i;          /* Studio 3.10.32 (item 13): an investment folder the folder list took for a policy folder (its name says invest, RA, endowment ...) */
    var fs = (folders || []).filter(function (p) { return p && (p.kind !== 'policies' || INV_W.test(String(p.name || '') + ' ' + String(p.product || ''))) && k(p.number).length >= 5 && p.status !== 'cancelled'; }), n = 0;
    var taken = function (num) { return items.some(function (i) { return k(i.policyNo) === k(num); }); };
    /* Studio 3.10.34 (item 7, the Fix Skills chat 13/12): '<Provider> RA - <number>' and '<Provider> Tax Free - <number>' of a provider the folder list does not know left both numbers empty: the provider is the folder's words
       without the product words, and two items of one provider are told apart by the product the folder names (RA, tax free, endowment, living annuity, preservation) */
    var KIND_W = [['ra', /\bra\b|retirement\s*annuit/i], ['tfsa', /tax[\s-]*free|\btfsa\b|\btfi\b/i], ['endow', /endow/i], ['la', /living\s*annuit|\bla\b/i], ['pres', /preserv/i]];
    var kindOf = function (t) { t = String(t || ''); for (var q = 0; q < KIND_W.length; q++) if (KIND_W[q][1].test(t)) return KIND_W[q][0]; return ''; };
    var itemKind = function (i) { return (calc.isRA && calc.isRA(i)) || i.kind === 'ra' ? 'ra' : kindOf([i.kind, i.product, i.planType, i.provider].join(' ')); };
    var PROD_W = FOLDER_PROD_W;
    var pass = function () { fs.forEach(function (p) {
      items.forEach(function (i) { if (i.astuteNo && k(i.astuteNo) === k(p.number) && k(i.policyNo) === k(p.number)) { delete i.astuteNo; n++; } });          /* Studio 3.10.26: the folder carries Astute's number: it is the policy number, not "Astute account" */
      if (taken(p.number)) return;
      var who = nk(p.insurerName || p.insurer || String(p.product || '').replace(PROD_W, ' ').trim() || p.product || ''); if (!who) return;          // a provider the folder list does not know: its words before the number, without the product words
      /* Studio 3.10.27 (WR Skills Fixes 1): an item saved before 3.10.25 carries Astute's account number as policyNo and no astuteNo: its number came from Astute, so it is re-keyed too (Astute's number kept as astuteNo) */
      var astuteOnly = function (i) { return s(i.policyNo) && !i.astuteNo && ((i.src && i.src.kind === 'astute') || (i.valueSource && i.valueSource.kind === 'astute') || (Array.isArray(i.figSrc) && i.figSrc.some(function (x) { return x && x.kind === 'astute'; }))) && !fs.some(function (q) { return k(q.number) === k(i.policyNo); }); };
      var c = items.filter(function (i) { var m = nk(i.provider || i.insurer || ''); return m && (m === who || who.indexOf(m) >= 0 || m.indexOf(who) >= 0) && (!s(i.policyNo) || (!!i.astuteNo && k(i.policyNo) === k(i.astuteNo)) || (!!i.astuteNo && k(i.astuteNo) === k(p.number)) || astuteOnly(i)); });
      var fk = kindOf(p.product || p.name); if (fk) { var ck = c.filter(function (i) { var ik = itemKind(i); return !ik || ik === fk; }); if (c.length > 1) ck = ck.filter(function (i) { return itemKind(i) === fk; }); c = ck; }          // never an RA folder's number on a tax free item
      if (c.length !== 1) return;
      if (astuteOnly(c[0])) c[0].astuteNo = String(c[0].policyNo);
      c[0].policyNo = String(p.number); n++;
    }); };
    pass(); pass();          // a number set in the first pass leaves one item for the next folder of that provider
    /* Studio 3.10.25 (item 3): a will or legacy plan folder ("<Provider> - <number>", e.g. a Capital Legacy "CL - PN<number>") gives the plan its number when no schedule gave one (the folder may hold only change forms) */
    var other = calc.active((state.blocks.other || {}).items || []);
    (folders || []).forEach(function (p) {
      if (!p || !k(p.number) || k(p.number).length < 5 || (p.kind === 'policies' && p.special !== 'legacy' && !/\bwill\b/i.test(p.name || '')) || p.kind === 'investments') return;
      var who = nk(p.insurerName || p.insurer || ''); if (!who) return;
      var same = function (x) { var m = nk(x.company || ''); return !m || m === who || who.indexOf(m) >= 0 || m.indexOf(who) >= 0; };
      if (other.some(function (x) { return (x.key === 'will' || x.key === 'legacy') && k(x.policyNo) === k(p.number); })) return;
      var leg = other.filter(function (x) { return x.key === 'legacy' && same(x); }), will = other.filter(function (x) { return x.key === 'will' && same(x); });
      var t = (leg.length === 1 ? leg[0] : null) || (will.length === 1 ? will[0] : null); if (!t || s(t.policyNo) || t.plan || (t.st === 'confirmed' && t.by === 'person')) return;
      if (!s(t.company)) t.company = p.insurerName || p.insurer; t.policyNo = String(p.number); t.st = 'verify'; t.by = 'page'; n++;
    });
    return n;
  }
  function letterYear(x) { var d = x && x.letter && x.letter.date, m = /(\d{4})\s*$/.exec(String(d || '')); return m ? +m[1] : null; }
  function applyInvestment(state, item, data, file, o) {
    o = o || {}; var src = srcOf(o.kind === 'astute' ? 'astute' : 'schedule', file);
    if (s(data.product)) item.product = s(data.product);
    var nk = function (v) { return String(v == null ? '' : v).replace(/[^0-9a-z]/gi, '').toLowerCase().replace(/^0+/, ''); };
    if (s(data.policyNo) && o.kind === 'astute') {          /* Studio 3.10.25 (item 1): Astute's account number never replaces the folder's or the statement's */
      if (!s(item.policyNo)) { item.policyNo = s(data.policyNo); item.astuteNo = s(data.policyNo); }
      else if ((nk(item.policyNo) !== nk(data.policyNo) && !calc.sameNo(item.policyNo, data.policyNo)) || item.astuteNo) item.astuteNo = s(data.policyNo);          /* Studio 3.10.34 (item 9): the same number with zeros lost is not another account */          /* Studio 3.10.26: the same number already given by the folder or the statement stays the policy number, never "Astute account" */
    }
    else if (s(data.policyNo)) { item.policyNo = s(data.policyNo); if (item.astuteNo && nk(item.astuteNo) === nk(item.policyNo)) delete item.astuteNo; }          /* Studio 3.10.26: the statement prints Astute's number too: it is the policy number */
    if (s(data.broker) && o.kind !== 'astute') item.docBroker = s(data.broker);          /* Studio 3.5.3 (item 4) */
    if (s(data.premiumPayer)) item.premiumPayer = s(data.premiumPayer);          /* Studio 3.10.32 (item 20, rule 56): who pays the premium, as printed */
    if (dmy(data.valueDate)) item.valueDate = dmy(data.valueDate);
    if (dmy(data.startDate)) item.startDate = dmy(data.startDate);                                    // round 2.7 (rulebook section 5)
    if (s(data.returnBasis)) item.returnBasis = s(data.returnBasis);
    ['penalty', 'returnRate', 'aci'].forEach(function (k) { if (data[k] !== undefined && data[k] !== null) item[k] = n(data[k]); });
    if (data.returnRate !== undefined && data.returnRate !== null) { var rd = rateDocDate(data, file, o); if (rd) item.returnDate = rd; else delete item.returnDate; }          /* Studio 3.10.27 (Paul 12/12 20:23): the date of the document the rate came from */
    item.valueSource = { kind: o.kind === 'astute' ? 'astute' : 'schedule', date: dmy(data.valueDate) || (o.date || null), file: String(file || ''), page: o.kind === 'astute' && parseInt(o.page, 10) >= 1 ? parseInt(o.page, 10) : null };
    /* Studio 3.0 (spec 5.2): the document is ALWAYS applied (number, dates, rate above); its value and contribution are kept as what it said, and the newest dated source wins figure by figure (an older statement never beats a newer Fact Find figure: the check names both). */
    var vs = item.valueSource, dv = {}; ['gross', 'monthly'].forEach(function (k) { dv[k] = data[k] !== undefined && data[k] !== null ? n(data[k]) : (item.docv && item.docv.v ? item.docv.v[k] : null); });
    if (!item.ffv && item.src && item.src.kind === 'factfind' && (calc.isNum(item.gross) || calc.isNum(item.monthly))) item.ffv = { date: (state.factFind && state.factFind.facts && state.factFind.facts.header && state.factFind.facts.header.date) || state.header.meetingDate || null, file: item.src.file || '', v: { gross: calc.isNum(item.gross) ? item.gross : null, monthly: calc.isNum(item.monthly) ? item.monthly : null } };
    item.docv = { date: vs.date, kind: vs.kind, file: vs.file, page: vs.page, v: dv };
    item.st = 'verify'; item.by = 'page'; item.src = src;
    calc.settleSources(item, ['gross', 'monthly'], 'gross'); return item;
  }
  /* dd/mm/yyyy as a number that sorts (0 when it is not a date). */
  function dateKey(v) { var m = /(\d{1,2})\D(\d{1,2})\D(\d{2,4})/.exec(String(v || '')); if (!m) return 0; var y = +m[3]; if (y < 100) y += 2000; return y * 10000 + (+m[2]) * 100 + (+m[1]); }
  /* Where an Astute value came from: the report, its date and (best effort) the page of the PDF it is listed on. */
  function astuteSrc(file, date, page) { var o = srcOf('astute', file, date || undefined), pg = parseInt(page, 10); o.page = pg >= 1 && pg < 2000 ? pg : null; return o; }
  function newerAstute(item, date) { var cur = item && item.src && item.src.kind === 'astute' ? item.src.date : (item && item.valueSource && item.valueSource.kind === 'astute' ? item.valueSource.date : null); return !!cur && !!date && dateKey(cur) > dateKey(date); }
  var blankBox = function (v) { return v === null || v === undefined || v === ''; };
  /* An Astute report is the fallback for a policy the Fact Find lists and no schedule has been read for (Paul, 24 November, round 1.1): the newest Astute report fills the row's EMPTY boxes (product, policy number, DOC, premium, ACI, ABI,
     descriptions) and its cover as ONE line (life cover, severe illness, lump sum disability, income protector, waiting period); the row says "Astute dd/mm/yyyy". A schedule ALWAYS wins: a policy whose schedule was read is left alone, a schedule read
     later replaces what Astute filled, and nothing a person typed or checked is touched. Only policies already in the Fact Find are filled (never added). Returns { filled: [names], unmatched: [names], skipped: [names] }. */
  /* Studio 3.10.9 (item 7): an Astute block fills ONLY the policy with the same number (3.10.8 gave an ex-husband's policy, where the client is only the insured spouse, to the client's own policy by insurer and premium). A policy that has a
     number is matched by that number and nothing else; a policy with no number yet may take a block of its insurer only when it is the one such policy and the block is not another person's policy. */
  function astuteMatch(items, r, ins) {
    var pn = qkey(s(r.policyNo) || ''), live = items.filter(function (i) { return i && !i.removed; });
    if (pn) { var byNo = live.filter(function (i) { return qkey(i.policyNo || '') === pn; }); if (byNo.length === 1) return byNo[0]; if (byNo.length > 1) return { ambiguous: byNo }; }
    if (s(r.clientRole) === 'insured') return null;
    var nk = function (v) { return calc.norm(calc.tradeName ? calc.tradeName(v) || v : v).replace(/ /g, ''); }, who = nk(ins);
    var free = live.filter(function (i) { var m = nk(i.insurer); return !qkey(i.policyNo || '') && who && m && (m === who || who.indexOf(m) >= 0 || m.indexOf(who) >= 0); });
    return free.length === 1 ? free[0] : (free.length > 1 ? { ambiguous: free } : null);
  }
  /* Studio 3.10.17 (j, the Fix Skills chat, Paul's GO 13:25): a policy whose OWNER and every LIFE ASSURED is another person (the spouse), the client at most the beneficiary: the spouse's own policy. Marked spouseOwn
     { owner, insured, beneficiary } as the document prints them; its lines are the other life's (assured: 'other'), so they are shown and never counted in the client's totals. Nothing tells: nothing changes. */
  function spouseOwnSet(state, item, owner, lives, beneficiary) {
    lives = (lives || []).map(s).filter(Boolean); if (!item || !owner || !lives.length || item.insuredOnly) return false;
    var me = meOf(state); if (!me.first && !me.initial) return false;
    if (lifeScore(lifeOf(owner, me.sname), me) >= 0 || !lives.every(function (l) { return lifeScore(lifeOf(l, me.sname), me) < 0; })) { if (item.spouseOwn) { delete item.spouseOwn; (item.lines || []).forEach(function (l) { if (l && l.assured === 'other' && !item.joint) delete l.assured; }); } return false; }
    item.spouseOwn = { owner: owner, insured: lives.join(', '), beneficiary: beneficiary || '' };
    (item.lines || []).forEach(function (l) { if (l) l.assured = 'other'; });
    return true;
  }
  /* Studio 3.10.9 (item 8): the client is an insured life on a policy someone else owns */
  function insuredNotOwner(state, r) {
    if (s(r.clientRole) === 'insured') return true;
    var own = s(r.owner); if (!own) return false;
    var lives = Array.isArray(r.livesAssured) ? r.livesAssured.map(s).filter(Boolean) : [];
    var me = meOf(state);
    return lifeScore(lifeOf(own, me.sname), me) < 0 && lives.some(function (l) { return lifeScore(lifeOf(l, me.sname), me) > 0; });
  }
  function addInsuredPolicy(state, r, ins, file, date) {
    var it = { id: 'ins-' + Math.random().toString(36).slice(2, 9), ffKey: null, notInFF: true, wr: null, insurer: '', product: '', policyNo: '', doc: null, broker: '', premium: null, aci: null, aciText: null, abi: null, ipAge: null, benefits: {}, cession: null, lines: [], cmp: null, st: 'empty', src: null, by: 'page', removed: false };
    var src = astuteSrc(file, date, r.page), me = meOf(state), lives = Array.isArray(r.livesAssured) ? r.livesAssured.map(s).filter(Boolean) : [];
    var self = lives.filter(function (l) { return lifeScore(lifeOf(l, me.sname), me) > 0; })[0] || [state.header && state.header.fname, me.sname].filter(Boolean).join(' ');
    it.insurer = ins || null; it.product = s(r.product) || null; it.policyNo = s(r.policyNo) || null; it.doc = dmy(r.doc) || null; it.premium = n(r.premium);
    var ownerInsured = /primary\s+insured/i.test(s(r.ownerRole) + ' ' + s(r.roles)) || (!!s(r.owner) && lives.some(function (l) { if (l === self) return false; var a = String(l).toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 1 && !/^(mr|mrs|ms|miss|dr|prof)$/.test(w); }), b = String(r.owner).toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 1 && !/^(mr|mrs|ms|miss|dr|prof)$/.test(w); }); return a.length && b.length && a.join(' ') === b.join(' '); }));
    it.insuredOnly = { owner: s(r.owner) || 'the owner', self: self, ownerInsured: !!ownerInsured };          /* contract: insuredOnly { owner, self, ownerInsured } (Studio 3.10.9 audit fault 7: the owner is also the primary insured) */
    it.lines = [line({ type: 'other', label: s(r.product) || 'Cover', life: { lump: n(r.life) }, sev: { lump: n(r.sev) }, lsd: { lump: n(r.lsd) }, ip: { monthly: n(r.ip) }, waiting: s(r.waiting), term: s(r.term) ? calc.wolTerm(s(r.term)) : '' }, src)];
    { var ip0 = astutePs(r); it.aci = ip0.aci; it.aciText = ip0.aciText; it.abi = ip0.abi; if (ip0.abiText) it.abiText = ip0.abiText; }          /* Studio 3.10.13 (item 1) */
    it.src = src; it.st = 'verify'; it.by = 'page'; it.policyType = it.policyType || 'personal';
    state.blocks.policies.items.push(it); return it;
  }
  /* Studio 3.10.13 (item 1, Paul's rule): an Astute row's ACI and ABI from its Premium structure and its cover increase, however the reading put them ("Premium Structure: AGE RATED, Cover Increase 5 %" in aciText, or the
     pattern in premiumStructure and the cover increase in aciText): the cover increase is never the ACI */
  /* Studio 3.10.18 (item q): the benefit increase of a reading: a number stays a number in abi; words ("CPI per annum", VPI / Inflasie-gekoppel) give abi null and abiText ("CPI p.a."), shown in the ABI cell */
  function abiWordsOf(r) { if (!r) return null; return calc.abiWords(r.abiText) || (typeof r.abi === 'string' && calc.abiNum(r.abi) == null ? calc.abiWords(r.abi) : null); }
  function setAbiText(item, r) {
    var aw = abiWordsOf(r); if (!item || !r) return;
    if (aw && !calc.isNum(calc.abiNum(r.abi)) && !calc.isNum(n(r.abi))) { item.abiText = aw; if (!(item.typed && item.typed.abi)) item.abi = null; }
    else if (aw) item.abiText = aw;
    else if (r.abiText !== undefined && calc.isNum(item.abi)) delete item.abiText;
  }
  function astutePs(r) {
    var raw = [s(r.premiumStructure), s(r.aciText)].filter(Boolean).join('\n'), tmp = { aciText: s(r.aciText) || null, aci: n(r.aci), abi: n(r.abi) };
    calc.settleAciAbi(tmp, s(r.premiumStructure));
    if (raw && !tmp.aciText) { var ps = calc.readPremStructure(raw); if (ps.aciText) tmp.aciText = ps.aciText; if (ps.abi != null && !calc.isNum(tmp.abi)) tmp.abi = ps.abi; }
    if (calc.badAbi(tmp.abi)) tmp.abi = null;          /* Studio 3.10.31 (item 4): ABI is a percentage; an amount (R100,000 Immediate Expenses Benefit) is never the ABI */
    return { aciText: tmp.aciText || null, aci: calc.isNum(tmp.aci) ? tmp.aci : null, abi: calc.isNum(tmp.abi) ? tmp.abi : null, abiText: calc.isNum(tmp.abi) ? null : abiWordsOf(r) };
  }
  function applyAstutePolicies(state, data, file, date) {
    var res = { filled: [], unmatched: [], skipped: [] }, list = data && Array.isArray(data.policies) ? data.policies : [], items = state.blocks.policies.items;
    if (calc.onePolicyPerNumber) calc.onePolicyPerNumber(state);          /* Studio 3.10.52 (fault 1): an earlier Load's Astute copy of a policy is merged first, so the number finds ONE card */
    list.forEach(function (r) {
      if (!r || typeof r !== 'object') return;
      var ins = s(r.insurer || r.provider), label = [ins, s(r.policyNo)].filter(Boolean).join(' ') || s(r.product) || 'a policy';
      var hit = astuteMatch(items, r, ins);          /* Studio 3.10.9 (Paul 09/12 16:26, item 7): by policy number only */
      /* Studio 3.10.38 (Paul 14/12 08:41): a policy whose printed status says Lapsed, Cancelled (any wording), Not taken up, Surrendered, Matured, Claimed, Transferred out, Declined or Withdrawn is NOT LIVE: never added; a policy
         already in the overview is removed (kept in the file, marked removed, with the Astute date and status) unless a document of its own dated after the Astute shows it (rule 5); a Checks line names the Astute date and status */
      var nl = calc.notLive(r.status);
      if (nl) {
        var why = 'Astute ' + (date || '') + ': ' + nl;
        res.notLive = (res.notLive || []).concat([label + ' (' + why + ')']);
        var hits = hit && hit.ambiguous ? [] : hit ? [hit] : [];
        hits.forEach(function (h) {
          if (h.typed && h.typed.status) return;
          if (calc.ownNewer(h, date) || (h.src && h.src.kind === 'schedule' && h.src.docDate && dateKey(h.src.docDate) > dateKey(date))) return;
          h.removed = true; h.astuteInactive = { date: date || '', file: String(file || ''), status: nl };
          var fix = state.guardFix = Array.isArray(state.guardFix) ? state.guardFix : [];
          fix.push({ kind: 'notlive', block: 'policies', id: h.id, who: label, text: label + ': ' + why + ' - not a current policy, removed from the overview (and not written into the Fact Find).' });
        });
        return;
      }
      if (calc.paidUp(r.status)) {          /* Studio 3.10.38 (rule 2): Paid-up is live (added or filled as usual), with no premium; one Checks line */
        var hp = hit && !hit.ambiguous ? hit : null;
        if (hp && !(hp.typed && hp.typed.premium) && calc.isNum(hp.premium) && hp.premium > 0) hp.premium = null;
        (state.guardFix = Array.isArray(state.guardFix) ? state.guardFix : []).push({ kind: 'paidup', block: 'policies', id: hp ? hp.id : null, who: label, text: label + ': Paid-up (Astute ' + (date || '') + ') - no premium.' });
        r = Object.assign({}, r, { premium: null });
      }
      var keepOwner = function (h) { if (h && !h.insuredOnly) spouseOwnSet(state, h, s(r.owner) || s(h.owner), r.livesAssured || h.livesAssured || [], s(r.beneficiary));          /* Studio 3.10.17 (j) */ if (!h || h.insuredOnly) return; if (s(r.owner) && blankBox(h.owner)) { h.owner = s(r.owner); h.ownerFrom = 'astute'; } if (Array.isArray(r.livesAssured) && r.livesAssured.length && !Array.isArray(h.livesAssured)) h.livesAssured = r.livesAssured.map(s).filter(Boolean); };          /* Studio 3.10.9 (audit fault 7): the report's owner and lives settle personal or business */
      if ((!hit || hit.ambiguous) && insuredNotOwner(state, r)) { addInsuredPolicy(state, r, ins, file, date); res.filled.push(label + ' (added: the client is an insured life, not the owner)'); return; }
      if (!hit && !calc.isCreditLife({ product: s(r.product), name: s(r.product) }) && astuteAdds(state, r, items, function (x) { return x.insurer; })) { addAstutePolicy(state, r, ins, file, date); res.filled.push(label + ' (added: not in the Fact Find)'); return; }          /* Studio 3.10.31 (item 5, rule 49) */
      if (!hit || hit.ambiguous) { res.unmatched.push(label + (hit && hit.ambiguous ? ' (more than one policy of this insurer could be it)' : '')); return; }
      if (hit && !hit.ambiguous) keepOwner(hit);
      if (hit.src && hit.src.kind === 'schedule') {          /* Studio 3.10.8 (Paul 13:04): REPLACES "a schedule always wins": the report is one more source; per figure the latest-dated wins */
        var aps = astutePs(r), av = { life: n(r.life), sev: n(r.sev), lsd: n(r.lsd), ip: n(r.ip), waiting: s(r.waiting) || null, premium: n(r.premium), aci: aps.aci, aciText: aps.aciText, abi: aps.abi, extras: Array.isArray(r.extras) ? r.extras.filter(function (e) { return e && s(e.name); }).map(function (e) { return { name: s(e.name), monthly: n(e.monthly), lump: n(e.lump) }; }) : [] };
        if (date) { calc.addFigSrc(hit, { kind: 'astute', date: dmy(date) || date, file: String(file || ''), page: parseInt(r.page, 10) || null, v: av }); if (calc.settleLatest(state, hit)) res.filled.push(label); else res.skipped.push(label + ' (its schedule is as new, or the figures agree)'); }
        else res.skipped.push(label + ' (the report has no date)');
        return;
      }
      if (newerAstute(hit, date)) { res.skipped.push(label + ' (an Astute report of a later date was read)'); return; }
      var did = 0, put = function (k, v) { if (!blankBox(v) && blankBox(hit[k])) { hit[k] = v; did++; } };
      put('product', s(r.product)); put('policyNo', s(r.policyNo)); put('doc', dmy(r.doc));
      /* Studio 3.10.9 (the Fix Skills chat's real-file audit, fault 1; Paul's rule 9): a premium the Fact Find holds (its row, a tick, an Overview save-back note) never beats the report's; only a premium Paul TYPED in the Studio does (the Fact Find's save date is not the figure's date) */
      var apr = n(r.premium); if (calc.isNum(apr) && apr > 0 && !(hit.typed && hit.typed.premium) && hit.premium !== apr) { if (calc.isNum(hit.premium)) hit.ffPremium = hit.premium; hit.premium = apr; hit.feeIn = true; delete hit.feeAssumed; did++; } var aps2 = astutePs(r); put('aci', aps2.aci); put('aciText', aps2.aciText); put('abi', aps2.abi); if (aps2.abiText && !calc.isNum(hit.abi) && !hit.abiText) hit.abiText = aps2.abiText; put('ipAge', n(r.ipAge));          /* Studio 3.10.13 (item 1): the Premium structure gives the ACI, the cover increase the ABI */
      if (r.benefits && typeof r.benefits === 'object') { hit.benefits = hit.benefits || {}; ['life', 'sev', 'lsd', 'ip'].forEach(function (k) { if (s(r.benefits[k]) && !s(hit.benefits[k])) { hit.benefits[k] = s(r.benefits[k]); did++; } }); }
      var amounts = { life: n(r.life), sev: n(r.sev), lsd: n(r.lsd), ip: n(r.ip) }, any = ['life', 'sev', 'lsd', 'ip'].some(function (k) { return calc.isNum(amounts[k]); });
      var own = calc.activeLines(hit).some(function (l) { return l.by === 'person' || ((l.st === 'verify' || l.st === 'confirmed') && !(l.src && l.src.kind === 'astute')); });          // a line a schedule gave, or that a person typed in or checked (also an Astute line he corrected): kept
      if (any && !own) {
        var src = astuteSrc(file, date, r.page);
        hit.lines = [line({ type: 'other', label: s(r.product) || hit.product || 'Cover', life: { lump: amounts.life }, sev: { lump: amounts.sev }, lsd: { lump: amounts.lsd }, ip: { monthly: amounts.ip }, waiting: s(r.waiting), term: s(r.term) ? calc.wolTerm(s(r.term)) : '' }, src)];          /* Studio 3.10.9 (audit fault 3): the report's term (Whole Life shows Whole of life (WOL)) */
        did++;
      }
      if (!did) { res.skipped.push(label + ' (nothing new in the report)'); return; }
      hit.src = astuteSrc(file, date, r.page); hit.st = 'verify'; hit.by = 'page'; res.filled.push(label);
    });
    return res;
  }
  /* The same fallback for group benefits: only the empty boxes of an item the Fact Find lists whose statement has not been read. */
  function fundNoKey(v) { return qkey(v).replace(/^0+/, ''); }
  function applyAstuteGroup(state, data, file, date) {
    var res = { filled: [], unmatched: [], skipped: [] }, list = data && Array.isArray(data.group) ? data.group : [];
    list.forEach(function (r) {
      if (!r || typeof r !== 'object') return;
      { var sp2 = n(r.singlePremium); if (calc.isNum(n(r.value)) && calc.isNum(sp2) && sp2 > 0 && Math.abs(n(r.value) - sp2) < 0.005) r = Object.assign({}, r, { value: null }); if (r.singlePaid != null && r.gross == null && r.value != null && Math.abs(n(r.value) - n(r.singlePaid)) < 0.005) r = Object.assign({}, r, { value: null }); }          /* Studio 3.10.36 (E15): a fund's single premium is never its value */
      var kind = ['risk', 'pension', 'provident'].indexOf(r.kind) >= 0 ? r.kind : null, label = s(r.provider) || 'a group benefit';
      var nlg = calc.notLive(r.status);          /* Studio 3.10.38: a group benefit or fund the report prints as Lapsed, Cancelled, Transferred out, Paid out ... is not live: never added; a fund already listed is not shown (as Inactive) */
      if (nlg) {
        res.notLive = (res.notLive || []).concat([label + ' ' + (s(r.policyNo) || '') + ' (Astute ' + (date || '') + ': ' + nlg + ')']);
        var gk = fundNoKey(r.policyNo), gh = gk ? calc.active(state.blocks.group.items).filter(function (x) { return fundNoKey(x.policyNo) === gk; }) : [];
        if (gh.length === 1 && !calc.ownNewer(gh[0], date) && !newerAstute(gh[0], date)) {
          if (gh[0].kind === 'risk') { gh[0].removed = true; (state.guardFix = Array.isArray(state.guardFix) ? state.guardFix : []).push({ kind: 'notlive', block: 'group', id: gh[0].id, who: label, text: label + ': Astute ' + (date || '') + ': ' + nlg + ' - not a current benefit, removed from the overview.' }); }
          gh[0].astuteInactive = { date: date || '', file: String(file || ''), status: nlg };
        }
        return;
      }
      /* Studio 3.10.18 (i-2, a real Load): a FUND is matched first by its member / policy number, leading zeros ignored ("00" + the digits on a statement, the digits in Astute), within the funds (pension, provident, preservation:
         a "preserver provident fund" is one fund, whatever word each document uses), never with the group risk item of the same provider */
      var fundish = r.kind === 'preservation' || r.kind === 'pension' || r.kind === 'provident' || /preserv|pension|provident/i.test(String(r.provider || '') + ' ' + String(r.product || ''));
      var noK = fundNoKey(r.policyNo), funds = calc.active(state.blocks.group.items).filter(function (g) { return g.kind !== 'risk'; });
      var byNo = noK ? funds.filter(function (g) { return fundNoKey(g.policyNo) === noK; }) : [];
      var hit = byNo.length === 1 ? byNo[0] : matchItem(state.blocks.group.items.filter(function (g) { return fundish && r.kind !== 'risk' ? g.kind !== 'risk' : (!kind || g.kind === kind); }), { policyNo: '', premium: null, provider: s(r.provider) }, function (x) { return x.provider; });
      if (!hit && fundish && r.kind !== 'risk' && calc.isNum(n(r.value)) && n(r.value) > 0 && astuteAdds(state, r, funds, function (x) { return x.provider; }) && astuteAdds(state, r, calc.active(state.blocks.investments.items), function (x) { return x.provider; })) {          /* Studio 3.10.36 (E15): a fund already listed under investments / retirement (its schedule) is never added again under group */          /* Studio 3.10.31 (item 5, rule 49): an ACTIVE fund on the report that is not in the Fact Find is shown, from the report */
        hit = blankGroup(r.kind === 'preservation' || /preserv/i.test(String(r.provider || '') + ' ' + String(r.product || '')) ? 'preservation' : r.kind === 'pension' ? 'pension' : 'provident', { provider: s(r.provider), policyNo: s(r.policyNo), fromAstute: { date: date || '', file: String(file || ''), page: parseInt(r.page, 10) >= 1 ? parseInt(r.page, 10) : null } });
        state.blocks.group.items.push(hit); res.added = (res.added || []).concat([label]);
      }
      if (!hit || hit.ambiguous) { res.unmatched.push(label + (hit && hit.ambiguous ? ' (more than one item could be it)' : '')); return; }
      if (hit.src && hit.src.kind === 'group' && !(hit.statementDate && dateKey(date) > dateKey(hit.statementDate)) && !(hit.kind !== 'risk' && hit.docv && hit.docv.kind !== 'astute' && dateKey(date) > dateKey(hit.docv.date))) { res.skipped.push(label + ' (its statement was read)'); return; }          /* Studio 3.10.17 (i, rule A2): a statement OLDER than the report gives way for a fund too (it was kept for a risk item only) */          // round 2.7: a statement older than the report keeps its figures, the report adds the newer ones
      if (hit.st === 'confirmed' && hit.by === 'person') { res.skipped.push(label + ' (checked by hand)'); return; }
      if (newerAstute(hit, date)) { res.skipped.push(label + ' (an Astute report of a later date was read)'); return; }
      var did = 0;
      var stated = hit.src && hit.src.kind === 'group', zero = [];
      if (hit.kind === 'risk') schema.PILLARS.concat([{ id: 'funeral' }]).forEach(function (p) {
        var c = r[p.id]; if (!c || typeof c !== 'object') return; hit[p.id] = hit[p.id] || { amount: null, endAge: null }; var v = n(c.amount);
        if (calc.isNum(v) && v === 0) { zero.push(p.id); return; }          // spec 4.1: Astute's R0 for a group benefit means "Not supplied", never no cover (the latest amount on file, if any, stays)          // rulebook section 6: Astute's R0 for a group benefit means not supplied, never no cover
        if (calc.isNum(v) && (blankBox(hit[p.id].amount) || stated)) { if (hit[p.id].amount !== v) { hit[p.id].amount = v; hit[p.id].date = date; hit[p.id].from = 'astute'; did++; } }
        if (blankBox(hit[p.id].endAge) && s(c.endAge)) { hit[p.id].endAge = String(c.endAge).trim(); did++; }
      });
      else if (calc.isNum(n(r.value)) && n(r.value) > 0) {          // Studio 3.6 (Paul 03/12, the STANLIB R0 fault): Astute's R0 for a fund value is not a value, the figure on file stays. Studio 3.0 (spec 5.2): the fund value Astute gives competes by date with the statement and the Fact Find; the contributions come from the payslip only (spec 7.4)
        var older = hit.docv && hit.docv.kind !== 'astute' && dateKey(hit.docv.date) > dateKey(date);
        if (!older) { if (!hit.ffv && hit.src && hit.src.kind === 'factfind' && calc.isNum(hit.value)) hit.ffv = { date: (state.factFind && state.factFind.facts && state.factFind.facts.header && state.factFind.facts.header.date) || state.header.meetingDate || null, file: hit.src.file || '', v: { value: hit.value } };
          if (hit.docv && hit.docv.kind !== 'astute' && hit.docv.v && calc.isNum(hit.docv.v.value)) hit.docvOld = { date: hit.docv.date || null, kind: hit.docv.kind, file: hit.docv.file || '', value: hit.docv.v.value };          /* Studio 3.10.17 (i, rule A2): the older statement's value, named in Checks */
          hit.docv = { date: date, kind: 'astute', file: String(file || ''), page: parseInt(r.page, 10) >= 1 ? parseInt(r.page, 10) : null, v: { value: n(r.value) } }; calc.settleSources(hit, ['value'], 'value'); did++; }
      }
      if (hit.kind === 'risk') hit.astuteZero = zero.length ? { date: date, file: String(file || ''), list: zero } : null;
      if (!did) { res.skipped.push(label + (zero.length ? ' (the report lists ' + zero.length + ' benefit' + (zero.length > 1 ? 's' : '') + ' with R0: the latest amounts on file are kept)' : ' (nothing new in the report)')); return; }
      if (!stated) hit.src = astuteSrc(file, date, r.page); hit.st = 'verify'; hit.by = 'page'; res.filled.push(label);
    });
    return res;
  }
  /* An Astute report fills the value of each investment it lists that matches one of the Fact Find's; a value from an investment schedule is never replaced by Astute (schedules first). It is also the fallback for the current policies
     and group benefits that have no schedule or statement (applyAstutePolicies, applyAstuteGroup). Returns { filled, unmatched (investments), policies, group }. */
  /* Studio 3.10.10 (row 11): a Discovery Integrator PayBack benefit statement: its own document kind; a note on the policy with that number (paid to date, next amount and due date), never cover. */
  function applyPayback(state, data, file) {
    var no = String((data && data.policyNo) || '').replace(/\s+/g, ''), it = null;
    if (no) calc.active(state && state.blocks && state.blocks.policies && state.blocks.policies.items).forEach(function (x) { if (!it && String(x.policyNo || '').replace(/\s+/g, '') === no) it = x; });
    if (!it) return { item: null, matched: false, msg: (file || 'A PayBack statement') + ': its policy number (' + (no || 'not printed') + ') is not on this overview; nothing was filled.' };
    var num = function (v) { var x = n(v); return calc.isNum(x) ? x : null; };
    it.payback = { paid: num(data.paid), nextAmount: num(data.nextAmount), nextDue: dmy(data.nextDue) || '', date: dmy(data.date) || '', file: String(file || '') };
    return { item: it, matched: true, msg: (file || 'The PayBack statement') + ': noted on ' + calc.nameNo(it.insurer, it.policyNo) + ' (never cover).' };
  }
  /* Studio 3.10.30 (item 1, Paul 13/12 08:32): the providers an Astute report prints "Unable to match this client with any active policies / products" for, read from its own text on this computer (lines, " | " between cells).
     The provider is the text before the sentence on its line, else the nearest line above that names something (not a column heading). */
  var NA_RE = /unable\s+to\s+match\s+(?:this|the)\s+client\s+with\s+any\s+active/i, NA_HEAD = /^(provider|product|products|policy|policies|status|details|page\s*\d+.*|investments?|risk|summary|note|notes|astute|ccp|report|-+)$/i;
  function astuteNoActive(text) {
    var lines = String(text || '').replace(/\u00a0/g, ' ').split(/\r?\n/), out = [];
    var clean = function (c) { return String(c || '').replace(/[|:\-\u2013]+$/g, '').replace(/^[|\s]+|[|\s]+$/g, '').replace(/\s+/g, ' ').trim(); };
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i], m = NA_RE.exec(ln); if (!m) continue;
      var cells = ln.slice(0, m.index).split('|').map(clean).filter(function (c) { return /[A-Za-z]{2,}/.test(c) && !NA_HEAD.test(c); }), who = cells.length ? cells[0] : '';
      for (var k = i - 1; !who && k >= 0 && k >= i - 4; k--) { var cs = lines[k].split('|').map(clean).filter(function (c) { return /[A-Za-z]{2,}/.test(c) && !NA_HEAD.test(c) && !NA_RE.test(c); }); if (cs.length) who = cs[0]; }
      if (who && out.map(function (x) { return x.toLowerCase(); }).indexOf(who.toLowerCase()) < 0) out.push(who);
    }
    return out;
  }
  /* The newest Astute report's "no active policy" providers go into the header (header.astuteNone: { date, file, providers }); an older report changes nothing; the newest with none clears it. Returns the record set, or null. */
  /* ---------- Studio 3.10.65 (Paul 19/12/2026): the Astute Report Summary ----------
     Wealth Revolution runs an Astute Report Summary for every client's newest Astute report, saved in `5. Astute\_summaries` as 'Astute Report Summary - dd.mm.yy - (First Surname).pdf' and a data file of the
     same name (.json, "kind": "wr-astute-summary", "source_report": { file, sha256, report_date, report_reference }, "header", "providers", "policies", "flags"). A summary is NEVER a second Astute report
     (classify: block 'astsum', listed, never ticked). When a summary belongs to the newest Astute report (the same report date and reference; the same file fingerprint when it gives one), Load takes that
     report's figures from the summary's data file (already checked against the report's text), source = Astute with the report's date; the Astute report stays the document on record; a figure the Studio's
     own reading of the report gives differently is named in Checks (astute.sumdiff). No summary, or one of another report: the report is read as before and one amber line (astute.nosummary). */
  function isAstuteSummary(fileName) { return /astute[\s_-]*report[\s_-]*summar(y|ies)/i.test(String(fileName == null ? '' : fileName)); }
  /* a rand amount as the summary writes it ('R 1 000 000.00', 'R1,250.50', 'R 1 000,00', 1500) */
  function sumRand(v) {
    if (v === null || v === undefined || v === '') return null; if (typeof v === 'number') return isFinite(v) ? v : null;
    var t = String(v).replace(/\u00a0/g, ' ').replace(/^\s*-?\s*R\s*/i, '').replace(/\s+/g, '');
    if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else if (/,\d{1,2}$/.test(t) && !/\./.test(t)) t = t.replace(',', '.'); else t = t.replace(/,/g, '');
    var x = parseFloat(t); return /^-?\d+(\.\d+)?$/.test(t) && isFinite(x) ? x : null;
  }
  function sumPct(text, re) { var m = re.exec(String(text || '')); return m ? parseFloat(m[1]) : null; }
  /* a benefit's pillar by its own name: life, sev (severe illness), lsd (lump sum disability), ip (income protector, a month); null = another benefit (an extra) */
  function sumPillar(name) {
    var t = String(name || '').toLowerCase();
    if (/income|salary|temporary|monthly disab|(^|[^a-z])ip([^a-z]|$)/.test(t)) return 'ip';
    if (/severe|dread|critical|serious illness|trauma/.test(t)) return 'sev';
    if (/disab|impairment/.test(t)) return 'lsd';
    if (/life|death/.test(t) && !/funeral|premium (waiver|protector)|waiver/.test(t)) return 'life';
    return null;
  }
  /* the summary's data file as the Astute reading's own shape ({ reportDate, noActive, investments, policies, group }), so the same code fills the Studio from it */
  function astuteFromSummary(json) {
    var j = json && typeof json === 'object' ? json : {}, sr = j.source_report || {}, hd = j.header || {};
    var out = { reportDate: dmy(sr.report_date || hd.report_date), noActive: [], investments: [], policies: [], group: [], fromSummary: true };
    (Array.isArray(j.providers) ? j.providers : []).forEach(function (p) { if (p && /unable|no[ _-]?active/i.test(String(p.result || '')) && s(p.name)) out.noActive.push(s(p.name)); });
    (Array.isArray(j.policies) ? j.policies : []).forEach(function (p) {
      if (!p || typeof p !== 'object') return;
      var kind = String(p.kind || '').toLowerCase(), freq = String(p.premium_frequency || 'monthly').toLowerCase(), prem = sumRand(p.premium), pt = s(p.pattern_text), pp = s(p.premium_pattern);
      var monthly = /single|once/.test(freq) ? null : /annual|year/.test(freq) ? null : prem, single = /single|once/.test(freq) ? prem : null;
      var vals = p.values && typeof p.values === 'object' ? p.values : {};
      if (/risk|life|cover|credit/.test(kind) || (!kind && Array.isArray(p.benefits) && p.benefits.length && !vals.fund_value)) {
        var pol = { insurer: s(p.provider), broker: s(p.broker), status: s(p.status), product: s(p.product_name || p.product), policyNo: s(p.policy_number || p.policyNo), doc: dmy(p.start_date), premium: monthly, life: null, sev: null, lsd: null, ip: null, waiting: null, term: null,
          aci: sumPct(pt, /(?:premium|escalat|contribution)[a-z ]*?(\d+(?:\.\d+)?)\s*%/i), aciText: pt || (pp && /age/i.test(pp) ? 'Age rated' : pp), premiumStructure: pt, abi: sumPct(pt, /(?:benefit|cover)\s*increase[^0-9%]*(\d+(?:\.\d+)?)\s*%/i), extras: [], benefits: {}, owner: s(p.owner),
          livesAssured: [].concat(p.life_assured || []).map(s).filter(Boolean), clientRole: null, premiumPayer: s(p.premium_payer), creditLife: /credit/.test(kind) || undefined, page: null };
        { var only = sumPct(pt, /(\d+(?:\.\d+)?)\s*%/), many = String(pt || '').match(/\d+(?:\.\d+)?\s*%/g) || [];          /* the pattern names which increase ONE printed percentage is (WR Skills Fixes 1's sample 19/12: "ACI", "Contribution Increase 6% (Fixed Rate)") */
          if (many.length === 1 && /^aci$/i.test(String(pp || '')) && pol.aci === null && pol.abi === null) pol.aci = only;
          if (many.length === 1 && /^abi$/i.test(String(pp || '')) && pol.abi === null) { pol.abi = only; if (pol.aci === only && !/premium|escalat|contribution/i.test(String(pt))) pol.aci = null; } }
        if (pol.abi !== null && pol.abi > 100) pol.abi = null;
        (Array.isArray(p.benefits) ? p.benefits : []).forEach(function (b) {
          if (!b) return; var nm = s(b.name), amt = sumRand(b.cover_amount != null ? b.cover_amount : b.amount), k = sumPillar(nm);
          if (k && pol[k] === null && amt !== null) { pol[k] = amt; pol.benefits[k] = nm; if (k === 'life' && /whole/i.test(String(b.term || b.cease || ''))) pol.term = 'Whole Life'; }
          else if (nm) pol.extras.push({ name: nm, monthly: k === 'ip' ? amt : null, lump: k === 'ip' ? null : amt });
        });
        out.policies.push(pol); return;
      }
      if (/group|pension|provident|preserv/.test(kind) && !/annuity|ra\b/.test(kind)) {
        out.group.push({ provider: s(p.provider), broker: s(p.broker), status: s(p.status), kind: /preserv/.test(kind) ? 'preservation' : /pension/.test(kind) ? 'pension' : /provident/.test(kind) ? 'provident' : 'risk', startDate: dmy(p.start_date),
          value: sumRand(vals.fund_value), singlePremium: single, policyNo: s(p.policy_number), employer: null, employee: monthly, page: null });
        return;
      }
      out.investments.push({ provider: s(p.provider), product: s(p.product_name || p.product), policyNo: s(p.policy_number || p.policyNo), startDate: dmy(p.start_date), gross: sumRand(vals.fund_value), valueKind: sumRand(vals.fund_value) !== null ? 'Fund value' : null,
        singlePremium: single, premiumPayer: s(p.premium_payer), broker: s(p.broker), status: s(p.status), monthly: monthly, page: null });
    });
    return out;
  }
  /* the summary's data file read: { file, reportDate, reference, sha, reportFile, data } or null when it is not a summary's data file */
  function summaryOf(json, fileName) {
    if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
    if (json.kind && json.kind !== 'wr-astute-summary') return null;
    if (!json.kind && !(json.source_report && Array.isArray(json.policies))) return null;
    var sr = json.source_report || {}, hd = json.header || {};
    return { file: String(fileName || ''), reportDate: dmy(sr.report_date || hd.report_date), reference: s(sr.report_reference || hd.report_reference), sha: String(sr.sha256 || '').toLowerCase().replace(/[^0-9a-f]/g, '') || null, reportFile: s(sr.file), data: astuteFromSummary(json) };
  }
  function refKey(v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  /* which summary belongs to this Astute report: { status: 'used' | 'none' | 'older' | 'other', sum, why }.
     rep: { date: the report's date (its reading, else its file name), text: the report's own text (empty for a scan), sha: its file fingerprint (hex) }.
     Belongs: the same report date, and the same reference when the report's text can show it, and the same fingerprint when the summary gives one; the same fingerprint alone is enough. */
  function matchSummary(list, rep) {
    var L = (list || []).filter(Boolean), r = rep || {}, txt = refKey(r.text), dk = dateKey(r.date), sha = String(r.sha || '').toLowerCase();
    if (!L.length) return { status: 'none', sum: null, why: '' };
    var tests = L.map(function (x) {
      var shaEq = x.sha && sha ? x.sha === sha : null, dateEq = dk && dateKey(x.reportDate) ? dateKey(x.reportDate) === dk : null, rk = refKey(x.reference), refEq = rk.length >= 4 && txt.length >= 40 ? txt.indexOf(rk) >= 0 : null;
      return { x: x, ok: shaEq === true || (dateEq === true && shaEq !== false && refEq !== false), shaEq: shaEq, dateEq: dateEq, refEq: refEq };
    });
    var hit = tests.filter(function (t) { return t.ok; }).sort(function (a, b) { return (b.shaEq === true) - (a.shaEq === true); })[0];
    if (hit) return { status: 'used', sum: hit.x, why: '' };
    var same = tests.filter(function (t) { return t.dateEq === true; })[0];
    if (same) return { status: 'other', sum: same.x, why: same.shaEq === false ? 'its source report is another file' : 'its report reference ' + (same.x.reference || '') + ' is not this report\u2019s' };
    var older = tests.filter(function (t) { return dk && dateKey(t.x.reportDate) && dateKey(t.x.reportDate) < dk; }).sort(function (a, b) { return dateKey(b.x.reportDate) - dateKey(a.x.reportDate); })[0];
    return older ? { status: 'older', sum: older.x, why: 'the newest summary is of the ' + older.x.reportDate + ' report' } : { status: 'none', sum: null, why: '' };
  }
  /* the summary's figures, with the report's own reading kept only for what the summary does not hold (its group benefits when it lists none) */
  function mergeSummary(sumData, own) {
    var d = JSON.parse(JSON.stringify(sumData || {}));
    if (own && Array.isArray(own.group) && own.group.length && !(d.group || []).length) d.group = own.group;
    if (own && !(d.noActive || []).length && Array.isArray(own.noActive)) d.noActive = own.noActive;
    return d;
  }
  /* the figures the Studio's own reading of the report gives differently from the summary: one line each (Checks: astute.sumdiff) */
  function summaryDiffs(own, sum, date) {
    var out = []; if (!own || !sum) return out;
    var tag = 'Astute ' + (date || '') + ': ', money = calc.fmtR;
    var cmp = function (who, label, a, b) { if (calc.isNum(a) && calc.isNum(b) && Math.abs(a - b) >= 0.01) out.push(tag + who + ': ' + label + ' ' + money(b) + ' in the summary, ' + money(a) + ' read from the report - check.'); };
    var pair = function (ownList, sumList, ins, fields) {
      (sumList || []).forEach(function (sp) {
        var no = s(sp.policyNo), op = no ? (ownList || []).filter(function (o) { return o && calc.sameNo(s(o.policyNo), no); })[0] : null; if (!op) return;
        var who = [s(sp[ins]), no].filter(Boolean).join(' ');
        fields.forEach(function (f) { cmp(who, f[1], n(op[f[0]]), n(sp[f[0]])); });
      });
      (ownList || []).forEach(function (op) { var no = s(op && op.policyNo); if (no && !(sumList || []).some(function (sp) { return calc.sameNo(s(sp.policyNo), no); })) out.push(tag + [s(op[ins]), no].filter(Boolean).join(' ') + ': read from the report but not in the summary - check the summary.'); });
    };
    pair(own.policies, sum.policies, 'insurer', [['premium', 'premium'], ['life', 'life cover'], ['sev', 'severe illness'], ['lsd', 'lump sum disability'], ['ip', 'income protector']]);
    pair(own.investments, sum.investments, 'provider', [['gross', 'value'], ['monthly', 'premium']]);
    return out;
  }
  /* the newest Astute report's summary record (header.astuteSum: { date, report, status, summary, reference, diffs }); an older report changes nothing */
  function setAstuteSum(state, rec) {
    if (!state || !state.header || !rec) return null;
    var cur = state.header.astuteSum;
    if (cur && typeof cur === 'object' && cur.report !== rec.report && dateKey(cur.date) > dateKey(rec.date)) return null;
    state.header.astuteSum = { date: rec.date || '', report: String(rec.report || ''), status: rec.status, summary: rec.summary || null, reference: rec.reference || null, why: rec.why || '', diffs: (rec.diffs || []).slice(0, 40) };
    return state.header.astuteSum;
  }
  function setAstuteNone(state, data, file, nameDate) {
    var d = dmy(data && data.reportDate) || nameDate || ((classify(file) || {}).date ? dmy(classify(file).date) : null), cur = state.header.astuteNone;
    if (state.header.astuteDate && d && dateKey(d) < dateKey(state.header.astuteDate)) return null;          // an older Astute than the one on file
    if (cur && cur.date && d && dateKey(d) < dateKey(cur.date)) return null;
    var list = [].concat(Array.isArray(data && data.noActive) ? data.noActive : [], Array.isArray(data && data.noActiveText) ? data.noActiveText : []).map(s).filter(Boolean), seen = {};
    list = list.filter(function (p) { var k = calc.tradeName(p).toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; });
    state.header.astuteNone = list.length ? { date: d || '', file: String(file || ''), providers: list } : null;
    return state.header.astuteNone;
  }
  /* Studio 3.10.30 (item 4, Paul's yes 13/12 08:35): the policy number safeguard. The numbers the NEWEST Astute report (kind 'astute') and the NEWEST classic overview (kind 'classic'; never an old Fact Find) print per insurer /
     provider and product are kept in the header (astuteNums / classicNums: { date, file, list: [{ who, product, no }] }); an older document changes nothing. Returns the record, or null. */
  function recordNums(state, kind, data, file, date) {
    var key = kind === 'astute' ? 'astuteNums' : 'classicNums', cur = state.header[key], d = dmy(date) || '';
    if (cur && cur.date && d && dateKey(d) < dateKey(cur.date)) return null;
    var list = [];
    var add = function (who, product, no) { if (s(who) && s(no) && /\d{4,}/.test(String(no).replace(/\D/g, ''))) list.push({ who: s(who), product: s(product) || '', no: s(no) }); };
    if (kind === 'astute') { (data.investments || []).forEach(function (r) { if (r) add(r.provider, r.product, r.policyNo); }); (data.policies || []).forEach(function (r) { if (r) add(r.insurer, r.product, r.policyNo); }); (data.group || []).forEach(function (r) { if (r) add(r.provider || r.insurer, r.product || r.kind, r.policyNo); }); }
    else { (Array.isArray(data.blocks) ? data.blocks : []).forEach(function (b) { if (b && b.kind === 'policy') add(b.insurer, b.product, b.number); }); (Array.isArray(data.investments) ? data.investments : []).forEach(function (r) { if (r) add(r.provider, r.product, r.policyNo); }); }
    state.header[key] = { date: d, file: String(file || ''), list: list };
    return state.header[key];
  }
  /* Studio 3.10.32 (item 3): the numbers the client's live policy folders carry in their names ("<insurer> - <number> - ..."), set on every Load (header.folderNums, the same shape as astuteNums) */
  function recordFolderNums(state, folders) {
    var who = function (p) { return s(p.insurerName || p.insurer) || s(String(p.product || '').replace(FOLDER_PROD_W, ' ').replace(/\s+/g, ' ').trim()); };          /* Studio 3.10.34 (item 8): a provider the folder list does not know is the folder's words without the product words ('Kestrel Invest - <n>' was never recorded, so Astute's number won) */
    var list = []; (folders || []).forEach(function (p) { if (p && p.status !== 'cancelled' && s(p.number) && String(p.number).replace(/\D/g, '').length >= 5 && who(p)) list.push({ who: who(p), product: s(p.product) || '', no: s(p.number) }); });
    state.header.folderNums = list.length ? { date: today(), file: 'policy folder names', list: list } : null;
    return state.header.folderNums;
  }
  /* When the Astute and the classic overview AGREE on a number and the item's differs from it by one missing, extra or swapped digit, the item takes the documents' number (numFixed: { old, new, astute, classic } for the amber
     check); a number Paul typed is never changed; anything else is only flagged (calc.numDiffs). Returns the items corrected. */
  function lev(a, b) { var m = a.length, n2 = b.length, d = []; for (var i = 0; i <= m; i++) { d[i] = [i]; } for (var j = 0; j <= n2; j++) d[0][j] = j; for (i = 1; i <= m; i++) for (j = 1; j <= n2; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n2]; }
  function numberFix(state) {
    var out = [];
    calc.numItems(state).forEach(function (it) {
      if (it.typed && (it.typed.policyNo || it.typed.memberNo)) return;
      /* Studio 3.10.32 (item 3): any TWO of the newest Astute, the newest classic overview and the policy folder's name that agree on a number one digit away from the item's correct it (a 9-digit number read as 8 digits) */
      var src = calc.numSources(state, it), old = it.policyNo || it.memberNo || '', agree = null;
      src.forEach(function (x, i) { if (agree) return; var same = src.filter(function (y, j) { return j !== i && calc.digitsOf(y.no) === calc.digitsOf(x.no); }); if (same.length && calc.digitsOf(x.no) !== calc.digitsOf(old) && calc.oneEdit(old, x.no)) agree = [x].concat(same); });
      /* Studio 3.10.36 (E13, the Fix Skills chat's sweep: a BrightRock number read with a digit lost while the policy folder 'BR Personal Covers - <9 digits>' says 9): the policy FOLDER's name alone wins over a number one digit away */
      /* Studio 3.10.37 (2, the Fix Skills chat: 'BR Cover Summary -  701000992 - dd.mm.yy - (..).pdf' with a double space; a number read 8 digits while the folder, the schedule's name and the classic overview all say 9): the item's OWN schedule
         file name is a source too (the one 6-12 digit run in it), and the non-Astute sources that agree with each other correct a number up to two digits away */
      var sf = it.src && it.src.kind === 'schedule' ? String(it.src.file || '').replace(/\.[A-Za-z0-9]{2,5}$/, '') : '', sfr = sf.match(/\d{6,12}/g) || [];
      if (sfr.length === 1) src = src.concat([{ doc: 'schedule name', date: it.src.date || '', no: sfr[0] }]);
      var near2 = function (a, b) { a = calc.digitsOf(a); b = calc.digitsOf(b); if (!a || !b || a === b || Math.abs(a.length - b.length) > 1) return false; return lev(a, b) <= 2; };
      if (!agree) { var na = src.filter(function (x) { return x.doc !== 'Astute'; }); na.forEach(function (x, i) { if (agree) return; var same = na.filter(function (y, j) { return j !== i && calc.digitsOf(y.no) === calc.digitsOf(x.no); }); if (same.length && calc.digitsOf(x.no) !== calc.digitsOf(old) && calc.digitsOf(x.no).length >= calc.digitsOf(old).length && near2(old, x.no)) agree = [x].concat(same); }); }
      if (!agree) { var fo0 = src.filter(function (x) { return (x.doc === 'folder name' || x.doc === 'schedule name') && calc.digitsOf(x.no) !== calc.digitsOf(old) && calc.oneEdit(old, x.no) && calc.digitsOf(x.no).length >= calc.digitsOf(old).length; })[0]; if (fo0) agree = [fo0]; }
      if (!agree) return;
      if (src.some(function (x) { return x.doc === 'folder name' && calc.digitsOf(x.no).replace(/^0+/, '') === calc.digitsOf(old).replace(/^0+/, ''); })) return;          /* Studio 3.10.34 (item 8, the Fix Skills chat 13/12): the item holds its policy folder's number: the folder wins, never changed to Astute's or the classic overview's */
      var a = agree.filter(function (x) { return x.doc === 'Astute'; })[0], c = agree.filter(function (x) { return x.doc === 'classic overview'; })[0], fo = agree.filter(function (x) { return x.doc === 'folder name'; })[0], sn = agree.filter(function (x) { return x.doc === 'schedule name'; })[0], pick = fo || sn || c || agree[0];
      it.policyNo = pick.no; if (it.memberNo && !s(it.policyNo)) it.memberNo = pick.no;
      if (it.astuteNo && (calc.digitsOf(it.astuteNo) === calc.digitsOf(old) || calc.digitsOf(it.astuteNo) === calc.digitsOf(pick.no))) delete it.astuteNo;
      it.numFixed = { old: String(old), new: String(pick.no), astute: a ? a.date : null, classic: c ? c.date : null, agree: agree.map(function (x) { return x.doc === 'folder name' ? 'the policy folder\u2019s name' : x.doc === 'schedule name' ? 'the schedule\u2019s file name' : x.doc + (x.date ? ' ' + x.date : ''); }).join(' and ') };
      out.push(it);
    });
    return out;
  }
  /* Studio 3.10.30 (item 2): a goal analysis report's PREMIUM is the "Monthly recurring contribution required to fund remaining shortfall" and its yearly increase the "Debit order increases every year at" of that same section, read from the
     report's own text; never the client's existing contribution from the assets table. Returns { premium, aci } (either may be null), or null when the text holds neither. */
  function goalFromText(text) {
    var t = String(text || '').replace(/\u00a0/g, ' ').replace(/\s*\|\s*/g, ' ').replace(/\s+/g, ' '), m = /monthly\s+recurring\s+contribution\s+required\s+to\s+fund\s+(?:the\s+)?remaining\s+shortfall/i.exec(t);
    if (!m) return null;
    var after = t.slice(m.index + m[0].length, m.index + m[0].length + 200), am = /R\s?(\d{1,3}(?:[ ,]\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/.exec(after), prem = am ? +am[1].replace(/[ ,]/g, '') : null;
    var re = /debit\s+order\s+increases?\s+(?:every|each)\s+year\s+(?:at|by)\s*:?\s*(\d+(?:[.,]\d+)?)\s*%/gi, best = null, x;
    while ((x = re.exec(t))) { var after0 = x.index > m.index, dist = Math.abs(x.index - m.index); if (dist > 1500) continue; if (!best || (after0 && !best.after) || (after0 === best.after && dist < best.dist)) best = { dist: dist, after: after0, v: +x[1].replace(',', '.') }; }          // the one AFTER the sentence (its own section) first, else the nearest before
    if (prem === null && !best) return null;
    return { premium: prem, aci: best ? best.v : null };
  }
  /* Studio 3.10.31 (item 5, rule 49, Paul 13/12): an entry of the newest Astute report is ACTIVE (a provider Astute could not match is in noActive, never in these lists). An entry no item of this overview is is ADDED, marked
     fromAstute { date, file, page }, shown under Retirement funds / Investments / Current policies with ONE amber check "Not in the Fact Find - add it there too", and Save writes it into the Fact Find as a new amber row. Never added:
     an entry with no provider, one whose number is one digit away from an item of that provider (the 3.10.30 number safeguard compares them), one a newer Astute already gave. otherPlan: a name match that is not this entry (both
     numbers printed and different, or an item this report already filled with another entry). */
  function otherPlan(hit, r, used) {
    if (used.indexOf(hit) >= 0) return true;
    if (s(r && r.product) && calc.isRA({ product: s(r.product) }) !== calc.isRA({ kind: hit.kind, product: hit.product, type: hit.type }) && !(hit.src && hit.src.kind && hit.src.kind !== 'factfind')) return true;          /* an RA on the report is never filled into a Fact Find row that is not an RA (an active 'Investo RA' went into the 'Wealth' investment row), nor the other way */
    var a = qkey(r && r.policyNo), b = qkey(hit.policyNo), c = qkey(hit.astuteNo);
    return !!a && !!b && a.replace(/^0+/, '') !== b.replace(/^0+/, '') && !(c && c.replace(/^0+/, '') === a.replace(/^0+/, '')) && !calc.oneEdit(a, b) && !calc.sameNo(a, b);          /* Studio 3.10.34 (item 9) */
  }
  function astuteAdds(state, r, items, nameOf) {
    if (!r || !s(nameOf(r) || r.insurer || r.provider)) return false;
    var a = qkey(r.policyNo), nk = function (v) { return calc.norm(calc.tradeName(v) || v || '').replace(/ /g, ''); }, who = nk(nameOf(r) || r.insurer || r.provider);
    if (a && (items || []).some(function (i) { return i && i.removed && i.folderNotLive && (calc.sameNo(a, i.policyNo) || calc.sameNo(a, i.astuteNo)); })) return false;          /* Studio 3.10.53 (item 1): never added back over a policy its own folder says is not live */
    return !calc.active(items).some(function (i) { var m = nk(nameOf(i) || i.insurer || i.provider); return m && who && (m === who || m.indexOf(who) >= 0 || who.indexOf(m) >= 0) && a && (calc.oneEdit(a, qkey(i.policyNo)) || calc.sameNo(a, i.policyNo) || calc.sameNo(a, i.astuteNo)); });          /* Studio 3.10.34 (item 9): never a second item for the same number read with its zeros lost */
  }
  /* Studio 3.10.32 (item 19): an item ADDED from the Astute (fromAstute) takes the block's printed 'Broker : <name>' (not Paul / WR = Another broker, with the name); a broker Paul typed or the Fact Find gives is never changed */
  function astuteBrokers(state, data) {
    var B = state.blocks, n0 = 0;
    [['policies', B.policies.items], ['investments', B.investments.items], ['group', B.group.items]].forEach(function (x) {
      var rows = (data && Array.isArray(data[x[0]]) ? data[x[0]] : []).filter(function (r) { return r && s(r.broker) && qkey(r.policyNo); });
      rows.forEach(function (r) {
        var hit = calc.active(x[1]).filter(function (i) { return i.fromAstute && (qkey(i.policyNo) === qkey(r.policyNo) || qkey(i.astuteNo) === qkey(r.policyNo)); });
        if (hit.length !== 1 || (hit[0].typed && hit[0].typed.broker) || String(hit[0].broker || '').trim()) return;
        if (hit[0].docBroker !== s(r.broker)) { hit[0].docBroker = s(r.broker); n0++; }
      });
    });
    return n0;
  }
  function addAstutePolicy(state, r, ins, file, date) {
    var it = { id: 'ast-' + Math.random().toString(36).slice(2, 9), ffKey: null, notInFF: true, fromAstute: { date: date || '', file: String(file || ''), page: parseInt(r.page, 10) >= 1 ? parseInt(r.page, 10) : null }, wr: null, insurer: ins || null, product: s(r.product) || null, policyNo: s(r.policyNo) || null, doc: dmy(r.doc) || null, broker: '', premium: n(r.premium), aci: null, aciText: null, abi: null, ipAge: null, benefits: {}, cession: null, lines: [], cmp: null, st: 'verify', by: 'page', removed: false };
    var src = astuteSrc(file, date, r.page);
    it.lines = [line({ type: 'other', label: s(r.product) || 'Cover', life: { lump: n(r.life) }, sev: { lump: n(r.sev) }, lsd: { lump: n(r.lsd) }, ip: { monthly: n(r.ip) }, waiting: s(r.waiting), term: s(r.term) ? calc.wolTerm(s(r.term)) : '' }, src)];
    var ps = astutePs(r); it.aci = ps.aci; it.aciText = ps.aciText; it.abi = ps.abi; if (ps.abiText) it.abiText = ps.abiText;
    if (calc.isNum(it.premium)) it.feeIn = true;
    it.src = src;          /* Studio 3.10.32 (item 9): its type is worked out like any policy's (a keyman / Business Life Plan goes to Business) */
    state.blocks.policies.items.push(it); return it;
  }
  function applyAstute(state, data, file) {
    var res = { filled: 0, unmatched: [], policies: null, group: null }, date = dmy(data.reportDate), toGroup = [];
    var usedNow = [];          /* Studio 3.10.31 (item 5, rule 49): the items this report filled, so a SECOND entry of the same provider is its own item */
    (data.investments || []).forEach(function (r) {
      var hit = matchItem(state.blocks.investments.items, r, function (x) { return x.provider; });
      if (hit && !hit.ambiguous && otherPlan(hit, r, usedNow)) hit = null;
      /* Studio 3.10.34 (item 10, the Fix Skills chat 13/12): a product the report lists as INACTIVE is not a current investment: never added; the item it matches is marked astuteInactive { date, file } and not shown (as astute.none) */
      { var nli = calc.notLive(r && r.status); if (nli) { res.notLive = (res.notLive || []).concat([(s(r.provider) || s(r.product) || 'An investment') + ' ' + (s(r.policyNo) || '') + ' (Astute ' + (date || '') + ': ' + nli + ')']); if (hit && !hit.ambiguous && !newerAstute(hit, date) && !calc.ownNewer(hit, date)) { hit.astuteInactive = /^\s*inactive\s*$/i.test(nli) ? { date: date || '', file: String(file || '') } : { date: date || '', file: String(file || ''), status: nli }; usedNow.push(hit); } return; } }          /* Studio 3.10.38: Lapsed, Cancelled, Surrendered, Matured, Transferred out ... = not live, as Inactive (3.10.34) */
      if (hit && !hit.ambiguous && hit.astuteInactive && /^\s*active/i.test(String((r && r.status) || '')) && dateKey(date) > dateKey(hit.astuteInactive.date)) delete hit.astuteInactive;          /* Studio 3.10.37 (6): only a NEWER report makes it active again; the same report read again never does */
      { var sp1 = n(r && r.singlePremium), vk1 = String((r && r.valueKind) || ''); if (r && calc.isNum(n(r.gross)) && ((calc.isNum(sp1) && sp1 > 0 && Math.abs(n(r.gross) - sp1) < 0.005) || /single|lump\s*sum|paid\s*in|premium|contribution/i.test(vk1))) r = Object.assign({}, r, { singlePaid: calc.isNum(sp1) ? sp1 : n(r.gross) }); }          /* Studio 3.10.36 (E15, the Fix Skills chat's sweep: a Liberty preserver's value was the Astute SINGLE PREMIUM): money paid in is never a value, also for a fund that goes to the group or retirement list */
      if ((!hit || hit.ambiguous) && fundNoKey(r && r.policyNo) && calc.active(state.blocks.group.items).some(function (g) { return g.kind !== 'risk' && fundNoKey(g.policyNo) === fundNoKey(r.policyNo); })) { toGroup.push({ provider: r.provider, product: r.product, kind: /preserv/i.test(String(r.product || '') + ' ' + String(r.provider || '')) ? 'preservation' : null, value: r.singlePaid != null ? null : r.gross, policyNo: r.policyNo, page: r.page }); return; }          /* Studio 3.10.18 (i-2): Astute lists a retirement fund the overview holds under Group benefits (a preserver fund): its fund balance goes to that item by number */
      if (!hit && astuteAdds(state, r, state.blocks.investments.items, function (x) { return x.provider; })) { hit = store.addItem(state, 'investments', { id: 'ast-' + Math.random().toString(36).slice(2, 9), ffKey: null, notInFF: true, fromAstute: { date: date || '', file: String(file || ''), page: parseInt(r.page, 10) >= 1 ? parseInt(r.page, 10) : null }, wr: null, provider: s(r.provider), product: s(r.product), policyNo: s(r.policyNo), valueDate: null, valueSource: null, gross: null, penalty: null, returnRate: null, aci: null, monthly: null, st: 'empty', src: null, by: 'page', removed: false }); res.added = (res.added || []).concat([[s(r.provider), s(r.product), s(r.policyNo)].filter(Boolean).join(' ')]); }          /* Studio 3.10.31 (item 5, rule 49, Paul 13/12): an ACTIVE investment or RA on the report that is not in the Fact Find is shown, from the report */
      if (!hit || hit.ambiguous) { res.unmatched.push(r.provider || r.product || 'an investment'); return; }
      usedNow.push(hit);
      if (s(r.premiumPayer)) hit.premiumPayer = s(r.premiumPayer);          /* Studio 3.10.32 (item 20, rule 56) */
      if (hit.valueSource && hit.valueSource.kind === 'schedule' && (hit.st === 'verify' || hit.st === 'confirmed')) return;
      if (newerAstute(hit, date)) return;
      var sp = n(r.singlePremium), vk = String(r.valueKind || '');
      if (calc.isNum(n(r.gross)) && ((calc.isNum(sp) && sp > 0 && Math.abs(n(r.gross) - sp) < 0.005) || /single|lump\s*sum|paid\s*in|premium|contribution/i.test(vk))) {          /* Studio 3.10.32 (item 1): an Astute single payment / lump sum is money paid in, never a value */
        hit.astuteNoValue = { date: date || '', paid: calc.isNum(sp) ? sp : n(r.gross) };
        if (hit.docv && hit.docv.kind === 'astute' && hit.docv.v) hit.docv.v.gross = null;
        if (hit.valueSource && hit.valueSource.kind === 'astute') { hit.gross = null; }
        r = Object.assign({}, r, { gross: null });
      } else if (calc.isNum(n(r.gross)) && n(r.gross) > 0) delete hit.astuteNoValue;
      var g0 = n(r.gross); if (calc.isNum(g0) && g0 === 0 && calc.isNum(hit.gross) && hit.gross > 0) { res.zero = (res.zero || []).concat([r.provider || r.product || 'an investment']); return; }          // Studio 3.6 (the STANLIB R0 fault): an Astute R0 investment value never replaces a figure on file
      applyInvestment(state, hit, { product: hit.product, valueDate: date, gross: calc.isNum(g0) && g0 === 0 ? null : r.gross, monthly: r.monthly, policyNo: r.policyNo, startDate: hit.startDate ? null : r.startDate }, file, { kind: 'astute', date: date, page: r.page }); res.filled++;
    });
    res.policies = applyAstutePolicies(state, data, file, date); res.group = applyAstuteGroup(state, toGroup.length ? Object.assign({}, data, { group: (Array.isArray(data.group) ? data.group : []).concat(toGroup) }) : data, file, date);
    astuteBrokers(state, data);          /* Studio 3.10.32 (item 19) */
    if (calc.onePolicyPerNumber) calc.onePolicyPerNumber(state);          /* Studio 3.10.52 (fault 1) */
    return res;
  }
  /* Studio 3.4 (fault 9): a guide whose number is no quote's may be a current policy's own guide (BrightRock prints the policy number, or the CP number the policy was issued from) */
  function findPolicyByNumber(state, nums) {
    var ks = nums.map(qkey).filter(Boolean); if (!ks.length) return null;
    return (state.blocks.policies.items || []).filter(function (it) { return !it.removed && /bright/i.test(it.insurer || '') && (ks.indexOf(qkey(it.policyNo)) >= 0 || ks.indexOf(qkey(it.quoteNo)) >= 0); })[0] || null;
  }
  /* Studio 3.5 (Paul 14:47): a change moment pay-out guide read from its OWN text on this computer (no key, nothing sent). The text layer of these guides DROPS the letters "ti" and ligatures ("rerement needs", "acvated",
     "projecons"), so nothing is matched on a whole word that holds them: the summary is found by "Total for all your needs" and "Pay-out date", amounts and dates are taken by pattern and position. Returns the same shape as a
     reading, or null when the text holds no summary (a scanned guide: it needs the key). The guide's second table (which cover feeds the pay-out) is not taken. */
  var CMP_MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December';
  function cmpFromText(text) {
    var t = String(text || '').replace(/[\uE000\uE001]/g, 'ti').replace(/\u00a0/g, ' '), lines = t.split(/\r?\n/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    var start = -1; for (var i = 0; i < lines.length; i++) if (/total for all your needs/i.test(lines[i])) { start = i; break; }
    if (start < 0) return null;
    var AMT = /R\s?\d{1,3}(?:[ ,]\d{3})*(?:\.\d{2})?/g, LONG = new RegExp('\\b\\d{1,2} (?:' + CMP_MONTHS + ') \\d{4}\\b'), SHORT = /\b\d{2}\/\d{2}\/\d{4}\b/;
    var num = function (a) { return +a.replace(/[R\s,]/g, ''); }, rows = [];
    for (var j = start; j < lines.length; j++) {
      var ln = lines[j], am = ln.match(AMT) || [];
      if (am.length < 2) { if (rows.length) break; continue; }
      var label = ln.slice(0, ln.indexOf(am[0])).trim(), rest = ln.slice(ln.indexOf(am[1]) + am[1].length), d = LONG.exec(rest) || SHORT.exec(rest);
      var low = label.toLowerCase(), key = /total for all/.test(low) ? 'total' : /^your r\w*ment needs?$/.test(low) || /retire|rere/.test(low) ? 'retirement' : /childcare|child care/.test(low) && !rows.some(function (r) { return r.key === 'childcare'; }) && /needs?$/.test(low) ? 'childcare' : 'child';
      rows.push({ key: key, label: key === 'total' ? 'Total for all your needs' : key === 'retirement' ? 'Your retirement needs' : label, today: num(am[0]), projected: num(am[1]), payoutDate: d ? d[0] : null });
    }
    if (!rows.length) return null;
    var after = function (re) { var m = re.exec(t); return m ? m[1] : null; };
    var cp = after(/cover proposal(?: number)?\s*[:#]?\s*(\d{6,12})/i) || after(/\bCP\s*[:#]?\s*(\d{6,12})/) || null;
    var growth = after(/grow by\s*([\d.,]+\s*%)/i), gs = /your current pay-out amount will grow by[^\n]*?anniversary/i.exec(t.replace(/\s+/g, ' '));
    /* Studio 3.5 (Paul 15:37): the retirement age, the monthly payments after the pay-out date and the guide's year-by-year tables (Date | Age next | amount), row for row as printed; a childcare section under its own heading */
    var LD = '\\d{1,2} (?:' + CMP_MONTHS + ') \\d{4}', ROW = new RegExp('^(' + LD + ')\\s+(\\d{1,3})\\s+(R\\s?\\d{1,3}(?:[ ,]\\d{3})*(?:\\.\\d{2})?)\\s*$'), ROWG = new RegExp('(' + LD + ')\\s+(\\d{1,3})\\s+(R\\s?\\d{1,3}(?:,\\d{3})*(?:\\.\\d{2})?)', 'g');
    var dk = function (x) { var m = new RegExp('^(\\d{1,2}) (' + CMP_MONTHS + ') (\\d{4})$').exec(x || ''); return m ? +m[3] * 10000 + (CMP_MONTHS.split('|').indexOf(m[2]) + 1) * 100 + +m[1] : 0; };
    var begin = (new RegExp('monthly pay-?outs will begin[\\s:]*(' + LD + ')', 'i').exec(t) || [])[1] || null, end = (new RegExp('monthly payments will end[\\s:]*(' + LD + ')', 'i').exec(t) || [])[1] || null;
    var pg = [], pm = [], pc = [], sec = null;
    lines.forEach(function (ln) {
      var m = ROW.exec(ln), all = [], g; ROWG.lastIndex = 0; while ((g = ROWG.exec(ln))) all.push(g);
      if (!m && all.length > 1) { all.forEach(function (x) { var r = { date: x[1], age: x[2], amount: num(x[3]) }; if (begin && dk(r.date) >= dk(begin)) pm.push(r); else pg.push(r); }); return; }          /* Studio 3.5.1: a layout that prints the two tables side by side */
      if (!m) { if (/^date\b/i.test(ln)) return;          // a column header row, never a section heading
        if (/child ?care/i.test(ln) && !/total for all/i.test(ln) && !/R\s?\d/.test(ln)) { sec = { title: ln.replace(/\s+/g, ' ').trim(), rows: [] }; pc.push(sec); } else if (/monthly/i.test(ln) && /pay-?out|payment/i.test(ln) && !/will (begin|end)/i.test(ln)) sec = 'monthly'; else if (/growth|before/i.test(ln) && !/grow by/i.test(ln)) sec = 'growth'; return; }
      var r = { date: m[1], age: m[2], amount: num(m[3]) };
      if (sec && typeof sec === 'object') sec.rows.push(r); else if (sec === 'monthly' || (begin && dk(r.date) >= dk(begin))) pm.push(r); else pg.push(r);
    });
    pc = pc.filter(function (c) { return c.rows.length; });
    var ra = after(/re\w*ment age[\s:]*(\d{2,3})\b/i), inc = after(/yearly pay-?out increase[\s:]*([\d.,]+\s*%)/i);
    return { number: cp, policyNo: null, retirementAge: ra, monthlyBegin: begin, monthlyEnd: end, monthlyIncrease: inc ? inc.replace(/\s+/g, '') : null, firstMonthly: pm.length ? pm[0].amount : null, projGrowth: pg, projMonthly: pm, projChild: pc,
      generated: after(/generated[\s:]*(\d{2}\/\d{2}\/\d{4})/i), asAt: after(/as at[\s:]*(\d{2}\/\d{2}\/\d{4})/i), activationText: after(/pay-out will be[\s:]*[a-z]*[\s:]*(\d{2}\/\d{2}\/\d{4})/i), activationDate: after(/pay-out will be[\s:]*[a-z]*[\s:]*(\d{2}\/\d{2}\/\d{4})/i),          /* Studio 3.5.1: a label may end in a colon and run over two lines ("will be" / "acvated:") */
      growth: growth ? growth.replace(/\s+/g, '') : null, growthText: gs ? gs[0] : null, rows: rows };
  }
  function projRows(a) { return (Array.isArray(a) ? a : []).map(function (r) { return { date: s(r && r.date) || '', age: s(r && r.age) || '', amount: n(r && r.amount) }; }).filter(function (r) { return r.date && calc.isNum(r.amount); }); }
  /* Studio 3.5.1 (Paul 16:32, corrected 16:35): the cover proposal a current BrightRock policy was issued from, when the schedule does not print it: the newest ACCEPTED or SIGNED BrightRock quote of THAT policy's folder that the policy
     already shows. A quote filed under Servicing (or named Serv) is a servicing change: it counts only once a policy schedule dated on or after it is on file (the date a guide prints decides nothing). A quote dated by its year folder only
     counts as dated 31 December of that year. files: [{ name, rel: [folder names] }]. Returns { number, file } or null. */
  function issuedFrom(it, files) {
    if (!it || !/bright/i.test(String(it.insurer || ''))) return null;
    var pno = String(it.policyNo || '').replace(/\D/g, ''), sd = schema.parseDMY((it.src && it.src.docDate) || it.scheduleDate || ''), sk = sd ? sd.y * 10000 + sd.m * 100 + sd.d : 0;
    var best = null;
    (files || []).forEach(function (f) {
      var name = String(f && f.name || ''), path = ((f && f.rel) || []).join(' \\ ');
      if (!/accepted|signed/i.test(name + ' ' + path) || /cmpo|change[ _-]?moment|consent|letter|roa\b/i.test(name)) return;
      if (pno && path.replace(/\D+/g, ' ').split(' ').indexOf(pno) < 0) return;                                            // only the folder of THIS policy
      var nums = (withoutClient(name).match(/\d{6,12}/g) || []).filter(function (n) { return n !== pno; }); if (!nums.length) return;
      var c = classify(name) || {}, d = schema.parseDMY(c.date || ''), ym = /(?:^| )(20\d\d)(?: |$)/.exec(path.replace(/[^\w]+/g, ' ')), k = d ? d.y * 10000 + d.m * 100 + d.d : ym ? +ym[1] * 10000 + 1231 : 0;
      var serv = /servic/i.test(path) || /\bserv/i.test(name);
      if (serv && !(sk && k && k <= sk)) return;                                                                            // a servicing change the policy does not show yet
      if (!best || k > best.k) best = { number: nums[0], file: name, k: k };
    });
    return best ? { number: best.number, file: best.file } : null;
  }
  function cmpStatusOf(x, data) { var v = String((data && data.cmpStatus) || '').toLowerCase().trim(); if (v === 'has' || v === 'none') { x.cmpStatus = v; x.cmpReason = v === 'none' ? (s(data.cmpReason) || null) : null; } else if (v) { x.cmpStatus = 'not stated'; x.cmpReason = null; } }
  function findGuideOwner(state, num) { return findQuoteByNumber(state, num) || findPolicyByNumber(state, [num]); }
  function applyCmp(state, data, file, owner) {
    var q = owner || findQuoteByNumber(state, data.number) || findPolicyByNumber(state, [data.number, data.policyNo]); if (!q) return null;          /* Studio 3.5.1: the Add guide button gives the quote or policy (its CP number was checked first) */
    var rows = (data.rows || []).map(function (r) { return { key: ['total', 'retirement', 'childcare', 'child'].indexOf(r.key) >= 0 ? r.key : 'total', name: s(r.name) || undefined, sname: s(r.sname) || undefined, today: n(r.today), projected: n(r.projected), payoutDate: dmy(r.payoutDate), label: s(r.label) || undefined, payoutText: s(r.payoutDate) || undefined }; });          /* Studio 3.3 (item 4): the row's own wording and its pay-out date exactly as printed (a row with none keeps none) */
    q.cmp = { number: s(data.number) || q.number, activationDate: dmy(data.activationDate), activationText: s(data.activationText) || undefined, asAt: s(data.asAt) || undefined, generated: s(data.generated) || undefined, growthText: s(data.growthText) || undefined, retirementAge: s(data.retirementAge) || undefined, monthlyBegin: s(data.monthlyBegin) || undefined, monthlyEnd: s(data.monthlyEnd) || undefined, monthlyIncrease: s(data.monthlyIncrease) || undefined, firstMonthly: calc.isNum(n(data.firstMonthly)) ? n(data.firstMonthly) : undefined,
      projGrowth: projRows(data.projGrowth), projMonthly: projRows(data.projMonthly), projChild: (Array.isArray(data.projChild) ? data.projChild : []).map(function (c) { return { title: s(c && c.title) || 'Childcare', rows: projRows(c && c.rows) }; }).filter(function (c) { return c.rows.length; }), growth: s(data.growth) || undefined, reason: s(data.reason), rows: rows, st: 'verify', by: 'page', src: srcOf('cmp', file) };
    return q;
  }

  /* A proposed investment (block 9). A row from the Fact Find (the same provider, and the same type when the document says one) that no document has filled yet is filled in; otherwise a new row is added.
     Returns { item, matched }. Nothing is checked here: everything is amber. */
  function applyProposed(state, data, file) {
    data = data || {}; var src = srcOf('proposal', file), items = state.blocks.proposed.items, who = calc.norm(s(data.provider) || '');
    var type = null; schema.PROPOSED_TYPES.forEach(function (t) { if (calc.norm(t) === calc.norm(s(data.type) || '')) type = t; });
    var hit = items.filter(function (i) {
      var m = calc.norm(i.provider || ''); return !i.removed && (i.st === 'ff' || i.st === 'empty') && who && m && (m.indexOf(who) >= 0 || who.indexOf(m) >= 0) && (!type || i.type === type);
    })[0] || null;
    if (!hit) { var fk = calc.norm(String(file || '').replace(/^.*[\\\/]/, '').replace(/\.[a-z0-9]{2,5}$/i, '')), qn = String(s(data.number) || '').replace(/\D/g, '');          /* Studio 3.10.24 (item 6): the same document loaded again replaces its copy, never adds one */
      hit = items.filter(function (i) { return !i.removed && ((fk && i.src && calc.norm(String(i.src.file || '').replace(/^.*[\\\/]/, '').replace(/\.[a-z0-9]{2,5}$/i, '')) === fk) || (qn && String(i.quote || '').replace(/\D/g, '') === qn && who && calc.norm(calc.tradeName(i.provider || '')) === calc.norm(calc.tradeName(s(data.provider) || '')))); }).pop() || null; }
    var it = hit || store.newProposed();
    if (type) it.type = type; if (s(data.provider)) it.provider = s(data.provider); if (s(data.number)) it.quote = s(data.number);
    if (dmy(data.date)) it.date = dmy(data.date);          // Studio 3.0 (spec 11): the quote's date decides whether it is this review's (an earlier year's investment quote is History)
    ['lump', 'monthly', 'boostPct', 'netInvested', 'aci'].forEach(function (k) { if (data[k] !== undefined && data[k] !== null) it[k] = n(data[k]); });
    if (['lump', 'monthly', 'both', 'transfer'].indexOf(data.contribution) >= 0) it.contribution = data.contribution;
    else if (calc.isNum(it.lump) && calc.isNum(it.monthly) && it.lump && it.monthly) it.contribution = 'both'; else if (calc.isNum(it.lump) && it.lump) it.contribution = 'lump'; else if (calc.isNum(it.monthly) && it.monthly) it.contribution = 'monthly';
    it.st = 'verify'; it.by = 'page'; it.src = src; if (!hit) items.push(it);
    return { item: it, matched: !!hit };
  }
  /* A goal analysis report (block 10): the RGAR or the EGAR row (made when it is not there) gets the report's figures. Returns { item, wasRequested }. */
  function applyGoal(state, data, file) {
    data = data || {}; var src = srcOf('goal', file), kind = /egar|education/i.test(String(data.kind || '')) ? 'egar' : 'rgar', items = state.blocks.goals.items;
    var it = items.filter(function (g) { return g.kind === kind && !g.removed; })[0], was = it ? !!it.requested : false;
    if (!it) { it = { id: 'goal-' + kind, kind: kind, requested: true, note: '', currentValuePm: null, futureValuePm: null, aci: null, premium: null, st: 'empty', src: null, by: 'page', removed: false }; items.push(it); }
    ['currentValuePm', 'futureValuePm', 'aci', 'premium'].forEach(function (k) { if (data[k] !== undefined && data[k] !== null) it[k] = n(data[k]); });
    it.requested = true; if (s(data.note)) it.note = s(data.note); else if (!was) it.note = '';
    var gd = dmy(data.date) || ((classify(file) || {}).date ? dmy(classify(file).date) : '');          /* Studio 3.10 (item 12): the date the report was DONE (the report's own, else its file name's), never the load date */
    if (gd) it.date = gd; else delete it.date;
    it.st = 'verify'; it.by = 'page'; it.src = src; return { item: it, wasRequested: was };
  }
  /* ---------- counter offers (round 1.2) ---------- */
  /* Round 1.3 (24 November, from the Fix Skills chat's test on a real BrightRock letter; the page itself has not been seen to meet either fault, these are safety nets). BrightRock's PDF font draws the two letters "ti" as the private
     characters U+E000 and U+E001 (the text of those PDFs reads "underwri?ng"): a reading of a BrightRock document that copies them is put right. Only BrightRock's: another insurer's font may use these code points for something else. */
  function glyphs(v) {
    if (typeof v === 'string') return v.replace(/[\uE000\uE001]/g, 'ti');
    if (Array.isArray(v)) { for (var i = 0; i < v.length; i++) v[i] = glyphs(v[i]); return v; }
    if (v && typeof v === 'object') { Object.keys(v).forEach(function (k) { v[k] = glyphs(v[k]); }); return v; }
    return v;
  }
  function counterRole(fileName) {
    var raw = String(fileName == null ? '' : fileName), low = raw.replace(/\.[A-Za-z0-9]{2,5}$/, '').toLowerCase(), numbers = (raw.match(/\d{6,12}/g) || []);
    var role = /consent to release|confidential information/.test(low) ? 'consent' : /(^|[ _\-(])signed\s*\)?$/.test(low) ? 'signed' : /(^|[ _(-])(br[ _-]*)?reduced[ _-]*col([ _-]*(quote|proposal))?\b/.test(low) ? 'reduced' : (/cover terms|counter[ _-]?offer|offer letter|terms letter|underwriting terms/.test(low) || /(^|[ _(-])br ?col(?![ _-]*(quote|proposal))\b/.test(low)) ? 'letter' : /cover proposal|proposal|quote/.test(low) ? 'quote' : 'other';
    return { role: role, numbers: numbers };
  }
  /* Studio 3.10.21 (items 1, 2; Paul's word): the counter offers of a Load, worked out from the Counter Offer Letter files (folders.counterOfferDocuments: the newest year only). Each letter ("BR COL - <origCP> <revisedCP> - (...)")
     belongs to the quote whose CP it names; when it names none on file (BrightRock re-issued the CP at application), to the accepted (else pending) SERVICING quote on the policy of the folder it lies in (the policy folder's
     number, folders.parsePolicyFolder; o.policyOf(rel)), and the tie is said (amber check "Counter offer CP <orig> not on file; ..."). The counter offer quote is the file of the letter's revised CP. A new business quote is
     matched by its CP as before. Returns { plans: [{ root, files, letter, tie }], notes: [...] }; a letter with no quote it can belong to is a note, never loaded. */
  function counterPlan(state, files, o) {
    o = o || {}; files = [].concat(files || []);
    var policyOf = o.policyOf || function (rel) { var m = /(\d{5,})/.exec(String((rel || [])[0] || '')); return m ? m[1] : ''; };
    var roots = calc.mainQuotes(state).filter(function (q) { return !q.removed && !q.counterOf; }), plans = [], notes = [], used = {};
    var role = function (f) { return counterRole(f.name); };
    files.forEach(function (f) {
      var c = role(f); if (c.role !== 'letter') return;          /* Studio 3.10.28 (fault 2, WR Skills Fixes 1): a signed copy or a consent form never makes a counter offer (a signed copy is only noticed) */
      if (c.role === 'signed' && files.some(function (g) { return g !== f && role(g).role === 'letter' && String(g.name).toLowerCase().replace(/[ _-]*signed\s*(\.[a-z0-9]+)?$/i, '') === String(f.name).toLowerCase().replace(/[ _-]*signed\s*(\.[a-z0-9]+)?$/i, '').replace(/\.[a-z0-9]+$/, ''); })) return;          // a signed copy beside its letter is only noticed
      var nums = c.numbers.map(qkey), orig = nums[0] || '', revised = nums.length > 1 ? nums[nums.length - 1] : '', dir = (f.rel || []).join(' \\ ');
      var fk = calc.fileDateKey(f.name, f.rel), start = calc.reviewStart(state);
      if (fk && start && fk < start) { notes.push({ msg: f.name + ' (' + dir + '): dated before this review, so it belongs to the policy\u2019s start (history): not tied to a quote of this review.', warn: false }); return; }          /* Studio 3.10.25 (item 5) */
      var root = roots.filter(function (q) { var k = qkey(q.number); return k && nums.slice(0, nums.length > 1 ? nums.length - 1 : 1).indexOf(k) >= 0; })[0] || null, tie = null;
      if (!root && !(revised && fk && (!start || fk >= start))) { notes.push({ msg: f.name + ' (' + dir + '): no quote on file has CP ' + (nums.join(' or ') || '?') + (revised ? ', and nothing dates it to this review' : '') + ', so it belongs to an earlier review (history): not loaded.', warn: false }); return; }          /* Studio 3.10.28 (fault 2): only a letter of THIS review (its year folder or its own date) that names a revised CP may be tied to the policy's servicing quote (BrightRock re-issued the CP, rule 39); any other letter belongs only to the quote whose CP it names */
      if (!root) {
        var pn = qkey(policyOf(f.rel || [])), sv = pn ? roots.filter(function (q) { if (!calc.isServicing(q) || calc.dead(q)) return false; var pol = calc.servicingPolicy(state, q), k = qkey((pol && pol.policyNo) || (q.onPolicy && q.onPolicy.number)); return k && k === pn; }) : [];
        root = sv.filter(calc.accepted)[0] || sv[0] || null;
        if (root) tie = { orig: orig, cp: s(root.number), policyNo: pn };
      }
      if (!root) { notes.push({ msg: f.name + ' (' + dir + '): no quote on file has CP ' + (orig || '?') + ', and no servicing quote is on the policy of its folder: not loaded.', warn: true }); return; }
      var quote = revised ? files.filter(function (g) { return role(g).role === 'quote' && role(g).numbers.map(qkey).indexOf(revised) >= 0; })[0] || null : null;
      var key = root.id + '|' + (revised || f.name); if (used[key]) return; used[key] = 1;
      var red = files.filter(function (g) { return role(g).role === 'reduced' && (g.rel || []).join('\\') === (f.rel || []).join('\\'); });          /* Studio 3.10.29 (item 3): a Reduced COL quote in the same Counter Offer Letter folder joins this chain (the newest letter of the folder takes it) */
      plans.forEach(function (x) { if ((x.letter.rel || []).join('\\') === (f.rel || []).join('\\')) { x.files = x.files.filter(function (g) { return red.indexOf(g) < 0; }); x.reduced = []; } });
      plans.push({ root: root, files: [f].concat(quote ? [quote] : [], red), letter: f, quote: quote, reduced: red, tie: tie });
    });
    files.forEach(function (g) { if (role(g).role === 'reduced' && !plans.some(function (x) { return (x.reduced || []).indexOf(g) >= 0; })) notes.push({ msg: g.name + ' (' + (g.rel || []).join(' \\ ') + '): a reduced counter offer quote with no counter offer letter of this review beside it: not loaded.', warn: true }); });          /* Studio 3.10.29 */
    return { plans: plans, notes: notes };
  }
  /* The counter offer a letter belongs to: the one of this quote chain with the revised number, else a new one with no lines yet. */
  function counterFor(state, root, number, file) {
    var all = calc.counterOffers(state, root), key = qkey(number); if (key && key === qkey(root.number)) key = '';          // a revised number that is the original's is no number: it must never make a copy of the original
    var have = key ? all.filter(function (c) { return qkey(c.number) === key; })[0] || (file ? all.filter(function (c) { return c.offer && c.offer.letter === file; })[0] : null) || null : (file ? all.filter(function (c) { return c.offer && c.offer.letter === file; })[0] || (all.filter(function (c) { return !qkey(c.number); }).length === 1 ? all.filter(function (c) { return !qkey(c.number); })[0] : null) : null);          // a letter with no number belongs to the counter offer that holds this file, else to the only one with no number
    return have || store.addCounterOffer(state, 'blocks.' + schema.blockOfQuote[root.kind] + '.quotes.' + state.blocks[schema.blockOfQuote[root.kind]].quotes.indexOf(root), { number: key ? s(number) : '' });
  }
  function sameRow(a, b, kind) { return kind === 'loadings' ? a.need === b.need && a.column === b.column : s(a.no) && s(b.no) ? calc.norm(a.no) === calc.norm(b.no) : calc.norm(a.what) === calc.norm(b.what); }
  /* A counter offer letter, read: the terms (loadings by need group and column group, exclusions as the insurer numbers them) go into the counter offer's terms, amber until the adviser has checked them; the premiums, dates and the file go into
     its `offer`. A row the adviser has checked is never replaced by a second reading. root: the quote the client accepted. Returns { quote, loadings, exclusions }. */
  function applyCounterLetter(state, root, data, file, o) {
    o = o || {}; data = data || {};
    if (/bright/i.test(s(root && root.insurer) || s(o.insurer) || '')) glyphs(data);
    var src = function (page) { var x = srcOf('counteroffer', file); x.page = calc.isNum(n(page)) ? n(page) : null; return x; };
    var c = counterFor(state, root, data.revisedNumber || o.number, String(file || '')), off = c.offer = c.offer && typeof c.offer === 'object' ? c.offer : {};
    off.letter = String(file || ''); off.originalNumber = s(data.originalNumber) || off.originalNumber || null; off.revisedNumber = s(data.revisedNumber) || off.revisedNumber || null;
    if (!off.originalNumber || !off.revisedNumber) { var crn = counterRole(String(file || '').replace(/^.*[\\\/]/, '')); if (crn.role === 'letter' && crn.numbers.length > 1) { off.originalNumber = off.originalNumber || crn.numbers[0]; off.revisedNumber = off.revisedNumber || crn.numbers[crn.numbers.length - 1]; } }          // Studio 3.10.21: 'BR COL - <original CP> <revised CP> - (...)' names both numbers
    if (data.origPremium !== undefined) off.origPremium = n(data.origPremium); if (data.revPremium !== undefined) off.revPremium = n(data.revPremium);
    off.expires = dmy(data.expires) || off.expires || null; off.notes = s(data.notes) || off.notes || null; off.readAt = today();
    if (o.signed) off.signed = String(o.signed);
    if (!s(c.number) && s(data.revisedNumber) && qkey(data.revisedNumber) !== qkey(root.number)) c.number = s(data.revisedNumber);
    off.startDate = dmy(data.startDate) || off.startDate || null;                                          // the date the letter proposes: the start date of the policy is typed when the insurer has issued it
    if (!calc.isNum(c.premium) && calc.isNum(off.revPremium)) { /* the counter offer quote prints the loaded premium; until it is read the letter's revised premium is shown (calc.counterPremium) */ }
    var t = c.terms = c.terms && typeof c.terms === 'object' ? c.terms : { loadings: [], exclusions: [] };
    var made = { loadings: 0, exclusions: 0, updated: 0 }, cells = Array.isArray(data.cells) ? data.cells : [];          // a second reading works IN PLACE: a row is found again by its need and column (loading) or its number (exclusion); an amber row gets the new figures and keeps what was typed in it, a checked row is never touched, nothing is dropped
    cells.forEach(function (cell) {
      if (!cell || !schema.needGroupById[cell.need] || !schema.columnGroupById[cell.column]) return;
      var pct = n(cell.loading); if (!calc.isNum(pct) || !(pct > 0)) return;
      var row = { benefit: schema.cellOf(cell.need, cell.column).benefit, pct: pct, kind: null, reason: '', need: cell.need, column: cell.column, st: 'confirmed', by: 'page', match: 'document', src: src(data.termsPage) };
      var have = t.loadings.filter(function (x) { return x && x.need === row.need && x.column === row.column; })[0];
      if (!have) { t.loadings.push(row); made.loadings++; }
      else if (docOwned(have) && have.pct !== pct) { have.pct = pct; have.src = row.src; docConfirm(have); made.updated++; }
    });
    (Array.isArray(data.exclusions) ? data.exclusions : []).forEach(function (e) {
      if (!e || (!s(e.no) && !s(e.what))) return;
      var no = s(e.no), applies = [];
      cells.forEach(function (cell) { if (cell && schema.needGroupById[cell.need] && schema.columnGroupById[cell.column] && Array.isArray(cell.exclusions) && no && cell.exclusions.some(function (x) { return calc.norm(x) === calc.norm(no); })) applies.push({ need: cell.need, column: cell.column }); });
      var row = { no: no, benefit: schema.cellsBenefit(applies), what: calc.ownNumberOut(s(e.what), no) || '', why: s(e.type) || '', applies: applies, st: 'confirmed', by: 'page', match: 'document', src: src(e.page || data.exclusionsPage), page: calc.isNum(n(e.page)) ? n(e.page) : null };
      var hv = t.exclusions.filter(function (x) { return sameRow(x, row, 'exclusions'); })[0];
      if (!hv) { t.exclusions.push(row); made.exclusions++; }
      else if (docOwned(hv)) { docConfirm(hv); var was = JSON.stringify([hv.applies, hv.benefit, hv.page]); hv.applies = applies; hv.benefit = row.benefit; hv.page = row.page; hv.src = row.src; if (row.what && hv.by !== 'person') hv.what = row.what; if (JSON.stringify([hv.applies, hv.benefit, hv.page]) !== was) made.updated++; }          // an amber row nobody has typed in takes the cleaned wording (a row of an earlier reading had the number in it); what a person typed stays
    });
    c.st = c.st === 'empty' ? 'verify' : c.st; c.by = 'page'; if (!c.src) c.src = src(null);
    if (!calc.activeLines(c).length && c.st === 'verify' && (t.loadings.length || t.exclusions.length) && !calc.termsToCheck(c)) docConfirm(c);          // Studio 3.10.56 (rule 52): a counter offer known only from its letter is checked with its terms
    calc.alignPremiums(state);
    return { quote: c, loadings: made.loadings, exclusions: made.exclusions, updated: made.updated };
  }
  /* Studio 3.10.56 (rule 52, Paul 16/12 20:43: 'If it's in the email then it is confirmed and must be added to the pdf and presentation'): a loading, an exclusion or a reason read from the INSURER'S OWN document (its counter offer
     letter, a schedule's or a quote's Underwriting terms page, the underwriter's e-mail) is checked by the page from the document (st 'confirmed', by 'page', match 'document': the marks the Studio already uses, no new key); it prints and
     is presented at once. What Paul typed or ticked (by 'person') is never changed; a newer reading of an insurer document may replace one the page confirmed. */
  var docConfirm = calc.docConfirm, docOwned = calc.docOwned, insurerMail = calc.insurerMail;
  /* the reason as the e-mail gives it: checked by the document when the e-mail is the insurer's, else amber until Paul ticks it */
  function mailReason(text, kind, src, data, o) { var r = { text: text, kind: kind, src: src, st: 'verify', by: (o && o.by) || 'page' }; return insurerMail(data, o) ? docConfirm(r) : r; }
  /* The underwriter's e-mail, read (round 1.3, contract revision o): ONE reason for the loadings goes into the counter offer's terms.reason with where it came from (the e-mail's subject, sender and date, and the file), amber until the adviser ticks Terms
     checked. The e-mail must name this counter offer's chain (a CP number of the counter offer, the original or the revised proposal) when it names any number; one that names only other quotes fills nothing. A reason a person typed or checked is never
     replaced. o.quote: the counter offer the e-mail was added to. Returns { set, kept, mismatch: [numbers], noReason, noQuote }. */
  function applyUwEmail(state, data, file, o) {
    o = o || {}; data = data || {};
    var res = { set: false, kept: false, mismatch: null, noReason: false, noQuote: false }, c = o.quote && o.quote.counterOf ? o.quote : null;
    var dq = !c && o.quote && calc.declined(o.quote) ? o.quote : null;          // Studio 3.10.3 (item 4c): a quote the insurer declined takes the reason for the decline (uwReason), with the same reader and source
    if (dq) {
      var dr = s(data.reason); if (!dr) { res.noReason = true; return res; }
      var dn = (Array.isArray(data.numbers) ? data.numbers : []).map(qkey).filter(Boolean);
      if (dn.length && dn.indexOf(qkey(dq.number)) < 0) { res.mismatch = dn; return res; }
      var dc = dq.uwReason; if (dc && typeof dc === 'object' && s(dc.text) && (dc.by === 'person' || dc.st === 'confirmed')) { res.kept = true; return res; }
      var dsrc = srcOf('uwemail', file); dsrc.date = dmy(data.date) || null; dsrc.subject = s(data.subject); dsrc.sender = s(data.from);
      dq.uwReason = { text: dr, src: dsrc, st: 'verify', by: o.by || 'page' }; res.set = true; return res;
    }
    if (!c) { res.noQuote = true; return res; }
    var reason = s(data.reason); if (!reason) { res.noReason = true; return res; }
    var nums = (Array.isArray(data.numbers) ? data.numbers : []).map(qkey).filter(Boolean);
    if (nums.length) {
      var root = calc.parentOf(state, c), off = c.offer || {}, mine = [c.number, root && root.number, off.revisedNumber, off.originalNumber].map(qkey).filter(Boolean);
      if (!nums.some(function (x) { return mine.indexOf(x) >= 0; })) { res.mismatch = nums; return res; }
    }
    var t = c.terms = c.terms && typeof c.terms === 'object' ? c.terms : { loadings: [], exclusions: [] }, cur = t.reason;
    if (cur && typeof cur === 'object' && s(cur.text) && (cur.by === 'person' || (cur.st === 'confirmed' && cur.match !== 'document'))) { res.kept = true; return res; }
    var src = srcOf('uwemail', file); src.date = dmy(data.date) || null; src.subject = s(data.subject); src.sender = s(data.from);
    t.reason = mailReason(reason, schema.loadingKindLabel[data.kind] ? data.kind : null, src, data, { local: o.local, text: o.text, numbered: nums.length > 0, by: 'page' }); res.confirmed = t.reason.st === 'confirmed';
    res.set = true; return res;
  }
  /* The underwriters' reply read WITHOUT Claude when it has the wording of a real BrightRock reply (the Fix Skills chat, 25 November, from real replies in Paul's Outlook): the reasons are ONE paragraph that starts "Our decision is based on the
     information we received -" and ends before "Here's a summary of the terms we offered"; the subject carries both Cover Proposal numbers (nothing else); the headers give the subject, sender and date. The text never leaves this computer.
     Returns { reason, subject, from, date, numbers, kind } or null when the reply has no such paragraph (an older reply says "Unfortunately the original terms we have offered will..." and gives no reason). */
  var MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function mailDate(v) {
    var t = String(v || ''), a = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t); if (a) return two(+a[1]) + '/' + two(+a[2]) + '/' + a[3];
    var b = /(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})/.exec(t); return b && MONTHS[b[2].toLowerCase()] ? two(+b[1]) + '/' + two(MONTHS[b[2].toLowerCase()]) + '/' + b[3] : null;
  }
  function uwReasonLocal(text, rawText) {
    var texts = [text, rawText].map(function (x) { return String(x == null ? '' : x).replace(/\r/g, ''); }).filter(Boolean), reason = '', i;
    for (i = 0; i < texts.length && !reason; i++) {                                                            // the readable text first, then the text as it came (a pasted Outlook reply has its quoted headers lower down and the readable text would take its first paragraph for headers)
      var m = /our decision is based on the information we received\s*[-–—:]?\s*([\s\S]*?)(?=\n[ \t]*\n|here\S{0,8}s\s+a summary|a summary of the terms|$)/i.exec(texts[i]);
      reason = m ? m[1].replace(/\s+/g, ' ').trim() : '';
    }
    if (!reason || reason.length > 600) return null;                                                           // nothing, or a run-on that swallowed the grid and the thread: not a reason
    var head = function (h) { var re = new RegExp('^' + h + ':[ \\t]*(.*)$', 'gim'), x, j; for (j = 0; j < texts.length; j++) { re.lastIndex = 0; while ((x = re.exec(texts[j]))) { var v = x[1].trim(); if (v) return v; } } return ''; };
    var nums = [], re2 = /cover proposal:?\s*((?:\d{6,12}[\s,]*)+)/gi, k; texts.forEach(function (t) { re2.lastIndex = 0; while ((k = re2.exec(t))) (k[1].match(/\d{6,12}/g) || []).forEach(function (n) { if (nums.indexOf(n) < 0) nums.push(n); }); });
    return { reason: reason, subject: head('subject') || null, from: head('from') || null, date: mailDate(head('date') || head('sent')), numbers: nums, kind: null };
  }
  /* ---------- Studio 3.10.41 (the Fix Skills chat, Paul's GO 14/12 15:08): the Load HUNTS for the reason of every loading or exclusion ----------
     The files: e-mails saved in a policy folder (folders.reasonDocuments: its Counter Offer Letter folder, every year, newest first; its Comparative Quotes folders; any .eml / .msg / .txt, or a PDF named as an underwriting e-mail).
     A file is worth reading when its name or path says underwriting, loading, counter offer, reason or e-mail, or it carries a CP number, or it sits in a Counter Offer Letter / Comparative Quotes folder. */
  function reasonFileWanted(name, rel) {
    var n = String(name || ''), path = (rel || []).join(' \\ '), ext = (/\.([a-z0-9]+)$/i.exec(n) || [])[1] || '';
    ext = ext.toLowerCase(); var words = /underwrit|loading|counter[\s_-]*offer|reason|e-?mail|\bmail\b/i;
    if (ext === 'eml' || ext === 'msg' || ext === 'txt') return words.test(n) || /\d{6,12}/.test(withoutClient(n)) || /counter offer letter|comparative quotes/i.test(path);
    if (ext === 'pdf') return /underwrit|loading|reason|e-?mail/i.test(n) && !/\bCOL\b|cover terms|revised cover proposal|consent|schedule|cmpo|quote/i.test(n);
    return false;
  }
  /* The numbers an e-mail names for matching: those in its file name (the client's bracket left out), its subject, after "Cover Proposal" and after "CP" / "policy number". Digits only, 6 to 12 long. */
  function reasonMailNumbers(name, text, data) {
    var out = [], add = function (v) { v = String(v == null ? '' : v).replace(/\D/g, ''); if (v.length >= 6 && v.length <= 12 && out.indexOf(v) < 0) out.push(v); };
    (withoutClient(String(name || '')).replace(/\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4}/g, ' ').match(/\d{6,12}/g) || []).forEach(add);
    var t = String(text || ''), m, re;
    var subj = /^subject:[ \t]*(.*)$/im.exec(t); if (subj) (subj[1].match(/\d{6,12}/g) || []).forEach(add);
    re = /cover proposal:?\s*((?:\d{6,12}[\s,]*)+)/gi; while ((m = re.exec(t))) (m[1].match(/\d{6,12}/g) || []).forEach(add);
    re = /\b(?:CP|policy(?:\s+(?:number|no\.?))?)\s*[:#]?\s*(\d{6,12})\b/gi; while ((m = re.exec(t))) add(m[1]);
    ((data && data.numbers) || []).forEach(add);
    return out;
  }
  /* Which targets (calc.reasonTargets) an e-mail is about. It names numbers: the targets that share one (an e-mail naming only other numbers is about nothing here). It names none: only a POLICY whose own folder holds it, and only
     when its name says underwriting, loading or reason. mail: { name, rel: [folder names], numbers }. policyOf(rel): the policy number of a folder path. */
  function reasonMatch(targets, mail, policyOf) {
    var nums = (mail && mail.numbers) || [];
    if (nums.length) return targets.filter(function (t) { return t.keys.some(function (k) { return nums.indexOf(k) >= 0; }); });
    if (!/underwrit|loading|reason/i.test(String(mail && mail.name || ''))) return [];
    var pno = String((policyOf ? policyOf(mail.rel || []) : '') || '').replace(/\D/g, ''); if (!pno) return [];
    return targets.filter(function (t) { return t.kind === 'policy' && t.policyNo === pno; });
  }
  /* The reason read from an e-mail goes into a policy's or a quote's terms.reason, with where it came from; amber until Paul ticks it. A reason he typed or ticked is never replaced; the same text again changes nothing.
     Returns 'set' | 'same' | 'kept' | 'none'. */
  function applyReason(item, data, file, o) {
    o = o || {}; data = data || {}; var reason = s(data.reason); if (!item || !reason) return 'none';
    var t = item.terms = item.terms && typeof item.terms === 'object' ? item.terms : { loadings: [], exclusions: [] }, cur = t.reason;
    if (cur && typeof cur === 'object' && s(cur.text) && (cur.by === 'person' || (cur.st === 'confirmed' && cur.match !== 'document'))) return 'kept';          // Studio 3.10.56: only what Paul typed or ticked is kept; a reason the page confirmed from a document may be read again
    var want = insurerMail(data, o) ? 'confirmed' : 'verify';
    if (cur && typeof cur === 'object' && s(cur.text) === reason && cur.src && cur.src.file === String(file || '') && cur.st === want) return 'same';
    var src = srcOf('uwemail', file); src.date = dmy(data.date) || mailDate(data.date) || null; src.subject = s(data.subject); src.sender = s(data.from);
    t.reason = mailReason(reason, schema.loadingKindLabel[data.kind] ? data.kind : null, src, data, o);
    return 'set';
  }
  /* A counter offer quote that has just been read printed its own premium: it is kept in offer.quotePremium (the quote's figure is the one used; premiumWarning names the letter's when it differs, Studio 3.10.49 item 1). */
  function notePrinted(c) { if (c && c.counterOf && c.offer && typeof c.offer === 'object' && calc.isNum(c.premium)) c.offer.quotePremium = c.premium; }
  /* What was read has nothing in it (a document that is not the kind said, a scan that could not be read): the caller says so and only records the document. */
  /* Studio 3.5 (Paul 14:47): a figure the schedule or the quote does not print (a debt's monthly instalment, the death-related income portion) is taken, read only, from the client's NEWEST overview and nothing else
     after the current Fact Find (check.fillInstalments) and before the client's NEWEST old Fact Find (Paul 14:57: three sources in that order, never an older one behind either): from the overview's block of that overview that matches the item (the policy block for a policy, the FNA block for an FNA, the quote block for a quote, by its number); one figure,
     never candidates. Not there: the cell stays empty and reads No information available. ONE source is kept (`oldsrc`: file and date), named only in the Checks panel; the tables carry no reference text. A typed
     or printed figure is never touched. */
  var OLD_KEYS = { debt: ['life.monthly', 'lsd.monthly'], death: ['life.monthly'] };
  var oldRank = calc.oldRank;
  function oldDkey(d) { var x = schema.parseDMY(d || ''); return x ? x.y * 10000 + x.m * 100 + x.d : 0; }
  var isFF = function (f) { return /fact ?find/i.test(String(f || '')); };
  /* Studio 3.5.4 (item 4, Paul 08:51): an income portion (or a debt's instalment) of R0 beside a lump sum above 0 is not a figure the document gave: it is missing (the servicing quote printed the lump sum and R0). */
  function zeroMissing(l, key) { if (l && l.type === 'debt') return false;          /* Studio 3.10.4 (Paul 08/12 17:18): a quote's R0 on a debt is NO instalment cover in that quote, never a missing figure */
    var p = key.split('.'), c = l[p[0]]; return p[1] === 'monthly' && c && typeof c === 'object' && c.monthly === 0 && calc.isNum(c.lump) && c.lump > 0 && !(l.oldsrc && l.oldsrc[key]); }
  function oldMissing(l, key, d, file, quote) {
    var p = key.split('.'), c = l[p[0]], v = c && typeof c === 'object' ? c[p[1]] : null;
    if (v === null || v === undefined || v === '' || v === 'Not found' || v === calc.NO_INFO) return true;
    if (quote !== false && l.via && typeof l.via[key] === 'string' && (/^from (policy |the FNA )/.test(l.via[key]) || calc.DEATH_BORROW.test(l.via[key]))) return true;          /* Studio 3.10.37 (5): the FNA of the same review's figure is a stand-in too: the classic overview's block of the quote's own CP comes first */          /* Studio 3.10.24 (item 3): the policy's death-related income portion is only a stand-in: the quote's own figure from the newest overview comes first */
    { var s0 = l.oldsrc && l.oldsrc[key]; if (s0 && s0.file && s0.kind !== 'factfind-json' && !isFF(s0.file) && !isFF(file) && oldDkey(d) <= oldDkey(s0.date)) return false; }          /* Studio 3.10.16 (item 1, rule A9): a figure a NEWER classic overview gave stays, its R0 included: an older overview never fills it */
    if (quote !== false && zeroMissing(l, key)) return true;          /* Studio 3.5.4 (item 4); Studio 3.8.1: a QUOTE's R0 only (a current policy's R0 is N/A: it does not have one) */
    var src = l.oldsrc && l.oldsrc[key]; if (!src) return false;          // printed on the document or typed: never replaced
    /* Studio 3.8 (Paul, item 6): the order is (a) the BrightRock e-mail for that quote (never in oldsrc: never replaced here), (b) the newest overview's block with the SAME number, (c) the current Fact Find, (d) the older Fact Find */
    if (!isFF(file)) return src.kind === 'factfind-json' || isFF(src.file) || oldDkey(d) > oldDkey(src.date);          // an overview beats both Fact Finds, and an older overview
    if (src.kind === 'factfind-json' || !isFF(src.file)) return false;          // an older Fact Find never beats the current one or an overview
    return oldDkey(d) > oldDkey(src.date);
  }
  var oldWord = calc.oldWord;
  var digits = function (x) { return String(x || '').replace(/\D/g, ''); };
  /* Studio 3.10.3 (Paul 08/12, item 1b): when no block carries the quote's CP number (the office typed a stale number), an FNA or quote block of the SAME kind still matches when its figures prove it is the same quote: the premium
     within R1 (with or without the policy fee) AND the same date or the same lump sums on the lines both have. Never on kind alone; when two blocks prove it, none is taken. */
  var PROOF = function (p) { return 'The overview\u2019s ' + p.kind + ' block is numbered ' + p.block + ', the ' + (p.kind === 'FNA' ? 'quote' : 'quote') + ' is CP ' + p.quote + ': figures taken because the cover amounts match'; };
  function provenBlock(mine, q) {
    var near = function (a, v) { return calc.isNum(v) && a.some(function (x) { return Math.abs(x - v) <= 0.5; }); };
    var lumps = []; calc.activeLines(q).forEach(function (l) { if (!/^(household|child|debt|death)$/.test(l.type)) return; ['life', 'sev', 'lsd'].forEach(function (pid) { var v = l[pid] && typeof l[pid] === 'object' ? n(l[pid].lump) : null; if (calc.isNum(v) && v > 0 && lumps.indexOf(v) < 0) lumps.push(v); }); });
    var pr = n(q.premium), ex = n(calc.exFee(q)), qd = dmy(q.date);
    var ok = mine.filter(function (b) {
      var a = Array.isArray(b.amounts) ? b.amounts : []; if (!a.length || !s(b.number)) return false;
      var prem = a.some(function (x) { return (calc.isNum(pr) && Math.abs(x - pr) <= 1) || (calc.isNum(ex) && Math.abs(x - ex) <= 1); });
      var hit = lumps.filter(function (v) { return near(a, v); }).length, lumpOk = hit >= 2 && hit * 2 >= lumps.length, dateOk = !!(qd && s(b.date) && dmy(b.date) === qd);
      return prem && (dateOk || lumpOk);
    });
    return ok.length === 1 ? { b: ok[0], num: false, proof: { block: s(ok[0].number), quote: s(q.number) || '?', kind: q.kind === 'fna' || q.kind === 'svfna' ? 'FNA' : 'quote' } } : null;
  }
  function blockFor(blocks, ow) {          // the block of the overview that matches the item; by its number, or the one block of that kind when neither side has a number; an old Fact Find's debts are the client's, for every item
    var ff = blocks.filter(function (b) { return b && s(b.kind).toLowerCase() === 'factfind'; })[0]; if (ff) return { b: { kind: 'factfind', debts: ff.debts }, num: false };          /* Studio 3.8: an old Fact Find gives the client's debts only, never a quote's death-related income portion */
    var kind = !ow.o.kind ? 'policy' : (ow.o.kind === 'fna' || ow.o.kind === 'svfna') ? 'fna' : 'quote';
    var mine = blocks.filter(function (b) { return b && s(b.kind).toLowerCase() === kind; }), own = digits(ow.o.kind ? ow.o.number : ow.o.policyNo);
    var hit = own ? mine.filter(function (b) { return digits(b.number) === own || digits(b.quoteNo) === own; })[0] : null;
    if (hit) return { b: hit, num: true };
    if (kind === 'policy' && own) {          /* Studio 3.10 (item 4): a classic overview block printing this POLICY's own number, whatever kind the reading gave it (a whole-of-life block read as fna or quote); never a quote block that is only ON the policy */
      hit = blocks.filter(function (b) { return b && s(b.kind).toLowerCase() !== 'factfind' && digits(b.number) === own; })[0]; if (hit) return { b: hit, num: true };
      var qn = digits(ow.o.quoteNo); if (qn) { hit = blocks.filter(function (b) { return b && s(b.kind).toLowerCase() !== 'factfind' && (digits(b.number) === qn || digits(b.quoteNo) === qn) && !digits(b.policyNo); })[0]; if (hit) return { b: hit, num: true }; }
    }
    /* Studio 3.8 (Paul, item 6): a quote or an FNA takes a figure ONLY from the block with the SAME CP number, under any kind; never a block on the same policy, never the one block of its kind */
    if (kind !== 'policy') { var qh = own ? blocks.filter(function (b) { return b && s(b.kind).toLowerCase() !== 'factfind' && (digits(b.number) === own || digits(b.quoteNo) === own); })[0] : null; return qh ? { b: qh, num: true } : provenBlock(mine, ow.o); }
    if (kind === 'quote' && own) {          /* Studio 3.5.4 (item 4): a quote block filed under another kind but printing this quote's number; a servicing quote by the policy it is on when its block is the only one on that policy */
      hit = blocks.filter(function (b) { return b && s(b.kind).toLowerCase() !== 'factfind' && (digits(b.number) === own || digits(b.quoteNo) === own); })[0]; if (hit) return hit;
      var on = digits(ow.o.onPolicy && ow.o.onPolicy.number);
      if (on) { var sv = mine.filter(function (b) { return digits(b.policyNo) === on; }); if (sv.length === 1 && !digits(sv[0].number)) return sv[0]; if (sv.length === 1 && digits(sv[0].number) === on) return sv[0]; }
    }
    var same = ow.peers.filter(function (x) { return x !== ow.o; }).length === 0;          // the only item of its kind
    return mine.length === 1 && (!digits(mine[0].number) || !own) && same ? { b: mine[0], num: false } : null;
  }
  /* Studio 3.5 (Paul 14:57, 14:58): which old documents are read: the NEWEST overview and the NEWEST old-style Fact Find, whatever their year (2015 if that is the newest); never one behind them; never the PDF of the current
     Fact Find (Audio to Text), which is source (1) itself. entries: [{ name, dir, date, item }]. Returns { overview, factFind, skipped: [{ item, name, why }] }. */
  /* Studio 3.7 (Paul, 04/12/2026, item 7): `before` (a yyyymmdd number: the day THIS review started) leaves out every overview or old Fact Find dated on or after it: this review's own overview (Sitamah's PDF made today) is never an
     "old" overview. The newest one dated before the review is read, whatever its year. */
  /* Studio 3.10.2 (Paul 08/12 12:37, item 1): the classic overview (a PDF printed from Excel, or the .xlsx itself) is read ON THIS COMPUTER from its text, no model needed. Its lines are cut into blocks by their headings
     (CURRENT PERSONAL COVERS / FINANCIAL NEEDS ANALYSIS / PROPOSED / SERVICING, then a line with the insurer and the policy or CP number); in each block: the death-related (WOL) income portion = the first rand figure on the
     line under DEATH RELATED NEEDS (the second figure in the life column), each debt's monthly instalment (the figure on the line under the debt's lump) and its bank, and the household waiting period. Returns the shape the
     model's reading gives (date, blocks), so applyOldFigures takes it unchanged. Text cells are split on ' | ' (the pdf lines and the xlsx rows) or two spaces. */
  var CL_INSURERS = /\b(bright\s*rock|liberty|discovery|old\s*mutual|momentum|sanlam|hollard|assupol|metropolitan|clientele|pps|fmi|1life|absa\s*life|standard\s*bank|bidvest|capital\s*legacy)\b/i;
  var CL_BANKS = /\b(nedbank|absa|fnb|first\s*national\s*bank|standard\s*bank|capitec|wesbank|investec|african\s*bank|discovery\s*bank|tyme\s*bank|go\s*tyme\s*bank|old\s*mutual\s*bank|sa\s*home\s*loans|mercedes[-\s]*benz\s*financial|bmw\s*financial|toyota\s*financial|vw\s*financial)\b/i;
  var CL_DEBT = /^(debt\b|home\s*loan|bond|mortgage|vehicle|car\s*loan|car\b|credit\s*card|personal\s*loan|overdraft|revolving|rev\s*credit|student\s*loan|store\s*card|business\s*loan|furniture)/i;
  var CL_NEED = /^(household|child|children|debt\b|home\s*loan|bond|vehicle|car\b|credit\s*card|personal\s*loan|overdraft|revolving|death\s*related|additional\s*expense|total|monthly\s*premium|premium)/i;
  function clCells(line) { var c = String(line || '').split(/\s*\|\s*|\s{2,}|\t/).map(function (x) { return x.trim(); }).filter(Boolean), out = [];
    c.forEach(function (x) { if (/^R$/i.test(x)) { out.push('R'); return; } if (out.length && out[out.length - 1] === 'R' && /^-?\d/.test(x)) { out[out.length - 1] = 'R' + x; return; } out.push(x); }); return out; }
  function clAmt(cell) { var t = String(cell || '').replace(/ /g, ' ').replace(/\s*p\.?\s*m\.?$/i, '').trim(), m = /^(?:R\s*)?(-?\d{1,3}(?:[ ,]\d{3})+(?:\.\d+)?|-?\d+(?:\.\d+)?)$/i.exec(t); if (!m) return null; var v = parseFloat(m[1].replace(/[ ,]/g, '')); return isFinite(v) ? v : null; }
  function clAmts(line) { return clCells(line).map(clAmt).filter(function (v) { return v !== null; }); }
  function clLabel(line) { var c = clCells(line); return c.filter(function (x) { return clAmt(x) === null; }).join(' ').trim(); }
  function clHasFigure(b) {
    var pos = function (v) { return calc.isNum(v) && v > 0; };
    return (b.amounts || []).some(pos) || pos(b.deathIncomePortion) || pos(b.ipFirst) || !!b.householdWaiting || (b.extras || []).some(function (x) { return pos(x.monthly); }) || (b.debts || []).some(function (d) { return pos(d.instalment); })
      || (b.rows || []).some(function (r) { return (r.figures || []).some(pos) || pos(r.ip); });
  }
  function classicBlocks(text) {
    var lines = String(text || '').split(/\r?\n/).map(function (l) { return l.replace(/ /g, ' '); }).filter(function (l) { return l.trim(); });
    var blocks = [], cur = null, section = null, date = null;
    lines.forEach(function (l) { if (!date) { var dm = /\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})\b/.exec(l); if (dm && !/\bDOC\b/i.test(l)) date = dm[1] + '/' + dm[2] + '/' + dm[3]; } });
    function headerOf(l) {
      var t = String(l).replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
      if (!CL_INSURERS.test(t)) return null;
      var nums = (t.match(/\b\d{6,12}\b/g) || []); if (!nums.length) return null;
      if (clCells(l).some(function (c) { var v = /^R/i.test(c) ? clAmt(c) : null; return v !== null && v >= 1000; }) || CL_NEED.test(clLabel(l))) return null;          // a need's row that names an insurer is not a heading
      var on = /\bon\s+(?:policy\s+)?(?:no\.?\s*)?(\d{6,12})\b/i.exec(t), pol = on ? on[1] : null, num = nums.filter(function (x) { return x !== pol; })[0] || pol;
      var kind = /\bFNA\b|FINANCIAL\s+NEEDS/i.test(t) ? 'fna' : /SERVIC|PROPOSED|QUOTE|SHORTFALL|REDUCED|COMPARATIVE/i.test(t) ? 'quote' : (section || 'policy');
      return { kind: kind, insurer: (CL_INSURERS.exec(t) || [])[1] || null, number: num, policyNo: pol && pol !== num ? pol : null, heading: t, debts: [], deathIncomePortion: null, householdWaiting: null, date: null, amounts: [], ipFirst: null, extras: [] };
    }
    /* Studio 3.10.2 (the Fix Skills chat's real-file test of 8bd05a2): an overview printed from Excel puts the figures on rows of their OWN, above and below the label (the death lump on the row BEFORE
       DEATH RELATED NEEDS, the income portion alone on the row after (WOL); a debt's lumps on the row before or beside DEBT - <name>, its term, waiting period, ACI and PREMIUM on the next row, its monthly
       instalment on the row after (Accelerated) / (Standalone)). A row that carries a term in months or a percentage is never an instalment or an income portion. */
    var isNeedLine = function (j) { var lb = clLabel(lines[j]); return !!(lb && CL_NEED.test(lb)) || !!headerOf(lines[j]); };
    var termish = function (j) { return clCells(lines[j]).some(function (c) { return /%$/.test(c) || /^\d+\s*(months?|weeks?|days?|years?)$/i.test(c) || /^whole\s*of\s*life$/i.test(c); }); };
    var plainAmts = function (j) { if (termish(j)) return null; var a = clAmts(lines[j]); return a.length ? a : null; };
    /* Studio 3.10.3 (Paul 08/12, item 1a): a part headed "... cont" (FINANCIAL NEEDS ANALYSIS cont) is the CONTINUATION of the block before it: its own number and date are ignored and its rows join that block */
    var contNext = false, sinceHead = 99, prevBlock = null, prevHeadAt = -9;
    lines.forEach(function (l, i) {
      var t = String(l).replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
      var isCont = /\b(cont|cont'?d|continued)\b\.?/i.test(t) && /CURRENT\s+PERSONAL\s+COVER|FINANCIAL\s+NEEDS\s+ANALYSIS|PROPOSED|SERVIC/i.test(t);
      if (/CURRENT\s+PERSONAL\s+COVER/i.test(t)) section = 'policy';
      else if (/FINANCIAL\s+NEEDS\s+ANALYSIS/i.test(t)) section = 'fna';
      else if (/PROPOSED/i.test(t)) section = 'quote';
      if (isCont && cur) contNext = true;
      var h = headerOf(l);
      /* Studio 3.10.3 (the Fix Skills chat's real-file test of 8936dd3): the office prints the insurer and product on one line and the policy number on the NEXT line, with the block's first row of figures; the two lines are one heading
         (the next line's figures stay the block's first row) */
      if (!h && CL_INSURERS.test(t) && !/\b\d{6,12}\b/.test(t) && !clAmts(l).length) {          /* the retest of 93de777: the number may come two or three lines later ("PROTECTOR <number>"), after a figures row */
        for (var hx = i + 1; hx < Math.min(lines.length, i + 4) && !h; hx++) {
          var nx = String(lines[hx]).replace(/\bR\s*-?\d[\d ,]*\.\d{2}\b/g, ' '), nn = /\b(\d{6,12})\b/.exec(nx);
          if (CL_INSURERS.test(nx) || /\d{1,2}[\/.-]\d{1,2}[\/.-]\d{4}/.test(nx)) break;
          if (nn) { h = headerOf(t.replace(/\s*\|.*$/, '') + ' ' + nn[1]); if (h) h._span = [i, hx]; }
        }
      }
      if (h && cur) { prevBlock = cur; prevHeadAt = i; }
      if (h && (contNext || (isCont && cur))) { contNext = false; sinceHead = 99; return; }          // the continuation's own heading (stale number) is not a new block
      if (h) { if (!h._span) h._span = [i, i]; cur = h; blocks.push(cur); sinceHead = 0; var hd = /\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})\b/.exec(t); if (hd && !/\bDOC\b/i.test(t)) cur.date = hd[1] + '/' + hd[2] + '/' + hd[3]; return; }
      if (!cur) return;
      cur._txt = (cur._txt || '') + l + '\n';          /* Studio 3.10.13 (item 1): the block's own lines, for its Premium structure and cover increase */
      if (isCont) return;
      sinceHead++;
      if (!cur.date && sinceHead <= 2 && !clAmts(l).length) { var bd = /^\s*(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})\s*$/.exec(t); if (bd) { cur.date = bd[1] + '/' + bd[2] + '/' + bd[3]; return; } }          // the block's own date on the line under its heading
      if (contNext && /^\s*\d{1,2}[\/.-]\d{1,2}[\/.-]\d{4}\s*$/.test(t)) return;          // the continuation's own date
      if (/^total\s+covers\s+for\b/i.test(t)) {          /* Studio 3.10.10 (Fault A, the retest of 71d691c): the TOTAL COVERS row names the client: kept as totalFor { life, figures } (its income protector set after the rows are read) */
        var tfl = clLabel(l).replace(/^total\s+covers\s+for\s*/i, '').trim(), tgt = cur || blocks.filter(function (b) { return b.kind === 'policy'; }).slice(-1)[0];
        if (tgt && tfl && !tgt.totalFor) tgt.totalFor = { life: tfl, figures: clAmts(l), ip: null };
        cur = null; return;
      }          /* the retest of 93de777: the block ends at TOTAL COVERS FOR */
      { var la = clAmts(l); if (la.length === 1 && !clLabel(l)) cur.lastLone = { v: la[0], i: i }; }          /* a figure on a row of its own (a Retrenchment Protector's) */
      clAmts(l).forEach(function (v) { cur.amounts.push(v); });          // Studio 3.10.3 (item 1b): every figure of the block, to prove it is the same quote when its number is stale
      var lab = clLabel(l), j, k;
      if (/^death\s*related/i.test(lab) && cur.deathIncomePortion === null) {
        var wol = -1;
        for (j = i + 1; j < Math.min(lines.length, i + 6); j++) { if (isNeedLine(j)) break; if (/^\(?\s*wol\s*\)?/i.test(clLabel(lines[j]))) { wol = j; break; } }
        if (wol >= 0) {
          var own = plainAmts(wol); if (own) cur.deathIncomePortion = own[0];
          else for (k = wol + 1; k < Math.min(lines.length, wol + 3); k++) { if (isNeedLine(k)) break; if (clLabel(lines[k])) continue; var a2 = plainAmts(k); if (a2) { cur.deathIncomePortion = a2[0]; break; } }
        } else {
          var lumpHere = clAmts(l).length;
          for (j = i + 1; j < Math.min(lines.length, i + 5); j++) { if (isNeedLine(j)) break; var a3 = plainAmts(j); if (a3) { if (lumpHere) cur.deathIncomePortion = a3[0]; else lumpHere = 1; break; } }
        }
        return;
      }
      /* Studio 3.10.3 (item 6): an extra benefit the office prints on a row of its own (a Retrenchment Protector) is its own figure, never part of the income protector; an income protector row gives that benefit's figure (for the check) */
      /* the label may be split over two lines ("Retrenchment" / "Protector"); its figure is on its own row, or printed ABOVE the label (the figure, "Age 65", then the label) in the real classic overview */
      var retr = /^retrenchment\b/i.test(lab) || /retrenchment\s*protector/i.test(lab);
      /* a Retrenchment label printed right after a heading belongs to the figure printed just BEFORE that heading (the previous policy's), the real overview's order */
      if (retr && !plainAmts(i) && prevBlock && sinceHead <= 4 && prevBlock.lastLone && prevBlock.lastLone.i >= prevHeadAt - 2) {
        if (!prevBlock.extras.some(function (x) { return x.monthly === prevBlock.lastLone.v; })) prevBlock.extras.push({ name: 'Retrenchment Protector', monthly: prevBlock.lastLone.v });
        prevBlock.lastLone = null; return;
      }
      if (retr) {
        var fig = plainAmts(i);
        for (k = i - 1; !fig && k >= Math.max(0, i - 3); k--) { var lk = clLabel(lines[k]); if (headerOf(lines[k]) || /payable\s+within/i.test(lk)) break; var ak = plainAmts(k); if (ak && (!lk || /^age\s*\d+$/i.test(lk))) fig = ak; }
        for (k = i + 1; !fig && k < Math.min(lines.length, i + 3); k++) { if (isNeedLine(k)) break; fig = plainAmts(k); }
        if (fig && !cur.extras.some(function (x) { return x.monthly === fig[fig.length - 1]; })) cur.extras.push({ name: 'Retrenchment Protector', monthly: fig[fig.length - 1] });
        return;
      }
      if (/^protector$/i.test(lab)) return;          /* the second word of a split "Retrenchment / Protector" label */
      if (/income\s*protect/i.test(lab) && cur.ipFirst === null) { var r7 = plainAmts(i); if (r7) cur.ipFirst = r7[r7.length - 1]; }          /* the row's own figure only */
      /* the income protector's figure on a row of its own, "Payable within the first 24 months" under it */
      if (/payable\s+within/i.test(lab) && cur.ipFirst === null && i > 0) { var r8 = plainAmts(i - 1); if (r8 && !clLabel(lines[i - 1])) cur.ipFirst = r8[r8.length - 1]; }
      if (/^household/i.test(lab) && !cur.householdWaiting) {
        for (k = i; k < Math.min(lines.length, i + 3); k++) { var w = clCells(lines[k]).filter(function (x) { var m = /^(\d+)\s*(months?|weeks?|days?)$/i.exec(x); return m && !(/^month/i.test(m[2]) && +m[1] > 24); })[0]; if (w) { cur.householdWaiting = w; break; } }
      }
      if (CL_DEBT.test(lab)) {
        var mark = -1, end = Math.min(lines.length, i + 6), inst = null, bank = CL_BANKS.exec(lab);
        for (j = i + 1; j < end; j++) { if (isNeedLine(j)) { end = j; break; } if (!bank) bank = CL_BANKS.exec(clLabel(lines[j])); if (/^\(\s*(accelerated|standalone)\s*\)/i.test(clLabel(lines[j]))) { mark = j; break; } }
        if (mark >= 0) { for (k = mark + 1; k < Math.min(lines.length, mark + 3); k++) { if (isNeedLine(k)) break; var a4 = plainAmts(k); if (a4) { inst = a4[0]; break; } } }
        else { for (k = i + 1; k < end; k++) { var a5 = plainAmts(k); if (a5) { inst = a5[0]; break; } } }
        var own4 = plainAmts(i);          /* Studio 3.10.17 (g): the debt row's own amount (its cover), so it is never taken for the instalment */
        if (inst !== null && own4 && own4.some(function (a) { return Math.abs(a - inst) < 1; })) inst = null;
        var name = lab.replace(/^debt\s*[-:\u2013]?\s*/i, '').replace(/\(([^)]*)\)/g, ' ').replace(CL_BANKS, ' ').replace(/[-\u2013,]+\s*$/, '').replace(/\s+/g, ' ').trim();
        cur.debts.push({ name: name || lab, bank: bank ? bank[1] : null, instalment: inst, lump: own4 ? own4[own4.length - 1] : null });
      }
    });
    centreRows(lines, blocks);
    blocks.forEach(function (b) { if (b._txt) { var ps = calc.readPremStructure(b._txt); if (ps.aciText) b.aciText = ps.aciText; if (ps.abi != null) b.abi = ps.abi; } delete b._txt; delete b._span; delete b._cspan; if (b.totalFor) b.totalFor.ip = totalIp(b); });
    blocks = blocks.filter(clHasFigure);          /* Studio 3.10.10 (row 13): an EMPTY template (headings with R0.00 or no figures) gives no classic overview figures */
    return { date: date, blocks: blocks, local: true };
  }
  /* Studio 3.10.3 (the Fix Skills chat's correction after the retest of 9aac92f): the classic overview is printed from Excel, where a policy's name cell is MERGED and vertically CENTRED over all of its rows, so its heading
     (the insurer line and the "PROTECTOR <number>" line) sits in the MIDDLE of its rows, not on top. A figures row (two or more rand amounts and no words) with the lines that follow it (Payable within, the life's name, a lone
     figure and its Retrenchment Protector label) is one row; the rows of a CURRENT PERSONAL COVERS stretch are shared out among its headings so that each heading is as centred among its own rows as it can be (a row inside a
     heading's lines is centred). Each row keeps its life ("Mrs <surname>"), its income protector (the row's last figure when "Payable within" follows) and its Retrenchment Protector. Only used where such rows exist: other
     layouts keep the line-by-line reading. */
  var ROW_NOISE = /^(payable\s+within|the\s+first\s+\d+|months?|age\s*\d+|age\s+rated|retrenchment|protector|wol|\(ood\)|n\/a|smoker\s+rates|non-?smoker\s+rates|doc\b)/i;
  var ROW_HEAD = /^(protector\s+\d{6,12}|\d{6,12}|doc\b.*|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{4})$/i;
  /* Studio 3.10.10 (the retest of c92f06b, the real line shape): the office's own notes beside a row ("Smoker rates", "TO BE CANCELLED ONCE BR IS", "ACCEPTED") are never words of the row */
  var ROW_ASIDE = /^((non-?)?smoker\s+rates?|to\s+be\s+cancell?ed\b.*|accepted|cancell?ed|replaced\b.*)$/i;
  function asideOut(line) { return clCells(line).filter(function (c) { return !ROW_ASIDE.test(String(c).trim()); }).join(' | '); }
  /* the client's income protector from the TOTAL COVERS row: the row of the life it names (by title), when that row's income protector is among the total's figures */
  function totalIp(b) {
    var tf = b.totalFor, rows = Array.isArray(b.rows) ? b.rows : []; if (!tf || !rows.length) return null;
    var tt = (/^(mrs|mr|ms|miss)\b/i.exec(String(tf.life).trim()) || [])[1]; if (!tt) return null;
    var mine = rows.filter(function (r) { var rt = (/^(mrs|mr|ms|miss)\b/i.exec(String(r.life || '').trim()) || [])[1]; return rt && rt.toLowerCase() === tt.toLowerCase(); });
    return mine.length === 1 && calc.isNum(mine[0].ip) && (tf.figures || []).indexOf(mine[0].ip) >= 0 ? mine[0].ip : null;
  }
  var ROW_PRODUCT = /\b(protector|plus|cover|option|lifestyle|renewable|top-up|extended|wol|ood|policy|benefit)\b/i;
  function centreRows(lines, blocks) {
    var heads = blocks.filter(function (b) { return b.kind === 'policy' && b._span; }); if (!heads.length) return;
    var first = heads[0]._span[0], startAt = 0, endAt = lines.length;
    for (var a = first; a >= 0; a--) { if (/CURRENT\s+PERSONAL\s+COVER/i.test(lines[a])) { startAt = a + 1; break; } }
    var lastHead = heads[heads.length - 1]._span[1];
    for (var z = lastHead + 1; z < lines.length; z++) { var tz = String(lines[z]); if (/^\s*total\s+covers\s+for\b/i.test(tz) || /FINANCIAL\s+NEEDS\s+ANALYSIS|PROPOSED|SERVIC/i.test(tz) || blocks.some(function (b) { return b.kind !== 'policy' && b._span && b._span[0] === z; })) { endAt = z; break; } }
    var inHead = function (k) { return heads.some(function (h) { return k >= h._span[0] && k <= h._span[1]; }) || blocks.some(function (b) { return b._span && k >= b._span[0] && k <= b._span[1]; }); };
    /* Studio 3.10.10 (Fault A, the retest of 71d691c): the client's figures may share a line with the centred heading ("PROTECTOR <number> | R ... | R ..."): the heading's pieces are not words of the row */
    var rowCells = function (k) { return clCells(lines[k]).filter(function (c) { var t = String(c).trim(); return t && !(clAmt(t) === null && (ROW_HEAD.test(t) || ROW_ASIDE.test(t) || CL_INSURERS.test(t))); }); };
    var isRow = function (k) { var c = rowCells(k), a = c.map(clAmt).filter(function (v) { return v !== null; }); return a.length >= 2 && a.length === c.length; };
    var rowAmts = function (k) { return rowCells(k).map(clAmt).filter(function (v) { return v !== null; }); };
    var rows = [];
    var plainRow = function (k) { return clAmts(lines[k]).length >= 2 && !clLabel(lines[k]); };
    for (var k = startAt; k < endAt; k++) if (plainRow(k)) rows.push({ at: k, lines: [] });
    if (!rows.length) return;          // no figures row of its own: the line-by-line reading stands (a heading line that carries the first figures, the older layout)
    for (k = startAt; k < endAt; k++) if (!plainRow(k) && isRow(k)) rows.push({ at: k, lines: [] });          // the centred layout: a row that shares its line with the heading counts too
    rows.sort(function (x, y) { return x.at - y.at; });
    rows.forEach(function (r, j) { var to = j + 1 < rows.length ? rows[j + 1].at : endAt; for (var q = r.at + 1; q < to; q++) if (!inHead(q)) r.lines.push(q); });
    /* the stretch before the first row is satellite-free: a heading only */
    rows.forEach(function (r) {
      var figs = rowAmts(r.at), labs = r.lines.map(function (q) { return clLabel(asideOut(lines[q])); });
      /* a lone figure: on a row of its own, or beside its own Retrenchment Protector / Age 65 label (the retest of 71d691c) */
      var lone = r.lines.filter(function (q) { var am = clAmts(lines[q]), lb = clLabel(asideOut(lines[q])); return am.length === 1 && (!lb || /^(age\s*\d+\s*)?(retrenchment(\s*protector)?)?(\s*age\s*\d+)?$/i.test(lb)); }).map(function (q) { return clAmts(lines[q])[0]; });
      r.figures = figs; r.ip = labs.some(function (x) { return /payable\s+within/i.test(x); }) ? figs[figs.length - 1] : null;
      r.extras = labs.some(function (x) { return /\bretrenchment\b/i.test(x) || /retrenchment\s*protector/i.test(x) || /^protector$/i.test(x); }) && lone.length ? [{ name: 'Retrenchment Protector', monthly: lone[lone.length - 1] }] : [];
      /* the life: "Joint Life Cover - Mrs" then the name's pieces in the first cell of the lines that follow */
      var cells = r.lines.map(function (q) { return (clCells(lines[q])[0] || '').trim(); }), life = '', on = false;
      cells.forEach(function (c) {
        var m = /joint\s+life\s+cover\s*-?\s*(mrs|mr|ms|miss)?\b\s*(.*)$/i.exec(c);
        if (m) { on = true; if (m[1]) life = (m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase() + ' ' + (m[2] || '')).trim(); return; }
        if (!on || !c || clAmt(c) !== null || ROW_NOISE.test(c) || ROW_ASIDE.test(c) || ROW_PRODUCT.test(c)) return;
        var t2 = /^(mrs|mr|ms|miss)\b\s*(.*)$/i.exec(c);
        if (t2 && !/^(mrs|mr|ms|miss)\b/i.test(life)) life = (t2[1].charAt(0).toUpperCase() + t2[1].slice(1).toLowerCase() + ' ' + t2[2]).trim();
        else if (life) life = (life + ' ' + c).trim();
      });
      r.life = life || null;
    });
    /* share the rows out: contiguous, in order; each heading as centred as it can be among its own rows (a row inside its lines counts as centred), then the nearest */
    var n = rows.length, m = heads.length, INF = 1e9;
    /* the merged heading cell also holds the office's note above it ("TO BE CANCELLED ONCE BR IS", "ACCEPTED"): for centring only, the heading starts at the first such note within four lines above it (its lines stay the rows' own) */
    heads.forEach(function (h, hi) {
      var st = h._span[0], floor = hi ? heads[hi - 1]._span[1] + 1 : startAt;
      for (var b2 = h._span[0] - 1; b2 >= Math.max(floor, h._span[0] - 4); b2--) if (clCells(lines[b2]).some(function (c) { return ROW_ASIDE.test(String(c).trim()); })) st = b2;
      h._cspan = [st, h._span[1]];
    });
    var cost = function (h, i0, i1) {
      if (i1 <= i0) return 1000;          // a heading with no row at all: only when nothing else fits
      var sp = h._cspan || h._span, mid = (sp[0] + sp[1]) / 2, before = 0, after = 0, dist = 0;
      for (var x = i0; x < i1; x++) { var at = rows[x].at; if (at < sp[0]) before++; else if (at > sp[1]) after++; dist += Math.abs(at - mid); }
      return Math.abs(before - after) * 100 + dist;
    };
    var dp = [], cut = [];
    for (var hI = 0; hI <= m; hI++) { dp.push(new Array(n + 1).fill(INF)); cut.push(new Array(n + 1).fill(0)); }
    dp[0][0] = 0;
    for (hI = 1; hI <= m; hI++) for (var j1 = 0; j1 <= n; j1++) for (var j0 = 0; j0 <= j1; j0++) { if (dp[hI - 1][j0] >= INF) continue; var c2 = dp[hI - 1][j0] + cost(heads[hI - 1], j0, j1); if (c2 < dp[hI][j1]) { dp[hI][j1] = c2; cut[hI][j1] = j0; } }
    var end = n;
    for (hI = m; hI >= 1; hI--) {
      var st = cut[hI][end], h = heads[hI - 1], mine = rows.slice(st, end);
      h.rows = mine.map(function (r) { return { life: r.life, figures: r.figures, ip: r.ip, extras: r.extras }; });
      var withIp = mine.filter(function (r) { return calc.isNum(r.ip); });
      h.ipFirst = withIp.length ? withIp[0].ip : null;
      h.extras = []; mine.forEach(function (r) { r.extras.forEach(function (x) { h.extras.push({ name: x.name, monthly: x.monthly, life: r.life }); }); });
      end = st;
    }
  }
  /* Studio 3.10.2 (item 1c): for every BrightRock policy and quote whose death-related income portion was missing, ONE line saying what the classic overview gave, or exactly why not. */
  function oldOwnersAll(state) {
    var pols = calc.active(state.blocks.policies.items), fnas = [], qs = [];
    schema.QUOTE_KINDS.forEach(function (k) { calc.quotes(state, schema.blockOfQuote[k]).forEach(function (q) { ((q.kind === 'fna' || q.kind === 'svfna') ? fnas : qs).push(q); }); });
    return pols.map(function (o) { return { o: o, peers: pols }; }).concat(fnas.map(function (o) { return { o: o, peers: fnas }; }), qs.map(function (o) { return { o: o, peers: qs }; }));
  }
  function ownerName(o) { var ins = s(o.insurer) || 'Insurer'; if (!o.kind) return ins + ' policy ' + (s(o.policyNo) || '(no number)'); return ins + ' ' + calc.kindLabel(o) + ' ' + (s(o.number) ? 'CP ' + s(o.number) : '(no CP number)'); }
  function deathMissing(state) {
    return oldOwnersAll(state).filter(function (ow) { return /bright/i.test(s(ow.o.insurer) || ''); }).map(function (ow) {
      var l = calc.activeLines(ow.o).filter(function (x) { return x.type === 'death'; })[0]; return l && oldMissing(l, 'life.monthly', '', '', !!ow.o.kind) ? { ow: ow, l: l } : null;
    }).filter(Boolean);
  }
  function oldReport(state, before, data, file) {
    var blocks = Array.isArray(data && data.blocks) ? data.blocks : [];
    return (before || []).map(function (x) {
      var o = x.ow.o, l = x.l, nm = ownerName(o), src = l.oldsrc && l.oldsrc['life.monthly'];
      if (src && src.file === String(file)) return nm + ': death-related income portion R' + calc.fmtR2(l.life.monthly).replace(/^R/, '') + ' filled from ' + file + (src.proof ? ' (' + src.proof + ')' : '') + ' (amber until you tick it).';
      var bf = blockFor(blocks, x.ow);
      if (!bf) return nm + ': ' + file + ' has no block for ' + (o.kind ? 'CP ' + (s(o.number) || '?') : 'policy ' + (s(o.policyNo) || '?')) + ', so its death-related income portion stays missing.';
      if (!calc.isNum(n(bf.b.deathIncomePortion))) return nm + ': the block for it in ' + file + ' prints no death-related income portion, so it stays missing.';
      return nm + ': ' + file + ' gives R' + n(bf.b.deathIncomePortion) + ', but the box already holds a figure from a newer source, so it was not changed.';
    });
  }
  function pickOldSources(entries, before) {
    var own = [];          /* Studio 3.10 (item 4): the Studio's own saved overview (WR Overview - (Surname, Name) - updated dd.mm.yy) is never an old overview: it holds only what the Studio already had, so the classic overview behind it is read */
    entries = (entries || []).filter(function (e) { if (studioOwn(e.name)) { own.push(e); return false; } return true; });
    var mod = function (e) { var t = e.item && e.item.lastModified; if (!t) return 0; var d = new Date(t); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };          /* Studio 3.10.25 (item 4): the Excel classic overview by its modified date */
    var es = entries.map(function (e) { var xl = /\.xlsx?$/i.test(e.name || ''), r = calc.overviewRank(e.name, e.date, e.dir), m = xl ? mod(e) : 0; return { e: e, ff: /fact ?find/i.test(e.name || ''), cur: /audio to text/i.test(e.name || ''), k: xl && m && (!oldDkey(e.date) || m > r) ? m : r }; });
    /* Studio 3.10.37 (4, the Fix Skills chat: 'WR Overview - (Surname, Name) .xlsx' with no date in its name beat 'WR Overview - 20.11.26 - (..) .pdf'): an UNDATED overview never beats a dated one (its modified date is not its date) */
    var dated0 = es.some(function (x) { return !x.ff && oldDkey(x.e.date); }); if (dated0) es.forEach(function (x) { if (!x.ff && !oldDkey(x.e.date)) x.k = -1; });
    var late = [];          /* Studio 3.8 (Paul, item 6, replaces 3.7 item 7): the overview prepared for THIS review is read too; a figure is taken only from its block with the same CP number */
    es = es.filter(function (x) { return late.indexOf(x) < 0; });
    var lateOut = late.map(function (x) { return { item: x.e.item, name: x.e.name, why: 'it is dated on or after the start of this review, so it is this review\u2019s own ' + (x.ff ? 'Fact Find' : 'overview') + ', not an old one' }; });
    var by = function (a, b) { return b.k - a.k; }, ov = es.filter(function (x) { return !x.ff; }).sort(by)[0], ff = es.filter(function (x) { return x.ff && !x.cur; }).sort(by)[0];
    var older = es.filter(function (x) { return !x.ff && x !== ov; }).sort(by);          /* Studio 3.10.25 (item 4): read newest first, only while a figure is still missing */
    return { overview: ov ? ov.e : null, factFind: ff ? ff.e : null, older: older.map(function (x) { return x.e; }), skipped: es.filter(function (x) { return x !== ov && x !== ff && older.indexOf(x) < 0; }).map(function (x) {
      return { item: x.e.item, name: x.e.name, why: x.cur ? 'the current Fact Find is read from its own file' : 'only the newest ' + (x.ff ? 'old Fact Find (' + ff.e.name + ')' : 'overview (' + ov.e.name + ')') + ' is read' };
    }).concat(lateOut, own.map(function (e) { return { item: e.item, name: e.name, why: 'it is the Studio\u2019s own saved overview, not a classic overview' }; })) };
  }
  /* Studio 3.10.25 (item 4): what a current BrightRock policy still misses that only a classic overview of its time can give: a debt's monthly instalment or bank, the death-related income portion. */
  function policyGaps(state) {
    var out = [];
    calc.active(state.blocks.policies.items).filter(function (p) { return /bright/i.test(String(p.insurer || '')); }).forEach(function (p) {
      calc.activeLines(p).forEach(function (l) {
        if (l.type === 'debt' && l.paidBy !== 'spouse') { var c = l.life && typeof l.life === 'object' ? l.life : null; if (c && c.monthly !== 'N/A' && !calc.isNum(c.monthly)) out.push({ o: p, l: l, what: 'instalment' }); if (!s(l.bank)) out.push({ o: p, l: l, what: 'bank' }); }
        if (l.type === 'death' && oldMissing(l, 'life.monthly', '', '', false)) out.push({ o: p, l: l, what: 'death' });
      });
    });
    return out;
  }
  /* Studio 3.10.25 (item 2): the classic overview's rate of return for each investment, RA or fund on file, read from its text on this computer: the line that holds the item's number (folder, statement or Astute) and a
     percentage ("8.40%"), or words such as "Awaiting from <provider>" instead. */
  function classicReturns(text, state) {
    /* Studio 3.10.26 (WR Skills Fixes 1, the fault on Paul's real Load): in the real classic overview (a PDF printed from Excel, and the .xlsx) the number sits on its OWN line in the name cell, then "DOC dd/mm/yyyy", perhaps a
       note line, "Values as at", and the figures on a LATER line: "<date> R<gross> R<penalty> R<net> <return>% <aci>% R<premium>" or "... R<net> Awaiting from <provider> <aci>% R<premium>". So each item's block runs from the line
       with its number to the next item's number line (at most 8 lines); in its first figures line "Awaiting from <provider>" wins, else the FIRST % after the net value (the next % is the ACI). The number may be printed with
       slashes where the Studio has hyphens. In the .xlsx a percentage cell may hold a fraction (0.084 = 8.4%). */
    var k = function (v) { return String(v == null ? '' : v).replace(/[^0-9a-z]/gi, '').toLowerCase().replace(/^0+/, ''); }, lines = String(text || '').split(/\r?\n/), out = [];
    var items = calc.active(state.blocks.investments.items).concat(calc.active(state.blocks.group.items).filter(function (g) { return g.kind !== 'risk'; }));
    var esc = function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
    var reOf = function (no) { var parts = String(no).split(/[^0-9a-z]+/i).filter(Boolean); if (!parts.length) return null; parts[0] = parts[0].replace(/^0+/, '') || parts[0]; return new RegExp('(^|[^0-9a-z])0*' + parts.map(esc).join('[\\s\\-\\/\\\\_.]*') + '(?![0-9a-z])', 'i'); };
    var nosOf = function (i) { return [i.policyNo, i.astuteNo, i.memberNo].filter(function (x) { return k(x).length >= 5; }); };
    var lineOf = function (no) { var re = reOf(no); if (!re) return -1; for (var x = 0; x < lines.length; x++) if (re.test(lines[x])) return x; return -1; };
    var allNos = []; items.forEach(function (i) { nosOf(i).forEach(function (no) { allNos.push({ i: i, re: reOf(no) }); }); });
    /* Studio 3.10.26 (WR Skills Fixes 1's early check of 0e1eb73 on Paul's real documents): (A) in the .xlsx the rate is the cell RIGHT AFTER the net value, a fraction, often in E-notation (7.12E-2), x100 rounded to 2
       decimals; (B) "Awaiting from" anywhere in the item's block wins, its provider joined from the next line when the cell breaks ("Values as at | Awaiting from" then "<date> | <Provider>"); in the PDF the rate is only the %
       DIRECTLY after the net value, never a later % (the ACI): a figures line with one % after the net value and no rate before it gives no rate. */
    var MONEY = /R\s?-?\d[\d\s,]*(?:\.\d{1,2})?/g, NUM = /^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i, DATE = /^(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{4}-\d{2}-\d{2}|[3-6]\d{4}(?:\.\d+)?)$/;
    var rateOf = function (cell) {
      cell = String(cell || '').trim(); var pc = /^(-?\d{1,3}(?:[.,]\d{1,4})?)\s*%$/.exec(cell); if (pc) return +pc[1].replace(',', '.');
      if (!NUM.test(cell)) return null; var v = +cell; if (!isFinite(v)) return null;
      return Math.abs(v) < 1 ? Math.round(v * 10000) / 100 : Math.round(v * 100) / 100;
    };
    var cut = function (x) { return String(x || '').replace(/\s*\|.*$/, '').replace(/\s+-?\d{1,3}(?:[.,]\d+)?\s*%.*$/, '').replace(/\s+R\s?\d.*$/, '').replace(/\s+-?\d[\d\s.,]*(?:e[+-]?\d+)?$/i, '').replace(/\s+/g, ' ').trim(); };
    var awaiting = function (bl, y) {
      var l = bl[y], m = /awaiting\s+from\b/i.exec(l); if (!m) return null;
      var who = cut(l.slice(m.index + m[0].length).replace(/^[\s|:]+/, ''));
      /* (B2, WR Skills Fixes 1 on 78c2c73) the provider is on the line that STARTS with the values-as-at date ("21/10/2026 | <Provider>"): the word after the date; never a DOC line or a figures line; none found: "provider" */
      for (var u = y + 1; !who && u < bl.length; u++) {
        var ln = bl[u].trim(), dm = /^(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}|\d{4}-\d{2}-\d{2})\s*\|?\s*(.*)$/.exec(ln);
        if (!dm || /^doc\b/i.test(ln) || /R\s?\d/.test(dm[2]) || /%/.test(dm[2])) continue;
        var w0 = cut(dm[2].replace(/^[\s|]+/, '')); if (/[a-z]{2}/i.test(w0)) who = w0;
      }
      if (!who) who = 'provider';
      return { text: ('Awaiting from ' + who).trim() };
    };
    var figures = function (l) {
      if (/\|/.test(l)) {          // (A) the .xlsx: a date cell and three figures (gross, penalty, net), then the rate cell
        var cells = l.split('|').map(function (c) { return c.trim(); });
        for (var c = 0; c + 4 < cells.length; c++) {
          if (/R\s?\d/.test(cells[c + 3])) break;          // rand amounts: the PDF printed from Excel, read below
          if (!DATE.test(cells[c]) || !NUM.test(cells[c + 1].replace(/[R\s,]/g, '')) || !NUM.test(cells[c + 2].replace(/[R\s,]/g, '')) || !NUM.test(cells[c + 3].replace(/[R\s,]/g, ''))) continue;
          var r = rateOf(cells[c + 4]); if (r != null) return { rate: r }; return null;
        }
      }
      var money = [], m; MONEY.lastIndex = 0; while ((m = MONEY.exec(l))) money.push(m.index + m[0].length);
      if (money.length >= 3) {          // (B) the PDF: the % directly after the net value, and a second % (the ACI) after it
        var rest = l.slice(money[2]), first = /^[\s|]*(-?\d{1,3}(?:[.,]\d{1,4})?)\s*%/.exec(rest), pcts = (rest.match(/-?\d{1,3}(?:[.,]\d{1,4})?\s*%/g) || []).length;
        if (first && pcts >= 2) return { rate: +first[1].replace(',', '.') };
      }
      return null;
    };
    /* Studio 3.10.27 (WR Skills Fixes 1, fallback): no number matched; the provider's name matches exactly ONE item and exactly ONE classic row (a heading line naming it, never an "Awaiting from" line): that row's block */
    var pn = function (v) { return calc.norm(String(v || '')).replace(/[^a-z0-9]+/g, ' ').trim(); };
    var byName = function (i) {
      var who = pn(i.provider || i.insurer); if (who.length < 3) return false;
      if (items.filter(function (j) { return pn(j.provider || j.insurer) === who; }).length !== 1) return false;
      var hits = []; lines.forEach(function (l, x) { var t = ' ' + pn(l) + ' '; if (t.indexOf(' ' + who + ' ') >= 0 && !/awaiting/i.test(l)) hits.push(x); });
      if (hits.length !== 1) return false;
      var at = hits[0], end = Math.min(lines.length, at + 10);
      for (var y = at + 1; y < end; y++) if (allNos.some(function (x) { return x.i !== i && x.re && x.re.test(lines[y]); }) || items.some(function (j) { var w = pn(j.provider || j.insurer); return j !== i && w.length >= 3 && (' ' + pn(lines[y]) + ' ').indexOf(' ' + w + ' ') >= 0 && !/awaiting/i.test(lines[y]); })) { end = y; break; }
      var bl = lines.slice(at, end), f = null;
      for (var w = 0; w < bl.length && !f; w++) f = awaiting(bl, w);
      for (var z = 0; z < bl.length && !f; z++) f = figures(bl[z]);
      if (!f || !s(i.policyNo)) return false;
      out.push({ provider: i.provider || '', policyNo: i.policyNo, returnRate: calc.isNum(f.rate) ? f.rate : null, returnText: f.text || null, byName: true });
      return true;
    };
    items.forEach(function (i) {
      nosOf(i).some(function (no) {
        var at = lineOf(no); if (at < 0) return false;
        var end = Math.min(lines.length, at + 9);
        for (var y = at + 1; y < end; y++) if (allNos.some(function (x) { return x.i !== i && x.re && x.re.test(lines[y]); })) { end = y; break; }
        var bl = lines.slice(at, end), f = null;
        for (var w = 0; w < bl.length && !f; w++) f = awaiting(bl, w);          // "Awaiting from" anywhere in the block wins
        for (var z = 0; z < bl.length && !f; z++) f = figures(bl[z]);
        if (!f) { var one = bl[0], nm = (one.match(MONEY) || []).length, p1 = /(-?\d{1,3}(?:[.,]\d{1,4})?)\s*%/.exec(one.replace(reOf(no), ' '));          // the 3.10.25 shape: number, value and rate on ONE line (fewer than three rand amounts: no ACI there)
          if (p1 && nm < 3 && (one.match(/-?\d{1,3}(?:[.,]\d{1,4})?\s*%/g) || []).length === 1) f = { rate: +p1[1].replace(',', '.') }; }
        if (!f) return false;
        out.push({ provider: i.provider || '', policyNo: no, returnRate: calc.isNum(f.rate) ? f.rate : null, returnText: f.text || null });
        return true;
      }) || byName(i);
    });
    return out;
  }
  function studioOwn(name) { return /^WR Overview\s*-\s*\(.*\)\s*-\s*updated\b/i.test(String(name || '')) || /\.json$/i.test(String(name || '')); }
  /* Studio 3.10.3 (Paul 08/12 15:46, item 6): what the newest classic overview says about the SAME policy. (a) an extra benefit (a Retrenchment Protector) the schedule did not give is added from the overview, amber; (b) a figure the
     schedule gives and the overview gives differently for the same benefit (the income protector, an extra benefit, the death-related income portion): an amber check with both; the schedule still wins. Kept as item.oldDiff
     [{ what, schedule, overview, file }] (contract revision oo). */
  function oldExtras(o, b, file, d, filled, state) {
    if (!o || o.kind) return;
    var diffs = [], differs = function (a, c) { return calc.isNum(a) && calc.isNum(c) && Math.abs(a - c) >= 0.01; };
    /* a joint policy (the correction after 9aac92f): each row of the overview keeps its life; a row of the OTHER life gives the other life's figures, never this client's */
    var jn = o.joint && o.joint.self ? { self: o.joint.self, other: o.joint.other, sname: (state && state.header && state.header.sname) || '' } : null;
    var rowOther = function (life) { return !!(jn && life && isOtherLife(life, jn)); };
    var rows = Array.isArray(b.rows) ? b.rows : null;
    if (rows) b = Object.assign({}, b, { ipFirst: ownRowIp(b, o, state) });          /* Studio 3.10.9 (item 2): the client's own row, by name, never the first row */
    var ipl = calc.activeLines(o).filter(function (l) { return l.assured !== 'other' && l.ip && typeof l.ip === 'object' && calc.isNum(l.ip.monthly) && l.ip.monthly > 0; });
    (Array.isArray(b.extras) ? b.extras : []).forEach(function (x) {
      if (!s(x.name) || !calc.isNum(n(x.monthly))) return;
      o.extras = Array.isArray(o.extras) ? o.extras : [];
      var who = s(x.life) ? rowIsSelf(x.life, o, state) : (jn ? null : true); if (who === null) return;          /* Studio 3.10.9 (item 2): by name only; a joint row that names nobody is left out */
      var oth = who === false ? 'other' : null;
      var mine = o.extras.filter(function (e) { return lnorm(e.name) === lnorm(x.name) && (e.assured || null) === oth; })[0];
      if (!mine) { o.extras.push({ name: s(x.name), monthly: n(x.monthly), lump: null, period: '', wording: '', assured: oth, life: s(x.life) || '', src: { kind: 'oldfig', file: String(file), date: d }, st: 'verify', by: 'page' }); if (filled.indexOf(o) < 0) filled.push(o); }
      else if (!(mine.src && mine.src.kind === 'oldfig') && differs(mine.monthly, n(x.monthly))) diffs.push({ what: s(mine.name), schedule: mine.monthly, overview: n(x.monthly), file: String(file) });
    });
    /* Studio 3.10.10 (the retest of f934f81): the overview is compared with the SCHEDULE's own figure (its snapshot), never the line's current value, which may still hold an older overview's figure */
    var schSnap = (Array.isArray(o.figSrc) ? o.figSrc : []).filter(function (x) { return x && x.kind === 'schedule' && x.v && calc.isNum(x.v.ip); })[0];
    if (schSnap && ipl.length === 1) ipl = [{ ip: { monthly: schSnap.v.ip } }];
    if (calc.isNum(n(b.ipFirst)) && ipl.length && ipl.every(function (L) { return differs(L.ip.monthly, n(b.ipFirst)); }))
      diffs.push({ what: 'Income protector', schedule: ipl.length === 1 ? ipl[0].ip.monthly : ipl.map(function (L) { return calc.fmtR2(L.ip.monthly); }).join(' / '), overview: n(b.ipFirst), file: String(file) });
    var dl = calc.activeLines(o).filter(function (l) { return l.type === 'death'; })[0];
    if (dl && dl.life && typeof dl.life === 'object' && !(dl.oldsrc && dl.oldsrc['life.monthly']) && differs(dl.life.monthly, n(b.deathIncomePortion))) diffs.push({ what: 'Death-related income portion', schedule: dl.life.monthly, overview: n(b.deathIncomePortion), file: String(file) });
    if (diffs.length) o.oldDiff = diffs; else delete o.oldDiff;
  }
  /* Studio 3.10.7 (the Fix Skills chat, Paul's real joint Liberty client: "there will often be no classic overview, so the schedule itself must give everything"): a LIBERTY policy schedule is read ON THIS COMPUTER from its text layer, as
     the cession and pay-out guide readers are. Liberty's font gives its digits as the glyphs ð ñ ò ó ô õ ö ÷ ø ù (= 0 to 9): they are mapped first (only where they stand as a number, never inside a word). Then each "Benefit Details -
     First / Second Life Assured" section's table (Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period) gives that life's benefits: Life Cover = life cover; Absolute Protector = lump sum disability; Living
     Lifestyle = severe illness; Income Protector = the income protector p.m. with its waiting period; a Retrenchment Protector and any other row = an extra benefit of THAT life (never in a total). Also the policy number, premium, start
     date, smoker status and cession. Returns a reading in the policies shape, or null when no benefit table is found (then the model reads the page images). */
  var LIB_DIGITS = { 'ð': '0', 'ñ': '1', 'ò': '2', 'ó': '3', 'ô': '4', 'õ': '5', 'ö': '6', '÷': '7', 'ø': '8', 'ù': '9' };
  function libDigits(t) { return String(t || '').replace(/(^|[^A-Za-z]|R)([\u00f0-\u00f90-9][\u00f0-\u00f90-9 ,.\/:-]*)(?![A-Za-z])/g, function (m, pre, run) { return pre + run.replace(/[\u00f0-\u00f9]/g, function (c) { return LIB_DIGITS[c]; }); }); }
  var LIB_MONEY = /R\s?(\d{1,3}(?:[ , ]\d{3})*(?:[.,]\d{2})?|\d+(?:[.,]\d{2})?)/;
  var LIB_DATE = /\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})\b/g;
  function libMoney(s) { var m = LIB_MONEY.exec(s) || /(^|[^\d\/])(\d{1,3}(?:[ ,\u00a0]\d{3})+[.,]\d{2}|\d+[.,]\d{2})(?![\d\/])/.exec(s); if (!m) return null; var v = (m[2] || m[1]).replace(/[ \u00a0]/g, ''); v = /,\d{2}$/.test(v) && !/\./.test(v) ? v.replace(/,(\d{2})$/, '.$1') : v; return Number(v.replace(/,/g, '')); }
  function libKind(nm) {
    if (/retrenchment/i.test(nm)) return 'extra';
    if (/funeral/i.test(nm)) return 'extra';
    if (/life\s*cover/i.test(nm)) return 'life';          // Renewable Life Cover, Level Life Cover, Life Cover Plus: always life cover, never an extra (the real third schedule)
    if (/absolute\s*protector|disability/i.test(nm)) return 'lsd';
    if (/living\s*lifestyle|severe|critical/i.test(nm)) return 'sev';
    if (/income\s*protector/i.test(nm)) return 'ip';
    return 'extra';
  }
  /* Studio 3.10.11 (item 2, Paul 10/12 09:34): a short benefit name as the schedule prints it (Absolute Protector Plus (OOD), Living Lifestyle Plus (WOL)): the wording after a dash ("- Payable Monthly Within The First 24 Months")
     is dropped, never longer than 45 characters (cut at a word) */
  function benefitShort(nm) {
    var t = String(nm || '').replace(/\s+/g, ' ').trim().split(/\s+[-\u2013]\s+/)[0].trim();
    if (t.length > 45) { t = t.slice(0, 45); t = t.slice(0, t.lastIndexOf(' ') > 20 ? t.lastIndexOf(' ') : 45).trim(); }
    return t;
  }
  function libertyFromText(src) {
    var raw = Array.isArray(src) ? src.join('\n') : String(src || ''); if (!/liberty/i.test(raw)) return null;
    var lines = libDigits(raw).split(/\n/).map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    var flat = function (l) { return l.replace(/\s*\|\s*/g, ' ').replace(/\s+/g, ' ').trim(); };          /* Studio 3.10.7 (the real schedules): pdf.js gives Liberty's text word by word, so headings and labels are matched with ' | ' as a space */
    var lives = [], cur = null, rows = [], inTable = false, all = lines.map(flat).join('\n');
    lines.forEach(function (ln, i) {
      var h = /benefit details\s*[-–:|]?\s*(first|second|1st|2nd)\s+life\s+assured/i.exec(flat(ln));
      if (h) {
        var who = /^(first|1st)/i.test(h[1]) ? 0 : 1, nm = '';
        [flat(ln).slice(h.index + h[0].length)].concat(lines.slice(i + 1, i + 4)).some(function (c) { var m = /\b(MR|MRS|MS|MISS|DR|MEV|MNR)\.?\s+[A-Z][A-Za-z'\- .]+/i.exec(c.replace(/\|/g, ' ')); if (m && !/benefit|option|amount/i.test(m[0])) { nm = m[0].replace(/\s+/g, ' ').trim(); return true; } return false; });
        lives[who] = nm || (who ? 'Second life assured' : 'First life assured'); cur = who; inTable = false; return;
      }
      if (cur === null) return;
      /* the benefit table by its cells: a lone 'R' cell is joined with the amount after it; the name is every cell before the first amount (a name split word by word too) */
      /* Studio 3.10.7 (the real schedules, retest of 7dc023c): ONLY rows of the Benefit/Option Name table count: they start after its heading row and each has an issue date AND a cease date; the table ends at the first line
         without them (a value summary such as Death Value or Terminal Illness Amount, or the Immediate Expenses wording, is never a benefit) */
      if (/benefit\s*\/\s*option\s*name/i.test(flat(ln))) { inTable = true; return; }
      if (!inTable) return;
      if ((flat(ln).match(LIB_DATE) || []).length < 2) {
        /* a short line with no amount and no dates right after a row is that row's name wrapped onto the next line ('First 24 Months'); the table ends only at a line that is clearly not part of it */
        var fl = flat(ln), lastRow = rows.length && rows[rows.length - 1].life === cur && rows[rows.length - 1].inTab ? rows[rows.length - 1] : null;
        if (lastRow && !/R\s?\d/.test(fl) && !/\d{2,}/.test(fl.replace(/\b(?:first|within)\s+\d+\s+(?:days?|weeks?|months?|years?)\b/ig, '')) && fl.split(' ').length <= 6 && !/benefit\s+details|immediate\s+expenses|death\s+value|terminal\s+illness|beneficiar|page\s*\d|premium|total|life\s+assured/i.test(fl)) { lastRow.name = (lastRow.name + ' ' + fl).replace(/\s+/g, ' ').trim(); lastRow.kind = libKind(lastRow.name); return; }
        inTable = false; return;
      }
      var cl = ln.split(/\s*\|\s*/), cells = [];
      for (var k = 0; k < cl.length; k++) {          // an amount split over cells ('R | 1 | 214 | 097.94', 'R | 3 333.33 p.m.') is one cell
        if (/^R$/i.test(cl[k]) || (/^R\s?\d{1,3}$/.test(cl[k]) && k + 1 < cl.length && /^\d{3}/.test(cl[k + 1]))) { var amt0 = cl[k].replace(/^R\s?/i, ''), j = k + 1; while (j < cl.length && /^\d{1,3}(?:[.,]\d{2})?(?:\s*p\.?m\.?)?$|^\d{1,3}(?: \d{3})*(?:[.,]\d{2})(?:\s*p\.?m\.?)?$/.test(cl[j])) { amt0 += (amt0 ? ' ' : '') + cl[j]; j++; if (/[.,]\d{2}/.test(cl[j - 1])) break; } if (amt0) { cells.push('R ' + amt0.trim()); k = j - 1; continue; } }
        cells.push(cl[k]);
      }
      var at = -1; cells.some(function (c, k) { if (/^R\s?\d/.test(c)) { at = k; return true; } return false; });
      if (at < 1) return;
      var name = cells.slice(0, at).join(' ').replace(/\s+/g, ' ').trim(), amt = libMoney(cells[at]);
      if (!name || amt === null || /benefit\s*\/?\s*option|total|premium|death\s+value|terminal\s+illness\s+amount|immediate\s+expenses/i.test(name)) return;
      var rest = cells.slice(at + 1).join(' | '), dates = rest.match(LIB_DATE) || [], wait = /(\d+)\s*(day|week|month)s?/i.exec(rest.replace(LIB_DATE, ' '));          // the waiting period from the cells after the amount
      rows.push({ inTab: true, life: cur, name: name, kind: libKind(name), amount: amt, issue: dates[0] || '', cease: dates[1] || '', waiting: wait ? wait[1] + ' ' + wait[2].toLowerCase() + (wait[1] === '1' ? '' : 's') : '' });
    });
    if (!rows.length) return null;
    var joint = lives.filter(Boolean).length > 1 && rows.some(function (r) { return r.life === 1; });
    var out = { docKind: 'personal policy', insurer: 'Liberty', lines: [], extras: [], benefits: {} };
    var pn = /policy\s*(?:number|no\.?)[\s:|]*([0-9]{6,12})/i.exec(all); if (pn) out.policyNo = pn[1];
    { var src0 = Array.isArray(src) ? src : String(src || '').split(/\r?\n/), ohl = src0.map(function (l) { return libDigits(String(l || '')).replace(/\s*\|\s*/g, ' ').replace(/\s+/g, ' ').trim(); }).filter(function (l) { return /^(?:w:\s*)?policy\s*holder\b/i.test(l) && !/^(?:w:\s*)?policy\s*holder\s+(?:details|address|information|particulars)\b/i.test(l); })[0];          /* Studio 3.10.8 (re-audit 1): the line that starts Policyholder, never its Details / Address heading */
      if (ohl) { var onm = ohl.replace(/^(?:w:\s*)?policy\s*holder\s*:?\s*/i, '').split(/\s+(?=(?:id|identity|date|policy|address|tel|cell|e-?mail)\b)/i)[0].trim(); if (onm && /[a-z]/i.test(onm) && !/^\d/.test(onm)) out.owner = onm; } }          /* Studio 3.10.8 (audit 4): who holds the policy (personal or business is decided by it) */
    var dc = /(?:date[\s|]+of[\s|]+commencement|commencement[\s|]+date|policy[\s|]+start[\s|]+date|inception[\s|]+date)[\s:|]*(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/i.exec(all); if (dc) out.doc = ('0' + dc[1]).slice(-2) + '/' + ('0' + dc[2]).slice(-2) + '/' + dc[3];          /* Studio 3.10.8 (audit 4): the schedule's Date of Commencement */
    var pr = /(?:total\s+)?(?:monthly\s+)?premium[^R\n]{0,40}(R\s?[\d , ]+(?:[.,]\d{2})?)/i.exec(all); if (pr) out.premium = libMoney(pr[1]);
    var dc = /(?:commencement|start|inception)\s*date[^\d\n]{0,20}(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4})/i.exec(all); if (dc) out.doc = dc[1].replace(/[.\-]/g, '/');
    var pd = /product\s*(?:name|type)?[\s:|]+([A-Za-z][A-Za-z ()&-]{2,60})/i.exec(all); if (pd) out.product = pd[1].trim();
    var abi = /benefit\s*(?:increase|escalation|growth)[^%\n]{0,40}?(\d+(?:[.,]\d+)?)\s*%/i.exec(all); if (abi) out.abi = Number(abi[1].replace(',', '.'));          // ABI: the yearly benefit increase as printed
    var aci = /premium\s*(?:increase|escalation|pattern)[^%\n]{0,40}?(\d+(?:[.,]\d+)?)\s*%([^\n|]{0,30})/i.exec(all); if (aci) { out.aci = Number(aci[1].replace(',', '.')); out.aciText = (aci[1].replace(',', '.') + '%' + (/age/i.test(aci[2]) ? ' + age rated' : ' fixed')); }          // ACI: the yearly premium increase as printed
    if (!aci) { var acw = /automatic\s+premium\s+increase\s*(?:\(aci\))?[\s:|]+([^\n|]{3,80})/i.exec(all); if (acw) { var w = acw[1].replace(/\s+on\s+(?:the\s+)?policy(?:\s+anniversary)?\s*$/i, '').trim().toLowerCase(); out.aciText = w.charAt(0).toUpperCase() + w.slice(1); } }          // ACI as printed in words ("Each year with age and benefit increases")
    if (/non[\s-]*smok/i.test(all)) out.rates = 'Non-smoker rates'; else if (/\bsmoker\b/i.test(all)) out.rates = 'Smoker rates';
    out.ceded = /\bceded\b|cession(?!\s*:?\s*(no|none|n\/a))/i.test(all) && !/not ceded|no cession/i.test(all);
    [0, 1].forEach(function (who) {
      var mine = rows.filter(function (r) { return r.life === who; }); if (!mine.length) return;
      var life = joint ? lives[who] : null, l = { type: 'other', label: 'Policy benefits', life: { lump: null }, sev: { lump: null }, lsd: { lump: null }, ip: { monthly: null }, waiting: null };
      if (life) l.lifeAssured = life;
      mine.forEach(function (r) {
        if (r.kind === 'extra') { out.extras.push({ name: r.name, monthly: /protector|income|monthly/i.test(r.name) ? r.amount : null, lump: /protector|income|monthly/i.test(r.name) ? null : r.amount, period: r.waiting ? 'waiting period ' + r.waiting : '', wording: '', lifeAssured: life || '' }); return; }
        if (r.kind === 'ip') { l.ip.monthly = r.amount; if (r.waiting) l.waiting = r.waiting; if (!out.benefits.ip) out.benefits.ip = benefitShort(r.name); return; }
        if (!out.benefits[r.kind]) out.benefits[r.kind] = benefitShort(r.name);          /* Studio 3.10.11 (item 2): the benefit's name as the schedule prints it, short, under its amount */
        l[r.kind].lump = r.amount; if (!l.term && r.cease) l.term = /9999$/.test(r.cease) ? calc.WOL : 'to ' + r.cease;          // 99/99/9999: no cease date, whole of life
      });
      out.lines.push(l);
    });
    if (joint) out.joint = { lives: lives.filter(Boolean), premiumPerLife: null };
    out.readLocal = true;
    return out;
  }
  /* Studio 3.10.16 (item 1, Paul's rule A9): when several classic overviews give a figure for the same item, the LATEST overview's figure is used; each overview's figure is kept on the line (ovFigs { <cell>: [ { v, file, date } ] })
     so the Checks panel names an older overview that printed a different figure (both figures, both dates) */
  function ovFig(l, key, v, file, d) {
    l.ovFigs = l.ovFigs && typeof l.ovFigs === 'object' ? l.ovFigs : {}; var list = Array.isArray(l.ovFigs[key]) ? l.ovFigs[key] : (l.ovFigs[key] = []);
    var had = list.filter(function (x) { return x && x.file === String(file); })[0]; if (had) { had.v = v; had.date = d; } else list.push({ v: v, file: String(file), date: d });
  }
  function applyOldFigures(state, data, file, fileDate) {
    data = data || {}; var d = dmy(data.date) || fileDate || '', word = oldWord(file), filled = [], blocks = Array.isArray(data.blocks) ? data.blocks : [];
    var pols = calc.active(state.blocks.policies.items), fnas = [], qs = [];
    schema.QUOTE_KINDS.forEach(function (k) { calc.quotes(state, schema.blockOfQuote[k]).forEach(function (q) { ((q.kind === 'fna' || q.kind === 'svfna') ? fnas : qs).push(q); }); });
    var owners = pols.map(function (o) { return { o: o, peers: pols }; }).concat(fnas.map(function (o) { return { o: o, peers: fnas }; }), qs.map(function (o) { return { o: o, peers: qs }; }));
    owners.forEach(function (ow) {
      var bf = blockFor(blocks, ow); if (!bf) return; var b = bf.b;
      calc.activeLines(ow.o).forEach(function (l) {
        if (l.type === 'household' && !ow.o.kind && s(b.householdWaiting) && l.ip && typeof l.ip === 'object' && calc.isNum(l.ip.monthly) && l.ip.monthly > 0 && (l.waiting == null || l.waiting === 'N/A' || String(l.waiting).trim() === '' || l.waiting === 'Not found') && !(l.oldsrc && l.oldsrc.waiting)) { l.waiting = s(b.householdWaiting); l.oldsrc = l.oldsrc || {}; l.oldsrc.waiting = { file: String(file), date: d }; if (!(l.st === 'confirmed' && l.by === 'person')) { l.st = 'verify'; delete l.match; } filled.push(l); return; }          // Studio 3.5: the household waiting period the schedule left out
        var keys = OLD_KEYS[l.type]; if (!keys) return;
        var v = null;
        if (l.type === 'debt' && l.debt && calc.foreignBank(state, l)) { delete l.bank; if (l.via) delete l.via.bank; }          /* Studio 3.5.6 (item 7): another debt's bank carried by an older version gives way to the overview's bank for THIS debt */
        if (l.type === 'debt' && !s(l.bank) && l.debt) {          /* Studio 3.5.4 (item 5): a debt with no bank takes the bank the newest overview prints for the SAME debt (never another debt's) */
          var bd = (Array.isArray(b.debts) ? b.debts : []).filter(function (x) { return x && s(x.bank) && s(x.name) && (calc.sameDebtName(s(x.name), l.debt) || (!!l.docDebt && calc.sameDebtName(s(x.name), l.docDebt))); });
          if (bd.length === 1) { l.bank = s(bd[0].bank); l.oldsrc = l.oldsrc || {}; l.oldsrc.bank = { file: String(file), date: d }; if (filled.indexOf(l) < 0) filled.push(l); }
        }
        if (l.type === 'debt') { var dd = (Array.isArray(b.debts) ? b.debts : []).filter(function (x) { return x && calc.isNum(n(x.instalment)) && s(x.name) && l.debt && (calc.sameDebtName(s(x.name), l.debt) || (!!l.docDebt && calc.sameDebtName(s(x.name), l.docDebt))); })[0];
          /* Studio 3.10.2: the overview may name the one debt differently from the schedule (Bond - <town> against House - <town>): with ONE debt in the block and ONE debt line on this policy or quote, they are the same debt */
          if (!dd) { var one = (Array.isArray(b.debts) ? b.debts : []).filter(function (x) { return x && calc.isNum(n(x.instalment)); }), mine = calc.activeLines(ow.o).filter(function (x) { return x.type === 'debt'; }); if (one.length === 1 && (Array.isArray(b.debts) ? b.debts : []).length === 1 && mine.length === 1) dd = one[0]; }
          if (dd) { v = n(dd.instalment); var ffBal = ((state.factFind && state.factFind.facts && state.factFind.facts.debts) || []).filter(function (fd) { return fd && (calc.sameDebtName(s(fd.desc || fd.type), l.debt) || (!!l.docDebt && calc.sameDebtName(s(fd.desc || fd.type), l.docDebt))); }).map(function (fd) { return n(fd.bal); }); if (calc.lumpLike(v, l, ow.o, [n(dd.lump)].concat(ffBal))) v = null; if (v === 0 && l.life && calc.isNum(l.life.lump) && l.life.lump > 0) v = null;
            if (ow.peers === pols && !s(l.bank) && s(dd.bank)) { l.bank = s(dd.bank); l.oldsrc = l.oldsrc || {}; l.oldsrc.bank = { file: String(file), date: d }; if (filled.indexOf(l) < 0) filled.push(l); } } }          /* Studio 3.10.36 (c): a current policy's debt takes its bank WITH its instalment, from the same document of its time (also when the names differ and it is the one debt) */          /* Studio 3.10.35 (item 6): an overview's R0 beside the lump sum is not an instalment */          /* Studio 3.10.17 (g): a cover amount is never the instalment */
        else if (calc.isNum(n(b.deathIncomePortion))) v = n(b.deathIncomePortion);
        if (!calc.isNum(v)) return;
        if (!isFF(file)) { var w0 = l.oldsrc && l.oldsrc[keys[0]], cv0 = cellGet(l, keys[0]); if (w0 && w0.file && w0.kind !== 'factfind-json' && !isFF(w0.file) && w0.file !== String(file) && calc.isNum(cv0) && !(l.ovFigs && Array.isArray(l.ovFigs[keys[0]]) && l.ovFigs[keys[0]].some(function (x) { return x && x.file === w0.file; }))) ovFig(l, keys[0], cv0, w0.file, w0.date);          // the figure an earlier Load took from another overview
          ovFig(l, keys[0], v, file, d); }          /* Studio 3.10.16 (item 1, rule A9): what each classic overview printed for this line, so an older one that differs is named */
        var did = false;
        /* Studio 3.10.5 (Paul 08/12 18:34, 1a): a debt's Monthly instalment has two references: the Fact Find (first) and the newest classic overview. The overview's figure is kept on the line (ovInst) so a difference from the
           Fact Find is checked; it fills the box only when the Fact Find has none for this debt, and then it replaces the quote's own figure (the quote's recover-from cover is never the instalment). An older Fact Find PDF keeps the old rule. */
        if (l.type === 'debt' && !isFF(file)) {
          if (!(l.ovInst && calc.isNum(l.ovInst.v) && l.ovInst.file !== String(file) && oldDkey(l.ovInst.date) > oldDkey(d))) l.ovInst = { v: v, file: String(file), date: d };          // Studio 3.10.25 (item 4): a newer overview's figure stays when an older one is read
          var ffHas = l.oldsrc && ['life.monthly', 'lsd.monthly'].some(function (k) { return l.oldsrc[k] && l.oldsrc[k].kind === 'factfind-json'; });
          if (ffHas || l.paidBy === 'spouse') return;
          keys.forEach(function (key) {
            var p = key.split('.'), c = l[p[0]]; if (!c || typeof c !== 'object' || c.monthly === 'N/A') return;
            var was = l.oldsrc && l.oldsrc[key]; if (was && was.file && !isFF(was.file) && oldDkey(d) < oldDkey(was.date)) return;          // a newer overview's figure stays
            if (calc.isNum(c[p[1]]) && Math.abs(c[p[1]] - v) < 0.005 && was) return;
            c[p[1]] = v; l.oldsrc = l.oldsrc || {}; l.oldsrc[key] = { file: String(file), date: d }; if (bf.proof) l.oldsrc[key].proof = PROOF(bf.proof);
            if (l.via) { delete l.via[key]; if (!Object.keys(l.via).length) delete l.via; }
            did = true;
          });
          if (l.oldv) delete l.oldv;
          if (did) { if (!(l.st === 'confirmed' && l.by === 'person')) { l.st = 'verify'; delete l.match; } filled.push(l); }
          return;
        }
        keys.forEach(function (key) {
          if (!oldMissing(l, key, d, file, !!ow.o.kind)) return;          /* Studio 3.10 (item 4): only a MISSING figure is looked up; a policy's printed R0 stays N/A (Paul's 3.8.1 ruling) */
          var p = key.split('.'); if (!l[p[0]] || typeof l[p[0]] !== 'object') l[p[0]] = {};
          l[p[0]][p[1]] = v; l.oldsrc = l.oldsrc || {}; l.oldsrc[key] = { file: String(file), date: d }; if (bf.proof) l.oldsrc[key].proof = PROOF(bf.proof);
          if (l.via) { delete l.via[key]; if (!Object.keys(l.via).length) delete l.via; }          // no reference text on the table
          did = true;
        });
        if (l.oldv) delete l.oldv;
        if (did) { if (!(l.st === 'confirmed' && l.by === 'person')) { l.st = 'verify'; delete l.match; } filled.push(l); }
      });
      oldExtras(ow.o, b, file, d, filled, state);
      /* Studio 3.10.13 (item 1, Paul's rule): the overview's Premium structure fills an EMPTY ACI box of the policy whose number its block prints (never a box Paul typed; a schedule or report that words the ACI comes first) */
      if (!ow.o.kind && bf.num && s(b.aciText) && !s(ow.o.aciText) && !calc.isNum(ow.o.aci) && !(ow.o.typed && (ow.o.typed.aciText || ow.o.typed.aci))) { ow.o.aciText = s(b.aciText); ow.o.aciFrom = { kind: 'oldfig', file: String(file), date: d }; if (filled.indexOf(ow.o) < 0) filled.push(ow.o); }
      if (!ow.o.kind && !isFF(file) && d) {          /* Studio 3.10.8 (Paul 13:04): a classic overview's policy block is one more source (also this review's own); per figure the latest-dated wins */
        var ov = { life: n(b.life), sev: n(b.sev), lsd: n(b.lsd), ip: ownRowIp(b, ow.o, state), waiting: null, premium: n(b.premium), aci: null, aciText: s(b.aciText) || null, abi: n(b.abi), extras: (Array.isArray(b.extras) ? b.extras : []).filter(function (x) { return x && s(x.name) && ownExtra(x, ow.o, state); }).map(function (x) { return { name: s(x.name), monthly: n(x.monthly), lump: n(x.lump) }; }) };
        calc.addFigSrc(ow.o, { kind: 'oldfig', date: d, file: String(file), v: ov }); if (calc.settleLatest(state, ow.o) && filled.indexOf(ow.o) < 0) filled.push(ow.o);
      }
    });
    var wl = data.will && typeof data.will === 'object' ? fillWill(state, data.will, file, 'oldfig') : null; if (wl) filled.push(wl);          // Studio 3.7 (item 9)
    if (!isFF(file)) oldReturns(state, data.investments, d).forEach(function (it) { filled.push(it); });          // Studio 3.10.25 (item 2)
    return { filled: filled, word: word, date: d };
  }
  /* Studio 3.10.25 (item 2, WR Skills Fixes 1, Paul's GO 12/12 17:26): an investment, RA or fund with no rate of return from its statement or Astute takes the one the classic overview prints for the SAME policy number (its folder's,
     statement's or Astute's number), with the basis "Classic overview dd/mm/yyyy"; words printed instead of a figure ("Awaiting from <provider>") are kept as printed, with no figure. A rate a statement, Astute or Paul gave is never
     replaced. Returns the items it filled. */
  /* Studio 3.10.27 (Paul's rule 12/12 20:23: the rate of return comes from whichever source is NEWEST): the date of the document a rate came from: its own document date (a provider's IRR letter by its letter date, never the end
     of its rate period), else the load's date, else the date in its file name, else its value date. */
  function rateDocDate(data, file, o) { data = data || {}; return dmy(data.statementDate) || dmy(data.letterDate) || dmy(data.docDate) || dmy(o && o.date) || ((classify(String(file || '')) || {}).date || '') || dmy(data.valueDate) || null; }
  function dkey(v) { var m = /(\d{1,2})\D(\d{1,2})\D(\d{2,4})/.exec(String(v || '')); if (!m) return 0; var y = +m[3]; if (y < 100) y += 2000; return y * 10000 + (+m[2]) * 100 + (+m[1]); }
  /* the date of the rate an item holds now: its own returnDate; "Classic overview dd/mm/yyyy"; else (a file saved before 3.10.27) the statement's date, its value source's date or its value date */
  function rateHeldDate(it) { var m = /^Classic overview (\d{1,2}\/\d{1,2}\/\d{4})/.exec(String(it.returnBasis || '')); return it.returnDate || (m ? m[1] : '') || it.statementDate || (it.valueSource && it.valueSource.date) || it.valueDate || ''; }
  function oldReturns(state, rows, date) {
    var k = function (v) { return String(v == null ? '' : v).replace(/[^0-9a-z]/gi, '').toLowerCase().replace(/^0+/, ''); }, out = [];
    var items = calc.active(state.blocks.investments.items).concat(calc.active(state.blocks.group.items).filter(function (g) { return g.kind !== 'risk'; }));
    (Array.isArray(rows) ? rows : []).forEach(function (r) {
      var pn = k(r && r.policyNo); if (pn.length < 4) return;
      var hit = items.filter(function (i) { return k(i.policyNo) === pn || (!!i.astuteNo && k(i.astuteNo) === pn) || (!!i.memberNo && k(i.memberNo) === pn); }); if (hit.length !== 1) return;
      var it = hit[0], mine = /^Classic overview /.test(String(it.returnBasis || ''));
      if (it.typed && it.typed.returnRate) return;          // a rate the adviser typed always stays
      /* Studio 3.10.27 (Paul 12/12 20:23): a rate from another document is replaced when the classic overview is NEWER than that document; an older or undated classic overview never replaces it */
      if (calc.isNum(it.returnRate) && !mine && !(dkey(date) && dkey(date) > dkey(rateHeldDate(it)))) return;
      var v = n(r.returnRate), txt = s(r.returnText);
      if (calc.isNum(v)) { it.returnRate = v; it.returnBasis = 'Classic overview' + (date ? ' ' + date : ''); if (date) it.returnDate = date; else delete it.returnDate; out.push(it); }
      else if (txt && !calc.isNum(it.returnRate) && (!s(it.returnBasis) || mine || /^awaiting/i.test(String(it.returnBasis || '')))) { it.returnRate = null; it.returnBasis = txt; out.push(it); }
    });
    return out;
  }
  /* Studio 3.7 (Paul, 04/12/2026, item 9): a Capital Legacy will (its number, start date and premium) found in the client's documents or an older overview fills the EMPTY boxes of the will line (block 11), amber until checked; nothing
     typed or checked is replaced. Returns the will item when something was filled, else null. */
  function fillWill(state, info, file, kind) {
    info = info || {}; var it = (state.blocks.other.items || []).filter(function (x) { return x && x.key === 'will' && !x.removed; })[0]; if (!it) return null;
    var co = s(info.company || info.insurer), no = s(info.policyNo), sd = dmy(info.startDate || info.doc), pr = n(info.premium), did = false;
    if (!co && !no) return null;
    if (it.st === 'confirmed' && it.by === 'person') return null;
    var empty = function (v) { return v === null || v === undefined || String(v).trim() === ''; };
    if (co && empty(it.company)) { it.company = co; did = true; }
    if (no && empty(it.policyNo)) { it.policyNo = no; did = true; }
    if (sd && empty(it.startDate)) { it.startDate = sd; did = true; }
    /* Studio 3.10.36 (C5, the Fix Skills chat's sweep): the NEWEST classic overview's premium wins over one an OLDER classic overview gave ('WR Overview - 20.11.26' R212.82 over '23.02.24' R191.01) */
    var fk = function (f) { var m = /(\d{1,2})[.\-_](\d{1,2})[.\-_](\d{2,4})/.exec(String(f || '')); if (!m) return 0; var y = +m[3]; if (y < 100) y += 2000; return y * 10000 + (+m[2]) * 100 + (+m[1]); };
    var olderOv = function (x, from) { return kind === 'oldfig' && calc.isNum(pr) && calc.isNum(x.premium) && Math.abs(x.premium - pr) >= 0.005 && /classic overview|overview/i.test(String(from || '')) && (fk(from) ? fk(file) > fk(from) : fk(file) > 0); };          // Studio 3.10.37 (4): an UNDATED overview's figure gives way to any dated one
    if (calc.isNum(pr) && (!calc.isNum(it.premium) || olderOv(it, it.src && it.src.kind === 'oldfig' ? 'overview ' + it.src.file : ''))) { it.premium = pr; did = true; }
    /* Studio 3.10.32 (item 12): the Capital Legacy plan (the legacy row) takes the premium and start date the classic overview prints when nothing gave them */
    var lg = (state.blocks.other.items || []).filter(function (x) { return x && x.key === 'legacy' && !x.removed; })[0];
    if (lg && !(lg.st === 'confirmed' && lg.by === 'person') && (/capital\s*legacy|^cl\b/i.test(String(co || '')) || (lg.company && co && calc.norm(calc.tradeName(lg.company)) === calc.norm(calc.tradeName(co))))) {
      var lgd = false, newer = olderOv(lg, lg.via && lg.via.premium); if (calc.isNum(pr) && (!calc.isNum(lg.premium) || newer)) { lg.premium = pr; lgd = true; if (newer) { lg.via = lg.via || {}; lg.via.premium = 'from the classic overview ' + String(file || ''); } } if (sd && empty(lg.startDate)) { lg.startDate = sd; lgd = true; }
      if (lgd) { lg.via = lg.via || {}; lg.via.premium = lg.via.premium || ('from ' + (kind === 'oldfig' ? 'the classic overview' : 'the will document') + ' ' + String(file || '')); did = true; }
    }
    if (!did) return null;
    it.st = 'verify'; it.by = 'page'; it.src = srcOf(kind === 'oldfig' ? 'oldfig' : 'schedule', file); return it;
  }
  var settleOldv = calc.settleOldv;
  /* What an old overview saved as Excel (.xlsx) says, as plain text for the reading: the zip is read in the page, never changed. inflate(bytes) gives a promise of the raw-deflated bytes (DecompressionStream in the browser). */
  function zipEntries(u8) {
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), i = u8.length - 22, out = [];
    while (i >= 0 && dv.getUint32(i, true) !== 0x06054b50) i--;
    if (i < 0) return out;
    var cnt = dv.getUint16(i + 10, true), off = dv.getUint32(i + 16, true), td = new TextDecoder();
    for (var k = 0; k < cnt; k++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      var method = dv.getUint16(off + 10, true), csize = dv.getUint32(off + 20, true), nlen = dv.getUint16(off + 28, true), elen = dv.getUint16(off + 30, true), clen = dv.getUint16(off + 32, true), lho = dv.getUint32(off + 42, true);
      var name = td.decode(u8.subarray(off + 46, off + 46 + nlen)), start = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
      out.push({ name: name, method: method, data: u8.subarray(start, start + csize) }); off += 46 + nlen + elen + clen;
    }
    return out;
  }
  function xmlText(t) { return String(t).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&'); }
  function xlsxText(buf, inflate) {
    var u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf), es = zipEntries(u8), td = new TextDecoder();
    var dec = function (e) { return e.method === 0 ? Promise.resolve(e.data) : Promise.resolve(inflate(e.data)).then(function (b) { return b instanceof Uint8Array ? b : new Uint8Array(b); }); };
    var ss = es.filter(function (e) { return e.name === 'xl/sharedStrings.xml'; })[0], sheets = es.filter(function (e) { return /^xl\/worksheets\/sheet\d+\.xml$/.test(e.name); });
    if (!sheets.length) return Promise.resolve('');
    return Promise.all([ss ? dec(ss) : null].concat(sheets.map(dec))).then(function (parts) {
      var strings = []; if (parts[0]) td.decode(parts[0]).replace(/<si>([\s\S]*?)<\/si>/g, function (m, a) { strings.push(xmlText(a)); return m; });
      return parts.slice(1).map(function (p) {
        var rows = []; td.decode(p).replace(/<row[^>]*>([\s\S]*?)<\/row>/g, function (m, r) {
          var cells = []; r.replace(/<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, function (mm, at, inner) { inner = inner || ''; var v = /<v>([\s\S]*?)<\/v>/.exec(inner), t = /t="([^"]+)"/.exec(at), val = v ? v[1] : ((/<t[^>]*>([\s\S]*?)<\/t>/.exec(inner) || [])[1] || ''); if (t && t[1] === 's') val = strings[+val] || ''; val = xmlText(val).trim(); if (val) cells.push(val); return mm; });
          if (cells.length) rows.push(cells.join(' | ')); return m;
        });
        return rows.join('\n');
      }).join('\n\n');
    });
  }
  function isEmptyRead(block, data) {
    if (!data || typeof data !== 'object') return true;
    var has = function (v) { return v !== undefined && v !== null && v !== '' && !(typeof v === 'number' && !isFinite(v)); };
    var kind = SPEC_OF[block];
    if (kind === 'oldfig') return !(data.will && typeof data.will === 'object' && (s(data.will.policyNo) || s(data.will.company))) && !(Array.isArray(data.blocks) &&          /* Studio 3.7 (item 9): a will number alone is something read */ (Array.isArray(data.investments) && data.investments.some(function (r) { return r && (calc.isNum(n(r.returnRate)) || s(r.returnText)); })) || data.blocks.some(function (b) { return b && ((Array.isArray(b.debts) && b.debts.some(function (d) { return d && (calc.isNum(n(d.instalment)) || s(d.bank)); })) || calc.isNum(n(b.deathIncomePortion))); }));
    if (kind === 'quote') return !(data.lines && data.lines.length) && !has(data.premium);
    if (kind === 'proposal') return !has(data.lump) && !has(data.monthly) && !has(data.netInvested);
    if (kind === 'goal') return !has(data.currentValuePm) && !has(data.futureValuePm) && !has(data.premium);
    if (kind === 'cmp') return !(data.rows && data.rows.length) && !has(data.reason);
    if (kind === 'ffnotes') return !(data.items && typeof data.items === 'object' && Object.keys(data.items).some(function (k) { var d = data.items[k]; return d && typeof d === 'object' && (has(d.company) || has(d.product) || has(d.premium)); }));
    if (kind === 'followup') return !(data.items && typeof data.items === 'object' && Object.keys(data.items).some(function (k) { return has(data.items[k]); })) && !(data.budget && n(data.budget.amount) > 0);
    if (kind === 'astute') return !(data.investments && data.investments.length) && !(data.policies && data.policies.length) && !(data.group && data.group.length) && !has(data.reportDate);
    if (kind === 'counterletter') return !(data.cells && data.cells.length) && !(data.exclusions && data.exclusions.length) && !has(data.revPremium) && !has(data.origPremium);
    if (kind === 'uwemail') return !has(data.reason);
    if (kind === 'bremail') return !(data.quotes && data.quotes.some && data.quotes.some(function (e) { return e && calc.isNum(n(e.deathIncomePortion)); }));
    return !Object.keys(data).some(function (k) { return has(data[k]) && typeof data[k] !== 'object'; }) && !Object.keys(data).some(function (k) { var v = data[k]; return v && typeof v === 'object' && Object.keys(v).some(function (j) { return has(v[j]); }); });
  }

  /* Studio 3.10.5 (Paul 08/12 18:39, item 4): BrightRock's "Cession confirmation letter - <client> - <policy no> - <service request no>.pdf", read on this computer from its text (no key): the date, the service request number, the bond
     or loan account number, full or partial, the bank, each benefit ceded with its amount, the policy number. Returns null when the text is not such a letter. */
  function isCessionName(name) { return /cession/i.test(String(name || '')) && /\.pdf$/i.test(String(name || '')); }
  function cessionFromText(text) {
    /* Studio 3.10.5 (the Fix Skills chat's test on the real letter): the page reads a PDF as lines of cells (OV.view.pdfLines: "label: | value"); a value sits in the next cell, the policy number in the line AFTER
       "This policy covers: | Policy number", an amount may have spaces inside its digits ("R 7 7 000.00 ( 1. 23 %)"), a benefit's name runs onto the next line. A plain text is read as one line. */
    var lines = Array.isArray(text) ? text.map(function (x) { return String(x == null ? '' : x); }) : String(text || '').split(/\r?\n/);
    var t = lines.join(' \n ').replace(/\s*\|\s*/g, ' ').replace(/\s+/g, ' ').trim(); if (!/cession|ceded/i.test(t)) return null;
    t = t.replace(/R\s?((?:\d\s?){1,9}(?:[ ,]\s?\d\s?\d\s?\d)*(?:\s?\.\s?\d\s?\d)?)(?=\s|\(|$)/g, function (m, d) { return 'R' + d.replace(/\s+/g, ''); }).replace(/\(\s*([\d.\s]+?)\s*%\s*\)/g, function (m, d) { return '(' + d.replace(/\s+/g, '') + '%)'; });
    var mo = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 }, pad = function (x) { return (x < 10 ? '0' : '') + x; };
    var date = '', m1 = /\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})\b/i.exec(t), m2 = /\b(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})\b/.exec(t);
    if (m1 && (!m2 || m1.index < m2.index)) date = pad(+m1[1]) + '/' + pad(mo[m1[2].slice(0, 3).toLowerCase()]) + '/' + m1[3]; else if (m2) date = pad(+m2[1]) + '/' + pad(+m2[2]) + '/' + m2[3];
    var get = function (re) { var m = re.exec(t); return m ? m[1].replace(/\s+/g, '').trim() : ''; };
    var srn = get(/service request (?:number|no\.?)\s*:?\s*([A-Z0-9][A-Z0-9-]{3,})/i), account = get(/(?:bond|loan)\s*(?:\/\s*loan)?\s*account (?:number|no\.?)\s*:?\s*([A-Z]{0,4}[0-9][0-9 -]{2,}[0-9]|[A-Z0-9][A-Z0-9-]{3,})/i);
    var policyNo = get(/policy (?:number|no\.?)\s*:?\s*([0-9]{5,})/i);
    if (!policyNo) lines.forEach(function (ln, k) {          // "This policy covers: | Policy number" and, on the next line, "<name> | 700111222"
      if (policyNo || !/policy (?:number|no)/i.test(ln) || /\d{5,}/.test(ln)) return;
      var nx = String(lines[k + 1] || '').split('|').map(function (c) { return c.trim(); }), hit = nx.filter(function (c) { return /^\d{5,}$/.test(c.replace(/\s+/g, '')); }).pop();
      if (hit) policyNo = hit.replace(/\s+/g, '');
    });
    var bank = '', mb = /ceded\b[^.]{0,40}?\bto\s+([A-Z][^.;:]{1,80}?)\s*\./.exec(t) || /\band\s+((?:The\s+)?[A-Z][A-Za-z&' ]{1,60}?(?:Bank|Limited|Ltd)[A-Za-z ]{0,40}?)(?=\s*(?:We confirm|\.|$))/.exec(t);
    if (mb) bank = mb[1].replace(/\s+/g, ' ').replace(/[ ,]+$/, '').trim();
    var kind = /partial\s+cession/i.test(t) ? 'partial' : 'full';
    var benefits = [], re = /R(\d[\d,]*(?:\.\d{2})?)\s*(?:\((\d+(?:\.\d+)?)%\))?\s*of\s+(?:the\s+|your\s+)?([A-Za-z][A-Za-z ]{2,40}?)\s+benefit/gi, mm;
    while ((mm = re.exec(t))) benefits.push({ name: mm[3].trim().replace(/^./, function (c) { return c.toUpperCase(); }), amount: parseFloat(mm[1].replace(/,/g, '')), pct: mm[2] ? parseFloat(mm[2]) : null });
    if (!policyNo && !bank && !benefits.length) return null;
    return { date: date, srn: srn, account: account, policyNo: policyNo, bank: bank, kind: kind, benefits: benefits };
  }

  /* attaches a read letter to the overview's policy whose number it prints (never by name); a letter whose policy is not on this overview is kept in settings.cessionsLoose for its check. Returns { item, line, loose, msg }. */
  function applyCession(state, data, file) {
    data = data || {}; var key = function (x) { return String(x == null ? '' : x).replace(/[^0-9a-z]/gi, '').toLowerCase().replace(/^0+/, ''); }, k = key(data.policyNo);
    var rec = { file: String(file || ''), date: data.date || '', srn: data.srn || '', account: data.account || '', policyNo: data.policyNo || '', bank: data.bank || '', kind: data.kind || '', benefits: data.benefits || [], st: 'verify', by: 'page' };
    var it = k.length >= 5 ? calc.active(state.blocks.policies.items).filter(function (x) { return key(x.policyNo) === k; })[0] : null;
    state.settings = state.settings || {};
    if (!it) {
      var lo = state.settings.cessionsLoose = (state.settings.cessionsLoose || []).filter(function (x) { return x.file !== rec.file; }); lo.push(rec);
      return { loose: true, msg: (file || 'A cession letter') + ': its policy number (' + (data.policyNo || 'not printed') + ') is not on this overview; it was not attached.' };
    }
    if (state.settings.cessionsLoose) state.settings.cessionsLoose = state.settings.cessionsLoose.filter(function (x) { return x.file !== rec.file; });
    it.cessions = (Array.isArray(it.cessions) ? it.cessions : []).filter(function (x) { return x.file !== rec.file; }); it.cessions.push(rec);
    var hit = calc.activeLines(it).filter(function (l) { return !!calc.cessionFor({ cessions: [rec] }, l); })[0];
    return { item: it, line: hit || null, msg: (file || 'A cession letter') + ': attached to ' + calc.nameNo(it.insurer, it.policyNo) + (hit ? ' (' + (hit.debt || 'a debt') + ', ' + rec.bank + ')' : '; no debt line on it matches ' + (rec.bank || 'its bank') + ' and the amount ceded') + '.' };
  }
  /* Studio 3.10.25 (item 6, WR Skills Fixes 1): a quote whose file is no longer in the client's folder and that an amended quote of the same kind on the same policy (same insurer) replaced, the amended one dated later and still on file, never
     shows: it is kept in the file, marked removed (Undo brings it back), and the Load says so once. here: the names of the files found by the Load. */
  function goneQuotes(state, here, opts) {
    here = here || {}; opts = opts || {}; var out = [], dk = function (q) { var d = schema.parseDMY(q && q.date); return d ? d.y * 10000 + d.m * 100 + d.d : 0; };
    var pol = function (q) { return q && q.onPolicy ? String(q.onPolicy.id || q.onPolicy.number || '') : ''; }, ins = function (q) { return String((q && q.insurer) || '').trim().toLowerCase(); };
    var all = calc.rawAll(state).filter(function (q) { return q && !q.removed && !q.counterOf; });
    all.forEach(function (q) {
      var f = q.src && q.src.file; if (!f || here[f]) return;
      var k = dk(q), nw = all.filter(function (x) { return x !== q && x.kind === q.kind && pol(x) === pol(q) && (!ins(q) || !ins(x) || ins(q) === ins(x)) && x.src && x.src.file && here[x.src.file] && dk(x) > k; })[0];
      /* Studio 3.10.45 (Paul's rule 15/12 07:22: 'If we don't want it, we remove it from the folder and then we don't want it in the Overview'): a quote read before from a file that is no longer in the client's folder is
         removed on Load (kept in the file), with one Checks line, also with no amended quote to replace it; only on a full folder search (opts.full), never a quote typed by hand, a counter offer or one carried from last review */
      if (!nw) {
        if (!opts.full || q.fromReview || (q.src && /^(factfind|oldfig|previous|bremail|email)$/.test(String(q.src.kind || '')))) return;
        if (q.signedFile && here[q.signedFile]) return;
        q.removed = true; q.goneFile = true;
        var who = calc.quoteHeading ? calc.quoteHeading(q, state) : (q.number || f), fx = state.guardFix = Array.isArray(state.guardFix) ? state.guardFix : [];
        if (!fx.some(function (y) { return y.kind === 'gonequote' && y.id === q.id; })) fx.push({ kind: 'gonequote', block: schema.blockOfQuote[q.kind] || null, id: q.id, who: who, text: f + ': no longer in the client\u2019s folder: the quote is removed from the overview (kept in the file).' });
        out.push({ msg: f + ': no longer in the client\u2019s folder: the quote is removed from the overview (kept in the file).', warn: true });
        return;
      }
      q.removed = true; q.goneFile = true; q.replacedById = nw.id;
      out.push({ msg: f + ': no longer in the client\u2019s folder, and the amended quote ' + nw.src.file + ' replaced it: not shown (kept in the file).', warn: false });
    });
    return out;
  }
  /* Studio 3.10.36 (a, the Fix Skills chat's real retest of 3.10.35): a BrightRock review's Cover Proposals of ONE policy are not all FNAs. Their own pages decide first (proposalKind, 3.10.35); as a safety net, among the
     proposals of the same policy and the same date (a missing date matches), the one with the highest premium is the FNA and one whose premium is clearly lower (below 90% of it) is a servicing REDUCED quote. It moves
     with its ticks and status (one quote, never two). Returns [{ quote, fna }] for the Load's messages. */
  function proposalKinds(state, files) {
    var out = [], fa = state && state.blocks && state.blocks.svFna && state.blocks.svFna.quotes, to = state && state.blocks && state.blocks.svReduced && state.blocks.svReduced.quotes;
    if (!Array.isArray(fa) || !Array.isArray(to)) return out;
    /* Studio 3.10.36 (D6): a copy whose NAME says reduced or shortfall ('Quotes (Accepted)\2026\BR_Reduced_-_<cp>_-_...') settles the kind of the proposal with that CP */
    (files || []).forEach(function (f) { var c = classify(String(f && f.name || ''), ((f && f.rel) || []).join(' \\ ')); if (!c || !c.number || (c.block !== 'svReduced' && c.block !== 'svShortfall')) return;
      var q = fa.filter(function (x) { return x && !x.removed && !x.counterOf && qkey(x.number) === qkey(c.number); })[0]; if (!q) return;
      fa.splice(fa.indexOf(q), 1); q.kind = schema.blocksById[c.block].qkind; q.servicing = true; state.blocks[c.block].quotes.push(q); out.push({ quote: q, fna: null, named: true }); });
    var props = fa.filter(function (q) { return q && !q.removed && !q.counterOf && q.src && COVER_PROPOSAL.test(String(q.src.file || '').toLowerCase().replace(/_/g, ' ')) && calc.isNum(q.premium) && q.premium > 0; });
    var pol = function (q) { return q.onPolicy ? String(q.onPolicy.id || qkey(q.onPolicy.number) || '') : ''; }, groups = {};
    props.forEach(function (q) { var k = pol(q); (groups[k] = groups[k] || []).push(q); });
    Object.keys(groups).forEach(function (k) {
      var g = groups[k]; if (g.length < 2) return;
      var top = g.slice().sort(function (a, b) { return b.premium - a.premium; })[0];
      g.forEach(function (q) {
        if (q === top) return;
        if (!calc.sameReview(top.date, q.date)) return;          // Studio 3.10.37 (1): the same policy and the same REVIEW (12/12/2025 and 15/12/2025), not the same day
        if (!(q.premium < top.premium * 0.9)) return;
        fa.splice(fa.indexOf(q), 1); q.kind = 'svreduced'; q.servicing = true; to.push(q); out.push({ quote: q, fna: top });
      });
    });
    return out;
  }
  /* Studio 3.10.36 (D7, the Fix Skills chat's sweep): rule 19 after every Load: an accepted servicing quote declines the Pending servicing quotes on the SAME policy also when they were loaded after the acceptance (a servicing FNA
     of 12/12/2025 stayed Pending beside an accepted change); never a quote Paul decided, never a second acceptance. Returns how many changed. */
  function settleAccepted(state) {
    var n0 = 0; if (!store.autoDecline) return 0;
    /* Studio 3.10.53 (item 2, Paul's rule 16/12 15:07): a servicing quote an earlier version set Not accepted BY ITSELF although it is dated after the accepted quote on its policy is Pending again (it waits for the client's
       signature); never one Paul decided (statusBy person), never one dated on or before an accepted quote */
    if (store.datedAfter) { var accS = calc.rawAll(state).filter(function (q) { return q && !q.removed && !q.counterOf && q.status === 'accepted' && !calc.declined(q) && schema.isServicingKind(q.kind) && q.onPolicy; });
      calc.rawAll(state).forEach(function (x) {
        if (!x || x.removed || x.counterOf || x.status !== 'notaccepted' || x.statusBy !== 'auto' || !schema.isServicingKind(x.kind) || !x.onPolicy) return;
        var same = accS.filter(function (a) { return a !== x && ((a.onPolicy.id && a.onPolicy.id === x.onPolicy.id) || (a.onPolicy.number && calc.sameNo(a.onPolicy.number, x.onPolicy.number))); });
        if (same.length && same.every(function (a) { return store.datedAfter(x, a); })) { x.status = 'pending'; delete x.statusBy; n0++; }
      }); }
    calc.rawAll(state).filter(function (q) { return q && !q.removed && !q.counterOf && q.status === 'accepted' && schema.isServicingKind(q.kind); }).forEach(function (q) { var r = store.autoDecline(state, q, 'pending'); n0 += (r && r.flipped ? r.flipped.length : 0); });
    /* Studio 3.10.37 (1, the Fix Skills chat: the other proposals of an accepted review stayed Pending): when one review proposal (a Cover Proposal) on a policy is accepted, the other proposals of THAT review on THAT policy are Not accepted,
       whatever their kind or role (never one Paul decided himself) */
    var pk = function (q) { return q.onPolicy ? String(q.onPolicy.id || qkey(q.onPolicy.number) || '') : ''; }, prop = function (q) { return q && !q.removed && !q.counterOf && q.src && COVER_PROPOSAL.test(String(q.src.file || '').toLowerCase().replace(/_/g, ' ')) && !!pk(q); };
    var all = calc.rawAll(state).filter(prop);
    all.filter(function (q) { return q.status === 'accepted' && !calc.declined(q); }).forEach(function (a) {
      all.forEach(function (x) { if (x === a || pk(x) !== pk(a) || !calc.sameReview(a.date, x.date) || x.statusBy === 'person' || (x.status && x.status !== 'pending') || (store.datedAfter && store.datedAfter(x, a))) return; x.status = 'notaccepted'; x.statusBy = 'auto'; n0++; });
    });
    return n0;
  }
  /* Studio 3.10.26 (item 2, WR Skills Fixes 1, Paul's GO 18:45): the client's SIGNED copy of a quote (a file in "Quotes (Accepted)", or one whose name ends "- signed") is remembered on the quote it belongs to (by its CP number) as
     signedFile, so View quote on the signed quote opens what the client signed. files: [{ name, rel }] from the Load. Returns the quotes given a signed copy. */
  /* Studio 3.10.52 (fault 4, Paul's yes 16/12 12:17): a SIGNED quote in a policy folder's Quotes (Accepted) folder (any year folder, '2026 - Servicing' too; underscores read as spaces) with NO unsigned copy in the folder and no
     quote of its number in the overview is still this review's quote: it is listed with the others (and ticked by the same rules), read, and marked accepted by signedCopies (rule 19 declines its Pending competitors).
     files: the listed files; accepted: the names the walk found in Quotes (Accepted) (with their handles). Returns the entries to add (a copy of each, from: 'accepted'). */
  var SIGNED_QK = { fna: 1, shortfallQuote: 1, reduced: 1, comparative: 1, proposed: 1, svFna: 1, svShortfall: 1, svReduced: 1, svIncrease: 1, svReduction: 1, svChange: 1 };
  function signedOnly(state, files, accepted) {
    var have = {}, names = {}, nums = function (nm) { return (String(nm || '').match(/\d{6,12}/g) || []).map(qkey); };
    (files || []).forEach(function (f) { if (!f) return; names[String(f.name).toLowerCase()] = 1; nums(f.name).forEach(function (k) { have[k] = 1; }); });
    calc.rawAll(state).forEach(function (q) { if (q && qkey(q.number)) have[qkey(q.number)] = 1; });
    var out = [];
    (accepted || []).forEach(function (f) {
      if (!f || !f.handle || names[String(f.name).toLowerCase()]) return;
      var c = classify(String(f.name).replace(/_/g, ' '), (f.rel || []).join(' \\ '));
      if (!c || !SIGNED_QK[c.block] || !c.signed || !QUOTEISH.test(String(f.name).replace(/_/g, ' ').toLowerCase()) || !qkey(c.number) || have[qkey(c.number)]) return;          // its NAME says quote, FNA, proposal or CP (a signed schedule is not a quote)
      names[String(f.name).toLowerCase()] = 1; have[qkey(c.number)] = 1;
      out.push({ name: f.name, rel: f.rel, handle: f.handle, from: 'accepted', signedOnly: true });
    });
    return out;
  }
  /* Studio 3.10.52 (fault 3, Paul's yes 16/12 12:17; rule S12 for Fact Find rows): a Fact Find policy whose only policy folder is NOT LIVE (Cancelled, Lapsed, NTU, Transferred, Declined or Withdrawn in its name, or the
     policy's own cancellation letter in it) gets no card and is never counted: it is marked removed with folderNotLive { folder, status, letter } and one Checks line; on Save its Fact Find row gets a note (never deleted).
     Paul's own typed status keeps it; a document of its own dated after ... is not asked: the folder says it. list: comparePolicies' ffNotLive ([{ item: { ref }, folder: { name, p, cancelLetter } }]). Returns the items marked. */
  function folderNotLive(state, list) {
    var out = [];
    (list || []).forEach(function (x) {
      var it = x && x.item && x.item.ref, fo = (x && x.folder) || {}; if (!it || it.removed || (it.typed && it.typed.status)) return;
      if (state.blocks.policies.items.indexOf(it) < 0 && state.blocks.investments.items.indexOf(it) < 0) return;
      var st = String((fo.p && fo.p.status) || 'not live').replace(/^ntu$/, 'not taken up');
      it.removed = true; it.folderNotLive = { folder: String(fo.name || ''), status: st }; if (fo.cancelLetter) it.folderNotLive.letter = String(fo.cancelLetter);
      var who = calc.nameNo(it.insurer || it.provider, it.policyNo) || it.insurer || it.provider || 'A policy', blk = state.blocks.policies.items.indexOf(it) >= 0 ? 'policies' : 'investments';
      (state.guardFix = Array.isArray(state.guardFix) ? state.guardFix : []).push({ kind: 'notlive', block: blk, id: it.id, who: who, text: who + ': its policy folder \u2018' + (fo.name || '') + '\u2019 is ' + st + (fo.cancelLetter ? ' (cancellation letter ' + fo.cancelLetter + ')' : '') + ' - not a current policy, not shown or counted; the Fact Find row is noted on Save (never deleted).' });
      out.push(it);
    });
    return out;
  }
  /* Studio 3.10.53 (item 1, WR Skills Fixes 1, Paul's yes 16/12 15:07): the 3.10.52 rule for EVERY source. After the reads, a policy or investment whose number is a NOT LIVE policy folder's (its name says Cancelled, Lapsed,
     NTU ..., or its own cancellation letter is in it) is marked removed the same way, also one the Astute ADDED (rule 49, fromAstute) from a report printed before the cancellation: no card, never counted, never written into the
     Fact Find, one Checks line naming the folder. Paul's own typed status keeps it. list: the Load's not-live folders ([{ name, p, cancelLetter }]). Returns the items marked. */
  function notLiveSources(state, list) {
    var out = [];
    (list || []).forEach(function (fo) {
      var p = (fo && fo.p) || {}, no = String(p.number || ''); if (calc.digitsOf(no).length < 5) return;
      var ins = calc.tradeName(p.insurer || p.insurerName || '') || String(p.insurer || p.insurerName || '');
      ['policies', 'investments'].forEach(function (b) {
        state.blocks[b].items.slice().forEach(function (it) {
          if (!it || it.removed || (it.typed && it.typed.status)) return;
          if (!(calc.sameNo(no, it.policyNo) || (it.astuteNo && calc.sameNo(no, it.astuteNo)))) return;
          var who = calc.tradeName(it.insurer || it.provider || '') || String(it.insurer || it.provider || '');
          if (ins && who && !calc.provHit(ins, who) && calc.norm(ins) !== calc.norm(who)) return;
          folderNotLive(state, [{ item: { ref: it }, folder: fo }]).forEach(function (x) { out.push(x); });
        });
      });
    });
    return out;
  }
  /* Studio 3.10.59 (item 3): a servicing reduction quote: its kind (servicing reduced / reduction), or its own file name or the signed copy's name says a servicing reduced / reduction quote */
  function reductionQuote(q, name) {
    if (q.kind === 'svreduced' || q.kind === 'svreduction') return true;
    return [name, q.src && q.src.file].some(function (n) { var m = SERV_NAMED.exec(String(n || '').toLowerCase().replace(/_/g, ' ')); return !!(m && /^reduc/.test(m[2])); });
  }
  /* Studio 3.10.66 (cosmetic 1, WR Skills Fixes 1 17/12): a file whose path in the client's folder is long (a signing service's name with underscores) can pass Windows' 260-character limit once the OneDrive folder
     is in front of it: Windows, Acrobat and View then cannot open it. Said plainly, once per file, in Checks (amber): the length within the client's folder, the file, 'shorten its name'. Nothing renamed. */
  var LONG_PATH = 190;
  function longPaths(state, files) {
    var fx = state.guardFix = Array.isArray(state.guardFix) ? state.guardFix : [], n = 0;
    (files || []).forEach(function (f) {
      var name = String(f && f.name || ''), rel = ((f && f.rel) || []).join('\\'), len = (rel ? rel.length + 1 : 0) + name.length;
      if (!name || len <= LONG_PATH || fx.some(function (x) { return x.kind === 'longpath' && x.file === name; })) return;
      fx.push({ kind: 'longpath', file: name, block: null, id: null, who: name, text: name + ': its path in the client\u2019s folder is ' + len + ' characters long; with the OneDrive folder in front it can pass Windows\u2019 260-character limit, and Windows, Acrobat and View then cannot open it - shorten its name.' }); n++;
    });
    return n;
  }
  function signedCopies(state, files) {
    var out = [], all = calc.rawAll(state).filter(function (q) { return q && !q.removed && qkey(q.number); });
    (files || []).forEach(function (f) {
      var name = String(f && f.name || ''), dir = ((f && f.rel) || []).join(' \\ '), low = name.toLowerCase().replace(/\.[a-z0-9]{2,5}$/, '');
      var accDir = /quotes?\s*\(?\s*accepted\s*\)?/i.test(dir), signedNm = SIGNED_WORD.test(low);          // Studio 3.10.59 (item 3)
      if (!(signedNm || accDir)) return;
      var nums = (name.match(/\d{6,12}/g) || []).map(qkey);
      /* Studio 3.10.36 (D8, the Fix Skills chat's sweep): a signed servicing quote named by its POLICY number and premium ('Lib_Serv_Quote_-_<policyNo>_-_R<prem>_-_dd.mm.yy_-_(<I S>) - signed'): the servicing quote on that policy whose
         premium is the name's to the cent, or (Liberty) the name's + the R15 admin charge, is the one signed; only when exactly one quote fits */
      var byNo = all.filter(function (q) { return nums.indexOf(qkey(q.number)) >= 0; }), pm = /(?:^|[^a-z])r\s*([\d\s,]*\d(?:\.\d{2})?)(?:[^\d]|$)/i.exec(name.replace(/_/g, ' '));
      if (!byNo.length && pm) {
        var np = +pm[1].replace(/[\s,]/g, ''), fit = all.filter(function (q) { return schema.isServicingKind(q.kind) && !q.counterOf && q.onPolicy && nums.indexOf(qkey(q.onPolicy.number)) >= 0 && calc.isNum(q.premium) && (Math.abs(q.premium - np) < 0.005 || (/liberty/i.test(String(q.insurer || (q.onPolicy && q.onPolicy.insurer) || '')) && Math.abs(q.premium - np - 15) < 0.005)); });
        if (fit.length === 1) nums = nums.concat([qkey(fit[0].number)]);
      }
      all.forEach(function (q) {
        if (nums.indexOf(qkey(q.number)) < 0) return;
        if (q.signedFile !== name && (!q.src || q.src.file !== name)) { q.signedFile = name; if (out.indexOf(q) < 0) out.push(q); }
        /* Studio 3.10.32 (item 4): a signed copy (signed in its name, or in Quotes (Accepted)) makes THAT quote accepted (never one Paul decided himself; the Pending competitors are declined by the acceptance rule) */
        if (q.statusBy !== 'person' && q.status !== 'accepted' && (q.signedFile === name || (q.src && q.src.file === name))) { var was = q.status; q.status = 'accepted'; q.statusBy = 'signed'; if (!q.counterOf && !schema.uwLabel[q.uw]) q.uw = 'pending'; if (store.autoDecline) store.autoDecline(state, q, was); if (out.indexOf(q) < 0) out.push(q); }
        /* Studio 3.10.59 (item 3, Paul 17/12 15:13 and 15:16): a SERVICING REDUCTION quote whose SIGNED copy is in Quotes (Accepted) is 'Accepted \u00b7 Reduction in progress' (uw 'reduction'), not Pending underwriting; an unsigned
           copy there, a signed copy elsewhere and every other kind keep the rule above; never a status or underwriting step Paul chose by hand */
        if (accDir && signedNm && !q.counterOf && q.status === 'accepted' && q.statusBy !== 'person' && (!q.uw || q.uw === 'pending') && (q.signedFile === name || (q.src && q.src.file === name)) && reductionQuote(q, name)) { q.uw = 'reduction'; if (out.indexOf(q) < 0) out.push(q); }
      });
    });
    return out;
  }
  /* ---------- Studio 3.10.64 (Paul's standing rule 18/12 12:03, every signed quote, servicing and new business) ----------
     (1) the date the client signed, read from the SIGNED copy itself: the date beside 'Signature of the policy owner' on the acceptance page (BrightRock prints e.g. 2026/11/28); no date printed = no date (never the file's date);
     a date Paul typed (a 'Signed on' with no signedDateSrc) is never replaced. (2) the reason box ('Reason for the change' on a servicing quote, 'Why this quote' on every other) drafted ONLY when empty from the client's own notes
     of this review (keyed reading), amber on the Studio until Paul ticks or edits it; the PDF and the Presentation show it only then. */
  function dmyOf(y, mo, d) { y = +y; mo = +mo; d = +d; if (y < 2000 || y > 2099 || mo < 1 || mo > 12 || d < 1 || d > 31) return null; return (d < 10 ? '0' : '') + d + '/' + (mo < 10 ? '0' : '') + mo + '/' + y; }
  function firstDate(t) {
    var m = /(\d{4})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{1,2})(?!\d)|(?:^|[^\d])(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{4})/.exec(String(t || ''));
    return !m ? null : m[1] ? dmyOf(m[1], m[2], m[3]) : dmyOf(m[6], m[5], m[4]);
  }
  /* The date beside 'Date' near the signature box, on one page's text (the first after the box, else the nearest before it; 'Date of ...', 'Quote / Start / Effective ... date' never) */
  function labelDate(t, m) {
    var OTHER = /(quote|issue|start|effective|commencement|inception|print(?:ed)?|due|expiry|review|birth)\s*$/i, after = null, before = null, bd = 1e9;
    var end = m.index + m[0].length, a = Math.max(0, m.index - 160), w = t.slice(a, end + 200), dw = /(^|[^a-z])date(?![a-z])/ig, d;
    while ((d = dw.exec(w))) {
      var at = d.index + d[0].length, rest = w.slice(at, at + 40), pos = a + d.index + d[1].length;
      if (/^\s*of\b/i.test(rest) || OTHER.test(w.slice(Math.max(0, d.index - 20), d.index + d[1].length))) continue;
      var hit = firstDate(rest) || firstDate(w.slice(Math.max(0, d.index - 24), d.index + d[1].length));
      if (!hit) continue;
      if (pos >= end) { if (!after) after = hit; } else if (end - pos < bd) { before = hit; bd = end - pos; }
    }
    return after || before;
  }
  /* Studio 3.10.64 (WR Skills Fixes 1's retest 18/12 13:15, three real e-signed BrightRock copies): an e-sign service stamps the date at the END of the signed page ('Page 24 of 29' then '2026/11/28' then
     'Document Id: ...'), never beside the word Date. On the page that holds the signature box: the date after its 'Page n of m' footer, else the date just before 'Document Id', else a date alone on its own line. */
  function stampDate(page) {
    var t = String(page || ''), foot = null, rx = /page\s+\d+\s+of\s+\d+/ig, f;
    while ((f = rx.exec(t))) foot = f;
    if (foot) { var tail = t.slice(foot.index + foot[0].length), di = tail.search(/document\s*id/i), hit = firstDate(di >= 0 ? tail.slice(0, di) : tail.slice(0, 60)); if (hit) return hit; }
    var dm = /document\s*id/i.exec(t); if (dm) { var h2 = firstDate(t.slice(Math.max(0, dm.index - 40), dm.index)); if (h2) return h2; }
    var lone = /(?:^|\n)[ \t]*(\d{4}\s*[\/.\-]\s*\d{1,2}\s*[\/.\-]\s*\d{1,2}|\d{1,2}\s*[\/.\-]\s*\d{1,2}\s*[\/.\-]\s*\d{4})[ \t]*(?=\n|$)/.exec(t);
    return lone ? firstDate(lone[1]) : null;
  }
  /* text: one string, or an array of page texts, or page texts joined by form feeds ('\f') */
  function signedDateIn(text) {
    var pages = Array.isArray(text) ? text.map(String) : String(text || '').split('\f');
    for (var i = 0; i < pages.length; i++) {
      var raw = pages[i], flat = raw.replace(/\s+/g, ' '), rx = /signature\s+of\s+(?:the\s+)?policy\s*-?\s*owner/ig, m, hit = null;
      if (!rx.test(flat)) continue; rx.lastIndex = 0;
      while (!hit && (m = rx.exec(flat))) hit = labelDate(flat, m);
      if (!hit && pages.length > 1) hit = stampDate(raw);          // a page of its own: the e-sign stamp on THAT page
      if (hit) return hit;
    }
    return null;
  }
  /* Studio 3.10.64 (fallback, WR Skills Fixes 1): the PDF's own digital signature field (/FT /Sig, its signing time /M (D:yyyymmdd...)), read from the file's bytes, when the page prints no date */
  function sigDateIn(raw) {
    var t = String(raw || ''), rx = /\/(?:FT|Type)\s*\/Sig\b/g, m;
    while ((m = rx.exec(t))) {
      var w = t.slice(Math.max(0, m.index - 3000), m.index + 3000), d = /\/M\s*\(\s*D:(\d{4})(\d{2})(\d{2})/.exec(w);
      if (d) { var hit = dmyOf(d[1], d[2], d[3]); if (hit) return hit; }
    }
    return null;
  }
  function applySignedDate(q, date, file) {
    var d = date && firstDate(date); if (!q || !d) return false;
    var had = String(q.signedDate || '').trim();
    if (had && !q.signedDateSrc) return false;                                                               // Paul typed it: his date wins
    if (had === d && q.signedDateSrc && q.signedDateSrc.file === String(file || '')) return false;
    q.signedDate = d; q.signedDateSrc = { file: String(file || ''), page: 'acceptance' }; return true;
  }
  function reasonField(q) { return q && schema.isServicingKind(q.kind) ? 'reason' : 'why'; }
  function cleanReason(t) {
    t = String(t == null ? '' : t).replace(/\s+/g, ' ').trim(); if (!t || /^null$/i.test(t)) return '';
    var parts = t.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [t]; t = parts.slice(0, 2).join('').trim();
    if (t.length > 400) t = t.slice(0, 400).replace(/\s+\S*$/, '') + '\u2026';
    return t;
  }
  function applyReasonDraft(state, q, text, src) {
    var f = reasonField(q), t = cleanReason(text); if (!q || !t || String(q[f] || '').trim()) return false;          // only an EMPTY box; Paul's typed text is never overwritten
    q[f] = t; q[f + 'Src'] = { file: String((src && src.file) || ''), date: String((src && src.date) || ''), st: 'verify' };
    if (f === 'why' && calc.whyMark) calc.whyMark(state, q);
    return true;
  }
  function signedCopyOf(q) { var sf = String((q && q.signedFile) || ''); if (sf) return sf; var f = String((q && q.src && q.src.file) || ''); return f && SIGNED_WORD.test(f.toLowerCase().replace(/_/g, ' ')) ? f : ''; }
  function quoteFacts(state, q) {
    var pol = schema.isServicingKind(q.kind) && calc.servicingPolicy ? calc.servicingPolicy(state, q) : null;
    return 'THE SIGNED QUOTE: ' + [calc.kindLabel ? calc.kindLabel(q) : q.kind, q.insurer || '', q.number ? 'number ' + q.number : '', q.date ? 'dated ' + q.date : '', calc.isNum(q.premium) ? 'premium R' + q.premium + ' a month' : '', pol ? 'a change to the current policy ' + [pol.insurer, pol.policyNo].filter(Boolean).join(' ') : ''].filter(Boolean).join(', ') + '.';
  }
  /* io: { text(fileName) -> Promise of the signed copy's text read on this computer ('' for a scan); keyed(o) -> Promise of a readWithClaude answer (absent: no key, nothing keyed);
     notes() -> Promise of { text, files: [{ name, date }] } (the client's notes of this review, newest first) }. Resolves { dates: [quotes], drafts: [quotes] }. */
  function fillSigned(state, io) {
    io = io || {}; var out = { dates: [], drafts: [] };
    var qs = calc.rawAll(state).filter(function (q) { return calc.isSigned(q); });
    var safe = function (p) { return Promise.resolve().then(p).catch(function () { return null; }); };
    return qs.reduce(function (pr, q) {
      var file = signedCopyOf(q); if (!file) return pr;
      return pr.then(function () {
        return safe(function () { return io.text ? io.text(file) : ''; }).then(function (t) {
          var d = signedDateIn(t); if (d) return d;
          return safe(function () { return io.raw ? io.raw(file) : ''; }).then(function (raw) {
            var sd = sigDateIn(raw); if (sd || String(Array.isArray(t) ? t.join('\n') : t || '').trim().length > 200 || !io.keyed) return sd;          // a text layer with no date on the signed page and no signature field: no date (a keyed reading only for a scan)
            return safe(function () { return io.keyed({ block: 'signeddate', file: file }); }).then(function (r) { return r && r.data ? firstDate(r.data.date) : null; });
          });
        }).then(function (d) { if (d && applySignedDate(q, d, file)) out.dates.push(q); });
      });
    }, Promise.resolve()).then(function () {
      var need = qs.filter(function (q) { return !String(q[reasonField(q)] || '').trim(); });
      if (!need.length || !io.keyed || !io.notes) return null;
      return safe(function () { return io.notes(); }).then(function (nt) {
        if (!nt || !String(nt.text || '').trim()) return null;
        var files = nt.files || [];
        return need.reduce(function (pr, q) {
          return pr.then(function () {
            return safe(function () { return io.keyed({ block: 'reasondraft', text: nt.text, textLabel: 'THE NOTES', ctx: { clientNote: quoteFacts(state, q) } }); }).then(function (r) {
              var d = r && r.data; if (!d) return;
              var nm = String(d.source || '').trim().toLowerCase(), from = files.filter(function (f) { return nm && String(f.name || '').toLowerCase().indexOf(nm) >= 0 || (nm && nm.indexOf(String(f.name || '').toLowerCase()) >= 0); })[0] || files[0] || {};
              if (applyReasonDraft(state, q, d.reason, { file: from.name, date: from.date })) out.drafts.push(q);
            });
          });
        }, Promise.resolve());
      });
    }).then(function () { return out; });
  }
  /* Studio 3.10.57 (Paul 17/12 09:54, WRONG data: a policy disappeared before it was cancelled): a cancellation REQUESTED but not CONFIRMED by the insurer keeps the policy: card, counted, with the note
     'Cancellation in progress - fully cancelled by dd/mm/yyyy' (Paul 17/12 10:15). list: the Load's live policy folders that say so ([{ p, cancelling: { folder, request, ends } }], ends = the effective / end date a cancellation document prints, never its signing date); the policy or investment with that folder's number (and insurer) gets
     it.cancelling = { folder, request, ends } (fullBy, Paul's typed 'Fully cancelled by' date, is kept). A policy no folder says so any more loses the note (unless Paul typed the date). Returns the items marked. */
  function cancellingSources(state, list) {
    var out = [];
    (list || []).forEach(function (g) {
      var c = g && g.cancelling, p = (g && g.p) || {}, no = String(p.number || ''); if (!c || calc.digitsOf(no).length < 5) return;
      var ins = calc.tradeName(p.insurer || p.insurerName || '') || String(p.insurer || p.insurerName || '');
      ['policies'].forEach(function (b) {          /* the risk policies (an investment folder keeps the 3.10.52 rule) */
        var sameIns = function (it) { var who = calc.tradeName(it.insurer || it.provider || '') || String(it.insurer || it.provider || ''); return !(ins && who && !calc.provHit(ins, who) && calc.norm(ins) !== calc.norm(who)); };
        var hits = state.blocks[b].items.filter(function (it) { return it && !it.removed && (calc.sameNo(no, it.policyNo) || (it.astuteNo && calc.sameNo(no, it.astuteNo))) && sameIns(it); });
        if (!hits.length && ins) { var bare = state.blocks[b].items.filter(function (it) { return it && !it.removed && !String(it.policyNo || '').trim() && sameIns(it) && !calc.isBusiness(state, it); }); if (bare.length === 1) hits = bare; }          // a Fact Find row with no number yet: the ONE numberless policy of that insurer
        hits.forEach(function (it) {
          var was = it.cancelling || {};
          it.cancelling = { folder: String(c.folder || ''), request: String(c.request || ''), ends: String(c.ends || (was.request === String(c.request || '') && was.ends) || '') };
          if (was.fullBy) it.cancelling.fullBy = was.fullBy;
          out.push(it);
        });
      });
    });
    return out;
  }
  /* Studio 3.10.57: a request, not the insurer's confirmation (the same words as folders.cancelConfirms) */
  function confirmsName(name) { var low = String(name || '').toLowerCase(); return /confirm|cancel+ed|terminat/.test(low) && !/request|instruct|(^|[^a-z])forms?([^a-z]|$)|application|signed|to cancel/.test(low); }
  /* Studio 3.10.57: a policy 3.10.52 / 3.10.53 hid only because its folder's NAME said '(Cancelled)', or because of a cancellation REQUEST (not the insurer's confirmation), comes back on the next Load: shown,
     counted, with the cancellation-in-progress note and one Checks line. A confirmation letter, a Lapsed / NTU ... folder, an Astute status or Paul's own removal keeps it hidden. Returns the items brought back. */
  function cancelBack(state) {
    var out = [];
    ['policies'].forEach(function (b) {
      state.blocks[b].items.forEach(function (it) {
        var fn = it && it.folderNotLive; if (!it || !it.removed || !fn || it.astuteInactive || (it.typed && it.typed.status)) return;
        if (String(fn.status || '') !== 'cancelled' || (fn.letter && confirmsName(fn.letter))) return;
        it.removed = false; delete it.folderNotLive;
        var was = it.cancelling || {}; it.cancelling = { folder: String(fn.folder || ''), request: fn.letter ? String(fn.letter) : '', ends: was.ends || '' }; if (was.fullBy) it.cancelling.fullBy = was.fullBy;
        var who = calc.nameNo(it.insurer || it.provider, it.policyNo) || it.insurer || it.provider || 'A policy';
        (state.guardFix = Array.isArray(state.guardFix) ? state.guardFix : []).push({ kind: 'cancelback', block: b, id: it.id, who: who, text: who + ': shown again and counted - its folder \u2018' + (fn.folder || '') + '\u2019' + (fn.letter ? ' and ' + fn.letter + ' show' : ' shows') + ' a cancellation in progress, not one the insurer has confirmed (Paul 17/12).' });
        out.push(it);
      });
    });
    return out;
  }
  return { dmy: dmy, isAstuteSummary: isAstuteSummary, astuteFromSummary: astuteFromSummary, summaryOf: summaryOf, matchSummary: matchSummary, mergeSummary: mergeSummary, summaryDiffs: summaryDiffs, setAstuteSum: setAstuteSum, sumRand: sumRand, signedDateIn: signedDateIn, sigDateIn: sigDateIn, applySignedDate: applySignedDate, applyReasonDraft: applyReasonDraft, reasonField: reasonField, cleanReason: cleanReason, fillSigned: fillSigned, signedCopyOf: signedCopyOf, insurerMail: insurerMail, docConfirm: docConfirm, docOwned: docOwned, signedOnly: signedOnly, folderNotLive: folderNotLive, notLiveSources: notLiveSources, cancellingSources: cancellingSources, cancelBack: cancelBack, effectiveOf: effectiveOf, budgetIn: budgetIn, applyBudget: applyBudget, ffSaysNone: ffSaysNone, claimPaperName: calc.claimPaper, policyDebtsFromFF: policyDebtsFromFF, astuteBrokers: astuteBrokers, deathMonthly: deathMonthly, policyDebtsFromFna: policyDebtsFromFna, recordFolderNums: recordFolderNums, recordNums: recordNums, numberFix: numberFix, astuteNoActive: astuteNoActive, setAstuteNone: setAstuteNone, goalFromText: goalFromText, longPaths: longPaths, signedCopies: signedCopies, proposalKinds: proposalKinds, settleAccepted: settleAccepted, puaDecode: puaDecode, clPlanFromText: clPlanFromText, goneQuotes: goneQuotes, folderNumbers: folderNumbers, oldReturns: oldReturns, policyGaps: policyGaps, classicReturns: classicReturns, fixHousehold: fixHousehold, houseFigsFromText: houseFigsFromText, counterPlan: counterPlan, isInvestLetter: isInvestLetter, clientFacts: clientFacts, cleanNote: cleanNote, cleanClientText: cleanClientText, clientTextOk: clientTextOk, needsClientDraft: needsClientDraft, draftClientText: draftClientText, setClientDraft: setClientDraft, applyLetter: applyLetter, unplacedSet: unplacedSet, letterYear: letterYear, splitExtraLines: splitExtraLines, abiWordsOf: abiWordsOf, childFigsFromText: childFigsFromText, fixChildren: fixChildren, keepMatchedChildren: keepMatchedChildren, benefitShort: benefitShort, discoveryFrom: discoveryFrom, applyPayback: applyPayback, keepPerson: keepPerson, keepItem: keepItem, libDigits: libDigits, libertyFromText: libertyFromText, isCessionName: isCessionName, cessionFromText: cessionFromText, applyCession: applyCession, jointFrom: jointFrom, isOtherLife: isOtherLife, personalOwner: personalOwner, unplaceGroup: unplaceGroup, SCHEME_RE: SCHEME_RE, termsFromGrid: termsFromGrid, policyTermsFrom: policyTermsFrom, zeroMissing: zeroMissing, issuedFrom: issuedFrom, findGuideOwner: findGuideOwner, pickOldSources: pickOldSources, classicBlocks: classicBlocks, deathMissing: deathMissing, oldReport: oldReport, ownerName: ownerName, studioOwn: studioOwn, cmpFromText: cmpFromText, applyOldFigures: applyOldFigures, settleOldv: settleOldv, oldRank: oldRank, xlsxText: xlsxText, zipEntries: zipEntries, comparableItems: comparableItems, glyphs: glyphs, applyUwEmail: applyUwEmail, uwReasonLocal: uwReasonLocal, reasonFileWanted: reasonFileWanted, reasonMailNumbers: reasonMailNumbers, reasonMatch: reasonMatch, applyReason: applyReason, classify: classify, withoutClient: withoutClient, servicingFolder: servicingFolder, reviewPaperwork: reviewPaperwork, clPaperwork: clPaperwork, promptFor: promptFor, parseReply: parseReply, readWithClaude: readWithClaude, applyQuote: applyQuote, counterRole: counterRole, applyCounterLetter: applyCounterLetter, enrich: enrich, factNote: factNote, applyPolicy: applyPolicy, applyOther: applyOther, legacyPlan: legacyPlan, applyFollowUp: applyFollowUp, dm: dm, factNotesText: factNotesText, applyNotesRead: applyNotesRead, emailText: emailText, msgText: msgText, applyBrEmail: applyBrEmail, brEmailLines: brEmailLines, applyBrEmailLines: applyBrEmailLines, emailDate: emailDate, setAstuteDate: setAstuteDate, brightQuotes: brightQuotes, applyGroup: applyGroup, fillWill: fillWill, placeGroupDoc: placeGroupDoc, currentEmployer: currentEmployer, sameEmployer: sameEmployer, fundKindOf: fundKindOf, isGroupAnalysis: isGroupAnalysis, applyInvestment: applyInvestment, applyAstute: applyAstute, applyAstutePolicies: applyAstutePolicies, applyAstuteGroup: applyAstuteGroup, astuteSrc: astuteSrc, applyProposed: applyProposed, applyGoal: applyGoal, isEmptyRead: isEmptyRead,
    applyCmp: applyCmp, childNames: childNames, sameVal: sameVal, isBooklet: isBooklet, findPolicyByNumber: findPolicyByNumber, matchItem: matchItem, logDoc: logDoc, READER: READER, READS: READS, smokerRates: smokerRates, readNow: readNow, stalePolicy: stalePolicy, staleQuote: staleQuote, staleFiles: staleFiles, findQuoteByNumber: findQuoteByNumber, quoteIn: quoteIn, quoteRead: quoteRead, SPEC_OF: SPEC_OF, BLOCK_LABEL: BLOCK_LABEL, QUOTE_OF: QUOTE_OF, ENDPOINT: ENDPOINT };
});
