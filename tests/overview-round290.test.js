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

test('the front page: the Background FNA is "Your last needs analysis" under Where you are now, with no premium, and not a quote of this review', () => {
  const st = pres.story(marsh()), c = cards(st), last = c.find(x => x.id === 'lastfna');
  assert.ok(last && last.sec === 'now', 'under Where you are now');
  assert.strictEqual(last.text, 'No 2026 FNA on file - the latest FNA is from 2025 (10/12/2025).');
  assert.doesNotMatch(last.text, /R\d/, 'no premium for a Background FNA');
  assert.ok(!c.some(x => x.id === 'fna'), 'not a quote of this review');
});

test('the front page follows the rulebook\'s order: Where you are now, This review, Business, Also in place; group, investments and retirement are where you are now', () => {
  const s = marsh(); s.factFind.facts.answers = { hasGroup: 'Yes', hasInv: 'Yes', hasPp: 'Yes' };
  const st = pres.story(s), ids = st.sections.map(x => x.id);
  assert.deepStrictEqual(ids.filter(x => x !== 'review'), ['now', 'business'].concat(ids.includes('also') ? ['also'] : []));
  assert.ok(ids.indexOf('business') > ids.indexOf('now') && (ids.indexOf('also') < 0 || ids.indexOf('also') > ids.indexOf('business')));
  const b = cards(st).find(x => x.id === 'business');
  assert.strictEqual(b.head, 'Marsh Agri (Pty) Ltd'); assert.match(b.text, /One business policy in place; this review looks at keyman cover\./);
  cards(st).filter(x => x.sec === 'also').forEach(x => assert.ok(['medical', 'will', 'shortterm'].includes(x.id), x.id + ' in Also in place'));
});

test('the tabs: Your last needs analysis and Retirement funds under Where you are now; Business and then Medical aid, will & short-term last', () => {
  const s = marsh();
  assert.ok(pres.tabOn(s, 'lastfna') && !pres.blockOn(s, 'fna'), 'the Background FNA opens as Your last needs analysis, not as an FNA quote');
  assert.ok(pres.tabOn(s, 'retirement') && pres.tabOn(s, 'business'));
  const o = pres.shownOrder(s);
  assert.deepStrictEqual(o.slice(0, 7), ['map', 'policies', 'lastfna', 'group', 'investments', 'retire', 'shortfall']);
  assert.deepStrictEqual(o.slice(-2), ['business', 'other'], 'Business, then Also in place, last');
  const n = store.blank(); assert.ok(!pres.tabOn(n, 'lastfna') && !pres.tabOn(n, 'retirement') && !pres.tabOn(n, 'business'), 'nothing to show: greyed');
});

test('History never reaches the Presentation: a quote the client turned down is not a slide', () => {
  const s = marsh(); const r = store.addQuote(s, 'reduced'); Object.assign(r, { number: '120000099', date: '21/11/2026', status: 'notaccepted' });
  assert.strictEqual(pres.blockOn(s, 'reduced'), false);
});

test('the Presentation and the PDF draw Retirement funds and the Business; the page is 2.9', () => {
  const pr = app('js/ov-present.js'), pdf = app('js/ov-pdf.js');
  assert.match(pr, /function retireView\(\)/); assert.match(pr, /function businessView\(\)/); assert.match(pr, /function lastFnaView\(\)/);
  assert.match(pdf, /function retirePage\(doc, state, b\)/); assert.match(pdf, /function businessPage\(doc, state, b\)/); assert.match(pdf, /function seqOf\(state\)/);
  assert.strictEqual(schema.pageVersion, '2.9'); assert.strictEqual(schema.version, '0.1');
  ['ov-schema', 'ov-pres', 'ov-pdf', 'ov-present'].forEach(f => assert.match(app('overview.html'), new RegExp(f + '\\.js\\?v=20261201i'), f));
});
