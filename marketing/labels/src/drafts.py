"""Label direction drafts: one series frame, colours from Sanzo Wada's
"A Dictionary of Color Combinations" (wada_colors.json, 159 colours / 348 combinations).

Each direction is shown on 'ורד צר' and, to judge it as a series, on 5012 with a
different combination from the book. Labels are 160x100 mm; every size inside a
label is in cqw (1cqw = 1% of the label width = 1.6 mm), so one component renders
at any scale.

    python3 drafts.py            -> ../drafts/dir_A.png, dir_B.png, dir_C.png, overview.png
"""
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "marketing/ads/src"))
from build import render  # noqa: E402

OUT = HERE.parent / "drafts"
OUT.mkdir(exist_ok=True)

WADA = json.loads((HERE / "wada_colors.json").read_text(encoding="utf-8"))
COMBOS = {}
for c in WADA:
    for k in c["combinations"]:
        COMBOS.setdefault(k, []).append(c)


def combo(n):
    return {c["name"]: c["hex"] for c in COMBOS[n]}


LOGO = (ROOT / "marketing/ads/src/assets/aroam_logo_vector.svg").read_text(encoding="utf-8")

ICON = {
    "layers2": '<path d="M3 9.5 12 5l9 4.5-9 4.5z"/><path d="M3 14.5 12 19l9-4.5"/>',
    "layers1": '<path d="M3 12 12 7.5l9 4.5-9 4.5z"/>',
    "tree": '<path d="M12 3 6.5 10.5h3L5.5 16.5h13l-4-6h3z"/><path d="M12 16.5V21"/>',
    "drop": '<path d="M12 3.2s-6.4 7.4-6.4 11.4a6.4 6.4 0 0 0 12.8 0C18.4 10.6 12 3.2 12 3.2z"/>',
}


def icon(name):
    return (f'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
            f'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">{ICON[name]}</svg>')


PRODUCTS = {
    "vered": {
        "type": "גליל נייר תעשייתי",
        "name": "ורד צר",
        "layers": 2,
        "specs": [("layers2", "דו שכבתי"), ("tree", "100% תאית"), ("drop", "כושר ספיגה גבוה")],
    },
    "5012": {
        "type": "גליל נייר תעשייתי",
        "name": "5012",
        "layers": 1,
        "specs": [("layers1", "חד שכבתי"), ("tree", "100% תאית")],
    },
}

COMPANY = ("משווק ע״י <b>אהרוני שיווק והפצה</b>",
           "רח׳ היצירה 16, אור יהודה",
           '<bdi>03-6346236</bdi> · <bdi>aroam.co.il</bdi> · <bdi>meiraroam@gmail.com</bdi>')

# Each direction maps its roles to the colours of one combination in the book.
DIRECTIONS = {
    "A": {
        "title": "כיוון א׳ — שדות צבע",
        "idea": "כמו עמוד בספר: המדבקה מחולקת לשדות צבע שטוחים. שדה המוצר מימין, שדה החברה משמאל.",
        "vered": (147, {"main": "Spinel Red", "side": "Turquoise Green", "ink": "Vandyke Red"}),
        "5012": (167, {"main": "Pale King's Blue", "side": "Ecru", "ink": "Vandar Poel's Blue"}),
    },
    "B": {
        "title": "כיוון ב׳ — שני צבעים וחותם",
        "idea": "רק שני צבעים: רקע ודיו. חותם עגול עם מספר השכבות, ורצועה תחתונה עם הלוגו ופרטי החברה.",
        "vered": (84, {"ground": "Seashell Pink", "ink": "Deep Slate Green"}),
        "5012": (119, {"ground": "Light Glaucous Blue", "ink": "Dark Tyrian Blue"}),
    },
    "C": {
        "title": "כיוון ג׳ — רקע כהה וסרט",
        "idea": "הקרוב ביותר למדבקה של היום: רקע ירוק כהה, השם בפסטל, וסרט צבעוני עם המפרט.",
        "vered": (271, {"ground": "Deep Slate Green", "name": "Cobalt Green",
                        "ribbon": "Pomegranite Purple", "ribbon_ink": "#ffffff", "rule": "Green Blue"}),
        "5012": (303, {"ground": "Deep Slate Olive", "name": "Naples Yellow",
                       "ribbon": "Peach Red", "ribbon_ink": "Deep Slate Olive", "rule": "Neutral Gray"}),
    },
}


def roles(n, mapping):
    cs = combo(n)
    return {k: (v if v.startswith("#") else cs[v]) for k, v in mapping.items()}


def specs_html(p, cls="spec", skip_layers=False):
    items = p["specs"][1:] if skip_layers else p["specs"]
    return "".join(f'<div class="{cls}">{icon(i)}<span>{t}</span></div>' for i, t in items)


def label_A(p, c):
    return f"""
<div class="label A" style="--main:{c['main']};--side:{c['side']};--ink:{c['ink']}">
  <div class="prod">
    <div class="type">{p['type']}</div>
    <div class="name">{p['name']}</div>
    <div class="specs">{specs_html(p)}</div>
  </div>
  <div class="co">
    <div class="logo">{LOGO}</div>
    <div class="foot">{'<br>'.join(COMPANY).replace(' · ', '<br>')}</div>
  </div>
</div>"""


def label_B(p, c):
    one = p["layers"] == 1
    return f"""
<div class="label B" style="--ground:{c['ground']};--ink:{c['ink']}">
  <div class="top">
    <div class="txt">
      <div class="type">{p['type']}</div>
      <div class="name">{p['name']}</div>
      <div class="rule"></div>
      <div class="specs">{specs_html(p, skip_layers=True)}</div>
    </div>
    <div class="seal"><b>{p['layers']}</b><span>{'שכבה' if one else 'שכבות'}</span></div>
  </div>
  <div class="band">
    <div class="foot">{COMPANY[0]}<br>{COMPANY[1]}<br>{COMPANY[2]}</div>
    <div class="logo">{LOGO}</div>
  </div>
</div>"""


def label_C(p, c):
    dots = " · ".join(t for _, t in p["specs"])
    return f"""
<div class="label C" style="--ground:{c['ground']};--name:{c['name']};--ribbon:{c['ribbon']};--rink:{c['ribbon_ink']};--rule:{c['rule']}">
  <div class="logo">{LOGO}</div>
  <div class="type">{p['type']}</div>
  <div class="name">{p['name']}</div>
  <div class="ribbon">{dots}</div>
  <div class="foot">{COMPANY[0]} · {COMPANY[1]}<br>{COMPANY[2]}</div>
</div>"""


BUILD = {"A": label_A, "B": label_B, "C": label_C}

CSS = """
@import url('https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;700;800&display=block');
*{box-sizing:border-box;margin:0;padding:0}
body{background:#ECEAE4;font-family:'Assistant',sans-serif;direction:rtl;color:#22302A}
.label{container-type:inline-size;aspect-ratio:16/10;position:relative;overflow:hidden;
  border-radius:3%/4.8%;box-shadow:0 1px 3px rgba(0,0,0,.18),0 8px 28px rgba(0,0,0,.10)}
.label svg.ic{width:4.4cqw;height:4.4cqw;flex:none}
.label .logo svg{display:block;width:100%;height:auto}

/* A: colour fields */
.A{display:flex;background:var(--main);color:var(--ink)}
.A .prod{flex:0 0 63%;background:var(--main);padding:7cqw 6cqw 6cqw;display:flex;flex-direction:column}
.A .type{font-weight:700;font-size:3.6cqw;letter-spacing:.02em}
.A .name{font-weight:800;font-size:15.5cqw;line-height:1;margin-top:1.2cqw}
.A .specs{margin-top:auto;display:flex;flex-direction:column;gap:1.6cqw}
.A .spec{display:flex;align-items:center;gap:1.8cqw;font-weight:700;font-size:3.5cqw}
.A .co{flex:1;background:var(--side);padding:6cqw 5cqw 5.5cqw;display:flex;flex-direction:column}
.A .co .logo{width:21cqw}
.A .foot{margin-top:auto;font-size:2.15cqw;line-height:1.5;font-weight:600}

/* B: two colours, seal and band */
.B{background:var(--ground);color:var(--ink);display:flex;flex-direction:column}
.B .top{flex:1;display:flex;justify-content:space-between;align-items:center;padding:6cqw 7cqw 3cqw}
.B .type{font-weight:700;font-size:3.4cqw;letter-spacing:.02em}
.B .name{font-weight:800;font-size:14.5cqw;line-height:1;margin-top:.8cqw}
.B .rule{height:.45cqw;background:var(--ink);width:100%;margin:3cqw 0 2.6cqw}
.B .specs{display:flex;gap:4.5cqw}
.B .spec{display:flex;align-items:center;gap:1.5cqw;font-weight:700;font-size:3.3cqw}
.B .seal{flex:none;width:25cqw;height:25cqw;border-radius:50%;background:var(--ink);color:var(--ground);
  display:flex;flex-direction:column;align-items:center;justify-content:center;margin-inline-start:4cqw}
.B .seal b{font-weight:800;font-size:13cqw;line-height:.95}
.B .seal span{font-weight:700;font-size:3.4cqw}
.B .band{flex:0 0 22%;background:var(--ink);color:var(--ground);display:flex;align-items:center;
  justify-content:space-between;padding:0 7cqw}
.B .band .foot{font-size:2.15cqw;line-height:1.45;font-weight:600}
.B .band .logo{width:15cqw}

/* C: dark ground and ribbon */
.C{background:var(--ground);color:var(--name)}
.C .type{margin-top:7cqw}
.C .logo{position:absolute;left:5.5cqw;top:5.5cqw;width:19cqw}
.C .type{padding:0 7cqw;font-weight:700;font-size:3.5cqw;letter-spacing:.03em;opacity:.92}
.C .name{padding:0 7cqw;font-weight:800;font-size:15.5cqw;line-height:1;margin-top:1cqw}
.C .ribbon{margin-top:4cqw;width:74%;background:var(--ribbon);color:var(--rink);font-weight:700;
  font-size:3.5cqw;padding:2.2cqw 7cqw;border-radius:0 0 0 0}
.C .foot{position:absolute;inset-inline:7cqw;bottom:5cqw;border-top:.3cqw solid var(--rule);
  padding-top:2cqw;font-size:2.15cqw;line-height:1.5;font-weight:600}

/* sheets */
.sheet{padding:44px 56px 52px}
.sheet h1{font-size:40px;font-weight:800}
.sheet p.idea{font-size:22px;margin-top:6px;color:#4A5650;max-width:1150px}
.big{width:1288px;margin-top:30px}
.row{display:flex;gap:44px;margin-top:40px;align-items:center}
.small{width:560px}
.chips{display:flex;flex-direction:column;gap:22px}
.chips h3{font-size:22px;font-weight:700}
.sw{display:flex;gap:12px;margin-top:8px;direction:ltr;justify-content:flex-end}
.sw div{width:120px}
.sw i{display:block;height:58px;border-radius:6px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.08)}
.sw small{display:block;font-size:14px;margin-top:5px;line-height:1.25;color:#3A4540;font-family:Arial,sans-serif}
.over{padding:40px 48px;display:flex;gap:40px}
.over .col{width:640px}
.over h2{font-size:28px;font-weight:800;margin-bottom:16px}
"""


def swatches(n):
    cells = "".join(f'<div><i style="background:{c["hex"]}"></i><small>{c["name"]}<br>{c["hex"].upper()}</small></div>'
                    for c in COMBOS[n])
    return f'<div class="sw">{cells}</div>'


def page(body, w):
    return (f'<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8">'
            f'<style>{CSS} body{{width:{w}px}}</style></head><body>{body}</body></html>')


def sheet(key):
    d = DIRECTIONS[key]
    nv, cv = d["vered"]
    n5, c5 = d["5012"]
    big = BUILD[key](PRODUCTS["vered"], roles(nv, cv))
    small = BUILD[key](PRODUCTS["5012"], roles(n5, c5))
    body = f"""<div class="sheet">
<h1>{d['title']}</h1><p class="idea">{d['idea']}</p>
<div class="big">{big}</div>
<div class="row"><div class="small">{small}</div>
<div class="chips">
  <div><h3>ורד צר — צירוף {nv} בספר</h3>{swatches(nv)}</div>
  <div><h3>5012 באותה מסגרת — צירוף {n5}</h3>{swatches(n5)}</div>
</div></div></div>"""
    return page(body, 1400)


def overview():
    cols = ""
    for key, d in DIRECTIONS.items():
        nv, cv = d["vered"]
        cols += f'<div class="col"><h2>{d["title"]}</h2>{BUILD[key](PRODUCTS["vered"], roles(nv, cv))}</div>'
    return page(f'<div class="over">{cols}</div>', 2096)


if __name__ == "__main__":
    for key in DIRECTIONS:
        render(sheet(key), OUT / f"dir_{key}.png", 1400, 1470, wait_ms=6000)
        print("wrote", OUT / f"dir_{key}.png")
    render(overview(), OUT / "overview.png", 2096, 560, wait_ms=6000)
    print("wrote", OUT / "overview.png")
