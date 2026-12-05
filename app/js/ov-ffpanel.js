/* Client Overview Studio 3.9.3 (Paul 05/12, item 5, option A): the LIVE FACT FIND panel of the Presentation.
   The client's linked Fact Find (Audio to Text) file, sectioned as the Fact Find is (its own definition: FF.schema, js/schema.js), read-only until Edit; then every box is changed by TYPING only (no microphone, no dictation,
   no speech: this panel has no voice code at all; the Fact Find page keeps all its voice features). Save to the Fact Find writes the SAME file (renamed in place "- updated dd.mm.yy" by the page, never copied).
   This file is the logic only (no screen): model() lists what the panel shows, apply() writes the typed changes into the file's text and NOTHING else: a box the panel does not show (an older id, a key of the file it does
   not know) is never touched; a box that was not changed keeps its value AND its status exactly; a calculated box is shown and never written. Each change goes into the file's own history (FF.review.historyAdd). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.OV = root.OV || {}; root.OV.ffpanel = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  function str(v) { return v == null ? '' : Array.isArray(v) ? v.join('; ') : String(v); }
  /* The sections, boxes and lists the panel shows, from the Fact Find's own definition, with the file's values. A box: { id, label, type ('txt' | 'sel' | 'area' | 'multi'), opts, free, value, st, ro } (ro: a box the Fact
     Find works out itself, shown, never written). A list: { key, title, cols: [{ k, label, opts, free, area }], rows: [{ idx, d, st }] }. */
  function model(j, S) {
    j = j || {}; var f = j.f || {}, l = j.l || {}, out = [];
    (S && S.sections || []).forEach(function (sec) {
      var s = { id: sec.id, title: sec.title, items: [] }, seenLists = {};
      (sec.blocks || []).forEach(function (b) {
        if (b.title && (b.fields || b.list)) s.items.push({ kind: 'head', title: b.title });
        (b.fields || []).forEach(function (fd) {
          if (!fd || !fd.id) return;
          var c = f[fd.id] || {}; if (fd.legacy && !str(c.v).trim()) return;          // an older box is shown only while the file holds an answer in it (as on the Fact Find)
          s.items.push({ kind: 'field', id: fd.id, label: fd.sl || fd.l || fd.id, type: fd.t || 'txt', opts: Array.isArray(fd.o) ? fd.o.slice() : null, free: !!fd.free, value: str(c.v), st: c.st || 'empty', ro: !!fd.calc });
        });
        if (b.list && !seenLists[b.list] && S.lists && S.lists[b.list]) {
          seenLists[b.list] = 1; var L = S.lists[b.list];
          s.items.push({ kind: 'list', key: b.list, title: L.title || b.list, cols: (L.cols || []).map(function (c) { return { k: c.k, label: c.l || c.k, opts: Array.isArray(c.o) ? c.o.slice() : null, free: !!c.free, area: c.t === 'area' }; }),
            rows: (Array.isArray(l[b.list]) ? l[b.list] : []).map(function (r, i) { return { idx: i, d: (r && r.d) || {}, st: (r && r.st) || 'empty' }; }) });
        }
      });
      if (s.items.some(function (x) { return x.kind !== 'head'; })) out.push(s);
    });
    return out;
  }
  /* The label of a box or a list column, for the history line */
  function labelOf(S, e) {
    if (e.kind === 'l') { var L = S && S.lists && S.lists[e.list], c = L && (L.cols || []).filter(function (x) { return x.k === e.col; })[0]; return (L && L.title || e.list) + ' row ' + (e.idx + 1) + ': ' + (c ? c.l : e.col); }
    var fd = S && S.fieldsById && S.fieldsById[e.id]; return fd ? (fd.sl || fd.l || e.id) : e.id;
  }
  /* Writes the typed changes into the file. edits: [{ kind: 'f', id, v } | { kind: 'l', list, idx, col, v }]. Returns { text, changes: [{ what, old, new }] }; an edit whose value did not change is dropped;
     a calculated box or an unknown list row is refused (never written). The file is written as the Fact Find writes it (JSON, two spaces). */
  function apply(text, edits, S, opts) {
    var j = JSON.parse(text), changes = [], o = opts || {};
    j.f = j.f || {};
    (edits || []).forEach(function (e) {
      var v = str(e.v);
      if (e.kind === 'l') {
        var rows = j.l && j.l[e.list], r = Array.isArray(rows) ? rows[e.idx] : null; if (!r) return;
        r.d = r.d || {}; var old = str(r.d[e.col]); if (old === v) return;
        r.d[e.col] = v; r.st = 'confirmed';
        changes.push({ what: labelOf(S, e), old: old, new: v });
        return;
      }
      var fd = S && S.fieldsById && S.fieldsById[e.id]; if (fd && fd.calc) return;          // the Fact Find works it out itself
      var c = j.f[e.id], before = str(c && c.v); if (before === v) return;
      var box = c && typeof c === 'object' ? c : {};
      box.v = v; box.st = v.trim() ? 'confirmed' : 'empty'; j.f[e.id] = box;          // typed = confirmed (the Fact Find's own rule)
      changes.push({ what: labelOf(S, e), old: before, new: v });
    });
    if (!changes.length) return { text: text, changes: [] };
    var R = o.review || (typeof FF !== 'undefined' && FF.review) || null, from = 'Overview Presentation (Fact Find panel)';
    if (R && R.historyAdd) R.historyAdd(j, changes, from, o.when);
    else j.history = (Array.isArray(j.history) ? j.history : []).concat(changes.map(function (c) { return { when: o.when || new Date().toISOString(), what: c.what, old: c.old, new: c.new, from: from, batch: '' }; })).slice(-300);
    j.modified = o.when || new Date().toISOString();
    return { text: JSON.stringify(j, null, 2), changes: changes };
  }
  return { model: model, apply: apply, labelOf: labelOf, str: str };
});
