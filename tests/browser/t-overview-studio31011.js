/* Client Overview Studio 3.10.11 (Paul's GO 10/12 09:34) on the real page over the INVENTED client Lena Voss and an invented single-life Liberty schedule with a NEWER invented Astute report (all figures invented):
   (1) View opens the newer Astute report ("View Astute report"); (2) the benefit names under the amounts on the Studio, in the PDF and in the Presentation; (3) the ACI words from the older schedule, never Not on document;
   (4) a year chip on every Presentation front card. Fails on 3.10.10. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const G = s => String(s).replace(/[0-9]/g, d => 'ðñòóôõö÷øù'[+d]);
const SINGLE = [
  'Liberty | Lifestyle Protector | Policy Schedule', 'Policy Number: | ' + G('913579246'), 'Commencement Date | ' + G('01/05/2018'), 'Total Monthly Premium | R ' + G('1 987.65'), 'Smoker Status | Non-Smoker',
  'Automatic Premium Increase (ACI) | Each year with age and benefit increases on policy', 'Benefit Details - First Life Assured | MRS L VOSS', 'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Renewable Life Cover | R ' + G('1 250 000.00') + ' | ' + G('01/05/2018') + ' | ' + G('99/99/9999'),
  'Living Lifestyle Plus (WOL) | R ' + G('400 000.00') + ' | ' + G('01/05/2018') + ' | ' + G('99/99/9999'),
  'Absolute Protector Plus (OOD) | R ' + G('900 000.00') + ' | ' + G('01/05/2018') + ' | ' + G('01/05/2048'),
  'Income Protector - Payable Monthly Within The First 24 Months | R ' + G('11 000.00') + ' | ' + G('01/05/2018') + ' | ' + G('01/05/2048') + ' | ' + G('1') + ' Month'
];
const s0 = LV.build(OVn, JSON.parse(JSON.stringify(LV.FF))); OVn.check.settleAll(s0);
const it = { id: 'p-lib', lines: [] }; s0.blocks.policies.items.push(it);
const d = OVn.docs.libertyFromText(SINGLE); d.date = '19/03/2026';
OVn.docs.applyPolicy(s0, it, d, 'Liberty PS - 913579246 - 19.03.26 - (L Voss).pdf');
it.aciText = null; it.aci = null;          // a file saved before: the policy lost its ACI words (the schedule's snapshot holds them)
OVn.calc.addFigSrc(it, { kind: 'astute', date: '26/11/2026', file: 'Astute CCP Report - 26.11.26 - (L Voss).pdf', page: 4, v: { life: 1312500, sev: 420000, lsd: 945000, ip: 11550, premium: 2186.42, extras: [] } });
OVn.check.settleAll(s0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, dd) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(dd); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', x => x.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 10.12.26.json'), STATE); await p.waitForTimeout(400);
    await p.evaluate(() => OV.app.openAll(true)); await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(500);
    const S = await p.evaluate(() => { const bodies = [...document.querySelectorAll('#main tbody.plines')].filter(x => /913579246/.test((x.previousElementSibling || x).innerText + x.innerText) || x.getAttribute('data-plines') === 'p-lib');
      const body = document.querySelector('#main tbody.plines[data-plines="p-lib"]') || bodies[0];
      return { names: body ? [...body.querySelectorAll('small.bname')].map(x => x.innerText.trim()) : [], aci: body ? (body.querySelector('[data-aci]') || {}).innerText || '' : '',
        view: [...document.querySelectorAll('#main [data-vw]')].filter(x => /blocks\.policies\.items/.test(x.getAttribute('data-vw'))).map(x => x.innerText.trim()) }; });
    ok(S.names.includes('Absolute Protector Plus (OOD)') && S.names.includes('Living Lifestyle Plus (WOL)') && S.names.includes('Income Protector'), '(2) the Studio: the benefit names under the amounts: ' + JSON.stringify(S.names));
    ok(/age rated/i.test(S.aci), '(3) the ACI from the older schedule, never Not on document: ' + S.aci);
    ok(S.view.some(t => /View Astute report/.test(t)), '(1) View opens the newer Astute report: ' + JSON.stringify(S.view));
    /* (8) closed: ONE totals row, no need lines; (9) open: every line plain text, never a typing box */
    await p.evaluate(() => OV.app.openAll(false)); await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(400);
    const C = await p.evaluate(() => [...document.querySelectorAll('#main tbody.plines')].map(b => ({ id: b.getAttribute('data-plines'), lines: b.querySelectorAll('tr.ln').length })).concat([{ tot: document.querySelectorAll('#main tr.closedtot').length }]));
    ok(C.filter(x => x.id).every(x => x.lines === 0) && C[C.length - 1].tot >= 2, '(8) every policy card opens closed: no need lines, one totals row each: ' + JSON.stringify(C));
    await p.evaluate(() => OV.app.openAll(true)); await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(400);
    const O = await p.evaluate(() => { const rows = [...document.querySelectorAll('#main tbody.plines tr.ln')]; return { n: rows.length, boxes: rows.reduce((a, r) => a + r.querySelectorAll('input, select, textarea').length, 0), closed: document.querySelectorAll('#main tr.closedtot').length }; });
    ok(O.n >= 5 && O.boxes === 0 && O.closed === 0, '(8, 9) open: every need line, as plain text (no input, select or textarea): ' + JSON.stringify(O));
    await p.evaluate(() => OV.app.openAll(false)); await p.evaluate(() => OV.app.go('review:servicing')); await p.waitForTimeout(400);
    const Q = await p.evaluate(() => { const q = [...document.querySelectorAll('#main article.qcard.folded')]; return { n: q.length, tab: q.filter(x => x.querySelector('table.closedtab tr.closedtot')).length }; });
    ok(Q.n === 0 || Q.tab === Q.n, '(8) a closed quote card shows its one totals row: ' + JSON.stringify(Q));
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(300);
    const pdf = (await p.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    ok(/Absolute Protector Plus \(OOD\)/.test(pdf) && /Living Lifestyle Plus \(WOL\)/.test(pdf), '(2) the PDF: the benefit names');
    await p.evaluate(async () => { OV.present.open(); OV.present.go('map'); await new Promise(r => setTimeout(r, 500)); });
    const F = await p.evaluate(() => { const sl = document.querySelector('#pres'); return [...sl.querySelectorAll('.pcard')].map(c => ({ h: (c.querySelector('.cth') || {}).innerText, y: (c.querySelector('.pyr') || {}).innerText || '' })); });
    ok(F.length >= 2 && F.every(c => /^\d{4}$/.test(c.y)), '(4) the Presentation: every front card has a year chip: ' + JSON.stringify(F));
    await p.evaluate(async () => { OV.present.go('policies'); await new Promise(r => setTimeout(r, 400)); const t = [...document.querySelectorAll('[data-act="poltab"]')].filter(x => /913579246/.test(x.innerText))[0]; if (t) t.click(); await new Promise(r => setTimeout(r, 400)); });
    const PN = await p.evaluate(() => [...document.querySelectorAll('#pres small.bname')].map(x => x.innerText.trim()));
    ok(PN.includes('Absolute Protector Plus (OOD)'), '(2) the Presentation: the benefit names: ' + JSON.stringify(PN));
    await p.evaluate(() => OV.present.close());
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(300);
    await p.screenshot({ path: out + '/s31011-liberty.png', fullPage: true });
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'ran: ' + e.message); } finally { await b.close(); srv.close(); console.log(bad ? bad + ' failed' : 'all pass'); process.exit(bad ? 1 : 0); }
});
