/* Client Overview Studio 0.98 (24 November, Paul's screenshot of 0.97 on the website: after one click on "Load from client folder…" the wait said "New Business: checking, Client Files: checking… 19 s").
   "Checking" = Chrome had not answered even the first question about the connected folders, so 0.97, which asked its permission question only after that answer, never asked it. 0.98 asks it after queryWait.
   0.99 (Paul: "It shouldn't be opening up the file explorer"): the browser's folder window that 0.98 opened by itself after 2.5 seconds is taken out again; see overview-round099.test.js.
   Without a screen: the shape of the code (the browser check t-overview-round098.js runs it against Chrome-like handles whose first answer never comes). */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const app = f => fs.readFileSync(path.join(__dirname, '..', 'app', f), 'utf8');
const code = f => app(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

test('the layout is still 0.1, the saved file gains no key, the changed scripts have new tags', () => {
  const schema = require('../app/js/ov-schema.js');
  assert.ok(/^(0\.9[89]|1\.[0123456789]|2\.[0123456789]|3\.[0123456789](?:\.[123456])?|3\.10(?:\.(?:[123456789]|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67))?)$/.test(schema.pageVersion), 'the page version moves on (1.0 now)'); assert.strictEqual(schema.version, '0.1');
  const h = app('overview.html');
  ['ov-schema', 'ov-ui', 'folders-ui'].forEach(f => assert.ok(new RegExp(f + '\\.js\\?v=(?:20261124[a-z]|(?:20261125|20261130|20261201|20261202|20261203|20261204|20261205|20261208|20261209|20261210|20261211|20261212|20261213|20261214|20261215|20261214b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216|20261217|20261218|20261219)[a-z])').test(h), f));
  ['index.html', 'short-risk.html', 'capture-sheet.html'].forEach(f => assert.ok(/folders-ui\.js\?v=(?:20261124[a-z]|(?:20261125|20261130|20261201|20261202|20261203|20261204|20261205|20261208|20261209|20261210|20261211|20261212|20261213|20261214|20261215|20261214b|20261215c|20261215d|20261215e|20261215f|20261215g|20261215h|20261216|20261217|20261218|20261219)[a-z])/.test(app(f)), f));
});

test('the permission question is asked after queryWait even when Chrome has not answered the first question, and the first answer still counts (folders-ui.js)', () => {
  const ui = app('js/folders-ui.js');
  assert.ok(/queryWait: 1200, probe: 2500, saveQuery: 3000, saveAsk: 15000(, policyFolder: 5000)?(, openFile: 20000)? \};/.test(ui), 'the limit is one table with the others');
  assert.ok(/var WAIT = \{ wait: true \}/.test(ui) && /setTimeout\(function \(\) \{ r\(WAIT\); \}, T\.queryWait \|\| 1200\)/.test(ui), 'the first answer is given queryWait');
  assert.ok(/first === WAIT \? Promise\.race\(\[q\.then\(function \(x\) \{ return x === 'granted' \? x : mine; \}\), mine\]\) : mine/.test(ui), 'a late "granted" from the first question or the answer to the permission question, whichever comes first');
  assert.ok(/var gate = first === WAIT \|\| !last \? Promise\.resolve\(\)/.test(ui), 'both folders are asked at once when the first answers never come');
});

test('the client\'s folder window is opened without a stored folder as its start (a stored folder may be the one Chrome does not answer about) (folders-ui.js)', () => {
  const c = code('js/folders-ui.js');
  /* Studio 3.10.31 (item 6, Paul 13/12): a SAVE window starts in the client's own folder found in THIS tab (clientStart: a folder Chrome has just answered about), never a stored folder; the folder window itself still has none */
  const pick = c.slice(c.indexOf('async function pickClientFolder'), c.indexOf('async function clientFolder('));
  assert.ok(pick.length > 50 && !/startIn/.test(pick), 'the client folder window: no startIn');
  const bare = c.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.ok((bare.match(/startIn\s*=/g) || []).every(() => /po\.startIn = st;/.test(bare)) && !/startIn:\s*(roots|all|withPaths|r\.live)/.test(bare), 'a Save window starts only in this tab\'s found client folder, never a stored folder');
  assert.ok(/id: 'wr-client-folder', mode: 'read'/.test(c));
});
