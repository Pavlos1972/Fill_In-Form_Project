'use strict';
/* Client Overview Studio 3.10.36 (the Fix Skills chat 13/12, real retest of 3.10.35; WRONG data), invented data only:
   (a) three BrightRock review Cover Proposals of one policy all became the servicing FNA: the FNA (highest premium) stays, the two priced clearly below it are servicing REDUCED quotes (their own pages first; a premium safety net);
   (b) the "Quotes (Accepted)" copy (underscores) was not used on a first Load (the signed copies were matched BEFORE the quotes were read): now matched again after the reads, THAT proposal Accepted, its competitors Not accepted (rule 19);
   (c) the debt line's bank stayed blank: the bank comes with the instalment from the same document of its time, else from the current Fact Find's matched debt. Fails on 3.10.35 (OV_APP=<dir>/app). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
global.FF = { util: require(APP + '/js/util.js') };
const schema = require(APP + '/js/ov-schema.js'), calc = require(APP + '/js/ov-calc.js'), store = require(APP + '/js/ov-store.js'), docs = require(APP + '/js/ov-docs.js'), check = require(APP + '/js/ov-check.js');
const LV = require('./fixtures/lena-voss.js');
const OV = { schema, calc, store, docs, check };
const clone = x => JSON.parse(JSON.stringify(x));

const EN = '–', CURLY = '’';
const POL = 'BR Personal Covers - 700800001';
const prop = (cp, ap) => 'BrightRock ' + EN + ' Lena Voss' + (ap || CURLY) + 's Cover Proposal ' + EN + ' reference ' + cp + '.pdf';
const ACC = "BrightRock_-_Lena_Voss's_Cover_Proposal_-_reference_130000703.pdf";
const ACC_REL = [POL, 'Servicing', "Voss, Lena - (Review '25)", 'Quotes (Accepted)'];
const lines = [{ type: 'household', life: { lump: 2000000, monthly: 10000 } }];

function three(s, dates) {
  ['svShortfall', 'svReduced', 'svIncrease'].forEach(b => { s.blocks[b].quotes = []; });          // the fixture's own servicing quotes on this policy are another review's set
  const pol = s.blocks.policies.items[0], on = { id: pol.id, insurer: 'BrightRock', number: pol.policyNo };
  const read = (cp, premium, date) => docs.applyQuote(s, 'svFna', { insurer: 'BrightRock', number: cp, premium, date, lines }, prop(cp), { byPages: true, onPolicy: on }).quote;
  dates = dates || ['01/12/2025', '01/12/2025', '01/12/2025'];
  return { fna: read('130000701', 5865, dates[0]), b: read('130000702', 3933, dates[1]), c: read('130000703', 3926, dates[2]) };
}

test('(a) three Cover Proposals of one policy whose pages do not say their kind: the FNA (R5,865) stays the servicing FNA; R3,933 and R3,926 (clearly below it) are servicing REDUCED quotes, one quote each', () => {
  const s = LV.build(OV, clone(LV.FF)), q = three(s);
  assert.strictEqual(q.fna.kind, 'svfna'); assert.strictEqual(q.b.kind, 'svfna', 'all FNAs straight after reading (the name)');
  const moved = docs.proposalKinds(s);
  assert.strictEqual(moved.length, 2);
  assert.deepStrictEqual(s.blocks.svFna.quotes.filter(x => !x.removed && /^1300007/.test(x.number)).map(x => x.number), ['130000701']);
  assert.deepStrictEqual(s.blocks.svReduced.quotes.filter(x => !x.removed && /^1300007/.test(x.number)).map(x => x.number).sort(), ['130000702', '130000703']);
  assert.ok(q.b.kind === 'svreduced' && q.c.kind === 'svreduced' && q.b.servicing === true);
  assert.strictEqual(docs.proposalKinds(s).length, 0, 'once only');
});

test('(a) read again on the next Load: a proposal placed as reduced stays reduced, never a second FNA; one with the pages saying FNA is not moved by the safety net when it is the dearest', () => {
  const s = LV.build(OV, clone(LV.FF)), q = three(s); docs.proposalKinds(s);
  const pol = s.blocks.policies.items[0];
  const r = docs.applyQuote(s, 'svFna', { insurer: 'BrightRock', number: '130000702', premium: 3933, date: '01/12/2025', lines }, prop('130000702'), { byPages: true, onPolicy: { id: pol.id, insurer: 'BrightRock', number: pol.policyNo } });
  assert.strictEqual(r.quote.kind, 'svreduced');
  const all = calc.rawAll(s).filter(x => x && !x.removed && x.number === '130000702');
  assert.strictEqual(all.length, 1, 'one quote: ' + all.map(x => x.kind).join());
  docs.proposalKinds(s);
  assert.strictEqual(s.blocks.svFna.quotes.filter(x => !x.removed && /^1300007/.test(x.number)).length, 1); assert.strictEqual(q.fna.kind, 'svfna');
});

test('(a) guards: a proposal of ANOTHER date, or one priced near the FNA (within 10%), is not moved by the safety net', () => {
  const s = LV.build(OV, clone(LV.FF)), q = three(s, ['01/12/2025', '15/03/2025', '01/12/2025']);
  q.c.premium = 5600;
  docs.proposalKinds(s);
  assert.strictEqual(q.b.kind, 'svfna', 'another date'); assert.strictEqual(q.c.kind, 'svfna', 'near the FNA');
});

test('(b) the Quotes (Accepted) copy with underscores marks THAT proposal Accepted after the kinds are settled; its Pending competitors on the same policy become Not accepted (rule 19)', () => {
  const s = LV.build(OV, clone(LV.FF)); s.header.reviewYear = 2025;          // Studio 3.10.41 (Paul 15:38): the Review '25 proposals are this review's only in the 2025 review; in a later review they are History
  const q = three(s); docs.proposalKinds(s);
  docs.signedCopies(s, [{ name: ACC, rel: ACC_REL }]);
  assert.strictEqual(q.c.status, 'accepted'); assert.strictEqual(q.c.statusBy, 'signed'); assert.strictEqual(q.c.kind, 'svreduced');
  assert.strictEqual(q.fna.status, 'notaccepted'); assert.strictEqual(q.b.status, 'notaccepted');
});

test('(b) the Load matches the signed copies AGAIN after the quotes are read (on a first Load the proposals were not there yet), after the kinds are settled', () => {
  const ui = app('js/ov-ui.js'), at = ui.indexOf('store.dropEmptyQuotes(state); })');
  const after = ui.slice(at, ui.indexOf('function askPolicyTypes') > at ? ui.indexOf('check.settleAll(state); return askPolicyTypes()') : ui.length);
  assert.ok(at > 0 && /D\.proposalKinds\(state, allF\)[\s\S]*D\.signedCopies\(state, allF\)[\s\S]*D\.settleAccepted\(state\)/.test(after), 'proposalKinds, then signedCopies, after the reads');
});

/* ---------- (c) the debt line's bank ---------- */
function debtLine(s, extra) {
  const p = s.blocks.policies.items[0], l = store.newLine('debt', {});
  Object.assign(l, { debt: 'House - Elmwood', bank: '', term: '20 years', life: { lump: 1250000, monthly: null }, lsd: { lump: 1250000, monthly: null }, st: 'verify', by: 'page' }, extra || {});
  p.lines.push(l); return { p, l };
}
const OLDFF = 'Fact Find (Audio to Text) - 20.01.24 - (Lena Voss).pdf';

test('(c) an older Fact Find PDF that gives the one debt\'s instalment under another name (Bond) also gives its bank: R15,100 and Nedbank, from the same document', () => {
  const s = LV.build(OV, clone(LV.FF)); s.blocks.policies.items[0].lines = s.blocks.policies.items[0].lines.filter(x => x.type !== 'debt');          // this policy's one debt line
  s.factFind.facts.debts.forEach(d => { d.prov = ''; });          // the current Fact Find names no bank: the bank can only come from the old Fact Find
  const { l } = debtLine(s);
  docs.applyOldFigures(s, { date: '20/01/2024', blocks: [{ kind: 'factfind', debts: [{ name: 'Bond', bank: 'Nedbank', instalment: 15100 }] }] }, OLDFF, '20/01/2024');
  check.settleAll(s); docs.policyDebtsFromFF(s); check.settleAll(s);
  assert.strictEqual(l.life.monthly, 15100, String(l.life.monthly)); assert.strictEqual(l.bank, 'Nedbank');
  assert.strictEqual(l.oldsrc.bank.file, OLDFF);
});

test('(c) an instalment from a document of its time with NO bank there: the bank of the current Fact Find\'s matched debt (Absa); the instalment stays', () => {
  const s = LV.build(OV, clone(LV.FF)), { l } = debtLine(s, { life: { lump: 1250000, monthly: 15100 }, lsd: { lump: 1250000, monthly: 15100 }, oldsrc: { 'life.monthly': { file: OLDFF, date: '20/01/2024' } } });
  assert.strictEqual(docs.policyDebtsFromFF(s), 1);
  assert.strictEqual(l.life.monthly, 15100, 'the instalment of its time stays'); assert.strictEqual(l.bank, 'Absa');
  check.settleAll(s); assert.strictEqual(l.bank, 'Absa', 'kept after settling');
  const g = debtLine(s, { debt: 'House - Riverside', life: { lump: 1250000, monthly: 15100 } }).l; docs.policyDebtsFromFF(s);
  assert.strictEqual(g.bank, '', 'another debt\'s name: no bank');
});

test('3.10.36 everywhere', () => {
  assert.ok(['3.10.36', '3.10.37', '3.10.38', '3.10.39', '3.10.40', '3.10.41', '3.10.42', '3.10.43', '3.10.44', '3.10.45', '3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.pageVersion));
  const html = app('overview.html');
  for (const f of ['ov-schema', 'ov-docs', 'ov-ui']) assert.match(html, new RegExp('js/' + f + '\\.js\\?v=(?:20261213[ghi]|20261214a|20261214b|20261214c|20261214d|20261214e|20261214f|20261214g|20261214h|20261215a|20261215b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216b|20261216c|20261216d|20261216e|20261216f|20261216g|20261217a|20261217b|20261217c|20261217d|20261217e|20261217f|20261218a|20261218b|20261218c|20261219a|20261219b|20261219c)'));
});
