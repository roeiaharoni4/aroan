"""Colour options for 'ורד צר' on the 5008 layout: the dark green band and the pastel subtitle are
swapped for two colours of one combination in Wada's book. Cream body, title and grey stay.

    python3 drafts_colors.py  -> ../vered/colors.png
"""
from build_vered import BX, BY, DARK, OUT, PALE, R, outlines, print_svg, render
from drafts import COMBOS

OPTIONS = [
    ("בלי שינוי — הירוק של 5008", None, DARK, PALE),
    ("א — בורדו וורוד", 273, "Pansy Purple", "Hermosa Pink"),
    ("ב — שזיף ואפרסק", 18, "Dusky Madder Violet", "Fawn"),
    ("ג — כחול כהה ותכלת", 119, "Dark Tyrian Blue", "Light Glaucous Blue"),
]

# Round 2 (Roei liked ג and asked for four more): ג for reference, four new pairs, 5008 green last.
MORE = [
    ("ג — כחול כהה ותכלת (בחרת)", 119, "Dark Tyrian Blue", "Light Glaucous Blue"),
    ("ד — אדום כהה ותכלת", 16, "Vandyke Red", "Pale King's Blue"),
    ("ה — חום ואפרסק", 113, "Vandyke Brown", "Seashell Pink"),
    ("ו — אפור-כחלחל וורוד", 27, "Slate Color", "Corinthian Pink"),
    ("ז — סגול וקרם", 214, "Violet", "Ivory Buff"),
    ("הירוק של 5008", None, DARK, PALE),
]

# Round 3: "less bright, more solid" - muted bands (saturation <= 0.3) from the book.
MUTED = [
    ("ג — כחול כהה ותכלת (בחרת)", 119, "Dark Tyrian Blue", "Light Glaucous Blue"),
    ("ח — אפור צפחה וקרם", 296, "Slate Color", "Sulpher Yellow"),
    ("ט — כחול-אפור עמום", 339, "Violet Blue", "Light Glaucous Blue"),
    ("י — יין עמום וורוד מעושן", 165, "Vistoris Lake", "Cameo Pink"),
    ("כ — פחם וזית ואפור", 229, "Deep Slate Olive", "Neutral Gray"),
    ("ל — זית חאקי ומנטה", 290, "Lincoln Green", "Cobalt Green"),
    ("הירוק של 5008", None, DARK, PALE),
]


def hexof(n, name):
    return next(c["hex"] for c in COMBOS[n] if c["name"] == name)


def main(options=OPTIONS, name="colors.png"):
    o = outlines()
    cards = ""
    for title, n, band, accent in options:
        b, a = (band, accent) if n is None else (hexof(n, band), hexof(n, accent))
        svg = print_svg(o, b, a)
        svg = svg[svg.index("<svg"):].replace(svg[svg.index("<svg"):svg.index(">", svg.index("<svg")) + 1],
                                              f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{BX:.4f} {BY:.4f} 150 100" style="width:100%;display:block">', 1)
        src = "" if n is None else f"צירוף {n} בספר · {band} + {accent}"
        cards += (f'<div class="c"><h2>{title}</h2><p>{src}&nbsp;</p>'
                  f'<div class="l">{svg}</div></div>')
    rad = f"{R / 150 * 100:.2f}%/{R:.2f}%"
    html = (f'<!doctype html><html><head><meta charset="utf-8"><style>*{{margin:0;box-sizing:border-box}}'
            f'body{{background:#ECEAE4;width:1640px;padding:36px 40px;display:grid;grid-template-columns:760px 760px;'
            f'gap:34px 40px;direction:rtl;font-family:Arial,sans-serif}}h2{{font-size:26px;color:#22302A}}'
            f'p{{font-size:16px;color:#55605A;margin:4px 0 12px}}.l{{border-radius:{rad};overflow:hidden;direction:ltr}}'
            f'</style></head><body>{cards}</body></html>')
    rows = (len(options) + 1) // 2
    render(html, OUT / name, 1640, 36 * 2 + rows * 606 + (rows - 1) * 34)
    print("wrote", OUT / name)


if __name__ == "__main__":
    import sys
    if "muted" in sys.argv:
        main(MUTED, "colors-3.png")
    elif "more" in sys.argv:
        main(MORE, "colors-2.png")
    else:
        main()
