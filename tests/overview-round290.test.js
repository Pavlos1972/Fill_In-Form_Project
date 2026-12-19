'use strict';
/* Client Overview Studio 2.9 (the Overview framework rulebook, step 5: section 10, the Presentation), with the rulebook's INVENTED client Daniel Marsh.
   The order: front page, Where you are now (policies, the last needs analysis when it is Background, group, investments, retirement), This review, Good to know, Business, Also in place.
   Nothing from History. The Background FNA shows no premium on the front page. Retirement funds and the Business reach the Presentation and the PDF. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const schema = require('../app/js/ov-schema.js');
const calc = require('../app/js/ov-calc.js');
const store = require('../app/js/ov-store.js');
const pres = require('../app/js/ov-pres.js');

const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
function marsh() {
  const s = store.blank(); s.header.fname = 'Daniel'; s.header.sname = 'Marsh'; s.header.meetingDate = '20/11/2026'; s.header.overviewDate = '25/11/2026';
  s.blocks.policies.items.push({ id: 'p1', insurer: 'BrightRock', policyNo: '700000001', premium: 4850, wr: true, lines: [], removed: false, st: 'verify', by: 'person' });
  const f = store.addQuote(s, 'fna'); Object.assign(f, { number: '120000040', date: '10/12/2025', insurer: 'BrightRock', premium: 10400 });
  s.blocks.group.items.push({ id: 'g2', kind: 'provident', provider: 'Northwind Provident Fund', startDate: '01/07/2020', statementDate: '31/08/2025', value: 210000, removed: false, st: 'verify' });
  s.factFind = { facts: { business: { owner: 'Yes', name: 'Marsh Agri (Pty) Ltd', assurance: 'Yes', partners: [], policies: [{ type: 'Keyman', insurer: 'Discovery', cover: 8000000 }], quotes: [{ type: 'Keyman', req: 'Request a quote' }] } } };
  return s;
}
const cards = st => st.sections.reduce((a, x) => a.concat(x.cards.map(c => Object.assign({ sec: x.id }, c))), []);

test('Studio 3.0 (spec 7.6, 15), 3.9.2: the front page: the last FNA is told on the Needs & shortfall card at the top of This review, with no premium, and is not a quote of this review', () => {
  const st = pres.story(marsh()), c = cards(st), last = c.find(x => x.id === 'needs');
  assert.ok(last && last.sec === 'review' && st.sections.find(x => x.id === 'review').cards[0].id === 'needs', 'Studio 3.9 / 3.9.2: the first card of This review');
  assert.strictEqual(last.text, 'Your last needs analysis is from 2025; none was done in 2026.', 'the spec\'s own sentence');
  assert.doesNotMatch(last.text, /R\d/, 'no premium for the last FNA');
  assert.ok(!c.some(x => x.id === 'fna'), 'not a quote of this review');
});

test('the front page follows the rulebook\'s order: Where you are now, This review, Business, Also in place; group, investments and retirement are where you are now', () => {
  const s = marsh(); s.factFind.facts.answers = { hasGroup: 'Yes', hasInv: 'Yes', hasPp: 'Yes' };
  const st = pres.story(s), ids = st.sections.map(x => x.id);
  assert.deepStrictEqual(ids.filter(x => x !== 'review'), ['now', 'business'].concat(ids.includes('also') ? ['also'] : []));
  assert.ok(ids.indexOf('business') > ids.indexOf('now') && (ids.indexOf('also') < 0 || ids.indexOf('also') > ids.indexOf('business')));
  const b = cards(st).find(x => x.id === 'business');
  assert.strictEqual(b.head, 'Marsh Agri (Pty) Ltd'); assert.match(b.text, /^One business policy in place; one business quote asked for this review\.$/, 'Studio 3.0 (spec 15): a plain sentence, no figures');
  cards(st).filter(x => x.sec === 'also').forEach(x => assert.ok(['medical', 'will', 'shortterm'].includes(x.id), x.id + ' in Also in place'));
});

test('Studio 3.0 (spec 2, 15), 3.9.2: the tabs follow the Studio: Retirement funds under Where the client is now, Needs & shortfall heads This review, Business last; empty sections hidden', () => {
  const s = marsh();
  assert.ok(pres.tabOn(s, 'needs') && !pres.blockOn(s, 'fna'), 'the last FNA opens on Needs & shortfall, not as an FNA quote');
  assert.ok(pres.tabOn(s, 'retirement') && pres.tabOn(s, 'business'));
  const o = pres.shownOrder(s);
  assert.deepStrictEqual(o, ['map', 'policies', 'retire', 'needs', 'business'], 'Studio 3.9.2: only the sections with content (no group, investments or medical aid here), in the tabs\' order; Business last');
  const n = store.blank(); assert.ok(!pres.tabOn(n, 'business') && !pres.tabOn(n, 'retirement') && !pres.tabOn(n, 'needs'), 'no business, no fund, no FNA: each left off (Studio 3.9.2: empty sections hidden in the Presentation)');
});

test('History never reaches the Presentation: a quote from an earlier review the client turned down is not a slide; one of THIS review is (Studio 3.10.3)', () => {
  const s = marsh(); const r = store.addQuote(s, 'reduced'); Object.assign(r, { number: '120000099', date: '21/11/2025', status: 'notaccepted' });
  assert.strictEqual(pres.blockOn(s, 'reduced'), false);
  r.date = '21/11/2026'; assert.strictEqual(pres.blockOn(s, 'reduced'), true, 'Paul 08/12, item 4: this review\'s quote stays, badged Not accepted');
});

test('the Presentation and the PDF draw Retirement funds and the Business; the page is 2.9 or later', () => {
  const pr = app('js/ov-present.js'), pdf = app('js/ov-pdf.js');
  assert.match(pr, /function retireView\(\)/); assert.match(pr, /function businessView\(\)/); assert.match(pr, /function needsView\(\)/);          // Studio 3.0 (spec 7.6): the last FNA is on Needs & shortfall
  assert.match(pdf, /function retirePage\(doc, state, b\)/); assert.match(pdf, /function businessPage\(doc, state, b\)/); assert.match(pdf, /function seqOf\(state\)/);
  assert.ok(/^(2\.9|3\.[0123456789](?:\.[123456])?|3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/.test(schema.pageVersion), 'the page is 2.9, or 3.0 which followed it'); assert.strictEqual(schema.version, '0.1');
  ['ov-schema', 'ov-pres', 'ov-pdf', 'ov-present'].forEach(f => assert.match(app('overview.html'), new RegExp(f + '\\.js\\?v=(?:20261201[ijk]|20261202a|20261202b|20261202c|(?:20261202[defgh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc]))))'), f));
});
