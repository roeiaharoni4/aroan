"""Round 6 (23.12.26): five more, same DNA as the roll ads. python3 plan_dec6.py [names]"""
import math, random, sys
import plan_dec
from plan_dec import bg, logo, render, photo, native
from plan_dec2 import box, txt, shot, DK, MD, PA, YE, CO
from plan_dec5 import S, SKY, off, roll


def eyes(w, h):
    """Two rolls are a face that keeps an eye on the stock."""
    o = off(h); b = f'<div class="a" style="inset:0;background:{CO}"></div>'
    s = 500; y = o + 250
    for x in (28, 552):
        b += roll(x, y, s)
        # pupils look down at the headline, inside the cardboard core
        b += box(x + s/2 - 100, y + s/2 - 72, 176, 176, "background:#161a17;border-radius:50%;box-shadow:0 5px 14px rgba(0,0,0,.35)")
        b += box(x + s/2 - 62, y + s/2 - 42, 48, 48, "background:#fff;border-radius:50%")
    b += logo(f"right:60px;top:{o+58}px;height:118px")
    b += txt(f"right:56px;top:{o+812}px;color:#fff;font-weight:900;font-size:232px;line-height:.93;letter-spacing:-.045em", f'שמים עין<br><span style="color:{DK}">על המלאי.</span>')
    b += txt(f"right:62px;top:{o+1262}px;color:#fff;font-weight:700;font-size:46px;line-height:1", "שלחו רשימה קבועה, ונחזור עם הצעת מחיר.")
    return b


def stages(w, h):
    """Full, thin, empty: when to order."""
    o = off(h); b = ""; hh = 330
    rows = [(PA, .5, "מוקדם.", DK), (YE, .315, "בזמן.", DK), (CO, .172, "אופס.", "#fff")]
    b += f'<div class="a" style="inset:0;background:{PA}"></div>'
    top = o + 0
    for i, (c, r, t, col) in enumerate(rows):
        y = top + i * hh; s = 272
        b += box(0, y, w, hh + (0), f"background:{c}")
        x = 62; yy = y + (hh - s) / 2
        b += (f'<div class="a" style="left:{x}px;top:{yy}px;width:{s}px;height:{s}px;filter:drop-shadow(0 12px 11px rgba(30,40,20,.34))">'
              f'<img src="{bg("roll.png")}" style="width:{s}px;display:block;clip-path:circle({r*100}% at 50% 50%)"></div>')
        b += txt(f"right:58px;top:{y}px;height:{hh}px;line-height:{hh-8}px;color:{col};font-weight:900;font-size:198px;letter-spacing:-.04em", t)
    y = top + 3 * hh
    b += box(0, y, w, 2000, f"background:{DK}")
    b += txt(f"right:60px;top:{y+66}px;color:#fff;font-weight:900;font-size:92px;line-height:1.05;letter-spacing:-.03em", "מתי מזמינים נייר?")
    b += txt(f"right:62px;top:{y+194}px;color:{PA};font-weight:700;font-size:46px;line-height:1.28", "לפני שנגמר.<br>שלחו לנו רשימה.")
    b += logo(f"left:56px;top:{y+186}px;height:124px")
    return b


def magazine(w, h):
    """The roll as a cover star."""
    o = off(h); b = f'<div class="a" style="inset:0;background:linear-gradient(#F7C9BE,#F2A695)"></div>'
    b += txt(f"left:0;right:0;top:{o+66}px;text-align:center;color:#fff;font-weight:900;font-size:366px;line-height:1;letter-spacing:-.05em", "גליל")
    b += txt(f"right:62px;top:{o+44}px;color:{DK};font-weight:700;font-size:34px", "המגזין של מי שמזמין")
    b += txt(f"left:62px;top:{o+44}px;color:{DK};font-weight:700;font-size:34px", "גיליון ינואר")
    iw = 850; nw, nh = native("p5012_hi_nat"); ih = iw * nh / nw; cx = 540; base = o + 1010
    b += box(cx - iw*.44, base - 60, iw * .94, 90, "background:rgba(90,30,20,.42);filter:blur(26px);border-radius:50%")
    b += f'<img class="a" src="{photo("p5012_hi_nat")}" style="left:{cx-iw/2}px;top:{base-ih:.0f}px;width:{iw}px">'
    b += txt(f"right:60px;top:{o+1040}px;color:{DK};font-weight:900;font-size:94px;line-height:1;letter-spacing:-.035em", "״כולם מושכים<br>אותי. נמאס.״")
    b += txt(f"right:62px;top:{o+1252}px;color:{DK};font-weight:600;font-size:40px", "ראיון חושפני עם 5012")
    b += txt(f"left:62px;top:{o+1040}px;width:270px;text-align:left;color:#fff;font-weight:800;font-size:37px;line-height:1.16;text-shadow:0 1px 8px rgba(120,40,25,.35)", "גם בגיליון:<br>כל הציוד לעסק<br>מספק אחד")
    b += logo(f"left:58px;top:{o+1206}px;height:96px")
    return b


def orbit(w, h):
    """Everything orbits one supplier."""
    o = off(h); b = '<div class="a" style="inset:0;background:radial-gradient(circle 760px at 50%% %dpx,#2F6B4F,#1A4231 52%%,#0F2A1F)"></div>' % (o + 560)
    rnd = random.Random(4); cx, cy = 540, o + 560
    b += f'<svg class="a" style="left:0;top:0" width="{w}" height="{h}">' + "".join(f'<circle cx="{rnd.randrange(w)}" cy="{rnd.randrange(h)}" r="{rnd.choice([1.5,2,3])}" fill="#fff" opacity="{rnd.choice([.35,.6,.85])}"/>' for _ in range(110))
    b += f'<g transform="rotate(-14 {cx} {cy})" fill="none" stroke="{PA}" stroke-width="3" opacity=".6"><ellipse cx="{cx}" cy="{cy}" rx="350" ry="215"/><ellipse cx="{cx}" cy="{cy}" rx="500" ry="375"/></g></svg>'
    b += f'<img class="a" src="{bg("roll.png")}" style="left:{cx-170}px;top:{cy-170}px;width:340px;filter:drop-shadow(0 0 60px rgba(255,255,230,.5))">'
    b += box(cx-62, cy-62, 124, 124, "background:#14352A;border-radius:50%") + f'<img class="a" src="{plan_dec.data_uri(plan_dec.LOGO)}" style="left:{cx-60}px;top:{cy-36}px;width:120px">'

    def at(rx, ry, d):
        t, k = math.radians(d), math.radians(-14); x, y = rx*math.cos(t), ry*math.sin(t)
        return cx + x*math.cos(k) - y*math.sin(k), cy + x*math.sin(k) + y*math.cos(k)
    for n, iw, rx, ry, d, rot in (("jet_nat", 150, 350, 215, 178, -12), ("cup_smooth", 128, 350, 215, 5, 14), ("gloves_nat", 236, 500, 375, 56, 9), ("a4_nat", 150, 500, 375, -52, 11), ("wipes_nat", 164, 500, 375, 124, -10), ("kh7_nat", 80, 500, 375, -128, -16)):
        x, y = at(rx, ry, d); nw, nh = native(n); ih = iw*nh/nw
        b += f'<img class="a" src="{photo(n)}" style="left:{x-iw/2:.0f}px;top:{y-ih/2:.0f}px;width:{iw}px;transform:rotate({rot}deg);filter:drop-shadow(0 12px 14px rgba(0,0,0,.4))">'
    b += txt(f"left:0;right:0;top:{o+1054}px;text-align:center;color:#fff;font-weight:900;font-size:128px;line-height:1;letter-spacing:-.04em", f'הכל סובב<br><span style="color:{PA}">סביב ספק אחד.</span>')
    return b


def giant(w, h):
    """One product far too big for the frame."""
    o = off(h); st = h > 1400
    b = f'<div class="a" style="inset:0;background:#2F7FD0"></div>'
    b += txt(f"right:40px;top:{o+142}px;color:#fff;font-weight:900;font-size:392px;line-height:.9;letter-spacing:-.055em", "נקי<br>נקי<br>נקי")
    iw = 600; nw, nh = native("jet_nat"); ih = iw*nh/nw
    b += f'<img class="a" src="{photo("jet_nat")}" style="left:-150px;top:{o+235}px;width:{iw}px;transform:rotate(13deg);filter:drop-shadow(18px 26px 26px rgba(5,30,70,.45))">'
    b += box(0, o + 1172, w, 2000, f"background:{DK}")
    b += txt(f"right:58px;top:{o+1214}px;color:#fff;font-weight:800;font-size:54px", "חומרי ניקוי לעסקים, ב-4 ליטר.")
    b += logo(f"right:54px;top:{o+44}px;height:104px")
    return b


ADS = {"u_1_eyes": eyes, "u_2_stages": stages, "u_3_magazine": magazine, "u_4_orbit": orbit, "u_5_giant": giant}
if __name__ == "__main__":
    for n, fn in ADS.items():
        if len(sys.argv) > 1 and not any(a in n for a in sys.argv[1:]): continue
        for k, (w, h) in S.items(): render(f"{n}_{k}", w, h, fn(w, h))
