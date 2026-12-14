/* The screens and the flow of saving into the client's folder (Risk Application 1.4, Investment Application 1.3, Fact Find 5.2). The logic is in folders.js; this file connects it to the page:
   Folders… (connect New Business and Client Files once, and type each one's Windows path once), the list the adviser picks from when more than one folder fits, and FF.foldersUI.open(), which a page's Save calls
   for a first save: it finds the folder and hands back a file handle to write to, or falls back to the normal Save window with the reason. It never renames, moves or deletes a folder, and creates one only for the Client Overview:
   its `1. Overview` and year folders, inside a client folder that exists (Paul, 21 November). */
(function () {
  var F = FF.folders;
  var LABEL = { A: 'New Business', B: 'Client Files' };
  var roots = {}, loaded = null, cache = {};

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function abort() { var e = new Error('The adviser has to click again.'); e.name = 'AbortError'; return e; }
  function load() {
    if (loaded) return loaded;
    loaded = Promise.all([F.loadHandle('A'), F.loadHandle('B')]).then(function (hs) {
      ['A', 'B'].forEach(function (k, i) { if (hs[i]) roots[k] = { handle: hs[i] }; });
      return roots;
    });
    return loaded;
  }
  function withPaths() { var p = F.getPaths(), out = {}; Object.keys(roots).forEach(function (k) { out[k] = { handle: roots[k].handle, path: p[k] || '' }; }); return out; }
  function init(cb) { load().then(function () { if (cb) cb(); }); }

  /* ---------- Folders…: connect the two folders, once ---------- */
  function connect() {
    return load().then(function () {
      return new Promise(function (resolve) {
        var dlg = document.createElement('dialog'), chosen = [], probe = {}; dlg.className = 'fdlg';
        function row(k) {
          return '<div class="frow" data-key="' + k + '"><div class="fhead"><b>' + LABEL[k] + '</b><span class="fstat" data-stat></span><button type="button" class="btn small" data-pick>Choose folder&hellip;</button></div>' +
            '<label class="fpath"><span>Windows path of this folder (typed once, so the page can warn before a path is too long)</span><input type="text" data-path value="' + esc(F.getPaths()[k] || '') + '" placeholder="e.g. C:\\Users\\&lt;you&gt;\\&hellip;\\' + LABEL[k] + '" autocomplete="off"><small data-pathnote></small></label></div>';
        }
        dlg.innerHTML = '<h3>Connect your client folders</h3><p>Pick the two folders once. After that, Save goes straight into the client&rsquo;s folder: an application into its deal folder&rsquo;s <i>Applications</i> folder, a Fact Find into the client&rsquo;s <i>2. Fact Find</i> folder. The page only looks, and writes the file: it never renames, moves or deletes a folder, and the only folders it makes are the Client Overview\u2019s <i>1. Overview</i> and year folders, inside the client\u2019s folder. ' +
          'Chrome may ask you to Allow again now and then, and each place this page is opened from (the website, the copy on this computer) needs its own one-time connection.</p>' + row('A') + row('B') +
          '<div class="fbtns"><button type="button" class="btn small" data-done>Done</button></div>';
        document.body.appendChild(dlg);
        function paint() {
          ['A', 'B'].forEach(function (k) {
            var r = dlg.querySelector('[data-key="' + k + '"]'), st = r.querySelector('[data-stat]'), inp = r.querySelector('[data-path]'), note = r.querySelector('[data-pathnote]'), v = inp.value.trim();
            var dead = !!roots[k] && probe[k] === 'silent';                                                 // 1.0: a saved link Chrome does not answer about is not "Connected"
            st.textContent = dead ? 'Chrome is not answering about this folder (' + roots[k].handle.name + '): choose it again' : roots[k] ? 'Connected: ' + roots[k].handle.name : 'Not connected';
            st.className = 'fstat ' + (roots[k] && !dead ? 'ok' : 'no');
            note.textContent = v === '' ? 'Not typed yet: the path length is not checked.' : /^[A-Za-z]:\\/.test(v) ? v.replace(/[\\\/]+$/, '').length + ' characters.' : 'A Windows path starts like C:\\ …';
            note.className = v === '' || !/^[A-Za-z]:\\/.test(v) ? 'warn' : '';
          });
        }
        dlg.addEventListener('click', function (e) {
          var pick = e.target.closest('[data-pick]');
          if (pick) {
            var k = pick.closest('[data-key]').getAttribute('data-key');
            window.showDirectoryPicker({ id: 'wr-folder-' + k.toLowerCase(), mode: 'readwrite' }).then(function (h) {
              roots[k] = { handle: h }; F.saveHandle(k, h); delete probe[k]; if (chosen.indexOf(k) < 0) chosen.push(k); paint();
            }).catch(function (err) { if (err && err.name !== 'AbortError') { var st = dlg.querySelector('[data-key="' + k + '"] [data-stat]'); st.textContent = 'Chrome would not open that folder: ' + err.message; st.className = 'fstat no'; } });
          }
          if (e.target.closest('[data-done]')) dlg.close();
        });
        dlg.addEventListener('input', function (e) { var inp = e.target.closest('[data-path]'); if (inp) { F.setPath(inp.closest('[data-key]').getAttribute('data-key'), inp.value); paint(); } });
        dlg.addEventListener('close', function () { dlg.remove(); resolve({ chosen: chosen.slice() }); });          // Done and Esc alike; chosen: the folders chosen again in this dialog
        paint(); dlg.showModal();
        Object.keys(roots).forEach(function (k) { var h = roots[k].handle; race(queryRoot(h), TIMEOUTS.probe || 2500).then(function (q) { if (roots[k] && roots[k].handle === h) { probe[k] = q === SLOW ? 'silent' : q; paint(); } }); });
      });
    });
  }

  /* ---------- which folder? ---------- */
  function ask(intro, cands) {
    return new Promise(function (resolve) {
      var dlg = document.createElement('dialog'), done = false; dlg.className = 'fdlg';
      dlg.innerHTML = '<h3>Which folder?</h3><p>' + esc(intro) + '</p><div class="flist">' + cands.map(function (c, i) {
        return '<label><input type="radio" name="fpick" value="' + i + '"' + (i === 0 ? ' checked' : '') + '><span>' + esc(F.labelOf(c)) + '</span></label>';
      }).join('') + '</div><div class="fbtns"><button type="button" class="btn ghost small" data-no>Choose where to save instead</button><button type="button" class="btn small" data-yes>Save here</button></div>';
      document.body.appendChild(dlg);
      function end(v) { if (done) return; done = true; dlg.close(); dlg.remove(); resolve(v); }
      dlg.addEventListener('click', function (e) {
        if (e.target.closest('[data-yes]')) end(cands[+dlg.querySelector('input[name="fpick"]:checked').value]);
        if (e.target.closest('[data-no]')) end(null);
      });
      dlg.addEventListener('cancel', function (e) { e.preventDefault(); end(null); });
      dlg.showModal();
    });
  }
  /* A yes / no question as a dialog (not window.confirm, which leaves the page without a fresh click for the Save window that may follow a No). */
  function yesNo(title, lines, yes, no) {
    return new Promise(function (resolve) {
      var dlg = document.createElement('dialog'), done = false; dlg.className = 'fdlg';
      dlg.innerHTML = '<h3>' + esc(title) + '</h3>' + lines.map(function (l) { return '<p class="fline">' + esc(l) + '</p>'; }).join('') +
        '<div class="fbtns"><button type="button" class="btn ghost small" data-no>' + esc(no) + '</button><button type="button" class="btn small" data-yes>' + esc(yes) + '</button></div>';
      document.body.appendChild(dlg);
      function end(v) { if (done) return; done = true; dlg.close(); dlg.remove(); resolve(v); }
      dlg.addEventListener('click', function (e) { if (e.target.closest('[data-yes]')) end(true); if (e.target.closest('[data-no]')) end(false); });
      dlg.addEventListener('cancel', function (e) { e.preventDefault(); end(false); });
      dlg.showModal();
    });
  }
  function toastButton(text, label, fn) {
    var t = document.getElementById('toast'); if (!t) return;
    t.textContent = text + ' ';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'toastbtn'; b.textContent = label; b.onclick = function () { t.hidden = true; fn(); };
    t.appendChild(b); t.hidden = false;
    clearTimeout(t._fx); t._fx = setTimeout(function () { t.hidden = true; }, 30000);
  }
  function withTimeout(p, ms) {
    return new Promise(function (resolve, reject) { var t = setTimeout(function () { reject(new Error('looking through the folders took too long')); }, ms); p.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); }); });
  }
  /* Studio 3.10.31 (item 6, Paul 13/12 14:06, a WRONG-FOLDER save, 'this has happened several times'): the Save window opened in ANOTHER client's folder. Cause: every Save window this page opened without a starting folder (the
     connected folders not answering or not allowed, a search that failed, the rename windows) took Chrome's LAST folder used, whichever client that was. Now: (1) the client's own folder, once found in this tab (by a Load or a Save),
     is kept per client (clientDirs) and every Save window of that client starts there (1. Overview\<year> when known, else the client's folder); (2) a window with no folder known gets the CLIENT'S OWN window id, so Chrome never
     offers another client's last folder; (3) a folder chosen in the window that lies in ANOTHER client's "Surname, First" folder is refused ("That is <other client>'s folder - not saved", Choose again / Cancel); (4) the message
     before the window names the folder it expected. A folder outside the connected folders cannot be told: it is saved as chosen, as before. */
  var clientDirs = {};
  function clientKey(info) { return info && F.norm(info.sname) ? F.norm(info.sname) + '|' + F.tokens(info.fname || '').join(' ') : ''; }
  function rememberClient(info, client, apps, label) {
    var k = clientKey(info); if (!k || !client || !client.handle) return;
    var cur = clientDirs[k] || {}; clientDirs[k] = { client: client.handle, apps: apps || cur.apps || null, label: label || cur.label || (client.parts ? client.parts.join(' \\ ') : ''), clientLabel: client.parts ? client.parts.join(' \\ ') : cur.clientLabel || '' };
  }
  function clientStart(info) { var c = clientDirs[clientKey(info)]; return c ? (c.apps || c.client) : null; }
  function expectedLabel(info) { var c = clientDirs[clientKey(info)]; return c ? (c.label || c.clientLabel || '') : ''; }
  function clientPickerId(info, base) {
    var k = clientKey(info); if (!k) return base;
    var h = 0; for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0;
    return ('wr-' + (base || 'save').replace(/[^a-z0-9_-]/gi, '').slice(0, 12) + '-' + h.toString(36)).slice(0, 32);
  }
  async function otherClientOf(handle, info) {
    var dir = await parentDir(handle).catch(function () { return null; }); if (!dir) return '';
    return (dir.parts || []).filter(function (p) { return F.parseClient(p) && !/^\d/.test(p) && !F.clientMatches(p, info.sname, info.fname); })[0] || '';
  }
  /* every Save window of this page: the client's own folder (or the client's own window id), and a refusal of another client's folder */
  async function pickSave(po, info, w) {
    w = w || (typeof window !== 'undefined' ? window : null); po = Object.assign({}, po);
    var st = po.startIn || clientStart(info); if (st) { po.startIn = st; delete po.id; } else po.id = clientPickerId(info, po.id);
    for (;;) {
      var h = await w.showSaveFilePicker(po);
      var o = await ownedBy(h, info).catch(function () { return 'unknown'; });
      if (o !== 'no') return h;
      var other = await otherClientOf(h, info).catch(function () { return ''; });
      try { var f = await h.getFile(); if (f && f.size === 0 && h.remove) await h.remove(); } catch (e) { /* an empty file the window made stays */ }
      var exp = expectedLabel(info);
      var again = await yesNo('That is ' + (other || 'another client') + '\u2019s folder - not saved', ['This overview is ' + F.clientFolderName(info.sname, info.fname) + '\u2019s.', exp ? 'Expected folder: ' + exp + '.' : 'Choose a folder inside ' + F.clientFolderName(info.sname, info.fname) + '.'], 'Choose again', 'Cancel');
      if (!again) throw abort();
      if (!po.startIn && clientStart(info)) { po.startIn = clientStart(info); delete po.id; }
    }
  }
  function keyOf(info) { return JSON.stringify([info.kind || '', F.norm(info.sname), F.norm(info.fname), (info.insurers || [])[0] || '', (info.products || []).join(' '), (info.kinds || []).join(' '), info.premium || 0]); }

  /* ---------- the flow of a first Save ----------
     ctx: { kind: 'factfind' for the Fact Find (its "2. Fact Find" folder, no deal folder), info, name, hints: [file handles], sibling: the saved file (a PDF goes beside it), openedHandle, picker(startIn), toast(text, ms), retry(), startedAt }
     Resolves { handle, folder: { label, apps, name, created, key } | null }; rejects AbortError when the adviser has been told to click again. */
  async function open(ctx) {
    var started = ctx.startedAt || Date.now(), activation = started, key = keyOf(ctx.info), ff = ctx.kind === 'factfind', ov = ctx.kind === 'overview', made = false;
    async function fallback(reason, deepest, needsClick) {
      var exp = expectedLabel(ctx.info); if (reason && exp && reason.indexOf(exp) < 0) reason += ' Expected folder: ' + exp + '.';          /* Studio 3.10.31 (item 6) */
      deepest = deepest || clientStart(ctx.info);
      if (reason) ctx.toast(reason, 20000);
      if (reason && (needsClick || Date.now() - activation > 3000)) {                       // the browser's Save window needs a fresh click: a slow search or a prompt has used this one up
        toastButton(reason, 'Choose where to save', function () { ctx.retry(); });
        throw abort();
      }
      return { handle: await ctx.picker(deepest || null), folder: null };
    }
    await load();
    var all = withPaths(), keys = Object.keys(all);
    if (!F.enabled() || !keys.length) return { handle: await ctx.picker(clientStart(ctx.info)), folder: null };            // not connected: the normal Save window (Studio 3.10.31: in the client's own folder when this tab knows it)
    /* Client Overview Studio 1.0: a connected folder whose saved link Chrome never answers about (measured on Paul's laptop: both stored folders loaded at once and queryPermission got no answer for as long as it was waited for) held a Save up for ever, with no word.
       Every folder is asked about at the same moment with a limit; only a folder Chrome says "not yet" about is asked for (a click is behind it, the adviser has time to say Allow); a silent one is named, and the Save falls back to its window with the reason. */
    var T = TIMEOUTS, liveRoots = {}, silent = [], askDeadline = Date.now() + (T.saveAsk || 15000);
    var answers = await Promise.all(keys.map(function (rk) { return race(queryRoot(all[rk].handle), T.saveQuery || 3000); }));
    for (var i = 0; i < keys.length; i++) {
      var rk = keys[i], ra = answers[i];
      if (ra === 'prompt') ra = await race(requestRoot(all[rk].handle), Math.max(1, askDeadline - Date.now()));
      if (ra === 'granted') liveRoots[rk] = all[rk]; else if (ra === SLOW) silent.push(LABEL[rk]);
    }
    if (!Object.keys(liveRoots).length) return fallback(silent.length ? 'Chrome is not answering about ' + silent.join(' and ') + ': the saved ' + (silent.length > 1 ? 'links look' : 'link looks') + ' out of date. Click Folders… and choose ' + (silent.length > 1 ? 'them' : 'it') + ' again.' : 'Chrome has not given this page access to your client folders. Click Folders… and choose them again, and Allow when Chrome asks.', null, true);
    var cand = null, rootKey = null, rel = null, apps = null, label = '', cached = cache[key];
    try {
      if (ctx.sibling) {                                                                         // a PDF beside the saved file
        var sib = await F.dirOfFile(liveRoots, ctx.sibling, ov ? F.RULES.year : ff ? F.RULES.factFind : undefined);
        if (sib) { apps = sib.handle; rootKey = sib.rootKey; rel = sib.parts; label = sib.parts.join(' \\ '); }
      }
      if (!apps) {
        var res = cached ? { pick: cached, reason: 'cached' } : await withTimeout(ov ? F.resolveOverview(liveRoots, ctx.info, { hints: ctx.hints || [] }) : ff ? F.resolveFactFind(liveRoots, ctx.info, { hints: ctx.hints || [] }) : F.resolveTarget(liveRoots, ctx.info, { hints: ctx.hints || [] }), 25000);
        if (res.reason === 'names') return fallback('Fill in the client\u2019s names first, so the page can find the client\u2019s folder. Choose where to save instead.', res.deepest || null);
        if (res.reason === 'client') return fallback('No folder named \u201c' + F.clientFolderName(ctx.info.sname, ctx.info.fname) + '\u201d was found in your connected folders. Choose where to save instead.', res.deepest || null);
        if (res.reason === 'ff') return fallback('The client\u2019s folder has no \u201c2. Fact Find\u201d folder yet, and this page never creates a folder. Choose where to save instead.', res.deepest);
        if (res.reason === 'deal') return fallback('The client\u2019s folder has no deal folder with an Applications folder in it. Choose where to save instead.', res.deepest);
        if (res.ask) {
          var chosen = await ask(ov ? 'The client has a folder in more than one place. Pick the right one (nothing is saved or created until you do).' : ff ? 'More than one \u201c2. Fact Find\u201d folder could be this client\u2019s. Pick the right one (nothing is saved until you do).' : 'More than one folder could be this application\u2019s. Pick the right one (nothing is saved until you do).', res.ask);
          activation = Date.now();
          if (!chosen) return fallback('', res.deepest);
          cand = chosen;
        } else {
          cand = res.pick;
          if (res.reason === 'best' && !cache[key + '|ok']) {
            var yes = await yesNo('Save to this folder?', [F.labelOf(cand)], 'Save here', 'Choose where to save instead'); activation = Date.now();
            if (!yes) return fallback('', cand.apps);
          }
        }
        cache[key] = cand; cache[key + '|ok'] = true;
        apps = cand.apps; rootKey = cand.client.rootKey; rel = F.relOf(cand); label = F.labelOf(cand);
        rememberClient(ctx.info, cand.client, cand.apps, label);          /* Studio 3.10.31 (item 6): kept for every later Save window of this client (the PDF, the Fact Find write-back) */
      }
      var rootPath = (all[rootKey] || {}).path, chk = F.pathCheck(rootPath, rel, ctx.name), longName = null;
      /* Risk Application 1.8 / Studio 3.10.3 (Paul 08/12/2026, item 3): a path that would pass the Windows limit is saved under a shorter name (no p.m., the client's initials + surname, no cents) when one fits; the PDF follows the saved file's step */
      if (chk.known && (!chk.ok || cache[key + '|step'])) {
        var fit = F.fittingName(rootPath, rel, ctx.name, cache[key + '|step'] || 0, ctx.info);
        if (fit && fit.step) { longName = ctx.name; ctx.name = fit.name; cache[key + '|step'] = fit.step; chk = F.pathCheck(rootPath, rel, ctx.name); }
      }
      if (chk.known && !chk.ok) return fallback(F.tooLongText(chk, ctx.name), apps || (cand && cand.client && cand.client.handle));
      if (ov && !apps) { apps = await F.ensureOverview(cand); made = true; cand.apps = apps; rememberClient(ctx.info, cand.client, apps, label); }                  // the one folder this page makes: 1. Overview and the year, inside the client's folder, after the path length is known to fit
      var probe = await F.probeFile(apps, ctx.name, ctx.openedHandle), handle, created = false;
      if (probe.exists && !probe.same) {
        var rep = await yesNo('Replace the existing file?', ['A file with this name is already in ' + label + ':', ctx.name], 'Replace it', 'Keep it and choose where to save'); activation = Date.now();
        if (!rep) return fallback('The existing file was kept. Choose another folder or name.', apps);
      }
      if (probe.exists) handle = probe.handle; else { handle = await F.makeFile(apps, ctx.name); created = true; }
      return { handle: handle, folder: { label: label + (made ? ' (the folder was made)' : ''), apps: apps, name: ctx.name, created: created, key: key, unchecked: !chk.known, madeFolder: made, shortened: longName ? { from: longName, to: ctx.name } : null } };
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      delete cache[key]; delete cache[key + '|ok'];
      return fallback('Could not look through your client folders (' + (e && e.message ? e.message : 'unknown') + '). Choose where to save instead.', null);
    }
  }
  /* A write into the folder failed: an empty file this save created is removed, and the folder is looked for again next time. */
  function failed(folder) { if (!folder) return Promise.resolve(false); delete cache[folder.key]; delete cache[folder.key + '|ok']; return folder.created ? F.discardEmpty(folder.apps, folder.name) : Promise.resolve(false); }
  /* How long each step of a folder search may take before the page says so instead of waiting for ever (milliseconds; Client Overview Studio 0.96: the search had no limit, and a permission question Chrome was still waiting on, or a slow OneDrive
     folder, left "Looking for the client's folder..." on the screen for good). The tests make them short. */
  var TIMEOUTS = { permission: 45000, find: 45000, list: 60000, walk: 15000, stopLink: 8000, askAgain: 4000, askNext: 3000, queryWait: 1200, probe: 2500, saveQuery: 3000, saveAsk: 15000, policyFolder: 5000, openFile: 20000 };
  var SLOW = { slow: true };
  function race(p, ms) { return new Promise(function (resolve, reject) { var t = setTimeout(function () { resolve(SLOW); }, ms); Promise.resolve(p).then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); }); }); }
  /* Round 2.3 (Client Overview Studio 2.3): ONE listed file opened on its own, within TIMEOUTS.openFile. It rejects with the browser's own error (NotFoundError when the file was renamed, moved or replaced after the list was made),
     or with an error that has slow: true when OneDrive did not hand it over in time, so a caller can skip that file and go on with the others. */
  function openFile(handle) {
    return race(handle.getFile(), TIMEOUTS.openFile).then(function (f) {
      if (f === SLOW) { var e = new Error('It did not open within ' + Math.round(TIMEOUTS.openFile / 1000) + ' seconds.'); e.name = 'TimeoutError'; e.slow = true; throw e; }
      return f;
    });
  }
  /* One connected folder's state, asked for NOW (in the click's own turn): 'granted', 'prompt' or 'denied'; fail(text) hears why Chrome refused (Client Overview Studio 0.97). */
  function whyText(e) { return ((e && e.name) || 'Error') + (e && e.message ? ': ' + e.message : ''); }
  function queryRoot(h, fail) {
    try { return Promise.resolve(h.queryPermission ? h.queryPermission({ mode: 'readwrite' }) : 'granted').catch(function (e) { if (fail) fail(whyText(e)); return 'denied'; }); }
    catch (e) { if (fail) fail(whyText(e)); return Promise.resolve('denied'); }
  }
  function requestRoot(h, fail) {
    try { return Promise.resolve(h.requestPermission({ mode: 'readwrite' })).catch(function (e) { if (fail) fail(whyText(e)); return 'denied'; }); }
    catch (e) { if (fail) fail(whyText(e)); return Promise.resolve('denied'); }
  }
  var PERM_WORD = { asking: 'checking', prompt: 'waiting for your answer', granted: 'allowed', denied: 'not allowed', slow: 'no answer' };
  /* The connected folders Chrome lets this page read. 0.97: every folder is asked about at the same moment, so a folder that is already open never waits behind one Chrome is still asking about; with ask true (a click behind it) a folder that
     is not open is then asked for, one after the other as before. opts.early: resolves as soon as ONE folder is open ({ live, rest } where rest is a promise of the final set); otherwise when every folder has answered.
     opts.onPerm(states, why) hears each folder's state as it changes ({ 'New Business': 'allowed', ... }; why: what Chrome said when it refused).
     Resolves { live, rest, why } or { reason: 'connect' | 'access' | 'slow-find' | 'slow-permission', why }. */
  async function liveRoots(ask, say, opts) {
    var T = TIMEOUTS, early = !!(opts && opts.early); say('permission');
    var o = await race(load(), T.find); if (o === SLOW) return { reason: 'slow-find' };
    var all = withPaths(), keys = Object.keys(all);
    if (!F.enabled() || !keys.length) return { reason: 'connect' };
    var live = {}, st = {}, why = {}, last = null, deadline = Date.now() + T.permission, left = function () { return Math.max(1, deadline - Date.now()); };      // one limit for all the questions together
    var qa = {};                                                                                           // 1.0: has this folder answered the FIRST question ("is it open?") at all
    function tell() { if (opts && opts.onPerm) { var sv = {}, qv = {}; keys.forEach(function (k) { sv[LABEL[k]] = PERM_WORD[st[k]] || st[k]; qv[LABEL[k]] = !!qa[k]; }); opts.onPerm(sv, why, qv); } }
    var queries = keys.map(function (k) { st[k] = 'asking'; return race(queryRoot(all[k].handle, function (t) { why[k] = t; }), left()).then(function (v) { if (v !== SLOW) { qa[k] = true; tell(); } return v; }); });
    tell();
    var WAIT = { wait: true };
    var asks = keys.map(function (k, i) {
      var q = queries[i], quick = Promise.race([q, new Promise(function (r) { setTimeout(function () { r(WAIT); }, T.queryWait || 1200); })]);
      return quick.then(function (first) {
        if (first === SLOW || first === 'granted') return first;
        if (!ask) return first === WAIT ? q : first;
        /* Chrome says "not yet", or has not answered "is this folder open?" at all (Client Overview Studio 0.98: on Paul's screen both folders stayed at "checking" and, because the question was only asked after that answer, it was never asked):
           the question is asked now, while the click is still fresh, and whichever answer comes first counts. */
        if (first !== WAIT) { st[k] = 'prompt'; tell(); }
        var gate = first === WAIT || !last ? Promise.resolve() : Promise.race([last, new Promise(function (r) { setTimeout(r, T.askNext || 3000); })]);          // the next folder is asked after this one has answered, or after a few seconds, so a question Chrome never shows cannot hold the next one back
        var mine = gate.then(function () { st[k] = 'prompt'; tell(); return race(requestRoot(all[k].handle, function (t) { why[k] = t; }), left()); });          // 0.99: shown as asked the moment the question goes out (0.98 left it at "checking" when the first answer never came)
        last = mine.then(function () {}, function () {});
        return first === WAIT ? Promise.race([q.then(function (x) { return x === 'granted' ? x : mine; }), mine]) : mine;
      }).then(function (q) { q = q === SLOW ? 'slow' : q; st[k] = q; if (q === 'granted') live[k] = all[k]; tell(); return q; });
    });
    var finished = Promise.all(asks), firstOpen = new Promise(function (res) { asks.forEach(function (p) { p.then(function (q) { if (q === 'granted') res(); }); }); });
    await (early ? Promise.race([firstOpen, finished]) : finished);
    if (Object.keys(live).length) return { live: Object.assign({}, live), rest: finished.then(function () { return Object.assign({}, live); }), why: why };
    return { reason: keys.some(function (k) { return st[k] === 'slow'; }) ? 'slow-permission' : 'access', why: why };
  }
  /* The client's folders in the folders that are open; when there are none there and some folders are still being asked about, those are waited for (up to the permission limit) and searched too.
     Resolves { clients, skipped } (skipped: the folders that were not open, by name) or { slow: true }. */
  async function findInOpen(r, info, say) {
    var T = TIMEOUTS; say('find');
    var broken = [];                                                                                         // round 2.3: a connected folder (or a folder in it) that cannot be listed is named here; the other connected folder is still searched
    var clients = await race(F.findClients(r.live, info.sname, info.fname, broken), T.find);
    if (clients === SLOW) return { slow: true };
    var final = r.live;
    if (!clients.length && r.rest) {
      say('permission'); var fin = await race(r.rest, T.permission);
      if (fin !== SLOW) {
        final = fin; var more = {};
        Object.keys(fin).forEach(function (k) { if (!r.live[k]) more[k] = fin[k]; });
        if (Object.keys(more).length) { say('find'); var extra = await race(F.findClients(more, info.sname, info.fname, broken), T.find); if (extra === SLOW) return { slow: true }; clients = extra; }
      }
    }
    return { clients: clients, skipped: Object.keys(withPaths()).filter(function (k) { return !final[k]; }).map(function (k) { return LABEL[k]; }), broken: broken.map(function (b) { return { name: LABEL[b.rootKey] || b.rootKey, top: b.top, path: b.path, why: b.why }; }) };
  }
  /* The documents of the client's folder for the Client Overview's "Load from client folder": the connected folders are searched for the client, as for a Save, and the files that can be read are listed. Reads only.
     opts.onStage(stage) hears 'permission', 'find' and 'list' as the search goes on; opts.onPerm(states, why) hears what Chrome says about each folder. The list opens as soon as ONE connected folder is open (0.97).
     Resolves { label, files: [{ name, rel, handle }], skipped } or { reason: 'connect' | 'access' | 'names' | 'client' | 'slow-permission' | 'slow-find' | 'slow-list', why, skipped }. */
  /* Everything one client's folder offers the Overview (Studio 1.5): the documents of the standard folders (clientDocuments) and the client's POLICY FOLDERS (policyScan: each live one read for its schedules and statements,
     within TIMEOUTS.walk, what was not reached is named), put together, and the latest overview file for the comparison. Reads only. A walk that runs out of time hands back what it found with partial: true.
     Every file of a policy folder carries group (the index of its policy folder in groups) so the list can show one heading per policy. Resolves { files, groups, notLive, other, partial, unfinished, overview } or { slow: true }. */
  async function listClient(client, T) {
    var docSink = [], sink = {}, ovn = Promise.resolve().then(function () { return F.latestOverview(client); }).catch(function () { return null; });
    var failed = [], failWhole = function (e) { failed.push({ path: client.parts[client.parts.length - 1] || '', why: F.failWhy(e) }); };          // round 2.3: a part that cannot be read is said, it does not take the whole listing with it
    var both = await Promise.all([race(F.clientDocuments(client, { sink: docSink, perFolder: T.policyFolder }).catch(function (e) { failWhole(e); return docSink; }), T.list), race(F.policyScan(client, { sink: sink, ms: T.walk, perFolder: T.policyFolder }).catch(function (e) { failWhole(e); return sink; }), T.walk + 2000), race(ovn, T.walk)]);          // the three searches run together, each within its limit: one folder that never answers costs its own limit, not three in a row
    var fs = both[0] === SLOW ? docSink : both[0], one = both[1], scan = one === SLOW ? sink : one, docsPartial = both[0] === SLOW;
    scan.groups = scan.groups || []; scan.notLive = scan.notLive || []; scan.other = scan.other || [];
    if (one === SLOW) { scan.partial = true; scan.unfinished = scan.groups.filter(function (g) { return !g.done; }).map(function (g) { return g.name; }); }
    if (docsPartial && !fs.length && !scan.groups.some(function (g) { return g.files.length; })) return { slow: true };                    // nothing at all came back: as before, the search failed (slow-list)
    F.joinSchedules(fs, scan.groups);
    var flat = fs.slice();
    /* a provident or pension fund goes to Group benefits, a legacy plan to the legacy plan of Medical aid, will & short-term (Paul, 25 November), the rest by their product */
    scan.groups.forEach(function (g) { (g.quotes || []).forEach(function (f) { flat.push(f); }); });                                                  // the review documents found inside a policy folder (1.6): among the other documents, in no group (a review file is never a schedule)
    scan.groups.forEach(function (g, i) { g.files.forEach(function (f) { if (f.group == null) { f.group = i; flat.push(f); } }); g.special = g.p.special || ''; g.block = g.special === 'group' ? 'group' : g.special === 'legacy' ? 'other' : g.p.kind === 'investments' ? 'investments' : g.p.kind === 'policies' ? 'policies' : ''; g.pick = F.newestOf(g.files); });
    var ov = both[2] === SLOW ? null : both[2];
    var unreadable = (fs.unreadable || []).concat(scan.unreadable || [], failed);
    if (scan.error) unreadable.push({ path: client.parts[client.parts.length - 1] || '', why: scan.error });
    flat.forEach(function (f) { if (f && !f.base) { f.base = client.parts; f.rootKey = client.rootKey; } });          // where the file was found, so a failure can say how long its full path is
    var accepted = []; scan.groups.forEach(function (g) { (g.accepted || []).forEach(function (f) { accepted.push(f); }); });          // Studio 3.5.1: names of the accepted quotes, for the cover proposal a policy was issued from
    return { accepted: accepted, unreadable: unreadable, files: flat, groups: scan.groups, notLive: scan.notLive, other: scan.other, partial: !!scan.partial, docsPartial: docsPartial, unfinished: scan.unfinished || [], overview: ov };
  }
  /* The documents of the client's folder for the Client Overview's "Load from client folder": the connected folders are searched for the client, as for a Save, and the files that can be read are listed (the standard folders' and every live policy folder's). Reads only.
     opts.onStage(stage) hears 'permission', 'find' and 'list' as the search goes on; opts.onPerm(states, why) hears what Chrome says about each folder. The list opens as soon as ONE connected folder is open (0.97).
     Resolves { label, files: [{ name, rel, handle, group? }], groups, notLive, other, partial, unfinished, overview, skipped } or { reason: 'connect' | 'access' | 'names' | 'client' | 'slow-permission' | 'slow-find' | 'slow-list', why, skipped }. */
  async function clientFiles(info, opts) {
    var say = (opts && opts.onStage) || function () {}, T = TIMEOUTS, r = await liveRoots(true, say, { early: true, onPerm: opts && opts.onPerm });
    if (r.reason) return { reason: r.reason, why: r.why };
    if (F.norm(info.sname) === '') return { reason: 'names' };
    var f = await findInOpen(r, info, say);
    if (f.slow) return { reason: 'slow-find' };
    var clients = f.clients;
    if (!clients.length) return { reason: f.broken.some(function (b) { return b.top; }) ? 'stale' : 'client', skipped: f.skipped, broken: f.broken };
    if (clients.length === 1) rememberClient(info, clients[0], null, null);          /* Studio 3.10.31 (item 6): a Load keeps the client's own folder for the Save windows */
    say('list'); var parts = [];
    for (var c = 0; c < clients.length; c++) { var one = await listClient(clients[c], T); if (one.slow) return { reason: 'slow-list' }; parts.push(one); }
    var out = F.mergeClientLists(parts); out.label = clients[0].parts.join(' \\ '); out.skipped = f.skipped; out.broken = f.broken;
    if (!out.files.length && !out.groups.length && out.unreadable.length) return { reason: 'stale', broken: out.unreadable.map(function (x) { return { name: x.path, top: true, path: '', why: x.why }; }), skipped: f.skipped };          // the client's own folder could not be read at all: its saved link may be out of date                    // the same client in both places: a policy folder of the same name is listed once
    return out;
  }
  /* The counter offer files of the client (round 1.2): found like clientFiles (the same early start, the same limits), but the list is what is in the policy folders' "Counter Offer Letter" subfolders. Reads only. */
  async function counterFiles(info, opts) {
    var say = (opts && opts.onStage) || function () {}, T = TIMEOUTS, r = await liveRoots(true, say, { early: true, onPerm: opts && opts.onPerm });
    if (r.reason) return { reason: r.reason, why: r.why };
    if (F.norm(info.sname) === '') return { reason: 'names' };
    var f = await findInOpen(r, info, say);
    if (f.slow) return { reason: 'slow-find' };
    if (!f.clients.length) return { reason: f.broken.some(function (b) { return b.top; }) ? 'stale' : 'client', skipped: f.skipped, broken: f.broken };
    say('list'); var files = [], unreadable = [], olderYears = [];
    for (var c = 0; c < f.clients.length; c++) { var fs = await race(F.counterOfferDocuments(f.clients[c]), T.list); if (fs === SLOW) return { reason: 'slow-list' }; (fs.unreadable || []).forEach(function (x) { unreadable.push(x); }); (fs.olderYears || []).forEach(function (x) { olderYears.push(x); }); fs.forEach(function (x) { x.base = f.clients[c].parts; x.rootKey = f.clients[c].rootKey; }); files = files.concat(fs); }
    return { label: f.clients[0].parts.join(' \\ '), files: files, skipped: f.skipped, broken: f.broken, unreadable: unreadable, olderYears: olderYears };          /* Studio 3.10.21: older year folders, history */
  }
  /* Studio 3.10.41: the files that may hold the reason for a loading (folders.reasonDocuments), found like counterFiles. Reads only. */
  async function reasonFiles(info, opts) {
    var say = (opts && opts.onStage) || function () {}, T = TIMEOUTS, r = await liveRoots(true, say, { early: true, onPerm: opts && opts.onPerm });
    if (r.reason) return { reason: r.reason, why: r.why };
    if (F.norm(info.sname) === '') return { reason: 'names' };
    var f = await findInOpen(r, info, say);
    if (f.slow) return { reason: 'slow-find' };
    if (!f.clients.length) return { reason: 'client' };
    var files = [];
    for (var c = 0; c < f.clients.length; c++) { var fs = await race(F.reasonDocuments(f.clients[c]), T.list); if (fs === SLOW) return { reason: 'slow-list' }; files = files.concat(fs); }
    return { files: files };
  }
  /* The adviser picks the client's OWN folder in the browser's folder window (a click behind it, a button the adviser presses: 0.99 never opens it by itself): choosing it is the permission, so Chrome asks nothing else. For when Chrome will not ask about the connected folders. No starting folder is passed (a stored folder is the thing Chrome may not be answering about): Chrome opens the window where it was last used. Resolves { label, files, picked: true } or { reason: 'cancelled' | 'unsupported' | 'error' | 'slow-list', why }. */
  async function pickClientFolder() {
    if (!F.enabled()) return { reason: 'unsupported' };
    var opts = { id: 'wr-client-folder', mode: 'read' };                                       // no starting folder is passed: a stored folder is the very thing Chrome may not be answering about; Chrome opens the window where it was last used for this id
    var h; try { h = await window.showDirectoryPicker(opts); } catch (e) { return e && e.name === 'AbortError' ? { reason: 'cancelled' } : { reason: 'error', why: whyText(e) }; }
    var one = await listClient({ handle: h, parts: [h.name] }, TIMEOUTS);
    if (one.slow) return { reason: 'slow-list' };
    return { label: h.name, files: one.files, groups: one.groups, notLive: one.notLive, other: one.other, partial: one.partial, docsPartial: one.docsPartial, unfinished: one.unfinished, overview: one.overview, picked: true };
  }
  /* The client's subfolder for a kind of document, for "Upload from client folder" (Client Overview Studio 0.6): the connected folders are searched for the client, as for a Save, and the folder where that kind of
     document is kept (or the client's folder) is returned so the file window can open in it. Reads only. Resolves { handle, label, several } or { reason: 'connect' | 'access' | 'names' | 'client' | 'slow-permission' | 'slow-find' | 'slow-list', why, skipped }. */
  async function clientFolder(info, kind, opts) {
    var say = (opts && opts.onStage) || function () {}, T = TIMEOUTS, r = await liveRoots(true, say, { early: true, onPerm: opts && opts.onPerm });
    if (r.reason) return { reason: r.reason, why: r.why };
    if (F.norm(info.sname) === '') return { reason: 'names' };
    var f = await findInOpen(r, info, say);
    if (f.slow) return { reason: 'slow-find' };
    var clients = f.clients;
    if (!clients.length) return { reason: f.broken.some(function (b) { return b.top; }) ? 'stale' : 'client', skipped: f.skipped, broken: f.broken };
    say('list'); var sub = await race(F.clientSubfolder(clients[0], kind), T.list);
    if (sub === SLOW) return { reason: 'slow-list' };
    return { handle: sub.handle, label: sub.parts.join(' \\ '), several: clients.length > 1 };
  }
  /* Studio 3.0 (spec 13.1): the client's newest Fact Find file, read from the connected folders. With ask false nothing is asked of Chrome (the Studio links by itself only when the folders are already allowed); with ask true
     (a click is behind it) Chrome may ask. Resolves { name, handle, text, label } or { reason }. */
  async function factFindFile(info, ask) {
    var noop = function () {}, r = await liveRoots(!!ask, noop, { early: true });
    if (r.reason) return { reason: r.reason };
    if (F.norm(info.sname) === '') return { reason: 'names' };
    var f = await findInOpen(r, info, noop); if (f.slow) return { reason: 'slow-find' };
    var best = null;
    for (var i = 0; i < f.clients.length; i++) { var c = await race(F.latestFactFind(f.clients[i]), TIMEOUTS.list); if (c && c !== SLOW && (!best || F.dateKey(c.name, c.rel).sort > F.dateKey(best.name, best.rel).sort)) best = c; }
    if (!best) return { reason: f.clients.length ? 'nofile' : 'client' };
    var file = await race(best.handle.getFile(), TIMEOUTS.openFile || 20000); if (file === SLOW) return { reason: 'slow-list' };
    return { name: best.name, handle: best.handle, text: await file.text(), label: best.rel.join(' \\ ') };
  }
  /* A small file kept at the top of a connected folder (the Presentation's key-points library, `wr-keypoints.json`): New Business first, then Client Files. Reads only. The browser is asked for a folder's permission
     only when ask is true (a click is behind it); otherwise only a folder that is already open to this page is read. Resolves { text, from } or null. */
  async function rootFile(name, ask) {
    await load();
    var all = withPaths(), keys = Object.keys(all);
    if (!F.enabled() || !keys.length) return null;
    for (var i = 0; i < keys.length; i++) {
      var h = all[keys[i]].handle;
      var q = await race(F.permission(h, !!ask), TIMEOUTS.permission); if (q === SLOW) return null;                      // a question Chrome is still waiting on never holds the page up
      if (q !== 'granted') continue;
      try { var f = await (await h.getFileHandle(name)).getFile(); return { text: await f.text(), from: LABEL[keys[i]] }; } catch (e) { /* not in this folder */ }
    }
    return null;
  }
  /* The client's files for the View buttons (Client Overview Studio 0.95): the connected folders are searched for the client, as for a Save, and the PDFs and pictures under the client's folder are listed. Reads only; kept for the visit
     (forgetIndex or a new client starts again). The browser is asked for a folder's permission only when opts.ask is true (a click is behind it). **0.96: the walk stops after TIMEOUTS.walk milliseconds** and hands back what it found with
     partial: true. Resolves { label, files: [{ name, rel, handle }], partial } or { reason: 'connect' | 'access' | 'names' | 'client' | 'slow-permission' | 'slow-find' }. */
  var idxCache = {};
  async function clientIndex(info, opts) {
    var ask = opts === true || !!(opts && opts.ask), say = (opts && opts.onStage) || function () {}, T = TIMEOUTS, r = await liveRoots(ask, say, { early: true, onPerm: opts && opts.onPerm });
    if (r.reason) return { reason: r.reason, why: r.why };
    if (F.norm(info.sname) === '') return { reason: 'names' };
    var key = F.norm(info.sname) + '|' + F.norm(info.fname);
    if (idxCache[key]) return idxCache[key];
    var fi = await findInOpen(r, info, say);
    if (fi.slow) return { reason: 'slow-find' };
    var clients = fi.clients;
    if (!clients.length) return { reason: 'client', skipped: fi.skipped };
    say('walk'); var files = [], partial = false;
    for (var c = 0; c < clients.length; c++) {
      var sink = [], one = await race(F.viewableFiles(clients[c], { sink: sink, ms: T.walk }), T.walk + 2000);
      files = files.concat(one === SLOW ? sink : one); if (one === SLOW || one.partial) partial = true;
    }
    return (idxCache[key] = { label: clients[0].parts.join(' \\ '), files: files, partial: partial });
  }
  function forgetIndex() { idxCache = {}; }
  function forget() { cache = {}; idxCache = {}; }
  function metaHTML(lastFolder) {
    var k = Object.keys(roots), line = !F.enabled() ? '' : k.length ? 'Folders connected: ' + k.map(function (x) { return LABEL[x]; }).join(', ') + '.' : 'Folders not connected: Save asks where to save. Click <b>Folders&hellip;</b> to connect them.';
    return (lastFolder ? '<div>Saved in <b>' + esc(lastFolder) + '</b></div>' : '') + (line ? '<div class="fnote">' + line + '</div>' : '');
  }

  /* Studio 3.6 (linked opening): the client's newest overview (.json) in "1. Overview" and its year folders, read with no click and no picker; { name, handle, text, label } or { reason }. */
  async function overviewFile(info, ask) {
    var noop = function () {}, r = await liveRoots(!!ask, noop, { early: true });
    if (r.reason) return { reason: r.reason };
    if (F.norm(info.sname) === '') return { reason: 'names' };
    var f = await findInOpen(r, info, noop); if (f.slow) return { reason: 'slow-find' };
    var best = null;
    for (var i = 0; i < f.clients.length; i++) { var c = await race(F.latestOverview(f.clients[i]), TIMEOUTS.list); if (c && c !== SLOW && c.json && (!best || F.dateKey(c.json.name, c.json.rel).sort > F.dateKey(best.name, best.rel).sort)) best = c.json; }
    if (!best) return { reason: f.clients.length ? 'nofile' : 'client' };
    var file = await race(best.handle.getFile(), TIMEOUTS.openFile || 20000); if (file === SLOW) return { reason: 'slow-list' };
    return { name: best.name, handle: best.handle, text: await file.text(), file: file, label: best.rel.join(' \\ ') };
  }
  /* Fact Find 6.2 / Studio 3.6 (Paul, 03/12/2026): ONE file per review, saved where it was opened and RENAMED, never copied. The new name is written in the file's own folder and the old name removed; when the folder cannot be
     reached the browser's own move() is tried; when neither works the file keeps its old name and the caller says so. Resolves { handle, renamed, removed, label }. A folder that is not open to this page is never asked for here (no click). */
  async function parentDir(handle) {
    await load(); var all = withPaths(), live = {};
    for (var k of Object.keys(all)) { var q = await race(queryRoot(all[k].handle), TIMEOUTS.saveQuery || 3000); if (q === 'granted') live[k] = all[k]; }
    return Object.keys(live).length ? F.dirOf(live, handle).catch(function () { return null; }) : null;
  }
  /* Studio 3.10.4 (Fix Skills chat, 08/12: one client's overview was found in ANOTHER client's folder): a remembered file is written to only when it is THIS client's. Resolves 'yes', 'no' or 'unknown' (not inside a connected folder and
     no client in its name: as before). The folders it lies in decide first, then the client in round brackets at the end of its name. */
  async function ownedBy(handle, info) {
    if (!handle || !info || !String(info.sname || '').trim()) return 'unknown';
    var dir = await parentDir(handle).catch(function () { return null; }), p = dir ? F.pathClient(dir.parts, info.sname, info.fname) : null;
    if (p === true) return 'yes'; if (p === false) return 'no';
    var n = F.nameClient(handle.name, info.sname, info.fname);
    return n === true ? 'yes' : n === false ? 'no' : 'unknown';
  }
  function otherText(handle) { return 'The file open before (' + (handle && handle.name || 'another file') + ') belongs to another client, so this client\u2019s file is saved in this client\u2019s own folder instead.'; }
  /* Studio 3.10.3 (Fix Skills chat's test of a5947ea, fault 2): EVERY Save into the client's folder is path-checked, a re-save of a file that was opened too. The folder of the file (dir, from parentDir)
     and the typed Windows path of its connected folder give the full length; over the limit the shorter name that fits (names = the Fact Find's { fname, sname }). null when nothing is known or it fits. */
  function fitIn(dir, name, names) {
    if (!dir || !dir.parts) return null;
    var path = (F.getPaths() || {})[dir.rootKey] || '', chk = F.pathCheck(path, dir.parts, name);
    if (!chk.known || chk.ok) return null;
    var fit = F.fittingName(path, dir.parts, name, 0, names);
    return fit && fit.step ? { name: fit.name, from: name } : { tooLong: chk };
  }
  /* The opened file's re-save: { handle } to write as before, or a new file under the shorter name in the same folder ({ handle, folder: { shortened, old } }); the old file is removed once the new one is written (one file only). */
  async function fitOpened(handle, names) {
    var dir = await parentDir(handle).catch(function () { return null; }), f = fitIn(dir, handle.name, names);
    if (!f || !f.name) return { handle: handle };
    var nh = await dir.handle.getFileHandle(f.name, { create: true });
    return { handle: nh, folder: { label: dir.parts.join(' \\ '), apps: dir.handle, name: f.name, created: true, key: '', shortened: { from: f.from, to: f.name }, old: handle.name } };
  }
  /* After the shorter-named file is written: remove the old long-named one (the page says so if it cannot). */
  async function dropOld(folder) {
    if (!folder || !folder.old || folder.old === folder.name) return true;
    try { await folder.apps.removeEntry(folder.old); return true; } catch (e) { return false; }
  }
  /* Studio 3.10.17 (a, rule F1: Save renames in place to today's date, never a copy, the old name gone; an Overview saved on 11/12 kept "updated 10.12.26"): when no connected folder answered (Chrome had asked for the folder's
     permission again after a restart), each connected folder still waiting is asked once, in the Save click's own turn, and the file's folder looked up again. */
  async function parentDirAsk(handle) {
    var dir = await parentDir(handle).catch(function () { return null; }); if (dir) return dir;
    await load(); var all = withPaths(), asked = false;
    for (var k of Object.keys(all)) { var q = await race(queryRoot(all[k].handle), TIMEOUTS.saveQuery || 3000); if (q === 'prompt') { var g = await race(requestRoot(all[k].handle), TIMEOUTS.saveQuery || 3000); if (g === 'granted') asked = true; } }
    return asked ? parentDir(handle).catch(function () { return null; }) : null;
  }
  /* Studio 3.10.17 (a): the file's folder is not known and the browser will not move the file: the Save window opens (where it was last used; never a stored folder as its start, round 0.98), under today's name, and the old file is removed by its own handle (one file only); a refusal is said. */
  async function renameByPicker(handle, newName, blob, wopts) {
    var w = typeof window !== 'undefined' ? window : null;
    if (!w || !w.showSaveFilePicker || !handle.remove) return null;
    var nh; try { nh = await pickSave({ suggestedName: newName, id: 'wr-rename-save', types: [{ description: 'Saved file (.json)', accept: { 'application/json': ['.json'] } }] }, (wopts && wopts.names) || {}, w); } catch (e) { return null; }          /* Studio 3.10.31 (item 6) */
    if (!nh || nh.name === handle.name) return null;
    await FF.util.writeVerified(nh, blob, wopts);
    var removed = false; try { await handle.remove(); removed = true; } catch (e) { removed = false; }
    return { handle: nh, renamed: true, removed: removed, old: handle.name, label: '' };
  }
  /* Studio 3.10.22 (C, the Fix Skills chat's real Save on 3.10.20: written at today's time, still under the previous day's name): since 3.10.19 a Save first drafts the client texts (Claude calls), so by the time it renamed the file
     Chrome no longer counted the click: the connected folder's permission prompt and the Save window were refused and the file was written under its old name. Everything that needs the click is now done AT the click, before the
     drafts: the connected folders are asked, and when the file's folder is still not known and the browser cannot move it, the Save window opens at once under today's name. saveRenamed then uses what was prepared. */
  async function prepareRename(handle, newName, info) {
    if (!handle || handle.name === newName) return { same: true };
    var dir = await parentDirAsk(handle).catch(function () { return null; });
    if (dir) return { dir: dir };
    if (handle.move) return { dir: null };
    var w = typeof window !== 'undefined' ? window : null;
    if (!w || !w.showSaveFilePicker || !handle.remove) return { dir: null };
    var nh = null; try { nh = await pickSave({ suggestedName: newName, id: 'wr-rename-save', types: [{ description: 'Saved file (.json)', accept: { 'application/json': ['.json'] } }] }, info || {}, w); } catch (e) { nh = null; }          /* Studio 3.10.31 (item 6) */
    return nh && nh.name !== handle.name ? { dir: null, picked: nh } : { dir: null, refused: true };
  }
  /* Studio 3.10.32 (item 10, the Fix Skills chat's audit: an overview saved today kept a second JSON of the same review beside it): after the overview is written and read back, any OTHER overview file (.json) in the same folder that is
     THIS client's (its own header names) and of the SAME review year is removed; another client's, another year's, or a file that cannot be read is never touched. Resolves the names removed. */
  async function oneOverview(handle, info, year, keepText) {
    var dir = await parentDir(handle).catch(function () { return null; }), dh = dir ? dir.handle : null;
    if (!dh) { var cs = clientStart(info); if (cs && cs.getFileHandle) { try { var same = await cs.getFileHandle(handle.name); if (same && (!same.isSameEntry || await same.isSameEntry(handle))) dh = cs; } catch (e) { dh = null; } } }
    if (!dh || !dh.entries) return [];
    var gone = [], yr = String(year || '');
    for await (var e of dh.entries()) {
      var nm = e[0], fh = e[1]; if (!fh || fh.kind !== 'file' || nm === handle.name || !/\.json$/i.test(nm) || !/overview/i.test(nm)) continue;
      try {
        var j = JSON.parse(await (await fh.getFile()).text()), h = j && j.header || {};
        if (!j || j.app !== 'wr-overview' || !F.clientMatches(F.clientFolderName(h.sname || '', h.fname || ''), info.sname, info.fname)) continue;
        var d = /(\d{4})\s*$/.exec(String(h.overviewDate || h.meetingDate || '')), y = String(h.reviewYear || (d ? d[1] : ''));
        if (!yr || y !== yr) continue;
        await dh.removeEntry(nm); gone.push(nm);
      } catch (x) { /* not readable: kept */ }
    }
    return gone;
  }
  async function saveRenamed(handle, newName, blob, opts) {
    opts = opts || {};
    var prep = opts.prep && !opts.prep.same ? opts.prep : null;
    if (prep && prep.picked) {
      await FF.util.writeVerified(prep.picked, blob, { pdf: !!opts.pdf });
      var gone = false; try { await handle.remove(); gone = true; } catch (e) { gone = false; }
      return { handle: prep.picked, renamed: true, removed: gone, old: handle.name, label: '' };
    }
    var dir = prep ? prep.dir : await parentDirAsk(handle);
    if (!dir && opts.names) { var cs0 = clientStart(opts.names); if (cs0 && cs0.getFileHandle) { try { var sm = await cs0.getFileHandle(handle.name); if (sm && sm.isSameEntry && await sm.isSameEntry(handle)) dir = { handle: cs0, parts: [expectedLabel(opts.names) || cs0.name] }; } catch (e) { dir = null; } } }          /* Studio 3.10.32 (item 10): the client's folder this tab found holds the file: renamed there, never kept under the old name */
    var label = dir ? dir.parts.join(' \\ ') : '';
    var f = fitIn(dir, newName, opts.names), shortened = null; if (f && f.name) { shortened = { from: newName, to: f.name }; newName = f.name; }
    var wopts = { pdf: !!opts.pdf };
    if (handle.name === newName) { await FF.util.writeVerified(handle, blob, wopts); return { handle: handle, renamed: false, removed: false, label: label, shortened: shortened }; }
    if (dir) {
      var nh = await dir.handle.getFileHandle(newName, { create: true });
      await FF.util.writeVerified(nh, blob, wopts);
      var removed = false; try { await dir.handle.removeEntry(handle.name); removed = true; } catch (e) { removed = false; }
      return { handle: nh, renamed: true, removed: removed, old: handle.name, label: label, shortened: shortened };
    }
    await FF.util.writeVerified(handle, blob, wopts);
    if (handle.move) { try { var was = handle.name; await handle.move(newName); return { handle: handle, renamed: true, removed: true, old: was, label: '' }; } catch (e) { /* the browser would not move it */ } }
    if (!opts.pdf && !prep) { var pk = await renameByPicker(handle, newName, blob, Object.assign({}, wopts, { names: opts.names })).catch(function () { return null; }); if (pk) return pk; }
    return { handle: handle, renamed: false, removed: false, kept: handle.name, label: '' };
  }
  /* Start next review (6.2): next year's folder of the client's "2. Fact Find" ("2. Fact Find\\<year>", made when missing), found from where last year's file lies, else from the client's names. Resolves { handle, label } or null. */
  async function reviewDir(handle, info, year) {
    await load(); var all = withPaths(), live = {};
    for (var k of Object.keys(all)) { var q = await race(queryRoot(all[k].handle), TIMEOUTS.saveQuery || 3000); if (q === 'granted') live[k] = all[k]; }
    if (!Object.keys(live).length) return null;
    var ffDir = null, parts = null;
    var d = handle ? await F.dirOf(live, handle).catch(function () { return null; }) : null;
    if (d) { var idx = -1; d.parts.forEach(function (p, i) { if (F.RULES.factFind.test(F.norm(p))) idx = i; }); if (idx >= 0) { var h = live[d.rootKey].handle; for (var i = 0; i <= idx; i++) h = await h.getDirectoryHandle(d.parts[i]); ffDir = h; parts = d.parts.slice(0, idx + 1); } }
    if (!ffDir && info) { var res = await F.resolveFactFind(live, info, { hints: handle ? [handle] : [] }).catch(function () { return null; }); if (res && res.pick) { ffDir = res.pick.apps; parts = F.relOf(res.pick); } }
    if (!ffDir) return null;
    var y = await F.ensureFactFindYear(ffDir, year);
    return { handle: y, label: parts.concat([String(year)]).join(' \\ ') };
  }
  /* The text of a renamed save for the screen: where it went, and the old name if it could not be removed (Paul: never leave a second copy without saying so). */
  function renamedText(r, what) {
    if (!r) return '';
    if (r.renamed && !r.removed && r.old) return what + ' saved as ' + r.handle.name + '. The browser could not remove the old file ' + r.old + (r.label ? ' in ' + r.label : '') + ': delete it yourself, so there is only one.';
    if (r.kept) return what + ' saved under its old name ' + r.kept + ': the browser could not rename it here.';
    return what + ' saved' + (r.renamed ? ' as ' + r.handle.name : '') + (r.label ? ' in ' + r.label : '') + (r.shortened ? ' (a shorter name: the full name was too long for Windows)' : '') + '.';
  }
  FF.foldersUI = { oneOverview: oneOverview, pickSave: pickSave, rememberClient: rememberClient, clientStart: clientStart, expectedLabel: expectedLabel, clientPickerId: clientPickerId, ownedBy: ownedBy, otherText: otherText, factFindFile: factFindFile, parentDir: parentDir, reviewDir: reviewDir, overviewFile: overviewFile, saveRenamed: saveRenamed, prepareRename: prepareRename, fitOpened: fitOpened, dropOld: dropOld, fitIn: fitIn, renamedText: renamedText, init: init, connect: connect, open: open, clientFiles: clientFiles, counterFiles: counterFiles, reasonFiles: reasonFiles, clientFolder: clientFolder, pickClientFolder: pickClientFolder, clientIndex: clientIndex, forgetIndex: forgetIndex, timeouts: TIMEOUTS, openFile: openFile, rootFile: rootFile, failed: failed, forget: forget, metaHTML: metaHTML, ask: ask, connected: function () { return Object.keys(roots); } };
})();
