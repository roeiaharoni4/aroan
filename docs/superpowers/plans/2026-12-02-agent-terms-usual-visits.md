# דף הסוכן — תנאי תשלום, "בדרך כלל" ורישום ביקור — תוכנית עבודה

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** תנאי תשלום מהכרטיס ב-CRM בהצעת המחיר, רשימת "בדרך כלל" שמוסיפה לסל בלי לרוקן אותו, ורישום ביקור מדף הסוכן לכרטיס ב-CRM.

**Architecture:** החישובים בסקריפט ה-CRM (`tools/google-apps-script-crm.gs`): עמודה חדשה, `usualFor_` בתוך `agent_data`, ופעולה `visit`. דף הסוכן מקבל את הנתונים דרך `agent_data` הקיים (`js/agent-store.js` ממזג), מציג שני חלונות חדשים (`js/agent.js`) ושולח ביקור דרך תור הפעולות הקיים. `js/app.js` מקבל `addItems` ושורת תנאי תשלום במסמך ההצעה. עמוד ה-CRM מקבל שדה בטופס ושורה בכרטיס.

**Tech Stack:** Apps Script (ES5) נבדק ב-Node עם דמויות; JS בדפדפן בלי framework; בדיקות `node tools/test/*.test.js`.

**האפיון:** `docs/superpowers/specs/2026-12-02-agent-terms-usual-visits-design.md`.

## Global Constraints

- ברירת המחדל של תנאי התשלום: `שוטף + 60` — בדיוק כך, ב-`crm-core.js` וב-`app.js`.
- הסקריפט ב-ES5: `var`, `function`, בלי arrow functions, בלי template strings.
- עמודות חדשות בגיליון — רק בסוף השורה.
- כל טקסט בממשק — בעברית. בלי אימוג'ים.
- גרסאות: `app.js?v=87` (14 דפים), `style.css?v=51` (15 דפים), `agent.js?v=13`, `agent-store.js?v=2`, `crm.js?v=12`, `crm-core.js?v=8`. **לא** מעלים את ה-sw.
- `/care/` ו-`/emp-8c3f5a/` מושבתים: לא נוגעים ולא בודקים.
- commit רק לקבצים של המשימה (`git add <קבצים>`), לא `git add -A` (יש `.DS_Store` מקומי). כל commit מסתיים ב-`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- בדיקות בדפדפן: ה-service worker חסום/מבוטל, `fetch` ל-`script.google.com` עובר לשרת המדומה בלבד, ו**מוודאים את היירוט לפני כל לחיצה ששולחת**. לא משתמשים בסיסמת ה-CRM האמיתית — רק `test-password-1234`. מוחקים `aroam_crm_key` לפני כל רענון.

---

### Task 1: תנאי תשלום בסקריפט ה-CRM

**Files:**
- Modify: `tools/google-apps-script-crm.gs` (קבועים בשורות ~33–46, `blankContact_` ~171, `applyFields_` ~973, `handleMerge_` ~1107)
- Test: `tools/test/crm.test.js`

**Interfaces:**
- Produces: שדה `paymentTerms` בכל איש קשר — ב-`list`, ב-`update`/`log` (בתשובה), ב-`contacts` וב-`agent_data`. עד 100 תווים, אחרי `trim`.

- [ ] **Step 1: לכתוב בדיקות נכשלות**

להוסיף לפני `let failed = 0;` בסוף `tools/test/crm.test.js`:

```js
// ---------- דף הסוכן: תנאי תשלום, "בדרך כלל", ביקור (אפיון 2026-12-02) ----------

test('תנאי תשלום: עדכון, חיתוך ל-100, ריק מותר; בכותרות בסוף; ב-agent_data', () => {
  const app = loadApp();
  const id = app.call({ action: 'agent_customer', password: P, name: 'זארה' }).id;
  let r = app.call({ action: 'update', password: P, id, fields: { paymentTerms: '  שוטף + 30  ' } });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.strictEqual(r.contact.paymentTerms, 'שוטף + 30');
  r = app.call({ action: 'update', password: P, id, fields: { paymentTerms: 'א'.repeat(150) } });
  assert.strictEqual(r.contact.paymentTerms.length, 100);
  r = app.call({ action: 'update', password: P, id, fields: { paymentTerms: '' } });
  assert.strictEqual(r.contact.paymentTerms, '');
  app.call({ action: 'update', password: P, id, fields: { paymentTerms: 'שוטף + 30' } });
  const d = app.call({ action: 'agent_data', password: P });
  assert.strictEqual(d.contacts[0].paymentTerms, 'שוטף + 30');
  assert.strictEqual(app.call({ action: 'contacts', password: P }).contacts[0].paymentTerms, 'שוטף + 30');
  assert.deepStrictEqual(app.crm.sheets['אנשי קשר'].rows[0].slice(-2), ['טלפונים נוספים', 'תנאי תשלום']);
});

test('תנאי תשלום: גיליון קיים בלי העמודה מקבל אותה בסוף, והשורה הקיימת נקראת', () => {
  const crm = fakeBook();
  const sh = crm.insertSheet('אנשי קשר');
  sh.rows.push(['מזהה', 'שם', 'עסק', 'טלפון', 'אימייל', 'כתובת', 'שלב', 'לחזור בתאריך', 'מקור', 'נוצר',
    'פעולה אחרונה', 'הזמנות', 'הזמנה אחרונה', 'מספר לקוח בריווחית', 'טלפונים נוספים']);
  sh.rows.push(['C1', 'דנה', 'מסעדת הגפן', '0501234567', '', '', 'לקוח', '', 'אתר', '2026-10-01 09:00',
    '2026-10-01 09:00', '1', '2026-10-01', '', '']);
  const app = loadApp({ crm });
  const c = app.call({ action: 'list', password: P }).contacts[0];
  assert.strictEqual(c.business, 'מסעדת הגפן');
  assert.strictEqual(c.paymentTerms, '');
  assert.strictEqual(sh.rows[0][15], 'תנאי תשלום');
});

test('מיזוג: תנאי תשלום מושלמים לכרטיס בלי תנאים, ולא דורסים תנאים קיימים', () => {
  let s = mergeSetup();
  s.app.call({ action: 'update', password: P, id: s.fresh, fields: { paymentTerms: 'שוטף + 30' } });
  s.app.call({ action: 'merge', password: P, from: s.fresh, to: s.existing });
  assert.strictEqual(s.app.call({ action: 'list', password: P }).contacts[0].paymentTerms, 'שוטף + 30');
  s = mergeSetup();
  s.app.call({ action: 'update', password: P, id: s.existing, fields: { paymentTerms: 'מזומן' } });
  s.app.call({ action: 'update', password: P, id: s.fresh, fields: { paymentTerms: 'שוטף + 30' } });
  s.app.call({ action: 'merge', password: P, from: s.fresh, to: s.existing });
  assert.strictEqual(s.app.call({ action: 'list', password: P }).contacts[0].paymentTerms, 'מזומן');
});
```

ובבדיקת המיזוג הקיימת (`מיזוג: פעולות ומשימות עוברות...`, השורה האחרונה שלה) להחליף:

```js
  assert.deepStrictEqual(app.crm.sheets['אנשי קשר'].rows[0].slice(-1), ['טלפונים נוספים']);
```
ב:
```js
  assert.deepStrictEqual(app.crm.sheets['אנשי קשר'].rows[0].slice(-2), ['טלפונים נוספים', 'תנאי תשלום']);
```

- [ ] **Step 2: להריץ ולוודא שנכשלות**

Run: `node tools/test/crm.test.js 2>&1 | tail -8`
Expected: שלוש הבדיקות החדשות והבדיקה ששונתה מסומנות `X` (`paymentTerms` הוא `undefined`).

- [ ] **Step 3: מימוש**

ב-`tools/google-apps-script-crm.gs`:

```js
var CONTACT_HEADERS = ['מזהה', 'שם', 'עסק', 'טלפון', 'אימייל', 'כתובת', 'שלב',
  'לחזור בתאריך', 'מקור', 'נוצר', 'פעולה אחרונה', 'הזמנות', 'הזמנה אחרונה', 'מספר לקוח בריווחית',
  'טלפונים נוספים', 'תנאי תשלום'];
var CONTACT_KEYS = ['id', 'name', 'business', 'phone', 'email', 'address', 'stage',
  'followUp', 'source', 'created', 'lastActivity', 'orders', 'lastOrder', 'rivhitNo', 'phones',
  'paymentTerms'];
```

מעל `CONTACT_HEADERS` להוסיף לרשימת ההערות:

```js
// paymentTerms = תנאי התשלום בהצעת המחיר מדף הסוכן; ריק = ברירת המחדל בדף (אפיון 2026-12-02).
```

```js
var AGENT_CONTACT_KEYS = ['id', 'name', 'business', 'phone', 'address', 'stage',
  'orders', 'lastOrder', 'rivhitNo', 'phones', 'paymentTerms'];
var PAYMENT_TERMS_MAX = 100;
```

ב-`blankContact_` — `orders: '0', lastOrder: '', rivhitNo: '', phones: '', paymentTerms: ''`.

ב-`applyFields_`, אחרי בלוק `rivhitNo`:

```js
  if ('paymentTerms' in f) next.paymentTerms = trim_(f.paymentTerms).slice(0, PAYMENT_TERMS_MAX);
```

ב-`handleMerge_`:

```js
  ['name', 'business', 'email', 'address', 'rivhitNo', 'paymentTerms'].forEach(function (k) {
```

- [ ] **Step 4: להריץ ולוודא שהכל עובר**

Run: `node tools/test/crm.test.js 2>&1 | tail -3 && node -e "new Function(require('fs').readFileSync('tools/google-apps-script-crm.gs','utf8'))" && echo SYNTAX-OK`
Expected: `כל 131 הבדיקות עברו` ו-`SYNTAX-OK`.

- [ ] **Step 5: Commit**

```bash
git add tools/google-apps-script-crm.gs tools/test/crm.test.js
git commit -m "CRM: תנאי תשלום בכרטיס — עמודה בסוף, בעדכון, במיזוג ובדף הסוכן

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: "בדרך כלל" ב-agent_data

**Files:**
- Modify: `tools/google-apps-script-crm.gs` (קבועים ליד `QUOTE_FOLLOW_DAYS`; פונקציה חדשה לפני `handleAgentData_`; `handleAgentData_` ~832)
- Test: `tools/test/crm.test.js` (`loadGs` ~14 — רשימת הייצוא; בדיקות בסוף)

**Interfaces:**
- Produces: `usualFor_(orders)` — `orders: [{ at, orderId, items }]` ⇒ `[{ id, name, qty, times, of }]`. `agent_data` מחזיר `usual: { [contactId]: [...] }` רק לכרטיסים עם רשימה.

- [ ] **Step 1: לייצא את הפונקציה בבדיקות ולכתוב בדיקות נכשלות**

ב-`loadGs` ב-`tools/test/crm.test.js`, להחליף את השורה האחרונה של רשימת הייצוא:

```js
    '   reportFor_: reportFor_, reportDue_: reportDue_, reportMessage_: reportMessage_ };')();
```
ב:
```js
    '   reportFor_: reportFor_, reportDue_: reportDue_, reportMessage_: reportMessage_,' +
    '   usualFor_: usualFor_, visitFields_: visitFields_ };')();
```

(`visitFields_` נכתבת במשימה 3. עד אז `loadGs` ייכשל — לכן ב-Step 3 כאן מוסיפים גם שלד ריק שלה.)

בדיקות, לפני `let failed = 0;`:

```js
const UO = (at, orderId, items) => ({ at, orderId, items });

test('בדרך כלל: מוצר בשתי הזמנות לפחות; פחות משתי הזמנות — ריק; השם מהאחרונה', () => {
  assert.deepStrictEqual(gs.usualFor_([UO('2026-11-01 09:00', 'AR-1', [{ id: 'a', name: 'א', qty: 2 }])]), []);
  const r = gs.usualFor_([
    UO('2026-11-01 09:00', 'AR-1', [{ id: 'a', name: 'א', qty: 2 }, { id: 'b', name: 'ב', qty: 1 }]),
    UO('2026-11-10 09:00', 'SL-2', [{ id: 'a', name: 'א חדש', qty: 4 }])
  ]);
  assert.deepStrictEqual(r, [{ id: 'a', name: 'א חדש', qty: 3, times: 2, of: 2 }]);
  assert.deepStrictEqual(gs.usualFor_(undefined), []);
});

test('בדרך כלל: חציון — אי-זוגי, זוגי עם עיגול, לפחות 1', () => {
  const r = gs.usualFor_([
    UO('2026-11-01 09:00', 'A1', [{ id: 'a', qty: 1 }, { id: 'b', qty: 1 }, { id: 'c', qty: 0.4 }]),
    UO('2026-11-02 09:00', 'A2', [{ id: 'a', qty: 10 }, { id: 'b', qty: 2 }, { id: 'c', qty: 0.4 }]),
    UO('2026-11-03 09:00', 'A3', [{ id: 'a', qty: 3 }])
  ]);
  assert.deepStrictEqual(Object.fromEntries(r.map(x => [x.id, x.qty])), { a: 3, b: 2, c: 1 });
  assert.strictEqual(r.find(x => x.id === 'c').name, 'c', 'בלי שם — המזהה');
});

test('בדרך כלל: אותו מספר הזמנה פעם אחת; רק 6 האחרונות; מיון ותקרת 30', () => {
  assert.deepStrictEqual(gs.usualFor_([
    UO('2026-11-01 09:00', 'AR-1', [{ id: 'a', qty: 1 }]),
    UO('2026-11-01 09:05', 'AR-1', [{ id: 'a', qty: 1 }]),
    UO('2026-11-02 09:00', 'AR-2', [{ id: 'b', qty: 1 }])
  ]), []);
  const eight = [];
  for (let i = 1; i <= 8; i++) {
    eight.push(UO('2026-10-0' + i + ' 09:00', 'O' + i,
      i <= 2 ? [{ id: 'old', qty: 1 }, { id: 'x', qty: 1 }] : [{ id: 'x', qty: 1 }]));
  }
  assert.deepStrictEqual(gs.usualFor_(eight).map(x => [x.id, x.times, x.of]), [['x', 6, 6]]);
  const many = [];
  for (let n = 0; n < 2; n++) {
    many.push(UO('2026-11-0' + (n + 1) + ' 09:00', 'M' + n,
      Array.from({ length: 35 }, (_, i) => ({ id: 'p' + String(i).padStart(2, '0'), qty: i < 2 ? 5 : 1 }))));
  }
  many.push(UO('2026-11-05 09:00', 'M9', [{ id: 'p34', qty: 1 }]));
  const s = gs.usualFor_(many);
  assert.strictEqual(s.length, 30);
  assert.deepStrictEqual(s.slice(0, 4).map(x => x.id), ['p34', 'p00', 'p01', 'p02']);
});

test('agent_data: "בדרך כלל" לכל כרטיס עם שתי הזמנות עם פריטים', () => {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: SL_EVENT }).id;
  app.setNow({ date: '2026-11-20', stamp: '2026-11-20 09:00' });
  app.call({ action: 'event', secret: S, event: Object.assign({}, ORDER, { orderId: 'AR-20261120-222222',
    items: [{ id: 'חדפ014', name: 'מזלג קשיח', qty: 60, price: 4 }] }) });
  const other = app.call({ action: 'agent_customer', password: P, name: 'זארה' }).id;
  const d = app.call({ action: 'agent_data', password: P });
  assert.deepStrictEqual(d.usual[id], [{ id: 'חדפ014', name: 'מזלג קשיח', qty: 70, times: 2, of: 2 }]);
  assert.strictEqual(d.usual[other], undefined);
});
```

- [ ] **Step 2: להריץ ולוודא שנכשלות**

Run: `node tools/test/crm.test.js 2>&1 | tail -5`
Expected: הקובץ נכשל בטעינה (`usualFor_ is not defined`).

- [ ] **Step 3: מימוש**

ליד `QUOTE_FOLLOW_DAYS`:

```js
// "מה הלקוח מזמין בדרך כלל" בדף הסוכן (אפיון 2026-12-02): מוצר שהופיע לפחות ב-2 מתוך
// 6 ההזמנות האחרונות של הכרטיס. הכמות — החציון. עד 30 מוצרים.
var USUAL_ORDERS = 6;
var USUAL_MIN_TIMES = 2;
var USUAL_MAX = 30;
```

לפני `handleAgentData_`:

```js
// orders: [{ at, orderId, items }] של כרטיס אחד, items כבר מפוענח. בלי מחיר ובלי יחידה —
// המחיר בדף הוא של הלקוח, והיחידה לא נשמרת בפריטים (itemsJson_), ולכן הדף לוקח אותה מהקטלוג.
function usualFor_(orders) {
  var byId = {};
  (orders || []).forEach(function (o) {
    if (!o || !o.items || !o.items.length) return;
    var key = trim_(o.orderId) || ('@' + o.at);
    if (!byId[key] || o.at > byId[key].at) byId[key] = o;
  });
  var recent = Object.keys(byId).map(function (k) { return byId[k]; })
    .sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; })
    .slice(0, USUAL_ORDERS);
  if (recent.length < USUAL_MIN_TIMES) return [];
  var stats = {};
  // מהחדשה לישנה — השם נלקח מההזמנה הראשונה שבה המוצר נפגש
  recent.forEach(function (o) {
    var seen = {};
    o.items.forEach(function (it) {
      var id = trim_(it && it.id);
      var qty = Number(it && it.qty);
      if (!id || !(qty > 0) || seen[id]) return;
      seen[id] = true;
      var s = stats[id] || (stats[id] = { id: id, name: trim_(it.name) || id, qtys: [] });
      s.qtys.push(qty);
    });
  });
  return Object.keys(stats).map(function (id) { return stats[id]; })
    .filter(function (s) { return s.qtys.length >= USUAL_MIN_TIMES; })
    .map(function (s) {
      var q = s.qtys.slice().sort(function (a, b) { return a - b; });
      var mid = Math.floor(q.length / 2);
      var median = q.length % 2 ? q[mid] : (q[mid - 1] + q[mid]) / 2;
      return { id: s.id, name: s.name, qty: Math.max(1, Math.round(median)),
        times: s.qtys.length, of: recent.length };
    })
    .sort(function (a, b) {
      return b.times - a.times || b.qty - a.qty || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    })
    .slice(0, USUAL_MAX);
}

// שלד — המימוש במשימה 3
function visitFields_() { return { error: 'bad outcome' }; }
```

ב-`handleAgentData_`: אחרי `var quotes = [];` להוסיף `var orders = {};`. אחרי השורה `if (!items || !items.length) return;` ולפני `var key = ...`:

```js
    if (a.type === 'הזמנה') {
      (orders[a.contactId] || (orders[a.contactId] = [])).push({ at: a.at, orderId: a.orderId, items: items });
    }
```

ולפני ה-`return`:

```js
  var usual = {};
  Object.keys(orders).forEach(function (id) {
    var list = usualFor_(orders[id]);
    if (list.length) usual[id] = list;
  });
```

ובאובייקט שמוחזר, אחרי `quotes: quotes.slice(0, 50)` — `,\n    usual: usual`.

לעדכן את ההערה מעל `handleAgentData_`: "...ו-50 ההצעות האחרונות לחלון "היסטוריה", ו"בדרך כלל" לכל כרטיס (אפיון 2026-12-02)."

- [ ] **Step 4: להריץ ולוודא שהכל עובר**

Run: `node tools/test/crm.test.js 2>&1 | tail -3 && node -e "new Function(require('fs').readFileSync('tools/google-apps-script-crm.gs','utf8'))" && echo SYNTAX-OK`
Expected: `כל 135 הבדיקות עברו` ו-`SYNTAX-OK`.

- [ ] **Step 5: Commit**

```bash
git add tools/google-apps-script-crm.gs tools/test/crm.test.js
git commit -m "CRM: 'בדרך כלל' — מוצרים שחוזרים בהזמנות של הלקוח, ב-agent_data

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: פעולת `visit`

**Files:**
- Modify: `tools/google-apps-script-crm.gs` (`PAGE_ACTIVITY_TYPES` ~83, קבועים, `visitFields_` במקום השלד, `handleVisit_` אחרי `handleQuote_`, `doPost` ~2156)
- Test: `tools/test/crm.test.js`

**Interfaces:**
- Consumes: `addDays_(day, n, skipSaturday)`, `QUOTE_FOLLOW_DAYS`, `contactOutOf_`, `save_`.
- Produces: `visitFields_(stage, outcome, day, follow, followUp)` ⇒ `{ fields, label }` או `{ error }`. פעולה `visit` `{ id, visitId, at, outcome, follow, followUp, note }` ⇒ `{ ok: true, contact }` / `{ ok: true, duplicate: true }` / `{ ok: false, error }` — `bad visit`, `not found`, `bad outcome`, `bad follow`, `bad date`.

- [ ] **Step 1: בדיקות נכשלות**

לפני `let failed = 0;`:

```js
test('ביקור: הכללים לכל תוצאה (12.11.26 — יום חמישי)', () => {
  const f = (stage, outcome, follow, followUp) => gs.visitFields_(stage, outcome, '2026-11-12', follow, followUp);
  assert.deepStrictEqual(f('חדש', 'talked', 'tomorrow'),
    { fields: { stage: 'חזרתי', followUp: '2026-11-13' }, label: 'דיברנו' });
  assert.deepStrictEqual(f('לקוח', 'talked', 'tomorrow').fields, { followUp: '2026-11-13' });
  assert.strictEqual(gs.visitFields_('חזרתי', 'talked', '2026-11-13', 'tomorrow').fields.followUp,
    '2026-11-15', 'שבת ⇒ ראשון');
  assert.strictEqual(f('חזרתי', 'talked', 'three').fields.followUp, '2026-11-15');
  assert.strictEqual(f('חזרתי', 'talked', 'week').fields.followUp, '2026-11-19');
  assert.strictEqual(f('חזרתי', 'talked', 'date', '2026-12-01').fields.followUp, '2026-12-01');
  assert.strictEqual(f('חזרתי', 'talked', 'date', '2026-11-12').fields.followUp, '2026-11-12');
  assert.strictEqual(f('חזרתי', 'talked', 'date', '2026-11-11').error, 'bad date');
  assert.strictEqual(f('חזרתי', 'talked', 'date', 'מחר').error, 'bad date');
  assert.strictEqual(f('חזרתי', 'talked', 'month').error, 'bad follow');
  assert.strictEqual(f('חזרתי', 'talked', 'constructor').error, 'bad follow');
  assert.deepStrictEqual(f('חדש', 'quote_left'),
    { fields: { stage: 'נשלחה הצעה', followUp: '2026-11-15' }, label: 'השארתי הצעת מחיר' });
  assert.deepStrictEqual(f('לקוח', 'quote_left').fields, { followUp: '2026-11-15' });
  assert.deepStrictEqual(f('לקוח', 'not_relevant'),
    { fields: { stage: 'לא רלוונטי', followUp: '' }, label: 'לא רלוונטי' });
  assert.strictEqual(f('חדש', 'ordered').error, 'bad outcome');
  assert.strictEqual(f('חדש', 'toString').error, 'bad outcome');
});

const VISIT = { visitId: 'Vmk2x9ab01', at: '2026-11-12 11:30', outcome: 'talked', follow: 'week',
  note: 'מעוניין בכוסות' };

test('visit: פעולה בכרטיס, שלב ולחזור, by דף הסוכן, פעולה אחרונה לא חוזרת אחורה', () => {
  const app = loadApp();
  const id = app.call({ action: 'agent_customer', password: P, name: 'זארה' }).id;
  const r = app.call(Object.assign({ action: 'visit', password: P, id }, VISIT));
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.strictEqual(r.contact.stage, 'חזרתי');
  assert.strictEqual(r.contact.followUp, '2026-11-19');
  let data = app.call({ action: 'list', password: P });
  const a = data.activities.find(x => x.id === 'Vmk2x9ab01');
  assert.strictEqual(a.type, 'ביקור');
  assert.strictEqual(a.text, 'דיברנו — מעוניין בכוסות');
  assert.strictEqual(a.at, '2026-11-12 11:30');
  assert.strictEqual(a.by, 'דף הסוכן');
  assert.strictEqual(data.contacts.find(x => x.id === id).lastActivity, '2026-11-12 11:30');
  app.call(Object.assign({ action: 'visit', password: P, id }, VISIT,
    { visitId: 'Vmk2x9ab02', at: '2026-11-01 09:00', outcome: 'not_relevant', note: '' }));
  data = app.call({ action: 'list', password: P });
  const c = data.contacts.find(x => x.id === id);
  assert.strictEqual(c.lastActivity, '2026-11-12 11:30');
  assert.strictEqual(c.stage, 'לא רלוונטי');
  assert.strictEqual(c.followUp, '');
  assert.strictEqual(data.activities.find(x => x.id === 'Vmk2x9ab02').text, 'לא רלוונטי');
});

test('visit: אותו ביקור פעמיים — פעם אחת; שגיאות לא כותבות; תאריך לא תקין = עכשיו; הערה נחתכת', () => {
  const app = loadApp();
  const id = app.call({ action: 'agent_customer', password: P, name: 'זארה' }).id;
  const v = (o) => app.call(Object.assign({ action: 'visit', password: P, id }, VISIT, o));
  v({});
  assert.strictEqual(v({}).duplicate, true);
  const visits = () => app.call({ action: 'list', password: P }).activities.filter(a => a.type === 'ביקור');
  assert.strictEqual(visits().length, 1);
  assert.strictEqual(v({ id: 'C-none', visitId: 'Vmk2x9ab03' }).error, 'not found');
  assert.strictEqual(v({ visitId: 'A123' }).error, 'bad visit');
  assert.strictEqual(v({ visitId: 'Vmk2x9ab04', outcome: 'ordered' }).error, 'bad outcome');
  assert.strictEqual(v({ visitId: 'Vmk2x9ab05', follow: 'date', followUp: '2026-11-01' }).error, 'bad date');
  assert.strictEqual(visits().length, 1, 'שגיאה לא כותבת');
  v({ visitId: 'Vmk2x9ab06', at: 'מחר', note: 'א'.repeat(600) });
  const a = visits().find(x => x.id === 'Vmk2x9ab06');
  assert.strictEqual(a.at, '2026-11-02 10:42');
  assert.strictEqual(a.text.length, 'דיברנו — '.length + 500);
  assert.strictEqual(app.call({ action: 'visit', id, visitId: 'Vmk2x9ab07', outcome: 'talked',
    follow: 'week' }).error, 'unauthorized');
});
```

- [ ] **Step 2: להריץ ולוודא שנכשלות**

Run: `node tools/test/crm.test.js 2>&1 | tail -6`
Expected: שלוש הבדיקות החדשות `X`.

- [ ] **Step 3: מימוש**

```js
var PAGE_ACTIVITY_TYPES = ['שיחה', 'וואטסאפ', 'הצעת מחיר', 'הערה', 'שלב', 'הזמנה', 'ביקור'];
```

אחרי קבועי `USUAL_*`:

```js
// רישום ביקור מדף הסוכן (אפיון 2026-12-02) — אותם כללים כמו חלון התוצאה בעמוד
var VISIT_LABELS = { talked: 'דיברנו', quote_left: 'השארתי הצעת מחיר', not_relevant: 'לא רלוונטי' };
var VISIT_FOLLOW_DAYS = { tomorrow: 1, three: 3, week: 7 };
var VISIT_NOTE_MAX = 500;
```

להחליף את השלד `function visitFields_() { ... }` ב:

```js
function has_(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

// day — יום הביקור (YYYY-MM-DD). התאריכים נספרים ממנו, כך שביקור שנשלח מהתור
// אחרי יומיים בלי רשת עדיין קובע "מחר" ליום שאחרי הביקור.
function visitFields_(stage, outcome, day, follow, followUp) {
  if (!has_(VISIT_LABELS, outcome)) return { error: 'bad outcome' };
  var fields = {};
  if (outcome === 'talked') {
    var when;
    if (follow === 'date') {
      when = trim_(followUp);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(when) || when < day) return { error: 'bad date' };
    } else if (has_(VISIT_FOLLOW_DAYS, follow)) {
      when = addDays_(day, VISIT_FOLLOW_DAYS[follow], true);
    } else {
      return { error: 'bad follow' };
    }
    if (stage === 'חדש') fields.stage = 'חזרתי';
    fields.followUp = when;
  } else if (outcome === 'quote_left') {
    if (stage !== 'לקוח') fields.stage = 'נשלחה הצעה';
    fields.followUp = addDays_(day, QUOTE_FOLLOW_DAYS, true);
  } else {
    fields.stage = 'לא רלוונטי';
    fields.followUp = '';
  }
  return { fields: fields, label: VISIT_LABELS[outcome] };
}
```

שימו לב: בבדיקה `deepStrictEqual` משווה גם את סדר המפתחות — `stage` לפני `followUp`, כמו בקוד.

אחרי `handleQuote_`:

```js
// ביקור שנרשם בדף הסוכן. visitId נקבע בטלפון ומשמש כמזהה הפעולה — ניסיון חוזר מהתור
// עם אותו מזהה נרשם פעם אחת.
function handleVisit_(input) {
  input = input || {};
  var visitId = trim_(input.visitId);
  if (!/^V[a-z0-9]{6,30}$/.test(visitId)) return { ok: false, error: 'bad visit' };
  var model = readModel_(book_());
  var c = contactById_(model, trim_(input.id));
  if (!c) return { ok: false, error: 'not found' };
  for (var i = 0; i < model.activities.length; i++) {
    if (model.activities[i].id === visitId) return { ok: true, duplicate: true };
  }
  var now = now_();
  var at = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(trim_(input.at)) ? trim_(input.at) : now.stamp;
  var res = visitFields_(c.stage, trim_(input.outcome), at.slice(0, 10), trim_(input.follow), input.followUp);
  if (res.error) return { ok: false, error: res.error };
  Object.keys(res.fields).forEach(function (k) { c[k] = res.fields[k]; });
  var note = trim_(input.note).slice(0, VISIT_NOTE_MAX);
  var a = { id: visitId, contactId: c.id, at: at, type: 'ביקור',
    text: res.label + (note ? ' — ' + note : ''), orderId: '', pdf: '', quoteLink: '',
    by: 'דף הסוכן', items: '' };
  model.activities.push(a);
  if (!c.lastActivity || at > c.lastActivity) c.lastActivity = at;
  save_(model, [c], [a]);
  return { ok: true, contact: contactOutOf_(model, c, now.date) };
}
```

ב-`doPost`, אחרי `case 'quote'`:

```js
      case 'visit': return json_(withLock_(function () { return handleVisit_(body); }));
```

ובהערת הכותרת בשורה 8 (`דף הסוכן (/agent/) — עם הסיסמה: items, contacts, agent_data, agent_customer, quote,`) להוסיף `visit,` אחרי `quote,`.

- [ ] **Step 4: להריץ ולוודא שהכל עובר**

Run: `node tools/test/crm.test.js 2>&1 | tail -3 && node -e "new Function(require('fs').readFileSync('tools/google-apps-script-crm.gs','utf8'))" && echo SYNTAX-OK`
Expected: `כל 138 הבדיקות עברו` ו-`SYNTAX-OK`.

- [ ] **Step 5: Commit**

```bash
git add tools/google-apps-script-crm.gs tools/test/crm.test.js
git commit -m "CRM: פעולת visit — ביקור מדף הסוכן עם אותם כללים כמו חלון התוצאה

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: עמוד ה-CRM — תנאי תשלום בטופס ובכרטיס

**Files:**
- Modify: `crm-f428d7/crm-core.js` (קבוע ופונקציה ליד `spendLine`; ייצוא ~574), `crm-f428d7/crm.js` (~314–323 הכרטיס, ~1578 `openForm`, ~1628 `submitForm`), `crm-f428d7/index.html` (~171 הטופס, ~284/286 גרסאות)
- Test: `tools/test/crm-page.test.js`

**Interfaces:**
- Produces: `C.DEFAULT_PAYMENT_TERMS` (`'שוטף + 60'`), `C.paymentTermsLine(c)` ⇒ `'תנאי תשלום: X'` או `'תנאי תשלום: שוטף + 60 (ברירת מחדל)'`. שדה `#f-terms` בטופס.

- [ ] **Step 1: בדיקה נכשלת** — ב-`tools/test/crm-page.test.js`, לפני הלולאה שמריצה את הבדיקות:

```js
test('תנאי תשלום: הערך מהכרטיס, וכשריק — ברירת המחדל', () => {
  assert.strictEqual(C.paymentTermsLine(mk({ paymentTerms: ' שוטף + 30 ' })), 'תנאי תשלום: שוטף + 30');
  assert.strictEqual(C.paymentTermsLine(mk({})), 'תנאי תשלום: שוטף + 60 (ברירת מחדל)');
  assert.strictEqual(C.paymentTermsLine(null), 'תנאי תשלום: שוטף + 60 (ברירת מחדל)');
  assert.strictEqual(C.DEFAULT_PAYMENT_TERMS, 'שוטף + 60');
});
```

- [ ] **Step 2:** Run: `node tools/test/crm-page.test.js 2>&1 | tail -3` — Expected: `X` (`C.paymentTermsLine is not a function`).

- [ ] **Step 3: מימוש**

ב-`crm-core.js`, אחרי `spendLine`:

```js
    // תנאי התשלום בהצעת המחיר מדף הסוכן (אפיון 2026-12-02). אותו קבוע כמו ב-js/app.js —
    // tools/test/crm-page.test.js בודק ששניהם זהים.
    var DEFAULT_PAYMENT_TERMS = 'שוטף + 60';
    function paymentTermsLine(c) {
        var t = String((c && c.paymentTerms) || '').trim();
        return 'תנאי תשלום: ' + (t || DEFAULT_PAYMENT_TERMS + ' (ברירת מחדל)');
    }
```

ובייצוא, בשורה האחרונה של `CrmCore`:

```js
        reportMonths: reportMonths, defaultReportMonth: defaultReportMonth, reportDiff: reportDiff,
        DEFAULT_PAYMENT_TERMS: DEFAULT_PAYMENT_TERMS, paymentTermsLine: paymentTermsLine
```

ב-`crm.js`, בכרטיס — אחרי `host.appendChild(rv);`:

```js
        host.appendChild(el('p', 'crm-card-meta', C.paymentTermsLine(c)));
```

ב-`openForm`, אחרי `$('f-rivhit').value = ...`:

```js
        $('f-terms').value = c ? (c.paymentTerms || '') : '';
```

ב-`submitForm`, בעדכון:

```js
            : await api('update', { id: f.id, fields: Object.assign(input, {
                email: $('f-email').value.trim(), address: $('f-address').value.trim(),
                rivhitNo: $('f-rivhit').value.trim(), paymentTerms: $('f-terms').value.trim() }) });
```

ב-`index.html`, אחרי `<p id="f-rivhit-hint" ...>...</p>`:

```html
                <label for="f-terms" class="crm-label">תנאי תשלום</label>
                <input type="text" id="f-terms" class="crm-input" maxlength="100" autocomplete="off"
                    aria-describedby="f-terms-hint">
                <p id="f-terms-hint" class="crm-hint">מופיע בהצעת המחיר מדף הסוכן. ריק — שוטף + 60.</p>
```

וגרסאות: `crm-core.js?v=7` ⇒ `?v=8`, `crm.js?v=11` ⇒ `?v=12`.

- [ ] **Step 4:** Run: `node tools/test/crm-page.test.js 2>&1 | tail -2 && grep -n "crm-core.js?v=8\|crm.js?v=12" crm-f428d7/index.html` — Expected: `כל 32 הבדיקות עברו`, ושתי שורות הגרסה.

- [ ] **Step 5: Commit**

```bash
git add crm-f428d7/crm-core.js crm-f428d7/crm.js crm-f428d7/index.html tools/test/crm-page.test.js
git commit -m "CRM: תנאי תשלום בטופס עריכת הפרטים ובכרטיס

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: השרת המדומה — תנאי תשלום, "בדרך כלל" וביקור

**Files:**
- Modify: `tools/test/crm-fake-api.js`

**Interfaces:**
- Consumes: `window.CrmCore.addDays(day, n, skipSaturday)` (חייב להיטען לפני השרת המדומה — גם בדף הסוכן).
- Produces: `agent_data.usual`, `paymentTerms` ב-`AGENT_KEYS`, פעולה `visit` — כמו בסקריפט. נתוני זרע: ל-C6 תנאים `שוטף + 30`; ל-C8 (מאפיית הכיכר) שלוש הזמנות עם פריטים, כולל מוצר שלא בקטלוג (`ישן999`).

- [ ] **Step 1: נתוני זרע** — להחליף את שלוש השורות של `A6`–`A8`:

```js
            // "בדרך כלל" (אפיון 2026-12-02): 5012 בשלושתן, אקונומיקה בשתיים, ומוצר שנמחק מהקטלוג
            Object.assign(order('A6', 'C8', -100, 'AR-' + day(-100).replace(/-/g, '') + '-111111'), {
              items: JSON.stringify([{ id: 'מוצ020', name: 'גליל תעשייתי חד שכבתי 5012', qty: 4, price: 0 },
                  { id: 'ניק001', name: 'אקונומיקה 4 ליטר', qty: 6, price: 0 },
                  { id: 'ישן999', name: 'מוצר שנמחק', qty: 2, price: 0 }]) }),
            Object.assign(order('A7', 'C8', -70, 'AR-' + day(-70).replace(/-/g, '') + '-222222'), {
              items: JSON.stringify([{ id: 'מוצ020', name: 'גליל תעשייתי חד שכבתי 5012', qty: 5, price: 0 },
                  { id: 'ישן999', name: 'מוצר שנמחק', qty: 2, price: 0 }]) }),
            Object.assign(order('A8', 'C8', -50, 'AR-' + day(-50).replace(/-/g, '') + '-333333'), {
              items: JSON.stringify([{ id: 'מוצ020', name: 'גליל תעשייתי חד שכבתי 5012', qty: 4, price: 0 },
                  { id: 'ניק001', name: 'אקונומיקה 4 ליטר', qty: 8, price: 0 },
                  { id: 'חדפ006', name: 'כוסות נייר 8B - 1000 יח׳', qty: 1, price: 0 }]) })
```

ובכרטיס `C6` (`משרדי אלפא`) להוסיף `paymentTerms: 'שוטף + 30'` אחרי `rivhitNo: '1234'`.

- [ ] **Step 2: AGENT_KEYS ו"בדרך כלל"**

```js
    const AGENT_KEYS = ['id', 'name', 'business', 'phone', 'address', 'stage', 'orders', 'lastOrder', 'rivhitNo',
        'phones', 'paymentTerms'];
```

אחרי `agentContact`:

```js
    // כמו usualFor_ בסקריפט
    function usualOf(orders) {
        const byId = {};
        orders.forEach(o => {
            const k = o.orderId || '@' + o.at;
            if (!byId[k] || o.at > byId[k].at) byId[k] = o;
        });
        const recent = Object.values(byId).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, 6);
        if (recent.length < 2) return [];
        const stats = {};
        recent.forEach(o => {
            const seen = {};
            o.items.forEach(it => {
                const qty = Number(it.qty);
                if (!it.id || !(qty > 0) || seen[it.id]) return;
                seen[it.id] = true;
                (stats[it.id] = stats[it.id] || { id: it.id, name: it.name || it.id, qtys: [] }).qtys.push(qty);
            });
        });
        return Object.values(stats).filter(s => s.qtys.length >= 2).map(s => {
            const q = s.qtys.slice().sort((a, b) => a - b);
            const m = Math.floor(q.length / 2);
            const med = q.length % 2 ? q[m] : (q[m - 1] + q[m]) / 2;
            return { id: s.id, name: s.name, qty: Math.max(1, Math.round(med)), times: s.qtys.length, of: recent.length };
        }).sort((a, b) => b.times - a.times || b.qty - a.qty || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(0, 30);
    }
```

ב-`case 'agent_data'`: אחרי `const quotes = [];` — `const orders = {};`; אחרי `if (!items || !items.length) return;` —

```js
                    if (a.type === 'הזמנה') (orders[a.contactId] = orders[a.contactId] || [])
                        .push({ at: a.at, orderId: a.orderId, items: items });
```

ובתשובה:

```js
                const usual = {};
                Object.keys(orders).forEach(id => { const u = usualOf(orders[id]); if (u.length) usual[id] = u; });
                return { ok: true, contacts: db.contacts.map(agentContact),
                    prices: db.prices.map(p => [p.contactId, p.productId, p.price, p.updated]),
                    last: last, quotes: quotes.slice(0, 50), usual: usual };
```

- [ ] **Step 3: update, merge ו-visit**

ב-`case 'update': case 'log':`, אחרי בלוק `rivhitNo`:

```js
                if ('paymentTerms' in f) f.paymentTerms = String(f.paymentTerms || '').trim().slice(0, 100);
```

ב-`case 'merge'`: `['name', 'business', 'email', 'address', 'rivhitNo', 'paymentTerms'].forEach(...)`.

אחרי `case 'quote': {...}`:

```js
            // כמו handleVisit_ בסקריפט (אפיון 2026-12-02)
            case 'visit': {
                if (!/^V[a-z0-9]{6,30}$/.test(String(b.visitId || ''))) return { ok: false, error: 'bad visit' };
                if (!c) return { ok: false, error: 'not found' };
                if (db.activities.some(a => a.id === b.visitId)) return { ok: true, duplicate: true };
                const labels = { talked: 'דיברנו', quote_left: 'השארתי הצעת מחיר', not_relevant: 'לא רלוונטי' };
                if (!Object.prototype.hasOwnProperty.call(labels, b.outcome)) return { ok: false, error: 'bad outcome' };
                const when = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(b.at || '') ? b.at : stamp();
                const d0 = when.slice(0, 10);
                const CC = window.CrmCore;
                if (b.outcome === 'talked') {
                    const days = { tomorrow: 1, three: 3, week: 7 };
                    let f;
                    if (b.follow === 'date') {
                        f = String(b.followUp || '');
                        if (!/^\d{4}-\d{2}-\d{2}$/.test(f) || f < d0) return { ok: false, error: 'bad date' };
                    } else if (Object.prototype.hasOwnProperty.call(days, b.follow)) {
                        f = CC.addDays(d0, days[b.follow], true);
                    } else return { ok: false, error: 'bad follow' };
                    if (c.stage === 'חדש') c.stage = 'חזרתי';
                    c.followUp = f;
                } else if (b.outcome === 'quote_left') {
                    if (c.stage !== 'לקוח') c.stage = 'נשלחה הצעה';
                    c.followUp = CC.addDays(d0, 3, true);
                } else {
                    c.stage = 'לא רלוונטי';
                    c.followUp = '';
                }
                const note = String(b.note || '').trim().slice(0, 500);
                db.activities.push({ id: b.visitId, contactId: c.id, at: when, type: 'ביקור',
                    text: labels[b.outcome] + (note ? ' — ' + note : ''), orderId: '', pdf: '', quoteLink: '',
                    by: 'דף הסוכן' });
                if (!c.lastActivity || when > c.lastActivity) c.lastActivity = when;
                return { ok: true, contact: withLate(c) };
            }
```

ובהערת השימוש בראש הקובץ להוסיף: "בדף הסוכן (/agent/) — לטעון קודם את /crm-f428d7/crm-core.js, ולשמור `aroam_crm_key` = test-password-1234."

- [ ] **Step 4: בדיקת תחביר** — Run: `node --check tools/test/crm-fake-api.js && echo OK` — Expected: `OK`.

- [ ] **Step 5: Commit**

```bash
git add tools/test/crm-fake-api.js
git commit -m "שרת CRM מדומה: תנאי תשלום, 'בדרך כלל' וביקור

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: agent-store — מיזוג ו-`usualRows`

**Files:**
- Modify: `js/agent-store.js` (`mergeAgentData` ~92, פונקציה חדשה לפני `const AgentStore`, הייצוא), `agent/index.html` (שורה 49)
- Test: `tools/test/agent-store.test.js`

**Interfaces:**
- Produces: בכל לקוח במכשיר — `paymentTerms` (מחרוזת) ו-`usual` (מערך מה-CRM). `AgentStore.usualRows(usual, cart, productIds)` ⇒ `[{ id, name, qty, times, of, state: 'add'|'in-cart'|'missing', inCart }]`. `cart` — `{ [id]: qty }`. `productIds` — מערך או `Set`.

- [ ] **Step 1: בדיקות נכשלות** — לפני הלולאה שמריצה את הבדיקות:

```js
test('מיזוג: תנאי תשלום ו"בדרך כלל" — תמיד מה-CRM', () => {
  const usual = [{ id: 'חדפ014', name: 'מזלג', qty: 70, times: 2, of: 2 }];
  const r = A.mergeAgentData([], DATA({ contacts: [CONTACT({ paymentTerms: ' שוטף + 30 ' })], usual: { C1: usual } }),
    null, {});
  assert.strictEqual(r.list[0].paymentTerms, 'שוטף + 30');
  assert.deepStrictEqual(r.list[0].usual, usual);
  const r2 = A.mergeAgentData(r.list, DATA(), null, {});
  assert.strictEqual(r2.list[0].paymentTerms, '');
  assert.deepStrictEqual(r2.list[0].usual, [], 'רשימה שנעלמה ב-CRM נמחקת');
});

test('בדרך כלל: מצב לכל שורה — להוספה, בסל, לא בקטלוג', () => {
  const rows = A.usualRows([
    { id: 'a', name: 'א', qty: 6, times: 3, of: 4 },
    { id: 'b', name: 'ב', qty: 2.4, times: 2, of: 4 },
    { id: 'c', name: '', qty: 0, times: 2, of: 4 },
    null
  ], { b: 5 }, ['a', 'b']);
  assert.deepStrictEqual(rows.map(r => [r.id, r.state, r.inCart, r.qty]),
    [['a', 'add', 0, 6], ['b', 'in-cart', 5, 2], ['c', 'missing', 0, 1]]);
  assert.strictEqual(rows[2].name, 'c');
  assert.strictEqual(A.usualRows([{ id: 'a', qty: 1 }], {}, new Set(['a']))[0].state, 'add');
  assert.deepStrictEqual(A.usualRows(undefined, {}, []), []);
});
```

- [ ] **Step 2:** Run: `node tools/test/agent-store.test.js 2>&1 | tail -4` — Expected: שתי הבדיקות `X`.

- [ ] **Step 3: מימוש**

ב-`mergeAgentData`, אחרי `const last = (data && data.last) || {};`:

```js
        const usual = (data && data.usual) || {};
```

ואחרי `rec.rivhitNo = c.rivhitNo || '';`:

```js
            // תמיד מה-CRM — אין עריכה בטלפון (אפיון 2026-12-02)
            rec.paymentTerms = String(c.paymentTerms || '').trim();
            rec.usual = Array.isArray(usual[c.id]) ? usual[c.id] : [];
```

לפני `const AgentStore = {`:

```js
    // שורות החלון "בדרך כלל" (אפיון 2026-12-02): add — יתווסף; in-cart — כבר בסל ולא
    // משתנה; missing — המוצר לא בקטלוג (נמחק, או פריט מריווחית שלא נטען)
    function usualRows(usual, cart, productIds) {
        const ids = productIds instanceof Set ? productIds : new Set(productIds || []);
        return (Array.isArray(usual) ? usual : []).filter(u => u && u.id).map(u => {
            const inCart = Number((cart || {})[u.id]) || 0;
            const state = !ids.has(u.id) ? 'missing' : inCart > 0 ? 'in-cart' : 'add';
            return { id: u.id, name: u.name || u.id, qty: Math.max(1, Math.round(Number(u.qty) || 1)),
                times: Number(u.times) || 0, of: Number(u.of) || 0, state: state, inCart: inCart };
        });
    }
```

בייצוא: `mergeAgentData, localOnly, fillOps, bindOps, mergeInto, linkLocal, quoteHistory, usualRows`.

ב-`agent/index.html`: `agent-store.js?v=1` ⇒ `?v=2`.

- [ ] **Step 4:** Run: `node tools/test/agent-store.test.js 2>&1 | tail -2` — Expected: `כל 13 הבדיקות עברו`.

- [ ] **Step 5: Commit**

```bash
git add js/agent-store.js tools/test/agent-store.test.js agent/index.html
git commit -m "דף הסוכן: תנאי תשלום ו'בדרך כלל' מה-CRM במאגר שבטלפון

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: app.js — `addItems` ותנאי תשלום בהצעה

**Files:**
- Modify: `js/app.js` (קבוע אחרי `VAT_RATE` שורה 58; `buildQuoteDocHtml` ~4227; פונקציה חדשה אחרי `applyOrder` ~3926; `window.APP` ~4375), וגרסת `app.js` ב-14 דפים
- Test: `tools/test/crm-page.test.js`

**Interfaces:**
- Consumes: `window.AGENT.paymentTermsFor(name)` (משימה 8; בלעדיה — ברירת המחדל).
- Produces: `window.APP.addItems(items)` — `items: [{ id, qty }]` ⇒ מספר המוצרים שנוספו.

- [ ] **Step 1: בדיקה נכשלת** — ב-`tools/test/crm-page.test.js`, אחרי הבדיקה ממשימה 4:

```js
test('תנאי תשלום: אותה ברירת מחדל ב-js/app.js', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'js', 'app.js'), 'utf8');
  assert.ok(src.includes("const DEFAULT_PAYMENT_TERMS = '" + C.DEFAULT_PAYMENT_TERMS + "';"));
});
```

- [ ] **Step 2:** Run: `node tools/test/crm-page.test.js 2>&1 | tail -3` — Expected: `X`.

- [ ] **Step 3: מימוש**

אחרי `const VAT_RATE = 0.18;`:

```js
// תנאי התשלום בהצעת המחיר כשאין תנאים בכרטיס הלקוח (אפיון 2026-12-02). אותו קבוע
// כמו ב-crm-f428d7/crm-core.js — tools/test/crm-page.test.js בודק ששניהם זהים.
const DEFAULT_PAYMENT_TERMS = 'שוטף + 60';
```

ב-`buildQuoteDocHtml`, אחרי השורה של `validStamp`:

```js
        // לפי הלקוח שבהצעה — מהכרטיס ב-CRM, דרך js/agent.js. לקוח לא מוכר או בלי תנאים — ברירת המחדל
        const terms = (window.AGENT && window.AGENT.paymentTermsFor && window.AGENT.paymentTermsFor(quote.customer))
            || DEFAULT_PAYMENT_TERMS;
```

ובכרטיס "פרטי ההצעה":

```js
                    ${kv('בתוקף עד', validStamp)}
                    ${kv('תנאי תשלום', terms)}
```

אחרי `applyOrder` (אחרי ה-`}` שסוגר אותה):

```js
    // "בדרך כלל" בדף הסוכן (אפיון 2026-12-02): מוסיף לסל בלי לרוקן אותו. רק מוצרים שבקטלוג
    // ושאינם בסל; מוצר שכבר בסל לא משתנה, והמחיר לא נוגע. מחזירה כמה נוספו.
    function addItems(items) {
        if (!Array.isArray(items)) return 0;
        let added = 0;
        items.forEach(item => {
            if (!item || !item.id || cart[item.id] > 0) return;
            if (!PRODUCTS.some(p => p.id === item.id)) return;
            const qty = clampQty(item.quantity != null ? item.quantity : item.qty, true);
            if (qty <= 0) return;
            cart[item.id] = qty;
            added++;
        });
        if (added) {
            renderProducts();
            updateSummary();
        }
        return added;
    }
```

ב-`window.APP`, אחרי `applyOrder,`:

```js
        addItems,            // "בדרך כלל" — מוסיף בלי לרוקן את הסל
```

גרסה ב-14 הדפים:

```bash
grep -rl 'app.js?v=86' --include='*.html' . | xargs sed -i '' 's/app\.js?v=86/app.js?v=87/g'
```

- [ ] **Step 4:** Run: `node tools/test/crm-page.test.js 2>&1 | tail -2 && node --check js/app.js && grep -rl 'app.js?v=87' --include='*.html' . | wc -l && grep -rl 'app.js?v=86' --include='*.html' . | wc -l` — Expected: `כל 33 הבדיקות עברו`, `14`, `0`.

- [ ] **Step 5: Commit**

```bash
git add js/app.js tools/test/crm-page.test.js $(grep -rl 'app.js?v=87' --include='*.html' .)
git commit -m "דף הסוכן: תנאי תשלום בהצעת המחיר, ו-addItems שמוסיף לסל בלי לרוקן

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: agent.js — "בדרך כלל", רישום ביקור ותנאי תשלום

**Files:**
- Modify: `js/agent.js` (`OP_ERRORS` ~219, `flushCrmOps` ~252, `renderBar` ~531, פונקציות חדשות אחרי `loadLastQuote` ~581, `window.AGENT` ~1036), `css/style.css` (אחרי `.agent-gate-btn-solid:focus-visible` ~2902), `agent/index.html` (שורה 50), גרסת `style.css` ב-15 דפים

**Interfaces:**
- Consumes: `AS.usualRows`, `window.APP.addItems`, `window.APP.getCartItems()` (`items[].id`, `items[].qty`), `window.APP.getProducts()`, `enqueueOp`, `loadOps`, `syncWithCrm`, `crmPassword`, `AS.stampOf`, פעולת `visit`.
- Produces: `window.AGENT.paymentTermsFor(name)` ⇒ התנאים או `''`.

- [ ] **Step 1: שגיאות התור**

`OP_ERRORS` — להוסיף:

```js
        'bad source': 'מקור לא תקין',
        'bad visit': 'מזהה הביקור לא תקין',
        'bad outcome': 'תוצאה לא מוכרת',
        'bad follow': 'לא נבחר מתי לחזור',
        'bad date': 'התאריך לא תקין'
```

מעל `async function flushCrmOps()`:

```js
    // ביקורים שהשרת דחה — כדי שהחלון לא יגיד "נרשם" אחרי שהתור כבר הציג שגיאה
    const failedVisits = new Set();
```

ובתוך `flushCrmOps`, להחליף:

```js
                toast((o.op === 'quote' ? 'הצעת מחיר לא נרשמה ב-CRM: ' : 'שינוי לא נשמר ב-CRM: ') +
                    (OP_ERRORS[res.error] || res.error));
```
ב:
```js
                if (o.op === 'visit' && o.body) failedVisits.add(o.body.visitId);
                const what = o.op === 'quote' ? 'הצעת מחיר לא נרשמה ב-CRM: '
                    : o.op === 'visit' ? 'ביקור לא נרשם ב-CRM: ' : 'שינוי לא נשמר ב-CRM: ';
                toast(what + (OP_ERRORS[res.error] || res.error));
```

- [ ] **Step 2: הכפתורים בשורת הלקוח**

ב-`renderBar`, אחרי כפתור "ההצעה האחרונה":

```js
                    ${Array.isArray(ACTIVE.usual) && ACTIVE.usual.length
                ? '<button type="button" class="agent-chip" data-act="usual">בדרך כלל</button>' : ''}
                    <button type="button" class="agent-chip" data-act="visit">רישום ביקור</button>
```

ובמאזין:

```js
                else if (act === 'quote') loadLastQuote();
                else if (act === 'usual') openUsual();
                else if (act === 'visit') openVisit();
```

- [ ] **Step 3: החלונות** — אחרי `loadLastQuote`:

```js
    // ---------- "בדרך כלל" ורישום ביקור (אפיון 2026-12-02) ----------
    // באותו סגנון כמו מסך המעבר. Esc ו"חזור" סוגרים, והפוקוס חוזר לכפתור בשורת הלקוח.
    function openSheet(id, titleText, bodyHtml, returnAct) {
        const wrap = document.createElement('div');
        wrap.id = id;
        wrap.className = 'agent-gate agent-sheet';
        wrap.style.display = 'flex';
        wrap.setAttribute('role', 'dialog');
        wrap.setAttribute('aria-modal', 'true');
        wrap.setAttribute('aria-labelledby', id + '-title');
        wrap.innerHTML = `<div class="agent-gate-inner agent-sheet-inner">
            <h2 id="${id}-title" tabindex="-1">${esc(titleText)}</h2>${bodyHtml}</div>`;
        document.body.appendChild(wrap);
        document.body.classList.add('agent-gate-open');
        wrap.querySelector('h2').focus();
        let open = true;
        const close = () => {
            if (!open) return;
            open = false;
            window.removeEventListener('popstate', close);
            wrap.remove();
            if (!gateEl || gateEl.style.display === 'none') document.body.classList.remove('agent-gate-open');
            const back = document.querySelector(`#agent-bar [data-act="${returnAct}"]`);
            if (back) back.focus();
        };
        wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
        window.addEventListener('popstate', close);
        return { wrap, close };
    }

    function openUsual() {
        if (!ACTIVE || !Array.isArray(ACTIVE.usual) || !ACTIVE.usual.length) return;
        const byId = {};
        (window.APP.getProducts() || []).forEach(p => { byId[p.id] = p; });
        const cart = {};
        (window.APP.getCartItems().items || []).forEach(it => { cart[it.id] = it.qty; });
        const rows = AS.usualRows(ACTIVE.usual, cart, Object.keys(byId));
        if (!rows.length) return;
        const html = `
            <p class="agent-sheet-note">מ-${rows[0].of} ההזמנות האחרונות. מוצר שכבר בסל לא משתנה.</p>
            <ul class="agent-usual-list">
            ${rows.map((r, i) => {
                const p = byId[r.id];
                const unit = p && p.unit ? ' ' + p.unit : '';
                const meta = r.state === 'missing' ? 'לא בקטלוג'
                    : r.state === 'in-cart' ? `בסל: ${r.inCart}`
                    : `${r.qty}${unit} · ב-${r.times} מתוך ${r.of} הזמנות`;
                return `<li class="agent-usual-row${r.state !== 'add' ? ' is-off' : ''}">
                    <input type="checkbox" id="agent-usual-${i}" data-i="${i}" ${r.state === 'add' ? 'checked' : 'disabled'}>
                    <label for="agent-usual-${i}"><strong>${esc(p ? p.name : r.name)}</strong><span>${esc(meta)}</span></label>
                </li>`;
            }).join('')}
            </ul>
            <div class="agent-gate-foot">
                <button type="button" class="agent-gate-btn agent-gate-btn-solid" data-act="add"></button>
                <button type="button" class="agent-gate-btn" data-act="close">סגירה</button>
            </div>`;
        const { wrap, close } = openSheet('agent-usual', `מה ${ACTIVE.name} מזמין בדרך כלל`, html, 'usual');
        const addBtn = wrap.querySelector('[data-act="add"]');
        const boxes = Array.from(wrap.querySelectorAll('input[type="checkbox"]'));
        const sync = () => {
            const n = boxes.filter(b => b.checked).length;
            addBtn.textContent = `הוספה לסל (${n})`;
            addBtn.disabled = n === 0;
        };
        boxes.forEach(b => b.addEventListener('change', sync));
        sync();
        wrap.querySelector('[data-act="close"]').addEventListener('click', close);
        addBtn.addEventListener('click', () => {
            const items = boxes.filter(b => b.checked)
                .map(b => rows[Number(b.getAttribute('data-i'))])
                .map(r => ({ id: r.id, qty: r.qty }));
            const n = window.APP.addItems(items);
            close();
            toast(n === 1 ? 'נוסף מוצר אחד לסל' : `נוספו ${n} מוצרים לסל`);
        });
    }

    function openVisit() {
        if (!ACTIVE) return;
        if (!crmPassword()) { toast('כדי לרשום ביקור — להיכנס פעם אחת ל-CRM במכשיר הזה.'); return; }
        if (!ACTIVE.crmId && !ACTIVE.localId) { toast('הלקוח לא מקושר ל-CRM'); return; }
        const html = `
            <fieldset class="agent-visit-group">
                <legend>מה היה?</legend>
                <label><input type="radio" name="agent-visit-outcome" value="talked"> דיברנו</label>
                <label><input type="radio" name="agent-visit-outcome" value="quote_left"> השארתי הצעת מחיר</label>
                <label><input type="radio" name="agent-visit-outcome" value="not_relevant"> לא רלוונטי</label>
            </fieldset>
            <fieldset class="agent-visit-group" id="agent-visit-follow" hidden>
                <legend>מתי לחזור?</legend>
                <label><input type="radio" name="agent-visit-follow" value="tomorrow" checked> מחר</label>
                <label><input type="radio" name="agent-visit-follow" value="three"> בעוד 3 ימים</label>
                <label><input type="radio" name="agent-visit-follow" value="week"> בעוד שבוע</label>
                <label><input type="radio" name="agent-visit-follow" value="date"> בתאריך</label>
                <input type="date" id="agent-visit-date" class="agent-gate-search" hidden aria-label="תאריך לחזור">
            </fieldset>
            <label for="agent-visit-note" class="agent-visit-label">הערה (לא חובה)</label>
            <textarea id="agent-visit-note" class="agent-gate-search" rows="3" maxlength="500"></textarea>
            <div class="agent-gate-foot">
                <button type="button" class="agent-gate-btn agent-gate-btn-solid" data-act="save" disabled>שמירה</button>
                <button type="button" class="agent-gate-btn" data-act="close">ביטול</button>
            </div>`;
        const rec = ACTIVE;
        const { wrap, close } = openSheet('agent-visit', `ביקור אצל ${rec.name}`, html, 'visit');
        const q = (s) => wrap.querySelector(s);
        const picked = (name) => { const r = q(`input[name="${name}"]:checked`); return r ? r.value : ''; };
        const dateEl = q('#agent-visit-date');
        const saveBtn = q('[data-act="save"]');
        dateEl.min = AS.stampOf(new Date()).slice(0, 10);
        const sync = () => {
            const outcome = picked('agent-visit-outcome');
            const follow = picked('agent-visit-follow');
            q('#agent-visit-follow').hidden = outcome !== 'talked';
            dateEl.hidden = !(outcome === 'talked' && follow === 'date');
            saveBtn.disabled = !outcome || (outcome === 'talked' && follow === 'date' && !dateEl.value);
        };
        wrap.addEventListener('change', sync);
        dateEl.addEventListener('input', sync);
        q('[data-act="close"]').addEventListener('click', close);
        saveBtn.addEventListener('click', async () => {
            const outcome = picked('agent-visit-outcome');
            if (!outcome) return;
            const follow = outcome === 'talked' ? picked('agent-visit-follow') : '';
            const visitId = 'V' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
            enqueueOp({
                op: 'visit',
                localId: rec.crmId ? undefined : rec.localId,
                body: {
                    id: rec.crmId || '',
                    visitId: visitId,
                    at: AS.stampOf(new Date()),
                    outcome: outcome,
                    follow: follow,
                    followUp: follow === 'date' ? dateEl.value : '',
                    note: q('#agent-visit-note').value.trim().slice(0, 500)
                }
            });
            close();
            await syncWithCrm(true);
            if (failedVisits.has(visitId)) return;   // התור כבר הציג את השגיאה
            const queued = loadOps().some(o => o.op === 'visit' && o.body && o.body.visitId === visitId);
            toast(queued ? 'הביקור נשמר בטלפון ויירשם ב-CRM בהמשך' : 'הביקור נרשם ב-CRM');
        });
    }
```

ב-`window.AGENT`, אחרי `crmIdFor: crmIdFor,`:

```js
        // תנאי התשלום בהצעת המחיר (app.js) — מהכרטיס ב-CRM; '' = ברירת המחדל
        paymentTermsFor: (name) => {
            const rec = name ? findCustomer(name) : null;
            return (rec && rec.paymentTerms) || '';
        },
```

- [ ] **Step 4: עיצוב** — ב-`css/style.css`, אחרי `.agent-gate-btn-solid:hover, .agent-gate-btn-solid:focus-visible {...}`:

```css
.agent-gate-btn:disabled {
    opacity: 0.5;
    cursor: default;
}

/* --- "בדרך כלל" ורישום ביקור בדף הסוכן (אפיון 2026-12-02) --- */
.agent-sheet [hidden] {
    display: none !important;
}

.agent-sheet-inner {
    text-align: right;
}

.agent-sheet-inner h2 {
    text-align: center;
}

.agent-sheet-note {
    margin: 0 0 1rem;
    text-align: center;
    font-size: 0.9rem;
    opacity: 0.85;
}

.agent-usual-list {
    list-style: none;
    margin: 0 0 1.2rem;
    padding: 0;
}

.agent-usual-row {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    padding: 0.55rem 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.25);
}

.agent-usual-row input {
    flex: none;
    width: 22px;
    height: 22px;
    accent-color: var(--primary-pastel);
}

.agent-usual-row label {
    display: grid;
    gap: 0.1rem;
    flex: 1;
    min-width: 0;
    cursor: pointer;
}

.agent-usual-row span {
    font-size: 0.85rem;
    opacity: 0.85;
}

.agent-usual-row.is-off label {
    cursor: default;
    opacity: 0.72;
}

.agent-visit-group {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin: 0 0 1rem;
    padding: 0;
    border: 0;
}

.agent-visit-group legend {
    width: 100%;
    margin-bottom: 0.4rem;
    font-weight: 600;
}

.agent-visit-group label {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-height: 44px;
    padding: 0 0.9rem;
    border: 1px solid rgba(255, 255, 255, 0.55);
    border-radius: 999px;
    cursor: pointer;
}

.agent-visit-group label:has(input:checked) {
    background: #fff;
    color: var(--primary-dark);
}

.agent-visit-group input[type="radio"] {
    accent-color: var(--primary-dark);
}

.agent-visit-group input[type="date"] {
    width: 100%;
    margin: 0.3rem 0 0;
    color-scheme: dark;
}

.agent-visit-label {
    display: block;
    margin-bottom: 0.4rem;
    font-weight: 600;
}
```

גרסאות:

```bash
sed -i '' 's/agent\.js?v=12/agent.js?v=13/' agent/index.html
grep -rl 'style.css?v=50' --include='*.html' . | xargs sed -i '' 's/style\.css?v=50/style.css?v=51/g'
```

- [ ] **Step 5: בדיקות סטטיות** — Run: `node --check js/agent.js && grep -c 'agent.js?v=13' agent/index.html && grep -rl 'style.css?v=51' --include='*.html' . | wc -l && grep -rl 'style.css?v=50' --include='*.html' . | wc -l && for f in tools/test/*.test.js; do node "$f" >/dev/null 2>&1 && echo "OK $f" || echo "FAIL $f"; done` — Expected: `1`, `15`, `0`, וכל קובצי הבדיקות `OK`.

- [ ] **Step 6: Commit**

```bash
git add js/agent.js css/style.css agent/index.html $(grep -rl 'style.css?v=51' --include='*.html' .)
git commit -m "דף הסוכן: חלון 'בדרך כלל', רישום ביקור, ותנאי התשלום של הלקוח בהצעה

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: בדיקה בדפדפן מול השרת המדומה

**Files:** אין שינוי קוד, אלא אם נמצאה תקלה (אז — תיקון בקובץ הרלוונטי, בדיקה חוזרת ו-commit נפרד).

- [ ] **Step 1: הכנה בטוחה** — `preview_start` עם `aroam-site` (פורט 8085). בדף `http://localhost:8085/agent/`, בקונסול:

```js
for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
for (const k of await caches.keys()) await caches.delete(k);
localStorage.removeItem('aroam_crm_key');
```

ואז לטעון לפי הסדר `/crm-f428d7/crm-core.js` ו-`/tools/test/crm-fake-api.js` (כמו בהערה בראש השרת המדומה), ולשמור `localStorage.aroam_crm_key = 'test-password-1234'`, `localStorage.agent_logged_in = 'true'`.

**לפני כל לחיצה ששולחת:** לבדוק ש-`window.__crmCalls` גדל אחרי `fetch('https://script.google.com/macros/s/x/exec', {method:'POST', body:'{}'})`, כלומר שהיירוט עובד. webhook ההזמנות (`AKfycbz_rRjFdy2MqP…`) — לחסום ב-`window.fetch` עטוף שזורק על כל כתובת `script.google.com` שאינה כתובת ה-CRM. לא לשלוח הזמנה.

- [ ] **Step 2: "בדרך כלל"** — לבחור "מאפיית הכיכר" בבורר. לוודא:
  - הכפתור "בדרך כלל" מופיע; אצל לקוח בלי רשימה (למשל "מוסך הגליל") — לא.
  - בחלון: "גליל תעשייתי חד שכבתי 5012" — "4 <יחידה> · ב-3 מתוך 3 הזמנות", מסומן; "אקונומיקה 4 ליטר" — כמות 7; "מוצר שנמחק" — "לא בקטלוג", לא ניתן לסימון.
  - להוסיף קודם לסל אקונומיקה ידנית (כמות 2) ולפתוח שוב: האקונומיקה "בסל: 2", לא מסומנת.
  - "הוספה לסל (1)" ⇒ הסל: אקונומיקה 2 (לא השתנתה) + 5012 ×4. הסל לא התרוקן. ההודעה "נוסף מוצר אחד לסל".
  - Esc סוגר, והפוקוס חוזר לכפתור "בדרך כלל".

- [ ] **Step 3: רישום ביקור** — אצל "מוסך הגליל" (שלב "חדש"):
  - "שמירה" מושבת עד שנבחרה תוצאה; "דיברנו" פותח "מתי לחזור"; "בתאריך" פותח את שדה התאריך ו"שמירה" מושבת עד שהוזן.
  - "דיברנו" + "בעוד שבוע" + הערה ⇒ `__crmCalls` מכיל `visit` עם `visitId` שמתחיל ב-V, ההודעה "הביקור נרשם ב-CRM". בשרת המדומה: שלב "חזרתי", `followUp` עוד 7 ימים (שבת ⇒ ראשון), פעולה "ביקור — דיברנו — <הערה>".
  - **בלי רשת:** `window.__crmOffline = true`, "השארתי הצעת מחיר" ⇒ "הביקור נשמר בטלפון ויירשם ב-CRM בהמשך", הפעולה ב-`aroam_agent_crm_ops`. `window.__crmOffline = false` ואירוע `online` ⇒ הביקור נשלח פעם אחת, התור ריק.
  - שגיאה: `window.__crmFailNext = true` ⇒ "ביקור לא נרשם ב-CRM: server error", ולא מופיע "נרשם".

- [ ] **Step 4: תנאי תשלום בהצעה** — אצל "משרדי אלפא" (תנאים `שוטף + 30`): סל עם מוצר אחד במחיר, "הדפסת הצעת מחיר" (לבטל את חלון ההדפסה) — ב-`.quote-doc` בדף: "תנאי תשלום: שוטף + 30" אחרי "בתוקף עד". אצל "מוסך הגליל" — "שוטף + 60". "שליחת הצעה ב-PDF" — הקובץ נוצר (לבדוק ב-`QuotePdf.render` שהמסמך כולל את השורה). **לא לשתף/לשלוח.**

- [ ] **Step 5: עמוד ה-CRM** — `http://localhost:8085/crm-f428d7/` עם השרת המדומה ו-`test-password-1234`: בכרטיס "משרדי אלפא" — "תנאי תשלום: שוטף + 30"; בכרטיס אחר — "שוטף + 60 (ברירת מחדל)". "עריכת פרטים" ⇒ שדה "תנאי תשלום" עם הערך; שינוי ושמירה ⇒ הכרטיס מתעדכן. בהיסטוריה של "מוסך הגליל" — פעולת "ביקור". ניגודיות השורות החדשות בשני מצבי התצוגה — 4.5 ומעלה.

- [ ] **Step 6: טלפון** — `resize_window` ל-375×812: שני החלונות בדף הסוכן בלי גלילה לרוחב (`document.documentElement.scrollWidth <= 375`), כפתורי הרדיו לפחות 44px גובה, צילום מסך לכל חלון. ניגודיות הטקסט האפור ("לא בקטלוג") על הרקע הירוק — 4.5 ומעלה; אם לא — להעלות את ה-opacity ב-`.agent-usual-row.is-off label`.

- [ ] **Step 7: רגרסיה** — `/catalog/` (מוצרים נטענים, `app.js?v=87`, אין כפתורים חדשים), `/shops-4b7e2c/` (שער הקוד), "ההזמנה הקודמת" בדף הסוכן עדיין מרוקנת וממלאת את הסל. אפס שגיאות קונסול. בסיום: למחוק את `aroam_crm_key`, `aroam_agent_*` והסל מהדפדפן, ולסגור את השרת המדומה (רענון).

---

### Task 10: פריסת סקריפט ה-CRM (גרסה 14) ותיעוד

**Files:**
- Modify: `CLAUDE.md` (סעיף 125 בסוף "מה בוצע"; שורת הגרסאות בראש; גרסת סקריפט ה-CRM)

- [ ] **Step 1: לוודא שהענן לא השתנה מאז גרסה 13** — בתיקייה זמנית חדשה מתוך ה-scratchpad (שתי תיקיות ריקות, ובכל אחת `--rootDir .`):

```bash
npx -y @google/clasp@3.4.1 clone 1HtNPX2wXuHZSMTwDQYJ_dDvtSi0M6dS6Pd4-d5F5jAd3orXDSIxnUtzd --rootDir .
```
(בתיקייה השנייה עם `13` אחרי מזהה הסקריפט.) `cmp` בין שני ה-`Code.js` ⇒ זהים. ואז: הקוד שבגרסה 13 זהה ל-`git show e6fb7d7:tools/google-apps-script-crm.gs` פרט לארבע שורות הסוד (בהשוואה עם מיסוך השורות `SPREADSHEET_ID`, `ORDERS_SPREADSHEET_ID`, `CRM_PASSWORD`, `CRM_SECRET`). **לא להדפיס את הערכים.**

- [ ] **Step 2: בנייה ופריסה**

```bash
node ~/.aroam-crm/build-crm-from-cloud.js <תיקיית-גרסה-13> <תיקיית-HEAD>
```
בדיקת תחביר ל-`Code.js` שנבנה (`new Function(...)`), ובדיקה שהוא זהה ל-`tools/google-apps-script-crm.gs` פרט לארבע שורות הסוד. אחר כך מתוך תיקיית ה-HEAD:

```bash
npx -y @google/clasp@3.4.1 push --force
npx -y @google/clasp@3.4.1 create-version "תנאי תשלום, בדרך כלל, רישום ביקור (אפיון 2026-12-02)"
npx -y @google/clasp@3.4.1 update-deployment AKfycbzs-jtpiy0yH6MnGjy_B2wULKZ56fpQ67UgtCDDPe9o0IZH_gjYb36RBqW7vVt8wGRcbw --versionNumber 14
npx -y @google/clasp@3.4.1 list-deployments
```

אין הרשאות חדשות (רק גיליונות, שכבר בשימוש), ולכן אין צורך שרועי יריץ משהו בעורך.

- [ ] **Step 3: אימות חי בלי סיסמה** — POST לכתובת `/exec` של ה-CRM:
  - `{"action":"visit"}` ⇒ `unauthorized`.
  - `{"action":"agent_data","password":"wrong"}` ⇒ `unauthorized`.
  - GET ⇒ "CRM — פעיל".
  
  ולמחוק את שתי תיקיות ה-clone (יש בהן את הסיסמה).

- [ ] **Step 4: CLAUDE.md** — בשורת הגרסאות בראש: `app.js?v=87`, `style.css?v=51`, `agent.js?v=12` ⇒ `v=13`, `agent-store.js?v=1` ⇒ `v=2`, `crm-core.js?v=8`, `crm.js?v=12`. בסעיף סקריפטי ה-Apps Script: "סקריפט ה-CRM: **גרסה 14** (2.12.26 — תנאי תשלום בכרטיס, 'בדרך כלל' ב-agent_data, פעולת visit; ...". סעיף 125 בסוף "מה בוצע" — מה נבנה, ההחלטות של רועי, הבדיקות, הפריסה, השחזור (`update-deployment ... --versionNumber 13` + push של קוד גרסה 13 ל-HEAD), ומה דורש את רועי (push; למלא תנאי תשלום בכרטיסים שאינם שוטף + 60).

- [ ] **Step 5: Commit**

```bash
git add CLAUDE.md
git commit -m "CLAUDE.md: סבב 125 — תנאי תשלום, 'בדרך כלל' ורישום ביקור; סקריפט ה-CRM גרסה 14

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```
