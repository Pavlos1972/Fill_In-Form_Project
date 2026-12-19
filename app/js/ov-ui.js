/* The Client Overview screen (stages 2 to 4: the entry page, the PDF and saving into the client's folder, the documents). A left menu of the eleven blocks with a dot each (green complete, amber needs a look, grey waiting for a document), one block at a time, the figures the page
   works out (totals, the shortfall, "compared with what you have now") drawn from ov-calc.js, the checks from ov-check.js, saving and opening the overview's own file, and the pre-fill from the Fact Find.
   Amounts never wrap and there is no sideways scroll bar: the tables use fixed columns. Typing is kept at once; the figures and the dots follow without redrawing the boxes (so the cursor stays where it is). */
(function () {
  var FF = window.FF, OV = window.OV, util = FF.util, schema = OV.schema, calc = OV.calc, store = OV.store, check = OV.check;
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var DRAFT_KEY = 'wr-overview-draft', CLIENT = '_client';
  /* The View buttons (0.95): a document-backed item's button, or nothing where it has no document; painted after every draw so a greyed one says why. */
  /* Studio 4.0: the application opens OVER the page (and over the Presentation in full screen): the real Risk or Investment Application in a frame, filled from the linked Fact Find (handover.send) and the quote (handover.sendQuote).
     Save works as on its own page (its file name, folder and PDF); Close (or Esc) takes the frame away and the page underneath is exactly as it was. */
  var appOv = null;
  function closeApplication() { if (appOv) { appOv.remove(); appOv = null; } }
  function openApplication(path) {
    var x = store.pathGet(state, path), q = calc.appQuote(state, x), HF3 = window.FF && FF.handover; if (!q) return false;
    if (!ffText || !HF3) { toast('This client\u2019s Fact Find is not linked yet: use Link Fact Find\u2026 (at the top) first, so the application opens with this client.', 8000); return false; }
    HF3.send(ffText, (state.factFind && state.factFind.file) || ''); HF3.sendQuote(q);
    closeApplication();
    var form = q.app === 'risk' ? 'Risk Application' : 'Investment Application', amt = q.app === 'risk' ? q.premium : q.amount, title = form + ' \u00b7 ' + q.name;
    var sub = 'For: ' + q.name + (calc.isNum(amt) ? ' \u00b7 ' + calc.fmtR(amt) + (q.app === 'risk' || q.contribution === 'monthly' ? ' p.m.' : '') : '');
    appOv = document.createElement('div'); appOv.className = 'appov'; appOv.setAttribute('role', 'dialog'); appOv.setAttribute('aria-label', title);
    appOv.innerHTML = '<div class="appbar"><div class="appttl"><b>' + esc(form) + '</b><small>' + esc(sub) + '</small></div><span class="grow"></span><button type="button" class="btn small" data-appclose aria-label="Close and go back to the quote">Close</button></div><iframe class="appframe" title="' + esc(title) + '" src="' + (q.app === 'risk' ? 'short-risk.html' : 'capture-sheet.html') + '?from=factfind&quote=1"></iframe>';
    appOv.querySelector('[data-appclose]').addEventListener('click', closeApplication);
    (document.fullscreenElement || document.body).appendChild(appOv);
    return true;
  }
  window.addEventListener('keydown', function (e) { if (appOv && e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); closeApplication(); } }, true);
  /* Studio 3.10.5 (Paul 08/12 18:39, item 4): the debt's cession note: a green "Ceded to <bank> · date" that opens the letter, else the red "To be ceded to <bank>" */
  function cedeBadge(cd, linePath, mode) {
    if (!cd) return '<small class="ced">To be ceded to the bank</small>';
    if (!cd.done) return '<small class="ced">' + esc(cd.text) + '</small>';
    var ip = String(linePath || '').replace(/\.lines\.\d+$/, ''), h = '<small class="ced ok">\u2713 ' + esc(cd.text) + '</small>';
    return OV.view && OV.view.link ? OV.view.link(state, ip + '.cessions.' + cd.at, h, mode) : h;
  }
  function vb(path) { return OV.view ? OV.view.button(state, path, 'studio') : ''; }
  /* Studio 3.9.1 (Paul 15:16): the rates in RED beside the number, on every policy and quote (as printed, else the Fact Find's, marked) */
  function ratesSpan(x) { var r = calc.ratesOf(state, x); return r ? '<span class="rates red">' + esc(r.label) + '</span>' : ''; }
  /* Studio 4.0 (Paul's GO 04/12 14:50, corrected 14:54): the Application button beside View quote, only on a NEW quote pending or accepted (calc.appFor) */
  function ab(path) { var x = store.pathGet(state, path), a = calc.appFor(state, x); return a ? ' <button type="button" class="btn small appbtn" data-appq="' + path + '" title="Opens the ' + (a === 'risk' ? 'Risk' : 'Investment') + ' Application over this page, filled from the Fact Find and this quote"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M9 14h6M9 18h4"/></svg>Application</button>' : ''; }
  function paintView() { if (OV.view) OV.view.paint(); }

  var lastScan = null;          /* Studio 3.10.9 (audit fault 9): the last scan read as pictures (for the tests) */
  var openSet = {}, openDefault = false, recent = {}, checksOpen = false, checksInner = false, NOTICE_MS = 10000;      // See more (the items that are open) and the removed notices: only for this visit, never in the saved file
  var state, cur = CLIENT, fileHandle = null, ffHandle = null, forceNormal = false, lastFolder = null, fileBase = '', dirty = false, onDisk = true, lastSaved = null, toastTimer = null, draftHold = false, last = { problems: [], dots: {}, byBlock: {} };

  /* ---------- drafts, saving and opening (the Fact Find's way: a safety copy in the browser while work is unsaved, removed once a file is saved and read back) ---------- */
  function saveDraft() {
    if (draftHold) return;
    try {
      if (!dirty && onDisk) { localStorage.removeItem(DRAFT_KEY); localStorage.removeItem(DRAFT_KEY + '-file'); localStorage.removeItem(DRAFT_KEY + '-at'); localStorage.setItem(DRAFT_KEY + '-dirty', '0'); return; }
      localStorage.setItem(DRAFT_KEY, store.toJSON(state)); localStorage.setItem(DRAFT_KEY + '-file', fileBase); localStorage.setItem(DRAFT_KEY + '-dirty', dirty ? '1' : '0'); if (dirty) localStorage.setItem(DRAFT_KEY + '-at', String(Date.now()));
    } catch (e) { /* storage unavailable */ }
  }
  /* Studio 3.6.1 (js/filesync.js): the client on screen, when its overview was last opened or saved here, and the time of the draft's last change */
  var FS = window.FF && FF.filesync, loadedAt = 0, syncSeen = 0, ffSeen = 0;
  function ovWho(s) { s = s || state; return s && s.header ? { fname: s.header.fname || '', sname: s.header.sname || '' } : { fname: '', sname: '' }; }
  function draftAt() { try { return +localStorage.getItem(DRAFT_KEY + '-at') || 0; } catch (e) { return 0; } }
  function idb(fn) {
    return new Promise(function (resolve) {
      try {
        var rq = indexedDB.open('wr-overview', 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore('h'); };
        rq.onsuccess = function () { try { fn(rq.result.transaction('h', 'readwrite').objectStore('h'), resolve); } catch (e) { resolve(null); } };
        rq.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
  }
  function rememberHandle(h) { return idb(function (st, done) { var r = h ? st.put(h, 'current') : st.delete('current'); r.onsuccess = function () { done(true); }; r.onerror = function () { done(null); }; }); }
  function recallHandle() { return idb(function (st, done) { var r = st.get('current'); r.onsuccess = function () { done(r.result || null); }; r.onerror = function () { done(null); }; }); }
  function loadDraft() { try { var t = localStorage.getItem(DRAFT_KEY); return t ? store.fromJSON(t) : null; } catch (e) { return null; } }
  function touch() { dirty = true; onDisk = false; saveDraft(); refreshChrome(); }
  var toastAct = null, toastActs = [];
  function toastBad(msg, ms) { toast(msg, ms || 9000); $('#toast').classList.add('bad'); }          /* Studio 3.5.1: a refusal in red */
  function toast(msg, ms) { var t = $('#toast'); t.classList.remove('bad'); toastAct = null; toastActs = []; t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, ms || 3500); }
  /* A message with a link in it (reading needs the key: "Add the key in Settings"). */
  function toastLinks(msg, links, ms) { var t = $('#toast'); t.innerHTML = esc(msg) + links.map(function (l, i) { return ' <button type="button" class="lnk" data-toastlink="' + i + '">' + esc(l.text) + '</button>'; }).join(''); toastAct = null; toastActs = links.map(function (l) { return l.fn; }); t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, ms || 8000); }
  function toastLink(msg, linkText, fn, ms) { toastLinks(msg, [{ text: linkText, fn: fn }], ms); }
  function download(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  var lastWritten = null;
  /* What the folder search needs to know (folders.js): the client, and the year the overview goes under (1. Overview\<year>). */
  function folderInfo() { return { kind: 'overview', sname: state.header.sname, fname: state.header.fname, year: schema.yearOf(state), kinds: [schema.yearOf(state)] }; }
  /* Chrome's "Save as" window where there is one, otherwise a plain download; with a remembered file it writes straight back to it. For a first Save (o.auto) the client's folder is looked for first (Folders…): the file goes
     into 1. Overview\<year> (made if it is missing), or the normal Save window opens with the reason. Written, read back and proved (util.writeVerified). */
  function writeFile(blob, name, type, ext, handle, id, startIn, o) {
    o = o || {}; lastWritten = null; if (!handle) lastFolder = null;
    if (!window.showSaveFilePicker) { download(blob, name); return Promise.resolve(null); }
    var accept = {}, open, FU = window.FF && FF.foldersUI; accept[blob.type] = [ext];
    var picker = function (start) { var po = { suggestedName: name, types: [{ description: type, accept: accept }] }; if (start || startIn) po.startIn = start || startIn; else po.id = id; return FU && FU.pickSave ? FU.pickSave(po, folderInfo()) : window.showSaveFilePicker(po); };          /* Studio 3.10.31 (item 6): the client's own folder or window id, never another client's folder */
    if (handle) open = Promise.resolve(handle.requestPermission ? handle.requestPermission({ mode: 'readwrite' }) : 'granted').then(function (p) { if (p !== 'granted') throw new Error('Chrome did not allow changes to that file.'); return FU && FU.fitOpened ? FU.fitOpened(handle, folderInfo()) : { handle: handle }; });
    else if (o.auto && FU && !forceNormal) open = FU.open({ kind: 'overview', info: folderInfo(), name: name, hints: [ffHandle].filter(Boolean), sibling: o.sibling || null, openedHandle: fileHandle, picker: picker, toast: toast, startedAt: Date.now(),
      retry: function () { forceNormal = true; $(ext === '.pdf' ? '#btnPdf' : '#btnSave').click(); } });
    else { forceNormal = false; open = picker().then(function (h) { return { handle: h }; }); }
    return open.then(function (x) {
      return util.writeVerified(x.handle, blob, { pdf: ext === '.pdf' }).then(function (r) { lastWritten = r; lastFolder = x.folder ? x.folder.label + (x.folder.shortened ? ', under the shorter name \u201c' + x.folder.shortened.to + '\u201d (the full name was too long for Windows)' : '') : (handle ? lastFolder : null); return x.folder && x.folder.old && FU ? FU.dropOld(x.folder).then(function (gone) { if (!gone) lastFolder += '; the old file \u201c' + x.folder.old + '\u201d could not be removed: delete it yourself, so there is only one'; return x.handle; }) : x.handle; }, function (e) { if (x.folder) FU.failed(x.folder); throw e; });
    });
  }
  function saveFailed(e, blob, name) {
    if (!e || e.name === 'AbortError') return false;
    download(blob, name); toast(util.saveFailText(name, e, true), 20000);
    return true;
  }
  /* Studio 3.7 (item 7): the day THIS review started (the earliest of the meeting, the Fact Find's Date completed and the overview date; else today), as yyyymmdd */
  function reviewStartKey() {
    var h = state.header, f = state.factFind && state.factFind.facts && state.factFind.facts.header, ks = [h.meetingDate, f && f.date, h.overviewDate].map(function (x) { var d = schema.parseDMY(x); return d ? d.y * 10000 + d.m * 100 + d.d : 0; }).filter(Boolean);
    if (ks.length) return Math.min.apply(null, ks);
    var t = new Date(); return t.getFullYear() * 10000 + (t.getMonth() + 1) * 100 + t.getDate();
  }
  function currentBase() { return fileBase && !schema.sitamahName(fileBase) ? fileBase : store.fileName(state); }          // Studio 3.7 (item 6): never Sitamah's name
  function readBack(h, text) {
    if (!h || !h.getFile) return Promise.resolve('unchecked');
    return h.getFile().then(function (f) { return f.text(); }).then(function (t) { return t === text ? 'ok' : 'different'; }, function () { return 'unchecked'; });
  }
  /* Fact Find 6.2 / Studio 3.6 (Paul, 03/12/2026): Save writes what the documents PROVE into the linked Fact Find file first (store.ffWriteBack: no button, nothing Paul typed or ticked is replaced, a clash is an amber check), renamed
     "... - updated dd.mm.yy" in the folder it came from; then the overview itself, "WR Overview - (Surname, Name) - updated dd.mm.yy.json", renamed in its own folder (1. Overview\<year>). One file each: no copies. */
  function ovJsonName() { var R = window.FF && FF.review; return R ? R.ovName(state.header.sname, state.header.fname, schema.todayDMY()) : currentBase(); }
  function writeBackFF() {
    var FU = window.FF && FF.foldersUI, R = window.FF && FF.review;
    if (!ffText || !ffHandle || !FU || !FU.saveRenamed || state.newer) return Promise.resolve(null);
    if (FU.ownedBy) return FU.ownedBy(ffHandle, folderInfo()).then(function (o) { if (o === 'no') return { error: 'the linked Fact Find (' + ffHandle.name + ') is another client\u2019s; link this client\u2019s Fact Find' }; return writeBackNow(FU); });          // Studio 3.10.4
    return writeBackNow(FU);
  }
  function writeBackNow(FU) { var R = window.FF && FF.review;
    var snap = []; [].concat(state.blocks.policies.items, state.blocks.investments.items, state.blocks.group.items).forEach(function (it) { snap.push([it, it.ffKey, it.notInFF]); });
    /* the Fact Find is read again from its file first: what was typed in the Fact Find since it was linked is never written over */
    return Promise.resolve(ffHandle.getFile ? ffHandle.getFile().then(function (f) { return f.text(); }, function () { return ffText; }) : ffText).then(function (fresh) {
    try { JSON.parse(fresh); ffText = fresh; } catch (e) { /* keep the linked text */ }
    var wb; try { wb = store.ffWriteBack(state, ffText, schema.todayDMY()); } catch (e) { return { error: e.message || String(e) }; }
    if (!wb.text) return { wb: wb };
    var j = JSON.parse(wb.text), name = (R ? R.ffName(j, schema.todayDMY()) : (state.factFind && state.factFind.file || 'Fact Find').replace(/\.json$/i, '')) + '.json';
    return FU.saveRenamed(ffHandle, name, new Blob([wb.text], { type: 'application/json' }), { names: folderInfo() }).then(function (r) {
      ffHandle = r.handle; ffText = wb.text; if (state.factFind) { state.factFind.file = r.handle.name; try { state.factFind.facts = store.factsFrom(j); } catch (e) { /* the facts stay as they were */ } }
      state.history = (state.history || []).concat([{ when: new Date().toISOString(), what: 'Wrote ' + wb.changes.length + (wb.changes.length === 1 ? ' change' : ' changes') + ' into the Fact Find' + (wb.added ? ' (' + wb.added + ' new ' + (wb.added === 1 ? 'row' : 'rows') + ')' : ''), old: '', new: r.handle.name, from: 'Save', batch: '' }]).slice(-300);
      return { wb: wb, r: r };
    }, function (e) {
      snap.forEach(function (x) { x[0].ffKey = x[1]; x[0].notInFF = x[2]; });          // the Fact Find was not written: the overview keeps no link to a row that is not there
      return { error: (e && e.message) || 'could not be written', wb: wb };
    });    });
  }
  /* Studio 3.9.3 (Paul 05/12, item 5): the Presentation's Fact Find panel saves here. The SAME linked file is written (renamed in place "- updated dd.mm.yy" in its own folder, never copied; the old name removed by
     saveRenamed), then the overview is filled from it straight away (fillFromFactFind: a figure a document gives still wins), and the client's other open tabs are told (filesync). Resolves { name, changes } or rejects. */
  function saveFactFindText(text) {
    var FU = window.FF && FF.foldersUI, R = window.FF && FF.review, j;
    try { j = JSON.parse(text); } catch (e) { return Promise.reject(new Error('the changed Fact Find is not valid')); }
    if (!ffHandle || !FU || !FU.saveRenamed) return Promise.reject(new Error('the Fact Find file is not linked from the client\u2019s folder (Link Fact Find… at the top of the Studio)'));
    var name = (R ? R.ffName(j, schema.todayDMY()) : (state.factFind && state.factFind.file || 'Fact Find').replace(/\.json$/i, '')) + '.json';
    return FU.saveRenamed(ffHandle, name, new Blob([text], { type: 'application/json' }), { names: folderInfo() }).then(function (r) {
      ffHandle = r.handle; ffSeen = Math.max(ffSeen, Date.now());
      fillFactFind(text, r.handle.name, true);
      if (FS && r.handle) { var frec = FS.record('factfind', ovWho(), r.handle.name, 'overview', r.handle); if (frec) ffSeen = frec.at; }
      return { name: r.handle.name, handle: r.handle };
    });
  }
  /* Studio 3.9.4 (Paul 05/12, item 1a): a quote's status chosen on its badge in the Presentation. The choice is the Studio's own (store.setStatusChoice), so the Studio redraws the same way, and the overview is saved straight away
     into the SAME file (renamed in place "- updated dd.mm.yy" by saveRenamed, never copied), as the Fact Find panel saves. Only the overview file is written. Resolves { name, history, prev } or rejects (the change stays on the
     screen, unsaved, with the reason). prev: what the quote said before, so the Presentation can undo it. */
  function quotePath(id) { var out = null; schema.QUOTE_KINDS.forEach(function (k) { var b = schema.blockOfQuote[k]; (state.blocks[b].quotes || []).forEach(function (q, i) { if (q.id === id) out = 'blocks.' + b + '.quotes.' + i; }); }); return out; }
  function saveOverviewOnly() {
    var FU = window.FF && FF.foldersUI;
    if (state.newer) return Promise.reject(new Error('this file was made by a newer version, so it is read-only here'));
    if (!fileHandle || !FU || !FU.saveRenamed) return Promise.reject(new Error('the overview was not opened from the client’s folder: press Save in the Studio once'));
    if (FU.ownedBy) return FU.ownedBy(fileHandle, folderInfo()).then(function (o) { if (o === 'no') throw new Error('the overview file open is another client\u2019s: press Save in the Studio once'); return saveOverviewNow(FU); });          // Studio 3.10.4
    return saveOverviewNow(FU);
  }
  function saveOverviewNow(FU) {
    var name = ovJsonName() + '.json', text = store.toJSON(state), blob = new Blob([text], { type: 'application/json' });
    return FU.saveRenamed(fileHandle, name, blob, { names: folderInfo() }).then(function (r) {
      fileHandle = r.handle; fileBase = r.handle.name.replace(/\.json$/i, ''); lastFolder = r.label ? r.label + (r.shortened ? ', under the shorter name \u201c' + r.shortened.to + '\u201d (the full name was too long for Windows)' : '') : lastFolder; rememberHandle(r.handle);
      return readBack(r.handle, text).then(function (v) {
        if (v === 'different') throw new Error('the saved file does not match the overview');
        dirty = false; onDisk = v === 'ok'; lastSaved = new Date(); saveDraft(); refreshChrome(); redraw();
        if (FS) { var orec = FS.record('overview', ovWho(), r.handle.name, 'overview', r.handle); if (orec) loadedAt = syncSeen = orec.at; }
        return { name: r.handle.name, handle: r.handle };
      });
    });
  }
  /* Studio 3.10.3 (item 4b): the quotes of the same group the acceptance set to Not accepted, said in one line with an Undo; true when something was flipped or the quote became a second policy by itself */
  var autoById = {};
  function autoNote(a) {
    if (!a) return false;
    if (a.second) { toast(check.qLabel(a.quote) + ' is accepted as a second policy alongside the one already accepted: nothing else was changed.', 9000); return true; }
    if (!a.flipped.length) return false;
    autoById[a.quote.id] = a;
    toastLinks('Set to Not accepted because ' + check.qLabel(a.quote) + ' was accepted: ' + a.flipped.map(function (f) { return check.qLabel(f.q); }).join(', ') + '.', [{ text: 'Undo', fn: function () { store.undoAuto(a); delete autoById[a.quote.id]; dirty = true; onDisk = false; touch(); redraw(); } }], 12000);
    return true;
  }
  function setQuoteStatus(id, choice, prev) {
    var path = quotePath(id), q = path && store.findQuote(state, id); if (!q) return Promise.reject(new Error('that quote is no longer in the overview'));
    var before = { status: q.status, uw: q.uw === undefined ? undefined : q.uw, statusBy: q.statusBy };
    if (prev) { q.status = prev.status; if (prev.uw === undefined) delete q.uw; else q.uw = prev.uw; if (prev.statusBy === undefined) delete q.statusBy; else q.statusBy = prev.statusBy; if (autoById[id]) { store.undoAuto(autoById[id]); delete autoById[id]; } }
    else if (!store.setStatusChoice(state, path, choice)) return Promise.reject(new Error('that status cannot be set on this quote'));
    else autoNote(store.takeAuto());          // Studio 3.10.3 (item 4b): the Presentation's choice flips the same quotes, and its own Undo puts them back
    touch(); redraw();
    var hist = calc.quoteRole(state, q).role === 'history';
    return saveOverviewOnly().then(function (r) { return { name: r.name, history: hist, prev: before }; }, function (e) { e.prev = before; e.history = hist; throw e; });
  }
  function ffSayText(res) {
    if (!res) return '';
    if (res.error) return ' The Fact Find could not be updated (' + res.error + '): nothing in it changed.';
    var wb = res.wb, n = wb.changes.length, c = wb.clashes.length, FU = FF.foldersUI;
    return (n ? ' ' + FU.renamedText(res.r, 'The Fact Find (' + n + (n === 1 ? ' change' : ' changes') + (wb.added ? ', ' + wb.added + ' new ' + (wb.added === 1 ? 'row' : 'rows') : '') + ')') : ' The Fact Find already says what the documents prove.') + (c ? ' ' + c + (c === 1 ? ' figure differs' : ' figures differ') + ' from what was typed in the Fact Find: see Checks.' : '');
  }
  /* Studio 3.10.4 (Fix Skills chat, 08/12): Save never writes one client's file into another client's folder. A remembered file (the one opened or saved before) is used only when it is THIS client's (its folder, else the client in
     its name); otherwise it is let go and the Save finds this client's folder as a first Save does (or the Save window, with the reason). */
  function ownGuard() {
    var FU = window.FF && FF.foldersUI; if (!fileHandle || !FU || !FU.ownedBy) return Promise.resolve();
    return FU.ownedBy(fileHandle, folderInfo()).then(function (o) { if (o === 'no') { var h = fileHandle; fileHandle = null; fileBase = ''; lastFolder = null; rememberHandle(null); toast(FU.otherText(h), 9000); } }, function () { /* nothing known: as before */ });
  }
  /* Studio 3.10.19 (item u, Paul's answer 1 = B): on Save, a cover with no client text yet gets a draft from a Claude reading of its own facts and notes (facts only); the draft is amber (unapproved) until Paul ticks Approve.
     No key, reading switched off or a reading that fails: nothing is drafted and the Save goes on (said in one line). At most 15 drafts on one Save. */
  var CT_MAX = 15;
  function draftClientTexts() {
    var key = aiKey(); if (state.newer || !aiOn() || !key.apiKey) return Promise.resolve(0);
    var todo = calc.clientCovers(state).filter(function (c) { return D.needsClientDraft(c.item, state, c.block); }).slice(0, CT_MAX);          /* Studio 3.10.22 (D): an unapproved draft that is too long or holds a figure is drafted again; an approved one never */
    if (!todo.length) return Promise.resolve(0);
    var made = 0, failed = 0;
    toast('Drafting the client text of ' + todo.length + (todo.length === 1 ? ' cover' : ' covers') + '…', 4000);
    return todo.reduce(function (pr, c) { return pr.then(function () { return D.draftClientText({ apiKey: key.apiKey, model: key.model, state: state, item: c.item, block: c.block }).then(function (r) { if (D.setClientDraft(c.item, r.text)) made++; }, function () { failed++; }); }); }, Promise.resolve())
      .then(function () { if (made) { dirty = true; check.settleAll(state); } if (failed) toast('The client text of ' + failed + (failed === 1 ? ' cover' : ' covers') + ' could not be drafted now: the Save goes on; it is tried again on the next Save.', 6000); return made; });
  }
  /* Studio 3.10.20 (the Fix Skills chat, 11/12: a Save wrote the Fact Find and not the overview, and said nothing): Chrome shows a file's permission prompt only straight after a click; the client-text drafts and the Fact Find
     write-back can take that long, so the write permission of the overview file and of the linked Fact Find is asked for at the click, before anything else. A refusal is said by the Save itself. */
  function askWrite(hs) {
    return hs.filter(function (h) { return h && h.queryPermission && h.requestPermission; }).reduce(function (pr, h) {
      return pr.then(function () { return Promise.resolve(h.queryPermission({ mode: 'readwrite' })).then(function (q) { return q === 'prompt' ? h.requestPermission({ mode: 'readwrite' }) : q; }).catch(function () { return null; }); });
    }, Promise.resolve());
  }
  /* Studio 3.10.20: what Save says when the overview file was NOT written (any reason, a closed prompt or Save window too): said in red, with what happened to the Fact Find; the work stays in the page, unsaved */
  function notWrittenText(e, ffRes, downloaded) {
    var said = e && e.message ? String(e.message).replace(/\.\s*$/, '') : '';
    return 'The overview file was NOT written' + (e && e.name === 'AbortError' ? ' (the permission or Save window was closed, or Chrome stopped the write' + (said ? ': ' + said : '') + ')' : said ? ' (Chrome said: ' + said + ')' : '') + '.' +
      (ffRes && ffRes.r && ffRes.r.handle ? ' The Fact Find WAS updated (' + ffRes.r.handle.name + ').' : '') + (downloaded ? ' A copy of the overview is in your Downloads folder.' : '') + ' Your work is kept in this page: press Save again.';
  }
  /* Studio 3.10.22 (C): the rename to today's name is prepared AT the click (connected folders asked, or the Save window opened), before the client-text drafts and the Fact Find write-back take the click's time away */
  function prepRename(forceAs) {
    var FU = window.FF && FF.foldersUI;
    if (forceAs || state.newer || !fileHandle || !FU || !FU.prepareRename) return Promise.resolve(null);
    return FU.prepareRename(fileHandle, ovJsonName() + '.json', folderInfo()).catch(function () { return null; });
  }
  /* Studio 3.10.33 (Paul's YES 13/12 15:41, relayed by the Fix Skills chat): item 10 back ON: after a verified Save the older overview JSON of the same client and review year in that folder is deleted, and the Save message says so (3.10.32 shipped it OFF) */
  var ONE_OVERVIEW_ON = true;
  function saveJson(forceAs) { var prep = null; return prepRename(forceAs).then(function (p) { prep = p; return askWrite(forceAs ? [] : [fileHandle, ffHandle]); }).then(ownGuard).then(function () { return saveJsonNow(forceAs, prep); }); }
  function saveJsonNow(forceAs, prep) {
    if (state.newer) { toast('This file was made by a newer version, so it is read-only here.', 6000); return Promise.resolve(); }
    var FU = window.FF && FF.foldersUI;
    return draftClientTexts().then(function () { return forceAs ? null : writeBackFF(); }).then(function (ffRes) {
      var name = (forceAs ? currentBase() : ovJsonName()) + '.json', text = store.toJSON(state), blob = new Blob([text], { type: 'application/json' }), renamed = null;
      var go = !forceAs && fileHandle && FU && FU.saveRenamed ? FU.saveRenamed(fileHandle, name, blob, { names: folderInfo(), prep: prep }).then(function (r) { renamed = r; lastFolder = r.label ? r.label + (r.shortened ? ', under the shorter name \u201c' + r.shortened.to + '\u201d (the full name was too long for Windows)' : '') : lastFolder; return r.handle; }) : writeFile(blob, name, 'Client Overview', '.json', forceAs ? null : fileHandle, 'overview-data', fileHandle, { auto: !forceAs });
      return go.then(function (h) {
        if (h) { fileHandle = h; fileBase = h.name.replace(/\.json$/i, ''); rememberHandle(h); } else if (!fileBase) fileBase = name.replace(/\.json$/i, '');
        return readBack(h, text).then(function (v) {
          if (v === 'different') { refreshChrome(); toast('The saved file does not match the overview, so your work is still kept here. Try Save again.', 7000); return; }
          dirty = false; onDisk = v === 'ok'; lastSaved = new Date(); saveDraft(); refreshChrome(); redraw();
          if (FS && h) { var orec = FS.record('overview', ovWho(), h.name, 'overview', h); if (orec) loadedAt = syncSeen = orec.at; if (ffRes && ffRes.r && ffRes.r.handle) { var frec = FS.record('factfind', ovWho(), ffRes.r.handle.name, 'overview', ffRes.r.handle); if (frec) ffSeen = frec.at; } }          // 3.6.1: the client's other open tabs (the Fact Find too) show this save
          var msg = (renamed && (renamed.renamed || renamed.kept) ? FU.renamedText(renamed, 'The overview') : lastFolder ? 'Saved to ' + lastFolder + '. Wrong folder? Use Save as…' : 'Saved.') + ffSayText(ffRes);
          toast(msg, lastFolder || ffRes ? 12000 : 0);
          /* Studio 3.10.32 (item 10): ONE overview file per review: another copy of THIS client's overview of the SAME review in that folder (an older 'updated dd.mm.yy' left beside it) is removed once this one is written and read back */
          if (ONE_OVERVIEW_ON && !forceAs && v === 'ok' && h && FU && FU.oneOverview) return FU.oneOverview(h, folderInfo(), schema.yearOf(state), text).then(function (gone) { if (gone && gone.length) toast(msg + ' The older copy ' + gone.join(', ') + ' of this review was removed (one overview file per review).', 14000); }).catch(function () { /* nothing removed */ });
        });
      }).catch(function (e) {          /* Studio 3.10.20: never silent: every failure, a closed prompt or Save window included, says the overview was NOT written (and whether the Fact Find was) */
        var aborted = !e || e.name === 'AbortError';
        if (!aborted) { download(blob, name); if (!forceAs && fileHandle) { fileHandle = null; lastFolder = null; rememberHandle(null); } }
        dirty = true; onDisk = false; saveDraft(); refreshChrome();
        toastBad(aborted ? notWrittenText(e, ffRes, false) : util.saveFailText(name, e, true) + ' ' + notWrittenText(e, ffRes, true), 20000);
      });
    });
  }
  function pdfName() { return ovJsonName() + '.pdf'; }          // Studio 3.7 (item 6): the PDF has the overview's own name, never Sitamah's "WR Overview - dd.mm.yy - (...)"
  function makePdf() { return OV.pdf.build(state); }
  /* The PDF goes beside the saved file (the same year folder); a first PDF finds the client's folder like a first Save. */
  function savePdf() { return ownGuard().then(savePdfNow); }
  function savePdfNow() {
    var blob = makePdf().output('blob');
    writeFile(blob, pdfName(), 'PDF document', '.pdf', null, 'overview-pdf', fileHandle, { auto: true, sibling: fileHandle })
      .then(function () { toast((lastWritten && lastWritten.checked ? 'PDF saved and checked (' + util.formatSize(lastWritten.size) + ').' : 'PDF saved.') + (lastFolder ? ' Saved in ' + lastFolder + '.' : ''), lastFolder ? 9000 : 0); drawMeta(); })
      .catch(function (e) { saveFailed(e, blob, pdfName()); });
  }
  function previewPdf() {
    var blob = makePdf().output('blob'), url = URL.createObjectURL(blob), w = window.open(url, '_blank');
    if (!w) download(blob, pdfName());
  }
  function openFile(file, handle) {
    var r = new FileReader();
    r.onload = function () { openText(r.result, file.name, handle); };
    r.readAsText(file);
  }
  function openText(text, fname, handle) {
    var file = { name: fname }, r = { result: text };
    (function () {
      try {
        newTicket(); closeAll(); state = store.fromJSON(r.result); var healed = check.settleAll(state); fileHandle = handle || null; ffHandle = null; ffText = null; delete autoLinked[clientKey()];          /* Studio 3.10.46 (3): the previous client's linked Fact Find is dropped; this client's own is linked below (as on Load) */ lastFolder = null; fileBase = file.name.replace(/\.json$/i, ''); dirty = false; onDisk = true; cur = CLIENT; loadedAt = Date.now(); progClear(); rememberHandle(handle || null); saveDraft(); redraw();
        var tidy = [state.dups ? state.dups + (state.dups === 1 ? ' extra copy of a quote was' : ' extra copies of a quote were') + ' removed (each quote is kept once)' : '', state.flattened ? state.flattened + (state.flattened === 1 ? ' policy of another insurer was' : ' policies of other insurers were') + ' put into one row with its benefits' : '', healed ? 'older quote lines were brought up to date (checked by the quote, no empty income portions, no life cover on the additional expense line)' : ''].filter(Boolean).join('; ');
        if (tidy) { dirty = true; onDisk = false; saveDraft(); refreshChrome(); }
        if (!state.newer) autoLink();
        toast(state.newer ? 'Opened ' + file.name + ' read-only: it was made by a newer version.' : 'Opened ' + file.name + (tidy ? '. ' + tidy.charAt(0).toUpperCase() + tidy.slice(1) + '; save to keep it.' : ''), state.newer ? 7000 : tidy ? 9000 : 3500);
      } catch (e) { toast(e.message || 'Could not open that file.', 6000); }
    })();
  }
  function chooseFile() {
    if (!window.showOpenFilePicker) { $('#fileIn').click(); return; }
    window.showOpenFilePicker({ id: 'overview-data', types: [{ description: 'Client Overview', accept: { 'application/json': ['.json'] } }] })
      .then(function (hs) { return hs[0].getFile().then(function (f) { openFile(f, hs[0]); }); })
      .catch(function (e) { if (e && e.name !== 'AbortError') toast('Could not open: ' + e.message); });
  }
  /* Fill from Fact Find: the client's saved Fact Find (or the one on screen, through the hand-over) is read, never changed. */
  /* ---------- Studio 3.0 (docs/OVERVIEW-STUDIO-SPEC.md section 13): ONE client, linked to its Fact Find ----------
     The overview reads the client's newest Fact Find from the connected folders by itself when they are already allowed (Paul, answer f), otherwise with one click on "Link Fact Find…"; the header says "Fact Find <date> linked".
     What the client WANTS and NEEDS flows from the Fact Find (automatic); what the client HAS goes back only through Update Fact Find, which changes nothing until Paul ticks Accept. */
  var ffText = null, autoLinked = {};
  function clientKey() { return calc.norm(state.header.sname) + '|' + calc.norm(state.header.fname); }
  function paintFFLink() {
    var el = $('#ffLink'); if (!el) return;
    var ff = state.factFind, d = ff && ff.facts && ff.facts.header && ff.facts.header.date;
    el.innerHTML = ff && ff.file ? '<span class="fflinked" title="' + esc(ff.file) + '">Fact Find ' + esc(d || '') + ' linked</span>' + (ffText ? '' : ' <button type="button" class="lnk" id="btnLinkFF">Link again&hellip;</button>') : '<button type="button" class="btn ghost small" id="btnLinkFF">Link Fact Find&hellip;</button>';
    var b = $('#btnLinkFF'); if (b) b.onclick = function () { linkFactFind(true); };
    paintOtherForms();
  }
  function linkFactFind(ask) {
    var FU = window.FF && FF.foldersUI;
    if (!state.header.sname || !FU || !FU.factFindFile) { if (ask) chooseFactFind(); return Promise.resolve(null); }
    return FU.factFindFile({ kind: 'factfind', sname: state.header.sname, fname: state.header.fname }, !!ask).then(function (r) {
      if (!r || !r.text) { if (ask) { toast(r && r.reason === 'nofile' ? 'The client\u2019s 2. Fact Find folder holds no Fact Find file yet: choose it yourself.' : 'The client\u2019s Fact Find was not found in the connected folders: choose it yourself.', 7000); chooseFactFind(); } return null; }
      ffHandle = r.handle; ffSeen = Math.max(ffSeen, Date.now());          // 3.6.1: the Fact Find read now: a save told before this is already in it
      var j = null; try { j = JSON.parse(r.text); } catch (e) { return null; }
      var same = state.factFind && state.factFind.file === r.name && state.factFind.facts && !store.diffFacts(state.factFind.facts, store.factsFrom(j));
      if (same) { ffText = r.text; paintFFLink(); } else fillFactFind(r.text, r.name, !ask);
      return r;
    }, function () { if (ask) chooseFactFind(); return null; });
  }
  function autoLink() { if (!state.header.sname || autoLinked[clientKey()]) return; autoLinked[clientKey()] = true; linkFactFind(false); }
  /* Other forms (spec 13.1): the Fact Find, the Risk Application and the Investment Application all open THIS client. The applications take the client the way they do from the Fact Find (?from=factfind); the Fact Find opens this
     client's own file (?from=studio) and asks first when it has another client open. */
  function paintOtherForms() {
    var on = !!ffText, a = $('#linkFF'), b = $('#linkSR'), c = $('#linkCS');
    if (a) a.setAttribute('href', on ? 'index.html?from=studio' : 'index.html');
    [b, c].forEach(function (x) { if (x) x.setAttribute('href', (x.getAttribute('data-base') || x.getAttribute('href').split('?')[0]) + (on ? '?from=factfind' : '')); });
  }
  function handOver(e) {
    var t = e.target.closest('#linkFF, #linkSR, #linkCS'); if (!t) return;
    var HF2 = window.FF && FF.handover, name = (state.factFind && state.factFind.file) || '';
    if (!ffText || !HF2) { toast('This client\u2019s Fact Find is not linked yet: use Link Fact Find… (at the top) first, so the page opens with this client.', 8000); return; }
    if (t.id !== 'linkFF') { HF2.send(ffText, name); return; }
    /* Studio 3.6 (linked opening, Paul 03/12/2026): the overview is saved first by itself (its Save writes the Fact Find), then the Fact Find opens THIS client's current file from the folder, never an old draft and never a picker */
    if (!dirty) { HF2.sendFull(ffText, name); return; }
    e.preventDefault(); var w = window.open('about:blank', '_blank');
    saveJson(false).then(function () { HF2.sendFull(ffText, (state.factFind && state.factFind.file) || name); if (w) w.location.href = 'index.html?from=studio'; else window.open('index.html?from=studio', '_blank'); });
  }
  /* Studio 3.6: the Update Fact Find button and dialog are gone: Save writes what the documents prove into the linked Fact Find by itself (writeBackFF above). */
  function fillFactFind(text, name, quiet) {
    try { ffText = text;
      checksOpen = false; checksInner = false; var rep = store.fillFromFactFind(state, text, name); check.settleAll(state); touch(); redraw(); checkPass(); readFactNotes();
      var bits = [];
      if (rep.added) bits.push(rep.added + (rep.added === 1 ? ' item' : ' items') + ' added');
      if (rep.updated) bits.push(rep.updated + ' brought up to date');
      toast((bits.length ? 'From the Fact Find: ' + bits.join(', ') + '. Each waits for its document.' : 'Nothing new to fill from the Fact Find.') + (!rep.first && rep.changed ? ' The Fact Find changed: ' + rep.changed + (rep.changed === 1 ? ' item.' : ' items.') : '') +
        (rep.kept.length ? ' Left as typed: ' + rep.kept.join(', ') + '.' : ''), 9000);
      return rep;
    } catch (e) { if (!quiet) toast(e.message || 'Could not read that Fact Find.', 6000); return null; }
  }
  function chooseFactFind() {
    if (!window.showOpenFilePicker) { $('#ffIn').click(); return; }
    window.showOpenFilePicker({ id: 'fact-find-data', types: [{ description: 'Fact Find', accept: { 'application/json': ['.json'] } }] })
      .then(function (hs) { return hs[0].getFile().then(function (f) { ffHandle = hs[0]; var r = new FileReader(); r.onload = function () { fillFactFind(r.result, f.name); }; r.readAsText(f); }); })
      .catch(function (e) { if (e && e.name !== 'AbortError') toast('Could not open: ' + e.message); });
  }
  function newOverview() {
    if (dirty && !window.confirm('Start a new overview? Changes you have not saved will be lost.')) return;
    newTicket(); closeAll(); state = store.blank(); fileHandle = null; ffHandle = null; fileBase = ''; rememberHandle(null); lastFolder = null; dirty = false; onDisk = true; lastSaved = null; cur = CLIENT; progClear(); saveDraft(); redraw();
  }

  /* The next review: this overview's client, policies, group benefits, investments and other cover carry over (each to be checked); the quotes start empty. Last year's file is not touched, so it must be saved first. */
  function newReview() {
    if (state.newer) { toast('This overview was made by a newer version of the page: a review cannot be started from it here.', 6000); return; }
    if (dirty) { toast('Save this overview first, so that last year\'s file is kept as it is.', 6000); return; }
    if (!window.confirm('Start the next review from this overview?\n\nThis overview stays as it is. The new one carries over the client, the policies, group benefits, investments and other cover (each marked to be checked against the latest schedule or statement); the quotes (the new FNA replaces last year\'s), the proposals and the documents start empty. Its date is today.')) return;
    var r = store.startReview(state, schema.todayDMY()), c = r.carried;
    closeAll(); state = r.state; fileHandle = null; ffHandle = null; fileBase = ''; rememberHandle(null); lastFolder = null; dirty = true; onDisk = false; lastSaved = null; cur = CLIENT; saveDraft(); redraw();
    toast('The next review is started: ' + (c.policies + c.group + c.investments + c.other + c.goals) + ' items carried over from the overview of ' + (state.header.previous.date || 'last year') + ' (last year\u2019s quotes are kept as History), waiting for the latest documents. Save it to make its own file.', 9000);
    nextFactFindFromStudio();
  }
  /* Start next review (Fact Find 6.2 / Studio 3.6): next year's Fact Find is made too, in "2. Fact Find\<year>", from the linked one (stable facts carried, each amber; meeting-only answers empty). Last year's Fact Find is not touched. */
  function nextFactFindFromStudio() {
    var R = window.FF && FF.review, FU = window.FF && FF.foldersUI; if (!R || !FU || !FU.reviewDir || !ffText) return Promise.resolve(null);
    var t = schema.todayDMY(), nj = R.nextFactFind(JSON.parse(ffText), null, t), yr = nj.review.year, text = JSON.stringify(nj, null, 2), name = R.ffName(nj, t) + '.json', oldH = ffHandle;
    return FU.reviewDir(oldH, { kind: 'factfind', sname: state.header.sname, fname: state.header.fname }, yr).then(function (dir) {
      if (!dir) { toast('Next year\u2019s Fact Find was not made: the client\u2019s 2. Fact Find folder could not be reached. Start it from the Fact Find (Start next review).', 9000); return null; }
      return dir.handle.getFileHandle(name, { create: true }).then(function (h) { return util.writeVerified(h, new Blob([text], { type: 'application/json' }), {}).then(function () { return h; }); }).then(function (h) {
        ffHandle = h; ffText = text; if (state.factFind) { state.factFind.file = h.name; try { state.factFind.facts = store.factsFrom(nj); } catch (e) { /* kept */ } }
        if (FS) { var nrec = FS.record('factfind', ovWho(), h.name, 'overview', h); if (nrec) ffSeen = nrec.at; }
        toast('Next year\u2019s Fact Find is made in ' + dir.label + ' (' + h.name + '): every answer carried from last review is amber, to confirm.', 9000); return h;
      });
    }).catch(function (e) { toast('Next year\u2019s Fact Find could not be made (' + (e && e.message || 'unknown') + ').', 9000); return null; });
  }

  /* ---------- small drawing helpers ---------- */
  function fmtIn(v) {
    if (v === 'N/A') return v;
    if (v === 'Not found' || v === calc.NOT_ON_DOC) return calc.NOT_ON_DOC;                                  // Studio 3.0 (spec 4.1): never "Not found" in a figure box
    if (!calc.isNum(v)) return '';
    var whole = Math.abs(v - Math.round(v)) < 0.005, s = whole ? String(Math.round(v)) : v.toFixed(2), p = s.split('.');
    p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','); return p.join('.');
  }
  /* Every rand amount shows its R and every percentage its % (Paul, 22 November); typing "1000" or "3" is fine, the box tidies it when it is left. */
  var PREM_PATH = /\.(premium|employer|employee)$|^blocks\.(investments|group|proposed)\.items\.\d+\.monthly$/;          // Studio 3.1: premiums and monthly contributions show two decimals in their boxes too
  function dispIn(v, kind, path) {
    if (v === 'Not found') return calc.NOT_ON_DOC;          // Studio 3.1: never "Not found" in a box
    if (kind === 'money' && calc.isNum(v) && path && PREM_PATH.test(path)) return calc.fmtPrem(v);
    if (kind === 'money') return calc.isNum(v) ? calc.fmtPrem(v) : fmtIn(v);          // Studio 3.10 (item 6): two decimals in every rand box too
    if (kind === 'pct') return calc.isNum(v) ? calc.fmtPct(v) : fmtIn(v);          /* Studio 3.10.9 (audit fault 5): 3.5%, never 3.50 */
    return kind === 'num' ? fmtIn(v) : (v == null ? '' : String(v));
  }
  /* A removed row says so, with Undo, for about 10 seconds (Paul, 22 November); after that the notice goes. */
  function fresh(path) { return !!recent[path] && Date.now() - recent[path] < NOTICE_MS; }
  function sweepNotices() { document.querySelectorAll('[data-notice]').forEach(function (el) { if (!fresh(el.getAttribute('data-notice'))) el.remove(); }); }
  function markRemoved(path) { recent[path] = Date.now(); setTimeout(sweepNotices, NOTICE_MS + 150); }
  /* Studio 3.2 (item 1): every See more card and fold starts CLOSED: on load, on a restored or opened file and when the page changes; the adviser opens what he wants */
  function closeAll() { openSet = {}; keepOpen = {}; }
  function isOpen(key) { return openSet[key] === undefined ? (/^rep:/.test(key) ? false : openDefault) : !!openSet[key]; }          // Studio 3.10.21: a quote replaced by its counter offer stays folded until See more
  /* A fold inside a card (Correct by hand, Add the underwriter's e-mail) keeps the way the adviser left it across a redraw (typing in it redraws the page); `dflt` is what it does until he has touched it. */
  var keepOpen = {}, allOpen = false, uwText = {}, uwMsg = {}, uwPending = null;
  function foldOpen(key, dflt) { return keepOpen[key] !== undefined ? keepOpen[key] : (allOpen || !!dflt); }                 // folded unless the adviser (or a document just read) opened it
  function seeBtn(key) { var o = isOpen(key); return '<button type="button" class="see' + (o ? ' open' : '') + '" data-see="' + esc(key) + '" aria-expanded="' + o + '">' + (o ? 'See less' : 'See more') + '</button>'; }
  /* The ACI as 1 to 3 short points (round 4): the whole wording is the hover text. */
  function aciHTML(x) { var full = calc.fmtAci(x); return full ? (full.length > 40 ? '<span class="acil" title="' + esc(full) + '">' + esc(full) + '</span>' : esc(full)) : ''; }          /* Studio 3.4: a long wording is clamped to four lines, the whole wording on hover */          // Studio 3.4 (fault 2): the ACI is the document's own words only, never points built from the base increase
  function aciShow(x) { var h = aciHTML(x); return h ? '<span class="aci">' + h + '</span>' : '<span class="none">&ndash;</span>'; }
  function viaNote() { return ''; }          /* Studio 3.5 (Paul 14:47 and 14:57): NO reference text on any quote or policy; where a figure came from is one line per document in the Checks panel */                    // where a figure the quote did not print came from
  function taLines(path, rows) { var v = store.pathGet(state, path); return '<textarea data-p="' + path + '" data-k="lines" rows="' + (rows || 3) + '" placeholder="One short point on each line (up to three)"' + (state.newer ? ' disabled' : '') + '>' + esc(Array.isArray(v) ? v.join('\n') : (v || '')) + '</textarea>'; }
  function inp(path, kind, cls, ph) {
    var v = store.pathGet(state, path), ro = state.newer ? ' disabled' : '';
    return '<input type="text" data-p="' + path + '" data-k="' + kind + '" class="' + (cls || '') + (kind === 'money' || kind === 'pct' || kind === 'num' ? ' amt' : '') + (v === 'N/A' ? ' isna' : v === 'Not found' ? ' isna notdoc' : '') + '" value="' + esc(dispIn(v, kind, path)) + '"' +
      (ph ? ' placeholder="' + esc(ph) + '"' : (kind === 'date' ? ' placeholder="dd/mm/yyyy"' : '')) + ' autocomplete="off"' + ro + '>';
  }
  /* Studio 3.2 (item 3): a policy's ONE ACI box, a fixed increase ("10% fixed") or an age-rated one ("7.5% + age rated"), as the schedule words it; the stored aci, aciText and aciPoints keys stay in the file */
  function aciBox(p, it) { return '<input type="text" data-p="' + p + '.aciText" data-k="text" class="aci1" value="' + esc(calc.fmtAci(it)) + '" placeholder="e.g. 10% fixed or 7.5% + age rated" autocomplete="off"' + (state.newer ? ' disabled' : '') + '>'; }
  function inpShow(path, kind, cls, shown, title) {
    var ro = state.newer ? ' disabled' : '', nd = shown === calc.NOT_ON_DOC;
    return '<input type="text" data-p="' + path + '" data-k="' + kind + '" class="' + (cls || '') + (kind === 'pct' || kind === 'money' ? ' amt' : '') + (nd ? ' isna notdoc' : '') + '" value="' + esc(dispIn(shown, kind, path)) + '"' + (title ? ' title="' + esc(title) + '"' : '') + ' autocomplete="off"' + ro + '>';
  }
  /* Studio 3.10.9 (audit fault 2): a figure shown as text on a closed policy card (the same wording a box would hold) */
  function roShow(v, kind, path) {
    if (v === 'N/A') return '<span class="na">N/A</span>';
    if (v === 'Not found' || v === calc.NOT_ON_DOC) return '<span class="na notdoc">' + calc.NOT_ON_DOC + '</span>';
    var t = dispIn(v, kind, path); return t === '' || t == null ? '<span class="none">&ndash;</span>' : '<span class="a ro' + (kind === 'money' || kind === 'pct' ? ' amt' : '') + '">' + esc(t) + '</span>';
  }
  /* The type box (spec 4.3): Accelerated or Standalone, Standalone unless the document says accelerated. Nothing is saved until the adviser changes it. */
  function accSel(path) {
    var v = store.pathGet(state, path), acc = v === true || v === 'true';
    return '<select data-p="' + path + '" data-k="tri"' + (state.newer ? ' disabled' : '') + '><option value="true"' + (acc ? ' selected' : '') + '>Accelerated</option><option value="false"' + (acc ? '' : ' selected') + '>Standalone</option></select>';
  }
  function sel(path, opts, kind, blank) {
    var v = store.pathGet(state, path), list = opts.map(function (o) { return typeof o === 'string' ? { id: o, l: o } : o; });
    if (v && !list.some(function (o) { return String(o.id) === String(v); })) list.push({ id: v, l: String(v) });
    return '<select data-p="' + path + '" data-k="' + (kind || 'text') + '"' + (state.newer ? ' disabled' : '') + '>' + (blank === false ? '' : '<option value="">&nbsp;</option>') +
      list.map(function (o) { return '<option value="' + esc(o.id) + '"' + (String(o.id) === String(v == null ? '' : v) ? ' selected' : '') + '>' + esc(o.l) + '</option>'; }).join('') + '</select>';
  }
  function boolSel(path, yes, no) { var v = store.pathGet(state, path); return '<select data-p="' + path + '" data-k="bool"' + (state.newer ? ' disabled' : '') + '><option value="0"' + (!v ? ' selected' : '') + '>' + esc(no) + '</option><option value="1"' + (v ? ' selected' : '') + '>' + esc(yes) + '</option></select>'; }
  function lab(text, inner, cls) { return '<label class="f' + (cls ? ' ' + cls : '') + '"><span class="l">' + esc(text) + '</span><div class="box">' + inner + '</div></label>'; }
  function stb(path) { return '<span class="stb" data-stfor="' + path + '"></span>'; }
  var STB = { empty: ['', ''], ff: ['from Fact Find, waiting for document', 'ff'], verify: ['to check', 'verify'], confirmed: ['checked', 'confirmed'] };
  var STB_SHORT = { ff: 'Fact Find', verify: 'to check', confirmed: '\u2713' };
  /* Studio 3.5.2 (item 2): every check a page counts sits on a row that page shows; a row whose own tick is green (or empty) but which a check names gets an amber "To check" chip too, so the menu's
     count is always something you can see and click. */
  function rowProblems(o) { var pr = last && last.problems ? check.realOnes(last.problems) : []; return o ? pr.filter(function (p) { return p.line === o.id || p.row === o.id; }) : []; }
  function chkChip(path, o, short) {
    var ps = rowProblems(o); if (!ps.length) return '';
    var f = ps[0], t = short ? 'to check' + (ps.length > 1 ? ' (' + ps.length + ')' : '') : 'To check' + (ps.length > 1 ? ' (' + ps.length + ')' : '') + ': ' + (f.short || f.message).replace(/\.$/, '') + (f.where ? ' - ' + f.where : '');
    return '<button type="button" class="badge verify chk' + (short ? ' short' : '') + '" data-chkrow="' + path + '" title="' + esc(ps.map(function (p) { return (p.where ? p.where + ': ' : '') + p.message; }).join('\n')) + '">' + esc(t) + '</button>' + okBtn(ps, short);
  }
  /* Studio 3.5.3 (item 2, Paul): every amber "To check" has an Accept tick; once Paul accepts it, it leaves the card and the page's count and stays only in the Checks panel as accepted by Paul */
  function keysOf(ps) { return encodeURIComponent(JSON.stringify(ps.map(check.wordsKey))); }
  function okBtn(ps, short) { return state.newer || !ps.length ? '' : '<button type="button" class="chkok' + (short ? ' short' : '') + '" data-chkok="' + keysOf(ps) + '" title="Accept: Paul has checked this. It goes from the card and the count, and stays in the Checks panel as accepted by Paul (it comes back only if the figures change)." aria-label="Accept this check">&#10003;' + (short ? '' : ' Accept') + '</button>'; }
  function acceptKeys(enc, on) { var ks = []; try { ks = JSON.parse(decodeURIComponent(enc)); } catch (e) { ks = []; } ks.forEach(function (k) { store.acceptCheck(state, k, on); }); return ks.length; }
  function badgeHTML(path, st, short, o) {
    if (st !== 'verify') { var cc = chkChip(path, o, short); if (cc) return (badgeCore(path, st, short, o) || '') + cc; }
    return badgeCore(path, st, short, o);
  }
  function badgeCore(path, st, short, o) {
    var b = STB[st] || STB.empty; if (!b[0]) return '';
    if (st === 'confirmed' && o && o.match === 'factfind') return '<span class="tickok" title="The Fact Find and the quote agree: checked by the page">&#10003;</span>';
    if (st === 'confirmed' && o && o.match === 'document') return '<span class="tickok" title="Read from the document, and no check names it: checked by the page">&#10003;</span>';          // Studio 3.1
    if (st === 'confirmed' && o && o.match === 'quote') return '<span class="tickok" title="This line is in the quote, and the quote is the document: checked by the page">&#10003;</span>';
    var rp = st === 'verify' && o ? rowProblem(o) : null;          // Studio 3.1: the chip names its check: To check: <what> - <where>
    var own = /^blocks\.other\./.test(path) && st === 'ff', label = own ? 'from Fact Find' : rp ? 'To check: ' + (rp.short || rp.message).replace(/\.$/, '') + ' - ' + rp.where : b[0], text = short ? STB_SHORT[st] : label, cls = b[1] + (short ? ' short' : ''), tip = own ? 'From the Fact Find (there is no document for this)' : b[0];
    return st === 'verify' || st === 'ff' ? '<button type="button" class="badge ' + cls + '" data-accept="' + path + '" title="' + esc(tip) + '. Click when this has been checked.">' + text + '</button>' + (rp ? okBtn(rowProblems(o), short) : '') : '<span class="badge ' + cls + '" title="' + esc(tip) + '">' + text + '</span>';
  }
  function rowProblem(o) { var pr = last && last.problems ? check.realOnes(last.problems) : []; return pr.filter(function (p) { return p.line === o.id; })[0] || pr.filter(function (p) { return !p.line && p.row === o.id; })[0] || pr.filter(function (p) { return p.row === o.id; })[0] || null; }
  function R(n) { return calc.fmtR(n); }
  function RP(n) { return calc.isNum(n) ? calc.fmtPrem(n) : calc.fmtR(n); }          // Studio 3.1: every premium and monthly contribution with two decimals (R4,850.00)
  function amt(v) { return v === 'N/A' || v === 'Not found' ? '<span class="na">' + (v === 'N/A' ? v : calc.NOT_ON_DOC) + '</span>' : (calc.isNum(v) ? '<span class="a">' + R(v) + '</span>' : '<span class="none">&ndash;</span>'); }
  function pm(v) { return calc.isNum(v) ? '<span class="a">' + R(v) + '</span><small class="pm">p.m.</small>' : amt(v); }
  function pctShow(v) { return calc.isNum(v) ? '<span class="a">' + calc.fmtPct(v) + '</span>' : (v === 'N/A' || v === 'Not found' ? '<span class="na">' + (v === 'N/A' ? v : calc.NOT_ON_DOC) + '</span>' : '<span class="none">&ndash;</span>'); }
  var PIL = schema.PILLARS;

  /* ---------- client details ---------- */
  function clientHTML() {
    /* Paul's standard settings (the ACI and the ABI of each need, the difference allowed in a check) are NOT shown any more (Paul, 23 November: they serve no purpose on the screen). They stay in the state and in the saved file
       (state.settings), and the checks still use them: a line that differs is flagged amber. */
    /* Studio 3.2 (item 7): only who the client is and the three dates, as cards like the Presentation's; the income, disability age, severe illness requested and premium budget keys stay in the file (the Fact Find fills them) */
    var card = function (icon, title, body) { return '<article class="ccard"><div class="ch"><span class="cico">' + icon + '</span><b>' + esc(title) + '</b></div><div class="cgrid">' + body + '</div></article>'; };
    return '<section class="sec ccards">' +
      card('&#128100;', 'The client', lab('First names', inp('header.fname', 'text')) + lab('Surname', inp('header.sname', 'text')) + lab('Date of birth', inp('header.dob', 'date')) + lab('Broker', inp('header.broker', 'text'))) +
      card('&#128197;', 'This overview', lab('Overview date', inp('header.overviewDate', 'date')) + lab('Date of the meeting', inp('header.meetingDate', 'date')) + lab('Astute report date', inp('header.astuteDate', 'date'))) +
      '<p class="sub">These start from the Fact Find. A figure a document gives wins over the Fact Find.</p></section>';
  }

  /* ---------- the lines of a quote or a policy ---------- */
  /* A line the checks flag (it differs from the Fact Find): the problems about it, as one text for the hover and the amber mark. */
  /* The red references a quote's terms put on a PILLAR (derived from the terms: +10% loading, Exclusion 3*): in the Loadings and exclusions row under the totals, never on a line (Paul, 25 November). */
  function refSmall(r) { return '<small class="rednote ref" title="' + (r.kind === 'loading' ? 'A premium loading from the insurer' : 'An exclusion from the insurer') + '">' + esc(r.text) + '</small>'; }
  /* ---------- Studio 3.4 (Paul, 2 December): THE STANDARD TABLE, drawn from calc.stdTable for every policy schedule, FNA, servicing quote and new quote ----------
     The same ten columns, the same row order and the same words as the PDF and the Presentation; only the content changes with the client. A cell that is not part of the need is N/A with no box. */
  var STD_COLGROUP = '<colgroup><col class="s-need"><col class="s-term"><col class="s-life"><col class="s-sev"><col class="s-lsd"><col class="s-ip"><col class="s-wait"><col class="s-aci"><col class="s-abi"><col class="s-prem"></colgroup>';
  /* Studio 3.10.8 (Paul's approved mock-up, 09/12 12:45): a POLICY's table (summary and card) has one more column, the Retrenchment protector, after the income protector; a quote's table is unchanged (golden) */
  /* Studio 3.10.13 (item 2): an all-BrightRock Personal risk policies table has no Retrenchment protector column (calc.sectionRetr); NCOL: its column count */
  function NCOL(biz) { return calc.sectionRetr(state, !!biz) ? 11 : 10; }
  function NCOLI(it) { return NCOL(calc.isBusiness(state, it)); }
  var POLNR_COLGROUP = '<colgroup><col class="s-need"><col class="s-term"><col class="s-life"><col class="s-sev"><col class="s-lsd"><col class="s-ip"><col class="s-wait"><col class="s-aci"><col class="s-abi"><col class="s-prem"></colgroup>';
  var POL_COLGROUP = '<colgroup><col class="s-need"><col class="s-term"><col class="s-life"><col class="s-sev"><col class="s-lsd"><col class="s-ip"><col class="s-retr"><col class="s-wait"><col class="s-aci"><col class="s-abi"><col class="s-prem"></colgroup>';
  function stdHeadHTML(T, pol) {
    var h = T.head, rf = function (pid) { return pol ? calc.policyTermLabels(pol, pid).map(function (x) { return '<small class="rednote ref polref" title="From the insurer\'s underwriting terms">' + esc(x) + '</small>'; }).join('') : ''; };          /* Studio 3.9 (Paul): a current policy's loadings and exclusions in small red under the pillar heading */
    return '<thead><tr><th class="need">' + esc(h.need) + '</th><th>' + esc(h.term) + '</th><th>' + esc(h.life) + rf('life') + '</th><th>' + esc(h.sev) + rf('sev') + '</th><th>' + esc(h.lsd) + '<small>' + esc(h.age) + '</small>' + rf('lsd') + '</th><th>' + esc(h.ip) + '<small>' + esc(h.age) + '</small>' + rf('ip') + '</th>' + (T.retrCol ? '<th class="retrh">' + esc(calc.RETR_LABEL) + '</th>' : '') + '<th>' + '<svg class="hg" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/></svg>' + esc(h.wait) + '</th><th>' + esc(h.aci) + '</th><th>' + esc(h.abi) + '</th><th>' + esc(h.prem) + '</th></tr></thead>';
  }
  var NA_TD = '<td class="c"><span class="na">N/A</span></td>';
  function stdRowHTML(cpath, c, T, r, k) {
    var l = r.line, i = (c.lines || []).indexOf(l), p = cpath + '.lines.' + i, n = T.rows.length;
    /* Studio 3.10.9 (the Fix Skills chat's real-file audit, fault 2): a CLOSED policy card shows its figures as text, never input boxes (See more opens the boxes) */
    var ro = !!c;          /* Studio 3.10.11 (item 9, Paul 10/12 09:58, and his own word for quotes: "Yes, make quote lines plain text and rewrite the golden"): the lines of every card, policy or quote, are plain text, never typing boxes or drop-downs */
    var inpR = function (path, kind, cls, ph) { if (!ro) return inp(path, kind, cls, ph); var v = store.pathGet(state, path); return roShow(v, kind, path); };
    var inpShowR = function (path, kind, cls, shown, title) { if (!ro) return inpShow(path, kind, cls, shown, title); return roShow(shown, kind, path); };
    var need = '<b>' + esc(r.need) + '</b>';
    if (l.type === 'child') need += '<div class="two' + (ro ? ' cname' : '') + '">' + inpR(p + '.name', 'text', '', 'Name') + inpR(p + '.sname', 'text', '', 'Surname') + '</div>';
    else if (l.type === 'debt') need += '<div class="two">' + inpR(p + '.debt', 'text', '', 'Debt') + inpR(p + '.bank', 'text', '', 'Bank') + '</div>' + (r.bankNA ? '<small class="amberline banknk">Bank not known</small>' : '') + (r.payNote ? '<small class="paynote">' + esc(r.payNote) + '</small>' : '');          /* Studio 3.5.4 (item 5); Studio 3.7 (item 5): who pays it */
    else if (l.type === 'other' && !c.kind) need = '<b class="jneed' + (r.other ? ' jother' : '') + '">' + esc(r.need) + '</b>' + (ro ? '<small class="pdesc">' + esc(calc.isJoint(c) ? (l.label || c.product || '') : (r.sub || l.label || c.product || '')) + '</small>' : inp(p + '.label', 'text', '', 'Description'));          /* Studio 3.10.9 (audit fault 2): the life's name in bold, the product or benefit small under it, as on the joint card and in the mock-up */
    else if (l.type === 'other') need = (calc.isJoint(c) ? '<b class="jneed' + (r.other ? ' jother' : '') + '">' + esc(r.need) + '</b>' : '') + (ro ? '<b class="qlabel">' + esc(l.label || '') + '</b>' : inp(p + '.label', 'text', '', 'Description'));          /* Studio 3.10.11 (item 9): a quote's benefit line names its benefit as plain text too */          /* Studio 3.10 (item 2): a joint policy's row names the life it covers */
    if (r.chip) need += ro ? '<small class="accchip">' + esc(r.chip) + '</small>' : '<div class="accsel">' + accSel(p + '.accelerated') + '</div>';          // the type chip: Accelerated or Standalone
    function pillar(pid) {
      var cell = r.cells[pid]; if (cell.na) return NA_TD;
      var x = '';
      if ('lump' in cell) x += inpR(p + '.' + pid + '.lump', 'money');
      if ('monthly' in cell && cell.monthly === 'N/A') x += '<span class="na">N/A</span><small class="sm">' + esc(r.mlabel) + '</small>';          // Studio 3.7 (item 5): paid by the spouse
      else if ('monthly' in cell) x += (cell.monthly === calc.NO_INFO ? '<input type="text" data-p="' + p + '.' + pid + '.monthly" data-k="money" class="amt noinfo" value="" placeholder="' + calc.NO_INFO + '" title="' + calc.NO_INFO + '" autocomplete="off"' + (state.newer ? ' disabled' : '') + '>' : inpR(p + '.' + pid + '.monthly', 'money')) +
        (pid === 'ip' ? '<small class="pm">p.m.</small>' : '<small class="sm' + (r.mneed && pid === 'life' ? ' need' : '') + '">' + esc(pid === 'life' || !r.mneed ? r.mlabel : 'Income portion p.m.') + '</small>') + viaNote(l, pid, p);
      if (cell.bname) x += '<small class="bname">' + esc(cell.bname) + '</small>';          /* Studio 3.10.11 (item 2): the benefit's name under its amount */
      if (cell.instalment) x += '<small class="ip red">Instalment Protector</small>' + cedeBadge(cell.cede, p, 'studio');
      if (cell.xben) x += cell.xben.map(function (t) { return '<small class="xbenip">' + esc(t) + '</small>'; }).join('');          /* Studio 3.10.7: the Retrenchment Protector under its life's income protector */          /* Studio 3.10.5 (item 4): green once the cession letter is on file */          /* Studio 3.9.2: the note in red */
      return '<td class="c">' + x + '</td>';
    }
    /* Studio 3.10.12 (item 4, Paul's GO 10/12: "No amber tint on lines either, only in the Checks panel"): a need line shows only what the document prints: no check text, no amber tint, no check tooltip, no "to check" chip; every check is in the Checks panel, once */
    var sp = T.pol && r.other;          /* Studio 3.10.8: on a joint policy the other life's row is greyed and never counted */
    if (sp) need += '<small class="spnote">Joint life - not counted in ' + esc(T.client || 'the client') + '\'s totals</small>';          /* Studio 3.10.9 (item 1) */
    else if (T.pol && calc.isJoint(c)) need += '<small class="selfnote">Joint life - counted for ' + esc(T.client || 'the client') + '</small>';
    return '<tr data-row="' + p + '" class="ln' + (sp ? ' spouse' : '') + '"><td class="need">' + stb(p) + need + '<small class="why" data-why="' + l.id + '"></small></td>' +
      (r.termNA ? NA_TD : '<td>' + inpShowR(p + '.term', 'text', 'term', r.term) + '</td>') + pillar('life') + pillar('sev') + pillar('lsd') + pillar('ip') +
      (T.retrCol ? (calc.isNum(r.retr) ? '<td class="c retr" data-retr="' + (r.other ? 'other' : 'self') + '"><span class="a">' + esc(calc.retrText(r.retr).replace(/ p\.m\.$/, '')) + '</span><small class="pm">p.m.</small></td>' : '<td class="c retr"><span class="na">N/A</span></td>') : '') +
      (r.wait.na ? NA_TD : '<td>' + inpShowR(p + '.waiting', 'text', 'wait', r.wait.v) + '</td>') +
      (k === 0 ? '<td class="c aci1c" rowspan="' + n + '"><span class="aci" data-aci="' + c.id + '"' + (T.aciFull && T.aciFull !== T.aci ? ' title="' + esc(T.aciFull) + '"' : '') + '>' + (T.aci ? esc(T.aci) : '<span class="notdoc">' + calc.NOT_ON_DOC + '</span>') + '</span></td>' : '') +
      (r.abi.na ? NA_TD : r.abi.v === calc.NOT_ON_DOC ? '<td class="c"><span class="na notdoc">' + calc.NOT_ON_DOC + '</span></td>' : calc.isAbiWord(r.abi.v) ? '<td class="c"><span class="word abiw">' + esc(r.abi.v) + '</span></td>' : '<td>' + inpShowR(p + '.abi', 'pct', '', r.abi.v) + '</td>')          /* Studio 3.10.18 (item q): the increase in words */          /* Studio 3.5.1: never a box that cuts its words */ +
      (k === 0 ? '<td class="c prem1c" rowspan="' + n + '">' + (calc.isNum(T.premium) ? '<span class="a">' + RP(T.premium) + '</span>' : '<span class="none">&ndash;</span>') + (T.premiumLabel ? '<small class="jprem">' + esc(T.premiumLabel) + '</small>' : '') + (T.premiumOther ? '<small class="jprem">' + esc(T.premiumOther) + '</small>' : '') + '</td>' : '') + '</tr>';
  }
  /* Studio 3.10.11 (item 8): a CLOSED card shows ONE row of the client's totals (the Policy total row; a quote's Total covers and its premium) under the column headings */
  function closedTotRows(c, T, isPolicy) {
    var full = stdTotRowsHTML(c, T, null, isPolicy), out = '', m = /<tr class="tot lump covers[\s\S]*?<\/tr>/.exec(full);
    /* Studio 3.10.12 (item 5): the closed row also shows the Waiting period, ACI and ABI (each value once, as the open card shows it), not only the covers and the premium */
    var once = function (vals) { var seen = {}, outv = []; vals.forEach(function (v) { if (v !== '' && v != null && !seen[v]) { seen[v] = 1; outv.push(v); } }); return outv; };
    var lst = function (vals) { var u = once(vals); return u.length ? u.map(function (v) { return '<span class="a ro">' + esc(v) + '</span>'; }).join('') : '<span class="na">N/A</span>'; };
    var waits = lst(T.rows.filter(function (r) { return !r.wait.na && !r.other; }).map(function (r) { return dispIn(r.wait.v, 'text', '') ; }));
    var abis = lst(T.rows.filter(function (r) { return !r.abi.na && !r.other; }).map(function (r) { return r.abi.v === calc.NOT_ON_DOC ? calc.NOT_ON_DOC : calc.isAbiWord(r.abi.v) ? r.abi.v : dispIn(r.abi.v, 'pct', ''); }));
    var aci = T.aci ? '<span class="a ro">' + esc(T.aci) + '</span>' : '<span class="na notdoc">' + calc.NOT_ON_DOC + '</span>';
    var wa = '<td class="c cwait">' + waits + '</td><td class="c caci">' + aci + '</td><td class="c cabi">' + abis + '</td>';
    if (m) out += m[0].replace('<tr class="tot lump covers', '<tr class="tot lump covers closedtot').replace(T.pol && isPolicy ? '<td colspan="3"></td>' : '<td colspan="4"></td>', wa + (T.pol && isPolicy ? '' : '<td></td>'));
    if (!isPolicy || !T.pol) { var pm2 = /<tr class="tot prem"[\s\S]*?<\/tr>/.exec(full); if (pm2) out += pm2[0]; }
    return out;
  }
  function closedTotalsTable(c, isPolicy) {
    c = JSON.parse(JSON.stringify(c)); var T = calc.stdTable(c, state);          // a copy: drawing a closed card never changes the quote's lines
    return '<div class="ovw"><table class="ovt lines std closedtab' + (isPolicy ? '' : ' qlines') + '">' + (T.retrCol ? POL_COLGROUP : STD_COLGROUP) + stdHeadHTML(T, null) + '<tbody>' + closedTotRows(c, T, isPolicy) + '</tbody></table></div>';
  }
  function stdTotRowsHTML(c, T, bal, isPolicy) {
    var bc = function (pid) { return bal && bal.red[pid] ? 'c unbal' : 'c'; }, cv = T.totals[0], iv = T.totals[1];
    var refs = c && c.terms && !isPolicy ? ['life', 'sev', 'lsd', 'ip'].map(function (pid) { return calc.refsTotal(c, pid).map(refSmall).join(''); }) : [];
    var N = T.ncol || 10, rc = T.retrCol ? '<td class="c retr">' : '', rcx = function (v) { return T.retrCol ? '<td class="c retr">' + v + '</td>' : ''; };          /* Studio 3.10.8: a policy's table has the Retrenchment column */
    return (refs.some(Boolean) ? '<tr class="tot refs"><td colspan="2">Loadings and exclusions</td><td class="c">' + refs[0] + '</td><td class="c">' + refs[1] + '</td><td class="c">' + refs[2] + '</td><td class="c">' + refs[3] + '</td><td colspan="4"></td></tr>' : '') +
      (T.show.covers ? '<tr class="tot lump covers' + (T.pol ? ' ptotal' : '') + '"><td colspan="2">' + esc(cv.label) + '</td><td class="c">' + amt(cv.life) + '</td><td class="c">' + amt(cv.sev) + '</td><td class="c">' + amt(cv.lsd) + '</td><td class="c">' + pm(cv.ip) + '</td>' + rcx(pm(cv.retr)) + (isPolicy && T.pol ? '<td colspan="3"></td><td class="c ptprem">' + (T.ownerRow ? '<span class="na">' + esc(T.premiumLabel) + '</span>' : calc.isNum(T.premium) ? '<span class="a">' + RP(T.premium) + '</span>' : '<span class="none">&ndash;</span>') + '</td></tr>' + (T.feeNote ? '<tr class="tot feerow"><td colspan="' + N + '"><small class="feeln' + (/assumed/.test(T.feeNote) ? ' amb' : '') + '">' + esc(T.feeNote) + '</small></td></tr>' : '') : '<td colspan="4"></td></tr>') : '') +          /* Studio 3.10.9 (the mock-up): a policy's premium sits in its Policy total row */
      (T.show.income ? '<tr class="tot inc"><td colspan="2">' + esc(iv.label) + '</td><td class="' + bc('life') + '">' + pm(iv.life) + '</td><td class="c"><span class="na">N/A</span></td><td class="' + bc('lsd') + '">' + pm(iv.lsd) + '</td><td class="' + bc('ip') + '">' + pm(iv.ip) + '</td>' + rcx('') + '<td colspan="4"></td></tr>' : '') +
      (bal && !bal.ok ? '<tr class="tot balnote"><td colspan="' + N + '"><small class="rednote">' + esc(bal.sentence) + '</small></td></tr>' : '') +
      (T.extras ? '<tr class="tot extras"><td colspan="' + N + '"><small class="xben">' + esc(T.extras) + '</small></td></tr>' : '') +          /* Studio 3.10.3 (item 6): extra benefits, never in a total */
      (T.premNote ? '<tr class="tot premnote"><td colspan="' + N + '"><small class="xben pnote">' + esc(T.premNote) + '</small></td></tr>' : '') +          /* Studio 3.10.10 (rows 4, 7): incl. Paid-up and the premium steps */
      (isPolicy && c && c.creditLife ? '<tr class="tot credit"><td colspan="' + N + '"><small class="xben credit">' + esc(creditText(c)) + '</small></td></tr>' : '') +          /* Studio 3.10.17 (h): a credit life plan's benefits as words and its premium as printed */
      (T.own && T.own.length ? '<tr class="tot ownrow"><td colspan="' + N + '"><span class="ownlbl">' + esc(T.ownLabel) + '</span>' + T.own.map(function (o) { return '<span class="ownchip' + (o.amber ? ' amb' : '') + '">' + esc(o.text) + '</span>'; }).join('') + '</td></tr>' : '') +          /* Studio 3.10.10 (row 6): Discovery's own items, never in a total */
      (isPolicy && T.pol ? '' : '<tr class="tot prem"><td colspan="' + (N - 1) + '">Monthly premium' + (T.feeNote ? ' <small class="feeln' + (/assumed/.test(T.feeNote) ? ' amb' : '') + '">' + esc(T.feeNote) + '</small>' : '') + '</td><td class="c">' + (calc.isNum(T.premium) ? '<span class="a">' + RP(T.premium) + '</span>' : '<span class="none">&ndash;</span>') + '</td></tr>');
  }
  function creditText(c) {
    var b = c.benefits || {}, w = calc.premWord(c);
    return 'Credit life (a risk policy, never an investment): life cover and lump sum disability: ' + (b.life || 'outstanding balance of the credit agreement') + '; income: ' + (b.ip || 'instalments for up to 12 months') + '; severe illness: ' + (b.sev || 'N/A') +
      (w ? '; premium as printed: ' + w : '') + (c.creditFor ? '; for the Fact Find debt: ' + c.creditFor : '') + (c.premiumFrom ? '; premium from the ' + c.premiumFrom : '') + '. Not counted in the cover totals.';
  }
  function linesTable(cpath, c, isPolicy, grid) {
    var T = calc.stdTable(c, state), kind = isPolicy ? 'ptot' : 'qtot';
    var body = T.rows.map(function (r, k) { return stdRowHTML(cpath, c, T, r, k); }).join('') || '<tr><td colspan="' + T.ncol + '" class="empty">No lines yet.</td></tr>';
    var gone = (c.lines || []).map(function (l, i) { var p = cpath + '.lines.' + i, t = schema.lineTypesById[l.type] || schema.lineTypesById.other; return l.removed && fresh(p) ? '<tr class="removed" data-row="' + p + '" data-notice="' + p + '"><td colspan="' + T.ncol + '"><span class="gone">' + esc((l.label || t.l) + (l.name ? ' · ' + l.name + ' ' + (l.sname || '') : '') + (l.debt ? ' · ' + l.debt : '')) + ' removed.</span> <button type="button" class="lnk" data-undo="' + p + '">Undo</button></td></tr>' : ''; }).join('');
    var tot = isPolicy && !calc.activeLines(c).length ? '' : '<tbody data-comp="' + kind + '|' + c.id + '">' + compHTML(kind, c.id) + '</tbody>';
    var table = '<table class="ovt lines std' + (isPolicy ? '' : ' qlines') + (grid ? ' pgrid' : '') + '">' + (T.retrCol ? POL_COLGROUP : STD_COLGROUP) + stdHeadHTML(T, isPolicy ? c : calc.isServicing(c) ? calc.quoteTermsItem(c) : null) + '<tbody>' + body + gone + '</tbody>' + tot + '</table>';
    var gl = calc.guideLine(c), guide = '<p class="pguide' + (gl.has ? '' : ' none') + '" data-pguide="' + esc(c.id || '') + '">' + esc(gl.text) + (gl.url ? ' <a href="' + esc(gl.url) + '" target="_blank" rel="noopener">View guide</a>' : '') + '</p>';          /* Studio 3.10.3 (item 6): the product guide the skill looked up online */
    if (grid) return table + guide;          // Studio 3.3 (item 2): an open policy card sits in the policies table's own grid
    var ced = T.rows.some(function (r) { return r.cells.ip && r.cells.ip.instalment; });
    return '<div class="ovw">' + table + '</div>' + guide + (ced ? '<p class="foot">Instalment Protector: if the client is retrenched, the insurer pays each debt\'s instalment straight to the bank, for a period set by the insurer\'s rules.</p>' : '') +
      (!isPolicy && !(c.lines || []).length ? '<small class="foot">Nothing was read into this quote yet: use Replace quote to load its document.</small>' : '<p class="foot lnnote">Lines come from the document only: to change a line, replace the document.</p>');
  }

  /* ---------- the figures the page works out ---------- */
  function compHTML(name, id) {
    var q;
    if (name === 'qtot') { q = store.findQuote(state, id); return q ? stdTotRowsHTML(q, calc.stdTable(q, state), calc.incomeBalance(q)) : ''; }          // Studio 3.4: the standard table's totals          // spec 4.4: the document's printed totals where it printed them
    if (name === 'ptot') { var po = calc.active(state.blocks.policies.items).filter(function (x) { return x.id === id; })[0]; return po ? (isOpen(po.id) ? stdTotRowsHTML(po, calc.stdTable(po, state), calc.incomeBalance(po), true) : closedTotRows(po, calc.stdTable(po, state), true)) : ''; }          /* Studio 3.10.11 (item 8): closed, ONE totals row */
    if (name === 'cmp') { q = store.findQuote(state, id); return q ? compareHTML(q) : ''; }
    if (name === 'svchg') { q = store.findQuote(state, id); return q ? svChangesHTML(q) : ''; }
    if (name === 'polrow') { var pe = calc.policies(state)[+id]; return pe ? polHeadHTML(pe) : ''; }
    if (name === 'poltot') return policyTots();
    if (name === 'bizrow') { var be = calc.bizEntries(state)[+id]; return be ? polHeadHTML(be) : ''; }          // Studio 3.10.1
    if (name === 'biztot') return policyTots(true);
    if (name === 'invrow') { var ie = calc.investments(state).filter(function (x) { return x.id === id; })[0]; return ie ? invRow(ie) : ''; }
    if (name === 'invtot') return invTots();
    if (name === 'proprow') { var pr = state.blocks.proposed.items[+id]; return pr && !pr.removed ? proposedRow(pr, +id) : ''; }
    if (name === 'grouptab') return groupTable();
    if (name === 'sf') return shortfallTable();
    return '';
  }
  function compareHTML(q) {
    var c = calc.compare(state, q), V = c.view, CL = calc.compareLabels(state, q), rows = [[esc(CL.now), V.now, false], [esc(CL.quote), V.quote, false], ['Difference', V.diff, true]].concat(V.after ? [[esc(c.after.label), V.after, false]] : []);          /* Studio 3.5.3 (item 6): an income protector nobody has is N/A */
    return '<div class="ovw"><table class="ovt cmp"><thead><tr><th></th><th>Life cover</th><th>Severe illness</th><th>Lump sum disability</th><th>Income protector <small>p.m.</small></th><th>Monthly premium</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var f = function (v) { return r[2] && v !== 'N/A' ? '<span class="a ' + (v > 0.004 ? 'up' : v < -0.004 ? 'down' : '') + '">' + calc.fmtDiff(v) + '</span>' : amt(v); };
        return '<tr class="' + (r[2] ? 'diff' : '') + '"><td>' + r[0] + '</td><td class="c">' + f(r[1].life) + '</td><td class="c">' + f(r[1].sev) + '</td><td class="c">' + f(r[1].lsd) + '</td><td class="c">' + f(r[1].ip) + '</td><td class="c">' + f(r[1].premium) + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (c.nowCount ? '' : '<p class="foot">' + (c.servicing ? 'This quote is not tied to a policy yet, so "what you have now" is nothing: choose the policy above.' : 'There are no current policies yet, so "what you have now" is nothing.') + '</p>') + (c.notes && c.notes.length ? '<p class="foot jnote">What you have now ' + esc(c.notes.join('; ')) + '.</p>' : '');
  }
  /* Studio 3.5 (Paul, 2 December): the change moment pay-out LOOKS LIKE BrightRock's own table: read-only text under a header band "Your change moment pay-out value", the columns Today | Projected value at your change
     moment date | Pay-out date, the guide's rows in its order and wording, a cell the guide leaves blank a plain blank cell (never an empty box), the guide's own lines under it. The entry boxes live only inside a closed
     closed fold. Studio 3.5.1 (Paul 16:19, 16:21): nothing is typed: View guide and Remove guide on a block, Add guide on a missing one; one guide per quote, its CP number must match. A guide found but unreadable says so in amber. The same block on every page (the PDF and the Presentation draw it too). */
  function payoutBlock(o, p) {
    var m = o.cmp, bright = calc.cmpApplies(o), cell = function (v) { return calc.isNum(v) ? '<span class="a">' + esc(calc.cmpAmt(v)) + '</span>' : ''; }, H = '<h4 class="cmph">' + esc(calc.cmpHeading(state)) + '</h4>';
    var noneL = '<p class="cmpnone">' + esc(calc.cmpNoneLine(o)) + (m && !state.newer ? ' ' + vb(p + '.cmp') + ' <button type="button" class="lnk" data-delguide="' + p + '">Remove guide</button>' : '') + '</p>';          /* Studio 3.5.1 (Paul 16:23): the schedule, the quote or its guide says there is none: one plain line */
    if (calc.cmpNone(o) && !(m && m.rows && m.rows.length)) return H + noneL;
    if (!m) {
      if (o.cmpFile) return H + '<p class="amberline cmpunread" data-cmpwhy="' + esc(o.cmpWhy || '') + '">' + esc(calc.cmpUnread(o)) + ' ' + vb(p + '.cmp') + (state.newer ? '' : ' <button type="button" class="lnk" data-delguide="' + p + '">Remove guide</button>') + '</p>';
      return bright ? H + '<p class="amberline cmpmiss">' + esc(calc.cmpMissing(o)) + (state.newer ? '' : ' <button type="button" class="btn small" data-addguide="' + p + '">Add guide&hellip;</button>') + '</p>' : '';          /* Studio 3.5.1 (Paul 16:19, 16:21): nothing typed: a guide is added as a document */          /* Studio 3.5 (Paul 14:47): never silent, never an empty block */
    }
    var b = calc.cmpBlock(m);
    var rows = b.rows.map(function (r) { return '<tr><td class="l"><b>' + esc(r.label) + '</b></td><td class="c">' + cell(r.today) + '</td><td class="c">' + cell(r.projected) + '</td><td class="c">' + esc(r.payout || '') + '</td></tr>'; }).join('');
    return '<h4 class="cmph">' + esc(calc.cmpHeading(state)) + ' ' + vb(p + '.cmp') + (state.newer ? '' : ' <button type="button" class="lnk" data-delguide="' + p + '">Remove guide</button>') + '</h4>' +
      '<div class="ovw"><table class="ovt cmp payout guide"><thead><tr class="band"><th colspan="4">Your change moment pay-out value</th></tr><tr><th></th><th>Today</th><th>Projected value at your change moment date</th><th>Pay-out date</th></tr></thead><tbody>' + (rows || '<tr><td colspan="4" class="empty">No rows: the guide gives no pay-out.</td></tr>') + '</tbody></table></div>' +
      (b.lines.length ? '<ul class="cmplines">' + b.lines.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') + cmpMore(b, 'cmpproj:' + (o.id || p)) +
      '';          /* Studio 3.5.1: no "Read from" line (Paul 16:15) and no Correct by hand fold (Paul 16:19): the pay-out comes only from the guide */
  }
  var cmpHTML = payoutBlock;
  /* Studio 3.5 (Paul 15:37): the monthly payments after the pay-out date, and the guide's year-by-year tables in a fold that stays closed until clicked; read only, as printed */
  function projTable(title, last, rows) { return '<h5 class="projh">' + esc(title) + '</h5><div class="ovw"><table class="ovt cmp proj"><thead><tr><th>Date</th><th>Age next</th><th>' + esc(last) + '</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr><td class="c">' + esc(r.date) + '</td><td class="c">' + esc(r.age) + '</td><td class="c"><span class="a">' + esc(calc.cmpAmt(r.amount)) + '</span></td></tr>'; }).join('') + '</tbody></table></div>'; }
  function cmpMore(b, fk) {
    var h = '';
    if (b.monthly.length) h += '<div class="ovw"><table class="ovt cmp monthly"><thead><tr class="band"><th colspan="2">Monthly payments after the pay-out date</th></tr></thead><tbody>' + b.monthly.map(function (r) { return '<tr><td class="l">' + esc(r[0]) + '</td><td class="c">' + esc(r[1]) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    if (b.hasProj) h += '<details class="projf"' + (foldOpen(fk) ? ' open' : '') + ' data-keep="' + esc(fk) + '"><summary>Year-by-year projections</summary>' +
      (b.proj.growth.length ? projTable('Growth before the pay-out date', 'Retirement change moment pay-out amount', b.proj.growth) : '') +
      (b.proj.monthly.length ? projTable('Monthly pay-outs after the pay-out date', 'Monthly retirement change moment pay-out', b.proj.monthly) : '') +
      b.proj.child.map(function (c) { return projTable(c.title, 'Childcare change moment pay-out amount', c.rows); }).join('') + '</details>';
    return h;
  }

  /* ---------- what happens to a quote: acceptance, underwriting terms, replacements (round 1.1) ---------- */
  function conflictOf(q) { return calc.acceptanceConflicts(state).filter(function (c) { return c.quote === q; })[0] || null; }
  function acceptWarn(q, p) {
    var c = conflictOf(q);
    if (!c && !q.second) return '';
    var names = c ? c.others.map(check.qLabel).join(' and ') : '';
    return '<div class="acceptbox' + (c ? ' bad' : '') + '">' + (c ? '<p class="rednote">Another quote is also accepted (' + esc(names) + '). Only one quote can be accepted at a time, unless this is a deliberate second policy alongside the first.</p>' : '') +
      '<label class="chk"><input type="checkbox" data-second="' + p + '"' + (q.second ? ' checked' : '') + (state.newer ? ' disabled' : '') + '> Second policy alongside the first (a deliberate two-policy case)</label></div>';
  }
  /* The typed tables of an insurer's terms (round 1.1). On a counter offer they are only the CORRECT BY HAND fold (round 1.3): the letter fills the terms, the loadings carry ONE reason for all of them (terms.reason), so the table has no reason columns. */
  function termTables(q, p, u, counter) {
    var t = q.terms || {}, dis = state.newer ? ' disabled' : '', h = '';
    if (u === 'loadings' || u === 'both') {
      var ls = Array.isArray(t.loadings) ? t.loadings : [];
      h += '<div class="ovw"><table class="ovt terms ld' + (counter ? ' cnt' : '') + '"><thead><tr><th>Loading on</th><th>Percentage added</th>' + (counter ? '' : '<th>Reason</th><th>The reason in words</th>') + '<th></th></tr></thead><tbody>' +
        (ls.map(function (r, i) { var rp = p + '.terms.loadings.' + i; return '<tr' + (r && r.st === 'verify' ? ' class="tocheck" title="Read from the letter: to check"' : '') + '><td>' + (r && r.column ? '<b class="tbenefit">' + esc(calc.termBenefit(r)) + '</b>' : sel(rp + '.benefit', schema.TERM_BENEFITS, 'text', false)) + termCell(r) + '</td><td>' + inp(rp + '.pct', 'pct') + '</td>' + (counter ? '' : '<td>' + sel(rp + '.kind', schema.LOADING_KINDS, 'text', !(r && r.kind)) + '</td><td>' + inp(rp + '.reason', 'text', '', 'e.g. raised blood pressure') + '</td>') + '<td><button type="button" class="x" data-delterm="' + p + '|loadings|' + i + '"' + dis + '>Remove</button></td></tr>'; }).join('') || '<tr><td colspan="' + (counter ? 3 : 5) + '" class="empty">No loading typed yet.</td></tr>') +
        '</tbody></table></div><div class="adders"><button type="button" class="addrow" data-addterm="' + p + '|loadings"' + dis + '>+ A loading</button></div>';
    }
    if (u === 'exclusions' || u === 'both') {
      var es = Array.isArray(t.exclusions) ? t.exclusions : [];
      var hasNo = counter || es.some(function (r) { return r && r.no; });
      h += '<div class="ovw"><table class="ovt terms ex' + (hasNo ? ' withno' : '') + '"><thead><tr>' + (hasNo ? '<th>No.</th>' : '') + '<th>Benefit</th><th>What is excluded</th><th>' + (hasNo ? 'Type' : 'Why') + '</th><th></th></tr></thead><tbody>' +
        (es.map(function (r, i) { var rp = p + '.terms.exclusions.' + i; return '<tr' + (r && r.st === 'verify' ? ' class="tocheck" title="Read from the letter: to check"' : '') + '>' + (hasNo ? '<td>' + inp(rp + '.no', 'text') + '</td>' : '') + '<td>' + (r && r.applies && r.applies.length ? '<b class="tbenefit">' + esc(calc.termBenefit(r)) + '</b>' : hasNo ? inp(rp + '.benefit', 'text') : sel(rp + '.benefit', schema.TERM_BENEFITS, 'text', true)) + (r && r.page ? '<small class="foot">page ' + esc(r.page) + '</small>' : '') + '</td><td>' + inp(rp + '.what', 'text', '', 'the condition or benefit excluded') + '</td><td>' + inp(rp + '.why', 'text', '', hasNo ? 'e.g. Medical' : 'e.g. a back injury in 2023') + '</td><td><button type="button" class="x" data-delterm="' + p + '|exclusions|' + i + '"' + dis + '>Remove</button></td></tr>'; }).join('') || '<tr><td colspan="' + (hasNo ? 5 : 4) + '" class="empty">No exclusion typed yet.</td></tr>') +
        '</tbody></table></div><div class="adders"><button type="button" class="addrow" data-addterm="' + p + '|exclusions"' + dis + '>+ An exclusion</button></div>';
    }
    return h;
  }
  /* Studio 3.10.3 (Paul 08/12 15:22, item 4c): a quote the insurer declined stays on its page: Underwriting decision with the red badge words and the Reason for the decline, read amber from the underwriter's e-mail or decline
     letter (the same reader as the counter offer's reason) until the adviser ticks it, or typed by him; with none, the amber line says so. */
  function declineBlock(q, p) {
    var dis = state.newer ? ' disabled' : '', r = calc.declineReason(q), mk = 'mail|' + q.id;
    var h = '<div class="uwblock uwdecision declined" data-uwdeclined="' + esc(q.id) + '"><h4>Underwriting decision</h4><p class="rednote declinedby"><b>' + esc(calc.declinedBy(q)) + '</b></p>';
    h += r ? '<p class="uwreason' + (r.st === 'verify' ? ' tocheck' : '') + '" data-declinereason-line' + (reasonTitle(r) ? ' title="' + esc(reasonTitle(r)) + '"' : '') + '><b>Reason for the decline</b> ' + esc(r.text) + (reasonSrcText(r) ? ' <small class="foot">(' + esc(reasonSrcText(r)) + ')</small>' : '') + (r.st === 'verify' ? ' <button type="button" class="x" data-confirmdecline="' + p + '"' + dis + '>Reason checked</button>' : '') + '</p>'
      : '<p class="amberline nodeclinereason">' + esc(calc.NO_DECLINE_REASON) + '</p>';
    h += '<label class="f"><span class="l">Reason for the decline</span><div class="box"><textarea rows="2" data-declinereason="' + p + '"' + dis + '>' + esc(r && r.by === 'person' ? r.text : '') + '</textarea></div></label>';
    h += '<details class="bre uwmail" data-keep="' + mk + '"' + (foldOpen(mk, false) ? ' open' : '') + '><summary>Add the underwriter’s e-mail or decline letter&hellip;</summary><p class="sub">The reason is read from the underwriters’ e-mail or the decline letter about this quote (a text e-mail is read on this computer; a PDF or a picture needs your Anthropic key).</p>' +
      '<div class="fbtns"><button type="button" class="btn small" data-uwfile="' + esc(q.id) + '"' + dis + '>Choose the e-mail or letter&hellip;</button></div>' +
      '<textarea rows="6" placeholder="&hellip;or paste the e-mail here" data-uw-text="' + esc(q.id) + '"' + dis + '>' + esc(uwText[q.id] || '') + '</textarea><div class="fbtns"><button type="button" class="btn small" data-uw-read="' + esc(q.id) + '"' + dis + '>Read it</button></div>' +
      '<p><span class="' + ((uwMsg[q.id] || {}).bad ? 'amberline' : 'foot') + '" data-uw-msg="' + esc(q.id) + '">' + esc((uwMsg[q.id] || {}).t || '') + '</span></p></details>';
    return h + '</div>';
  }
  /* The insurer's terms of an ordinary quote, once the client has accepted and the insurer has answered: standard rates say just that; loadings and exclusions are typed here. A counter offer has its own, plainer block. */
  function termsBlock(q, p) {
    if (q.counterOf) return counterTermsBlock(q, p);
    if (calc.declined(q)) return declineBlock(q, p);
    var u = calc.uwOf(q); if (!u || u === 'pending' || u === 'reduction') return '';
    if (u !== 'standard' && calc.counterOffers(state, q).length && !((q.terms && q.terms.loadings || []).length + (q.terms && q.terms.exclusions || []).length)) return '<div class="uwblock"><h4>Underwriting outcome: ' + esc(schema.uwLabel[u]) + '</h4><p class="foot">The insurer’s terms are on the counter offer.</p></div>';
    if (u === 'standard') return '<div class="uwblock"><h4>Underwriting outcome</h4><p class="uwline">' + esc(calc.uwText(state, q, u)) + '.</p></div>';          // Studio 3.10.63: 'Accepted with terms' when any terms are on file
    return '<div class="uwblock"><h4>Underwriting outcome: ' + esc(schema.uwLabel[u]) + '</h4>' + termTables(q, p, u, false) + '</div>';
  }
  /* Where the one reason for the loadings came from, in a few words. */
  function reasonSrcText(r) {
    if (!r) return '';
    if (r.src && r.src.kind === 'uwemail') return 'underwriter’s e-mail' + (r.src.date ? ', ' + r.src.date : '');
    return r.by === 'person' ? 'typed in' : '';
  }
  function reasonTitle(r) { var x = r && r.src; return x && x.kind === 'uwemail' ? [x.subject && 'Subject: ' + x.subject, x.sender && 'From: ' + x.sender, x.date && 'Date: ' + x.date, x.file && 'File: ' + x.file].filter(Boolean).join(' · ') : ''; }
  /* The underwriting decision of a counter offer (round 1.3, Paul 25 November): the decision, then ONE plain summary, "Underwriting terms of the counter offer letter": the loadings of the pillars that carry one, the ONE reason for them
     (from the underwriters' e-mail), and every exclusion once with the pillars it covers and the insurer's own wording. No Correct by hand fold (Studio 3.8.1). */
  function counterTermsBlock(q, p) {
    var sm = calc.termsSummary(q), dis = state.newer ? ' disabled' : '', n = calc.termsToCheck(q), has = sm.loadings.length + sm.exclusions.length > 0, rs = sm.reason, hk = 'hand|' + q.id, t = q.terms || {};
    var h = '<div class="uwblock uwdecision" data-uwdecision="' + esc(q.id) + '"><h4>Underwriting decision</h4>';
    if (sm.decision) h += '<p class="uwpill"><span>Decision:</span> <b>' + esc(sm.decision) + '</b></p>';
    h += '<div class="uwterms"><h5 class="uwh">Underwriting terms of the counter offer letter' + (sm.heading ? ': ' + esc(sm.heading) : '') + '</h5>';
    if (!has) h += '<p class="foot">No loadings or exclusions have been read from the letter yet: use Add counter offer&hellip; on the original quote and tick the letter.</p>';
    if (sm.loadings.length) h += '<h6>Loadings</h6><ul class="uwld">' + sm.loadings.map(function (l) { return '<li data-pillar="' + l.pillar + '"><b>' + esc(l.label) + '</b><span class="rednote">' + esc(l.texts.join(', ')) + '</span></li>'; }).join('') + '</ul>';
    if (rs) h += '<p class="uwreason' + (rs.st === 'verify' ? ' tocheck' : '') + '" data-uwreason-line' + (reasonTitle(rs) ? ' title="' + esc(reasonTitle(rs)) + '"' : '') + '><b>Reason</b> ' + esc(rs.text) + (reasonSrcText(rs) ? ' <small class="foot">(' + esc(reasonSrcText(rs)) + ')</small>' : '') + '</p>';
    else if (sm.loadings.length) h += '<p class="amberline uwnoreason">Reason not found yet: the letter gives none. Add the underwriter’s e-mail.</p>';
    if (sm.exclusions.length) h += '<h6>Exclusions</h6>' + sm.exclusions.map(function (ex) { return '<div class="uwex"><span class="redno">' + esc(ex.no) + '</span> <span class="pil">' + esc(ex.benefit) + '</span>' + (ex.page ? ' <small class="foot">page ' + esc(ex.page) + '</small>' : '') + (ex.what ? '<p>' + esc(ex.what) + '</p>' : '') + '</div>'; }).join('');
    if (n) h += '<p class="amberline">' + n + (n === 1 ? ' item was' : ' items were') + ' read from the letter or the e-mail and ' + (n === 1 ? 'is' : 'are') + ' to check. <button type="button" class="x" data-confirmterms="' + p + '"' + dis + '>Terms checked</button></p>';
    var mk = 'mail|' + q.id, m = uwMsg[q.id] || {};
    h += '<details class="bre uwmail" data-keep="' + mk + '"' + (foldOpen(mk, false) ? ' open' : '') + '><summary>Add the underwriter’s e-mail&hellip;</summary><p class="sub">The reason for the loadings comes from the e-mail the underwriters sent about this quote. Choose the saved e-mail (or a PDF of it), or paste its text. It is read for the reason' + (q.number ? ' and must name this quote (CP ' + esc(q.number) + ')' : '') + '.</p>' +
      '<div class="fbtns"><button type="button" class="btn small" data-uwfile="' + esc(q.id) + '"' + dis + '>Choose the e-mail file&hellip;</button></div>' +
      '<textarea rows="6" placeholder="&hellip;or paste the e-mail here" data-uw-text="' + esc(q.id) + '"' + dis + '>' + esc(uwText[q.id] || '') + '</textarea><div class="fbtns"><button type="button" class="btn small" data-uw-read="' + esc(q.id) + '"' + dis + '>Read it</button> <span class="breMsg' + (m.bad ? ' bad' : '') + '" data-uw-msg="' + esc(q.id) + '">' + esc(m.t || '') + '</span></div></details>';
    /* Studio 3.8.1 (Paul's standing rule of 02/12/2026): no Correct by hand anywhere: the terms come only from the counter offer letter, the reason only from the underwriters' e-mail */
    return h + '</div></div>';
  }
  /* Under a loading read from a letter: which need group and column group it belongs to. */
  function termCell(r) {
    if (!r || (!r.need && !r.column)) return '';
    var ng = schema.needGroupById[r.need], cg = schema.columnGroupById[r.column];
    return '<small class="foot">' + esc([ng && ng.l, cg && !(ng && ng.only) && cg.l].filter(Boolean).join(' · ')) + '</small>';          // the additional expense row is severe illness whatever column the letter prints it under
  }
  /* Premium before, after and the difference of a counter offer (derived: the quote before it and the counter offer's own premium, else the letter's two premiums). */
  function premText(pr) {
    if (!pr || !calc.isNum(pr.before) || !calc.isNum(pr.after)) return '';
    return 'Premium: before ' + R(pr.before) + ' p.m. · after ' + R(pr.after) + ' p.m. · difference ' + calc.fmtDiff(pr.diff) + (calc.isNum(pr.pct) ? ' (' + (pr.pct > 0 ? '+' : pr.pct < 0 ? '\u2212' : '') + Math.abs(pr.pct) + '%)' : '');
  }
  /* The head of a counter offer: what it is, its letter, its expiry, the premium, a signed copy, what the letter says beyond the terms, and the terms still to check. */
  function counterBlock(q, p) {
    var root = calc.parentOf(state, q); if (!root) return '';
    var off = q.offer || {}, pr = calc.counterPremium(state, q);
    var meta = [off.letter ? 'Letter: ' + off.letter : 'The letter is not loaded yet', off.expires ? 'The revised proposal expires ' + off.expires : '', off.startDate ? 'The letter proposes the start date ' + off.startDate : ''].filter(Boolean).join(' \u00b7 ');
    var h = '<div class="uwblock counterblock" data-counter="' + esc(q.id) + '"><h4>Counter offer to ' + esc(calc.quoteRef(root)) + '</h4><p class="uwline">' + esc(meta) + ' ' + vb(p + '.letter') + '</p>';
    var pt = premText(pr); if (pt) h += '<p class="uwline premline">' + esc(pt) + '</p>';
    var pw = calc.premiumWarning(state, q); if (pw) h += '<p class="amberline premwarn">' + esc(pw) + '</p>';          // the revised Cover Proposal must match the letter exactly: any difference, even a cent, is named
    if (off.signed && q.status === 'pending') h += '<p class="blue">A signed copy of the letter (' + esc(off.signed) + ') is in the folder. That usually means the client accepted: set the client decision above if so. It was not read.</p>';
    if (off.notes) h += '<p class="rednote">' + esc('The letter also says: ' + off.notes) + '</p>';
    if (!calc.activeLines(q).length) h += '<p class="blue">The counter offer quote is not loaded yet: use Add counter offer&hellip; on the original quote and tick the revised proposal.</p>';
    return h + '</div>';
  }
  /* Under the quote the client accepted: its counter offers and the button that adds one (only where underwriting came back with loadings, exclusions or both). */
  function counterList(q, p) {
    var cs = calc.counterOffers(state, q), can = calc.canCounter(state, q), dis = state.newer ? ' disabled' : '';
    if (!cs.length && !can) return '';
    var h = '<div class="uwblock counterlist"><h4>Counter offers</h4>';
    cs.forEach(function (c) { var pt = premText(calc.counterPremium(state, c)); h += '<p class="uwline">' + esc(check.qTitle(c) + ' \u00b7 ' + (schema.statusLabel[c.status] || '')) + (pt ? ' \u00b7 ' + esc(pt) : '') + '</p>'; });
    if (can) h += '<p class="foot">The insurer\u2019s counter offer letter and counter offer quote are in the policy folder\u2019s Counter Offer Letter folder.</p><div class="adders"><button type="button" class="addrow" data-addcounter="' + p + '"' + dis + '>+ Add counter offer&hellip;</button></div>';
    return h + '</div>';
  }
  /* Will this quote replace any of the client's existing policies? The answer and the picks are the adviser's. */
  function replBlock(q, p) {
    if (q.counterOf) { var rt = calc.parentOf(state, q); return '<div class="replblock"><h4>Replacing existing policies</h4><p class="foot">The same as the original quote' + (rt ? ' (' + esc(calc.quoteRef(rt)) + ')' : '') + ': answer it there.</p></div>'; }
    var r = calc.replOf(q), list = calc.replaceable(state, q), dis = state.newer ? ' disabled' : '';
    var h = '<div class="replblock"><h4>Replacing existing policies</h4><label class="f"><span class="l">Will this quote replace any of the client&rsquo;s existing policies?</span><div class="box"><select data-replans="' + p + '"' + dis + '><option value="">&nbsp;</option><option value="yes"' + (r.answer === 'yes' ? ' selected' : '') + '>Yes</option><option value="no"' + (r.answer === 'no' ? ' selected' : '') + '>No</option></select></div></label>';
    if (r.answer === 'yes') {
      h += '<p class="foot">Tick every current policy this quote replaces. Each gets a red note on Current personal risk policies, in the PDF and in the Presentation.</p><div class="picks">' +
        (list.map(function (e) { var it = e.item; return '<label class="chk"><input type="checkbox" data-replpick="' + p + '|' + esc(it.id) + '"' + (r.policies.indexOf(it.id) >= 0 ? ' checked' : '') + dis + '> ' + esc(calc.policyRef(it)) + (it.product ? ' <small>' + esc(it.product) + '</small>' : '') + '</label>'; }).join('') || '<small class="foot">There are no current policies to pick from yet.</small>') + '</div>';
    }
    return h + '</div>';
  }
  function quoteStates(q, p) { if (calc.isServicing(q)) return q.counterOf ? counterBlock(q, p) + termsBlock(q, p) : termsBlock(q, p) + counterList(q, p);          // a servicing quote replaces nothing and is no second acceptance
    return q.counterOf ? counterBlock(q, p) + termsBlock(q, p) + replBlock(q, p) : acceptWarn(q, p) + termsBlock(q, p) + counterList(q, p) + replBlock(q, p); }
  /* The red note under a current policy: replaced by a quote, or "will not be replaced" with the question about the broker on record. */
  /* Round 2.7 (rulebook section 7): an accepted change that is not in force yet, in amber under its policy. */
  function pendNote(e) { var pc = calc.pendingChange(state, e.item); return pc ? '<tbody class="rnote pendrow"><tr><td colspan="' + NCOLI(e.item) + '"><span class="badge pend">Pending</span> <span class="pendnote">' + esc(pc.text) + '</span></td></tr></tbody>' : ''; }
  /* Studio 3.10.57 (Paul 17/12 10:15): the date the policy will be FULLY cancelled, read from the text of the folder's cancellation documents (a PDF, an e-mail or a text file) only where it follows words that say when
     the policy ends (calc.cancelEnd); never the date the request was signed or sent. A document the page cannot read gives no date. */
  function cancelEnds(groups, log) {
    var textOf = function (f) {
      return Promise.resolve(f && f.handle && f.handle.getFile ? f.handle.getFile() : null).then(function (file) {
        if (!file) return '';
        if (/\.pdf$/i.test(file.name || f.name)) return OV.view && OV.view.pdfText ? OV.view.pdfText(file, 4) : '';
        if (/\.(txt|eml)$/i.test(file.name || f.name)) return file.text();
        return '';
      }).catch(function () { return ''; });
    };
    return (groups || []).reduce(function (pr, g) {
      var c = g && g.cancelling; if (!c || !Array.isArray(c.files) || !c.files.length) return pr;
      return pr.then(function () { return Promise.all(c.files.map(textOf)); }).then(function (ts) {
        var best = '', k = function (d) { return d ? d.slice(6) + d.slice(3, 5) + d.slice(0, 2) : ''; };
        ts.forEach(function (t) { var d = calc.cancelEnd(t); if (d && k(d) > k(best)) best = d; });
        c.ends = best; if (best) log.push({ msg: (g.name || 'A policy folder') + ': its cancellation document says the policy is fully cancelled by ' + best + '.' });
      });
    }, Promise.resolve());
  }
  /* Studio 3.10.57 (Paul 17/12 09:54): a policy whose cancellation is requested, not confirmed by the insurer: shown and counted, with 'Cancellation in progress - fully cancelled by dd/mm/yyyy' and a date box Paul can type (the 'as of' date) */
  function cancelNote(e) {
    var it = e.item, t = calc.cancelText(it), at = state.blocks.policies.items.indexOf(it); if (!t || at < 0) return '';
    var c = it.cancelling || {}, from = c.request ? 'Request: ' + c.request : c.folder ? 'Policy folder: ' + c.folder : '';
    return '<tbody class="rnote cancelrow"><tr><td colspan="' + NCOLI(it) + '"><span class="badge cancel">Cancelling</span> <span class="cancelnote" data-cancelnote="' + esc(it.id) + '">' + esc(t) + '</span> <label class="cancelasof">Fully cancelled by ' + inp('blocks.policies.items.' + at + '.cancelling.fullBy', 'date') + '</label>' + (from ? ' <small class="foot">' + esc(from) + '. Still shown and counted until the insurer confirms the cancellation.</small>' : '') + '</td></tr></tbody>';
  }
  function polNote(e, ri) {
    var n = calc.policyNote(state, e, ri); if (!n) return '';
    var at = state.blocks.policies.items.indexOf(e.item), p = 'blocks.policies.items.' + at, h = '<span class="rednote">' + esc(n.text) + '</span>';
    if (n.kind === 'not' && n.broker && at >= 0) {
      h += ' <span class="brk"><label>Broker on record: ' + sel(p + '.brokerRecord', schema.BROKER_RECORD, 'text', true) + '</label>' + (n.record === 'moves' ? ' <label>Broker changed on ' + inp(p + '.brokerChangedDate', 'date') + '</label>' : '') + '</span>' +
        (n.record === 'moves' && !n.date ? ' <span class="brknote rednote">' + esc(n.brokerText) + '</span>' : '');                                   // the choice and the date boxes already say the rest
    }
    return '<tbody class="rnote"><tr><td colspan="' + NCOLI(e.item) + '">' + h + '</td></tr></tbody>';
  }
  /* A warning the moment a second quote is marked accepted (the card keeps showing it until it is resolved). */
  function warnAcceptance(qpath) {
    var q = store.pathGet(state, qpath), c = q && conflictOf(q);
    if (c) toast('Another quote is already accepted (' + c.others.map(check.qLabel).join(' and ') + '). Only one quote can be accepted, unless you tick “Second policy alongside the first” on this one.', 12000);
  }

  /* ---------- quotes ---------- */
  /* What a quote's acceptance means for Current personal risk policies: issued (shown there), waiting for its counter offer, or waiting for the policy number and start date. */
  function issuedNotes(q) {
    if (!calc.accepted(q)) return '';
    var root = calc.parentOf(state, q) || q, ci = calc.chainIssued(state, root);
    if (!q.counterOf && calc.counterOffers(state, q).length) {
      var lv = calc.liveCounter(state, q);
      if (lv.status === 'notaccepted') return '<p class="bad-note">The client did not accept the counter offer, so no policy comes from this quote.</p>';
      if (lv.status === 'accepted') return ci && ci.id === lv.id ? '' : '<p class="blue">The client accepted the counter offer. Type the policy number and the start date on the counter offer below: it then moves to Current personal risk policies as a current policy of ours.</p>';
      return '<p class="blue">The insurer sent a counter offer: the policy comes from the counter offer once the client has accepted it (see Counter offers below).</p>';
    }
    if (ci && ci.id === q.id) return '<p class="blue">This ' + (q.counterOf ? 'counter offer' : 'quote') + ' has been issued as a policy, so it is also shown under Current personal risk policies as a current policy of ours.</p>';
    return '<p class="blue">Accepted. When the insurer has issued the policy, type its policy number and start date above: the ' + (q.counterOf ? 'counter offer' : 'quote') + ' then moves to Current personal risk policies as a current policy of ours.</p>';
  }
  /* ---------- servicing quotes (round 2.0): ONE current policy, the old and the new side by side ---------- */
  function polOptions() { return calc.policies(state).map(function (e) { return { id: e.item.id, l: [e.item.insurer || 'Policy', e.item.policyNo, e.item.product].filter(Boolean).join(' \u00b7 ') }; }); }
  function svPolicySel(q, p) {
    var found = calc.servicingPolicy(state, q), cur = found ? found.id : (q.onPolicy && q.onPolicy.id) || '', opts = polOptions();
    if (cur && !opts.some(function (o) { return o.id === cur; })) opts.push({ id: cur, l: [q.onPolicy.insurer, q.onPolicy.number].filter(Boolean).join(' ') + ' (not in Current personal risk policies any more)' });
    return '<select data-svpol="' + p + '"' + (state.newer ? ' disabled' : '') + '><option value="">Choose the policy&hellip;</option>' + opts.map(function (o) { return '<option value="' + esc(o.id) + '"' + (o.id === cur ? ' selected' : '') + '>' + esc(o.l) + '</option>'; }).join('') + '</select>';
  }
  function svTypeSel(q, p) { return '<select data-svtype="' + p + '"' + (state.newer ? ' disabled' : '') + '>' + schema.SV_KINDS.map(function (k) { return '<option value="' + k + '"' + (k === q.kind ? ' selected' : '') + '>' + esc(schema.blocksById[schema.blockOfQuote[k]].title) + '</option>'; }).join('') + '</select>'; }
  /* What changed, need by need (round 2.4): one plain sentence for each need that changed, for a servicing quote where both sides are BrightRock (calc.servicingChanges: the same sentences in the PDF and the Presentation). */
  function svChangesHTML(q) {
    var c = calc.servicingChanges(state, q); if (!c.bright) return '';
    return '<h4>What changes</h4>' + (c.sentences.length ? '<ul class="svchg">' + c.sentences.map(function (x) { return '<li class="' + x.status + '">' + esc(x.text) + '</li>'; }).join('') + '</ul>' : '<p class="foot">Nothing changed on any need.</p>');
  }
  function svTop(q, p) {
    var d = calc.servicingPolicy(state, q), ref = d ? [d.insurer || 'Policy', d.policyNo].filter(Boolean).join(' ') : '';
    return '<p class="blue svnote">' + esc(schema.SV_MEANING[q.kind] || '') + (d ? ' <b>On ' + esc(ref) + '</b>' + (d.product ? ' (' + esc(d.product) + ')' : '') + '.' : ' <b>Not tied to a policy yet: choose the policy above.</b>') + '</p>' +
      '<div class="grid qh svwhy">' + lab('Reason for the change', '<textarea data-p="' + p + '.reason" data-k="text" rows="2" placeholder="Why the policy is changing"' + (state.newer ? ' disabled' : '') + '>' + esc(q.reason || '') + '</textarea>') + '</div>' + draftLine(q.reasonSrc, 'data-reasondraftok', p, !!state.newer);
  }
  /* ---------- Studio 3.0: ONE page layout for every section (spec section 3): the title (the menu name), one grey line, the summary table with its Total row, See more on each row (the detail block under it), + Add, the empty state. ---------- */
  function pnote(t) { return '<p class="pnote">' + esc(t) + '</p>'; }
  function emptyLine(t) { return '<p class="empty-list">' + esc(t) + '</p>'; }
  function ychip(date, why) { var y = calc.olderYear(state, date); return y ? ' <span class="ychip" title="' + esc(why || ('From ' + y + ', not this review')) + '">' + y + '</span>' : ''; }
  /* Where a figure came from and its date (spec 5.2): "Statement 22/10/2026", "Astute 25/11/2026", "Fact Find 20/11/2026", with the year chip when it is from an earlier year. */
  function srcText(s, fallbackDate) {
    var k = s && s.kind, d = (s && s.date) || fallbackDate || '', w = k === 'letter' ? 'Welcome letter' : k === 'astute' ? 'Astute' : k === 'factfind' ? 'Fact Find' : k === 'schedule' || k === 'group' ? 'Statement' : k === 'proposal' ? 'Quote' : (k ? 'Document' : '');
    return w ? esc(w + (d ? ' ' + d : '')) + ychip(d) : '<span class="none">&ndash;</span>';
  }
  function polSrc(it) {
    var s = it.src || {};
    if (s.kind === 'astute' || s.kind === 'schedule') return calc.schedWord(it);
    if (it.st === 'ff' || (s.kind === 'factfind')) return 'from Fact Find, waiting for schedule';
    return '';
  }
  /* Studio 3.5.3 (items 4, 5, Paul): the broker on record on every item: a green tick for Wealth Revolution (and its specialists, named), a red cross for another broker, amber when it is not known (never a guess). calc.brokerOf decides. */
  var BK_ICON = { wr: '&#10003;', not: '&#10007;', unknown: '?' };
  function bkTip(b) { return 'Broker on record: ' + b.text + (b.from ? ' (from ' + b.from + ')' : ''); }
  function bkIcon(it, key) { var b = calc.brokerOf(it, key); return '<span class="bk bk-' + b.st + '" data-bk="' + b.st + '" title="' + esc(bkTip(b)) + '" aria-label="' + esc(bkTip(b)) + '">' + BK_ICON[b.st] + '</span>'; }
  function bkText(it, key) { var b = calc.brokerOf(it, key); return '<small class="d bkt bk-' + b.st + '" data-bkt="' + b.st + '">' + esc(b.st === 'unknown' ? b.text : 'Broker on record: ' + b.text) + '</small>'; }
  function bkCell(it, key) { var b = calc.brokerOf(it, key); return '<span class="bkc bk-' + b.st + '" data-bk="' + b.st + '" title="' + esc(bkTip(b)) + '"><span class="bk bk-' + b.st + '">' + BK_ICON[b.st] + '</span> ' + esc(b.text) + '</span>'; }

  /* ---------- 7.1 Personal risk policies ---------- */
  function policyRow(e, idx) {
    var it = e.item, su = calc.policySummary(it), has = calc.activeLines(it).length, tick = bkIcon(it), wl = calc.activeLines(it).map(calc.waitVal).filter(function (w) { return w && w !== 'N/A'; })[0];
    var b = it.benefits || {}, bd = function (k) { return b[k] ? '<small class="d bd">' + esc(b[k]) + '</small>' : ''; }, at = state.blocks.policies.items.indexOf(it), p = 'blocks.policies.items.' + at;
    return '<tr class="pol"' + (at >= 0 ? ' data-row="' + p + '"' : '') + '><td colspan="2">' + (at >= 0 ? stb(p) : '') + tick + ' <b>' + esc(calc.polName(it)) + '</b>' + '<small class="d ptype' + (calc.policyTypeOf(state, it) ? '' : ' amberline') + '">' + esc(calc.policyTypeLabel(state, it)) + '</small>' + (it.noSchedule ? '<small class="d amberline nosched">' + NO_SCHED + '</small>' : '') + (at >= 0 && !e.derived && !state.newer ? polRemoveBtns(p, it) : '') + '<small class="d">' + esc([it.product, calc.polStart(it)].filter(Boolean).join(' · ')) + (e.derived ? ' · from the accepted quote' : '') + '</small><small class="d src">' + esc(polSrc(it)) + '</small>' + (calc.ratesOf(state, it) ? '<small class="d rates red">' + esc(calc.ratesOf(state, it).label) + '</small>' : '') + bkText(it) + (at >= 0 ? '<span class="dvrow">' + vb(p) + seeBtn(it.id) + '</span>' : '') + '</td>' +          /* Studio 3.4: a policy's name spans the standard table's Need and Term columns (a policy has no term of its own) */
      '<td class="c">' + (has ? amt(su.life) : amt(null)) + bd('life') + '</td><td class="c">' + (has ? amt(su.sev) : amt(null)) + bd('sev') + '</td><td class="c">' + (has ? amt(su.lsd) : amt(null)) + bd('lsd') + '</td><td class="c">' + (has ? pm(su.ip) : amt(null)) + bd('ip') + '</td>' + (NCOLI(it) === 11 ? '<td class="c retr" data-retr="self">' + (has ? pm(su.retr) : amt(null)) + '</td>' : '') +
      '<td class="c">' + esc(has ? su.wait : '') + '</td><td class="c">' + aciShow(it) + '</td><td class="c">' + abiSummary(it) + '</td><td class="c">' + (calc.isNum(it.premium) ? '<span class="a">' + RP(it.premium) + '</span>' : calc.premWord(it) ? '<span class="word prate">' + esc(calc.premWord(it)) + '</span>' : amt(null)) + '</td></tr>';          // 3.10.17 (h): a rate per R1000 as printed
  }
  /* Studio 3.10 (Paul, items 10 and 11): the Type of policy box; filled by the page when the rules are definite (amber until Paul chooses or ticks), empty when not (the question after a load asks) */
  function ptypeSel(p, it) {
    var cur = it.policyType || calc.policyTypeOf(state, it), amber = !it.policyType && !!cur, ro = state.newer ? ' disabled' : '';
    return '<select class="ptypesel' + (amber ? ' ptamber' : '') + '" data-ptype="' + p + '" title="' + esc(it.policyType ? 'Chosen by you' : calc.policyUse(state, it).why || '') + '"' + ro + '><option value=""' + (cur ? '' : ' selected') + '>Personal or business?</option>' +
      calc.POLICY_TYPES.map(function (o) { return '<option value="' + o.id + '"' + (o.id === cur ? ' selected' : '') + '>' + esc(o.l) + '</option>'; }).join('') + '</select>';
  }
  function setPolicyType(path, v) { var it = store.pathGet(state, path); if (!it) return; if (v) it.policyType = v; else delete it.policyType; touch(); redraw(); }
  /* the question (item 10 b): asked before a load finishes, once for each policy the rules cannot decide; the answer is saved, never asked again */
  function askPolicyTypes() {
    return Promise.resolve();          /* Studio 3.10.36 (B2, Paul 13/12 19:43): the personal-or-business pop-up is removed: personal unless a document says business */
    var list = calc.useAsks(state); if (!list.length) return Promise.resolve();
    return list.reduce(function (pr, it) { return pr.then(function () { return askOneType(it); }); }, Promise.resolve());
  }
  function askOneType(it) {
    return new Promise(function (resolve) {
      var dlg = document.createElement('dialog'), done = false; dlg.className = 'fdlg ptypedlg';
      var name = calc.askName(state, it);          /* Studio 3.10.13 (item 3): the number, else the Fact Find row's product and cover */
      dlg.innerHTML = '<h3>Personal or business policy?</h3><p>' + esc(name) + ': ' + esc(calc.policyUse(state, it).why || 'it is not clear whether this is personal or business') + '.</p><p class="foot">Is it a personal policy or a business policy (keyman / buy and sell / contingent liability)?</p>' +          /* Studio 3.10.11 (item 5): the question names insurer, policy number and why */
        '<div class="fbtns ptbtns"><button type="button" class="btn small" data-pt="personal">Personal</button><button type="button" class="btn small" data-pt="keyman">Business - keyman</button><button type="button" class="btn small" data-pt="buysell">Business - buy and sell</button><button type="button" class="btn small" data-pt="contingent">Business - contingent liability</button><button type="button" class="btn small ghost" data-pt="cancel" title="Close: nothing is changed (the box stays empty and amber)">Cancel</button></div>';
      document.body.appendChild(dlg);
      function end() { if (done) return; done = true; dlg.close(); dlg.remove(); resolve(); }
      dlg.addEventListener('click', function (e) { var b = e.target.closest('[data-pt]'); if (!b) return; if (b.getAttribute('data-pt') === 'cancel') { end(); return; } it.policyType = b.getAttribute('data-pt'); touch(); end(); });          /* Studio 3.10.13 (item 3): Cancel changes nothing */
      dlg.addEventListener('cancel', function (e) { e.preventDefault(); end(); });          // left for later: the box stays empty and amber
      dlg.showModal();
    });
  }
  /* Studio 3.10 (Paul, item 8): two Remove buttons on every policy, each with Undo and a hover text; the OneDrive files are never touched */
  var NO_SCHED = 'No policy schedule on file - add one';
  var RM_SCHED_TIP = 'Removes this schedule and its figures, but keeps the policy listed so you can add the correct schedule. The file in your folder is not touched.';
  var RM_POL_TIP = 'Removes this whole policy from the Overview (for example a policy picked up by mistake, or one that has lapsed or been cancelled). The file in your folder is not touched.';
  var schedUndo = {};
  function polRemoveBtns(p, it) {
    return '<span class="polrm">' + (it.noSchedule ? '' : '<button type="button" class="lnk rmsched" data-delsched="' + p + '" title="' + esc(RM_SCHED_TIP) + '">Remove policy schedule</button>') +
      '<button type="button" class="lnk rmpol" data-delpol="' + p + '" title="' + esc(RM_POL_TIP) + '">Remove policy</button></span>';
  }
  function polNotices(biz) {
    var list = state.blocks.policies.items || [], out = '';
    if (!biz) calc.ffAmbigNotes(state).forEach(function (g) { var i0 = list.indexOf(g.items[0]); out += '<p class="amberline ffambig" data-ffambig="blocks.policies.items.' + i0 + '" data-ffrows="' + g.rows + '">' + esc(g.text) + '</p>'; });          /* Studio 3.10.13 (item 0): ONE amber note per insurer, never a question (3.10.11 drew one per row) */
    list.forEach(function (it, i) {
      var p = 'blocks.policies.items.' + i;
      if (!!biz !== calc.isBusiness(state, it)) return;          // Studio 3.10.1: a business policy's notices show on Business cover
      if (it.removed && fresh(p)) out += '<p class="gone" data-notice="' + p + '">' + esc(calc.polName(it)) + ' removed from the Overview. <button type="button" class="lnk" data-undo="' + p + '">Undo</button></p>';
      if (!it.removed && schedUndo[p] && fresh(p + '.schedule')) out += '<p class="gone" data-notice="' + p + '.schedule">The policy schedule of ' + esc(calc.polName(it)) + ' was removed; the policy stays listed. <button type="button" class="lnk" data-undosched="' + p + '">Undo</button></p>';
    });
    return out;
  }
  /* The ABI column of a policy row (spec 7.1): the policy's own, else each line's (5% / 0% / 3% / 3%). */
  function abiSummary(it) { var v = calc.abiList(it); return v ? '<span class="a abil">' + esc(v).replace(/ \/ /g, ' /&#8203; ') + '</span>' : pctShow(null); }
  function policyTots(biz) {
    var NC = NCOL(biz), RT = NC === 11;          /* Studio 3.10.13 (item 2) */
    var L = biz ? calc.bizEntries(state) : calc.policies(state), pt = calc.policyTotals(state, L), st = calc.policySummaryTotals(state, L);          /* Studio 3.5.2 (item 3); 3.10.1: business cover has its own totals */
    var jn = calc.jointNotes(state, L), age = ageOf({}) ? ' (Age ' + ageOf({}) + ')' : '';          /* Studio 3.10 (item 2) */
    /* Studio 3.10.8 (Paul's approved mock-up, 09/12 12:45): ONE Total covers row at the BOTTOM, below the last policy card: a heading row, the client's own figures across every personal risk policy (the Retrenchment protector in
       its own column, never added to the income protector; the spouse's figures never added), and a note under it. The Capital Legacy plan is never here. */
    return '<tr class="tothead"><th colspan="2" class="tch">' + esc(calc.totalCoversHeading(state, L, biz)) + '</th><th>Life cover</th><th>Severe illness</th><th>Lump sum disability' + age + '</th><th>Income protector' + age + '</th>' + (RT ? '<th class="retrh">' + esc(calc.RETR_LABEL) + '</th>' : '') + '<th class="twait"><svg class="hg" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/></svg>Waiting period</th><th>ACI</th><th>ABI</th><th>Premium</th></tr>' +          /* Studio 3.10.12 (Fix Skills chat, Paul's uniformity rule): the headings in words, as in the Presentation; the cells under them stay empty */
      '<tr class="tot grand" data-totcov="1"><td colspan="2">' + (biz ? 'Total business cover' : calc.TOTAL_COVERS) + '</td><td class="c">' + amt(st.life) + '</td><td class="c">' + amt(st.sev) + '</td><td class="c">' + amt(st.lsd) + '</td><td class="c">' + pm(st.ip) + '</td>' + (RT ? '<td class="c retr" data-retrtot="1">' + pm(st.retr) + '</td>' : '') + '<td colspan="3"></td><td class="c">' + (calc.isNum(pt.premium.all) ? '<span class="a">' + RP(pt.premium.all) + '</span>' : '') + '</td></tr>' +
      (calc.totalCoversNote(state, L) ? '<tr class="totnote"><td colspan="' + NC + '"><small>' + esc(calc.totalCoversNote(state, L)) + '</small></td></tr>' : '') + (jn.length ? '<tr class="jnote"><td colspan="' + NC + '"><small>Total premium ' + esc(jn.join('; ')) + '.</small></td></tr>' : '');
  }
  /* Studio 3.10.1 (Paul 08/12 11:21): the Capital Legacy estate protection card, after the personal policies; NOT the four pillars and never in a total */
  function legacyCardHTML() {
    var L = calc.legacyCard(state); if (!L) return '';
    var it = L.item, p = 'blocks.other.items.' + state.blocks.other.items.indexOf(it);
    var meta = [L.product, L.underwriter ? 'Underwritten by ' + L.underwriter : '', L.start ? 'Start ' + L.start : '', L.scheduleDate ? 'Schedule ' + L.scheduleDate : ''].filter(Boolean).join(' \u00b7 ');
    var rows = L.benefits.map(function (b) { var w = calc.legacyWhat(b.name) + (calc.isNum(b.pct) ? ' (fee indemnity ' + calc.fmtPct(b.pct) + ')' : ''); return '<tr><td><b>' + esc(b.name) + '</b></td><td>' + esc(w || '') + '</td><td class="c">' + amt(b.amount) + '</td></tr>'; }).join('') +
      (L.planValue != null ? '<tr class="tot"><td><b>Plan value</b></td><td></td><td class="c">' + amt(L.planValue) + '</td></tr>' : '');
    return '<article class="qcard legcard" data-row="' + p + '" data-legacy="1"><header>' + bkIcon(it, 'legacy') + '<h3>' + esc(L.heading) + '</h3><span class="chip legchip">' + esc(calc.LEGACY_LABEL) + '</span><span class="chip nocount">' + esc(calc.LEGACY_NOT_COUNTED) + '</span>' + vb(p) + '<span class="grow"></span>' + (L.premium != null ? '<span class="a">' + RP(L.premium) + ' p.m.</span>' : '') +
      '<button type="button" class="x" data-upi="' + p + '|other">Upload policy schedule&hellip;</button>' + (it.plan ? '<button type="button" class="lnk rmsched" data-delsched="' + p + '" title="' + esc(RM_SCHED_TIP) + '">Remove policy schedule</button>' : '') + '</header>' +          /* Studio 3.10.5 (Paul 08/12 18:43 and 18:44): the row keeps its place to attach, view and remove its schedule */
      '<p class="foot">' + esc(meta) + '</p>' + bkText(it, 'legacy') + (L.linkedWill ? '<p class="foot legwill">' + esc(calc.LEGACY_WILL) + '</p>' : '') +
      (rows ? '<div class="ovw"><table class="ovt legben"><thead><tr><th>Benefit</th><th>What it does</th><th>Benefit amount</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '') +
      (L.facts.length ? '<ul class="legfacts">' + L.facts.map(function (f) { return '<li><b>' + esc(f[0]) + ':</b> ' + esc(f[1]) + '</li>'; }).join('') + '</ul>' : '') + '</article>';
  }
  /* ---------- Studio 3.10.9 (Paul's approved mock-up, 09/12 16:26): ONE CARD PER POLICY in ONE column grid ----------
     heading (insurer + number, start, rates in red, View policy schedule, See more / See less) -> the figures table -> Policy total -> Loadings and exclusions -> the details panel BELOW (See more). Every policy table, every
     Policy total and the one TOTAL COVERS row share the same eleven columns, so each total sits under its pillar, open or closed. A joint policy is one card (the client's life first, the other life greyed, not counted);
     a policy the client is insured on but does not own shows the owner's row greyed, not counted, and its premium paid by the owner. */
  function polLives(it) {
    var sn = state.header && state.header.sname, cl = calc.lifeShort(state, it);
    if (calc.isJoint(it)) { var nm = calc.jointNames(it, state); return calc.lifeName(nm.self, sn) + ' and ' + calc.lifeName(nm.other, sn); }
    if (calc.insuredOnly(it)) return cl + ' insured, owned by ' + it.insuredOnly.owner;
    if (calc.spouseOwnText(it)) return calc.spouseOwnText(it);          /* Studio 3.10.17 (j): never "<client> insured" on the spouse's own policy */
    return cl + '\'s own life';
  }
  function polHeadHTML(e) {
    var it = e.item, at = state.blocks.policies.items.indexOf(it), p = 'blocks.policies.items.' + at, j = calc.isJoint(it), r = calc.ratesOf(state, it);
    var meta = [it.product, polLives(it), polSrc(it)].filter(Boolean).join(' \u00b7 ');
    return '<tr class="pol ph"' + (at >= 0 ? ' data-row="' + p + '"' : '') + '><td colspan="' + NCOLI(it) + '"><div class="phead">' + (at >= 0 ? stb(p) : '') + bkIcon(it) + ' <b class="pname">' + esc(calc.polName(it) + (j ? ' \u00b7 Joint life' : '') + ' \u00b7 ' + calc.polStart(it)) + '</b>' +
      (r ? '<span class="rates red">' + esc(r.label) + '</span>' : '') + bizBadgeHTML(it) + '<span class="pmeta">' + esc(meta) + (e.derived ? ' \u00b7 from the accepted quote' : '') + '</span>' +
      '<small class="d ptype' + (calc.policyTypeOf(state, it) ? '' : ' amberline') + '">' + esc(calc.policyTypeLabel(state, it)) + '</small>' + (it.noSchedule ? '<small class="d amberline nosched">' + NO_SCHED + '</small>' : '') + bkText(it) +
      (at >= 0 && !e.derived && !state.newer ? polRemoveBtns(p, it) : '') + (at >= 0 ? '<span class="dvrow">' + vb(p) + (OV.view && OV.view.cessionList ? OV.view.cessionList(state, p, it, 'studio') : '') + seeBtn(it.id) + '</span>' : '') + '</div></td></tr>';          /* Studio 3.10.5 (4c): Cession letters (n) beside View policy schedule */
  }
  function bizBadgeHTML(it) { var b = calc.bizBadge(state, it); return b ? '<span class="bizbadge">' + esc(b.text) + (b.owner ? ' <span class="bo">\u00b7 ' + esc(b.owner) + '</span>' : '') + '</span>' : ''; }          /* Studio 3.10.10 (row 7) */
  function polBodyHTML(e) {
    var it = e.item, at = state.blocks.policies.items.indexOf(it), cpath = 'blocks.policies.items.' + at;
    if (at < 0) return '<tbody class="plines">' + policyRow(e, 0) + '</tbody>';          // a policy worked out from an accepted quote: its summary row (it has no lines of its own to edit)
    var T = calc.stdTable(it, state), NC = T.ncol, hd = stdHeadHTML(T, it).replace('<thead><tr>', '<tr class="phd">').replace('</tr></thead>', '</tr>');
    var shut = !isOpen(it.id), body = shut ? '' : (T.rows.map(function (r, k) { return stdRowHTML(cpath, it, T, r, k); }).join('') || '<tr><td colspan="' + NC + '" class="empty">No figures read yet.</td></tr>');          /* Studio 3.10.11 (item 8): a closed card shows no need lines, only its totals row */
    if (shut && !calc.activeLines(it).length) body = '<tr><td colspan="' + NC + '" class="empty">No figures read yet.</td></tr>';
    if (it.creditLife && !calc.activeLines(it).length) body = '<tr class="credit"><td colspan="' + NC + '" class="empty credit">' + esc(creditText(it)) + '</td></tr>';          /* Studio 3.10.17 (h): a credit life plan has no amounts to read: its benefits in words and its premium as printed */
    if (T.ownerRow && !shut) body += '<tr class="ln spouse owner" data-owner="1"><td class="need"><b>' + esc(T.ownerRow.name) + '</b><small class="spnote">' + esc(T.ownerRow.note) + '</small></td><td colspan="' + (NC - 2) + '" class="c"><span class="na">' + esc(T.ownerRow.cell) + '</span></td><td class="c"><small class="jprem">' + esc(T.premiumLabel) + '</small></td></tr>';
    var gone = (it.lines || []).map(function (l, i) { var p = cpath + '.lines.' + i, tl = schema.lineTypesById[l.type] || schema.lineTypesById.other; return l.removed && fresh(p) ? '<tr class="removed" data-row="' + p + '" data-notice="' + p + '"><td colspan="' + NC + '"><span class="gone">' + esc(l.label || tl.l) + ' removed.</span> <button type="button" class="lnk" data-undo="' + p + '">Undo</button></td></tr>' : ''; }).join('');
    var tot = calc.activeLines(it).length ? '<tbody data-comp="ptot|' + it.id + '">' + compHTML('ptot', it.id) + '</tbody>' : '';
    var gl = calc.guideLine(it), ced = T.rows.some(function (r) { return r.cells.ip && r.cells.ip.instalment; });
    var more = isOpen(it.id) ? '<tr class="pmore" data-dtl="' + esc(it.id) + '"><td colspan="' + NC + '">' + policyCard(it, at, true) + '<p class="pguide' + (gl.has ? '' : ' none') + '" data-pguide="' + esc(it.id || '') + '">' + esc(gl.text) + (gl.url ? ' <a href="' + esc(gl.url) + '" target="_blank" rel="noopener">View guide</a>' : '') + '</p>' +
      (ced ? '<p class="foot">Instalment Protector: if the client is retrenched, the insurer pays each debt\'s instalment straight to the bank, for a period set by the insurer\'s rules.</p>' : '') + '<p class="foot lnnote">Lines come from the document only: to change a line, replace the document.</p>' + policyUnder(it, cpath) + '</td></tr>' : '';
    return '<tbody class="plines" data-plines="' + esc(it.id) + '">' + hd + body + gone + '</tbody>' + tot + '<tbody class="pafter"><tr class="pterms"><td colspan="' + NC + '">' + termsBlockHTML(it) + '</td></tr>' + more + '<tr class="pgap"><td colspan="' + NC + '"></td></tr></tbody>';
  }
  function policyTable(biz) {          /* Studio 3.10.1 (Paul 08/12 10:57): the business policies use this same table, card, lines, terms, pay-out and buttons, with their own totals */
    var ps = biz ? calc.bizEntries(state) : calc.policies(state), ri = calc.replacementInfo(state), rc = biz ? 'bizrow' : 'polrow';
    if (!ps.length) return biz ? '' : polNotices() + emptyLine('No personal risk policies in place.');
    var cards = ps.map(function (e, i) { return '<tbody data-comp="' + rc + '|' + i + '">' + polHeadHTML(e) + '</tbody>' + pendNote(e) + cancelNote(e) + polNote(e, ri) + polBodyHTML(e); }).join('');
    var oa = '<div class="openall"><button type="button" class="lnk" data-openall="' + (biz ? 'biz' : 'pol') + '|1">Open all</button><button type="button" class="lnk" data-openall="' + (biz ? 'biz' : 'pol') + '|0">Close all</button></div>';          /* Studio 3.10.10 (row 14): Open all / Close all above the section */
    return (biz ? '' : polNotices()) + oa + '<div class="ovw"><table class="ovt pols std pcards' + (biz ? ' bizpols' : '') + (NCOL(biz) === 11 ? '' : ' noretr') + '">' + (NCOL(biz) === 11 ? POL_COLGROUP : POLNR_COLGROUP) + cards +
      '<tbody class="totbottom" data-comp="' + (biz ? 'biztot' : 'poltot') + '|">' + policyTots(biz) + '</tbody></table></div>' + polClientList(ps);          /* Studio 3.10.19 (item u): the policies' client texts under the table (the locked golden table is untouched) */          /* Studio 3.10.8 (Paul 09/12 12:38): ONE Total covers row at the BOTTOM, below the last policy */
  }
  function policiesBlock() {
    return pnote('Each policy from its latest-dated schedule or Astute report; a schedule always wins over a classic overview, which is only a cross-check; differences are listed as a check. A policy the Fact Find lists waits for its schedule.') + policyTable() +
      '<div class="blockacts"><button type="button" class="addrow big" data-upc="policies" title="Opens the client\'s Policy Schedules folder: pick the schedule and the page reads the whole policy. If the folder is not found, the normal file window opens.">+ Add policy schedule&hellip;</button></div>';
  }

  /* ---------- 7.2 Group benefits: the five fixed rows, one line per scheme in each row (Paul, answer h) ---------- */
  var GROUP_ROWS = [['life', 'Group life cover'], ['sev', 'Severe illness'], ['lsd', 'Lump sum disability'], ['ip', 'Income disability (p.m.)'], ['funeral', 'Funeral cover']];
  function groupSchemes() { return calc.groupItems(state).filter(function (g) { return g.kind === 'risk'; }); }
  function groupCell(g, k) {
    var c = g[k], zero = g.astuteZero && g.astuteZero.list && g.astuteZero.list.indexOf(k) >= 0, has = c && calc.isNum(c.amount) && c.amount > 0;
    var amount = has ? (k === 'ip' ? pm(c.amount) : amt(c.amount)) : (zero ? '<span class="na notdoc" title="Astute lists it with R0: not supplied, never no cover">Not supplied</span>' : (c && c.amount === 'Not found' ? '<span class="na notdoc">' + calc.NOT_ON_DOC + '</span>' : '<span class="na">N/A</span>'));          /* Studio 3.8 (3.7.1 b): an empty group cell is N/A, never a dash */
    var ends = c && c.endAge != null && c.endAge !== '' && c.endAge !== 'Not found' ? (/^\d+$/.test(String(c.endAge)) ? 'To age ' + c.endAge : String(c.endAge)) : '';
    var wait = k === 'ip' || k === 'lsd' ? calc.groupWait(g, k) : 'N/A';          /* Studio 3.10.32 (item 18): the lump sum disability's own waiting period */
    var src = c && c.from === 'astute' ? { kind: 'astute', date: c.date } : (g.src && g.src.kind === 'factfind' && !g.statementDate ? { kind: 'factfind', date: (g.ffv && g.ffv.date) || (state.factFind && state.factFind.facts && state.factFind.facts.header && state.factFind.facts.header.date) } : { kind: 'group', date: g.statementDate });
    return { has: has || zero, amount: amount, ends: ends, wait: wait, src: has || zero ? srcText(src) : '' };
  }
  function groupTable() {
    var gs = groupSchemes();
    if (!gs.length) return emptyLine('No group benefits in place.');
    var rows = GROUP_ROWS.map(function (r) {
      var cells = gs.map(function (g) { return { g: g, c: groupCell(g, r[0]) }; }), lines = function (f) { return cells.map(function (x) { return '<div class="gl">' + f(x) + '</div>'; }).join(''); };
      return '<tr data-gben="' + r[0] + '"><td><b>' + esc(r[1]) + '</b></td><td>' + lines(function (x) { return bkIcon(x.g) + ' ' + esc(calc.tradeName(x.g.provider) || 'Group scheme'); }) + '</td><td class="c">' + lines(function (x) { return x.c.amount; }) + '</td><td class="c">' + lines(function (x) { return esc(x.c.ends) || '<span class="na">N/A</span>'; }) + '</td><td class="c">' +
        lines(function (x) { return x.c.wait === 'N/A' ? '<span class="na">N/A</span>' : (esc(x.c.wait) || '<span class="na">N/A</span>'); }) + '</td><td>' + lines(function (x) { return x.c.src || '<span class="na">N/A</span>'; }) + '</td></tr>';
    }).join('');
    var sum = gs.map(function (g) { return '<div class="grpsum"><b>' + esc(calc.tradeName(g.provider) || 'Group scheme') + '</b><ul>' + calc.groupSummary(g).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>'; }).join('');          // Studio 3.10.24 (item 5)
    return sum + '<div class="ovw"><table class="ovt grp"><thead><tr><th>Benefit</th><th>Provider</th><th>Amount</th><th>Ends at</th><th>Waiting period</th><th>Source and date</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  function groupFlag() {
    var old = groupSchemes().filter(function (g) { return g.statementDate && calc.olderYear(state, g.statementDate); });
    return old.map(function (g) { return '<p class="amber zeronote grpflag">' + esc('Group figures are the latest we have (statement ' + g.statementDate + '). Ask the employer for a current statement.') + '</p>'; }).join('');
  }
  function groupDetailHTML() {          // Studio 3.3 (item 3): the salary, the multiple, the funeral of spouse and children, the income benefit's initial period, a multiple-only group life (to check)
    var ls = []; calc.groupItems(state).forEach(function (g) { calc.groupDetail(g).forEach(function (d) { ls.push('<li' + (d.check ? ' class="tocheck"' : '') + '><b>' + esc(calc.tradeName(g.provider) || 'Group scheme') + ':</b> ' + esc(d.text) + (d.check ? ' - to check' : '') + '</li>'); }); });
    return ls.length ? '<ul class="grpdetail">' + ls.join('') + '</ul>' : '';
  }
  function groupBlock() {
    var items = state.blocks.group.items;
    return pnote('The five group benefits, each from its newest statement (Astute where it is newer). Investments and retirement funds have their own pages.') + (calc.groupYearNote(state) ? '<p class="yearnote">' + esc(calc.groupYearNote(state)) + '</p>' : '') + '<div data-comp="grouptab|">' + groupTable() + '</div>' + groupDetailHTML() + groupFlag() + zeroNotes() +
      items.map(function (it, i) { if (it.removed || it.kind !== 'risk') return ''; var o = isOpen(it.id); return '<div class="seemorerow"><b>' + esc(calc.tradeName(it.provider) || 'Group scheme') + '</b> ' + seeBtn(it.id) + '</div>' + (o ? groupCard(it, i) : stmtsHTML(it, 'blocks.group.items.' + i, 'studio')); }).join('');          /* Studio 3.8 (Paul, item 5): the statements on file are shown, never only under See more */
  }

  /* ---------- 7.3 Investments: the discretionary money only (tax-free savings, unit trusts, endowments, other plans) ---------- */
  /* Studio 3.0 (Paul, 1 December 19:52: no chat box; the Studio shows what it would have asked): where two sources of a figure disagree, both values with their source and date, and a button for each; Paul's pick is his check. */
  function pickHTML(it, p, keys) {
    return calc.sourceConflicts(it, keys).map(function (c) {
      var side = function (x, from) { return '<button type="button" class="lnk pickb" data-pick="' + esc(p + '|' + c.key + '|' + from) + '">Use ' + esc(x.word) + (x.date ? ' ' + esc(x.date) : '') + ' ' + esc(R(x.value)) + (x === c.win ? ' (used now)' : '') + '</button>'; };
      var docSide = c.win.word === 'Fact Find' ? c.lose : c.win, ffSide = c.win.word === 'Fact Find' ? c.win : c.lose;
      return '<small class="pick amber">' + esc((c.key === 'monthly' ? 'Contribution' : 'Value') + ': two sources disagree.') + ' ' + side(docSide, 'doc') + ' ' + side(ffSide, 'ff') + '</small>';
    }).join('');
  }
  function invRow(i) {
    var at = state.blocks.investments.items.indexOf(i), p = 'blocks.investments.items.' + at, vs = i.valueSource || {};
    return '<tr class="pol" data-row="' + p + '"><td>' + stb(p) + bkIcon(i) + ' <b>' + esc(calc.tradeName(i.provider) || 'Investment') + '</b><small class="d">' + esc(i.product || '') + '</small>' + (calc.letterText(i) ? '<small class="d lettr">' + esc(calc.letterText(i)) + '</small>' : '') + bkText(i) + '<span class="dvrow">' + vb(p) + seeBtn(i.id) + '</span></td><td class="c">' + numCell(i) + '</td><td class="c">' + (i.startDate ? esc(i.startDate) : '<span class="none nof">Not on file</span>') +
      '</td><td class="c">' + (i.letter && !calc.isNum(i.gross) ? '<span class="na notdoc">' + calc.NOT_ON_FILE + '</span>' : amt(i.gross)) + '</td><td>' + srcText(vs, i.valueDate)          /* Studio 3.10.18 (item l): a plan known from its welcome letter: the value is Not on file */ + pickHTML(i, p, ['gross', 'monthly']) + '</td><td class="c">' + (calc.isNum(i.monthly) ? '<span class="a">' + RP(i.monthly) + '</span><small class="pm">p.m.</small>' : amt(null)) + '</td><td class="c">' + rorShow(i) + '</td></tr>';
  }
  function invTots() { var pi = calc.personalInvestments(state), sh = calc.invShow(pi), nof = '<span class="na notdoc">' + calc.NOT_ON_FILE + '</span>'; return '<tr class="tot grand"><td>Total</td><td></td><td></td><td class="c">' + (calc.isNum(sh.gross) ? amt(sh.gross) : nof) + '</td><td></td><td class="c">' + (calc.isNum(sh.monthly) ? '<span class="a">' + RP(sh.monthly) + '</span><small class="pm">p.m.</small>' : nof) + '</td><td></td></tr>'; }          // Studio 3.10.17 (e): never R0.00 for nothing
  function invTable() {
    var items = calc.discretionary(state);
    if (!items.length) return emptyLine('No personal investments in place.');
    var rows = items.map(function (i) { return '<tbody data-comp="invrow|' + i.id + '">' + invRow(i) + '</tbody>'; }).join('');          /* Studio 3.5.1: the detail opens below the Total row */
    var dtl = items.map(function (i) { return isOpen(i.id) ? '<tbody class="dtl" data-dtl="' + esc(i.id) + '"><tr><td colspan="7">' + invCard(i, state.blocks.investments.items.indexOf(i)) + '</td></tr></tbody>' : ''; }).join('');
    return '<div class="ovw"><table class="ovt inv"><thead><tr><th>Investment</th><th>Policy number</th><th>Start date</th><th>Value</th><th>Value date and source</th><th>Contribution p.m.</th><th>Rate of return</th></tr></thead>' + rows + '<tbody data-comp="invtot|">' + invTots() + '</tbody>' + dtl + '</table></div>';
  }
  function investmentsBlock() { return pnote('Discretionary investments, each value from its newest statement. Retirement annuities are on Retirement and pension / provident funds.') + invFromRisk() + invTable(); }
  function invFromRisk() { var l = calc.investFromRisk(state); return l.length ? '<div class="invrisk">' + l.map(function (it) { return '<small class="amberline d" data-invrisk="1">' + esc(calc.investFromRiskText(it, state)) + '</small>'; }).join('') + '</div>' : ''; }          /* Studio 3.10.10 (row 12) */

  /* ---------- 7.4 Retirement funds: every RA, pension, provident and preservation fund ---------- */
  function numCell(x) { var ns = calc.numShown(x); return ns.text ? (ns.astute ? '<small class="astno">' + esc(ns.text) + '</small>' : esc(ns.text)) : '<span class="none nof">Not on file</span>'; }          // Studio 3.10.25 (item 1)
  function fundRow(f) {
    var it = f.item, p = 'blocks.' + f.block + '.items.' + state.blocks[f.block].items.indexOf(it), poi = '<span class="na notdoc" title="No payslip on file">POI needed</span>';
    var ee = f.employee === 'N/A' ? '<span class="na">N/A</span>' : calc.isNum(f.employee) ? '<span class="a">' + RP(f.employee) + '</span><small class="pm">p.m.</small>' + (f.employeeFrom ? '<small class="d ffsrc">' + esc(f.employeeFrom) + '</small>' : '') + (f.type === 'RA' && calc.isNum(f.increase) ? '<small class="d">+' + esc(calc.fmtPct(f.increase)) + ' a year</small>' : '') : (f.employerFund ? poi : amt(null));
    var er = f.employer === 'N/A' ? '<span class="na">N/A</span>' : (calc.isNum(f.employer) ? '<span class="a">' + RP(f.employer) + '</span><small class="pm">p.m.</small>' : poi);
    return '<tr class="pol" data-row="' + p + '"><td>' + stb(p) + bkIcon(it) + ' <b>' + esc(calc.tradeName(f.provider) || 'Fund') + '</b><small class="d">' + esc(f.product || '') + '</small>' + (f.administrator ? '<small class="d admin">administered by ' + esc(f.administrator) + '</small>' : '') + bkText(it) + (f.employerFund ? '<small class="d">Through employer</small>' : '') + '<span class="dvrow">' + vb(p) + seeBtn(it.id) + '</span></td><td class="c">' + esc(f.type) + '</td><td class="c">' + numCell(f) + '</td><td class="c">' + (f.startDate ? esc(f.startDate) : '<span class="none nof">Not on file</span>') +
      '</td><td class="c">' + amt(f.value) + '</td><td>' + srcText(f.source, f.date) + pickHTML(it, p, f.block === 'investments' ? ['gross', 'monthly'] : ['value']) + '</td><td class="c">' + ee + (f.words ? '<small class="d src cwords">' + esc(calc.contribLine(f.words)) + '</small>' : '') + '</td><td class="c">' + er + '</td><td class="c">' + rorShow(it) + '</td></tr>';
  }
  function poiCell(v, poi) { if (v === 'N/A' || v === calc.NOT_ON_FILE) return '<span class="na' + (v === 'N/A' ? '' : ' notdoc') + '">' + v + '</span>'; return poi && !(calc.isNum(v) && v > 0) ? '<span class="na notdoc">POI needed</span>' : '<span class="a">' + RP(v) + '</span>' + (poi ? '<small class="d"><span class="na notdoc">POI needed</span></small>' : ''); }          // Studio 3.1: with no payslip a total of nothing says POI needed, never R0
  function retireHTML() {
    var fs = calc.retirementFunds(state), t = calc.fundTotals(state), sh = calc.fundShow(t);          // Studio 3.10.17 (e)
    if (!fs.length) return pnote('Retirement annuities, pension, provident and preservation funds.') + emptyLine('No retirement funds in place.');
    var rows = fs.map(function (f) { return '<tbody>' + fundRow(f) + '</tbody>'; }).join('');          /* Studio 3.5.1: the detail opens below the Total row */
    var dtl = fs.map(function (f) { var it = f.item, at = state.blocks[f.block].items.indexOf(it); return isOpen(it.id) ? '<tbody class="dtl" data-dtl="' + esc(it.id) + '"><tr><td colspan="9">' + (f.block === 'investments' ? invCard(it, at) : groupCard(it, at)) + '</td></tr></tbody>' : ''; }).join('');
    var poiTxt = '<span class="na notdoc">POI needed</span>';
    return pnote('Retirement annuities, pension, provident and preservation funds. A fund\'s contributions come from the payslip (POI); an RA\'s from the client.') +
      '<div class="ovw"><table class="ovt ret"><thead><tr><th>Fund</th><th>Type</th><th>Policy number</th><th>Start date</th><th>Value</th><th>Value date and source</th><th>Employee contribution p.m.</th><th>Employer contribution p.m.</th><th>Rate of return</th></tr></thead>' + rows +
      '<tbody><tr class="tot grand"><td>Total</td><td></td><td></td><td></td><td class="c">' + (calc.isNum(sh.value) ? amt(sh.value) : '<span class="na notdoc">' + sh.value + '</span>') + '</td><td></td><td class="c">' + poiCell(sh.employee, t.poiNeeded) + '</td><td class="c">' + poiCell(sh.employer, t.poiNeeded) + '</td><td></td></tr></tbody>' + dtl + '</table></div>' +
      '<p class="foot sumline">Total employee contributions: ' + esc(calc.poiTotal(sh.employee, t.poiNeeded, ' (POI needed for a fund with no payslip)')) + '</p><p class="foot sumline">Total employer contributions: ' + esc(calc.poiTotal(sh.employer, t.poiNeeded, ' (POI needed)')) + '</p>';
  }

  /* ---------- 7.5 Medical aid, will & short-term: one row each ---------- */
  function otherRows() {
    var B = state.blocks.other.items, by = function (k) { return calc.active(B).filter(function (x) { return x.key === k; })[0]; }, will = by('will'), leg = by('legacy'), rows = [];
    var same = calc.willLegacySame(will, leg);          /* Studio 3.10.36 (C4) */
    [['medical', 'Medical aid', 'No medical aid.'], ['gap', 'Gap cover', 'No gap cover.'], ['will', 'Will', 'No will recorded.'], ['legacy', 'Legacy protection plan', ''], ['shortterm', 'Short-term insurance', 'No short-term insurance recorded.']].forEach(function (r) {
      var it = by(r[0]); if (!it) return;
      if (r[0] === 'legacy' && (!holdsOther(it) || same)) return;          // the legacy plan is part of the Will row when it is the same provider (never a second empty row)
      rows.push({ it: it, label: r[0] === 'will' && same ? calc.WILL_LEGACY : r[1], none: r[2], with: r[0] === 'will' && same ? leg : null, leg: r[0] === 'will' ? (leg && (same || !holdsOther(leg)) ? leg : null) : r[0] === 'legacy' ? it : null });          // Studio 3.10.6: the legacy plan the Will row carries (its schedule buttons sit on the row)
    });
    return rows;
  }
  /* Studio 3.10.6 (Fix Skills chat, Paul 09/12): the legacy protection plan's schedule buttons on the Will row itself, no See more needed, as on a policy row: Upload policy schedule... with none attached, then View policy schedule and Remove policy schedule */
  function legRowBtns(lg) {
    if (!lg) return '';
    var lp = 'blocks.other.items.' + state.blocks.other.items.indexOf(lg);
    return lg.plan ? vb(lp) + '<button type="button" class="lnk rmsched" data-delsched="' + lp + '" title="' + esc(RM_SCHED_TIP) + '">Remove policy schedule</button>' : '<button type="button" class="dvbtn legup" data-upi="' + lp + '|other">Upload policy schedule&hellip;</button>';
  }
  function otherBlock() {
    var rows = otherRows();
    var body = rows.map(function (r) {
      var it = r.it, at = state.blocks.other.items.indexOf(it), p = 'blocks.other.items.' + at, w = r.with, has = holdsOther(it) || !!w, fo = (state.factFind && state.factFind.facts && state.factFind.facts.other) || {}, ffb = ({ medical: fo.ma, gap: fo.gap, will: fo.will, shortterm: fo.shortterm }[it.key] || {}).broker;
      var ffans = String(({ medical: fo.ma, gap: fo.gap, will: fo.will, shortterm: fo.shortterm }[it.key] || {}).value || '').trim();          // "No gap cover." only when the Fact Find says none
      var bname = it.broker || (ffb && !/^(other broker|paul k)$/i.test(ffb) ? ffb : '');          // spec 4.2: the other broker's name (short-term: Cameron Maritz)
      var plan = calc.willPlan(it, w);          // Studio 3.10.25 (item 3): a separator between every part
      var note = calc.noteNoBroker(it.note) + (it.key === 'shortterm' ? (it.note ? ' · ' : '') + 'Managed by Cameron Maritz' : ''), lgm = r.leg || (it.key === 'will' && !rows.some(function (o2) { return o2.leg; })) ? calc.legacyMissing(state) : '';
      return '<tbody><tr class="pol" data-row="' + p + '"><td>' + stb(p) + '<b>' + esc(r.label) + '</b><span class="dvrow">' + legRowBtns(r.leg) + seeBtn(it.id) + '</span>' + (lgm ? '<small class="legmiss">' + esc(lgm) + '</small>' : '') + '</td><td>' + (has ? esc(calc.tradeName(it.company) || (w && calc.tradeName(w.company)) || '') || '<span class="none">&ndash;</span>' : (/^(no|none)$/i.test(ffans) ? '<span class="none">' + esc(r.none) + '</span>' : '<span class="none">&ndash;</span>')) + '</td><td>' + esc(plan) + '</td><td>' + (has || bname || it.ffBroker ? bkCell(it, it.key) : '') + '</td><td><small>' + esc(note) + '</small></td></tr></tbody>' +
        (isOpen(it.id) ? '<tbody class="dtl"><tr><td colspan="5">' + otherCard(it, at) + (w ? otherCard(w, state.blocks.other.items.indexOf(w)) : '') + '</td></tr></tbody>' : '');
    }).join('');
    var legGone = calc.active(state.blocks.other.items).filter(function (x) { var pp = 'blocks.other.items.' + state.blocks.other.items.indexOf(x); return x.key === 'legacy' && schedUndo[pp] && fresh(pp + '.schedule'); }).map(function (x) { var pp = 'blocks.other.items.' + state.blocks.other.items.indexOf(x); return '<p class="gone" data-notice="' + pp + '.schedule">The legacy protection plan\'s policy schedule was removed; the row stays. <button type="button" class="lnk" data-undosched="' + pp + '">Undo</button></p>'; }).join('');
    return legGone + pnote('From what the Fact Find asked and answered, and the newest Follow-Up Summary Notes; a legacy protection plan is the only document read here.') + '<div class="ovw"><table class="ovt oth"><thead><tr><th>Item</th><th>Provider</th><th>Plan / detail</th><th>Broker</th><th>Note</th></tr></thead>' + body + '</table></div>' + legacyCardHTML();          /* Studio 3.10.5 (Paul 08/12 18:30): the Capital Legacy plan's card, benefits and View schedule here, beside the Will, never under Personal risk policies */
  }
  function otherCard(it, i) { return withClient(otherCard0(it, i), 'blocks.other.items.' + i, it); }
  function otherCard0(it, i) {
    var p = 'blocks.other.items.' + i, nm = (schema.OTHER_KEYS.filter(function (k) { return k.key === it.key; })[0] || { l: it.key }).l;
    return '<article class="qcard" data-row="' + p + '"><header><span data-tickfor="' + p + '">' + bkIcon(it, it.key) + '</span><h3>' + esc(nm) + '</h3>' + stb(p) + (it.key === 'legacy' ? vb(p) + '<span class="grow"></span><button type="button" class="x" data-upi="' + p + '|other">Upload policy schedule&hellip;</button>' : '') + '</header><div class="grid qh">' +
      lab('Company', inp(p + '.company', 'text')) + lab('Product', inp(p + '.product', 'text')) + lab('Policy number', inp(p + '.policyNo', 'text')) + lab('Start date', inp(p + '.startDate', 'date')) + lab('Broker on record', '<div class="bkro">' + bkCell(it, it.key) + '</div>')          /* Studio 3.5.3 (items 4, 5): the same broker on record as the row (calc.brokerOf: the folder, the document, the Fact Find), never a second answer that could disagree */ + lab('Premium (R p.m.)', inp(p + '.premium', 'money')) + lab('Note', area(p + '.note', 3), 'wide') + '</div></article>';
  }

  /* ---------- 7.6 Needs & shortfall: the FNA shown and the shortfall worked from it ---------- */
  function needsHTML() {
    var fs = calc.fnaShown(state), s = calc.shortfall(state), y = schema.reviewYear(state);
    if (!fs) return pnote('The FNA this review is worked from, and the shortfall: the need less group benefits, investments and retirement funds.') + emptyLine(calc.requestedNone(state, ['fna', 'svFna']) ? calc.REQUESTED : 'No FNA on file.') + removedNotes(['fna', 'svFna']);          /* Studio 3.8 (item 9): a removed FNA's Undo is here, where the FNA was */
    var q = fs.quote, bid = schema.blockOfQuote[q.kind], i = state.blocks[bid].quotes.indexOf(q), p = 'blocks.' + bid + '.quotes.' + i, d = schema.parseDMY(q.date);
    var head = calc.fnaHeadline(state, fs);          /* Studio 3.8 (Paul, item 9): the FNA is on this page only */          /* Studio 3.5.5 (Paul): the FNA's CP number and date on its heading, with his sentence when it is from an earlier review */
    var sf = shortfallTable();
    var sq = calc.mainQuotes(state, 'shortfallQuote').length ? 'New policy quotes' : (calc.mainQuotes(state, 'svShortfall').length ? 'Servicing quotes' : '');
    return pnote('The FNA this review is worked from, and the shortfall: the need less group benefits, investments and retirement funds (personal risk policies are never counted).') + removedNotes(['fna', 'svFna']) +
      (!fs.last ? '<section class="needfna" data-sec="fna"><h3 class="secth" data-earlier="' + q.id + '">' + esc(head) + '</h3>' + cardOf({ q: q, block: bid }) + '</section>' :          /* Studio 3.8 (Paul, item 9): an FNA of this review is shown HERE only, as its whole quote card */
      '<section class="needfna" data-sec="fna" data-row="' + p + '"><h3 class="secth" data-earlier="' + q.id + '">' + esc(head) + '</h3><p class="foot">' + esc(check.qTitle(q)) + (calc.isNum(q.premium) ? ' · ' + esc(RP(q.premium)) + ' p.m.' : '') + ((calc.acceptanceOf(state, q) || {}).verdict || q.status !== 'pending' ? ' <span class="statusbadge s-' + esc(calc.statusClass(q, state)) + '" data-statusfor="' + p + '">' + esc(calc.statusText(q, state)) + '</span>' : '') + ' ' + vb(p) + ' ' + seeBtn('nf:' + q.id) + '</p>'          /* Studio 3.5.3: the FNA's own View quote here too */ + (isOpen('nf:' + q.id) ? linesTable(p, q, false) + '<div class="under">' + payoutBlock(q, p) + '</div>' : '') + '</section>') +          /* Studio 3.5 (Paul): the FNA starts closed here too and opens only through its See more; its change moment pay-out under it */          /* Studio 3.3 (item 4): the FNA's change moment pay-out block here too */
      '<section data-sec="shortfall"><h3 class="secth">Shortfall <small class="sfref">worked out from ' + esc(calc.quoteId(q)) + '</small></h3><div data-comp="sf|">' + sf + '</div><p class="foot">Worked out from the ' + esc(calc.quoteId(q)) + '. Investment and retirement fund values reduce the life cover shortfall only; group benefits reduce their own pillars.</p>' + (sq ? '<p class="foot sqline">Shortfall quote: see ' + esc(sq) + '.</p>' : '') + '</section>';
  }
  function shortfallTable() {
    var s = calc.shortfall(state); if (!s.has) return '';
    var rows = [['life', 'Life cover', R], ['sev', 'Severe illness', R], ['lsd', 'Lump sum disability', R], ['ip', 'Income protector (R p.m.)', R]];
    var none = '<span class="na">N/A</span>', sf = '<div class="ovw"><table class="ovt sf"><thead><tr><th>Pillar</th><th>Need</th><th>Group risk benefits</th><th>Investments</th><th>Retirement &amp; pension funds</th><th>Current cover</th><th>Shortfall</th></tr></thead><tbody>' + rows.map(function (r) {
      var k = r[0], life = k === 'life';
      return '<tr><td>' + r[1] + '</td><td class="c">' + (k === 'ip' ? pm(s.fna[k]) : amt(s.fna[k])) + '</td><td class="c">' + (s.group[k] ? (k === 'ip' ? pm(s.group[k]) : amt(s.group[k])) : none) + '</td><td class="c">' + (life && s.pi.gross ? amt(s.pi.gross) : none) + '</td><td class="c">' + (life && s.rf.value ? amt(s.rf.value) : none) + '</td><td class="c">' + (k === 'ip' ? pm(s.cover[k]) : amt(s.cover[k])) + '</td><td class="c"><b class="a sfv">' + (k === 'ip' ? R(s.short[k]) + ' p.m.' : R(s.short[k])) + '</b></td></tr>';
    }).join('') + '</tbody></table></div>';
    return sf;
  }

  /* ---------- This review: Servicing quotes (grouped by current policy) and New policy quotes (FNA, Shortfall, Reduced, Comparative) ---------- */
  /* Studio 3.10.21 (item 7, Paul's yes 16:37): a counter offer the client has not turned down is the LIVE quote: its card on top; the quote it replaces folded and greyed under it ('Replaced by counter offer CP <n>', See more), never deleted.
     Turned down: the original on top again, the counter offer under it with its red badge (as before). */
  function cardOf(x) {
    var list = state.blocks[x.block].quotes || [], shown = calc.shownQuotes(state, x.block), cs = calc.counterOffers(state, x.q).filter(function (c) { return shown.indexOf(c) >= 0; }), live = calc.replacedBy(state, x.q);
    if (!live || cs.indexOf(live) < 0) return quoteCard(x.q, list.indexOf(x.q), x.block) + cs.map(function (c) { return quoteCard(c, list.indexOf(c), x.block) + chainExtras(c); }).join('');
    /* Studio 3.10.26 (item 2, Paul's GO 12/12 18:45): TWO quotes in full, one under the other, nothing greyed: on top the quote the client SIGNED (status Signed, View quote opens the signed copy), below it the counter offer
       (its own CP, waiting for the client's signature, View quote and View letter). The counter offer stays the live one for the totals; any older counter offer of the chain follows, folded. */
    /* Studio 3.10.29 (Paul's GO 12/12 22:44, items 2 and 3): under the COL a highlighted premium line against the signed quote; a Reduced COL is a THIRD full card under the COL, with the cover difference table directly below it.
       One decision for the whole chain, on the newest quote. */
    var col = calc.reducedOf(state, live), full = col && cs.indexOf(col) >= 0 ? [col, live] : [live], rest = cs.filter(function (c) { return full.indexOf(c) < 0; });
    return '<div class="signedpair" data-signedpair="' + esc(live.id) + '">' + quoteCard(x.q, list.indexOf(x.q), x.block, live, true) + full.map(function (c) { return quoteCard(c, list.indexOf(c), x.block) + chainExtras(c); }).join('') + '</div>' +
      (rest.length ? '<div class="replacedq" data-replacedby="' + esc(live.id) + '">' + rest.map(function (c) { return quoteCard(c, list.indexOf(c), x.block, live); }).join('') + '</div>' : '');
  }
  function chainExtras(c) { return reducedTableHTML(c); }          /* Studio 3.10.49 item 3: the amber 'Compared with the signed quote CP ...' line (3.10.29) said again what the card's What changed box says: dropped (calc.colLine stays for the figures) */
  function reducedTableHTML(r) {
    var T = calc.reducedTable(state, r); if (!T) return '';
    var cell = function (v, m) { return calc.isNum(v) ? '<span class="a">' + esc(calc.fmtR2(v)) + '</span>' + (m ? '<small class="pm">p.m.</small>' : '') : '<span class="na">Not in this quote</span>'; };
    return '<div class="redtab" data-redtab="' + esc(r.id) + '"><h4>Cover difference: signed quote, counter offer and reduced counter offer</h4><div class="ovw"><table class="ovt redcmp"><thead><tr><th>Need</th><th>Benefit</th>' + T.cols.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      T.rows.map(function (x) { return '<tr' + (x.less ? ' class="less"' : '') + '><td><b>' + esc(x.need) + '</b></td><td>' + esc(x.label) + '</td>' + x.v.map(function (v, i) { return '<td class="c' + (i === 2 && x.less ? ' lessv' : '') + '">' + cell(v, x.monthly) + '</td>'; }).join('') + '</tr>'; }).join('') +
      '<tr class="premrow"><td colspan="2"><b>Monthly premium</b></td>' + T.premium.map(function (v) { return '<td class="c"><b>' + (calc.isNum(v) ? esc(calc.fmtR2(v)) : 'Not on file') + '</b></td>'; }).join('') + '</tr></tbody></table></div></div>';
  }
  function removedNotes(ids) { return ids.map(function (id) { var list = state.blocks[id].quotes || []; return list.filter(function (q) { return q.removed; }).map(function (q) { var path = 'blocks.' + id + '.quotes.' + list.indexOf(q); return fresh(path) ? '<p class="gone" data-notice="' + path + '">' + esc(check.qTitle(q)) + ' removed. <button type="button" class="lnk" data-undo="' + path + '">Undo</button></p>' : ''; }).join(''); }).join(''); }
  function servicingPage() {
    var groups = svPolicies();
    return pnote('Quotes on a current policy this review, grouped by policy; the kind of quote is worked out from its lines against the policy.') +
      (groups.length ? groups.map(function (e) { return '<section class="revsec" data-sec="pol:' + esc(e.key) + '"><h3 class="secth">' + esc(e.label) + '</h3>' + e.quotes.map(cardOf).join('') + '</section>'; }).join('') : emptyLine(calc.requestedNone(state, schema.BLOCKS.filter(function (b) { return b.servicing; }).map(function (b) { return b.id; })) ? calc.REQUESTED : 'No servicing quotes this review.')) + removedNotes(SV_IDS.filter(function (x) { return x !== 'svFna'; })) +
      '<div class="blockacts"><button type="button" class="addrow big" data-upc="svIncrease" title="Opens the client\'s folder: pick the servicing quote; the page reads it and works out its kind from its lines.">+ Add quote&hellip;</button></div>';
  }
  function newPage() {
    var qs = nbQuotes(), canSf = calc.hasGroupRisk(state) || calc.discretionary(state).length > 0 || calc.retirementFunds(state).length > 0;
    return pnote('New policy quotes this review, in the order Shortfall, Reduced, Comparative (the FNA is under Needs & shortfall).' + (canSf ? '' : ' No shortfall quote: the client has no group benefits or investments.')) +
      (qs.length ? qs.map(function (x) { return '<div data-sec="' + x.block + '">' + cardOf(x) + '</div>'; }).join('') : emptyLine(calc.requestedNone(state, NB_IDS.filter(function (x) { return x !== 'fna'; })) ? calc.REQUESTED : 'No new policy quotes this review.')) + removedNotes(NB_IDS.filter(function (x) { return x !== 'fna'; })) +
      '<div class="blockacts">' + NB_IDS.filter(function (id) { return id !== 'shortfallQuote' || canSf; }).map(function (id) { var b = schema.blocksById[id]; return '<button type="button" class="addrow' + (id === 'fna' ? ' big' : '') + '" data-upc="' + id + '" title="Opens the client\'s folder: pick the document and the page reads the whole quote.">+ ' + esc(b.add || 'Add quote') + '&hellip;</button>'; }).join(' ') + '</div>';
  }

  /* ---------- 11 Investments & goals: this review's investment quotes and the goal analysis reports ---------- */
  function proposedRow(it, i) {
    var p = 'blocks.proposed.items.' + i;
    return '<tr class="pol" data-row="' + p + '"><td>' + stb(p) + '<b>' + esc(it.type) + '</b><span class="dvrow">' + vb(p) + ab(p) + seeBtn(it.id) + '</span></td><td>' + esc(calc.tradeName(it.provider) || '') + '</td><td>' + esc(it.quote || '') + '</td><td class="c">' + amt(it.lump) + '</td><td class="c">' + (calc.isNum(it.monthly) ? '<span class="a">' + RP(it.monthly) + '</span><small class="pm">p.m.</small>' : amt(null)) +
      '</td><td class="c">' + amt(it.netInvested) + '</td><td class="c">' + pctShow(it.aci) + '</td></tr>';
  }
  function proposedBlock() {
    var items = state.blocks.proposed.items, shown = calc.shownProposed(state);
    var order = shown.concat(items.filter(function (it) { return shown.indexOf(it) < 0; }));          /* Studio 3.10.54 (rule 50): the shown proposals oldest first */
    var rows = order.map(function (it) {
      var i = items.indexOf(it), p = 'blocks.proposed.items.' + i;
      if (it.removed) return fresh(p) ? '<tbody data-notice="' + p + '"><tr class="removed"><td colspan="7"><span class="gone">' + esc(it.type) + ' removed.</span> <button type="button" class="lnk" data-undo="' + p + '">Undo</button></td></tr></tbody>' : '';
      if (shown.indexOf(it) < 0) return '';
      return '<tbody data-comp="proprow|' + i + '">' + proposedRow(it, i) + '</tbody>' + (isOpen(it.id) ? '<tbody class="dtl"><tr><td colspan="7">' + proposedCard(it, i) + '</td></tr></tbody>' : '');
    }).join('');
    return '<section data-sec="proposed"><h3 class="secth">Proposed investments</h3>' + (shown.length ? '<div class="ovw"><table class="ovt prop"><thead><tr><th>Type</th><th>Provider</th><th>Quote number</th><th>Lump sum</th><th>Monthly</th><th>Net invested</th><th>ACI</th></tr></thead>' + rows + '</table></div>' : emptyLine(calc.requestedProposals(state).length ? calc.REQUESTED : 'No investment quotes this review.') + rows) +
      '<div class="blockacts"><button type="button" class="addrow big" data-upc="proposed" title="Opens the client\'s own folder: pick the quote and the page reads it.">+ Add quote&hellip;</button></div></section>';
  }
  function goalsBlock() {
    var items = state.blocks.goals.items;
    return '<section data-sec="goals"><h3 class="secth">Goal analysis reports</h3>' + (items.map(function (it, i) {
      var p = 'blocks.goals.items.' + i, name = calc.goalName(state, it), open = isOpen(it.id);          // Studio 3.10 (item 12): "- done dd/mm/yyyy" 
      if (it.removed) return fresh(p) ? '<p class="gone" data-notice="' + p + '">' + esc(name) + ' removed. <button type="button" class="lnk" data-undo="' + p + '">Undo</button></p>' : '';
      var figs = it.requested ? [calc.isNum(it.currentValuePm) ? 'current value ' + R(it.currentValuePm) + ' p.m.' : '', calc.isNum(it.futureValuePm) ? 'future value ' + R(it.futureValuePm) + ' p.m.' : '', calc.isNum(it.premium) ? 'premium ' + RP(it.premium) + ' p.m.' : ''].filter(Boolean).join(' · ') : '';
      var line = calc.goalLine(state, it), gd = calc.goalDone(state, it);          // Studio 3.10 (item 12): the date it was done decides the wording
      var head = '<header><h3>' + esc(name) + '</h3>' + stb(p) + vb(p) + '<span class="grow"></span>' + (open ? '<button type="button" class="x" data-del="' + p + '">Remove</button>' : '') + seeBtn(it.id) + '</header><p class="goalline' + (!gd && it.requested && it.src && it.src.file ? ' amberline' : '') + '">' + esc(line) + (gd && gd.older ? ' <span class="ychip">' + gd.year + '</span>' : '') + '</p>';
      if (!open) return '<article class="qcard folded" data-row="' + p + '">' + head + '</article>';
      return '<article class="qcard" data-row="' + p + '">' + head + '<div class="grid qh">' +
        lab('Requested', boolSel(p + '.requested', 'Requested', 'Not requested')) + lab('Note', area(p + '.note', 2), 'wide') + lab('Current value (R p.m. gross)', inp(p + '.currentValuePm', 'money')) +
        lab('Future value (R p.m. gross)', inp(p + '.futureValuePm', 'money')) + lab('Annual contribution increase (%)', inp(p + '.aci', 'pct')) + lab('Premium (R p.m.)', inp(p + '.premium', 'money')) + '</div></article>';
    }).join('') || emptyLine('No goal analysis report requested.')) + '<div class="adders"><button type="button" class="addrow" data-upc="goals" title="Opens the client\'s own folder: pick the report and the page reads it">+ Add goal report&hellip;</button></div></section>';
  }
  function goalsPage() { return pnote('This review\'s investment quotes and goal analysis reports; a quote from an earlier year is not shown.') + proposedBlock() + goalsBlock(); }

  /* What a block's check found (a search with nothing found, a file found but not opened), under the page's title. */
  function pageNotes(pid) { var p = schema.pagesById[pid]; if (!p) return ''; return p.blocks.filter(function (b) { return schema.pageOfBlock(b) === pid || (pid === NEEDS && b === 'shortfall'); }).map(function (b) { return noteHTML(b); }).join(''); }
  function blockHTML(id) {
    if (id === CLIENT) return clientHTML();
    if (id === SVQ) return servicingPage();
    if (id === NBQ) return newPage();
    if (id === GOALS) return goalsPage();
    if (id === RETIRE) return retireHTML();
    if (id === NEEDS) return needsHTML();
    if (id === BIZ) return pnote('The client\'s business from the Fact Find: its owners, loans and surety, its business policies and this review\'s business quotes.') + bizHTML();
    var draw = { policies: policiesBlock, group: groupBlock, investments: investmentsBlock, other: otherBlock }[id];
    return draw ? draw() : '';
  }

  /* Studio 3.10.21 (item 7): the badge of a quote card: the quote a live counter offer replaces says so; a counter offer says its own state (waiting for signature, with the expiry) */
  /* Studio 3.10.59 (item 1, Paul 17/12 15:06): 'Why this quote' is always visible on the card with Edit and Clear; what Paul types or clears is saved exactly. A reason written before a change of status, or before a quote it
     names was removed or stopped being shown, gets an amber line here and in Checks until Paul edits it, clears it or ticks Still correct. The text is never changed or deleted by itself. */
  var whyEditing = null;
  /* Studio 3.10.64 (Paul 18/12 12:03): a reason drafted on Load from the client's notes: amber, its source named, until Paul ticks it or edits it (Studio only while amber) */
  function draftLine(src, attr, p, ro) {
    if (!calc.draftOpen(src)) return '';
    return '<p class="whyamber draftamber" data-draftfor="' + p + '">Drafted from ' + esc(src.file || 'the client\u2019s notes') + (src.date ? ' (' + esc(src.date) + ')' : '') + ': not on the PDF or the Presentation until you tick it or edit it.' +
      (ro ? '' : ' <label class="whyok"><input type="checkbox" ' + attr + '="' + p + '"> Correct</label>') + '</p>';
  }
  function whyBox(q, p) {
    var t = calc.whyText(q), ro = !!state.newer, ws = calc.whyStale(state, q);
    if (whyEditing === q.id && !ro) return '<div class="grid qh qwhy" data-whybox="' + p + '">' + lab('Why this quote', '<textarea data-whyta="' + p + '" rows="3" placeholder="Why this quote (shown to the client)">' + esc(q.why || '') + '</textarea>') +
      '<div class="whybtns"><button type="button" class="btn small" data-whysave="' + p + '">Save</button> <button type="button" class="btn ghost small" data-whycancel="' + p + '">Cancel</button></div></div>';
    return '<div class="grid qh qwhy' + (ws ? ' whystale' : '') + '" data-whybox="' + p + '"><div class="whyshow"><b>Why this quote:</b> <span class="whytext">' + (t ? esc(t) : '<i class="whynone">none</i>') + '</span></div>' +
      draftLine(q.whySrc, 'data-whydraftok', p, ro) + (ws ? '<p class="whyamber" data-whystale="' + p + '">Why this quote was written before ' + esc(ws.join(' and ')) + ' - check it still holds.</p>' : '') +
      (ro ? '' : '<div class="whybtns"><button type="button" class="btn ghost small" data-whyedit="' + p + '">Edit</button>' + (t ? ' <button type="button" class="btn ghost small" data-whyclear="' + p + '">Clear</button>' : '') +
        (ws ? ' <label class="whyok"><input type="checkbox" data-whyok="' + p + '"> Still correct</label>' : '') + '</div>') + '</div>';
  }
  function badgeOf(q) {
    var root = calc.parentOf(state, q) || q, live = calc.replacedBy(state, root), repBy = live && live !== q ? live : null, cb = q.counterOf ? calc.counterBadge(state, q) : '';
    if (q.counterOf && calc.reducedBy(state, q)) return { text: cb, cls: 'replaced' };          /* Studio 3.10.29 (item 3): the COL a Reduced COL replaced: one decision, on the Reduced COL */
    if (calc.isSigned(q)) return { text: calc.statusText(q, state), cls: calc.statusClass(q, state) };          // Studio 3.10.62: a signed quote reads its stage (calc.signedStage), or the status Paul chose by hand; 'Replaced' only once the counter offer is accepted
    if (repBy) return { text: calc.replacedBadge(repBy), cls: 'replaced' };
    if (cb && !calc.dead(q)) return { text: cb, cls: q.status === 'accepted' ? 'accepted' : 'counterwait' };
    return { text: cb || calc.statusText(q, state), cls: calc.statusClass(q, state) };
  }
  function signedMark(q, p) { return '<span class="signedmark" data-signedfor="' + p + '"' + (calc.isSigned(q) ? '' : ' hidden') + '>' + esc(calc.signedText(q)) + '</span>'; }          // Studio 3.10.64: 'Signed dd/mm/yyyy' when the date is on file          // Studio 3.10.62: 'Signed' beside the status on every signed quote
  /* Studio 3.10.24 (item 4, Paul 12/12 14:53): the servicing section simplified, nothing deleted. The signed (replaced) quote: one line; the live counter offer: one card. */
  function coFacts(q) { var n = calc.counterNo(q) || q.number || '', st = String(q.startDate || (q.offer && q.offer.startDate) || '').trim(); return [n ? (/bright/i.test(String(q.insurer || '')) || q.counterOf ? 'CP ' : '') + n : '', q.date || '', st ? 'start ' + st : '', calc.isNum(q.premium) ? calc.fmtPrem(q.premium) + ' p.m.' : ''].filter(Boolean).join(' \u00b7 '); }
  function repLine(q, p, repBy, okey) {
    var st = String(q.startDate || '').trim(), facts = [q.number ? 'CP ' + q.number : '', q.date || '', st ? 'start ' + st : '', calc.isNum(q.premium) ? calc.fmtPrem(q.premium) + ' p.m.' : ''].filter(Boolean).join(' \u00b7 ');
    return '<article class="qcard folded repline" data-row="' + p + '" data-repline="' + esc(q.id) + '"><header><span class="kchip" data-kind="' + esc(q.kind) + '">' + esc(q.status === 'accepted' ? 'Signed ' + calc.kindLabel(q).toLowerCase() : calc.kindLabel(q)) + '</span>' +
      '<b class="repfacts">' + esc(facts) + '</b>' + signedMark(q, p) + (function () { var bg = badgeOf(q); return '<span class="statusbadge s-' + esc(bg.cls) + '" data-statusfor="' + p + '">' + esc(bg.text) + '</span>'; })() + stb(p) + vb(p) + '<span class="grow"></span>' + seeBtn(okey) + '</header></article>';
  }
  function coHead(q, p, bid, open, okey, badge) {
    return '<header><span class="kchip" data-kind="' + esc(q.kind) + '">' + esc(calc.colLabel(q)) + '</span><h3 class="cofacts">' + esc([calc.tradeName(q.insurer || (calc.parentOf(state, q) || {}).insurer), calc.colLabel(q), coFacts(q)].filter(Boolean).join(' ')) + '</h3>' + ratesSpan(q) + badge + stb(p) + vb(p) + (q.offer && q.offer.letter ? vb(p + '.letter') : '') + ab(p) +
      '<span class="grow"></span>' + (open ? '<button type="button" class="x" data-replace="' + bid + '|' + q.id + '">Replace quote&hellip;</button><button type="button" class="x" data-del="' + p + '">Remove quote</button>' : '') + seeBtn(okey) + '</header>';
  }
  function coChanged(q) { var w = calc.counterWhatChanged(state, q); return w ? '<div class="cochanged" data-cochanged="' + esc(q.id) + '"><b>What changed from the signed quote</b>' + w.lines.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>' : ''; }
  function coExclusions(q) {
    var xs = calc.counterExclusions(q); if (!xs.length) return '';
    return '<div class="coexcl" data-coexcl="' + esc(q.id) + '"><b>' + (xs.length === 1 ? 'Exclusion' : 'Exclusions') + '</b>' + xs.map(function (x) {
      return '<div class="coex"><span class="redno">' + esc(x.no) + '</span> ' + esc([x.type, x.on, x.short].filter(Boolean).join(' \u00b7 ')) + (x.what && x.what !== x.short ? ' <details class="cofull"><summary>Full wording</summary><p>' + esc(x.what) + '</p></details>' : '') + '</div>';
    }).join('') + '</div>';
  }
  function coCard(q, p, head, onp, decision, payout, sv) {          /* Studio 3.10.24 (item 4): header, the 3-line box, ONE table, ONE short exclusion list, the pay-out and the decision; the full terms, the comparisons, the underwriting block and the e-mail boxes fold under More */
    var full = (function () { var T = calc.quoteTerms(state, q); return T ? termsBlockHTML(T.item || { id: 'q-' + q.id }, T) : ''; })(), mk = 'comore|' + q.id;
    return '<article class="qcard cocard" data-row="' + p + '">' + head + onp + coChanged(q) + linesTable(p, q, false) + coExclusions(q) + payout +
      '<div class="under decision"><h4>Decision</h4>' + decision + '</div>' +
      '<details class="comore" data-keep="' + mk + '" data-comore="' + esc(q.id) + '"' + (foldOpen(mk, false) ? ' open' : '') + '><summary>More: the full terms, the comparisons, the underwriting decision, the underwriter\u2019s e-mail and the BrightRock e-mail</summary>' + full +
      (calc.activeLines(q).length ? '<div class="under"><h4>Compared with what you have now</h4><div data-comp="cmp|' + q.id + '">' + compareHTML(q) + '</div></div>' : '') +
      (sv ? '<div class="under" data-comp="svchg|' + q.id + '">' + svChangesHTML(q) + '</div>' : '') + quoteStates(q, p) + breBox(q) + '</details></article>';
  }
  function quoteCard(q, i, bid, repBy, signedTop) {
    /* Studio 3.0 (spec section 8): every quote, servicing or new business, is ONE block with the same nine parts in the same order: (1) the heading, (2) the kind chip, (3) the policy it is on (servicing), (4) the details row,
       (5) the quote table, (6) the change moment pay-out, (7) compared with what you have now, (8) what changes (servicing), (9) the decision (status, underwriting, terms, counter offer, replacement: all Paul's). */
    var okey = repBy ? 'rep:' + q.id : q.id, p = 'blocks.' + bid + '.quotes.' + i, open = isOpen(okey), sv = calc.isServicing(q), pol = sv ? calc.servicingPolicy(state, q) : null;
    if (signedTop) { okey = q.id; open = isOpen(okey); repBy = null; }          /* Studio 3.10.26 (item 2): the signed quote is a full card of its own, never the folded grey line */
    if (repBy && !open) return repLine(q, p, repBy, okey);          // Studio 3.10.24 (item 4): the signed / replaced quote is ONE folded line; See more opens the whole card as before (nothing deleted)
    var co = !!q.counterOf && !repBy && !calc.dead(q);          // Studio 3.10.24 (item 4): the live counter offer is ONE simple card
    var bg = badgeOf(q), badge = signedMark(q, p) + '<span class="statusbadge s-' + esc(bg.cls) + '" data-statusfor="' + p + '">' + esc(bg.text) + '</span>';          /* Studio 3.10.62: 'Signed' + the stage on every signed quote (was 'Signed' alone on the chain's top card) */          // Studio 3.10.21 (item 7)
    var head = '<header><span class="kchip" data-kind="' + esc(q.kind) + '">' + esc(calc.kindLabel(q)) + '</span><h3 data-titlefor="' + p + '">' + esc(calc.quoteHeading(q, state)) + '</h3>' + ratesSpan(q) + badge + stb(p) + vb(p) + (q.counterOf && q.offer && q.offer.letter ? vb(p + '.letter') : '') + ab(p) +
      '<span class="grow"></span>' + (open ? '<button type="button" class="x" data-replace="' + bid + '|' + q.id + '">Replace quote&hellip;</button><button type="button" class="x" data-del="' + p + '">Remove quote</button>' : '') + seeBtn(okey) + '</header>';
    /* Studio 3.10.21 (item 8) drew the long amber banner (calc.counterBanner) here; Studio 3.10.24 (item 4, Paul 12/12 14:53): it leaves the card, its facts are the Checks panel's counter.wait and counter.vspolicy lines and the
       card's own "What changed from the signed quote" box */
    if (co) head = coHead(q, p, bid, open, okey, badge);
    var onp = sv ? '<p class="onpol">' + (pol ? 'On ' + esc(calc.policyRef(pol)) : '<span class="notdoc">Not tied to a current policy yet: choose it under Decision.</span>') + '</p>' : '';
    var er = calc.earlierOf(state, q), ern = er ? '<p class="earlierfna" data-earlier="' + q.id + '">' + esc(er.text) + '</p>' : '';          // round 2.4
    if (co && !open) return '<article class="qcard folded cocard" data-row="' + p + '">' + head + onp + coChanged(q) + (calc.activeLines(q).length ? closedTotalsTable(q, false) : '') + coExclusions(q) + '</article>';
    if (!open) return '<article class="qcard folded" data-row="' + p + '">' + head + onp + ern + (calc.activeLines(q).length ? closedTotalsTable(q, false) : '') + (function () { var T = calc.quoteTerms(state, q); return T ? termsBlockHTML(T.item || { id: 'q-' + q.id }, T) : ''; })() + '</article>';          /* Studio 3.10.11 (item 8): closed = the heading, ONE totals row and the Loadings and exclusions strip */
    var age = q.disabilityAge || state.header.disabilityAge, det = [q.rates ? 'Rates: ' + q.rates : '', age ? 'Disability to age ' + age : '', calc.fmtAci(q) ? 'ACI ' + calc.fmtAci(q) : 'ACI ' + calc.NOT_ON_DOC, calc.isNum(q.premium) ? 'Monthly premium ' + calc.fmtPrem(q.premium) : ''].filter(Boolean);
    /* Studio 3.5.3 (item 3, Paul): the fold to correct a quote's details by hand is gone: a quote is never corrected by hand; everything comes from the document (Replace quote / Remove quote to change it) */
    var decision = '<div class="grid qh">' + lab('Client decision', sel(p + '.status', schema.STATUS, 'text', false)) + (q.status === 'accepted' && !q.counterOf ? lab('Underwriting', sel(p + '.uw', schema.UW, 'text', false)) : '') + (sv ? lab('On current policy', svPolicySel(q, p)) : '') +
      (calc.accepted(q) ? (sv ? lab('Takes effect', inp(p + '.startDate', 'date')) : lab('Policy number', inp(p + '.policyNo', 'text')) + lab('Start date', inp(p + '.startDate', 'date'))) + lab('Signed on', inp(p + '.signedDate', 'date')) : '') + '</div>' +
      (sv ? '<div class="grid qh svwhy">' + lab('Reason for the change', '<textarea data-p="' + p + '.reason" data-k="text" rows="2" placeholder="Why the policy is changing"' + (state.newer ? ' disabled' : '') + '>' + esc(q.reason || '') + '</textarea>') + '</div>' + draftLine(q.reasonSrc, 'data-reasondraftok', p, !!state.newer) : issuedNotes(q));
    decision += whyBox(q, p);          /* Studio 3.10.53 (item 3a, Paul 16/12 15:07): on every quote card */
    if (q.counterOf && calc.reducedBy(state, q)) { var rdb = calc.reducedBy(state, q); decision = '<p class="foot onedec" data-onedec="' + esc(q.id) + '">One decision for the whole chain: on the reduced counter offer' + (rdb.number ? ' CP ' + esc(String(rdb.number).trim()) : '') + ' below.</p>'; }          /* Studio 3.10.29 (item 3): one acceptance for the whole chain */
    var payout = calc.cmpApplies(q) || q.cmp || q.cmpFile ? '<div class="under">' + payoutBlock(q, p) + '</div>' : '';          /* Studio 3.5: one pay-out block everywhere */
    if (co) return coCard(q, p, head, onp + '<p class="qdet">' + esc(det.join(' \u00b7 ')) + '</p>', decision, payout, sv);          /* Studio 3.10.24 (item 4): the live counter offer's simple card */
    return '<article class="qcard" data-row="' + p + '">' + head + onp + ern +
      '<p class="qdet">' + esc(det.join(' · ')) + '</p>' +
      (sv && calc.servicingTermsNote(state, q) ? '<p class="rednote svterms">' + esc(calc.servicingTermsNote(state, q)) + '</p>' : '') +          /* Studio 3.9 (Paul, rule 5) */
      linesTable(p, q, false) + (function () { var T = calc.quoteTerms(state, q); return T ? termsBlockHTML(T.item || { id: 'q-' + q.id }, T) : D.staleQuote(q, state) ? notReadHTML('q-' + q.id) : ''; })() + payout +          /* Studio 3.9.1: the servicing quote's own Loadings and exclusions, below its premium, above its pay-out */
      (q.counterOf && !calc.activeLines(q).length ? '' : '<div class="under"><h4>Compared with what you have now</h4><div data-comp="cmp|' + q.id + '">' + compareHTML(q) + '</div></div>') +
      (sv ? '<div class="under" data-comp="svchg|' + q.id + '">' + svChangesHTML(q) + '</div>' : '') +
      '<div class="under decision"><h4>Decision</h4>' + decision + quoteStates(q, p) + breBox(q) + '</div></article>';
  }
  /* Studio 2.5: a decision that sends a quote to History (not taken up, declined, the counter offer turned down) takes its card off the page at once, so the page says where it went and offers it back. */
  function toHistory(path) {
    var q = store.pathGet(state, path); if (!q) return;
    var root = calc.parentOf(state, q) || q, r = calc.quoteRole(state, root); if (r.role !== 'history') return;
    toastLinks(check.qTitle(root) + ' went to History (not shown): ' + r.why + '.', [{ text: 'Back to this review', fn: function () { root.status = 'pending'; root.uw = null; calc.counterOffers(state, root).forEach(function (c) { if (c.status === 'notaccepted') c.status = 'pending'; }); dirty = true; onDisk = false; touch(); redraw(); } }], 10000);
  }
  function quotesBlock(b) {
    var list = (state.blocks[b.id].quotes || []), live = calc.shownQuotes(state, b.id).filter(function (q) { return !polFilter || polKey(calc.parentOf(state, q) || q) === polFilter; }), gone = list.filter(function (q) { return q.removed; }), hid = calc.hiddenQuotes(state, b.id);
    var note = b.id === 'shortfallQuote' && !calc.hasGroupRisk(state) ? '<p class="blue">A shortfall quote is only needed when the client has group risk (see Group risk benefits). There is none yet.</p>' : '';
    var cards = live.map(function (q) { var i = list.indexOf(q); return quoteCard(q, i, b.id); }).join('');
    var removed = gone.map(function (q) { var i = list.indexOf(q), path = 'blocks.' + b.id + '.quotes.' + i; return fresh(path) ? '<p class="gone" data-notice="' + path + '">' + esc(check.qTitle(q)) + ' removed. <button type="button" class="lnk" data-undo="' + path + '">Undo</button></p>' : ''; }).join('');
    var older = hid.length ? '<p class="foot hiddenfna">' + (hid.length === 1 ? 'One ' + esc(b.one) + ' is' : hid.length + ' ' + esc(b.one) + 's are') + ' kept in this file but not shown here, in the PDF or in the Presentation (History, not shown): ' + hid.map(function (q) { return esc(check.qTitle(q) + (q.date ? ' \u00b7 ' + q.date : ' \u00b7 no date') + ': ' + calc.quoteRole(state, q).why) + ' <button type="button" class="lnk" data-del="blocks.' + b.id + '.quotes.' + list.indexOf(q) + '">Remove it</button>' + (q.status === 'notaccepted' || calc.declined(q) ? ' <button type="button" class="lnk" data-revive="blocks.' + b.id + '.quotes.' + list.indexOf(q) + '">Back to this review</button>' : ''); }).join('; ') + '</p>' : '';
    return note + (cards || '<p class="empty-list">' + (b.id === 'fna' && !calc.anyFna(state) ? 'No FNA on file.' : 'No ' + esc(b.one) + ' yet.') + '</p>') + older + removed + '<div class="blockacts"><button type="button" class="addrow big" data-upc="' + b.id + '" title="Opens the client\'s own folder (the quotes folder where there is one): pick the document and the page reads the whole quote. If the folder is not found, the normal file window opens.">+ ' + esc(b.add || 'Add quote') + '&hellip;</button></div>';
  }

  /* ---------- block 1: current policies ---------- */
  function ageOf(it) { return it.ipAge || state.header.disabilityAge || ''; }
  /* The summary stays at the top; a row's See more opens that policy's whole detail directly under it. Each row and the totals are redrawn as you type; the detail you are typing in is not. */
  /* Studio 3.10.3 (item 5): a joint schedule whose two lives the page cannot tell apart (one surname, nothing else that differs) asks which life is the client: never a silent guess. */
  function jointWho(it, p) {
    var j = it.joint; if (!j || !j.undecided) return '';
    var dis = state.newer ? ' disabled' : '';
    return '<p class="amberline jointwho" data-jointwho="' + p + '">This joint schedule names ' + esc(j.self) + ' and ' + esc(j.other) + ': which life is ' + esc([state.header.fname, state.header.sname].filter(Boolean).join(' ') || 'the client') + '? ' +
      '<button type="button" class="x" data-jointself="' + p + '|self"' + dis + '>' + esc(j.self) + '</button> <button type="button" class="x" data-jointself="' + p + '|other"' + dis + '>' + esc(j.other) + '</button></p>';
  }
  function policyCard(it, i, split) {
    var p = 'blocks.policies.items.' + i;
    return '<article class="qcard" data-row="' + p + '"><header>' + bkIcon(it) + '<h3>' + esc(calc.polName(it) + ' \u00b7 ' + calc.polStart(it)) + '</h3>' + ratesSpan(it) + stb(p) + (split ? '' : vb(p) + (OV.view && OV.view.cessionList ? OV.view.cessionList(state, p, it, 'studio') : '')) +          /* Studio 3.10.9: one View button and one cession list per document per screen (the card's heading holds them) */
      '<span class="grow"></span><span class="src">' + (calc.notInFF(state, it) ? '<b class="rednote">Not in the Fact Find - add it there too</b> \u00b7 ' : '') + (it.wr ? 'We are the broker' : 'Another broker: ' + esc(it.broker || '')) + (it.src && it.src.kind === 'astute' ? ' · figures from the Astute report' + (it.src.date ? ' ' + esc(it.src.date) : '') : '') + '</span><button type="button" class="x" data-upi="' + p + '|policies">Upload policy schedule&hellip;</button></header><div class="grid qh">' +
      lab('Insurer', inp(p + '.insurer', 'text')) + lab('Product', inp(p + '.product', 'text')) + lab('Policy number', inp(p + '.policyNo', 'text')) + lab('Date of commencement', inp(p + '.doc', 'date')) + lab('Type of policy', ptypeSel(p, it)) + (calc.isJoint(it) || calc.insuredOnly(it) ? lab('Lives covered', '<div class="ro">' + esc(polLives(it)) + '</div>') : '') + lab('Monthly premium (R)', inp(p + '.premium', 'money')) +
      lab('ACI', aciBox(p, it)) + lab('ABI (%)', inp(p + '.abi', 'pct')) + lab('Disability to age', sel(p + '.ipAge', [{ id: 65, l: '65' }, { id: 70, l: '70' }], 'num')) +
      lab('Life cover description', inp(p + '.benefits.life', 'text', '', 'e.g. Whole of life')) + lab('Severe illness description', inp(p + '.benefits.sev', 'text', '', 'e.g. Living Lifestyle Plus, standalone')) + lab('Lump sum disability description', inp(p + '.benefits.lsd', 'text', '', 'e.g. Absolute Protector Plus, OOD, to age 65')) + lab('Income protector description', inp(p + '.benefits.ip', 'text', '', 'e.g. after 24 months, to age 65')) +
      lab('Cession', calc.cessionsOf(it).length ? '<span class="cedeon">Ceded (' + calc.cessionsOf(it).length + ' cession letter' + (calc.cessionsOf(it).length > 1 ? 's' : '') + ' on file)</span>' : sel(p + '.cession', [{ id: 'true', l: 'Ceded' }, { id: 'false', l: 'Not ceded' }], 'tri'))          /* Studio 3.10.9 (audit fault 8): a cession letter on file says Ceded */ + '</div>' + jointWho(it, p) + (split ? '' : linesTable(p, it, true) + termsBlockHTML(it) + policyUnder(it, p)) + '</article>';
  }
  /* Studio 3.9 (Paul): the "Loadings and exclusions" block of a current policy, below its premium and above its change moment pay-out, opening with See more: each loading (pillar, %) and each exclusion (number, type, the insurer's own wording) */
  /* Studio 3.9.2 (the Fix Skills chat's STOP): a document whose terms were never read (an older reader read it) says so in amber, with a button that reads the client's documents again (the Studio only: never in the PDF or the Presentation) */
  function notReadHTML(id) { return '<div class="under terms" data-terms="' + esc(id) + '"><h4>Loadings and exclusions</h4><p class="amberline">Terms not read yet - <button type="button" class="btn small" data-act="reread">Re-read</button></p></div>'; }
  /* Studio 3.10.9 (Paul 09/12 16:26, item 6): another insurer's policy: the choice Not read yet / Standard rates / Loadings and/or exclusions, Re-read, and with Loadings a box of the terms (Expand / Minimise, Read from the schedule).
     The only box on the page where Paul types (terms are never made up: each names its source and date). The document's own terms, when read, are still shown under it. */
  function otherTermsHTML(it) {
    var O = calc.otherTerms(it), id = esc(it.id), big = !!openSet['texp:' + it.id];
    var seg = [['', 'Not read yet'], ['standard', 'Standard rates'], ['terms', 'Loadings and/or exclusions']].map(function (x) { return '<button type="button" class="tch' + (O.eff === x[0] ? ' on' : '') + '" data-tchoice="' + id + '|' + x[0] + '"' + (state.newer ? ' disabled' : '') + '>' + x[1] + '</button>'; }).join('');
    var stc = O.eff === 'standard' ? '<span class="stdrates">' + calc.STANDARD + '</span>' : O.eff === 'terms' ? '<span class="lexchip">Loadings and exclusions' + (O.lines.length || O.T.has ? ' (' + (O.lines.length || (O.T.loadings.length + O.T.exclusions.length)) + ')' : '') + '</span>' : '<span class="ambchip">Terms not read yet</span>';
    var box = O.choice === 'terms' ? '<div class="lexbox"><div class="lexhead"><b>Loadings and exclusions</b><button type="button" class="btn small" data-tread="' + id + '">Read from the schedule</button><button type="button" class="btn small" data-texp="' + id + '">' + (big ? 'Minimise' : 'Expand') + '</button></div>' +
      '<textarea class="ttext" data-ttext="' + id + '" rows="' + (big ? 12 : 3) + '" placeholder="Type or paste each term on its own line, as the schedule prints it, e.g.&#10;Exclusion 3 - Severe illness - any condition of the spine&#10;25% loading - Life cover - medical"' + (state.newer ? ' disabled' : '') + '>' + esc((it.termsText && it.termsText.text) || '') + '</textarea>' +
      '<p class="foot src">' + esc(O.src || 'Each term from the schedule or the underwriting letter only, never made up.') + '</p></div>' : '';
    return '<div class="tbar"><b>Loadings and exclusions</b><span class="seg">' + seg + '</span><button type="button" class="btn small" data-act="reread">Re-read</button>' + stc + '</div>' + (O.clash ? '<p class="amberline tclash">' + esc(O.clash) + '.</p>' : '') + box;
  }
  function termsBlockHTML(it, T0) {
    if (!T0 && calc.isOtherInsurer(it)) { var Td = calc.policyTerms(it); return '<div class="under terms oterms" data-terms="' + esc(it.id) + '">' + otherTermsHTML(it) + (Td.has ? termsBlockHTML(it, Td).replace(/^<div class="under terms" data-terms="[^"]*">/, '<div class="tdoc">') : '') + '</div>'; }
    var T = T0 || calc.policyTerms(it), k = 'terms:' + it.id;          /* Studio 3.9.1: a servicing quote's own block too (T0 = calc.quoteTerms) */
    if (T.standard && !T.warn) return '<div class="under terms" data-terms="' + esc(it.id) + '"><span class="stdrates" title="' + esc(T.none) + '">' + calc.STANDARD + '</span></div>';          // Studio 3.9.1 (Paul 16:17): green, nothing to open
    if (!T.has && !T.warn && !T.none && T.notYet) return notReadHTML(it.id);          /* Studio 3.9.2: terms never read: amber, never an empty list, never Standard rates */
    if (!T.has) return '<div class="under terms" data-terms="' + esc(it.id) + '"><h4>Loadings and exclusions</h4>' + (T.warn ? '<p class="amberline">' + esc(T.warn) + '.</p>' : T.none ? '<p class="foot">' + esc(T.none) + '</p>' : '<p class="foot muted">' + esc(T.notYet) + '</p>') + '</div>';
    var body = (T.warn ? '<p class="amberline">' + esc(T.warn) + '.</p>' : '') +
      (T.loadings.length ? '<ul class="tlist">' + T.loadings.map(function (l) { return '<li><b>' + esc(l.label) + ':</b> <span class="rednote">' + esc(l.text) + '</span></li>'; }).join('') + '</ul>' : '') +
      (T.exclusions.length ? '<div class="ovw"><table class="ovt texcl"><thead><tr><th>Exclusion</th><th>Type</th><th>Benefits it covers</th><th>What it means</th></tr></thead><tbody>' + T.exclusions.map(function (e) { return '<tr><td class="rednote"><b>' + esc(e.label) + '</b></td><td>' + esc(e.type) + '</td><td>' + esc(e.benefit) + '</td><td>' + esc(e.what) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '') +
      '<p class="foot src">' + esc(calc.termsSource(it)) + '</p>';
    return '<div class="under terms" data-terms="' + esc(it.id) + '"><h4>Loadings and exclusions ' + seeBtn(k) + '</h4><p class="foot">' + esc(calc.termsPhrase(it.terms)) + '</p>' + reasonLineHTML(it.id, T.reason) + (isOpen(k) ? body : '') + '</div>';
  }
  /* Studio 3.10.41 (the Fix Skills chat, Paul's GO 14/12 15:08): the ONE reason for a policy's (or a quote's own) loadings and exclusions, under them: amber with a Reason checked button until Paul ticks it; where it came from in small type.
     None yet: nothing here (the Checks panel says when the Load found none). */
  function reasonLineHTML(id, r) {
    if (!r || !String(r.text || '').trim()) return '';
    var w = calc.reasonSrcWords(r), ok = calc.reasonFixed(r), dis = state.newer ? ' disabled' : '';
    return '<p class="uwreason' + (ok ? '' : ' tocheck') + '" data-reason-of="' + esc(id) + '"' + (reasonTitle(r) ? ' title="' + esc(reasonTitle(r)) + '"' : '') + '><b>Reason</b> ' + esc(String(r.text).trim()) + (w ? ' <small class="foot">(' + esc(w) + ')</small>' : '') +
      (ok ? '' : ' <button type="button" class="x" data-reasonok="' + esc(r.inherited && r.policyId ? r.policyId : id) + '"' + dis + '>Reason checked</button>') + '</p>';          /* Studio 3.10.42 (1): an inherited reason is ticked on its policy */
  }
  /* Reason checked: the reason of a policy (its id) or a quote ('q-' + its id) is ticked by Paul. */
  function reasonOk(id) {
    id = String(id || ''); var it = id.indexOf('q-') === 0 ? store.findQuote(state, id.slice(2)) : state.blocks.policies.items.filter(function (x) { return x && x.id === id; })[0];
    var r = calc.itemReason(it); if (!r || calc.reasonFixed(r)) return false; r.st = 'confirmed'; r.by = 'person'; return true;
  }
  function polIdxById(id) { var L = state.blocks.policies.items; for (var i = 0; i < L.length; i++) if (L[i] && L[i].id === id) return i; return -1; }
  /* Studio 3.10.9 (item 6): Read from the schedule: the terms the schedule's reading found go into the box as printed (with the file and its date); when nothing was read yet, the documents are read again */
  function readTermsFromSchedule(id) {
    var i = polIdxById(id); if (i < 0) return; var it = state.blocks.policies.items[i], T = calc.policyTerms(it);
    if (!T.has) { if (T.standard) { toast('The policy schedule reads no loadings or exclusions.'); return; } toast('The schedule has not been read for its terms yet: reading the documents again.'); rereadDocs(); return; }
    var lines = T.loadings.map(function (l) { return l.text + ' - ' + l.label; }).concat(T.exclusions.map(function (e) { return e.label + ' - ' + [e.benefit, e.what].filter(Boolean).join(' - '); }));
    var s = it.terms && it.terms.src || {}; store.setTermsText(state, 'blocks.policies.items.' + i, lines.join('\n'), { kind: 'schedule', file: s.file || (it.src && it.src.file) || '', date: s.date || (it.src && it.src.date) || '' }); touch(); redraw();
  }
  function policyUnder(it, p) { return it.cmp || it.cmpFile || calc.cmpApplies(it) ? '<div class="under">' + payoutBlock(it, p) + '</div>' : ''; }          /* Studio 3.5: every BrightRock policy shows its own guide's block, or says it was not found */

  /* ---------- block 3: group benefits and personal investments ---------- */
  /* Studio 3.7 (item 2): every statement attached to a group item (one per document found), each with its own View button; the one that holds the actual risk figures says so */
  function stmtsHTML(it, p, mode) {
    var list = Array.isArray(it.statements) ? it.statements : []; if (!list.length) return '';
    return '<div class="stmts"><b>Statements on file (' + list.length + ')</b>' + list.map(function (st, k) {
      var main = it.riskSrc && it.riskSrc.file === st.file;
      return '<span class="stmt' + (main ? ' stmtsrc' : '') + '">' + esc(st.file) + (st.date ? ' <small>' + esc(st.date) + '</small>' : '') + (main ? ' <small class="okline">the actual risk figures</small>' : '') + ' ' + (OV.view ? OV.view.button(state, p + '.statements.' + k, mode) : '') + '</span>';
    }).join('') + '</div>';
  }
  function groupCard(it, i) { return withClient(groupCard0(it, i), 'blocks.group.items.' + i, it); }
  function groupCard0(it, i) {
    var p = 'blocks.group.items.' + i, body;
    if (it.kind === 'risk') {
      body = '<div class="grid qh">' + lab('Provider', inp(p + '.provider', 'text')) + lab('Statement date', inp(p + '.statementDate', 'date')) + lab('Basis (e.g. 1.5 × insurance salary)', inp(p + '.basis', 'text')) +
        lab('Paid by', sel(p + '.paidBy', schema.PAID_BY, 'text')) + lab('Monthly cost (R)', inp(p + '.monthlyCost', 'money')) + lab('Income protector waiting period', inp(p + '.ipWaiting', 'text')) + lab('ACI (%)', inp(p + '.aci', 'pct')) + lab('ABI (%)', inp(p + '.abi', 'pct')) + '</div>' +
        '<div class="grid qh pg">' + PIL.map(function (pl) { return lab(pl.l + (pl.id === 'ip' ? ' (R p.m.)' : ' (R)'), inp(p + '.' + pl.id + '.amount', 'money')) + lab(pl.l + ': benefit ends', inp(p + '.' + pl.id + '.endAge', 'text', '', 'e.g. 65 or Whole of life')); }).join('') + lab('Funeral cover, member (R)', inp(p + '.funeral.amount', 'money')) + lab('Funeral cover ends', inp(p + '.funeral.endAge', 'text', '', 'e.g. 65 or Whole of life')) + '</div>';
    } else {
      body = '<div class="grid qh">' + lab('Provider', inp(p + '.provider', 'text')) + lab('Fund value (R)', inp(p + '.value', 'money')) + lab('Employer contribution (R p.m.)', inp(p + '.employer', 'money')) + lab('Employee contribution (R p.m.)', inp(p + '.employee', 'money')) +
        lab('Annual contribution increase (%)', inp(p + '.aci', 'pct')) + lab('Death benefit (R), as the statement prints it', inp(p + '.deathBenefit', 'money')) + lab('Note', inp(p + '.note', 'text', '', 'e.g. POI needed')) +
        lab('Start date', inp(p + '.startDate', 'date')) + lab('Value date (statement)', inp(p + '.statementDate', 'date')) + lab('Rate of return (%), only as the fund states it', inp(p + '.returnRate', 'pct')) + lab('Rate of return basis', inp(p + '.returnBasis', 'text', '', 'e.g. p.a. (IRR to 30/09/2026)')) + '</div>';
    }
    return '<article class="qcard" data-row="' + p + '"><header><h3>' + esc(schema.GROUP_KINDS[it.kind] || it.kind) + ' · ' + esc(calc.nameNo(it.provider, it.policyNo) || '') + '</h3>' + stb(p) + vb(p) + '<span class="grow"></span><button type="button" class="x" data-upi="' + p + '|group">Upload statement&hellip;</button></header>' + stmtsHTML(it, p, 'studio') + body + '</article>';
  }
  /* Round 2.7 (rulebook section 6): a group benefit Astute lists with R0 keeps the latest amount on file, and says so (an amber note for the adviser; not printed). */
  function zeroNotes() {
    var NM = { life: 'life cover', sev: 'severe illness', lsd: 'lump sum disability', ip: 'income protector', funeral: 'funeral cover' };
    return calc.groupItems(state).filter(function (g) { return g.kind === 'risk' && g.astuteZero && g.astuteZero.list && g.astuteZero.list.length; }).map(function (g) {
      var z = g.astuteZero, names = z.list.map(function (k) { return NM[k] || k; }), list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
      return '<p class="amber zeronote">' + esc((g.provider || 'Group') + ': group ' + list + (names.length > 1 ? ' are' : ' is') + ' the latest ' + (names.length > 1 ? 'amounts' : 'amount') + ' we have (' + (g.statementDate ? 'statement ' + g.statementDate : 'on file') + '). Astute ' + (z.date || '') + ' lists ' + (names.length > 1 ? 'them' : 'it') + ' with R0. Ask the employer / insurer for a current statement.') + '</p>';
    }).join('');
  }
  /* ---------- Business (round 2.8, rulebook section 9): the business, its owners, loans and surety, its existing business policies and this review's business quotes with what is still needed. Read from the Fact Find; nothing is typed here. ---------- */
  function bizHTML() {
    var b = calc.business(state), dash = '<span class="none">&ndash;</span>', v = function (x) { return x ? esc(x) : dash; };
    if (!b.shown) return '<p class="empty-list">The Fact Find does not say the client owns a business or has business cover.</p>';
    var facts = [['Business', b.name], ['Type of ownership', b.structure], ['What it does', b.does], ['The client\'s shareholding', b.share ? (/%/.test(b.share) ? b.share : b.share + '%') : ''], ['Partners or co-owners', b.hasPartners], ['Business loans / surety signed', b.loans], ['Business assurance in place', b.assurance], ['Business Assurance priority', b.priority]];
    var h = '<p class="blue">The business comes from the Fact Find (Occupation, and the Business Assurance priority); change it there. It is part of this client\'s overview and comes into the Presentation under its own heading.</p>' +
      '<div class="ovw"><table class="ovt bizf"><tbody>' + facts.map(function (f) { return '<tr><th>' + esc(f[0]) + '</th><td>' + v(f[1]) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    if (b.partners.length) h += '<h3 class="secth">Partners and shareholders</h3><div class="ovw"><table class="ovt bizp"><thead><tr><th>Name</th><th>Shareholding</th></tr></thead><tbody>' + b.partners.map(function (p) { return '<tr><td>' + esc(p.name) + '</td><td class="c">' + v(p.pct ? (/%/.test(p.pct) ? p.pct : p.pct + '%') : '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
    /* Studio 3.10.1 (Paul 08/12 10:57): each business policy of the Overview is drawn exactly like a personal risk policy (the same table, card, lines, terms, pay-out, View and Remove buttons), with its own totals; a business policy the Fact Find lists with no schedule or Astute report on file keeps its short row */
    var bizTab = policyTable(true), ffOnly = b.policies.filter(function (p) { return !p.fromDoc; });
    h += '<h3 class="secth">Existing business policies</h3>' + polNotices(true) + bizTab + (ffOnly.length ? (bizTab ? '<h4 class="secth sub">In the Fact Find, no schedule or Astute report on file yet</h4>' : '') + '<div class="ovw"><table class="ovt bizpol"><thead><tr><th>Type</th><th>Insurer</th><th>Cover</th><th>Premium</th><th>Paid by</th><th>Broker on record</th></tr></thead><tbody>' + ffOnly.map(function (p) {
      return '<tr><td><b>' + v(p.type) + '</b>' + (p.notes ? '<small class="d">' + esc(p.notes) + '</small>' : '') + '</td><td>' + v(p.insurer) + (p.policyNo ? ' ' + esc(p.policyNo) : '') + '</td><td class="c">' + amt(p.cover) + '</td><td class="c">' + (calc.isNum(p.premium) ? '<span class="a">' + RP(p.premium) + '</span>' : amt(null)) + '</td><td>' + v(p.paid) + '</td><td>' + bkCell({ ffBroker: p.broker }, 'business') + '</td></tr>';          /* Studio 3.2 (item 9): Another broker, never Other broker */
    }).join('') + '</tbody></table></div>' : '') + (bizTab || ffOnly.length ? '' : '<p class="empty-list">' + (b.assurance === 'Yes' ? 'The Fact Find says business assurance is in place but lists no policy.' : 'None.') + '</p>');
    if (b.schedules.length) h += '<p class="amber zeronote">Still needed: the schedule of ' + esc(b.schedules.join('; ')) + '.</p>';
    h += '<h3 class="secth">This review\'s business quotes</h3>' + (b.quotes.length ? '<div class="ovw"><table class="ovt bizq"><thead><tr><th>Quote</th><th>Details</th><th>Amount</th><th>Still needed</th></tr></thead><tbody>' + b.quotes.map(function (q) {
      var det = [q.insurer, q.lender ? 'Lender ' + q.lender : '', q.keyman ? 'Keyman ' + q.keyman + (q.role ? ' (' + q.role + ')' : '') : '', q.life ? 'Life insured ' + q.life : '', q.basis].filter(Boolean).join(' · ');
      return '<tr><td><b>' + esc(q.type) + '</b></td><td>' + v(det) + '</td><td class="c">' + amt(q.amount) + '</td><td>' + (q.still.length ? '<span class="amber">' + esc(q.still.join(', ')) + '</span>' : '<span class="ok">Nothing</span>') + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '<p class="empty-list">No business quote is asked for in the Fact Find.</p>');
    return h;
  }
  /* ---------- Retirement funds (round 2.7, rulebook sections 4 and 5): the pension and provident funds of block 2, on a page of their own ---------- */

  /* ---------- block 4: shortfall ---------- */

  /* ---------- block 8: current investments ---------- */
  /* Round 2.7 (rulebook section 5): the rate of return only as the provider states it, with its basis ("p.a. (IRR to 30/09/2026)") under it; never worked out by the page. */
  function rorShow(i) { return calc.isNum(i.returnRate) ? pctShow(i.returnRate) + (i.returnBasis ? '<small class="d">' + esc(i.returnBasis) + '</small>' : '') : (i.returnBasis ? '<small class="d">' + esc(i.returnBasis) + '</small>' : '<span class="none" title="Filled only when the provider states a rate of return">&ndash;</span>'); }          // Studio 3.10.25 (item 2): words as printed (Awaiting from <provider>)
  function invCard(it, i) { return withClient(invCard0(it, i), 'blocks.investments.items.' + i, it); }
  function invCard0(it, i) {
    var p = 'blocks.investments.items.' + i; if (!it.valueSource) it.valueSource = { kind: null, date: null, file: null };
    return '<article class="qcard" data-row="' + p + '"><header>' + bkIcon(it) + '<h3>' + esc(calc.contractId(it)) + (it.product ? ' · ' + esc(it.product) : '') + '</h3>' + stb(p) + vb(p) + '<span class="grow"></span><button type="button" class="x" data-upi="' + p + '|investments">Upload statement&hellip;</button></header><div class="grid qh">' +
      lab('Provider', inp(p + '.provider', 'text')) + lab('Product', inp(p + '.product', 'text')) + lab('Policy number', inp(p + '.policyNo', 'text')) + lab('Start date', inp(p + '.startDate', 'date')) + lab('Values at (date)', inp(p + '.valueDate', 'date')) +
      lab('Source', sel(p + '.valueSource.kind', [{ id: 'schedule', l: 'Investment schedule' }, { id: 'astute', l: 'Astute report' }, { id: 'factfind', l: 'Fact Find' }, { id: 'group', l: 'Statement' }], 'text')          /* Studio 3.1: the source in words, never the raw word */) + lab('Source date', inp(p + '.valueSource.date', 'date')) + lab('Source file', inp(p + '.valueSource.file', 'text'), 'wide') +
      lab('Gross fund value (R)', inp(p + '.gross', 'money')) + lab('Section 14 transfer penalty (R)', inp(p + '.penalty', 'money')) + lab('Rate of return (%), only as the provider states it', inp(p + '.returnRate', 'pct')) + lab('Rate of return basis (e.g. p.a. (IRR to 30/09/2026))', inp(p + '.returnBasis', 'text')) +
      lab('Annual contribution increase (%)', inp(p + '.aci', 'pct', '', calc.NOT_ON_DOC)) + lab('Total monthly premium (R)', inp(p + '.monthly', 'money')) + '</div></article>';
  }

  /* ---------- blocks 9, 10, 11 ---------- */
  function proposedCard(it, i) {
    var p = 'blocks.proposed.items.' + i;
    return '<article class="qcard" data-row="' + p + '"><header><h3>' + esc(it.type) + ' · ' + esc(calc.tradeName(it.provider) || '') + '</h3>' + stb(p) + vb(p) + ab(p) + '<span class="grow"></span><button type="button" class="x" data-del="' + p + '" title="Remove">Remove</button></header><div class="grid qh">' +
      lab('Investment type', sel(p + '.type', schema.PROPOSED_TYPES, 'text', false)) + lab('Provider', inp(p + '.provider', 'text')) + lab('Quote number', inp(p + '.quote', 'text')) + lab('Contribution', sel(p + '.contribution', schema.CONTRIBUTIONS, 'text', false)) +
      lab('Lump sum (R)', inp(p + '.lump', 'money')) + lab('Monthly premium (R)', inp(p + '.monthly', 'money')) + lab('Boost (%)', inp(p + '.boostPct', 'pct')) + lab('Net amount invested (R)', inp(p + '.netInvested', 'money')) + lab('ACI (%)', inp(p + '.aci', 'pct')) + '</div></article>';
  }
  /* Studio 3.10.19 (item u): the cover's client text, under its card: amber until Paul ticks Approve; any edit unapproves it; only approved text reaches the Presentation and the PDF. The raw notes stay on the Studio. */
  function clientBox(p, it) {
    var t = typeof it.clientText === 'string' ? it.clientText : '', ok = !!t.trim() && it.clientTextApproved === true, wait = !!t.trim() && !ok;
    return '<div class="clienttxt' + (wait ? ' amber' : ok ? ' ok' : '') + '" data-client="' + p + '"><label class="f wide"><span class="l">Client text (for the Presentation and the PDF, shown only once approved)</span><div class="box">' +
      '<textarea data-ctext="' + p + '" rows="2"' + (state.newer ? ' disabled' : '') + ' placeholder="Drafted by Claude on Save from this cover\u2019s facts, or typed here">' + esc(t) + '</textarea></div></label>' +
      '<label class="ctok"><input type="checkbox" data-ctok="' + p + '"' + (ok ? ' checked' : '') + (!t.trim() || state.newer ? ' disabled' : '') + '> Approve</label>' + (wait ? '<small class="ctwait">Waiting for your Approve</small>' : '') + '</div>';
  }
  function polClientList(ps) {
    var h = (ps || []).map(function (e) { var at = state.blocks.policies.items.indexOf(e.item); return at < 0 ? '' : '<div class="ctpol" data-ctpol="' + esc(e.item.id) + '"><b>' + esc(calc.polName(e.item)) + '</b>' + clientBox('blocks.policies.items.' + at, e.item) + '</div>'; }).join('');
    return h ? '<section class="ctlist"><h4>Client text of each policy</h4>' + h + '</section>' : '';
  }
  function withClient(html, p, it) { var at = html.lastIndexOf('</article>'); return at < 0 ? html : html.slice(0, at) + clientBox(p, it) + html.slice(at); }
  function area(path, rows) {
    var v = store.pathGet(state, path);
    return '<textarea data-p="' + path + '" data-k="text" rows="' + (rows || 3) + '"' + (state.newer ? ' disabled' : '') + '>' + esc(v == null ? '' : v) + '</textarea>';
  }

  /* A page of THIS REVIEW: one policy's servicing quotes (each kind under its heading, filtered to that policy), or New policies (the new business blocks, each under its heading). Each section is the block's own page, add buttons included. */

  /* ---------- the checklist of the quote lines (round 2.2, Paul 25 November 18:48; round 2.4: no tick boxes any more, what is needed is derived) ---------- */
  /* Each quote line of the menu reads asked for / loaded / outstanding, added, or a faint "Not asked for"; one summary line says how many. */

  /* ---------- the screen ---------- */
  /* ---------- Studio 3.0: THE MENU (docs/OVERVIEW-STUDIO-SPEC.md section 2) ----------
     Client details; WHERE THE CLIENT IS NOW (Personal risk policies, Group benefits, Investments, Retirement funds, Medical aid will & short-term, Needs & shortfall); THIS REVIEW (Servicing quotes, New policy quotes, Investments & goals);
     BUSINESS (Business cover) only when the client has a business. One dot and one small grey line per entry; nothing else in the menu. A block's progress bar shows under its entry while a document is read. */
  var BIZ = 'biz:main', RETIRE = 'now:retire', NEEDS = 'now:needs', SVQ = 'review:servicing', NBQ = 'review:new', GOALS = 'review:goals', REVIEW_SV = 'review:sv:', NB_IDS = ['fna', 'shortfallQuote', 'reduced', 'comparative'], SV_IDS = schema.BLOCKS.filter(function (b) { return b.servicing; }).map(function (b) { return b.id; });
  var polFilter = null, want = null;
  function polKey(q) { var o = q && q.onPolicy; return o && (o.id || o.number) ? String(o.id || o.number) : 'none'; }
  function fnaBackground(id) { var fs = calc.fnaShown(state); return !!fs && schema.blockOfQuote[fs.quote.kind] === (id || 'fna'); }          /* Studio 3.8 (Paul, item 9): the FNA shown is always on Needs & shortfall */          // the block whose last FNA of an earlier year is on Needs & shortfall (fna or svFna)
  /* The page an id is drawn on: a page id is itself; a block is drawn on its page (the last FNA of an earlier year on Needs & shortfall). */
  function pageOf(id) {
    if (!id || id === CLIENT) return CLIENT;
    if (id.indexOf(REVIEW_SV) === 0) return SVQ;
    if (id === 'counters' || id === 'review:newpolicies') return NBQ;
    if (id === 'fna' || id === 'svFna') return NEEDS;          /* Studio 3.8 (Paul, item 9) */
    var p = schema.pageOfBlock(id); return schema.pagesById[p] ? p : CLIENT;
  }
  function menuPages() { return schema.PAGES.filter(function (p) { return p.id !== BIZ || calc.business(state).shown; }); }
  /* The servicing quotes, one group per current policy (spec 9). */
  function svPolicies() {
    var out = [], byKey = {};
    SV_IDS.forEach(function (id) { calc.reviewQuotes(state, id).forEach(function (q) { var k = polKey(q); if (!byKey[k]) { byKey[k] = { key: k, blocks: [], n: 0, q: q, quotes: [] }; out.push(byKey[k]); } if (byKey[k].blocks.indexOf(id) < 0) byKey[k].blocks.push(id); byKey[k].n++; byKey[k].quotes.push({ q: q, block: id }); }); });
    out.forEach(function (e) { e.quotes = calc.byDate(e.quotes, function (x) { return x.q; }); });          /* Studio 3.10.54 (rule 50): date order inside each policy group */
    out.forEach(function (e) { var it = calc.servicingPolicy ? calc.servicingPolicy(state, e.q) : null, o = e.q.onPolicy || {}, ins = (it && it.insurer) || o.insurer || '', no = (it && it.policyNo) || o.number || ''; e.label = e.key === 'none' ? 'Servicing quote, no policy chosen' : (calc.nameNo(ins, no) || 'A current policy'); });
    return out;
  }
  function nbQuotes() { var out = []; NB_IDS.forEach(function (id) { calc.reviewQuotes(state, id).forEach(function (q) { out.push({ q: q, block: id }); }); }); return calc.byDate(out, function (x) { return x.q; }); }          // Studio 3.10.54 (rule 50)
  function holdsOther(it) { return ['company', 'product', 'policyNo'].some(function (k) { return String(it[k] == null ? '' : it[k]).trim() !== ''; }) || calc.isNum(it.premium); }
  var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); };
  /* The one grey line under a menu entry: what is there. */
  function pageSub(pid) {
    var B = state.blocks;
    if (pid === 'policies') { var n = calc.policies(state).length; return n ? plural(n, 'policy', 'policies') : 'None'; }
    if (pid === 'group') { var g = calc.groupItems(state).filter(function (x) { return x.kind === 'risk'; }).length; return g ? plural(g, 'scheme') : 'No group benefits'; }
    if (pid === 'investments') { var i = calc.discretionary(state).length; return i ? plural(i, 'investment') : 'None'; }
    if (pid === RETIRE) { var f = calc.retirementFunds(state).length; return f ? plural(f, 'fund') : 'None'; }
    if (pid === 'other') { var o = calc.active(B.other.items).filter(holdsOther).length; return o ? o + ' in place' : 'None recorded'; }
    if (pid === NEEDS) return calc.needsLabel(state);          /* Studio 3.9 (Paul's choice A): the menu says which FNA is used */
    if (pid === SVQ) { var s = svPolicies().reduce(function (t, e) { return t + e.n; }, 0); return s ? plural(s, 'quote') : (askedNotLoaded(pid) ? 'Asked for: not loaded yet' : 'None this review'); }
    if (pid === NBQ) { var nb = nbQuotes().length; return nb ? plural(nb, 'quote') : (askedNotLoaded(pid) ? 'Asked for: not loaded yet' : 'None this review'); }          // Studio 3.1: the one grey line says when a quote was asked for and none is loaded          // the same words as Servicing quotes; what was asked for and not loaded is said on the page
    if (pid === GOALS) { var pr = calc.shownProposed(state).length, gl = calc.active(B.goals.items).filter(function (x) { return x.requested; }).map(function (x) { return x.kind.toUpperCase(); }); return [pr ? plural(pr, 'proposal') : '', gl.join(', ')].filter(Boolean).join(' · ') || 'None requested'; }
    if (pid === BIZ) return calc.business(state).name || 'The business';
    return '';
  }
  /* The problems of a page (for its amber count and its hover text): a fund's problems belong to Retirement funds, the other investments and group items to their own pages. */
  function pageProblems(pid) {
    var pr = check.realOnes ? check.realOnes(last.problems) : last.problems, blocks = (schema.pagesById[pid] || { blocks: [] }).blocks;
    var funds = calc.retirementFunds(state).map(function (f) { return calc.norm(calc.nameNo(f.provider, f.policyNo) || f.provider); }), isFund = function (p) { var w = calc.norm(p.where || ''); return funds.some(function (f) { return f && (w.indexOf(f) >= 0 || f.indexOf(w) >= 0); }); };
    return pr.filter(function (p) {
      if (pid === NEEDS) return p.block === 'shortfall' || ((p.block === 'fna' || p.block === 'svFna') && fnaBackground(p.block));
      if ((pid === NBQ || pid === SVQ) && (p.block === 'fna' || p.block === 'svFna') && fnaBackground(p.block)) return false;
      if (pid === RETIRE) return (p.block === 'investments' || p.block === 'group') && isFund(p);
      if ((pid === 'investments' || pid === 'group') && isFund(p)) return false;
      return blocks.indexOf(p.block) >= 0;
    });
  }
  /* The dot of a menu entry: amber with a count when something is to check; green when what is there is checked; grey when nothing is there yet; dashed when not needed. */
  /* Studio 3.5.2 (item 2): the checks of a page that sit on a row the page shows (each has its amber chip); a check tied to no row stays in the Checks panel and is not counted here. */
  function pageChecks(pid) {
    var probs = pageProblems(pid); if (!probs.length) return [];
    var rows = store.problemRows(state, probs);
    return rows.filter(function (r) { return r.path; });
  }
  function pageDot(pid) {
    var blocks = (schema.pagesById[pid] || { blocks: [] }).blocks.slice(); ['fna', 'svFna'].forEach(function (f) { if (!fnaBackground(f)) return; if (pid === NEEDS) blocks.push(f); if (pid === NBQ || pid === SVQ) blocks = blocks.filter(function (x) { return x !== f; }); });
    var probs = pageProblems(pid), ds = blocks.map(function (b) { return last.dots[b] || 'grey'; }).filter(function (d) { return d !== 'na'; });
    if (probs.length || ds.indexOf('amber') >= 0) return { dot: 'amber', n: pageChecks(pid).length };
    if (pid === BIZ) return { dot: 'green', n: 0 };
    if (!ds.length) return { dot: 'na', n: 0 };
    return { dot: ds.indexOf('green') >= 0 ? 'green' : 'grey', n: 0 };
  }
  function pageTitleText(pid) { var pr = pageProblems(pid); return pr.length ? pr.map(function (p) { return (p.where ? p.where + ': ' : '') + p.message; }).join('\n') : pageSub(pid); }
  function entryHTML(p) {
    var d = pageDot(p.id), prim = p.blocks.filter(function (b) { return schema.pageOfBlock(b) === p.id; });
    if (p.id === NEEDS) prim = ['shortfall'];
    return '<button type="button" class="entry" data-block="' + p.id + '"' + (p.id === cur ? ' aria-current="true"' : '') + ' title="' + esc(pageTitleText(p.id)) + '"><span><i class="dot ' + d.dot + '" data-edot="' + p.id + '"></i><span class="lbl">' + esc(p.title) + '</span><small class="cnt" data-ecnt="' + p.id + '" data-n="' + d.n + '"' + (d.n ? '' : ' hidden') + '>' + d.n + ' to check</small></span><small class="d esub" data-esub="' + p.id + '">' + esc(pageSub(p.id)) + '</small>' +
      prim.map(function (b) { return progHTML(b) + '<i class="dot hid" data-dot="' + b + '" hidden></i>'; }).join('') + '</button>';
  }
  function drawNav() {
    if (cur !== pageOf(cur)) { want = cur; cur = pageOf(cur); }
    var h = '<button type="button" data-block="' + CLIENT + '"' + (cur === CLIENT ? ' aria-current="true"' : '') + '><span>Client details</span></button>', pages = menuPages();
    schema.MENU_GROUPS.forEach(function (g) {
      var ps = pages.filter(function (p) { return p.group === g.id; }); if (!ps.length) return;
      h += '<div class="sep grp" data-group="' + g.id + '">' + esc(g.title) + '</div>' + ps.map(entryHTML).join('');
    });
    $('#nav').innerHTML = h;
  }
  /* The menu entries' dots, counts and grey lines, kept up to date as the checks change. */
  function paintEntries() {
    menuPages().forEach(function (p) {
      var d = pageDot(p.id), dot = document.querySelector('[data-edot="' + p.id + '"]'), c = document.querySelector('[data-ecnt="' + p.id + '"]'), sub = document.querySelector('[data-esub="' + p.id + '"]'), btn = dot && dot.closest('button');
      if (dot) dot.className = 'dot ' + d.dot; if (c) { c.hidden = !d.n; c.textContent = d.n + ' to check'; c.setAttribute('data-n', d.n); } if (sub) sub.textContent = pageSub(p.id); if (btn) btn.title = pageTitleText(p.id);
    });
  }
  /* Back and Next follow the menu order and pass a dashed (not needed) entry by. */
  function pageName(id) { if (id === CLIENT) return 'Client details'; var p = schema.pagesById[id]; return p ? p.title : (schema.blocksById[id] ? schema.blocksById[id].title : id); }
  function pagerHTML() {
    var order = [CLIENT].concat(menuPages().map(function (p) { return p.id; })), i = order.indexOf(cur), ok = function (id) { return id === CLIENT || pageDot(id).dot !== 'na'; }, prev = null, next = null, j;
    for (j = i - 1; j >= 0 && !prev; j--) if (ok(order[j])) prev = order[j];
    for (j = i + 1; j < order.length && !next; j++) if (ok(order[j])) next = order[j];
    return '<div class="pagenav"><span>' + (prev ? '<button type="button" class="btn small" data-block="' + prev + '">&lsaquo; Back: ' + esc(pageName(prev)) + '</button>' : '') + '</span><span>' + (next ? '<button type="button" class="btn small" data-block="' + next + '">Next: ' + esc(pageName(next)) + ' &rsaquo;</button>' : '') + '</span></div>';
  }
  /* Studio 3.10.13 (item 4, Paul 10/12 15:27): a small comments box at the bottom of every section; what is typed shows under that section in the PDF and the Presentation (nothing when empty) */
  function commentHTML(pid) {
    var sec = schema.sectionOfPage(pid); if (!sec) return '';
    var v = (state.sectionComments || {})[sec.key] || '';
    return '<section class="seccmt" data-seccmt="' + sec.key + '"><label for="cmt-' + sec.key + '">Comments <small>(optional: shown under this section in the PDF and the Presentation; left empty, nothing is shown)</small></label>' +
      '<textarea id="cmt-' + sec.key + '" data-cmt="' + sec.key + '" rows="3" placeholder="Any comment for this section"' + (state.newer ? ' disabled' : '') + '>' + esc(v) + '</textarea></section>';
  }
  function drawMain(toTop) {
    if (cur !== pageOf(cur)) { want = cur; cur = pageOf(cur); }          // Studio 3.0: a block id (an old link, a check, the Progress walk) opens the page it is on
    var keepTop = $('#main').scrollTop, keepY = window.scrollY, title = pageName(cur);
    $('#main').innerHTML = (state.newer ? '<p class="bad-note">This file was made by a newer version of the Overview, so it is open read-only: nothing can be changed or saved here.</p>' : '') +
      '<header><h2>' + esc(title) + '</h2></header>' + chkListHTML(cur) + pageNotes(cur) + blockHTML(cur) + commentHTML(cur) + pagerHTML();
    paintStatuses(); fitTables(); paintView();
    if (toTop) $('#main').scrollTop = 0; else { $('#main').scrollTop = keepTop; window.scrollTo(0, keepY); }
    if (want) { var sec = document.querySelector('#main [data-sec="' + want + '"]'); want = null; if (sec && toTop) sec.scrollIntoView({ block: 'start' }); }
  }
  /* Studio 3.5.2 (item 2): a click on a page's "n to check" opens this list at the top of the page; a click on an item goes to its row (scrolled to, flashed; a closed card stays closed). */
  var chkOpen = null;
  function chkListHTML(pid) {
    if (chkOpen !== pid) return '';
    var rows = pageChecks(pid);
    return '<div class="pgchecks" role="region" aria-label="To check on this page"><b>To check on this page (' + rows.length + ')</b><button type="button" class="lnk chkx" data-chkclose="1">Close</button>' +
      (rows.length ? '<ol>' + rows.map(function (r) { return '<li><button type="button" class="lnk" data-chkgo="' + esc(r.path) + '">' + esc((r.problem.where ? r.problem.where + ': ' : '') + r.problem.message) + '</button> ' + okBtn([r.problem], false) + '</li>'; }).join('') + '</ol>' : '<p>Nothing to check here.</p>') + '</div>';
  }
  function goChkRow(path) {
    var el = document.querySelector('#main [data-row="' + path + '"]') || document.querySelector('#main [data-row="' + path.replace(/\.lines\.\d+$/, '') + '"]');
    if (!el) return false;
    el.classList.add('flash'); setTimeout(function () { el.classList.remove('flash'); }, 1700); if (el.scrollIntoView) el.scrollIntoView({ block: 'center' }); return true;
  }
  function redraw() { if (!loading) store.dedupeQuotes(state);          /* Studio 3.10.12 (item 2): one quote per CP number after every Load and re-read */
    last = check.run(state, runOpts()); if (OV.view) OV.view.invalidate(); drawNav(); drawMain(true); refreshChrome(); }
  /* An amount never touches or runs into the next column (round 2, 23 November): where a figure of a table is wider than its cell, its type is made smaller (down to 9px) until it fits. */
  var STD_PCT = [15, 11, 12, 11, 12, 10, 9, 6, 5, 9];          /* the standard table's widths (overview.css .ovt.std col) */
  var POL_PCT = [15, 11, 11, 9, 11, 10, 6, 9, 5, 5, 8];          /* Studio 3.10.9: the card grid */          /* Studio 3.10.8: a policy table's widths, with the Retrenchment column (overview.css .ovt.pols col) */
  function syncGrid() {
    [].forEach.call(document.querySelectorAll('#main table.ovt.pols'), function (outer) {
      var hs = outer.querySelector('thead tr'); if (!hs) return;
      var w = [], k0 = 0;          /* Studio 3.4: a heading that spans columns (Policy over Need and Term) is split over them by the standard widths */
      [].forEach.call(hs.cells, function (c) { var n = c.colSpan || 1, wd = c.getBoundingClientRect().width, part = (outer.querySelectorAll(':scope > colgroup > col').length === 11 ? POL_PCT : STD_PCT).slice(k0, k0 + n), sum = part.reduce(function (a, b) { return a + b; }, 0) || n; for (var j = 0; j < n; j++) w.push(wd * (part[j] || 1) / sum); k0 += n; });
      [].forEach.call(outer.querySelectorAll('table.pgrid'), function (t) {
        var cols = t.querySelectorAll('col'); if (cols.length !== w.length) return;
        t.style.tableLayout = 'fixed'; t.style.width = Math.round(w.reduce(function (a, b) { return a + b; }, 0) * 100) / 100 + 'px';
        [].forEach.call(cols, function (c, k) { c.style.width = w[k] + 'px'; });
        var dx = hs.cells[0].getBoundingClientRect().left - t.getBoundingClientRect().left;          // the cell that holds it may be padded: line its left edge up with the summary's
        if (Math.abs(dx) > 0.5) t.style.marginLeft = ((parseFloat(t.style.marginLeft) || 0) + dx) + 'px';
      });
    });
  }
  function textW(n) { var r = document.createRange(); r.selectNodeContents(n); return r.getBoundingClientRect().width; }
  function fitTables() {
    syncGrid();          // Studio 3.3 (item 2)
    [].forEach.call(document.querySelectorAll('#main .ovt td.c'), function (td) {
      var nums = [].slice.call(td.querySelectorAll('.a')); if (!nums.length) return;
      nums.forEach(function (n) { n.style.fontSize = ''; });
      nums = nums.filter(function (n) { return n.getClientRects().length; }); if (!nums.length || !td.clientWidth) return;          /* Studio 3.10.12: a hidden figure is never measured */
      var cs = getComputedStyle(td), room = td.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), fs = parseFloat(getComputedStyle(nums[0]).fontSize) || 13;
      var wide = function (n) { var w = textW(n), pm = n.nextElementSibling;          /* Studio 3.10.12 (golden audit F): the TEXT's width; a figure shown as a block (item 1) is as wide as its cell, so its box never looked too wide */ if (pm && pm.classList.contains('pm') && getComputedStyle(pm).display !== 'block') w += pm.getBoundingClientRect().width + 3;          /* Studio 3.10.10: on a policy card p.m. sits under the figure */ return w > room - 1; };
      while (fs > 9 && nums.some(wide)) { fs -= 0.5; nums.forEach(function (n) { n.style.fontSize = fs + 'px'; }); }
    });
    /* Studio 3.10.12 (golden audit C, F, H): in a BrightRock standard table (policy card and quote) every figure of the COVER columns (life, severe illness, lump sum disability, income protector, retrenchment) in the lines has one size, and in the totals rows one size: the smallest any of their cells needs */
    [].forEach.call(document.querySelectorAll('#main table.ovt.std'), function (t) {
      var hr = [].slice.call(t.querySelectorAll('thead tr:last-child th, tr.phd th')).filter(function (h) { return /^(Life cover|Severe illness|Lump sum disability|Income protector|Retrenchment protector)/.test(h.textContent.trim()); }).map(function (h) { var r = h.getBoundingClientRect(); return [r.left, r.right]; });
      var inCover = function (n) { var td = n.closest('td'), r = td.getBoundingClientRect(), x = (r.left + r.right) / 2; return hr.some(function (h) { return x > h[0] && x < h[1]; }); };
      [[].slice.call(t.querySelectorAll('tr.ln td.c .a')), [].slice.call(t.querySelectorAll('tr.tot td.c .a'))].forEach(function (nums) {
        nums = nums.filter(function (n) { return /\d/.test(n.textContent) && n.getClientRects().length && inCover(n); }); if (nums.length < 2) return;
        var fs = Math.min.apply(null, nums.map(function (n) { return parseFloat(getComputedStyle(n).fontSize) || 13; }));
        nums.forEach(function (n) { if ((parseFloat(getComputedStyle(n).fontSize) || 13) !== fs) n.style.fontSize = fs + 'px'; });
      });
    });
    fitInputs();
  }
  /* Studio 3.10 (item 6): a rand box whose two-decimal figure is wider than the box gets a smaller font (down to 9px), the figure whole */
  function fitInputs() {
    [].forEach.call(document.querySelectorAll('#main input[data-k="money"], #main table.pgrid input[type="text"]'), function (e) {          /* Studio 3.10.8: a policy card's boxes too (eleven columns): the words whole */
      if (e.type === 'checkbox' || !e.value || e.closest('.qlines')) return; e.style.fontSize = '';          // never in a quote's table: its markup is held by the golden test
      var fs = parseFloat(getComputedStyle(e).fontSize) || 13; while (fs > 9 && e.scrollWidth > e.clientWidth + 1) { fs -= 0.5; e.style.fontSize = fs + 'px'; }
    });
  }
  window.addEventListener('resize', function () { clearTimeout(fitT); fitT = setTimeout(fitTables, 150); });
  var fitT = null;
  function paintComputed() {
    document.querySelectorAll('[data-comp]').forEach(function (el) { var q = el.getAttribute('data-comp').split('|'); el.innerHTML = compHTML(q[0], q[1]); });
    document.querySelectorAll('[data-aci]').forEach(function (el) { var id = el.getAttribute('data-aci'), q = id && (store.findQuote(state, id) || calc.active(state.blocks.policies.items).filter(function (x) { return x.id === id; })[0]); el.innerHTML = q ? (!q.kind && !q.counterOf && !store.findQuote(state, id) ? (calc.aciShort(calc.fmtAci(q)) ? esc(calc.aciShort(calc.fmtAci(q))) : '<span class="notdoc">' + calc.NOT_ON_DOC + '</span>') : (aciHTML(q) || '<span class="notdoc">' + calc.NOT_ON_DOC + '</span>')) : ''; });          /* Studio 3.10.9: a policy keeps its short ACI after a redraw (the helper's finding) */          // spec 4.3: every line shows the policy's or the quote's ACI
    fitTables(); paintView();
  }
  function paintStatuses() {
    document.querySelectorAll('[data-row]').forEach(function (el) {
      var o = store.pathGet(state, el.getAttribute('data-row')); if (!o) return;
      el.classList.remove('s-empty', 's-ff', 's-verify', 's-confirmed'); el.classList.add('s-' + (o.st || 'empty'));
      var b = el.querySelector('[data-stfor="' + el.getAttribute('data-row') + '"]'); if (b) b.innerHTML = el.classList.contains('ln') ? (o.st === 'confirmed' ? badgeCore(el.getAttribute('data-row'), o.st, true, o) : '') : badgeHTML(el.getAttribute('data-row'), o.st, el.tagName === 'TR' || el.classList.contains('cocard') || el.classList.contains('repline'), o);          /* Studio 3.10.12 (item 4): a need line keeps only its green tick; its checks are in the Checks panel */
    });
    document.querySelectorAll('[data-signedfor]').forEach(function (el) { var q = store.pathGet(state, el.getAttribute('data-signedfor')); el.hidden = !(q && calc.isSigned(q)); if (q) el.textContent = calc.signedText(q); });          // Studio 3.10.62
    document.querySelectorAll('[data-statusfor]').forEach(function (el) { var q = store.pathGet(state, el.getAttribute('data-statusfor')); if (q) { var bg = q.kind ? badgeOf(q) : { text: calc.statusText(q, state), cls: calc.statusClass(q, state) }; el.textContent = bg.text; el.className = 'statusbadge s-' + bg.cls; } });
    document.querySelectorAll('[data-titlefor]').forEach(function (el) { var q = store.pathGet(state, el.getAttribute('data-titlefor')); if (q) el.textContent = calc.quoteHeading(q, state); });          // Studio 3.0 (spec 8 part 1)
    document.querySelectorAll('[data-tickfor]').forEach(function (el) { var o = store.pathGet(state, el.getAttribute('data-tickfor')); if (o) el.innerHTML = bkIcon(o, o.key); });
  }
  /* One line for each document read ("BrightRock FNA CP 100000031 checked") and one for its change moment pay-out; every individual check is still there, folded, one click away. */
  function drawChecks() {
    var h = '', p = last.problems, lines = check.docLines(state, p);
    lines.forEach(function (l) {
      h += '<button type="button" class="docline ' + (l.state === 'checked' ? 'ok' : l.state === 'waiting' ? 'wait' : 'amber') + '" data-jump="' + (l.block || CLIENT) + '"' + (l.tip ? ' title="' + esc(l.tip) + '"' : '') + '><i>' + (l.state === 'checked' ? '&#10003;' : '') + '</i>' + esc(l.text) + '</button>';
    });
    if (!lines.length && !p.length) h = '<div class="ok">&#10003; Nothing to look at.</div>';
    else if (!lines.length) h = '<div class="none">No document has been read yet.</div>';
    var warned = lastLog.filter(function (x) { return x.warn; });
    var real = check.realOnes(p), notes = p.filter(function (x) { return real.indexOf(x) < 0; }), look = real.length;          // Studio 3.1: ONE number, the checks themselves: the same as Progress and the menu counts
    if (warned.length) h += '<details class="allchecks loadlog"><summary>What the last load said: ' + warned.length + ' to look at</summary>' + warned.map(function (x) { return '<div class="amber">' + esc(x.msg) + '</div>'; }).join('') + '</details>';
    if (real.length) h += '<details class="allchecks"' + (checksInner ? ' open' : '') + '><summary>The ' + real.length + (real.length === 1 ? ' check' : ' checks') + '</summary>' + real.map(function (x) { return '<div class="chkline"><button type="button" class="' + (x.severity === 'red' ? 'red' : 'amber') + '" data-jump="' + (x.block || CLIENT) + '"><b>' + esc(x.where) + '</b> ' + esc(x.message) + '</button>' + okBtn([x], true) + '</div>'; }).join('') + '</details>';
    var accd = last.accepted || [];
    if (accd.length) h += '<details class="allchecks accd"><summary>' + accd.length + (accd.length === 1 ? ' check' : ' checks') + ' accepted by Paul</summary>' + accd.map(function (x) { return '<div class="chkline"><span class="okd"><b>' + esc(x.where) + '</b> ' + esc(x.message) + ' <i>Accepted by Paul' + (x.accepted && x.accepted.at ? ' on ' + esc(x.accepted.at) : '') + '</i></span>' + (state.newer ? '' : '<button type="button" class="lnk" data-chkundo="' + keysOf([x]) + '">Undo</button>') + '</div>'; }).join('') + '</details>';
    if (notes.length) h += '<details class="allchecks"><summary>' + notes.length + (notes.length === 1 ? ' note' : ' notes') + ' (not counted)</summary>' + notes.map(function (x) { return '<button type="button" class="note" data-jump="' + (x.block || CLIENT) + '"><b>' + esc(x.where) + '</b> ' + esc(x.message) + '</button>'; }).join('') + '</details>';
    /* The whole list is folded (Paul, 23 November: he does not want to see it open); it is closed again after every load, fill and check. */
    $('#checks').innerHTML = '<details class="chkall"' + (checksOpen ? ' open' : '') + '><summary>' + (look ? look + (look === 1 ? ' thing' : ' things') + ' to look at' : (lines.length ? 'All checked' : 'Nothing read yet')) + '</summary>' + h + '</details>';
  }
  /* The Progress panel (round 5, Paul 23 November): a click on "to check" or "waiting" goes to the next such row, opens the item or quote that holds it, flashes the row and says which it is and how many there are; the next click goes on to the next one, and after the last it starts again. */
  var pend = { state: null, check: 0, waiting: 0 };
  function itemTitle(o, b) {
    if (b === 'policies') return [o.insurer || 'Policy', o.product].filter(Boolean).join(' ');
    if (b === 'group') return (schema.GROUP_KINDS[o.kind] || o.kind || 'Group') + (o.provider ? ' ' + o.provider : '');
    if (b === 'investments') return [o.provider || 'Investment', o.product].filter(Boolean).join(' ');
    if (b === 'proposed') return [o.type || 'Proposed investment', o.provider].filter(Boolean).join(' ');
    if (b === 'goals') return o.kind === 'rgar' ? 'RGAR' : 'EGAR';
    if (b === 'other') return (schema.OTHER_KEYS.filter(function (k) { return k.key === o.key; })[0] || { l: o.key || 'Other cover' }).l;
    return o.insurer || o.provider || o.type || 'Item';
  }
  function pendTitle(r) {
    var own = /\.quotes\./.test(r.path) ? check.qTitle(r.owner) : itemTitle(r.owner, r.block);
    if (!r.isLine) return own;
    var l = r.row, t = schema.lineTypesById[l.type] || {};
    return [l.label || t.l || 'Line', l.name || '', l.debt || ''].filter(Boolean).join(' ') + ' in ' + own;
  }
  function goPending(kind) {
    var rows = kind === 'check' ? store.problemRows(state, check.realOnes(last.problems)) : store.pendingRows(state, kind), word = kind === 'check' ? 'To check' : 'Waiting';          // Studio 3.1: to check = the checks of the Checks panel, one by one
    if (pend.state !== state) pend = { state: state, check: 0, waiting: 0 };
    if (!rows.length) { toast(kind === 'check' ? 'Nothing is waiting to be checked.' : 'Nothing is waiting for a document.', 3000); return; }
    var next = rows.filter(function (r) { return r.n > pend[kind]; })[0] || rows[0];
    pend[kind] = next.n;
    cur = next.block || cur;
    /* Studio 3.5 (Paul): a check or badge click scrolls to the row but NEVER opens a card: every policy and quote opens only through its See more */
    drawNav(); drawMain(true); refreshChrome();
    var el = next.path ? (document.querySelector('[data-row="' + next.path + '"]') || document.querySelector('[data-row="' + next.path.replace(/\.lines\.\d+$/, '') + '"]')) : null;
    if (el) { el.classList.add('flash'); setTimeout(function () { el.classList.remove('flash'); }, 1700); if (el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }
    toast(word + ': ' + (next.problem ? (next.problem.short || next.problem.message) + ' - ' + (next.problem.where || pageName(cur)) : pageName(next.block) + ', ' + pendTitle(next)) + ' (' + (rows.indexOf(next) + 1) + ' of ' + rows.length + ')', 4500);
  }
  function refreshChrome() {
    last = check.run(state, runOpts());
    var name = store.clientName(state), c = store.counts(state), nCheck = check.realOnes(last.problems).length;          // Studio 3.1: Progress counts the checks of the Checks panel
    $('#clientName').textContent = name || 'New client';
    document.title = 'Client Overview Studio' + (name ? ' - ' + name : '');
    $('#saveState').textContent = (fileBase ? fileBase + ' · ' : '') + (dirty ? 'unsaved changes' : (lastSaved ? 'saved ' + lastSaved.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'no changes'));
    $('#sFilled').textContent = c.confirmed; $('#sVerify').textContent = nCheck; $('#sEmpty').textContent = c.waiting;
    $('#btnAgree').hidden = !c.check;
    $('#verLine').textContent = 'Version ' + schema.pageVersion + ', ' + schema.released;
    paintDots();
    drawChecks(); drawMeta(); paintWhy(); paintFFLink();
    clearTimeout(linkT); linkT = setTimeout(autoLink, 1200);          // Studio 3.0: the client's Fact Find is linked by itself once the client is known (and the folders are allowed)
  }
  var linkT = null;
  function paintWhy() {
    document.querySelectorAll('[data-why]').forEach(function (el) { el.textContent = ''; });          /* Studio 3.10.12 (item 4): never a check under a line */
  }
  function drawMeta() {
    var ff = state.factFind, from = ff && ff.file ? '<div>Filled from the Fact Find <b>' + esc(ff.file) + '</b>' + (ff.changed ? ' <span class="chg">(' + ff.changed + ' changed since)</span>' : '') + '</div>' : '<div>Not filled from a Fact Find yet.</div>';
    if (state.header.previous) from += '<div>A review of the overview of <b>' + esc(state.header.previous.date || '') + '</b> <span class="fn">' + esc(state.header.previous.file || '') + '</span> (last year\'s file is kept as it is).</div>';
    $('#meta').innerHTML = '<div>It saves as</div><div class="fn">' + esc(currentBase()) + '</div><div>in the folder <span class="fn">1. Overview\\' + esc(schema.yearOf(state)) + '</span></div>' + from + (window.FF && FF.foldersUI ? FF.foldersUI.metaHTML(lastFolder) : '');
  }


  /* ---------- documents ---------- */
  var D = OV.docs, AI_KEY = 'wr-overview-read', pending = null, unmatchedGuides = {}, lastLog = [], rereadAll = false;
  /* Studio 3.9.2 (the Fix Skills chat's STOP): the documents Load must read again: those read by an older reader that lack what the current one reads (D.staleFiles); with More, "Re-read all documents", every document read before */
  function rereadSet() {
    var out = D.staleFiles(state);
    if (rereadAll) (state.documents || []).forEach(function (d) { if (d && d.file && d.how === 'read') out[String(d.file)] = out[String(d.file)] || 'all'; });
    return out;
  }
  var REASONS = { connect: 'Your client folders are not connected yet (More, then Folders…).', access: 'Chrome has not given this page access to your client folders (More, then Folders…, then choose them again and Allow).', names: 'Fill in the client’s names first, so the folder can be found.', client: 'No folder for this client was found in your connected folders.',
    'slow-permission': 'Chrome did not get an answer to its permission question in time (look next to the address bar for “Edit files?” and click Allow).',
    'slow-find': 'Looking through your client folders took too long (OneDrive may still be fetching the folder lists).',
    'slow-list': 'Reading the client’s folders took too long (OneDrive may still be fetching them).',
    stale: 'A connected folder could not be opened, so its saved link is out of date (the folder may have been moved, renamed or replaced since it was connected). Press Reconnect my folders and choose it again.' };
  /* The sentence for a failed search: the reason, which connected folder Chrome did not open, and what Chrome itself said (Client Overview Studio 0.97). */
  function reasonText(res) {
    var t = REASONS[res.reason] || 'The folder could not be read.', why = res.why && Object.keys(res.why).map(function (k) { return res.why[k]; }).filter(Boolean)[0];
    if (res.reason === 'client' && res.skipped && res.skipped.length) t += ' (' + res.skipped.join(' and ') + (res.skipped.length > 1 ? ' were' : ' was') + ' not open to this page, so not searched.)';
    if ((res.reason === 'access' || res.reason === 'slow-permission') && why) t += ' Chrome said: ' + why + '.';
    if (res.reason === 'stale' && res.broken && res.broken.length) t = res.broken.map(function (b) { return (b.name || 'A folder') + (b.path ? ' (' + b.path + ')' : '') + ' could not be opened: ' + (b.why && b.why.text ? b.why.text : 'the browser could not find it') + '.'; }).join(' ') + ' ' + t;
    return t;
  }
  /* ---------- a file or folder that cannot be opened never stops the rest (Client Overview Studio 2.3) ---------- */
  /* Every ticked file is opened on its own, within a limit; one that fails (NotFoundError: renamed, moved or replaced after the list was made, or a path too long for Windows) is skipped and named, the others go on.
     Resolves { files: [File], failed: [{ f: the listed file, why: { code, text } }] }. decorate(file, f) may add what the page keeps about where the file was found. */
  function openPicked(picked, decorate) {
    var FU = window.FF && FF.foldersUI, Fo = window.FF && FF.folders, failed = [];
    var open = FU && FU.openFile ? FU.openFile : function (h) { return h.getFile(); };
    return Promise.all(picked.map(function (f) {
      var p; try { p = Promise.resolve(open(f.handle)); } catch (e) { p = Promise.reject(e); }
      return p.then(function (file) { return decorate ? decorate(file, f) : file; }).then(null, function (e) { failed.push({ f: f, why: Fo && Fo.failWhy ? Fo.failWhy(e) : { code: 'other', text: (e && e.message) || 'it could not be opened' } }); return null; });
    })).then(function (fs) { return { files: fs.filter(Boolean), failed: failed }; });
  }
  /* The sentence for a file that could not be opened: which file, in which folder, why, and (when the connected folder's Windows path was typed in Folders…) how long its full path is. */
  function openFailNote(f, why) {
    var where = f.rel && f.rel.length ? ' in ' + f.rel.join(' \\ ') : '', hint = '';
    try { var Fo = window.FF && FF.folders; hint = Fo && Fo.pathSentence ? Fo.pathSentence(f, Fo.getPaths()) : ''; } catch (e) { hint = ''; }
    return 'Could not open ' + f.name + where + ': ' + ((why && why.text) || 'it could not be opened') + '.' + (hint ? ' ' + hint : '') + ' It was skipped.';
  }
  /* The block a listed file belongs to (its policy folder says, else its name), so a failed file can be told on the block that asked for it. */
  /* Studio 3.4 (fault 8; Paul, 2 December): only the quotes of THIS review are looked for and named: a servicing, reduced, shortfall or comparative quote or a pay-out guide whose
     date (else its year folder) is before the year this review started is history (the policy's inception quotes, an older review). The FNA is not ruled here: the latest FNA is shown
     even when it is from an earlier year (Studio 3.2, item 8). A file with no year at all is not ruled. */
  var PAST_KIND = { shortfallQuote: 1, reduced: 1, comparative: 1, cmp: 1, svShortfall: 1, svReduced: 1, svIncrease: 1, svReduction: 1, svChange: 1 };
  function earlierReview(f) {
    var F = window.FF && FF.folders; if (!F || !F.dateKey) return false;
    var c = D.classify(f.name, (f.rel || []).join(' \\ ')); if (!c || !PAST_KIND[c.block]) return false;
    if ((f.rel || []).some(function (r) { return /inception/i.test(String(r)); })) return true;          /* Studio 3.10.32 (item 5): the policy's inception quotes are History, never this review's */
    var k = F.dateKey(f.name, f.rel), y = k.exact ? Math.floor(k.exact / 10000) : k.year;
    return !!(y && y < calc.startYear(state));
  }
  function earlierReviewMap(files) {
    var m = new Map(), list = (files || []).filter(function (f) { return f.group == null; }); list.forEach(function (f) { if (earlierReview(f)) m.set(f, true); });
    /* Studio 3.10.35 (item 5 again, the Fix Skills chat's real test of 3.10.34; Paul's rule: the LATEST FNA is shown even when it is of an earlier year, labelled with its year): (a) a change moment pay-out guide follows its quote: never History while
       its quote (the same CP) is not; (b) an FNA in the policy's Inception folder is History once an FNA of a review (any folder that is not Inception) is in the list */
    var cl = function (f) { return D.classify(f.name, (f.rel || []).join(' \\ ')); }, inc = function (f) { return (f.rel || []).some(function (r) { return /inception/i.test(String(r)); }); }, nk = function (c) { var F = window.FF && FF.folders; return c && c.number ? (F && F.numKey ? F.numKey(c.number) : c.number) : ''; };
    var isFna = function (c) { return c && (c.block === 'fna' || c.block === 'svFna'); };
    if (list.some(function (f) { return isFna(cl(f)) && !inc(f) && !m.has(f); })) list.forEach(function (f) { if (isFna(cl(f)) && inc(f)) m.set(f, true); });
    var live = {}; list.forEach(function (f) { var c = cl(f); if (c && c.block !== 'cmp' && D.QUOTE_OF[c.block] && !m.has(f) && nk(c)) live[nk(c)] = true; });
    list.forEach(function (f) { var c = cl(f); if (c && c.block === 'cmp' && m.has(f) && live[nk(c)]) m.delete(f); });
    return m;
  }
  function blockOfListed(f, res) {
    var g = f.group != null ? (res.groups || [])[f.group] : null, b = g && g.block && f.role !== 'manual' ? g.block : null;
    if (!b) { var c = D.classify(f.name, (f.rel || []).join(' \\ ')); b = c && c.block; }
    return b ? navBlockOf(b, null) : null;
  }
  /* What could not be read while the list was made: a folder that was skipped, a connected folder that was not searched. */
  function folderNotes(res) {
    var out = [];
    (res.unreadable || []).forEach(function (x) { out.push('Could not read the folder ' + (x.path || 'of the client') + ': ' + (x.why && x.why.text ? x.why.text : 'the browser could not open it') + '. Its documents are not in the list.'); });
    (res.broken || []).forEach(function (b) { out.push((b.name || 'A connected folder') + (b.path ? ' (' + b.path + ')' : '') + ' could not be opened (' + (b.why && b.why.text ? b.why.text : 'the browser could not find it') + '), so it was not searched. Press More, then Folders…, and choose it again.'); });
    return out;
  }
  function aiOn() { try { return localStorage.getItem(AI_KEY) !== '0'; } catch (e) { return true; } }          // ON unless the adviser switched it off (Paul, 22 November: reading is the default); the switch is in Settings
  function aiSet(v) { try { localStorage.setItem(AI_KEY, v ? '1' : '0'); } catch (e) { /* kept for this visit only */ } }
  function aiKey() { var s = window.FF && FF.lookup && FF.lookup.getSettings ? FF.lookup.getSettings() : {}; return { apiKey: s.apiKey || '', model: s.model || (FF.lookup && FF.lookup.DEFAULT_MODEL) || '' }; }
  /* Studio 3.10.65 (Paul 19/12): the Astute Report Summaries' data files of the Load's folder list (5. Astute\_summaries), read once: o.astSums = [summaryOf]. Only a folder Load (o.pool) looks for them;
     a data file that cannot be read or is not a summary is said once in the load messages. */
  function astuteSummaries(o, log) {
    if (!o || !Array.isArray(o.pool) || Array.isArray(o.astSums)) return Promise.resolve();
    var list = o.pool.filter(function (f) { return f && /\.json$/i.test(String(f.name || '')) && D.isAstuteSummary(f.name) && /(^|\\)\s*_?summar(y|ies)\s*$/i.test((f.rel || []).join(' \\ ').trim()); });
    return Promise.all(list.map(function (f) {
      return Promise.resolve().then(function () { return f.handle && f.handle.getFile ? f.handle.getFile() : f; }).then(function (x) { return x.text(); }).then(function (t) { var r = D.summaryOf(JSON.parse(t), f.name); if (!r) log.push({ msg: f.name + ': not an Astute Report Summary data file (no "wr-astute-summary"): not used.', warn: true }); return r; })
        .catch(function (e) { log.push({ msg: f.name + ': the summary data file could not be read (' + ((e && e.message) || 'an error') + '): not used.', warn: true }); return null; });
    })).then(function (a) { o.astSums = a.filter(Boolean); });
  }
  /* Studio 3.10.65: a file's SHA-256 fingerprint (hex), to tell whether an Astute Report Summary was made from THIS report; '' when it cannot be worked out */
  function fileSha(file) { try { var cs = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : null; if (!cs || !file || !file.arrayBuffer) return Promise.resolve(''); return file.arrayBuffer().then(function (b) { return cs.digest('SHA-256', b); }).then(function (h) { return Array.prototype.map.call(new Uint8Array(h), function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join(''); }).catch(function () { return ''; }); } catch (e) { return Promise.resolve(''); } }
  function toBase64(file) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1] || ''); }; r.onerror = function () { rej(new Error('Could not read that file.')); }; r.readAsDataURL(file); }); }
  function listOf(block) { return state.blocks[block].items; }
  function nameOf(block) { return function (x) { return block === 'policies' ? x.insurer : x.provider; }; }

  /* ---------- the bar under a block's name in the menu: a document is downloaded and read (Paul, 22 November) ---------- */
  var prog = {}, progT = null;
  function navBlockOf(block, q) { return block === 'payback' ? 'policies' : block === 'astute' ? 'investments' : block === 'followup' ? 'other' : block === 'cmp' || block === 'counterletter' ? (q && schema.blockOfQuote[q.kind]) || null : block; }
  function progHTML(id) {
    var p = prog[id], st = p ? p.st : '';
    return '<span class="prog' + (st ? ' ' + st : '') + '" data-prog="' + id + '"' + (st && st !== 'done' && st !== 'checked' ? '' : ' hidden') + (p && p.title ? ' title="' + esc(p.title) + '"' : '') + '><i style="width:' + (p ? Math.round(p.pct) : 0) + '%"></i><em>' + esc(p ? p.text : '') + '</em></span>';
  }
  function paintProg(id) {
    var el = document.querySelector('[data-prog="' + id + '"]'), p = prog[id]; if (!el || !p) return;
    /* Studio 3.1 (spec 2): a finished bar is not drawn under a menu entry (the dot, the count and one grey line say it); only a bar of work under way, or a failure, shows */
    el.hidden = !p.st || p.st === 'done' || p.st === 'checked'; el.className = 'prog ' + p.st; el.querySelector('i').style.width = Math.round(p.pct) + '%'; el.querySelector('em').textContent = p.text; if (p.title) el.title = p.title; else el.removeAttribute('title');
  }
  function tick() {
    var any = false;
    Object.keys(prog).forEach(function (k) { var q = prog[k]; if (q.st === 'reading' || q.st === 'searching') { any = true; q.pct += ((q.st === 'searching' ? 55 : 92) - q.pct) * 0.07; paintProg(k); } });
    if (!any) { clearInterval(progT); progT = null; }
  }
  function startTicker() { if (!progT) progT = setInterval(tick, 350); }
  function progStart(id) {
    if (!id) return; var p = prog[id] || (prog[id] = { pct: 0, busy: 0, errs: 0, recorded: 0 });
    if (!p.busy) { p.errs = 0; p.recorded = 0; p.kept = 0; p.keptText = ''; p.pct = 6; p.err = ''; p.ok = ''; p.title = ''; }
    p.busy = (p.busy || 0) + 1; p.st = 'reading'; p.text = 'Reading the document…'; paintProg(id);
    startTicker();
  }
  function progStep(id, pct, text) { var p = prog[id]; if (!p || p.st !== 'reading') return; if (pct > p.pct) p.pct = pct; if (text) p.text = text; paintProg(id); }
  function progEnd(id, how, text) {                                                                     // how: done | recorded | error; text: what the bar says instead of the usual (the real message of a failure)
    var p = prog[id]; if (!p) return;
    if (how === 'error') { p.errs++; if (text) p.err = text; } else if (how === 'kept') { p.kept = (p.kept || 0) + 1; if (text) p.keptText = text; } else if (how === 'recorded') p.recorded++; else if (text) p.ok = text;          /* Studio 3.10.15 (item A): kept = a re-read failed, the saved figures stay (amber, never red) */
    p.busy = Math.max(0, p.busy - 1); if (p.busy) return;
    p.pct = 100; p.st = p.errs ? 'error' : p.kept ? 'kept' : p.recorded ? 'recorded' : 'done'; p.title = p.errs ? (p.err || '') : p.kept ? (p.keptText || '') : '';
    p.text = p.errs ? (p.err || 'Could not read it: see the Checks panel') : p.kept ? p.keptText : p.recorded ? 'Recorded, not read (add your key in Settings)' : (p.ok || 'Downloaded and populated'); paintProg(id);
  }
  function progClear() { prog = {}; unopened = {}; ran = false; finished = {}; loading = 0; deferred = false; searchedAll = false; checkTimers.forEach(clearTimeout); checkTimers = []; if (progT) { clearInterval(progT); progT = null; } document.querySelectorAll('[data-prog]').forEach(function (el) { el.hidden = true; }); }

  /* ---------- what a block says when it was checked and nothing is there, and the check that runs on EVERY block (Paul, 23 November) ---------- */
  var unopened = {};                                                                                     // round 2.3: block id -> names of files that were found but could not be opened (this Load only, never saved)
  var ran = false, finished = {}, loading = 0, deferred = false, searchedAll = false, checkTimers = [], STAGGER = 110;         // ran: the page has looked through a folder or a document, or run its checks, in this visit; finished: the blocks whose search or check is over (a block says "nothing found" only then); loading: folder searches and document readings in progress
  function runOpts() { return { ran: ran, done: finished, unopened: unopened }; }
  function noteOf(id) { return ((last && last.notes) || {})[id] || null; }
  function busy(id) { var p = prog[id]; return !!p && (p.st === 'reading' || p.st === 'checking' || p.st === 'waiting' || p.st === 'searching'); }
  /* The search of the client's folder (round 2, 23 November): until a block's search has finished it says nothing about what it found. Every block shows a neutral bar, "Waiting to search the client folder", then
     "Searching the client folder…" once the folder is being looked through, and only when the search is over does it show its dot (green: found, red: nothing there, with its comment). beginSearch(ids, text) starts it
     for those blocks (default all); endSearch() ends one search and, when the last one has ended, every block finishes with its check; abandonSearch() ends it with no verdict (the normal file window took over). */
  function allIds() { return schema.BLOCKS.map(function (b) { return b.id; }); }
  function setBar(ids, st, text, pct) {
    ids.forEach(function (id) { var p = prog[id]; if (p && p.busy) return; prog[id] = { pct: pct, busy: 0, errs: 0, recorded: 0, st: st, text: text }; paintProg(id); });
  }
  function beginSearch(ids, text) {
    if (!ids) searchedAll = true;                                                                        // a single block's upload does not search the whole folder: the other blocks keep what they said
    ids = ids || allIds(); loading++; checkTimers.forEach(clearTimeout); checkTimers = []; checksOpen = false; checksInner = false;
    ids.forEach(function (id) { delete finished[id]; if (prog[id] && !prog[id].busy) delete prog[id]; });
    setBar(ids, 'waiting', text || 'Waiting to search the client folder', 0); last = check.run(state, runOpts()); paintDots();
  }
  function searching(ids) { setBar(ids || allIds(), 'searching', 'Searching the client folder…', 10); startTicker(); }
  function clearBars(ids) { ids.forEach(function (id) { var p = prog[id]; if (p && (p.st === 'waiting' || p.st === 'searching')) { delete prog[id]; var el = document.querySelector('[data-prog="' + id + '"]'); if (el) el.hidden = true; } }); }
  function abandonSearch() { rereadAll = false;          /* Studio 3.9.2: a cancelled load does not leave Re-read all on */ loading = Math.max(0, loading - 1); if (!loading) { clearBars(allIds()); deferred = false; searchedAll = false; last = check.run(state, runOpts()); paintDots(); } }
  function endSearch() { loading = Math.max(0, loading - 1); if (loading) return Promise.resolve(); deferred = false; var all = searchedAll; searchedAll = false; return checkPass({ search: all }); }
  /* Round 2.2: under a quote line the checklist line already says "Not asked for" and "Asked for · outstanding", so the comment that says the same is not drawn twice. */
  function shownNote(id) { var n = busy(id) ? null : noteOf(id), bd = schema.blocksById[id]; if (n && bd && bd.need && (n.text === 'Not asked for' || n.text === 'Asked for: not loaded yet')) return null; return n; }
  function askedNotLoaded(pid) { var p = schema.pagesById[pid]; return !!p && p.blocks.some(function (b) { var n = noteOf(b); return n && n.text === 'Asked for: not loaded yet'; }); }
  function pageNote(id) { var n = shownNote(id); return n && n.kind === 'part' ? n : null; }          // Studio 3.1 (spec 3): under a page title only a note that asks for something to be done, on its own line; "not requested" and "none found" are the menu's dot and grey line
  function noteHTML(id) { var n = pageNote(id); return '<small class="navnote' + (n ? ' ' + n.kind : '') + '" data-note="' + id + '"' + (n ? '' : ' hidden') + '>' + esc(n ? n.text : '') + '</small>'; }
  /* The dot, its hover text and the comment under the name of every block, brought up to date without drawing the menu again. */
  function paintDots() {
    schema.BLOCKS.forEach(function (b) {
      var d = document.querySelector('[data-dot="' + b.id + '"]'), n = shownNote(b.id), pn = pageNote(b.id), el = document.querySelector('[data-note="' + b.id + '"]'), btn = d && d.closest('button');
      if (d) d.className = 'dot ' + (last.dots[b.id] || 'grey');
      if (btn) btn.title = check.dotText(state, b.id, last.dots[b.id] || 'grey', last.problems, noteOf(b.id));
      if (el) { el.hidden = !pn; el.className = 'navnote' + (pn ? ' ' + pn.kind : ''); el.textContent = pn ? pn.text : ''; }
      if (b.need) {                                                                                       // round 2.4: the checklist line follows what the Fact Find asked for and what is loaded
        var st = document.querySelector('[data-state="' + b.id + '"]'), r = calc.checklist(state).rows[b.id];
        if (st) { st.hidden = !r.text; st.className = 'navstate ' + r.state + (r.earlier ? ' earlier' : ''); st.textContent = r.text; }
      }
    });
    paintEntries();          // Studio 3.0: the menu entries follow their blocks
  }
  /* Every block runs its check, one after the other, with a bar under its name while it looks (not only the blocks a document was read for); then the bar goes and the block says what it found: its dot, and, where nothing is there,
     the comment under its name. A block that shows a document read keeps that bar. Resolves when the last block has finished. */
  function checkPass(o) {
    o = o || {};
    if (loading) { deferred = true; return Promise.resolve(); }                                            // a search is running: the blocks finish when it has ended, never before
    checkTimers.forEach(clearTimeout); checkTimers = []; if (o.search || o.explicit) ran = true;
    var all = allIds(), shows = function (id) { var p = prog[id]; return !!p && (p.st === 'reading' || p.st === 'done' || p.st === 'recorded' || p.st === 'kept' || p.st === 'error'); };
    all.forEach(function (id) { if (shows(id)) finished[id] = true; });                                    // a block that shows a document read has searched: it keeps its bar
    last = check.run(state, runOpts()); paintDots();
    var ids = all.filter(function (id) { var bd = schema.blocksById[id]; return !shows(id) && !(bd && bd.servicing && !calc.quotes(state, id).length); });          // round 2.0: an empty servicing block has nothing to check and no verdict to give
    all.forEach(function (id) {                                                                           // an empty servicing block is finished at once: its "searching" bar goes
      if (ids.indexOf(id) >= 0 || shows(id)) return; finished[id] = true;
      if (prog[id] && /^(searching|waiting|checking)$/.test(prog[id].st)) { delete prog[id]; var el0 = document.querySelector('[data-prog="' + id + '"]'); if (el0) el0.hidden = true; }
    });
    return new Promise(function (resolve) {
      if (!ids.length) { resolve(); return; }
      var left = ids.length, at = function (ms, fn) { checkTimers.push(setTimeout(fn, ms)); };
      ids.forEach(function (id, i) {
        var t0 = i * STAGGER, step = function (pct) { if (prog[id] && prog[id].st === 'checking') { prog[id].pct = pct; paintProg(id); } };
        at(t0, function () { prog[id] = { pct: 8, busy: 0, errs: 0, recorded: 0, st: 'checking', text: 'Checking…' }; paintProg(id); paintDots(); });
        at(t0 + 150, function () { step(45); }); at(t0 + 300, function () { step(80); });
        at(t0 + 450, function () {
          finished[id] = true; last = check.run(state, runOpts()); var n = noteOf(id), d = last.dots[id];
          if (n && (n.all || (n.kind === 'na' && schema.blocksById[id].need))) delete prog[id];          // round 2.2: a quote block nobody asked for has its note (Not asked for) and no bar
          else prog[id] = { pct: 100, busy: 0, errs: 0, recorded: 0, st: 'checked', text: d === 'green' ? 'Checked' : d === 'amber' ? 'Checked: to look at' : d === 'na' ? 'Not needed' : n ? n.text : 'Checked: waiting for a document' };
          paintProg(id); var el = document.querySelector('[data-prog="' + id + '"]'); if (el && !prog[id]) el.hidden = true;
          paintDots(); if (--left === 0) resolve();
          at(t0 + 450 + 1800, function () { if (prog[id] && prog[id].st === 'checked') { delete prog[id]; var e2 = document.querySelector('[data-prog="' + id + '"]'); if (e2) e2.hidden = true; } });
        });
      });
    });
  }

  /* ---------- Settings: the Anthropic key (the same one the Fact Find keeps) and the reading switch ---------- */
  function keyTail(k) { return k && k.length > 8 ? '…' + k.slice(-4) : ''; }
  /* Studio 3.5.5 (item 4, Paul 11:12): what reading a document costs is taken off the SAME "credit left" figure the Fact Find shows (its localStorage 'wr-fact-find-credit': balance and spent), so the Fact Find's
     "about US$ x left" stays true. Nothing new shows in the Studio: the key and its expiry date are entered in the Fact Find only. Every reading's usage goes through FF.lookup.addUsage (the Fact Find's own prices). */
  var CREDIT_KEY = 'wr-fact-find-credit';
  function spendCredit(model, usage) {
    if (!usage || !window.FF || !FF.lookup || !FF.lookup.addUsage) return 0;
    var c = FF.lookup.addUsage({}, model || FF.lookup.DEFAULT_MODEL, usage);
    try { var cr = JSON.parse(localStorage.getItem(CREDIT_KEY) || '{}'); if (cr.balance != null && isFinite(+cr.balance)) { cr.spent = (+cr.spent > 0 ? +cr.spent : 0) + c; localStorage.setItem(CREDIT_KEY, JSON.stringify({ balance: +cr.balance, spent: cr.spent })); } } catch (e) { }
    return c;
  }
  /* Studio 3.10.36 (A1, the Fix Skills chat's sweep of 11 real clients: a client's late readings landed in the NEXT client opened): every Load has a ticket (loadGen). Open, New and a new Load from the client folder take a
     new ticket; a reading that comes back for an older ticket never settles, so nothing after it runs (no figures, no document, no pop-up, no toast) */
  var loadGen = 0, oldReads = [];          // Studio 3.10.37 (5): this Load's classic overview readings
  function newTicket() { loadGen++; }
  function ticketGone(gen) { return gen !== loadGen; }
  function never() { return new Promise(function () { }); }
  (function () {
    var rwc = D.readWithClaude; if (typeof rwc !== 'function') return;
    D.readWithClaude = function (o) { var g0 = loadGen; return rwc.apply(this, arguments).then(function (r) { if (ticketGone(g0)) return never(); try { if (r && r.usage) spendCredit(o && o.model, r.usage); } catch (e) { } return r; }, function (e) { if (ticketGone(g0)) return never(); throw e; }); };
  })();
  function openSettings() {
    var cur = aiKey(), dlg = document.createElement('dialog'), done = false; dlg.className = 'fdlg'; dlg.id = 'settingsDlg';
    dlg.innerHTML = '<h3>Settings</h3><p class="help">Reading a document needs your <b>Anthropic key</b>. It is the same key the Fact Find uses (kept in this browser only: each person enters their own once, on their own computer). Nothing is sent to Anthropic while reading is off.</p>' +
      '<label class="f"><span class="l">Anthropic key' + (cur.apiKey ? ' (a key is saved here, ending ' + esc(keyTail(cur.apiKey)) + '; type a new one to replace it)' : ' (none saved yet)') + '</span><div class="box"><input type="password" id="setKey" autocomplete="off" placeholder="' + (cur.apiKey ? 'leave empty to keep the saved key' : 'paste the key here') + '"></div></label>' +
      '<label class="aiswitch"><input type="checkbox" id="setRead"' + (aiOn() ? ' checked' : '') + '> Let Anthropic read the documents I load (a quote is sent together with the Fact Find\'s debts and children, so the debts can be named; what it gives is checked by the page and by you)</label>' +
      '<div class="fbtns"><button type="button" class="btn ghost small" data-no>Cancel</button><button type="button" class="btn ghost small" data-clear' + (cur.apiKey ? '' : ' hidden') + '>Remove the saved key</button><button type="button" class="btn small" data-yes>Save</button></div>';
    document.body.appendChild(dlg);
    function end() { if (done) return; done = true; dlg.close(); dlg.remove(); }
    function keep(key) { var s = FF.lookup.getSettings(); FF.lookup.saveSettings(Object.assign({}, s, { apiKey: key })); }
    dlg.addEventListener('click', function (e) {
      if (e.target.closest('[data-yes]')) {
        var v = dlg.querySelector('#setKey').value.trim(); if (v) keep(v);
        aiSet(dlg.querySelector('#setRead').checked); end(); toast(v ? 'Settings saved: the key is kept in this browser.' : 'Settings saved.', 4000); refreshChrome();
      }
      if (e.target.closest('[data-clear]')) { keep(''); end(); toast('The saved key was removed from this browser.', 4000); }
      if (e.target.closest('[data-no]')) end();
    });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); end(); });
    dlg.showModal(); dlg.querySelector('#setKey').focus();
  }
  /* What a document becomes in the overview. data: what was read (null: only recorded). */
  /* The current policy a servicing quote file is about (round 2.0): the policy folder it sits in names the policy (its number), matched with Current personal risk policies by policy number, else by insurer when the client has only one policy of that insurer. null: not told. */
  function policyOfFile(file, o) {
    var F = window.FF && FF.folders, dir = dirOf(file, o) || '', seg = String(dir).split(/\s*\\\s*/)[0]; if (!F || !seg || !F.parsePolicyFolder) return null;
    var pf = F.parsePolicyFolder(seg), all = calc.policies(state), key = F.numKey ? F.numKey(pf.number) : String(pf.number || ''), hit = null;
    if (!key || key.length < 5) return null;                                                                 // the folder names no policy number: the page does not guess which policy it is (the policy box on the quote asks)
    all.forEach(function (e) { if (!hit && F.numKey(e.item.policyNo) === key) hit = e.item; });
    return hit ? { id: hit.id, insurer: hit.insurer || '', number: hit.policyNo || '' } : { id: null, insurer: pf.insurerName || '', number: pf.number };          // a policy the page has no schedule for yet is tied by its NUMBER and found when its schedule is read; never by "the only policy of that insurer" (it could be another policy)
  }
  function put(file, block, cls, data, o) {
    var name = file.name, res = { msg: '' }, lower = (D.BLOCK_LABEL[block] || block).toLowerCase(), astuteSet = block === 'astute' ? D.setAstuteDate(state, data, cls.date) : null;                   // the Astute report's date goes into Client details, whether or not an investment matches
    if (block === 'counterletter') {
      var nums = D.counterRole(name).numbers, ld = Object.assign({}, data || {}); if (!ld.revisedNumber && nums.length) ld.revisedNumber = nums[nums.length - 1];
      var cr = D.applyCounterLetter(state, o.root, ld, name, { signed: o.signedFor ? o.signedFor(name) : null });
      res.counter = cr.quote;
      res.msg = name + ': ' + (data ? 'read into the counter offer ' + (cr.quote.number ? 'CP ' + cr.quote.number : '') + ': ' + cr.loadings + (cr.loadings === 1 ? ' loading' : ' loadings') + ' and ' + cr.exclusions + (cr.exclusions === 1 ? ' exclusion' : ' exclusions') + ' for you to check (amber)' + (cr.updated ? ' and ' + cr.updated + (cr.updated === 1 ? ' row that was already there was updated' : ' rows that were already there were updated') : '') + '.' : 'recorded, not read (reading needs your Anthropic key): a counter offer was started from the numbers in the file name; type its terms.');
      if (data && !cr.loadings && !cr.exclusions) { res.msg += ' The letter shows no loading or exclusion.'; res.warn = true; }
    } else if (D.QUOTE_OF[block]) {
      var r = D.applyQuote(state, block, data || { number: cls.number, date: cls.date }, name, { replaces: o.replaces, nameOnly: !data, counterOf: o.counterOf, reducedFrom: o.reducedFrom || null, onPolicy: schema.blocksById[block] && schema.blocksById[block].servicing ? policyOfFile(file, o) : null, bare: !o.block && !!cls.bare && block === cls.block, byPages: !o.block && !!cls.byPages && block === cls.block });
      if (r.quote && schema.blocksById[block] && schema.blocksById[block].servicing) lower = (D.BLOCK_LABEL[schema.blockOfQuote[r.quote.kind]] || lower).toLowerCase();
      if (o.replaces) { var oq = store.findQuote(state, o.replaces), ol = state.blocks[block].quotes; if (oq && ol.indexOf(oq) >= 0) markRemoved('blocks.' + block + '.quotes.' + ol.indexOf(oq)); }          // the quote that was replaced can be brought back for a few seconds
      res.msg = name + ': ' + (data ? 'read into a new ' + lower + '.' : 'a new ' + lower + ' was started from the number and date in the file name; type the figures from the document.');
      if (r.merged === 'kept') { res.msg = name + ': the quote with this number is already there with its figures read, so nothing was changed (no second copy).'; res.dupe = true; }
      else if (r.merged === 'again') { res.msg = name + ': this quote (' + (r.quote.number ? (/bright/i.test(r.quote.insurer) ? 'CP ' : 'Quote ') + r.quote.number : 'no number') + ') was already there: it was read again into the same quote, so there is still only one.'; res.dupe = true; }
      else if (r.duplicate) { res.msg += ' A quote with this number is already there.'; res.warn = true; }
      res.quote = r.quote;
      if (schema.isServicingKind(r.quote.kind)) {
        if (!r.quote.onPolicy) { res.msg += ' It could not be tied to a current policy by its folder: choose the policy on the quote.'; res.warn = true; }
        if (r.unsure) { res.msg += ' Its premium could not tell a straight increase from a straight reduction: it is under Straight increase: if it is a reduction, choose the Type of servicing on the quote.'; res.warn = true; }
      }
      if (data) {
        var rc = reconcile(r.quote), nm = check.autoMatch(state, r.quote);
        res.msg += rc.text + (nm ? ' ' + nm + (nm === 1 ? ' line matches' : ' lines match') + ' the Fact Find and ' + (nm === 1 ? 'is' : 'are') + ' checked.' : ''); if (rc.diffs) res.warn = true;
      }
    } else if (block === 'cmp') {
      /* Studio 3.5.1 (Paul 16:21): ONE guide per quote or policy, and its Cover Proposal number must match the quote's (a policy: the cover proposal it was issued from); a guide whose number cannot be read is refused. The same rules for
         the button (o.owner) and for the automatic Load. */
      var gno = digits((data && data.number) || cls.number || ((name.match(/\d{6,12}/) || [])[0]) || '');
      if (data && !digits(data.number) && gno) data.number = gno;
      var ow = o.owner || null;
      if (ow) {
        var own = ownGuideNo(ow), word = ow.kind ? 'this quote' : 'this policy';
        if (ow.cmp && !(o.refresh && calc.cmpStale(ow.cmp))) { res.msg = word.charAt(0).toUpperCase() + word.slice(1) + ' already has its change moment pay-out guide (CP ' + (digits(ow.cmp.number) || own || '?') + '). Remove it first.'; res.bad = true; return res; }
        if (!gno) { res.msg = name + ': the Cover Proposal number of this guide cannot be read (not in its name or on page 1). Not added.'; res.bad = true; return res; }
        if (own.indexOf(gno) < 0) { res.msg = 'This guide is for CP ' + gno + ', not ' + word + ' (CP ' + (own[0] || 'none') + '). Not added.'; res.bad = true; return res; }
        if (!data && o.refresh) { res.msg = name + ': the guide could not be read again; the pay-out already on file stays.'; return res; }
        if (!data) { ow.cmpFile = name; ow.cmpWhy = o.cmpWhy || ''; res.msg = name + ': ' + calc.cmpUnread(ow).replace(/^The change moment pay-out guide \S.*? (is|was) /, 'the guide $1 '); res.warn = true; return res; }
      }
      if (data && !gno) { res.msg = name + ': the Cover Proposal number of this guide cannot be read, so it is not attached to any quote.'; res.warn = true; return res; }
      var tgt = ow || D.findGuideOwner(state, gno);
      if (data && tgt && tgt.cmp && !calc.cmpStale(tgt.cmp) && !ow) { res.msg = name + ': ' + (tgt.kind ? check.qLabel(tgt) : 'the policy ' + calc.nameNo(tgt.insurer, tgt.policyNo)) + ' already has its change moment pay-out guide; not added a second time.'; res.skip = true; return res; }
      if (data) {
        var q = D.applyCmp(state, data, name, tgt), num = String((data && data.number) || cls.number || '');
        if (q) { res.msg = name + ': the change moment pay-out is filled in under ' + (q.kind ? check.qLabel(q) : 'the policy ' + calc.nameNo(q.insurer, q.policyNo)) + '.'; }          /* Studio 3.4 (fault 9): a policy's own guide */
        else if (unmatchedGuides[num]) res.skip = true;                                                    // listed once: the same guide is not told twice
        else { unmatchedGuides[num] = true; res.msg = name + ': the change moment pay-out guide for CP ' + (num || '?') + ' matches no quote that is loaded.'; res.warn = true; }
      } else res.msg = name + ': recorded. Its table is filled in when reading is on.';
    } else if (block === 'proposed') {
      if (!data) res.msg = name + ': recorded. Use “type in by hand” and type it from the document (or switch reading on in Settings).';
      else { var pr = D.applyProposed(state, data, name); res.msg = name + ': ' + (pr.matched ? 'filled into the ' + pr.item.type.toLowerCase() + ' of ' + (pr.item.provider || 'the Fact Find') + ' that the Fact Find asked for' : 'added as a new proposed investment') + '; amber until it is checked.'; if (!pr.matched) res.warn = true; }
    } else if (block === 'goals') {
      if (!data) res.msg = name + ': recorded. Type the figures from the report (or switch reading on in Settings).';
      else { var gl = D.applyGoal(state, data, name); res.msg = name + ': the ' + (gl.item.kind === 'rgar' ? 'RGAR' : 'EGAR') + ' is filled in; amber until it is checked.' + (gl.wasRequested ? '' : ' The Fact Find said it was not requested: it is now marked requested.'); if (!gl.wasRequested) res.warn = true; }
    } else if (block === 'followup') {
      if (!data) res.msg = name + ': recorded, not read (switch reading on in Settings). Its progress belongs in the notes of block 11.';
      else {
        var fu = D.applyFollowUp(state, data, name, cls.date), nameOf2 = function (k) { return (schema.OTHER_KEYS.filter(function (x) { return x.key === k; })[0] || { l: k }).l.toLowerCase(); };
        res.msg = name + ': ' + (fu.filled.length ? 'progress added to the note of ' + fu.filled.map(nameOf2).join(', ') + ' (Summary Notes' + (fu.date ? ' ' + D.dm(fu.date) : '') + '); amber until it is checked.' : 'nothing new for medical aid, gap cover, will, legacy plan or short-term.');
      }
    } else if (block === 'bremail') {
      if (!data) res.msg = name + ': a BrightRock email, recorded, not read (reading needs your Anthropic key).';
      else {
        var be = D.applyBrEmail(state, data, name, { date: cls.date, quote: o.quote }); be.filled.forEach(function (x) { check.autoMatch(state, x); }); res.filled = be.filled.length; D.applyBudget(state, data, name, cls.date, 'email');          // Studio 3.10.43 (7)
        res.msg = name + ': ' + (be.filled.length ? 'the death-related income portion was filled into ' + be.filled.map(check.qTitle).join(', ') : 'no death-related income portion was filled in (the quotes have it already, or none is named)') + (be.unmatched.length ? '; the email names ' + be.unmatched.join(', ') + ', which is not a quote that is loaded' : '') + '.'; if (!be.filled.length) res.warn = true;
      }
    } else if (!data) {
      res.msg = name + ': recorded. Use the Upload button on the item it is for, and type its details (or switch reading on in Settings).';
    } else if (block === 'other') {
      if (!o.target) { var wi = D.fillWill(state, { company: data.insurer || 'Capital Legacy', policyNo: data.policyNo, startDate: data.doc, premium: data.premium }, name); res.msg = name + ': ' + (wi ? 'the will line is filled in from it (Capital Legacy number, start date, premium); amber until it is checked.' : 'nothing new for the will line (its boxes are filled already). For the legacy protection plan use the Upload button on it.'); if (!wi) res.warn = true; }          /* Studio 3.7 (item 9) */
      else { D.applyOther(state, o.target, data, name); res.msg = name + ': the legacy protection plan is filled in; amber until it is checked.'; }
    } else if (block === 'payback') {          /* Studio 3.10.10 (row 11): a note on its policy, never cover */
      var pbk = D.applyPayback(state, data, name); res.msg = pbk.msg; if (!pbk.matched) res.warn = true; else res.item = pbk.item;
    } else if (block === 'astute') {
      var a = D.applyAstute(state, data, name), an = D.setAstuteNone(state, data, name, cls.date);
      var anx = D.recordNums(state, 'astute', data, name, (data && data.reportDate) || cls.date) ? D.numberFix(state) : [];          /* Studio 3.10.30 (item 4): the policy number safeguard */          /* Studio 3.10.30 (item 1): the newest Astute's "no active policy" providers */
      res.msg = name + ': Astute values filled in for ' + a.filled + (a.filled === 1 ? ' investment' : ' investments') + (a.unmatched.length ? '; not in the Fact Find: ' + a.unmatched.join(', ') + '.' : '.') + ([].concat(a.added || [], (a.group && a.group.added) || []).length ? ' Added from the report (active, not in the Fact Find - add it there too): ' + [].concat(a.added || [], (a.group && a.group.added) || []).join(', ') + '.' : '') + (astuteSet ? ' The Astute report date ' + astuteSet + ' was filled into Client details.' : '') + (an ? ' Astute finds no active policy with ' + an.providers.join(', ') + '.' : '') + (anx.length ? ' Policy number corrected (the Astute report and the classic overview agree): ' + anx.map(function (it) { return it.numFixed.old + ' to ' + it.numFixed.new; }).join(', ') + '.' : '') + (data && data.fromSummary ? ' The figures are the Astute Report Summary\u2019s of this report (its data file in 5. Astute\\_summaries); the report stays the document on record.' : ''); if (a.unmatched.length) res.warn = true;          /* Studio 3.10.65 */
      [[a.policies, 'current policies'], [a.group, 'group benefits']].forEach(function (g) {                          // round 1.1: the fallback for what has no schedule or statement
        var r = g[0]; if (!r) return;
        if (r.filled.length) res.msg += ' Filled from this Astute report (no ' + (g[1] === 'current policies' ? 'schedule' : 'statement') + ' was read for them): ' + r.filled.join(', ') + '.';
        if (r.skipped.length) res.msg += ' Left as they are: ' + r.skipped.join('; ') + '.';
        if (r.unmatched.length) { res.msg += ' In Astute but not in the Fact Find\u2019s ' + g[1] + ': ' + r.unmatched.join(', ') + '.'; res.warn = true; }
      });
      { var nlAll = [].concat(a.notLive || [], (a.policies && a.policies.notLive) || [], (a.group && a.group.notLive) || []); if (nlAll.length) res.msg += ' Not used (not live on this report): ' + nlAll.join('; ') + '.'; }          /* Studio 3.10.38 (Paul 14/12 08:41) */
    } else if ((block === 'group' || (block === 'investments' && !o.target && D.fundKindOf(data, name) && /pension|provident|preservation|retirement fund|umbrella|forbes/i.test([data.provider, data.product, name].join(' ')))) && !o.target) {          /* Studio 3.7 (Paul, 04/12/2026, items 1 to 3): every group-related document is placed by what it holds; a fund statement read as an investment goes to its fund row, never to Investments */
      var gd = block === 'investments' ? { provider: data.provider, kind: data.product, value: data.gross, statementDate: data.valueDate, startDate: data.startDate, policyNo: data.policyNo, returnRate: data.returnRate, returnBasis: data.returnBasis, broker: data.broker } : data;
      var pg = D.placeGroupDoc(state, gd, name, { employer: o.employer, names: (o.pool || []).map(function (f) { return f.name; }) }), gi = pg.item; block = 'group';
      if (pg.dropped) { res.msg = name + ': ' + pg.why + '.'; res.dropped = true; D.logDoc(state, name, 'group', 'dropped'); return res; }          /* Studio 3.8 (Paul, item 2): an old employer's document is not shown */
      pg.items.forEach(function (x) { if (file.wrLinked) x.brokerFolder = file.wrLinked; });
      res.item = gi;
      var fundTxt = function (x) { return 'the ' + (schema.GROUP_KINDS[x.kind] || x.kind || 'fund').toLowerCase() + ' row of ' + (x.provider || 'the fund') + ' is filled in from it' + (pg.added && x.notInFF ? ' (not in the Fact Find: added and marked)' : ' (the Fact Find\u2019s row, updated)'); };
      var rk = pg.items.filter(function (x) { return x.kind === 'risk'; })[0], fd = pg.items.filter(function (x) { return x.kind !== 'risk'; })[0];
      var riskTxt = rk ? (pg.filled ? 'the group risk benefits of ' + (rk.provider || 'the scheme') + ' are filled in from it' : 'attached to the group risk benefits of ' + (rk.provider || 'the scheme') + ' (another document holds the actual risk figures)') : '';
      res.msg = name + ': ' + (pg.role === 'both' ? 'a combined statement: ' + riskTxt + ', and ' + fundTxt(fd) + ' (the same document is attached to both)' : pg.role === 'fund' ? fundTxt(fd) : riskTxt) + '; amber until checked.';
      if (pg.added) res.warn = true;
    } else if (data && !o.target && (block === 'policies' || block === 'investments') && D.isInvestLetter(data, cls)) {          /* Studio 3.10.18 (item l): a welcome letter of an investment plan always registers an item */
      var lt = D.applyLetter(state, data, name); block = 'investments';
      if (lt.none) { res.msg = name + ': a welcome letter, read, but no item could be made from it (no contract number found in it): check it; it is named in Checks.'; res.warn = true; }
      else { res.item = lt.item; res.msg = name + ': a welcome letter: ' + (lt.item.provider || 'the plan') + ' ' + (lt.item.policyNo || '') + ' is ' + (lt.added ? 'added to Investments (not in the Fact Find: added and marked)' : 'filled in under Investments') + '; its value is not on file. Amber until it is checked.'; if (lt.added) res.warn = true; }
    } else if (data && data.claim === true && !o.target && block === 'policies') {          /* Studio 3.10.43 (5): a claim payment letter read as such is never a current policy */
      res.msg = name + ': a claim payment, not a policy schedule: not used as a current policy.'; res.warn = false;
    } else {
      var item = o.target || D.matchItem(listOf(block), data, nameOf(block), block);
      if (item && item.ambiguous) { res.msg = name + ': more than one item could be this one (' + item.ambiguous.map(function (x) { return (x.insurer || x.provider || 'item') + (x.policyNo ? ' ' + x.policyNo : '') + (calc.isNum(x.premium) ? ' R' + x.premium : ''); }).join(', ') + '). Use the Upload button on the right item.'; res.warn = true; }
      else if (!item && block === 'policies' && data) {                                                    // round 2.0 (Paul, 25 November): a schedule the Fact Find does not list is ADDED and marked "Not in the Fact Find - add it there too"
        item = store.addItem(state, 'policies', { id: 'sch-' + Math.random().toString(36).slice(2, 9), ffKey: null, notInFF: true, wr: null, insurer: '', product: '', policyNo: '', doc: null, broker: '', premium: null, aci: null, aciText: null, abi: null, ipAge: null, benefits: {}, cession: null, lines: [], cmp: null, st: 'empty', src: null, by: 'page', removed: false });
        D.applyPolicy(state, item, data, name);
        var nl = calc.numberlessRows(state, item).length;          /* Studio 3.10.13 (item 0): the Fact Find lists this insurer only with rows that have no policy number */
        res.msg = nl ? name + ': added by its policy number ' + (data.policyNo || '') + '; the Fact Find\u2019s ' + nl + ' ' + (calc.tradeName(data.insurer) || data.insurer) + (nl === 1 ? ' row' : ' rows') + ' with no policy number ' + (nl === 1 ? 'is' : 'are') + ' joined where the product says which. Amber until it is checked.' : name + ': this schedule is for ' + (data.insurer || 'a policy') + ', which is not in the Fact Find: it was added to Current personal risk policies and marked \u201cNot in the Fact Find - add it there too\u201d. Amber until it is checked.'; res.warn = true;
      }
      else if (!item && block === 'group' && data) {          /* Studio 3.3 (item 3): the newest group benefits always show: a statement whose provider the Fact Find names differently fills the client's one group risk item no document has read yet; else it is added and marked */
        var unread = calc.groupItems(state).filter(function (g) { return g.kind === 'risk' && !(g.src && g.src.kind && g.src.kind !== 'factfind' && g.st !== 'ff' && g.st !== 'empty'); });
        var isFund = /provident|pension|preservation/i.test(String(data.provider || '') + ' ' + name) && !(data.life && (calc.isNum(data.life.amount) || data.life.multiple != null) && !calc.isNum(data.value));
        item = !isFund && unread.length === 1 ? unread[0] : store.addItem(state, 'group', { id: 'grp-' + Math.random().toString(36).slice(2, 9), kind: isFund ? 'provident' : 'risk', provider: '', notInFF: true, st: 'empty', src: null, by: 'page', removed: false, life: { amount: null, endAge: null }, sev: { amount: null, endAge: null }, lsd: { amount: null, endAge: null }, ip: { amount: null, endAge: null }, funeral: { amount: null, endAge: null } });
        if (!item.provider && data.provider) item.provider = String(data.provider);
        D.applyGroup(state, item, data, name);
        res.msg = name + ': the group benefits of ' + (data.provider || 'the statement') + ' are filled in' + (item.notInFF ? ' (not in the Fact Find: added and marked)' : '') + '; amber until they are checked.';
      }
      else if (!item) { res.msg = name + ': this document is for ' + (data.insurer || data.provider || 'an item') + ', which is not in the Fact Find. Add it in the Fact Find first (this page follows the Fact Find).'; res.warn = true; }
      else {
        if (block === 'policies') { D.applyPolicy(state, item, data, name); res.item = item; } else if (block === 'group') D.applyGroup(state, item, data, name); else D.applyInvestment(state, item, data, name);
        if (file.wrLinked) item.brokerFolder = file.wrLinked;          /* Studio 3.5.3 (item 4) */
        /* Studio 3.2: a document read leaves its card closed (item 1) */                                                   // a current policy stays closed (See more): the adviser opens it himself
        res.msg = name + ': the details of ' + (item.insurer || item.provider || 'the item') + ' are filled in; amber until they are checked.';
      }
    }
    D.logDoc(state, name, block, data ? 'read' : 'name');
    return res;
  }
  /* One document into the overview. o: { block (forced), target (an item), replaces (a quote id), dir (the folder it was picked in), pool (the files of the client's folder: where a guide may be), guides }.
     Resolves { msg, warn } or { unknown: true, file }. A BrightRock quote that was read gets its change moment pay-out by itself (the guide "BR CMPO - <CP number>" is looked for and read). */
  function intakeOne(file, o) {
    var gi = loadGen; o = o || {}; if (file.wrTarget && !o.target) o = Object.assign({}, o, { target: file.wrTarget });                 // the legacy plan's own item is the target of a statement found in its policy folder
    var cls = D.classify(file.name, dirOf(file, o)), block = o.block || (cls && cls.block === 'group' ? 'group' : file.wrBlock) || (cls && cls.block);
    if (cls && cls.block === 'cmp' && block !== 'cmp' && (D.QUOTE_OF[block] || block === 'policies')) { block = 'cmp'; o = Object.assign({}, o, { block: 'cmp' }); delete o.replaces; }          /* Studio 3.10.12 (item 2, WR Skills Fixes 2: a CMPO file was loaded as a second servicing quote): a change moment pay-out guide is never a quote or a schedule; it goes to the quote (or policy) with the same number */          /* Studio 3.8 (Paul, item 1): a group or fund document is never a personal risk policy, whatever folder it is filed in */          // round 1.5: a file picked from a policy folder is in the block its FOLDER says (investments or policies), whatever its name
    if (block === 'group' && o.block !== 'group' && D.personalOwner(state, {}, file.name)) block = 'policies';          /* Studio 3.10 (Paul, item 1): its name carries a personal policy's number, or names a personal policy's insurer with no scheme word */
    if (!o.block && payFile(file.name)) return Promise.resolve({ msg: file.name + ': a ' + PAY_LABEL + ': not read.', warn: false });          /* Studio 3.10.45 (1): ticked by hand, it is still never read as a policy, never asked about */
    if (!block) return Promise.resolve({ unknown: true, file: file });
    cls = cls || { number: '', date: '' };
    if (block === 'bremail') return intakeEmail(file, o, cls);
    if (block === 'oldfig') return intakeOld(file, o, cls);
    if (D.QUOTE_OF[block] && !o.replaces && cls.number) {                                                    // its number says it is a quote that is already loaded and read: it is not read (or paid for) twice
      var have = D.quoteIn(state, block, cls.number);
      if (have && D.quoteRead(have) && !D.staleQuote(have, state) && !(rereadAll && rereadSet()[file.name])) {          /* Studio 3.9.2: a quote read by an older reader is read again (the same number merges into it) */                                                                       // not read again, but not forgotten: it is checked again by the current rules and its bar says so
        var nb0 = navBlockOf(block, o.quote), ticked = check.autoMatch(state, have);
        if ((calc.balanceApplies(have) && !(calc.incomeBalance(have) || {}).ok) || calc.lineQuoteCheck(have)) return balanceAfterRead(have, file).then(function (m) { if (!(prog[nb0] && prog[nb0].st === 'done')) { progStart(nb0); progEnd(nb0, 'done', 'Already loaded'); } return { msg: file.name + ': already loaded as ' + check.qTitle(have) + '; not read again.' + (m ? ' ' + m : ''), dupe: true, warn: !!m }; });          /* Studio 3.10.7: an FNA that does not balance is checked against its own text */
        if (!(prog[nb0] && prog[nb0].st === 'done')) { progStart(nb0); progEnd(nb0, 'done', 'Already loaded' + (ticked ? ', ' + ticked + (ticked === 1 ? ' line' : ' lines') + ' checked again' : '')); }
        return Promise.resolve({ msg: file.name + ': already loaded as ' + check.qTitle(have) + '; not read again (to read it again, use Replace quote on it).' + (ticked ? ' ' + ticked + (ticked === 1 ? ' line was' : ' lines were') + ' checked against the quote.' : ''), dupe: true });
      }
    }
    var lwhy = '', want = aiOn(), key = aiKey(), read = want && !!key.apiKey, failure = '', nb = navBlockOf(block, o.quote), ctx = D.QUOTE_OF[block] && block !== 'comparative' ? { clientNote: D.factNote(state) } : undefined;
    progStart(nb); progStep(nb, 12, 'Downloading the document…');
    var local = block === 'cmp' && /\.pdf$/i.test(file.name) && OV.view && OV.view.pdfText ? Promise.resolve().then(function () { return OV.view.pdfText(file); }).then(function (t) { var tx = String(t || ''); if (tx.replace(/\s/g, '').length < 40) { lwhy = 'scan'; return null; } var rc = D.cmpFromText(tx); if (!rc) lwhy = 'table'; return rc; }).catch(function () { lwhy = 'open'; return null; }) : Promise.resolve(null);          /* Studio 3.5.4 (item 3): why a guide was not read, from its own text layer */          /* Studio 3.5: a guide is read from its own text first, on this computer, with no key */
    var scan = false;
    /* Studio 3.10.26 (item 4): a Capital Legacy Welcome Letter (block 'other', in a Capital Legacy folder or naming it) is read on this computer from its text, decoded from a private font code when it is one; else its DECODED text goes to the reading */
    var clText = null, clPua = false;          /* Studio 3.10.26 (item 4): clPua = the PDF's text was in the private font code (decoded) */
    if (block === 'other' && /\.pdf$/i.test(file.name) && OV.view && (OV.view.pdfLines || OV.view.pdfText)) local = Promise.resolve().then(function () { return OV.view.pdfLines ? OV.view.pdfLines(file, 6) : OV.view.pdfText(file, 6); })          /* Studio 3.10.27 (WR Skills Fixes 1's post-install audit): the letter read in LINES with " | " between cells, so its table is seen (pdfText gives it flat) */.then(function (t) { t = Array.isArray(t) ? t.join('\n') : t; clText = D.puaDecode(t); clPua = clText !== String(t || ''); return /capital\s*legacy/i.test(clText) || (cls && cls.clWelcome) ? D.clPlanFromText(clText) : null; }).catch(function () { return null; });
    if (block === 'policies' && /\.pdf$/i.test(file.name) && OV.view && OV.view.pdfLines) local = Promise.resolve().then(function () { return OV.view.pdfLines(file, 12); }).then(function (t) { if (!String(t || '').replace(/[\s|]/g, '').length) { scan = true; return null; }          /* a text layer with NOTHING in it: a scan (Print-to-PDF of pictures) */ return D.libertyFromText(t); }).catch(function () { return null; });          /* Studio 3.10.7: a Liberty schedule is read on this computer first */
    /* Studio 3.10.30 (items 1 and 2): an Astute report's "no active policy" providers and a goal report's shortfall contribution and its yearly increase are also read from the PDF's own text on this computer */
    var sideText = (block === 'astute' || block === 'goals') && /\.pdf$/i.test(file.name) && OV.view && (OV.view.pdfLines || OV.view.pdfText) ? Promise.resolve().then(function () { return OV.view.pdfLines ? OV.view.pdfLines(file, 40) : OV.view.pdfText(file, 40); }).then(function (t) { return Array.isArray(t) ? t.join('\n') : String(t || ''); }).catch(function () { return ''; }) : Promise.resolve('');
    /* Studio 3.10.65 (Paul 19/12): the Astute Report Summaries found in 5. Astute\_summaries (o.astSums, read once per Load); a scanned report with a summary of its date needs no keyed reading */
    var sums = block === 'astute' && o && Array.isArray(o.astSums) ? o.astSums : null, sumCand = !!(sums && sums.some(function (x) { return x.sha || !cls || !cls.date || x.reportDate === cls.date; })), astScan = false;
    var shaP = sums && sums.some(function (x) { return x.sha; }) ? fileSha(file) : Promise.resolve('');
    var get = (sumCand ? sideText : Promise.resolve('x'.repeat(60))).then(function (pt) { if (sumCand && String(pt || '').replace(/[\s|]/g, '').length < 40) astScan = true; return local; }).then(function (lc) { if (astScan) return null; if (lc) return lc;
      /* Studio 3.10.9 (the Fix Skills chat's real-file audit, fault 9): a scanned schedule with no text layer is read as pictures, each page turned upright first */
      if (scan && read && OV.view.pageImagesUpright) return OV.view.pageImagesUpright(file, 12).then(function (pi) { progStep(nb, 28, 'Reading the scanned pages (turned upright)…'); if (!pi.pages.length) throw new Error('The scan has no pages that could be drawn.'); lastScan = { file: file.name, turns: pi.pages.map(function (p) { return p.turn; }), images: pi.pages.length }; return D.readWithClaude({ apiKey: key.apiKey, model: key.model, images: pi.pages, block: block, ctx: ctx }); }).then(function (r) { return r.data; })
        .catch(function (e) { failure = e && e.message ? e.message : 'It could not be read.'; return null; });
      if (read && block === 'other' && clPua && clText && /capital\s*legacy/i.test(clText) && clText.replace(/\s/g, '').length > 40) return D.readWithClaude({ apiKey: key.apiKey, model: key.model, block: block, text: clText, textLabel: 'THE CAPITAL LEGACY LETTER (its text, decoded)', ctx: ctx }).then(function (r) { return r.data; }).catch(function (e) { failure = e && e.message ? e.message : 'It could not be read.'; return null; });
      return read ? toBase64(file).then(function (b64) { progStep(nb, 28, 'Reading the document…'); return D.readWithClaude({ apiKey: key.apiKey, model: key.model, mediaType: file.type || 'application/pdf', base64: b64, block: block, ctx: ctx }); }).then(function (r) { return r.data; })
      .catch(function (e) { failure = e && e.message ? e.message : 'It could not be read.'; return null; }) : null; });
    return Promise.all([get, sideText, shaP]).then(function (both) {
      if (ticketGone(gi)) return never();          /* Studio 3.10.36 (A1): read for a client no longer open */
      var data = both[0], st = both[1];
      if (sums) {          /* Studio 3.10.65 (Paul 19/12): the summary of THIS report gives its figures; the report stays the document on record; a figure read differently is named in Checks */
        var repDate = (data && D.dmy && D.dmy(data.reportDate)) || (data && data.reportDate) || (cls && cls.date) || '', sm = D.matchSummary(sums, { date: repDate, text: st, sha: both[2] }), own = data, diffs = [];
        if (sm.status === 'used') { data = D.mergeSummary(sm.sum.data, own); if (!data.reportDate) data.reportDate = repDate || null; diffs = D.summaryDiffs(own, sm.sum.data, data.reportDate || repDate); failure = ''; lwhy = ''; }
        D.setAstuteSum(state, { date: (sm.status === 'used' && data.reportDate) || repDate, report: file.name, status: sm.status, summary: sm.sum ? sm.sum.file : null, reference: sm.sum ? sm.sum.reference : null, why: sm.why, diffs: diffs });
        if (sm.status !== 'used' && astScan && read) { progEnd(nb, 'done', 'No summary of this scanned report: read as before'); return intakeOne(file, Object.assign({}, o, { astSums: null })); }          /* a scan with no summary of its own: read (keyed) as before */
      }
      if (st && block === 'goals') { var gt = D.goalFromText(st); if (gt) { data = data || { kind: /egar|education/i.test(file.name) ? 'egar' : 'rgar' }; if (gt.premium !== null) data.premium = gt.premium; if (gt.aci !== null) data.aci = gt.aci; } }          /* Studio 3.10.30 (item 2): the report's own text wins for the premium and its increase */
      if (st && block === 'astute' && data) data.noActiveText = D.astuteNoActive(st);          /* Studio 3.10.30 (item 1) */
      var notice = '';
      if (data && D.isEmptyRead(block, data)) {
        if (block === 'followup') { notice = 'Read: nothing new for these covers'; data = { items: {} }; }          // the notes were read; they say nothing about medical aid, gap cover, will, legacy plan or short-term: not an error
        else { failure = 'Claude read the document but found no figures in it (a scan it could not read, or not the kind of document it was said to be).'; data = null; }
      }
      if (block === 'group' && data && o.block !== 'group' && D.personalOwner(state, data, file.name)) { progEnd(nb, 'done', 'A personal policy schedule: read again as one'); return intakeOne(file, Object.assign({}, o, { block: 'policies' })); }          /* Studio 3.10 (Paul, item 1): a personal policy is ALWAYS personal, wherever it sits */
      if (block === 'policies' && data && !o.block && /group|fund|benefit statement|membership/i.test(String(data.docKind || '')) && !D.personalOwner(state, data, file.name)) { progEnd(nb, 'done', 'A group or fund statement: read again as one'); return intakeOne(file, Object.assign({}, o, { block: 'group' })); }          /* Studio 3.8 (Paul, item 1): a document read as a policy schedule that says it is a group benefit or fund statement goes to Group risk benefits */
      if ((block === 'investments' || block === 'group') && data && o.block !== block && calc.isCreditLife(data)) { progEnd(nb, 'done', 'A credit life policy: read again as a risk policy'); return intakeOne(file, Object.assign({}, o, { block: 'policies', target: null })); }          /* Studio 3.10.17 (h): credit life is a risk policy, never an investment or a fund */
      progStep(nb, 80, 'Filling it in…');
      if (block === 'cmp' && !data) o = Object.assign({}, o, { cmpWhy: lwhy === 'scan' && read ? 'scankey' : lwhy || (read ? 'table' : 'scan') });          /* Studio 3.5.4 (item 3) */
      var hadRead = failure && (state.documents || []).some(function (d) { return d && d.how === 'read' && d.file === file.name; });          /* Studio 3.10.15 (item A): a document read before whose re-read failed: its saved figures are kept (put() changes nothing without data) */
      var r = put(file, block, cls, data, o);
      if (failure) { r.msg = file.name + ': ' + failure + (hadRead ? ' The saved figures are kept (read on an earlier Load).' : ' It was recorded; type the figures from it.'); r.warn = true; }
      var balP = r.quote && data ? childrenAfterRead(r.quote, file).then(function (m) { if (m) { r.msg += ' ' + m; r.warn = true; } return balanceAfterRead(r.quote, file); }).then(function (m) { if (m) { r.msg += ' ' + m; r.warn = true; } }) : Promise.resolve();          /* Studio 3.10.7 */
      var then = (r.quote || (r.item && block === 'policies' && /bright/i.test(r.item.insurer || '') && !r.item.cmp ? r.item : null)) && data ? autoGuide(r.quote || r.item, o).then(function (m) { if (m) { r.msg += ' ' + m.msg; if (m.warn) r.warn = true; } }) : Promise.resolve();
      return balP.then(function () { return then; }).then(function () { progEnd(nb, failure ? (hadRead ? 'kept' : 'error') : data ? 'done' : 'recorded', failure ? (hadRead ? 'Not read again: ' + file.name + ': ' + failure + ' Saved figures kept.' : 'Could not read it: ' + file.name + ': ' + failure) : notice); return r; });
    });
  }
  /* A quote read from the client's folder is compared with the Fact Find's rows the checks already know (each child by name and surname and her childcare amount; each debt by name, bank and instalment): what differs is flagged amber
     (on the line and in the Checks); nothing the document says is changed to match. */
  function reconcile(q) {
    var facts = state.factFind && state.factFind.facts; if (!facts) return { text: '', diffs: 0 };
    var where = check.qLabel(q), probs = check.run(state).problems.filter(function (p) { return (p.id === 'quote.children' || p.id === 'quote.debts') && p.where === where; });
    var head = ' Compared with the Fact Find (' + (facts.children || []).length + ' children, ' + (facts.debts || []).length + ' debts): ';
    return { diffs: probs.length, text: head + (probs.length ? probs.length + (probs.length === 1 ? ' difference is' : ' differences are') + ' flagged amber: ' + probs.slice(0, 3).map(function (p) { return p.short || p.message; }).join(' ') + (probs.length > 3 ? ' (more in the Checks)' : '') : 'everything matches.') };
  }
  /* The change moment pay-out guide of a BrightRock quote (FNA, shortfall, reduced; servicing or new business): "BR CMPO - <CP number>" is looked for among the files of the client's folder that were listed, beside the quote that was picked,
     or in the client's quotes folder, and read like any document. Resolves { msg, warn } or null (not a BrightRock quote, one that has its pay-out already, or reading is off). */
  function digits(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }
  function ownGuideNo(x) { return x.kind ? [digits(x.number)].filter(Boolean) : [digits(x.quoteNo), digits(x.policyNo)].filter(Boolean); }          /* the number a guide must carry: a quote's CP number; a policy's cover proposal (else its policy number, as 3.5 looked it up) */
  var GUIDE_RE = /cmpo|change[ _-]?moment/i, DOC_RE = /\.(pdf|png|jpe?g)$/i;
  function guideIn(files, num) {          /* Studio 3.5: only its own CP number; the newest of several for that number (by the date in the name, else the latest file) */
    var hits = files.filter(function (f) { return GUIDE_RE.test(f.name) && (f.name.match(/\d{6,12}/g) || []).indexOf(num) >= 0; });
    var k = function (f) { var c = D.classify(f.name) || {}, d = schema.parseDMY(c.date || ''); return d ? d.y * 10000 + d.m * 100 + d.d : 0; };
    return hits.sort(function (a, b) { return k(b) - k(a) || ((b.lastModified || 0) - (a.lastModified || 0)); })[0];
  }
  /* Studio 3.7 (item 8): the policy folder whose name carries the policy's number, its files and the files of its Policy Schedules folder (and that folder's year folders): read only. Resolves { file, num } or null. */
  function policyGuideSearch(client, nums) {
    var FL = window.FF && FF.folders; if (!FL || !FL.findFiles || !client || !client.entries) return Promise.resolve(null);
    var dirs = [];
    return (async function () {
      for await (var e of client.entries()) if (e[1].kind === 'directory' && nums.some(function (nn) { return nn.length >= 5 && String(e[0]).replace(/\D/g, ' ').split(' ').indexOf(nn) >= 0; })) dirs.push(e[1]);
      for (var i = 0; i < dirs.length; i++) {
        var fs = await FL.findFiles(dirs[i], DOC_RE);
        for await (var s of dirs[i].entries()) if (s[1].kind === 'directory' && /schedule/i.test(s[0])) fs = fs.concat(await FL.findFiles(s[1], DOC_RE));
        for (var j = 0; j < nums.length; j++) { var h = guideIn(fs, nums[j]); if (h) return { file: h, num: nums[j] }; }
      }
      return null;
    })().catch(function () { return null; });
  }
  function autoGuide(q, o) {
    var num = String(q.number || '').replace(/\D/g, '');
    if (!(calc.cmpApplies(q) || (q.cmpFile && !q.cmp)) || (q.cmp && !calc.cmpStale(q.cmp))) return Promise.resolve(null);          /* Studio 3.5.4 (item 3): a guide on file with no pay-out read is read again too */          /* Studio 3.5.1: a block saved before the guide's other figures were read is read again from its guide */          /* Studio 3.5: every BrightRock quote with a household need, and a BrightRock policy */
    if (!q.kind && !q.quoteNo) { var isf = D.issuedFrom(q, (o.pool || []).concat(o.accepted || []).map(function (f) { return { name: f.name, rel: f.rel || (f.wrDir ? String(f.wrDir).split(/\s*\\\s*/) : []) }; })); if (isf) { q.quoteNo = isf.number; q.quoteNoFrom = isf.file; } }          /* Studio 3.5.1 (Paul 16:32, 16:35): the accepted quote the policy shows */
    if (!q.kind) { num = String(q.quoteNo || '').replace(/\D/g, '') || String(q.policyNo || '').replace(/\D/g, ''); if (!num) return Promise.resolve(null); }          /* Studio 3.5: the guide of the cover proposal the schedule is built on (its CP number), else the policy number */          /* Studio 3.4 (fault 9): a current BrightRock policy's own guide, found by its policy number */
    if (!num) return Promise.resolve({ msg: 'The quote has no CP number, so its change moment pay-out guide cannot be looked for.', warn: true });
    var noKey = !aiOn() || !aiKey().apiKey, word = q.kind ? 'CP ' + q.number : 'policy ' + q.policyNo;
    var none = calc.cmpNone(q) ? null : { msg: calc.cmpMissing(q) + '.', warn: true }, FU = window.FF && FF.foldersUI, FL = window.FF && FF.folders;
    function read(hit) {          /* Studio 3.10.28 (fault 1, WR Skills Fixes 1): the pool mixes listing entries {name, handle} with File objects; a File is read as it is */
      if (o.guides) o.guides[num] = true;
      return (hit.handle && hit.handle.getFile ? hit.handle.getFile() : Promise.resolve(hit)).then(function (f) { return intakeOne(f, { block: 'cmp', quote: q, owner: q, refresh: !!(q.cmp && calc.cmpStale(q.cmp)) }); }).then(function (r) { if (q.cmp) { delete q.cmpFile; delete q.cmpWhy; } else q.cmpFile = hit.name; return { msg: r.msg, warn: r.warn }; }, function () { q.cmpFile = hit.name; q.cmpWhy = 'open'; return { msg: calc.cmpUnread(q), warn: true }; });          /* Studio 3.5.4 (item 3): a file that cannot be opened is never called a scan */
    }
    /* Studio 3.7 (Paul, 04/12/2026, item 8): a current policy's own guide is also filed under its POLICY number ("BR CMPO - <policy no>" in the policy folder's Policy Schedules): both numbers are looked for */
    var nums = q.kind ? [num] : [String(q.quoteNo || '').replace(/\D/g, ''), String(q.policyNo || '').replace(/\D/g, '')].filter(Boolean);
    var inAny = function (fs) { for (var j = 0; j < nums.length; j++) { var h = guideIn(fs, nums[j]); if (h) { num = nums[j]; return h; } } return null; };
    var pool = (o.pool || []).filter(function (f) { return DOC_RE.test(f.name); }), hit = inAny(pool);
    if (hit) return read(hit);
    function search(dir) { return FL && FL.findFiles && dir ? FL.findFiles(dir, DOC_RE).then(function (fs) { var h = inAny(fs); return h ? read(h) : none; }, function () { return none; }) : Promise.resolve(none); }
    if (o.dir) return search(o.dir);
    if (!FU || !FU.clientFolder) return Promise.resolve(none);
    if (!q.kind) return FU.clientFolder({ sname: state.header.sname, fname: state.header.fname }, 'client').then(function (res) { return res.reason ? none : policyGuideSearch(res.handle, nums).then(function (h) { if (h) { num = h.num; return read(h.file); } return none; }); }, function () { return none; });
    return FU.clientFolder({ sname: state.header.sname, fname: state.header.fname }, 'quote').then(function (res) { return res.reason ? { msg: 'No change moment pay-out guide was looked for: ' + (REASONS[res.reason] || 'the client’s folder could not be opened.'), warn: true } : search(res.handle); }, function () { return none; });
  }
  function blockChoices() { return [['followup', 'Follow-Up Summary Notes'], ['fna', 'FNA quote'], ['shortfallQuote', 'Shortfall quote'], ['reduced', 'Reduced quote'], ['comparative', 'Comparative quote'], ['svFna', 'Servicing FNA quote'], ['svShortfall', 'Servicing shortfall quote'], ['svReduced', 'Servicing reduced quote'], ['svIncrease', 'Straight increase quote'], ['svReduction', 'Straight reduction quote'], ['policies', 'Current policy schedule'], ['group', 'Group or fund statement'], ['investments', 'Investment statement'], ['proposed', 'Proposed investment'], ['goals', 'Goal analysis report'], ['astute', 'Astute report'], ['cmp', 'Change moment pay-out guide'], ['payback', 'Integrator PayBack statement'], ['', 'Skip it']]; }
  /* Documents whose name does not say what they are: the adviser says, one by one. Resolves [{ file, block }] for the ones chosen. */
  function askBlocks(files) {
    return new Promise(function (resolve) {
      var dlg = document.createElement('dialog'), done = false; dlg.className = 'fdlg';
      dlg.innerHTML = '<h3>What are these documents?</h3><p>Their names do not say which block they belong in. Choose for each one (or skip it).</p><div class="flist">' + files.map(function (f, i) {
        return '<label><span>' + esc(f.name) + '</span><select data-i="' + i + '">' + blockChoices().map(function (c) { return '<option value="' + c[0] + '">' + c[1] + '</option>'; }).join('') + '</select></label>';
      }).join('') + '</div><div class="fbtns"><button type="button" class="btn ghost small" data-no>Skip all</button><button type="button" class="btn small" data-yes>Load</button></div>';
      document.body.appendChild(dlg);
      function end(v) { if (done) return; done = true; dlg.close(); dlg.remove(); resolve(v); }
      dlg.addEventListener('click', function (e) {
        if (e.target.closest('[data-yes]')) end([].map.call(dlg.querySelectorAll('select'), function (s) { return { file: files[+s.getAttribute('data-i')], block: s.value }; }).filter(function (x) { return x.block; }));
        if (e.target.closest('[data-no]')) end([]);
      });
      dlg.addEventListener('cancel', function (e) { e.preventDefault(); end([]); });
      dlg.showModal();
    });
  }
  /* The company, product and premium that the Fact Find's own notes of the four covers mention are read out of those notes (round 3, 23 November), into the boxes that are still empty. Only the text of the four notes boxes is sent
     (no ID, phone or e-mail). Once for the same notes; only while reading is on and a key is saved. */
  var notesSig = '', notesBusy = false;
  /* Studio 3.10.64 (Paul's standing rule 18/12 12:03): on Load, every signed quote's signed date from its signed copy, and its EMPTY reason box drafted from the client's notes of this review (keyed reading only; amber until ticked) */
  function ffNotesText() {
    var j = null; try { j = ffText ? JSON.parse(ffText) : null; } catch (e) { j = null; } if (!j || !j.f) return '';
    var v = function (id) { var c = j.f[id]; return c && c.v != null ? String(c.v).trim() : ''; }, rows = [];
    if (v('pa_actions')) rows.push('Action points:\n' + v('pa_actions'));
    Object.keys(j.f).filter(function (id) { return /^pr_\w+_cm$/.test(id) && v(id); }).forEach(function (id) { var dec = v(id.replace(/_cm$/, '')); rows.push('Client priorities, ' + id.replace(/^pr_|_cm$/g, '').replace(/_/g, ' ') + (dec ? ' (' + dec + ')' : '') + ': ' + v(id)); });
    return rows.join('\n');
  }
  function fillSignedLoad(pool, log) {
    var byName = {}; (pool || []).forEach(function (f) { if (f && f.name && !byName[f.name]) byName[f.name] = f; });
    var open = function (name) { var f = byName[name]; if (!f) return Promise.resolve(null); var FUx = window.FF && FF.foldersUI; return Promise.resolve(f.handle ? (FUx && FUx.openFile ? FUx.openFile(f.handle) : f.handle.getFile()) : (typeof f.arrayBuffer === 'function' ? f : null)); };
    var key = aiKey(), keyed = aiOn() && key.apiKey ? function (o) {
      if (o.block === 'signeddate') return open(o.file).then(function (file) { if (!file || !/\.pdf$/i.test(file.name || o.file)) return null; return toBase64(file).then(function (b) { return D.readWithClaude({ apiKey: key.apiKey, model: key.model, block: 'signeddate', mediaType: 'application/pdf', base64: b }); }); });
      return D.readWithClaude(Object.assign({ apiKey: key.apiKey, model: key.model }, o));
    } : null;
    var start = reviewStartKey();
    var notes = function () {
      var picks = [], seen = {};
      (pool || []).forEach(function (f) {
        var nm = String(f && f.name || ''); if (seen[nm] || !/\.(pdf|txt)$/i.test(nm) || D.studioOwn && D.studioOwn(nm)) return;
        var kind = /follow[ _-]?up|summary[ _-]?notes/i.test(nm) ? 'followup' : /fact ?find ?summary/i.test(nm) ? 'summary' : /transcript/i.test(nm) && !/fact ?find/i.test(nm) ? 'transcript' : ''; if (!kind) return;
        var c = D.classify(nm) || {}, k = dkey(c.date); if (k && k < start) return;          // only this review's notes
        seen[nm] = 1; picks.push({ f: f, name: nm, date: c.date || '', k: k, kind: kind });
      });
      var best = {}; picks.forEach(function (x) { if (!best[x.kind] || x.k > best[x.kind].k) best[x.kind] = x; });
      var use = ['followup', 'summary', 'transcript'].map(function (k) { return best[k]; }).filter(Boolean).sort(function (a, b) { return b.k - a.k; });
      return use.reduce(function (pr, x) { return pr.then(function (acc) { return open(x.name).then(function (file) { if (!file) return acc; return /\.txt$/i.test(x.name) ? file.text() : OV.view && OV.view.pdfText ? OV.view.pdfText(file, 12) : ''; }).then(function (t) { t = Array.isArray(t) ? t.join('\n') : String(t || ''); if (t.trim()) acc.push({ name: x.name, date: x.date, text: t.slice(0, 30000) }); return acc; }, function () { return acc; }); }); }, Promise.resolve([])).then(function (got) {
        var ff = ffNotesText(), ffName = (state.factFind && state.factFind.file) || 'the linked Fact Find', ffDate = state.factFind && state.factFind.facts && state.factFind.facts.header && state.factFind.facts.header.date || '';
        if (ff) got.push({ name: ffName, date: ffDate, text: ff });
        return { text: got.map(function (g) { return '=== ' + g.name + (g.date ? ' (' + g.date + ')' : '') + ' ===\n' + g.text; }).join('\n\n'), files: got.map(function (g) { return { name: g.name, date: g.date }; }) };
      });
    };
    /* every page (the acceptance page of a BrightRock signed copy sits past page 20; WR Skills Fixes 1's retest 18/12 13:15), page by page */
    var text = function (name) { return open(name).then(function (file) { if (!file || !/\.pdf$/i.test(file.name || name) || !OV.view) return ''; return OV.view.pdfPages ? OV.view.pdfPages(file, 200) : OV.view.pdfText ? OV.view.pdfText(file, 200) : ''; }).then(function (t) { return Array.isArray(t) ? t : String(t || ''); }); };
    var raw = function (name) { return open(name).then(function (file) { if (!file || typeof file.arrayBuffer !== 'function') return ''; return file.arrayBuffer().then(function (b) { return new TextDecoder('latin1').decode(new Uint8Array(b)); }); }); };          // the digital signature field's signing time (a fallback)
    return D.fillSigned(state, { text: text, raw: raw, keyed: keyed, notes: notes }).then(function (r) {
      r.dates.forEach(function (q) { log.push({ msg: (q.number ? q.number + ': ' : '') + 'signed on ' + q.signedDate + ' (read from the signed copy ' + q.signedDateSrc.file + ').', warn: false }); });
      r.drafts.forEach(function (q) { var f = D.reasonField(q), sr = q[f + 'Src'] || {}; log.push({ msg: (q.number ? q.number + ': ' : '') + (f === 'reason' ? 'Reason for the change' : 'Why this quote') + ' drafted from ' + (sr.file || 'the client\u2019s notes') + ': amber until you tick it or edit it.', warn: true }); });
      if (r.dates.length || r.drafts.length) check.settleAll(state);
    }, function () { /* never stops a Load */ });
  }
  function readFactNotes() {
    var txt = D.factNotesText(state), key = aiKey();
    if (!txt || !aiOn() || !key.apiKey || notesBusy || txt === notesSig || state.newer) return Promise.resolve();
    if (!state.blocks.other.items.some(function (it) { return !String(it.company || '').trim() || !String(it.product || '').trim() || !calc.isNum(it.premium); })) return Promise.resolve();
    notesBusy = true; notesSig = txt; progStart('other'); progStep('other', 20, 'Reading the Fact Find\u2019s notes\u2026');
    var ended = false;                                                                                     // whatever goes wrong (a refusal, no network, even a throw before the call starts) the bar ends and the next fill may try again
    function fail(e) {
      if (ended) return; ended = true; notesSig = ''; var why = e && e.message ? e.message : 'an error';
      lastLog.push({ msg: 'The Fact Find\u2019s notes could not be read: ' + why, warn: true }); progEnd('other', 'error', 'Could not read the notes: ' + why);
    }
    return Promise.resolve().then(function () { return D.readWithClaude({ apiKey: key.apiKey, model: key.model, block: 'ffnotes', text: txt }); }).then(function (r) {
      var filled = D.isEmptyRead('ffnotes', r.data) ? [] : D.applyNotesRead(state, r.data);
      lastLog.push({ msg: 'The Fact Find\u2019s notes: ' + (filled.length ? 'company, product or premium filled for ' + filled.join(', ') + '.' : 'they do not name a company, product or premium that is still missing.'), warn: false });
      ended = true; progEnd('other', 'done', filled.length ? 'Notes read: company / product filled' : 'Notes read: nothing new');
      if (filled.length) { touch(); redraw(); }
    }).catch(fail).then(function () { notesBusy = false; refreshChrome(); });
  }

  /* A BrightRock e-mail found in the client's folder (or forced into a block): its text is read after the quotes, and the death-related income portion it states goes into the quote it names (round 4, 23 November).
     A text e-mail (.eml, .msg, .txt) that does not mention the CP number of a quote that is loaded is left alone and not sent anywhere. */
  /* Studio 3.2 (item 2): an OLD overview (Excel or PDF) or an old Fact Find PDF, read only, only while a debt's monthly instalment or a death-related income portion is missing on any policy or quote (Studio 3.4); it is never changed. */
  function oldMissingAny() {
    var miss = function (l, keys) { return keys.some(function (k) { var p = k.split('.'), c = l[p[0]], v = c && typeof c === 'object' ? c[p[1]] : null, via = l.via && l.via[k]; return v === null || v === undefined || v === '' || v === 'Not found' || v === calc.NO_INFO || D.zeroMissing(l, k);          /* Studio 3.5: a figure already taken from the newest old document is not missing: older documents are not read */ }); };
    var need = function (x) { return calc.activeLines(x).some(function (l) { return ((l.type === 'debt' || l.type === 'death') && miss(l, ['life.monthly'])) || (l.type === 'debt' && l.debt && !String(l.bank || '').trim()); });          /* Studio 3.5.4 (items 4, 5) */ };          /* Studio 3.4 (fault 1): every owner (a current policy, a servicing quote, an FNA, a new quote) and every missing figure */
    var any = calc.active(state.blocks.policies.items).some(function (it) { return /bright/i.test(it.insurer || '') && need(it); });
    schema.QUOTE_KINDS.forEach(function (k) { calc.quotes(state, schema.blockOfQuote[k]).forEach(function (q) { if (need(q)) any = true; }); });
    return any;
  }
  function inflateRaw(u8) { return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(); }
  /* Studio 3.10.7 (Paul 09:54 and 09:57): an FNA that does not balance after it is read is checked by the ONE fixed rule (check.findBalanceMistake): its debts against the Fact Find, its income portions against its OWN text layer
     (read on this computer); only then is a line named. Resolves a message or ''. */
  /* Studio 3.10.11 (item 11): every child line of a quote is checked against the quote's own text (each child's figures by name); same figures for two children is a check */
  function childrenAfterRead(q, file) {
    var deathGap = !!q && q.kind && calc.activeLines(q).some(function (l) { return l.type === 'death' && l.life && typeof l.life === 'object' && (l.life.monthly == null || l.life.monthly === 'Not found'); });          /* Studio 3.10.32 (item 8) */
    if (!q || !(deathGap || calc.activeLines(q).some(function (l) { return l.type === 'child'; }))) return Promise.resolve('');
    var pdf = /\.pdf$/i.test(file && file.name || '') && OV.view, textP = pdf && OV.view.pdfLines ? Promise.resolve().then(function () { return OV.view.pdfLines(file, 30); }).catch(function () { return ''; }) : pdf && OV.view.pdfText ? Promise.resolve().then(function () { return OV.view.pdfText(file, 30); }).catch(function () { return ''; }) : Promise.resolve('');          /* the page's own text layer, cells joined by " | " (the shape childFigsFromText reads) */
    return textP.then(function (t) { t = Array.isArray(t) ? t.join('\n') : t; var nfix = D.fixChildren(q, String(t || ''), state), ndm = D.deathMonthly(q, String(t || '')); D.fixHousehold(q, String(t || '')); check.settleAll(state); return nfix ? nfix + (nfix === 1 ? ' child line was' : ' child lines were') + ' corrected from the quote\u2019s own text (named in Checks).' : ''; });
  }
  function balanceAfterRead(q, file) {
    if (!q || !(calc.balanceApplies(q) || calc.lineQuoteCheck(q))) return Promise.resolve('');
    var b = calc.incomeBalance(q); if (calc.balanceApplies(q) && (!b || b.ok)) return Promise.resolve('');
    var textP = /\.pdf$/i.test(file && file.name || '') && OV.view && OV.view.pdfText ? Promise.resolve().then(function () { return OV.view.pdfText(file, 12); }).catch(function () { return ''; }) : Promise.resolve('');
    return textP.then(function (t) {
      var r = check.findBalanceMistake(state, q, String(t || '')); check.settleAll(state);
      var fx = calc.activeLines(q).filter(function (l) { return l.fixed; }).length;
      if (calc.lineQuoteCheck(q)) return fx ? fx + (fx === 1 ? ' figure was' : ' figures were') + ' corrected from the Fact Find or the quote (named in Checks).' : (calc.unprintedOf(q, q.printCheck).length ? calc.unprintedOf(q, q.printCheck).length + ' income portion(s) not printed on the quote (named in Checks).' : '');
      return r && r.ok ? (fx ? 'It did not balance; ' + fx + (fx === 1 ? ' figure was' : ' figures were') + ' corrected (named in Checks) and it balances now.' : '') : 'It does not balance: ' + (r ? r.sentence : '');
    });
  }
  function intakeOld(file, o, cls) {
    var isFF = /fact ?find/i.test(file.name), missing = oldMissingAny();
    if (isFF && !missing) return Promise.resolve({ skip: true });          /* Studio 3.10.7: the newest classic OVERVIEW is always read (its extras and differences, any insurer: the BrightRock-only gate skipped Liberty clients); an old Fact Find only for a missing figure */
    var key = aiKey(), read = aiOn() && !!key.apiKey, xl = /\.xlsx$/i.test(file.name), pdf = /\.pdf$/i.test(file.name), what = isFF ? 'the newest old Fact Find' : 'the newest overview';
    if (/\.xls$/i.test(file.name)) return Promise.resolve({ msg: file.name + ': an old overview saved as .xls cannot be read here (save it as .xlsx or PDF); it was not read.', warn: true });
    var before = D.deathMissing(state);
    /* Studio 3.10.2 (Paul 08/12 12:37, item 1): the classic overview is read ON THIS COMPUTER from its text first (the PDF's text layer, the .xlsx's cells); the model reads it only when it has no text this page can use */
    var textP = xl ? file.arrayBuffer().then(function (b) { return D.xlsxText(new Uint8Array(b), inflateRaw); }) : (pdf && OV.view && OV.view.pdfLines ? Promise.resolve().then(function () { return OV.view.pdfLines(file, 60); }) : Promise.resolve(''));
    var done = function (data, how) {
      var r = D.applyOldFigures(state, data, file.name, (cls && cls.date) || ''); check.settleAll(state); D.logDoc(state, file.name, 'oldfig', 'read'); if (!isFF) oldReads.push({ data: data, name: file.name, date: (cls && cls.date) || '' });          // Studio 3.10.37 (5): kept for the quotes read after it
      var nfx = !isFF && data && D.recordNums(state, 'classic', data, file.name, r.date) ? D.numberFix(state) : [];          /* Studio 3.10.30 (item 4): the policy number safeguard */
      var more = D.oldReport(state, before, data, file.name).map(function (m) { return { msg: m, warn: !/ filled from /.test(m) }; });
      if (nfx.length) more.push({ msg: 'Policy number corrected (the Astute report and the classic overview agree): ' + nfx.map(function (it) { return it.numFixed.old + ' to ' + it.numFixed.new; }).join(', ') + '.', warn: true });
      return { msg: file.name + ': ' + what + ' (' + how + '): ' + (r.filled.length ? r.filled.length + (r.filled.length === 1 ? ' missing figure' : ' missing figures') + ' filled from it (named in Checks); amber until you tick it.' : 'it gives no missing figure.'), warn: !!r.filled.length, more: more };
    };
    return textP.catch(function () { return ''; }).then(function (t) {
      var local = String(t || '').trim() ? D.classicBlocks(t) : null;
      if (local && !isFF) local.investments = D.classicReturns(t, state);          // Studio 3.10.25 (item 2): the rate of return column, read on this computer for the investments on file
      if (local && !D.isEmptyRead('oldfig', local)) return done(local, 'read on this computer from its text');
      var why = !String(t || '').trim() ? 'it has no text this page can read (a scan or picture)' : 'its text has no block with a figure this page could match';
      if (!missing && !read) return { skip: true };          /* Studio 3.10.7: the newest overview is always read; with no key and nothing missing it is simply left */
      if (!read) return { msg: file.name + ': ' + what + ': ' + why + '; reading it whole needs your Anthropic key, so it was not read.', warn: true, more: before.map(function (x) { return { msg: D.ownerName(x.ow.o) + ': its death-related income portion stays missing: ' + file.name + ' ' + why + '.', warn: true }; }) };
      var call = xl ? D.readWithClaude({ apiKey: key.apiKey, model: key.model, block: 'oldfig', text: t, textLabel: 'THE OLD OVERVIEW (a spreadsheet, row by row)' })
        : toBase64(file).then(function (b64) { return D.readWithClaude({ apiKey: key.apiKey, model: key.model, mediaType: file.type || 'application/pdf', base64: b64, block: 'oldfig' }); });
      return Promise.resolve(call).then(function (r) { return r.data; }).catch(function () { return null; }).then(function (data) {
        if (!data || D.isEmptyRead('oldfig', data)) return { msg: file.name + ': ' + what + ', read by the model; it gives no missing figure.', warn: false, more: before.map(function (x) { return { msg: D.ownerName(x.ow.o) + ': ' + file.name + ' gave no death-related income portion for it.', warn: true }; }) };
        return done(data, 'read by the model: ' + why);
      });
    });
  }
  function intakeEmail(file, o, cls) {
    var key = aiKey(), read = aiOn() && !!key.apiKey, bq = D.brightQuotes(state), isText = /\.(eml|msg|txt|html?)$/i.test(file.name), failure = '';
    var nbs = bq.map(function (q) { return schema.blockOfQuote[q.kind]; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
    var textP = isText ? (/\.msg$/i.test(file.name) ? file.arrayBuffer().then(function (b) { return D.msgText(new Uint8Array(b)); }) : file.text().then(D.emailText)) : Promise.resolve(null);
    var budgetSaid = '';
    return textP.then(function (t) {
      /* Studio 3.10.43 (7): any e-mail: the client's budget stated in it, read on this computer; the newest dated source wins (said once in the Load notes) */
      var bv = isText ? D.budgetIn(t) : null; if (calc.isNum(bv) && D.applyBudget(state, { budget: bv }, file.name, D.emailDate(file.name, t) || cls.date, 'email')) budgetSaid = '; the client\u2019s premium budget R' + bv + ' p.m. is taken from it (the newest budget)';
      if (!bq.length) return { msg: file.name + ': ' + (budgetSaid ? 'an e-mail' + budgetSaid + '.' : 'a BrightRock email, but no BrightRock quote is loaded yet, so it was not read.'), warn: !budgetSaid && !!o.block };
      if (isText && !o.block) {                                                                                // found by the listing: only an e-mail that names the CP number of a quote that is here
        var nums = bq.map(function (q) { return String(q.number || '').replace(/\D/g, ''); }).filter(Boolean);
        if (!nums.some(function (n) { return new RegExp('(^|\\D)' + n + '(\\D|$)').test(t || ''); })) return budgetSaid ? { msg: file.name + ': an e-mail' + budgetSaid + '.' } : { skip: true };
      }
      nbs.forEach(function (nb) { progStart(nb); progStep(nb, 15, 'Reading the BrightRock email…'); });
      var end = function (how, text) { nbs.forEach(function (nb) { progEnd(nb, how, text); }); };
      var lines = isText ? D.brEmailLines(t) : [];          /* Studio 3.10.22 (A): BrightRock's per-CP lines are read on this computer first (no key, nothing sent); each goes into the quote it names only */
      if (lines.length) {
        var bl = D.applyBrEmailLines(state, lines, file.name, { date: D.emailDate(file.name, t) || cls.date });
        bl.filled.forEach(function (x) { check.autoMatch(state, x); }); D.logDoc(state, file.name, 'bremail', 'read');
        end('done', bl.filled.length ? 'Email read: income portion filled' : 'Email read: nothing new');
        return { msg: file.name + ': read on this computer (' + lines.length + (lines.length === 1 ? ' quote line' : ' quote lines') + '): ' + (bl.set.length ? 'each line went into its own quote (' + bl.set.map(check.qTitle).join(', ') + ')' + (bl.filled.length ? '; the death-related income portion was filled into ' + bl.filled.map(check.qTitle).join(', ') : '; the quotes have their death-related income portion already') : 'it names no quote that is loaded') + '.', warn: !bl.set.length, filled: bl.filled.length };
      }
      if (!read) { end('recorded'); D.logDoc(state, file.name, 'bremail', 'name'); return { msg: file.name + ': a BrightRock email, recorded, not read (reading needs your Anthropic key).', warn: true }; }
      var call = isText ? D.readWithClaude({ apiKey: key.apiKey, model: key.model, block: 'bremail', text: t, textLabel: 'THE E-MAIL' })
        : toBase64(file).then(function (b64) { return D.readWithClaude({ apiKey: key.apiKey, model: key.model, mediaType: file.type || 'application/pdf', base64: b64, block: 'bremail' }); });
      return Promise.resolve(call).then(function (r) { return r.data; }).catch(function (e) { failure = e && e.message ? e.message : 'It could not be read.'; return null; }).then(function (data) {
        if (data && D.isEmptyRead('bremail', data)) { D.applyBudget(state, data, file.name, cls.date, 'email'); failure = 'it gives no death-related income portion for a quote' + (budgetSaid ? budgetSaid : '') + '.'; data = null; }
        var r = put(file, 'bremail', cls, data, o);
        if (failure) { r.msg = file.name + ': ' + failure; r.warn = true; }
        end(failure ? 'error' : 'done', failure ? 'Email: ' + failure : (r.filled ? 'Email read: income portion filled' : 'Email read: nothing new'));
        return r;
      });
    });
  }
  /* "Paste BrightRock email" on a quote: the text pasted in is read for the CP numbers it names, and the death-related income portion goes into the death-related line (the quote it was pasted into takes an unnumbered figure). */
  var breText = {};
  function readPastedEmail(qid) {
    var q = store.findQuote(state, qid), txt = String(breText[qid] || '').trim();
    function say(t, bad) { var m = document.querySelector('[data-bre-msg="' + qid + '"]'); if (m) { m.textContent = t; m.className = 'breMsg' + (bad ? ' bad' : ''); } }
    if (!q) return Promise.resolve();
    if (!txt) { say('Paste the email first.', true); return Promise.resolve(); }
    var lines = D.brEmailLines(D.emailText(txt)).filter(function (e) { return String(e.number) === String(q.number || '').replace(/\D/g, ''); });          /* Studio 3.10.22 (A): this quote's own line, read on this computer; never another CP's figure */
    if (lines.length) {
      var la = D.applyBrEmailLines(state, lines, 'pasted email', {}); la.filled.forEach(function (x) { check.autoMatch(state, x); }); check.settleAll(state); D.logDoc(state, 'pasted BrightRock email', 'bremail', 'read');
      lastLog.push({ msg: 'The pasted BrightRock email (read on this computer): ' + (la.filled.length ? 'the death-related income portion was filled into ' + la.filled.map(check.qTitle).join(', ') + '.' : 'nothing new: the quote has the figure already.'), warn: !la.filled.length });
      touch(); redraw(); say(la.filled.length ? 'Filled into the death-related line (read on this computer).' : 'Nothing new: the quote has the figure already.', !la.filled.length); return Promise.resolve();
    }
    var key = aiKey();
    if (!aiOn() || !key.apiKey) { toastLink('Reading the email needs your Anthropic key.', 'Add the key in Settings', openSettings, 20000); say('Reading needs your key (More → Settings).', true); return Promise.resolve(); }
    var nb = schema.blockOfQuote[q.kind]; progStart(nb); progStep(nb, 30, 'Reading the BrightRock email…'); say('Reading…');
    return Promise.resolve().then(function () { return D.readWithClaude({ apiKey: key.apiKey, model: key.model, block: 'bremail', text: D.emailText(txt), textLabel: 'THE E-MAIL' }); }).then(function (r) {
      if (D.isEmptyRead('bremail', r.data)) { progEnd(nb, 'done', 'Email read: no income portion in it'); say('The email gives no death-related income portion.', true); return; }
      var a = D.applyBrEmail(state, r.data, 'pasted email', { quote: q });
      a.filled.forEach(function (x) { check.autoMatch(state, x); }); check.settleAll(state); D.logDoc(state, 'pasted BrightRock email', 'bremail', 'read');
      lastLog.push({ msg: 'The pasted BrightRock email: ' + (a.filled.length ? 'the death-related income portion was filled into ' + a.filled.map(check.qTitle).join(', ') + '.' : 'nothing new' + (a.unmatched.length ? '; it names ' + a.unmatched.join(', ') + ', which is not a quote that is loaded' : '') + '.'), warn: !a.filled.length });
      touch(); redraw(); progEnd(nb, 'done', a.filled.length ? 'Email read: income portion filled' : 'Email read: nothing new');
      say(a.filled.length ? 'Filled into the death-related line' + (a.filled.length > 1 ? ' of ' + a.filled.length + ' quotes' : '') + '.' : (a.unmatched.length ? 'The email names ' + a.unmatched.join(', ') + ', which is not a quote that is loaded here.' : 'Nothing new: the quote has the figure already.'), !a.filled.length);
    }).catch(function (e) { progEnd(nb, 'error', 'Could not read the email: ' + (e && e.message || 'an error')); say('Could not read it: ' + (e && e.message || 'an error'), true); });
  }
  function breBox(q) {
    if (state.newer || q.kind === 'comparative' || !/bright/i.test(q.insurer || '')) return '';
    return '<details class="bre"><summary>Paste BrightRock email</summary><p class="sub">Paste the email BrightRock sent about this quote (the death-related income portion is often only there). It is read for CP ' + esc(q.number || '') + ', and the figure goes into the death-related line.</p>' +
      (q.brEmail && q.brEmail.line ? '<p class="sub brefrom" data-bre-from="' + q.id + '">From ' + esc(q.brEmail.file || 'the BrightRock email') + (q.brEmail.date ? ' (' + esc(D.dm(q.brEmail.date)) + ')' : '') + ': this quote\u2019s own line.</p>' : '') +
      '<textarea rows="6" placeholder="Paste the BrightRock email here…" data-bre-text="' + q.id + '">' + esc(breText[q.id] || (q.brEmail && q.brEmail.line) || '') + '</textarea><div class="fbtns"><button type="button" class="btn small" data-bre-read="' + q.id + '">Read it</button> <span class="breMsg" data-bre-msg="' + q.id + '"></span></div></details>';
  }
  /* The underwriters' e-mail (round 1.3, contract revision o): a saved e-mail (.eml, .msg, .txt, a PDF of it) or pasted text is read for the ONE reason for the loadings, which goes into the counter offer's terms.reason with the e-mail's subject, sender and date,
     amber until Terms checked. An e-mail that names only other quotes fills nothing; a reason typed or checked is never replaced. */
  function uwSay(qid, t, bad) { uwMsg[qid] = { t: t, bad: !!bad }; var m = document.querySelector('[data-uw-msg="' + qid + '"]'); if (m) { m.textContent = t; m.className = 'breMsg' + (bad ? ' bad' : ''); } }
  function readUwEmail(qid, file) {
    var q = store.findQuote(state, qid), txt = String(uwText[qid] || '').trim();
    if (!q || !(q.counterOf || calc.declined(q))) return Promise.resolve();
    if (!file && !txt) { uwSay(qid, 'Paste the e-mail first, or choose its file.', true); return Promise.resolve(); }
    var key = aiKey(); keepOpen['mail|' + qid] = true;
    var nb = schema.blockOfQuote[q.kind], label = file ? file.name : 'pasted e-mail', isText = !file || /\.(eml|msg|txt|html?)$/i.test(file.name);
    progStart(nb); progStep(nb, 30, 'Reading the underwriter’s e-mail…'); uwSay(qid, 'Reading…');
    var textP = !file ? Promise.resolve({ t: D.emailText(txt), raw: txt }) : !isText ? Promise.resolve(null) : /\.msg$/i.test(file.name) ? file.arrayBuffer().then(function (b) { var m = D.msgText(new Uint8Array(b)); return { t: m, raw: m }; }) : file.text().then(function (raw) { return { t: D.emailText(raw), raw: raw }; });
    return textP.then(function (x) {
      if (x) {                                                                                                  // round 1.4 (Paul): an e-mail as text is read from the exact wording of a real BrightRock reply, on this computer: nothing is sent and no key is needed
        var local = D.uwReasonLocal(x.t, x.raw);
        if (local) return { data: local, local: true, text: x.raw || x.t };
        var e1 = new Error('No “Our decision is based on the information we received” paragraph was found in it, so no reason was filled in (an older reply may give none).'); e1.soft = true; throw e1;
      }
      if (!aiOn() || !key.apiKey) { toastLink('Reading a PDF or a picture of the e-mail needs your Anthropic key.', 'Add the key in Settings', openSettings, 20000); var e0 = new Error('Reading a PDF or a picture of the e-mail needs your Anthropic key (More → Settings).'); e0.soft = true; throw e0; }
      return toBase64(file).then(function (b64) { return D.readWithClaude({ apiKey: key.apiKey, model: key.model, mediaType: file.type || 'application/pdf', base64: b64, block: 'uwemail' }); }).then(function (r) { return { data: r.data, local: false }; });
    }).then(function (r) {
      if (D.isEmptyRead('uwemail', r.data)) { progEnd(nb, 'done', 'E-mail read: no reason in it'); uwSay(qid, q.counterOf ? 'The e-mail gives no reason for the loadings.' : 'The e-mail gives no reason for the decline.', true); return; }
      var a = D.applyUwEmail(state, r.data, label, { quote: q, local: r.local, text: r.text }); if (a.set || a.kept) D.logDoc(state, label, 'uwemail', 'read');          // an e-mail that is not about this quote is not recorded against this client
      var nums = a.mismatch ? a.mismatch.map(function (x) { return 'CP ' + x; }).join(', ') : '';
      var msg = a.set ? 'The reason was filled in from the e-mail' + (r.local ? ' (read on this computer: nothing was sent anywhere)' : '') + (a.confirmed ? ': the insurer\u2019s own e-mail, so it is confirmed and shown on the PDF and in the Presentation.' : ': amber until you tick ' + (q.counterOf ? 'Terms checked' : 'Reason checked') + ' (the sender is not an insurer).') : a.kept ? 'The reason was typed or checked already: kept.' : a.mismatch ? 'The e-mail names ' + nums + ', not this quote (CP ' + (q.number || 'no number yet') + '): nothing was filled in.' : 'Nothing was filled in.';
      lastLog.push({ msg: label + ': ' + msg, warn: !a.set }); uwSay(qid, msg, !a.set);
      if (a.set) { check.settleAll(state); touch(); }
      redraw(); progEnd(nb, 'done', a.set ? 'E-mail read: reason filled' : 'E-mail read: nothing filled');
    }).catch(function (e) { var m = e && e.message || 'an error'; progEnd(nb, e && e.soft ? 'done' : 'error', e && e.soft ? 'E-mail: no reason found' : 'Could not read the e-mail: ' + m); uwSay(qid, e && e.soft ? m : 'Could not read it: ' + m, true); });
  }
  /* Documents, one after the other (each may be read by Claude, which takes a moment): QUOTES FIRST, then the pay-out guides (a guide needs its quote), then the ones the adviser had to sort. */
  function ingest(files, o) {
    o = Object.assign({}, o || {}); files = uniqueFiles([].slice.call(files)); unmatchedGuides = {}; o.guides = {};
    var gen = loadGen, live = function (v) { return ticketGone(gen) ? never() : v; };          /* Studio 3.10.36 (A1): this Load's ticket; every step stops dead once the client changed */
    var unknown = [], count = 0, warns = 0, log = [], same = 0, rer = rereadSet(), rerN = 0, nfEarly = 0; lastLog = log;
    (o.notes || []).forEach(function (n) { log.push(n); });                                                 // what the policy folders said about the Fact Find (round 1.5): kept with the last load's messages
    if (o.counted) delete o.counted; else beginSearch(o.block ? [navBlockOf(o.block)].filter(Boolean) : null, o.block ? 'Waiting for the document' : 'Waiting for the documents');          // a load that started with the folder search has counted already
    var ended = false, finish = function () { if (ended) return; ended = true; return endSearch(); };
    /* Studio 3.10.46 (1, the Fix Skills chat: a ticked servicing quote and its guide were missing after a Load, with no message): every ticked file is accounted for. A file the page stopped on is named in the
       load messages and in Checks (guard.notread) and the Load goes on with the next file; at the end any ticked file that left no trace (no message, not recorded) is named the same way. */
    var docs0 = (state.documents || []).length, named = {}, handled = {};
    function notRead(f, why) { var nm = String((f && f.name) || ''); if (!nm || named[nm]) return; named[nm] = true; var fx = state.guardFix = Array.isArray(state.guardFix) ? state.guardFix : []; if (!fx.some(function (x) { return x.kind === 'notread' && x.file === nm; })) fx.push({ kind: 'notread', file: nm, block: null, id: null, who: '', text: nm + ': ticked in the Load list but not loaded (' + why + '). Load again; if it stays, tell Chat 7 this line.' }); }
    function sweep() {
      var seen = {}; (state.documents || []).slice(docs0).forEach(function (d) { if (d && d.file) seen[d.file] = true; });
      var said = log.map(function (m) { return String((m && m.msg) || ''); }).join('\n');
      files.forEach(function (f) { var nm = String(f.name || ''); if (!nm || handled[nm] || seen[nm] || named[nm] || said.indexOf(nm) >= 0 || unknown.indexOf(f) >= 0 || isOld(f)) return; notRead(f, 'no step of the Load read it or said why'); log.push({ msg: nm + ': ticked, but not loaded: no step of the Load read it or said why. It is named in Checks.', warn: true }); });
    }
    var isGuide = function (f) { var c = D.classify(f.name); return o.block === 'cmp' || !!(c && c.block === 'cmp'); };          /* Studio 3.10.12 (item 2, the real cause): a file NAMED as a pay-out guide ("BR CMPO - <CP>") is a guide in EVERY load, also a load of one block or a file of a policy folder: read after the quotes, attached to its quote, never read as a quote */
    var isEmail = function (f) { if (f.wrBlock) return false; var c = D.classify(f.name, dirOf(f, o)); return o.block === 'bremail' || (!o.block && c && c.block === 'bremail'); };
    var astuteOf = function (f) { return D.classify(f.name, dirOf(f, o) || (f.rel || []).join(' \\ ')); };
    var isAstute = function (f) { if (f.wrBlock) return false; var c = astuteOf(f); return o.block === 'astute' || (!o.block && c && c.block === 'astute'); };
    var isOld = function (f) { if (f.wrBlock) return false; var c = D.classify(f.name, dirOf(f, o) || (f.rel || []).join(' \\ ')); return o.block === 'oldfig' || (!o.block && c && c.block === 'oldfig'); };          // Studio 3.2 (item 2): old overviews and old Fact Finds are read LAST, only for a figure still missing          // Astute is the FALLBACK: it is read after the schedules and statements, the newest report last (round 1.1)
    function one(f, oo) {
      if (ticketGone(gen)) return never();
      var num = (D.classify(f.name) || {}).number;
      if (oo.block === 'cmp' || (!oo.block && isGuide(f))) { if (num && o.guides[num]) { count++; return Promise.resolve(); } }          // its quote has read it already
      var c0 = D.classify(f.name, dirOf(f, oo)), q0 = c0 && D.QUOTE_OF[c0.block] && c0.number ? D.quoteIn(state, c0.block, c0.number) : null, was = !!rer[f.name] || !!(q0 && D.staleQuote(q0, state));          /* Studio 3.9.2: read by an older reader */
      var run; try { run = intakeOne(f, oo); } catch (e) { run = Promise.reject(e); }
      return run.then(null, function (e) { if (ticketGone(gen)) return never(); var why = 'the page stopped on it: ' + ((e && e.message) || 'an error'); var cb = D.classify(f.name, dirOf(f, oo)), nbx = navBlockOf(oo.block || f.wrBlock || (cb && cb.block)); if (nbx && prog[nbx] && prog[nbx].busy) progEnd(nbx, 'error', 'Could not load: ' + f.name + ': ' + ((e && e.message) || 'an error'));          /* its bar ends too */ return { msg: f.name + ': ticked, but it could not be loaded (' + why + '). The other documents were loaded.', warn: true, failed: why }; }).then(function (r) { handled[f.name] = true; if (r.failed) notRead(f, r.failed); if (r.unknown) { unknown.push(f); return; } if (r.skip) return; (r.more || []).forEach(function (m) { log.push(m); }); if (was && !/not read again/.test(r.msg || '')) rerN++; if (r.dupe) same++; else count++; if (r.warn) warns++; log.push({ msg: r.msg, warn: !!r.warn }); });
    }
    function chain(list, mk) { return list.reduce(function (p, f) { return p.then(function () { return one(f, mk(f)); }); }, Promise.resolve()); }
    var isPayback = function (f) { if (f.wrBlock) return false; var c = D.classify(f.name, dirOf(f, o)); return o.block === 'payback' || (!o.block && c && c.block === 'payback'); };          /* Studio 3.10.10: a PayBack statement is read after the schedules it belongs to */
    return chain(files.filter(function (f) { return !isGuide(f) && !isEmail(f) && !isAstute(f) && !isOld(f) && !isPayback(f); }), function () { return o; })
      .then(function () { return chain(files.filter(isGuide), function () { return o; }); })
      .then(function () { return chain(files.filter(isPayback), function () { return o; }); })
      .then(function () { return chain(files.filter(isEmail), function () { return o; }); })
      .then(function () { if (rerN) log.unshift({ msg: 'Re-read with ' + D.READER + ': ' + rerN + (rerN === 1 ? ' document' : ' documents') + ' read before ' + (rerN === 1 ? 'was' : 'were') + ' read again with the current reader (every Load reads everything again); what you ticked or typed is kept.', warn: false }); rereadAll = false; })
      .then(function () {                                                                                // only the NEWEST Astute report is read: an older one would fill boxes the newer one then could not change
        var as = files.filter(isAstute).map(function (f, i) { return { f: f, i: i, k: dkey((astuteOf(f) || {}).date) }; }).sort(function (a, b) { return a.k - b.k || a.i - b.i; }).map(function (x) { return x.f; });
        as.slice(0, -1).forEach(function (f) { log.push({ msg: 'Astute report ' + f.name + ' was not read: a newer Astute report (' + as[as.length - 1].name + ') was read instead.', warn: false }); });
        return (as.length ? astuteSummaries(o, log) : Promise.resolve()).then(function () { return chain(as.slice(-1), function () { return o; }); });          /* Studio 3.10.65: the summaries first */
      })
      .then(function () { nfEarly = o.folders ? D.folderNumbers(state, o.folders) : 0; })          /* Studio 3.10.27 (WR Skills Fixes 1): the folder numbers are set BEFORE the classic overview is read, so its rows match (also an item saved before 3.10.25) */
      .then(function () {                                                                                // Studio 3.2: the old overviews and Fact Finds, newest first, only while a figure is still missing
        /* Studio 3.5 (Paul 14:47): ONLY the client's NEWEST overview is read for a missing figure ("the latest overview, and that is it"); older overviews and old Fact Finds are never read for figures */
        var pk = D.pickOldSources(files.filter(isOld).map(function (f) { var dir = dirOf(f, o) || (f.rel || []).join(' \\ '); return { name: f.name, dir: dir, date: (D.classify(f.name, dir) || {}).date, item: f }; }), reviewStartKey());
        pk.skipped.forEach(function (x) { log.push({ msg: x.name + ': not read for figures: ' + x.why + '.', warn: false }); });
        var noOv = !pk.overview && !o.block && !o.oneFile;
        /* Studio 3.10.25 (item 4, WR Skills Fixes 1): then, while a current policy still misses a figure of its time (a debt's instalment or bank, the death-related income portion), the next OLDER classic overview, newest first */
        var back = function (i) { if (i >= pk.older.length || !D.policyGaps(state).length) return Promise.resolve(); log.push({ msg: pk.older[i].name + ': an older classic overview, read because a current policy still misses a figure of its time.', warn: false }); return chain([pk.older[i].item], function () { return Object.assign({}, o, { block: 'oldfig' }); }).then(function () { return back(i + 1); }); };
        return chain([pk.overview, pk.factFind].filter(Boolean).map(function (x) { return x.item; }), function () { return Object.assign({}, o, { block: 'oldfig' }); }).then(function () { return back(0); }).then(function () {
          if (noOv) D.deathMissing(state).forEach(function (x) { log.push({ msg: D.ownerName(x.ow.o) + ': its death-related income portion stays missing: no classic overview was found or ticked in the client\u2019s 1. Overview folder.', warn: true }); });          /* Studio 3.10.2 (item 1c): never silent */
        });
      })
      .then(function () { return readCessions(o.cessions || [], log); })
      .then(function () { if (o.folders) D.recordFolderNums(state, o.folders); var fx = D.numberFix(state); if (fx.length) log.push({ msg: fx.length + (fx.length === 1 ? ' policy number was' : ' policy numbers were') + ' corrected where two sources agree (named in Checks).', warn: true }); })          /* Studio 3.10.32 (item 3): on EVERY Load, also against the policy folders' names */
      .then(function () { store.dropEmptyQuotes(state); })
      .then(function () { var allF = (o.pool || []).concat(o.accepted || [], files); var redo = D.deathMissing(state).length ? oldReads.slice() : []; redo.forEach(function (x) { var rr = D.applyOldFigures(state, x.data, x.name, x.date); if (rr && rr.filled && rr.filled.length) log.push({ msg: x.name + ': ' + rr.filled.length + (rr.filled.length === 1 ? ' missing figure' : ' missing figures') + ' of a quote read after it filled from its block of the same CP number (named in Checks); amber until you tick it.', warn: true }); }); if (redo.length) check.settleAll(state);          /* Studio 3.10.37 (5): a quote read AFTER the classic overview takes its block's death-related income portion too */ D.proposalKinds(state, allF).forEach(function (x) { log.push({ msg: ((x.quote.src && x.quote.src.file) || x.quote.number) + (x.fna ? ': a Cover Proposal of the same policy priced clearly below the FNA (' + x.fna.number + '): a servicing reduced quote, not a second FNA.' : ': its signed copy\u2019s name says reduced: a servicing reduced quote, not an FNA.'), warn: true }); }); D.signedCopies(state, allF); if (D.longPaths) D.longPaths(state, allF);          /* Studio 3.10.66 (cosmetic 1) */ var ra = D.settleAccepted(state); if (ra) log.push({ msg: ra + (ra === 1 ? ' Pending servicing quote was' : ' Pending servicing quotes were') + ' set to Not accepted: another quote on the same policy is accepted (rule 19).', warn: false }); })
      .then(function () { return fillSignedLoad((o.pool || []).concat(o.accepted || [], files), log); })          /* Studio 3.10.64 (Paul 18/12 12:03): the signed date and a drafted reason for every signed quote */          /* Studio 3.10.36 (a, b): the proposals' kinds, then the signed copies AFTER the quotes are read (on a first Load they were not there yet) */          /* Studio 3.10.32 (item 14): never an empty quote after a Load */
      .then(function () { var nd = D.policyDebtsFromFna(state); if (nd) log.push({ msg: nd + (nd === 1 ? ' debt instalment of a current policy was' : ' debt instalments of current policies were') + ' taken from this review\u2019s FNA (the schedule prints only the lump sum).', warn: true }); })
      .then(function () { var nf = D.policyDebtsFromFF(state); if (nf) log.push({ msg: nf + (nf === 1 ? ' debt line of a current policy took its' : ' debt lines of current policies took their') + ' name, bank and instalment from the Fact Find debt with the same balance and term (the schedule prints only the lump sum).', warn: true }); })          /* Studio 3.10.34 (item 6) */
      .then(function () { return cancelEnds(o.cancelling || [], log); })
      .then(function () {          /* Studio 3.10.57 (Paul 17/12 09:54): a cancellation requested, not confirmed: the policy comes back (hidden by the folder name only) and is marked 'Cancellation in progress' */
        if (!o.cancelling && !o.notLive) return;
        var back = D.cancelBack ? D.cancelBack(state) : []; back.forEach(function (it) { log.push({ msg: (calc.nameNo(it.insurer || it.provider, it.policyNo) || 'A policy') + ': shown again and counted - its cancellation is in progress, not confirmed by the insurer.', warn: true }); });
        var had = []; ['policies'].forEach(function (b) { state.blocks[b].items.forEach(function (it) { if (it && it.cancelling) had.push(it); }); });
        var cs = D.cancellingSources ? D.cancellingSources(state, o.cancelling || []) : [];
        if (o.cancelFull) had.forEach(function (it) { if (cs.indexOf(it) < 0 && back.indexOf(it) < 0 && !(it.cancelling && it.cancelling.fullBy)) delete it.cancelling; });          // no folder says so any more
        cs.forEach(function (it) { log.push({ msg: (calc.nameNo(it.insurer || it.provider, it.policyNo) || 'A policy') + ': ' + calc.cancelText(it) + ' (' + (it.cancelling.request || 'policy folder \u2018' + it.cancelling.folder + '\u2019') + '); still shown and counted until the insurer confirms it.', warn: true }); });
      })
      .then(function () { var nl = o.notLive && D.notLiveSources ? D.notLiveSources(state, o.notLive) : []; nl.forEach(function (it) { log.push({ msg: (calc.nameNo(it.insurer || it.provider, it.policyNo) || 'A policy') + ': its policy folder (' + it.folderNotLive.folder + ') is ' + it.folderNotLive.status + (it.folderNotLive.letter ? ' (cancellation letter ' + it.folderNotLive.letter + ')' : '') + ': not shown, counted or written into the Fact Find.', warn: true }); }); })          /* Studio 3.10.53 (item 1): every source, Astute-added items too */
      .then(function () { var nm = calc.oneInvestPerNumber(state); if (nm) log.push({ msg: nm + (nm === 1 ? ' investment copy was' : ' investment copies were') + ' merged (the same number read two ways).', warn: true }); })          /* Studio 3.10.34 (item 9) */
      .then(function () { var nf = (o.folders ? D.folderNumbers(state, o.folders) : 0) + nfEarly; if (nf) log.push({ msg: nf + (nf === 1 ? ' investment or fund number was' : ' investment or fund numbers were') + ' taken from its policy folder\u2019s name (Astute\u2019s account number is shown small beside it).', warn: false }); })          /* Studio 3.10.25 (item 1) */          /* Studio 3.10.5 (Paul 08/12 18:39, item 4): read on this computer, after the policies are in */
      .then(function () {          /* Studio 3.5.1 (Paul 16:19): a pay-out block saved by an older version, whose guide is in the folder, is read again by itself */
        if (!o.pool && !files.length) return null;
        var pool = (o.pool || []).concat(files), stale = calc.active(state.blocks.policies.items).concat(calc.allQuotes(state)).filter(function (x) { return ((x.cmp && calc.cmpStale(x.cmp)) || (!x.cmp && x.cmpFile)) && (calc.cmpApplies(x) || x.cmpFile) && ownGuideNo(x).some(function (n) { return !o.guides[n]; }); });
        return stale.reduce(function (pr, x) { return pr.then(function () { return autoGuide(x, Object.assign({}, o, { pool: pool })).then(function (m) { if (m) log.push({ msg: m.msg, warn: !!m.warn }); }); }); }, Promise.resolve());
      })
      .then(function () {
        if (!unknown.length) return null;
        return askBlocks(unknown).then(function (picked) {
          var first = picked.filter(function (x) { return x.block !== 'cmp'; }), last2 = picked.filter(function (x) { return x.block === 'cmp'; });
          return chain(first.map(function (x) { return x.file; }), function (f) { return Object.assign({}, o, { block: first.filter(function (x) { return x.file === f; })[0].block }); })
            .then(function () { return chain(last2.map(function (x) { return x.file; }), function () { return Object.assign({}, o, { block: 'cmp' }); }); });
        });
      }).then(function () { if (ticketGone(gen)) return never(); check.settleAll(state); return askPolicyTypes(); }).then(function () {          // Studio 3.10 (item 10): personal or business, asked before the load finishes
        if (ticketGone(gen)) return never(); sweep(); check.settleAll(state); touch(); redraw(); finish(); if (o.autoCounter && loading) { loading = 0; checkPass({ search: true }); } readFactNotes();          /* Studio 3.10.36 (B3): when the folder Load ends no block keeps its 'Searching the client folder' bar */
        if (count && aiOn() && !aiKey().apiKey) toastLink(count + (count === 1 ? ' document was' : ' documents were') + ' recorded, not read: reading needs your Anthropic key.', 'Add the key in Settings', openSettings, 20000);
        else toast((count ? count + (count === 1 ? ' document' : ' documents') + ' loaded' + (warns ? ', ' + warns + ' to look at' : '') + '.' : same ? 'Nothing new was loaded.' : 'Nothing was loaded.') + (same ? ' ' + same + (same === 1 ? ' was' : ' were') + ' already there (each quote is kept once).' : ''), 7000);
        refreshChrome();                                                                                 // the Checks panel lists what needs a look; there is no pop-up
        if (o.autoCounter) { var prev = lastLog; return autoCounters().then(function (lg) { if (lg && lg.length) lastLog = (prev || []).concat(lg); }).then(function () { if (ticketGone(gen)) return; var prev2 = lastLog; return autoReasons().then(function (lg) { if (lg && lg.length) lastLog = (prev2 || []).concat(lg); }); }); }          /* Studio 3.10.21; Studio 3.10.41: then the reasons for the loadings */
      }).then(null, function (e) { if (ticketGone(gen)) return; log.push({ msg: 'Loading stopped: ' + ((e && e.message) || 'an error') + '. Everything loaded before it is kept.', warn: true }); try { sweep(); redraw(); } catch (e2) { /* the toast still says it */ } finish(); toast('Loading stopped: ' + ((e && e.message) || 'an error') + '. The files it did not load are named in Checks.', 12000); });          /* Studio 3.10.46 (1): never silent */
  }
  /* Studio 3.10.5 (Paul 08/12 18:39, item 4): BrightRock's cession confirmation letters, read from their own text on this computer (no key, nothing sent); a letter with no text layer is named and left (its page images need the key). */
  function readCessions(list, log) {
    var seen = {};
    return (list || []).reduce(function (pr, c) {
      return pr.then(function () {
        var k = String(c.name || '').toLowerCase(); if (!c.handle || seen[k]) return null; seen[k] = 1;
        return Promise.resolve().then(function () { return c.handle.getFile(); }).then(function (file) { return OV.view && OV.view.pdfLines ? OV.view.pdfLines(file) : OV.view && OV.view.pdfText ? OV.view.pdfText(file) : ''; }).then(function (t) {
          var tx = Array.isArray(t) ? t.join('\n') : String(t || '');          /* the letter as the page's own lines of cells (the Fix Skills chat's test on the real letter) */
          if (tx.replace(/\s/g, '').length < 40) { log.push({ msg: c.name + ': a cession letter with no text in it (a scan): not read; its page images need your Anthropic key.', warn: true }); return; }
          var d = D.cessionFromText(Array.isArray(t) ? t : tx); if (!d) { log.push({ msg: c.name + ': not read as a cession letter (the words of one were not found in it).', warn: true }); return; }
          var r = D.applyCession(state, d, c.name); log.push({ msg: r.msg, warn: !!r.loose || !r.line });
        }).catch(function (e) { log.push({ msg: c.name + ': the cession letter could not be opened (' + ((e && e.message) || 'an error') + ').', warn: true }); });
      });
    }, Promise.resolve());
  }
  /* The same file seen twice (a client folder found in two places, a copy in two folders) is listed and read ONCE: the first one stays. */
  function uniqueFiles(list) {
    var seen = {};                                                                                       // round 1.5: two policy folders may both hold "Policy Schedule.pdf": a file is told apart by its folder too (a File carries wrDir and wrGroup)
    return list.filter(function (f) {
      var dir = f && f.wrDir != null ? f.wrDir : ((f && f.rel) || []).join(' \\ ');                                  // round 1.6: EVERY file is told apart by its folder (the same quote name in "2024 - Review" and "2026 - Review" is two files); the same client found in both roots has the same folders, so that case is still one file
      var k = (dir + ' \\ ' + String((f && f.name) || '')).toLowerCase().replace(/\s+/g, ' ').trim(); if (seen[k]) return false; seen[k] = 1; return true;
    });
  }
  /* The folder a file was picked in: the File itself knows (round 1.5), else the table made when the list was shown. */
  function dirOf(f, o) { return f && f.wrDir != null ? f.wrDir : (o && o.dirs && o.dirs[String(f && f.name).toLowerCase()]); }
  /* dd/mm/yyyy (or a name's date) as a number that sorts. */
  function dkey(v) { var m = /(\d{1,2})\D(\d{1,2})\D(\d{2,4})/.exec(String(v || '')); if (!m) return 0; var y = +m[3]; if (y < 100) y += 2000; return y * 10000 + (+m[2]) * 100 + (+m[1]); }
  /* Of the Follow-Up Summary Notes in the list, the NEWEST one dated after the Fact Find (the Fact Find's date); only that one is ticked (the adviser can tick others). */
  function newestFollowUp(files) {
    var ff = state.factFind && state.factFind.facts && state.factFind.facts.header && state.factFind.facts.header.date, base = dkey(ff), best = null, bk = 0;
    files.forEach(function (f) { var c = D.classify(f.name); if (!c || c.block !== 'followup') return; var k = dkey(c.date); if (k && k > base && k > bk) { best = f; bk = k; } });
    return best;
  }
  /* Of the Astute reports in the list, the NEWEST (by the date in its name) is the one that is ticked; with no dates to tell them apart every one is ticked. */
  function newestAstute(files) {
    var best = null, bk = 0, any = 0;
    files.forEach(function (f) { var c = D.classify(f.name, (f.rel || []).join(' \\ ')); if (!c || c.block !== 'astute') return; any++; var k = dkey(c.date); if (k && k > bk) { best = f; bk = k; } });
    return { best: best, any: any };
  }
  /* Which files are ticked (round 1.5). A policy folder's NEWEST schedule or statement is ticked (a tie, or a folder whose product the page cannot tell, ticks none and says so); an owner's manual never. Every other document is ticked by what its name says, as before,
     and of several schedules or statements of one policy (the same number in the name, else the same name with its dates taken out) only the newest. Returns { tick: [bool per file], tied: [[files]] }. */
  /* Studio 3.10.45 (1): a claim payment (ICB / income disability payment, a claim letter) or a list of payments, by its file name */
  function payFile(name) { var b = String(name == null ? '' : name).replace(/\.[A-Za-z0-9]{2,5}$/, ''); return calc.claimPaper(b) || calc.paymentsList(b); }
  var PAY_LABEL = 'claim payment, not a policy', NO_KIND = 'kind not known from its name';          /* Studio 3.10.47: the plain label of a file with no kind */
  function tickPlan(res, plan) {
    var F = window.FF && FF.folders, tickFu = newestFollowUp(res.files), tickAs = newestAstute(res.files), groups = res.groups || [];
    var others = res.files.filter(function (f) { return f.group == null; });
    var keyOf = function (f) { var c = D.classify(f.name, (f.rel || []).join(' \\ ')); if (!c || (c.block !== 'policies' && c.block !== 'investments' && c.block !== 'group')) return null; var nk = F && F.numKey ? F.numKey(c.number) : c.number; return c.block + ':' + (nk && nk.length >= 5 ? nk : String(f.name).toLowerCase().replace(/\.[a-z0-9]{2,5}$/, '').replace(/[^a-z]+/g, ' ').trim()); };
    var kn = F && F.keyedNewest ? F.keyedNewest(others, keyOf) : { tick: new Map(), tied: [] };
    /* The latest year folder FIRST, for every kind of quote (round 1.6; Paul, 25 November: "look in the latest year folder as the first port of call. If that's not present, then look at what is the latest review documents ... within the folders"): a file's year is the year of the
       folder it sits in ("2026 - Review", "2025"), else the year in its name; per kind of document (an FNA quote, a shortfall quote, a reduced quote, a comparative quote, a proposal, a pay-out guide, a goal report; since 1.8 a proposal's kind is its PRODUCT and a goal report's its TYPE) over the WHOLE client, only the newest year's are ticked and the
       others are listed unticked with the reason. A kind is ruled by year when one of its files sits in a year folder (comparative quotes always: since 1.5, by the folder's year or the name's); a kind with NO year folder anywhere is ruled by the DATE IN THE NAME (round 1.7, Paul's answer of 25 November: only the newest dated one is ticked, none dated = all ticked): see F.ageQuotes. */
    var QKIND = { fna: 1, shortfallQuote: 1, reduced: 1, comparative: 1, proposed: 1, cmp: 1, goals: 1, svFna: 1, svShortfall: 1, svReduced: 1, svIncrease: 1, svReduction: 1, svChange: 1 };
    var inCq = function (f) { return (f.rel || []).some(function (r) { return /comparative quotes?/.test(F.norm(r)); }); };                  // the rule is about the FOLDER too: a file under Comparative Quotes whose name says "RA quote" is a proposal by its name and a comparative quote by its place
    var kindOf = function (f) { var c = D.classify(f.name, (f.rel || []).join(' \\ ')); if (!c || c.viaReview || c.listOnly) return null; if (c.block === 'cmp') return 'cmp'; if (schema.blocksById[c.block] && schema.blocksById[c.block].servicing) return c.block; if (inCq(f)) return 'comparative'; return QKIND[c.block] ? c.block : null; };          // round 2.0: a servicing quote is ruled per policy, never by the Comparative Quotes folder it sits in          // a guide has no date of its own (it only follows its quote); a document that is a quote only because it sits in a Review folder is not a kind of its own
    var nkOf = function (f) { var c = D.classify(f.name, (f.rel || []).join(' \\ ')), n = c && c.number ? (F && F.numKey ? F.numKey(c.number) : c.number) : ''; return n && n.length >= 5 ? n : ''; };
    var entries = [];
    others.forEach(function (f) {
      var kd = F && F.dateKey ? kindOf(f) : null; if (!kd) return;
      var k = F.dateKey(f.name, f.rel), nd = F.nameDate ? F.nameDate(f.name) : k.exact;                         // nd: the date, the month or the bare year the NAME carries (0 when none)
      entries.push({ id: f, kind: kd, sub: schema.blocksById[kd] && schema.blocksById[kd].servicing ? (D.servicingFolder && D.servicingFolder((f.rel || []).join(' \\ ')) ? F.norm((f.rel || [])[0] || '') : 'loose:' + (nkOf(f) || F.norm(f.name))) : (F.quoteSub ? F.quoteSub(kd, f.name) : ''), y: k.year || (nd ? Math.floor(nd / 10000) : 0), fy: k.year, ex: nd, no: nkOf(f) });          // sub: the product of a proposal or the kind of a goal report (1.8): the newest of EACH is ticked
    });
    var older = F && F.ageQuotes ? F.ageQuotes(entries) : new Map();
    var past = earlierReviewMap(others);          // Studio 3.4 (fault 8): a quote of an earlier review (the policy's inception year, an older review folder) is never ticked or named                                            // which are not the newest of their kind, and why (folders.js: the year rule, the date rule of 1.7, a guide follows its quote)
    /* Round 2.1 (the BrightRock naming guide, "- SIGNED" at the end of a signed copy's name): a signed copy is listed, and ticked only when it is the ONLY copy of its quote: when an unsigned copy of the same quote (the same kind of document and number, else the same name without
       "signed") is in the list, the signed one is left unticked and says so. A signed copy never decides the client's decision (the adviser sets it). */
    var clsOf = new Map(); others.forEach(function (f) { clsOf.set(f, D.classify(f.name, (f.rel || []).join(' \\ '))); });
    var signedTwin = F && F.signedTwins ? F.signedTwins(others.filter(function (f) { var c = clsOf.get(f); return c && QKIND[c.block]; }).map(function (f) { var c = clsOf.get(f); return { id: f, kind: c.block, signed: !!c.signed, no: nkOf(f), base: baseOf(f.name) }; })) : new Map();          // folders.js: the rule is one pure function
    /* Round 2.2 (Paul, 25 November 18:48): Load looks only for the quotes that are NEEDED (calc.needed: the adviser's tick, else what the Fact Find asked for; nothing is known before a Fact Find is read, and then everything is looked for, as before). Any other quote it comes across is
       listed once, collapsed, as "found but not asked for", unticked: nothing is silently missed. A pay-out guide goes with its quote (the same number). */
    var quoteBlock = {}, notAsked = new Map();
    others.forEach(function (f) { var c = clsOf.get(f), nk = nkOf(f); if (c && c.block !== 'cmp' && schema.blocksById[c.block] && schema.blocksById[c.block].need && nk) quoteBlock[nk] = c.block; });
    others.forEach(function (f) {
      var c = clsOf.get(f); if (!c || c.viaReview) return;
      var blk = c.block === 'cmp' ? (quoteBlock[nkOf(f)] || null) : (schema.blocksById[c.block] && schema.blocksById[c.block].need ? c.block : null);
      if (blk && c.bare && blk === 'svIncrease') { if (calc.needed(state, 'svIncrease').on === false && calc.needed(state, 'svReduction').on === false) notAsked.set(f, blk); return; }          // a bare Serv quote lands in increase or reduction by its premium: it is asked for when either line is
      if (blk && calc.needed(state, blk).on === false) notAsked.set(f, blk);
    });
    var tick = res.files.map(function (f) {
      if (payFile(f.name)) return false;          /* Studio 3.10.45 (1): a claim payment or a list of payments is never ticked (it would ask 'What are these documents?') */
      var gc = D.classify(f.name, (f.rel || []).join(' \\ '));
      if (gc && gc.block === 'group' && !(F && F.isManual && F.isManual(f.name))) return true;          // Studio 3.7 (Paul, 04/12/2026, item 1): EVERY group-related document is read (benefit statements, fund booklets and statements, Group Risk Benefits analyses); the page decides which holds the risk figures
      if (f.group != null) { var g = groups[f.group], pr = plan && plan.live ? plan.live[f.group] : null; return !!(g && g.block && f.role !== 'manual' && g.pick && g.pick.file === f && (g.special === 'legacy' || !(pr && pr.ff === 'none')));          /* Studio 3.10.1: a Capital Legacy folder's newest plan schedule is always read (its card is not part of any total) */ }          // a policy the Fact Find does not list would be read and then refused (this page follows the Fact Find), so it is not ticked: the chip says why
      var c = D.classify(f.name, (f.rel || []).join(' \\ '));
      var base = !!(c && !c.viaReview && !c.listOnly && (c.block !== 'followup' || f === tickFu) && (c.block !== 'astute' || !tickAs.best || f === tickAs.best));          // a document that is a quote only because it sits in a Review folder (1.6) is listed as one and left for the adviser to tick: nothing says it IS a quote
      if (base && F && F.isManual && F.isManual(f.name)) return false;                                         // the owner's manual is never ticked, wherever it is found
      if (base && past.has(f)) return false;                                                                   // Studio 3.4 (fault 8): only quotes of THIS review (the latest FNA keeps its own rule)
      if (base && older.has(f)) return false;                                                                  // an older year's quote (round 1.6: every kind, the latest year folder first)
      if (base && signedTwin.get(f) === true) return false;                                                    // round 2.1: a signed copy beside its unsigned quote
      /* Studio 3.7 (Paul, 04/12/2026, item 4): a quote of THIS review is always loaded and ticked, also when the Fact Find did not ask for it (it is marked amber "not asked for in the Fact Find"); replaces round 2.2's unticked list */
      return base && (!kn.tick.has(f) || kn.tick.get(f));
    });
    { var rs = rereadSet(); res.files.forEach(function (f, i) { var lc = D.classify(f.name, (f.rel || []).join(' \\ ')); if (rs[f.name] && !(lc && lc.listOnly) && !payFile(f.name)) tick[i] = true; }); }          /* Studio 3.10.46 (2): a claim payment read by an older Load is never ticked again (every Load re-ticks what was read before, rule 24) */          /* Studio 3.10.18 (item o): a strategy summary is never ticked, also when an older Load read it */          /* Studio 3.9.2: a document read by an older reader is always ticked to be read again */
    /* Studio 3.2 (item 4): the Group benefits page is never empty when a statement exists: when no group statement is ticked, the newest found is (a statement of this year first, else the newest of any year) */
    var grp = res.files.filter(function (f) { var c = D.classify(f.name, (f.rel || []).join(' \\ ')); return c && c.block === 'group' && !(F && F.isManual && F.isManual(f.name)); });
    if (grp.length && !grp.some(function (f) { return tick[res.files.indexOf(f)]; })) { var gk = function (f) { var k = F && F.dateKey ? F.dateKey(f.name, f.rel) : null; return k ? (k.sort || 0) : 0; }; tick[res.files.indexOf(grp.slice().sort(function (x, y) { return gk(y) - gk(x); })[0])] = true; }
    var tied = kn.tied.slice(); groups.forEach(function (g) { if (g.pick && g.pick.tie) tied.push(g.pick.tied); });
    return { tick: tick, tied: tied, older: older, signed: signedTwin, notAsked: notAsked, past: past };
  }
  /* The sentences of the comparison: what the three sources say about each policy folder, and what no folder explains. */
  function ffChip(row, g) {
    if (!row) return null;
    if (row.ff === 'number') return { cls: 'ok', text: 'In the Fact Find (policy number matches)' };
    if (row.ff === 'name') return { cls: 'ok', text: 'In the Fact Find' };
    if (row.ff === 'maybe') return { cls: '', text: 'The Fact Find lists ' + row.n + ' of this insurer: the page cannot tell which this is' };
    if (row.ff === 'none') return { cls: 'warn', text: 'In a folder, but not in the Fact Find' };
    if (row.ff === 'unclear') return { cls: '', text: 'The page cannot tell which insurer this folder is' };
    return { cls: '', text: 'The Fact Find has not been read into this overview yet, so nothing is compared with it' };
  }
  /* Studio 3.2 (item 2): the Fact Find this overview was filled from (its PDF beside the .json), or a Fact Find PDF dated on or after it, is not an OLD Fact Find */
  function currentFactFindPdf(name) {
    if (!/\.pdf$/i.test(name || '') || !/fact ?find/i.test(name || '')) return false;
    var ff = state.factFind && state.factFind.file ? String(state.factFind.file).replace(/\.json$/i, '') : '';
    if (ff && String(name).replace(/\.pdf$/i, '') === ff) return true;
    var dk = function (t) { var m = /(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{2,4})/.exec(t || ''); if (!m) return 0; var y = +m[3]; if (y < 100) y += 2000; return y * 10000 + (+m[2]) * 100 + (+m[1]); };
    var hd = state.factFind && state.factFind.facts && state.factFind.facts.header && state.factFind.facts.header.date, mine = dk(ff) || dkey(hd) || dkey(state.header && state.header.meetingDate), it = dk(name);          // the Fact Find's own date, else its Date completed, else the meeting
    return !!(mine && it && it >= mine);
  }
  function pickList(res, plan) {
    var F = window.FF && FF.folders, groups = res.groups || [], tp = tickPlan(res, plan), tick = tp.tick, prior = res.priorRead, rowOf = function (i) { return plan && plan.live ? plan.live[i] : null; };
    var fileRow = function (f, i, label, cls, warn, add) {
      label = label == null ? '' : String(label).replace(/(^|[^A-Za-z])(undefined|null|NaN)(?=$|[^A-Za-z])/g, '$1' + NO_KIND);          /* Studio 3.10.47: no entry of the Load list ever shows "undefined" */
      var shown = f.group != null ? (f.rel || []).slice(1).concat([f.name]).join(' \\ ') : (f.rel || []).concat([f.name]).join(' \\ ');
      return '<label' + (cls || add ? ' class="' + ((cls || '') + (add ? ' pkadd' : '')).trim() + '"' : '') + '><input type="checkbox" data-i="' + i + '"' + (tick[i] ? ' checked' : '') + '><span>' + esc(shown) + (label ? ' <i>(' + esc(label) + ')</i>' : '') + (warn ? ' <em class="pkw">' + esc(warn) + '</em>' : '') + '</span>' +
        (add ? '<button type="button" class="btn ghost small addit" data-add aria-pressed="false">Add it</button>' : '') + '</label>';          // round 2.4: a quote that was found but not asked for is added with a button, then it says Added
    };
    var html = '', idx = function (f) { return res.files.indexOf(f); };
    groups.forEach(function (g, gi) {
      var row = rowOf(gi), chips = [], p = g.p, label = D.BLOCK_LABEL[g.block] || '';
      if (p.linked) chips.push({ cls: '', text: 'Linked to PK: Paul is the broker on record' });
      if (p.notLinked) chips.push({ cls: '', text: 'Not linked to PK' });
      if (p.unknownStatus) chips.push({ cls: '', text: 'Status “' + p.unknownStatus + '” is not one the page knows: treated as live' });
      var fc = ffChip(row, g); if (fc) chips.push(fc);
      if (row && row.prior === 'number') chips.push({ cls: 'ok', text: 'In the last overview' }); else if (row && row.prior === 'name') chips.push({ cls: 'ok', text: 'In the last overview' });
      if (prior && row && !row.prior) chips.push({ cls: '', text: 'Not in the last overview' });
      var sched = g.files.filter(function (f) { return f.role !== 'manual'; }), manual = g.files.filter(function (f) { return f.role === 'manual'; });
      if (!g.done) chips.push({ cls: 'warn', text: 'Not (fully) read: the search ran out of time' });
      else if (!sched.length) chips.push({ cls: 'warn', text: manual.length ? 'Only the owner’s manual was found' : 'No schedule or statement found' });
      if (!g.block && !g.special) chips.push({ cls: '', text: 'The page cannot tell if this is a policy or an investment: it will ask you what each file is' });
      html += '<div class="pkh"><b>' + esc(g.name) + '</b>' + (g.block ? ' <span class="pkt">' + esc(label) + '</span>' : '') + chips.map(function (c) { return '<span class="pkc ' + c.cls + '">' + esc(c.text) + '</span>'; }).join('') + '</div>';
      var top = g.pick && g.pick.file;
      sched.slice().sort(function (a, b) { return (b.key ? b.key.sort : 0) - (a.key ? a.key.sort : 0) || (b.name < a.name ? -1 : 1); }).forEach(function (f) {
        var tied = g.pick && g.pick.tie && g.pick.tied.indexOf(f) >= 0;
        var why = f === top && row && row.ff === 'none' && g.special !== 'legacy' ? 'not ticked: the Fact Find does not list this policy, so the page would not fill it in' : f === top && !g.block ? 'not ticked: tick it and the page will ask what it is' : '';
        if (payFile(f.name)) { html += fileRow(f, idx(f), PAY_LABEL + ': not ticked'); return; }          /* Studio 3.10.45 (1) */
        html += fileRow(f, idx(f), f === top ? 'newest' + (label ? ': ' + label : '') + (why ? '; ' + why : '') : tied ? 'as recent as another file here: tick the one you want' : 'older', '', f.from ? 'found in ' + f.from : '');
      });
      if (!sched.length && g.done) manual.forEach(function (f) { html += fileRow(f, idx(f), 'owner’s manual: last resort', 'pkm', 'This is the owner’s manual, not the policy schedule. Load it only if there is nothing else.'); });
    });
    var rest = res.files.map(function (f, i) { return { f: f, i: i }; }).filter(function (x) { return x.f.group == null; });
    if (groups.length && rest.length) html += '<div class="pkh"><b>Other documents</b><span class="pkt">Astute reports, quotes, the schedules of the Policy Schedules folder, notes</span></div>';
    /* Studio 3.0 (spec 14.2 and 6): a document of an earlier year is not read; it is listed only in the folded "Not used (earlier years)" list at the end, with the quotes of this overview that are History (each can come back:
       Back to this review, Paul's answer i) and the folders that are not live. */
    var earlier = function (x) { var w = tp.older && tp.older.get(x.f); return (tp.past && tp.past.has(x.f)) || (!!w && /^(older year|no year found)/.test(String(w))); }          /* Studio 3.4 (fault 8): a quote of an earlier review goes to the folded list only */, restOld = rest.filter(earlier); rest = rest.filter(function (x) { return !earlier(x); });
    var restNot = [], restAsked = rest;          // Studio 3.7 (item 4): a quote of this review the Fact Find did not ask for is listed with the others, ticked
    var rowOf2 = function (x) {
      var c = D.classify(x.f.name, (x.f.rel || []).join(' \\ '));
      if (payFile(x.f.name)) { html += fileRow(x.f, x.i, PAY_LABEL + ': not ticked'); return; }          /* Studio 3.10.45 (1) */
      html += fileRow(x.f, x.i, ((c ? (c.label || NO_KIND) + (c.bare ? ' (a straight quote: its premium tells increase from reduction when it is read)' : '') : '') + (c && c.viaReview ? '; in a Review or Servicing folder: not ticked, tick it if it is a quote' : '') + (c && c.listOnly && !c.astsum ? '; listed only, not read (an investment strategy or portfolio summary is never a quote)' : '') + (!c && D.clPaperwork && D.clPaperwork(x.f.name, (x.f.rel || []).join(' \\ ')) ? 'Capital Legacy e-mail (paperwork, not read): not ticked' : '') + (!c && D.reviewPaperwork && D.reviewPaperwork(x.f.name, (x.f.rel || []).join(' \\ ')) ? 'paperwork about a change (a letter, a signed or accepted copy, an SROA, a schedule, the owner\u2019s manual): not a quote, not ticked' : '') + (tp.signed && tp.signed.has(x.f) ? (tp.signed.get(x.f) ? '; signed copy: the quote itself is in the list and is the one read, so this is not ticked' : '; signed copy, and the only copy of this quote: read as the quote (the client\u2019s decision is yours to set)') : '') + (tp.older.has(x.f) ? '; ' + tp.older.get(x.f) : '') + (F && F.isManual && F.isManual(x.f.name) ? '; owner’s manual: never ticked' : '') + (tp.notAsked && tp.notAsked.has(x.f) ? '; not asked for in the Fact Find: loaded all the same and marked amber' : '')) || (!c && D.studioOwn && D.studioOwn(x.f.name) ? 'this Studio\u2019s own saved overview: never a source, not ticked' : NO_KIND), '', '', false);          /* Studio 3.10.47: a file with no kind gets a plain label */
    };
    restAsked.forEach(rowOf2);
    var anyAsked = restAsked.some(function (x) { var c = D.classify(x.f.name, (x.f.rel || []).join(' \\ ')); return c && schema.blocksById[c.block] && schema.blocksById[c.block].need; });
    if (restNot.length) { html += '<details class="pknot"' + (anyAsked ? '' : ' open') + '><summary>Found, not asked for (' + restNot.length + ')</summary>' + (anyAsked ? '' : '<p class="sub">Nothing the Fact Find asks for was found in the folder. These quotes were found, but not asked for: click Add it on the ones you want.</p>'); restNot.forEach(rowOf2); html += '</details>'; }          // round 2.4: listed once, unticked, each with an Add it button: nothing is silently missed
    var hist = calc.historyList(state), dead = res.notLive || [], nUsed = restOld.length + hist.length + dead.length;
    if (nUsed) {
      html += '<details class="pknotused"><summary>Not used (earlier years) (' + nUsed + ')</summary>';
      restOld.forEach(function (x) { html += fileRow(x.f, x.i, tp.older.get(x.f) ? String(tp.older.get(x.f)) : 'an earlier review: not this review\'s quote'); });
      hist.forEach(function (x) { html += '<div class="pkhist"><span>' + esc(calc.quoteHeading(x.q, state)) + ' <i>(' + esc(x.why) + ')</i></span> <button type="button" class="btn ghost small" data-revive="' + esc(x.block) + '|' + esc(x.q.id) + '">Back to this review</button></div>'; });
      dead.forEach(function (x) { html += '<div class="pkhist"><span>' + esc(x.name) + ' <i>(not live: never read)</i></span></div>'; });
      html += '</details>';
    }
    var notes = [];
    if (plan && plan.ffOnly && plan.ffOnly.length) notes.push({ cls: 'warn', text: 'In the Fact Find, but no policy folder was found for: ' + plan.ffOnly.map(function (it) { return [it.who, it.product].filter(Boolean).join(' '); }).join('; ') + '.' });
    if (plan && plan.ffNotLive && plan.ffNotLive.length) notes.push({ cls: 'warn', text: 'The Fact Find lists ' + plan.ffNotLive.map(function (x) { return [x.item.who, x.item.product].filter(Boolean).join(' ') + ' (its folder “' + x.folder.name + '” is not live)'; }).join('; ') + '.' });
    if (plan && plan.priorOnly && plan.priorOnly.length) notes.push({ cls: '', text: 'In the last overview only (no folder, not in the Fact Find): ' + plan.priorOnly.map(function (it) { return [it.who, it.product].filter(Boolean).join(' '); }).join('; ') + '.' });
    if (res.other && res.other.length) notes.push({ cls: '', text: 'Folders that are not policy folders, not looked into: ' + res.other.join('; ') + '.' });
    if (res.overview && !res.overview.json && res.overview.pdf) notes.push({ cls: '', text: 'The last overview (' + res.overview.pdf.name + ') was found as a PDF only, so it was not compared.' });
    groups.forEach(function (g) { if (g.foreign && g.foreign.length) notes.push({ cls: '', text: 'Left out of ' + g.name + ' because their names are another insurer’s, not this policy’s: ' + g.foreign.join('; ') + '.' }); });
    if (res.docsPartial) notes.push({ cls: 'warn', text: 'The search of the client’s other folders stopped at its time limit, so some documents may be missing from this list.' });
    folderNotes(res).forEach(function (t) { notes.push({ cls: 'warn', text: t }); });                    // round 2.3: a folder that could not be read is named here, before anything is ticked
    if (res.partial) notes.push({ cls: 'warn', text: 'The search of the policy folders did not finish' + (res.unfinished && res.unfinished.length ? ': not (fully) read: ' + res.unfinished.join('; ') : '') + '. Load what is here and use the buttons on each block for the rest.' });
    if (tp.tied.length) notes.push({ cls: 'warn', text: 'Some files are as recent as each other, so none of them is ticked: ' + tp.tied.map(function (l) { return l.map(function (f) { return f.name; }).join(' and '); }).join('; ') + '.' });
    return new Promise(function (resolve) {
      var dlg = document.createElement('dialog'), done = false; dlg.className = 'fdlg wide';
      dlg.innerHTML = '<h3>Documents in ' + esc(res.label) + '</h3><p>' + (groups.length ? 'Each policy folder of the client is listed with its newest schedule or statement ticked. ' : '') + 'Choose what to load into the overview. Ones the page can sort by their name are ticked; the others will ask you what they are. The quotes are read first, then their change moment pay-out guides.</p>' + (res.skipped && res.skipped.length ? '<p class="fnote">' + esc(res.skipped.join(' and ')) + (res.skipped.length > 1 ? ' were' : ' was') + ' not open to this page yet, so only the other connected folder was searched.</p>' : '') + '<div class="flist">' + html + '</div>' + (notes.length ? '<div class="pknotes">' + notes.map(function (n) { return '<p class="' + n.cls + '">' + esc(n.text) + '</p>'; }).join('') + '</div>' : '') + '<div class="fbtns"><button type="button" class="btn ghost small" data-no>Cancel</button><button type="button" class="btn small" data-yes>Load the ticked ones</button></div>';
      document.body.appendChild(dlg);
      function end(v) { if (done) return; done = true; dlg.close(); dlg.remove(); resolve(v); }
      dlg.addEventListener('click', function (e) {
        var ad = e.target.closest('[data-add]');
        var rv = e.target.closest('[data-revive]');
        if (rv) { var ab = rv.getAttribute('data-revive').split('|'), rq = (state.blocks[ab[0]].quotes || []).filter(function (x) { return x.id === ab[1]; })[0]; if (rq) { rq.status = 'pending'; rq.uw = null; calc.counterOffers(state, rq).forEach(function (c) { if (c.status === 'notaccepted') c.status = 'pending'; }); touch(); redraw(); } rv.textContent = 'Back in this review'; rv.disabled = true; return; }
        if (ad) { e.preventDefault(); var cb = ad.closest('label').querySelector('input[type=checkbox]'); cb.checked = !cb.checked; cb.dispatchEvent(new Event('change', { bubbles: true })); return; }          // round 2.4: Add it ticks the file, Added shows it will be loaded
        if (e.target.closest('[data-yes]')) end([].filter.call(dlg.querySelectorAll('input[type=checkbox]'), function (c) { return c.checked; }).map(function (c) { return res.files[+c.getAttribute('data-i')]; }));
        if (e.target.closest('[data-no]')) end([]);
      });
      dlg.addEventListener('change', function (e) {                                                         // the file's own check box (a click on its name) and the button say the same thing
        var cb = e.target; if (!cb || !cb.closest || cb.type !== 'checkbox') return; var lab = cb.closest('label.pkadd'), ad = lab && lab.querySelector('button.addit'); if (!ad) return;
        ad.textContent = cb.checked ? 'Added' : 'Add it'; ad.classList.toggle('on', cb.checked); ad.setAttribute('aria-pressed', String(cb.checked));
      });
      dlg.addEventListener('cancel', function (e) { e.preventDefault(); end([]); });
      dlg.showModal();
    });
  }
  /* The last overview of the client, read for the comparison: only a .json that is a Client Overview file, within a few seconds; anything else is no overview. Resolves the parsed file or null. */
  function loadPrior(res) {
    var h = res.overview && res.overview.json && res.overview.json.handle; if (!h) return Promise.resolve(null);
    var slow = new Promise(function (r) { setTimeout(function () { r(null); }, 4000); });
    return Promise.race([h.getFile().then(function (f) { return f.text(); }).then(function (t) { return JSON.parse(t); }), slow]).then(function (j) { return j && j.app === 'wr-overview' && j.blocks ? j : null; }, function () { return null; });
  }
  /* The ONE top button: the client's folder is found, what it holds is listed, and what is ticked is read and sorted. When the folder cannot be found or the browser has no folder access, the normal file window opens by itself (several files). */
  /* A folder search that waits for something (Chrome's permission question, a slow OneDrive folder) says where it is and for how long, offers to stop, and always ends (Client Overview Studio 0.96: 0.95 had no limit, and "Looking for the
     client's folder…" could stay on the screen for good, every block "Waiting to search"). The limits are in FF.foldersUI.timeouts. */
  var STAGE_TEXT = { permission: 'Waiting for Chrome’s permission question: look next to the address bar and click Allow', find: 'Looking for the client’s folder in New Business and Client Files', list: 'Reading the client’s folders', walk: 'Looking through the client’s folder' };
  var searchTok = 0;
  /* act: { stop(why), again(), choose(), auto() }. auto (Client Overview Studio 0.98) runs by itself when Chrome has not answered even the first question about the connected folders after a few seconds, while the click is still fresh: it is the folder window. After a few seconds of waiting for Chrome the adviser is offered another try (a fresh click, so Chrome counts it), the client's own folder in the browser's folder window, or the normal file window. */
  /* A question the page asks in a window of its own (Client Overview Studio 0.99: Paul asked for the page's own pop-up, not a message that sits behind things, and not the browser's file window opening by itself).
     buttons: [{ text, cls, fn, key }]; a click closes the window and calls fn inside the same click, so a browser window the button opens still has the click behind it. Returns { el, set(html), close() }. */
  function askWindow(title, html, buttons) {
    var dlg = document.createElement('dialog'), done = false; dlg.className = 'fdlg'; dlg.setAttribute('data-ask', '1');
    dlg.innerHTML = '<h3>' + esc(title) + '</h3><div data-body>' + html + '</div><div class="fbtns">' + buttons.map(function (b, i) { return '<button type="button" class="btn ' + (b.cls == null ? 'ghost' : b.cls) + ' small" data-b="' + i + '">' + esc(b.text) + '</button>'; }).join('') + '</div>';
    var h = { el: dlg, set: function (x) { var d = dlg.querySelector('[data-body]'); if (d) d.innerHTML = x; }, close: function () { if (done) return; done = true; try { dlg.close(); } catch (e) { /* not open */ } dlg.remove(); } };
    dlg.addEventListener('click', function (e) { var b = e.target.closest('[data-b]'); if (!b || done) return; var x = buttons[+b.getAttribute('data-b')]; h.close(); if (x.fn) x.fn(); });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); if (done) return; var x = buttons.filter(function (b) { return b.key === 'cancel'; })[0]; h.close(); if (x && x.fn) x.fn(); });
    document.body.appendChild(dlg); dlg.showModal();
    return h;
  }
  function watchSearch(act) {
    var tok = ++searchTok, t0 = Date.now(), stage = 'permission', timer = null, linked = '', perm = '', seen = {}, qans = {}, w = {}, win = null;
    var lim = function () { return (window.FF && FF.foldersUI && FF.foldersUI.timeouts) || {}; };
    w.stale = function () { return tok !== searchTok; };
    w.since = function () { return Date.now() - t0; };
    function closeWin() { if (win) { win.close(); win = null; } }
    w.end = function () { clearInterval(timer); closeWin(); };
    w.stage = function (st) { stage = st; show(); };
    w.perm = function (states, why, qa) { seen = states; qans = qa || {}; perm = Object.keys(states).map(function (k) { return k + ': ' + states[k]; }).join(', '); show(); };
    function go(fn) { return function () { searchTok++; clearInterval(timer); closeWin(); fn(); }; }
    function wanted() { var F = window.FF && FF.folders; return F && F.clientFolderName && F.norm(state.header.sname) !== '' ? F.clientFolderName(state.header.sname, state.header.fname) : ''; }          // no surname yet: no folder to name
    function asked() { return Object.keys(seen).some(function (k) { return seen[k] === 'waiting for your answer'; }); }
    /* Has Chrome answered the FIRST question ("is this connected folder open?") for ANY folder? None: the saved links to the folders look out of date (Client Overview Studio 1.0: measured on Paul's laptop, both stored folders loaded
       at once and Chrome never answered about either, also after a restart of Chrome; choosing them again made them answer at once). */
    function stale() { var k = Object.keys(qans); return k.length > 0 && k.every(function (x) { return !qans[x]; }); }
    /* What the window says: what Chrome has been asked and has answered, and which folder is being looked for. */
    function winHTML(ms, mode) {
      var who = wanted() ? '<p>The page is looking for the folder named <b>' + esc(wanted()) + '</b>.</p>' : '', sec = ' ' + Math.round(ms / 1000) + ' s';
      if (mode === 'stale') return '<p>Chrome has not answered the page’s question about whether your connected folders are open' + (perm ? ' (' + esc(perm) + ')' : '') + '.' + sec + ' The saved links to those folders look out of date.</p>' +
        '<p>Press <b>Reconnect my folders</b>, choose <b>New Business</b> and <b>Client Files</b> again, and the list opens by itself. This is done once.</p>' + who;
      return '<p>' + (asked() ? 'Chrome has been asked and is waiting for you: look next to the address bar for <b>Edit files?</b> and click <b>Allow</b>.' : 'Chrome has not answered the page’s question about your connected folders.') + (perm ? ' (' + esc(perm) + ')' : '') + sec + '</p>' +
        (asked() ? '<p>If no question shows, Chrome is not showing it: ask again, or choose the client’s folder yourself.</p>' : '') + who + '<p>If this keeps happening, go to <b>More</b>, then <b>Folders…</b>, and choose both folders again.</p>';
    }
    function show() {
      if (w.stale()) { clearInterval(timer); closeWin(); return; }
      var ms = Date.now() - t0, T = lim(), t = $('#toast');
      var msg = (STAGE_TEXT[stage] || 'Looking for the client’s folder') + (stage === 'permission' && perm ? ' (' + perm + ')' : '') + '… ' + Math.round(ms / 1000) + ' s';
      var again = stage === 'permission' && !!act.again && ms >= (T.askAgain || 4000), want = again ? 'a' : ms >= (T.stopLink || 8000) ? 's' : '';
      if (again) {                                                                                         // Chrome has had a few seconds: the page's own window, with what it can do (never the browser's file window by itself)
        var mode = stale() && act.reconnect ? 'stale' : 'ask';
        if (win && win.mode !== mode) closeWin();
        if (!win) {
          var bs = [{ text: 'Stop', fn: function () { act.stop('Stopped.'); }, key: 'cancel' }];
          if (mode === 'stale') {                                                                          // the saved links look out of date: Ask Chrome again changes nothing here (a restart of Chrome did not either), so it is not offered
            if (act.choose) bs.push({ text: 'Choose the client’s folder myself', fn: act.choose });
            bs.push({ text: 'Reconnect my folders', cls: '', fn: act.reconnect });
          } else {
            bs.push({ text: 'Ask Chrome again', fn: act.again });
            if (act.choose) bs.push({ text: 'Choose the client’s folder myself', cls: '', fn: act.choose });
          }
          win = askWindow(mode === 'stale' ? 'Your connected folders look out of date' : 'The page cannot open your client folders yet', winHTML(ms, mode), bs.map(function (b) { var f = b.fn; return Object.assign({}, b, { fn: function () { searchTok++; clearInterval(timer); win = null; f(); } }); }));
          win.mode = mode;
        } else win.set(winHTML(ms, mode));
        toast(msg, 600000); return;
      }
      closeWin();
      if (!want) { linked = ''; toast(msg, 600000); return; }
      if (linked !== want) {
        linked = want;
        toastLinks(msg, [{ text: 'Stop and use the normal file window', fn: go(function () { act.stop('Stopped.'); }) }], 600000);
      } else if (t.firstChild && t.firstChild.nodeType === 3) t.firstChild.nodeValue = msg;                      // the button stays where it is, so a click on it is never lost to a redraw
    }
    show(); timer = setInterval(show, 1000);
    return w;
  }
  function loadFromClientFolder() {
    if (state.newer) return;
    var FU = window.FF && FF.foldersUI;
    if (!FU || !FU.clientFiles) { $('#docIn').click(); return; }
    loadedAt = Math.max(loadedAt, Date.now()); ffSeen = Math.max(ffSeen, loadedAt);          /* Studio 3.10.18 (item p): a Load sets the page's opened time: a save told before it is not "news" */
    newTicket(); oldReads = []; var lgen = loadGen;          /* Studio 3.10.36 (A1): a new Load cancels the old one */
    if (!ffHandle) { delete autoLinked[clientKey()]; autoLink(); }          /* Studio 3.10.46 (3): a Load links this client's own Fact Find when none is linked */
    rereadAll = true;          /* Studio 3.10.7 (Paul 10:41, standing rule): every Load READS EVERYTHING AGAIN with the current reader, whatever was read before; what Paul ticked or typed is kept (docs.keepPerson) */
    /* Studio 3.10.36 (B3): a new Load replaces any older one, whose count never ended */
    unopened = {}; loading = 0; beginSearch();                                                                         // every block waits: none says "nothing found" before its search is over
    var w = null;
    /* The normal file window opens at once when a click is still fresh; after a long wait the browser would refuse it, so the message carries a button for the click that is needed. click false: never (the folder window just used the click). */
    function normal(why, click) {
      w.end(); searchTok++; abandonSearch();
      if (click === true || (click !== false && w.since() < 4000)) { toast((why ? why + ' ' : '') + 'The normal file window is opening instead.', 8000); $('#docIn').click(); }
      else toastLink((why ? why + ' ' : '') + 'Nothing was loaded.', 'Open the normal file window', function () { $('#docIn').click(); }, 60000);
    }
    function showList(res, click) {
      res.files = uniqueFiles(res.files).filter(function (f) { return !currentFactFindPdf(f.name); });          // Studio 3.2 (item 2): only an OLDER Fact Find PDF is read for a missing figure, never this review's own
      (res.groups || []).forEach(function (g) { g.files = g.files.filter(function (f) { return res.files.indexOf(f) >= 0; }); if (window.FF && FF.folders) g.pick = FF.folders.newestOf(g.files); });          // a copy that was dropped as a duplicate is not in its group either
      if (!res.files.length) { normal('No documents were found in ' + res.label + '.', click); return; }
      $('#toast').hidden = true; searching();
      if (OV.view && OV.view.seed) OV.view.seed(res.label, res.files);                                    // the View buttons use this list: no second walk of the folder
      var FFs = window.FF && FF.folders;
      { var so = D.signedOnly ? D.signedOnly(state, res.files, res.accepted || []) : []; so.forEach(function (f) { res.files.push(f); }); }          /* Studio 3.10.52 (fault 4): a signed quote in Quotes (Accepted) with no unsigned copy is listed and read */
      loadPrior(res).then(function (pj) {
        res.priorRead = pj;
        var plan = FFs && FFs.comparePolicies ? FFs.comparePolicies(res.groups || [], res.notLive || [], { read: !!(state.factFind && state.factFind.facts), items: D.comparableItems(state) }, pj ? { items: D.comparableItems(pj) } : null) : null;
        return pickList(res, plan).then(function (picked) { return { picked: picked, plan: plan }; });
      }).then(function (pp) {
        var picked = pp.picked, plan = pp.plan;
        /* Studio 3.10.45 (1): the claim payment files the folder holds (listed, never ticked) tell which Fact Find row is a claim payment, not a policy (store.claimRows) */
        store.noteClaimFiles(state, res.files.filter(function (f) { return payFile(f.name); }).map(function (f) { var g = f.group != null ? (res.groups || [])[f.group] : null, gp = g && (g.p || g); return { file: f.name, ins: (gp && (gp.insurerName || gp.insurer)) || (FFs && FFs.insurerOf ? FFs.insurerOf(f.name + ' ' + (f.rel || []).join(' ')) : '') }; }).filter(function (x) { return x.ins; }));
        if (!picked.length) { abandonSearch(); return; }
        openPicked(picked, function (file, f) {                                                  // the file carries where it was found and the block its policy folder says, so two files with one name are never mixed up
            file.wrDir = (f.rel || []).join(' \\ '); if (f.group != null) { file.wrGroup = f.group; var g = (res.groups || [])[f.group]; var gp = g && (g.p || g); if (gp && (gp.linked || gp.notLinked)) file.wrLinked = gp.linked ? 'pk' : 'not';          /* Studio 3.5.3 (item 4): "(Linked to PK)" in the folder's name */ if (g && g.block && f.role !== 'manual') { file.wrBlock = g.block; if (g.special === 'legacy') file.wrTarget = state.blocks.other.items.filter(function (i) { return i.key === 'legacy'; })[0] || null; } }
            return file;
        }).then(function (op) {
          if (ticketGone(lgen)) return never();          /* Studio 3.10.36 (A1) */
          var fs = op.files, opened = op.failed.map(function (x) { return { msg: openFailNote(x.f, x.why), warn: true }; });
          unopened = {}; op.failed.forEach(function (x) { if (earlierReview(x.f)) return; var b = blockOfListed(x.f, res); if (b) (unopened[b] = unopened[b] || []).push(x.f.name); });          // the block that asked for it says "found, could not be opened", never "none found"
          if (!fs.length) { lastLog = opened.concat(folderNotes(res).map(function (t) { return { msg: t, warn: true }; })); abandonSearch(); toast('None of the ' + op.failed.length + ' ticked ' + (op.failed.length === 1 ? 'file' : 'files') + ' could be opened. ' + opened[0].msg, 20000); return; }
          var dirs = {}; res.files.forEach(function (f) { if (f.group == null) dirs[String(f.name).toLowerCase()] = (f.rel || []).join(' \\ '); });
          var notes = opened.slice(); folderNotes(res).forEach(function (t) { notes.push({ msg: t, warn: true }); });
          if (plan) {
            plan.ffOnly.forEach(function (it) { notes.push({ msg: 'In the Fact Find, but no policy folder was found: ' + [it.who, it.product].filter(Boolean).join(' ') + '.', warn: true }); });
            plan.ffNotLive.forEach(function (x) { notes.push({ msg: 'The Fact Find lists ' + [x.item.who, x.item.product].filter(Boolean).join(' ') + ', but its policy folder (' + x.folder.name + ') is not live' + (x.folder.cancelLetter ? ' (cancellation letter ' + x.folder.cancelLetter + ')' : '') + ': not shown or counted.', warn: true }); });
            if (D.folderNotLive) D.folderNotLive(state, plan.ffNotLive);          /* Studio 3.10.52 (fault 3): no card, never counted, one Checks line, the row noted on Save */
            (res.groups || []).forEach(function (g, i) { var r = plan.live[i]; if (r && r.ff === 'none') notes.push({ msg: 'In a folder but not in the Fact Find: ' + g.name + '.', warn: true }); });
          }
          (res.groups || []).forEach(function (g) { if (g.foreign && g.foreign.length) notes.push({ msg: g.name + ': left out because the names are another insurer\u2019s, not this policy\u2019s: ' + g.foreign.join('; ') + '.', warn: false }); });
          (res.groups || []).forEach(function (g) { if (g.done && !g.files.some(function (f) { return f.role !== 'manual'; })) notes.push({ msg: g.name + ': ' + (g.files.length ? 'only the owner’s manual was found, no schedule.' : 'no schedule or statement was found in the folder.'), warn: true }); });
          if (res.docsPartial) notes.push({ msg: 'The search of the client’s other folders stopped at its time limit, so some documents may be missing.', warn: true });
          if (res.partial) notes.push({ msg: 'The search of the policy folders did not finish' + (res.unfinished && res.unfinished.length ? ' (not fully read: ' + res.unfinished.join('; ') + ')' : '') + '.', warn: true });
          { var here = {}; res.files.forEach(function (f) { here[f.name] = true; }); var gone = {}; (state.documents || []).forEach(function (d) { if (d && d.how === 'read' && d.file && !here[d.file] && d.block !== 'factfind') gone[d.file] = true; });
            Object.keys(gone).forEach(function (f) { notes.push({ msg: f + ': read before but no longer in the client\u2019s folder; what it gave is kept (nothing is deleted).', warn: true }); });          /* Studio 3.10.7 (Paul 10:41) */
            (res.accepted || []).forEach(function (f) { here[f.name] = true; }); D.goneQuotes(state, here, { full: !res.partial && !res.docsPartial && !(res.skipped && res.skipped.length) }).forEach(function (x) { notes.push(x); });
            D.signedCopies(state, res.files.concat(res.accepted || []));          /* Studio 3.10.26 (item 2); 3.10.28 (fault 4, WR Skills Fixes 1): also the signed copies in a policy folder's Quotes (Accepted) folder (any depth), matched by CP number */ }          /* Studio 3.10.25 (item 6) */
          var cess = []; (res.groups || []).forEach(function (g) { (g.cessions || []).forEach(function (c) { cess.push(c); }); });          // Studio 3.10.5 (item 4): every cession letter of every policy folder
          ingest(fs, { pool: res.files, accepted: res.accepted || [], counted: true, dirs: dirs, notes: notes, cessions: cess, autoCounter: true, folders: (res.groups || []).map(function (g) { return g.p; }).filter(Boolean), notLive: res.notLive || [], cancelling: (res.groups || []).filter(function (g) { return g && g.cancelling; }), cancelFull: !res.partial });          /* Studio 3.10.57 */
        }).catch(function (e) { abandonSearch(); toast('Something went wrong while opening the documents (' + ((e && e.message) || e) + ').', 8000); });
      }).catch(function (e) { abandonSearch(); toast('Something went wrong while listing the documents (' + ((e && e.message) || e) + ').', 8000); });
    }
    /* Chrome would not say yes to the connected folders (or the adviser would rather not wait): the client's own folder is chosen in the browser's folder window (only when the adviser presses the button), which is the permission,
       and the same list opens. The folder chosen is checked against the client (0.99: the window opens where it was last used, which may be another client's folder, and whatever was chosen was loaded): the folder of ANOTHER
       client is refused with a button to choose again, a folder whose name is not a client's (a subfolder, say) is asked about, and the client's own folder goes straight through. */
    function chooseFolder() {
      if (FF.folders.norm(state.header.sname) === '') { abandonSearch(); toast(REASONS.names + ' The folder window was not opened.', 8000); return; }          // with no client name there is nothing to check a chosen folder against (0.99)
      FU.pickClientFolder().then(function (res) {
        if (res.reason === 'cancelled') { abandonSearch(); toast('Nothing was chosen.', 3000); return; }
        if (res.reason) { normal(res.reason === 'unsupported' ? 'This browser cannot open a folder window.' : res.reason === 'slow-list' ? REASONS['slow-list'] : 'The folder could not be read' + (res.why ? ' (' + res.why + ')' : '') + '.', false); return; }
        var F = window.FF && FF.folders, sn = state.header.sname, fn = state.header.fname, want = F.clientFolderName(sn, fn), same = F.clientMatches(res.label, sn, fn), other = !same && !!F.parseClient(res.label);
        if (same) { showList(res, false); return; }
        $('#toast').hidden = true;                                                                                          // the old "waiting for Chrome" message must not sit under the question
        var stop = { text: 'Cancel', fn: function () { abandonSearch(); toast('Nothing was loaded.', 3000); }, key: 'cancel' }, again = { text: 'Choose again', cls: '', fn: chooseFolder };
        if (other) askWindow('That is another client’s folder', '<p>You chose <b>' + esc(res.label) + '</b>, but this overview is for <b>' + esc(want) + '</b>. Nothing was loaded.</p>', [stop, again]);
        else askWindow('Is this the client’s folder?', '<p>You chose <b>' + esc(res.label) + '</b>. This overview is for <b>' + esc(want) + '</b>, and that folder’s name is not a client’s name. Load its documents anyway?</p>', [stop, again, { text: 'Load them anyway', cls: '', fn: function () { showList(res, false); } }]);
      }).catch(function (e) { normal('Something went wrong while reading the folder (' + ((e && e.message) || e) + ').', false); });
    }
    /* The saved links to the connected folders look out of date: the Folders… dialog opens, and when a folder was chosen again the search starts over by itself (the new links answer at once); when none was, nothing is loaded and nothing loops (Studio 1.0). */
    function reconnect() {
      FU.connect().then(function (r) {
        drawMeta(); if (OV.view) OV.view.forget();
        if (r && r.chosen && r.chosen.length) run();
        else { abandonSearch(); toast('No folder was chosen again, so nothing was loaded.', 6000); }
      });
    }
    function run() {
      var me = watchSearch({ stop: function (why) { normal(why, true); }, again: run, choose: FU.pickClientFolder ? chooseFolder : null, reconnect: reconnect });
      w = me;
      FU.clientFiles({ sname: state.header.sname, fname: state.header.fname }, { onStage: me.stage, onPerm: me.perm }).then(function (res) {
        if (me.stale()) return; me.end();
        if (res.reason === 'stale') { searchTok++; abandonSearch(); toastLinks(reasonText(res) + ' Nothing was loaded.', [{ text: 'Reconnect my folders', fn: reconnect }, { text: 'Open the normal file window', fn: function () { $('#docIn').click(); } }], 60000); return; }          // round 2.3: said once, with the button, instead of failing
        if (res.reason) { normal(reasonText(res)); return; }
        showList(res);
      }).catch(function (e) { if (me.stale()) return; normal('Something went wrong while looking for the client’s folder (' + ((e && e.message) || e) + ').'); });
    }
    run();
  }

  /* ---------- Add counter offer (round 1.2) ---------- */
  function baseOf(name) { return String(name || '').toLowerCase().replace(/\.[a-z0-9]{2,5}$/, '').replace(/[ _-]*signed\s*$/, '').replace(/\s+/g, ' ').trim(); }
  /* The files of the Counter Offer Letter folders: the letter and the revised proposal for THIS quote are ticked (by the quote's number, and the revised number the letter names); the consent form and a signed copy never are. */
  function pickCounter(res, root) {
    var key = String(root.number || '').replace(/\D/g, ''), info = res.files.map(function (f) { return D.counterRole(f.name); }), tick = info.map(function (c) { return false; });
    var cs = calc.counterOffers(state, root);
    var twin = res.files.map(function (f, i) { return info[i].role === 'signed' && res.files.some(function (g, j) { return info[j].role !== 'signed' && info[j].role !== 'consent' && baseOf(g.name) === baseOf(f.name); }); });          // a signed copy is only noticed when the unsigned letter is there; on its own it is the letter
    var loaded = res.files.map(function (f, i) { var c = info[i]; return twin[i] ? false : (c.role === 'letter' || c.role === 'signed' || c.role === 'other') ? cs.some(function (x) { return x.offer && x.offer.letter && baseOf(x.offer.letter) === baseOf(f.name); }) : c.role === 'quote' || c.role === 'reduced' ? cs.some(function (x) { return c.numbers[0] && String(x.number || '').replace(/\D/g, '') === c.numbers[0] && D.quoteRead(x); }) : false; });
    info.forEach(function (c, i) { if (loaded[i] || twin[i]) return; if ((c.role === 'letter' || c.role === 'signed') && (!key || c.numbers.indexOf(key) >= 0)) tick[i] = true; if (c.role === 'other' && key && c.numbers.indexOf(key) >= 0) tick[i] = true; });
    var revised = {}; info.forEach(function (c, i) { if ((tick[i] || loaded[i]) && (c.role === 'letter' || c.role === 'signed') && c.numbers.length > 1 && (!key || c.numbers.indexOf(key) >= 0)) revised[c.numbers[c.numbers.length - 1]] = 1; });
    info.forEach(function (c, i) { if (c.role === 'quote' && !loaded[i] && ((c.numbers[0] && revised[c.numbers[0]]) || (!key && !Object.keys(revised).length))) tick[i] = true; });
    info.forEach(function (c, i) { if (c.role === 'reduced' && !loaded[i] && info.some(function (d, j) { return (tick[j] || loaded[j]) && (d.role === 'letter' || d.role === 'signed') && (res.files[j].rel || []).join('\\') === (res.files[i].rel || []).join('\\'); })) tick[i] = true; });          /* Studio 3.10.29 (item 3) */
    var WORD = { reduced: 'reduced counter offer quote', letter: 'counter offer letter', quote: 'counter offer quote', consent: 'consent form: not read', signed: 'signed copy: it tells you the client accepted', other: 'not sure what this is' };
    return new Promise(function (resolve) {
      var dlg = document.createElement('dialog'), done = false; dlg.className = 'fdlg';
      dlg.innerHTML = '<h3>Counter offer files in ' + esc(res.label) + '</h3><p>The counter offer letter and the counter offer quote of <b>' + esc(calc.quoteRef(root)) + '</b> are ticked. Untick what you do not want to load.</p><div class="flist">' + res.files.map(function (f, i) {
        return '<label><input type="checkbox" data-i="' + i + '"' + (tick[i] ? ' checked' : '') + (info[i].role === 'consent' || twin[i] ? ' disabled' : '') + '><span>' + esc(f.rel.concat([f.name]).join(' \\ ')) + ' <i>(' + esc(WORD[info[i].role] + (twin[i] ? ': not read, only noticed' : '') + (loaded[i] ? '; already loaded, tick it to read it again' : '')) + ')</i></span></label>';
      }).join('') + '</div><div class="fbtns"><button type="button" class="btn ghost small" data-no>Cancel</button><button type="button" class="btn small" data-yes>Load the ticked ones</button></div>';
      document.body.appendChild(dlg);
      function end(v) { if (done) return; done = true; dlg.close(); dlg.remove(); resolve(v); }
      dlg.addEventListener('click', function (e) {
        if (e.target.closest('[data-yes]')) end([].filter.call(dlg.querySelectorAll('input[type=checkbox]'), function (c) { return c.checked && !c.disabled; }).map(function (c) { return res.files[+c.getAttribute('data-i')]; }));
        if (e.target.closest('[data-no]')) end([]);
      });
      dlg.addEventListener('cancel', function (e) { e.preventDefault(); end([]); });
      dlg.showModal();
    });
  }
  /* The letters are read first (they make the counter offer and its terms), then the revised proposals (read like any quote, into the counter offer with the same number). pool: every file of the folder (a signed copy is only noticed). */
  function ingestCounter(files, root, pool, notes) {
    files = uniqueFiles([].slice.call(files)); unmatchedGuides = {};
    var bid = schema.blockOfQuote[root.kind], log = [], count = 0, warns = 0, same = 0; lastLog = log;
    (notes || []).forEach(function (n) { log.push(n); if (n.warn) warns++; });                              // round 2.3: what could not be opened or read while the list was made
    var signed = {}; (pool || files).forEach(function (f) { if (D.counterRole(f.name).role === 'signed') signed[baseOf(f.name)] = f.name; });
    var opts = { root: root, quote: root, pool: pool || files, signedFor: function (n) { return signed[baseOf(n)] || null; } };
    beginSearch([bid], 'Waiting for the counter offer files');
    var role = function (f) { return D.counterRole(f.name).role; };
    var letters = files.filter(function (f) { var r = role(f); return r === 'letter' || r === 'other' || r === 'signed'; }), quotes = files.filter(function (f) { return role(f) === 'quote'; });
    function seq(list, mk) { return list.reduce(function (p, f) { return p.then(function () { return intakeOne(f, mk(f)).then(function (r) { if (r.unknown || r.skip) return; if (r.dupe) same++; else count++; if (r.warn) warns++; log.push({ msg: r.msg, warn: !!r.warn }); }); }); }, Promise.resolve()); }
    return seq(letters, function () { return Object.assign({}, opts, { block: 'counterletter' }); })
      .then(function () { return seq(quotes, function () { return Object.assign({}, opts, { block: bid, counterOf: root.id }); }); })
      .then(function () {          /* Studio 3.10.29 (item 3): a Reduced COL quote, read like any quote, joins the chain under the COL it was reduced from (the newest COL of the chain) */
        var reduced = files.filter(function (f) { return role(f) === 'reduced'; }); if (!reduced.length) return;
        return seq(reduced, function () { var cols = calc.counterOffers(state, root).filter(function (c) { return !c.reducedFrom && !c.removed; }), col = cols[cols.length - 1]; return Object.assign({}, opts, { block: bid, counterOf: root.id, reducedFrom: col ? col.id : null }); });
      })
      .then(function () {
        calc.tieCounters(state);                                                                              // Studio 3.10.23 (fix 1): on its countered quote's policy
        check.settleAll(state); touch(); redraw(); endSearch(); readFactNotes();
        var cs = calc.counterOffers(state, root), last = cs[cs.length - 1];
        if (count && aiOn() && !aiKey().apiKey) toastLink(count + (count === 1 ? ' file was' : ' files were') + ' recorded, not read: reading needs your Anthropic key.', 'Add the key in Settings', openSettings, 20000);
        else toast((count ? count + (count === 1 ? ' counter offer file' : ' counter offer files') + ' loaded' + (warns ? ', ' + warns + ' to look at' : '') + (last ? ' into ' + check.qTitle(last) : '') + '.' : same ? 'Nothing new was loaded.' : 'Nothing was loaded.'), 8000);
        refreshChrome();
        if (last) { var el = document.querySelector('[data-counter="' + last.id + '"]'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }
        return log;
      }).then(null, function (e) { endSearch(); toast('Loading stopped: ' + ((e && e.message) || 'an error') + '.', 8000); });
  }
  /* Studio 3.10.21 (items 1, 2; Paul's word): after a Load from the client's folder the counter offers load by themselves: every live policy folder's Counter Offer Letter folder (the newest year), each letter with its counter
     offer quote into the quote it belongs to (docs.counterPlan: its CP, else the servicing quote on that policy, said in Checks). Resolves the messages for the last load's list. */
  function autoCounters() {
    var FU = window.FF && FF.foldersUI, F = window.FF && FF.folders; if (!FU || !FU.counterFiles || state.newer) return Promise.resolve([]);
    return FU.counterFiles({ sname: state.header.sname, fname: state.header.fname }, {}).then(function (res) {
      if (!res || res.reason || !res.files || !res.files.length) return [];
      var pl = D.counterPlan(state, res.files, { policyOf: function (rel) { return F && F.parsePolicyFolder ? F.parsePolicyFolder((rel || [])[0] || '').number : ''; } }), out = [];
      var notes = pl.notes.concat((res.olderYears || []).map(function (y) { return { msg: y + ': an older year of counter offers, history (already part of the policy): not loaded.', warn: false }; }));
      out = out.concat(notes);
      return pl.plans.reduce(function (pr, x) { return pr.then(function () { return openPicked(x.files).then(function (op) { if (!op.files.length) return; return ingestCounter(op.files, x.root, res.files).then(function (lg) { out = out.concat(lg || []); }); }); }); }, Promise.resolve()).then(function () { return out; });
    }).catch(function () { return []; });
  }
  /* Studio 3.10.41 (the Fix Skills chat, Paul's GO 14/12 15:08; Paul's rule: whenever a policy or quote has a loading or an exclusion, the Studio HUNTS for the reason). After the counter offers, every live policy and quote with a loading or an
     exclusion (calc.reasonTargets) looks for its reason in the e-mails saved in the policy folders (folders.reasonDocuments: the Counter Offer Letter folder, every year, newest first; the Comparative Quotes folders; any saved e-mail).
     An e-mail is matched by the CP or policy numbers it names (docs.reasonMatch); it is read first on this computer (BrightRock's own wording, nothing sent), else by the keyed reading of its TEXT (any wording); never made up.
     The reason goes into the item's terms.reason (amber until Reason checked); the first one found (newest year first) wins in this Load. None found: ONE amber line in the Checks panel (the Studio only). Resolves the messages for the last load's list. */
  function mailText(file) {
    var n = String(file && file.name || '');
    if (/\.msg$/i.test(n)) return file.arrayBuffer().then(function (b) { var m = D.msgText(new Uint8Array(b)); return { t: m, raw: m }; });
    if (/\.(eml|txt|html?)$/i.test(n)) return file.text().then(function (raw) { return { t: D.emailText(raw), raw: raw }; });
    if (/\.pdf$/i.test(n) && OV.view && OV.view.pdfText) return Promise.resolve().then(function () { return OV.view.pdfText(file, 6); }).then(function (t) { t = Array.isArray(t) ? t.join('\n') : String(t || ''); return { t: t, raw: t }; }).catch(function () { return { t: '', raw: '' }; });
    return Promise.resolve({ t: '', raw: '' });
  }
  function reasonWho(t) { return t.kind === 'policy' ? calc.nameNo(t.item.insurer, t.item.policyNo) || 'A current policy' : check.qTitle(t.item); }
  function autoReasons() {
    var FU = window.FF && FF.foldersUI, F = window.FF && FF.folders; if (!FU || !FU.reasonFiles || state.newer) return Promise.resolve([]);
    state.guardFix = (Array.isArray(state.guardFix) ? state.guardFix : []).filter(function (x) { return x.kind !== 'noreason'; });
    var targets = calc.reasonTargets(state); if (!targets.length) return Promise.resolve([]);
    var policyOf = function (rel) { return F && F.parsePolicyFolder ? F.parsePolicyFolder((rel || [])[0] || '').number : ''; }, key = aiKey(), canAI = aiOn() && !!key.apiKey, found = [], log = [], unread = [];
    return FU.reasonFiles({ sname: state.header.sname, fname: state.header.fname }, {}).then(function (res) {
      var files = (res && res.files || []).filter(function (f) { return D.reasonFileWanted(f.name, f.rel); }).sort(function (a, b) { return (b.year || 0) - (a.year || 0); });          // newest year first
      return files.reduce(function (pr, f) { return pr.then(function () {
        if (targets.every(function (t) { return found.indexOf(t) >= 0; })) return null;
        return Promise.resolve().then(function () { return FU.openFile ? FU.openFile(f.handle) : f.handle.getFile(); }).then(mailText).then(function (x) {
          var local = D.uwReasonLocal(x.t, x.raw), nums = D.reasonMailNumbers(f.name, x.raw || x.t, local);
          var hits = D.reasonMatch(targets, { name: f.name, rel: f.rel, numbers: nums }, policyOf).filter(function (t) { return found.indexOf(t) < 0; }); if (!hits.length) return null;
          var text = String(x.t || x.raw || '');
          var dataP = local ? Promise.resolve(local) : !canAI || text.replace(/\s/g, '').length < 20 ? Promise.resolve(null) : D.readWithClaude({ apiKey: key.apiKey, model: key.model, block: 'uwemail', text: text.slice(0, 20000), textLabel: 'THE E-MAIL' }).then(function (r) { return r && r.data; }, function () { return null; });
          return dataP.then(function (data) {
            if (!data) { if (!local && !canAI) unread.push(f.name); return; }
            if (D.isEmptyRead('uwemail', data)) return;
            var any = false;
            hits.forEach(function (t) { var a = D.applyReason(t.item, data, f.name, { local: !!local, text: x.raw || x.t, numbered: nums.length > 0 }); if (a === 'none') return; found.push(t); any = true;
              var ok = calc.reasonFixed(calc.itemReason(t.item));          /* Studio 3.10.56 (rule 52): the insurer's own e-mail is confirmed at once */
              if (a === 'set') log.push({ msg: f.name + ': the reason for the ' + (t.loadings ? 'loading' : 'exclusion') + ' of ' + reasonWho(t) + ' was read' + (local ? ' on this computer (nothing was sent)' : '') + (ok ? ': the insurer\u2019s own e-mail, so it is confirmed and shown on the PDF and in the Presentation.' : ': amber until you tick Reason checked (the sender is not an insurer).'), warn: !ok }); });
            if (any) D.logDoc(state, f.name, 'uwemail', 'read');
          });
        }).then(null, function () { return null; });
      }); }, Promise.resolve());
    }).then(function () {
      unread.forEach(function (n) { log.push({ msg: n + ': an underwriting e-mail was found, not read: reading it needs your Anthropic key.', warn: true }); });
      targets.forEach(function (t) {
        if (found.indexOf(t) >= 0 || calc.itemReason(t.item) || (t.kind === 'quote' && calc.inheritedReason(state, t.item))) return;          /* Studio 3.10.42 (1): a quote that takes the policy's reason has no 'not found' check */
        var who = reasonWho(t), br = /bright/i.test(String(t.item.insurer || ''));
        state.guardFix.push({ kind: 'noreason', block: t.kind === 'policy' ? 'policies' : (schema.blockOfQuote[t.item.kind] || 'policies'), id: t.item.id, who: who, text: who + ': Reason for the ' + (t.loadings ? 'loading' : 'exclusion') + ' not found - save the ' + (br ? 'BrightRock' : 'insurer\u2019s') + ' e-mail in the policy\u2019s Counter Offer Letter folder.' });
      });
      check.settleAll(state); touch(); redraw(); return log;
    }).catch(function () { return log; });
  }
  function addCounter(qpath) {
    if (state.newer) return;
    var root = store.pathGet(state, qpath); if (!root || !calc.canCounter(state, root)) return;
    var FU = window.FF && FF.foldersUI;
    function normalWindow() {
      if (typeof window.showOpenFilePicker !== 'function') { toast('This browser cannot open files this way. Use Chrome or Edge.', 8000); return; }
      window.showOpenFilePicker({ multiple: true, types: FILE_TYPES, id: 'overview-docs' }).then(function (hs) { return Promise.all(hs.map(function (h) { return h.getFile(); })); })
        .then(function (fs) { if (fs.length) ingestCounter(fs, root, fs); }, function (e) { if (e && e.name === 'AbortError') { toast('Nothing was chosen.', 3000); return; } toast('Could not open the file window: ' + ((e && e.message) || e), 8000); });
    }
    if (!FU || !FU.counterFiles) { normalWindow(); return; }
    var w = watchSearch({ stop: function (why) { counterGiveUp(why); }, again: function () { addCounter(qpath); }, reconnect: function () {
      FU.connect().then(function (r) { drawMeta(); if (OV.view) OV.view.forget(); if (r && r.chosen && r.chosen.length) addCounter(qpath); else { w.end(); searchTok++; toast('No folder was chosen again, so nothing was loaded.', 6000); } });
    } });
    function counterGiveUp(why) { w.end(); searchTok++; toastLink((why ? why + ' ' : '') + 'Nothing was loaded.', 'Open the normal file window', normalWindow, 60000); }
    FU.counterFiles({ sname: state.header.sname, fname: state.header.fname }, { onStage: w.stage, onPerm: w.perm }).then(function (res) {
      if (w.stale()) return; w.end();
      if (res.reason === 'stale') { searchTok++; toastLinks(reasonText(res) + ' Nothing was loaded.', [{ text: 'Reconnect my folders', fn: function () { FU.connect().then(function (r) { drawMeta(); if (OV.view) OV.view.forget(); if (r && r.chosen && r.chosen.length) addCounter(qpath); else toast('No folder was chosen again, so nothing was loaded.', 6000); }); } }, { text: 'Open the normal file window', fn: normalWindow }], 60000); return; }
      if (res.reason) { counterGiveUp(reasonText(res)); return; }
      $('#toast').hidden = true;
      if (!res.files.length) { toastLink('No counter offer files were found for this client (they are in a folder named Counter Offer Letter inside the policy folder).', 'Open the normal file window', normalWindow, 60000); return; }
      pickCounter(res, root).then(function (picked) {
        if (!picked.length) return;
        openPicked(picked).then(function (op) {
          var nts = op.failed.map(function (x) { return { msg: openFailNote(x.f, x.why), warn: true }; }).concat(folderNotes(res).map(function (t) { return { msg: t, warn: true }; }));
          if (!op.files.length) { lastLog = nts; toast('None of the ' + op.failed.length + ' ticked counter offer ' + (op.failed.length === 1 ? 'file' : 'files') + ' could be opened. ' + nts[0].msg, 20000); return; }
          ingestCounter(op.files, root, res.files, nts);
        }).catch(function (e) { toast('Something went wrong while opening the counter offer files (' + ((e && e.message) || e) + ').', 8000); });
      });
    }).catch(function (e) { if (w.stale()) return; counterGiveUp('Could not look through the folders (' + ((e && e.message) || e) + ').'); });
  }

  /* "Upload from client folder": the client's own folder (the quotes folder where there is one) is found in the connected folders and the file window opens in it; the document picked is read and filled in.
     When the folder is not found (or not connected) the normal file window opens by itself. */
  var CLIENT_KIND = { fna: 'quote', shortfallQuote: 'quote', reduced: 'quote', comparative: 'comparative', proposed: 'proposal', goals: 'goal', policies: 'schedule', svFna: 'comparative', svShortfall: 'comparative', svReduced: 'comparative', svIncrease: 'comparative', svReduction: 'comparative', svChange: 'comparative' };
  var FILE_TYPES = [{ description: 'Documents', accept: { 'application/pdf': ['.pdf'], 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] } }];
  function pickIn(handle) { return window.showOpenFilePicker({ startIn: handle || undefined, multiple: false, types: FILE_TYPES, id: handle ? undefined : 'overview-docs' }).then(function (hs) { return hs[0].getFile(); }); }
  /* The browser wants a fresh click to open its file window: when the search for the folder took too long, one more click is asked for. */
  function askToChoose(label) {
    return new Promise(function (resolve) {
      var dlg = document.createElement('dialog'), done = false; dlg.className = 'fdlg';
      dlg.innerHTML = '<h3>Choose the document</h3><p>' + (label ? 'The client’s folder <b>' + esc(label) + '</b> is ready.' : 'The file window is ready.') + ' Click Choose to open it.</p><div class="fbtns"><button type="button" class="btn ghost small" data-no>Cancel</button><button type="button" class="btn small" data-yes>Choose&hellip;</button></div>';
      document.body.appendChild(dlg);
      function end(v) { if (done) return; done = true; dlg.close(); dlg.remove(); resolve(v); }
      dlg.addEventListener('click', function (e) { if (e.target.closest('[data-yes]')) end(true); if (e.target.closest('[data-no]')) end(false); });
      dlg.addEventListener('cancel', function (e) { e.preventDefault(); end(false); });
      dlg.showModal();
    });
  }
  /* The normal file window for one document of a block (no client folder to start in). */
  function pickAny(block, dir) {
    if (typeof window.showOpenFilePicker !== 'function') { pending = { block: block }; $('#docOne').click(); return; }
    var go = function (file) { if (file) ingest([file], { block: block, dir: dir || null }); };
    pickIn(null).then(go, function (e) {
      if (e && e.name === 'AbortError') { toast('Nothing was chosen.', 3000); return; }
      return askToChoose('').then(function (yes) { if (yes) return pickIn(null).then(go, function (e2) { if (!(e2 && e2.name === 'AbortError')) toast('Could not open the file window: ' + (e2 && e2.message), 8000); }); });
    });
  }
  function fromClientFolder(block) {
    if (state.newer) return;
    var FU = window.FF && FF.foldersUI;
    if (!FU || !FU.clientFolder || typeof window.showOpenFilePicker !== 'function') { pickAny(block); return; }
    var w = watchSearch({ stop: function (why) { giveUp(why, true); }, again: function () { fromClientFolder(block); }, reconnect: function () {
      FU.connect().then(function (r) {
        drawMeta(); if (OV.view) OV.view.forget();
        if (r && r.chosen && r.chosen.length) fromClientFolder(block); else { w.end(); searchTok++; toast('No folder was chosen again, so nothing was loaded.', 6000); }
      });
    } });
    function giveUp(why, click) {                                                                           // the same as Load: a fresh click opens the normal window at once, a late one is asked for
      w.end(); searchTok++;
      if (click || w.since() < 4000) { toast((why ? why + ' ' : '') + 'The normal file window is opening instead.', 8000); pickAny(block); }
      else toastLink((why ? why + ' ' : '') + 'Nothing was loaded.', 'Open the normal file window', function () { pickAny(block); }, 60000);
    }
    FU.clientFolder({ sname: state.header.sname, fname: state.header.fname }, CLIENT_KIND[block], { onStage: w.stage, onPerm: w.perm }).then(function (res) {
      if (w.stale()) return null; w.end();
      if (res.reason) { giveUp(reasonText(res)); return null; }
      $('#toast').hidden = true;
      var go = function (file) { if (file) ingest([file], { block: block, dir: res.handle }); };
      return pickIn(res.handle).then(go, function (e) {
        if (e && e.name === 'AbortError') { toast('Nothing was chosen.', 3000); return; }
        return askToChoose(res.label).then(function (yes) { if (yes) return pickIn(res.handle).then(go, function (e2) { if (!(e2 && e2.name === 'AbortError')) toast('Could not open the file window: ' + (e2 && e2.message), 8000); }); });
      });
    }).catch(function (e) { if (w.stale()) return; giveUp('Could not look through the folders (' + ((e && e.message) || e) + ').'); });
  }

  /* ---------- events ---------- */
  function pathOf(attr) { return String(attr).split('|'); }
  function typed(el) {
    var p = el.getAttribute('data-p'), k = el.getAttribute('data-k');
    if (!p) return false;
    store.setPath(state, p, el.tagName === 'SELECT' && k === 'bool' ? el.value === '1' : el.value, k);
    var srcM = /^(.*)\.(signedDate|reason)$/.exec(p);          // Studio 3.10.64: what Paul types is his (a typed 'Signed on' is never replaced by a reading; an edited reason is no longer a draft)
    if (srcM) { var so = store.pathGet(state, srcM[1]); if (so && typeof so === 'object' && !Array.isArray(so) && (so.kind || so.status)) delete so[srcM[2] + 'Src']; }
    dirty = true; onDisk = false; return true;
  }
  /* Studio 3.10.3 (Paul 08/12, item 1c): a death-related line's red "Income portion p.m. needed" goes as soon as its box holds a figure, typed or read (the label is redrawn in place; the box keeps the focus) */
  function needLabel(el, p) {
    var l = store.pathGet(state, p.replace(/\.(life|lsd)\.monthly$/, '')), tr = el.closest && el.closest('tr'); if (!l || !tr || l.type !== 'death') return;
    var lf = l.life || {}, has = calc.isNum(lf.monthly) && lf.monthly > 0, need = calc.isNum(lf.lump) && lf.lump > 0 && !has;
    Array.prototype.forEach.call(tr.querySelectorAll('small.sm'), function (sm) { sm.classList.toggle('need', need && sm.parentNode.querySelector('[data-p$=".life.monthly"]') !== null); sm.textContent = need && sm.classList.contains('need') ? 'Income portion p.m. needed' : 'Income portion p.m.'; });
    if (has) Array.prototype.forEach.call(tr.querySelectorAll('input.noinfo'), function (x) { if (x.getAttribute('data-p') === p) { x.classList.remove('noinfo'); x.removeAttribute('title'); } });
  }
  $('#main').addEventListener('input', function (e) {          /* Studio 3.10.19 (item u, answer 2 = B): any edit of a client text unapproves it */
    var c = e.target && e.target.getAttribute && e.target.getAttribute('data-ctext'); if (!c || state.newer) return;
    var it = store.pathGet(state, c); if (!it) return; it.clientText = e.target.value; it.clientTextApproved = false;
    var box = e.target.closest('.clienttxt'), ok = box && box.querySelector('[data-ctok]'); if (box) { box.classList.remove('ok'); box.classList.toggle('amber', !!e.target.value.trim()); } if (ok) { ok.checked = false; ok.disabled = !e.target.value.trim(); }
    dirty = true; onDisk = false; saveDraft(); refreshChromeSoft();
  });
  $('#main').addEventListener('change', function (e) { var c = e.target && e.target.getAttribute && e.target.getAttribute('data-ctext'); if (c) { e.stopImmediatePropagation(); check.settleAll(state); redraw(); } }, true);
  $('#main').addEventListener('change', function (e) {
    var c = e.target && e.target.getAttribute && e.target.getAttribute('data-ctok'); if (!c) return; e.stopImmediatePropagation(); if (state.newer) return;
    var it = store.pathGet(state, c); if (!it || !String(it.clientText || '').trim()) return; it.clientTextApproved = !!e.target.checked;
    dirty = true; onDisk = false; touch(); check.settleAll(state); redraw();
  }, true);
  $('#main').addEventListener('input', function (e) {          /* Studio 3.10.13 (item 4): a section's comment, kept as typed */
    var c = e.target && e.target.getAttribute && e.target.getAttribute('data-cmt'); if (!c || state.newer) return;
    state.sectionComments = state.sectionComments || {}; if (e.target.value.trim()) state.sectionComments[c] = e.target.value; else delete state.sectionComments[c];
    dirty = true; onDisk = false; saveDraft(); refreshChromeSoft();
  });
  $('#main').addEventListener('input', function (e) {
    var el = e.target; if (el.tagName === 'SELECT' || !typed(el)) return;
    paintComputed(); paintStatuses(); saveDraft(); refreshChromeSoft();
  });
  var softT = null;
  function refreshChromeSoft() { clearTimeout(softT); softT = setTimeout(refreshChrome, 250); }
  $('#main').addEventListener('change', function (e) { var ta = e.target.closest && e.target.closest('[data-ttext]'); if (!ta) return; e.stopImmediatePropagation(); var tpi = polIdxById(ta.getAttribute('data-ttext')); if (tpi >= 0) { store.setTermsText(state, 'blocks.policies.items.' + tpi, ta.value, { kind: 'typed', date: schema.todayDMY() }); touch(); redraw(); } }, true);          /* Studio 3.10.9 (item 6): the terms Paul types are his, with today's date */
  $('#main').addEventListener('change', function (e) { var pt = e.target.closest && e.target.closest('[data-ptype]'); if (pt) { e.stopImmediatePropagation(); setPolicyType(pt.getAttribute('data-ptype'), pt.value); } }, true);          // Studio 3.10 (item 11): the Type of policy box moves the policy at once
  $('#main').addEventListener('change', function (e) {
    var el = e.target;
    var svt = el.getAttribute && el.getAttribute('data-svtype');
    if (svt) { if (state.newer) return; var mq = store.setServicingType(state, svt, el.value); if (mq) { cur = schema.blockOfQuote[mq.kind]; check.settleAll(state); dirty = true; onDisk = false; touch(); redraw(); toast('Moved to ' + schema.blocksById[cur].title + '.', 3000); } return; }          // round 2.0: the type of servicing decides the block (a bare Serv quote's direction is the adviser's to correct)
    var svp = el.getAttribute && el.getAttribute('data-svpol');
    if (svp) { if (state.newer) return; store.setOnPolicy(state, svp, el.value); check.settleAll(state); dirty = true; onDisk = false; touch(); redraw(); return; }          // round 2.0: the ONE current policy a servicing quote is about
    var dcr = el.getAttribute && el.getAttribute('data-declinereason');
    if (dcr) { if (state.newer) return; store.setDeclineReason(state, dcr, el.value); dirty = true; onDisk = false; touch(); redraw(); return; }          // item 4c: the adviser's own reason for the decline
    var uwr = el.getAttribute && el.getAttribute('data-uwreason');
    if (uwr) { if (state.newer) return; store.setUwReason(state, uwr, el.value); check.settleAll(state); dirty = true; onDisk = false; touch(); redraw(); return; }          // the adviser's own reason for the loadings: it is his word, a later e-mail never replaces it
    var pick = el.getAttribute && el.getAttribute('data-replpick'), sec = el.getAttribute && el.getAttribute('data-second'), ans = el.getAttribute && el.getAttribute('data-replans');
    if (pick || sec || ans) {                                                                                  // the adviser's answers about a quote (round 1.1): never a check of the quote's figures
      if (state.newer) return;
      if (pick) { var pp = pathOf(pick); store.toggleReplaced(state, pp[0], pp[1], el.checked); } else if (sec) store.setSecond(state, sec, el.checked); else store.setRepl(state, ans, el.value);
      dirty = true; onDisk = false; touch(); redraw(); return;
    }
    var p = el.getAttribute('data-p'); if (!p) return;
    var sm = el.tagName === 'SELECT' && /^(blocks\.\w+\.quotes\.\d+)\.status$/.exec(p);
    if (sm) { store.setStatus(state, sm[1], el.value); dirty = true; onDisk = false; touch(); redraw(); var au = autoNote(store.takeAuto()); if (!au) warnAcceptance(sm[1]); toHistory(sm[1]); return; }          // Accepted goes to underwriting by itself
    var um = el.tagName === 'SELECT' && /^(blocks\.\w+\.quotes\.\d+)\.uw$/.exec(p);
    if (um) { store.setUw(state, um[1], el.value || null); dirty = true; onDisk = false; touch(); redraw(); toHistory(um[1]); return; }
    var bm = el.tagName === 'SELECT' && /^(blocks\.policies\.items\.\d+)\.brokerRecord$/.exec(p);
    if (bm) { store.setBrokerRecord(state, bm[1], el.value); dirty = true; onDisk = false; touch(); redraw(); return; }
    if (el.tagName === 'SELECT') { typed(el); if (/\.status$|\.requested$|\.wr$|\.uw$|\.terms\.loadings\.\d+\.kind$/.test(p)) { touch(); redraw(); if (/\.uw$/.test(p)) warnAcceptance(p.replace(/\.uw$/, '')); return; } }
    if (el.tagName === 'INPUT' && /\.brokerChangedDate$/.test(p)) { typed(el); touch(); redraw(); return; }
    if (el.tagName === 'INPUT' && /\.terms\.(loadings|exclusions)\.\d+\./.test(p)) { touch(); redraw(); return; }
    if (el.tagName === 'INPUT' && /\.quotes\.\d+\.premium$/.test(p) && (store.pathGet(state, p.replace(/\.premium$/, '')) || {}).counterOf) { check.settleAll(state); touch(); redraw(); return; }          // a premium typed on a counter offer quote is the adviser's check of the figure (the letter's figure follows it): the warning and the premium line are drawn again
    var k = el.getAttribute('data-k'), v = store.pathGet(state, p);
    if (el.tagName === 'INPUT') { el.value = dispIn(v, k, p); el.classList.toggle('isna', v === 'N/A' || v === 'Not found'); }
    if (el.tagName === 'INPUT' && /\.lines\.\d+\.(life|lsd)\.monthly$/.test(p)) needLabel(el, p);          // Studio 3.10.3 (item 1c): the red label goes as soon as the box holds a figure
    touch(); paintComputed(); paintStatuses();
  });
  $('#main').addEventListener('click', function (e) {                                                      // a View button opens the document inside the page (also in a read-only file)
    var vbn = e.target.closest && e.target.closest('[data-vw]'); if (!vbn) return;
    e.preventDefault(); e.stopPropagation(); if (!vbn.disabled && OV.view) OV.view.open(vbn.getAttribute('data-vw'), vbn, 'studio');
  }, true);
  $('#main').addEventListener('click', function (e) {
    var t = e.target.closest('[data-whydraftok],[data-reasondraftok],[data-whyedit],[data-whycancel],[data-whysave],[data-whyclear],[data-whyok],[data-openall],[data-tchoice],[data-texp],[data-tread],[data-jointself],[data-confirmdecline],[data-appq],[data-delpol],[data-delsched],[data-undosched],[data-see],[data-accept],[data-addq],[data-addp],[data-del],[data-undo],[data-block],[data-replace],[data-upi],[data-addguide],[data-delguide],[data-upc],[data-addterm],[data-delterm],[data-addcounter],[data-confirmterms],[data-reasonok],[data-gocounter],[data-revive]'); if (!t) return;
    if (t.hasAttribute('data-block')) { closeAll(); cur = t.getAttribute('data-block'); drawNav(); drawMain(true); refreshChrome(); window.scrollTo({ top: 0 }); return; }
    /* Studio 3.5: the old Use buttons are gone */
    if (t.hasAttribute('data-appq')) { openApplication(t.getAttribute('data-appq')); return; }          // Studio 4.0
    if (t.hasAttribute('data-openall')) { var oaP = t.getAttribute('data-openall').split('|'), oaYes = oaP[1] === '1'; (oaP[0] === 'biz' ? calc.bizEntries(state) : calc.policies(state)).forEach(function (en) { openSet[en.item.id] = oaYes; }); drawMain(); return; }
    if (t.hasAttribute('data-see')) { var sk = t.getAttribute('data-see'); openSet[sk] = !isOpen(sk); drawMain(); return; }
    if (t.hasAttribute('data-tchoice')) { var tc = t.getAttribute('data-tchoice').split('|'), tpi = polIdxById(tc[0]); if (tpi >= 0) { store.setTermsChoice(state, 'blocks.policies.items.' + tpi, tc[1]); touch(); redraw(); } return; }          /* Studio 3.10.9 (item 6) */
    if (t.hasAttribute('data-texp')) { var tk = 'texp:' + t.getAttribute('data-texp'); openSet[tk] = !openSet[tk]; drawMain(); return; }
    if (t.hasAttribute('data-tread')) { readTermsFromSchedule(t.getAttribute('data-tread')); return; }
    if (t.hasAttribute('data-gocounter')) { var gc = pathOf(t.getAttribute('data-gocounter')); cur = gc[0]; drawNav(); drawMain(true); refreshChrome(); var gel = document.querySelector('[data-counter="' + gc[1] + '"]'); if (gel && gel.scrollIntoView) gel.scrollIntoView({ block: 'center' }); return; }
    if (state.newer) return;
    if (t.hasAttribute('data-whyedit')) { var we = store.pathGet(state, t.getAttribute('data-whyedit')); if (we) { whyEditing = we.id; redraw(); var ta = document.querySelector('[data-whyta="' + t.getAttribute('data-whyedit') + '"]'); if (ta) ta.focus(); } return; }          // Studio 3.10.59 (item 1)
    if (t.hasAttribute('data-whycancel')) { whyEditing = null; redraw(); return; }
    if (t.hasAttribute('data-whysave')) { var wp = t.getAttribute('data-whysave'), wq = store.pathGet(state, wp), wt = document.querySelector('[data-whyta="' + wp + '"]'); if (wq && wt) { if (wt.value !== wq.why) delete wq.whySrc; wq.why = /\S/.test(wt.value) ? wt.value : ''; calc.whyMark(state, wq); } whyEditing = null; touch(); redraw(); return; }
    if (t.hasAttribute('data-whyclear')) { var wc = store.pathGet(state, t.getAttribute('data-whyclear')); if (wc) { wc.why = ''; delete wc.whySrc; calc.whyMark(state, wc); } whyEditing = null; touch(); redraw(); return; }
    if (t.hasAttribute('data-whydraftok') || t.hasAttribute('data-reasondraftok')) { var dk = t.hasAttribute('data-whydraftok'), dq = store.pathGet(state, t.getAttribute(dk ? 'data-whydraftok' : 'data-reasondraftok')), ds = dq && dq[dk ? 'whySrc' : 'reasonSrc']; if (ds && typeof ds === 'object') ds.st = 'confirmed'; dirty = true; onDisk = false; touch(); redraw(); return; }          // Studio 3.10.64: Paul's tick
    if (t.hasAttribute('data-whyok')) { var wk = store.pathGet(state, t.getAttribute('data-whyok')); if (wk) calc.whyMark(state, wk); touch(); redraw(); return; }
    if (t.hasAttribute('data-revive')) { var rq = store.pathGet(state, t.getAttribute('data-revive')); if (rq) { rq.status = 'pending'; rq.uw = null; } touch(); redraw(); return; }          // Studio 2.5: a quote sent to History by mistake comes back as a proposal
    if (t.hasAttribute('data-addcounter')) { addCounter(t.getAttribute('data-addcounter')); return; }
    if (t.hasAttribute('data-jointself')) { var js = t.getAttribute('data-jointself').split('|'); if (store.setJointSelf(state, js[0], js[1])) { check.settleAll(state); touch(); redraw(); } return; }
    if (t.hasAttribute('data-confirmdecline')) { if (store.confirmDecline(state, t.getAttribute('data-confirmdecline'))) { touch(); redraw(); } return; }
    if (t.hasAttribute('data-reasonok')) { if (reasonOk(t.getAttribute('data-reasonok'))) { check.settleAll(state); touch(); redraw(); } return; }          /* Studio 3.10.41 */
    if (t.hasAttribute('data-confirmterms')) { if (store.confirmTerms(state, t.getAttribute('data-confirmterms'))) { check.settleAll(state); touch(); redraw(); } return; }
    if (t.hasAttribute('data-addterm')) { var at2 = pathOf(t.getAttribute('data-addterm')); store.addTerm(state, at2[0], at2[1]); touch(); redraw(); return; }
    if (t.hasAttribute('data-delterm')) { var dt = pathOf(t.getAttribute('data-delterm')); store.removeTerm(state, dt[0], dt[1], +dt[2]); touch(); redraw(); return; }
    if (t.hasAttribute('data-accept') && /^blocks\.policies\.items\.\d+$/.test(t.getAttribute('data-accept'))) { var apo = store.pathGet(state, t.getAttribute('data-accept')); if (apo && !apo.policyType && calc.policyTypeOf(state, apo)) apo.policyType = calc.policyTypeOf(state, apo); }          // Studio 3.10 (item 11): Paul's tick fixes the type the page filled
    if (t.hasAttribute('data-accept')) { var ap = t.getAttribute('data-accept'), ao = store.pathGet(state, ap), aps = ao && typeof ao === 'object' ? rowProblems(ao) : []; store.accept(state, ap); if (aps.length) { aps.forEach(function (x) { store.acceptCheck(state, check.checkKey(x)); }); touch(); redraw(); return; } touch(); paintStatuses(); return; }          /* Studio 3.5.3: a tick on a row a check names accepts that check too */
    if (t.hasAttribute('data-upc')) { fromClientFolder(t.getAttribute('data-upc')); return; }
    if (t.hasAttribute('data-replace')) { var rp = pathOf(t.getAttribute('data-replace')); pending = { block: rp[0], replaces: rp[1] }; $('#docOne').click(); return; }
    if (t.hasAttribute('data-upi')) { var ui = pathOf(t.getAttribute('data-upi')); pending = { block: ui[1], target: store.pathGet(state, ui[0]) }; $('#docOne').click(); return; }
    if (t.hasAttribute('data-addguide')) { var go = store.pathGet(state, t.getAttribute('data-addguide')); if (!go) return; if (go.cmp || go.cmpFile) { toastBad((go.kind ? 'This quote' : 'This policy') + ' already has its change moment pay-out guide (CP ' + (digits(go.cmp && go.cmp.number) || ownGuideNo(go)[0] || '?') + '). Remove it first.'); return; } pending = { block: 'cmp', owner: go, quote: go, guide: true }; $('#docOne').click(); return; }
    if (t.hasAttribute('data-delguide')) { if (!window.confirm('Remove this change moment pay-out guide and its whole block?')) return; var dg = store.pathGet(state, t.getAttribute('data-delguide')); if (dg) { dg.cmp = null; delete dg.cmpFile; delete dg.cmpWhy; } touch(); drawMain(); return; }
    if (t.hasAttribute('data-addq')) { var nq = store.madeByHand(store.addQuote(state, t.getAttribute('data-addq'))); openSet[nq.id] = true; touch(); drawMain(); var cards = document.querySelectorAll('.qcard'); if (cards.length) cards[cards.length - 1].scrollIntoView({ block: 'start' }); return; }
    if (t.hasAttribute('data-addp')) { var np = store.newProposed(); state.blocks.proposed.items.push(np); openSet[np.id] = true; touch(); drawMain(); return; }
    if (t.hasAttribute('data-delpol')) { var dp = t.getAttribute('data-delpol'); store.setRemoved(state, dp, true); markRemoved(dp); touch(); drawMain(); return; }          // Studio 3.10 (item 8)
    if (t.hasAttribute('data-delsched')) { var ds = t.getAttribute('data-delsched'), sn = store.removeSchedule(state, ds); if (sn) { schedUndo[ds] = sn; markRemoved(ds + '.schedule'); touch(); drawMain(); } return; }
    if (t.hasAttribute('data-undosched')) { var us = t.getAttribute('data-undosched'); if (store.restoreSchedule(state, us, schedUndo[us])) { delete schedUndo[us]; delete recent[us + '.schedule']; touch(); drawMain(); } return; }
    if (t.hasAttribute('data-del')) {
      var path = t.getAttribute('data-del'), o = store.pathGet(state, path);
      if (o && /\.quotes\.\d+$/.test(path) && !window.confirm('Remove this quote? You can bring it back with Undo for about 10 seconds.')) return;
      store.setRemoved(state, path, true); markRemoved(path); touch(); drawMain(); return;
    }
    if (t.hasAttribute('data-undo')) { var up = t.getAttribute('data-undo'); store.setRemoved(state, up, false); delete recent[up]; touch(); drawMain(); }
  });
  $('#nav').addEventListener('click', function (e) { var b = e.target.closest('[data-block]'); if (b) { var cn = e.target.closest('[data-ecnt]'); closeAll(); cur = b.getAttribute('data-block'); chkOpen = cn && +cn.getAttribute('data-n') ? cur : null; drawNav(); drawMain(true); refreshChrome(); } });          // Studio 3.5.2 (item 2): a click on the count opens the list
  $('#main').addEventListener('click', function (e) {
    var ok = e.target.closest('[data-chkok]'); if (ok) { e.stopPropagation(); var n = acceptKeys(ok.getAttribute('data-chkok'), true); touch(); redraw(); toast(n === 1 ? 'Accepted: it stays in the Checks panel as accepted by Paul.' : n + ' checks accepted: they stay in the Checks panel as accepted by Paul.', 3500); return; }
    var g = e.target.closest('[data-chkgo]'), x = e.target.closest('[data-chkclose]'), r = e.target.closest('[data-chkrow]');
    if (x) { chkOpen = null; var pc = document.querySelector('#main .pgchecks'); if (pc) pc.remove(); return; }
    if (g) { goChkRow(g.getAttribute('data-chkgo')); return; }
    if (r) { e.stopPropagation(); toast(r.getAttribute('title'), 6000); }
  });
  $('#checks').addEventListener('click', function (e) { var ak = e.target.closest('[data-chkok],[data-chkundo]'); if (ak) { acceptKeys(ak.getAttribute('data-chkok') || ak.getAttribute('data-chkundo'), ak.hasAttribute('data-chkok')); touch(); redraw(); return; } var b = e.target.closest('[data-jump]'); if (b) { closeAll(); cur = b.getAttribute('data-jump'); drawNav(); drawMain(true); refreshChrome(); } });
  $('#checks').addEventListener('toggle', function (e) { if (e.target && e.target.matches && e.target.matches('details')) { if (e.target.matches('.chkall')) checksOpen = e.target.open; else if (e.target.matches('details.allchecks')) checksInner = e.target.open; } }, true);
  $('#btnAgree').addEventListener('click', function () { var n = store.acceptAll(state); touch(); redraw(); toast(n + (n === 1 ? ' row' : ' rows') + ' marked as checked.'); });
  [['sVerifyBox', 'check'], ['sEmptyBox', 'waiting']].forEach(function (p) {
    var el = document.getElementById(p[0]); if (!el) return;
    el.addEventListener('click', function () { goPending(p[1]); });
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goPending(p[1]); } });
  });
  $('#btnSave').addEventListener('click', function () { saveJson(false); });
  var hbo = $('#btnHistory'); if (hbo) hbo.addEventListener('click', function () { if (window.FF && FF.review) FF.review.showHistory(document, state, 'Changes in this overview'); });
  $('#btnSaveAs').addEventListener('click', function () { saveJson(true); });
  $('#btnPdf').addEventListener('click', savePdf);
  $('#btnPreview').addEventListener('click', previewPdf);
  $('#btnFolders').addEventListener('click', function () { FF.foldersUI.connect().then(function () { drawMeta(); if (OV.view) { OV.view.forget(); OV.view.paint(); } }); });
  if (window.FF && FF.foldersUI) FF.foldersUI.init(function () { drawMeta(); paintView(); });                // when the connected folders are known the View buttons say so
  $('#btnNew').addEventListener('click', newOverview);
  $('#btnReview').addEventListener('click', newReview);
  $('#btnOpen').addEventListener('click', chooseFile);
  $('#btnLoad').addEventListener('click', chooseFactFind);
  $('#btnReadFolder').addEventListener('click', loadFromClientFolder);
  $('#btnSettings').addEventListener('click', openSettings);
  function rereadDocs() { rereadAll = true; loadFromClientFolder(); }          // Studio 3.9.2: More > Re-read all documents, and the Re-read button of "Terms not read yet"
  $('#btnReread').addEventListener('click', rereadDocs);
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-act="reread"]'); if (b && !b.closest('#pres')) { e.preventDefault(); rereadDocs(); } });
  $('#btnCheck').addEventListener('click', function () { checksOpen = false; checksInner = false; check.settleAll(state); checkPass({ explicit: true }); });
  $('#main').addEventListener('input', function (e) { var t = e.target; if (t && t.getAttribute && t.getAttribute('data-bre-text')) breText[t.getAttribute('data-bre-text')] = t.value; if (t && t.getAttribute && t.getAttribute('data-uw-text')) uwText[t.getAttribute('data-uw-text')] = t.value; });
  $('#main').addEventListener('toggle', function (e) { var d = e.target; if (d && d.getAttribute && d.getAttribute('data-keep')) keepOpen[d.getAttribute('data-keep')] = d.open; }, true);          // a fold stays the way it was left when the page is drawn again
  $('#main').addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-uw-read]'); if (b && !state.newer) readUwEmail(b.getAttribute('data-uw-read'), null); var f = e.target.closest && e.target.closest('[data-uwfile]'); if (f && !state.newer) { uwPending = f.getAttribute('data-uwfile'); $('#docMail').click(); } });
  $('#docMail').addEventListener('change', function (e) { var f = e.target.files[0], id = uwPending; e.target.value = ''; uwPending = null; if (f && id) readUwEmail(id, f); });
  $('#main').addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-pick]'); if (!b || state.newer) return;
    var x = b.getAttribute('data-pick').split('|'), it = store.pathGet ? store.pathGet(state, x[0]) : null; if (!it) return;
    var src = x[2] === 'doc' ? it.docv : it.ffv, v = src && src.v ? src.v[x[1]] : null; if (!calc.isNum(v)) return;
    it[x[1]] = v; it.st = 'confirmed'; it.by = 'person';
    if (x[1] === 'gross' || x[1] === 'value') { var vs = x[2] === 'doc' ? { kind: it.docv.kind || 'schedule', date: it.docv.date || null, file: it.docv.file || '', page: it.docv.page || null } : { kind: 'factfind', date: it.ffv.date || null, file: it.ffv.file || '', page: null }; if (x[1] === 'gross') { it.valueSource = vs; it.valueDate = vs.date; } else { it.src = Object.assign({}, it.src || {}, vs); it.statementDate = vs.date || it.statementDate; } }
    touch(); redraw(); toast('Used ' + (x[2] === 'doc' ? 'the document\u2019s' : 'the Fact Find\u2019s') + ' figure, ' + R(v) + ': marked as checked by you.', 6000);
  });
  $('#main').addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-bre-read]'); if (b) readPastedEmail(b.getAttribute('data-bre-read')); });
  $('#docIn').addEventListener('change', function (e) { var fs = [].slice.call(e.target.files); e.target.value = ''; if (fs.length) ingest(fs, {}); });
  $('#docOne').addEventListener('change', function (e) { var f = e.target.files[0], o = pending || {}; e.target.value = ''; pending = null; if (!f) return; if (o.guide) { addGuide(f, o.owner); return; } ingest([f], o); });
  /* Studio 3.5.1 (Paul 16:21): Add guide: one document, read whole; refused in red when the quote has one already, when the guide's Cover Proposal number is another, or when it cannot be read */
  function addGuide(f, owner) {
    return intakeOne(f, { block: 'cmp', owner: owner, quote: owner }).then(function (r) {
      if (r.bad) { toastBad(r.msg); return; }
      check.settleAll(state); touch(); redraw(); toast(r.msg, 7000);
    }, function (e) { toastBad('The guide could not be added: ' + ((e && e.message) || 'an error') + '.'); });
  }
  /* the More menu closes after a click on one of its buttons, on a click outside it and on Escape; the toast's link opens Settings */
  var more = $('#moreMenu');
  document.addEventListener('click', function (e) { if (more.open && (!more.contains(e.target) || (e.target.closest && e.target.closest('.ofmenu button')))) more.open = false; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && more.open) more.open = false; });
  $('#toast').addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-toastlink]'); if (!b) return; var f = toastActs[+b.getAttribute('data-toastlink') || 0]; if (f) { $('#toast').hidden = true; f(); } });
  $('#fileIn').addEventListener('change', function (e) { var f = e.target.files[0]; e.target.value = ''; if (f) openFile(f, null); });
  $('#ffIn').addEventListener('change', function (e) { var f = e.target.files[0]; e.target.value = ''; if (f) { var r = new FileReader(); r.onload = function () { fillFactFind(r.result, f.name); }; r.readAsText(f); } });
  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- start: a blank overview. Unsaved work from last time is offered back; the client the adviser came from (the Fact Find's hand-over) fills it, as for the two applications. ---------- */
  var restored = null, restoredBase = '';
  try { if (localStorage.getItem(DRAFT_KEY + '-dirty') === '1') restored = loadDraft(); } catch (e) { restored = null; }
  try { restoredBase = restored ? (localStorage.getItem(DRAFT_KEY + '-file') || '') : ''; } catch (e) { restoredBase = ''; }
  state = store.blank();
  if (restored) draftHold = true; else rememberHandle(null);
  window.OV.app = { setQuoteStatus: setQuoteStatus, saveOverviewOnly: saveOverviewOnly, openText: openText, get fileName() { return fileHandle ? fileHandle.name : ""; }, get linkedFactFind() { return ffHandle ? ffHandle.name : ''; }, get dirty() { return dirty; }, linkFactFindText: function (t, n) { return fillFactFind(t, n, true); }, get ffText() { return ffText; }, saveFactFindText: saveFactFindText, linkFactFindHandle: function (h) { return h.getFile().then(function (f) { return f.text(); }).then(function (t) { ffHandle = h; fillFactFind(t, h.name, true); return t; }); }, save: function () { return saveJson(false); }, get ffHandle() { return ffHandle; }, get state() { return state; }, makePdf: makePdf, ingest: ingest, cancelEnds: cancelEnds, redraw: redraw, setState: function (s) { closeAll(); state = s; redraw(); }, fillFactFindText: function (t, n) { var rep = store.fillFromFactFind(state, t, n); touch(); redraw(); return rep; }, go: function (b) { cur = b; drawNav(); drawMain(true); refreshChrome(); },
    openApplication: openApplication, closeApplication: closeApplication, setFFText: function (t, name) { ffText = t; if (name && state.factFind) state.factFind.file = name; },
    askPolicyTypes: askPolicyTypes, setPolicyType: setPolicyType, openAll: function (yes) { openDefault = yes !== false; allOpen = yes !== false; keepOpen = {}; openSet = {}; drawMain(); }, isOpen: isOpen, aiOn: aiOn, lastLog: function () { return lastLog.slice(); }, lastScan: function () { return lastScan; }, checkPass: checkPass, get last() { return last; }, uniqueFiles: uniqueFiles };           // every item open (or folded) at once: for the tests of the older layout; the page itself starts folded
  redraw();
  var HO = null, HF = window.FF && FF.handover;
  if (HF) { HF.bindMenu(document); HO = HF.wants(window) ? (HF.take ? HF.take(HF.KEY) : (HF.peek() || (HF.peekWho && HF.peekWho(HF.KEY) ? { who: HF.peekWho(HF.KEY).who, text: null, name: '' } : null))) : null;          /* Studio 3.10.11 (item 7, Paul 10/12 09:37): the full hand-over only when it is for the client the Fact Find last named (else that client from the folder); read once */ HF.stripFlag(window); }          // 3.6.1: when the full hand-over did not fit in the browser, who it was for still came through
  var ofm = $('#otherForms'); if (ofm) ofm.addEventListener('click', handOver, true);          // Studio 3.0 (spec 13.1): every form opens THIS client
  function hoWho(ho) { return [ho.who && ho.who.fname, ho.who && ho.who.sname].filter(Boolean).join(' ') || 'the client'; }
  /* Studio 3.6 (linked opening, Paul 03/12/2026): from the Fact Find's Other forms the page opens THIS client's newest overview from the folder at once (no picker), links the client's current Fact Find, and when that Fact Find is next year's
     review (Start next review) and the overview is last year's, the next overview is started from it. With no overview yet, a new one is filled from the Fact Find. An unsaved overview of the SAME client kept in the browser is an old draft: not offered. */
  function openLinked(ho) {
    var FU = window.FF && FF.foldersUI, who = ho.who || {}, hj = null; try { hj = JSON.parse(ho.text); } catch (e) { hj = null; }
    var ffYear = hj && hj.review && +hj.review.year;
    var fresh = function () { if (!ho.text) { state.header.fname = state.header.fname || who.fname || ''; state.header.sname = state.header.sname || who.sname || ''; redraw(); return linkFactFind(false); } fillFactFind(ho.text, ho.name || 'the Fact Find on screen', true); return linkFactFind(false); };
    if (!FU || !FU.overviewFile || !who.sname) return fresh();
    return FU.overviewFile({ sname: who.sname, fname: who.fname }, false).then(function (r) {
      if (!r || !r.text) return fresh();
      openText(r.text, r.name, r.handle);
      return linkFactFind(false).then(function () {
        if (ffYear && +schema.yearOf(state) < ffYear && !state.newer) {
          var nr = store.startReview(state, schema.todayDMY(), ffYear); closeAll(); state = nr.state; fileHandle = null; fileBase = ''; rememberHandle(null); dirty = true; onDisk = false; cur = CLIENT; saveDraft(); redraw();
          toast('The Fact Find is next year\u2019s review, so the next overview is started from ' + r.name + ' (last year\u2019s quotes kept as History). Save it to make its own file.', 10000);
          return linkFactFind(false);
        }
      });
    }, function () { return fresh(); });
  }
  var sameAsHO = function (r) { return !!(HO && r && r.header && (HF.sameClient(HO.who, r.header.fname, r.header.sname) || (FS && FS.sameWho(HO.who, ovWho(r))))); };          // 3.6.1: the surname and the first name's first word are enough (one client typed two ways is one client)
  if (HO && restored && sameAsHO(restored)) { restored = null; draftHold = false; rememberHandle(null); }          // the same client's old draft: the folder's file is newer (never offered when opened from the Fact Find)
  /* Studio 3.6.1 (Paul, 03/12/2026): on opening and on Refresh the NEWER of the overview's file and the browser draft wins; a draft whose last change is older than the file's last save is not offered (the file is opened) */
  if (restored && FS && !HO) {
    var odrec = FS.savedAt('overview', ovWho(restored));
    if (FS.decide(draftAt(), odrec) === 'file') { var oStale = restored, oStaleBase = restoredBase; restored = null; openNewerOv(ovWho(oStale), odrec, oStale, oStaleBase); }
  }
  function openNewerOv(who, rec, stale, staleBase) {
    var FU = window.FF && FF.foldersUI, by = FS.byText(rec.by), at = FS.timeText(rec.at);
    var fall = function () { askRestore(stale, staleBase, 'The client\u2019s overview was saved at ' + at + ', after these changes, but the page could not open that file from the connected folders. These changes are OLDER than it: restore them only if you know they are needed. '); };
    if (!FU || !FU.overviewFile) return fall();
    FU.overviewFile({ sname: who.sname, fname: who.fname }, false).then(function (r) {
      if (!r || !r.text) return fall();
      draftHold = false; openText(r.text, r.name, r.handle); loadedAt = syncSeen = rec.at; autoLink();
      toast('Opened ' + r.name + ': it was saved at ' + at + ' (by ' + by + '), after the unsaved changes this browser kept (those older changes are not used).', 9000);
    }, fall);
  }
  if (HO && !restored) openLinked(HO);
  if (restored) askRestore(restored, restoredBase, '');
  function askRestore(restored, restoredBase, note) {
    var who = store.clientName(restored) || 'the last client', rd = document.createElement('dialog'), ffWho = HO ? hoWho(HO) : '', other = !!HO && !sameAsHO(restored);
    rd.id = 'restoreDraft';
    rd.innerHTML = '<h2>Unsaved changes found</h2><p class="help">' + (other ? 'You came here from the Fact Find for ' + esc(ffWho) + ', but the last overview, for ' + esc(who) + ', had changes that were not saved. Which do you want? Starting a new overview for ' + esc(ffWho) + ' throws those changes away.' :
      'The last overview, for ' + esc(who) + ', had changes that were not saved. Restore them, or start a new overview? Starting a new one throws those changes away.') + '</p><div class="dlg-actions"><button class="btn ghost small" id="restoreNew" type="button">' +
      (other ? 'Start a new overview for ' + esc(ffWho) : 'Start a new overview') + '</button><span class="grow"></span><button class="btn small" id="restoreYes" type="button">Restore ' + esc(who) + '</button></div>';
    document.body.appendChild(rd);
    rd.addEventListener('cancel', function (e) { e.preventDefault(); });
    rd.querySelector('#restoreYes').addEventListener('click', function () {
      closeAll(); state = restored; check.settleAll(state); fileBase = restoredBase; dirty = true; onDisk = false; draftHold = false; loadedAt = syncSeen = Math.max(draftAt(), loadedAt); rd.close(); rd.remove(); recallHandle().then(function (h) { if (h && fileBase) fileHandle = h; });
      redraw(); toast('Restored your unsaved changes for ' + who + '.'); if (HO && !other) openLinked(HO);
    });
    rd.querySelector('#restoreNew').addEventListener('click', function () { draftHold = false; rd.close(); rd.remove(); rememberHandle(null); saveDraft(); redraw(); if (HO) openLinked(HO); });
    rd.showModal(); rd.querySelector('#restoreYes').focus();
  }
  /* Studio 3.6.1: a save of this client in another tab is shown here by itself. The overview saved in another Studio tab is opened; the Fact Find saved on the Fact Find page is linked again (what the client says flows in).
     With unsaved changes here a bar says so ("Updated by the Fact Find - reload") and nothing changes until the adviser clicks. A tab shown again catches a save it did not hear about. */
  function syncCheck() {
    if (!FS) return; var w = ovWho();
    var o = FS.savedAt('overview', w); if (o && o.tab !== FS.TAB) syncFrom(Object.assign({ who: w, kind: 'overview' }, o));
    var f = FS.savedAt('factfind', w); if (f && f.tab !== FS.TAB) syncFrom(Object.assign({ who: w, kind: 'factfind' }, f));
  }
  function syncFrom(rec) {
    if (!FS.sameWho(rec.who, ovWho()) || draftHold) return;
    /* Studio 3.10.18 (item p): only a real save of THIS client made in another tab AFTER this page opened (or loaded) the client; never while a Load reads; never an earlier session's record found on focus */
    if (rec.kind === 'overview') {
      if (!FS.wants(rec, { openedAt: loadedAt, seen: syncSeen, loading: loading > 0 })) return; syncSeen = rec.at;
      var go = function () { reloadOv(rec); };
      if (dirty) { FS.bar(document, rec, 'This client\u2019s overview', go); return; } go(); return;
    }
    if (rec.kind === 'factfind') {
      if (!FS.wants(rec, { openedAt: Math.max(loadedAt, ffSeen), seen: ffSeen, loading: loading > 0 })) return; ffSeen = rec.at;          // the Fact Find: opened when linked
      var relink = function () { if (rec.handle && rec.handle.getFile) ffHandle = rec.handle; linkFactFind(false).then(function (r) { if (r) toast('Updated by ' + FS.byText(rec.by) + ': ' + r.name + ' was saved there at ' + FS.timeText(rec.at) + ' and is linked here again.', 8000); }); };
      if (dirty) { FS.bar(document, rec, 'This client\u2019s Fact Find', relink); return; } relink();
    }
  }
  function reloadOv(rec) {
    var FU = window.FF && FF.foldersUI, w = ovWho(), by = FS.byText(rec.by), at = FS.timeText(rec.at);
    var viaHandle = rec.handle && rec.handle.getFile ? rec.handle.getFile().then(function (f) { return f.text(); }).then(function (t) { return { text: t, name: rec.handle.name, handle: rec.handle }; }) : Promise.reject(new Error('no file'));
    viaHandle.catch(function () { return FU && FU.overviewFile ? FU.overviewFile({ sname: w.sname, fname: w.fname }, false) : null; }).then(function (r) {
      if (!r || !r.text) { toast('This client\u2019s overview was saved at ' + at + ' in another tab, but this page could not open it: use Open\u2026', 9000); return; }
      openText(r.text, r.name, r.handle); loadedAt = syncSeen = Math.max(rec.at, loadedAt); var sb = document.getElementById('syncBar'); if (sb) sb.remove();
      toast('Updated by ' + by + ' in another tab: ' + r.name + ' was saved there at ' + at + ' and is shown here.', 8000);
    }, function () { toast('This client\u2019s overview was saved at ' + at + ' in another tab, but this page could not open it: use Open\u2026', 9000); });
  }
  if (FS) {
    FS.listen(syncFrom);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') syncCheck(); });
    window.addEventListener('focus', syncCheck);
  }
  window.OV.app.syncCheck = syncCheck;
})();
