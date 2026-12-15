/* Client Overview Studio 3.10.10 (Paul's GO 09/12, Discovery policy schedules) on the real page over the INVENTED client Lena Voss, an invented old-style Discovery Classic Life Plan,
   an invented Discovery Business Life Plan owned by an invented company and an invented endowment listed in the Fact Find's risk list (all figures invented):
   (3) the life cover parts under the total; (4) incl. Paid-up under the premium; (6) the own items strip, never in a total, a passed PayBack date amber; (7) the business badge with the owner company;
   (12) the endowment named under Investments, never a risk policy; (14) Open all / Close all; the PDF and the Presentation follow. Fails on 3.10.9. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const s0 = LV.build(OVn, JSON.parse(JSON.stringify(LV.FF))); OVn.check.settleAll(s0);
const it = { id: 'p-disc', lines: [] }; s0.blocks.policies.items.push(it);
OVn.docs.applyPolicy(s0, it, { insurer: 'Discovery Life', product: 'Classic Life Plan', policyNo: '400111222', doc: '01/04/2015', premium: 1876.54, paidUpPremium: 123.45, owner: 'Mrs L Voss', ownerType: 'Natural person', assuranceType: 'Personal Assurance',
  lifeParts: [{ name: 'Basic Fund', amount: 600000 }, { name: 'Financial Integrator', amount: 250000 }, { name: 'Cover Integrator', amount: 150000 }],
  lines: [{ type: 'other', label: 'Classic Life Plan', life: { lump: 1000000 }, sev: { lump: 400000 }, accelerated: false }],
  ownItems: [{ name: 'Vitality Fund', amount: 55555, endDate: '31/03/2030' }, { name: 'Immediate Expense Benefit', amount: 100000 }], broker: 'Mr P Kafentzis' }, 'Discovery Classic Life Plan - 400111222 - 01.04.15 - (L Voss).pdf');
if (OVn.docs.applyPayback) OVn.docs.applyPayback(s0, { policyNo: '400111222', date: '01/11/2026', paid: 23456.78, nextAmount: 4567.89, nextDue: '01/04/2020' }, 'Discovery Integrator PayBack - 400111222.pdf');
const bz = { id: 'p-biz', lines: [] }; s0.blocks.policies.items.push(bz);
OVn.docs.applyPolicy(s0, bz, { insurer: 'Discovery Life', product: 'Business Life Plan', policyNo: '400555666', premium: 950, owner: 'Voss Joinery (Pty) Ltd', ownerType: 'Company', assuranceType: 'Key Person',
  lines: [{ type: 'other', label: 'Business Life Plan', life: { lump: 2500000 } }], premiumSteps: [{ from: '01/07/2027', premium: 1050 }] }, 'Discovery Business Life Plan - 400555666.pdf');
const lb = { id: 'p-lib', lines: [] }; s0.blocks.policies.items.push(lb);          /* Fault B (Paul's laptop): clutter in the Waiting / ACI / ABI cells */
OVn.docs.applyPolicy(s0, lb, { insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '912345611', premium: 1500, aciText: 'Cover Increase 5 %', owner: 'Mrs L Voss',
  lines: [{ type: 'other', label: 'Cover', life: { lump: 1000000 }, ip: { monthly: 10000 }, waiting: '1 Month waiting period; 24 Months waiting period' }] }, 'Liberty PS - 912345611 - (L Voss).pdf');
s0.blocks.policies.items.push({ id: 'ff-endow', insurer: 'Discovery', product: 'Endowment', policyNo: '400777888', lines: [], st: 'ff', src: { kind: 'factfind' }, premium: 500 });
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
    await p.evaluate(() => OV.app.openAll(true)); await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(500);          /* Studio 3.10.11 (item 8): every card opens closed */
    const S = await p.evaluate(() => { const m = document.querySelector('#main'); return { t: m.innerText, own: [...m.querySelectorAll('tr.ownrow .ownchip')].map(x => ({ t: x.innerText, a: x.classList.contains('amb') })), lbl: (m.querySelector('tr.ownrow .ownlbl') || {}).innerText || '',
      oa: !!m.querySelector('[data-openall="pol|1"]') && !!m.querySelector('[data-openall="pol|0"]'), endow: /400777888/.test(m.innerText) }; });
    ok(/Basic Fund R ?600,000\.00 \+ Financial Integrator R ?250,000\.00 \+ Cover Integrator R ?150,000\.00/.test(S.t), '(3) the life cover parts small under the total');
    ok(/incl\. Paid-up R ?123\.45/.test(S.t), '(4) incl. Paid-up under the premium');
    ok(/Severe illness: Standalone/.test(S.t), '(5) the severe illness tagged Standalone');
    ok(/never added into any total/.test(S.lbl) && S.own.some(o => /^Vitality Fund/.test(o.t) && !o.a) && S.own.some(o => /^Immediate Expense Benefit/.test(o.t)) && S.own.some(o => /Next PayBack/.test(o.t) && o.a), '(6, 11) the own items strip, a passed PayBack date amber: ' + JSON.stringify(S.own));
    ok(!S.endow, '(12) the endowment is not under Personal risk policies');
    ok(S.oa, '(14) Open all / Close all above the section');
    await p.click('[data-openall="pol|1"]'); await p.waitForTimeout(300);
    const opened = await p.evaluate(() => OV.app.isOpen('p-disc')); await p.click('[data-openall="pol|0"]'); await p.waitForTimeout(300);
    const closed = await p.evaluate(() => OV.app.isOpen('p-disc'));
    ok(opened === true && closed === false, '(14) Open all opens every card, Close all closes them: ' + JSON.stringify([opened, closed]));
    /* the retest of 71d691c: a cover figure of millions keeps (about) the normal size in its cell, never shrunk to 10px */
    const SZ = await p.evaluate(() => [...document.querySelectorAll('#main table.pols td.c .a')].filter(a => /^R ?\d,\d{3},\d{3}\.\d{2}$/.test(a.innerText.trim())).map(a => parseFloat(getComputedStyle(a).fontSize)));
    ok(SZ.length && Math.min.apply(null, SZ) >= 11.5, '(retest) a life cover of millions at (about) its normal size: ' + JSON.stringify(SZ));
    await p.evaluate(() => { OV.app.openAll(true); }); await p.waitForTimeout(300);
    const FB = await p.evaluate(() => { const t = [...document.querySelectorAll('#main table.pols tbody.plines')].filter(b => /Lifestyle Protector|912345611/.test((b.previousElementSibling || b).innerText + b.innerText)); const cells = [...document.querySelectorAll('#main table.pols td')].map(c => c.innerText.trim()); return { bad: cells.filter(x => /waiting period|cover increase/i.test(x) && x.length < 60), wait: cells.filter(x => /^1 month$/.test(x)).length }; });
    ok(!FB.bad.length && FB.wait >= 1, '(Fault B) the Studio cells: "1 month", no "waiting period" or "Cover increase" in a cell: ' + JSON.stringify(FB));
    await p.evaluate(() => OV.app.go('biz:main')); await p.waitForTimeout(400);
    const B = await p.evaluate(() => { const x = document.querySelector('#main .bizbadge'); return x ? x.innerText : ''; });
    ok(/Business - Keyman/.test(B) && /Voss Joinery \(Pty\) Ltd/.test(B), '(7) the blue business badge with the owner company: ' + B);
    ok(await p.evaluate(() => /Premium steps from 01\/07\/2027: R ?1,050\.00/.test(document.querySelector('#main').innerText)), '(7) the premium steps under the premium');
    await p.evaluate(() => OV.app.go('investments')); await p.waitForTimeout(400);
    ok(await p.evaluate(() => /400777888[^\n]*listed in the Fact Find under risk; it is an investment \/ retirement product - move it in the Fact Find/.test(document.querySelector('#main').innerText)), '(12) the endowment named under Investments');
    const pdf = (await p.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    ok(/Basic Fund/.test(pdf) && /Financial Integrator/.test(pdf) && /Integrator R ?150,000\.00/.test(pdf), '(3) the PDF: the life cover parts');
    ok(/Own items \(shown, never added into any total\)/.test(pdf) && /Vitality Fund/.test(pdf), '(6) the PDF: the own items');
    ok(/incl\. Paid-up/.test(pdf), '(4) the PDF: incl. Paid-up');
    ok(/Business - Keyman \(Voss Joinery \(Pty\) Ltd\)|Business - Keyman/.test(pdf), '(7) the PDF: the business badge');
    ok(!/an endowment is shown here|it is an investment \/ retirement product/.test(pdf), '(12) the PDF: no endowment check note (Studio 3.10.20: an internal check, on the Studio and in Checks only)');
    ok(!/waiting period; 24|Cover Increase 5/.test(pdf), '(Fault B) the PDF: no clutter in the cells');
    await p.evaluate(async () => { OV.present.open(); OV.present.go('policies'); await new Promise(r => setTimeout(r, 400)); const t = [...document.querySelectorAll('[data-act="poltab"]')].filter(x => /400111222/.test(x.innerText))[0]; if (t) t.click(); await new Promise(r => setTimeout(r, 400)); });
    const pr = await p.evaluate(() => { const sl = document.querySelector('#pSlide') || document.querySelector('#pres'); return { t: sl.innerText, own: sl.querySelectorAll('tr.ownrow .ownchip').length }; });
    ok(pr.own >= 3 && /Cover Integrator/.test(pr.t) && /incl\. Paid-up/.test(pr.t), '(3, 4, 6) the Presentation: parts, paid-up and the own items: ' + JSON.stringify([pr.own]));
    await p.evaluate(async () => { const t = [...document.querySelectorAll('[data-act="poltab"]')].filter(x => /912345611/.test(x.innerText))[0]; if (t) t.click(); await new Promise(r => setTimeout(r, 400)); });
    { const fbp = await p.evaluate(() => { const sl = document.querySelector('#pSlide') || document.querySelector('#pres'); return [...sl.querySelectorAll('td')].map(c => c.innerText.trim()); }); ok(fbp.includes('1 month') && !fbp.some(x => /waiting period|cover increase/i.test(x) && x.length < 60), '(Fault B) the Presentation cells'); }
    await p.evaluate(async () => { OV.present.go('business'); await new Promise(r => setTimeout(r, 400)); });
    ok(await p.evaluate(() => { const sl = document.querySelector('#pSlide') || document.querySelector('#pres'); const x = sl.querySelector('.bizbadge'); return !!x && /Voss Joinery/.test(x.innerText); }), '(7) the Presentation: the business badge with the company');
    await p.evaluate(async () => { OV.present.go('investments'); await new Promise(r => setTimeout(r, 400)); });
    { const it12 = await p.evaluate(() => (document.querySelector('#pSlide') || document.querySelector('#pres')).innerText); ok(!/an endowment is shown here|it is an investment \/ retirement product/.test(it12), '(12) the Presentation: no endowment check note (Studio 3.10.20): ' + it12.slice(0, 200)); }
    await p.evaluate(() => OV.present.close());
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(300);
    await p.screenshot({ path: out + '/s31010-discovery.png', fullPage: true });
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'ran: ' + e.message); } finally { await b.close(); srv.close(); console.log(bad ? bad + ' failed' : 'all pass'); process.exit(bad ? 1 : 0); }
});
