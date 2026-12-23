"""Round 3 (23.12.26): styles picked from research, not from taste. Formats with the best hit rate in Motion's
550k-ad benchmark (letter, unconventional text placement, sign, unboxing) written for a sceptical Israeli buyer.
python3 plan_dec3.py [names...]"""
import sys
import plan_dec
from plan_dec import photo, native, logo, render
from plan_dec2 import box, txt, shot, DK, MD, GR, PA, YE, CO

plan_dec.FONTS = plan_dec.FONTS.replace("&display=block", "&family=Frank+Ruhl+Libre:wght@400;500;700;900&family=David+Libre:wght@400;500;700&display=block")
S = {"11": (1080, 1080), "feed": (1080, 1350), "story": (1080, 1920)}


def frame(h):
    """Top of the safe area and its height: a story keeps 285px clear above and below."""
    return (285, 1350) if h > 1400 else (0, h)


def letter(w, h):
    o, H = frame(h); sq = H < 1200
    b = f'<div class="a" style="inset:0;background:radial-gradient(ellipse at 30% 20%,#2C5C46,{DK} 70%)"></div>'
    px, py, pw, ph = 62, o + 44, w - 124, H - 88
    fs = 47 if sq else 55
    P = ["אף אחד לא אומר תודה כשיש נייר.", "אבל ביום שהוא נגמר,<br>פתאום כל המשרד יודע מי אחראי.",
         "אז תודה, מאיתנו.", "ואם בא לכם שזה פשוט לא ייגמר, שלחו לנו את הרשימה הקבועה שלכם. נחזור עם הצעת מחיר מסודרת, ומשם&nbsp;זה&nbsp;עלינו."]
    body = "".join(f'<p style="margin-bottom:{fs*(.52 if sq else .66):.0f}px{";font-weight:700" if i==2 else ""}">{t}</p>' for i, t in enumerate(P))
    b += box(px, py, pw, ph, "background:#FCFBF6;box-shadow:0 26px 50px rgba(0,0,0,.42);transform:rotate(-.9deg)",
             f'<div style="padding:{44 if sq else 62}px {60 if sq else 70}px;font-family:Frank Ruhl Libre;font-size:{fs}px;line-height:1.3;color:#1d2621">'
             f'<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid {GR};padding-bottom:{16 if sq else 24}px;margin-bottom:{26 if sq else 42}px">'
             f'<span style="font-weight:900;font-size:{fs*1.06:.0f}px;line-height:1.14;white-space:nowrap">לכבוד<br>מי שמזמין את הנייר במשרד</span><img src="{plan_dec.data_uri(plan_dec.LOGO)}" style="height:{92 if sq else 108}px"></div>'
             f'{body}<div style="font-size:{fs*.9:.0f}px;color:{MD};font-weight:500">בהערכה,<br><b>אהרוני שיווק והפצה</b>, אור יהודה</div></div>')
    return b


def paper(w, h):
    """The message is printed on the towel coming out of the dispenser."""
    o, H = frame(h); sq = H < 1200
    t = 135
    b = (f'<div class="a" style="inset:0;background:linear-gradient(100deg,rgba(255,255,255,.28),rgba(20,60,45,.16)),'
         f'linear-gradient(#cfe5d8 0 4px,transparent 4px) 0 {o%t}px/{t}px {t}px,linear-gradient(90deg,#cfe5d8 0 4px,transparent 4px) 0 0/{t}px {t}px,#9CCBB0"></div>')
    dw = 470 if sq else 540; nw, nh = native("disp_towel"); dh = dw * nh / nw
    top = o + (-190 if sq else -70); cx = w / 2
    pw = dw * .70; px = cx - dw / 2 + dw * .112; py = top + dh * .79
    ph = (o + H - py) - (120 if sq else 150)
    b += box(px + 24, py + 10, pw, ph, "background:rgba(15,45,32,.35);filter:blur(22px)")
    fs = pw * .158
    b += box(px, py, pw, ph, "background:linear-gradient(90deg,rgba(60,80,70,.13),transparent 9%,transparent 90%,rgba(60,80,70,.16)),"
             "radial-gradient(circle at 50% 50%,rgba(90,110,100,.12) 0 1.7px,transparent 2.3px) 0 0/15px 15px,linear-gradient(#aab5ae,#e4e9e5 70px,#fff 130px,#fbfcfa);"
             "clip-path:polygon(0 0,100% 0,100% 99%,92% 100%,80% 99.2%,66% 100%,50% 99.3%,34% 100%,18% 99.1%,7% 100%,0 99.2%);text-align:center",
             f'<div style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;padding-top:60px;color:{DK};font-weight:900;font-size:{fs:.0f}px;line-height:1.12;letter-spacing:-.02em">'
             f'<div>יש נייר?</div><div style="font-weight:600;font-size:{fs*.72:.0f}px;margin-top:10px">סימן שמישהו<br>הזמין בזמן.</div><div style="margin:{fs*.5:.0f}px auto;width:62%;border-top:4px dashed #b9c9bf"></div>'
             f'<div style="font-weight:600;font-size:{fs*.72:.0f}px">אצלכם זה<br>תלוי במזל?</div></div>')
    b += f'<img class="a" src="{photo("disp_towel")}" style="left:{cx-dw/2+22:.0f}px;top:{top+18:.0f}px;width:{dw}px;filter:brightness(0) blur(24px);opacity:.3">'
    b += f'<img class="a" src="{photo("disp_towel")}" style="left:{cx-dw/2:.0f}px;top:{top:.0f}px;width:{dw}px;clip-path:polygon(0 0,100% 0,100% 87%,83% 87%,82% 84.3%,11% 80.6%,0 80%)">'
    b += logo(f"right:44px;top:{o+44}px;height:{104 if sq else 116}px")
    b += box(0, o + H - (92 if sq else 112), w, (92 if sq else 112) if h < 1400 else 400, f"background:{DK}")
    b += txt(f"left:0;right:0;top:{o+H-(92 if sq else 112)}px;height:{92 if sq else 112}px;line-height:{92 if sq else 112}px;text-align:center;color:#fff;font-weight:700;font-size:{42 if sq else 46}px", "שלחו רשימה. נחזור עם הצעת מחיר.")
    return b


def sign(w, h):
    """The office notice everyone has seen: A4 in a plastic sleeve, taped to the door."""
    o, H = frame(h); sq = H < 1200; foot = 168 if sq else 210
    b = '<div class="a" style="inset:0;background:linear-gradient(95deg,#c9b79c,#d9c8ae 38%,#cbb899 70%,#bda787)"></div>'
    b += '<div class="a" style="inset:0;opacity:.35;background:repeating-linear-gradient(91deg,rgba(110,80,45,.20) 0 2px,transparent 2px 13px,rgba(110,80,45,.12) 13px 15px,transparent 15px 37px)"></div>'
    aw = 700 if sq else 800; ah = H - foot - (76 if sq else 110); x = (w - aw) / 2; y = o + (38 if sq else 56)
    fs = 61 if sq else 78
    b += box(x + 10, y + 16, aw, ah, "background:rgba(60,40,15,.42);filter:blur(20px);transform:rotate(1.1deg)")
    inner = (f'<div style="position:absolute;inset:24px 26px 26px;background:#fff;text-align:center;font-family:David Libre;color:#111;padding:0 30px;font-size:{fs}px;line-height:1.24;display:flex;flex-direction:column;justify-content:center">'
             f'<div style="font-weight:700;font-size:{fs*1.35:.0f}px;text-decoration:underline;text-decoration-thickness:5px;text-underline-offset:9px;margin-bottom:{fs*.5:.0f}px">לתשומת לבכם!</div>'
             f'<div>מי שסיים את הנייר<br>ולא אמר לאף אחד,</div><div style="font-weight:700;font-size:{fs*1.3:.0f}px;margin:{fs*.34:.0f}px 0">אנחנו יודעים<br>מי אתה.</div>'
             f'<div style="font-size:{fs*.78:.0f}px">בברכה,<br>הנהלת הקומה</div></div>'
             '<div style="position:absolute;inset:0;background:linear-gradient(115deg,rgba(255,255,255,.0) 30%,rgba(255,255,255,.0) 100%),linear-gradient(115deg,transparent 78%,rgba(190,200,210,.28) 84%,transparent 90%)"></div>')
    b += box(x, y, aw, ah, "background:rgba(255,255,255,.42);border:2px solid rgba(255,255,255,.75);border-radius:8px;transform:rotate(1.1deg)", inner)
    for tx, ty, r in ((x - 52, y - 6, -38), (x + aw - 88, y + 8, 41), (x - 66, y + ah - 56, 36), (x + aw - 78, y + ah - 30, -40)):
        b += box(tx, ty, 150, 46, f"background:rgba(244,232,190,.72);box-shadow:0 2px 5px rgba(80,60,20,.25);transform:rotate({r}deg)")
    fy = o + H - foot
    b += box(0, fy, w, h - fy, f"background:{DK}")
    b += logo(f"left:52px;top:{fy+(foot-108)/2:.0f}px;height:108px")
    b += txt(f"right:52px;top:{fy}px;height:{foot}px;display:flex;align-items:center;color:#fff;font-weight:900;font-size:{54 if sq else 62}px;line-height:1.08", f'<span>אפשר גם פשוט<br><span style="color:{PA}">שלא ייגמר.</span></span>')
    return b


def zero(w, h):
    """Sale-poster parody for a public that no longer believes sales."""
    o, H = frame(h); sq = H < 1200
    b = f'<div class="a" style="inset:0;background:{YE}"></div>'
    k = H / 1350
    pts = " ".join(f"{540+r*__import__('math').cos(a):.0f},{(o+H*.40)+r*__import__('math').sin(a):.0f}" for i in range(48) for a, r in [(i * 3.14159 / 24, 640 if i % 2 else 545)])
    if sq: pts = " ".join(f"{540+r*__import__('math').cos(a):.0f},{(o+H*.40)+r*.80*__import__('math').sin(a):.0f}" for i in range(48) for a, r in [(i * 3.14159 / 24, 610 if i % 2 else 525)])
    b += f'<svg class="a" style="left:0;top:0" width="{w}" height="{h}"><polygon points="{pts}" fill="#E8412A"/></svg>'
    fs = 455 if sq else 560
    b += txt(f"left:0;right:0;top:{o+H*.40-fs*.72:.0f}px;text-align:center;color:#fff;font-weight:900;font-size:{fs}px;line-height:1;letter-spacing:-.05em;direction:ltr", "0%")
    b += txt(f"left:0;right:0;top:{o+H*.40+fs*.235:.0f}px;text-align:center;color:{YE};font-weight:900;font-size:{130 if sq else 165}px;line-height:1;letter-spacing:-.03em", "הנחה!")
    ft = 250 if sq else 300
    b += box(0, o + H - ft, w, h, f"background:{DK}")
    b += logo(f"left:52px;top:{o+H-ft/2-60:.0f}px;height:120px")
    b += txt(f"right:52px;top:{o+H-ft}px;height:{ft}px;display:flex;align-items:center;color:#fff;font-size:{43 if sq else 48}px;line-height:1.28;font-weight:600",
             f'<span><b style="font-weight:900;font-size:1.3em">בלי מבצע. בלי כוכבית.</b><br>שולחים רשימה, מקבלים<br>הצעת מחיר ברורה בכתב.</span>')
    return b


def reviews(w, h):
    o, H = frame(h); sq = H < 1200
    b = '<div class="a" style="inset:0;background:#F6F4EC"></div>'
    star = "M50 3L63.5 35.5L98.5 38.3L71.8 61.1L80 95.3L50 77L20 95.3L28.2 61.1L1.5 38.3L36.5 35.5Z"
    sz = 172; gx = (w - 5 * sz) / 6; y = o + (70 if sq else 110)
    b += f'<svg class="a" style="left:0;top:{y}px" width="{w}" height="{sz}">' + "".join(f'<path transform="translate({gx+i*(sz+gx):.0f} 0) scale({sz/100})" d="{star}" fill="#F5B301"/>' for i in range(5)) + "</svg>"
    fs = 128 if sq else 146
    b += f'<h1 class="a" style="right:60px;left:20px;top:{y+sz+(48 if sq else 76)}px;font-size:{fs}px;letter-spacing:-.04em;line-height:1.04">רק 7 ביקורות.<br>כולן 5 כוכבים.</h1>'
    b += txt(f"right:62px;left:60px;top:{y+sz+(48 if sq else 76)+fs*2.08+(24 if sq else 44):.0f}px;font-weight:500;font-size:{49 if sq else 58}px;line-height:1.32;color:{MD}",
             "הלקוחות שלנו לא כותבים הרבה בגוגל.<br>יש להם עסק לנהל, ונייר שלא נגמר.")
    ft = 210 if sq else 260
    b += box(0, o + H - ft, w, h, f"background:{DK}")
    b += logo(f"left:56px;top:{o+H-ft/2-60:.0f}px;height:120px")
    b += txt(f"right:60px;top:{o+H-ft}px;height:{ft}px;display:flex;align-items:center;color:#fff;font-weight:700;font-size:{43 if sq else 48}px;line-height:1.25", f'<span>ספק לעסקים ולמוסדות<br><span style="color:{PA}">כבר מעל 20 שנה, מאור יהודה</span></span>')
    return b


def carton(w, h):
    """Unboxing: one order, everything in it. Products are Roei's photos, the box is drawn."""
    o, H = frame(h); sq = H < 1200
    wall, floor = "#CFE3F0", "#B5D0E2"
    by = o + H - (70 if sq else 110); bh = 300 if sq else 400; bw = 800; x = (w - bw) / 2; rim = by - bh
    b = f'<div class="a" style="inset:0;background:radial-gradient(ellipse 80% 55% at 30% 25%,rgba(255,255,255,.55),transparent),linear-gradient({wall} {(rim+bh*.35)/h*100:.0f}%,{floor} {(by-30)/h*100:.0f}%)"></div>'
    b += f'<h1 class="a" style="right:60px;top:{o+(44 if sq else 66)}px;font-size:{104 if sq else 134}px;letter-spacing:-.04em">קרטון אחד.<br>כל המשרד בפנים.</h1>'
    b += logo(f"left:52px;top:{o+(50 if sq else 76)}px;height:{96 if sq else 110}px")
    # cast shadow, then the inside back wall and the back flaps
    b += box(x + 20, by - 46, bw + 90, 70, "background:rgba(20,45,70,.45);filter:blur(26px);border-radius:50%")
    b += (f'<svg class="a" style="left:0;top:0" width="{w}" height="{h}"><path d="M{x+46} {rim-54}H{x+bw-46}L{x+bw} {rim+6}H{x}Z" fill="#8F6A40"/>'
          f'<path d="M{x+46} {rim-54}L{x-92} {rim-8}L{x-120} {rim+74}L{x} {rim+6}Z" fill="#C79A62"/><path d="M{x+bw-46} {rim-54}L{x+bw+92} {rim-8}L{x+bw+120} {rim+74}L{x+bw} {rim+6}Z" fill="#B98B54"/></svg>')
    k = 1.0 if sq else 1.28
    back = [("a4_nat", 200, .165, 52), ("jet_nat", 168, .40, 40), ("rolls2_hi_nat", 372, .70, 34)]
    front = [("cup_nat", 112, .27, 62), ("kh7_nat", 86, .50, 96), ("gloves_nat", 216, .70, 62), ("bags_trash_nat", 94, .905, 66)]
    for grp in (back, front):
        for n, pw, fx, dy in grp:
            nw, nh = native(n); pw *= k; ph = pw * nh / nw; cx = x + bw * fx
            u = photo(n); st = f"left:{cx-pw/2:.0f}px;top:{rim+dy-ph:.0f}px;width:{pw:.0f}px"
            b += f'<img class="a" src="{u}" style="{st};transform:translate(9px,8px);filter:brightness(0) blur(13px);opacity:.35"><img class="a" src="{u}" style="{st}">'
    # front wall
    b += (f'<svg class="a" style="left:0;top:0" width="{w}" height="{h}"><defs><linearGradient id="g" x1="0" x2="1" y2=".5"><stop offset="0" stop-color="#DDB27A"/><stop offset="1" stop-color="#C6955A"/></linearGradient>'
          f'<linearGradient id="s" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5b3b14" stop-opacity=".22"/><stop offset=".18" stop-color="#5b3b14" stop-opacity="0"/><stop offset="1" stop-color="#5b3b14" stop-opacity=".16"/></linearGradient></defs>'
          f'<path d="M{x} {rim+6}H{x+bw}L{x+bw-14} {by}H{x+14}Z" fill="url(#g)"/><path d="M{x} {rim+6}H{x+bw}L{x+bw-14} {by}H{x+14}Z" fill="url(#s)"/>'
          f'<path d="M{x} {rim+6}H{x+bw}" stroke="#EFCF9F" stroke-width="7"/></svg>')
    lw = 270 if sq else 320
    b += f'<img class="a" src="{plan_dec.data_uri(plan_dec.LOGO)}" style="right:{x+44:.0f}px;top:{rim+bh/2-lw*.60/2+4:.0f}px;width:{lw}px;mix-blend-mode:multiply;opacity:.93">'
    b += box(x + 44, rim + bh / 2 - (72 if sq else 88), 290 if sq else 330, 150 if sq else 182, "background:#fff;transform:rotate(-2deg);box-shadow:0 3px 7px rgba(70,40,0,.3);border-radius:4px",
             f'<div style="padding:14px 20px;color:{DK};font-weight:800;font-size:{34 if sq else 40}px;line-height:1.26">לכבוד: המשרד<br><span style="font-weight:500">פריטים: הכל<br>ספקים: 1</span></div>')
    return b


ADS = {"r_1_letter": letter, "r_2_paper": paper, "r_3_sign": sign, "r_4_zero": zero, "r_5_reviews": reviews, "r_6_carton": carton}
if __name__ == "__main__":
    for n, fn in ADS.items():
        if len(sys.argv) > 1 and not any(a in n for a in sys.argv[1:]): continue
        for k, (w, h) in S.items(): render(f"{n}_{k}", w, h, fn(w, h))
