/* Client Overview Studio 3.10.20, the Save fault (the Fix Skills chat, 11/12: one Save wrote the Fact Find back and NOT the overview JSON, and said nothing; a second Save did both). Cause found in the code: a write of the
   overview that Chrome stops with an AbortError (a permission prompt closed, or one that cannot show because the click is seconds old after the client-text drafts and the Fact Find write-back) was swallowed by
   saveFailed without a word. Now: the write permission of the overview file and of the linked Fact Find is asked for AT THE CLICK, before anything else; and a Save that does not write the overview says so in red,
   with whether the Fact Find was updated, and the page stays unsaved. INVENTED client (tests/fixtures/daniel-marsh.js) in the browser's private folder. Fails on 71f08ce (3.10.19). */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3], path = require('path'), http = require('http'), fs = require('fs');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = path.join(dir, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });          /* the browser's private folder needs a real address, not file:// */
const DM = require(path.join(__dirname, '..', 'fixtures', 'daniel-marsh.js'));
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
srv.listen(0, async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); await require('./answer-type.js')(ctx);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('http://localhost:' + srv.address().port + '/overview.html'); await p.waitForTimeout(400);
  const r = await p.evaluate(async ([src, ff]) => {
    const D = JSON.parse(ff), build = (function (FF, POLICY_LINES, CHANGE_LINES, CHANGE_PRINTED, FNA_LINES) { return eval('(' + src + ')'); })(D.FF, D.POLICY_LINES, D.CHANGE_LINES, D.CHANGE_PRINTED, D.FNA_LINES);
    const wait = ms => new Promise(res => setTimeout(res, ms)), root = await navigator.storage.getDirectory(), d = await root.getDirectoryHandle('save31020', { create: true });
    const put = async (n, t) => { const h = await d.getFileHandle(n, { create: true }), w = await h.createWritable(); await w.write(t); await w.close(); return h; };
    const ffName = 'Fact Find (Audio to Text) - 20.11.26 - (Daniel Marsh).json', ovName = 'WR Overview - (Marsh, Daniel) - updated 01.12.26.json';
    const ffh = await put(ffName, JSON.stringify(D.FF)), s = build(window.OV), ovh = await put(ovName, OV.store.toJSON(s));
    OV.app.openText(await (await ovh.getFile()).text(), ovName, ovh); await wait(200);
    await OV.app.linkFactFindHandle(ffh); await wait(300);
    const log = [];
    [['ov', ovh], ['ff', ffh]].forEach(([k, h]) => { h.queryPermission = async () => { log.push('query ' + k); return 'prompt'; }; h.requestPermission = async () => { log.push('ask ' + k); return 'granted'; }; });
    const ffBefore = await (await ffh.getFile()).text();
    /* Chrome stops the overview's write (a closed prompt) */
    ovh.createWritable = async () => { log.push('write ov'); const e = new Error('The user aborted a request.'); e.name = 'AbortError'; throw e; };
    OV.app.state.header.overviewDate = '11/12/2026'; OV.app.redraw && OV.app.redraw();
    document.querySelector('#btnSave').click();
    for (let i = 0; i < 60 && !/NOT written|Saved|overview/.test(document.querySelector('#toast').hidden ? '' : document.querySelector('#toast').textContent); i++) await wait(100);
    await wait(1500);
    const t = document.querySelector('#toast'), names = []; for await (const [n] of d.entries()) names.push(n);
    const ffNow = OV.app.ffHandle ? await (await OV.app.ffHandle.getFile()).text() : ffBefore;
    return { log, toast: t.hidden ? '' : t.textContent, red: t.classList.contains('bad'), dirty: OV.app.dirty, names, ffChanged: ffNow !== ffBefore, ffFile: OV.app.ffHandle && OV.app.ffHandle.name };
  }, [DM.build.toString(), JSON.stringify({ FF: DM.FF, POLICY_LINES: DM.POLICY_LINES, CHANGE_LINES: DM.CHANGE_LINES, CHANGE_PRINTED: DM.CHANGE_PRINTED, FNA_LINES: DM.FNA_LINES })]);
  const ask = r.log.indexOf('ask ov'), askF = r.log.indexOf('ask ff'), w = r.log.indexOf('write ov');
  ok(ask >= 0 && askF >= 0 && ask < w && askF < w && r.log.slice(0, 4).every(x => /^(query|ask)/.test(x)), 'the write permission of the overview and of the Fact Find is asked for first, at the click: ' + r.log.join(' > '));
  ok(/The overview file was NOT written/.test(r.toast) && r.red, 'Save says in red that the overview file was NOT written: ' + r.toast);
  ok(!r.ffChanged || new RegExp('The Fact Find WAS updated \\(' + (r.ffFile || '').replace(/[.()]/g, '\\$&') + '\\)').test(r.toast), 'it says whether the Fact Find was updated (changed: ' + r.ffChanged + ', ' + r.ffFile + ')');
  ok(/press Save again/.test(r.toast) && r.dirty === true, 'the work stays in the page, unsaved: press Save again (dirty ' + r.dirty + ')');
  ok(r.names.includes('WR Overview - (Marsh, Daniel) - updated 01.12.26.json'), 'the old overview file is still there, untouched: ' + r.names.join(' | '));
  ok(errs.length === 0, 'no page error: ' + errs.join(' | '));
  await b.close(); srv.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
}).on('error', e => { console.error(e); process.exit(1); });
process.on('unhandledRejection', e => { console.error(e); process.exit(1); });
