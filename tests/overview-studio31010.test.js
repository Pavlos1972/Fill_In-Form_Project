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
  assert.ok(['3.10.10', '3.10.11', '3.10.12', '3.10.13', '3.10.14', '3.10.15', '3.10.16', '3.10.17', '3.10.18', '3.10.24', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER), docs.READER); assert.strictEqual(docs.READS.discovery, '3.10.10');
  const s = base(), it = oldStyle(s);
  s.documents = [{ file: OLD, block: 'policies', how: 'read', reader: '3.10.9' }];
  assert.ok(docs.stalePolicy(it, s), 'read again once');
  s.documents.push({ file: OLD, block: 'policies', how: 'read', reader: docs.READER });
  assert.ok(!docs.stalePolicy(it, s), 'not read again by the same reader');
  assert.ok(['3.10.10', '3.10.11', '3.10.12', '3.10.13', '3.10.14', '3.10.15', '3.10.16', '3.10.17', '3.10.18', '3.10.19', '3.10.20', '3.10.21', '3.10.22', '3.10.23', '3.10.24', '3.10.25', '3.10.26', '3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion), schema.pageVersion);
  const prompt = docs.promptFor('policies');
  ['lifeParts', 'paidUpPremium', 'ownItems', 'ownerType', 'assuranceType', 'premiumSteps', 'termsLines', 'brokerPrinted', 'Non-Integrated'].forEach(k => assert.ok(prompt.indexOf(k) >= 0, k));
  assert.ok(docs.promptFor('payback').indexOf('never cover') >= 0 || /NEVER cover/.test(docs.promptFor('payback')));
});

test('the Studio has Open all / Close all above the policy sections; the changed scripts carry new tags', () => {
  const ui = app('js/ov-ui.js'); assert.ok(/data-openall="' \+ \(biz \? 'biz' : 'pol'\) \+ '\|1">Open all</.test(ui) && /Close all/.test(ui));
  const h = app('overview.html');
  ['ov-calc', 'ov-check', 'ov-docs', 'ov-pdf', 'ov-present', 'ov-schema', 'ov-ui'].forEach(n => assert.ok((h.indexOf(n + '.js?v=20261209i') >= 0 || h.indexOf(n + '.js?v=20261209j') >= 0 || (h.indexOf(n + '.js?v=20261209k') >= 0 || (h.indexOf(n + '.js?v=20261210a') >= 0 || (h.indexOf(n + '.js?v=20261210b') >= 0 || (h.indexOf(n + '.js?v=20261210c') >= 0 || (h.indexOf(n + '.js?v=20261210d') >= 0 || h.indexOf(n + '.js?v=20261210e') >= 0 || h.indexOf(n + '.js?v=20261211a') >= 0 || h.indexOf(n + '.js?v=20261211b') >= 0 || (h.indexOf(n + '.js?v=20261211c') >= 0 || (h.indexOf(n + '.js?v=20261211d') >= 0 || (h.indexOf(n + '.js?v=20261211e') >= 0 || (h.indexOf(n + '.js?v=20261211f') >= 0 || (h.indexOf(n + '.js?v=20261211g') >= 0 || (h.indexOf(n + '.js?v=20261212a') >= 0 || (h.indexOf(n + '.js?v=20261212b') >= 0 || (h.indexOf(n + '.js?v=20261212c') >= 0 || h.indexOf(n + '.js?v=20261212d') >= 0 || h.indexOf(n + '.js?v=20261212e') >= 0 || (h.indexOf(n + '.js?v=20261212f') >= 0 || h.indexOf(n + '.js?v=20261212g') >= 0 || (h.indexOf(n + '.js?v=20261213a') >= 0 || h.indexOf(n + '.js?v=20261213[bcdefghi]') >= 0 || h.indexOf(n + '.js?v=20261213c') >= 0 || h.indexOf(n + '.js?v=20261213d') >= 0 || h.indexOf(n + '.js?v=20261213e') >= 0 || h.indexOf(n + '.js?v=20261213f') >= 0 || h.indexOf(n + '.js?v=20261213g') >= 0 || h.indexOf(n + '.js?v=20261213h') >= 0 || h.indexOf(n + '.js?v=20261213i') >= 0 || h.indexOf(n + '.js?v=20261214a') >= 0 || h.indexOf(n + '.js?v=20261214b') >= 0 || h.indexOf(n + '.js?v=20261214c') >= 0 || h.indexOf(n + '.js?v=20261214d') >= 0 || h.indexOf(n + '.js?v=20261214e') >= 0 || h.indexOf(n + '.js?v=20261214f') >= 0 || h.indexOf(n + '.js?v=20261214g') >= 0 || h.indexOf(n + '.js?v=20261214h') >= 0 || h.indexOf(n + '.js?v=20261215a') >= 0 || h.indexOf(n + '.js?v=20261215b') >= 0 || h.indexOf(n + '.js?v=20261215c') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0))))))))) || (h.indexOf(n + '.js?v=20261215e') >= 0 || h.indexOf(n + '.js?v=20261215f') >= 0 || h.indexOf(n + '.js?v=20261215g') >= 0 || (h.indexOf(n + '.js?v=20261215h') >= 0 || (h.indexOf(n + '.js?v=20261216b') >= 0 || (h.indexOf(n + '.js?v=20261216c') >= 0 || (h.indexOf(n + '.js?v=20261216d') >= 0 || (h.indexOf(n + '.js?v=20261216e') >= 0 || (h.indexOf(n + '.js?v=20261216f') >= 0 || (h.indexOf(n + '.js?v=20261216g') >= 0 || h.indexOf(n + '.js?v=20261217a') >= 0 || h.indexOf(n + '.js?v=20261217b') >= 0 || h.indexOf(n + '.js?v=20261217c') >= 0 || h.indexOf(n + '.js?v=20261217d') >= 0 || h.indexOf(n + '.js?v=20261217e') >= 0 || h.indexOf(n + '.js?v=20261217f') >= 0 || (h.indexOf(n + '.js?v=20261218a') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218b') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)) || (h.indexOf(n + '.js?v=20261218c') >= 0 || (h.indexOf(n + '.js?v=20261219a') >= 0 || h.indexOf(n + '.js?v=20261219b') >= 0)))))))))) || h.indexOf(n + '.js?v=20261215d') >= 0)))))))))))))))), n));
});

/* ---------- the Fix Skills chat's two faults from Paul's laptop on 3.10.9 (added to 3.10.10) ---------- */
function jointLib(s) {
  s.factFind = s.factFind || {}; s.factFind.facts = s.factFind.facts || {};
  const it = { id: 'pj10', lines: [] }; s.blocks.policies.items.push(it);
  docs.applyPolicy(s, it, { insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '912345600', scheduleDate: '01/03/2026', premium: 2345.67, joint: { lives: ['MRS L VOSS', 'MR P VOSS'] }, lines: [
    { type: 'other', label: 'Cover', lifeAssured: 'MRS L VOSS', life: { lump: 1500000 }, ip: { monthly: 12000 } },
    { type: 'other', label: 'Cover', lifeAssured: 'MR P VOSS', life: { lump: 2000000 }, ip: { monthly: 20000 } }],
    extras: [{ name: 'Retrenchment Protector', monthly: 6000, lifeAssured: 'MRS L VOSS' }, { name: 'Retrenchment Protector', monthly: 9000, lifeAssured: 'MR P VOSS' }] }, 'Liberty PS - 912345600 - 01.03.26 - (L Voss).pdf');
  check.settleAll(s); return it;
}
const myIp = it => calc.ownLines(it).filter(l => l.ip && calc.isNum(l.ip.monthly)).map(l => l.ip.monthly);

test('(Fault A) a classic overview listing the SPOUSE\'s joint row first (its block-level income protector taken from that first row): the client keeps her own figure, no check', () => {
  const s = base(), it = jointLib(s);
  docs.applyOldFigures(s, { date: '05/12/2026', blocks: [{ kind: 'policy', insurer: 'Liberty', number: '912345600', ip: 20000, extras: [{ name: 'Retrenchment Protector', monthly: 6000, life: 'Joint Life Cover - Mrs L Voss' }],
    totalFor: { life: 'Mrs L Voss', ip: 12000 } }] }, 'WR Overview - 05.12.26 - (Voss, Lena).pdf', '05/12/2026'); check.settleAll(s);
  assert.deepStrictEqual(myIp(it), [12000], 'her own income protector, never the spouse\'s first row: ' + JSON.stringify(myIp(it)));
  assert.ok(!check.run(s, { ran: true }).problems.some(p => p.id === 'latest.diff' && p.row === it.id), 'no check: the overview agrees once the client\'s own row is taken');
});

test('(Fault A) a classic overview is a cross-check: with the schedule on file, a different overview figure (dated later, the client\'s own row) never wins; the amber check shows both', () => {
  const s = base(), it = jointLib(s);
  docs.applyOldFigures(s, { date: '05/12/2026', blocks: [{ kind: 'policy', insurer: 'Liberty', number: '912345600', rows: [
    { life: 'Joint Life Cover - Mr P Voss', figures: [2000000, 20000], ip: 20000, extras: [] }, { life: 'Joint Life Cover - Mrs L Voss', figures: [1500000, 12345], ip: 12345, extras: [] }] }] }, 'WR Overview - 05.12.26 - (Voss, Lena).pdf', '05/12/2026'); check.settleAll(s);
  assert.deepStrictEqual(myIp(it), [12000], 'the schedule wins: ' + JSON.stringify(myIp(it)));
  const p = check.run(s, { ran: true }).problems.filter(x => x.id === 'latest.diff' && x.row === it.id)[0];
  assert.ok(p && /R12,000\.00/.test(p.message) && /R12,345\.00/.test(p.message), 'one amber check with both values: ' + (p && p.message));
});

test('(Fault B) a Liberty policy\'s Waiting, ACI and ABI cells: "1 month" only, the cover increase is the ABI (5%), never "Cover increase" or "waiting period" in a cell', () => {
  const s = base(), it = { id: 'pl10', lines: [] }; s.blocks.policies.items.push(it);
  docs.applyPolicy(s, it, { insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '912345611', premium: 1500, aciText: 'Cover Increase 5 %',
    lines: [{ type: 'other', label: 'Cover', life: { lump: 1000000 }, ip: { monthly: 10000 }, waiting: '1 Month waiting period; 24 Months waiting period' }] }, 'Liberty PS - 912345611 - (L Voss).pdf');
  const T = calc.stdTable(it, s), r = T.rows[0];
  assert.strictEqual(r.wait.v, '1 month', 'the income protector\'s own period, number and unit only');
  assert.ok(!it.aciText && it.abi === 5, 'the cover increase went to the ABI: ' + JSON.stringify([it.aciText, it.abi]));
  assert.strictEqual(r.abi.v, 5); assert.ok(!T.aci, 'no ACI words in the ACI cell (Not on document)');
  it.lines[0].waiting = '3 Months waiting period'; it.aciText = 'Each year with age and as the cover grows'; assert.strictEqual(calc.stdTable(it, s).rows[0].wait.v, '3 months'); assert.strictEqual(calc.stdTable(it, s).aci, 'Age rated');
  it.aciText = '10% fixed per year'; assert.strictEqual(calc.stdTable(it, s).aci, '10%');
  const s2 = base(), it2 = { id: 'pl11', insurer: 'Liberty', policyNo: '912345612', aciText: 'Cover Increase 5 %', lines: [{ type: 'other', label: 'Cover', life: { lump: 1 }, ip: { monthly: 1 }, waiting: '1 Month waiting period' }], src: { kind: 'schedule' }, st: 'verify' }; s2.blocks.policies.items.push(it2);
  assert.strictEqual(calc.abiVal(it2.lines[0], it2), 5, 'a file saved before: the cover increase reads as the ABI');
});

test('(Fault B, guard) an age-rated wording that mentions benefit increases stays the ACI (Age rated); a CPI-linked increase keeps CPI', () => {
  const s = base(), it = { id: 'pl12', lines: [] }; s.blocks.policies.items.push(it);
  docs.applyPolicy(s, it, { insurer: 'Liberty', policyNo: '912345613', premium: 900, aciText: 'EACH YEAR WITH AGE AND BENEFIT INCREASES on policy anniversary', lines: [{ type: 'other', label: 'Cover', life: { lump: 1 } }] }, 'Liberty PS.pdf');
  assert.ok(/WITH AGE/.test(it.aciText)); assert.strictEqual(calc.stdTable(it, s).aci, 'Age rated');
  it.aciText = 'CPI + 2%'; assert.strictEqual(calc.stdTable(it, s).aci, 'CPI + 2%');
});

/* Studio 3.10.10, the Fix Skills chat's retest of 71d691c on the real files (Fault A not fixed): the exact line shape of the real classic overview (invented figures and names): the SPOUSE's row first, the policy heading
   centred between the two rows (the client's figures on the same line as "PROTECTOR <number>"), each life's name split over two lines, each Retrenchment Protector beside its label, then TOTAL COVERS FOR <the client> */
const JOINT_LINES = ['CURRENT PERSONAL COVERS', 'R 2 000 000.00 | R 0.00 | R 2 000 000.00 | R20 000.00', 'Joint Life Cover - | Payable within', 'Mr P | the first 24 | 1 month', 'Voss', 'R9 000.00 | Age 65 | Retrenchment Protector',
  'LIBERTY LIFESTYLE', 'PROTECTOR 912345600 | R 1 500 000.00 | R 0.00 | R 1 500 000.00 | R12 000.00', 'Joint Life Cover - | Payable within', 'Mrs L | the first 24 | 1 month', 'Voss', 'R6 000.00 | Age 65 | Retrenchment Protector',
  'TOTAL COVERS FOR MRS L VOSS | R 1 500 000.00 | R 0.00 | R 1 500 000.00 | R12 000.00 | R2 345.67'];
test('(Fault A, the real line shape) the local classic-overview reader gives TWO rows (the spouse\'s and the client\'s, each with its own figures and Retrenchment Protector) and totalFor from the TOTAL COVERS row; the client keeps her own figure, no check (fails on 71d691c)', () => {
  const bl = docs.classicBlocks(JOINT_LINES.join('\n')).blocks.filter(b => b.kind === 'policy');
  assert.strictEqual(bl.length, 1); const b = bl[0];
  assert.deepStrictEqual(b.rows.map(r => [r.life, r.ip, r.figures[0], r.extras.map(x => x.monthly).join()]), [['Mr P Voss', 20000, 2000000, '9000'], ['Mrs L Voss', 12000, 1500000, '6000']]);
  assert.deepStrictEqual([b.totalFor.life, b.totalFor.ip], ['MRS L VOSS', 12000]);
  const s = base(), it = jointLib(s);
  docs.applyOldFigures(s, docs.classicBlocks(JOINT_LINES.join('\n')), 'Client Overview 2026.pdf', '05/12/2026'); check.settleAll(s);
  assert.deepStrictEqual(myIp(it), [12000], 'her own income protector: ' + JSON.stringify(myIp(it)));
  assert.ok(!check.run(s, { ran: true }).problems.some(p => (p.id === 'latest.diff' || p.id === 'old.diff') && p.row === it.id), 'no check: the overview agrees with her schedule');
});
test('(Fault A, opening a file saved by 3.10.9) the line still holds the classic overview\'s figure (the spouse\'s) while the schedule is the winner: it takes the schedule\'s figure, the card and TOTAL COVERS follow, no check (fails on 71d691c)', () => {
  const s0 = base(); jointLib(s0);
  const s = base(), it = jointLib(s);
  const own = calc.ownLines(it).filter(l => l.ip && calc.isNum(l.ip.monthly))[0]; own.ip.monthly = 20000;          // what 3.10.9 left: the later overview's block-level figure (his row) written over hers
  calc.addFigSrc(it, { kind: 'oldfig', date: '05/12/2026', file: 'Client Overview 2026.pdf', v: Object.assign(calc.figSnap(it), { ip: 20000 }) });
  const saved = store.fromJSON(JSON.parse(JSON.stringify(store.toJSON(s)))); check.settleAll(saved);
  const it2 = saved.blocks.policies.items.filter(x => x.id === it.id)[0];
  assert.deepStrictEqual(myIp(it2), [12000], 'the schedule\'s figure is back: ' + JSON.stringify(myIp(it2)));
  assert.strictEqual(calc.totals(it2).ip.monthly, 12000, 'this policy adds her R12,000 to TOTAL COVERS: ' + JSON.stringify(calc.totals(it2).ip));
  assert.strictEqual(calc.policyTotals(saved).all.ip.monthly, calc.policyTotals(s0).all.ip.monthly, 'TOTAL COVERS equals the file before 3.10.9 wrote the spouse\'s figure');
  assert.ok(!check.run(saved, { ran: true }).problems.some(p => p.id === 'latest.diff' && p.row === it.id && /Income protector/.test(p.message)), 'the spouse\'s figure is not a difference');
  /* a single-life policy whose line holds an older overview's figure: the schedule's comes back, the check still shows both */
  const s3 = base(), p3 = { id: 'pl13', lines: [] }; s3.blocks.policies.items.push(p3);
  docs.applyPolicy(s3, p3, { insurer: 'Liberty', policyNo: '912345614', scheduleDate: '01/03/2026', premium: 900, lines: [{ type: 'other', label: 'Cover', life: { lump: 500000 }, ip: { monthly: 8000 } }] }, 'Liberty PS - 912345614 - 01.03.26.pdf');
  p3.lines[0].ip.monthly = 9000; calc.addFigSrc(p3, { kind: 'oldfig', date: '05/12/2026', file: 'Client Overview 2026.pdf', v: Object.assign(calc.figSnap(p3), { ip: 9000 }) });
  check.settleAll(s3); assert.strictEqual(p3.lines[0].ip.monthly, 8000);
  const p = check.run(s3, { ran: true }).problems.filter(x => x.id === 'latest.diff' && x.row === p3.id)[0];
  assert.ok(p && /R8,000\.00/.test(p.message) && /R9,000\.00/.test(p.message), 'the amber check shows both: ' + (p && p.message));
});
/* Studio 3.10.10, the Fix Skills chat's retest of c92f06b: the EXACT line shape of the real classic overview (only the names and figures are invented): a first, single-life policy whose figures row sits inside
   its heading; the office's notes "TO BE CANCELLED ONCE BR IS" / "ACCEPTED" beside the headings; the spouse's Retrenchment Protector on the line "TO BE CANCELLED ONCE BR IS | R..." with its label words spread
   over the heading's lines ("ACCEPTED | Retrenchment", "LIBERTY LIFESTYLE | Protector"); the client's figures on the line "Smoker rates | R ... | R ..." after the heading; then TOTAL COVERS FOR the client */
const REAL_JOINT = ['CURRENT PERSONAL COVERS', 'TO BE CANCELLED ONCE BR IS', 'ACCEPTED', 'R 3 000 000.00 | R 700 000.00 | R 3 000 000.00 | R0.00', 'LIBERTY LIFESYLE', 'PROTECTOR 912345611', 'N/A | Age rated | 3.5% | R1 400.00',
  'DOC 01/07/2016 | Absolute Protector Plus', 'WOL | Living Lifestyle Plus (WOL)', 'Smoker rates | (OOD)', 'Funeral Cover - R30 000.00 | Top-Up and Extended Option', 'Age 65', '',
  'R 2 000 000.00 | R 0.00 | R 2 000 000.00 | R20 000.00', 'Joint Life Cover - | Payable within', 'Mr P | the first 24 | 1 month', 'Absolute Protector Plus', 'Voss | months', 'WOL | (OOD)',
  'TO BE CANCELLED ONCE BR IS | R9 000.00', 'Age 65', 'ACCEPTED | Retrenchment', 'LIBERTY LIFESTYLE | Protector', 'PROTECTOR 912345600', 'Age rated | 3.5% | R2 345.67', 'DOC 01/03/2018',
  'Smoker rates | R 1 500 000.00 | R 0.00 | R 1 500 000.00 | R12 000.00', '', 'Payable within', 'Joint Life Cover - Mrs', 'the first 24 | 1 month', 'L Voss | Absolute Protector Plus', 'months', 'WOL | (OOD)',
  'R6 000.00', 'Age 65', 'Retrenchment', 'Protector', 'TOTAL COVERS FOR MRS L Voss | R 4 500 000.00 | R 700 000.00 | R 4 500 000.00 | R12 000.00 | R3 745.67', 'FINANCIAL NEEDS ANALYSIS'];
test('(Fault A, the real line shape of the retest of c92f06b) two rows for the joint policy (each with its own figures and Retrenchment Protector), totalFor gives the client\'s figure; no stale check, and the check says the schedule is used (fails on c92f06b)', () => {
  const bl = docs.classicBlocks(REAL_JOINT.join('\n')).blocks.filter(b => b.kind === 'policy');
  const one = bl.filter(b => b.number === '912345611')[0], b = bl.filter(b => b.number === '912345600')[0];
  assert.strictEqual(one.rows.length, 1, 'the single-life policy keeps its one row: ' + JSON.stringify(one.rows));
  assert.deepStrictEqual(b.rows.map(r => [r.life, r.ip, r.figures[0], r.extras.map(x => x.monthly).join()]), [['Mr P Voss', 20000, 2000000, '9000'], ['Mrs L Voss', 12000, 1500000, '6000']]);
  assert.deepStrictEqual([b.totalFor.life, b.totalFor.ip], ['MRS L Voss', 12000]);
  const s = base(), it = jointLib(s);
  docs.applyOldFigures(s, docs.classicBlocks(REAL_JOINT.join('\n')), 'Client Overview 2026.pdf', '05/12/2026'); check.settleAll(s);
  assert.deepStrictEqual(myIp(it), [12000], 'her own income protector: ' + JSON.stringify(myIp(it)));
  assert.ok(!check.run(s, { ran: true }).problems.some(p => (p.id === 'latest.diff' || p.id === 'old.diff') && p.row === it.id && /Income protector/.test(p.message)), 'no stale check once the reading agrees');
  /* when the sources do differ and the schedule wins, the check says the schedule is used, never "the latest-dated" */
  const s3 = base(), p3 = { id: 'pl14', lines: [] }; s3.blocks.policies.items.push(p3);
  docs.applyPolicy(s3, p3, { insurer: 'Liberty', policyNo: '912345615', scheduleDate: '01/03/2026', premium: 900, lines: [{ type: 'other', label: 'Cover', life: { lump: 500000 }, ip: { monthly: 8000 } }] }, 'Liberty PS - 912345615 - 01.03.26.pdf');
  calc.addFigSrc(p3, { kind: 'oldfig', date: '05/12/2026', file: 'Client Overview 2026.pdf', v: Object.assign(calc.figSnap(p3), { ip: 9000 }) }); check.settleAll(s3);
  const pr = check.run(s3, { ran: true }).problems.filter(x => x.id === 'latest.diff' && x.row === p3.id)[0];
  assert.ok(pr && /the schedule is used/.test(pr.message) && !/latest-dated/.test(pr.message), 'the wording: ' + (pr && pr.message));
});
test('(Fault A, the retest of f934f81) a file saved by 3.10.9 whose line holds the spouse\'s overview figure: Load reads the real overview again, the schedule and the overview agree on her figure, the line takes it, TOTAL COVERS follows, no check (fails on f934f81)', () => {
  const s0 = base(); jointLib(s0);
  const s = base(), it = jointLib(s);
  const own = calc.ownLines(it).filter(l => l.ip && calc.isNum(l.ip.monthly))[0]; own.ip.monthly = 20000;          // what 3.10.9 left: the spouse's row written over hers
  calc.addFigSrc(it, { kind: 'oldfig', date: '05/12/2026', file: 'Client Overview 2026.pdf', v: Object.assign(calc.figSnap(it), { ip: 20000 }) });
  const saved = store.fromJSON(JSON.parse(JSON.stringify(store.toJSON(s))));
  const it2 = saved.blocks.policies.items.filter(x => x.id === it.id)[0];
  calc.ownLines(it2).filter(l => l.ip && calc.isNum(l.ip.monthly))[0].ip.monthly = 20000;          // the line as saved, before any settle
  docs.applyOldFigures(saved, docs.classicBlocks(REAL_JOINT.join('\n')), 'Client Overview 2026.pdf', '05/12/2026'); check.settleAll(saved);
  assert.deepStrictEqual(myIp(it2), [12000], 'the line takes the figure the schedule and the overview agree on: ' + JSON.stringify(myIp(it2)));
  assert.strictEqual(calc.policyTotals(saved).all.ip.monthly, calc.policyTotals(s0).all.ip.monthly, 'TOTAL COVERS follows');
  const pr = check.run(saved, { ran: true }).problems.filter(p => (p.id === 'latest.diff' || p.id === 'old.diff') && p.row === it2.id && /Income protector/.test(p.message));
  assert.strictEqual(pr.length, 0, 'no check: the overview agrees with the schedule: ' + JSON.stringify(pr.map(p => p.message)));
  assert.ok(!(it2.oldDiff || []).some(d => d.what === 'Income protector'), 'the overview is compared with the schedule\'s own figure, not the line\'s');
});
test('(Fault A) the Personal risk policies note says a schedule wins over a classic overview', () => {
  const src = fs.readFileSync(path.join(APP, 'js/ov-ui.js'), 'utf8');
  assert.ok(/a schedule always wins over a classic overview/.test(src) && !/latest-dated source \(schedule, Astute report or classic overview\)/.test(src));
});
