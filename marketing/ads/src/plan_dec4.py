"""Round 4 (23.12.26): the owner liked the two toilet-roll ads of round 1 - the empty holder and the roll as a letter.
Three more in the same family. python3 plan_dec4.py [names]"""
import sys
from plan_dec import bg, scene, logo, render
from plan_dec2 import box, txt, DK, PA, YE, CO
S = {"feed": (1080, 1350), "story": (1080, 1920)}
SH = "filter:drop-shadow(0 22px 20px rgba(40,40,20,.30))"


def roll(x, y, s):
    return f'<img class="a" src="{bg("roll.png")}" style="left:{x:.0f}px;top:{y:.0f}px;width:{s}px;{SH}">'


def order(w, h):
    """Samekh is the roll, like the ad he liked; coral this time."""
    st = h > 1400; o = 285 if st else 0
    b = f'<div class="a" style="inset:0;background:{CO}"></div>' + logo(f"right:64px;top:{o+58}px;height:118px")
    ring, fs = 372, 540; ct, ch = .222 * fs, .59 * fs; y = o + 245
    b += roll(w - 52 - ring, y, ring)
    b += txt(f"right:{52+ring+20}px;top:{y+(ring-ch)/2-ct:.0f}px;color:#fff;font-weight:900;font-size:{fs}px;line-height:1;letter-spacing:-.03em;white-space:nowrap", "דר")
    f2 = 326; y2 = y + ring + 84
    b += txt(f"right:46px;top:{y2-.222*f2:.0f}px;color:{DK};font-weight:900;font-size:{f2}px;line-height:1;letter-spacing:-.03em;white-space:nowrap", "במשרד")
    b += txt(f"right:62px;left:62px;top:{y2+.59*f2+118:.0f}px;color:#fff;font-weight:800;font-size:54px;line-height:1.28", 'נייר, ניקיון, חד פעמי וציוד משרדי.<br><span style="font-weight:600">הזמנה אחת, ספק אחד.</span>')
    return b


def clock(w, h):
    """10:00 where every zero is a roll."""
    st = h > 1400; o = 285 if st else 0
    b = f'<div class="a" style="inset:0;background:{YE}"></div>' + logo(f"right:64px;top:{o+58}px;height:118px")
    b += txt(f"right:62px;top:{o+232}px;color:{DK};font-weight:900;font-size:176px;line-height:1;letter-spacing:-.035em", "הישיבה ב-")
    r = 244; fs = r / .711; y = o + 505
    b += roll(186, y, r) + roll(510, y, r) + roll(774, y, r)
    dg = f"direction:ltr;color:{DK};font-weight:900;font-size:{fs:.0f}px;line-height:{r}px;height:{r}px"
    b += txt(f"left:28px;width:150px;text-align:center;top:{y}px;{dg}", "1")
    for dy in (.24, .62): b += box(446, y + r * dy, 48, 48, f"background:{DK};border-radius:9px")
    b += txt(f"right:62px;top:{o+850}px;color:{DK};font-weight:900;font-size:150px;line-height:1.02;letter-spacing:-.035em", 'הנייר נגמר<br><span dir="rtl">ב-9:55.</span>')
    b += txt(f"right:64px;top:{o+1210}px;color:{DK};font-weight:600;font-size:50px;line-height:1.2", "ספק אחד לכל מה שנגמר במשרד.")
    return b


def late(w, h):
    """Same empty holder, sharper line."""
    st = h > 1400; o = 285 if st else 0
    s = 2090 if st else 1500; x = (w - s) / 2; y = -165 if st else -140
    b = scene("empty.jpg", s, x, y)
    b += f'<div class="a" style="inset:0;background:radial-gradient(ellipse 620px 470px at 50% {y+.735*s:.0f}px,rgba(8,26,18,0) 25%,rgba(8,26,18,.74) 100%)"></div>'
    b += logo(f"right:64px;top:{o+62}px;height:118px")
    b += txt(f"right:62px;top:{o+230}px;color:#fff;font-weight:900;font-size:178px;line-height:1;letter-spacing:-.035em", "רגע לא טוב<br>לחפש ספק.")
    b += txt(f"right:66px;top:{o+(622)}px;color:{PA};font-weight:700;font-size:50px;line-height:1.25", "שלחו רשימה היום, לפני שנגמר.")
    return b


ADS = {"p_1_order": order, "p_2_clock": clock, "p_3_late": late}
if __name__ == "__main__":
    for n, fn in ADS.items():
        if len(sys.argv) > 1 and not any(a in n for a in sys.argv[1:]): continue
        for k, (w, h) in S.items(): render(f"{n}_{k}", w, h, fn(w, h))
