/* Client Overview Studio 3.0 (docs/OVERVIEW-STUDIO-SPEC.md section 17): the acceptance tests on the real page with the specification's INVENTED client "Marsh, Daniel" (tests/fixtures/daniel-marsh.js).
   The menu, one page layout, the display standard, History never shown, the Servicing change, the Needs page, Update Fact Find (nothing changes until Accept),
   and the PDF and the Presentation in the menu's order. Screenshots (deviceScaleFactor 2): s30-*. */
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
  ok(/Version 3\.[0123456789](?:\.[123456])?/.test(await p.evaluate(() => document.body.innerText)), '0. the header says Version 3.0');
  /* Daniel: the Fact Find is linked (read), then his documents are applied as the reading applies them */
  await p.evaluate(([src, ff]) => {
    const D = JSON.parse(ff), build = (function (FF, POLICY_LINES, CHANGE_LINES, CHANGE_PRINTED, FNA_LINES) { return eval('(' + src + ')'); })(D.FF, D.POLICY_LINES, D.CHANGE_LINES, D.CHANGE_PRINTED, D.FNA_LINES), s = build(window.OV);   /* the fixture's FF is Daniel's Fact Find, not the page's window.FF */
    OV.app.setState(s); OV.app.linkFactFindText(JSON.stringify(D.FF), 'Fact Find (Audio to Text) - 20.11.26 - (Daniel Marsh).json'); OV.app.go('policies');
  }, [DM.build.toString(), JSON.stringify({ FF: DM.FF, POLICY_LINES: DM.POLICY_LINES, CHANGE_LINES: DM.CHANGE_LINES, CHANGE_PRINTED: DM.CHANGE_PRINTED, FNA_LINES: DM.FNA_LINES })]);
  await p.waitForTimeout(400);
  /* 1. the menu */
  const nav = await p.evaluate(() => ({ groups: [...document.querySelectorAll('#nav .sep.grp')].map(e => e.textContent), entries: [...document.querySelectorAll('#nav button.entry .lbl')].map(e => e.textContent), legend: !!document.querySelector('#nav .legend'), subs: document.querySelectorAll('#nav .navsub').length }));
  ok(nav.groups.join('|') === 'Where the client is now|This review|Business', '1. three menu groups: ' + nav.groups.join(' | '));
  /* Studio 3.8 (Paul, item 2): Group risk benefits; Retirement and pension / provident funds */
  ok(nav.entries.join('|') === 'Personal risk policies|Group risk benefits|Investments|Retirement and pension / provident funds|Medical aid, will & short-term|Needs & shortfall|Servicing quotes|New policy quotes|Investments & goals|Business cover', '1. the entries of spec section 2: ' + nav.entries.join(' | '));
  ok(!nav.legend && !nav.subs, '1. no quote-kind sub-lists and no legend');
  await p.screenshot({ path: out + '/s30-policies.png', clip: { x: 0, y: 0, width: 1440, height: 1000 } });
  /* 2 and 3: one page layout, the display standard */
  const pol = await p.evaluate(() => { const m = document.querySelector('#main'); return { title: (m.querySelector('h2') || {}).textContent || '', total: [...m.querySelectorAll('tr')].filter(r => /^\s*Total\b/.test(r.innerText) && !r.closest('tbody[data-comp^="ptot|"]')).length,          /* Studio 3.10.9: each policy card's own Policy total / Total income protected rows sit in its ptot tbody; ONE Total covers row for the page */ text: m.innerText }; });
  ok(/Personal risk policies/.test(pol.title) && pol.total === 1, '2. the policies page has its title and ONE Total row');
  ok(!/Not found/.test(pol.text), '3. no "Not found" in a figure cell on the policies page');
  /* the policy's lines: N/A where a benefit is not part of the need, Standalone by default, the debt's bank */
  await p.evaluate(() => OV.app.openAll && OV.app.openAll()); await p.waitForTimeout(200);
  const lines = await p.evaluate(() => [...document.querySelectorAll('#main tr[data-row^="blocks.policies.items.0.lines"]')].map(r => r.innerText.replace(/\s+/g, ' ') + ' ' + [...r.querySelectorAll('input')].map(i => i.value).join(' ') + ' ' + [...r.querySelectorAll('select')].map(x => x.options[x.selectedIndex] ? x.options[x.selectedIndex].text : '').join(' ')));
  ok(lines.length >= 4, '3. the policy\'s lines are drawn (' + lines.length + ')');
  ok(lines.some(l => /Household/.test(l) && /N\/A/.test(l)) && lines.some(l => /Death/.test(l) && /On death/.test(l)), '3/5. household shows N/A where not part of the need; death-related says "On death"');
  ok(lines.filter(l => /10% fixed/.test(l)).length === 1 && /10% fixed/.test(lines[0]) && lines.some(l => /House - Oakview/.test(l) && /Nedbank/.test(l) && /Accelerated/.test(l)) && lines.some(l => /Standalone/.test(l)), '4. Studio 3.4: the ACI is ONE cell for the whole table (in the first row), every line has a type; the debt carries its name, bank and Accelerated (as the schedule says): ' + lines.join(' || '));
  /* 6. the RA uses the Fact Find's R410,000 (2026), not the 2024 statement */
  await p.evaluate(() => OV.app.go('now:retire')); await p.waitForTimeout(250);
  const ret = await p.evaluate(() => document.querySelector('#main').innerText);
  ok(/Allan Gray/.test(ret) && /R410,000/.test(ret) && /Northwind Provident Fund/.test(ret), '6/9. Retirement funds holds the RA at R410,000 and the provident fund');
  const older = await p.evaluate(() => OV.check.run(OV.app.state, { ran: true }).problems.filter(x => x.id === 'source.older' && /R410,000/.test(x.message) && /R300,000/.test(x.message)).map(x => x.message));
  ok(older.length === 1, '6. the older 2024 statement figure is named in one check, not used: ' + older.join(' / '));
  /* Paul 19:52 (no chat box): the two sources are shown with a button each, and Paul's pick settles it */
  const pk = await p.evaluate(() => [...document.querySelectorAll('#main small.pick button')].map(b => b.textContent));
  ok(pk.length === 2 && pk.some(t => /Use Statement 18\/04\/2024 R300,000\.00/.test(t)) && pk.some(t => /Use Fact Find 20\/11\/2026 R410,000\.00 \(used now\)/.test(t)), '6. the RA shows both values with their sources and a button for each: ' + pk.join(' / '));
  await p.screenshot({ path: out + '/s30-pick.png', clip: { x: 0, y: 0, width: 1440, height: 700 } });
  await p.screenshot({ path: out + '/s30-retire.png', clip: { x: 0, y: 0, width: 1440, height: 900 } });
  await p.click('#main small.pick button:has-text("Use Statement")'); await p.waitForTimeout(250);
  const picked = await p.evaluate(() => { const ra = OV.app.state.blocks.investments.items.filter(i => i.provider === 'Allan Gray')[0]; return { v: ra.gross, st: ra.st + '/' + ra.by, left: document.querySelectorAll('#main small.pick').length, checks: OV.check.run(OV.app.state, { ran: true }).problems.filter(x => x.id === 'source.older').length }; });
  ok(picked.v === 300000 && picked.st === 'confirmed/person' && picked.left === 0 && picked.checks === 0, '6. a click on "Use Statement" puts R300,000 in, marks it checked by Paul, and the amber check goes: ' + JSON.stringify(picked));
  await p.evaluate(() => OV.app.go('investments')); await p.waitForTimeout(200);
  const inv = await p.evaluate(() => document.querySelector('#main').innerText);
  ok(/Coronation/.test(inv) && /Satrix/.test(inv) && !/Allan Gray/.test(inv) && !/Provident/.test(inv), '9. Investments holds the TFSA and the unit trust only');
  await p.evaluate(() => OV.app.go('group')); await p.waitForTimeout(200);
  const grp = await p.evaluate(() => ({ rows: document.querySelectorAll('#main table.grp tbody tr').length, text: document.querySelector('#main').innerText }));
  ok(grp.rows >= 5 && /Funeral/.test(grp.text) && !/Provident Fund/.test(grp.text) && !/Coronation/.test(grp.text), '8. the group page has its benefit rows (incl. Funeral), no investments, no provident fund');
  /* 10. the Servicing change */
  await p.evaluate(() => OV.app.go('review:servicing')); await p.waitForTimeout(250);
  const sv = await p.evaluate(() => document.querySelector('#main').innerText);
  ok(/Servicing change/.test(sv) && /120000002/.test(sv), '10. the quote is a Servicing change (the file name said Serv Increase)');
  ok(/Adds debt House - Riverside/.test(sv) && /Removes debt House - Oakview/.test(sv), '10. What changes lists the added and the removed debt');
  ok(/R6,900,000/.test(sv) && /R12,900,000/.test(sv), '10. the totals are the printed totals');
  /* 11. History never appears */
  ok(!/110000009/.test(sv), '11. the 2025 servicing quote is not on the Servicing page');
  await p.screenshot({ path: out + '/s30-servicing.png', clip: { x: 0, y: 0, width: 1440, height: 1100 } });
  await p.evaluate(() => OV.app.go('review:goals')); await p.waitForTimeout(200);
  ok(!/TF-2025-01/.test(await p.evaluate(() => document.querySelector('#main').innerText)), '11. the 2025 tax-free quote is not on Investments & goals');
  /* 12. Needs & shortfall */
  await p.evaluate(() => OV.app.go('now:needs')); await p.waitForTimeout(200);
  const nd = await p.evaluate(() => document.querySelector('#main').innerText);
  ok(/BrightRock FNA CP 110000001 · 10\/12\/2025 - no 2026 FNA on file, the latest FNA is from 2025/.test(nd), '12. the last FNA is shown with the 2025 sentence');
  ok(/personal risk policies are (never|not) counted/i.test(nd), '12. the shortfall never counts personal risk policies');
  await p.screenshot({ path: out + '/s30-needs.png', clip: { x: 0, y: 0, width: 1440, height: 1000 } });
  /* 13. Studio 3.6 (Paul 03/12/2026): no Update Fact Find button: Save writes what the documents prove into the Fact Find by itself (tests/browser/t-studio36.js); here nothing changes without a Save */
  const ffBefore = await p.evaluate(() => OV.app.ffText);
  ok(!(await p.$('#btnUpdateFF')) && await p.evaluate(() => OV.app.ffText) === ffBefore, '13. no Update Fact Find button; the linked Fact Find is untouched until Save');
  /* 14. the PDF and the Presentation follow the menu order and show nothing the Studio does not */
  const pdf = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))), file = out + '/s30.pdf'; fs.writeFileSync(file, Buffer.from(pdf));
  const all = cp.execFileSync('pdftotext', ['-layout', file, '-']).toString();
  /* Daniel has no New policy quote and nothing shown under Investments & goals (only History), so those pages are left off */
  const order = ['Personal risk policies', 'Group risk benefits', 'Investments', 'Retirement and pension / provident funds', /* Studio 3.8 (Paul, item 2) */ 'Medical aid, will & short-term', 'Needs & shortfall', 'Servicing quotes', 'Business cover'];
  const at = order.map((t, i) => all.search(new RegExp('\\n\\s*' + (i + 1) + '\\. ' + t.replace(/[&.,]/g, m => '\\' + m))));
  ok(at.every(i => i > 0) && at.every((v, i) => !i || v > at[i - 1]), '14. the PDF\'s pages follow the menu order, numbered 1 to 8: ' + at.join(','));
  ok(!/\n\s*\d+\. (New policy quotes|Investments & goals)/.test(all), '14. a page with nothing to show is left off the PDF');
  ok(!/110000009/.test(all) && !/TF-2025-01/.test(all), '11/14. History is not in the PDF');
  ok(!/R0 p\.m\. +N\/A/.test(all) && !/Not found/.test(all), '3. no "Not found" in the PDF');
  await p.click('#btnPresent'); await p.waitForTimeout(400);
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#pTabs .ptab')].map(t => t.textContent));
  ok(tabs.join('|').indexOf('Your risk policy') > 0 && tabs.indexOf('Servicing quotes') > tabs.indexOf('Needs & shortfall') && !tabs.includes('Also in place') && tabs.indexOf('Medical aid, will & short-term') < tabs.indexOf('Needs & shortfall') && tabs[tabs.length - 1] === 'Business', '14. the Presentation tabs follow the menu (Studio 3.9.2: Servicing quotes; Medical aid, will & short-term under Where you are now; no Also in place; Business last): ' + tabs.join(' | '));
  const front = await p.evaluate(() => document.querySelector('#pSlide').innerText);
  ok(!/R\d/.test(front), 'j. no figures on the Presentation\'s front page');
  await p.screenshot({ path: out + '/s30-present.png' });
  let seen = '';
  for (const t of await p.evaluate(() => [...document.querySelectorAll('#pTabs .ptab')].map(x => x.dataset.tab))) { await p.evaluate(id => document.querySelector('#pTabs .ptab[data-tab="' + id + '"]').click(), t); await p.waitForTimeout(150); seen += await p.evaluate(() => document.querySelector('#pSlide').innerText); }
  ok(!/110000009/.test(seen) && !/TF-2025-01/.test(seen), '11/14. History is on no Presentation slide');
  await p.evaluate(() => OV.present.close());
  ok(!errs.length, 'no page errors ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'all pass'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
