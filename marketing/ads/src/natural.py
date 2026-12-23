"""Make the product cut-outs look photographed rather than pasted (23.12.26).
Writes prepped/<name>_nat.png. What was wrong with each photo is noted next to its fix."""
import pathlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

P = pathlib.Path(__file__).parent / "prepped"
IMG = pathlib.Path(__file__).parents[3] / "images"


def arr(im): return np.asarray(im.convert("RGBA")).astype(float)


def img(a): return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def edge(im, px=3, soft=.8):
    a = im.getchannel("A").filter(ImageFilter.MinFilter(px)).filter(ImageFilter.GaussianBlur(soft)); im.putalpha(a); return im


def paper(name, turn=0):
    """Phone shot: warm grey top against a blown front. Neutral white, softer top, detail kept."""
    a = arr(Image.open(P / f"{name}.png")); rgb = a[..., :3]
    L = rgb @ [.299, .587, .114]; sat = rgb.max(-1) - rgb.min(-1)
    w = np.clip((46 - sat) / 20, 0, 1) * np.clip((L - 60) / 50, 0, 1)
    w = np.asarray(Image.fromarray((w * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))) / 255.
    x = L / 255
    t = 255 * np.interp(x, [0, .25, .45, .6, .75, .9, 1], [0, .30, .60, .745, .85, .925, .955])
    tint = np.array([1.0, .998, .985])
    out = rgb * (1 - w[..., None]) + (t[..., None] * tint * .9 + rgb * (t / np.maximum(L, 1))[..., None] * .1) * w[..., None]
    a[..., :3] = out
    out = edge(img(a), 5, 1.4)
    if turn:  # the phone was held at an angle
        out = out.rotate(turn, Image.BICUBIC, expand=True); out = out.crop(out.getbbox())
    out.save(P / f"{name}_nat.png")


def rectify(name, ratio, W, trim=.008):
    """Hand-held shot of a flat box, leaning. Front face squared up, light evened."""
    im = Image.open(P / f"{name}_lit.png").convert("RGBA"); m = np.asarray(im)[..., 3] > 128
    ys, xs = np.nonzero(m); s, d = xs + ys, xs - ys
    q = [(xs[i], ys[i]) for i in (s.argmin(), d.argmax(), s.argmax(), d.argmin())]
    print(name, im.size, [tuple(map(int, c)) for c in q])
    c = np.mean(q, 0); q = [tuple(np.array(p) + (c - p) * trim * 2) for p in q]
    H = round(W / ratio); dst = [(0, 0), (W, 0), (W, H), (0, H)]
    A, b = [], []
    for (X, Y), (x, y) in zip(dst, q):
        A += [[X, Y, 1, 0, 0, 0, -x * X, -x * Y], [0, 0, 0, X, Y, 1, -y * X, -y * Y]]; b += [x, y]
    out = im.transform((W, H), Image.PERSPECTIVE, np.linalg.solve(np.array(A, float), np.array(b, float)), Image.BICUBIC)
    a = arr(out); rgb = a[..., :3]
    # whites: one even, neutral light across the face
    sat = rgb.max(-1) - rgb.min(-1); L = rgb.mean(-1)
    w = np.clip((42 - sat) / 18, 0, 1) * np.clip((L - 135) / 45, 0, 1)
    w = np.asarray(Image.fromarray((w * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5))) / 255.
    fall = np.linspace(247, 232, W)[None, :] * np.linspace(1, .965, H)[:, None]
    a[..., :3] = rgb * (1 - .85 * w[..., None]) + fall[..., None] * .85 * w[..., None]
    a[..., 3] = 255
    k = 4; mask = Image.new("L", (W * k, H * k), 0); ImageDraw.Draw(mask).rounded_rectangle((k, k, W * k - k, H * k - k), radius=5 * k, fill=255)
    out = img(a); out.putalpha(mask.resize((W, H), Image.LANCZOS)); out.save(P / f"{name}_nat.png")


def jet():
    """The gap in the handle was still filled with the white of the original background."""
    im = Image.open(P / "jet.png").convert("RGBA"); a = arr(im); h, w = a.shape[:2]
    hole = a[..., :3].min(-1) > 175
    yy, xx = np.mgrid[:h, :w]; hole &= (xx > w * .58) & (xx < w * .84) & (yy > h * .07) & (yy < h * .40)
    m = Image.fromarray((hole * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(.8))
    a[..., 3] *= 1 - np.asarray(m) / 255.
    im = edge(img(a), 3, .7); im = im.resize((w * 2, h * 2), Image.LANCZOS); im.save(P / "jet_nat.png")


def cup():
    """The old cut-out was blown to flat white. The catalogue photo has real shading."""
    im = Image.open(IMG / "חד פעמי ואריזות/כוסות נייר 8oz.webp").convert("RGBA")
    base = Image.new("RGBA", im.size, "white"); base.alpha_composite(im); k = 4
    big = base.resize((im.width * k, im.height * k), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
    # outline measured on the photo: rim, straight sides, curved base
    cx, m = 680, Image.new("L", big.size, 0); d = ImageDraw.Draw(m)
    d.rounded_rectangle((cx - 480, 90, cx + 480, 156), radius=33, fill=255)
    d.ellipse((cx - 474, 72, cx + 474, 172), fill=255)
    d.polygon([(cx - 456, 140), (cx + 456, 140), (cx + 313, 1262), (cx - 313, 1262)], fill=255)
    d.ellipse((cx - 313, 1228, cx + 313, 1292), fill=255)
    a = arr(big); L = a[..., :3].mean(-1) / 255
    a[..., :3] = (255 * np.clip(L, 0, 1) ** 1.45)[..., None] * np.array([.985, .98, .965])
    a[..., 3] = np.asarray(m.filter(ImageFilter.GaussianBlur(2)))
    img(a).crop((cx - 484, 68, cx + 484, 1298)).save(P / "cup_nat.png")


def small(name, k=2):
    """Clean photo already: tighten the white fringe and smooth the enlargement."""
    im = edge(Image.open(P / f"{name}.png").convert("RGBA"), 3, .7)
    im.resize((im.width * k, im.height * k), Image.LANCZOS).save(P / f"{name}_nat.png")


def soap():
    """Lower right corner was lost where the watermark was removed: mirror it from the left side."""
    im = Image.open(P / "disp_soap.png").convert("RGBA"); a = arr(im); h, w = a.shape[:2]
    y0 = int(h * .80); al = a[..., 3]
    ref = np.nonzero(al[y0 - 6] > 128)[0]; mid = (ref[0] + ref[-1]) / 2
    for y in range(y0 - 4, h):
        L = np.nonzero(al[y] > 128)[0]
        if not len(L): continue
        right = min(w - 1, int(round(2 * mid - L[0])))
        solid = L[-1] - 5
        if right > solid:
            a[y, solid:right + 1, :3] = a[y, solid, :3] * np.linspace(1, .93, right + 1 - solid)[:, None]
            a[y, solid:right + 1, 3] = 255
    edge(img(a), 3, .9).save(P / "disp_soap_nat.png")


def trash():
    """The label photo has a scuffed grey patch on its left edge; carry the plain blue across it."""
    im = Image.open(P / "bags_trash.png").convert("RGBA"); a = arr(im); h, w = a.shape[:2]
    y0, y1, x1 = int(h * .30), int(h * .775), int(w * .115)
    a[y0:y1, :x1, :3] = a[y0:y1, x1:x1 + 1, :3] * np.linspace(.62, 1, x1)[None, :, None]
    im = edge(img(a), 3, .7); im.resize((w * 2, h * 2), Image.LANCZOS).save(P / "bags_trash_nat.png")


def cups3():
    """Three paper cups standing together."""
    c = Image.open(P / "cup_nat.png"); W, H = c.size
    out = Image.new("RGBA", (int(W * 2.25), int(H * 1.12)))
    for dx, dy, k in ((0, 0, .93), (1.25, 0, .93), (.60, .12, 1.0)):
        cc = c.resize((int(W * k), int(H * k)), Image.LANCZOS); x = int(W * dx); y = int(H * dy)
        if k == 1.0:  # the front cup shades the two behind it
            sh = Image.new("RGBA", out.size); sh.paste((40, 40, 45, 120), (x + 26, y + 10), cc.getchannel("A"))
            sh = sh.filter(ImageFilter.GaussianBlur(26)); a = np.asarray(out.getchannel("A")).astype(int)
            sa = np.asarray(sh.getchannel("A")).astype(int); sh.putalpha(Image.fromarray((sa * a // 255).astype(np.uint8)))
            out.alpha_composite(sh)
        layer = Image.new("RGBA", out.size); layer.paste(cc, (x, y)); out.alpha_composite(layer)
    out.crop(out.getbbox()).save(P / "cups3_nat.png")


if __name__ == "__main__":
    paper("rolls2_hi", 1.2); paper("p5012_hi", 3.2); paper("jumbo_tp"); jet(); rectify("a4", 210 / 297, 560); rectify("gloves", 1.9, 620)
    cup(); cups3(); small("kh7"); small("wipes"); soap(); trash()
