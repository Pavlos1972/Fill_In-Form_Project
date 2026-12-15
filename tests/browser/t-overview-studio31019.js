/* Client Overview Studio 3.10.19, item (u) (Paul's GO 11/12 14:37; answers 1 = B and 2 = B) on the real page: each cover card has its client text box, amber until Approve, inside the card (rule 34: where it sits is measured);
   any edit unapproves it; only approved text reaches the Presentation, under the table (measured); an unapproved draft, a raw note and its source tags never do. Invented client ("Client Example"), insurer and figures.
   Fails on f1aea02 (3.10.18). */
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
    S.blocks.policies.items.push({ id: 'u1', ffKey: null, notInFF: true, wr: null, insurer: 'Example Life', product: 'Classic Life Plan', policyNo: '4000000019', doc: '01/03/2020', broker: '', premium: 900, aci: null, abi: null, ipAge: 65, benefits: {}, cession: null,
      lines: [{ id: 'l1', type: 'other', label: 'Life Cover', life: { lump: 1000000, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, st: 'verify', by: 'page', src: { kind: 'schedule', file: 'EL PS - 4000000019.pdf' } }],
      cmp: null, st: 'verify', by: 'page', src: { kind: 'schedule', file: 'EL PS - 4000000019.pdf' }, removed: false, clientText: 'Your life cover pays R1 000 000 to your family.', clientTextApproved: false });
    S.blocks.investments.items.push({ id: 'u2', ffKey: null, notInFF: true, wr: null, provider: 'Example Invest', product: 'Example Unit Trust', policyNo: '600019', valueSource: { kind: 'schedule', date: '01/11/2026', file: 'x.pdf', page: null }, gross: 50000, monthly: 500, startDate: '01/01/2020', st: 'verify', by: 'page', src: { kind: 'schedule', file: 'x.pdf' }, removed: false, clientText: 'UNAPPROVED DRAFT must never show.', clientTextApproved: false });
    const med = S.blocks.other.items.filter(i => i.key === 'medical')[0]; Object.assign(med, { company: 'Example Health', product: 'Core Plan', note: 'From Overview 11/12: Core Plan (Fact Find 20/11).\nFrom Overview 11/12: Core Plan (Fact Find 20/11).', clientText: 'Your medical aid pays your hospital costs.', clientTextApproved: true, st: 'verify' });
    OV.app.redraw(); OV.app.go('policies'); OV.app.openAll && OV.app.openAll();
  });
  await p.waitForTimeout(500);
  const box = await p.evaluate(() => {
    const art = document.querySelector('.ctpol[data-ctpol="u1"]'), bx = art && art.querySelector('.clienttxt'), tb = document.querySelector('#main table.pcards'); if (!bx || !tb) return null;
    const a = art.getBoundingClientRect(), r = bx.getBoundingClientRect(), t = tb.getBoundingClientRect(), cb = bx.querySelector('[data-ctok]');
    return { amber: bx.classList.contains('amber'), inCard: r.left >= a.left - 1 && r.right <= a.right + 1 && r.bottom <= a.bottom + 1 && r.left >= t.left - 1 && r.right <= t.right + 1, belowHead: r.top >= t.bottom - 1, named: /Example Life/.test(art.querySelector('b').textContent), w: r.width, h: r.height, text: bx.querySelector('textarea').value, cbOn: !!cb && !cb.disabled && !cb.checked, wait: /Waiting for your Approve/.test(bx.innerText) };
  });
  ok(box && box.amber && box.wait && box.text === 'Your life cover pays R1 000 000 to your family.', '(u) Studio: the policy\'s client text box, amber, "Waiting for your Approve": ' + JSON.stringify(box));
  ok(box && box.inCard && box.belowHead && box.named && box.w > 200 && box.h > 30, '(u) Studio: the policy\'s box sits under the policies table, named, within its width (measured; the locked golden table is untouched)');
  ok(box && box.cbOn, '(u) Studio: Approve can be ticked (there is text), not ticked yet');
  const chk = await p.evaluate(() => OV.check.run(OV.app.state, { ran: true }).problems.filter(x => x.id === 'client.text').length);
  ok(chk === 2, '(u) Checks: one amber check per unapproved text (the policy and the investment): ' + chk);
  await p.check('.ctpol[data-ctpol="u1"] [data-ctok]'); await p.waitForTimeout(300);
  const ap = await p.evaluate(() => ({ v: OV.app.state.blocks.policies.items[0].clientTextApproved, ok: document.querySelector('.ctpol[data-ctpol="u1"] .clienttxt').classList.contains('ok') }));
  ok(ap.v === true && ap.ok, '(u) Studio: Approve ticked: approved, no longer amber: ' + JSON.stringify(ap));
  await p.focus('.ctpol[data-ctpol="u1"] [data-ctext]'); await p.keyboard.press('End'); await p.keyboard.type(' Your premium is R900.00 p.m.'); await p.waitForTimeout(200);
  const ed = await p.evaluate(() => { const it = OV.app.state.blocks.policies.items[0], bx = document.querySelector('.ctpol[data-ctpol="u1"] .clienttxt'); return { v: it.clientTextApproved, t: it.clientText, amber: bx.classList.contains('amber'), cb: bx.querySelector('[data-ctok]').checked }; });
  ok(ed.v === false && ed.amber && !ed.cb && /Your premium is R900\.00 p\.m\.$/.test(ed.t), '(u) Studio: any edit unapproves it (answer 2 = B): ' + JSON.stringify(ed));
  await p.check('.ctpol[data-ctpol="u1"] [data-ctok]'); await p.waitForTimeout(300);
  /* the Presentation */
  await p.click('#btnPresent'); await p.waitForTimeout(400);
  await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(400);
  const pr = await p.evaluate(() => {
    const ul = document.querySelector('#pSlide .inshortl'); if (!ul) return null;
    const n = document.querySelectorAll('#pSlide [data-act="ppg"]').length; let k = -1;
    for (let j = 0; j < n && !ul.getClientRects().length; j++) { document.querySelector('#pSlide [data-act="ppg"][data-pg="' + j + '"]').click(); k = j; }          // Studio 3.10.49: a long page is split into sub-tabs: the one that shows the list
    const tbs = [...document.querySelectorAll('#pSlide table')], vis = tbs.filter(t => t.getBoundingClientRect().height > 0), r = ul.getBoundingClientRect(), sl = document.querySelector('#pSlide').getBoundingClientRect();
    const after = tbs.length && tbs.every(t => t.compareDocumentPosition(ul) & Node.DOCUMENT_POSITION_FOLLOWING), lastV = vis.length ? vis[vis.length - 1].getBoundingClientRect() : null;
    return { text: ul.innerText.replace(/\s+/g, ' '), below: after && (!lastV || r.top >= lastV.bottom - 1), inSlide: r.left >= sl.left - 1 && r.right <= sl.right + 1 && r.bottom <= document.querySelector('#pStage').getBoundingClientRect().bottom + 1, h: r.height, sub: k };
  });
  ok(pr && /Your life cover pays R1 000 000 to your family\. Your premium is R900\.00 p\.m\./.test(pr.text), '(u) Presentation: the approved text of the policy: ' + JSON.stringify(pr));
  ok(pr && pr.below && pr.inSlide && pr.h > 10, '(u) Presentation: it sits under the tables, inside the slide (measured)');
  await p.evaluate(() => OV.present.go('investments')); await p.waitForTimeout(300);
  const iv = await p.evaluate(() => document.querySelector('#pSlide').innerText);
  ok(!/UNAPPROVED DRAFT/.test(iv) && /Example Invest/.test(iv), '(u) Presentation: an unapproved draft never shows');
  await p.evaluate(() => OV.present.go('other')); await p.waitForTimeout(300);
  const ot = await p.evaluate(() => document.querySelector('#pSlide').innerText);
  ok(/Your medical aid pays your hospital costs\./.test(ot), '(u) Presentation: the medical aid card shows its approved text');
  ok(!/From Overview|Fact Find 20\/11/.test(ot), '(u) Presentation: never the raw note or its source tags: ' + ot.slice(0, 300).replace(/\s+/g, ' '));
  ok(errs.length === 0, 'no page error: ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
