# הצעת מחיר מזדמנת בדף הסוכן — תוכנית מימוש

> אפיון: `docs/superpowers/specs/2026-12-03-agent-casual-quote-design.md` (אושר 3.12.26).

**מטרה:** כפתור "הצעה מזדמנת" במסך "אצל מי אנחנו?" — הצעת מחיר בשם שמוקלד, בלי שום רישום.

**ארכיטקטורה:** מצב `CASUAL` ב-`js/agent.js` (לא נשמר; כל בחירת לקוח יוצאת ממנו). `prepareQuote`
ב-`js/app.js` שואל את `AGENT.isCasual()` ומסמן את ההצעה `casual: true`; `learnFromQuote` יוצא מיד.

## אילוצים

- שום פעולה חדשה ב-`aroam_agent_crm_ops` ושום לקוח חדש ב-`aroam_agent_customers` מהצעה מזדמנת.
- שליחת הזמנה לא משתנה.
- בלי שינוי ב-CSS (מחלקות `agent-bar-*` הקיימות). גרסאות: `app.js` 87→88 (14 דפים), `agent.js` 13→14.
- העלאת גרסאות: `grep -rl --exclude-dir=.claude` ולולאת `while IFS= read -r f`.
- בדיקה בדפדפן: service worker חסום ו-`fetch` לגוגל חסום, מאומת לפני כל לחיצה.

## משימה 1: מצב מזדמן ב-agent.js

1. `let CASUAL = false;` ליד `ACTIVE`.
2. `setActiveCustomer` מאפס `CASUAL = false` בתחילתו.
3. בבורר: `<button ... data-act="casual">הצעה מזדמנת</button>` אחרי "+ לקוח חדש", ו-`else if (act === 'casual') startCasual();`.
4. ההיסטוריה של `pickCustomer` יוצאת ל-`enterCatalogHistory()`, ו-`startCasual()`:
   `setActiveCustomer(null); CASUAL = true; draftOwner = 'הצעה מזדמנת'; renderBar(); closeGate(); enterCatalogHistory(); toast(...)`.
5. `renderBar`: בלי לקוח ועם `CASUAL` — "ללא לקוח · **הצעה מזדמנת** · לא נשמרת ב-CRM", כפתור "בחירת לקוח"
   (`data-act="switch"`) וכפתור התור אם יש. הקישור של הכפתורים יוצא ל-`bindBar(host)`.
6. `learnFromQuote`: `if (quote && quote.casual) return;` בשורה הראשונה.
7. `window.AGENT.isCasual = () => CASUAL`.

## משימה 2: prepareQuote ב-app.js

```js
const casual = !!(window.AGENT && window.AGENT.isCasual && window.AGENT.isCasual());
// במצב מזדמן אין לקוח פעיל; מוצע רק מה שהוקלד בטופס, וברירת המחדל ריקה
const asked = casual
    ? prompt('הצעה מזדמנת — שם שיודפס על ההצעה (לא נשמר)', fieldName)
    : prompt(promptText || "טופס הדפסה: נא להזין שם לקוח", suggested || "לקוח כללי");
if (asked === null) return null;
const customerName = casual ? (asked.trim() || 'לקוח כללי') : asked;
const key = quoteKey(customerName) + (casual ? '|casual' : '');
...
if (casual) savedQuote.casual = true;
```

## משימה 3: גרסאות, בדיקה בדפדפן, תיעוד

- `app.js?v=88` ב-14 דפים, `agent.js?v=14` ב-`agent/index.html`.
- התרחישים מסעיף "בדיקה" באפיון, ו-`node tools/test/agent-store.test.js`.
- CLAUDE.md: סבב 127 וגרסאות.
