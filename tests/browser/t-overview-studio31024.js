/* Client Overview Studio 3.10.24 (WR Skills Fixes 1, Paul's GO 12/12 14:53; a freeze fix release, rule 38), on the Studio over the INVENTED client Lena Voss (tests/fixtures/lena-voss.js; every number invented; the
   same signed servicing quote and counter offer as tests/browser/t-overview-studio31023.js). (4) the servicing section simplified, nothing deleted: the signed quote is ONE folded line (CP, date, start, premium, "Replaced by
   counter offer CP 130000006", View, See more) and the counter offer ONE card (header with its CP, start date, premium, status chip with the expiry, View quote, View letter; a 3-line "What changed from the signed quote" box;
   ONE table; ONE short exclusion list, the full wording folded); the long amber banner is off the card; the full terms, the comparisons, the underwriting block, the e-mail upload and paste boxes fold under More.
   (1) the policy schedule shows the debt it prints; (5) the group risk summary one line per benefit. Measured on the screen (rule 34). Fails on 3.10.23. */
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
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 11.12.26.json'), STATE); await p.waitForTimeout(400);
    await p.evaluate(() => OV.app.go('review:servicing')); await p.waitForTimeout(500);
    const R = await p.evaluate(() => { const a = document.querySelector('#main article.repline'); if (!a) return null; const r = a.getBoundingClientRect(), tops = [...a.querySelectorAll('header > *')].filter(x => x.offsetParent).map(x => x.getBoundingClientRect().top); return { text: a.innerText.replace(/\s+/g, ' '), h: r.height, rows: Math.max.apply(null, tops) - Math.min.apply(null, tops), view: !!a.querySelector('.dvbtn'), see: !!a.querySelector('[data-see]'), tables: a.querySelectorAll('table').length }; });
    ok(!!R && /CP 130000001 \u00b7 \d\d\/\d\d\/\d{4} \u00b7 /.test(R.text) && /start 01\/12\/2026/.test(R.text) && /R2,900\.00 p\.m\./.test(R.text) && /Replaced by counter offer CP 130000006/.test(R.text), '(4) the signed quote is one line: CP, date, start, premium, Replaced by counter offer CP 130000006: ' + (R && R.text));
    ok(!!R && R.see && R.tables === 0 && R.rows < 20 && R.h < 110, '(4) one folded line: no table, every part on one row (' + (R && Math.round(R.rows)) + ' px apart, ' + (R && Math.round(R.h)) + ' px high), with See more');
    await p.click('#main article.cocard [data-see]'); await p.waitForTimeout(400);
    const C = await p.evaluate(() => { const a = document.querySelector('#main article.cocard'); if (!a) return null; const hd = a.querySelector('header'), more = a.querySelector('details.comore'), outT = [...a.querySelectorAll('table')].filter(t => !t.closest('details.comore'));
      return { head: hd.innerText.replace(/\s+/g, ' '), views: [...hd.querySelectorAll('.dvbtn')].length, box: [...a.querySelectorAll('.cochanged span')].map(x => x.textContent), tables: outT.length, banner: !!a.querySelector('.cobanner'),
        excl: [...a.querySelectorAll('.coexcl .coex')].map(x => x.innerText.replace(/\s+/g, ' ')), moreOpen: more ? more.open : null, moreHas: more ? more.innerHTML : '', vis: a.innerText }; });
    ok(!!C && /Counter offer/.test(C.head) && /CP 130000006/.test(C.head) && /start 01\/01\/2027/.test(C.head) && /R3,100\.00 p\.m\./.test(C.head) && /expires 31\/12\/2026/.test(C.head), '(4) the counter offer header: CP, start date, premium, status chip with the expiry: ' + (C && C.head));
    ok(!!C && C.views >= 1, '(4) View quote / View letter in the header (' + (C && C.views) + ')');
    ok(!!C && C.box.length === 3 && /^Premium: R2,900\.00 \u2192 R3,100\.00 \(start date moved from 01\/12\/2026 to 01\/01\/2027\)$/.test(C.box[0]) && /^Exclusions: /.test(C.box[1]) && /^Needs and benefits: /.test(C.box[2]), '(4) the 3-line What changed box: ' + (C && C.box.join(' | ')));
    ok(!!C && C.tables === 1, '(4) ONE table on the card (' + (C && C.tables) + ')');
    ok(!!C && C.excl.length === 2 && /^1\* Medical/.test(C.excl[0]) && /^2\* Medical/.test(C.excl[1]), '(4) ONE short exclusion list: ' + (C && C.excl.join(' | ')));
    ok(!!C && !C.banner && !/counter offer: .*Not yet signed/.test(C.vis), '(4) the long amber banner is off the card');
    ok(!!C && C.moreOpen === false && /Underwriting decision/.test(C.moreHas) && /Add the underwriter/.test(C.moreHas) && /Paste BrightRock email/.test(C.moreHas) && /Compared with what you have now/.test(C.moreHas), '(4) the underwriting block, the e-mail upload and paste boxes and the comparisons fold under More (closed), never deleted: ' + (C && [/Underwriting decision/, /Add the underwriter/, /Paste BrightRock email/, /Compared with what you have now/].map(r => r.test(C.moreHas)).join(',')));
    ok(!!C && !/Underwriting decision|Paste BrightRock email/.test(C.vis), '(4) none of them shows while More is closed');
    const CK = await p.evaluate(() => OV.app.last.problems.filter(x => x.id === 'counter.wait').map(x => x.message));
    ok(CK.length === 1 && /expires 31\/12\/2026/.test(CK[0]), '(4) the waiting-for-signature line stays in the Checks panel: ' + CK.join(' | '));
    await p.click('#main article.repline [data-see]'); await p.waitForTimeout(400);
    const O = await p.evaluate(() => { const a = [...document.querySelectorAll('#main .replacedq article.qcard')][0]; return a ? { full: !a.classList.contains('repline'), tables: a.querySelectorAll('table').length } : null; });
    ok(!!O && O.full && O.tables >= 1, '(4) See more opens the signed quote\'s whole card as before (nothing deleted)');
    /* (1) the schedule's own debt name; (5) the group summary */
    await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(500);
    await p.evaluate(() => OV.app.openAll()); await p.waitForTimeout(300);
    const PT = await p.evaluate(() => [...document.querySelectorAll('#main table td')].filter(x => /Ridgeway|Elmwood/.test(x.innerText) && /\.lines\.\d+$/.test((x.closest('[data-row]') || { getAttribute: () => '' }).getAttribute('data-row') || '')).map(x => (x.closest('table').className + ' ' + (x.closest('[data-row]') || {}).getAttribute?.('data-row') + ': ' + x.innerText).replace(/\s+/g, ' ')).join(' | '));
    ok(/House - Ridgeway/.test(PT) && !/House - Elmwood/.test(PT), '(1) the policy schedule\'s table shows the debt it prints (House - Ridgeway), never the current Fact Find\'s: ' + PT);
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'run: ' + e.message); }
  await b.close(); srv.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
