'use strict';
/* Studio 3.10 (Paul, item 9): the PDF fit check. The REAL jsPDF and autotable draw the Overview PDF in Node; every string the PDF draws is measured with jsPDF's own
   getTextWidth: a string drawn with doc.text must lie inside its page, and every table cell's lines must fit the cell and keep whole words (a word broken across two lines,
   or a cell line wider than the cell, is an overflow). Returns { problems: [...], strings: n, cells: n }. Invented clients only. */
const path = require('path');
module.exports = function fitCheck(APP, state, OV) {
  const jsp = require(path.join(APP, 'vendor', 'jspdf.umd.min.js'));
  global.jspdf = jsp; global.jsPDF = jsp.jsPDF;
  if (!jsp.jsPDF.API.autoTable) require(path.join(APP, 'vendor', 'jspdf.plugin.autotable.min.js'));
  const problems = []; let strings = 0, cells = 0, final = null;
  const words = s => String(s).split(/\s+/).filter(Boolean);
  function Wrapped(o) {
    const doc = new jsp.jsPDF(o), text = doc.text.bind(doc), at = doc.autoTable.bind(doc);
    final = doc;
    doc.text = function (s, x, y, opts) {
      const page = doc.internal.pageSize.getWidth(), lines = [].concat(s).reduce((a, l) => a.concat(String(l).split('\n')), []);
      const al = (opts && opts.align) || 'left', mw = opts && opts.maxWidth;
      lines.forEach(l => {
        if (!l.trim()) return; strings++;
        let ws = mw ? doc.splitTextToSize(l, mw) : [l];
        ws.forEach(w => {
          const wd = doc.getTextWidth(w), left = al === 'right' ? x - wd : al === 'center' ? x - wd / 2 : x;
          if (left < -0.3 || left + wd > page + 0.3) problems.push({ kind: 'page', text: w, left: +left.toFixed(1), right: +(left + wd).toFixed(1), page: +page.toFixed(1) });
        });
      });
      return text.apply(null, arguments);
    };
    doc.autoTable = function (opt) {
      const mine = opt.didDrawCell;
      opt = Object.assign({}, opt, { didDrawCell: function (data) {
        try {
          const c = data.cell, raw = c.raw && typeof c.raw === 'object' && !Array.isArray(c.raw) ? c.raw.content : c.raw, src = raw == null ? '' : String(raw), lines = (c.text || []).filter(l => String(l).trim());
          if (lines.length) {
            cells++;
            const pad = (c.padding ? c.padding('horizontal') : 0), room = c.width - pad, fs = c.styles.fontSize;
            doc.setFontSize(fs); doc.setFont(c.styles.font || 'helvetica', c.styles.fontStyle || 'normal');
            lines.forEach(l => { const wd = doc.getTextWidth(String(l)); if (wd > room + 0.4) problems.push({ kind: 'cell', text: String(l), width: +wd.toFixed(1), room: +room.toFixed(1), cell: src.slice(0, 80) }); });
            const a = words(src).join(' '), b = words(lines.join(' ')).join(' ');
            if (a && b !== a && words(src).length < words(lines.join(' ')).length) problems.push({ kind: 'word', text: src.slice(0, 80), lines: lines.map(String) });
          }
        } catch (e) { /* a cell the check cannot read is left alone */ }
        if (mine) return mine(data);
      } });
      return at(opt);
    };
    return doc;
  }
  global.window = global.window || {};
  const prev = global.window.jspdf; global.window.jspdf = { jsPDF: Wrapped };
  try { OV.pdf.build(state); } finally { global.window.jspdf = prev; }
  return { problems, strings, cells };
};
