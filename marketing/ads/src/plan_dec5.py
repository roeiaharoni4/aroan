"""Round 5 (23.12.26): more styles with the DNA of the roll ads he liked - one big object, one strong colour, few words.
python3 plan_dec5.py [names]"""
import sys
import plan_dec
from plan_dec import bg, scene, logo, render, photo, native
from plan_dec2 import box, txt, shot, DK, MD, PA, YE, CO
plan_dec.FONTS = plan_dec.FONTS.replace("&display=block", "&family=Frank+Ruhl+Libre:wght@400;500;700;900&display=block")
S = {"feed": (1080, 1350), "story": (1080, 1920)}
SKY = "#BFE0F2"


def off(h): return 285 if h > 1400 else 0


def roll(x, y, s):
    return f'<img class="a" src="{bg("roll.png")}" style="left:{x:.0f}px;top:{y:.0f}px;width:{s}px;filter:drop-shadow(0 16px 14px rgba(20,40,30,.32))">'


def pop(w, h):
    """Pop-art grid of rolls with one missing."""
    o = off(h); n = 3; c = 360
    b = f'<div class="a" style="inset:0;background:{DK}"></div>'
    col = [YE, CO, PA, SKY, YE, CO, PA, SKY, YE]
    for i in range(9):
        x, y = w - c * (i % 3 + 1), o + c * (i // 3)
        b += box(x, y, c, c, f"background:{col[i]}")
        if i != 4: b += roll(x + 42, y + 42, 276)
        else: b += box(x + 46, y + 46, 260, 260, f"border:7px dashed {DK};border-radius:50%")
    b += txt(f"right:60px;top:{o+1104}px;color:#fff;font-weight:900;font-size:148px;line-height:1;letter-spacing:-.035em", "חסר משהו?")
    b += txt(f"right:64px;top:{o+1256}px;color:{PA};font-weight:700;font-size:44px;line-height:1.2", "שלחו רשימה, נשלים הכל.")
    b += logo(f"left:52px;top:{o+1158}px;height:122px")
    return b


def tower(w, h):
    """Everything balances on one roll."""
    o = off(h); fl = o + 1210
    b = f'<div class="a" style="inset:0;background:linear-gradient({SKY} {fl-150}px,#A6CFE6 {fl-150}px)"></div>'
    y = fl; cx = 330
    for n, iw, dx, ov in (("p5012_hi_nat", 440, 0, 40), ("rolls2_hi_nat", 400, 10, 34), ("a4_nat", 0, 0, 0), ("gloves_nat", 300, -16, 6), ("wipes_nat", 190, 14, 8), ("cup_nat", 104, -4, 0)):
        if not iw: continue
        nw, nh = native(n); ih = iw * nh / nw
        if n == "p5012_hi_nat": b += shot(n, iw, cx + dx, y, "rgba(190,220,235,.5)")
        else: b += (f'<img class="a" src="{photo(n)}" style="left:{cx+dx-iw/2:.0f}px;top:{y-ih+7:.0f}px;width:{iw}px;filter:brightness(0) blur(9px);opacity:.4;clip-path:inset(72% -20% -10% -20%)">'
                    f'<img class="a" src="{photo(n)}" style="left:{cx+dx-iw/2:.0f}px;top:{y-ih:.0f}px;width:{iw}px">')
        y -= ih - ov
    b += logo(f"right:60px;top:{o+58}px;height:118px")
    b += txt(f"right:56px;top:{o+250}px;color:{DK};font-weight:900;font-size:168px;line-height:.98;letter-spacing:-.04em", "הכל<br>עומד<br>על<br>ספק<br>אחד.")
    b += txt(f"right:0;left:0;top:{fl+44}px;text-align:center;color:{DK};font-weight:700;font-size:47px", "נייר, ניקיון, חד פעמי וציוד משרדי")
    return b


def movie(w, h):
    """Horror-film poster for the most familiar office tragedy."""
    st = h > 1400; o = off(h)
    s = 2090 if st else 1500; x = (w - s) / 2; y = -585 if st else -420
    b = scene("empty.jpg", s, x, y)
    b += f'<div class="a" style="inset:0;background:radial-gradient(ellipse 480px 380px at 50% {y+.735*s:.0f}px,rgba(10,6,4,0) 20%,rgba(8,8,6,.9) 100%)"></div>'
    b += box(0, y + s - 270, w, 210, "background:linear-gradient(transparent,#0B0C0A)") + box(0, y + s - 61, w, 2000, "background:#0B0C0A")
    f = "font-family:Frank Ruhl Libre;text-align:center;left:0;right:0;"
    b += txt(f"{f}top:{o+64}px;color:#E9E2D0;font-weight:500;font-size:48px", "קומה שלישית. 9:55. גליל אחרון.")
    b += txt(f"{f}top:{o+870}px;color:#E5402B;font-weight:900;font-size:330px;line-height:.8;text-shadow:0 8px 30px rgba(0,0,0,.6)", "נגמר")
    b += txt(f"{f}top:{o+1150}px;color:#E9E2D0;font-weight:400;font-size:33px", "בימוי: מי ששכח להזמין &nbsp;·&nbsp; בתפקיד הראשי: אתם")
    b += logo(f"left:60px;top:{o+1222}px;height:92px")
    b += txt(f"right:60px;top:{o+1236}px;color:#fff;font-weight:800;font-size:47px", "כדי שלא יהיה סרט המשך.")
    return b


def cup(w, h):
    """The headline is printed on one huge cup."""
    o = off(h)
    b = f'<div class="a" style="inset:0;background:{CO}"></div>'
    nw, nh = native("cup_smooth"); iw = 840; ih = iw * nh / nw; x = (w - iw) / 2; y = o + 215
    b += f'<img class="a" src="{photo("cup_smooth")}" style="left:{x+26:.0f}px;top:{y+20:.0f}px;width:{iw}px;filter:brightness(0) blur(34px);opacity:.3"><img class="a" src="{photo("cup_smooth")}" style="left:{x:.0f}px;top:{y:.0f}px;width:{iw}px">'
    b += txt(f"left:0;right:0;top:{y+ih*.27:.0f}px;text-align:center;color:{DK};font-weight:900;font-size:128px;line-height:1;letter-spacing:-.035em;mix-blend-mode:multiply", "אין כוס.<br>אין קפה.<br>אין ישיבה.")
    b += box(0, o + 1170, w, 2000, f"background:{DK}")
    b += txt(f"right:60px;top:{o+1218}px;color:#fff;font-weight:800;font-size:52px", "שלחו רשימה לפני שנגמר.")
    b += logo(f"left:56px;top:{o+1201}px;height:112px")
    return b


def rebus(w, h):
    """Sum of products."""
    o = off(h)
    b = f'<div class="a" style="inset:0;background:#F4F1E6"></div>' + box(0, o + 890, w, 2000, f"background:{PA}")
    b += logo(f"right:60px;top:{o+56}px;height:112px")
    b += txt(f"right:58px;top:{o+206}px;color:{DK};font-weight:900;font-size:132px;line-height:1;letter-spacing:-.035em", "חשבון פשוט:")
    base = o + 835
    for n, iw, cx in (("rolls2_hi_nat", 372, 856), ("jet_nat", 238, 460), ("cup_smooth", 182, 144)): 
        if n != "cup_smooth": b += shot(n, iw, cx, base, "rgba(230,226,210,.5)"); continue
        ih = iw * native(n)[1] / native(n)[0]
        b += box(cx - iw * .36, base - 20, iw * .9, 34, "background:rgba(60,55,35,.42);filter:blur(12px);border-radius:50%")
        b += f'<img class="a" src="{photo(n)}" style="left:{cx-iw/2:.0f}px;top:{base-ih:.0f}px;width:{iw}px">'
    for cx in (623, 288): b += txt(f"left:{cx-60}px;width:120px;text-align:center;top:{base-205}px;color:{CO};font-weight:900;font-size:150px;line-height:1", "+")
    b += txt(f"right:58px;top:{o+940}px;color:{DK};font-weight:900;font-size:212px;line-height:.95;letter-spacing:-.04em", "= הודעה<br>אחת.")
    return b


ADS = {"s_1_pop": pop, "s_2_tower": tower, "s_3_movie": movie, "s_4_cup": cup, "s_5_rebus": rebus}
if __name__ == "__main__":
    for n, fn in ADS.items():
        if len(sys.argv) > 1 and not any(a in n for a in sys.argv[1:]): continue
        for k, (w, h) in S.items(): render(f"{n}_{k}", w, h, fn(w, h))
