"""'ורד צר' label from the 5008 design (~/Downloads/aroam_label_concepts/A_forest_updated.svg).

Logo, the '2 שכבות' icon, colours, font and text positions are copied from the 5008 file. Changes:
  * size: 150 x 100 mm (the 5008 file is 1140 x 690 units = 150 x 90.8 mm): the cream body is
    70 units taller and the body rows are spread over the extra height;
  * product name 'ורד צר' in place of '5008';
  * icon strip: '2 שכבות' (from 5008) + a drawn 'ספיגה גבוהה' icon in the 5008 icon style, in place
    of '27 ס״מ' and 'פרפורציה' (no values for this product);
  * the address in the contact line moved 8 units right: in Noto Sans Hebrew it touched the '|'.

Units inside the label are the 5008 file's units with the label's top-left at 0,0
(5008 canvas x-150, y-60). 1140 units = 150 mm.

    python3 build_vered.py
      ../vered/vered-tsar-print.pdf   print file: 156 x 106 mm incl. 3 mm bleed, all text as outlines
      ../vered/vered-tsar-print.svg   the same as SVG (die line in the hidden 'guides' layer)
      ../vered/vered-tsar-preview.png trimmed preview, ../vered/vered-vs-5008.png next to 5008
"""
import html as htmllib
import json
import math
import os
import pathlib
import re
import shutil
import signal
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "marketing/ads/src"))
from build import CHROME, render  # noqa: E402

TEMPLATE = pathlib.Path.home() / "Downloads/aroam_label_concepts/A_forest_updated.svg"
OUT = HERE.parent / "vered"
OUT.mkdir(exist_ok=True)

W, H = 1140, 760            # label in 5008 units (5008 itself: 1140 x 690)
K = 150 / W                 # mm per unit
# Chrome's PDF page sizes sit on a grid of (n + 0.5) x 0.96 pt; any other size is rounded and leaves a
# white sliver at the right/bottom edge. The sheet is the first grid size with at least 3 mm bleed.
PT = 25.4 / 72
TW, TH = ((math.ceil((d + 6) / PT / 0.96 - 0.5) + 0.5) * 0.96 * PT for d in (150, 100))
BX, BY = (TW - 150) / 2, (TH - 100) / 2
R = 50 * K                  # corner radius of the die line, mm
DARK, CREAM, PALE, LIGHT, GREY = "#1C4132", "#E7E0CF", "#A8DDB5", "#EAE9E2", "#6B7467"
FONT = "'Noto Sans Hebrew',Arial,sans-serif"

src = TEMPLATE.read_text(encoding="utf-8")


def grab(start, end):
    assert src.count(start) == 1, start
    i = src.index(start)
    return src[i:src.index(end, i) + len(end)]


logo = grab('<g id="logo"', '</g>\n</g>')
logo = re.sub(r'transform="translate\([^)]*\)', 'transform="translate(67.7,50.1)', logo, count=1)
# The 5008 '2 שכבות' icon, without its two captions (they are re-added below as text items).
layers_icon = re.sub(r"<text[^>]*>[^<]*</text>", "",
                     grab('<g transform="translate(1108.2,349.6) scale(0.62)">', "</g>"))

DY_ICONS, DY_RULE, DY_MARKETED, DY_CONTACT = 25, 50, 60, 70
ICON_Y = 289.6 + DY_ICONS
LAYERS_X, DROP_X, S = 958.2, 792.2, 0.62

STROKE = f'fill="none" stroke="{DARK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"'
drop_icon = (
    f'<g transform="translate({DROP_X},{ICON_Y}) scale({S})">'
    f'<rect x="3.5" y="23.5" width="211" height="229" rx="28" {STROKE}/>'
    f'<path d="M 109 56 C 109 56 64 112 64 142 A 45 45 0 0 0 154 142 C 154 112 109 56 109 56 Z" {STROKE}/>'
    f'<path d="M 86 148 A 24 24 0 0 0 103 168" fill="none" stroke="{DARK}" stroke-width="5" stroke-linecap="round"/>'
    f'</g>')


def item(name, x, y, size, fill, runs, anchor="end", dir="rtl", opacity=None):
    if isinstance(runs, str):
        runs = [(runs, 700)]
    return dict(name=name, x=x, y=y, size=size, anchor=anchor, dir=dir, fill=fill, opacity=opacity,
                runs=[dict(text=t, weight=w) for t, w in runs])


def in_icon(gx, x, y):
    return gx + S * x, ICON_Y + S * y


cy = 630 + DY_CONTACT
TEXTS = [
    item("title", 1094, 112, 76, LIGHT, "גליל נייר תעשייתי"),
    item("sub", 1094, 196, 52, PALE, "דו־שכבתי  ·  100% תאית"),
    item("layers_n", *in_icon(LAYERS_X, 177, 93), 66 * S, DARK, "2", "middle", "ltr"),
    item("layers_t", *in_icon(LAYERS_X, 160, 228), 26 * S, DARK, "שכבות", "middle"),
    item("drop_t", *in_icon(DROP_X, 109, 228), 26 * S, DARK, "ספיגה גבוהה", "middle"),
    item("name", 184, 406 + DY_ICONS, 92, DARK, "ורד צר", "middle"),
    item("marketed", 570, 576 + DY_MARKETED, 42, DARK,
         [("משווק ע״י ", 400), ("אהרוני שיווק והפצה", 700)], "middle"),
    item("c_addr", 1064, cy, 27, GREY, [("רח׳ היצירה 16, אור יהודה", 400)]),
    item("c_bar1", 760.485, cy, 27, GREY, [("|", 400)], "middle", "ltr", 0.55),
    item("c_tel", 740.235, cy, 27, GREY, [("03-634-6236", 400)], "end", "ltr"),
    item("c_bar2", 565.545, cy, 27, GREY, [("|", 400)], "middle", "ltr", 0.55),
    item("c_web", 545.295, cy, 27, GREY, [("aroam.co.il", 400)], "end", "ltr"),
    item("c_bar3", 391.395, cy, 27, GREY, [("|", 400)], "middle", "ltr", 0.55),
    item("c_mail", 371.145, cy, 27, GREY, [("meiraroam@gmail.com", 400)], "end", "ltr"),
]


def live(t):
    op = f' opacity="{t["opacity"]}"' if t["opacity"] else ""
    body = "".join(f'<tspan font-weight="{r["weight"]}">{r["text"]}</tspan>' for r in t["runs"])
    return (f'<text x="{t["x"]:.3f}" y="{t["y"]:.3f}" text-anchor="{t["anchor"]}" fill="{t["fill"]}" '
            f'font-family="{FONT}" font-size="{t["size"]:.3f}"{op}>{body}</text>')


def chrome_dump(page, budget=8000):
    tmp = HERE / "outline_tmp.html"
    tmp.write_text(page, encoding="utf-8")
    prof = tempfile.mkdtemp(prefix="chrome-label-")
    try:
        p = subprocess.Popen([CHROME, "--headless=new", "--disable-gpu", "--allow-file-access-from-files",
                              f"--user-data-dir={prof}", f"--virtual-time-budget={budget}", "--dump-dom",
                              tmp.as_uri()], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                             text=True, start_new_session=True)
        try:
            stdout, _ = p.communicate(timeout=120)
        except subprocess.TimeoutExpired:
            os.killpg(p.pid, signal.SIGKILL)
            raise
    finally:
        tmp.unlink(missing_ok=True)
        shutil.rmtree(prof, ignore_errors=True)
    return stdout


def outlines():
    page = (HERE / "outline_he.html").read_text(encoding="utf-8").replace(
        "__ITEMS__", json.dumps([{k: t[k] for k in ("name", "runs", "size", "anchor", "x", "y", "dir")}
                                 for t in TEXTS], ensure_ascii=False))
    m = re.search(r'<pre id="out">(.*?)</pre>', chrome_dump(page), re.S)
    txt = htmllib.unescape(m.group(1)) if m else "no output"
    if not txt.startswith("{"):
        raise RuntimeError(txt)
    return json.loads(txt)


def label_svg(texts_svg, comment):
    body = f"""
    <path d="M14 244 h1112 v{H - 14 - 244 - 38} a38 38 0 0 1 -38 38 h-1036 a38 38 0 0 1 -38 -38 z" fill="{CREAM}"/>
    {logo}
    {layers_icon.replace('translate(1108.2,349.6)', f'translate({LAYERS_X},{ICON_Y})')}
    {drop_icon}
    <rect x="46" y="{508 + DY_RULE}" width="1048" height="2" fill="{DARK}" opacity="0.18"/>
    {texts_svg}"""
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{TW:.4f}mm" height="{TH:.4f}mm" viewBox="0 0 {TW:.4f} {TH:.4f}">
  <!--
    אהרוני שיווק והפצה — גליל נייר תעשייתי "ורד צר", לפי העיצוב של 5008.
    גזירה 150 x 100 מ"מ | בליד {BX:.2f} מ"מ מכל צד | פינות {R:.1f} מ"מ | אזור בטוח 5 מ"מ.
    קו הגזירה ואזור הבטוח בשכבה id="guides" (מוסתרת).
    {comment}
  -->
  <rect x="0" y="0" width="{TW:.4f}" height="{TH:.4f}" fill="{DARK}"/>
  <g transform="translate({BX:.4f},{BY:.4f}) scale({K:.9f})">{body}
  </g>
  <g id="guides" display="none" fill="none" stroke-width="0.2">
    <rect x="{BX:.4f}" y="{BY:.4f}" width="150" height="100" rx="{R:.2f}" stroke="#00AEEF"/>
    <rect x="{BX + 5:.4f}" y="{BY + 5:.4f}" width="140" height="90" rx="{R - 5:.2f}" stroke="#EC008C" stroke-dasharray="1 1"/>
  </g>
</svg>
"""


def print_svg(o, band=DARK, accent=PALE):
    """The outlined print SVG. band/accent recolour the 5008 dark green and pastel (title, cream and grey stay)."""
    paths = "\n    ".join(
        f'<path d="{o[t["name"]]["d"]}" fill="{t["fill"]}"' + (f' opacity="{t["opacity"]}"' if t["opacity"] else "")
        + "/>" for t in TEXTS)
    svg = label_svg(paths, "כל הטקסט הומר לקווי מתאר (Noto Sans Hebrew) — אין צורך בגופן בדפוס.")
    assert svg.count(PALE) == 1
    return svg.replace(DARK, band).replace(PALE, accent)


def main():
    o = outlines()
    for t in TEXTS:
        if o[t["name"]]["warn"]:
            print("width warning", t["name"], o[t["name"]]["warn"])
    # Gaps between the contact items, in units (left edge of one to the right edge of the next).
    row = sorted((o[n]["left"], o[n]["right"], n) for n in o if n.startswith("c_"))
    print("contact gaps:", [(b[2], round(b[0] - a[1], 1)) for a, b in zip(row, row[1:])])

    svg = print_svg(o)
    svg_path = OUT / "vered-tsar-print.svg"
    svg_path.write_text(svg, encoding="utf-8")
    print("wrote", svg_path)

    live_svg = label_svg("\n    ".join(live(t) for t in TEXTS), "טקסט חי — לעריכה בלבד, לא לדפוס.")
    (OUT / "vered-tsar-live.svg").write_text(live_svg, encoding="utf-8")

    # PDF at the exact sheet size
    html = OUT / "vered-tsar-print.tmp.html"
    html.write_text(f'<!doctype html><html><head><meta charset="utf-8"><style>@page{{size:{TW:.4f}mm {TH:.4f}mm;margin:0}}'
                    # The <img> lands on whole CSS px, which can leave a sub-pixel white edge at the bottom;
                    # a dark SVG (CSS backgrounds are not printed) behind it, larger than the page, covers it.
                    f'html,body{{margin:0}}.bg{{position:fixed;left:0;top:0;width:{TW + 2:.4f}mm;height:{TH + 2:.4f}mm}}'
                    f'img{{position:fixed;left:0;top:0;width:{TW:.4f}mm;height:{TH:.4f}mm}}</style></head>'
                    f'<body><svg class="bg"><rect width="100%" height="100%" fill="{DARK}"/></svg>'
                    f'<img src="{svg_path.name}"></body></html>', encoding="utf-8")
    prof = tempfile.mkdtemp(prefix="chrome-label-")
    try:
        subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--allow-file-access-from-files",
                        f"--user-data-dir={prof}", "--no-pdf-header-footer",
                        f"--print-to-pdf={OUT / 'vered-tsar-print.pdf'}", "--virtual-time-budget=3000",
                        html.as_uri()], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=90)
    finally:
        html.unlink(missing_ok=True)
        shutil.rmtree(prof, ignore_errors=True)
    print("wrote", OUT / "vered-tsar-print.pdf")

    # previews from the outlined file (no web fonts involved)
    trimmed = svg.replace(f'width="{TW:.4f}mm" height="{TH:.4f}mm" viewBox="0 0 {TW:.4f} {TH:.4f}"',
                          f'viewBox="{BX:.4f} {BY:.4f} 150 100" style="width:100%;display:block"')
    rad = f"{R / 150 * 100:.2f}%/{R:.2f}%"
    render(f'<!doctype html><html><head><meta charset="utf-8"><style>*{{margin:0}}body{{background:#fff;width:1500px}}'
           f'.l{{width:1500px;border-radius:{rad};overflow:hidden}}</style></head>'
           f'<body><div class="l">{trimmed}</div></body></html>', OUT / "vered-tsar-preview.png", 1500, 1000)
    print("wrote", OUT / "vered-tsar-preview.png")

    orig = src.replace('viewBox="0 0 1440 810"', 'viewBox="150 60 1140 690" style="width:100%;display:block"')
    fonts = '<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Hebrew:wght@400;700&display=block" rel="stylesheet">'
    render(f'<!doctype html><html><head><meta charset="utf-8">{fonts}<style>*{{margin:0;box-sizing:border-box}}'
           f'body{{background:#ECEAE4;width:1640px;padding:40px;display:flex;gap:40px;align-items:flex-start;'
           f'font-family:"Noto Sans Hebrew",Arial}}h2{{font-size:24px;margin-bottom:12px;color:#22302A;text-align:right}}'
           f'.c{{width:760px}}.l{{border-radius:{rad};overflow:hidden}}.o{{border-radius:4.4%/7.2%;overflow:hidden}}'
           f'</style></head><body>'
           f'<div class="c"><h2>5008 — המקור</h2><div class="o">{orig}</div></div>'
           f'<div class="c"><h2>ורד צר — 150×100 מ״מ</h2><div class="l">{trimmed}</div></div></body></html>',
           OUT / "vered-vs-5008.png", 1640, 640, wait_ms=6000)
    print("wrote", OUT / "vered-vs-5008.png")


if __name__ == "__main__":
    main()
