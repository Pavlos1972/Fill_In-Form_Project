/* The Client Overview's data (docs/OVERVIEW-DATA-CONTRACT.md): the saved file's layout, saving and opening it, the changes the page makes (typing, adding a quote or a line, removing and undoing), and the pre-fill
   from the Fact Find. State is plain data. Every row holds a status st (empty, ff, verify, confirmed), the document it came from (src) and who wrote it (by).
   Blocks 1, 3 and 8 follow the Fact Find: the page adds a skeleton item for every Fact Find row (tied to it by its ffKey) and never removes one. Loads in the browser (window.OV.store) and in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./util.js'), require('./ov-schema.js'), require('./ov-calc.js'));
  else { root.OV = root.OV || {}; root.OV.store = factory(root.FF.util, root.OV.schema, root.OV.calc); }
})(typeof self !== 'undefined' ? self : this, function (util, schema, calc) {
  var APP_ID = schema.APP_ID, FF_APP_ID = 'wr-fact-find', ST = { empty: 1, ff: 1, verify: 1, confirmed: 1 };
  var seq = 0;
  function bkWord(b) { return /^other broker$/i.test(String(b || '').trim()) ? 'Another broker' : b; }          // Studio 3.1: never the words Other broker
  function uid(prefix) { seq++; return prefix + '-' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6) + seq.toString(36); }
  function clone(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  function str(v) { return v == null ? '' : String(v).trim(); }
  function money(v) { var t = str(v); return t === '' || !/\d/.test(t) ? null : calc.r2(util.num(t)); }

  /* ---------- a blank overview ---------- */
  function blank() {
    var s = { app: APP_ID, schema: schema.version, created: new Date().toISOString(), modified: null,
      header: { fname: '', sname: '', dob: null, broker: 'Paul Kafentzis', overviewDate: schema.todayDMY(), meetingDate: null, astuteDate: null, astuteNone: null, astuteSum: null, astuteNums: null, classicNums: null, folderNums: null, netIncome: null, grossIncome: null, disabilityAge: null, sevRequest: null, premiumBudget: null, premiumBudgetSrc: null, previous: null, reviewYear: null },
      factFind: null, documents: [], settings: { standards: clone(schema.STANDARDS), tolerance: 1.00 },
      blocks: { policies: { items: [] }, fna: { quotes: [] }, group: { items: [] }, shortfallQuote: { quotes: [] }, reduced: { quotes: [] }, comparative: { quotes: [] }, investments: { items: [] }, proposed: { items: [] }, goals: { items: [] }, other: { items: [] },
        svFna: { quotes: [] }, svShortfall: { quotes: [] }, svReduced: { quotes: [] }, svIncrease: { quotes: [] }, svReduction: { quotes: [] }, svChange: { quotes: [] } },
      computed: null, history: [], ffClashes: [], sectionComments: {} };
    s.blocks.other.items = schema.OTHER_KEYS.map(function (k) { return otherItem(k.key); });
    return s;
  }
  function otherItem(key) { return { id: 'other-' + key, key: key, company: '', product: '', policyNo: '', wr: false, note: '', premium: null, st: 'empty', src: null, by: 'page' }; }

  /* ---------- what a typed cell holds ---------- */
  /* Money and percent cells: a number, "N/A", "Not found", or nothing (null). */
  function parseNum(text) {
    var t = str(text);
    if (t === '') return null;
    if (/^n\/?a$/i.test(t)) return 'N/A';
    if (/^not\s*found$/i.test(t) || /^not\s*on\s*(the\s*)?document$/i.test(t)) return 'Not found';          // Studio 3.1: "Not on document" typed is stored as the contract's "Not found"
    return /\d/.test(t) ? calc.r2(util.num(t)) : null;
  }
  function parseCell(text, kind) {
    var t = str(text);
    if (kind === 'money' || kind === 'pct' || kind === 'num') return parseNum(t);
    if (kind === 'date') { if (t === '') return null; var d = util.parseDate(t); return d ? util.formatDate(d) : t; }
    if (kind === 'lines') { var ls = String(text == null ? '' : text).split(/\r?\n+/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 3); return ls.length ? ls : null; }          // the ACI in short points: one per line, up to three
    if (kind === 'bool') return text === true || text === 'true' || text === 'on' || text === '1';
    if (kind === 'tri') return t === '' ? null : (text === true || t === 'true');
    return t === '' ? null : t;
  }
  /* An adviser's CHOICE (a quote's status, underwriting outcome, terms, replacement answers, the broker on record) is not a check of a document's figures: it never turns an amber row green (round 1.1). */
  var CHOICE = /(^|\.)(status|uw|second|brokerRecord|brokerChangedDate|counterOf)$|\.(terms|repl|offer)\./;
  function pathParts(path) { return String(path).split('.'); }
  function pathGet(state, path) { var o = state; pathParts(path).forEach(function (k) { o = o == null ? undefined : o[k]; }); return o; }
  /* Set the value at a path ("blocks.fna.quotes.0.lines.2.life.lump"). The row it belongs to becomes "confirmed" and "person" (somebody typed it). Returns the value stored. */
  function setPath(state, path, text, kind) {
    var parts = pathParts(path), o = state, owner = null, ownerAt = -1, val = parseCell(text, kind);
    for (var i = 0; i < parts.length - 1; i++) { o = o[parts[i]]; if (o == null) return undefined; if (typeof o === 'object' && !Array.isArray(o) && Object.prototype.hasOwnProperty.call(o, 'st')) { owner = o; ownerAt = i; } }
    var last = parts[parts.length - 1];
    o[last] = val;
    if (parts.length >= 3) { var ln = pathGet(state, parts.slice(0, -2).join('.')); if (ln && ln.via && typeof ln.via === 'object') delete ln.via[parts.slice(-2).join('.')]; if (ln && ln.oldsrc && typeof ln.oldsrc === 'object') delete ln.oldsrc[parts.slice(-2).join('.')]; }          /* Studio 3.5: and no longer from an overview or a Fact Find */          // a figure somebody types is no longer "from the FNA quote" or "from the email"
    var tp = /\.premium$/.exec(path); if (tp && calc.isNum(val) && o && typeof o === 'object') { o.feeIn = val; o.feeTyped = true; delete o.feeAssumed; }          /* Studio 3.10.7 (Paul 10:41): a premium Paul types is kept exactly as typed: the policy fee is never added to it */
    var pm = /^(.*\.quotes\.\d+)\.premium$/.exec(path); if (pm && calc.isNum(val)) { var pq = pathGet(state, pm[1]); if (pq && pq.counterOf && pq.offer && typeof pq.offer === 'object' && calc.isNum(pq.offer.revPremium)) { pq.offer.revPremium = val; pq.offer.quotePremium = val; } }          // a premium the adviser types on a counter offer is his check of the figure: the letter's figure follows it, so the next settling does not put the old one back
    var am = /^(blocks\.policies\.items\.\d+)\.aciText$/.exec(path); if (am) { var ap = pathGet(state, am[1]), fx = /^\s*(\d+(?:[.,]\d+)?)\s*%?\s*(?:fixed)?\s*$/i.exec(String(val || '')), ag = /^\s*(\d+(?:[.,]\d+)?)\s*%?\s*\+\s*age/i.exec(String(val || '')); if (ap && (fx || ag)) ap.aci = calc.r2(parseFloat((fx || ag)[1].replace(',', '.'))); }          /* Studio 3.2 (item 3): the policy's ONE ACI box: "10% fixed" or "7.5% + age rated"; the percentage key follows it */
    var tb = /^(.*\.lines\.\d+)\.bank$/.exec(path); if (tb) { var tln = pathGet(state, tb[1]); if (tln && typeof tln === 'object') { tln.via = tln.via && typeof tln.via === 'object' ? tln.via : {}; tln.via.bank = 'typed'; if (tln.oldsrc) delete tln.oldsrc.bank; } }          // Studio 3.5.6: a bank the adviser types is his: never cleaned away as another debt's bank
    var tr = /^(.*\.terms\.(?:loadings|exclusions)\.\d+)\.[A-Za-z]+$/.exec(path); if (tr) { var trow = pathGet(state, tr[1]); if (trow && typeof trow === 'object') trow.by = 'person'; }          // a figure typed in a term row is the adviser's, whatever its colour: a second reading of the letter does not overwrite it
    if (owner && !CHOICE.test(path)) { owner.st = 'confirmed'; owner.by = 'person'; delete owner.match; }
    if (owner && ownerAt >= 0 && !CHOICE.test(path)) { owner.typed = owner.typed && typeof owner.typed === 'object' ? owner.typed : {}; owner.typed[parts.slice(ownerAt + 1).join('.')] = true; }          /* Studio 3.10.9 (item 9): the figures Paul really TYPED (a tick is not typing): only these beat a newer document */
    return val;
  }
  /* A row (a quote, a line, an item) is checked by a person: it turns green. */
  /* Studio 3.5.3 (item 2): Paul accepts a check: kept in the file (settings.accepted, by the check's own words, so it comes back when its figures change); undone from the Checks panel */
  /* Studio 3.10.9 (item 6): another insurer's policy: Paul's choice of Standard rates / Loadings and/or exclusions, and the terms he types or reads from the schedule (saved with the policy; a Re-read never touches them) */
  function setTermsChoice(state, path, v) { var it = pathGet(state, path); if (!it) return false; if (v === 'standard' || v === 'terms') it.termsChoice = v; else delete it.termsChoice; return true; }
  function setTermsText(state, path, text, src) {
    var it = pathGet(state, path); if (!it) return false; var tx = String(text || '');
    if (!tx.trim()) { delete it.termsText; return true; }
    it.termsText = { text: tx, src: src && typeof src === 'object' ? src : { kind: 'typed', date: schema.todayDMY() } }; return true;
  }
  function acceptCheck(state, key, on) {
    state.settings = state.settings || {}; var a = state.settings.accepted = state.settings.accepted || {};
    var sk = calc.stableAcceptKey(key);          /* Studio 3.10.15 (item H): kept under the stable key; Undo also takes away a tick saved under the older full words */
    if (on === false) Object.keys(a).forEach(function (k) { if (calc.stableAcceptKey(k) === sk) delete a[k]; }); else { var was = null; Object.keys(a).forEach(function (k) { if (k !== sk && calc.stableAcceptKey(k) === sk) { was = was || a[k]; delete a[k]; } }); a[sk] = a[sk] || was || { by: 'Paul', at: schema.todayDMY() }; }
    if (!Object.keys(a).length) delete state.settings.accepted; return true;
  }
  function accept(state, path) { var o = pathGet(state, path); if (o && typeof o === 'object') { o.st = 'confirmed'; o.by = 'person'; return true; } return false; }
  function acceptAll(state) {
    var n = 0;
    walkRows(state, function (r) { if (r.st === 'ff' || r.st === 'verify') { r.st = 'confirmed'; r.by = 'person'; n++; } });
    schema.QUOTE_KINDS.forEach(function (k) { (state.blocks[schema.blockOfQuote[k]].quotes || []).forEach(function (q) { if (!q.removed && q.counterOf) n += confirmTerms(state, null, q); }); });          // the terms read from a letter are checked too
    return n;
  }
  /* Every row that carries a status: items, quotes and their lines. */
  function walkRows(state, fn) {
    Object.keys(state.blocks).forEach(function (b) {
      var blk = state.blocks[b];
      (blk.items || []).forEach(function (it) { fn(it, b); (it.lines || []).forEach(function (l) { fn(l, b); }); });
      (blk.quotes || []).forEach(function (q) { fn(q, b); (q.lines || []).forEach(function (l) { fn(l, b); }); });
    });
  }

  /* ---------- quotes and lines ---------- */
  function newLine(type, o) {
    var t = schema.lineTypesById[type] || schema.lineTypesById.other, l = { id: uid('l'), type: t.id, label: t.l, term: t.term || null,
      life: { lump: null, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, waiting: null, abi: null, st: 'empty', src: null, by: 'person', removed: false };
    if (t.id === 'child') { l.name = ''; l.sname = ''; l.term = 'Age 24'; l.waiting = 'N/A'; }
    if (t.id === 'debt') { l.debt = ''; l.bank = ''; }
    if (['household', 'child', 'debt', 'death', 'dread'].indexOf(t.id) >= 0) l.accelerated = null;                           // round 4 (fault 11): EVERY need line is accelerated (true) or standalone (false); not known until the quote says so
    (t.na || []).forEach(function (k) { if (k === 'waiting') l.waiting = 'N/A'; else l[k] = 'N/A'; });
    return Object.assign(l, o || {});
  }
  /* A new quote. For an FNA, shortfall or reduced quote (BrightRock) the lines the Fact Find already knows are started for it (household, a line per child, a line per debt, death-related needs, dread) and wait for the
     quote's figures ("from the Fact Find, waiting for document"). */
  function newQuote(state, kind, o) {
    var q = { id: uid('q'), kind: kind, insurer: kind === 'comparative' ? '' : 'BrightRock', number: '', date: null, rates: 'Non-smoker rates', servicing: false, status: 'pending', uw: null, second: false, counterOf: null, offer: null, terms: { loadings: [], exclusions: [] }, repl: { answer: null, policies: [] }, disabilityAge: state.header.disabilityAge,
      aci: null, aciText: null, premium: null, printedTotals: null, lines: [], cmp: null, policyNo: null, startDate: null, replaces: null, replacedBy: null, st: 'empty', src: null, by: 'person', removed: false };
    var sv = schema.isServicingKind(kind);
    if (sv) { q.servicing = true; q.onPolicy = null; q.reason = ''; }                                       // round 2.0: a servicing quote is tied to ONE current policy; its lines come from the document (no Fact Find lines are started for it)
    if (kind !== 'comparative' && !sv) {
      var facts = state.factFind && state.factFind.facts, ffLine = function (l) { l.st = 'ff'; l.by = 'page'; l.src = { kind: 'factfind' }; return l; };
      q.lines.push(ffLine(newLine('household')));
      ((facts && facts.children) || []).forEach(function (c) { q.lines.push(ffLine(newLine('child', { name: c.name, sname: c.sname, label: 'Child care' }))); });
      ((facts && facts.debts) || []).forEach(function (d) { q.lines.push(ffLine(newLine('debt', { debt: d.desc || d.type || '', bank: d.prov || '', label: 'Debt' }))); });
      q.lines.push(ffLine(newLine('death'))); q.lines.push(ffLine(newLine('dread')));
      if (facts && facts.children && facts.children.length + (facts.debts || []).length) q.st = 'ff';
    } else if (!sv) q.lines.push(newLine('other', { label: 'Cover', term: 'Whole of life' }));          // another insurer's quote is tailored to what it prints: often one whole-of-life amount for each benefit
    return Object.assign(q, o || {});
  }
  function addQuote(state, kind, o) { var q = newQuote(state, kind, o); state.blocks[schema.blockOfQuote[kind]].quotes.push(q); return q; }
  function findQuote(state, id) {
    var hit = null;
    schema.QUOTE_KINDS.forEach(function (k) { state.blocks[schema.blockOfQuote[k]].quotes.forEach(function (q) { if (q.id === id) hit = q; }); });
    return hit;
  }
  function setRemoved(state, path, yes) {
    var o = pathGet(state, path); if (!o || typeof o !== 'object') return false;
    if (yes && !o.removed && Array.isArray(o.lines) && !o.counterOf) calc.counterOffers(state, o).forEach(function (c) { c.removed = true; c.removedWith = o.id; });          // the counter offers of a quote that goes go with it (and come back with it)
    if (!yes && o.removed) schema.QUOTE_KINDS.reduce(function (a, k) { return a.concat(state.blocks[schema.blockOfQuote[k]].quotes); }, []).forEach(function (c) { if (c.removed && c.removedWith === o.id) { c.removed = false; delete c.removedWith; } });
    o.removed = !!yes; return true;
  }
  /* Studio 3.10 (Paul, item 8): "Remove policy schedule" keeps the policy listed (insurer, product, number) and clears what its schedule gave: the lines, premium, ACI, ABI, descriptions, terms, pay-out and the source;
     the policy is marked noSchedule (amber "No policy schedule on file - add one") until a schedule is read again. Returns the snapshot Undo puts back (kept by the page, never in the saved file). The OneDrive file is never touched. */
  var SCHED_KEYS = ['policyFee', 'feeIn', 'feeAssumed', 'lines', 'premium', 'aci', 'aciText', 'aciPoints', 'abi', 'baseIncrease', 'benefits', 'terms', 'termsCheck', 'printedTotals', 'cmp', 'cmpFile', 'cmpWhy', 'cmpStatus', 'cmpReason', 'src', 'smoker', 'joint', 'cession', 'ipAge', 'st', 'by', 'match'];
  var LEG_KEYS = ['plan', 'src', 'premium', 'startDate', 'st', 'by'];          /* Studio 3.10.5 (Paul 08/12 18:43, 2a): the legacy plan's schedule is removed and put back as a whole, the row stays */
  function removeSchedule(state, path) {
    var it = pathGet(state, path);
    if (it && typeof it === 'object' && it.key === 'legacy' && !Array.isArray(it.lines)) {
      var ls = {}; LEG_KEYS.forEach(function (k) { if (Object.prototype.hasOwnProperty.call(it, k)) ls[k] = JSON.parse(JSON.stringify(it[k])); });
      ls.__had = Object.keys(ls); ls.__legacy = true; ls.__noSchedule = !!it.noSchedule;
      LEG_KEYS.forEach(function (k) { delete it[k]; }); it.premium = null; it.st = 'verify'; it.by = 'page'; it.noSchedule = true; return ls;
    }
    if (!it || typeof it !== 'object' || !Array.isArray(it.lines)) return null;
    var snap = {}; SCHED_KEYS.forEach(function (k) { if (Object.prototype.hasOwnProperty.call(it, k)) snap[k] = JSON.parse(JSON.stringify(it[k])); });
    snap.__had = Object.keys(snap); snap.__noSchedule = !!it.noSchedule;
    SCHED_KEYS.forEach(function (k) { delete it[k]; }); it.lines = []; it.premium = null; it.st = 'verify'; it.by = 'page'; it.noSchedule = true;
    return snap;
  }
  function restoreSchedule(state, path, snap) {
    var it = pathGet(state, path); if (!it || !snap) return false;
    if (snap.__legacy) { LEG_KEYS.forEach(function (k) { delete it[k]; }); (snap.__had || []).forEach(function (k) { it[k] = snap[k]; }); if (snap.__noSchedule) it.noSchedule = true; else delete it.noSchedule; return true; }
    SCHED_KEYS.forEach(function (k) { delete it[k]; }); (snap.__had || []).forEach(function (k) { it[k] = snap[k]; });
    if (!Array.isArray(it.lines)) it.lines = []; if (snap.__noSchedule) it.noSchedule = true; else delete it.noSchedule; return true;
  }
  /* The type of servicing (round 2.0, the mock-up's "Type of servicing" box): the quote, and the counter offers that belong to it, move to the block of the new type. Returns the quote, or null (not a servicing quote, an unknown type, or a counter offer: it follows its quote). */
  function setServicingType(state, path, kind) {
    var q = pathGet(state, path); if (!q || typeof q !== 'object' || !schema.isServicingKind(q.kind) || !schema.isServicingKind(kind) || q.counterOf) return null;
    if (q.kind === kind) return q;
    var from = schema.blockOfQuote[q.kind], to = schema.blockOfQuote[kind];
    [q].concat(calc.counterOffers(state, q)).forEach(function (x) { Object.keys(state.blocks).forEach(function (bb) { var arr = state.blocks[bb].quotes; if (!Array.isArray(arr)) return; for (var i = arr.length - 1; i >= 0; i--) if (arr[i] === x) arr.splice(i, 1); }); x.kind = kind; state.blocks[to].quotes.push(x); });          // Studio 3.10.17 (c): never in a block twice
    return q;
  }
  /* The ONE current policy a servicing quote is about (round 2.0): { id, insurer, number } of an entry of block 1. */
  function setOnPolicy(state, path, policyId) {
    var q = pathGet(state, path); if (!q || typeof q !== 'object' || !schema.isServicingKind(q.kind)) return null;
    var hit = null; calc.policies(state).forEach(function (e) { if (e.item.id === policyId) hit = e.item; });
    q.onPolicy = hit ? { id: hit.id, insurer: hit.insurer || '', number: hit.policyNo || '' } : null; return q.onPolicy;
  }
  function addLine(state, path, type, o) { var c = pathGet(state, path); if (!c || !Array.isArray(c.lines)) return null; var l = newLine(type, o); c.lines.push(l); return l; }
  function addItem(state, blockId, item) { state.blocks[blockId].items.push(item); return item; }
  function newProposed() { return { id: uid('pi'), type: schema.PROPOSED_TYPES[0], provider: '', quote: '', contribution: 'monthly', lump: null, monthly: null, boostPct: null, netInvested: null, aci: null, st: 'empty', src: null, by: 'person', removed: false }; }



  /* ---------- a quote's status, terms and replacements (round 1.1): the adviser's choices ---------- */
  function quoteAt(state, path) { var q = pathGet(state, path); return q && typeof q === 'object' && Array.isArray(q.lines) ? q : null; }
  /* The client's decision. Accepted goes to underwriting (pending) unless an outcome is already there. Returns the quote. */
  /* Studio 3.10.3 (Paul 08/12 14:47 and 14:48, item 4b): when the adviser sets a quote to Accepted, every OTHER quote of this review still Pending in the same competing group becomes Not accepted by itself (nothing is hidden: item 4).
     Groups: (1) new personal risk quotes (FNA, shortfall, reduced, comparative; a quote and its own counter offers are one chain); (2) servicing quotes on the SAME policy. Investment proposals are never touched (Paul 14:48).
     A quote the adviser set himself (statusBy "person") is never flipped. When another quote of the group is ALREADY accepted, nothing is flipped: this one is a second policy alongside the first (its tick is set by itself, so no warning).
     Returns { quote, flipped: [{ q, status, statusBy }], second: { q, was } | null } for the message and its Undo. */
  var LAST_AUTO = null;
  function competing(state, root) {
    var sv = calc.isServicing(root), pol = sv && root.onPolicy ? String(root.onPolicy.id || root.onPolicy.number || '') : '';
    return calc.mainQuotes(state).filter(function (x) {
      if (x === root || x.removed || calc.isServicing(x) !== sv || calc.quoteRole(state, x).role === 'history') return false;
      if (sv) { var xp = x.onPolicy ? String(x.onPolicy.id || x.onPolicy.number || '') : ''; return !!pol && xp === pol || (!!x.onPolicy && !!root.onPolicy && !!x.onPolicy.number && x.onPolicy.number === root.onPolicy.number); }
      return true;
    });
  }
  /* Studio 3.10.53 (item 2, Paul's rule 16/12 15:07): rule 19 declines only quotes dated ON or BEFORE the accepted (signed) quote's date; a quote dated AFTER it (a reduced quote the insurer issued after the client signed)
     stays Pending: it waits for the client's own signature. Undated quotes are declined as before. */
  function datedAfter(x, a) { var dx = schema.parseDMY(x && x.date), da = schema.parseDMY(a && a.date); if (!dx || !da) return false; var t = function (v) { return Date.UTC(v.y, v.m - 1, v.d); }; return t(dx) > t(da); }
  function autoDecline(state, q, was) {
    var root = calc.parentOf(state, q) || q, out = { quote: q, flipped: [], second: null };
    if (q.status !== 'accepted' || was === 'accepted' || calc.declined(q)) return out;          // item 4c: a quote the insurer declined is not an acceptance
    var others = competing(state, root);
    var already = others.filter(function (x) { var lv = calc.effectiveQuote(state, x); return x.status === 'accepted' && !calc.declined(x) && !(lv !== x && calc.dead(lv)); });
    if (already.length) { if (!calc.isServicing(root)) { out.second = { q: root, was: !!root.second }; root.second = true; } return out; }
    others.forEach(function (x) {
      if (x.statusBy === 'person' || (x.status && x.status !== 'pending') || datedAfter(x, q)) return;
      out.flipped.push({ q: x, status: x.status, statusBy: x.statusBy }); x.status = 'notaccepted'; x.statusBy = 'auto';
    });
    return out;
  }
  function takeAuto() { var a = LAST_AUTO; LAST_AUTO = null; return a; }
  function undoAuto(a) { if (!a) return; a.flipped.forEach(function (f) { f.q.status = f.status || 'pending'; if (f.statusBy) f.q.statusBy = f.statusBy; else delete f.q.statusBy; }); if (a.second) a.second.q.second = a.second.was; }
  function setStatus(state, path, value) {
    var q = quoteAt(state, path); if (!q || !schema.statusLabel[value]) return null;
    var was = q.status;
    q.status = value; if (value === 'accepted' && !q.counterOf && !schema.uwLabel[q.uw]) q.uw = 'pending';          // a counter offer has no underwriting of its own
    q.statusBy = 'person';          // Studio 3.9.4 (item 3): the adviser's own choice; the page's acceptance rule never overrides it
    LAST_AUTO = autoDecline(state, q, was);
    return q;
  }
  function setUw(state, path, value) { var q = quoteAt(state, path); if (!q || q.counterOf || (value !== null && !schema.uwLabel[value])) return null; q.uw = value; if (value !== null) q.statusBy = 'person'; return q; }          // Studio 3.10.59 (item 3): an underwriting step Paul picks by hand is his: a Load never changes it
  /* Studio 3.9.4 (item 1a): one choice of the Presentation's status list (calc.STATUS_CHOICES): the client's decision and, for an accepted quote, the underwriting outcome. Returns the quote. */
  function setStatusChoice(state, path, id) {
    var q = quoteAt(state, path), c = (calc.STATUS_CHOICES || []).filter(function (x) { return x.id === id; })[0]; if (!q || !c) return null;
    if (q.counterOf && c.uw && c.uw !== 'pending') return null;
    if (!q.counterOf && c.status === 'accepted' && schema.UW_DECLINED.indexOf(c.uw) >= 0) q.uw = c.uw;          // item 4c: set before the decision, so a decline never sets the others to Not accepted
    setStatus(state, path, c.status); if (!q.counterOf && c.status === 'accepted') q.uw = c.uw || 'pending';
    return q;
  }
  /* Studio 3.10.3 (item 5): the adviser says which life of a joint schedule is the client: "self" keeps the page's pick, "other" swaps the two lives (and whose lines are whose); the question is then answered. */
  function setJointSelf(state, path, which) {
    var it = pathGet(state, path), j = it && it.joint; if (!j) return null;
    if (which === 'other') { var t = j.self; j.self = j.other; j.other = t; (it.lines || []).forEach(function (l) { if (l.assured === 'other') delete l.assured; else l.assured = 'other'; }); if (j.premium === 'perLife' && typeof j.otherPremium === 'number') { var pp = it.premium; it.premium = j.otherPremium; j.otherPremium = pp; } }
    delete j.undecided; return it;
  }
  function setSecond(state, path, yes) { var q = quoteAt(state, path); if (!q) return null; q.second = !!yes; return q; }
  function termList(q, kind) { if (!q.terms || typeof q.terms !== 'object') q.terms = { loadings: [], exclusions: [] }; if (!Array.isArray(q.terms[kind])) q.terms[kind] = []; return q.terms[kind]; }
  function addTerm(state, path, kind) {
    var q = quoteAt(state, path); if (!q || (kind !== 'loadings' && kind !== 'exclusions')) return null;
    var row = kind === 'loadings' ? { benefit: 'All benefits', pct: null, kind: 'medical', reason: '' } : { benefit: '', what: '', why: '' }; termList(q, kind).push(row); return row;
  }
  function removeTerm(state, path, kind, i) { var q = quoteAt(state, path); if (!q || (kind !== 'loadings' && kind !== 'exclusions')) return false; var l = termList(q, kind); if (!(i >= 0 && i < l.length)) return false; l.splice(i, 1); return true; }
  /* The ONE reason for the loadings, typed by the adviser (round 1.3, contract revision o): it is his word, so no later e-mail or skill reading replaces it. An empty text takes the reason away. Returns the quote. */
  function setUwReason(state, path, text) {
    var q = quoteAt(state, path); if (!q) return null;
    if (!q.terms || typeof q.terms !== 'object') q.terms = { loadings: [], exclusions: [] };
    var t = String(text == null ? '' : text).trim();
    if (!t) { delete q.terms.reason; return q; }
    var old = q.terms.reason && typeof q.terms.reason === 'object' ? q.terms.reason : {};
    q.terms.reason = { text: t, kind: old.kind || null, st: 'confirmed', by: 'person' }; return q;
  }
  /* Studio 3.10.3 (item 4c): the reason for the decline typed by the adviser (his word: no later reading replaces it); an empty text takes it away. confirmDecline: the reason read from an e-mail is checked. */
  function setDeclineReason(state, path, text) {
    var q = quoteAt(state, path); if (!q) return null;
    var t = String(text == null ? '' : text).trim();
    if (!t) { delete q.uwReason; return q; }
    q.uwReason = { text: t, src: null, st: 'confirmed', by: 'person' }; return q;
  }
  function confirmDecline(state, path) { var q = quoteAt(state, path), r = q && q.uwReason; if (!r || r.st !== 'verify') return false; r.st = 'confirmed'; r.by = 'person'; return true; }
  /* A counter offer to the quote at `path` (round 1.2): a new quote of the same kind in the same block, linked by counterOf to the quote the client accepted, with NO lines (they come from the counter offer quote) and the replacements of the
     original (a counter offer is the same replacement). o: what is known (number, date, premium, offer). Returns the new quote, or null when the quote at `path` is not one a counter offer can be added to. */
  function addCounterOffer(state, path, o) {
    var q = quoteAt(state, path); if (!q) return null;
    var root = calc.parentOf(state, q) || q, kind = root.kind;
    var c = newQuote(state, kind, Object.assign({ insurer: root.insurer, productName: root.productName || null, rates: root.rates, counterOf: root.id, status: 'pending', uw: null, lines: [], st: 'empty', by: 'page', offer: {}, disabilityAge: root.disabilityAge }, o || {}));
    c.lines = []; c.counterOf = root.id; c.uw = null; c.offer = Object.assign({}, c.offer || {});
    state.blocks[schema.blockOfQuote[kind]].quotes.push(c); return c;
  }
  /* The adviser has checked the terms a letter was read into: every amber row becomes checked. Returns how many. */
  function confirmTerms(state, path, qq) {
    var q = qq || quoteAt(state, path), n = 0; if (!q || !q.terms) return 0;
    ['loadings', 'exclusions'].forEach(function (k) { (q.terms[k] || []).forEach(function (r) { if (r && r.st === 'verify') { r.st = 'confirmed'; r.by = 'person'; n++; } }); });
    var rs = q.terms.reason; if (rs && typeof rs === 'object' && rs.st === 'verify' && String(rs.text || '').trim()) { rs.st = 'confirmed'; rs.by = 'person'; n++; }          // the reason read from the underwriter's e-mail is checked with the terms
    if (n && q.counterOf && !calc.activeLines(q).length && q.st === 'verify') { q.st = 'confirmed'; q.by = 'person'; }          // a counter offer known only from its letter is checked when its terms are
    return n;
  }
  /* Will this quote replace any of the client's existing policies? Answering No or clearing the answer drops the picks. */
  function setRepl(state, path, answer) {
    var q = quoteAt(state, path); if (!q) return null;
    q.repl = q.repl && typeof q.repl === 'object' ? q.repl : { answer: null, policies: [] };
    q.repl.answer = answer === 'yes' || answer === 'no' ? answer : null; if (q.repl.answer !== 'yes') q.repl.policies = []; if (!Array.isArray(q.repl.policies)) q.repl.policies = [];
    return q;
  }
  function toggleReplaced(state, path, policyId, on) {
    var q = quoteAt(state, path); if (!q) return null; setRepl(state, path, 'yes');
    var l = q.repl.policies, at = l.indexOf(policyId); if (on && at < 0) l.push(policyId); if (!on && at >= 0) l.splice(at, 1);
    return q;
  }
  /* The broker on record of a policy that no quote replaces: stays with the current broker, or moves to Wealth Revolution (and, once it has, the date it was changed). */
  function setBrokerRecord(state, path, value) {
    var it = pathGet(state, path); if (!it || typeof it !== 'object') return null;
    it.brokerRecord = value === 'stays' || value === 'moves' ? value : null; if (it.brokerRecord !== 'moves') it.brokerChangedDate = null;
    return it;
  }

  /* ---------- the change moment pay-out (typed: stage 6) ---------- */
  /* The rows of a pay-out table as the guide prints them: the total, the retirement part, the childcare part and one row for each child (named from the quote's child lines, else from the Fact Find). */
  function newCmp(state, owner) {
    var rows = [{ key: 'total' }, { key: 'retirement' }, { key: 'childcare' }].map(function (r) { return Object.assign({ today: null, projected: null, payoutDate: null }, r); });
    var kids = calc.activeLines(owner).filter(function (l) { return l.type === 'child' && (l.name || l.sname); }).map(function (l) { return { name: l.name, sname: l.sname }; });
    if (!kids.length) kids = ((state.factFind && state.factFind.facts && state.factFind.facts.children) || []).map(function (c) { return { name: c.name, sname: c.sname }; });
    kids.forEach(function (c) { rows.push({ key: 'child', name: c.name || '', sname: c.sname || '', today: null, projected: null, payoutDate: null }); });
    return { number: owner.number || '', activationDate: null, reason: null, rows: rows, st: 'empty', by: 'person', src: { kind: 'typed' } };
  }
  function addCmp(state, path) { var o = pathGet(state, path); if (!o || typeof o !== 'object' || o.cmp) return null; o.cmp = newCmp(state, o); return o.cmp; }
  function removeCmp(state, path) { var o = pathGet(state, path); if (!o || !o.cmp) return false; o.cmp = null; return true; }

  /* ---------- a review year (stage 6) ---------- */
  /* The next year's overview, started from this one. The client, the policies (an issued quote of ours becomes a policy), the group benefits, the investments, the goal reports asked for and the other cover are carried over,
     every one "to check" and marked as coming from last year's overview, so the checks say what still waits for the latest schedule or statement; the quotes (the new FNA replaces last year's), the proposals, the documents
     log, the Astute date and the meeting date start empty. The old overview is not changed (it is a file of its own, kept: a new date is a new file name). */
  function startReview(old, today, year) {
    var s = blank(), prev = { date: old.header.overviewDate || '', file: schema.fileName(old) }, src = { kind: 'previous', file: prev.file, date: prev.date };
    Object.keys(s.header).forEach(function (k) { if (old.header[k] !== undefined) s.header[k] = clone(old.header[k]); });
    s.header.overviewDate = today || schema.todayDMY(); s.header.meetingDate = null; s.header.astuteDate = null; s.header.astuteNone = null; s.header.astuteSum = null; s.header.astuteNums = null; s.header.classicNums = null; s.header.previous = prev;
    var oy = +schema.yearOf(old), ty = (schema.parseDMY(s.header.overviewDate) || {}).y || 0; s.header.reviewYear = +year || Math.max(oy + 1, ty);          // Studio 3.6: the year of the NEXT review (the year after last review's, or this year when later): its folder 1. Overview\<year> and its year words follow it
    s.factFind = clone(old.factFind); if (s.factFind && s.factFind.facts && s.factFind.facts.asked) delete s.factFind.facts.asked.blocks;
    if (s.factFind && s.factFind.facts && s.factFind.facts.header) s.factFind.facts.header.date = null;          // Studio 3.6: last year's Fact Find date is not this review's (it would pull the review back a year); next year's Fact Find gives it          // round 2.2: last year's requests are not this year's: the lines are asked for again only when this year's Fact Find is read
    if (old.settings) s.settings = clone(old.settings);
    var n = { policies: 0, group: 0, investments: 0, other: 0, goals: 0 };
    function carry(r, kind) {
      var c = clone(r); delete c.derived; delete c.fromQuote; delete c.replaces; delete c.replacedBy; c.removed = false;
      c.cmp = null;                                                                                   // last year's pay-out guide is out of date
      if (c.st !== 'empty') { c.st = 'verify'; c.by = 'page'; c.src = src; n[kind]++; }
      c.lines = (c.lines || []).filter(function (l) { return !l.removed; }).map(function (l) { l = clone(l); if (l.st !== 'empty') { l.st = 'verify'; l.by = 'page'; l.src = src; } return l; });
      return c;
    }
    s.blocks.policies.items = calc.policies(old).map(function (e) { return carry(e.item, 'policies'); });
    s.blocks.group.items = calc.groupItems(old).map(function (g) { return carry(g, 'group'); });
    s.blocks.investments.items = calc.investments(old).map(function (i) { return carry(i, 'investments'); });
    s.blocks.goals.items = calc.active(old.blocks.goals.items).map(function (g) { var c = carry(g, 'goals'); c.currentValuePm = null; c.futureValuePm = null; c.aci = null; c.premium = null; return c; });
    var order = {}; old.blocks.other.items.forEach(function (it) { order[it.key] = it; });
    s.blocks.other.items = schema.OTHER_KEYS.map(function (k) { return order[k.key] && !order[k.key].removed ? carry(order[k.key], 'other') : otherItem(k.key); });
    /* Studio 3.6 (Paul, 03/12/2026): last year's quotes come along as History (their dates are before this review, so the page keeps them out of view, in the folded History list); a quote that became a policy is carried as the policy */
    n.quotes = 0;
    Object.keys(old.blocks).forEach(function (b) { if (!old.blocks[b].quotes || !s.blocks[b]) return; s.blocks[b].quotes = old.blocks[b].quotes.filter(function (q) { var live = calc.rawLive ? calc.rawLive(old, q) : q; return !q.removed && !(calc.accepted(q) && calc.issued && calc.issued(live) && !calc.isServicing(q)); }).map(function (q) { n.quotes++; var c = clone(q); c.fromReview = { date: prev.date, file: prev.file }; return c; }); });
    return { state: s, carried: n };
  }

  /* ---------- the Fact Find's facts ---------- */
  function ffKeyFor(list, row, counts) {
    var base = calc.norm(row.prov || row.ins || row.product || row.type || ''), k = list + ':' + base;
    counts[k] = (counts[k] || 0) + 1;
    return k + ':' + counts[k];
  }
  /* Which of the quotes the PDF and the Presentation have pages for the Fact Find asks for (Client priorities and quotes needed): a shortfall quote (BrightRock or standard) and a comparative quote (the standard lane:
     the FNA, the shortfall quote or a reduced quote asked for from any insurer). */
  /* ---------- Studio 3.0 (docs/OVERVIEW-STUDIO-SPEC.md section 13.2): Update Fact Find ----------
     WHAT THE CLIENT HAS is mastered by the Overview (it reads the documents) and flows to the Fact Find only when Paul ticks Accept; what the client WANTS and NEEDS is mastered by the Fact Find. Only boxes that exist are written
     (Paul, answer e): a list row's provider / value / contribution / premium, and the "Schedule(s) requested" box of an area whose policies are ours and whose schedules are read; everything that has no box (a policy number, a start date,
     cover amounts) goes into the page's notes box as one dated line. No Fact Find id is added; decisions never move. ffUpdates lists the differences; applyFfUpdates writes the ticked ones into a copy of the Fact Find file. */
  var FF_MONEY = function (n) { var p = Math.abs(n).toFixed(2).split('.'); return (n < 0 ? '-' : '') + 'R ' + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + '.' + p[1]; };
  var FF_NOTES = { risk: 'n_cover', grp: 'n_cover', ret_ra: 'n_retire', ret_pp: 'n_retire', inv: 'n_inv' };
  var FF_PS = { risk: 'ps_risk', grp: 'ps_grp', ret_ra: 'ps_ra', ret_pp: 'ps_pp', inv: 'ps_inv' };
  function ffRows(j, list) {
    var counts = {}, out = [];
    ((j.l && j.l[list]) || []).forEach(function (r, i) { var d = (r && r.d) || {}; if (!Object.keys(d).some(function (k) { return str(d[k]) !== ''; })) return; out.push({ idx: i, d: d, key: ffKeyFor(list, d, counts) }); });
    return out;
  }
  function docRead(it) { var k = it && it.src && it.src.kind; return !!k && k !== 'factfind' && it.st !== 'ff' && it.st !== 'empty'; }
  function ffUpdates(state, ffText) {
    var j = JSON.parse(ffText), out = [], B = state.blocks, when = schema.todayDMY();
    function srcOf(it, vs) { if (!vs && it && it.latestSrc) return calc.schedWord(it); var s = vs || it.src || {}; if (!vs && s.kind === 'schedule' && !s.docDate) { var fd = calc.figFileDate(s.file); return fd ? 'Schedule ' + fd : 'Schedule'; }          /* Studio 3.10.8 (audit 3) */
      return (s.kind === 'astute' ? 'Astute' : s.kind === 'factfind' ? 'Fact Find' : 'Statement') + (s.docDate || s.date ? ' ' + (s.docDate || s.date) : ''); }
    function box(list, row, col, label, what, to, src) {
      var from = money(row.d[col]); if (!calc.isNum(to) || (calc.isNum(from) && Math.abs(from - to) < 0.5)) return;
      out.push({ id: list + ':' + row.idx + ':' + col, kind: 'box', list: list, idx: row.idx, col: col, label: label, what: what, from: calc.isNum(from) ? calc.fmtPrem(from) : 'empty', to: calc.fmtPrem(to), src: src, value: FF_MONEY(to), text: label + ' ' + what.toLowerCase() + ' ' + (calc.isNum(from) ? calc.fmtPrem(from) : '(empty)') + ' → ' + src.toLowerCase().replace(/^fact find/, 'Fact Find') + ' ' + calc.fmtPrem(to) });
    }
    function note(list, label, parts, src) { parts = parts.filter(Boolean); if (!parts.length) return; out.push({ id: 'note:' + list + ':' + label, kind: 'note', list: list, box: FF_NOTES[list], label: label, what: 'Note', src: src, line: 'From Overview ' + when + ': ' + label + ' - ' + parts.join('; ') + ' (' + src + ').', text: label + ': ' + parts.join('; ') + ' (no box in the Fact Find: a dated note line)' }); }
    ffRows(j, 'risk').forEach(function (r) {
      var it = calc.active(B.policies.items).filter(function (x) { return x.ffKey === r.key; })[0]; if (!it || !docRead(it)) return;
      var label = calc.nameNo(it.insurer, it.policyNo) || calc.tradeName(it.insurer) || 'A policy', src = srcOf(it), t = calc.totals(it);
      box('risk', r, 'spend', label, 'Premium', it.premium, src);
      note('risk', label, [it.policyNo ? 'policy number ' + it.policyNo : '', it.product ? 'product ' + it.product : '', it.doc ? 'start ' + it.doc : '', t.life.lump ? 'life cover ' + calc.fmtR(t.life.lump) : '', t.sev.lump ? 'severe illness ' + calc.fmtR(t.sev.lump) : '', t.lsd.lump ? 'lump sum disability ' + calc.fmtR(t.lsd.lump) : '', t.ip.monthly ? 'income protector ' + calc.fmtR(t.ip.monthly) + ' p.m.' : ''], src);
    });
    [['ret_ra', 'contrib'], ['inv', 'prem']].forEach(function (x) {
      ffRows(j, x[0]).forEach(function (r) {
        var it = calc.investments(state).filter(function (i) { return i.ffKey === r.key; })[0]; if (!it || !it.docv) return;
        var label = calc.tradeName(it.provider) + ' ' + (calc.isRA(it) ? 'RA' : (it.product || 'investment')), vs = it.valueSource || {}, src = srcOf(it, vs);
        if (vs.kind && vs.kind !== 'factfind') box(x[0], r, 'val', label, 'Value', it.gross, src);
        if (vs.kind && vs.kind !== 'factfind') box(x[0], r, x[1], label, x[0] === 'inv' ? 'Premium' : 'Contribution', it.monthly, src);
        note(x[0], label, [it.policyNo ? 'policy number ' + it.policyNo : '', it.startDate ? 'start ' + it.startDate : '', calc.isNum(it.returnRate) ? 'rate of return ' + calc.fmtPct(it.returnRate) + (it.returnBasis ? ' ' + it.returnBasis : '') : ''], srcOf(it, it.docv));
      });
    });
    ffRows(j, 'ret_pp').forEach(function (r) {
      var g = calc.groupItems(state).filter(function (x) { return x.ffKey === r.key; })[0]; if (!g || !g.docv) return;
      var label = calc.tradeName(g.provider) || 'A fund', vs = g.valueSource || {}, src = srcOf(g, vs.kind ? vs : { kind: 'group', date: g.statementDate });
      if (vs.kind && vs.kind !== 'factfind') box('ret_pp', r, 'val', label, 'Value', g.value, src);
      note('ret_pp', label, [g.policyNo ? 'member number ' + g.policyNo : '', g.startDate ? 'start ' + g.startDate : '', g.contribWords || ''], 'Statement' + (g.statementDate ? ' ' + g.statementDate : ''));
    });
    ffRows(j, 'grp').forEach(function (r) {
      var g = calc.groupItems(state).filter(function (x) { return x.ffKey === r.key; })[0]; if (!g || !docRead(g)) return;
      var a = function (k, w) { return g[k] && calc.isNum(g[k].amount) && g[k].amount > 0 ? w + ' ' + calc.fmtR(g[k].amount) + (k === 'ip' ? ' p.m.' : '') : ''; };
      note('grp', calc.tradeName(g.provider) || 'Group scheme', [a('life', 'group life'), a('sev', 'severe illness'), a('lsd', 'lump sum disability'), a('ip', 'income disability'), a('funeral', 'funeral')], 'Statement' + (g.statementDate ? ' ' + g.statementDate : ''));
    });
    calc.active(B.policies.items).filter(function (x) { return x.notInFF; }).forEach(function (it) { note('risk', calc.nameNo(it.insurer, it.policyNo) || 'A policy', ['found in the client\'s folder, not in the Fact Find: add it to Personal & group risk cover'], srcOf(it)); });
    /* Studio 3.3 (item 5, Paul 02/12/2026): each quote decision goes beside the quote that was asked for, in the Fact Find's Personal Risk Covers comments box (pr_life_cm, an existing box: no Fact Find id is added), and the
       same facts into the action points for Sitamah (pa_actions, as one point under its heading "2. Personal risk", the heading words untouched): this quote accepted, the others not taken up, with the date. */
    var dec = quoteDecisions(state);
    if (dec.length && j.l && Array.isArray(j.l.rq)) out.push({ id: 'status:decisions', kind: 'status', label: 'Quote decisions', what: 'Status lines', src: 'Overview', items: quoteDecisions(state, true), day: when, text: 'Quote decisions as status lines on the quote cards (From the meeting notes): ' + dec.join('; ') });          // Studio 3.10.66 (I1)
    else if (dec.length) {
      out.push({ id: 'note:decisions', kind: 'note', box: 'pr_life_cm', label: 'Quote decisions', what: 'Client decision', src: 'Overview', line: 'Client decisions (Overview ' + when + '): ' + dec.join('; ') + '.', text: 'Quote decisions: ' + dec.join('; ') + ' (into the Personal Risk Covers comments)' });
      out.push({ id: 'pa:decisions', kind: 'pa', box: 'pa_actions', label: 'Quote decisions for Sitamah', what: 'Action points', src: 'Overview', line: '- Client decisions (Overview ' + when + '): ' + dec.join('; ') + '.', text: 'The same decisions as a point under 2. Personal risk in the action points for Sitamah' });
    }
    /* the "Schedule(s) requested" box of an area whose policies are ours and whose schedules have been read */
    var wrRead = calc.active(B.policies.items).filter(function (x) { return x.wr && docRead(x) && x.src.kind === 'schedule'; });
    if (wrRead.length) { var cur = j.f && j.f.ps_risk ? str(j.f.ps_risk.v) : ''; if (cur !== schema.psSaved && cur.indexOf('Policy Schedules saved in Client File') < 0) out.push({ id: 'field:ps_risk', kind: 'field', field: 'ps_risk', label: 'Personal risk cover', what: 'Schedule(s) requested', from: cur || 'empty', to: 'Policy Schedules saved in Client File', value: 'Policy Schedules saved in Client File', src: 'Overview', text: 'Personal risk cover: Schedule(s) requested ' + (cur ? '"' + cur + '"' : '(empty)') + ' → Policy Schedules saved in Client File' }); }
    return out;
  }
  /* The Fact Find file with the ticked updates written in: a box is set and marked to verify; a note line is added at the end of the page's notes box. Nothing else changes. */
  /* Studio 3.3 (item 5): the decisions on this review's risk quotes (FNA, shortfall, reduced, servicing): an accepted quote "accepted", a quote the client turned down "not taken up", and, once one is accepted, every other
     quote still pending "not taken up" too. Counter offers follow their quote. */
  var DEC_BLOCKS = ['fna', 'shortfallQuote', 'reduced', 'svFna', 'svShortfall', 'svReduced', 'svIncrease', 'svReduction', 'svChange'];
  function quoteDecisions(state, asItems) {
    var qs = [], qb = []; DEC_BLOCKS.forEach(function (b) { if (state.blocks[b]) calc.quotes(state, b).forEach(function (q) { if (!q.counterOf) { qs.push(q); qb.push(b); } }); });
    var acc = qs.filter(function (q) { var e = calc.effectiveQuote ? calc.effectiveQuote(state, q) : q; return calc.accepted(e || q); });
    var name = function (q) { return (calc.tradeName(q.insurer) || 'Quote') + ' ' + (calc.kindLabel ? calc.kindLabel(q) : q.kind) + (q.number ? ' CP ' + q.number : ''); };
    var list = qs.map(function (q, qi) {
      if (acc.indexOf(q) >= 0) return { q: q, block: qb[qi], text: name(q) + ' accepted', step: 'Accepted', what: name(q) };
      if (q.status === 'notaccepted' || acc.length) return { q: q, block: qb[qi], text: name(q) + ' not taken up', step: 'Not taken', what: name(q) };
      return null;
    }).filter(Boolean);
    return asItems ? list : list.map(function (x) { return x.text; });
  }
  /* Fact Find 6.8 / Studio 3.10.66 (I1): the decisions go to the Fact Find's status lines (FROM THE MEETING NOTES) of the quote card they belong to, never as 'Client decisions (Overview ...)' lines.
     The card: the one with the quote's CP / policy number, else the first card of the same kind and lane (BrightRock Fractured for a BrightRock quote), else the Personal risk area ('area.life').
     A step already the card's latest line (same step, same words) is not written again, whatever its date. Only a 6.8 Fact Find (it has the quote cards, l.rq); an older file keeps the 3.10.51 lines. */
  var DEC_KIND = { fna: 'fna', svFna: 'fna', shortfallQuote: 'sf', svShortfall: 'sf', reduced: 'red', svReduced: 'red', svIncrease: 'chg', svReduction: 'chg', svChange: 'chg' };
  function decCardKey(j, q, block) {
    var cards = ((j.l && j.l.rq) || []).map(function (r) { return (r && r.d) || {}; }), bare = function (x) { return String(x || '').replace(/\D/g, '').replace(/^0+/, ''); };
    var num = bare(q.number), byNo = num ? cards.filter(function (c) { return bare(c.pol) === num; })[0] : null; if (byNo) return byNo.key;
    var lane = calc.isBR && calc.isBR(q) ? 'br' : /bright\s*rock/i.test(String(q.insurer || '')) ? 'br' : 'std', kind = DEC_KIND[block] || DEC_KIND[q.kind] || '';
    var c = cards.filter(function (x) { return x.kind === kind && x.lane === lane; })[0] || cards.filter(function (x) { return x.kind === kind; })[0];
    return c ? c.key : 'area.life';
  }
  function decStatus(j, items, day) {
    var out = []; j.status = (j.status && typeof j.status === 'object' && !Array.isArray(j.status)) ? j.status : {};
    items.forEach(function (x) {
      var key = decCardKey(j, x.q, x.block), a = j.status[key] = j.status[key] || [], last = a[a.length - 1];
      if (last && last.step === x.step && last.text === x.what) return;
      a.push({ step: x.step, date: day, text: x.what, by: 'studio' }); j.status[key] = a.slice(-12); out.push({ key: key, step: x.step, text: x.what });
    });
    return out;
  }
  function paInsert(text, line) {
    var t = str(text); if (t.indexOf(line.replace(/^- /, '')) >= 0) return t;
    var lines = t ? t.split('\n') : [], h = -1;
    lines.forEach(function (l, i) { if (h < 0 && /^\s*2\.\s*Personal risk\b/i.test(l)) h = i; });
    if (h < 0) return (t ? t + '\n' : '') + line;
    var k = h + 1; while (k < lines.length && !/^\s*\d+\.\s/.test(lines[k])) k++;
    while (k > h + 1 && !String(lines[k - 1]).trim()) k--;
    lines.splice(k, 0, line); return lines.join('\n');
  }
  /* Studio 3.10.51 (freeze fix, Paul's yes 16/12 08:57): a Fact Find box holds only ONE Studio-written 'Client decisions (Overview <date>): ...' line. The date changed on every Save, so the 3.10.50 sentence dedupe saw
     each Save's line as new and Sitamah got the same point twice. The new line REPLACES any earlier such line in place (whatever its date or wording); a box already holding two or more is cleaned to one; unchanged decisions
     with only a new date are left as they are (no write). Only lines that start 'Client decisions (Overview' (with or without '- ') are touched, never typed text. Returns { v, old, nw, oldLine } (old null = no change of line). */
  var DEC_RE = /^\s*(?:-\s*)?Client decisions \(Overview ([^)]*)\):\s*/;
  function decDay(s) { var m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s || ''); return m ? +m[3] * 10000 + +m[2] * 100 + +m[1] : 0; }
  function decPut(text, line, pa) {
    var t = str(text), lines = t ? t.split('\n') : [], at = [], body = line.replace(DEC_RE, '').trim();
    lines.forEach(function (l, i) { if (DEC_RE.test(l)) at.push(i); });
    if (!at.length) return { v: pa ? paInsert(t, line) : (t ? t + '\n' : '') + line, old: null, nw: null, oldLine: '' };
    var nI = at[0]; at.forEach(function (i) { if (decDay(DEC_RE.exec(lines[i])[1]) >= decDay(DEC_RE.exec(lines[nI])[1])) nI = i; });
    var newest = lines[nI], same = newest.replace(DEC_RE, '').trim() === body;
    if (at.length === 1 && same) return { v: t, old: null, nw: null, oldLine: '' };
    var keep = same ? newest : line, out = [];
    lines.forEach(function (l, i) { if (i === at[0]) out.push(keep); else if (at.indexOf(i) < 0) out.push(l); });
    return { v: out.join('\n'), old: DEC_RE.exec(newest)[1], nw: DEC_RE.exec(keep)[1], oldLine: newest.trim() };
  }
  function applyFfUpdates(ffText, updates, ids) {
    var j = JSON.parse(ffText), take = {}; (ids || []).forEach(function (i) { take[i] = 1; }); j.f = j.f || {}; j.l = j.l || {};
    updates.forEach(function (u) {
      if (!take[u.id]) return;
      if (u.kind === 'box') { var row = j.l[u.list] && j.l[u.list][u.idx]; if (!row) return; row.d = row.d || {}; row.d[u.col] = u.value; row.st = 'verify'; }
      else if (u.kind === 'field') j.f[u.field] = { v: u.value, st: 'verify' };
      else if (u.kind === 'status') decStatus(j, u.items || [], u.day || schema.todayDMY());          // Studio 3.10.66 (I1)
      else if ((u.kind === 'note' || u.kind === 'pa') && DEC_RE.test(u.line)) { var dc = j.f[u.box] || { v: '', st: 'empty' }, dr = decPut(dc.v, u.line, u.kind === 'pa'); if (dr.v !== str(dc.v)) j.f[u.box] = { v: dr.v, st: dc.st && dc.st !== 'empty' ? dc.st : 'verify' }; }          // Studio 3.10.51: one decisions line per box
      else if (u.kind === 'note') { var c = j.f[u.box] || { v: '', st: 'empty' }, t = str(c.v); if (t.indexOf(u.line) < 0) j.f[u.box] = { v: (t ? t + '\n' : '') + u.line, st: 'verify' }; }
      else if (u.kind === 'pa') { var cp = j.f[u.box] || { v: '', st: 'empty' }; j.f[u.box] = { v: paInsert(cp.v, u.line), st: cp.st && cp.st !== 'empty' ? cp.st : 'verify' }; }          // Studio 3.3 (item 5)
    });
    j.modified = new Date().toISOString();
    return JSON.stringify(j);
  }
  /* ---------- Fact Find 6.2 / Studio 3.6 (Paul, 03/12/2026 13:04 to 13:22): the Overview's Save writes what the documents PROVE into the same Fact Find file ----------
     The Fact Find owns what the client SAYS; the Overview owns what the documents PROVE (cover, premiums, policy, contract and CP numbers, start dates, investment and fund values, group benefits, decisions). There is no button:
     ffWriteBack is run on every Save. A figure goes into the matching row's own box only when it is a real figure (never R0, blank, N/A or Not on document) and the row is not one Paul typed or ticked (status confirmed with a
     different figure in it): that is a clash, kept as an amber check with both values, never overwritten. A number, a start date and the cover go into that row's own Notes column as ONE line "From Overview dd/mm: ...", written once
     (a later Save replaces the line, never adds a second). A policy, retirement annuity, fund or investment the documents show and the Fact Find does not list becomes a NEW row, amber. The decisions go as before (pr_life_cm,
     pa_actions). Every change is put in the Fact Find's own history (what, old, new, when, from where). Returns { text, changes, clashes, added } (text: the Fact Find with the changes, or null when nothing changed). */
  var INV_TYPE = [[/tax[\s-]*free/i, 'Tax-free savings'], [/endow/i, 'Endowment'], [/living\s*annuit/i, 'Living annuity'], [/offshore/i, 'Offshore'], [/share/i, 'Share portfolio'], [/unit\s*trust|invest/i, 'Unit trust']];
  function invType(it) { var t = str(it.product) + ' ' + str(it.type); for (var i = 0; i < INV_TYPE.length; i++) if (INV_TYPE[i][0].test(t)) return INV_TYPE[i][1]; return 'Other'; }
  function realFig(v) { return calc.isNum(v) && v > 0; }
  function ffWriteBack(state, ffText, when) {
    var j = JSON.parse(ffText), B = state.blocks, day = (when || schema.todayDMY()), dm = day.slice(0, 5), changes = [], clashes = [], added = 0, R = (typeof FF !== 'undefined' && FF.review) || null;
    j.f = j.f || {}; j.l = j.l || {};
    function hist(what, old, nw) { changes.push({ what: what, old: old, new: nw, from: 'Overview ' + day }); }
    function rowAt(list, idx) { return j.l[list] && j.l[list][idx]; }
    function setFig(list, idx, col, label, what, to, src, proven, same) {
      var row = rowAt(list, idx); if (!row || !realFig(to)) return;
      row.d = row.d || {}; var from = money(row.d[col]);
      if (calc.isNum(from) && Math.abs(from - to) < 0.5) return;
      /* Studio 3.10.2: a Fact Find premium equal to the printed premium BEFORE the BrightRock policy fee is the same figure: no clash (a proved newer schedule still writes the premium with the fee) */
      if (!proven && calc.isNum(from) && calc.isNum(same) && Math.abs(from - same) < 0.5) return;
      /* Studio 3.8.2 (Paul's standing rule: the Overview always updates the Fact Find): setFig is called only with the figure the Overview SHOWS from a document that won over the Fact Find (the newest dated source: a newer Astute
         report, schedule or statement); the document proves it, so it is written even over a row Paul ticked, marked to verify, with a history entry naming the document and its date. A Fact Find figure newer than the document wins in the
         Overview and is never written over. */
      if (!proven && row.st === 'confirmed' && calc.isNum(from) && from > 0) { clashes.push({ key: list + ':' + idx + ':' + col, label: label, what: what, ff: from, ov: calc.r2(to), src: src }); return; }          // a document not proved newer than the Fact Find never replaces what Paul ticked: both values in a check
      row.d[col] = FF_MONEY(to); row.st = 'verify';
      hist(label + ' ' + what.toLowerCase(), calc.isNum(from) ? FF_MONEY(from) : '', FF_MONEY(to) + ' (from ' + src + ')');
    }
    function setNote(list, idx, label, parts) {
      var row = rowAt(list, idx), tail = parts.length && /^\(.*\)$/.test(parts[parts.length - 1]) ? ' ' + parts.pop() : ''; parts = parts.filter(Boolean); if (!row || !parts.length) return;
      row.d = row.d || {}; var old = str(row.d.notes), line = 'From Overview ' + dm + ': ' + parts.join('; ') + tail + '.';
      var kept = old.split('\n').filter(function (l) { return l.trim() && !/^From Overview \d\d\/\d\d: /.test(l.trim()); }), prev = old.split('\n').filter(function (l) { return /^From Overview \d\d\/\d\d: /.test(l.trim()); })[0] || '';
      if (prev.replace(/^From Overview \d\d\/\d\d: /, '') === line.replace(/^From Overview \d\d\/\d\d: /, '')) return;          // the same note is written only once
      if (old.indexOf(line.replace(/^From Overview \d\d\/\d\d: /, '')) >= 0) return;          /* Studio 3.10.50 (item 3): the same sentence anywhere in the notes (also after other words on its line) is never appended again */
      row.d.notes = kept.concat([line]).join('\n'); hist(label + ' notes', prev, line);
    }
    function newRow(list, d, label) { j.l[list] = j.l[list] || []; j.l[list].push({ d: d, st: 'verify' }); added++; hist(label + ': new row in ' + list, '', 'added from the Overview'); return j.l[list].length - 1; }
    function wbSrc(it, vs) { if (!vs && it && it.latestSrc) return calc.schedWord(it); var s0 = vs || it.src || {}; if (!vs && s0.kind === 'schedule' && !s0.docDate) { var fd = calc.figFileDate(s0.file); return fd ? 'Schedule ' + fd : 'Schedule'; }          /* Studio 3.10.8 (audit 3): the winning source and its own date, never the day it was read */
      return (s0.kind === 'astute' ? 'Astute' : s0.kind === 'factfind' ? 'Fact Find' : s0.kind === 'schedule' ? 'Schedule' : 'Statement') + (s0.docDate || s0.date ? ' ' + (s0.docDate || s0.date) : ''); }
    function link(it, list, d) { var counts = {}, key = null; (j.l[list] || []).forEach(function (r) { key = ffKeyFor(list, r.d || {}, counts); }); it.ffKey = key; }
    /* Studio 3.10.18 (t, the Fix Skills chat, Paul 11/12 14:25): a credit life / debt protection policy the documents prove is written into the Fact Find's personal risk list: the provider as printed; the premium = the Fact Find's
       own monthly figure when it has one (else the rand premium printed), else blank with "premium as printed: <rate>" in the row's notes; ONE "From Overview dd/mm" note with the policy number; the row amber (to verify) with a
       history entry. The Fact Find Investments row of the same plan (its key, or the same provider naming the plan, its number or credit life) is MOVED, not copied: its values go into the new row's notes, nothing is lost. The
       matching debt's "Credit life with lender" is set to Yes when the plan names that facility. A re-save finds the row again (its key, or its policy number in the notes): never a second row. */
    var movedInv = [];          // taken out of the Investments list at the end, so the other rows keep their keys during this write-back
    function creditRow(it, label, r, src) {
      var risk = j.l.risk = j.l.risk || [], inv = j.l.inv || [], no = str(it.policyNo), nk = numKey(no), idx = r ? r.idx : -1;
      if (idx < 0 && no) risk.forEach(function (x, i) { if (idx < 0 && x && x.d && str(x.d.notes).indexOf('policy number ' + no) >= 0) idx = i; });
      var pv = calc.norm(calc.tradeName(it.insurer) || it.insurer), lv = calc.norm(it.creditLender || ''), pw = calc.norm(it.product || '');
      var sameProv = function (t) { t = calc.norm(t); return !!t && [pv, lv].some(function (v) { return v && (t.indexOf(v) >= 0 || v.indexOf(t) >= 0); }); };
      var mi = -1, counts = {};
      inv.forEach(function (x, i) { var d = (x && x.d) || {}; if (!Object.keys(d).some(function (k) { return str(d[k]) !== ''; })) return; var key = ffKeyFor('inv', d, counts); if (mi >= 0 || movedInv.indexOf(x) >= 0) return;
        var txt = [d.type, d.notes, d.desc].map(str).join(' ');
        if ((it.ffKey && key === it.ffKey) || (sameProv(d.prov) && (calc.isCreditLife({ product: txt }) || (nk && numKey(txt).indexOf(nk) >= 0) || (pw && calc.norm(txt).indexOf(pw) >= 0)))) mi = i; });
      var moved = mi >= 0 && movedInv.indexOf(inv[mi]) < 0 ? inv[mi] : null; if (moved) movedInv.push(moved); var md = (moved && moved.d) || {}, ffPrem = money(md.prem);
      if (!calc.isNum(ffPrem) && it.premiumFrom === 'Fact Find' && realFig(it.premium)) ffPrem = it.premium;
      var spend = realFig(ffPrem) ? FF_MONEY(ffPrem) : realFig(it.premium) ? FF_MONEY(it.premium) : '', rate = spend ? '' : calc.premWord(it);
      if (idx < 0) {
        idx = newRow('risk', { prov: str(it.insurer) || str(it.creditLender), spend: spend, broker: str(md.broker) || (it.wr ? 'Paul K' : ''), notes: '' }, label + ' (credit life)');
        it.notInFF = false;
      } else if (spend && !str((risk[idx].d || {}).spend)) { risk[idx].d.spend = spend; hist(label + ' premium', '', spend); }
      var row = risk[idx]; row.d = row.d || {}; row.st = 'verify';
      if (moved) {
        var mv = 'Moved from Investments ' + dm + ': ' + ['type', 'prov', 'val', 'prem', 'broker', 'notes'].map(function (k) { return str(md[k]) ? ({ type: 'type', prov: 'provider', val: 'value', prem: 'premium', broker: 'broker', notes: 'notes' })[k] + ' ' + str(md[k]).replace(/\n/g, ' / ') : ''; }).filter(Boolean).join('; ') + '.';
        row.d.notes = str(row.d.notes) ? str(row.d.notes) + '\n' + mv : mv;
        hist(label + ': Investments row moved to Personal risk (credit life)', str(md.prov) + (str(md.type) ? ' ' + str(md.type) : ''), 'moved, its values kept in the notes');
      }
      setNote('risk', idx, label, ['credit life', no ? 'policy number ' + no : '', it.creditFacility ? 'for ' + it.creditFacility : '', rate ? 'premium as printed: ' + rate : '', it.doc ? 'start ' + it.doc : '', '(' + src + ')']);
      var counts2 = {}; risk.forEach(function (x, i) { var k = ffKeyFor('risk', (x && x.d) || {}, counts2); if (i === idx) it.ffKey = k; });
      /* the debt this plan covers: "Credit life with lender" Yes when the plan names that facility */
      var fac = String(it.creditFacility || '').toLowerCase().split(/[^a-z]+/).filter(function (w) { return w.length > 3; }), cf = calc.norm(it.creditFor || '');
      var debts = (j.l.debts || []).filter(function (x) { var d = (x && x.d) || {}; if (!(sameProv(d.prov) || (lv && sameProv(d.prov)))) return false; var t = calc.norm(str(d.desc) + ' ' + str(d.type)); return (cf && (calc.norm(str(d.desc)) === cf || calc.norm(str(d.type)) === cf)) || fac.some(function (w) { return t.indexOf(w) >= 0; }); });
      if (debts.length === 1 && str(debts[0].d.cl) !== 'Yes') { var was = str(debts[0].d.cl); debts[0].d.cl = 'Yes'; debts[0].st = 'verify'; hist((str(debts[0].d.desc) || str(debts[0].d.type) || 'Debt') + ' credit life with lender', was, 'Yes (' + label + ')'); }
    }
    /* personal risk policies */
    var rows = ffRows(j, 'risk'), spouseNotes = [];
    calc.riskItems(state).filter(function (it) { return !calc.isBusiness(state, it); }).forEach(function (it) {          // Studio 3.10 (item 10): a business policy is not written into the personal risk list
      if (!docRead(it)) return;
      var label = calc.nameNo(it.insurer, it.policyNo) || calc.tradeName(it.insurer) || 'A policy', src = wbSrc(it), t = calc.totals(it), r = rows.filter(function (x) { return x.key === it.ffKey; })[0], idx;
      if (!r && it.spouseOwn) { spouseNotes.push(label); return; }          /* Studio 3.10.17 (k): the spouse's own policy is never a new row in the client's own risk list (one From Overview note line) */
      if (calc.isCreditLife(it)) { creditRow(it, label, r, src); return; }          /* Studio 3.10.18 (t) */
      if (r) idx = r.idx; else if (it.notInFF || !it.ffKey) { idx = newRow('risk', { prov: calc.tradeName(it.insurer) || str(it.insurer), spend: realFig(it.premium) ? FF_MONEY(it.premium) : '', broker: it.wr ? 'Paul K' : '', notes: '' }, label); link(it, 'risk'); it.notInFF = false; }
      else return;
      var ffDay = schema.parseDMY((j.f.date && j.f.date.v) || ''), dk = function (d) { return d ? d.y * 10000 + d.m * 100 + d.d : 0; }, sd = schema.parseDMY(it.scheduleDate || (it.src && (it.src.docDate || it.src.date)) || '');
      setFig('risk', idx, 'spend', label, 'Premium', it.premium, src, !!sd && dk(sd) >= dk(ffDay), calc.exFee(it));          /* Studio 3.8.2: a schedule dated on or after the Fact Find proves the premium */
      setNote('risk', idx, label, [it.policyNo ? 'policy number ' + it.policyNo : '', it.product ? 'product ' + it.product : '', it.doc ? 'start ' + it.doc : '', realFig(t.life.lump) ? 'life cover ' + calc.fmtR(t.life.lump) : '', realFig(t.sev.lump) ? 'severe illness ' + calc.fmtR(t.sev.lump) : '', realFig(t.lsd.lump) ? 'lump sum disability ' + calc.fmtR(t.lsd.lump) : '', realFig(t.ip.monthly) ? 'income protector ' + calc.fmtR(t.ip.monthly) + ' p.m.' : '', '(' + src + ')']);
    });
    if (spouseNotes.length) {          /* Studio 3.10.17 (k): ONE line in the Personal & group risk cover notes (n_cover), written once, replaced when it changes */
      var sline = 'From Overview ' + dm + ' (spouse\u2019s policies, not the client\u2019s): ' + spouseNotes.join('; ') + '.', sc = j.f.n_cover || { v: '', st: 'empty' }, sold = str(sc.v), SP = /^From Overview \d\d\/\d\d \(spouse\u2019s policies, not the client\u2019s\): /;
      var skept = sold.split('\n').filter(function (l) { return l.trim() && !SP.test(l.trim()); }), sprev = sold.split('\n').filter(function (l) { return SP.test(l.trim()); })[0] || '';
      if (sprev.replace(SP, '') !== sline.replace(SP, '')) { j.f.n_cover = { v: skept.concat([sline]).join('\n'), st: sc.st && sc.st !== 'empty' ? sc.st : 'verify' }; hist('Personal & group risk cover notes', sprev, sline); }
    }
    /* Studio 3.10.38 (Paul 14/12 08:41, rule 4): a policy the newest Astute shows as NOT LIVE (Lapsed, Cancelled ...) is never a new row (it is removed, so the loop above skips it); a row the Fact Find already has for it is not
       deleted (nothing is deleted without Paul's word): its notes get ONE line "Not live per Astute dd/mm/yyyy: <status> - remove this row" */
    (B.policies.items || []).filter(function (it) { return it && it.removed && it.astuteInactive && it.astuteInactive.status && it.ffKey; }).forEach(function (it) {
      var r = rows.filter(function (x) { return x.key === it.ffKey; })[0]; if (!r) return;
      var row = rowAt('risk', r.idx); if (!row) return; row.d = row.d || {};
      var old = str(row.d.notes), line = 'Not live per Astute ' + (it.astuteInactive.date || '') + ': ' + it.astuteInactive.status + ' - remove this row', NL = /^Not live per Astute\b/;
      if (old.split('\n').some(function (l) { return l.trim() === line; })) return;
      var prev = old.split('\n').filter(function (l) { return NL.test(l.trim()); })[0] || '', kept = old.split('\n').filter(function (l) { return l.trim() && !NL.test(l.trim()); });
      row.d.notes = kept.concat([line]).join('\n'); row.st = 'verify'; hist((calc.nameNo(it.insurer, it.policyNo) || 'A policy') + ' notes', prev, line);
    });
    /* Studio 3.10.52 (fault 3): a Fact Find policy whose policy folder is NOT LIVE (Cancelled ... in its name, or its cancellation letter): ONE line in its row's notes, never deleted */
    (B.policies.items || []).filter(function (it) { return it && it.removed && it.folderNotLive && it.ffKey && !(it.astuteInactive && it.astuteInactive.status); }).forEach(function (it) {
      var r = rows.filter(function (x) { return x.key === it.ffKey; })[0]; if (!r) return;
      var row = rowAt('risk', r.idx); if (!row) return; row.d = row.d || {};
      var fn = it.folderNotLive, old = str(row.d.notes), line = 'Not live: policy folder \u2018' + (fn.folder || '') + '\u2019 (' + (fn.status || 'not live') + ')' + (fn.letter ? ', cancellation letter on file' : '') + ' - remove this row', NL = /^Not live: policy folder\b/;
      if (old.split('\n').some(function (l) { return l.trim() === line; })) return;
      var prev = old.split('\n').filter(function (l) { return NL.test(l.trim()); })[0] || '', kept = old.split('\n').filter(function (l) { return l.trim() && !NL.test(l.trim()); });
      row.d.notes = kept.concat([line]).join('\n'); row.st = 'verify'; hist((calc.nameNo(it.insurer, it.policyNo) || 'A policy') + ' notes', prev, line);
    });
    /* Studio 3.10.57 (Paul 17/12 09:54): a policy whose cancellation is in progress: ONE line 'Cancellation in progress - fully cancelled by dd/mm/yyyy' in its row's notes (the row is never deleted); the Studio's own earlier
       'Not live: policy folder ... - remove this row' line of the same row goes (it was written by the folder-name rule this replaces); typed words are never touched */
    (B.policies.items || []).filter(function (it) { return it && !it.removed && it.cancelling && it.ffKey; }).forEach(function (it) {
      var r = rows.filter(function (x) { return x.key === it.ffKey; })[0]; if (!r) return;
      var row = rowAt('risk', r.idx); if (!row) return; row.d = row.d || {};
      var old = str(row.d.notes), line = calc.cancelText(it), CL = /^Cancellation in progress\b/, NL = /^Not live: policy folder\b.*\(cancelled\)/;
      if (!line) return;
      var ls = old.split('\n'); if (ls.some(function (l) { return l.trim() === line; }) && !ls.some(function (l) { return NL.test(l.trim()); })) return;
      var prev = ls.filter(function (l) { return CL.test(l.trim()) || NL.test(l.trim()); }).join(' / '), kept = ls.filter(function (l) { return l.trim() && !CL.test(l.trim()) && !NL.test(l.trim()); });
      row.d.notes = kept.concat([line]).join('\n'); row.st = 'verify'; hist((calc.nameNo(it.insurer, it.policyNo) || 'A policy') + ' notes', prev, line);
    });
    /* retirement annuities and investments */
    calc.investments(state).forEach(function (it) {
      var ra = calc.isRA(it), list = ra ? 'ret_ra' : 'inv', fcol = ra ? 'contrib' : 'prem', vs = it.valueSource || {}, fromDoc = vs.kind && vs.kind !== 'factfind', proven = fromDoc || !!it.docv;
      if (!proven) return;
      var label = calc.tradeName(it.provider) + ' ' + (ra ? 'RA' : (it.product || 'investment')), src = wbSrc(it, vs.kind && vs.kind !== 'factfind' ? vs : (it.docv || vs)), r = ffRows(j, list).filter(function (x) { return x.key === it.ffKey; })[0], idx;
      if (r) idx = r.idx; else if (!it.ffKey && !calc.notActive(state, it)) { idx = newRow(list, ra ? { prov: calc.tradeName(it.provider) || str(it.provider), status: 'Current', val: '', contrib: '', broker: it.wr ? 'Paul K' : '', notes: '' } : { type: invType(it), prov: calc.tradeName(it.provider) || str(it.provider), val: '', prem: '', broker: it.wr ? 'Paul K' : '', notes: '' }, label); link(it, list); }
      else return;
      if (fromDoc) { setFig(list, idx, 'val', label, 'Value', it.gross, src, true); setFig(list, idx, fcol, label, ra ? 'Contribution' : 'Premium', it.monthly, src, true); }          /* Studio 3.8.2: the document won by its date (calc.settleSources), so it proves the figure */
      setNote(list, idx, label, [it.policyNo ? 'policy number ' + it.policyNo : '', it.startDate ? 'start ' + it.startDate : '', calc.isNum(it.returnRate) ? 'rate of return ' + calc.fmtPct(it.returnRate) + (it.returnBasis ? ' ' + it.returnBasis : '') : '', '(' + src + ')']);
    });
    /* Studio 3.10.30 (item 1, Paul 13/12 08:32): a Fact Find investment or fund row the newest Astute has no active policy for is NEVER deleted: its notes get ONE line "Not active per Astute dd/mm/yyyy" (never lose information) */
    calc.notActiveItems(state).forEach(function (it) {
      var na = calc.notActive(state, it), list = calc.groupItems(state).indexOf(it) >= 0 ? 'ret_pp' : (calc.isRA(it) ? 'ret_ra' : 'inv'), r = it.ffKey ? ffRows(j, list).filter(function (x) { return x.key === it.ffKey; })[0] : null; if (!r || !na) return;
      var row = rowAt(list, r.idx); if (!row) return; row.d = row.d || {};
      var old = str(row.d.notes), line = 'Not active per Astute ' + (na.date || ''), NA = /^Not active per Astute\b/;
      if (old.split('\n').some(function (l) { return l.trim() === line; })) return;          // written once
      var prev = old.split('\n').filter(function (l) { return NA.test(l.trim()); })[0] || '', kept = old.split('\n').filter(function (l) { return l.trim() && !NA.test(l.trim()); });
      row.d.notes = kept.concat([line]).join('\n'); hist((calc.tradeName(it.provider) || 'A row') + ' notes', prev, line);
    });
    /* pension, provident and preservation funds, and group risk schemes */
    calc.groupItems(state).forEach(function (g) {
      var fund = g.kind !== 'risk', list = fund ? 'ret_pp' : 'grp', label = calc.tradeName(g.provider) || (fund ? 'A fund' : 'Group scheme');
      if (fund ? !g.docv && !(g.valueSource && g.valueSource.kind && g.valueSource.kind !== 'factfind') : !docRead(g)) return;
      var r = ffRows(j, list).filter(function (x) { return x.key === g.ffKey; })[0], idx, vs = g.valueSource || {}, src = 'Statement' + (g.statementDate ? ' ' + g.statementDate : '');
      if (r) idx = r.idx; else if (!g.ffKey && !calc.notActive(state, g)) { idx = newRow(list, fund ? { type: g.kind === 'provident' ? 'Provident fund' : 'Pension fund', prov: calc.tradeName(g.provider) || str(g.provider), val: '', contrib: '', broker: '', notes: '' } : { prov: calc.tradeName(g.provider) || str(g.provider), spend: '', broker: '', notes: '' }, label); link(g, list); }
      else return;
      if (fund) { if (vs.kind && vs.kind !== 'factfind') setFig(list, idx, 'val', label, 'Value', g.value, wbSrc(g, vs), true); setNote(list, idx, label, [g.policyNo ? 'member number ' + g.policyNo : '', g.startDate ? 'start ' + g.startDate : '', g.contribWords || '', '(' + src + ')']); }
      else { var a = function (k, w) { return g[k] && realFig(g[k].amount) ? w + ' ' + calc.fmtR(g[k].amount) + (k === 'ip' ? ' p.m.' : '') : ''; }; setNote(list, idx, label, [a('life', 'group life'), a('sev', 'severe illness'), a('lsd', 'lump sum disability'), a('ip', 'income disability'), a('funeral', 'funeral'), '(' + src + ')']); }
    });
    /* Studio 3.8.2: the will / legacy plan the documents give (company, plan number, start date) goes into the Fact Find's Will notes (n_will) as ONE line "From Overview dd/mm: ...", written once */
    var wl = calc.active(B.other.items).filter(function (x) { return (x.key === 'will' || x.key === 'legacy') && x.src && x.src.kind && x.src.kind !== 'factfind' && (str(x.policyNo) || (str(x.company) && x.key === 'legacy')); });
    if (wl.length) {
      var wparts = wl.map(function (x) { return [str(x.company), x.key === 'legacy' ? 'legacy plan' : 'plan', str(x.policyNo), x.startDate ? 'start ' + x.startDate : ''].filter(Boolean).join(' '); });
      var wline = 'From Overview ' + dm + ': ' + wparts.join('; ') + ' (' + (wl[0].src.kind === 'oldfig' ? 'overview' : 'document') + ').', wc = j.f.n_will || { v: '', st: 'empty' }, wold = str(wc.v);
      var wkept = wold.split('\n').filter(function (l) { return l.trim() && !/^From Overview \d\d\/\d\d: /.test(l.trim()); }), wprev = wold.split('\n').filter(function (l) { return /^From Overview \d\d\/\d\d: /.test(l.trim()); })[0] || '';
      if (wprev.replace(/^From Overview \d\d\/\d\d: /, '') !== wline.replace(/^From Overview \d\d\/\d\d: /, '')) { j.f.n_will = { v: wkept.concat([wline]).join('\n'), st: wc.st && wc.st !== 'empty' ? wc.st : 'verify' }; hist('Will notes', wprev, wline); }
    }
    /* Fact Find 6.4 (Paul 08/12 11:29, rule 4): a Capital Legacy plan schedule read in the Overview writes its figures into the Fact Find's Estate protection block (a document still wins; a premium or plan value only from a schedule dated on or after the Fact Find, else both in a check, as for other policies) */
    var lgi = calc.active(B.other.items).filter(function (x) { return x.key === 'legacy' && x.plan && x.src && x.src.kind && x.src.kind !== 'factfind'; })[0];
    if (lgi) {
      var lsrc = 'Schedule' + (lgi.plan.scheduleDate ? ' ' + lgi.plan.scheduleDate : ''), ldk = function (d) { return d ? d.y * 10000 + d.m * 100 + d.d : 0; }, lsd = schema.parseDMY(lgi.plan.scheduleDate || ''), lff = schema.parseDMY((j.f.date && j.f.date.v) || '');
      var lproven = !!lsd && ldk(lsd) >= ldk(lff);
      var lput = function (id, to, what, isMoney) {
        if (to == null || to === '' || (isMoney && !realFig(to))) return;
        var c = j.f[id] || { v: '', st: 'empty' }, from = isMoney ? money(c.v) : str(c.v), nv = isMoney ? FF_MONEY(to) : String(to);
        if (isMoney ? (calc.isNum(from) && Math.abs(from - to) < 0.5) : from === nv) return;
        if (isMoney && !lproven && c.st === 'confirmed' && calc.isNum(from) && from > 0) { clashes.push({ key: 'f:' + id, label: 'Capital Legacy plan', what: what, ff: from, ov: calc.r2(to), src: lsrc }); return; }
        j.f[id] = { v: nv, st: 'verify' }; hist('Capital Legacy plan ' + what.toLowerCase(), isMoney ? (calc.isNum(from) ? FF_MONEY(from) : '') : from, nv + ' (from ' + lsrc + ')');
      };
      lput('has_legacy', 'Yes', 'Has a legacy protection plan'); lput('leg_prov', str(lgi.company) || 'Capital Legacy', 'Provider'); lput('leg_no', str(lgi.policyNo), 'Plan number'); lput('leg_prod', str(lgi.product) || str(lgi.plan.product), 'Product'); lput('leg_start', str(lgi.startDate), 'Start date');
      lput('leg_prem', lgi.premium, 'Premium', true); lput('leg_val', lgi.plan.planValue, 'Plan value', true);
      var lparts = [str(lgi.policyNo) ? 'plan number ' + lgi.policyNo : '', lgi.startDate ? 'start ' + lgi.startDate : '', calc.isNum(lgi.premium) ? 'premium ' + calc.fmtR2(lgi.premium) : '', calc.isNum(lgi.plan.planValue) ? 'plan value ' + calc.fmtR2(lgi.plan.planValue) : ''].filter(Boolean);
      if (lparts.length) {
        var lline = 'From Overview ' + dm + ': ' + lparts.join('; ') + ' (' + lsrc + ').', lc = j.f.n_legacy || { v: '', st: 'empty' }, lold = str(lc.v);
        var lkept = lold.split('\n').filter(function (l) { return l.trim() && !/^From Overview \d\d\/\d\d: /.test(l.trim()); }), lprev = lold.split('\n').filter(function (l) { return /^From Overview \d\d\/\d\d: /.test(l.trim()); })[0] || '';
        if (lprev.replace(/^From Overview \d\d\/\d\d: /, '') !== lline.replace(/^From Overview \d\d\/\d\d: /, '')) { j.f.n_legacy = { v: lkept.concat([lline]).join('\n'), st: lc.st && lc.st !== 'empty' ? lc.st : 'verify' }; hist('Estate protection notes', lprev, lline); }
      }
    }
    /* the decisions (Studio 3.3, kept): beside the quote asked for, and one point for Sitamah under "2. Personal risk" */
    var dec = quoteDecisions(state), decItems = Array.isArray(j.l.rq) ? quoteDecisions(state, true) : null;
    if (decItems) {          /* Studio 3.10.66 (I1): a 6.8 Fact Find: status lines on the quote cards, no decisions line */
      /* Studio 3.10.67 (freeze fix): an old 'Client decisions (Overview ...)' line still in the file is moved to the cards' status lines and taken out (FF.review.moveOldDecisions); one history line per box */
      if (R && R.moveOldDecisions) {
        var mv = R.moveOldDecisions(j), BOXN = { pa_actions: 'Action points for Sitamah', pr_life_cm: 'Personal risk comments' }, seen = {};
        mv.moved.forEach(function (x) { var bx = /^mtg:/.test(x.box) ? 'Meeting notes action points' : (BOXN[x.box] || x.box); if (seen[bx]) return; seen[bx] = 1; hist('Old Client decisions line moved to the quote cards\u2019 status lines (' + bx + ')', x.line, ''); });
        mv.kept.forEach(function (x) { hist('Old Client decisions line kept: a part could not be read (' + (BOXN[x.box] || x.box) + ')', x.line, x.line); });
      }
      decStatus(j, decItems, day).forEach(function (w) { hist('Status line (' + w.key + ')', '', w.step + ' ' + day + ' \u00b7 ' + w.text); });
    } else if (dec.length) {
      /* Studio 3.10.51: ONE decisions line per box, replaced in place (decPut); unchanged decisions keep their line and date */
      var line = 'Client decisions (Overview ' + day + '): ' + dec.join('; ') + '.';
      [['pr_life_cm', 'Personal risk comments', line, false], ['pa_actions', 'Action points for Sitamah', '- ' + line, true]].forEach(function (b) {
        var c = j.f[b[0]] || { v: '', st: 'empty' }, t0 = str(c.v), r = decPut(t0, b[2], b[3]);
        if (r.v === t0) return;
        j.f[b[0]] = { v: r.v, st: c.st && c.st !== 'empty' ? c.st : 'verify' };
        if (r.old !== null) hist(r.old === r.nw ? 'Client decisions lines cleaned to one, the ' + r.nw + ' line kept (' + b[1] + ')' : 'Client decisions line replaced: ' + r.old + ' -> ' + r.nw + ' (' + b[1] + ')',          /* Studio 3.10.66 (cosmetic 6): never the same date twice */ r.oldLine, r.v.split('\n').filter(function (l) { return DEC_RE.test(l); })[0].trim());
        else hist(b[1], b[3] ? '' : t0, b[2]);
      });
    }
    /* Studio 3.10.39 (F12, Paul 14/12): the client's current BrightRock policy's severe illness and its ACI never reached the Fact Find, so the dread disease quote kept the R 500 000.00 default.
       Studio 3.10.48 (Paul's GO 15/12 12:23): br_dd_cover is the policy's SEVERE ILLNESS (not the Cover Summary's 'That you can recover from' column, which is the income protector); R 0 / R 0.00 there counts as EMPTY,
       whatever its status, so it takes the policy's figure and the dread cover quoted follows (it stayed R 500 000.00 under a skill's R 0.00). A non-zero different figure stays a clash with both values.
       With ONE BrightRock policy of the client's own, read from its document, an EMPTY br_dd_cover / br_aci gets the policy's figure (to verify) and the dread cover quoted follows (the greater of R 500 000.00 and the policy);
       a different figure already there is a clash, never written over. */
    var brPol = calc.active(B.policies.items).filter(function (x) { return calc.isBR(x) && !(x.spouseOwn && typeof x.spouseOwn === 'object') && docRead(x); });
    if (brPol.length === 1) {
      var brSev = calc.sumLines(calc.ownLines(brPol[0])).sev.lump, brC = j.f.br_dd_cover, brV = brC ? money(brC.v) : null;
      if (calc.isNum(brSev) && brSev > 0) {
        if (!brC || str(brC.v) === '' || brV === 0) { j.f.br_dd_cover = { v: FF_MONEY(brSev), st: 'verify' }; hist('Severe illness on the BrightRock policy', brC ? str(brC.v) : '', FF_MONEY(brSev) + ' (from the policy schedule)'); }
        else if (calc.isNum(brV) && Math.abs(brV - brSev) >= 0.5) clashes.push({ key: 'f:br_dd_cover', label: 'BrightRock policy', what: 'Severe illness on the BrightRock policy', ff: brV, ov: calc.r2(brSev), src: 'the policy schedule' });
        var ddC = j.f.dd_cover, ddWant = FF_MONEY(Math.max(500000, money((j.f.br_dd_cover || {}).v) || 0));
        if ((!ddC || ddC.st === 'preset' || str(ddC.v) === '') && (!ddC || str(ddC.v) !== ddWant)) { j.f.dd_cover = { v: ddWant, st: 'preset' }; hist('Dread disease cover (fractured)', ddC ? str(ddC.v) : '', ddWant); }
      }
      var brA = brPol[0].aci, aC = j.f.br_aci;
      if (calc.isNum(brA) && brA > 0 && (!aC || str(aC.v) === '')) { j.f.br_aci = { v: calc.fmtPct(brA), st: 'verify' }; hist('Yearly premium increase on the BrightRock policy (the ACI)', '', calc.fmtPct(brA) + ' (from the policy schedule)'); }
    }
    var wrRead = calc.active(B.policies.items).filter(function (x) { return x.wr && docRead(x) && x.src.kind === 'schedule'; });
    if (wrRead.length) { var cur = j.f.ps_risk ? str(j.f.ps_risk.v) : ''; if (cur.indexOf('Policy Schedules saved in Client File') < 0 && (!j.f.ps_risk || j.f.ps_risk.st !== 'confirmed' || !cur)) { j.f.ps_risk = { v: 'Policy Schedules saved in Client File', st: 'verify' }; hist('Personal risk cover: Schedule(s) requested', cur, 'Policy Schedules saved in Client File'); } }
    if (movedInv.length) j.l.inv = (j.l.inv || []).filter(function (x) { return movedInv.indexOf(x) < 0; });
    state.ffClashes = clashes;
    if (!changes.length) return { text: null, changes: changes, clashes: clashes, added: 0 };
    if (R) R.historyAdd(j, changes, 'Overview ' + day); else { j.history = (j.history || []).concat(changes).slice(-300); }
    j.modified = new Date().toISOString();
    return { text: JSON.stringify(j, null, 2), changes: changes, clashes: clashes, added: added };
  }
  function quotesAsked(f, rows) {
    var req = function (id) { return f(id) === 'Request a quote'; };
    var red = rows('redq').some(function (d) { return d.req === 'Request a quote'; });
    return { sf: req('bf_sf_req') || req('sf_req'), comparative: req('fna_req') || req('sf_req') || red, blocks: blocksAsked(f, rows) };
  }
  /* Round 2.2 (Paul, 25 November 18:48): which quote blocks the Fact Find asks for, so the "needed" tick boxes start ticked: the BrightRock FNA, shortfall and each reduced row by their own type (Servicing: the servicing block; New Business, N/A or empty: the new business block),
     the standard lane (FNA, shortfall, a reduced row) as comparative quotes, a retirement annuity or investment quote request as proposed investments. Straight increase and straight reduction are never asked for in the Fact Find. */
  function blocksAsked(f, rows) {
    var req = function (id) { return f(id) === 'Request a quote'; }, serv = function (t) { return String(t || '').trim() === 'Servicing'; }, out = {};
    if (req('bf_fna_req')) out[serv(f('bf_fna_type')) ? 'svFna' : 'fna'] = true;
    if (req('bf_sf_req')) out[serv(f('bf_sf_type')) ? 'svShortfall' : 'shortfallQuote'] = true;
    rows('bfred').forEach(function (d) { if (d.req === 'Request a quote') out[serv(d.type) ? 'svReduced' : 'reduced'] = true; });
    /* Fact Find 6.7 (F11): a benefit change quote: on a current policy (Servicing) a straight increase, or a change when anything is removed; New Business is an FNA (BrightRock) or a comparative quote (standard). */
    [['bf_chg_req', 'bf_chg_type', 'bfchg', 'fna'], ['chg_req', 'chg_type', 'chgq', 'comparative']].forEach(function (q) {
      if (!req(q[0])) return;
      if (serv(f(q[1]))) out[rows(q[2]).some(function (d) { return d.chg === 'Remove'; }) || /\bremov\w*/i.test(f(q[0] === 'bf_chg_req' ? 'bf_chg_what' : 'chg_what')) ? 'svChange' : 'svIncrease'] = true; else out[q[3]] = true;          // 6.8: What to change is text
    });
    if (req('fna_req') || req('sf_req') || rows('redq').some(function (d) { return d.req === 'Request a quote'; })) out.comparative = true;
    if (rows('raq').some(function (d) { return d.req === 'Request a quote'; }) || rows('invq').some(function (d) { return d.req === 'Request a quote'; })) out.proposed = true;
    return out;
  }
  /* Reads a saved Fact Find (parsed) and gathers what the overview uses (section 11 of the contract). */
  function factsFrom(j) {
    var f = function (id) { var c = j.f && j.f[id]; return c && c.v != null ? String(c.v).trim() : ''; };
    /* Studio 3.5.4 (item 1, Paul): a Broker on record box the adviser never touched (the starting Other broker, status preset) is not an answer: not known. */
    var fb = function (id) { var c = j.f && j.f[id]; return c && c.st === 'preset' ? '' : f(id); };
    var rows = function (key) { return ((j.l && j.l[key]) || []).map(function (r) { return (r && r.d) || {}; }); };
    var any = function (d) { return Object.keys(d).some(function (k) { return str(d[k]) !== ''; }); };
    var keyed = function (list, fields) {
      var counts = {};
      return rows(list).filter(any).map(function (d) { var o = { ffKey: ffKeyFor(list, d, counts) }; fields.forEach(function (k) { o[k] = k === 'val' || k === 'spend' || k === 'contrib' || k === 'prem' ? money(d[k]) : str(d[k]); }); return o; });
    };
    var asked = function (list, fields) {
      var counts = {};
      return rows(list).filter(function (d) { return d.req === 'Request a quote'; }).map(function (d) { var o = { ffKey: ffKeyFor(list, d, counts) }; fields.forEach(function (k) { o[k] = k === 'monthly' || k === 'lump' ? money(d[k]) : str(d[k]); }); return o; });
    };
    var budget = function () {
      var pick = function (list) { var r = rows(list).filter(function (d) { return d.req === 'Request a quote'; }); return r.filter(function (d) { return d.type === 'Servicing'; })[0] || r.filter(function (d) { return d.type === 'New Business'; })[0] || r[0]; };
      var d = pick('bfred') || pick('redq'); return d ? money(d.amt) : null;
    };
    var ipAge = parseInt(f('ip_age'), 10);
    return {
      header: { fname: f('fname'), sname: f('sname'), dob: f('dob'), gender: f('gender'), marital: f('marital'), spouse: f('sp_name'), employer: f('employer'), smoker: f('smoker'), gross: money(f('gross')), net: money(f('net')), ipAge: isNaN(ipAge) ? null : ipAge, date: f('date'), sevRequest: money(f('dd_cover') || f('dds_cover')), premiumBudget: budget() },
      children: rows('kids').filter(function (d) { return str(d.name) || str(d.sname); }).map(function (d) { return { name: str(d.name), sname: str(d.sname), dob: str(d.dob), cost: money(d.cost) }; }),
      debts: rows('debts').filter(any).map(function (d) { return { type: str(d.type), prov: str(d.prov), desc: str(d.desc), bal: money(d.bal), inst: money(d.inst), sinst: money(d.sinst), term: str(d.term), payer: str(d.payer) }; }),
      risk: keyed('risk', ['prov', 'spend', 'broker', 'notes']), grp: keyed('grp', ['prov', 'spend', 'broker', 'notes']),
      ret_pp: keyed('ret_pp', ['type', 'prov', 'val', 'contrib', 'broker']), ret_ra: keyed('ret_ra', ['prov', 'status', 'val', 'contrib', 'broker']), inv: keyed('inv', ['type', 'prov', 'val', 'prem', 'broker']),
      raq: asked('raq', ['ins', 'monthly', 'lump']), invq: asked('invq', ['purpose', 'product', 'ins', 'monthly', 'lump']),
      cards: rows('rq').filter(function (d) { return d.kind; }).map(function (d) { return { key: str(d.key), kind: str(d.kind), lane: str(d.lane), insurer: str(d.ins), policy: str(d.pol), type: str(d.type), amount: money(d.amt), what: str(d.what) }; }),          // Fact Find 6.8 (Studio 3.10.66, I1): the quote cards asked for, with their Policy / CP number and What to change
      rgar: /^request/i.test(f('rgar_req')), egar: /^request/i.test(f('egar_req')),
      asked: quotesAsked(f, rows),
      answers: { hasRisk: f('has_risk'), hasGroup: f('has_group'), hasRa: f('has_ra'), hasPp: f('has_pp'), hasInv: f('has_inv'), raqReqs: rows('raq').map(function (d) { return str(d.req); }).filter(Boolean), refSti: f('ref_sti') },     // what the Fact Find answered, for the Presentation's sentences (never guessed: an empty answer says so)
      other: { ma: { value: f('ma'), provider: f('ma_prov'), plan: f('ma_plan'), broker: fb('ma_broker') }, gap: { value: f('gap'), provider: f('gap_prov'), broker: fb('gap_broker') },
        will: { value: f('will'), where: /^other( provider)?$/i.test(f('will_where')) ? (f('will_where_other') || '') : f('will_where'),          /* Studio 3.10.32 (item 22): 'Other provider' shows the typed name */
        up: f('will_up'), broker: fb('will_broker'), date: f('will_date') },
        shortterm: { value: f('sti'), broker: fb('sti_broker'), personal: money(f('sti_personal')) } },
      business: (function () {          // round 2.8 (rulebook section 9): the business, from the Fact Find's Occupation page and its Business Assurance priority (no ID or cell number of a partner is copied)
        var q = function (type, req, o) { return Object.assign({ type: type, req: f(req) }, o); };
        return { owner: f('bizowner'), name: f('biz_name'), structure: f('biz_struct') === 'Other' ? f('biz_struct_other') : f('biz_struct'), does: f('biz_does'), hasPartners: f('biz_partners'), share: f('biz_pct'), loans: f('biz_loans'), assurance: f('biz_assur'),
          partners: rows('shares').filter(function (d) { return str(d.name); }).map(function (d) { return { name: str(d.name), pct: str(d.pct) }; }),
          policies: rows('bizpol').filter(any).map(function (d) { return { type: str(d.type), insurer: str(d.prov), cover: money(d.cover), premium: money(d.prem), paid: str(d.paid), broker: str(d.broker), notes: str(d.notes) }; }),
          quotes: [q('Buy & sell', 'bs_req', { insurer: f('bs_ins'), amount: money(f('bs_value')), basis: f('bs_basis'), kind: f('bs_qkind'), policy: f('bs_pol') }), q('Contingent liability', 'cl_req', { lender: f('cl_lender'), amount: money(f('cl_bal')), life: f('cl_life'), insurer: f('cl_ins'), kind: f('cl_qkind'), policy: f('cl_pol') }), q('Keyman', 'km_req', { keyman: f('km_name'), role: f('km_role'), amount: money(f('km_amt')), basis: f('km_basis'), insurer: f('km_ins'), kind: f('km_qkind'), policy: f('km_pol') })].filter(function (x) { return !!x.req; }),
          priority: f('pr_biz') };
      })(),
      legacy: { value: fb('has_legacy'), provider: fb('leg_prov'),          /* Studio 3.10.32 (item 21): a preset (the starting 'Capital Legacy') is no answer */
        number: f('leg_no'), product: f('leg_prod'), start: f('leg_start'), premium: money(f('leg_prem')), planValue: money(f('leg_val')), broker: fb('leg_broker'), note: f('n_legacy') },          // Fact Find 6.4: the Estate protection (Capital Legacy) block
      otherDetail: { ma: { note: f('n_ma') }, gap: { note: f('n_gap') }, will: { note: f('n_will'), ref: f('ref_will') }, shortterm: { note: f('n_sti'), car: f('sti_car'), house: f('sti_house'), struct: f('sti_struct'), biz: f('sti_biz'), bizSpend: money(f('sti_biz_spend')), ref: f('ref_sti') } }          // round 2: what the Fact Find's notes and answers say about each cover of block 11
    };
  }
  /* The facts as a flat list of "where = value", so two readings of the Fact Find can be compared. */
  function flat(facts) {
    var out = {};
    (function walk(o, p) {
      if (o == null || typeof o !== 'object') { out[p] = o; return; }
      if (Array.isArray(o)) { o.forEach(function (x, i) { walk(x, p + '.' + (x && x.ffKey ? x.ffKey : i)); }); return; }
      Object.keys(o).forEach(function (k) { if (k !== 'ffKey') walk(o[k], p ? p + '.' + k : k); });
    })(facts || {}, '');
    return out;
  }
  /* How many items of the Fact Find differ between two readings of it. */
  function diffFacts(a, b) {
    ['asked', 'answers', 'otherDetail', 'business', 'legacy'].forEach(function (k) {                                                   // a key an older reading did not have is not a change in the Fact Find
      var oldHad = a && a[k] !== undefined, newHad = b && b[k] !== undefined;
      if (oldHad !== newHad) { a = Object.assign({}, a); b = Object.assign({}, b); delete a[k]; delete b[k]; }
    });
    if (a && b && a.asked && b.asked && (a.asked.blocks === undefined) !== (b.asked.blocks === undefined)) {      // round 2.2: an overview read before the asked-for blocks were kept does not say the Fact Find changed
      a = Object.assign({}, a, { asked: Object.assign({}, a.asked) }); b = Object.assign({}, b, { asked: Object.assign({}, b.asked) }); delete a.asked.blocks; delete b.asked.blocks;
    }
    var x = flat(a), y = flat(b), seen = {}, items = {};
    Object.keys(x).concat(Object.keys(y)).forEach(function (k) {
      if (seen[k]) return; seen[k] = 1;
      if (JSON.stringify(x[k] === undefined ? null : x[k]) === JSON.stringify(y[k] === undefined ? null : y[k])) return;
      var p = k.replace(/^\./, '').split('.');                                                           // one item is a header box, a child, a debt, a policy row, a list row or one of the other answers
      items[p[0] === 'rgar' || p[0] === 'egar' || p[0] === 'asked' ? p[0] : p[0] + '.' + p[1]] = 1;          // the quotes asked for are ONE answer of the Fact Find (round 2.2: they have the blocks beside sf and comparative)
    });
    return Object.keys(items).length;
  }
  var isWR = function (broker) { return broker === 'Paul K'; };
  var dm = function (v) { var m = /^(\d{1,2})\/(\d{1,2})\/\d{2,4}$/.exec(String(v || '')); return m ? ('0' + m[1]).slice(-2) + '/' + ('0' + m[2]).slice(-2) : String(v || ''); };          // dd/mm/yyyy as dd/mm, for the source tag of a note
  function ffSrc(name) { return { kind: 'factfind', file: name || '', page: null, date: schema.todayDMY() }; }
  function findByKey(list, key) { var hit = null; (list || []).forEach(function (i) { if (i.ffKey === key) hit = i; }); return hit; }
  function present(v) { return v != null && v !== ''; }

  /* Make the blocks follow the Fact Find. Skeleton items are added for every row of the Fact Find that has none (never removed again); an item that still only has the Fact Find's figures (st ff) is brought up to date;
     an item a document has filled is never overwritten (the difference shows in the checks). Returns { added, updated }. */
  function syncBlocks(state, facts, name) {
    var rep = { added: 0, updated: 0 }, src = ffSrc(name), B = state.blocks;
    function upd(item, fields) { // fields: [key, value]; only for items still waiting for a document
      if (item.st !== 'ff' && item.st !== 'empty') return;
      var ch = false; fields.forEach(function (f) { if (JSON.stringify(item[f[0]]) !== JSON.stringify(f[1])) { item[f[0]] = f[1]; ch = true; } });
      if (ch) { item.st = 'ff'; item.by = 'page'; item.src = src; rep.updated++; }
    }
    relinkByNumber(state, facts);          // Studio 3.10.50 (item 1): before a row gets a card, the cards follow the rows' policy numbers
    facts.risk.forEach(function (r) {
      if (calc.isLegacyItem({ insurer: r.prov, product: r.notes })) {          /* Studio 3.10.6 (Paul's screenshots 09/12): a Capital Legacy plan listed as a Fact Find personal risk row is never a risk policy: it is merged into block 11's legacy protection plan (only empty boxes are filled) */
        var lg = calc.active(B.other.items).filter(function (x) { return x.key === 'legacy'; })[0];
        if (lg) { var ch = false; if (!present(lg.company)) { lg.company = r.prov || 'Capital Legacy'; ch = true; } if (!calc.isNum(lg.premium) && calc.isNum(r.spend)) { lg.premium = r.spend; ch = true; } if (!present(lg.broker) && present(r.broker)) { lg.ffBroker = r.broker; ch = true; } if (ch) rep.updated++; }
        return;
      }
      var it = findByKey(B.policies.items, r.ffKey);
      if (!it) { var adopt = B.policies.items.filter(function (x) { return x.notInFF && !x.ffKey && !x.removed && x.insurer && r.prov && calc.norm(calc.tradeName(x.insurer) || x.insurer) === calc.norm(calc.tradeName(r.prov) || r.prov); })[0];          // round 2.0: a schedule added while the Fact Find did not list the policy joins the Fact Find's row when it appears
        if (adopt) { adopt.ffKey = r.ffKey; delete adopt.notInFF; adopt.wr = isWR(r.broker); adopt.broker = r.broker; if (!calc.isNum(adopt.premium)) adopt.premium = r.spend; rep.updated++; }
        else { B.policies.items.push({ id: 'ff-' + r.ffKey.replace(/[^a-z0-9]+/g, '-'), ffKey: r.ffKey, wr: isWR(r.broker), insurer: r.prov, product: '', policyNo: '', doc: null, broker: r.broker, premium: r.spend, aci: null, aciText: null, abi: null, ipAge: null,
        benefits: {}, cession: null, lines: [], cmp: null, st: 'ff', src: src, by: 'page', removed: false }); rep.added++; } }
      else upd(it, [['insurer', r.prov], ['broker', r.broker], ['wr', isWR(r.broker)], ['premium', r.spend]]);
    });
    facts.grp.forEach(function (r) {
      var it = findByKey(B.group.items, r.ffKey);
      if (!it) { B.group.items.push({ id: 'ff-' + r.ffKey.replace(/[^a-z0-9]+/g, '-'), ffKey: r.ffKey, kind: 'risk', provider: r.prov, statementDate: null, life: { amount: null, endAge: null }, sev: { amount: null, endAge: null },
        lsd: { amount: null, endAge: null }, ip: { amount: null, endAge: null }, ipWaiting: null, aci: null, abi: null, monthlyCost: r.spend, paidBy: null, basis: null, wr: isWR(r.broker), st: 'ff', src: src, by: 'page', removed: false }); rep.added++; }
      else upd(it, [['provider', r.prov], ['monthlyCost', r.spend]]);
    });
    var ffWhen = (facts.header && facts.header.date) || state.header.meetingDate || null;          // Studio 3.0 (spec 5.2): the date of what the client told us, so the newest source wins figure by figure
    function ffRec(it, v) { it.ffv = { date: ffWhen, file: name || '', v: v }; }
    facts.ret_pp.forEach(function (r) {
      var it = findByKey(B.group.items, r.ffKey), kind = /^provident/i.test(r.type) ? 'provident' : /preserv/i.test(r.type) ? 'preservation' : 'pension';
      if (!it) { B.group.items.push({ id: 'ff-' + r.ffKey.replace(/[^a-z0-9]+/g, '-'), ffKey: r.ffKey, kind: kind, provider: r.prov, value: r.val, employer: null, employee: null, contribTotal: r.contrib, aci: null, note: '', wr: isWR(r.broker),
        st: 'ff', src: src, by: 'page', removed: false }); rep.added++; }
      else upd(it, [['provider', r.prov], ['value', r.val], ['contribTotal', r.contrib]]);
      it = findByKey(B.group.items, r.ffKey); if (it) { ffRec(it, { value: calc.isNum(r.val) ? r.val : null }); if (it.docv) calc.settleSources(it, ['value'], 'value'); }
    });
    function inv(r, product, list) {
      var it = findByKey(B.investments.items, r.ffKey);
      if (!it) { B.investments.items.push({ id: 'ff-' + r.ffKey.replace(/[^a-z0-9]+/g, '-'), ffKey: r.ffKey, wr: isWR(r.broker), provider: r.prov, product: product, policyNo: '', valueDate: null, valueSource: null, gross: r.val, penalty: null,
        returnRate: null, aci: null, monthly: list === 'ret_ra' ? r.contrib : r.prem, st: 'ff', src: src, by: 'page', removed: false }); rep.added++; }
      else upd(it, [['provider', r.prov], ['gross', r.val], ['monthly', list === 'ret_ra' ? r.contrib : r.prem], ['wr', isWR(r.broker)]]);
      it = findByKey(B.investments.items, r.ffKey); if (it) { var m = list === 'ret_ra' ? r.contrib : r.prem; ffRec(it, { gross: calc.isNum(r.val) ? r.val : null, monthly: calc.isNum(m) ? m : null }); if (it.docv) calc.settleSources(it, ['gross', 'monthly'], 'gross'); }
    }
    facts.ret_ra.forEach(function (r) { inv(r, 'Retirement annuity', 'ret_ra'); });
    facts.inv.forEach(function (r) { inv(r, r.type, 'inv'); });
    function prop(r, type) {
      var it = findByKey(B.proposed.items, r.ffKey), both = r.lump && r.monthly, c = both ? 'both' : (r.lump ? 'lump' : 'monthly');
      if (!it) { var p = newProposed(); Object.assign(p, { ffKey: r.ffKey, type: type, provider: r.ins, contribution: c, lump: r.lump, monthly: r.monthly, st: 'ff', src: src, by: 'page' }); B.proposed.items.push(p); rep.added++; }
      else upd(it, [['provider', r.ins], ['lump', r.lump], ['monthly', r.monthly], ['contribution', c]]);
    }
    facts.raq.forEach(function (r) { prop(r, 'Retirement annuity (RA)'); });
    facts.invq.forEach(function (r) {
      var t = /tax/i.test(r.product) ? 'Tax-free investment' : /endow/i.test(r.product) ? 'Endowment' : /unit/i.test(r.product) ? 'Unit trusts (open-ended)' : (/living/i.test(r.product) ? 'Retirement annuity (RA)' : 'Unit trusts (open-ended)');
      prop(r, t);
    });
    [['rgar', facts.rgar], ['egar', facts.egar]].forEach(function (x) {
      var it = null; B.goals.items.forEach(function (g) { if (g.kind === x[0]) it = g; });
      var note = x[1] ? '' : 'Client did not request for at this time';
      if (!it) { B.goals.items.push({ id: 'goal-' + x[0], kind: x[0], requested: x[1], note: note, currentValuePm: null, futureValuePm: null, aci: null, premium: null, st: 'ff', src: src, by: 'page', removed: false }); rep.added++; }
      else if (it.st === 'ff' || it.st === 'empty') { if (it.requested !== x[1]) { it.requested = x[1]; it.note = note; it.st = 'ff'; it.src = src; rep.updated++; } }
    });
    var od = facts.otherDetail || {}, ffDate = facts.header && facts.header.date, ffTag = ' (Fact Find' + (ffDate ? ' ' + dm(ffDate) : '') + ')';
    var join = function (parts) { return parts.filter(Boolean).join('; '); }, yes = function (v) { return v === 'Yes'; };
    /* What the Fact Find asked and answered for each cover of block 11, in the item's own boxes (company, product, broker, premium) and in the note (the answers and the Fact Find's own notes, ending with where it came from). */
    function pickOf(key) {
      var o = facts.other, ma = o.ma, gap = o.gap, wl = o.will, st = o.shortterm, mad = od.ma || {}, gapd = od.gap || {}, wd = od.will || {}, sd = od.shortterm || {}, text = '', pick;
      if (key === 'medical') {
        text = join([ma.value === 'None' ? 'No medical aid' : ma.value, mad.note]);
        pick = ma.value === 'None' ? { note: text } : { company: ma.provider, product: ma.plan, wr: isWR(ma.broker), note: text };          // Studio 3.10.36 (E18): 'None' closes the provider boxes; a provider left in them is not an answer
      } else if (key === 'gap') {
        text = join([gap.value ? 'Gap cover: ' + gap.value : (ma.value === 'None' ? 'No medical aid, so no gap cover' : ''), gapd.note]);
        pick = { company: gap.provider, wr: isWR(gap.broker), note: text };
      } else if (key === 'will') {
        var has = wl.value === 'Yes' ? (wl.up === 'Yes' ? 'Has a will, up to date' : wl.up === 'No' ? 'Has a will, not up to date' : 'Has a will') : wl.value === 'No' ? 'No will' : wl.value;
        text = join([has, wl.date ? 'last updated ' + wl.date : '', wl.where ? 'held with ' + wl.where : '', wd.note]);
        pick = { company: wl.where, wr: isWR(wl.broker), note: text };
      } else if (key === 'legacy') {
        var cap = /capital legacy/i.test(wl.where || '') || /capital legacy/i.test(wd.ref || ''), lg = facts.legacy || {};
        if (lg.value === 'Yes') {          /* Fact Find 6.4: the Estate protection block fills the Capital Legacy card (a plan schedule read later still wins: only empty boxes are filled then) */
          text = join(['Has a legacy protection plan', lg.note, wd.ref]);
          pick = { company: lg.provider || 'Capital Legacy', product: lg.product, policyNo: lg.number, startDate: lg.start, premium: lg.premium, ffPlan: calc.isNum(lg.planValue) ? { planValue: lg.planValue } : null, note: text };
        } else {
          text = join([lg.value === 'No' ? 'No legacy protection plan' : '', wd.ref]);
          pick = cap || text ? { company: cap ? 'Capital Legacy' : '', note: text } : {};
        }
      } else if (key === 'shortterm') {
        var covers = [yes(sd.car) ? 'car' : '', yes(sd.house) ? 'household contents' : '', yes(sd.struct) ? 'structural' : '', yes(sd.biz) ? 'business' : ''].filter(Boolean);
        text = join([st.value === 'Yes' ? 'Has short-term insurance' : st.value === 'No' ? 'No short-term insurance' : st.value, covers.length ? 'covers ' + covers.join(', ') : '',
          calc.isNum(sd.bizSpend) ? 'business spend ' + calc.fmtR(sd.bizSpend) : '', sd.note, sd.ref]);
        pick = { company: '', wr: false, note: text, premium: st.personal };
      } else pick = {};
      if (pick.note) pick.note += ffTag; else delete pick.note;
      return pick;
    }
    B.other.items.forEach(function (it) {
      var pick = pickOf(it.key);
      if (it.st !== 'ff' && it.st !== 'empty') {                                                               // a later update (the Summary Notes) was added: the Fact Find's part stays in front of it
        if (it.src && it.src.kind === 'followup' && pick.note && !/\(Fact Find/.test(it.note || '')) it.note = pick.note + ' · ' + (it.note || '');
        /* Round 4 (23 November): whatever the item's status (to check, confirmed, carried over from last year's overview by New review year), a box that is still EMPTY gets the Fact Find's answer; what is written there is never touched.
           Last year's note (carried over, with no Fact Find tag) gets this year's Fact Find part in front. */
        var filled = false;
        ['company', 'product', 'premium', 'note', 'policyNo', 'startDate', 'ffPlan'].forEach(function (k) { var cur = it[k]; if ((cur == null || String(cur).trim() === '') && pick[k] != null && pick[k] !== '') { it[k] = pick[k]; filled = true; } });
        if (it.src && it.src.kind === 'previous' && pick.note && it.note && !/\(Fact Find/.test(it.note)) { it.note = pick.note + ' · ' + it.note; filled = true; }
        if (filled) { rep.updated++; if (it.st === 'confirmed') { it.st = 'ff'; it.by = 'page'; it.src = src; } }
        return;
      }
      var prev = JSON.stringify(it);
      Object.keys(pick).forEach(function (k) { if (pick[k] != null && pick[k] !== '') it[k] = pick[k]; });
      if (JSON.stringify(it) !== prev || it.st === 'empty') { var had = Object.keys(pick).some(function (k) { return pick[k] != null && pick[k] !== '' && !(k === 'wr' && pick[k] === false); }); if (had) { it.st = 'ff'; it.src = src; it.by = 'page'; rep.updated++; } }
    });
    /* Studio 3.5.3 (items 4, 5): the broker on record the Fact Find gives for every item, kept as it is said (ffBroker) whatever the item's status: it is not a figure of a document, so a schedule read later never hides it.
       calc.brokerOf decides green (Wealth Revolution or one of its specialists), red (another broker) or amber (not known) from it, the policy folder's name and the document. Kept quietly: not an update. */
    var bk = function (list, rows) { rows.forEach(function (r) { var it = findByKey(list, r.ffKey); if (it && r.broker && it.ffBroker !== r.broker) it.ffBroker = r.broker; }); };
    bk(B.policies.items, facts.risk); bk(B.group.items, facts.grp); bk(B.group.items, facts.ret_pp); bk(B.investments.items, facts.ret_ra); bk(B.investments.items, facts.inv);
    var o2 = facts.other || {}, wl2 = o2.will || {}, cap2 = /capital legacy/i.test(wl2.where || '');
    B.other.items.forEach(function (it) {
      var b = it.key === 'medical' ? (o2.ma && o2.ma.value && o2.ma.value !== 'None' ? o2.ma.broker : '') : it.key === 'gap' ? (o2.gap && o2.gap.value && o2.gap.value !== 'No' ? o2.gap.broker : '') : it.key === 'will' ? (wl2.value === 'Yes' ? wl2.broker : '') :
        it.key === 'legacy' ? ((o2.legacy || facts.legacy || {}).value === 'Yes' && (facts.legacy || {}).broker ? facts.legacy.broker : cap2 && wl2.value === 'Yes' ? wl2.broker : '') : it.key === 'shortterm' ? (o2.shortterm && o2.shortterm.value === 'Yes' ? o2.shortterm.broker : '') : '';
      if (b) it.ffBroker = b; else delete it.ffBroker;
    });
    return rep;
  }

  /* Fill the overview from a saved Fact Find (text). The header is filled only where it is empty. The Fact Find's facts are kept (factFind.facts) so a later reading can say how many items changed.
     Returns { added, updated, changed, first, kept: [header fields left as they were] }. */
  function fillFromFactFind(state, text, name) {
    var j;
    try { j = JSON.parse(text); } catch (e) { throw new Error('That file cannot be read as a Fact Find.'); }
    if (!j || j.app !== FF_APP_ID) throw new Error('This file is not a Wealth Revolution Fact Find.');
    var facts = factsFrom(j), first = !state.factFind, h = state.header, kept = [], hf = facts.header, put = function (key, v, label) {
      if (v == null || v === '') return;
      if (h[key] == null || h[key] === '') h[key] = v; else if (JSON.stringify(h[key]) !== JSON.stringify(v)) kept.push(label);
    };
    put('fname', hf.fname, 'first names'); put('sname', hf.sname, 'surname'); put('dob', hf.dob, 'date of birth'); put('netIncome', hf.net, 'net income'); put('grossIncome', hf.gross, 'gross income');
    put('disabilityAge', hf.ipAge, 'disability age'); put('meetingDate', hf.date, 'meeting date'); put('sevRequest', hf.sevRequest, 'severe illness request'); if (calc.isNum(hf.premiumBudget)) calc.settleBudget(state, hf.premiumBudget, { kind: 'factfind', file: name || 'the Fact Find', date: hf.date || null });          /* Studio 3.10.43 (7): the budget follows the NEWEST dated source, never kept from the first Fact Find */
    var changed = first ? 0 : diffFacts(state.factFind.facts, facts);
    var rep = syncBlocks(state, facts, name);
    state.factFind = { file: String(name || ''), schema: String(j.schema || ''), readAt: new Date().toISOString(), changed: changed, facts: facts };
    return { added: rep.added, updated: rep.updated, changed: changed, first: first, kept: kept };
  }

  /* ---------- saving and opening ---------- */
  function fileName(state) { return schema.fileName(state); }
  function clientName(state) { return schema.clientFull(state); }
  /* The figures written into the saved file for readers (never read back). */
  function computed(state) {
    var c = { totals: {}, compare: {}, policies: calc.policyTotals(state), personalInvestments: calc.personalInvestments(state), shortfall: null };
    calc.allQuotes(state).forEach(function (q) { c.totals[q.id] = calc.totals(q); var cm = calc.compare(state, q); c.compare[q.id] = { now: cm.now, quote: cm.quote, diff: cm.diff, nowCount: cm.nowCount }; if (cm.after) c.compare[q.id].after = cm.after; });          // round 2.4: a servicing quote's "now" is its one policy; only figures are stored
    var sf = calc.shortfall(state); if (sf.has) c.shortfall = { fna: sf.fna, group: sf.group, personalInvestments: sf.pi.gross, shortfall: sf.short };
    return c;
  }
  function toJSON(state) {
    dedupeById(state); oneLegacyItem(state);          // Studio 3.10.17 (c, d): one quote per id, one item per policy number in the saved file
    state.modified = new Date().toISOString(); state.computed = computed(state);
    var out = Object.assign({}, state._extra || {}, state); delete out._extra; delete out.newer; delete out.dups; delete out.flattened; delete out.guardFix;
    var sc = {}; Object.keys(state.sectionComments || {}).forEach(function (k) { var v = state.sectionComments[k]; if (typeof v === 'string' && v.trim()) sc[k] = v; });          /* Studio 3.10.13 (item 4): only the filled comments are saved; none, no key */
    if (Object.keys(sc).length) out.sectionComments = sc; else delete out.sectionComments;
    return JSON.stringify(out, function (k, v) { return k === 'ffNotHeld' ? undefined : v; }, 2);          // Studio 3.10.50 (item 6): worked out on every open and Load, never saved (no contract key)
  }
  var KNOWN = { app: 1, schema: 1, created: 1, modified: 1, header: 1, factFind: 1, documents: 1, settings: 1, blocks: 1, computed: 1, history: 1, ffClashes: 1, sectionComments: 1 };          // 3.10.13: sectionComments (contract revision xx)          // 3.6: history and ffClashes (contract revision ee)
  function normLine(l) {
    l = l && typeof l === 'object' ? l : {};
    var t = schema.lineTypesById[l.type] ? l.type : 'other';
    var n = Object.assign(newLine(t), l); n.type = t; n.id = n.id || uid('l'); n.st = ST[l.st] ? l.st : 'verify'; n.removed = !!n.removed;
    if (['household', 'child', 'debt', 'death', 'dread'].indexOf(t) >= 0) n.accelerated = n.accelerated === true || n.accelerated === false ? n.accelerated : (/^accelerated$/i.test(String(n.accelerated || '')) ? true : /^stand ?alone$/i.test(String(n.accelerated || '')) ? false : null);
    if (t === 'child') n.waiting = 'N/A';                                                                          // Paul's rule (22 November): a child care line has no waiting period, whatever an older file or a document says
    ['life', 'sev', 'lsd', 'ip'].forEach(function (p) { if (n[p] !== 'N/A' && (n[p] == null || typeof n[p] !== 'object')) n[p] = newLine(t)[p]; });
    calc.settleLine(n);                                                                                            // an older file: the dread line has no life cover, a need with a lump sum of 0 has an income portion of 0
    return n;
  }
  function normRow(r) { r = r && typeof r === 'object' ? r : {}; r.id = r.id || uid('r'); r.st = ST[r.st] ? r.st : 'verify'; r.removed = !!r.removed; if (Array.isArray(r.lines)) { r.lines = r.lines.map(normLine); calc.retypeLines(r); r.lines.forEach(calc.settleLine); } return r; }          // Studio 3.5.6: an older file's dread line read as a benefit line or with its amount under lump sum disability is repaired when it opens
  function fromJSON(text) {
    var j = JSON.parse(text);
    if (!j || j.app !== APP_ID) throw new Error('This file is not a Wealth Revolution Client Overview.');
    var s = blank();
    s.created = j.created || s.created; s.modified = j.modified || null;
    Object.keys(s.header).forEach(function (k) { if (j.header && j.header[k] !== undefined) s.header[k] = j.header[k]; });
    s.factFind = j.factFind && typeof j.factFind === 'object' ? j.factFind : null;
    s.documents = (Array.isArray(j.documents) ? j.documents : []).filter(function (d) { return d && typeof d === 'object'; }).map(function (d) { return { id: d.id || uid('d'), file: String(d.file || ''), block: String(d.block || ''), how: d.how === 'read' ? 'read' : 'name', at: String(d.at || ''), reader: d.reader ? String(d.reader) : undefined }; });          // Studio 3.9.2: the reader version (absent: an older reader)
    if (j.settings) { if (j.settings.standards) s.settings.standards = Object.assign(clone(schema.STANDARDS), j.settings.standards); if (typeof j.settings.tolerance === 'number') s.settings.tolerance = j.settings.tolerance; if (j.settings.accepted && typeof j.settings.accepted === 'object') { s.settings.accepted = {}; Object.keys(j.settings.accepted).forEach(function (k) { var sk = calc.stableAcceptKey(k); if (!s.settings.accepted[sk]) s.settings.accepted[sk] = clone(j.settings.accepted[k]); }); } }          /* Studio 3.10.15 (item H): older full-words keys moved to the stable key on Open */          /* Studio 3.5.3: the checks Paul accepted */
    var other = {};
    Object.keys(s.blocks).forEach(function (b) {
      var src = (j.blocks && j.blocks[b]) || {};
      if (s.blocks[b].quotes) s.blocks[b].quotes = (src.quotes || []).map(function (q) { q = normRow(q); q.kind = q.kind || schema.QUOTE_KINDS.filter(function (k) { return schema.blockOfQuote[k] === b; })[0]; calc.settleQuote(q); q.lines = q.lines || []; return q; });
      else if (b === 'other') { (src.items || []).forEach(function (it) { it = normRow(it); var k = it.key; s.blocks.other.items = s.blocks.other.items.filter(function (x) { return x.key !== k; }); s.blocks.other.items.push(it); }); }
      else s.blocks[b].items = (src.items || []).map(normRow);
      /* round 2.4: a file saved by 2.2 or 2.3 may hold blocks.<id>.needed (the adviser's tick box). The tick boxes are gone and "needed" is derived, so the key is simply not read, and the next Save leaves it out. */
    });
    var order = schema.OTHER_KEYS.map(function (k) { return k.key; }); s.blocks.other.items.sort(function (a, b) { return order.indexOf(a.key) - order.indexOf(b.key); });
    s.creditMoved = moveCreditLife(s);          // Studio 3.10.17 (h): not saved
    s.dups = dedupeQuotes(s); dropEmptyQuotes(s);                                                                                  // not saved: how many extra copies of a quote were dropped on opening (the screen says so)
    s.flattened = 0; s.blocks.policies.items.forEach(function (it) { if (flattenPolicyLines(it)) s.flattened++; });
    Object.keys(j).forEach(function (k) { if (!KNOWN[k]) other[k] = j[k]; });
    var RV = typeof FF !== 'undefined' && FF.review; s.history = RV ? RV.cleanHistory(j.history) : (Array.isArray(j.history) ? j.history.slice(-300) : []);          // Studio 3.6: the file's own change history
    s.ffClashes = (Array.isArray(j.ffClashes) ? j.ffClashes : []).filter(function (c) { return c && typeof c === 'object' && c.label; });
    s.sectionComments = {};          /* Studio 3.10.13 (item 4): the comments under each section, as typed */
    if (j.sectionComments && typeof j.sectionComments === 'object') schema.SECTIONS.forEach(function (x) { var v = j.sectionComments[x.key]; if (typeof v === 'string' && v.trim()) s.sectionComments[x.key] = v; });
    if (Object.keys(other).length) s._extra = other;
    if (parseFloat(j.schema) > parseFloat(schema.version)) s.newer = true;
    if (calc.tieCounters) calc.tieCounters(s);
    if (calc.dedupeDocs) calc.dedupeDocs(s);
    if (calc.onePolicyPerNumber) calc.onePolicyPerNumber(s);          // Studio 3.10.52 (fault 1): one card per insurer and number (the Astute's number with its product code)
    if (calc.whyBaseAll) calc.whyBaseAll(s);          // Studio 3.10.59 (item 1): a reason saved before 3.10.59 is checked against today's status and numbers
    if (calc.oneInvestPerNumber) calc.oneInvestPerNumber(s);          // Studio 3.10.34 (item 9): one item per provider and number (a number read with its zeros lost)                                                                 // Studio 3.10.24 (item 6): one copy of an investment or a proposal (the newest)                                                              // Studio 3.10.23 (fix 1): a counter offer opens on its countered quote's policy
    return s;
  }

  /* ---------- one quote once, and a policy of another insurer as one row (Paul, 23 November) ---------- */
  var NEED_TYPES = { household: 1, child: 1, debt: 1, death: 1, dread: 1 };
  function isBright(name) { return /bright/i.test(String(name == null ? '' : name)); }
  function numKey(v) { return (calc.baseNo ? calc.baseNo(v) : String(v == null ? '' : v)).replace(/\D/g, ''); }          /* Studio 3.10.52 (fault 1) */
  /* The need-by-need lines (household, child care, debts, death-related needs, additional expense needs) belong only to a BrightRock policy that is in force. A policy of any other insurer is ONE row with its benefits:
     its need lines become ONE line of type "other" (each benefit added up from the lines it was on; the label is the product). Nothing is invented; a policy with no insurer yet is left alone. Returns true when it changed anything. */
  function flattenPolicyLines(item) {
    if (!item || !str(item.insurer) || isBright(item.insurer) || !Array.isArray(item.lines)) return false;
    var all = item.lines.filter(function (l) { return l && !l.removed && NEED_TYPES[l.type]; });
    if (!all.length) return false;
    /* Studio 3.10 (Paul, item 2): a joint-life schedule keeps ONE row per life (the other life's row carries assured: 'other') */
    var groups = [all.filter(function (l) { return l.assured !== 'other'; }), all.filter(function (l) { return l.assured === 'other'; })].filter(function (g) { return g.length; });
    var made = groups.map(function (needs) {
      var one = newLine('other', { label: str(item.product) || 'Policy benefits' }), tot = calc.sumLines(needs), first = needs[0], any = function (p, k) { return needs.some(function (l) { var c = l[p]; return c && typeof c === 'object' && calc.isNum(c[k]); }); };
      schema.PILLARS.forEach(function (p) { p.keys.forEach(function (k) { one[p.id][k] = any(p.id, k) ? tot[p.id][k] : null; }); });
      var term = needs.map(function (l) { return str(l.term); }).filter(Boolean)[0], wait = needs.map(function (l) { return str(l.waiting); }).filter(function (w) { return w && w !== 'N/A'; })[0], abi = needs.map(function (l) { return l.abi; }).filter(calc.isNum)[0];
      one.term = term || null; one.waiting = wait || null; one.abi = abi === undefined ? null : abi;
      one.st = first.st || 'verify'; one.by = first.by || 'page'; one.src = first.src || null; if (first.assured === 'other') one.assured = 'other';
      return one;
    });
    var at = item.lines.indexOf(all[0]), rest = item.lines.filter(function (l) { return !(l && NEED_TYPES[l.type]); });
    Array.prototype.splice.apply(rest, [Math.min(at, rest.length), 0].concat(made)); item.lines = rest;
    return true;
  }
  /* Studio 3.10.17 (j, the Fix Skills chat, Paul's GO 13:25): ONE item per insurer + policy number in Personal risk policies (a spouse's policy showed twice: the Fact Find's empty card and the schedule's). The item with lines and
     figures stays; the other's Fact Find link is carried over when the one that stays has none; nothing Paul typed is lost (an item he typed in is never dropped). A spouse's own policy keeps its lines the other life's. Returns how many were merged. */
  function onePolicyPerNumber(state) {
    var B = state.blocks && state.blocks.policies; if (!B || !Array.isArray(B.items)) return 0;
    if (calc.onePolicyPerNumber) calc.onePolicyPerNumber(state);          /* Studio 3.10.52 (fault 1): an Astute copy is MERGED first (its figures one more dated source, the newest wins), never dropped with its figures */
    var at = {}, drop = [], score = function (x) { return calc.activeLines(x).filter(function (l) { return ['life', 'sev', 'lsd', 'ip'].some(function (p) { var c = l[p]; return c && typeof c === 'object' && Object.keys(c).some(function (k) { return calc.isNum(c[k]); }); }); }).length * 10 + calc.activeLines(x).length + (calc.isNum(x.premium) ? 1 : 0); };
    B.items.forEach(function (it) {
      if (!it || it.removed) return; var k = calc.insurerKey(it.insurer) + '|' + numKey(it.policyNo); if (!numKey(it.policyNo) || !calc.insurerKey(it.insurer)) return;
      if (at[k] === undefined) { at[k] = it; return; }
      var cur = at[k], win = score(it) > score(cur) ? it : cur, lose = win === it ? cur : it;
      if (lose.typed && Object.keys(lose.typed).length) return;          // something Paul typed: both stay
      if (!win.ffKey && lose.ffKey) { win.ffKey = lose.ffKey; delete win.notInFF; }
      ['spouseOwn', 'owner'].forEach(function (f) { if (lose[f] && !win[f]) win[f] = lose[f]; });
      drop.push(lose); at[k] = win;
    });
    if (drop.length) B.items = B.items.filter(function (x) { return drop.indexOf(x) < 0; });
    B.items.forEach(function (it) { if (it && it.spouseOwn && !it.joint) (it.lines || []).forEach(function (l) { if (l) l.assured = 'other'; }); });
    return drop.length;
  }
  /* Studio 3.10.17 (h, the Fix Skills chat, Paul's GO 13:23, rule 4): a credit life / debt protection plan a file holds under Investments is a RISK policy: on opening it is moved to Personal risk policies (marked movedFrom:
     'investments', one amber check), with its provider, product, number, start, broker and premium; never a fund value (a value or contribution it carried is dropped, the Fact Find's premium kept as from the Fact Find). */
  function moveCreditLife(state) {
    var inv = state.blocks && state.blocks.investments, pol = state.blocks && state.blocks.policies; if (!inv || !pol || !Array.isArray(inv.items)) return 0;
    var moved = 0;
    inv.items = inv.items.filter(function (it) {
      if (!it || it.removed || !calc.isCreditLife({ product: it.product, provider: it.provider, name: it.name, kind: it.type })) return true;
      var have = pol.items.filter(function (x) { return x && !x.removed && ((it.ffKey && x.ffKey === it.ffKey) || (numKey(it.policyNo) && numKey(x.policyNo) === numKey(it.policyNo))); })[0];
      if (have) { have.creditLife = true; return false; }          // already under risk (a Fact Find row brought in again by a Load): one item only
      var words = 'Outstanding balance of the credit agreement';
      var p = { id: it.id || uid('p'), ffKey: it.ffKey || null, notInFF: !!it.notInFF, wr: it.wr == null ? null : it.wr, insurer: calc.tradeName(it.provider) || str(it.provider), product: str(it.product), policyNo: str(it.policyNo), doc: it.startDate || null, broker: it.broker || '', premium: null, aci: null, aciText: null, abi: null, ipAge: null,
        benefits: { life: words, lsd: words, ip: 'Instalments for up to 12 months', sev: 'N/A' }, cession: null, lines: [], cmp: null, st: 'verify', by: 'page', src: it.src || null, removed: false, creditLife: true, movedFrom: 'investments' };
      var pm = calc.isNum(it.premium) ? it.premium : (it.src && it.src.kind === 'factfind' && calc.isNum(it.monthly) ? it.monthly : null); if (calc.isNum(pm)) { p.premium = pm; p.premiumFrom = 'Fact Find'; }
      if (it.statements) p.statements = it.statements; if (it.docBroker) p.docBroker = it.docBroker; if (it.brokerFolder) p.brokerFolder = it.brokerFolder;
      pol.items.push(normRow(p)); moved++; return false;
    });
    return moved;
  }
  /* Studio 3.10.17 (d, WR Skills Fixes 1: a Capital Legacy plan was stored twice in block "other", on the legacy item and on the Will item, under the same policy number): ONE item per policy number. The legacy item keeps the
     schedule's fields; the Will item keeps its provider and lets go of the copied number, start date and premium (never one Paul typed); the Will row still shows "Legacy plan <product> <number>" from the legacy item. Run on
     opening a file, on every Save and after every Load. Returns how many fields were let go. */
  function oneLegacyItem(state) {
    var B = state.blocks && state.blocks.other; if (!B || !Array.isArray(B.items)) return 0;
    var act = B.items.filter(function (x) { return x && !x.removed; }), will = act.filter(function (x) { return x.key === 'will'; })[0], leg = act.filter(function (x) { return x.key === 'legacy'; })[0];
    if (!will || !leg || !numKey(leg.policyNo) || numKey(will.policyNo) !== numKey(leg.policyNo)) return 0;
    var n = 0, typed = will.typed || {};
    ['policyNo', 'startDate', 'premium'].forEach(function (k) { if (typed[k] || will[k] == null || will[k] === '') return; if (k !== 'policyNo' && leg[k] != null && leg[k] !== '' && String(leg[k]) !== String(will[k])) return; will[k] = null; n++; });
    return n;
  }
  /* Studio 3.10.31 (items 1-4, the Fix Skills chat 13/12, a real client audit on 3.10.30): figures that cannot be right are let go, on opening a file, after every Load and on every redraw (never one Paul typed), each with ONE amber
     check (state.guardFix, not saved): (4) an ABI above 100 (ABI is a percentage: an R100,000 benefit amount was stored as ABI 100000); (1) a funeral amount above R1,000,000 (a child scale whose figures ran together, 14200006); (2) a
     group scheme's income protector waiting period when the scheme has no income protector (copied from a personal policy); (3) a group scheme's monthly cost equal to the cent to a personal policy's premium (copied across). */
  /* Studio 3.10.32 (item 14): a quote or proposal with nothing in it (no number, no premium, no figure, no pay-out guide, no document) is never kept: dropped when a file opens and after a Load (one amber check); a quote Paul added
     by hand in this tab is kept while he fills it (made). Returns how many were dropped. */
  var made = typeof WeakSet !== 'undefined' ? new WeakSet() : null;
  function madeByHand(q) { if (made && q) made.add(q); return q; }
  function dropEmptyQuotes(state) {
    var B = state && state.blocks, n = 0; if (!B) return 0;
    var fix = state.guardFix = Array.isArray(state.guardFix) ? state.guardFix : [];
    Object.keys(B).forEach(function (bid) {
      var bq = B[bid]; if (!bq || !Array.isArray(bq.quotes)) return;
      var keep = bq.quotes.filter(function (q) { return !calc.emptyQuote(q) || (made && made.has(q)); });
      if (keep.length === bq.quotes.length) return;
      var gone = bq.quotes.filter(function (q) { return keep.indexOf(q) < 0; }), k = gone.length; n += k; bq.quotes = keep;
      var files = gone.map(function (q) { return q.src && q.src.file; }).filter(Boolean);          /* Studio 3.10.43 (1): the check names the file(s) */
      var one = (schema.blocksById[bid] && schema.blocksById[bid].one) || 'quote', text = k + ' empty ' + one + (k === 1 ? '' : 's') + ' (no number, premium or figures) not kept' + (files.length ? ': ' + files.join(', ') + ' gave no date, no line and no premium' : '') + '.';
      if (!fix.some(function (x) { return x.kind === 'emptyquote' && x.block === bid; })) fix.push({ kind: 'emptyquote', block: bid, id: null, who: '', text: text });
    });
    return n;
  }
  /* Studio 3.10.34 (item 1): is this owner name the client? The client's surname, and the client's first name or the client's first initial (all the client's initials when the spouse shares that initial). Only a clear yes. */
  function ownerIsClient(state, owner) {
    var h = (state && state.header) || {}, fh = (state && state.factFind && state.factFind.facts && state.factFind.facts.header) || {};
    var low = function (v) { return String(v || '').toLowerCase().replace(/[^a-z\s'-]/g, ' ').split(/\s+/).filter(Boolean); };
    var sn = low(h.sname || fh.sname), fn = low(h.fname || fh.fname), sp = low(fh.spouse);
    var raw = String(owner || '').replace(/[^A-Za-z\s'-]/g, ' ').split(/\s+/).filter(Boolean).filter(function (w) { return !/^(mr|mrs|ms|miss|dr|prof|mev|mnr|adv|rev)$/i.test(w); });
    if (!sn.length || !fn.length || raw.length <= sn.length) return false;
    var tail = raw.slice(-sn.length).map(function (w) { return w.toLowerCase(); }); if (tail.join(' ') !== sn.join(' ')) return false;
    var rest = raw.slice(0, -sn.length), firsts = [], inits = [];
    rest.forEach(function (w) { if (/^[A-Z]{1,3}$/.test(w) || w.length === 1) w.toLowerCase().split('').forEach(function (c) { inits.push(c); }); else { firsts.push(w.toLowerCase()); inits.push(w.charAt(0).toLowerCase()); } });
    if (firsts.length) return firsts[0] === fn[0];
    if (!inits.length || inits[0] !== fn[0].charAt(0)) return false;
    if (sp.length && sp[0].charAt(0) === fn[0].charAt(0)) return inits.join('') === fn.map(function (w) { return w.charAt(0); }).join('');
    return true;
  }
  /* Studio 3.10.37 (6, the Fix Skills chat: the same file Loaded twice; the 2nd Load showed the STANLIB item under Astute's account number, no value, and the inactive one shown again): an investment or fund whose ONLY number is Astute's
     account number (policyNo = astuteNo, or no number but astuteNo) while another item of the same provider holds that account number as its astuteNo beside its own confirmed number (folder or statement) is that item: it is
     merged into it (its Fact Find link and anything the other lacks move across; it is marked removed, never deleted); a number Paul typed is never touched. Returns how many were merged. */
  function oneItemPerAccount(state) {
    var B = state.blocks, n = 0, d = function (v) { return String(v == null ? '' : v).replace(/\D/g, '').replace(/^0+/, ''); }, nk = function (v) { return calc.norm(calc.tradeName(v) || v || '').replace(/ /g, ''); };
    [B.investments && B.investments.items, B.group && B.group.items].forEach(function (list) {
      var live = calc.active(list || []).filter(function (i) { return i.kind !== 'risk'; });
      live.forEach(function (b) {
        if (b.removed || (b.typed && b.typed.policyNo)) return; var acc = d(b.astuteNo) || '', own = d(b.policyNo); if (!acc || (own && own !== acc)) return;
        var a = live.filter(function (x) { return x !== b && !x.removed && d(x.astuteNo) === acc && d(x.policyNo) && d(x.policyNo) !== acc && nk(x.provider || x.insurer) && nk(x.provider || x.insurer) === nk(b.provider || b.insurer); });
        if (a.length !== 1) return; a = a[0];
        if (b.ffKey && !a.ffKey) a.ffKey = b.ffKey;
        ['product', 'startDate', 'premium', 'gross', 'value', 'broker'].forEach(function (k) { if ((a[k] == null || a[k] === '') && b[k] != null && b[k] !== '') a[k] = b[k]; });
        b.removed = true; n++;          // no new key: the item stays in the file, removed
      });
    });
    return n;
  }
  /* Studio 3.10.45 (1, the Fix Skills chat's retest of 3.10.44 on real folders): a Fact Find personal risk row that is a CLAIM PAYMENT (the Fact Find lists e.g. Liberty 'Income Disability Payment' as a policy, no number) is never drawn as a
     policy 'waiting for schedule'. It is one when its own words (the row's provider and notes, the waiting item's product) say claim, ICB / disability payment or pay-out, or when a claim payment file of the same insurer is known (a
     policy item removed as a claim payment, or a claim payment file the Load listed) and it is that insurer's only waiting row (else only the rows whose words say so). Only an item no document filled (no number, no lines): it is
     marked removed (kept in the file) with claimRow = the claim file's name ('' for the row's own words), and ONE Checks line says so, also each time the file opens. Never a row a schedule filled. Returns the rows newly hidden. */
  var claimSeen = typeof WeakMap === 'function' ? new WeakMap() : null;
  function noteClaimFiles(state, list) { if (claimSeen && state) claimSeen.set(state, (list || []).filter(function (x) { return x && x.file; })); }
  function claimRows(state) {
    var B = state.blocks, fix = state.guardFix, n = 0, rows = (state.factFind && state.factFind.facts && state.factFind.facts.risk) || [];
    var files = (B.policies.items || []).filter(function (x) { if (!x || !x.removed || !x.src || !x.src.file || !x.insurer || x.claimRow != null) return false; var fb = String(x.src.file).replace(/\.[A-Za-z0-9]{2,5}$/, ''); return calc.claimPaper(fb) || calc.paymentsList(fb) || calc.claimWords(x.product); }).map(function (x) { return { ins: x.insurer, file: String(x.src.file) }; })
      .concat((claimSeen && claimSeen.get(state)) || []);
    var waiting = function (x) { return x && !x.removed && x.ffKey && !String(x.policyNo || '').trim() && (x.st === 'ff' || x.st === 'empty' || (x.src && x.src.kind === 'factfind')) && !calc.activeLines(x).length && !(x.typed && Object.keys(x.typed).length); };
    var rowOf = function (x) { return rows.filter(function (r) { return r && r.ffKey === x.ffKey; })[0] || null; };
    var cands = (B.policies.items || []).filter(waiting), hide = [];
    cands.forEach(function (x) { var r = rowOf(x); if (calc.claimWords([r && r.prov, r && r.notes, x.product].filter(Boolean).join(' '))) hide.push({ x: x, file: '' }); });
    files.forEach(function (f) {
      var mine = cands.filter(function (x) { var r = rowOf(x); return calc.provHit(x.insurer || (r && r.prov), f.ins) || (r && calc.provHit(r.prov, f.ins)); });
      if (mine.length === 1 && !hide.some(function (h) { return h.x === mine[0]; })) hide.push({ x: mine[0], file: f.file });
      else mine.forEach(function (x) { var h = hide.filter(function (y) { return y.x === x; })[0]; if (h && !h.file) h.file = f.file; });
    });
    hide.forEach(function (h) { h.x.removed = true; h.x.claimRow = h.file; n++; });
    (B.policies.items || []).forEach(function (x) {
      if (!x || !x.removed || x.claimRow == null || !x.ffKey) return;
      var r = rowOf(x), who = [calc.tradeName(x.insurer || (r && r.prov)) || x.insurer || (r && r.prov) || 'A policy', x.product || (r && r.notes) || ''].filter(Boolean).join(' ');
      if (!fix.some(function (y) { return y.kind === 'claimrow' && y.id === x.id; })) fix.push({ kind: 'claimrow', block: 'policies', id: x.id, who: who, text: who + ': listed in the Fact Find as a policy; it is a claim payment, not a policy' + (x.claimRow ? ' (' + x.claimRow + ')' : '') + '. Not shown as a current policy.' });
    });
    return n;
  }
  /* Studio 3.10.50 (item 1, WR Skills Fixes 1, Paul's yes 15/12 20:02): a Fact Find personal risk row is tied to its card by its place in the list (ffKey), so a row removed, merged or moved in the Fact Find left cards on the
     wrong rows (an empty 'policy number not on file' card on a row that is now another policy, taking that row's premium). On every open and every Load, first: a row whose notes name a policy number ('From Overview dd/mm:
     policy number <no>', or typed) is held by the ONE policy of that number; an empty card on that row is removed (one Checks line); a numbered card on a row that is gone or naming another number lets the
     row go (it is joined again by number, words or order); a row left with no card gets its card back; one row never has two cards. A row with no number is still matched as before. Returns how many changed. */
  function relinkByNumber(state, facts) {
    var B = state && state.blocks, items = B && B.policies && B.policies.items; facts = facts || (state && state.factFind && state.factFind.facts);
    if (!Array.isArray(items) || !facts || !Array.isArray(facts.risk)) return 0;
    var fix = state.guardFix = Array.isArray(state.guardFix) ? state.guardFix : [], n = 0, rows = facts.risk.filter(function (r) { return r && r.ffKey && !calc.isLegacyItem({ insurer: r.prov, product: r.notes }); });
    var nk = function (v) { return numKey(v).replace(/^0+/, ''); }, rowOf = function (k) { return facts.risk.filter(function (r) { return r && r.ffKey === k; })[0] || null; };
    var nm = function (v) { return calc.norm(calc.tradeName(v) || v || '').replace(/ /g, ''); }, insDiff = function (x, prov) { return nm(prov).length >= 3 && [x.insurer, x.creditLender].some(function (v) { return nm(v).length >= 3; }) && ![x.insurer, x.creditLender].some(function (v) { return v && calc.provHit(v, prov); }); };
    var act = function () { return items.filter(function (x) { return x && !x.removed; }); };
    var empty = function (x) { return !String(x.policyNo || '').trim() && !docRead(x) && !calc.activeLines(x).length && !(Array.isArray(x.figSrc) && x.figSrc.length) && !(x.typed && Object.keys(x.typed).length) && !x.claimRow; };
    var drop = function (x, r, why) {
      items.splice(items.indexOf(x), 1); n++;
      var who = (calc.tradeName(r && r.prov) || (r && r.prov) || calc.tradeName(x.insurer) || 'A') + ' policy (Fact Find row, no number)', text = 'An empty card for a Fact Find row was removed: ' + why + '.';
      if (!fix.some(function (f) { return f.kind === 'ffrelink' && f.text === text; })) fix.push({ kind: 'ffrelink', block: 'policies', id: x.id, who: who, text: text });
    };
    var unlink = function (x) { delete x.ffKey; x.notInFF = true; n++; };
    /* 1. a row naming a number: the one policy of that number takes it */
    rows.forEach(function (r) {
      var no = calc.ffRowNo(r); if (!no) return;
      var own = act().filter(function (x) { return String(x.policyNo || '').trim() && nk(x.policyNo) === no; }); if (own.length !== 1) return;
      var it = own[0]; if (insDiff(it, r.prov)) return;
      act().forEach(function (x) { if (x !== it && x.ffKey === r.ffKey) { if (empty(x)) drop(x, r, 'its row now holds ' + (calc.nameNo(it.insurer, it.policyNo) || 'another policy')); else unlink(x); } });
      if (it.ffKey !== r.ffKey) { it.ffKey = r.ffKey; delete it.notInFF; n++; }
    });
    /* 2. a numbered card whose row is gone, or names another number, lets the row go; an empty card on a row that is gone is removed */
    act().forEach(function (x) {
      if (!x.ffKey || !/^risk:/.test(x.ffKey)) return;
      var r = rowOf(x.ffKey), no = r ? calc.ffRowNo(r) : '', mine = String(x.policyNo || '').trim() ? nk(x.policyNo) : '';
      if (!r) { if (empty(x)) drop(x, null, 'its Fact Find row is no longer there'); else unlink(x); return; }
      if (mine && no && no !== mine) unlink(x);          // the key carries the insurer's name, so a moved row never changes the insurer: only another number lets the row go
    });
    /* 3. one row, one card: the policy with a number or a document stays, an empty card goes */
    rows.forEach(function (r) {
      var on = act().filter(function (x) { return x.ffKey === r.ffKey; }); if (on.length < 2) return;
      var keep = on.filter(function (x) { return !empty(x); }), no = calc.ffRowNo(r);
      var best = (no && keep.filter(function (x) { return nk(x.policyNo) === no; })[0]) || keep[0] || on[0];
      on.forEach(function (x) { if (x === best) return; if (empty(x)) drop(x, r, 'its row already holds ' + (calc.nameNo(best.insurer, best.policyNo) || 'a policy')); else unlink(x); });
    });
    /* 4. a row left with no card gets its card back (waiting for its schedule) */
    if (n) rows.forEach(function (r) {
      if (items.some(function (x) { return x && x.ffKey === r.ffKey; })) return;
      var id0 = 'ff-' + r.ffKey.replace(/[^a-z0-9]+/g, '-'), id = id0; while (items.some(function (x) { return x && x.id === id; })) id += '-row';
      items.push({ id: id, ffKey: r.ffKey, wr: isWR(r.broker), insurer: r.prov, product: '', policyNo: '', doc: null, broker: r.broker, premium: r.spend, aci: null, aciText: null, abi: null, ipAge: null,
        benefits: {}, cession: null, lines: [], cmp: null, st: 'ff', src: ffSrc((state.factFind && state.factFind.file) || ''), by: 'page', removed: false });
    });
    return n;
  }
  function dataGuards(state) {
    var B = state && state.blocks; if (!B) return 0;
    var fix = state.guardFix = Array.isArray(state.guardFix) ? state.guardFix : [], n = 0, typed = function (o, k) { return !!(o && o.typed && o.typed[k]); };
    n += oneItemPerAccount(state);          // Studio 3.10.37 (6)
    n += relinkByNumber(state);          // Studio 3.10.50 (item 1): on every open and Load, rows that name a policy number first
    /* Studio 3.10.37 (7, the Fix Skills chat: a file saved before 3.10.36 holds a policy made from 'Lib ICB Payments - <no> - dd.mm.yy'): a policy whose only document is a payments list is not a current policy: marked removed (kept in the file), said once */
    calc.active(B.policies && B.policies.items).forEach(function (it) {
      var fb = it.src && String(it.src.file || '').replace(/\.[A-Za-z0-9]{2,5}$/, ''), pay = fb && calc.paymentsList(fb), clm = fb && calc.claimPaper(fb);          /* Studio 3.10.43 (5): a claim payment letter too */
      var cp = !!fb && /(?:claim|disability|icb|income\s+protection)\s+(?:benefit\s+)?pay(?:ment|[\s-]?out)/i.test(String(it.product || ''));          /* Studio 3.10.44 (1): the product says it is a payment ('Income Disability Payment') */
      if (!it.src || !(pay || clm || cp)) return;
      /* Studio 3.10.44 (1, the Fix Skills chat's retest of 3.10.43 on a real file): an item saved earlier from such a file stayed when it had taken a Fact Find row (ffKey) or carried a typed figure. It is never a policy: it is
         removed whatever it holds (kept in the file), and a Fact Find row it had taken is given back as that row's own numberless line */
      if (it.ffKey) { var fk = it.ffKey, row = ((state.factFind && state.factFind.facts && state.factFind.facts.risk) || []).filter(function (r) { return r && r.ffKey === fk; })[0]; delete it.ffKey;
        /* Studio 3.10.45 (1): the Fact Find row the claim payment had taken IS that claim payment (listed in the Fact Find as a policy): it comes back REMOVED (claimRow), never drawn as a policy waiting for its schedule, unless a
           schedule of the same insurer that the Fact Find did not list is there (the row is then that policy's) */
        var real = row && calc.active(B.policies.items).filter(function (x) { return x !== it && x.notInFF && !x.ffKey && x.insurer && calc.provHit(x.insurer, row.prov); })[0];
        if (real) { real.ffKey = fk; delete real.notInFF; }
        else if (row && !B.policies.items.some(function (x) { return x !== it && x.ffKey === fk; })) B.policies.items.push({ id: (function (i0) { return B.policies.items.some(function (x) { return x.id === i0; }) ? i0 + '-row' : i0; })('ff-' + fk.replace(/[^a-z0-9]+/g, '-')), ffKey: fk, wr: isWR(row.broker), insurer: row.prov, product: '', policyNo: '', doc: null, broker: row.broker, premium: row.spend, aci: null, aciText: null, abi: null, ipAge: null,
          benefits: {}, cession: null, lines: [], cmp: null, st: 'ff', src: ffSrc(state.factFind.file), by: 'page', removed: true, claimRow: String(it.src.file || '') }); }
      it.removed = true; n++; clm = clm || cp;
      if (!fix.some(function (x) { return x.kind === 'payments' && x.id === it.id; })) fix.push({ kind: 'payments', block: 'policies', id: it.id, who: calc.nameNo(it.insurer, it.policyNo) || 'A policy', text: (it.src.file || '') + (clm ? ' is a claim payment, not a policy schedule: not shown as a current policy.' : ' is a list of payments, not a policy schedule: not shown as a current policy.') });
    });
    n += claimRows(state);          // Studio 3.10.45 (1)
    n += calc.fileFolderNo(state).length;          // Studio 3.10.45 (2): also when a saved file opens
    function say(kind, block, it, who, text) { n++; if (!fix.some(function (x) { return x.text === text && x.id === (it && it.id); })) fix.push({ kind: kind, block: block, id: it && it.id || null, who: who, text: text }); }
    function abi(o, it, block, who, quiet) { if (o && typeof o === 'object' && calc.badAbi(o.abi) && !typed(it, 'abi')) { var v = o.abi; o.abi = null; if (!quiet) say('abi', block, it, who, 'ABI ' + v + ' is not a percentage (above ' + calc.ABI_MAX + '): left blank - check the document.'); } }
    calc.active(B.policies && B.policies.items).forEach(function (it) {
      var who = calc.nameNo(it.insurer, it.policyNo) || calc.tradeName(it.insurer) || 'A policy';
      abi(it, it, 'policies', who); (it.lines || []).forEach(function (l) { abi(l, it, 'policies', who); });
      (it.figSrc || []).forEach(function (x) { if (x) abi(x.v, it, 'policies', who, true); });
    });
    Object.keys(B).forEach(function (bid) { (B[bid] && B[bid].quotes || []).forEach(function (q) { if (!q || q.removed) return; var who = calc.nameNo(q.insurer, q.policyNo) || 'A quote'; abi(q, q, bid, who); (q.lines || []).forEach(function (l) { abi(l, q, bid, who); }); }); });
    calc.active(B.investments && B.investments.items).forEach(function (it) { abi(it, it, 'investments', calc.nameNo(it.provider, it.policyNo) || 'An investment'); });
    var prem = calc.active(B.policies && B.policies.items).filter(function (p) { return calc.isNum(p.premium) && p.premium > 0; });
    calc.active(B.group && B.group.items).forEach(function (g) {
      var who = calc.tradeName(g.provider) || 'Group scheme'; abi(g, g, 'group', who);
      if (g.kind !== 'risk') return;
      var f = g.funeral;
      if (f && typeof f === 'object' && calc.childScaleText(f.childScale)) {          /* Studio 3.10.32: the children's scale is read: the funeral check about the children goes */
        for (var fi = fix.length - 1; fi >= 0; fi--) if (fix[fi].kind === 'funeral' && fix[fi].id === g.id && /children/i.test(fix[fi].text)) fix.splice(fi, 1);
        if (calc.badFuneral(f.children)) f.children = null;
      }
      if (f && typeof f === 'object') ['amount', 'spouse', 'children'].forEach(function (k) {
        if (!calc.badFuneral(f[k]) || (k === 'amount' && typed(g, 'funeral.amount'))) return; var v = f[k]; f[k] = null;
        say('funeral', 'group', g, who, k === 'children' && !calc.childScaleText(f.childScale) ? 'Funeral cover for the children: ' + v + ' is not one amount (the scale by age could not be read): left blank - check the certificate.' : 'Funeral cover' + (k === 'amount' ? '' : ' (' + k + ')') + ': ' + calc.fmtR(v) + ' is not a funeral amount (above ' + calc.fmtR(calc.FUNERAL_MAX) + '): left blank - check the certificate.');
      });
      if (str(g.ipWaiting) && !(g.ip && ((calc.isNum(g.ip.amount) && g.ip.amount > 0) || g.ip.amount === 'Not found')) && !typed(g, 'ipWaiting')) { var w = g.ipWaiting; g.ipWaiting = null; say('ipwait', 'group', g, who, 'No income protector on this scheme: the waiting period "' + w + '" is not its own (left blank).'); }
      if (calc.isNum(g.monthlyCost) && g.monthlyCost > 0 && !typed(g, 'monthlyCost')) { var same = prem.filter(function (p) { return Math.abs(p.premium - g.monthlyCost) < 0.005; })[0];
        if (same) { var mc = g.monthlyCost; g.monthlyCost = null; say('grpcost', 'group', g, who, 'Monthly cost ' + calc.fmtR(mc) + ' is the premium of ' + (calc.nameNo(same.insurer, same.policyNo) || 'a personal policy') + ', not this scheme\u2019s: left blank (only the scheme\u2019s own document gives it).'); } }
    });
    /* Studio 3.10.32 (item 2): a need line's monthly figure that is the line's or the policy's PREMIUM (to the cent) is never its income portion (Discovery / Old Mutual lines held the policy premium) */
    var owners = calc.active(B.policies && B.policies.items).map(function (it) { return { x: it, block: 'policies' }; });
    Object.keys(B).forEach(function (bid) { (B[bid] && B[bid].quotes || []).forEach(function (q) { if (q && !q.removed) owners.push({ x: q, block: bid }); }); });
    owners.forEach(function (ow) {
      var x = ow.x, p = x.premium, who = calc.nameNo(x.insurer, x.policyNo || x.number) || calc.tradeName(x.insurer) || 'A policy';
      /* Studio 3.10.36 (E16, the Fix Skills chat's sweep: R73.76, R4,362.85 and R3,151 stored as income portions): every premium the document prints counts (the policy's, including or excluding the fee, each line's own and each
         extra benefit's), and a TICK of the figure does not keep it: only a figure Paul TYPED stays */
      var ffr = calc.ffRowOf ? calc.ffRowOf(state, x) : null, prems = [p, x.premIncl, x.premExcl, ffr && ffr.spend].concat((x.lines || []).map(function (l) { return l && l.premium; }), (x.extras || []).map(function (e) { return e && e.premium; })).filter(function (v) { return calc.isNum(v) && v > 0; });
      (x.lines || []).forEach(function (l, li) {
        if (!l || l.removed) return;
        if (prems.length && !/bright\s*rock/i.test(String(x.insurer || '')) && l.type !== 'debt') ['life', 'lsd'].forEach(function (pid) {
          var c = l[pid]; if (!c || typeof c !== 'object' || !calc.isNum(c.monthly) || !prems.some(function (v) { return Math.abs(c.monthly - v) < 0.005; }) || typed(x, 'lines.' + li + '.' + pid + '.monthly')) return;          // Studio 3.10.37 (7): also a figure an old overview gave (a file saved by an earlier build held the premium there)
          var v = c.monthly; c.monthly = null; say('lineprem', ow.block, x, who, (l.label || 'A line') + ': ' + calc.fmtR(v) + ' a month is the premium, not an income portion: left blank.');
        });
        /* Studio 3.10.32 (item 6): a non-BrightRock benefit line whose own name says severe illness or lump sum disability keeps its amount under THAT pillar, never under life cover */
        var lp = l.type === 'other' && !/bright/i.test(String(x.insurer || '')) ? calc.labelPillar(l.label) : null;
        if (lp && l.life && typeof l.life === 'object' && calc.isNum(l.life.lump) && l.life.lump > 0 && !(l.st === 'confirmed' && l.by === 'person')) {
          if (!l[lp] || typeof l[lp] !== 'object') l[lp] = {};
          if (!calc.isNum(l[lp].lump) || l[lp].lump === 0) { var mv = l.life.lump; l[lp].lump = mv; l.life.lump = null; say('pillar', ow.block, x, who, (l.label || 'A benefit') + ': ' + calc.fmtR(mv) + ' moved from life cover to ' + (lp === 'sev' ? 'severe illness' : 'lump sum disability') + ' (the benefit\u2019s own name).'); }
        }
      });
    });
    /* Studio 3.10.56 (rule 52, Paul 16/12 20:43): a file saved before 3.10.56 holds terms and reasons read from the INSURER'S OWN document (its counter offer letter, a schedule's or quote's terms page, an e-mail from the insurer)
       still amber: they are confirmed on opening (one Checks note, not counted); what Paul typed or ticked, and a reason from a sender who is not an insurer, are left as they are */
    { var t52 = function (it, terms, block, who) {
        if (!terms || typeof terms !== 'object') return 0; var k = 0;
        ['loadings', 'exclusions'].forEach(function (x) { (Array.isArray(terms[x]) ? terms[x] : []).forEach(function (r) { if (r && r.st === 'verify' && r.by !== 'person' && calc.insurerSrc(r)) { calc.docConfirm(r); k++; } }); });
        var rs = terms.reason; if (rs && typeof rs === 'object' && rs.st === 'verify' && rs.by !== 'person' && String(rs.text || '').trim() && calc.insurerSrc(rs)) { calc.docConfirm(rs); k++; }
        return k;
      };
      var did52 = function (it, k, block, who) { if (k) say('terms52', block, it, who, k + (k === 1 ? ' term or reason' : ' terms and reasons') + ' read from the insurer\u2019s own document confirmed (rule 52): shown on the PDF and in the Presentation.'); };
      ['policies', 'business'].forEach(function (bk) { calc.active(B[bk] && B[bk].items).forEach(function (it) { did52(it, t52(it, it.terms), bk, calc.nameNo(it.insurer, it.policyNo) || 'A policy'); }); });
      schema.QUOTE_KINDS.forEach(function (kd) { var bq = B[schema.blockOfQuote[kd]]; ((bq && bq.quotes) || []).forEach(function (q) {
        if (!q || q.removed || q.kind !== kd) return; var k = t52(q, q.terms) + t52(q, q.printedTerms);
        if (k && q.counterOf && !calc.activeLines(q).length && q.st === 'verify' && !calc.termsToCheck(q)) calc.docConfirm(q);
        did52(q, k, schema.blockOfQuote[kd], calc.tradeName(q.insurer) || 'A quote');
      }); });
    }
    /* Studio 3.10.32 (item 15): a preservation fund is a retirement fund of its own kind, never a group pension */
    calc.active(B.group && B.group.items).forEach(function (g) {
      if (g.kind === 'risk' || g.kind === 'preservation' || typed(g, 'kind') || !/preserv/i.test([g.provider, g.product, g.fundName, g.administrator].join(' '))) return;
      var was = g.kind; g.kind = 'preservation'; say('preserv', 'group', g, calc.tradeName(g.provider) || 'A fund', 'A preservation fund (was shown as ' + (was || 'a fund') + '): shown under Retirement funds as a preservation fund.');
    });
    /* Studio 3.10.33 (b): files saved before 3.10.32 are REPAIRED on opening and after a Load (a Load fills only empty boxes, so the stale values stayed):
       a legacy item whose only source is the Fact Find's PRESET (has_legacy not Yes, no plan number, no plan schedule, no Capital Legacy will) is cleared with its client text; a Will whose company reads 'Other provider' takes the typed name */
    { var facts0 = (state.factFind && state.factFind.facts) || {}, fl0 = facts0.legacy || {}, fw0 = (facts0.other && facts0.other.will) || {};
      (B.other && B.other.items || []).forEach(function (it) {
        if (!it || it.removed || (it.st === 'confirmed' && it.by === 'person')) return;
        if (it.key === 'legacy' && str(it.company) && it.src && it.src.kind === 'factfind' && !it.plan && !str(it.policyNo) && fl0.value !== 'Yes' && !/capital\s*legacy/i.test(String(fw0.where || '')) && !calc.isNum(it.premium)) {
          var was = it.company; it.company = ''; it.product = ''; if (/legacy protection plan/i.test(String(it.note || '')) && !/^no legacy/i.test(String(it.note || ''))) it.note = '';
          delete it.clientText; delete it.clientTextApproved; it.st = 'empty'; it.src = null;
          say('legacy', 'other', it, 'Legacy protection plan', was + ' came only from the Fact Find\u2019s starting value (no answer to "Has a legacy protection plan"): not shown as a plan.');
        }
        if (it.key === 'will' && /^other( provider)?$/i.test(String(it.company || '').trim())) {
          var nm = /^other( provider)?$/i.test(String(fw0.where || '').trim()) ? '' : String(fw0.where || '').trim();
          it.company = nm; it.note = String(it.note || '').replace(/held with Other provider/i, nm ? 'held with ' + nm : 'held with another provider');
          delete it.clientText; delete it.clientTextApproved;
          say('will', 'other', it, 'Will', nm ? 'Will held with ' + nm + ' (the Fact Find\u2019s typed name), not "Other provider".' : 'Will held with another provider: the name is not on file - Load again to read it from the Fact Find.');
        }
      }); }
    /* Studio 3.10.34 (item 1, the Fix Skills chat 13/12): a policy marked as the spouse's own whose OWNER is the client (initials or first name + the client's surname, e.g. "LM <SURNAME>") is the client's own policy: counted, no
       spouse or joint wording, no spouse.ffrow check (a file read before 3.10.34 took capital initials for a first name) */
    calc.active(B.policies && B.policies.items).forEach(function (it) {
      var so = it.spouseOwn; if (!so || typeof so !== 'object' || it.joint || it.insuredOnly || typed(it, 'spouseOwn')) return;
      if (!ownerIsClient(state, so.owner)) return;
      delete it.spouseOwn; (it.lines || []).forEach(function (l) { if (l && l.assured === 'other') delete l.assured; });
      say('spouseown', 'policies', it, calc.nameNo(it.insurer, it.policyNo) || calc.tradeName(it.insurer) || 'A policy', 'Owner ' + String(so.owner).trim() + ' is this client: the client\u2019s own policy, counted in the client\u2019s totals (it was taken for the spouse\u2019s).');
    });
    /* Studio 3.10.34 (item 11): the legacy item that is only an empty copy of the Will's plan joins the Will row (the same provider: one row "Will & legacy protection plan"); its drafted client text is let go */
    { var liw = calc.legacyInWill(state);
      if (liw && !(liw.leg.st === 'confirmed' && liw.leg.by === 'person')) {
        if (!str(liw.leg.company) && (str(liw.leg.product) || str(liw.leg.note))) { liw.leg.company = liw.will.company; n++; }
        if (typeof liw.leg.clientText === 'string' && liw.leg.clientText.trim() && liw.leg.clientTextApproved !== true) { delete liw.leg.clientText; delete liw.leg.clientTextApproved; n++; }
      } }
    /* Studio 3.10.34 (items 2 and 3): a client text drafted for an item that is empty or not shown (Astute: no active policy) is let go (never one Paul approved) */
    ['investments', 'group', 'other'].forEach(function (bid) { (B[bid] && B[bid].items || []).forEach(function (it) {
      if (!it || it.removed || typeof it.clientText !== 'string' || !it.clientText.trim() || it.clientTextApproved === true) return;
      if (bid === 'other' ? calc.otherHasCover(it) : !calc.notActive(state, it)) return;
      delete it.clientText; delete it.clientTextApproved; n++;
    }); });
    /* Studio 3.10.32 (item 16): the Fact Find says NO medical aid: a provider and premium carried from an earlier year or document is not shown as current (kept as past, nothing deleted) */
    var ma = state.factFind && state.factFind.facts && state.factFind.facts.other && state.factFind.facts.other.ma;
    if (ma && String(ma.value || '').trim() === 'None') (B.other && B.other.items || []).forEach(function (it) {
      if (!it || it.removed || it.key !== 'medical' || ['company', 'product', 'premium'].some(function (k) { return typed(it, k); })) return;          // Studio 3.10.36 (E18): only what Paul TYPED stays; a tick of an older figure does not beat the Fact Find's 'None'
      var has = ['company', 'product', 'policyNo'].some(function (k) { return str(it[k]); }) || calc.isNum(it.premium); if (!has) return;
      it.past = { company: it.company || null, product: it.product || null, policyNo: it.policyNo || null, premium: calc.isNum(it.premium) ? it.premium : null, src: it.src ? { kind: it.src.kind || '', file: it.src.file || '', date: it.src.date || '' } : null };
      var nm = [calc.tradeName(it.company) || it.company, it.product].filter(Boolean).join(' ') || 'a medical aid';
      it.company = null; it.product = null; it.policyNo = null; it.premium = null;
      say('medical', 'other', it, 'Medical aid', 'The Fact Find says no medical aid: ' + nm + (calc.isNum(it.past.premium) ? ' (' + calc.fmtR(it.past.premium) + ' p.m.)' : '') + ' is not shown as current.');
    });
    return n;
  }
  /* Studio 3.10.17 (c, WR Skills Fixes 1: after a Load the SAME quote object was stored twice in a block's quotes, the same id): ONE quote per id in every block, on opening a file and on every Save. The copy with more lines (else
     the first) stays; nothing else changes. Returns how many copies were dropped. */
  function dedupeById(state) {
    var dropped = 0;
    Object.keys(state.blocks || {}).forEach(function (bid) {
      var B = state.blocks[bid]; if (!B || !Array.isArray(B.quotes)) return;
      var at = {}, out = [];
      B.quotes.forEach(function (q) {
        if (!q || typeof q !== 'object') return;
        var k = q.id ? String(q.id) : ''; if (!k) { out.push(q); return; }
        if (at[k] === undefined) { at[k] = out.length; out.push(q); return; }
        var cur = out[at[k]]; if (cur !== q && (q.lines || []).length > (cur.lines || []).length) out[at[k]] = q;
        dropped++;
      });
      B.quotes = out;
    });
    return dropped;
  }
  /* A quote that is in a block twice (the same number: a document read twice, a folder listing the same file twice) is kept ONCE: the copy with the change moment pay-out, else with more lines, else the first one.
     The extra copy is dropped from the file; a "replaced by" link to it is pointed at the copy that stays. Returns how many copies were dropped. */
  function dedupeQuotes(state) {
    oneLegacyItem(state); moveCreditLife(state); onePolicyPerNumber(state); dataGuards(state); calc.budgetFromReduced(state);          /* Studio 3.10.44 (2) */          // 3.10.17 (h): also after every Load (a Fact Find row listed under investments); 3.10.31 (items 1-4): figures that cannot be right
    var dropped = dedupeById(state), score = function (q) { return (q.cmp ? 1000 : 0) + calc.activeLines(q).filter(function (l) { return l.st !== 'ff' && l.st !== 'empty'; }).length * 10 + calc.activeLines(q).length + (q.st === 'confirmed' ? 5 : 0) + (q.policyNo ? 3 : 0); };
    /* Studio 3.10.12 (item 2, WR Skills Fixes 2): ONE quote per CP number, always. A servicing quote is one quote whichever servicing kind it was filed under (a re-read can file the same CP under another kind),
       so the servicing kinds are compared together; the new-business kinds likewise. Run on opening a file, after a Load and after a re-read. */
    [schema.SV_KINDS, schema.NB_KINDS].forEach(function (kinds) {
      var at = {}, keep = {}, all = [];
      kinds.forEach(function (k) { var bid = schema.blockOfQuote[k]; keep[bid] = []; (state.blocks[bid].quotes || []).forEach(function (q) { all.push({ q: q, b: bid }); }); });
      var won = {};
      all.forEach(function (e) {
        var q = e.q, key = q.removed ? '' : (q.counterOf ? 'c' : '') + numKey(q.number);
        if (!key) { keep[e.b].push(q); return; }
        if (at[key] === undefined) { at[key] = e; keep[e.b].push(q); return; }
        var cur = at[key], win = score(q) > score(cur.q) ? e : cur, lose = win === e ? cur : e;
        if (win.q.status === 'pending' && lose.q.status !== 'pending') ['status', 'uw', 'second', 'terms', 'repl', 'counterOf', 'offer'].forEach(function (k) { if (lose.q[k] !== undefined && lose.q[k] !== null) win.q[k] = lose.q[k]; });          // the copy that is dropped had the adviser's choices: they stay
        if (win !== cur) { var i = keep[cur.b].indexOf(cur.q); if (i >= 0) keep[cur.b].splice(i, 1); keep[e.b].push(q); at[key] = e; }
        won[lose.q.id] = win.q.id; dropped++;
      });
      Object.keys(keep).forEach(function (bid) { state.blocks[bid].quotes = keep[bid]; });
      all.forEach(function (e) { var x = e.q; if (won[x.replacedBy]) x.replacedBy = won[x.replacedBy]; if (won[x.counterOf]) x.counterOf = won[x.counterOf]; if (won[x.reducedFrom]) x.reducedFrom = won[x.reducedFrom]; });
    });
    return dropped;
  }

  /* ---------- how far the overview is ---------- */
  function rows(state, blockId) {
    var b = state.blocks[blockId], out = [];
    (b.items || []).concat(b.quotes || []).forEach(function (r) { if (!r.removed) out.push(r); });
    return out;
  }
  /* The rows of the screen in its order (the items, then the quotes, of each block, each followed by its lines). A removed item or quote takes its lines with it. fn(row, blockId, path, owner): the owner is the item or quote that holds the row (the one to open). */
  function walkVisible(state, fn) {
    Object.keys(state.blocks).forEach(function (b) {
      var blk = state.blocks[b], gone = blk.quotes ? calc.supersededQuotes(state, b) : [];                  // round 2.4: an older FNA that is not shown is not a row of the screen, so it is not counted and no click can be sent to it
      [['items', blk.items], ['quotes', blk.quotes]].forEach(function (g) {
        (g[1] || []).forEach(function (o, i) {
          if (g[0] === 'quotes' && gone.indexOf(o) >= 0) return;
          var p = 'blocks.' + b + '.' + g[0] + '.' + i; fn(o, b, p, o);
          if (!o.removed) (o.lines || []).forEach(function (l, j) { fn(l, b, p + '.lines.' + j, o); });
        });
      });
    });
  }
  function counts(state) {
    var c = { confirmed: 0, check: 0, waiting: 0 };
    walkVisible(state, function (r) { if (r.removed) return; if (r.st === 'confirmed') c.confirmed++; else if (r.st === 'ff' || r.st === 'verify') c.check++; else c.waiting++; });
    return c;
  }
  /* The rows the Progress panel counts as "to check" (kind 'check': from the Fact Find or flagged) or "waiting" (kind 'waiting': nothing yet), in the order of the screen, each with where it is (round 5, Paul 23 November: a click on the number goes there):
     n (its place in the whole walk, the same whichever kind is asked), path (the row's address, as the screen's data-row), block, row, owner and isLine. */
  /* Studio 3.1: the rows the checks are about, one entry for each check (the Checks panel's list), in its order, with the address of the row it names (a line, else the item or quote; none for a check about the whole overview). */
  function problemRows(state, problems) {
    var idx = {};
    walkVisible(state, function (r, b, p, owner) { if (r && r.id && !idx[r.id]) idx[r.id] = { path: p, block: b, row: r, owner: owner, isLine: r !== owner }; });
    return (problems || []).map(function (pr, i) { var hit = (pr.line && idx[pr.line]) || (pr.row && idx[pr.row]) || null; return { n: i + 1, problem: pr, path: hit ? hit.path : null, block: hit ? hit.block : pr.block, row: hit ? hit.row : null, owner: hit ? hit.owner : null, isLine: hit ? hit.isLine : false }; });
  }
  function pendingRows(state, kind) {
    var out = [], n = 0;
    walkVisible(state, function (r, b, p, owner) {
      n++; if (r.removed) return;
      var st = r.st, want = kind === 'check' ? (st === 'ff' || st === 'verify') : (st !== 'confirmed' && st !== 'ff' && st !== 'verify');
      if (want) out.push({ n: n, path: p, block: b, row: r, owner: owner, isLine: r !== owner });
    });
    return out;
  }

  return { relinkByNumber: relinkByNumber, noteClaimFiles: noteClaimFiles, claimRows: claimRows, ownerIsClient: ownerIsClient, datedAfter: datedAfter, takeAuto: takeAuto, undoAuto: undoAuto, autoDecline: autoDecline, setDeclineReason: setDeclineReason, confirmDecline: confirmDecline, setJointSelf: setJointSelf, blank: blank, uid: uid, parseCell: parseCell, setPath: setPath, setStatus: setStatus, setUw: setUw, setStatusChoice: setStatusChoice, setSecond: setSecond, addTerm: addTerm, removeTerm: removeTerm, setUwReason: setUwReason, addCounterOffer: addCounterOffer, confirmTerms: confirmTerms, setRepl: setRepl, toggleReplaced: toggleReplaced, setBrokerRecord: setBrokerRecord, pathGet: pathGet, accept: accept, acceptCheck: acceptCheck, setTermsChoice: setTermsChoice, setTermsText: setTermsText, acceptAll: acceptAll, walkRows: walkRows, newLine: newLine, newQuote: newQuote, addQuote: addQuote, findQuote: findQuote,
    setRemoved: setRemoved, removeSchedule: removeSchedule, restoreSchedule: restoreSchedule, newCmp: newCmp, addCmp: addCmp, removeCmp: removeCmp, startReview: startReview, ffWriteBack: ffWriteBack, setOnPolicy: setOnPolicy, setServicingType: setServicingType, addLine: addLine, addItem: addItem, newProposed: newProposed, factsFrom: factsFrom, ffUpdates: ffUpdates, applyFfUpdates: applyFfUpdates, quoteDecisions: quoteDecisions, paInsert: paInsert, decPut: decPut, diffFacts: diffFacts, syncBlocks: syncBlocks, fillFromFactFind: fillFromFactFind, fileName: fileName,
    clientName: clientName, computed: computed, dedupeQuotes: dedupeQuotes, dropEmptyQuotes: dropEmptyQuotes, madeByHand: madeByHand, dataGuards: dataGuards, oneItemPerAccount: oneItemPerAccount, dedupeById: dedupeById, oneLegacyItem: oneLegacyItem, flattenPolicyLines: flattenPolicyLines, isBright: isBright, toJSON: toJSON, fromJSON: fromJSON, rows: rows, counts: counts, pendingRows: pendingRows, problemRows: problemRows, ffKeyFor: ffKeyFor, APP_ID: APP_ID };
});
