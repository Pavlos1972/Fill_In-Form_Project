/* Client Overview Studio 3.2: Paul's nine items found on a real client in 3.1 (2 December), on the real page with the INVENTED client "Marsh, Daniel" (tests/fixtures/daniel-marsh.js).
   Cards closed, missing figures from old documents (with the Use buttons and an Excel overview read in the page), the policy table, the ACI box, group benefits with their year, "to check" in the menu,
   the Presentation's lines, the Client details cards, the Keyman row. Run against the released 3.1 it fails. Screenshots (deviceScaleFactor 2): s32-*. */
const { chromium } = require((process.argv[2]) + '/playwright');
const fs = require('fs'), cp = require('child_process'), path = require('path'), zlib = require('zlib');
const dir = process.argv[3], out = process.argv[4];
const DM = require(path.join(__dirname, '..', 'fixtures', 'daniel-marsh.js'));
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
/* a tiny old overview in Excel (.xlsx), invented figures */
function xlsx() {
  const files = { 'xl/sharedStrings.xml': '<sst><si><t>Home loan</t></si><si><t>Instalment</t></si></sst>', 'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row><c t="s"><v>0</v></c><c t="s"><v>1</v></c><c><v>11500</v></c></row></sheetData></worksheet>' };
  const parts = [], central = []; let off = 0;
  Object.keys(files).forEach(name => { const raw = Buffer.from(files[name]), comp = zlib.deflateRawSync(raw), nm = Buffer.from(name), lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nm.length, 26); parts.push(lh, nm, comp);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42); central.push(ch, nm); off += 30 + nm.length + comp.length; });
  const cd = Buffer.concat(central), eo = Buffer.alloc(22); eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(2, 8); eo.writeUInt16LE(2, 10); eo.writeUInt32LE(cd.length, 12); eo.writeUInt32LE(off, 16);
  return Array.from(Buffer.concat(parts.concat([cd, eo])));
}
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  ok(/Version 3\.2/.test(await p.evaluate(() => document.body.innerText)), '0. the header says Version 3.2');
  await p.evaluate(([src, ff]) => {
    const D = JSON.parse(ff), build = (function (FF, POLICY_LINES, CHANGE_LINES, CHANGE_PRINTED, FNA_LINES) { return eval('(' + src + ')'); })(D.FF, D.POLICY_LINES, D.CHANGE_LINES, D.CHANGE_PRINTED, D.FNA_LINES), s = build(window.OV);
    OV.check.settleAll(s); OV.app.setState(s); OV.app.linkFactFindText(JSON.stringify(D.FF), 'Fact Find (Audio to Text) - 20.11.26 - (Daniel Marsh).json');
  }, [DM.build.toString(), JSON.stringify({ FF: DM.FF, POLICY_LINES: DM.POLICY_LINES, CHANGE_LINES: DM.CHANGE_LINES, CHANGE_PRINTED: DM.CHANGE_PRINTED, FNA_LINES: DM.FNA_LINES })]);
  await p.waitForTimeout(400);

  /* item 7: Client details */
  const cd = await p.evaluate(() => ({ cards: document.querySelectorAll('#main .ccard').length, boxes: [...document.querySelectorAll('#main input[data-p^="header."], #main select[data-p^="header."]')].map(i => i.dataset.p) }));
  ok(cd.cards === 2 && cd.boxes.length === 7 && !cd.boxes.some(k => /netIncome|grossIncome|disabilityAge|sevRequest|premiumBudget/.test(k)), '7. Client details: two cards, seven boxes (' + cd.boxes.join(', ') + ')');
  await p.screenshot({ path: out + '/s32-client.png' });

  /* item 1: every card closed, on every page */
  const opened = await p.evaluate(async () => { const r = []; for (const g of [...document.querySelectorAll('#nav [data-block]')].map(e => e.dataset.block)) { OV.app.go(g); await new Promise(x => setTimeout(x, 60)); if (document.querySelector('#main tbody.dtl, #main .qcard:not(.folded) .lines, #main details[open][data-keep]')) r.push(g); } return r; });
  ok(!opened.length, '1. every card starts closed on every page (' + opened.join(', ') + ')');
  await p.evaluate(() => { OV.app.go('policies'); document.querySelector('#main [data-see]').click(); });
  await p.evaluate(() => document.querySelector('#nav [data-block="group"]').click()); await p.evaluate(() => document.querySelector('#nav [data-block="policies"]').click());
  ok(await p.evaluate(() => !document.querySelector('#main tbody.dtl')), '1. a card opened on a page is closed again when the page changes');

  /* item 5: the menu says to check */
  ok(await p.evaluate(() => [...document.querySelectorAll('#nav [data-ecnt]')].filter(e => !e.hidden).every(e => /^\d+ to check$/.test(e.textContent.trim()))), '5. every number beside a menu entry reads "n to check"');

  /* item 3: the policy table and the ACI box */
  await p.evaluate(() => { OV.app.go('policies'); document.querySelector('#main [data-see]').click(); }); await p.waitForTimeout(200);
  const pt = await p.evaluate(() => { const t = document.querySelector('#main table.lines'), pr = t.querySelector('tr.tot.prem'), head = [...t.querySelectorAll('thead th')], last = head[head.length - 1].getBoundingClientRect(), cell = pr.cells[pr.cells.length - 1].getBoundingClientRect();
    return { right: Math.round(cell.right) === Math.round(last.right), aci: document.querySelectorAll('#main .qcard input.aci1').length, aciV: (document.querySelector('#main .qcard input.aci1') || {}).value, pctBox: !!document.querySelector('#main .qcard input[data-p$=".aci"]'), points: !!document.querySelector('#main .qcard textarea[data-p$=".aciPoints"]') }; });
  ok(pt.right, '3. the policy\'s Monthly premium sits at the right end of its table');
  ok(pt.aci === 1 && pt.aciV === '10% fixed' && !pt.pctBox && !pt.points, '3. one ACI box on the policy ("' + pt.aciV + '"), no percentage or short-points box');
  await p.screenshot({ path: out + '/s32-policy.png' });

  /* item 4: group benefits with their year */
  await p.evaluate(() => OV.app.go('group')); await p.waitForTimeout(150);
  ok(/These are 2025 benefits/.test(await p.evaluate(() => (document.querySelector('#main .yearnote') || {}).textContent || '')) && await p.evaluate(() => !!document.querySelector('#main table')), '4. the group page shows the 2025 statement with a plain note of its year');

  /* item 9: the Keyman row */
  await p.evaluate(() => OV.app.go('biz:main')); await p.waitForTimeout(150);
  const biz = await p.evaluate(() => document.querySelector('#main').innerText);
  ok(/Keyman/.test(biz) && !/Other broker/.test(biz) && /Another broker/.test(biz), '9. the Keyman row says Another broker');

  /* item 2: a missing instalment from two old documents; the Excel one read in the page */
  const text = await p.evaluate(async (bytes) => OV.docs.xlsxText(new Uint8Array(bytes), u8 => new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()), xlsx());
  ok(text === 'Home loan | Instalment | 11500', '2. an old overview in Excel is read in the page as text ("' + text + '")');
  await p.evaluate(() => { const s = OV.app.state, q = OV.calc.quotes(s, 'fna')[0], d = q.lines.find(l => l.type === 'debt'); d.life.monthly = 'Not found';
    OV.docs.applyOldFigures(s, { date: '01/03/2024', debts: [{ name: d.debt, instalment: 11000 }] }, 'Client Overview - 2024.xlsx', '');
    OV.docs.applyOldFigures(s, { date: '01/06/2025', debts: [{ name: d.debt, instalment: 11800 }] }, 'Fact Find (Audio to Text) - 01.06.25 - (Daniel Marsh).pdf', '');
    OV.check.settleAll(s); OV.app.setState(s); OV.app.go('review:new'); });
  await p.evaluate(() => OV.app.go('now:needs')); await p.waitForTimeout(200); await p.evaluate(() => OV.app.openAll()); await p.waitForTimeout(200);
  const via = await p.evaluate(() => ({ via: [...document.querySelectorAll('#main small.via')].map(e => e.textContent).filter(t => /old/.test(t)), btns: [...document.querySelectorAll('#main [data-oldpick]')].map(e => e.textContent) }));
  ok(via.via.some(t => /from the old Fact Find, 01\/06\/2025/.test(t)) && via.btns.length === 2, '2. the newest old document fills the instalment and says so; two Use buttons (' + via.btns.join(' | ') + ')');
  await p.screenshot({ path: out + '/s32-oldfig.png' });
  await p.evaluate(() => [...document.querySelectorAll('#main [data-oldpick]')].find(e => /11,000/.test(e.textContent)).click()); await p.waitForTimeout(200);
  ok(await p.evaluate(() => { const d = OV.calc.quotes(OV.app.state, 'fna')[0].lines.find(l => l.type === 'debt'); return d.life.monthly === 11000 && /Client Overview - 2024\.xlsx/.test(d.via['life.monthly']); }), '2. Use takes the other old document\'s figure');
  ok(await p.evaluate(() => OV.check.realOnes(OV.app.last.problems).some(x => x.id === 'oldfig')), '2. the figure stays to check until the line is ticked');

  /* item 6: the Presentation shows the BrightRock policy's lines */
  await p.evaluate(() => OV.present.open()); await p.waitForTimeout(400); await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(300);
  const pres = await p.evaluate(() => ({ h: [...document.querySelectorAll('#pres h3.plines')].map(e => e.textContent), lines: document.querySelectorAll('#pres table.lines tbody tr').length, txt: document.querySelector('#pres').innerText }));
  ok(pres.h.some(t => /BrightRock 700000001/.test(t)) && pres.lines >= 4 && /Household needs/.test(pres.txt) && /Total lump sum/.test(pres.txt), '6. the policies slide shows the BrightRock policy\'s lines and totals without a click');
  await p.screenshot({ path: out + '/s32-pres.png' });
  await p.evaluate(() => OV.present.close && OV.present.close());

  /* the PDF: the group note and the policy premium at the right */
  const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer'))));
  const file = out + '/s32.pdf'; fs.writeFileSync(file, Buffer.from(bytes));
  const ids = await p.evaluate(() => OV.pdf.pagesOf(OV.app.state).ids), gp = ids.indexOf('group') + 1, pp = ids.indexOf('policies') + 1;
  const gtxt = cp.execFileSync('pdftotext', ['-f', String(gp), '-l', String(gp), file, '-']).toString().replace(/\s+/g, ' ');
  ok(/These are 2025 benefits/.test(gtxt), '4. the PDF\'s group page says which year the benefits are');
  const ptxt = cp.execFileSync('pdftotext', ['-f', String(pp), '-l', String(pp), '-layout', file, '-']).toString(), prem = ptxt.split('\n').filter(l => /Monthly premium/.test(l)).pop() || '';
  ok(/Monthly premium\s{20,}R4,850\.00\s*$/.test(prem), '3. the PDF\'s policy table has its premium at the right end ("' + prem.replace(/\s+/g, ' ').trim() + '")');

  ok(!errs.length, 'no page errors (' + errs.join(' | ') + ')');
  console.log(bad ? bad + ' FAILED' : 'all passed'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
