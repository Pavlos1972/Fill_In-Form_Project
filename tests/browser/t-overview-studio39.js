/* Client Overview Studio 3.9 (Paul's GO 04/12 14:05, the Fix Skills chat's correction of the same day): loadings and exclusions on a CURRENT POLICY, on the real page, the real PDF and the Presentation.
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
const EXCL = make(GRID()), LOAD = make({ status: 'printed', termsPage: 6, cells: [{ need: 'needs', column: 'death', loading: 25, exclusions: [] }], exclusions: [] }), UNREAD = make({ status: 'unreadable', unreadablePages: [6], cells: [], exclusions: [] });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 });
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  const load = async j => { await p.evaluate(x => { const st = OV.store.fromJSON(x); OV.check.settleAll(st); OV.app.setState(st); }, j); await p.evaluate(() => OV.app.go('policies')); await p.waitForTimeout(250); };
  const heads = () => p.evaluate(() => { const o = {}; [...document.querySelectorAll('#main th')].forEach(t => { const r = [...t.querySelectorAll('small.polref')].map(x => x.textContent); if (r.length) o[t.childNodes[0].textContent.trim()] = r.join(' | '); }); return o; });
  const pdfText = async name => { const bytes = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))); const fp = out + '/' + name; fs.writeFileSync(fp, Buffer.from(bytes)); return cp.execFileSync('pdftotext', [fp, '-']).toString().replace(/\s+/g, ' '); };
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    /* 1. exclusions read from the schedule's Underwriting terms page */
    await load(EXCL); await p.evaluate(() => OV.app.openAll && OV.app.openAll()); await p.waitForTimeout(300);
    const h = await heads();
    ok(h['Life cover'] === 'Exclusion 3', 'Studio: "Exclusion 3" in red under Life cover: ' + JSON.stringify(h));
    ok(h['Severe illness'] === 'Exclusion 4&5', 'Studio: "Exclusion 4&5" under Severe illness (the additional expense row is always severe illness)');
    ok(/Exclusion 1&2/.test(h['Lump sum disability'] || ''), 'Studio: "Exclusion 1&2" under Lump sum disability');
    ok(!h['Income protector'], 'Studio: nothing under Income protector');
    const blk = await p.evaluate(() => { const d = document.querySelector('#main .under.terms'); return d ? d.innerText.replace(/\s+/g, ' ') : ''; });
    ok(/Loadings and exclusions/.test(blk) && /Exclusions 1-5/.test(blk) && /Invented condition number 1 and anything/.test(blk) && /Medical/.test(blk), 'Studio: the Loadings and exclusions block with each exclusion\'s number, type and wording: ' + blk.slice(0, 200));
    ok(/policy schedule.*BR Cover Summary - 21\.10\.26\.pdf, page 6/.test(blk), 'Studio: where the terms were read (file and page)');
    const order = await p.evaluate(() => { const all = [...document.querySelectorAll('#main *')], t = document.querySelector('#main .under.terms'), tot = [...document.querySelectorAll('#main tr.tot.prem, #main tr.tot.ptotal')].pop(), cmp = document.querySelector('#main .cmph'); return { afterPrem: tot ? all.indexOf(t) > all.indexOf(tot) : false, beforeCmp: cmp ? all.indexOf(t) < all.indexOf(cmp) : true }; });
    ok(order.afterPrem && order.beforeCmp, 'Studio: the block sits below the premium and above the change moment pay-out');          /* Studio 3.10.9: a policy's premium is in its Policy total row (tr.tot.ptotal) */
    await p.evaluate(() => { const d = document.querySelector('#main .under.terms'); if (d) d.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(150);
    await p.screenshot({ path: out + '/s39-studio-exclusions.png' });
    const pt = await pdfText('s39-excl.pdf');
    ok(/Exclusion 3/.test(pt) && /Exclusion 4&5/.test(pt) && /Exclusion 1&2/.test(pt), 'PDF: the red labels under the pillar headings');
    ok(/Loadings and exclusions/.test(pt) && /Invented condition number 5 and anything/.test(pt), 'PDF: the block with the insurer\'s wording');
    ok(!/No loadings or exclusions apply/.test(pt), 'PDF: no "no terms" line');
    await p.click('#btnPresent'); await p.waitForTimeout(400);
    await p.evaluate(() => OV.present.go('policies', undefined, 0)); await p.waitForTimeout(400);
    let pres = await p.evaluate(() => document.querySelector('#pSlide').innerText.replace(/\s+/g, ' '));
    ok(/Exclusion 3/.test(pres) && /Exclusion 4&5/.test(pres) && /Exclusion 1&2/.test(pres), 'Presentation: the red labels under the pillar headings');
    ok(/Loadings & exclusions \(5\)/.test(pres) && await p.evaluate(() => !!document.querySelector('#pSlide .hcard .termsbtn[data-uni=terms]')) && !/Invented condition number 1/.test(pres), 'Presentation (Studio 3.9.1, Paul 15:13): a red Loadings and exclusions button, the wording not on the slide (Studio 3.9.2: "Loadings & exclusions (5)" in the heading card)');
    await p.click('#pSlide [data-act="tview"]'); await p.waitForTimeout(300);
    const tv = await p.evaluate(() => { const o = document.querySelector('.termsov'); return o ? o.innerText.replace(/\s+/g, ' ') : ''; });
    ok(/Invented condition number 1 and anything/.test(tv) && /Exclusion 5/.test(tv), 'Presentation: the button opens the full-size view with each exclusion\'s wording');
    await p.screenshot({ path: out + '/s39-pres-exclusions.png' });
    await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    ok(!(await p.$('.termsov')) && !!(await p.$('#pres:not([hidden])')), 'Presentation: Esc closes the view and returns to the same slide');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); if (await p.$('#pres:not([hidden])')) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
    /* 2. the servicing quote on that policy carries the red note */
    await p.evaluate(() => OV.app.go('svShortfall')); await p.waitForTimeout(300); await p.evaluate(() => OV.app.openAll && OV.app.openAll()); await p.waitForTimeout(300);
    const sv = await p.evaluate(() => [...document.querySelectorAll('#main .svterms')].map(x => x.textContent));
    ok(sv.some(x => x === 'This policy has loadings / exclusions (Exclusions 1-5): make sure they are included in this quote before it is loaded into the overview'), 'Studio, Servicing quotes: the red note: ' + JSON.stringify(sv.slice(0, 1)));
    /* 2b. Paul's choice A (14:25): Needs & shortfall heads This review; its menu line says which FNA; the same order in the PDF and the Presentation; the servicing note in the PDF and the Presentation too */
    const nav = await p.evaluate(() => document.querySelector('#nav').innerText);
    const iRev = nav.search(/This review/i), iNeeds = nav.indexOf('Needs & shortfall'), iSv = nav.indexOf('Servicing quotes'), iWhere = nav.search(/Where the client is now/i);
    ok(iWhere >= 0 && iRev > iWhere && iNeeds > iRev && iSv > iNeeds, 'Studio menu: Needs & shortfall is at the top of This review, above Servicing quotes');
    ok(/No FNA on file/.test(nav.slice(iNeeds, iSv)), 'Studio menu: the Needs & shortfall line says No FNA on file (Lena has none)');
    const ps = await pdfText('s39-order.pdf'), no = re => { const m = new RegExp('(\\d+)\\. ' + re).exec(ps); return m ? +m[1] : -1; }, pM = no('Medical aid, will & short-term'), pN = no('Needs & shortfall'), pS = no('Servicing quotes');
    ok(pM > 0 && pN === pM + 1 && pS === pN + 1, 'PDF: Needs & shortfall after Where you are now, before Servicing quotes');
    ok(!/make sure they are included in this quote/.test(ps), 'PDF: the servicing-quote note "make sure they are included" is an instruction to the adviser: never printed (Studio 3.10.23, the rule of 3.10.20; the Studio keeps it)');
    await p.click('#btnPresent'); await p.waitForTimeout(400);
    const tabs = await p.evaluate(() => document.querySelector('#pres').innerText.replace(/\s+/g, ' '));
    const tR = tabs.search(/This review/i), tN = tabs.indexOf('Needs & short'), tS = tabs.search(/Servicing quotes/);          // Studio 3.9.2: always Servicing quotes
    ok(tR >= 0 && tN < 0 && tS > tR, 'Presentation: Lena has no FNA, so Needs & shortfall is left off the Presentation (Studio 3.9.2: an empty section has no tab; the Studio and the PDF keep it, above) and This review starts with Servicing quotes: ' + tabs.slice(0, 300));
    await p.evaluate(() => { OV.present.close(); const st = OV.app.state, q = OV.store.addQuote(st, 'fna'); q.insurer = 'BrightRock'; q.number = '190000009'; q.date = '01/12/2026'; q.premium = 1000; window.__s39fna = q; OV.app.redraw(); }); await p.click('#btnPresent'); await p.waitForTimeout(400);          // an FNA of this review, only for this check
    const tabs2 = await p.evaluate(() => document.querySelector('#pTabs').innerText.replace(/\s+/g, ' '));
    const t2R = tabs2.search(/This review/i), t2N = tabs2.indexOf('Needs & short'), t2S = tabs2.search(/Servicing quotes/);
    ok(t2R >= 0 && t2N > t2R && t2S > t2N, 'Presentation: with an FNA the Needs & shortfall tab heads This review, before Servicing quotes: ' + tabs2);
    await p.evaluate(() => { OV.present.close(); window.__s39fna.removed = true; OV.app.redraw(); }); await p.click('#btnPresent'); await p.waitForTimeout(400);
    await p.evaluate(() => OV.present.go('svShortfall')); await p.waitForTimeout(400);
    const pv = await p.evaluate(() => document.querySelector('#pSlide').innerText.replace(/\s+/g, ' '));
    ok(!/make sure they are included in this quote/.test(pv), 'Presentation: never the adviser\'s "make sure they are included" instruction (Studio 3.10.23)');
    await p.screenshot({ path: out + '/s39-pres-servicing.png' });
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); if (await p.$('#pres:not([hidden])')) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
    /* 3. a 25% loading on life cover only */
    await load(LOAD); await p.evaluate(() => OV.app.openAll && OV.app.openAll()); await p.waitForTimeout(300);
    const h2 = await heads();
    ok(h2['Life cover'] === '25% loading' && !h2['Lump sum disability'], 'Studio: "25% loading" in red under Life cover only: ' + JSON.stringify(h2));
    const pt2 = await pdfText('s39-load.pdf');
    ok(/25% loading/.test(pt2), 'PDF: the 25% loading');
    await p.screenshot({ path: out + '/s39-studio-loading.png' });
    /* 3b. Paul 14:29: Payer Spouse but both instalments filled = JOINT: the client's own instalment and "50% of instalment paid by spouse", never "paid by spouse"; on the screen, in the PDF, in the Presentation */
    await load(PAYER); await p.evaluate(() => OV.app.go('svShortfall')); await p.waitForTimeout(300); await p.evaluate(() => OV.app.openAll && OV.app.openAll()); await p.waitForTimeout(300);
    const sm = await p.evaluate(() => document.querySelector('#main').innerText);
    ok(/50% of instalment paid by spouse/.test(sm) && !/Monthly instalment paid by spouse/.test(sm), 'Studio: joint, never "paid by spouse"');
    const pp = await pdfText('s39-payer.pdf');
    ok(/50% of instalment paid by spouse/.test(pp) && !/Monthly instalment paid by spouse/.test(pp), 'PDF: joint');
    await p.click('#btnPresent'); await p.waitForTimeout(400); await p.evaluate(() => OV.present.go('svShortfall')); await p.waitForTimeout(400);
    const pq = await p.evaluate(() => document.querySelector('#pSlide').innerText);
    ok(/50% of instalment paid by spouse/.test(pq) && !/Monthly instalment paid by spouse/.test(pq), 'Presentation: joint');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); if (await p.$('#pres:not([hidden])')) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
    /* 4. a schedule page that could not be read: an amber check, never the "no terms" line */
    await load(UNREAD); await p.evaluate(() => OV.app.openAll && OV.app.openAll()); await p.waitForTimeout(300);
    const blk3 = await p.evaluate(() => { const d = document.querySelector('#main .under.terms'); return d ? d.innerText.replace(/\s+/g, ' ') : ''; });
    ok(/Loadings and exclusions not checked: BR Cover Summary - 21\.10\.26\.pdf page 6 could not be read/.test(blk3) && !/No loadings or exclusions apply/.test(blk3), 'Studio: the amber line, never the "no terms" line: ' + blk3);
    const pt3 = await pdfText('s39-unread.pdf');
    ok(!/No loadings or exclusions apply/.test(pt3) && !/not checked/.test(pt3), 'PDF: neither the "no terms" line nor the working words');
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'script error: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
