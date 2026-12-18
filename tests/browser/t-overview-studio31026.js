/* Client Overview Studio 3.10.26 (WR Skills Fixes 1, Paul's GO 12/12 18:45), item 2, on the INVENTED client Lena Voss (the same signed servicing quote and counter offer as t-overview-studio31024.js): TWO quotes in full, one under the
   other, nothing greyed: on top the quote the client SIGNED (status Signed, View quote, no View letter), below it the counter offer (its own CP, waiting for the client's signature, View quote and View letter). Measured on the
   screen (rule 34). Fails on 3.10.25 (the signed quote was one folded grey line under the counter offer). */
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
sv.status = 'accepted'; sv.signedFile = 'BR Shortfall Quote - ' + LV.CP.shortfall + ' - (L Voss) - signed.pdf'; sv.uw = 'both'; sv.signedDate = '20/11/2026'; sv.startDate = '01/12/2026';          // the signed quote: R2,900.00 (the fixture)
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
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 11.12.26.json'), STATE); await p.waitForTimeout(400);
    await p.evaluate(() => OV.app.go('review:servicing')); await p.waitForTimeout(500);
    const R = await p.evaluate(() => {
      const pair = document.querySelector('#main .signedpair'), cards = pair ? [...pair.querySelectorAll(':scope > article')] : [];
      const one = a => { const r = a.getBoundingClientRect(), hd = a.querySelector('header'), cs = getComputedStyle(a); let op = 1; for (let e = a; e; e = e.parentElement) op *= +getComputedStyle(e).opacity;
        return { top: r.top, bottom: r.bottom, h: r.height, head: hd ? hd.innerText.replace(/\s+/g, ' ') : '', badge: (a.querySelector('.statusbadge') || {}).textContent || '', mark: (a.querySelector('.signedmark:not([hidden])') || {}).textContent || '', views: [...hd.querySelectorAll('.dvbtn')].map(b => b.getAttribute('data-view') || b.textContent), folded: a.classList.contains('repline'), op: op, grey: !!a.closest('.replacedq'), filter: cs.filter }; };
      return { n: cards.length, cards: cards.map(one), replines: document.querySelectorAll('#main article.repline').length };
    });
    const [A, B] = R.cards;
    ok(R.n === 2, 'two full quote cards in the pair (' + R.n + ')');
    ok(!!A && !!B && A.bottom <= B.top + 1, 'the signed quote on top, the counter offer below it (' + (A && Math.round(A.bottom)) + ' <= ' + (B && Math.round(B.top)) + ')');
    ok(!!A && /^Signed( \d\d\/\d\d\/\d{4})?$/.test(A.mark) && /^Accepted with loadings and exclusions/.test(A.badge.trim()) &&          /* Studio 3.10.62: 'Signed' + the status chosen by hand */
       /CP 130000001|130000001/.test(A.head), 'the top card is the signed quote, Signed + its status: ' + (A && A.mark + ' / ' + A.badge));
    ok(!!A && !A.folded && !A.grey && A.op === 1 && A.h > 60, 'the signed quote is a full card, nothing greyed (opacity ' + (A && A.op) + ', ' + (A && Math.round(A.h)) + ' px high)');
    ok(!!A && A.views.length === 1, 'the signed quote: View quote only, no View letter (' + (A && A.views.join(', ')) + ')');
    ok(!!B && /130000006/.test(B.head) && /Pending client decision/i.test(B.badge) && B.views.length === 2 && !B.grey && B.op === 1, 'the counter offer: its own CP, waiting for the signature, View quote and View letter (' + (B && B.badge) + ' / ' + (B && B.views.length) + ')');
    ok(R.replines === 0, 'no folded grey line for the signed quote');
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'threw ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
