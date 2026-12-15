/* Client Overview Studio 3.10.47 (Paul's GO 15/12 09:40 via the Fix Skills chat; display only; invented clients only). In the Load from client folder list, the files of the client's 1. Overview folder and its
   year folders (classic overviews .xlsx / .xls / .pdf, earlier WR Overview PDFs, the Studio's own saved PDF) each carry a proper label, and no entry of the list ever shows "undefined". Fails on 3.10.46 (old overviews
   were labelled "(undefined)"). */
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
const FFN = (f, s, d) => 'Fact Find (Audio to Text) - ' + d + ' - (' + f + ' ' + s + ').json';
const v = x => ({ v: x });
const ffOf = (f, s, pol) => JSON.stringify({ app: 'wr-fact-find', schema: '5.5', f: { fname: v(f), sname: v(s), net: v('R 60 000.00'), ip_age: v('65'), date: v('10/11/2026') },
  l: { kids: [], debts: [], risk: [{ d: { prov: 'BrightRock', pol: pol, spend: 'R 3 000.00', broker: 'Paul K' } }, { d: { prov: 'Liberty', desc: 'Income Disability Payment', broker: 'Paul K' } }], grp: [], ret_pp: [], ret_ra: [], inv: [] } });
const TREE = {
  NB: {
    'Test, Rex': {
      '1. Overview': {
        'Overview - Rex Test - 2024.xlsx': 'PK-not-a-real-sheet',
        'WR Overview - (Test, Rex) - 10.12.25.pdf': one('ov25'),
        '2026': { 'Rex Test Overview 2026.xlsx': 'PK-not-a-real-sheet', 'Overview Rex Test.xls': 'old-xls', 'Client Overview - Rex Test - 2025.pdf': one('ov26'), 'WR Overview - (Test, Rex) - updated 01.12.26.pdf': one('own') } },
      '2. Fact Find': { [FFN('Rex', 'Test', '10.11.26')]: ffOf('Rex', 'Test', '900100300'), 'Fact Find (Audio to Text) - 10.11.25 - (Rex Test).pdf': one('ff25') },
      '6. Policy Schedules': {}, '3. Quotes': {},
      'BR Personal Covers - 900100300': { 'Policy Schedules': { '2026': { 'BR Policy Summary 01.06.26.pdf': one('sched') } } } },
    '1. ON HOLD': {}, '2. Awaiting compliance from client': {} },
  CF: { 'T - Files': {} }
};
const READS = {};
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

  const list = () => p.evaluate(() => [...document.querySelectorAll('dialog.fdlg[open] .flist label')].map(e => ({ t: e.textContent.replace(/\s+/g, ' ').trim(), lab: (e.querySelector('i') || {}).textContent || '', on: e.querySelector('input').checked })));
  await p.evaluate(ff => { const s = OV.store.blank(); OV.store.fillFromFactFind(s, ff, 'ff.json'); s.header.overviewDate = '20/11/2026'; OV.app.setState(s); OV.app.openAll(); }, ffOf('Rex', 'Test', '900100300'));
  await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist .pkh');
  const L1 = await list(), all = await p.evaluate(() => (document.querySelector('dialog.fdlg[open]') || {}).textContent || '');
  const row = n => L1.filter(x => x.t.indexOf(n) >= 0)[0];
  const want = [
    ['Overview - Rex Test - 2024.xlsx', /^\(classic overview: used only for a figure no newer document prints/],
    ['Rex Test Overview 2026.xlsx', /^\(classic overview: used only for a figure no newer document prints/],
    ['Overview Rex Test.xls', /^\(classic overview \(\.xls\): cannot be read here, save it as \.xlsx or PDF/],
    ['Client Overview - Rex Test - 2025.pdf', /^\(classic overview \(PDF\): used only for a figure/],
    ['WR Overview - (Test, Rex) - 10.12.25.pdf', /^\(earlier overview: used only for a figure/]
  ];
  want.forEach(([n, re]) => { const r = row(n); ok(r && re.test(r.lab), '1. ' + n + ' is listed with its own label: ' + JSON.stringify(r)); });
  const own = row('WR Overview - (Test, Rex) - updated 01.12.26.pdf');
  ok(!own || /Studio\u2019s own saved overview: never a source, not ticked/.test(own.lab), '2. the Studio\'s own saved overview PDF, if listed, says what it is: ' + JSON.stringify(own));
  ok(L1.length > 3 && L1.every(x => !/\bundefined\b|\bnull\b|\bNaN\b/.test(x.t)), '3. no entry of the Load list shows "undefined": ' + JSON.stringify(L1.filter(x => /undefined|null|NaN/.test(x.t))));
  ok(!/\bundefined\b/.test(all), '3. "undefined" is nowhere in the Load window');
  const unl = L1.filter(x => !x.lab);
  ok(unl.length === 0, '4. every entry carries a label (a file with no kind gets a plain one): ' + JSON.stringify(unl));
  await p.click('dialog.fdlg [data-no], dialog.fdlg [data-cancel]').catch(() => {});
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
