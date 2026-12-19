'use strict';
/* Client Overview Studio 3.10.57 (WR Skills Fixes 1, Paul's GO 17/12 09:59; the freeze lifted for these two items only):
   (1) CANCELLATION IN PROGRESS (Paul 09:54, WRONG data: a policy disappeared before it was cancelled): a policy whose cancellation is REQUESTED but not CONFIRMED by the insurer stays in Personal risk policies
       (card, counted in totals and premiums) with 'Cancellation in progress - fully cancelled by dd/mm/yyyy' on the Studio, the PDF and the Presentation. A policy folder whose name only says '(Cancelled)' no longer hides it; only the
       insurer's own confirmation does (a cancellation confirmation letter in the policy folder; a newer Astute status stays as 3.10.38). The date (Paul's correction 17/12 10:15): the date the policy will be FULLY cancelled: Paul's typed 'Fully cancelled by' box, else the effective / end date a cancellation document prints; never the date the request was signed or sent; else none.
       Save writes the same note on the Fact Find row (never deleted). A saved file whose policy was hidden by the folder-name rule gets it back on the next Load with one Checks line.
   (2) HEADING: 'Your Risk policies' (Paul's wording) with more than one policy, 'Your risk policy' with one.
   INVENTED client (Lee Sample) with 4 policies, invented numbers and figures only. Every test fails on the released 3.10.56 (OV_APP=<dir>/app). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.FF = { util: require(APP + '/js/util.js') };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
OV.pres = require(APP + '/js/ov-pres.js');
const { schema, calc, store, docs, check, pres } = OV;
const F = require(APP + '/js/folders.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const BR = '702233445', OM = '23456789', LIB = '55566677788', DISC = '44455566677';
const LIB_DIR = 'Lib Life - ' + LIB + ' - (Cancelled)', DISC_DIR = 'Disc Life - ' + DISC + ' - (Cancelled)';
const FFJ = {
  app: 'wr-fact-find', schema: '6.7.2',
  f: { fname: { v: 'Lee' }, sname: { v: 'Sample' }, dob: { v: '04/05/1979' }, net: { v: 'R 38 000.00' }, gross: { v: 'R 55 000.00' }, date: { v: '01/12/2026' }, has_risk: { v: 'Yes' } },
  l: { risk: [
    { d: { prov: 'BrightRock', spend: 'R 1 800.00', broker: 'Paul K', notes: 'Policy ' + BR } },
    { d: { prov: 'Old Mutual', spend: 'R 650.00', broker: 'Paul K', notes: 'Greenlight ' + OM } },
    { d: { prov: 'Liberty', spend: 'R 420.00', broker: 'Paul K', notes: 'Lifestyle Protector ' + LIB } },
    { d: { prov: 'Discovery', spend: 'R 310.00', broker: 'Paul K', notes: 'Life Plan ' + DISC } }
  ] }
};
const FILE = 'Fact Find (Audio to Text) - 01.12.26 - (Lee Sample).json';
function lee() {
  const s = store.blank(); s.header.overviewDate = '01/12/2026'; s.header.meetingDate = '01/12/2026';
  store.fillFromFactFind(s, JSON.stringify(FFJ), FILE);
  return s;
}
const live = s => calc.active(s.blocks.policies.items);
const of = (s, re) => live(s).filter(i => re.test(i.insurer || ''))[0];
const ids = (s, id) => check.run(s).problems.filter(p => p.id === id);
function dirH(name, kids) { return { kind: 'directory', name, async *entries() { for (const [n, v] of Object.entries(kids)) yield [n, typeof v === 'string' ? { kind: 'file', name: n } : dirH(n, v)]; } }; }
const tree = (libKids) => dirH('Sample, Lee', {
  ['BR Personal Covers - ' + BR]: { ['BR Policy Schedule - ' + BR + ' - 01.06.26.pdf']: 'x' },
  ['OM Greenlight - ' + OM]: { ['OM Greenlight Policy Schedule - ' + OM + ' - 15.04.25.pdf']: 'x' },
  [LIB_DIR]: Object.assign({ ['Lib Policy Schedule - ' + LIB + ' - 01.02.24.pdf']: 'x' }, libKids || {}),
  [DISC_DIR]: { ['Disc Policy Schedule - ' + DISC + ' - 01.03.23.pdf']: 'x', ['Disc Cancellation Confirmation - ' + DISC + ' - 20.11.26.pdf']: 'x' }
});
const scanOf = kids => F.policyScan({ handle: tree(kids), parts: ['Sample, Lee'] }, { ms: 5000 });

test('(1) the folder scan: a "(Cancelled)" folder with no confirmation is a LIVE policy folder, cancellation in progress; the one with the insurer\'s confirmation letter is not live', async () => {
  const scan = await scanOf();
  const lg = scan.groups.filter(g => g.name === LIB_DIR)[0];
  assert.ok(lg, 'the Liberty folder is read like a live policy folder');
  assert.ok(lg.cancelling && lg.cancelling.folder === LIB_DIR && !lg.cancelling.ends && !lg.cancelling.files.length, 'marked cancelling, no date (no cancellation document)');
  assert.ok(!scan.notLive.some(x => x.name === LIB_DIR), 'never listed as not live');
  assert.ok(scan.notLive.some(x => x.name === DISC_DIR && /Confirmation/.test(x.cancelLetter || '')), 'the Discovery folder with the insurer\'s confirmation is not live, with its letter');
  assert.ok(!scan.groups.some(g => g.name === DISC_DIR), 'and has no group');
  assert.ok(scan.groups.some(g => g.name === 'BR Personal Covers - ' + BR) && scan.groups.some(g => g.name === 'OM Greenlight - ' + OM), 'the two ordinary policies');
});

test('(1) the date is when the policy will be FULLY cancelled: read only after words that say when it ends; a request with only a signing date gives no date; a signed letter is a request', async () => {
  const scan = await scanOf({ ['Lib Cancellation Request - ' + LIB + ' - 12.11.26 - signed.pdf']: 'x' });
  const lg = scan.groups.filter(g => g.name === LIB_DIR)[0];
  assert.ok(lg && lg.cancelling && /Cancellation Request/.test(lg.cancelling.request) && !lg.cancelling.ends && !('since' in lg.cancelling), 'the request is named; its file-name (signing) date is never the date');
  assert.ok(lg.cancelling.files.length === 1 && lg.cancelling.files[0].handle, 'its file is kept (with its handle) to be read on Load');
  assert.strictEqual(calc.cancelEnd('I, the policyholder, request the cancellation of policy ' + LIB + '. Signed at Midrand on 12/11/2026. Date: 12/11/2026'), '', 'a request with only a signing date gives no date');
  assert.strictEqual(calc.cancelEnd('Request to cancel. Date signed: 12 November 2026'), '', 'nor a "date signed"');
  assert.strictEqual(calc.cancelEnd('Signed 12/11/2026. The policy will be cancelled with effect from 31 December 2026.'), '31/12/2026', 'an effective date is taken, the signing date is not');
  assert.strictEqual(calc.cancelEnd('Effective date of cancellation: 2026-12-31'), '31/12/2026');
  assert.strictEqual(calc.cancelEnd('Cancellation date 31.12.26'), '31/12/2026');
  assert.strictEqual(F.cancelConfirms('Disc Cancellation Confirmation - ' + DISC + ' - 20.11.26.pdf'), true);
  assert.strictEqual(F.cancelConfirms('Lib Cancellation Letter - ' + LIB + ' - 05.10.26 - signed.pdf'), false, 'signed by the client: a request');
  assert.strictEqual(F.cancelConfirms('Request to cancel policy ' + LIB + '.pdf'), false);
  assert.strictEqual(F.cancelConfirms('Policy cancelled - ' + LIB + ' - 30.11.26.pdf'), true, 'the insurer says it is cancelled');
});

test('(1) on Load the Liberty policy keeps its card, is counted, and says "Cancellation in progress"; Paul\'s typed date wins', async () => {
  const s = lee(), scan = await scanOf({ ['Lib Cancellation Request - ' + LIB + ' - 12.11.26 - signed.pdf']: 'x' });
  const lib = of(s, /liberty/i); assert.ok(lib, 'the Fact Find row is an item');
  const marked = docs.cancellingSources(s, scan.groups.filter(g => g.cancelling));
  assert.deepStrictEqual(marked, [lib], 'only the Liberty policy is marked');
  assert.ok(live(s).includes(lib) && !lib.removed, 'card shown');
  assert.ok(calc.policies(s).some(e => e.item === lib), 'counted with the policies');
  assert.strictEqual(calc.cancelText(lib), 'Cancellation in progress', 'the request prints only its signing date: no date');
  const cg = scan.groups.filter(g => g.cancelling)[0]; cg.cancelling.ends = '28/02/2027';          // what the Load reads from a document that prints 'with effect from 28 February 2027'
  docs.cancellingSources(s, scan.groups.filter(g => g.cancelling));
  assert.strictEqual(calc.cancelText(lib), 'Cancellation in progress - fully cancelled by 28/02/2027', 'the document\'s effective date');
  lib.cancelling.fullBy = '31/12/2026';
  assert.strictEqual(calc.cancelText(lib), 'Cancellation in progress - fully cancelled by 31/12/2026', 'the typed date wins');
  docs.cancellingSources(s, scan.groups.filter(g => g.cancelling));
  assert.strictEqual(lib.cancelling.fullBy, '31/12/2026', 'a second Load keeps the typed date');
  assert.strictEqual(calc.cancelText(of(s, /brightrock/i)), '', 'an ordinary policy has no note');
});

test('(1) a saved file whose policy 3.10.52 / 3.10.53 hid by the folder name alone comes back on the next Load, with ONE amber Checks line; a confirmation letter keeps it hidden', () => {
  const s = lee(), lib = of(s, /liberty/i), disc = of(s, /discovery/i);
  lib.removed = true; lib.folderNotLive = { folder: LIB_DIR, status: 'cancelled', letter: '', date: '16/12/2026' };
  disc.removed = true; disc.folderNotLive = { folder: DISC_DIR, status: 'cancelled', letter: 'Disc Cancellation Confirmation - ' + DISC + ' - 20.11.26.pdf', date: '16/12/2026' };
  const back = docs.cancelBack(s);
  assert.deepStrictEqual(back, [lib], 'only the folder-name one comes back');
  assert.ok(!lib.removed && !lib.folderNotLive && lib.cancelling && lib.cancelling.folder === LIB_DIR, 'shown, cancelling');
  assert.ok(disc.removed, 'the confirmed one stays hidden');
  const p = ids(s, 'guard.cancelback'); assert.strictEqual(p.length, 1, 'one Checks line'); assert.strictEqual(p[0].severity, 'amber');
  assert.ok(calc.policies(s).some(e => e.item === lib) && !calc.policies(s).some(e => e.item === disc), 'counted / not counted');
});

test('(1) Save writes ONE "Cancellation in progress" note on the Fact Find row (never deleted), replacing the old "Not live" line; a second Save adds nothing', () => {
  const s = lee(), lib = of(s, /liberty/i);
  const old = JSON.parse(JSON.stringify(FFJ)); old.l.risk[2].d.notes += '\nNot live: policy folder \u2018' + LIB_DIR + '\u2019 (cancelled) - remove this row when confirmed.';
  lib.cancelling = { folder: LIB_DIR, request: '', ends: '', fullBy: '31/12/2026' };
  const r = store.ffWriteBack(s, JSON.stringify(old), '17/12/2026'), j = JSON.parse(r.text || JSON.stringify(old));
  assert.strictEqual(j.l.risk.length, 4, 'the row is never deleted');
  const n = j.l.risk[2].d.notes;
  assert.match(n, /Cancellation in progress - fully cancelled by 31\/12\/2026/);
  assert.ok(!/^Not live: policy folder/m.test(n), 'the old not-live line is replaced');
  const r2 = store.ffWriteBack(s, r.text, '17/12/2026'), j2 = JSON.parse(r2.text || r.text);
  assert.strictEqual(j2.l.risk[2].d.notes.split('\n').filter(l => /Cancellation in progress/.test(l)).length, 1, 'one note');
});

test('(1) the note on the Studio card (badge, date box), in the PDF and in the Presentation', () => {
  const ui = app('js/ov-ui.js'), pdf = app('js/ov-pdf.js'), pr = app('js/ov-present.js');
  assert.match(ui, /function cancelNote\(e\)/); assert.match(ui, /pendNote\(e\) \+ cancelNote\(e\) \+ polNote\(e, ri\)/);
  assert.match(ui, /Fully cancelled by ' \+ inp\('blocks\.policies\.items\.' \+ at \+ '\.cancelling\.fullBy'/, 'the typed Fully cancelled by box');
  assert.match(pdf, /var ct = calc\.cancelText\(e\.item\); if \(ct\) out\.push\(mk\(ct, true\)\)/, 'the PDF prints it in red under the policy');
  assert.ok((pr.match(/calc\.cancelText\(/g) || []).length >= 3, 'the Presentation: the policy row and the policy\'s own tab');
});

test('(2) the heading: "Your Risk policies" with more than one policy, "Your risk policy" with one (tab, page heading and front page card)', () => {
  const s = lee(), tab = pres.TABS.filter(t => t.id === 'policies')[0];
  assert.strictEqual(pres.tabLabel(s, tab), 'Your Risk policies');
  const one = lee(); live(one).slice(1).forEach(i => { i.removed = true; });
  assert.strictEqual(pres.tabLabel(one, tab), 'Your risk policy');
  assert.match(app('js/ov-pres.js'), /card\('policies', policiesLabel\(state\)/, 'the front page card');
  assert.match(app('js/ov-present.js'), /P\.tabLabel\(state\(\), t\)/, 'the page heading is the tab\'s label');
});

test('(3) the version and the tags: Studio 3.10.57; contract revision ttt (cancelling); no rule 49 name changes', () => {
  assert.ok(['3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion), schema.pageVersion);
  const html = app('overview.html');
  ['ov-schema.js', 'ov-calc.js', 'ov-store.js', 'ov-docs.js', 'ov-ui.js', 'ov-pres.js', 'ov-pdf.js', 'ov-present.js', 'folders.js'].forEach(f => assert.ok(html.indexOf('js/' + f + '?v=20261217a') >= 0 || html.indexOf('js/' + f + '?v=20261217b') >= 0 || html.indexOf('js/' + f + '?v=20261217c') >= 0 || html.indexOf('js/' + f + '?v=20261217d') >= 0 || html.indexOf('js/' + f + '?v=20261217e') >= 0 || html.indexOf('js/' + f + '?v=20261217f') >= 0 || (html.indexOf('js/' + f + '?v=20261218a') >= 0 || (html.indexOf('js/' + f + '?v=20261219a') >= 0 || html.indexOf('js/' + f + '?v=20261219b') >= 0 || html.indexOf('js/' + f + '?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '?v=20261218b') >= 0 || (html.indexOf('js/' + f + '?v=20261219a') >= 0 || html.indexOf('js/' + f + '?v=20261219b') >= 0 || html.indexOf('js/' + f + '?v=20261219c') >= 0)) || (html.indexOf('js/' + f + '?v=20261218c') >= 0 || (html.indexOf('js/' + f + '?v=20261219a') >= 0 || html.indexOf('js/' + f + '?v=20261219b') >= 0 || html.indexOf('js/' + f + '?v=20261219c') >= 0)), f));
  ['index.html', 'short-risk.html', 'capture-sheet.html'].forEach(p => assert.ok((app(p).indexOf('js/folders.js?v=20261217a') >= 0 || app(p).indexOf('js/folders.js?v=20261219a') >= 0), p));
  assert.ok(html.indexOf('css/overview.css?v=20261217a') >= 0 || html.indexOf('css/overview.css?v=20261217d') >= 0 || html.indexOf('css/overview.css?v=20261217e') >= 0 || html.indexOf('css/overview.css?v=20261217f') >= 0 || (html.indexOf('css/overview.css?v=20261218a') >= 0 || html.indexOf('css/overview.css?v=20261219a') >= 0) || (html.indexOf('css/overview.css?v=20261218b') >= 0 || html.indexOf('css/overview.css?v=20261219a') >= 0) || (html.indexOf('css/overview.css?v=20261218c') >= 0 || html.indexOf('css/overview.css?v=20261219a') >= 0));
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'docs', 'OVERVIEW-DATA-CONTRACT.md'), 'utf8'), /revision ttt[\s\S]{0,400}cancelling/i);
  ['state', 'fileName', 'dirty', 'linkedFactFind'].forEach(k => assert.ok(new RegExp('\\b' + k + '\\b').test(app('js/ov-ui.js')), k));
});
