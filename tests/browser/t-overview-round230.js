/* Client Overview Studio 2.3 (30 November, the Fix Skills chat's relay of 10:47 for Paul): on a real client "Load from client folder" showed the tick list and then said "Could not open a file: A requested file or directory could
   not be found at the time an operation was processed", and nothing was read. One ticked file that raised NotFoundError threw the other files away (Promise.all of getFile), and the message did not name it. A real folder tree of an
   invented client ("Test, Sia"): the page lists the files, then ONE ticked file is removed from the folder while the list is open (the browser's own NotFoundError), and Load is pressed. Checked on the real page: the other documents
   are still loaded; the failed one is skipped and named with its folder and a plain reason in the load's messages; its block says "Found, but could not be opened" in amber, never a red "none found"; when EVERY ticked file fails
   the message says so and nothing changes; a long typed Windows path adds the path length to the note; a connected folder that is gone (removed after the page loaded it) gets a message naming it with the Reconnect my folders
   button instead of "Something went wrong"; nothing is written to the folders. Run against the released 2.2 the first three scenarios fail. Screenshots (deviceScaleFactor 2): r23-*. */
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
        'BR Serv Shortfall - 100000404 - R800.00 - 05.01.27 - (S Test).pdf': one('svsf') },
      'BR Personal Covers - 900100200': { 'Policy Schedules': { '2026': { 'BR Policy Summary 01.06.26.pdf': one('sched') } } } },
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
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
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

  const Q = ['NB', 'Test, Sia', '3. Quotes'], PS = ['NB', 'Test, Sia', 'BR Personal Covers - 900100200', 'Policy Schedules', '2026'];
  const FNA = 'BR FNA - 100000401 - R2,900.00 - 05.01.27 - (S Test).pdf', SF = 'BR Serv Shortfall - 100000404 - R800.00 - 05.01.27 - (S Test).pdf', SCH = 'BR Policy Summary 01.06.26.pdf';
  const fileOp = (pg, op, parts, name, txt) => pg.evaluate(async a => { const t = window.__tracking; window.__tracking = false; let d = await navigator.storage.getDirectory(); for (const n of a.parts) d = await d.getDirectoryHandle(n); if (a.op === 'rm') await d.removeEntry(a.name); else { const f = await d.getFileHandle(a.name, { create: true }), w = await f.createWritable(); await w.write(a.txt); await w.close(); } window.__tracking = t; }, { op, parts, name, txt });
  const restore = async () => { await fileOp(p, 'add', Q, FNA, one('fna')); await fileOp(p, 'add', Q, SF, one('svsf')); await fileOp(p, 'add', PS, SCH, one('sched')); };
  const fresh = async () => {                                                                                       // a clean overview that has read the Fact Find (the checks have run)
    await p.evaluate(ff => { const s = OV.store.blank(); OV.store.fillFromFactFind(s, JSON.stringify(ff), 'ff.json'); OV.app.setState(s); OV.app.openAll(); window.__tracking = true; window.__api = []; }, FFJ);
    await p.evaluate(() => OV.app.checkPass()); await waitDone(p); await p.waitForTimeout(300);
  };
  const rowsOf = () => p.evaluate(() => [...document.querySelectorAll('dialog.fdlg[open] .flist label')].map(e => ({ t: e.textContent.replace(/\s+/g, ' ').trim(), on: e.querySelector('input').checked })));
  const toastText = () => p.evaluate(() => document.querySelector('#toast').textContent.replace(/\s+/g, ' ').trim());
  const stateOf = () => p.evaluate(() => { const s = OV.app.state, q = b => s.blocks[b].quotes.filter(x => !x.removed).map(x => x.number); return { fna: q('fna'), svsf: q('svShortfall'), pol: s.blocks.policies.items.filter(x => !x.removed && x.policyNo).map(x => x.policyNo), w: window.__writes }; });
  const sfBlock = () => p.evaluate(() => { OV.app.go('review:servicing'); const n = document.querySelector('[data-note="svShortfall"]'),          /* Studio 3.0: a block's note is drawn on its page (Servicing quotes), not in the menu */ d = document.querySelector('[data-dot="svShortfall"]'); return { note: n && !n.hidden ? n.textContent : '', dot: d ? d.className : '' }; });

  /* ---- 1. ONE ticked file is gone when Load is pressed: the others are loaded, the one that failed is named ---- */
  await fresh(); await p.evaluate(() => { window.__writes = 0; });
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist .pkh');
  let R1 = await rowsOf(); const ticked = R1.filter(r => r.on).map(r => r.t);
  ok(ticked.some(t => /BR FNA - 100000401/.test(t)) && ticked.some(t => /BR Serv Shortfall - 100000404/.test(t)) && ticked.some(t => /Policy Summary/.test(t)), '1. the list ticks the FNA, the servicing shortfall and the schedule: ' + ticked.length);
  await fileOp(p, 'rm', Q, SF);                                                                                      // the file disappears after it was listed: the browser's own NotFoundError on getFile()
  await p.click('dialog.fdlg [data-yes]'); await waitDone(p); await p.waitForTimeout(900);
  let S = await stateOf(), T = await toastText(), LG = await p.evaluate(() => OV.app.lastLog().map(x => x.msg)), SB = await sfBlock();
  ok(!/Could not open a file/.test(T), '1. the old message that threw everything away is gone: ' + T);
  ok(S.fna.join() === '100000401' && S.pol.join() === '900100200', '1. the other documents were loaded (the FNA and the schedule): ' + JSON.stringify([S.fna, S.pol]));
  ok(!S.svsf.length, '1. the failed file filled nothing');
  ok(LG.some(m => /Could not open BR Serv Shortfall - 100000404/.test(m) && /in 3\. Quotes/.test(m) && /can no longer find it/.test(m) && /It was skipped\./.test(m)), '1. the load says which file, in which folder, and why: ' + (LG.filter(m => /Could not open/.test(m))[0] || '(no message)'));
  ok(!LG.some(m => /OneDrive/i.test(m) && /Could not open/.test(m)), '1. a NotFoundError never blames OneDrive (the 5.0 rule)');
  ok(/Found, but could not be opened: BR Serv Shortfall - 100000404/.test(SB.note) && /amber/.test(SB.dot) && !/red/.test(SB.dot), '1. the block that asked for it says "found, could not be opened" in amber, never red "none found": ' + JSON.stringify(SB));
  ok(S.w === 0, '1. nothing was written to the folders: ' + S.w);
  await p.screenshot({ path: out + '/r23-menu.png', clip: { x: 0, y: 0, width: 330, height: 1100 } });
  await p.screenshot({ path: out + '/r23-checks.png', clip: { x: 330, y: 0, width: 1110, height: 1100 } });

  /* ---- 2. EVERY ticked file is gone: it says so plainly and changes nothing ---- */
  await restore(); await fresh(); await p.evaluate(() => { window.__writes = 0; });
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist .pkh');
  await fileOp(p, 'rm', Q, FNA); await fileOp(p, 'rm', Q, SF); await fileOp(p, 'rm', PS, SCH);
  await p.click('dialog.fdlg [data-yes]'); await p.waitForFunction(() => /could be opened/.test(document.querySelector('#toast').textContent), null, { timeout: 30000 }); await p.waitForTimeout(300);
  T = await toastText(); S = await stateOf();
  ok(/None of the 3 ticked files could be opened\./.test(T) && /Could not open/.test(T) && /It was skipped\./.test(T), '2. every file failed: the message says so and names one of them: ' + T.slice(0, 200));
  ok(!S.fna.length && !S.svsf.length && !S.pol.length && S.w === 0, '2. nothing was loaded and nothing was written: ' + JSON.stringify(S));
  ok(!(await p.$('#nav .prog:not([hidden]).searching, #nav .prog:not([hidden]).waiting')), '2. no block is left "waiting"');
  await p.screenshot({ path: out + '/r23-all-failed.png' });

  /* ---- 3. the Windows path of the connected folder was typed in Folders...: a long full path is said ---- */
  await restore(); await fresh();
  const LONGP = 'C:\\Users\\tester\\' + 'Company Long Name '.repeat(11) + 'New Business';
  await p.evaluate(x => FF.folders.setPath('A', x), LONGP);
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist .pkh');
  await fileOp(p, 'rm', Q, SF);
  await p.click('dialog.fdlg [data-yes]'); await waitDone(p); await p.waitForTimeout(900);
  LG = await p.evaluate(() => OV.app.lastLog().map(x => x.msg));
  const m3 = LG.filter(m => /Could not open BR Serv Shortfall/.test(m))[0] || '';
  ok(/full path is about \d+ characters, over the 259 Windows allows/.test(m3) && /may well be why/.test(m3), '3. the note gives the full path length when it is over the limit: ' + m3.slice(0, 260));
  await p.evaluate(() => FF.folders.setPath('A', 'C:\\Users\\tester\\Company\\New Business'));

  /* ---- 4. a connected folder that is gone (removed after the page loaded it): named, with the Reconnect button, never "Something went wrong" ---- */
  await restore(); await fresh();
  await p.evaluate(async () => { const t = window.__tracking; window.__tracking = false; const root = await navigator.storage.getDirectory(); await root.removeEntry('NB', { recursive: true }); window.__tracking = t; });
  await p.click('#btnReadFolder');
  await p.waitForFunction(() => /could not be opened/.test(document.querySelector('#toast').textContent) || /Something went wrong/.test(document.querySelector('#toast').textContent), null, { timeout: 30000 }); await p.waitForTimeout(300);
  T = await toastText();
  ok(/New Business/.test(T) && /could not be opened/.test(T) && /saved link is out of date/.test(T), '4. the folder is named and the cause is said in plain words: ' + T.slice(0, 260));
  ok(!/Something went wrong/.test(T), '4. it did not fail with "Something went wrong"');
  ok(await p.$('#toast button[data-toastlink]') && /Reconnect my folders/.test(await p.evaluate(() => document.querySelector('#toast').innerHTML)), '4. the Reconnect my folders button is offered once');
  ok(!(await p.$('dialog.fdlg[open]')), '4. the normal file window did not open by itself, and no list opened');
  await p.screenshot({ path: out + '/r23-stale.png' });
  await p.evaluate(() => { const b = [...document.querySelectorAll('#toast button[data-toastlink]')].filter(x => /Reconnect/.test(x.textContent))[0]; b.click(); });
  await p.waitForSelector('dialog.fdlg[open]', { timeout: 10000 });
  ok(/New Business/.test(await p.evaluate(() => document.querySelector('dialog.fdlg[open]').textContent)) && /Client Files/.test(await p.evaluate(() => document.querySelector('dialog.fdlg[open]').textContent)), '4. Reconnect my folders opens the Folders dialog, where both folders are chosen again');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(/No folder was chosen again, so nothing was loaded/.test(await toastText()), '4. choosing nothing says so and loads nothing');

  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
