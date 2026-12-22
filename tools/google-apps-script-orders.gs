/**
 * ניהול הזמנות בגיליון גוגל - אהרוני שיווק והפצה
 * ==================================================
 *
 * מה הקוד הזה עושה:
 * כל הזמנה שנשלחת מהאתר (וואטסאפ/מייל) נרשמת אוטומטית כשורה בגיליון גוגל,
 * כולל פרטי הלקוח החדשים (שם עסק, טלפון, כתובת), עם עמודת סטטוס לניהול.
 * בנוסף נשלח אליך מייל התראה על כל הזמנה חדשה.
 *
 * הוראות התקנה (5 דקות, פעם אחת):
 * 1. פתח את https://script.google.com והתחבר עם חשבון הגוגל שלך.
 * 2. פתח את הפרויקט הקיים שמטפל בהזמנות (זה שמחובר לאתר),
 *    או צור פרויקט חדש (New project).
 * 3. מחק את הקוד הקיים בעורך והדבק את כל הקובץ הזה במקומו.
 * 4. בשורה למטה, החלף את YOUR_SPREADSHEET_ID במזהה של גיליון גוגל שלך:
 *    - צור גיליון חדש ב-https://sheets.google.com בשם "הזמנות אהרוני"
 *    - המזהה הוא החלק הארוך בכתובת: docs.google.com/spreadsheets/d/<המזהה>/edit
 * 5. לחץ Deploy (פריסה) -> New deployment -> סוג: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 *    - לחץ Deploy והעתק את הקישור (URL) שמתקבל.
 * 6. אם יצרת פרויקט חדש: פתח את הקובץ js/app.js באתר, ובשורה 3
 *    (GOOGLE_SCRIPT_WEBHOOK_URL) הדבק את הקישור החדש.
 *    אם עדכנת את הפרויקט הקיים: בחר Deploy -> Manage deployments -> ערוך
 *    את הפריסה הקיימת ל-New version - והקישור באתר נשאר אותו דבר.
 */

// ===== הגדרות =====
var SPREADSHEET_ID = 'YOUR_SPREADSHEET_ID'; // <-- החלף במזהה הגיליון שלך
var SHEET_NAME = 'הזמנות';
var NOTIFY_EMAIL = 'meiraroam@gmail.com';   // מייל להתראות על הזמנה חדשה

// ניקוי קלט: טקסט בלבד, בלי תווי בקרה, באורך מוגבל
function clean_(value, maxLen) {
  var s = String(value == null ? '' : value);
  s = s.replace(/[\x00-\x09\x0B-\x1F\x7F]/g, ' ');
  // מניעת formula injection בגיליון (=, +, -, @ בתחילת תא)
  if (/^[=+@\t\r-]/.test(s)) s = "'" + s;
  return s.slice(0, maxLen || 200);
}

// כתובת התמונה הממוזערת. הקבצים נוצרים ב-tools/make_pdf_thumbs.py.
// חובה JPEG — appendInlineImage של Docs אינו מקבל WebP, ו-155 מ-176
// תמונות המוצר באתר הן webp.
function thumbUrl_(id) {
  return 'https://aroam.co.il/images/thumbs/' + encodeURIComponent(String(id || '')) + '.jpg';
}

/**
 * קישור שפותח את ההזמנה בדף הסוכן לצורך תמחור.
 * מוחזר רק כשלהזמנה אין מחירים — כלומר רק מהקטלוג העסקי. בקטלוגי
 * הטיפוח והוועד המחירים כבר סופיים, ודף הסוכן ממילא טוען products.csv בלבד.
 */
function quoteLink_(data) {
  // הקישור נועד להזמנה שהלקוח שלח **בלי לראות מחירים** (הקטלוג העסקי), כדי
  // שאפשר יהיה לתמחר אותה בדף הסוכן. עד 20.08 התנאי היה "totalPrice ריק",
  // אבל האתר שולח סכום מחושב גם כשהמחירים מוסתרים — ל-118 מ-176 המוצרים
  // ב-products.csv יש מחיר — ולכן הקישור לא נבנה אף פעם.
  // showPrices מגיע מהאתר; כשהוא חסר (app.js ישן בקאש) חוזרים לתנאי הישן.
  var pricesHidden = data.showPrices === false;
  if (!pricesHidden && Number(data.totalPrice) > 0) return '';
  var items = data.items || [];
  if (!items.length) return '';

  var parts = [];
  for (var i = 0; i < items.length; i++) {
    if (!items[i].id || !(Number(items[i].qty) > 0)) continue;
    parts.push(encodeURIComponent(items[i].id) + ':' + Number(items[i].qty));
  }
  if (!parts.length) return '';

  var cust = data.customer || {};
  var name = cust.business || cust.contact || '';
  return 'https://aroam.co.il/agent/?cart=' + parts.join(',') +
         (name ? '&customer=' + encodeURIComponent(name) : '');
}

/**
 * מסמך פרטי העסקה לצרכן — סעיף 14ג(ב) וסעיף 14ט(ד) לחוק הגנת הצרכן.
 * בעסקת מכר מרחוק העוסק חייב למסור לצרכן בכתב, לא יאוחר ממועד האספקה,
 * מסמך עם פרטי העוסק, המוצרים, המחיר ותנאי התשלום, דרכי הביטול, היצרן
 * והאחריות. פרסום התקנון באתר לא מספיק — המסמך צריך להימסר ללקוח.
 * הזמנות של צרכנים מגיעות בלי כתובת דוא״ל, ולכן המייל לרועי כולל את
 * המסמך וקישור שפותח וואטסאפ ללקוח עם המסמך מוכן לשליחה.
 */
function isConsumerOrder_(data) {
  var id = String((data && data.orderId) || '');
  // AR = קטלוג הטיפוח (וגם הקטלוג העסקי, שבו showPrices:false), VD = עובדים.
  // SL סוכן, RS/RA רשת חנויות ו-HM בקשת הצעת מחיר — לקוחות עסקיים.
  if (!/^(AR|VD)-/.test(id)) return false;
  // בלי השדה (app.js ישן בקאש) לא מנחשים: חוק הגנת הצרכן לא חל על לקוח עסקי
  return data.showPrices === true;
}

// מספר וואטסאפ בפורמט בינלאומי — נייד ישראלי בלבד (לקווי אין וואטסאפ)
function waPhone_(raw) {
  var d = String(raw || '').replace(/\D/g, '');
  if (d.indexOf('00972') === 0) d = d.slice(2);
  if (d.indexOf('972') === 0) d = d.slice(3);
  if (d.charAt(0) === '0') d = d.slice(1);
  return /^5\d{8}$/.test(d) ? '972' + d : '';
}

function consumerDoc_(data) {
  var c = data.customer || {};
  var money = function (v) { return Number(v).toFixed(2) + ' ₪'; };
  var lines = [
    'פרטי העסקה — אהרוני שיווק והפצה',
    'עוסק מורשה 059291906 · היצירה 16, אור יהודה',
    'טלפון 03-6346236 · meiraroam@gmail.com',
    '',
    'הזמנה ' + clean_(data.orderId, 30) + (data.date ? ' (' + clean_(data.date, 20) + ')' : '')
  ];
  (data.items || []).slice(0, 200).forEach(function (it) {
    var l = '• ' + clean_(it.name, 120) + ' × ' + clean_(it.qty, 10);
    if (Number(it.total) > 0) l += ' — ' + money(it.total);
    if (Number(it.free) > 0) l += ' (מבצע ' + clean_(it.bundle, 10) + ', ' + clean_(it.free, 10) + ' חינם)';
    lines.push(l);
  });
  if (Number(data.discount) > 0) lines.push('הנחה: -' + money(data.discount));
  if (c.shipping) {
    lines.push('אספקה: ' + clean_(c.shipping, 60) + ' — ' +
      (Number(data.shipping) > 0 ? money(data.shipping) : 'ללא עלות'));
  }
  if (Number(data.totalPrice) > 0) lines.push('סה״כ לתשלום, כולל מע״מ: ' + money(data.totalPrice));
  if (c.payment) lines.push('תשלום: ' + clean_(c.payment, 80));
  lines.push(
    '',
    'יצרן וארץ ייצור: מצוינים על אריזת כל מוצר.',
    'אחריות: אחריות היצרן או היבואן כמפורט על המוצר. מוצר פגום או שונה מההזמנה — נחליף או נזכה במלואו.',
    '',
    'ביטול העסקה: אפשר לבטל עד 14 יום מקבלת המוצרים או מסמך זה, לפי המאוחר; ' +
    'אזרח ותיק (65 ומעלה), אדם עם מוגבלות או עולה חדש — עד 4 חודשים. ' +
    'דמי ביטול: עד 5% או 100 ₪, הנמוך מביניהם; בביטול בגלל פגם, אי-התאמה או איחור באספקה — בלי דמי ביטול. ' +
    'ההחזר — תוך 14 יום מקבלת הודעת הביטול. אי אפשר לבטל מוצרים שיוצרו במיוחד בשבילך.',
    'איך מבטלים: בטלפון 03-6346236, בדוא״ל meiraroam@gmail.com, בדואר רשום להיצירה 16 אור יהודה, ' +
    'או בטופס https://aroam.co.il/cancel/ — עם שם מלא ומספר תעודת זהות.',
    'התקנון המלא: https://aroam.co.il/terms/'
  );
  return lines.join('\n');
}

function consumerDocLink_(data) {
  if (!isConsumerOrder_(data)) return '';
  var phone = waPhone_((data.customer || {}).phone);
  return phone ? 'https://wa.me/' + phone + '?text=' + encodeURIComponent(consumerDoc_(data)) : '';
}

/**
 * מבנה טבלת המוצרים.
 * ב-Docs עמודה 0 מרונדרת בצד שמאל, ולכן הסדר הפוך לסדר הקריאה:
 * העמודה הראשונה היא הכמות (שמאל) והאחרונה היא התמונה (ימין).
 * תא התמונה נשאר ריק כאן — התמונה מצוירת בשלב הציור לפי images[].
 */
function orderColumns_(data) {
  var items = data.items || [];
  var hasPrices = Number(data.totalPrice) > 0;

  var headers = hasPrices
    ? ['סה״כ', 'מחיר ליח׳', 'כמות', 'יחידה', 'מק״ט', 'מוצר', 'תמונה']
    : ['כמות', 'יחידה', 'מק״ט', 'מוצר', 'תמונה'];

  var qtyCol = hasPrices ? 2 : 0;
  var nameCol = headers.length - 2;
  var imageCol = headers.length - 1;

  var rows = [], images = [];
  for (var i = 0; i < items.length; i++) {
    var it = items[i];

    var name = clean_(it.name, 120);
    if (it.category) {
      name += '\n' + clean_(it.category, 60);
    }
    if (Number(it.free) > 0) {
      name += '\nמבצע ' + clean_(it.bundle, 10) + ' — ' + clean_(it.free, 10) + ' חינם';
    }

    // תא טקסט ריק מפיל את בניית ה-Doc, וההזמנה יוצאת בלי PDF. פריט מריווחית
    // (דף הסוכן) מגיע בלי יחידה — ולכן מקף במקום ריק.
    var unit = clean_(it.unit, 20) || '—';
    var code = clean_(it.id, 30) || '—';
    var row = hasPrices
      ? [Number(it.total || 0).toFixed(2) + ' ₪',
         Number(it.price || 0).toFixed(2) + ' ₪',
         String(it.qty), unit, code, name, '']
      : [String(it.qty), unit, code, name, ''];

    rows.push(row);
    images.push(it.image && it.id ? thumbUrl_(it.id) : null);
  }

  return {
    headers: headers, rows: rows, images: images,
    hasPrices: hasPrices, qtyCol: qtyCol, nameCol: nameCol, imageCol: imageCol
  };
}

// ===== תעודת הזמנה כמסמך Google Docs -> PDF =====
// מבוסס על .superpowers/sdd/order-doc-reference.gs (הספייק שאושר על ידי רועי),
// אך גנרי: מבנה הטבלה (עמודות/רוחבים/מחירים) מגיע מ-orderColumns_(data)
// ולא קשיח כאן. פלטת המותג בלבד.
var OD_G = '#1A4231', OD_M = '#639C7D', OD_P = '#8FD6A3',
    OD_L = '#DFE9E3', OD_BG = '#F7FBF8', OD_GY = '#6B7B72';

function tight_(p) {
  p.setSpacingBefore(0).setSpacingAfter(0).setLineSpacing(1.05);
  return p;
}

function kv_(cell, k, v) {
  var s = k + '   ' + v;
  var p = tight_(cell.appendParagraph(s));
  p.setAlignment(DocumentApp.HorizontalAlignment.RIGHT);
  var t = p.editAsText();
  t.setFontFamily('Arial').setFontSize(9.5).setBold(false);
  t.setForegroundColor(0, k.length - 1, OD_GY);
  t.setForegroundColor(k.length, s.length - 1, '#22312A');
  t.setBold(k.length + 3, s.length - 1, true);
  return p;
}

// הזמנה מעמוד רשת החנויות. הזיהוי הוא קידומת מספר ההזמנה (RS-), שנקבעת
// ב-CATALOG_CONFIG.orderPrefix של אותו עמוד — כך אין תלות בשדה חדש בפיילוד,
// והתעודה משתנה מיד עם עדכון הסקריפט בלי להמתין ל-push של האתר.
function isBranchOrder_(data) {
  // RS- היא הזמנת הסניף כפי שנשלחה לגיליון הממתינות. מה שמגיע לסקריפט הזה
  // הוא ההזמנה *המאושרת*, ו-forwardPayload_ שולח בה orderId: approvedId —
  // כלומר RA-. עד 27.8 נבדק RS- בלבד, ולכן רצועת הסניף לא רונדרה מעולם.
  return /^R[SA]-/.test(String((data && data.orderId) || ''));
}

var HE_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני',
  'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

/**
 * חודש ההזמנה בעברית. שני מקורות שולחים לכאן תאריך בשני פורמטים שונים:
 * האתר שולח YYYY-MM-DD, וסקריפט הממתינות בונה DD.MM.YYYY. תאריך שלא נקרא
 * נופל לחודש הנוכחי במקום להפיל את יצירת הקובץ.
 */
function orderMonth_(data) {
  var raw = String((data && data.date) || '');
  var iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  var dmy = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  var y, m;
  if (iso) { y = Number(iso[1]); m = Number(iso[2]); }
  else if (dmy) { y = Number(dmy[3]); m = Number(dmy[2]); }
  else { var now = new Date(); y = now.getFullYear(); m = now.getMonth() + 1; }
  if (!(m >= 1 && m <= 12)) { var n2 = new Date(); y = n2.getFullYear(); m = n2.getMonth() + 1; }
  return HE_MONTHS[m - 1] + ' ' + y;
}

/**
 * שם קובץ התעודה: שם הסניף (מרכז קניות + חנות) וחודש ההזמנה, כדי שאפשר
 * יהיה לתייק 63 קבצים מגל אחד בלי לפתוח אותם. עד 27.8 השם היה מספר
 * ההזמנה בלבד. בלי שם עסק — נופלים חזרה למספר ההזמנה.
 */
function pdfName_(data) {
  var who = String((data && data.customer && data.customer.business) || '')
    .replace(/[\x00-\x1F\x7F]/g, '').trim();
  var base = who
    ? who + ' — ' + orderMonth_(data)
    : (clean_(data && data.orderId, 30) || 'order');
  // גרשיים כפולים אסורים בשמות קבצים בחלונות, אבל "בע\"מ" הוא סיומת נפוצה
  // מדי מכדי להפוך אותה ל-"בע-מ" — ולכן ממירים לגרשיים עבריים תקניים.
  base = base.replace(/"/g, '\u05F4');
  // שאר התווים האסורים; רצף רווחים מתכווץ כדי שהשם יישאר קריא
  base = base.replace(/[\/\\:*?<>|]/g, '-').replace(/\s+/g, ' ').trim();
  return (base || 'order') + '.pdf';
}

function money_(v) {
  return Number(v || 0).toFixed(2) + ' ₪';
}

// רוחב עמודות טבלת המוצרים. כמות/יחידה/מק"ט/מחיר/סה"כ/תמונה מקבלים רוחב
// קבוע; עמודת המוצר (nameCol, תמיד אחת לפני התמונה) סופגת את מה שנשאר.
function orderColWidths_(headers) {
  var FIXED = {
    'כמות': 46, 'יחידה': 58, 'מק״ט': 66, 'מחיר ליח׳': 64, 'סה״כ': 60, 'תמונה': 56
  };
  var TOTAL = 535;
  var nameIdx = headers.length - 2;
  var widths = [], used = 0, i, w;
  for (i = 0; i < headers.length; i++) {
    if (i === nameIdx) { widths.push(0); continue; }
    w = FIXED[headers[i]] || 60;
    widths.push(w);
    used += w;
  }
  widths[nameIdx] = Math.max(140, TOTAL - used);
  return widths;
}

/**
 * בונה את מסמך תעודת ההזמנה כ-Google Doc, מייצא ל-PDF ומוחק את מסמך הביניים.
 * data הוא אותו מבנה שנשלח מהאתר ל-doPost (ראה testOrder לדוגמה מלאה).
 */
function buildOrderDoc_(data) {
  var RIGHT = DocumentApp.HorizontalAlignment.RIGHT;
  var LEFT = DocumentApp.HorizontalAlignment.LEFT;
  var CENTER = DocumentApp.HorizontalAlignment.CENTER;

  var cols = orderColumns_(data);
  var customer = data.customer || {};

  var doc = DocumentApp.create('order-' + (data.orderId || new Date().getTime()));
  // מרגע שהמסמך נוצר, כל כשל בבנייתו (כולל ביצירת ה-PDF) חייב עדיין להוביל
  // למחיקת מסמך הביניים ב-finally — אחרת הוא דולף לצמיתות ב-Drive.
  try {
    var body = doc.getBody();
    body.setMarginTop(30).setMarginBottom(30).setMarginLeft(30).setMarginRight(30);
    var first = body.getChild(0);

    // ----- רצועת כותרת: לוגו צמוד לשם העסק, ופרטי ההזמנה בצד השני -----
    var head = body.appendTable([['', '', '']]);
    head.setBorderWidth(0);
    head.setColumnWidth(0, 80); head.setColumnWidth(1, 230); head.setColumnWidth(2, 225);
    var hLogo = head.getCell(0, 0), hName = head.getCell(0, 1), hOrder = head.getCell(0, 2);
    hLogo.setBackgroundColor(OD_G).setPaddingTop(11).setPaddingBottom(11).setPaddingLeft(6).setPaddingRight(6);
    hName.setBackgroundColor(OD_G).setPaddingTop(11).setPaddingBottom(11).setPaddingLeft(4).setPaddingRight(4);
    hOrder.setBackgroundColor(OD_G).setPaddingTop(11).setPaddingBottom(11).setPaddingLeft(12).setPaddingRight(12);

    var pLogo = tight_(hLogo.getChild(0).asParagraph());
    pLogo.setAlignment(CENTER);
    try {
      var logoBlob = UrlFetchApp.fetch('https://aroam.co.il/images/logo.png').getBlob();
      // 64x38 שומר על היחס האמיתי של הקובץ (182x109). ערכים שאינם ביחס הזה
      // מותחים את הלוגו — כך הוא נראה שטוח בתעודות שנשלחו עד 20.08.
      pLogo.appendInlineImage(logoBlob).setWidth(64).setHeight(38);
    } catch (eLogo) {}

    var pName = tight_(hName.getChild(0).asParagraph()); pName.setAlignment(RIGHT);
    pName.setText('אהרוני שיווק והפצה');
    pName.editAsText().setFontFamily('Arial').setForegroundColor('#FFFFFF').setBold(true).setFontSize(13);
    var pTag = tight_(hName.appendParagraph('חומרי ניקוי · נייר · חד פעמי · ציוד משרדי'));
    pTag.setAlignment(RIGHT);
    pTag.editAsText().setFontFamily('Arial').setForegroundColor('#BFD9CB').setBold(false).setFontSize(8);

    var pOrderTitle = tight_(hOrder.getChild(0).asParagraph()); pOrderTitle.setAlignment(LEFT);
    pOrderTitle.setText('תעודת הזמנה');
    pOrderTitle.editAsText().setFontFamily('Arial').setForegroundColor(OD_L).setBold(false).setFontSize(10);
    var pOrderId = tight_(hOrder.appendParagraph(clean_(data.orderId, 30)));
    pOrderId.setAlignment(LEFT);
    pOrderId.editAsText().setFontFamily('Arial').setForegroundColor(OD_P).setBold(true).setFontSize(15);
    var receivedAt = Utilities.formatDate(new Date(), 'Asia/Jerusalem', 'dd.MM.yyyy HH:mm');
    var pReceived = tight_(hOrder.appendParagraph('התקבלה ' + receivedAt));
    pReceived.setAlignment(LEFT);
    pReceived.editAsText().setFontFamily('Arial').setForegroundColor('#BFD9CB').setBold(false).setFontSize(8);

    tight_(body.appendParagraph('')).editAsText().setFontSize(4);

    // ----- שם הסניף בגדול (הזמנות רשת החנויות בלבד) -----
    // customer.business מכיל "מרכז קניות — חנות" (או שם חנות רחוב), וזה הפרט
    // שצריך להיקרא במבט אחד בזמן הליקוט — ולכן הוא יושב בשורה משלו ולא בכרטיס.
    var branchOrder = isBranchOrder_(data);
    if (branchOrder && customer.business) {
      var bTbl = body.appendTable([['']]);
      bTbl.setBorderColor(OD_M).setBorderWidth(1);
      bTbl.setColumnWidth(0, 535);
      var bCell = bTbl.getCell(0, 0);
      bCell.setBackgroundColor(OD_BG).setPaddingTop(8).setPaddingBottom(8)
        .setPaddingLeft(12).setPaddingRight(12);
      var pbLabel = tight_(bCell.getChild(0).asParagraph());
      pbLabel.setAlignment(RIGHT);
      pbLabel.setText('סניף');
      pbLabel.editAsText().setFontFamily('Arial').setForegroundColor(OD_GY).setBold(false).setFontSize(9);
      var pbName = tight_(bCell.appendParagraph(clean_(customer.business, 100)));
      pbName.setAlignment(RIGHT);
      pbName.editAsText().setFontFamily('Arial').setForegroundColor(OD_G).setBold(true).setFontSize(20);

      tight_(body.appendParagraph('')).editAsText().setFontSize(4);
    }

    // ----- כרטיסי פרטי לקוח / פרטי הזמנה -----
    // ניסיון קודם צייר פס ירוק עליון על כל כרטיס בנפרד (טבלת "strip" דקה
    // מעל טבלת כרטיס, בתוך תא-עטיפה משותף), אבל זה רינדר כרצועה ירוקה אחת
    // ברוחב מלא ומנותקת מהכרטיסים. ויתרנו על הפס וחזרנו למבנה הפשוט שכבר
    // אומת בספייק: טבלה אחת בת שני תאים עם מסגרת ורקע אחידים.
    var cards = body.appendTable([['', '']]);
    cards.setBorderColor(OD_L).setBorderWidth(1);
    cards.setColumnWidth(0, 267); cards.setColumnWidth(1, 268);
    var custCell = cards.getCell(0, 0), ordCell = cards.getCell(0, 1);
    custCell.setBackgroundColor(OD_BG).setPaddingTop(8).setPaddingBottom(8).setPaddingLeft(10).setPaddingRight(10);
    ordCell.setBackgroundColor(OD_BG).setPaddingTop(8).setPaddingBottom(8).setPaddingLeft(10).setPaddingRight(10);

    var tCust = tight_(custCell.getChild(0).asParagraph()); tCust.setAlignment(RIGHT); tCust.setText('פרטי הלקוח');
    tCust.editAsText().setFontFamily('Arial').setForegroundColor(OD_M).setBold(true).setFontSize(9);
    // בהזמנת רשת הסניף כבר מוצג בגדול למעלה — כפילות רק מבזבזת מקום
    if (customer.business && !branchOrder) kv_(custCell, 'שם העסק', clean_(customer.business, 100));
    if (customer.contact) kv_(custCell, branchOrder ? 'מזמין' : 'איש קשר', clean_(customer.contact, 100));
    if (customer.phone) kv_(custCell, 'טלפון', clean_(customer.phone, 30));
    if (customer.address) kv_(custCell, 'כתובת', clean_(customer.address, 200));

    var tOrd = tight_(ordCell.getChild(0).asParagraph()); tOrd.setAlignment(RIGHT); tOrd.setText('פרטי ההזמנה');
    tOrd.editAsText().setFontFamily('Arial').setForegroundColor(OD_M).setBold(true).setFontSize(9);
    if (data.date) kv_(ordCell, 'אספקה מבוקשת', clean_(data.date, 20));
    if (customer.shipping) kv_(ordCell, 'שיטת אספקה', clean_(customer.shipping, 60));
    if (customer.payment) kv_(ordCell, 'אופן תשלום', clean_(customer.payment, 60));
    kv_(ordCell, 'סה״כ פריטים', clean_(data.totalItems, 10));
    kv_(ordCell, 'סטטוס', 'חדשה');

    tight_(body.appendParagraph('')).editAsText().setFontSize(4);

    // ----- טבלת המוצרים -----
    var headers = cols.headers, rows = cols.rows, images = cols.images;
    var widths = orderColWidths_(headers);
    var tableData = [headers];
    var r;
    for (r = 0; r < rows.length; r++) tableData.push(rows[r]);
    var t = body.appendTable(tableData);
    t.setBorderColor(OD_L).setBorderWidth(1);
    for (r = 0; r < widths.length; r++) t.setColumnWidth(r, widths[r]);

    var c;
    for (c = 0; c < headers.length; c++) {
      var h = t.getCell(0, c);
      h.setBackgroundColor(OD_M).setPaddingTop(6).setPaddingBottom(6);
      tight_(h.getChild(0).asParagraph()).setAlignment(c === cols.nameCol ? RIGHT : CENTER);
      h.editAsText().setFontFamily('Arial').setForegroundColor('#FFFFFF').setBold(true).setFontSize(9);
    }

    for (r = 1; r <= rows.length; r++) {
      var even = (r % 2 === 0);
      for (c = 0; c < headers.length; c++) {
        var cell = t.getCell(r, c);
        if (even) cell.setBackgroundColor(OD_BG);
        cell.setPaddingTop(5).setPaddingBottom(5);

        if (c === cols.nameCol) {
          // appendTable(tableData) כבר מפצל '\n' בתוך התא לפסקאות נפרדות —
          // רק מעצבים את הפסקאות הקיימות, לא מוסיפים חדשות (אחרת הטקסט
          // מוכפל: פעם מהפיצול האוטומטי ופעם מה-appendParagraph הידני).
          var lines = String(rows[r - 1][c] || '').split('\n');
          var nChildren = cell.getNumChildren();
          var li, lp;
          for (li = 0; li < lines.length; li++) {
            if (li < nChildren) {
              lp = tight_(cell.getChild(li).asParagraph());
            } else {
              // בטיחות: משלימים פסקה רק אם היא בפועל חסרה בתא
              lp = tight_(cell.appendParagraph(lines[li]));
            }
            lp.setAlignment(RIGHT);
            if (li === 0) {
              lp.editAsText().setFontFamily('Arial').setForegroundColor('#22312A').setBold(true).setFontSize(10);
            } else {
              lp.editAsText().setFontFamily('Arial').setForegroundColor(OD_GY).setBold(false).setFontSize(8);
            }
          }
          // ניקוי הגנתי: פסקאות עודפות מעבר ל-lines.length (כלומר התא הכיל
          // מראש יותר פסקאות ממה שאנחנו כותבים עכשיו) נשארות בעיצוב ברירת
          // המחדל של Docs ולכן מוסרות — מוחקים מהסוף כדי לא לשבש אינדקסים.
          while (cell.getNumChildren() > lines.length) {
            cell.removeChild(cell.getChild(cell.getNumChildren() - 1));
          }
        } else if (c === cols.imageCol) {
          tight_(cell.getChild(0).asParagraph()).setAlignment(CENTER);
          if (images[r - 1]) {
            try {
              var blob = UrlFetchApp.fetch(images[r - 1]).getBlob();
              cell.getChild(0).asParagraph().appendInlineImage(blob).setWidth(40).setHeight(40);
            } catch (eImg) {}
          }
        } else if (c === cols.qtyCol) {
          var qp = tight_(cell.getChild(0).asParagraph()); qp.setAlignment(CENTER); qp.setText(String(rows[r - 1][c]));
          qp.editAsText().setFontFamily('Arial').setForegroundColor(OD_G).setBold(true).setFontSize(13);
        } else {
          var op = tight_(cell.getChild(0).asParagraph()); op.setAlignment(CENTER); op.setText(String(rows[r - 1][c]));
          op.editAsText().setFontFamily('Arial').setForegroundColor('#22312A').setBold(false).setFontSize(9.5);
        }
      }
    }

    // ----- בלוק סיכום (רק כשיש מחירים): סכום ביניים / הנחה / משלוח / סה"כ -----
    // שורת הסה"כ = תא ברקע ירוק כהה (OD_G) עם טקסט לבן.
    if (cols.hasPrices) {
      tight_(body.appendParagraph('')).editAsText().setFontSize(4);
      var sumRows = [];
      // פילוח חד פעמי מול השאר — מוצג רק כשההזמנה באמת מכילה את שתי
      // הקבוצות, אחרת השורות היו חוזרות על הסה"כ במילים אחרות
      var split = priceSplit_(data.items);
      if (split) {
        sumRows.push(['מזה חד פעמי ואריזות', money_(split.disposable.toFixed(2))]);
        sumRows.push(['מזה שאר המוצרים', money_(split.rest.toFixed(2))]);
      }
      if (Number(data.subtotal) > 0) sumRows.push(['סכום ביניים', money_(data.subtotal)]);
      if (Number(data.discount) > 0) sumRows.push(['הנחה', '-' + money_(data.discount)]);
      if (Number(data.shipping) > 0) sumRows.push(['דמי משלוח', money_(data.shipping)]);
      sumRows.push(['סה״כ לתשלום', money_(data.totalPrice)]);

      // עמודה 0 מרונדרת ב-Docs בצד שמאל, ולכן הסכום נכתב אליה והתווית לעמודה 1.
      // בסדר ההפוך (תווית בעמודה 0) המסמך יצא הפוך לעברית: הסכום מימין והמילים
      // משמאל — כך זה נראה בתעודות שנשלחו עד 20.08.
      var sTableData = [];
      for (r = 0; r < sumRows.length; r++) sTableData.push([sumRows[r][1], sumRows[r][0]]);
      var sTable = body.appendTable(sTableData);
      sTable.setBorderWidth(0);
      sTable.setColumnWidth(0, 135); sTable.setColumnWidth(1, 400);
      for (r = 0; r < sumRows.length; r++) {
        var isTotal = (r === sumRows.length - 1);
        var vc = sTable.getCell(r, 0), lc = sTable.getCell(r, 1);
        lc.setPaddingTop(4).setPaddingBottom(4).setPaddingLeft(10).setPaddingRight(10);
        vc.setPaddingTop(4).setPaddingBottom(4).setPaddingLeft(10).setPaddingRight(10);
        if (isTotal) { lc.setBackgroundColor(OD_G); vc.setBackgroundColor(OD_G); }
        tight_(lc.getChild(0).asParagraph()).setAlignment(RIGHT);
        tight_(vc.getChild(0).asParagraph()).setAlignment(LEFT);
        lc.editAsText().setFontFamily('Arial').setBold(isTotal)
          .setForegroundColor(isTotal ? '#FFFFFF' : OD_GY).setFontSize(isTotal ? 12 : 9.5);
        vc.editAsText().setFontFamily('Arial').setBold(true)
          .setForegroundColor(isTotal ? '#FFFFFF' : '#22312A').setFontSize(isTotal ? 13 : 9.5);
      }
    }

    // ----- הערות הלקוח (רק אם יש), פס פסטל בצד -----
    if (customer.notes) {
      tight_(body.appendParagraph('')).editAsText().setFontSize(4);
      var nt = body.appendTable([['', '']]);
      nt.setBorderWidth(0);
      nt.setColumnWidth(0, 5); nt.setColumnWidth(1, 530);
      nt.getCell(0, 0).setBackgroundColor(OD_P).setPaddingTop(0).setPaddingBottom(0).setPaddingLeft(0).setPaddingRight(0);
      var nc = nt.getCell(0, 1);
      nc.setBackgroundColor('#F2F8F4').setPaddingTop(7).setPaddingBottom(7).setPaddingLeft(10).setPaddingRight(10);
      var np = tight_(nc.getChild(0).asParagraph()); np.setAlignment(RIGHT);
      var label = 'הערות הלקוח:   ';
      np.setText(label + clean_(customer.notes, 500));
      var nx = np.editAsText();
      nx.setFontFamily('Arial').setFontSize(9.5).setForegroundColor('#22312A').setBold(false);
      nx.setForegroundColor(0, label.length - 1, OD_G);
      nx.setBold(0, label.length - 1, true);
    }

    // ----- פוטר -----
    tight_(body.appendParagraph('')).editAsText().setFontSize(6);
    var ft = body.appendTable([['הזמנה זו נוצרה אוטומטית מהאתר aroam.co.il',
      '052-6000158 · 03-6346236 · meiraroam@gmail.com']]);
    ft.setBorderWidth(0);
    ft.setColumnWidth(0, 235); ft.setColumnWidth(1, 300);
    var f0 = ft.getCell(0, 0), f1 = ft.getCell(0, 1);
    // ריפוד פנימי (צמוד לגבול המשותף בין התאים) כדי שהטקסטים לא ייגעו זה בזה —
    // f0 מיושר לימין (הטקסט נצמד לגבול) ו-f1 מיושר לשמאל (גם הוא נצמד לאותו גבול).
    f0.setPaddingLeft(0).setPaddingRight(14); f1.setPaddingLeft(14).setPaddingRight(0);
    tight_(f0.getChild(0).asParagraph()).setAlignment(RIGHT);
    f0.editAsText().setFontFamily('Arial').setForegroundColor('#7A8A81').setBold(false).setFontSize(7.5);
    tight_(f1.getChild(0).asParagraph()).setAlignment(LEFT);
    f1.editAsText().setFontFamily('Arial').setForegroundColor(OD_G).setBold(true).setFontSize(7.5);

    first.removeFromParent();
    doc.saveAndClose();

    var pdfBlob = DriveApp.getFileById(doc.getId()).getAs('application/pdf')
      .setName('תעודת הזמנה ' + (clean_(data.orderId, 30) || '') + '.pdf');
    return pdfBlob;
  } finally {
    // מחיקת מסמך הביניים לא יכולה להסתיר כשל מקורי — אם היא עצמה נכשלת
    // (למשל המסמך כבר לא קיים), פשוט מתעלמים וממשיכים לפרוש את השגיאה המקורית.
    try {
      DriveApp.getFileById(doc.getId()).setTrashed(true);
    } catch (eTrash) {}
  }
}

var PDF_FOLDER_NAME = 'הזמנות אהרוני — PDF';

// מחזיר את תיקיית היעד ב-Drive, ויוצר אותה בפעם הראשונה.
// חשוב: getFoldersByName מחזיר גם תיקיות שנמצאות בסל המיחזור. בלי הסינון
// הזה, תיקייה שנמחקה פעם אחת "נמצאת" שוב, וכל קובץ שנוצר בתוכה יורש את
// מצב הסל — הקישור בגיליון נראה תקין אבל מחזיר "לא ניתן לפתוח את הקובץ".
function pdfFolder_() {
  var it = DriveApp.getFoldersByName(PDF_FOLDER_NAME);
  while (it.hasNext()) {
    var folder = it.next();
    if (!folder.isTrashed()) return folder;
  }
  return DriveApp.createFolder(PDF_FOLDER_NAME);
}

/**
 * מייצר את ה-PDF ושומר עותק ב-Drive.
 * מחזיר null בכל כישלון — הקורא ממשיך בלעדיו.
 */
/**
 * פיצול סכום ההזמנה לחד פעמי מול שאר המוצרים. רועי מתמחר ומזמין את שתי
 * הקבוצות בנפרד, ולכן הפילוח הזה נחוץ לו על התעודה.
 * מחזיר null כשכל ההזמנה בקבוצה אחת — אין מה לפצל, ואין טעם להוסיף
 * שורות שאומרות את אותו דבר פעמיים.
 */
var DISPOSABLE_CATEGORY = 'חד פעמי ואריזות';

function priceSplit_(items) {
  var dispo = 0, rest = 0;
  for (var i = 0; i < (items || []).length; i++) {
    var it = items[i] || {};
    var line = (Number(it.qty) || 0) * (Number(it.price) || 0);
    if (!line) continue;
    if (String(it.category || '') === DISPOSABLE_CATEGORY) dispo += line;
    else rest += line;
  }
  if (!dispo || !rest) return null;
  return { disposable: dispo, rest: rest };
}

function savePdf_(data) {
  try {
    var name = pdfName_(data);
    var blob = buildOrderDoc_(data).setName(name);
    var file = pdfFolder_().createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return { blob: blob, url: file.getUrl(), id: file.getId() };
  } catch (err) {
    Logger.log('PDF failed: ' + err);
    return null;
  }
}

// הגבלת קצב: מגן מפני הצפה/ניצול לרעה.
// התקרה הועלתה מ-30 ל-250: רשת החנויות שולחת גל של כ-63 הזמנות בבת אחת,
// והתקרה הישנה דחתה בשקט את כל מה שמעבר ל-30 — 33 הזמנות אבדו בגל אחד.
// המפתח כולל את מספר השעה כדי שהחלון יהיה קבוע ולא מתגלגל: cache.put
// מרענן את ה-TTL בכל פגיעה, ולכן הצפה יכלה להחזיק את הדלת נעולה שעות.
// ===== CRM-START =====
// בקשות הצעת מחיר והזמנות עסקיות עוברות ל-CRM (tools/google-apps-script-crm.gs).
// הריפו פומבי: כאן מצייני מקום, והערכים האמיתיים רק בעותק שבענן.
var CRM_URL = 'PUT_CRM_URL_HERE';
var CRM_SECRET = 'PUT_CRM_SECRET_HERE';
var CRM_PAGE_URL = 'https://aroam.co.il/crm-f428d7/';

// מה עובר ל-CRM: HM (בקשת הצעת מחיר), AR מהקטלוג העסקי ו-SL מדף הסוכן.
// לא: רשת החנויות, ועד העובדים, הזמנות צרכן מ-/care/, והשליחה המרוכזת של הרשת.
function crmEventFor_(data, pdf) {
  var id = String((data && data.orderId) || '');
  var prefix = id.slice(0, 3);
  if (['HM-', 'AR-', 'SL-'].indexOf(prefix) < 0) return null;
  if (data.suppressEmail || isBranchOrder_(data) || isConsumerOrder_(data)) return null;
  var c = data.customer || {};
  // הזמנת צרכן בלי השדה showPrices (app.js ישן בקאש): יש לה שיטת אספקה ואין לה שם עסק
  if (prefix === 'AR-' && (c.shipping || !c.business)) return null;
  return {
    // דף הסוכן עם "הצעת מחיר" כמסמך בריווחית (6) — נרשם ב-CRM כהצעה ולא כהזמנה (8.12.26)
    type: prefix === 'HM-' ? 'quote_request'
      : prefix === 'SL-' && Number(data.rivhitDocType) === 6 ? 'quote' : 'order',
    via: prefix === 'SL-' ? 'דף הסוכן' : 'אתר',
    orderId: id,
    business: String(c.business || ''),
    contact: String(c.contact || ''),
    phone: String(c.phone || ''),
    address: String(c.address || ''),
    // דף הסוכן: הכרטיס ב-CRM של הלקוח שנבחר (15.11.26). רק מ-SL — באתר הלקוח לא בוחר כרטיס.
    crmId: prefix === 'SL-' && /^C[a-z0-9]{4,30}$/.test(String(c.crmId || '')) ? String(c.crmId) : '',
    totalItems: data.totalItems || '',
    totalPrice: Number(data.totalPrice) > 0 ? Number(data.totalPrice).toFixed(2) : '',
    pdfUrl: pdf && pdf.url ? pdf.url : '',
    quoteLink: quoteLink_(data) || '',
    // לכפתור "קובץ לריווחית" בכרטיס ב-CRM (סבב 88)
    items: (data.items || []).slice(0, 200).map(function (it) {
      var o = { id: String(it.id || ''), name: String(it.name || ''),
        qty: Number(it.qty) || 0, price: Number(it.price) || 0 };
      // פריט מרשימת ריווחית בדף הסוכן נושא את המספר הקטלוגי שלו (אפיון 2026-11-12).
      // אותו כלל כמו catalogCode בליבה — כאן בלי תלות ב-RivhitCore, כדי שכשל בקובץ
      // ריווחית.js לא יפיל את האירוע ל-CRM.
      var rv = String(it.rivhit || '').trim();
      if (rv.length <= 15 && /^[^\t\r\n"|]+$/.test(rv)) o.rivhit = rv;
      return o;
    })
  };
}

// בודק ok בגוף התשובה ולא רק HTTP 200 (הלקח מסבב 62). כשל לא מפיל את ההזמנה.
// null = ההזמנה לא שייכת ל-CRM (ואז גם אין קריאה לרשת — השליחה המרוכזת של הרשת לא מואטת).
function notifyCrm_(event) {
  if (!event) return null;
  if (CRM_URL.indexOf('PUT_') === 0) return { ok: false };
  try {
    var res = UrlFetchApp.fetch(CRM_URL, {
      method: 'post',
      contentType: 'application/json',
      muteHttpExceptions: true,
      payload: JSON.stringify({ action: 'event', secret: CRM_SECRET, event: event })
    });
    var parsed = JSON.parse(res.getContentText());
    if (parsed && parsed.ok === true && parsed.id) {
      return { ok: true, id: parsed.id, rivhitNo: String(parsed.rivhitNo || '') };
    }
    Logger.log('CRM: ' + res.getContentText().slice(0, 200));
  } catch (e) {
    Logger.log('CRM: ' + e);
  }
  return { ok: false };
}
// ===== CRM-END =====

// ===== AGENT-START =====
// הזמנה עסקית עוברת גם למערכת הסוכן. הכתובת והמפתח ב-Script Properties: AGENT_URL, AGENT_KEY.
function agentOrder_(data, codes) {
  var c = data.customer || {};
  return {
    id: String(data.orderId || ''),
    kind: rivhitDocType_(data) === 6 ? 'quote' : 'order',
    customer: {
      business: String(c.business || ''), contact: String(c.contact || ''), phone: String(c.phone || ''),
      address: String(c.address || ''), notes: String(c.notes || '')
    },
    lines: (data.items || []).filter(function (it) { return Number(it.qty) > 0; }).map(function (it) {
      return {
        code: codes[String(it.id || '').trim()] || RivhitCore.catalogCode(it.rivhit),
        name: String(it.name || it.id || ''), qty: Number(it.qty), price: Math.max(0, Number(it.price) || 0)
      };
    })
  };
}

// '' = נשלחה, או שאין חיבור. אחרת הסיבה, למייל. לעולם לא זורק.
function notifyAgent_(data) {
  try {
    var props = PropertiesService.getScriptProperties();
    var url = props.getProperty('AGENT_URL');
    var key = props.getProperty('AGENT_KEY');
    if (!url || !key) return '';
    var payload = JSON.stringify(agentOrder_(data, rivhitCodes_()));
    var why = '';
    for (var i = 0; i < 2; i++) {
      try {
        var res = UrlFetchApp.fetch(url, {
          method: 'post', contentType: 'application/json', headers: { 'x-site-key': key },
          muteHttpExceptions: true, payload: payload
        });
        var code = res.getResponseCode();
        if (code === 200) return '';
        why = 'שגיאה ' + code;
        if (code < 500) return why; // מפתח, מגבלה או נתונים: ניסיון חוזר לא יעזור
      } catch (e) {
        why = 'אין חיבור';
      }
    }
    return why;
  } catch (e) {
    Logger.log('agent: ' + e);
    return 'תקלה בסקריפט';
  }
}
// ===== AGENT-END =====

// ===== RIVHIT-START =====
// קובצי קליטה לריווחית למייל של הזמנה עסקית (סבב 88).
// RivhitCore מגיע מהקובץ השני בפרויקט — ריווחית.js, עותק של js/rivhit-core.js מהריפו.
// אפיון: docs/superpowers/specs/2026-11-04-rivhit-from-site-orders-design.md
var PRODUCTS_CSV_URL = 'https://aroam.co.il/data/products.csv';

// {מזהה באתר: מק"ט בריווחית} מ-products.csv החי. נשמר במטמון לשעה, כך שתיקון מק"ט
// בעורך מגיע לקבצים תוך שעה, וגל הזמנות לא מוריד את הקובץ שוב ושוב.
function rivhitCodes_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('rivhit_codes');
  if (hit) {
    try { return JSON.parse(hit); } catch (e) { }
  }
  var res = UrlFetchApp.fetch(PRODUCTS_CSV_URL + '?t=' + Date.now(), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('products.csv: ' + res.getResponseCode());
  var map = RivhitCore.rivhitCodeMap(RivhitCore.parseCsv(res.getContentText('UTF-8')));
  var json = JSON.stringify(map);
  if (json.length < 90000) cache.put('rivhit_codes', json, 3600);
  return map;
}

// סוג המסמך (סבב 93): בהזמנה מדף הסוכן (SL) — מה שרועי בחר ליד כפתור השליחה, ובלי
// בחירה תקינה (למשל app.js ישן במטמון) — הזמנה. כל שאר ההזמנות מהאתר — הצעת מחיר.
function rivhitDocType_(data) {
  if (String((data && data.orderId) || '').indexOf('SL-') !== 0) return 6;
  var t = Number(data.rivhitDocType);
  return [7, 4, 1, 6].indexOf(t) >= 0 ? t : 7;
}

function rivhitDocLabel_(code) {
  var list = RivhitCore.SITE_DOC_TYPES || [];
  for (var i = 0; i < list.length; i++) if (list[i].code === Number(code)) return list[i].label;
  return 'מסמך';
}

// קובץ אחד לכל הזמנה, עם שם העסק בשני שדות השם (אפיונים 2026-11-12). מספר הלקוח:
// מה שבכרטיס ב-CRM (סבב 93), ובלי מספר תקין — 118 ("לקוחות שונים").
// לעולם לא זורק: כשל כאן לא יכול להפיל את המייל או את ההזמנה.
function rivhitAttachments_(data, customerNo, codes, today) {
  var no = String(customerNo == null ? '' : customerNo).trim();
  if (!/^\d{1,5}$/.test(no) || !(Number(no) > 0)) no = String(RivhitCore.OCCASIONAL_CUSTOMER);
  var out = { files: [], missing: [], error: '', docType: rivhitDocType_(data), customerNo: no };
  try {
    var doc = RivhitCore.siteOrderDocument(data, codes || rivhitCodes_(), {
      docType: out.docType, customerNo: no, today: today || new Date()
    });
    out.missing = doc.missing;
    if (doc.error) out.error = doc.error;
    else if (doc.records.length) {
      var bytes = RivhitCore.encodeCp1255(doc.text).bytes;
      var signed = [];
      for (var i = 0; i < bytes.length; i++) signed.push(bytes[i] > 127 ? bytes[i] - 256 : bytes[i]);
      out.files.push(Utilities.newBlob(signed, 'text/plain', doc.fileName));
    }
  } catch (e) {
    out.error = String(e && e.message ? e.message : e);
  }
  return out;
}

// הפסקה במייל: מה מצורף, על איזה לקוח, ומה לא נכנס
function rivhitMailText_(r, crm) {
  var lines = ['', '— ריווחית —'];
  if (r.files.length) {
    lines.push('מצורף קובץ לקליטה בריווחית כ' + rivhitDocLabel_(r.docType) + ' — לקוח ' + r.customerNo +
      (r.customerNo === String(RivhitCore.OCCASIONAL_CUSTOMER) ? ' (לקוחות שונים)' : '') + '.');
  } else {
    lines.push('לא נוצר קובץ לריווחית' + (r.error === 'bad order id' ? ' — מספר ההזמנה לא בפורמט הצפוי.'
      : r.error ? ' (' + r.error + '). אפשר להוריד אותו מהכרטיס ב-CRM.'
      : ' — לאף מוצר בהזמנה אין מספר קטלוגי בריווחית.'));
  }
  if (r.missing.length) lines.push('לא נכללו בקובץ (אין מספר קטלוגי בריווחית): ' + r.missing.join(', '));
  if (r.files.length && crm && !crm.ok) {
    lines.push('ה-CRM לא ענה, ולכן הקובץ על לקוח 118 — אם יש ללקוח מספר בריווחית, אפשר להוריד את הקובץ מהכרטיס ב-CRM.');
  }
  return lines.join('\n') + '\n';
}
// ===== RIVHIT-END =====

function rateLimitOk_() {
  var cache = CacheService.getScriptCache();
  var key = 'order_count_' + Math.floor(Date.now() / 3600000);
  var count = Number(cache.get(key) || 0);
  if (count >= 250) return false;
  cache.put(key, String(count + 1), 3600);
  return true;
}

function doPost(e) {
  try {
    if (!rateLimitOk_()) {
      return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'rate limit' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    if (!e.postData || !e.postData.contents || e.postData.contents.length > 100000) {
      throw new Error('bad request');
    }
    var data = JSON.parse(e.postData.contents);
    var sheet = getOrCreateSheet_();

    // אותו מספר הזמנה כבר בגיליון — זו שליחה חוזרת של הזמנה שכבר נקלטה: לא כותבים
    // שורה שנייה, לא מפיקים תעודה שנייה ולא שולחים מייל שני (15.11.26).
    var dupRow = findOrderRow_(sheet, clean_(data.orderId, 30));
    if (dupRow) {
      var oldPdf = String(sheet.getRange(dupRow, SHEET_HEADERS.length).getValue() || '');
      return ContentService.createTextOutput(JSON.stringify({
        success: true, duplicate: true, pdfId: pdfIdFromUrl_(oldPdf), pdfUrl: oldPdf
      })).setMimeType(ContentService.MimeType.JSON);
    }

    var customer = data.customer || {};
    var itemsText = (data.items || []).slice(0, 200).map(function (item) {
      var line = clean_(item.name, 120) + ' (מק"ט ' + clean_(item.id, 30) + ') x' +
        clean_(item.qty, 10) + ' ' + clean_(item.unit, 20);
      // מבצע חבילה — כמה יחידות לתת חינם באספקה
      if (Number(item.free) > 0) {
        line += ' | מבצע ' + clean_(item.bundle, 10) + ' — ' + clean_(item.free, 10) + ' חינם';
      }
      // מחירים מוצגים רק בקטלוגים שיש בהם מחיר (טיפוח/סוכן)
      if (Number(item.total) > 0) {
        line += ' | ' + Number(item.total).toFixed(2) + ' ש"ח';
      }
      return line;
    }).join('\n');

    // totalPrice הוא הסכום הסופי (אחרי הנחת סל ודמי משלוח)
    var totalPriceText = Number(data.totalPrice) > 0 ? Number(data.totalPrice).toFixed(2) : '';
    var shippingText = Number(data.shipping) > 0 ? Number(data.shipping).toFixed(2) : '';
    var discountText = Number(data.discount) > 0 ? Number(data.discount).toFixed(2) : '';

    // תעודת ההזמנה. כישלון כאן לא מפיל את ההזמנה — הפונקציה מחזירה null.
    var pdf = savePdf_(data);

    sheet.appendRow([
      new Date(),                          // תאריך קבלה
      clean_(data.orderId, 30),            // מספר הזמנה
      clean_(data.date, 20),               // תאריך אספקה מבוקש
      clean_(customer.business, 100),      // שם העסק
      clean_(customer.contact, 100),       // איש קשר
      clean_(customer.phone, 30),          // טלפון
      clean_(customer.address, 200),       // כתובת למשלוח
      clean_(customer.notes, 500),         // הערות
      itemsText,                           // פירוט פריטים
      clean_(data.totalItems, 10),         // סה"כ פריטים
      totalPriceText,                      // סה"כ לתשלום (ריק בקטלוג בלי מחירים)
      'חדשה',                              // סטטוס
      clean_(customer.shipping, 60),       // שיטת אספקה (ריק בקטלוג העסקי)
      shippingText,                        // דמי משלוח
      clean_(customer.payment, 60),        // אופן תשלום (ריק בקטלוג העסקי)
      pdf ? pdf.url : ''                   // קובץ PDF
    ]);

    // CRM — אחרי שההזמנה כבר בגיליון. כשל כאן לא מפיל אותה.
    var crmEvent = crmEventFor_(data, pdf);
    var crm = notifyCrm_(crmEvent);
    var agentError = crmEvent ? notifyAgent_(data) : '';

    // מייל התראה.
    // suppressEmail נשלח רק מסקריפט "ההזמנות הממתינות" של רשת החנויות, שאוסף
    // את כל התעודות של הגל ושולח מייל אחד במקום עשרות. כל שאר ההזמנות באתר
    // לא שולחות את השדה הזה ולכן מתנהגות בדיוק כמו קודם.
    if (NOTIFY_EMAIL && !data.suppressEmail) {
      var subject = 'הזמנה חדשה מהאתר #' + clean_(data.orderId, 30) +
        (customer.business ? ' - ' + clean_(customer.business, 100) : '');
      var body = 'התקבלה הזמנה חדשה:\n\n' +
        'מספר הזמנה: ' + (clean_(data.orderId, 30) || '') + '\n' +
        'שם העסק: ' + (clean_(customer.business, 100) || 'לא צוין') + '\n' +
        'איש קשר: ' + (clean_(customer.contact, 100) || 'לא צוין') + '\n' +
        'טלפון: ' + (clean_(customer.phone, 30) || 'לא צוין') + '\n' +
        (customer.shipping ? 'שיטת אספקה: ' + clean_(customer.shipping, 60) + '\n' : '') +
        'כתובת: ' + (clean_(customer.address, 200) || 'לא צוינה') + '\n' +
        (customer.payment ? 'אופן תשלום: ' + clean_(customer.payment, 60) + '\n' : '') +
        'הערות: ' + (clean_(customer.notes, 500) || 'אין') + '\n\n' +
        'פירוט:\n' + itemsText + '\n\n' +
        'סה"כ פריטים: ' + (clean_(data.totalItems, 10) || '') + '\n' +
        (discountText ? 'הנחת מבצע: -' + discountText + ' ש"ח\n' : '') +
        (shippingText ? 'דמי משלוח: ' + shippingText + ' ש"ח\n' : '') +
        (function () {
          var sp = priceSplit_(data.items);
          return sp ? 'מזה חד פעמי ואריזות: ' + sp.disposable.toFixed(2) + ' ש"ח\n' +
            'מזה שאר המוצרים: ' + sp.rest.toFixed(2) + ' ש"ח\n' : '';
        })() +
        (totalPriceText ? 'סה"כ לתשלום: ' + totalPriceText + ' ש"ח\n' : '') + '\n' +
        'הגיליון המלא: https://docs.google.com/spreadsheets/d/' + SPREADSHEET_ID;
      if (crm) {
        body += crm.ok
          ? '\n\nפתח בכרטיס ב-CRM: ' + CRM_PAGE_URL + '#c=' + crm.id + '\n'
          : '\n\n(לא נשמר ב-CRM — "סנכרון מגיליון ההזמנות" בעמוד ה-CRM ישלים אותו)\n';
      }
      if (agentError) body += '\n\nההזמנה לא הגיעה למערכת הסוכן (' + agentError + '). אפשר להזין אותה שם ביד.\n';
      var qlink = quoteLink_(data);
      if (qlink) {
        body += '\n\nלהפיכת ההזמנה להצעת מחיר (נפתח בדף הסוכן עם המחירים):\n' + qlink + '\n';
      }
      // הזמנת צרכן: מסמך פרטי העסקה חייב להגיע ללקוח עד האספקה (סעיף 14ג(ב))
      if (isConsumerOrder_(data)) {
        var docLink = consumerDocLink_(data);
        body += '\n\n— לפי חוק הגנת הצרכן: יש למסור ללקוח את פרטי העסקה עד מועד האספקה —\n' +
          (docLink
            ? 'לחיצה פותחת וואטסאפ ללקוח עם המסמך מוכן לשליחה:\n' + docLink + '\n'
            : 'הטלפון של הלקוח אינו נייד — שלחו את המסמך שלמטה בדרך אחרת, או צרפו אותו מודפס למשלוח.\n') +
          '\n' + consumerDoc_(data) + '\n';
      }
      // קובץ קליטה לריווחית — רק להזמנות שנכנסות ל-CRM (עסקיות, בלי הרשת והצרכן)
      var rivhit = crmEvent ? rivhitAttachments_(data, crm && crm.ok ? crm.rivhitNo : '') : null;
      if (rivhit) body += rivhitMailText_(rivhit, crm);
      var attachments = (pdf ? [pdf.blob] : []).concat(rivhit ? rivhit.files : []);
      var mailOpts = attachments.length ? { attachments: attachments } : {};
      // ההזמנה כבר נכתבה לגיליון למעלה — כשל בשליחת המייל (מכסת שליחה,
      // גודל צרופה, תקלה זמנית) לא יכול להפיל את הבקשה כולה ולגרום ללקוח
      // לראות שגיאה על הזמנה שבפועל נקלטה. אם השליחה עם הצרופה נכשלת,
      // מנסים שוב בלי הצרופה — עדיף התראה בלי הקובץ מאשר בלי התראה בכלל.
      try {
        MailApp.sendEmail(NOTIFY_EMAIL, subject, body, mailOpts);
      } catch (eMail) {
        if (mailOpts.attachments) {
          try {
            MailApp.sendEmail(NOTIFY_EMAIL, subject, body, {});
          } catch (eMailNoAttach) {
            Logger.log('שליחת מייל ההתראה נכשלה גם בלי הצרופה, להזמנה ' +
              clean_(data.orderId, 30) + ' (השורה כבר נכתבה לגיליון): ' + eMailNoAttach);
          }
        } else {
          Logger.log('שליחת מייל ההתראה נכשלה להזמנה ' +
            clean_(data.orderId, 30) + ' (השורה כבר נכתבה לגיליון): ' + eMail);
        }
      }
    }

    // מזהה הקובץ מוחזר כדי שסקריפט הממתינות יוכל לאסוף את כל התעודות
    // של הגל ולשלוח אותן במייל אחד.
    return ContentService.createTextOutput(JSON.stringify({
      success: true,
      pdfId: pdf && pdf.id ? pdf.id : '',
      pdfUrl: pdf ? pdf.url : ''
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// כותרות הגיליון. העמודות האחרונות נוספו אחרי "סטטוס" ולא באמצע השורה,
// כדי שגיליון קיים עם הזמנות ישנות לא יזוז — בשורות הישנות הן פשוט יישארו ריקות.
var SHEET_HEADERS = ['תאריך קבלה', 'מספר הזמנה', 'תאריך אספקה מבוקש', 'שם העסק',
  'איש קשר', 'טלפון', 'כתובת למשלוח', 'הערות', 'פירוט פריטים', 'סה"כ פריטים',
  'סה"כ לתשלום', 'סטטוס', 'שיטת אספקה', 'דמי משלוח', 'אופן תשלום', 'קובץ PDF'];
var STATUS_COL = 12; // מיקום עמודת הסטטוס (1-based)
var ORDER_ID_COL = 2; // מספר הזמנה
var DUP_SCAN_ROWS = 1000;

// השורה בגיליון עם מספר ההזמנה הזה (בין 1,000 השורות האחרונות), או null.
// השליחה מהאתר היא no-cors: כשהרשת בטלפון נופלת אחרי שהבקשה כבר הגיעה, הדפדפן
// רואה כשל, ותור האופליין בדף הסוכן שולח שוב — עם אותו מספר הזמנה.
function findOrderRow_(sheet, orderId) {
  if (!orderId) return null;
  var last = sheet.getLastRow();
  if (last < 2) return null;
  var n = Math.min(DUP_SCAN_ROWS, last - 1);
  var first = last - n + 1;
  var vals = sheet.getRange(first, ORDER_ID_COL, n, 1).getValues();
  for (var i = vals.length - 1; i >= 0; i--) {
    if (String(vals[i][0]).trim() === orderId) return first + i;
  }
  return null;
}

// מזהה הקובץ מתוך קישור Drive (.../file/d/<id>/view)
function pdfIdFromUrl_(url) {
  var m = String(url || '').match(/\/d\/([A-Za-z0-9_-]{10,})/);
  return m ? m[1] : '';
}

// יוצר את הגיליון עם כותרות ורשימת סטטוסים, ומשלים כותרות חסרות בגיליון קיים
function getOrCreateSheet_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(SHEET_HEADERS);
    sheet.getRange(1, 1, 1, SHEET_HEADERS.length).setFontWeight('bold').setBackground('#d9ead3');
    sheet.setFrozenRows(1);
    sheet.setRightToLeft(true);

    // רשימה נפתחת לעמודת הסטטוס
    var rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['חדשה', 'בטיפול', 'סופקה', 'חשבונית הופקה', 'בוטלה'], true)
      .build();
    sheet.getRange(2, STATUS_COL, 1000, 1).setDataValidation(rule);
  } else if (sheet.getLastColumn() < SHEET_HEADERS.length) {
    // שדרוג גיליון שנוצר בגרסה קודמת: משלימים רק את הכותרות החדשות בסוף
    var from = sheet.getLastColumn() + 1;
    var missing = SHEET_HEADERS.slice(from - 1);
    sheet.getRange(1, from, 1, missing.length)
      .setValues([missing]).setFontWeight('bold').setBackground('#d9ead3');
  }
  return sheet;
}

// פונקציית בדיקה - הרץ אותה מהעורך כדי לוודא שהכל מחובר (Run -> testOrder)
function testOrder() {
  var fake = {
    postData: {
      contents: JSON.stringify({
        orderId: 'AR-TEST-0001',
        date: '2026-07-08',
        totalItems: 5,
        totalPrice: 120.30,   // סופי: 105.30 + 15 משלוח
        subtotal: 105.30,
        discount: 0,
        shipping: 15.00,
        customer: {
          business: '', contact: 'ישראלה כהן', phone: '052-6000158',
          address: 'היצירה 16, אור יהודה', notes: 'בדיקה',
          shipping: 'איסוף מלוקר', payment: 'ביט / פייבוקס מראש'
        },
        items: [
          { id: 'ניק001', name: 'אקונומיקה 4 ליטר', qty: 2, unit: 'יחידה', price: 35.10, total: 70.20 },
          { id: 'PL001', name: 'שמפו לדוגמה', qty: 3, unit: 'יחידה', price: 35.10, total: 35.10, bundle: '2+1', free: 1 }
        ]
      })
    }
  };
  doPost(fake);
}
