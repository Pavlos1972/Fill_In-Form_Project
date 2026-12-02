/* Client Overview Studio 3.5.3 (Fix Skills chat, 2 December, after Paul tested 3.5.2 on a real client at 18:21). On the INVENTED client "Marsh, Daniel" (tests/fixtures/daniel-marsh.js) over a REAL folder tree in the browser's private file system.
   (1) Rotation through EVERY viewer path (the Studio's View policy schedule, View quote, View guide, View statement, View Astute report; the Presentation's View button and its statement link; Chrome's own viewer when pdf.js cannot
   open the file), with a picture-only PDF shaped like the real one (tests/browser/ryan-like-pdf.js: 8 portrait pages, 612 x 792, /Rotate 0, the picture drawn sideways): one Rotate right and pages 1, 4 and 8 (drawn while scrolling)
   are upright and landscape on the canvas; left, left is upside down; four rights are back; the angle is shown and Reset goes back to 0.
   (2) an accepted check leaves the card and the count and stays in the Checks panel as accepted by Paul, also after Save and Open; a schedule's HOUSEHOLD figure is not a printed total; (3) no "Correct the quote's details";
   (4, 5) the broker on record on every item, green for Wealth Revolution and its specialists (Valerie, Cameron), red for another broker, amber when not known, on the Studio, in the Presentation and in the PDF;
   (6) "Compared with what you have now" says N/A for an income protector the policy does not have. Screenshots s353-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const DM = require('../fixtures/daniel-marsh.js');
const APP = path.resolve(dir);
const OVn = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const PDF = [...require('./ryan-like-pdf.js')(8)];
const FILES = {
  '6. Policy Schedules': ['BR Personal Covers - 700000001 - Schedule - 01.05.26.pdf', 'Coronation TFSA - Statement - 22.10.26.pdf', 'Northwind Ltd - Benefit Statement - 15.12.25.pdf'],
  '3. Quotes': ['BR FNA - 110000001 - R10400.00 - 10.12.25 - (D Marsh).pdf', 'BR CMPO - 110000001.pdf'],
  '5. Astute': ['Astute Report - 500003 - 01.12.26.pdf']
};

/* the state, built in Node from the invented fixture */
const s = DM.build(OVn); OVn.check.settleAll(s);
const B = s.blocks, pol = B.policies.items[0], fna = B.fna.quotes[0];
fna.cmpFile = 'BR CMPO - 110000001.pdf';
pol.printedTotals = { life: { lump: 9999999 } };          // a real printed total the lines do not add up to: a check on the policy's own row (item 2)
pol.lines.forEach(l => { if (l.ip && typeof l.ip === 'object') l.ip.monthly = 0; });          // the policy has no income protector (item 6)
B.other.items.filter(i => i.key === 'medical')[0].ffBroker = 'Paul K'; B.other.items.filter(i => i.key === 'will')[0].ffBroker = 'Paul K';          // items 4, 5: medical aid with us (Valerie), the will with Capital Legacy where we are broker
const sat = B.investments.items.filter(i => i.provider === 'Satrix')[0]; sat.valueSource = { kind: 'astute', date: '01/12/2026', file: 'Astute Report - 500003 - 01.12.26.pdf', page: 4 };
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s));

srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    window.showDirectoryPicker = async o => { const h = window.__rootsById && window.__rootsById[o.id]; if (!h) { const e = new Error('cancelled'); e.name = 'AbortError'; throw e; } return h; };
    let fo; const FFo = {};
    Object.defineProperty(FFo, 'folders', { configurable: true, enumerable: true, get() { return fo; }, set(x) { fo = x;
      x.saveHandle = async (key, h) => { const m = JSON.parse(localStorage.getItem('tf-handles') || '{}'); if (h) { const root = await navigator.storage.getDirectory(); m[key] = await root.resolve(h); } else delete m[key]; localStorage.setItem('tf-handles', JSON.stringify(m)); return true; };
      x.loadHandle = async key => { const m = JSON.parse(localStorage.getItem('tf-handles') || '{}'); if (!m[key]) return null; try { let d = await navigator.storage.getDirectory(); for (const n of m[key]) d = await d.getDirectoryHandle(n); return d; } catch (e) { return null; } };
    } }); window.FF = FFo; });
  const wireOn = pg => pg.evaluate(async () => { const root = await navigator.storage.getDirectory(); window.__rootsById = { 'wr-folder-a': await root.getDirectoryHandle('NB'), 'wr-folder-b': await root.getDirectoryHandle('CF') }; });
  const rp = await ctx.newPage(); rp.on('dialog', d => d.accept()); await rp.goto(addr + 'short-risk.html'); await rp.waitForTimeout(500);
  await rp.evaluate(async ([bytes, files]) => {
    const root = await navigator.storage.getDirectory(); for await (const [n] of root.entries()) await root.removeEntry(n, { recursive: true });
    const nb = await root.getDirectoryHandle('NB', { create: true }); await root.getDirectoryHandle('CF', { create: true });
    const c = await nb.getDirectoryHandle('Marsh, Daniel', { create: true });
    for (const [d, names] of Object.entries(files)) { const dh = await c.getDirectoryHandle(d, { create: true }); for (const n of names) { const f = await dh.getFileHandle(n, { create: true }), w = await f.createWritable(); await w.write(new Uint8Array(bytes)); await w.close(); } }
  }, [PDF, FILES]);
  await wireOn(rp); await rp.click('#btnFolders'); await rp.waitForSelector('dialog.fdlg[open]');
  await rp.click('dialog.fdlg [data-key="A"] [data-pick]'); await rp.waitForTimeout(250); await rp.click('dialog.fdlg [data-key="B"] [data-pick]'); await rp.waitForTimeout(250); await rp.click('dialog.fdlg [data-done]'); await rp.waitForTimeout(300);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); await wireOn(p); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
  await p.evaluate(j => { const st = OV.store.fromJSON(j); OV.check.settleAll(st); OV.app.setState(st); }, STATE);

  /* ---- item 1: rotation through every viewer path ---- */
  const look = () => p.evaluate(async () => {          // pages 1, 4 and 8, each scrolled into view so it is drawn then (not before)
    const wait = ms => new Promise(r => setTimeout(r, ms)), res = {};
    for (const n of [1, 4, 8]) {
      const d = document.querySelector('.dvo .dvpage[data-n="' + n + '"]'); if (!d) { res[n] = null; continue; }
      d.scrollIntoView({ block: 'center' }); let cv = null; for (let k = 0; k < 40 && !(cv = d.querySelector('canvas')); k++) await wait(80);
      if (!cv) { res[n] = { none: true }; continue; }
      const g = cv.getContext('2d'), W = cv.width, H = cv.height, dk = (x, y) => { const q = g.getImageData(Math.floor(x), Math.floor(y), 1, 1).data; return q[0] + q[1] + q[2] < 200; };
      res[n] = { wide: W > H, top: dk(W / 2, H * 0.04), bottom: dk(W / 2, H * 0.96), left: dk(W * 0.03, H * 0.6), right: dk(W * 0.97, H / 2), tl: dk(W * 0.06, H * 0.22), br: dk(W * 0.94, H * 0.78), box: d.style.width + 'x' + d.style.height };
    }
    return res;
  });
  const upright = r => r && r.wide && r.top && !r.bottom && r.tl && !r.br;
  const upside = r => r && r.wide && r.bottom && !r.top && r.br && !r.tl;
  const sideways = r => r && !r.wide && r.left && !r.right;
  const click = async z => { const el = await p.$('.dvo [data-z="' + z + '"]:not([disabled])'); if (!el) { ok(false, 'item 1: the window has its ' + z + ' button'); return; } await el.click(); await p.waitForTimeout(250); };
  const angle = () => p.evaluate(() => { const a = document.querySelector('.dvo .dvang'); return a ? a.textContent : null; });
  async function rotatePath(name, opener) {
    await opener(); await p.waitForSelector('.dvo .dvpage canvas', { timeout: 15000 }).catch(() => null); await p.waitForTimeout(300);
    const eng = await p.evaluate(() => document.querySelector('.dvo') && document.querySelector('.dvo').getAttribute('data-engine'));
    const r0 = await look(); await click('rotr'); const a1 = await angle(); const r1 = await look();
    if (name === 'Studio View policy schedule') await p.screenshot({ path: out + '/s353-rotate-studio.png', fullPage: false });
    await click('rotl'); await click('rotl'); const a2 = await angle(); const r2 = await look();          // from upright, left, left: upside down
    await click('rotr'); await click('rotr'); await click('rotr'); await click('rotr'); const r3 = await look();
    await click('rot0'); const a4 = await angle(); const r4 = await look();
    ok(eng === 'pdfjs' && [1, 4, 8].every(n => sideways(r0[n])), 'item 1: ' + name + ': opens sideways in a portrait box (pages 1, 4, 8): ' + JSON.stringify(r0[4]));
    ok([1, 4, 8].every(n => upright(r1[n])) && /^90/.test(a1), 'item 1: ' + name + ': ONE Rotate right: pages 1, 4 and 8 upright and landscape on the canvas, the angle says ' + a1 + ': ' + JSON.stringify(r1));
    ok([1, 4, 8].every(n => upside(r2[n])) && /^270/.test(a2), 'item 1: ' + name + ': left, left: upside down (angle ' + a2 + '): ' + JSON.stringify(r2[8]));
    ok([1, 4, 8].every(n => upside(r3[n])), 'item 1: ' + name + ': four more rights: back where it was (upside down)');
    ok([1, 4, 8].every(n => sideways(r4[n])) && /^0/.test(a4), 'item 1: ' + name + ': Reset: back to the file as it is, angle ' + a4);
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  }
  const idx = (blk, list, pred) => p.evaluate(([b, l, src]) => OV.app.state.blocks[b][l].findIndex(new Function('x', 'return ' + src)), [blk, list, pred]);
  const vis = sel => p.evaluate(x => [...document.querySelectorAll(x)].some(e => e.checkVisibility()), sel);
  const studioBtn = (pages, pth) => async () => { const sel = '#main .dvbtn[data-vw="' + pth + '"]'; for (const pg of [].concat(pages)) { await p.evaluate(x => OV.app.go(x), pg); await p.waitForTimeout(300); if (await vis(sel)) break; }
    if (await vis(sel)) await p.evaluate(x => [...document.querySelectorAll(x)].filter(e => e.checkVisibility())[0].click(), sel); else { ok(false, 'item 1: the Studio button ' + pth + ' is on the page'); await p.evaluate(x => OV.view.open(x, null, 'studio'), pth); } };
  const iP = await idx('policies', 'items', "x.policyNo === '700000001'"), iC = await idx('investments', 'items', "x.provider === 'Coronation'"), iS = await idx('investments', 'items', "x.provider === 'Satrix'");
  await rotatePath('Studio View policy schedule', studioBtn('policies', 'blocks.policies.items.' + iP));
  await rotatePath('Studio View quote', studioBtn(['now:needs', 'review:new'], 'blocks.fna.quotes.0'));
  await rotatePath('Studio View guide', async () => { await p.evaluate(() => OV.app.go('now:needs')); await p.waitForTimeout(250); const see = await p.$('#main [data-see^="nf:"]'); if (see) { await see.click(); await p.waitForTimeout(300); } await studioBtn(['now:needs'], 'blocks.fna.quotes.0.cmp')(); });
  await rotatePath('Studio View statement', studioBtn(['investments', 'now:retire'], 'blocks.investments.items.' + iC));
  await rotatePath('Studio View Astute report', studioBtn(['investments', 'now:retire'], 'blocks.investments.items.' + iS));
  /* the Presentation's View button and its statement link */
  await p.click('#btnPresent'); await p.waitForTimeout(500);
  await rotatePath('Presentation View button', async () => { await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(300); await p.click('#pres .dvbtn[data-vw="blocks.policies.items.' + iP + '"]'); });
  await rotatePath('Presentation statement link', async () => { await p.evaluate(() => OV.present.go('group')); await p.waitForTimeout(400); const l = await p.$('#pres .dvlink[data-vw^="blocks.group.items."]:not(.nolink)'); if (l) await l.click(); else { ok(false, 'item 1: the Presentation has a statement link'); await p.evaluate(() => OV.view.open('blocks.group.items.0', null, 'pres')); } });
  await p.evaluate(() => OV.present.close());
  /* Chrome's own viewer (pdf.js could not open the file): the frame turns, the box changes shape, the window says so */
  await p.evaluate(() => { const real = window.pdfjsLib; window.__realLib = real; const fake = Object.create(real); Object.defineProperty(fake, 'getDocument', { value: () => ({ promise: Promise.reject(new Error('test: pdf.js refused')) }) }); window.pdfjsLib = fake; });
  await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(300); await p.click('#main .dvbtn[data-vw="blocks.policies.items.' + iP + '"]'); await p.waitForSelector('.dvo.native .dvframe', { timeout: 8000 }).catch(() => null); await p.waitForTimeout(300);
  const nat = async () => p.evaluate(() => { const f = document.querySelector('.dvo .dvframe'); return f ? { wide: f.offsetWidth > f.offsetHeight, t: f.style.transform, sub: document.querySelector('.dvo .dvs').textContent, eng: document.querySelector('.dvo').getAttribute('data-engine') } : null; });
  const n0 = await nat(); await click('rotr'); const n1 = await nat(); await click('rotr'); const n2 = await nat();
  ok(n0 && n0.eng === 'native' && n0.wide && !n0.t && /Chrome.s own viewer/.test(n0.sub), 'item 1: pdf.js cannot open it: Chrome\'s own viewer, and the window says so: ' + JSON.stringify(n0));
  ok(n1 && !n1.wide && /rotate\(90deg\)/.test(n1.t) && n2 && n2.wide && /rotate\(180deg\)/.test(n2.t), 'item 1: Chrome\'s own viewer turns too (its frame is laid out the other way round and turned, so the page inside reads upright): ' + JSON.stringify([n1, n2]));
  await p.screenshot({ path: out + '/s353-rotate-native.png', fullPage: false });
  await p.keyboard.press('Escape'); await p.evaluate(() => { window.pdfjsLib = window.__realLib; });
  const lab = await p.evaluate(() => { OV.view.show({ title: 'x' }); const q = z => document.querySelector('.dvo [data-z="' + z + '"]'); const r = { l: q('rotl').getAttribute('aria-label') + '|' + q('rotl').title, r: q('rotr').getAttribute('aria-label') + '|' + q('rotr').title, reset: !!q('rot0') }; OV.view.current().close(); return r; });
  ok(/^Rotate left\|Rotate left/.test(lab.l) && /^Rotate right\|Rotate right/.test(lab.r) && lab.reset, 'item 1: the buttons say Rotate left / Rotate right (label and tooltip) and there is a Reset: ' + JSON.stringify(lab));

  /* ---- item 2: Accept a check: it leaves the card and the count, stays in the Checks panel as accepted by Paul, also after Save and Open ---- */
  await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(300);
  const cnt = () => p.evaluate(() => { const c = document.querySelector('[data-ecnt="policies"]'); return c && !c.hidden ? +c.getAttribute('data-n') : 0; });
  const rowSel = '#main tr.pol[data-row="blocks.policies.items.' + iP + '"]';
  const k0 = await cnt(), c0 = await p.evaluate(sel => { const r = document.querySelector(sel); return { ok: !!(r && r.querySelector('.chkok')), chip: r ? [...r.querySelectorAll('.badge.chk')].map(x => x.title).join(' | ') : '' }; }, rowSel);
  ok(k0 >= 1 && c0.ok && /prints R9,999,999/.test(c0.chip), 'item 2: the policy row has its amber To check (the printed total) with an Accept tick; Personal risk policies counts ' + k0 + ': ' + c0.chip);
  await p.screenshot({ path: out + '/s353-accept-before.png', fullPage: false });
  if (await p.$(rowSel + ' .chkok')) await p.click(rowSel + ' .chkok'); await p.waitForTimeout(400);
  const k1 = await cnt(), c1 = await p.evaluate(sel => { const r = document.querySelector(sel); return r ? [...r.querySelectorAll('.badge.chk')].map(x => x.title).join(' | ') : ''; }, rowSel);
  ok(k1 === k0 - 1 && !/prints R9,999,999/.test(c1), 'item 2: after Accept the message leaves the card and the count goes down (' + k0 + ' -> ' + k1 + ')');
  const pan = await p.evaluate(() => { const d = document.querySelector('#checks details.chkall'); if (d) d.open = true; const a = document.querySelector('#checks details.accd'); return a ? a.textContent : ''; });
  ok(/1 check accepted by Paul/.test(pan) && /prints R9,999,999/.test(pan) && /Accepted by Paul/.test(pan), 'item 2: the Checks panel keeps it as accepted by Paul: ' + pan.slice(0, 160));
  await p.screenshot({ path: out + '/s353-accept-after.png', fullPage: false });
  await p.evaluate(() => { const j = OV.store.toJSON(OV.app.state); const st = OV.store.fromJSON(j); OV.check.settleAll(st); OV.app.setState(st); OV.app.go('policies'); }); await p.waitForTimeout(400);
  ok(await cnt() === k1 && await p.evaluate(() => /accepted by Paul/.test((document.querySelector('#checks details.accd') || {}).textContent || '')), 'item 2: still accepted after Save and Open (the count stays ' + k1 + ')');

  /* ---- item 3: no "Correct the quote's details" on any quote ---- */
  await p.evaluate(() => OV.app.openAll());
  let fix = 0, quotes = 0;
  for (const pg of ['review:servicing', 'review:new', 'now:needs']) { await p.evaluate(x => OV.app.go(x), pg); await p.waitForTimeout(300); const r = await p.evaluate(() => ({ f: document.querySelectorAll('#main details.fixq').length + (/Correct the quote/.test(document.querySelector('#main').textContent) ? 1 : 0), q: document.querySelectorAll('#main article.qcard').length })); fix += r.f; quotes += r.q; }
  ok(quotes >= 1 && fix === 0, 'item 3: no "Correct the quote\'s details" on any quote (' + quotes + ' quote cards looked at)');

  /* ---- item 6: the servicing quote's "Compared with what you have now": What you have now has no income protector: N/A ---- */
  await p.evaluate(() => OV.app.go('review:servicing')); await p.waitForTimeout(300);
  const cmpRow = await p.evaluate(() => { const t = document.querySelector('#main [data-comp^="cmp|"] table.cmp'); if (!t) return null; const r = [...t.rows].filter(x => /What you have now/.test(x.cells[0].textContent))[0]; return r ? [...r.cells].map(c => c.textContent.trim()) : null; });
  ok(cmpRow && cmpRow[4] === 'N/A', 'item 6: What you have now: Income protector N/A (not R0): ' + JSON.stringify(cmpRow));
  await p.evaluate(() => { const t = document.querySelector('#main [data-comp^="cmp|"]'); if (t) t.scrollIntoView({ block: 'center' }); }); await p.screenshot({ path: out + '/s353-compare.png', fullPage: false });

  /* ---- items 4, 5: the broker on record on every item, Studio ---- */
  const studio = {};
  await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(250);
  studio.pol = await p.evaluate(sel => { const r = document.querySelector(sel); return r ? { bk: (r.querySelector('[data-bk]') || {}).getAttribute && r.querySelector('[data-bk]').getAttribute('data-bk'), t: (r.querySelector('.bkt') || {}).textContent } : null; }, rowSel);
  await p.evaluate(() => OV.app.go('now:retire')); await p.waitForTimeout(250);
  studio.ret = await p.evaluate(() => [...document.querySelectorAll('#main table.ret tr.pol')].map(r => [(r.querySelector('[data-bk]') || { getAttribute: () => null }).getAttribute('data-bk'), (r.querySelector('.bkt') || {}).textContent]));
  await p.screenshot({ path: out + '/s353-broker-retire.png', fullPage: false });
  await p.evaluate(() => OV.app.go('investments')); await p.waitForTimeout(250);
  studio.inv = await p.evaluate(() => [...document.querySelectorAll('#main table.inv tr.pol')].map(r => (r.querySelector('[data-bk]') || { getAttribute: () => null }).getAttribute('data-bk')));
  await p.evaluate(() => OV.app.go('group')); await p.waitForTimeout(250);
  studio.grp = await p.evaluate(() => document.querySelectorAll('#main table.grp [data-bk]').length);
  await p.evaluate(() => OV.app.go('other')); await p.waitForTimeout(250);
  studio.oth = await p.evaluate(() => [...document.querySelectorAll('#main table.oth tr.pol')].map(r => r.cells[0].textContent.replace(/See (more|less)|View.*$/g, '').trim().split(/\s{2,}/)[0] + ': ' + ((r.querySelector('.bkc') || {}).textContent || '')));
  await p.screenshot({ path: out + '/s353-broker-other.png', fullPage: false });
  await p.evaluate(() => OV.app.go('biz:main')); await p.waitForTimeout(250);
  studio.biz = await p.evaluate(() => [...document.querySelectorAll('#main table.bizpol [data-bk]')].map(x => x.getAttribute('data-bk') + ' ' + x.textContent.trim()));
  ok(studio.pol && studio.pol.bk === 'wr' && /Broker on record: Wealth Revolution/.test(studio.pol.t), 'items 4: Personal risk policies: green tick, Broker on record: Wealth Revolution: ' + JSON.stringify(studio.pol));
  ok(studio.ret.length >= 2 && studio.ret.every(r => r[0] && r[1]), 'item 4: Retirement funds: every fund has its broker on record: ' + JSON.stringify(studio.ret));
  ok(studio.inv.length >= 1 && studio.inv.every(x => x === 'not'), 'item 4: Investments: another broker, a red cross: ' + JSON.stringify(studio.inv));
  ok(studio.grp >= 1, 'item 4: Group benefits: the provider has its broker mark (' + studio.grp + ')');
  ok(studio.oth.some(x => /Wealth Revolution \(Valerie\)/.test(x)) && studio.oth.some(x => /Wealth Revolution \(Cameron\)/.test(x)) && studio.oth.some(x => /Will.*Wealth Revolution/.test(x)), 'item 5: medical aid with Valerie, short-term with Cameron, the will with Capital Legacy where we are broker: ' + JSON.stringify(studio.oth));
  ok(studio.biz.length === 1 && /^not .*Another broker/.test(studio.biz[0]), 'item 4: Business cover: the Keyman policy with another broker: ' + JSON.stringify(studio.biz));
  /* an item whose broker is not known is amber, never a guess */
  const unk = await p.evaluate(() => { const st = OV.app.state, it = st.blocks.investments.items.filter(i => i.provider === 'Coronation')[0]; delete it.ffBroker; it.wr = false; OV.app.setState(st); OV.app.go('investments'); return 1; }); await p.waitForTimeout(300);
  const unkRow = await p.evaluate(() => [...document.querySelectorAll('#main table.inv tr.pol')].map(r => [(r.querySelector('[data-bk]') || { getAttribute: () => null }).getAttribute('data-bk'), (r.querySelector('.bkt') || {}).textContent]).filter(x => x[0] === 'unknown')[0]);
  ok(unk && unkRow && /Broker on record not known/.test(unkRow[1]), 'item 4: a broker nobody gave: amber "Broker on record not known": ' + JSON.stringify(unkRow));

  /* ---- items 4, 5 in the Presentation ---- */
  await p.click('#btnPresent'); await p.waitForTimeout(500);
  const pres = {};
  await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(300); pres.pol = await p.evaluate(() => [...document.querySelectorAll('#pSlide td.tick i[data-bk]')].map(x => x.getAttribute('data-bk')));
  await p.evaluate(() => OV.present.go('retire')); await p.waitForTimeout(300); pres.ret = await p.evaluate(() => [...document.querySelectorAll('#pSlide td.tick')].map(td => ((td.querySelector('i[data-bk]') || { getAttribute: () => null }).getAttribute('data-bk')) + ' ' + ((td.querySelector('.bkt') || {}).textContent || '')));
  await p.screenshot({ path: out + '/s353-pres-retire.png', fullPage: false });
  await p.evaluate(() => OV.present.go('other')); await p.waitForTimeout(300); pres.oth = await p.evaluate(() => [...document.querySelectorAll('#pSlide [data-bk]')].map(x => x.getAttribute('data-bk') + ' ' + x.textContent.trim()));
  await p.evaluate(() => OV.present.go('group')); await p.waitForTimeout(300); pres.grp = await p.evaluate(() => document.querySelectorAll('#pSlide i.bkg[data-bk]').length);
  await p.evaluate(() => OV.present.close());
  ok(pres.pol.length >= 1 && pres.pol.every(x => x === 'wr'), 'items 4 in the Presentation: the policy has the green tick: ' + JSON.stringify(pres.pol));
  ok(pres.ret.length >= 2 && pres.ret.every(x => /^(wr|not|unknown) /.test(x) && /Broker on record|not known/.test(x)), 'item 4 in the Presentation: every retirement fund has its broker on record: ' + JSON.stringify(pres.ret));
  ok(pres.oth.some(x => /Wealth Revolution \(Valerie\)/.test(x)) && pres.oth.some(x => /Wealth Revolution \(Cameron\)/.test(x)), 'item 5 in the Presentation: Valerie and Cameron named: ' + JSON.stringify(pres.oth));
  ok(pres.grp >= 1, 'item 4 in the Presentation: group benefits carry the broker mark');

  /* ---- items 4, 5 in the PDF: saved for a look (s353-pdf.pdf); its text holds the broker on record on the Retirement funds page ---- */
  const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer'))));
  fs.writeFileSync(out + '/s353-pdf.pdf', Buffer.from(bytes)); ok(bytes.length > 5000, 'items 4, 5: the PDF is made (' + bytes.length + ' bytes)');
  ok(!errs.length, 'no page error: ' + errs.join(' | '));
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
