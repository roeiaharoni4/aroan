# CRM — דוח חודשי, מעקב הצעות, "הגיע הזמן להזמין", סכומים וקטגוריות — תוכנית ביצוע

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** שלב 1 מאפיון `docs/superpowers/specs/2026-12-01-crm-report-and-followups-design.md` — דוח חודשי (מייל, טלגרם, מסך), תזכורת להצעה אחרי 3 ימים, "הגיע הזמן להזמין" בסיכום הבוקר, סכומים וקטגוריות בכרטיס, והשלמת פריטים להזמנות ישנות.

**Architecture:** הלוגיקה בצד השרת — פונקציות טהורות ב-`tools/google-apps-script-crm.gs` (נבדקות ב-`tools/test/crm.test.js` דרך `loadGs()`/`loadApp()`), ופעולה חדשה `report`. הלוגיקה בצד העמוד — פונקציות טהורות ב-`crm-f428d7/crm-core.js` (נבדקות ב-`tools/test/crm-page.test.js`), והתצוגה ב-`crm.js`/`index.html`/`crm.css`. הגיליון "הזמנות" הוא מקור הדוח; פעולות ה-CRM הן מקור הסכומים והקטגוריות בכרטיס.

**Tech Stack:** Google Apps Script (ES5), JavaScript בדפדפן בלי framework, Node לבדיקות, clasp לפריסה.

## Global Constraints

- ES5 בקובץ `.gs` (`var`, `function`, בלי חץ) — כמו שאר הקובץ.
- בדיקת תחביר ל-`.gs`: `node -e "new Function(require('fs').readFileSync('tools/google-apps-script-crm.gs','utf8'))"` (`node --check` לא מקבל `.gs`).
- טקסט מהגיליון נכנס ל-DOM רק ב-`textContent`.
- שום דבר לא נשלח ללקוח.
- גרסאות בעמוד: `crm-core.js?v=7`, `crm.js?v=11`, `crm.css?v=8`.
- בבדיקות בדפדפן: שרת מדומה בלבד (`tools/test/crm-fake-api.js`), בלי `aroam_crm_key` אמיתי במכשיר.
- קומיט רק של הקבצים של המשימה, בלי `.DS_Store`.

---

### Task 1: פענוח פירוט הפריטים והשלמה בייבוא

**Files:**
- Modify: `tools/google-apps-script-crm.gs` (`orderRowsFromValues_`, `buildImport_`, חדשות: `itemsFromText_`, `fillItems_`)
- Modify: `crm-f428d7/crm-core.js` (`importLines`), `crm-f428d7/crm.js` (`openImport`)
- Test: `tools/test/crm.test.js`, `tools/test/crm-page.test.js`

**Interfaces:**
- Produces: `itemsFromText_(text) → [{id, name, qty, unit, price}]`; שורות מ-`orderRowsFromValues_` עם `items`; `summary.itemsFilled`.

- [ ] **Step 1: בדיקות נכשלות** — `itemsFromText_` (שורה רגילה, מבצע וסכום שורה ⇒ מחיר ליחידה, יחידה ריקה, סוגריים בשם, שורה שבורה ⇒ מדלג, כמות 0 ⇒ מדלג, גרש בתחילת השם). `buildImport_`: הזמנה קיימת בלי פריטים מקבלת אותם (`itemsFilled: 1`, `_dirty`), הרצה שנייה ⇒ 0, הזמנה חדשה מקבלת פריטים, פעולה שכבר יש לה פריטים לא נדרסת. API `import` ביבש לא כותב, באמת — כותב לשורה הקיימת. `importLines` עם `itemsFilled`.
- [ ] **Step 2:** `node tools/test/crm.test.js` — נכשל (`itemsFromText_ is not a function`).
- [ ] **Step 3: מימוש**

```js
// פירוט הפריטים בגיליון ההזמנות, כפי שסקריפט ההזמנות כותב אותו — שורה לכל פריט:
// "שם (מק"ט ID) xכמות יחידה[ | מבצע …][ | 123.45 ש"ח]". שורה שלא מתאימה — מדלגים.
function itemsFromText_(text) {
  var out = [];
  String(text == null ? '' : text).split('\n').forEach(function (line) {
    var m = /^(.*) \(מק"ט ([^)]+)\) x(\d+(?:\.\d+)?)(.*)$/.exec(trim_(line));
    if (!m) return;
    var id = trim_(m[2]);
    var qty = Number(m[3]);
    if (!id || !(qty > 0)) return;
    var rest = m[4].split(' | ');
    var total = 0;
    rest.slice(1).forEach(function (p) {
      var t = /^(\d+(?:\.\d+)?) ש"ח$/.exec(trim_(p));
      if (t) total = Number(t[1]);
    });
    out.push({ id: id, name: trim_(m[1]).replace(/^'/, ''), qty: qty, unit: trim_(rest[0]),
      price: total > 0 ? Math.round(total / qty * 100) / 100 : 0 });
  });
  return out;
}

// הזמנה שכבר רשומה בלי פריטים (יובאה לפני 5.11.26) מקבלת אותם מהגיליון. true כשמילא.
function fillItems_(model, orderId, items) {
  var json = itemsJson_(items);
  if (!json) return false;
  var id = trim_(orderId);
  for (var i = 0; i < model.activities.length; i++) {
    var a = model.activities[i];
    if (a.orderId !== id) continue;
    if (a.items) return false;
    a.items = json;
    a._dirty = true;
    return true;
  }
  return false;
}
```

ב-`orderRowsFromValues_`: `items: head.indexOf('פירוט פריטים')`. ב-`buildImport_`: `itemsFilled: 0` ב-summary; `var items = itemsFromText_(r.items);` נכנס לאירוע (`items: items`); ב-`res.skipped` — `if (fillItems_(model, r.orderId, items)) summary.itemsFilled++;`. `save_` כבר כותב פעולות `_dirty` במקומן.

ב-`crm-core.js` `importLines`: התנאי "אין מה לייבא" גם כש-`!s.itemsFilled`; שורה נוספת `(done ? 'הושלם' : 'יושלם') + ' פירוט פריטים ל-' + n + ' הזמנות שכבר רשומות.'` (n=1 ⇒ "להזמנה אחת"). ב-`crm.js` `openImport`: הכפתור מוצג גם כש-`res.summary.itemsFilled > 0`.

- [ ] **Step 4:** שתי חבילות הבדיקות עוברות; בדיקת תחביר ל-`.gs`.
- [ ] **Step 5: קומיט** — "CRM: השלמת פריטים להזמנות ישנות מגיליון ההזמנות".

### Task 2: מעקב הצעות ו"הגיע הזמן להזמין"

**Files:**
- Modify: `tools/google-apps-script-crm.gs` (`handleQuote_`, `contactOut_` וקוראיו, `lateInfo_`, `digestFor_`, חדשות: `addDays_`, `dayOfNum_`, `openQuotes_`, `QUOTE_FOLLOW_DAYS = 3`)
- Modify: `crm-f428d7/crm-core.js` (`subLine`)
- Test: `tools/test/crm.test.js`, `tools/test/crm-page.test.js`

**Interfaces:**
- Produces: ב-`list` לכל איש קשר `openQuote` (YYYY-MM-DD או '') ו-`dueSoon` (boolean).

- [ ] **Step 1: בדיקות נכשלות** — `quote`: לחזור = +3 (15.11 ⇒ 18.11); הצעה ב-11.11 (רביעי) ⇒ 15.11 (שבת ⇒ ראשון); תאריך מוקדם קיים נשמר; גם ללקוח; הזמנה אחרי ההצעה מנקה. `openQuote` ב-`list`: הצעה אחרונה מאוחרת מההזמנה ⇒ התאריך; הזמנה אחריה ⇒ ''. `lateInfo_`: `dueSoon` מ-`קצב − 2`, לא כשמאחר, לא כשיש תאריך לחזור, לא בלי קצב. `digestFor_`: סעיף "הגיע הזמן להזמין" לפני "לא הזמינו" ובכותרת; "הצעת מחיר מ-DD.MM" בסעיף "לחזור". `subLine` עם `openQuote`.
- [ ] **Step 2:** הבדיקות נכשלות.
- [ ] **Step 3: מימוש**

```js
var QUOTE_FOLLOW_DAYS = 3;

function dayOfNum_(n) {
  var dt = new Date(n * 86400000);
  var p = function (x) { return (x < 10 ? '0' : '') + x; };
  return dt.getUTCFullYear() + '-' + p(dt.getUTCMonth() + 1) + '-' + p(dt.getUTCDate());
}
// day + n ימים; skipSaturday — שבת עוברת לראשון (כמו addDays בעמוד)
function addDays_(day, n, skipSaturday) {
  var d = dayNum_(day) + n;
  if (skipSaturday && new Date(d * 86400000).getUTCDay() === 6) d++;
  return dayOfNum_(d);
}

// הצעת מחיר שעוד לא הגיעה אחריה הזמנה: לכל איש קשר — יום ההצעה האחרונה,
// כשהוא מאוחר מיום ההזמנה האחרונה
function openQuotes_(activities) {
  var q = {};
  var o = {};
  activities.forEach(function (a) {
    var d = String(a.at || '').slice(0, 10);
    if (!d) return;
    if (a.type === 'הצעת מחיר' && d > (q[a.contactId] || '')) q[a.contactId] = d;
    if (a.type === 'הזמנה' && d > (o[a.contactId] || '')) o[a.contactId] = d;
  });
  var out = {};
  Object.keys(q).forEach(function (k) { if (!o[k] || q[k] > o[k]) out[k] = q[k]; });
  return out;
}
```

`handleQuote_` אחרי עדכון השלב: `var follow = addDays_(at.slice(0, 10), QUOTE_FOLLOW_DAYS, true); if (!c.followUp || c.followUp > follow) c.followUp = follow;`. `contactOut_(c, byContact, today, quotes)` מוסיף `out.openQuote = (quotes && quotes[c.id]) || ''`; כל ארבעת הקוראים וגם `handleList_` מעבירים `openQuotes_(model.activities)`. `lateInfo_`: `dueSoon: false` בברירת המחדל, ואחרי בדיקת האיחור — `else if (rhythm && !c.followUp && since >= rhythm - 2) info.dueSoon = true;`. `digestFor_`: מחשב `infos` פעם אחת, `soon` = `dueSoon` ממוין לפי `daysSinceOrder - rhythm` יורד, סעיף "הגיע הזמן להזמין" (עד 10 ו-`more`) לפני "לא הזמינו", בכותרת `N הגיע הזמן להזמין`, ובתנאי הריק; בסעיף "לחזור" — `quotes[c.id] ? 'הצעת מחיר מ-' + fmtDay_(quotes[c.id]) + ' · ' : ''` לפני `when`.

`crm-core.js` `subLine`: כש-`c.openQuote` ולא `ordersView` — `'הצעת מחיר מ-' + formatDate(c.openQuote)` במקום המקור.

- [ ] **Step 4:** הבדיקות עוברות; בדיקת תחביר.
- [ ] **Step 5: קומיט** — "CRM: תזכורת להצעה אחרי 3 ימים, ו'הגיע הזמן להזמין' בסיכום הבוקר".

### Task 3: הדוח החודשי בשרת

**Files:**
- Modify: `tools/google-apps-script-crm.gs` (חדשות: `MONTHS_HE`, `monthLabel_`, `prevMonth_`, `reportRows_`, `totalsOf_`, `reportFor_`, `money_`, `reportMessage_`, `reportDue_`, `handleReport_`; `tick`; `doPost` — `case 'report'`)
- Test: `tools/test/crm.test.js`

**Interfaces:**
- Consumes: `itemsFromText_`, שורות עם `items` (Task 1).
- Produces: פעולה `report {month}` ⇒ `{ok, report}`; `report = { month, label, prevLabel, totals, prev, topCustomers: [{name, contactId, orders, amount}], topProducts: [{id, name, unit, orders, qty}], customers }`; `totals = { count, amount, site: {count, amount}, agent: {…}, chain: {…} }`.

- [ ] **Step 1: בדיקות נכשלות** — `reportFor_`: AR/SL/RA נספרות; HM, צרכן, בדיקה, `בוטלה`, קידומת אחרת לא; מספר כפול פעם אחת; רשת בשורה אחת; התאמה ל-CRM לפי `orderId` (שם ו-`contactId`); מוצרים לפי מספר הזמנות וכמות; החודש הקודם; חודש בלי הזמנות. `reportDue_`: 1–7 בחודש, לא שבת, חלון השעות, פעם בחודש. `reportMessage_`: נושא, שורת ההשוואה, טבלאות, ההערה, טלגרם. `tick`: שולח מייל וטלגרם עם `#report=2026-11` וקובע `LAST_REPORT`; ריצה שנייה לא שולחת. API `report`: תקין, חודש שגוי/עתידי ⇒ `bad month`, בלי סיסמה ⇒ `unauthorized`.
- [ ] **Step 2:** הבדיקות נכשלות.
- [ ] **Step 3: מימוש** — לפי האפיון (סעיף 6). כללי השורות:

```js
var REPORT_CHANNELS = { 'AR-': 'site', 'SL-': 'agent', 'RA-': 'chain' };
function reportRows_(rows) {
  var seen = {};
  return rows.filter(function (r) {
    var id = trim_(r.orderId);
    var ch = REPORT_CHANNELS[id.slice(0, 3)];
    if (!ch || seen[id]) return false;
    seen[id] = true;
    if (normStatus_(r.status) === 'בוטלה') return false;
    if (/בדיקה|למחוק/.test([trim_(r.business), trim_(r.contact), trim_(r.notes)].join(' '))) return false;
    return !(ch === 'site' && (trim_(r.shipping) || !trim_(r.business)));
  });
}
```

`reportDue_(now, last)`: `Number(now.date.slice(8, 10)) <= 7 && weekday_(now.date) !== 6 && time >= DIGEST_FROM && time < DIGEST_UNTIL && last !== prevMonth_(now.date.slice(0, 7))`. ב-`tick`, אחרי סיכום הבוקר: קריאת הגיליון ⇒ `LAST_REPORT` ⇒ מייל (`try`) ⇒ טלגרם עם הכפתור "פתח את הדוח"; כשל בקריאה ⇒ `Logger.log` בלי לקבוע `LAST_REPORT`.

- [ ] **Step 4:** הבדיקות עוברות; בדיקת תחביר.
- [ ] **Step 5: קומיט** — "CRM: דוח חודשי — הזמנות, סכומים, לקוחות ומוצרים מובילים".

### Task 4: סכומים וקטגוריות בכרטיס

**Files:**
- Modify: `crm-f428d7/crm-core.js` (חדשות: `orderAmount`, `spendStats`, `formatShekel`, `spendLine`, `categoryStats`)
- Modify: `crm-f428d7/crm.js` (`ensureProducts` שומר `category`, `ordersBlock`, `categoriesBlock`, `renderCard`), `crm-f428d7/crm.css`
- Test: `tools/test/crm-page.test.js`

- [ ] **Step 1: בדיקות נכשלות** — `orderAmount` (טקסט עם סכום, ידנית, לא הזמנה); `spendStats` (חודש, שנה, ממוצע, בלי סכום); `spendLine` (ריק בלי סכום, "(הזמנה אחת בלי סכום)"); `categoryStats` (ספירה פעם אחת להזמנה, "פריטים מריווחית" ל-RV ולמוצר שנמחק, `notBought` בסדר הקטלוג, JSON שבור מדולג, `withItems`).
- [ ] **Step 2:** נכשל.
- [ ] **Step 3: מימוש** — לפי האפיון (סעיפים 9–10). בכרטיס: שורת הסכומים בתוך `ordersBlock` מתחת ל-`ordersLine`; `categoriesBlock(c)` אחרי `ordersBlock` — רק כש-`S.products` נטען ויש `withItems`: כותרת "מה הלקוח קונה", תגיות `קטגוריה · N`, "עוד לא קנה מאיתנו: …", ו"לפי N הזמנות עם פירוט פריטים".
- [ ] **Step 4:** הבדיקות עוברות.
- [ ] **Step 5: קומיט** — "CRM: סכומים וקטגוריות בכרטיס הלקוח".

### Task 5: מסך הדוח בעמוד

**Files:**
- Modify: `crm-f428d7/index.html` (כפתור "דוח", `#crm-report-view`, גרסאות), `crm-f428d7/crm.js` (`openReport`, `showReport`, `hideReport`, `loadReport`, `renderReport`, `popstate`, `openFromHash`, `showCard`/`showOrders` מסתירים את הדוח), `crm-f428d7/crm-core.js` (`reportMonths`, `defaultReportMonth`, `reportDiff`, `MONTHS_HE`), `crm-f428d7/crm.css`, `tools/test/crm-fake-api.js` (`report`)
- Test: `tools/test/crm-page.test.js`

**Interfaces:**
- Consumes: פעולת `report` (Task 3).

- [ ] **Step 1: בדיקות נכשלות** — `reportMonths('2026-12-01', 12)` (12 חודשים, הראשון נוכחי עם `current`, מעבר שנה); `defaultReportMonth` (החודש הקודם, ינואר ⇒ דצמבר הקודם); `reportDiff` (+/-, אפס, בלי חודש קודם).
- [ ] **Step 2:** נכשל.
- [ ] **Step 3: מימוש** — מסך בדפוס `#crm-orders-view`: כותרת "דוח חודשי", בורר חודש, סיכום, טבלת ערוצים, הלקוחות המובילים (שם עם `contactId` ⇒ כפתור שפותח את הכרטיס), המוצרים המובילים, וההערה. מטמון `S.reports[month]`. `#report` ו-`#report=YYYY-MM` ב-`openFromHash`; מצב `{crm: 'report', month}` ב-`popstate`. השרת המדומה מחזיר דוח קבוע לכל חודש עם לקוח אחד מקושר (C6).
- [ ] **Step 4:** הבדיקות עוברות.
- [ ] **Step 5: קומיט** — "CRM: מסך דוח חודשי".

### Task 6: בדיקה בדפדפן

- [ ] מול השרת המדומה (`aroam-site`, פורט 8085): כרטיס עם סכומים וקטגוריות; "לטיפול" עם הצעה פתוחה; מסך הדוח (בורר, קישור לכרטיס, "חזור", `#report=` ישיר); הסרגל העליון ב-375px (אם "דוח" לא נכנס — לתפריט); מצב כהה; אפס שגיאות קונסול. ניקוי `aroam_crm_key` בסוף.

### Task 7: פריסה ותיעוד

- [ ] כל חבילות הבדיקות ב-`tools/test`.
- [ ] clasp: clone של HEAD ושל גרסה 12, השוואה, בנייה עם `~/.aroam-crm/build-crm-from-cloud.js`, בדיקת תחביר, `push`, `create-version`, `update-deployment` על אותו מזהה; אימות GET ו-`report` בלי סיסמה ⇒ `unauthorized`; מחיקת התיקיות.
- [ ] `CLAUDE.md`: סבב 124, גרסאות.
- [ ] קומיט.
