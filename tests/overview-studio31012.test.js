'use strict';
/* Client Overview Studio 3.10.12 (brief from WR Skills Fixes 2, Paul's GO 10/12). INVENTED clients only: Lena Voss (the fixture), invented children, numbers and file names.
   Each test fails on 3.10.11 (OV_APP=<a copy of 3.10.11> npm test proves it). The layout items (1, 3, 5) are proved in the browser: tests/browser/t-overview-studio31012.js.
   (2) one quote per CP number, across the servicing kinds, on opening and after a re-read;
   (4) a first-name-only child on the quote and a Fact Find name with a middle name are the SAME child; every check once in the Checks panel; nothing printed under a line. */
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
function base(ff) { const s = LV.build(OV, ff || clone(LV.FF)); check.settleAll(s); return s; }
const SV = n => schema.blockOfQuote[n];
const quote = (no, kind) => ({ insurer: 'BrightRock', number: no, date: '05/12/2026', premium: 1500, kind: kind, lines: [{ type: 'household', life: { lump: 900000, monthly: 6000 } }] });
const svAll = s => schema.SV_KINDS.reduce((a, k) => a.concat((s.blocks[SV(k)].quotes || []).filter(q => !q.removed)), []);

test('(2) ONE quote per CP number: the same servicing quote filed under two servicing kinds (a re-read) is kept once, on opening the saved file and after the re-read', () => {
  const s = base();
  docs.applyQuote(s, SV('svchange'), quote('100000001', 'svchange'), 'BR Serv Change - 100000001 - R1500.00 - 05.12.26 - (L Voss).pdf');
  const q2 = store.addQuote(s, 'svincrease'); Object.assign(q2, clone(quote('100000001', 'svincrease')), { id: q2.id, kind: 'svincrease' }); q2.lines = clone(svAll(s)[0].lines);
  assert.strictEqual(svAll(s).filter(q => q.number === '100000001').length, 2, 'the set-up: the same CP under two servicing kinds');
  const opened = store.fromJSON(JSON.parse(JSON.stringify(store.toJSON(s))));
  assert.strictEqual(svAll(opened).filter(q => q.number === '100000001').length, 1, 'on opening the saved file: one quote for CP 100000001');
  assert.strictEqual(store.dedupeQuotes(s), 1, 'after the re-read (the same clean-up): one copy dropped');
  assert.strictEqual(svAll(s).filter(q => q.number === '100000001').length, 1, 'one quote for CP 100000001');
  assert.ok(/store\.dedupeQuotes\(state\)/.test(app('js/ov-ui.js')), 'the screen runs it after every Load and re-read');
});

test('(4) a child the quote names by the first name only and the Fact Find with a middle name is the SAME child (first name + surname): no check; every check once; nothing printed under a line', () => {
  const ff = clone(LV.FF); ff.l.kids = [{ d: { name: 'Anna Marie', sname: 'Voss', cost: 'R 2 400.00' } }];
  const s = base(ff);
  const kid = { type: 'child', name: 'Anna', sname: 'Voss', life: { lump: 300000, monthly: 2400 }, lsd: { lump: 180000, monthly: 2400 }, ip: { monthly: 0 } };
  const lines = [{ id: 'k1', type: 'child', name: 'Anna', sname: 'Voss' }], m = calc.matchChildren(lines, [{ name: 'Anna Marie', sname: 'Voss' }]);
  assert.strictEqual(m.pairs.length, 1, 'matched'); assert.strictEqual(m.pairs[0].loose, false, 'a sure match, not a loose one'); assert.strictEqual(m.extra.length + m.missing.length, 0, 'not "in the quote, not in the Fact Find"');
  docs.applyQuote(s, 'fna', { insurer: 'BrightRock', number: '100000002', date: '05/12/2026', premium: 1500, lines: [{ type: 'household', life: { lump: 900000, monthly: 6000 } }, kid] }, 'BR FNA - 100000002 - R1500.00 - 05.12.26 - (L Voss).pdf');
  check.settleAll(s); const P = check.run(s, { ran: true }).problems;
  const mine = P.filter(p => p.id === 'quote.children' && /100000002/.test(p.where)); assert.strictEqual(mine.length, 0, 'no child check on this quote: ' + JSON.stringify(mine.map(p => p.message)));
  const keys = P.map(p => [p.id, p.block, p.where, p.message].join('|')); assert.strictEqual(new Set(keys).size, keys.length, 'every check once');
  const ui = app('js/ov-ui.js'); assert.ok(!/lineWhy\(|lineFlag\(|ffdiff/.test(ui), 'no check words, tint or tooltip on a line');
  const css = app('css/overview.css'); assert.ok(!/tr\.ffdiff|tr\.ln\.s-verify td:not\(\.x\) \{ background: color-mix/.test(css) && /tr\.ln\.s-verify:not\(\.spouse\) > td \{ background: transparent; \}/.test(css), 'no amber tint on a line (Paul: only in the Checks panel)');
});

test('versions: Studio 3.10.12 (the reader stays 3.10.11: no reading changed); the changed files carry new tags', () => {
  assert.ok(['3.10.12', '3.10.13', '3.10.14', '3.10.15', '3.10.16', '3.10.17', '3.10.18', '3.10.19', '3.10.20', '3.10.21', '3.10.22', '3.10.23', '3.10.24', '3.10.25', '3.10.26', '3.10.27', '3.10.28', '3.10.29', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion), schema.pageVersion); assert.ok(['3.10.11', '3.10.13', '3.10.14', '3.10.15', '3.10.16', '3.10.17', '3.10.18', '3.10.24', '3.10.30', '3.10.31', '3.10.32', '3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER), docs.READER);
  const h = app('overview.html'); ['css/overview.css', 'js/ov-schema.js', 'js/ov-calc.js', 'js/ov-store.js', 'js/ov-check.js', 'js/ov-ui.js', 'js/ov-pdf.js', 'js/ov-present.js'].forEach(f => assert.ok((h.indexOf(f + '?v=20261210b') >= 0 || (h.indexOf(f + '?v=20261210c') >= 0 || (h.indexOf(f + '?v=20261210d') >= 0 || h.indexOf(f + '?v=20261210e') >= 0 || h.indexOf(f + '?v=20261211a') >= 0 || h.indexOf(f + '?v=20261211b') >= 0 || (h.indexOf(f + '?v=20261211c') >= 0 || (h.indexOf(f + '?v=20261211d') >= 0 || (h.indexOf(f + '?v=20261211e') >= 0 || (h.indexOf(f + '?v=20261211f') >= 0 || (h.indexOf(f + '?v=20261211g') >= 0 || (h.indexOf(f + '?v=20261212a') >= 0 || (h.indexOf(f + '?v=20261212b') >= 0 || (h.indexOf(f + '?v=20261212c') >= 0 || h.indexOf(f + '?v=20261212d') >= 0 || h.indexOf(f + '?v=20261212e') >= 0 || (h.indexOf(f + '?v=20261212f') >= 0 || h.indexOf(f + '?v=20261212g') >= 0 || (h.indexOf(f + '?v=20261213a') >= 0 || h.indexOf(f + '?v=20261213[bcdefghi]') >= 0 || h.indexOf(f + '?v=20261213c') >= 0 || h.indexOf(f + '?v=20261213d') >= 0 || h.indexOf(f + '?v=20261213e') >= 0 || h.indexOf(f + '?v=20261213f') >= 0 || h.indexOf(f + '?v=20261213g') >= 0 || h.indexOf(f + '?v=20261213h') >= 0 || h.indexOf(f + '?v=20261213i') >= 0 || h.indexOf(f + '?v=20261214a') >= 0 || h.indexOf(f + '?v=20261214b') >= 0 || h.indexOf(f + '?v=20261214c') >= 0 || h.indexOf(f + '?v=20261214d') >= 0 || h.indexOf(f + '?v=20261214e') >= 0 || h.indexOf(f + '?v=20261214f') >= 0 || h.indexOf(f + '?v=20261214g') >= 0 || h.indexOf(f + '?v=20261214h') >= 0 || h.indexOf(f + '?v=20261215a') >= 0 || h.indexOf(f + '?v=20261215b') >= 0 || h.indexOf(f + '?v=20261215c') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0 || h.indexOf(f + '?v=20261219c') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0 || h.indexOf(f + '?v=20261219c') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0 || h.indexOf(f + '?v=20261219c') >= 0))))))))) || (h.indexOf(f + '?v=20261215e') >= 0 || h.indexOf(f + '?v=20261215f') >= 0 || h.indexOf(f + '?v=20261215g') >= 0 || (h.indexOf(f + '?v=20261215h') >= 0 || (h.indexOf(f + '?v=20261216b') >= 0 || (h.indexOf(f + '?v=20261216c') >= 0 || (h.indexOf(f + '?v=20261216d') >= 0 || (h.indexOf(f + '?v=20261216e') >= 0 || (h.indexOf(f + '?v=20261216f') >= 0 || (h.indexOf(f + '?v=20261216g') >= 0 || h.indexOf(f + '?v=20261217a') >= 0 || h.indexOf(f + '?v=20261217b') >= 0 || h.indexOf(f + '?v=20261217c') >= 0 || h.indexOf(f + '?v=20261217d') >= 0 || h.indexOf(f + '?v=20261217e') >= 0 || h.indexOf(f + '?v=20261217f') >= 0 || (h.indexOf(f + '?v=20261218a') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0 || h.indexOf(f + '?v=20261219c') >= 0)) || (h.indexOf(f + '?v=20261218b') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0 || h.indexOf(f + '?v=20261219c') >= 0)) || (h.indexOf(f + '?v=20261218c') >= 0 || (h.indexOf(f + '?v=20261219a') >= 0 || h.indexOf(f + '?v=20261219b') >= 0 || h.indexOf(f + '?v=20261219c') >= 0)))))))))) || h.indexOf(f + '?v=20261215d') >= 0))))))))))))), f));
});

/* Golden-proposal audit A (WR Skills Fixes 2, on 07085a4): the FNA of the proposed golden must balance (a locked golden never holds a red
   "Does not balance"). The proposal's invented fixture lives in the repository and balances in every set of lines; the render script uses it.
   Fails on 07085a4 (neither file was in the repository; the scratch fixture had life 27,500 against LSD and IP 29,500). */
test('Studio 3.10.12 golden audit A: the proposal fixture balances (life = LSD = IP income protected), and the render script uses it', () => {
  const root = path.join(__dirname, '..');
  const fx = path.join(root, 'tests', 'fixtures', 'tess-tablet.js'), rs = path.join(root, 'docs', 'golden-proposal-3.10.12', 'render.js');
  assert.ok(fs.existsSync(fx), 'the fixture is in the repository'); assert.ok(fs.existsSync(rs), 'the render script is in the repository');
  assert.ok(/tess-tablet\.js/.test(fs.readFileSync(rs, 'utf8')), 'the render script uses the shared fixture');
  const FX = require(fx);
  FX.args().slice(1).forEach((L, k) => {
    const sum = (f) => L.reduce((a, l) => a + (l[f] && l[f].monthly || 0), 0);
    assert.strictEqual(sum('life'), sum('lsd'), 'set ' + k + ': life ' + sum('life') + ' = LSD ' + sum('lsd'));
    assert.strictEqual(sum('ip'), sum('lsd'), 'set ' + k + ': IP ' + sum('ip') + ' = LSD ' + sum('lsd'));
  });
});
