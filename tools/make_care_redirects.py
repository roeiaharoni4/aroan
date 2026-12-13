#!/usr/bin/env python3
"""הפניות מדפי /care/ הישנים לקטלוג העסקי (13.12.26).

קטלוג הטיפוח הורד מהאתר ב-14.11.26 (care מוחרג ב-_config.yml), אבל לגוגל
עדיין יש עשרות כתובות /care/... שמחזירות 404. ב-GitHub Pages אין הפניות 301,
ולכן לכל כתובת נוצר דף הפניה: meta refresh מיידי (גוגל מתייחס אליו כהפניה
קבועה), canonical לדף היעד ו-location.replace.

הדפים נכתבים ל-redirects/ (לא ל-care/ — שם נמצאים קבצי הקטלוג המושבת, שלא
נמחקים). לכל קובץ front matter עם permalink, ו-Jekyll ב-GitHub Pages כותב
אותו לכתובת הישנה. שם התיקייה לא מתחיל ב-"care": ב-Jekyll, exclude: care
מחריג כל נתיב שמתחיל ב-care (גם care-redirects).

הרצה: python3 tools/make_care_redirects.py   (אידמפוטנטי; מוחק הפניות יתומות)
להחזרת /care/ לאתר — למחוק את התיקייה redirects/care.
"""
import os
import shutil
from html import escape

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://aroam.co.il'
OUT = os.path.join(ROOT, 'redirects', 'care')

# קטגוריית הטיפוח → דף הקטגוריה בקטלוג. כל מוצרי /care/ (שיער, כביסה לבית,
# היגיינת פה, נשים, גבר, כללי) נמכרים בקטלוג תחת "טיפוח והיגיינה".
DEFAULT_TARGET = '/catalog/hygiene/'
CATEGORY_TARGETS = {
    'hair': '/catalog/hygiene/',
    'laundry': '/catalog/hygiene/',
    'oral-care': '/catalog/hygiene/',
    'feminine': '/catalog/hygiene/',
    'men': '/catalog/hygiene/',
    'general': '/catalog/hygiene/',
}

STUB = '''---
permalink: "{path}"
sitemap: false
---
<!DOCTYPE html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<title>הדף עבר לקטלוג</title>
<link rel="canonical" href="{abs_url}">
<meta http-equiv="refresh" content="0; url={target}">
<meta name="robots" content="noindex">
<script>location.replace({target_js});</script>
</head>
<body>
<p>הדף עבר. <a href="{target}">לקטלוג טיפוח והיגיינה</a></p>
</body>
</html>
'''


def care_paths():
    base = os.path.join(ROOT, 'care')
    for dirpath, _dirs, files in os.walk(base):
        if 'index.html' in files:
            rel = os.path.relpath(dirpath, ROOT).replace(os.sep, '/')
            yield '/' + rel + '/'


def target_for(path):
    parts = path.strip('/').split('/')
    if len(parts) >= 2 and parts[1] in CATEGORY_TARGETS:
        return CATEGORY_TARGETS[parts[1]]
    return DEFAULT_TARGET


def main():
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    n = 0
    for path in sorted(care_paths()):
        target = target_for(path)
        rel = path.strip('/')[len('care'):].strip('/') or 'index'
        dest = os.path.join(OUT, rel.replace('/', os.sep) + '.html') if rel != 'index' \
            else os.path.join(OUT, 'index.html')
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest, 'w', encoding='utf-8', newline='\n') as f:
            f.write(STUB.format(path=path, target=escape(target), abs_url=escape(SITE + target),
                                target_js=repr(target).replace("'", '"')))
        n += 1
    print(f'{n} דפי הפניה ב-redirects/care')


if __name__ == '__main__':
    main()
