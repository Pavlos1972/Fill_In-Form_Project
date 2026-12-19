'use strict';
/* Client Overview Studio 3.10.53, a FREEZE FIX (WR Skills Fixes 1, Paul's yes 16/12 15:07; WRONG data from a real review client). Three items:
   (1) the Fact Find row of a cancelled Liberty policy was removed, but the newest Astute (printed BEFORE the cancellation) still listed it: rule 49 added it back as a current policy, and Save would have written it into the
       Fact Find. Now the 3.10.52 not-live folder rule applies to EVERY source: a policy whose own folder is not live (its name, or its cancellation letter) is never a card, never counted, never written into the Fact Find; one
       Checks line names the folder; the next Load never adds it back.
   (2) rule 19 declined a reduced quote the insurer issued AFTER the client signed: now it declines only quotes dated on or before the signed one; a quote dated after it stays Pending (and one an earlier version declined by
       itself is Pending again on the next Load; never one Paul decided).
   (3) a typed 'Why this quote' on every quote (saved as `why`, printed under the quote, shown in the Presentation) and the quote's printed effective date ('Date the policy changes will take effect') as its start,
       shown beside its premium ('Starts 01/02/2027').
   INVENTED client (Pat Example), numbers and figures only. Every test fails on the released 3.10.52 (OV_APP=<dir>/app). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
global.FF = { util: require(APP + '/js/util.js') };
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const { calc, store, docs, check } = OV;
const F = require(APP + '/js/folders.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const BR = '701234567', LIB = '98765432100', CPA = '111222333', CPB = '222333444', CPC = '444555666';
/* the Liberty row was removed from the Fact Find */
const FFJ = {
  app: 'wr-fact-find', schema: '6.7.2',
  f: { fname: { v: 'Pat' }, sname: { v: 'Example' }, dob: { v: '02/03/1980' }, net: { v: 'R 40 000.00' }, gross: { v: 'R 60 000.00' }, date: { v: '01/12/2026' }, has_risk: { v: 'Yes' } },
  l: { risk: [{ d: { prov: 'BrightRock', spend: 'R 2 400.00', broker: 'Paul K', notes: 'Policy ' + BR } }] }
};
const FILE = 'Fact Find (Audio to Text) - 01.12.26 - (Pat Example).json';
function pat() {
  const s = store.blank(); s.header.overviewDate = '01/12/2026'; s.header.meetingDate = '01/12/2026';
  store.fillFromFactFind(s, JSON.stringify(FFJ), FILE);
  return s;
}
const live = s => calc.active(s.blocks.policies.items);
const libOf = s => s.blocks.policies.items.filter(i => /liberty/i.test(i.insurer || ''));
const ids = (s, id) => check.run(s).problems.filter(p => p.id === id);
const AST = () => ({ reportDate: '10/11/2026', investments: [], group: [], policies: [
  { insurer: 'Liberty', product: 'Universal Life', policyNo: LIB, status: 'Active', premium: 40, life: 500000, page: 4 }
] });
const CANCELLED = 'Lib Life - ' + LIB + ' - (Cancelled)';
const notLive = () => [{ name: CANCELLED, p: F.parsePolicyFolder(CANCELLED) }];

test('(1) a policy the Astute ADDS (rule 49) whose own folder is "(Cancelled)": no card, never counted, no "Not in the Fact Find" check, one Checks line naming the folder', () => {
  const s = pat();
  docs.applyAstute(s, AST(), 'Astute report - 10.11.26.pdf');
  const added = libOf(s).filter(i => !i.removed)[0];
  assert.ok(added && added.fromAstute, 'the Astute adds it first (the report was printed before the cancellation)');
  assert.strictEqual(typeof docs.notLiveSources, 'function', 'docs.notLiveSources exists');
  const marked = docs.notLiveSources(s, notLive());
  assert.deepStrictEqual(marked, [added], 'the Astute-added item is the one marked');
  assert.ok(added.removed && added.folderNotLive && added.folderNotLive.folder === CANCELLED && added.folderNotLive.status === 'cancelled');
  assert.ok(!live(s).includes(added), 'no card');
  assert.ok(!calc.riskItems(s).some(e => (e.item || e) === added), 'never counted');
  assert.strictEqual(ids(s, 'astute.notff').length, 0, 'no "Not in the Fact Find - add it there too"');
  const nl = ids(s, 'guard.notlive'); assert.strictEqual(nl.length, 1, 'one Checks line');
  assert.match(JSON.stringify(nl[0]), /Lib Life - 98765432100 - \(Cancelled\)/, 'it names the folder');
});

test('(1) Save never writes it into the Fact Find, and the next Load (the same Astute again) never adds it back', () => {
  const s = pat();
  docs.applyAstute(s, AST(), 'Astute report - 10.11.26.pdf');
  docs.notLiveSources(s, notLive());
  const r = store.ffWriteBack(s, JSON.stringify(FFJ), '16/12/2026'), j = JSON.parse(r.text || JSON.stringify(FFJ));
  assert.strictEqual(j.l.risk.length, 1, 'no Liberty row written');
  assert.ok(!JSON.stringify(j).includes(LIB), 'the number is not in the Fact Find');
  const o = store.fromJSON(store.toJSON(s));
  docs.applyAstute(o, AST(), 'Astute report - 10.11.26.pdf');
  assert.strictEqual(libOf(o).filter(i => !i.removed).length, 0, 'not added back on the next Load');
  assert.strictEqual(libOf(o).length, 1, 'no second (removed) copy piles up');
});

test('(1) the cancellation letter in a live-named folder counts the same; Paul\'s own typed status keeps the item; another insurer\'s number is untouched', () => {
  const s = pat();
  docs.applyAstute(s, AST(), 'Astute report - 10.11.26.pdf');
  const it = libOf(s).filter(i => !i.removed)[0];
  const fo = { name: 'Lib Life - ' + LIB, p: Object.assign(F.parsePolicyFolder('Lib Life - ' + LIB), { status: 'cancelled' }), cancelLetter: 'Lib Cancellation Letter - ' + LIB + ' - 23.11.26 - signed.pdf' };
  const s2 = pat(); docs.applyAstute(s2, AST(), 'Astute report - 10.11.26.pdf'); const it2 = libOf(s2).filter(i => !i.removed)[0]; it2.typed = { status: 'live' };
  docs.notLiveSources(s, [fo]); docs.notLiveSources(s2, [fo]);
  assert.ok(it.removed && it.folderNotLive.letter === fo.cancelLetter, 'the letter is named');
  assert.ok(!it2.removed, 'a status Paul typed keeps it');
  const s3 = pat(); docs.applyAstute(s3, AST(), 'Astute report - 10.11.26.pdf');
  docs.notLiveSources(s3, [{ name: 'OM Greenlight - ' + LIB + ' - (Lapsed)', p: Object.assign(F.parsePolicyFolder('OM Greenlight - ' + LIB + ' - (Lapsed)'), { insurerName: 'Old Mutual' }) }]);
  assert.strictEqual(libOf(s3).filter(i => !i.removed).length, 1, 'the same digits under another insurer do not remove it');
});

test('(1) the Load runs it after the reads, over the not-live folders it found', () => {
  const ui = app('js/ov-ui.js');
  assert.ok(/notLive: res\.notLive \|\| \[\]/.test(ui), 'the not-live folders go with the files that are read');
  assert.ok(/D\.notLiveSources\(state, o\.notLive\)/.test(ui), 'and the pass runs after the reads');
});

/* the client signed reduced quote A; the anniversary raised the cover (quote B); the insurer issued reduced quote C after the signature */
function chain(s) {
  const br = live(s).filter(i => /brightrock/i.test(i.insurer || ''))[0]; br.policyNo = BR;
  const on = { id: br.id, insurer: 'BrightRock', number: BR };
  const mk = (kind, no, prem, date) => { const q = store.addQuote(s, kind); Object.assign(q, { insurer: 'BrightRock', number: no, premium: prem, date, onPolicy: Object.assign({}, on) }); return q; };
  const A = mk('svreduced', CPA, 2400, '20/11/2026'), B = mk('svincrease', CPB, 2800, '01/12/2026'), C = mk('svreduced', CPC, 2420, '11/12/2026');
  const D = mk('svreduced', '555666777', 2350, '18/11/2026');
  A.src = { kind: 'quote', file: 'BR Reduced Quote - ' + CPA + ' - R2400.00 - 20.11.26 - (P Example) - signed.pdf' };
  return { A, B, C, D };
}

test('(2) the signed quote declines only quotes dated on or before it: C (issued after the signature) and B stay Pending; an older competitor is Not accepted', () => {
  const s = pat(), { A, B, C, D } = chain(s);
  docs.signedCopies(s, [{ name: A.src.file, rel: ['BR Personal Covers - ' + BR, 'Quotes (Accepted)', '2026 - Servicing'] }]);
  docs.settleAccepted(s);
  assert.strictEqual(A.status, 'accepted', 'A stays Accepted');
  assert.strictEqual(C.status, 'pending', 'C waits for the client’s signature');
  assert.strictEqual(B.status, 'pending', 'B, dated after the signature too');
  assert.strictEqual(D.status, 'notaccepted', 'a competitor dated before the signed quote is declined as before');
});

test('(2) Paul accepting a quote by hand follows the same rule; a quote dated after it is never flipped', () => {
  const s = pat(), { A, C, D } = chain(s);
  const i = s.blocks.svReduced.quotes.indexOf(A);
  store.setStatus(s, 'blocks.svReduced.quotes.' + i, 'accepted');
  assert.strictEqual(C.status, 'pending'); assert.strictEqual(D.status, 'notaccepted');
});

test('(2) a quote an earlier version declined BY ITSELF although dated after the accepted one is Pending again on the next Load; one Paul declined stays declined', () => {
  const s = pat(), { A, B, C } = chain(s);
  A.status = 'accepted'; A.statusBy = 'signed';
  C.status = 'notaccepted'; C.statusBy = 'auto';
  B.status = 'notaccepted'; B.statusBy = 'person';
  docs.settleAccepted(s);
  assert.strictEqual(C.status, 'pending', 'the automatic decline is undone');
  assert.strictEqual(B.status, 'notaccepted', 'Paul’s own decision is kept');
});

test('(3b) the quote\'s printed effective date is its start, shown beside its premium; a typed start is never changed', () => {
  assert.strictEqual(typeof docs.effectiveOf, 'function', 'docs.effectiveOf exists');
  assert.strictEqual(docs.effectiveOf({ effective: '1 February 2027' }), '01/02/2027');
  assert.strictEqual(docs.effectiveOf({ text: 'Quote date 11/12/2026. Date the policy changes will take effect: 1 February 2027.' }), '01/02/2027');
  assert.strictEqual(docs.effectiveOf({ effective: null }), null);
  const s = pat(), br = live(s).filter(i => /brightrock/i.test(i.insurer || ''))[0]; br.policyNo = BR;
  const data = { insurer: 'BrightRock', number: CPC, date: '11/12/2026', premium: 2420, servicing: true, effective: '01/02/2027', lines: [{ type: 'household', life: { lump: 1000000 } }] };
  const r = docs.applyQuote(s, 'svReduced', data, 'BR Reduced Quote - ' + CPC + ' - R2420.00 - 11.12.26 - (P Example).pdf', { onPolicy: { id: br.id, insurer: 'BrightRock', number: BR } });
  const q = r.quote;
  assert.strictEqual(q.startDate, '01/02/2027');
  assert.match(calc.quoteHeading(q, s), /R2,420\.00 p\.m\. · Starts 01\/02\/2027$/, 'beside the premium');
  q.startDate = '01/03/2027';
  const r2 = docs.applyQuote(s, 'svReduced', data, 'BR Reduced Quote - ' + CPC + ' - R2420.00 - 11.12.26 - (P Example).pdf', { onPolicy: { id: br.id, insurer: 'BrightRock', number: BR } });
  assert.strictEqual(r2.quote.startDate, '01/03/2027', 'the date Paul typed stays');
  assert.match(app('js/ov-docs.js'), /EFFECTIVE DATE \(Studio 3\.10\.53\)/, 'the reading asks for it');
});

test('(3a) "Why this quote": a box on every quote card, saved on the quote (`why`), printed under the quote in the PDF and shown in the Presentation; the signed quote stays Accepted and shown', () => {
  const s = pat(), { A, C } = chain(s);
  A.status = 'accepted'; A.statusBy = 'signed';
  C.why = 'The policy anniversary raised the cover; this quote keeps the premium close to what you signed for.';
  const o = store.fromJSON(store.toJSON(s));
  const c2 = o.blocks.svReduced.quotes.filter(q => q.number === CPC)[0];
  assert.strictEqual(c2.why, C.why, 'saved and opened');
  assert.strictEqual(calc.whyText(c2), C.why);
  assert.match(app('js/ov-ui.js'), /lab\('Why this quote', '<textarea (?:data-p="' \+ p \+ '\.why"|data-whyta="' \+ p \+ '")/, 'the Studio box (3.10.59: shown with Edit and Clear, the box opens on Edit)');
  assert.match(app('js/ov-pdf.js'), /'Why this quote: ' \+ wy/, 'the PDF line under the quote');
  assert.match(app('js/ov-present.js'), /why: calc\.(whyText|clientWhy)\(q\)/, 'the Presentation');
  assert.strictEqual(o.blocks.svReduced.quotes.filter(q => q.number === CPA)[0].status, 'accepted');
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'docs', 'OVERVIEW-DATA-CONTRACT.md'), 'utf8'), /Revision sss[^\n]*`why`/, 'a contract revision names the key');
  assert.ok(['3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(OV.schema.pageVersion || OV.schema.PAGE_VERSION));
});
