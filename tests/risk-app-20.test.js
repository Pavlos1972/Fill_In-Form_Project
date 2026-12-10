'use strict';
/* Risk Application 2.0 and Investment Application 1.8 (the Fix Skills chat, Paul 09/12 13:38). INVENTED clients only.
   (1) the insurer always comes from the quote the application opened from (BrightRock for every BrightRock quote kind, another insurer as written), amber;
   (2) the Title from the Fact Find: a man Mr; a woman Divorced Ms, Married Mrs, Single Miss; the gender from the Fact Find, else the ID number; a widowed woman: no Title and a note; a typed Title is kept.
   Fails on Risk Application 1.9 / Investment Application 1.7. ("1.10" would read as 1.1 when versions are compared as decimals, so the number is 2.0.) */
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const sch = require(APP + '/js/sr-schema.js'), store = require(APP + '/js/sr-store.js'), check = require(APP + '/js/sr-check.js');
const cstore = require(APP + '/js/cs-store.js');
const ff = (f) => JSON.stringify({ app: 'wr-fact-find', schema: '6.6', f: Object.fromEntries(Object.entries(Object.assign({ fname: 'Lena', sname: 'Voss' }, f)).map(([k, v]) => [k, { v, st: 'confirmed' }])), l: {} });
const FEMALE_ID = '8001014009088', MALE_ID = '8001016009086';

test('(1) a BrightRock reduced quote fills Insurer BrightRock (also when the quote says BrightRock Life Ltd); another insurer as written', () => {
  for (const ins of ['BrightRock', 'BrightRock Life Ltd', 'BRIGHTROCK']) {
    const s = store.blank(); store.loadFromQuote(s, { insurer: ins, number: '123456789', name: 'BrightRock Reduced CP 123456789, 01/12/2026', premium: 1500 });
    assert.deepStrictEqual([s.f.insurer.v, s.f.insurer.st], ['Brightrock', 'verify'], ins);
  }
  const e = store.blank(); store.loadFromQuote(e, { insurer: '', number: '1', name: 'BrightRock Reduced CP 1, 01/12/2026' }); assert.strictEqual(e.f.insurer.v, 'Brightrock', 'from the quote\'s name when the insurer is blank');
  const o = store.blank(); store.loadFromQuote(o, { insurer: 'Liberty Group Ltd', number: 'Q9', name: 'Liberty Comparative quote Q9' }); assert.strictEqual(o.f.insurer.v, 'Liberty');
  const t = store.blank(); store.setField(t, 'insurer', 'Discovery'); store.loadFromQuote(t, { insurer: 'BrightRock', number: '1', name: 'x' }); assert.strictEqual(t.f.insurer.v, 'Discovery', 'a typed insurer is kept');
});

test('(2) the Title: divorced woman Ms, married Mrs, single Miss, a man Mr; gender from the ID when the box is empty; separated and widowed Mrs (Paul 13:40); unknown gender: empty with the note; typed kept', () => {
  const T = (f) => { const s = store.blank(); store.loadFromFactFind(s, ff(f), 'FF.json'); return s; };
  assert.deepStrictEqual([T({ gender: 'Female', marital: 'Divorced' }).f.title.v, T({ gender: 'Female', marital: 'Divorced' }).f.title.st], ['Ms', 'verify']);
  assert.strictEqual(T({ gender: 'Female', marital: 'Married out of community (with accrual)' }).f.title.v, 'Mrs');
  assert.strictEqual(T({ gender: 'Female', marital: 'Civil union' }).f.title.v, 'Mrs');
  assert.strictEqual(T({ gender: 'Female', marital: 'Single' }).f.title.v, 'Miss');
  assert.strictEqual(T({ gender: 'Male', marital: 'Divorced' }).f.title.v, 'Mr');
  assert.strictEqual(T({ idno: FEMALE_ID, marital: 'Single' }).f.title.v, 'Miss', 'gender from the ID (digits 7-10 below 5000)');
  assert.strictEqual(T({ idno: MALE_ID, marital: 'Widowed' }).f.title.v, 'Mr', 'a man from the ID, whatever his status');
  /* Paul 13:40: Separated and Widowed are Mrs; the note only when the gender is not known */
  assert.strictEqual(T({ gender: 'Female', marital: 'Widowed' }).f.title.v, 'Mrs');
  assert.strictEqual(T({ gender: 'Female', marital: 'Separated' }).f.title.v, 'Mrs');
  const w = T({ marital: 'Single' });
  assert.deepStrictEqual([w.f.title.v, w.f.title.st], ['', 'verify']);
  assert.ok(check.run(w).problems.some(p => p.f === 'title' && /Title not set: gender not known/.test(p.text)), 'the note');
  const k = store.blank(); store.setField(k, 'title', 'Dr'); store.loadFromFactFind(k, ff({ gender: 'Female', marital: 'Single' }), 'FF.json'); assert.strictEqual(k.f.title.v, 'Dr', 'a typed Title is never replaced');
  assert.ok(['2.0', '2.1', '2.2', '2.3'].includes(sch.version));
});

test('(2) the Investment Application has a Title: the same rule', () => {
  const s = cstore.blank(); cstore.loadFromFactFind(s, ff({ gender: 'Female', marital: 'Married in community of property' }), 'FF.json');
  assert.deepStrictEqual([s.f.title.v, s.f.title.st], ['Mrs', 'verify']);
  assert.ok(['1.8', '1.9', '2.0', '2.1'].includes(require(APP + '/js/cs-schema.js').version));
});

test('(2b) Paul 09/12: a woman who is a Life partner is Mrs, on both applications; a woman with no marital status still gets no Title and the note', () => {
  assert.deepStrictEqual(util.titleFor('Female', 'Life partner', ''), { title: 'Mrs', note: '' });
  const s = store.blank(); store.loadFromFactFind(s, ff({ gender: 'Female', marital: 'Life partner' }), 'FF.json');
  assert.deepStrictEqual([s.f.title.v, s.f.title.st], ['Mrs', 'verify']);
  assert.ok(!check.run(s).problems.some(p => p.f === 'title'), 'no Title note');
  const c = cstore.blank(); cstore.loadFromFactFind(c, ff({ idno: FEMALE_ID, marital: 'Life partner' }), 'FF.json');
  assert.strictEqual(c.f.title.v, 'Mrs', 'the Investment Application, gender from the ID');
  assert.deepStrictEqual(util.titleFor('Female', '', ''), { title: 'Ms', note: '' }, 'blank status: Ms (Paul 09/12 16:26, Studio 3.10.9 item 10)');
  assert.ok(['2.1', '2.2', '2.3'].includes(sch.version));
  assert.ok(['1.9', '2.0', '2.1'].includes(require(APP + '/js/cs-schema.js').version));
});
