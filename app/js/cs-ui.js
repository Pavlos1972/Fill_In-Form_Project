/* The Investment Application screen: draws the form from cs-schema.js, keeps the answers in cs-store.js, saves and reopens files, loads the client from a Fact Find, makes the PDF. */
(function () {
  var FF = window.FF, CS = window.CS, util = FF.util, schema = CS.schema, store = CS.store, check = CS.check;
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var DRAFT_KEY = 'wr-capture-sheet-draft';

  var state, cur = schema.pages[0].id, fileHandle = null, ffHandle = null, srHandle = null, forceNormal = false, lastFolder = null, fileBase = '', dirty = false, onDisk = true, lastSaved = null, toastTimer = null, draftHold = false, last = { missing: [], problems: [] };

  /* ---------- drafts and saving (the Fact Find's way: a safety copy in the browser while work is unsaved, removed once a file is saved and read back) ---------- */
  function saveDraft() {
    if (draftHold) return;
    try {
      if (!dirty && onDisk) { localStorage.removeItem(DRAFT_KEY); localStorage.removeItem(DRAFT_KEY + '-file'); localStorage.setItem(DRAFT_KEY + '-dirty', '0'); return; }
      localStorage.setItem(DRAFT_KEY, store.toJSON(state)); localStorage.setItem(DRAFT_KEY + '-file', fileBase); localStorage.setItem(DRAFT_KEY + '-dirty', dirty ? '1' : '0');
    } catch (e) { /* storage unavailable */ }
  }
  function idb(fn) {
    return new Promise(function (resolve) {
      try {
        var rq = indexedDB.open('wr-capture-sheet', 1);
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

  function toast(msg, ms) {
    var t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, ms || 3500);
  }
  function download(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function pickerOptions(name, type, accept, id, startIn) {
    var o = { suggestedName: name, types: [{ description: type, accept: accept }] };
    if (startIn) o.startIn = startIn; else o.id = id;
    return o;
  }
  var lastWritten = null;                                                                  // what the last write was proved to be: { size, tries, checked }
  /* Chrome's "Save as" window where there is one, otherwise a plain download. With a remembered file it writes straight back to it. For a first Save (o.auto) the client's folder is looked for first
     (Folders…, folders.js and folders-ui.js): the file goes into the deal folder's Applications folder, or the normal Save window opens with the reason. */
  function writeFile(blob, name, type, ext, handle, id, startIn, o) {
    o = o || {}; lastWritten = null; if (!handle) lastFolder = null;                          // a straight rewrite of the same file keeps where it lives
    if (!window.showSaveFilePicker) { download(blob, name); return Promise.resolve(null); }
    var accept = {}; accept[blob.type] = [ext];
    var FU = window.FF && FF.foldersUI;
    var picker = function (start) { return window.showSaveFilePicker(pickerOptions(name, type, accept, id, start || startIn)); };
    var open;
    if (handle) {
      open = Promise.resolve(handle.requestPermission ? handle.requestPermission({ mode: 'readwrite' }) : 'granted').then(function (p) { if (p !== 'granted') throw new Error('Chrome did not allow changes to that file.'); return FU && FU.fitOpened ? FU.fitOpened(handle, folderInfo()) : { handle: handle }; });
    } else if (o.auto && FU && !forceNormal) {
      open = FU.open({ info: folderInfo(), name: name, hints: [ffHandle, srHandle].filter(Boolean), sibling: o.sibling || null, openedHandle: fileHandle, picker: picker, toast: toast, startedAt: Date.now(),
        retry: function () { forceNormal = true; $(ext === '.pdf' ? '#btnPdf' : '#btnSave').click(); } });          // the Save window needs a fresh click after a slow search: the toast's button comes back here
    } else {
      forceNormal = false;
      open = picker().then(function (h) { return { handle: h }; });
    }
    return open.then(function (x) {
      return util.writeVerified(x.handle, blob, { pdf: ext === '.pdf' }).then(function (r) { lastWritten = r; lastFolder = x.folder ? x.folder.label + (x.folder.shortened ? ', under the shorter name \u201c' + x.folder.shortened.to + '\u201d (the full name was too long for Windows)' : '') : (handle ? lastFolder : null); return x.folder && x.folder.old && FU ? FU.dropOld(x.folder).then(function (gone) { if (!gone) lastFolder += '; the old file \u201c' + x.folder.old + '\u201d could not be removed: delete it yourself, so there is only one'; return x.handle; }) : x.handle; },          // written, read back and, unless Chrome says NotFoundError (a path too long for Windows: it never works), tried again (util.writeVerified)
        function (e) { if (x.folder) FU.failed(x.folder); throw e; });                                                  // an empty file this save created in the client's folder is removed
    });
  }
  /* A write that failed even after util.writeVerified's tries. Cancel is silent. Anything else keeps the work (a copy is downloaded), and says plainly, for 20 seconds, what happened and what to do. */
  function saveFailed(e, blob, name) {
    if (!e || e.name === 'AbortError') return false;
    download(blob, name); toast(util.saveFailText(name, e, true), 20000);
    return true;
  }
  function currentBase() { return fileBase || store.baseFileName(state); }
  function readBack(h, text) {
    if (!h || !h.getFile) return Promise.resolve('unchecked');
    return h.getFile().then(function (f) { return f.text(); }).then(function (t) { return t === text ? 'ok' : 'different'; }, function () { return 'unchecked'; });
  }
  /* The draft in the browser is removed only once the file is on disk, read back and the same as what was written. */
  /* Studio 3.10.4 (Fix Skills chat, 08/12): Save never writes one client's file into another client's folder. A remembered file (the one opened or saved before) is used only when it is THIS client's (its folder, else the client in
     its name); otherwise it is let go and the Save finds this client's folder as a first Save does (or the Save window, with the reason). */
  function ownGuard() {
    var FU = window.FF && FF.foldersUI; if (!fileHandle || !FU || !FU.ownedBy) return Promise.resolve();
    return FU.ownedBy(fileHandle, folderInfo()).then(function (o) { if (o === 'no') { var h = fileHandle; fileHandle = null; fileBase = ''; lastFolder = null; rememberHandle(null); toast(FU.otherText(h), 9000); } }, function () { /* nothing known: as before */ });
  }
  function saveJson(forceAs) { return ownGuard().then(function () { return saveJsonNow(forceAs); }); }
  function saveJsonNow(forceAs) {
    var text = store.toJSON(state), blob = new Blob([text], { type: 'application/json' });
    writeFile(blob, currentBase() + '.json', 'Investment Application', '.json', forceAs ? null : fileHandle, 'capture-sheet-data', fileHandle, { auto: !forceAs }).then(function (h) {
      if (h) { fileHandle = h; fileBase = h.name.replace(/\.json$/i, ''); rememberHandle(h); }
      else if (!fileBase) fileBase = currentBase();
      return readBack(h, text).then(function (v) {
        if (v === 'different') { refreshChrome(); toast('The saved file does not match the form, so your work is still kept here. Try Save again.', 7000); return; }
        dirty = false; onDisk = v === 'ok'; lastSaved = new Date(); saveDraft(); refreshChrome(); toast(lastFolder ? 'Saved to ' + lastFolder + '. Wrong folder? Use Save as…' : 'Saved.', lastFolder ? 9000 : 0);
      });
    }).catch(function (e) { if (saveFailed(e, blob, currentBase() + '.json')) { if (!forceAs && fileHandle) { fileHandle = null; lastFolder = null; rememberHandle(null); } dirty = true; onDisk = false; saveDraft(); } refreshChrome(); });          // a file reference that failed is let go (the next Save asks where to save), and the work counts as UNSAVED with its draft kept: the folder copy may now be empty, even if nothing had changed since it was opened
  }
  function makePdf() { return CS.pdf.build(state); }
  function savePdf() { return ownGuard().then(savePdfNow); }
  function savePdfNow() {
    var blob = makePdf().output('blob');
    writeFile(blob, store.pdfFileName(state) + '.pdf', 'PDF document', '.pdf', null, 'capture-sheet-pdf', fileHandle, { auto: true, sibling: fileHandle })
      .then(function () { toast((lastWritten && lastWritten.checked ? 'PDF saved and checked (' + util.formatSize(lastWritten.size) + ').' : 'PDF saved.') + (lastFolder ? ' Saved in ' + lastFolder + '.' : ''), lastFolder ? 9000 : 0); drawMeta(); })
      .catch(function (e) { saveFailed(e, blob, store.pdfFileName(state) + '.pdf'); });
  }
  function previewPdf() {
    var blob = makePdf().output('blob'), url = URL.createObjectURL(blob), w = window.open(url, '_blank');
    if (!w) download(blob, store.pdfFileName(state) + '.pdf');
  }
  function openFile(file, handle) {
    var r = new FileReader();
    r.onload = function () {
      try {
        state = store.fromJSON(r.result); fileHandle = handle || null; lastFolder = null; fileBase = file.name.replace(/\.json$/i, '');
        dirty = false; onDisk = true; cur = schema.pages[0].id; rememberHandle(handle || null); saveDraft(); redraw(); toast('Opened ' + file.name);
      } catch (e) { toast(e.message || 'Could not open that file.', 6000); }
    };
    r.readAsText(file);
  }
  function chooseFile() {
    if (!window.showOpenFilePicker) { $('#fileIn').click(); return; }
    window.showOpenFilePicker({ id: 'capture-sheet-data', types: [{ description: 'Investment Application', accept: { 'application/json': ['.json'] } }] })
      .then(function (hs) { return hs[0].getFile().then(function (f) { openFile(f, hs[0]); }); })
      .catch(function (e) { if (e && e.name !== 'AbortError') toast('Could not open: ' + e.message); });
  }
  /* Load from Fact Find: the client's saved Fact Find file is read, never changed. */
  function loadFactFind(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var rep = store.loadFromFactFind(state, r.result, file.name);
        touch(); redraw();
        var bits = [];
        if (rep.loaded.length) bits.push(rep.loaded.length + (rep.loaded.length === 1 ? ' box' : ' boxes'));
        if (rep.children) bits.push(rep.children + (rep.children === 1 ? ' child' : ' children'));
        toast((bits.length ? 'Loaded ' + bits.join(' and ') + ' from the Fact Find. Check them with the client.' : 'Nothing new to load from that Fact Find.') + (rep.kept.length ? ' Left as typed: ' + rep.kept.join(', ') + '.' : ''), 8000);
      } catch (e) { toast(e.message || 'Could not read that Fact Find.', 6000); }
    };
    r.readAsText(file);
  }
  function chooseFactFind() {
    if (!window.showOpenFilePicker) { $('#ffIn').click(); return; }
    window.showOpenFilePicker({ id: 'fact-find-data', types: [{ description: 'Fact Find', accept: { 'application/json': ['.json'] } }] })
      .then(function (hs) { return hs[0].getFile().then(function (f) { ffHandle = hs[0]; loadFactFind(f); }); })
      .catch(function (e) { if (e && e.name !== 'AbortError') toast('Could not open: ' + e.message); });
  }
  /* Load from Short Risk file: the contact details, home address, bank and beneficiaries the client already gave on a saved Risk Application. */
  function loadShortRisk(file) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var rep = store.loadFromShortRisk(state, r.result, file.name);
        touch(); redraw();
        var bits = [];
        if (rep.loaded.length) bits.push(rep.loaded.length + (rep.loaded.length === 1 ? ' box' : ' boxes'));
        if (rep.rows) bits.push(rep.rows + (rep.rows === 1 ? ' beneficiary' : ' beneficiaries'));
        toast((bits.length ? 'Loaded ' + bits.join(' and ') + ' from the Risk Application. Check them with the client.' : 'Nothing new to load from that Risk Application.') + (rep.kept.length ? ' Left as typed: ' + rep.kept.join(', ') + '.' : ''), 8000);
      } catch (e) { toast(e.message || 'Could not read that Risk Application.', 6000); }
    };
    r.readAsText(file);
  }
  function chooseShortRisk() {
    if (!window.showOpenFilePicker) { $('#srIn').click(); return; }
    window.showOpenFilePicker({ id: 'short-risk-data', types: [{ description: 'Risk Application', accept: { 'application/json': ['.json'] } }] })
      .then(function (hs) { return hs[0].getFile().then(function (f) { srHandle = hs[0]; loadShortRisk(f); }); })
      .catch(function (e) { if (e && e.name !== 'AbortError') toast('Could not open: ' + e.message); });
  }
  function newApp() {
    if (dirty && !window.confirm('Start a new application? Changes you have not saved will be lost.')) return;
    state = store.blank(); fileHandle = null; ffHandle = null; srHandle = null; lastFolder = null; fileBase = ''; rememberHandle(null); dirty = false; onDisk = true; lastSaved = null; cur = schema.pages[0].id; saveDraft(); redraw();
  }

  /* ---------- drawing ---------- */
  function badge(st, target, opt) {
    var t = { empty: opt ? '' : 'to answer', preset: 'preset', confirmed: 'confirmed', verify: 'verify' }[st];
    if (!t) return '';
    var act = st === 'verify' ? ' data-accept="' + esc(target) + '" title="Click when the client has agreed"' : '';
    return '<button type="button" class="badge ' + st + '"' + act + ' tabindex="-1">' + t + '</button>';
  }
  function optionsHTML(o, v) {
    var list = o.slice(); if (v && list.indexOf(v) < 0) list.push(v);
    return '<option value="">&nbsp;</option>' + list.map(function (x) { return '<option' + (x === v ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('');
  }
  function inputHTML(attr, c, v, dl) {
    if (c.t === 'sel' && !c.free) return '<select ' + attr + '>' + optionsHTML(c.o, v) + '</select>';
    return '<input type="text" ' + attr + ' value="' + esc(v) + '"' + (c.o ? ' list="' + dl + '"' : '') + (c.hint ? ' placeholder="' + esc(c.hint) + '"' : (c.t === 'date' ? ' placeholder="dd/mm/yyyy"' : '')) + ' autocomplete="off">' +
      (c.o ? '<datalist id="' + dl + '">' + c.o.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' : '');
  }
  function fieldClass(f) {
    var b = state.f[f.id], bad = problemsFor(f.id).some(function (p) { return p.level === 'bad'; });
    return 'f s-' + b.st + (f.opt ? ' is-opt' : '') + (f.wide ? ' wide' : '') + (f.newrow ? ' newrow' : '') + (f.calc ? ' calc' : '') + (store.shown(state, f.id) ? '' : ' off') + (bad ? ' has-bad' : '');
  }
  function noteHTML(id) {
    var p = problemsFor(id)[0];
    return p ? '<div class="note-line ' + p.level + '" data-note="' + id + '">' + esc(p.text) + '</div>' : '<div class="note-line" data-note="' + id + '" hidden></div>';
  }
  /* the Product box offers the provider's own product names while the provider has a list (Old Mutual) */
  function suggestions(f) { return f.suggest ? (schema.suggestions[state.f.provider.v] || []) : f.o; }
  function fieldHTML(f) {
    var b = state.f[f.id], opt = f.opt && !f.calc ? '<span class="opt">optional</span>' : '', cal = f.cal ? '<button type="button" class="calbtn" data-cal="' + f.id + '" tabindex="-1">calendar</button>' : '';
    return '<label class="' + fieldClass(f) + '" data-field="' + f.id + '"><span class="l"><span>' + esc(f.l) + '</span>' + (f.cal ? '<span class="rt">' + cal + opt + '</span>' : opt) + '</span>' +
      '<div class="box">' + inputHTML('data-f="' + f.id + '"' + (store.shown(state, f.id) ? '' : ' disabled') + (f.calc ? ' readonly tabindex="-1"' : ''), f.suggest ? Object.assign({}, f, { o: suggestions(f) }) : f, b.v, 'dl-' + f.id) + (f.cal ? '<input type="date" class="calpick" data-calpick="' + f.id + '" tabindex="-1" aria-hidden="true">' : '') + '<span class="st">' + badge(b.st, 'f:' + f.id, f.opt) + '</span></div>' + noteHTML(f.id) + '</label>';
  }
  function rowHTML(key, r, i) {
    var L = schema.lists[key], bad = problemsOfRow(key, i).some(function (p) { return p.level === 'bad'; }) || problemsOfRow(key, i).length;
    return '<div class="rowcard s-' + r.st + (bad ? ' has-bad' : '') + '" data-row="' + key + '|' + i + '"><div class="rowhead"><b>' + esc(L.one) + ' ' + (i + 1) + '</b>' +
      (r.st === 'verify' ? badge('verify', 'l:' + key + ':' + i) : '') + '<span class="grow"></span><button type="button" class="x" data-del="' + key + '|' + i + '">Remove</button></div><div class="grid">' +
      L.cols.map(function (c) {
        return '<label class="f"><span class="l"><span>' + esc(c.l) + '</span></span><div class="box">' + inputHTML('data-l="' + key + '|' + i + '|' + c.k + '"', { o: c.o }, r.d[c.k], 'dl-' + key + '-' + c.k) + '</div></label>';
      }).join('') + '</div></div>';
  }
  function sumHTML(key) {
    var L = schema.lists[key]; if (!L.sum || !state.l[key].length) return '';
    var total = state.l[key].reduce(function (a, r) { return a + store.pctNum(r.d[L.sum]); }, 0), t = Math.round(total * 100) / 100, ok = Math.abs(t - 100) < 0.001;
    return '<div class="sumstrip ' + (ok ? 'ok' : 'bad') + '" data-sum="' + key + '"><span>Total of the shares<b>' + t + '%</b></span><span>' + (ok ? 'Adds up to 100%.' : 'Must add up to 100%.') + '</span></div>';
  }
  function listHTML(key) {
    var L = schema.lists[key], rows = state.l[key];
    return (rows.length ? rows.map(function (r, i) { return rowHTML(key, r, i); }).join('') : '<div class="empty-list">No ' + L.title.toLowerCase() + ' added. Leave it empty when there are none.</div>') +
      '<div data-sumwrap="' + key + '">' + sumHTML(key) + '</div><button type="button" class="addrow" data-add="' + key + '">+ ' + esc(L.add) + '</button>';
  }
  /* The Risk Tolerance questionnaire, completed here with the client: the client's name and the date come from this application, the answers are kept in the saved file, the score and profile are worked out as the answers
     are given, and its own PDF (with a blank signature block and date) is saved separately from the application's. */
  function optBtn(id, v, label, cls) {
    return '<button type="button" class="' + cls + '" data-rt="' + id + '" data-v="' + esc(v) + '" aria-pressed="' + (state.f[id].v === v ? 'true' : 'false') + '"' + (label ? '' : ' aria-label="' + esc(v) + '"') + '>' + (label || '') + '</button>';
  }
  function rtScoreHTML() {
    var r = store.rtStatus(state), RT = schema.rt;
    if (!r.scoreReady) return '<div class="rtscore wait" data-rtscore><b>' + r.statements + ' of ' + RT.STATEMENTS.length + '</b> statements answered. The score and the risk profile appear when all 18 are answered.</div>';
    return '<div class="rtscore" data-rtscore><div class="big"><b>' + r.score + '</b><span>total score out of 90</span></div><div class="bands">' +
      RT.CATEGORIES.map(function (c) { return '<span class="' + (c === r.category ? 'on' : '') + '"><b>' + esc(c.name) + '</b>' + c.min + '-' + c.max + '</span>'; }).join('') + '</div>' +
      '<p><b>' + esc(r.category.name) + '.</b> ' + esc(r.category.description) + '</p></div>';
  }
  function rtHTML(s) {
    var RT = schema.rt, name = store.clientName(state), r = store.rtStatus(state);
    var who = '<div class="rtwho"><span>Client <b>' + (name ? esc(name) : '<i>enter the name on the first page</i>') + '</b></span><span>Financial Planner <b>' + esc(schema.planner) + '</b></span><span>Date <b>' + esc(state.f.date.v) + '</b></span></div>';
    var confirm = '<div class="rtconfirm"><p>I, <b>' + (name ? esc(name) : '(client name)') + '</b>, confirm that I understand the different investments as explained by my Financial Planner. I understand the benefits and risks associated with every investment type.</p>' + optBtn('rt_understand', 'Confirmed', 'Client confirms', 'rtchoice') + '</div>';
    var rows = RT.STATEMENTS.map(function (q, i) {
      return '<tr><td class="no">' + (i + 1) + '</td><td class="q">' + esc(q) + '</td>' + RT.SCALE.map(function (w) { return '<td class="o">' + optBtn('rt_s' + (i + 1), w, '', 'rtopt') + '</td>'; }).join('') + '</tr>';
    }).join('');
    var table = '<div class="scroll"><table class="rttable"><thead><tr><th></th><th class="q">Statement</th>' + RT.SCALE.map(function (w) { return '<th>' + esc(w) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows + '</tbody></table></div>';
    var caps = RT.CAPACITY.map(function (c, i) {
      return '<div class="rtcap"><div class="t">' + esc(c.title) + '</div><p>' + esc(c.question) + '</p><div class="choices">' + c.options.map(function (o) { return optBtn('rt_c' + (i + 1), o, esc(o), 'rtchoice'); }).join('') + '</div></div>';
    }).join('');
    var actions = '<div class="rtactions"><button type="button" class="btn small" data-rtpdf="save">Save questionnaire PDF</button><button type="button" class="btn ghost small" data-rtpdf="preview">Preview questionnaire PDF</button>' +
      '<span class="rtfile">It saves as <b>' + esc(store.rtFileName(state)) + '.pdf</b>, on its own, with a blank signature block and date for the client to sign later. It is not part of the application\u2019s PDF.</span></div>';
    return '<section class="sec rtq" data-sec="' + s.id + '"><div class="block-title">' + esc(s.title) + '</div>' + (s.note ? '<p class="sub">' + esc(s.note) + '</p>' : '') + who + confirm +
      '<h4 class="rth">Client Risk Assessment Questionnaire</h4><p class="sub">For each statement, the client selects the option that reflects their level of agreement. There are no right or wrong answers.</p>' + table +
      '<h4 class="rth">Capacity for loss</h4>' + caps + '<h4 class="rth">Risk profile</h4><div data-rtscorewrap>' + rtScoreHTML() + '</div>' + '<div class="rtcount" data-rtcount>' + r.answered + ' of ' + r.total + ' boxes answered</div>' + actions + '</section>';
  }
  function rtPaint(id) {
    document.querySelectorAll('[data-rt="' + id + '"]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-v') === state.f[id].v ? 'true' : 'false'); });
    var w = document.querySelector('[data-rtscorewrap]'); if (w) w.innerHTML = rtScoreHTML();
    var c = document.querySelector('[data-rtcount]'), r = store.rtStatus(state); if (c) c.textContent = r.answered + ' of ' + r.total + ' boxes answered';
  }
  function rtPdf(how) {
    CS.rtpdf.build(state).then(function (res) {
      refreshChrome();
      if (how === 'preview') { var u = URL.createObjectURL(res.blob), w = window.open(u, '_blank'); if (!w) download(res.blob, res.fileName + '.pdf'); return; }
      return writeFile(res.blob, res.fileName + '.pdf', 'PDF document', '.pdf', null, 'capture-sheet-rt-pdf', ffHandle || fileHandle).then(function () { toast(lastWritten && lastWritten.checked ? 'Questionnaire PDF saved and checked (' + util.formatSize(lastWritten.size) + ').' : 'Questionnaire PDF saved.'); }, function (e) { saveFailed(e, res.blob, res.fileName + '.pdf'); });
    }).catch(function (e) { if (e && e.name !== 'AbortError') toast(e.message || 'Could not make the questionnaire PDF.', 6000); });
  }
  function sectionHTML(s) {
    if (s.rtq) return rtHTML(s);
    return '<section class="sec" data-sec="' + s.id + '"><div class="block-title">' + esc(s.title) + '</div>' + (s.note ? '<p class="sub">' + esc(s.note) + '</p>' : '') +
      (s.list ? listHTML(s.list) : '<div class="grid">' + s.fields.map(fieldHTML).join('') + '</div>') + '</section>';
  }
  function pageLeft(p) { return p.sections.reduce(function (a, id) { return a + store.leftIn(state, schema.sectionsById[id]); }, 0); }
  function drawPage() {
    var p = schema.pages.filter(function (x) { return x.id === cur; })[0] || schema.pages[0], i = schema.pages.indexOf(p), left = pageLeft(p);
    $('#main').innerHTML = '<header><h2>' + esc(p.title) + '</h2><span class="tier' + (left ? '' : ' c') + '" data-tier>' + (left ? left + ' to answer' : 'complete') + '</span></header>' +
      p.sections.map(function (id) { return sectionHTML(schema.sectionsById[id]); }).join('') +
      '<div class="pagenav"><span>' + (i > 0 ? '<button type="button" class="btn ghost small" data-go="' + schema.pages[i - 1].id + '">&lsaquo; ' + esc(schema.pages[i - 1].title) + '</button>' : '') + '</span>' +
      '<span>' + (i < schema.pages.length - 1 ? '<button type="button" class="btn small" data-go="' + schema.pages[i + 1].id + '">' + esc(schema.pages[i + 1].title) + ' &rsaquo;</button>' : '') + '</span></div>';
    $('#main').scrollTop = 0;
  }
  function drawNav() {
    $('#nav').innerHTML = schema.pages.map(function (p) {
      var left = pageLeft(p);
      return '<button type="button" data-page="' + p.id + '"' + (p.id === cur ? ' aria-current="true"' : '') + '><span>' + esc(p.title) + '</span>' + (left ? '<span class="n" data-count="' + p.id + '">' + left + '</span>' : '<span class="ck" data-count="' + p.id + '">&#10003;</span>') + '</button>';
    }).join('');
  }
  function redraw() { last = check.run(state); drawNav(); drawPage(); refreshChrome(); }

  /* ---------- keeping the screen in step without redrawing it (so the cursor stays where it is) ---------- */
  function problemsFor(id) { return last.problems.filter(function (p) { return p.f === id; }); }
  function problemsOfRow(key, i) { return last.problems.filter(function (p) { return p.l === key && p.i === i; }); }
  function paintField(id) {
    var el = document.querySelector('[data-f="' + id + '"]'); if (!el) return;
    var f = schema.fieldsById[id], c = state.f[id], wrap = el.closest('.f'), on = store.shown(state, id);
    if (el.tagName === 'SELECT' && c.v && ![].some.call(el.options, function (o) { return o.value === c.v; })) el.insertAdjacentHTML('beforeend', '<option>' + esc(c.v) + '</option>');
    if (el.value !== c.v) el.value = c.v;
    el.disabled = !on;
    wrap.className = fieldClass(f);
    var st = wrap.querySelector('.st'); if (st) st.innerHTML = badge(c.st, 'f:' + id, f.opt);
    var note = wrap.querySelector('.note-line'), p = problemsFor(id)[0];
    if (note) { note.hidden = !p; note.textContent = p ? p.text : ''; note.className = 'note-line' + (p ? ' ' + p.level : ''); }
  }
  function paintAll() {
    var dl = document.getElementById('dl-product_name'); if (dl) dl.innerHTML = suggestions(schema.fieldsById.product_name).map(function (x) { return '<option value="' + esc(x) + '">'; }).join('');
    var p = schema.pages.filter(function (x) { return x.id === cur; })[0];
    p.sections.forEach(function (sid) {
      var s = schema.sectionsById[sid];
      (s.fields || []).forEach(function (f) { paintField(f.id); });
      if (s.list) {
        document.querySelectorAll('[data-row^="' + s.list + '|"]').forEach(function (card) {
          var i = +card.getAttribute('data-row').split('|')[1], r = state.l[s.list][i]; if (!r) return;
          var pr = problemsOfRow(s.list, i);
          card.className = 'rowcard s-' + r.st + (pr.length ? ' has-bad' : '');
          var head = card.querySelector('.rowhead'), old = head.querySelector('.badge');
          if (old) old.remove();
          if (r.st === 'verify') head.querySelector('b').insertAdjacentHTML('afterend', badge('verify', 'l:' + s.list + ':' + i));
        });
        var sw = document.querySelector('[data-sumwrap="' + s.list + '"]'); if (sw) sw.innerHTML = sumHTML(s.list);
      }
    });
  }
  function refreshChrome() {
    last = check.run(state);
    var name = store.clientName(state), c = store.counts(state);
    $('#clientName').textContent = name || 'New client';
    document.title = 'Investment Application' + (name ? ' - ' + name : '');
    $('#saveState').textContent = (fileBase ? fileBase + ' · ' : '') + (dirty ? 'unsaved changes' : (lastSaved ? 'saved ' + lastSaved.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'no changes'));
    $('#sFilled').textContent = c.filled; $('#sVerify').textContent = c.verify; $('#sEmpty').textContent = c.left;
    $('#btnAgree').hidden = !c.verify;
    $('#verLine').textContent = 'Version ' + schema.version + ', ' + schema.released;
    schema.pages.forEach(function (p) {
      var el = document.querySelector('[data-count="' + p.id + '"]'), left = pageLeft(p); if (!el) return;
      el.className = left ? 'n' : 'ck'; el.innerHTML = left ? String(left) : '&#10003;';
    });
    var tier = document.querySelector('[data-tier]'), page = schema.pages.filter(function (x) { return x.id === cur; })[0];
    if (tier && page) { var l = pageLeft(page); tier.textContent = l ? l + ' to answer' : 'complete'; tier.className = 'tier' + (l ? '' : ' c'); }
    drawChecks(); drawMeta();
  }
  function jumpTo(page, id, row) {
    if (cur !== page) { cur = page; drawNav(); drawPage(); refreshChrome(); }
    var el = id ? document.querySelector('[data-f="' + id + '"]') : document.querySelector('[data-row="' + row + '"] input');
    if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); try { el.focus({ preventScroll: true }); } catch (e) { /* not focusable */ } }
  }
  function drawChecks() {
    var h = '', byPage = {};
    last.missing.forEach(function (m) { var pg = schema.pageOf[m.section]; (byPage[pg] = byPage[pg] || []).push(m); });
    schema.pages.forEach(function (p) {
      var list = byPage[p.id]; if (!list) return;
      h += '<button type="button" data-jump="' + p.id + '|' + list[0].id + '">' + esc(p.title) + ': ' + list.length + (list.length === 1 ? ' box' : ' boxes') + ' to answer</button>';
    });
    last.problems.forEach(function (p) {
      var pg = p.f ? schema.pageOf[schema.sectionOf[p.f]] : schema.pageOf[p.l];
      h += '<button type="button" class="' + p.level + '" data-jump="' + pg + '|' + (p.f || '') + '|' + (p.l ? p.l + '|' + p.i : '') + '">' + esc(p.text) + '</button>';
    });
    if (!h) h = '<div class="ok">&#10003; Complete. Nothing is missing or looks wrong.</div>';
    $('#checks').innerHTML = h;
  }
  /* What the folder search needs to know about this application (folders.js): the client, the provider as the folders spell it, the product words, the kind of contribution and the amount. */
  function folderInfo() {
    var f = state.f, F = FF.folders, kind = String(f.contrib_type.v);
    return { sname: f.sname.v, fname: f.fname.v, insurers: F.insurerWords(f.provider.v, schema.abbr), products: F.productWords(store.productShort(state)),
      kinds: /recurring/i.test(kind) ? ['recurring'] : /lump/i.test(kind) ? ['lump'] : /section/i.test(kind) ? ['section'] : [], premium: util.num(f.amount.v) };
  }
  function drawMeta() {
    var from = state.from && state.from.name ? '<div>Details loaded from <b>' + esc(state.from.name) + '</b></div>' : '';
    $('#meta').innerHTML = '<div>It saves as</div><div class="fn">' + esc(currentBase()) + '</div>' + from + (window.FF && FF.foldersUI ? FF.foldersUI.metaHTML(lastFolder) : '');
  }

  /* ---------- events ---------- */
  function pathOf(attr) { return String(attr).split('|'); }
  $('#main').addEventListener('input', function (e) {                                              // typing is kept at once; the box is tidied and the linked boxes follow when it is left
    var el = e.target, id = el.getAttribute('data-f'), lp = el.getAttribute('data-l');
    if (id && state.f[id]) { state.f[id].v = el.value; state.f[id].st = el.value.trim() === '' ? 'empty' : 'confirmed'; dirty = true; onDisk = false; }
    else if (lp) { var q = pathOf(lp), row = state.l[q[0]][+q[1]]; if (row) { row.d[q[2]] = el.value; row.st = 'confirmed'; dirty = true; onDisk = false; } }
  });
  $('#main').addEventListener('change', function (e) {
    var el = e.target, id = el.getAttribute('data-f'), lp = el.getAttribute('data-l'), cp = el.getAttribute('data-calpick');
    if (cp) { store.setField(state, cp, el.value); touch(); paintAll(); return; }
    if (id) { store.setField(state, id, el.value); touch(); paintAll(); }
    else if (lp) { var q = pathOf(lp); store.setCell(state, q[0], +q[1], q[2], el.value); touch(); el.value = state.l[q[0]][+q[1]].d[q[2]]; paintAll(); }
  });
  $('#main').addEventListener('click', function (e) {
    var t = e.target.closest('[data-accept],[data-add],[data-del],[data-go],[data-cal],[data-rt],[data-rtpdf]'); if (!t) return;
    if (t.hasAttribute('data-rt')) { var rid = t.getAttribute('data-rt'); store.setField(state, rid, state.f[rid].v === t.getAttribute('data-v') ? '' : t.getAttribute('data-v')); store.rtSync(state, true); touch(); paintAll(); rtPaint(rid); return; }
    if (t.hasAttribute('data-rtpdf')) { rtPdf(t.getAttribute('data-rtpdf')); return; }
    if (t.hasAttribute('data-cal')) {
      var cid = t.getAttribute('data-cal'), pk = document.querySelector('[data-calpick="' + cid + '"]'), d = util.parseDate(state.f[cid].v);
      if (pk) { pk.value = d ? d.y + '-' + (d.m < 10 ? '0' : '') + d.m + '-' + (d.d < 10 ? '0' : '') + d.d : ''; try { pk.showPicker(); } catch (x) { pk.click(); } }
      return;
    }
    if (t.hasAttribute('data-accept')) { store.accept(state, t.getAttribute('data-accept')); touch(); paintAll(); return; }
    if (t.hasAttribute('data-go')) { cur = t.getAttribute('data-go'); drawNav(); drawPage(); refreshChrome(); window.scrollTo({ top: 0 }); return; }
    if (t.hasAttribute('data-add')) {
      var key = t.getAttribute('data-add'); store.addRow(state, key); touch(); drawPage();
      var cards = document.querySelectorAll('[data-row^="' + key + '|"]'), inp = cards.length ? cards[cards.length - 1].querySelector('input') : null;
      if (inp) { inp.scrollIntoView({ block: 'center' }); inp.focus(); }
      return;
    }
    if (t.hasAttribute('data-del')) {
      var q = pathOf(t.getAttribute('data-del')), row = state.l[q[0]][+q[1]], L = schema.lists[q[0]];
      if (row && Object.keys(row.d).some(function (k) { return row.d[k]; }) && !window.confirm('Remove ' + L.one.toLowerCase() + ' ' + (+q[1] + 1) + (row.d.name ? ' (' + row.d.name + ')' : '') + '?')) return;
      store.delRow(state, q[0], +q[1]); touch(); drawPage();
    }
  });
  $('#nav').addEventListener('click', function (e) { var b = e.target.closest('[data-page]'); if (b) { cur = b.getAttribute('data-page'); drawNav(); drawPage(); refreshChrome(); } });
  $('#checks').addEventListener('click', function (e) {
    var b = e.target.closest('[data-jump]'); if (!b) return;
    var q = pathOf(b.getAttribute('data-jump')); jumpTo(q[0], q[1], q[2] ? q[2] + '|' + q[3] : '');
  });
  $('#btnAgree').addEventListener('click', function () { store.acceptAll(state); touch(); redraw(); toast('Everything loaded from the Fact Find is agreed.'); });
  $('#btnSave').addEventListener('click', function () { saveJson(false); });
  $('#btnSaveAs').addEventListener('click', function () { saveJson(true); });
  $('#btnPdf').addEventListener('click', savePdf);
  $('#btnPreview').addEventListener('click', previewPdf);
  $('#btnNew').addEventListener('click', newApp);
  $('#btnOpen').addEventListener('click', chooseFile);
  $('#btnLoad').addEventListener('click', chooseFactFind);
  $('#btnFolders').addEventListener('click', function () { FF.foldersUI.connect().then(drawMeta); });
  if (window.FF && FF.foldersUI) FF.foldersUI.init(drawMeta);
  $('#btnLoadSR').addEventListener('click', chooseShortRisk);
  $('#fileIn').addEventListener('change', function (e) { var f = e.target.files[0]; e.target.value = ''; if (f) openFile(f, null); });
  $('#srIn').addEventListener('change', function (e) { var f = e.target.files[0]; e.target.value = ''; if (f) loadShortRisk(f); });
  $('#ffIn').addEventListener('change', function (e) { var f = e.target.files[0]; e.target.value = ''; if (f) loadFactFind(f); });
  window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- start: a blank application. Unsaved work from last time is offered back, so one client's details are never shown on the next client's form until the adviser chooses. ---------- */
  var restored = null, restoredBase = '';
  try { if (localStorage.getItem(DRAFT_KEY + '-dirty') === '1') restored = loadDraft(); } catch (e) { restored = null; }
  try { restoredBase = restored ? (localStorage.getItem(DRAFT_KEY + '-file') || '') : ''; } catch (e) { restoredBase = ''; }
  state = store.blank();
  if (restored) draftHold = true; else rememberHandle(null);
  window.CS.app = { get state() { return state; }, redraw: redraw, setState: function (s) { state = s; redraw(); }, makePdf: makePdf, loadFactFindText: function (t, n) { var rep = store.loadFromFactFind(state, t, n); touch(); redraw(); return rep; } };
  redraw();
  /* The Fact Find the adviser came from (5.3): clicking this page's link in the Fact Find's "Other forms" menu left the client in this browser (handover.js). It fills this application the way "Load from Fact Find" does
     (amber "verify", typed boxes never overwritten). Unsaved work for another client is not replaced without asking; for the same client the restored work just gets its empty boxes filled. */
  var HO = null, HOwho = null, HOkept = null, HF = window.FF && FF.handover;
  var HQ = null;          /* Studio 4.0: opened from a NEW quote's Application button (?quote=1): the quote's own details fill the boxes after the client */
  if (HF) { HF.bindMenu(document); HO = HF.wants(window) ? (HF.take ? HF.take(HF.KEY) : HF.peek()) : null; if (HO && !HO.text) { HOwho = HO; HO = null; } HOkept = HO;          /* Studio 3.10.11 (item 7): a hand-over is used once, and only when it is for the client the Fact Find last named */ if (HF.wantsQuote && HF.wantsQuote(window)) { HQ = HF.peekQuote(); HF.clearQuote(); HF.stripQuote(window); } HF.stripFlag(window); }
  ['#linkSR', '#linkOV'].forEach(function (sel) {                                                          // the other application and the Client Overview: they open filled from the Fact Find too, when that Fact Find is for this client
    var a = HF && $(sel); if (!a) return;
    a.addEventListener('click', function () { var h = HF.peek() || HOkept, ok = h && HF.sameClient(h.who, state.f.fname.v, state.f.sname.v); if (ok && h === HOkept && HF.put) ok = HF.put(h); a.href = a.getAttribute('data-base') + (ok ? '?from=factfind' : ''); });
  });
  function hoWho(ho) { return [ho.who && ho.who.fname, ho.who && ho.who.sname].filter(Boolean).join(' ') || 'the client'; }
  function fromFactFind(ho) {
    try {
      var rep = store.loadFromFactFind(state, ho.text, ho.name || 'the Fact Find on screen'); touch(); redraw();
      var bits = [];
      if (rep.loaded.length) bits.push(rep.loaded.length + (rep.loaded.length === 1 ? ' box' : ' boxes'));
      if (rep.children) bits.push(rep.children + (rep.children === 1 ? ' child' : ' children'));
      toast((bits.length ? 'Filled ' + bits.join(' and ') + ' from the Fact Find for ' + hoWho(ho) + '. Check them with the client.' : 'Nothing new to fill from the Fact Find for ' + hoWho(ho) + '.') + (rep.kept.length ? ' Left as typed: ' + rep.kept.join(', ') + '.' : ''), 9000);
    } catch (e) { toast(e.message || 'Could not read that Fact Find.', 6000); }
    fromQuote();
  }
  function fromQuote() {
    if (!HQ) return; var q = HQ; HQ = null;
    try { var rep = store.loadFromQuote(state, q); touch(); redraw(); toast('Filled ' + (rep.loaded.length ? rep.loaded.join(', ') : 'nothing new') + ' from ' + (q.name || 'the quote') + '. Check them with the client.' + (rep.kept.length ? ' Left as typed: ' + rep.kept.join(', ') + '.' : '') + parkNote, 9000); }
    catch (e) { toast(e.message || 'Could not read that quote.', 6000); }
  }
  /* Studio 3.10.4 / Risk Application 1.9 / Investment Application 1.6 (Paul 08/12 17:18): the Application button of a quote ALWAYS opens this application for the overview's own client and that quote, with no question. An unsaved
     draft (any client) is kept in the browser under its own client (handover.park) and offered again only when that client's application is opened from the Fact Find or the Overview. */
  var parkNote = '';
  function draftWho(st) { return { fname: (st && st.f && st.f.fname && st.f.fname.v) || '', sname: (st && st.f && st.f.sname && st.f.sname.v) || '' }; }
  if (HF && HF.park && HQ && restored) {
    var pw = draftWho(restored); HF.park(DRAFT_KEY, store.toJSON(restored), restoredBase, pw);
    parkNote = ' The unsaved application for ' + (store.clientName(restored) || 'the last client') + ' is kept; it comes back when that client\u2019s application is opened again.';
    restored = null; restoredBase = ''; draftHold = false; rememberHandle(null);
  } else if (HF && HF.unpark && HO && !HQ && !(restored && HF.sameClient(HO.who, draftWho(restored).fname, draftWho(restored).sname))) {
    var back = HF.unpark(DRAFT_KEY, HO.who);          // this client's kept work comes back; another client's unsaved work is kept in its place
    if (back) { try { var bs = store.fromJSON(back.text); if (restored) HF.park(DRAFT_KEY, store.toJSON(restored), restoredBase, draftWho(restored)); restored = bs; restoredBase = back.file || ''; draftHold = true; } catch (e) { /* the kept copy could not be read: left as it was */ } }
  }
  if (HOwho) toast('The Fact Find asked for ' + hoWho(HOwho) + ', but its details did not come through (the browser was short of room): use Load from Fact Find.', 9000);
  if (HO && !restored) fromFactFind(HO);
  else if (HQ && !restored) fromQuote();
  if (restored) {
    var who = store.clientName(restored) || 'the last client', rd = document.createElement('dialog'), ffWho = HO ? hoWho(HO) : '', other = !!HO && !HF.sameClient(HO.who, restored.f.fname.v, restored.f.sname.v);
    rd.id = 'restoreDraft';
    rd.innerHTML = '<h2>Unsaved changes found</h2><p class="help">' + (other
      ? 'You came here from the Fact Find for ' + esc(ffWho) + ', but the last application, for ' + esc(who) + ', had changes that were not saved. Which do you want? Starting a new application for ' + esc(ffWho) + ' keeps those changes for ' + esc(who) + ': they come back when that client\u2019s application is opened again.'
      : 'The last application, for ' + esc(who) + ', had changes that were not saved. Restore them, or start a new application? Starting a new one throws those changes away.') + '</p>' +
      '<div class="dlg-actions"><button class="btn ghost small" id="restoreNew" type="button">' + (other ? 'Start a new application for ' + esc(ffWho) : 'Start a new application') + '</button><span class="grow"></span><button class="btn small" id="restoreYes" type="button">Restore ' + esc(who) + '</button></div>';
    document.body.appendChild(rd);
    rd.addEventListener('cancel', function (e) { e.preventDefault(); });                            // a choice is needed: Escape does not close it
    rd.querySelector('#restoreYes').addEventListener('click', function () {
      state = restored; fileBase = restoredBase; dirty = true; onDisk = false; draftHold = false; rd.close(); rd.remove();
      recallHandle().then(function (h) { if (h && fileBase) fileHandle = h; });
      redraw(); toast('Restored your unsaved changes for ' + who + '.');
      if (HO && !other) fromFactFind(HO);
    });
    rd.querySelector('#restoreNew').addEventListener('click', function () { if (other && HF.park) HF.park(DRAFT_KEY, store.toJSON(restored), restoredBase, draftWho(restored));          /* Studio 3.10.4: another client's work is kept, not thrown away */
      draftHold = false; rd.close(); rd.remove(); rememberHandle(null); saveDraft(); redraw(); if (HO) fromFactFind(HO); });
    rd.showModal(); rd.querySelector('#restoreYes').focus();
  }
})();
