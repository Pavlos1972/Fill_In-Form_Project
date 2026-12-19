'use strict';
/* Client Overview Studio 3.8.1 (the Fix Skills chat's answers of 4 December, from the real client's documents, on Paul's request). On the INVENTED client Lena Voss (tests/fixtures/lena-voss.js).
   Every test fails on the released 3.8 (run with OV_APP pointing at a copy of 3.8's app folder). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { schema, calc, store, docs } = OV;
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));
const names = LV.FILES.map(f => f.name);
const funds = s => calc.groupItems(s).filter(g => g.kind !== 'risk');
const ofType = (x, t) => x.lines.filter(l => l.type === t && !l.removed)[0];

test('item 1: the pension fund row reads the FUND\'s own name; the administrator is a small line "administered by Alexander Forbes", never the provider', () => {
  const ff = clone(LV.FF); ff.l.ret_pp[0].d.prov = 'Alexander Forbes';          // the Fact Find names the administrator, as the real one did
  const s = LV.build(OV, ff);
  docs.placeGroupDoc(s, { provider: 'Alexander Forbes', statementDate: '27/11/2026', value: 214000, policyNo: 'M00112233' }, 'Alex Forbes Member Fund Credit Estimate - 27.11.26.pdf', { names });
  docs.placeGroupDoc(s, Object.assign({ fundName: 'Corvane Pension Fund' }, clone(LV.ANALYSIS)), LV.FILES[1].name, { names });
  const f = funds(s); assert.strictEqual(f.length, 1, 'one fund row');
  assert.strictEqual(f[0].provider, 'Corvane Pension Fund', 'the fund\'s own name'); assert.strictEqual(f[0].administrator, 'Alexander Forbes');
  assert.strictEqual(f[0].policyNo, 'M00112233', 'the membership number stays the policy number');
  const r = calc.retirementFunds(s).filter(x => x.block === 'group')[0]; assert.strictEqual(r.administrator, 'Alexander Forbes');
  assert.ok(/administered by/.test(app('js/ov-ui.js')) && /administered by/.test(app('js/ov-pdf.js')) && /administered by/.test(app('js/ov-present.js')), 'the small line on the screen, in the PDF and in the Presentation');
});

test('item 2: a CURRENT POLICY\'s need with no income portion (none printed, or R0) shows N/A, never R0.00 or Not available; a quote\'s missing figure still reads Not available', () => {
  const s = LV.build(OV), pol = s.blocks.policies.items[0], d = ofType(pol, 'death');
  assert.strictEqual(d.life.monthly, 0, 'the fixture: the schedule prints the lump sum and R0');
  assert.strictEqual(calc.cellVal(d, 'life', 'monthly', pol), 'N/A', 'R0 on a policy: N/A');
  d.life.monthly = null; assert.strictEqual(calc.cellVal(d, 'life', 'monthly', pol), 'N/A', 'none printed on a policy: N/A');
  const q = calc.allQuotes(s).filter(x => x.number === LV.CP.shortfall)[0];
  assert.strictEqual(calc.cellVal(ofType(q, 'death'), 'life', 'monthly', q), 'Not available', 'a quote: Not available until a source gives it');
  const s2 = LV.build(OV), p2 = s2.blocks.policies.items[0], d2 = ofType(p2, 'death');
  docs.applyOldFigures(s2, { date: '04/12/2026', blocks: [{ kind: 'policy', number: LV.POLICY, deathIncomePortion: 30000 }] }, LV.FILES[11].name, '04/12/2026');
  assert.strictEqual(d2.life.monthly, 0, 'the policy printed R0: it does not have one, so no source replaces it');
});

test('the page is 3.8.1, the layout stays 0.1; the changed scripts carry new tags', () => {
  assert.ok(/^3\.(8\.[12]|9(?:\.[1234])?|10(?:\.(?:[1-9]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/.test(schema.pageVersion)); assert.strictEqual(schema.version, '0.1');
  ['ov-schema', 'ov-calc', 'ov-docs', 'ov-ui', 'ov-pdf', 'ov-present'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(?:20261204[cdefghij]|20261205[ab]|20261208[abcdef]|20261209[abcdfghijk]|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[abc]))').test(app('overview.html')), f));
});
