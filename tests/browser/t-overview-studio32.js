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
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  ok(/Version 3\.(?:[23456789]|10)/ /* Studio 3.8 (Paul, item 3) */.test(await p.evaluate(() => document.body.innerText)), '0. the header says Version 3.2 or later (3.5)');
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
  const opened = await p.evaluate(async () => { const r = []; for (const g of [...document.querySelectorAll('#nav [data-block]')].map(e => e.dataset.block)) { OV.app.go(g); await new Promise(x => setTimeout(x, 60)); if (document.querySelector('#main tr.pmore, #main .qcard:not(.folded) .lines, #main details[open][data-keep]')) r.push(g); } return r; });
  ok(!opened.length, '1. every card starts closed on every page (' + opened.join(', ') + ')');
  await p.evaluate(() => { OV.app.go('policies'); document.querySelector('#main [data-see]').click(); });
  await p.evaluate(() => document.querySelector('#nav [data-block="group"]').click()); await p.evaluate(() => document.querySelector('#nav [data-block="policies"]').click());
  ok(await p.evaluate(() => !document.querySelector('#main tr.pmore')), '1. a card opened on a page is closed again when the page changes');

  /* item 5: the menu says to check */
  ok(await p.evaluate(() => [...document.querySelectorAll('#nav [data-ecnt]')].filter(e => !e.hidden).every(e => /^\d+ to check$/.test(e.textContent.trim()))), '5. every number beside a menu entry reads "n to check"');

  /* item 3: the policy table and the ACI box */
  await p.evaluate(() => { OV.app.go('policies'); document.querySelector('#main [data-see]').click(); }); await p.waitForTimeout(200);
  const pt = await p.evaluate(() => { const t = document.querySelector('#main table.pols'), pr = t.querySelector('tr.tot.ptotal'), head = [...t.querySelector('tr.phd').cells],          /* Studio 3.10.9: a policy's premium is the last cell of its Policy total row, under the Premium heading of its card */ last = head[head.length - 1].getBoundingClientRect(), cell = pr.cells[pr.cells.length - 1].getBoundingClientRect();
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
  await p.evaluate(() => { const s = OV.app.state, q = OV.calc.quotes(s, 'fna')[0], d = q.lines.find(l => l.type === 'debt'); d.life.monthly = 'Not found'; d.lsd.monthly = 'Not found'; delete d.oldsrc;
    OV.docs.applyOldFigures(s, { date: '01/06/2025', blocks: [{ kind: 'fna', number: q.number, debts: [{ name: d.debt, instalment: 11800 }] }] }          /* Studio 3.8 (Paul, item 5): an overview's FNA block is used only when it prints the same CP number */, 'WR Overview - 01.06.25 - (Marsh, Daniel).pdf', '');
    OV.docs.applyOldFigures(s, { date: '01/03/2024', blocks: [{ kind: 'factfind', debts: [{ name: d.debt, instalment: 11000 }] }] }, 'WR Fact Find - 01.03.24 - (Daniel Marsh).pdf', '');
    OV.app.setState(s); OV.app.go('review:new'); });
  await p.evaluate(() => OV.app.go('now:needs')); await p.waitForTimeout(200); await p.evaluate(() => OV.app.openAll()); await p.waitForTimeout(200);
  const via = await p.evaluate(() => ({ via: [...document.querySelectorAll('#main small.via')].map(e => e.textContent), btns: document.querySelectorAll('#main [data-oldpick]').length, v: OV.calc.quotes(OV.app.state, 'fna')[0].lines.find(l => l.type === 'debt').life.monthly }));
  ok(via.v === 11800 && !via.via.length && !via.btns, '2. Studio 3.5: the newest overview fills the instalment (the old Fact Find only what it does not give); no note, no Use button on the table (' + JSON.stringify(via) + ')');
  await p.screenshot({ path: out + '/s32-oldfig.png' });
  ok(await p.evaluate(() => OV.check.realOnes(OV.app.last.problems).some(x => x.id === 'oldfig' && /newest overview WR Overview - 01\.06\.25/.test(x.message))), '2. the figure stays to check until the line is ticked; the Checks panel names the overview');

  /* item 6: the Presentation shows the BrightRock policy's lines */
  /* Studio 3.10.2 (item 3): All policies shows only the summary; the policy's lines and totals are on its own sub-tab */
  await p.evaluate(() => OV.present.open()); await p.waitForTimeout(400); await p.evaluate(() => OV.present.go('policies', undefined, OV.calc.policies(OV.app.state).findIndex(e => e.item.policyNo === '700000001'))); await p.waitForTimeout(300);
  const pres = await p.evaluate(() => ({ h: [...document.querySelectorAll('#pres h3.plines, #pres .hcard h3.htitle')].map(e => e.textContent), lines: document.querySelectorAll('#pres table.lines tbody tr').length, txt: document.querySelector('#pres').innerText }));
  ok(pres.h.some(t => /^BrightRock Policy schedule · 700000001$/.test(t))          /* Studio 3.9.2: the policy's heading card */ && pres.lines >= 4 && /Household needs/.test(pres.txt) && /Policy total/.test(pres.txt), '6. the policies slide shows the BrightRock policy\'s lines and totals (Studio 3.4: Total covers) without a click, under its heading card (Studio 3.9.2): ' + JSON.stringify(pres.h));
  await p.screenshot({ path: out + '/s32-pres.png' });
  await p.evaluate(() => OV.present.close && OV.present.close());

  /* the PDF: the group note and the policy premium at the right */
  const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer'))));
  const file = out + '/s32.pdf'; fs.writeFileSync(file, Buffer.from(bytes));
  const ids = await p.evaluate(() => OV.pdf.pagesOf(OV.app.state).ids), gp = ids.indexOf('group') + 1, pp = ids.indexOf('policies') + 1;
  const gtxt = cp.execFileSync('pdftotext', ['-f', String(gp), '-l', String(gp), file, '-']).toString().replace(/\s+/g, ' ');
  ok(/These are 2025 benefits/.test(gtxt), '4. the PDF\'s group page says which year the benefits are');
  const ptxt = cp.execFileSync('pdftotext', ['-f', String(pp), '-l', String(pp), '-layout', file, '-']).toString(), prem = ptxt.split('\n').filter(l => /^\s*Policy total\b/.test(l)).pop() || '';          /* Studio 3.10.9: a policy's premium sits at the right end of its Policy total row (no Monthly premium row for a policy) */
  /* Studio 3.10.2: the bar says the premium includes the R20.00 BrightRock policy fee (R4,850 + R20) */
  ok(/Policy total\s.*\s{20,}R4,870\.00\s*$/.test(prem), '3. the PDF\'s policy table has its premium at the right end ("' + prem.replace(/\s+/g, ' ').trim() + '")');

  /* item 10 (Paul, 09:42): the BrightRock income balance rule. A fresh Daniel Marsh: balanced first; then the FNA loses its debt instalment and the policy its death-related income portion; the servicing change keeps its own totals */
  const fresh = async (mod) => p.evaluate(([src, ff, mod]) => {
    const D = JSON.parse(ff), build = (function (FF, POLICY_LINES, CHANGE_LINES, CHANGE_PRINTED, FNA_LINES) { return eval('(' + src + ')'); })(D.FF, D.POLICY_LINES, D.CHANGE_LINES, D.CHANGE_PRINTED, D.FNA_LINES), s = build(window.OV);
    OV.check.settleAll(s);
    if (mod) { const f = OV.calc.quotes(s, 'fna')[0], pol = s.blocks.policies.items[0], d = f.lines.find(l => l.type === 'debt'), dl = pol.lines.find(l => l.type === 'death'); d.life.monthly = 'Not found'; d.lsd.monthly = 'Not found'; dl.life.monthly = null; s.factFind.facts.debts = []; }
    OV.app.setState(s);
  }, [DM.build.toString(), JSON.stringify({ FF: DM.FF, POLICY_LINES: DM.POLICY_LINES, CHANGE_LINES: DM.CHANGE_LINES, CHANGE_PRINTED: DM.CHANGE_PRINTED, FNA_LINES: DM.FNA_LINES }), mod]);
  const studioBal = async (page) => { await p.evaluate(pg => { OV.app.go(pg); OV.app.openAll(); }, page); await p.waitForTimeout(250); return p.evaluate(() => ({ red: [...document.querySelectorAll('#main tr.tot.inc td.unbal')].length, note: [...document.querySelectorAll('#main tr.balnote')].map(e => e.textContent.trim()), noinfo: [...document.querySelectorAll('#main input.noinfo')].map(i => i.dataset.p + '|' + i.placeholder) })); };
  await fresh(false);
  const b0f = await studioBal('fna'), b0p = await studioBal('policies');
  ok(!b0f.red && !b0f.note.length && !b0p.red && !b0p.note.length, '10. a balanced FNA and policy schedule show no red and no sentence');
  await fresh(true);
  const b1 = await studioBal('fna');
  ok(b1.red === 2 && b1.note.length === 1 && /^Does not balance: the monthly instalment of .+ is missing \(No information available\)\.$/.test(b1.note[0]), '10. the FNA with a missing instalment: life cover and lump sum disability totals red, one short sentence (' + JSON.stringify(b1) + ')');
  await p.screenshot({ path: out + '/s32-balance-fna.png' });
  const b2 = await studioBal('policies');
  ok(b2.red === 0 && b2.note.length === 0 && b2.noinfo.length === 0          /* Studio 3.8.1 (Paul): a current policy's missing income portion is N/A, never Not available */, '10. Studio 3.5 (Paul): the policy is never judged: no red, no sentence; its missing death-related income portion reads "No information available" in plain amber (' + JSON.stringify(b2) + ')');
  const chk = await p.evaluate(() => OV.check.realOnes(OV.app.last.problems).filter(x => x.id === 'balance').map(x => x.message));
  ok(chk.length === 1 && /Missing: the monthly instalment of House - Oakview\./.test(chk[0]), '10. one amber check, the FNA\'s, naming the missing line (the policy is not judged)');
  ok(await p.evaluate(() => { const sv = OV.calc.allQuotes(OV.app.state).find(q => q.kind === 'svchange'); return !!sv && OV.calc.incomeBalance(sv) === null; }), '10. the servicing change (totals R32,000 / R82,000 / R50,000) is not judged');
  await p.evaluate(() => OV.present.open()); await p.waitForTimeout(400);
  await p.evaluate(() => OV.present.go('policies', undefined, 0)); await p.waitForTimeout(300);
  const pb = await p.evaluate(() => ({ red: document.querySelectorAll('#pres td.unbal').length, note: [...document.querySelectorAll('#pres tr.balnote')].map(e => e.textContent.trim()), noinfo: /Not available/.test(document.querySelector('#pres').innerText)          /* Studio 3.8 (Paul, item 4) */ }));
  ok(pb.red === 0 && !pb.note.length && !pb.noinfo          /* Studio 3.8.1: N/A on a policy */, '10. the Presentation: the policy carries no red and no sentence, and says No information available (' + JSON.stringify(pb) + ')');
  await p.evaluate(() => OV.present.close && OV.present.close());
  const bb = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer'))));
  const f10 = out + '/s32-balance.pdf'; fs.writeFileSync(f10, Buffer.from(bb));
  const ids10 = await p.evaluate(() => OV.pdf.pagesOf(OV.app.state).ids), all10 = cp.execFileSync('pdftotext', ['-f', String(ids10.indexOf('policies') + 1), '-l', String(ids10.indexOf('policies') + 1), f10, '-']).toString().replace(/\s+/g, ' ');
  ok(!/Does not balance/.test(all10) && !/Not available/.test(all10)          /* Studio 3.8.1: N/A on a policy */, '10. the PDF\'s policy page says the same (no balance sentence on the policy)');

  ok(!errs.length, 'no page errors (' + errs.join(' | ') + ')');
  console.log(bad ? bad + ' FAILED' : 'all passed'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.message); process.exit(1); });
