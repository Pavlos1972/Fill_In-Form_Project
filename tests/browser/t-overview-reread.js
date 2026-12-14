const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
/* Studio 3.9.2 (the Fix Skills chat's STOP, a real fault on Paul's laptop with 3.9.1): an overview saved by an OLDER Studio (its documents[] entries carry no reader version; the policy has no terms and no rates; the servicing
   quotes have empty terms and no printedTerms) must be RE-READ by Load from client folder, so that nothing the current reader reads is missing. INVENTED client Lena Voss; her schedule prints Exclusions 1 to 5. Fails on 3.9.1. */
const P = LV.POLICY, CP = LV.CP, QD = 'Comparative Quotes', QL = LV.quoteLines();
const SCHED = 'BR Cover Summary - ' + P + ' - 21.10.26 - (L Voss).pdf';
const GRID = () => ({ status: 'printed', termsPage: 6, exclusionsPage: 6, cells: [
  { need: 'needs', column: 'permanent', loading: null, exclusions: ['1*', '2*'] }, { need: 'needs', column: 'death', loading: null, exclusions: ['3*'] }, { need: 'dread', column: 'permanent', loading: null, exclusions: ['4*', '5*'] }],
  exclusions: [1, 2, 3, 4, 5].map(i => ({ no: i + '*', type: 'Medical', what: 'Invented condition number ' + i + ' and anything that follows from it.', page: 6 })) });
const SVF = { svsf: 'BR Serv Shortfall - ' + CP.shortfall + ' - R2900.00 - 20.11.26 - (L Voss).pdf', svred: 'BR Serv Reduced - ' + CP.reduced + ' - R2100.00 - 20.11.26 - (L Voss).pdf', svinc: 'BR Serv Increase - ' + CP.increase + ' - R2600.00 - 20.11.26 - (L Voss).pdf' };
/* the overview as an OLDER Studio saved it: everything read (lines checked), but no terms, no termsCheck, no rates, no printedTerms, and documents[] with no reader version */
const st0 = (() => {
  const s = LV.build(OVn), pol = s.blocks.policies.items[0];
  delete pol.terms; delete pol.termsCheck; delete pol.rates; pol.src = Object.assign({}, pol.src || {}, { kind: 'schedule', file: SCHED, docDate: '21/10/2026' });
  OVn.calc.allQuotes(s).forEach(q => { q.terms = { loadings: [], exclusions: [] }; delete q.printedTerms; delete q.rates; (q.lines || []).forEach(l => { l.st = 'verify'; l.by = 'page'; }); });
  s.documents = [{ id: 'd1', file: SCHED, block: 'policies', how: 'read', at: '2026-12-03T09:51:00.000Z' }].concat(Object.keys(SVF).map((k, i) => ({ id: 'd' + (i + 2), file: SVF[k], block: k === 'svsf' ? 'svShortfall' : k === 'svred' ? 'svReduced' : 'svIncrease', how: 'read', at: '2026-12-03T09:51:00.000Z' })));
  return s;
})();
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(st0));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.txt': 'text/plain' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const esc = t => String(t).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
function pdf(lines) {
  let body = '%PDF-1.4\n'; const offs = [], add = s => { offs.push(body.length); body += offs.length + ' 0 obj\n' + s + '\nendobj\n'; };
  add('<< /Type /Catalog /Pages 2 0 R >>'); add('<< /Type /Pages /Kids [4 0 R] /Count 1 >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const c = 'BT /F1 10 Tf 14 TL 40 800 Td ' + lines.map(l => '(' + esc(l) + ') Tj T*').join(' ') + ' ET';
  add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents 5 0 R >>'); add('<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream');
  const x = body.length; body += 'xref\n0 ' + (offs.length + 1) + '\n0000000000 65535 f \n' + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (offs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + x + '\n%%EOF'; return body;
}
const one = t => pdf(['READ:' + t]);
const TREE = {
  NB: { 'Voss, Lena': { '2. Fact Find': {},
      ['BR Personal Covers - ' + P]: { 'Policy Schedules': { '2026': { [SCHED]: one('sched') } }, [QD]: { '2026 - Review': { [SVF.svsf]: one('svsf'), [SVF.svred]: one('svred'), [SVF.svinc]: one('svinc') } } } },
    '1. ON HOLD': {}, '2. Awaiting compliance from client': {} },
  CF: { 'V - Files': {} }
};
const q = (number, premium) => ({ insurer: 'BrightRock', number: number, date: '20/11/2026', premium: premium, servicing: true, rates: 'Non-smoker rates', lines: QL, uwTerms: GRID() });
const READS = { sched: { insurer: 'BrightRock', product: 'Personal Cover', policyNo: P, scheduleDate: '21/10/2026', premium: 2300, aci: 10, rates: 'Non-smoker rates', lines: QL, uwTerms: GRID() },
  svsf: q(CP.shortfall, 2900), svred: q(CP.reduced, 2100), svinc: q(CP.increase, 2600) };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const init = reads => {
    window.__api = []; window.__reads = reads;
    window.showDirectoryPicker = async o => { const h = window.__rootsById && window.__rootsById[o.id]; if (!h) { const e = new Error('cancelled'); e.name = 'AbortError'; throw e; } return h; };
    const real = window.fetch.bind(window);
    window.fetch = (url, opt) => {
      if (String(url).indexOf('api.anthropic.com') < 0) return real(url, opt);
      const body = JSON.parse(opt.body), c0 = body.messages[0].content[0]; let txt = '';
      if (c0.source && c0.source.data) txt = atob(c0.source.data); else if (c0.text) txt = c0.text;
      window.__api.push(txt);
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
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 }); await ctx.addInitScript(init, READS);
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
  await rp.click('dialog.fdlg [data-done]'); await rp.waitForTimeout(300);

  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); await wireOn(p); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
  await p.evaluate(() => FF.lookup.saveSettings({ apiKey: 'sk-test-key', model: 'claude-test' }));
  const waitDone = pg => pg.waitForFunction(() => !document.querySelector('#nav .prog:not([hidden]).reading, #nav .prog:not([hidden]).searching, #nav .prog:not([hidden]).waiting, #nav .prog:not([hidden]).checking'), null, { timeout: 90000 });
  try {
    await p.evaluate(j => { const st = OV.store.fromJSON(j); OV.check.settleAll(st); OV.app.setState(st); window.__api = []; }, STATE);
    await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist');
    const listed = await p.evaluate(() => [...document.querySelectorAll('dialog.fdlg[open] .flist label')].map(l => (l.querySelector('input').checked ? '[x] ' : '[ ] ') + l.textContent.replace(/\s+/g, ' ').slice(0, 160)));
    console.log(listed.join('\n'));
    ok(listed.filter(x => /^\[x\]/.test(x) && (x.indexOf(SCHED) >= 0 || /BR Serv /.test(x))).length === 4, 'the schedule and the three servicing quotes read by an older Studio are ticked to be read again');
    await p.click('dialog.fdlg[open] [data-yes]'); await p.waitForTimeout(800); await waitDone(p); await p.waitForTimeout(1500);
    const api = await p.evaluate(() => window.__api.map(t => (/READ:(\w+)/.exec(t) || [0, 'other'])[1]));
    ok(['sched', 'svsf', 'svred', 'svinc'].every(k => api.indexOf(k) >= 0), 'Load reads them again (a document read by an older reader that lacks what the current one reads): ' + api.join(','));
    const A = await p.evaluate(cp => { const s = OV.app.state, pol = OV.calc.active(s.blocks.policies.items)[0], T = OV.calc.policyTerms(pol), Q = n => OV.calc.allQuotes(s).filter(x => x.number === n)[0];
      return { n: T.exclusions.length, rates: pol.rates, tc: pol.termsCheck && pol.termsCheck.status, pt: [cp.shortfall, cp.reduced, cp.increase].map(n => { const x = Q(n); return x && x.printedTerms ? x.printedTerms.status : 'none'; }),
        match: [cp.shortfall, cp.reduced, cp.increase].map(n => { const m = OV.calc.termsMatch(s, Q(n)); return m ? (m.all ? 'all' : 'missing:' + m.missing.join('/')) : 'no'; }),
        readers: s.documents.filter(d => /^20/.test(d.at) && d.at > '2026-12-04').map(d => d.reader), log: OV.app.lastLog().map(x => x.msg || x).join(' | ') }; }, CP);
    ok(A.n === 5 && A.tc === 'printed' && /Non-smoker/.test(A.rates || ''), 'the policy now holds its five exclusions and its rates: ' + JSON.stringify([A.n, A.tc, A.rates]));
    ok(A.pt.every(x => x === 'printed') && A.match.every(x => x === 'all'), 'each servicing quote\'s own terms are read and compared with the policy: ' + JSON.stringify([A.pt, A.match]));
    ok(A.readers.length >= 4 && A.readers.every(r => /^3\.(9\.[23]|10\.(?:7|10|11|12|13|14|15|16|17|18|24|30|31|32|33|34|35|36|37|38|39))$/.test(r)), 'every document read now keeps the reader version that read it: ' + JSON.stringify(A.readers));
    ok(/Re-read with 3\.(9\.[23]|10\.(?:7|10|11|12|13|14|15|16|17|18|24|30|31|32|33|34|35|36|37|38|39)): 4 documents/.test(A.log), 'the load says how many documents were re-read: ' + A.log.slice(0, 300));
    /* Studio 3.10.7 (Paul 10:41, standing rule): a SECOND Load reads everything again (no "already read" skip); Paul's ticked row and typed value are kept, a different fresh figure is an amber check with both */
    await p.evaluate(() => { const s = OV.app.state, i = s.blocks.policies.items.indexOf(OV.calc.active(s.blocks.policies.items)[0]);
      OV.store.setPath(s, 'blocks.policies.items.' + i + '.lines.0.life.lump', '950000', 'money'); OV.store.setPath(s, 'blocks.policies.items.' + i + '.premium', '2345', 'money'); OV.check.settleAll(s); OV.app.redraw(); window.__api = []; window.__prem = OV.calc.active(s.blocks.policies.items)[0].premium; });
    await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist');
    await p.click('dialog.fdlg[open] [data-yes]'); await p.waitForTimeout(800); await waitDone(p); await p.waitForTimeout(1500);
    const api2 = await p.evaluate(() => window.__api.map(t => (/READ:(\w+)/.exec(t) || [0, 'other'])[1]));
    ok(['sched', 'svsf', 'svred', 'svinc'].every(k => api2.indexOf(k) >= 0), 'Studio 3.10.7: a second Load reads every document again with the current reader: ' + api2.join(','));
    const K = await p.evaluate(() => { const s = OV.app.state, pol = OV.calc.active(s.blocks.policies.items)[0], l = pol.lines[0]; return { lump: l.life.lump, st: l.st, by: l.by, prem: pol.premium, typed: window.__prem, kd: l.keptDiff, pkd: pol.keptDiff, checks: OV.check.run(s).problems.filter(x => x.id === 'reread.diff').map(x => x.message) }; });
    ok(K.lump === 950000 && K.st === 'confirmed' && K.by === 'person' && K.prem === K.typed && K.typed >= 2345, 'Paul\'s ticked row and typed values are kept: ' + JSON.stringify([K.lump, K.st, K.by, K.prem, K.typed]));
    ok(K.kd && K.kd['life.lump'] && K.kd['life.lump'].doc === 900000 && K.checks.some(m => /you ticked or typed R950,000\.00; the document read again gives R900,000\.00/.test(m)), 'the fresh figure that differs is an amber check with both: ' + JSON.stringify(K.checks));
    await p.click('#btnPresent'); await p.waitForTimeout(500); await p.evaluate(() => OV.present.go('policies', undefined, 0)); await p.waitForTimeout(400);
    ok(/^Loadings & exclusions \(5\)$/.test(await p.evaluate(() => { const b = document.querySelector('#pSlide .hcard .termsbtn'); return b ? b.innerText.trim() : ''; })), 'the policy card shows Loadings & exclusions (5)');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    /* (b): a policy whose terms were never read: amber "Terms not read yet - Re-read", never an empty list, never green Standard rates */
    await p.evaluate(j => { const st = OV.store.fromJSON(j); OV.app.setState(st); OV.app.go('policies'); OV.app.openAll(); }, STATE); await p.waitForTimeout(400);
    const B = await p.evaluate(() => { const t = document.querySelector('.under.terms'); return t ? { txt: t.innerText.replace(/\s+/g, ' '), amber: !!t.querySelector('.amberline'), btn: !!t.querySelector('[data-act="reread"]'), std: !!t.querySelector('.stdrates') } : null; });
    ok(B && /Terms not read yet/.test(B.txt) && B.amber && B.btn && !B.std, 'never read: amber "Terms not read yet - Re-read", no Standard rates: ' + JSON.stringify(B));
    /* (c): Re-read all documents under More */
    ok(await p.evaluate(() => !!document.querySelector('#btnReread')), 'More has "Re-read all documents"');
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'script error: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
