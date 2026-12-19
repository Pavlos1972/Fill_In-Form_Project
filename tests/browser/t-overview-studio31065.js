/* Client Overview Studio 3.10.65 (WR Skills Fixes 1, Paul's word 19/12/2026 ~11:00): READ THE ASTUTE SUMMARY, through the REAL "Load from client folder" over a folder tree in the browser's private file
   system. The INVENTED client Lena Voss (tests/fixtures/lena-voss.js), an invented provider 'Zedvest', invented numbers, reference and amounts only.
   A. a summary of the newest report in 5. Astute\_summaries (its .json and PDF) and a summary wrongly left in 5. Astute\2026: the stray summary is listed, never ticked, never read as a second report; the report is
      read and its summary gives the figures (the summary's fund value, not the differing reading), source Astute 05/12/2026; ONE astute.sumdiff line names the difference; no 'run the summary' line;
   B. a SCANNED report (no text) with a summary of its date: no keyed reading is sent, the figures come from the summary;
   C. only a summary of an OLDER report: the report is read as before, one amber 'No Astute summary for the 05/12/2026 report - run the summary' in Checks (never on the PDF);
   D. no summary at all: the same amber line. Fails on the released 3.10.64. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const { calc, store, docs, check } = OVn;
const F = require(path.resolve(dir) + '/js/folders.js');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
function pdf(pages) {
  let body = '%PDF-1.4\n'; const offs = [], add = s => { offs.push(body.length); body += offs.length + ' 0 obj\n' + s + '\nendobj\n'; };
  add('<< /Type /Catalog /Pages 2 0 R >>'); add('<< /Type /Pages /Kids [' + pages.map((_, i) => (4 + i * 2) + ' 0 R').join(' ') + '] /Count ' + pages.length + ' >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  pages.forEach((t, i) => { add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ' + (5 + i * 2) + ' 0 R >>'); const c = 'BT /F1 14 Tf 50 760 Td (' + t + ') Tj ET'; add('<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream'); });
  const x = body.length; body += 'xref\n0 ' + (offs.length + 1) + '\n0000000000 65535 f \n' + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (offs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF'; return body;
}
const REPORT = 'Astute Report - 05.12.26 - (Lena Voss).pdf', REF = 'CCP-77310452';
const SUM_PDF = 'Astute Report Summary - 06.12.26 - (Lena Voss).pdf', SUM_JSON = 'Astute Report Summary - 06.12.26 - (Lena Voss).json';
const SUMMARY = (date, ref) => JSON.stringify({ kind: 'wr-astute-summary', source_report: { file: REPORT, sha256: '', report_date: date, report_reference: ref }, header: { client_name: 'Lena Voss', report_reference: ref, report_date: date },
  providers: [{ name: 'Zedvest', result: 'data' }], policies: [{ provider: 'Zedvest', policy_number: '880011223', product_name: 'Zedvest Living Plan', status: 'Active', start_date: '15/06/2019', kind: 'investment', owner: 'Lena Voss', life_assured: 'Lena Voss', premium_payer: 'Lena Voss',
    values: { premiums_paid: 'R 180 000.00', fund_value: 'R 245 300.50' }, premium: 'R 1 500.00', premium_frequency: 'monthly', premium_pattern: 'fixed', pattern_text: 'escalation 5%' }], flags: [] });
const READ = { ASTUTEDOC: { reportDate: '05/12/2026', noActive: [], investments: [{ provider: 'Zedvest', product: 'Zedvest Living Plan', policyNo: '880011223', gross: 254300.5, monthly: 1500, status: 'Active', page: 2 }], policies: [], group: [] },
  SUMMARYDOC: { reportDate: '06/12/2026', noActive: [], investments: [{ provider: 'Wrongvest', product: 'Never a report', policyNo: '990000001', gross: 11111, monthly: 1, status: 'Active', page: 1 }], policies: [], group: [] } };
const TEXTREP = () => pdf(['ASTUTEDOC Astute CCP report Reference: ' + REF + ' Date 05/12/2026', 'Provider | Product | Policy | Value', 'Zedvest | Zedvest Living Plan | 880011223 | R 254 300.50']);
const SCANREP = () => pdf(['', '']);
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
const STATE = json(LV.build(OVn));
const tree = astute => ({ NB: { 'Voss, Lena': { '1. Overview': {}, '2. Fact Find': {}, '3. Quotes': {}, '5. Astute': astute, '6. Policy Schedules': {} }, '1. ON HOLD': {}, '2. Awaiting compliance from client': {} }, CF: { 'Z - Files': {} } });
const CASES = {
  A: tree({ '2026': { [REPORT]: TEXTREP(), [SUM_PDF]: pdf(['SUMMARYDOC Astute Report Summary 06/12/2026']) }, '_summaries': { [SUM_PDF]: pdf(['SUMMARYDOC Astute Report Summary 06/12/2026']), [SUM_JSON]: SUMMARY('05/12/2026', REF) } }),
  B: tree({ '2026': { [REPORT]: SCANREP() }, '_summaries': { [SUM_JSON]: SUMMARY('05/12/2026', REF) } }),
  C: tree({ '2026': { [REPORT]: TEXTREP() }, '_summaries': { 'Astute Report Summary - 11.06.26 - (Lena Voss).json': SUMMARY('10/06/2026', 'CCP-11112222') } }),
  D: tree({ '2026': { [REPORT]: TEXTREP() } })
};
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const init = ({ read: READ_ARG }) => {
    window.__api = []; window.__read = READ_ARG;
    window.showDirectoryPicker = async o => { const h = window.__rootsById && window.__rootsById[o.id]; if (!h) { const e = new Error('cancelled'); e.name = 'AbortError'; throw e; } return h; };
    const real = window.fetch.bind(window);
    window.fetch = (url, opt) => {
      if (String(url).indexOf('api.anthropic.com') < 0) return real(url, opt);
      const body = JSON.parse(opt.body), c0 = body.messages[0].content[0]; let answer = {};
      if (c0.source && c0.source.data) { const text = atob(c0.source.data); window.__api.push(text); const k = Object.keys(window.__read).filter(x => text.indexOf(x) >= 0)[0]; answer = k ? window.__read[k] : {}; }
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: JSON.stringify(answer) }], usage: { input_tokens: 5, output_tokens: 5 } }) });
    };
    let fo; const FFo = {};
    Object.defineProperty(FFo, 'folders', { configurable: true, enumerable: true, get() { return fo; }, set(x) {
      fo = x;
      x.saveHandle = async (key, h) => { const m = JSON.parse(localStorage.getItem('tf-handles') || '{}'); if (h) { const root = await navigator.storage.getDirectory(); m[key] = await root.resolve(h); } else delete m[key]; localStorage.setItem('tf-handles', JSON.stringify(m)); return true; };
      x.loadHandle = async key => { const m = JSON.parse(localStorage.getItem('tf-handles') || '{}'); if (!m[key]) return null; try { let d = await navigator.storage.getDirectory(); for (const n of m[key]) d = await d.getDirectoryHandle(n); return d; } catch (e) { return null; } };
    } });
    window.FF = FFo;
  };
  const wireOn = pg => pg.evaluate(async () => { const root = await navigator.storage.getDirectory(); window.__rootsById = { 'wr-folder-a': await root.getDirectoryHandle('NB'), 'wr-folder-b': await root.getDirectoryHandle('CF') }; });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }); await ctx.addInitScript(init, { read: READ });
  await require('./answer-type.js')(ctx);
  const errs = [];
  const pdfText = pg => pg.evaluate(() => OV.app.makePdf().output()).then(x => x.replace(/\\([()])/g, '$1'));
  const build = (pg, spec) => pg.evaluate(async spec => {
    const root = await navigator.storage.getDirectory();
    for await (const [n] of root.entries()) await root.removeEntry(n, { recursive: true });
    async function mk(d, s) { for (const [n, x] of Object.entries(s)) { if (typeof x === 'string') { const f = await d.getFileHandle(n, { create: true }), w = await f.createWritable(); await w.write(x); await w.close(); } else await mk(await d.getDirectoryHandle(n, { create: true }), x); } }
    await mk(root, spec);
  }, spec);
  async function load(name) {
    await build(rp, CASES[name]);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + String(e))); p.on('dialog', d => d.accept());
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); await wireOn(p); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(() => FF.lookup.saveSettings({ apiKey: 'sk-test-key', model: 'claude-test' }));
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 12.12.26.json'), STATE); await p.waitForTimeout(400);
    await p.evaluate(() => { window.__api.length = 0; });
    const waitDone = () => p.waitForFunction(() => !document.querySelector('#nav .prog:not([hidden]).reading, #nav .prog:not([hidden]).searching, #nav .prog:not([hidden]).waiting, #nav .prog:not([hidden]).checking'), null, { timeout: 60000 });
    await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist', { timeout: 30000 });
    const listed = await p.evaluate(() => [...document.querySelectorAll('dialog.fdlg[open] .flist input[type=checkbox]')].map(c => ({ n: (c.closest('label') || c.parentNode).textContent.replace(/\s+/g, ' ').trim(), on: c.checked })));
    await p.click('dialog.fdlg [data-yes]');
    await p.waitForTimeout(800); await waitDone(); await p.waitForTimeout(1500); await waitDone(); await p.waitForTimeout(800); await waitDone();
    const st = await p.evaluate(() => { const s = OV.app.state, inv = s.blocks.investments.items.filter(i => !i.removed); return { inv: inv.map(i => ({ p: i.provider, no: i.policyNo, g: i.gross, fa: i.fromAstute && i.fromAstute.date })), sum: s.header.astuteSum,
      probs: OV.check.run(s).problems.filter(x => /^astute\.(nosummary|sumdiff)$/.test(x.id)).map(x => x.id + ': ' + x.message + ' [' + x.severity + ']'), api: window.__api.slice(), log: OV.app.lastLog().map(x => x.msg) }; });
    return { p, listed, st };
  }
  let rp;
  try {
    rp = await ctx.newPage(); rp.on('dialog', d => d.accept()); await rp.goto(addr + 'short-risk.html'); await rp.waitForTimeout(500);
    await build(rp, CASES.A);
    await wireOn(rp); await rp.click('#btnFolders'); await rp.waitForSelector('dialog.fdlg[open]');
    await rp.click('dialog.fdlg [data-key="A"] [data-pick]'); await rp.waitForTimeout(250); await rp.click('dialog.fdlg [data-key="B"] [data-pick]'); await rp.waitForTimeout(250);
    await rp.fill('dialog.fdlg [data-key="A"] [data-path]', 'C:\\Users\\tester\\Company\\New Business'); await rp.fill('dialog.fdlg [data-key="B"] [data-path]', 'C:\\Users\\tester\\Company\\Client Files');
    await rp.click('dialog.fdlg [data-done]'); await rp.waitForTimeout(300);
    /* A. a summary of this report in _summaries, a stray summary in 5. Astute\2026 */
    let r = await load('A'), z = r.st.inv.filter(i => i.p === 'Zedvest')[0];
    const stray = r.listed.filter(x => x.n.indexOf(SUM_PDF.replace(/\.pdf$/, '')) >= 0);
    ok(r.listed.some(x => x.n.indexOf(REPORT.replace(/\.pdf$/, '')) >= 0 && x.on), 'A list: the Astute report is ticked: ' + JSON.stringify(r.listed).slice(0, 400));
    ok(stray.length >= 1 && stray.every(x => !x.on && !/portfolio summary/.test(x.n)), 'A list: the summary PDFs (also the one in 5. Astute\\2026) are listed and never ticked: ' + JSON.stringify(stray));
    ok(r.listed.some(x => x.n.indexOf(SUM_JSON.replace(/\.json$/, '')) >= 0 && /data file/.test(x.n) && !x.on), 'A list: the summary data file is listed, unticked');
    ok(!r.st.inv.some(i => i.p === 'Wrongvest') && !r.st.api.some(t => /SUMMARYDOC/.test(t)), 'A: the stray summary is never read as an Astute report');
    ok(r.st.api.some(t => /ASTUTEDOC/.test(t)), 'A: the report itself is read (keyed)');
    ok(!!z && z.g === 245300.5 && z.fa === '05/12/2026', 'A: the summary\'s fund value R245,300.50, source Astute 05/12/2026: ' + JSON.stringify(r.st.inv));
    ok(r.st.sum && r.st.sum.status === 'used' && r.st.sum.summary === SUM_JSON, 'A: the summary is recorded as used: ' + JSON.stringify(r.st.sum));
    ok(r.st.probs.length === 1 && /^astute\.sumdiff: Astute 05\/12\/2026: Zedvest 880011223: value R245,300\.50 in the summary, R254,300\.50 read from the report - check\. \[amber\]$/.test(r.st.probs[0]), 'A Checks: one line for the differing value, no run-the-summary line: ' + JSON.stringify(r.st.probs));
    const sA = await r.p.evaluate(() => { OV.app.go('investments'); return document.querySelector('#main').innerText; });
    ok(/Zedvest/.test(sA) && /245,300\.50/.test(sA), 'A Studio: Zedvest at R245,300.50');
    const pA = await pdfText(r.p);
    ok(/245,300\.50/.test(pA) && !/254,300\.50/.test(pA) && !/summary - check|run the summary/.test(pA), 'A PDF: the summary\'s value, no check text');
    await r.p.close();
    /* B. a scanned report with a summary of its date: no keyed reading */
    r = await load('B'); z = r.st.inv.filter(i => i.p === 'Zedvest')[0];
    ok(r.st.api.length === 0, 'B: no keyed reading is sent for the scanned report: ' + r.st.api.length);
    ok(!!z && z.g === 245300.5 && z.fa === '05/12/2026', 'B: the figures from the summary: ' + JSON.stringify(r.st.inv));
    ok(r.st.sum && r.st.sum.status === 'used' && r.st.probs.length === 0, 'B: used, no Checks line: ' + JSON.stringify(r.st.probs));
    await r.p.close();
    /* C. only a summary of an older report */
    r = await load('C'); z = r.st.inv.filter(i => i.p === 'Zedvest')[0];
    ok(!!z && z.g === 254300.5, 'C: the report is read as before: ' + JSON.stringify(r.st.inv));
    ok(r.st.probs.length === 1 && r.st.probs[0] === 'astute.nosummary: No Astute summary for the 05/12/2026 report - run the summary (the newest summary is of the 10/06/2026 report). [amber]', 'C Checks: ' + JSON.stringify(r.st.probs));
    const cC = await r.p.evaluate(() => [...document.querySelectorAll('#checks *')].some(e => /No Astute summary for the 05\/12\/2026 report - run the summary/.test(e.textContent)));
    ok(cC, 'C: the line is in the Checks panel');
    ok(!/No Astute summary/.test(await pdfText(r.p)), 'C PDF: never printed');
    await r.p.close();
    /* D. no summary */
    r = await load('D');
    ok(r.st.probs.length === 1 && r.st.probs[0] === 'astute.nosummary: No Astute summary for the 05/12/2026 report - run the summary. [amber]', 'D Checks: ' + JSON.stringify(r.st.probs));
    await r.p.close();
    ok(errs.length === 0, 'no page error: ' + errs.join(' | ').slice(0, 300));
  } catch (e) { ok(false, 'the script ran: ' + (e && e.stack || e)); }
  await b.close(); srv.close();
  console.log(bad ? bad + ' check(s) FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
