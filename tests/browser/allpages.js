/* Studio 3.10.49: a Presentation page taller than the screen is split into sub-tabs of its own (the bar '[data-act="ppg"]'); the parts of the other sub-tabs are hidden, so innerText reads only the shown one.
   window.__allText(sel) reads the text of sel on every sub-tab of the page, in order, and goes back to the sub-tab that was shown; window.__showWith(sel) shows the sub-tab holding sel (nothing changes when it is already shown or not on the slide);
   module.exports.wrap(p) makes p.click and p.hover do that first. */
module.exports = ctx => ctx.addInitScript(() => {
  const bar = () => [...document.querySelectorAll('#pSlide [data-act="ppg"]')];
  const go = j => { const b = document.querySelector('#pSlide [data-act="ppg"][data-pg="' + j + '"]'); if (b) b.click(); };
  window.__allText = sel => {
    const el = () => document.querySelector(sel || '#pSlide'), n = bar().length;
    if (!n) return el() ? el().innerText : '';
    const cur = Math.max(0, bar().findIndex(b => b.classList.contains('on'))), t = [];
    for (let j = 0; j < n; j++) { go(j); t.push(el() ? el().innerText : ''); }
    go(cur); return t.join('\n');
  };
  window.__showWith = sel => {
    const vis = () => { const e = document.querySelector(sel); return !e || !!e.getClientRects().length; };
    const n = bar().length; if (!n || vis()) return true;
    const cur = Math.max(0, bar().findIndex(b => b.classList.contains('on')));
    for (let j = 0; j < n; j++) { go(j); const e = document.querySelector(sel); if (e && e.getClientRects().length) return true; }
    go(cur); return false;
  };
});
module.exports.wrap = p => {
  const show = sel => typeof sel === 'string' ? p.evaluate(s => { try { return window.__showWith ? window.__showWith(s) : true; } catch (e) { return true; } }, sel).catch(() => true) : Promise.resolve(true);
  const c = p.click.bind(p), h = p.hover.bind(p);
  p.click = async (sel, o) => { await show(sel); return c(sel, o); };
  p.hover = async (sel, o) => { await show(sel); return h(sel, o); };
  return p;
};
