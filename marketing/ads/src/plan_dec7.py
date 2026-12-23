"""Round 7 (23.12.26): the owner sent a competitor's ad as a reference - products on round podiums in a bright blurred lobby.
Same genre, our colours, layout and copy. The room and podiums are drawn here, the products are photos.
python3 plan_dec7.py [names]"""
import base64, io, sys
from functools import lru_cache
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from plan_dec import logo, render, photo, native, scene
from plan_dec2 import box, txt, DK, MD, PA, YE

S = {"11": (1080, 1080), "feed": (1080, 1350), "story": (1080, 1920)}


def frame(h): return (285, 1350) if h > 1400 else (0, h)


@lru_cache(None)
def lobby(w, h, hor):
    """A glazed lobby in one-point perspective, out of focus, with a polished floor mirroring it."""
    k = 2; W, H, Y = w // k, h // k, hor // k; cx = W * .5
    im = Image.new("RGB", (W, H), "#eef3ea"); d = ImageDraw.Draw(im)
    def P(x, y, t): return (cx + (x - cx) * t, Y + (y - Y) * t)
    d.polygon([P(-W*.2, -H*.25, 1), P(W*1.2, -H*.25, 1), P(W*1.2, -H*.25, .2), P(-W*.2, -H*.25, .2)], fill="#dfe6da")
    for t0, t1 in ((1, .84), (.7, .6), (.5, .44), (.37, .33)):
        d.polygon([P(W*.18, -H*.25, t0), P(W*.82, -H*.25, t0), P(W*.82, -H*.25, t1), P(W*.18, -H*.25, t1)], fill="#ffffff")
    ts = [1.25, .92, .7, .54, .42, .33, .26, .2]
    for side in (-1, 1):
        ex = cx + side * W * .7
        for a, b in zip(ts, ts[1:]):
            q = [P(ex, -H*.25, a), P(ex, -H*.25, b), P(ex, Y + H*.16, b), P(ex, Y + H*.16, a)]
            d.polygon(q, fill="#fbfdf3" if side < 0 else "#eef6ee")
            lo = [P(ex, Y - H*.10, a), P(ex, Y - H*.13, b), P(ex, Y + H*.16, b), P(ex, Y + H*.16, a)]
            d.polygon(lo, fill="#b5d3ab" if side < 0 else "#a2c6a5")
            d.line([q[0], q[3]], fill="#5f7d6c", width=max(3, int(17 * a)))
            m = [P(ex, H*.12, a), P(ex, H*.12, b)]; d.line(m, fill="#8aa394", width=max(2, int(6 * a)))
    b = P(0, -H*.25, .2); e = P(W, Y + H*.16, .2); d.rectangle([b[0], b[1], e[0], e[1]], fill="#fffef4")
    rng = np.random.default_rng(3)
    for x0, y0, r in ((W*.05, Y - 6, 66), (W*.95, Y - 10, 74), (W*.24, Y - 6, 28), (W*.77, Y - 8, 30)):
        for _ in range(60):
            x, y = x0 + rng.normal(0, r*.42), y0 - r*.55 + rng.normal(0, r*.5); s = r * rng.uniform(.08, .2)
            d.ellipse([x-s, y-s*1.6, x+s, y+s*1.6], fill=["#3d6b4c", "#5b8d63", "#2f573f", "#83b07f"][rng.integers(4)])
    im = im.filter(ImageFilter.GaussianBlur(4.5)); a = np.asarray(im).astype(float); fy = Y + int(H * .035)
    n = H - fy; rows = np.clip(fy - (np.arange(n) * .95).astype(int), 0, H - 1)
    ref = np.asarray(Image.fromarray(a[rows].astype("uint8")).filter(ImageFilter.GaussianBlur(7))).astype(float)
    g = np.linspace(.62, .2, n)[:, None, None]; a[fy:] = ref * g + np.array([222, 230, 220.]) * (1 - g)
    yy, xx = np.mgrid[0:H, 0:W]
    sun = np.exp(-(((xx - W*.12) / (W*.5))**2 + ((yy - Y*.55) / (H*.33))**2)) * .55
    a = a * (1 - sun[..., None]) + np.array([255, 250, 226.]) * sun[..., None]
    im = Image.fromarray(np.clip(a, 0, 255).astype("uint8")).filter(ImageFilter.GaussianBlur(2)).resize((w, h), 3)
    f = io.BytesIO(); im.save(f, "JPEG", quality=92); return "data:image/jpeg;base64," + base64.b64encode(f.getvalue()).decode()


SKIN = {"white": ("#ffffff", "#e9eee8", "#fbfcfa", "#dfe6df", "#b3c1b7", "#ffffff"),
        "sage": ("#e3efe3", "#c6dccb", "#d6e6d8", "#b9d2bf", "#8fb09a", "#f3faf3"),
        "dark": ("#2f6a4e", "#235440", "#2b6249", "#1d4837", "#0f2c21", "#8FD6A3")}


def podium(cx, top, rx, ht, skin):
    ry = rx * .2; t0, t1, s0, s1, s2, rim = SKIN[skin]; i = f"{cx:.0f}{top:.0f}{rx:.0f}".replace("-", "m"); x, y = cx - rx, top - ry
    body = f"M{cx-rx} {top}A{rx} {ry} 0 0 0 {cx+rx} {top}V{top+ht}A{rx} {ry} 0 0 1 {cx-rx} {top+ht}Z"
    return (f'<svg class="a" style="left:0;top:0;overflow:visible" width="10" height="10"><defs><linearGradient id="s{i}"><stop offset="0" stop-color="{s1}"/><stop offset=".22" stop-color="{s0}"/><stop offset=".55" stop-color="{s1}"/><stop offset="1" stop-color="{s2}"/></linearGradient>'
            f'<linearGradient id="t{i}" x2="1" y2=".4"><stop offset="0" stop-color="{t0}"/><stop offset="1" stop-color="{t1}"/></linearGradient><filter id="f{i}" x="-30%" y="-60%" width="180%" height="260%"><feGaussianBlur stdDeviation="17"/></filter></defs>'
            f'<ellipse cx="{cx+rx*.16}" cy="{top+ht+ry*.45}" rx="{rx*1.06}" ry="{ry*1.02}" fill="#0c2a1c" opacity=".38" filter="url(#f{i})"/>'
            f'<path d="{body}" fill="url(#s{i})"/><ellipse cx="{cx}" cy="{top}" rx="{rx}" ry="{ry}" fill="url(#t{i})" stroke="{rim}" stroke-width="2.4"/></svg>')


def put(name, iw, cx, base):
    """Contact shadow falls to the right on the podium top; lower edge picks up a little bounce."""
    nw, nh = native(name); ih = iw * nh / nw; u = photo(name); x, y = cx - iw / 2, base - ih; css = f"left:{x:.1f}px;top:{y:.1f}px;width:{iw:.1f}px;height:{ih:.1f}px"
    return (box(x + iw*.10, base - iw*.085, iw*1.05, iw*.13, f"background:rgba(14,38,26,.42);filter:blur({iw*.045:.1f}px);border-radius:50%")
            + box(x + iw*.06, base - iw*.045, iw*.9, iw*.065, f"background:rgba(10,28,20,.5);filter:blur({max(3,iw*.015):.1f}px);border-radius:50%")
            + f'<img class="a" src="{u}" style="{css}"><div class="a" style="{css};-webkit-mask:url({u}) 0 0/100% 100%;mix-blend-mode:multiply;background:linear-gradient(98deg,#fff 58%,#d5dcd6)"></div>')


def stagehand(items, B, k, skin):
    """items: (podium cx, rise, rx, [(name, width, dx)]); drawn back to front."""
    b = ""
    for cx, rise, rx, ps in items:
        top = B - rise * k; rx *= k; cx = 540 + (cx - 540) * (k if k < 1 else 1); b += podium(cx, top, rx, rise * k, skin)
        for n, iw, dx in ps: b += put(n, iw * k, cx + dx * k, top + rx * .085)
    return b


OFFICE = [(222, 300, 205, [("rolls2_hi_nat", 345, 0)]), (858, 300, 205, [("a4_nat", 172, -78), ("jet_nat", 164, 92)]), (540, 185, 178, [("cups3_nat", 272, 0)]),
          (330, 78, 150, [("wipes_nat", 186, -6)]), (768, 78, 172, [("gloves_nat", 236, -36), ("kh7_nat", 78, 118)])]
PLANT = [(225, 300, 205, [("rolls2_hi_nat", 345, 0)]), (855, 300, 200, [("jet_nat", 162, -84), ("kh7_nat", 92, 40), ("bags_trash_nat", 108, 134)]), (540, 170, 216, [("p5012_hi_nat", 352, 0)]),
         (262, 70, 150, [("wipes_nat", 184, 0)]), (842, 70, 168, [("gloves_nat", 254, 0)])]
SCHOOL = [(222, 300, 205, [("rolls2_hi_nat", 345, 0)]), (858, 300, 205, [("disp_soap_nat", 128, -88), ("jet_nat", 166, 76)]), (540, 185, 200, [("jumbo_tp_nat", 330, 0)]),
          (318, 78, 150, [("wipes_nat", 186, 0)]), (764, 78, 162, [("cups3_nat", 214, 0)])]


def bar(w, h, o, H, fg="#fff", bgc=DK):
    y = o + H - 92
    return box(0, y, w, h - y, f"background:{bgc}") + txt(f"left:0;right:0;top:{y}px;height:92px;line-height:92px;text-align:center;color:{fg};font-weight:700;font-size:39px",
        '<span dir="ltr">03-6346236</span> &nbsp;|&nbsp; aroam.co.il &nbsp;|&nbsp; מיבנה ועד רעננה')


def glass(w, h):
    """Bright lobby, a deep-green sweep holds the headline."""
    o, H = frame(h); sq = H < 1200; k = .80 if sq else 1; B = o + H - (150 if sq else 178)
    cut = o + (452 if sq else 588)
    b = f'<img class="a" src="{lobby(w,h,int(B-(330 if sq else 420)))}" style="left:0;top:0">'
    b += (f'<svg class="a" style="left:0;top:0" width="{w}" height="{h}"><defs><linearGradient id="g" x2=".8" y2="1"><stop offset="0" stop-color="#12352A"/><stop offset="1" stop-color="#2C6B4E"/></linearGradient></defs>'
          f'<path d="M0 0H{w}V{cut-14}Q{w*.52} {cut+92} 0 {cut-46}Z" fill="{PA}" opacity=".75"/><path d="M0 0H{w}V{cut-42}Q{w*.52} {cut+62} 0 {cut-76}Z" fill="url(#g)"/></svg>')
    b += logo(f"left:{(w-(178 if sq else 200))/2}px;top:{o+(28 if sq else 52)}px;width:{178 if sq else 200}px")
    t = o + (146 if sq else 196); f = 106 if sq else 134
    b += txt(f"left:0;right:0;top:{t}px;text-align:center;color:#fff;font-weight:900;font-size:{f}px;line-height:1.02;letter-spacing:-.035em", f'כל המשרד.<br><span style="color:{PA}">משלוח אחד.</span>')
    b += txt(f"left:0;right:0;top:{t+f*2.04+(12 if sq else 22):.0f}px;text-align:center;color:#fff;font-weight:600;font-size:{37 if sq else 43}px", "נייר &nbsp;•&nbsp; ניקיון &nbsp;•&nbsp; חד פעמי &nbsp;•&nbsp; ציוד משרדי")
    return b + stagehand(OFFICE, B, k, "white") + bar(w, h, o, H)


def sage(w, h):
    """Calm sage studio with real window light."""
    o, H = frame(h); sq = H < 1200; k = .80 if sq else 1; B = o + H - (150 if sq else 178)
    fl = B - 235 * k; sz = max(w + 60, fl / .735)
    b = box(0, 0, w, h, "background:#c3d9c8") + f'<div class="a" style="left:0;top:0;width:{w}px;height:{fl:.0f}px;overflow:hidden">' + scene("studio.jpg", sz, w - sz + 50, fl - .735 * sz) + "</div>"
    b += box(0, fl, w, h - fl, "background:linear-gradient(#b7d1bd,#d3e4d5 40%)") + box(0, fl - 14, w, 28, "background:linear-gradient(transparent,rgba(120,160,135,.35),transparent);filter:blur(6px)")
    b += logo(f"right:56px;top:{o+(40 if sq else 58)}px;width:{170 if sq else 196}px")
    f = 112 if sq else 146; t = o + (156 if sq else 212)
    b += txt(f"right:52px;top:{t}px;color:{DK};font-weight:900;font-size:{f}px;line-height:1;letter-spacing:-.04em", "כל מה<br>שהמוסד צריך.")
    b += txt(f"right:56px;top:{t+f*2+(14 if sq else 26):.0f}px;color:{DK};font-weight:600;font-size:{39 if sq else 46}px", "נייר, סבון, ניקיון וחד פעמי, מספק אחד")
    return b + stagehand(SCHOOL, B, k, "white") + bar(w, h, o, H)


def dark(w, h):
    """Night version for factories: spotlight, dark podiums with a pastel rim."""
    o, H = frame(h); sq = H < 1200; k = .80 if sq else 1; B = o + H - (150 if sq else 178)
    b = f'<div class="a" style="inset:0;background:radial-gradient(ellipse 760px 560px at 50% {B-430*k:.0f}px,#4C9470,#1F5540 45%,#0E2B20 100%)"></div>'
    b += f'<div class="a" style="left:{540-285*k:.0f}px;top:{B-572*k:.0f}px;width:{570*k:.0f}px;height:{570*k:.0f}px;border-radius:50%;border:{12*k:.0f}px solid #C9F2D4;box-shadow:0 0 60px rgba(143,214,163,.75),inset 0 0 60px rgba(143,214,163,.45);-webkit-mask:linear-gradient(#000 45%,transparent 70%)"></div>'
    b += box(0, B - 235 * k, w, h, "background:linear-gradient(rgba(16,50,37,.0),#123528 30%)")
    b += logo(f"left:{(w-(178 if sq else 200))/2}px;top:{o+(28 if sq else 52)}px;width:{178 if sq else 200}px")
    f = 112 if sq else 142; t = o + (142 if sq else 196)
    b += txt(f"left:0;right:0;top:{t}px;text-align:center;color:#fff;font-weight:900;font-size:{f}px;line-height:1;letter-spacing:-.04em", f'המפעל עובד.<br><span style="color:{PA}">הציוד מגיע.</span>')
    b += txt(f"left:0;right:0;top:{t+f*2+(12 if sq else 24):.0f}px;text-align:center;color:#fff;font-weight:600;font-size:{37 if sq else 43}px", "נייר תעשייתי &nbsp;•&nbsp; כפפות &nbsp;•&nbsp; ניקיון &nbsp;•&nbsp; אשפה")
    return b + stagehand(PLANT, B, k, "dark") + bar(w, h, o, H, DK, PA)


ADS = {"v_1_glass": glass, "v_2_sage": sage, "v_3_dark": dark}
if __name__ == "__main__":
    for n, fn in ADS.items():
        if len(sys.argv) > 1 and not any(a in n for a in sys.argv[1:]): continue
        for k, (w, h) in S.items(): render(f"{n}_{k}", w, h, fn(w, h))
