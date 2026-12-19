/* Release 4.8 on the real page: the headings of the Priorities to be Focused on box and of the Action Points are larger and bold, with room under them (a read view that a click opens for typing), follow the box when
   the form rewrites it, and are in the PDF; the text in the file stays plain. */
const { chromium } = require((process.argv[2]) + '/playwright');
const cp = require('child_process'), fs = require('fs');
const dir = process.argv[3], out = process.argv[4];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1400, height: 1000 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + dir + '/index.html');
  await p.evaluate(() => {
    const S = FF.app.state, st = FF.store, set = (id, v) => st.setField(S, id, v);
    set('fname', 'Elmer'); set('sname', 'Jonker'); set('has_risk', 'Yes');
    set('pr_life', FF.schema.PRIORITY); set('pr_rgar', FF.schema.PRIORITY); set('pr_st', FF.schema.PRIORITY);
    set('bf_fna_req', 'Request a quote'); set('bf_fna_type', 'New Business'); set('ref_sti', 'Cameron to contact client');
    set('focus', FF.actions.focusLocal(S)); set('pa_actions', FF.actions.text(FF.actions.local(S), S));
    FF.app.redraw();
  });
  const go = async id => { await p.click('.nav button[data-sec="' + id + '"]'); await p.waitForTimeout(300); };
  /* 6.8 retest 10: the action points are a read view of the chosen meeting's (.mtgpa), no box to type in */
  const look = id => p.evaluate(id => {
    const w = id === 'pa_actions' ? document.querySelector('.mtgpa') : document.querySelector('[data-field="' + id + '"]'), rv = w && (w.classList.contains('rv') ? w : w.querySelector('.rv')), hd = rv ? [...rv.querySelectorAll('.ln.hd')] : [], pt = rv ? [...rv.querySelectorAll('.ln:not(.hd)')].find(e => e.textContent.trim()) : null;
    const cs = e => e && getComputedStyle(e);
    return {
      on: !!w && (w.classList.contains('rv-on') || w.classList.contains('mtgpa')), rvShown: !!rv && getComputedStyle(rv).display !== 'none', taShown: !!w && !!w.querySelector('textarea') && getComputedStyle(w.querySelector('textarea')).display !== 'none',
      heads: hd.map(e => e.textContent), big: hd.map(e => e.classList.contains('big')),
      hSize: hd[0] && parseFloat(cs(hd[0]).fontSize), hWeight: hd[0] && +cs(hd[0]).fontWeight, hMarginBottom: hd[0] && parseFloat(cs(hd[0]).marginBottom), hMarginTop: hd[1] && parseFloat(cs(hd[1]).marginTop),
      pSize: pt && parseFloat(cs(pt).fontSize), pWeight: pt && +cs(pt).fontWeight, edit: !!(w && w.querySelector('.rvedit')), text: w && (w.querySelector('textarea') ? w.querySelector('textarea').value : w.textContent)
    };
  }, id);

  await go('prio');
  ok(await p.evaluate(() => !document.querySelector('[data-field="focus"]')), '6.8 (D1): the Priorities to be Focused on box is off the screen (the strip shows the areas); the Action Points keep the read view');

  await go('mtgnotes');
  let a = await look('pa_actions');
  ok(a.on && a.rvShown && !a.taShown, 'the Action Points show as a read view');
  ok(a.heads[0] === 'Sitamah, please action these for the client Elmer Jonker:' && a.heads.length > 1 && a.heads.slice(1).every(h => /^(?:[1-9]|10)\. /.test(h)), 'its headings are the opening line and (5.9) the groups that have points: ' + a.heads.join(' | '));
  ok(a.big[0] && a.hSize > a.pSize * 1.1 && a.hWeight >= 700 && a.hMarginBottom >= 4, 'it is larger and bold with room under it (' + a.hSize + ' px, ' + a.hWeight + ', ' + a.hMarginBottom + ' px)');
  ok(a.pWeight < 600, 'the points are not bold');
  await p.screenshot({ path: out + '/release48-actions.png' });

  /* the form rewrites the box (Refresh): the read view follows */
  await p.evaluate(() => { FF.store.setField(FF.app.state, 'pa_actions', 'typed by hand'); FF.app.state.pa.edited = true; FF.app.redraw(); }); await p.waitForTimeout(250);          // 6.8 retest 10: no box to type in on screen
  a = await look('pa_actions');
  ok(a.on && a.heads.length === 0, 'text typed by hand has no heading');
  await p.evaluate(() => FF.app.paDraft(true)); await p.waitForTimeout(1500); await p.evaluate(() => FF.app.redraw()); await p.waitForTimeout(200);
  a = await look('pa_actions');
  ok(a.heads.length > 1 && /^Sitamah, please action these for the client Elmer Jonker:$/.test(a.heads[0]) && a.on, 'after Refresh the read view shows the opening line and the group headings again');

  /* the PDF, read as text by the real tool */
  const b64 = await p.evaluate(() => FF.pdf.build(FF.app.state).output('datauristring').split(',')[1]);
  fs.writeFileSync(out + '/release48.pdf', Buffer.from(b64, 'base64'));
  const raw = cp.execFileSync('pdftotext', ['-raw', out + '/release48.pdf', '-']).toString();
  ok(/Sitamah, please action these for the client Elmer Jonker:/.test(raw), 'the PDF has the headings');

  /* the file keeps plain text */
  const saved = await p.evaluate(() => JSON.parse(FF.store.toJSON(FF.app.state)));
  ok(/^Sitamah, please action these/.test(saved.f.pa_actions.v) && !/<|\*\*/.test(saved.f.pa_actions.v), 'the saved file holds plain text');

  for (const w of [1280, 800]) { await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(200); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'at ' + w + ' wide the page does not scroll sideways'); }
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  await b.close(); process.exit(bad ? 1 : 0);
})();
