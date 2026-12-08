/* Client Overview Studio 3.10.4 (Fix Skills chat, 08/12: one client's overview was found in ANOTHER client's "1. Overview\2026"). A REAL folder tree in the browser's private file system with two INVENTED clients, Otto Brink and
   Lena Voss. Otto's overview is opened from his folder, then the screen becomes Lena's (her names, as Fill from Fact Find or retyping does) and Save and Save PDF are pressed: both files must land in LENA's folder, Otto's folder
   keeps only his own file. Fails on 95ddf8d. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const OTTO = 'WR Overview - (Brink, Otto) - updated 01.12.26';
const TREE = { NB: { 'Brink, Otto': { '1. Overview': { '2026': {} }, '2. Fact Find': {} }, 'Voss, Lena': { '1. Overview': {}, '2. Fact Find': {} }, '1. ON HOLD': {} }, CF: {} };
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
  /* Otto's overview, opened from his folder */
  await p.evaluate(async name => {
    const s = OV.store.blank(); s.header.sname = 'Brink'; s.header.fname = 'Otto'; s.header.overviewDate = '01/12/2026';
    const root = await navigator.storage.getDirectory(), d = await (await (await (await root.getDirectoryHandle('NB')).getDirectoryHandle('Brink, Otto')).getDirectoryHandle('1. Overview')).getDirectoryHandle('2026');
    const h = await d.getFileHandle(name + '.json', { create: true }), w = await h.createWritable(); await w.write(OV.store.toJSON(s)); await w.close();
    OV.app.openText(await (await h.getFile()).text(), name + '.json', h);
  }, OTTO);
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => OV.app.fileName) === OTTO + '.json', 'Otto\'s overview is open from his folder');
  /* the screen becomes Lena's */
  await p.evaluate(() => { const st = OV.app.state; st.header.sname = 'Voss'; st.header.fname = 'Lena'; st.header.overviewDate = '08/12/2026'; OV.app.setState(st); });
  await p.click('#btnSave'); await p.waitForTimeout(2500);
  const yes = await p.$('dialog.fdlg[open] button'); if (yes) { const t = await p.evaluate(() => document.querySelector('dialog.fdlg[open]').innerText); if (/Save here/.test(t)) { await p.click('dialog.fdlg[open] >> text=Save here'); await p.waitForTimeout(1500); } }
  const otto = await ls(['NB', 'Brink, Otto', '1. Overview', '2026']), lenaOv = await ls(['NB', 'Voss, Lena', '1. Overview']), year = await p.evaluate(() => OV.schema.yearOf(OV.app.state));
  const lena = await ls(['NB', 'Voss, Lena', '1. Overview', String(year)]);
  ok(JSON.stringify(otto) === JSON.stringify([OTTO + '.json']), 'Otto\'s folder keeps only his own file: ' + JSON.stringify(otto));
  ok((lena || []).some(n => /^WR Overview - \(Voss, Lena\) - updated .*\.json$/.test(n)), 'Lena\'s overview is saved in HER folder: ' + JSON.stringify(lena) + ' / ' + JSON.stringify(lenaOv));
  await p.click('#btnPdf'); await p.waitForTimeout(2500);
  const otto2 = await ls(['NB', 'Brink, Otto', '1. Overview', '2026']), lena2 = await ls(['NB', 'Voss, Lena', '1. Overview', String(year)]);
  ok(JSON.stringify(otto2) === JSON.stringify([OTTO + '.json']), 'Save PDF: nothing written into Otto\'s folder: ' + JSON.stringify(otto2));
  ok((lena2 || []).some(n => /\(Voss, Lena\).*\.pdf$/.test(n)), 'Save PDF: the PDF lands in Lena\'s folder: ' + JSON.stringify(lena2));
  /* the same guard on the Fact Find page: Otto's Fact Find opened from his folder, the form becomes Lena's, Save */
  const q = await ctx.newPage(); q.on('pageerror', e => errs.push('fact find: ' + e.message)); q.on('dialog', d => d.accept());
  await q.goto(base + 'index.html'); await q.waitForTimeout(900); if (await q.$('#restoreDraft')) await q.click('#restoreNew');
  await q.evaluate(async () => {
    const root = await navigator.storage.getDirectory(), d = await (await (await root.getDirectoryHandle('NB')).getDirectoryHandle('Brink, Otto')).getDirectoryHandle('2. Fact Find');
    const st = FF.app.state; st.f.fname.v = 'Otto'; st.f.sname.v = 'Brink'; st.f.date.v = '01/12/2026';
    const name = 'Fact Find (Audio to Text) - 01.12.26 - (Otto Brink).json', h = await d.getFileHandle(name, { create: true }), w = await h.createWritable(); await w.write(FF.store.toJSON(st)); await w.close();
    FF.app.openFile(await h.getFile(), h);
  });
  await q.waitForTimeout(500);
  await q.evaluate(() => { const st = FF.app.state; st.f.fname.v = 'Lena'; st.f.sname.v = 'Voss'; FF.app.setState(st); });
  await q.click('#btnSave'); await q.waitForTimeout(2500);
  const yes2 = await q.$('dialog.fdlg[open]'); if (yes2) { const t = await q.evaluate(() => document.querySelector('dialog.fdlg[open]').innerText); if (/Save here/.test(t)) { await q.click('dialog.fdlg[open] >> text=Save here'); await q.waitForTimeout(1500); } }
  const ottoFF = await ls(['NB', 'Brink, Otto', '2. Fact Find']), lenaFF = await ls(['NB', 'Voss, Lena', '2. Fact Find']);
  ok(JSON.stringify(ottoFF) === JSON.stringify(['Fact Find (Audio to Text) - 01.12.26 - (Otto Brink).json']), 'Fact Find: Otto\'s folder keeps only his own file: ' + JSON.stringify(ottoFF));
  ok((lenaFF || []).some(n => /\(Lena Voss\).*\.json$/.test(n)), 'Fact Find: Lena\'s Fact Find is saved in HER 2. Fact Find: ' + JSON.stringify(lenaFF));
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); srv.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
