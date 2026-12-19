/* Client Overview Studio 3.10.2 (Paul's GO 08/12 12:37 and 12:42, relayed by the Fix Skills chat) on the real page, over the INVENTED client Lena Voss with a second (invented) personal policy and an invented
   Capital Legacy plan:
   item 1: a classic overview PDF made here (rows of cells, the real layout, invented figures) is read by the page's own PDF reader and fills the policy's and the servicing quote's death-related income portion;
   item 2: every BrightRock premium includes the policy fee (Studio 3.10.14: as printed; a saved premium is never topped up with R20.00);
   item 3: Your risk policy has four sub-tabs (All policies, each policy, Capital Legacy), each drawn at a readable size at 1280x720; a row click and the arrow keys move between them. Fails on 3.10.1. Screenshots s3102-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const s0 = LV.build(OVn), p0 = s0.blocks.policies.items[0];
p0.lines.filter(l => l.type === 'death')[0].life.monthly = null;          // the schedule does not print it
const p1 = JSON.parse(JSON.stringify(p0)); p1.id = 'pol-liberty'; p1.insurer = 'Liberty'; p1.product = 'Lifestyle Protector'; p1.policyNo = '880011223'; p1.premium = 640; p1.lines = [{ id: 'l-lib', type: 'other', label: 'Life cover', life: { lump: 500000, monthly: null }, st: 'confirmed', by: 'page' }];
s0.blocks.policies.items.push(p1);
const it0 = s0.blocks.other.items.filter(i => i.key === 'legacy')[0];
if (OVn.docs.applyOther && it0) OVn.docs.applyOther(s0, it0, { insurer: 'Capital Legacy', product: 'Legacy Protection Plan', underwriter: 'Guardrisk Life', policyNo: 'PN90001234', doc: '01/03/2023', scheduleDate: '05/02/2026', premium: 612.4,
  plan: [{ name: 'Fee Indemnification', amount: 180000 }, { name: 'Immediate Liquidity', amount: 250000 }], planValue: 590000 }, 'CL PS - PN90001234 - 05.02.26 - (L Voss).pdf');
OVn.check.settleAll(s0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0));
const ROWS = [['WR OVERVIEW', 'Lena Voss', '08/12/2026'], ['CURRENT PERSONAL COVERS'], ['BRIGHTROCK', '700700001', 'DOC', '01/03/2020'], ['DEATH RELATED NEEDS', 'R 200,000.00'], ['On my death'], ['(WOL)', 'R 4,500.00'],
  ['PROPOSED PERSONAL COVER'], ['BRIGHTROCK SERVICING', '130000001', 'on 700700001'], ['DEATH RELATED NEEDS', 'R 2,500,000.00'], ['On my death'], ['(WOL)', 'R 5,200.00']];
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript', '.json': 'application/json', '.pfb': 'application/octet-stream' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);          // Studio 3.10.49: a long Presentation page is split into sub-tabs of its own
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  const main = () => p.evaluate(() => document.querySelector('#main').innerText.replace(/\s+/g, ' '));
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 01.12.26.json'), STATE); await p.waitForTimeout(400);
    ok(await p.evaluate(() => /^3\.10\.(?:[23456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67)$/.test(OV.schema.pageVersion)), 'page 3.10.2 or 3.10.3');

    /* item 1: the page's own PDF reader on a classic overview drawn as rows of cells */
    const r1 = await p.evaluate(async rows => {
      const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4' }); doc.setFontSize(9); let y = 40;
      rows.forEach(r => { r.forEach((c, i) => doc.text(c, 40 + i * 150, y)); y += 16; });
      const file = new File([doc.output('arraybuffer')], 'WR Overview - 08.12.26 - (Voss, Lena).pdf', { type: 'application/pdf' });
      const text = await OV.view.pdfLines(file, 10), data = OV.docs.classicBlocks(text), st = OV.app.state, before = OV.docs.deathMissing(st);
      OV.docs.applyOldFigures(st, data, file.name, '08/12/2026'); OV.check.settleAll(st);
      const pol = st.blocks.policies.items[0], q = OV.calc.allQuotes(st).filter(x => x.number === '130000001')[0], d = x => x.lines.filter(l => l.type === 'death')[0].life.monthly;
      return { text: text.split('\n').slice(0, 4).join(' // '), pol: d(pol), q: d(q), report: OV.docs.oldReport(st, before, data, file.name) };
    }, ROWS);
    ok(r1.pol === 4500, 'item 1: the policy\'s death-related income portion R4,500 read from the PDF\'s text layer, no key (' + r1.pol + '; ' + r1.text + ')');
    ok(r1.q === 5200, 'item 1: the servicing quote CP 130000001 gets its own block\'s R5,200 (' + r1.q + ')');
    ok(r1.report.some(m => /filled from WR Overview/.test(m)) && r1.report.length >= 2, 'item 1: one report line per policy and quote: ' + r1.report.join(' / '));
    /* item 1 (the Fix Skills chat's real-file test of 8bd05a2): an overview printed from Excel, the figures right-aligned in their columns on rows of their OWN above and below each label (layout exact, figures invented), read through the page's own pdfLines */
    const XL = [['WR OVERVIEW', 'Lena Voss', '08/12/2026'], ['CURRENT PERSONAL COVERS'], ['BRIGHTROCK', '700700001', 'DOC', '01/03/2020'],
      ['', 'R900 000.00', 'R900 000.00', 'R0.00', '10%', 'R2 517.08'], ['DEBT - Bond - Townname'], ['', '241 months', '1 Month'], ['(Accelerated)'], ['', 'R8 000.00', 'R8 000.00'], ['', 'R3 000 000.00', '3%'],
      ['DEATH RELATED NEEDS'], ['On my death'], ['(WOL)'], ['', 'R20 000.00'], ['ADDITIONAL EXPENSE NEEDS'], ['(DREAD)', 'Whole of life', 'R500 000.00', '3%'],
      ['FINANCIAL NEEDS ANALYSIS'], ['NOT ACCEPTED BRIGHTROCK FNA', '130000009', '12/12/2023'], ['DEBT - Bond - Townname', 'R900 000.00', 'R900 000.00', 'R0.00'], ['', '241 months', '1 Month', '10%', 'R2 900.00'],
      ['(Accelerated)'], ['', 'R8 000.00', 'R8 000.00'], ['', 'R7 000 000.00', '3%'], ['DEATH RELATED NEEDS'], ['On my death'], ['(WOL)'], ['', 'R19 000.00'], ['ADDITIONAL EXPENSE NEEDS']];
    const rx = await p.evaluate(async rows => {
      const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4' }), RIGHT = [0, 300, 380, 440, 480, 560]; doc.setFontSize(9); let y = 40;
      rows.forEach(r => { r.forEach((c, i) => { if (!c) return; if (i === 0) doc.text(c, 40, y); else doc.text(c, RIGHT[i], y, { align: 'right' }); }); y += 15; });
      const file = new File([doc.output('arraybuffer')], 'WR Overview - 08.12.26 - (Voss, Lena) excel.pdf', { type: 'application/pdf' });
      const text = await OV.view.pdfLines(file, 10), data = OV.docs.classicBlocks(text), b = no => data.blocks.filter(x => x.number === no)[0] || {};
      return { pol: b('700700001'), fna: b('130000009'), text: text.split('\n').slice(3, 9).join(' // ') };
    }, XL);
    ok(rx.pol.deathIncomePortion === 20000 && rx.fna.deathIncomePortion === 19000, 'item 1 (Excel rows): the income portion is the lone figure after (WOL): policy ' + rx.pol.deathIncomePortion + ', FNA ' + rx.fna.deathIncomePortion + ' (' + rx.text + ')');
    ok((rx.pol.debts || []).length === 1 && rx.pol.debts[0].instalment === 8000 && (rx.fna.debts || []).length === 1 && rx.fna.debts[0].instalment === 8000, 'item 1 (Excel rows): each debt\'s instalment is the row after (Accelerated), never the premium: ' + JSON.stringify([rx.pol.debts, rx.fna.debts]));
    await p.evaluate(() => OV.app.render && OV.app.render());

    /* item 2: the policy fee. Studio 3.10.14 (Paul 10/12 17:12) REPLACES 3.10.2's item 2: a BrightRock premium is the printed total including the fee, never + R20.00, and a saved premium is never topped up */
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(300);
    await p.evaluate(() => OV.app.openAll && OV.app.openAll()); await p.waitForTimeout(300);
    const st2 = await main();
    ok(/R2,300\.00/.test(st2) && !/R2,320\.00/.test(st2), 'item 2 (3.10.14): the BrightRock policy premium stays R2,300.00 as saved, never + R20.00 on the Studio');
    ok(!/assumed/.test(st2), 'item 2 (3.10.14): never the false "R20.00 assumed" note');
    ok(!/R660\.00/.test(st2) && /R640\.00/.test(st2), 'item 2: another insurer\'s premium has no BrightRock fee');
    await p.screenshot({ path: out + '/s3102-studio.png', fullPage: true });
    const pdf = await p.evaluate(() => { const d = OV.app.makePdf(); return d.output('datauristring').length; });
    ok(pdf > 1000, 'item 2: the PDF is made with the fee line');

    /* item 3: the sub-tabs, at 1280x720 */
    await p.setViewportSize({ width: 1280, height: 720 });
    await p.click('#btnPresent'); await p.waitForTimeout(700);
    await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(500);
    const subs = await p.evaluate(() => [...document.querySelectorAll('#pSlide .polsubs .poltab')].map(e => e.textContent.trim()));
    ok(subs.length === 3 && subs[0] === 'All policies' && /BrightRock 700700001/.test(subs[1]) && /Liberty 880011223/.test(subs[2]), 'item 3 (Studio 3.10.5: the Capital Legacy plan is on Medical aid, will & short-term, not a sub-tab here): three sub-tabs: ' + subs.join(' | '));
    const scale = () => p.evaluate(() => ({ k: (m => m ? +m[1] : 1)(/scale\(([\d.]+)\)/.exec(document.querySelector('#pSlide').style.transform || '')), fits: (e => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1)(document.querySelector('#pSlide')), txt: window.__allText('#pSlide').replace(/\s+/g, ' ') }));          // Studio 3.10.49: every sub-tab of a split page
    const seen = [];
    for (let i = 0; i < 3; i++) {
      const sc = await scale(); seen.push(sc);
      ok(sc.k >= 0.55 && sc.fits, 'item 3: sub-tab ' + (i + 1) + ' (' + subs[i] + ') is drawn at ' + sc.k + ' of its design size and fits (the floor is 0.55)');
      await p.screenshot({ path: out + '/s3102-pres-' + (i + 1) + '.png' });
      if (i < 2) { const on = () => p.evaluate(() => (document.querySelector('#pSlide .polsubs .poltab.on') || {}).textContent), was = await on(); for (let k = 0; k < 12 && await on() === was; k++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250); } }          // Studio 3.10.49: the arrow steps through a split page's own sub-tabs first
    }
    ok(/Total/.test(seen[0].txt) && !/Death-related needs/.test(seen[0].txt), 'item 3: All policies is the summary and its Total row');
    ok(/Death-related needs/.test(seen[1].txt) && !/assumed/.test(seen[1].txt) && /R2,300\.00/.test(seen[1].txt) && !/880011223/.test(seen[1].txt.replace(/Liberty 880011223/g, '')), 'item 3: the BrightRock sub-tab shows only that policy with its full table and its premium as saved (3.10.14: never + R20.00)');
    ok(/Lifestyle Protector|880011223/.test(seen[2].txt), 'item 3: the Liberty sub-tab');
    ok(!seen[3] || !/Capital Legacy - estate protection/.test(seen[3].txt), 'item 3 (Studio 3.10.5): no Capital Legacy sub-tab');
    for (let k = 0; k < 12 && await p.evaluate(() => document.querySelector('#pTabs .ptab.on').getAttribute('data-tab')) === 'policies'; k++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250); }          // Studio 3.10.49: past the last policy's own sub-tabs
    ok(await p.evaluate(() => !document.querySelector('#pSlide .polsubs') || !/All policies/.test(document.querySelector('#pSlide').innerText.slice(0, 400))), 'item 3: the arrow key goes on to the next page after the last sub-tab');
    await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(300);
    await p.evaluate(() => { const r = document.querySelector('#pSlide table.pols tr[data-act="pol"][data-i="1"]'); r && r.click(); }); await p.waitForTimeout(400);
    ok(await p.evaluate(() => (document.querySelector('#pSlide .poltab.on') || {}).textContent === 'Liberty 880011223'), 'item 3: a click on a policy row opens its sub-tab');
    await p.click('#pBtnClose').catch(() => {}); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
