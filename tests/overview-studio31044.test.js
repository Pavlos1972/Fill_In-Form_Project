'use strict';
/* Client Overview Studio 3.10.44 (the Fix Skills chat, Paul's yes 14/12, after its real-folder retest of 3.10.43): (1) a policy item saved earlier from a claim payment file is removed on open and on Load; (2) the newest reduced
   quote of this review gives the premium budget; (3) loadings read from the schedule into the box never say 'the schedule reads none'. Every client, number and amount is INVENTED (Lena Voss of tests/fixtures/lena-voss.js).
   Each test fails on 3.10.43. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.window = global; global.FF = { util: require(path.join(APP, 'js/util.js')) };
const schema = require(path.join(APP, 'js/ov-schema.js')), calc = require(path.join(APP, 'js/ov-calc.js')), store = require(path.join(APP, 'js/ov-store.js')), docs = require(path.join(APP, 'js/ov-docs.js')), check = require(path.join(APP, 'js/ov-check.js'));
const LV = require('./fixtures/lena-voss.js');
const OV = { schema, calc, store, docs };
const src = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = o => JSON.parse(JSON.stringify(o));
const ffWith = edit => { const f = clone(LV.FF); edit(f); return f; };
const CLAIM = 'Lib ICB Payments - 12345678900001 - 01.01.26 - (L Voss).pdf';

function savedWithClaim() {
  const s = LV.build(OV, ffWith(f => { f.l.risk.push({ d: { prov: 'Liberty', spend: 'R 450.00', broker: 'Another broker' } }); }));
  const row = s.blocks.policies.items.filter(i => /liberty/i.test(i.insurer))[0];
  Object.assign(row, { product: 'Income Disability Payment', policyNo: '12345678900001', premium: 450, st: 'verify', by: 'page', src: { kind: 'schedule', file: CLAIM }, typed: { premium: true } });
  return s;
}

test('3.10.44 (1): a saved overview holding a policy read earlier from a claim payment file (it had taken a Fact Find row) opens without it, with one Checks line; the Fact Find row is a claim payment too (3.10.45)', () => {
  const s = store.fromJSON(JSON.stringify(savedWithClaim()));
  const gone = s.blocks.policies.items.filter(i => i.src && i.src.file === CLAIM)[0];
  assert.ok(gone && gone.removed === true, 'removed (kept in the file)');
  assert.ok(!calc.active(s.blocks.policies.items).some(i => i.src && i.src.file === CLAIM));
  assert.ok((s.guardFix || []).some(x => x.id === gone.id && /not a policy schedule/.test(x.text)), 'the Checks line');
  /* Studio 3.10.45 (1, the Fix Skills chat's retest of 3.10.44): the Fact Find row the claim payment had taken IS the claim payment: it is never drawn as a policy waiting for its schedule (kept in the file, removed, claimRow) */
  assert.equal(calc.active(s.blocks.policies.items).filter(i => /liberty/i.test(i.insurer)).length, 0);
  const back = s.blocks.policies.items.filter(i => /liberty/i.test(i.insurer) && i.ffKey);
  assert.equal(back.length, 1); assert.equal(back[0].removed, true); assert.equal(back[0].claimRow, CLAIM);
  assert.equal(new Set(s.blocks.policies.items.map(i => i.id)).size, s.blocks.policies.items.length, 'no two items share an id');
});

test('3.10.44 (1): the same on Load (the redraw after it): dedupeQuotes removes it; a real Liberty schedule stays', () => {
  const s = savedWithClaim();
  s.blocks.policies.items.push({ id: 'lib-real', insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '870000041', premium: 610, benefits: {}, lines: [], st: 'verify', by: 'page', src: { kind: 'schedule', file: 'Lib PS - 870000041.pdf' }, notInFF: true, removed: false });
  store.dedupeQuotes(s);
  assert.ok(!calc.active(s.blocks.policies.items).some(i => i.src && i.src.file === CLAIM));
  assert.ok(calc.active(s.blocks.policies.items).some(i => i.id === 'lib-real'));
});

function budgetClient() {
  const s = LV.build(OV, ffWith(f => { f.f.date = { v: '20/11/2026' }; f.l.bfred = [{ d: { req: 'Request a quote', type: 'Servicing', amt: 'R 1 000.00' } }]; }));
  return s;
}
test('3.10.44 (2): the Fact Find budget R1,000 (20/11) gives way to the reduced quote of 10/12 at R2,050.00; the Checks note names it', () => {
  const s = budgetClient();
  assert.equal(s.header.premiumBudget, 1000);
  const q = store.addQuote(s, 'reduced'); q.insurer = 'BrightRock'; q.number = '130000444'; q.premium = 2050; q.date = '10/12/2026'; q.src = { kind: 'quote', file: 'BR Reduced Quote - 130000444 - R2050.00 - 10.12.26 - (L Voss).pdf' };
  q.lines = [store.newLine('household', { life: { lump: 900000, monthly: 6000 } })];
  store.dedupeQuotes(s);
  assert.equal(s.header.premiumBudget, 2050);
  assert.deepEqual(s.header.premiumBudgetSrc, { kind: 'reducedquote', file: q.src.file, date: '10/12/2026' });
  const p = check.run(s).problems.filter(x => x.id === 'budget.src');
  assert.equal(p.length, 1); assert.ok(/R2,050/.test(p[0].message) && /10\/12\/2026/.test(p[0].message), p[0].message);
});

test('3.10.44 (2): a newer e-mail with a figure still wins over the reduced quote; an older reduced quote never replaces a newer budget', () => {
  const s = budgetClient();
  const q = store.addQuote(s, 'reduced'); q.insurer = 'BrightRock'; q.number = '130000444'; q.premium = 2050; q.date = '10/12/2026'; q.src = { kind: 'quote', file: 'BR Reduced Quote - 130000444.pdf' };
  q.lines = [store.newLine('household', { life: { lump: 900000, monthly: 6000 } })];
  store.dedupeQuotes(s);
  docs.applyBudget(s, { budget: { amount: 1800 } }, 'RE Reduced quote - 12.12.26.eml', '12/12/2026', 'email');
  store.dedupeQuotes(s);
  assert.equal(s.header.premiumBudget, 1800, 'the e-mail of 12/12 stays');
  const t = budgetClient();
  docs.applyBudget(t, { budget: { amount: 1500 } }, 'Follow-Up Summary Notes - 05.12.26.pdf', '05/12/2026', 'followup');
  const o = store.addQuote(t, 'reduced'); o.insurer = 'BrightRock'; o.number = '130000445'; o.premium = 2400; o.date = '01/12/2026'; o.src = { kind: 'quote', file: 'BR Reduced Quote - 130000445.pdf' };
  o.lines = [store.newLine('household', { life: { lump: 900000, monthly: 6000 } })];
  store.dedupeQuotes(t);
  assert.equal(t.header.premiumBudget, 1500, 'the notes of 05/12 are newer than the quote of 01/12');
});

test('3.10.44 (3): Loadings and/or exclusions chosen, the box lists loadings read from the policy schedule: no "the schedule reads none" line', () => {
  const it = { insurer: 'Liberty', product: 'Lifestyle Protector', policyNo: '870000041', termsChoice: 'terms', termsText: { text: '50% loading on the disability benefit', src: { kind: 'schedule', file: 'Lib PS - 870000041.pdf' } }, terms: { loadings: [], exclusions: [] }, termsCheck: { status: 'none', file: 'Lib PS - 870000041.pdf', pages: [] } };
  assert.equal(calc.otherTerms(it).clash, '');
  const typedOnly = clone(it); typedOnly.termsText.src = { kind: 'typed', date: '14/12/2026' };
  assert.ok(/reads none/.test(calc.otherTerms(typedOnly).clash), 'a typed box with a schedule that gave none: the line stays');
});

test('3.10.44: the version and the tags', () => {
  const html = src('overview.html');
  assert.ok(['3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.PAGE_VERSION || schema.pageVersion));
  ['ov-schema', 'ov-calc', 'ov-store', 'ov-check'].forEach(f => assert.ok(html.indexOf('js/' + f + '.js?v=20261214g') >= 0 || html.indexOf('js/' + f + '.js?v=20261214h') >= 0 || html.indexOf('js/' + f + '.js?v=20261215a') >= 0 || html.indexOf('js/' + f + '.js?v=20261215b') >= 0 || html.indexOf('js/' + f + '.js?v=20261215c') >= 0 || html.indexOf('js/' + f + '.js?v=20261215g') >= 0 || (html.indexOf('js/' + f + '.js?v=20261215h') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216d') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216e') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216g') >= 0 || html.indexOf('js/' + f + '.js?v=20261217a') >= 0 || html.indexOf('js/' + f + '.js?v=20261217b') >= 0 || html.indexOf('js/' + f + '.js?v=20261217c') >= 0 || html.indexOf('js/' + f + '.js?v=20261217d') >= 0 || html.indexOf('js/' + f + '.js?v=20261217e') >= 0 || html.indexOf('js/' + f + '.js?v=20261217f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261218a') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0))))))))) || (html.indexOf('js/' + f + '.js?v=20261215e') >= 0 || html.indexOf('js/' + f + '.js?v=20261215f') >= 0 || html.indexOf('js/' + f + '.js?v=20261215g') >= 0 || (html.indexOf('js/' + f + '.js?v=20261215h') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216d') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216e') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216g') >= 0 || html.indexOf('js/' + f + '.js?v=20261217a') >= 0 || html.indexOf('js/' + f + '.js?v=20261217b') >= 0 || html.indexOf('js/' + f + '.js?v=20261217c') >= 0 || html.indexOf('js/' + f + '.js?v=20261217d') >= 0 || html.indexOf('js/' + f + '.js?v=20261217e') >= 0 || html.indexOf('js/' + f + '.js?v=20261217f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261218a') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0 || html.indexOf('js/' + f + '.js?v=20261219c') >= 0)))))))))) || html.indexOf('js/' + f + '.js?v=20261215d') >= 0, f));
});
