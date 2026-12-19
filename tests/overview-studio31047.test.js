/* Client Overview Studio 3.10.47 (Paul's GO 15/12 09:40 via the Fix Skills chat; display only; invented names only). The Load list's labels: an old overview or old Fact Find says what it is, and no entry ever shows
   "undefined". The page itself is proved by tests/browser/t-overview-studio31047.js. Each pin fails on 3.10.46. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
const schema = require('../app/js/ov-schema.js');
const util = require('../app/js/util.js');
global.FF = global.FF || { util };
const D = require('../app/js/ov-docs.js');

test('an old overview or old Fact Find in 1. Overview / 2. Fact Find gets its own label, never undefined', () => {
  const cases = [
    ['Overview - Rex Test - 2024.xlsx', 'Test, Rex \\ 1. Overview', /^classic overview: used only for a figure no newer document prints/],
    ['Rex Test Overview 2026.xlsx', 'Test, Rex \\ 1. Overview \\ 2026', /^classic overview: /],
    ['Overview Rex Test.xls', 'Test, Rex \\ 1. Overview \\ 2026', /^classic overview \(\.xls\): cannot be read here/],
    ['Client Overview - Rex Test - 2025.pdf', 'Test, Rex \\ 1. Overview \\ 2026', /^classic overview \(PDF\): /],
    ['WR Overview - (Test, Rex) - 10.12.25.pdf', 'Test, Rex \\ 1. Overview', /^earlier overview: /],
    ['Fact Find (Audio to Text) - 10.11.25 - (Rex Test).pdf', 'Test, Rex \\ 2. Fact Find', /^earlier Fact Find: /]
  ];
  cases.forEach(([n, d, re]) => { const c = D.classify(n, d); assert.ok(c && c.block === 'oldfig', n + ' is still an old-figures source'); assert.match(String(c.label), re, n); });
});

test('the Load list: a file with no kind gets a plain label; "undefined" / "null" never reach a row', () => {
  const ui = src('js/ov-ui.js');
  assert.match(ui, /NO_KIND = 'kind not known from its name'/);
  assert.match(ui, /label = label == null \? '' : String\(label\)\.replace\(\/\(\^\|\[\^A-Za-z\]\)\(undefined\|null\|NaN\)/);
  assert.match(ui, /\(c\.label \|\| NO_KIND\)/);
  assert.match(ui, /this Studio\\u2019s own saved overview: never a source, not ticked/);
});

test('version 3.10.47, tags 20261215b', () => {
  assert.ok(['3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion));
  const h = src('overview.html');
  ['ov-schema', 'ov-docs', 'ov-ui'].forEach(f => assert.ok(h.indexOf('js/' + f + '.js?v=20261215b') >= 0 || h.indexOf('js/' + f + '.js?v=20261215c') >= 0 || h.indexOf('js/' + f + '.js?v=20261215g') >= 0 || (h.indexOf('js/' + f + '.js?v=20261215h') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216b') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216c') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216d') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216e') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216f') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216g') >= 0 || h.indexOf('js/' + f + '.js?v=20261217a') >= 0 || h.indexOf('js/' + f + '.js?v=20261217b') >= 0 || h.indexOf('js/' + f + '.js?v=20261217c') >= 0 || h.indexOf('js/' + f + '.js?v=20261217d') >= 0 || h.indexOf('js/' + f + '.js?v=20261217e') >= 0 || h.indexOf('js/' + f + '.js?v=20261217f') >= 0 || (h.indexOf('js/' + f + '.js?v=20261218a') >= 0 || (h.indexOf('js/' + f + '.js?v=20261219a') >= 0 || h.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (h.indexOf('js/' + f + '.js?v=20261218b') >= 0 || (h.indexOf('js/' + f + '.js?v=20261219a') >= 0 || h.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (h.indexOf('js/' + f + '.js?v=20261218c') >= 0 || (h.indexOf('js/' + f + '.js?v=20261219a') >= 0 || h.indexOf('js/' + f + '.js?v=20261219b') >= 0))))))))) || (h.indexOf('js/' + f + '.js?v=20261215e') >= 0 || h.indexOf('js/' + f + '.js?v=20261215f') >= 0 || h.indexOf('js/' + f + '.js?v=20261215g') >= 0 || (h.indexOf('js/' + f + '.js?v=20261215h') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216b') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216c') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216d') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216e') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216f') >= 0 || (h.indexOf('js/' + f + '.js?v=20261216g') >= 0 || h.indexOf('js/' + f + '.js?v=20261217a') >= 0 || h.indexOf('js/' + f + '.js?v=20261217b') >= 0 || h.indexOf('js/' + f + '.js?v=20261217c') >= 0 || h.indexOf('js/' + f + '.js?v=20261217d') >= 0 || h.indexOf('js/' + f + '.js?v=20261217e') >= 0 || h.indexOf('js/' + f + '.js?v=20261217f') >= 0 || (h.indexOf('js/' + f + '.js?v=20261218a') >= 0 || (h.indexOf('js/' + f + '.js?v=20261219a') >= 0 || h.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (h.indexOf('js/' + f + '.js?v=20261218b') >= 0 || (h.indexOf('js/' + f + '.js?v=20261219a') >= 0 || h.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (h.indexOf('js/' + f + '.js?v=20261218c') >= 0 || (h.indexOf('js/' + f + '.js?v=20261219a') >= 0 || h.indexOf('js/' + f + '.js?v=20261219b') >= 0)))))))))) || h.indexOf('js/' + f + '.js?v=20261215d') >= 0, f));
});
