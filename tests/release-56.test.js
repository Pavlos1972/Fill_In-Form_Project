/* Release 5.6 (30 November 2026, after a real meeting's save log was read): what went wrong in the log and what the form now does.
   - the client's name is never given the role twice ("The client the client Thandi"), whichever capital Claude used;
   - the follow-up appointment the form holds is always in the action points, even when Claude's own point for it was thrown away;
   - filler words in English and Afrikaans ("Ja, den", "Let's say") are not put in a notes box;
   - the voice prompt says that what the adviser repeats while summing up is not a new value (a superseded name must not overwrite a client's later correction).
   The behaviour tests are next to the older tests of the same code (action-points-sitamah, release-38). No box, list, choice, sum or saved-file key changed. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const schema = require('../app/js/schema.js');
const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');

test('the version is 5.6 or later and the build matches in all four pages', () => {
  assert.match(schema.version, /^(?:5\.[6789]|6\.[012345678](?:\.[12])?)$/);
  assert.match(app('js/build.js'), /var BUILD = '(?:5\.[6789]|6\.[012345678](?:\.[12])?)'/);
  ['index.html', 'short-risk.html', 'capture-sheet.html', 'overview.html'].forEach(f => assert.match(app(f), /<meta name="wr-build" content="(?:5\.[6789]|6\.[012345678](?:\.[12])?)">/, f));
});

test('the changed scripts have a new ?v= tag in the Fact Find page', () => {
  const h = app('index.html');
  ['voice.js', 'voice-ai.js', 'schema.js', 'build.js'].forEach(f => assert.match(h, new RegExp('js/' + f.replace('.', '\\.') + '\\?v=(?:20261130c|20261201a|20261201b|20261201c|20261201h|20261201j|20261201k|20261202a|20261202b|20261202c|(?:20261202[defgh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[bc]))))'), f));
});

test('the voice prompt tells Claude that a repeated, superseded value is not a correction', () => {
  const ai = app('js/voice-ai.js');
  assert.match(ai, /What the adviser repeats while summing up an earlier answer is not a new value/);
  assert.match(ai, /said LATER than the one being repeated/);
});

test('the note filter and the appointment safety net exist once each (a name defined twice in one file silently replaces the first)', () => {
  const v = app('js/voice.js');
  assert.strictEqual((v.match(/var NOTE_NOISE\b/g) || []).length, 1);
  assert.strictEqual((v.match(/var NOTE_FILLER\b/g) || []).length, 1, 'the older rule keeps its own name');
  assert.match(app('js/voice-ai.js'), /Set up a follow-up appointment with ' \+ who/);
});

/* ---- the debt the talk is on (5.6): a question about credit life must not move the pointer to the credit card row ---- */
const V = require('../app/js/voice.js');
const vIdx56 = V.buildIndex(schema);
const debts56 = [
  { type: 'Credit card', prov: 'Nedbank', desc: 'Credit card Nedbank', cl: 'Yes' },
  { type: 'Vehicle finance', prov: 'Nedbank', desc: 'Vehicle finance Nedbank bank' },
  { type: 'Home loan', prov: 'Capitec', desc: 'Home loan Capitec', inst: 'R 9 500.00' }
];
const plan56 = (text, curRow) => V.plan(text, vIdx56, { cur: 'debts', target: 'debts:2:term', answered: true, curRow: { debts: curRow }, rows: k => (k === 'debts' ? debts56 : []), value: () => '', visible: () => true });
const brief56 = p => p.actions.map(a => a.do + (a.field ? ':' + a.field : '')).join(' ');

test('"credit life" is not read as the Credit card type: the question stays on the debt the talk is on', () => {
  assert.strictEqual(brief56(plan56('And do you have any kind of credit life with the bank?', 2)), 'ask:debts:2:cl');
  assert.strictEqual(brief56(plan56('Do you have credit life on that?', 2)), 'ask:debts:2:cl');
  assert.strictEqual(brief56(plan56('What is the credit life with Capitec?', 2)), 'ask:debts:2:cl');
  assert.strictEqual(brief56(plan56('And do you have any kind of credit life with the bank?', 0)), 'ask:debts:0:cl', 'the debt the talk is on is the one asked about, whichever it is');
});

test('a row can still be named: the credit card, the car, the one with Capitec', () => {
  assert.strictEqual(brief56(plan56('The credit card one, any credit life?', 2)), 'ask:debts:0:cl');
  assert.strictEqual(brief56(plan56('And the vehicle, any credit life on it?', 0)), 'ask:debts:1:cl');
  assert.strictEqual(brief56(plan56('Is there credit life on the Capitec one?', 0)), 'ask:debts:2:cl');
});

test('"personal" and "home" are a debt only when they stand for one (a personal name, from home and a home account are not)', () => {
  const rows = [{ type: 'Home loan', prov: 'Nedbank', desc: 'Home loan Nedbank' }, { type: 'Personal loan', prov: 'Capitec', desc: 'Personal loan Capitec' }, { type: 'Vehicle finance', prov: 'Nedbank', desc: 'Vehicle finance Nedbank' }];
  const p = (t, c) => V.plan(t, vIdx56, { cur: 'debts', target: 'debts:2:term', answered: true, curRow: { debts: c }, rows: k => (k === 'debts' ? rows : []), value: () => '', visible: () => true });
  assert.strictEqual(brief56(p('Is it in joint names or your personal name, and who is the owner?', 2)), 'ask:debts:2:owner');
  assert.strictEqual(brief56(p('Do you pay the instalment from your home account?', 2)), 'ask:debts:2:inst');
  assert.strictEqual(brief56(p('And the home one, is the instalment up to date?', 2)), 'ask:debts:0:inst', 'the home one still names the home loan');
  assert.strictEqual(brief56(p('The personal one, who is the owner?', 0)), 'ask:debts:1:owner', 'the personal one still names the personal loan');
});

test('a word that every row shares (Nedbank on two debts, bank, loan) does not choose a row', () => {
  const r = plan56('And is there credit life with Nedbank?', 2);
  assert.ok(!/debts:[01]:/.test(brief56(r)), brief56(r));
  const src = app('js/voice.js');
  assert.match(src, /function ownWords\(rows, r\)/);
  assert.match(src, /var FIRST_WORD_ONLY = \{ credit:/);
});

test('a genuine credit card is still read as one (the first-word rule is only cut where the next word changes the meaning)', () => {
  assert.strictEqual(brief56(plan56('The credit card balance is R5 000', 2)), 'fill:debts:0:bal');
  assert.strictEqual(brief56(plan56('And on the credit card, any credit life?', 2)), 'ask:debts:0:cl');
});

/* ---- Afrikaans: the speech service detects the language; everything written into the Fact Find is English ---- */
test('the speech service is not told the language (it detects Afrikaans), in both places that send a line', () => {
  const l = app('js/listen.js');
  assert.ok(!/form\.append\('language'/.test(l), 'no language field is sent');
  assert.strictEqual((l.match(/audio\/transcriptions/g) || []).length >= 1, true);
});

test('every Claude prompt says that what is written into the form is English, translated from Afrikaans', () => {
  const AI = require('../app/js/voice-ai.js');
  ['SYSTEM', 'SWEEP_SYSTEM', 'POINTS_SYSTEM', 'SUMMARY_SYSTEM', 'ACTIONS_SYSTEM', 'FOCUS_SYSTEM'].forEach(k => {
    assert.ok(AI[k], k + ' is exported');
    assert.match(AI[k], /EVERYTHING you write into the form[^]*must be in ENGLISH[^]*translate[^]*never copy Afrikaans words/, k);
  });
});

test('the voice prompt says an endowment, a retirement annuity and the like are never personal risk cover', () => {
  const AI = require('../app/js/voice-ai.js');
  assert.match(AI.SYSTEM, /endowment[^]*is NEVER a personal risk cover[^]*"inv"[^]*retirement optimizer[^]*"ret_ra"[^]*Never put such a policy in "risk", not even in its notes/);
});

test('looksAfrikaans: Afrikaans lines are told from English, names and filler', () => {
  const A = V.looksAfrikaans;
  ['Ons bly ook in Pretoria, jou suster.', "Ek dink ons moet 'n bietjie verander", "Ek het 'n endowment en 'n retirement optimizer by Sanlam.", 'Ek werk vir myself en my vrou werk ook', 'Dis baie duur maar ons kan dit doen']
    .forEach(t => assert.strictEqual(A(t), true, t));
  ['Ja, den', 'Sure, ja, no problem', 'I have a car and a house', 'a man with a net', 'Jan van der Merwe', 'The client works from home', 'He is the owner of the business and pays R2 150 a month', '']
    .forEach(t => assert.strictEqual(A(t), false, t));
});

test('an amount said in Afrikaans words is not called made up, an English one still is; the evidence words stay as heard', () => {
  const AI = require('../app/js/voice-ai.js');
  assert.strictEqual(AI.ungroundedAmount('Spends R7000 a month', 'Ons spandeer sewe duisend rand per maand'), false);
  assert.strictEqual(AI.ungroundedAmount('Spends R7000 a month', 'We spend about three thousand'), true);
  assert.match(AI.SYSTEM, /The one exception is a "said" field[^]*exactly as they were heard/);
  assert.match(AI.SWEEP_SYSTEM, /The one exception is a "said" field/);
});
