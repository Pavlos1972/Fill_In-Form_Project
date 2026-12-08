'use strict';
/* Client Overview Studio 3.10.3 (Paul 08/12 14:37 and 14:44, relayed by the Fix Skills chat). INVENTED client Lena Voss and invented figures only; the layout is the one the Fix Skills chat read from a second real
   classic overview: the FNA block runs onto a part headed "FINANCIAL NEEDS ANALYSIS cont", and neither part carries the quote's own CP number (the office typed stale numbers).
   Item 1 (a) the "cont" part joins the block before it; (b) a block whose number differs still matches when its figures prove it is the same quote, with an amber check; (c) the red label goes once the box holds a figure.
   Item 4 (widened): Not accepted never hides a quote of any kind. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js'), pres: require(APP + '/js/ov-pres.js') };
const { calc, docs, store, check } = OV;
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));

/* The quote: CP 130000555 dated 03/11/2026, R1,584.88 before the R20.00 fee. */
function lenaFna() {
  const s = LV.build(OV), q = store.addQuote(s, 'fna');
  q.insurer = 'BrightRock'; q.number = '130000555'; q.date = '03/11/2026'; q.premium = 1584.88;
  q.lines = clone(LV.quoteLines()).map(l => store.newLine(l.type, l));
  q.lines.find(l => l.type === 'death').life.monthly = null;          // the quote does not print it
  check.settleAll(s);
  return { s, q };
}
/* The classic overview: the FNA block is numbered 130000777 (stale) with the quote's date, and its second part, headed "cont", is numbered 130000778 and dated 23/10/2026 (stale too); the total is a cent off. */
const CONT_TEXT = [
  'WR OVERVIEW | Lena Voss | 08/12/2026',
  'FINANCIAL NEEDS ANALYSIS',
  'BRIGHTROCK FNA | 130000777',
  '03/11/2026',
  'HOUSEHOLD | R 900,000.00 | R 900,000.00 | 3 months',
  'DEBT - House - Ridgeway | R 1,250,000.00 | R 1,250,000.00',
  '240 months | 3 months',
  '(Accelerated)',
  'R 12,400.00 | R 12,400.00',
  'FINANCIAL NEEDS ANALYSIS cont',
  'BRIGHTROCK FNA | 130000778',
  '23/10/2026',
  'DEATH RELATED NEEDS | R 2,500,000.00',
  'On my death',
  '(WOL - Standalone) | R 7,350.00',
  'TOTAL | R 1,584.89',
].join('\n');

test('3.10.3 item 1a: a part headed "... cont" is the continuation of the block before it: one FNA block, its stale number and date ignored (fails on 3.10.2)', () => {
  const r = docs.classicBlocks(CONT_TEXT), fnas = r.blocks.filter(b => b.kind === 'fna');
  assert.strictEqual(fnas.length, 1, 'one block, not two: ' + fnas.map(b => b.number).join(','));
  assert.strictEqual(fnas[0].number, '130000777');
  assert.strictEqual(fnas[0].date, '03/11/2026', 'the first part\'s own date');
  assert.strictEqual(fnas[0].deathIncomePortion, 7350, 'the income portion of the "(WOL - Standalone)" row of the continuation');
});

test('3.10.3 item 1b: no block carries the quote\'s CP, but the date and the premium (within R1, with or without the fee) prove it: the income portion is filled, with an amber check naming both numbers (fails on 3.10.2)', () => {
  const { s, q } = lenaFna(), d = q.lines.find(l => l.type === 'death');
  docs.applyOldFigures(s, docs.classicBlocks(CONT_TEXT), 'WR Overview - 08.12.26 - (Voss, Lena).pdf', '08/12/2026');
  assert.strictEqual(d.life.monthly, 7350, 'filled from the block matched by its figures');
  assert.match(d.oldsrc['life.monthly'].proof, /numbered 130000777, the quote is CP 130000555: figures taken because the cover amounts match/);
  const p = check.run(s).problems.filter(x => x.id === 'oldmatch');
  assert.strictEqual(p.length, 1, 'one amber check');
  assert.match(p[0].text || p[0].msg || JSON.stringify(p[0]), /130000777[\s\S]*130000555/);
});

test('3.10.3 item 1b: never on kind alone: a block whose premium and date and lumps do not match is not taken', () => {
  const { s, q } = lenaFna(), d = q.lines.find(l => l.type === 'death');
  const other = CONT_TEXT.replace('03/11/2026', '01/06/2026').replace('R 1,584.89', 'R 2,999.00').replace(/R 900,000\.00/g, 'R 111,000.00').replace(/R 1,250,000\.00/g, 'R 222,000.00');
  docs.applyOldFigures(s, docs.classicBlocks(other), 'WR Overview - 08.12.26 - (Voss, Lena).pdf', '08/12/2026');
  assert.ok(!(d.life.monthly > 0), 'nothing taken');
  const lumpsOnly = CONT_TEXT.replace('03/11/2026', '01/06/2026').replace('R 1,584.89', 'R 2,999.00');
  docs.applyOldFigures(s, docs.classicBlocks(lumpsOnly), 'x.pdf', '08/12/2026');
  assert.ok(!(d.life.monthly > 0), 'the same lumps without the premium are not proof');
  const lumpsPrem = CONT_TEXT.replace('03/11/2026', '01/06/2026');
  docs.applyOldFigures(s, docs.classicBlocks(lumpsPrem), 'x.pdf', '08/12/2026');
  assert.strictEqual(d.life.monthly, 7350, 'the same lumps and the premium within R1 are proof, whatever the date');
});

test('3.10.3 item 1c: the red "Income portion p.m. needed" goes as soon as the box holds a figure, typed or read', () => {
  const { s, q } = lenaFna(), row = () => calc.stdTable(q, s).rows.find(r => r.type === 'death');
  assert.strictEqual(row().mlabel, 'Income portion p.m. needed');
  store.setPath(s, 'blocks.fna.quotes.' + s.blocks.fna.quotes.indexOf(q) + '.lines.' + q.lines.findIndex(l => l.type === 'death') + '.life.monthly', '980', 'money');
  assert.strictEqual(row().mneed, false); assert.strictEqual(row().mlabel, 'Income portion p.m.');
  assert.match(app('js/ov-ui.js'), /function needLabel\(el, p\)/, 'the Studio redraws the label in place when the figure is typed');
});

test('3.10.3 item 4 (Paul 14:44): ANY quote set to Not accepted stays in its own section, badged, on the Studio, the PDF and the Presentation; only Remove quote takes it away (fails on 3.10.2)', () => {
  const s = LV.build(OV); s.header.meetingDate = '01/12/2026';
  const kinds = ['fna', 'svfna', 'svshortfall', 'svreduced', 'svincrease', 'svreduction', 'shortfall', 'reduced', 'comparative'];
  const made = kinds.map((k, i) => { const q = store.addQuote(s, k); q.insurer = k === 'comparative' ? 'Other Co' : 'BrightRock'; q.number = String(130000600 + i); q.date = '25/11/2026'; q.premium = 1000 + i; q.status = 'notaccepted'; q.lines = clone(LV.quoteLines()).map(l => store.newLine(l.type, l)); return q; });
  made.forEach(q => {
    const b = OV.schema.blockOfQuote[q.kind];
    assert.ok(calc.shownQuotes(s, b).includes(q), q.kind + ' stays shown');
    assert.notStrictEqual(calc.quoteRole(s, q).role, 'history', q.kind + ' is not History');
    assert.strictEqual(calc.statusClass(q, s), 'notaccepted', q.kind + ' carries the red Not accepted badge');
  });
  assert.ok(calc.fnaAll(s).length >= 1 && calc.shortfall(s).has, 'the FNA still works the shortfall');
  assert.ok(OV.pres.blockOn(s, 'reduced') && OV.pres.blockOn(s, 'comparative'), 'the Presentation keeps their pages');
  assert.strictEqual(calc.acceptedQuotes(s).filter(q => made.includes(q)).length, 0, 'a Not accepted quote never counts as accepted');
  const c = store.addQuote(s, 'reduced'); c.number = '130000699'; c.date = '26/11/2026'; c.counterOf = made[7].id; c.status = 'notaccepted'; made[7].status = 'accepted';
  assert.ok(calc.shownQuotes(s, 'reduced').includes(made[7]), 'a quote whose counter offer was turned down stays');
  made[8].removed = true; assert.ok(!calc.shownQuotes(s, 'comparative').includes(made[8]), 'Remove quote does take it away');
});

test('3.10.3 item 4b (Paul 14:47, 14:48): accepting a quote sets the other Pending quotes of its group to Not accepted; a second acceptance changes nothing and gives no warning; servicing on another policy is untouched (fails on 3.10.2)', () => {
  const s = LV.build(OV); s.header.meetingDate = '01/12/2026';
  const mk = (k, no, extra) => { const q = store.addQuote(s, k); Object.assign(q, { insurer: 'BrightRock', number: no, date: '25/11/2026', premium: 1000, status: 'pending' }, extra || {}); q.lines = clone(LV.quoteLines()).map(l => store.newLine(l.type, l)); return q; };
  const pathOf = q => { const b = OV.schema.blockOfQuote[q.kind]; return 'blocks.' + b + '.quotes.' + s.blocks[b].quotes.indexOf(q); };
  const A = mk('fna', '130000801'), B = mk('reduced', '130000802'), C = mk('comparative', '130000803', { insurer: 'Other Co' });
  const pol = s.blocks.policies.items[0], other = { id: 'zz', insurer: 'BrightRock', number: '700700999' };
  const S1 = mk('svincrease', '130000804', { onPolicy: { id: pol.id, insurer: 'BrightRock', number: pol.policyNo } }), S2 = mk('svreduction', '130000805', { onPolicy: { id: pol.id, insurer: 'BrightRock', number: pol.policyNo } }), S3 = mk('svreduced', '130000806', { onPolicy: other });
  const svPending = calc.mainQuotes(s).filter(q => calc.isServicing(q)).map(q => q.status);
  store.setStatus(s, pathOf(A), 'accepted');
  const a = store.takeAuto();
  assert.deepStrictEqual(a.flipped.map(f => f.q.number).sort(), ['130000802', '130000803'], 'B and C are set to Not accepted');
  assert.strictEqual(B.status, 'notaccepted'); assert.strictEqual(C.status, 'notaccepted');
  assert.deepStrictEqual(calc.mainQuotes(s).filter(q => calc.isServicing(q)).map(q => q.status), svPending, 'no servicing quote is touched by a new business acceptance');
  assert.ok(calc.shownQuotes(s, 'reduced').includes(B), 'and nothing is hidden (item 4)');
  assert.ok(/function autoNote\(a\)/.test(app('js/ov-ui.js')) && /text: 'Undo'/.test(app('js/ov-ui.js')), 'a one-line message with an Undo');
  store.setStatus(s, pathOf(B), 'accepted'); const b = store.takeAuto();
  assert.strictEqual(A.status, 'accepted', 'the first stays Accepted'); assert.strictEqual(C.status, 'notaccepted', 'C unchanged'); assert.strictEqual(b.flipped.length, 0);
  assert.strictEqual(calc.acceptanceConflicts(s).length, 0, 'no one-acceptance warning: the second is a policy alongside the first');
  store.setStatus(s, pathOf(S1), 'accepted'); store.takeAuto();
  assert.strictEqual(S2.status, 'notaccepted', 'servicing on the SAME policy is flipped'); assert.strictEqual(S3.status, 'pending', 'servicing on another policy is not');
  store.setStatus(s, pathOf(S1), 'pending'); assert.strictEqual(S2.status, 'notaccepted', 'back to Pending changes nothing back');
  const t = LV.build(OV); const P = store.addQuote(t, 'fna'); Object.assign(P, { insurer: 'BrightRock', number: '1', date: '25/11/2026', status: 'pending', statusBy: 'person' }); const Q = store.addQuote(t, 'reduced'); Object.assign(Q, { insurer: 'BrightRock', number: '2', date: '25/11/2026' });
  store.setStatus(t, 'blocks.reduced.quotes.' + t.blocks.reduced.quotes.indexOf(Q), 'accepted');
  assert.strictEqual(P.status, 'pending', 'a quote Paul set himself is never flipped');
  store.undoAuto(a);
});

test('3.10.3 item 4b correction (Paul 14:48): investment proposals are never set to Not accepted by any acceptance', () => {
  const s = LV.build(OV);
  const ra1 = store.newProposed(), ra2 = store.newProposed(), tf = store.newProposed();
  Object.assign(ra1, { type: 'Retirement annuity', provider: 'Old Mutual', status: 'pending' }); Object.assign(ra2, { type: 'Retirement annuity', provider: 'Allan Gray', status: 'pending' }); Object.assign(tf, { type: 'Tax-free', provider: 'Old Mutual', status: 'pending' });
  s.blocks.proposed.items.push(ra1, ra2, tf);
  const q = store.addQuote(s, 'fna'); Object.assign(q, { insurer: 'BrightRock', number: '9', date: '25/11/2026' });
  store.setStatus(s, 'blocks.fna.quotes.' + s.blocks.fna.quotes.indexOf(q), 'accepted');
  ra1.status = 'accepted';
  assert.strictEqual(ra2.status, 'pending'); assert.strictEqual(tf.status, 'pending');
  assert.ok(!/proposed/.test(String(store.autoDecline)), 'the rule never looks at the proposals');
});

const SR = { schema: require(APP + '/js/sr-schema.js'), store: require(APP + '/js/sr-store.js') };
test('Risk Application 1.8 item 2: "Add spouse" adds a beneficiary row from the Fact Find\'s spouse (amber, relation Spouse), only when the Fact Find has a spouse, never twice (fails on 1.7)', () => {
  assert.strictEqual(SR.schema.version, '1.8');
  const st = SR.store.blank();
  assert.strictEqual(SR.store.spouseOf(st), null, 'no Fact Find: no button');
  const ff = { app: 'wr-fact-find', f: { fname: { v: 'Lena' }, sname: { v: 'Voss' }, sp_name: { v: 'Tomas' } }, l: {} };
  SR.store.loadFromFactFind(st, JSON.stringify(ff), 'ff.json');
  const row = SR.store.addSpouse(st);
  assert.ok(row); assert.strictEqual(row.d.name, 'Tomas Voss', 'a one-word name takes the client\'s surname'); assert.strictEqual(row.d.relation, 'Spouse'); assert.strictEqual(row.st, 'verify');
  assert.strictEqual(SR.store.addSpouse(st), null, 'not twice');
  assert.match(app('js/sr-ui.js'), /data-addspouse="1"[^>]*>\+ Add spouse/);
});

const FO = require(APP + '/js/folders.js');
test('item 3: a path that would pass the Windows limit is saved under a shorter name (no p.m., initials + surname, no cents), the PDF on the same step; an empty file the Save made is removed even when it cannot be opened (fails on 3.10.2)', async () => {
  const name = 'BR - Personal Covers Application - 17.11.26 - R 1,355.91 p.m. - (Lena Maria Voss).json';
  assert.deepStrictEqual(FO.shorterNames(name).slice(1), [
    'BR - Personal Covers Application - 17.11.26 - R 1,355.91 - (Lena Maria Voss).json',
    'BR - Personal Covers Application - 17.11.26 - R 1,355.91 - (LM Voss).json',
    'BR - Personal Covers Application - 17.11.26 - R 1,355 - (LM Voss).json']);
  const root = 'C:\\Users\\Adviser\\OneDrive - Company Ltd\\Client Files (2026)\\New Business', rel = ['Voss, Lena Maria', 'Voss, Lena Maria - (BR - Personal Covers - R 1,350.17 p.m.)', 'Applications', '2026'];
  const full = FO.pathCheck(root, rel, name); assert.ok(!full.ok, 'the full name does not fit (' + full.swap + ')');
  const fit = FO.fittingName(root, rel, name, 0); assert.ok(fit && fit.step >= 1 && FO.pathCheck(root, rel, fit.name).ok, JSON.stringify(fit));
  const pdf = FO.fittingName(root, rel, name.replace(/\.json$/, '.pdf'), fit.step); assert.strictEqual(pdf.name.replace(/\.pdf$/, ''), fit.name.replace(/\.json$/, ''), 'the PDF uses the same shortened name');
  assert.match(app('js/folders-ui.js'), /F\.fittingName\(rootPath, rel, ctx\.name/);
  let removed = null; const apps = { getFileHandle: async () => { const e = new Error('gone'); e.name = 'NotFoundError'; throw e; }, removeEntry: async n => { removed = n; } };
  assert.strictEqual(await FO.discardEmpty(apps, 'x.json'), true); assert.strictEqual(removed, 'x.json', 'the 0-byte file this Save made is removed by its name');
});

test('3.10.3: the page is 3.10.3', () => {
  assert.ok(/^3\.10\.[3-9]$/.test(OV.schema.pageVersion), OV.schema.pageVersion);
});
