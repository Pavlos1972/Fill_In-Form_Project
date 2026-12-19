'use strict';
/* Client Overview Studio 3.9.3 (Paul's GO 05/12 10:30, relayed by the Fix Skills chat). On INVENTED clients only (Lena Voss, and an invented Fact Find file shaped like a real one: every top-level key a saved Fact Find
   carries, lists, a calculated box, an older id, history and the worked block). (1) "Compared with what you have now" names the policy and the CP number; (2) the rates: the schedule first, then the quote, the Fact Find only
   when no document prints them, never any source wording; a schedule the Fact Find contradicts is a Studio check; (4) "Servicing quote · CP <number>"; (5) the live Fact Find panel writes ONLY the typed change (every other
   key of the file byte-identical) and shows the Fact Find's own sections. Every test fails on 3.9.2 (run with OV_APP=<a 3.9.2 app folder>). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const APP = process.env.OV_APP || path.join(__dirname, '..', 'app');
const util = require(APP + '/js/util.js'); global.FF = { util };
const review = require(APP + '/js/review.js'); global.FF.review = review;
const OV = { schema: require(APP + '/js/ov-schema.js'), calc: require(APP + '/js/ov-calc.js'), store: require(APP + '/js/ov-store.js'), docs: require(APP + '/js/ov-docs.js'), check: require(APP + '/js/ov-check.js') };
const FFS = require(APP + '/js/schema.js');
const { calc, store, check } = OV;
const LV = require('./fixtures/lena-voss.js');
const app = f => fs.readFileSync(path.join(APP, f), 'utf8');
const panel = () => require(APP + '/js/ov-ffpanel.js');
const sv = s => calc.allQuotes(s).filter(q => q.number === LV.CP.shortfall)[0];
const pol = s => s.blocks.policies.items[0];

/* An invented Fact Find file with the shape a real saved one has (store.toJSON of the Fact Find: app, schema, created, modified, f, l, covered, sum, auto, pa, focus, unplaced, claude, openai, history, review, worked) */
function ffFile() {
  return {
    app: 'wr-fact-find', schema: '6.3', created: '2026-11-20T08:00:00.000Z', modified: '2026-12-01T09:30:00.000Z',
    f: {
      fname: { v: 'Lena', st: 'confirmed' }, sname: { v: 'Voss', st: 'confirmed' }, dob: { v: '14/05/1986', st: 'confirmed' }, cell: { v: '082 000 0000', st: 'heard' }, email: { v: '', st: 'empty' },
      employer: { v: 'Brennan Mills', st: 'verify' }, occupation: { v: 'Logistics planner', st: 'heard' }, net: { v: 'R 52 000.00', st: 'confirmed' }, gross: { v: 'R 74 000.00', st: 'confirmed' }, smoker: { v: 'Non-smoker', st: 'confirmed' },
      has_debts: { v: 'Yes', st: 'confirmed' }, tinc: { v: 'R 52 000.00', st: 'preset' }, h_dia: { v: 'No', st: 'confirmed' }, old_box_kept: { v: 'An answer in an id the form no longer has', st: 'confirmed' }, n_info: { v: 'Line one\nLine two', st: 'heard' }
    },
    l: {
      debts: [{ d: { type: 'Home loan', prov: 'Absa', desc: 'House - Elmwood (Primary)', owner: 'Client', payer: 'Client', term: '240', inst: 'R 12 400.00', bal: 'R 1 250 000.00', cl: 'No' }, st: 'confirmed' },
              { d: { type: 'Vehicle finance', prov: 'Wesbank', desc: 'Car', inst: 'R 6 100.00', bal: 'R 210 000.00' }, st: 'heard' }],
      kids: [{ d: { name: 'Mia', dob: '02/03/2016' }, st: 'confirmed' }],
      meetings: [{ d: { date: '20/11/2026', type: 'Teams Meeting' }, st: 'confirmed' }]
    },
    covered: ['info', 'debts'], sum: { risk: 'A summary' }, auto: {}, pa: { heads: 1 }, focus: { text: '1. Personal Risk Covers' }, unplaced: [{ t: 'heard but not placed', at: 1 }],
    claude: { usd: 0.42, calls: 12 }, openai: { usd: 0.1, seconds: 300, calls: 40 },
    history: [{ when: '2026-12-01T09:30:00.000Z', what: 'Wrote 2 changes into the Fact Find', old: '', new: 'x.json', from: 'Overview 01/12/2026', batch: '' }],
    review: { year: 2026 }, worked: { f: { tinc: 'R 52 000.00' } }
  };
}

test('(1) "Compared with what you have now" names the policy a servicing quote is on and the quote\'s CP number (the screen, the PDF and the Presentation use one function)', () => {
  const s = LV.build(OV), q = sv(s);
  assert.strictEqual(typeof calc.compareLabels, 'function', 'calc.compareLabels exists');
  const L = calc.compareLabels(s, q);
  assert.ok(/^What you have now \(BrightRock 700700001\)$/.test(L.now), L.now);
  assert.strictEqual(L.quote, 'This quote (CP ' + LV.CP.shortfall + ')');
  ['ov-ui.js', 'ov-pdf.js', 'ov-present.js'].forEach(f => assert.ok(/calc\.compareLabels\(/.test(app('js/' + f)), f + ' draws the labelled rows'));
});

test('(2) the rates: the schedule first, then the quote, the Fact Find only when no document prints them, and NEVER any source wording', () => {
  const s = LV.build(OV), q = sv(s), p = pol(s);
  p.rates = 'Smoker rates'; q.rates = '';
  s.factFind.facts.header.smoker = 'Non-smoker';
  const rq = calc.ratesOf(s, q);
  assert.strictEqual(rq.text, 'Smoker rates', 'a servicing quote that prints no rates takes its policy\'s schedule, not the Fact Find');
  assert.strictEqual(rq.label, 'Smoker rates');
  p.rates = ''; const r2 = calc.ratesOf(s, q);
  assert.strictEqual(r2.text, 'Non-smoker rates', 'with no document printing them, the Fact Find\'s answer is used');
  assert.strictEqual(r2.label, 'Non-smoker rates', 'the label never says where it came from');
  ['ov-calc.js', 'ov-ui.js', 'ov-pdf.js', 'ov-present.js'].forEach(f => assert.ok(!/rates?[^\n]{0,80}\(from the Fact Find\)'/.test(app('js/' + f)) && !/label: t \+ ' \(from the Fact Find\)'/.test(app('js/' + f)), f + ': no "(from the Fact Find)" on the rates'));
});

test('(2) a schedule the Fact Find contradicts is an amber check on the Studio screen only, never in the Presentation', () => {
  const s = LV.build(OV), p = pol(s);
  p.rates = 'Smoker rates'; s.factFind.facts.header.smoker = 'Non-smoker';
  const r = check.run(s), hit = r.problems.filter(x => x.id === 'rates.ffdiff');
  assert.strictEqual(hit.length, 1, 'one check');
  assert.ok(/schedule prints smoker rates; the Fact Find says non-smoker rates/.test(hit[0].message), hit[0].message);
  assert.ok(!/ffdiff|ratesClash/.test(app('js/ov-present.js')) && !/ffdiff|ratesClash/.test(app('js/ov-pdf.js')), 'the Presentation and the PDF never show it');
  p.rates = 'Non-smoker rates'; assert.strictEqual(check.run(s).problems.filter(x => x.id === 'rates.ffdiff').length, 0, 'agreeing: no check');
});

test('(4) the policy row\'s pending line says "Servicing quote · CP <number>", never "Servicing change"', () => {
  const s = LV.build(OV), q = sv(s);
  q.status = 'accepted'; q.uw = 'standard'; q.startDate = '01/02/2027'; s.header.overviewDate = '04/12/2026';
  const pc = calc.pendingChange(s, pol(s));
  assert.ok(pc, 'a pending change');
  assert.ok(pc.text.indexOf('(Servicing quote · CP ' + LV.CP.shortfall + ')') >= 0, pc.text);
  assert.ok(!/Servicing change/.test(pc.text));
});

test('(5) the Fact Find panel: ONE typed change is written; every other key of the file is byte-identical; the status of the changed box is confirmed; the change is in the file\'s own history', () => {
  const P = panel(), j0 = ffFile(), text = JSON.stringify(j0, null, 2);
  const res = P.apply(text, [{ kind: 'f', id: 'employer', v: 'Corvane Logistics' }], FFS, { when: '2026-12-05T10:00:00.000Z' });
  assert.strictEqual(res.changes.length, 1);
  const j1 = JSON.parse(res.text);
  assert.deepStrictEqual(j1.f.employer, { v: 'Corvane Logistics', st: 'confirmed' });
  Object.keys(j0).forEach(k => {
    if (k === 'f' || k === 'history' || k === 'modified') return;
    assert.strictEqual(JSON.stringify(j1[k]), JSON.stringify(j0[k]), 'key ' + k + ' unchanged');
  });
  Object.keys(j0.f).forEach(id => { if (id !== 'employer') assert.strictEqual(JSON.stringify(j1.f[id]), JSON.stringify(j0.f[id]), 'box ' + id + ' unchanged (value and status)'); });
  assert.deepStrictEqual(Object.keys(j1).sort(), Object.keys(j0).sort(), 'no key added or lost');
  assert.strictEqual(j1.history.length, j0.history.length + 1);
  assert.deepStrictEqual(j1.history.slice(0, -1), j0.history, 'the old history is kept');
  const h = j1.history[j1.history.length - 1]; assert.strictEqual(h.old, 'Brennan Mills'); assert.strictEqual(h.new, 'Corvane Logistics'); assert.ok(/Fact Find panel/.test(h.from));
  assert.strictEqual(j1.modified, '2026-12-05T10:00:00.000Z');
  assert.strictEqual(res.text, JSON.stringify(j1, null, 2), 'written as the Fact Find writes it (JSON, two spaces)');
});

test('(5) a list cell can be typed; a calculated box and an unknown row are never written; an unchanged value writes nothing', () => {
  const P = panel(), text = JSON.stringify(ffFile(), null, 2);
  const r1 = P.apply(text, [{ kind: 'l', list: 'debts', idx: 1, col: 'inst', v: 'R 6 300.00' }], FFS);
  const j1 = JSON.parse(r1.text); assert.strictEqual(j1.l.debts[1].d.inst, 'R 6 300.00'); assert.strictEqual(j1.l.debts[1].st, 'confirmed');
  assert.strictEqual(JSON.stringify(j1.l.debts[0]), JSON.stringify(ffFile().l.debts[0]), 'the other row is untouched');
  const calcId = Object.keys(FFS.fieldsById).filter(id => FFS.fieldsById[id].calc)[0];
  assert.ok(calcId, 'the Fact Find has calculated boxes');
  assert.strictEqual(P.apply(text, [{ kind: 'f', id: calcId, v: 'R 1.00' }], FFS).changes.length, 0, 'a calculated box is refused');
  assert.strictEqual(P.apply(text, [{ kind: 'l', list: 'debts', idx: 9, col: 'inst', v: 'R 1.00' }], FFS).changes.length, 0, 'an unknown row is refused');
  const same = P.apply(text, [{ kind: 'f', id: 'employer', v: 'Brennan Mills' }], FFS);
  assert.strictEqual(same.changes.length, 0); assert.strictEqual(same.text, text, 'nothing changed: the text is returned as it was');
});

test('(5) the panel shows the Fact Find\'s own sections (its definition, js/schema.js) with the file\'s values; an id the form no longer has is never shown or touched', () => {
  const P = panel(), secs = P.model(ffFile(), FFS);
  assert.deepStrictEqual(secs.map(x => x.id).slice(0, 4), FFS.sections.map(x => x.id).slice(0, 4), 'the Fact Find\'s pages, in its order');
  const all = [].concat.apply([], secs.map(x => x.items));
  assert.strictEqual(all.filter(x => x.kind === 'field' && x.id === 'employer')[0].value, 'Brennan Mills');
  const debts = all.filter(x => x.kind === 'list' && x.key === 'debts')[0]; assert.ok(debts && debts.rows.length === 2 && debts.rows[0].d.desc === 'House - Elmwood (Primary)', 'the debts list with its rows');
  assert.ok(!all.some(x => x.id === 'old_box_kept'), 'an older id the form no longer has is not shown');
  const r = P.apply(JSON.stringify(ffFile(), null, 2), [{ kind: 'f', id: 'employer', v: 'X' }], FFS);
  assert.strictEqual(JSON.stringify(JSON.parse(r.text).f.old_box_kept), JSON.stringify(ffFile().f.old_box_kept), 'and it is saved untouched');
});

test('(5) the panel has NO voice: no microphone, speech or dictation code; the Studio loads the Fact Find\'s definition and the panel; the Fact Find page keeps every voice script and control', () => {
  const src = app('js/ov-ffpanel.js') + app('js/ov-present.js');
  assert.ok(!/getUserMedia|SpeechRecognition|webkitSpeech|FF\.listen|listen\.js|voice-ai|MediaRecorder/.test(src), 'no microphone or speech in the panel or the Presentation');
  const ov = app('overview.html');
  assert.ok(/js\/schema\.js/.test(ov) && /js\/ov-ffpanel\.js/.test(ov), 'the Studio loads js/schema.js and js/ov-ffpanel.js');
  assert.ok(!/listen\.js|voice\.js|voice-ai\.js/.test(ov), 'the Studio loads no voice script');
  const ix = app('index.html');
  ['js/voice.js', 'js/voice-ai.js', 'js/listen.js'].forEach(f => assert.ok(ix.indexOf(f) >= 0, 'the Fact Find page still loads ' + f));
  assert.ok(/id="btnVoice"/.test(ix) && /id="vmLabel"/.test(ix), 'the Fact Find page still has its Voice button');
});

test('version 3.9.3', () => {
  assert.match(OV.schema.pageVersion, /^3\.9\.[34]$|^3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?$/);
});

/* The Fix Skills chat's pre-test of 3.9.3 (a real scanned Cover Summary): its ONLY smoker text is the life assured's line on page 1, "Name: <name> (male, non-smoker)". */
test('(2, fix) a scanned schedule whose only smoker text is "(male, non-smoker)" on page 1: the reading is asked for it in any form and the policy gets Non-smoker rates from the SCHEDULE', () => {
  const D = OV.docs;
  ['policies', 'fna', 'svShortfall'].forEach(b => assert.ok(/\(male, non-smoker\)/.test(D.promptFor(b)) && /scanned pages included/.test(D.promptFor(b)), b + ': the reading is told every form the smoker status takes'));
  assert.strictEqual(D.smokerRates({ lifeAssured: 'Name: A Tester (male, non-smoker)' }), 'Non-smoker rates');
  assert.strictEqual(D.smokerRates({ rates: 'Name: A Tester (male, non-smoker)' }), 'Non-smoker rates');
  assert.strictEqual(D.smokerRates({ rates: 'Smoker status: Smoker' }), 'Smoker rates');
  assert.strictEqual(D.smokerRates({ rates: null }), '');
  const s = LV.build(OV), p = pol(s); delete p.rates; s.factFind.facts.header.smoker = 'Smoker';
  D.applyPolicy(s, p, { insurer: 'BrightRock', product: 'Personal Cover', policyNo: LV.POLICY, scheduleDate: '21/10/2026', premium: 2300, lifeAssured: 'Name: A Tester (male, non-smoker)', lines: LV.quoteLines() }, 'BR Cover Summary - 21.10.26.pdf');
  const r = calc.ratesOf(s, p);
  assert.deepStrictEqual([r.text, r.from], ['Non-smoker rates', 'doc'], 'from the schedule, not the Fact Find');
});

test('(2, fix) a policy or quote read by an OLDER reader with no rates is read again ONCE; one already read with its rates, or read by this reader, is never read (or paid for) again', () => {
  const D = OV.docs, s = LV.build(OV), p = pol(s), q = sv(s), F = 'BR Cover Summary - 21.10.26.pdf', G = 'BR Serv Shortfall - x.pdf';
  p.src = Object.assign({}, p.src || {}, { kind: 'schedule', file: F }); p.termsCheck = { status: 'printed' }; delete p.rates;
  q.src = { file: G }; (q.lines || []).forEach(l => { l.st = 'verify'; }); q.printedTerms = { status: 'none', cells: [], exclusions: [] }; q.rates = '';
  (q.lines || []).filter(l => l.type === 'household').forEach(l => { l.life.monthly = 6000; });          // Studio 3.10.24: not the household misread shape (life = lump sum disability, lump and monthly), which is read again once for its own reason
  p.premIncl = p.premium; p.premExcl = null; q.premIncl = q.premium; q.premExcl = null;          // Studio 3.10.14: already read for its premium including the policy fee (that reason to read again is tested in overview-studio31014)
  s.documents = [{ id: 'd1', file: F, block: 'policies', how: 'read', at: '2026-12-04T18:55:00.000Z', reader: '3.9.2' }, { id: 'd2', file: G, block: 'svShortfall', how: 'read', at: '2026-12-04T18:55:00.000Z', reader: '3.9.2' }];
  assert.ok(D.stalePolicy(p, s), 'the policy read by 3.9.2 with its terms but no rates is read again');
  assert.ok(D.staleQuote(q, s), 'the same for a quote');
  p.rates = 'Non-smoker rates'; q.rates = 'Non-smoker rates';
  assert.ok(!D.staleQuote(q, s), 'read by 3.9.2 WITH rates: never read again');
  assert.ok(D.stalePolicy(p, s), 'Studio 3.10.7: a policy schedule read before 3.10.7 is read ONCE more, for its extra benefits and joint lives');
  s.documents.push({ id: 'd2b', file: F, block: 'policies', how: 'read', at: '2026-12-09T09:00:00.000Z', reader: '3.10.7' });
  assert.ok(!D.stalePolicy(p, s), 'and then never again');
  delete p.rates; q.rates = '';
  s.documents.push({ id: 'd3', file: F, block: 'policies', how: 'read', at: '2026-12-05T12:00:00.000Z', reader: D.READER }, { id: 'd4', file: G, block: 'svShortfall', how: 'read', at: '2026-12-05T12:00:00.000Z', reader: D.READER });
  assert.ok(!D.stalePolicy(p, s) && !D.staleQuote(q, s), 'read by this reader and still no rates (the document says nothing): not read again at every Load');
  assert.ok(/^3\.(9\.3|10\.7|10\.10|10\.11|10\.13|10\.14|10\.16|10\.17|10\.18|10\.24|10\.30|10\.31|10\.32|10\.33|10\.34|10\.35|10\.36|10\.38)$/.test(D.READER));
});
