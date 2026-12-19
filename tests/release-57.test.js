/* Release 5.7 (1 December 2026, after a test meeting's voice log was read): the pure parts of what was changed.
   - "Okay, I also want to talk about your investments." did not move the screen: the small word "also" broke the move phrase (voice.js) and the words that let the screen move (ui.js);
   - the speech service handed back its own hint ("Context: " and the line before): dropped by its shape alone, never by how loud the clip was (listen.js);
   - a bare "Old Mutual" after "He has a car loan with Absa." replaced the lender: now held (ui.js, tried on the real page in tests/browser/t-release57.js);
   - what the form fills on a page that is not open, or holds back, says so on the screen (ui.js, same browser test).
   No box, list, choice, sum or saved-file key changed. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const schema = require('../app/js/schema.js');
const V = require('../app/js/voice.js');
const L = require('../app/js/listen.js');
const idx = V.buildIndex(schema);
const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');

test('the version is 5.7 and the changed scripts have a new tag', () => {
  assert.match(schema.version, /^(?:5\.[789]|6\.[012345678](?:\.[12])?)$/);
  assert.match(schema.released, /^December 2026$/, 'the line under the heading says when it was released');
  assert.match(app('js/build.js'), /var BUILD = '(?:5\.[789]|6\.[012345678](?:\.[12])?)'/);
  ['index.html', 'short-risk.html', 'capture-sheet.html', 'overview.html'].forEach(f => assert.match(app(f), /name="wr-build" content="(?:5\.[789]|6\.[012345678](?:\.[12])?)"/, f));
  ['voice.js', 'voice-ai.js', 'listen.js', 'ui.js', 'schema.js', 'build.js'].forEach(f => assert.match(app('index.html'), new RegExp('js/' + f.replace('.', '\\.') + '\\?v=(?:20261201[abchjk]|20261202a|20261202b|20261202c|(?:20261202[defgh]|(?:2026120(?:3[abcde]|4[abcdefghij]|5[ab]|8[abcdef]|9[abcdfghijk])|2026121(?:0[abcde]|1[abcdefg]|2[abcdefg]|3[abcdefghi]|4[abcdefgh]|5[abcdefgh]|6[abcdefg]|7[abcdef]|8[abc]|9[bc]))))'), f));
});

test('a small word inside a move phrase does not stop it (the sentence of the log, and others)', () => {
  const go = s => { const c = V.parseCommand(s, idx); return c && c.type === 'goto' ? c.sec : null; };
  assert.strictEqual(go('Okay, I also want to talk about your investments.'), 'inv');
  assert.strictEqual(go("Let's just move on to the debts."), 'debts');
  assert.strictEqual(go("We'll now look at your investments."), 'inv');
  assert.strictEqual(go("Let's also talk about your debts."), 'debts');
  assert.strictEqual(go("I'd really like to talk about your investments."), 'inv');
  assert.strictEqual(go("Okay, let's talk about your debts."), 'debts', 'the phrase that always worked');
  assert.strictEqual(go("I'd like to move on to your investments."), 'inv');
});

test('a line that is not a move phrase is still not one, whatever small words it holds', () => {
  const go = s => { const c = V.parseCommand(s, idx); return c && c.type === 'goto' ? c.sec : null; };
  assert.strictEqual(go('You also have a Discovery endowment and Discovery retirement annuity.'), null);
  assert.strictEqual(go('Once we are done I also want to talk about your investments.'), null, 'a plan for later is not an order');
  assert.strictEqual(go('He also has a home loan with Nedbank.'), null);
  assert.strictEqual(go('I just want to say thank you.'), null);
  assert.strictEqual(go('We still have a debt with the bank.'), null);
});

test('futureTail says a plan for later is not an order', () => {
  assert.strictEqual(V.futureTail('Once we are done I also want to talk about your investments.'), true);
  assert.strictEqual(V.futureTail('When we have the quotes I want to talk about it'), true);
  assert.strictEqual(V.futureTail('Okay, I also want to talk about your investments.'), false);
});

test('stripFiller takes out only the small words and the "now" after a lead-in', () => {
  assert.strictEqual(V.stripFiller('Okay, I also want to talk about your investments.'), 'Okay, I want to talk about your investments.');
  assert.strictEqual(V.stripFiller("We'll now look at it"), "We'll look at it");
  assert.strictEqual(V.stripFiller('Now for the debts'), 'Now for the debts', '"now for" is a phrase of its own');
  assert.strictEqual(V.stripFiller(null), '');
});

test('the hint handed back is dropped by its shape; nothing else is', () => {
  const last = 'My first name is John and my surname is Snow.';
  assert.strictEqual(L.isHintEcho('Context: My first name is John and my surname is Snow.', last), true, 'the line of the log');
  assert.strictEqual(L.isHintEcho('The line before: My first name is John and my surname is Snow', last), true);
  assert.strictEqual(L.isHintEcho('Names and terms that may be said: Paul, John, Snow, Nedbank.', ''), true, 'the hint\'s own opening');
  assert.strictEqual(L.isHintEcho('My first name is John and my surname is Snow.', last), false, 'a plain repeat is kept: a client repeating a value is how a box is confirmed');
  assert.strictEqual(L.isHintEcho('Yes, my first name is John and my surname is Snow.', last), false, 'real words round it');
  assert.strictEqual(L.isHintEcho('No.', last), false);
  assert.strictEqual(L.isHintEcho('Context', last), false);
  assert.strictEqual(L.isHintEcho('Context: yes', 'Yes'), false, 'a short line before is never matched');
  assert.strictEqual(L.isHintEcho('Great, see you then.', 'We will meet again next Tuesday at ten.'), false);
  assert.strictEqual(L.isHintEcho('Context: ' + last, ''), false, 'nothing was sent as the line before, so nothing could be echoed');
});

test('the echo test never looks at how loud a clip was', () => {
  assert.strictEqual(L.isHintEcho.length, 2, 'it takes the text and the line before, nothing else');
  assert.ok(!/peak|pk\b/.test(String(L.isHintEcho)), 'loudness is not part of the test');
});

test('ui.js: the words that let the screen move, the held name and the note are each defined once', () => {
  const ui = app('js/ui.js');
  ['vmTell', 'vmBareOver', 'vmGuardFill', 'vmMayMove', 'vmAddRow'].forEach(n => assert.strictEqual((ui.match(new RegExp('function ' + n + '\\b', 'g')) || []).length, 1, n + ' is defined twice'));
  assert.match(ui, /V\.stripFiller\(t\)/, 'vmMayMove tests the words without the small ones');
  assert.match(ui, /vmBareOver\(a, f, cell, res, said\)/, 'the guard is asked');
  assert.match(ui, /vmLog\('filled ' \+ L\.title\.toLowerCase\(\) \+ ' row '/, 'a row made from a line is in the log');
});

test('the prompt says that a bare name does not replace a stated one, and that it was not tried live', () => {
  assert.match(app('js/voice-ai.js'), /said ON ITS OWN[\s\S]{0,700}has not been tried on a live call/);
});
