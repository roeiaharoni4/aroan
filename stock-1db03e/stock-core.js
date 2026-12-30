/**
 * ספירת מלאי — לוגיקה טהורה (בלי DOM ובלי אחסון).
 * נטען בדפדפן (window.StockCore) ובבדיקות ב-Node: tools/test/stock-core.test.js
 * אפיון: docs/superpowers/specs/2026-12-30-stock-count-design.md
 * תלוי ב-RivhitCore.parseCsv: בדפדפן מ-js/rivhit-core.js, ב-Node ממקורו ב-tools/rivhit/src/site-order.js.
 */
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var parseCsv = node ? require('../tools/rivhit/src/site-order.js').parseCsv : root.RivhitCore.parseCsv;
  var api = factory(parseCsv);
  if (node) module.exports = api;
  else root.StockCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (parseCsv) {
  'use strict';

  var MAX_QTY = 999999;
  var INACTIVE = 'לא פעיל';
  var LIST_HEADER = ['item_num', 'item_name', 'item_part_num'];

  function str(v) { return v == null ? '' : String(v); }
  function round3(n) { return Math.round(n * 1000) / 1000; }
  function round2(n) { return Math.round(n * 100) / 100; }
  function byNum(a, b) {
    var x = Number(a), y = Number(b);
    if (isFinite(x) && isFinite(y) && x !== y) return x - y;
    return a < b ? -1 : a > b ? 1 : 0;
  }
  // מספר פריט כמספר באקסל (ממיין נכון); מספר קטלוגי נשאר טקסט (E301, 0012)
  function numCell(num) { return /^\d{1,15}$/.test(num) ? Number(num) : num; }

  // אותיות קטנות, בלי מירכאות וגרשים מכל הסוגים (ס"מ = ס״מ, יח' = יח׳), רווח אחד
  function normalize(s) {
    return str(s).toLowerCase()
      .replace(/["'`\u05F3\u05F4\u2018\u2019\u201C\u201D]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // ייצוא הפריטים של ריווחית, או הרשימה לסופרים שהעמוד מוציא. עלות — רק אם יש עמודה.
  function parseItemList(text) {
    var s = str(text).replace(/^\uFEFF/, '');
    var first = s.split(/\r?\n/)[0] || '';
    var head = first.split(first.indexOf('\t') >= 0 ? '\t' : ',').map(function (h) {
      return h.replace(/^"|"$/g, '').trim();
    });
    if (head.indexOf('item_num') < 0 || head.indexOf('item_name') < 0) throw new Error('no-columns');

    var items = [], seen = {}, skippedInactive = 0, skippedNoName = 0;
    parseCsv(s).forEach(function (r) {
      var num = str(r.item_num).trim();
      if (!num || seen[num]) return;
      if (str(r.compute_0037).trim() === INACTIVE) { skippedInactive++; return; }
      var name = str(r.item_name).trim();
      if (!name) { skippedNoName++; return; }
      var cost = Number(str(r.item_cost_nis).trim());
      seen[num] = true;
      items.push({
        num: num,
        name: name,
        cat: str(r.item_part_num).trim(),
        cost: str(r.item_cost_nis).trim() !== '' && isFinite(cost) && cost > 0 ? cost : null
      });
    });
    return { items: items, skippedInactive: skippedInactive, skippedNoName: skippedNoName };
  }

  // הרשימה לסופרים: מספר, שם ומספר קטלוגי בלבד — בלי מחירי עלות
  function itemListText(items) {
    var clean = function (v) { return str(v).replace(/[\t\r\n]+/g, ' '); };
    return [LIST_HEADER.join('\t')].concat(items.map(function (i) {
      return [clean(i.num), clean(i.name), clean(i.cat)].join('\t');
    })).join('\r\n') + '\r\n';
  }

  function searchKey(item) {
    if (item._k == null) {
      Object.defineProperty(item, '_k', {
        value: normalize(item.name + ' ' + item.num + ' ' + item.cat), enumerable: false
      });
      Object.defineProperty(item, '_n', { value: normalize(item.name), enumerable: false });
    }
    return item._k;
  }

  // כל מילה צריכה להופיע. סדר: מספר פריט/קטלוגי זהה, שם שמתחיל בשאילתה, השאר — לפי סדר הרשימה.
  function search(items, query, limit) {
    var q = normalize(query);
    if (!q) return [];
    var words = q.split(' ');
    var max = limit || 50;
    var hits = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i], k = searchKey(it), ok = true;
      for (var w = 0; w < words.length; w++) if (k.indexOf(words[w]) < 0) { ok = false; break; }
      if (!ok) continue;
      var score = (normalize(it.num) === q || (it.cat && normalize(it.cat) === q)) ? 0
        : it._n.indexOf(q) === 0 ? 1 : 2;
      hits.push({ it: it, score: score, i: i });
    }
    hits.sort(function (a, b) { return a.score - b.score || a.i - b.i; });
    return hits.slice(0, max).map(function (h) { return h.it; });
  }

  // 0 עד 999,999, עד 3 ספרות אחרי הנקודה. פסיק נחשב נקודה (מקלדות בטלפון).
  function parseQty(input) {
    var s = str(input).trim().replace(',', '.');
    if (!/^\d{1,6}(\.\d{1,3})?$/.test(s)) return null;
    var n = Number(s);
    return n <= MAX_QTY ? n : null;
  }

  function totals(entries) {
    var t = {};
    entries.forEach(function (e) { t[e.num] = round3((t[e.num] || 0) + Number(e.qty)); });
    return t;
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateText(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear();
  }
  function timeText(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  // ---------- הרשימה הנעולה באתר (list.json) ----------
  // AES-GCM עם מפתח מ-PBKDF2 של הקוד. הריפו פומבי: בלי הקוד רואים רק בלגן. נבנה ב-tools/make_stock_list.js.
  var LIST_ITER = 200000;

  // בלי רווחים בקצוות ובלי הבדל בין אותיות גדולות לקטנות (מקלדת בטלפון מגדילה אות ראשונה)
  function normCode(code) { return str(code).trim().toLowerCase(); }

  function b64bytes(s) {
    var bin = atob(str(s)), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }

  // נותן את הטקסט של הרשימה (כמו itemListText). שגיאות: bad-file, bad-code, no-crypto.
  function openList(file, code) {
    var subtle = typeof crypto !== 'undefined' && crypto.subtle;
    if (!subtle || typeof TextEncoder === 'undefined') return Promise.reject(new Error('no-crypto'));
    if (!file || file.v !== 1 || !file.data || !file.salt || !file.iv || !(file.iter > 0)) {
      return Promise.reject(new Error('bad-file'));
    }
    return subtle.importKey('raw', new TextEncoder().encode(normCode(code)), 'PBKDF2', false, ['deriveKey'])
      .then(function (base) {
        return subtle.deriveKey({ name: 'PBKDF2', salt: b64bytes(file.salt), iterations: file.iter, hash: 'SHA-256' },
          base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      })
      .then(function (key) { return subtle.decrypt({ name: 'AES-GCM', iv: b64bytes(file.iv) }, key, b64bytes(file.data)); })
      .then(function (buf) { return new TextDecoder().decode(buf); }, function () { throw new Error('bad-code'); });
  }

  var HEAD = ['מספר פריט', 'מספר קטלוגי', 'שם פריט'];

  // שלושת הגיליונות של קובץ ספירה (מערכי מערכים, לכתיבה ב-SheetJS)
  function countSheets(count) {
    var entries = count.entries || [];
    var t = totals(entries), info = {};
    entries.forEach(function (e) { info[e.num] = e; });
    var nums = Object.keys(t).sort(byNum);
    var summary = [HEAD.concat('כמות')].concat(nums.map(function (n) {
      return [numCell(n), str(info[n].cat), str(info[n].name), t[n]];
    }));
    var detail = [HEAD.concat(['כמות', 'שעה'])].concat(entries.map(function (e) {
      return [numCell(e.num), str(e.cat), str(e.name), Number(e.qty), timeText(e.at)];
    }));
    var meta = [
      ['סופר', str(count.counter)],
      ['תאריך', dateText(count.startedAt)],
      ['מזהה ספירה', str(count.countId)],
      ['שורות', entries.length]
    ];
    return { 'ספירה': summary, 'פירוט': detail, 'פרטים': meta };
  }

  // קובץ ספירה שנקרא בחזרה (SheetJS sheet_to_json עם header: 1)
  function readCount(sheets) {
    var sum = sheets['ספירה'], meta = sheets['פרטים'];
    if (!Array.isArray(sum) || !Array.isArray(meta)) throw new Error('not-count');
    var m = {};
    meta.forEach(function (r) { if (r && r.length) m[str(r[0]).trim()] = str(r[1]).trim(); });
    if (!m['מזהה ספירה']) throw new Error('not-count');
    var rows = [];
    sum.slice(1).forEach(function (r) {
      if (!r) return;
      var num = str(r[0]).trim(), qty = Number(r[3]);
      if (!num || r[3] === '' || r[3] == null || !isFinite(qty) || qty < 0) return;
      rows.push({ num: num, cat: str(r[1]).trim(), name: str(r[2]).trim(), qty: round3(qty) });
    });
    return { counter: m['סופר'] || 'סופר', countId: m['מזהה ספירה'], date: m['תאריך'] || '', rows: rows };
  }

  // איחוד: עמודה לכל ספירה, סה״כ, ואם נטען ייצוא ריווחית — עלות, שווי ופריטים שלא נספרו
  function merge(counts, costItems) {
    var seen = {}, used = {}, cols = [], duplicates = [];
    counts.forEach(function (c) {
      if (seen[c.countId]) { duplicates.push(c.counter); return; }
      seen[c.countId] = true;
      var label = c.counter, k = 2;
      while (used[label]) label = c.counter + ' (' + (k++) + ')';
      used[label] = true;
      cols.push({ label: label, count: c });
    });

    var catalog = null;
    if (costItems) {
      catalog = {};
      costItems.forEach(function (i) { catalog[i.num] = i; });
    }

    var lines = {};
    cols.forEach(function (col, ci) {
      col.count.rows.forEach(function (r) {
        var l = lines[r.num] || (lines[r.num] = { num: r.num, cat: r.cat, name: r.name, per: [] });
        l.per[ci] = round3((l.per[ci] || 0) + r.qty);
      });
    });

    var header = HEAD.concat(cols.map(function (c) { return c.label; }), 'סה״כ');
    if (catalog) header = header.concat(['עלות ליחידה', 'שווי']);
    header.push('הערה');

    var totalValue = catalog ? 0 : null;
    var rows = Object.keys(lines).sort(byNum).map(function (num) {
      var l = lines[num], ref = catalog && catalog[num];
      var per = cols.map(function (c, ci) { return l.per[ci] == null ? '' : l.per[ci]; });
      var counted = per.filter(function (v) { return v !== ''; }).length;
      var total = round3(per.reduce(function (s, v) { return s + (v === '' ? 0 : v); }, 0));
      var notes = [];
      if (counted > 1) notes.push('נספר אצל ' + counted + ' סופרים');
      var row = [numCell(num), ref ? ref.cat : l.cat, ref ? ref.name : l.name].concat(per, total);
      if (catalog) {
        if (!ref) notes.push('לא בייצוא מריווחית');
        else if (ref.cost == null) notes.push('אין עלות בריווחית');
        var value = ref && ref.cost != null ? round2(total * ref.cost) : '';
        if (value !== '') totalValue = round2(totalValue + value);
        row.push(ref && ref.cost != null ? ref.cost : '', value);
      }
      row.push(notes.join('; '));
      return row;
    });

    var notCounted = catalog ? costItems.filter(function (i) { return !lines[i.num]; })
      .sort(function (a, b) { return byNum(a.num, b.num); })
      .map(function (i) { return [numCell(i.num), i.cat, i.name]; }) : [];

    return { header: header, rows: rows, notCounted: notCounted, duplicates: duplicates, totalValue: totalValue };
  }

  // מה כבר נספר (done.json): סכום לכל פריט מקובצי הספירה, ומי ספר — בלי עלויות.
  // נבנה ב-tools/make_stock_done.js, נעול באותו קוד כמו הרשימה, ומוצג לסופרים ליד כל פריט.
  function doneText(counts) {
    var by = {}, days = [], counters = [];
    counts.forEach(function (c) {
      if (c.date && days.indexOf(c.date) < 0) days.push(c.date);
      if (counters.indexOf(c.counter) < 0) counters.push(c.counter);
      c.rows.forEach(function (r) {
        var l = by[r.num] || (by[r.num] = { qty: 0, who: [] });
        l.qty = round3(l.qty + r.qty);
        if (l.who.indexOf(c.counter) < 0) l.who.push(c.counter);
      });
    });
    var nums = Object.keys(by).sort(byNum);
    return JSON.stringify({ v: 1, days: days, counters: counters, items: nums.map(function (n) {
      return [n, by[n].qty, by[n].who.join(', ')];
    }) });
  }

  function readDone(text) {
    var o = JSON.parse(text);
    if (!o || o.v !== 1 || !Array.isArray(o.items)) throw new Error('bad-done');
    var map = {}, n = 0;
    o.items.forEach(function (a) {
      if (!Array.isArray(a) || a[0] == null || !isFinite(Number(a[1]))) return;
      map[String(a[0])] = { qty: Number(a[1]), who: str(a[2]) };
      n++;
    });
    return { days: Array.isArray(o.days) ? o.days.map(str) : [], counters: Array.isArray(o.counters) ? o.counters.map(str) : [], n: n, map: map };
  }

  return {
    MAX_QTY: MAX_QTY,
    normalize: normalize,
    parseItemList: parseItemList,
    itemListText: itemListText,
    search: search,
    parseQty: parseQty,
    totals: totals,
    countSheets: countSheets,
    readCount: readCount,
    merge: merge,
    dateText: dateText,
    round3: round3,
    LIST_ITER: LIST_ITER,
    normCode: normCode,
    openList: openList,
    doneText: doneText,
    readDone: readDone
  };
});
