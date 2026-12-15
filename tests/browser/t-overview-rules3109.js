/* Client Overview Studio 3.10.9 (the Fix Skills chat, Paul 09/12 17:23): PROOF THAT THE PERSONAL RISK POLICY RULES ARE APPLIED, row by row (docs/OVERVIEW-CONTENT-STANDARD.md, "Personal risk
   policies - rules by policy type"), on the Studio screen, the PDF AND the Presentation, over ONE invented client (Lena Voss; invented spouse Piet Voss; invented ex-husband Tom Kruger; every
   figure and number invented) who has every kind: a BrightRock policy (need lines, a cession letter, an exclusion, a pay-out guide), a Momentum policy (one row, a Retrenchment Protector,
   99/99/9999, a newer Astute figure, typed terms), a joint Liberty policy whose schedule lists the spouse FIRST, a policy where she is only an insured life, a keyman policy and a Capital
   Legacy plan. Each check line starts with its row number. */
const { chromium } = require(process.argv[2] + '/playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const dir = process.argv[3], out = process.argv[4];
const LV = require('../fixtures/lena-voss.js');
global.FF = { util: require(path.resolve(dir) + '/js/util.js') }; global.window = global.window || global;
const OVn = { schema: require(path.resolve(dir) + '/js/ov-schema.js'), calc: require(path.resolve(dir) + '/js/ov-calc.js'), store: require(path.resolve(dir) + '/js/ov-store.js'), docs: require(path.resolve(dir) + '/js/ov-docs.js'), check: require(path.resolve(dir) + '/js/ov-check.js') };
const { calc, store, docs, check } = OVn;
const LETTER = 'BrightRock\n8 December 2026\nDear Ms L Voss\nOur service request number: 55501234\nBond/Loan account number: 3000 1234 56\nCession confirmation\nWe confirm that the policy below has been ceded (partial cession) to Absa Bank Limited.\n' +
  'The amounts ceded are R88 000.00 (2.46%) of Permanent disability benefit and R3 000 of Temporary benefit.\nThis policy covers: Ms L Voss\nPolicy number ' + LV.POLICY + '\nPolicy owner: Ms L Voss\nPurpose: Bond\nStart date: 01/02/2021';
const LFILE = 'Cession confirmation letter - Lena Voss - ' + LV.POLICY + ' - 55501234.pdf';
const ff = JSON.parse(JSON.stringify(LV.FF)); ff.f.marital = { v: 'Married ANC', st: 'confirmed' }; ff.f.gender = { v: 'Female', st: 'confirmed' }; ff.f.sp_name = { v: 'Piet Voss', st: 'confirmed' };
const s0 = LV.build(OVn, ff); check.settleAll(s0);
const br = calc.policies(s0)[0].item; br.lines.filter(l => l.type === 'debt')[0].bank = 'Absa';
br.terms = { loadings: [], exclusions: [{ no: '3', why: 'Medical', what: 'No cover for conditions of the spine', benefit: 'sev' }], src: { kind: 'schedule', file: 'BR Personal Covers - Policy Schedule.pdf' } };
br.cmp = { number: br.quoteNo || '130000009', activationDate: '01/01/2027', reason: null, rows: [{ key: 'total', today: 30000, projected: 80000, payoutDate: null }, { key: 'retirement', today: 30000, projected: 80000, payoutDate: '31/12/2046' }] };
docs.applyCession(s0, docs.cessionFromText(LETTER), LFILE);
const mo = { id: 'pmo', lines: [] }; s0.blocks.policies.items.push(mo);
docs.applyPolicy(s0, mo, { insurer: 'Momentum', product: 'Myriad', policyNo: '555000111', doc: '01/06/2018', premium: 900, aciText: 'Age rated', lines: [{ type: 'other', label: 'Myriad', term: '99/99/9999', life: { lump: 800000 }, sev: { lump: 300000 }, lsd: { lump: 800000 }, ip: { monthly: 15000 }, waiting: '1 month' }], extras: [{ name: 'Retrenchment Protector', monthly: 4000 }] }, 'Momentum PS - 555000111 - 10.03.26 - (L Voss).pdf');
mo.policyType = 'personal'; calc.addFigSrc(mo, { kind: 'schedule', date: '10/03/2026', v: { life: 800000, premium: 900 } }); calc.addFigSrc(mo, { kind: 'astute', date: '26/11/2026', v: { life: 840000, premium: 945 } });
mo.termsChoice = 'terms'; mo.termsText = { text: 'Exclusion 2 - Severe illness - any heart condition', src: { kind: 'typed', date: '09/12/2026' } };
const jt = { id: 'pjt', lines: [] }; s0.blocks.policies.items.push(jt);
docs.applyPolicy(s0, jt, { insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '912345678', doc: '01/03/2019', premium: 2345.67, joint: { lives: ['MR P VOSS', 'MRS L VOSS'] }, lines: [
  { type: 'other', label: 'Cover', lifeAssured: 'MR P VOSS', life: { lump: 2000000 }, ip: { monthly: 20000 } }, { type: 'other', label: 'Cover', lifeAssured: 'MRS L VOSS', life: { lump: 1500000 }, ip: { monthly: 12000 } }] }, 'Liberty PS - 912345678 - 01.03.19 - (L Voss).pdf');
jt.policyType = 'personal';
docs.applyAstutePolicies(s0, { policies: [{ insurer: 'Old Mutual', policyNo: '700999888', product: 'Whole Life', life: 3000000, premium: 4100, owner: 'Mr T Kruger', livesAssured: ['Mr T Kruger', 'Mrs L Voss'], clientRole: 'insured' }] }, 'Astute - 26.11.26.pdf', '26/11/2026');
const km = { id: 'pkm', lines: [] }; s0.blocks.policies.items.push(km);
docs.applyPolicy(s0, km, { insurer: 'Sanlam', product: 'Keyman Life', policyNo: '333444555', premium: 1500, lines: [{ type: 'other', label: 'Keyman', life: { lump: 5000000 } }] }, 'Sanlam PS - 333444555 - (Voss Holdings).pdf'); km.policyType = 'keyman';
const lg = s0.blocks.other.items.filter(x => x.key === 'legacy')[0]; lg.company = 'Capital Legacy'; lg.policyNo = 'PN90001234'; lg.premium = 650; lg.plan = { product: 'Legacy Protection Plan', benefits: [{ name: 'Immediate Liquidity', amount: 250000 }], planValue: 600000 };
check.settleAll(s0);
const OWN_LIFE = calc.fmtR2(900000 + 1250000 + 2500000 + 840000 + 1500000 + 3000000);
const STATE = (j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s0));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mjs': 'text/javascript' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const seg = (txt, from, to) => { const a = txt.indexOf(from); if (a < 0) return ''; const b = to ? txt.indexOf(to, a + from.length) : -1; return txt.slice(a, b > a ? b : undefined); };
srv.listen(0, async () => {
  const addr = 'http://localhost:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 }); await require('./allpages.js')(ctx);          // Studio 3.10.49: a long Presentation page is read on every sub-tab
  const errs = [], p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('dialog', d => d.accept());
  try {
    await p.goto(addr + 'overview.html'); await p.waitForTimeout(900); if (await p.$('#restoreDraft')) await p.click('#restoreNew');
    await p.evaluate(t => OV.app.openText(t, 'WR Overview - (Voss, Lena) - updated 09.12.26.json'), STATE); await p.waitForTimeout(400);
    await p.evaluate(() => { OV.app.go('policies'); OV.app.openAll(); }); await p.waitForTimeout(500);
    /* the Studio: each card's own text (heading + figures + inputs + Policy total + terms + details) */
    const S = await p.evaluate(() => { const cards = {}; [...document.querySelectorAll('#main table.pols tr.pol.ph')].forEach(h => { let n = h.closest('tbody'), txt = h.innerText, vals = []; n = n.nextElementSibling; while (n && !(n.getAttribute('data-comp') || '').startsWith('polrow') && !n.classList.contains('totbottom')) { txt += '\n' + n.innerText; vals = vals.concat([...n.querySelectorAll('input,textarea')].map(i => i.value), [...n.querySelectorAll('.ro')].map(x => x.textContent));          /* Studio 3.10.11 (item 9): a policy's lines are plain text */ n = n.nextElementSibling; } const m = /(\d{9})/.exec(h.innerText); if (m) cards[m[1]] = { txt: txt, vals: vals.join(' | ') }; });
      const t = document.querySelector('#main table.pols'), heads = [...t.querySelectorAll('tr.phd')].map(r => [...r.children].map(c => Math.round(c.getBoundingClientRect().left))), grand = [...t.querySelectorAll('tr.grand td')];
      return { cards, page: document.querySelector('#main').innerText, heads, grandX: grand.map(c => Math.round(c.getBoundingClientRect().left)), grand: grand.map(c => c.innerText.trim()), ptX: [...t.querySelectorAll('tr.ptotal')].map(r => [...r.children].map(c => Math.round(c.getBoundingClientRect().left))),
        aci1: [...document.querySelectorAll('#main tbody.plines')][0].querySelectorAll('td.aci1c').length, dread: (([...document.querySelectorAll('#main tbody.plines')][0].querySelector('tr.ln:last-child') || {}).innerText || ''), redref: [...document.querySelectorAll('#main tr.phd .polref')].map(x => x.innerText).join(' ') }; });
    const PDF = (await p.evaluate(() => OV.app.makePdf().output())).replace(/\\([()])/g, '$1');
    const presTab = async (rx) => p.evaluate(async (r) => { OV.present.open(); OV.present.go('policies'); await new Promise(z => setTimeout(z, 300)); if (r) { const t = [...document.querySelectorAll('#pSlide .polsubs .poltab')].filter(e => new RegExp(r).test(e.textContent))[0]; if (!t) return 'NO TAB ' + r; t.click(); await new Promise(z => setTimeout(z, 300)); } const x = window.__allText('#pSlide'); return x; }, rx);
    const P_ALL = await presTab(null), P_BR = await presTab('700700001'), P_MO = await presTab('555000111'), P_JT = await presTab('912345678'), P_IN = await presTab('700999888');
    const P_TOT = await p.evaluate(() => { const tc = (document.querySelector('#pSlide') || document.querySelector('#pres')); OV.present.go('policies'); return 1; });
    const P_COLS = await p.evaluate(async () => { OV.present.go('policies'); await new Promise(z => setTimeout(z, 300)); const all = [...document.querySelectorAll('#pSlide .polsubs .poltab')].filter(e => e.getAttribute('data-k') === 'all')[0]; if (all) { all.click(); await new Promise(z => setTimeout(z, 300)); } const t = [...document.querySelectorAll('#pSlide table.totcov, #pres table.totcov')][0]; return t ? t.querySelectorAll('colgroup col').length : 0; });
    const P_BIZ = await p.evaluate(async () => { OV.present.go('business'); await new Promise(z => setTimeout(z, 300)); return (document.querySelector('#pSlide') || document.querySelector('#pres')).innerText; });
    const P_OTHER = await p.evaluate(async () => { OV.present.go('other'); await new Promise(z => setTimeout(z, 300)); const x = (document.querySelector('#pSlide') || document.querySelector('#pres')).innerText; OV.present.close(); return x; });
    const BR = S.cards['700700001'] || { txt: '', vals: '' }, MO = S.cards['555000111'] || { txt: '', vals: '' }, JT = S.cards['912345678'] || { txt: '', vals: '' }, IN = S.cards['700999888'] || { txt: '', vals: '' };
    const pBR = seg(PDF, 'BrightRock 700700001', 'Momentum 555000111'), pMO = seg(PDF, 'Momentum 555000111', 'Liberty 912345678'), pJT = seg(PDF, 'Liberty 912345678', 'Old Mutual 700999888'), pIN = seg(PDF, 'Old Mutual 700999888', 'TOTAL COVERS');
    /* ROW 1: BrightRock single life */
    ok(/Household needs/.test(BR.txt) && /Debt/.test(BR.txt) && /Death-related needs/.test(BR.txt) && /Additional expense needs/.test(BR.txt), 'ROW 1 Studio: the need lines (household, debt, death-related, additional expense)');
    ok((S.dread.match(/N\/A/g) || []).length >= 4 && !/R0\.00/.test(S.dread), 'ROW 1 Studio: additional expense = severe illness only, every other cell N/A, never R0: ' + S.dread.replace(/\s+/g, ' ').slice(0, 120));
    ok(S.aci1 === 1 && /10% fixed/.test(BR.txt), 'ROW 1 Studio: ONE ACI box in BrightRock\'s words');
    ok(/12,400\.00/.test(BR.vals) && /Monthly\s*instalment/.test(BR.txt), 'ROW 1 Studio: the debt instalment from the Fact Find (R12,400.00)');
    ok(/change moment pay-out/i.test(BR.txt), 'ROW 1 Studio: the change moment pay-out');
    ok(/Exclusion 3/.test(S.redref) && /Non-smoker rates/.test(BR.txt) && /Ceded to Absa Bank Limited/.test(BR.txt) && /Cession letters \(1\)/.test(BR.txt), 'ROW 1 Studio: the exclusion in red under its pillar, smoker rates in red, the cession letter (green, Cession letters (1))');
    ok(!/Does not balance/.test(BR.txt), 'ROW 1 Studio: no income balance check on a policy (only on an FNA)');
    ok(/Additional expense needs/.test(pBR) && /Exclusion 3/.test(pBR) && /Non-smoker rates/.test(pBR) && /Ceded to Absa Bank/.test(pBR) && /Ceded \(1 cession letter on file\)/.test(pBR) && /change moment pay-out/i.test(pBR) && !/Does not balance/.test(pBR), 'ROW 1 PDF: the need lines, the exclusion, the rates, the cession, the pay-out; no balance check');
    ok(/Additional expense needs/.test(P_BR) && /Non-smoker rates/.test(P_BR) && /Ceded to Absa Bank Limited/.test(P_BR) && /Loadings & exclusions \(1\)/.test(P_BR) && /change moment pay-out/i.test(P_BR) && !/Does not balance/.test(P_BR), 'ROW 1 Presentation: the same on the BrightRock policy\'s page');
    /* ROW 2: any other insurer, single life */
    ok(/Myriad/.test(MO.vals) && /840,000\.00/.test(MO.vals) && /Whole of life \(WOL\)/.test(MO.txt + MO.vals) && !/99\/99\/9999/.test(MO.txt + MO.vals) && /4,000\.00/.test(MO.txt) && /Astute 26\/11\/2026/.test(MO.txt) && !/Total income protected/.test(MO.txt), 'ROW 2 Studio: one row, the Retrenchment Protector its own, WOL for 99/99/9999, the newer Astute figure wins and is named, no Total income protected');
    ok(/840,000\.00/.test(pMO) && /Whole of/.test(pMO) && /\(WOL\)|WOL/.test(pMO) && !/99\/99\/9999/.test(PDF) && /4,000\.00/.test(pMO) && !/Total income protected/.test(pMO), 'ROW 2 PDF: the same');
    ok(/840,000\.00/.test(P_MO) && /Whole of life \(WOL\)/.test(P_MO) && /4,000\.00/.test(P_MO) && !/Total income protected/.test(P_MO) && !/99\/99\/9999/.test(P_MO), 'ROW 2 Presentation: the same');
    /* ROW 3: joint life */
    const jo = (t) => t.indexOf('Mrs L Voss') >= 0 && t.indexOf('Mr P Voss') > t.indexOf('Mrs L Voss');
    ok(jo(JT.txt) && /not counted in Lena's totals/.test(JT.txt) && /Joint premium, covers both lives/.test(JT.txt) && !/Total covers|Total income protected/.test(JT.txt) && /Policy total \(Lena\)/.test(JT.txt), 'ROW 3 Studio: one card, Lena first though the schedule lists Piet first, Piet greyed and not counted, the joint premium once, no Total covers / Total income protected on it');
    ok(jo(pJT) && /not counted in/.test(pJT) && /Lena's totals/.test(pJT) && /Joint premium, covers both lives/.test(pJT) && !/Total covers|Total income protected/.test(pJT), 'ROW 3 PDF: the same');
    ok(jo(P_JT) && /not counted in Lena's totals/.test(P_JT) && /Joint premium, covers both lives/.test(P_JT) && !/Total income protected/.test(P_JT), 'ROW 3 Presentation: the same');
    /* ROW 4: a life on someone else's policy */
    ok(/Mr T Kruger/.test(IN.txt) && /not counted/.test(IN.txt) && /paid by the owner, Mr T Kruger/.test(IN.txt), 'ROW 4 Studio: the owner\'s row greyed and not counted, the premium paid by the owner');
    ok(/paid by the owner, Mr T Kruger/.test(pIN) && /not counted/.test(pIN), 'ROW 4 PDF: the same');
    ok(/paid by the owner, Mr T Kruger/.test(P_IN) && /not counted/.test(P_IN), 'ROW 4 Presentation: the same');
    /* ROW 5: business policy */
    const studioBiz = await p.evaluate(async () => { OV.app.go('biz:main'); await new Promise(z => setTimeout(z, 300)); return document.querySelector('#main').innerText; });
    ok(!S.cards['333444555'] && /333444555/.test(studioBiz) && /Keyman/.test(studioBiz) && /Total business cover/.test(studioBiz), 'ROW 5 Studio: the keyman policy is not under Personal risk policies; it is on Business cover with its own total');
    ok(/Existing business policies/.test(PDF) && /333444555/.test(seg(PDF, 'Existing business policies')) && !/333444555/.test(seg(PDF, 'BrightRock 700700001', 'TOTAL COVERS')), 'ROW 5 PDF: on the Business page, never among the personal cards');
    ok(/333444555/.test(P_BIZ) && !/333444555/.test(P_ALL), 'ROW 5 Presentation: on Business, not on Your risk policy');
    const ask = { insurer: 'Discovery', policyNo: '111222333', lines: [{ type: 'other', life: { lump: 100 } }], src: { kind: 'astute' } };
    ok(calc.policyUse(s0, ask).definite === false || !calc.policyUse(s0, ask).type, 'ROW 5 rule: a policy no document settles is asked about (Personal or business?)');
    /* ROW 6: Capital Legacy */
    const studioOther = await p.evaluate(async () => { OV.app.go('other'); await new Promise(z => setTimeout(z, 300)); return document.querySelector('#main').innerText; });
    ok(!/Capital Legacy|PN90001234/.test(S.page) && /PN90001234/.test(studioOther), 'ROW 6 Studio: never under Personal risk policies; under Medical aid, will & short-term');
    ok(!/PN90001234/.test(seg(PDF, 'BrightRock 700700001', 'TOTAL COVERS')) && /PN90001234/.test(PDF), 'ROW 6 PDF: the same');
    ok(!/Capital Legacy|PN90001234/.test(P_ALL) && /PN90001234|Capital Legacy/.test(P_OTHER), 'ROW 6 Presentation: the same');
    /* ROW 7: loadings and exclusions (another insurer: the choice and the box, the source shown) */
    ok(/Loadings and\/or exclusions/.test(MO.txt) && /Exclusion 2 - Severe illness - any heart condition/.test(MO.vals) && /Typed by Paul on 09\/12\/2026/.test(MO.txt), 'ROW 7 Studio: Standard rates / Loadings and/or exclusions, the box of terms, its source');
    ok(/Exclusion 2/.test(pMO) && /Typed by Paul on 09\/12\/2026/.test(pMO), 'ROW 7 PDF: the typed term and its source');
    ok(/Loadings & exclusions \(1\)/.test(P_MO), 'ROW 7 Presentation: the Loadings & exclusions button on the Momentum page');
    /* ROW 8: totals */
    const sameCols = S.heads.length >= 4 && S.heads.every(h => JSON.stringify(h) === JSON.stringify(S.heads[0])) && S.grandX.every(x => S.heads[0].indexOf(x) >= 0) && S.ptX.every(r => r.every(x => S.heads[0].indexOf(x) >= 0));
    ok(S.grand[1] === OWN_LIFE && /4,000\.00/.test(S.grand[5]) && sameCols, 'ROW 8 Studio (open): ONE TOTAL COVERS = her own cover (' + OWN_LIFE + ', Piet and the keyman never added), the Retrenchment its own column, every total under its pillar: ' + S.grand.join(' | '));
    await p.evaluate(async () => { OV.app.go('policies'); await new Promise(z => setTimeout(z, 200)); document.querySelectorAll('#main table.pols button.see.open').forEach(x => x.click()); });
    await p.waitForTimeout(400);
    const closed = await p.evaluate(() => { const t = document.querySelector('#main table.pols'); return { h: [...t.querySelector('tr.phd').children].map(c => Math.round(c.getBoundingClientRect().left)), g: [...t.querySelectorAll('tr.grand td')].map(c => Math.round(c.getBoundingClientRect().left)) }; });
    ok(closed.g.every(x => closed.h.indexOf(x) >= 0), 'ROW 8 Studio (closed): every total under its pillar');
    ok(PDF.indexOf(OWN_LIFE) > PDF.indexOf('TOTAL COVERS') && PDF.indexOf('TOTAL COVERS') > 0, 'ROW 8 PDF: TOTAL COVERS after the last card, her own life cover ' + OWN_LIFE);
    ok(P_ALL.indexOf(OWN_LIFE) >= 0 && P_COLS === 11, 'ROW 8 Presentation: her own life cover in TOTAL COVERS, on the eleven policy columns');
    ok(!errs.length, 'no page errors ' + errs.join(' | '));
  } catch (e) { ok(false, 'ran: ' + e.message); } finally { await b.close(); srv.close(); console.log(bad ? bad + ' failed' : 'all pass'); process.exit(bad ? 1 : 0); }
});
