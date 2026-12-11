/* CRM — אהרוני: לוגיקה טהורה, בלי DOM. נטען בעמוד לפני crm.js, ונבדק ב-Node:
   node tools/test/crm-page.test.js */
(function (root) {
    'use strict';

    var STAGES = ['חדש', 'חזרתי', 'נשלחה הצעה', 'לקוח', 'לא רלוונטי'];
    var STAGE_SLUGS = { 'חדש': 'new', 'חזרתי': 'back', 'נשלחה הצעה': 'quote', 'לקוח': 'customer', 'לא רלוונטי': 'closed' };
    var FILTERS = [
        { key: 'todo', label: 'לטיפול' },
        { key: 'tasks', label: 'משימות' },
        { key: 'round', label: 'סבב מכירות' },
        { key: 'late', label: 'לא הזמינו' },
        { key: 'חדש', label: 'חדש' },
        { key: 'חזרתי', label: 'חזרתי' },
        { key: 'נשלחה הצעה', label: 'נשלחה הצעה' },
        { key: 'לקוח', label: 'לקוח' },
        { key: 'לא רלוונטי', label: 'לא רלוונטי' },
        { key: 'all', label: 'הכל' }
    ];
    var MANUAL_SOURCES = ['וואטסאפ', 'טלפון', 'מודעה בפייסבוק', 'הפניה', 'אחר'];
    var CHANNELS = { call: 'שיחה', whatsapp: 'וואטסאפ', quote: 'הצעת מחיר', visit: 'ביקור' };
    var OUTCOMES = [
        { key: 'no_answer', label: 'לא ענה', hint: 'לחזור מחר' },
        { key: 'talked', label: 'דיברנו', hint: 'בוחרים מתי לחזור' },
        { key: 'quote_sent', label: 'שלחתי הצעת מחיר', hint: 'לחזור בעוד 3 ימים' },
        { key: 'ordered', label: 'הזמין', hint: 'הופך ללקוח' },
        { key: 'not_relevant', label: 'לא רלוונטי', hint: 'נסגר' }
    ];
    // אחרי ביקור בסבב מכירות: בלי "לא ענה", ועם ניסוח של ביקור (כמו בדף הסוכן)
    var VISIT_OUTCOMES = [
        { key: 'talked', label: 'דיברנו', hint: 'בוחרים מתי לחזור' },
        { key: 'quote_sent', label: 'השארתי הצעת מחיר', hint: 'לחזור בעוד 3 ימים' },
        { key: 'ordered', label: 'הזמין', hint: 'הופך ללקוח' },
        { key: 'not_relevant', label: 'לא רלוונטי', hint: 'נסגר' }
    ];
    // כמה תחנות בקישור אחד לגוגל מפות: בדפדפן של טלפון יש תמיכה בשלוש נקודות ביניים
    // ויעד, והיציאה היא תמיד מהמיקום הנוכחי
    var WALK_STOPS = 4;
    var DEFAULT_ROUND = 'סבב מכירות';
    var FOLLOW_DAYS = { tomorrow: 1, three: 3, week: 7 };

    // ---------- תאריכים (מחרוזות YYYY-MM-DD בזמן מקומי) ----------

    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
    function parseYmd(s) {
        var p = String(s).split('-');
        return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    }

    // skipSaturday: תאריך שמחושב מקיצור ויוצא בשבת עובר לראשון
    function addDays(day, n, skipSaturday) {
        var d = parseYmd(day);
        d.setDate(d.getDate() + n);
        if (skipSaturday && d.getDay() === 6) d.setDate(d.getDate() + 1);
        return ymd(d);
    }
    function daysBetween(a, b) { return Math.round((parseYmd(b) - parseYmd(a)) / 86400000); }
    function formatDate(day) {
        var p = String(day || '').split('-');
        return p.length === 3 ? p[2] + '.' + p[1] : '';
    }
    function formatStamp(stamp) {
        var s = String(stamp || '');
        var time = s.slice(11, 16);
        return formatDate(s.slice(0, 10)) + (time ? ' · ' + time : '');
    }
    function relativeDay(day, today) {
        if (!day) return '';
        if (day === today) return 'היום';
        if (day === addDays(today, -1)) return 'אתמול';
        return formatDate(day);
    }
    function nowStamp(d) {
        d = d || new Date();
        return ymd(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }

    // ---------- טלפון וקישורים ----------

    // אותם כללים כמו normalizePhone_ בסקריפט ה-CRM
    function normalizePhone(raw) {
        var d = String(raw == null ? '' : raw).replace(/\D/g, '');
        if (d.indexOf('00972') === 0) d = d.slice(2);
        if (d.indexOf('972') === 0) d = d.slice(3);
        if (/^[57]\d{8}$/.test(d) || /^[2-489]\d{7}$/.test(d)) d = '0' + d;
        return /^(0[57]\d{8}|0[2-489]\d{7}|1(?:599|700|800|801)\d{6})$/.test(d) ? d : '';
    }
    function formatPhone(d) {
        d = String(d || '');
        if (/^0[57]\d{8}$/.test(d)) return d.slice(0, 3) + '-' + d.slice(3);
        if (/^0[2-489]\d{7}$/.test(d)) return d.slice(0, 2) + '-' + d.slice(2);
        return d;
    }
    function waLink(phone) {
        var d = String(phone || '');
        return /^05\d{8}$/.test(d) ? 'https://wa.me/972' + d.slice(1) : '';
    }
    // דף הסוכן בוחר את הלקוח לפי customer, ויוצר אותו עם contact ו-phone אם אינו קיים
    function agentLink(c) {
        var q = '?customer=' + encodeURIComponent(c.business || c.name || '');
        if (c.name) q += '&contact=' + encodeURIComponent(c.name);
        if (c.phone) q += '&phone=' + encodeURIComponent(c.phone);
        return '/agent/' + q;
    }
    function displayName(c) { return c.business || c.name || formatPhone(c.phone) || 'ללא שם'; }
    function stageSlug(stage) { return STAGE_SLUGS[stage] || 'new'; }

    // ---------- רשימה ----------

    // ---------- סבב מכירות (אפיון 2026-12-11) ----------

    // עסק בסבב שעוד לא ביקרו בו — לא פנייה חדשה (כמו waitsForRound_ בסקריפט)
    function waitsForRound(c) { return !!c.round && !c.roundDone && c.stage === 'חדש' && !c.followUp; }
    function stopOf(c) { return Number(c.roundStop) || 9999; }
    function sortRound(list) {
        return list.slice().sort(function (a, b) {
            return cmp(a.round, b.round) || stopOf(a) - stopOf(b) || cmp(displayName(a), displayName(b));
        });
    }
    // [{ name, items, done }] — סבב אחרי סבב, והתחנות לפי סדר ההליכה
    function roundGroups(list) {
        var groups = [];
        sortRound(list.filter(function (c) { return !!c.round; })).forEach(function (c) {
            var g = groups[groups.length - 1];
            if (!g || g.name !== c.round) groups.push(g = { name: c.round, items: [], done: 0 });
            g.items.push(c);
            if (c.roundDone) g.done++;
        });
        return groups;
    }
    function walkTarget(c) { return c.address || displayName(c); }
    // מסלול הליכה בגוגל מפות מהמיקום הנוכחי, דרך התחנות הבאות שעוד לא ביקרו בהן
    function walkLink(contacts) {
        // שני עסקים באותו בניין — נקודה אחת במפה
        var stops = contacts.slice(0, WALK_STOPS).map(walkTarget)
            .filter(function (x, i, all) { return i === 0 || x !== all[i - 1]; });
        if (!stops.length) return '';
        var url = 'https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=' +
            encodeURIComponent(stops[stops.length - 1]);
        if (stops.length > 1) url += '&waypoints=' + encodeURIComponent(stops.slice(0, -1).join('|'));
        return url;
    }
    function nextStops(group) {
        return group.items.filter(function (c) { return !c.roundDone; }).slice(0, WALK_STOPS);
    }
    // הסבב שעסק חדש נכנס אליו: זה שיש בו הכי הרבה תחנות פתוחות, ואם אין — כל סבב שקיים
    function defaultRound(contacts) {
        var best = null;
        roundGroups(contacts).forEach(function (g) {
            var open = g.items.length - g.done;
            if (!best || open > best.open) best = { name: g.name, open: open };
        });
        return best ? best.name : DEFAULT_ROUND;
    }
    function nextRoundStop(contacts, name) {
        return String(1 + contacts.reduce(function (m, c) {
            return c.round === name ? Math.max(m, Number(c.roundStop) || 0) : m;
        }, 0));
    }
    function roundLine(c) {
        return ['סבב מכירות: ' + c.round, c.roundStop ? 'תחנה ' + c.roundStop : '',
            c.roundDone ? 'ביקרתי ' + formatDate(c.roundDone) : 'עוד לא ביקרתי'].filter(Boolean).join(' · ');
    }

    // תאריך חזרה שהגיע, או "חדש" בלי תאריך — חוץ מ"לא רלוונטי". ליד חדש עם
    // תאריך עתידי מחכה לתאריך שלו.
    function isTodo(c, today) {
        if (c.stage === 'לא רלוונטי') return false;
        if (c.followUp) return c.followUp <= today;
        return c.stage === 'חדש' && !waitsForRound(c);
    }
    function isOverdue(c, today) { return !!c.followUp && c.followUp < today && c.stage !== 'לא רלוונטי'; }
    function todoGroup(c, today) {
        if (c.stage === 'חדש') return 0;
        return isOverdue(c, today) ? 1 : 2;
    }
    function matchesQuery(c, query) {
        var q = String(query || '').trim().toLowerCase();
        if (!q) return true;
        if ([c.name, c.business, c.email].join(' ').toLowerCase().indexOf(q) >= 0) return true;
        var digits = q.replace(/\D/g, '');
        if (digits.length < 3) return false;
        if (digits.indexOf('972') === 0) digits = '0' + digits.slice(3);
        // הטלפון הראשי, וגם הטלפונים הנוספים מכרטיסים שמוזגו (סבב 93)
        var phones = [String(c.phone || '')].concat(String(c.phones || '').split(/\s+/)).filter(Boolean);
        return phones.some(function (phone) {
            return phone.indexOf(digits) >= 0 || phone.replace(/^0/, '').indexOf(digits) >= 0;
        });
    }
    function cmp(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
    // "לטיפול": חדשים (החדש למעלה), באיחור (הישן למעלה), של היום. "לא הזמינו": המאחר ביותר
    // למעלה. אחרים: פעולה אחרונה
    function sortContacts(list, filter, today) {
        if (filter === 'round') return sortRound(list);
        return list.slice().sort(function (a, b) {
            if (filter === 'late') return (Number(b.lateBy) || 0) - (Number(a.lateBy) || 0);
            if (filter === 'todo') {
                var ga = todoGroup(a, today), gb = todoGroup(b, today);
                if (ga !== gb) return ga - gb;
                if (ga === 0) return cmp(b.created, a.created);
                if (ga === 1) return cmp(a.followUp, b.followUp);
            }
            return cmp(b.lastActivity || b.created, a.lastActivity || a.created);
        });
    }
    function filterContacts(contacts, filter, query, today) {
        var list = contacts.filter(function (c) {
            if (!matchesQuery(c, query)) return false;
            if (filter === 'todo') return isTodo(c, today);
            if (filter === 'late') return !!c.isLate;
            if (filter === 'tasks') return false;
            if (filter === 'round') return !!c.round;
            if (filter === 'all') return true;
            return c.stage === filter;
        });
        return sortContacts(list, filter, today);
    }
    // "לטיפול" סופר אנשי קשר ומשימות שהגיע זמנן
    function counts(contacts, today, tasks) {
        var open = tasks || [];
        var r = { todo: dueTasks(open, today).length, all: contacts.length, tasks: open.length, late: 0, round: 0 };
        STAGES.forEach(function (s) { r[s] = 0; });
        contacts.forEach(function (c) {
            if (r[c.stage] != null) r[c.stage]++;
            if (isTodo(c, today)) r.todo++;
            if (c.isLate) r.late++;
            if (c.round && !c.roundDone) r.round++;
        });
        return r;
    }

    // ---------- תאריך חזרה ----------

    function followUpFor(choice, today) {
        if (choice === 'today') return today;
        if (!FOLLOW_DAYS[choice]) return '';
        return addDays(today, FOLLOW_DAYS[choice], true);
    }
    function followUpValue(c, today) {
        if (!c.followUp) return '';
        if (c.followUp < today) {
            var n = daysBetween(c.followUp, today);
            return n === 1 ? 'באיחור יום' : 'באיחור ' + n + ' ימים';
        }
        if (c.followUp === today) return 'היום';
        if (c.followUp === addDays(today, 1)) return 'מחר';
        return formatDate(c.followUp);
    }
    function followUpLabel(c, today) {
        var v = followUpValue(c, today);
        if (!v) return '';
        return v.indexOf('באיחור') === 0 ? 'לחזור — ' + v : 'לחזור ' + v;
    }
    // ordersView ("לקוח" ו"לא הזמינו"): "הזמנה אחרונה לפני N ימים" במקום תאריך הפעולה האחרונה
    function subLine(c, today, ordersView) {
        var parts = [];
        if (c.business && c.name) parts.push(c.name);
        // הצעת מחיר שעוד לא הגיעה אחריה הזמנה — במקום המקור (אפיון 2026-12-01)
        if (c.openQuote && !ordersView) parts.push('הצעת מחיר מ-' + formatDate(c.openQuote));
        else if (c.source) parts.push(c.source);
        var when = (ordersView && orderSubLine(c)) ||
            relativeDay(String(c.lastActivity || c.created || '').slice(0, 10), today);
        if (when) parts.push(when);
        return parts.join(' · ');
    }

    // ---------- חלון התוצאה ----------

    function outcomesFor(channel) {
        if (channel === 'visit') return VISIT_OUTCOMES.slice();
        if (channel !== 'quote') return OUTCOMES.slice();
        var first = OUTCOMES.filter(function (o) { return o.key === 'quote_sent'; });
        return first.concat(OUTCOMES.filter(function (o) { return o.key !== 'quote_sent'; }));
    }
    function applyOutcome(c, key, channel, today, follow, note, recordOrder) {
        var fields = {};
        var label = '';
        outcomesFor(channel).forEach(function (o) { if (o.key === key) label = o.label; });
        if (key === 'no_answer') {
            if (c.stage === 'חדש') fields.stage = 'חזרתי';
            fields.followUp = addDays(today, 1, true);
        } else if (key === 'talked') {
            if (c.stage === 'חדש') fields.stage = 'חזרתי';
            fields.followUp = followUpFor(follow || 'tomorrow', today);
        } else if (key === 'quote_sent') {
            if (c.stage !== 'לקוח') fields.stage = 'נשלחה הצעה';
            fields.followUp = addDays(today, 3, true);
        } else if (key === 'ordered') {
            fields.stage = 'לקוח';
            fields.followUp = '';
            // "הזמין" — הזמנה לכל דבר; בלי רישום (כבר יש הזמנה היום) — רק הערוץ, כמו קודם
            if (recordOrder !== false) {
                return {
                    fields: fields,
                    activity: { type: 'הזמנה', text: 'דרך ' + (CHANNELS[channel] || 'שיחה') + (note ? ' — ' + note : '') }
                };
            }
        } else if (key === 'not_relevant') {
            fields.stage = 'לא רלוונטי';
            fields.followUp = '';
        }
        return {
            fields: fields,
            activity: { type: CHANNELS[channel] || 'שיחה', text: label + (note ? ' — ' + note : '') }
        };
    }

    // ---------- הזמנות וקצב ----------

    function sinceLabel(n) {
        if (n === 0) return 'היום';
        if (n === 1) return 'אתמול';
        return 'לפני ' + n + ' ימים';
    }
    // "4 הזמנות · אחרונה לפני 52 ימים · בדרך כלל כל 30 יום"
    function ordersLine(c) {
        var n = Number(c.orders) || 0;
        if (!n || c.daysSinceOrder == null || c.daysSinceOrder === '') return 'אין הזמנה רשומה';
        var parts = [n === 1 ? 'הזמנה אחת' : n + ' הזמנות', 'אחרונה ' + sinceLabel(Number(c.daysSinceOrder))];
        var r = Number(c.rhythm) || 0;
        if (r) parts.push('בדרך כלל כל ' + r + (r <= 10 ? ' ימים' : ' יום'));
        return parts.join(' · ');
    }
    function lateLabel(c) {
        if (!c.isLate) return '';
        var n = Number(c.lateBy) || 0;
        return n === 1 ? 'מאחר ביום' : 'מאחר ב-' + n + ' ימים';
    }
    // בשורות של "לקוח" ו"לא הזמינו"
    function orderSubLine(c) {
        if (c.daysSinceOrder == null || c.daysSinceOrder === '') return '';
        return 'הזמנה אחרונה ' + sinceLabel(Number(c.daysSinceOrder));
    }
    function orderOn(activities, contactId, day) {
        return activities.some(function (a) {
            return a.contactId === contactId && a.type === 'הזמנה' && String(a.at).slice(0, 10) === day;
        });
    }
    // רק הזמנה שנרשמה מהעמוד ואין לה מספר אפשר לבטל
    function isManualOrder(a) { return a.type === 'הזמנה' && a.by === 'עמוד' && !a.orderId; }

    // ---------- משימות ----------

    function isTaskDue(t, today) { return !t.done && t.due <= today; }
    function isTaskLate(t, today) { return !t.done && t.due < today; }
    // לפי תאריך; באותו יום — בלי שעה קודם, ואחריהן לפי השעה
    function sortTasks(tasks) {
        return tasks.slice().sort(function (a, b) {
            if (a.due !== b.due) return cmp(a.due, b.due);
            if (!a.time !== !b.time) return a.time ? 1 : -1;
            return cmp(a.time, b.time);
        });
    }
    function dueTasks(tasks, today) {
        return sortTasks((tasks || []).filter(function (t) { return isTaskDue(t, today); }));
    }
    function openTasksOf(tasks, contactId) {
        return sortTasks((tasks || []).filter(function (t) { return !t.done && t.contactId === contactId; }));
    }
    function taskDueLabel(t, today) {
        var time = t.time ? ' ' + t.time : '';
        if (t.due < today) {
            var n = daysBetween(t.due, today);
            return n === 1 ? 'באיחור יום' : 'באיחור ' + n + ' ימים';
        }
        if (t.due === today) return 'היום' + time;
        if (t.due === addDays(today, 1)) return 'מחר' + time;
        return formatDate(t.due) + time;
    }
    function validateTask(input) {
        if (!String(input.text || '').trim()) return 'צריך לכתוב מה המשימה.';
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(input.due || ''))) return 'צריך לבחור תאריך.';
        if (input.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) return 'השעה לא תקינה.';
        return '';
    }
    // חיפוש במשימות: הטקסט או שם הלקוח
    function taskMatchesQuery(t, contact, query) {
        var q = String(query || '').trim().toLowerCase();
        if (!q) return true;
        return (t.text + ' ' + (contact ? displayName(contact) : '')).toLowerCase().indexOf(q) >= 0;
    }

    // ---------- טופס ----------

    function findByPhone(contacts, raw) {
        var p = normalizePhone(raw);
        if (!p) return null;
        for (var i = 0; i < contacts.length; i++) if (contacts[i].phone === p) return contacts[i];
        return null;
    }
    function validateNew(input, mode) {
        var raw = String(input.phone || '').trim();
        if (mode !== 'edit' && !raw) return 'צריך מספר טלפון.';
        if (raw && !normalizePhone(raw)) return 'מספר הטלפון לא תקין — למשל 050-1234567.';
        if (!String(input.name || '').trim() && !String(input.business || '').trim()) return 'צריך שם או שם עסק.';
        return '';
    }

    // ---------- ייבוא ----------

    function importLines(s, done) {
        var lines = [];
        var filled = Number(s.itemsFilled) || 0;
        if (!done && !s.activities && !filled) {
            lines.push('אין מה לייבא — הכל כבר כאן.');
        } else if (s.activities || !filled) {
            lines.push((done ? 'יובאו ' : 'ייובאו ') + s.activities + ' הזמנות ובקשות: ' +
                s.created + ' אנשי קשר חדשים, ' + s.updated + ' קיימים מתעדכנים.');
        }
        // הזמנות שיובאו לפני 5.11.26 בלי פריטים מקבלות אותם מהגיליון (אפיון 2026-12-01)
        if (filled) {
            lines.push((done ? 'הושלם' : 'יושלם') + ' פירוט פריטים ' +
                (filled === 1 ? 'להזמנה אחת שכבר רשומה.' : 'ל-' + filled + ' הזמנות שכבר רשומות.'));
        }
        var sk = s.skipped || {};
        var names = [['chain', 'רשת החנויות'], ['committee', 'ועד העובדים'], ['consumer', 'הזמנות צרכן'],
            ['test', 'שורות בדיקה'], ['noKey', 'בלי טלפון ובלי עסק'], ['unknown', 'קידומת לא מוכרת'],
            ['existing', 'כבר קיימים']];
        var parts = names.filter(function (n) { return sk[n[0]]; })
            .map(function (n) { return n[1] + ' ' + sk[n[0]]; });
        if (parts.length) lines.push('דולגו: ' + parts.join(' · ') + '.');
        return lines;
    }

    // ---------- מחירון לקוח (אפיון 2026-11-15) ----------

    // המחירים של כרטיס אחד. השם מ-products.csv כשיש (names), אחרת השם שנשמר. לפי שם.
    function pricesFor(prices, contactId, names) {
        return (prices || [])
            .filter(function (p) { return p && p.contactId === contactId && Number(p.price) > 0; })
            .map(function (p) {
                return {
                    productId: p.productId,
                    name: (names && names[p.productId]) || p.name || p.productId,
                    price: Number(p.price),
                    updated: p.updated || '',
                    source: p.source || ''
                };
            })
            .sort(function (a, b) { return a.name.localeCompare(b.name, 'he'); });
    }

    function formatPrice(n) { return Number(n).toFixed(2) + ' ₪'; }

    // חיפוש מוצר להוספת מחיר: חלק מהשם, או המזהה המדויק
    function productMatches(products, query, limit) {
        var q = String(query || '').trim().toLowerCase();
        if (!q) return [];
        return (products || []).filter(function (p) {
            return p && p.id && (String(p.name || '').toLowerCase().indexOf(q) >= 0 || String(p.id).toLowerCase() === q);
        }).slice(0, limit || 8);
    }

    // ---------- העלאת פריטים מריווחית ----------

    // אזהרה לפני שמירה של רשימה שנראית ישנה (16.11.26: הועלה ייצוא מלפני מילוי המספרים
    // הקטלוגיים, ובדף הסוכן נשארו 580 פריטים במקום 1,841). שני סימנים:
    // רוב הפריטים בקובץ בלי מספר קטלוגי, או הרבה פחות פריטים ממה ששמור עכשיו (פחות מ-80%).
    function itemsUploadWarning(parsed, storedCount) {
        var found = (parsed && parsed.items ? parsed.items.length : 0);
        var noCatalog = (parsed && parsed.noCatalog) || 0;
        var n = function (x) { return Number(x).toLocaleString('en-US'); };
        if (noCatalog > found) {
            return 'ל-' + n(noCatalog) + ' פריטים בקובץ אין מספר קטלוגי, ונשמרים רק ' + n(found) +
                '. זה נראה כמו ייצוא ישן, מלפני שמילאת מספרים קטלוגיים בריווחית — כדאי לייצא מחדש.';
        }
        if (storedCount > 0 && found < storedCount * 0.8) {
            return 'בקובץ ' + n(found) + ' פריטים, ועכשיו שמורים ' + n(storedCount) +
                '. הפריטים החסרים ייעלמו מהחיפוש בדף הסוכן — כדאי לוודא שזה הייצוא העדכני.';
        }
        return '';
    }

    // ---------- הזמנות (אפיון 2026-11-17) ----------

    var ORDER_STATUSES = ['חדשה', 'נקלטה בריווחית', 'סופקה', 'חשבונית הופקה', 'בוטלה'];
    var ORDER_FILTERS = [
        { key: 'open', label: 'פתוחות' }, { key: 'חדשה', label: 'חדשות' },
        { key: 'נקלטה בריווחית', label: 'נקלטו' }, { key: 'סופקה', label: 'סופקו' }, { key: 'all', label: 'הכל' }
    ];
    var NEXT = { 'חדשה': 'נקלטה בריווחית', 'נקלטה בריווחית': 'סופקה', 'סופקה': 'חשבונית הופקה' };
    var NEXT_LABEL = { 'חדשה': 'נקלטה', 'נקלטה בריווחית': 'סופקה', 'סופקה': 'חשבונית' };
    // צבעי התגים — המחלקות הקיימות של השלבים ב-CRM
    var STATUS_SLUGS = { 'חדשה': 'new', 'נקלטה בריווחית': 'quote', 'סופקה': 'back',
        'חשבונית הופקה': 'customer', 'בוטלה': 'closed' };

    function isOpenOrder(o) { return o.status !== 'חשבונית הופקה' && o.status !== 'בוטלה'; }

    function filterOrders(orders, key) {
        return (orders || []).filter(function (o) {
            if (key === 'all') return true;
            if (key === 'open') return isOpenOrder(o);
            return o.status === key;
        });
    }

    function orderCounts(orders) {
        var out = { open: 0, 'חדשה': 0, 'נקלטה בריווחית': 0, 'סופקה': 0, all: 0 };
        (orders || []).forEach(function (o) {
            out.all++;
            if (isOpenOrder(o)) out.open++;
            if (o.status in out) out[o.status]++;
        });
        return out;
    }

    function nextStatus(s) { return NEXT[s] || null; }
    function nextStatusLabel(s) { return NEXT_LABEL[s] || ''; }
    function statusSlug(s) { return STATUS_SLUGS[s] || 'new'; }

    // ימים בסדר שבו ההזמנות מגיעות (החדש קודם); בלי תאריך — בסוף
    function groupOrdersByDay(orders) {
        var groups = [];
        var byDay = {};
        (orders || []).forEach(function (o) {
            var day = String(o.receivedAt || '').slice(0, 10);
            if (!byDay[day]) { byDay[day] = { day: day, orders: [], chain: 0 }; groups.push(byDay[day]); }
            byDay[day].orders.push(o);
            if (o.channel === 'רשת') byDay[day].chain++;
        });
        return groups.filter(function (g) { return g.day; }).concat(groups.filter(function (g) { return !g.day; }));
    }

    function orderRowSub(o) {
        var parts = [o.orderId, o.channel];
        if (Number(o.totalItems) > 0) parts.push(o.totalItems + ' פריטים');
        if (Number(o.totalPrice) > 0) parts.push(Number(o.totalPrice).toFixed(2) + ' ₪');
        return parts.filter(Boolean).join(' · ');
    }

    // ---------- סכומים וקטגוריות בכרטיס (אפיון 2026-12-01) ----------

    // הסכום שבטקסט של הזמנה ("12 פריטים · 345.00 ₪ · מדף הסוכן"), כפי שהסקריפט כותב
    // אותו. הזמנה שנרשמה ידנית — בלי סכום.
    function orderAmount(a) {
        if (!a || a.type !== 'הזמנה') return 0;
        var m = /(\d+(?:\.\d+)?) ₪/.exec(String(a.text || ''));
        return m ? Number(m[1]) : 0;
    }
    function spendStats(activities, contactId, today) {
        var r = { month: 0, year: 0, avg: 0, priced: 0, unpriced: 0 };
        var sum = 0;
        (activities || []).forEach(function (a) {
            if (!a || a.contactId !== contactId || a.type !== 'הזמנה') return;
            var n = orderAmount(a);
            if (!n) { r.unpriced++; return; }
            r.priced++;
            sum += n;
            var d = String(a.at || '');
            if (d.slice(0, 4) === today.slice(0, 4)) {
                r.year += n;
                if (d.slice(0, 7) === today.slice(0, 7)) r.month += n;
            }
        });
        r.avg = r.priced ? sum / r.priced : 0;
        return r;
    }
    function formatShekel(n) {
        return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' ₪';
    }
    // "החודש 1,240 ₪ · השנה 8,930 ₪ · הזמנה ממוצעת 412 ₪"; בלי אף הזמנה עם סכום — ריק
    function spendLine(s) {
        if (!s || !s.priced) return '';
        var line = 'החודש ' + formatShekel(s.month) + ' · השנה ' + formatShekel(s.year) +
            ' · הזמנה ממוצעת ' + formatShekel(s.avg);
        if (s.unpriced) line += ' (' + (s.unpriced === 1 ? 'הזמנה אחת' : s.unpriced + ' הזמנות') + ' בלי סכום)';
        return line;
    }

    // תנאי התשלום בהצעת המחיר מדף הסוכן (אפיון 2026-12-02). אותו קבוע כמו ב-js/app.js —
    // tools/test/crm-page.test.js בודק ששניהם זהים.
    var DEFAULT_PAYMENT_TERMS = 'שוטף + 60';
    function paymentTermsLine(c) {
        var t = String((c && c.paymentTerms) || '').trim();
        return 'תנאי תשלום: ' + (t || DEFAULT_PAYMENT_TERMS + ' (ברירת מחדל)');
    }

    var OTHER_CATEGORY = 'פריטים מריווחית';
    // לכל קטגוריה — בכמה הזמנות של הלקוח הופיע ממנה לפחות פריט אחד. פריט שאינו בקטלוג
    // (RV- או מוצר שנמחק) — "פריטים מריווחית". notBought — בסדר הקטגוריות ב-products.csv.
    function categoryStats(activities, contactId, products) {
        var catOf = {};
        var order = [];
        (products || []).forEach(function (p) {
            if (!p || !p.category) return;
            catOf[p.id] = p.category;
            if (order.indexOf(p.category) < 0) order.push(p.category);
        });
        var counts = {};
        var withItems = 0;
        (activities || []).forEach(function (a) {
            if (!a || a.contactId !== contactId || a.type !== 'הזמנה' || !a.items) return;
            var items;
            try { items = JSON.parse(a.items); } catch (e) { return; }
            if (!Array.isArray(items) || !items.length) return;
            withItems++;
            var here = {};
            items.forEach(function (it) {
                var cat = catOf[it && it.id] || OTHER_CATEGORY;
                if (here[cat]) return;
                here[cat] = true;
                counts[cat] = (counts[cat] || 0) + 1;
            });
        });
        var bought = Object.keys(counts).map(function (k) { return { category: k, orders: counts[k] }; })
            .sort(function (a, b) {
                return b.orders - a.orders ||
                    (a.category === OTHER_CATEGORY ? 1 : 0) - (b.category === OTHER_CATEGORY ? 1 : 0) ||
                    order.indexOf(a.category) - order.indexOf(b.category);
            });
        return {
            bought: bought,
            notBought: order.filter(function (k) { return !counts[k]; }),
            withItems: withItems
        };
    }

    // ---------- דוח חודשי (אפיון 2026-12-01) ----------

    var MONTHS_HE = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט',
        'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
    function monthLabel(month) {
        return MONTHS_HE[Number(String(month).slice(5, 7)) - 1] + ' ' + String(month).slice(0, 4);
    }
    function prevMonthOf(month) {
        var y = Number(month.slice(0, 4));
        var m = Number(month.slice(5, 7)) - 1;
        if (m === 0) { y--; m = 12; }
        return y + '-' + pad(m);
    }
    // n החודשים האחרונים, מהנוכחי אחורה
    function reportMonths(today, n) {
        var out = [];
        var m = today.slice(0, 7);
        for (var i = 0; i < n; i++) {
            out.push({ month: m, label: monthLabel(m) + (i === 0 ? ' (עד היום)' : ''), current: i === 0 });
            m = prevMonthOf(m);
        }
        return out;
    }
    function defaultReportMonth(today) { return prevMonthOf(today.slice(0, 7)); }
    // "+3 הזמנות, +1,240 ₪" — כמו reportDiff_ בסקריפט
    function reportDiff(cur, prev) {
        if (!cur || !prev) return '';
        var dc = cur.count - prev.count;
        var da = cur.amount - prev.amount;
        var sign = function (n) { return n < 0 ? '-' : '+'; };
        return sign(dc) + Math.abs(dc) + (Math.abs(dc) === 1 ? ' הזמנה' : ' הזמנות') + ', ' +
            (Math.round(Math.abs(da)) ? sign(da) : '+') + formatShekel(Math.abs(da));
    }

    var CrmCore = {
        STAGES: STAGES, FILTERS: FILTERS, MANUAL_SOURCES: MANUAL_SOURCES, CHANNELS: CHANNELS,
        OUTCOMES: OUTCOMES, ymd: ymd, addDays: addDays, daysBetween: daysBetween,
        formatDate: formatDate, formatStamp: formatStamp, relativeDay: relativeDay,
        nowStamp: nowStamp, normalizePhone: normalizePhone, formatPhone: formatPhone,
        waLink: waLink, agentLink: agentLink, displayName: displayName, stageSlug: stageSlug,
        isTodo: isTodo, isOverdue: isOverdue, filterContacts: filterContacts, counts: counts,
        followUpFor: followUpFor, followUpValue: followUpValue, followUpLabel: followUpLabel,
        subLine: subLine, outcomesFor: outcomesFor, applyOutcome: applyOutcome,
        findByPhone: findByPhone, validateNew: validateNew, importLines: importLines,
        ordersLine: ordersLine, lateLabel: lateLabel, orderSubLine: orderSubLine, orderOn: orderOn,
        isManualOrder: isManualOrder, isTaskDue: isTaskDue, isTaskLate: isTaskLate, sortTasks: sortTasks,
        dueTasks: dueTasks, openTasksOf: openTasksOf, taskDueLabel: taskDueLabel, validateTask: validateTask,
        taskMatchesQuery: taskMatchesQuery,
        pricesFor: pricesFor, formatPrice: formatPrice, productMatches: productMatches,
        itemsUploadWarning: itemsUploadWarning,
        ORDER_STATUSES: ORDER_STATUSES, ORDER_FILTERS: ORDER_FILTERS, filterOrders: filterOrders,
        orderCounts: orderCounts, nextStatus: nextStatus, nextStatusLabel: nextStatusLabel,
        statusSlug: statusSlug, groupOrdersByDay: groupOrdersByDay, orderRowSub: orderRowSub,
        orderAmount: orderAmount, spendStats: spendStats, formatShekel: formatShekel, spendLine: spendLine,
        categoryStats: categoryStats, monthLabel: monthLabel, prevMonthOf: prevMonthOf,
        reportMonths: reportMonths, defaultReportMonth: defaultReportMonth, reportDiff: reportDiff,
        waitsForRound: waitsForRound, roundGroups: roundGroups, nextStops: nextStops, walkLink: walkLink,
        defaultRound: defaultRound, nextRoundStop: nextRoundStop, roundLine: roundLine,
        DEFAULT_PAYMENT_TERMS: DEFAULT_PAYMENT_TERMS, paymentTermsLine: paymentTermsLine
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = CrmCore;
    else root.CrmCore = CrmCore;
})(this);
