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
const schema = require(APP + '/js/ov-schema.js'), docs = require(APP + '/js/ov-docs.js');

test('3.10.33: one overview JSON per review is ON again (Paul\'s yes): Save calls oneOverview after a verified write and says what was removed', () => {
  const ui = app('js/ov-ui.js');
  assert.match(ui, /var ONE_OVERVIEW_ON = true;/);
  assert.match(ui, /if \(ONE_OVERVIEW_ON && !forceAs && v === 'ok' && h && FU && FU\.oneOverview\) return FU\.oneOverview\(/, 'only after the verified write (v === ok)');
  assert.match(ui, /The older copy ' \+ gone\.join\(', '\) \+ ' of this review was removed/, 'the Save message says so');
});
test('3.10.33: the page version and the tags; the reader stays 3.10.32', () => {
  assert.strictEqual(schema.pageVersion, '3.10.33'); assert.strictEqual(docs.READER, '3.10.32');
  ['ov-schema', 'ov-ui'].forEach(f => assert.match(app('overview.html'), new RegExp('/' + f + '\\.js\\?v=20261213d'), f));
});
