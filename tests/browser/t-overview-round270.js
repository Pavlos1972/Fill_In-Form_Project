/* Client Overview Studio 2.7 (the Overview framework rulebook, step 3: columns and flags): the real page with the rulebook's INVENTED client "Marsh, Daniel".
   A Pending banner on the current policy (screen, PDF, Presentation), the investments' Start date and stated rate of return, a Retirement funds page with a year chip,
   and the amber note when Astute lists a group benefit with R0. Screenshots (deviceScaleFactor 2): r27-*. */
const { chromium } = require((process.argv[2]) + '/playwright');
const fs = require('fs'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  ok(/Version (2\.[789]|3\.[0123456789](?:\.[123456])?)/.test(await p.evaluate(() => document.body.innerText)), '0. the header says Version 2.7');
  await p.evaluate(() => {
    const S = OV.app.state; S.header.fname = 'Daniel'; S.header.sname = 'Marsh'; S.header.meetingDate = '20/11/2026'; S.header.overviewDate = '25/11/2026';
    S.blocks.policies.items.push({ id: 'p1', insurer: 'BrightRock', policyNo: '700000001', product: 'Personal Cover', premium: 4850, wr: true, lines: [], removed: false, st: 'verify', by: 'person', src: { kind: 'schedule', date: '10/03/2026' } });
    const q = OV.store.addQuote(S, 'svincrease'); Object.assign(q, { number: '120000002', date: '15/11/2026', insurer: 'BrightRock', premium: 6120, status: 'accepted', uw: 'standard', startDate: '01/02/2027', onPolicy: { id: 'p1', number: '700000001' }, reason: 'A new bond: House - Oakview' });
    S.blocks.investments.items.push({ id: 'i1', wr: false, provider: 'Satrix', product: 'Unit trust', policyNo: '500003', startDate: '02/02/2021', valueDate: '30/09/2026', valueSource: { kind: 'schedule', date: '30/09/2026' }, gross: 38000, returnRate: 8.1, returnBasis: 'p.a. (IRR to 30/09/2026)', monthly: 500, removed: false, st: 'verify', by: 'person' });
    S.blocks.group.items.push({ id: 'g1', kind: 'risk', provider: 'Northwind Ltd scheme', statementDate: '30/06/2024', life: { amount: 5800000, endAge: '65' }, sev: { amount: null, endAge: null }, lsd: { amount: null, endAge: null }, ip: { amount: 110000, endAge: '65', date: '15/10/2026', from: 'astute' }, astuteZero: { date: '15/10/2026', file: 'astute.pdf', list: ['life'] }, removed: false, st: 'verify', by: 'page', src: { kind: 'group' } });
    S.blocks.group.items.push({ id: 'g2', kind: 'provident', provider: 'Northwind Provident Fund', startDate: '01/07/2020', statementDate: '31/08/2025', value: 210000, employer: 1200, employee: 800, removed: false, st: 'verify', by: 'person' });
    OV.app.redraw(); OV.app.go('policies'); OV.app.openAll();
  });
  await p.waitForTimeout(250);
  const pol = await p.evaluate(() => { const e = document.querySelector('#main .pendrow'); return e ? e.innerText : ''; });
  ok(/Pending/i.test(pol) && /Accepted change: from 01\/02\/2027 this policy becomes R6,120/.test(pol) && /The new schedule replaces these lines when it arrives\./.test(pol), '1. the policy carries the Pending banner: ' + pol.slice(0, 140));
  await p.screenshot({ path: out + '/r27-pending.png', clip: { x: 0, y: 0, width: 1440, height: 800 } });
  /* investments */
  await p.evaluate(() => OV.app.go('investments')); await p.waitForTimeout(200);
  const inv = await p.evaluate(() => ({ head: [...document.querySelectorAll('#main table.inv thead th')].map(t => t.textContent).join('|'), body: document.querySelector('#main table.inv tbody').innerText }));
  ok(/^Investment\|Policy number\|Start date\|Value\|Value date and source\|/.test(inv.head) && /02\/02\/2021/.test(inv.body) && /p\.a\. \(IRR to 30\/09\/2026\)/.test(inv.body) && /500003/.test(inv.body), '2. investments show the Start date, the policy number (a column of its own since Studio 3.0) and the stated rate with its basis');
  await p.screenshot({ path: out + '/r27-investments.png', clip: { x: 0, y: 0, width: 1440, height: 700 } });
  /* retirement funds: a menu entry of its own */
  const nav = await p.evaluate(() => [...document.querySelectorAll('#nav [data-block]')].map(x => x.dataset.block).join(','));
  ok(/investments,now:retire,other/.test(nav), '3. Retirement funds sits after Investments in the menu: ' + nav.slice(0, 120));
  await p.click('#nav [data-block="now:retire"]'); await p.waitForTimeout(200);
  const ret = await p.evaluate(() => ({ t: (document.querySelector('#main table.ret') || {}).innerText || '', chip: (document.querySelector('#main table.ret .ychip') || {}).textContent }));
  ok(/Northwind Provident Fund/.test(ret.t) && /01\/07\/2020/.test(ret.t) && ret.chip === '2025' && /R800\.00\s*p\.m\./.test(ret.t) && /R1,200\.00\s*p\.m\./.test(ret.t), '3. the Retirement funds page lists the fund with its start date, a 2025 chip and its contributions (employee and employer in columns of their own since Studio 3.0)');
  await p.screenshot({ path: out + '/r27-retirement.png', clip: { x: 0, y: 0, width: 1440, height: 700 } });
  /* group: the R0 note */
  await p.evaluate(() => OV.app.go('group')); await p.waitForTimeout(200);
  const gz = await p.evaluate(() => ({ note: [...document.querySelectorAll('#main .zeronote')].map(e => e.innerText).join(' | '), cell: document.querySelector('#main table.grp').innerText }));
  ok(/group life cover is the latest amount we have \(statement 30\/06\/2024\)\. Astute 15\/10\/2026 lists it with R0\. Ask the employer \/ insurer for a current statement\./.test(gz.note), '4. the group page says the life amount is the latest we have and Astute lists R0');
  ok(/Astute 15\/10\/2026/.test(gz.cell), '4. the income protector figure from the newer report says where it came from');
  await p.screenshot({ path: out + '/r27-group.png', clip: { x: 0, y: 0, width: 1440, height: 800 } });
  /* PDF and Presentation */
  const pdf = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))), file = out + '/r27.pdf'; fs.writeFileSync(file, Buffer.from(pdf));
  const all = cp.execFileSync('pdftotext', ['-layout', file, '-']).toString().replace(/\s+/g, ' ');
  ok(/Pending: Accepted change: from 01\/02\/2027/.test(all), '5. the PDF prints the Pending banner under the policy');
  ok(/Start date/.test(all) && /02\/02\/2021/.test(all) && /IRR to/.test(all), '5. the PDF prints the investments\' start date and stated rate');
  ok(!/R0\. Ask the employer/.test(all), '5. the amber R0 note is for the adviser: not printed');
  await p.click('#btnPresent'); await p.waitForTimeout(300); await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(200);
  ok(/Pending: Accepted change/.test(await p.evaluate(() => document.querySelector('#pSlide').innerText)), '6. the Presentation\'s policies page carries the Pending line');
  await p.evaluate(() => OV.present.go('investments')); await p.waitForTimeout(200);
  ok(/Start date/.test(await p.evaluate(() => document.querySelector('#pSlide').innerText)), '6. the Presentation\'s investments carry the Start date');
  await p.evaluate(() => OV.present.close());
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'all pass'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
