/* Fact Find 6.2 and Client Overview Studio 3.6 (Paul, 3 December 2026, 13:04 to 13:22): one pair of files per review.
   Shared by the Fact Find and the Studio; works on the saved Fact Find file (its JSON), never on the screen, so both pages and the tests use the same rules.
   - history: each JSON keeps a short list of its own changes (what, old, new, when, from where), newest last, at most HISTORY_MAX: the "before update" copies are gone.
   - ffName: "Fact Find (Audio to Text) - <first meeting date> - (Name)", with " - updated dd.mm.yy" when it is saved on a later day than the first meeting.
   - nextFactFind: next year's Fact Find from last year's: the stable facts carried, each amber ("carried from last review - confirm"); the meeting-only answers empty. */
(function (root) {
  var HISTORY_MAX = 300;
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function parse(s) { var m = String(s == null ? '' : s).trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/); if (!m) return null; var y = +m[3]; if (y < 100) y += 2000; return { d: +m[1], m: +m[2], y: y }; }
  function ymd(p) { return p ? p.y * 10000 + p.m * 100 + p.d : 0; }
  function dots(p) { return two(p.d) + '.' + two(p.m) + '.' + two(p.y % 100); }
  function slash(p) { return two(p.d) + '/' + two(p.m) + '/' + p.y; }
  function today(t) { if (t) { var p = parse(t); if (p) return p; } var d = new Date(); return { d: d.getDate(), m: d.getMonth() + 1, y: d.getFullYear() }; }
  function val(j, id) { return j && j.f && j.f[id] ? String(j.f[id].v == null ? '' : j.f[id].v) : ''; }
  function safe(s) { return String(s == null ? '' : s).replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim(); }

  /* ---------- history ---------- */
  function historyAdd(holder, entries, from, when) {
    if (!holder || !entries || !entries.length) return holder;
    var at = when || new Date().toISOString(), h = Array.isArray(holder.history) ? holder.history : [];
    entries.forEach(function (e) { h.push({ when: at, what: String(e.what || ''), old: e.old == null ? '' : String(e.old), new: e.new == null ? '' : String(e.new), from: String(e.from || from || ''), batch: e.batch || '' }); });
    holder.history = h.slice(-HISTORY_MAX);
    return holder;
  }
  function cleanHistory(h) { return (Array.isArray(h) ? h : []).filter(function (e) { return e && typeof e === 'object' && e.what; }).map(function (e) { return { when: String(e.when || ''), what: String(e.what), old: String(e.old == null ? '' : e.old), new: String(e.new == null ? '' : e.new), from: String(e.from || ''), batch: String(e.batch || '') }; }).slice(-HISTORY_MAX); }

  /* ---------- the Fact Find's file name ---------- */
  /* The first meeting: the earliest meeting of Meeting notes (6.8) or of the earlier Meetings held list, else Date completed (First meeting completed), else today. */
  function firstMeeting(j) {
    var rows = [].concat((j && j.l && j.l.mtg) || [], (j && j.l && j.l.meetings) || []), best = null;
    rows.forEach(function (r) { var p = parse(r && r.d && r.d.date); if (p && (!best || ymd(p) < ymd(best))) best = p; });
    return best || parse(val(j, 'date')) || null;
  }
  function ffName(j, when) {
    var first = firstMeeting(j), t = today(when), base = 'Fact Find (Audio to Text) - ' + dots(first || t) + ' - (' + (safe([val(j, 'fname'), val(j, 'sname')].filter(Boolean).join(' ')) || 'New client') + ')';
    return first && ymd(t) > ymd(first) ? base + ' - updated ' + dots(t) : base;
  }
  /* "WR Overview - (Surname, Name) - updated dd.mm.yy" (the saved .json; the PDF keeps its dated name). */
  function ovName(sname, fname, when) {
    var who = [safe(sname), safe(fname)].filter(Boolean).join(', ') || 'New client';
    return 'WR Overview - (' + who + ') - updated ' + dots(today(when));
  }

  /* ---------- next year's Fact Find ---------- */
  /* The meeting-only answers start empty: the advisor pages (priorities and quotes needed, the BrightRock calculation, Admin), every notes box, the meetings, the appointments and what the meeting covered. Everything else that holds
     an answer is carried and marked amber; a child's age follows the date of birth by itself. */
  var MEETING_PAGES = { prio: 1, calc: 1, admin: 1, mtgnotes: 1 };
  /* Meeting info's boxes of this year's meetings (6.8): the letter of authority and the follow-up meeting start empty; the referral is carried. */
  var MEETING_INFO = ['loa', 'next_appt', 'next_day', 'next_time', 'fu_meet'];
  var MEETING_LISTS = { meetings: 1, appts: 1, bfred: 1, redq: 1, bfchg: 1, chgq: 1, raq: 1, invq: 1, rq: 1, qdet: 1, mtg: 1 };
  /* The same list without the Fact Find's schema (the Studio does not load it): every box of the advisor pages and every page notes box (n_...). tests/release-62.test.js keeps it equal to the schema. */
  var MEETING_IDS = ["next_appt", "next_day", "next_time", "fu_meet", "loa", "n_info", "n_occ", "n_income", "n_debts", "n_kids", "n_cover", "n_retire", "n_inv", "n_ma", "n_gap", "n_will", "n_legacy", "n_sti", "focus", "pr_life", "pr_life_cm", "pr_life_why", "bf_fna_req", "bf_fna_type", "bf_fna_pol", "fna_req", "fna_type", "fna_ins", "fna_pol", "bf_sf_req", "bf_sf_type", "bf_sf_pol", "sf_req", "sf_type", "sf_ins", "sf_pol", "bf_lfl_req", "bf_lfl_type", "bf_lfl_pol", "lfl_req", "lfl_type", "lfl_ins", "lfl_pol", "bf_chg_req", "bf_chg_type", "bf_chg_pol", "bf_chg_what", "chg_req", "chg_type", "chg_ins", "chg_pol", "chg_what", "lc_sa", "lc_term", "lc_termv", "lc_aci", "lc_aciv", "lc_abiv", "lc_cmt", "pd_sa", "pd_term", "pd_termv", "pd_aci", "pd_aciv", "pd_abiv", "pd_cmt", "ips_age", "ips_amt", "ips_wait", "ips_aci", "ips_aciv", "ips_abiv", "ips_cmt", "dds_cover", "dds_term", "dds_termv", "dds_aci", "dds_aciv", "dds_abiv", "dds_cmt", "pref_spend", "pr_biz", "pr_biz_cm", "pr_biz_why", "bs_req", "bs_qkind", "bs_ins", "bs_pol", "bs_value", "bs_basis", "bs_own", "cl_req", "cl_qkind", "cl_ins", "cl_pol", "cl_lender", "cl_bal", "cl_life", "km_req", "km_qkind", "km_ins", "km_pol", "km_name", "km_role", "km_amt", "km_basis", "pr_ra", "pr_ra_cm", "pr_ra_why", "pr_rgar", "pr_rgar_cm", "pr_rgar_why", "rgar_req", "ret_age", "ret_net", "pr_inv", "pr_inv_cm", "pr_inv_why", "pr_egar", "pr_egar_cm", "pr_egar_why", "egar_req", "pr_med", "pr_med_cm", "pr_med_why", "ref_med", "pr_will", "pr_will_cm", "pr_will_why", "ref_will", "pr_st", "pr_st_cm", "pr_st_why", "ref_sti", "n_prio", "br_aci", "br_dd_cover", "lc_hh", "lc_cc", "lc_dr", "lc_need", "lc_f_aci", "lc_f_aciv", "lc_wol", "lc_ccabi", "pd_hh", "pd_cc", "pd_dr", "pd_need", "pd_f_aci", "pd_f_aciv", "pd_hhabi", "pd_ccabi", "ip_age", "ip_amt", "ip_hh", "ip_wait", "ip_aci", "ip_aciv", "ip_abiv", "ip_cmt", "dd_cover", "dd_term", "dd_termv", "dd_aci", "dd_aciv", "dd_abiv", "dd_cmt", "n_calc", "cc_notes", "year_short", "pa_actions"];
  var MEETING_FIELDS = { date: 1, meet: 1, on_call: 1, consent: 1, next_appt: 1, next_time: 1 };
  var CARRY_NOTE = 'carried from last review - confirm';
  /* The year of the next review: the year after the last review (its own review year, else its first meeting), or this year when that is later (a client not seen for years). */
  function nextYear(j, when) {
    var t = today(when), last = j && j.review && +j.review.year || (firstMeeting(j) || {}).y || 0;
    return Math.max(last ? last + 1 : t.y, t.y);
  }
  function nextFactFind(j, schema, when) {
    var t = today(when), out = { app: j.app, schema: schema && schema.version ? schema.version : j.schema, created: new Date().toISOString(), modified: null, f: {}, l: {}, review: { year: nextYear(j, when), from: '', started: slash(t), note: CARRY_NOTE } };
    var meetingIds = {}; MEETING_IDS.forEach(function (id) { meetingIds[id] = 1; });
    if (schema && schema.sections) schema.sections.forEach(function (sec) { (sec.blocks || []).forEach(function (b) { (b.fields || []).forEach(function (f) { if (MEETING_PAGES[sec.id] || /^n_/.test(f.id) || MEETING_INFO.indexOf(f.id) >= 0) meetingIds[f.id] = 1; }); }); });
    Object.keys(j.f || {}).forEach(function (id) {
      var c = j.f[id] || {}, v = String(c.v == null ? '' : c.v);
      if (MEETING_FIELDS[id] || meetingIds[id] || v === '') return;
      out.f[id] = { v: v, st: c.st === 'calc' ? 'calc' : 'verify' };
    });
    Object.keys(j.l || {}).forEach(function (k) {
      if (MEETING_LISTS[k]) { out.l[k] = []; return; }
      out.l[k] = (j.l[k] || []).filter(function (r) { return r && r.d && Object.keys(r.d).some(function (x) { return String(r.d[x] || '').trim(); }); }).map(function (r) { var d = {}; Object.keys(r.d).forEach(function (x) { d[x] = r.d[x]; }); return { d: d, st: 'verify' }; });
    });
    out.review.from = ffName(j, when);
    historyAdd(out, [{ what: 'Started from last review (' + out.review.from + ')', old: '', new: 'carried, each to confirm', from: 'Start next review' }]);
    return out;
  }

  /* The file's own history as a dialog (read only): newest first. */
  function showHistory(doc, holder, title) {
    var h = (holder && Array.isArray(holder.history) ? holder.history : []).slice().reverse(), esc = function (x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var d = doc.createElement('dialog'); d.className = 'fdlg wide'; d.id = 'historyDlg';
    d.innerHTML = '<h3>' + esc(title || 'Changes in this file') + '</h3>' + (h.length ? '<div class="fflist">' + h.map(function (e) { return '<div class="ffup"><b>' + esc(e.what) + '</b><br><small>' + esc(String(e.when).replace('T', ' ').slice(0, 16)) + (e.from ? ' &middot; ' + esc(e.from) : '') + '</small>' + (e.old || e.new ? '<br>' + (e.old ? esc(e.old) + ' &rarr; ' : '') + esc(e.new) : '') + '</div>'; }).join('') + '</div>' : '<p>No changes are recorded in this file yet.</p>') + '<div class="dlg-actions"><span class="grow"></span><button type="button" class="btn small" data-close>Close</button></div>';
    doc.body.appendChild(d); var end = function () { d.close(); d.remove(); };
    d.addEventListener('cancel', function (ev) { ev.preventDefault(); end(); }); d.addEventListener('click', function (ev) { if (ev.target.closest('[data-close]')) end(); });
    d.showModal(); return d;
  }
  /* Studio 3.10.67 + Fact Find 6.8.1 (freeze fix, WR Skills Fixes 1's brief, Paul's 'build' 19/12): a 6.8 Fact Find (it has the quote cards, l.rq) can still hold the old Studio line
     'Client decisions (Overview dd/mm/yyyy): <insurer> <kind> CP <n> accepted; ... not taken up.' in pa_actions (with or without '- ') and pr_life_cm, and in a meeting's action points (l.mtg pa).
     In 6.8 such a line landed inside a meeting held before the decision. Each decision becomes a status line on its quote card (the card with that CP / policy number, else the first card of the
     same kind and lane, else the Personal risk area 'area.life'; the line's own date; by 'studio'; a step already the card's latest, same words, not written again), and the line is taken out.
     A line with a part that does not end 'accepted' or 'not taken up' is left as it is (nothing guessed). Typed text is never touched. Works on the saved file's shape ({ f, l, status }), so the
     Studio's Save and the Fact Find's opening use the same rules. Returns { moved: [{ box, line }], kept: [{ box, line }] }. */
  var OLD_DEC = /^\s*(?:-\s*)?Client decisions \(Overview ([^)]*)\):\s*(.*)$/;
  var DEC_LABELS = [['servicing shortfall', 'sf'], ['servicing reduced', 'red'], ['servicing change', 'chg'], ['straight increase', 'chg'], ['straight reduction', 'chg'], ['servicing fna', 'fna'], ['shortfall', 'sf'], ['reduced', 'red'], ['fna', 'fna']];
  function decParts(body) {
    var parts = String(body || '').replace(/\.\s*$/, '').split(/;\s*/).map(function (x) { return x.trim(); }).filter(Boolean), out = [];
    for (var i = 0; i < parts.length; i++) {
      var m = /^(.*\S)\s+(accepted|not taken up)$/i.exec(parts[i]); if (!m) return null;
      var name = m[1], low = name.toLowerCase(), cp = /\bCP\s+([A-Za-z0-9\-\/]+)/i.exec(name), kind = '';
      for (var k = 0; k < DEC_LABELS.length; k++) if (low.indexOf(DEC_LABELS[k][0]) >= 0) { kind = DEC_LABELS[k][1]; break; }
      out.push({ what: name, step: /^accepted$/i.test(m[2]) ? 'Accepted' : 'Not taken', cp: cp ? cp[1] : '', kind: kind, lane: /bright\s*rock/i.test(name) ? 'br' : 'std' });
    }
    return out;
  }
  function decCard(j, p) {
    var cards = ((j.l && j.l.rq) || []).map(function (r) { return (r && r.d) || {}; }), bare = function (x) { return String(x || '').replace(/\D/g, '').replace(/^0+/, ''); };
    var num = bare(p.cp), byNo = num ? cards.filter(function (c) { return bare(c.pol) === num; })[0] : null; if (byNo) return byNo.key;
    var c = p.kind ? (cards.filter(function (x) { return x.kind === p.kind && x.lane === p.lane; })[0] || cards.filter(function (x) { return x.kind === p.kind; })[0]) : null;
    return c && c.key ? c.key : 'area.life';
  }
  function moveOldDecisions(j) {
    var res = { moved: [], kept: [] }; if (!j || !j.l || !Array.isArray(j.l.rq)) return res;
    j.status = (j.status && typeof j.status === 'object' && !Array.isArray(j.status)) ? j.status : {};
    var take = function (text, box) {
      var lines = String(text == null ? '' : text).split('\n'), keep = [], changed = false;
      lines.forEach(function (l) {
        var m = OLD_DEC.exec(l); if (!m) { keep.push(l); return; }
        var ps = decParts(m[2]); if (!ps || !ps.length) { keep.push(l); res.kept.push({ box: box, line: l.trim() }); return; }
        var d = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(m[1]), day = d ? ('0' + d[1]).slice(-2) + '/' + ('0' + d[2]).slice(-2) + '/' + d[3] : String(m[1]).trim();
        ps.forEach(function (p) {
          var key = decCard(j, p), a = j.status[key] = Array.isArray(j.status[key]) ? j.status[key] : [], last = a[a.length - 1];
          if ((last && last.step === p.step && last.text === p.what) || a.some(function (e) { return e && e.step === p.step && e.text === p.what && e.date === day; })) return;          // the same decision in two boxes: one line
          a.push({ step: p.step, date: day, text: p.what, by: 'studio' }); j.status[key] = a.slice(-12);
        });
        changed = true; res.moved.push({ box: box, line: l.trim() });
      });
      return changed ? keep.join('\n').replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, '') : null;
    };
    j.f = j.f || {};
    ['pa_actions', 'pr_life_cm'].forEach(function (id) {
      var c = j.f[id]; if (!c) return; var v = take(c.v, id); if (v === null) return;
      j.f[id] = { v: v, st: v === '' ? 'empty' : (c.st || 'confirmed') };
    });
    (Array.isArray(j.l.mtg) ? j.l.mtg : []).forEach(function (r, i) {
      if (!r || !r.d || !r.d.pa) return; var v = take(r.d.pa, 'mtg:' + i + ':pa'); if (v !== null) r.d.pa = v;
    });
    return res;
  }
  var api = { showHistory: showHistory, moveOldDecisions: moveOldDecisions, MEETING_IDS: MEETING_IDS, MEETING_INFO: MEETING_INFO, HISTORY_MAX: HISTORY_MAX, CARRY_NOTE: CARRY_NOTE, historyAdd: historyAdd, nextYear: nextYear, cleanHistory: cleanHistory, firstMeeting: firstMeeting, ffName: ffName, ovName: ovName, nextFactFind: nextFactFind, parse: parse, dots: dots, slash: slash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FF = root.FF || {}; root.FF.review = api;
})(typeof window !== 'undefined' ? window : globalThis);
