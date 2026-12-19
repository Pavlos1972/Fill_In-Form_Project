'use strict';
/* Client Overview Studio 3.10.33 (Paul's YES 13/12 15:41, relayed by the Fix Skills chat): 3.10.32 item 10 switched back ON: after a verified Save the older overview JSON of the same client and review year in that
   folder is deleted, and the Save message says so (3.10.32 shipped it OFF under rule 45). Fails on 3.10.32 (OV_APP=<dir>/app). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
global.FF = { util: require(APP + '/js/util.js') };
const schema = require(APP + '/js/ov-schema.js'), calc = require(APP + '/js/ov-calc.js'), store = require(APP + '/js/ov-store.js'), docs = require(APP + '/js/ov-docs.js'), check = require(APP + '/js/ov-check.js');
const FO = require(APP + '/js/folders.js');
const LV = require('./fixtures/lena-voss.js');
const OV = { schema, calc, store, docs, check };
const clone = x => JSON.parse(JSON.stringify(x));
const reopen = s => store.fromJSON(store.toJSON(s));
const other = (s, k) => s.blocks.other.items.filter(x => x.key === k)[0];
const ids = (s, id) => check.run(s).problems.filter(p => p.id === id);

test('(a) 3.10.33: one overview JSON per review is ON again (Paul\'s yes): Save calls oneOverview after a verified write and says what was removed', () => {
  const ui = app('js/ov-ui.js');
  assert.match(ui, /var ONE_OVERVIEW_ON = true;/);
  assert.match(ui, /if \(ONE_OVERVIEW_ON && !forceAs && v === 'ok' && h && FU && FU\.oneOverview\) return FU\.oneOverview\(/, 'only after the verified write (v === ok)');
  assert.match(ui, /The older copy ' \+ gone\.join\(', '\) \+ ' of this review was removed/, 'the Save message says so');
});
test('3.10.33: the page version and the tags; the reader stays 3.10.32', () => {
  assert.ok(['3.10.33', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion)); assert.ok(['3.10.32', '3.10.34', '3.10.35', '3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49'].includes(docs.READER));
  ['ov-schema', 'ov-ui', 'ov-docs', 'ov-store', 'folders'].forEach(f => assert.match(app('overview.html'), new RegExp('/' + f + '\\.js\\?v=(?:20261213[defghi]|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)'), f));
});

/* ---------- (b) repair of files saved before 3.10.32 ---------- */
test('(b) a file saved before 3.10.32 with a legacy plan made only from the Fact Find\'s PRESET is repaired on opening (company and client text cleared, ONE amber check); a real plan stays', () => {
  const s = LV.build(OV, clone(LV.FF)), lg = other(s, 'legacy');
  Object.assign(lg, { company: 'Capital Legacy', note: 'Has a legacy protection plan (Fact Find 01/12)', st: 'ff', src: { kind: 'factfind', file: LV.FILE }, clientText: 'You have a Capital Legacy plan.', clientTextApproved: true });
  const o = reopen(s), b = other(o, 'legacy');
  assert.strictEqual(b.company, ''); assert.ok(!b.clientText && !b.clientTextApproved); assert.strictEqual(ids(o, 'guard.legacy').length, 1);
  const t = LV.build(OV, clone(LV.FF)), lt = other(t, 'legacy'); Object.assign(lt, { company: 'Capital Legacy', policyNo: 'CL7712345', st: 'verify', src: { kind: 'schedule', file: 'CL Welcome Letter.pdf' } });
  assert.strictEqual(other(reopen(t), 'legacy').company, 'Capital Legacy', 'a plan with its own number and document stays');
});
test('(b) a Will saved as "Other provider" takes the Fact Find\'s typed name (on opening when the saved Fact Find has it, after a Load otherwise); never the words "Other provider"', () => {
  const ff = clone(LV.FF); ff.f.will = { v: 'Yes' }; ff.f.will_where = { v: 'Other provider' }; ff.f.will_where_other = { v: 'Harbour Trust Wills' };
  const s = LV.build(OV, ff), w = other(s, 'will'); w.company = 'Other provider'; w.note = 'Has a will; held with Other provider';
  const o = reopen(s), b = other(o, 'will'); assert.strictEqual(b.company, 'Harbour Trust Wills'); assert.doesNotMatch(b.note, /Other provider/);
  const s2 = LV.build(OV, clone(LV.FF)), w2 = other(s2, 'will'); w2.company = 'Other provider'; s2.factFind.facts.other.will.where = 'Other provider';
  const o2 = reopen(s2); assert.strictEqual(other(o2, 'will').company, ''); assert.match(ids(o2, 'guard.will')[0].message, /Load again/);
});

/* ---------- (c) the Studio's own PDF is never a source overview ---------- */
test('(c) the Studio\'s own exported PDF "WR Overview - (Surname, Name) - updated dd.mm.yy.pdf" is never listed or ticked as a classic overview; Sitamah\'s classic PDF / .xlsx still are', async () => {
  assert.strictEqual(docs.classify('WR Overview - (Voss, Lena) - updated 13.12.26.pdf', 'Voss, Lena \\ 1. Overview \\ 2026'), null);
  assert.strictEqual(docs.classify('WR Overview - 20.11.25 - (Voss, Lena).pdf', 'Voss, Lena \\ 1. Overview \\ 2025').block, 'oldfig');
  class Fh { constructor(n) { this.kind = 'file'; this.name = n; } }
  class Dh { constructor(n) { this.kind = 'directory'; this.name = n; this.kids = new Map(); }
    async getDirectoryHandle(n, o) { let k = this.kids.get(n); if (!k && o && o.create) { k = new Dh(n); this.kids.set(n, k); } if (!k) { const e = new Error('nf'); e.name = 'NotFoundError'; throw e; } return k; }
    add(n) { this.kids.set(n, new Fh(n)); }
    async *entries() { for (const [n, k] of this.kids) yield [n, k]; } async *values() { for (const k of this.kids.values()) yield k; } }
  const c = new Dh('Voss, Lena'), y = await (await c.getDirectoryHandle('1. Overview', { create: true })).getDirectoryHandle('2026', { create: true });
  y.add('WR Overview - (Voss, Lena) - updated 13.12.26.pdf'); y.add('WR Overview - 04.12.26 - (Voss, Lena).pdf');
  const out = await FO.clientDocuments({ handle: c, parts: ['Voss, Lena'] }), names = out.map(x => x.name);
  assert.ok(names.includes('WR Overview - 04.12.26 - (Voss, Lena).pdf'), names.join()); assert.ok(!names.includes('WR Overview - (Voss, Lena) - updated 13.12.26.pdf'), names.join());
});
