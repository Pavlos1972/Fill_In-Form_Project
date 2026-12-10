/* Client Overview Studio 3.1: the 13 faults of the audit of 3.0 (Paul's word, 01/12/2026), on the real page with the INVENTED client "Marsh, Daniel" (tests/fixtures/daniel-marsh.js).
   One count of "to check" everywhere, no bars or stray lines in the menu, the policy totals rows on all three, two decimals, no cut text at 1440 px, the Presentation's row and note, and the schedule date.
   Run against the released 3.0 it fails. Screenshots (deviceScaleFactor 2): s31-*. */
const { chromium } = require((process.argv[2]) + '/playwright');
const fs = require('fs'), cp = require('child_process'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const DM = require(path.join(__dirname, '..', 'fixtures', 'daniel-marsh.js'));
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  ok(/Version 3\.[123456789]/ /* Studio 3.8 (Paul, item 3) */.test(await p.evaluate(() => document.body.innerText)), '0. the header says Version 3.1 or later (3.5)');
  await p.evaluate(([src, ff]) => {
    const D = JSON.parse(ff), build = (function (FF, POLICY_LINES, CHANGE_LINES, CHANGE_PRINTED, FNA_LINES) { return eval('(' + src + ')'); })(D.FF, D.POLICY_LINES, D.CHANGE_LINES, D.CHANGE_PRINTED, D.FNA_LINES), s = build(window.OV);
    OV.check.settleAll(s); OV.app.setState(s); OV.app.linkFactFindText(JSON.stringify(D.FF), 'Fact Find (Audio to Text) - 20.11.26 - (Daniel Marsh).json'); OV.app.go('policies'); OV.app.openAll();
  }, [DM.build.toString(), JSON.stringify({ FF: DM.FF, POLICY_LINES: DM.POLICY_LINES, CHANGE_LINES: DM.CHANGE_LINES, CHANGE_PRINTED: DM.CHANGE_PRINTED, FNA_LINES: DM.FNA_LINES })]);
  await p.waitForFunction(() => ![...document.querySelectorAll('#nav .prog')].some(e => !e.hidden && /checking|reading|searching/.test(e.className)), null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(300);

  /* fault 2: one count */
  const n = await p.evaluate(() => ({ prog: +document.querySelector('#sVerify').textContent.trim(), checks: parseInt(document.querySelector('#checks summary').textContent, 10), menu: [...document.querySelectorAll('#nav [data-ecnt]')].reduce((a, e) => a + (e.hidden ? 0 : (parseInt(e.textContent, 10) || 0)), 0) }));
  ok(n.prog > 0 && n.prog === n.checks && n.checks === n.menu, '2. Progress, Checks and the menu count the same (' + JSON.stringify(n) + ')');
  /* Studio 3.10.2: the policy's premium now includes the R20.00 BrightRock fee (R4,870 against the Fact Find's R4,850), so the policy row is amber; its compact status badge in the summary row (class short) reads "to check" by design: the format rule is for the full chips */
  ok(await p.evaluate(() => [...document.querySelectorAll('#main .badge.verify:not(.short)')].every(e => /^To check: .+ - .+/.test(e.textContent.trim()))), '2. every amber chip reads "To check: <what> - <where>"');
  ok(await p.evaluate(() => document.querySelectorAll('#main [data-tickfor] , #main .tick, #main .tickok, #main .bk-wr').length > 0), '2. a schedule line that agrees is a green tick (Studio 3.5.3: the broker mark is .bk)');
  /* faults 3 and 4 */
  ok(await p.evaluate(() => ![...document.querySelectorAll('#nav .prog')].some(e => !e.hidden && e.checkVisibility() && /done|checked/.test(e.className + ' ' + (e.dataset.prog || '')))), '3. no green bar under a menu entry');
  const stray = await p.evaluate(async () => { const bad = []; for (const g of [...document.querySelectorAll('#nav [data-block]')].map(e => e.dataset.block)) { OV.app.go(g); await new Promise(r => setTimeout(r, 60)); const c = document.querySelector('#main').cloneNode(true); c.querySelectorAll('select, option').forEach(e => e.remove()); const t = c.textContent; if (/Not requested|No shortfall quote requested|No comparative quotes/.test(t)) bad.push(g); } return bad; });
  ok(!stray.length, '4. no stray line under a page title (' + stray.join(', ') + ')');

  /* faults 1, 5, 7, 13b on the Studio's policy page */
  await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); }); await p.waitForTimeout(250);
  const pol = await p.evaluate(() => document.querySelector('#main').innerText);
  ok(/Total covers/.test(pol) && /Total income protected/.test(pol) && /Monthly premium/.test(pol), '1. the policy table has its three totals rows (Studio 3.4: Total covers)');
  ok(/BrightRock 700000001/.test(pol), '5. the trade name and number');
  ok(/Schedule date not printed|Schedule \d\d\/\d\d\/\d{4}/.test(pol) && !/\(read /.test(pol), '13b. the schedule\'s own date (never the date it was read)');
  await p.screenshot({ path: out + '/s31-policies.png' });

  /* fault 10: nothing cut at 1440 px */
  const cut = await p.evaluate(async () => { const bad = []; for (const g of [...document.querySelectorAll('#nav [data-block]')].map(e => e.dataset.block)) { OV.app.go(g); OV.app.openAll(); await new Promise(r => setTimeout(r, 80)); document.querySelectorAll('#main input, #main textarea').forEach(e => { if (!e.checkVisibility() || e.type === 'checkbox') return; if (e.tagName === 'INPUT' ? e.scrollWidth > e.clientWidth + 1 : e.scrollHeight > e.clientHeight + 2) bad.push(g + ':' + (e.value || '').slice(0, 30)); }); } return bad; });
  ok(!cut.length, '10. no figure or word cut at 1440 px (' + cut.slice(0, 6).join(' | ') + ')');

  /* fault 9 and 6 */
  await p.evaluate(() => OV.app.go('now:retire')); await p.waitForTimeout(150);
  const ret = await p.evaluate(() => document.querySelector('#main').innerText);
  ok(/POI needed/.test(ret) && !/R0(\.00)? p\.m\.\s*POI needed/.test(ret), '9. the retirement total says POI needed, never R0 p.m. POI needed');
  ok(!/Not found/.test(await p.evaluate(() => document.body.innerText)) && !/\bfactfind\b/.test(await p.evaluate(() => [...document.querySelectorAll('#main select option:checked')].map(o => o.textContent).join(' '))), '6. never "Not found", never "factfind" on the screen');

  /* the PDF: totals rows, two decimals, the schedule date */
  const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer'))));
  const file = out + '/s31.pdf'; fs.writeFileSync(file, Buffer.from(bytes));
  const ids = await p.evaluate(() => OV.pdf.pagesOf(OV.app.state).ids), pg = ids.indexOf('policies') + 1;
  const txt = cp.execFileSync('pdftotext', ['-f', String(pg), '-l', String(pg), '-layout', file, '-']).toString();
  ok(/Total covers/.test(txt) && /Total income protected/.test(txt), '1. the PDF\'s policy table has its totals rows (Studio 3.4: Total covers)');
  ok(/R[\d,]+\.\d\d/.test(txt) && !/Premium[\s\S]{0,400}R\d[\d,]*\s*$/m.test(txt.split(/\n\s*Total\s/)[0] || ''), '7. the PDF\'s premiums have two decimals (Studio 3.4: the summary rows, up to their Total row)');
  ok(/BrightRock 700000001/.test(txt) && /Schedule\s+date\s+not\s+printed|Schedule\s+\d\d\/\d\d\/\d{4}/.test(cp.execFileSync('pdftotext', ['-f', String(pg), '-l', String(pg), file, '-']).toString().replace(/\s+/g, ' ')), '5 / 13b. the PDF\'s policy row: name and number, the schedule\'s date');
  const all = cp.execFileSync('pdftotext', ['-layout', file, '-']).toString();
  ok(!/Not found|Other broker|\bfactfind\b/.test(all), '6 / 11. the PDF never says Not found, Other broker or factfind');

  /* the Presentation */
  await p.evaluate(() => OV.present.open()); await p.waitForTimeout(500);
  ok(await p.evaluate(() => { const e = document.querySelector('#pKpState'); return !e || !e.checkVisibility(); }), '12. no adviser note about the key points file');
  await p.evaluate(() => OV.present.go('policies', undefined, 0)); await p.waitForTimeout(300);
  const ps = await p.evaluate(() => document.querySelector('#pres').innerText);
  ok(/Total covers|Policy total/.test(ps) && /Total income protected/.test(ps) && await p.evaluate(() => { const r = document.querySelector('#pres tr.tot.ptotal'); return !!r && /R[\d,]+\.\d\d/.test(r.cells[r.cells.length - 1].innerText); }), '1. the Presentation\'s policy has its totals rows (Studio 3.4: Total covers; Studio 3.10.9: a policy\'s premium in its Policy total row)');
  await p.evaluate(() => { OV.present.go('map'); OV.present.go('policies'); }); await p.waitForTimeout(250);
  const pl = await p.evaluate(() => document.querySelector('#pres').innerText);
  ok(!/\bDOC\b/.test(pl) && /BrightRock 700000001/.test(pl), '12. the policy row says Start, never DOC, with the trade name and number');
  const abiP = await p.evaluate(() => [...document.querySelectorAll('#pres td[data-pil=abi]')].map(c => c.innerText.trim()).filter(x => /%/.test(x)));
  ok(abiP.length && abiP.every(x => /\d+%/.test(x) && !/\//.test(x) && new Set(x.split(/\s+/)).size === x.split(/\s+/).length), '8. the Presentation\'s policy row shows its ABI values, each once (Studio 3.10.12, golden audit G: no "5% / 5%" list): ' + JSON.stringify(abiP));          // Studio 3.2 showed the list with slashes
  await p.screenshot({ path: out + '/s31-pres-policies.png' });
  await p.evaluate(() => OV.present.go('other')); await p.waitForTimeout(250);
  ok(!/Other broker/.test(await p.evaluate(() => document.querySelector('#pres').innerText)), '11. Another broker, never Other broker');

  ok(!errs.length, 'no page errors (' + errs.join(' | ') + ')');
  console.log(bad ? bad + ' FAILED' : 'all passed'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
