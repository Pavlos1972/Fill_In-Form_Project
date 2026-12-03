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
  /* The first meeting: the first row of Meetings held, else Date completed, else today. */
  function firstMeeting(j) {
    var rows = (j && j.l && j.l.meetings) || [], best = null;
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
  var MEETING_PAGES = { prio: 1, calc: 1, admin: 1 };
  var MEETING_LISTS = { meetings: 1, appts: 1, bfred: 1, redq: 1, raq: 1, invq: 1 };
  var MEETING_FIELDS = { date: 1, meet: 1, on_call: 1, consent: 1, next_appt: 1, next_time: 1 };
  var CARRY_NOTE = 'carried from last review - confirm';
  function nextFactFind(j, schema, when) {
    var t = today(when), out = { app: j.app, schema: schema && schema.version ? schema.version : j.schema, created: new Date().toISOString(), modified: null, f: {}, l: {}, review: { year: t.y, from: '', started: slash(t), note: CARRY_NOTE } };
    var meetingIds = {};
    if (schema && schema.sections) schema.sections.forEach(function (sec) { (sec.blocks || []).forEach(function (b) { (b.fields || []).forEach(function (f) { if (MEETING_PAGES[sec.id] || /^n_/.test(f.id)) meetingIds[f.id] = 1; }); }); });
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

  var api = { HISTORY_MAX: HISTORY_MAX, CARRY_NOTE: CARRY_NOTE, historyAdd: historyAdd, cleanHistory: cleanHistory, firstMeeting: firstMeeting, ffName: ffName, ovName: ovName, nextFactFind: nextFactFind, parse: parse, dots: dots, slash: slash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FF = root.FF || {}; root.FF.review = api;
})(typeof window !== 'undefined' ? window : globalThis);
