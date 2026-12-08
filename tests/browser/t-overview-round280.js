/* Client Overview Studio 2.8 (the Overview framework rulebook, step 4: the Business section; and the Funeral line): the real page with the rulebook's INVENTED client "Marsh, Daniel".
   Screenshots (deviceScaleFactor 2): r28-*. */
const { chromium } = require((process.argv[2]) + '/playwright');
const fs = require('fs'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  ok(/Version (2\.[89]|3\.[0123456789](?:\.[123456])?)/.test(await p.evaluate(() => document.body.innerText)), '0. the header says Version 2.8');
  ok(!(await p.evaluate(() => !!document.querySelector('#nav [data-group="biz"]'))), '1. no Business heading for a client with no business');
  await p.evaluate(() => {
    const S = OV.app.state; S.header.fname = 'Daniel'; S.header.sname = 'Marsh'; S.header.meetingDate = '20/11/2026'; S.header.overviewDate = '25/11/2026';
    S.factFind = { facts: { business: { owner: 'Yes', name: 'Marsh Agri (Pty) Ltd', structure: 'Private company (Pty) Ltd', does: 'Farming', hasPartners: 'No', share: '100', loans: 'Yes', assurance: 'Yes', priority: 'Priority', partners: [],
      policies: [{ type: 'Keyman', insurer: 'Discovery', cover: 8000000, premium: 950, paid: 'The business', broker: 'Paul K', notes: '' }], quotes: [{ type: 'Keyman', req: 'Request a quote', keyman: 'Daniel Marsh', role: 'Director', amount: null, basis: '' }] } } };
    S.blocks.group.items.push({ id: 'g1', kind: 'risk', provider: 'Northwind Ltd scheme', statementDate: '30/06/2024', life: { amount: 5800000, endAge: '65' }, sev: { amount: null, endAge: null }, lsd: { amount: null, endAge: null }, ip: { amount: null, endAge: null }, funeral: { amount: 20000, endAge: '65' }, removed: false, st: 'verify', by: 'page', src: { kind: 'group' } });
    OV.app.redraw();
  });
  await p.waitForTimeout(200);
  const nav = await p.evaluate(() => ({ heading: !!document.querySelector('#nav [data-group="biz"]'), btn: (document.querySelector('#nav [data-block="biz:main"]') || {}).innerText || '' }));
  ok(nav.heading && /^Business cover/.test(nav.btn.trim()) && /Marsh Agri \(Pty\) Ltd/.test(nav.btn), '2. a Business heading with its entry Business cover, the business named on its grey line (Studio 3.0, spec 2): ' + nav.btn.replace(/\s+/g, ' '));
  await p.click('#nav [data-block="biz:main"]'); await p.waitForTimeout(200);
  const pg = await p.evaluate(() => document.querySelector('#main').innerText);
  ok(/Private company \(Pty\) Ltd/.test(pg) && /100%/.test(pg) && /Discovery/.test(pg) && /R8,000,000/.test(pg), '3. the page shows the business, the shareholding and the existing keyman policy');
  ok(/Still needed: the schedule of Discovery Keyman/.test(pg) && /the cover amount, the basis of the cover amount/.test(pg), '3. the keyman quote says what is still needed, and the schedule is asked for');
  await p.screenshot({ path: out + '/r28-business.png', clip: { x: 0, y: 0, width: 1440, height: 1000 } });
  await p.evaluate(() => OV.app.go('group')); await p.waitForTimeout(200);
  const fun = await p.evaluate(() => { const r = [...document.querySelectorAll('#main table.grp tr')].filter(x => /^\s*Funeral cover/.test(x.innerText))[0]; return r ? r.innerText.replace(/\s+/g, ' ') : ''; });
  ok(/Funeral cover (?:[\u2713\u2715\u2717?] )?Northwind Ltd scheme(?: \([^)]*\))? R20,000\.00 To age 65 N\/A Statement 30\/06\/2024/.test(fun) && /2024/.test(fun), '4. the group page has the funeral row (Studio 3.0: one of its five benefit rows) with its source and year chip: ' + fun);
  await p.screenshot({ path: out + '/r28-funeral.png', clip: { x: 0, y: 0, width: 1440, height: 700 } });
  const pdf = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))), file = out + '/r28.pdf'; fs.writeFileSync(file, Buffer.from(pdf));
  const all = cp.execFileSync('pdftotext', ['-layout', file, '-']).toString().replace(/\s+/g, ' ');
  ok(/Funeral cover (?:[\u2713\u2715\u2717?] )?Northwind Ltd scheme[^R]* R20,000\.00 To age 65 N\/A Statement 30\/06\/2024 \[2024\]/.test(all), '5. the PDF prints the funeral row');
  await p.click('#btnPresent'); await p.waitForTimeout(300); await p.evaluate(() => OV.present.go('group')); await p.waitForTimeout(200);
  ok(/Funeral cover\s+(?:[\u2713\u2715\u2717?]\s+)?Northwind Ltd scheme(?: \([^)]*\))?\s+R20,000\.00\s+To age 65/.test(await p.evaluate(() => document.querySelector('#pSlide').innerText)), '6. the Presentation\'s group page prints the funeral row');
  await p.evaluate(() => OV.present.close());
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'all pass'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
