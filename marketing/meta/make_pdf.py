"""guide.html -> one PDF to open on a phone: texts open, no buttons, lighter images. python3 make_pdf.py <out.pdf>"""
import pathlib, re, shutil, subprocess, sys, tempfile
from PIL import Image
H = pathlib.Path(__file__).parent; t = pathlib.Path(tempfile.mkdtemp()); s = (H / "guide.html").read_text()
for ref in set(re.findall(r'src="([^"]+)"', s)):
    im = Image.open(H / ref).convert("RGB"); im.thumbnail((760, 1000)); n = ref.replace("/", "_").rsplit(".", 1)[0] + ".jpg"; im.save(t / n, quality=84); s = s.replace(f'src="{ref}"', f'src="{n}"')
s = s.replace(' loading="lazy"', "").replace("<details>", "<details open>").replace('<html', '<html data-theme="light"')
s = s.replace("</style>", """@page{size:A4;margin:12mm 9mm}:root{color-scheme:light!important}body{font-size:15px;background:#fff}.wrap{display:block;max-width:none;padding:0}.step{display:block;border:0;padding:0 0 18px}.step>*{margin-block:9px}
#campaign,#google,#archive,#page{break-before:page}.copy-btn{display:none}.copy,figure,.card>img,tr,.warn,.note{break-inside:avoid}h2,h3,.num,summary,.path{break-after:avoid}.imgs{max-width:560px}.imgs img{max-height:430px;width:auto;margin-inline:auto}.cards{display:grid}.card{break-inside:avoid;align-content:start}.cards{margin-bottom:14px}.card .copy-text,.card .copy-head{font-size:12.5px;padding:5px 7px}.num{display:inline-block}summary{list-style:none;min-height:0;padding:3px 0}</style>""", 1)
(t / "g.html").write_text("<!doctype html><html lang=he dir=rtl data-theme=light>" + s)
for _ in range(3):
    try:
        subprocess.run(["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "--headless", "--disable-gpu", f"--user-data-dir={t}/c", "--no-pdf-header-footer", "--virtual-time-budget=9000", f"--print-to-pdf={sys.argv[1]}", (t / "g.html").as_uri()], timeout=50, check=True, capture_output=True); break
    except subprocess.TimeoutExpired: shutil.rmtree(t / "c", ignore_errors=True)
