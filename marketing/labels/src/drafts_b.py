"""Direction B, second round: three layouts of the two-colour frame at 150x100 mm.

Each layout uses two colours of one combination in Wada's book (light ground + dark ink).
Sizes are in cqw of the label (1cqw = 1.5 mm at 150 mm wide).

    python3 drafts_b.py   -> ../drafts/b_overview.png, b1.png, b2.png, b3.png
"""
from drafts import COMBOS, LOGO, OUT, icon, render  # noqa: F401

VERED = {
    "type": "גליל נייר תעשייתי",
    "name": "ורד צר",
    "layers": "2", "layers_word": "שכבות",
    "specs": [("tree", "100% תאית"), ("drop", "כושר ספיגה גבוה")],
}

CO = ("משווק ע״י <b>אהרוני שיווק והפצה</b> · רח׳ היצירה 16, אור יהודה",
      "<bdi>03-6346236</bdi> · <bdi>aroam.co.il</bdi> · <bdi>meiraroam@gmail.com</bdi>")


def hexes(n, light, dark):
    cs = {c["name"]: c["hex"] for c in COMBOS[n]}
    return cs[light], cs[dark]


VARIANTS = {
    "b1": {"title": "ב1 — שני שדות, כמו זוג בספר", "combo": (273, "Hermosa Pink", "Pansy Purple")},
    "b2": {"title": "ב2 — מסגרת קלאסית, הכל במרכז", "combo": (342, "Corinthian Pink", "Deep Slate Olive")},
    "b3": {"title": "ב3 — פס צד", "combo": (84, "Seashell Pink", "Deep Slate Green")},
}


def specs(p, sep=False):
    items = [f'<span class="sp">{icon(i)}<span>{t}</span></span>' for i, t in p["specs"]]
    return '<i class="dot">·</i>'.join(items) if sep else "".join(items)


def b1(p, lt, dk):
    return f"""<div class="label b1" style="--lt:{lt};--dk:{dk}">
  <div class="top">
    <div class="txt"><div class="type">{p['type']}</div><div class="name">{p['name']}</div></div>
    <div class="seal"><b>{p['layers']}</b><span>{p['layers_word']}</span></div>
  </div>
  <div class="bot">
    <div class="info"><div class="specs">{specs(p)}</div>
      <div class="foot">{CO[0]}<br>{CO[1]}</div></div>
    <div class="logo">{LOGO}</div>
  </div>
</div>"""


def b2(p, lt, dk):
    return f"""<div class="label b2" style="--lt:{lt};--dk:{dk}">
  <div class="frame">
    <div class="logo">{LOGO}</div>
    <div class="type">{p['type']}</div>
    <div class="name">{p['name']}</div>
    <div class="medal"><i></i><div class="seal"><b>{p['layers']}</b><span>{p['layers_word']}</span></div><i></i></div>
    <div class="specs">{specs(p, sep=True)}</div>
    <div class="foot">{CO[0]}<br>{CO[1]}</div>
  </div>
</div>"""


def b3(p, lt, dk):
    return f"""<div class="label b3" style="--lt:{lt};--dk:{dk}">
  <div class="main">
    <div class="type">{p['type']}</div>
    <div class="name">{p['name']}</div>
    <div class="rule"></div>
    <div class="specs">{specs(p)}</div>
    <div class="foot">{CO[0]}<br>{CO[1]}</div>
  </div>
  <div class="band">
    <div class="logo">{LOGO}</div>
    <div class="seal"><b>{p['layers']}</b><span>{p['layers_word']}</span></div>
  </div>
</div>"""


BUILD = {"b1": b1, "b2": b2, "b3": b3}

CSS = """
@import url('https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;700;800&family=Frank+Ruhl+Libre:wght@700;900&display=block');
*{box-sizing:border-box;margin:0;padding:0}
body{background:#ECEAE4;font-family:'Assistant',sans-serif;direction:rtl;color:#22302A}
.label{container-type:inline-size;aspect-ratio:3/2;position:relative;overflow:hidden;
  border-radius:3.3%/5%;box-shadow:0 1px 3px rgba(0,0,0,.18),0 8px 28px rgba(0,0,0,.10)}
.label .logo svg{display:block;width:100%;height:auto}
.label svg.ic{width:4.2cqw;height:4.2cqw;flex:none}
.sp{display:inline-flex;align-items:center;gap:1.5cqw}
.seal{flex:none;border-radius:50%;display:flex;flex-direction:column;align-items:center;justify-content:center}
.seal b{font-weight:800;line-height:.95}
.seal span{font-weight:700}

/* b1: two fields, like a pair in the book */
.b1{display:flex;flex-direction:column;background:var(--lt)}
.b1 .top{flex:0 0 57%;background:var(--dk);color:var(--lt);display:flex;align-items:center;
  justify-content:space-between;padding:0 7cqw}
.b1 .type{font-weight:700;font-size:3.6cqw;letter-spacing:.02em}
.b1 .name{font-weight:800;font-size:16.5cqw;line-height:1;margin-top:.6cqw}
.b1 .seal{width:21cqw;height:21cqw;border:.6cqw solid var(--lt)}
.b1 .seal b{font-size:11cqw}.b1 .seal span{font-size:3.2cqw}
.b1 .bot{flex:1;color:var(--dk);display:flex;align-items:center;justify-content:space-between;padding:0 7cqw}
.b1 .specs{display:flex;gap:5cqw;font-weight:700;font-size:3.6cqw}
.b1 .foot{margin-top:2.4cqw;font-size:2.1cqw;line-height:1.5;font-weight:600}
.b1 .logo{width:17cqw}

/* b2: classic frame, centred */
.b2{background:var(--lt);color:var(--dk);padding:3.2%}
.b2 .frame{height:100%;border:.45cqw solid var(--dk);border-radius:2.4cqw;outline:.18cqw solid var(--dk);
  outline-offset:-1.3cqw;display:flex;flex-direction:column;align-items:center;padding:4cqw 6cqw 3.6cqw;text-align:center}
.b2 .logo{width:13cqw}
.b2 .type{margin-top:1.8cqw;font-weight:700;font-size:3.3cqw;letter-spacing:.08em}
.b2 .name{font-family:'Frank Ruhl Libre',serif;font-weight:900;font-size:13.5cqw;line-height:1;margin-top:.4cqw}
.b2 .medal{display:flex;align-items:center;gap:2.4cqw;width:72%;margin-top:2cqw}
.b2 .medal i{flex:1;height:.3cqw;background:var(--dk)}
.b2 .seal{width:12.5cqw;height:12.5cqw;background:var(--dk);color:var(--lt)}
.b2 .seal b{font-size:6.2cqw}.b2 .seal span{font-size:2.1cqw}
.b2 .specs{margin-top:1.8cqw;margin-bottom:2.4cqw;display:flex;align-items:center;gap:2.4cqw;font-weight:700;font-size:3.4cqw}
.b2 .dot{font-style:normal}
.b2 .foot{margin-top:auto;font-size:2.05cqw;line-height:1.5;font-weight:600}

/* b3: side band */
.b3{display:flex;background:var(--lt);color:var(--dk)}
.b3 .main{flex:1;display:flex;flex-direction:column;padding:7cqw 7cqw 5.5cqw 5cqw}
.b3 .type{font-weight:700;font-size:3.5cqw;letter-spacing:.02em}
.b3 .name{font-weight:800;font-size:16cqw;line-height:1;margin-top:.6cqw}
.b3 .rule{height:.45cqw;background:var(--dk);margin:3cqw 0 2.6cqw}
.b3 .specs{display:flex;gap:5cqw;font-weight:700;font-size:3.5cqw}
.b3 .foot{margin-top:auto;font-size:2.05cqw;line-height:1.5;font-weight:600}
.b3 .band{flex:0 0 29%;background:var(--dk);color:var(--lt);display:flex;flex-direction:column;
  align-items:center;justify-content:space-between;padding:7cqw 0 6cqw}
.b3 .logo{width:19cqw}
.b3 .seal{width:19cqw;height:19cqw;border:.55cqw solid var(--lt)}
.b3 .seal b{font-size:10cqw}.b3 .seal span{font-size:3cqw}

.over{padding:40px 48px;display:flex;gap:40px}
.over .col{width:660px}
.over h2{font-size:27px;font-weight:800;margin-bottom:8px}
.over p{font-size:17px;margin-bottom:16px;color:#4A5650;direction:ltr;text-align:right;font-family:Arial,sans-serif}
.solo{padding:0}
.solo .label{width:1500px;border-radius:0;box-shadow:none}
"""


def page(body, w):
    return (f'<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8">'
            f'<style>{CSS} body{{width:{w}px}}</style></head><body>{body}</body></html>')


def label(key):
    n, light, dark = VARIANTS[key]["combo"]
    return BUILD[key](VERED, *hexes(n, light, dark))


if __name__ == "__main__":
    cols = ""
    for key, v in VARIANTS.items():
        n, light, dark = v["combo"]
        cols += f'<div class="col"><h2>{v["title"]}</h2><p>{n} · {light} + {dark}</p>{label(key)}</div>'
    render(page(f'<div class="over">{cols}</div>', 2156), OUT / "b_overview.png", 2156, 640, wait_ms=6000)
    print("wrote", OUT / "b_overview.png")
    for key in VARIANTS:
        render(page(f'<div class="solo">{label(key)}</div>', 1500), OUT / f"{key}.png", 1500, 1000, wait_ms=6000)
        print("wrote", OUT / f"{key}.png")
