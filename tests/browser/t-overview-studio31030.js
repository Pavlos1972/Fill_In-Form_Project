/* Client Overview Studio 3.10.30 (Paul's GO 13/12 08:32, relayed by the Fix Skills chat), over the INVENTED client Lena Voss (tests/fixtures/lena-voss.js) with invented providers and figures, through the REAL
   "Load from client folder" over a folder tree in the browser's private file system:
   1. the Astute report (5. Astute \ 2026) prints "Unable to match this client with any active policies / products" under Halvorsen Life and beside Brannock Assurance (read from its own text: the stubbed reading returns no
      noActive): the Fact Find RA of Halvorsen Life and the endowment of Brannock Assurance are NOT shown on the Studio, in the PDF or in the Presentation; Kestrel Investments (no such line) still is; ONE amber check each in Checks;
   2. the RGAR's reading returns the assets table's RA contribution (R1,500, 5%) as the premium: the report's own text gives the "Monthly recurring contribution required to fund remaining shortfall" (R4,000) and its increase (10%),
      shown on the Studio, in the PDF and in the Presentation with the annual contribution increase. Every check but the guards fails on 3.10.29. */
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
const ASTUTE_NAME = 'Astute report - 01.11.26 - (L Voss).pdf', RGAR_NAME = 'RGAR - 05.12.26 - (L Voss).pdf';
const ASTUTE = { reportDate: '01/11/2026', noActive: [], investments: [{ provider: 'Kestrel Investments', product: 'Retirement annuity', policyNo: 'KI-551', gross: 61000, monthly: 800, page: 2 }], policies: [], group: [] };
const RGAR = { date: '05/12/2026', kind: 'rgar', currentValuePm: 9000, futureValuePm: 27000, aci: 5, premium: 1500 };          // the reading takes the assets table's RA contribution: the text must win
const FFX = JSON.parse(JSON.stringify(LV.FF));
FFX.l.ret_ra = [{ d: { prov: 'Halvorsen Life', status: 'Current', val: 'R 150 000.00', contrib: 'R 1 500.00', broker: '' } }, { d: { prov: 'Kestrel Investments', status: 'Current', val: 'R 60 000.00', contrib: 'R 800.00', broker: '' } }];
FFX.l.inv = [{ d: { type: 'Endowment', prov: 'Brannock Assurance', val: 'R 40 000.00', prem: 'R 500.00', broker: '' } }];
FFX.f.rgar = { v: 'Yes' };
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
const STATE = json(LV.build(OVn, FFX));
const TREE = {
  NB: { 'Voss, Lena': { '1. Overview': {}, '2. Fact Find': {}, '3. Quotes': { [RGAR_NAME]: pdf(['RGARDOC Retirement Goal Analysis Report 05/12/2026', 'Retirement annuity | Halvorsen Life | Monthly contribution R 1 500.00 | Debit order increases every year at 5%', 'Remaining shortfall', 'Monthly recurring contribution required to fund remaining shortfall | R 4 000.00', 'Debit order increases every year at 10%']) },
    '5. Astute': { '2026': { [ASTUTE_NAME]: pdf(['ASTUTEDOC Astute CCP report 01/11/2026', 'Provider | Product | Policy | Value', 'Halvorsen Life', 'Unable to match this client with any active policies / products', 'Kestrel Investments | Retirement annuity | KI-551 | R 61 000.00', 'Brannock Assurance | Unable to match this client with any active policies/products']) } },
    '6. Policy Schedules': {} },
    '1. ON HOLD': {}, '2. Awaiting compliance from client': {} },
  CF: { 'Z - Files': {} }
};
const READ = { ASTUTEDOC: ASTUTE, RGARDOC: RGAR };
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
  try {
    const rp = await ctx.newPage(); rp.on('dialog', d => d.accept()); await rp.goto(addr + 'short-risk.html'); await rp.waitForTimeout(500);
    await rp.evaluate(async spec => {
      const root = await navigator.storage.getDirectory();
      for await (const [n] of root.entries()) await root.removeEntry(n, { recursive: true });
      async function mk(d, s) { for (const [n, x] of Object.entries(s)) { if (typeof x === 'string') { const f = await d.getFileHandle(n, { create: true }), w = await f.createWritable(); await w.write(x); await w.close(); } else await mk(await d.getDirectoryHandle(n, { create: true }), x); } }
      await mk(root, spec);
    }, TREE);
    await wireOn(rp); await rp.click('#btnFolders'); await rp.waitForSelector('dialog.fdlg[open]');
    await rp.click('dialog.fdlg [data-key="A"] [data-pick]'); await rp.waitForTimeout(250); await rp.click('dialog.fdlg [data-key="B"] [data-pick]'); await rp.waitForTimeout(250);
    await rp.fill('dialog.fdlg [data-key="A"] [data-path]', 'C:\\Users\\tester\\Company\\New Business'); await rp.fill('dialog.fdlg [data-key="B"] [data-path]', 'C:\\Users\\tester\\Company\\Client Files');
    await rp.click('dialog.fdlg [data-done]'); await rp.waitForTimeout(300);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); await wireOn(p); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(() => FF.lookup.saveSettings({ apiKey: 'sk-test-key', model: 'claude-test' }));
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 12.12.26.json'), STATE); await p.waitForTimeout(400);
    const before = await p.evaluate(() => { OV.app.go('now:retire'); return document.querySelector('#main').innerText; });
    ok(/Halvorsen Life/.test(before) && /Kestrel Investments/.test(before), 'guard: before the Load both Fact Find RAs are shown');
    const waitDone = () => p.waitForFunction(() => !document.querySelector('#nav .prog:not([hidden]).reading, #nav .prog:not([hidden]).searching, #nav .prog:not([hidden]).waiting, #nav .prog:not([hidden]).checking'), null, { timeout: 60000 });
    await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist', { timeout: 30000 });
    const listed = await p.evaluate(() => [...document.querySelectorAll('dialog.fdlg[open] .flist input[type=checkbox]')].map(c => ({ n: (c.closest('label') || c.parentNode).textContent.replace(/\s+/g, ' ').trim().slice(0, 90), on: c.checked })));
    ok([ASTUTE_NAME, RGAR_NAME].every(n => listed.some(x => x.n.indexOf(n.replace(/\.pdf$/, '')) >= 0 && x.on)), 'guard: the Astute report and the RGAR are listed and ticked: ' + JSON.stringify(listed));
    await p.click('dialog.fdlg [data-yes]');
    await p.waitForTimeout(800); await waitDone(); await p.waitForTimeout(1500); await waitDone(); await p.waitForTimeout(800); await waitDone();
    const st = await p.evaluate(() => ({ none: OV.app.state.header.astuteNone, goal: OV.app.state.blocks.goals.items.filter(g => !g.removed && g.kind === 'rgar').map(g => ({ p: g.premium, a: g.aci, d: g.date }))[0], log: OV.app.lastLog().map(x => x.msg) }));
    ok(st.none && st.none.date === '01/11/2026' && JSON.stringify(st.none.providers) === JSON.stringify(['Halvorsen Life', 'Brannock Assurance']), '1 Load: the Astute\'s "no active policy" providers read from its own text: ' + JSON.stringify(st.none) + ' | ' + st.log.join(' || ').slice(0, 400));
    /* 1. Studio */
    const S1 = await p.evaluate(() => { OV.app.go('now:retire'); const r = document.querySelector('#main').innerText; OV.app.go('investments'); const i = document.querySelector('#main').innerText;
      const chk = [...document.querySelectorAll('#checks *')].map(e => e.textContent).filter(t => /has no active policy/.test(t)); return { r, i, chk: [...new Set(chk.map(t => t.replace(/\s+/g, ' ').trim()))], probs: OV.check.run(OV.app.state).problems.filter(x => x.id === 'astute.none').map(x => x.message + ' [' + x.severity + ']') }; });
    ok(!/Halvorsen Life/.test(S1.r) && /Kestrel Investments/.test(S1.r), '1 Studio: the Halvorsen Life RA is not shown on Retirement funds; Kestrel Investments is');
    ok(!/Brannock Assurance/.test(S1.i), '1 Studio: the Brannock Assurance endowment is not shown on Investments');
    ok(S1.probs.length === 2 && S1.probs.includes('Astute 01/11/2026: Halvorsen Life has no active policy - the Fact Find row is not shown. [amber]') && S1.probs.includes('Astute 01/11/2026: Brannock Assurance has no active policy - the Fact Find row is not shown. [amber]'), '1 Studio: one amber check each: ' + JSON.stringify(S1.probs));
    ok(S1.chk.some(t => /Halvorsen Life has no active policy - the Fact Find row is not shown/.test(t)), '1 Studio: the check is in the Checks panel: ' + JSON.stringify(S1.chk).slice(0, 200));
    /* 1. PDF and Presentation */
    const P = await pdfText(p);
    ok(!/Halvorsen/.test(P) && !/Brannock/.test(P) && /Kestrel/.test(P), '1 PDF: neither row is printed, Kestrel Investments is');
    ok(!/has no active policy/.test(P), '1 PDF: no check text');
    const R = await p.evaluate(async () => { OV.present.open(); const out = {}; for (const id of ['retire', 'investments', 'goals', 'invgoals']) { try { OV.present.go(id); await new Promise(z => setTimeout(z, 300)); const sl = document.querySelector('#pSlide') || document.querySelector('#pres'); out[id] = sl ? sl.innerText : ''; } catch (e) { out[id] = 'ERR ' + e.message; } } const all = (document.querySelector('#pres') || document.body).innerText; OV.present.close(); out.all = all; return out; });
    ok(!/Halvorsen|Brannock/.test(R.retire + R.investments) && /Kestrel/.test(R.retire), '1 Presentation: neither row is shown, Kestrel Investments is: ' + R.retire.replace(/\s+/g, ' ').slice(0, 200));
    /* 2. goal report */
    ok(st.goal && st.goal.p === 4000 && st.goal.a === 10 && st.goal.d === '05/12/2026', '2 Load: the RGAR premium R4,000 and its 10% increase from the report\'s text (not the RA contribution R1,500 at 5%): ' + JSON.stringify(st.goal));
    const G = await p.evaluate(() => { OV.app.go('review:goals'); return (document.querySelector('#main .goalline') || {}).textContent || ''; });
    const LINE = 'current value R9,000.00 p.m. · future value R27,000.00 p.m. · annual contribution increase 10% · premium R4,000.00 p.m.';
    ok(G.indexOf(LINE) >= 0, '2 Studio: ' + G);
    ok(/annual contribution increase 10%/.test(P) && /premium R4,000\.00 p\.m\./.test(P) && !/premium R1,500\.00/.test(P), '2 PDF: the increase and the premium from the shortfall section');
    ok((R.goals + R.invgoals).indexOf(LINE) >= 0, '2 Presentation: ' + (R.goals + R.invgoals).replace(/\s+/g, ' ').slice(0, 300));
    ok(errs.length === 0, 'no page error: ' + errs.join(' | ').slice(0, 300));
  } catch (e) { ok(false, 'the script ran: ' + (e && e.stack || e)); }
  await b.close(); srv.close();
  console.log(bad ? bad + ' check(s) FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
