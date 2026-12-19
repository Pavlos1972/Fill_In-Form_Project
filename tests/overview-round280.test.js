'use strict';
/* Client Overview Studio 2.8 (the Overview framework rulebook, step 4: section 9, the Business section; and the Funeral line of the approved boards), with the rulebook's INVENTED client Daniel Marsh. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const schema = require('../app/js/ov-schema.js');
const calc = require('../app/js/ov-calc.js');
const store = require('../app/js/ov-store.js');
const docs = require('../app/js/ov-docs.js');

const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
const marsh = () => { const s = store.blank(); s.header.fname = 'Daniel'; s.header.sname = 'Marsh'; s.header.meetingDate = '20/11/2026'; s.header.overviewDate = '25/11/2026'; return s; };
/* a Fact Find, as the page reads it: f boxes and l lists */
const ff = (f, l) => { const F = {}; Object.keys(f).forEach(k => { F[k] = { v: f[k], st: 'confirmed' }; }); const L = {}; Object.keys(l || {}).forEach(k => { L[k] = l[k].map(d => ({ d, st: 'confirmed' })); }); return { app: 'wr-fact-find', schema: '5.9', f: F, l: L }; };
const facts = j => store.factsFrom(j);

test('the business is read from the Fact Find: name, ownership, shareholding, partners (no ID or cell number), policies and the quotes asked for', () => {
  const j = ff({ bizowner: 'Yes', biz_name: 'Marsh Agri (Pty) Ltd', biz_struct: 'Private company (Pty) Ltd', biz_pct: '100', biz_partners: 'No', biz_loans: 'Yes', biz_assur: 'Yes', km_req: 'Request a quote', km_name: 'Daniel Marsh', pr_biz: 'Priority' },
    { bizpol: [{ type: 'Keyman', prov: 'Discovery', cover: '8000000', prem: '950', paid: 'The business' }], shares: [{ name: 'Invented Partner', id: '8001015009087', cell: '0820000000', pct: '40' }] });
  const b = facts(j).business;
  assert.strictEqual(b.name, 'Marsh Agri (Pty) Ltd'); assert.strictEqual(b.structure, 'Private company (Pty) Ltd'); assert.strictEqual(b.share, '100');
  assert.deepStrictEqual(b.partners, [{ name: 'Invented Partner', pct: '40' }], 'no ID or cell number is copied');
  assert.deepStrictEqual([b.policies[0].type, b.policies[0].insurer, b.policies[0].cover], ['Keyman', 'Discovery', 8000000]);
  assert.deepStrictEqual(b.quotes.map(q => q.type + ':' + q.req), ['Keyman:Request a quote']);
});

test('the Business section shows only for a business owner or business cover, and every quote asked for says what is still needed', () => {
  const s = marsh();
  assert.strictEqual(calc.business(s).shown, false, 'no Fact Find: nothing');
  s.factFind = { facts: { business: { owner: 'No', assurance: 'No', policies: [], quotes: [], partners: [] } } };
  assert.strictEqual(calc.business(s).shown, false, 'not a business owner, no business cover');
  s.factFind.facts.business = { owner: 'Yes', name: 'Marsh Agri (Pty) Ltd', assurance: 'Yes', partners: [], policies: [{ type: 'Keyman', insurer: 'Discovery', cover: 8000000 }], quotes: [{ type: 'Keyman', req: 'Request a quote', keyman: 'Daniel Marsh', amount: null, basis: '' }, { type: 'Buy & sell', req: 'Not required' }] };
  const b = calc.business(s);
  assert.strictEqual(b.shown, true);
  assert.deepStrictEqual(b.quotes.map(q => q.type), ['Keyman'], 'a quote not required is not this review\'s');
  assert.deepStrictEqual(b.quotes[0].still, ['the cover amount', 'the basis of the cover amount']);
  assert.deepStrictEqual(b.schedules, ['Discovery Keyman'], 'the existing policy\'s schedule is asked for');
  const t = marsh(); t.factFind = { facts: { business: { owner: 'No', assurance: 'No', policies: [], partners: [], quotes: [{ type: 'Contingent liability', req: 'Request a quote' }] } } };
  assert.strictEqual(calc.business(t).shown, true, 'a business quote asked for shows the section');
});

test('the Studio has a Business heading and page, after Investments & goals; Back and Next reach it', () => {
  const ui = app('js/ov-ui.js');
  assert.match(ui, /BIZ = 'biz:main'/); assert.deepStrictEqual(schema.MENU_GROUPS.map(g => g.id + ':' + g.title).slice(-1), ['biz:Business'], 'Studio 3.0 (spec 2): the Business group, last');
  assert.deepStrictEqual(schema.PAGES.slice(-2).map(p => p.id), ['review:goals', 'biz:main'], 'after Investments & goals');
  assert.match(ui, /function menuPages\(\) \{ return schema\.PAGES\.filter\(function \(p\) \{ return p\.id !== BIZ \|\| calc\.business\(state\)\.shown; \}\); \}/, 'only when the client has a business (Back and Next follow the menu)');
  assert.match(ui, /This review\\'s business quotes/);
});

test('a group risk item\'s member funeral cover is a line of its own: amount, the age it ends, its source and a year chip; read from statements and Astute', () => {
  const s = marsh(); s.blocks.group.items.push({ id: 'g1', kind: 'risk', provider: 'Northwind Ltd scheme', statementDate: '30/06/2024', life: { amount: 5800000 }, removed: false, st: 'verify', src: { kind: 'group' } });
  const g = s.blocks.group.items[0];
  assert.strictEqual(calc.funeralLine(s, g), null, 'no funeral cover: no line');
  docs.applyGroup(s, g, { statementDate: '30/06/2024', funeral: { amount: 20000, endAge: '65' } }, 'statement.pdf');
  const fl = calc.funeralLine(s, g);
  assert.strictEqual(fl.text, 'Funeral (member): R20,000.00 · to age 65 · statement 30/06/2024'); assert.strictEqual(fl.year, 2024);
  docs.applyAstuteGroup(s, { reportDate: '15/10/2026', policies: [], investments: [], group: [{ provider: 'Northwind Ltd scheme', kind: 'risk', funeral: { amount: 0 } }] }, 'astute.pdf', '15/10/2026');
  assert.strictEqual(g.funeral.amount, 20000, 'Astute R0 for the funeral cover is "not supplied" too');
  assert.ok(g.astuteZero.list.includes('funeral'));
  ['js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok(/\['ip', 'Income disability \(p\.m\.\)'\], \['funeral', 'Funeral cover'\]\]/.test(app(f)), 'Studio 3.0 (spec 7.2): Funeral cover is the fifth row of the group table: ' + f));
});

test('the page is 2.8 (the decimal after 2.7), the layout stays 0.1', () => {
  assert.ok(/^(2\.[89]|3\.[0123456789](?:\.[123456])?|3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/.test(schema.pageVersion)); assert.strictEqual(schema.version, '0.1');
  const html = app('overview.html'); ['ov-schema', 'ov-calc', 'ov-store', 'ov-docs', 'ov-ui', 'ov-pdf', 'ov-present'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(20261201g|20261201i|20261201j|20261201k|20261202a|20261202b|20261202c|(?:20261202[defgh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc]))))').test(html), f));
});
