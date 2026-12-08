/* Studio 3.10 (items 10 and 11): a load now asks "personal or business?" for every policy no document settles. The browser scripts that are not about that question answer it Personal at once
   (what the page showed before 3.10), so they test what they were written for. tests/browser/t-overview-studio310.js tests the question itself and does not use this. */
module.exports = function answerType(ctx) {
  return ctx.addInitScript(() => {
    const go = () => { const d = document.querySelector('dialog.ptypedlg[open]'); if (d && !d.dataset.auto) { d.dataset.auto = '1'; setTimeout(() => { const b = d.querySelector('[data-pt="personal"]'); if (b) b.click(); }, 30); } };
    new MutationObserver(go).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
  });
};
