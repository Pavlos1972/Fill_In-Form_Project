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
