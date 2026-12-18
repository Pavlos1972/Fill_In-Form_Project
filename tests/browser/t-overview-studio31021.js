/* Client Overview Studio 3.10.21 (WR Skills Fixes 1, Paul's word; items 7-10 on Paul's yes 16:37): the counter offer on a servicing quote, on the Studio, the Presentation and the PDF, over the INVENTED client Lena Voss
   (tests/fixtures/lena-voss.js; every number invented). Her policy 700700001's Counter Offer Letter folder: 2024 (history) and 2026; the 2026 letter names a re-issued original CP 130000005 that is not on file, so the counter
   offer CP 130000006 is tied to the accepted servicing quote on that policy. Fails on 3.10.20. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const { calc, store, docs, check } = OVn;
const F = require(path.resolve(dir) + '/js/folders.js');
const LETTER_NAME = 'BR COL - 130000005 130000006 - (L Voss).pdf', QUOTE_NAME = 'BR COL Quote - 130000006 - R3100.00 - 05.12.26 - (L Voss).pdf';
const REL = ['BR Personal Covers - ' + LV.POLICY, 'Counter Offer Letter', '2026'];
const LETTER = { originalNumber: '130000005', revisedNumber: '130000006', origPremium: 2900, revPremium: 3100, expires: '31/12/2026', cells: [
  { need: 'needs', column: 'recover', loading: 50, exclusions: [] }, { need: 'needs', column: 'permanent', loading: null, exclusions: ['1*'] }, { need: 'needs', column: 'death', loading: null, exclusions: ['2*'] }],
  exclusions: [{ no: '1*', type: 'Medical', what: 'Invented knee condition and anything that follows from it.' }, { no: '2*', type: 'Medical', what: 'Invented lower back condition.' }] };
const s0 = LV.build(OVn), pol = s0.blocks.policies.items.filter(i => !i.removed)[0], sv = calc.allQuotes(s0).filter(q => q.number === LV.CP.shortfall)[0];
pol.terms = { loadings: [], exclusions: [{ no: '1', type: 'Medical', what: 'Invented knee condition and anything that follows from it.', applies: [{ need: 'needs', column: 'permanent' }] }], src: { kind: 'schedule', file: 'BR schedule.pdf', date: '01/03/2026' } }; pol.termsCheck = { status: 'printed' };
sv.status = 'accepted'; sv.uw = 'both'; sv.signedDate = '20/11/2026';
let plan = null; try { plan = docs.counterPlan ? docs.counterPlan(s0, [{ name: LETTER_NAME, rel: REL }, { name: QUOTE_NAME, rel: REL }], { policyOf: rel => F.parsePolicyFolder(rel[0]).number }) : null; } catch (e) { plan = null; }
const root = plan && plan.plans[0] ? plan.plans[0].root : sv;          // 3.10.20 has no plan: the test then ties it by hand and the screens show what 3.10.20 shows
docs.applyCounterLetter(s0, root, LETTER, LETTER_NAME);
const c0 = calc.counterOffers(s0, root)[0];
docs.applyQuote(s0, 'svShortfall', { insurer: 'BrightRock', number: '130000006', date: '05/12/2026', premium: 3100, lines: LV.quoteLines() }, QUOTE_NAME, { counterOf: root.id, onPolicy: sv.onPolicy });
check.settleAll(s0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s0));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);          // Studio 3.10.49: a long Presentation page is read on every sub-tab
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    ok(!!(plan && plan.plans.length === 1 && plan.plans[0].root.number === LV.CP.shortfall && plan.plans[0].quote && plan.plans[0].quote.name === QUOTE_NAME), '1. the 2026 letter and its counter offer quote are tied to the servicing quote CP ' + LV.CP.shortfall + ' on policy ' + LV.POLICY);
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 11.12.26.json'), STATE); await p.waitForTimeout(400);
    await p.evaluate(() => OV.app.go('review:servicing')); await p.waitForTimeout(500);
    const S = await p.evaluate(() => { const cards = [...document.querySelectorAll('#main article.qcard')]; return { n: cards.length, first: cards[0] ? cards[0].innerText : '', firstRep: cards[0] ? !!cards[0].closest('.replacedq') : null,
      rep: [...document.querySelectorAll('#main .replacedq > article.qcard')].map(a => ({ folded: a.classList.contains('folded'), text: a.innerText, op: getComputedStyle(a).opacity })),
      banner: (document.querySelector('#main .cobanner') || {}).innerText || '', letterBtn: [...document.querySelectorAll('#main article.qcard .dvbtn')].map(x => x.getAttribute('data-vw') + '|' + x.textContent.trim()) }; });
    /* Studio 3.10.26 (item 2, Paul's GO 12/12 18:45) replaced 3.10.21's layout: the signed quote on top as a full card (status Signed), the counter offer under it as a full card, nothing greyed */
    const P2 = await p.evaluate(() => [...document.querySelectorAll('#main .signedpair > article.qcard')].map(a => ({ text: a.innerText, op: getComputedStyle(a).opacity, grey: !!a.closest('.replacedq') })));
    ok(P2.length === 2 && /Signed/.test(P2[0].text) && /CP 130000001/.test(P2[0].text) && /Counter offer \u00b7 Pending client decision \(expires 31\/12\/2026\)/i.test(P2[1].text), '7. the signed quote on top (Signed), the counter offer under it with its badge');
    ok(P2.length === 2 && P2.every(x => +x.op === 1 && !x.grey), '7. both in full, nothing greyed: ' + JSON.stringify(P2.map(x => [x.op, x.grey])));
    ok(S.banner === '' && (await p.evaluate(() => { const c = OV.calc.allQuotes(OV.app.state).filter(q => q.counterOf)[0]; return OV.calc.counterBanner(OV.app.state, c); })) === 'BrightRock counter offer: Life cover: Exclusion 2 (Invented lower back condition.) is added; Income protector: a 50% loading is added. Premium R2,900.00 to R3,100.00. Offer expires 31/12/2026. Not yet signed.', '8. (Studio 3.10.24 item 4: the long banner left the card; its words are kept, its facts are in the What changed box and the Checks panel): ' + S.banner);
    ok(S.letterBtn.some(x => /\.letter\|View letter$/.test(x)) && S.letterBtn.some(x => /quotes\.\d+\|View quote$/.test(x)), '5. View letter and View quote on the counter offer\'s card: ' + S.letterBtn.join(', '));
    ok(S.rep.length === 0, '7. no folded original line any more (3.10.26): the signed quote is never hidden');
    const C = await p.evaluate(() => OV.check.run(OV.app.state, { ran: true }).problems.map(x => x.id + '|' + x.severity + '|' + x.message));
    ok(C.some(x => x === 'counter.tie|amber|Counter offer CP 130000005 not on file; tied to servicing quote CP 130000001 on policy 700700001.'), '2. the amber tie check');
    ok(C.some(x => x === 'counter.wait|amber|Counter offer waiting for the client\'s signature, expires 31/12/2026.'), '9. the amber "waiting for signature" check');
    ok(C.some(x => /^counter\.vspolicy\|amber\|Counter offer CP 130000006 against the current terms of policy 700700001: Life cover: Exclusion 2 .* is added; Income protector: a 50% loading is added\. Both are shown; check which is right\.$/.test(x)), '4. the amber comparison with the policy\'s current terms');
    /* the Presentation: the front page card, the counter offer view; the original never shown */
    const P = await p.evaluate(async () => { OV.present.open(); OV.present.go('map'); await new Promise(z => setTimeout(z, 400)); const sl = () => (document.querySelector('#pSlide') || document.querySelector('#pres')); const front = window.__allText('#pSlide'), card = document.querySelector('.pcard.pcounterc');
      if (card) card.click(); await new Promise(z => setTimeout(z, 400)); const view = window.__allText('#pSlide'), chips = [...sl().querySelectorAll('.pchip')].map(x => x.textContent.trim()), btns = [...sl().querySelectorAll('.dvbtn[data-vw]')].map(x => x.getAttribute('data-vw'));
      const tabs = [...sl().querySelectorAll('[data-svtab]')].map(x => x.textContent.trim()), ct = [...sl().querySelectorAll('.psubs .psub')].filter(x => x.textContent.trim() === 'Counter offer terms')[0]; if (ct) ct.click(); await new Promise(z => setTimeout(z, 400)); const terms = window.__allText('#pSlide');          // Studio 3.10.40: one tab per quote; the before / after terms under Counter offer terms
      OV.present.close(); return { front, hasCard: !!card, view, chips, btns, tabs, terms }; });
    ok(P.hasCard && /BrightRock has reviewed your application and offered revised terms\. Here is what changes for you\./.test(P.front), '10. the front page card under This review');
    ok(/This replaces the quote you signed on 20\/11\/2026 because BrightRock’s underwriters revised the terms\./.test(P.terms) && /This offer expires on 31\/12\/2026\./.test(P.terms), '10. the card opens the counter offer: the replaces line and the expiry (3.10.40: under its Counter offer terms)');
    ok(/Life cover\s+Standard terms\s+Exclusion 2/.test(P.terms) && /Income protector\s+Standard terms\s+50% loading/.test(P.terms) && /Lump sum disability\s+Exclusion 1\s+Exclusion 1/.test(P.terms), '10. before / after per pillar');
    ok(/Exclusion 2[^\n]*Invented lower back condition/.test(P.terms), '10. the exclusion in plain words (3.10.49 item 3: under Counter offer terms, the amber line that repeated it is gone)');
    ok(P.btns.some(x => /^blocks\.svShortfall\.quotes\.1\.letter$/.test(x)) && P.btns.some(x => /^blocks\.svShortfall\.quotes\.1$/.test(x)), '5. View letter and View quote in the Presentation (no folder linked in this test, so they show Document not linked): ' + P.btns.join(', '));
    /* Studio 3.10.29 (Paul's GO 12/12 22:44, item 1): 3.10.21's "the original quote is never shown to the client" is WITHDRAWN: the signed quote is shown first, the counter offer below it (t-overview-studio31029 measures it) */
    ok(P.tabs.length >= 2 && /^Signed quote 130000001/.test(P.tabs[0]) && /^Counter offer (\(COL\) )?130000006/.test(P.tabs[1]), '10 (3.10.29, 3.10.40). the signed quote is shown to the client, first, in its own tab beside the counter offer: ' + JSON.stringify(P.tabs));
    const PDF = (await p.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    ok(/This replaces the quote you signed on 20\/11\/2026/.test(PDF) && /Income protector:   before Standard terms   \|   after 50% loading/.test(PDF), '10. the PDF: the replaces line and before / after');
    ok(/Servicing shortfall CP 130000001/.test(PDF) && PDF.indexOf('130000006', PDF.indexOf('Servicing shortfall CP 130000001')) > 0, '10 (3.10.29, the 3.10.21 rule withdrawn). the PDF prints the signed quote first, then the counter offer');
    /* not accepted: the original is live again */
    await p.evaluate(() => { const st = OV.app.state, c = OV.calc.allQuotes(st).filter(q => q.number === '130000006')[0]; c.status = 'notaccepted'; OV.app.go('review:servicing'); }); await p.waitForTimeout(400);
    const N = await p.evaluate(() => { const cards = [...document.querySelectorAll('#main article.qcard')]; return { first: cards[0] ? cards[0].innerText.slice(0, 200) : '', rep: document.querySelectorAll('#main .replacedq').length, banner: document.querySelectorAll('#main .cobanner').length }; });
    ok(/130000001/.test(N.first) && N.rep === 0 && N.banner === 0, '7. not accepted: the original is on top again, no banner: ' + N.first.replace(/\n/g, ' '));
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'run: ' + e.message); }
  await b.close(); srv.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
