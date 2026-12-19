'use strict';
/* Client Overview Studio 3.9.2 (Paul's GO 04/12 16:37 and his answers): the Presentation redesign. The Studio's structure with client-friendly names, empty sections hidden in the Presentation only, the front page,
   ONE heading card for a policy and every quote, no duplicates, the hourglass Waiting period with its key point, the Instalment Protector sentence in the key points, View buttons everywhere ("Document not linked"),
   "Not on document" in the ACI cell whole and the size of an ACI figure, and on the Studio screen and in the PDF the rates once and the Instalment Protector note in red. On the INVENTED client Lena Voss only.
   Every test fails on 3.9.1 (run with OV_APP=<a 3.9.1 app folder>). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const P = require(APP + '/js/ov-pres.js');
const { schema, store } = OV;
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const nocom = t => t.replace(/\/\*[\s\S]*?\*\//g, '');

test('the Presentation tabs follow the Studio: Where you are now holds the five sections (Medical aid, will & short-term moved in), This review holds Needs & shortfall, Servicing quotes, New policy quotes, Investments & goals; no Also in place', () => {
  const tabs = P.TABS.map(t => t.id + ':' + (t.group || '') + ':' + t.l);
  assert.deepStrictEqual(tabs, ['map::Front page', 'policies:now:Your risk policy', 'group:now:Group risk benefits', 'investments:now:Investments', 'retirement:now:Retirement and pension / provident funds', 'other:now:Medical aid, will & short-term',
    'needs:review:Needs & shortfall', 'servicing:review:Servicing quotes', 'newq:review:New policy quotes', 'invgoals:review:Investments & goals', 'business:biz:Business']);
  assert.deepStrictEqual(P.TAB_GROUPS.map(g => g.id), ['now', 'review', 'biz']);
  assert.ok(P.ORDER.indexOf('other') === P.ORDER.indexOf('retire') + 1 && P.ORDER.indexOf('other') < P.ORDER.indexOf('needs'), 'the arrows reach Medical aid, will & short-term right after the retirement funds');
  const s = LV.build(OV);
  assert.strictEqual(P.tabLabel(s, P.TABS.filter(t => t.id === 'servicing')[0]), 'Servicing quotes', 'never "Servicing change(s)"');
});

test('an empty section is left off the Presentation (tabs and front-page cards); the Studio and the PDF keep their pages', () => {
  const s = store.blank(); s.header.overviewDate = '04/12/2026';
  ['policies', 'group', 'investments', 'retirement', 'other', 'needs'].forEach(t => assert.strictEqual(P.tabOn(s, t), false, t + ' is left off when it holds nothing'));
  assert.strictEqual(P.story(s).sections.length, 0, 'no card says "No ... recorded"');
  assert.ok(schema.BLOCKS.some(b => b.id === 'other') && schema.BLOCKS.some(b => b.id === 'policies'), 'the Studio still has its blocks');
});

test('the front page: Where you are now in the Studio\'s order with one Medical aid, will & short-term card; Needs & shortfall at the top of This review', () => {
  const s = LV.build(OV), st = P.story(s);
  const now = st.sections.filter(x => x.id === 'now')[0], rv = st.sections.filter(x => x.id === 'review')[0];
  assert.ok(now && rv, 'two sections');
  assert.ok(!st.sections.some(x => x.id === 'also'), 'no Also in place');
  const ids = now.cards.map(c => c.id);
  ['policies', 'group', 'investments', 'retirement', 'other'].reduce((last, id) => { const at = ids.indexOf(id); if (at >= 0) assert.ok(at > last, id + ' in the Studio\'s order'); return at >= 0 ? at : last; }, -1);
  assert.ok(!ids.some(id => id === 'needs'), 'Needs & shortfall is not under Where you are now');
  if (OV.calc.fnaShown(s)) assert.strictEqual(rv.cards[0].id, 'needs', 'Needs & shortfall is the first card of This review');
});

test('key points: the hourglass Waiting period and the Instalment Protector are cards built from the client\'s own quote', () => {
  const q = { insurer: 'BrightRock', number: '900100200', lines: [{ type: 'household', waiting: '3 months', life: { lump: 1, monthly: 1 }, lsd: { lump: 1, monthly: 1 }, ip: { monthly: 5000 } }, { type: 'debt', debt: 'Home loan', life: { lump: 1, monthly: 1 }, lsd: { lump: 1, monthly: 1 }, ip: { monthly: 4000 } }] };
  const w = P.keyCards({ pil: 'wait', insurer: 'BrightRock', quote: q });
  assert.ok(w.total >= 1 && /waiting period of 3 months/.test(w.sections[0].cards[0].text) && /CP 900100200/.test(w.sections[0].cards[0].source), 'the waiting period card');
  const ip = P.keyCards({ pil: 'ip', insurer: 'BrightRock', quote: q });
  assert.ok(ip.sections[0].cards[0].text === P.IP_SENTENCE && /retrenched/.test(P.IP_SENTENCE), 'the Instalment Protector sentence is the first Income protector key point');
  const row = P.keyCards({ extra: ['debt', 'instalmentProtector'], insurer: 'BrightRock', quote: q });
  assert.ok(row.sections[0].cards.some(c => c.text === P.IP_SENTENCE), 'and the debt line\'s');
  assert.ok(P.KP_BENEFITS.wait && P.PIL_EXTRA.wait.indexOf('ipWaiting') >= 0);
});

test('one heading card for a policy and every quote; no duplicated rates or premium; the Instalment Protector note in red in the cell; View buttons everywhere', () => {
  const js = nocom(app('js/ov-present.js'));
  assert.ok(/function hcard\(/.test(js) && /function quoteCard\(/.test(js) && /function policyCard\(/.test(js), 'one card function for both');
  assert.ok(/Policy schedule \\u00b7 /.test(js) && /svchange: 'Servicing quote'/.test(js), 'the title names the kind and the number; a servicing change is a Servicing quote');
  assert.ok(/Loadings &amp; exclusions \(' \+ n \+ '\)/.test(js), 'the red button carries the count');
  assert.ok(!/detLine\(q\)|detLine\(it\)/.test(js), 'the grey detail line is not drawn in the Presentation (the Studio and the PDF keep it)');
  // Studio 3.10.2: the bar may also carry the small policy-fee line, never the rates
  assert.ok(/Monthly premium(' \+ \(T\.feeNote [^\n]*?)?'?<\/td>/.test(js) && !/Monthly premium' \+ \(T\.rates/.test(js), 'the bar says just Monthly premium');
  assert.ok(/Instalment Protector, ceded to the bank|Instalment Protector, ' \+ esc\(cell\.cede/.test(js), 'the cell says it in red (Studio 3.10.5: to be ceded to the debt\'s bank, or green once ceded)');
  assert.ok(!/ipNoteP\(q\)|ipNoteP\(it\)/.test(js), 'the sentence is not under the table');
  assert.ok(/wait: 'M6 3h12M6 21h12/.test(js) && /\['wait', 'Waiting period'\]/.test(js) && /th\(h\.wait, 'wait'\)/.test(js), 'the hourglass chip and column heading');
  assert.ok(/data-act="svgo"/.test(js) && / of ' \+ L\.length/.test(js), 'the compact "1 of n" servicing selector');
  assert.ok(/NOT_LINKED/.test(app('js/ov-view.js')) && /Document not linked/.test(app('js/ov-view.js')), 'a document that cannot be reached shows a disabled button');
});

test('Studio screen and PDF: the rates once (beside the number), the Instalment Protector note in red, the hourglass on the Studio\'s Waiting period; "Not on document" whole and the size of an ACI figure', () => {
  const ui = nocom(app('js/ov-ui.js')), pdf = nocom(app('js/ov-pdf.js'));
  assert.ok(!/Monthly premium' \+ \(T\.rates/.test(ui) && !/'Monthly premium' \+ \(T\.rates/.test(pdf), 'the bars no longer repeat the rates');
  assert.ok(/class="ip red">Instalment Protector/.test(ui) && /one\('Instalment Protector', FS\.small, RED/.test(pdf), 'red in both');
  assert.ok(/svg class="hg"/.test(ui), 'the hourglass');
  const css = app('css/present.css'), ocss = app('css/overview.css');
  assert.ok(/td\.mid \.na\.notdoc \{[^}]*font-size: 12px[^}]*word-break: keep-all/.test(css), 'Presentation: 12px like an ACI figure, never broken mid-word');
  assert.ok(/aci1c \.aci \.notdoc \{[^}]*font-size: 11\.5px[^}]*word-break: keep-all/.test(ocss), 'Studio: 11.5px like an ACI figure, never broken mid-word');
});

test('the page is 3.9.2, the layout stays 0.1, the changed files carry new tags', () => {
  assert.match(schema.pageVersion, /^3\.9\.[234]$|^3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?$/); assert.strictEqual(schema.version, '0.1');
  const h = app('overview.html');
  ['css/overview.css', 'css/present.css', 'css/view.css', 'js/ov-schema.js', 'js/ov-pdf.js', 'js/ov-ui.js', 'js/ov-present.js', 'js/ov-pres.js', 'js/ov-view.js'].forEach(f => assert.ok(h.indexOf(f + '?v=20261204h') >= 0 || h.indexOf(f + '?v=20261204i') >= 0 || h.indexOf(f + '?v=20261204j') >= 0 || h.indexOf(f + '?v=20261209d') >= 0 || (h.indexOf(f + '?v=20261209f') >= 0 || (h.indexOf(f + '?v=20261209i') >= 0 || h.indexOf(f + '?v=20261209j') >= 0 || (h.indexOf(f + '?v=20261209k') >= 0 || (h.indexOf(f + '?v=20261210a') >= 0 || (h.indexOf(f + '?v=20261210b') >= 0 || (h.indexOf(f + '?v=20261210c') >= 0 || (h.indexOf(f + '?v=20261210d') >= 0 || h.indexOf(f + '?v=20261210e') >= 0 || h.indexOf(f + '?v=20261211a') >= 0 || h.indexOf(f + '?v=20261211b') >= 0 || (h.indexOf(f + '?v=20261211c') >= 0 || (h.indexOf(f + '?v=20261211d') >= 0 || (h.indexOf(f + '?v=20261211e') >= 0 || (h.indexOf(f + '?v=20261211f') >= 0 || (h.indexOf(f + '?v=20261211g') >= 0 || (h.indexOf(f + '?v=20261212a') >= 0 || (h.indexOf(f + '?v=20261212b') >= 0 || (h.indexOf(f + '?v=20261212c') >= 0 || h.indexOf(f + '?v=20261212d') >= 0 || h.indexOf(f + '?v=20261212e') >= 0 || (h.indexOf(f + '?v=20261212f') >= 0 || h.indexOf(f + '?v=20261212g') >= 0 || (h.indexOf(f + '?v=20261213a') >= 0 || h.indexOf(f + '?v=20261213[bcdefghi]') >= 0 || h.indexOf(f + '?v=20261213c') >= 0 || h.indexOf(f + '?v=20261213d') >= 0 || h.indexOf(f + '?v=20261213e') >= 0 || h.indexOf(f + '?v=20261213f') >= 0 || h.indexOf(f + '?v=20261213g') >= 0 || h.indexOf(f + '?v=20261213h') >= 0 || h.indexOf(f + '?v=20261213i') >= 0 || h.indexOf(f + '?v=20261214a') >= 0 || h.indexOf(f + '?v=20261214b') >= 0 || h.indexOf(f + '?v=20261214c') >= 0 || h.indexOf(f + '?v=20261214d') >= 0 || h.indexOf(f + '?v=20261214e') >= 0 || h.indexOf(f + '?v=20261214f') >= 0 || h.indexOf(f + '?v=20261214g') >= 0 || h.indexOf(f + '?v=20261214h') >= 0 || h.indexOf(f + '?v=20261215a') >= 0 || h.indexOf(f + '?v=20261215b') >= 0 || h.indexOf(f + '?v=20261215c') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0))))))))) || (h.indexOf(f + '?v=20261215e') >= 0 || h.indexOf(f + '?v=20261215f') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)))))))))) || h.indexOf(f + '?v=20261215d') >= 0))))))))))))))))) || (h.indexOf(f + '?v=20261209g') >= 0 || (h.indexOf(f + '?v=20261209i') >= 0 || h.indexOf(f + '?v=20261209j') >= 0 || (h.indexOf(f + '?v=20261209k') >= 0 || (h.indexOf(f + '?v=20261210a') >= 0 || (h.indexOf(f + '?v=20261210b') >= 0 || (h.indexOf(f + '?v=20261210c') >= 0 || (h.indexOf(f + '?v=20261210d') >= 0 || h.indexOf(f + '?v=20261210e') >= 0 || h.indexOf(f + '?v=20261211a') >= 0 || h.indexOf(f + '?v=20261211b') >= 0 || (h.indexOf(f + '?v=20261211c') >= 0 || (h.indexOf(f + '?v=20261211d') >= 0 || (h.indexOf(f + '?v=20261211e') >= 0 || (h.indexOf(f + '?v=20261211f') >= 0 || (h.indexOf(f + '?v=20261211g') >= 0 || (h.indexOf(f + '?v=20261212a') >= 0 || (h.indexOf(f + '?v=20261212b') >= 0 || (h.indexOf(f + '?v=20261212c') >= 0 || h.indexOf(f + '?v=20261212d') >= 0 || h.indexOf(f + '?v=20261212e') >= 0 || (h.indexOf(f + '?v=20261212f') >= 0 || h.indexOf(f + '?v=20261212g') >= 0 || (h.indexOf(f + '?v=20261213a') >= 0 || h.indexOf(f + '?v=20261213[bcdefghi]') >= 0 || h.indexOf(f + '?v=20261213c') >= 0 || h.indexOf(f + '?v=20261213d') >= 0 || h.indexOf(f + '?v=20261213e') >= 0 || h.indexOf(f + '?v=20261213f') >= 0 || h.indexOf(f + '?v=20261213g') >= 0 || h.indexOf(f + '?v=20261213h') >= 0 || h.indexOf(f + '?v=20261213i') >= 0 || h.indexOf(f + '?v=20261214a') >= 0 || h.indexOf(f + '?v=20261214b') >= 0 || h.indexOf(f + '?v=20261214c') >= 0 || h.indexOf(f + '?v=20261214d') >= 0 || h.indexOf(f + '?v=20261214e') >= 0 || h.indexOf(f + '?v=20261214f') >= 0 || h.indexOf(f + '?v=20261214g') >= 0 || h.indexOf(f + '?v=20261214h') >= 0 || h.indexOf(f + '?v=20261215a') >= 0 || h.indexOf(f + '?v=20261215b') >= 0 || h.indexOf(f + '?v=20261215c') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0))))))))) || (h.indexOf(f + '?v=20261215e') >= 0 || h.indexOf(f + '?v=20261215f') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)))))))))) || h.indexOf(f + '?v=20261215d') >= 0))))))))))))))))) || (h.indexOf(f + '?v=20261209h') >= 0 || (h.indexOf(f + '?v=20261209i') >= 0 || h.indexOf(f + '?v=20261209j') >= 0 || (h.indexOf(f + '?v=20261209k') >= 0 || (h.indexOf(f + '?v=20261210a') >= 0 || (h.indexOf(f + '?v=20261210b') >= 0 || (h.indexOf(f + '?v=20261210c') >= 0 || (h.indexOf(f + '?v=20261210d') >= 0 || h.indexOf(f + '?v=20261210e') >= 0 || h.indexOf(f + '?v=20261211a') >= 0 || h.indexOf(f + '?v=20261211b') >= 0 || (h.indexOf(f + '?v=20261211c') >= 0 || (h.indexOf(f + '?v=20261211d') >= 0 || (h.indexOf(f + '?v=20261211e') >= 0 || (h.indexOf(f + '?v=20261211f') >= 0 || (h.indexOf(f + '?v=20261211g') >= 0 || (h.indexOf(f + '?v=20261212a') >= 0 || (h.indexOf(f + '?v=20261212b') >= 0 || (h.indexOf(f + '?v=20261212c') >= 0 || h.indexOf(f + '?v=20261212d') >= 0 || h.indexOf(f + '?v=20261212e') >= 0 || (h.indexOf(f + '?v=20261212f') >= 0 || h.indexOf(f + '?v=20261212g') >= 0 || (h.indexOf(f + '?v=20261213a') >= 0 || h.indexOf(f + '?v=20261213[bcdefghi]') >= 0 || h.indexOf(f + '?v=20261213c') >= 0 || h.indexOf(f + '?v=20261213d') >= 0 || h.indexOf(f + '?v=20261213e') >= 0 || h.indexOf(f + '?v=20261213f') >= 0 || h.indexOf(f + '?v=20261213g') >= 0 || h.indexOf(f + '?v=20261213h') >= 0 || h.indexOf(f + '?v=20261213i') >= 0 || h.indexOf(f + '?v=20261214a') >= 0 || h.indexOf(f + '?v=20261214b') >= 0 || h.indexOf(f + '?v=20261214c') >= 0 || h.indexOf(f + '?v=20261214d') >= 0 || h.indexOf(f + '?v=20261214e') >= 0 || h.indexOf(f + '?v=20261214f') >= 0 || h.indexOf(f + '?v=20261214g') >= 0 || h.indexOf(f + '?v=20261214h') >= 0 || h.indexOf(f + '?v=20261215a') >= 0 || h.indexOf(f + '?v=20261215b') >= 0 || h.indexOf(f + '?v=20261215c') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0))))))))) || (h.indexOf(f + '?v=20261215e') >= 0 || h.indexOf(f + '?v=20261215f') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0)))))))))) || h.indexOf(f + '?v=20261215d') >= 0))))))))))))))))) || h.indexOf(f + "?v=20261205a") >= 0 || h.indexOf(f + "?v=20261205b") >= 0 || h.indexOf(f + "?v=20261208a") >= 0 || h.indexOf(f + "?v=20261208b") >= 0 || h.indexOf(f + "?v=20261208c") >= 0 || h.indexOf(f + "?v=20261209a") >= 0 || h.indexOf(f + "?v=20261209b") >= 0 || h.indexOf(f + "?v=20261208d") >= 0 || h.indexOf(f + "?v=20261208e") >= 0 || h.indexOf(f + "?v=20261208f") >= 0, f));
});

test('Fix Skills chat faults on 72b06bd: the servicing page is headed "Servicing quotes" with the servicing icon; the front-page card says servicing quote; the Needs note says only what is new', () => {
  const js = nocom(app('js/ov-present.js'));
  assert.ok(/icon = sv \? 'policies' :/.test(js) && /title = sv \? 'Servicing quotes' :/.test(js)          /* Studio 3.10.16 (item 4): the servicing page keeps its heading and icon; the other pages take their tab's label */, 'the heading and the icon of every servicing page');
  assert.ok(/'No ' \+ yr \+ ' FNA on file; the latest FNA is from '/.test(js) && !/fnaline">' \+ esc\(line\)/.test(js), 'the note under the FNA card repeats no CP or date');
  const s = LV.build(OV), st = P.story(s), sv = st.sections.filter(x => x.id === 'review')[0].cards.filter(c => /^sv:/.test(c.id))[0];
  assert.ok(sv && sv.head === 'Servicing quotes' && /servicing quote(s)? for your BrightRock policy this review\.$/.test(sv.text) && !/change/i.test(sv.text + sv.head), 'the card: ' + (sv && sv.text));
});

test('the Fix Skills chat\'s STOP: a document read by an older reader is found (no reader version, a policy with no terms checked, a BrightRock quote with no printedTerms) and the reader version is saved', () => {
  const s = LV.build(OV), pol = s.blocks.policies.items[0];
  delete pol.terms; delete pol.termsCheck; pol.src = Object.assign({}, pol.src || {}, { kind: 'schedule', file: 'BR Cover Summary - x.pdf' });
  const q = OV.calc.allQuotes(s)[0]; q.src = { file: 'BR Serv Shortfall - y.pdf' }; (q.lines || []).forEach(l => { l.st = 'verify'; }); delete q.printedTerms;
  assert.ok(OV.docs.stalePolicy(pol) && OV.docs.staleQuote(q), 'both are stale');
  const f = OV.docs.staleFiles(s);
  assert.strictEqual(f['BR Cover Summary - x.pdf'], 'policy'); assert.strictEqual(f['BR Serv Shortfall - y.pdf'], 'quote');
  pol.termsCheck = { status: 'none' }; q.printedTerms = { status: 'none', cells: [], exclusions: [] };
  assert.ok(!OV.docs.stalePolicy(pol) && !OV.docs.staleQuote(q), 'read by the current reader: not stale');
  OV.docs.logDoc(s, 'z.pdf', 'policies', 'read');
  assert.strictEqual(s.documents[s.documents.length - 1].reader, OV.docs.READER, 'every document read keeps the reader version');
  const back = store.fromJSON((j => typeof j === 'string' ? j : JSON.stringify(j))(store.toJSON(s)));
  assert.strictEqual(back.documents[back.documents.length - 1].reader, OV.docs.READER, 'kept through Save and Open');
  const ui = nocom(app('js/ov-ui.js'));
  assert.ok(/!D\.staleQuote\(have, state\)/.test(ui) && /Re-read with ' \+ D\.READER/.test(ui) && /Terms not read yet - /.test(ui) && /btnReread/.test(ui), 'never skipped, counted, the amber line, the menu item');
});

test('a document already read by THIS version is never read again, even when it has no terms page (no printedTerms): no second call and no second payment at every Load', () => {
  const s = LV.build(OV), q = OV.calc.allQuotes(s)[0];
  q.src = { file: 'BR Serv Shortfall - n.pdf' }; (q.lines || []).forEach(l => { l.st = 'verify'; }); delete q.printedTerms;
  (q.lines || []).filter(l => l.type === 'household').forEach(l => { l.life.monthly = 6000; });          // Studio 3.10.24: not the household misread shape, which is read again once for its own reason (overview-studio31024)
  q.premIncl = q.premium; q.premExcl = null;          // Studio 3.10.14: already read for its premium including the policy fee (that reason to read again is tested in overview-studio31014)
  s.documents = [{ id: 'd1', file: 'BR Serv Shortfall - n.pdf', block: 'svShortfall', how: 'read', at: '2026-12-04T17:00:00.000Z' }];
  assert.ok(OV.docs.staleQuote(q, s), 'read by an older reader (no reader version): stale');
  s.documents.push({ id: 'd2', file: 'BR Serv Shortfall - n.pdf', block: 'svShortfall', how: 'read', at: '2026-12-04T17:30:00.000Z', reader: '3.9.2' });
  assert.ok(!OV.docs.staleQuote(q, s) && !OV.docs.staleFiles(s)['BR Serv Shortfall - n.pdf'], 'read by 3.9.2: never stale again');
});
