'use strict';
/* Client Overview Studio 3.10.43 (the Fix Skills chat, Paul's GO 14/12 19:56, after a 3.10.42 sweep of real clients): seven WRONG-data fixes. Every client, insurer name, number and amount here is INVENTED
   (the client Lena Voss of tests/fixtures/lena-voss.js). Each test fails on 3.10.42. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.window = global; global.FF = { util: require(path.join(APP, 'js/util.js')) };
const schema = require(path.join(APP, 'js/ov-schema.js')), calc = require(path.join(APP, 'js/ov-calc.js')), store = require(path.join(APP, 'js/ov-store.js')), docs = require(path.join(APP, 'js/ov-docs.js'));
const LV = require('./fixtures/lena-voss.js');
const OV = { schema, calc, store, docs };
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = o => JSON.parse(JSON.stringify(o));
const ffWith = edit => { const f = clone(LV.FF); edit(f); return f; };

test('3.10.43 (1): an accepted quote read from "FNA 40123456.pdf" with no date, no line and no premium is never kept; the check names the file', () => {
  const s = LV.build(OV);
  const q = store.addQuote(s, 'fna'); q.insurer = 'BrightRock'; q.number = '40123456'; q.status = 'accepted'; q.date = null; q.premium = null; q.lines = []; q.src = { kind: 'quote', file: 'FNA 40123456.pdf' };
  assert.equal(calc.emptyQuote(q), true);
  store.dropEmptyQuotes(s);
  assert.ok(!s.blocks.fna.quotes.some(x => x === q && !x.removed), 'dropped');
  const c = (s.guardFix || []).filter(x => x.kind === 'emptyquote' && x.block === 'fna')[0];
  assert.ok(c && /FNA 40123456\.pdf gave no date, no line and no premium/.test(c.text), c && c.text);
});

test('3.10.43 (1): a quote Paul added by hand (no file), and a read quote with a premium or a figure, stay', () => {
  const s = LV.build(OV);
  const hand = store.addQuote(s, 'fna'); hand.status = 'accepted'; hand.number = '40123457';
  const prem = store.addQuote(s, 'fna'); prem.premium = 1500; prem.src = { kind: 'quote', file: 'FNA 40123458.pdf' };
  const fig = store.addQuote(s, 'fna'); fig.src = { kind: 'quote', file: 'FNA 40123459.pdf' }; fig.lines = [store.newLine('life', { label: 'Life cover', life: { lump: 1000000 } })];
  [hand, prem, fig].forEach(q => assert.equal(calc.emptyQuote(q), false));
});

test('3.10.43 (2): two numberless Fact Find rows of "Discovery" and two "Discovery Life" schedules with numbers, one a Business Life Plan: each schedule takes a row, no empty row left', () => {
  const s = LV.build(OV, ffWith(f => { f.l.risk.push({ d: { prov: 'Discovery', spend: 'R 640.00', broker: 'Another broker' } }, { d: { prov: 'Discovery', spend: 'R 910.00', broker: 'Another broker' } }); }));
  const items = s.blocks.policies.items;
  assert.equal(items.filter(i => /discovery/i.test(i.insurer)).length, 2);
  [['870000011', 910, 'Life Plan'], ['870000012', 640, 'Business Life Plan']].forEach(x => items.push({ id: 'sch-' + x[0], insurer: 'Discovery Life', product: x[2], policyNo: x[0], premium: x[1], benefits: {}, lines: [], st: 'verify', by: 'page', src: { kind: 'schedule', file: 'Disco PS - ' + x[0] + '.pdf' }, notInFF: true, removed: false }));
  calc.linkFfRows(s);
  const dis = items.filter(i => !i.removed && /discovery/i.test(i.insurer));
  assert.equal(dis.length, 2, 'no empty Fact Find row beside the schedules');
  assert.ok(dis.every(i => i.policyNo && i.ffKey && !i.notInFF), JSON.stringify(dis.map(i => [i.policyNo, i.ffKey])));
  const biz = dis.filter(i => i.policyNo === '870000012')[0];
  assert.equal(calc.policyUse(s, biz).use, 'business', 'the schedule\'s own words still put it under Business');
});

test('3.10.43 (3): a policy stored as personal whose schedule names Shareholder Protection, or whose owner is "Acme Trading C.C.", is business cover', () => {
  const a = { insurer: 'Sanlam', product: 'Shareholder Protection Plan', policyNo: '550000001', policyType: 'personal', src: { kind: 'schedule', file: 'Sanlam PS - 550000001.pdf' } };
  const b = { insurer: 'Sanlam', product: 'Life Cover', policyNo: '550000002', policyType: 'personal', owner: 'Acme Trading C.C.', src: { kind: 'schedule', file: 'Sanlam PS - 550000002.pdf' } };
  const c = { insurer: 'Sanlam', product: 'Business Life Plan', policyNo: '550000003', policyType: 'personal', src: { kind: 'schedule', file: 'x.pdf' } };
  [a, b, c].forEach(it => assert.equal(calc.policyUse({ blocks: { policies: { items: [it] } } }, it).use, 'business', it.product));
  const d = { insurer: 'Sanlam', product: 'Life Cover', policyNo: '550000004', policyType: 'personal', owner: 'L Voss', src: { kind: 'schedule', file: 'y.pdf' } };
  assert.equal(calc.policyUse({ blocks: { policies: { items: [d] } } }, d).use, 'personal', 'a personal policy stays personal');
  assert.equal(calc.bizWord('Buy / Sell agreement cover'), 'buysell');
});

test('3.10.43 (4): a Fact Find request for an RA alone shows no proposal, only the line "Requested, not received yet"; a received proposal shows', () => {
  const s = LV.build(OV, ffWith(f => { f.l.raq = [{ d: { req: 'Request a quote', ins: '', monthly: 'R 1 500.00', lump: '' } }]; }));
  assert.equal(s.blocks.proposed.items.filter(i => !i.removed).length, 1, 'the Fact Find row is kept in the file');
  assert.equal(calc.shownProposed(s).length, 0);
  assert.equal(calc.requestedProposals(s).length, 1);
  assert.equal(calc.REQUESTED, 'Requested, not received yet');
  const p = s.blocks.proposed.items[0]; p.provider = 'Allan Gray'; p.st = 'verify'; p.src = { kind: 'proposed', file: 'AG RA Quote - 02.12.26.pdf' };
  assert.equal(calc.shownProposed(s).length, 1);
  assert.equal(calc.requestedProposals(s).length, 0);
});

test('3.10.43 (4): an FNA asked for in the Fact Find with no FNA document: requestedNone; the page, PDF and Presentation say so', () => {
  const s = LV.build(OV);
  s.factFind.facts.asked = { blocks: { fna: true } };
  assert.equal(calc.requestedNone(s, ['fna', 'svFna']), true);
  const q = store.addQuote(s, 'fna'); q.insurer = 'BrightRock'; q.number = '130000555'; q.premium = 2400; q.date = '01/12/2026'; q.src = { kind: 'quote', file: 'BR FNA - 130000555.pdf' };
  assert.equal(calc.requestedNone(s, ['fna', 'svFna']), false);
  assert.ok(/calc\.REQUESTED/.test(src('js/ov-ui.js')) && /calc\.REQUESTED/.test(src('js/ov-pdf.js')) && /REQUESTED/.test(src('js/ov-present.js')));
});

test('3.10.43 (5): an ICB claim payment letter is never a policy: not classified, and a saved policy made from one is removed with a check', () => {
  ['ICB Claim Payment - 03.2025.pdf', 'Lib Claim Statement - 870000031.pdf', 'Payment of your claim - 12.05.24.pdf', 'Disability Claim - approval.pdf'].forEach(f => assert.equal(docs.classify(f, 'Voss, Lena \\ 6. Policy Schedules'), null, f));
  assert.notEqual(docs.classify('Liberty PS - 870000031.pdf', 'Voss, Lena \\ 6. Policy Schedules'), null, 'a schedule is still read');
  const s = LV.build(OV);
  const it = { id: 'clm1', insurer: 'Liberty', product: 'Income Continuation', policyNo: '870000031', premium: null, benefits: {}, lines: [], st: 'verify', by: 'page', src: { kind: 'schedule', file: 'ICB Claim Payment - 03.2025.pdf' }, notInFF: true, removed: false };
  s.blocks.policies.items.push(it);
  store.dataGuards(s);
  assert.equal(it.removed, true);
  assert.ok((s.guardFix || []).some(x => x.id === 'clm1' && /claim payment, not a policy schedule/.test(x.text)));
});

test('3.10.43 (6): Medical aid None in the Fact Find: an old provider and cost in its notes never fill the medical aid', () => {
  const s = LV.build(OV, ffWith(f => { f.f.ma = { v: 'None' }; f.f.n_ma = { v: 'Used to be on Medihelp Prime, about R 3 900 a month, cancelled.' }; }));
  const med = s.blocks.other.items.filter(i => i.key === 'medical')[0];
  assert.ok(med);
  const out = docs.applyNotesRead(s, { items: { medical: { company: 'Medihelp', product: 'Prime', premium: 3900 } } });
  assert.ok(out.indexOf('medical') < 0);
  assert.ok(!med.company && !calc.isNum(med.premium));
  assert.equal(docs.ffSaysNone(s, 'medical'), true);
});

test('3.10.43 (7): the newest budget wins: a later e-mail beats the Fact Find, an older follow-up does not', () => {
  const s = LV.build(OV, ffWith(f => { f.l.bfred = [{ d: { req: 'Request a quote', type: 'Servicing', amt: 'R 2 000.00' } }]; }));
  assert.equal(s.header.premiumBudget, 2000);
  assert.equal(s.header.premiumBudgetSrc.kind, 'factfind');
  docs.applyBudget(s, { budget: { amount: 2600 } }, 'RE Your quotes - 08.12.26.eml', '08/12/2026', 'email');
  assert.equal(s.header.premiumBudget, 2600);
  assert.deepEqual(s.header.premiumBudgetSrc, { kind: 'email', file: 'RE Your quotes - 08.12.26.eml', date: '08/12/2026' });
  docs.applyBudget(s, { budget: { amount: 1800 } }, 'Follow-Up Summary Notes - 20.11.26.pdf', '20/11/2026', 'followup');
  assert.equal(s.header.premiumBudget, 2600, 'an older note never replaces a newer budget');
  docs.applyBudget(s, { budget: { amount: 2200 } }, 'Follow-Up Summary Notes - 10.12.26.pdf', '10/12/2026', 'followup');
  assert.equal(s.header.premiumBudget, 2200);
});

test('3.10.43 (7): the budget words of an e-mail read on this computer; the last statement wins; a quoted premium is not a budget', () => {
  assert.equal(docs.budgetIn('Hi Paul, my budget is R2 500 per month.'), 2500);
  assert.equal(docs.budgetIn('We can afford R3,000 p.m. Actually, please keep the premium under R2 800.'), 2800);
  assert.equal(docs.budgetIn('The quote premium is R2 950.00 per month.'), null);
  assert.equal(docs.budgetIn('Target premium: R1 750'), 1750);
});

test('3.10.43: the version and the tags', () => {
  const html = src('overview.html');
  assert.ok(['3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.PAGE_VERSION || schema.pageVersion));
  ['ov-schema', 'ov-calc', 'ov-docs', 'ov-store', 'ov-ui', 'ov-pdf', 'ov-present', 'ov-pres', 'ov-check'].forEach(f => assert.ok(html.indexOf('js/' + f + '.js?v=20261214f') >= 0 || html.indexOf('js/' + f + '.js?v=20261214g') >= 0 || html.indexOf('js/' + f + '.js?v=20261214h') >= 0 || html.indexOf('js/' + f + '.js?v=20261215a') >= 0 || html.indexOf('js/' + f + '.js?v=20261215b') >= 0 || html.indexOf('js/' + f + '.js?v=20261215c') >= 0 || html.indexOf('js/' + f + '.js?v=20261215g') >= 0 || (html.indexOf('js/' + f + '.js?v=20261215h') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216d') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216e') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216g') >= 0 || html.indexOf('js/' + f + '.js?v=20261217a') >= 0 || html.indexOf('js/' + f + '.js?v=20261217b') >= 0 || html.indexOf('js/' + f + '.js?v=20261217c') >= 0 || html.indexOf('js/' + f + '.js?v=20261217d') >= 0 || html.indexOf('js/' + f + '.js?v=20261217e') >= 0 || html.indexOf('js/' + f + '.js?v=20261217f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261218a') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0))))))))) || (html.indexOf('js/' + f + '.js?v=20261215e') >= 0 || html.indexOf('js/' + f + '.js?v=20261215f') >= 0 || html.indexOf('js/' + f + '.js?v=20261215g') >= 0 || (html.indexOf('js/' + f + '.js?v=20261215h') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216d') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216e') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216g') >= 0 || html.indexOf('js/' + f + '.js?v=20261217a') >= 0 || html.indexOf('js/' + f + '.js?v=20261217b') >= 0 || html.indexOf('js/' + f + '.js?v=20261217c') >= 0 || html.indexOf('js/' + f + '.js?v=20261217d') >= 0 || html.indexOf('js/' + f + '.js?v=20261217e') >= 0 || html.indexOf('js/' + f + '.js?v=20261217f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261218a') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0)))))))))) || html.indexOf('js/' + f + '.js?v=20261215d') >= 0, f));
});
