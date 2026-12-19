'use strict';
/* Client Overview Studio 3.10.29 (Paul's GO 12/12 22:44, relayed by the Fix Skills chat): (1) the 3.10.21 rule "the quote a live counter offer replaces is never shown to the client" is WITHDRAWN: the signed quote in full first, the
   counter offer (COL) in full below it; (2) under the COL a highlighted line against the signed quote (premium before -> after, rand and %, each added loading / exclusion by pillar); (3) a Reduced COL quote ('BR Reduced COL Quote -
   <CP> - ...') is the third member of the chain (counterOf = the signed quote, reducedFrom = the COL: contract revision iii), a third card with the cover difference table directly below it, one acceptance for the whole chain.
   The Studio, the PDF and the Presentation are driven in tests/browser/t-overview-studio31029.js. Invented client (Lena Voss, tests/fixtures/lena-voss.js), numbers and figures. Every test fails on the released 3.10.28 (OV_APP). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { schema, calc, store, docs, check } = OV;
const F = require(APP + '/js/folders.js');
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const REL = ['BR Personal Covers - ' + LV.POLICY, 'Counter Offer Letter', '2026'];
const policyOf = rel => F.parsePolicyFolder(rel[0]).number;
const LETTER_NAME = 'BR COL - ' + LV.CP.shortfall + ' 130000006 - (L Voss).pdf';
const QUOTE_NAME = 'BR COL Quote - 130000006 - R5600.00 - 05.12.26 - (L Voss).pdf';
const RED_NAME = 'BR Reduced COL Quote - 130000008 - R4800.00 - 08.12.26 - (L Voss).pdf';
/* the counter offer letter: a 12% loading on the income protector, nothing else */
const LETTER = { originalNumber: LV.CP.shortfall, revisedNumber: '130000006', origPremium: 5000, revPremium: 5600, expires: '31/12/2026', cells: [{ need: 'needs', column: 'recover', loading: 12, exclusions: [] }], exclusions: [] };
/* the Reduced COL: household life cover and income protector reduced to bring the premium down */
function reducedLines() { const l = LV.quoteLines(); l[0].life = { lump: 700000, monthly: 5000 }; l[0].ip = { monthly: 24000 }; return l; }
function setup(withReduced) {
  const s = LV.build(OV), q = calc.allQuotes(s).filter(x => x.number === LV.CP.shortfall)[0];
  q.premium = 5000; q.status = 'accepted'; q.uw = 'loadings'; q.signedDate = '20/11/2026';
  const files = [{ name: LETTER_NAME, rel: REL }, { name: QUOTE_NAME, rel: REL }].concat(withReduced ? [{ name: RED_NAME, rel: REL }] : []);
  const pl = docs.counterPlan(s, files, { policyOf });
  const root = pl.plans[0].root;
  docs.applyCounterLetter(s, root, LETTER, LETTER_NAME);
  docs.applyQuote(s, 'svShortfall', { insurer: 'BrightRock', number: '130000006', date: '05/12/2026', premium: 5600, lines: LV.quoteLines() }, QUOTE_NAME, { counterOf: root.id });
  const col = calc.counterOffers(s, root)[0];
  let red = null;
  if (withReduced) { docs.applyQuote(s, 'svShortfall', { insurer: 'BrightRock', number: '130000008', date: '08/12/2026', premium: 4800, lines: reducedLines() }, RED_NAME, { counterOf: root.id, reducedFrom: col.id }); red = calc.allQuotes(s).filter(x => x.number === '130000008')[0]; }
  check.settleAll(s);
  return { s, pl, root, col, red };
}

test('the page is 3.10.29 (compared as decimals); the changed scripts and styles carry the new tag; the reader stays 3.10.24', () => {
  assert.ok(['3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion), schema.pageVersion); assert.ok(['3.10.24', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER), docs.READER);
  ['ov-schema', 'ov-calc', 'ov-check', 'ov-docs', 'ov-ui', 'ov-pdf', 'ov-present', 'ov-pres', 'ov-store'].forEach(f => assert.ok(new RegExp('/' + f + '\\.js\\?v=(?:20261212g|20261213a|20261213b|20261213c|20261213d|20261213e|20261213f|20261213g|20261213h|20261213i|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216a|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)').test(app('overview.html')), f + ' has the new tag'));
  ['overview', 'present'].forEach(f => assert.ok(new RegExp('css/' + f + '\\.css\\?v=(?:20261212g|20261215d|20261215f|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)').test(app('overview.html')), f + '.css has the new tag'));
});

test('(1) WITHDRAWN rule: the signed quote is shown to the client, first, with the counter offer below it (one chain per quote)', () => {
  const { s, root, col } = setup(false);
  assert.strictEqual(calc.replacedBy(s, root), col, 'the counter offer is still the live quote (totals)');
  assert.deepStrictEqual(calc.clientQuotes(s, 'svShortfall').map(x => x.number), [LV.CP.shortfall], 'the signed quote is a client quote again');
  assert.deepStrictEqual(calc.clientChain(s, root).map(x => x.number), [LV.CP.shortfall, '130000006'], 'signed first, the COL below it');
  assert.deepStrictEqual(calc.clientChain(s, col).map(x => x.number), [LV.CP.shortfall, '130000006'], 'from either end');
  const pdf = app('js/ov-pdf.js'), pres = app('js/ov-present.js');
  assert.ok(/function chainOf\(state, q\) \{ return calc\.clientChain\(state, q\); \}/.test(pdf), 'the PDF prints the whole chain');
  assert.ok(/calc\.clientChain\(state\(\), root\)/.test(pres) && /chain\.map\(function \(m, j\)/.test(pres) && /svTabBar\(b, root, svOpen\(b, root\)\)/.test(pres), 'the Presentation draws the whole chain, one tab per quote on the Servicing quotes screen (3.10.40)');
});

test('(2) under the COL: the highlighted line against the SIGNED quote: premium before -> after, rand and %, the added loading by pillar', () => {
  const { s, col, root } = setup(false);
  const L = calc.colLine(s, col);
  assert.strictEqual(L.text, 'Compared with the signed quote CP ' + LV.CP.shortfall + ': premium R5,000.00 → R5,600.00, +R600.00, +12.0%. Added: Income protector: a 12% loading.');
  assert.deepStrictEqual([L.before, L.after, L.diff, Math.round(L.pct * 10) / 10], [5000, 5600, 600, 12]);
  assert.strictEqual(calc.colLine(s, root), null, 'never under the signed quote itself');
  const ui = app('js/ov-ui.js');
  /* Studio 3.10.49 item 3 (WR Skills Fixes 1, Paul's yes 15/12 16:44): the line said again what the card's What changed box, the premium line and the terms say: it is no longer drawn (calc.colLine keeps the figures) */
  assert.ok(!/class="colline"/.test(ui) && !/class="pcolline"/.test(app('js/ov-present.js')) && !/function colLinePdf\(/.test(app('js/ov-pdf.js')), 'no longer drawn on the Studio, the Presentation or the PDF (3.10.49 item 3)');
});

test('(3) the Reduced COL file name is its own role; the Load plan takes it with the letter of its folder; one with no letter beside it is a note, never loaded', () => {
  assert.deepStrictEqual(docs.counterRole(RED_NAME), { role: 'reduced', numbers: ['130000008'] });
  assert.strictEqual(docs.counterRole(QUOTE_NAME).role, 'quote', 'the COL quote stays a quote');
  assert.strictEqual(docs.counterRole('BR Reduced COL Quote - 130000008 - R4800.00 - 08.12.26 - (L Voss) - signed.pdf').role, 'signed', 'a signed copy stays a signed copy');
  const { pl } = setup(true);
  assert.strictEqual(pl.plans.length, 1); assert.deepStrictEqual(pl.plans[0].reduced.map(f => f.name), [RED_NAME]);
  assert.ok(pl.plans[0].files.some(f => f.name === RED_NAME), 'its file is opened with the letter');
  const s = LV.build(OV);
  const lone = docs.counterPlan(s, [{ name: RED_NAME, rel: ['BR Personal Covers - ' + LV.POLICY, 'Counter Offer Letter', '2026'] }], { policyOf });
  assert.strictEqual(lone.plans.length, 0); assert.ok(lone.notes.some(n => n.warn && /reduced counter offer quote with no counter offer letter/.test(n.msg)), lone.notes.map(n => n.msg).join(' | '));
});

test('(3) the Reduced COL is the third member of the chain: counterOf = the signed quote, reducedFrom = the COL (contract iii); the COL\'s terms and expiry until it prints its own', () => {
  const { s, root, col, red } = setup(true);
  assert.strictEqual(red.counterOf, root.id); assert.strictEqual(red.reducedFrom, col.id);
  assert.strictEqual(calc.reducedOf(s, red), col); assert.strictEqual(calc.reducedBy(s, col), red);
  assert.strictEqual(calc.replacedBy(s, root), red, 'the newest quote of the chain is the live one');
  assert.deepStrictEqual(calc.clientChain(s, root).map(x => x.number), [LV.CP.shortfall, '130000006', '130000008'], 'signed, COL, Reduced COL');
  assert.strictEqual(red.terms.loadings.length, 1); assert.strictEqual(red.terms.loadings[0].pct, 12); assert.strictEqual(red.offer.expires, '31/12/2026');
  assert.strictEqual(calc.colLine(s, red), null, 'the premium line belongs under the COL only');
  const saved = JSON.parse(JSON.stringify(s)); assert.strictEqual(calc.allQuotes(saved).filter(x => x.number === '130000008')[0].reducedFrom, col.id, 'the key is saved');
});

test('(3) the cover difference table: each need line by pillar, signed / COL -> Reduced COL, the reductions marked, a premium row', () => {
  const { s, red } = setup(true);
  const T = calc.reducedTable(s, red);
  assert.deepStrictEqual(T.cols, ['Signed quote CP ' + LV.CP.shortfall, 'Counter offer CP 130000006', 'Reduced counter offer CP 130000008']);
  const row = (need, p) => T.rows.filter(r => r.need === need && r.pillar === p)[0];
  assert.deepStrictEqual(row('Household needs', 'life').v, [900000, 900000, 700000]); assert.strictEqual(row('Household needs', 'life').less, true);
  assert.deepStrictEqual(row('Household needs', 'ip').v, [30000, 30000, 24000]); assert.strictEqual(row('Household needs', 'ip').less, true); assert.strictEqual(row('Household needs', 'ip').monthly, true);
  assert.strictEqual(row('Household needs', 'lsd').less, false, 'unchanged: not marked');
  assert.ok(T.rows.filter(r => r.less).length === 2, 'only the two reductions are marked: ' + JSON.stringify(T.rows.filter(r => r.less).map(r => r.need + ' ' + r.pillar)));
  assert.deepStrictEqual(T.premium, [5000, 5600, 4800]);
  assert.strictEqual(calc.reducedTable(s, calc.parentOf(s, red)), null);
});

test('(3) one acceptance for the whole chain: the COL says so and has no decision of its own; only the Reduced COL waits for the signature; no false "no loading" query on it', () => {
  const { s, col, red, root } = setup(true);
  assert.strictEqual(calc.counterBadge(s, col), 'Replaced by reduced counter offer CP 130000008');
  assert.strictEqual(calc.counterBadge(s, red), 'Reduced counter offer · Pending client decision (expires 31/12/2026)');
  const P = check.run(s, { ran: true }).problems;
  const waits = P.filter(x => x.id === 'counter.wait'); assert.strictEqual(waits.length, 1, waits.map(x => x.message).join(' | '));
  assert.ok(!P.some(x => x.id === 'counter.noload'), 'a reduced quote costs less by design');
  const ui = app('js/ov-ui.js'); assert.ok(/data-onedec=/.test(ui) && /One decision for the whole chain: on the reduced counter offer/.test(ui));
  const path = 'blocks.svShortfall.quotes.' + s.blocks.svShortfall.quotes.indexOf(red);
  store.setStatus(s, path, 'accepted');
  assert.strictEqual(root.status, 'accepted'); assert.notStrictEqual(col.status, 'notaccepted', 'the COL is never declined by the acceptance');
  assert.strictEqual(calc.counterBadge(s, red), 'Reduced counter offer accepted');
});
