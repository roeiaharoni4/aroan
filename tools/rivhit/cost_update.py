#!/usr/bin/env python3
"""קובץ "עדכון מחירים" לריווחית ממחירי עלות חדשים.

ריווחית: תחזוקה ← יבוא כרטיסי פריטים מקובץ טקסט ← "עדכון מחירים" ← יבא קובץ טקסט ← שמור.
המבנה לפי התבנית הרשמית "מבנה קובץ עדכון שמות הפריטים, מחירי עלות ומכירה":
טאבים, בלי כותרות, Windows-1255, CRLF, 9 עמודות —
מספר פריט · שם פריט · מחיר עלות $ · מחיר עלות ₪ · % רווח · מטבע · שער חליפין · מחיר מכירה $ · מחיר מכירה ₪.
"כל השדות חובה, חוץ מ-% רווח" — לכן השם, המטבע, השער ומחירי המכירה נלקחים כמו שהם
מייצוא הפריטים, כדי שלא ישתנו, ו-% רווח נשאר ריק (ריווחית מחשבת אותו מהעלות והמכירה).

שימוש:
  python3 tools/rivhit/cost_update.py --export ~/Downloads/פריטים.csv --costs costs.csv -o עלויות.txt
  python3 tools/rivhit/cost_update.py ... --only 274,1093        # ניסיון על פריטים בודדים

costs.csv: שתי עמודות, מספר פריט ועלות חדשה (שורת כותרת מותרת). שורה בלי עלות מדולגת.
"""
import argparse
import csv
import io
import sys

FIELDS = ('item_num', 'item_name', 'item_cost_$', 'item_cost_nis', 'mtc_code',
          'mtc_rate', 'item_sale_$', 'item_sale_nis')


def read_export(path):
    raw = open(path, 'rb').read()
    if raw[:2] in (b'\xff\xfe', b'\xfe\xff'):
        text = raw.decode('utf-16')
    else:
        text = raw.decode('utf-8-sig')
    first = text.split('\n', 1)[0]
    sep = '\t' if '\t' in first else ','
    rows = list(csv.DictReader(io.StringIO(text), delimiter=sep))
    missing = [f for f in FIELDS if f not in (rows[0] if rows else {})]
    if missing:
        sys.exit('בייצוא חסרות עמודות: ' + ', '.join(missing))
    return {r['item_num'].strip(): r for r in rows if r['item_num'].strip()}


def num(s):
    s = str(s).strip().replace(',', '').replace('₪', '')
    if s == '':
        return None
    return float(s)


def fmt(x):
    """עד 4 ספרות אחרי הנקודה, בלי אפסים מיותרים מעבר לשתיים."""
    s = '%.4f' % x
    whole, frac = s.split('.')
    frac = frac.rstrip('0')
    return whole + '.' + frac.ljust(2, '0')


def read_costs(path):
    out = []
    with open(path, encoding='utf-8-sig', newline='') as f:
        for i, row in enumerate(csv.reader(f), 1):
            if len(row) < 2:
                continue
            item, cost = row[0].strip(), row[1].strip()
            if not item.isdigit():
                if i == 1:
                    continue  # כותרת
                out.append((i, item, cost, 'מספר פריט לא תקין'))
                continue
            out.append((i, item, cost, None))
    return out


def build(export, costs, only=None):
    lines, report = [], {'changed': [], 'same': [], 'empty': 0, 'bad': [], 'above_sale': [], 'inactive': []}
    seen = set()
    for line_no, item, cost, err in costs:
        if err:
            report['bad'].append((line_no, item, err))
            continue
        if only and item not in only:
            continue
        try:
            new = num(cost)
        except ValueError:
            report['bad'].append((line_no, item, 'עלות לא מספר: ' + cost))
            continue
        if new is None:
            report['empty'] += 1
            continue
        if new < 0:
            report['bad'].append((line_no, item, 'עלות שלילית'))
            continue
        if item in seen:
            report['bad'].append((line_no, item, 'מספר פריט כפול'))
            continue
        seen.add(item)
        r = export.get(item)
        if not r:
            report['bad'].append((line_no, item, 'לא נמצא בייצוא'))
            continue
        old = num(r['item_cost_nis']) or 0.0
        if abs(new - old) < 0.00005:
            report['same'].append(item)
            continue
        if r.get('compute_0037', '').strip() == 'לא פעיל':
            report['inactive'].append(item)
        sale = num(r['item_sale_nis']) or 0.0
        if sale > 0 and new > sale:
            report['above_sale'].append((item, new, sale))
        lines.append([
            item,
            r['item_name'],           # בדיוק כמו בריווחית, כולל רווחים
            r['item_cost_$'].strip(),
            fmt(new),
            '',                        # % רווח — ריווחית מחשבת
            r['mtc_code'].strip(),
            r['mtc_rate'].strip(),
            r['item_sale_$'].strip(),
            r['item_sale_nis'].strip(),
        ])
        report['changed'].append((item, r['item_name'].strip(), old, new))
    if only:
        report['missing_only'] = sorted(set(only) - seen)
    return lines, report


def write(lines, path):
    for ln in lines:
        for v in ln:
            if any(ch in v for ch in '\t\r\n'):
                sys.exit('טאב או ירידת שורה בשדה של פריט ' + ln[0])
    data = '\r\n'.join('\t'.join(ln) for ln in lines).encode('cp1255')
    open(path, 'wb').write(data)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--export', required=True, help='ייצוא הפריטים מריווחית (UTF-16)')
    ap.add_argument('--costs', required=True, help='CSV: מספר פריט, עלות חדשה')
    ap.add_argument('--only', help='רק פריטים אלה, מופרדים בפסיק (לניסיון)')
    ap.add_argument('-o', '--out', required=True)
    a = ap.parse_args()
    only = set(x.strip() for x in a.only.split(',')) if a.only else None
    lines, rep = build(read_export(a.export), read_costs(a.costs), only)
    if rep['bad']:
        for b in rep['bad']:
            print('שגיאה בשורה %s (פריט %s): %s' % b)
        sys.exit('לא נוצר קובץ — יש לתקן את השגיאות.')
    if not lines:
        sys.exit('אין עלויות שהשתנו — לא נוצר קובץ.')
    write(lines, a.out)
    print('נכתבו %d פריטים ל-%s' % (len(lines), a.out))
    print('עלות זהה לקיימת (לא נכנסו): %d · שורות ריקות: %d' % (len(rep['same']), rep['empty']))
    for item, new, sale in rep['above_sale']:
        print('שימו לב: פריט %s — עלות %s גבוהה ממחיר המכירה %s' % (item, fmt(new), fmt(sale)))
    for item in rep['inactive']:
        print('שימו לב: פריט %s בקבוצה "לא פעיל"' % item)
    for item in rep.get('missing_only', []):
        print('פריט %s מהניסיון בלי עלות חדשה' % item)


if __name__ == '__main__':
    main()
