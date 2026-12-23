"""Second round of ad styles (23.12.26): graphic ideas, no AI photos. python3 plan_dec2.py [names...]"""
import sys
from plan_dec import photo, native, logo, render, stand, G, M

DK, MD, GR, PA, LT = "#1A4231", "#2C5C46", "#639C7D", "#8FD6A3", "#EAF3EE"
YE, CO = "#FFD23F", "#F2603C"


def box(x, y, w, h, css="", inner=""):
    return f'<div class="a" style="left:{x:.0f}px;top:{y:.0f}px;width:{w:.0f}px;height:{h:.0f}px;{css}">{inner}</div>'


def txt(css, t):
    return f'<div class="a" style="{css}">{t}</div>'


def pic(name, h, css=""):
    return f'<img src="{photo(name)}" style="height:{h:.0f}px;{css}">'


# ---------- Google ----------
def g4(w, h):
    """Road sign."""
    sq = h > 1000
    b = '<div class="a" style="inset:0;background:linear-gradient(#BFE3F2,#EAF6F5 72%)"></div>'
    gy = h - (170 if sq else 118)
    b += f'<svg class="a" style="left:0;top:0" width="{w}" height="{h}"><path d="M0 {gy-45} Q{w*.25} {gy-130} {w*.5} {gy-50} T{w} {gy-80} V{h} H0Z" fill="#A9D8B5"/><path d="M0 {gy} Q{w*.4} {gy-55} {w} {gy-10} V{h} H0Z" fill="{GR}"/></svg>'
    sx, sy, sw = 90, 60, w - 180
    sh = h - (330 if sq else 235)
    for x in (sx + 170, w - sx - 200):
        b += box(x, sy + 40, 30, h, "background:linear-gradient(90deg,#8d979a,#dfe4e5 45%,#7e888b)")
    b += box(sx, sy, sw, sh, f"background:#14683F;border-radius:34px;box-shadow:0 18px 34px rgba(20,50,40,.3);outline:5px solid #fff;outline-offset:-17px;border:0")
    rows = [("רעננה · הרצליה", "↑"), ("תל אביב · רמת גן", "↖"), ("ראשון לציון · יבנה", "↙")]
    top = sy + 48; rh = 158 if sq else 108; fs = 88 if sq else 71
    for i, (t, a) in enumerate(rows):
        b += txt(f"right:{sx+58}px;top:{top+i*rh}px;height:{rh}px;line-height:{rh}px;color:#fff;font-weight:700;font-size:{fs}px;white-space:nowrap", t)
        b += _arrow(sx + 62, top + i * rh + rh * .12, rh * .76, {"↑": 0, "↖": -45, "↙": -135}[a])
    y = top + 3 * rh + (22 if sq else 12)
    ph = sy + sh - 36 - y
    b += box(sx + 36, y, sw - 72, ph, "background:#fff;border-radius:16px")
    lh = ph - 44
    lh = 190 if sq else 165
    b += logo(f"left:{sx+66}px;top:{y+(ph-lh)/2:.0f}px;height:{lh}px")
    b += txt(f"right:{sx+66}px;top:{y:.0f}px;height:{ph:.0f}px;display:flex;flex-direction:column;justify-content:center;line-height:1.14;color:{DK}",
             f'<div style="font-weight:900;font-size:{78 if sq else 64}px">כל הציוד לעסק</div><div style="font-weight:600;font-size:{47 if sq else 38}px">יוצא אליכם מאור יהודה</div>')
    return b


def _arrow(x, y, s, rot):
    return (f'<svg class="a" style="left:{x:.0f}px;top:{y:.0f}px" width="{s:.0f}" height="{s:.0f}" viewBox="0 0 100 100"><g transform="rotate({rot} 50 50)">'
            '<path d="M50 94V20M22 46L50 14L78 46" fill="none" stroke="#fff" stroke-width="15"/></g></svg>')


def g5(w, h):
    """Three colour columns, one per customer type."""
    sq = h > 1000
    cols = [("למשרד", YE, DK, ["a4_lit", "cup_paper_lit"], "דפים, כוסות, עטים"),
            ("למפעל", CO, "#fff", ["p5012_hi_lit", "gloves_lit"], "נייר תעשייתי, כפפות"),
            ("למוסד", PA, DK, ["rolls2_hi_lit", "jet_lit"], "נייר ידיים, ניקיון")]
    cw = w / 3; foot = 170 if sq else 132; b = ""
    size = {"a4_lit": 380, "cup_paper_lit": 215, "p5012_hi_lit": 285, "gloves_lit": 155, "rolls2_hi_lit": 197, "jet_lit": 290}
    k = 1.08 if sq else 1.0
    if sq: size.update({"p5012_hi_lit": 262, "rolls2_hi_lit": 176})
    for i, (t, c, tc, ps, s) in enumerate(cols):
        x = w - (i + 1) * cw
        b += box(x, 0, cw + 1, h - foot, f"background:{c}")
        b += txt(f"left:{x:.0f}px;width:{cw:.0f}px;top:{58 if sq else 36}px;text-align:center;color:{tc};font-weight:900;font-size:{106 if sq else 100}px;letter-spacing:-.03em;line-height:1", t)
        b += txt(f"left:{x:.0f}px;width:{cw:.0f}px;top:{190 if sq else 152}px;text-align:center;color:{tc};font-weight:600;font-size:36px", s)
        bot = h - foot - (44 if sq else 26)
        hs = [size[p] * k for p in ps]
        dx = [(-38, 100), (0, 30), (0, 104)][i]; lift = [40, 128, 96][i] * k
        b += _st(ps[0], hs[0], x + cw / 2 + dx[0], bot - lift)
        b += _st(ps[1], hs[1], x + cw / 2 + dx[1], bot)
    b += box(0, h - foot, w, foot, f"background:{DK}")
    b += logo(f"left:48px;bottom:{(foot-100)/2:.0f}px;height:100px")
    b += txt(f"right:48px;bottom:0;height:{foot}px;line-height:{foot}px;color:#fff;font-weight:800;font-size:{56 if sq else 54}px", "ספק אחד לכולם")
    return b


def _st(name, h, cx, base):
    nw, nh = native(name)
    return stand(name, h * nw / nh, cx, base)


def g6(w, h):
    """Search bar: the need, then the answer."""
    sq = h > 1000
    b = f'<div class="a" style="inset:0;background:#fff"></div>'
    b += logo("left:56px;top:46px;height:104px")
    y = 215 if sq else 178; bh = 118
    b += box(56, y, w - 112, bh, "border-radius:60px;border:4px solid #C9DDD0;box-shadow:0 12px 30px rgba(26,66,49,.13);background:#fff")
    b += (f'<svg class="a" style="right:96px;top:{y+31}px" width="56" height="56" viewBox="0 0 56 56" fill="none" stroke="{GR}" stroke-width="7" stroke-linecap="round"><circle cx="32" cy="24" r="18"/><path d="M18 38L6 50"/></svg>')
    b += txt(f"right:182px;top:{y}px;height:{bh}px;line-height:{bh}px;font-weight:500;font-size:50px;color:{DK}",
             f'ספק ציוד לעסק, הכל במקום אחד<span style="display:inline-block;width:5px;height:58px;background:{CO};margin-right:8px;vertical-align:-10px"></span>')
    b += f'<h1 class="a" style="right:52px;top:{y+bh+(56 if sq else 24)}px;font-size:{250 if sq else 190}px;letter-spacing:-.04em;line-height:1">מצאתם.</h1>'
    shelf = h - (150 if sq else 112)
    b += box(0, shelf, w, h - shelf, f"background:{PA}")
    ps = [("a4_lit", 250), ("rolls2_hi_lit", 186), ("jet_lit", 268), ("p5012_hi_lit", 220), ("cup_paper_lit", 178)]
    k = .93 if sq else .84
    W = [hh * k * native(n)[0] / native(n)[1] for n, hh in ps]; gap = (w - 112 - sum(W)) / (len(ps) - 1); x = 56
    for (n, hh), ww in zip(ps, W):
        b += stand(n, ww, x + ww / 2, shelf + 24); x += ww + gap
    b += txt(f"right:56px;bottom:0;height:{h-shelf-20}px;line-height:{h-shelf-20}px;font-weight:700;font-size:39px;color:{DK}", "נייר, ניקיון, חד פעמי וציוד משרדי. מאור יהודה.")
    return b


def shot(name, iw, cx, base, tint):
    """A product standing on the tile's floor. Light comes from the upper left, the same in every tile:
    a long soft shadow and a tight contact shadow, both taken from the product's own outline."""
    nw, nh = native(name); ih = iw * nh / nw; x, y = cx - iw / 2, base - ih; u = photo(name)
    box_ = f"left:{x:.1f}px;top:{y:.1f}px;width:{iw:.1f}px;height:{ih:.1f}px"
    sh = f'<img class="a" src="{u}" style="{box_};transform-origin:50% 100%;'
    low = "clip-path:inset(70% -20% -20% -20%)"
    m = f"-webkit-mask:url({u}) 0 0/100% 100%"
    return (sh + f'transform:translateY(-{ih*.012:.1f}px) skewX(-58deg) scaleY(.36);filter:brightness(0) blur({iw*.035:.1f}px);opacity:.17">'
            + sh + f'transform:translate({iw*.018:.1f}px,{iw*.012:.1f}px) scale(1,.94);filter:brightness(0) blur({iw*.03:.1f}px);opacity:.34;{low}">'
            + sh + f'transform:translateY({max(2.5,iw*.008):.1f}px);filter:brightness(0) blur({max(2,iw*.008):.1f}px);opacity:.45;{low}">'
            + f'<img class="a" src="{u}" style="{box_}">'
            # the coloured floor bounces a little light onto the lower part; the right side is away from the light
            + f'<div class="a" style="{box_};{m};mix-blend-mode:multiply;background:linear-gradient(to top,{tint},rgba(255,255,255,0) 42%),linear-gradient(100deg,#fff 55%,#e3e3e0)"></div>')


def wall_shot(name, iw, cx, base):
    """Wall-mounted product: no floor, its shadow falls on the wall."""
    nw, nh = native(name); ih = iw * nh / nw; u = photo(name)
    box_ = f"left:{cx-iw/2:.1f}px;top:{base-ih:.1f}px;width:{iw:.1f}px;height:{ih:.1f}px"
    return (f'<img class="a" src="{u}" style="{box_};transform:translate({iw*.10:.1f}px,{iw*.09:.1f}px);filter:brightness(0) blur({iw*.07:.1f}px);opacity:.26">'
            f'<img class="a" src="{u}" style="{box_};transform:translate({iw*.02:.1f}px,{iw*.02:.1f}px);filter:brightness(0) blur({iw*.015:.1f}px);opacity:.28">'
            f'<img class="a" src="{u}" style="{box_}">')


# wall, floor, light bounced onto the product
CREAM, SKY, SUN, CORAL, MINT, SAGE = (("#F3F1EA", "#E4E1D6", "#efeadb"), ("#CFE3F0", "#BBD5E6", "#e6eff4"), ("#FFD24A", "#F6C22F", "#ffedb8"),
                                      ("#EE6A48", "#DF5936", "#ffd9cb"), (PA, "#7FC994", "#d3efdb"), ("#E2EDE5", "#CFDFD4", "#dfeae2"))
SLOTS = [(0, 0, 3, 2), (3, 1, 1.5, 1), (4.5, 1, 1.5, 1), (0, 2, 1.5, 1), (1.5, 2, 1.5, 1), (3, 2, 3, 1)]
# title, product, colours, width share, centre - in the order of SLOTS: big, four small, wide
BOARDS = {
    "all": ("הכל לעסק.", [("נייר", "rolls2_hi_nat", CREAM, .90, .5), ("ניקיון", "jet_nat", SKY, .56, .47), ("חד פעמי", "cup_nat", CORAL, .60, .47),
                          ("משרד", "a4_nat", MINT, .60, .47), ("כפפות", "gloves_nat", SUN, .80, .48), ("תעשייה", "p5012_hi_nat", SAGE, .56, .36)]),
    "office": ("כל המשרד.", [("כוסות", "cups3_nat", CORAL, .80, .48), ("ניקיון", "jet_nat", SKY, .56, .47), ("דפים", "a4_nat", MINT, .60, .47),
                             ("סבון", "disp_soap_nat", SUN, .46, .47), ("אשפה", "bags_trash_nat", CREAM, .44, .45), ("נייר ידיים", "rolls2_hi_nat", SAGE, .66, .40)]),
    "factory": ("כל המפעל.", [("תעשייה", "p5012_hi_nat", CREAM, .84, .49), ("כפפות", "gloves_nat", SUN, .80, .48), ("ניקיון", "kh7_nat", SKY, .30, .47),
                              ("אשפה", "bags_trash_nat", CORAL, .44, .45), ("מגבונים", "wipes_nat", MINT, .74, .48), ("מגבות נייר", "rolls2_hi_nat", SAGE, .66, .40)]),
    "school": ("כל המוסד.", [("נייר ידיים", "rolls2_hi_nat", MINT, .90, .5), ("סבון", "disp_soap_nat", SUN, .46, .47), ("ניקיון", "jet_nat", SKY, .56, .47),
                             ("מגבונים", "wipes_nat", CREAM, .74, .48), ("כוסות", "cup_nat", CORAL, .60, .47), ("נייר טואלט", "jumbo_tp_nat", SAGE, .66, .40)]),
}


def board(key):
    return lambda w, h: bento(w, h, *BOARDS[key])


def bento(w, h, head, items):
    """Bento of categories, each tile a small studio set."""
    st = h > 1400; tall = h > 1000
    y0, H0 = (290, 1335) if st else (0, h)
    b = f'<div class="a" style="inset:0;background:{DK}"></div>'
    m, gp = 36, 18
    cw = (w - 2 * m + gp) / 6; ch = (H0 - 2 * m + gp) / 3
    for (x, y, cn, rn), (t, p, col, share, cxs) in zip(SLOTS, items):
        wall, floor, tint = col; tc = "#fff" if col is CORAL else DK; hang = p.startswith("disp")
        X = w - m - x * cw - cn * cw + gp; Y = y0 + m + y * ch; W = cn * cw - gp; H = rn * ch - gp
        nw, nh = native(p); fs = min(120, W / (len(t) * .62)) if rn == 2 else 62 if cn == 3 else min(52, W * .195)
        base = H * ((.82 if tall else .87) if rn == 2 else .87 if hang else .915)
        free = base - (fs * 1.1 + (20 if cn == 3 else 26)) if cn != 3 or rn == 2 else H * (.74 if tall else .60)
        iw = min(W * share, free * nw / nh)
        hz = (base - min(iw * nh / nw * .30, H * .2)) / H * 100
        bg = (f"background:radial-gradient(ellipse 75% 70% at 28% 18%,rgba(255,255,255,.34),rgba(255,255,255,0)),"
              f"linear-gradient(to bottom,{wall} {hz-9:.0f}%,{floor} {hz+5:.0f}%,{wall} 118%)")
        if hang: bg = f"background:radial-gradient(ellipse 75% 70% at 28% 18%,rgba(255,255,255,.34),rgba(255,255,255,0)),linear-gradient({wall},{floor})"
        inner = wall_shot(p, iw, W * cxs, base) if hang else shot(p, iw, W * cxs, base, tint)
        inner += txt(f"right:26px;top:16px;font-weight:900;font-size:{fs}px;color:{tc};line-height:1.1", t)
        b += box(X, Y, W, H, bg + ";border-radius:26px;overflow:hidden", inner)
    X = w - m - 6 * cw + gp; W = 3 * cw - gp; Y = y0 + m
    fs = min(92, W / 6.1) if tall else 78
    b += txt(f"right:{w-X-W+14:.0f}px;top:{Y+(0 if tall else 50):.0f}px;color:#fff;font-weight:900;font-size:{fs:.0f}px;line-height:1.04;letter-spacing:-.03em", f'{head}<br><span style="color:{PA}">ספק אחד.</span>')
    b += logo(f"right:{w-X-W+14:.0f}px;top:{Y+fs*2.08+26:.0f}px;height:128px" if tall else f"left:{X+4:.0f}px;top:{Y+90:.0f}px;height:92px")
    return b


# ---------- Meta ----------
def m4(w, h):
    """The heavy one squashes the headline."""
    st = h > 1400
    b = f'<div class="a" style="inset:0;background:{YE}"></div>'
    o = 285 if st else 0
    b += logo(f"right:64px;top:{o+56}px;height:118px")
    floor = o + (1130 if st else 1120)
    ry = floor - 178
    # squashed letters
    b += (f'<div class="a" style="left:0;width:{w}px;top:{ry-14}px;height:200px;overflow:visible;text-align:center"><div style="font-weight:900;font-size:430px;line-height:200px;letter-spacing:-.03em;transform:scale(1.03,.62);white-space:nowrap;color:{DK}">הכבד</div></div>')
    b += box(0, floor + 22, w, 2000, f"background:{DK}")
    rw = 830
    nw, nh = native("p5012_hi_lit"); rh = rw * nh / nw
    b += f'<img class="a" src="{photo("p5012_hi_lit")}" style="left:{(w-rw)/2:.0f}px;top:{ry-rh+14:.0f}px;width:{rw}px;transform:rotate(-2.5deg);transform-origin:50% 100%;filter:drop-shadow(0 14px 12px rgba(60,45,0,.35))">'
    b += txt(f"right:0;left:0;top:{floor+(48 if st else 34)}px;text-align:center;color:#fff;font-weight:900;font-size:{128 if st else 104}px;line-height:1;letter-spacing:-.03em", "עלינו.")
    b += txt(f"right:0;left:0;top:{floor+(198 if st else 148)}px;text-align:center;color:{PA};font-weight:700;font-size:{44 if st else 40}px", "אתם מזמינים, אנחנו מביאים עד העסק.")
    return b


def m5(w, h):
    """Paper level as a phone battery."""
    st = h > 1400
    o = 285 if st else 0
    b = '<div class="a" style="inset:0;background:#0F1512"></div>'
    if not st: o = 55
    b += logo(f"left:0;right:0;margin:auto;top:{o+58}px;height:112px")
    bx, by, bw, bh = 150, o + (270 if st else 235), 730, 350
    b += box(bx, by, bw, bh, "border:20px solid #fff;border-radius:78px")
    b += box(bx + bw + 16, by + 110, 34, 130, "background:#fff;border-radius:0 34px 34px 0")
    b += box(bx + 42, by + 42, 88, bh - 84, "background:#FF453A;border-radius:42px 14px 14px 42px")
    # toilet roll drawn inside
    cx, cy = bx + 430, by + bh / 2
    b += (f'<svg class="a" style="left:{cx-190}px;top:{cy-120}px" width="380" height="240" viewBox="0 0 380 240"><g fill="none" stroke="#fff" stroke-width="13" stroke-linejoin="round" stroke-linecap="round">'
          '<ellipse cx="98" cy="104" rx="62" ry="88"/><ellipse cx="98" cy="104" rx="20" ry="30"/><path d="M98 16H262c34 0 62 40 62 88v118l-26-13-26 13-26-13-26 13V192H98"/></g></svg>')
    t = by + bh + 58
    b += f'<h1 class="a" style="left:0;right:0;top:{t}px;text-align:center;color:#fff;font-size:{150}px;line-height:1.04">הנייר על <span class="l" style="color:#FF453A">5%</span></h1>'
    b += txt(f"left:0;right:0;top:{t+190}px;text-align:center;color:#C9D3CD;font-weight:500;font-size:48px;line-height:1.35", "הסבון, הכוסות והדפים כנראה גם.")
    b += box(110, t + 330, w - 220, 150, f"background:{PA};border-radius:75px;text-align:center;line-height:146px;font-weight:900;font-size:62px;color:{DK}", "להטעין את המשרד")
    return b


def m6(w, h):
    """Receipt."""
    st = h > 1400
    o = 285 if st else 0
    b = f'<div class="a" style="inset:0;background:{CO}"></div>'
    pw, px = 760, (w - 760) / 2; py = o + (0 if st else -30)
    ph = 1290 if st else 1235
    z = "".join(f"L{pw-i*38} {ph-(0 if i%2 else 26)} " for i in range(0, 21))
    b += (f'<svg class="a" style="left:{px}px;top:{py}px;filter:drop-shadow(0 26px 30px rgba(90,20,0,.38))" width="{pw}" height="{ph}"><path d="M0 0H{pw}V{ph-26} {z} L0 {ph-26}Z" fill="#FFFEFA"/></svg>')
    if st: b += box(px - 40, py - 26, pw + 80, 44, "background:#7E2510;border-radius:22px") + box(px, py - 6, pw, 26, "background:linear-gradient(rgba(60,20,0,.35),transparent)")
    X = px + 58; top = py + (78 if st else 88)
    b += logo(f"left:0;right:0;margin:auto;top:{top}px;height:128px")
    mono = "font-family:Heebo;font-variant-numeric:tabular-nums"
    dash = lambda y: box(X, y, pw - 116, 0, f"border-top:5px dashed {DK};opacity:.45")
    b += dash(top + 160)
    rows = ["נייר ידיים", "סבון ואקונומיקה", "כוסות לקפה", "דפים <span class='l'>A4</span>", "שקיות אשפה", "כפפות"]
    y = top + 186
    for i, t in enumerate(rows):
        b += box(X, y + i * 76, pw - 116, 76, f"display:flex;align-items:center;font-weight:600;font-size:50px;color:{DK};{mono}",
                 f'<span>{t}</span><span style="flex:1;border-bottom:5px dotted #B9C7BE;margin:18px 16px 0"></span><svg width="46" height="40" viewBox="0 0 46 40"><path d="M4 21L17 34L42 5" fill="none" stroke="{GR}" stroke-width="8"/></svg>')
    y += 6 * 76 + 24
    b += dash(y)
    b += box(X, y + 24, pw - 116, 200, f"display:flex;justify-content:space-between;align-items:center;font-weight:900;color:{DK}",
             f'<span style="font-size:92px;line-height:.98;letter-spacing:-.03em">סה״כ<br>ספקים</span><span style="font-size:225px;line-height:1;color:{CO}">1</span>')
    b += txt(f"left:0;right:0;top:{y+258}px;text-align:center;font-weight:700;font-size:40px;color:{MD}", "שלחו רשימה, קבלו הצעת מחיר")
    return b


def m7(w, h):
    """Flat cutaway building."""
    st = h > 1400
    o = 285 if st else 0
    b = f'<div class="a" style="inset:0;background:{PA}"></div>'
    b += f'<h1 class="a" style="right:60px;top:{o+(20 if st else 52)}px;font-size:118px;letter-spacing:-.035em">בכל חדר בעסק<br>יש משהו שלנו.</h1>'
    by = o + (355 if st else 370)
    s = 960 / 960
    b += f'<svg class="a" style="left:60px;top:{by}px" width="960" height="830" viewBox="0 0 960 830">{_house()}</svg>'
    lab = [(500, 60 + 14, "מטבחון"), (40, 74, "משרד"), (500, 452, "שירותים"), (40, 452, "מחסן")]
    for x, y, t in lab:
        b += txt(f"right:{w-60-x-400}px;top:{by+y}px;font-weight:800;font-size:44px;color:#fff;background:{DK};border-radius:12px;padding:0 20px;line-height:64px", t)
    fy = by + 830
    b += box(0, fy, w, 3000, f"background:{DK}")
    fh = h - fy if not st else 220
    b += logo(f"left:60px;top:{fy+(fh-104)/2:.0f}px;height:104px")
    b += txt(f"right:60px;top:{fy}px;height:{fh}px;display:flex;align-items:center;color:#fff;font-weight:800;font-size:46px", "ספק אחד לכל הבניין.")
    return b


def _roll(x, y, s=1, c="#fff"):
    return f'<g transform="translate({x} {y}) scale({s})"><path d="M0 14v56c0 8 16 14 36 14s36-6 36-14V14" fill="{c}"/><path d="M58 24v58c8-2 14-7 14-12V14z" fill="#D7E4DB"/><ellipse cx="36" cy="14" rx="36" ry="13" fill="#F6FAF7"/><ellipse cx="36" cy="14" rx="12" ry="4.6" fill="#B98C5E"/></g>'


def _bottle(x, y, c, s=1, cap="#1A4231"):
    return f'<g transform="translate({x} {y}) scale({s})"><rect x="16" y="0" width="20" height="18" rx="3" fill="{cap}"/><path d="M14 18h24c0 12 14 14 14 30v60c0 6-4 10-10 10H10c-6 0-10-4-10-10V48c0-16 14-18 14-30z" fill="{c}"/><rect x="8" y="58" width="36" height="34" rx="4" fill="#fff"/></g>'


def _cup(x, y, s=1):
    return f'<g transform="translate({x} {y}) scale({s})"><path d="M4 6h44l-6 58H10z" fill="#fff"/><path d="M7 24h38l-2 20H9z" fill="{GR}"/><rect x="0" y="0" width="52" height="9" rx="4.5" fill="#E7EFEA"/></g>'


def _house():
    s = f'<path d="M0 60L480 0L960 60Z" fill="{MD}"/><rect y="52" width="960" height="778" fill="{DK}"/>'
    R = {"o": (18, 70, 453, 352, "#FFF3CF"), "k": (489, 70, 453, 352, "#FBE0D6"), "s": (18, 440, 453, 390, "#E9EEF0"), "r": (489, 440, 453, 390, "#D8EFF2")}
    for x, y, w, h, c in R.values(): s += f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}"/>'
    # office: window, desk, monitor, paper, printer, pens
    s += '<rect x="58" y="104" width="120" height="112" rx="6" fill="#BFE3F2" stroke="#fff" stroke-width="10"/><path d="M118 104v112M58 160h120" stroke="#fff" stroke-width="8"/>'
    s += '<rect x="44" y="318" width="400" height="18" rx="4" fill="#B98C5E"/><path d="M66 336v86M422 336v86" stroke="#8F6A44" stroke-width="16"/>'
    s += f'<rect x="196" y="206" width="136" height="86" rx="8" fill="{DK}"/><rect x="206" y="216" width="116" height="66" fill="{PA}"/><path d="M264 292v18M234 314h60" stroke="{DK}" stroke-width="12"/>'
    for i in range(3): s += f'<rect x="{74+i*3}" y="{290-i*24}" width="96" height="24" rx="3" fill="#fff" stroke="#C5D6CB" stroke-width="3"/><rect x="{98+i*3}" y="{290-i*24}" width="34" height="24" fill="{[CO,GR,YE][i]}"/>'
    s += f'<path d="M366 262l-6 40M380 256v46M394 262l6 40" stroke="{CO}" stroke-width="7"/><path d="M356 284h48l-5 34h-38z" fill="{GR}"/>'
    # kitchenette: cabinet, machine, cups
    s += f'<rect x="507" y="324" width="417" height="98" fill="{GR}"/><rect x="497" y="308" width="437" height="20" rx="4" fill="#fff"/><path d="M646 328v94M786 328v94" stroke="{MD}" stroke-width="5"/><path d="M620 366v24M672 366v24M812 366v24" stroke="#fff" stroke-width="7" stroke-linecap="round"/>'
    s += f'<path d="M530 308V178h118v36h-52v94z" fill="{DK}"/><rect x="530" y="292" width="118" height="16" fill="{DK}"/><circle cx="552" cy="198" r="8" fill="{CO}"/>' + _cup(600, 236, .86)
    for i in range(5): s += _cup(690, 242 - i * 17, 1)
    s += _cup(768, 254, .84) + _bottle(838, 194, YE, .97)
    # restroom: dispenser, sink, mirror, soap
    s += '<g stroke="#fff" stroke-width="3" opacity=".7">' + "".join(f'<path d="M489 {490+i*50}h453"/>' for i in range(7)) + "".join(f'<path d="M{540+i*50} 440v390"/>' for i in range(8)) + "</g>"
    s += '<rect x="530" y="532" width="150" height="132" rx="75" fill="#F4FBFC" stroke="#9FC4CB" stroke-width="8"/>'
    s += f'<path d="M516 716h178c0 48-34 72-89 72s-89-24-89-72z" fill="#fff" stroke="#B9CFD3" stroke-width="5"/><path d="M590 788h30v42h-30z" fill="#DDE9EB"/><path d="M605 714v-24h28" stroke="#7E959A" stroke-width="12" fill="none"/>'
    s += f'<rect x="716" y="620" width="54" height="86" rx="10" fill="#fff" stroke="#B9CFD3" stroke-width="5"/><rect x="728" y="640" width="30" height="34" fill="{CO}"/><rect x="730" y="706" width="26" height="12" fill="{DK}"/>'
    s += f'<rect x="806" y="526" width="112" height="124" rx="14" fill="{GR}"/><rect x="820" y="540" width="84" height="12" rx="6" fill="#fff" opacity=".6"/><path d="M824 650h76v62l-19-12-19 12-19-12-19 12z" fill="#fff"/>'
    s += f'<path d="M812 758h100l-10 72h-80z" fill="{MD}"/>'
    # storage: shelves
    s += '<path d="M46 520v310M444 520v310" stroke="#8F6A44" stroke-width="14"/><path d="M40 652h410M40 790h410" stroke="#B98C5E" stroke-width="16"/>'
    s += _bottle(66, 528, CO, .97) + _bottle(126, 528, YE, .97) + _bottle(186, 528, GR, .97)
    s += '<path d="M262 548h162v96H262z" fill="#D6A56F"/><path d="M262 548h162v18H262z" fill="#C08E58"/><path d="M328 548h30v44h-30z" fill="#EBD3B4"/>'
    for i in range(3): s += _roll(68 + i * 80, 692, 1.04)
    s += "".join(f'<rect x="322" y="{746-i*36}" width="102" height="34" rx="16" fill="#26302B"/><rect x="352" y="{746-i*36}" width="38" height="34" fill="{[PA,YE][i]}"/>' for i in range(2))
    return s


ADS = {"google_4_roadsign": (g4, G), "google_5_columns": (g5, G), "google_6_search": (g6, G), "google_7_bento": (board("all"), {**G, **M}),
       "board_office": (board("office"), {**G, **M}), "board_factory": (board("factory"), {**G, **M}), "board_school": (board("school"), {**G, **M}),
       "meta_4_heavy": (m4, M), "meta_5_battery": (m5, M), "meta_6_receipt": (m6, M), "meta_7_building": (m7, M)}
if __name__ == "__main__":
    for n, (fn, sizes) in ADS.items():
        if len(sys.argv) > 1 and not any(a in n for a in sys.argv[1:]): continue
        for k, (w, h) in sizes.items(): render(f"{n}_{k}", w, h, fn(w, h))
