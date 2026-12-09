/* Small shared helpers. Loads in the browser (window.FF.util) and in Node (module.exports). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.FF = root.FF || {}; root.FF.util = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  var MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

  /* Parse "32 138,50", "R 32,138.50", "1200000" into a number. Empty or unreadable gives 0. */
  function num(v) {
    if (v == null) return 0;
    var s = String(v).replace(/[R\s\xa0]/gi, '');
    if (/^-?\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(s) || /^-?\d{1,3}(?:\.\d{3}){2,}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');        // "1.000,00" and "1.000.000": dots between thousands, a comma for the cents
    if (/,\d{1,2}$/.test(s) && s.indexOf('.') === -1) s = s.replace(/,(\d{1,2})$/, '.$1');
    s = s.replace(/,/g, '').replace(/[^0-9.\-]/g, '');
    var n = parseFloat(s);
    return isNaN(n) ? 0 : n;
  }
  function group(intStr) { return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  /* Rand amounts are always shown with a Rand sign and two decimals, e.g. R 80 200.00 */
  function money2(n) {
    var neg = n < 0, s = Math.abs(n).toFixed(2).split('.');
    return (neg ? '-' : '') + 'R ' + group(s[0]) + '.' + s[1];
  }
  var money = money2;
  /* Tidy what was typed in an amount box: "80200" -> "R 80 200.00". Text that is not an amount is left alone. */
  function formatMoney(v) {
    var s = String(v == null ? '' : v).trim();
    if (s === '') return '';
    if (!/^[Rr]?[\s\d.,\-]*\d[\s\d.,]*$/.test(s)) return v;
    s = s.replace(/^([Rr]?\s*-?\s*[1-9]\d{0,2})\.(\d{3})$/, '$1$2');                         // "6.500" in an amount box is six thousand five hundred (an amount never has three decimals), not 6.50
    return money2(num(s));
  }
  /* Is this an amount that can be added up? Empty is (nothing to add); words such as "about twenty five thousand" are not: a calculation leaves its figure blank rather than count them as R 0. */
  function isAmount(v) {
    var s = String(v == null ? '' : v).trim();
    return s === '' || /^[Rr]?[\s\d.,\-]*\d[\s\d.,]*$/.test(s);
  }

  /* Parse a date typed in any common form. Returns {y,m,d} or null. */
  function parseDate(v) {
    if (!v) return null;
    var s = String(v).trim(), m;
    if ((m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/.exec(s))) return mk(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(s))) return mk(+m[3], +m[2], +m[1]);
    if ((m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2})$/.exec(s))) return mk(twoDigitYear(+m[3]), +m[2], +m[1]);          // "04.11.26" (the way the file names are written) and "01/02/62": a year up to this year's is 20xx, a later one 19xx
    if ((m = /^(\d{1,2})\s+([a-z]+)\.?,?\s+(\d{4})$/i.exec(s))) { var mi = month(m[2]); return mi ? mk(+m[3], mi, +m[1]) : null; }
    if ((m = /^([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/i.exec(s))) { var mj = month(m[1]); return mj ? mk(+m[3], mj, +m[2]) : null; }
    if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(s))) return mk(+m[1], +m[2], +m[3]);
    return null;
  }
  function twoDigitYear(yy) { return yy > new Date().getFullYear() % 100 ? 1900 + yy : 2000 + yy; }
  function month(name) {
    var n = name.toLowerCase();
    if (n.length < 3) return 0;
    for (var i = 0; i < 12; i++) if (MONTHS[i].indexOf(n) === 0) return i + 1;
    return 0;
  }
  function mk(y, m, d) {
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCMonth() !== m - 1) return null;
    return { y: y, m: m, d: d };
  }
  function ageAt(dob, asOf) {
    if (!dob || !asOf) return null;
    var a = asOf.y - dob.y;
    if (asOf.m < dob.m || (asOf.m === dob.m && asOf.d < dob.d)) a--;
    return a;
  }
  function isoToday() { var t = new Date(); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  /* The form shows every date as day/month/year. */
  function formatDate(d) { return d ? pad(d.d) + '/' + pad(d.m) + '/' + d.y : ''; }
  function todayDMY() { return formatDate(parseDate(isoToday())); }
  /* The day of the week of a date ({ y, m, d }): "Friday". */
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function weekdayName(d) { return d ? DAYS[new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay()] : ''; }
  /* A time of day, typed or said: "14:30", "14h30", "14.30", "1430", "9h", "2pm", "2:30 pm". Gives { h, m } (24-hour) or null. An hour from 1 to 6 with no am or pm and no leading zero is the afternoon
     ("2:30" is 14:30): an appointment is not at half past two in the night. "02:30" is kept as typed. */
  function parseTime(v) {
    var s = String(v == null ? '' : v).toLowerCase().replace(/\u00a0/g, ' ').replace(/^\s*(?:at|@)\s*/, '').replace(/\s*(?:hrs?|hours)\.?\s*$/, '').trim();
    var m = /^(\d{1,2})\s*[:h.]\s*(\d{2})\s*(a\.?\s?m\.?|p\.?\s?m\.?)?$/.exec(s) || /^(\d{1,2})\s*h?\s*(a\.?\s?m\.?|p\.?\s?m\.?)$/.exec(s), h, mi, mer;
    if (m) { h = +m[1]; mi = m.length === 4 ? +m[2] : 0; mer = (m.length === 4 ? m[3] : m[2]) || ''; }
    else if ((m = /^(\d{1,2})\s*h$/.exec(s))) { h = +m[1]; mi = 0; mer = ''; }
    else if ((m = /^(\d{2})(\d{2})$/.exec(s))) { h = +m[1]; mi = +m[2]; mer = ''; }
    else return null;
    mer = mer.replace(/[.\s]/g, '');
    if (mi > 59) return null;
    if (mer) { if (h < 1 || h > 12) return null; if (mer === 'pm' && h < 12) h += 12; if (mer === 'am' && h === 12) h = 0; }
    else { if (h > 23) return null; if (h >= 1 && h <= 6 && !/^0/.test(m[1])) h += 12; }
    return { h: h, m: mi };
  }
  /* 24-hour, as the form shows it: 14:30 */
  function formatTime(t) { return t ? pad(t.h) + ':' + pad(t.m) : ''; }
  function longDate(d) { return d ? d.d + ' ' + MONTHS[d.m - 1].replace(/^./, function (c) { return c.toUpperCase(); }) + ' ' + d.y : ''; }

  /* Date of birth encoded in a South African ID number (YYMMDD...). */
  function dobFromSaId(id) {
    var s = String(id || '').replace(/\s/g, '');
    if (!/^\d{13}$/.test(s)) return null;
    var yy = +s.slice(0, 2), mo = +s.slice(2, 4), da = +s.slice(4, 6), d = mk(twoDigitYear(yy), mo, da), now = parseDate(isoToday());
    if (d && now && (d.y * 10000 + d.m * 100 + d.d) > (now.y * 10000 + now.m * 100 + now.d)) d = mk(1900 + yy, mo, da);      // a 2000s birth date that is still to come is a 1900s one (00 to 26 are not always this century)
    return d;
  }
  /* Luhn check used by South African ID numbers. */
  /* The four digits after the date of birth in a South African ID number say the sex: 5000 and over is male, below that female. */
  function sexFromSaId(id) {
    var s = String(id || '').replace(/\s/g, '');
    if (!/^\d{13}$/.test(s)) return null;
    return +s.slice(6, 10) >= 5000 ? 'Male' : 'Female';
  }
  /* "Anna Maria Kuiper" -> { first: 'Anna Maria', last: 'Kuiper' }; "Jan van der Merwe" -> { first: 'Jan', last: 'van der Merwe' }. A surname given as hint (the father's) is split off when the name ends with it. */
  var NAME_PARTICLES = ['van', 'der', 'den', 'de', 'du', 'le', 'la', 'von', 'bin', 'al', 'da', 'di', 'ten', 'ter', 'te'];
  function splitFullName(full, hint) {
    var w = String(full == null ? '' : full).trim().split(/\s+/).filter(Boolean), h = String(hint == null ? '' : hint).trim().toLowerCase().split(/\s+/).filter(Boolean), i;
    if (w.length < 2) return { first: w[0] || '', last: '' };
    if (h.length && w.length > h.length && w.slice(-h.length).join(' ').toLowerCase() === h.join(' ')) return { first: w.slice(0, w.length - h.length).join(' '), last: w.slice(-h.length).join(' ') };
    i = w.length - 1;
    while (i > 1 && NAME_PARTICLES.indexOf(w[i - 1].toLowerCase()) >= 0) i--;
    return { first: w.slice(0, i).join(' '), last: w.slice(i).join(' ') };
  }
  /* Risk Application 2.0 (Paul 09/12 13:38): the Title from the Fact Find: a man Mr (whatever his status); a woman Divorced Ms, Married (every form, civil union) Mrs, Single Miss; the gender from the Fact Find's box, else the SA ID
     number (digits 7 to 10: 0000-4999 female, 5000-9999 male). Separated and Widowed are Mrs (Paul 13:40); a life-partner or unknown-status woman: no Title and a note. Returns { title, note }. */
  var TITLE_MARRIED = /^(married|customary marriage|civil union|life partner)/i;   // Paul 09/12: Life partner is Mrs
  function titleFor(gender, marital, idno) {
    var g = /^m(ale)?$/i.test(String(gender || '').trim()) ? 'Male' : /^f(emale)?$/i.test(String(gender || '').trim()) ? 'Female' : sexFromSaId(idno);
    var m = String(marital || '').trim();
    if (g === 'Male') return { title: 'Mr', note: '' };
    if (g !== 'Female') return { title: '', note: 'Title not set: gender not known' };
    if (/^divorced/i.test(m)) return { title: 'Ms', note: '' };
    if (TITLE_MARRIED.test(m) || /^(separated|widowed)/i.test(m)) return { title: 'Mrs', note: '' };          // Paul 13:40: Separated and Widowed are Mrs
    if (/^single/i.test(m)) return { title: 'Miss', note: '' };
    if (!m) return { title: 'Ms', note: '' };          // Paul 09/12 16:26 (Studio 3.10.9, item 10): a woman with a blank marital status is Ms
    return { title: '', note: 'Title not set: marital status ' + m };
  }
  function saIdValid(id) {
    var s = String(id || '').replace(/\s/g, '');
    if (!/^\d{13}$/.test(s) || !dobFromSaId(s)) return false;
    var sum = 0, alt = false;
    for (var i = 12; i >= 0; i--) { var n = +s[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } sum += n; alt = !alt; }
    return sum % 10 === 0;
  }
  /* ---------- Term left on a debt: always a number of months ----------
     "20 years" is 240, "5 years 6 months" is 66, "18 months" is 18, "two and a half years" is 30, "until my age 65" is the months from the meeting date to the client's 65th birthday (needs the date of birth).
     A bare number is months. "Max term" (the default for a credit card and revolving credit, which have no term) is left as it is.
     raw: what was said or typed. opts: { dob: {y,m,d}, on: {y,m,d} (the meeting date; today when missing) }.
     -> { months: n } | { needs: 'dob', age: n } (an age was given and the date of birth is not on the form yet) | { keep: true } (Max term) | null (not a term: left as typed). */
  var TERM_SMALL = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  var TERM_TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  /* Number words in a stretch of text become digits: "twenty five years" -> "25 years", "a hundred and twenty months" -> "120 months". */
  function termDigits(t) {
    var tk = t.split(/\s+/), out = [], i = 0;
    var isW = function (w) { return TERM_SMALL.hasOwnProperty(w) || TERM_TENS.hasOwnProperty(w) || w === 'hundred'; };
    while (i < tk.length) {
      if (isW(tk[i]) || (tk[i] === 'a' && tk[i + 1] === 'hundred')) {
        var cur = 0, any = false;
        while (i < tk.length) {
          var w = tk[i];
          if (TERM_SMALL.hasOwnProperty(w)) { cur += TERM_SMALL[w]; any = true; }
          else if (TERM_TENS.hasOwnProperty(w)) { cur += TERM_TENS[w]; any = true; }
          else if (w === 'hundred') { cur = (cur || 1) * 100; any = true; }
          else if (w === 'a' && tk[i + 1] === 'hundred') { /* "a hundred" */ }
          else if (w === 'and' && any && isW(tk[i + 1] || '') && /hundred/.test(tk[i - 1] || '')) { /* "a hundred and twenty" */ }
          else break;
          i++;
        }
        out.push(String(cur));
      } else { out.push(tk[i]); i++; }
    }
    return out.join(' ');
  }
  function monthsBetween(a, b) { return (b.y - a.y) * 12 + (b.m - a.m) + (b.d - a.d) / 30.4375; }
  function termMonths(raw, opts) {
    var t = String(raw == null ? '' : raw).toLowerCase().replace(/[‘’`]/g, "'").replace(/[,;]/g, ' ').replace(/\s+/g, ' ').trim(), m;
    if (!t) return null;
    if (/^max(?:imum)?\s+term$/.test(t)) return { keep: true };
    if (/^\d+(?:\.\d+)?$/.test(t)) return { months: Math.round(parseFloat(t)) };                          // typed digits alone: months
    t = t.replace(/\ba year and a half\b/g, '1.5 years').replace(/\bhalf a year\b/g, '0.5 years').replace(/\ba year\b/g, '1 year').replace(/\ba month\b/g, '1 month');
    t = termDigits(t).replace(/(\d+(?:\.\d+)?) and a half\b/g, function (x, n) { return (parseFloat(n) + 0.5) + ''; });
    var re = /(\d+(?:\.\d+)?)\s*(years?|yrs?|months?|mths?)\b/g, total = 0, found = false;
    while ((m = re.exec(t))) { total += parseFloat(m[1]) * (/^y/.test(m[2]) ? 12 : 1); found = true; }
    if (found) { var mo = Math.round(total); return mo >= 0 && mo <= 1200 ? { months: mo } : null; }
    var age = /\b(?:until|till|til|up until|up to|to|by)\b([^0-9]{0,30}?)\b(\d{2,3})(?:st|nd|rd|th)?\b/.exec(t);
    if (age && +age[2] >= 18 && +age[2] <= 100 && !/\b(?:year|month|years|months)\b/.test(age[1])) {
      var a = +age[2], dob = opts && opts.dob;
      if (!dob) return { needs: 'dob', age: a };
      var on = (opts && opts.on) || parseDate(isoToday()), mo2 = Math.round(monthsBetween(on, { y: dob.y + a, m: dob.m, d: dob.d }));
      return mo2 >= 0 && mo2 <= 1200 ? { months: mo2 } : null;
    }
    return null;
  }
  /* A heading line in a box of notes written by a skill (Current Client File Summary Notes): no lower-case letters, at least four characters, and not a point ("- ..."). The text itself stays plain;
     the screen's read view and the PDF show such a line in bold. */
  function isHeadingLine(line) {
    var s = String(line == null ? '' : line).trim();
    return s.length >= 4 && s === s.toUpperCase() && s.indexOf('- ') !== 0;
  }
  /* Which lines of a box with bold headings are headings (the field's `heads` in schema.js). 1: notes written by a skill (all capitals, isHeadingLine). 'focus': the numbered area titles of Priorities to be Focused on
     ("1. Personal Risk Covers"). 'pa': the line the form puts at the top of the Action Points ("Sitamah, please action these for the client Elmer Jonker:"). The text in the file is always plain. */
  function headingKind(kind, line) {
    var s = String(line == null ? '' : line).trim();
    if (kind === 'focus') return /^\d{1,2}\.\s+[^\s:][^:]{0,56}$/.test(s);
    if (kind === 'pa') return /^[A-Z][A-Za-z'\-]*, please action these for .+:$/.test(s) || /^(?:[1-9]|10)\.\s+(?:Paperwork|Personal risk|Business assurance|Retirement|Investments|Education|Medical aid and gap|Will|Short-term|Next meeting)$/.test(s);      // 5.9: the headings of the seven groups too
    return isHeadingLine(s);
  }
  /* The headings of Priorities to be Focused on and of the Action Points are larger as well as bold (4.8); the Current Client notes' stay bold at the size of the text. */
  function headingBig(kind) { return kind === 'focus' || kind === 'pa'; }
  /* A percentage box (the ACI value and the ABI boxes of the BrightRock Risk Calculation): a number typed alone gets its %. "5" is "5%", "7,5" is "7.5%", "5 %" is "5%"; "?" and any words are left as they are. */
  function formatPct(v) {
    var t = String(v == null ? '' : v).trim(), m = /^(\d{1,3}(?:[.,]\d{1,2})?)\s*%?$/.exec(t);
    return m ? m[1].replace(',', '.') + '%' : t;
  }
  /* ---- Writing a file into the folder the adviser picked, and PROVING it was written (4.9, corrected in 5.0) ----
     Chrome writes to a temporary file beside the real one ("<file>.crswap", 7 characters longer than the file) and swaps it in when the write is closed. THE CAUSE OF THE FAILED SAVES (measured on the adviser's
     computer, 18 November 2026): Windows allows 259 characters for a whole path, and when the folders plus the file name plus ".crswap" come to more, Chrome's close() fails with "A requested file or directory
     could not be found at the time an operation was processed" (NotFoundError), every time, and the file that the Save window had already created, or the good file that was there, stays EMPTY: it looks saved and
     will not open. (4.9 first blamed OneDrive: that was wrong, and so were its retries for this error.) So: every write is read back (its size, and "%PDF-" at the start of a PDF); NotFoundError is NEVER retried (it fails
     the same way every time, the pauses would only delay the message); any other failed or unproven write is tried again after a pause; after the last try, or at once for NotFoundError, it rejects with .failed = true,
     and the page keeps the work (a copy is downloaded) and says so plainly (saveFailText). The adviser saying Cancel, or Chrome refusing permission, is never retried and never reported as a failure. */
  var WRITE_PAUSES = [800, 2000];
  function writeVerified(handle, blob, opts) {
    opts = opts || {};
    var pauses = opts.pauses || api.WRITE_PAUSES, tries = pauses.length + 1, attempt = 0,
      sleep = opts.sleep || function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    function bad(msg, zero) { var e = new Error(msg); e.name = 'VerifyError'; if (zero) e.zero = true; return e; }
    function fail(e) {
      var f = new Error(e && e.message ? e.message : 'The file could not be written.'); f.name = (e && e.name) || 'Error'; f.failed = true; f.tries = attempt;
      if (e && e.zero) f.zero = true;
      return f;
    }
    function check() {
      if (!handle.getFile) return { size: blob.size, tries: attempt, checked: false };
      return handle.getFile().then(function (f) {
        if (typeof f.size === 'number' && f.size !== blob.size) throw bad('The file in the folder is ' + f.size + ' bytes, not the ' + blob.size + ' that were written.', f.size === 0);
        if (!opts.pdf || typeof f.slice !== 'function') return { size: typeof f.size === 'number' ? f.size : blob.size, tries: attempt, checked: typeof f.size === 'number' };
        return f.slice(0, 5).text().then(function (head) {
          if (head !== '%PDF-') throw bad('The file in the folder does not start like a PDF.');
          return { size: f.size, tries: attempt, checked: true };
        });
      });
    }
    function one() {
      attempt++;
      return handle.createWritable().then(function (w) { return w.write(blob).then(function () { return w.close(); }); }).then(check);
    }
    function go() {
      return one().catch(function (e) {
        if (e && (e.name === 'AbortError' || e.name === 'NotAllowedError' || e.name === 'SecurityError')) throw e;
        if ((e && e.name === 'NotFoundError') || attempt >= tries) throw fail(e);
        return sleep(pauses[attempt - 1]).then(go);
      });
    }
    return go();
  }
  /* "84.3 KB" */
  function formatSize(n) { n = +n || 0; return n < 1024 ? n + ' bytes' : n < 1048576 ? (Math.round(n / 102.4) / 10) + ' KB' : (Math.round(n / 104857.6) / 10) + ' MB'; }
  /* Which kind of failure: 'path' for NotFoundError (the folder path and file name too long for Windows, or the folder moved or renamed) and for a read-back that found 0 bytes; 'other' for everything else. */
  function saveFailKind(err) { return err && (err.name === 'NotFoundError' || err.zero === true) ? 'path' : 'other'; }
  /* What the page says when a file could not be written into the folder: the truth about the cause, that the work is kept (where), and that the file in the folder may now be EMPTY. OneDrive is named only for other errors. */
  function saveFailText(name, err, downloaded) {
    var n = String(name || 'this file'), len = n.length, said = err && err.message ? String(err.message).replace(/\.\s*$/, '') : '',
      detail = ' (File name: ' + len + ' characters.' + (said ? ' Chrome said: ' + said + '.' : '') + ')',
      kept = downloaded ? ' Your work is kept: a copy is in your Downloads folder. Ask Claude to put it in the client’s folder, or save it in a folder with a shorter name.' : ' Your work is kept in this page: do not close it. Save it in a folder with a shorter name.',
      empty = ' The file in the folder may now be EMPTY: do not use it.';
    if (saveFailKind(err) === 'path') {
      return 'Windows could not save ' + n + ': the folder path and file name together are too long (Windows allows 260 characters), or the folder was moved or renamed.' + kept + empty + detail;
    }
    return 'Could not save ' + n + ' into that folder. This can mean OneDrive was busy syncing it.' +
      (downloaded ? ' A copy was downloaded to your Downloads folder instead: move it into the client’s folder.' : ' Your work is kept in this page: do not close it.') + empty + detail;
  }
  var api = { WRITE_PAUSES: WRITE_PAUSES, writeVerified: writeVerified, formatSize: formatSize, saveFailKind: saveFailKind, saveFailText: saveFailText, formatPct: formatPct, isHeadingLine: isHeadingLine, headingKind: headingKind, headingBig: headingBig, sexFromSaId: sexFromSaId, titleFor: titleFor, splitFullName: splitFullName, num: num, money: money, money2: money2, formatMoney: formatMoney, isAmount: isAmount, parseDate: parseDate, weekdayName: weekdayName, parseTime: parseTime, formatTime: formatTime, ageAt: ageAt, isoToday: isoToday, termMonths: termMonths, formatDate: formatDate, todayDMY: todayDMY, longDate: longDate, dobFromSaId: dobFromSaId, saIdValid: saIdValid };
  return api;
});
