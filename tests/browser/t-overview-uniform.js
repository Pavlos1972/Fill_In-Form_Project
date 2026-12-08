/* UNIFORM PRESENTATION (Paul's standing rule, 04/12 15:17 and 15:19; Studio 3.9.1): a policy, a servicing quote and a new quote are presented the SAME way. The Presentation draws each element with data-uni (head, meta, rates, terms or std, table;
   Studio 3.9.2: det and ipnote are no longer drawn on the Presentation); this test fails when an element one of them has is missing from another that has it, or comes in another order. Invented client Lena Voss.
   The INVENTED client Lena Voss: her BrightRock schedule is read with its Underwriting terms page (as an image-only scan is read: the reading returns the grid), needs + permanent = Exclusions 1 and 2, needs + death = Exclusion 3,
   additional expense needs + permanent = Exclusions 4 and 5. A second invented state has only a 25% loading on life cover; a third a schedule page that could not be read. Screenshots s39-*. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const GRID = () => ({ status: 'printed', termsPage: 6, exclusionsPage: 6, cells: [
  { need: 'needs', column: 'permanent', loading: null, exclusions: ['1*', '2*'] }, { need: 'needs', column: 'death', loading: null, exclusions: ['3*'] }, { need: 'dread', column: 'permanent', loading: null, exclusions: ['4*', '5*'] }],
  exclusions: [1, 2, 3, 4, 5].map(i => ({ no: i + '*', type: 'Medical', what: 'Invented condition number ' + i + ' and anything that follows from it.', page: 6 })) });
function make(uw) { const s = LV.build(OVn), pol = s.blocks.policies.items[0]; OVn.docs.applyPolicy(s, pol, { insurer: 'BrightRock', product: 'Personal Cover', policyNo: LV.POLICY, scheduleDate: '21/10/2026', premium: 2300, aci: 10, lines: LV.quoteLines(), uwTerms: uw }, 'BR Cover Summary - 21.10.26.pdf'); OVn.check.settleAll(s); return (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s)); }
function makePayer() { const s = LV.build(OVn), d = s.factFind.facts.debts[0]; d.payer = 'Spouse'; d.inst = 12400; d.sinst = 12400; OVn.check.settleAll(s); return (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s)); }
const PAYER = makePayer();


const s0 = LV.build(OVn), pol0 = s0.blocks.policies.items[0];
OVn.docs.applyPolicy(s0, pol0, { insurer: 'BrightRock', product: 'Personal Cover', policyNo: LV.POLICY, scheduleDate: '21/10/2026', premium: 2300, aci: 10, rates: 'Non-smoker rates', lines: LV.quoteLines(), uwTerms: GRID() }, 'BR Cover Summary - 21.10.26.pdf');
const q0 = OVn.calc.allQuotes(s0).filter(x => x.number === LV.CP.shortfall)[0];
OVn.docs.applyQuote(s0, 'svShortfall', { insurer: 'BrightRock', number: q0.number, date: '05/11/2026', premium: 2900, rates: 'Non-smoker rates', lines: LV.quoteLines(), uwTerms: GRID() }, 'BR Serv Quote.pdf', { onPolicy: q0.onPolicy });
const f0 = OVn.store.addQuote(s0, 'comparative'); f0.insurer = 'BrightRock'; f0.number = '130000600'; f0.date = '20/11/2026'; f0.premium = 3100; f0.rates = 'Non-smoker rates'; f0.st = 'verify'; f0.by = 'page'; f0.lines = LV.quoteLines().map(l => OVn.store.newLine(l.type, l));
[pol0, OVn.calc.allQuotes(s0).filter(x => x.number === LV.CP.shortfall)[0], f0].forEach(x => (x.lines || []).forEach(l => { if (l.type === 'debt') l.ip = { monthly: 12400 }; }));
const CMP = n => ({ number: n, asAt: '01/11/2026', rows: [{ key: 'total', label: 'Total for all your needs', today: 41000, projected: 96000 }, { key: 'retire', label: 'Your retirement needs', today: 41000, projected: 96000, payout: '30 April 2043' }] });
pol0.cmp = CMP(LV.POLICY); OVn.calc.allQuotes(s0).filter(x => x.number === LV.CP.shortfall)[0].cmp = CMP(LV.CP.shortfall);          // Studio 3.9.1 (Paul's ruling 15:48): the pay-out behind a sub-tab on both
OVn.check.settleAll(s0);
const s1 = LV.build(OVn), pol1 = s1.blocks.policies.items[0];          // Paul 16:17: a state where every document was read and shows NO terms
OVn.docs.applyPolicy(s1, pol1, { insurer: 'BrightRock', product: 'Personal Cover', policyNo: LV.POLICY, scheduleDate: '21/10/2026', premium: 2300, aci: 10, rates: 'Non-smoker rates', lines: LV.quoteLines(), uwTerms: { status: 'none', termsPage: 6, cells: [], exclusions: [] } }, 'BR Cover Summary - 21.10.26.pdf');
const q1 = OVn.calc.allQuotes(s1).filter(x => x.number === LV.CP.shortfall)[0];
OVn.docs.applyQuote(s1, 'svShortfall', { insurer: 'BrightRock', number: q1.number, date: '05/11/2026', premium: 2900, rates: 'Non-smoker rates', lines: LV.quoteLines(), uwTerms: { status: 'none', termsPage: 5, cells: [], exclusions: [] } }, 'BR Serv Quote.pdf', { onPolicy: q1.onPolicy });
const f1 = OVn.store.addQuote(s1, 'comparative'); f1.insurer = 'BrightRock'; f1.number = '130000600'; f1.date = '20/11/2026'; f1.premium = 3100; f1.rates = 'Non-smoker rates'; f1.st = 'verify'; f1.by = 'page'; f1.printedTerms = { status: 'none', cells: [], exclusions: [] }; f1.lines = LV.quoteLines().map(l => OVn.store.newLine(l.type, l));
OVn.check.settleAll(s1);
const STATE1 = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s1));
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s0));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 });
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  const seq = () => p.evaluate(() => { const out = []; document.querySelectorAll('#pSlide [data-uni]').forEach(e => { const u = e.getAttribute('data-uni'); if (out[out.length - 1] !== u) out.push(u); }); return out; });
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(x => { const st = OV.store.fromJSON(x); OV.check.settleAll(st); OV.app.setState(st); }, STATE);
    await p.click('#btnPresent'); await p.waitForTimeout(400);
    await p.evaluate(() => OV.present.go('policies', undefined, 0)); await p.waitForTimeout(400); const P = await seq(); await p.screenshot({ path: out + '/uni-policy.png' });
    await p.evaluate(() => OV.present.go('svShortfall')); await p.waitForTimeout(400); const S = await seq(); await p.screenshot({ path: out + '/uni-servicing.png' });
    await p.evaluate(() => OV.present.go('comparative')); await p.waitForTimeout(400); const N = await seq(); await p.screenshot({ path: out + '/uni-new.png' });
    console.log('policy: ' + P.join(' > ') + '\nservicing: ' + S.join(' > ') + '\nnew: ' + N.join(' > '));
    ['head', 'meta', 'rates', 'table'].forEach(u => ok(P.includes(u) && S.includes(u) && N.includes(u), 'every kind has "' + u + '"'));
    ['det', 'ipnote'].forEach(u => ok(!P.includes(u) && !S.includes(u) && !N.includes(u), 'Studio 3.9.2: no kind draws "' + u + '" on the Presentation (a duplicate of the heading card / the Income protector key point; the Studio screen and the PDF keep it)'));
    ok([P, S, N].map(x => x.filter(u => u !== 'svswitch')).every(x => x[0] === 'head' && x[1] === 'meta' && x[2] === 'rates' && x[x.length - 1] === 'table'), 'Studio 3.9.2: every kind is the heading card (head > meta > rates, then the terms button or Standard rates), then the table (the servicing quote\'s "1 of n" selector sits in its heading card)');
    ok(P.includes('terms') && S.includes('terms'), 'the policy and the servicing quote (both have terms) have the Loadings and exclusions button');
    const order = (a, b) => [P, S, N].every(x => !x.includes(a) || !x.includes(b) || x.indexOf(a) < x.indexOf(b));
    [['head', 'meta'], ['meta', 'rates'], ['rates', 'terms'], ['rates', 'std'], ['terms', 'table'], ['std', 'table'], ['rates', 'table']].forEach(pr => ok(order(pr[0], pr[1]), '"' + pr[0] + '" comes before "' + pr[1] + '" on every kind'));
    const common = P.filter(u => S.includes(u) && N.includes(u)), same = [P, S, N].every(x => JSON.stringify(x.filter(u => common.includes(u))) === JSON.stringify(common));
    ok(same, 'the elements every kind has come in the same order on every kind: ' + common.join(' > '));
    for (const [nm, g] of [['policy', () => OV.present.go('policies', undefined, 0)], ['servicing quote', () => OV.present.go('svShortfall')]]) {          // Paul's ruling (04/12 15:48, option B)
      await p.evaluate(g); await p.waitForTimeout(300);
      const m = await p.evaluate(() => ({ inline: !!document.querySelector('#pSlide .cmph'), tab: !!document.querySelector('#pSlide .psub[data-s="cmp"]') }));
      ok(!m.inline && m.tab, 'the ' + nm + ': no pay-out on the main view, a "Your change moment pay-out" sub-tab: ' + JSON.stringify(m));
      await p.click('#pSlide .psub[data-s="cmp"]'); await p.waitForTimeout(300);
      const t = await p.evaluate(() => document.querySelector('#pSlide').innerText);
      ok(/Total for all your needs/.test(t) && /R96,000/.test(t) && /Your retirement needs/.test(t), 'the ' + nm + '\'s sub-tab shows the whole pay-out');
      if (nm === 'policy') await p.screenshot({ path: out + '/uni-policy-payout.png' });
    }
    await p.evaluate(() => OV.present.go('policies')); await p.waitForTimeout(300);
    /* Studio 3.10.2 (item 3): All policies is the summary only; the way to a policy's lines and its pay-out sub-tab is the policy's own sub-tab button */
    ok(!(await p.$('#pSlide .cmph')) && !!(await p.$('#pSlide .poltab[data-act="poltab"][data-k="0"]')), 'the all-policies page: no pay-out under the lines, a button that opens it');
    /* Paul 16:17-16:18: no terms on the document: a GREEN "Standard rates" label that cannot be clicked, on the policy and every quote, screen, PDF and Presentation */
    await p.keyboard.press('Escape'); await p.waitForTimeout(200); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(x => { const st = OV.store.fromJSON(x); OV.check.settleAll(st); OV.app.setState(st); OV.app.openAll(); }, STATE1); await p.waitForTimeout(300);
    for (const pg of ['policies', 'svShortfall', 'comparative']) { await p.evaluate(x => OV.app.go(x), pg); await p.waitForTimeout(300); const m = await p.evaluate(() => { const e = document.querySelector('#main .stdrates'); return { on: !!e, txt: e && e.textContent, col: e && getComputedStyle(e).color, btn: !!(e && e.closest('button')) }; }); ok(m.on && m.txt === 'Standard rates' && /45, 106, 62/.test(m.col) && !m.btn, 'Studio ' + pg + ': green Standard rates, not a button: ' + JSON.stringify(m)); }
    await p.click('#btnPresent'); await p.waitForTimeout(400);
    for (const [nm, g] of [['policy', () => OV.present.go('policies', undefined, 0)], ['servicing quote', () => OV.present.go('svShortfall')], ['new quote', () => OV.present.go('comparative')]]) {
      await p.evaluate(g); await p.waitForTimeout(300);
      const m = await p.evaluate(() => { const e = document.querySelector('#pSlide .stdrates'); return { on: !!e, btn: !!document.querySelector('#pSlide [data-act="tview"]'), clickable: !!(e && e.closest('button,[data-act]')) }; });
      ok(m.on && !m.btn && !m.clickable, 'Presentation ' + nm + ': Standard rates, no red button, nothing to click: ' + JSON.stringify(m));
    }
    await p.screenshot({ path: out + '/uni-standard.png' });
    await p.keyboard.press('Escape'); await p.waitForTimeout(200); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const sb = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))), sf = out + '/uni-standard.pdf'; fs.writeFileSync(sf, Buffer.from(sb));
    const stx = cp.execFileSync('pdftotext', [sf, '-']).toString();
    ok((stx.match(/Standard rates/g) || []).length >= 3 && !/Loadings and exclusions/.test(stx), 'PDF: Standard rates on the policy, the servicing quote and the new quote; no Loadings and exclusions block: ' + (stx.match(/Standard rates/g) || []).length);
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'script error: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
