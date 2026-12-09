'use strict';
/* Client Overview Studio 3.10.10 (Paul's GO 09/12 to the explain-back table of 14 rows: Discovery policy schedules). INVENTED clients only: Lena Voss (the fixture) and an invented company,
   Voss Joinery (Pty) Ltd; every number and figure is invented. Each test fails on 3.10.9.
   (3) the old layout's life cover is the total, its parts small under it; (4) the paid-up premium under the premium; (5) Standalone severe illness; (6) own items, never in a total;
   (7) a Business Life Plan with a company owner is business with no question, its badge and premium steps; Personal Assurance with a natural-person owner is personal;
   (8, 9) loadings and exclusions pre-fill the box with the page, never over Paul's own text; (10) Broker not printed; (11) a PayBack statement is a note, a passed date amber;
   (12) an endowment in the risk list is never a risk policy; (13) an empty classic template gives no figures; a Discovery schedule read by an older reader is read again once. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const schema = require(APP + '/js/ov-schema.js'), calc = require(APP + '/js/ov-calc.js'), store = require(APP + '/js/ov-store.js'), docs = require(APP + '/js/ov-docs.js'), check = require(APP + '/js/ov-check.js');
const OV = { schema, calc, store, docs, check };
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));

function base() { const s = LV.build(OV, clone(LV.FF)); check.settleAll(s); return s; }
const OLD = 'Discovery Classic Life Plan - 400111222 - 01.04.15 - (L Voss).pdf', NEW = 'Discovery PS - 400333444 - 03.02.26 - (L Voss).pdf', BIZ = 'Discovery Business Life Plan - 400555666 - 10.06.21.pdf';
function oldStyle(s) {
  const it = { id: 'pd1', lines: [] }; s.blocks.policies.items.push(it);
  docs.applyPolicy(s, it, { insurer: 'Discovery Life', product: 'Classic Life Plan', policyNo: '400111222', doc: '01/04/2015', premium: 1876.54, paidUpPremium: 123.45, owner: 'Mrs L Voss', ownerType: 'Natural person', assuranceType: 'Personal Assurance',
    lifeParts: [{ name: 'Basic Fund', amount: 600000 }, { name: 'Financial Integrator', amount: 250000 }, { name: 'Cover Integrator', amount: 150000 }],
    lines: [{ type: 'other', label: 'Classic Life Plan', life: { lump: 1000000 }, sev: { lump: 400000 }, accelerated: false }],
    ownItems: [{ name: 'Vitality Fund', amount: 55555, endDate: '31/03/2030' }, { name: 'Immediate Expense Benefit', amount: 100000 }, { name: 'Cash Conversion option' }],
    broker: 'Mr P Kafentzis', termsLines: ['Life cover: Health loading 25% (R 145.00)', 'Exclusion: Automatic Child Severe Illness - pre-existing conditions'], termsPage: 7, termsStatus: 'terms' }, OLD);
  check.settleAll(s); return it;
}

test('(3, 4, 5, 6) the old layout: life cover is the TOTAL with its parts small under it; incl. Paid-up under the premium; Standalone severe illness; own items shown and never counted', () => {
  const s = base(), it = oldStyle(s), T = calc.stdTable(it, s);
  const lr = T.rows.filter(r => !r.cells.life.na)[0];
  assert.strictEqual(lr.cells.life.lump, 1000000, 'the life cover is the total');
  assert.ok((lr.cells.life.xben || []).some(x => /Basic Fund R ?600,000\.00 \+ Financial Integrator R ?250,000\.00 \+ Cover Integrator R ?150,000\.00/.test(x)), 'the parts under the figure: ' + JSON.stringify(lr.cells.life.xben));
  assert.ok(/incl\. Paid-up R ?123\.45/.test(T.premNote), 'the paid-up premium under the premium: ' + T.premNote);
  assert.strictEqual(lr.chip, 'Severe illness: Standalone', 'a non-accelerated severe illness is Standalone');
  assert.deepStrictEqual(T.own.map(o => o.text.split(' · ')[0]), ['Vitality Fund', 'Immediate Expense Benefit', 'Cash Conversion option'], 'the own items as chips');
  assert.ok(/never added into any total/.test(T.ownLabel));
  const tot = calc.policySummaryTotals(s);
  assert.strictEqual(T.totals[0].life, 1000000, 'the Vitality Fund and the Immediate Expense Benefit are never in the Policy total');
  assert.ok(!JSON.stringify(tot).includes('55555') && !JSON.stringify(tot).includes('100000'), 'never in TOTAL COVERS: ' + JSON.stringify(tot));
});

test('(8, 9) loadings and exclusions pre-fill the Loadings and/or exclusions box with the schedule and its page; a Re-read never replaces Paul\'s own text', () => {
  const s = base(), it = oldStyle(s);
  assert.strictEqual(it.termsChoice, 'terms');
  assert.ok(/Health loading 25%/.test(it.termsText.text) && /Automatic Child Severe Illness/.test(it.termsText.text), 'as printed');
  assert.deepStrictEqual([it.termsText.src.kind, it.termsText.src.page], ['schedule', 7], 'the schedule and its page are the source');
  store.setTermsText(s, 'blocks.policies.items.' + s.blocks.policies.items.indexOf(it), 'Paul typed this');
  docs.applyPolicy(s, it, { insurer: 'Discovery Life', policyNo: '400111222', termsLines: ['Something else'], termsPage: 8, termsStatus: 'terms' }, OLD);
  assert.strictEqual(it.termsText.text, 'Paul typed this', 'Paul\'s own text is never replaced');
});

test('(7) a Business Life Plan owned by a company with a Key Person assurance type is Business - Keyman, no question; the badge names the company; the premium steps under the premium', () => {
  const s = base(), it = { id: 'pb1', lines: [] }; s.blocks.policies.items.push(it);
  docs.applyPolicy(s, it, { insurer: 'Discovery Life', product: 'Business Life Plan', policyNo: '400555666', premium: 950, owner: 'Voss Joinery (Pty) Ltd', ownerType: 'Company', assuranceType: 'Key Person',
    lines: [{ type: 'other', label: 'Business Life Plan', life: { lump: 2500000 } }], premiumSteps: [{ from: '01/07/2027', premium: 1050 }, { from: '01/07/2028', premium: 1160 }],
    ownItems: [{ name: 'Vitality Fund', amount: 12000, endDate: '30/06/2031' }] }, BIZ);
  check.settleAll(s);
  const u = calc.policyUse(s, it);
  assert.deepStrictEqual([u.use, u.type, u.definite], ['business', 'keyman', true]);
  assert.ok(!calc.useAsks(s).includes(it), 'no question');
  assert.ok(calc.businessPolicies(s).includes(it) && !calc.policies(s).some(e => e.item === it), 'under Business cover, never under Personal risk policies');
  assert.deepStrictEqual(calc.bizBadge(s, it), { text: 'Business - Keyman', owner: 'Voss Joinery (Pty) Ltd' });
  assert.ok(/Premium steps from 01\/07\/2027: R ?1,050\.00 · from 01\/07\/2028: R ?1,160\.00/.test(calc.stdTable(it, s).premNote));
});

test('(7) Personal Assurance with a natural-person owner is Personal cover, definite, even when the owner is not matched to the client\'s name', () => {
  const s = base(), it = { id: 'pp1', lines: [] }; s.blocks.policies.items.push(it);
  docs.applyPolicy(s, it, { insurer: 'Discovery Life', product: 'Life Plan', policyNo: '400333444', premium: 700, owner: 'L. V.', ownerType: 'Natural person', assuranceType: 'Personal Assurance', lines: [{ type: 'other', label: 'Life Plan', life: { lump: 800000 } }], brokerPrinted: false }, NEW);
  const u = calc.policyUse(s, it);
  assert.deepStrictEqual([u.use, u.definite], ['personal', true]);
});

test('(10) the new layout prints no broker: amber "Broker not printed"; the Fact Find settles it when it says', () => {
  const s = base(), it = { id: 'pn1', lines: [] }; s.blocks.policies.items.push(it);
  docs.applyPolicy(s, it, { insurer: 'Discovery Life', product: 'Life Plan', policyNo: '400333444', premium: 700, lines: [{ type: 'other', label: 'Life Plan', life: { lump: 800000 } }], brokerPrinted: false }, NEW);
  assert.deepStrictEqual([calc.brokerOf(it).st, calc.brokerOf(it).text], ['unknown', 'Broker not printed']);
  it.ffBroker = 'Paul K'; assert.strictEqual(calc.brokerOf(it).st, 'wr', 'the Fact Find settles it');
  const s2 = base(), it2 = oldStyle(s2); assert.ok(!('brokerPrinted' in it2), 'the old layout names the adviser on its cover letter');
});

test('(11) an Integrator PayBack statement is its own document kind and a note on its policy, never cover; a passed due date is an amber check', () => {
  assert.strictEqual((docs.classify('Discovery Integrator PayBack Statement - 400111222 - 01.11.26.pdf', 'Discovery Life Plan - 400111222') || {}).block, 'payback');
  const s = base(), it = oldStyle(s), before = JSON.stringify(calc.policySummaryTotals(s));
  const r = docs.applyPayback(s, { policyNo: '400111222', date: '01/11/2026', paid: 23456.78, nextAmount: 4567.89, nextDue: '01/04/2020' }, 'PayBack.pdf');
  assert.ok(r.matched && it.payback && it.payback.paid === 23456.78);
  assert.strictEqual(JSON.stringify(calc.policySummaryTotals(s)), before, 'never cover');
  const chips = calc.stdTable(it, s).own;
  assert.ok(chips.some(c => /PayBack paid to date R ?23,456\.78/.test(c.text) && !c.amber) && chips.some(c => /Next PayBack/.test(c.text) && c.amber), JSON.stringify(chips));
  assert.ok(check.run(s).problems.some(p => p.id === 'payback.due'), 'one amber check');
  const miss = docs.applyPayback(s, { policyNo: '999999999' }, 'x.pdf'); assert.ok(!miss.matched && /not on this overview/.test(miss.msg));
});

test('(12) an Endowment or Retirement Optimiser in the Fact Find\'s risk list is never a personal risk policy: out of the policies and totals, named under Investments with one amber check', () => {
  const s = base(), it = { id: 'ff-endow', ffKey: 'risk|9', insurer: 'Discovery', product: 'Endowment', policyNo: '400777888', lines: [], st: 'ff', src: { kind: 'factfind' }, premium: 500 }; s.blocks.policies.items.push(it);
  assert.ok(!calc.policies(s).some(e => e.item === it) && !calc.businessPolicies(s).includes(it), 'not a risk policy');
  assert.ok(calc.investFromRisk(s).includes(it));
  assert.ok(check.run(s).problems.some(p => p.id === 'risk.invest' && p.block === 'investments'), 'named under Investments');
  const ro = { id: 'ff-ro', insurer: 'Discovery', product: 'Retirement Optimiser', lines: [], st: 'ff', src: { kind: 'factfind' } }; s.blocks.policies.items.push(ro);
  assert.ok(calc.investFromRisk(s).includes(ro));
});

test('(13) an EMPTY classic overview template (headings, no figures) gives no figures', () => {
  const tpl = ['CURRENT PERSONAL COVERS', 'DISCOVERY LIFE PLAN 400111222 DOC 01/04/2015', 'DEATH RELATED NEEDS | R 0.00', 'On my death', '(WOL) | R 0.00', 'TOTAL COVERS FOR LENA VOSS'].join('\n');
  const r = docs.classicBlocks(tpl);
  assert.strictEqual(r.blocks.length, 0, JSON.stringify(r.blocks));
});

test('a Discovery schedule read by an older reader (3.10.9) is read again ONCE; the reader is 3.10.10; the page is 3.10.10', () => {
  assert.strictEqual(docs.READER, '3.10.10'); assert.strictEqual(docs.READS.discovery, '3.10.10');
  const s = base(), it = oldStyle(s);
  s.documents = [{ file: OLD, block: 'policies', how: 'read', reader: '3.10.9' }];
  assert.ok(docs.stalePolicy(it, s), 'read again once');
  s.documents.push({ file: OLD, block: 'policies', how: 'read', reader: '3.10.10' });
  assert.ok(!docs.stalePolicy(it, s), 'not read again by the same reader');
  assert.strictEqual(schema.pageVersion, '3.10.10');
  const prompt = docs.promptFor('policies');
  ['lifeParts', 'paidUpPremium', 'ownItems', 'ownerType', 'assuranceType', 'premiumSteps', 'termsLines', 'brokerPrinted', 'Non-Integrated'].forEach(k => assert.ok(prompt.indexOf(k) >= 0, k));
  assert.ok(docs.promptFor('payback').indexOf('never cover') >= 0 || /NEVER cover/.test(docs.promptFor('payback')));
});

test('the Studio has Open all / Close all above the policy sections; the changed scripts carry new tags', () => {
  const ui = app('js/ov-ui.js'); assert.ok(/data-openall="' \+ \(biz \? 'biz' : 'pol'\) \+ '\|1">Open all</.test(ui) && /Close all/.test(ui));
  const h = app('overview.html');
  ['ov-calc', 'ov-check', 'ov-docs', 'ov-pdf', 'ov-present', 'ov-schema', 'ov-ui'].forEach(n => assert.ok(h.indexOf(n + '.js?v=20261209i') >= 0, n));
});
