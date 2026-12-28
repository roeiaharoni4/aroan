/**
 * ממיר הזמנות לריווחית — קובץ מרוכז: כל החנויות בגיליון אחד, עם עמודת "שם חנות".
 * קובץ בלי עמודה כזאת נקרא כמו קודם (order-form.js): קובץ = הזמנה אחת.
 */
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var api = factory(node
    ? Object.assign({}, require('./text.js'), require('./order-form.js'), require('./rivhit-file.js'))
    : root.RivhitCore);
  if (node) module.exports = api;
  else root.RivhitCore = Object.assign(root.RivhitCore || {}, api);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C) {
  'use strict';

  var TOTAL_RE = /^(סה"?כ|סך)/;
  var GRAND_RE = /^(סה"?כ|סך)\s*(ה?כללי|הכל|הכול)?$/;
  var STREET_MAX = 30;

  function cellText(v) { return typeof v === 'string' ? C.normalizeText(v) : ''; }
  function round2(n) { return Math.round(n * 100) / 100; }

  // כותרת של גיליון מרוכז (מחיר + כמות + שם חנות) ⇒ אינדקסי העמודות, אחרת null
  function findBatchHeader(row) {
    var base = C.findHeader(row);
    if (!base) return null;
    var texts = row.map(cellText);
    function find(re) {
      for (var i = 0; i < texts.length; i++) {
        if (i !== base.qty && i !== base.price && i !== base.note && re.test(texts[i])) return i;
      }
      return -1;
    }
    var cols = {
      store: find(/^(שם )?ה?(חנות|סניף)$/), complex: find(/^(שם )?ה?מתחם$/), desc: find(/תי?אור|פריט|מוצר/),
      sum: find(TOTAL_RE), qty: base.qty, price: base.price, note: base.note
    };
    return cols.store < 0 || cols.desc < 0 ? null : cols;
  }

  // שורות של גיליון אחד, לפי חנות. cols — לגיליון חנות שאין בו שורת כותרת.
  function readSheet(sheet, cols, warnings) {
    var stores = [], byKey = {}, last = '', lastComplex = '';
    var group = { qty: 0, sum: 0 }, all = { qty: 0, sum: 0 };

    function compare(label, got, row) {
      var qty = C.toNumber(row[cols.qty]);
      var sum = cols.sum >= 0 ? C.toNumber(row[cols.sum]) : null;
      if (typeof qty === 'number' && !isNaN(qty) && Math.abs(qty - got.qty) > 0.001) {
        warnings.push(label + ': בקובץ רשומה כמות ' + C.formatNumber(qty) + ', ובשורות יש ' + C.formatNumber(got.qty));
      }
      if (typeof sum === 'number' && !isNaN(sum) && Math.abs(sum - got.sum) > 0.011) {
        warnings.push(label + ': בקובץ רשום ' + round2(sum).toFixed(2) + ' ₪, ולפי השורות יוצא ' + round2(got.sum).toFixed(2) + ' ₪');
      }
    }

    (sheet.rows || []).forEach(function (row, r) {
      if (!row) return;
      var header = findBatchHeader(row);
      if (header) { cols = header; return; }
      if (!cols) return;
      var store = C.normalizeText(row[cols.store]);
      var complex = cols.complex >= 0 ? C.normalizeText(row[cols.complex]) : '';
      var desc = C.normalizeText(row[cols.desc]);
      var label = [store, complex, desc].filter(function (t) { return TOTAL_RE.test(t); })[0];
      if (label) {
        if (GRAND_RE.test(label)) compare('סה"כ כללי', all, row);
        else compare(label, group, row);
        group = { qty: 0, sum: 0 };
        last = lastComplex = '';
        return;
      }
      // תא ממוזג: שם החנות כתוב רק בשורה הראשונה שלה
      if (store) { last = store; lastComplex = complex; }
      var qty = C.toNumber(row[cols.qty]);
      if (qty === null || qty === 0) return;
      var price = C.toNumber(row[cols.price]);
      if (!desc) {
        warnings.push('גיליון "' + sheet.name + '", שורה ' + ((sheet.firstRow || 1) + r) + ': יש כמות בלי תיאור פריט — השורה לא נכנסה');
        return;
      }
      var key = C.descKey(last);
      if (!byKey[key]) {
        byKey[key] = { branch: last, complex: lastComplex, lines: [] };
        stores.push(byKey[key]);
      }
      byKey[key].lines.push({
        sheet: sheet.name || '', row: (sheet.firstRow || 1) + r, desc: desc,
        qty: qty, qtyText: C.normalizeText(row[cols.qty]), price: price,
        note: cols.note >= 0 ? C.normalizeText(row[cols.note]) : ''
      });
      [group, all].forEach(function (g) {
        if (!isNaN(qty)) g.qty += qty;
        if (!isNaN(qty) && typeof price === 'number' && !isNaN(price)) g.sum += qty * price;
      });
    });
    return stores;
  }

  function signature(store) {
    return store.lines.map(function (l) { return C.descKey(l.desc) + '|' + l.qty + '|' + l.price; }).sort().join('\n');
  }

  // קובץ הזמנה ⇒ {batch, orders: [{branch, complex, lines}], warnings}
  function parseOrderFile(sheets, fileName) {
    sheets = sheets || [];
    var main = null, mainCols = null, mainStores = [], mainWarnings = [];
    sheets.forEach(function (s) {
      var cols = null;
      (s.rows || []).some(function (row) { cols = findBatchHeader(row); return !!cols; });
      if (!cols) return;
      var w = [], stores = readSheet(s, null, w);
      if (!main || stores.length > mainStores.length) {
        main = s; mainCols = cols; mainStores = stores; mainWarnings = w;
      }
    });
    if (!main) {
      return {
        batch: false, warnings: [],
        orders: [{ branch: C.branchFromFilename(fileName), complex: '', lines: C.parseWorkbook(sheets) }]
      };
    }

    var orders = mainStores.slice(), warnings = mainWarnings, byKey = {};
    orders.forEach(function (o) { byKey[C.descKey(o.branch)] = o; });
    sheets.forEach(function (s) {
      if (s === main) return;
      // גיליונות סיכום: יש בהם כותרת, אבל בלי עמודת חנות
      var hasOther = (s.rows || []).some(function (row) {
        return row && !findBatchHeader(row) && row.some(function (c) { return cellText(c).indexOf('כמות') === 0; });
      });
      if (hasOther) return;
      readSheet(s, mainCols, []).forEach(function (st) {
        if (!st.branch) return;
        var same = byKey[C.descKey(st.branch)];
        if (!same) {
          byKey[C.descKey(st.branch)] = st;
          orders.push(st);
          warnings.push('החנות "' + st.branch + '" מופיעה רק בגיליון "' + s.name + '" ולא בגיליון המרוכז — היא נוספה');
        } else if (signature(same) !== signature(st)) {
          warnings.push('החנות "' + st.branch + '": השורות בגיליון "' + s.name + '" שונות מהגיליון המרוכז. נלקח הגיליון המרוכז');
        }
      });
    });
    return { batch: true, orders: orders, warnings: warnings };
  }

  // שמות ארוכים מ-30 תווים (שדה הרחוב בריווחית) ⇒ הקיצור שהוגדר ב-mapping.json
  function shortBranch(name, list) {
    var key = C.descKey(name);
    var hit = (list || []).filter(function (e) { return C.descKey(e.name) === key; })[0];
    return hit ? hit.short : name;
  }

  // מה ייכנס למסמך כשהשם ארוך מדי, או '' כשהוא נכנס כולו
  function cutBranch(name) {
    var n = C.normalizeText(name);
    return n.length > STREET_MAX ? n.slice(0, STREET_MAX) : '';
  }

  // קובץ מרוכז הוא עשרות מסמכים, והמספר הפנימי הרגיל נגמר אחרי 99 ביום. מהמסמך ה-100
  // היום בשנה (001–366) מקבל תוספת 400 — טווח שאינו בשימוש — ויש מקום לעוד 99.
  function nextDocNo(counter, today) {
    var first = C.nextInternalNo(null, today);
    var day = first.counter.day;
    if (!counter || counter.day !== day || counter.n < 99) return C.nextInternalNo(counter, today);
    var n = counter.n + 1;
    if (n > 198) throw new Error('הופקו היום 198 מסמכים — אין מספר פנימי פנוי עד מחר');
    return { no: String(Number(day) + 400) + C.pad2(n - 99), counter: { day: day, n: n } };
  }

  // הזמנות מקובץ מרוכז ⇒ קובץ קליטה לכל מתחם, לפי סדר ההופעה: [{name, orders}].
  // הזמנה מטופס של סניף אחד (בלי batch) מקבלת קובץ משלה. אותו מתחם משני קבצים מרוכזים — לא מתערבב.
  function groupByComplex(orders) {
    var groups = [], byKey = {}, used = {};
    orders.forEach(function (o, i) {
      var key = o.batch ? 'b' + o.batch + '|' + C.descKey(o.complex) : 'o' + i;
      if (!byKey[key]) {
        byKey[key] = { title: o.batch ? o.complex || 'בלי מתחם' : o.branch, batch: !!o.batch, orders: [] };
        groups.push(byKey[key]);
      }
      byKey[key].orders.push(o);
    });
    return groups.map(function (g) {
      var n = g.orders.length;
      var title = g.batch ? g.title + ' - ' + (n === 1 ? 'חנות אחת' : n + ' חנויות') : g.title;
      var base = C.outputFileName([title], 'הזמנה').slice(0, -4), name = base;
      // Windows לא מבדיל בין אותיות גדולות לקטנות
      for (var k = 2; used[name.toLowerCase()]; k++) name = base + ' (' + k + ')';
      used[name.toLowerCase()] = true;
      return { name: name + '.txt', orders: g.orders };
    });
  }

  return {
    groupByComplex: groupByComplex,
    parseOrderFile: parseOrderFile,
    shortBranch: shortBranch,
    cutBranch: cutBranch,
    nextDocNo: nextDocNo
  };
});
