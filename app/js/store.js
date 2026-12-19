/* The client's answers, and saving them. State is plain data so it can be saved as a file and reopened.
   Each field holds { v, st }. st is one of: empty, preset, confirmed (typed or accepted), heard, verify, suggest.
   The last three are used when answers come from a live call. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./util.js'), require('./schema.js'), require('./calc.js'), require('./autoprio.js'));
  else { root.FF = root.FF || {}; root.FF.store = factory(root.FF.util, root.FF.schema, root.FF.calc, root.FF.autoprio); }
})(typeof self !== 'undefined' ? self : this, function (util, schema, calc, autoprio) {
  var APP_ID = 'wr-fact-find';

  /* What Claude has cost for this fact find (an estimate from the published prices, see lookup.js): dollars and the tokens behind them. It travels with the saved file. */
  function blankTally() { return { usd: 0, calls: 0, input: 0, output: 0, read: 0, write: 0, searches: 0 }; }
  function tallyFrom(t) {
    var o = blankTally();
    Object.keys(o).forEach(function (k) { if (t && +t[k] > 0 && isFinite(+t[k])) o[k] = +t[k]; });
    return o;
  }
  /* What the spoken lines sent to OpenAI for transcription cost, kept with the Fact Find the same way: { usd, seconds of sound, lines sent }. */
  function blankSpeech() { return { usd: 0, seconds: 0, calls: 0 }; }
  function speechFrom(t) {
    var o = blankSpeech();
    Object.keys(o).forEach(function (k) { if (t && +t[k] > 0 && isFinite(+t[k])) o[k] = +t[k]; });
    return o;
  }
  /* The action points on the Admin page: what they were written from (key), when (at), by what ('claude' or 'form'), and whether the adviser has typed in the box since (edited): after that they no longer follow the form until Refresh. */
  function blankPa() { return { key: '', at: '', by: '', edited: false }; }
  /* Which priority areas the adviser has taken over from the form: once the decision of an area that the form had set (autoprio.js) is changed by hand, the form never sets it again. */
  function blankAuto() { return { skip: {} }; }
  function cleanAuto(a) { var o = blankAuto(); if (a && a.skip && typeof a.skip === 'object') Object.keys(a.skip).forEach(function (k) { if (a.skip[k] === true && autoprio.SUGGESTS.indexOf(k) >= 0) o.skip[k] = true; }); return o; }
  function cleanPa(x) {
    var o = blankPa(); if (!x || typeof x !== 'object') return o;
    o.key = String(x.key || '').slice(0, 40); o.at = String(x.at || '').slice(0, 40); o.by = x.by === 'claude' || x.by === 'form' ? x.by : ''; o.edited = x.edited === true;
    return o;
  }
  function setPa(state, key, by) { state.pa = { key: String(key || ''), at: new Date().toISOString(), by: by === 'claude' ? 'claude' : 'form', edited: false }; }
  /* The Priorities to be Focused on box (top of Client priorities and quotes needed) is kept the same way as the action points: what it was written from, when, by what, and whether the adviser has typed in it since. */
  function setFocus(state, key, by) { state.focus = { key: String(key || ''), at: new Date().toISOString(), by: by === 'claude' ? 'claude' : 'form', edited: false }; }
  function blank() {
    var s = { app: APP_ID, schema: schema.version, created: new Date().toISOString(), modified: null, f: {}, l: {}, history: [], covered: {}, sum: {}, auto: blankAuto(), pa: blankPa(), focus: blankPa(), unplaced: [], status: {}, claude: blankTally(), openai: blankSpeech() };
    Object.keys(schema.fieldsById).forEach(function (id) {
      var d = schema.fieldsById[id], p = d.preset === '@today' ? util.todayDMY() : d.preset;
      s.f[id] = p ? { v: p, st: 'preset' } : { v: '', st: 'empty' };
    });
    Object.keys(schema.lists).forEach(function (k) { s.l[k] = []; });
    return s;
  }
  function ctxFor(state) {
    return {
      v: function (id) { var c = state.f[id]; return c ? String(c.v == null ? '' : c.v) : ''; },
      n: function (id) { var c = state.f[id]; return c ? util.num(c.v) : 0; },
      rows: function (k) { return state.l[k] || []; }
    };
  }
  /* The children of a male client carry his surname: it is put in a child's Surname box when it is empty, or when it still holds his old surname (the client's surname or gender was
     changed since). A surname the adviser typed for a child is never touched. */
  function fatherSurname(state) { return state.f.gender && state.f.gender.v === 'Male' && state.f.sname ? String(state.f.sname.v || '').trim() : ''; }
  function followFather(state, was) {
    var now = fatherSurname(state);
    if (!now) return;
    (state.l.kids || []).forEach(function (r) { if (!r.d.sname || (was && r.d.sname === was)) r.d.sname = now; });
  }
  /* A quote that is not required has no type and no insurer: when it is set to not required they are cleared, so nothing is left behind (the boxes themselves go away, see schema.js). */
  var NOT_REQUIRED = { fna_req: { vals: ['Not required', 'No FNA done'], clear: ['fna_type', 'fna_ins'] }, sf_req: { vals: ['Not required'], clear: ['sf_type', 'sf_ins'] },
    bf_fna_req: { vals: ['Not required', 'No FNA done'], clear: ['bf_fna_type'] }, bf_sf_req: { vals: ['Not required'], clear: ['bf_sf_type'] },
    has_risk: { vals: ['No'], clear: ['ps_risk', 'ps_risk_ot'] }, has_group: { vals: ['No'], clear: ['ps_grp', 'ps_grp_ot'] }, has_ra: { vals: ['No'], clear: ['ps_ra', 'ps_ra_ot'] },       // nothing there, so no policy schedules to request
    has_pp: { vals: ['No'], clear: ['ps_pp', 'ps_pp_ot'] }, has_inv: { vals: ['No'], clear: ['ps_inv', 'ps_inv_ot'] } };
  /* "Other" in a policy schedule list opens its small box: when Other is not ticked any more, what was typed there goes. */
  var PS_OTHER_BOX = { ps_risk: 'ps_risk_ot', ps_grp: 'ps_grp_ot', ps_ra: 'ps_ra_ot', ps_pp: 'ps_pp_ot', ps_inv: 'ps_inv_ot' };
  /* One Astute pull covers all the policies (3.6): once the Letter of Authority is Yes and one schedule box already says Draw from Astute (the personal risk policies, for instance, after "find it for me"), every other
     schedule box that is still empty, for cover the client has (retirement annuities, pension or provident funds, investments, each with its Has ... Yes), is set to Draw from Astute, shown as a default (preset) the adviser can
     change. Group risk has no Astute choice. Nothing already answered is touched. */
  var ASTUTE_BOXES = [['ps_risk', 'has_risk'], ['ps_ra', 'has_ra'], ['ps_pp', 'has_pp'], ['ps_inv', 'has_inv']], PS_ASTUTE_TEXT = 'Draw from Astute (with signed LOA)';
  /* 6.0 (Paul, 1 December 16:32): where Paul is the broker on record we already have the schedule. When every policy of an area's list has Broker on record "Paul K", that area's
     "Schedule(s) requested" box is set by the page to Policy Schedules saved in Client File (a default, status "preset"); a choice Paul made himself always wins, and the default goes again when a row with
     another broker is added. */
  var PS_LISTS = [['ps_risk', ['risk']], ['ps_grp', ['grp']], ['ps_ra', ['ret_ra']], ['ps_pp', ['ret_pp']], ['ps_inv', ['inv']]];
  function allPaulK(state, lists) {
    var rows = lists.reduce(function (a, k) { return a.concat((state.l[k] || []).filter(function (r) { return !rowBlank(k, r); })); }, []);
    return rows.length > 0 && rows.every(function (r) { return String(r.d.broker || '').trim() === 'Paul K'; });
  }
  function psSaved(state) {
    PS_LISTS.forEach(function (a) {
      var box = state.f[a[0]]; if (!box) return;
      var mine = box.v !== '' && box.st !== 'preset';                                                    // Paul's own choice: never touched
      if (mine) return;
      if (allPaulK(state, a[1])) { if (box.v !== schema.psSaved) state.f[a[0]] = { v: schema.psSaved, st: 'preset' }; }
      else if (box.v === schema.psSaved) state.f[a[0]] = { v: '', st: 'empty' };
    });
  }
  function astuteAll(state) {
    if (!state.f.loa || state.f.loa.v !== 'Yes') return;
    var named = ASTUTE_BOXES.some(function (b) { var x = state.f[b[0]]; return x && x.st !== 'preset' && x.v.split(';').map(function (p) { return p.trim(); }).indexOf(PS_ASTUTE_TEXT) >= 0; });
    if (!named) return;
    ASTUTE_BOXES.forEach(function (b) { var x = state.f[b[0]], gate = state.f[b[1]]; if (x && gate && gate.v === 'Yes' && x.v.trim() === '') state.f[b[0]] = { v: PS_ASTUTE_TEXT, st: 'preset' }; });
  }
  /* The client's BrightRock policy in force sets the BrightRock Fractured quote (3.9). A BrightRock policy is a row of the existing personal risk policies whose provider is BrightRock. From the policy (the boxes
     under "Current BrightRock policy" on the BrightRock Risk Calculation page): the ACI value of Life cover, Lump Sum Disability, Income protection and Dread disease is the policy's one figure, its Yearly premium increase
     (BrightRock is needs-based: the schedule gives one for the whole policy), and the Dread disease cover quoted is the greater of R 500 000.00 and the SEVERE ILLNESS cover on the policy (6.7.1: never the "that you can recover from"
     column, which is the income protector; so R 500 000.00 with no policy, with none or R 0.00 on it, or with less). The ABI is never touched. These are defaults (status "preset"): an answer typed or said is never put over; with no BrightRock policy, or nothing on it, a default the policy
     had set goes back to "?" and to R 500 000.00. */
  var BR_ACI = ['lc_f_aciv', 'pd_f_aciv', 'ip_aciv', 'dd_aciv'], BR_DREAD_MIN = 500000;
  function hasBrightRock(state) { return (state.l.risk || []).some(function (r) { return /bright\s*rock/i.test(String(r.d && r.d.prov || '')); }); }
  /* 6.7 (F14, Paul 14/12): short-term with Cameron already the broker on record: the Short-term (Cameron) choice says so by itself (a default, changed freely), so no referral and no action point is made. */
  var STI_CAMERON = 'Already with Cameron (broker on record)';
  /* 6.7 (F13, Paul 14/12): when the spouse is also a client, the spouse's own Fact Find gives the spouse's telephone, occupation and the date of marriage. spouseWho names whose file to look for (the spouse's
     first name, and the surname said with it or the client's own); spouseFill takes that file's text and fills only EMPTY boxes (or a starting value), amber 'verify', never a box typed, heard or confirmed.
     The file must be the spouse's: its first name is the spouse's and it is not the client's own file. Returns the ids filled. */
  function spouseWho(state) {
    var w = String((state.f.sp_name && state.f.sp_name.v) || '').trim().split(/\s+/).filter(Boolean), own = String((state.f.sname && state.f.sname.v) || '').trim();
    if (!w.length) return null;
    return { fname: w[0], sname: w.length > 1 ? w[w.length - 1] : own };
  }
  var SPOUSE_FROM = [['sp_tel', ['cell', 'work_cell', 'home']], ['sp_occ', ['occ']], ['marr_date', ['marr_date']]];
  function spouseFill(state, text) {
    var who = spouseWho(state), j; if (!who) return [];
    try { j = typeof text === 'string' ? JSON.parse(text) : text; } catch (e) { return []; }
    var g = function (id) { var c = j && j.f && j.f[id]; return c && c.v != null ? String(c.v).trim() : ''; }, low = function (x) { return String(x || '').trim().toLowerCase(); };
    if (!j || j.app !== APP_ID || low(g('fname')) !== low(who.fname)) return [];
    if (low(g('fname')) === low(state.f.fname && state.f.fname.v) && low(g('sname')) === low(state.f.sname && state.f.sname.v)) return [];          // the client's own file is never the spouse's
    var out = [];
    SPOUSE_FROM.forEach(function (m) {
      var cell = state.f[m[0]]; if (!cell) return;
      if (String(cell.v || '').trim() !== '' && cell.st !== 'preset') return;
      var val = m[1].map(g).filter(Boolean)[0]; if (!val) return;
      if (m[0] === 'marr_date' && !schema.fieldsById.marr_date) return;
      setField(state, m[0], val, 'verify'); out.push(m[0]);
    });
    return out;
  }
  function stiFollow(state) {
    var r = state.f.ref_sti, on = state.f.sti && state.f.sti.v === 'Yes' && state.f.sti_broker && /cameron/i.test(String(state.f.sti_broker.v || ''));
    if (!r) return;
    if (on && (String(r.v || '').trim() === '' || (r.st === 'preset' && r.v !== STI_CAMERON))) state.f.ref_sti = { v: STI_CAMERON, st: 'preset' };
    else if (!on && r.st === 'preset' && r.v === STI_CAMERON) state.f.ref_sti = { v: '', st: 'empty' };
  }
  function brFollow(state) {
    var on = hasBrightRock(state), box = function (id) { return state.f[id]; }, s = box('br_aci'), from = on && s ? String(s.v || '').trim() : '';
    BR_ACI.forEach(function (id) {
      var t = box(id); if (!t || !s) return;
      if (from) { if ((t.st === 'preset' || String(t.v || '').trim() === '') && t.v !== from) state.f[id] = { v: from, st: 'preset' }; }          // 6.7 (F15, Paul 14/12): an EMPTY box takes the policy's ACI too, whatever its status (a box marked empty or not asked stayed empty)
      else if (t.st === 'preset' && t.v !== '') state.f[id] = { v: '', st: 'empty' };
    });
    var d = box('dd_cover'), sc = box('br_dd_cover'); if (!d || !sc) return;          /* 6.7.1 (Paul 15/12 12:23): br_dd_cover is the policy's SEVERE ILLNESS; R 0 / R 0.00 there counts as empty (no figure), whatever its status: the Dread cover quoted is then R 500 000.00 until the Studio writes the policy's figure */
    var pol = on && String(sc.v || '').trim() !== '' && util.isAmount(sc.v) ? util.num(sc.v) : 0, want = util.formatMoney(String(Math.max(BR_DREAD_MIN, pol)));
    if ((d.st === 'preset' || String(d.v || '').trim() === '') && d.v !== want) state.f.dd_cover = { v: want, st: 'preset' };          // 6.7 (F15): an empty Dread cover box follows the policy too
  }
  /* One ACI for every benefit (4.0): the ACI is the same for all benefits of a BrightRock quote (and of the policy), so a value entered in any ACI value box of the BrightRock Risk Calculation page, typed or said, is put in
     all the others, over what they held. Entered in one of the four quote boxes, the others get the same status (typed stays typed), and the policy's ACI box too while the policy block shows; entered in the policy's box
     (br_aci), the four get it as defaults (preset). An empty box or a "?" spreads nothing. The ACI choice (Fixed, Age-rated ...) and the standard quotes are not part of it. */
  function aciSync(state, id) {
    var src = state.f[id], val = String(src.v || '').trim();
    if (!val) return;
    if (id === 'br_aci') { BR_ACI.forEach(function (t) { if (state.f[t]) state.f[t] = { v: val, st: 'preset' }; }); return; }
    BR_ACI.concat(hasBrightRock(state) ? ['br_aci'] : []).forEach(function (t) { if (t !== id && state.f[t]) state.f[t] = { v: val, st: src.st }; });
  }
  var MIRROR_IDS = {};
  ['bf_', ''].forEach(function (p) { ['fna', 'sf', 'lfl', 'chg'].forEach(function (k) { ['_req', '_type', '_pol'].forEach(function (x) { MIRROR_IDS[p + k + x] = 1; }); }); MIRROR_IDS[p + 'chg_what'] = 1; });
  ['fna_ins', 'sf_ins', 'lfl_ins', 'chg_ins'].forEach(function (id) { MIRROR_IDS[id] = 1; });
  ['bs', 'cl', 'km'].forEach(function (k) { ['_req', '_ins', '_qkind', '_pol'].forEach(function (x) { MIRROR_IDS[k + x] = 1; }); });
  schema.QDET_COLS.forEach(function (c) { MIRROR_IDS[c.k] = 1; });
  function setField(state, id, v, st) {
    var def = schema.fieldsById[id];
    if (id === 'next_appt' && state.apptPurpose && state.apptPurpose.date != null && String(v == null ? '' : v).trim() !== state.apptPurpose.date) delete state.apptPurpose;       // 5.9: the purpose was the old appointment's
    if (def && def.pct) { v = util.formatPct(v); if (v === '?') v = ''; }                                      // a number typed alone in a percentage box gets its %; the "?" placeholder is gone (4.0): a "?" is an empty box
    if (def && def.time) { var pt = util.parseTime(v); if (pt) v = util.formatTime(pt); }                  // "2pm" and "2:30 pm" are kept as 14:30, however they got here
    var was = id === 'sname' || id === 'gender' ? fatherSurname(state) : null, prevBox = state.f[id];
    state.f[id] = { v: v, st: st || (v === '' ? 'empty' : 'confirmed') };
    autoprio.touched(state, id, prevBox);                                                                    // the adviser changing a decision the form had set takes the area over
    if (PS_OTHER_BOX[id] && state.f[PS_OTHER_BOX[id]] && String(v).split(';').map(function (x) { return x.trim(); }).indexOf('Other') < 0) state.f[PS_OTHER_BOX[id]] = { v: '', st: 'empty' };
    if (NOT_REQUIRED[id] && NOT_REQUIRED[id].vals.indexOf(v) >= 0) NOT_REQUIRED[id].clear.forEach(function (d) { if (state.f[d]) state.f[d] = { v: '', st: 'empty' }; });
    if (id === 'sname' || id === 'gender') followFather(state, was);
    if (calc.DUTY_IDS.indexOf(id) >= 0) settleDuties(state);
    if (BROKER_OF[id]) brokerDefault(state, id);
    Object.keys(BROKER_OF).forEach(function (k) { if (BROKER_OF[k][2] === id) brokerDefault(state, k); });         // 4.6: Medical aid also opens and closes the Gap cover broker
    if (id === 'edu') eduDefault(state);
    if (id === 'employed') employerDefault(state);
    if ((id === 'date' || id === 'meet' || id === 'on_call') && state.l.meetings && state.l.meetings.length) { var lm = state.l.meetings[state.l.meetings.length - 1]; if (id === 'date') { var pdm = util.parseDate(v); lm.d.date = pdm ? util.formatDate(pdm) : v; } else if (id === 'meet') lm.d.type = v; else lm.d.who = v; }       // Date completed and Type of meeting are the last meeting's
    if (id === 'dob' || id === 'date') termsFollow(state);                                                   // a term said as an age becomes months once the date of birth is known
    if (SEC_OF[id] && !NOT_COVERED[id] && !(def && def.calc) && String(v).trim() !== '' && state.f[id].st !== 'preset') coverNote(state, SEC_OF[id]);       // an answer typed or said covers its page (4.0)
    astuteAll(state);
    if (id === 'br_aci' || BR_ACI.indexOf(id) >= 0) aciSync(state, id);
    brFollow(state);
    stiFollow(state);
    psSaved(state);
    if (MIRROR_IDS[id]) { cardsFromBoxes(state, false); cardsMirror(state); }                                // 6.8: a box a card mirrors (voice, a skill) changes the card
    if (id === 'next_appt') followUpDone(state);
    autoprio.apply(state);                                                                                   // the outcomes the facts give (autoprio.js)
  }
  /* Defaults that follow another answer, shown as defaults (status "preset") and never put over an answer that was typed or said: Qualification details starts as N/A when the highest education is Matric,
     and Employer as N/A when the client is not employed. When the answer above changes, a default that was not touched goes again. */
  var NA = 'N/A', MAX_TERM = 'Max term', NO_ASSET = 'R 0.00';
  function followDefault(state, id, gateOn, value) {
    var box = state.f[id]; if (!box) return;
    if (gateOn) { if (box.v === '') state.f[id] = { v: value, st: 'preset' }; }
    else if (box.st === 'preset' && box.v === value) state.f[id] = { v: '', st: 'empty' };
  }
  function eduDefault(state) { followDefault(state, 'edu_notes', state.f.edu.v === 'Matric', NA); }
  function employerDefault(state) { followDefault(state, 'employer', state.f.employed.v === 'No', NA); }
  /* A debt on a property (a Home loan, or an Other debt that says house, flat, townhouse and the like) has an Asset value. Every other debt has none. */
  function isPropertyDebt(d) {
    var t = String(d.type || '');
    return t === 'Home loan' || (t === 'Other' && /\b(?:house|home|flat|apartment|townhouse|property|farm|erf|stand|land|cottage|bond)\b/i.test(String(d.desc || '') + ' ' + String(d.notes || '')));
  }
  /* Term left on a debt is always a number of months: "20 years" is kept as 240, "5 years 6 months" as 66, "until age 65" as the months from the date of the form to the client's 65th birthday (from the date of birth;
     until that is on the form the words stay, and they become months when it is). Digits alone are months; "Max term" stays; anything else is left as typed. */
  function termOpts(state) { return { dob: util.parseDate(state.f.dob && state.f.dob.v), on: util.parseDate(state.f.date && state.f.date.v) || undefined }; }
  function termValue(state, raw) {
    var r = util.termMonths(raw, termOpts(state));
    return r && r.months != null ? String(r.months) : raw;
  }
  function termsFollow(state) { (state.l.debts || []).forEach(function (r) { var t = String(r.d.term || ''); if (t && !/^\d+$/.test(t)) r.d.term = termValue(state, t); }); }
  /* Debts: a credit card or revolving credit starts with the Term left "Max term"; a debt that is not on a property starts with the Asset value R 0.00 (there is no asset). Only empty boxes are filled, a typed answer is
     never changed, and an R 0.00 left by this rule goes again when the debt turns out to be on a property. */
  function debtDefaults(r) {
    var d = r.d, t = String(d.type || ''); if (!t) return;
    var card = t === 'Credit card' || t === 'Revolving credit';                                      // these two have no term: "Max term" is the default whenever one of them is chosen, and goes again when the type is another
    if (card && String(d.term || '').trim() === '') d.term = MAX_TERM; else if (!card && d.term === MAX_TERM) d.term = '';
    if (isPropertyDebt(d)) { if (d.asset === NO_ASSET) d.asset = ''; }
    else if (String(d.asset || '').trim() === '') d.asset = NO_ASSET;
  }
  /* A debt with a joint or a spouse payer (3.6). Joint: the instalment said (or typed) is the whole instalment; the Instalment box keeps the client's half and the Spouse instalment box the spouse's half (50/50; the
     spouse's box can be changed by hand, and then the two are left alone). Spouse: the instalment is the spouse's, so it is in Spouse instalment and the client's own Instalment stays empty (it is not the client's monthly
     cost). Payer back to the client (or the business...): the spouse's part is folded back into Instalment. r.autoSplit remembers the figure this rule put in Spouse instalment, so it is told from one typed by hand.
     k: the box that changed ('payer', 'inst', 'sinst'), or null for a whole row that was just added or opened. before: the payer before the change. */
  function debtSplit(r, k, before) {
    var d = r.d, pay = String(d.payer || ''), money = util.money2, hasS = String(d.sinst == null ? '' : d.sinst).trim() !== '', inst = util.num(d.inst), sp = util.num(d.sinst);
    var auto = !!r.autoSplit && d.sinst === r.autoSplit;                                          // the spouse's figure is the one this rule put there
    if (k === 'sinst') { r.autoSplit = null; return; }                                            // typed by hand: the two are left alone from here
    if (pay === 'Joint') {
      if (!util.isAmount(d.inst) || !(inst > 0)) return;
      var total = !hasS ? inst : (auto && k === 'inst' ? inst : (auto && k === 'payer' ? inst + sp : 0));
      if (!(total > 0)) return;
      var mine = Math.floor(total * 100 / 2) / 100;
      d.inst = money(mine); d.sinst = money(Math.round((total - mine) * 100) / 100); r.autoSplit = d.sinst;
    } else if (pay === 'Spouse') {
      if (!hasS && inst > 0 && util.isAmount(d.inst)) { d.sinst = money(inst); d.inst = ''; r.autoSplit = null; }
      else if (auto && before === 'Joint' && util.isAmount(d.inst)) { d.sinst = money(inst + sp); d.inst = ''; r.autoSplit = null; }
    } else if (k === 'payer' && hasS && (before === 'Joint' || before === 'Spouse') && util.isAmount(d.sinst)) {      // back to the client (or another payer): the spouse's part is folded back
      var back = (before === 'Joint' ? inst : 0) + sp; d.inst = back > 0 ? money(back) : ''; d.sinst = ''; r.autoSplit = null;
    }
  }
  /* "Broker on record" in Medical aid, Gap cover, Will and Short-term insurance starts as Other broker, shown as a default (status "preset"): on a new form, and again whenever the answer above it does not close the boxes
     (Medical aid not None, Gap cover not No, and so on; an answer not given yet does not close them). When the answer closes them (None, No), a default that was not touched goes, so nothing is left under a No.
     A broker the adviser or the client chose is never changed. */
  var BROKER_OF = { ma: ['ma_broker', ['None']], gap: ['gap_broker', ['No'], 'ma', ['None']], will: ['will_broker', ['No']], sti: ['sti_broker', ['No', 'Handled by spouse']], has_legacy: ['leg_broker', ['No', 'Not sure', '']] };          // 6.4: the legacy plan's broker only once the client has a plan (Yes)      // 4.6: the optional 3rd and 4th items are a second answer that also closes the boxes (no gap cover without a medical aid)
  function brokerDefault(state, id) {
    var b = BROKER_OF[id], gate = state.f[id].v, box = state.f[b[0]];
    if (!box) return;
    var closed = b[1].indexOf(gate) >= 0 || !!(b[2] && state.f[b[2]] && b[3].indexOf(state.f[b[2]].v) >= 0);
    if (!closed) { if (box.v === '') state.f[b[0]] = { v: schema.defaultBroker, st: 'preset' }; }               // an answer not given yet ('') does not close the boxes
    else if (box.st === 'preset' && box.v === schema.defaultBroker) state.f[b[0]] = { v: '', st: 'empty' };
  }
  /* Duties split: once the boxes that are filled add up to 100%, the boxes still empty are set to 0 (shown as a default, status "preset": nothing was heard). When the total moves off 100% again, those automatic
     zeros are taken away, so a box the adviser or the client really answered (typed, said, or a 0 typed by hand) is never touched. */
  function settleDuties(state) {
    var ids = calc.DUTY_IDS, total = ids.reduce(function (a, id) { return a + util.num(state.f[id].v); }, 0), full = Math.abs(total - 100) < 0.001;
    ids.forEach(function (id) {
      var c = state.f[id];
      if (full && c.v === '') state.f[id] = { v: '0', st: 'preset' };
      else if (!full && c.st === 'preset' && c.v === '0') state.f[id] = { v: '', st: 'empty' };
    });
  }
  /* Meetings held (4.0). Date completed (date) and Type of meeting (meet) are always those of the LAST meeting in the list. The list is empty while there has been one meeting; the first "Add another meeting" makes the meeting
     so far meeting 1 (its date and type taken from the two boxes) and adds today as the next. Changing the last meeting's date or type, or Date completed or Type of meeting, changes the other. */
  /* What was covered (4.0): the form notes, for the meeting in progress (the last one), the pages on which an answer was typed or said, and writes them in brief (the page names) in that meeting's "What was covered" box,
     until the adviser types in that box himself. Boxes the form fills itself (the dates, the action points, the Priorities box, defaults) and the calculated boxes are not an answer. The notes are kept in the file
     (covered) for the meeting in progress; "Add another meeting" writes them in the finished meeting and starts afresh. */
  var SEC_OF = {}, SEC_OF_LIST = {}, NOT_COVERED = { date: 1, meet: 1, pa_actions: 1, focus: 1 };
  schema.sections.forEach(function (sec) { sec.blocks.forEach(function (b) { (b.fields || []).forEach(function (f) { SEC_OF[f.id] = sec.id; }); if (b.list) SEC_OF_LIST[b.list] = sec.id; }); });
  function coverText(state) { return schema.sections.filter(function (sec) { return state.covered && state.covered[sec.id]; }).map(function (sec) { return sec.title; }).join(', '); }
  function coverNote(state, secId) {
    if (!secId) return;
    state.covered = state.covered || {}; state.covered[secId] = true;
    var rows = state.l.meetings || [], last = rows[rows.length - 1]; if (last && !last.hand) last.d.covered = coverText(state);
  }
  /* The pages with an answer in them now: used for the first meeting of a file that did not note them (an older file). */
  function filledSections(state) {
    var out = {};
    schema.sections.forEach(function (sec) { sec.blocks.forEach(function (b) {
      (b.fields || []).forEach(function (f) { var c = state.f[f.id]; if (c && !f.calc && !NOT_COVERED[f.id] && c.v !== '' && c.st !== 'preset') out[sec.id] = true; });
      if (b.list && (state.l[b.list] || []).some(function (r) { return rowFilled(b.list, r); }) && b.list !== 'meetings') out[sec.id] = true;
    }); });
    return out;
  }
  function meetingsFollow(state) {
    var rows = state.l.meetings || [], last = rows[rows.length - 1]; if (!last) return;
    if (state.f.on_call) state.f.on_call = { v: String(last.d.who || ''), st: last.d.who ? 'confirmed' : 'empty' };
    var pd = util.parseDate(last.d.date);
    if (pd && state.f.date) { state.f.date = { v: util.formatDate(pd), st: 'confirmed' }; termsFollow(state); }
    if (last.d.type && state.f.meet) state.f.meet = { v: last.d.type, st: 'confirmed' };
  }
  function addRow(state, key, data, st) {
    if (key === 'meetings') {
      var rs = state.l.meetings;
      if (!rs.length) rs.push({ d: { date: String(state.f.date && state.f.date.v || ''), type: String(state.f.meet && state.f.meet.v || ''), who: String(state.f.on_call && state.f.on_call.v || ''), covered: '' }, st: 'confirmed' });       // the meeting so far becomes meeting 1
      var fin = rs[rs.length - 1]; if (!fin.hand) { if (!Object.keys(state.covered || {}).length) state.covered = filledSections(state); fin.d.covered = coverText(state); }      // the meeting that is over: what was covered, in brief
      state.covered = {};                                                                              // the new meeting starts with nothing covered
    }
    var d = {};
    schema.lists[key].cols.forEach(function (c) { d[c.k] = (data && data[c.k]) || c.def || ''; });         // a column can have a value a new row starts with (Broker on record: Other broker)
    if (key === 'kids' && !d.sname) d.sname = fatherSurname(state);
    if (key === 'meetings') { if (!d.date) d.date = util.todayDMY(); if (!d.type) d.type = String(state.f.meet && state.f.meet.v || '') || 'Teams Meeting'; }
    else if (data && SEC_OF_LIST[key] && Object.keys(data).some(function (k) { return String(data[k] || '') !== ''; })) coverNote(state, SEC_OF_LIST[key]);       // a row with something in it covers its page
    if (key === 'invq' && !d.req) d.req = 'Request a quote';                                         // a row in the investment quotes is a quote asked for until it says otherwise
    if ((key === 'bfred' || key === 'redq') && !d.type) d.type = autoprio.typeStartValue(state);          // Type of quote starts as New Business (no personal risk cover) or Servicing (a policy with Paul K)
    var r = { d: d, st: st || 'confirmed' };
    if (key === 'debts') { if (r.d.term) r.d.term = termValue(state, r.d.term); debtDefaults(r); debtSplit(r, null); }
    state.l[key].push(r);
    if (key === 'debts' && state.f.debts_end && state.f.debts_end.v) state.f.debts_end = { v: '', st: 'empty' };      // a debt added: it was not the last, so "No more debts" goes
    LIST_GATES.forEach(function (g) { if (g[1] === key && state.f[g[0]] && state.f[g[0]].v !== 'Yes') state.f[g[0]] = { v: 'Yes', st: 'confirmed' }; });      // a row added is a Yes to "Has debts", "Has children" and the like
    astuteAll(state);
    brFollow(state);
    if (key === 'meetings') { if (data && data.covered) r.hand = true; meetingsFollow(state); }
    if ((key === 'bfred' || key === 'redq') && r.d.req === RQ) { cardsFromBoxes(state, false); cardsMirror(state); }        // 6.8: a reduced quote row said or added is a card
    if (key === 'raq' || key === 'invq') rowRids(state);
    if (key === 'mtg') followUpDone(state);
    psSaved(state);
    autoprio.apply(state);
    return r;
  }
  function delRow(state, key, i) {
    state.l[key].splice(i, 1);
    if (key === 'risk') brFollow(state);
    if (key === 'meetings') meetingsFollow(state);
    if (key === 'bfred' || key === 'redq') { var kept = state.l[key].map(function (r) { return r.d.rid; }), lane = key === 'bfred' ? 'br' : 'std'; cards(state, 'red', lane).forEach(function (c) { if (kept.indexOf(c.d.rid) < 0) delCardRaw(state, c.d.key); }); cardsMirror(state); }
    if (key === 'debts' && !state.l.debts.length && state.f.debts_end && state.f.debts_end.v) state.f.debts_end = { v: '', st: 'empty' };      // no debt left: nothing for the line to be under
    psSaved(state);
    autoprio.apply(state);
  }
  /* The instalment protector (BrightRock Risk Calculation): a debt is protected unless it is switched off (row.off). The switch is kept on the debt itself, so it goes with the row; a status such as "verify" is not touched. */
  function setProtect(state, i, on) { var r = state.l.debts[i]; if (!r) return; if (on) delete r.off; else r.off = true; }
  function setProtectAll(state, on) { (state.l.debts || []).forEach(function (r, i) { setProtect(state, i, on); }); }
  function setCell(state, key, i, k, v, st) {
    var r = state.l[key][i], payBefore = r.d.payer; if (key === 'debts' && k === 'term') v = termValue(state, v); r.d[k] = v; r.st = st || 'confirmed';
    if (key === 'debts' && (k === 'payer' || k === 'inst' || k === 'sinst')) debtSplit(r, k, payBefore);
    if (key === 'debts' && (k === 'type' || k === 'desc' || k === 'notes')) debtDefaults(r);
    if ((key === 'redq' || key === 'bfred') && k === 'req' && v === 'Not required') { r.d.type = ''; r.d.amt = ''; if ('ins' in r.d) r.d.ins = ''; }        // a reduced quote that is not required keeps nothing
    if (key === 'risk') brFollow(state);
    if ((key === 'bfred' || key === 'redq') && r.d.rid) { if (k === 'req' && v !== RQ) { var lane2 = key === 'bfred' ? 'br' : 'std', gone = r.d.rid; r.d.rid = '';          /* the row stays, Not required, no longer a card */ cards(state, 'red', lane2).forEach(function (c) { if (c.d.rid === gone) delCardRaw(state, c.d.key); }); cardsMirror(state); } else { cardsFromBoxes(state, false); cardsMirror(state); } }
    else if ((key === 'bfred' || key === 'redq') && k === 'req' && v === RQ) { cardsFromBoxes(state, false); cardsMirror(state); }
    if (key === 'mtg' && k === 'date') followUpDone(state);
    if (key === 'meetings') { if (k === 'covered') { r.hand = String(v).trim() !== ''; if (!r.hand && i === state.l.meetings.length - 1) r.d.covered = coverText(state); } meetingsFollow(state); }
    else if (SEC_OF_LIST[key] && String(v).trim() !== '') coverNote(state, SEC_OF_LIST[key]);                  // an answer typed or said in a list covers its page (4.0)
    psSaved(state);
    autoprio.apply(state);
  }
  function accept(state, target) {
    if (target.list) state.l[target.list][target.i].st = 'confirmed';
    else if (state.f[target.id]) state.f[target.id].st = 'confirmed';
  }

  /* An ID or passport number can be on the form once: for the client, or for one partner or shareholder. 721209 5001081 and 7212095001081 are the same number. */
  function idKey(v) { return String(v == null ? '' : v).replace(/[^A-Za-z0-9]/g, '').toUpperCase(); }
  /* Who already has this number? where is the box being written: { id: 'idno' } or { list: 'shares', i } (that box is not counted). -> { who: 'the client' } or null. */
  function idClash(state, value, where) {
    var k = idKey(value), hit = null;
    if (k.length < 6) return null;                                                       // a few digits are not an ID number yet
    if (!(where && where.id === 'idno') && state.f.idno && idKey(state.f.idno.v) === k) return { who: 'the client' };
    (state.l.shares || []).forEach(function (r, i) {
      if (hit || (where && where.list === 'shares' && where.i === i)) return;
      if (idKey(r.d.id) === k) hit = { who: 'partner / shareholder ' + (i + 1) + (r.d.name ? ' (' + r.d.name + ')' : '') };
    });
    return hit;
  }
  function clientName(state) {
    return [state.f.fname.v, state.f.sname.v].map(function (x) { return String(x || '').trim(); }).filter(Boolean).join(' ');
  }
  function safeName(s) { return String(s).replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim(); }
  /* The name of the Fact Find saved as a PDF, and of the saved Fact Find file (.json), is the same: "Fact Find (Audio to Text) - dd.mm.yy - (Name Surname)", the date being Date completed (two-digit year),
     e.g. "Fact Find (Audio to Text) - 29.10.26 - (Sitamah Nathoo)"; only the ending (.pdf or .json) differs. */
  function pdfFileName(state) {
    var d = util.parseDate(state.f.date.v) || util.parseDate(util.isoToday()), two = function (n) { return (n < 10 ? '0' : '') + n; };
    return 'Fact Find (Audio to Text) - ' + two(d.d) + '.' + two(d.m) + '.' + two(d.y % 100) + ' - (' + (safeName(clientName(state)) || 'New client') + ')';
  }
  function baseFileName(state) { return pdfFileName(state); }

  /* Reopen a saved file. Unknown ids are ignored and missing ones start blank, so older files keep working. */
  /* The gender follows a South African ID number (4.2): a valid ID number (not a passport) fills an empty Gender box (digits 7 to 10: 5000 and over is Male). It is confirmed when the ID number is, otherwise amber (verify).
     Done when an ID is typed, said, confirmed or accepted, and when a file is opened (a file written by a skill can hold the ID number and an empty gender). A gender that is there is never changed. */
  function genderFromId(state) {
    var g = state.f.gender, id = String(state.f.idno && state.f.idno.v || '').replace(/\s/g, '');
    if (!g || g.v !== '' || state.f.idtype.v === 'Passport' || !util.saIdValid(id)) return false;
    state.f.gender = { v: util.sexFromSaId(id), st: state.f.idno.st === 'confirmed' ? 'confirmed' : 'verify' };
    return true;
  }
  function fromJSON(text) {
    var j = JSON.parse(text);
    if (!j || j.app !== APP_ID) throw new Error('This file is not a Wealth Revolution Fact Find.');
    var s = blank();
    s.created = j.created || s.created; s.modified = j.modified || null;
    Object.keys(j.f || {}).forEach(function (id) { if (s.f[id]) s.f[id] = { v: String(j.f[id].v == null ? '' : j.f[id].v), st: j.f[id].st || 'confirmed' }; });
    s.auto = cleanAuto(j.auto);
    s.covered = {}; if (j.covered && typeof j.covered === 'object') schema.sections.forEach(function (sec) { if (j.covered[sec.id] === true) s.covered[sec.id] = true; });       // the pages covered by the meeting in progress (4.0)
    Object.keys(j.l || {}).forEach(function (k) {
      if (!schema.lists[k]) return;
      s.l[k] = (j.l[k] || []).map(function (r) {
        var d = {}; schema.lists[k].cols.forEach(function (c) { d[c.k] = (r.d && r.d[c.k]) || ''; });
        if (k === 'debts' && r.d && r.d.prov_other && (!d.prov || d.prov === 'Other')) d.prov = r.d.prov_other;        // the bank used to be a pick-list with an "Other" box beside it: now one box, pick or type
        else if (k === 'debts' && d.prov === 'Other' && parseFloat(j.schema) < 3.6) d.prov = '';        // the old pick-list's "Other" goes from a file saved before 3.6; "Other" typed in the box since is an answer and stays
        var rowOut = { d: d, st: r.st };
        if (k === 'debts' && parseFloat(j.schema) < 3.6) debtSplit(rowOut, null);                 // a file saved before 3.6: a joint debt is split 50/50 and a spouse's debt moves to Spouse instalment
        if (k === 'invq' && !d.req && Object.keys(d).some(function (c) { return d[c]; })) d.req = 'Request a quote';        // before the Request column, any investment quote with something in it was a request
        if (k === 'kids' && r.d && r.d.sname === undefined && d.name) {                         // saved when a child had one "Name & surname" box: split it
          var sp = util.splitFullName(d.name, j.f && j.f.sname && j.f.sname.v);
          d.name = sp.first; d.sname = sp.last;
        }
        var row = { d: d, st: r.st || 'confirmed' };
        if (k === 'meetings' && r.hand === true) row.hand = true;                               // a "What was covered" the adviser typed himself
        if (k === 'debts' && r.off === true) row.off = true;                                    // a debt the instalment protector was switched off for
        return row;
      });
    });
    var movedLegacy = legacyFromRisk(s, '', true);          // 6.5: a Capital Legacy row of the risk list moves to the legacy boxes (history added below)
    splitRetirement(s, j);
    brightRockLane(s, j);
    listGates(s);
    scheduleWording(s);
    referralFacts(s);
    priorityWording(s);
    brokerChoices(s);
    openDefaults(s);
    genderFromId(s);                                                                                 // a valid ID number fills an empty gender (4.2)
    stiFollow(s);
    brFollow(s);                                                                                     // the BrightRock policy's ACI and Dread (3.9); an ACI value still holding the old "?" default is filled from the policy, or emptied (4.0)
    Object.keys(schema.fieldsById).forEach(function (id) { var d = schema.fieldsById[id]; if (d.pct && s.f[id] && String(s.f[id].v).trim() === '?') s.f[id] = { v: '', st: 'empty' }; });       // then a "?" that was typed: the placeholder is gone (4.0), an older file opens with the box empty
    autoprio.apply(s);                                                                               // an older file with an empty decision gets the outcomes the facts already give
    s.sum = cleanSum(j.sum);
    s.pa = cleanPa(j.pa);
    s.focus = cleanPa(j.focus);
    legacyNotes(s, j);
    s.unplaced = (Array.isArray(j.unplaced) ? j.unplaced : []).map(cleanUnplaced).filter(Boolean).slice(0, 60);
    if (j.apptPurpose && typeof j.apptPurpose === 'object' && String(j.apptPurpose.text || '').trim()) { s.apptPurpose = { text: String(j.apptPurpose.text).trim().slice(0, 90), said: String(j.apptPurpose.said || '').slice(0, 200), at: String(j.apptPurpose.at || '') }; if (j.apptPurpose.date != null) s.apptPurpose.date = String(j.apptPurpose.date); }       // 5.9: why the next appointment is (heard, for the action points)
    var RV = (typeof FF !== 'undefined' && FF.review) || null;          // 6.2: the file's own change history, and the review it was started from (Start next review)
    s.history = RV ? RV.cleanHistory(j.history) : (Array.isArray(j.history) ? j.history.slice(-300) : []);
    if (movedLegacy.length && RV && RV.historyAdd) RV.historyAdd(s, movedLegacy, 'Fact Find ' + schema.version + ' (opened)');          // 6.5: told after the file's own history is read
    if (j.review && typeof j.review === 'object' && j.review.year) s.review = { year: +j.review.year || null, from: String(j.review.from || ''), started: String(j.review.started || ''), note: String(j.review.note || '') };
    s.claude = tallyFrom(j.claude);
    s.openai = speechFrom(j.openai);
    /* 6.8: the status lines, the row numbers, the What to change text, the quote cards from the earlier boxes, the meeting notes of an older file, the follow-up line */
    s.status = cleanStatus(j.status);
    rowRids(s);
    var hadCards = !!(j.l && Array.isArray(j.l.rq));
    if (!hadCards) [['bf_chg_what', 'bfchg'], ['chg_what', 'chgq']].forEach(function (m) { if (s.f[m[0]] && !s.f[m[0]].v && (s.l[m[1]] || []).length) { var t = chgText(s.l[m[1]]); if (t) s.f[m[0]] = { v: t, st: 'confirmed' }; } });
    cardsFromBoxes(s, !hadCards);
    cardsMirror(s);
    var dateMoved = mtgFromOld(s, j);
    /* 6.8.1 (freeze fix): an old Studio 'Client decisions (Overview ...)' line becomes status lines on the quote cards and leaves the boxes and the meeting notes (FF.review.moveOldDecisions; the Studio's Save does the same) */
    var oldDec = RV && RV.moveOldDecisions && Array.isArray(s.l.rq) ? RV.moveOldDecisions(s) : null;
    if (oldDec && oldDec.moved.length && RV.historyAdd) { var odSeen = {}, odName = { pa_actions: 'Action points for Sitamah', pr_life_cm: 'Personal risk comments' }; RV.historyAdd(s, oldDec.moved.filter(function (x) { var bx = /^mtg:/.test(x.box) ? 'Meeting notes action points' : (odName[x.box] || x.box); x.bx = bx; if (odSeen[bx]) return false; odSeen[bx] = 1; return true; }).map(function (x) { return { what: 'Old Client decisions line moved to the quote cards\u2019 status lines (' + x.bx + ')', old: x.line, new: '' }; }), 'Fact Find ' + schema.version + ' (opened)'); }
    if (dateMoved && RV && RV.historyAdd) RV.historyAdd(s, [dateMoved], 'Fact Find ' + schema.version + ' (opened)');
    followUpDone(s);
    tidyAmounts(s);
    tidyDates(s);
    return s;
  }
  /* Files saved when retirement annuities, pension funds and provident funds were one list ("ret"): each fund goes into the list of its own kind (a fund with no type is taken as a retirement annuity). */
  function splitRetirement(s, j) {
    var old = j.l && j.l.ret;
    if (!Array.isArray(old) || (j.l.ret_ra || j.l.ret_pp)) return;
    old.forEach(function (r) {
      var d = r && r.d || {}, k = /pension|provident/i.test(d.type || '') ? 'ret_pp' : 'ret_ra', n = {};
      schema.lists[k].cols.forEach(function (c) { n[c.k] = d[c.k] || ''; });
      if (Object.keys(n).some(function (x) { return n[x]; })) s.l[k].push({ d: n, st: r.st || 'confirmed' });
    });
  }
  /* Files saved before the BrightRock Fractured quotes had their own boxes: every FNA, Shortfall and Reduced quote the client was to get from BrightRock (the insurer box says BrightRock) moves to the BrightRock Fractured
     boxes; the rest are the Standard quotes and stay where they were. A file saved since (it holds the BrightRock boxes) is left as it is. */
  function brightRockLane(s, j) {
    if (j.f && 'bf_fna_req' in j.f) return;
    var isBR = function (v) { return /^\s*brightrock\s*$/i.test(String(v == null ? '' : v)); };
    [['fna_req', 'fna_type', 'fna_ins', 'bf_fna_req', 'bf_fna_type'], ['sf_req', 'sf_type', 'sf_ins', 'bf_sf_req', 'bf_sf_type']].forEach(function (m) {
      if (!isBR(s.f[m[2]].v) || !s.f[m[0]].v) return;
      s.f[m[3]] = s.f[m[0]]; s.f[m[4]] = s.f[m[1]];
      s.f[m[0]] = { v: '', st: 'empty' }; s.f[m[1]] = { v: '', st: 'empty' }; s.f[m[2]] = { v: '', st: 'empty' };
    });
    s.l.redq = s.l.redq.filter(function (r) {
      if (!isBR(r.d.ins)) return true;
      s.l.bfred.push({ d: { req: r.d.req, type: r.d.type, amt: r.d.amt }, st: r.st });
      return false;
    });
  }
  /* Files saved before a list had its Yes/No answer (has debts, has children, has investments, has retirement annuities, has a pension or provident fund): a list with rows in it was a Yes. */
  var LIST_GATES = [['has_debts', 'debts'], ['has_kids', 'kids'], ['has_inv', 'inv'], ['has_ra', 'ret_ra'], ['has_pp', 'ret_pp']];
  function listGates(s) {
    LIST_GATES.forEach(function (g) { if (s.f[g[0]] && s.f[g[0]].v === '' && s.l[g[1]].some(function (r) { return rowFilled(g[1], r); })) s.f[g[0]] = { v: 'Yes', st: 'confirmed' }; });
  }
  /* Files saved when every schedule box said "Requested from client in meeting": each box now says it in the words of its own area (Requested Personal Risk Covers in meeting, await client response, ...). */
  function scheduleWording(s) {
    Object.keys(schema.psClient).forEach(function (area) {
      var c = s.f['ps_' + area]; if (!c || (String(c.v).indexOf(schema.psClientOld) < 0 && String(c.v).indexOf(schema.psNoSend) < 0)) return;
      var seen = {};
      c.v = String(c.v).split(';').map(function (x) { x = x.trim(); return x === schema.psClientOld ? schema.psClient[area] : x === schema.psNoSend ? schema.psSaved : x; }).filter(function (x) { if (!x || seen[x]) return false; seen[x] = 1; return true; }).join('; ');      // "Client does not need to send through" is gone: it opens as Policy Schedules saved in Client File
    });
  }
  /* The referral boxes no longer have the choices that only said what is asked elsewhere on the page: "Client has own broker" is the short-term broker box (Other broker) and "Has updated will" is the will boxes. A file that holds
     one of them keeps the fact in its own box (when that box is empty) and the referral says Not interested, which is what the action points already did with it. */
  function referralFacts(s) {
    var put = function (id, v) { if (s.f[id] && s.f[id].v === '') s.f[id] = { v: v, st: 'confirmed' }; };
    if (s.f.ref_sti && s.f.ref_sti.v === 'Client has own broker') { put('sti', 'Yes'); put('sti_broker', 'Other broker'); s.f.ref_sti = { v: 'Not required', st: s.f.ref_sti.st }; }
    if (s.f.ref_will && s.f.ref_will.v === 'Has updated will') { put('will', 'Yes'); put('will_up', 'Yes'); s.f.ref_will = { v: 'Not required', st: s.f.ref_will.st }; }
  }
  /* Version 3.4: the one no of a priority area's decision is plain "Not a priority" (it was "Not a priority: client not interested"), and the Will and Short-term referral boxes say "Not required" where they said
     "Not interested". An older file opens with the new words in the same places, so the page colours, the quote boxes and the action points follow as before. */
  function priorityWording(s) {
    schema.panels.forEach(function (P) { if (P.dec && s.f[P.dec] && s.f[P.dec].v === schema.NOT_PRIORITY_OLD) s.f[P.dec] = { v: schema.NOT_PRIORITY, st: s.f[P.dec].st }; });
    ['ref_will', 'ref_sti'].forEach(function (id) { if (s.f[id] && s.f[id].v === 'Not interested') s.f[id] = { v: 'Not required', st: s.f[id].st }; });
    mustNotContact(s);
  }
  /* Version 3.5: the Short-term referral box no longer has "Must not contact client". A file that holds it opens with "Not required" (no referral, which is what the action points did with it), and the fact is kept in words:
     the sentence is added to the Short Term comments (after what is already there), so nobody loses a "do not contact" that was recorded. */
  var OLD_NO_CONTACT = 'Must not contact client', NO_CONTACT_NOTE = 'Marked "Must not contact client" in an earlier version of the form.';
  function mustNotContact(s) {
    var ref = s.f.ref_sti, cm = s.f.pr_st_cm;
    if (!ref || ref.v !== OLD_NO_CONTACT) return;
    s.f.ref_sti = { v: 'Not required', st: ref.st };
    if (cm && cm.v.indexOf(NO_CONTACT_NOTE) < 0) s.f.pr_st_cm = { v: cm.v.trim() === '' ? NO_CONTACT_NOTE : cm.v.replace(/\s+$/, '') + '\n' + NO_CONTACT_NOTE, st: cm.v.trim() === '' || cm.st === 'preset' ? 'confirmed' : cm.st };
  }
  /* "Broker on record" has the same four choices in every box but one. A file saved with the older medical aid, gap cover and short-term choices keeps the fact: "Privately paid, no broker" is None, "Privately paid,
     other broker" is Other broker, and, for the medical aid, gap cover and will boxes, "Cameron Maritz" is Other broker. Since 5.3 the short-term insurance box offers Cameron Maritz (and no longer Paul K), so its
     "Cameron Maritz" stays as it is; a "Paul K" an older file holds there is kept and shown (the box's `keepOld`), never cleared. */
  function brokerChoices(s) {
    var old = { 'Privately paid, no broker': 'None', 'Privately paid, other broker': 'Other broker', 'Cameron Maritz': 'Other broker' };
    ['ma_broker', 'gap_broker', 'will_broker', 'sti_broker'].forEach(function (id) { var c = s.f[id]; if (c && old.hasOwnProperty(c.v) && !(id === 'sti_broker' && c.v === 'Cameron Maritz')) c.v = old[c.v]; });
  }
  /* The rules that start a box off by itself (the Duties zeros, Broker on record: Other broker) also apply to a file that is opened, because it may have been saved before they existed: a Duties split that adds up to
     100% gets 0 in the empty boxes; every policy row that has something in it and no broker gets Other broker; and the broker box of Medical aid, Gap cover, Will and Short-term insurance gets it unless its answer closes it.
     Nothing that is there is changed, and a second opening changes nothing more. */
  function openDefaults(s) {
    settleDuties(s);
    Object.keys(schema.lists).forEach(function (key) {
      var defs = schema.lists[key].cols.filter(function (c) { return c.def != null; });
      if (!defs.length || !s.l[key]) return;
      s.l[key].forEach(function (r) {
        if (rowBlank(key, r)) return;                                                       // a row with nothing in it stays empty
        defs.forEach(function (c) { if (r.d[c.k] == null || String(r.d[c.k]).trim() === '') r.d[c.k] = c.def; });
      });
    });
    Object.keys(BROKER_OF).forEach(function (id) { if (s.f[id]) brokerDefault(s, id); });
    eduDefault(s); employerDefault(s);
    psSaved(s);
    (s.l.debts || []).forEach(function (r) { if (!rowBlank('debts', r)) { if (r.d.term) r.d.term = termValue(s, r.d.term); debtDefaults(r); } });      // a file saved with "20 years" opens with 240
  }
  /* The notes boxes of the old advisor pages (quotes, referrals, buy & sell) are now one notes box on the Client priorities page (the Risk calculation page keeps its own): what was written in them is kept there, each under its old heading. */
  var LEGACY_NOTES = [['n_q_risk', 'Personal risk quotes'], ['n_q_ret', 'Retirement & investment quotes'], ['n_ref', 'Referrals'], ['n_bs', 'Buy & Sell']];
  /* 6.5 (Paul 09/12 11:58): a Capital Legacy legacy protection plan is NEVER an existing personal risk policy. A row of the risk list that names one is moved, once, into the
     Estate protection (Capital Legacy) boxes (has_legacy, leg_prov, leg_no, leg_prem, leg_broker, n_legacy): an empty box is filled amber (verify); a box that already holds
     another value keeps it and turns amber, the row's value written beside it in the legacy notes (both values shown); the row leaves the list (so the risk spend total drops)
     and the move is told in the file's history. A second run finds nothing to move. Returns the entries it wrote ([] when nothing moved). */
  var LEGACY_ROW = /capital\s*legacy|legacy\s+protection(?:\s+plan)?|executor'?s?'?\s+fees?\s+cover/i;
  function isLegacyRow(r) {
    var d = (r && r.d) || {}, prov = String(d.prov || '').trim();
    if (LEGACY_ROW.test(prov)) return true;
    return (!prov || /^other$/i.test(prov)) && LEGACY_ROW.test(String(d.notes || ''));
  }
  function legacyFromRisk(s, from, quiet) {
    var rows = (s.l && s.l.risk) || [], moved = [], keep = [];
    rows.forEach(function (r) { (isLegacyRow(r) ? moved : keep).push(r); });
    if (!moved.length) return [];
    var notes = [], norm = function (v) { return String(v == null ? '' : v).toLowerCase().replace(/[^a-z0-9]/g, ''); };
    var put = function (id, v, label) {
      v = String(v == null ? '' : v).trim(); if (!v || !s.f[id]) return;
      var c = s.f[id];
      if (c.v === '' || c.st === 'preset' || c.st === 'empty') { s.f[id] = { v: v, st: 'verify' }; return; }
      if (norm(c.v) === norm(v)) return;
      s.f[id] = { v: c.v, st: 'verify' };
      notes.push(label + ' in the personal risk list: ' + v + ' (the box holds ' + c.v + ')');
    };
    var entries = [];
    moved.forEach(function (r) {
      var d = r.d || {}, pn = /\bPN\s*-?\s*(\d{4,})/i.exec(String(d.notes || '') + ' ' + String(d.prov || ''));
      put('has_legacy', 'Yes', 'Has a legacy protection plan');
      put('leg_prov', /capital\s*legacy/i.test(String(d.prov || '') + ' ' + String(d.notes || '')) ? 'Capital Legacy' : d.prov, 'Provider');
      if (pn) put('leg_no', 'PN' + pn[1], 'Plan number');
      put('leg_prem', d.spend, 'Monthly premium');
      if (d.broker) put('leg_broker', d.broker, 'Broker on record');
      if (String(d.notes || '').trim()) notes.push('From the personal risk list: ' + String(d.notes).trim());
      entries.push({ what: 'Moved the Capital Legacy plan from Existing personal risk policies to Estate protection (Capital Legacy)', old: [d.prov, d.spend && d.spend + ' p.m.', d.broker].filter(Boolean).join(', '), new: 'Estate protection (Capital Legacy) boxes' });
    });
    if (notes.length && s.f.n_legacy) {
      var cur = String(s.f.n_legacy.v || '').trim(), add = notes.filter(function (n) { return cur.indexOf(n) < 0; });
      if (add.length) s.f.n_legacy = { v: (cur ? cur + '\n' : '') + add.join('\n'), st: 'verify' };
    }
    s.l.risk = keep;
    if (s.f.has_risk && s.f.has_risk.v === 'Yes' && !keep.some(function (r) { return rowFilled('risk', r); })) s.f.has_risk = { v: 'Yes', st: 'verify' };          // the only row was the legacy plan: is there any personal risk cover at all? (amber, never changed)
    var RV = (typeof FF !== 'undefined' && FF.review) || null;
    if (quiet) return entries;
    if (RV && RV.historyAdd) RV.historyAdd(s, entries, from || 'Fact Find 6.5'); else s.history = (s.history || []).concat(entries.map(function (e) { e.when = new Date().toISOString(); e.from = from || 'Fact Find 6.5'; return e; }));
    return entries;
  }
  function legacyNotes(s, j) {
    var add = [];
    LEGACY_NOTES.forEach(function (n) { var c = j.f && j.f[n[0]], v = c && String(c.v == null ? '' : c.v).trim(); if (v) add.push(n[1] + ': ' + v); });
    if (add.length && s.f.n_prio && !String(s.f.n_prio.v).trim()) s.f.n_prio = { v: add.join('\n'), st: 'confirmed' };
  }
  /* The summaries on the Client priorities page, as Claude last wrote them: per area { lines: [short points], key (what the area held when it was written), at (when) }. */
  function cleanSum(x) {
    var out = {};
    if (!x || typeof x !== 'object') return out;
    Object.keys(schema.panelsById).forEach(function (id) {
      var e = x[id]; if (!e || !Array.isArray(e.lines)) return;
      var lines = e.lines.map(function (l) { return String(l == null ? '' : l).replace(/\s+/g, ' ').trim().slice(0, 200); }).filter(Boolean).slice(0, 10);
      if (lines.length) out[id] = { lines: lines, key: String(e.key || ''), at: String(e.at || '') };
    });
    return out;
  }
  function setSum(state, id, lines, key) {
    state.sum = state.sum || {};
    state.sum[id] = { lines: lines.slice(0, 10), key: String(key || ''), at: new Date().toISOString() };
  }

  /* Older drafts and files may hold amounts typed as plain numbers. Show them all as Rand with two decimals. */
  function tidyAmounts(s) {
    Object.keys(schema.fieldsById).forEach(function (id) { var d = schema.fieldsById[id]; if (d.money && s.f[id]) s.f[id].v = util.formatMoney(s.f[id].v); });
    Object.keys(schema.lists).forEach(function (k) {
      schema.lists[k].cols.forEach(function (c) { if (c.money) s.l[k].forEach(function (r) { r.d[c.k] = util.formatMoney(r.d[c.k]); }); });
    });
  }
  /* Dates are shown as day/month/year. Older drafts and files may hold them in another form (such as 2026-10-17): show them the same way. */
  function tidyDates(s) {
    var fix = function (v) { var p = util.parseDate(v); return p ? util.formatDate(p) : v; };
    Object.keys(schema.fieldsById).forEach(function (id) { var d = schema.fieldsById[id]; if (d.date && s.f[id]) s.f[id].v = fix(s.f[id].v); });
    Object.keys(schema.lists).forEach(function (k) {
      schema.lists[k].cols.forEach(function (c) { if (c.date) s.l[k].forEach(function (r) { r.d[c.k] = fix(r.d[c.k]); }); });
    });
  }
  /* Facts heard in the conversation that did not reach a box ("Heard but not placed"). They are kept with the Fact Find until the adviser deals with each one.
     item: { text, why?, sec?, field?, value? (a box and the value to put in it), list?, values? (a list and the row to add) } */
  function unplacedKey(it) { return String(it.text || '').toLowerCase().replace(/[^a-z0-9]+/g, '') + '|' + (it.field || it.list || ''); }
  /* The same fact in other words ("Has gout" / "Health: client also has gout"; "blood pressure 140 over 180" said twice): most of the words of the shorter one are in the other, in the same section. */
  var FACT_FILLER = { the: 1, a: 1, an: 1, of: 1, is: 1, was: 1, are: 1, has: 1, have: 1, had: 1, that: 1, and: 1, to: 1, for: 1, in: 1, on: 1, her: 1, his: 1, she: 1, he: 1, client: 1, says: 1, said: 1, also: 1, about: 1, with: 1, from: 1, it: 1, its: 1, mentioned: 1, health: 1, note: 1 };
  function factWords(t) { return String(t || '').toLowerCase().replace(/[^a-z0-9% ]+/g, ' ').split(/\s+/).filter(function (w) { return w && !FACT_FILLER[w]; }); }
  function sameFact(a, b) {
    if (a.sec && b.sec && a.sec !== b.sec) return false;
    if ((a.field || a.list || '') !== (b.field || b.list || '')) return false;
    var x = factWords(a.text), y = factWords(b.text), small = x.length <= y.length ? x : y, big = x.length <= y.length ? y : x;
    if (small.length < 1 || (small.length < 2 && big.length > 2)) return false;                 // one word is enough only when the other has hardly any more ("gout")
    var hit = small.filter(function (w) { return big.indexOf(w) >= 0; }).length;
    return hit / small.length >= 0.7;
  }
  function cleanUnplaced(it) {
    if (!it || typeof it !== 'object' || typeof it.text !== 'string' || it.text.trim().length < 3) return null;
    var o = { id: String(it.id || ''), text: it.text.trim().slice(0, 240) };
    if (typeof it.why === 'string' && it.why) o.why = it.why.slice(0, 240);
    if (typeof it.sec === 'string' && schema.sections.some(function (x) { return x.id === it.sec; })) o.sec = it.sec;
    if (typeof it.field === 'string' && schema.fieldsById[it.field] && typeof it.value === 'string') { o.field = it.field; o.value = it.value; }
    if (typeof it.list === 'string' && schema.lists[it.list] && it.values && typeof it.values === 'object') {
      o.list = it.list; o.values = {};
      Object.keys(it.values).forEach(function (k) { if (schema.lists[it.list].cols.some(function (c) { return c.k === k; })) o.values[k] = String(it.values[k]); });
    }
    if (!o.id) o.id = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    return o;
  }
  /* seen (optional): keys already dealt with this session, so a fact that was dismissed does not come back. -> the stored item, or null when it is a repeat. */
  function addUnplaced(state, item, seen) {
    var it = cleanUnplaced(item); if (!it) return null;
    var k = unplacedKey(it);
    if ((seen && seen[k]) || (state.unplaced || []).some(function (x) { return unplacedKey(x) === k || sameFact(x, it); })) return null;
    (state.unplaced = state.unplaced || []).push(it);
    return it;
  }
  /* A "heard but not placed" item the form now covers (3.8). The item was true when it was heard (only three of the five children were on the form) and nothing took it away when the form caught up, so it
     went on telling the action points that something was missing (a child still to be added). It is covered when (1) the box it names holds that very value now, or (2) it says some children are not on the form yet
     ("five children in total, only three on the form so far") and the Children list already has that many. Anything else is left for Claude to read against what the form holds (actions.js, on_the_form_now). */
  var COUNT_WORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
  function unplacedCovered(state, u) {
    if (!u) return false;
    if (u.field && u.value != null && state.f[u.field]) {
      var cur = String(state.f[u.field].v == null ? '' : state.f[u.field].v).trim().toLowerCase().replace(/\s+/g, ' '), want = String(u.value).trim().toLowerCase().replace(/\s+/g, ' ');
      if (cur && cur === want) return true;
    }
    var t = String(u.text || ''), m = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(?:children|kids|daughters|sons)\b/i.exec(t);
    if (m && /\b(?:only|so far|not yet|not all|still|remaining|missing|other|rest|more)\b/i.test(t)) {
      var n = /^\d+$/.test(m[1]) ? parseInt(m[1], 10) : COUNT_WORD[m[1].toLowerCase()];
      if (n && (state.l.kids || []).filter(function (r) { return rowFilled('kids', r); }).length >= n) return true;
    }
    return false;
  }
  /* Close every covered item (as closeUnplaced does, so none comes back this session). -> how many were closed. */
  function closeCovered(state, seen) {
    var n = 0;
    (state.unplaced || []).slice().forEach(function (u) { if (unplacedCovered(state, u) && closeUnplaced(state, u.id, seen)) n++; });
    return n;
  }
  function closeUnplaced(state, id, seen) {
    var list = state.unplaced || [], i = -1;
    list.forEach(function (x, n) { if (x.id === id) i = n; });
    if (i < 0) return null;
    var it = list.splice(i, 1)[0]; if (seen) seen[unplacedKey(it)] = 1;
    return it;
  }
  /* The worked-out figures (worked.js) are written beside the answers in the saved file, under "worked", on a copy of the state: the form's own state never holds them, and opening a file never reads them back. */
  var workedBuilder = null;
  function useWorked(fn) { workedBuilder = fn; }

  /* ---------- 6.8: the quote cards, their details, the meeting notes and the status lines (the Fact Find life cycle, Paul 19/12) ----------
     The cards (l.rq) are what Client priorities shows; the earlier boxes stay as their mirror (Q3): the first card of each kind and lane writes bf_fna_req / fna_req / fna_ins ..., every Reduced card a
     bfred / redq row, the first card of each business cover bs_ / cl_ / km_; the first standard card's details (l.qdet) write lc_* / pd_* / ips_* / dds_* (Q1). A file a skill changed through those boxes
     is brought back into the cards when it is opened (the boxes win for the first card). */
  var RQ = 'Request a quote', CARD_PRE = { br: 'bf_', std: '' };
  var BIZ_IDS = { bs: { req: 'bs_req', ins: 'bs_ins', kind: 'bs_qkind', pol: 'bs_pol' }, cl: { req: 'cl_req', ins: 'cl_ins', kind: 'cl_qkind', pol: 'cl_pol' }, km: { req: 'km_req', ins: 'km_ins', kind: 'km_qkind', pol: 'km_pol' } };
  var MULTI_INS = { fna: 'fna_ins', sf: 'sf_ins', lfl: 'lfl_ins' };
  function newRid() { return 'r' + Math.random().toString(36).slice(2, 8); }
  function fv(state, id) { var c = state.f[id]; return c ? String(c.v == null ? '' : c.v).trim() : ''; }
  function fput(state, id, v) { var c = state.f[id]; if (!c) return; v = v == null ? '' : String(v); if (c.v === v) return; state.f[id] = { v: v, st: v === '' ? 'empty' : 'confirmed' }; }
  function laneOfIns(ins) { return ins === schema.BR_FRACT ? 'br' : 'std'; }
  function cards(state, kind, lane) { return (state.l.rq || []).filter(function (r) { return (!kind || r.d.kind === kind) && (!lane || r.d.lane === lane); }); }
  function cardByKey(state, key) { return (state.l.rq || []).filter(function (r) { return r.d.key === key; })[0] || null; }
  /* The card's key: its area, then the box family it mirrors (bf_fna, fna, bfred, redq, bs ...); a second card of the same family, and every Reduced card, adds its own number. Set once, never changed. */
  function cardBase(kind, lane) { if (lane === 'biz') return 'biz.' + kind; if (kind === 'red') return 'life.' + (lane === 'br' ? 'bfred' : 'redq'); return 'life.' + CARD_PRE[lane] + kind; }
  function makeKey(state, kind, lane, rid) { var base = cardBase(kind, lane); return kind === 'red' || cardByKey(state, base) ? base + '.' + rid : base; }
  /* A new card: kind (fna / sf / lfl / red / chg, or bs / cl / km for Business), the insurer (its lane follows: BrightRock Fractured or standard), data for its other boxes. */
  /* Paul 19/12 20:07: a shortfall quote is asked for only when group risk is in place (has_group = Yes); a card already in a file is never taken away. */
  function groupInPlace(state) { return fv(state, 'has_group') === 'Yes'; }
  function addCard(state, kind, data, st) {
    if (kind === 'sf' && !groupInPlace(state)) return null;
    data = data || {}; var biz = !!BIZ_IDS[kind], lane = biz ? 'biz' : laneOfIns(data.ins || ''), rid = data.rid || newRid();
    var d = { key: data.key || makeKey(state, kind, lane, rid), rid: rid, kind: kind, lane: lane, ins: data.ins || '', pol: data.pol || '', type: data.type || (biz ? '' : autoprio.typeStartValue(state)), size: data.size || '', amt: data.amt || '', what: data.what || '' };
    var r = { d: d, st: st || 'confirmed' }; state.l.rq.push(r);
    cardsMirror(state); autoprio.apply(state);
    return r;
  }
  function delCard(state, key) {
    var i = (state.l.rq || []).findIndex(function (r) { return r.d.key === key; }); if (i < 0) return false;
    state.l.rq.splice(i, 1);
    state.l.qdet = (state.l.qdet || []).filter(function (r) { return r.d.key !== key; });
    cardsMirror(state); autoprio.apply(state);
    return true;
  }
  /* A card's box changed: the insurer moves it between the BrightRock Fractured and the standard lane (its key stays). */
  function setCard(state, key, k, v, st) {
    var r = cardByKey(state, key); if (!r) return false;
    r.d[k] = v == null ? '' : String(v); r.st = st || 'confirmed';
    var was = { lane: r.d.lane, kind: r.d.kind };
    if (k === 'ins' && r.d.lane !== 'biz') r.d.lane = laneOfIns(r.d.ins);
    if ((r.d.lane !== was.lane || k === 'kind') && !(state.status && state.status[key] && state.status[key].length)) {          // a card with no status lines yet takes the key of its new lane or cover
      var nk = makeKey(state, r.d.kind, r.d.lane, r.d.rid);
      if (nk !== key) { (state.l.qdet || []).forEach(function (q) { if (q.d.key === key) q.d.key = nk; }); r.d.key = nk; }
    }
    cardsMirror(state);
    return true;
  }
  function qdetRow(state, key, make) {
    var r = (state.l.qdet || []).filter(function (x) { return x.d.key === key; })[0];
    if (!r && make) { var d = { key: key }; schema.QDET_COLS.forEach(function (c) { d[c.k] = ''; }); r = { d: d, st: 'confirmed' }; state.l.qdet.push(r); }          // retest 3: a new card's details start empty
    return r || null;
  }
  function setQdet(state, key, k, v, st) { var r = qdetRow(state, key, true); r.d[k] = v == null ? '' : String(v); r.st = st || 'confirmed'; cardsMirror(state); return r; }
  /* The first standard card in the order of the page (FNA, Shortfall, Like-for-like, Reduced, Benefit change): its details are the earlier lc_* / pd_* / ips_* / dds_* boxes. */
  function firstStd(state) { for (var i = 0; i < schema.CARD_ORDER.length; i++) { var c = cards(state, schema.CARD_ORDER[i], 'std')[0]; if (c) return c; } return null; }
  /* The box of the earlier form that a card's box stands for (only the first card of its kind and lane has one): voice asks and fills by these ids, so the card's box carries the id on the screen. */
  function mirrorId(state, key, k) {
    var r = cardByKey(state, key); if (!r) return null;
    var d = r.d, lane = d.lane;
    if (lane === 'biz') { var b = BIZ_IDS[d.kind], first = cards(state, d.kind, 'biz')[0] === r; return b && first ? ({ ins: b.ins, type: b.kind, pol: b.pol })[k] || null : null; }
    if (d.kind === 'red' || cards(state, d.kind, lane)[0] !== r) return null;
    var pre = CARD_PRE[lane];
    if (k === 'type' || k === 'pol') return pre + d.kind + '_' + k;
    if (k === 'what' && d.kind === 'chg') return pre + 'chg_what';
    if (k === 'ins' && lane === 'std') return d.kind === 'chg' ? 'chg_ins' : MULTI_INS[d.kind] || null;
    return null;
  }
  /* A reduced quote card is a row of Reduced quotes (redq / bfred) in the earlier form: voice asks by that row's cells. */
  function mirrorCell(state, key, k) {
    var r = cardByKey(state, key); if (!r || r.d.kind !== 'red' || ['type', 'size', 'amt', 'pol', 'ins'].indexOf(k) < 0) return null;
    var list = r.d.lane === 'br' ? 'bfred' : 'redq', i = (state.l[list] || []).map(function (x) { return x.d.rid; }).indexOf(r.d.rid);
    return i >= 0 && schema.lists[list].cols.some(function (c) { return c.k === k; }) ? list + ':' + i + ':' + k : null;
  }
  function cardsMirror(state) {
    if (!state.l.rq) return;
    ['br', 'std'].forEach(function (lane) {
      var pre = CARD_PRE[lane];
      ['fna', 'sf', 'lfl', 'chg'].forEach(function (kind) {
        var all = cards(state, kind, lane), c = all[0], req = pre + kind + '_req';
        if (!state.f[req]) return;
        if (c) {
          fput(state, req, RQ); fput(state, pre + kind + '_type', c.d.type); fput(state, pre + kind + '_pol', c.d.pol);
          if (lane === 'std' && MULTI_INS[kind]) fput(state, MULTI_INS[kind], all.map(function (x) { return x.d.ins; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }).join('; '));
          if (lane === 'std' && kind === 'chg') fput(state, 'chg_ins', c.d.ins);
          if (kind === 'chg') fput(state, pre + 'chg_what', c.d.what);
        } else if (fv(state, req) === RQ) {
          fput(state, req, ''); [pre + kind + '_type', pre + kind + '_pol'].concat(lane === 'std' && MULTI_INS[kind] ? [MULTI_INS[kind]] : []).concat(kind === 'chg' ? [pre + 'chg_what'].concat(lane === 'std' ? ['chg_ins'] : []) : []).forEach(function (id) { fput(state, id, ''); });
        }
      });
      var key = lane === 'br' ? 'bfred' : 'redq', reds = cards(state, 'red', lane), rows = state.l[key] || [], keep = [];
      rows.forEach(function (r) { if (r.d.rid ? reds.some(function (c) { return c.d.rid === r.d.rid; }) : r.d.req !== RQ) keep.push(r); });
      state.l[key] = reds.map(function (c) {
        var old = keep.filter(function (r) { return r.d.rid === c.d.rid; })[0], d = old ? old.d : {};
        schema.lists[key].cols.forEach(function (col) { if (!(col.k in d)) d[col.k] = ''; });
        d.req = RQ; d.type = c.d.type; d.size = c.d.size; d.amt = c.d.amt; d.pol = c.d.pol; d.rid = c.d.rid; if ('ins' in d) d.ins = c.d.ins;
        return { d: d, st: old ? old.st : c.st };
      }).concat(keep.filter(function (r) { return !r.d.rid; }));
    });
    schema.BIZ_ORDER.forEach(function (kind) {
      var ids = BIZ_IDS[kind], c = cards(state, kind, 'biz')[0];
      if (c) { fput(state, ids.req, RQ); fput(state, ids.ins, c.d.ins); fput(state, ids.kind, c.d.type); fput(state, ids.pol, c.d.pol); }
      else if (fv(state, ids.req) === RQ) { fput(state, ids.req, ''); [ids.ins, ids.kind, ids.pol].forEach(function (id) { fput(state, id, ''); }); }
    });
    var s1 = firstStd(state), q = s1 && qdetRow(state, s1.d.key);
    if (q) schema.QDET_COLS.forEach(function (col) { var c = state.f[col.k]; if (c && c.v !== q.d[col.k]) state.f[col.k] = { v: q.d[col.k] || '', st: q.d[col.k] ? 'confirmed' : 'empty' }; });
  }
  /* Bring the earlier boxes into the cards: every card of an older file (made from its boxes and rows), and, in a file that already has cards, what a skill wrote into the boxes since (the boxes win
     for the first card; 'Not required' takes that kind's cards away). */
  function splitIns(v) { return String(v || '').split(';').map(function (x) { return x.trim(); }).filter(Boolean); }
  function cardsFromBoxes(state, fresh) {
    if (!state.l.rq) state.l.rq = [];
    if (!state.l.qdet) state.l.qdet = [];
    ['br', 'std'].forEach(function (lane) {
      var pre = CARD_PRE[lane];
      ['fna', 'sf', 'lfl', 'chg'].forEach(function (kind) {
        var req = fv(state, pre + kind + '_req'), have = cards(state, kind, lane);
        if (req === 'Not required' || req === 'No FNA done' || (!fresh && !req)) { have.forEach(function (c) { delCardRaw(state, c.d.key); }); return; }          // a box cleared (a skill, an older page) takes the cards away too
        if (req !== RQ) return;
        var base = { type: fv(state, pre + kind + '_type'), pol: fv(state, pre + kind + '_pol'), what: kind === 'chg' ? fv(state, pre + 'chg_what') : '' };
        var ins = lane === 'br' ? [schema.BR_FRACT] : MULTI_INS[kind] ? splitIns(fv(state, MULTI_INS[kind])) : [fv(state, 'chg_ins')].filter(Boolean);
        if (lane === 'std' && !ins.length) ins = [''];
        if (!have.length && kind === 'sf' && !fresh && !groupInPlace(state)) { fput(state, pre + kind + '_req', ''); return; }          // Paul 19/12 20:07: no new shortfall card (voice, a skill) unless group risk is Yes; the request box is cleared
        if (!have.length) { ins.forEach(function (x, i) { pushCard(state, kind, lane, Object.assign({}, i ? { type: base.type } : base, { ins: x })); }); return; }
        var c = have[0];
        ['type', 'pol', 'what'].forEach(function (k) { if (base[k] && base[k] !== c.d[k]) c.d[k] = base[k]; });
        if (lane === 'std' && kind === 'chg' && ins[0] && ins[0] !== c.d.ins) c.d.ins = ins[0];
        if (lane === 'std' && MULTI_INS[kind]) ins.forEach(function (x) {
          if (!x || have.some(function (h) { return h.d.ins === x; })) return;
          var blank = have.filter(function (h) { return !h.d.ins; })[0];                       // a card made before its insurer was said takes the first insurer named
          if (blank) blank.d.ins = x; else have.push(pushCard(state, kind, lane, { ins: x, type: base.type }));
        });
      });
      var key = lane === 'br' ? 'bfred' : 'redq';
      (state.l[key] || []).forEach(function (r) {
        if (r.d.req !== RQ) return;
        var c = r.d.rid && cards(state, 'red', lane).filter(function (x) { return x.d.rid === r.d.rid; })[0];
        if (!c) { c = pushCard(state, 'red', lane, { ins: lane === 'br' ? schema.BR_FRACT : (r.d.ins || ''), type: r.d.type, size: r.d.size, amt: r.d.amt, pol: r.d.pol, rid: r.d.rid || newRid() }); r.d.rid = c.d.rid; return; }
        ['type', 'size', 'amt', 'pol'].concat(lane === 'std' ? ['ins'] : []).forEach(function (k) { if (r.d[k] && r.d[k] !== c.d[k]) c.d[k] = r.d[k]; });
      });
    });
    schema.BIZ_ORDER.forEach(function (kind) {
      var ids = BIZ_IDS[kind], req = fv(state, ids.req), have = cards(state, kind, 'biz');
      if (req === 'Not required' || (!fresh && !req)) { have.forEach(function (c) { delCardRaw(state, c.d.key); }); return; }
      if (req !== RQ) return;
      var base = { ins: fv(state, ids.ins), type: fv(state, ids.kind), pol: fv(state, ids.pol) };
      if (!have.length) { pushCard(state, kind, 'biz', base); return; }
      ['ins', 'type', 'pol'].forEach(function (k) { if (base[k] && base[k] !== have[0].d[k]) have[0].d[k] = base[k]; });
    });
    var s1 = firstStd(state);
    if (s1) {
      var q = qdetRow(state, s1.d.key, false), boxes = schema.QDET_COLS.some(function (col) { var c = state.f[col.k]; return c && c.st !== 'preset' && c.st !== 'empty'; });
      if (!q && (fresh || boxes)) q = qdetRow(state, s1.d.key, true);
      if (q) schema.QDET_COLS.forEach(function (col) { var c = state.f[col.k]; if (c && c.st !== 'preset' && c.v !== '' && !(col.money && !util.num(c.v)) && c.v !== q.d[col.k]) q.d[col.k] = c.v; });          // a default (preset) or R0 is never carried into a card
    }
  }
  function pushCard(state, kind, lane, data) {
    var rid = data.rid || newRid();
    var d = { key: makeKey(state, kind, lane, rid), rid: rid, kind: kind, lane: lane, ins: data.ins || '', pol: data.pol || '', type: data.type || '', size: data.size || '', amt: data.amt || '', what: data.what || '' };
    var r = { d: d, st: 'confirmed' }; state.l.rq.push(r); return r;
  }
  function delCardRaw(state, key) { state.l.rq = state.l.rq.filter(function (r) { return r.d.key !== key; }); state.l.qdet = state.l.qdet.filter(function (r) { return r.d.key !== key; }); }
  /* The earlier What to change list (6.7) as four lines of text, once (6.8 D5). */
  function chgText(rows) {
    return (rows || []).map(function (r) { var d = r.d || {}; return [d.ben, d.chg, d.amt ? util.formatMoney(d.amt) : ''].filter(Boolean).join(' ') + (d.note ? ' (' + d.note + ')' : ''); }).filter(function (x) { return x.trim(); }).join('\n');
  }
  /* A row of the RA and investment quote lists has its own number (its status lines are keyed by it). */
  function rowRids(state) { ['raq', 'invq'].forEach(function (k) { (state.l[k] || []).forEach(function (r) { if (!r.d.rid) r.d.rid = newRid(); }); }); }

  /* ---------- the meeting notes (l.mtg) and Meeting info ---------- */
  var NOT_HELD = /^(did not meet|cancelled|rescheduled)/i;
  function mtgHeld(r) { return !!(r && r.d && util.parseDate(r.d.date) && !NOT_HELD.test(String(r.d.gist || '').trim())); }
  function ymdOf(s) { var p = util.parseDate(s); return p ? p.y * 10000 + p.m * 100 + p.d : 0; }
  /* The meetings held, newest first: the stamps of Meeting info. */
  /* D4 (6.8): the short line of what is in place now for Personal risk (about six items), on the screen and in the PDF. */
  function nowInPlace(state) {
    var out = [], risk = state.l.risk.filter(function (r) { return rowFilled('risk', r); }), spend = risk.reduce(function (a, r) { return a + util.num(r.d.spend); }, 0);
    out.push(state.f.has_risk.v === 'No' ? 'No personal risk cover' : risk.length ? risk.length + ' personal risk ' + (risk.length === 1 ? 'policy' : 'policies') + (spend ? ' (' + util.money(spend) + ' p.m.)' : '') : 'Personal risk cover: not recorded');
    out.push('Group risk: ' + (state.f.has_group.v || 'not asked'));
    var bal = state.l.debts.reduce(function (a, r) { return a + util.num(r.d.bal); }, 0); if (bal) out.push('Debts ' + util.money(bal));
    var inst = state.l.debts.reduce(function (a, r) { return a + util.num(r.d.inst); }, 0); if (inst) out.push('Repayments ' + util.money(inst) + ' p.m.');
    var cc = state.l.kids.reduce(function (a, r) { return a + util.num(r.d.cost); }, 0); if (cc) out.push('Childcare ' + util.money(cc) + ' p.m.');
    if (hasBrightRock(state)) out.push('BrightRock policy in force');
    return out.slice(0, 6);
  }
  /* The meetings of the year, newest first (the order of Meeting notes); mtgPa: a meeting's action points (the latest meeting's fall back on pa_actions, the box a skill or an older file wrote). */
  function mtgOrder(state) { var rows = state.l.mtg || []; return rows.map(function (r, i) { return i; }).sort(function (a, b) { return ymdOf(rows[b].d.date) - ymdOf(rows[a].d.date) || b - a; }); }
  function mtgPa(state, i) {
    var order = mtgOrder(state), rows = state.l.mtg || [];
    if (i == null || !rows[i]) i = order.length ? order[0] : null;
    if (i == null) return fv(state, 'pa_actions') ? { i: null, date: '', text: fv(state, 'pa_actions'), state: '', latest: true } : null;
    var d = rows[i].d, latest = i === order[0], text = String(d.pa || '').trim();
    if (!text && latest) text = fv(state, 'pa_actions');
    return { i: i, date: d.date || '', text: text, state: String(d.pa_state || '').trim(), latest: latest };
  }
  function stamps(state) { return (state.l.mtg || []).filter(mtgHeld).slice().sort(function (a, b) { return ymdOf(b.d.date) - ymdOf(a.d.date); }); }
  /* The follow-up meeting is over once its notes are in: a meeting entry on the follow-up date clears the line. */
  function followUpDone(state) {
    var fu = ymdOf(fv(state, 'next_appt')); if (!fu) return false;
    if (!(state.l.mtg || []).some(function (r) { return ymdOf(r.d.date) === fu; })) return false;
    ['next_appt', 'next_time', 'fu_meet'].forEach(function (id) { fput(state, id, ''); });
    return true;
  }
  /* The follow-up date has passed and no notes are in yet: 'No notes yet for the dd/mm meeting'. */
  function followUpLate(state, now) {
    var p = util.parseDate(fv(state, 'next_appt')); if (!p) return '';
    var t = now || (function () { var d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }; })();
    if (p.y * 10000 + p.m * 100 + p.d >= t.y * 10000 + t.m * 100 + t.d) return '';
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    return 'No notes yet for the ' + two(p.d) + '/' + two(p.m) + ' meeting';
  }
  /* An older file (before 6.8): its Meetings held and Previous appointments become meeting entries; a file with neither, the meeting on its Date completed. The latest entry holds the action points.
     Date then means the FIRST meeting (Q4): the earliest entry's date, with one history note when it moves. Nothing is deleted (the earlier lists stay in the file). */
  function mtgFromOld(state, j) {
    if (j && j.l && Array.isArray(j.l.mtg)) return null;
    var out = [], src = 'Fact Find (earlier form)';
    (state.l.meetings || []).forEach(function (r) { var d = r.d || {}; if (!d.date) return; out.push({ date: d.date, time: '', type: d.type || '', length: '', kind: '', source: src, gist: d.covered || '', notes: d.who ? 'Others on the call: ' + d.who : '', pa: '', pa_state: '' }); });
    if (!out.length && fv(state, 'date') && state.f.date.st !== 'preset') out.push({ date: fv(state, 'date'), time: '', type: fv(state, 'meet'), length: '', kind: '', source: src, gist: '', notes: fv(state, 'on_call') ? 'Others on the call: ' + fv(state, 'on_call') : '', pa: '', pa_state: '' });
    (state.l.appts || []).forEach(function (r) { var d = r.d || {}; if (!d.date) return; out.push({ date: d.date, time: d.time || '', type: '', length: '', kind: 'Follow-up meeting', source: src, gist: d.outcome && d.outcome !== 'Completed' ? d.outcome : '', notes: '', pa: '', pa_state: '' }); });
    out.sort(function (a, b) { return ymdOf(a.date) - ymdOf(b.date); });
    var held = out.filter(function (e) { return !NOT_HELD.test(e.gist); });
    if (held.length && fv(state, 'pa_actions')) held[held.length - 1].pa = fv(state, 'pa_actions');
    state.l.mtg = out.map(function (d) { return { d: d, st: 'confirmed' }; });
    var first = held[0], was = fv(state, 'date');
    if (first && ymdOf(first.date) && ymdOf(first.date) !== ymdOf(was)) { state.f.date = { v: util.formatDate(util.parseDate(first.date)), st: 'confirmed' }; return { what: 'First meeting completed set to the earliest meeting', old: was, new: state.f.date.v }; }
    return null;
  }
  /* ---------- the status lines (D10): what came of each quote and area, written by the summary skills and the Studio's Save, never typed ---------- */
  var STEPS = ['Requested', 'Received', 'Agreed', 'Agreed to revise', 'Not taken', 'Not needed', 'Signed', 'Referred', 'In progress', 'Accepted', 'Presented', 'Cancelling', 'Issued'];
  function cleanStatus(x) {
    var o = {}; if (!x || typeof x !== 'object' || Array.isArray(x)) return o;
    Object.keys(x).forEach(function (k) {
      if (!/^[a-z]+\.[A-Za-z0-9_.]+$/.test(k) || !Array.isArray(x[k])) return;
      var a = x[k].filter(function (e) { return e && typeof e === 'object' && String(e.step || e.text || '').trim(); }).map(function (e) { return { step: String(e.step || '').trim(), date: String(e.date || '').trim(), text: String(e.text || '').trim(), by: String(e.by || '').trim() }; });
      if (a.length) o[k] = a.slice(-12);
    });
    return o;
  }
  /* The lines shown for a card or an area: the latest four, oldest first. */
  function statusLines(state, key) { var a = (state.status && state.status[key]) || []; return a.slice(-4); }
  /* One step written (a skill through the file; the Studio's Save): the same step on the same date is not written twice. */
  function addStatus(state, key, step, date, text, by) {
    state.status = state.status || {}; var a = state.status[key] = state.status[key] || [];
    var e = { step: String(step || '').trim(), date: String(date || '').trim(), text: String(text || '').trim(), by: String(by || '').trim() };
    var last = a[a.length - 1]; if (last && last.step === e.step && last.date === e.date && last.text === e.text) return false;
    a.push(e); state.status[key] = a.slice(-12); return true;
  }

  function toJSON(state) {
    state.modified = new Date().toISOString();
    var out = state, w = null;
    if (workedBuilder) { try { w = workedBuilder(state); } catch (e) { w = null; } }
    if (w) { out = Object.assign({}, state); out.worked = w; }
    return JSON.stringify(out, null, 2);
  }

  /* A policy schedule request is not an answer to count when the Yes/No above it says there is nothing to ask for. */
  var PS_GATE = { ps_risk: [['has_risk', 'No']], ps_grp: [['has_group', 'No']], ps_ra: [['has_ra', 'No']], ps_pp: [['has_pp', 'No']], ps_inv: [['has_inv', 'No']] };      // every Yes/No listed says No
  /* A row is empty when every box is empty or holds only the value a new row starts with (the default Broker on record). */
  function cellBlank(key, k, v) {
    v = v == null ? '' : String(v).trim();
    if (v === '') return true;
    var L = schema.lists[key], col = L && L.cols.filter(function (c) { return c.k === k; })[0];
    return !!(col && col.def != null && v === col.def);
  }
  function rowBlank(key, r) { return Object.keys(r.d || {}).every(function (k) { return cellBlank(key, k, r.d[k]); }); }
  function rowFilled(key, r) { return !rowBlank(key, r); }
  /* Progress for a section: how many answers are filled out of those that count. A row of a list counts when something is in it; a list that is on show and empty is one answer still to give; the seven duties boxes
     are one answer (they add up to 100%). */
  /* The boxes and rows behind the Progress numbers, in the order of the pages (4.1): "to verify" (amber) and "not asked" (empty), exactly the ones counts() counts. Each is { n (its place in the order), sec, id } for a box,
     { n, sec, list, i } for a row (i -1: the list needs a first row). The Progress card walks through them one by one; Verify All confirms the "to verify" ones. */
  function pending(state, kind) {
    if (kind === 'verify') return verifyList(state);
    var ctx = ctxFor(state), out = [], n = 0;
    schema.sections.forEach(function (sec) {
      if (sec.adv || !calc.showIf(sec.cond, ctx)) return;                                                // the advisor pages are not in the Progress numbers
      sec.blocks.forEach(function (b) {
        if (!calc.showIf(b.cond, ctx)) return;
        (b.fields || []).forEach(function (f) {
          if (f.calc || f.opt || f.preset || !calc.showIf(f.cond, ctx)) return;
          var g = PS_GATE[f.id], c = state.f[f.id];
          if (g && g.every(function (x) { return ctx.v(x[0]).trim() === x[1]; })) return;
          if (calc.DUTY_IDS.indexOf(f.id) >= 0) {
            n++;
            if (kind === 'verify' ? c.st === 'verify' : (f.id === calc.DUTY_IDS[0] && Math.abs(calc.DUTY_IDS.reduce(function (a, id) { return a + ctx.n(id); }, 0) - 100) >= 0.001)) out.push({ n: n, sec: sec.id, id: f.id });
            return;
          }
          n++;
          if (kind === 'verify' ? c.st === 'verify' : c.v === '') out.push({ n: n, sec: sec.id, id: f.id });
        });
        if (b.list) {
          var rows = state.l[b.list];
          rows.forEach(function (r, i) { n++; if (kind === 'verify' ? r.st === 'verify' : !rowFilled(b.list, r)) out.push({ n: n, sec: sec.id, list: b.list, i: i }); });
          if (!rows.length && schema.lists[b.list].need) { n++; if (kind === 'empty') out.push({ n: n, sec: sec.id, list: b.list, i: -1 }); }
        }
      });
    });
    return out;
  }
  /* "To verify" (4.1, widened): EVERY box and row that is amber (status verify) on EVERY page, in the order of the pages: the advisor pages (priorities, the BrightRock calculation, Admin) too, and the optional boxes and the boxes
     with a starting value (Broker on record) that the "not asked" count leaves out. A box that holds nothing, a calculated box and the client's online profile (looked up on the internet, it can be someone else: verified by hand) are
     not in it. The Progress number, the button, and Verify All all use this one list. */
  var NEVER_VERIFIED_ALL = { profile: 1 };
  /* Fact Find 5.5: only a box or row that is SHOWN is counted (a page, block or box hidden by a rule is not drawn, so it has no pill to confirm and the walk could not land on it: a client with 30 "to verify" and every pill green).
     A hidden box that is amber stays as it is, untouched by Verify All, and counts again when it is shown. */
  function verifyList(state) {
    var out = [], n = 0, ctx = ctxFor(state);
    schema.sections.forEach(function (sec) {
      var sOn = calc.showIf(sec.cond, ctx);
      sec.blocks.forEach(function (b) {
        var bOn = sOn && calc.showIf(b.cond, ctx);
        (b.fields || []).forEach(function (f) {
          if (f.calc || NEVER_VERIFIED_ALL[f.id]) return;
          var c = state.f[f.id]; n++;
          if (bOn && c && c.st === 'verify' && String(c.v).trim() !== '' && calc.showIf(f.cond, ctx)) out.push({ n: n, sec: sec.id, id: f.id });
        });
        if (b.list) (state.l[b.list] || []).forEach(function (r, i) { n++; if (bOn && r.st === 'verify') out.push({ n: n, sec: sec.id, list: b.list, i: i }); });
      });
    });
    return out;
  }
  /* How many are waiting on each page (5.5): the page buttons show it, so the Progress number can be followed to the pages that hold it. */
  function verifyBySection(state) {
    var by = {}; verifyList(state).forEach(function (it) { by[it.sec] = (by[it.sec] || 0) + 1; });
    return by;
  }
  /* The next appointment has passed and the adviser says what happened (4.1): it goes to the Previous appointments (date, time, what happened) and the next appointment's date, day and time are open again. */
  function recordAppt(state, outcome) {
    var date = String(state.f.next_appt && state.f.next_appt.v || '').trim(); if (!date) return null;
    var row = addRow(state, 'appts', { date: date, time: String(state.f.next_appt && state.f.next_time && state.f.next_time.v || ''), outcome: outcome });
    setField(state, 'next_appt', ''); setField(state, 'next_time', '');
    delete state.apptPurpose;                                                        // 5.9: the purpose was that appointment's
    return row;
  }
  function counts(state, sec) {
    var ctx = ctxFor(state), tot = 0, fill = 0, ver = 0;
    if (!calc.showIf(sec.cond, ctx)) return { tot: 0, fill: 0, ver: 0 };
    sec.blocks.forEach(function (b) {
      if (!calc.showIf(b.cond, ctx)) return;
      (b.fields || []).forEach(function (f) {
        if (f.calc || f.opt || f.preset || !calc.showIf(f.cond, ctx)) return;
        var g = PS_GATE[f.id], c = state.f[f.id];
        if (g && g.every(function (x) { return ctx.v(x[0]).trim() === x[1]; })) return;
        if (calc.DUTY_IDS.indexOf(f.id) >= 0) {
          if (f.id === calc.DUTY_IDS[0]) { tot++; if (Math.abs(calc.DUTY_IDS.reduce(function (a, id) { return a + ctx.n(id); }, 0) - 100) < 0.001) fill++; }
          if (c.st === 'verify') ver++;
          return;
        }
        tot++; if (c.v !== '') fill++; if (c.st === 'verify') ver++;
      });
      if (b.list) {
        var rows = state.l[b.list];
        rows.forEach(function (r) { tot++; if (rowFilled(b.list, r)) fill++; if (r.st === 'verify') ver++; });
        if (!rows.length && schema.lists[b.list].need) tot++;
      }
    });
    return { tot: tot, fill: fill, ver: ver };
  }

  return { spouseWho: spouseWho, spouseFill: spouseFill, legacyFromRisk: legacyFromRisk, isLegacyRow: isLegacyRow, genderFromId: genderFromId, pending: pending, verifyBySection: verifyBySection, recordAppt: recordAppt, meetingsFollow: meetingsFollow, brFollow: brFollow, hasBrightRock: hasBrightRock, NO_CONTACT_NOTE: NO_CONTACT_NOTE, termValue: termValue, useWorked: useWorked, isPropertyDebt: isPropertyDebt, debtDefaults: debtDefaults, rowBlank: rowBlank, rowFilled: rowFilled, debtSplit: debtSplit, setProtect: setProtect, setProtectAll: setProtectAll, setPa: setPa, setFocus: setFocus, blankPa: blankPa, cleanPa: cleanPa, setSum: setSum, cleanSum: cleanSum, addUnplaced: addUnplaced, closeUnplaced: closeUnplaced, unplacedCovered: unplacedCovered, closeCovered: closeCovered, unplacedKey: unplacedKey, addCard: addCard, groupInPlace: groupInPlace, delCard: delCard, setCard: setCard, mirrorId: mirrorId, mirrorCell: mirrorCell, cards: cards, cardByKey: cardByKey, qdetRow: qdetRow, setQdet: setQdet, firstStd: firstStd, cardsMirror: cardsMirror, cardsFromBoxes: cardsFromBoxes, chgText: chgText, stamps: stamps, mtgOrder: mtgOrder, mtgPa: mtgPa, mtgHeld: mtgHeld, followUpDone: followUpDone, followUpLate: followUpLate, mtgFromOld: mtgFromOld, statusLines: statusLines, nowInPlace: nowInPlace, addStatus: addStatus, cleanStatus: cleanStatus, STEPS: STEPS, blank: blank, blankTally: blankTally, blankSpeech: blankSpeech, ctxFor: ctxFor, setField: setField, addRow: addRow, delRow: delRow, setCell: setCell, accept: accept, clientName: clientName, idClash: idClash, idKey: idKey, fatherSurname: fatherSurname, baseFileName: baseFileName, pdfFileName: pdfFileName, fromJSON: fromJSON, toJSON: toJSON, counts: counts };
});
