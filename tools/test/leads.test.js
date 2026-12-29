/**
 * בדיקות לסקריפט הלידים (tools/google-apps-script-leads.gs).
 * הפיילוד נלכד מהאתר בדפדפן (tools/test/fixtures/crm-lead-payload.json).
 * להרצה: node tools/test/leads.test.js
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const PAYLOAD = require('./fixtures/crm-lead-payload.json');

function loadGs(crmResponse, opts) {
  opts = opts || {};
  const src = fs.readFileSync(path.join(__dirname, '..', 'google-apps-script-leads.gs'), 'utf8');
  const calls = { fetch: [], mail: [], agent: [] };
  const agentCodes = (opts.agentCodes || []).slice();
  const store = {};
  const env = {
    CacheService: { getScriptCache() { return { get: k => store[k] || null, put: (k, v) => { store[k] = v; } }; } },
    UrlFetchApp: {
      fetch(url, o) {
        if (url === AGENT_URL) {
          calls.agent.push({ key: o.headers['x-site-key'], body: JSON.parse(o.payload) });
          const code = agentCodes.shift();
          if (code === 'throw') throw new Error('timeout');
          return { getResponseCode() { return code; }, getContentText() { return JSON.stringify({ ok: code === 200 }); } };
        }
        calls.fetch.push({ url, body: JSON.parse(o.payload) });
        if (crmResponse instanceof Error) throw crmResponse;
        return { getContentText() { return JSON.stringify(crmResponse); } };
      }
    },
    MailApp: { sendEmail(to, subject, body) { calls.mail.push({ to, subject, body }); } },
    ContentService: {
      MimeType: { JSON: 'json' },
      createTextOutput(s) { return { content: s, setMimeType() { return this; } }; }
    },
    Logger: { log() {} },
    PropertiesService: { getScriptProperties() { return { getProperty: k => (opts.agent || {})[k] || null }; } },
    Utilities: { getUuid() { return '0f0f0f0f-1111-2222-3333-444444444444'; } }
  };
  const config = opts.placeholder ? '' :
    "CRM_URL = 'https://script.google.com/macros/s/CRM/exec'; CRM_SECRET = 'test-secret-abcdefgh';\n";
  const gs = new Function('CacheService', 'UrlFetchApp', 'MailApp', 'ContentService', 'Logger', 'PropertiesService', 'Utilities',
    src + '\n' + config + 'return { doPost: doPost, doGet: doGet, splitName_: splitName_ };'
  )(env.CacheService, env.UrlFetchApp, env.MailApp, env.ContentService, env.Logger, env.PropertiesService, env.Utilities);
  gs.calls = calls;
  gs.post = (data) => JSON.parse(gs.doPost({ postData: { contents: JSON.stringify(data) } }).content);
  return gs;
}

const AGENT_URL = 'https://agent.test/functions/v1/site-lead';
const AGENT = { AGENT_LEAD_URL: AGENT_URL, AGENT_KEY: 'site_test' };
const OK = { ok: true, id: 'Cabc123' };
const tests = [];
function test(name, fn) { tests.push([name, fn]); }

test('ליד: אירוע ל-CRM עם הסוד; שם ועסק מופרדים; "לא צוין" כריק', () => {
  const gs = loadGs(OK);
  gs.post(PAYLOAD);
  assert.strictEqual(gs.calls.fetch.length, 1);
  const b = gs.calls.fetch[0].body;
  assert.strictEqual(b.action, 'event');
  assert.strictEqual(b.secret, 'test-secret-abcdefgh');
  assert.strictEqual(b.event.type, 'lead');
  assert.strictEqual(b.event.name, 'דנה כהן');
  assert.strictEqual(b.event.business, 'מסעדת בדיקה');
  assert.strictEqual(b.event.phone, '050-1234567');
  assert.strictEqual(b.event.email, '');
  assert.strictEqual(b.event.message, 'צריך הצעה לחד פעמי');
  assert.strictEqual(b.event.subject, PAYLOAD._subject);
  assert.strictEqual(b.event.page, '/contact/');
});

test('מייל: כמו קודם, ובנוסף העמוד, המקור וקישור לכרטיס', () => {
  const gs = loadGs(OK);
  gs.post(PAYLOAD);
  const m = gs.calls.mail[0];
  assert.strictEqual(m.to, 'meiraroam@gmail.com');
  assert.strictEqual(m.subject, PAYLOAD._subject);
  assert.ok(m.body.indexOf('שם מלא: דנה כהן — מסעדת בדיקה') >= 0, m.body);
  assert.ok(m.body.indexOf('אימייל: לא צוין') >= 0, m.body);
  assert.ok(m.body.indexOf('עמוד: /contact/') >= 0, m.body);
  assert.ok(m.body.indexOf('פתח בכרטיס: https://aroam.co.il/crm-f428d7/#c=Cabc123') >= 0, m.body);
});

test('CRM נכשל (שגיאה או ok:false) — המייל יוצא ואומר להוסיף ידנית', () => {
  [new Error('timeout'), { ok: false, error: 'busy' }].forEach(resp => {
    const gs = loadGs(resp);
    assert.strictEqual(gs.post(PAYLOAD).success, 'true');
    assert.ok(gs.calls.mail[0].body.indexOf('לא נשמר ב-CRM — להוסיף ידנית') >= 0);
  });
});

test('בלי כתובת CRM (מציין מקום) — בלי קריאה, והמייל אומר להוסיף ידנית', () => {
  const gs = loadGs(OK, { placeholder: true });
  gs.post(PAYLOAD);
  assert.strictEqual(gs.calls.fetch.length, 0);
  assert.ok(gs.calls.mail[0].body.indexOf('לא נשמר ב-CRM') >= 0);
});

test('שדה המלכודת מולא — בלי מייל ובלי CRM, עם תשובת הצלחה', () => {
  const gs = loadGs(OK);
  assert.strictEqual(gs.post(Object.assign({}, PAYLOAD, { _honey: 'http://spam' })).success, 'true');
  assert.strictEqual(gs.calls.mail.length, 0);
  assert.strictEqual(gs.calls.fetch.length, 0);
});

test('ביטול עסקה — מייל בלבד, בלי CRM ובלי שורת כרטיס', () => {
  const gs = loadGs(OK);
  gs.post(Object.assign({}, PAYLOAD, { _subject: 'הודעת ביטול עסקה',
    'הודעה / בקשה': 'מספר תעודת זהות: 123456789' }));
  assert.strictEqual(gs.calls.fetch.length, 0);
  assert.strictEqual(gs.calls.mail.length, 1);
  assert.ok(gs.calls.mail[0].body.indexOf('CRM') < 0);
  assert.ok(gs.calls.mail[0].body.indexOf('123456789') >= 0);
});

test('הגבלת קצב: 100 בשעה', () => {
  const gs = loadGs(OK);
  for (let i = 0; i < 100; i++) gs.post(PAYLOAD);
  assert.strictEqual(gs.post(PAYLOAD).success, 'false');
  assert.strictEqual(gs.calls.mail.length, 100);
});

test('שם בלי עסק, ושם עם מקף רגיל', () => {
  const gs = loadGs(OK);
  assert.deepStrictEqual(gs.splitName_('דנה כהן'), { name: 'דנה כהן', business: '' });
  assert.deepStrictEqual(gs.splitName_('דנה-כהן'), { name: 'דנה-כהן', business: '' });
  assert.deepStrictEqual(gs.splitName_('דנה — מסעדה — סניף 2'), { name: 'דנה — מסעדה', business: 'סניף 2' });
});

test('מערכת הסוכן קלטה — בלי מייל ובלי CRM מכאן', () => {
  const gs = loadGs(OK, { agent: AGENT, agentCodes: [200] });
  assert.strictEqual(gs.post(PAYLOAD).success, 'true');
  assert.strictEqual(gs.calls.agent.length, 1);
  const { key, body } = gs.calls.agent[0];
  assert.strictEqual(key, 'site_test');
  assert.strictEqual(body.id, 'LD-0f0f0f0f-1111-2222-3333-444444444444');
  assert.deepStrictEqual([body.name, body.business, body.phone, body.email, body.message, body.page],
    ['דנה כהן', 'מסעדת בדיקה', '050-1234567', '', 'צריך הצעה לחד פעמי', '/contact/']);
  assert.strictEqual(gs.calls.mail.length, 0);
  assert.strictEqual(gs.calls.fetch.length, 0);
});

test('מערכת הסוכן לא קלטה — מייל ו-CRM כמו קודם', () => {
  [[[401], 1], [[429], 1], [[500, 500], 2], [['throw', 'throw'], 2]].forEach(([codes, n]) => {
    const gs = loadGs(OK, { agent: AGENT, agentCodes: codes });
    assert.strictEqual(gs.post(PAYLOAD).success, 'true');
    assert.strictEqual(gs.calls.agent.length, n, JSON.stringify(codes));
    assert.strictEqual(gs.calls.mail.length, 1);
    assert.strictEqual(gs.calls.fetch.length, 1);
  });
});

test('ניסיון שני מצליח — אותו מזהה, בלי מייל', () => {
  const gs = loadGs(OK, { agent: AGENT, agentCodes: ['throw', 200] });
  gs.post(PAYLOAD);
  assert.strictEqual(gs.calls.agent[0].body.id, gs.calls.agent[1].body.id);
  assert.strictEqual(gs.calls.mail.length, 0);
});

test('ביטול עסקה ושדה המלכודת לא מגיעים למערכת הסוכן; חסר מפתח — כמו קודם', () => {
  const gs = loadGs(OK, { agent: AGENT, agentCodes: [200] });
  gs.post(Object.assign({}, PAYLOAD, { _subject: 'הודעת ביטול עסקה' }));
  gs.post(Object.assign({}, PAYLOAD, { _honey: 'x' }));
  assert.strictEqual(gs.calls.agent.length, 0);
  assert.strictEqual(gs.calls.mail.length, 1);
  const no = loadGs(OK, { agent: { AGENT_LEAD_URL: AGENT_URL } });
  no.post(PAYLOAD);
  assert.strictEqual(no.calls.agent.length, 0);
  assert.strictEqual(no.calls.mail.length, 1);
});

test('doGet — בדיקת חיים', () => {
  assert.strictEqual(loadGs(OK).doGet().content, 'לידים — פעיל');
});

let failed = 0;
tests.forEach(([name, fn]) => {
  try { fn(); console.log('  V ' + name); }
  catch (e) { failed++; console.log('  X ' + name + '\n      ' + e.message); }
});
console.log(failed ? '\nנכשלו ' + failed + ' מתוך ' + tests.length
                   : '\nכל ' + tests.length + ' הבדיקות עברו');
process.exit(failed ? 1 : 0);
