/* Client Overview Studio 3.9.1 (Paul's GO 04/12 15:11): a SERVICING QUOTE on a policy with terms, compared item by item, on the real page, the real PDF and the Presentation. Invented client Lena Voss; the real client's case in shape.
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

function makeSv(nos) {
  const s = LV.build(OVn), pol = s.blocks.policies.items[0];
  OVn.docs.applyPolicy(s, pol, { insurer: 'BrightRock', product: 'Personal Cover', policyNo: LV.POLICY, scheduleDate: '21/10/2026', premium: 2300, aci: 10, lines: LV.quoteLines(), uwTerms: GRID() }, 'BR Cover Summary - 21.10.26.pdf');
  const g = GRID(); g.termsPage = 5; g.exclusions = g.exclusions.filter(e => nos.indexOf(parseInt(e.no, 10)) >= 0); g.cells = g.cells.map(c => Object.assign({}, c, { exclusions: c.exclusions.filter(x => nos.indexOf(parseInt(x, 10)) >= 0) })).filter(c => c.exclusions.length);
  const q = OVn.calc.allQuotes(s).filter(x => x.number === LV.CP.shortfall)[0];
  OVn.docs.applyQuote(s, 'svShortfall', { insurer: 'BrightRock', number: q.number, date: '05/11/2026', premium: 2900, lines: LV.quoteLines(), uwTerms: g }, 'BR Serv Quote - ' + q.number + ' - 05.11.26.pdf', { onPolicy: q.onPolicy });
  OVn.check.settleAll(s); return (j => typeof j === 'string' ? j : JSON.stringify(j))(OVn.store.toJSON(s));
}
const ALL = makeSv([1, 2, 3, 4, 5]), FOUR = makeSv([1, 2, 3, 4]);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 });
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  const load = async j => { await p.evaluate(x => { const st = OV.store.fromJSON(x); OV.check.settleAll(st); OV.app.setState(st); }, j); await p.evaluate(() => OV.app.go('svShortfall')); await p.waitForTimeout(250); await p.evaluate(() => OV.app.openAll && OV.app.openAll()); await p.waitForTimeout(300); };
  const card = () => p.evaluate(() => { const c = [...document.querySelectorAll('#main .qcard')].filter(x => /130000001/.test(x.textContent))[0]; if (!c) return null; const h = {}; [...c.querySelectorAll('th')].forEach(t => { const r = [...t.querySelectorAll('small.polref')].map(x => x.textContent); if (r.length) h[t.childNodes[0].textContent.trim()] = r.join('|'); }); const blk = c.querySelector('.under.terms'); return { note: (c.querySelector('.svterms') || {}).textContent || '', heads: h, blk: blk ? blk.innerText.replace(/\s+/g, ' ') : '' }; });
  const pdfText = async name => { const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))); const fp = out + '/' + name; fs.writeFileSync(fp, Buffer.from(bytes)); return cp.execFileSync('pdftotext', [fp, '-']).toString().replace(/\s+/g, ' '); };
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    /* the real case: all five in the quote */
    await load(ALL); let c = await card();
    ok(c && c.note === 'This policy has loadings / exclusions (Exclusions 1-5): included in this quote', 'Studio: the short line, "included in this quote": ' + (c && c.note));
    ok(c && c.heads['Life cover'] === 'Exclusion 3' && c.heads['Severe illness'] === 'Exclusion 4&5' && /Exclusion 1&2/.test(c.heads['Lump sum disability'] || '') && !c.heads['Income protector'], 'Studio: the quote\'s pillar headings carry the same red marks as the policy: ' + JSON.stringify(c && c.heads));
    ok(c && /Loadings and exclusions/.test(c.blk) && /Invented condition number 5 and anything/.test(c.blk) && /this quote's Underwriting terms/.test(c.blk), 'Studio: the quote\'s own Loadings and exclusions block, as the quote prints it');
    ok(await p.evaluate(() => !(OV.app.last.problems || []).some(x => /terms\./.test(x.id) && /130000001/.test(x.where))), 'Studio: no amber check on this quote');
    await p.evaluate(() => { const b = [...document.querySelectorAll('#main .qcard')].filter(x => /130000001/.test(x.textContent))[0]; if (b) b.querySelector('.under.terms').scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(150);
    await p.screenshot({ path: out + '/s391-studio-all.png' });
    const pt = await pdfText('s391-all.pdf');
    ok(/Non-smoker rates/.test(pt), 'PDF (Paul 15:16): the rates beside the number');
    ok(/Exclusions 1-5\): included in this quote/.test(pt) && /Exclusion 4&5/.test(pt) && /Invented condition number 5 and anything/.test(pt), 'PDF: the short line, the marks and the quote\'s block');
    await p.click('#btnPresent'); await p.waitForTimeout(400); await p.evaluate(() => OV.present.go('svShortfall')); await p.waitForTimeout(400);
    let pv = await p.evaluate(() => document.querySelector('#pSlide').innerText.replace(/\s+/g, ' '));
    ok(!/included in this quote/.test(pv) && /Exclusion 3/.test(pv) && /Exclusion 4&5/.test(pv) && /Loadings & exclusions \(\d+\)/.test(pv), 'Presentation: the marks and the terms button; Studio 3.9.2: the red "included in this quote" line is dropped when every term is included (the marks show it; the Studio and the PDF keep it, above)');
    await p.screenshot({ path: out + '/s391-pres-all.png' });
    ok(await p.evaluate(() => { const r = document.querySelector('#pSlide .hcard .rates[data-uni=rates]'); return !!r && /Non-smoker rates/.test(r.textContent) && getComputedStyle(r).color === 'rgb(179, 38, 30)'; }), 'Presentation (Paul 15:16): the rates in red beside the quote\'s number');
    await p.click('#pSlide [data-act="tview"]'); await p.waitForTimeout(300);
    const big = await p.evaluate(() => { const w = document.querySelector('.termsov .tvw'); return w ? parseFloat(getComputedStyle(w).fontSize) : 0; });
    ok(big >= 20, 'Presentation (Paul 15:13): the full-size view in large text: ' + big + 'px');
    await p.screenshot({ path: out + '/s391-pres-termsview.png' });
    await p.click('.termsov [data-tvclose]'); await p.waitForTimeout(250);
    ok(!(await p.$('.termsov')), 'Presentation: Close returns to the same view');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); if (await p.$('#pres:not([hidden])')) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
    ok(await p.evaluate(() => [...document.querySelectorAll('#main .qcard')].some(c => /130000001/.test(c.textContent) && c.querySelector('header .rates.red'))), 'Studio (Paul 15:16): the rates in red beside the quote\'s number');
    /* Exclusion 5 missing from the quote */
    await load(FOUR); c = await card();
    ok(c && /make sure they are included in this quote before it is loaded into the overview$/.test(c.note), 'Studio: one missing: the full warning stays');
    ok(c && c.heads['Severe illness'] === 'Exclusion 4', 'Studio: the marks show only what the quote prints');
    ok(await p.evaluate(() => (OV.app.last.problems || []).some(x => x.id === 'terms.missing' && /Exclusion 5 \(severe illness\)/.test(x.message))), 'Studio: an amber check names exactly Exclusion 5 (severe illness)');
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'script error: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
