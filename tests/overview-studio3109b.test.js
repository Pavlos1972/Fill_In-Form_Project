'use strict';
/* Client Overview Studio 3.10.9, the Fix Skills chat's real-file audit of a37a2c7 (faults 1 to 9). INVENTED clients only (Lena Voss of the fixture, an invented "Mr A Tester" style name nowhere real);
   every number and figure is invented. Every test fails on a37a2c7. */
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
function base() { const ff = clone(LV.FF); ff.f.gender = { v: 'Female', st: 'confirmed' }; const s = LV.build(OV, ff); check.settleAll(s); return s; }
/* a policy the Fact Find lists (its premium written back by an earlier Overview save, "From Overview 01/10"), no schedule read */
function ffPolicy(s, extra) {
  const it = Object.assign({ id: 'ffp', ffKey: 'risk|example life|1', insurer: 'Example Life', product: '', policyNo: '555000111', doc: null, broker: 'Paul K', premium: 900, aci: null, aciText: null, abi: null, ipAge: null,
    benefits: {}, cession: null, lines: [], cmp: null, st: 'ff', src: { kind: 'factfind', file: 'FF.json', date: '01/12/2026', page: null }, by: 'page', removed: false }, extra || {});
  s.blocks.policies.items.push(it); return it;
}
const AST = (p) => ({ policies: [Object.assign({ insurer: 'Example Life', product: 'Whole Life Plan', policyNo: '555000111', premium: 1050.25, life: 1200000, term: 'Whole Life', aciText: 'Each year with age and the yearly increase of the cover', page: 3 }, p || {})] });

test('(1) a Fact Find premium (confirmed, saved back by an Overview) never beats a NEWER Astute premium; a tick never does either; only a premium Paul typed in the Studio stays', () => {
  const s = base(), it = ffPolicy(s);
  docs.applyAstutePolicies(s, AST(), 'Astute 26.11.26.pdf', '26/11/2026');
  assert.strictEqual(it.premium, 1050.25, 'the Astute premium wins over the Fact Find\'s save-back figure (the Fact Find\'s save date is not the figure\'s date)');
  const s2 = base(), it2 = ffPolicy(s2, { st: 'confirmed', by: 'person' });
  docs.applyAstutePolicies(s2, AST(), 'Astute 26.11.26.pdf', '26/11/2026');
  assert.strictEqual(it2.premium, 1050.25, 'a tick (confirmed) is not typing');
  const s3 = base(), it3 = ffPolicy(s3); store.setPath(s3, 'blocks.policies.items.' + s3.blocks.policies.items.indexOf(it3) + '.premium', '900', 'money');
  docs.applyAstutePolicies(s3, AST(), 'Astute 26.11.26.pdf', '26/11/2026');
  assert.strictEqual(it3.premium, 900, 'a premium typed in the Studio stays');
});

test('(3) an Astute-filled policy whose report says "Whole Life": the term shows "Whole of life (WOL)"', () => {
  const s = base(), it = ffPolicy(s);
  docs.applyAstutePolicies(s, AST(), 'Astute 26.11.26.pdf', '26/11/2026');
  const T = calc.stdTable(it, s);
  assert.strictEqual(T.rows[0].term, 'Whole of life (WOL)');
  assert.strictEqual(calc.termText({ type: 'other', term: 'Whole Life' }, {}), 'Whole of life (WOL)'); assert.strictEqual(calc.termText({ type: 'other', term: 'Whole of life' }, { kind: 'comparative' }), 'Whole of life', 'a quote is unchanged');
});

test('(4) a long insurer ACI wording ("Each year with age and ...") is short: "Age rated", the full wording kept for the hover', () => {
  assert.strictEqual(calc.aciShort('Each year with age and the yearly increase of the cover'), 'Age rated');
  const s = base(), it = ffPolicy(s); docs.applyAstutePolicies(s, AST(), 'a.pdf', '26/11/2026');
  const T = calc.stdTable(it, s); assert.strictEqual(T.aci, 'Age rated'); assert.match(T.aciFull, /Each year with age/);
  assert.ok(/table\.pcards td\.aci1c \.aci \.notdoc \{[^}]*white-space: normal/.test(app('css/overview.css')), '"Not on document" wraps inside the ACI cell');
});

test('(5) a percentage box reads 3.5%, never 3.50', () => {
  assert.ok(/kind === 'pct'\) return calc\.isNum\(v\) \? calc\.fmtPct\(v\)/.test(app('js/ov-ui.js')));
  assert.strictEqual(calc.fmtPct(3.5), '3.5%');
});

test('(6) the "Retrenchment protector" heading wraps between words only (card and TOTAL COVERS headings)', () => {
  const css = app('css/overview.css'), ui = app('js/ov-ui.js');
  assert.ok(/\.ovt th\.retrh[^{]*\{[^}]*overflow-wrap: normal/.test(css));
  assert.ok((ui.match(/class="retrh">' \+ esc\(calc\.RETR_LABEL\)/g) || []).length >= 2, 'both headings carry the class');
});

test('(7) an Astute report naming the client as owner and life assured settles it as Personal cover (no question); an owner who is also the primary insured says so on the two-lives block', () => {
  const s = base(), it = ffPolicy(s, { insurer: 'Example Life' });
  docs.applyAstutePolicies(s, AST({ owner: 'Mrs L Voss', livesAssured: ['Mrs L Voss'] }), 'a.pdf', '26/11/2026');
  const u = calc.policyUse(s, it); assert.strictEqual(u.use, 'personal'); assert.strictEqual(u.definite, true);
  const s2 = base();
  docs.applyAstutePolicies(s2, { policies: [{ insurer: 'Other Life', product: 'Plan', policyNo: '777000222', premium: 600, life: 900000, owner: 'Mr T Kruger', ownerRole: 'Primary Insured', livesAssured: ['Mr T Kruger (Primary Insured)', 'Mrs L Voss (Insured Spouse)'], clientRole: 'insured', page: 4 }] }, 'a.pdf', '26/11/2026');
  const ins = s2.blocks.policies.items.filter(x => x.insuredOnly)[0]; assert.ok(ins, 'the two-lives block');
  const T = calc.stdTable(ins, s2);
  assert.match(T.ownerRow.note, /^owner and life assured, not counted in .+'s totals$/);
  assert.ok(!/not an insured life here/.test(T.ownerRow.cell));
});

test('(8) the Cession box says Ceded when a cession letter is on file', () => {
  assert.ok(/lab\('Cession', calc\.cessionsOf\(it\)\.length \? '<span class="cedeon">Ceded \('/.test(app('js/ov-ui.js')));
});

test('(9) a scanned schedule with no text layer is read as pictures, each page turned upright first (four turns compared by the ink)', () => {
  const view = app('js/ov-view.js'), ui = app('js/ov-ui.js');
  assert.ok(/function pageImagesUpright\(file, maxPages\)/.test(view) && /pageImagesUpright: pageImagesUpright/.test(view));
  assert.ok(/if \(scan && read && OV\.view\.pageImagesUpright\)/.test(ui), 'the Load sends a scan as pictures');
  /* the request carries one image per page */
  let body = null; const fake = (u, o) => { body = JSON.parse(o.body); return Promise.resolve({ ok: true, json: () => Promise.resolve({ content: [{ type: 'text', text: '{"insurer":"Liberty"}' }] }) }); };
  return docs.readWithClaude({ apiKey: 'k', model: 'm', fetch: fake, images: [{ base64: 'AAA', mediaType: 'image/jpeg' }, { base64: 'BBB', mediaType: 'image/jpeg' }], block: 'policies' }).then(() => {
    const c = body.messages[0].content; assert.strictEqual(c.filter(x => x.type === 'image').length, 2); assert.match(c[c.length - 1].text, /one picture per page, each turned upright/);
  });
});

test('(re-audit A) a policy filled only from an Astute report whose product reads "Whole Life Ordinary" (no term printed): the term shows Whole of life (WOL)', () => {
  const s = base(), it = ffPolicy(s);
  docs.applyAstutePolicies(s, AST({ product: 'Whole Life Ordinary', term: null }), 'a.pdf', '26/11/2026');
  assert.strictEqual(calc.stdTable(it, s).rows[0].term, 'Whole of life (WOL)');
});

test('(re-audit B) the client is named with title + initial + surname on every card, also when the report prints the name without a title (Ms for a divorced woman)', () => {
  const ff = clone(LV.FF); ff.f.gender = { v: 'Female', st: 'confirmed' }; ff.f.marital = { v: 'Divorced', st: 'confirmed' };
  const s = LV.build(OV, ff); check.settleAll(s); const it = ffPolicy(s);
  docs.applyAstutePolicies(s, AST({ owner: 'L Voss', livesAssured: ['L Voss'] }), 'a.pdf', '26/11/2026');
  assert.strictEqual(calc.stdTable(it, s).rows[0].need, 'Ms L Voss');
});
