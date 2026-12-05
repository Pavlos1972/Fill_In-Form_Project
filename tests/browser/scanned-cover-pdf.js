/* A picture-only PDF shaped like the real Cover Summary Paul tested on (structure only, nothing of the client): 8 portrait pages of 612 x 792 points, /Rotate 0, every page one or two image XObjects drawn SIDEWAYS
   (the picture's own top runs down the LEFT edge of the page, so the page reads bottom to top until it is turned right once). Each picture has a dark band along its own top edge and a small dark block in its own
   top-left corner, so a check of the drawn canvas can tell upright (band at the top), upside down (band at the bottom) and sideways. Used by tests/browser/t-overview-studio353.js.
   Studio 3.5.3 (the real document MIXES orientations): scannedCoverPdf(8, { upright: [1, 2, 3, 5, 7, 8], pixel: [4] }) draws pages 1, 2, 3, 5, 7, 8 as normal upright portrait pictures, page 4 sideways in its
   PIXELS (an upright picture whose content lies on its side, as a scan: nothing in the file says it is turned) and the rest (page 6) sideways by the picture's placement (the file's drawing turns it). */
const zlib = require('zlib');
function pixels(w, h, pageNo) {                                                                            // RGB, the picture's own top rows dark (the band), a dark block in its top-left corner, white elsewhere
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const dark = y < h * 0.12 || (x < w * 0.15 && y < h * 0.35) || (y > h * 0.5 && y < h * 0.5 + 4 && x < w * (0.1 + pageNo * 0.1));
      const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = raw[o + 1] = raw[o + 2] = dark ? 10 : 250;
    }
  }
  return raw;
}
function image(w, h, pageNo) { return zlib.deflateSync(pixels(w, h, pageNo)); }
function turnedImage(w, h, pageNo) {                                                                     // the landscape picture w x h laid on its side in an h x w picture: its own top along the LEFT edge
  const src = pixels(w, h, pageNo), raw = Buffer.alloc((h * 3 + 1) * w);
  for (let y = 0; y < w; y++) { raw[y * (h * 3 + 1)] = 0; for (let x = 0; x < h; x++) { const cx = w - 1 - y, cy = x, so = cy * (w * 3 + 1) + 1 + cx * 3, o = y * (h * 3 + 1) + 1 + x * 3; raw[o] = src[so]; raw[o + 1] = src[so + 1]; raw[o + 2] = src[so + 2]; } }
  return zlib.deflateSync(raw);
}
module.exports = function scannedCoverPdf(pages, opt) {
  pages = pages || 8; opt = opt || {}; const UP = opt.upright || [], PX = opt.pixel || [];
  const objs = [];                                                                                        // [number, body (Buffer or string)]
  const W = 612, H = 792, IW = 220, IH = 170;                                                            // the picture is landscape in its own pixels: it fills the portrait page turned on its side
  objs.push([1, '<< /Type /Catalog /Pages 2 0 R >>']);
  const kids = []; let n = 3;
  for (let i = 0; i < pages; i++) {
    const no = i + 1, up = UP.indexOf(no) >= 0, px = !up && PX.indexOf(no) >= 0, flat = up || px;          // flat: the picture is placed upright on the page (upright, or sideways in its pixels)
    const page = n++, content = n++, img = n++, two = !flat && i % 3 === 1, img2 = two ? n++ : 0;
    kids.push(page + ' 0 R');
    const xo = '/Im0 ' + img + ' 0 R' + (two ? ' /Im1 ' + img2 + ' 0 R' : '');
    objs.push([page, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Rotate 0 /Resources << /XObject << ' + xo + ' >> >> /Contents ' + content + ' 0 R >>']);
    /* the picture's width runs UP the page and its height runs to the left: its top (row 0) lands on the left edge of the portrait page */
    const c = flat ? 'q ' + W + ' 0 0 ' + H + ' 0 0 cm /Im0 Do Q' : 'q 0 ' + H + ' -' + W + ' 0 ' + W + ' 0 cm /Im0 Do Q' + (two ? ' q 0 80 -60 0 560 40 cm /Im1 Do Q' : '');
    objs.push([content, '<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream']);
    const iw = flat ? IH : IW, ih = flat ? IW : IH, d = up ? image(IH, IW, i + 1) : px ? turnedImage(IW, IH, i + 1) : image(IW, IH, i + 1);          // an upright page: a portrait picture, its top at the page's top
    objs.push([img, Buffer.concat([Buffer.from('<< /Type /XObject /Subtype /Image /Width ' + iw + ' /Height ' + ih + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 3 /Columns ' + iw + ' /BitsPerComponent 8 >> /Length ' + d.length + ' >>\nstream\n', 'latin1'), d, Buffer.from('\nendstream', 'latin1')])]);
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
