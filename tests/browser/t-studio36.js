/* Fact Find 6.2 and Client Overview Studio 3.6 (Paul, 03/12/2026 13:04 to 13:22): one pair of files per review, on the real pages over a REAL folder tree made in the browser's private file system.
   The INVENTED client Daniel Marsh (tests/fixtures/daniel-marsh.js), whose Fact Find sits in a year folder "2. Fact Find\2026" (as on the real client). The folder windows are stand-ins (as in t-overview-folders.js).
   1. Link the Fact Find from the folder; Save the overview: the Fact Find in "2. Fact Find\2026" is RENAMED "... - updated dd.mm.yy" (one file, the old name gone), with the proven figures, a new row, the row notes, its history,
      no R0 over a figure and Paul's confirmed premium kept (an amber check in the Studio); the overview goes to "1. Overview\2026" as "WR Overview - (Marsh, Daniel) - updated dd.mm.yy.json". A second Save adds no copy.
   2. Start next review in the Studio: next year's Fact Find in "2. Fact Find\2027" (carried facts amber, meeting answers empty) and next year's overview (last year's quotes as History).
   3. Linked opening both ways with a stale browser draft present: the Fact Find from the Studio opens the folder's file (no draft dialog, no picker); the Studio from the Fact Find opens the newest overview. Screenshots s36-*. */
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
  ok(await p.evaluate(() => !!OV.app.ffHandle), '1. the Fact Find in 2. Fact Find\\2026 is linked from the folder');
  await p.evaluate(() => { const s = OV.app.state, cor = s.blocks.investments.items.filter(i => i.provider === 'Coronation')[0]; cor.gross = 0; OV.app.redraw(); });          // an R0 the documents never prove
  ok(!(await p.$('#btnUpdateFF')), '1. there is no Update Fact Find button');
  await p.evaluate(() => OV.app.save()); await p.waitForTimeout(800);
  const ffList = await ls(FFY);
  ok(ffList.filter(n => /\.json$/.test(n)).length === 1 && ffList.includes(names.ff + '.json') && !ffList.includes(FFNAME + '.json'), '1. ONE Fact Find file in 2. Fact Find\\2026, renamed ' + names.ff + ' (the old name is gone): ' + ffList.join(' | '));
  ok(ffList.includes(FFNAME + '.pdf'), '1. the dated PDF of the meeting is left as it is');
  const j = JSON.parse(await read(FFY.concat([names.ff + '.json'])));
  ok(j.l.risk[0].d.spend === 'R 4 000.00' && /^From Overview \d\d\/\d\d: policy number 700000001/.test(j.l.risk[0].d.notes || ''), '1. Paul\'s confirmed R4,000 is kept; the policy number, start and cover are in that row\'s Notes: ' + (j.l.risk[0].d.notes || '').slice(0, 80));
  ok(j.l.inv[1].d.val === 'R 38 000.00' && j.l.inv[1].st === 'verify', '1. Satrix: the statement\'s R38,000 is written over what was heard, amber');
  ok(j.l.inv[0].d.val === 'R 96 000.00', '1. no R0 over a figure (Coronation keeps R96,000)');
  ok(Array.isArray(j.history) && j.history.some(h => /Satrix/.test(h.what) && h.old === 'R 30 000.00'), '1. the Fact Find holds the history of the change (old R30,000)');
  ok(j.f.n_cover.v === 'A meeting note' && /Request the current schedules/.test(j.f.pa_actions.v), '1. what the client said stays as it was');
  const ovList = await ls(['NB', 'Marsh, Daniel', '1. Overview', names.year]);
  ok(ovList && ovList.includes(names.ov + '.json'), '1. the overview is in 1. Overview\\' + names.year + ' as ' + names.ov + ': ' + (ovList || []).join(' | '));
  const clash = await p.evaluate(() => OV.check.run(OV.app.state, { ran: true }).problems.filter(x => x.id === 'ffclash').map(x => x.message));
  /* Studio 3.10.14 (Paul 10/12 17:12): the premium as printed or saved, never + the policy fee (3.10.2 added R20.00 here) */
  ok(clash.length === 1 && /R4,000/.test(clash[0]) && /R4,850/.test(clash[0]), '1. the clash is an amber check with both values: ' + clash.join(' / '));
  ok(/Fact Find/.test(await toast()), '1. the message says the Fact Find was updated: ' + (await toast()).slice(0, 160));
  await p.screenshot({ path: out + '/s36-saved.png', clip: { x: 0, y: 0, width: 1440, height: 400 } });
  await p.evaluate(() => OV.app.save()); await p.waitForTimeout(700);
  ok((await ls(FFY)).filter(n => /\.json$/.test(n)).length === 1 && (await ls(['NB', 'Marsh, Daniel', '1. Overview', names.year])).filter(n => /\.json$/.test(n)).length === 1, '1. a second Save makes no second copy of either file');

  /* 2. Start next review (Studio) */
  await p.click('#moreMenu summary'); await p.click('#btnReview'); await p.waitForTimeout(1200);
  const ny = String(+names.year + 1), nyList = await ls(['NB', 'Marsh, Daniel', '2. Fact Find', ny]);
  ok(nyList && nyList.filter(n => /\.json$/.test(n)).length === 1, '2. next year\'s Fact Find is made in 2. Fact Find\\' + ny + ': ' + (nyList || []).join(' | '));
  const nj = nyList && nyList[0] ? JSON.parse(await read(['NB', 'Marsh, Daniel', '2. Fact Find', ny, nyList.filter(n => /\.json$/.test(n))[0]])) : {};
  ok(nj.f && nj.f.fname && nj.f.fname.st === 'verify' && !nj.f.pa_actions && !nj.f.n_cover && nj.review && nj.review.year === +ny, '2. carried facts amber, meeting answers empty, review year ' + ny);
  ok((await ls(FFY)).includes(names.ff + '.json'), '2. last year\'s Fact Find is untouched');
  const nv = await p.evaluate(() => { const s = OV.app.state, qs = [].concat(...Object.keys(s.blocks).map(b => s.blocks[b].quotes || [])); return { year: s.header.reviewYear, quotes: qs.length, shown: qs.filter(q => OV.calc.quoteRole(s, q).role === 'proposal').length }; });
  ok(+nv.year === +ny && nv.quotes > 0 && nv.shown === 0, '2. next year\'s overview: review year ' + nv.year + ', last year\'s ' + nv.quotes + ' quotes carried as History');
  await p.evaluate(() => OV.app.save()); await p.waitForTimeout(800);
  ok((await ls(['NB', 'Marsh, Daniel', '1. Overview', ny]) || []).some(n => /^WR Overview - \(Marsh, Daniel\) - updated/.test(n)), '2. next year\'s overview is saved in 1. Overview\\' + ny);

  /* 3a. a stale Fact Find draft of the same client in this browser, then Studio > Other forms > Fact Find */
  const f0 = await ctx.newPage(); f0.on('dialog', d => d.accept());
  await f0.goto(base + 'index.html'); await f0.waitForTimeout(700); if (await f0.$('#restoreNew')) await f0.click('#restoreNew'); await f0.click('.nav button[data-sec="info"]');
  await f0.fill('[data-f="fname"]', 'Daniel'); await f0.fill('[data-f="sname"]', 'Marsh'); await f0.fill('[data-f="n_info"]', 'AN OLD DRAFT'); await f0.click('h2'); await f0.waitForTimeout(400); await f0.close();
  await p.click('#otherForms summary');
  const [fp] = await Promise.all([ctx.waitForEvent('page'), p.click('#linkFF')]);
  fp.on('pageerror', e => errs.push('factfind: ' + e.message)); fp.on('dialog', d => d.accept());
  await fp.waitForLoadState(); await fp.waitForTimeout(2500);
  const fst = await fp.evaluate(() => ({ dlg: !!document.querySelector('#restoreDraft[open], #fromStudio[open]'), info: FF.app.state.f.n_info.v, year: FF.app.state.review && FF.app.state.review.year, fname: FF.app.state.f.fname.v, picker: window.__picker || 0 }));
  ok(!fst.dlg && fst.info !== 'AN OLD DRAFT' && fst.fname === 'Daniel' && +fst.year === +ny && !fst.picker, '3. the Fact Find opens THIS client\'s current file from the folder: no old draft, no picker: ' + JSON.stringify(fst));
  await fp.screenshot({ path: out + '/s36-factfind-linked.png', clip: { x: 0, y: 0, width: 1440, height: 500 } });
  /* 3b. a stale overview draft of the same client, then Fact Find > Other forms > Client Overview */
  await p.evaluate(() => { OV.app.state.header.netIncome = 1; OV.app.redraw(); }); await p.fill('input[data-p="header.fname"]', 'Daniel').catch(() => {});
  await fp.click('#otherForms summary');
  const [op] = await Promise.all([ctx.waitForEvent('page'), fp.click('#linkOV')]);
  op.on('pageerror', e => errs.push('studio2: ' + e.message)); op.on('dialog', d => d.accept());
  await op.waitForLoadState(); await op.waitForTimeout(3000);
  const ost = await op.evaluate(() => ({ dlg: !!document.querySelector('#restoreDraft[open]'), year: OV.app.state.header.reviewYear, sname: OV.app.state.header.sname, linked: !!OV.app.ffHandle, picker: window.__picker || 0 }));
  ok(!ost.dlg && ost.sname === 'Marsh' && +ost.year === +ny && ost.linked && !ost.picker, '3. the Studio opens this client\'s newest overview from the folder, linked to the current Fact Find: no old draft, no picker: ' + JSON.stringify(ost));
  await op.screenshot({ path: out + '/s36-studio-linked.png', clip: { x: 0, y: 0, width: 1440, height: 500 } });
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close(); srv.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
