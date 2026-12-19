#!/usr/bin/env python3
"""Many screenshots into one contact sheet, so they are looked at once, side by side.

  python3 sheet.py <dir> [cols=4] [scale=0.5] [glob='*.png'] [out=<dir>/sheet.png]

Pictures are placed in name order, each scaled to the size of the first one. Needs Pillow.
"""
import glob
import os
import sys

from PIL import Image

d = sys.argv[1] if len(sys.argv) > 1 else sys.exit(__doc__)
cols = int(sys.argv[2]) if len(sys.argv) > 2 else 4
scale = float(sys.argv[3]) if len(sys.argv) > 3 else 0.5
pat = sys.argv[4] if len(sys.argv) > 4 else '*.png'
out_path = sys.argv[5] if len(sys.argv) > 5 else os.path.join(d, 'sheet.png')
files = [f for f in sorted(glob.glob(os.path.join(d, pat))) if os.path.abspath(f) != os.path.abspath(out_path)]
if not files:
    sys.exit('no pictures match ' + os.path.join(d, pat))
ims = [Image.open(f).convert('RGB') for f in files]
w, h = ims[0].size
tw, th = max(1, int(w * scale)), max(1, int(h * scale))
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (tw * cols, th * rows), 'white')
for i, im in enumerate(ims):
    sheet.paste(im.resize((tw, th), Image.LANCZOS), ((i % cols) * tw, (i // cols) * th))
sheet.save(out_path)
print(f'{len(ims)} pictures -> {out_path} {sheet.size}')
for i, f in enumerate(files):
    print(f'  row {i // cols + 1}, col {i % cols + 1}: {os.path.basename(f)}')
