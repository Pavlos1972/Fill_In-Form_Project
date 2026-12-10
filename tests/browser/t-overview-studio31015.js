/* Client Overview Studio 3.10.15 (Paul's GO 10/12 19:11; the Fix Skills chat's full audit of a real Load) on the real page. INVENTED only: "Client T", policy 700000001, invented banks, towns and figures.
   An overview saved by 3.10.13 (its schedule read by reader 3.10.13, so Load reads it once more; the death need holds an older overview's R0, the car the older overview's R8,000) is loaded twice:
   (A) the reader's answer can never be read (not JSON, also on the one retry): the bar is AMBER, names the file, says "Saved figures kept", and every saved figure is kept; then a good answer with prose and braces after the
   JSON is read. (B) the death need shows income portion N/A, no red "needed"; (C) Total income protected R7,000.00 (both debts' Pay-out option is Lump-sum: not added); (D) the car the Fact Find no longer lists: instalment N/A and an amber
   check; (E) the Fact Find's name of the house in the Checks panel only; the spouse note. Studio, PDF and Presentation. Fails on ba47cc3 (3.10.14). */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const SCHED = 'BR Cover Summary - 700000001 - 21.10.26 - (C T).pdf', OVF = 'WR Overview - 01.06.25 - (T, Client).xlsx';
const FFJ = { app: 'wr-fact-find', schema: '6.6', f: { fname: { v: 'Client' }, sname: { v: 'T' }, net: { v: 'R 40 000.00' }, ip_age: { v: '65' }, has_risk: { v: 'Yes' } },
  l: { risk: [{ d: { prov: 'BrightRock', spend: 'R 2 100.00', broker: 'Paul K', pno: '700000001' } }],
    kids: [{ d: { name: 'Kid', sname: 'One', cost: 'R 4 000.00' } }, { d: { name: 'Kid', sname: 'Two', cost: 'R 3 000.00' } }],
    debts: [{ d: { type: 'Home loan', prov: 'Bank B', desc: 'House - Town B (Primary)', bal: 'R 1 100 000.00', sinst: 'R 9 000.00', payer: 'Spouse', term: '' } },
            { d: { type: 'Vehicle finance', prov: 'Bank Y', desc: 'Car - Model Y', bal: 'R 450 000.00', inst: 'R 8 800.00', term: '' } }] } };
const READ = () => ({ insurer: 'BrightRock', product: 'Life Plan', policyNo: '700000001', scheduleDate: '21/10/2026', premium: 2100, premIncl: 2100, premExcl: 2080, policyFee: 20, aci: 10, abi: 3, rates: 'Non-smoker rates',
  lines: [{ type: 'child', name: 'Kid', sname: 'One', life: { lump: 500000, monthly: 4000 } }, { type: 'child', name: 'Kid', sname: 'Two', life: { lump: 400000, monthly: 3000 } },
    { type: 'debt', debt: 'House - Town A', bank: 'Bank A', life: { lump: 1100000 }, payout: 'Lump-sum' }, { type: 'debt', debt: 'Car - Model X', bank: 'Bank X', life: { lump: 300000 }, payout: 'Lump-sum' },
    { type: 'death', life: { lump: 600000 } }],
  printedTotals: { life: { lump: 2900000, monthly: 7000 } } });
/* the overview as 3.10.13 saved it */
const st0 = (() => {
  const s = OVn.store.blank(); OVn.store.fillFromFactFind(s, JSON.stringify(FFJ), 'Fact Find (Audio to Text) - 01.12.26 - (Client T).json');
  const it = OVn.calc.active(s.blocks.policies.items).filter(x => /bright/i.test(x.insurer))[0];
  OVn.docs.applyPolicy(s, it, READ(), SCHED); OVn.check.settleAll(s);
  const de = it.lines.filter(l => l.type === 'death')[0]; de.life.monthly = 0; de.oldsrc = { 'life.monthly': { file: OVF, date: '01/06/2025' } };
  const car = it.lines.filter(l => l.debt === 'Car - Model X')[0]; car.life.monthly = 8000; car.oldsrc = { 'life.monthly': { file: OVF, date: '01/06/2025' } };
  s.documents = [{ id: 'd1', file: SCHED, block: 'policies', how: 'read', at: '2026-12-09T09:51:00.000Z', reader: '3.10.13' }];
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
const TREE = { NB: { 'T, Client': { '2. Fact Find': {}, 'BR Personal Covers - 700000001': { 'Policy Schedules': { '2026': { [SCHED]: one('sched') } } } }, '1. ON HOLD': {}, '2. Awaiting compliance from client': {} }, CF: { 'T - Files': {} } };
const READS = { sched: READ() };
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
      window.__calls = (window.__calls || 0) + 1; const mode = window.__mode || 'good', j = JSON.stringify(reply);
      const text = mode === 'bad' ? 'Here are the figures I could read: {"insurer": BrightRock, "policyNo": 700000001} and {more}' : j + '\n\nNote: the {exclusions} are on page 4 }';
      return Promise.resolve({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: text }], stop_reason: 'end_turn', usage: { input_tokens: 5, output_tokens: 5 } }) });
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
  const figs = () => p.evaluate(() => { const it = OV.calc.active(OV.app.state.blocks.policies.items).filter(x => x.policyNo === '700000001')[0]; return JSON.stringify({ prem: it.premium, aci: it.aci, abi: it.abi, lines: it.lines.filter(l => !l.removed).map(l => [l.type, l.debt || l.name || '', l.life && l.life.lump, l.lsd && l.lsd.lump]) }); });
  const load = async () => { await p.click('#btnReadFolder'); await p.waitForSelector('dialog.fdlg[open] .flist'); await p.click('dialog.fdlg[open] [data-yes]'); await p.waitForTimeout(800); await waitDone(p); await p.waitForTimeout(1500); };
  try {
    await p.evaluate(j => { const st = OV.store.fromJSON(j); OV.check.settleAll(st); OV.app.setState(st); window.__api = []; }, STATE);
    const saved = await figs();
    /* (A) an answer that can never be read */
    await p.evaluate(() => { window.__mode = 'bad'; window.__calls = 0; });
    await load();
    const A = await p.evaluate(() => { const el = [...document.querySelectorAll('#nav .prog')].filter(e => /700000001|Saved figures kept|Could not read/.test(e.textContent))[0]; return { calls: window.__calls, cls: el ? el.className : '', text: el ? el.textContent : '', hidden: el ? el.hidden : null, bg: el ? getComputedStyle(el.querySelector('i')).backgroundColor : '', log: OV.app.lastLog().map(x => x.msg || x).join(' | ') }; });
    ok(A.calls === 2, '(A) the answer that cannot be read is asked again ONCE (2 calls): ' + A.calls);
    ok(/\bkept\b/.test(A.cls) && !/\berror\b/.test(A.cls) && A.hidden === false, '(A) the bar is amber (kept), not red: ' + A.cls);
    ok(A.text.indexOf(SCHED) >= 0 && /not JSON/.test(A.text) && /Saved figures kept/.test(A.text), '(A) it names the file, the reason and "Saved figures kept": ' + A.text);
    ok(/rgb\(224, 168, 0\)/.test(A.bg), '(A) drawn amber: ' + A.bg);
    ok(await figs() === saved, '(A) every saved figure is kept: ' + (await figs()));
    ok(/The saved figures are kept/.test(A.log), '(A) the Load summary says the saved figures are kept');
    /* a good answer, with prose and braces after the JSON */
    await p.evaluate(() => { window.__mode = 'good'; window.__calls = 0; });
    await load();
    ok(await p.evaluate(() => window.__calls === 1 && !document.querySelector('#nav .prog.error:not([hidden]), #nav .prog.kept:not([hidden])')), '(A) the JSON followed by prose with braces is read at the first try; no red or amber bar');
    await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(true); }); await p.waitForTimeout(500);
    const S = await p.evaluate(() => { const t = document.querySelector('#main table.ovt.pols'); const rows = [...t.querySelectorAll('tr')].map(r => r.innerText.replace(/\s+/g, ' ')); return { rows, needRed: !!t.querySelector('small.need'), html: t.innerText }; });
    const S2 = S.rows.map(r => r.replace(/^\u2713\s*/, '')), death = S2.filter(r => /^Death-related needs/.test(r))[0] || '', inc = S2.filter(r => /^Total income protected/.test(r))[0] || '', car = S.rows.filter(r => /Car - Model X/.test(r))[0] || '', house = S.rows.filter(r => /House - Town A/.test(r))[0] || '';
    ok(/R600,000\.00 N\/A Income portion p\.m\./.test(death) && !/R0\.00/.test(death) && !S.needRed, '(B) Studio: the death need is R600,000.00 with income portion N/A, never R0.00, no red "needed": ' + death);
    ok(/^Total income protected R7,000\.00/.test(inc), '(C) Studio: Total income protected R7,000.00 (the schedule\'s printed monthly total): ' + inc);
    ok(/R300,000\.00 N\/A/.test(car) && !/R8,000/.test(car), '(D) Studio: the car the Fact Find no longer lists: instalment N/A, never R8,000: ' + car);
    ok(/House - Town A/.test(house) && !S2.some(r => /^(Debt|Child|Death|Household)/.test(r) && /Town B/.test(r)), '(E) Studio: the schedule\'s name stays on its line; the Fact Find\'s name is on no need line (rule 35)');
    ok(/N\/A/.test(house) && /spouse/i.test(house), '(E) the house paid by the spouse: N/A and the red note: ' + house);
    await p.evaluate(() => { const d = document.querySelector('#checks details.chkall'); if (d) d.open = true; const a = document.querySelector('#checks details.allchecks'); if (a) a.open = true; });
    const chk = await p.evaluate(() => [...document.querySelectorAll('#checks .chkline > button')].map(x => x.textContent.replace(/\s+/g, ' ')));
    ok(chk.filter(x => /Car - Model X \(R300,000\.00\); the Fact Find no longer lists it - check whether the cover must change/.test(x)).length === 1, '(D) Checks: one amber line for the car: ' + chk.filter(x => /Car/.test(x)).join(' | '));
    ok(chk.filter(x => /Fact Find: House - Town B \(Primary\)/.test(x)).length === 1, '(E) Checks: the Fact Find\'s name of the house, once');
    ok(!chk.some(x => /schedule prints R7,000/.test(x)), '(C) Checks: no "the schedule prints R7,000" line (the total is the printed one)');
    ok(!chk.some(x => /you ticked or typed|read again gives/.test(x)), '(F) Checks: an unchanged re-read adds no "read again" line');
    const PDF = (await p.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    ok(/Total income protected/.test(PDF) && /R7,000\.00/.test(PDF) && !/R15,000\.00/.test(PDF) && !/R8,000\.00/.test(PDF) && !/needed/.test(PDF), '(B, C, D) PDF: R7,000.00, never R15,000.00 or R8,000.00, no "needed"');
    await p.evaluate(async () => { OV.present.open(); OV.present.go('policies', undefined, 0); await new Promise(r => setTimeout(r, 500)); });
    const pres = await p.evaluate(() => (document.querySelector('#pSlide') || document.body).innerText);
    ok(/R7,000\.00/.test(pres) && !/R15,000\.00/.test(pres) && !/R8,000\.00/.test(pres) && !/needed/.test(pres), '(B, C, D) Presentation: R7,000.00, never R15,000.00 or R8,000.00, no "needed"');
    await p.evaluate(() => OV.present.close());
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'script error: ' + (e && e.stack || e)); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
