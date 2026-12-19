/* Fact Find 6.8, WR Skills Fixes 1's retest of c1fcc87 (19/12): the screens as Paul approved them, measured on the real page (rule 34) at 1280, 1600 and 1800 wide.
   1 one quote card per row, full width; 2 the details table under the first line, six columns all visible, never folded; 3 a new card starts empty (R0 never shown); 4 the first line Insurer (a drop-down) |
   Policy / CP number | Quote | Type (| Sized at | Amount), one row, BrightRock Fractured hides the details; 5 the Add buttons under the cards, Shortfall only with group risk; 6 RA and investment rows all
   drop-downs, a new RA row Retirement / Retirement annuity; 7 the strip scrolls away, never over the cards; 8 Not a priority one line (Reason + Comment), no banner, Not discussed nothing to fill;
   9 the RGAR labels; 10 Concluding statement and the chosen meeting's action points, no live draft; 11 Meeting info. Invented values only. Fails on c1fcc87. */
const { chromium } = require((process.argv[2]) + '/playwright');
const dir = process.argv[3];
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--no-sandbox'] });
  const errs = [];
  for (const W of [1280, 1600, 1800]) {
    const p = await (await b.newContext({ viewport: { width: W, height: 1000 } })).newPage();
    p.on('pageerror', e => errs.push(W + ': ' + e.message));
    await p.goto('file://' + dir + '/index.html');
    await p.waitForTimeout(300);
    const goto = async sec => { await p.click('.nav button[data-sec="' + sec + '"]'); await p.waitForTimeout(150); };
    const set = (id, v) => p.evaluate(([i, x]) => { FF.store.setField(FF.app.state, i, x, 'typed'); FF.app.redraw(); }, [id, v]);

    if (W === 1800) {          /* 11: Meeting info of a new file */
      await goto('mtginfo');
      const mi = await p.evaluate(() => {
        const lab = id => { const e = document.querySelector('[data-field="' + id + '"]'); return e ? e.querySelector('.l').textContent.trim() : null; };
        const r = id => { const e = document.querySelector('[data-field="' + id + '"]'); return e ? e.getBoundingClientRect() : null; };
        const titles = [].map.call(document.querySelectorAll('.block-title'), x => x.textContent.trim());
        const st = document.querySelector('.stamps'), meetRow = r('meet');
        return { date: FF.app.state.f.date.v, cl: lab('consent'), ch: r('consent').height, mh: meetRow.height, fum: lab('fu_meet'), hint: (document.querySelector('[data-f="on_call"]') || {}).placeholder, titles: titles, stampsBelow: st && st.getBoundingClientRect().top - meetRow.bottom };
      });
      ok(mi.date === '', '11a: First meeting completed is empty on a new file: "' + mi.date + '"');
      ok(/^Consent to record\b/.test(mi.cl) && !/transcribe/.test(mi.cl) && Math.abs(mi.ch - mi.mh) < 4, '11b: Consent to record, on one row with the Meeting line: ' + mi.cl);
      ok(mi.titles.indexOf('Meetings held') < 0 && mi.stampsBelow >= 0 && mi.stampsBelow < 40, '11c: the stamps directly under the Meeting line, no Meetings held heading: ' + Math.round(mi.stampsBelow));
      ok(/^Type\b/.test(mi.fum) && !/meeting/i.test(mi.fum), '11d: the Follow-up line says Type: ' + mi.fum);
      ok(mi.hint === 'e.g. spouse', '11e: Others on the call: e.g. spouse: ' + mi.hint);
    }

    await set('has_group', '');
    await goto('prio');
    /* 5 (Paul 19/12 20:07): group risk not asked yet = no + Shortfall; voice / a skill cannot add one either; a card already in a file stays with its x */
    await p.click('.decbtn[data-dec^="life|"]:nth-child(1)'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => !document.querySelector('[data-prio="life"] [data-rqadd="sf"]')), W + ' 5: group risk empty: no + Shortfall');
    ok(await p.evaluate(() => { const s = FF.app.state; FF.store.setField(s, 'sf_req', 'Request a quote'); FF.store.setField(s, 'bf_sf_req', 'Request a quote'); const n = FF.store.cards(s, 'sf').length; const box = s.f.sf_req.v; return n === 0 && box === '' && FF.store.addCard(s, 'sf', {}) === null; }), W + ' 5: group risk empty: voice or a skill asking for a shortfall adds no card');
    ok(await p.evaluate(() => { const j = JSON.parse(FF.store.toJSON(FF.app.state)); j.f.sf_req = { v: 'Request a quote', st: 'confirmed' }; j.f.sf_ins = { v: 'Discovery', st: 'confirmed' }; j.l.rq = [{ d: { key: 'life.sf', rid: 'x1', kind: 'sf', lane: 'std', ins: 'Discovery', pol: '', type: '', size: '', amt: '', what: '' }, st: 'confirmed' }]; const s2 = FF.store.fromJSON(JSON.stringify(j)); FF.app.state.l.rq = s2.l.rq; FF.app.state.f.sf_req = s2.f.sf_req; FF.app.redraw(); return FF.store.cards(s2, 'sf').length === 1; }), W + ' 5: a Shortfall card already in a file is kept (group risk empty)');
    await goto('prio');
    ok(await p.evaluate(() => !!document.querySelector('[data-card="life.sf"] [data-rqdel="life.sf"]')), W + ' 5: and it shows with its x');
    await p.evaluate(() => { FF.store.delCard(FF.app.state, 'life.sf'); FF.app.redraw(); });
    await set('has_group', 'No');
    await goto('prio');
    /* 5: empty list, buttons under it, no Shortfall without group risk */
    await p.click('.decbtn[data-dec^="life|"]:nth-child(1)'); await p.waitForTimeout(150);
    const e5 = await p.evaluate(() => {
      const sec = document.querySelector('[data-prio="life"]'), none = sec.querySelector('.qnone'), add = sec.querySelector('.qaddline');
      return { none: none && none.textContent.trim(), below: none && add && add.getBoundingClientRect().top > none.getBoundingClientRect().top, sf: !!sec.querySelector('[data-rqadd="sf"]'), lead: add && add.querySelector('.lead').textContent };
    });
    ok(e5.none === 'No quotes asked for yet. Add one with the buttons below.' && e5.below && e5.lead === 'Add a quote:', W + ' 5: the empty list says so and the Add buttons sit under it');
    ok(!e5.sf, W + ' 5: no Shortfall button without group risk');
    await set('has_group', 'Yes'); await goto('prio');
    ok(await p.evaluate(() => !!document.querySelector('[data-prio="life"] [data-rqadd="sf"]')), W + ' 5: the Shortfall button with group risk in place');

    await p.click('[data-rqadd="fna"]'); await p.waitForTimeout(100);
    await p.click('[data-rqadd="red"]'); await p.waitForTimeout(100);
    await p.selectOption('.qcard[data-card^="life.fna"] [data-rqf="ins"]', 'Old Mutual'); await p.waitForTimeout(150);
    await p.selectOption('.qcard[data-card^="life.redq"] [data-rqf="ins"]', 'Discovery'); await p.waitForTimeout(150);
    const m = await p.evaluate(() => {
      const wrap = document.querySelector('[data-prio="life"] .qcards'), wr = wrap.getBoundingClientRect();
      const cs = [].map.call(wrap.querySelectorAll('.qcard'), c => {
        const r = c.getBoundingClientRect(), line = c.querySelector('.qline'), boxes = [].map.call(line.querySelectorAll(':scope > .f'), f => { const x = f.getBoundingClientRect(); return { y: x.top, l: x.left, r: x.right, lab: f.querySelector('.l').textContent.trim(), sel: !!f.querySelector('select'), lh: f.querySelector('.l').getBoundingClientRect().height }; });
        const tb = c.querySelector('table.sqt'), heads = tb ? [].map.call(tb.querySelectorAll('thead th'), th => { const x = th.getBoundingClientRect(); return { t: th.textContent.trim(), l: x.left, r: x.right, vis: x.width > 20 }; }) : [];
        const cells = tb ? [].map.call(tb.querySelectorAll('tbody tr:not(.qdc) input, tbody tr:not(.qdc) select'), e => { const x = e.getBoundingClientRect(); return x.right <= r.right + 1 && x.width > 10; }) : [];
        const vals = [].map.call(c.querySelectorAll('[data-qdf]'), e => e.value).filter(Boolean);
        return { key: c.dataset.card, l: r.left, w: r.width, y: r.top, bottom: r.bottom, boxes: boxes, heads: heads, cellsIn: cells.every(Boolean) && cells.length > 0, folded: !!c.querySelector('details.sqd:not([open])') || !!c.querySelector('details.sqd'), vals: vals, lane: !!c.querySelector('.qlane') };
      });
      const add = document.querySelector('[data-prio="life"] .qaddline').getBoundingClientRect();
      return { ww: wr.width, cs: cs, addTop: add.top };
    });
    /* 1 */
    ok(m.cs.length === 2 && m.cs.every(c => Math.abs(c.w - m.ww) < 3) && m.cs[1].y >= m.cs[0].bottom, W + ' 1: one card per row, full width, stacked: ' + m.cs.map(c => Math.round(c.w)).join('/') + ' of ' + Math.round(m.ww));
    ok(m.addTop > m.cs[1].bottom, W + ' 5: the Add buttons under the cards');
    /* 4 */
    const fna = m.cs[0], red = m.cs[1];
    ok(fna.boxes.map(x => x.lab).join('|') === 'Insurer|Policy / CP number|Quote|Type' && red.boxes.map(x => x.lab).join('|') === 'Insurer|Policy / CP number|Quote|Type|Sized at|Amount (R p.m.)', W + ' 4: the first line: ' + fna.boxes.map(x => x.lab).join('|') + ' / ' + red.boxes.map(x => x.lab).join('|'));
    ok([fna, red].every(c => c.boxes.every(x => x.lh < 24 && x.l >= c.l - 1 && x.r <= c.l + c.w + 1) && (c.w < 840 || c.boxes.every(x => Math.abs(x.y - c.boxes[0].y) < 3))), W + ' 4: each first line on one row on a wide card (a narrow card: two rows of three), no label wraps, nothing past the card: ' + [fna, red].map(c => Math.round(c.w)).join('/'));
    ok(fna.boxes[0].sel && fna.boxes[2].sel && !fna.lane, W + ' 4: Insurer and Quote are drop-downs, no lane label');
    /* 2 */
    const want = ['Amount (R)', 'Term', 'ACI', 'ACI value', 'ABI', 'Waiting period'];
    ok([fna, red].every(c => want.every(h => c.heads.some(x => x.t === h && x.vis && x.r <= c.l + c.w + 1))), W + ' 2: the details table, all six columns visible on the card: ' + fna.heads.map(x => x.t).join('|'));
    ok([fna, red].every(c => c.cellsIn && !c.folded), W + ' 2: every box of the table inside the card, the table not folded');
    /* 3 */
    ok([fna, red].every(c => !c.vals.length), W + ' 3: a new card starts empty: ' + JSON.stringify(fna.vals.concat(red.vals)));
    ok(await p.evaluate(() => !/R\s?0[.,]00/.test(document.querySelector('[data-prio="life"] .qcards').innerText) && ![].some.call(document.querySelectorAll('[data-prio="life"] .qcards input'), e => /^R?\s?0[.,]00$/.test(e.value))), W + ' 3: R 0.00 is never shown');
    /* 4: BrightRock Fractured hides the details */
    await p.selectOption('.qcard[data-card^="life.fna"] [data-rqf="ins"]', 'BrightRock Fractured'); await p.waitForTimeout(150);
    const brf = await p.evaluate(() => { const c = document.querySelector('.qcard.br'); return c && { tb: !!c.querySelector('table.sqt'), note: /Built from the BrightRock Risk Calculation page\./.test(c.textContent) }; });
    ok(brf && !brf.tb && brf.note, W + ' 4: BrightRock Fractured hides the details and says it is built from the Risk Calculation page');
    /* 4: the Quote box changes the kind */
    await p.selectOption('.qcard[data-card^="life.redq"] [data-rqf="kind"]', 'Like-for-like'); await p.waitForTimeout(150);
    ok(await p.evaluate(() => FF.app.state.l.rq.some(r => r.d.kind === 'lfl' && r.d.ins === 'Discovery')), W + ' 4: the Quote box changes the card to Like-for-like');

    /* 7: the strip scrolls away */
    const s7 = await p.evaluate(async () => {
      const st = document.querySelector('.pstrip'), pos = getComputedStyle(st).position;
      const card = document.querySelector('[data-prio="life"] .qcard'); card.scrollIntoView({ block: 'start' }); await new Promise(r => setTimeout(r, 120));
      const a = st.getBoundingClientRect(), c = card.getBoundingClientRect();
      return { pos: pos, over: a.bottom > c.top && a.top < c.bottom && a.bottom > 0 };
    });
    ok(s7.pos !== 'sticky' && s7.pos !== 'fixed' && !s7.over, W + ' 7: the strip scrolls away, never over the cards: ' + s7.pos);

    /* 8: Not a priority one line, Not discussed nothing to fill */
    await p.click('.decbtn[data-dec^="inv|"]:nth-child(4)'); await p.waitForTimeout(150);
    const n8 = await p.evaluate(() => {
      const s = document.querySelector('[data-prio="inv"]'), w = s.querySelector('[data-field="pr_inv_why"]'), c = s.querySelector('[data-field="pr_inv_cm"]') || s.querySelector('.pline68 > .f:nth-child(2)');
      const a = w && w.getBoundingClientRect(), bb = c && c.getBoundingClientRect();
      return { warn: !!s.querySelector('.note.warn'), banner: /The client said this is not a priority/.test(s.textContent), one: a && bb && Math.abs(a.top - bb.top) < 4 && bb.left > a.right - 2, sel: !!(w && w.querySelector('select')) };
    });
    ok(!n8.warn && !n8.banner && n8.one && n8.sel, W + ' 8: Not a priority: Reason (a drop-down) and Comment side by side, no banner: ' + JSON.stringify(n8));
    ok(await p.evaluate(() => !/Not discussed yet\./.test(document.body.textContent)), W + ' 8: no Not discussed yet. box');

    /* 6: RA and investment rows */
    await p.click('.decbtn[data-dec^="ra|"]:nth-child(1)'); await p.waitForTimeout(100);
    await p.click('.decbtn[data-dec^="inv|"]:nth-child(1)'); await p.waitForTimeout(100);
    await p.click('[data-add="raq"]'); await p.waitForTimeout(100);
    await p.click('[data-add="invq"]'); await p.waitForTimeout(100);
    const r6 = await p.evaluate(() => {
      const kinds = (L, i) => ['purpose', 'product', 'ins', 'aci'].map(k => { const e = document.querySelector('[data-l="' + L + '"][data-i="' + i + '"][data-k="' + k + '"]'); return e ? e.tagName : 'none'; });
      const ra = FF.app.state.l.raq, iv = FF.app.state.l.invq;
      return { ra: kinds('raq', ra.length - 1), inv: kinds('invq', iv.length - 1), d: ra[ra.length - 1].d };
    });
    ok(r6.ra.every(t => t === 'SELECT') && r6.inv.every(t => t === 'SELECT'), W + ' 6: Purpose, Product, Insurer and ACI are drop-downs on both: ' + r6.ra.join(',') + ' / ' + r6.inv.join(','));
    ok(r6.d.purpose === 'Retirement' && r6.d.product === 'Retirement annuity', W + ' 6: a new RA row starts Retirement / Retirement annuity');

    if (W === 1800) {
      /* 9: RGAR labels */
      await p.click('.decbtn[data-dec^="rgar|"]:nth-child(1)'); await p.waitForTimeout(150);
      const l9 = await p.evaluate(() => ['ret_age', 'ret_net'].map(id => { const e = document.querySelector('[data-field="' + id + '"] .l'); return e ? e.textContent.trim() : ''; }));
      ok(/When does the client want to retire\? \(age\)/.test(l9[0]) && /Income wanted at retirement, today.s terms \(R p\.m\., net\)/.test(l9[1]), '9: the RGAR labels: ' + l9.join(' / '));
      /* 10: Meeting notes */
      await goto('mtgnotes');
      const m10 = await p.evaluate(() => ({ cs: [].some.call(document.querySelectorAll('.block-title, [data-field="year_short"] .l'), e => /Concluding statement/.test(e.textContent)), ys: /The year in short/.test(document.body.textContent),
        draft: /Plain points from the form|Notes read for these points/.test(document.body.textContent) || !!document.getElementById('paRefresh'), none: /No action points yet/.test(document.body.textContent), pa: FF.app.state.f.pa_actions.v }));
      ok(m10.cs && !m10.ys, '10a: Concluding statement, not The year in short');
      ok(!m10.draft && m10.none && m10.pa === '', '10b: no live draft, no Refresh; with no meeting it says there are no action points yet');
      await p.evaluate(() => {
        FF.store.addRow(FF.app.state, 'mtg', { date: '02/11/2026', type: 'Teams Meeting', pa: '1. Paperwork\n- Send the invented form', pa_state: 'Done: the invented form was sent' });
        FF.store.addRow(FF.app.state, 'mtg', { date: '16/12/2026', type: 'Teams Meeting', pa: '2. Personal risk\n- Ask for an invented quote' });
        FF.app.redraw();
      });
      await goto('mtgnotes');
      const late = await p.evaluate(() => ({ t: [].map.call(document.querySelectorAll('.block-title'), e => e.textContent).join(' | '), body: document.querySelector('.mtgpa') && document.querySelector('.mtgpa').textContent }));
      ok(/Action points for Sitamah \u00b7 meeting held on 16\/12\/2026/.test(late.t) && /Ask for an invented quote/.test(late.body), '10b: the latest meeting\u2019s points under its heading');
      await p.click('[data-mtgsel="0"]'); await p.waitForTimeout(150);
      const early = await p.evaluate(() => ({ t: [].map.call(document.querySelectorAll('.block-title'), e => e.textContent).join(' | '), body: document.body.innerText }));
      ok(/meeting held on 02\/11\/2026/.test(early.t) && /Send the invented form/.test(early.body) && /Done \/ Open \/ Closed/.test(early.body) && /the invented form was sent/.test(early.body), '10b: an earlier meeting\u2019s points with Done / Open / Closed');
    }
    await p.close();
  }
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  await b.close();
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
