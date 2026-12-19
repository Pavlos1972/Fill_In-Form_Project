/* Client Overview Studio 3.9.3 (Paul's GO 05/12 10:30, relayed by the Fix Skills chat) on the real page, over the INVENTED client Lena Voss.
   (1) every servicing quote's "Compared with what you have now" (the policy and the CP number named) and "What changes" (green adds, red removes) in the Presentation, as on the Studio screen;
   (2) the rates label never says where it came from; (3) ONE View button per document per screen, counted on every Presentation page and every Studio page; (4) "Servicing quote · CP <number>";
   (5) the live Fact Find panel: the green tab, read-only until Edit, typing turns a box amber, leaving with unsaved changes is blocked, Save to the Fact Find writes the SAME file renamed in place (a real file in the
   browser's private file system), every other key byte-identical, the overview fills from it; no microphone in the panel; and the Fact Find page's Voice button still works. Fails on 3.9.2. Screenshots s393-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const s0 = LV.build(OVn), pol0 = s0.blocks.policies.items[0], sq = OVn.calc.allQuotes(s0).filter(x => x.number === LV.CP.shortfall)[0];
pol0.rates = ''; sq.rates = '';          // no document prints the rates: the Fact Find's answer, with no source wording
sq.status = 'accepted'; sq.uw = 'standard'; sq.startDate = '01/02/2027';          // a pending servicing quote on the policy
sq.lines = sq.lines.filter(l => l.type !== 'debt').concat([OVn.store.newLine('debt', { label: 'Debt', debt: 'Holiday flat', bank: 'Nedbank', life: { lump: 600000, monthly: 5200 }, lsd: { lump: 600000, monthly: 5200 }, term: '120 months' })]);
OVn.check.settleAll(s0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0));
const FFJ = JSON.parse(JSON.stringify(LV.FF)); FFJ.f.smoker = { v: 'Non-smoker', st: 'confirmed' }; FFJ.f.employer.st = 'verify'; FFJ.history = [{ when: '2026-12-01T09:00:00.000Z', what: 'An earlier change', old: '', new: '', from: 'Fact Find', batch: '' }];
FFJ.covered = ['info']; FFJ.worked = { f: { tinc: 'R 52 000.00' } }; FFJ.unplaced = [];
const FFTEXT = JSON.stringify(FFJ, null, 2);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  const txt = sel => p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, sel);
  /* the View buttons on the screen, per document: { key: count } of the visible ones (the same document = the same file, or the same item when no file is named) */
  const dupes = (scope) => p.evaluate(sc => {
    const out = {}; [...document.querySelectorAll(sc + ' .dvbtn[data-vw]:not(.dvlink)')].filter(b => !b.hidden && b.checkVisibility()).forEach(b => {
      const ref = OV.view.refFor(OV.app.state, b.getAttribute('data-vw')); if (!ref) return; const k = ref.role + '|' + (ref.name ? ref.name.toLowerCase() + (ref.astute && ref.page ? '#' + ref.page : '') : ref.path); out[k] = (out[k] || 0) + 1; });
    return Object.keys(out).filter(k => out[k] > 1).map(k => k + ' x' + out[k]);
  }, scope);
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(x => { const st = OV.store.fromJSON(x); OV.check.settleAll(st); OV.app.setState(st); }, STATE);
    /* (5) link the Fact Find from a REAL file (the browser's private file system), as the Studio links it from the client's folder */
    await p.evaluate(async (a) => { const root = await navigator.storage.getDirectory(); for await (const k of root.keys()) await root.removeEntry(k, { recursive: true });
      const d = await (await (await root.getDirectoryHandle('Voss, Lena', { create: true })).getDirectoryHandle('2. Fact Find', { create: true })).getDirectoryHandle('2026', { create: true });
      const h = await d.getFileHandle(a.name, { create: true }), w = await h.createWritable(); await w.write(a.text); await w.close(); if (OV.app.linkFactFindHandle) await OV.app.linkFactFindHandle(h); else OV.app.linkFactFindText(a.text, a.name); }, { name: LV.FILE, text: FFTEXT });
    await p.waitForTimeout(300);
    ok(await p.evaluate(() => !!OV.app.ffText), 'the Fact Find is linked from its file');
    await p.evaluate(x => { const st = OV.store.fromJSON(x); st.factFind = OV.app.state.factFind; OV.check.settleAll(st); OV.app.setState(st); }, STATE);
    /* (2) the rates: no source wording on the Studio screen */
    await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); }); await p.waitForTimeout(400);
    const stTxt = await p.evaluate(() => document.querySelector('main, #main, body').innerText);
    ok(/Non-smoker rates/.test(stTxt) && !/rates \(from the Fact Find\)/i.test(stTxt), 'Studio: "Non-smoker rates" with no "(from the Fact Find)"');
    /* (3) the Studio: one View button per document on every page */
    const pages = await p.evaluate(() => OV.schema.PAGES.map(x => x.id));
    for (const pg of pages) {
      await p.evaluate(x => { OV.app.go(x); OV.app.openAll(); }, pg); await p.waitForTimeout(250); await p.evaluate(() => OV.view.paintNow());
      const d = await dupes('body > :not(#pres)');
      ok(!d.length, 'Studio page ' + pg + ': one View button per document' + (d.length ? ' (' + d.join(', ') + ')' : ''));
    }
    /* the Presentation */
    await p.click('#btnPresent'); await p.waitForTimeout(600);
    ok(await p.evaluate(() => { const t = document.querySelector('#pres .pbar #pFFTab'), f = document.querySelector('#pBtnFull'); return !!t && t.innerText.trim() === 'Fact Find' && t.getAttribute('data-act') === 'ffpanel' && !!f && !!(t.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING) && !document.querySelector('#pTabs .fftab'); }), 'a "Fact Find" tab at the right end of the top bar (beside Full screen and Close), so the tab row and the slides keep their size');
    ok(await p.evaluate(() => getComputedStyle(document.querySelector('#pFFTab')).backgroundColor === 'rgb(45, 138, 82)'), 'the Fact Find tab is green');
    /* (3) every Presentation page: one View button per document; (4) the policy page */
    const blocks = await p.evaluate(() => ['policies', 'group', 'investments', 'retire', 'other', 'needs', 'svShortfall', 'svReduced', 'svIncrease', 'fna', 'shortfallQuote', 'reduced', 'comparative', 'proposed', 'goals', 'business']);
    for (const t of blocks) {
      const okT = await p.evaluate(t => { try { OV.present.go(t); } catch (e) { return false; } return OV.present.ps.tab === t; }, t); if (!okT) continue;
      await p.waitForTimeout(250); await p.evaluate(() => OV.view.paintNow());
      const d = await dupes('#pres');
      ok(!d.length, 'Presentation ' + t + ': one View button per document' + (d.length ? ' (' + d.join(', ') + ')' : ''));
    }
    await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(300); await p.evaluate(() => OV.view.paintNow()); await p.waitForTimeout(100);
    const polTxt = await txt('#pSlide');
    ok(polTxt.indexOf('Servicing quote · CP ' + '130000001') >= 0 && !/\(Servicing (change|shortfall) /.test(polTxt), 'the policy row: "Servicing quote · CP 130000001"');
    /* Studio 3.10.2 (item 3): the policy's heading card is on its own sub-tab of Your risk policy: still ONE View button for the policy there */
    await p.evaluate(() => OV.present.go('policies', undefined, 0)); await p.waitForTimeout(300); await p.evaluate(() => OV.view.paintNow()); await p.waitForTimeout(100);
    ok(await p.evaluate(() => { const card = document.querySelector('#pSlide .hcard'); const all = [...document.querySelectorAll('#pSlide .dvbtn[data-vw]')].filter(b => !b.hidden); return !!card && all.length >= 1 && all.filter(b => b.getAttribute('data-vw') === 'blocks.policies.items.0').length === 1 && !!card.querySelector('.dvbtn[data-vw="blocks.policies.items.0"]:not([hidden])'); }), 'Your risk policy: ONE View policy schedule button for the policy, the heading card\'s');
    ok(/Non-smoker rates/.test(polTxt) && !/from the Fact Find/i.test(polTxt), 'Presentation: "Non-smoker rates" with no source wording');
    await p.screenshot({ path: out + '/s393-policy.png' });
    /* (1) the servicing quote: Compared with what you have now and What changes */
    await p.evaluate(() => OV.present.go('svShortfall')); await p.waitForTimeout(300);
    ok(await p.evaluate(() => [...document.querySelectorAll('#pSlide .psub')].some(b => /Compared with what you have now/.test(b.innerText))), 'every servicing quote has the "Compared with what you have now" sub-tab beside "The quote"');
    await p.evaluate(() => { const b = [...document.querySelectorAll('#pSlide .psub')].filter(b => /Compared with what you have now/.test(b.innerText))[0]; b.click(); }); await p.waitForTimeout(300);
    const cmp = await txt('#pSlide');
    ok(/What you have now \(BrightRock 700700001\)/.test(cmp) && /This quote \(CP 130000001\)/.test(cmp) && /Difference/.test(cmp), 'the table names the policy and the CP number: What you have now (BrightRock 700700001) / This quote (CP 130000001) / Difference');
    ok(/What changes/.test(cmp) && await p.evaluate(() => { const a = document.querySelector('#pSlide ul.psvchg li.added'), r = document.querySelector('#pSlide ul.psvchg li.removed'); return !!a && !!r && getComputedStyle(a).color === 'rgb(30, 126, 52)' && getComputedStyle(r).color === 'rgb(179, 38, 30)'; }), 'What changes: the added line green, the removed line red');
    await p.screenshot({ path: out + '/s393-compare.png' });
    for (const t of ['svReduced', 'svIncrease']) {
      await p.evaluate(t => OV.present.go(t), t); await p.waitForTimeout(250);
      await p.evaluate(() => { const b = [...document.querySelectorAll('#pSlide .psub')].filter(b => /Compared with what you have now/.test(b.innerText))[0]; if (b) b.click(); }); await p.waitForTimeout(250);
      const tt = await txt('#pSlide'); ok(/What you have now \(BrightRock 700700001\)/.test(tt) && /This quote \(CP 1300000\d\d\)/.test(tt), t + ': the same compare table');
    }
    /* (5) the Fact Find panel */
    await p.click('#pFFTab'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => !document.querySelector('#pFF').hidden && document.querySelector('#pMain').hidden), 'the panel opens INSIDE the Presentation (the slide is hidden behind it)');
    ok(await p.evaluate(() => document.querySelectorAll('#pFF .ffnav .ffsec').length >= 8 && /Client info/.test(document.querySelector('#pFF .ffnav').innerText)), 'the sections down the left, as in the Fact Find');
    await p.evaluate(() => { const x = [...document.querySelectorAll('#pFF .ffnav .ffsec')].find(e => /Client info/.test(e.innerText)); if (x) x.click(); }); await p.waitForTimeout(250);   // 6.8: the panel opens on Meeting info, the first page
    ok(await p.evaluate(() => document.querySelectorAll('#pFF .ffin').length === 0 && /Brennan Mills|Lena/.test(document.querySelector('#pFF .ffpage').innerText)), 'read-only until Edit (no box to type in), the file\'s values shown');
    ok(await p.evaluate(() => !document.querySelector('#pFF [id*="oice"], #pFF .vm-dot, #pFF [data-act*="mic"]')), 'no microphone or voice control in the panel');
    await p.screenshot({ path: out + '/s393-ff-read.png' });
    await p.click('#pFF [data-ffact="edit"]'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => document.querySelectorAll('#pFF .ffin').length > 5), 'Edit: the boxes can be typed in');
    const emp = await p.$('#pFF [data-ffk="f:employer"]');
    if (!emp) { const secs = await p.evaluate(() => [...document.querySelectorAll('#pFF .ffsec')].map(b => b.getAttribute('data-s'))); for (const sc of secs) { await p.click('#pFF .ffsec[data-s="' + sc + '"]'); if (await p.$('#pFF [data-ffk="f:employer"]')) break; } }
    await p.fill('#pFF [data-ffk="f:employer"]', 'Corvane Logistics'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => document.querySelector('#pFF [data-ffbox="f:employer"]').classList.contains('ffchg')), 'a changed box turns amber');
    await p.screenshot({ path: out + '/s393-ff-edit.png' });
    await p.click('#pTabs .ptab[data-tab="policies"]'); await p.waitForTimeout(250);
    ok(await p.evaluate(() => !document.querySelector('#pFF').hidden && /Unsaved changes/.test(document.querySelector('#pFF .ffmsg').innerText)), 'another tab is blocked with a message while the change is not saved');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !document.querySelector('#pres').hidden && !document.querySelector('#pFF').hidden), 'Esc does not close the panel or the Presentation over unsaved changes');
    await p.click('#pFF [data-ffact="close"]'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !document.querySelector('#pFF').hidden), 'Close is blocked too');
    await p.click('#pFF [data-ffact="save"]'); await p.waitForTimeout(1200);
    const msg = await txt('#pFF .ffmsg');
    ok(/Saved to the Fact Find/.test(msg) && /1 change/.test(msg), 'Save to the Fact Find: ' + msg);
    const disk = await p.evaluate(async () => { const root = await navigator.storage.getDirectory(); const d = await (await (await root.getDirectoryHandle('Voss, Lena')).getDirectoryHandle('2. Fact Find')).getDirectoryHandle('2026'); const files = []; for await (const [n, h] of d.entries()) files.push({ n, t: await (await h.getFile()).text() }); return files; });
    ok(disk.length === 1 && /- updated \d\d\.\d\d\.\d\d\.json$/.test(disk[0].n), 'ONE file in the folder, renamed in place: ' + disk.map(f => f.n).join(' | '));
    const j1 = disk.length ? JSON.parse(disk[0].t) : {}, j0 = JSON.parse(FFTEXT);
    ok(j1.f && j1.f.employer && j1.f.employer.v === 'Corvane Logistics' && j1.f.employer.st === 'confirmed', 'the change is in the file (typed = confirmed)');
    const same = Object.keys(j0).filter(k => ['f', 'history', 'modified'].indexOf(k) < 0).every(k => JSON.stringify(j1[k]) === JSON.stringify(j0[k])) && Object.keys(j0.f).filter(k => k !== 'employer').every(k => JSON.stringify(j1.f[k]) === JSON.stringify(j0.f[k]));
    ok(same && Object.keys(j1).length === Object.keys(j0).length + (j0.modified ? 0 : 1), 'every other key of the file is byte-identical');
    ok(Array.isArray(j1.history) && j1.history.length === 2 && /Fact Find panel/.test(j1.history[1].from), 'the change is in the file\'s own history');
    ok(await p.evaluate(() => /updated/.test(OV.app.state.factFind.file) && /"Corvane Logistics"/.test(OV.app.ffText)), 'the overview re-synced from the saved file at once');
    /* reopen: the change is there */
    await p.click('#pFF [data-ffact="close"]'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => document.querySelector('#pFF').hidden && !document.querySelector('#pMain').hidden), 'Close: back to the slides');
    await p.click('#pFFTab'); await p.waitForTimeout(300);
    ok(/Corvane Logistics/.test(await txt('#pFF .ffpage')) || await p.evaluate(async () => { for (const b of document.querySelectorAll('#pFF .ffsec')) { b.click(); await new Promise(r => setTimeout(r, 30)); if (/Corvane Logistics/.test(document.querySelector('#pFF .ffpage').innerText)) return true; } return false; }), 'reopened: the saved value is shown');
    await p.click('#pFF [data-ffact="close"]'); await p.waitForTimeout(150);
    ok(!errs.length, 'no page errors on the Studio: ' + errs.join(' | '));
    /* the Fact Find page keeps its voice */
    const p2 = await ctx.newPage(), e2 = []; p2.on('pageerror', e => e2.push(String(e))); p2.on('dialog', d => d.accept());
    await p2.goto(addr + 'index.html'); await p2.waitForTimeout(900);
    ok(await p2.evaluate(() => !!document.querySelector('#btnVoice') && /Voice: Off/.test(document.querySelector('#vmLabel').innerText) && !!(window.FF && FF.voice) && !!(window.FF && FF.listen)), 'the Fact Find page still has its Voice button and its voice scripts');
    await p2.click('#btnVoice'); await p2.waitForTimeout(800);
    const vl = await p2.evaluate(() => document.querySelector('#vmLabel').innerText + '|' + document.querySelector('#btnVoice').getAttribute('aria-pressed'));
    ok(/Voice: On|Listening|Voice:/.test(vl) && !/Voice: Off\|false/.test(vl), 'the Voice button still switches voice on: ' + vl);
    await p2.click('#btnVoice').catch(() => {}); await p2.waitForTimeout(300);
    ok(!e2.length, 'no page errors on the Fact Find page: ' + e2.join(' | '));
  } catch (e) { console.log('FAIL exception ' + (e && e.stack || e)); bad++; }
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
