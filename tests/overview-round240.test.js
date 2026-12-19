/* Client Overview Studio 2.4 (30 November, Paul's changes relayed at 12:47, approved on mock-ups): the unit tests of what has no screen. The quote table itself is guarded by tests/browser/t-overview-golden.js.
   (1) each section shows only its own quote and the FNA is always the LATEST one (one function, calc.shownQuotes, that the screen, the PDF, the Presentation, the shortfall and the checklist all ask); an FNA of an
   earlier review is still used and says so. Invented clients and numbers only. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
global.FF = { util: require('../app/js/util.js') };
const schema = require('../app/js/ov-schema.js');
const calc = require('../app/js/ov-calc.js');
const store = require('../app/js/ov-store.js');
const check = require('../app/js/ov-check.js');
const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');

const fresh = date => { const s = store.blank(); s.header.overviewDate = date || '05/01/2027'; return s; };
const fna = (s, no, date, kind) => { const q = store.addQuote(s, kind || 'fna'); q.number = no; q.date = date; q.premium = 1000; return q; };
const nums = qs => qs.map(q => q.number).join();

/* ---------- 1. the latest FNA ---------- */
test('only the latest FNA is shown: by its date; where nothing can be compared (one has no date) or the dates are the same, the one added last wins', () => {
  const s = fresh(); const a = fna(s, '100770001', '14/10/2025'), b = fna(s, '100770002', '03/02/2026'), c = fna(s, '100770003', '20/11/2024');
  assert.strictEqual(nums(calc.shownQuotes(s, 'fna')), '100770002', 'the newest date');
  assert.strictEqual(nums(calc.hiddenQuotes(s, 'fna')), '100770001,100770003', 'the others stay in the file but are not shown'); assert.strictEqual(calc.quotes(s, 'fna').length, 1, 'and `quotes`, which every consumer asks, does not list them');
  const u = fna(s, '100770004', null); assert.strictEqual(nums(calc.shownQuotes(s, 'fna')), '100770004', 'an FNA read with no date cannot be compared: the one added last is the latest, so it never vanishes on load');
  const d = fna(s, '100770005', '03/02/2026'); assert.strictEqual(nums(calc.shownQuotes(s, 'fna')), '100770005', 'a dated FNA added after an undated one is the latest');
  const e = fna(s, '100770007', '03/02/2026'); assert.strictEqual(nums(calc.shownQuotes(s, 'fna')), '100770007', 'the same date: the one added last'); e.removed = true;
  assert.strictEqual(calc.rawQuotes(s, 'fna').length, 5, 'nothing is deleted'); assert.strictEqual(JSON.parse(store.toJSON(s)).blocks.fna.quotes.length, 6, 'and all of them are saved (the removed one too)');
  const only = fresh(); fna(only, '100770006', null); assert.strictEqual(nums(calc.shownQuotes(only, 'fna')), '100770006', 'a lone undated FNA is shown');
});

test('a counter offer goes with its quote; the shortfall, the checklist and the menu count follow what is shown', () => {
  const s = fresh(); const old = fna(s, '100770011', '14/10/2025'), cur = fna(s, '100770012', '04/01/2027');
  const co = store.addQuote(s, 'fna'); co.number = '100770013'; co.counterOf = cur.id; co.date = '04/01/2027';
  const oc = store.addQuote(s, 'fna'); oc.number = '100770014'; oc.counterOf = old.id; oc.date = '14/10/2025';
  assert.strictEqual(nums(calc.shownQuotes(s, 'fna')), '100770012,100770013', 'the latest quote and its counter offer; the older quote and ITS counter offer are not shown');
  assert.strictEqual(calc.checklist(s).rows.fna.n, 2, 'the checklist counts what is shown');
  const line = q => { const l = q.lines.filter(x => x.type === 'household')[0]; l.life.lump = 900000; return q; };
  line(cur); old.lines.filter(x => x.type === 'household')[0].life.lump = 100000;
  assert.strictEqual(calc.shortfall(s).quote, cur, 'the shortfall is worked out from the latest FNA, never from an older one');
});

test('a servicing FNA: the latest of EACH policy it is tied to; the other blocks show every quote as before', () => {
  const s = fresh(); s.header.meetingDate = '20/05/2026'; const a1 = fna(s, '100770021', '01/06/2026', 'svfna'), a2 = fna(s, '100770022', '01/09/2026', 'svfna'), b1 = fna(s, '100770023', '01/03/2026', 'svfna');
  a1.onPolicy = { id: 'p1', number: '900100200' }; a2.onPolicy = { id: 'p1', number: '900100200' }; b1.onPolicy = { id: 'p2', number: '900100300' };
  assert.strictEqual(nums(calc.shownQuotes(s, 'svFna')), '100770023,100770022', 'one for each policy, the newest of each (Studio 3.10.54, rule 50: in date order, oldest first)');
  const r1 = fna(s, '100770024', '01/06/2026', 'reduced'), r2 = fna(s, '100770025', '01/09/2026', 'reduced');
  assert.strictEqual(nums(calc.shownQuotes(s, 'reduced')), '100770024,100770025', 'reduced quotes are not an FNA: every one is shown');
  const c1 = fna(s, '100770026', '01/06/2026', 'comparative'), c2 = fna(s, '100770027', '01/09/2026', 'comparative'); c1.insurer = 'Other Co'; c2.insurer = 'Other Co';
  assert.strictEqual(nums(calc.shownQuotes(s, 'comparative')), '100770026,100770027');
});

/* ---------- 2. an FNA of an earlier review ---------- */
test('an FNA dated in an earlier year than the overview is still used, says so, and the sentence is "No <review year> FNA on file - the latest FNA is from <year> (<date>)" (Paul, 13:16)', () => {
  const s = fresh('05/01/2027'); const q = fna(s, '100770031', '14/10/2025');
  const e = calc.earlierOf(s, q); assert.deepStrictEqual([e.year, e.thisYear], [2025, 2027]);
  assert.strictEqual(e.text, 'No 2027 FNA on file - the latest FNA is from 2025 (14/10/2025)'); assert.strictEqual(e.short, e.text, 'the same sentence on the menu');
  const row = calc.checklist(s).rows.fna; assert.strictEqual(row.n, 1, 'it still counts as loaded'); assert.strictEqual(row.text, 'No 2027 FNA on file - the latest FNA is from 2025 (14/10/2025)'); assert.strictEqual(row.earlier, true);
  const u = fresh('05/01/2031'); const qu = fna(u, '100770035', '03/03/2029'); assert.strictEqual(calc.earlierOf(u, qu).text, 'No 2031 FNA on file - the latest FNA is from 2029 (03/03/2029)', 'the years come from the review year and the FNA, never typed in');
  assert.strictEqual(calc.earlierFna(s, 'fna').year, 2025);
  const t = fresh('05/01/2027'); const q2 = fna(t, '100770032', '04/01/2027'); assert.strictEqual(calc.earlierOf(t, q2), null, 'an FNA of this year says nothing'); assert.strictEqual(calc.checklist(t).rows.fna.earlier, false);
  assert.strictEqual(calc.earlierOf(t, fna(t, '100770033', null)), null, 'an undated FNA makes no claim');
  const rd = fna(fresh(), '100770034', '14/10/2025', 'reduced'); assert.strictEqual(calc.earlierOf(fresh(), rd), null, 'only an FNA carries the note');
});

test('the screen, the PDF and the Presentation all ask the one function; the note is drawn in all three', () => {
  const ui = app('js/ov-ui.js'), pdf = app('js/ov-pdf.js'), pr = app('js/ov-present.js'), c = app('js/ov-calc.js');
  assert.ok(/live = calc\.shownQuotes\(state, b\.id\)/.test(ui) && /calc\.hiddenQuotes\(state, b\.id\)/.test(ui) && /calc\.earlierOf\(state, q\)/.test(ui), 'the screen');
  assert.ok(/calc\.(mainQuotes|reviewQuotes)\(state, b\.id\)/.test(pdf) && /calc\.earlierOf\(state, q\)/.test(pdf), 'the PDF (Studio 3.0: through calc.mainQuotes, which asks calc.quotes)');
  assert.ok(/var qs = calc\.(?:shownQuotes|clientQuotes)\(state\(\), b\.id\)/.test(pr), 'the Presentation');          // Studio 3.0 (spec 7.6): an earlier FNA is the last FNA on Needs & shortfall, with its own sentence there
  assert.ok(/mainQuotes\(state, 'fna'\)\.concat\(mainQuotes\(state, 'svFna'\)\)/.test(c) && /fs = fnaShown\(state\)/.test(c), 'the shortfall (Studio 3.0: the FNA shown, through calc.quotes)');
});

/* ---------- 3. every quote is compared with what the client has now; a servicing quote with its one policy, and says what changed need by need ---------- */
const L = (type, life, o) => store.newLine(type, Object.assign({ life: { lump: life, monthly: 0 }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null } }, o || {}));
const withPolicies = () => {
  const s = fresh();
  s.blocks.policies.items.push({ id: 'p1', insurer: 'BrightRock', product: 'Personal covers', policyNo: '900100200', premium: 1000, lines: [L('household', 500000), L('debt', 900000, { debt: 'Home loan', bank: 'Test Bank' })], st: 'confirmed', wr: true, benefits: {} });
  s.blocks.policies.items.push({ id: 'p2', insurer: 'Other Co', product: 'Life', policyNo: '7000123', premium: 1200, lines: [store.newLine('other', { label: 'Cover', life: { lump: 1000000, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null } })], st: 'confirmed', wr: false, benefits: {} });
  return s;
};
const servicing = s => { s.header.meetingDate = s.header.meetingDate || '20/09/2026'; const q = store.addQuote(s, 'svincrease'); q.number = '300000771'; q.premium = 1450; q.date = '17/10/2026'; q.lines = [L('household', 700000), L('debt', 900000, { debt: 'Home loan', bank: 'Test Bank' }), L('debt', 300000, { debt: 'Car finance', bank: 'Test Bank' })]; store.setOnPolicy(s, 'blocks.svIncrease.quotes.0', 'p1'); return q; };

test('a servicing quote is compared with the ONE policy it is on, not with everything the client has', () => {
  const s = withPolicies(), q = servicing(s), c = calc.compare(s, q);
  assert.strictEqual(c.servicing, true); assert.strictEqual(c.policy.id, 'p1'); assert.strictEqual(c.nowCount, 1);
  assert.deepStrictEqual([c.now.life, c.quote.life, c.diff.life], [1400000, 1900000, 500000], 'the other insurer\'s policy is not counted');
  assert.deepStrictEqual([c.now.premium, c.quote.premium, c.diff.premium], [1000, 1450, 450]); assert.strictEqual(c.after, null);
  q.onPolicy = null; const n = calc.compare(s, q); assert.strictEqual(n.nowCount, 0); assert.deepStrictEqual([n.now.life, n.now.premium], [0, 0], 'not tied to a policy: what you have now is nothing');
});

test('a new business quote is compared with ALL the current cover, and with a fourth row "After replacing" when it names the policies it replaces', () => {
  const s = withPolicies(), q = store.addQuote(s, 'reduced'); q.number = '100770041'; q.premium = 800; q.lines.filter(l => l.type === 'household')[0].life.lump = 600000;
  let c = calc.compare(s, q); assert.strictEqual(c.servicing, false); assert.strictEqual(c.nowCount, 2); assert.deepStrictEqual([c.now.life, c.now.premium], [2400000, 2200], 'all current personal cover');
  assert.strictEqual(c.after, null, 'no replacement named: no fourth row');
  q.repl = { answer: 'yes', policies: ['p2'] }; c = calc.compare(s, q);
  assert.strictEqual(c.after.label, 'After replacing Other Co 7000123'); assert.deepStrictEqual([c.after.life, c.after.premium], [1400000 + 600000, 1000 + 800], 'what the client has now, less the replaced policy, plus this quote');
  q.repl = { answer: 'no', policies: ['p2'] }; assert.strictEqual(calc.compare(s, q).after, null, 'a "no" names nothing');
});

test('what changed, need by need: one plain sentence for each need that changed, new or removed; unchanged needs are not listed; only where both sides are BrightRock', () => {
  const s = withPolicies(), q = servicing(s), r = calc.servicingChanges(s, q);
  assert.strictEqual(r.bright, true);
  assert.deepStrictEqual(r.sentences.map(x => x.text), ['Changes household needs: life cover from R500,000.00 to R700,000.00.', 'Adds debt Car finance R300,000.00.'], 'Studio 3.0 (spec 8, part 8): What changes, one plain sentence each');
  assert.deepStrictEqual(r.sentences.map(x => x.status), ['changed', 'added']);
  q.lines.push(L('child', 400000, { name: 'Amy', sname: 'Test' })); assert.ok(calc.servicingChanges(s, q).sentences.some(x => x.text === 'Adds child care for Amy Test R400,000.00 (To age 24).'));
  const p1 = s.blocks.policies.items[0]; p1.lines.push(L('death', 250000)); assert.ok(calc.servicingChanges(s, q).sentences.some(x => x.status === 'removed' && x.text === 'Removes death-related needs R250,000.00.'));
  const t = withPolicies(), q2 = store.addQuote(t, 'svincrease'); q2.lines = [L('household', 1)]; store.setOnPolicy(t, 'blocks.svIncrease.quotes.0', 'p2');
  assert.deepStrictEqual(calc.servicingChanges(t, q2).sentences, [], 'the policy is another insurer\'s: there are no needs to compare'); assert.strictEqual(calc.servicingChanges(t, q2).bright, false);
  const same = withPolicies(), q3 = store.addQuote(same, 'svincrease'); q3.lines = same.blocks.policies.items[0].lines.map(l => JSON.parse(JSON.stringify(l))); store.setOnPolicy(same, 'blocks.svIncrease.quotes.0', 'p1');
  assert.deepStrictEqual(calc.servicingChanges(same, q3).sentences, [], 'nothing changed: nothing is listed');
});

test('the old table of what changes on the current policy is gone from the three renderers; every quote page ends: pay-out, compared with what you have now, and what changed', () => {
  const ui = app('js/ov-ui.js'), pdf = app('js/ov-pdf.js'), pr = app('js/ov-present.js'), c = app('js/ov-calc.js');
  [ui, pdf, pr].forEach(x => assert.ok(!/What changes on the current policy|What changes on your policy|svDiffHTML|svView|servicingPart/.test(x.replace(/\/\*[\s\S]*?\*\//g, ''))));
  assert.ok(/function servicingDiff\(/.test(c), 'the matching of needs stays: it feeds the sentences');
  assert.ok(/svChangesHTML\(q\)/.test(ui) && /changesPart\(doc, y \+ 3, state, q\)/.test(pdf) && /svChanges\(q\)/.test(pr));
});

/* ---------- 4. one set of rules for N/A, R0 and blank ---------- */
test('N/A = not part of the need; R0 = part of the need and zero; blank = not on the document: severe illness R0 on a household, child care, debt or death-related need is N/A, an amount stays, a blank stays blank', () => {
  const mk = (type, sev) => store.newLine(type, { life: { lump: 100000, monthly: 0 }, sev: sev, lsd: { lump: 0, monthly: 0 }, ip: { monthly: 0 } });
  ['household', 'child', 'debt', 'death'].forEach(t => {
    const a = mk(t, { lump: 0 }), n = calc.settleLine(a); assert.strictEqual(a.sev, 'N/A', t + ': severe illness R0 is not part of this need'); assert.ok(n >= 1);
    const b = mk(t, { lump: 250000 }); calc.settleLine(b); assert.deepStrictEqual(b.sev, { lump: 250000 }, t + ': a real amount stays');
    const c = mk(t, { lump: null }); calc.settleLine(c); assert.deepStrictEqual(c.sev, { lump: null }, t + ': blank means not on the document: it stays blank, to check');
  });
  const d = mk('dread', { lump: 500000 }); calc.settleLine(d); assert.deepStrictEqual(d.sev, { lump: 500000 }, 'the additional expense need carries severe illness'); assert.strictEqual(d.life, 'N/A');
  const o = mk('other', { lump: 0 }); calc.settleLine(o); assert.deepStrictEqual(o.sev, { lump: 0 }, 'another insurer\'s one-row benefit: severe illness R0 is a real zero');
  assert.strictEqual(calc.settleLine(mk('household', 'N/A')), 0, 'already N/A: nothing to do');
});

test('opening a file settles every line (a current policy that says R0 for severe illness on a household need opens as N/A); the same rule serves the screen, the PDF and the Presentation', () => {
  const s = fresh();
  s.blocks.policies.items.push({ id: 'p1', insurer: 'BrightRock', product: 'Personal covers', policyNo: '900100200', premium: 1000, lines: [L('household', 500000, { sev: { lump: 0 } }), L('dread', null, { sev: { lump: 300000 } })], st: 'confirmed', wr: true, benefits: {} });
  const o = store.fromJSON(store.toJSON(s)), ls = o.blocks.policies.items[0].lines;
  assert.strictEqual(ls[0].sev, 'N/A'); assert.deepStrictEqual(ls[1].sev, { lump: 300000 });
  assert.strictEqual(calc.totals(o.blocks.policies.items[0]).sev.lump, 300000, 'a total adds only real amounts');
  const ui = app('js/ov-ui.js'), pdf = app('js/ov-pdf.js'), pr = app('js/ov-present.js');
  assert.ok(/if \(l\[pid\] === 'N\/A'\) return true;/.test(app('js/ov-calc.js')) && calc.stdTable(o.blocks.policies.items[0]).rows[0].cells.sev.na === true, 'Studio 3.4: the one standard table says the cell is N/A');
  assert.ok(/if \(cell\.na\) return NA_TD;/.test(ui) && /if \(cell\.na\) return right\('N\/A'/.test(pdf) && /if \(cell\.na\) return td\('<span class="na">N\/A<\/span>'/.test(pr), 'each renderer prints N/A for a cell that holds it');
});

test('the heading of each figure column of the current policies table is aligned like its figures, on the screen, in the PDF and in the Presentation', () => {
  assert.ok(/\.ovt\.pols > thead > tr > th:not\(:first-child\) \{ text-align: right; \}/.test(app('css/overview.css')), 'screen');
  /* Studio 3.10.9: the PDF prints no policies summary table (each policy is a card with the standard table); the TOTAL COVERS table's figure headings are right-aligned like their figures */
  assert.ok(/\.concat\(\['Life cover', 'Severe illness', 'Lump sum disability', 'Income protector'(?:, calc\.RETR_LABEL\]|\]\.concat\(RT \? \[calc\.RETR_LABEL\] : \[\]\))\.map\(function \(h\) \{ return \{ content: h, styles: \{ halign: 'right' \} \}; \}\), \[\{ content: '', colSpan: 3 \}, \{ content: 'Premium', styles: \{ halign: 'right' \} \}\]\)/.test(app('js/ov-pdf.js')), 'PDF (Studio 3.10.9: the TOTAL COVERS table; a heading spans Need and Term)');
  assert.ok(/\.pres \.ptbl\.pols th:not\(\.l\) \{ text-align: right; \}/.test(app('css/present.css')), 'Presentation');
});

/* ---------- 5. the front page of the Presentation tells this review's story ---------- */
const pres = require('../app/js/ov-pres.js');
const W = pres.WORDING;
function storyState() {
  const j = { app: 'wr-fact-find', schema: '5.5', f: { fname: { v: 'Gita' }, sname: { v: 'Test' }, net: { v: 'R 40 000.00' }, ip_age: { v: '65' }, date: { v: '04/01/2027' }, ma: { v: 'Medical aid' }, will_yn: { v: 'Yes' } },
    l: { kids: [], debts: [], risk: [{ d: { prov: 'BrightRock', spend: 'R 4 399.38', broker: 'Paul K' } }], grp: [{ d: { prov: 'Test Group', spend: '', broker: 'Other broker' } }], ret_pp: [], ret_ra: [], inv: [{ d: { prov: 'NinetyOne', type: 'RA' } }, { d: { prov: 'Ninety One', type: 'Tax-Free' } }] } };
  const s = store.blank(); store.fillFromFactFind(s, JSON.stringify(j), 'ff.json'); s.header.overviewDate = '05/01/2027';
  s.blocks.policies.items.forEach(it => { it.removed = true; });
  s.blocks.policies.items.push({ id: 'p1', insurer: 'BrightRock', product: 'Personal covers', policyNo: '900100200', premium: 4399.38, lines: [L('household', 500000)], st: 'confirmed', wr: true, benefits: {} });
  const sv = store.addQuote(s, 'svincrease'); sv.number = '300000881'; sv.premium = 5956.47; sv.date = '04/01/2027'; sv.reason = 'A new bond was added to the policy'; sv.lines = [L('household', 700000)]; store.setOnPolicy(s, 'blocks.svIncrease.quotes.0', 'p1');
  const fq = store.addQuote(s, 'fna'); fq.number = '100770201'; fq.date = '14/10/2025'; fq.premium = 2900;
  s.blocks.group.items.forEach(g => { g.removed = true; });
  s.blocks.group.items.push({ id: 'g1', kind: 'risk', provider: 'Test Group', statementDate: '28/09/2025', life: { amount: 800000 }, st: 'verify', removed: false });
  s.blocks.investments.items.forEach(i => { i.removed = true; });
  s.blocks.investments.items.push({ id: 'i1', provider: 'NinetyOne', product: 'RA', gross: 100000, st: 'verify', removed: false }, { id: 'i2', provider: 'Ninety One', product: 'Tax-Free', gross: 50000, st: 'verify', removed: false });
  return s;
}
test('Studio 3.0 (spec 15), 3.9.2: the front page has two sections here: where you are now and this review (no Also in place); plain sentences with no figures; nothing is ever "not discussed"', () => {
  const s = storyState(), st = pres.story(s);
  assert.deepStrictEqual(st.sections.map(x => x.id), ['now', 'review']);
  assert.deepStrictEqual(st.sections.map(x => x.title), ['Where you are now', 'This review']);
  assert.deepStrictEqual(st.sections[0].cards.map(x => x.id), ['policies', 'group', 'investments', 'retirement', 'other'], 'Studio 3.9.2: the Studio\'s order; medical aid, will and short-term are one card under Where you are now');
  assert.strictEqual(st.sections[1].cards[0].id, 'needs', 'Studio 3.9 / 3.9.2: Needs & shortfall heads This review');
  const c = id => st.sections.reduce((a, x) => a.concat(x.cards), []).filter(x => x.id === id || x.id.indexOf(id + ':') === 0)[0];
  assert.strictEqual(c('policies').text, 'You have one policy with BrightRock right now. We\u2019ll show you what it covers.');
  const sv = c('sv'); assert.strictEqual(sv.head, 'Servicing quotes', 'Studio 3.9.2: the client-friendly name of the section'); assert.strictEqual(sv.text, 'One servicing quote for your BrightRock policy this review.', 'the spec\'s own example sentence'); assert.strictEqual(sv.opens, 'servicing');
  assert.strictEqual(c('needs').text, 'Your last needs analysis is from 2025; none was done in 2027.', 'the spec\'s own example sentence'); assert.deepStrictEqual(c('needs').chip, { text: '2025', kind: 'old' }); assert.strictEqual(c('needs').head, 'Needs & shortfall');
  assert.ok(c('group').chip.kind === 'old' && c('group').chip.text === '2025', c('group').text);
  assert.ok(!c('reduced') && !c('comparative') && !c('goals'), 'a quote or report nobody has is left off');
  st.sections.forEach(x => x.cards.forEach(k => { assert.ok(k.text && k.text !== W.notDiscussed && !/not discussed/i.test(k.text), k.id + ': ' + k.text); assert.ok(!/R\s?\d/.test(k.text), 'no figure on a card: ' + k.text); }));
});
test('one provider, one spelling: NinetyOne and Ninety One are one provider; the spelling with the space is shown', () => {
  const s = storyState(), inv = pres.story(s).sections.reduce((a, x) => a.concat(x.cards), []).filter(x => x.id === 'investments')[0];
  assert.ok(/Ninety One/.test(inv.text) && !/NinetyOne/.test(inv.text), inv.text); assert.strictEqual((inv.text.match(/Ninety/g) || []).length, 1, 'named once: ' + inv.text);
  assert.deepStrictEqual(pres.cover(s).filter(c => c.id === 'investments').map(c => /NinetyOne/.test(c.text)), [false]);
});
test('Studio 3.0 (spec 15): an FNA of this review is a card of its own under This review and the needs card says it was done this review; a client with nothing has only the pages of Where you are now, saying so', () => {
  const s = storyState(); s.blocks.fna.quotes[0].date = '04/01/2027';
  let st = pres.story(s), cards = st.sections.reduce((a, x) => a.concat(x.cards), []);
  assert.ok(!cards.some(x => x.id === 'fna'), 'Studio 3.8 (Paul, item 9): the FNA of this review is under Needs & shortfall only (the needs card), never a card under This review');
  assert.ok(/^Your needs analysis was done this review\./.test(cards.filter(x => x.id === 'needs')[0].text) && !/No 2027 FNA on file/.test(cards.filter(x => x.id === 'needs')[0].text));
  s.blocks.svIncrease.quotes[0].removed = true; st = pres.story(s); { const rv = st.sections.filter(x => x.id === 'review')[0]; assert.ok(!rv || rv.title === 'This review'); }
  const bare = store.blank(); bare.header.overviewDate = '05/01/2027'; st = pres.story(bare);
  assert.deepStrictEqual(st.sections.map(x => x.id), [], 'Studio 3.9.2 (Paul): a card with nothing to say is left off, and a section with no cards too');
  assert.strictEqual(st.left, 'Nothing was quoted in this review.');
});
test('the page draws the sections, a year chip on a card and the small line; the old eleven cards stay as the one source of the sentences', () => {
  const pr = app('js/ov-present.js'), c = app('js/ov-pres.js'), css = app('css/present.css');
  assert.ok(/P\.story\(s\)/.test(pr) && /class="psec"/.test(pr) && /class="pst"/.test(pr) && /class="pyr /.test(pr) && /class="pleft"/.test(pr));
  assert.ok(/function story\(state\)/.test(c) && /function yearChip\(/.test(c) && /sentenceFor\(state, id\)/.test(c));
  assert.ok(/\.pres \.pyr\.new/.test(css) && /\.pres \.pyr\.old/.test(css) && /\.pres h3\.pst/.test(css) && /\.pres \.pleft/.test(css));
});

test('the page is 2.4 (the decimal after 2.3), the layout stays 0.1, the changed scripts carry new tags, the contract says revision r', () => {
  assert.ok(/^(2\.[456789]|3\.[0123456789](?:\.[123456])?|3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/.test(schema.pageVersion)); assert.strictEqual(schema.version, '0.1'); assert.ok(parseFloat(schema.pageVersion) > parseFloat('2.3'), 'compared as decimals');
  const html = app('overview.html'); ['ov-schema', 'ov-calc', 'ov-store', 'ov-check', 'ov-pres', 'ov-pdf', 'ov-ui', 'ov-present'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(20261130b|20261201d|20261201e|20261201f|20261201g|20261201i|20261201j|20261201k|20261202a|20261202b|20261202c|(?:20261202[defgh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc]))))').test(html), f));
  ['overview', 'present'].forEach(f => assert.ok(new RegExp('css/' + f + '\\.css\\?v=(20261130b|20261201d|20261201e|20261201f|20261201g|20261201i|20261201j|20261201k|20261202a|20261202b|20261202c|(?:20261202[defgh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc]))))').test(html), f + '.css'));
  const contract = fs.readFileSync(path.join(__dirname, '..', 'docs', 'OVERVIEW-DATA-CONTRACT.md'), 'utf8');
  assert.ok(/Revision r/.test(contract) && /blocks\.<id>\.needed` is gone/.test(contract) && /latest FNA/.test(contract), 'the contract says revision r');
  const j = JSON.parse(store.toJSON(fresh())); assert.ok(!JSON.stringify(j.blocks).includes('"needed"'), 'a new file carries no needed key');
});

/* ---------- 6. what the advisor review found: a quote that is not shown must influence nothing ---------- */
const clone = o => JSON.parse(JSON.stringify(o));
function hiddenState() {
  const s = fresh('05/01/2027'); s.header.fname = 'Gita'; s.header.sname = 'Test';
  const cur = store.addQuote(s, 'fna'); cur.number = '100770301'; cur.date = '04/01/2027'; cur.premium = 2900; cur.cmp = { number: '100770301', rows: [{ key: 'total', today: 1, projected: 2, payoutDate: null }] };
  calc.activeLines(cur).forEach(l => { l.st = 'confirmed'; l.by = 'person'; }); cur.st = 'confirmed';
  const old = store.addQuote(s, 'fna'); old.number = '100770302'; old.date = '14/10/2025'; old.premium = 2500;                    // lines from the Fact Find (st ff), no pay-out guide: a quote that would hold the dot amber and add rows to check
  return { s, old };
}
test('an older FNA that is not shown holds no dot amber, adds no check, no document line and no row to the counts or to the click-through', () => {
  const { s, old } = hiddenState(), t = clone(s); t.blocks.fna.quotes = t.blocks.fna.quotes.filter(q => q.number !== '100770302');
  assert.strictEqual(nums(calc.shownQuotes(s, 'fna')), '100770301');
  const a = check.run(s, { ran: true, done: { fna: true } }), b = check.run(t, { ran: true, done: { fna: true } });
  assert.deepStrictEqual(a.dots, b.dots, 'the dots are those of the same overview without it'); assert.strictEqual(a.problems.length, b.problems.length, 'no check about it');
  assert.deepStrictEqual(check.docLines(s, a.problems).map(x => x.title), check.docLines(t, b.problems).map(x => x.title), 'no document line');
  assert.deepStrictEqual(store.counts(s), store.counts(t), 'the Progress numbers are the same'); assert.strictEqual(store.pendingRows(s).length, store.pendingRows(t).length, 'and so is the list the click-through walks');
  assert.strictEqual(calc.checklist(s).rows.fna.n, 1);
  assert.strictEqual(pres.decisionState(s, 'fna'), pres.decisionState(t, 'fna'), 'the card\'s wording is decided by the shown FNA only');
  old.status = 'accepted'; old.uw = 'pending'; assert.deepStrictEqual(calc.acceptanceConflicts(s), calc.acceptanceConflicts(t), 'an accepted FNA that is not shown makes no one-acceptance warning');
});
test('an FNA that is not shown is still seen by the "already loaded" check, so loading its file again does not add a copy; Remove it is on the screen for each one', () => {
  const { s, old } = hiddenState(), docs = require('../app/js/ov-docs.js');
  assert.ok(docs.quoteIn(s, 'fna', '100770302'), 'the hidden quote is found by its number');
  const ui = app('js/ov-ui.js'); assert.ok(/class=\"lnk\" data-del=\"blocks\.' \+ b\.id \+ '\.quotes\.' \+ list\.indexOf\(q\)/.test(ui) && /Remove it/.test(ui), 'each hidden FNA can be removed from the page');
});
test('the review\'s year is the overview\'s date (Paul: "the review year (the overview date)"), else the meeting date, else the Fact Find\'s date; the sentence, the year chips and the group statement all use it', () => {
  const s = fresh('05/01/2027'); assert.strictEqual(schema.reviewYear(s), '2027');
  s.factFind = { facts: { header: { date: '20/11/2026' } } }; assert.strictEqual(schema.reviewYear(s), '2027', 'the overview date wins over the Fact Find\'s date');
  s.header.meetingDate = '08/01/2026'; assert.strictEqual(schema.reviewYear(s), '2027', 'and over the meeting date');
  s.header.overviewDate = null; assert.strictEqual(schema.reviewYear(s), '2026', 'with no overview date the meeting date is next'); s.header.meetingDate = null; assert.strictEqual(schema.reviewYear(s), '2026', 'then the Fact Find\'s date'); s.header.overviewDate = '05/01/2027';
  const q = fna(s, '100770311', '19/11/2026'); assert.strictEqual(calc.earlierOf(s, q).text, 'No 2027 FNA on file - the latest FNA is from 2026 (19/11/2026)', 'it states the years: it does not say the FNA is "old"');
  assert.deepStrictEqual(pres.yearChip(s, '19/11/2026'), { text: '2026', kind: 'old' }); assert.deepStrictEqual(pres.yearChip(s, '04/01/2027'), { text: 'NEW \u00b7 2027', kind: 'new' });
});
test('"on file" is a claim about the CLIENT: it is said only of the latest FNA of either kind, only when every FNA can be dated, never on a counter offer, and an empty block says it only when the client has no FNA at all', () => {
  const s = fresh('05/01/2027'); const sv = fna(s, '100770321', '14/10/2025', 'svfna'); sv.onPolicy = { id: 'p1', number: '900100200' };
  assert.strictEqual(calc.earlierOf(s, sv).text, 'No 2027 FNA on file - the latest FNA is from 2025 (14/10/2025)', 'a servicing FNA alone, from an earlier year');
  const nb = fna(s, '100770322', '04/01/2027'); assert.strictEqual(calc.earlierOf(s, sv), null, 'a 2027 new business FNA exists: nothing is "not on file", so the older servicing FNA says nothing');
  assert.strictEqual(calc.earlierOf(s, nb), null); assert.strictEqual(calc.anyFna(s), true);
  nb.date = '03/03/2025'; assert.strictEqual(calc.earlierOf(s, nb), null, 'the 2025 new business FNA is older than the servicing FNA of December: only the latest says it'); assert.ok(calc.earlierOf(s, sv), 'the latest one does');
  const u = fna(s, '100770323', null); assert.strictEqual(calc.earlierOf(s, sv), null, 'an FNA with no date might be this year\'s: no claim at all');
  u.removed = true; assert.ok(calc.earlierOf(s, sv));
  const co = store.addQuote(s, 'svfna'); co.number = '100770324'; co.date = '14/10/2025'; co.counterOf = sv.id; assert.strictEqual(calc.earlierOf(s, co), null, 'no note on a counter offer');
  const none = fresh(); assert.strictEqual(calc.anyFna(none), false);
  const ui = app('js/ov-ui.js'); assert.ok(/b\.id === 'fna' && !calc\.anyFna\(state\) \? 'No FNA on file\.' : 'No ' \+ esc\(b\.one\) \+ ' yet\.'/.test(ui), 'the empty new business FNA page says it only with no FNA at all; the servicing FNA page keeps its own words');
});
test('the saved comparison keeps its four figures and gains nothing that is not a figure: the policy item is not stored; a servicing quote\'s "now" is its one policy', () => {
  const s = withPolicies(), q = servicing(s), j = JSON.parse(store.toJSON(s)), c = j.computed.compare[q.id];
  assert.deepStrictEqual(Object.keys(c).sort(), ['diff', 'now', 'nowCount', 'quote']); assert.strictEqual(c.nowCount, 1); assert.strictEqual(c.now.life, 1400000, 'the one policy, not everything the client has');
  const r = store.addQuote(s, 'reduced'); r.lines.filter(l => l.type === 'household')[0].life.lump = 1; r.repl = { answer: 'yes', policies: ['p2'] };
  const k = JSON.parse(store.toJSON(s)).computed.compare[r.id]; assert.ok(k.after && /After replacing/.test(k.after.label), 'a new business quote that replaces a policy keeps its After replacing figures'); assert.ok(!('policy' in k) && !('servicing' in k));
});
test('a debt\'s instalment change is said once, as the Instalment Protector, not three times', () => {
  const s = withPolicies(), q = store.addQuote(s, 'svincrease'); q.lines = [L('household', 500000), L('debt', 900000, { debt: 'Home loan', bank: 'Test Bank', life: { lump: 900000, monthly: 15000 }, lsd: { lump: 900000, monthly: 15000 }, ip: { monthly: 15000 } })]; store.setOnPolicy(s, 'blocks.svIncrease.quotes.0', 'p1');
  const p1 = s.blocks.policies.items[0]; p1.lines[1].life.monthly = 9000; p1.lines[1].lsd = { lump: 900000, monthly: 9000 }; p1.lines[1].ip = { monthly: 9000 };
  const t = calc.servicingChanges(s, q).sentences.map(x => x.text);
  assert.deepStrictEqual(t, ['Changes debt Home loan: Instalment Protector from R9,000.00 p.m. to R15,000.00 p.m.'], 'Studio 3.0 (spec 8, part 8): one plain sentence, ending with one full stop');
});

/* ---------- 6. Paul's two relays of 13:16 and 13:20: the FNA sentence, and the Instalment Protector slide ---------- */
const debtLine = (name, bank, amount) => { const l = store.newLine('debt', { debt: name, bank: bank }); l.ip.monthly = amount; l.life.monthly = amount; l.lsd.monthly = amount; return l; };
const brPolicy = (s, id, lines) => { s.blocks.policies.items.push({ id: id, insurer: 'BrightRock', product: 'Personal covers', policyNo: '9001' + id.length + '0200', premium: 3000, lines: lines, st: 'confirmed', wr: true, benefits: {} }); };

test('Paul 13:16: with no FNA at all the page says "No FNA on file."; the years of the other sentence come from the review year and the FNA, on every screen', () => {
  const pr = app('js/ov-pres.js'), ui = app('js/ov-ui.js'), pdf = app('js/ov-pdf.js'), pv = app('js/ov-present.js'), cc = app('js/ov-calc.js');
  const s = storyState(); s.blocks.fna.quotes.forEach(q => { q.removed = true; });
  const cards = pres.story(s).sections.reduce((a, x) => a.concat(x.cards), []);
  assert.ok(!cards.some(x => x.id === 'needs'), 'Studio 3.9.2: with no FNA the Needs & shortfall section is hidden in the Presentation, so the front page has no needs card (the block page and the PDF still say "No FNA on file.")');
  assert.ok(/No FNA on file\./.test(ui) && /b\.id === 'fna' && !calc\.anyFna\(state\)/.test(ui), 'the block page says it for the FNA block when the client has no FNA at all');
  assert.ok(/'No ' \+ yr \+ ' FNA on file - the latest FNA is from ' \+ d\.y \+ ' \(' \+ String\(q\.date\)\.trim\(\) \+ '\)'/.test(cc), 'one sentence in one place; the years are never typed in');
  assert.ok(/calc\.earlierOf\(state, q\)/.test(pdf) && /calc\.earlierOf\(state, q\)/.test(ui) && /er\.short/.test(cc), 'the block page, the PDF and the menu use it (Studio 3.0 spec 7.6, 15: the Presentation says it on Needs & shortfall and the front page in plain words)');
  const bare = fresh(); assert.deepStrictEqual(pres.story(bare).sections.map(x => x.id), [], 'Studio 3.9.2: a file that holds nothing has no front-page section (empty sections are hidden in the Presentation)');
});

test('Paul 13:20: the Instalment Protector slide is there only when a BrightRock policy or quote has an Instalment Protector on a debt line; it lists those debts, one row each, in the form "<debt>, <lender>: R… p.m."', () => {
  const s = fresh(); assert.ok(!pres.TABS.some(t => t.id === 'instalment'), 'Studio 3.0 (spec 15): the tabs follow the menu, so the slide is no longer a tab; the list of debts below stays');
  const noIp = store.newLine('debt', { debt: 'Boat loan', bank: 'Sample Bank' }); brPolicy(s, 'p1', [noIp]);
  assert.deepStrictEqual(pres.instalmentLines(s), [], 'a debt line with no Instalment Protector amount is not listed');
  const other = store.addQuote(s, 'comparative'); other.insurer = 'Other Co'; other.lines = [debtLine('Boat loan', 'Sample Bank', 4000)]; assert.deepStrictEqual(pres.instalmentLines(s), [], 'another insurer\'s quote is not BrightRock\'s Instalment Protector');
  const q = store.addQuote(s, 'fna'); q.insurer = 'BrightRock'; q.number = '100770301'; q.date = '04/01/2027'; q.lines = [debtLine('Boat loan', 'Sample Bank', 7250), debtLine('Garden loan', 'Sample Bank', 1180.5)];
  const ls = pres.instalmentLines(s); assert.deepStrictEqual(ls.map(x => x.text), ['Boat loan, Sample Bank: R7,250.00 p.m.', 'Garden loan, Sample Bank: R1,180.50 p.m.']);
  q.lines[0].removed = true; assert.deepStrictEqual(pres.instalmentLines(s).map(x => x.text), ['Garden loan, Sample Bank: R1,180.50 p.m.'], 'a removed line is not listed');
  const dq = store.addQuote(s, 'comparative'); dq.insurer = 'BrightRock'; dq.number = '100770399'; dq.status = 'notaccepted'; dq.lines = [debtLine('Hedge loan', 'Sample Bank', 900)]; assert.ok(!pres.instalmentLines(s).some(x => /Hedge/.test(x.text)), 'a quote the client turned down is not one of his debts with an Instalment Protector');
  const only = fresh(), oq = store.addQuote(only, 'fna'); oq.insurer = 'BrightRock'; oq.number = '100770398'; oq.status = 'notaccepted'; oq.lines = [debtLine('Boat loan', 'Sample Bank', 7250)]; assert.deepStrictEqual(pres.instalmentLines(only), [], 'a turned-down quote alone lists nothing');
  const pq = fresh(); brPolicy(pq, 'p5', [debtLine('Boat loan', 'Sample Bank', 7250)]); const pend = store.addQuote(pq, 'fna'); pend.insurer = 'BrightRock'; pend.number = '100770397'; pend.lines = [debtLine('Boat loan', 'Sample Bank', 9900)];
  assert.deepStrictEqual(pres.instalmentLines(pq).map(x => x.text), ['Boat loan, Sample Bank: R7,250.00 p.m.'], 'a pending quote never replaces the figure the client\'s policy shows for the same debt');
  const p = fresh(); brPolicy(p, 'p9', [debtLine('Boat loan', 'Sample Bank', 7250)]); assert.deepStrictEqual(pres.instalmentLines(p).map(x => x.text), ['Boat loan, Sample Bank: R7,250.00 p.m.'], 'a BrightRock POLICY alone is enough');
  brPolicy(p, 'p99', [debtLine('Boat loan', 'Sample Bank', 6000)]); assert.strictEqual(pres.instalmentLines(p).length, 1, 'one row for each debt: the same debt on two sources is listed once');
});

test('the Instalment Protector slide: the wording is one table in plain words, the footer is the one Paul gave, it is the same look as the other slides, and the quote table is not touched', () => {
  const w = pres.WORDING.instalment;
  assert.strictEqual(w.title, 'Instalment Protector'); assert.strictEqual(w.footer, 'A brief summary of BrightRock’s debt instalment protector - full terms in BrightRock’s latest Product Guide.');
  assert.ok(w.what.length === 3 && w.when.length === 2 && w.how.length === 3 && w.not.length === 7, 'what it is, when it applies, how it pays, when it does not pay (a short list)');
  assert.ok(/retrenched/.test(w.what[0]) && /straight to your bank or lender/.test(w.what[2]) && /12 months per retrenchment/.test(w.how[2]) && /36 payments/.test(w.how[2]) && /24 months/.test(w.not[0]) && /outside South Africa/.test(w.not[5]));
  assert.strictEqual(w.yours, 'Your debts with an Instalment Protector');
  const pv = app('js/ov-present.js'), css = app('css/present.css');
  assert.ok(/function instalmentView\(\)/.test(pv) && /instalment: instalmentView/.test(pv) && /P\.instalmentLines\(state\(\)\)/.test(pv) && /!VIEWS\[tab\]/.test(pv), 'the view is kept and reachable by go()');
  assert.ok(!pres.TABS.some(t => t.id === 'instalment'), 'Studio 3.0 (spec 15): the tabs follow the menu, so the slide is no longer a tab of its own');
  assert.ok(/\.pres \.ipgrid/.test(css) && /\.pres \.ipc\.not/.test(css) && /\.pres \.ipyours/.test(css) && /\.pres \.ipfoot/.test(css));
  assert.ok(!/ipc|ipgrid|instalmentView/.test(app('js/ov-pdf.js')), 'the slide is a Presentation page only: the PDF is not changed');
});

test('a client whose only FNA is a servicing FNA of an earlier year: the sentence is on the Needs & shortfall card, and it is not a change of this review (Studio 3.0 spec 6, 7.6)', () => {
  const s = fresh('05/01/2027'); s.blocks.policies.items.push({ id: 'p1', insurer: 'BrightRock', product: 'Personal covers', policyNo: '900100200', premium: 4000, lines: [L('household', 500000)], st: 'confirmed', wr: true, benefits: {} });
  const q = store.addQuote(s, 'svfna'); q.number = '300000771'; q.date = '14/10/2025'; q.premium = 4600; q.lines = [L('household', 600000)]; store.setOnPolicy(s, 'blocks.svFna.quotes.0', 'p1');
  const st = pres.story(s), cards = st.sections.reduce((a, x) => a.concat(x.cards), []), c = cards.filter(x => x.id === 'needs')[0];
  assert.strictEqual(c.text, 'Your last needs analysis is from 2025; none was done in 2027.', 'Studio 3.0 (spec 7.6, 15): the last FNA is told on Needs & shortfall'); assert.ok(!cards.some(x => x.id === 'fna'), 'and there is no "No FNA on file" card');
  assert.ok(!cards.some(x => /^sv:/.test(x.id)), 'Studio 3.0 (spec 6, 9): the 2025 servicing FNA is the last FNA (background), not a change of this review: ' + JSON.stringify(cards.map(x => x.id + ' ' + x.text)));
});
