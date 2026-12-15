/* Client Overview Studio 3.9.2 (Paul's GO 04/12 16:37 and his answers): the Presentation redesign on the real page, over the INVENTED client Lena Voss (the same states as t-overview-uniform.js). The Studio's structure and names,
   the front page (logo tile, cards in the Studio's order), ONE heading card for a policy, a servicing quote and a new quote (title = kind + number, one meta line, the premium big, the red rates pill, EITHER the red
   Loadings & exclusions (n) button OR the green Standard rates), no duplicates (no grey detail line, the bar says just Monthly premium, no "On <policy>" line, no "included in this quote" line), the servicing "1 of n"
   selector, the hourglass Waiting period chip and its key point, the Instalment Protector sentence in the key points and "Instalment Protector, ceded to the bank" in red in the cell, line highlighting, View buttons
   everywhere ("Document not linked" when unreachable), "Not on document" whole in the ACI cell; the Studio's hourglass and the rates once in the Studio and the PDF. Fails on 3.9.1. Screenshots s392-*. */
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
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await require('./answer-type.js')(ctx);          // Studio 3.10: the personal-or-business question answered Personal
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  const txt = sel => p.evaluate(s => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, sel);
  const head = () => p.evaluate(() => { const h = document.querySelector('#pSlide .hcard'); if (!h) return null; const q = s => { const e = h.querySelector(s); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; };
    return { title: q('.htitle'), meta: q('.hmeta'), prem: q('.hprem'), rates: q('.rates'), terms: q('.termsbtn'), std: q('.stdrates'), view: !!h.querySelector('.dvbtn'), sw: q('.svsw') }; });
  const slideTxt = () => txt('#pSlide');
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(x => { const st = OV.store.fromJSON(x); OV.check.settleAll(st); OV.app.setState(st); }, STATE);
    /* the Studio: the hourglass, the rates once */
    await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); }); await p.waitForTimeout(300);
    ok(await p.evaluate(() => [...document.querySelectorAll('.ovt.std th')].some(t => t.querySelector('svg.hg') && /Waiting period/.test(t.textContent))), 'Studio: the Waiting period heading carries the hourglass');
    ok(await p.evaluate(() => [...document.querySelectorAll('.ovt.std tr.prem td')].every(t => !/smoker rates/i.test(t.textContent))), 'Studio: the Monthly premium bar no longer repeats the rates (they are beside the number)');
    ok(await p.evaluate(() => { const e = document.querySelector('.ovt.std small.ip'); return !!e && getComputedStyle(e).color === getComputedStyle(document.querySelector('.ovt.std small.ced')).color; }), 'Studio: the Instalment Protector note is red, like "To be ceded to the bank"');
    const pb = await p.evaluate(() => Array.from(new Uint8Array(OV.app.makePdf().output('arraybuffer')))), pf = out + '/s392.pdf'; fs.writeFileSync(pf, Buffer.from(pb));
    const ptx = cp.execFileSync('pdftotext', ['-layout', pf, '-']).toString();
    ok(/Monthly premium/.test(ptx) && !/Monthly premium\s+(?:Non-)?[Ss]moker rates/.test(ptx), 'PDF: the Monthly premium bar no longer repeats the rates');
    /* the Presentation */
    await p.click('#btnPresent'); await p.waitForTimeout(600);
    const tabs = await p.evaluate(() => [...document.querySelectorAll('#pTabs .ptab')].map(t => t.innerText.replace(/\s+/g, ' ').trim()));
    const WANT = ['Front page', 'Your risk policy', 'Group risk benefits', 'Investments', 'Retirement and pension / provident funds', 'Medical aid, will & short-term', 'Needs & shortfall', 'Servicing quotes', 'New policy quotes', 'Investments & goals', 'Business'];
    ok(tabs.length >= 4 && tabs.every(t => WANT.indexOf(t) >= 0) && tabs.every((t, i) => !i || WANT.indexOf(t) > WANT.indexOf(tabs[i - 1])) && tabs.indexOf('Servicing quotes') > 0, 'the tabs in the Studio\'s order with client-friendly names, the empty ones left off: ' + tabs.join(' | '));
    ok(await p.evaluate(() => !!document.querySelector('#pSlide .phero .hlogo img')), 'the front page banner has the Wealth Revolution logo on a white tile');
    const secs = await p.evaluate(() => [...document.querySelectorAll('#pSlide .psec')].map(s => s.getAttribute('data-sec') + ':' + [...s.querySelectorAll('.cth')].map(c => c.innerText).join(',')));
    ok(!secs.some(x => /^also/.test(x)) && /^now:Your risk policy,Group risk benefits,Retirement and pension \/ provident funds$/.test(secs[0] || '') && /^review:Servicing quotes/.test(secs[1] || ''), 'the front page: the Studio\'s order and names, the empty sections left off (this client has no investments, no FNA, nothing for medical aid, will or short-term): ' + secs.join(' / '));
    await p.screenshot({ path: out + '/s392-front.png' });
    /* the policy */
    await p.evaluate(() => OV.present.go('policies', undefined, 0)); await p.waitForTimeout(400);
    let H = await head();
    /* Studio 3.10.14 (Paul 10/12 17:12): the premium as printed or saved, never + the policy fee (3.10.2 added R20.00 here) */
    ok(H && /^BrightRock Policy schedule · /.test(H.title) && !/Disability to age/.test(H.meta) && /Broker on record/.test(H.meta) && /R2,300\.00/.test(H.prem) && /smoker rates/i.test(H.rates) && /^Loadings & exclusions \(5\)$/.test(H.terms) && H.view, 'the policy heading card: ' + JSON.stringify(H));
    let st = await slideTxt();
    ok(!/Rates: /.test(st) && !(await p.$('#pSlide .qdet')), 'the policy: no grey detail line (its facts are in the card and the table)');
    /* Studio 3.10.2: under "Monthly premium" only a policy-fee line may follow (never the rates); Studio 3.10.14: a saved premium with no reading of its fee shows none, and never + R20.00 */
    /* Studio 3.10.9 (the mock-up): a POLICY's premium sits in its Policy total row; the only total-premium row left is the fee line on its own */
    ok(await p.evaluate(() => { const fee = [...document.querySelectorAll('#pSlide tr[data-keys="total-premium"] td')].map(td => td.innerText.trim().replace(/\s+/g, ' ')); const pt = document.querySelector('#pSlide tr.tot.ptotal'); return fee.every(x => /^(?:Monthly premium\s*\u00b7?\s*)?includes BrightRock policy fee R20\.00$/.test(x)) && !!pt && /R2,300\.00/.test(pt.cells[pt.cells.length - 1].innerText); }), 'the bar says just "Monthly premium" (a policy: the premium in its Policy total row, the fee line alone)');
    ok(await p.evaluate(() => { const e = document.querySelector('#pSlide small.ipced'); return !!e && /Instalment Protector, (?:to be )?ceded to /.test(e.innerText) && getComputedStyle(e).color === 'rgb(179, 38, 30)'; }), 'the debt\'s income protector cell: "Instalment Protector, ceded to the bank" in red');
    ok(!/if you are retrenched/.test(st), 'the Instalment Protector sentence is not under the table');
    await p.screenshot({ path: out + '/s392-policy.png' });
    await p.evaluate(() => { const k = document.querySelector('#pres .pswitch:not(.on)'); if (k) k.click(); });          /* Studio 3.10.49: Key points start off (switched on in the top bar) */ await p.click('#pSlide .pbtn[data-p="ip"]'); await p.waitForTimeout(500);
    ok(/if you are retrenched/.test(await txt('#pPanel')), 'the sentence is the first Income protector key point');
    ok(await p.evaluate(() => { const b = document.querySelector('#pSlide .pbtn[data-p="wait"]'); return !!b && !!b.querySelector('svg') && /Waiting period/.test(b.innerText); }), 'a Waiting period chip with the hourglass');
    ok(await p.evaluate(() => { const t = [...document.querySelectorAll('#pSlide th[data-pil="wait"]')]; return t.length > 0 && !!t[0].querySelector('svg'); }), 'the Waiting period heading carries the hourglass and can be clicked');
    await p.click('#pSlide .pbtn[data-p="wait"]'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => document.querySelectorAll('#pSlide td.hl[data-pil="wait"]').length > 0), 'the chip highlights the Waiting period column');
    ok(/waiting period of/.test(await txt('#pPanel')), 'its key point says the waiting period of this policy');
    await p.click('#pSlide tr[data-keys^="type:debt"] td.l'); await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.querySelectorAll('#pSlide tr.on[data-keys^="type:debt"]').length === 1), 'a click on a line highlights the whole row');
    /* the servicing quote */
    await p.evaluate(() => OV.present.go('svShortfall')); await p.waitForTimeout(400);
    H = await head(); st = await slideTxt();
    ok(H && /^BrightRock Servicing shortfall quote · CP /.test(H.title) && /Dated 05\/11\/2026/.test(H.meta) && /changes BrightRock policy /.test(H.meta) && /^Loadings & exclusions \(5\)$/.test(H.terms), 'the servicing quote heading card: ' + JSON.stringify(H));
    ok(!/On BrightRock policy|\bOn BrightRock\b/.test(st) && !/included in this quote/.test(st), 'no "On <policy>" line and no "included in this quote" line (every term is printed)');
    ok(/^‹?\s*1 of 3/.test(H.sw.replace(/[‹›]/g, '').trim()) || /1 of 3/.test(H.sw), 'the compact "1 of 3" servicing selector: ' + H.sw);
    await p.click('#pSlide .svsw [data-act="svgo"]'); await p.waitForTimeout(400);
    ok(/2 of 3/.test((await head()).sw), 'the selector moves to the next servicing quote');
    await p.screenshot({ path: out + '/s392-servicing.png' });
    ok(await p.evaluate(() => { const h = document.querySelector('#pSlide .phead'); return !!h && h.querySelector('.ptitle').innerText.trim() === 'Servicing quotes' && !!h.querySelector('.pico svg path'); }), 'the servicing page is headed "Servicing quotes" (never "change") with the servicing icon (Fix Skills chat, fault 1)');
    /* the new quote */
    await p.evaluate(() => OV.present.go('comparative')); await p.waitForTimeout(400);
    H = await head();
    ok(H && /^BrightRock Comparative quote · CP 130000600$/.test(H.title) && H.view, 'the new quote heading card: ' + JSON.stringify(H));
    const aci = await p.evaluate(() => { const e = document.querySelector('#pSlide td.mid .na.notdoc'); if (!e) return null; const td = e.closest('td'), cs = getComputedStyle(td); const tn = e.firstChild, t = tn.textContent; let i = 0, whole = true;
      t.split(' ').forEach(w => { const r = document.createRange(); r.setStart(tn, i); r.setEnd(tn, i + w.length); if (r.getClientRects().length !== 1) whole = false; i += w.length + 1; });
      return { whole, fits: e.scrollWidth <= td.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + 1, fs: getComputedStyle(e).fontSize }; });
    ok(!aci || (aci.whole && aci.fits && aci.fs === '12px'), '"Not on document" in the ACI cell: whole words, inside the cell, 12px like an ACI figure: ' + JSON.stringify(aci));
    await p.screenshot({ path: out + '/s392-new.png' });
    /* Fix Skills chat, fault 2: an FNA of an earlier review on Needs & shortfall: the card says its CP and date once; the note under it says only what is new */
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(() => { const q = OV.store.addQuote(OV.app.state, 'fna'); q.insurer = 'BrightRock'; q.number = '120000999'; q.date = '12/12/2025'; q.premium = 2400; OV.app.redraw(); });
    await p.click('#btnPresent'); await p.waitForTimeout(500); await p.evaluate(() => OV.present.go('needs')); await p.waitForTimeout(400);
    const fl = await txt('#pSlide .fnaline'), fh = await head();
    ok(/^No 20\d\d FNA on file; the latest FNA is from 2025$/.test(fl) && !/CP|12\/12\/2025/.test(fl) && fh && /CP 120000999/.test(fh.title) && /12\/12\/2025/.test(fh.meta), 'Needs & shortfall: the CP and date only in the card, the note only what is new: "' + fl + '"');
    /* View buttons everywhere */
    for (const t of ['group', 'investments', 'retire', 'other']) {
      const okT = await p.evaluate(t => { try { OV.present.go(t); } catch (e) { return 'error'; } return OV.present.ps.tab === t; }, t); if (okT !== true) continue;
      await p.waitForTimeout(350);
      ok(await p.evaluate(() => document.querySelectorAll('#pSlide .dvbtn').length > 0), t + ': the section has View buttons ("Document not linked" when unreachable)');
    }
    ok(await p.evaluate(() => [...document.querySelectorAll('#pres .dvbtn.nolinkdoc')].every(b => b.disabled && /Document not linked/.test(b.textContent))), 'a document that cannot be reached shows a disabled "Document not linked" button');
    /* Standard rates */
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(x => { const st = OV.store.fromJSON(x); OV.check.settleAll(st); OV.app.setState(st); }, STATE1);
    await p.click('#btnPresent'); await p.waitForTimeout(500);
    for (const g of [['policy', () => OV.present.go('policies', undefined, 0)], ['servicing', () => OV.present.go('svShortfall')], ['new', () => OV.present.go('comparative')]]) {
      await p.evaluate(g[1]); await p.waitForTimeout(350); const h = await head();
      ok(h && h.std === 'Standard rates' && !h.terms, g[0] + ': the green Standard rates in the heading card, no red button');
    }
    ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  } catch (e) { ok(false, 'script error: ' + e.message); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED ' + bad : 'ALL PASSED'); process.exit(bad ? 1 : 0);
});
