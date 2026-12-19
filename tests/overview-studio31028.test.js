'use strict';
/* Client Overview Studio 3.10.28 (WR Skills Fixes 1's full-Load audit of 3.10.27; freeze fix, four WRONG-data faults). The real Load is driven in tests/browser/t-overview-studio31028.js; these pin the parts it calls.
   Invented client (Lena Voss, tests/fixtures/lena-voss.js), numbers and names. Every test but the guard fails on the released 3.10.27 (OV_APP = a copy of its app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, docs } = OV;
const F = require(APP + '/js/folders.js');
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const POLDIR = 'BR Personal Covers - ' + LV.POLICY, REL = [POLDIR, 'Counter Offer Letter'];
const policyOf = rel => F.parsePolicyFolder(rel[0]).number;
function client() { const s = LV.build(OV); const sv = calc.allQuotes(s).filter(q => q.number === LV.CP.shortfall)[0]; sv.status = 'accepted'; return { s, sv }; }

test('(2) an old letter in a Counter Offer Letter folder with no year folder, naming CPs no quote has, is history: never tied to this review\'s servicing quote', () => {
  const { s } = client();
  const pl = docs.counterPlan(s, [{ name: 'Lena Voss cover terms (Cover Proposal 121700001 121900002).pdf', rel: REL }, { name: 'Lena Voss Revised Cover Proposal 121900002.pdf', rel: REL },
    { name: 'Consent to release confidential information (Cover Proposal 121900002).pdf', rel: REL }], { policyOf });
  assert.strictEqual(pl.plans.length, 0, 'nothing is planned');
  assert.ok(pl.notes.some(n => /121700001/.test(n.msg) && /earlier review \(history\)/.test(n.msg) && !n.warn), pl.notes.map(n => n.msg).join(' | '));
});
test('(2) a signed copy (or a consent form) never makes a counter offer by itself', () => {
  const { s } = client();
  const pl = docs.counterPlan(s, [{ name: 'Lena Voss cover terms (Cover Proposal ' + LV.CP.shortfall + ') - signed.pdf', rel: REL.concat(['2026']) }, { name: 'Consent to release confidential information (Cover Proposal ' + LV.CP.shortfall + ').pdf', rel: REL.concat(['2026']) }], { policyOf });
  assert.strictEqual(pl.plans.length, 0, JSON.stringify(pl.plans.map(p => p.letter.name)));
});
test('(2) guard, rule 39: a letter of THIS review (its 2026 year folder) naming a re-issued CP still goes to the servicing quote on its policy; one naming a quote\'s own CP goes to that quote', () => {
  const { s, sv } = client();
  const pl = docs.counterPlan(s, [{ name: 'BR COL - 130000005 130000006 - (L Voss).pdf', rel: REL.concat(['2026']) }], { policyOf });
  assert.strictEqual(pl.plans.length, 1); assert.strictEqual(pl.plans[0].root, sv); assert.ok(pl.plans[0].tie);
  const pl2 = docs.counterPlan(s, [{ name: 'BR COL - ' + LV.CP.shortfall + ' 130000006 - (L Voss).pdf', rel: REL }], { policyOf });
  assert.strictEqual(pl2.plans.length, 1); assert.strictEqual(pl2.plans[0].root, sv); assert.strictEqual(pl2.plans[0].tie, null);
});
test('(4) the names in a policy folder\'s Quotes (Accepted) folder survive the merge of the client\'s lists (they were dropped, so a signed copy was never seen on a Load)', () => {
  const acc = { name: 'BR_Serv_Quote_-_' + LV.CP.shortfall + '_-_R2_900.00_-_20.11.26_-_(L_Voss) - signed.pdf', rel: [POLDIR, 'Quotes (Accepted)', '2026 - Servicing'] };
  const out = F.mergeClientLists([{ files: [], groups: [], accepted: [acc] }, { files: [], groups: [], accepted: [acc] }]);
  assert.deepStrictEqual((out.accepted || []).map(x => x.name), [acc.name], 'once');
  const { s, sv } = client();
  docs.signedCopies(s, out.accepted);
  assert.strictEqual(sv.signedFile, acc.name, 'matched by its CP number, underscores in the name');
});
/* a folder as the browser gives it: entries() of [name, handle] */
function dirH(name, kids) { return { kind: 'directory', name, async *entries() { for (const [n, v] of Object.entries(kids)) yield [n, typeof v === 'string' ? { kind: 'file', name: n } : dirH(n, v)]; } }; }
test('(3) a "CL Will - PN<number>" folder\'s Welcome Letter is the plan\'s schedule in the policy walk (it was dropped as "a letter"); a change form never is', async () => {
  const top = dirH('Voss, Lena', { 'CL Will - PN1000001': { 'CL Welcome Letter - PN1000001 - 01.03.19 - (L Voss).pdf': 'x', 'CL Change Form - PN1000001.pdf': 'x', 'CL Welcome Letter - PN1000001 - 01.03.19 - (L Voss).msg': 'x' } });
  const scan = await F.policyScan({ handle: top, parts: ['Voss, Lena'] }, { ms: 5000 });
  const g = scan.groups.filter(x => /^CL Will/.test(x.name))[0];
  assert.ok(g, 'the CL folder is a live policy folder');
  assert.deepStrictEqual(g.files.map(f => f.name), ['CL Welcome Letter - PN1000001 - 01.03.19 - (L Voss).pdf']);
  assert.strictEqual(F.newestOf(g.files).file.name, 'CL Welcome Letter - PN1000001 - 01.03.19 - (L Voss).pdf');
});
test('(1) the stale-guide pass reads a File as it is, a listing entry by its handle (source); the version is 3.10.28 with new script tags', () => {
  assert.match(app('js/ov-ui.js'), /hit\.handle && hit\.handle\.getFile \? hit\.handle\.getFile\(\) : Promise\.resolve\(hit\)/);
  assert.ok(['3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(OV.schema.pageVersion), OV.schema.pageVersion);
  ['ov-docs', 'ov-ui', 'ov-schema', 'folders'].forEach(f => assert.ok(new RegExp('/' + f + '\\.js\\?v=2026121(?:2f|2g|3a|3b|3c|3d|3e|3f|3g|3h|3i|4a|4b|4c|4d|4e|4f|4g|4h|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc])').test(app('overview.html')), f + ' has the new tag'));
});
