/* Fact Find 6.2.1 and Client Overview Studio 3.6.1 (Paul, 03/12/2026 15:36): two tabs of one client never show different facts.
   1. Every save of a client's file (the Fact Find, the overview, or the Fact Find the Studio writes into on its Save) is recorded in this browser: the kind, the client, the file's name and the time. The record is small
      (no answers in it). A browser draft (unsaved changes kept as a safety copy) carries the time of its last change. On opening, on Refresh and when a tab is shown again, the NEWER of the two wins: a draft whose
      last change is older than the file's save is not offered; the file is opened from the folder instead.
   2. The other open tabs of the same client hear about the save at once (a BroadcastChannel, and the storage event as a second road): a tab with nothing unsaved opens the new file by itself; a tab with unsaved
      changes of its own says so ("Updated by the Overview - reload") and changes nothing until the adviser clicks.
   It works inside one browser at one web address (the website, or the copy on the computer, each on their own), like the hand-over. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.FF = root.FF || {}; root.FF.filesync = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  var KEY = 'wr-saved', LAST = 'wr-saved-last', CHAN = 'wr-file-saved', KEEP = 200;
  var TAB = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);          // this page, so it does not answer its own saves
  function ls(win) { try { return (win || (typeof window !== 'undefined' ? window : null)).localStorage; } catch (e) { return null; } }
  function nm(x) { return String(x == null ? '' : x).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  /* One client, one kind: the key of the record. The surname decides; the first names only as far as the first word (Anna is Anna Maria), so one client typed two ways is still one client. */
  function keyOf(kind, who) { who = who || {}; return kind + '|' + nm(who.sname) + '|' + nm(who.fname).split(' ')[0]; }
  function sameWho(a, b) { return !!(a && b) && nm(a.sname) !== '' && nm(a.sname) === nm(b.sname) && nm(a.fname).split(' ')[0] === nm(b.fname).split(' ')[0]; }
  function readAll(win) { var s = ls(win); try { return s ? JSON.parse(s.getItem(KEY) || '{}') || {} : {}; } catch (e) { return {}; } }
  /* The last save of this client's file of this kind: { at, name, by, tab } or null. */
  function savedAt(kind, who, win) { if (!who || !nm(who.sname)) return null; return readAll(win)[keyOf(kind, who)] || null; }
  /* A save is told: kept in the browser, and sent to the other tabs. by: 'factfind' or 'overview' (the page that saved). handle: the saved file (sent where the browser can send it). */
  var chan = null;
  function channel() { if (chan !== null) return chan; try { chan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHAN) : false; if (chan && chan.unref) chan.unref(); } catch (e) { chan = false; } return chan; }          // (unref: in Node, where the tests run, an open channel would keep the process alive)
  function record(kind, who, name, by, handle, at, win) {
    if (!who || !nm(who.sname)) return null;
    var rec = { kind: kind, who: { fname: String(who.fname || ''), sname: String(who.sname || '') }, name: String(name || ''), by: by, tab: TAB, at: at || Date.now(), id: TAB + '-' + Math.random().toString(36).slice(2, 8) };
    var s = ls(win);
    if (s) {
      try {
        var all = readAll(win); all[keyOf(kind, who)] = { at: rec.at, name: rec.name, by: by, tab: TAB };
        var keys = Object.keys(all); if (keys.length > KEEP) keys.sort(function (a, b) { return all[a].at - all[b].at; }).slice(0, keys.length - KEEP).forEach(function (k) { delete all[k]; });
        s.setItem(KEY, JSON.stringify(all)); s.setItem(LAST, JSON.stringify(rec));
      } catch (e) { /* storage full or unavailable: the channel still tells the other tabs */ }
    }
    var c = channel();
    if (c) { try { c.postMessage(handle ? Object.assign({ handle: handle }, rec) : rec); } catch (e) { try { c.postMessage(rec); } catch (e2) { /* nothing more to try */ } } }
    return rec;
  }
  /* Is a draft stale? Its last change (draftAt) is older than the file's last save (rec.at), or the draft does not say when it was changed (made by an older version) while the file's save is known. */
  function draftStale(draftAt, rec) { if (!rec || !rec.at) return false; return !(+draftAt > 0) || +draftAt < rec.at; }
  /* Which wins on opening: 'file' or 'draft'. fileAt: the file's own time (its last change on disk) when the page could read it; rec: the save record. */
  function decide(draftAt, rec, fileAt) {
    var t = Math.max(rec && rec.at || 0, +fileAt || 0);
    if (!t) return 'draft';
    return +draftAt > 0 && +draftAt > t ? 'draft' : 'file';
  }
  /* The other tabs' saves: fn(rec) for each, once, never for this page's own. Returns a function that stops listening. */
  function listen(fn, win) {
    var seen = {}, w = win || (typeof window !== 'undefined' ? window : null);
    var take = function (rec) { if (!rec || !rec.id || rec.tab === TAB || seen[rec.id]) return; seen[rec.id] = 1; try { fn(rec); } catch (e) { /* a listener that fails does not stop the others */ } };
    var c = channel(), onMsg = function (e) { take(e.data); }, onStore = function (e) { if (e.key === LAST && e.newValue) { try { take(JSON.parse(e.newValue)); } catch (x) { /* not ours */ } } };
    if (c) c.addEventListener('message', onMsg);
    if (w && w.addEventListener) w.addEventListener('storage', onStore);
    return function () { if (c) c.removeEventListener('message', onMsg); if (w && w.removeEventListener) w.removeEventListener('storage', onStore); };
  }
  /* The plain words of who saved: "the Overview" or "the Fact Find". */
  function byText(by) { return by === 'overview' ? 'the Overview' : 'the Fact Find'; }
  function timeText(at) { var d = new Date(at); return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(); }
  /* Studio 3.10.18 (item p): the date and the time of a save, "11/12/2026 at 15:40" (the bar said only the time). */
  function whenText(at) { var d = new Date(at), p2 = function (n) { return (n < 10 ? '0' : '') + n; }; return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ' at ' + timeText(at); }
  /* Studio 3.10.18 (item p): is a save told by another tab one this page answers? Only a save made AFTER this page opened the client (openedAt: when it opened, saved or loaded the client; 0 = never opened, then
     nothing is answered), never while a Load is reading (loading), never an earlier session's record found on focus, never this page's own. seen: the newest save already answered. */
  function wants(rec, page) {
    page = page || {};
    if (!rec || !rec.at || rec.tab === TAB) return false;
    if (page.loading) return false;
    if (!(+page.openedAt > 0) || rec.at <= +page.openedAt) return false;
    if (+page.seen > 0 && rec.at <= +page.seen) return false;
    return true;
  }
  /* The words of the bar: who saved, what, the date and time, and the file's name. */
  function barText(rec, what) { return 'Updated by ' + byText(rec.by) + ' - reload. ' + what + ' was saved there on ' + whenText(rec.at) + (rec.name ? ' (' + rec.name + ')' : '') + '. You have unsaved changes here: reloading shows the saved file and drops them.'; }
  /* The bar a tab with unsaved changes shows when the same client's file was saved in another tab: "Updated by the Overview at 15:40 - reload". Nothing changes until the adviser clicks. */
  function bar(doc, rec, what, onReload) {
    doc = doc || document; var old = doc.getElementById('syncBar'); if (old) old.remove();
    var b = doc.createElement('div'); b.id = 'syncBar'; b.className = 'syncbar'; b.setAttribute('role', 'alert');
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    b.innerHTML = '<span><b>Updated by ' + esc(byText(rec.by)) + ' - reload.</b> ' + esc(what) + ' was saved there on ' + esc(whenText(rec.at)) + (rec.name ? ' (' + esc(rec.name) + ')' : '') + '. You have unsaved changes here: reloading shows the saved file and drops them.</span>' +
      '<button type="button" class="btn small" id="syncReload">Reload</button><button type="button" class="btn ghost small" id="syncKeep">Keep mine</button>';
    doc.body.appendChild(b);
    b.querySelector('#syncReload').addEventListener('click', function () { b.remove(); onReload(); });
    b.querySelector('#syncKeep').addEventListener('click', function () { b.remove(); });
    return b;
  }
  /* Fact Find 6.7 (S2 / S3, a real meeting's Fact Find was never found saved): a form with unsaved changes that is replaced (Open..., a newer file, Reload) is first kept here as a backup copy, per client: the last 3 of each
     client and 12 in all, newest first, in this browser only. Recover... lists them. backupAdd is the rule, without the storage. */
  var BACKUPS = 'wr-ff-backups';
  function backupAdd(list, e, perClient, all) {
    perClient = perClient || 3; all = all || 12;
    var key = keyOf('factfind', e.who || {}), out = [e], n = 1;
    (list || []).forEach(function (x) { if (x.text === e.text) return; if (keyOf('factfind', x.who || {}) === key) { if (n >= perClient) return; n++; } out.push(x); });
    return out.slice(0, all);
  }
  function backups(win) { var st = ls(win); try { return st ? JSON.parse(st.getItem(BACKUPS) || '[]') : []; } catch (e) { return []; } }
  function keepBackup(text, who, why, win) {
    var st = ls(win); if (!st || !text) return false;
    try { st.setItem(BACKUPS, JSON.stringify(backupAdd(backups(win), { who: who || {}, at: Date.now(), why: why || '', text: text }))); return true; } catch (e) { return false; }
  }
  return { backupAdd: backupAdd, backups: backups, keepBackup: keepBackup, bar: bar, record: record, savedAt: savedAt, draftStale: draftStale, decide: decide, listen: listen, sameWho: sameWho, keyOf: keyOf, byText: byText, timeText: timeText, whenText: whenText, wants: wants, barText: barText, TAB: TAB, KEY: KEY, LAST: LAST, CHAN: CHAN };
});
