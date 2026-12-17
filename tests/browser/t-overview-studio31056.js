/* Client Overview Studio 3.10.56 (rule 52, Paul 16/12 20:43: 'If it's in the email then it is confirmed and must be added to the pdf and presentation'): a counter offer on a servicing quote of the INVENTED client Lena Voss
   (tests/fixtures/lena-voss.js; every number invented), its letter's loading and exclusions and the reason from the underwriter's e-mail (sender at the insurer) read as on Load: the Studio shows no Terms checked and no amber
   reason, the Presentation's Counter offer terms and the PDF show the reason at once. A reason from a sender who is not an insurer stays amber and off both. Fails on 3.10.55 (all amber until a click; nothing on the PDF). */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3];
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
const REASON = 'Invented finding at the medical examination: raised blood pressure.';
docs.applyReason(c0, { reason: REASON, from: 'BrightRock Underwriting <underwriting@brightrock.co.za>', date: '04/12/2026', subject: 'Cover proposal number: 130000006 - Life insured: Lena Voss', numbers: ['130000006'] }, 'BR Underwriting reason - 130000006 - 04.12.26 (L Voss).msg');
check.settleAll(s0);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s0));
const s1 = store.fromJSON(STATE), c1 = calc.allQuotes(s1).filter(q => q.counterOf)[0];
c1.terms.reason = { text: 'Invented reason from a forwarded office note.', st: 'verify', by: 'page', src: { kind: 'uwemail', file: 'note.eml', sender: 'office@example.com' } };
const STATE2 = (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s1));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
async function look(p, json) {
  await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 11.12.26.json'), json); await p.waitForTimeout(400);
  await p.evaluate(() => OV.app.go('review:servicing')); await p.waitForTimeout(500);
  await p.evaluate(() => { const b = document.querySelector('#main article.cocard [data-see]'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelectorAll('#main article.cocard details.comore').forEach(d => { d.open = true; })); await p.waitForTimeout(200);
  const S = await p.evaluate(() => ({ btn: document.querySelectorAll('#main [data-confirmterms]').length, line: [...document.querySelectorAll('#main [data-uwreason-line]')].map(x => ({ t: x.innerText, amber: x.classList.contains('tocheck') })) }));
  const P = await p.evaluate(async () => { const w = ms => new Promise(z => setTimeout(z, ms)); OV.present.open(); OV.present.go('svShortfall'); await w(400); const sl = () => document.querySelector('#pSlide');
    const tabs = [...sl().querySelectorAll('[data-svtab]')]; const co = tabs.filter(x => /^Counter offer/.test(x.textContent.trim()))[0]; if (co) { co.click(); await w(400); }
    let all = window.__allText('#pSlide'); const ct = [...sl().querySelectorAll('.psubs .psub')].filter(x => x.textContent.trim() === 'Counter offer terms')[0]; if (ct) { ct.click(); await w(400); all += '\n' + window.__allText('#pSlide'); }
    OV.present.close(); return all; });
  const PDF = (await p.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
  return { S, P, PDF };
}
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    const A = await look(p, STATE);
    ok(A.S.btn === 0, '1. the Studio: no Terms checked button (the letter and the insurer\u2019s e-mail are confirmed): ' + A.S.btn);
    ok(A.S.line.some(x => x.t.indexOf(REASON) >= 0 && !x.amber), '1. the Studio: the reason is shown, not amber: ' + JSON.stringify(A.S.line));
    ok(A.P.indexOf(REASON) >= 0, '1. the Presentation shows the reason at once');
    ok(A.PDF.indexOf('Reason: ' + REASON) >= 0, '1. the PDF prints the reason at once');
    ok(/Exclusion 2[^\n]*Invented lower back condition/.test(A.P) && /Invented lower back condition/.test(A.PDF), '1. the letter\u2019s exclusion in the Presentation and the PDF');
    const B = await look(p, STATE2);
    ok(B.S.line.some(x => /forwarded office note/.test(x.t) && x.amber) && B.S.btn === 1, '2. a reason from a sender who is not an insurer stays amber with Terms checked: ' + JSON.stringify(B.S));
    ok(!/forwarded office note/.test(B.P) && !/forwarded office note/.test(B.PDF), '2. and is not on the Presentation or the PDF until ticked');
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'run: ' + e.message); }
  await b.close(); srv.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
