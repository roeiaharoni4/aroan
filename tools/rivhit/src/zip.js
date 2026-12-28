/**
 * ממיר הזמנות לריווחית — קובץ ZIP בלי ספרייה חיצונית.
 * הקבצים נשמרים בלי כיווץ (הם קטנים), ושמות בעברית מסומנים כ-UTF-8 כדי ש-Windows יציג אותם נכון.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RivhitCore = Object.assign(root.RivhitCore || {}, api);
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) {
      c ^= bytes[i];
      for (var k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xEDB88320 : 0);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  // files = [{name, bytes: Uint8Array}], when = Date ⇒ Uint8Array של קובץ ה-ZIP
  function buildZip(files, when) {
    var time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
    var date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
    var parts = [], central = [], offset = 0, centralSize = 0;

    // values = [[גודל בבייטים, ערך], ...]
    function header(values) {
      var size = values.reduce(function (s, v) { return s + v[0]; }, 0);
      var out = new Uint8Array(size), view = new DataView(out.buffer), at = 0;
      values.forEach(function (v) {
        if (v[0] === 2) view.setUint16(at, v[1], true);
        else view.setUint32(at, v[1], true);
        at += v[0];
      });
      return out;
    }

    files.forEach(function (f) {
      var name = new TextEncoder().encode(f.name), size = f.bytes.length;
      // גרסה, דגל 0x0800 (שם ב-UTF-8), שיטה 0 (בלי כיווץ), שעה, תאריך, CRC, גדלים, אורך השם, extra
      var common = [[2, 20], [2, 0x0800], [2, 0], [2, time], [2, date], [4, crc32(f.bytes)],
        [4, size], [4, size], [2, name.length], [2, 0]];
      var local = header([[4, 0x04034b50]].concat(common));
      parts.push(local, name, f.bytes);
      var entry = header([[4, 0x02014b50], [2, 20]].concat(common, [[2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]));
      central.push(entry, name);
      centralSize += entry.length + name.length;
      offset += local.length + name.length + size;
    });

    var end = header([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length],
      [4, centralSize], [4, offset], [2, 0]]);
    var all = parts.concat(central, [end]), zip = new Uint8Array(offset + centralSize + end.length), pos = 0;
    all.forEach(function (p) { zip.set(p, pos); pos += p.length; });
    return zip;
  }

  return { buildZip: buildZip };
});
