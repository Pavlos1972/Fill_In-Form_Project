/* The action points for the personal assistant (Admin page): what is still to be asked of the client, which quotes are to be requested, who must contact the client, the follow-up appointment, and anything else that has to be done.
   facts() collects, from the rest of the form, only what those points are made from (nothing private: no ID, tax or phone numbers). Claude writes the points from the facts (voice-ai.js, actionPoints). Until it has, or when it cannot be reached,
   local() writes plain points from the same facts. The points are in point form, addressed to the assistant, use the client's first name and no pronouns. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./util.js'), require('./schema.js'), require('./calc.js'), require('./store.js'), require('./summary.js'));
  else { root.FF = root.FF || {}; root.FF.actions = factory(root.FF.util, root.FF.schema, root.FF.calc, root.FF.store, root.FF.summary); }
})(typeof self !== 'undefined' ? self : this, function (util, schema, calc, store, summary) {
  var blockOfField = {}, blockOfList = {};
  schema.sections.forEach(function (s) { s.blocks.forEach(function (b) {
    (b.fields || []).forEach(function (f) { blockOfField[f.id] = b; });
    if (b.list && !blockOfList[b.list]) blockOfList[b.list] = b;
  }); });
  /* the notes boxes (Notes at the foot of a page): id and the page they are on. Claude reads them for the action points and decides what is something to do and what is only information. */
  var NOTE_BOXES = [];
  /* The notes box of the page each policy schedule belongs to: what the adviser noted there is sent with the schedule, so a note such as "No need to send through" or "she says she emailed it" is read against it. */
  var SCHED_NOTE = { ps_risk: 'n_cover', ps_grp: 'n_cover', ps_ra: 'n_retire', ps_pp: 'n_retire', ps_inv: 'n_inv' };
  /* Every box the adviser writes free text in that is not an answer: the Notes box of each page, the Health notes, the comments boxes of the quote tables and of the BrightRock calculation. (Not the action points box itself, not the "Priorities to be Focused on" box (see focusNote), not the Current Client File Summary Notes (background from an old file, never an instruction to Sitamah), not a box kept off the PDF, and not the priority comments, which go with the areas as "instructions".) */
  schema.sections.forEach(function (s) { s.blocks.forEach(function (b) { (b.fields || []).forEach(function (f) { if (f.opt && f.t === 'area' && !f.nopdf && f.id !== 'pa_actions' && f.id !== 'focus' && f.id !== 'cc_notes') NOTE_BOXES.push({ id: f.id, page: s.title + (b.title ? ' / ' + b.title : ''), sec: s, block: b }); }); }); });
  var NOTE_COLS = [];                                                                                     // the notes columns of the lists (a debt's Notes, a policy's Notes ...): list, column, what the list is
  Object.keys(schema.lists).forEach(function (k) { schema.lists[k].cols.forEach(function (c) { if (c.t === 'area' || c.k === 'notes') NOTE_COLS.push({ list: k, col: c.k, title: schema.lists[k].title || k, one: schema.lists[k].one || 'row' }); }); });
  var CLIENT = 'Requested from client in meeting', ASTUTE = 'Draw from Astute (with signed LOA)', OTHER = 'Other';
  /* the policy schedule lists: box, its "Other" box, what to call the policies, and the list they are in */
  /* 6.0 (Paul, 1 December 16:32): a policy whose broker on record is Paul K is never asked for: we already have its schedule. */
  function paulK(r) { return !!r && !!r.d && String(r.d.broker || '').trim() === 'Paul K'; }
  var SCHEDS = [['ps_risk', 'ps_risk_ot', 'personal risk policies', 'risk'], ['ps_grp', 'ps_grp_ot', 'group risk benefits', 'grp'], ['ps_ra', 'ps_ra_ot', 'retirement annuities', 'ret_ra'],
    ['ps_pp', 'ps_pp_ot', 'pension and provident funds', 'ret_pp'], ['ps_inv', 'ps_inv_ot', 'investments', 'inv']];
  /* 5.9 (Paul's rule: one schedule request per insurer, naming each product): what a policy of each list is called in a point. A list with a Type column says the type ("endowment", "pension fund"). */
  var PRODUCT_OF = { risk: 'personal risk policy', grp: 'group risk benefits', ret_ra: 'retirement annuity', ret_pp: 'pension or provident fund', inv: 'investment', bizpol: 'business assurance policy' };
  var BIZ_TYPE = { 'Buy & sell': 'buy and sell policy', 'Contingent liability': 'contingent liability policy', Keyman: 'keyman policy' };
  function productOf(key, r) {
    var t = String(r.d.type || '').trim();
    if (key === 'bizpol') return BIZ_TYPE[t] || PRODUCT_OF.bizpol;
    if ((key === 'inv' || key === 'ret_pp') && t && t !== 'Other') return t.toLowerCase();
    return PRODUCT_OF[key] || 'policy';
  }
  /* 5.9: the seven groups of the action points, in Paul's order of progression. The box shows a heading for each group that has points ("1. Paperwork"); the number is the group's own, so a missing group leaves a gap. */
  /* 5.9 (Paul, 13:11): the headings follow the Client priorities page, in its order, between Paperwork (first) and Next meeting (last). Fixed words and numbers: the Fact Find Summary, the Transcript and the AdviceTech
     note copy this structure heading for heading. GROUP_AREAS: the priority areas of each heading. */
  var GROUPS = ['', 'Paperwork', 'Personal risk', 'Business assurance', 'Retirement', 'Investments', 'Education', 'Medical aid and gap', 'Will', 'Short-term', 'Next meeting'];
  var GROUP_AREAS = { 2: ['life'], 3: ['biz'], 4: ['ra', 'rgar'], 5: ['inv'], 6: ['egar'], 7: ['med'], 8: ['will'], 9: ['st'] };
  var LAST = GROUPS.length - 1;
  /* A follow-up on an area names the area by its title on the page ("Follow up with the client on Retirement Planning ..."). */
  var AREA_TITLE_GROUP = [[/\bpersonal risk covers?\b/, 2], [/\bbusiness assurance\b/, 3], [/\bretirement planning\b|\brgar\b/, 4], [/\binvestment planning\b/, 5], [/\begar\b/, 6], [/\bmedical aid\b/, 7], [/\bon will\b|\bwill:/, 8], [/\bshort term\b/, 9]];
  var BIZ_WORDS = /\b(?:buy (?:&|and) sell|contingent liability|key ?man|key person|business assurance)\b/;
  /* Which heading a point belongs to: { g, sure }. sure is false when nothing in the words says it (then Claude's own group is taken, else Paperwork). */
  function placeOf(text, from) {
    var t = String(text == null ? '' : text).toLowerCase(), f = String(from == null ? '' : from).toLowerCase();
    var hit = function (g) { return { g: g, sure: true }; };
    if (f === 'appointment' || /^(?:set ?up|book|schedule|arrange|diarise|diarize|confirm)\b[^.]{0,80}\b(?:appointment|meeting)\b/.test(t)) return hit(LAST);      // the booking itself ("... Raise it again at the follow-up appointment" is not)
    if (/^follow up with\b[^.]*\bon\b/.test(t)) { for (var i = 0; i < AREA_TITLE_GROUP.length; i++) if (AREA_TITLE_GROUP[i][0].test(t)) return hit(AREA_TITLE_GROUP[i][1]); }
    if (BIZ_WORDS.test(t) && /\bquotes?\b|\bbusiness assurance\b(?![^.]*\bschedule)/.test(t)) return hit(3);
    if (f === 'loa' || f === 'schedules' || f === 'business_policies' || /\bloa\b|letter of authority|\bschedules?\b/.test(t)) return hit(1);
    if (f === 'credit_life' || f === 'spend' || /credit life|\bfna\b|shortfall|reduced|like-for-like|benefit change|brightrock|life quote|life cover|personal risk|disability|dread|income protect|prefers to spend/.test(t)) return hit(2);
    if (/retirement annuit|\brgar\b|retirement goal|retirement planning|pension|provident|preservation/.test(t)) return hit(4);
    if (/\begar\b|education/.test(t)) return hit(6);
    if (/invest|tax-free|endowment|unit trust|living annuity|offshore/.test(t)) return hit(5);
    if (/valerie|medical aid|gap cover/.test(t)) return hit(7);
    if (/capital legacy|\b(?:the|a|an up to date) will\b|\bwill (?:and|&) estate/.test(t)) return hit(8);
    if (/cameron|short-term|short term/.test(t)) return hit(9);
    if (BIZ_WORDS.test(t)) return hit(3);
    return { g: 1, sure: false };
  }
  function groupOf(text, from) { return placeOf(text, from).g; }

  function clean(o) { var r = {}; Object.keys(o).forEach(function (k) { if (o[k] != null && String(o[k]).trim() !== '') r[k] = o[k]; }); return r; }
  function amt(v) { return String(v == null ? '' : v).replace(/\.00$/, '').trim(); }
  function parts(v) { return String(v == null ? '' : v).split(';').map(function (x) { return x.trim(); }).filter(Boolean); }
  function andList(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  var CREDIT_LIFE_TYPES = ['Home loan', 'Vehicle finance', 'Personal loan'];
  var BR = 'BrightRock Fractured', STD = 'Standard';                                                    // the two kinds of life quote

  /* The next appointment as one phrase: "Friday 06/11/2026 at 14:30". Whatever part is missing is said to be still to be agreed. */
  function appointmentText(v) {
    var raw = String(v('next_appt') || '').trim(), bare = raw.replace(/^(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)[a-z]*\.?,?\s+/i, '');       // a weekday typed in front is dropped: the weekday said is always the one the digits give (a "Friday" on a Thursday date would send the assistant to the wrong day)
    var d = util.parseDate(raw) || util.parseDate(bare), t = util.parseTime(v('next_time')),
      ds = d ? util.weekdayName(d) + ' ' + util.formatDate(d) : raw, ts = t ? util.formatTime(t) : String(v('next_time') || '').trim();
    if (ds && ts) return ds + ' at ' + ts;
    if (ds) return ds + ' (time to be agreed)';
    if (ts) return 'at ' + ts + ' (date to be agreed)';
    return '';
  }
  /* What the form holds right now, list by list (3.8): how many rows, and who the policies are with. A note ("only three of the five children are on the form", "has an IRA, not on the form yet") can be older than the
     form; Claude reads each note against this and writes nothing for a thing the form already holds. No amounts, names of children or numbers: only counts and the names of providers. */
  var HELD_LISTS = ['kids', 'debts', 'risk', 'grp', 'ret_ra', 'ret_pp', 'inv', 'bizpol'];
  function heldNow(state, listOn) {
    var out = {};
    HELD_LISTS.forEach(function (k) {
      if (!listOn(k)) return;
      var rows = (state.l[k] || []).filter(function (r) { return store.rowFilled(k, r); });
      if (!rows.length) return;
      var e = { count: rows.length };
      if (k !== 'kids') {
        var who = rows.map(function (r) { return [r.d.type, r.d.prov || r.d.desc].filter(function (x) { return x && String(x).trim(); }).map(function (x) { return String(x).trim(); }).join(' '); }).filter(Boolean);
        if (who.length) e.held = who;
      }
      out[schema.lists[k].title] = e;
    });
    return out;
  }
  /* What the form holds for the action points: { client, letter_of_authority, schedules, credit_life, quotes, preferred_monthly_spend, referrals, undecided, instructions, appointment, notes }.
     A life quote (FNA, Shortfall, Reduced) says which kind it is: "BrightRock Fractured" (insurer BrightRock, built on the calculation page) or "Standard" (one or more insurers). */
  function facts(state) {
    var ctx = store.ctxFor(state), v = function (id) { return String(state.f[id] && state.f[id].v != null ? state.f[id].v : '').trim(); };
    var shows = function (id) { var f = schema.fieldsById[id], b = blockOfField[id]; return !!f && (!b || calc.showIf(b.cond, ctx)) && calc.showIf(f.cond, ctx); };
    var listOn = function (key) { var b = blockOfList[key]; return !b || calc.showIf(b.cond, ctx); };
    var out = { client: v('fname') || 'the client', letter_of_authority: v('loa') || 'not asked yet', schedules: [], credit_life: [], quotes: [], referrals: [], undecided: [], instructions: [], appointment: appointmentText(v), preferred_monthly_spend: shows('pref_spend') ? v('pref_spend') : '', notes: [] };
    /* 5.9 (Paul, option A): why the next appointment is, as it was said in the meeting ("to go through the quotes"). There is no box for it: the page keeps what it heard (state.apptPurpose). */
    var purpose = state.apptPurpose && String(state.apptPurpose.text || '').trim();
    if (purpose && out.appointment) out.appointment_purpose = purpose;
    /* 5.9: the business assurance policies the business has now: they go into the schedule request of their insurer (one request per insurer), unless the client said Business Assurance is not a priority. */
    var bizOff = schema.panelsById.biz && v(schema.panelsById.biz.dec) === schema.NOT_PRIORITY;
    if (!bizOff && listOn('bizpol')) {
      var bp = (state.l.bizpol || []).filter(function (r) { return store.rowFilled('bizpol', r) && !paulK(r); }).map(function (r) { return { provider: String(r.d.prov || '').trim(), product: productOf('bizpol', r) }; });
      if (bp.length) out.business_policies = bp;
    }

    SCHEDS.forEach(function (c) {
      if (!shows(c[0])) return;
      var all = [].concat(c[3]).reduce(function (a, k) { return listOn(k) ? a.concat((state.l[k] || []).filter(function (r) { return store.rowFilled(k, r); })) : a; }, []);
      if (all.length && all.every(paulK)) return;                                                // 6.0 (Paul): every policy of the area has Paul K as broker on record: we have the schedules, nothing to request
      var rows = all.filter(function (r) { return !paulK(r); }), held = rows.map(function (r) { return String(r.d.prov || '').trim(); }).filter(Boolean), choice = v(c[0]).split(';').map(function (x) { x = x.trim(); return x === schema.psClient[c[0].slice(3)] ? CLIENT : x; }).filter(Boolean);       // the area's own wording ("Requested Personal Risk Covers in meeting, await client response") is the "requested from client" choice
      var onFile = function (x) { return x === schema.psSaved || x === schema.psNoSend; };                // Policy Schedules saved in Client File (and the choice it replaced): nothing for the assistant to chase
      if (choice.length && choice.every(onFile)) return;
      choice = choice.filter(function (x) { return !onFile(x); });
      var known = rows.length || (c[0] === 'ps_risk' && v('has_risk') === 'Yes') || (c[0] === 'ps_grp' && v('has_group') === 'Yes');
      if (!choice.length && !known) return;                                                      // a choice that was made always counts; "not asked yet" is chased only where the client is known to have the policies (a Yes, or a policy recorded)
      var pols = [].concat(c[3]).reduce(function (a, k) { return listOn(k) ? a.concat((state.l[k] || []).filter(function (r) { return store.rowFilled(k, r) && !paulK(r); }).map(function (r) { return { provider: String(r.d.prov || '').trim(), product: productOf(k, r) }; })) : a; }, []);
      var sch = { what: c[2], held: held, policies: pols, requested: choice.length ? choice : ['not asked yet'], other: choice.indexOf(OTHER) >= 0 ? v(c[1]) : '' }, nt = v(SCHED_NOTE[c[0]]).replace(/\s+\n/g, '\n').slice(0, 1200);
      /* The page's note goes with a schedule only when the page has that one schedule. Where two schedules share the page (the RA and the pension and provident funds on Retirement funding; the personal risk and
         group risk on the cover page) the note could be about either: it is not attached to both (it would make Claude drop a chase that the note is not about); it is read once, in notes[] (page_note_id), and each
         schedule says which other schedule shares the page (shared_with). */
      var mates = SCHEDS.filter(function (o) {                                                         // the other schedule of the page counts when it is in play: ticked (even "saved in file") or the client is known to have those policies
        return o[0] !== c[0] && SCHED_NOTE[o[0]] === SCHED_NOTE[c[0]] && shows(o[0]) && (v(o[0]) !== '' || [].concat(o[3]).some(function (k) { return listOn(k) && (state.l[k] || []).some(function (r) { return store.rowFilled(k, r); }); }) || (o[0] === 'ps_grp' && v('has_group') === 'Yes') || (o[0] === 'ps_risk' && v('has_risk') === 'Yes'));
      });
      if (nt && !mates.length) sch.note_on_this_page = nt;
      else if (nt) { sch.shared_with = mates.map(function (o) { return o[2]; }).join(' and '); sch.page_note_id = SCHED_NOTE[c[0]]; }
      out.schedules.push(sch);
    });
    NOTE_BOXES.forEach(function (n) { var t = v(n.id).replace(/\s+\n/g, '\n').slice(0, 2000); if (t && shows(n.id) && calc.showIf(n.sec.cond, ctx)) out.notes.push({ id: n.id, page: n.page, note: t }); });
    /* the notes written on a row of a list (a debt, a policy, a business policy): which row is said in the page, so a note on "Debt 2" is read against that debt */
    NOTE_COLS.forEach(function (c) {
      if (!listOn(c.list)) return;
      (state.l[c.list] || []).forEach(function (r, i) {
        var t = String(r.d[c.col] || '').replace(/\s+\n/g, '\n').trim().slice(0, 800); if (!t) return;
        var who = [r.d.type, r.d.prov || r.d.desc || r.d.name].filter(function (x) { return x && String(x).trim(); }).map(function (x) { return String(x).trim(); }).join(', ');
        out.notes.push({ id: c.list + ':' + (i + 1) + ':' + c.col, page: c.title + ', ' + c.one.toLowerCase() + ' ' + (i + 1) + (who ? ' (' + who + ')' : ''), note: t });
      });
    });
    /* what the voice heard and could not place on the form, still open: it may well be something to do */
    (state.unplaced || []).forEach(function (u) {
      var t = String(u.text || '').trim(); if (!t || store.unplacedCovered(state, u)) return;       // 3.8: an item the form now covers is not read (it was true when it was heard: "only three of the five children are on the form")
      var sec = u.sec ? (schema.sections.filter(function (x) { return x.id === u.sec; })[0] || {}).title : '';
      out.notes.push({ id: 'unplaced:' + (u.id || out.notes.length), page: 'Heard but not placed' + (sec ? ' (' + sec + ')' : ''), note: t.slice(0, 300) });
    });
    /* the "Priorities to be Focused on" box is written from the rest of the form, so what is in it is already in these facts: it is read only when the adviser has typed in it himself */
    if (state.focus && state.focus.edited && v('focus')) out.notes.push({ id: 'focus', page: 'Priorities to be Focused on (typed by the adviser)', note: v('focus').replace(/\s+\n/g, '\n').slice(0, 2000) });
    if (v('on_call')) out.people_on_the_call = v('on_call');
    out.on_the_form_now = heldNow(state, listOn);
    var lifeOff = v(schema.panelsById.life.dec) === schema.NOT_PRIORITY;                          // credit life is part of the Life area: when it is not a priority, nothing is chased
    /* Credit life is asked only about a debt that can carry it: a Home loan, Vehicle finance or Personal loan with a lender, that the client pays (the client, or jointly), and that is not paid up. A cell phone, stock, a loan from a
       person, or a credit card is never chased; it is only listed when the client says there is credit life on it (Yes). "Not sure" is asked again. */
    (state.l.debts || []).forEach(function (r) {
      var d = r.d, cl = String(d.cl || '').trim(), type = String(d.type || ''), lender = String(d.prov || '').trim(), payer = String(d.payer || '').trim();
      if (lifeOff || !listOn('debts') || (!d.type && !d.prov && !d.desc) || cl === 'No') return;
      if (payer && payer !== 'Client' && payer !== 'Joint') return;                                    // somebody else's debt
      if (String(d.bal || '').trim() !== '' && util.isAmount(d.bal) && util.num(d.bal) === 0) return;       // paid up
      if (!(CREDIT_LIFE_TYPES.indexOf(type) >= 0 && lender) && cl !== 'Yes') return;
      out.credit_life.push({ debt: String(d.type === 'Other' || !d.type ? d.desc || 'debt' : d.type).toLowerCase(), lender: lender, credit_life: cl === 'Yes' ? 'Yes' : cl === 'Not sure' ? 'not sure' : 'not asked yet' });
    });

    if (shows('bf_fna_req') && v('bf_fna_req') === 'Request a quote') out.quotes.push(clean({ quote: 'FNA quote', kind: BR, type: shows('bf_fna_type') ? v('bf_fna_type') : '', basis: schema.brBasis.fna }));
    if (shows('bf_sf_req') && v('bf_sf_req') === 'Request a quote') out.quotes.push(clean({ quote: 'Shortfall quote', kind: BR, type: shows('bf_sf_type') ? v('bf_sf_type') : '', basis: schema.brBasis.sf }));
    var brSf = shows('bf_sf_req') && v('bf_sf_req') === 'Request a quote', brFna = shows('bf_fna_req') && v('bf_fna_req') === 'Request a quote';
    var redBasis = brSf ? schema.brBasis.red : brFna ? 'BR Reduced Quote based on BR FNA Quote' : 'BR Reduced Quote';      // 5.9: "based on the shortfall quote if applicable" was written when no shortfall quote was asked for
    /* 5.9 (Paul, 13:22, option A): a like-for-like quote matches the current personal risk policy schedule; a reduced quote is sized at the client's current spend (the premium paid today, which waits for the
       schedule when it is not known) or at a specific spend (the amount typed). */
    var riskRows = listOn('risk') ? (state.l.risk || []).filter(function (r) { return store.rowFilled('risk', r); }) : [];
    var riskProv = riskRows.map(function (r) { return String(r.d.prov || '').trim(); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; });
    var basedOn = 'the current ' + (riskProv.length ? andList(riskProv) + ' ' : '') + 'policy schedule' + (riskProv.length > 1 ? 's' : '');
    var schedIn = shows('ps_risk') && parts(v('ps_risk')).indexOf(schema.psSaved) >= 0;
    var spendNow = riskRows.reduce(function (t, r) { return t + (util.isAmount(r.d.spend) ? util.num(r.d.spend) : 0); }, 0), spendKnown = riskRows.length > 0 && riskRows.every(function (r) { return util.isAmount(r.d.spend) && util.num(r.d.spend) > 0; });
    var lfl = function (q) { q.based_on = basedOn; if (!schedIn) q.still_needed = ['the schedule']; return q; };
    var sized = function (q, r) {
      if (r.d.size !== 'The client\'s current spend') return q;
      q.at_current_spend = true; delete q.monthly_amount;
      if (spendKnown) q.monthly_amount = amt(util.formatMoney(String(spendNow))); else q.still_needed = ['the current premium from the schedule'];
      return q;
    };
    if (shows('bf_lfl_req') && v('bf_lfl_req') === 'Request a quote') out.quotes.push(lfl(clean({ quote: 'Like-for-like quote', kind: BR, type: shows('bf_lfl_type') ? v('bf_lfl_type') : '', policy: v('bf_lfl_pol') })));
    if (listOn('bfred')) (state.l.bfred || []).forEach(function (r) { if (r.d.req === 'Request a quote') out.quotes.push(sized(clean({ quote: 'Reduced quote', kind: BR, type: r.d.type, monthly_amount: amt(r.d.amt), basis: redBasis }), r)); });
    if (shows('fna_req') && v('fna_req') === 'Request a quote') out.quotes.push(clean({ quote: 'FNA quote', kind: STD, type: shows('fna_type') ? v('fna_type') : '', insurers: shows('fna_ins') ? parts(v('fna_ins')) : [], policy: v('fna_pol') }));
    if (shows('sf_req') && v('sf_req') === 'Request a quote') out.quotes.push(clean({ quote: 'Shortfall quote', kind: STD, type: shows('sf_type') ? v('sf_type') : '', insurers: shows('sf_ins') ? parts(v('sf_ins')) : [], policy: v('sf_pol') }));
    if (shows('lfl_req') && v('lfl_req') === 'Request a quote') out.quotes.push(lfl(clean({ quote: 'Like-for-like quote', kind: STD, type: shows('lfl_type') ? v('lfl_type') : '', insurers: shows('lfl_ins') ? parts(v('lfl_ins')) : [], policy: v('lfl_pol') })));
    if (listOn('redq')) (state.l.redq || []).forEach(function (r) { if (r.d.req === 'Request a quote') out.quotes.push(sized(clean({ quote: 'Reduced quote', kind: STD, type: r.d.type, insurers: parts(r.d.ins), monthly_amount: amt(r.d.amt) }), r)); });
    /* 6.7 (F11, Paul 14/12): a benefit-led quote: no monthly amount, the named changes instead (each row of its What to change list). */
    var changes = function (key) { return (state.l[key] || []).filter(function (r) { return String(r.d.ben || '').trim() && String(r.d.chg || '').trim(); }).map(function (r) { return clean({ benefit: String(r.d.ben).trim(), change: r.d.chg, amount: amt(r.d.amt), note: String(r.d.note || '').trim() }); }); };
    if (shows('bf_chg_req') && v('bf_chg_req') === 'Request a quote') out.quotes.push(clean({ quote: 'Benefit change quote', kind: BR, type: shows('bf_chg_type') ? v('bf_chg_type') : '', policy: shows('bf_chg_pol') ? v('bf_chg_pol') : '', changes: changes('bfchg'), what_to_change: v('bf_chg_what') }));
    if (shows('chg_req') && v('chg_req') === 'Request a quote') out.quotes.push(clean({ quote: 'Benefit change quote', kind: STD, type: shows('chg_type') ? v('chg_type') : '', insurers: shows('chg_ins') && v('chg_ins') ? [v('chg_ins')] : [], policy: shows('chg_pol') ? v('chg_pol') : '', changes: changes('chgq'), what_to_change: v('chg_what') }));
    /* 6.8 (Q3): any number of quote cards per kind. The first card of each kind and lane is in the boxes above (a standard FNA, shortfall or like-for-like names every card's insurer); a later card that asks
       something else (a BrightRock card, a benefit change, or a standard card of another type or policy) is its own quote. */
    var KQ = { fna: 'FNA quote', sf: 'Shortfall quote', lfl: 'Like-for-like quote', chg: 'Benefit change quote' };
    ['br', 'std'].forEach(function (lane) {
      ['fna', 'sf', 'lfl', 'chg'].forEach(function (kind) {
        var all = store.cards(state, kind, lane), first = all[0];
        all.slice(1).forEach(function (c) {
          if (lane === 'std' && kind !== 'chg' && (c.d.type || '') === (first.d.type || '') && !c.d.pol) return;
          var q = clean({ quote: KQ[kind], kind: lane === 'br' ? BR : STD, type: c.d.type, insurers: lane === 'std' && c.d.ins ? [c.d.ins] : [], policy: c.d.pol, what_to_change: kind === 'chg' ? c.d.what : '' });
          out.quotes.push(kind === 'lfl' ? lfl(q) : q);
        });
      });
    });
    if (listOn('raq')) (state.l.raq || []).forEach(function (r) { if (r.d.req === 'Request a quote') out.quotes.push(clean({ quote: 'Retirement annuity quote', insurer: r.d.ins, monthly_amount: amt(r.d.monthly), lump_sum: amt(r.d.lump) })); });
    if (shows('rgar_req') && v('rgar_req') === 'Request an RGAR') out.quotes.push(clean({ quote: 'Retirement goal analysis (RGAR)', retire_at: v('ret_age'), net_income_wanted_per_month: amt(v('ret_net')) }));
    /* 5.9: an education quote names the child it is for. The quote list has no child column, so the children are taken in order when there is one education quote for each named child; otherwise each quote says
       which of them it is ("education quote 1 of 2"), so two quotes are never two identical lines. */
    var invRows = listOn('invq') ? (state.l.invq || []).filter(function (r) { return r.d.req === 'Request a quote'; }) : [], eduRows = invRows.filter(function (r) { return /education/i.test(String(r.d.purpose || '')); });
    var kidNames = listOn('kids') ? (state.l.kids || []).map(function (r) { return String(r.d.name || '').trim(); }).filter(Boolean) : [];
    invRows.forEach(function (r) {
      var q = clean({ quote: 'Investment quote', purpose: r.d.purpose, product: r.d.product, insurer: r.d.ins, monthly_amount: amt(r.d.monthly), lump_sum: amt(r.d.lump) }), e = eduRows.indexOf(r);
      if (e >= 0 && eduRows.length === kidNames.length) q.child = kidNames[e];
      else if (e >= 0 && eduRows.length > 1) q.of = (e + 1) + ' of ' + eduRows.length;
      out.quotes.push(q);
    });
    if (shows('egar_req') && v('egar_req') === 'Request an EGAR') out.quotes.push(clean({ quote: 'Education goal analysis (EGAR)', children: listOn('kids') ? (state.l.kids || []).filter(function (r) { return Object.keys(r.d).some(function (k) { return String(r.d[k] || '').trim() !== ''; }); }).length || '' : '' }));
    /* 5.9: a business assurance quote says what is still missing to request it, and waits for the existing business assurance schedules when the business has policies now. */
    var still = function (pairs) { var m = pairs.filter(function (x) { return shows(x[0]) && !v(x[0]); }).map(function (x) { return x[1]; }); return m.length ? m : null; };
    var bizQ = function (q, miss) { if (miss) q.still_needed = miss; if (out.business_policies) q.after_existing_schedules = true; out.quotes.push(q); };
    if (shows('bs_req') && v('bs_req') === 'Request a quote') bizQ(clean({ quote: 'Buy & sell quote', insurer: v('bs_ins'), quote_kind: v('bs_qkind'), policy: v('bs_pol'), cover_amount: amt(v('bs_value')) }), still([['bs_ins', 'the insurer'], ['bs_value', 'the agreed cover value'], ['bs_basis', 'the basis of the value']]));
    if (shows('cl_req') && v('cl_req') === 'Request a quote') bizQ(clean({ quote: 'Contingent liability quote', insurer: v('cl_ins'), quote_kind: v('cl_qkind'), policy: v('cl_pol'), lender: v('cl_lender'), loan_balance: amt(v('cl_bal')) }), still([['cl_lender', 'the lender'], ['cl_bal', 'the loan account balance'], ['cl_life', 'the life to be insured']]));
    if (shows('km_req') && v('km_req') === 'Request a quote') bizQ(clean({ quote: 'Keyman quote', insurer: v('km_ins'), quote_kind: v('km_qkind'), policy: v('km_pol'), keyman: v('km_name'), cover_amount: amt(v('km_amt')) }), still([['km_name', 'the keyman\'s name'], ['km_role', 'the keyman\'s role'], ['km_amt', 'the cover amount'], ['km_basis', 'the basis of the cover amount']]));

    var BQ = { bs: 'Buy & sell quote', cl: 'Contingent liability quote', km: 'Keyman quote' };
    schema.BIZ_ORDER.forEach(function (kind) { store.cards(state, kind, 'biz').slice(1).forEach(function (c) { bizQ(clean({ quote: BQ[kind], insurer: c.d.ins, quote_kind: c.d.type, policy: c.d.pol })); }); });

    /* A referral for cover that is now with another broker is a take-over: the point for Sitamah says so, so the partner knows what the call is about (version 3.4). */
    var other = function (id) { return v(id) === 'Other broker' && !(state.f[id] && state.f[id].st === 'preset'); };       // the Broker on record boxes start as Other broker (preset): only an answered one means the cover is with another broker
    if (shows('ref_med') && /^Valerie/.test(v('ref_med'))) {
      var mAbout = /both/.test(v('ref_med')) ? 'medical aid and gap cover' : /gap/.test(v('ref_med')) ? 'gap cover' : 'medical aid';
      var mMed = /medical aid/.test(mAbout) && (v('ma') === 'Medical aid' || v('ma') === 'Hospital plan') && other('ma_broker'), mGap = /gap/.test(mAbout) && v('ma') !== 'None' && v('gap') === 'Yes' && other('gap_broker');       // 4.6: no gap cover without a medical aid
      out.referrals.push(mMed || mGap ? { who: 'Valerie', about: mAbout, takeover: true, takeover_of: mMed && mGap ? 'medical aid and gap cover' : mMed ? 'medical aid' : 'gap cover' } : { who: 'Valerie', about: mAbout });
    }
    if (shows('ref_will') && /^Capital Legacy/.test(v('ref_will'))) out.referrals.push(v('will') === 'Yes' && v('will_where') === 'Capital Legacy' && other('will_broker') ? { who: 'Capital Legacy', about: 'the will', takeover: true } : { who: 'Capital Legacy', about: 'the will' });
    if (shows('ref_sti') && /^Cameron/.test(v('ref_sti'))) out.referrals.push((v('sti') === 'Yes' && other('sti_broker')) ? { who: 'Cameron', about: 'short-term insurance', takeover: true } : { who: 'Cameron', about: 'short-term insurance' });

    schema.panels.forEach(function (P) {
      if (!P.dec || !calc.showIf(P.cond, ctx)) return;                                     // 5.9: an area that does not apply (Business Assurance for a client with no business) asks for nothing
      var d = v(P.dec), cm = v(P.cm);
      if (d === schema.UNSURE || d === schema.BUDGET) out.undecided.push(clean({ id: cm ? P.cm : '', area: P.title, answer: d === schema.BUDGET ? 'needs to check the budget' : 'needs to think about it', comment: cm }));
      else if (d !== schema.NOT_PRIORITY && cm) out.instructions.push({ id: P.cm, area: P.title, comment: cm });
      /* The reason an area is not a priority lives in its Comments (3.4), and it may hold something to do ("client asked to revisit life cover in March: diarise a reminder"). It is not an instruction (the area is declined),
         so it goes with the notes, tagged as a declined-area comment, for Claude to give a verdict (action, covered or info). What the form wrote itself (the preset comment, the earlier-version migration sentence) is left out:
         nothing automatic is chased. */
      else if (d === schema.NOT_PRIORITY && cm && calc.showIf(P.cond, ctx) && !(state.f[P.cm] && state.f[P.cm].st === 'preset') && cm.replace(store.NO_CONTACT_NOTE, '').trim() !== '') out.notes.push({ id: P.cm, page: 'Declined area: ' + P.title, note: cm.replace(store.NO_CONTACT_NOTE, '').replace(/\s+\n/g, '\n').trim().slice(0, 1200), declined_area: true });
    });
    return out;
  }
  /* ---------- Priorities to be Focused on (top of Client priorities and quotes needed) ----------
     Only the GREEN priorities (the client's decision is "Priority: client agrees"), in the order of their numbers 1 to 9, each with a point form summary of what is needed for it: the quotes and analyses to ask for, the
     information still to get from the client, the referral, and the adviser's own comment for the area. A yellow, a red or an undecided area is never in it; with no green area the box is empty and fills as the client agrees.
     focusFacts() is what Claude is sent; focusLocal() writes the same points plainly (used with no Anthropic key and until Claude's version arrives); focusText() puts the headings in, always from the form, never from Claude. */
  var AREA_SCHEDS = { life: ['personal risk policies', 'group risk benefits'], ra: ['retirement annuities', 'pension and provident funds'], inv: ['investments'] };
  var AREA_REFERRAL = { med: 'Valerie', will: 'Capital Legacy', st: 'Cameron' };
  var AREA_NOTES = { life: ['n_cover', 'n_debts'], biz: ['n_occ'], ra: ['n_retire'], rgar: ['n_retire'], inv: ['n_inv'], egar: ['n_kids'], med: ['n_ma', 'n_gap'], will: ['n_will'], st: ['n_sti'] };       // the notes boxes of the pages an area is about
  function quoteArea(q) {
    if (q.kind === BR || q.kind === STD) return 'life';
    var n = String(q.quote || '');
    return /^Retirement annuity/.test(n) ? 'ra' : /^Retirement goal/.test(n) ? 'rgar' : /^Investment/.test(n) ? 'inv' : /^Education goal/.test(n) ? 'egar' : /^(?:Buy & sell|Contingent liability|Keyman)/.test(n) ? 'biz' : null;      // 5.9: the business assurance quotes belong to Business Assurance, priority 2
  }
  function focusFacts(state) {
    var f = facts(state), ctx = store.ctxFor(state), v = function (id) { return String(state.f[id] && state.f[id].v != null ? state.f[id].v : '').trim(); }, out = { client: f.client, areas: [] };
    schema.panels.forEach(function (P) {
      if (!P.dec || !P.n || v(P.dec) !== schema.PRIORITY || !calc.showIf(P.cond, ctx)) return;
      var a = { number: P.n, area: P.title, about: P.sub }, cm = v(P.cm);
      if (cm) a.comment = cm;
      var quotes = f.quotes.filter(function (q) { return quoteArea(q) === P.id; });
      if (quotes.length) a.quotes_to_request = quotes.map(quotePoint);
      var sch = f.schedules.filter(function (x) { return (AREA_SCHEDS[P.id] || []).indexOf(x.what) >= 0; });
      if (sch.length) a.schedules = sch;
      if (P.id === 'life' && f.preferred_monthly_spend && quotes.length) a.preferred_monthly_spend = f.preferred_monthly_spend;       // credit life stays with the action points for Sitamah
      var ref = f.referrals.filter(function (r) { return r.who === AREA_REFERRAL[P.id]; });
      if (ref.length) a.referral = ref;
      var nts = (AREA_NOTES[P.id] || []).map(function (id) { return v(id).replace(/\s+\n/g, '\n').slice(0, 1200); }).filter(Boolean);
      if (nts.length) a.notes = nts;
      var held = summary.local(state, P.id).slice(0, 8);
      if (held.length) a.on_the_form = held;
      out.areas.push(a);
    });
    return out;
  }
  /* One green area as three short parts (3.6): Recommend (one line: what Paul recommends, from the quotes asked for or the referral), Client (one line: the client's response, from the comment), Come back with (up to three
     short lines, only if something is still to come). This is the plain version, from the form (focusFacts()' entry for the area); Claude's version has the same shape. */
  var ONE = 200;
  function oneLine(x) { var t = String(x == null ? '' : x).replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim(); return t.length > ONE ? t.slice(0, ONE - 1).replace(/\s+\S*$/, '') + '\u2026' : t; }
  function focusAreaLocal(a) {
    var sentence1 = function (x) { return /[.?!)\u2026]$/.test(x) ? x : x + '.'; }, back = [], recommend = '';
    var quotes = a.quotes_to_request || [], refs = a.referral || [];
    if (quotes.length) { recommend = quotes[0]; back = quotes.slice(1); }
    else if (refs.length) recommend = 'Referral: ' + refs[0].who + ' to contact the client about ' + refs[0].about + oppText(refs[0]) + '.';
    else recommend = 'Nothing asked for yet: decide what to quote or refer.';
    if (quotes.length) refs.forEach(function (r) { back.push('Referral: ' + r.who + ' to contact the client about ' + r.about + oppText(r) + '.'); });
    else refs.slice(1).forEach(function (r) { back.push('Referral: ' + r.who + ' to contact the client about ' + r.about + oppText(r) + '.'); });
    (a.schedules || []).forEach(function (sc) {
      var r = sc.requested, how = [];                                                                 // one clause for each arrangement ticked, as local() has one point for each
      if (r.indexOf('not asked yet') >= 0) how.push('how they will come is still to be asked');
      else {
        if (r.indexOf(CLIENT) >= 0) how.push('asked for from the client, awaiting the client');
        if (r.indexOf(ASTUTE) >= 0) how.push('to be drawn from Astute with the signed LOA');
        if (r.indexOf(OTHER) >= 0) how.push(sc.other ? sc.other.replace(/[.\s]+$/, '') : 'other arrangement');
        if (!how.length) how.push('other arrangement');
      }
      back.push('Current policy schedules for the ' + sc.what + ': ' + how.join('; ') + '.');
    });
    return { recommend: oneLine(recommend), client: a.comment ? sentence1(oneLine(a.comment.replace(/[.\s]+$/, ''))) : 'Agrees.', back: back.slice(0, 3).map(oneLine) };
  }
  /* A set of parts as Claude or the form gives them ({ recommend, client, back: [] }, or an older plain list of points, which are the "come back with" lines). */
  function focusParts(x) {
    if (Array.isArray(x)) return { recommend: '', client: '', back: x.map(oneLine).filter(Boolean).slice(0, 3) };
    if (!x || typeof x !== 'object') return null;
    var o = { recommend: oneLine(x.recommend), client: oneLine(x.client), back: (Array.isArray(x.back) ? x.back : x.back ? [x.back] : []).map(oneLine).filter(Boolean).slice(0, 3) };
    return o.recommend || o.client || o.back.length ? o : null;
  }
  /* The box's text: a heading "1. Personal Risk Covers" for each green area, then Recommend, Client and Come back with. byArea ({ number: parts }, Claude's) replaces the plain version of an area it has parts for. */
  function focusText(f, byArea) {
    return f.areas.map(function (a) {
      var p = focusParts(byArea && byArea[a.number]) || focusAreaLocal(a), out = [a.number + '. ' + a.area];
      if (p.recommend) out.push('Recommend: ' + p.recommend);
      if (p.client) out.push('Client: ' + p.client);
      if (p.back.length) { out.push('Come back with:'); p.back.forEach(function (x) { out.push('- ' + String(x).replace(/^[\s\-\u2022*]+/, '')); }); }
      return out.join('\n');
    }).join('\n\n');
  }
  function focusLocal(state) { return focusText(focusFacts(state)); }
  /* Every note the facts hold that Claude has to give a verdict on (action, covered, info): the ids of the notes, of the priority comments (instructions) and of the comments of the undecided areas. */
  function noteIds(f) {
    return [].concat(f && f.notes || [], f && f.instructions || [], (f && f.undecided || []).filter(function (u) { return u.comment; })).map(function (x) { return x.id; }).filter(Boolean);
  }
  /* What the points were written from: they are out of date when this has changed. */
  function key(f) {
    var s = JSON.stringify(f), h = 5381, i;
    for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + s.length.toString(36);
  }

  /* ---------- plain points, from the facts, for when Claude has not written them (yet) ---------- */
  function fin(s) { return /[.?!]$/.test(s) ? s : s + '.'; }                                              // a full stop, even after a bracket
  function sentence(s) { return /[.?!)]$/.test(s) ? s : s + '.'; }
  function an(w) { return /^(?:FNA|[aeiou])/i.test(w) ? 'an ' : 'a '; }
  function names(held) { return held.length ? ' (' + held.join(', ') + ')' : ''; }
  /* The points are orders to the assistant, so the client is always "the client Thandi", never the first name alone: the name could be taken for the assistant's own (a test with her name, or one like it). */
  var ASSISTANT = 'Sitamah';
  function clientRef(name) { return !name || name === 'the client' ? 'the client' : 'the client ' + name; }
  /* A referral for cover that is with another broker is an opportunity to quote, never a take-over done: the client decides afterwards. */
  var OPPORTUNITY = 'currently with another broker: an opportunity to quote; the client will decide';
  function oppText(r) { return !r.takeover ? '' : ' (' + (r.takeover_of && r.takeover_of !== r.about ? 'the ' + r.takeover_of + ' is ' : '') + OPPORTUNITY + ')'; }
  /* One quote or analysis asked for, as a point: "Request a BrightRock Fractured FNA quote (New Business): BR FNA Quote based on Fact Find." */
  /* 6.7 (F11): "Request a BrightRock servicing quote on policy 123: add severe illness of R500,000, increase life cover to R2,000,000, keep income protector as is." */
  function changeText(c) {
    var ben = /^[A-Z][a-z]/.test(c.benefit) && !/^BrightRock/.test(c.benefit) ? c.benefit.charAt(0).toLowerCase() + c.benefit.slice(1) : c.benefit, a = c.amount ? ' ' : '';
    var t = c.change === 'Add' ? 'add ' + ben + (c.amount ? ' of ' + c.amount : '') : c.change === 'Increase to' ? 'increase ' + ben + (c.amount ? ' to ' + c.amount : '') : c.change === 'Increase by' ? 'increase ' + ben + (c.amount ? ' by ' + c.amount : '')
      : c.change === 'Decrease to' ? 'decrease ' + ben + (c.amount ? ' to ' + c.amount : '') : c.change === 'Decrease by' ? 'decrease ' + ben + (c.amount ? ' by ' + c.amount : '')
      : c.change === 'Remove' ? 'remove ' + ben : c.change === 'Keep as is' ? 'keep ' + ben + ' as is' : lower1(c.change) + ' ' + ben + a + (c.amount || '');
    return t + (c.note ? ' (' + c.note + ')' : '');
  }
  function lower1(s) { s = String(s || ''); return s.charAt(0).toLowerCase() + s.slice(1); }
  function changePoint(q) {
    var kind = q.type === 'Servicing' ? 'servicing' : q.type === 'New Business' ? 'new business' : '', ins = q.insurers || [];
    var head = 'Request ' + (q.kind === BR ? 'a BrightRock ' + (kind ? kind + ' ' : '') + 'benefit change quote' : 'a standard ' + (kind ? kind + ' ' : '') + 'benefit change quote' + (ins.length ? ' from ' + andList(ins) : ' (insurer still to be chosen)'));
    var list = (q.changes || []).map(changeText);
    return fin(head + (q.policy ? ' on policy ' + q.policy : '') + (list.length ? ': ' + list.join(', ') : ' (what to change still to be listed)'));
  }
  function quotePoint(q) {
      var n = q.quote, bits = [];
      if (q.kind === BR || q.kind === STD) {                                                         // a life quote: which kind it is comes first
        if (n === 'Benefit change quote') return changePoint(q);
        var what = n === 'FNA quote' ? 'FNA' : n.replace(/ quote$/, '').toLowerCase(), ins = q.insurers || [], extra = [];
        if (q.type) extra.push(q.type);
        var size = q.at_current_spend ? ' at the current spend' + (q.monthly_amount ? ' of ' + q.monthly_amount + ' p.m.' : '') : q.monthly_amount ? (q.quote === 'Reduced quote' ? ' at ' : ' for ') + q.monthly_amount + ' p.m.' : '';
        var based = q.based_on ? ' based on ' + q.based_on : '', need = q.still_needed ? ' (still needed: ' + andList(q.still_needed) + ')' : '';
        var tail = (extra.length ? ' (' + extra.join(', ') + ')' : '') + size;
        if (q.kind === BR) return fin('Request a BrightRock Fractured ' + what + ' quote' + tail + based + (q.basis ? ': ' + q.basis : '') + need);
        return fin('Request ' + (ins.length > 1 ? 'standard ' + what + ' quotes' : 'a standard ' + what + ' quote') + (ins.length ? ' from ' + andList(ins) : '') + (extra.length ? ' (' + extra.join(', ') + ')' : '') + (ins.length ? '' : ' (insurer still to be chosen)') + size + based + need);
      }
      if (/^Retirement goal/.test(n)) { return ('Request a retirement goal analysis (RGAR)' + (q.retire_at || q.net_income_wanted_per_month ? ': retire' + (q.retire_at ? ' at ' + q.retire_at : '') + (q.net_income_wanted_per_month ? ' on ' + q.net_income_wanted_per_month + ' p.m. net in today\'s terms' : '') : '') + '.'); }
      if (/^Education goal/.test(n)) { return ('Request an education goal analysis (EGAR)' + (q.children ? ' for ' + (q.children === 1 ? 'the child' : 'the ' + q.children + ' children') : '') + '.'); }
      var line = (q.after_existing_schedules ? 'Once the existing business assurance schedules are in, request ' : 'Request ') + an(n) + (/^(?:FNA|Buy)/.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1));
      if (q.type) bits.push(q.type); if (q.product) bits.push(q.product.toLowerCase()); if (q.purpose && !q.child && !q.of) bits.push(q.purpose.toLowerCase());
      if (q.of) bits.push('education quote ' + q.of);
      if (bits.length) line += ' (' + bits.join(', ') + ')';
      if (q.child) line += ' for ' + q.child + '\'s education';
      if (q.insurer || q.lender || q.keyman) line += ' from ' + (q.insurer || q.lender || q.keyman);
      if (q.monthly_amount) line += ' for ' + q.monthly_amount + ' p.m.'; else if (q.lump_sum) line += ' for a lump sum of ' + q.lump_sum; else if (q.cover_amount) line += ' for cover of ' + q.cover_amount;
      if (q.still_needed) line += ' (still needed: ' + andList(q.still_needed) + ')';
      return sentence(line.replace(/\.$/, ''));
  }
  function local(state) {
    var f = facts(state), who = clientRef(f.client), pts = [], loa = f.letter_of_authority;
    var astute = f.schedules.some(function (s) { return s.requested.indexOf(ASTUTE) >= 0; });
    if (loa === 'Yes') pts.push('Send ' + who + ' the LOA to sign' + (astute ? ', so the policy schedules can be drawn from Astute.' : '.'));
    else if (loa === 'Not now') pts.push('Do not send the LOA to ' + who + ' yet: not ready to sign. Raise it again at the follow-up appointment.');
    else if (loa === 'not asked yet' && astute) pts.push('Ask ' + who + ' whether the LOA can be sent for signing: it is needed to draw the policy schedules from Astute.');
    schedulePoints(f, who, loa).forEach(function (p) { pts.push(p); });
    f.credit_life.forEach(function (c) {
      pts.push(c.credit_life === 'Yes' ? 'Ask ' + who + ' for the credit life details' + (c.lender ? ' with ' + c.lender : '') + ' on the ' + c.debt + '.' : 'Ask ' + who + ' whether there is credit life' + (c.lender ? ' with ' + c.lender : '') + ' on the ' + c.debt + (c.credit_life === 'not sure' ? ' (the client was not sure)' : '') + '.');
    });
    f.quotes.forEach(function (q) { pts.push(quotePoint(q)); });
    if (f.preferred_monthly_spend && f.quotes.some(function (q) { return q.kind === BR || q.kind === STD; })) pts.push('Note for the life quotes that ' + who + ' prefers to spend ' + amt(f.preferred_monthly_spend) + ' p.m.');
    f.referrals.forEach(function (r) { pts.push('Ask ' + r.who + ' to contact ' + who + ' about ' + r.about + oppText(r) + '.'); });
    f.undecided.forEach(function (u) { pts.push('Follow up with ' + who + ' on ' + u.area + ': ' + u.answer + ' before deciding' + (u.comment ? ' (' + u.comment.replace(/[.\s]+$/, '') + ')' : '') + '.'); });
    pts.push(appointmentPoint(f));
    var seen = {};
    return pts.filter(function (p) { var k = String(p).toLowerCase().replace(/[^a-z0-9]+/g, ''); if (seen[k]) return false; seen[k] = 1; return true; });       // 5.9: never the same line twice
  }
  /* The follow-up appointment as one point, with why it is when that was said (5.9, option A): "... for Tuesday 08/12/2026 at 10:00 to go through the quotes." */
  function appointmentPoint(f) {
    var who = clientRef(f.client), why = f.appointment_purpose ? ' to ' + String(f.appointment_purpose).replace(/^to\s+/i, '').replace(/[.\s]+$/, '') : '';
    return f.appointment ? 'Set up a follow-up appointment with ' + who + (/^at /.test(f.appointment) ? ' ' : ' for ') + f.appointment + why + '.' : 'Set up a follow-up appointment with ' + who + ' (date and time to be agreed)' + why + '.';
  }
  /* 5.9 (Paul's rule): ONE schedule request per insurer, naming every product it holds, the business assurance policies included, for each way the schedules are to be got. A policy with no insurer named
     keeps the request for its kind of policy. "Await client response" is never written: waiting is not a task. */
  function schedulePoints(f, who, loa) {
    var buckets = [], byKey = {};
    function put(how, provider, product, other) {
      var k = how + '|' + (provider ? provider.toLowerCase() : '#' + product) + '|' + (other || ''), b = byKey[k];       // a policy with no insurer keeps the request for its own kind
      if (!b) { b = byKey[k] = { how: how, provider: provider, other: other || '', products: [] }; buckets.push(b); }
      if (b.products.indexOf(product) < 0) b.products.push(product);
    }
    f.schedules.forEach(function (s) {
      var r = s.requested, hows = [];
      if (r.indexOf('not asked yet') >= 0) hows.push('ask');
      else {
        if (r.indexOf(CLIENT) >= 0) hows.push('client');
        if (r.indexOf(ASTUTE) >= 0) { if (loa === 'No') { if (r.indexOf(CLIENT) < 0) hows.push('direct'); } else hows.push('astute'); }
        if (r.indexOf(OTHER) >= 0) hows.push('other');
      }
      var pols = (s.policies || []).filter(function (p) { return p.provider; });
      var bare = (s.policies || []).length > pols.length || !(s.policies || []).length;
      hows.forEach(function (h) {
        pols.forEach(function (p) { put(h, p.provider, p.product, h === 'other' ? s.other : ''); });
        if (bare) put(h, '', s.what, h === 'other' ? s.other : '');
      });
    });
    (f.business_policies || []).forEach(function (p) {
      var join = buckets.filter(function (b) { return b.provider && p.provider && b.provider.toLowerCase() === p.provider.toLowerCase(); })[0];
      if (join) { if (join.products.indexOf(p.product) < 0) join.products.push(p.product); }
      else put('bizask', p.provider, p.product, '');
    });
    return buckets.map(function (b) {
      var one = b.products.length === 1, sched = (b.provider ? 'the ' + b.provider + ' policy schedule' + (one ? '' : 's') : '');
      var list = andList(b.products);
      if (!b.provider) {
        var what = 'the current policy schedules for the ' + list;
        if (b.how === 'ask') return 'Request ' + what + ' from ' + who + '.';          // 6.0: verb first, never "how ... will be provided"
        if (b.how === 'client') return 'Follow up with ' + who + ' for ' + what + ', asked for in the meeting.';
        if (b.how === 'direct') return 'Ask ' + who + ' to send ' + what + ' directly: there is no signed LOA.';
        if (b.how === 'astute') return 'Draw ' + what + ' from Astute once the signed LOA is back.';
        return 'Get ' + what + ': ' + (b.other ? b.other.replace(/[.\s]+$/, '') : 'other arrangement (to be confirmed)') + '.';
      }
      if (b.how === 'ask' || b.how === 'bizask') return 'Request the current ' + b.provider + ' ' + list + ' ' + (b.products.every(function (x) { return /pension|provident|preservation/i.test(x); }) ? 'statement' : 'schedule') + (one ? '' : 's') + ' from ' + who + '.';          // 6.0 (Paul): one line per insurer, verb first
      if (b.how === 'client') return 'Follow up with ' + who + ' for ' + sched + ', asked for in the meeting: ' + list + '.';
      if (b.how === 'direct') return 'Ask ' + who + ' to send ' + sched + ' directly (there is no signed LOA): ' + list + '.';
      if (b.how === 'astute') return 'Draw ' + sched + ' from Astute once the signed LOA is back: ' + list + '.';
      if (b.how === 'bizask') return 'Ask ' + who + ' for ' + sched + ': ' + list + '.';
      return 'Get ' + sched + ' (' + (b.other ? b.other.replace(/[.\s]+$/, '') : 'other arrangement, to be confirmed') + '): ' + list + '.';
    });
  }
  /* The line that opens the box, put in by the form (never written by Claude): the points are for the assistant. */
  function header(state) {
    var v = function (id) { return String((state.f[id] && state.f[id].v) || '').trim(); }, nm = (v('fname') + ' ' + v('sname')).trim();
    return ASSISTANT + ', please action these for ' + clientRef(nm) + ':';
  }
  /* A last look at every point before it is shown (whoever wrote it, the form or Claude): a point that chases something the form says does not exist is dropped. Group risk is not asked when there is none; pension and
     provident fund schedules are not chased unless the client has them; credit life is not asked about a debt that cannot carry it. (Quotes are never touched: a Shortfall quote's basis names group risk.) */
  function checkPoints(state, lines) {
    var v = function (id) { return String(state.f[id] && state.f[id].v != null ? state.f[id].v : '').trim(); }, f = facts(state);
    return lines.filter(function (l) {
      var t = String(l).toLowerCase();
      if (/^request\b/.test(t)) return true;
      if (/group risk/.test(t) && v('has_group') !== 'Yes' && !(state.l.grp || []).length) return false;
      if (/pension|provident/.test(t) && /schedule/.test(t) && v('has_pp') !== 'Yes' && !(state.l.ret_pp || []).length) return false;
      if (/credit life/.test(t) && !f.credit_life.length) return false;
      return true;
    });
  }
  /* 5.9: waiting is not a task: "await client response" (or reply) is taken off the end of any point, whoever wrote it. */
  function noAwait(l) {
    var t = String(l == null ? '' : l);
    if (/^\s*(?:await(?:ing)?|wait(?:ing)? for|pending|on hold)\b/i.test(t)) return '';       // a point that is only a status is not a task
    t = t.replace(/\s*[(\[](?:pending|awaiting [^)\]]*|waiting [^)\]]*|on hold|in progress|to be confirmed)[)\]]/gi, '').replace(/\s*(?:[,;:\u2013\-]\s*)(?:pending|in progress|on hold|outstanding)\s*[.!]?\s*$/i, '');
    t = t.replace(/\s*(?:[,;:\u2013\-]\s*)?(?:(?:and|then)\s+)?(?:await(?:ing)?|wait(?:ing)? for)\s+(?:the\s+)?client(?:'s)?\s+(?:response|reply|answer)\s*[.!]?\s*$/i, '').replace(/[,;:\s]+$/, '').trim();
    return t ? (/[.?!)]$/.test(t) ? t : t + '.') : '';
  }
  /* The points as the box holds them: with a state, the opening line to the assistant first, then the points in Paul's seven groups (5.9), each group under its heading ("1. Paperwork"), in the order the points came within a group.
     groups (optional): the group of each line as Claude gave it; a line without one is placed by its words (groupOf). */
  /* 5.9 (Paul, 13:11): the box is built by the page. One heading for every priority area the Fact Find covered (its decision is answered, or a point belongs to it), in the page's order, between Paperwork and Next meeting;
     an area the client declined has ONE line, "Not a priority"; an area not covered has no heading. Claude writes only the lines: a line whose words clearly belong under another heading is moved there (the words win over the
     group Claude gave), a status phrase is taken off (a line that is only a status is dropped), and the same line is never twice. groups (optional): the group Claude gave each line. */
  var NOT_PRIORITY_LINE = 'Not a priority.';
  function areaState(state) {
    var ctx = store.ctxFor(state), out = {};
    Object.keys(GROUP_AREAS).forEach(function (g) {
      var ps = GROUP_AREAS[g].map(function (id) { return schema.panelsById[id]; }).filter(function (P) { return P && P.dec && calc.showIf(P.cond, ctx); });
      var ans = ps.map(function (P) { return String(state.f[P.dec] && state.f[P.dec].v || '').trim(); }).filter(Boolean);
      out[g] = { covered: ans.length > 0, declined: ans.length > 0 && ans.every(function (v) { return v === schema.NOT_PRIORITY; }) };
    });
    return out;
  }
  function text(lines, state, groups) {
    var items = lines.map(function (l, i) {
      var t = noAwait(l), pl = placeOf(t), cg = groups && +groups[i];
      return { t: t, g: pl.sure || !(cg >= 1 && cg <= LAST) ? pl.g : cg };
    }).filter(function (x) { return x.t; });
    if (!state) return items.map(function (x) { return '- ' + x.t; }).join('\n');
    var keep = checkPoints(state, items.map(function (x) { return x.t; })), seen = {}, out = [header(state)], areas = areaState(state);
    items = items.filter(function (x) { var k = x.t.toLowerCase().replace(/[^a-z0-9]+/g, ''); if (keep.indexOf(x.t) < 0 || seen[k]) return false; seen[k] = 1; return true; });
    for (var g = 1; g <= LAST; g++) {
      var pts = items.filter(function (x) { return x.g === g; }), a = areas[g];
      if (a && a.declined) { out.push(g + '. ' + GROUPS[g]); out.push('- ' + NOT_PRIORITY_LINE); continue; }      // ONE line: the client said it is not a priority (a point the page placed there is left out)
      if (!pts.length && !(a && a.covered)) continue;
      out.push(g + '. ' + GROUPS[g]);
      if (!pts.length) { out.push('- Nothing asked for yet.'); continue; }
      pts.forEach(function (x) { out.push('- ' + x.t); });
    }
    return out.join('\n');
  }
  /* The BrightRock Fractured quotes asked for, short: ["FNA (New Business)", "Shortfall", "Reduced R 2 500 p.m."] (shown at the top of the BrightRock Risk Calculation page). */
  function brightRockAsked(state) {
    return facts(state).quotes.filter(function (q) { return q.kind === BR; }).map(function (q) {
      return q.quote.replace(/ quote$/, '') + (q.type ? ' (' + q.type + ')' : '') + (q.monthly_amount ? ' ' + q.monthly_amount + ' p.m.' : '');
    });
  }

  return { GROUPS: GROUPS, GROUP_AREAS: GROUP_AREAS, NOT_PRIORITY_LINE: NOT_PRIORITY_LINE, areaState: areaState, placeOf: placeOf, groupOf: groupOf, noAwait: noAwait, appointmentPoint: appointmentPoint, checkPoints: checkPoints, OPPORTUNITY: OPPORTUNITY, facts: facts, noteIds: noteIds, key: key, local: local, focusFacts: focusFacts, focusLocal: focusLocal, focusText: focusText, text: text, header: header, clientRef: clientRef, ASSISTANT: ASSISTANT, brightRockAsked: brightRockAsked };
});
