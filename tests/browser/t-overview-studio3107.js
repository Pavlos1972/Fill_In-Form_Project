/* Client Overview Studio 3.10.7 (the Fix Skills chat, Paul 09/12) on the real page, over the INVENTED client Lena Voss with an invented joint Liberty policy (invented spouse Piet Voss, invented figures):
   (A) each life's Retrenchment Protector shows under its income protector on the Studio and the Presentation, never in Total covers; (B) no Capital Legacy schedule on file: the amber line. The real path: a PDF whose text layer is EBCDIC (cp500), as Liberty's is (fails on 04edd7c). Fails on f324b48. Screenshots s3107-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
const ebcdicPdf = require('./ebcdic-pdf.js');
/* the real shape of a Liberty schedule's text, invented figures, written as cp500 bytes (the Fix Skills chat, 09/12) */
const REAL = ['LIBERTY | Policy Schedule', 'Policy Number | 912345678', 'Product Type | LIBERTY LIFESTYLE PROTECTOR', 'Total Premium | R2 345.67',
  'Automatic Premium Increase (ACI) | EACH YEAR WITH AGE AND BENEFIT INCREASES', 'Automatic Benefit Increase | 3.50% on policy anniversary', 'Life Assured Smoker Status | Smoker', 'Collateral Cession | Example Bank Limited',
  'Benefit Details - First Life Assured', 'Life Assured | MRS L VOSS', 'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Life Cover | R1 111 111.11 | 01/03/2018 | 99/99/9999 | N/A', 'Absolute Protector (OOD) | R1 111 111.11 | 01/03/2018 | 01/03/2054 | N/A',
  'Income Protector - Payable Monthly Within The First 24 Months | R22 222.22 p.m. | 01/03/2018 | 01/03/2054 | 1 Month', 'Retrenchment Protector | R11 111.11 | 01/03/2018 | 01/03/2049 | 1 Month',
  'Benefit Details - Second Life Assured', 'Life Assured | MR P VOSS', 'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Life Cover | R2 222 222.22 | 01/03/2018 | 99/99/9999 | N/A', 'Income Protector - Payable Monthly Within The First 24 Months | R33 333.33 p.m. | 01/03/2018 | 01/03/2052 | 1 Month', 'Retrenchment Protector | R12 345.67 | 01/03/2018 | 01/03/2047 | 1 Month'];
const REAL_PDF = ebcdicPdf(REAL).toString('base64');
/* the real schedules as pdf.js gives them (the Fix Skills chat's retest of 051456c): headings and labels word by word, the table by cells, the second life's amounts split into 'R' and the figure; invented figures */
const WORDS = ['W: LIBERTY Policy Schedule', 'W: Policy Number 12345678900', 'W: Product Type LIBERTY LIFESTYLE PROTECTOR', 'W: Automatic Premium Increase (ACI) EACH YEAR WITH AGE AND BENEFIT INCREASES on policy',
  'W: Automatic Benefit Increase 3.50% on policy anniversary', 'W: Life Assured Smoker Status Smoker', 'W: Collateral Cession FIRST HOME EXAMPLE BANK LOANS',
  'W: Benefit Details - First Life Assured', 'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Renewable Life Cover | R1 111 111.11 | 01/03/2018 | 99/99/9999 | N/A', 'Living Lifestyle Top-Up Option | 01/02/2018 | 99/99/9999 | N/A', 'Absolute Protector (OOD) | R1 111 111.11 | 01/03/2018 | 01/03/2054 | N/A',
  'Income Protector - Payable Monthly Within The | R22 222.22 p.m. | 01/03/2018 | 01/03/2054 | 1 Month', 'W: First 24 Months', 'Retrenchment Protector | R11 111.11 | 01/03/2018 | 01/03/2049 | 1 Month',
  'W: Death Value R1 111 111.11', 'W: Terminal Illness Amount R1 111 111.11', 'W: time of death and R50 000.00 will be paid immediately',
  'W: Benefit Details - Second Life Assured', 'W: Life Assured MR P JANSEN VAN VUUREN', 'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Life Cover | R 1 111 111.11 | 01/03/2018 | 99/99/9999 | N/A', 'Income Protector - Payable Monthly Within | R | 3 333.33 p.m. | 01/03/2018 | 01/03/2052 | 1 Month', 'W: The First 24 Months', 'Retrenchment Protector | R | 2 222.22 | 01/03/2018 | 01/03/2047 | 1 Month', 'W: Death Value R 1 214 097.94', 'W: Terminal Illness Amount R 1 214 097.94'];
const WORDS_PDF = ebcdicPdf(WORDS).toString('base64');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const ff = JSON.parse(JSON.stringify(LV.FF)); ff.f.marital = { v: 'Married ANC', st: 'confirmed' }; ff.f.gender = { v: 'Female', st: 'confirmed' }; ff.f.sp_fname = { v: 'Piet', st: 'confirmed' }; ff.f.sp_sname = { v: 'Voss', st: 'confirmed' };
const G = s => String(s).replace(/[0-9]/g, d => 'ðñòóôõö÷øù'[+d]);
const LINES = ['Liberty | Lifestyle Protector | Policy Schedule', 'Policy Number: | ' + G('912345678'), 'Total Monthly Premium | R ' + G('2 345.67'),
  'Benefit Details - First Life Assured | MRS L VOSS', 'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Life Cover | R ' + G('1 500 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2056'),
  'Income Protector - Payable Monthly Within The First 24 Months | R ' + G('12 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2051') + ' | ' + G('1') + ' Month',
  'Retrenchment Protector | R ' + G('6 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2051'),
  'Benefit Details - Second Life Assured | MR P VOSS', 'Benefit/Option Name | Benefit Amount | Issue Date | Cease Date | Waiting Period',
  'Life Cover | R ' + G('2 000 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2054'),
  'Income Protector - Payable Monthly Within The First 24 Months | R ' + G('20 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2049') + ' | ' + G('1') + ' Month',
  'Retrenchment Protector | R ' + G('9 000.00') + ' | ' + G('01/03/2019') + ' | ' + G('01/03/2049')];
const s0 = LV.build(OVn, ff); OVn.check.settleAll(s0);
const it = { id: 'p-lib', lines: [] }; s0.blocks.policies.items.push(it); OVn.docs.applyPolicy(s0, it, OVn.docs.libertyFromText(LINES), 'Liberty PS - 912345678 - (L Voss).pdf');
const lg = s0.blocks.other.items.filter(i => i.key === 'legacy')[0]; lg.company = 'Capital Legacy'; delete lg.plan; lg.src = null;
OVn.check.settleAll(s0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 09.12.26.json'), STATE); await p.waitForTimeout(400);
    /* (A) the real path: a PDF whose text layer is EBCDIC, read through OV.view.pdfLines and the Liberty reader */
    const R = await p.evaluate(async b64 => { const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'Liberty PS - 912345678 - (L Voss).pdf', { type: 'application/pdf' }); const t = await OV.view.pdfLines(f, 12); return { t: t, d: OV.docs.libertyFromText(t) }; }, REAL_PDF);
    ok(/LIBERTY/.test(R.t) && /Income Protector - Payable Monthly/.test(R.t) && /Benefit Details - Second Life Assured/.test(R.t), '(A) pdfLines decodes the EBCDIC text layer (lowercase kept): ' + R.t.slice(0, 160));
    const d = R.d || {};
    ok(d.policyNo === '912345678' && d.premium === 2345.67 && /LIFESTYLE PROTECTOR/i.test(d.product || '') && d.rates === 'Smoker rates' && d.ceded === true && d.abi === 3.5 && /age and benefit increases/i.test(d.aciText || ''), '(A) the header: policy, premium, product, smoker, cession, ABI, ACI: ' + JSON.stringify({ policyNo: d.policyNo, premium: d.premium, product: d.product, rates: d.rates, ceded: d.ceded, abi: d.abi, aciText: d.aciText }));
    ok(d.lines && d.lines.length === 2 && d.lines[0].life.lump === 1111111.11 && d.lines[0].lsd.lump === 1111111.11 && d.lines[0].ip.monthly === 22222.22 && d.lines[0].waiting === '1 month' && d.lines[0].term === 'Whole of life (WOL)' && d.lines[1].life.lump === 2222222.22 && d.lines[1].ip.monthly === 33333.33 && /MRS L VOSS/.test(d.lines[0].lifeAssured) && /MR P VOSS/.test(d.lines[1].lifeAssured), '(A) both lives and their benefits: ' + JSON.stringify(d.lines));
    /* the word-by-word shape of the real schedules */
    const R2 = await p.evaluate(async b64 => { const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'Liberty PS - 12345678900 - (L Voss).pdf', { type: 'application/pdf' }); const t = await OV.view.pdfLines(f, 12); return { t: t, d: OV.docs.libertyFromText(t) }; }, WORDS_PDF);
    ok(/Benefit \| Details \| - \| First \| Life \| Assured/.test(R2.t) && /Within \| R \| 3 333\.33/.test(R2.t), '(A) the fixture has the real word-by-word shape through pdfLines: ' + R2.t.split('\n').slice(7, 9).join(' / '));
    const d2 = R2.d || {};
    ok(d2.policyNo === '12345678900' && /LIFESTYLE PROTECTOR/.test(d2.product || '') && d2.rates === 'Smoker rates' && d2.ceded === true && d2.abi === 3.5 && d2.aciText === 'Each year with age and benefit increases', '(A) word by word: the header read: ' + JSON.stringify({ policyNo: d2.policyNo, product: d2.product, rates: d2.rates, ceded: d2.ceded, abi: d2.abi, aciText: d2.aciText }));
    ok(d2.lines && d2.lines.length === 2 && d2.lines[0].life.lump === 1111111.11 && d2.lines[0].lsd.lump === 1111111.11 && d2.lines[0].ip.monthly === 22222.22 && d2.lines[0].term === 'Whole of life (WOL)' && d2.lines[1].life.lump === 1111111.11 && d2.lines[1].ip.monthly === 3333.33 && d2.lines[1].waiting === '1 month', '(A) word by word: both lives, the split R amounts: ' + JSON.stringify(d2.lines));
    ok(d2.extras && d2.extras.length === 2 && d2.extras[0].monthly === 11111.11 && d2.extras[1].monthly === 2222.22, '(A) word by word: each life\'s Retrenchment Protector: ' + JSON.stringify(d2.extras));
    ok(!JSON.stringify(d2.extras).match(/Renewable|Top-Up|Option/), '(A) Renewable Life Cover is life cover and an option row with no amount is no benefit or extra: ' + JSON.stringify(d2.extras.map(x => x.name)));
    ok(!JSON.stringify(d2.extras).match(/Death Value|Terminal|time of death/) && d2.lines[1].lifeAssured === 'MR P JANSEN VAN VUUREN', '(A) the value summary and the wording after the table are never benefits; a life\'s name with single spaces: ' + JSON.stringify([d2.extras.map(x => x.name), d2.lines[1].lifeAssured]));
    const TP = await p.evaluate(() => { const s = OV.app.state, i = s.blocks.policies.items.indexOf(OV.calc.active(s.blocks.policies.items).filter(x => /bright/i.test(x.insurer || ''))[0]); OV.store.setPath(s, 'blocks.policies.items.' + i + '.premium', '2345', 'money'); OV.check.settleAll(s); OV.check.settleAll(s); return s.blocks.policies.items[i].premium; });
    ok(TP === 2345, '(Paul 10:41) a premium Paul types on a BrightRock policy stays exactly as typed (no fee added): ' + TP);
    /* (WOL, Paul 10:25) the read policy on the page, the PDF and the Presentation: never 99/99/9999 */
    const W = await p.evaluate(async dd => { const s = OV.app.state, it = s.blocks.policies.items.filter(x => x.policyNo === '912345678' && !x.removed)[0], keep = JSON.parse(JSON.stringify(it)); OV.docs.applyPolicy(s, it, dd, 'Liberty PS - 912345678 - (L Voss).pdf'); it.benefits = { life: 'Life cover with no cease date printed (99/99/9999)' }; OV.check.settleAll(s); OV.app.redraw(); OV.app.go('policies'); if (OV.app.openAll) OV.app.openAll(); await new Promise(r => setTimeout(r, 300));
      const ins0 = [...document.querySelectorAll('#main input')].map(i => i.value).filter(v => /to |Whole/.test(v)), terms0 = it.lines.map(l => l.term);
      const scr = document.querySelector('#main').innerText + ' ' + [...document.querySelectorAll('#main input, #main textarea')].map(i => i.value).join(' ');
      const pdf = OV.app.makePdf().output();
      OV.present.open(); OV.present.go('policies'); await new Promise(r => setTimeout(r, 300)); const t = [...document.querySelectorAll('#pSlide .polsubs .poltab')].filter(e => /912345678/.test(e.textContent))[0]; if (t) t.click(); await new Promise(r => setTimeout(r, 300));
      const pres = document.querySelector('#pres').innerText; OV.present.close(); Object.keys(it).forEach(k => delete it[k]); Object.assign(it, keep); OV.check.settleAll(s); OV.app.redraw();
      return { ins: ins0, scr: /99\/99\/9999/.test(scr), wol: /Whole of life \(WOL\)/.test(scr), pdf: /99\/99\/9999/.test(pdf), pdfWol: /Whole of life \(WOL\)/.test(pdf), pres: /99\/99\/9999/.test(pres) }; }, d);
    ok(!W.scr && W.wol && !W.pdf && !W.pres, '(WOL) the screen shows Whole of life (WOL), and 99/99/9999 is nowhere on the screen, in the PDF or in the Presentation: ' + JSON.stringify(W));
    ok(d.extras && d.extras.length === 2 && d.extras[0].monthly === 11111.11 && d.extras[1].monthly === 12345.67 && /MRS/.test(d.extras[0].lifeAssured), '(A) each life\'s Retrenchment Protector: ' + JSON.stringify(d.extras));
    await p.evaluate(() => { OV.app.go('policies'); if (OV.app.openAll) OV.app.openAll(); }); await p.waitForTimeout(500);
    const xs = await p.evaluate(() => Array.from(document.querySelectorAll('#main tbody.plines td.retr')).map(x => x.innerText.replace(/\s+/g, ' ').trim()));          /* Studio 3.10.8: its own Retrenchment column */
    ok(xs.some(x => /R6,000\.00/.test(x)) && xs.some(x => /R9,000\.00/.test(x)), '(A) Studio (3.10.8): each life\'s Retrenchment Protector in the Retrenchment column: ' + JSON.stringify(xs));
    const tot = await p.evaluate(() => { const r = document.querySelector('#main tr.tot.grand'); return r ? r.innerText : ''; });
    ok(/R6,000\.00/.test(tot) && !/R9,000/.test(tot), '(A) Studio 3.10.8 (Paul 09/12 12:38): Total covers carries only the client\'s own Retrenchment Protector: ' + tot.replace(/\s+/g, ' '));
    await p.screenshot({ path: out + '/s3107-policies.png', fullPage: true });
    await p.evaluate(() => OV.app.go('other')); await p.waitForTimeout(300);
    const lm = await p.evaluate(() => Array.from(document.querySelectorAll('#main small.legmiss')).map(x => x.innerText));
    ok(lm.length === 1 && /No Capital Legacy schedule found in the client's folder - request it from Capital Legacy/.test(lm[0]), '(B) Studio: the amber line on the Will / legacy row: ' + JSON.stringify(lm));
    await p.screenshot({ path: out + '/s3107-other.png', fullPage: true });
    await p.evaluate(() => OV.present.open()); await p.waitForTimeout(600);
    await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(500);
    await p.evaluate(() => { const t = [...document.querySelectorAll('#pSlide .polsubs .poltab')].filter(e => /Liberty/.test(e.textContent))[0]; if (t) t.click(); }); await p.waitForTimeout(500);
    const px = await p.evaluate(() => Array.from(document.querySelectorAll('#pres td[data-pil="retr"]')).map(x => x.innerText.trim()));
    ok(px.some(x => /R6,000\.00/.test(x)), '(A) Presentation (3.10.8): in the Retrenchment column: ' + JSON.stringify(px));
    await p.evaluate(() => OV.present.go('other')); await p.waitForTimeout(400);
    ok(await p.evaluate(() => !/No Capital Legacy schedule found/.test(document.querySelector('#pres').innerText)), '(B) Presentation: no amber line (Studio 3.10.20: an internal check, on the Studio and in Checks only)');
    await p.screenshot({ path: out + '/s3107-pres.png' });
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
