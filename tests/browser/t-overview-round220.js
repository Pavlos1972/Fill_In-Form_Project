/* Client Overview Studio 2.2, as changed by 2.4 (Paul, 30 November 12:47: "remove the Needed tick boxes"): every quote line of the menu reads as a checklist (asked for / outstanding / loaded, Added, or a faint Not asked for) with NO tick box; what is needed is DERIVED from what the Fact Find asks for
   or from a block that holds a quote; Load from client folder ticks only the asked-for quotes and lists every other quote once under "Found, not asked for" with an Add it button (then Added); blank request boxes in the Fact Find mean every quote is looked for, as before 2.2.
   A real folder tree of an invented client ("Test, Sia") named the BrightRock way, a Fact Find that asks for a New Business FNA and a Servicing shortfall. Checked on the real page: no tick box, the ten lines and the summary; the pick list; Load fills only what was asked for; Add it loads
   a quote and makes its line Added; a quote added by hand makes its block Added; an older file's needed key is ignored and not written; blank request boxes; an added quote that cannot be opened is named; nothing is written to the folders. Screenshots (deviceScaleFactor 2): r22-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
function pdf(t) {
  let body = '%PDF-1.4\n'; const offs = [], add = s => { offs.push(body.length); body += offs.length + ' 0 obj\n' + s + '\nendobj\n'; };
  add('<< /Type /Catalog /Pages 2 0 R >>'); add('<< /Type /Pages /Kids [4 0 R] /Count 1 >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>'); const c = 'BT /F1 26 Tf 50 760 Td (' + t + ') Tj ET'; add('<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream');
  const x = body.length; body += 'xref\n0 ' + (offs.length + 1) + '\n0000000000 65535 f \n' + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (offs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF'; return body;
}
const one = t => pdf('READ:' + t);
const TREE = {
  NB: { 'Test, Sia': {
      '1. Overview': {}, '2. Fact Find': {}, '6. Policy Schedules': {},
      '3. Quotes': {
        'BR FNA - 100000401 - R2,900.00 - 05.01.27 - (S Test).pdf': one('fna'),
        'BR Serv Shortfall - 100000404 - R800.00 - 05.01.27 - (S Test).pdf': one('svsf'),
        'BR Reduced - 100000402 - R1,400.00 - 05.01.27 - (S Test).pdf': one('red'),
        'BR CMPO - 100000402 - R1,400.00 - 05.01.27 - (S Test).pdf': one('cmpo'),
        'BR Quote - 100000403 - R1,900.00 - 05.01.27 - (S Test).pdf': one('cq'),
        'BR Serv Increase - 100000405 - R1,450.00 - 05.01.27 - (S Test).pdf': one('svinc') },
      'BR Personal Covers - 900100200': { 'Policy Schedules': { '2026': { 'BR Policy Summary 01.06.26.pdf': one('sched') } },
        'Comparative Quotes': { '2027 - Review': { 'BR Serv Quote - 100000406 - R900.00 - 05.01.27 - (S Test).pdf': one('bare') } } } },
    '1. ON HOLD': {}, '2. Awaiting compliance from client': {} },
  CF: { 'T - Files': {} }
};
const v = x => ({ v: x });
const FFJ = { app: 'wr-fact-find', schema: '5.5', f: { fname: v('Sia'), sname: v('Test'), net: v('R 60 000.00'), ip_age: v('65'), date: v('10/11/2026'), bf_fna_req: v('Request a quote'), bf_fna_type: v('New Business'), bf_sf_req: v('Request a quote'), bf_sf_type: v('Servicing') },
  l: { kids: [], debts: [], risk: [{ d: { prov: 'BrightRock', spend: 'R 1 000.00', broker: 'Paul K' } }], grp: [{ d: { prov: 'Test Group', spend: 'R 150.00', broker: 'Other broker' } }], ret_pp: [], ret_ra: [], inv: [] } };
const L = (type, lump, monthly, o) => Object.assign({ type, life: { lump, monthly }, abi: type === 'household' ? 5 : 0 }, o || {});
const base = (no, prem, lines) => ({ insurer: 'BrightRock', number: no, date: '05/01/2027', rates: 'Non-smoker rates', aci: 10, premium: prem, lines });
const READS = {
  sched: { insurer: 'BrightRock', product: 'Personal covers', policyNo: '900100200', doc: '01/06/2026', premium: 1000, aci: 10, lines: [L('household', 500000, 0)] },
  fna: base('100000401', 2900, [L('household', 800000, 0)]), svsf: base('100000404', 800, [L('household', 600000, 0)]), red: base('100000402', 1400, [L('household', 400000, 0)]),
  cq: base('100000403', 1900, [L('household', 600000, 0)]), svinc: base('100000405', 1450, [L('household', 700000, 0)]), bare: base('100000406', 900, [L('household', 400000, 0)]),
  cmpo: { number: '100000402', activationDate: '01/01/2027', rows: [{ key: 'total', today: 30000, projected: 80000, payoutDate: null }] }
};

srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const init = reads => {
    window.__api = []; window.__writes = 0; window.__reads = reads;
    const DP = FileSystemDirectoryHandle.prototype, FP = FileSystemFileHandle.prototype, gd = DP.getDirectoryHandle, gf = DP.getFileHandle, re = DP.removeEntry, cw = FP.createWritable;
    DP.getDirectoryHandle = function (n, o) { if (o && o.create) window.__writes++; return gd.call(this, n, o); }; DP.getFileHandle = function (n, o) { if (o && o.create) window.__writes++; return gf.call(this, n, o); };
    DP.removeEntry = function (n, o) { if (window.__tracking) window.__writes++; return re.call(this, n, o); }; FP.createWritable = function (o) { if (window.__tracking) window.__writes++; return cw.call(this, o); };
    window.showDirectoryPicker = async o => { const h = window.__rootsById && window.__rootsById[o.id]; if (!h) { const e = new Error('cancelled'); e.name = 'AbortError'; throw e; } return h; };
    const real = window.fetch.bind(window);
    window.fetch = (url, opt) => {
      if (String(url).indexOf('api.anthropic.com') < 0) return real(url, opt);
      const body = JSON.parse(opt.body), c0 = body.messages[0].content[0]; let txt = '';
      if (c0.source && c0.source.data) { txt = atob(c0.source.data); window.__api.push(txt); }
      const m = /READ:(\w+)/.exec(txt), reply = m && window.__reads[m[1]] ? window.__reads[m[1]] : {};
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: JSON.stringify(reply) }], usage: { input_tokens: 5, output_tokens: 5 } }) });
    };
    let fo; const FFo = {};
    Object.defineProperty(FFo, 'folders', { configurable: true, enumerable: true, get() { return fo; }, set(x) {
      fo = x;
      x.saveHandle = async (key, h) => { const m = JSON.parse(localStorage.getItem('tf-handles') || '{}'); if (h) { const root = await navigator.storage.getDirectory(); m[key] = await root.resolve(h); } else delete m[key]; localStorage.setItem('tf-handles', JSON.stringify(m)); };
      x.loadHandle = async key => { const m = JSON.parse(localStorage.getItem('tf-handles') || '{}'); if (!m[key]) return null; try { let d = await navigator.storage.getDirectory(); for (const n of m[key]) d = await d.getDirectoryHandle(n); return d; } catch (e) { return null; } };
    } });
    window.FF = FFo;
  };
  const wireOn = pg => pg.evaluate(async () => { const root = await navigator.storage.getDirectory(); window.__rootsById = { 'wr-folder-a': await root.getDirectoryHandle('NB'), 'wr-folder-b': await root.getDirectoryHandle('CF') }; });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 }); await ctx.addInitScript(init, READS);
  const errs = [];
  const rp = await ctx.newPage(); rp.on('dialog', d => d.accept()); await rp.goto(addr + 'short-risk.html'); await rp.waitForTimeout(500);
  await rp.evaluate(async spec => {
    const root = await navigator.storage.getDirectory();
    for await (const [n] of root.entries()) await root.removeEntry(n, { recursive: true });
    async function mk(d, s) { for (const [n, x] of Object.entries(s)) { if (typeof x === 'string') { const f = await d.getFileHandle(n, { create: true }), w = await f.createWritable(); await w.write(x); await w.close(); } else { const sub = await d.getDirectoryHandle(n, { create: true }); await mk(sub, x); } } }
    await mk(root, spec);
  }, TREE);
  await wireOn(rp); await rp.click('#btnFolders'); await rp.waitForSelector('dialog.fdlg[open]');
  await rp.click('dialog.fdlg [data-key="A"] [data-pick]'); await rp.waitForTimeout(250); await rp.click('dialog.fdlg [data-key="B"] [data-pick]'); await rp.waitForTimeout(250);
  await rp.fill('dialog.fdlg [data-key="A"] [data-path]', 'C:\\Users\\tester\\Company\\New Business'); await rp.fill('dialog.fdlg [data-key="B"] [data-path]', 'C:\\Users\\tester\\Company\\Client Files');
  await rp.click('dialog.fdlg [data-done]'); await rp.waitForTimeout(300);

  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); await wireOn(p); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
  await p.evaluate(() => FF.lookup.saveSettings({ apiKey: 'sk-test-key', model: 'claude-test' }));
  const waitDone = pg => pg.waitForFunction(() => !document.querySelector('#nav .prog:not([hidden]).reading, #nav .prog:not([hidden]).searching, #nav .prog:not([hidden]).waiting, #nav .prog:not([hidden]).checking'), null, { timeout: 60000 });
  const text = (file, n) => cp.execFileSync('pdftotext', ['-f', String(n), '-l', String(n), '-layout', file, '-']).toString();

  /* ---- 1. the Fact Find is read: there is NO tick box; each quote line of the menu reads asked for / outstanding or a faint Not asked for ---- */
  await p.evaluate(ff => { const s = OV.store.blank(); OV.store.fillFromFactFind(s, JSON.stringify(ff), 'ff.json'); OV.app.setState(s); OV.app.openAll(); window.__tracking = true; window.__writes = 0; window.__api = []; }, FFJ);
  await p.evaluate(() => OV.app.checkPass()); await waitDone(p); await p.waitForTimeout(400);          // Fill from Fact Find runs the checks by itself; this script filled the state directly
  /* Studio 3.0 (spec section 2, line 60): the menu has NO checklist lines and no "Not asked for"; what was asked for and loaded is still worked out (calc.checklist) and drives Load's ticks and Add it. These helpers read it there. */
  const menu = () => p.evaluate(() => { const c = OV.calc.checklist(OV.app.state), d = OV.check.run(OV.app.state).dots; return Object.fromEntries(Object.keys(c.rows).map(id => [id, { state: c.rows[id].text, cls: c.rows[id].state, dot: d[id] }])); });
  const sum = () => p.evaluate(() => { const c = OV.calc.checklist(OV.app.state); return c.known && (c.asked || c.added) ? 'Quotes: asked for ' + c.asked + ' \u00b7 loaded ' + c.loaded + ' \u00b7 outstanding ' + c.outstanding + (c.added ? ' \u00b7 added ' + c.added : '') : ''; });
  const navClean = () => p.evaluate(() => !document.querySelector('#nav [data-state], #nav [data-navsum]') && !/Not asked for/.test(document.querySelector('#nav').innerText));
  let M = await menu();
  ok(Object.keys(M).join(',') === 'svFna,svShortfall,svReduced,svIncrease,svReduction,svChange,fna,shortfallQuote,reduced,comparative,proposed', '1. a checklist row for each quote block (Studio 3.0 adds Servicing change), and on no other: ' + Object.keys(M).join(','));
  ok(await navClean() && /New policy quotes[^]*Asked for: not loaded yet/.test(await p.evaluate(() => document.querySelector('#nav button[data-block="review:new"]').innerText)), '1. Studio 3.0 (spec line 60): the menu itself has no checklist line, no summary and no "Not asked for"; an asked-for quote still waiting says so under New policy quotes: ' + (await p.evaluate(() => document.querySelector('#nav').innerText.replace(/\s+/g, ' '))));
  ok(await p.evaluate(() => !document.querySelector('#nav [data-need], #nav i.need, [data-needblock], .needbox')), '1. no tick box anywhere: not in the menu and not at the top of a block\'s page');
  ok(M.fna.state === 'Asked for · outstanding' && M.svShortfall.state === 'Asked for · outstanding' && M.reduced.state === 'Not asked for' && M.svIncrease.state === 'Not asked for' && M.svFna.state === 'Not asked for', '1. the New Business FNA and the Servicing shortfall are asked for (from the Fact Find), the others are not: ' + JSON.stringify([M.fna.state, M.svShortfall.state, M.reduced.state, M.svIncrease.state]));
  ok(M.reduced.dot === 'na' && M.reduced.cls === 'notasked' && M.fna.dot !== 'red', '1. a line nobody asked for is dashed and faint, never red; an asked-for line is not red before the folder was searched: ' + JSON.stringify([M.reduced.dot, M.reduced.cls, M.fna.dot]));
  ok(await sum() === 'Quotes: asked for 2 · loaded 0 · outstanding 2', '1. the summary line: ' + await sum());
  ok(M.reduced.cls === 'notasked' && M.reduced.dot === 'na', '1. a quote kind nobody asked for is known as not asked for and its block dot is dashed (it never turns its page red)');
  await p.screenshot({ path: out + '/r22-menu.png', clip: { x: 0, y: 0, width: 330, height: 1100 } });

  /* ---- 2. Load: only the asked-for quotes are ticked, every other quote is listed once with an Add it button ---- */
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist .pkh');
  const pick = () => p.evaluate(() => {
    const d = document.querySelector('dialog.fdlg[open]'), rows = [...d.querySelectorAll('.flist label')].map(e => ({ t: e.textContent.replace(/\s+/g, ' ').trim(), on: e.querySelector('input').checked, inNot: !!e.closest('details.pknot'), btn: (b => b ? b.textContent : null)(e.querySelector('button.addit')) }));
    const det = d.querySelector('details.pknot'); return { rows, summary: det ? det.querySelector('summary').textContent : '', open: det ? det.open : null };
  });
  let L1 = await pick(); const row = re => L1.rows.filter(r => re.test(r.t))[0] || null;
  const fna = row(/BR FNA - 100000401/), svsf = row(/BR Serv Shortfall - 100000404/), red = row(/BR Reduced - 100000402/), cmpo = row(/BR CMPO - 100000402/), cq = row(/BR Quote - 100000403/), inc = row(/BR Serv Increase - 100000405/), bare = row(/BR Serv Quote - 100000406/);
  ok(fna && fna.on && !fna.inNot && !fna.btn && svsf && svsf.on && !svsf.inNot, '2. the two asked-for quotes are ticked, listed in the main list, with no Add it button: ' + JSON.stringify([fna && fna.on, svsf && svsf.on]));
  ok([red, cmpo, cq, inc, bare].every(r => r && !r.on && r.inNot && r.btn === 'Add it'), '2. the five others (a bare Serv quote too) are unticked, sit in the group and each has an Add it button: ' + JSON.stringify([red, cmpo, cq, inc, bare].map(r => r && [r.on, r.inNot, r.btn])));
  ok(L1.summary === 'Found, not asked for (5)' && L1.open === false, '2. the group is headed "Found, not asked for" and says how many: ' + L1.summary + ' / open ' + L1.open);
  ok(red && /found, not asked for \(the Fact Find does not ask for reduced quotes\)/.test(red.t) && cmpo && /found, not asked for/.test(cmpo.t), '2. each says why, and the pay-out guide goes with its quote (Reduced quotes): ' + (cmpo && cmpo.t));
  await p.screenshot({ path: out + '/r22-list.png' });
  await p.click('dialog.fdlg [data-yes]'); await waitDone(p); await p.waitForTimeout(900);
  const S = await p.evaluate(() => { const s = OV.app.state, q = b => s.blocks[b].quotes.filter(x => !x.removed).map(x => x.number); return { fna: q('fna'), svsf: q('svShortfall'), red: q('reduced'), cq: q('comparative'), inc: q('svIncrease'), reads: window.__api.map(t => /READ:(\w+)/.exec(t)[1]).sort().join(',') }; });
  ok(S.fna.join() === '100000401' && S.svsf.join() === '100000404' && !S.red.length && !S.cq.length && !S.inc.length, '2. Load filled the two asked-for blocks and nothing else: ' + JSON.stringify(S));
  ok(!/red|cq|svinc|cmpo/.test(S.reads) && /fna/.test(S.reads) && /svsf/.test(S.reads), '2. the others were never sent to the reading: ' + S.reads);
  M = await menu();
  ok(M.fna.state === 'Asked for · loaded (1)' && M.svShortfall.state === 'Asked for · loaded (1)' && M.reduced.state === 'Not asked for' && await sum() === 'Quotes: asked for 2 · loaded 2 · outstanding 0', '2. the checklist after the load: ' + JSON.stringify([M.fna.state, M.svShortfall.state, M.reduced.state]) + ' / ' + await sum());
  await p.screenshot({ path: out + '/r22-menu-loaded.png', clip: { x: 0, y: 0, width: 330, height: 1100 } });

  /* ---- 3. a second Load: Add it on a quote that was found but not asked for; it is loaded, and its line reads Added ---- */
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist .pkh');
  L1 = await pick(); ok(L1.summary === 'Found, not asked for (5)' && L1.rows.filter(r => r.btn).length === 5, '3. the same five are found again and still not asked for: ' + L1.summary);
  await p.evaluate(() => { document.querySelector('dialog.fdlg[open] details.pknot').open = true; });
  const clickAdd = re => p.evaluate(re => { const l = [...document.querySelectorAll('dialog.fdlg[open] .flist label')].filter(x => new RegExp(re).test(x.textContent))[0]; l.querySelector('button.addit').click(); }, re);
  await clickAdd('BR Reduced - 100000402'); await p.waitForTimeout(80);
  L1 = await pick(); const red2 = row(/BR Reduced - 100000402/), cmpo2 = row(/BR CMPO - 100000402/);
  ok(red2 && red2.on && red2.btn === 'Added', '3. Add it ticks the file and the button then says Added: ' + JSON.stringify(red2 && [red2.on, red2.btn]));
  ok(cmpo2 && !cmpo2.on, '3. the pay-out guide has its own Add it (it is not added by the quote\'s button)');
  await clickAdd('BR Reduced - 100000402'); L1 = await pick(); ok(!row(/BR Reduced - 100000402/).on && row(/BR Reduced - 100000402/).btn === 'Add it', '3. a second click takes it back: Add it again');
  const clickName = re => p.evaluate(re => { const l = [...document.querySelectorAll('dialog.fdlg[open] .flist label')].filter(x => new RegExp(re).test(x.textContent))[0]; l.querySelector('span').click(); }, re);
  await clickName('BR Quote - 100000403'); L1 = await pick(); ok(row(/BR Quote - 100000403/).on && row(/BR Quote - 100000403/).btn === 'Added', '3. a click on the file\'s NAME ticks it and the button says Added too: ' + JSON.stringify(row(/BR Quote - 100000403/)));
  await clickName('BR Quote - 100000403'); L1 = await pick(); ok(!row(/BR Quote - 100000403/).on && row(/BR Quote - 100000403/).btn === 'Add it', '3. and a second click on the name takes it back: Add it');
  await clickAdd('BR Reduced - 100000402'); await clickAdd('BR CMPO - 100000402'); await clickAdd('BR Serv Quote - 100000406');
  await p.screenshot({ path: out + '/r22-list-added.png' });
  await p.click('dialog.fdlg [data-yes]'); await waitDone(p); await p.waitForTimeout(900);
  const T = await p.evaluate(() => { const s = OV.app.state, q = b => s.blocks[b].quotes.filter(x => !x.removed).map(x => x.number); return { fnaN: q('fna').length, dec: q('svReduction'), inc: q('svIncrease'), red: q('reduced'), cmp: s.blocks.reduced.quotes.filter(x => !x.removed && x.cmp).length }; });
  ok(T.red.join() === '100000402' && T.cmp === 1, '3. the Reduced quote the adviser added was loaded with its pay-out guide: ' + JSON.stringify(T));
  ok(T.dec.join() === '100000406' && !T.inc.length, '3. the bare quote (R900, below the policy\'s R1,000) landed in Straight REDUCTION, the block its premium chose: ' + JSON.stringify([T.dec, T.inc]));
  ok(T.fnaN === 1, '3. the FNA that was already loaded was not loaded a second time: ' + T.fnaN);
  M = await menu();
  ok(M.reduced.state === 'Added · loaded (1)' && M.reduced.cls === 'added' && M.svReduction.state === 'Added · loaded (1)' && M.svIncrease.state === 'Not asked for' && M.comparative.state === 'Not asked for', '3. the lines read Added · loaded (1) for what was added, and Not asked for for the rest: ' + JSON.stringify([M.reduced.state, M.svReduction.state, M.svIncrease.state, M.comparative.state]));
  ok(M.reduced.dot !== 'na' && M.svReduction.dot !== 'na', '3. an added block is no longer dashed');
  ok(await sum() === 'Quotes: asked for 2 · loaded 2 · outstanding 0 · added 2', '3. the summary counts what was added: ' + await sum());
  await p.screenshot({ path: out + '/r22-menu-added.png', clip: { x: 0, y: 0, width: 330, height: 1100 } });
  /* the block that was added is needed from then on: a third Load lists the other quotes of that block in the main list, ticked */
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist .pkh');
  L1 = await pick(); const inc3 = row(/BR Serv Increase - 100000405/);
  ok(inc3 && !inc3.on && inc3.inNot && L1.summary === 'Found, not asked for (2)', '3. a third Load: Straight increase is still not asked for (nothing was added to it): ' + JSON.stringify([inc3 && [inc3.on, inc3.inNot], L1.summary]));
  await p.click('dialog.fdlg [data-no]'); await p.waitForTimeout(150);

  /* ---- 4. + Add quote on a block makes it needed ("Added"); an older file's needed key is ignored and not written again; nothing was written to the folders ---- */
  await p.evaluate(() => { const q = OV.store.addQuote(OV.app.state, 'svincrease'); q.number = '100000499'; OV.app.redraw(); }); await p.waitForTimeout(150);
  M = await menu(); ok(M.svIncrease.state === 'Added · loaded (1)', '4. a quote added to Straight increase by hand (the + Add quote button does the same) makes it Added: ' + M.svIncrease.state);
  const back = await p.evaluate(() => { const j = JSON.parse(OV.store.toJSON(OV.app.state)); j.blocks.comparative.needed = true; j.blocks.fna.needed = false; const o = OV.store.fromJSON(JSON.stringify(j)); return { fna: o.blocks.fna.needed, cmp: o.blocks.comparative.needed, saved: /"needed"/.test(OV.store.toJSON(o)), asked: JSON.stringify(o.factFind.facts.asked.blocks) }; });
  ok(back.fna === undefined && back.cmp === undefined && !back.saved && back.asked === JSON.stringify({ fna: true, svShortfall: true }), '4. a file saved by 2.2 or 2.3 with the adviser\'s tick opens without it, and Save leaves it out; the Fact Find\'s answer is kept: ' + JSON.stringify(back));
  ok(await p.evaluate(() => window.__writes) === 0, '4. nothing was created, written or removed in any folder');

  /* ---- 5. a Fact Find whose request boxes are blank: nothing is known, so EVERY quote is looked for, as before 2.2 ---- */
  await p.evaluate(ff => { const f = JSON.parse(JSON.stringify(ff)); ['bf_fna_req', 'bf_fna_type', 'bf_sf_req', 'bf_sf_type'].forEach(k => { delete f.f[k]; }); const s = OV.store.blank(); OV.store.fillFromFactFind(s, JSON.stringify(f), 'ff.json'); OV.app.setState(s); window.__api = []; }, FFJ);
  await p.evaluate(() => OV.app.checkPass()); await waitDone(p); await p.waitForTimeout(300);
  M = await menu(); ok(Object.values(M).every(x => x.state === '') && await sum() === '', '5. blank request boxes: no line says asked for or not asked for, and there is no summary: ' + await sum());
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist .pkh');
  L1 = await pick(); const quoteRows = L1.rows.filter(r => /BR (FNA|Serv|Reduced|Quote|CMPO)/.test(r.t));
  ok(L1.summary === '' && quoteRows.length === 7 && quoteRows.every(r => !r.inNot && !r.btn), '5. there is no "Found, not asked for" group: all seven quotes are in the main list: ' + JSON.stringify([L1.summary, quoteRows.length]));
  ok(quoteRows.filter(r => r.on).length >= 5, '5. and they are ticked, as before 2.2: ' + quoteRows.filter(r => r.on).length + ' of 7 (the older year or paperwork rules still hold some back)');
  await p.screenshot({ path: out + '/r22-list-none.png' });
  await p.click('dialog.fdlg [data-no]'); await p.waitForTimeout(200);

  /* ---- 6. an ADDED quote that cannot be opened is named: "Found, but could not be opened", never "Not asked for" or "none found" ---- */
  await p.evaluate(ff => { const s = OV.store.blank(); OV.store.fillFromFactFind(s, JSON.stringify(ff), 'ff.json'); OV.app.setState(s); window.__api = []; window.__tracking = false; }, FFJ);
  await p.evaluate(() => OV.app.checkPass()); await waitDone(p); await p.waitForTimeout(300);
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist .pkh');
  await p.evaluate(() => { document.querySelector('dialog.fdlg[open] details.pknot').open = true; });
  await clickAdd('BR Reduced - 100000402');
  await p.evaluate(async () => { const root = await navigator.storage.getDirectory(), nb = await root.getDirectoryHandle('NB'), cl = await nb.getDirectoryHandle('Test, Sia'), q = await cl.getDirectoryHandle('3. Quotes'); await q.removeEntry('BR Reduced - 100000402 - R1,400.00 - 05.01.27 - (S Test).pdf'); });
  await p.click('dialog.fdlg [data-yes]'); await waitDone(p); await p.waitForTimeout(900);
  await p.evaluate(() => OV.app.go('review:new')); await p.waitForTimeout(250);          // Studio 3.0: a block's note is drawn on its page (New policy quotes), not in the menu
  const U = await p.evaluate(() => ({ note: (document.querySelector('[data-note="reduced"]') || {}).textContent || '', dot: document.querySelector('[data-dot="reduced"]').className, quotes: OV.app.state.blocks.reduced.quotes.length }));
  ok(/Found, but could not be opened: BR Reduced - 100000402/.test(U.note) && /amber/.test(U.dot) && !U.quotes, '6. the added quote that could not be opened is named in its block, amber: ' + JSON.stringify(U));
  ok(await p.evaluate(() => OV.app.lastLog().some(x => /Could not open BR Reduced - 100000402/.test(x.msg) && /in 3\. Quotes/.test(x.msg) && /It was skipped\./.test(x.msg))), '6. and What the last load said names it with its folder');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
