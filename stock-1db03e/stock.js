/**
 * ספירת מלאי — המסכים והאחסון (סבב 142).
 * הלוגיקה הטהורה ב-stock-core.js. הכל נשמר בטלפון (localStorage) ושום דבר לא נשלח לשרת:
 * הקבצים יוצאים רק בשיתוף (וואטסאפ) או בהורדה.
 */
(function () {
  'use strict';

  var C = window.StockCore, R = window.RivhitCore;
  var ITEMS_KEY = 'aroam_stock_items_v1';
  var COUNT_KEY = 'aroam_stock_count_v1';
  var CODE_KEY = 'aroam_stock_code_v1';
  var BASE = '/stock-1db03e/';
  var LIST_URL = BASE + 'list.json';   // הרשימה הנעולה בקוד (tools/make_stock_list.js)
  var DONE_KEY = 'aroam_stock_done_v1';
  var DONE_URL = BASE + 'done.json';   // מה כבר נספר, נעול באותו קוד (tools/make_stock_done.js)
  // מה שהעמוד צריך בלי רשת. לעדכן יחד עם הגרסאות ב-index.html.
  var OFFLINE_URLS = [BASE, BASE + 'stock-core.js?v=3', BASE + 'stock.js?v=3', LIST_URL,
    '/js/rivhit-core.js?v=4', '/js/lib/xlsx.full.min.js?v=1'];
  var XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

  var $ = function (id) { return document.getElementById(id); };
  var items = [], listMeta = null, count = null, tot = {}, done = null;
  var view = null, prevView = 'count', sheet = null, lastFocus = null;
  var mergeCounts = [], mergeCost = null;

  // ---------- עזרים ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function now() { return new Date().toISOString(); }
  function rid(n) {
    var a = new Uint8Array(n), s = '';
    (window.crypto || window.msCrypto).getRandomValues(a);
    for (var i = 0; i < n; i++) s += 'abcdefghijkmnpqrstuvwxyz23456789'.charAt(a[i] % 32);
    return s;
  }
  function fmt(n) { return Number(n).toLocaleString('he-IL', { maximumFractionDigits: 3 }); }
  function money(n) { return Number(n).toLocaleString('he-IL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(iso) { var d = new Date(iso); return isNaN(d) ? '' : pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  // עטוף בבידוד כיוון (LRI…PDI), אחרת בטקסט עברי "30.12 14:00" מתהפך ל-"14:00 30.12"
  function dayTime(iso) {
    var d = new Date(iso);
    return isNaN(d) ? '' : '\u2066' + pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + ' ' + hhmm(iso) + '\u2069';
  }
  function codes(it) {
    return 'פריט <span class="ltr">' + esc(it.num) + '</span>' +
      (it.cat && it.cat !== it.num ? ' · מק״ט <span class="ltr">' + esc(it.cat) + '</span>' : '');
  }
  // שם קובץ בתוך טקסט עברי: התאריך והסיומת בבידוד כיוון, אחרת "30.12.2026.xlsx" מוצג כ-"xlsx.30.12.2026"
  function fileLabel(name) {
    return String(name).replace(/((?:\d[\d.\-]*)?\.[a-z0-9]{2,5})$/i, '\u2066$1\u2069');
  }
  function safeName(s) { return String(s).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function plural(n, one, many) { return n === 1 ? one : fmt(n) + ' ' + many; }

  // ---------- אחסון ----------
  function readJson(k) {
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; }
  }
  function writeJson(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); $('storage-warn').hidden = true; return true; }
    catch (e) { $('storage-warn').hidden = false; return false; }
  }

  function setItems(list, meta) {
    items = list;
    listMeta = meta;
  }

  function loadState() {
    var l = readJson(ITEMS_KEY);
    if (l && Array.isArray(l.items)) {
      setItems(l.items.filter(Array.isArray).map(function (a) {
        return { num: String(a[0]), name: String(a[1] == null ? '' : a[1]), cat: String(a[2] == null ? '' : a[2]) };
      }).filter(function (i) { return i.num && i.name; }), { at: l.at, n: l.items.length, src: l.src });
    }
    var d = readJson(DONE_KEY);
    if (d && d.at && d.text) { try { done = C.readDone(d.text); done.at = d.at; } catch (e) { done = null; } }
    var c = readJson(COUNT_KEY);
    if (c && typeof c === 'object' && Array.isArray(c.entries) && c.countId) {
      c.entries = c.entries.filter(function (e) {
        return e && e.id && e.num != null && isFinite(Number(e.qty));
      });
      count = c;
    }
    // בדיקה שהשמירה בכלל עובדת (מצב פרטי, עוגיות חסומות)
    try { localStorage.setItem('aroam_stock_probe', '1'); localStorage.removeItem('aroam_stock_probe'); }
    catch (e) { $('storage-warn').hidden = false; }
  }

  // רק מספר, שם ומספר קטלוגי נשמרים בטלפון — גם אם נטען ייצוא עם מחירי עלות
  // src: 'site' — הרשימה הנעולה מהאתר (מתעדכנת לבד), 'file' — מקובץ
  function saveItems(list, at, src) {
    at = at || now();
    src = src || 'file';
    writeJson(ITEMS_KEY, { at: at, src: src, items: list.map(function (i) { return [i.num, i.name, i.cat]; }) });
    setItems(list.map(function (i) { return { num: i.num, name: i.name, cat: i.cat }; }), { at: at, n: list.length, src: src });
  }

  function saveCount() { writeJson(COUNT_KEY, count); }

  function changed() {
    count.changedAt = now();
    tot = C.totals(count.entries);
    saveCount();
    renderHeader();
  }

  // ---------- כותרת ולשוניות ----------
  function countedItems() { return Object.keys(tot).length; }

  function renderHeader() {
    var who = $('who');
    if (count && view !== 'setup') {
      var n = countedItems();
      who.textContent = count.counter + ' · ' + (n === 1 ? 'פריט אחד' : fmt(n) + ' פריטים');
    } else who.textContent = '';
    $('tab-list').textContent = count && count.entries.length ? 'נספרו (' + fmt(countedItems()) + ')' : 'נספרו';
    setTopHeight();
  }

  function setTopHeight() {
    var h = document.querySelector('.top').getBoundingClientRect().height;
    document.querySelector('.search-wrap').style.top = Math.round(h) + 'px';
  }

  var TABS = { count: 1, list: 1, done: 1 };

  function show(v, opts) {
    if (v === 'merge' && view !== 'merge') {
      prevView = view || 'setup';
      if (!(opts && opts.fromPop)) history.pushState({ stockMerge: true }, '');
    }
    view = v;
    ['setup', 'count', 'list', 'done', 'merge'].forEach(function (k) { $('v-' + k).hidden = k !== v; });
    $('tabs').hidden = !TABS[v];
    Array.prototype.forEach.call(document.querySelectorAll('#tabs [data-tab]'), function (b) {
      b.setAttribute('aria-selected', b.getAttribute('data-tab') === v ? 'true' : 'false');
    });
    if (v === 'setup') renderSetup();
    if (v === 'count') renderResults();
    if (v === 'list') renderEntries();
    if (v === 'done') renderDone();
    if (v === 'merge') renderMerge();
    renderHeader();
    window.scrollTo(0, 0);
  }

  // ---------- פתיחה ----------
  function listStatusText() {
    if (!items.length) return 'עוד לא נטענה רשימה.';
    return 'נטענו ' + fmt(items.length) + ' פריטים' + (listMeta && listMeta.at ? ' · ' + dayTime(listMeta.at) : '') + '.';
  }

  function renderSetup() {
    $('setup-list-status').textContent = listStatusText() + (doneNote() ? ' ' + doneNote() : '');
    $('setup-file-label').textContent = items.length ? 'טעינת רשימה אחרת מקובץ' : 'טעינה מקובץ פריטים';
    $('code-box').hidden = !!(items.length && listMeta && listMeta.src === 'site');
    if (count && !$('setup-name').value) $('setup-name').value = count.counter;
  }

  function readFileText(file) {
    return file.arrayBuffer().then(function (buf) { return R.decodeText(new Uint8Array(buf)); });
  }

  // הרשימה הנעולה מהאתר. onlyIfNew — בדיקת עדכון בפתיחה: לא פותחים אם זו אותה רשימה. true כשנטענה.
  function loadSiteList(code, onlyIfNew) {
    return fetch(LIST_URL, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('no-list');
      return r.json();
    }).then(function (file) {
      if (onlyIfNew && listMeta && listMeta.src === 'site' && listMeta.at === file.at) return false;
      return C.openList(file, code).then(function (text) {
        var res = C.parseItemList(text);
        if (!res.items.length) throw new Error('empty');
        saveItems(res.items, file.at, 'site');
        try { localStorage.setItem(CODE_KEY, C.normCode(code)); } catch (e) {}
        return true;
      });
    });
  }

  function submitCode() {
    var code = $('setup-code').value, err = $('setup-code-err'), btn = $('setup-code-go');
    err.textContent = '';
    if (!code.trim()) { err.textContent = 'הקלידו את הקוד.'; $('setup-code').focus(); return; }
    btn.disabled = true;
    btn.textContent = 'טוען…';
    loadSiteList(code, false).then(function () {
      $('setup-code').value = '';
      toast('נטענו ' + fmt(items.length) + ' פריטים');
      renderSetup();
      checkDone();
    }, function (e) {
      var m = e && e.message;
      err.textContent = m === 'bad-code' ? 'הקוד לא נכון. בדקו אותו ונסו שוב.'
        : m === 'no-crypto' ? 'הדפדפן הזה לא יכול לפתוח את הרשימה. נסו בכרום או בספארי.'
        : !navigator.onLine ? 'אין קליטה. בפעם הראשונה צריך קליטה כדי לטעון את הרשימה.'
        : 'לא הצלחנו לטעון את הרשימה. נסו שוב בעוד רגע.';
    }).then(function () {
      btn.disabled = false;
      btn.textContent = 'טעינת הרשימה';
    });
  }

  // טלפון שכבר הקליד קוד: בפתיחה עם קליטה בודקים אם יש רשימה חדשה באתר. רשימה מקובץ לא נדרסת.
  function checkListUpdate() {
    var code = null;
    try { code = localStorage.getItem(CODE_KEY); } catch (e) { code = null; }
    if (!code || !navigator.onLine) return;
    if (items.length && !(listMeta && listMeta.src === 'site')) return;
    loadSiteList(code, true).then(function (fresh) {
      if (!fresh) return;
      toast('רשימת הפריטים עודכנה (' + fmt(items.length) + ' פריטים)');
      if (view === 'setup') renderSetup();
      if (view === 'done') renderDone();
      if (view === 'count') renderResults();
    }, function () {});
  }

  // מה כבר נספר (done.json): נשמר בטלפון ומוצג גם בלי רשת. אם הקובץ ירד מהאתר — הסימון נמחק.
  function storedCode() {
    try { return localStorage.getItem(CODE_KEY); } catch (e) { return null; }
  }
  function loadDone(code) {
    return fetch(DONE_URL, { cache: 'no-cache' }).then(function (r) {
      if (r.status === 404) {
        if (!done) return false;
        done = null;
        try { localStorage.removeItem(DONE_KEY); } catch (e) {}
        return true;
      }
      if (!r.ok) throw new Error('no-done');
      return r.json().then(function (file) {
        if (done && done.at === file.at) return false;
        return C.openList(file, code).then(function (text) {
          var d = C.readDone(text);
          d.at = file.at;
          done = d;
          writeJson(DONE_KEY, { at: file.at, text: text });
          return true;
        });
      });
    });
  }
  function checkDone() {
    var code = storedCode();
    if (!code || !navigator.onLine) return;
    loadDone(code).then(function (fresh) {
      if (!fresh) return;
      if (view === 'count') renderResults();
      if (view === 'setup') renderSetup();
    }, function () {});
  }
  function doneDays() {
    return done && done.days.length ? done.days.map(function (d) { return d.replace(/\.\d{4}$/, ''); }).join(', ') : '';
  }
  function doneNote() {
    if (!done || !done.n) return '';
    return plural(done.n, 'פריט אחד', 'פריטים') + ' כבר נספרו' + (doneDays() ? ' ב-\u2066' + doneDays() + '\u2069' : '') +
      (done.counters.length ? ' (' + done.counters.join(', ') + ')' : '') + '. הם מסומנים ברשימה.';
  }

  // טעינת רשימה מקובץ (ייצוא ריווחית או הרשימה לסופרים). errEl — היכן להציג שגיאה.
  function loadListFile(input, errEl, done) {
    var file = input.files && input.files[0];
    errEl.textContent = '';
    if (!file) return;
    readFileText(file).then(function (text) {
      var r = C.parseItemList(text);
      if (!r.items.length) throw new Error('empty');
      saveItems(r.items);
      var extra = r.skippedInactive ? ' (' + fmt(r.skippedInactive) + ' פריטים לא פעילים לא נכנסו)' : '';
      toast('נטענו ' + fmt(r.items.length) + ' פריטים' + extra);
      if (done) done();
    }).catch(function (e) {
      errEl.textContent = e && e.message === 'no-columns'
        ? 'זה לא קובץ פריטים. צריך את הייצוא מריווחית או את הרשימה שקיבלתם.'
        : e && e.message === 'empty' ? 'לא נמצאו פריטים בקובץ.' : 'לא הצלחנו לקרוא את הקובץ.';
    }).then(function () { input.value = ''; });
  }

  function startCounting() {
    var name = $('setup-name').value.trim();
    $('setup-err').textContent = '';
    if (!items.length) { $('setup-err').textContent = 'קודם טוענים את רשימת הפריטים.'; return; }
    if (!name) { $('setup-err').textContent = 'כתבו את השם שלכם.'; $('setup-name').focus(); return; }
    if (count) count.counter = name;
    else count = { counter: name, countId: rid(10), startedAt: now(), changedAt: null, sentAt: null, entries: [] };
    saveCount();
    tot = C.totals(count.entries);
    show('count');
    $('q').focus();
  }

  // ---------- ספירה ----------
  function itemButton(it, attr) {
    var t = tot[it.num];
    return '<button type="button" class="item" ' + attr + '>' +
      '<span class="it-main"><span class="nm">' + esc(it.name) + '</span><span class="sub">' + codes(it) + '</span></span>' +
      (t != null ? '<span class="badge">נספר: ' + fmt(t) + '</span>' : '') +
      (done && done.map[it.num] ? '<span class="badge badge-prev" title="' + esc(done.map[it.num].who) + '">כבר נספר: ' + fmt(done.map[it.num].qty) + '</span>' : '') +
      '</button>';
  }

  function findItem(num) {
    for (var i = 0; i < items.length; i++) if (items[i].num === num) return items[i];
    return null;
  }

  function renderResults() {
    var q = $('q').value, box = $('results');
    if (!q.trim()) {
      var seen = {}, recent = [];
      for (var i = count.entries.length - 1; i >= 0 && recent.length < 6; i--) {
        var e = count.entries[i];
        if (seen[e.num]) continue;
        seen[e.num] = 1;
        recent.push(findItem(e.num) || { num: e.num, name: e.name, cat: e.cat });
      }
      box.innerHTML = recent.length
        ? '<p class="list-head">נספרו לאחרונה</p>' + recent.map(function (it) { return itemButton(it, 'data-num="' + esc(it.num) + '"'); }).join('')
        : '<p class="empty">מקלידים שם, מספר פריט או מספר קטלוגי, ובוחרים פריט.</p>';
      if (doneNote()) box.innerHTML = '<p class="done-note">' + esc(doneNote()) + '</p>' + box.innerHTML;
      return;
    }
    var hits = C.search(items, q, 50);
    box.innerHTML = hits.length
      ? hits.map(function (it) { return itemButton(it, 'data-num="' + esc(it.num) + '"'); }).join('') +
        (hits.length === 50 ? '<p class="list-head">מוצגות 50 תוצאות ראשונות — הוסיפו מילה לחיפוש.</p>' : '')
      : '<p class="empty">לא נמצא פריט. נסו מילה אחרת או מספר פריט.</p>';
  }

  // ---------- חלון הכמות ----------
  function openSheet(s) {
    sheet = s;
    hideToast();   // הייתה מכסה את כפתורי החלון
    lastFocus = document.activeElement;
    var it = s.item;
    $('sh-name').textContent = it.name;
    $('sh-sub').innerHTML = codes(it);
    var rows = count.entries.filter(function (e) { return e.num === it.num; }).length;
    var t = tot[it.num];
    if (s.mode === 'add') {
      var p = done && done.map[it.num];
      $('sh-already').textContent = (t != null ? 'כבר נספר: ' + fmt(t) + (rows > 1 ? ' (' + rows + ' שורות)' : '') + '. הכמות תתווסף.' : '') +
        (p ? (t != null ? ' ' : '') + 'בספירה הקודמת: ' + fmt(p.qty) + (p.who ? ' (' + p.who + ')' : '') + '.' : '');
      $('sh-qty').value = '';
      $('sh-qty-label').textContent = 'כמות';
      $('sh-ok').textContent = 'הוסף';
      $('sh-del').hidden = true;
    } else {
      $('sh-already').textContent = 'שורה מ-' + hhmm(s.entry.at) + (rows > 1 ? ' · סה״כ לפריט: ' + fmt(t) : '');
      $('sh-qty').value = String(s.entry.qty);
      $('sh-qty-label').textContent = 'כמות בשורה הזו';
      $('sh-ok').textContent = 'שמירה';
      $('sh-del').hidden = false;
    }
    $('sh-err').textContent = '';
    $('sheet').hidden = false;
    history.pushState({ stockSheet: true }, '');
    $('sh-qty').focus();
    if (s.mode === 'edit') $('sh-qty').select();
  }

  function closeSheet(fromPop) {
    if (!sheet) return;
    sheet = null;
    $('sheet').hidden = true;
    if (!fromPop && history.state && history.state.stockSheet) history.back();
  }

  function submitSheet(ev) {
    ev.preventDefault();
    if (!sheet) return;
    var qty = C.parseQty($('sh-qty').value);
    if ($('sh-qty').value.trim() === '') { $('sh-err').textContent = 'הקלידו כמות.'; $('sh-qty').focus(); return; }
    if (qty == null) { $('sh-err').textContent = 'כמות לא תקינה: מספר בין 0 ל-999,999, עד 3 ספרות אחרי הנקודה.'; $('sh-qty').focus(); return; }
    var s = sheet, it = s.item;
    if (s.mode === 'add') {
      count.entries.push({ id: rid(8), num: it.num, name: it.name, cat: it.cat, qty: qty, at: now() });
      changed();
      closeSheet();
      toast('נוסף: ' + it.name + ' · סה״כ ' + fmt(tot[it.num]));
      $('q').value = '';
      renderResults();
      $('q').focus();
    } else {
      s.entry.qty = qty;
      changed();
      closeSheet();
      toast('עודכן: ' + it.name + ' · סה״כ ' + fmt(tot[it.num]));
      renderEntries();
      restoreFocus();
    }
  }

  function deleteFromSheet() {
    if (!sheet || sheet.mode !== 'edit') return;
    var e = sheet.entry, idx = count.entries.indexOf(e);
    if (idx < 0) return;
    count.entries.splice(idx, 1);
    changed();
    closeSheet();
    renderEntries();
    toast('נמחקה שורה: ' + e.name, function () {
      count.entries.splice(Math.min(idx, count.entries.length), 0, e);
      changed();
      if (view === 'list') renderEntries();
    });
  }

  function restoreFocus() {
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }

  // ---------- נספרו ----------
  function renderEntries() {
    var box = $('entries');
    var n = count.entries.length;
    $('list-sum').textContent = n
      ? plural(n, 'שורה אחת', 'שורות') + ' · ' + plural(countedItems(), 'פריט אחד', 'פריטים') + '. לחיצה על שורה — תיקון או מחיקה.'
      : '';
    if (!n) { box.innerHTML = '<p class="empty">עוד לא נספר כלום.</p>'; return; }
    var rowsBy = {};
    count.entries.forEach(function (e) { rowsBy[e.num] = (rowsBy[e.num] || 0) + 1; });
    var html = '';
    for (var i = n - 1; i >= 0; i--) {
      var e = count.entries[i];
      var it = { num: e.num, name: e.name, cat: e.cat };
      html += '<button type="button" class="item" data-id="' + esc(e.id) + '">' +
        '<span class="it-main"><span class="nm">' + esc(e.name) + '</span>' +
        '<span class="sub">' + codes(it) + ' · ' + hhmm(e.at) +
        (rowsBy[e.num] > 1 ? ' · סה״כ לפריט: ' + fmt(tot[e.num]) : '') + '</span></span>' +
        '<span class="qty-big">' + fmt(e.qty) + '</span></button>';
    }
    box.innerHTML = html;
  }

  // ---------- סיום ----------
  function unsent() { return count && count.entries.length && (!count.sentAt || count.sentAt < count.changedAt); }

  function renderDone() {
    var n = count.entries.length;
    var st = n ? plural(countedItems(), 'פריט אחד', 'פריטים') + ' · ' + plural(n, 'שורה אחת', 'שורות') + '. ' : 'עוד לא נספר כלום. ';
    if (n && count.sentAt && !unsent()) st += 'נשלחה ב-' + dayTime(count.sentAt) + '.';
    else if (n && count.sentAt) st += 'יש שינויים מאז השליחה האחרונה (' + dayTime(count.sentAt) + ').';
    else if (n) st += 'עוד לא נשלחה.';
    $('send-status').textContent = st;
    $('send-count').disabled = !n;
    $('counter-name').textContent = count.counter;
    $('list-status').textContent = listStatusText();
    $('share-list').disabled = !items.length;
    $('code-hint').hidden = !!storedCode();
    $('rename-box').hidden = true;
  }

  function xlsxReady() {
    if (window.XLSX) return true;
    toast('רכיב האקסל עוד נטען. נסו שוב בעוד רגע.');
    return false;
  }

  function book(sheets) {
    var X = window.XLSX, wb = X.utils.book_new();
    sheets.forEach(function (s) {
      var ws = X.utils.aoa_to_sheet(s.rows);
      if (s.widths) ws['!cols'] = s.widths.map(function (w) { return { wch: w }; });
      X.utils.book_append_sheet(wb, ws, s.name);
    });
    wb.Workbook = { Views: [{ RTL: true }] };
    return new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })], { type: XLSX_TYPE });
  }

  function download(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  }

  // בטלפון — חלון השיתוף (וואטסאפ, שמירה לקבצים); במחשב — הורדה. true כשהקובץ יצא.
  function deliver(blob, name, title) {
    var file = null;
    try { file = new File([blob], name, { type: blob.type }); } catch (e) { file = null; }
    var touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    if (touch && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      return navigator.share({ files: [file], title: title }).then(function () { return true; }, function (err) {
        if (err && err.name === 'AbortError') return false;
        download(blob, name);
        return true;
      });
    }
    download(blob, name);
    return Promise.resolve(true);
  }

  function sendCount() {
    if (!count.entries.length || !xlsxReady()) return;
    var s = C.countSheets(count);
    var blob = book([
      { name: 'ספירה', rows: s['ספירה'], widths: [11, 13, 46, 10] },
      { name: 'פירוט', rows: s['פירוט'], widths: [11, 13, 46, 10, 13] },
      { name: 'פרטים', rows: s['פרטים'], widths: [14, 24] }
    ]);
    var name = 'ספירה - ' + safeName(count.counter) + ' - ' + C.dateText(now()) + '.xlsx';
    deliver(blob, name, 'ספירת מלאי — ' + count.counter).then(function (ok) {
      if (!ok) return;
      count.sentAt = now();
      saveCount();
      renderDone();
      toast('הספירה יצאה: ' + fileLabel(name));
    });
  }

  function shareList() {
    if (!items.length) return;
    var blob = new Blob(['\uFEFF' + C.itemListText(items)], { type: 'text/plain' });
    deliver(blob, 'רשימת פריטים לספירה.txt', 'רשימת פריטים לספירה');
  }

  function newCount() {
    var n = count.entries.length;
    if (n) {
      var msg = unsent()
        ? 'הספירה הנוכחית (' + fmt(n) + ' שורות) לא נשלחה מאז השינוי האחרון. למחוק אותה בכל זאת?'
        : 'למחוק את ' + fmt(n) + ' השורות ולהתחיל ספירה חדשה?';
      if (!window.confirm(msg)) return;
    }
    count = { counter: count.counter, countId: rid(10), startedAt: now(), changedAt: null, sentAt: null, entries: [] };
    tot = {};
    saveCount();
    toast('התחלנו ספירה חדשה');
    show('count');
  }

  function rename() {
    var v = $('rename-input').value.trim();
    if (!v) { $('rename-input').focus(); return; }
    count.counter = v;
    saveCount();
    renderDone();
    renderHeader();
    toast('השם עודכן');
  }

  // ---------- איחוד ----------
  function renderMerge() {
    var list = $('merge-list');
    list.innerHTML = mergeCounts.map(function (m, i) {
      return '<div class="merge-row"><span><strong>' + esc(m.data.counter) + '</strong> · ' +
        esc(m.data.date) + ' · ' + plural(m.data.rows.length, 'פריט אחד', 'פריטים') + '<br><span class="muted">' + esc(fileLabel(m.file)) + '</span></span>' +
        '<button type="button" class="x" data-rm="' + i + '" aria-label="הסרת הקובץ של ' + esc(m.data.counter) + '">✕</button></div>';
    }).join('');
    $('merge-rivhit-status').textContent = mergeCost
      ? 'נטען: ' + fmt(mergeCost.length) + ' פריטים, ' + fmt(mergeCost.filter(function (i) { return i.cost != null; }).length) + ' מהם עם עלות.'
      : '';
    if (!mergeCounts.length) {
      $('merge-sum').textContent = 'עוד לא נטענו קבצים.';
      $('merge-download').disabled = true;
      return;
    }
    var m = C.merge(mergeCounts.map(function (x) { return x.data; }), mergeCost);
    var txt = plural(mergeCounts.length, 'ספירה אחת', 'ספירות') + ' · ' + plural(m.rows.length, 'פריט אחד', 'פריטים');
    if (m.totalValue != null) txt += ' · שווי ' + money(m.totalValue) + ' ₪';
    if (mergeCost) txt += ' · ' + plural(m.notCounted.length, 'פריט אחד לא נספר', 'פריטים לא נספרו');
    var twice = m.rows.filter(function (r) { return /נספר אצל/.test(r[r.length - 1]); }).length;
    if (twice) txt += twice === 1 ? '. פריט אחד נספר אצל יותר מסופר אחד — כדאי לבדוק שלא נספר פעמיים.'
      : '. ' + fmt(twice) + ' פריטים נספרו אצל יותר מסופר אחד — כדאי לבדוק שלא נספרו פעמיים.';
    $('merge-sum').textContent = txt;
    $('merge-download').disabled = false;
  }

  function addMergeFiles(input) {
    var files = Array.prototype.slice.call(input.files || []);
    var errs = [];
    $('merge-err').textContent = '';
    if (!files.length) return;
    if (!xlsxReady()) { input.value = ''; return; }
    Promise.all(files.map(function (f) {
      return f.arrayBuffer().then(function (buf) {
        var wb = window.XLSX.read(new Uint8Array(buf), { type: 'array' }), sheets = {};
        wb.SheetNames.forEach(function (n) {
          sheets[n] = window.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', raw: true });
        });
        var data = C.readCount(sheets);
        if (mergeCounts.some(function (m) { return m.data.countId === data.countId; })) {
          errs.push(fileLabel(f.name) + ': הקובץ הזה כבר נטען (' + data.counter + ').');
          return;
        }
        mergeCounts.push({ file: f.name, data: data });
      }).catch(function () { errs.push(fileLabel(f.name) + ': זה לא קובץ ספירה.'); });
    })).then(function () {
      $('merge-err').textContent = errs.join(' ');
      input.value = '';
      renderMerge();
    });
  }

  function loadMergeRivhit(input) {
    var file = input.files && input.files[0];
    if (!file) return;
    readFileText(file).then(function (text) {
      var r = C.parseItemList(text);
      mergeCost = r.items;   // בזיכרון בלבד — לא נשמר
    }).catch(function () {
      mergeCost = null;
      $('merge-rivhit-status').textContent = 'זה לא קובץ הייצוא מריווחית.';
    }).then(function () {
      input.value = '';
      if (mergeCost) renderMerge();
    });
  }

  function downloadMerge() {
    if (!mergeCounts.length || !xlsxReady()) return;
    var m = C.merge(mergeCounts.map(function (x) { return x.data; }), mergeCost);
    var main = [m.header].concat(m.rows);
    if (m.totalValue != null) {
      var sum = m.header.map(function () { return ''; });
      sum[2] = 'סה״כ שווי';
      sum[m.header.indexOf('שווי')] = m.totalValue;
      main.push(m.header.map(function () { return ''; }), sum);
    }
    var widths = m.header.map(function (h, i) { return i === 2 ? 46 : h === 'הערה' ? 26 : 12; });
    var sheets = [{ name: 'מאוחד', rows: main, widths: widths }];
    if (mergeCost) {
      sheets.push({ name: 'לא נספרו', rows: [['מספר פריט', 'מספר קטלוגי', 'שם פריט']].concat(m.notCounted), widths: [11, 13, 46] });
    }
    sheets.push({
      name: 'ספירות',
      rows: [['סופר', 'תאריך', 'פריטים', 'קובץ', 'מזהה ספירה']].concat(mergeCounts.map(function (x) {
        return [x.data.counter, x.data.date, x.data.rows.length, x.file, x.data.countId];
      })),
      widths: [16, 12, 10, 40, 14]
    });
    var name = 'ספירת מלאי מאוחדת - ' + C.dateText(now()) + '.xlsx';
    deliver(book(sheets), name, 'ספירת מלאי מאוחדת').then(function (ok) { if (ok) toast('הקובץ המאוחד יצא: ' + fileLabel(name)); });
  }

  // ---------- הודעה קצרה ----------
  var toastTimer = null, undoFn = null;
  function toast(msg, onUndo) {
    $('toast-msg').textContent = msg;
    undoFn = onUndo || null;
    $('toast-undo').hidden = !undoFn;
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, onUndo ? 6000 : 3500);
  }
  function hideToast() {
    clearTimeout(toastTimer);
    $('toast').hidden = true;
    undoFn = null;
  }

  // ---------- עבודה בלי רשת ----------
  function offlineStatus(t) { $('offline-status').textContent = t; }

  function prepareOffline() {
    if (!('serviceWorker' in navigator) || !window.caches) { offlineStatus('הדפדפן הזה לא שומר את העמוד לעבודה בלי רשת.'); return; }
    navigator.serviceWorker.addEventListener('message', function (e) {
      var d = e.data || {};
      if (d.type !== 'aroam-offline-ready') return;
      offlineStatus(d.ok && d.cached === d.total ? 'העמוד שמור בטלפון — עובד גם בלי קליטה.'
        : 'חלק מהעמוד לא נשמר לעבודה בלי רשת. פתחו את העמוד שוב כשיש קליטה.');
    });
    navigator.serviceWorker.register('/sw.js').then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
      return Promise.all(OFFLINE_URLS.map(function (u) { return caches.match(u); })).then(function (found) {
        if (found.every(Boolean)) { offlineStatus('העמוד שמור בטלפון — עובד גם בלי קליטה.'); return; }
        if (!navigator.onLine) { offlineStatus('אין קליטה — העמוד עוד לא נשמר לעבודה בלי רשת.'); return; }
        var target = navigator.serviceWorker.controller || reg.active;
        if (target) target.postMessage({ type: 'aroam-prepare-offline', urls: OFFLINE_URLS });
      });
    }).catch(function () { offlineStatus('לא הצלחנו לשמור את העמוד לעבודה בלי רשת.'); });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  }

  // ---------- חיבור ----------
  function bind() {
    $('setup-file').addEventListener('change', function () {
      loadListFile(this, $('setup-file-err'), renderSetup);
    });
    $('setup-code-go').addEventListener('click', submitCode);
    $('setup-code').addEventListener('keydown', function (e) { if (e.key === 'Enter') submitCode(); });
    $('setup-start').addEventListener('click', startCounting);
    $('setup-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') startCounting(); });

    Array.prototype.forEach.call(document.querySelectorAll('#tabs [data-tab]'), function (b) {
      b.addEventListener('click', function () { show(b.getAttribute('data-tab')); });
    });

    $('q').addEventListener('input', renderResults);
    $('q').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var first = $('results').querySelector('.item');
      if (first && $('q').value.trim()) { e.preventDefault(); first.click(); }
    });
    $('results').addEventListener('click', function (e) {
      var b = e.target.closest('.item');
      if (!b) return;
      var num = b.getAttribute('data-num');
      var it = findItem(num);
      if (!it) {
        var last = null;
        count.entries.forEach(function (x) { if (x.num === num) last = x; });
        it = last && { num: last.num, name: last.name, cat: last.cat };
      }
      if (it) openSheet({ mode: 'add', item: it });
    });

    $('entries').addEventListener('click', function (e) {
      var b = e.target.closest('.item');
      if (!b) return;
      var id = b.getAttribute('data-id');
      var entry = count.entries.filter(function (x) { return x.id === id; })[0];
      if (entry) openSheet({ mode: 'edit', entry: entry, item: { num: entry.num, name: entry.name, cat: entry.cat } });
    });

    $('sh-form').addEventListener('submit', submitSheet);
    $('sh-cancel').addEventListener('click', function () { closeSheet(); restoreFocus(); });
    $('sh-del').addEventListener('click', deleteFromSheet);
    $('sheet').addEventListener('click', function (e) { if (e.target === this) { closeSheet(); restoreFocus(); } });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && sheet) { closeSheet(); restoreFocus(); }
    });
    // Tab נשאר בתוך החלון
    $('sh-form').addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = Array.prototype.filter.call(this.querySelectorAll('input, button'), function (x) { return !x.hidden && !x.disabled; });
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    window.addEventListener('popstate', function () {
      if (sheet) { closeSheet(true); restoreFocus(); return; }
      if (view === 'merge') show(prevView === 'merge' ? 'done' : prevView, { fromPop: true });
    });

    $('toast-undo').addEventListener('click', function () {
      var f = undoFn;
      undoFn = null;
      $('toast').hidden = true;
      if (f) f();
    });

    $('send-count').addEventListener('click', sendCount);
    $('share-list').addEventListener('click', shareList);
    $('new-count').addEventListener('click', newCount);
    $('list-file').addEventListener('change', function () {
      loadListFile(this, $('list-file-err'), renderDone);
    });
    $('rename-open').addEventListener('click', function () {
      $('rename-box').hidden = false;
      $('rename-input').value = count.counter;
      $('rename-input').focus();
    });
    $('rename-save').addEventListener('click', rename);
    $('rename-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') rename(); });

    Array.prototype.forEach.call(document.querySelectorAll('[data-open-merge]'), function (b) {
      b.addEventListener('click', function () { show('merge'); });
    });
    $('merge-back').addEventListener('click', function () { history.back(); });
    $('merge-files').addEventListener('change', function () { addMergeFiles(this); });
    $('merge-rivhit').addEventListener('change', function () { loadMergeRivhit(this); });
    $('merge-list').addEventListener('click', function (e) {
      var b = e.target.closest('[data-rm]');
      if (!b) return;
      mergeCounts.splice(Number(b.getAttribute('data-rm')), 1);
      renderMerge();
    });
    $('merge-download').addEventListener('click', downloadMerge);
    $('open-code').addEventListener('click', function () { show('setup'); $('setup-code').focus(); });

    window.addEventListener('resize', setTopHeight);
  }

  loadState();
  if (count) tot = C.totals(count.entries);
  bind();
  show(items.length && count ? 'count' : 'setup');
  prepareOffline();
  checkListUpdate();
  checkDone();
})();
