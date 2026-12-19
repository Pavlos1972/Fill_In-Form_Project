'use strict';
/* Client Overview Studio 3.5.6 (Fix Skills chat, 3 December, Paul's GO at 12:36): the additional expense (dread) amount is ALWAYS severe illness.
   BrightRock's Cover Summary has no severe illness column: it prints the dread amount under "That's permanent" (lump sum disability), so a reading put it in lsd; 3.5.5 showed it N/A on the dread line and still added it into
   the lump sum disability total, while severe illness said N/A. On the INVENTED model client Daniel Marsh only, with an invented dread amount of R412,300 (the real client's figures stay out of the repository).
   Every test fails on the released 3.5.5 (run with OV_APP pointing at a copy of 3.5.5's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, check, docs, store } = OV;
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const DREAD = 412300;

/* A BrightRock Cover Summary read as its grid prints it: three column groups (recover = income protector, permanent = lump sum disability, death = life cover), the dread amount under "That's permanent". */
const SUMMARY_LINES = () => [
  { type: 'household', term: '65', lsd: { lump: 9000000, monthly: 38500 }, ip: { monthly: 50000 }, waiting: '3 months', abi: 5 },
  { type: 'debt', debt: 'House - Oakview', bank: 'Nedbank', accelerated: true, term: '230', life: { lump: 1100000, monthly: 11500 }, lsd: { lump: 1100000, monthly: 11500 }, abi: 0 },
  { type: 'death', life: { lump: 3000000, monthly: 38500 }, abi: 3 },
  { type: 'dread', lsd: { lump: DREAD }, sev: { lump: null }, abi: 3 }
];
const dreadOf = x => calc.activeLines(x).filter(l => l.type === 'dread')[0];
function marshWith(lines) {
  const s = DM.build(OV), pol = s.blocks.policies.items[0];
  docs.applyPolicy(s, pol, { insurer: 'BrightRock', product: 'Personal Cover', policyNo: '700000001', doc: '01/05/2023', premium: 4850, aci: 10, lines: lines }, 'BR Personal Covers - 700000001 - Cover Summary.pdf');
  check.settleAll(s); return { s, pol };
}

test('item 2: a policy whose dread amount was read under lump sum disability puts it under severe illness; life, lsd, ip and waiting are N/A', () => {
  const { pol } = marshWith(SUMMARY_LINES()), d = dreadOf(pol);
  assert.strictEqual(d.sev.lump, DREAD, 'the dread amount is severe illness');
  assert.strictEqual(d.lsd, 'N/A'); assert.strictEqual(d.life, 'N/A'); assert.strictEqual(d.ip, 'N/A'); assert.strictEqual(d.waiting, 'N/A');
});

test('item 3: the totals count the dread amount under severe illness, never under lump sum disability', () => {
  const { pol } = marshWith(SUMMARY_LINES()), t = calc.totals(pol);
  assert.strictEqual(t.sev.lump, DREAD, 'Total covers: severe illness');
  assert.strictEqual(t.lsd.lump, 10100000, 'Total covers: lump sum disability is the household and the debt only');
  const tb = calc.stdTable(pol);
  assert.ok(/412,?300/.test(JSON.stringify(tb)), 'the standard table shows the amount');
});

test('item 2: a BrightRock line read as a benefit line labelled Additional expense needs is the dread need with severe illness', () => {
  const lines = SUMMARY_LINES(); lines[3] = { type: 'other', label: 'Additional Expense Needs (Dread) (Standalone)', lsd: { lump: DREAD } };
  const { pol } = marshWith(lines), d = dreadOf(pol);
  assert.ok(d, 'retyped as the dread need when read');
  assert.strictEqual(d.sev.lump, DREAD); assert.strictEqual(calc.totals(pol).lsd.lump, 10100000);
});

test('item 1 and 2: every BrightRock quote kind puts a dread amount printed under That\'s permanent into severe illness', () => {
  ['fna', 'shortfallQuote', 'reduced', 'comparative', 'svFna', 'svShortfall', 'svReduced', 'svIncrease', 'svReduction', 'svChange'].forEach((block, i) => {
    const s = DM.build(OV), num = '1300000' + String(10 + i);
    docs.applyQuote(s, block, { insurer: 'BrightRock', number: num, date: '20/11/2026', premium: 5000, aci: 10, lines: SUMMARY_LINES() }, 'BR Quote - ' + num + '.pdf', { onPolicy: { id: s.blocks.policies.items[0].id, insurer: 'BrightRock', number: '700000001' } });
    const q = calc.rawQuotes(s).filter(x => x.number === num)[0] || [].concat(...Object.keys(s.blocks).map(b => s.blocks[b].quotes || [])).filter(x => x.number === num)[0];
    assert.ok(q, block + ': the quote is there');
    const d = dreadOf(q);
    assert.strictEqual(d.sev.lump, DREAD, block + ': severe illness');
    assert.strictEqual(calc.totals(q).sev.lump, DREAD, block + ': total severe illness');
    assert.strictEqual(calc.totals(q).lsd.lump, 10100000, block + ': total lump sum disability');
  });
});

test('item 3: a figure that cannot move (severe illness already has one) is never counted and the check names it', () => {
  const { s, pol } = marshWith(SUMMARY_LINES()), d = dreadOf(pol);
  d.sev = { lump: 500000 }; d.lsd = { lump: 99000, monthly: null };          // a file edited by hand or written by a skill: severe illness filled AND a stray figure under lump sum disability
  const t = calc.totals(pol);
  assert.strictEqual(t.sev.lump, 500000); assert.strictEqual(t.lsd.lump, 10100000, 'the stray R99,000 is not counted');
  const r = check.run(s, { ran: true }), m = (r.problems || []).filter(p => p.id === 'misplaced');
  assert.strictEqual(m.length, 1, 'one amber check');
  assert.ok(/R99,000/.test(m[0].message) && /severe illness/.test(m[0].message), m[0].message);
});

test('item 4: a saved file with the dread amount under lump sum disability is repaired when it opens', () => {
  const s = DM.build(OV), pol = s.blocks.policies.items[0], d = dreadOf(pol);
  d.sev = { lump: null }; d.lsd = { lump: DREAD, monthly: null };          // as 3.5.5 saved it
  const o = store.fromJSON(store.toJSON(s)), p2 = o.blocks.policies.items[0], d2 = dreadOf(p2);
  assert.strictEqual(d2.sev.lump, DREAD); assert.strictEqual(d2.lsd, 'N/A');
  assert.strictEqual(calc.totals(p2).sev.lump, DREAD); assert.strictEqual(calc.totals(p2).lsd.lump, 10100000);
});

test('item 1: every BrightRock reading is told the grid and that the additional expense amount is always severe illness', () => {
  ['policies', 'fna', 'svChange', 'comparative'].forEach(b => {
    const p = docs.promptFor(b);
    assert.ok(/NO severe illness column/.test(p) && /That's permanent/.test(p) && /ALWAYS SEVERE ILLNESS/.test(p), b + ': the grid is explained');
  });
  assert.ok(/a cell of the "dread" row \(additional expense needs\) is SEVERE ILLNESS/.test(docs.promptFor('counterletter')), 'the counter offer letter too');
  assert.ok(/3\.5\.6|'3\.6(?:\.[12])?'|'3\.[789](?:\.[1234])?'|'3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?'/.test(app('js/ov-schema.js')), 'page 3.5.6');
});

/* item 7 (Paul 12:50): a debt of the servicing change still showed the bank of an OLD debt on a file saved before 3.5.4: the bank had no mark (an older version carried it, or the reading copied it from the Fact Find
   it was given), so the 3.5.4 clean-up never took it away. It is now removed on opening and on Load, and the newest overview's bank for THAT debt takes its place. */
const allQ = s => [].concat(...Object.keys(s.blocks).map(b => (s.blocks[b].quotes || []).map(q => ({ b, q }))));
const svq = s => (allQ(s).filter(x => x.q.number === '120000002')[0] || {}).q;
const built = () => { const s = DM.build(OV); check.settleAll(s); return s; };
const debtOf = q => calc.activeLines(q).filter(l => l.type === 'debt')[0];
test('item 7: another debt\'s bank with no mark (a file saved before 3.5.4) is removed when the file opens', () => {
  const s = built(), riv = debtOf(svq(s));
  riv.bank = 'Nedbank'; delete riv.via; if (riv.oldsrc) delete riv.oldsrc.bank;          // as an older version saved it: the old bond's Nedbank on the new bond, no mark
  const o = store.fromJSON(store.toJSON(s)); check.settleAll(o);
  const r2 = debtOf(svq(o));
  assert.strictEqual(r2.debt, 'House - Riverside');
  assert.ok(!r2.bank, 'the old bond\'s Nedbank is gone (was: ' + r2.bank + ')');
  assert.strictEqual(calc.stdTable(svq(o), o).rows.filter(r => r.type === 'debt')[0].bankNA, true, 'Bank not known until the overview gives it');
});
test('item 7: on Load the newest overview\'s bank for THAT debt replaces another debt\'s bank, even before the checks run', () => {
  const s = built(), riv = debtOf(svq(s));
  riv.bank = 'Nedbank'; delete riv.via;
  docs.applyOldFigures(s, { date: '01/12/2025', blocks: [{ kind: 'quote', number: '120000002', debts: [{ name: 'House - Oakview', bank: 'Nedbank', instalment: 11500 }, { name: 'House - Riverside', bank: 'Investec', instalment: 32000 }] }] }, 'Client Overview.pdf', '01/12/2025');
  assert.strictEqual(riv.bank, 'Investec'); assert.strictEqual(riv.oldsrc.bank.file, 'Client Overview.pdf');
  check.settleAll(s); assert.strictEqual(riv.bank, 'Investec', 'the overview\'s bank stays');
});
test('item 7: a bank the adviser types is kept, and the Fact Find\'s own debt keeps its bank', () => {
  const s = built(), q = svq(s), x = allQ(s).filter(y => y.q === q)[0], qi = s.blocks[x.b].quotes.indexOf(q), li = q.lines.indexOf(debtOf(q));
  store.setPath(s, 'blocks.' + x.b + '.quotes.' + qi + '.lines.' + li + '.bank', 'Nedbank'); check.settleAll(s);
  assert.strictEqual(debtOf(q).bank, 'Nedbank', 'typed by the adviser: his');
  const oak = debtOf(s.blocks.policies.items[0]); check.settleAll(s); assert.strictEqual(oak.bank, 'Nedbank', 'House - Oakview is the Fact Find\'s Nedbank debt');
});
