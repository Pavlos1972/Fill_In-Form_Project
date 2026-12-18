/* The "View" buttons and the document window of the Client Overview Studio (0.95, Paul 23 November: a View button on every document-backed item, on the entry screen and in the Presentation, that opens the source PDF from the
   client's folder INSIDE the page). Two halves:
   (1) which file belongs to an item, found from what the overview already holds (the file name `src.file` that every item read from a document carries; the pay-out guide's own `cmp.src.file`; a quote's CP number, a policy's number
       and insurer when no name is held) and matched against the list of the client's files: pure, no screen, tested in Node;
   (2) the buttons and the window: a large window over the screen with zoom and Close (Esc closes), the PDF drawn by pdf.js (loaded only when a document is opened; the browser's own viewer if pdf.js cannot open it), in the
       Presentation inside the full-screen element so the client sees nothing of Chrome. Nothing is added to the saved file: the file names it holds are all the page needs. Loads in the browser (window.OV.view) and in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./ov-schema.js'), require('./ov-calc.js'));
  else { root.OV = root.OV || {}; root.OV.view = factory(root.OV.schema, root.OV.calc); }
})(typeof self !== 'undefined' ? self : this, function (schema, calc) {
  var VIEWABLE = /\.(pdf|png|jpe?g)$/i, IMAGE = /\.(png|jpe?g)$/i;
  var LABEL = { schedule: 'View policy schedule', quote: 'View quote', statement: 'View statement', guide: 'View guide', report: 'View report', letter: 'View letter' };
  var TITLE = { schedule: 'Policy schedule', quote: 'Quote', statement: 'Statement', guide: 'Change moment pay-out guide', report: 'Goal analysis report' };
  var BLOCK_ROLE = { policies: 'schedule', fna: 'quote', shortfallQuote: 'quote', reduced: 'quote', comparative: 'quote', svFna: 'quote', svShortfall: 'quote', svReduced: 'quote', svIncrease: 'quote', svReduction: 'quote', svChange: 'quote', group: 'statement', investments: 'statement', proposed: 'quote', goals: 'report', other: 'schedule' };
  /* A BrightRock policy is shown by its POLICY SUMMARY SCHEDULE, never by the long owner's manual (about 78 pages): a file whose name says one of these words is never opened for it. (The file names are my guess: one table.) */
  var MANUAL = /manual|owner|terms|conditions|policy ?document|policy ?wording|contract|brochure/i;
  var PAPER = /letter|anniversary|notice|welcome|cession|e-?mail|\.msg$|\.eml$/i;          /* Studio 3.10.11 (item 1): paperwork, never a policy schedule */
  function dkey(d) { var m = /(\d{1,2})\D(\d{1,2})\D(\d{2,4})/.exec(String(d || '')); if (!m) return 0; var y = +m[3]; if (y < 100) y += 2000; return y * 10000 + (+m[2]) * 100 + (+m[1]); }
  var STOP = { the: 1, and: 1, life: 1, insurance: 1, assurance: 1, limited: 1, ltd: 1, pty: 1, company: 1, group: 1, investments: 1, investment: 1, holdings: 1, financial: 1, services: 1, policy: 1, cover: 1 };
  var ALIAS = { brightrock: ['br'], 'bright rock': ['br'], 'old mutual': ['om'], oldmutual: ['om'], discovery: ['disc'], liberty: ['lib'], sanlam: ['san'], momentum: ['mom'], metropolitan: ['met'] };

  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function alnum(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); }
  function words(s) { return norm(s).split(' ').filter(function (w) { return w.length >= 3 && !STOP[w]; }); }
  function whoInfo(who) { var n = norm(who), has = Object.prototype.hasOwnProperty; return { ws: words(who), al: (has.call(ALIAS, n) && ALIAS[n]) || (has.call(ALIAS, n.split(' ')[0]) && ALIAS[n.split(' ')[0]]) || [] }; }
  function hitN(padded, wi) {                                                                    // does the (padded, normalised) file name name this insurer or provider (its words, or the short name the folders use)
    var i;
    for (i = 0; i < wi.ws.length; i++) if (padded.indexOf(wi.ws[i]) >= 0) return true;
    for (i = 0; i < wi.al.length; i++) if (padded.indexOf(' ' + wi.al[i] + ' ') >= 0) return true;
    return false;
  }
  function hit(name, who) { return hitN(' ' + norm(name) + ' ', whoInfo(who)); }
  /* What the page needs to know about a file name, worked out once and kept on the file (0.96: a page of 40 buttons over 4,000 files took 283 ms for every redraw). */
  function K(f) {
    if (f._k) return f._k;
    var nm = String(f.name == null ? '' : f.name), n = norm(nm);
    return (f._k = { low: nm.toLowerCase(), n: n, p: ' ' + n + ' ', a: alnum(nm), manual: MANUAL.test(nm), ok: VIEWABLE.test(nm), rel: norm((f.rel || []).join(' ')), runs: strip(nm).match(/\d{4,}/g) || [] });
  }
  function hasNum(name, num) { var d = alnum(num); return d.length >= 4 && alnum(name).indexOf(d) >= 0; }
  /* A number in a file name that is not this item's: another policy's or quote's (dates and bare years do not count). A file that carries one is never offered for an item whose own number is not in it. */
  function strip(name) { return String(name == null ? '' : name).replace(/\b\d{1,2}[.\-\/ ]\d{1,2}[.\-\/ ](?:\d{4}|\d{2})\b/g, ' ').replace(/\b(?:19|20)\d\d\b/g, ' '); }
  function foreign(name, num) { var own = alnum(num), runs = strip(name).match(/\d{4,}/g) || []; return !!own && runs.some(function (r) { return own.indexOf(r) < 0; }); }
  /* Every file name the overview itself already holds for another item (the file an item was read from): a search never hands one item another item's file. */
  function takenBy(state, path) {
    var t = {}, add = function (f) { if (f) t[String(f).toLowerCase()] = true; };
    Object.keys((state && state.blocks) || {}).forEach(function (b) {
      ['items', 'quotes'].forEach(function (l) {
        var list = state.blocks[b] && state.blocks[b][l]; if (!Array.isArray(list)) return;
        list.forEach(function (o, i) {
          if (!o || o.removed) return; var p = 'blocks.' + b + '.' + l + '.' + i;
          if (p !== path) { add(o.src && o.src.file); add(o.valueSource && o.valueSource.file); }
          if (o.cmp && p + '.cmp' !== path) add(o.cmp.src && o.cmp.src.file);
          if (o.offer && o.offer.letter && p + '.letter' !== path) add(o.offer.letter);                       // the counter offer letter belongs to its counter offer, never to another item
        });
      });
    });
    return t;
  }

  /* ---------- 1. which file belongs to an item ---------- */
  /* The thing to open for the item at `path` ("blocks.fna.quotes.0", "blocks.policies.items.1", "...quotes.0.cmp" for a pay-out guide): its role, the file name the overview holds, and what a search can use. null when the item has no such document. */
  function refFor(state, path) {
    var m = /^blocks\.([A-Za-z]+)\.(items|quotes)\.(\d+)(\.cmp|\.letter|\.statements\.(\d+)|\.cessions\.(\d+))?$/.exec(String(path || '')); if (!m || !state || !state.blocks) return null;
    var block = m[1], list = state.blocks[block] && state.blocks[block][m[2]], o = list && list[+m[3]]; if (!o || o.removed || (m[4] === '.cmp' && !o.cmp && !o.cmpFile) || (m[4] === '.letter' && !(o.offer && o.offer.letter))) return null;
    if (m[6] != null) {          /* Studio 3.10.5 (item 4): a cession confirmation letter on a policy */
      var ce = Array.isArray(o.cessions) ? o.cessions[+m[6]] : null; if (!ce || !ce.file) return null;
      return { path: String(path), block: block, role: 'letter', name: String(ce.file), number: String(ce.srn || ''), policyNo: String(o.policyNo || ''), insurer: String(o.insurer || ''), product: '', kind: '', bright: false, required: true, label: 'the cession letter to ' + (ce.bank || 'the bank'), show: true };
    }
    if (m[5] != null) {          /* Studio 3.7 (item 2): one of the statements attached to a group item */
      var st = Array.isArray(o.statements) ? o.statements[+m[5]] : null; if (!st || !st.file || /\.json$/i.test(st.file)) return null;
      return { path: String(path), block: block, role: 'statement', name: String(st.file), number: '', policyNo: String(o.policyNo || ''), insurer: String(o.provider || ''), product: '', kind: '', bright: false, required: false, label: String(st.file), show: true };
    }
    var role = m[4] === '.cmp' ? 'guide' : m[4] === '.letter' ? 'letter' : BLOCK_ROLE[block]; if (!role) return null;
    var src = o.src || {}, ref = { path: String(path), block: block, role: role, name: '', number: '', policyNo: '', insurer: '', product: '', kind: '', bright: false, required: false, label: '' };
    if (role === 'schedule') {
      ref.name = src.kind === 'schedule' || src.kind === 'astute' ? String(src.file || '') : '';
      if (src.kind === 'astute') { ref.astute = true; ref.page = parseInt(src.page, 10) >= 1 ? parseInt(src.page, 10) : null; }          // round 1.1: the row's figures came from the Astute report
      /* Studio 3.10.11 (item 1, Paul 10/12 09:34): View opens the NEWEST source of the live figures: a newer Astute report at that policy's page ("View Astute report"); the schedule when it is the newest or as new
         ("View policy schedule"); never a letter (an anniversary letter) or other paperwork */
      var fsrc = Array.isArray(o.figSrc) ? o.figSrc : [], snapS = fsrc.filter(function (x) { return x && x.kind === 'schedule' && x.file && !PAPER.test(x.file); })[0], snapA = fsrc.filter(function (x) { return x && x.kind === 'astute' && x.file; })[0];
      /* a schedule with no date stays (nothing to compare it with: the 3.10.8 rule) */
      if (snapA && (snapS ? dkey(snapA.date) > dkey(snapS.date) : src.kind !== 'schedule')) { ref.name = String(snapA.file); ref.astute = true; ref.page = parseInt(snapA.page, 10) >= 1 ? parseInt(snapA.page, 10) : null; }
      else if (snapS) { ref.name = String(snapS.file); ref.astute = false; ref.page = null; }
      if (!ref.astute && PAPER.test(ref.name)) ref.name = '';
      if (block === 'other') { ref.insurer = String(o.company || ''); ref.product = String(o.product || ''); ref.policyNo = String(o.policyNo || ''); ref.label = ref.insurer || 'the legacy protection plan'; }
      else { ref.insurer = String(o.insurer || ''); ref.product = String(o.product || ''); ref.policyNo = String(o.policyNo || ''); ref.required = true; ref.label = [ref.insurer || 'Policy', ref.policyNo].filter(Boolean).join(' '); }
      ref.bright = /bright/i.test(ref.insurer) && block !== 'other';
    } else if (role === 'quote') {
      ref.name = src.kind === 'quote' || src.kind === 'proposal' ? String(src.file || '') : '';
      if (o.signedFile && !o.counterOf) ref.name = String(o.signedFile);          /* Studio 3.10.26 (item 2): the quote the client signed opens the SIGNED copy */
      if (block === 'proposed') { ref.number = String(o.quote || ''); ref.insurer = String(o.provider || ''); ref.label = [o.type, o.provider].filter(Boolean).join(' '); }
      else { ref.number = String(o.number || ''); ref.insurer = String(o.insurer || ''); ref.required = true; ref.label = [o.insurer, ({ fna: 'FNA', shortfall: 'shortfall quote', reduced: 'reduced quote', comparative: 'quote' })[o.kind], o.number].filter(Boolean).join(' '); }
    } else if (role === 'letter') {
      ref.name = String(o.offer.letter); ref.number = String(o.number || ''); ref.insurer = String(o.insurer || ''); ref.required = true; ref.label = 'the counter offer letter of ' + (o.number || 'this counter offer');
    } else if (role === 'guide') {
      var cs = (o.cmp && o.cmp.src) || {}; ref.name = String(cs.file || o.cmpFile || ''); ref.number = String((o.cmp && o.cmp.number) || o.number || o.policyNo || '');          /* Studio 3.5: a guide found but not read (cmpFile) opens too */ ref.insurer = String(o.insurer || ''); ref.label = 'the change moment pay-out of ' + (o.number || o.policyNo || o.insurer || 'this quote');
    } else if (role === 'statement') {
      var vs = o.valueSource || {}, real = function (f, kind) { f = String(f || ''); return f && kind !== 'factfind' && !/\.json$/i.test(f) ? f : ''; };          /* Studio 3.4 (fault 6): never the Fact Find's JSON: the statement or schedule PDF, or the Astute report at its page, or no button */
      ref.name = src.kind === 'group' || src.kind === 'schedule' || src.kind === 'astute' ? (real(vs.file, vs.kind) || real(src.file, src.kind)) : real(vs.file, vs.kind); ref.insurer = String(o.provider || ''); ref.product = String(o.product || ''); ref.policyNo = String(o.policyNo || '');
      ref.label = [o.provider, o.product].filter(Boolean).join(' ') || 'this item';
      if ((vs.kind || src.kind) === 'astute') { ref.astute = true; ref.page = parseInt(vs.page || src.page, 10) >= 1 ? parseInt(vs.page || src.page, 10) : null; }
      if (!ref.name && ref.policyNo) { ref.required = true; ref.soft = true; }          // Studio 3.4 (item 12): a fund with no file named is looked for by its number; no button at all when nothing is found
    } else if (role === 'report') {
      ref.name = src.kind === 'goal' ? String(src.file || '') : ''; ref.kind = o.kind === 'egar' ? 'egar' : 'rgar'; ref.label = ref.kind === 'rgar' ? 'the retirement goal analysis report' : 'the education goal analysis report';
    }
    ref.show = !!ref.name || ref.required;
    return ref;
  }

  var WHAT = { schedule: 'policy schedule', quote: 'quote', statement: 'statement', guide: 'change moment pay-out guide', report: 'goal analysis report', letter: 'counter offer letter' };
  /* Which of the client's files (pool: [{ name, rel, handle }]) is this item's. Returns { file, how } or { reason, text }. The file name the overview holds wins; with no name (or a name that is gone) the number or insurer in the file name decides. */
  function pick(ref, pool, taken) {
    taken = taken || {}; pool = pool || [];
    var files = [], i;
    for (i = 0; i < pool.length; i++) if (pool[i] && K(pool[i]).ok) files.push(pool[i]);
    var lowName = String(ref.name || '').toLowerCase(), exact = ref.name ? files.filter(function (f) { return K(f).low === lowName; }) : [];
    var sawManual = null;
    if (exact.length > 1) exact = sameName(exact, ref);                                         // round 1.5: two policy folders may both hold "Policy Schedule.pdf": the one in THIS item's folder (its policy number, else its insurer) is the right one
    if (exact.length && ref.role === 'schedule' && !ref.astute && PAPER.test(exact[0].name)) exact = [];          /* Studio 3.10.11 (item 1) */
    if (exact.length) {
      if (ref.bright && ref.role === 'schedule' && K(exact[0]).manual) sawManual = exact[0].name;
      else return { file: exact[0], how: 'name' };
    }
    var best = null, score = 0, dp = alnum(ref.policyNo), dn = alnum(ref.number), wIns = whoInfo(ref.insurer), wProd = ref.product ? whoInfo(ref.product) : null;
    var hasP = function (k) { return dp.length >= 4 && k.a.indexOf(dp) >= 0; }, hasN = function (k) { return dn.length >= 4 && k.a.indexOf(dn) >= 0; };
    files.forEach(function (f) {
      var k = K(f), n = k.n, s = 0, manual = k.manual;
      if (taken[k.low]) return;                                                                  // another item's own file
      if (ref.role === 'schedule') {
        if (ref.bright && manual) { if ((hasP(k) || hitN(k.p, wIns)) && !sawManual) sawManual = f.name; return; }
        if (PAPER.test(k.low)) return;          /* Studio 3.10.11 (item 1): a letter or other paperwork is never the policy schedule */
        var num = hasP(k), who = hitN(k.p, wIns);
        if (!num && !who) return;
        if (!num && dp && k.runs.some(function (r) { return dp.indexOf(r) < 0; })) return;       // another policy's schedule
        s = (num ? 6 : 0) + (who ? 3 : 0) + (/summary/.test(n) ? (ref.bright ? 5 : 2) : 0) + (/schedule/.test(n) ? 2 : 0) + (/policy schedules/.test(k.rel) ? 1 : 0) - (manual ? 3 : 0);
        if (ref.bright && !/summary|schedule/.test(n) && !num) return;
        if (s < 5) return;
      } else if (ref.role === 'quote') {
        if (!hasN(k) || /cmpo|pay ?out/.test(n)) return;
        s = 5 + (/fna|shortfall|reduced|quote/.test(n) ? 2 : 0) + (hitN(k.p, wIns) ? 1 : 0);
      } else if (ref.role === 'letter') {
        if (!hasN(k) || !/cover terms|counter ?offer|terms/.test(n)) return;
        s = 8;
      } else if (ref.role === 'guide') {
        if (!hasN(k) || !/cmpo|pay ?out|change moment/.test(n)) return;
        s = 8;
      } else if (ref.role === 'statement') {
        if (!hasP(k)) return;                                                                    // a statement is only found again by its policy number: a provider's name alone is not enough to show a client's document
        s = 6 + (hitN(k.p, wIns) ? 4 : 0) + (/statement|benefit|schedule|astute|valuation|fund|summary/.test(n) ? 2 : 0) + (wProd && hitN(k.p, wProd) ? 2 : 0) - (manual ? 3 : 0);
      } else if (ref.role === 'report') {
        var kindRe = ref.kind === 'egar' ? /egar|education/ : /rgar|retirement/;
        if (!kindRe.test(n)) return;
        s = 4 + (/report|analysis|goal/.test(n) ? 2 : 0);
      }
      if (s > score) { score = s; best = f; }
    });
    if (best) return { file: best, how: 'search' };
    if (sawManual) return { reason: 'manual', text: 'Only the owner’s manual (“' + sawManual + '”) was found for this BrightRock policy, not its policy summary schedule, so nothing is opened.' };
    return { reason: 'missing', text: ref.name ? 'The file “' + ref.name + '” is not in the client’s folder any more (it may have been renamed or moved).' : 'No ' + WHAT[ref.role] + ' for ' + ref.label + ' was found in the client’s folder.' };
  }
  /* Several files with the same name (in different folders): those whose folders carry the item's policy number, else those whose folders name its insurer; with neither, they stay as they were. */
  /* The year of the folder a file sits in ("2026 - Review", "2025"): 0 when no folder says. */
  function folderYear(f) { var y = 0; ((f && f.rel) || []).forEach(function (r) { var m = /^((?:19|20)\d{2})(?!\d)/.exec(String(r).trim()); if (m) y = Math.max(y, +m[1]); }); return y; }
  function sameName(list, ref) {
    var dp = alnum(ref.policyNo), byNo = dp.length >= 4 ? list.filter(function (f) { return alnum((f.rel || []).join(' ')).indexOf(dp) >= 0; }) : [];
    var wi = whoInfo(ref.insurer), byWho = (wi.ws.length || wi.al.length) ? list.filter(function (f) { return hitN(' ' + K(f).rel + ' ', wi); }) : [];
    var cand = byNo.length ? byNo : byWho.length ? byWho : list, top = 0;
    cand.forEach(function (f) { top = Math.max(top, folderYear(f)); });                                // round 1.6: the saved file holds the NAME only; when one name is in two year folders ("FNA Quote.pdf" in 2024 - Review and 2026 - Review) the newest year's file is the one the load ticked
    return top ? cand.filter(function (f) { return folderYear(f) === top; }) : cand;
  }
  var REASONS = {
    connect: 'The client’s folders are not connected, so the page cannot open the file. Use More → Folders… to connect them.',
    access: 'Chrome has not been given permission to read the client’s folders in this visit. Click to open it: Chrome will ask.',
    names: 'Type the client’s first names and surname first, so the page can find the client’s folder.',
    client: 'The client’s folder was not found in the connected folders.',
    'slow-permission': 'Chrome did not get an answer to its permission question in time. Look next to the address bar for “Edit files?” and click Allow, then click again.',
    'slow-find': 'Looking through your client folders took too long (OneDrive may still be fetching the folder lists). Try again in a minute.',
    'slow-list': 'Reading the client’s folders took too long (OneDrive may still be fetching them). Try again in a minute.'
  };

  /* ---------- 2. the buttons ---------- */
  var vs = { key: '', idx: null, err: null, loading: null, cache: {}, stateRef: null };          // what is known about the client's files, for this visit (idx: { label, files, partial, seeded })
  function app() { return typeof window !== 'undefined' && window.OV && window.OV.app && window.OV.app.state ? window.OV.app : null; }
  function fu() { return typeof window !== 'undefined' && window.FF && window.FF.foldersUI && window.FF.foldersUI.clientIndex ? window.FF.foldersUI : null; }
  function info() { var a = app(), h = a && a.state.header || {}; return { sname: h.sname || '', fname: h.fname || '' }; }
  function keyOf() { var i = info(); return norm(i.sname) + '|' + norm(i.fname); }
  function sameClient() {
    var k = keyOf(), a = app();
    if (vs.key !== k) { vs.key = k; vs.idx = null; vs.err = null; vs.loading = null; vs.cache = {}; }
    if (a && vs.stateRef !== a.state) { vs.stateRef = a.state; vs.cache = {}; }
  }
  function forget() { vs.idx = null; vs.err = null; vs.loading = null; vs.key = ''; vs.cache = {}; if (fu() && fu().forgetIndex) fu().forgetIndex(); }
  function setIdx(idx) { vs.idx = idx; vs.err = null; vs.cache = {}; }
  function invalidate() { vs.cache = {}; }                                                          // the overview changed (a load, a fill): which file is whose has to be worked out again
  function connected() { var f = fu(); return !!f && (!f.connected || f.connected().length > 0); }

  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/></svg>';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function sig(ref) { return [ref.role, ref.name, ref.number, ref.policyNo, ref.insurer, ref.product, ref.kind, ref.bright ? 1 : 0].join('|'); }
  /* The state of one item's button right now, from what is known: { ok, text }. Until the client's files have been listed it is "ok" (a click looks for the file); a list that covers only some folders (a Load's, or a walk cut short)
     never greys a button, because the file may be in a folder it did not look in. */
  function statusOf(ref) {
    if (!connected()) return { ok: false, code: 'connect', text: REASONS.connect };
    if (vs.err === 'client' || vs.err === 'names') return { ok: false, code: vs.err, text: REASONS[vs.err] };
    var neutral = { ok: true, text: vs.err === 'access' ? REASONS.access : (ref.name ? 'Opens “' + ref.name + '” from the client’s folder' : 'Opens the ' + WHAT[ref.role] + ' from the client’s folder') };
    if (!vs.idx) return neutral;
    var key = sig(ref); if (vs.cache[key]) return vs.cache[key];
    var r = pick(ref, vs.idx.files, takenBy(app().state, ref.path));
    return (vs.cache[key] = r.file ? { ok: true, text: (ref.astute ? 'Astute report' : TITLE[ref.role]) + ': ' + r.file.name + ' (opens inside the page)' } : vs.idx.partial ? neutral : { ok: false, code: r.reason, text: r.text });
  }
  /* The HTML of a View button (mode: 'studio' or 'pres'). '' when the item has no document. */
  /* Studio 3.5.1 (item 15, Paul 16:43): the name of a source document ("Statement 06/02/2024") as a link that opens it with one click; plain text when the document is not on file */
  function link(state, path, html, mode) {
    var ref = refFor(state, path); if (!ref || !ref.show) return html;
    return '<button type="button" class="dvbtn dvlink' + (mode === 'pres' ? ' dvp' : '') + '" data-vw="' + esc(path) + '" data-vm="' + (mode === 'pres' ? 'pres' : 'studio') + '" title="' + esc(statusOf(ref).text) + '">' + html + '</button>';
  }
  /* Studio 3.10.5 (Paul 08/12 18:39, item 4): "Cession letters (n)" beside View policy schedule, only when the policy has one or more; a short list (bank, account number, benefits and amounts ceded, date), each row opens its letter */
  function cessionList(state, itemPath, it, mode) {
    var L = window.OV && OV.calc ? OV.calc.cessionsOf(it) : []; if (!L.length) return '';
    var rows = L.map(function (c) { var k = (it.cessions || []).indexOf(c); return '<li>' + link(state, itemPath + '.cessions.' + k, esc(OV.calc.cessionLine(c)), mode) + '</li>'; }).join('');
    return '<details class="cesslist' + (mode === 'pres' ? ' dvp' : '') + '"><summary class="dvbtn' + (mode === 'pres' ? ' dvp' : '') + '">Cession letters (' + L.length + ')</summary><ul>' + rows + '</ul></details>';
  }
  function button(state, path, mode) {
    var ref = refFor(state, path); if (!ref || !ref.show) return '';
    return '<button type="button" class="dvbtn' + (mode === 'pres' ? ' dvp' : '') + '" data-vw="' + esc(path) + '" data-vm="' + (mode === 'pres' ? 'pres' : 'studio') + '" title="' + esc(statusOf(ref).text) + '">' + ICON + esc(ref.astute ? 'View Astute report' : LABEL[ref.role]) + '</button>';
  }
  /* Brings every button on the screen in line with what is known (a greyed button with its reason in Studio; no button at all in the Presentation). Asked for after every draw, so it is done at most about 8 times a second.
     It never lists the client's folder: 0.95 did, by itself, as soon as a button was on the screen, and a search of a big OneDrive folder behind the adviser's back could hold up "Load from client folder". */
  var paintT = null;
  function paint() { if (typeof document === 'undefined' || paintT) return; paintT = setTimeout(function () { paintT = null; paintNow(); }, 120); }
  var NOT_LINKED = 'Document not linked';
  function notLinked(b, on) {
    if (!b.hasAttribute('data-lbl')) b.setAttribute('data-lbl', b.innerHTML);
    b.hidden = false; b.disabled = !!on; b.classList.toggle('nolinkdoc', !!on);
    b.innerHTML = on ? ICON + NOT_LINKED : b.getAttribute('data-lbl');
    if (on) b.title = NOT_LINKED;
  }
  function paintNow() {
    if (typeof document === 'undefined') return;
    var a = app(); if (!a) return; sameClient(); vs.paints = (vs.paints || 0) + 1;
    [].forEach.call(document.querySelectorAll('.dvbtn[data-vw]'), function (b) {
      var ref = refFor(a.state, b.getAttribute('data-vw')), pres = b.getAttribute('data-vm') === 'pres';
      if (!ref) { if (pres) notLinked(b, true); else b.hidden = true; return; }
      var st = statusOf(ref); b.title = st.text;
      if (b.classList.contains('dvlink')) { b.hidden = false; b.disabled = !st.ok; b.classList.toggle('nolink', !st.ok); return; }          // a link stays as text when its document is not found
      if (pres) { notLinked(b, !st.ok); return; }          /* Studio 3.9.2 (Paul's redesign, item 6): in the Presentation a document that cannot be reached shows a disabled "Document not linked" button, never no button */
      if (ref.soft) { b.hidden = !st.ok; b.disabled = false; } else { b.hidden = false; b.disabled = !st.ok; b.classList.toggle('off', !st.ok); }          // Studio 3.4: a statement looked for by its number shows no button when none is found
    });
    dedupe(a.state);
    /* Studio 3.9.2: a button's label may change after the Presentation sized its slide; tell it to size the slide again */
    try { document.dispatchEvent(new CustomEvent('ov-view-painted')); } catch (e) { /* an old browser: nothing to tell */ }
  }
  /* Studio 3.9.3 (Paul 05/12, item 3): ONE View button per document per screen. The same document (the same file, or the same item when no file is named; an Astute report counts once per page) shown twice on one
     screen keeps ONE button: the one in a heading card (the Presentation's heading card, a Studio card's header), else the first; the others are hidden (data-dup). A link in a sentence (dvlink) is not a View button. */
  function docKey(ref) { return ref.role + '|' + (ref.name ? ref.name.toLowerCase() + (ref.astute && ref.page ? '#' + ref.page : '') : ref.path); }
  function dedupe(st) {
    if (typeof document === 'undefined') return;
    var groups = {};
    [].forEach.call(document.querySelectorAll('.dvbtn[data-vw]:not(.dvlink)'), function (b) {
      if (b.hasAttribute('data-dup')) { b.removeAttribute('data-dup'); b.hidden = false; }
      var ref = refFor(st, b.getAttribute('data-vw')); if (!ref) return;
      var k = (b.getAttribute('data-vm') || '') + '|' + docKey(ref); (groups[k] = groups[k] || []).push(b);
    });
    Object.keys(groups).forEach(function (k) {
      var bs = groups[k].filter(function (b) { return !b.hidden; }); if (bs.length < 2) return;
      var keep = bs.filter(function (b) { return b.closest && b.closest('.hcard, .qcard > header'); })[0] || bs[0];
      bs.forEach(function (b) { if (b !== keep) { b.hidden = true; b.setAttribute('data-dup', '1'); } });
    });
  }
  /* Lists the client's files for the buttons WITHOUT asking Chrome anything. Started by a click (the Presentation opens), never by the page by itself; stops after the walk's time limit (folders-ui TIMEOUTS.walk). */
  function warm() {
    var f = fu(); if (!f) return Promise.resolve(null); sameClient();
    if (vs.loading) return vs.loading;
    if (vs.idx && !vs.idx.seeded) return Promise.resolve(vs.idx);
    if (!connected()) return Promise.resolve(null);
    var key = vs.key;
    vs.loading = f.clientIndex(info(), { ask: false }).then(function (idx) {
      if (vs.key !== key) return null; vs.loading = null;
      if (idx && idx.reason) { if (/^(connect|access|names|client)$/.test(idx.reason)) { vs.err = idx.reason; vs.idx = null; } vs.cache = {}; } else setIdx(idx);
      paintNow(); return idx;
    }, function () { vs.loading = null; vs.err = 'error'; return null; });
    return vs.loading;
  }
  /* The files a "Load from client folder" has just listed: the buttons use them at once, with no second walk of the folder. That list covers only the folders the page reads documents from, so a file that is not in it is looked
     for in the whole client folder when its button is clicked. */
  function seed(label, files) {
    sameClient(); if (vs.idx && !vs.idx.seeded && !vs.idx.partial) return;
    setIdx({ label: label, files: files || [], partial: true, seeded: true }); paint();
  }

  /* ---------- the window ---------- */
  var cur = null;                                                                                 // the open window (one at a time)
  var ZOOMS = [0.5, 0.65, 0.8, 1, 1.25, 1.5, 2, 2.5, 3], PDFJS = 'vendor/pdf.min.js?v=20261124d', WORKER = 'vendor/pdf.worker.min.js?v=20261124d', FONTS = 'vendor/pdfjs-fonts/';          // the fonts pdf.js draws a document with when it does not carry its own (Helvetica, Times, Courier, Symbol)
  var loading = null;
  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (loading) return loading;
    loading = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = PDFJS; s.onload = function () { if (window.pdfjsLib) { window.pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER; res(window.pdfjsLib); } else rej(new Error('pdf.js did not start')); };
      s.onerror = function () { rej(new Error('pdf.js could not be loaded')); }; document.head.appendChild(s);
    });
    loading.catch(function () { loading = null; });
    return loading;
  }
  /* Studio 3.5: the text layer of a PDF, read on this computer (nothing sent), line by line; a scan gives no text */
  /* Studio 3.10.64 (WR Skills Fixes 1's retest, 18/12 13:15): the text of each page, one string per page (the same reading as pdfText), so a rule can look at ONE page (the signed copy's acceptance page sits past page 20) */
  function pdfPages(file, maxPages) { return pdfText(file, maxPages, true); }
  function pdfText(file, maxPages, asPages) {
    return loadPdfJs().then(function (lib) { return file.arrayBuffer().then(function (buf) { return lib.getDocument({ data: new Uint8Array(buf), standardFontDataUrl: FONTS }).promise; }); }).then(function (pdf) {
      var n = Math.min(pdf.numPages, maxPages || 6), pages = [];
      for (var i = 1; i <= n; i++) pages.push(pdf.getPage(i).then(function (pg) { return pg.getTextContent(); }).then(function (tc) {
        var out = '', lastY = null; tc.items.forEach(function (it) { var y = it.transform ? Math.round(it.transform[5]) : null; if (lastY !== null && y !== null && Math.abs(y - lastY) > 2) out += '\n'; else if (out && !/\s$/.test(out)) out += ' '; out += it.str; if (it.hasEOL) out += '\n'; lastY = y; }); return out;
      }));
      return Promise.all(pages).then(function (ts) { var dec = function (t) { return window.OV && OV.docs && OV.docs.puaDecode ? OV.docs.puaDecode(t) : t; }; return asPages ? ts.map(dec) : dec(ts.join('\n')); });          /* Studio 3.10.26 (item 4): a private font code is decoded */
    });
  }
  /* Studio 3.10.2 (item 1): the text of a PDF printed from a spreadsheet, row by row: the pieces on one line (the same height) sorted left to right and joined with ' | ', so a reader can tell the cells apart. */
  /* Studio 3.10.7 (the Fix Skills chat, on Paul's two real Liberty schedules): Liberty's text layer is EBCDIC (code page 500): every character is one EBCDIC byte ('LIBERTY' comes out as ÓÉÂÅÙãè, lowercase letters as the C1 controls 0x81 to 0xA9, which trim() and the row building lose).
     Each text item is decoded byte by byte BEFORE anything is trimmed or joined, but only when the decoded text of the document reads LIBERTY or POLICY and the raw text does not. */
  var CP500 = '\u0000\u0001\u0002\u0003\u009c\u0009\u0086\u007f\u0097\u008d\u008e\u000b\u000c\u000d\u000e\u000f\u0010\u0011\u0012\u0013\u009d\u0085\u0008\u0087\u0018\u0019\u0092\u008f\u001c\u001d\u001e\u001f\u0080\u0081\u0082\u0083\u0084\u000a\u0017\u001b\u0088\u0089\u008a\u008b\u008c\u0005\u0006\u0007\u0090\u0091\u0016\u0093\u0094\u0095\u0096\u0004\u0098\u0099\u009a\u009b\u0014\u0015\u009e\u001a\u0020\u00a0\u00e2\u00e4\u00e0\u00e1\u00e3\u00e5\u00e7\u00f1\u005b\u002e\u003c\u0028\u002b\u0021\u0026\u00e9\u00ea\u00eb\u00e8\u00ed\u00ee\u00ef\u00ec\u00df\u005d\u0024\u002a\u0029\u003b\u005e\u002d\u002f\u00c2\u00c4\u00c0\u00c1\u00c3\u00c5\u00c7\u00d1\u00a6\u002c\u0025\u005f\u003e\u003f\u00f8\u00c9\u00ca\u00cb\u00c8\u00cd\u00ce\u00cf\u00cc\u0060\u003a\u0023\u0040\u0027\u003d\u0022\u00d8\u0061\u0062\u0063\u0064\u0065\u0066\u0067\u0068\u0069\u00ab\u00bb\u00f0\u00fd\u00fe\u00b1\u00b0\u006a\u006b\u006c\u006d\u006e\u006f\u0070\u0071\u0072\u00aa\u00ba\u00e6\u00b8\u00c6\u00a4\u00b5\u007e\u0073\u0074\u0075\u0076\u0077\u0078\u0079\u007a\u00a1\u00bf\u00d0\u00dd\u00de\u00ae\u00a2\u00a3\u00a5\u00b7\u00a9\u00a7\u00b6\u00bc\u00bd\u00be\u00ac\u007c\u00af\u00a8\u00b4\u00d7\u007b\u0041\u0042\u0043\u0044\u0045\u0046\u0047\u0048\u0049\u00ad\u00f4\u00f6\u00f2\u00f3\u00f5\u007d\u004a\u004b\u004c\u004d\u004e\u004f\u0050\u0051\u0052\u00b9\u00fb\u00fc\u00f9\u00fa\u00ff\u005c\u00f7\u0053\u0054\u0055\u0056\u0057\u0058\u0059\u005a\u00b2\u00d4\u00d6\u00d2\u00d3\u00d5\u0030\u0031\u0032\u0033\u0034\u0035\u0036\u0037\u0038\u0039\u00b3\u00db\u00dc\u00d9\u00da\u009f';
  function cp500(str) { var o = ''; for (var i = 0; i < str.length; i++) { var c = str.charCodeAt(i); o += c < 256 ? CP500.charAt(c) : str.charAt(i); } return o; }
  function isEbcdic(strs) { var raw = strs.join(' '), dec = cp500(raw); return !/liberty|policy/i.test(raw) && /LIBERTY|POLICY/i.test(dec); }
  function pdfLines(file, maxPages) {
    return loadPdfJs().then(function (lib) { return file.arrayBuffer().then(function (buf) { return lib.getDocument({ data: new Uint8Array(buf), standardFontDataUrl: FONTS }).promise; }); }).then(function (pdf) {
      var n = Math.min(pdf.numPages, maxPages || 60), tcs = [];
      for (var i = 1; i <= n; i++) tcs.push(pdf.getPage(i).then(function (pg) { return pg.getTextContent(); }));
      return Promise.all(tcs).then(function (all) {
      var ebc = isEbcdic([].concat.apply([], all.map(function (tc) { return tc.items.map(function (it) { return String(it.str || ''); }); })));
      return all.map(function (tc) {
        var rows = [];
        tc.items.forEach(function (it) { var raw = String(it.str || ''); if (ebc && /^ *$/.test(raw)) return; var str = (ebc ? cp500(raw) : raw).trim();          /* a space pdf.js puts between two pieces is an ASCII space, never an EBCDIC byte */ if (!str || !it.transform) return; var y = it.transform[5], x = it.transform[4], r = rows.filter(function (q) { return Math.abs(q.y - y) <= 2.5; })[0]; if (!r) { r = { y: y, items: [] }; rows.push(r); } r.items.push({ x: x, w: +it.width || 0, s: str }); });
        rows.sort(function (a, b) { return b.y - a.y; });
        /* Studio 3.10.2: two pieces of text that touch (a figure split into 'R900' and '000.00' by the PDF) are one cell; a gap of a few points is a new cell */
        return rows.map(function (r) { var out = '', prev = null; r.items.sort(function (a, b) { return a.x - b.x; }).forEach(function (q) { if (prev && prev.w && q.x - (prev.x + prev.w) < 2.5 && q.x - (prev.x + prev.w) > -1) out += ' ' + q.s; else out += (prev ? ' | ' : '') + q.s; prev = q; }); return out; }).join('\n');
      }).join('\n');
      });
    });
  }
  /* Studio 3.10.9 (the Fix Skills chat's real-file audit, fault 9; the 3.10.10 rule for scans): a PDF with no text layer (a scanned Print-to-PDF schedule) is read as PICTURES, one per page, each turned upright first.
     A page placed sideways in the file is turned by autoTurn; a scan whose PIXELS lie on their side is turned by its ink: printed lines make strong bands across the reading direction, and a page of text leans to its left margin.
     The four turns (0, 90, 180, 270) are compared and the most readable kept. Nothing is sent from here; the caller sends the pictures. Resolves { pages: [{ base64, mediaType, turn }], text: n } (text: the characters of its text layer). */
  function inkTurn(g, w, h) {
    var rows = new Float64Array(h), cols = new Float64Array(w), T = 0, B = 0, L = 0, R = 0, tot = 0;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var v = g[y * w + x]; if (!v) continue; rows[y] += v; cols[x] += v; tot += v; if (y < h / 2) T += v; else B += v; if (x < w / 2) L += v; else R += v; }
    if (!tot) return 0;
    var vr = function (a) { var m = 0, i; for (i = 0; i < a.length; i++) m += a[i]; m /= a.length || 1; var q = 0; for (i = 1; i < a.length; i++) q += Math.abs(a[i] - a[i - 1]); return q / ((m || 1) * (a.length || 1)); };
    var across = vr(rows), down = vr(cols), sideways = down > across * 1.15;          // lines across the page give sharp changes from row to row
    if (!sideways) return (R - L) / tot > 0.06 ? 180 : 0;
    return (B - T) >= 0 ? 90 : 270;
  }
  function pageImagesUpright(file, maxPages) {
    return loadPdfJs().then(function (lib) { return file.arrayBuffer().then(function (buf) { return lib.getDocument({ data: new Uint8Array(buf), standardFontDataUrl: FONTS }).promise; }); }).then(function (pdf) {
      var n = Math.min(pdf.numPages, maxPages || 12), out = [], chars = 0, i = 0;
      function next() {
        if (++i > n) return Promise.resolve({ pages: out, text: chars });
        return pdf.getPage(i).then(function (pg) {
          return pg.getTextContent().then(function (tc) { tc.items.forEach(function (it) { chars += String(it.str || '').replace(/\s/g, '').length; }); return autoTurn(pg); }).then(function (t0) {
            var vp = pg.getViewport({ scale: 1.6, rotation: ((pg.rotate || 0) + t0) % 360 }), c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
            var cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
            return pg.render({ canvasContext: cx, viewport: vp }).promise.then(function () {
              var sw = Math.max(1, Math.round(c.width / 4)), sh = Math.max(1, Math.round(c.height / 4)), s2 = document.createElement('canvas'); s2.width = sw; s2.height = sh; s2.getContext('2d').drawImage(c, 0, 0, sw, sh);
              var d = s2.getContext('2d').getImageData(0, 0, sw, sh).data, g = new Uint8Array(sw * sh); for (var k = 0; k < sw * sh; k++) { var lum = (d[k * 4] + d[k * 4 + 1] + d[k * 4 + 2]) / 3; g[k] = lum < 128 ? 1 : 0; }
              var t1 = inkTurn(g, sw, sh), o = c;
              if (t1) { o = document.createElement('canvas'); var sw90 = t1 % 180 !== 0; o.width = sw90 ? c.height : c.width; o.height = sw90 ? c.width : c.height; var ox = o.getContext('2d'); ox.translate(o.width / 2, o.height / 2); ox.rotate(t1 * Math.PI / 180); ox.drawImage(c, -c.width / 2, -c.height / 2); }
              out.push({ base64: o.toDataURL('image/jpeg', 0.82).split(',')[1], mediaType: 'image/jpeg', turn: (t0 + t1) % 360, width: o.width, height: o.height });
            });
          });
        }).then(next);
      }
      return next();
    });
  }
  function host() { return document.fullscreenElement || document.webkitFullscreenElement || document.body; }

  var ROT = {};
  /* Studio 3.5.3 (Paul's real Cover Summary): a document can MIX upright pages and sideways pages, so each page also has its own turn (PROT[file][page]), remembered for the visit; the top buttons still turn every page */
  var PROT = {};
  /* Studio 3.5.3: auto-upright. A page whose biggest picture covers most of the page and is drawn turned (its own top pointing left, right or down), or whose text runs up or down the page, opens turned upright.
     It cannot see a scan whose PIXELS are sideways inside an upright picture: such a page still needs its own Rotate button. Returns the turn (0, 90, 180, 270) the page needs on top of its own /Rotate. */
  function turnOf(c, d) { if (Math.abs(c) > 3 * Math.abs(d)) return c < 0 ? 90 : 270; if (Math.abs(d) > 3 * Math.abs(c) && d < 0) return 180; return 0; }
  function autoTurn(pg) {
    var O = typeof window !== 'undefined' && window.pdfjsLib && window.pdfjsLib.OPS; if (!O || !pg.getOperatorList) return Promise.resolve(0);
    var vw = pg.view || [0, 0, 612, 792], pa = Math.abs((vw[2] - vw[0]) * (vw[3] - vw[1])) || 1, base = ((pg.rotate || 0) % 360 + 360) % 360;
    function rel(a) { return a == null ? 0 : ((a - base) % 360 + 360) % 360; }
    function mul(t, m) { return [t[0] * m[0] + t[1] * m[2], t[0] * m[1] + t[1] * m[3], t[2] * m[0] + t[3] * m[2], t[2] * m[1] + t[3] * m[3], t[4] * m[0] + t[5] * m[2] + m[4], t[4] * m[1] + t[5] * m[3] + m[5]]; }
    var IMG = [O.paintImageXObject, O.paintInlineImageXObject, O.paintImageMaskXObject, O.paintJpegXObject].filter(function (x) { return x != null; });
    return pg.getOperatorList().then(function (ol) {
      var m = [1, 0, 0, 1, 0, 0], st = [], best = null, area = 0;
      for (var i = 0; i < ol.fnArray.length; i++) {
        var f = ol.fnArray[i], a = ol.argsArray[i];
        if (f === O.save) st.push(m.slice()); else if (f === O.restore) { if (st.length) m = st.pop(); }
        else if (f === O.transform && a) m = mul([].slice.call(a), m);
        else if (f === O.paintFormXObjectBegin) { st.push(m.slice()); if (a && a[0] && a[0].length === 6) m = mul([].slice.call(a[0]), m); }
        else if (f === O.paintFormXObjectEnd) { if (st.length) m = st.pop(); }
        else if (IMG.indexOf(f) >= 0) { var ar = Math.abs(m[0] * m[3] - m[1] * m[2]); if (ar > area) { area = ar; best = m.slice(); } }
      }
      if (best && area > 0.5 * pa) { var tt = turnOf(best[2], best[3]); return tt ? rel(tt) : 0; }          // the picture's own top runs along (c, d)
      return pg.getTextContent().then(function (tc) {
        var n = { 0: 0, 90: 0, 180: 0, 270: 0 }, all = 0;
        (tc.items || []).forEach(function (it) { var t = it.transform || [1, 0, 0, 1], len = String(it.str || '').replace(/\s/g, '').length; if (!len) return; all += len;
          var x = t[0], y = t[1], k = Math.abs(y) > 3 * Math.abs(x) ? (y > 0 ? 90 : 270) : (Math.abs(x) > 3 * Math.abs(y) && x < 0 ? 180 : 0); n[k] += len; });          // the text runs along (a, b): up the page reads after a turn right
        var top = [90, 180, 270].sort(function (p, q) { return n[q] - n[p]; })[0];
        return all >= 20 && n[top] > 0.6 * all ? rel(top) : 0;
      });
    }).catch(function () { return 0; });
  }
  function show(o) {
    if (cur) cur.close();
    var el = document.createElement('div'); el.className = 'dvo' + (o.mode === 'pres' ? ' dvpres' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', o.title);
    el.innerHTML = '<div class="dvwin"><div class="dvbar"><div class="dvttl"><b class="dvt"></b><span class="dvs"></span></div><div class="dvact">' +
      '<button type="button" class="dvib" data-z="out" aria-label="Zoom out" title="Zoom out (minus key)">&minus;</button><button type="button" class="dvib dvpct" data-z="fit" title="Fit to the width of the window (0)">100%</button>' +
      '<button type="button" class="dvib" data-z="in" aria-label="Zoom in" title="Zoom in (plus key)">+</button>' +
      '<button type="button" class="dvib dvrot" data-z="rotl" aria-label="Rotate left" title="Rotate left (90 degrees, every page)">&#10226; Rotate left</button><span class="dvang" aria-live="polite" title="How far the pages are turned">0&deg;</span><button type="button" class="dvib dvrot" data-z="rotr" aria-label="Rotate right" title="Rotate right (90 degrees, every page)">Rotate right &#10227;</button>' +
      '<button type="button" class="dvib dvrot dvreset" data-z="rot0" aria-label="Reset the rotation" title="Reset: every page back as it opened (0 degrees; a page turned upright by itself stays upright)">Reset</button><button type="button" class="dvib dvclose" data-z="close" title="Close (Esc)">Close &#10005;</button></div></div>' +
      '<div class="dvpaper" tabindex="-1" role="document"><div class="dvmsg">Opening&hellip;</div></div></div>';
    var paper = el.querySelector('.dvpaper'), pct = el.querySelector('.dvpct'), t = el.querySelector('.dvt'), sub = el.querySelector('.dvs');
    t.textContent = o.title; sub.textContent = o.sub || '';
    /* Studio 3.5.1 (Paul 16:32): Rotate left / right, remembered per document for the visit; the file is never changed. Studio 3.5.3 (item 1): remembered per FILE (the file's name, set when it is opened): 3.5.2 kept one angle for every
       document of a kind ("Policy schedule"), so a turn given to one schedule was carried to the next schedule opened */
    var rkey = 'title:' + String(o.title || '') + '|' + String(o.sub || '');
    var ctl = { el: el, alive: true, rot: ROT[rkey] || 0, zi: ZOOMS.indexOf(1), pdf: null, pages: [], obs: null, blobUrl: null, opener: o.opener, native: false, ref: o.ref || null };
    var scrollY = window.scrollY, mainEl = document.getElementById('main'), mainTop = mainEl ? mainEl.scrollTop : 0;
    ctl.setSub = function (s) { sub.textContent = s || ''; }; ctl.setTitle = function (s) { t.textContent = s; el.setAttribute('aria-label', s); };
    ctl.say = function (text) { var m = paper.querySelector('.dvmsg'); if (m && !m.classList.contains('bad')) m.textContent = text; };
    ctl.message = function (text, bad) { paper.innerHTML = ''; var d = document.createElement('div'); d.className = 'dvmsg' + (bad ? ' bad' : ''); d.textContent = text; paper.appendChild(d); el.classList.add('nodoc'); };
    ctl.close = function () {
      if (!ctl.alive) return; ctl.alive = false; cur = null;
      try { if (ctl.obs) ctl.obs.disconnect(); ctl.pages.forEach(function (p) { if (p.task) try { p.task.cancel(); } catch (e) { /* done */ } }); if (ctl.pdf) ctl.pdf.destroy(); } catch (e) { /* closing */ }
      if (ctl.blobUrl) URL.revokeObjectURL(ctl.blobUrl);
      window.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', onResize); el.remove();
      if (mainEl) mainEl.scrollTop = mainTop; window.scrollTo(window.scrollX, scrollY);                // exactly where he was
      if (ctl.opener && document.contains(ctl.opener) && !ctl.opener.hidden && !ctl.opener.disabled) try { ctl.opener.focus({ preventScroll: true }); } catch (e) { /* gone */ }
    };
    function setZoom(i) {
      if (!ctl.pdf && !ctl.img) return; var n = Math.max(0, Math.min(ZOOMS.length - 1, i)); if (n === ctl.zi) return;
      var ratio = paper.scrollHeight ? (paper.scrollTop + paper.clientHeight / 2) / paper.scrollHeight : 0, rx = paper.scrollWidth ? (paper.scrollLeft + paper.clientWidth / 2) / paper.scrollWidth : 0;
      ctl.zi = n; layout(); paper.scrollTop = Math.max(0, ratio * paper.scrollHeight - paper.clientHeight / 2); paper.scrollLeft = Math.max(0, rx * paper.scrollWidth - paper.clientWidth / 2);
    }
    function label() { pct.textContent = Math.round(ZOOMS[ctl.zi] * 100) + '%'; el.querySelector('[data-z="out"]').disabled = ctl.zi <= 0; el.querySelector('[data-z="in"]').disabled = ctl.zi >= ZOOMS.length - 1; }
    var ang = el.querySelector('.dvang');
    function showAngle() { ang.textContent = ctl.rot + '\u00b0'; el.setAttribute('data-rot', ctl.rot); el.querySelector('[data-z="rot0"]').disabled = !ctl.rot && !ctl.pages.some(function (p) { return p.man; }); }
    /* Studio 3.5.3 (item 1): every way a document is shown turns: pdf.js pages, a picture, and Chrome's own viewer (used only when pdf.js cannot open the file: 3.5.2 did nothing there, so the page stayed sideways) */
    ctl.rotate = function (d, abs) { if (!ctl.pdf && !ctl.img && !ctl.native) return; ctl.rot = abs ? 0 : ((ctl.rot + d) % 360 + 360) % 360; ROT[rkey] = ctl.rot;
      if (abs) { PROT[rkey] = {}; ctl.pages.forEach(function (p) { p.man = 0; }); }          // Reset: every page back as it opened (a page turned upright by itself stays upright)
      showAngle(); layout(); };
    /* Studio 3.5.3: one page's own turn, on top of the turn of every page; remembered per file and page for the visit */
    ctl.rotatePage = function (n, d) { var p = ctl.pages[n - 1]; if (!p) return; p.man = ((p.man + d) % 360 + 360) % 360; var m = PROT[rkey] || (PROT[rkey] = {}); if (p.man) m[n] = p.man; else delete m[n]; size(p); showAngle(); };
    ctl.pageAngle = function (n) { var p = ctl.pages[n - 1]; return p ? { auto: p.auto || 0, own: p.man, all: ctl.rot, shown: rotOf(p) } : null; };
    ctl.useKey = function (name) { rkey = 'file:' + String(name || '').toLowerCase(); ctl.rot = ROT[rkey] || 0; showAngle(); };
    ctl.zoomBy = function (d) { setZoom(ctl.zi + d); }; ctl.zoomFit = function () { setZoom(ZOOMS.indexOf(1)); };
    function avail() { return Math.max(200, paper.clientWidth - 36); }
    function layout() {                                                                          // sizes of every page at this zoom; the visible ones are drawn again
      if (ctl.native) {          /* Chrome's own viewer in its frame, turned as a whole (the box changes shape: the frame takes the window's height as its width) */
        var fr = paper.querySelector('.dvframe'); if (!fr) return; var pw = paper.clientWidth, ph = paper.clientHeight, sd = ctl.rot % 180 !== 0;
        fr.style.position = 'absolute'; fr.style.width = (sd ? ph : pw) + 'px'; fr.style.height = (sd ? pw : ph) + 'px'; fr.style.left = ((pw - (sd ? ph : pw)) / 2) + 'px'; fr.style.top = ((ph - (sd ? pw : ph)) / 2) + 'px';
        fr.style.transform = ctl.rot ? 'rotate(' + ctl.rot + 'deg)' : ''; fr.setAttribute('data-rot', ctl.rot); return;
      }
      label(); var w = avail() * ZOOMS[ctl.zi];
      if (ctl.img) {          /* Studio 3.5.2 (item 1): a picture is drawn turned onto a canvas (its pixels are upright, not a CSS turn), as wide as the window */
        var im = ctl.img, cv = ctl.icv, side = ctl.rot % 180 !== 0, nw = im.naturalWidth, nh = im.naturalHeight; if (!cv || !nw) return;
        var ow = side ? nh : nw, oh = side ? nw : nh, k = Math.min(1, 4096 / Math.max(ow, oh)); cv.width = Math.round(ow * k); cv.height = Math.round(oh * k); cv.style.width = w + 'px'; cv.style.height = Math.round(w * oh / ow) + 'px';
        var g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.translate(cv.width / 2, cv.height / 2); g.rotate(ctl.rot * Math.PI / 180); g.drawImage(im, -nw * k / 2, -nh * k / 2, nw * k, nh * k);
        cv.setAttribute('data-rot', ctl.rot); return;
      }
      ctl.pw = w; ctl.pages.forEach(size);
    }
    function rotOf(p) { return ((p.pdfPage.rotate || 0) + ctl.rot + (p.auto || 0) + (p.man || 0)) % 360; }          // the file's own /Rotate, every page's turn, the page's turn upright by itself, the page's own turn
    function size(p) {
      if (p.task) { try { p.task.cancel(); } catch (e) { /* done */ } p.task = null; }
      p.gen = (p.gen || 0) + 1;          /* Studio 3.5.2 (item 1): a drawing begun before this turn or zoom may still finish (a big scanned page draws slowly); its picture belongs to the old turn and is thrown away */
      var w = ctl.pw || avail(), v1 = p.pdfPage.getViewport({ scale: 1, rotation: rotOf(p) }); p.w = v1.width; p.h = v1.height;
      p.scale = w / p.w; p.div.style.width = Math.round(w) + 'px'; p.div.style.height = Math.round(p.h * p.scale) + 'px'; p.done = false; if (p.canvas) { p.canvas.remove(); p.canvas = null; }
      var own = ((p.auto || 0) + p.man) % 360; p.div.setAttribute('data-rot', rotOf(p)); if (p.ang) p.ang.textContent = own + '\u00b0';
      if (p.vis) draw(p);
    }
    function draw(p) {
      if (p.done || p.task || !ctl.alive) return;
      if (p.auto === undefined) {          /* Studio 3.5.3: first look whether the page needs turning upright, then draw it once, the right way round */
        if (p.det) return; p.det = true; autoTurn(p.pdfPage).then(function (a) { if (!ctl.alive) return; p.auto = a || 0; if (p.auto) p.div.setAttribute('data-auto', p.auto); size(p); }); return;
      }
      var dpr = Math.min(window.devicePixelRatio || 1, 2), rt = rotOf(p), vp = p.pdfPage.getViewport({ scale: p.scale * dpr, rotation: rt }); while (vp.width * vp.height > 16e6 && dpr > 1) { dpr = Math.max(1, dpr - .5); vp = p.pdfPage.getViewport({ scale: p.scale * dpr, rotation: rt }); }
      var c = document.createElement('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height); c.style.width = '100%'; c.style.height = '100%';
      var task = p.pdfPage.render({ canvasContext: c.getContext('2d'), viewport: vp }), gen = p.gen; p.task = task; c.setAttribute('data-rot', rt);
      task.promise.then(function () { if (gen !== p.gen) return; p.task = null; if (!ctl.alive || p.canvas) return; p.canvas = c; p.done = true; p.div.appendChild(c); p.div.classList.add('rd'); }, function (e) {
        if (gen === p.gen) p.task = null;
        if (e && e.name !== 'RenderingCancelledException' && ctl.alive && ctl.bytes && !ctl.native) {          /* Studio 3.5.3: a page pdf.js cannot draw (a picture it cannot decode) is never left blank: the whole file goes to Chrome's own viewer, which turns too */
          ctl.engineError = (e && e.message) || 'a page could not be drawn'; var bytes = ctl.bytes; try { if (ctl.obs) ctl.obs.disconnect(); } catch (x) { /* gone */ } ctl.pdf = null; ctl.pages = [];
          ctl.showNative(new Blob([bytes], { type: 'application/pdf' })); ctl.setSub('Shown in Chrome’s own viewer: the page’s viewer could not draw this file (' + ctl.engineError + '). Rotate still turns it.');
        }
      });
    }
    ctl.showImage = function (file) {
      paper.innerHTML = ''; var img = document.createElement('img'); img.className = 'dvimg'; ctl.blobUrl = URL.createObjectURL(file); img.onload = function () { if (ctl.alive) layout(); }; img.src = ctl.blobUrl; img.alt = o.title; ctl.img = img; ctl.icv = document.createElement('canvas'); ctl.icv.className = 'dvimg'; ctl.icv.setAttribute('role', 'img'); ctl.icv.setAttribute('aria-label', o.title); paper.appendChild(ctl.icv); el.classList.remove('nodoc'); el.setAttribute('data-engine', 'image'); layout();
    };
    ctl.showNative = function (file) {                                                          // pdf.js could not open it (a password, a damaged file): the browser's own viewer in the same window
      paper.innerHTML = ''; ctl.native = true; el.classList.add('native'); el.classList.remove('nodoc');
      ctl.blobUrl = URL.createObjectURL(new Blob([file], { type: 'application/pdf' })); var f = document.createElement('iframe'); f.className = 'dvframe'; f.title = o.title; f.src = ctl.blobUrl; paper.appendChild(f);
      el.setAttribute('data-engine', 'native'); layout();
    };
    ctl.showPdf = function (pdf) {
      ctl.pdf = pdf; paper.innerHTML = ''; el.classList.remove('nodoc'); ctl.pages = []; el.setAttribute('data-engine', 'pdfjs');
      var n = pdf.numPages, made = [];
      for (var i = 1; i <= n; i++) made.push(pdf.getPage(i));
      return Promise.all(made).then(function (pgs) {
        if (!ctl.alive) return;
        ctl.obs = new IntersectionObserver(function (es) { es.forEach(function (e) { var p = e.target.__p; p.vis = e.isIntersecting; if (p.vis) draw(p); }); }, { root: paper, rootMargin: '900px 0px' });
        pgs.forEach(function (pg, k) {
          var vp = pg.getViewport({ scale: 1 }), d = document.createElement('div'); d.className = 'dvpage'; d.setAttribute('data-n', k + 1);
          var p = { div: d, pdfPage: pg, w: vp.width, h: vp.height, scale: 1, vis: false, done: false, task: null, canvas: null, man: (PROT[rkey] || {})[k + 1] || 0 }; d.__p = p; ctl.pages.push(p); paper.appendChild(d); ctl.obs.observe(d);
          /* Studio 3.5.3: this page's own Rotate left / right (a corner of the page): only this page turns */
          var pc = document.createElement('div'); pc.className = 'dvpctl'; pc.innerHTML = '<button type="button" class="dvpb" data-pr="-90" aria-label="Rotate page ' + (k + 1) + ' left" title="Rotate this page left (only page ' + (k + 1) + ')">&#10226;</button><span class="dvpang" title="How far this page is turned">0&deg;</span><button type="button" class="dvpb" data-pr="90" aria-label="Rotate page ' + (k + 1) + ' right" title="Rotate this page right (only page ' + (k + 1) + ')">&#10227;</button>';
          d.appendChild(pc); p.ang = pc.querySelector('.dvpang');
        });
        layout(); showAngle(); paper.focus({ preventScroll: true });
        var pg = ctl.ref && parseInt(ctl.ref.page, 10);                                                       // an Astute report opens at the page where the item is listed (best effort: the page the reading gave, kept inside the file)
        if (pg >= 1 && pg <= ctl.pages.length) {
          var goPage = function () { if (ctl.alive) paper.scrollTop += ctl.pages[pg - 1].div.getBoundingClientRect().top - paper.getBoundingClientRect().top - 8; };          // done again one frame later: the scroll bar appearing changes the page sizes
          goPage(); if (typeof requestAnimationFrame === 'function') requestAnimationFrame(function () { goPage(); requestAnimationFrame(goPage); });
          ctl.setSub('Astute report: page ' + pg);
        }
      });
    };
    function onKey(ev) {
      if (!ctl.alive) return;
      var k = ev.key;
      if (k === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); ctl.close(); return; }
      if (k === 'Tab') {                                                                         // the focus stays inside the window: the buttons, then round again
        var bs = [].slice.call(el.querySelectorAll('button:not(:disabled)')), at = bs.indexOf(document.activeElement), last = bs.length - 1;
        if (bs.length && (!el.contains(document.activeElement) || document.activeElement === paper || (ev.shiftKey && at === 0) || (!ev.shiftKey && at === last))) {
          ev.preventDefault(); bs[ev.shiftKey ? (at <= 0 || document.activeElement === paper ? last : 0) : 0].focus();
        }
        ev.stopImmediatePropagation(); return;
      }
      if (!ctl.native && (k === '+' || k === '=' )) { ev.preventDefault(); ctl.zoomBy(1); } else if (!ctl.native && (k === '-' || k === '_')) { ev.preventDefault(); ctl.zoomBy(-1); } else if (!ctl.native && k === '0') { ev.preventDefault(); ctl.zoomFit(); }
      if (k !== 'Enter' && k !== ' ') ev.stopImmediatePropagation();                              // nothing behind the window (the Presentation's arrow keys) hears a key meant for it; the keys still scroll the document
    }
    function onResize() { if (ctl.alive && (ctl.pdf || ctl.img || ctl.native)) layout(); }
    el.addEventListener('click', function (e) {
      var pb = e.target.closest('[data-pr]'); if (pb) { var pd = pb.closest('.dvpage'); if (pd) ctl.rotatePage(+pd.getAttribute('data-n'), +pb.getAttribute('data-pr')); return; }
      var b = e.target.closest('[data-z]'); if (b) { var z = b.getAttribute('data-z'); if (z === 'close') ctl.close(); else if (z === 'in') ctl.zoomBy(1); else if (z === 'rotl') ctl.rotate(-90); else if (z === 'rotr') ctl.rotate(90); else if (z === 'rot0') ctl.rotate(0, true); else if (z === 'out') ctl.zoomBy(-1); else ctl.zoomFit(); return; }
      if (e.target === el) ctl.close();
    });
    el.addEventListener('wheel', function (e) {
      var inPaper = paper.contains(e.target);
      if (e.ctrlKey && !ctl.native && inPaper) { e.preventDefault(); ctl.zoomBy(e.deltaY < 0 ? 1 : -1); return; }                 // Ctrl + wheel zooms the document, not the page behind it
      if (!inPaper) e.preventDefault();                                                                                              // a wheel over the dark edge or the bar never moves the screen behind
    }, { passive: false });
    host().appendChild(el); window.addEventListener('keydown', onKey, true); window.addEventListener('resize', onResize);
    el.querySelector('[data-z="in"]').disabled = true; el.querySelector('[data-z="out"]').disabled = true;
    showAngle(); el.classList.add('nodoc'); paper.focus({ preventScroll: true }); cur = ctl; return ctl;
  }

  /* ---------- opening a file ---------- */
  function readFile(ctl, file, name, ref) {
    ctl.setTitle((ref && ref.astute ? 'Astute report' : TITLE[ref ? ref.role : 'quote']) + ': ' + name); if (ctl.useKey) ctl.useKey(name);
    if (IMAGE.test(name)) { ctl.showImage(file); return Promise.resolve(); }
    return file.arrayBuffer().then(function (buf) {
      ctl.bytes = buf.slice(0);
      var opened = function (pdf) {
        if (!ctl.alive) { pdf.destroy(); return; }
        if (ref && ref.bright && ref.role === 'schedule' && !ref.astute && pdf.numPages > 30) ctl.setSub('This file has ' + pdf.numPages + ' pages: it may be the owner’s manual, not the policy summary schedule');
        return ctl.showPdf(pdf);
      };
      return loadPdfJs().then(function (lib) {
        return lib.getDocument({ data: new Uint8Array(buf.slice(0)), standardFontDataUrl: FONTS }).promise.then(opened, function () {          /* Studio 3.5.3: one more try with the simpler settings before Chrome's own viewer */
          return lib.getDocument({ data: new Uint8Array(buf.slice(0)), standardFontDataUrl: FONTS, isEvalSupported: false, disableFontFace: true, useSystemFonts: false }).promise.then(opened);
        });
      }).catch(function (e) {
        if (!ctl.alive) return; ctl.engineError = e && e.message ? e.message : String(e || 'unknown');
        ctl.showNative(new Blob([buf], { type: 'application/pdf' }));
        ctl.setSub('Shown in Chrome’s own viewer: the page’s viewer could not open this file (' + ctl.engineError + '). Rotate still turns it.');
        if (typeof console !== 'undefined') console.warn('WR document window: pdf.js could not open ' + name + ': ' + ctl.engineError);
      });
    });
  }
  function resolve(ref, ask, say) {
    var f = fu(); sameClient();
    if (!f) return Promise.resolve({ reason: 'connect', text: REASONS.connect });
    var taken = takenBy(app() && app().state, ref.path);
    function answer(idx) {
      var r = pick(ref, idx.files, taken); if (r.file) return r;
      if (idx.partial) return { reason: 'partial', text: 'The client’s folder is big: its list was cut short, and ' + (ref.name ? '“' + ref.name + '”' : 'the ' + WHAT[ref.role]) + ' was not in what was found. Open it from your own folder instead.' };
      return { reason: r.reason, text: r.text };
    }
    if (vs.idx) { var r0 = pick(ref, vs.idx.files, taken); if (r0.file) return Promise.resolve(r0); if (!vs.idx.seeded) return Promise.resolve(answer(vs.idx)); }   // a list from a Load covers only some folders: look in the whole folder
    return f.clientIndex(info(), { ask: !!ask, onStage: say }).then(function (idx) {
      if (idx && idx.reason) { if (/^(connect|access|names|client)$/.test(idx.reason)) { vs.err = idx.reason; vs.idx = null; vs.cache = {}; } return { reason: idx.reason, text: REASONS[idx.reason] || 'The client’s folder could not be read.' }; }
      setIdx(idx); return answer(idx);
    }, function (e) { return { reason: 'error', text: 'Could not look through the client’s folders (' + (e && e.message ? e.message : 'unknown error') + ').' }; });
  }
  /* A click on a View button (path of the item, the button, 'studio' or 'pres'). The window opens at once ("Opening...") so the click is answered while the folder is searched and Chrome asks for permission. */
  function open(path, opener, mode) {
    var a = app(); if (!a) return Promise.resolve();
    var ref = refFor(a.state, path); if (!ref) return Promise.resolve();
    var ctl = show({ title: TITLE[ref.role], sub: mode === 'pres' ? '' : 'Opened from the client’s folder · Close (or Esc) brings you back to where you were', mode: mode, opener: opener, ref: ref });
    var again = false, STAGE = { permission: 'Waiting for Chrome’s permission question (look next to the address bar)…', find: 'Looking for the client’s folder…', walk: 'Looking through the client’s folder…' }, t0 = Date.now(), base = 'Opening…';
    var tick = setInterval(function () { if (!ctl.alive) return clearInterval(tick); ctl.say(base + ' ' + Math.round((Date.now() - t0) / 1000) + ' s'); }, 1000);
    function attempt() {
      return resolve(ref, true, function (st) { base = STAGE[st] || 'Opening…'; if (ctl.alive) ctl.say(base); }).then(function (r) {
        if (!ctl.alive) return;
        if (r.reason) { ctl.message(r.text, true); ctl.setSub(''); ctl.setTitle(TITLE[ref.role] + ': not opened'); paint(); return; }
        return r.file.handle.getFile().then(function (file) { paint(); return readFile(ctl, file, r.file.name, ref); }, function (e) {
          if (!again) { again = true; forget(); sameClient(); return attempt(); }                  // the folder changed since it was listed: look once more
          ctl.message('The file “' + r.file.name + '” could not be opened (' + (e && e.message ? e.message : 'unknown error') + ').', true);
        });
      });
    }
    return attempt().catch(function (e) { if (ctl.alive) ctl.message('The document could not be opened (' + (e && e.message ? e.message : 'unknown error') + ').', true); }).then(function () { clearInterval(tick); });
  }

  return {
    PAPER: PAPER, VIEWABLE: VIEWABLE, LABEL: LABEL, TITLE: TITLE, MANUAL: MANUAL, ZOOMS: ZOOMS, REASONS: REASONS, norm: norm, hit: hit, hasNum: hasNum, foreign: foreign, takenBy: takenBy, refFor: refFor, cessionList: cessionList, pick: pick, statusOf: statusOf, button: button, paint: paint, paintNow: paintNow, dedupe: dedupe, docKey: docKey, warm: warm, ensure: warm, seed: seed, invalidate: invalidate, forget: forget,
    NOT_LINKED: NOT_LINKED, open: open, show: show, readFile: readFile, pdfLines: pdfLines, pdfPages: pdfPages, pageImagesUpright: pageImagesUpright, inkTurn: inkTurn, cp500: cp500, isEbcdic: isEbcdic, autoTurn: autoTurn, turnOf: turnOf, pageTurns: function () { return PROT; }, link: link, loadPdfJs: loadPdfJs, pdfText: pdfText, state: vs, current: function () { return cur; }
  };
});
