/* A picture-only PDF shaped like the real Cover Summary Paul tested on (structure only, nothing of the client): 8 portrait pages of 612 x 792 points, /Rotate 0, every page one or two image XObjects drawn SIDEWAYS
   (the picture's own top runs down the LEFT edge of the page, so the page reads bottom to top until it is turned right once). Each picture has a dark band along its own top edge and a small dark block in its own
   top-left corner, so a check of the drawn canvas can tell upright (band at the top), upside down (band at the bottom) and sideways. Used by tests/browser/t-overview-studio353.js. */
const zlib = require('zlib');
function image(w, h, pageNo) {                                                                            // RGB, the picture's own top rows dark (the band), a dark block in its top-left corner, white elsewhere
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const dark = y < h * 0.12 || (x < w * 0.15 && y < h * 0.35) || (y > h * 0.5 && y < h * 0.5 + 4 && x < w * (0.1 + pageNo * 0.1));
      const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = raw[o + 1] = raw[o + 2] = dark ? 10 : 250;
    }
  }
  return zlib.deflateSync(raw);
}
module.exports = function ryanLikePdf(pages) {
  pages = pages || 8;
  const objs = [];                                                                                        // [number, body (Buffer or string)]
  const W = 612, H = 792, IW = 220, IH = 170;                                                            // the picture is landscape in its own pixels: it fills the portrait page turned on its side
  objs.push([1, '<< /Type /Catalog /Pages 2 0 R >>']);
  const kids = []; let n = 3;
  for (let i = 0; i < pages; i++) {
    const page = n++, content = n++, img = n++, two = i % 3 === 1, img2 = two ? n++ : 0;
    kids.push(page + ' 0 R');
    const xo = '/Im0 ' + img + ' 0 R' + (two ? ' /Im1 ' + img2 + ' 0 R' : '');
    objs.push([page, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Rotate 0 /Resources << /XObject << ' + xo + ' >> >> /Contents ' + content + ' 0 R >>']);
    /* the picture's width runs UP the page and its height runs to the left: its top (row 0) lands on the left edge of the portrait page */
    const c = 'q 0 ' + H + ' -' + W + ' 0 ' + W + ' 0 cm /Im0 Do Q' + (two ? ' q 0 80 -60 0 560 40 cm /Im1 Do Q' : '');
    objs.push([content, '<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream']);
    const d = image(IW, IH, i + 1);
    objs.push([img, Buffer.concat([Buffer.from('<< /Type /XObject /Subtype /Image /Width ' + IW + ' /Height ' + IH + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 3 /Columns ' + IW + ' /BitsPerComponent 8 >> /Length ' + d.length + ' >>\nstream\n', 'latin1'), d, Buffer.from('\nendstream', 'latin1')])]);
    if (two) { const d2 = image(40, 30, 1); objs.push([img2, Buffer.concat([Buffer.from('<< /Type /XObject /Subtype /Image /Width 40 /Height 30 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 3 /Columns 40 /BitsPerComponent 8 >> /Length ' + d2.length + ' >>\nstream\n', 'latin1'), d2, Buffer.from('\nendstream', 'latin1')])]); }
  }
  objs.push([2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + pages + ' >>']);
  objs.sort((a, b) => a[0] - b[0]);
  const parts = [Buffer.from('%PDF-1.5\n%\xe2\xe3\xcf\xd3\n', 'latin1')]; let len = parts[0].length; const offs = [];
  objs.forEach(([num, body]) => { offs[num] = len; const b = Buffer.concat([Buffer.from(num + ' 0 obj\n', 'latin1'), Buffer.isBuffer(body) ? body : Buffer.from(body, 'latin1'), Buffer.from('\nendobj\n', 'latin1')]); parts.push(b); len += b.length; });
  const size = objs.length + 1;
  let x = 'xref\n0 ' + size + '\n0000000000 65535 f \n'; for (let i = 1; i < size; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  x += 'trailer\n<< /Size ' + size + ' /Root 1 0 R >>\nstartxref\n' + len + '\n%%EOF';
  parts.push(Buffer.from(x, 'latin1'));
  return Buffer.concat(parts);
};
