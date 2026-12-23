"""Three ad styles per channel for the 22.12.26 marketing plan (Google + Meta).

Scene photos in marketing/plan-2026-12/bg are AI-generated and carry no products; every
product placed on them is Roei's own photo. Output: marketing/plan-2026-12/img/.
python3 plan_dec.py [names...]
"""
import base64, pathlib, shutil, subprocess, sys, tempfile
from PIL import Image
from build import CHROME, LOGO, data_uri
from meta import photo, native

ROOT = pathlib.Path(__file__).parents[3]
D = ROOT / "marketing/plan-2026-12"
OUT = D / "img"
FONTS = ('<link href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;500;600;700;800;900'
         '&family=Gveret+Levin&display=block" rel="stylesheet">')
CSS = """*{margin:0;padding:0;box-sizing:border-box}html,body{width:%dpx;height:%dpx;overflow:hidden}
body{font-family:Heebo;direction:rtl;position:relative;background:#1A4231;color:#1A4231}
.a{position:absolute}img{display:block}.l{direction:ltr;unicode-bidi:isolate}
h1{font-weight:900;letter-spacing:-.025em;line-height:1.02}"""


def bg(name):
    p = D / "bg" / name
    return f"data:image/{'png' if name.endswith('png') else 'jpeg'};base64," + base64.b64encode(p.read_bytes()).decode()


def scene(name, size, x, y):
    return f'<img class="a" src="{bg(name)}" style="left:{x:.0f}px;top:{y:.0f}px;width:{size:.0f}px;height:{size:.0f}px">'


def logo(css):
    return f'<img class="a" src="{data_uri(LOGO)}" style="{css}">'


def stand(name, w, cx, base, filt=""):
    """A product on a surface: contact shadow, soft cast shadow, then the photo."""
    nw, nh = native(name); h = w * nh / nw; x = cx - w / 2
    return (f'<div class="a" style="left:{x-w*.03:.0f}px;top:{base-h*.11:.0f}px;width:{w*1.12:.0f}px;height:{h*.17:.0f}px;'
            f'border-radius:50%;background:rgba(20,28,18,.42);filter:blur({w*.035:.0f}px)"></div>'
            f'<div class="a" style="left:{x+w*.06:.0f}px;top:{base-h*.055:.0f}px;width:{w*.88:.0f}px;height:{h*.07:.0f}px;'
            f'border-radius:50%;background:rgba(15,20,12,.6);filter:blur({w*.012:.0f}px)"></div>'
            f'<img class="a" src="{photo(name)}" style="left:{x:.0f}px;top:{base-h:.0f}px;width:{w:.0f}px;filter:{filt or "none"}">')


def render(name, w, h, body):
    OUT.mkdir(parents=True, exist_ok=True)
    t = pathlib.Path(tempfile.mkdtemp())
    (t / "p.html").write_text('<!doctype html><html lang="he"><meta charset="utf-8">' + FONTS + "<style>" + CSS % (w, h)
                              + "</style><body>" + body, encoding="utf-8")
    cmd = [CHROME, "--headless", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={t}/c",
           f"--window-size={w},{h+200}", f"--screenshot={t}/s.png", "--virtual-time-budget=8000", (t / "p.html").as_uri()]
    for attempt in range(3):  # headless Chrome sometimes hangs on a single frame
        try:
            subprocess.run(cmd, check=True, timeout=30, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); break
        except subprocess.TimeoutExpired:
            if attempt == 2: raise
            shutil.rmtree(t / "c", ignore_errors=True)
    im = Image.open(t / "s.png").convert("RGB").crop((0, 0, w, h)); im.save(OUT / f"{name}.png")
    shutil.rmtree(t, ignore_errors=True); print(name)


# ---------- Google ----------
def g1(w, h):
    sq = h > 1000
    s = 1290 if sq else 1200; x = (w - s) / 2; y = -70 if sq else -196
    p = lambda fy: y + fy * s
    base = p(.695); k = s / 1200
    band = 150 if sq else 128
    f = "brightness(.93) saturate(.95)"
    b = scene("shelf.jpg", s, x, y)
    b += stand("rolls2_hi_lit", 350 * k, w / 2 + 245 * k, base, f) + stand("p5012_hi_lit", 285 * k, w / 2 - 85 * k, base, f)
    b += stand("wipes_lit", 172 * k, w / 2 - 330 * k, base, f)
    top = p(.265) + 22 * k
    b += (f'<h1 class="a" style="left:0;right:0;top:{top:.0f}px;text-align:center;color:#fff;font-size:{80*k:.0f}px;'
          f'text-shadow:0 2px 14px rgba(10,30,20,.45)">הכל לעסק.<br>על מדף אחד.</h1>')
    b += f'<div class="a" style="left:0;right:0;bottom:0;height:{band}px;background:#1A4231"></div>'
    b += logo(f"right:44px;bottom:{(band-92)/2:.0f}px;height:92px")
    b += (f'<div class="a" style="left:44px;bottom:0;height:{band}px;display:flex;align-items:center;color:#DFF0E4;font-weight:600;font-size:33px">'
          'נייר · ניקיון · חד פעמי · ציוד משרדי</div>')
    return b


def g2(w, h):
    sq = h > 1000
    items = [(photo("p5012_hi_lit"), "גליל תעשייתי", "מפעל, מוסך, מטבח", 190),
             (photo("rolls2_hi_lit"), "מגבת בגליל", "שירותים עם מתקן", 165),
             (photo('disp_towel'), "צץ רץ", "דף אחד בכל משיכה", 215)]
    H = 560 if sq else 410; top = 470 if sq else 318
    b = f'<div class="a" style="inset:0;background:#F1F6F2"></div>'
    b += logo("left:52px;top:46px;height:96px")
    b += (f'<div class="a" style="right:52px;top:{66 if sq else 50}px;font-weight:700;font-size:32px;color:#2C5C46">מדריך קצר לעסקים</div>'
          f'<h1 class="a" style="right:52px;top:{140 if sq else 104}px;font-size:{112 if sq else 88}px">איזה נייר ניגוב<br>מתאים לכם?</h1>')
    cw = (w - 104 - 40) / 3
    for i, (src, t, u, ih) in enumerate(items):
        if sq: ih *= 1.3
        c = ["#1A4231", "#639C7D", "#8FD6A3"][i]; tc = ["#fff", "#fff", "#1A4231"][i]
        c = "#2C5C46" if i == 1 else c
        b += (f'<div class="a" style="right:{52+i*(cw+20):.0f}px;top:{top}px;width:{cw:.0f}px;height:{H}px;border-radius:22px;overflow:hidden;background:#fff">'
              f'<div style="height:{H-150}px;display:flex;align-items:center;justify-content:center"><img src="{src}" style="max-height:{ih:.0f}px;max-width:88%"></div>'
              f'<div style="height:150px;background:{c};color:{tc};text-align:center;padding-top:22px"><div style="font-weight:900;font-size:43px;line-height:1.1">{t}</div>'
              f'<div style="font-weight:600;font-size:30px;margin-top:9px">{u}</div></div></div>')
    b += (f'<div class="a" style="right:52px;left:52px;bottom:{54 if sq else 44}px;font-weight:700;font-size:{40 if sq else 37}px">'
          'לא בטוחים? כתבו לנו ונמליץ לפי השימוש.</div>')
    return b


def g3(w, h):
    sq = h > 1000
    s = 1680; cx = w * (.42 if sq else .315)
    x = cx - .5 * s; y = h - s + (262 if sq else 270)
    if x > 0: x = 0
    base = y + .725 * s
    b = scene("studio.jpg", s, x, y)
    b += stand("p5012_hi_lit", 590 if sq else 575, cx if x < 0 else .5 * s, base, "brightness(.98)")
    r = 56
    b += logo(f"right:{r}px;top:48px;height:104px")
    if sq:
        b += (f'<h1 class="a" style="right:{r}px;top:196px;font-size:128px">נייר תעשייתי<br><span class="l">5012</span></h1>'
              f'<div class="a" style="right:{r+330}px;top:352px;font-weight:700;font-size:39px;line-height:1.3"><span class="l">100%</span> תאית<br>למפעלים ולמטבחים</div>')
    else:
        b += (f'<div class="a" style="right:{r}px;top:218px"><h1 style="font-size:114px">נייר<br>תעשייתי<br><span class="l">5012</span></h1>'
              '<div style="font-weight:700;font-size:37px;line-height:1.35;margin-top:22px"><span class="l">100%</span> תאית<br>למפעלים ולמטבחים</div></div>')
    return b


# ---------- Meta ----------
def m1(w, h):
    st, sq = h > 1400, h < 1200
    s = 2090 if st else 1250 if sq else 1500; x = (w - s) / 2; y = -165 if st else -112 if sq else -140
    b = scene("empty.jpg", s, x, y)
    ty = y + .735 * s
    b += (f'<div class="a" style="inset:0;background:radial-gradient(ellipse {620 if st else 560}px {470 if st else 330 if sq else 400}px at 50% {ty:.0f}px,rgba(8,26,18,0) 25%,rgba(8,26,18,.74) 100%)"></div>')
    t = 290 if st else 44 if sq else 70
    b += logo(f"right:64px;top:{t}px;height:{96 if sq else 112}px")
    b += (f'<h1 class="a" style="right:64px;left:40px;top:{t+(190 if st else 128 if sq else 165)}px;color:#fff;font-size:{126 if st else 104 if sq else 122}px;line-height:1.06">הישיבה ב-<span class="l">10:00</span>.'
          f'<br>הנייר נגמר<br>ב-<span class="l">9:55</span>.</h1>')
    b += (f'<div class="a" style="right:64px;top:{t+(640 if st else 484 if sq else 590)}px;color:#CFEBD7;font-weight:700;font-size:41px;line-height:1.35">ספק אחד לכל מה שנגמר במשרד.</div>')
    return b


def m2(w, h):
    st = h > 1400
    o = 285 if st else 0; k = .9 if h < 1200 else 1
    ring = 338 * k; fs = 490 * k; ct, ch = .222 * fs, .59 * fs
    b = '<div class="a" style="inset:0;background:#8FD6A3"></div>'
    b += logo(f"right:64px;top:{o+(36 if k < 1 else 62)}px;height:{100 if k < 1 else 118}px")
    y1 = o + (300 if st else 168 if k < 1 else 238)
    b += f'<img class="a" src="{bg("roll.png")}" style="right:52px;top:{y1}px;width:{ring}px;filter:drop-shadow(0 26px 26px rgba(20,60,40,.33))">'
    # cap line of Heebo 900 Hebrew letters sits ~.27em below the line box top at line-height 1
    b += f'<div class="a" style="right:{52+ring+22}px;top:{y1+(ring-ch)/2-ct:.0f}px;font-weight:900;font-size:{fs}px;line-height:1;letter-spacing:-.03em;white-space:nowrap">פק</div>'
    b += f'<div class="a" style="right:44px;top:{y1+(ring-ch)/2+ch+112*k-ct:.0f}px;font-weight:900;font-size:{fs}px;line-height:1;letter-spacing:-.03em;white-space:nowrap">אחד</div>'
    b += (f'<div class="a" style="right:64px;left:64px;top:{y1+800 if st else 902 if k < 1 else 1090}px;font-weight:800;font-size:{46 if k < 1 else 50}px;line-height:1.28">לנייר, לניקיון, לחד פעמי ולציוד המשרדי.'
          '<br><span style="font-weight:600">כבר מעל 20 שנה.</span></div>')
    return b


def m3(w, h):
    st = h > 1400
    if st: s, y, top = 1330, 590, 600
    elif h < 1200: s, y, top = 1080, -128, 0
    else: s, y, top = 1190, -100, 0
    x = (w - s) / 2
    b = scene("note.jpg", s, x, y)
    nx = lambda f: x + f * s; ny = lambda f: y + f * s
    R = w - nx(.722); lh = .0725 * s
    items = ["נייר ידיים", "כוסות לקפה", "שקיות אשפה", "דפים <span class='l'>A4</span>", "סבון כלים"]
    ink = "color:#1c2b52;font-family:'Gveret Levin';mix-blend-mode:multiply"
    b += f'<div class="a" style="right:{R:.0f}px;top:{ny(.225):.0f}px;font-size:{.083*s:.0f}px;line-height:1;{ink}"><span style="border-bottom:5px solid #1c2b52">נגמר במשרד:</span></div>'
    for i, t in enumerate(items):
        b += (f'<div class="a" style="right:{R+10+(i%3)*5:.0f}px;top:{ny(.345)+i*lh:.0f}px;font-size:{.074*s:.0f}px;line-height:1;{ink};transform:rotate({[-.8,.6,-.4,.9,-.5][i]}deg)">- {t}</div>')
    b += (f'<div class="a" style="right:{R+12:.0f}px;top:{ny(.74):.0f}px;font-size:{.078*s:.0f}px;line-height:1;font-family:\'Gveret Levin\';color:#2f7d3a;transform:rotate(-3deg);'
          f'mix-blend-mode:multiply">לשלוח לאהרוני!</div>')
    if st:
        b += '<div class="a" style="left:0;right:0;top:0;height:640px;background:#1A4231"></div>'
        b += logo("left:64px;top:290px;height:112px")
        b += '<h1 class="a" style="right:64px;top:280px;color:#fff;font-size:112px">צלמו.<br>שלחו.<br><span style="color:#8FD6A3">קיבלתם הצעה.</span></h1>'
    elif h < 1200:
        b += '<div class="a" style="left:0;right:0;bottom:0;height:236px;background:#1A4231"></div>' + logo("left:60px;bottom:70px;height:96px")
        b += '<h1 class="a" style="right:60px;bottom:30px;color:#fff;font-size:84px;line-height:1.04">צלמו. שלחו.<br><span style="color:#8FD6A3">קיבלתם הצעה.</span></h1>'
    else:
        b += '<div class="a" style="left:0;right:0;bottom:0;height:300px;background:#1A4231"></div>'
        b += logo("left:60px;bottom:94px;height:112px")
        b += '<h1 class="a" style="right:60px;bottom:44px;color:#fff;font-size:102px;line-height:1.04">צלמו. שלחו.<br><span style="color:#8FD6A3">קיבלתם הצעה.</span></h1>'
    return b


G = {"43": (1200, 900), "11": (1200, 1200)}
M = {"feed": (1080, 1350), "story": (1080, 1920), "11": (1080, 1080)}
ADS = {"google_1_shelf": (g1, G), "google_2_guide": (g2, G), "google_3_product": (g3, G),
       "meta_1_moment": (m1, M), "meta_2_type": (m2, M), "meta_3_note": (m3, M)}
if __name__ == "__main__":
    for n, (fn, sizes) in ADS.items():
        if len(sys.argv) > 1 and not any(a in n for a in sys.argv[1:]): continue
        for k, (w, h) in sizes.items(): render(f"{n}_{k}", w, h, fn(w, h))
