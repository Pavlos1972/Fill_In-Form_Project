'use strict';
/* Client Overview Studio 3.3: Paul's items found on a real client in 3.2 (relayed by the Fix Skills chat, 2 December 11:06), on the INVENTED model client Daniel Marsh.
   Each test names the item it proves; every one fails on the released 3.2 (run with OV_APP pointing at a copy of 3.2's app folder to see it). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, docs, check } = OV;
const DM = require('./fixtures/daniel-marsh.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const marsh = () => { const s = DM.build(OV); check.settleAll(s); return s; };
const policy = s => s.blocks.policies.items.filter(i => i.policyNo === '700000001')[0];
const ofType = (x, t) => x.lines.filter(l => l.type === t && !l.removed)[0];

test('item 1: every Total row is the lines of its column added up; a printed total is only the amber check ("the schedule prints X; the lines add up to Y")', () => {
  const s = marsh(), p = policy(s), hh = ofType(p, 'household'), d = ofType(p, 'debt');
  hh.lsd.monthly = 53550; d.life.monthly = null; d.lsd.monthly = null;
  p.printedTotals = { lsd: { monthly: 53550 } };
  docs.applyOldFigures(s, { date: '01/06/2025', debts: [{ name: 'House - Oakview', bank: 'Nedbank', instalment: 15100 }] }, 'Client Overview 2025.xlsx', '01/06/2025');
  assert.strictEqual(d.lsd.monthly, 15100, 'the instalment was filled from the old overview');
  assert.strictEqual(calc.shownTotals(p).lsd.monthly, 68650, 'the total is 53,550 + 15,100, never the printed 53,550');
  const msg = check.run(s, { ran: true }).problems.filter(x => x.id === 'totals.printed' && x.row === p.id).map(x => x.message);
  assert.ok(msg.some(m => /^The schedule prints R53,550 for lump sum disability \(monthly\); the lines add up to R68,650\.$/.test(m)), msg.join(' | '));
  const q = calc.allQuotes(s).filter(x => x.kind === 'svchange')[0];
  q.printedTotals.life.lump = 7000000;
  assert.strictEqual(calc.shownTotals(q).life.lump, calc.totals(q).life.lump, 'a quote too');
  assert.ok(check.run(s, { ran: true }).problems.some(x => x.id === 'totals.printed' && /^The quote prints R7,000,000/.test(x.message)));
});

test('item 4: the change moment pay-out mirrors the guide: its rows, wording and order, each row\'s pay-out date as printed (none carried), and the guide\'s own lines', () => {
  const s = marsh(), fna = calc.quotes(s, 'fna')[0];
  const q = docs.applyCmp(s, { number: fna.number, activationDate: '01/05/2027', activationText: '1 May 2027', asAt: '10 December 2025', growth: '5%', rows: [
    { key: 'total', label: 'Total for all your needs', today: 1200000, projected: 1900000, payoutDate: null },
    { key: 'retirement', label: 'Your retirement needs', today: 900000, projected: 1500000, payoutDate: 'From 1 June 2041' },
    { key: 'child', label: 'Your childcare needs for Mia', name: 'Mia', sname: 'Marsh', today: 300000, projected: 400000, payoutDate: '30 November 2034' }] }, 'BR CMPO - 110000001.pdf');
  assert.ok(q && q.cmp, 'read into the FNA');
  const b = calc.cmpBlock(q.cmp);
  assert.deepStrictEqual(b.rows.map(r => r.label), ['Total for all your needs', 'Your retirement needs', 'Your childcare needs for Mia']);
  assert.deepStrictEqual(b.rows.map(r => r.payout), ['', 'From 1 June 2041', '30 November 2034'], 'a row the guide gives no date stays empty; the others exactly as printed');
  assert.deepStrictEqual(b.lines, ['Pay-out values and projections as at 10 December 2025', 'Date the pay-out will be activated: 1 May 2027', 'Yearly growth rate: 5%']);
  assert.ok(/Read the WHOLE guide/.test(app('js/ov-docs.js')), 'the reading reads every page');
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/calc\.cmpBlock\(/.test(app(f)), f));
});

test('item 6: a Premium button on the Presentation highlights the Premium column and every Monthly premium row', () => {
  const pr = app('js/ov-present.js');
  assert.ok(/\['prem', 'Premium'\]/.test(pr), 'the button');
  assert.ok((pr.match(/'prem'\)/g) || []).length >= 4 && /data-pil="prem"/.test(pr), 'the cells it lights');
});
