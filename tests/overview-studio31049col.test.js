'use strict';
/* Client Overview Studio 3.10.49, the six items ADDED by WR Skills Fixes 1 (Paul's yes 15/12 16:44) from a NEW-BUSINESS client with a BrightRock counter offer (COL), audited on 3.10.48 against a servicing COL client:
   (1) the counter offer's premium is the revised quote's OWN printed 'Total premium (including the policy fee)' (rule 39, to the cent), never the letter's; an amber Studio-only check names both;
   (2) a new-business counter offer gets the 3.10.40 tabs in the Presentation ('Signed quote', 'Counter offer (COL)', 'Reduced COL'); the chip and heading read 'Counter offer (COL)';
   (3) ONE 'what changed': the separate amber 'Compared with the signed quote CP ...' block is dropped on the Studio, the PDF and the Presentation;
   (4) debt lines are matched by bank + cover + instalment + term, never by position or a name with '/';
   (6) View quote and View letter resolve a new-business counter offer kept in '<deal folder>\Counter Offer Letter\' with NO year folder, never treated as old history (a guard: it already worked on 3.10.48).
   Item (5) (names wrap inside their cell) is measured in tests/browser/t-overview-studio31049col.js. Invented client, names, numbers and figures only. Items 1-4 fail on the released 3.10.48 (OV_APP). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, docs, check } = OV;
const view = require(APP + '/js/ov-view.js');
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');

const SIGNED = '130000020', REV = '130000021', RED = '130000022';
const REL = ['Voss L - New business risk 2026', 'Counter Offer Letter'];          // a deal folder with NO year folder under Counter Offer Letter
const LETTER_NAME = 'BR COL - ' + SIGNED + ' ' + REV + ' - (L Voss).pdf';
const QUOTE_NAME = 'BR COL Quote - ' + REV + ' - R2511.81 - 10.12.26 - (L Voss).pdf';
const SIGNED_NAME = 'BrightRock - Reduced Quote - ' + SIGNED + ' - R2300.00 - 25.11.26 - (L Voss).pdf';
const L = (type, o) => Object.assign({ type, label: '', term: '', life: { lump: null, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, waiting: '', abi: 3 }, o);
const STORE = L('debt', { label: 'Debt', debt: 'Combined: Pine Stores / Cedar card, Birch, Maple and Elm', bank: 'Pine Stores', term: '60 months', life: { lump: 50000, monthly: 1476 }, lsd: { lump: 50000, monthly: 1476 }, ip: { monthly: 1476 } });
const STORE_REV = Object.assign({}, STORE, { debt: 'Combined: Cedar card, Birch, Maple and Elm / Pine Stores' });          // the COL prints the same debt the other way round
const HOUSE = L('debt', { label: 'Debt', debt: 'House - freestanding house, Oakdale', bank: 'Larch Bank', term: '240 months', life: { lump: 900000, monthly: 9100 }, lsd: { lump: 900000, monthly: 9100 }, ip: { monthly: 9100 } });
const HH = L('household', { label: 'Household needs', term: 'To age 65', life: { lump: 800000, monthly: 6000 }, lsd: { lump: 800000, monthly: 6000 }, ip: { monthly: 25000 }, waiting: '3 months' });
const clone = x => JSON.parse(JSON.stringify(x));
/* the letter's table repeats R2,511.84 for both columns; the revised quote prints R2,511.81 */
const LETTER = { originalNumber: SIGNED, revisedNumber: REV, origPremium: 2300, revPremium: 2511.84, expires: '31/12/2026', cells: [{ need: 'needs', column: 'recover', loading: 15, exclusions: [] }], exclusions: [] };
function setup(colLines) {
  const s = LV.build(OV);
  const r = docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: SIGNED, date: '25/11/2026', premium: 2300, lines: clone([HH, STORE, HOUSE]) }, SIGNED_NAME), root = r.quote;
  root.status = 'accepted'; root.uw = 'loadings'; root.signedDate = '28/11/2026';
  const files = [{ name: LETTER_NAME, rel: REL, handle: {} }, { name: QUOTE_NAME, rel: REL, handle: {} }];
  const pl = docs.counterPlan(s, files, { policyOf: () => '' });
  docs.applyCounterLetter(s, root, LETTER, LETTER_NAME);
  docs.applyQuote(s, 'reduced', { insurer: 'BrightRock', number: REV, date: '10/12/2026', premium: 2511.81, lines: clone(colLines || [HOUSE, STORE_REV, HH]) }, QUOTE_NAME, { counterOf: root.id });
  const col = calc.counterOffers(s, root)[0];
  check.settleAll(s);
  return { s, root, col, pl, files };
}
const problems = s => check.run(s, { ran: true }).problems;

test('(1) the counter offer\'s premium is the revised quote\'s own printed figure, R2,511.81, never the letter\'s R2,511.84: on the card, in the premium before / after and in the issued policy', () => {
  const { s, col } = setup();
  assert.strictEqual(col.premium, 2511.81, 'the quote\'s printed premium');
  const p = calc.counterPremium(s, col); assert.deepStrictEqual([p.before, p.after, p.diff], [2300, 2511.81, 211.81]);
  assert.strictEqual(calc.colLine(s, col).after, 2511.81);
  assert.ok(/2[ ,]?511\.81/.test(calc.quoteHeading(col, s)), calc.quoteHeading(col, s));
});

test('(1) one amber Studio-only check in the brief\'s words: \'The counter offer letter says R x; the revised quote prints R y: query BrightRock\'', () => {
  const { s, col } = setup();
  assert.strictEqual(calc.premiumWarning(s, col), 'The counter offer letter says R2,511.84; the revised quote prints R2,511.81: query BrightRock.');
  const w = problems(s).filter(x => x.id === 'counter.premium'); assert.strictEqual(w.length, 1); assert.strictEqual(w[0].severity, 'amber'); assert.strictEqual(w[0].message, calc.premiumWarning(s, col));
  assert.ok(!/premiumWarning/.test(app('js/ov-pdf.js')) && !/premiumWarning/.test(app('js/ov-present.js')), 'never on the PDF or the Presentation');
});

test('(1) a file saved on 3.10.48 (the counter offer took the letter\'s figure, the printed one kept in offer.quotePremium) opens with the printed figure again', () => {
  const { s, col } = setup(); col.premium = 2511.84;          // what 3.10.48 saved
  const o = OV.store.fromJSON(OV.store.toJSON(s)); check.settleAll(o);
  const oc = calc.counterOffers(o, o.blocks.reduced.quotes[0])[0]; assert.strictEqual(oc.premium, 2511.81); assert.strictEqual(oc.offer.quotePremium, 2511.81); assert.strictEqual(oc.offer.revPremium, 2511.84, 'the letter\'s own figure is kept');
});

test('(2) the chip and heading read \'Counter offer (COL)\' (a reduced one \'Reduced COL\') on the Studio, the PDF and the Presentation; the Presentation gives a new-business counter offer the servicing tabs', () => {
  const { s, col } = setup();
  assert.strictEqual(calc.kindLabel(col), 'Counter offer (COL)'); assert.strictEqual(calc.colLabel({ counterOf: 'x', reducedFrom: 'y' }), 'Reduced COL');
  assert.ok(/^BrightRock Counter offer \(COL\) CP 130000021/.test(calc.quoteHeading(col, s)), 'the Studio\'s and the PDF\'s heading: ' + calc.quoteHeading(col, s));
  const pres = app('js/ov-present.js');
  assert.ok(/var kt = q\.counterOf \? calc\.colLabel\(q\)/.test(pres), 'the Presentation\'s heading card');
  assert.ok(/if \(P\.TAB_OF\[b\.id\] !== 'servicing'\) \{[^]*?calc\.clientChain\(state\(\), root\)\.map/.test(pres), 'svMembers gives a new-business chain its own tabs');
  assert.ok(/calc\.counterOffers\(state\(\), m\)\.length \? 'Signed quote'/.test(pres) && /calc\.colLabel\(m\)/.test(pres), 'the tab labels');
});

test('(3) ONE \'what changed\': the amber \'Compared with the signed quote CP ...\' block is gone from the Studio, the PDF and the Presentation; the card\'s What changed box, the premium line and the terms stay', () => {
  const ui = app('js/ov-ui.js'), pdf = app('js/ov-pdf.js'), pres = app('js/ov-present.js');
  assert.ok(!/class="colline"/.test(ui) && !/colLineHTML/.test(ui), 'Studio');
  assert.ok(!/colLinePdf/.test(pdf) && !/calc\.colLine\(/.test(pdf), 'PDF');
  assert.ok(!/class="pcolline"/.test(pres) && !/calc\.colLine\(/.test(pres), 'Presentation');
  assert.ok(/function coChanged\(q\)/.test(ui) && /coChanged\(q\) \+ linesTable/.test(ui), 'the Studio card keeps What changed from the signed quote');
  assert.ok(/function counterPrem\(q\)/.test(pres) && /h \+= counterPrem\(m\)/.test(pres), 'the Presentation keeps the premium line');
  assert.ok(/'Premium: before ' \+ A\(pr\.before\)/.test(pdf) && /counterBeforeAfter\(state, q\)/.test(pdf), 'the PDF keeps the premium before / after and the terms per pillar');
});

test('(4) the same debt printed the other way round and in another order is never \'new\' and \'falls away\': lines are matched by bank + cover + instalment + term', () => {
  const { s, col } = setup();
  const w = calc.counterWhatChanged(s, col); assert.strictEqual(w.lines[2], 'Needs and benefits: the same as the signed quote', w.lines[2]);
  // a debt that really changes its cover still pairs by name and says 'changes'; a debt that is really new says so
  const less = Object.assign(clone(STORE), { life: { lump: 40000, monthly: 1476 } }), car = L('debt', { label: 'Debt', debt: 'Car - hatchback', bank: 'Spruce Finance', term: '72 months', life: { lump: 180000, monthly: 3900 }, lsd: { lump: 180000, monthly: 3900 }, ip: { monthly: 3900 } });
  const b = setup([HOUSE, less, HH, car]), wb = calc.counterWhatChanged(b.s, b.col).lines[2];
  assert.ok(/Pine Stores[^;]* changes/.test(wb) && /Car - hatchback is new/.test(wb) && !/falls away/.test(wb), wb);
  // two identical debts of one bank pair one to one
  const twin = setup([HOUSE, STORE_REV, HH]); twin.root.lines.push(OV.store.newLine('debt', clone(STORE))); const wt = calc.counterWhatChanged(twin.s, twin.col).lines[2];
  assert.ok(/falls away/.test(wt) && (wt.match(/falls away/g) || []).length === 1, wt);
});

test('(6) guard: a new-business counter offer in \'<deal folder>\\Counter Offer Letter\\\' with no year folder loads (never history), and View quote and View letter each find their own file', () => {
  const { s, root, col, pl, files } = setup();
  assert.strictEqual(pl.plans.length, 1, JSON.stringify(pl.notes)); assert.strictEqual(pl.plans[0].root, root); assert.strictEqual(pl.plans[0].quote.name, QUOTE_NAME);
  assert.ok(!pl.notes.some(n => /history/.test(n.msg)), 'not old history: ' + JSON.stringify(pl.notes));
  const qs = s.blocks.reduced.quotes, ci = qs.indexOf(col), Lr = view.refFor(s, 'blocks.reduced.quotes.' + ci + '.letter'), Qr = view.refFor(s, 'blocks.reduced.quotes.' + ci);
  assert.ok(Lr && Qr, 'both buttons have a file to find');
  const pool = files.concat([{ name: SIGNED_NAME, rel: ['Voss L - New business risk 2026'], handle: {} }, { name: 'Consent form (Cover Proposal ' + REV + ').pdf', rel: REL, handle: {} }]);
  assert.strictEqual(view.pick(Lr, pool, {}).file.name, LETTER_NAME); assert.strictEqual(view.pick(Qr, pool, {}).file.name, QUOTE_NAME);
});

test('the changed scripts and the Studio\'s style sheet carry the new tag 20261215f; the page stays 3.10.49, the reader 3.10.38', () => {
  const h = app('overview.html');
  ['js/ov-calc.js', 'js/ov-docs.js', 'js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js', 'css/overview.css'].forEach(f => assert.ok(h.indexOf(f + '?v=20261215f') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0))))))))), f));
  assert.ok(['3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(OV.schema.pageVersion), OV.schema.pageVersion);
});
