/**
 * בדיקות לסקריפט ה-CRM (tools/google-apps-script-crm.gs).
 * הקובץ .gs נטען כטקסט ומורץ עם דמויות של שירותי גוגל, כך שהבדיקה רצה על
 * אותו קוד שרץ בענן.
 * להרצה: node tools/test/crm.test.js
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const NOW = { date: '2026-11-02', stamp: '2026-11-02 10:42' };

function loadGs() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'google-apps-script-crm.gs'), 'utf8');
  const stubs = `
    var SpreadsheetApp = {}, LockService = {}, ContentService = {},
        Logger = { log: function () {} },
        Utilities = { formatDate: function (d) {
          var p = function (n) { return (n < 10 ? '0' : '') + n; };
          return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
            ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
        } };
  `;
  return new Function(stubs + src +
    '; return { normalizePhone_: normalizePhone_, sanitize_: sanitize_,' +
    '   findContact_: findContact_, applyEvent_: applyEvent_,' +
    '   classifyOrderRow_: classifyOrderRow_, buildImport_: buildImport_,' +
    '   orderRowsFromValues_: orderRowsFromValues_, daysBetween_: daysBetween_,' +
    '   orderDaysByContact_: orderDaysByContact_, orderEvents_: orderEvents_,' +
    '   rhythmFor_: rhythmFor_, lateInfo_: lateInfo_, recomputeOrders_: recomputeOrders_,' +
    '   inquiryMessage_: inquiryMessage_, dueReminders_: dueReminders_,' +
    '   reminderMessage_: reminderMessage_, digestDue_: digestDue_, digestFor_: digestFor_,' +
    '   chatFromUpdates_: chatFromUpdates_, itemsJson_: itemsJson_, reconcileFor_: reconcileFor_,' +
    '   itemsFromText_: itemsFromText_, addDays_: addDays_, openQuotes_: openQuotes_,' +
    '   reportFor_: reportFor_, reportDue_: reportDue_, reportMessage_: reportMessage_,' +
    '   usualFor_: usualFor_, visitFields_: visitFields_, siteRange_: siteRange_, siteLines_: siteLines_ };')();
}

const gs = loadGs();
const tests = [];
function test(name, fn) { tests.push([name, fn]); }
const emptyModel = () => ({ contacts: [], activities: [] });

// אירועים בצורה שסקריפט הלידים וסקריפט ההזמנות שולחים (ראו Contracts)
const LEAD = {
  type: 'lead', name: 'דנה כהן', business: 'מסעדת הגפן', phone: '050-123-4567',
  email: '', message: 'צריך הצעה לחד פעמי', subject: 'פנייה חדשה מעמוד צור קשר',
  page: '/contact/', landing: '/lp/disposables/', source: 'disposables | google', gclid: ''
};
const ORDER = {
  type: 'order', via: 'אתר', orderId: 'AR-20261101-123456', business: 'מסעדת הגפן',
  contact: 'דנה כהן', phone: '0501234567', address: 'המלאכה 8, אור יהודה',
  totalItems: 12, totalPrice: '345.00', pdfUrl: 'https://drive.google.com/file/d/x/view',
  quoteLink: ''
};
// הזמנה שהסוכן ביצע — רק היא הופכת ל"לקוח" (16.12.26)
const AGENT_ORDER = Object.assign({}, ORDER, { via: 'דף הסוכן', orderId: 'SL-20261101-123456' });
// שורה מגיליון ההזמנות (אחרי orderRowsFromValues_). הטלפון בלי 0 — כך גוגל
// שיטס שומר מספר שהוקלד בלי מקפים.
const ROW = {
  orderId: 'AR-20260901-111111', receivedAt: '2026-09-01 09:00', business: 'מסעדת הגפן',
  contact: 'דנה', phone: '501234567', address: '', notes: '', totalItems: '5',
  totalPrice: '120.00', shipping: '', pdf: ''
};

// ---------- טלפון וניקוי ----------

test('טלפון: נייד בכל צורת כתיבה', () => {
  ['050-123-4567', '0501234567', '+972 50 123 4567', '972501234567', '00972501234567']
    .forEach(p => assert.strictEqual(gs.normalizePhone_(p), '0501234567', p));
});

test('טלפון: ה-0 שנפל בגיליון חוזר', () => {
  assert.strictEqual(gs.normalizePhone_(501234567), '0501234567');
  assert.strictEqual(gs.normalizePhone_('35551234'), '035551234');
});

test('טלפון: קווי, 07X ו-1-800', () => {
  assert.strictEqual(gs.normalizePhone_('03-555-1234'), '035551234');
  assert.strictEqual(gs.normalizePhone_('077-1234567'), '0771234567');
  assert.strictEqual(gs.normalizePhone_('1-800-123-456'), '1800123456');
});

test('טלפון: לא תקין מחזיר ריק', () => {
  ['', '12345', '098', 'abc', '0501234'].forEach(p => assert.strictEqual(gs.normalizePhone_(p), '', p));
});

test('ניקוי: נוסחאות מנוטרלות, שורה חדשה נשמרת, אורך מוגבל', () => {
  assert.strictEqual(gs.sanitize_('=SUM(A1)'), "'=SUM(A1)");
  assert.strictEqual(gs.sanitize_('-5'), "'-5");
  assert.strictEqual(gs.sanitize_('שורה\nשנייה'), 'שורה\nשנייה');
  assert.strictEqual(gs.sanitize_('a\u0007b'), 'a b');
  assert.strictEqual(gs.sanitize_('x'.repeat(500), 10).length, 10);
});

// ---------- אירועים ----------

test('ליד חדש: שלב חדש, לחזור היום, מקור מנושא הטופס', () => {
  const m = emptyModel();
  const r = gs.applyEvent_(m, LEAD, NOW);
  assert.strictEqual(r.created, true);
  const c = m.contacts[0];
  assert.strictEqual(c.phone, '0501234567');
  assert.strictEqual(c.stage, 'חדש');
  assert.strictEqual(c.followUp, '2026-11-02');
  assert.strictEqual(c.source, 'אתר — פנייה חדשה מעמוד צור קשר');
  const a = m.activities[0];
  assert.strictEqual(a.type, 'ליד מהאתר');
  assert.strictEqual(a.by, 'אתר');
  assert.ok(a.text.indexOf('צריך הצעה לחד פעמי') >= 0, a.text);
  assert.ok(a.text.indexOf('נחיתה: /lp/disposables/') >= 0, a.text);
});

test('אותו טלפון בכתיבה אחרת — אותו איש קשר, בלי לדרוס שם, עם השלמת אימייל', () => {
  const m = emptyModel();
  gs.applyEvent_(m, LEAD, NOW);
  const r = gs.applyEvent_(m, Object.assign({}, LEAD,
    { name: 'שם אחר', phone: '+972-50-1234567', email: 'd@x.co.il' }), NOW);
  assert.strictEqual(r.created, false);
  assert.strictEqual(m.contacts.length, 1);
  assert.strictEqual(m.contacts[0].name, 'דנה כהן');
  assert.strictEqual(m.contacts[0].email, 'd@x.co.il');
  assert.strictEqual(m.activities.length, 2);
});

test('לא רלוונטי נפתח מחדש כחדש; לקוח נשאר לקוח וחוזר ל"לטיפול"', () => {
  const m = emptyModel();
  gs.applyEvent_(m, LEAD, NOW);
  m.contacts[0].stage = 'לא רלוונטי';
  m.contacts[0].followUp = '';
  gs.applyEvent_(m, LEAD, NOW);
  assert.strictEqual(m.contacts[0].stage, 'חדש');
  m.contacts[0].stage = 'לקוח';
  m.contacts[0].followUp = '';
  gs.applyEvent_(m, LEAD, NOW);
  assert.strictEqual(m.contacts[0].stage, 'לקוח');
  assert.strictEqual(m.contacts[0].followUp, '2026-11-02');
});

test('תאריך חזרה שעבר נשאר; תאריך עתידי מוקדם להיום', () => {
  const m = emptyModel();
  gs.applyEvent_(m, LEAD, NOW);
  m.contacts[0].followUp = '2026-10-28';
  gs.applyEvent_(m, LEAD, NOW);
  assert.strictEqual(m.contacts[0].followUp, '2026-10-28');
  m.contacts[0].followUp = '2026-11-20';
  gs.applyEvent_(m, LEAD, NOW);
  assert.strictEqual(m.contacts[0].followUp, '2026-11-02');
});

test('הזמנה מהאתר: נרשמת ונספרת, אבל השלב לא עולה ל"לקוח" — נכנסת ל"לטיפול"', () => {
  const m = emptyModel();
  gs.applyEvent_(m, ORDER, NOW);
  const c = m.contacts[0];
  assert.strictEqual(c.stage, 'חדש');
  assert.strictEqual(c.orders, '1');
  assert.strictEqual(c.followUp, '2026-11-02');
  // לקוח קיים שהזמין מהאתר — נשאר לקוח ולא חוזר ל"לטיפול"
  const k = emptyModel();
  gs.applyEvent_(k, AGENT_ORDER, NOW);
  gs.applyEvent_(k, Object.assign({}, ORDER, { orderId: 'AR-20261102-1' }), NOW);
  assert.strictEqual(k.contacts[0].stage, 'לקוח');
  assert.strictEqual(k.contacts[0].followUp, '');
  assert.strictEqual(k.contacts[0].orders, '2');
});

test('הזמנה מהסוכן: לקוח, מונה, תאריך חזרה מתאפס, כתובת אחרונה, פעולה עם סכום', () => {
  const m = emptyModel();
  gs.applyEvent_(m, LEAD, NOW);
  gs.applyEvent_(m, Object.assign({}, AGENT_ORDER, { orderId: 'AR-20261101-123456' }), NOW);
  const c = m.contacts[0];
  assert.strictEqual(c.stage, 'לקוח');
  assert.strictEqual(c.orders, '1');
  assert.strictEqual(c.lastOrder, '2026-11-02');
  assert.strictEqual(c.followUp, '');
  assert.strictEqual(c.address, 'המלאכה 8, אור יהודה');
  const a = m.activities[1];
  assert.strictEqual(a.type, 'הזמנה');
  assert.strictEqual(a.orderId, 'AR-20261101-123456');
  assert.strictEqual(a.pdf, 'https://drive.google.com/file/d/x/view');
  assert.ok(a.text.indexOf('345.00 ₪') >= 0, a.text);
  assert.strictEqual(a.by, 'הזמנות');
});

// 8.12.26: הצעה מדף הסוכן שנשלחה בכפתור השליחה עם "הצעת מחיר" כמסמך בריווחית נרשמה
// כהזמנה (עמנואל נעה בע"מ) — הלקוח הפך ל"לקוח" עם הזמנה אחת.
const AGENT_QUOTE = Object.assign({}, ORDER, { type: 'quote', via: 'דף הסוכן', orderId: 'SL-20261102-222222' });

test('הצעת מחיר מדף הסוכן: פעולת הצעה, "נשלחה הצעה", לחזור בעוד 3 ימים — ולא הזמנה', () => {
  const m = emptyModel();
  const r = gs.applyEvent_(m, AGENT_QUOTE, NOW);
  const c = m.contacts[0];
  assert.strictEqual(r.activity.type, 'הצעת מחיר');
  assert.strictEqual(r.activity.orderId, 'SL-20261102-222222');
  assert.ok(r.activity.text.indexOf('מדף הסוכן') >= 0, r.activity.text);
  assert.strictEqual(c.stage, 'נשלחה הצעה');
  assert.strictEqual(c.followUp, '2026-11-05');
  assert.strictEqual(c.orders, '0');
  assert.strictEqual(c.lastOrder, '');
  assert.strictEqual(c.source, 'דף הסוכן');
  // שוב אותו מספר — בלי כפילות
  assert.strictEqual(gs.applyEvent_(m, AGENT_QUOTE, NOW).skipped, true);
  assert.strictEqual(m.activities.length, 1);
});

test('הצעת מחיר מדף הסוכן ללקוח קיים: נשאר "לקוח", המונה לא זז', () => {
  const m = emptyModel();
  gs.applyEvent_(m, AGENT_ORDER, NOW);
  gs.applyEvent_(m, AGENT_QUOTE, NOW);
  const c = m.contacts[0];
  assert.strictEqual(c.stage, 'לקוח');
  assert.strictEqual(c.orders, '1');
  assert.strictEqual(c.followUp, '2026-11-05');
});

test('מספר הזמנה שכבר רשום — בלי כפילות', () => {
  const m = emptyModel();
  gs.applyEvent_(m, ORDER, NOW);
  const r = gs.applyEvent_(m, ORDER, NOW);
  assert.strictEqual(r.skipped, true);
  assert.strictEqual(r.contact.id, m.contacts[0].id);
  assert.strictEqual(m.activities.length, 1);
  assert.strictEqual(m.contacts[0].orders, '1');
});

test('בלי טלפון — לפי שם העסק; טלפון שמגיע אחר כך משלים ולא משכפל', () => {
  const m = emptyModel();
  gs.applyEvent_(m, Object.assign({}, ORDER, { orderId: 'SL-1', via: 'דף הסוכן', phone: '' }), NOW);
  assert.strictEqual(m.contacts[0].phone, '');
  assert.strictEqual(m.contacts[0].source, 'דף הסוכן');
  gs.applyEvent_(m, Object.assign({}, ORDER,
    { orderId: 'SL-2', via: 'דף הסוכן', business: 'מסעדת  הגפן' }), NOW);
  assert.strictEqual(m.contacts.length, 1);
  assert.strictEqual(m.contacts[0].phone, '0501234567');
  assert.strictEqual(m.contacts[0].orders, '2');
});

test('טלפון אחר עם אותו שם עסק — איש קשר נפרד', () => {
  const m = emptyModel();
  gs.applyEvent_(m, ORDER, NOW);
  gs.applyEvent_(m, Object.assign({}, ORDER, { orderId: 'AR-2', phone: '0529999999' }), NOW);
  assert.strictEqual(m.contacts.length, 2);
});

// 15.11.26: הזמנה ל"זארה" מדף הסוכן נשלחה עם הנייד של רועי, ונרשמה תחת "קר פרי"
// שרשום עם אותו מספר. המספרים של העסק עצמו לא מזהים לקוח.
test('הטלפון של רועי לא מזהה לקוח — לא מחבר ולא נשמר בכרטיס', () => {
  const m = emptyModel();
  gs.applyEvent_(m, Object.assign({}, ORDER,
    { orderId: 'SL-1', via: 'דף הסוכן', business: 'קר פרי', phone: '0526000158' }), NOW);
  const r = gs.applyEvent_(m, Object.assign({}, ORDER,
    { orderId: 'SL-2', via: 'דף הסוכן', business: 'זארה', phone: '052-600-0158' }), NOW);
  assert.strictEqual(m.contacts.length, 2);
  assert.strictEqual(r.contact.business, 'זארה');
  assert.strictEqual(r.contact.phone, '');
  ['036346236', '0506444290', '+972526000158'].forEach(p => {
    const x = gs.applyEvent_(m, Object.assign({}, ORDER,
      { orderId: 'SL-' + p, via: 'דף הסוכן', business: 'לקוח ' + p, phone: p }), NOW);
    assert.strictEqual(x.contact.phone, '', p);
    assert.strictEqual(x.contact.business, 'לקוח ' + p);
  });
});

test('כרטיס שכבר רשום עם הטלפון של רועי — לא מושך אליו הזמנות של אחרים', () => {
  const m = emptyModel();
  m.contacts.push({ id: 'C-kar', name: '', business: 'קר פרי', phone: '0526000158', phones: '',
    stage: 'לקוח', orders: '2', lastOrder: '2026-10-06' });
  const r = gs.applyEvent_(m, Object.assign({}, ORDER,
    { orderId: 'SL-3', via: 'דף הסוכן', business: 'זארה', phone: '0526000158' }), NOW);
  assert.notStrictEqual(r.contact.id, 'C-kar');
  assert.strictEqual(m.contacts[0].orders, '2');
  // אבל לפי השם הוא עדיין נמצא
  const k = gs.applyEvent_(m, Object.assign({}, ORDER,
    { orderId: 'SL-4', via: 'דף הסוכן', business: 'קר פרי', phone: '0526000158' }), NOW);
  assert.strictEqual(k.contact.id, 'C-kar');
});

test('crmId מדף הסוכן גובר על טלפון ושם; מזהה שלא קיים — זיהוי רגיל', () => {
  const m = emptyModel();
  gs.applyEvent_(m, ORDER, NOW);
  const other = gs.applyEvent_(m, Object.assign({}, ORDER,
    { orderId: 'AR-9', business: 'זארה', phone: '0547777777' }), NOW).contact;
  const r = gs.applyEvent_(m, Object.assign({}, ORDER,
    { orderId: 'SL-5', via: 'דף הסוכן', crmId: other.id }), NOW);
  assert.strictEqual(r.contact.id, other.id);
  assert.strictEqual(m.contacts.length, 2);
  // הטלפון מההזמנה לא דורס את הטלפון בכרטיס
  assert.strictEqual(other.phone, '0547777777');
  const g = gs.applyEvent_(m, Object.assign({}, ORDER,
    { orderId: 'SL-6', via: 'דף הסוכן', crmId: 'C-deleted' }), NOW);
  assert.strictEqual(g.contact.id, m.contacts[0].id);
});

// ---------- הזמנות וקצב ----------

test('קצב: הזמנות במרחק עד 3 ימים מתמזגות; פחות משלוש — בלי קצב', () => {
  assert.deepStrictEqual(gs.orderEvents_(['2026-10-05', '2026-10-06', '2026-10-08', '2026-10-20']),
    ['2026-10-05', '2026-10-20']);
  assert.strictEqual(gs.rhythmFor_(['2026-09-01', '2026-10-01']), 0);
  assert.strictEqual(gs.daysBetween_('2026-09-30', '2026-11-21'), 52);
});

test('קצב: חציון המרווחים בין ההזמנות', () => {
  assert.strictEqual(gs.rhythmFor_(['2026-07-01', '2026-08-01', '2026-08-29', '2026-10-01']), 31);
  assert.strictEqual(gs.rhythmFor_(['2026-09-01', '2026-09-08', '2026-09-15', '2026-09-29']), 7);
});

test('איחור: דוגמאות האפיון — חודשי, בלי קצב, שבועי, כל חודשיים', () => {
  const cust = { stage: 'לקוח', followUp: '' };
  assert.deepStrictEqual(gs.lateInfo_(cust, ['2026-08-01', '2026-08-31', '2026-09-30'], '2026-11-21'),
    { rhythm: 30, daysSinceOrder: 52, lateBy: 22, isLate: true, dueSoon: false });
  assert.deepStrictEqual(gs.lateInfo_(cust, ['2026-08-01', '2026-09-30'], '2026-11-21'),
    { rhythm: 0, daysSinceOrder: 52, lateBy: 7, isLate: true, dueSoon: false });
  // הזמנה אחת — לא "הפסיק להזמין" (16.12.26)
  assert.strictEqual(gs.lateInfo_(cust, ['2026-09-30'], '2026-11-21').isLate, false);
  // שתי הזמנות בהפרש של עד 3 ימים הן הזמנה אחת
  assert.strictEqual(gs.lateInfo_(cust, ['2026-09-28', '2026-09-30'], '2026-11-21').isLate, false);
  assert.deepStrictEqual(gs.lateInfo_(cust, ['2026-09-01', '2026-09-08', '2026-09-15'], '2026-11-06'),
    { rhythm: 7, daysSinceOrder: 52, lateBy: 45, isLate: true, dueSoon: false });
  const bimonthly = gs.lateInfo_(cust, ['2026-05-03', '2026-07-02', '2026-08-31'], '2026-10-22');
  assert.strictEqual(bimonthly.rhythm, 60);
  assert.strictEqual(bimonthly.daysSinceOrder, 52);
  assert.strictEqual(bimonthly.isLate, false);
  assert.strictEqual(gs.lateInfo_(cust, ['2026-08-01', '2026-09-30'], '2026-11-14').isLate, false); // 45 בדיוק — עוד לא
});

test('איחור: לא בלי הזמנות, לא עם תאריך חזרה עתידי, ולא בשלב אחר', () => {
  assert.deepStrictEqual(gs.lateInfo_({ stage: 'לקוח' }, [], '2026-11-21'),
    { rhythm: 0, daysSinceOrder: null, lateBy: 0, isLate: false, dueSoon: false });
  assert.strictEqual(gs.lateInfo_({ stage: 'לקוח', followUp: '2026-11-25' }, ['2026-09-30'], '2026-11-21').isLate, false);
  assert.strictEqual(gs.lateInfo_({ stage: 'לקוח', followUp: '2026-11-21' }, ['2026-08-01', '2026-09-30'], '2026-11-21').isLate, true);
  assert.strictEqual(gs.lateInfo_({ stage: 'חזרתי' }, ['2026-09-30'], '2026-11-21').isLate, false);
  assert.strictEqual(gs.lateInfo_({ stage: 'לא רלוונטי' }, ['2026-09-30'], '2026-11-21').isLate, false);
});

test('ימי הזמנה לכל איש קשר — ממוינים, בלי כפילויות, רק "הזמנה"', () => {
  const map = gs.orderDaysByContact_([
    { contactId: 'C1', type: 'הזמנה', at: '2026-10-07 13:22' },
    { contactId: 'C1', type: 'הזמנה', at: '2026-10-01 09:00' },
    { contactId: 'C1', type: 'הזמנה', at: '2026-10-07 14:25' },
    { contactId: 'C1', type: 'שיחה', at: '2026-10-09 10:00' },
    { contactId: 'C2', type: 'הזמנה', at: '2026-09-08 04:52' }
  ]);
  assert.deepStrictEqual(map.C1, ['2026-10-01', '2026-10-07']);
  assert.deepStrictEqual(map.C2, ['2026-09-08']);
});

test('הזמנה ידנית באותו יום מתחברת להזמנה מהאתר — נספרת פעם אחת', () => {
  const m = emptyModel();
  gs.applyEvent_(m, LEAD, NOW);
  const c = m.contacts[0];
  m.activities.push({ id: 'A-m', contactId: c.id, at: '2026-11-02 08:00', type: 'הזמנה',
    text: 'בטלפון', orderId: '', pdf: '', quoteLink: '', by: 'עמוד', _row: 3 });
  gs.recomputeOrders_(m, c);
  const r = gs.applyEvent_(m, ORDER, NOW);
  assert.strictEqual(r.attached, true);
  assert.strictEqual(m.activities.length, 2);
  const a = m.activities[1];
  assert.strictEqual(a.id, 'A-m');
  assert.strictEqual(a.orderId, 'AR-20261101-123456');
  assert.strictEqual(a.pdf, 'https://drive.google.com/file/d/x/view');
  assert.ok(/345\.00 ₪[\s\S]*בטלפון/.test(a.text), a.text);
  assert.strictEqual(a._dirty, true);
  assert.strictEqual(c.orders, '1');
  assert.strictEqual(c.lastOrder, '2026-11-02');
});

test('הזמנה מהאתר ביום אחר מהרישום הידני — שתי הזמנות', () => {
  const m = emptyModel();
  gs.applyEvent_(m, LEAD, NOW);
  const c = m.contacts[0];
  m.activities.push({ id: 'A-m', contactId: c.id, at: '2026-11-01 12:00', type: 'הזמנה',
    text: '', orderId: '', pdf: '', quoteLink: '', by: 'עמוד' });
  const r = gs.applyEvent_(m, ORDER, NOW);
  assert.strictEqual(r.attached, undefined);
  assert.strictEqual(c.orders, '2');
  assert.strictEqual(c.lastOrder, '2026-11-02');
});

// ---------- התראות ----------

test('טלגרם על פנייה: ליד ובקשת הצעה, טלפון בינלאומי וקישור לכרטיס', () => {
  const c = { id: 'C1', business: 'מסעדת הגפן', name: 'דנה כהן', phone: '0501234567' };
  const m = gs.inquiryMessage_(LEAD, c);
  assert.strictEqual(m.text,
    'פנייה חדשה מהאתר\nמסעדת הגפן · דנה כהן\n+972501234567\nפנייה חדשה מעמוד צור קשר — צריך הצעה לחד פעמי');
  assert.strictEqual(m.button, 'פתח בכרטיס');
  assert.strictEqual(m.url, 'https://aroam.co.il/crm-f428d7/#c=C1');
  const q = gs.inquiryMessage_({ type: 'quote_request', totalItems: 12 }, c);
  assert.ok(q.text.indexOf('בקשת הצעת מחיר') === 0, q.text);
  assert.ok(/12 פריטים$/.test(q.text), q.text);
});

test('תזכורות: בשעה — נשלחת; לפני — לא; נשלחה, בוצעה או בלי שעה — לא; אחרי שעתיים — פוקעת', () => {
  const now = { date: '2026-11-02', stamp: '2026-11-02 14:03' };
  const t = (o) => Object.assign({ id: 'T', contactId: '', text: 'x', due: '2026-11-02', time: '14:00',
    done: '', reminded: '' }, o);
  const r = gs.dueReminders_([t({ id: 'a' }), t({ id: 'b', time: '14:30' }),
    t({ id: 'c', reminded: '2026-11-02 14:00' }), t({ id: 'd', done: '2026-11-02 13:00' }),
    t({ id: 'e', time: '' }), t({ id: 'f', time: '11:30' })], now);
  assert.deepStrictEqual(r.send.map(x => x.id), ['a']);
  assert.deepStrictEqual(r.expire.map(x => x.id), ['f']);
  const overnight = gs.dueReminders_([t({ id: 'n', due: '2026-11-01', time: '23:30' })],
    { date: '2026-11-02', stamp: '2026-11-02 00:20' });
  assert.deepStrictEqual(overnight.send.map(x => x.id), ['n']);
});

test('תזכורת: שם הלקוח והקישור; "(באיחור)" אחרי חצי שעה', () => {
  const c = { id: 'C1', business: 'גן תות', name: '' };
  const t = { text: 'להביא דוגמאות', due: '2026-11-02', time: '14:00' };
  const m1 = gs.reminderMessage_(t, c, { date: '2026-11-02', stamp: '2026-11-02 14:04' });
  assert.strictEqual(m1.text, 'תזכורת: להביא דוגמאות\nגן תות');
  assert.strictEqual(m1.url, 'https://aroam.co.il/crm-f428d7/#c=C1');
  const m2 = gs.reminderMessage_(t, null, { date: '2026-11-02', stamp: '2026-11-02 14:45' });
  assert.strictEqual(m2.text, 'תזכורת: להביא דוגמאות (באיחור)');
  assert.strictEqual(m2.button, 'פתח את ה-CRM');
  assert.strictEqual(m2.url, 'https://aroam.co.il/crm-f428d7/');
});

test('סיכום הבוקר: ראשון עד שישי, 07:30–12:00, פעם ביום', () => {
  const at = (date, time) => ({ date, stamp: date + ' ' + time });
  assert.strictEqual(gs.digestDue_(at('2026-11-02', '07:31'), null), true);          // שני
  assert.strictEqual(gs.digestDue_(at('2026-11-02', '07:29'), null), false);
  assert.strictEqual(gs.digestDue_(at('2026-11-02', '12:00'), null), false);
  assert.strictEqual(gs.digestDue_(at('2026-11-02', '08:00'), '2026-11-02'), false);
  assert.strictEqual(gs.digestDue_(at('2026-11-07', '08:00'), null), false);         // שבת
  assert.strictEqual(gs.digestDue_(at('2026-11-06', '08:00'), '2026-11-05'), true);  // שישי
});

test('סיכום הבוקר: ריק — null; משימות, למי לחזור ולא הזמינו — עשרה ועוד', () => {
  const now = { date: '2026-11-21', stamp: '2026-11-21 07:30' };
  assert.strictEqual(gs.digestFor_({ contacts: [], activities: [], tasks: [] }, now), null);
  const contacts = [
    { id: 'L', name: '', business: 'ליד <חדש>', phone: '', stage: 'חדש', followUp: '2026-11-21', created: '2026-11-21 06:00' },
    { id: 'B', name: '', business: 'חזרתי באיחור', phone: '', stage: 'חזרתי', followUp: '2026-11-19', created: '2026-10-01 06:00' }
  ];
  const activities = [];
  for (let i = 0; i < 12; i++) {
    contacts.push({ id: 'K' + i, name: '', business: 'לקוח ' + i, phone: '', stage: 'לקוח', followUp: '',
      created: '2026-01-01 06:00' });
    activities.push({ contactId: 'K' + i, type: 'הזמנה', at: '2026-07-01 10:00' },
      { contactId: 'K' + i, type: 'הזמנה', at: '2026-09-' + (10 + i) + ' 10:00' });
  }
  const tasks = [
    { id: 'T1', contactId: 'B', text: 'להתקשר', due: '2026-11-21', time: '14:00', done: '' },
    { id: 'T2', contactId: '', text: 'להזמין מהספק', due: '2026-11-20', time: '', done: '' },
    { id: 'T3', contactId: '', text: 'עתידית', due: '2026-11-25', time: '', done: '' }
  ];
  const d = gs.digestFor_({ contacts, activities, tasks }, now);
  assert.strictEqual(d.subject, 'CRM — 2 משימות · 2 לחזור · 12 לא הזמינו');
  assert.ok(d.text.indexOf('• להזמין מהספק — באיחור יום') >= 0, d.text);
  assert.ok(d.text.indexOf('• להתקשר — חזרתי באיחור · היום 14:00') >= 0, d.text);
  assert.ok(d.text.indexOf('• לקוח 0 — אחרונה לפני 72 ימים') >= 0, d.text);
  assert.ok(d.text.indexOf('ועוד 2') >= 0, d.text);
  assert.strictEqual(d.text.indexOf('עתידית'), -1);
  assert.ok(d.html.indexOf('ליד &lt;חדש&gt;') >= 0, d.html);
  assert.ok(d.html.indexOf('href="https://aroam.co.il/crm-f428d7/#c=B"') >= 0, d.html);
  assert.strictEqual(d.telegram.indexOf('בוקר טוב — 2 משימות · 2 לחזור · 12 לא הזמינו'), 0);
  assert.ok(d.telegram.indexOf('ועוד 7') >= 0, d.telegram);
});

test('הצ\'אט מההודעה האחרונה לבוט — רק פרטי', () => {
  assert.strictEqual(gs.chatFromUpdates_({ result: [{ message: { chat: { id: 7, type: 'group' } } },
    { message: { chat: { id: 99, type: 'private' } } }] }), '99');
  assert.strictEqual(gs.chatFromUpdates_({ result: [] }), '');
  assert.strictEqual(gs.chatFromUpdates_(null), '');
});

// ---------- ייבוא ----------

test('ייבוא: רשת, ועד וצרכן מדולגים', () => {
  const k = (o) => gs.classifyOrderRow_(Object.assign({}, ROW, o));
  assert.strictEqual(k({ orderId: 'RS-1' }).reason, 'chain');
  assert.strictEqual(k({ orderId: 'RA-1' }).reason, 'chain');
  assert.strictEqual(k({ orderId: 'VD-1' }).reason, 'committee');
  assert.strictEqual(k({ shipping: 'משלוח עד הבית' }).reason, 'consumer');
  assert.strictEqual(k({ business: '' }).reason, 'consumer');
});

test('ייבוא: HM, AR עסקי ו-SL נכנסים', () => {
  assert.deepStrictEqual(gs.classifyOrderRow_(Object.assign({}, ROW, { orderId: 'HM-1' })), { kind: 'quote_request' });
  assert.deepStrictEqual(gs.classifyOrderRow_(ROW), { kind: 'order', via: 'אתר' });
  assert.deepStrictEqual(gs.classifyOrderRow_(Object.assign({}, ROW, { orderId: 'SL-1' })), { kind: 'order', via: 'דף הסוכן' });
});

test('ייבוא: שורת בדיקה, בלי מפתח, קידומת לא מוכרת', () => {
  const k = (o) => gs.classifyOrderRow_(Object.assign({}, ROW, o));
  assert.strictEqual(k({ contact: 'בדיקת עומס — למחוק' }).reason, 'test');
  assert.strictEqual(k({ orderId: 'SL-1', phone: '', business: '' }).reason, 'noKey');
  assert.strictEqual(k({ orderId: 'XX-1' }).reason, 'unknown');
});

test('ייבוא: סיכום לפי סיבה ושמות שורות הבדיקה', () => {
  const m = emptyModel();
  const rows = [
    ROW,
    Object.assign({}, ROW, { orderId: 'HM-20261101-1', receivedAt: '2026-11-01 08:00',
      business: 'משרדי אלפא', phone: '0529876543' }),
    Object.assign({}, ROW, { orderId: 'RA-1' }),
    Object.assign({}, ROW, { orderId: 'AR-9', contact: 'בדיקה — למחוק', business: 'רועי בדיקה' }),
    Object.assign({}, ROW, { orderId: 'AR-8', business: '', shipping: 'איסוף עצמי' })
  ];
  const summary = gs.buildImport_(m, rows, NOW).summary;
  assert.strictEqual(summary.rows, 5);
  assert.strictEqual(summary.created, 2);
  assert.strictEqual(summary.activities, 2);
  assert.strictEqual(summary.skipped.chain, 1);
  assert.strictEqual(summary.skipped.test, 1);
  assert.strictEqual(summary.skipped.consumer, 1);
  assert.deepStrictEqual(summary.testRows, ['AR-9 — רועי בדיקה']);
});

test('ייבוא: הזמנה מהאתר — "חדש" בלי תאריך חזרה; בקשה בלבד — חדש בלי תאריך; תאריכים מהגיליון', () => {
  const m = emptyModel();
  gs.buildImport_(m, [ROW, Object.assign({}, ROW, { orderId: 'HM-2', receivedAt: '2026-11-01 08:00',
    business: 'משרדי אלפא', phone: '0529876543' })], NOW);
  const customer = m.contacts.find(c => c.business === 'מסעדת הגפן');
  const lead = m.contacts.find(c => c.business === 'משרדי אלפא');
  assert.strictEqual(customer.stage, 'חדש');
  assert.strictEqual(customer.followUp, '');
  assert.strictEqual(customer.lastOrder, '2026-09-01');
  assert.strictEqual(customer.created, '2026-09-01 09:00');
  assert.strictEqual(customer.source, 'ייבוא');
  assert.strictEqual(lead.stage, 'חדש');
  assert.strictEqual(lead.followUp, '');
});

test('ייבוא: הרצה שנייה לא מוסיפה כלום', () => {
  const m = emptyModel();
  gs.buildImport_(m, [ROW], NOW);
  const summary = gs.buildImport_(m, [ROW], NOW).summary;
  assert.strictEqual(summary.activities, 0);
  assert.strictEqual(summary.skipped.existing, 1);
  assert.strictEqual(m.contacts.length, 1);
});

test('ייבוא: מיפוי לפי שמות העמודות ופירמוט תאריך', () => {
  const head = ['תאריך קבלה', 'מספר הזמנה', 'תאריך אספקה מבוקש', 'שם העסק', 'איש קשר', 'טלפון',
    'כתובת למשלוח', 'הערות', 'פירוט פריטים', 'סה"כ פריטים', 'סה"כ לתשלום', 'סטטוס',
    'שיטת אספקה', 'דמי משלוח', 'אופן תשלום', 'קובץ PDF'];
  const row = [new Date(2026, 8, 1, 9, 5), 'AR-1', '', 'מסעדת הגפן', 'דנה', 501234567,
    '', '', '', 5, '', 'חדשה', '', '', '', 'https://drive/x'];
  const out = gs.orderRowsFromValues_([head, row, ['', '', '']]);
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].receivedAt, '2026-09-01 09:05');
  assert.strictEqual(out[0].phone, '501234567');
  assert.strictEqual(out[0].totalItems, '5');
  assert.strictEqual(out[0].pdf, 'https://drive/x');
});

test('פירוט פריטים: שורה רגילה, מבצע וסכום שורה, יחידה ריקה, סוגריים בשם, שורות שבורות', () => {
  const text = [
    'גליל תעשייתי חד שכבתי 5012 (מק"ט מוצ020) x4 קרטון',
    'כוסות נייר (8B) (מק"ט חדפ006) x2 קרטון | מבצע 2+1 — 1 חינם | 136.00 ש"ח',
    'כפפות ניטריל M (מק"ט RV-1500) x3',
    'שורה בלי מק"ט x3',
    'אפס (מק"ט ניק001) x0 יח׳',
    "'-מוצר עם מקף (מק\"ט ניק002) x1 יח׳"
  ].join('\n');
  assert.deepStrictEqual(gs.itemsFromText_(text), [
    { id: 'מוצ020', name: 'גליל תעשייתי חד שכבתי 5012', qty: 4, unit: 'קרטון', price: 0 },
    { id: 'חדפ006', name: 'כוסות נייר (8B)', qty: 2, unit: 'קרטון', price: 68 },
    { id: 'RV-1500', name: 'כפפות ניטריל M', qty: 3, unit: '', price: 0 },
    { id: 'ניק002', name: '-מוצר עם מקף', qty: 1, unit: 'יח׳', price: 0 }
  ]);
  assert.deepStrictEqual(gs.itemsFromText_(''), []);
  assert.deepStrictEqual(gs.itemsFromText_(null), []);
});

test('ייבוא: הזמנה שכבר רשומה בלי פריטים מקבלת אותם מהגיליון; עם פריטים — לא נדרסת', () => {
  const m = emptyModel();
  gs.buildImport_(m, [ROW], NOW);
  const a = m.activities[0];
  assert.strictEqual(a.items, '');
  const withItems = Object.assign({}, ROW, { items: 'אקונומיקה 4 ליטר (מק"ט ניק001) x6 יח׳ | 30.00 ש"ח' });
  const s1 = gs.buildImport_(m, [withItems], NOW).summary;
  assert.strictEqual(s1.itemsFilled, 1);
  assert.strictEqual(s1.skipped.existing, 1);
  assert.deepStrictEqual(JSON.parse(a.items), [{ id: 'ניק001', name: 'אקונומיקה 4 ליטר', qty: 6, price: 5 }]);
  assert.strictEqual(a._dirty, true);
  const other = Object.assign({}, withItems, { items: 'אחר (מק"ט ניק002) x1 יח׳' });
  assert.strictEqual(gs.buildImport_(m, [other], NOW).summary.itemsFilled, 0);
  assert.strictEqual(JSON.parse(a.items)[0].id, 'ניק001');
});

test('ייבוא: הזמנה חדשה נכנסת עם הפריטים', () => {
  const m = emptyModel();
  gs.buildImport_(m, [Object.assign({}, ROW, { items: 'אקונומיקה 4 ליטר (מק"ט ניק001) x6 יח׳' })], NOW);
  assert.deepStrictEqual(JSON.parse(m.activities[0].items), [{ id: 'ניק001', name: 'אקונומיקה 4 ליטר', qty: 6, price: 0 }]);
});

test('תאריכים: +3 ימים, שבת עוברת לראשון, מעבר חודש', () => {
  assert.strictEqual(gs.addDays_('2026-11-15', 3, true), '2026-11-18');
  assert.strictEqual(gs.addDays_('2026-11-11', 3, true), '2026-11-15');
  assert.strictEqual(gs.addDays_('2026-11-11', 3, false), '2026-11-14');
  assert.strictEqual(gs.addDays_('2026-11-29', 3, true), '2026-12-02');
});

test('הצעה פתוחה: ההצעה האחרונה כשהיא אחרי ההזמנה האחרונה; באותו יום — לא', () => {
  const q = gs.openQuotes_([
    { contactId: 'A', type: 'הזמנה', at: '2026-11-01 10:00' },
    { contactId: 'A', type: 'הצעת מחיר', at: '2026-11-10 10:00' },
    { contactId: 'A', type: 'הצעת מחיר', at: '2026-11-05 10:00' },
    { contactId: 'B', type: 'הצעת מחיר', at: '2026-11-03 10:00' },
    { contactId: 'B', type: 'הזמנה', at: '2026-11-04 10:00' },
    { contactId: 'C', type: 'הצעת מחיר', at: '2026-11-04 09:00' },
    { contactId: 'C', type: 'הזמנה', at: '2026-11-04 12:00' },
    { contactId: 'D', type: 'בקשת הצעת מחיר', at: '2026-11-04 12:00' }
  ]);
  assert.deepStrictEqual(q, { A: '2026-11-10' });
});

test('הגיע הזמן להזמין: מיומיים לפני הקצב ועד האיחור; לא עם תאריך לחזור ולא בלי קצב', () => {
  const c = { stage: 'לקוח', followUp: '' };
  const days = ['2026-08-01', '2026-08-31', '2026-09-30'];
  const at = (today, cc) => gs.lateInfo_(cc || c, days, today);
  assert.strictEqual(at('2026-10-27').dueSoon, false);
  assert.strictEqual(at('2026-10-28').dueSoon, true);
  assert.strictEqual(at('2026-11-14').dueSoon, true);
  const late = at('2026-11-15');
  assert.strictEqual(late.isLate, true);
  assert.strictEqual(late.dueSoon, false);
  assert.strictEqual(at('2026-10-29', { stage: 'לקוח', followUp: '2026-10-20' }).dueSoon, false);
  assert.strictEqual(at('2026-10-29', { stage: 'לקוח', followUp: '2026-11-20' }).dueSoon, false);
  assert.strictEqual(at('2026-10-29', { stage: 'חזרתי', followUp: '' }).dueSoon, false);
  assert.strictEqual(gs.lateInfo_(c, ['2026-09-01', '2026-09-30'], '2026-10-29').dueSoon, false);
});

test('סיכום הבוקר: "הגיע הזמן להזמין" לפני "לא הזמינו", והצעה פתוחה בסעיף "לחזור"', () => {
  const now = { date: '2026-10-29', stamp: '2026-10-29 07:30' };
  const contacts = [
    { id: 'S', name: '', business: 'מאפיית הכיכר', phone: '', stage: 'לקוח', followUp: '', created: '2026-01-01 06:00' },
    { id: 'L', name: '', business: 'מוסך הגליל', phone: '', stage: 'לקוח', followUp: '', created: '2026-01-01 06:00' },
    { id: 'Q', name: '', business: 'משרדי אלפא', phone: '', stage: 'נשלחה הצעה', followUp: '2026-10-29',
      created: '2026-10-01 06:00' }
  ];
  const activities = ['2026-08-01', '2026-08-31', '2026-09-30']
    .map(d => ({ contactId: 'S', type: 'הזמנה', at: d + ' 10:00' }))
    .concat([{ contactId: 'L', type: 'הזמנה', at: '2026-05-01 10:00' },
      { contactId: 'L', type: 'הזמנה', at: '2026-07-01 10:00' },
      { contactId: 'Q', type: 'הצעת מחיר', at: '2026-10-26 11:00' }]);
  const d = gs.digestFor_({ contacts, activities, tasks: [] }, now);
  assert.strictEqual(d.subject, 'CRM — 1 לחזור · 1 הגיע הזמן להזמין · 1 לא הזמינו');
  assert.ok(d.text.indexOf('הגיע הזמן להזמין:\n• מאפיית הכיכר — אחרונה לפני 29 ימים (בדרך כלל כל 30)') >= 0, d.text);
  assert.ok(d.text.indexOf('• משרדי אלפא — הצעת מחיר מ-26.10 · היום') >= 0, d.text);
  assert.ok(d.text.indexOf('הגיע הזמן להזמין:') < d.text.indexOf('לא הזמינו:'), d.text);
  const only = gs.digestFor_({ contacts: [contacts[0]], activities, tasks: [] }, now);
  assert.strictEqual(only.subject, 'CRM — 1 הגיע הזמן להזמין');
});

// ---------- דוח חודשי ----------

const RR = (o) => Object.assign({ orderId: '', receivedAt: '2026-11-05 10:00', business: 'מסעדת הגפן',
  contact: 'דנה', phone: '', notes: '', totalItems: '', totalPrice: '', shipping: '', pdf: '',
  status: 'חדשה', items: '' }, o);
const REPORT_ROWS = [
  RR({ orderId: 'AR-1', totalPrice: '100', items: 'אקונומיקה (מק"ט ניק001) x6 יח׳\nגליל (מק"ט מוצ020) x2 קרטון' }),
  RR({ orderId: 'AR-1', totalPrice: '100' }),
  RR({ orderId: 'SL-2', business: 'משרדי אלפא', totalPrice: '300.5', items: 'אקונומיקה (מק"ט ניק001) x4 יח׳' }),
  RR({ orderId: 'RA-3', business: 'גלילות — טומי', totalPrice: '50', items: 'גליל (מק"ט מוצ020) x1 קרטון' }),
  RR({ orderId: 'RA-4', business: 'אמור', totalPrice: '70' }),
  RR({ orderId: 'HM-5', totalPrice: '999' }),
  RR({ orderId: 'AR-6', business: '', totalPrice: '999' }),
  RR({ orderId: 'AR-12', shipping: 'איסוף עצמי', totalPrice: '999' }),
  RR({ orderId: 'AR-7', business: 'רועי בדיקה', totalPrice: '999' }),
  RR({ orderId: 'AR-8', status: 'בוטלה', totalPrice: '999' }),
  RR({ orderId: 'XX-9', totalPrice: '999' }),
  RR({ orderId: 'AR-10', receivedAt: '2026-10-20 10:00', totalPrice: '40' }),
  RR({ orderId: 'AR-11', receivedAt: '2026-12-01 10:00', totalPrice: '40' })
];
const REPORT_MODEL = { contacts: [{ id: 'C1', name: 'דנה', business: 'מסעדת הגפן ושות׳', phone: '' }],
  activities: [{ contactId: 'C1', orderId: 'AR-1', type: 'הזמנה', at: '2026-11-05 10:00' }] };

test('דוח חודשי: ערוצים, מה לא נספר, החודש הקודם', () => {
  const rep = gs.reportFor_(REPORT_ROWS, REPORT_MODEL, '2026-11');
  assert.strictEqual(rep.month, '2026-11');
  assert.strictEqual(rep.label, 'נובמבר 2026');
  assert.strictEqual(rep.prevLabel, 'אוקטובר 2026');
  assert.deepStrictEqual(rep.totals, { count: 4, amount: 520.5, site: { count: 1, amount: 100 },
    agent: { count: 1, amount: 300.5 }, chain: { count: 2, amount: 120 } });
  assert.deepStrictEqual(rep.prev, { count: 1, amount: 40, site: { count: 1, amount: 40 },
    agent: { count: 0, amount: 0 }, chain: { count: 0, amount: 0 } });
  assert.strictEqual(gs.reportFor_(REPORT_ROWS, REPORT_MODEL, '2026-01').prevLabel, 'דצמבר 2025');
});

test('דוח חודשי: לקוחות מובילים — רשת בשורה אחת, שם מה-CRM; מוצרים לפי מספר הזמנות וכמות', () => {
  const rep = gs.reportFor_(REPORT_ROWS, REPORT_MODEL, '2026-11');
  assert.deepStrictEqual(rep.topCustomers, [
    { name: 'משרדי אלפא', contactId: '', orders: 1, amount: 300.5 },
    { name: 'רשת החנויות', contactId: '', orders: 2, amount: 120 },
    { name: 'מסעדת הגפן ושות׳', contactId: 'C1', orders: 1, amount: 100 }
  ]);
  assert.deepStrictEqual(rep.topProducts, [
    { id: 'ניק001', name: 'אקונומיקה', unit: 'יח׳', orders: 2, qty: 10 },
    { id: 'מוצ020', name: 'גליל', unit: 'קרטון', orders: 2, qty: 3 }
  ]);
  assert.strictEqual(rep.customers, 3);
  const empty = gs.reportFor_(REPORT_ROWS, REPORT_MODEL, '2026-06');
  assert.strictEqual(empty.totals.count, 0);
  assert.deepStrictEqual(empty.topCustomers, []);
});

test('דוח חודשי: הצעה מדף הסוכן שבגיליון ההזמנות לא נספרת', () => {
  const rows = REPORT_ROWS.concat([RR({ orderId: 'SL-30', business: 'משרדי אלפא', totalPrice: '500',
    items: 'אקונומיקה (מק"ט ניק001) x9 יח׳' })]);
  const model = { contacts: REPORT_MODEL.contacts, activities: REPORT_MODEL.activities.concat([
    { contactId: 'C1', orderId: 'SL-30', type: 'הצעת מחיר', at: '2026-11-05 10:00' }]) };
  const rep = gs.reportFor_(rows, model, '2026-11');
  assert.strictEqual(rep.totals.count, 4);
  assert.strictEqual(rep.totals.agent.amount, 300.5);
  assert.strictEqual(rep.topProducts[0].qty, 10);
});

test('דוח חודשי: נשלח בשבוע הראשון, לא בשבת, 07:30–12:00, פעם בחודש', () => {
  const at = (date, time) => ({ date, stamp: date + ' ' + time });
  assert.strictEqual(gs.reportDue_(at('2026-12-01', '08:00'), null), true);
  assert.strictEqual(gs.reportDue_(at('2026-12-01', '08:00'), '2026-11'), false);
  assert.strictEqual(gs.reportDue_(at('2026-12-01', '08:00'), '2026-10'), true);
  assert.strictEqual(gs.reportDue_(at('2026-12-05', '08:00'), null), false);
  assert.strictEqual(gs.reportDue_(at('2026-12-07', '08:00'), null), true);
  assert.strictEqual(gs.reportDue_(at('2026-12-08', '08:00'), null), false);
  assert.strictEqual(gs.reportDue_(at('2026-12-01', '07:29'), null), false);
  assert.strictEqual(gs.reportDue_(at('2026-12-01', '12:00'), null), false);
  assert.strictEqual(gs.reportDue_(at('2027-01-03', '08:00'), '2026-11'), true);
});

test('דוח חודשי: מייל וטלגרם — סיכום, השוואה, ערוצים, מובילים, הערה, קישור', () => {
  const m = gs.reportMessage_(gs.reportFor_(REPORT_ROWS, REPORT_MODEL, '2026-11'));
  assert.strictEqual(m.subject, 'דוח חודשי — נובמבר 2026');
  assert.strictEqual(m.url, 'https://aroam.co.il/crm-f428d7/#report=2026-11');
  [ '4 הזמנות · 521 ₪', 'לעומת אוקטובר 2026: +3 הזמנות, +481 ₪',
    'אתר 1 (100 ₪) · סוכן 1 (301 ₪) · רשת 2 (120 ₪)',
    '1. משרדי אלפא — הזמנה אחת · 301 ₪', '2. רשת החנויות — 2 הזמנות · 120 ₪',
    '1. אקונומיקה — 2 הזמנות · 10 יח׳', 'לא מהחשבוניות'
  ].forEach(t => assert.ok(m.text.indexOf(t) >= 0, t + '\n' + m.text));
  assert.ok(m.html.indexOf('מסעדת הגפן ושות׳') >= 0);
  assert.ok(m.html.indexOf('dir="rtl"') >= 0);
  assert.strictEqual(m.telegram.indexOf('דוח נובמבר 2026: 4 הזמנות · 521 ₪'), 0);
  assert.ok(m.telegram.indexOf('3. מסעדת הגפן ושות׳ — 100 ₪') > 0, m.telegram);
  const empty = gs.reportMessage_(gs.reportFor_([], REPORT_MODEL, '2026-06'));
  assert.ok(empty.text.indexOf('לא נרשמו הזמנות') >= 0, empty.text);
  assert.strictEqual(empty.text.indexOf('הלקוחות המובילים'), -1);
  const down = gs.reportMessage_(gs.reportFor_(REPORT_ROWS, REPORT_MODEL, '2026-12'));
  assert.ok(down.text.indexOf('לעומת נובמבר 2026: -3 הזמנות, -481 ₪') >= 0, down.text);
});

// ---------- API: גיליון מדומה ----------

// גיליון בזיכרון — מספיק מה-API של SpreadsheetApp כדי להריץ את הסקריפט.
// untyped נדלק כשכותבים בלי פורמט טקסט ('@') — אצל גוגל זה היה מוחק את ה-0 בטלפון.
// כמו אצל גוגל: לשונית חדשה היא 1,000 שורות, ו-getRange מעבר להן זורק — getRange
// לא מרחיב את הגיליון (נמצא 10.11.26: רשימה של 1,838 פריטים מריווחית).
function fakeSheet() {
  const rows = [];
  let maxRows = 1000;
  const sh = {
    rows,
    untyped: false,
    getMaxRows() { return maxRows; },
    insertRowsAfter(after, n) {
      if (after < rows.length) rows.splice(after, 0, ...Array.from({ length: n }, () => []));
      maxRows += n;
    },
    getLastRow() {
      for (let i = rows.length; i > 0; i--) {
        if ((rows[i - 1] || []).some(v => v !== '' && v != null)) return i;
      }
      return 0;
    },
    getLastColumn() { return rows.reduce((m, r) => Math.max(m, (r || []).length), 0); },
    getRange(r, c, nr, nc) {
      nr = nr || 1; nc = nc || 1;
      if (r < 1 || c < 1 || r + nr - 1 > maxRows || c + nc - 1 > 26) {
        throw new Error('The coordinates of the range are outside the dimensions of the sheet.');
      }
      let fmt = null;
      const range = {
        setNumberFormat(f) { fmt = f; return range; },
        setValues(vals) {
          if (fmt !== '@') sh.untyped = true;
          vals.forEach((v, i) => {
            rows[r - 1 + i] = rows[r - 1 + i] || [];
            v.forEach((x, j) => { rows[r - 1 + i][c - 1 + j] = x; });
          });
          return range;
        },
        getValues() {
          return Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => {
            const v = (rows[r - 1 + i] || [])[c - 1 + j];
            return v == null ? '' : v;
          }));
        },
        getDataValidation() { return sh.validation || null; },
        setDataValidation(rule) { sh.validation = rule; return range; }
      };
      return range;
    },
    deleteRow(r) { rows.splice(r - 1, 1); maxRows--; },
    setFrozenRows() {},
    setRightToLeft() {}
  };
  return sh;
}

function fakeBook() {
  const sheets = {};
  return {
    sheets,
    getSheetByName(n) { return sheets[n] || null; },
    insertSheet(n) { sheets[n] = fakeSheet(); return sheets[n]; }
  };
}

const P = 'test-password-1234';
const S = 'test-secret-abcdefgh';

function loadApp(opts) {
  opts = opts || {};
  const src = fs.readFileSync(path.join(__dirname, '..', 'google-apps-script-crm.gs'), 'utf8');
  const crm = opts.crm || fakeBook();
  const orders = opts.orders || fakeBook();
  const props = Object.assign({}, opts.props || {});
  const sent = { telegram: [], mails: [], triggers: [], deleted: [] };
  const net = { telegramDown: !!opts.telegramDown, webhook: opts.webhook || '' };
  const clock = { now: opts.now || { date: '2026-11-02', stamp: '2026-11-02 10:42' } };
  const env = {
    SpreadsheetApp: {
      openById(id) { return id === 'ORDERS-ID' ? orders : crm; },
      // כלל רשימה נפתחת — רק מה שהקוד משתמש בו
      newDataValidation() {
        const rule = { values: null };
        const b = {
          requireValueInList(values) { rule.values = values.slice(); return b; },
          setAllowInvalid() { return b; },
          build() { return { getCriteriaValues: () => [rule.values] }; }
        };
        return b;
      }
    },
    LockService: { getScriptLock() { return { tryLock() { return true; }, releaseLock() {} }; } },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput(s) { return { content: s, setMimeType() { return this; } }; }
    },
    Logger: { log() {} },
    Utilities: {
      formatDate(d) {
        const p = n => (n < 10 ? '0' : '') + n;
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
          ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
      }
    },
    PropertiesService: {
      getScriptProperties() {
        return {
          getProperty(k) { return props[k] == null ? null : props[k]; },
          setProperty(k, v) { props[k] = String(v); }
        };
      }
    },
    UrlFetchApp: {
      fetch(url, o) {
        const method = url.split('/').pop();
        let body = { ok: true };
        if (method === 'sendMessage') {
          sent.telegram.push(JSON.parse(o.payload));
          body = { ok: !net.telegramDown };
        } else if (method === 'getWebhookInfo') {
          body = { ok: true, result: { url: net.webhook } };
        } else if (method === 'deleteWebhook') {
          sent.deleted.push('webhook');
          net.webhook = '';
        } else if (method === 'getUpdates') {
          body = { ok: true, result: opts.updates || [] };
        }
        return { getContentText() { return JSON.stringify(body); } };
      }
    },
    MailApp: { sendEmail(m) { sent.mails.push(m); }, getRemainingDailyQuota() { return 100; } },
    ScriptApp: {
      getProjectTriggers() { return sent.triggers.map(n => ({ getHandlerFunction() { return n; } })); },
      deleteTrigger(t) { sent.triggers.splice(sent.triggers.indexOf(t.getHandlerFunction()), 1); },
      newTrigger(name) {
        const chain = {
          timeBased() { return chain; },
          everyMinutes() { return chain; },
          create() { sent.triggers.push(name); }
        };
        return chain;
      }
    }
  };
  const password = opts.password === undefined ? P : opts.password;
  const secret = opts.secret === undefined ? S : opts.secret;
  if (opts.analytics) env.AnalyticsData = opts.analytics;
  const names = Object.keys(env);
  const gsApp = new Function(...names, '__clock',
    src + '\n' +
    "SPREADSHEET_ID = 'CRM-ID'; ORDERS_SPREADSHEET_ID = 'ORDERS-ID';\n" +
    'CRM_PASSWORD = ' + JSON.stringify(password) + '; CRM_SECRET = ' + JSON.stringify(secret) + ';\n' +
    'now_ = function () { return __clock.now; };\n' +
    'return { doPost: doPost, doGet: doGet, tick: tick, setupNotifications: setupNotifications };'
  )(...names.map(n => env[n]), clock);
  gsApp.crm = crm;
  gsApp.props = props;
  gsApp.sent = sent;
  gsApp.setNow = (now) => { clock.now = now; };
  gsApp.setTelegramDown = (v) => { net.telegramDown = v; };
  gsApp.call = (body) => JSON.parse(gsApp.doPost({ postData: { contents: JSON.stringify(body) } }).content);
  return gsApp;
}

const ORDERS_HEAD = ['תאריך קבלה', 'מספר הזמנה', 'תאריך אספקה מבוקש', 'שם העסק', 'איש קשר', 'טלפון',
  'כתובת למשלוח', 'הערות', 'פירוט פריטים', 'סה"כ פריטים', 'סה"כ לתשלום', 'סטטוס',
  'שיטת אספקה', 'דמי משלוח', 'אופן תשלום', 'קובץ PDF'];
function ordersBookWith(rows) {
  const b = fakeBook();
  const sh = b.insertSheet('הזמנות');
  sh.rows.push(ORDERS_HEAD.slice());
  rows.forEach(r => sh.rows.push(r));
  return b;
}
const ORDER_ROWS = [
  [new Date(2026, 8, 1, 9, 0), 'AR-20260901-111111', '', 'מסעדת הגפן', 'דנה', 501234567,
    'המלאכה 8', '', '...', 5, '120.00', 'חדשה', '', '', '', 'https://drive/a'],
  [new Date(2026, 8, 2, 9, 0), 'RA-20260902-222222', '', 'גלילות — טומי', 'רונית', '0521111111',
    '', '', '...', 3, '', 'חדשה', '', '', '', ''],
  [new Date(2026, 8, 3, 9, 0), 'AR-20260903-333333', '', 'רועי בדיקה', 'בדיקה', '098',
    '', '', '...', 1, '', 'חדשה', '', '', '', '']
];

// ---------- API ----------

test('API: סיסמה שהיא עדיין מציין המקום חוסמת — גם כשהיא נשלחת', () => {
  const app = loadApp({ password: 'PUT_CRM_PASSWORD_HERE' });
  assert.strictEqual(app.call({ action: 'list', password: 'PUT_CRM_PASSWORD_HERE' }).error, 'unauthorized');
});

test('API: סיסמה קצרה מ-12 תווים חוסמת', () => {
  const app = loadApp({ password: 'short-pass' });
  assert.strictEqual(app.call({ action: 'list', password: 'short-pass' }).error, 'unauthorized');
});

test('API: סיסמה שגויה וסוד שגוי נדחים', () => {
  const app = loadApp();
  assert.strictEqual(app.call({ action: 'list', password: 'wrong' }).error, 'unauthorized');
  assert.strictEqual(app.call({ action: 'event', secret: P, event: LEAD }).error, 'unauthorized');
  assert.strictEqual(app.call({ action: 'list', secret: S }).error, 'unauthorized');
});

test('API: גוף לא תקין נדחה', () => {
  const app = loadApp();
  assert.strictEqual(JSON.parse(app.doPost({ postData: { contents: 'not json' } }).content).error, 'bad request');
  assert.strictEqual(JSON.parse(app.doPost({}).content).error, 'bad request');
});

test('API: event יוצר איש קשר; list מחזיר אותו בלי _row; כתיבה בפורמט טקסט', () => {
  const app = loadApp();
  const r = app.call({ action: 'event', secret: S, event: LEAD });
  assert.strictEqual(r.ok, true);
  assert.ok(/^C/.test(r.id), r.id);
  const list = app.call({ action: 'list', password: P });
  assert.strictEqual(list.today, '2026-11-02');
  assert.strictEqual(list.contacts.length, 1);
  assert.strictEqual(list.contacts[0].id, r.id);
  assert.strictEqual(list.contacts[0].phone, '0501234567');
  assert.strictEqual('_row' in list.contacts[0], false);
  assert.strictEqual(list.activities[0].contactId, r.id);
  assert.strictEqual(app.crm.sheets['אנשי קשר'].rows[0][0], 'מזהה');
  assert.strictEqual(app.crm.sheets['אנשי קשר'].untyped, false);
  assert.strictEqual(app.crm.sheets['פעולות'].untyped, false);
});

test('API: אירוע עם מספר הזמנה שכבר רשום — אותו איש קשר, בלי כפילות', () => {
  const app = loadApp();
  const a = app.call({ action: 'event', secret: S, event: ORDER });
  const b = app.call({ action: 'event', secret: S, event: ORDER });
  assert.strictEqual(b.ok, true);
  assert.strictEqual(b.id, a.id);
  assert.strictEqual(b.duplicate, true);
  assert.strictEqual(app.call({ action: 'list', password: P }).activities.length, 1);
});

test('API: add — טלפון קיים מחזיר duplicate עם המזהה; חדש נשמר עם המקור', () => {
  const app = loadApp();
  const first = app.call({ action: 'event', secret: S, event: LEAD });
  const dup = app.call({ action: 'add', password: P, contact: { phone: '050 1234567', name: 'משה' } });
  assert.strictEqual(dup.error, 'duplicate');
  assert.strictEqual(dup.id, first.id);
  const ok = app.call({ action: 'add', password: P, contact: { phone: '054-7781203', name: 'משה',
    business: 'מוסך הגליל', source: 'מודעה בפייסבוק', followUp: '2026-11-02', note: 'מחפש ספק' } });
  assert.strictEqual(ok.ok, true);
  assert.strictEqual(ok.contact.source, 'מודעה בפייסבוק');
  assert.strictEqual(ok.contact.stage, 'חדש');
  assert.strictEqual(ok.contact.phone, '0547781203');
  assert.strictEqual(ok.activity.type, 'נוצר ידנית');
  assert.strictEqual(ok.activity.text, 'מחפש ספק');
});

test('API: add — טלפון לא תקין, בלי שם, מקור לא מוכר', () => {
  const app = loadApp();
  assert.strictEqual(app.call({ action: 'add', password: P, contact: { phone: '123', name: 'א' } }).error, 'bad phone');
  assert.strictEqual(app.call({ action: 'add', password: P, contact: { phone: '0547781203' } }).error, 'name required');
  assert.strictEqual(app.call({ action: 'add', password: P,
    contact: { phone: '0547781203', name: 'א', source: 'משהו' } }).contact.source, 'אחר');
});

test('API: log — פעולה, שלב ותאריך בבקשה אחת', () => {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: LEAD }).id;
  const r = app.call({ action: 'log', password: P, id,
    fields: { stage: 'חזרתי', followUp: '2026-11-03' }, activity: { type: 'שיחה', text: 'לא ענה' } });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.contact.stage, 'חזרתי');
  assert.strictEqual(r.contact.followUp, '2026-11-03');
  assert.strictEqual(r.contact.lastActivity, '2026-11-02 10:42');
  assert.strictEqual(r.activity.type, 'שיחה');
  assert.strictEqual(r.activity.text, 'לא ענה');
  assert.strictEqual(app.call({ action: 'list', password: P }).activities.length, 2);
});

test('API: שלב, תאריך וסוג פעולה לא חוקיים נדחים בלי לשנות', () => {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: LEAD }).id;
  assert.strictEqual(app.call({ action: 'update', password: P, id, fields: { stage: 'משהו' } }).error, 'bad stage');
  assert.strictEqual(app.call({ action: 'update', password: P, id, fields: { followUp: '2.11.26' } }).error, 'bad date');
  assert.strictEqual(app.call({ action: 'log', password: P, id, fields: { stage: 'לקוח' },
    activity: { type: 'משהו', text: 'x' } }).error, 'bad activity');
  const c = app.call({ action: 'list', password: P }).contacts[0];
  assert.strictEqual(c.stage, 'חדש');
  assert.strictEqual(c.followUp, '2026-11-02');
});

test('API: update — טלפון של איש קשר אחר נחסם; טלפון ועסק מתעדכנים', () => {
  const app = loadApp();
  const a = app.call({ action: 'event', secret: S, event: LEAD }).id;
  const b = app.call({ action: 'add', password: P, contact: { phone: '0547781203', name: 'משה' } }).contact.id;
  const r = app.call({ action: 'update', password: P, id: b, fields: { phone: '050-1234567' } });
  assert.strictEqual(r.error, 'duplicate');
  assert.strictEqual(r.id, a);
  const ok = app.call({ action: 'update', password: P, id: b, fields: { phone: '052-1111111', business: 'מוסך הגליל' } });
  assert.strictEqual(ok.contact.phone, '0521111111');
  assert.strictEqual(ok.contact.business, 'מוסך הגליל');
  assert.strictEqual(app.call({ action: 'update', password: P, id: 'C-none', fields: {} }).error, 'not found');
});

test('API: delete מוחק את איש הקשר ואת כל הפעולות שלו — רק שלו', () => {
  const app = loadApp();
  const a = app.call({ action: 'event', secret: S, event: LEAD }).id;
  app.call({ action: 'event', secret: S, event: Object.assign({}, ORDER, { phone: '0521111111', business: 'אחר' }) });
  app.call({ action: 'log', password: P, id: a, fields: {}, activity: { type: 'הערה', text: 'x' } });
  const r = app.call({ action: 'delete', password: P, id: a });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.deleted, 2);
  const list = app.call({ action: 'list', password: P });
  assert.strictEqual(list.contacts.length, 1);
  assert.strictEqual(list.activities.length, 1);
  assert.strictEqual(list.activities[0].contactId, list.contacts[0].id);
});

test('API: import — ברירת המחדל היא הרצה יבשה שלא כותבת', () => {
  const app = loadApp({ orders: ordersBookWith(ORDER_ROWS) });
  const r = app.call({ action: 'import', password: P });
  assert.strictEqual(r.dryRun, true);
  assert.strictEqual(r.summary.created, 1);
  assert.strictEqual(r.summary.skipped.chain, 1);
  assert.strictEqual(r.summary.skipped.test, 1);
  assert.deepStrictEqual(r.summary.testRows, ['AR-20260903-333333 — רועי בדיקה']);
  assert.strictEqual(app.call({ action: 'list', password: P }).contacts.length, 0);
});

test('API: import אמיתי כותב, ושני ייבואים לא משכפלים', () => {
  const app = loadApp({ orders: ordersBookWith(ORDER_ROWS) });
  assert.strictEqual(app.call({ action: 'import', password: P, dryRun: false }).dryRun, false);
  let list = app.call({ action: 'list', password: P });
  assert.strictEqual(list.contacts.length, 1);
  assert.strictEqual(list.contacts[0].phone, '0501234567');
  assert.strictEqual(list.contacts[0].stage, 'חדש');
  assert.strictEqual(list.contacts[0].lastOrder, '2026-09-01');
  assert.strictEqual(list.activities[0].pdf, 'https://drive/a');
  app.call({ action: 'import', password: P, dryRun: false });
  list = app.call({ action: 'list', password: P });
  assert.strictEqual(list.contacts.length, 1);
  assert.strictEqual(list.activities.length, 1);
  assert.strictEqual(app.crm.sheets['פעולות'].untyped, false);
});

test('API: order — הזמנה ידנית: לקוח, מונה, היום עם השעה ותאריך אחר ב-12:00', () => {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: LEAD }).id;
  const r = app.call({ action: 'order', password: P, id, order: { note: 'בטלפון' } });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.contact.stage, 'לקוח');
  assert.strictEqual(r.contact.followUp, '');
  assert.strictEqual(r.contact.orders, '1');
  assert.strictEqual(r.contact.daysSinceOrder, 0);
  assert.strictEqual(r.activity.type, 'הזמנה');
  assert.strictEqual(r.activity.by, 'עמוד');
  assert.strictEqual(r.activity.at, '2026-11-02 10:42');
  assert.strictEqual(r.activity.text, 'בטלפון');
  const old = app.call({ action: 'order', password: P, id, order: { date: '2026-10-20' } });
  assert.strictEqual(old.activity.at, '2026-10-20 12:00');
  assert.strictEqual(old.contact.orders, '2');
  assert.strictEqual(old.contact.lastOrder, '2026-11-02');
  assert.strictEqual(app.call({ action: 'order', password: P, id, order: { date: '2026-11-03' } }).error, 'bad date');
  assert.strictEqual(app.call({ action: 'order', password: P, id, order: { date: '3.11' } }).error, 'bad date');
  assert.strictEqual(app.call({ action: 'order', password: P, id: 'C-none', order: {} }).error, 'not found');
});

test('API: order_cancel — רק הזמנה ידנית בלי מספר; המונה חוזר והשלב נשאר', () => {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: LEAD }).id;
  const manual = app.call({ action: 'order', password: P, id, order: { date: '2026-10-20' } }).activity;
  app.call({ action: 'event', secret: S, event: ORDER });
  let list = app.call({ action: 'list', password: P });
  assert.strictEqual(list.contacts[0].orders, '2');
  const site = list.activities.find(a => a.orderId === 'AR-20261101-123456');
  assert.strictEqual(app.call({ action: 'order_cancel', password: P, activityId: site.id }).error, 'not cancellable');
  const r = app.call({ action: 'order_cancel', password: P, activityId: manual.id });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.contact.orders, '1');
  assert.strictEqual(r.contact.stage, 'לקוח');
  list = app.call({ action: 'list', password: P });
  assert.strictEqual(list.activities.some(a => a.id === manual.id), false);
  assert.strictEqual(app.call({ action: 'order_cancel', password: P, activityId: 'A-none' }).error, 'not found');
});

test('API: הזמנה מהאתר באותו יום של רישום ידני נכתבת במקום הרישום', () => {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: LEAD }).id;
  app.call({ action: 'order', password: P, id, order: { note: 'בטלפון' } });
  app.call({ action: 'event', secret: S, event: ORDER });
  const list = app.call({ action: 'list', password: P });
  const orders = list.activities.filter(a => a.type === 'הזמנה');
  assert.strictEqual(orders.length, 1);
  assert.strictEqual(orders[0].orderId, 'AR-20261101-123456');
  assert.strictEqual(list.contacts[0].orders, '1');
  assert.strictEqual(app.crm.sheets['פעולות'].untyped, false);
  // אותה הזמנה שוב (ניסיון חוזר) — עדיין כפילות שנחסמת, גם אחרי החיבור
  assert.strictEqual(app.call({ action: 'event', secret: S, event: ORDER }).duplicate, true);
  assert.strictEqual(app.call({ action: 'list', password: P }).contacts[0].orders, '1');
});

test('API: log מסוג הזמנה (התוצאה "הזמין") נספר כהזמנה', () => {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: LEAD }).id;
  const r = app.call({ action: 'log', password: P, id, fields: { stage: 'לקוח', followUp: '' },
    activity: { type: 'הזמנה', text: 'דרך שיחה' } });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.contact.orders, '1');
  assert.strictEqual(r.contact.lastOrder, '2026-11-02');
  assert.strictEqual(r.activity.type, 'הזמנה');
});

test('API: list מחזיר קצב ואיחור לכל איש קשר', () => {
  const app = loadApp({ orders: ordersBookWith(ORDER_ROWS) });
  app.call({ action: 'import', password: P, dryRun: false });
  const c = app.call({ action: 'list', password: P }).contacts[0];
  assert.strictEqual(c.rhythm, 0);
  assert.strictEqual(c.daysSinceOrder, 62);
  // הזמנה אחת מהאתר — לא "לקוח" ולא "לא הזמינו"
  assert.strictEqual(c.isLate, false);
});

test('API: משימות — כללית ועל לקוח, ולידציה, list מחזיר רק פתוחות, בפורמט טקסט', () => {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: LEAD }).id;
  const g = app.call({ action: 'task_add', password: P, task: { text: 'להזמין מהספק', due: '2026-11-03' } });
  assert.strictEqual(g.ok, true);
  assert.ok(/^T/.test(g.task.id), g.task.id);
  assert.strictEqual(g.task.contactId, '');
  assert.strictEqual(g.task.created, '2026-11-02 10:42');
  const l = app.call({ action: 'task_add', password: P,
    task: { text: 'להביא דוגמאות', due: '2026-11-02', time: '14:00', contactId: id } });
  assert.strictEqual(l.task.contactId, id);
  assert.strictEqual(l.task.reminded, '');
  assert.strictEqual(app.call({ action: 'task_add', password: P, task: { text: '', due: '2026-11-02' } }).error, 'text required');
  assert.strictEqual(app.call({ action: 'task_add', password: P, task: { text: 'x', due: '2.11' } }).error, 'bad date');
  assert.strictEqual(app.call({ action: 'task_add', password: P,
    task: { text: 'x', due: '2026-11-02', time: '25:00' } }).error, 'bad time');
  assert.strictEqual(app.call({ action: 'task_add', password: P,
    task: { text: 'x', due: '2026-11-02', contactId: 'C-none' } }).error, 'not found');
  const list = app.call({ action: 'list', password: P });
  assert.strictEqual(list.tasks.length, 2);
  assert.strictEqual('_row' in list.tasks[0], false);
  assert.strictEqual(app.crm.sheets['משימות'].rows[0][2], 'משימה');
  assert.strictEqual(app.crm.sheets['משימות'].untyped, false);
});

test('API: משימה עם שעה שכבר עברה — מסומנת כנשלחה; שינוי שעה מאפס', () => {
  const app = loadApp();
  const t = app.call({ action: 'task_add', password: P, task: { text: 'x', due: '2026-11-02', time: '09:00' } }).task;
  assert.strictEqual(t.reminded, '2026-11-02 10:42');
  const u = app.call({ action: 'task_update', password: P, id: t.id, fields: { time: '15:00' } });
  assert.strictEqual(u.task.reminded, '');
  const same = app.call({ action: 'task_update', password: P, id: t.id, fields: { text: 'y' } });
  assert.strictEqual(same.task.reminded, '');
  assert.strictEqual(same.task.text, 'y');
  assert.strictEqual(app.call({ action: 'task_update', password: P, id: 'T-none', fields: {} }).error, 'not found');
});

test('API: סימון משימה על לקוח נרשם בהיסטוריה, ו"בטל" מוחק את הרישום', () => {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: LEAD }).id;
  const t = app.call({ action: 'task_add', password: P,
    task: { text: 'להביא דוגמאות', due: '2026-11-02', contactId: id } }).task;
  const done = app.call({ action: 'task_update', password: P, id: t.id, fields: { done: true } });
  assert.strictEqual(done.task.done, '2026-11-02 10:42');
  assert.strictEqual(done.activity.type, 'משימה');
  assert.strictEqual(done.activity.text, 'בוצעה: להביא דוגמאות');
  assert.strictEqual(done.contact.id, id);
  let list = app.call({ action: 'list', password: P });
  assert.strictEqual(list.tasks.length, 0);
  assert.strictEqual(list.activities.length, 2);
  const undo = app.call({ action: 'task_update', password: P, id: t.id, fields: { done: false } });
  assert.strictEqual(undo.task.done, '');
  assert.strictEqual(undo.removedActivityId, done.activity.id);
  list = app.call({ action: 'list', password: P });
  assert.strictEqual(list.tasks.length, 1);
  assert.strictEqual(list.activities.length, 1);
});

test('API: משימה כללית נסגרת בלי רישום; מחיקה; מחיקת איש קשר מוחקת את המשימות שלו', () => {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: LEAD }).id;
  const g = app.call({ action: 'task_add', password: P, task: { text: 'כללית', due: '2026-11-02' } }).task;
  assert.strictEqual(app.call({ action: 'task_update', password: P, id: g.id, fields: { done: true } }).activity, undefined);
  const g2 = app.call({ action: 'task_add', password: P, task: { text: 'למחוק', due: '2026-11-05' } }).task;
  assert.strictEqual(app.call({ action: 'task_delete', password: P, id: g2.id }).ok, true);
  assert.strictEqual(app.call({ action: 'task_delete', password: P, id: g2.id }).error, 'not found');
  app.call({ action: 'task_add', password: P, task: { text: 'של הלקוח', due: '2026-11-02', contactId: id } });
  app.call({ action: 'delete', password: P, id });
  assert.strictEqual(app.call({ action: 'list', password: P }).tasks.length, 0);
});

test('API: ליד ובקשת הצעה שולחים טלגרם; הזמנה לא; כשל בטלגרם לא מפיל', () => {
  const app = loadApp({ props: { TELEGRAM_TOKEN: 'tok', TELEGRAM_CHAT_ID: '42' } });
  const r = app.call({ action: 'event', secret: S, event: LEAD });
  assert.strictEqual('notify' in r, false);
  assert.strictEqual(app.sent.telegram.length, 1);
  assert.strictEqual(app.sent.telegram[0].chat_id, '42');
  assert.strictEqual(app.sent.telegram[0].text.indexOf('פנייה חדשה מהאתר'), 0);
  assert.strictEqual(app.sent.telegram[0].reply_markup.inline_keyboard[0][0].text, 'פתח בכרטיס');
  app.call({ action: 'event', secret: S, event: { type: 'quote_request', orderId: 'HM-20261102-000001',
    business: 'מוסך הגליל', contact: 'משה', phone: '0547781203', totalItems: 4 } });
  assert.strictEqual(app.sent.telegram.length, 2);
  assert.strictEqual(app.sent.telegram[1].text.indexOf('בקשת הצעת מחיר'), 0);
  app.call({ action: 'event', secret: S, event: ORDER });
  assert.strictEqual(app.sent.telegram.length, 2);
  const down = loadApp({ props: { TELEGRAM_TOKEN: 'tok', TELEGRAM_CHAT_ID: '42' }, telegramDown: true });
  assert.strictEqual(down.call({ action: 'event', secret: S, event: LEAD }).ok, true);
  assert.strictEqual(down.call({ action: 'list', password: P }).contacts.length, 1);
  const none = loadApp();
  assert.strictEqual(none.call({ action: 'event', secret: S, event: LEAD }).ok, true);
  assert.strictEqual(none.sent.telegram.length, 0);
});

test('API: ייבוא לא שולח טלגרם — גם לא על בקשת הצעת מחיר', () => {
  const rows = ORDER_ROWS.concat([[new Date(2026, 8, 4, 9, 0), 'HM-20260904-444444', '', 'מוסך הגליל', 'משה',
    '0547781203', '', '', '...', 2, '', 'חדשה', '', '', '', '']]);
  const app = loadApp({ orders: ordersBookWith(rows), props: { TELEGRAM_TOKEN: 'tok', TELEGRAM_CHAT_ID: '42' } });
  assert.strictEqual(app.call({ action: 'import', password: P, dryRun: false }).summary.activities, 2);
  assert.strictEqual(app.sent.telegram.length, 0);
});

test('tick: תזכורת נשלחת פעם אחת, בשעה שלה', () => {
  const app = loadApp({ props: { TELEGRAM_TOKEN: 'tok', TELEGRAM_CHAT_ID: '42', LAST_DIGEST: '2026-11-02' } });
  app.call({ action: 'task_add', password: P, task: { text: 'להתקשר', due: '2026-11-02', time: '14:00' } });
  app.setNow({ date: '2026-11-02', stamp: '2026-11-02 13:58' });
  app.tick();
  assert.strictEqual(app.sent.telegram.length, 0);
  app.setNow({ date: '2026-11-02', stamp: '2026-11-02 14:02' });
  app.tick();
  app.tick();
  assert.strictEqual(app.sent.telegram.length, 1);
  assert.strictEqual(app.sent.telegram[0].text, 'תזכורת: להתקשר');
});

test('tick: שליחה שנכשלה חוזרת בריצה הבאה', () => {
  const app = loadApp({ props: { TELEGRAM_TOKEN: 'tok', TELEGRAM_CHAT_ID: '42', LAST_DIGEST: '2026-11-02' },
    telegramDown: true });
  app.call({ action: 'task_add', password: P, task: { text: 'x', due: '2026-11-02', time: '14:00' } });
  app.setNow({ date: '2026-11-02', stamp: '2026-11-02 14:02' });
  app.tick();
  app.setTelegramDown(false);
  app.tick();
  assert.strictEqual(app.sent.telegram.length, 2);
  app.tick();
  assert.strictEqual(app.sent.telegram.length, 2);
});

test('tick: סיכום הבוקר נשלח פעם אחת ביום, במייל ובטלגרם', () => {
  const app = loadApp({ props: { TELEGRAM_TOKEN: 'tok', TELEGRAM_CHAT_ID: '42', LAST_REPORT: '2026-10' } });
  app.call({ action: 'event', secret: S, event: LEAD });
  app.sent.telegram.length = 0;
  app.setNow({ date: '2026-11-03', stamp: '2026-11-03 07:32' });
  app.tick();
  app.tick();
  assert.strictEqual(app.sent.mails.length, 1);
  assert.strictEqual(app.sent.mails[0].to, 'meiraroam@gmail.com');
  assert.ok(app.sent.mails[0].subject.indexOf('1 לחזור') > 0, app.sent.mails[0].subject);
  assert.ok(app.sent.mails[0].htmlBody.indexOf('מסעדת הגפן') > 0);
  assert.strictEqual(app.sent.telegram.length, 1);
  assert.strictEqual(app.props.LAST_DIGEST, '2026-11-03');
});

test('setupNotifications: מנתק webhook ישן, שומר את הצ\'אט, הודעת בדיקה וטריגר אחד', () => {
  const app = loadApp({ props: { TELEGRAM_TOKEN: 'tok' }, webhook: 'https://script.google.com/old',
    updates: [{ message: { chat: { id: 7, type: 'group' } } }, { message: { chat: { id: 99, type: 'private' } } }] });
  app.setupNotifications();
  app.setupNotifications();
  assert.deepStrictEqual(app.sent.deleted, ['webhook']);
  assert.strictEqual(app.props.TELEGRAM_CHAT_ID, '99');
  assert.strictEqual(app.sent.telegram[0].text, 'ה-CRM מחובר. מכאן יגיעו ההתראות.');
  assert.deepStrictEqual(app.sent.triggers, ['tick']);
});

test('setupNotifications: בלי טוקן, או בלי הודעה לבוט — עוצר עם הסבר', () => {
  assert.throws(() => loadApp().setupNotifications(), /TELEGRAM_TOKEN/);
  assert.throws(() => loadApp({ props: { TELEGRAM_TOKEN: 'tok' } }).setupNotifications(), /שלחו לבוט הודעה/);
});

test('API: doGet — בדיקת חיים בלי נתונים', () => {
  assert.strictEqual(loadApp().doGet().content, 'CRM — פעיל');
});

// ---------- ריווחית (סבב 88) ----------

const ORDER_ITEMS = Object.assign({}, ORDER, {
  orderId: 'AR-20261104-222222',
  items: [
    { id: 'ניק001', name: 'אקונומיקה 4 ליטר', category: 'ניקיון', qty: 6, unit: 'יחידה', price: 5, image: 'x.webp' },
    { id: 'חדפ002', name: 'גביע 150 מ״ל - 100 יח׳', qty: 2, price: '' }
  ]
});

test('ריווחית: מספר לקוח נשמר בכרטיס, ריק מוחק, לא-מספר נדחה', () => {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: ORDER }).id;
  let r = app.call({ action: 'update', password: P, id, fields: { rivhitNo: ' 1234 ' } });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.contact.rivhitNo, '1234');
  assert.strictEqual(app.call({ action: 'update', password: P, id, fields: { rivhitNo: '12a' } }).error, 'bad rivhit');
  assert.strictEqual(app.call({ action: 'update', password: P, id, fields: { rivhitNo: '123456' } }).error, 'bad rivhit');
  assert.strictEqual(app.call({ action: 'update', password: P, id, fields: { rivhitNo: '0' } }).error, 'bad rivhit');
  r = app.call({ action: 'update', password: P, id, fields: { rivhitNo: '' } });
  assert.strictEqual(r.contact.rivhitNo, '');
});

test('ריווחית: אירוע הזמנה מחזיר את מספר הלקוח מהכרטיס', () => {
  const app = loadApp();
  const first = app.call({ action: 'event', secret: S, event: ORDER });
  assert.strictEqual(first.rivhitNo, '');
  app.call({ action: 'update', password: P, id: first.id, fields: { rivhitNo: '777' } });
  const second = app.call({ action: 'event', secret: S, event: ORDER_ITEMS });
  assert.strictEqual(second.id, first.id);
  assert.strictEqual(second.rivhitNo, '777');
});

test('ריווחית: פריטי ההזמנה נשמרים מקוצרים בפעולה ומוחזרים ברשימה', () => {
  const app = loadApp();
  app.call({ action: 'event', secret: S, event: ORDER_ITEMS });
  const list = app.call({ action: 'list', password: P });
  const a = list.activities.find(x => x.orderId === 'AR-20261104-222222');
  assert.deepStrictEqual(JSON.parse(a.items), [
    { id: 'ניק001', name: 'אקונומיקה 4 ליטר', qty: 6, price: 5 },
    { id: 'חדפ002', name: 'גביע 150 מ״ל - 100 יח׳', qty: 2, price: 0 }
  ]);
  const c = list.contacts.find(x => x.id === a.contactId);
  assert.strictEqual(c.rivhitNo, '');
});

test('ריווחית: הזמנה בלי פריטים (ייבוא, ליד) — עמודת הפריטים ריקה', () => {
  const app = loadApp();
  app.call({ action: 'event', secret: S, event: ORDER });
  const a = app.call({ action: 'list', password: P }).activities.find(x => x.orderId === ORDER.orderId);
  assert.strictEqual(a.items, '');
});

test('ריווחית: הזמנה שמתחברת לרישום ידני מאותו יום מקבלת גם את הפריטים', () => {
  const app = loadApp({ now: { date: '2026-11-04', stamp: '2026-11-04 09:00' } });
  const id = app.call({ action: 'event', secret: S, event: ORDER }).id;
  app.call({ action: 'order', password: P, id, order: { date: '2026-11-04' } });
  app.setNow({ date: '2026-11-04', stamp: '2026-11-04 15:00' });
  const r = app.call({ action: 'event', secret: S, event: Object.assign({}, ORDER_ITEMS, { at: '2026-11-04 15:00' }) });
  assert.strictEqual(r.ok, true);
  const a = app.call({ action: 'list', password: P }).activities.find(x => x.orderId === 'AR-20261104-222222');
  assert.strictEqual(a.by, 'עמוד');
  assert.strictEqual(JSON.parse(a.items).length, 2);
});

test('ריווחית: itemsJson_ — עד 200 פריטים, בלי שדות מיותרים, כמות לא תקינה נופלת', () => {
  const many = Array.from({ length: 250 }, (_, i) => ({ id: 'X' + i, name: 'פריט ' + i, qty: 1, price: 2, image: 'a' }));
  const out = JSON.parse(gs.itemsJson_(many));
  assert.strictEqual(out.length, 200);
  assert.deepStrictEqual(Object.keys(out[0]), ['id', 'name', 'qty', 'price']);
  assert.strictEqual(gs.itemsJson_([{ id: 'A', name: 'א', qty: 'abc' }]), '');
  assert.strictEqual(gs.itemsJson_(undefined), '');
});

test('ריווחית: גיליון קיים בלי העמודות החדשות — הכותרות מושלמות ושום עמודה לא זזה', () => {
  const crm = fakeBook();
  const cs = crm.insertSheet('אנשי קשר');
  cs.rows.push(['מזהה', 'שם', 'עסק', 'טלפון', 'אימייל', 'כתובת', 'שלב', 'לחזור בתאריך', 'מקור',
    'נוצר', 'פעולה אחרונה', 'הזמנות', 'הזמנה אחרונה']);
  cs.rows.push(['C1', 'דנה', 'מסעדת הגפן', '0501234567', '', '', 'לקוח', '', 'אתר',
    '2026-10-01 09:00', '2026-10-01 09:00', '1', '2026-10-01']);
  const as = crm.insertSheet('פעולות');
  as.rows.push(['מזהה פעולה', 'מזהה איש קשר', 'תאריך', 'סוג', 'פירוט', 'מספר הזמנה', 'PDF',
    'קישור הצעה', 'נוצר ע"י']);
  const app = loadApp({ crm });
  const list = app.call({ action: 'list', password: P });
  assert.strictEqual(list.contacts[0].rivhitNo, '');
  assert.strictEqual(cs.rows[0][13], 'מספר לקוח בריווחית');
  assert.strictEqual(as.rows[0][9], 'פריטים');
  assert.strictEqual(cs.rows[0][12], 'הזמנה אחרונה');
  app.call({ action: 'update', password: P, id: 'C1', fields: { rivhitNo: '55' } });
  assert.strictEqual(cs.rows[1][13], '55');
  assert.strictEqual(cs.rows[1][2], 'מסעדת הגפן');
});

// ---------- פריטים מריווחית (אפיון 2026-11-09) ----------

test('פריטים מריווחית: items_set שומר מספר, שם ומספר קטלוגי, בטקסט, ומחליף את הרשימה כולה', () => {
  const app = loadApp();
  let r = app.call({ action: 'items_set', password: P, items: [
    ['56', 'אקונומיקה 4 ליטר', '56'], ['1148', 'גביע 150 מ"ל', 'C203']] });
  assert.deepStrictEqual(r, { ok: true, count: 2, updated: '2026-11-02 10:42' });
  app.setNow({ date: '2026-11-03', stamp: '2026-11-03 08:15' });
  r = app.call({ action: 'items_set', password: P, items: [['1500', 'כפפות ניטריל M', 'H814']] });
  assert.strictEqual(r.count, 1);
  assert.deepStrictEqual(app.call({ action: 'items', password: P }),
    { ok: true, items: [['1500', 'כפפות ניטריל M', 'H814']], updated: '2026-11-03 08:15' });
  const sh = app.crm.sheets['פריטי ריווחית'];
  assert.deepStrictEqual(sh.rows[0], ['מספר פריט', 'שם', 'מספר קטלוגי']);
  assert.strictEqual(sh.untyped, false, 'נכתב בפורמט טקסט — 0 בהתחלה לא נמחק');
});

test('פריטים מריווחית: לשונית קיימת עם שתי עמודות מקבלת את עמודת המספר הקטלוגי', () => {
  const app = loadApp();
  app.call({ action: 'items_set', password: P, items: [['56', 'אקונומיקה']] });
  const sh = app.crm.sheets['פריטי ריווחית'];
  sh.rows[0] = ['מספר פריט', 'שם'];
  sh.rows[1] = ['56', 'אקונומיקה'];
  app.call({ action: 'items_set', password: P, items: [['56', 'אקונומיקה', '56']] });
  assert.deepStrictEqual(sh.rows[0], ['מספר פריט', 'שם', 'מספר קטלוגי']);
  assert.deepStrictEqual(app.call({ action: 'items', password: P }).items, [['56', 'אקונומיקה', '56']]);
});

test('פריטים מריווחית: מספר קטלוגי לא תקין נשמר ריק; זוג מעמוד ישן נשמר בלי מספר קטלוגי', () => {
  const app = loadApp();
  app.call({ action: 'items_set', password: P, items: [
    ['1', 'א', 'C2"03'], ['2', 'ב', 'A'.repeat(16)], ['3', 'ג', ' P103 '], ['4', 'ד'], ['5', 'ה', '=1+1']
  ] });
  assert.deepStrictEqual(app.call({ action: 'items', password: P }).items,
    [['1', 'א', ''], ['2', 'ב', ''], ['3', 'ג', 'P103'], ['4', 'ד', ''], ['5', 'ה', '=1+1']]);
  assert.strictEqual(app.crm.sheets['פריטי ריווחית'].rows[5][2], "'=1+1", 'סימן נוסחה נשמר כטקסט');
});

test('פריטים מריווחית: ולידציה — מספר לא תקין, שם ריק וכפילות נופלים; שם נחתך ל-100', () => {
  const app = loadApp();
  const r = app.call({ action: 'items_set', password: P, items: [
    ['12a', 'לא מספר'], ['', 'בלי מספר'], ['77', '   '], ['88', 'ראשון'], ['88', 'כפול'],
    [' 99 ', 'א'.repeat(150)], 'לא מערך'
  ] });
  assert.strictEqual(r.count, 2);
  const items = app.call({ action: 'items', password: P }).items;
  assert.deepStrictEqual(items.map(x => x[0]), ['88', '99']);
  assert.strictEqual(items[0][1], 'ראשון');
  assert.strictEqual(items[1][1].length, 100);
});

test('פריטים מריווחית: שם שמתחיל בסימן נוסחה נשמר כטקסט וחוזר כמו שהוא', () => {
  const app = loadApp();
  app.call({ action: 'items_set', password: P, items: [['5', '=SUM(A1)']] });
  assert.strictEqual(app.crm.sheets['פריטי ריווחית'].rows[1][1], "'=SUM(A1)");
  assert.deepStrictEqual(app.call({ action: 'items', password: P }).items, [['5', '=SUM(A1)', '']]);
});

test('פריטים מריווחית: 1,838 פריטים — הלשונית (1,000 שורות) מתרחבת; העלאה קצרה אחריה מרוקנת את השאר', () => {
  const app = loadApp();
  const items = Array.from({ length: 1838 }, (_, i) => [String(i + 1), 'פריט ' + (i + 1)]);
  const r = app.call({ action: 'items_set', password: P, items: items });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.strictEqual(r.count, 1838);
  assert.ok(app.crm.sheets['פריטי ריווחית'].getMaxRows() >= 1839, 'הלשונית התרחבה');
  const back = app.call({ action: 'items', password: P }).items;
  assert.strictEqual(back.length, 1838);
  assert.deepStrictEqual(back[1837], ['1838', 'פריט 1838', '']);
  assert.strictEqual(app.call({ action: 'items_set', password: P, items: items.slice(0, 870) }).count, 870);
  assert.strictEqual(app.call({ action: 'items', password: P }).items.length, 870);
});

test('פריטים מריווחית: רשימה ריקה לא מוחקת את הקיימת; מעל 5,000 נדחה; בקשה גדולה עוברת', () => {
  const app = loadApp();
  app.call({ action: 'items_set', password: P, items: [['56', 'אקונומיקה']] });
  assert.strictEqual(app.call({ action: 'items_set', password: P, items: [] }).error, 'no items');
  assert.strictEqual(app.call({ action: 'items_set', password: P, items: [['x', 'y']] }).error, 'no items');
  assert.strictEqual(app.call({ action: 'items_set', password: P }).error, 'no items');
  const big = Array.from({ length: 5001 }, (_, i) => [String(i + 1), 'פריט ' + i]);
  assert.ok(JSON.stringify(big).length > 100000, 'מעל המגבלה הישנה');
  assert.strictEqual(app.call({ action: 'items_set', password: P, items: big }).error, 'too many items');
  assert.deepStrictEqual(app.call({ action: 'items', password: P }).items, [['56', 'אקונומיקה', '']]);
  const ok = app.call({ action: 'items_set', password: P, items: big.slice(0, 5000) });
  assert.strictEqual(ok.count, 5000);
});

test('פריטים מריווחית: items בלי לשונית ⇒ ריק בלי תאריך ובלי ליצור לשונית; סיסמה שגויה נחסמת', () => {
  const app = loadApp();
  assert.deepStrictEqual(app.call({ action: 'items', password: P }), { ok: true, items: [], updated: '' });
  assert.strictEqual(app.crm.sheets['פריטי ריווחית'], undefined);
  assert.strictEqual(app.call({ action: 'items', password: 'wrong' }).error, 'unauthorized');
  assert.strictEqual(app.call({ action: 'items_set', password: 'wrong', items: [['1', 'א']] }).error, 'unauthorized');
});

test('פריטים מריווחית: itemsJson_ שומר מספר קטלוגי תקין בלבד', () => {
  const out = JSON.parse(gs.itemsJson_([
    { id: 'RV-1500', name: 'כפפות', qty: 2, price: 7, rivhit: 'C203' },
    { id: 'RV-x', name: 'שגוי', qty: 1, price: 1, rivhit: 'C2"03' },
    { id: 'ניק001', name: 'אקונומיקה', qty: 1, price: 5 },
    { id: 'RV-56', name: 'אקונומיקה', qty: 1, price: 5, rivhit: '56' }
  ]));
  assert.strictEqual(out[0].rivhit, 'C203');
  assert.ok(!('rivhit' in out[1]));
  assert.deepStrictEqual(Object.keys(out[2]), ['id', 'name', 'qty', 'price']);
  assert.strictEqual(out[3].rivhit, '56');
});

// ---------- מיזוג כרטיסים (אפיון 2026-11-12-crm-merge) ----------
// לקוח קיים עם מספר בריווחית; הזמנה מהאתר מטלפון אחר פתחה כרטיס חדש, ועליו משימה.

function mergeSetup() {
  const app = loadApp();
  const existing = app.call({ action: 'event', secret: S, event: Object.assign({}, ORDER,
    { orderId: 'AR-20261001-111111', at: '2026-10-01 09:00' }) }).id;
  app.call({ action: 'update', password: P, id: existing, fields: { rivhitNo: '1234' } });
  const fresh = app.call({ action: 'event', secret: S, event: Object.assign({}, ORDER,
    { orderId: 'AR-20261102-222222', phone: '054-999-8888', business: 'מסעדת הגפן — סניף',
      contact: 'יוסי', address: 'הרצל 5' }) }).id;
  app.call({ action: 'task_add', password: P, task: { text: 'לחזור ליוסי', due: '2026-11-03', contactId: fresh } });
  return { app, existing, fresh };
}

test('מיזוג: פעולות ומשימות עוברות, שדות נשמרים, טלפון נוסף, מונה הזמנות, והכרטיס נמחק', () => {
  const { app, existing, fresh } = mergeSetup();
  assert.notStrictEqual(existing, fresh);
  const r = app.call({ action: 'merge', password: P, from: fresh, to: existing });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  const list = app.call({ action: 'list', password: P });
  assert.strictEqual(list.contacts.length, 1);
  const c = list.contacts[0];
  assert.strictEqual(c.id, existing);
  assert.strictEqual(c.phone, '0501234567');
  assert.strictEqual(c.phones, '0549998888');
  assert.strictEqual(c.rivhitNo, '1234');
  assert.strictEqual(c.business, 'מסעדת הגפן', 'שדה מלא בכרטיס הקיים לא נדרס');
  assert.strictEqual(c.address, 'המלאכה 8, אור יהודה');
  assert.strictEqual(c.orders, '2');
  assert.strictEqual(c.lastOrder, '2026-11-02');
  assert.ok(list.activities.every(a => a.contactId === existing));
  const log = list.activities.filter(a => a.type === 'מיזוג');
  assert.strictEqual(log.length, 1);
  assert.ok(/מסעדת הגפן — סניף/.test(log[0].text) && /0549998888/.test(log[0].text), log[0].text);
  assert.strictEqual(list.tasks.length, 1);
  assert.strictEqual(list.tasks[0].contactId, existing);
  assert.deepStrictEqual(app.crm.sheets['אנשי קשר'].rows[0].slice(-5),
    ['טלפונים נוספים', 'תנאי תשלום', 'סבב מכירות', 'תחנה בסבב', 'ביקור בסבב']);
});

test('מיזוג: הזמנה הבאה מהטלפון שמוזג מגיעה לכרטיס הקיים, עם מספר הלקוח שלו', () => {
  const { app, existing, fresh } = mergeSetup();
  app.call({ action: 'merge', password: P, from: fresh, to: existing });
  const r = app.call({ action: 'event', secret: S, event: Object.assign({}, ORDER,
    { orderId: 'AR-20261103-333333', phone: '+972 54-999-8888', business: 'שם אחר לגמרי' }) });
  assert.strictEqual(r.id, existing);
  assert.strictEqual(r.rivhitNo, '1234');
  assert.strictEqual(app.call({ action: 'list', password: P }).contacts.length, 1);
});

test('מיזוג: כרטיס שנמצא מעל הכרטיס היעד בגיליון — השורות לא מתבלבלות', () => {
  const { app, existing, fresh } = mergeSetup();
  const r = app.call({ action: 'merge', password: P, from: existing, to: fresh });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.strictEqual(app.crm.sheets['אנשי קשר'].rows.length, 2, 'כותרת ושורה אחת');
  const c = app.call({ action: 'list', password: P }).contacts[0];
  assert.strictEqual(c.id, fresh);
  assert.strictEqual(c.phone, '0549998888');
  assert.strictEqual(c.phones, '0501234567');
  assert.strictEqual(c.rivhitNo, '1234', 'מספר הלקוח עובר כשבכרטיס היעד אין');
  assert.strictEqual(c.orders, '2');
});

test('מיזוג: כרטיס בלי טלפון ראשי מקבל את הטלפון של הכרטיס הממוזג כראשי', () => {
  const app = loadApp();
  const noPhone = app.call({ action: 'event', secret: S, event: Object.assign({}, ORDER,
    { orderId: 'SL-20261001-111111', via: 'דף הסוכן', phone: '', business: 'מאפיית השקד' }) }).id;
  const withPhone = app.call({ action: 'event', secret: S, event: Object.assign({}, ORDER,
    { orderId: 'AR-20261102-222222', phone: '0527776655', business: 'מאפיית השקד בע"מ' }) }).id;
  assert.notStrictEqual(noPhone, withPhone);
  app.call({ action: 'merge', password: P, from: withPhone, to: noPhone });
  const c = app.call({ action: 'list', password: P }).contacts[0];
  assert.strictEqual(c.phone, '0527776655');
  assert.strictEqual(c.phones, '');
});

test('מיזוג: שלב "לקוח" ו"לחזור בתאריך" המוקדם מבין השניים', () => {
  const app = loadApp();
  const lead = app.call({ action: 'event', secret: S, event: LEAD }).id;
  const order = app.call({ action: 'event', secret: S, event: Object.assign({}, AGENT_ORDER,
    { phone: '0549998888', business: 'מסעדת הגפן — סניף' }) }).id;
  app.call({ action: 'merge', password: P, from: order, to: lead });
  const c = app.call({ action: 'list', password: P }).contacts[0];
  assert.strictEqual(c.id, lead);
  assert.strictEqual(c.stage, 'לקוח');
  assert.strictEqual(c.followUp, '2026-11-02');
});

test('מיזוג: טלפון נוסף נחשב כפילות — בהוספה ובעדכון טלפון', () => {
  const { app, existing, fresh } = mergeSetup();
  app.call({ action: 'merge', password: P, from: fresh, to: existing });
  const dup = app.call({ action: 'add', password: P, contact: { phone: '054-9998888', name: 'מישהו' } });
  assert.strictEqual(dup.error, 'duplicate');
  assert.strictEqual(dup.id, existing);
  const other = app.call({ action: 'add', password: P, contact: { phone: '0521112222', name: 'אחר' } }).contact.id;
  const upd = app.call({ action: 'update', password: P, id: other, fields: { phone: '0549998888' } });
  assert.strictEqual(upd.error, 'duplicate');
});

test('מיזוג: שגיאות — כרטיס לא קיים, אותו כרטיס, סיסמה שגויה; כלום לא משתנה', () => {
  const { app, existing, fresh } = mergeSetup();
  assert.strictEqual(app.call({ action: 'merge', password: P, from: 'C-none', to: existing }).error, 'not found');
  assert.strictEqual(app.call({ action: 'merge', password: P, from: fresh, to: 'C-none' }).error, 'not found');
  assert.strictEqual(app.call({ action: 'merge', password: P, from: existing, to: existing }).error, 'same contact');
  assert.strictEqual(app.call({ action: 'merge', password: 'wrong', from: fresh, to: existing }).error, 'unauthorized');
  assert.strictEqual(app.call({ action: 'list', password: P }).contacts.length, 2);
});

test('contacts: רשימה קלה לדף הסוכן — בלי פעולות, עם סיסמה בלבד', () => {
  const { app, existing } = mergeSetup();
  const res = app.call({ action: 'contacts', password: P });
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.contacts.length, 2);
  assert.strictEqual(res.activities, undefined);
  const c = res.contacts.find(x => x.id === existing);
  assert.strictEqual(c.business, 'מסעדת הגפן');
  assert.strictEqual(c.phone, '0501234567');
  assert.strictEqual(c.rivhitNo, '1234');
  assert.strictEqual(c.orders, '1');
  ['id', 'name', 'business', 'phone', 'address', 'stage', 'orders', 'lastOrder', 'rivhitNo', 'phones']
    .forEach(k => assert.ok(k in c, k));
  assert.strictEqual(app.call({ action: 'contacts', password: 'wrong' }).error, 'unauthorized');
  assert.strictEqual(app.call({ action: 'contacts' }).error, 'unauthorized');
});

// ---------- מחירי לקוחות (אפיון 2026-11-15) ----------
const priceRows = (app) => ((app.crm.sheets['מחירי לקוחות'] || { rows: [] }).rows || [])
  .slice(1).filter(r => r && r[0]);
const SL_ITEMS = [
  { id: 'חדפ014', name: 'מזלג קשיח', qty: 80, price: 4.5 },
  { id: 'ניק001', name: 'אקונומיקה', qty: 2, price: 0 }
];
const SL_EVENT = Object.assign({}, ORDER, { orderId: 'SL-20261115-111111', via: 'דף הסוכן', items: SL_ITEMS });

test('מחירים: הזמנה מדף הסוכן נלמדת לכרטיס — רק פריטים עם מחיר', () => {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: SL_EVENT }).id;
  const rows = priceRows(app);
  assert.strictEqual(rows.length, 1);
  assert.deepStrictEqual(rows[0].slice(0, 6), [id, 'חדפ014', 'מזלג קשיח', '4.5', '2026-11-02 10:42', 'הזמנה']);
  assert.strictEqual(app.crm.sheets['מחירי לקוחות'].rows[0][0], 'מזהה איש קשר');
  assert.strictEqual(app.crm.sheets['מחירי לקוחות'].untyped, false);
});

test('מחירים: הצעה מדף הסוכן דרך סקריפט ההזמנות נלמדת עם המקור "הצעה"', () => {
  const app = loadApp();
  const r = app.call({ action: 'event', secret: S, event: Object.assign({}, SL_EVENT, { type: 'quote' }) });
  assert.strictEqual(r.ok, true);
  const rows = priceRows(app);
  assert.strictEqual(rows.length, 1);
  assert.deepStrictEqual(rows[0].slice(0, 6), [r.id, 'חדפ014', 'מזלג קשיח', '4.5', '2026-11-02 10:42', 'הצעה']);
  const list = app.call({ action: 'list', password: P });
  assert.strictEqual(list.activities[0].type, 'הצעת מחיר');
  assert.strictEqual(list.contacts[0].stage, 'נשלחה הצעה');
  assert.strictEqual(app.call({ action: 'event', secret: S, event: Object.assign({}, SL_EVENT, { type: 'bogus' }) }).error, 'bad event');
});

test('מחירים: הזמנה מהאתר לא נלמדת, וכפילות לא נלמדת שוב', () => {
  const app = loadApp();
  app.call({ action: 'event', secret: S, event: Object.assign({}, ORDER, { items: SL_ITEMS }) });
  assert.strictEqual(priceRows(app).length, 0);
  app.call({ action: 'event', secret: S, event: SL_EVENT });
  app.setNow({ date: '2026-11-03', stamp: '2026-11-03 09:00' });
  app.call({ action: 'event', secret: S, event: Object.assign({}, SL_EVENT,
    { items: [{ id: 'חדפ014', name: 'מזלג קשיח', qty: 1, price: 9 }] }) });
  assert.strictEqual(priceRows(app)[0][3], '4.5');
});

test('מחירים: הזמנה חדשה מדף הסוכן מעדכנת את אותה שורה', () => {
  const app = loadApp();
  app.call({ action: 'event', secret: S, event: SL_EVENT });
  app.setNow({ date: '2026-11-03', stamp: '2026-11-03 09:00' });
  app.call({ action: 'event', secret: S, event: Object.assign({}, SL_EVENT, { orderId: 'SL-20261115-222222',
    items: [{ id: 'חדפ014', name: 'מזלג קשיח', qty: 1, price: 5 }] }) });
  const rows = priceRows(app);
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0][3], '5');
  assert.strictEqual(rows[0][4], '2026-11-03 09:00');
});

function pricedSetup() {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: SL_EVENT }).id;
  return { app, id };
}

test('prices_set: הוספה, עדכון ומחיקה; מקור ותאריך', () => {
  const { app, id } = pricedSetup();
  app.setNow({ date: '2026-11-04', stamp: '2026-11-04 12:00' });
  const r = app.call({ action: 'prices_set', password: P, id, source: 'ידני', prices: [
    { productId: 'ניק001', name: 'אקונומיקה 4 ליטר', price: '6.5' },
    { productId: 'חדפ014', price: 4.2 }] });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.prices.length, 2);
  const byId = Object.fromEntries(priceRows(app).map(x => [x[1], x]));
  assert.strictEqual(byId['ניק001'][3], '6.5');
  assert.strictEqual(byId['ניק001'][4], '2026-11-04 12:00');
  assert.strictEqual(byId['ניק001'][5], 'ידני');
  assert.strictEqual(byId['חדפ014'][3], '4.2');
  assert.strictEqual(byId['חדפ014'][2], 'מזלג קשיח', 'בלי שם — נשאר השם הקודם');
  const d = app.call({ action: 'prices_set', password: P, id, source: 'ידני',
    prices: [{ productId: 'חדפ014', price: '' }] });
  assert.strictEqual(d.prices.length, 1);
  assert.deepStrictEqual(priceRows(app).map(x => x[1]), ['ניק001']);
});

test('prices_set: שגיאות — מקור, רשימה ריקה, כרטיס, סיסמה; כלום לא משתנה', () => {
  const { app, id } = pricedSetup();
  const set = (o) => app.call(Object.assign({ action: 'prices_set', password: P, id, source: 'ידני',
    prices: [{ productId: 'ניק001', price: 6 }] }, o));
  assert.strictEqual(set({ source: 'הזמנה' }).error, 'bad source');
  assert.strictEqual(set({ prices: [] }).error, 'no prices');
  assert.strictEqual(set({ id: 'C-none' }).error, 'not found');
  assert.strictEqual(set({ password: 'wrong' }).error, 'unauthorized');
  assert.strictEqual(priceRows(app).length, 1);
});

test('prices_fill: לא דורס מחיר קיים, ממלא חסר במקור העברה מהטלפון', () => {
  const { app, id } = pricedSetup();
  const r = app.call({ action: 'prices_fill', password: P, id, prices: [
    { productId: 'חדפ014', price: 3 }, { productId: 'ניק001', price: 6 }] });
  assert.strictEqual(r.ok, true);
  const byId = Object.fromEntries(priceRows(app).map(x => [x[1], x]));
  assert.strictEqual(byId['חדפ014'][3], '4.5');
  assert.strictEqual(byId['ניק001'][3], '6');
  assert.strictEqual(byId['ניק001'][5], 'העברה מהטלפון');
});

test('list: כולל את מחירי הלקוחות', () => {
  const { app, id } = pricedSetup();
  const prices = app.call({ action: 'list', password: P }).prices;
  assert.strictEqual(prices.length, 1);
  assert.strictEqual(prices[0].contactId, id);
  assert.strictEqual(prices[0].productId, 'חדפ014');
  assert.strictEqual(prices[0].price, '4.5');
});

test('מחיקת כרטיס מוחקת את המחירים שלו בלבד', () => {
  const { app, id } = pricedSetup();
  const other = app.call({ action: 'add', password: P, contact: { phone: '0529999999', name: 'אחר' } }).contact.id;
  app.call({ action: 'prices_set', password: P, id: other, source: 'ידני', prices: [{ productId: 'ניק001', price: 7 }] });
  app.call({ action: 'delete', password: P, id });
  assert.deepStrictEqual(priceRows(app).map(x => x[0]), [other]);
});

test('מיזוג: המחירים עוברים, ולאותו מוצר נשאר החדש', () => {
  const { app, id } = pricedSetup();   // חדפ014 4.5 ב-02.11
  const from = app.call({ action: 'add', password: P, contact: { phone: '0529999999', name: 'כפול' } }).contact.id;
  app.setNow({ date: '2026-11-01', stamp: '2026-11-01 08:00' });
  app.call({ action: 'prices_set', password: P, id: from, source: 'ידני', prices: [{ productId: 'ניק001', price: 6 }] });
  app.setNow({ date: '2026-11-04', stamp: '2026-11-04 08:00' });
  app.call({ action: 'prices_set', password: P, id: from, source: 'ידני', prices: [{ productId: 'חדפ014', price: 5 }] });
  app.call({ action: 'prices_set', password: P, id, source: 'ידני', prices: [{ productId: 'ניק001', price: 6.9 }] });
  app.call({ action: 'merge', password: P, from, to: id });
  const rows = priceRows(app);
  assert.ok(rows.every(x => x[0] === id), 'הכל אצל to');
  const byId = Object.fromEntries(rows.map(x => [x[1], x[3]]));
  assert.deepStrictEqual(byId, { 'חדפ014': '5', 'ניק001': '6.9' });
  assert.strictEqual(rows.length, 2);
});

test('agent_customer: כרטיס חדש בלי טלפון, מקור דף הסוכן, פעולה', () => {
  const app = loadApp();
  const r = app.call({ action: 'agent_customer', password: P, name: 'זארה', phone: '', contact: 'דנה', address: 'קניון איילון' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.existing, false);
  const data = app.call({ action: 'list', password: P });
  const c = data.contacts.find(x => x.id === r.id);
  assert.strictEqual(c.business, 'זארה');
  assert.strictEqual(c.name, 'דנה');
  assert.strictEqual(c.phone, '');
  assert.strictEqual(c.address, 'קניון איילון');
  assert.strictEqual(c.source, 'דף הסוכן');
  assert.strictEqual(c.stage, 'חדש');
  assert.strictEqual(c.followUp, '');
  assert.deepStrictEqual(data.activities.filter(a => a.contactId === r.id).map(a => a.type), ['נוצר בדף הסוכן']);
});

test('agent_customer: המספר של רועי לא נשמר; קיים לפי טלפון או לפי שם', () => {
  const app = loadApp();
  const own = app.call({ action: 'agent_customer', password: P, name: 'לקוח א', phone: '052-600-0158' });
  const list = () => app.call({ action: 'list', password: P }).contacts;
  assert.strictEqual(list().find(x => x.id === own.id).phone, '');
  const a = app.call({ action: 'agent_customer', password: P, name: 'מסעדת הגפן', phone: '0501234567' });
  const byPhone = app.call({ action: 'agent_customer', password: P, name: 'שם אחר', phone: '050-123-4567' });
  assert.strictEqual(byPhone.id, a.id);
  assert.strictEqual(byPhone.existing, true);
  const byName = app.call({ action: 'agent_customer', password: P, name: ' מסעדת  הגפן ', phone: '0547777777' });
  assert.strictEqual(byName.id, a.id);
  assert.strictEqual(app.call({ action: 'agent_customer', password: P, name: '  ' }).error, 'name required');
  assert.strictEqual(list().length, 2);
});

const QUOTE = { quoteId: 'Q-20261115-4821', at: '2026-11-15 10:00', total: 147.5,
  items: [{ id: 'חדפ014', name: 'מזלג קשיח', qty: 10, price: 4.4 },
    { id: 'RV-1500', name: 'כפפות ניטריל M', qty: 3, price: 7, rivhit: 'E400M' }] };

test('quote: פעולה בכרטיס, מחירים במקור הצעה, שלב נשלחה הצעה', () => {
  const app = loadApp();
  const id = app.call({ action: 'agent_customer', password: P, name: 'זארה' }).id;
  assert.strictEqual(app.call(Object.assign({ action: 'quote', password: P, id }, QUOTE)).ok, true);
  const data = app.call({ action: 'list', password: P });
  const a = data.activities.find(x => x.orderId === 'Q-20261115-4821');
  assert.strictEqual(a.type, 'הצעת מחיר');
  assert.strictEqual(a.at, '2026-11-15 10:00');
  assert.strictEqual(a.text, '2 פריטים · 147.50 ₪ · מדף הסוכן');
  assert.strictEqual(a.by, 'דף הסוכן');
  assert.strictEqual(JSON.parse(a.items)[1].rivhit, 'E400M');
  const c = data.contacts.find(x => x.id === id);
  assert.strictEqual(c.stage, 'נשלחה הצעה');
  assert.strictEqual(c.lastActivity, '2026-11-15 10:00');
  assert.deepStrictEqual(priceRows(app).map(x => [x[1], x[3], x[5]]),
    [['חדפ014', '4.4', 'הצעה'], ['RV-1500', '7', 'הצעה']]);
});

test('quote: לקוח נשאר לקוח; לא רלוונטי נפתח מחדש', () => {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: AGENT_ORDER }).id;
  app.call(Object.assign({ action: 'quote', password: P, id }, QUOTE));
  const stage = (x) => app.call({ action: 'list', password: P }).contacts.find(c => c.id === x).stage;
  assert.strictEqual(stage(id), 'לקוח');
  const other = app.call({ action: 'agent_customer', password: P, name: 'אחר' }).id;
  app.call({ action: 'update', password: P, id: other, fields: { stage: 'לא רלוונטי' } });
  app.call(Object.assign({ action: 'quote', password: P, id: other }, QUOTE, { quoteId: 'Q-20261115-4822' }));
  assert.strictEqual(stage(other), 'נשלחה הצעה');
});

test('quote: אותה הצעה פעמיים נרשמת פעם אחת; שגיאות; תאריך לא תקין = עכשיו', () => {
  const app = loadApp();
  const id = app.call({ action: 'agent_customer', password: P, name: 'זארה' }).id;
  const q = (o) => app.call(Object.assign({ action: 'quote', password: P, id }, QUOTE, o));
  q({});
  assert.strictEqual(q({}).duplicate, true);
  const quotes = () => app.call({ action: 'list', password: P }).activities.filter(a => a.type === 'הצעת מחיר');
  assert.strictEqual(quotes().length, 1);
  assert.strictEqual(q({ id: 'C-none', quoteId: 'Q-20261115-5000' }).error, 'not found');
  assert.strictEqual(q({ quoteId: 'ABC' }).error, 'bad quote');
  assert.strictEqual(q({ quoteId: 'Q-20261115-5001', items: [] }).error, 'no items');
  q({ quoteId: 'Q-20261115-5002', at: 'מחר' });
  assert.strictEqual(quotes().find(a => a.orderId === 'Q-20261115-5002').at, '2026-11-02 10:42');
});

test('agent_data: לקוחות, מחירים, אחרונים והצעות — בלי פעולות', () => {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: SL_EVENT }).id;
  app.setNow({ date: '2026-11-03', stamp: '2026-11-03 09:00' });
  app.call({ action: 'event', secret: S, event: Object.assign({}, ORDER, { orderId: 'AR-20261103-111111',
    items: [{ id: 'ניק001', name: 'אקונומיקה', qty: 1, price: 5 }] }) });
  app.call(Object.assign({ action: 'quote', password: P, id }, QUOTE));
  app.call({ action: 'order', password: P, id, order: { date: '2026-11-03', note: 'ידנית' } });
  const d = app.call({ action: 'agent_data', password: P });
  assert.strictEqual(d.ok, true);
  assert.strictEqual(d.activities, undefined);
  assert.strictEqual(d.contacts.length, 1);
  assert.ok('rivhitNo' in d.contacts[0] && !('email' in d.contacts[0]));
  assert.deepStrictEqual(d.prices.map(p => p.slice(0, 3)), [[id, 'חדפ014', '4.4'], [id, 'RV-1500', '7']]);
  assert.strictEqual(d.last[id].order.orderId, 'AR-20261103-111111');
  assert.strictEqual(d.last[id].order.items[0].price, 0);
  assert.strictEqual(d.last[id].quote.orderId, 'Q-20261115-4821');
  assert.strictEqual(d.quotes.length, 1);
  assert.strictEqual(d.quotes[0].contactId, id);
  assert.strictEqual(d.quotes[0].text, '2 פריטים · 147.50 ₪ · מדף הסוכן');
  assert.strictEqual(app.call({ action: 'agent_data' }).error, 'unauthorized');
});

test('agent_data: הזמנה מדף הסוכן — הפריטים עם המחירים', () => {
  const app = loadApp();
  const id = app.call({ action: 'event', secret: S, event: SL_EVENT }).id;
  const d = app.call({ action: 'agent_data', password: P });
  assert.strictEqual(d.last[id].order.orderId, 'SL-20261115-111111');
  assert.strictEqual(d.last[id].order.items[0].price, 4.5);
  assert.strictEqual(d.last[id].quote, undefined);
});

// ---------- סטטוס הזמנה (אפיון 2026-11-17) ----------
function statusBook(rows) {
  const b = fakeBook();
  const sh = b.insertSheet('הזמנות');
  sh.rows.push(ORDERS_HEAD.slice());
  rows.forEach(r => sh.rows.push(r));
  return b;
}
const O = (d, id, business, status, pdf) => [d, id, '', business, 'איש קשר', '0501234567', '', '', '...', 3,
  '100.00', status, '', '', '', pdf === undefined ? 'https://drive/x' : pdf];

test('orders: נרמול סטטוס, ערוץ, contactId, כפילות, וסדר מהחדשה', () => {
  const orders = statusBook([
    O(new Date(2026, 10, 10, 9, 0), 'AR-20261110-111111', 'מסעדת הגפן', 'חדשה'),
    O(new Date(2026, 10, 11, 9, 0), 'SL-20261111-222222', 'משרדי אלפא', 'בטיפול'),
    O(new Date(2026, 10, 12, 9, 0), 'RA-20261112-333333', 'גלילות — טומי', ''),
    O(new Date(2026, 10, 12, 9, 5), 'RA-20261112-333333', 'גלילות — טומי', ''),
    O(new Date(2026, 6, 1, 9, 0), 'AR-20260701-444444', 'ישן', 'חדשה')
  ]);
  const app = loadApp({ orders, now: { date: '2026-11-17', stamp: '2026-11-17 08:00' } });
  const id = app.call({ action: 'event', secret: S, event: Object.assign({}, ORDER, { orderId: 'AR-20261110-111111' }) }).id;
  const r = app.call({ action: 'orders', password: P });
  assert.strictEqual(r.ok, true);
  assert.deepStrictEqual(r.orders.map(o => o.orderId), ['RA-20261112-333333', 'SL-20261111-222222', 'AR-20261110-111111']);
  const ra = r.orders[0];
  assert.strictEqual(ra.duplicate, true);
  assert.strictEqual(ra.channel, 'רשת');
  assert.strictEqual(ra.status, 'חדשה');
  assert.strictEqual(r.orders[1].status, 'חדשה', 'בטיפול ⇒ חדשה');
  assert.strictEqual(r.orders[1].channel, 'סוכן');
  assert.strictEqual(r.orders[2].contactId, id);
  assert.strictEqual(r.orders[2].receivedAt, '2026-11-10 09:00');
  assert.strictEqual(app.call({ action: 'orders', password: P, days: 400 }).orders.length, 4, 'תקרה 365');
  assert.strictEqual(app.call({ action: 'orders' }).error, 'unauthorized');
});

test('orders: הצעה מדף הסוכן שבגיליון ההזמנות לא מופיעה במסך ההזמנות', () => {
  const orders = statusBook([
    O(new Date(2026, 10, 10, 9, 0), 'SL-20261110-111111', 'משרדי אלפא', 'חדשה'),
    O(new Date(2026, 10, 11, 9, 0), 'SL-20261111-222222', 'משרדי אלפא', 'חדשה')
  ]);
  const app = loadApp({ orders, now: { date: '2026-11-17', stamp: '2026-11-17 08:00' } });
  app.call({ action: 'event', secret: S, event: Object.assign({}, ORDER,
    { type: 'quote', via: 'דף הסוכן', orderId: 'SL-20261111-222222' }) });
  const r = app.call({ action: 'orders', password: P });
  assert.deepStrictEqual(r.orders.map(o => o.orderId), ['SL-20261110-111111']);
});

test('order_status: כמה מספרים, שורות כפולות, missing, כותרת חדשה ורשימה נפתחת', () => {
  const orders = statusBook([
    O(new Date(2026, 10, 12, 9, 0), 'RA-20261112-333333', 'גלילות — טומי', 'חדשה'),
    O(new Date(2026, 10, 12, 9, 5), 'RA-20261112-333333', 'גלילות — טומי', 'חדשה'),
    O(new Date(2026, 10, 13, 9, 0), 'SL-20261113-555555', 'משרדי אלפא', 'חדשה')
  ]);
  const app = loadApp({ orders, now: { date: '2026-11-17', stamp: '2026-11-17 08:30' } });
  const r = app.call({ action: 'order_status', password: P, status: 'נקלטה בריווחית',
    orderIds: ['RA-20261112-333333', 'SL-20261113-555555', 'AR-NOPE'] });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.updated, 3);
  assert.deepStrictEqual(r.missing, ['AR-NOPE']);
  assert.strictEqual(r.statusAt, '2026-11-17 08:30');
  const sh = orders.sheets['הזמנות'];
  assert.strictEqual(sh.rows[0][16], 'סטטוס עודכן');
  assert.deepStrictEqual(sh.rows.slice(1).map(x => [x[11], x[16]]),
    [['נקלטה בריווחית', '2026-11-17 08:30'], ['נקלטה בריווחית', '2026-11-17 08:30'], ['נקלטה בריווחית', '2026-11-17 08:30']]);
  assert.ok(sh.validation.getCriteriaValues()[0].indexOf('נקלטה בריווחית') >= 0);
  const list = app.call({ action: 'orders', password: P }).orders;
  assert.strictEqual(list[0].statusAt, '2026-11-17 08:30');
  assert.strictEqual(app.call({ action: 'order_status', password: P, status: 'שולמה', orderIds: ['X'] }).error, 'bad status');
  assert.strictEqual(app.call({ action: 'order_status', password: P, status: 'סופקה', orderIds: [] }).error, 'no orders');
  assert.strictEqual(app.call({ action: 'order_status', password: P, status: 'סופקה',
    orderIds: Array.from({ length: 201 }, (_, i) => 'X' + i) }).error, 'no orders');
});

const RNOW = { date: '2026-11-22', stamp: '2026-11-22 07:30' };   // יום ראשון
const rrow = (o) => Object.assign({ orderId: '', receivedAt: '', business: 'עסק', contact: 'איש קשר',
  phone: '0501234567', address: '', notes: '', totalItems: '3', totalPrice: '', shipping: '',
  pdf: 'https://drive/x', status: 'חדשה', statusAt: '' }, o);

test('התאמה: ספירה מאז הסיכום הקודם — שישי ושבת ביום ראשון', () => {
  const rows = [
    rrow({ orderId: 'AR-1', receivedAt: '2026-11-19 10:00' }),
    rrow({ orderId: 'AR-2', receivedAt: '2026-11-20 10:00' }),
    rrow({ orderId: 'SL-3', receivedAt: '2026-11-21 10:00' }),
    rrow({ orderId: 'RA-4', receivedAt: '2026-11-21 11:00' }),
    rrow({ orderId: 'AR-5', receivedAt: '2026-11-22 07:00' })
  ];
  const model = { contacts: [], activities: ['AR-1', 'AR-2', 'SL-3', 'AR-5'].map(id => ({ orderId: id, contactId: 'C' })) };
  const r = gs.reconcileFor_(rows, model, RNOW, '2026-11-20');
  assert.deepStrictEqual(r.counts, { total: 3, site: 1, agent: 1, chain: 1, other: 0 });
  assert.strictEqual(gs.reconcileFor_(rows, model, RNOW, null).counts.total, 2, 'בלי סיכום קודם — רק אתמול');
});

test('התאמה: חסרה ב-CRM (לא צרכן ולא רשת), בלי PDF, ומספר כפול — 7 ימים אחרונים', () => {
  const rows = [
    rrow({ orderId: 'AR-10', receivedAt: '2026-11-20 10:00', business: 'מסעדת הגפן' }),
    rrow({ orderId: 'AR-11', receivedAt: '2026-11-20 11:00', business: '', shipping: 'משלוח' }),
    rrow({ orderId: 'RA-12', receivedAt: '2026-11-20 12:00', pdf: '' }),
    rrow({ orderId: 'SL-13', receivedAt: '2026-11-21 09:00' }),
    rrow({ orderId: 'SL-13', receivedAt: '2026-11-21 10:00' }),
    rrow({ orderId: 'AR-14', receivedAt: '2026-11-10 10:00', business: 'ישן' })
  ];
  const model = { contacts: [], activities: [{ orderId: 'SL-13', contactId: 'C' }] };
  const r = gs.reconcileFor_(rows, model, RNOW, '2026-11-20');
  const by = (k) => r.problems.filter(p => p.detail.indexOf(k) >= 0).map(p => p.orderId);
  assert.deepStrictEqual(by('חסרה ב-CRM'), ['AR-10']);
  assert.deepStrictEqual(by('בלי תעודת PDF'), ['RA-12']);
  assert.deepStrictEqual(by('מספר כפול'), ['SL-13']);
});

test('התאמה: תקועות — לא נקלטה, לא סופקה, סופקה בלי חשבונית; בלי הזמנות מלפני המעקב', () => {
  const rows = [
    rrow({ orderId: 'AR-20', receivedAt: '2026-11-18 10:00' }),
    rrow({ orderId: 'AR-21', receivedAt: '2026-11-19 10:00' }),
    rrow({ orderId: 'AR-22', receivedAt: '2026-11-18 10:00', status: 'נקלטה בריווחית', statusAt: '2026-11-18 12:00' }),
    rrow({ orderId: 'AR-23', receivedAt: '2026-11-20 10:00', status: 'נקלטה בריווחית', statusAt: '2026-11-20 12:00' }),
    rrow({ orderId: 'AR-24', receivedAt: '2026-11-17 10:00', status: 'סופקה', statusAt: '2026-11-19 12:00' }),
    rrow({ orderId: 'AR-25', receivedAt: '2026-11-03 10:00' }),
    rrow({ orderId: 'AR-26', receivedAt: '2026-11-18 10:00', status: 'בוטלה' })
  ];
  const model = { contacts: [], activities: rows.map(x => ({ orderId: x.orderId, contactId: 'C' })) };
  const r = gs.reconcileFor_(rows, model, RNOW, '2026-11-20');
  const ids = (k) => r.stuck.filter(p => p.detail.indexOf(k) >= 0).map(p => p.orderId);
  assert.deepStrictEqual(ids('לא נקלטה'), ['AR-20'], 'יום העסקים הקודם הוא חמישי 19.11');
  assert.deepStrictEqual(ids('לא סופקה'), ['AR-22']);
  assert.deepStrictEqual(ids('בלי חשבונית'), []);
  const dec = gs.reconcileFor_(rows, model, { date: '2026-12-01', stamp: '2026-12-01 07:30' }, '2026-11-30');
  assert.ok(dec.stuck.some(p => p.orderId === 'AR-24' && p.detail.indexOf('בלי חשבונית') >= 0));
});

test('התאמה: הצעה מדף הסוכן לא נספרת ולא "תקועה", אבל בעיות בה עדיין מופיעות', () => {
  const rows = [
    rrow({ orderId: 'SL-40', receivedAt: '2026-11-18 10:00' }),
    rrow({ orderId: 'SL-41', receivedAt: '2026-11-21 10:00', pdf: '' })
  ];
  const model = { contacts: [], activities: rows.map(x => ({ orderId: x.orderId, contactId: 'C', type: 'הצעת מחיר' })) };
  const r = gs.reconcileFor_(rows, model, RNOW, '2026-11-20');
  assert.strictEqual(r.counts.total, 0);
  assert.deepStrictEqual(r.stuck, []);
  assert.deepStrictEqual(r.problems.map(p => p.orderId), ['SL-41']);
});

test('סיכום הבוקר: בעיות התאמה מוסיפות סעיף ונכנסות לכותרת; "הכל תקין" לבד לא שולח', () => {
  const empty = { contacts: [], activities: [], tasks: [] };
  const ok = { counts: { total: 4, site: 2, agent: 2, chain: 0, other: 0 }, problems: [], stuck: [], error: false };
  assert.strictEqual(gs.digestFor_(empty, RNOW, ok), null);
  const bad = { counts: ok.counts, error: false, stuck: [],
    problems: [{ orderId: 'AR-10', business: 'מסעדת הגפן', detail: 'חסרה ב-CRM' }] };
  const d = gs.digestFor_(empty, RNOW, bad);
  assert.strictEqual(d.subject, 'CRM — בעיה אחת בהזמנות');
  assert.ok(d.text.indexOf('מאז הסיכום הקודם: 4 הזמנות — אתר 2, סוכן 2') >= 0, d.text);
  assert.ok(d.text.indexOf('• מסעדת הגפן (AR-10) — חסרה ב-CRM') >= 0, d.text);
  assert.ok(d.html.indexOf('#orders') >= 0);
  const err = gs.digestFor_(empty, RNOW, { error: true });
  assert.ok(err.text.indexOf('בדיקת ההתאמה לא רצה') >= 0, err.text);
  const withTask = gs.digestFor_({ contacts: [], activities: [],
    tasks: [{ id: 'T', contactId: '', text: 'משימה', due: '2026-11-22', time: '', done: '' }] }, RNOW, ok);
  assert.ok(withTask.text.indexOf('הכל תקין') >= 0, withTask.text);
});

test('API: import — יבש לא כותב פריטים; אמיתי משלים להזמנה שכבר רשומה', () => {
  const rows = [[new Date(2026, 8, 1, 9, 0), 'AR-20260901-111111', '', 'מסעדת הגפן', 'דנה', 501234567,
    'המלאכה 8', '', '', 5, '120.00', 'חדשה', '', '', '', 'https://drive/a']];
  const orders = ordersBookWith(rows);
  const app = loadApp({ orders });
  app.call({ action: 'import', password: P, dryRun: false });
  orders.sheets['הזמנות'].rows[1][8] = 'אקונומיקה 4 ליטר (מק"ט ניק001) x6 יח׳';
  const dry = app.call({ action: 'import', password: P, dryRun: true });
  assert.strictEqual(dry.summary.itemsFilled, 1);
  const items = () => app.call({ action: 'list', password: P }).activities[0].items;
  assert.strictEqual(items(), '');
  const real = app.call({ action: 'import', password: P, dryRun: false });
  assert.strictEqual(real.summary.itemsFilled, 1);
  assert.strictEqual(JSON.parse(items())[0].id, 'ניק001');
  assert.strictEqual(app.call({ action: 'list', password: P }).activities.length, 1);
  assert.strictEqual(app.call({ action: 'import', password: P, dryRun: true }).summary.itemsFilled, 0);
});

test('quote: לחזור בעוד 3 ימים (שבת ⇒ ראשון), תאריך מוקדם נשמר, גם ללקוח; הזמנה מנקה', () => {
  const app = loadApp();
  const one = (x) => app.call({ action: 'list', password: P }).contacts.find(c => c.id === x);
  const a = app.call({ action: 'agent_customer', password: P, name: 'זארה' }).id;
  app.call(Object.assign({ action: 'quote', password: P, id: a }, QUOTE));
  assert.strictEqual(one(a).followUp, '2026-11-18');
  assert.strictEqual(one(a).openQuote, '2026-11-15');
  const b = app.call({ action: 'agent_customer', password: P, name: 'מוסך הגליל' }).id;
  app.call(Object.assign({ action: 'quote', password: P, id: b }, QUOTE,
    { quoteId: 'Q-20261111-4822', at: '2026-11-11 09:00' }));
  assert.strictEqual(one(b).followUp, '2026-11-15');
  const c = app.call({ action: 'agent_customer', password: P, name: 'מאפיית הכיכר' }).id;
  app.call({ action: 'update', password: P, id: c, fields: { followUp: '2026-11-16' } });
  app.call(Object.assign({ action: 'quote', password: P, id: c }, QUOTE, { quoteId: 'Q-20261115-4823' }));
  assert.strictEqual(one(c).followUp, '2026-11-16');
  const k = app.call({ action: 'event', secret: S, event: AGENT_ORDER }).id;
  app.call(Object.assign({ action: 'quote', password: P, id: k }, QUOTE, { quoteId: 'Q-20261115-4824' }));
  assert.strictEqual(one(k).stage, 'לקוח');
  assert.strictEqual(one(k).followUp, '2026-11-18');
  assert.strictEqual(one(k).openQuote, '2026-11-15');
  app.call({ action: 'event', secret: S, event: Object.assign({}, ORDER,
    { orderId: 'AR-20261116-222222', at: '2026-11-16 09:00' }) });
  assert.strictEqual(one(k).followUp, '');
  assert.strictEqual(one(k).openQuote, '');
});

const REPORT_SHEET_ROWS = [
  [new Date(2026, 10, 5, 9, 0), 'AR-20261105-111111', '', 'מסעדת הגפן', 'דנה', 501234567, '', '',
    'אקונומיקה (מק"ט ניק001) x6 יח׳', 6, '120.00', 'חדשה', '', '', '', 'https://drive/a'],
  [new Date(2026, 10, 9, 9, 0), 'RA-20261109-222222', '', 'גלילות — טומי', 'רונית', '0521111111', '', '',
    'גליל (מק"ט מוצ020) x2 קרטון', 2, '80', 'חדשה', '', '', '', '']
];

test('API: report — חודש תקין; חודש שגוי או עתידי; בלי סיסמה', () => {
  const app = loadApp({ orders: ordersBookWith(REPORT_SHEET_ROWS), now: { date: '2026-12-01', stamp: '2026-12-01 09:00' } });
  const r = app.call({ action: 'report', password: P, month: '2026-11' });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.report.totals.count, 2);
  assert.strictEqual(r.report.totals.amount, 200);
  assert.strictEqual(r.report.topProducts[0].id, 'ניק001');
  assert.strictEqual(app.call({ action: 'report', password: P, month: '2026-12' }).ok, true);
  assert.strictEqual(app.call({ action: 'report', password: P, month: '2027-01' }).error, 'bad month');
  assert.strictEqual(app.call({ action: 'report', password: P, month: '2026-13' }).error, 'bad month');
  assert.strictEqual(app.call({ action: 'report', password: P }).error, 'bad month');
  assert.strictEqual(app.call({ action: 'report', month: '2026-11' }).error, 'unauthorized');
});

test('tick: הדוח החודשי נשלח פעם אחת, במייל ובטלגרם עם קישור למסך', () => {
  const app = loadApp({ orders: ordersBookWith(REPORT_SHEET_ROWS),
    props: { TELEGRAM_TOKEN: 'tok', TELEGRAM_CHAT_ID: '42', LAST_DIGEST: '2026-12-01' },
    now: { date: '2026-12-01', stamp: '2026-12-01 07:35' } });
  app.tick();
  app.tick();
  assert.strictEqual(app.sent.mails.length, 1);
  assert.strictEqual(app.sent.mails[0].subject, 'דוח חודשי — נובמבר 2026');
  assert.ok(app.sent.mails[0].htmlBody.indexOf('גלילות') < 0, 'הרשת בשורה אחת');
  assert.ok(app.sent.mails[0].htmlBody.indexOf('רשת החנויות') > 0);
  assert.strictEqual(app.sent.telegram.length, 1);
  assert.strictEqual(app.sent.telegram[0].reply_markup.inline_keyboard[0][0].url,
    'https://aroam.co.il/crm-f428d7/#report=2026-11');
  assert.strictEqual(app.props.LAST_REPORT, '2026-11');
});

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
  assert.deepStrictEqual(app.crm.sheets['אנשי קשר'].rows[0].slice(-5),
    ['טלפונים נוספים', 'תנאי תשלום', 'סבב מכירות', 'תחנה בסבב', 'ביקור בסבב']);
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

// ---------- סבב מכירות (אפיון 2026-12-11) ----------

test('סבב מכירות: עדכון הסבב, התחנה והביקור; ערכים לא תקינים נדחים בלי לשנות דבר', () => {
  const app = loadApp();
  const id = app.call({ action: 'agent_customer', password: P, name: 'לנפלסט' }).id;
  const up = (fields) => app.call({ action: 'update', password: P, id, fields });
  let r = up({ round: 'ראשון לציון מזרח', roundStop: '17', roundDone: '' });
  assert.strictEqual(r.ok, true, JSON.stringify(r));
  assert.strictEqual(r.contact.round, 'ראשון לציון מזרח');
  assert.strictEqual(r.contact.roundStop, '17');
  assert.strictEqual(up({ roundDone: '2026-11-02' }).contact.roundDone, '2026-11-02');
  assert.strictEqual(up({ roundStop: 'א' }).error, 'bad round');
  assert.strictEqual(up({ roundDone: 'אתמול', round: 'אחר' }).error, 'bad date');
  const c = app.call({ action: 'list', password: P }).contacts[0];
  assert.deepStrictEqual([c.round, c.roundStop, c.roundDone], ['ראשון לציון מזרח', '17', '2026-11-02']);
  r = up({ round: '', roundStop: '', roundDone: '' });
  assert.deepStrictEqual([r.contact.round, r.contact.roundStop, r.contact.roundDone], ['', '', '']);
});

test('סבב מכירות: גיליון קיים מקבל את שלוש העמודות בסוף, והשורה הקיימת נקראת', () => {
  const crm = fakeBook();
  const sh = crm.insertSheet('אנשי קשר');
  sh.rows.push(['מזהה', 'שם', 'עסק', 'טלפון', 'אימייל', 'כתובת', 'שלב', 'לחזור בתאריך', 'מקור', 'נוצר',
    'פעולה אחרונה', 'הזמנות', 'הזמנה אחרונה', 'מספר לקוח בריווחית', 'טלפונים נוספים', 'תנאי תשלום']);
  sh.rows.push(['C1', 'דנה', 'מסעדת הגפן', '0501234567', '', '', 'לקוח', '', 'אתר', '2026-10-01 09:00',
    '2026-10-01 09:00', '1', '2026-10-01', '', '', 'שוטף + 30']);
  const app = loadApp({ crm });
  const c = app.call({ action: 'list', password: P }).contacts[0];
  assert.strictEqual(c.paymentTerms, 'שוטף + 30');
  assert.strictEqual(c.round, '');
  assert.deepStrictEqual(sh.rows[0].slice(16), ['סבב מכירות', 'תחנה בסבב', 'ביקור בסבב']);
});

test('סבב מכירות: ביקור מדף הסוכן מסמן את התחנה; ביקור חוזר לא משנה את התאריך', () => {
  const app = loadApp();
  const id = app.call({ action: 'agent_customer', password: P, name: 'לנפלסט' }).id;
  app.call({ action: 'update', password: P, id, fields: { round: 'ראשון לציון מזרח', roundStop: '1' } });
  const visit = (visitId, at) => app.call({ action: 'visit', password: P,
    id, visitId, at, outcome: 'talked', follow: 'three' });
  visit('Vabcdef1', '2026-11-01 10:00');
  visit('Vabcdef2', '2026-11-02 10:00');
  assert.strictEqual(app.call({ action: 'list', password: P }).contacts[0].roundDone, '2026-11-01');
});

test('סבב מכירות: מיזוג מעביר את הסבב רק לכרטיס שאינו בסבב', () => {
  const R1 = { round: 'ראשון לציון מזרח', roundStop: '3', roundDone: '2026-11-01' };
  let s = mergeSetup();
  s.app.call({ action: 'update', password: P, id: s.fresh, fields: R1 });
  s.app.call({ action: 'merge', password: P, from: s.fresh, to: s.existing });
  let c = s.app.call({ action: 'list', password: P }).contacts[0];
  assert.deepStrictEqual([c.round, c.roundStop, c.roundDone], ['ראשון לציון מזרח', '3', '2026-11-01']);
  s = mergeSetup();
  s.app.call({ action: 'update', password: P, id: s.existing, fields: { round: 'יהוד', roundStop: '9' } });
  s.app.call({ action: 'update', password: P, id: s.fresh, fields: R1 });
  s.app.call({ action: 'merge', password: P, from: s.fresh, to: s.existing });
  c = s.app.call({ action: 'list', password: P }).contacts[0];
  assert.deepStrictEqual([c.round, c.roundStop, c.roundDone], ['יהוד', '9', '']);
});

test('סבב מכירות: עסק שעוד לא ביקרו בו לא נכנס לסיכום הבוקר; אחרי ביקור או עם תאריך — כן', () => {
  const now = { date: '2026-11-22', stamp: '2026-11-22 07:31' };
  const mk = (o) => Object.assign({ id: 'R', name: '', business: 'לנפלסט', phone: '', stage: 'חדש', followUp: '',
    created: '2026-11-20 09:00', orders: '0', lastOrder: '', round: 'ראשון', roundStop: '1', roundDone: '' }, o);
  const d = (o) => gs.digestFor_({ contacts: [mk(o)], activities: [], tasks: [] }, now);
  assert.strictEqual(d({}), null);
  assert.ok(d({ roundDone: '2026-11-21' }));
  assert.ok(d({ followUp: '2026-11-22' }));
  assert.ok(d({ round: '' }));
});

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

// ---------- "האתר אתמול" בסיכום הבוקר (מהסקריפט הישן, 3.12.26) ----------

const SITE = { start: '2026-12-02', end: '2026-12-02', users: 23, sessions: 31, views: 80,
  sources: [{ name: 'Organic Search', count: 15 }, { name: 'Direct', count: 10 }, { name: 'ChatGPT', count: 2 }],
  pages: [{ path: '/', count: 20 }, { path: '/catalog/%D7%A0%D7%99%D7%99%D7%A8/', count: 9 }],
  leads: { whatsapp_click: 2, form_submit: 1 } };

test('האתר: הטווח — אתמול; אחרי שבת — שישי ושבת; לא יותר משבוע', () => {
  assert.deepStrictEqual(gs.siteRange_('2026-12-03', '2026-12-02'), { start: '2026-12-02', end: '2026-12-02' });
  assert.deepStrictEqual(gs.siteRange_('2026-12-06', '2026-12-04'), { start: '2026-12-04', end: '2026-12-05' });
  assert.deepStrictEqual(gs.siteRange_('2026-12-03', null), { start: '2026-12-02', end: '2026-12-02' });
  assert.deepStrictEqual(gs.siteRange_('2026-12-03', 'זבל'), { start: '2026-12-02', end: '2026-12-02' });
  assert.deepStrictEqual(gs.siteRange_('2026-12-30', '2026-12-01'), { start: '2026-12-23', end: '2026-12-29' });
});

test('האתר: השורות — מבקרים, מקורות בעברית, דפים, פניות', () => {
  const l = gs.siteLines_(SITE);
  assert.strictEqual(l[0], 'האתר אתמול: 23 מבקרים · 31 ביקורים · 80 צפיות בדפים');
  assert.strictEqual(l[1], 'מקורות: חיפוש גוגל 15, ישיר 10, ChatGPT 2');
  assert.strictEqual(l[2], 'דפים: / 20, /catalog/נייר/ 9');
  assert.strictEqual(l[3], 'פניות מהאתר: וואטסאפ 2 · טפסים 1');
  const two = gs.siteLines_(Object.assign({}, SITE, { start: '2026-12-04', end: '2026-12-05', leads: {} }));
  assert.ok(two[0].indexOf('האתר 04.12–05.12: ') === 0, two[0]);
  assert.strictEqual(two[3], 'לא נרשמו פניות מהאתר.');
  assert.deepStrictEqual(gs.siteLines_(Object.assign({}, SITE, { sessions: 0 })), ['האתר אתמול: לא היו מבקרים.']);
  assert.deepStrictEqual(gs.siteLines_({ error: true }), ['האתר: לא הצלחתי למשוך נתונים מאנליטיקס.']);
  assert.deepStrictEqual(gs.siteLines_(null), []);
});

test('סיכום הבוקר: נתוני האתר לבד שולחים סיכום; כשל באנליטיקס לבד — לא', () => {
  const empty = { contacts: [], activities: [], tasks: [] };
  const d = gs.digestFor_(empty, RNOW, null, SITE);
  assert.strictEqual(d.subject, 'CRM — סיכום בוקר');
  assert.ok(d.telegram.indexOf('בוקר טוב\n') === 0, d.telegram);
  assert.ok(d.telegram.indexOf('האתר אתמול: 23 מבקרים') > 0, d.telegram);
  assert.ok(d.text.indexOf('פניות מהאתר: וואטסאפ 2') > 0, d.text);
  assert.ok(d.html.indexOf('/catalog/נייר/') > 0);
  assert.strictEqual(gs.digestFor_(empty, RNOW, null, { error: true }), null);
  const withTask = gs.digestFor_({ contacts: [], activities: [],
    tasks: [{ id: 'T', contactId: '', text: 'משימה', due: '2026-11-22', time: '', done: '' }] }, RNOW, null, { error: true });
  assert.ok(withTask.text.indexOf('לא הצלחתי למשוך נתונים מאנליטיקס') > 0, withTask.text);
  assert.ok(withTask.text.indexOf('משימה') < withTask.text.indexOf('האתר'), 'האתר אחרי הסעיפים');
});

test('tick: סיכום הבוקר מושך את האתר מאנליטיקס — רק aroam.co.il, מיום הסיכום הקודם', () => {
  const reqs = [];
  const analytics = { Properties: { runReport(req, prop) {
    reqs.push({ req, prop });
    const dim = req.dimensions ? req.dimensions[0].name : '';
    const row = (d, v) => ({ dimensionValues: [{ value: d }], metricValues: [{ value: String(v) }] });
    if (!dim) return { rows: [{ metricValues: [{ value: '23' }, { value: '31' }, { value: '80' }] }] };
    if (dim === 'sessionDefaultChannelGroup') return { rows: [row('Organic Search', 15)] };
    if (dim === 'pagePath') return { rows: [row('/', 20)] };
    return { rows: [row('phone_click', 3)] };
  } } };
  const app = loadApp({ analytics, props: { TELEGRAM_TOKEN: 'tok', TELEGRAM_CHAT_ID: '42', LAST_DIGEST: '2026-12-04', LAST_REPORT: '2026-11' },
    now: { date: '2026-12-06', stamp: '2026-12-06 07:35' } });
  app.tick();
  app.tick();
  assert.strictEqual(reqs.length, 4, 'פעם אחת ביום');
  reqs.forEach(r => {
    assert.strictEqual(r.prop, 'properties/545698526');
    assert.deepStrictEqual(r.req.dateRanges, [{ startDate: '2026-12-04', endDate: '2026-12-05' }]);
    assert.ok(JSON.stringify(r.req.dimensionFilter).indexOf('"hostName"') > 0, 'רק האתר החי');
  });
  assert.strictEqual(app.sent.mails.length, 1);
  assert.strictEqual(app.sent.telegram.length, 1);
  assert.ok(app.sent.telegram[0].text.indexOf('האתר 04.12–05.12: 23 מבקרים') > 0, app.sent.telegram[0].text);
  assert.ok(app.sent.telegram[0].text.indexOf('פניות מהאתר: טלפון 3') > 0);
});

test('tick: כשל באנליטיקס לא מפיל את סיכום הבוקר', () => {
  const analytics = { Properties: { runReport() { throw new Error('no access'); } } };
  const app = loadApp({ analytics, props: { TELEGRAM_TOKEN: 'tok', TELEGRAM_CHAT_ID: '42', LAST_REPORT: '2026-10' } });
  app.call({ action: 'event', secret: S, event: LEAD });
  app.sent.telegram.length = 0;
  app.setNow({ date: '2026-11-03', stamp: '2026-11-03 07:32' });
  app.tick();
  assert.strictEqual(app.sent.mails.length, 1);
  assert.ok(app.sent.mails[0].body.indexOf('לא הצלחתי למשוך נתונים מאנליטיקס') > 0);
  assert.strictEqual(app.props.LAST_DIGEST, '2026-11-03');
});

let failed = 0;
tests.forEach(([name, fn]) => {
  try { fn(); console.log('  V ' + name); }
  catch (e) { failed++; console.log('  X ' + name + '\n      ' + e.message); }
});
console.log(failed ? '\nנכשלו ' + failed + ' מתוך ' + tests.length
                   : '\nכל ' + tests.length + ' הבדיקות עברו');
process.exit(failed ? 1 : 0);
