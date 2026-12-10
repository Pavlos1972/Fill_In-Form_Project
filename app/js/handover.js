/* Moving between the three pages (Fact Find 5.3, Risk Application 1.5, Investment Application 1.4).
   1. The client's Fact Find goes with the adviser. Clicking Risk Application or Investment Application in the Fact Find's "Other forms" menu leaves what is on the Fact Find screen (saved or not) in this
      browser for an hour, and the page that opens (its link carries ?from=factfind) fills itself from it, exactly as "Load from Fact Find" does from a file: amber "verify", typed boxes never overwritten.
      Only what the two applications read is kept (the answers and the lists, not the cost tallies, summaries, action points or notes the Fact Find also holds); it is removed after an hour, and when a
      new Fact Find is started. It works inside one browser at one web address: the website, or the copy on the computer, each on their own.
   2. The "Other forms" menu of every page closes when a link is chosen, on a click elsewhere and on Escape. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.FF = root.FF || {}; root.FF.handover = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  var KEY = 'wr-handover', MAX = 60 * 60 * 1000, DROP = ['worked', 'sum', 'claude', 'openai', 'unplaced', 'pa', 'focus', 'auto', 'covered'];
  function store(win) { try { return (win || (typeof window !== 'undefined' ? window : null)).localStorage; } catch (e) { return null; } }
  function nm(x) { return String(x == null ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }     // capitals, accents and repeated spaces do not matter
  /* What the two applications read from a Fact Find file: the answers and the lists, nothing else. */
  function slim(text) {
    var j = JSON.parse(text);
    DROP.forEach(function (k) { delete j[k]; });
    if (j.f) ['cc_notes', 'pa_actions', 'focus'].forEach(function (k) { delete j.f[k]; });
    return JSON.stringify(j);
  }
  /* The Fact Find leaves its client for the page that is about to open. name: what the Fact Find would call its file. Returns true when it was left. */
  function send(factFindJson, name, win) {
    var ls = store(win); if (!ls) return false;
    try {
      var slimmed = slim(factFindJson), j = JSON.parse(slimmed), ff = function (id) { return j.f && j.f[id] && j.f[id].v ? String(j.f[id].v).trim() : ''; };
      if (!ff('fname') && !ff('sname')) { ls.removeItem(KEY); return false; }                          // nothing about a client yet: nothing to hand over
      try { ls.removeItem(KEY); } catch (e0) { /* nothing to remove */ }                                // Studio 3.10.11 (item 7): the old hand-over goes FIRST, so a refused write can never leave another client's behind
      sendWho(KEY, { fname: ff('fname'), sname: ff('sname') }, win);                                   // 6.2.1: who it is first, in a record too small to be refused (the page that opens knows its client even when the full hand-over did not fit)
      ls.setItem(KEY, JSON.stringify({ at: Date.now(), name: String(name || ''), who: { fname: ff('fname'), sname: ff('sname') }, text: slimmed }));
      return true;
    } catch (e) { return false; }
  }
  /* The hand-over, when there is a fresh one: { at, name, who: { fname, sname }, text } or null. A stale one is removed. */
  function peek(win, now) {
    var ls = store(win); if (!ls) return null;
    try {
      var r = JSON.parse(ls.getItem(KEY) || 'null');
      if (!r || !r.text) return null;
      if ((now || Date.now()) - r.at > MAX) { ls.removeItem(KEY); return null; }
      return r;
    } catch (e) { return null; }
  }
  function clear(win) { var ls = store(win); try { if (ls) ls.removeItem(KEY); } catch (e) { /* storage unavailable */ } }
  /* Is the page's own client the hand-over's? The surname is the same, and the first names agree as far as the shorter list goes (Anna is in Anna Maria). A page with no surname yet is not the same client. */
  function sameClient(who, fname, sname) {
    if (!who) return false;
    var a = nm(who.fname), b = nm(fname), s1 = nm(who.sname), s2 = nm(sname);
    return s1 !== '' && s1 === s2 && (a === b || a.indexOf(b + ' ') === 0 || b.indexOf(a + ' ') === 0);
  }
  function wants(win) { try { return /[?&]from=factfind(?:&|$)/.test((win || window).location.search); } catch (e) { return false; } }
  function stripFlag(win) {
    try { var w = win || window; if (wants(w) && w.history && w.history.replaceState) w.history.replaceState(null, '', w.location.pathname + w.location.search.replace(/([?&])from=factfind&?/, '$1').replace(/[?&]$/, '') + w.location.hash); } catch (e) { /* the address stays as it is */ }
  }
  /* Studio 3.0 (docs/OVERVIEW-STUDIO-SPEC.md section 13.1): the Client Overview Studio opens THIS client's Fact Find. It leaves the client's whole Fact Find file (as it read it from the client's folder) for an hour; the Fact Find
     page opened with ?from=studio opens it, and asks first when it has another client open. */
  var KEY_FF = 'wr-handover-ff';
  function sendFull(factFindJson, name, win) {
    var ls = store(win); if (!ls) return false;
    try { var j = JSON.parse(factFindJson), ff = function (id) { return j.f && j.f[id] && j.f[id].v ? String(j.f[id].v).trim() : ''; };
      try { ls.removeItem(KEY_FF); } catch (e0) { /* nothing to remove */ }          // Studio 3.10.11 (item 7)
      sendWho(KEY_FF, { fname: ff('fname'), sname: ff('sname') }, win);
      ls.setItem(KEY_FF, JSON.stringify({ at: Date.now(), name: String(name || ''), who: { fname: ff('fname'), sname: ff('sname') }, text: factFindJson })); return true; } catch (e) { return false; }
  }
  function peekFull(win, now) {
    var ls = store(win); if (!ls) return null;
    try { var r = JSON.parse(ls.getItem(KEY_FF) || 'null'); if (!r || !r.text) return null; if ((now || Date.now()) - r.at > MAX) { ls.removeItem(KEY_FF); return null; } return r; } catch (e) { return null; }
  }
  function clearFull(win) { var ls = store(win); try { if (ls) ls.removeItem(KEY_FF); } catch (e) { /* storage unavailable */ } }
  function wantsStudio(win) { try { return /[?&]from=studio(?:&|$)/.test((win || window).location.search); } catch (e) { return false; } }
  function stripStudio(win) { try { var w = win || window; if (wantsStudio(w) && w.history && w.history.replaceState) w.history.replaceState(null, '', w.location.pathname + w.location.search.replace(/([?&])from=studio&?/, '$1').replace(/[?&]$/, '') + w.location.hash); } catch (e) { /* the address stays as it is */ } }
  /* Fact Find 6.2.1 / Studio 3.6.1: who the hand-over is for, kept apart in a few bytes. A browser that is short of room may refuse the full hand-over (the whole Fact Find); this record still tells the page that
     opens which client it was asked for, so it never offers that client's old browser draft. key: KEY or KEY_FF. */
  function sendWho(key, who, win) { var ls = store(win); try { if (ls) ls.setItem(key + '-who', JSON.stringify({ at: Date.now(), who: who })); } catch (e) { /* storage unavailable */ } }
  function peekWho(key, win, now) {
    var ls = store(win); if (!ls) return null;
    try { var r = JSON.parse(ls.getItem((key || KEY) + '-who') || 'null'); if (!r || !r.who) return null; if ((now || Date.now()) - r.at > MAX) return null; return r; } catch (e) { return null; }
  }
  /* Studio 3.10.11 (item 7, Paul 10/12 09:37): the hand-over a page opened from another one may use. The full record is used ONLY when it is for the client the latest who record names; when they differ (a full write that the
     browser refused left an older client's record behind) only the who record is used, so the page opens THAT client's files from the folder and never the stale text. Read once: both records are removed when taken.
     key: KEY (the Fact Find's) or KEY_FF (the Studio's). Returns { at, name, who, text } (text null when only who came through), or null. */
  function take(key, win, now) {
    key = key || KEY; var ls = store(win); if (!ls) return null;
    var full = null, w = peekWho(key, win, now);
    try { var r = JSON.parse(ls.getItem(key) || 'null'); if (r && r.text && (now || Date.now()) - r.at <= MAX) full = r; } catch (e) { full = null; }
    var out = null;
    if (full && (!w || (sameClient(w.who, full.who && full.who.fname, full.who && full.who.sname) && (full.at || 0) >= (w.at || 0) - 5000))) out = full;
    else if (w && w.who && (w.who.fname || w.who.sname)) out = { at: w.at, who: w.who, text: null, name: '', whoOnly: true };
    try { ls.removeItem(key); ls.removeItem(key + '-who'); } catch (e) { /* storage unavailable */ }
    return out;
  }
  /* put back a hand-over a page took (an application passes it on to the other application from its own Other forms menu) */
  function put(rec, key, win) { var ls = store(win); if (!ls || !rec || !rec.text) return false; key = key || KEY; try { ls.removeItem(key); sendWho(key, rec.who, win); ls.setItem(key, JSON.stringify({ at: Date.now(), name: rec.name || '', who: rec.who, text: rec.text })); return true; } catch (e) { return false; } }
  /* Studio 4.0 (Paul's GO 04/12 14:50, corrected 14:54): the Application button of a NEW quote in the Studio and the Presentation. The Studio leaves the Fact Find (send, above) AND the quote's own details for the application that opens
     (?from=factfind&quote=1); it fills the client from the Fact Find as always, then the quote's boxes. q: { app: 'risk' | 'invest', insurer, number, name, premium, startDate, product, contribution, amount }. Kept for an hour, read once. */
  var KEY_Q = 'wr-handover-quote';
  function sendQuote(q, win) { var ls = store(win); if (!ls) return false; try { ls.setItem(KEY_Q, JSON.stringify({ at: Date.now(), quote: q })); return true; } catch (e) { return false; } }
  function peekQuote(win, now) {
    var ls = store(win); if (!ls) return null;
    try { var r = JSON.parse(ls.getItem(KEY_Q) || 'null'); if (!r || !r.quote) return null; if ((now || Date.now()) - r.at > MAX) { ls.removeItem(KEY_Q); return null; } return r.quote; } catch (e) { return null; }
  }
  function clearQuote(win) { var ls = store(win); try { if (ls) ls.removeItem(KEY_Q); } catch (e) { /* storage unavailable */ } }
  function wantsQuote(win) { try { return /[?&]quote=1(?:&|$)/.test((win || window).location.search); } catch (e) { return false; } }
  function stripQuote(win) { try { var w = win || window; if (wantsQuote(w) && w.history && w.history.replaceState) w.history.replaceState(null, '', w.location.pathname + w.location.search.replace(/([?&])quote=1&?/, '$1').replace(/[?&]$/, '') + w.location.hash); } catch (e) { /* the address stays as it is */ } }
  /* The "Other forms" menu: a native <details id="otherForms"> with its links in .ofmenu. */
  function bindMenu(doc) {
    doc = doc || document;
    var close = function () { var d = doc.getElementById('otherForms'); if (d && d.open) d.open = false; };
    doc.addEventListener('click', function (e) {
      var d = doc.getElementById('otherForms'); if (!d || !d.open) return;
      var t = e.target; if (!d.contains(t) || (t.closest && t.closest('.ofmenu a'))) close();
    });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }
  /* Studio 3.10.4 / Risk Application 1.9 (Paul 08/12 17:18): an application opened from a quote's Application button never asks about ANOTHER client's unsaved draft. That draft is kept in the browser under its own client
     ("<draft key>-parked") and offered again only when that client's application is opened again. Nothing is thrown away. */
  function parkedAll(key, win) { var ls = store(win); try { var t = ls && ls.getItem(key + '-parked'); return t ? JSON.parse(t) || [] : []; } catch (e) { return []; } }
  function park(key, text, file, who, win) {
    var ls = store(win); if (!ls || !text) return false;
    var all = parkedAll(key, win).filter(function (p) { return !sameClient(p.who, who && who.fname, who && who.sname); });
    all.push({ at: Date.now(), who: { fname: (who && who.fname) || '', sname: (who && who.sname) || '' }, text: text, file: file || '' });
    try { ls.setItem(key + '-parked', JSON.stringify(all)); return true; } catch (e) { return false; }
  }
  function unpark(key, who, win) {
    var ls = store(win), all = parkedAll(key, win), hit = null;
    if (!who || !(who.fname || who.sname)) return null;
    all = all.filter(function (p) { if (!hit && p.who && (p.who.fname || p.who.sname) && sameClient(p.who, who.fname, who.sname)) { hit = p; return false; } return true; });
    if (hit && ls) { try { if (all.length) ls.setItem(key + '-parked', JSON.stringify(all)); else ls.removeItem(key + '-parked'); } catch (e) { /* storage unavailable */ } }
    return hit;
  }
  return { take: take, put: put, park: park, unpark: unpark, parkedAll: parkedAll, sendQuote: sendQuote, peekQuote: peekQuote, clearQuote: clearQuote, wantsQuote: wantsQuote, stripQuote: stripQuote, KEY_Q: KEY_Q, sendWho: sendWho, peekWho: peekWho, sendFull: sendFull, peekFull: peekFull, clearFull: clearFull, wantsStudio: wantsStudio, stripStudio: stripStudio, KEY_FF: KEY_FF, send: send, peek: peek, clear: clear, sameClient: sameClient, wants: wants, stripFlag: stripFlag, bindMenu: bindMenu, slim: slim, KEY: KEY, MAX: MAX };
});
