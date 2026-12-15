'use strict';
/* Client Overview Studio 3.10 item 7 (Paul's GO 04/12 14:50, corrected 14:54; built as 4.0 in 20a56f2, reverted in 8eb7d45, restored in 3.10 on Paul's GO of 08/12): the Application button of a NEW quote opens the real Risk or Investment
   Application, filled from the Fact Find and from the quote. On the INVENTED client Lena Voss only. Every test fails on the released 3.9.4. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { schema, calc, store, check } = OV;
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const sv = s => calc.allQuotes(s).filter(q => q.number === LV.CP.shortfall)[0];
function withFna(status, date) {
  const s = LV.build(OV), f = store.addQuote(s, 'fna');
  f.insurer = 'BrightRock'; f.number = '130000502'; f.date = date || '20/11/2026'; f.premium = 3150.5; f.status = status || 'pending';
  f.lines = LV.quoteLines().map(l => store.newLine(l.type, l)); check.settleAll(s); return { s, f };
}

test('ONLY a new quote pending or accepted has an Application: never a servicing quote, a quote not accepted, declined or superseded', () => {
  const { s, f } = withFna('pending');
  assert.strictEqual(calc.appFor(s, f), 'risk', 'a new business FNA pending: the Risk Application');
  assert.strictEqual(calc.appFor(s, sv(s)), null, 'Paul 14:54: never a servicing quote');
  f.status = 'accepted'; assert.strictEqual(calc.appFor(s, f), 'risk', 'accepted: still (the application is done once accepted)');
  f.status = 'notaccepted'; assert.strictEqual(calc.appFor(s, f), null, 'not accepted: none');
  f.status = 'accepted'; f.uw = 'declinedHealth'; assert.strictEqual(calc.appFor(s, f), null, 'declined by the insurer: none');
  const two = withFna('pending', '20/11/2026'), old = store.addQuote(two.s, 'fna'); old.insurer = 'BrightRock'; old.number = '130000400'; old.date = '01/10/2025'; old.status = 'pending';
  /* Studio 3.10.45 (Paul's rule 15/12 07:22: every recent quote in the folder is presented; the newest-only rule is gone) */ assert.strictEqual(calc.appFor(two.s, old), null, 'an FNA of an earlier year superseded by this review\'s: none');
  const it = store.newProposed(); it.type = 'Retirement annuity (RA)'; it.provider = 'Old Mutual'; it.quote = 'Q7788'; it.contribution = 'monthly'; it.monthly = 2500; two.s.blocks.proposed.items.push(it);
  assert.strictEqual(calc.appFor(two.s, it), 'invest', 'a proposed RA: the Investment Application');
});

test('what the button hands to the form: insurer, quote number, the quote\'s name and type, premium or contribution, start date (no existing policy number)', () => {
  const { s, f } = withFna('accepted'); f.startDate = '01/01/2027';
  // Studio 3.10.14 (Paul 10/12 17:12): the premium as printed or saved, never + the policy fee (3.10.2 added R20.00 here)
  assert.deepStrictEqual(calc.appQuote(s, f), { app: 'risk', insurer: 'BrightRock', number: '130000502', name: 'BrightRock FNA CP 130000502, 20/11/2026', premium: 3150.5, startDate: '01/01/2027' });
  const it = store.newProposed(); it.type = 'Retirement annuity (RA)'; it.provider = 'Old Mutual'; it.quote = 'Q7788'; it.contribution = 'monthly'; it.monthly = 2500; s.blocks.proposed.items.push(it);
  const q = calc.appQuote(s, it);
  assert.strictEqual(q.app, 'invest'); assert.strictEqual(q.insurer, 'Old Mutual'); assert.strictEqual(q.number, 'Q7788'); assert.strictEqual(q.amount, 2500); assert.strictEqual(q.contribution, 'monthly'); assert.match(q.name, /Old Mutual Retirement annuity \(RA\) quote Q7788/);
  assert.strictEqual(calc.appQuote(s, sv(s)), null);
});

test('the Risk Application (1.7) fills its cover boxes from the quote, amber, never over a typed box', () => {
  global.FF.util = util; const sch = require(APP + '/js/sr-schema.js'); global.window = global.window || global; global.window.SR = global.window.SR || {}; global.window.SR.schema = sch;
  const st = require(APP + '/js/sr-store.js');
  assert.ok(['1.8', '1.9', '2.0', '2.1', '2.2', '2.3'].includes(sch.version)); assert.ok(sch.fieldsById.quote_name && sch.fieldsById.start_date, 'two new boxes: quote_name, start_date');
  const s = st.blank(); s.f.premium = { v: 'R 9 999.00', st: 'confirmed' };
  const rep = st.loadFromQuote(s, { insurer: 'BrightRock', number: '130000502', name: 'BrightRock FNA CP 130000502, 20/11/2026', premium: 3150.5, startDate: '01/01/2027' });
  assert.strictEqual(s.f.insurer.v, 'Brightrock'); assert.strictEqual(s.f.insurer.st, 'verify');
  assert.strictEqual(s.f.quote.v, '130000502'); assert.strictEqual(s.f.quote_name.v, 'BrightRock FNA CP 130000502, 20/11/2026'); assert.strictEqual(s.f.start_date.v, '01/01/2027'); assert.strictEqual(s.f.product.v, 'Personal Covers');
  assert.strictEqual(s.f.premium.v, 'R 9 999.00', 'a typed premium is kept'); assert.ok(rep.kept.length === 1);
});

test('the Investment Application (1.6) fills its product boxes from the quote', () => {
  const sch = require(APP + '/js/cs-schema.js'); global.window.CS = global.window.CS || {}; global.window.CS.schema = sch;
  const st = require(APP + '/js/cs-store.js');
  assert.ok(['1.6', '1.7', '1.8', '1.9', '2.0', '2.1'].includes(sch.version)); assert.ok(sch.fieldsById.quote && sch.fieldsById.quote_name, 'two new boxes: quote, quote_name');
  const s = st.blank(); st.loadFromQuote(s, { insurer: 'Old Mutual', number: 'Q7788', name: 'Old Mutual Retirement annuity (RA) quote Q7788', product: 'Retirement annuity (RA)', contribution: 'monthly', amount: 2500 });
  assert.strictEqual(s.f.provider.v, 'Old Mutual'); assert.strictEqual(s.f.quote.v, 'Q7788'); assert.strictEqual(s.f.product.v, 'Retirement Annuity'); assert.strictEqual(s.f.contrib_type.v, 'Recurring (monthly)'); assert.match(s.f.amount.v, /2 500/);
});

test('the hand-over of a quote: kept for the page that opens (?quote=1), read once; the Studio and the Presentation have the button, the PDF none; page 3.10', () => {
  const H = require(APP + '/js/handover.js'), mem = {}, win = { localStorage: { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } }, location: { search: '?from=factfind&quote=1' } };
  assert.ok(H.sendQuote({ app: 'risk', number: '1' }, win)); assert.deepStrictEqual(H.peekQuote(win), { app: 'risk', number: '1' }); assert.ok(H.wantsQuote(win)); H.clearQuote(win); assert.strictEqual(H.peekQuote(win), null);
  assert.match(app('js/ov-ui.js'), /data-appq/); assert.match(app('js/ov-present.js'), /data-act="appq"/); assert.ok(!/appFor|appbtn/.test(app('js/ov-pdf.js')), 'no button in the PDF');
  assert.match(app('js/ov-ui.js'), /short-risk\.html' : 'capture-sheet\.html'\) \+ '\?from=factfind&quote=1/, 'the real forms open, filled from the Fact Find and the quote');
  ['js/sr-ui.js', 'js/cs-ui.js'].forEach(f => assert.match(app(f), /loadFromQuote/, f));
  assert.match(schema.pageVersion, /^3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45))?$/);
});
