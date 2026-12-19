/* Client Overview Studio 3.10.46 (the Fix Skills chat, Paul's yes, after its real-folder retest of 3.10.45; invented clients only). The behaviour is proved on the real page by tests/browser/t-overview-studio31046.js;
   these pins keep the three fixes in the code. Each fails on 3.10.45. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
const schema = require('../app/js/ov-schema.js');

test('(1) a ticked file the page stops on: the Load goes on, the file is named in the load messages and in Checks (guard.notread), its bar ends', () => {
  const ui = src('js/ov-ui.js');
  assert.match(ui, /var run; try \{ run = intakeOne\(f, oo\); \} catch \(e\) \{ run = Promise\.reject\(e\); \}/, 'a throw while reading one file is caught for that file');
  assert.match(ui, /ticked, but it could not be loaded \(' \+ why \+ '\)\. The other documents were loaded\./, 'the load message');
  assert.match(ui, /kind: 'notread', file: nm/, 'the Checks line');
  assert.match(ui, /progEnd\(nbx, 'error', 'Could not load: '/, 'the block that was reading it stops reading');
});

test('(1) at the end of a Load every ticked file is accounted for: one that left no trace is named; a Load that stops names what it did not load', () => {
  const ui = src('js/ov-ui.js');
  assert.match(ui, /function sweep\(\)/);
  assert.match(ui, /no step of the Load read it or said why/);
  assert.match(ui, /sweep\(\); check\.settleAll\(state\); touch\(\); redraw\(\); finish\(\);/);
  assert.match(ui, /The files it did not load are named in Checks\./);
});

test('(2) a claim payment file read by an older Load is never ticked again (every Load re-ticks what was read before)', () => {
  assert.match(src('js/ov-ui.js'), /if \(rs\[f\.name\] && !\(lc && lc\.listOnly\) && !payFile\(f\.name\)\) tick\[i\] = true;/);
});

test('(3) opening another client\'s overview drops the linked Fact Find and links this client\'s own; a Load links it when none is', () => {
  const ui = src('js/ov-ui.js');
  assert.match(ui, /fileHandle = handle \|\| null; ffHandle = null; ffText = null; delete autoLinked\[clientKey\(\)\];/);
  assert.match(ui, /if \(!state\.newer\) autoLink\(\);/);
  assert.match(ui, /if \(!ffHandle\) \{ delete autoLinked\[clientKey\(\)\]; autoLink\(\); \}/);
  assert.match(ui, /get linkedFactFind\(\) \{ return ffHandle \? ffHandle\.name : ''; \}/);
});

test('3.10.46: the version and the tags', () => {
  assert.ok(['3.10.46', '3.10.47', '3.10.48', '3.10.49', '3.10.50', '3.10.51', '3.10.52', '3.10.53', '3.10.54', '3.10.55', '3.10.56', '3.10.57', '3.10.58', '3.10.59', '3.10.60', '3.10.61', '3.10.62', '3.10.63', '3.10.64', '3.10.65', '3.10.66', '3.10.67'].includes(schema.PAGE_VERSION || schema.pageVersion));
  const html = src('overview.html');
  ['ov-schema', 'ov-ui'].forEach(f => assert.ok(html.indexOf('js/' + f + '.js?v=20261215a') >= 0 || html.indexOf('js/' + f + '.js?v=20261215b') >= 0 || html.indexOf('js/' + f + '.js?v=20261215c') >= 0 || html.indexOf('js/' + f + '.js?v=20261215g') >= 0 || (html.indexOf('js/' + f + '.js?v=20261215h') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216d') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216e') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216g') >= 0 || html.indexOf('js/' + f + '.js?v=20261217a') >= 0 || html.indexOf('js/' + f + '.js?v=20261217b') >= 0 || html.indexOf('js/' + f + '.js?v=20261217c') >= 0 || html.indexOf('js/' + f + '.js?v=20261217d') >= 0 || html.indexOf('js/' + f + '.js?v=20261217e') >= 0 || html.indexOf('js/' + f + '.js?v=20261217f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261218a') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0))))))))) || (html.indexOf('js/' + f + '.js?v=20261215e') >= 0 || html.indexOf('js/' + f + '.js?v=20261215f') >= 0 || html.indexOf('js/' + f + '.js?v=20261215g') >= 0 || (html.indexOf('js/' + f + '.js?v=20261215h') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216d') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216e') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261216g') >= 0 || html.indexOf('js/' + f + '.js?v=20261217a') >= 0 || html.indexOf('js/' + f + '.js?v=20261217b') >= 0 || html.indexOf('js/' + f + '.js?v=20261217c') >= 0 || html.indexOf('js/' + f + '.js?v=20261217d') >= 0 || html.indexOf('js/' + f + '.js?v=20261217e') >= 0 || html.indexOf('js/' + f + '.js?v=20261217f') >= 0 || (html.indexOf('js/' + f + '.js?v=20261218a') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218b') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0)) || (html.indexOf('js/' + f + '.js?v=20261218c') >= 0 || (html.indexOf('js/' + f + '.js?v=20261219a') >= 0 || html.indexOf('js/' + f + '.js?v=20261219b') >= 0)))))))))) || html.indexOf('js/' + f + '.js?v=20261215d') >= 0, f));
});
