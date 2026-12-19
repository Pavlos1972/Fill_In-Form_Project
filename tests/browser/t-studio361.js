/* Fact Find 6.2.1 and Client Overview Studio 3.6.1 (Paul, 03/12/2026 15:36): two tabs of one client never show different facts. On the real pages over a REAL folder tree in the browser's private file system,
   with the INVENTED client Daniel Marsh (tests/fixtures/daniel-marsh.js), as in t-studio36.js.
   1. The Studio and the Fact Find open side by side; the Studio saves (which writes the Fact Find): the Fact Find tab shows the new figure by itself, with no click.
   2. The Fact Find tab has unsaved changes of its own: the next save in the Studio gives the bar "Updated by the Overview - reload" and changes nothing until Reload is clicked.
   3. Refresh of the Fact Find tab with a dirty draft OLDER than the file: the file is shown, no "Unsaved changes found".
   4. The Studio opened from the Fact Find while a same-client overview draft is in this browser and the browser refused the full hand-over (no room): no Restore question.
   Every part fails on 6.2 / 3.6. Screenshot s361-bar. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const DM = require(path.join(__dirname, '..', 'fixtures', 'daniel-marsh.js'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const FFNAME = 'Fact Find (Audio to Text) - 15.09.26 - (Daniel Marsh)';
const ffj = JSON.parse(JSON.stringify(DM.FF)); ffj.schema = '6.1'; ffj.f.date = { v: '15/09/2026' };          // a meeting before the Satrix statement of 30/09/2026, so the statement is the newer source
ffj.l.risk[0].d.spend = 'R 4 000.00'; ffj.l.risk[0].st = 'confirmed';                  // Paul typed R4,000: the schedule says R4,850 (a clash, never replaced)
ffj.l.inv[1].d.val = 'R 30 000.00'; ffj.l.inv[1].st = 'heard';                         // Satrix said in the meeting: the statement proves R38,000
ffj.f.pa_actions = { v: '1. Paperwork\n- Request the current schedules', st: 'confirmed' }; ffj.f.n_cover = { v: 'A meeting note', st: 'confirmed' };
const TREE = { NB: { 'Marsh, Daniel': { '1. Overview': {}, '2. Fact Find': { '2026': { [FFNAME + '.json']: JSON.stringify(ffj), [FFNAME + '.pdf']: '%PDF-1.4 the meeting PDF' } } }, '1. ON HOLD': {} }, CF: {} };

srv.listen(0, async () => {
  const base = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => {
    window.showDirectoryPicker = async o => { const h = window.__rootsById && window.__rootsById[o.id]; if (!h) { const e = new Error('cancelled'); e.name = 'AbortError'; throw e; } return h; };
    window.showSaveFilePicker = async () => { window.__picker = (window.__picker || 0) + 1; const e = new Error('no window in this test'); e.name = 'AbortError'; throw e; };
    window.showOpenFilePicker = async () => { window.__picker = (window.__picker || 0) + 1; const e = new Error('no window in this test'); e.name = 'AbortError'; throw e; };
    let fo; const FFo = window.FF || {};
    Object.defineProperty(FFo, 'folders', { configurable: true, enumerable: true, get() { return fo; }, set(v) {
      fo = v;
      v.saveHandle = async (key, h) => { const m = JSON.parse(localStorage.getItem('tf-handles') || '{}'); if (h) { const root = await navigator.storage.getDirectory(); m[key] = await root.resolve(h); } else delete m[key]; localStorage.setItem('tf-handles', JSON.stringify(m)); };
      v.loadHandle = async key => { const m = JSON.parse(localStorage.getItem('tf-handles') || '{}'); if (!m[key]) return null; try { let d = await navigator.storage.getDirectory(); for (const n of m[key]) d = await d.getDirectoryHandle(n); return d; } catch (e) { return null; } };
    } });
    window.FF = FFo;
  });
  const errs = [];
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push('studio: ' + e.message)); p.on('dialog', d => d.accept());
  await p.goto(base + 'overview.html'); await p.waitForTimeout(900);
  if (await p.$('#restoreDraft')) await p.click('#restoreNew');
  await p.evaluate(async spec => {
    const root = await navigator.storage.getDirectory();
    for await (const [n] of root.entries()) await root.removeEntry(n, { recursive: true });
    async function mk(d, s) { for (const [n, v] of Object.entries(s)) { if (typeof v === 'string') { const f = await d.getFileHandle(n, { create: true }), w = await f.createWritable(); await w.write(v); await w.close(); } else await mk(await d.getDirectoryHandle(n, { create: true }), v); } }
    await mk(root, spec);
    window.__rootsById = { 'wr-folder-a': await root.getDirectoryHandle('NB'), 'wr-folder-b': await root.getDirectoryHandle('CF') };
  }, TREE);
  await p.click('#moreMenu summary'); await p.click('#btnFolders'); await p.waitForSelector('dialog.fdlg[open]');
  await p.click('dialog.fdlg [data-key="A"] [data-pick]'); await p.waitForTimeout(250); await p.click('dialog.fdlg [data-key="B"] [data-pick]'); await p.waitForTimeout(250);
  await p.click('dialog.fdlg [data-done]'); await p.waitForTimeout(300);
  const ls = (parts) => p.evaluate(async parts => { let d = await navigator.storage.getDirectory(); try { for (const n of parts) d = await d.getDirectoryHandle(n); } catch (e) { return null; } const o = []; for await (const [n, h] of d.entries()) o.push(n + (h.kind === 'directory' ? '/' : '')); return o.sort(); }, parts);
  const read = (parts) => p.evaluate(async parts => { let d = await navigator.storage.getDirectory(); for (let i = 0; i < parts.length - 1; i++) d = await d.getDirectoryHandle(parts[i]); return await (await (await d.getFileHandle(parts[parts.length - 1])).getFile()).text(); }, parts);
  const toast = () => p.evaluate(() => { const t = document.querySelector('#toast'); return t && !t.hidden ? t.textContent : ''; });
  const names = await p.evaluate(() => ({ ff: FF.review.ffName({ f: { fname: { v: 'Daniel' }, sname: { v: 'Marsh' }, date: { v: '15/09/2026' } }, l: {} }, OV.schema.todayDMY()), ov: FF.review.ovName('Marsh', 'Daniel', OV.schema.todayDMY()), year: OV.schema.todayDMY().slice(-4) }));
  const FFY = ['NB', 'Marsh, Daniel', '2. Fact Find', '2026'];

  /* 1. Daniel's documents applied, the Fact Find linked from the folder (Link Fact Find…, as with a first visit), then Save */
  await p.evaluate(([src, d]) => {
    const D = JSON.parse(d), build = (function (FF, POLICY_LINES, CHANGE_LINES, CHANGE_PRINTED, FNA_LINES) { return eval('(' + src + ')'); })(D.FF, D.POLICY_LINES, D.CHANGE_LINES, D.CHANGE_PRINTED, D.FNA_LINES), s = build(window.OV);
    s.factFind = null; OV.app.setState(s);
  }, [DM.build.toString(), JSON.stringify({ FF: DM.FF, POLICY_LINES: DM.POLICY_LINES, CHANGE_LINES: DM.CHANGE_LINES, CHANGE_PRINTED: DM.CHANGE_PRINTED, FNA_LINES: DM.FNA_LINES })]);
  await p.waitForTimeout(300);
  await p.click('#btnLinkFF'); await p.waitForFunction(() => !!OV.app.ffHandle, null, { timeout: 15000 }).catch(() => {});
  ok(await p.evaluate(() => !!OV.app.ffHandle), '0. the Fact Find in 2. Fact Find\\2026 is linked from the folder');
  await p.evaluate(() => OV.app.save()); await p.waitForTimeout(900);
  const ffFile = async () => { const l = (await ls(FFY)).filter(n => /\.json$/.test(n)); return l.length === 1 ? JSON.parse(await read(FFY.concat([l[0]]))) : null; };
  const satrix = async v => { await p.evaluate(v => { const s = OV.app.state, it = s.blocks.investments.items.filter(i => i.provider === 'Satrix')[0]; it.gross = v; if (it.docv) it.docv.gross = v; OV.app.redraw(); }, v); };

  /* the Fact Find tab, opened from the Studio's Other forms (this client's file from the folder, with its file) */
  await p.click('#otherForms summary');
  const [q] = await Promise.all([ctx.waitForEvent('page'), p.click('#linkFF')]);
  q.on('pageerror', e => errs.push('factfind: ' + e.message)); q.on('dialog', d => d.accept());
  await q.waitForLoadState(); await q.waitForTimeout(2500);
  const qv = () => q.evaluate(() => { const r = FF.app.state.l.inv[1]; return { val: r && r.d.val, info: FF.app.state.f.n_info.v, bar: !!document.querySelector('#syncBar'), dlg: !!document.querySelector('#restoreDraft[open]') }; });
  ok((await qv()).val === 'R 38 000.00', '0. the Fact Find tab shows the saved R38,000: ' + JSON.stringify(await qv()));

  /* 1. a save in the Studio: the clean Fact Find tab follows by itself */
  await satrix(45000); await p.evaluate(() => OV.app.save()); await p.waitForTimeout(900);
  const f1 = await ffFile();
  ok(f1 && f1.l.inv[1].d.val === 'R 45 000.00', '1. the Studio wrote R45,000 into the Fact Find file');
  await q.waitForTimeout(1500);
  ok((await qv()).val === 'R 45 000.00', '1. the Fact Find tab shows R45,000 with no manual step: ' + JSON.stringify(await qv()));

  /* 2. the Fact Find tab has unsaved changes: a bar, nothing changed until Reload */
  await q.click('.nav button[data-sec="info"]'); await q.fill('[data-f="n_info"]', 'A NOTE TYPED IN THE FACT FIND TAB'); await q.click('h2'); await q.waitForTimeout(300);
  await satrix(46000); await p.evaluate(() => OV.app.save()); await p.waitForTimeout(900); await q.waitForTimeout(1500);
  const b2 = await qv(), barText = await q.evaluate(() => { const b = document.querySelector('#syncBar'); return b ? b.textContent : ''; });
  ok(b2.bar && /Updated by the Overview - reload/.test(barText) && b2.val === 'R 45 000.00' && b2.info === 'A NOTE TYPED IN THE FACT FIND TAB', '2. with unsaved changes the tab shows the bar and keeps its own: ' + JSON.stringify(b2) + ' ' + barText.slice(0, 90));
  await q.screenshot({ path: out + '/s361-bar.png', clip: { x: 0, y: 0, width: 1440, height: 260 } });
  if (b2.bar) { await q.click('#syncReload'); await q.waitForTimeout(1500); }
  const r2 = await qv();
  ok(r2.val === 'R 46 000.00' && !r2.bar, '2. Reload shows the saved file (R46,000): ' + JSON.stringify(r2));

  /* 3. Refresh with a dirty draft older than the file */
  await q.click('.nav button[data-sec="info"]'); await q.fill('[data-f="n_info"]', 'AN OLDER UNSAVED NOTE'); await q.click('h2'); await q.waitForTimeout(400);
  await satrix(47000); await p.evaluate(() => OV.app.save()); await p.waitForTimeout(900);
  await q.reload(); await q.waitForTimeout(3000);
  const r3 = await qv();
  ok(!r3.dlg && r3.val === 'R 47 000.00' && r3.info !== 'AN OLDER UNSAVED NOTE', '3. Refresh shows the newer file, no Unsaved changes question: ' + JSON.stringify(r3));

  /* 4. the Studio from the Fact Find with a same-client overview draft, the full hand-over refused by the browser */
  await p.evaluate(() => { OV.app.state.header.netIncome = 2; }); await p.fill('input[data-p="header.fname"]', 'Daniel').catch(() => {}); await p.click('h1').catch(() => {}); await p.waitForTimeout(400);
  const dr = await p.evaluate(() => localStorage.getItem('wr-overview-draft-dirty'));
  await q.evaluate(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === 'wr-handover') { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; throw e; } return set.call(this, k, v); }; localStorage.removeItem('wr-handover'); });
  if (await q.$('#restoreDraft[open]')) { await q.click('#restoreYes'); await q.waitForTimeout(500); }          // (an older build asked here at Refresh: answered, so part 4 is still tested on it)
  await q.click('#otherForms summary');
  const [op] = await Promise.all([ctx.waitForEvent('page'), q.click('#linkOV')]);
  op.on('pageerror', e => errs.push('studio2: ' + e.message)); op.on('dialog', d => d.accept());
  await op.waitForLoadState(); await op.waitForTimeout(3000);
  const o4 = await op.evaluate(() => ({ dlg: !!document.querySelector('#restoreDraft[open]'), sname: OV.app.state.header.sname, picker: window.__picker || 0 }));
  ok(dr === '1' && !o4.dlg && o4.sname === 'Marsh', '4. no Restore question for the same client (draft dirty: ' + dr + '): ' + JSON.stringify(o4));
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); srv.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
