/* Client Overview Studio 3.10.31 (Paul's GO 13/12 14:04 and 14:06, relayed by the Fix Skills chat), over the INVENTED client Lena Voss (tests/fixtures/lena-voss.js), renamed to the invented "Ashdown, Mary-Beth" (a hyphenated
   first name) and filed in Client Files \ A - Files, through the REAL "Load from client folder" over a folder tree in the browser's private file system:
   1-3. the group membership certificate's reading returns the children's funeral cover as one run-together number (14200006) beside a scale by age, an income waiting period with no income benefit, and a lump sum
      disability waiting period: the Studio, the PDF and the Presentation show the scale by age, never the run-together number, never the income waiting period; the lump sum disability's waiting period is shown with it;
   5. rule 49: the Astute report lists an ACTIVE Calloway Strata RA, an Ostrander Life policy and a Pellam preservation fund that are not in the Fact Find, and "Calloway Wealth" with no active policy: the RA, the policy and the fund are
      shown (Studio, PDF, Presentation) with one amber 'not in the Fact Find' check each; the Fact Find's Calloway Wealth endowment is not shown;
   6. the Save window after the Load starts IN the client's own folder; a file chosen in another client's folder (New Business \ Brook, Alan) is refused with the expected folder named, Choose again / Cancel; the first Save writes
      straight into Client Files \ A - Files \ Ashdown, Mary-Beth \ 1. Overview \ 2026. Every check but the guards fails on 3.10.30. */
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
const ASTUTE_NAME = 'Astute report - 01.11.26 - (M Ashdown).pdf', GROUP_NAME = 'Brennan Mills - Membership certificate - 01.10.26.pdf';
const ASTUTE = { reportDate: '01/11/2026', noActive: [], investments: [{ provider: 'Calloway', product: 'Strata Retirement Annuity', policyNo: 'CW-880', gross: 95000, monthly: 1200, page: 2 }], policies: [{ insurer: 'Ostrander Life', product: 'Ostrander Plan', policyNo: '7123456', premium: 410, life: 750000, page: 3 }], group: [{ provider: 'Pellam Preservation Fund', kind: 'preservation', policyNo: '4455', value: 120000, page: 4 }] };
const GROUP = { provider: 'Brennan Mills', statementDate: '01/10/2026', ipWaiting: '3 Months From disability', lsdWaiting: '6 months', life: { amount: 900000, endAge: 65 }, lsd: { amount: 450000, endAge: 65 }, ip: { amount: null },
  funeral: { amount: 30000, spouse: 30000, children: 14200006, childScale: [{ band: '14+', amount: 20000 }, { band: '6-13', amount: 10000 }, { band: '1-5', amount: 5000 }, { band: 'Stillborn', amount: 2500 }] } };
const FFX = JSON.parse(JSON.stringify(LV.FF));
FFX.l.inv = [{ d: { type: 'Endowment', prov: 'Calloway Wealth', val: 'R 40 000.00', prem: 'R 500.00', broker: '' } }];
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
const S0 = LV.build(OVn, FFX); S0.header.sname = 'Ashdown'; S0.header.fname = 'Mary-Beth';
const STATE = json(S0);
const TREE = {
  NB: { 'Brook, Alan': { '1. Overview': { '2026': {} }, '2. Fact Find': {} }, '1. ON HOLD': {}, '2. Awaiting compliance from client': {} },
  CF: { 'A - Files': { 'Ashdown, Mary-Beth': { '1. Overview': { '2026': {} }, '2. Fact Find': {},
    '5. Astute': { '2026': { [ASTUTE_NAME]: pdf(['ASTUTEDOC Astute CCP report 01/11/2026', 'Provider | Product | Policy | Value', 'Calloway | Strata Retirement Annuity | CW-880 | R 95 000.00', 'Ostrander Life | Ostrander Plan | 7123456 | R 410.00', 'Pellam Preservation Fund | 4455 | R 120 000.00', 'Calloway Wealth | Unable to match this client with any active policies/products']) } },
    '6. Policy Schedules': { [GROUP_NAME]: pdf(['GROUPDOC Brennan Mills membership certificate 01/10/2026', 'Funeral cover children: 14+ R 20 000 | 6-13 R 10 000 | 1-5 R 5 000 | Stillborn R 2 500']) } } } }
};
const READ = { ASTUTEDOC: ASTUTE, GROUPDOC: GROUP };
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
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Ashdown, Mary-Beth) - updated 12.12.26.json'), STATE); await p.waitForTimeout(400);
    const before = await p.evaluate(() => { OV.app.go('now:retire'); return document.querySelector('#main').innerText; });
    ok(!/Calloway Strata/.test(before), 'guard: before the Load the Calloway Strata RA is not on the Studio');
    const waitDone = () => p.waitForFunction(() => !document.querySelector('#nav .prog:not([hidden]).reading, #nav .prog:not([hidden]).searching, #nav .prog:not([hidden]).waiting, #nav .prog:not([hidden]).checking'), null, { timeout: 60000 });
    await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist', { timeout: 30000 });
    const listed = await p.evaluate(() => [...document.querySelectorAll('dialog.fdlg[open] .flist input[type=checkbox]')].map(c => ({ n: (c.closest('label') || c.parentNode).textContent.replace(/\s+/g, ' ').trim().slice(0, 90), on: c.checked })));
    ok([ASTUTE_NAME, GROUP_NAME].every(n => listed.some(x => x.n.indexOf(n.replace(/\.pdf$/, '')) >= 0 && x.on)), 'guard: the hyphenated client is found in Client Files; the Astute report and the certificate are listed and ticked: ' + JSON.stringify(listed));
    await p.click('dialog.fdlg [data-yes]');
    await p.waitForTimeout(800); await waitDone(); await p.waitForTimeout(1500); await waitDone(); await p.waitForTimeout(800); await waitDone();
    const st = await p.evaluate(() => { const s = OV.app.state, g = s.blocks.group.items.filter(x => !x.removed && x.kind === 'risk' && /Brennan/.test(x.provider || ''))[0];
      return { g: g ? { ch: g.funeral && g.funeral.children, sc: (g.funeral && g.funeral.childScale || []).length, ipw: g.ipWaiting, lw: g.lsd && g.lsd.waiting } : null,
        added: ['investments', 'policies', 'group'].map(k => s.blocks[k].items.filter(i => !i.removed && i.fromAstute).map(i => (i.provider || i.insurer) + '|' + i.fromAstute.date)).flat(), log: OV.app.lastLog().map(x => x.msg) }; });
    ok(st.g && st.g.ch == null && st.g.sc === 4 && st.g.ipw == null && st.g.lw === '6 months', '1-2 Load: the scale by age kept (4 bands), the run-together number and the income waiting period not kept, the lump sum disability waiting period kept: ' + JSON.stringify(st.g) + ' | ' + st.log.join(' || ').slice(0, 300));
    ok(st.added.length === 3 && ['Calloway|01/11/2026', 'Ostrander Life|01/11/2026', 'Pellam Preservation Fund|01/11/2026'].every(x => st.added.includes(x)), '5 Load: the three ACTIVE Astute items not in the Fact Find are added, from the report: ' + JSON.stringify(st.added));
    /* Studio */
    const S1 = await p.evaluate(() => { const t = id => { OV.app.go(id); return document.querySelector('#main').innerText; };
      return { r: t('now:retire'), i: t('investments'), pol: t('policies'), g: t('group'), probs: OV.check.run(OV.app.state).problems.filter(x => x.id === 'astute.notff').map(x => x.message + ' [' + x.severity + ']'),
        chk: [...document.querySelectorAll('#checks *')].map(e => e.textContent).some(t => /not in the Fact Find - add it there too/.test(t)) }; });
    ok(/Calloway/.test(S1.r) && /Strata/.test(S1.r) && /Pellam Preservation Fund/.test(S1.r), '5 Studio: the Calloway Strata RA and the Pellam fund are on Retirement funds');
    ok(/Ostrander Life/.test(S1.pol), '5 Studio: the Ostrander Life policy is on Current policies');
    ok(!/Calloway Wealth/.test(S1.i), 'guard 5 Studio: the Fact Find\'s Calloway Wealth endowment (no active policy) is not shown on Investments');
    ok(S1.probs.length === 3 && S1.probs.every(m => m === 'Astute 01/11/2026: not in the Fact Find - add it there too. [amber]'), '5 Studio: one amber check each: ' + JSON.stringify(S1.probs));
    ok(S1.chk, '5 Studio: the check is in the Checks panel');
    ok(/children by age: 14\+ R\s?20[ ,]000\.00; 6-13 R\s?10[ ,]000\.00; 1-5 R\s?5[ ,]000\.00; Stillborn R\s?2[ ,]500\.00/.test(S1.g) && !/14[ ,]?200[ ,]?006/.test(S1.g), '1 Studio: the children\'s funeral scale by age, never the run-together number: ' + S1.g.replace(/\s+/g, ' ').slice(0, 400));
    ok(!/3 Months From disability/.test(S1.g) && /waiting period 6 months/.test(S1.g), '2 Studio: no income waiting period; the lump sum disability\'s waiting period with it');
    /* PDF and Presentation */
    const P = await pdfText(p);
    ok(/Strata/.test(P) && /Ostrander Life/.test(P) && /Pellam/.test(P) && !/Calloway Wealth/.test(P), '5 PDF: the three Astute items printed; Calloway Wealth not: ' + [/Strata/.test(P), /Ostrander Life/.test(P), /Pellam/.test(P), /Calloway Wealth/.test(P), (P.match(/.{0,40}Pellam.{0,60}/) || [''])[0]].join());
    ok(/children by age: 14\+/.test(P) && !/14[ ,]?200[ ,]?006/.test(P) && !/3 Months From disability/.test(P), '1-2 PDF: the scale by age; no run-together number; no income waiting period');
    ok(!/not in the Fact Find/.test(P), 'guard 5 PDF: no check text');
    const R = await p.evaluate(async () => { OV.present.open(); const out = {}; for (const id of ['retire', 'policies', 'group', 'investments']) { try { OV.present.go(id); await new Promise(z => setTimeout(z, 300)); const sl = document.querySelector('#pSlide') || document.querySelector('#pres'); out[id] = sl ? sl.innerText : ''; } catch (e) { out[id] = 'ERR ' + e.message; } } OV.present.close(); return out; });
    ok(/Strata/.test(R.retire) && /Pellam/.test(R.retire) && /Ostrander/.test(R.policies) && !/Calloway Wealth/.test(R.investments + R.retire), '5 Presentation: the Astute items shown, Calloway Wealth not: ' + R.retire.replace(/\s+/g, ' ').slice(0, 200));
    ok(/children by age: 14\+/.test(R.group) && !/14[ ,]?200[ ,]?006/.test(R.group) && !/3 Months From disability/.test(R.group), '1-2 Presentation: the scale by age: ' + R.group.replace(/\s+/g, ' ').slice(0, 300));
    /* 6. the Save window */
    const W = await p.evaluate(async () => {
      const root = await navigator.storage.getDirectory(), dir = async parts => { let d = root; for (const n of parts) d = await d.getDirectoryHandle(n); return d; };
      const other = await dir(['NB', 'Brook, Alan', '1. Overview', '2026']), own = await dir(['CF', 'A - Files', 'Ashdown, Mary-Beth', '1. Overview', '2026']);
      const opts = [], seen = []; let n = 0;
      window.showSaveFilePicker = async o => { opts.push({ start: o.startIn ? o.startIn.name : null, id: o.id || null }); n++; return (n === 1 ? other : own).getFileHandle('WR Overview - (Ashdown, Mary-Beth) - test.json', { create: true }); };
      const mo = new MutationObserver(() => document.querySelectorAll('dialog.fdlg[open]').forEach(d => { if (d.__seen) return; d.__seen = true; seen.push(d.innerText.replace(/\s+/g, ' ')); setTimeout(() => d.querySelector(window.__cancel ? '[data-no]' : '[data-yes]').click(), 50); }));
      mo.observe(document.body, { childList: true, subtree: true });
      const info = { kind: 'overview', sname: 'Ashdown', fname: 'Mary-Beth', year: 2026, kinds: [2026] };
      const h = await FF.foldersUI.pickSave({ suggestedName: 'x.json' }, info);
      const stayed = []; for await (const [k] of other.entries()) stayed.push(k);
      n = 0; window.__cancel = true; let ab = '';
      try { await FF.foldersUI.pickSave({ suggestedName: 'x.json' }, info); } catch (e) { ab = e.name; }
      mo.disconnect(); window.__cancel = false;
      return { opts, seen, got: (await root.resolve(h)).join(' \\ '), stayed, ab };
    });
    ok(W.opts[0] && W.opts[0].start && !W.opts[0].id && /^(2026|Ashdown, Mary-Beth)$/.test(W.opts[0].start), '6b the Save window starts IN the client\'s own folder found by the Load (startIn ' + JSON.stringify(W.opts[0]) + '), never Chrome\'s last folder');
    ok(W.seen.length >= 1 && /That is Brook, Alan.s folder - not saved/.test(W.seen[0]) && /Expected folder: A - Files \\ Ashdown, Mary-Beth/.test(W.seen[0]) && /Choose again/.test(W.seen[0]) && /Cancel/.test(W.seen[0]), '6c a file chosen in another client\'s folder is refused, the expected folder named: ' + JSON.stringify(W.seen[0] || ''));
    ok(W.got === 'CF \\ A - Files \\ Ashdown, Mary-Beth \\ 1. Overview \\ 2026 \\ WR Overview - (Ashdown, Mary-Beth) - test.json' && W.stayed.length === 0, '6c Choose again: saved in the client\'s own folder; nothing left in the other client\'s folder: ' + W.got + ' | left: ' + JSON.stringify(W.stayed));
    ok(W.ab === 'AbortError', '6c Cancel: not saved (' + W.ab + ')');
    await p.evaluate(async () => { const root = await navigator.storage.getDirectory(); const d = await (await (await (await (await root.getDirectoryHandle('CF')).getDirectoryHandle('A - Files')).getDirectoryHandle('Ashdown, Mary-Beth')).getDirectoryHandle('1. Overview')).getDirectoryHandle('2026'); await d.removeEntry('WR Overview - (Ashdown, Mary-Beth) - test.json'); window.showSaveFilePicker = async () => { window.__pickerUsed = true; const e = new Error('cancelled'); e.name = 'AbortError'; throw e; }; });
    await p.click('#btnSave');
    let saved = []; for (let i = 0; i < 80; i++) { await p.waitForTimeout(500); saved = await p.evaluate(async () => { const root = await navigator.storage.getDirectory(); let d = root; for (const n of ['CF', 'A - Files', 'Ashdown, Mary-Beth', '1. Overview', '2026']) d = await d.getDirectoryHandle(n); const o = []; for await (const [k] of d.entries()) o.push(k); return o; }); if (saved.some(x => /\.json$/.test(x))) break; }
    const used = await p.evaluate(() => ({ picker: !!window.__pickerUsed, toast: (document.querySelector('#toast') || {}).textContent || '' }));
    ok(saved.some(x => /^WR Overview - \(Ashdown, Mary-Beth\).*\.json$/.test(x)) && !used.picker, 'guard 6a the first Save writes straight into Client Files \\ A - Files \\ Ashdown, Mary-Beth \\ 1. Overview \\ 2026 (no Save window): ' + JSON.stringify(saved) + ' | ' + used.toast);
    ok(errs.length === 0, 'no page error: ' + errs.join(' | ').slice(0, 300));
  } catch (e) { ok(false, 'the script ran: ' + (e && e.stack || e)); }
  await b.close(); srv.close();
  console.log(bad ? bad + ' check(s) FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
