"""Label atlas (Chrome) and the blurred room for the 3D scene. Aharoni's name appears only on products he really sells under it."""
import pathlib, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
H = pathlib.Path(__file__).parent; sys.path.insert(0, str(H.parent))
import plan_dec
OUT = H / "tex"; OUT.mkdir(exist_ok=True)


def cut_hand(src):
    """tex/hand.png from a render of the hand alone: r.sh hand.png 900 900 200 125 4 ..."""
    a = np.asarray(Image.open(src).convert("RGB")).astype(float); m = np.clip((a[..., 2] - a[..., 0] - 28) / 24, 0, 1); m[752:] = 0
    im = Image.fromarray(np.dstack([a, m * 255]).astype("uint8"), "RGBA").filter(ImageFilter.GaussianBlur(.6)); im.crop(im.getchannel("A").point(lambda v: 255 * (v > 60)).getbbox()).save(OUT / "hand.png")


def labels():
    L = plan_dec.data_uri(plan_dec.LOGO); G = "#1A4231"
    def lab(x, y, w, h, inner, css="background:#fff"): return f'<div class="a" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;overflow:hidden;{css}">{inner}</div>'
    def roll(t, s): return (f'<div class="a" style="inset:16px;border:7px solid {G};border-radius:10px"></div><img class="a" src="{L}" style="left:52px;top:52px;height:150px">'
                            f'<div class="a" style="right:58px;top:62px;font-weight:900;font-size:72px;line-height:1.05;text-align:right">{t}</div><div class="a" style="right:60px;top:250px;font-weight:600;font-size:46px">{s}</div>'
                            f'<div class="a" style="left:52px;right:58px;bottom:58px;border-top:4px solid {G};padding-top:16px;font-size:35px;font-weight:600;display:flex;justify-content:space-between"><span dir="ltr">03-6346236</span><span>aroam.co.il</span></div>')
    b = lab(0, 0, 1024, 768, roll("גליל נייר<br>תעשייתי", "חד שכבתי · 100% תאית")) + lab(1024, 0, 1024, 768, roll("מגבות נייר<br>ידיים", "תאית דו שכבתי"))
    rnd = np.random.default_rng(4)
    bub = "".join(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r:.0f}" fill="url(#bb)" stroke="#fff" stroke-opacity=".75" stroke-width="3"/>' for x, y, r in zip(rnd.uniform(40, 980, 26), rnd.uniform(560, 860, 26), rnd.uniform(9, 46, 26)))
    tiles = "".join(f'<path d="M512 560L{x} 1024" stroke="#fff" stroke-opacity=".45" stroke-width="5"/>' for x in range(-1600, 2700, 215)) + "".join(f'<path d="M0 {y}H1024" stroke="#fff" stroke-opacity=".45" stroke-width="5"/>' for y in (668, 716, 784, 884))
    star = lambda x, y, r: f'<path transform="translate({x} {y}) scale({r})" d="M0-1C.08-.12.12-.08 1 0 .12.08.08.12 0 1-.08.12-.12.08-1 0-.12-.08-.08-.12 0-1Z" fill="#fff"/>'
    jug = (f'<svg class="a" style="inset:0" width="1024" height="1024"><defs><linearGradient id="j" x2="0" y2="1"><stop stop-color="#0A3F8F"/><stop offset=".55" stop-color="#1E8FDB"/><stop offset="1" stop-color="#8FE0F2"/></linearGradient><radialGradient id="bb" cx=".35" cy=".3"><stop stop-color="#fff" stop-opacity=".95"/><stop offset=".5" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity=".4"/></radialGradient></defs>'
           f'<rect width="1024" height="1024" fill="url(#j)"/><svg y="620" width="1024" height="404" viewBox="0 620 1024 404">{tiles}</svg>{bub}<path d="M0 0H1024V470Q560 640 0 520Z" fill="#fff"/><path d="M0 520Q560 640 1024 470V500Q560 680 0 556Z" fill="#FFC928"/>{star(150,740,105)}{star(300,900,55)}</svg>'
           '<div class="a" style="left:0;right:0;top:62px;text-align:center;font-weight:900;font-size:226px;line-height:.93;letter-spacing:-.035em;color:#0A3F8F">נוזל<br>רצפות</div>'
           '<div class="a" style="right:56px;bottom:52px;width:270px;height:270px;border-radius:50%;background:#FFC928;color:#0A3F8F;text-align:center;font-weight:900;font-size:150px;line-height:.82;padding-top:44px">4<div style="font-size:66px;line-height:1.05">ליטר</div></div>')
    b += lab(0, 768, 1024, 1024, jug, "background:#fff;border-radius:64px;box-shadow:inset 0 0 0 14px #fff")
    drop = lambda x, y, s: f'<path transform="translate({x} {y}) scale({s})" d="M0-60C26-20 42 4 42 26A42 42 0 0 1-42 26C-42 4-26-20 0-60Z" fill="#fff" fill-opacity=".9"/><path transform="translate({x} {y}) scale({s})" d="M-22 24A24 24 0 0 0-4 48" stroke="#F0A21A" stroke-width="9" fill="none" stroke-linecap="round"/>'
    spr = (f'<svg class="a" style="inset:0" width="512" height="704"><defs><linearGradient id="s" x2=".3" y2="1"><stop stop-color="#FFD84A"/><stop offset="1" stop-color="#F0780A"/></linearGradient></defs><rect width="512" height="704" fill="url(#s)"/>'
           f'<path d="M0 0H512V318Q250 420 0 350Z" fill="#12422E"/><path d="M0 350Q250 420 512 318V344Q250 452 0 378Z" fill="#fff"/>{drop(130,520,1.5)}{drop(235,600,.85)}{drop(238,480,.55)}</svg>'
           '<div class="a" style="left:0;right:0;top:54px;text-align:center;color:#fff;font-weight:900;font-size:134px;line-height:.95;letter-spacing:-.035em">מסיר<br>שומנים</div>'
           '<div class="a" style="right:34px;bottom:44px;text-align:center;color:#12422E;font-weight:900;font-size:104px;line-height:.9">750<div style="font-size:54px">מ״ל</div></div>')
    b += lab(1024, 768, 512, 704, spr, "border-radius:34px")
    # the hand on the box is the 3D hand itself (variant 4 of the scene), cut out by its colour
    hand = f'<image href="{plan_dec.data_uri(OUT/"hand.png")}" x="-4" y="6" width="232" height="282"/>'
    glv = (f'<svg class="a" style="inset:0" width="512" height="256"><defs><linearGradient id="h" gradientUnits="userSpaceOnUse" x1="80" y1="30" x2="260" y2="260"><stop stop-color="#8CC6F5"/><stop offset="1" stop-color="#3C8EDC"/></linearGradient><linearGradient id="g" x2="1" y2="1"><stop stop-color="#1577C9"/><stop offset="1" stop-color="#0B2E6B"/></linearGradient></defs>'
           f'<rect width="512" height="256" fill="#fff"/><path d="M212 0H512V256H262Q196 130 212 0Z" fill="url(#g)"/>{hand}</svg>'
           '<div class="a" style="right:26px;top:24px;color:#fff;font-weight:900;font-size:76px;line-height:.92;letter-spacing:-.03em;text-align:right">כפפות<br>ניטריל</div><div class="a" style="right:28px;top:176px;color:#fff;font-weight:600;font-size:26px;line-height:1.25;text-align:right">ללא אבקה<br>100 יחידות</div>'
           '<div class="a" style="left:270px;bottom:20px;width:66px;height:66px;border-radius:50%;background:#FFC928;color:#0B2E6B;font-weight:900;font-size:46px;line-height:66px;text-align:center">L</div>')
    b += lab(1024, 1792, 512, 256, glv)
    b += lab(1536, 768, 512, 112, '<div class="a" style="left:0;right:0;top:0;bottom:0;background:#2F9E6B"></div><div class="a" style="left:0;top:0;bottom:0;width:150px;background:#fff;font-weight:900;font-size:84px;line-height:112px;text-align:center">A4</div><div class="a" style="right:24px;top:0;color:#fff;font-weight:800;font-size:58px;line-height:112px">נייר צילום</div>')
    b += lab(1536, 880, 512, 353, '<div class="a" style="left:0;right:0;bottom:0;height:120px;background:#2F9E6B"></div><div class="a" style="right:40px;top:50px;font-weight:900;font-size:120px;line-height:1">A4</div>')
    tb = (f'<svg class="a" style="inset:0" width="512" height="384"><rect width="512" height="384" fill="#F4F8F3"/><path d="M0 0H512V78Q300 20 0 66Z" fill="#8FD6A3"/><path d="M0 300Q240 262 512 300V384H0Z" fill="{G}"/><path d="M0 300Q240 262 512 300V308Q240 272 0 310Z" fill="#8FD6A3"/></svg>'
          f'<img class="a" src="{L}" style="right:24px;top:20px;height:84px"><div class="a" style="right:28px;top:122px;font-weight:900;font-size:70px;line-height:.95;letter-spacing:-.03em;text-align:right">מטליות<br>לחות</div>'
          '<div class="a" style="left:28px;right:28px;bottom:22px;color:#fff;font-weight:600;font-size:30px;display:flex;justify-content:space-between"><span>לניקוי כללי</span><span dir="ltr">03-6346236</span></div>')
    b += lab(1536, 1233, 512, 384, tb, "border-radius:10px")
    b += lab(1536, 1664, 256, 320, '<div class="a" style="left:0;right:0;bottom:0;height:78px;background:#F5B7C6"></div><div class="a" style="left:0;right:0;top:36px;text-align:center;color:#A3123A;font-weight:900;font-size:80px;line-height:.95;letter-spacing:-.03em">סבון<br>ידיים</div>', "background:#fff;border-radius:26px")
    b += lab(0, 1792, 1024, 256, f'<img class="a" src="{L}" style="left:50%;top:14px;height:228px;transform:translateX(-50%)">', "")
    # transparent sheet, so the ink of the product shows around the labels
    import subprocess, tempfile
    doc = f'<!doctype html><html dir="rtl"><head><meta charset="utf-8">{plan_dec.FONTS}<style>*{{margin:0;box-sizing:border-box}}html,body{{background:transparent}}body{{width:2048px;height:2048px;position:relative;font-family:Heebo;color:{G}}}.a{{position:absolute}}</style></head><body>{b}</body></html>'
    f = OUT / "labels.html"; f.write_text(doc)
    for _ in range(3):
        with tempfile.TemporaryDirectory() as t:
            try: subprocess.run([plan_dec.CHROME, "--headless", "--disable-gpu", "--hide-scrollbars", f"--user-data-dir={t}/c", "--default-background-color=00000000", "--force-device-scale-factor=1", "--window-size=2048,2048", "--virtual-time-budget=6000", f"--screenshot={OUT/'labels.png'}", f.as_uri()], timeout=30, capture_output=True); break
            except subprocess.TimeoutExpired: pass


def room():
    W, Hh = 1560, 900; im = Image.new("RGB", (W, Hh), "#dbe6da"); d = ImageDraw.Draw(im); Y = Hh * .86; cx = W * .5
    def P(x, y, t): return (cx + (x - cx) * t, Y + (y - Y) * t)
    d.polygon([P(-900, -900, 1), P(W+900, -900, 1), P(W+900, -900, .22), P(-900, -900, .22)], fill="#a9c4b0")
    for t0, t1 in ((1, .8), (.66, .56), (.47, .41), (.35, .31)): d.polygon([P(120, -900, t0), P(W-120, -900, t0), P(W-120, -900, t1), P(120, -900, t1)], fill="#fff")
    ts = [1.3, .96, .74, .58, .46, .37, .3, .24]
    for sd in (-1, 1):
        ex = cx + sd * W * .62
        for a, b in zip(ts, ts[1:]):
            q = [P(ex, -900, a), P(ex, -900, b), P(ex, Hh+90, b), P(ex, Hh+90, a)]; d.polygon(q, fill="#fcfdf4" if sd < 0 else "#eff6ef")
            d.polygon([P(ex, Y-330, a), P(ex, Y-370, b), q[2], q[3]], fill="#8fbd8b" if sd < 0 else "#79ab84")
            d.line([q[0], q[3]], fill="#2f5a45", width=int(26*a)); d.line([P(ex, Y-560, a), P(ex, Y-560, b)], fill="#5d8571", width=int(9*a))
    p, e = P(cx - W*.62, -900, .24), P(cx + W*.62, Hh+90, .24); d.rectangle([*p, *e], fill="#fffef6")
    r = np.random.default_rng(5)
    for x0, s0 in ((W*.09, 120), (W*.93, 130), (W*.30, 46), (W*.71, 50)):
        for _ in range(90):
            x, y = x0 + r.normal(0, s0*.4), Y - s0*.9 + r.normal(0, s0*.6); s = s0 * r.uniform(.07, .19); d.ellipse([x-s, y-s*1.7, x+s, y+s*1.7], fill=["#3d6b4c", "#5b8d63", "#2f573f", "#83b07f"][r.integers(4)])
    im.filter(ImageFilter.GaussianBlur(11)).save(OUT / "room.png")


def night():
    """Dark green studio wall with one soft pool of light."""
    y, x = np.mgrid[0:900, 0:1560]; g = np.exp(-(((x-780)/430)**2 + ((y-690)/330)**2))[..., None]
    c = np.array([9, 40, 28.])*(1-g) + np.array([92, 158, 120.])*g + np.random.default_rng(2).normal(0, .8, (900, 1560, 1))
    Image.fromarray(np.clip(c, 0, 255).astype("uint8")).save(OUT / "night.png")


if len(sys.argv) > 1: cut_hand(sys.argv[1])
labels(); room(); night()
