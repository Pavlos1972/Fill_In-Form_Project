/* Client Overview Studio 3.10.18 (the Fix Skills chat, Paul's GO 11/12 13:43 and 13:52) on the real page: (q) a benefit increase printed as words ("CPI p.a.") shows in the ABI cell of the Studio and of the Presentation,
   inside its column (rule 34: where it sits is measured), never blank or "Not on document"; (l) an investment read from a welcome letter shows "Not on file" for its value and the letter's line; (p) the sync bar names the date and
   the file. Invented client ("Client Example"), invented insurer and numbers. Fails on 3a77cf7 (3.10.17). */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } }); await require('./answer-type.js')(ctx);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/overview.html'); await p.waitForTimeout(400);
  await p.evaluate(() => {
    const S = OV.app.state; S.header.fname = 'Client'; S.header.sname = 'Example'; S.header.overviewDate = '11/12/2026';
    S.blocks.policies.items.push({ id: 'q1', ffKey: null, notInFF: true, wr: null, insurer: 'Example Life', product: 'Classic Life Plan', policyNo: '4000000003', doc: '01/03/2020', broker: '', premium: 900, aci: null, aciText: 'Age rated', abi: null, abiText: 'CPI p.a.', ipAge: 65, benefits: {}, cession: null,
      lines: [{ id: 'l1', type: 'other', label: 'Life Cover', life: { lump: 1000000, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, st: 'verify', by: 'page', src: { kind: 'schedule', file: 'EL PS - 4000000003.pdf' } }],
      cmp: null, st: 'verify', by: 'page', src: { kind: 'schedule', file: 'EL PS - 4000000003.pdf' }, removed: false });
    S.blocks.investments.items.push({ id: 'let1', ffKey: null, notInFF: true, wr: null, provider: 'Example Life', product: 'Focus Endowment Plan', policyNo: '81234567', valueDate: null, valueSource: { kind: 'letter', date: '15/03/2019', file: 'Welcome Letter - 81234567.pdf', page: null }, gross: null, penalty: null, returnRate: null, aci: null, monthly: 1500, startDate: '01/04/2019', premiumTerm: 'to 01/04/2034', escalation: '10% p.a.', letter: { file: 'Welcome Letter - 81234567.pdf', date: '15/03/2019' }, st: 'verify', by: 'page', src: { kind: 'letter', file: 'Welcome Letter - 81234567.pdf' }, removed: false });
    OV.app.redraw(); OV.app.go('policies'); OV.app.openAll && OV.app.openAll();
  });
  await p.waitForTimeout(500);
  const cell = await p.evaluate(() => {
    const w = [...document.querySelectorAll('#main .abiw')].find(e => /CPI p\.a\./.test(e.textContent)); if (!w) return null;
    const td = w.closest('td'), r = w.getBoundingClientRect(), c = td.getBoundingClientRect(), hs = [...document.querySelectorAll('#main th')].filter(h => /^ABI$/.test(h.textContent.trim()) && h.getBoundingClientRect().width > 0).map(h => h.getBoundingClientRect());
    const mid = (c.left + c.right) / 2, h = hs.find(x => x.left <= mid && x.right >= mid) || null;
    return { hl: h && h.left, hr: h && h.right, l: r.left, rr: r.right, text: w.textContent, inCell: r.left >= c.left - 1 && r.right <= c.right + 1 && r.top >= c.top - 1 && r.bottom <= c.bottom + 1, underHead: !!h && r.left >= h.left - 2 && r.right <= h.right + 2, w: r.width };
  });
  ok(cell && cell.text === 'CPI p.a.', '(q) Studio: the ABI cell shows the increase in words: ' + JSON.stringify(cell));
  ok(cell && cell.inCell && cell.underHead && cell.w > 10, '(q) Studio: the words sit inside the ABI cell, under the ABI heading (measured)');
  const tdText = await p.evaluate(() => { const w = document.querySelector('#main .abiw'); return w ? w.closest('td').innerText.trim() : null; });
  ok(tdText === 'CPI p.a.', '(q) Studio: the ABI cell holds the words only, never blank or "Not on document": ' + tdText);
  await p.evaluate(() => { OV.app.go('investments'); }); await p.waitForTimeout(300);
  const inv = await p.evaluate(() => { const r = [...document.querySelectorAll('#main tr.pol')].find(x => /81234567/.test(x.innerText)); return r ? r.innerText.replace(/\s+/g, ' ') : ''; });
  ok(/Welcome letter 15\/03\/2019 · premium term to 01\/04\/2034 · escalation 10% p\.a\./.test(inv) && /Not on file/.test(inv) && !/R0\.00/.test(inv), '(l) Studio: the letter\'s line and the value Not on file: ' + inv);
  await p.click('#btnPresent'); await p.waitForTimeout(400);
  await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(400);
  const pr = await p.evaluate(() => { const t = [...document.querySelectorAll('#pSlide td')].filter(td => /CPI p\.a\./.test(td.textContent)); return t.length ? t[0].textContent.trim() : ''; });
  ok(/CPI p\.a\./.test(pr), '(q) Presentation: the ABI cell shows the words: ' + pr);
  await p.evaluate(() => { OV.present.close && OV.present.close(); });
  /* (p) the bar names the date and the file */
  const bar = await p.evaluate(() => { const at = new Date(2026, 11, 11, 15, 40).getTime(); FF.filesync.bar(document, { by: 'overview', at: at, name: 'Example, Client - Overview - 11.12.26.json' }, 'This client’s overview', function () {}); const t = document.querySelector('#syncBar').innerText; document.querySelector('#syncBar').remove(); return t; });
  ok(/saved there on 11\/12\/2026 at 15:40 \(Example, Client - Overview - 11\.12\.26\.json\)/.test(bar), '(p) the bar names the date and the file: ' + bar.slice(0, 160));
  ok(errs.length === 0, 'no page error: ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
