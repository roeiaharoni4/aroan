"""Cut-outs of the 3D items with their real shadows, for flat designs: cut/<name>.png (RGBA).
python3 cut.py [names] [--draft]; needs tex/ from assets.py. The shadow is what the item takes from an empty floor."""
import pathlib, subprocess, sys, tempfile
import numpy as np
from PIL import Image
H = pathlib.Path(__file__).parent; OUT = H / "cut"; OUT.mkdir(exist_ok=True)
#        id   px/unit  width height horizon(px)
ITEMS = {"order": (0, 150, 2100, 1150, 480), "towel": (1, 260, 1000, 1000, 250), "big": (2, 260, 1200, 1000, 250), "roll": (3, 300, 900, 900, 330), "jug": (4, 220, 900, 1000, 250),
         "spray": (5, 240, 800, 1000, 250), "cups": (6, 260, 1000, 900, 250), "gloves": (7, 300, 1100, 900, 330), "office": (8, 260, 1100, 1000, 300), "bags": (9, 280, 1100, 900, 350),
         "soap": (10, 330, 800, 1000, 300), "carton": (11, 200, 1200, 1000, 250), "tub": (12, 240, 1000, 1000, 250), "pyramid": (13, 280, 1100, 900, 300)}


def shoot(exe, png, w, h, hor, ppu, var, frames):
    subprocess.run([exe, H / "tex/room.png", H / "tex/labels.png", png, *map(str, (w, h, hor, ppu, var, frames, 4))], check=True); return np.asarray(Image.open(png).convert("RGB")).astype(float) / 255


def main():
    draft = "--draft" in sys.argv; names = [a for a in sys.argv[1:] if a[0] != "-"] or list(ITEMS); t = pathlib.Path(tempfile.mkdtemp()); exe = t / "r"
    subprocess.run(["swiftc", "-O", H / "render.swift", "-o", exe], check=True); (t / "scene.metal").write_text((H / "scene.metal").read_text())
    for n in names:
        i, ppu, w, h, up = ITEMS[n]; k = .5 if draft else 1; w, h, ppu = int(w * k), int(h * k), ppu * k
        hor = h * .9 - 4.3 * ppu * 1.1 if i else h * .93 - 4.3 * ppu * 1.18  # the floor under the nearest item sits near the bottom of the frame
        a = shoot(exe, t / "a.png", w, h, hor, ppu, 16 + 256 * i, 12 if draft else 70 if not i else 45); m = shoot(exe, t / "m.png", w, h, hor, ppu, 48 + 256 * i, 6)[..., 0]
        m = np.clip(m / max(m.max(), .01), 0, 1) ** 2.2; m[m < .02] = 0
        y = np.arange(h)[:, None]; g = a @ [.3, .6, .1]
        ref = np.nanpercentile(np.where(m > 0, np.nan, g)[int(h * .7):], 85)
        s = np.clip(1 - g / ref - .02, 0, 1) * np.clip((y - hor - 1.1 * ppu) / (.9 * ppu), 0, 1)
        s *= np.clip(np.minimum(np.arange(w), np.arange(w)[::-1])[None] / (.06 * w), 0, 1) * np.clip((h - 1 - y) / (.03 * h), 0, 1); s = s * .85 * (1 - m)
        al = m + s; rgb = (a * m[..., None] + np.array([.08, .2, .15]) * s[..., None]) / np.maximum(al, 1e-4)[..., None]
        im = Image.fromarray((np.dstack([np.clip(rgb, 0, 1), al]) * 255 + .5).astype("uint8"), "RGBA")
        b = Image.fromarray(((al > .02) * 255).astype("uint8")).getbbox(); im.crop(b).save(OUT / f"{n}.png"); print(n, im.size, b)


if __name__ == "__main__": main()
