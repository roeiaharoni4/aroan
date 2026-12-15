#!/usr/bin/env python3
"""הפניות מדפי /care/ הישנים ומכתובות ישנות של דפי מוצר (13.12.26).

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
from urllib.parse import quote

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

# דפי מוצר בקטלוג שהכתובת שלהם השתנתה (שינוי שם או פיצול לגדלים) או שהמוצר
# נמחק — נאספו מכל הגרסאות של sitemap.xml ב-git (13.12.26). מוצר שעדיין קיים
# מופנה לדף החדש שלו; מוצר שנמחק — לדף הקטגוריה או תת-הקטגוריה שלו.
# מוצר שמשנים לו שם בעתיד — להוסיף כאן ולהריץ שוב.
OLD_PRODUCT_TARGETS = {
    'גליל-תעשייתי-תאית-דו-שכבתי': '/catalog/product/גליל-תעשייתי-דו-שכבתי-5008/',
    'גל-אסלה-סנו': '/catalog/product/גל-אסלה/',
    'מסיר-אבנית-קלין': '/catalog/cleaning/toilet-cleaners/',
    'גביע-150250-מל': '/catalog/product/גביע-150-מל-100-יח/',
    'ג-ל-כביסה-2-5-ליטר-פרסיל': '/catalog/product/גל-כביסה-2-5-ליטר-פרסיל/',
    'דאודורנט-נשים-rexsona': '/catalog/product/דאודורנט-נשים-Rexona/',
    'כוסות-אספרסו-4oz-50-יח': '/catalog/product/כוסות-אספרסו-4oz-1000-יח/',
    'כוסות-נייר-8B-50-יח': '/catalog/product/כוסות-נייר-8B-1000-יח/',
    'כוסות-נייר-8oz': '/catalog/product/כוסות-נייר-8oz-1000-יח/',
    'כוסות-פלסטיק-לשתיה-קרה-180-מל': '/catalog/product/כוסות-פלסטיק-לשתיה-קרה-180-מל-3000-יח/',
    'מבשם-בוטיק-Water-Sky': '/catalog/air-fresheners/',
    'מבשם-בוטיק-Water': '/catalog/air-fresheners/',
    'מטליות-לחות-לניקוי-כללי-בדלי': '/catalog/cleaning-accessories/',
    'מנקה-אסלה-ליטר-סנו': '/catalog/cleaning/toilet-cleaners/',
    'מתקן-לסבון-ידיים-סנו': '/catalog/product/מתקן-לסבון-ידיים-סנו-לבן/',
    'מתקן-סבון-ידיים-סנו': '/catalog/product/מתקן-סבון-ידיים-סנו-חלון-שקוף/',
    'נוזל-כלים-18%-1-5-ל-קלין': '/catalog/cleaning/dish-soap/',
    'נייר-קרם-במגוון-צבעים': '/catalog/product/נייר-קרפ-במגוון-צבעים/',
    'פח-שובך-2550-ליטר': '/catalog/product/פח-שובך-25-ליטר/',
    'צלחות-פלסטיק-גדולות-במיוחד-1-קג': '/catalog/product/צלחות-פלסטיק-גדולות-100-יח/',
    'קופסת-פלסטיק-11-52-ליטר': '/catalog/product/קופסת-פלסטיק-1-ליטר/',
    'קערת-חומוס-ליטר-מל': '/catalog/product/קערת-חומוס-1-ליטר/',
    'רסס-נגב-Dettol': '/catalog/cleaning/',
    'DOVE-סבון-מוצק-קלאסי-רביעיה-490-גרנה': '/catalog/product/DOVE-סבון-מוצק-קלאסי-רביעייה-490-גר/',
    'k300': '/catalog/product/קוטל-חרקים-K300-סנו/',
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
<p>הדף עבר. <a href="{target}">להמשך לדף החדש</a></p>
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


def write_stub(dest, path, target):
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    # permalink מקודד: Jekyll מפענח אותו לשם התיקייה, ו-% בשם (נוזל כלים 18%)
    # היה נשבר בלי קידוד. יעדים מקודדים כמו בשאר האתר.
    t = quote(target, safe='/')
    with open(dest, 'w', encoding='utf-8', newline='\n') as f:
        f.write(STUB.format(path=quote(path, safe='/'), target=escape(t), abs_url=escape(SITE + t),
                            target_js='"' + t + '"'))


def old_products():
    out = os.path.join(ROOT, 'redirects', 'catalog-product')
    if os.path.isdir(out):
        shutil.rmtree(out)
    n = 0
    for slug, target in sorted(OLD_PRODUCT_TARGETS.items()):
        if os.path.exists(os.path.join(ROOT, 'catalog', 'product', slug, 'index.html')):
            print(f'דילוג: catalog/product/{slug} קיים שוב')
            continue
        tdir = os.path.join(ROOT, target.strip('/'), 'index.html')
        if not os.path.exists(tdir):
            raise SystemExit(f'יעד לא קיים: {target} (עבור {slug})')
        write_stub(os.path.join(out, slug + '.html'), f'/catalog/product/{slug}/', target)
        n += 1
    print(f'{n} דפי הפניה ב-redirects/catalog-product')


def main():
    old_products()
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    n = 0
    for path in sorted(care_paths()):
        target = target_for(path)
        rel = path.strip('/')[len('care'):].strip('/') or 'index'
        dest = os.path.join(OUT, rel.replace('/', os.sep) + '.html') if rel != 'index' \
            else os.path.join(OUT, 'index.html')
        write_stub(dest, path, target)
        n += 1
    print(f'{n} דפי הפניה ב-redirects/care')


if __name__ == '__main__':
    main()
