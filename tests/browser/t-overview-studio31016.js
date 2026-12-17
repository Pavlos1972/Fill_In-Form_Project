/* Client Overview Studio 3.10.16 (item 4, Paul's GO 11/12 11:01, WR Skills Fixes 1's brief) on the real page: every Presentation page heading against its tab. A servicing FNA shown under Needs & shortfall was headed
   "Servicing quotes" (its block's own tab): it is headed "Needs & shortfall", the tab's label, with the FNA icon. Every tab that holds ONE page is headed with the tab's label (Your risk policy, never "Personal risk policies");
   a tab that holds several pages, each with its own button (New policy quotes, Investments & goals), keeps the page's own name over those buttons; Servicing quotes stays "Servicing quotes". Invented client ("Test Client").
   Fails on 920253a (3.10.15). */
const { chromium } = require((process.argv[2]) + '/playwright');
const fs = require('fs'), cp = require('child_process'), http = require('http'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const FFJ = { app: 'wr-fact-find', schema: '5.4', f: { fname: { v: 'Test' }, sname: { v: 'Client' }, net: { v: 'R 40 000.00' }, gross: { v: '50000' }, ip_age: { v: '65' }, date: { v: '20/11/2031' }, dd_cover: { v: 'R 500 000.00' }, ma: { v: 'Medical aid' }, ma_prov: { v: 'Test Medical' }, will: { v: 'Yes' }, will_up: { v: 'No' }, sti: { v: 'Yes' }, ref_sti: { v: 'Cameron to contact client' }, has_ra: { v: 'Yes' }, has_group: { v: 'Yes' }, has_risk: { v: 'Yes' }, has_inv: { v: 'Yes' } },
  l: { kids: [{ d: { name: 'Amy', sname: 'Client', cost: 'R 5 000.00' } }, { d: { name: 'Ben', sname: 'Client', cost: 'R 5 000.00' } }],
    debts: [{ d: { type: 'Home loan', prov: 'Test Bank', desc: 'Home loan', inst: 'R 12 000.00', bal: 'R 1 200 000.00', term: '180' } }, { d: { type: 'Vehicle finance', prov: 'Test Bank', desc: 'Car loan', inst: 'R 4 000.00', bal: '200000', term: '60' } }, { d: { type: 'Credit card', prov: 'Test Bank', desc: 'Credit card', inst: 'R 1 500.00', bal: '50000' } }],
    risk: [{ d: { prov: 'Other Insurer', spend: 'R 1 200.00', broker: 'Other broker' } }, { d: { prov: 'Our Insurer', spend: 'R 900.00', broker: 'Paul K' } }], grp: [{ d: { prov: 'Test Group', spend: '', broker: 'Other broker' } }], ret_pp: [], ret_ra: [{ d: { prov: 'Test RA Co', val: 'R 50 000.00', contrib: 'R 600.00', broker: 'Paul K' } }], inv: [{ d: { type: 'Unit trust', prov: 'Test Funds', val: 'R 20 000.00', prem: 'R 500.00', broker: 'Other broker' } }],
    bfred: [{ d: { req: 'Request a quote', type: 'Servicing', amt: 'R 1 400.00' } }], raq: [{ d: { req: 'Request a quote', ins: 'Old Mutual', monthly: '5000', lump: '' } }], invq: [] } };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctxA = await b.newContext({ viewport: { width: 1600, height: 900 } }); await require('./answer-type.js')(ctxA); const p = await ctxA.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400); await p.evaluate(() => OV.app.openAll());
  await p.evaluate(t => {
    const A = OV.app, s = A.state; A.fillFactFindText(t, 'ff.json'); s.header.overviewDate = '05/01/2027';
    const q = OV.store.addQuote(s, 'fna'); q.number = '100000001'; q.aci = 10; q.premium = 2900; q.date = '19/11/2026';
    const g = ty => q.lines.filter(l => l.type === ty), put = (l, life, lsd, ip, abi) => { l.life.lump = life[0]; l.life.monthly = life[1]; l.lsd.lump = lsd[0]; l.lsd.monthly = lsd[1]; if (ip != null && l.ip !== 'N/A') l.ip.monthly = ip; l.abi = abi; l.st = 'confirmed'; };
    put(g('household')[0], [800000, 5000], [900000, 12500], 22500, 5); put(g('child')[0], [500000, 5000], [450000, 5000], 0, 5); put(g('child')[1], [550000, 5000], [480000, 5000], 0, 5);
    put(g('debt')[0], [1200000, 12000], [1200000, 12000], 12000, 0); put(g('debt')[1], [200000, 4000], [200000, 4000], 4000, 0); put(g('debt')[2], [50000, 1500], [50000, 1500], 1500, 0);
    put(g('death')[0], [600000, 7500], [0, 0], null, 3); g('death')[0].lsd = 'N/A'; g('dread')[0].sev.lump = 500000; g('dread')[0].abi = 3;
    q.cmp = { number: '100000001', activationDate: '01/01/2027', reason: null, rows: [{ key: 'total', today: 30000, projected: 80000, payoutDate: null }, { key: 'retirement', today: 20000, projected: 60000, payoutDate: '31/12/2046' }, { key: 'child', name: 'Amy', sname: 'Client', today: 5000, projected: 10000, payoutDate: '01/01/2045' }] };
    s.blocks.group.items[0].life.amount = 810000; s.blocks.group.items[0].life.endAge = 'To age 70'; s.blocks.group.items[0].paidBy = 'employer'; s.blocks.group.items[0].statementDate = '28/09/2026';
    s.blocks.policies.items[0].lines.push(OV.store.newLine('other', { label: 'Cover', life: { lump: 1000000, monthly: null }, sev: { lump: 300000 }, lsd: { lump: 500000, monthly: null }, ip: { monthly: 10000 } }));
    const r = OV.store.addQuote(s, 'reduced'); r.number = '2'; r.premium = 1400; r.status = 'accepted'; r.lines[1].life.lump = 500000; r.lines[1].life.monthly = 5000;
    const d = OV.store.addQuote(s, 'reduced'); d.insurer = 'Discovery'; d.number = '77'; d.premium = 1900; d.lines[1].life.lump = 400000;
    const c = OV.store.addQuote(s, 'comparative'); c.insurer = 'Old Mutual'; c.number = '555'; c.premium = 1700; c.lines.push(OV.store.newLine('household', { life: { lump: 450000, monthly: 4000 } }));
    const sq = OV.store.addQuote(s, 'shortfall'); sq.insurer = 'BrightRock'; sq.number = '300000009'; sq.premium = 2100; if (sq.lines[1]) { sq.lines[1].life.lump = 300000; sq.lines[1].life.monthly = 3000; } else sq.lines.push(OV.store.newLine('household', { life: { lump: 300000, monthly: 3000 } }));
    const g0 = s.blocks.goals.items[0]; g0.requested = true; g0.currentValuePm = 31000; g0.futureValuePm = 52000; g0.aci = 10; g0.premium = 1200;
    const o0 = s.blocks.other.items[0]; o0.premium = 1479; o0.company = 'Test Medical'; const pr = s.blocks.proposed.items[0]; if (pr) { pr.boostPct = 4; pr.netInvested = 4800; pr.aci = 10; }
    A.redraw();
  }, JSON.stringify(FFJ));
  await p.evaluate(() => { const s = OV.app.state; const v = OV.store.addQuote(s, 'svfna'); v.number = '200000002'; v.premium = 3100; v.date = '02/01/2027'; v.servicing = true; s.blocks.fna.quotes.forEach(q => q.removed = true); OV.app.redraw(); });
  await p.click('#btnPresent'); await p.waitForTimeout(300);
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#pTabs .ptab')].map(t => ({ id: t.dataset.tab, l: t.textContent.trim() })));
  const MULTI = { newq: 1, invgoals: 1 }, seen = {};
  for (const t of tabs) {
    await p.click('#pTabs .ptab[data-tab="' + t.id + '"]'); await p.waitForTimeout(150);
    const h = await p.evaluate(() => { const e = document.querySelector('#pSlide h2.ptitle'), c = document.querySelectorAll('#pSlide .pchips.blk .pchip'), on = document.querySelector('#pSlide .pchips.blk .pchip.on'); return { h: e ? e.textContent.trim() : null, chips: c.length, on: on ? on.textContent.trim() : '', svg: !!document.querySelector('#pSlide .phead .pico svg') }; });
    seen[t.id] = h.h;
    if (t.id === 'map') { ok(h.h === null, 'the front page has no page heading'); continue; }
    if (MULTI[t.id]) ok(h.chips > 1 && !!h.h && h.h !== t.l, t.l + ': a tab of ' + h.chips + ' pages keeps the page\'s own name over its buttons: "' + h.h + '" (button on: ' + h.on + ')');
    else ok((h.h === t.l || (t.id === 'business' && h.h.indexOf(t.l + ': ') === 0)) && h.svg, t.l + ': the page is headed with its tab\'s label, with an icon: "' + h.h + '"');
  }
  ok(seen.needs === 'Needs & shortfall', 'the servicing FNA under Needs & shortfall is headed "Needs & shortfall", never "Servicing quotes": "' + seen.needs + '"');
  ok(seen.policies === 'Your Risk policies', 'Your Risk policies (3.10.57: more than one policy), never "Personal risk policies": "' + seen.policies + '"');
  /* a servicing quote of its own is still headed "Servicing quotes" (Studio 3.9.2, Paul: never "change") */
  await p.evaluate(() => { const s = OV.app.state; const v = OV.store.addQuote(s, 'svincrease'); v.number = '200000003'; v.premium = 3300; v.date = '02/01/2027'; v.servicing = true; v.onPolicy = { id: s.blocks.policies.items[1].id, insurer: 'Our Insurer', number: '' }; OV.app.redraw(); OV.present.go('svIncrease'); });
  await p.waitForTimeout(200);
  ok(await p.evaluate(() => document.querySelector('#pSlide h2.ptitle').textContent.trim()) === 'Servicing quotes', 'a servicing quote\'s page is still headed "Servicing quotes"');
  ok(errs.length === 0, 'no page error: ' + errs.join(' | '));
  await p.screenshot({ path: out + '/studio31016-needs.png' });
  await b.close(); process.exit(bad ? 1 : 0);
})();
