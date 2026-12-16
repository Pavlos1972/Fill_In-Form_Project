/* Client Overview Studio 3.10.54 (rule 50, Paul 16/12 16:38): QUOTES IN DATE ORDER where Paul sees them (invented client Sam Sample, every number and figure invented). One policy's reduced quotes stored 01/12, 11/12, 20/11
   are shown 20/11, 01/12, 11/12 on the Studio (top to bottom), in the PDF and in the Presentation's quote tabs (left to right); a second policy group and the New policy quotes section the same (the same date: the lower number
   first; undated last). Every check fails on 3.10.53. */

const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3];
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const { store, check } = OVn;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const P1 = '701234567', P2 = '702345678';
function sam() {
  const s = store.blank(); s.header.overviewDate = '15/12/2026'; s.header.meetingDate = '15/11/2026'; s.header.name = 'Sam Sample';
  const pol = no => store.addItem(s, 'policies', { id: 'pol-' + no, insurer: 'BrightRock', product: 'Life Cover', policyNo: no, lines: [], src: { kind: 'schedule', file: 'BR Policy Schedule - ' + no + '.pdf' } });
  const a = pol(P1), b = pol(P2);
  const mk = (kind, p, no, prem, date) => { const q = store.addQuote(s, kind); Object.assign(q, { insurer: 'BrightRock', number: no, premium: prem, date, onPolicy: { id: p.id, insurer: 'BrightRock', number: p.policyNo } }); return q; };
  /* policy 1: a signed reduced quote 20/11, a reduced quote 01/12 and a further one 11/12, STORED as 01/12, 11/12, 20/11 */
  const q2 = mk('svreduced', a, '311000002', 2380, '01/12/2026'), q3 = mk('svreduced', a, '311000003', 2360, '11/12/2026'), q1 = mk('svreduced', a, '311000001', 2400, '20/11/2026');
  q1.status = 'accepted'; q1.statusBy = 'signed';
  /* policy 2: stored newest first; two on the same date (the higher number stored first); an increase quote on 26/11 in another block */
  const r3 = mk('svreduced', b, '322000009', 1890, '09/12/2026'), r2b = mk('svreduced', b, '322000005', 1910, '03/12/2026'), r2a = mk('svreduced', b, '322000004', 1920, '03/12/2026');
  const r1 = mk('svincrease', b, '322000001', 2100, '26/11/2026');
  /* new policy quotes: one undated stored first, then 10/12, then 02/12 (two blocks) */
  const nu = store.addQuote(s, 'reduced'); Object.assign(nu, { insurer: 'BrightRock', number: '333000099', premium: 900, date: '' });
  const n2 = store.addQuote(s, 'reduced'); Object.assign(n2, { insurer: 'BrightRock', number: '333000002', premium: 950, date: '10/12/2026' });
  const n1 = store.addQuote(s, 'comparative'); Object.assign(n1, { insurer: 'Other Life', number: '333000001', premium: 990, date: '02/12/2026' });
  return { s, a, b, q1, q2, q3, r1, r2a, r2b, r3, nu, n1, n2 };
}
const json = s => (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s));
const inOrder = (txt, list) => { const at = list.map(n => txt.indexOf(n)); return at.every(a => a >= 0) && at.every((a, i) => !i || a > at[i - 1]); };
srv.listen(0, async () => {
  const addr = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(); const errs = [];
  try {
    const x = sam(); check.settleAll(x.s);
    const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Sample, Sam) - updated 15.12.26.json'), json(x.s)); await p.waitForTimeout(400);
    const pageText = async id => { await p.evaluate(g => { OV.app.go(g); }, id); await p.waitForTimeout(300); return p.evaluate(() => document.querySelector('#main').innerText); };
    const sv = await pageText('review:servicing');
    ok(inOrder(sv, ['311000001', '311000002', '311000003']), 'Studio: policy 1 shows 20/11, 01/12, 11/12 top to bottom');
    ok(inOrder(sv, ['322000001', '322000004', '322000005', '322000009']), 'Studio: policy 2 in date order across its quotes, the same date by the lower number');
    const nb = await pageText('review:new');
    ok(inOrder(nb, ['333000001', '333000002', '333000099']), 'Studio: New policy quotes 02/12, 10/12, then the undated one');
    const pdf = await p.evaluate(() => OV.app.makePdf().output()).then(v => v.replace(/\\([()])/g, '$1'));
    ok(inOrder(pdf, ['311000001', '311000002', '311000003']) && inOrder(pdf, ['322000001', '322000004', '322000005', '322000009']), 'PDF: both policy groups in date order');
    ok(inOrder(pdf, ['333000001', '333000002', '333000099']), 'PDF: New policy quotes in date order, undated last');
    await p.evaluate(async () => { OV.present.open(); OV.present.go('svReduced'); await new Promise(z => setTimeout(z, 600)); });
    const tabs = await p.evaluate(() => [...document.querySelectorAll('#pSlide [data-svtab]')].map(e => ({ t: e.textContent.trim(), x: e.getBoundingClientRect().left })));
    const t1 = tabs.map(t => t.t).join(' | ');
    ok(inOrder(t1, ['311000001', '311000002', '311000003']) && tabs.every((t, i) => !i || t.x > tabs[i - 1].x), 'Presentation: policy 1 tabs 20/11, 01/12, 11/12 left to right: ' + t1);
    await p.evaluate(async () => { OV.present.go('reduced'); await new Promise(z => setTimeout(z, 500)); });
    const head1 = await p.evaluate(() => ((document.querySelector('#pSlide .hcard') || {}).innerText || '').replace(/\s+/g, ' '));
    ok(((/CP (\d+)/.exec(head1) || [])[1]) === '333000002', 'Presentation: the first reduced quote is the dated one (10/12), the undated last: ' + head1.slice(0, 80));
    await ctx.close();
    ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + (e && e.stack || e)); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED: ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
