/**
 * ממיר הזמנות לריווחית — קובץ מרוכז של כל החנויות.
 * להרצה: node tools/test/rivhit-batch.test.js [קובץ אמיתי.xlsx]
 * הקובץ האמיתי של הלקוח לא בריפו (הריפו פומבי); כשמעבירים אותו נבדקים גם הסכומים שלו.
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const XLSX = require('../rivhit/vendor/xlsx.full.min.js');
const B = require('../rivhit/src/batch.js');
const R = require('../rivhit/src/rivhit-file.js');
const Z = require('../rivhit/src/zip.js');
const M = require('../rivhit/src/mapping.js');
const MAPPING = require('../rivhit/src/mapping.json');

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const HEAD = ['מתחם', 'שם חנות', 'תיאור פריט', 'מחיר', 'כמות', 'סה"כ'];
const main = extra => ({ name: 'לפי חנות', firstRow: 1, rows: [
  HEAD,
  ['צפון', 'חנות א', 'מים', 9, 2, 18],
  ['צפון', 'חנות א', 'סבון', 4.5, 1, 4.5],
  [null, 'סה"כ חנות א', null, null, 3, 22.5],
  ['דרום', 'חנות ב', 'מים', 9, 1, 9],
  [null, 'סה"כ חנות ב', null, null, 1, 9],
  [null, 'סה"כ כללי', null, null, 4, 31.5]
].concat(extra || []) });
const summary = { name: 'סיכום', rows: [['מק"ט', 'תיאור פריט', 'מחיר', 'כמות', 'סה"כ'], [null, 'מים', 9, 3, 27]] };
const summary2 = { name: 'סיכום ללא מחירים', rows: [['תיאור פריט', 'כמות'], ['מים', 3]] };
const storeA = { name: 'א', rows: [['צפון', 'חנות א', 'מים', 9, 2, 18], ['צפון', 'חנות א', 'סבון', 4.5, 1, 4.5], [null, 'סה"כ חנות א', null, null, 3, 22.5]] };

test('הזמנה לכל חנות; הסיכומים וגיליונות החנויות לא נספרים פעמיים', () => {
  const r = B.parseOrderFile([main(), summary, summary2, storeA], 'x.xlsx');
  assert.strictEqual(r.batch, true);
  assert.deepStrictEqual(r.orders.map(o => [o.complex, o.branch, o.lines.length]), [['צפון', 'חנות א', 2], ['דרום', 'חנות ב', 1]]);
  assert.deepStrictEqual(r.warnings, []);
  assert.strictEqual(r.orders[1].lines[0].row, 5);
});
test('גם כשגיליון חנות או סיכום בא ראשון', () => {
  const r = B.parseOrderFile([summary, storeA, main()], 'x.xlsx');
  assert.strictEqual(r.orders.length, 2);
  assert.deepStrictEqual(r.warnings, []);
});
test('סה"כ שלא מסתדר ⇒ אזהרה לחנות ולכללי', () => {
  const s = main(); s.rows[1][4] = 3;
  const w = B.parseOrderFile([s], 'x.xlsx').warnings;
  assert.strictEqual(w.length, 4);
  assert.ok(w[0].includes('חנות א') && w[2].includes('כללי'));
});
test('גיליון חנות שונה מהמרוכז ⇒ אזהרה; חנות שחסרה במרוכז נוספת', () => {
  const diff = { name: 'א', rows: [['צפון', 'חנות א', 'מים', 9, 7, 63]] };
  const extra = { name: 'ג', rows: [['צפון', 'חנות ג', 'מים', 9, 1, 9]] };
  const r = B.parseOrderFile([main(), diff, extra], 'x.xlsx');
  assert.strictEqual(r.orders.length, 3);
  assert.strictEqual(r.orders[0].lines[0].qty, 2);
  assert.strictEqual(r.warnings.length, 2);
});
test('שם חנות בתא ממוזג; כמות לא מספרית נשמרת לתיקון; כמות בלי תיאור מדווחת', () => {
  const r = B.parseOrderFile([{ name: 'ג', rows: [HEAD,
    ['צפון', 'חנות א', 'מים', 9, 1], [null, null, 'סבון', 4, 'שניים'], ['צפון', 'חנות א', null, 4, 2],
    [null, 'סה"כ חנות א'], [null, null, 'יתום', 1, 1]] }], 'x.xlsx');
  assert.strictEqual(r.orders[0].lines.length, 2);
  assert.ok(Number.isNaN(r.orders[0].lines[1].qty));
  assert.strictEqual(r.warnings.length, 1);
  assert.strictEqual(r.orders[1].branch, '');   // אין חנות ⇒ validateOrder חוסם
});
test('הטופס הישן נקרא כמו קודם', () => {
  const wb = XLSX.read(fs.readFileSync(path.join(__dirname, 'fixtures', 'rivhit-north-face-glilot.xlsx')), { type: 'buffer' });
  const r = B.parseOrderFile(sheetsOf(wb), 'נורט פייס גלילות.xlsx');
  assert.strictEqual(r.batch, false);
  assert.strictEqual(r.orders[0].branch, 'נורט פייס גלילות');
  assert.strictEqual(r.orders[0].lines.length, 6);
});
test('קיצורי השמות נכנסים ל-30 תווים', () => {
  assert.ok(MAPPING.branches.length);
  MAPPING.branches.forEach(b => {
    assert.ok(b.name.length > 30 && b.short.length <= 30, b.short);
    assert.strictEqual(B.shortBranch(b.name, MAPPING.branches), b.short);
  });
  assert.strictEqual(B.shortBranch('חנות א', MAPPING.branches), 'חנות א');
  assert.strictEqual(B.cutBranch('חנות א'), '');
  assert.strictEqual(B.cutBranch('א'.repeat(31)).length, 30);
});
test('מספר פנימי: 198 מסמכים ביום, כולם שונים, בלי חפיפה עם ימים אחרים', () => {
  const seen = new Set();
  for (const d of [new Date(2026, 11, 30), new Date(2026, 11, 31), new Date(2027, 0, 1)]) {
    let c = null;
    for (let i = 0; i < 198; i++) { const n = B.nextDocNo(c, d); c = n.counter; assert.match(n.no, /^\d{6}$/); seen.add(n.no); }
    assert.throws(() => B.nextDocNo(c, d));
  }
  assert.strictEqual(seen.size, 594);
  assert.strictEqual(B.nextDocNo({ day: '6305', n: 5 }, new Date(2026, 11, 25)).no, '635901');
});

test('קובץ לכל מתחם: סדר, מתחם שחוזר, בלי מתחם, תווים אסורים ושמות כפולים', () => {
  const o = (branch, complex, batch = 1) => ({ branch, complex, batch });
  const g = B.groupByComplex([o('א', 'צפון'), o('ב', 'דרום/ים'), o('ג', 'צפון'), o('ד', ''), o('ה', 'צפון', 2), o('ו', 'צפון', 2), { branch: 'טופס בודד' }]);
  assert.deepStrictEqual(g.map(x => [x.name, x.orders.map(y => y.branch).join('')]), [
    ['צפון - 2 חנויות.txt', 'אג'], ['דרום ים - חנות אחת.txt', 'ב'], ['בלי מתחם - חנות אחת.txt', 'ד'],
    ['צפון - 2 חנויות (2).txt', 'הו'], ['טופס בודד.txt', 'טופס בודד']]);
});
test('ZIP תקין, עם שמות בעברית (נפתח בפייתון)', () => {
  const files = [{ name: 'גלילות - 11 חנויות.txt', bytes: R.encodeText('שלום\r\nעולם', 'cp1255').bytes }, { name: 'TLV.txt', bytes: new Uint8Array(0) }];
  const tmp = path.join(fs.mkdtempSync(path.join(require('os').tmpdir(), 'rivhit-')), 'a.zip');
  fs.writeFileSync(tmp, Z.buildZip(files, new Date(2026, 11, 27, 10, 30)));
  const out = require('child_process').execFileSync('python3', ['-c',
    'import zipfile,sys,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(json.dumps([[i.filename,z.read(i).decode("cp1255"),i.date_time] for i in z.infolist()]))', tmp]);
  assert.deepStrictEqual(JSON.parse(out), [['גלילות - 11 חנויות.txt', 'שלום\r\nעולם', [2026, 12, 27, 10, 30, 0]], ['TLV.txt', '', [2026, 12, 27, 10, 30, 0]]]);
  fs.rmSync(path.dirname(tmp), { recursive: true });
});

function sheetsOf(wb) {
  return wb.SheetNames.map(name => {
    const ws = wb.Sheets[name];
    return { name, firstRow: XLSX.utils.decode_range(ws['!ref']).s.r + 1,
      rows: XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true }) };
  });
}
if (process.argv[2]) test('הקובץ האמיתי', () => {
  const sheets = sheetsOf(XLSX.read(fs.readFileSync(process.argv[2]), { type: 'buffer' }));
  const r = B.parseOrderFile(sheets, path.basename(process.argv[2]));
  const lines = r.orders.flatMap(o => o.lines);
  const map = M.indexMap(MAPPING.map);
  const res = M.resolveLines(lines, map, M.indexItemsWithMapNames([], MAPPING.map));
  console.log('   ', r.orders.length, 'חנויות ·', lines.length, 'שורות ·', lines.reduce((s, l) => s + l.qty, 0), 'יחידות ·',
    lines.reduce((s, l) => s + l.qty * l.price, 0).toFixed(2), '₪ · אזהרות:', r.warnings);
  console.log('    בלי מק"ט:', [...new Set(res.filter(l => !l.code).map(l => l.desc))]);
  console.log('    שם נחתך:', r.orders.map(o => B.shortBranch(o.branch, MAPPING.branches)).filter(B.cutBranch));
  assert.deepStrictEqual(r.warnings, []);
});

let failed = 0;
tests.forEach(([name, fn]) => {
  try { fn(); console.log('  V ' + name); }
  catch (e) { failed++; console.log('  X ' + name + '\n      ' + e.message); }
});
console.log(failed ? '\nנכשלו ' + failed + ' מתוך ' + tests.length : '\nכל ' + tests.length + ' הבדיקות עברו');
process.exit(failed ? 1 : 0);
