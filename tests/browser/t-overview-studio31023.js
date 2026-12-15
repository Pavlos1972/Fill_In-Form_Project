/* Client Overview Studio 3.10.23 (WR Skills Fixes 1, Paul's GO 12/12 09:18; a freeze fix release, rule 38): the three WRONG things of a real Load and Save on 3.10.22, on the Studio and the PDF, over the INVENTED
   client Lena Voss (tests/fixtures/lena-voss.js; every number invented). The 2026 letter names a re-issued original CP 130000005 that is not on file, so the counter offer CP 130000006 is tied to the accepted servicing
   quote on policy 700700001; the counter offer's own file names no policy (onPolicy empty, as on the real Load) and its proposal numbers its exclusions 3, 2, 1 while the letter says 1* and 2*.
   (1) the counter offer is on the policy: heading, no "Not tied to a current policy", Compared with what you have now; (2) the policy's Pending line never says "Accepted change" while the counter offer waits for
   the signature; (3) the counter offer's pillar header marks are the letter's numbers. Fails on 3.10.22.
   (4) (Paul 12/12 10:21 / 10:24, rule 39) BrightRock re-issued the signed CP 130000001 (R2,900.00, start 01/12/2026) as CP 130000005 from 01/01/2027 at R2,876.40: the premium before is the SIGNED R2,900.00 on the Studio,
   the PDF and the Presentation; an amber check names both; with no loading a different premium is an amber query. Fails on 1650993. */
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
const LETTER = { originalNumber: '130000005', revisedNumber: '130000006', origPremium: 2876.4, revPremium: 3100, startDate: '01/01/2027', expires: '31/12/2026', cells: [
  { need: 'needs', column: 'recover', loading: 50, exclusions: [] }, { need: 'needs', column: 'permanent', loading: null, exclusions: ['1*'] }, { need: 'needs', column: 'death', loading: null, exclusions: ['2*'] }],
  exclusions: [{ no: '1*', type: 'Medical', what: 'Invented knee condition and anything that follows from it.' }, { no: '2*', type: 'Medical', what: 'Invented lower back condition.' }] };
const s0 = LV.build(OVn), pol = s0.blocks.policies.items.filter(i => !i.removed)[0], sv = calc.allQuotes(s0).filter(q => q.number === LV.CP.shortfall)[0];
pol.terms = { loadings: [], exclusions: [{ no: '1', type: 'Medical', what: 'Invented knee condition and anything that follows from it.', applies: [{ need: 'needs', column: 'permanent' }] }], src: { kind: 'schedule', file: 'BR schedule.pdf', date: '01/03/2026' } }; pol.termsCheck = { status: 'printed' };
sv.status = 'accepted'; sv.uw = 'both'; sv.signedDate = '20/11/2026'; sv.startDate = '01/12/2026';          // the signed quote: R2,900.00 (the fixture)
let plan = null; try { plan = docs.counterPlan ? docs.counterPlan(s0, [{ name: LETTER_NAME, rel: REL }, { name: QUOTE_NAME, rel: REL }], { policyOf: rel => F.parsePolicyFolder(rel[0]).number }) : null; } catch (e) { plan = null; }
const root = plan && plan.plans[0] ? plan.plans[0].root : sv;          // 3.10.20 has no plan: the test then ties it by hand and the screens show what 3.10.20 shows
docs.applyCounterLetter(s0, root, LETTER, LETTER_NAME);
const c0 = calc.counterOffers(s0, root)[0];
docs.applyQuote(s0, 'svShortfall', { insurer: 'BrightRock', number: '130000006', date: '05/12/2026', premium: 3100, lines: LV.quoteLines() }, QUOTE_NAME, { counterOf: root.id, onPolicy: null });
const cq = calc.allQuotes(s0).filter(q => q.counterOf && q.number === '130000006')[0] || c0;
cq.onPolicy = null;          // as on the real Load: the counter offer's own file names no policy on file
cq.printedTerms = { status: 'printed', loadings: [], exclusions: [{ no: '3', what: 'Invented knee condition.', applies: [{ need: 'needs', column: 'permanent' }] }, { no: '2', what: 'Invented lower back condition.', applies: [{ need: 'needs', column: 'death' }] }, { no: '1', what: 'Invented other.', applies: [{ need: 'needs', column: 'recover' }] }] };          // the proposal's own numbering
pol.terms = { loadings: [], exclusions: [{ no: '1', type: 'Medical', what: 'Invented knee condition and anything that follows from it.', applies: [{ need: 'needs', column: 'permanent' }] }], src: { kind: 'schedule', file: 'BR schedule.pdf', date: '01/03/2026' } }; pol.termsCheck = { status: 'printed' };          // the policy has terms: the servicing note's case
sv.printedTerms = { status: 'printed', loadings: [], exclusions: [] };
check.settleAll(s0);
const POLPREM = calc.fmtPrem ? calc.fmtPrem(pol.premium) : String(pol.premium);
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
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 11.12.26.json'), STATE); await p.waitForTimeout(400);

    await p.evaluate(() => OV.app.go('review:servicing')); await p.waitForTimeout(500); await p.evaluate(() => OV.app.openAll()); await p.waitForTimeout(300);
    const S = await p.evaluate(() => { const card = [...document.querySelectorAll('#main article.qcard')].filter(a => /130000006/.test(a.innerText.slice(0, 200)))[0]; return { has: !!card, text: card ? card.innerText : '',
      marks: card ? [...card.querySelectorAll('thead .polref')].map(x => x.closest('th').cellIndex + ':' + x.textContent.trim()) : [], svterms: card ? !!card.querySelector('.svterms') : null, heads: card ? [...card.querySelectorAll('thead th')].map(x => x.textContent.trim().split('\n')[0]) : [] }; });
    ok(S.has && /[Oo]n BrightRock[^\n]*700700001/.test(S.text) && !/number not on file/.test(S.text), '(1) the counter offer\'s card names the policy (Studio 3.10.24 item 4: under its header): ' + S.text.slice(0, 200).replace(/\n/g, ' '));
    ok(S.has && !/Not tied to a current policy/.test(S.text) && /On BrightRock[^\n]*700700001/.test(S.text), '(1) the Studio card says On the policy, never "Not tied to a current policy"');
    const cmpNow = S.text.split('Compared with what you have now')[1] || '';
    ok(/What you have now/.test(cmpNow) && cmpNow.indexOf(POLPREM) >= 0, '(1) Compared with what you have now has the policy (premium ' + POLPREM + '): ' + cmpNow.slice(0, 300).replace(/\n/g, ' | '));
    ok(S.has && !S.svterms, '(1, side effect) no red "make sure they are included" note on the counter offer card');
    ok(S.marks.length >= 2 && S.marks.some(m => /Exclusion 1$/.test(m)) && S.marks.some(m => /Exclusion 2$/.test(m)) && S.marks.every(m => !/Exclusion 3/.test(m)), '(3) the pillar header marks are the letter\'s numbers (1, 2), never the proposal\'s 3: ' + S.marks.join(', '));
    const ix = n => S.heads.findIndex(h => h.indexOf(n) === 0);
    ok(S.marks.some(m => m === ix('Lump sum') + ':Exclusion 1') && S.marks.some(m => m === ix('Life') + ':Exclusion 2'), '(3) each mark under its own pillar (lump sum disability 1, life cover 2): ' + S.heads.join(' | '));
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(500);
    const PEND = await p.evaluate(() => [...document.querySelectorAll('#main .pendrow')].map(e => e.innerText).join(' | '));
    ok(/Counter offer waiting for the client’s signature \(expires 31\/12\/2026\): if it is signed, this policy becomes R3,100\.00 p\.m\./.test(PEND) && !/Accepted change/.test(PEND), '(2) the policy\'s Pending line: the counter offer waits for the signature, never "Accepted change": ' + PEND);
    const PDF = (await p.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    ok(!/Accepted change/.test(PDF) && /Pending: Counter offer waiting for your signature \(expires 31\/12\/2026\): if it is signed, this policy becomes R3,100\.00 p\.m\./.test(PDF), '(2) the PDF\'s Pending line too (in the client\'s words: your signature)');
    ok(!/make sure they are included/.test(PDF), '(1, side effect) the PDF never prints the adviser\'s "make sure they are included" instruction, for any quote');
    ok(!/Not tied to a current policy/.test(PDF) && /On BrightRock[^\n]{0,40}700700001/.test(PDF), '(1) the PDF: On the policy, never "Not tied to a current policy"');
    /* (4) the premium before is the SIGNED quote's (R2,900.00), never the re-issued CP's R2,876.40 */
    ok(/Premium: R2,900\.00 \u2192 R3,100\.00/.test(S.text), '(4) the Studio\'s What changed box (Studio 3.10.24 item 4, the banner left the card): Premium: R2,900.00 \u2192 R3,100.00 (the signed premium as before): ' + (S.text.match(/Premium: [^\n]*/) || [''])[0]);
    ok(/Premium: before R ?2,900\.00 p\.m\.\s+\|\s+after R ?3,100\.00 p\.m\./.test(PDF) && !/before R ?2,876\.40/.test(PDF), '(4) the PDF: before R2,900.00, after R3,100.00');
    const PR = await p.evaluate(async () => { OV.present.open(); OV.present.go('map'); await new Promise(z => setTimeout(z, 400)); const sl = () => (document.querySelector('#pSlide') || document.querySelector('#pres')); const card = document.querySelector('.pcard.pcounterc');
      if (card) card.click(); await new Promise(z => setTimeout(z, 400)); const v = window.__allText('#pSlide'); OV.present.close(); return v; });
    ok(/Premium: before R2,900\.00 p\.m\.\s+\|\s+after R3,100\.00 p\.m\./.test(PR) && !/re-issued|query with/.test(PR), '(4) the Presentation: before R2,900.00, no adviser wording: ' + (PR.match(/Premium: [^\n]*/) || [''])[0]);
    const CK = await p.evaluate(() => OV.app.last.problems.filter(x => /^counter\.(reissue|noload)$/.test(x.id)).map(x => x.id + '|' + x.severity + '|' + x.message));
    ok(CK.length === 1 && CK[0] === 'counter.reissue|amber|BrightRock re-issued the signed quote as CP 130000005 from 01/01/2027 at R2,876.40 (was R2,900.00, signed CP 130000001, start 01/12/2026), difference -R23.60. The counter offer\'s premium before is the signed R2,900.00.', '(4) one amber re-issue check, to the cent; with a loading no premium query: ' + CK.join(' / '));
    ok(!/re-issued|query with/.test(PDF), '(4) the PDF has no adviser wording');
    /* (4, Paul 10:24 / 10:28) no loading: an explained difference (the start date moved 01/12/2026 to 01/01/2027) shows NOTHING; the same start date makes R2,876.40 against the signed R2,900.00 an amber query */
    await p.evaluate(() => { const c = OV.calc.allQuotes(OV.app.state).filter(q => q.counterOf && q.number === '130000006')[0]; c.terms.loadings = []; c.offer.revPremium = 2876.4; c.offer.quotePremium = 2876.4; c.premium = 2876.4; OV.app.go('policies'); }); await p.waitForTimeout(400);
    const CK1 = await p.evaluate(() => OV.app.last.problems.filter(x => x.id === 'counter.noload').length);
    ok(CK1 === 0, '(4) no loading, start date moved: explained, no check and no note (' + CK1 + ')');
    await p.evaluate(() => { const c = OV.calc.allQuotes(OV.app.state).filter(q => q.counterOf && q.number === '130000006')[0]; c.offer.startDate = '01/12/2026'; OV.app.go('policies'); }); await p.waitForTimeout(400);
    const CK2 = await p.evaluate(() => OV.app.last.problems.filter(x => x.id === 'counter.noload').map(x => x.severity + '|' + x.message));
    ok(CK2.length === 1 && CK2[0] === 'amber|No loading on this counter offer, so its premium should equal the signed quote: signed CP 130000001 R2,900.00 (start 01/12/2026) vs counter offer CP 130000006 R2,876.40 (start 01/12/2026), difference -R23.60; the letter names the signed quote as re-issued CP 130000005 R2,876.40 (start 01/12/2026): query with BrightRock.', '(4) no loading, nothing printed explains it: one amber query naming both: ' + CK2.join(' / '));
    /* once the client signs the counter offer, it is the accepted change */
    await p.evaluate(() => { const c = OV.calc.allQuotes(OV.app.state).filter(q => q.counterOf && q.number === '130000006')[0]; c.status = 'accepted'; OV.app.go('policies'); }); await p.waitForTimeout(400);
    const PEND2 = await p.evaluate(() => [...document.querySelectorAll('#main .pendrow')].map(e => e.innerText).join(' | '));
    ok(/Accepted change: this policy becomes R2,876\.40 p\.m\./.test(PEND2), '(2) an accepted counter offer is the accepted change: ' + PEND2);
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'run: ' + e.message); }
  await b.close(); srv.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
