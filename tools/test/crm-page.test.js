/**
 * בדיקות ללוגיקה הטהורה של עמוד ה-CRM (crm-f428d7/crm-core.js).
 * להרצה: node tools/test/crm-page.test.js
 */
const assert = require('assert');
const C = require('../../crm-f428d7/crm-core.js');

const tests = [];
function test(name, fn) { tests.push([name, fn]); }

const TODAY = '2026-11-02'; // יום שני
const base = {
  id: 'C1', name: 'דנה', business: 'מסעדת הגפן', phone: '0501234567', email: '', address: '',
  stage: 'חדש', followUp: '', source: 'אתר', created: '2026-11-01 09:00',
  lastActivity: '2026-11-01 09:00', orders: '0', lastOrder: ''
};
const mk = (o) => Object.assign({}, base, o);

test('טלפון: אותם כללים כמו בסקריפט', () => {
  assert.strictEqual(C.normalizePhone('+972 50 123 4567'), '0501234567');
  assert.strictEqual(C.normalizePhone(501234567), '0501234567');
  assert.strictEqual(C.normalizePhone('03-555-1234'), '035551234');
  assert.strictEqual(C.normalizePhone('098'), '');
  assert.strictEqual(C.formatPhone('0501234567'), '050-1234567');
  assert.strictEqual(C.formatPhone('035551234'), '03-5551234');
});

// ---------- סבב מכירות (אפיון 2026-12-11) ----------

const RD = (n, o) => mk(Object.assign({ id: 'R' + n, business: 'עסק ' + n, address: 'שמוטקין ' + n + ', ראשון לציון',
  round: 'ראשון לציון מזרח', roundStop: String(n) }, o));

test('סבב: התחנות לפי מספר (לא לפי אלפבית), ומונה הביקורים; עסק בלי סבב לא נכנס', () => {
  const list = [RD(10), RD(2), RD(1, { roundDone: TODAY }), mk({ id: 'x' })];
  const g = C.roundGroups(list);
  assert.strictEqual(g.length, 1);
  assert.deepStrictEqual(g[0].items.map(c => c.id), ['R1', 'R2', 'R10']);
  assert.strictEqual(g[0].done, 1);
  assert.deepStrictEqual(C.filterContacts(list, 'round', '', TODAY).map(c => c.id), ['R1', 'R2', 'R10']);
  assert.deepStrictEqual(C.filterContacts(list, 'round', 'עסק 2', TODAY).map(c => c.id), ['R2']);
  assert.strictEqual(C.counts(list, TODAY).round, 2);
});

test('סבב: עסק שעוד לא ביקרו בו לא ב"לטיפול"; אחרי ביקור, או עם תאריך שהגיע — כן', () => {
  assert.strictEqual(C.isTodo(RD(1), TODAY), false);
  assert.strictEqual(C.isTodo(RD(1, { roundDone: TODAY }), TODAY), true);
  assert.strictEqual(C.isTodo(RD(1, { followUp: TODAY }), TODAY), true);
  assert.strictEqual(C.isTodo(RD(1, { stage: 'לקוח' }), TODAY), false);
});

test('סבב: מסלול הליכה — ארבע התחנות הבאות שלא ביקרו בהן, לפי הסדר', () => {
  const g = C.roundGroups([1, 2, 3, 4, 5, 6].map(n => RD(n, n === 2 ? { roundDone: TODAY } : {})))[0];
  const next = C.nextStops(g);
  assert.deepStrictEqual(next.map(c => c.id), ['R1', 'R3', 'R4', 'R5']);
  const u = new URL(C.walkLink(next));
  assert.strictEqual(u.searchParams.get('travelmode'), 'walking');
  assert.strictEqual(u.searchParams.get('destination'), 'שמוטקין 5, ראשון לציון');
  assert.strictEqual(u.searchParams.get('waypoints'), 'שמוטקין 1, ראשון לציון|שמוטקין 3, ראשון לציון|שמוטקין 4, ראשון לציון');
  assert.strictEqual(u.searchParams.get('origin'), null);
  assert.strictEqual(new URL(C.walkLink([RD(7)])).searchParams.get('waypoints'), null);
  assert.strictEqual(C.walkLink([]), '');
  const same = new URL(C.walkLink([RD(1), RD(2, { address: RD(1).address }), RD(3)]));
  assert.strictEqual(same.searchParams.get('waypoints'), 'שמוטקין 1, ראשון לציון', 'אותו בניין — נקודה אחת');
  assert.strictEqual(new URL(C.walkLink([RD(7, { address: '' })])).searchParams.get('destination'), 'עסק 7');
});

test('סבב: עסק חדש נכנס לסבב הפתוח, בסוף המסלול', () => {
  const list = [RD(1, { roundDone: TODAY }), RD(2), mk({ round: 'יהוד', roundStop: '5', roundDone: TODAY })];
  assert.strictEqual(C.defaultRound(list), 'ראשון לציון מזרח');
  assert.strictEqual(C.nextRoundStop(list, 'ראשון לציון מזרח'), '3');
  assert.strictEqual(C.defaultRound([]), 'סבב מכירות');
  assert.strictEqual(C.nextRoundStop([], 'סבב מכירות'), '1');
});

test('סבב: תוצאות הביקור — בלי "לא ענה", והרישום הוא ביקור', () => {
  assert.deepStrictEqual(C.outcomesFor('visit').map(o => o.key), ['talked', 'quote_sent', 'ordered', 'not_relevant']);
  const q = C.applyOutcome(RD(1), 'quote_sent', 'visit', TODAY, null, 'השארתי דוגמה');
  assert.deepStrictEqual(q.activity, { type: 'ביקור', text: 'השארתי הצעת מחיר — השארתי דוגמה' });
  assert.strictEqual(q.fields.stage, 'נשלחה הצעה');
  assert.strictEqual(C.applyOutcome(RD(1), 'quote_sent', 'call', TODAY).activity.text, 'שלחתי הצעת מחיר');
  assert.strictEqual(C.applyOutcome(RD(1), 'ordered', 'visit', TODAY).activity.text, 'דרך ביקור');
});

test('תאריכים: קיצור שיוצא בשבת עובר לראשון; תאריך רגיל לא זז', () => {
  assert.strictEqual(C.addDays('2026-11-05', 1, true), '2026-11-06');
  assert.strictEqual(C.addDays('2026-11-05', 2, true), '2026-11-08');
  assert.strictEqual(C.addDays('2026-11-05', 2), '2026-11-07');
  assert.strictEqual(C.followUpFor('week', TODAY), '2026-11-09');
  assert.strictEqual(C.followUpFor('today', TODAY), TODAY);
  assert.strictEqual(C.followUpFor('none', TODAY), '');
});

test('לטיפול: חדש בלי תאריך ותאריך שהגיע; לא תאריך עתידי ולא "לא רלוונטי"', () => {
  assert.strictEqual(C.isTodo(mk({}), TODAY), true);
  assert.strictEqual(C.isTodo(mk({ followUp: '2026-11-09' }), TODAY), false);
  assert.strictEqual(C.isTodo(mk({ stage: 'חזרתי', followUp: TODAY }), TODAY), true);
  assert.strictEqual(C.isTodo(mk({ stage: 'לקוח', followUp: '2026-10-30' }), TODAY), true);
  assert.strictEqual(C.isTodo(mk({ stage: 'לקוח' }), TODAY), false);
  assert.strictEqual(C.isTodo(mk({ stage: 'לא רלוונטי', followUp: '2026-10-30' }), TODAY), false);
});

test('לטיפול: חדשים (החדש למעלה), באיחור (הישן למעלה), של היום', () => {
  const list = [
    mk({ id: 'today', stage: 'חזרתי', followUp: TODAY }),
    mk({ id: 'late2', stage: 'נשלחה הצעה', followUp: '2026-10-31' }),
    mk({ id: 'new-old', created: '2026-10-30 08:00' }),
    mk({ id: 'late5', stage: 'לקוח', followUp: '2026-10-28' }),
    mk({ id: 'new-fresh', created: '2026-11-02 08:00' })
  ];
  assert.deepStrictEqual(C.filterContacts(list, 'todo', '', TODAY).map(c => c.id),
    ['new-fresh', 'new-old', 'late5', 'late2', 'today']);
});

test('מונים לכל כפתור סינון', () => {
  const n = C.counts([mk({}), mk({ stage: 'לקוח' }), mk({ stage: 'לא רלוונטי' })], TODAY);
  assert.strictEqual(n.todo, 1);
  assert.strictEqual(n['חדש'], 1);
  assert.strictEqual(n['לקוח'], 1);
  assert.strictEqual(n['לא רלוונטי'], 1);
  assert.strictEqual(n.all, 3);
});

test('חיפוש: שם, עסק וספרות מהטלפון בכל צורה', () => {
  const list = [mk({ id: 'a' }), mk({ id: 'b', name: 'משה', business: 'מוסך הגליל', phone: '0547781203' })];
  assert.deepStrictEqual(C.filterContacts(list, 'all', 'גליל', TODAY).map(c => c.id), ['b']);
  assert.deepStrictEqual(C.filterContacts(list, 'all', '054-778', TODAY).map(c => c.id), ['b']);
  assert.deepStrictEqual(C.filterContacts(list, 'all', '+972 54 778', TODAY).map(c => c.id), ['b']);
  assert.strictEqual(C.filterContacts(list, 'all', '12', TODAY).length, 0);
});

test('חיפוש: גם לפי טלפון נוסף (מכרטיס שמוזג, סבב 93)', () => {
  const list = [mk({ id: 'a' }), mk({ id: 'b', business: 'מוסך הגליל', phone: '0547781203', phones: '0549998888 036346000' })];
  assert.deepStrictEqual(C.filterContacts(list, 'all', '054-999', TODAY).map(c => c.id), ['b']);
  assert.deepStrictEqual(C.filterContacts(list, 'all', '03-6346000', TODAY).map(c => c.id), ['b']);
  assert.strictEqual(C.filterContacts([mk({ phones: '' })], 'all', '0549998888', TODAY).length, 0);
});

test('תוצאה: לא ענה — חדש הופך לחזרתי ולחזור מחר; לקוח לא משתנה', () => {
  let r = C.applyOutcome(mk({}), 'no_answer', 'call', TODAY, null, '');
  assert.deepStrictEqual(r.fields, { stage: 'חזרתי', followUp: '2026-11-03' });
  assert.deepStrictEqual(r.activity, { type: 'שיחה', text: 'לא ענה' });
  r = C.applyOutcome(mk({ stage: 'לקוח' }), 'no_answer', 'whatsapp', TODAY, null, 'שלחתי הודעה');
  assert.deepStrictEqual(r.fields, { followUp: '2026-11-03' });
  assert.deepStrictEqual(r.activity, { type: 'וואטסאפ', text: 'לא ענה — שלחתי הודעה' });
});

test('תוצאה: דיברנו עם בחירת תאריך, ו"בלי" מנקה', () => {
  assert.strictEqual(C.applyOutcome(mk({}), 'talked', 'call', TODAY, 'week', '').fields.followUp, '2026-11-09');
  assert.strictEqual(C.applyOutcome(mk({}), 'talked', 'call', TODAY, 'none', '').fields.followUp, '');
  assert.strictEqual(C.applyOutcome(mk({}), 'talked', 'call', TODAY, 'none', '').fields.stage, 'חזרתי');
});

test('תוצאה: שלחתי הצעה (לקוח נשאר לקוח), הזמין, לא רלוונטי', () => {
  assert.deepStrictEqual(C.applyOutcome(mk({ stage: 'חזרתי' }), 'quote_sent', 'quote', TODAY).fields,
    { stage: 'נשלחה הצעה', followUp: '2026-11-05' });
  assert.deepStrictEqual(C.applyOutcome(mk({ stage: 'לקוח' }), 'quote_sent', 'quote', TODAY).fields,
    { followUp: '2026-11-05' });
  assert.deepStrictEqual(C.applyOutcome(mk({}), 'ordered', 'call', TODAY).fields, { stage: 'לקוח', followUp: '' });
  assert.deepStrictEqual(C.applyOutcome(mk({}), 'not_relevant', 'call', TODAY).fields,
    { stage: 'לא רלוונטי', followUp: '' });
  assert.strictEqual(C.applyOutcome(mk({}), 'quote_sent', 'quote', TODAY).activity.type, 'הצעת מחיר');
});

test('אחרי "הצעת מחיר" — "שלחתי הצעת מחיר" ראשון', () => {
  assert.strictEqual(C.outcomesFor('quote')[0].key, 'quote_sent');
  assert.strictEqual(C.outcomesFor('quote').length, 5);
  assert.strictEqual(C.outcomesFor('call')[0].key, 'no_answer');
});

test('תווית תאריך: היום, מחר, תאריך, באיחור', () => {
  assert.strictEqual(C.followUpLabel(mk({ followUp: TODAY }), TODAY), 'לחזור היום');
  assert.strictEqual(C.followUpLabel(mk({ followUp: '2026-11-03' }), TODAY), 'לחזור מחר');
  assert.strictEqual(C.followUpLabel(mk({ followUp: '2026-11-12' }), TODAY), 'לחזור 12.11');
  assert.strictEqual(C.followUpLabel(mk({ followUp: '2026-11-01' }), TODAY), 'לחזור — באיחור יום');
  assert.strictEqual(C.followUpLabel(mk({ followUp: '2026-10-30' }), TODAY), 'לחזור — באיחור 3 ימים');
  assert.strictEqual(C.followUpLabel(mk({}), TODAY), '');
  assert.strictEqual(C.isOverdue(mk({ followUp: '2026-11-01' }), TODAY), true);
  assert.strictEqual(C.isOverdue(mk({ followUp: TODAY }), TODAY), false);
});

test('קישורים: וואטסאפ רק לנייד; דף הסוכן עם הלקוח', () => {
  assert.strictEqual(C.waLink('0501234567'), 'https://wa.me/972501234567');
  assert.strictEqual(C.waLink('035551234'), '');
  assert.strictEqual(C.agentLink(mk({})), '/agent/?customer=' + encodeURIComponent('מסעדת הגפן') +
    '&contact=' + encodeURIComponent('דנה') + '&phone=0501234567');
});

test('ליד חדש: טלפון חובה ותקין, ושם או עסק', () => {
  assert.strictEqual(C.validateNew({ phone: '', name: 'א' }, 'add'), 'צריך מספר טלפון.');
  assert.ok(/לא תקין/.test(C.validateNew({ phone: '123', name: 'א' }, 'add')));
  assert.strictEqual(C.validateNew({ phone: '0501234567' }, 'add'), 'צריך שם או שם עסק.');
  assert.strictEqual(C.validateNew({ phone: '0501234567', business: 'ב' }, 'add'), '');
  assert.strictEqual(C.validateNew({ phone: '', name: 'א' }, 'edit'), '');
  assert.strictEqual(C.findByPhone([mk({})], '+972-50-1234567').id, 'C1');
  assert.strictEqual(C.findByPhone([mk({})], '123'), null);
});

test('שורת משנה, שם לתצוגה ותאריכים יחסיים', () => {
  assert.strictEqual(C.subLine(mk({ lastActivity: '2026-11-02 08:00' }), TODAY), 'דנה · אתר · היום');
  assert.strictEqual(C.subLine(mk({ business: '', lastActivity: '2026-11-01 08:00' }), TODAY), 'אתר · אתמול');
  assert.strictEqual(C.displayName(mk({ business: '' })), 'דנה');
  assert.strictEqual(C.displayName(mk({ business: '', name: '' })), '050-1234567');
  assert.strictEqual(C.formatStamp('2026-11-02 10:42'), '02.11 · 10:42');
  assert.strictEqual(C.stageSlug('נשלחה הצעה'), 'quote');
});

test('סיכום ייבוא', () => {
  const lines = C.importLines({ created: 3, updated: 1, activities: 5,
    skipped: { chain: 63, test: 2, existing: 0 } }, false);
  assert.strictEqual(lines[0], 'ייובאו 5 הזמנות ובקשות: 3 אנשי קשר חדשים, 1 קיימים מתעדכנים.');
  assert.strictEqual(lines[1], 'דולגו: רשת החנויות 63 · שורות בדיקה 2.');
  assert.strictEqual(C.importLines({ created: 0, updated: 0, activities: 0, skipped: {} }, false)[0],
    'אין מה לייבא — הכל כבר כאן.');
  assert.ok(C.importLines({ created: 1, updated: 0, activities: 1, skipped: {} }, true)[0].indexOf('יובאו 1') === 0);
});

test('הזמנות: שורת הכרטיס, תווית איחור ושורת הרשימה', () => {
  assert.strictEqual(C.ordersLine(mk({ orders: '4', daysSinceOrder: 52, rhythm: 30 })),
    '4 הזמנות · אחרונה לפני 52 ימים · בדרך כלל כל 30 יום');
  assert.strictEqual(C.ordersLine(mk({ orders: '1', daysSinceOrder: 0, rhythm: 0 })), 'הזמנה אחת · אחרונה היום');
  assert.strictEqual(C.ordersLine(mk({ orders: '3', daysSinceOrder: 1, rhythm: 7 })),
    '3 הזמנות · אחרונה אתמול · בדרך כלל כל 7 ימים');
  assert.strictEqual(C.ordersLine(mk({})), 'אין הזמנה רשומה');
  assert.strictEqual(C.lateLabel(mk({ isLate: true, lateBy: 22 })), 'מאחר ב-22 ימים');
  assert.strictEqual(C.lateLabel(mk({ isLate: true, lateBy: 1 })), 'מאחר ביום');
  assert.strictEqual(C.lateLabel(mk({ isLate: false, lateBy: 0 })), '');
  assert.strictEqual(C.orderSubLine(mk({ daysSinceOrder: 52 })), 'הזמנה אחרונה לפני 52 ימים');
  assert.strictEqual(C.orderSubLine(mk({})), '');
  assert.strictEqual(C.subLine(mk({ daysSinceOrder: 52 }), TODAY, true), 'דנה · אתר · הזמנה אחרונה לפני 52 ימים');
  assert.strictEqual(C.subLine(mk({ lastActivity: '2026-11-02 08:00' }), TODAY, true), 'דנה · אתר · היום');
  assert.strictEqual(C.subLine(mk({ daysSinceOrder: 52, lastActivity: '2026-11-02 08:00' }), TODAY), 'דנה · אתר · היום');
});

test('לא הזמינו: סינון וסדר לפי האיחור; מונים עם משימות', () => {
  const list = [mk({ id: 'a', stage: 'לקוח', isLate: true, lateBy: 7 }),
    mk({ id: 'b', stage: 'לקוח', isLate: true, lateBy: 22 }), mk({ id: 'c', stage: 'לקוח' })];
  assert.deepStrictEqual(C.filterContacts(list, 'late', '', TODAY).map(c => c.id), ['b', 'a']);
  const tasks = [{ id: 'T1', due: TODAY, time: '', done: '' }, { id: 'T2', due: '2026-11-09', time: '', done: '' }];
  const n = C.counts(list, TODAY, tasks);
  assert.strictEqual(n.late, 2);
  assert.strictEqual(n.tasks, 2);
  assert.strictEqual(n.todo, 1);
  assert.strictEqual(C.filterContacts(list, 'tasks', '', TODAY).length, 0);
  assert.strictEqual(C.FILTERS.map(f => f.key).slice(0, 4).join(','), 'todo,tasks,round,late');
});

test('משימות: סדר, תוויות, משימות של איש קשר, ולידציה וחיפוש', () => {
  const t = (o) => Object.assign({ id: 'T', contactId: '', text: 'x', due: TODAY, time: '', done: '' }, o);
  const tasks = [t({ id: 'today-14', time: '14:00' }), t({ id: 'late', due: '2026-10-30' }),
    t({ id: 'today', time: '' }), t({ id: 'future', due: '2026-11-04' }), t({ id: 'done', done: 'x' })];
  assert.deepStrictEqual(C.dueTasks(tasks, TODAY).map(x => x.id), ['late', 'today', 'today-14']);
  assert.deepStrictEqual(C.sortTasks(tasks.filter(x => !x.done)).map(x => x.id),
    ['late', 'today', 'today-14', 'future']);
  assert.strictEqual(C.taskDueLabel(t({ due: '2026-10-30' }), TODAY), 'באיחור 3 ימים');
  assert.strictEqual(C.taskDueLabel(t({ due: '2026-11-01' }), TODAY), 'באיחור יום');
  assert.strictEqual(C.taskDueLabel(t({ time: '14:00' }), TODAY), 'היום 14:00');
  assert.strictEqual(C.taskDueLabel(t({ due: '2026-11-03' }), TODAY), 'מחר');
  assert.strictEqual(C.taskDueLabel(t({ due: '2026-11-12', time: '09:30' }), TODAY), '12.11 09:30');
  assert.strictEqual(C.isTaskLate(t({ due: '2026-11-01' }), TODAY), true);
  assert.strictEqual(C.isTaskLate(t({}), TODAY), false);
  assert.deepStrictEqual(C.openTasksOf([t({ id: 'a', contactId: 'C1' }), t({ id: 'b', contactId: 'C2' }),
    t({ id: 'c', contactId: 'C1', done: 'x' })], 'C1').map(x => x.id), ['a']);
  assert.strictEqual(C.validateTask({ text: '', due: TODAY }), 'צריך לכתוב מה המשימה.');
  assert.strictEqual(C.validateTask({ text: 'x', due: '' }), 'צריך לבחור תאריך.');
  assert.strictEqual(C.validateTask({ text: 'x', due: TODAY, time: '25:00' }), 'השעה לא תקינה.');
  assert.strictEqual(C.validateTask({ text: 'x', due: TODAY, time: '' }), '');
  assert.strictEqual(C.taskMatchesQuery(t({ text: 'להביא דוגמאות' }), mk({}), 'הגפן'), true);
  assert.strictEqual(C.taskMatchesQuery(t({ text: 'להביא דוגמאות' }), null, 'דוגמ'), true);
  assert.strictEqual(C.taskMatchesQuery(t({ text: 'להביא דוגמאות' }), null, 'הגפן'), false);
  assert.strictEqual(C.taskMatchesQuery(t({ text: 'x' }), null, '  '), true);
});

test('תוצאה "הזמין": נרשמת כהזמנה; ובלי רישום — רק הערוץ', () => {
  let r = C.applyOutcome(mk({}), 'ordered', 'call', TODAY, null, 'בטלפון');
  assert.deepStrictEqual(r.fields, { stage: 'לקוח', followUp: '' });
  assert.deepStrictEqual(r.activity, { type: 'הזמנה', text: 'דרך שיחה — בטלפון' });
  r = C.applyOutcome(mk({}), 'ordered', 'whatsapp', TODAY, null, '', false);
  assert.deepStrictEqual(r.activity, { type: 'וואטסאפ', text: 'הזמין' });
  const acts = [{ contactId: 'C1', type: 'הזמנה', at: TODAY + ' 09:00', by: 'עמוד', orderId: '' }];
  assert.strictEqual(C.orderOn(acts, 'C1', TODAY), true);
  assert.strictEqual(C.orderOn(acts, 'C1', '2026-11-01'), false);
  assert.strictEqual(C.isManualOrder(acts[0]), true);
  assert.strictEqual(C.isManualOrder(Object.assign({}, acts[0], { orderId: 'AR-1' })), false);
});

test('מחירון לקוח: רק של הכרטיס, שם מהקטלוג או השמור, ממוין לפי שם', () => {
  const prices = [
    { contactId: 'C1', productId: 'ניק001', name: '', price: '6.5', updated: '2026-11-04 12:00', source: 'ידני' },
    { contactId: 'C1', productId: 'RV-1500', name: 'כפפות ניטריל M', price: '7', updated: '2026-11-03 09:00', source: 'הצעה' },
    { contactId: 'C2', productId: 'ניק001', name: '', price: '9', updated: '', source: 'ידני' }];
  const rows = C.pricesFor(prices, 'C1', { 'ניק001': 'אקונומיקה 4 ליטר' });
  assert.deepStrictEqual(rows.map(r => [r.productId, r.name, r.price]),
    [['ניק001', 'אקונומיקה 4 ליטר', 6.5], ['RV-1500', 'כפפות ניטריל M', 7]]);
  assert.strictEqual(C.formatPrice(6.5), '6.50 ₪');
});

test('חיפוש מוצר להוספת מחיר: לפי שם או מזהה מדויק, עד הגבול', () => {
  const products = [{ id: 'חדפ014', name: 'מזלג קשיח' }, { id: 'חדפ013', name: 'מזלג חד פעמי' }, { id: 'ניק001', name: 'אקונומיקה' }];
  assert.deepStrictEqual(C.productMatches(products, 'מזלג', 8).map(p => p.id), ['חדפ014', 'חדפ013']);
  assert.deepStrictEqual(C.productMatches(products, 'ניק001', 8).map(p => p.id), ['ניק001']);
  assert.strictEqual(C.productMatches(products, 'מזלג', 1).length, 1);
  assert.deepStrictEqual(C.productMatches(products, '  ', 8), []);
});

// 16.11.26: הועלה ייצוא מלפני מילוי המספרים הקטלוגיים — נשמרו 580 פריטים במקום 1,841
test('אזהרת קובץ פריטים: רוב הפריטים בלי מספר קטלוגי, או פחות ממה ששמור', () => {
  const items = (n) => Array.from({ length: n }, (_, i) => [String(i + 1), 'פריט', 'P' + i]);
  // הקובץ הישן: 580 עם מספר, 1,333 בלי
  const old = C.itemsUploadWarning({ items: items(580), noCatalog: 1333 }, 1841);
  assert.ok(/1,333/.test(old) && /ייצוא ישן/.test(old), old);
  // הקובץ הנכון: אין אזהרה
  assert.strictEqual(C.itemsUploadWarning({ items: items(1841), noCatalog: 1 }, 580), '');
  // מעט פריטים בלי מספר, אבל הרבה פחות ממה ששמור
  const fewer = C.itemsUploadWarning({ items: items(900), noCatalog: 10 }, 1841);
  assert.ok(/900/.test(fewer) && /1,841/.test(fewer), fewer);
  // ירידה קטנה (פריטים שהוצאו מפעילות) — בלי אזהרה; ובלי רשימה שמורה — בלי השוואה
  assert.strictEqual(C.itemsUploadWarning({ items: items(1800), noCatalog: 0 }, 1841), '');
  assert.strictEqual(C.itemsUploadWarning({ items: items(900), noCatalog: 0 }, 0), '');
});

test('הזמנות: מסננים, ספירה, השלב הבא, קיבוץ לפי יום ושורת משנה', () => {
  const orders = [
    { orderId: 'RA-2', receivedAt: '2026-11-16 09:05', business: 'גלילות', channel: 'רשת', status: 'חדשה', totalItems: '3', totalPrice: '' },
    { orderId: 'RA-1', receivedAt: '2026-11-16 09:00', business: 'אמור', channel: 'רשת', status: 'סופקה', totalItems: '2', totalPrice: '' },
    { orderId: 'SL-3', receivedAt: '2026-11-15 12:13', business: 'זארה', channel: 'סוכן', status: 'נקלטה בריווחית', totalItems: '80', totalPrice: '360' },
    { orderId: 'AR-4', receivedAt: '2026-11-14 10:00', business: '', contact: 'דנה', channel: 'אתר', status: 'חשבונית הופקה', totalItems: '1', totalPrice: '' },
    { orderId: 'AR-5', receivedAt: '', business: 'בלי תאריך', channel: 'אתר', status: 'בוטלה', totalItems: '1', totalPrice: '' }
  ];
  assert.deepStrictEqual(C.filterOrders(orders, 'open').map(o => o.orderId), ['RA-2', 'RA-1', 'SL-3']);
  assert.deepStrictEqual(C.filterOrders(orders, 'סופקה').map(o => o.orderId), ['RA-1']);
  assert.strictEqual(C.filterOrders(orders, 'all').length, 5);
  assert.deepStrictEqual(C.orderCounts(orders),
    { open: 3, 'חדשה': 1, 'נקלטה בריווחית': 1, 'סופקה': 1, all: 5 });
  assert.strictEqual(C.nextStatus('חדשה'), 'נקלטה בריווחית');
  assert.strictEqual(C.nextStatus('סופקה'), 'חשבונית הופקה');
  assert.strictEqual(C.nextStatus('חשבונית הופקה'), null);
  assert.strictEqual(C.nextStatusLabel('נקלטה בריווחית'), 'סופקה');
  const g = C.groupOrdersByDay(orders);
  assert.deepStrictEqual(g.map(x => [x.day, x.orders.length, x.chain]),
    [['2026-11-16', 2, 2], ['2026-11-15', 1, 0], ['2026-11-14', 1, 0], ['', 1, 0]]);
  assert.strictEqual(C.orderRowSub(orders[2]), 'SL-3 · סוכן · 80 פריטים · 360.00 ₪');
  assert.strictEqual(C.orderRowSub(orders[0]), 'RA-2 · רשת · 3 פריטים');
  assert.strictEqual(C.statusSlug('סופקה'), 'back');
});

test('ייבוא: השלמת פריטים להזמנות שכבר רשומות', () => {
  const dry = C.importLines({ created: 0, updated: 0, activities: 0, itemsFilled: 12, skipped: { existing: 40 } }, false);
  assert.strictEqual(dry[0], 'יושלם פירוט פריטים ל-12 הזמנות שכבר רשומות.');
  const done = C.importLines({ created: 1, updated: 0, activities: 2, itemsFilled: 1, skipped: {} }, true);
  assert.ok(done[0].indexOf('יובאו 2') === 0, done[0]);
  assert.strictEqual(done[1], 'הושלם פירוט פריטים להזמנה אחת שכבר רשומה.');
  assert.strictEqual(C.importLines({ created: 0, updated: 0, activities: 0, skipped: {} }, false)[0],
    'אין מה לייבא — הכל כבר כאן.');
});

test('שורה: הצעה פתוחה במקום המקור; בתצוגת הזמנות — המקור', () => {
  const c = mk({ stage: 'לקוח', openQuote: '2026-10-26', source: 'דף הסוכן' });
  assert.strictEqual(C.subLine(c, TODAY, false), 'דנה · הצעת מחיר מ-26.10 · אתמול');
  assert.ok(C.subLine(c, TODAY, true).indexOf('דף הסוכן') >= 0);
  assert.strictEqual(C.subLine(mk({ source: 'אתר' }), TODAY, false), 'דנה · אתר · אתמול');
});

test('סכום הזמנה: מהטקסט; ידנית ולא הזמנה — 0', () => {
  assert.strictEqual(C.orderAmount({ type: 'הזמנה', text: '12 פריטים · 345.00 ₪ · מדף הסוכן' }), 345);
  assert.strictEqual(C.orderAmount({ type: 'הזמנה', text: 'דרך שיחה' }), 0);
  assert.strictEqual(C.orderAmount({ type: 'הצעת מחיר', text: '2 פריטים · 147.50 ₪' }), 0);
  assert.strictEqual(C.orderAmount(null), 0);
});

test('סכומים בכרטיס: החודש, השנה, ממוצע, הזמנות בלי סכום', () => {
  const acts = [
    { contactId: 'C1', type: 'הזמנה', at: '2026-11-01 10:00', text: '5 פריטים · 100.00 ₪' },
    { contactId: 'C1', type: 'הזמנה', at: '2026-10-01 10:00', text: '5 פריטים · 300.00 ₪' },
    { contactId: 'C1', type: 'הזמנה', at: '2025-12-01 10:00', text: '5 פריטים · 1200.00 ₪' },
    { contactId: 'C1', type: 'הזמנה', at: '2026-11-02 10:00', text: 'דרך שיחה' },
    { contactId: 'C1', type: 'הצעת מחיר', at: '2026-11-02 10:00', text: '1 פריטים · 50.00 ₪' },
    { contactId: 'C2', type: 'הזמנה', at: '2026-11-01 10:00', text: '5 פריטים · 999.00 ₪' }
  ];
  const st = C.spendStats(acts, 'C1', TODAY);
  assert.strictEqual(st.month, 100);
  assert.strictEqual(st.year, 400);
  assert.strictEqual(Math.round(st.avg), 533);
  assert.strictEqual(st.priced, 3);
  assert.strictEqual(st.unpriced, 1);
  assert.strictEqual(C.spendLine(st), 'החודש 100 ₪ · השנה 400 ₪ · הזמנה ממוצעת 533 ₪ (הזמנה אחת בלי סכום)');
  assert.strictEqual(C.spendLine(C.spendStats(acts, 'C9', TODAY)), '');
  assert.strictEqual(C.formatShekel(12345.6), '12,346 ₪');
});

test('מה הלקוח קונה: קטגוריה פעם אחת להזמנה, פריטים מריווחית, מה עוד לא קנה', () => {
  const products = [
    { id: 'ניק001', name: 'א', category: 'ניקיון' }, { id: 'ניק002', name: 'ב', category: 'ניקיון' },
    { id: 'מוצ020', name: 'ג', category: 'מוצרי נייר' }, { id: 'חדפ006', name: 'ד', category: 'חד פעמי ואריזות' },
    { id: 'ציו001', name: 'ה', category: 'ציוד משרדי' }
  ];
  const it = (ids) => JSON.stringify(ids.map(id => ({ id, name: id, qty: 1, price: 0 })));
  const acts = [
    { contactId: 'C1', type: 'הזמנה', items: it(['ניק001', 'ניק002', 'מוצ020']) },
    { contactId: 'C1', type: 'הזמנה', items: it(['ניק001', 'RV-1500']) },
    { contactId: 'C1', type: 'הזמנה', items: it(['נמחק999']) },
    { contactId: 'C1', type: 'הזמנה', items: '' },
    { contactId: 'C1', type: 'הזמנה', items: '{שבור' },
    { contactId: 'C1', type: 'הצעת מחיר', items: it(['חדפ006']) },
    { contactId: 'C2', type: 'הזמנה', items: it(['ציו001']) }
  ];
  const st = C.categoryStats(acts, 'C1', products);
  assert.deepStrictEqual(st.bought, [{ category: 'ניקיון', orders: 2 }, { category: 'פריטים מריווחית', orders: 2 },
    { category: 'מוצרי נייר', orders: 1 }]);
  assert.deepStrictEqual(st.notBought, ['חד פעמי ואריזות', 'ציוד משרדי']);
  assert.strictEqual(st.withItems, 3);
  assert.strictEqual(C.categoryStats([], 'C1', products).withItems, 0);
});

test('דוח: 12 החודשים האחרונים, הנוכחי מסומן; ברירת המחדל — החודש הקודם', () => {
  const months = C.reportMonths('2026-12-01', 12);
  assert.strictEqual(months.length, 12);
  assert.deepStrictEqual(months[0], { month: '2026-12', label: 'דצמבר 2026 (עד היום)', current: true });
  assert.deepStrictEqual(months[1], { month: '2026-11', label: 'נובמבר 2026', current: false });
  assert.strictEqual(months[11].month, '2026-01');
  assert.strictEqual(C.reportMonths('2027-02-10', 3)[2].month, '2026-12');
  assert.strictEqual(C.defaultReportMonth('2026-12-01'), '2026-11');
  assert.strictEqual(C.defaultReportMonth('2027-01-15'), '2026-12');
  assert.strictEqual(C.monthLabel('2026-05'), 'מאי 2026');
});

test('דוח: ההפרש מהחודש הקודם — כמו במייל', () => {
  const t = (count, amount) => ({ count, amount });
  assert.strictEqual(C.reportDiff(t(23, 12340.5), t(20, 11100)), '+3 הזמנות, +1,241 ₪');
  assert.strictEqual(C.reportDiff(t(19, 100), t(20, 580.5)), '-1 הזמנה, -481 ₪');
  assert.strictEqual(C.reportDiff(t(5, 100.2), t(5, 100)), '+0 הזמנות, +0 ₪');
  assert.strictEqual(C.reportDiff(t(5, 100), null), '');
});

test('תנאי תשלום: הערך מהכרטיס, וכשריק — ברירת המחדל', () => {
  assert.strictEqual(C.paymentTermsLine(mk({ paymentTerms: ' שוטף + 30 ' })), 'תנאי תשלום: שוטף + 30');
  assert.strictEqual(C.paymentTermsLine(mk({})), 'תנאי תשלום: שוטף + 60 (ברירת מחדל)');
  assert.strictEqual(C.paymentTermsLine(null), 'תנאי תשלום: שוטף + 60 (ברירת מחדל)');
  assert.strictEqual(C.DEFAULT_PAYMENT_TERMS, 'שוטף + 60');
});

test('תנאי תשלום: אותה ברירת מחדל ב-js/app.js', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'js', 'app.js'), 'utf8');
  assert.ok(src.includes("const DEFAULT_PAYMENT_TERMS = '" + C.DEFAULT_PAYMENT_TERMS + "';"));
});

let failed = 0;
tests.forEach(([name, fn]) => {
  try { fn(); console.log('  V ' + name); }
  catch (e) { failed++; console.log('  X ' + name + '\n      ' + e.message); }
});
console.log(failed ? '\nנכשלו ' + failed + ' מתוך ' + tests.length
                   : '\nכל ' + tests.length + ' הבדיקות עברו');
process.exit(failed ? 1 : 0);
