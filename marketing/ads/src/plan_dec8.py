"""Round 8 (23.12.26): the products are modelled in 3D and share one room and one sun (render3d/), so nothing looks pasted.
python3 plan_dec8.py [names]; the renders are plan-2026-12/bg/scene_*.png (1400x1920, horizon at 900)."""
import base64, sys
from plan_dec import D, logo, render
from plan_dec2 import box, txt, DK, PA
from plan_dec7 import S, frame, bar


def scene(name, w, h):
    sq = h < 1200; k = .8 if sq else 1; top = {1080: 490 - 900 * k, 1350: -285, 1920: 0}[h]
    u = "data:image/png;base64," + base64.b64encode((D / "bg" / name).read_bytes()).decode()
    return f'<img class="a" src="{u}" style="left:{540-700*k:.0f}px;top:{top:.0f}px;width:{1400*k:.0f}px">'


def head(w, h, a, b_, sub, c1, c2, veil):
    o, H = frame(h); sq = H < 1200; f = 104 if sq else 132; t = o + (126 if sq else 190)
    return (f'<div class="a" style="left:0;top:0;width:{w}px;height:{o+(415 if sq else 545)}px;background:linear-gradient({veil} 78%,transparent)"></div>'
            + logo(f"left:{(w-(160 if sq else 200))/2:.0f}px;top:{o+(24 if sq else 50)}px;width:{160 if sq else 200}px")
            + txt(f"left:0;right:0;top:{t}px;text-align:center;color:{c1};font-weight:900;font-size:{f}px;line-height:1;letter-spacing:-.035em", f'{a}<br><span style="color:{c2}">{b_}</span>')
            + txt(f"left:0;right:0;top:{t+f*2+(10 if sq else 20):.0f}px;text-align:center;color:{c1};font-weight:600;font-size:{35 if sq else 41}px", sub))


DOT = " &nbsp;•&nbsp; "
def office(w, h):
    o, H = frame(h)
    return scene("scene_day.png", w, h) + head(w, h, "כל המשרד.", "משלוח אחד.", DOT.join(["נייר", "ניקיון", "חד פעמי", "ציוד משרדי"]), DK, "#2F8F5F", "rgba(250,251,247,.80)") + bar(w, h, o, H)


def plant(w, h):
    o, H = frame(h)
    return scene("scene_night.png", w, h) + head(w, h, "המפעל עובד.", "הציוד מגיע.", DOT.join(["נייר תעשייתי", "כפפות", "ניקיון", "אשפה"]), "#fff", PA, "rgba(9,38,26,.55)") + bar(w, h, o, H, DK, PA)



def school(w, h):
    o, H = frame(h)
    return scene("scene_school.png", w, h) + head(w, h, "כל המוסד.", "הזמנה אחת.", DOT.join(["נייר", "ניקיון", "סבון", "חד פעמי"]), DK, "#2F8F5F", "rgba(250,251,247,.80)") + bar(w, h, o, H)


ADS = {"w_3_school": school, "w_1_office": office, "w_2_plant": plant}
if __name__ == "__main__":
    for n, fn in ADS.items():
        if len(sys.argv) > 1 and not any(a in n for a in sys.argv[1:]): continue
        for k, (w, h) in S.items(): render(f"{n}_{k}", w, h, fn(w, h))
