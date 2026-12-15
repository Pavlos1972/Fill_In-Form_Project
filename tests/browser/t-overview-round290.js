/* Client Overview Studio 2.9 (the Overview framework rulebook, step 5: the Presentation): the real page with the rulebook's INVENTED client "Marsh, Daniel".
   Screenshots (deviceScaleFactor 2): r29-*. */
const { chromium } = require((process.argv[2]) + '/playwright');
const fs = require('fs'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  await require('./allpages.js')(ctx);          // Studio 3.10.49: a long Presentation page is read on every sub-tab
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  ok(/Version (2\.9|3\.[0123456789](?:\.[123456])?)/.test(await p.evaluate(() => document.body.innerText)), '0. the header says Version 2.9 (3.0 since Studio 3.0)');
  await p.evaluate(() => {
    const S = OV.app.state; S.header.fname = 'Daniel'; S.header.sname = 'Marsh'; S.header.meetingDate = '20/11/2026'; S.header.overviewDate = '25/11/2026';
    S.blocks.policies.items.push({ id: 'p1', insurer: 'BrightRock', policyNo: '700000001', premium: 4850, wr: true, lines: [], removed: false, st: 'verify', by: 'person' });
    const f = OV.store.addQuote(S, 'fna'); Object.assign(f, { number: '120000040', date: '10/12/2025', insurer: 'BrightRock', premium: 10400 });
    S.blocks.group.items.push({ id: 'g2', kind: 'provident', provider: 'Northwind Provident Fund', startDate: '01/07/2020', statementDate: '31/08/2025', value: 210000, employer: 1200, employee: 800, removed: false, st: 'verify' });
    S.factFind = { facts: { business: { owner: 'Yes', name: 'Marsh Agri (Pty) Ltd', structure: 'Private company (Pty) Ltd', share: '100', assurance: 'Yes', partners: [], policies: [{ type: 'Keyman', insurer: 'Discovery', cover: 8000000, premium: 950 }], quotes: [{ type: 'Keyman', req: 'Request a quote', keyman: 'Daniel Marsh' }] } } };
    OV.app.redraw();
  });
  await p.click('#btnPresent'); await p.waitForTimeout(400);
  const front = await p.evaluate(() => ({ text: window.__allText('#pSlide'), heads: [...document.querySelectorAll('#pTabs .ptgh')].map(x => x.textContent) }));
  ok(/WHERE YOU ARE NOW[\s\S]*Needs & shortfall[\s\S]*Your last needs analysis is from 2025; none was done in 2026\./i.test(front.text) && !/R10,400/.test(front.text) && !/R\d/.test(front.text), '1. the front page tells the last needs analysis under Where you are now, in the spec\'s plain sentence, with no premium and no figures (Studio 3.0, spec 15 and Paul\'s answer j)');
  ok(/Marsh Agri \(Pty\) Ltd/.test(front.text), '1. the front page has the Business');
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#pTabs .ptab')].map(t => t.textContent));
  ok(front.heads[0] === 'Where you are now' && front.heads.indexOf('Business') > 0 && tabs[tabs.length - 1] === 'Business' && !tabs.includes('Also in place') && front.heads.indexOf('Business') === front.heads.length - 1, '2. the tabs follow the menu: Where you are now first, Business last (Studio 3.9.2: Also in place is gone, its Medical aid, will & short-term tab is under Where you are now when it holds something): ' + front.heads.join(' | ') + ' / ' + tabs.join(' | '));
  await p.screenshot({ path: out + '/r29-front.png' });
  await p.evaluate(() => OV.present.go('retire')); await p.waitForTimeout(200);
  const ret = await p.evaluate(() => window.__allText('#pSlide'));
  ok(/Retirement and pension \/ provident funds/.test(ret) /* Studio 3.8 (Paul, item 2): renamed */ && /Northwind Provident Fund/.test(ret) && /01\/07\/2020/.test(ret) && /R800\.00 p\.m\./.test(ret) && /R1,200\.00 p\.m\./.test(ret), '3. the Retirement funds slide (Studio 3.0: employee and employer contributions in columns of their own)');
  await p.screenshot({ path: out + '/r29-retirement.png' });
  await p.evaluate(() => OV.present.go('business')); await p.waitForTimeout(200);
  const bz = await p.evaluate(() => window.__allText('#pSlide'));
  ok(/Marsh Agri \(Pty\) Ltd/.test(bz) && /Discovery/.test(bz) && /R8,000,000/.test(bz) && /Keyman/.test(bz) && !/Still needed/i.test(bz), '4. the Business slide (what is still needed is for the adviser: not shown)');
  await p.screenshot({ path: out + '/r29-business.png' });
  await p.evaluate(() => OV.present.go('lastfna')); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const t = window.__allText('#pSlide'); return /Needs & shortfall/.test(t) && /FNA · CP \d+/.test(t) && /Dated 10\/12\/2025/.test(t) && /No 2026 FNA on file; the latest FNA is from 2025/.test(t) && /The needs analysis/.test(t) && !document.querySelector('#pres').classList.contains('onmap'); }), '5. Your last needs analysis opens the Needs & shortfall slide with the FNA as it is (Studio 3.0)');
  await p.evaluate(() => OV.present.close());
  const pdf = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))), file = out + '/r29.pdf'; fs.writeFileSync(file, Buffer.from(pdf));
  const all = cp.execFileSync('pdftotext', ['-layout', file, '-']).toString().replace(/\s+/g, ' ');
  ok(/Retirement and pension \/ provident funds/.test(all) /* Studio 3.8 (Paul, item 2): renamed */ && /Northwind Provident Fund/.test(all) && /31\/08\/2025 \[2025\]/.test(all), '6. the PDF has a Retirement funds page');
  ok(/Marsh Agri \(Pty\) Ltd/.test(all) && /Existing business policies/.test(all) && /R8,000,000/.test(all), '6. the PDF has the Business page');
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'all pass'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
