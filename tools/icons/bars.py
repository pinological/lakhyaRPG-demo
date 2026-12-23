# Cuts the painted bars out of their magenta. python -I bars.py bars.jpg <public/ui>
# Pixels close to pure magenta get see-through by how much of it they hold, and that share is taken back out of their colour, so no pink edge is left.
import sys
import numpy as np
from PIL import Image, ImageFilter
im = Image.open(sys.argv[1]).convert('RGB'); a = np.asarray(im).astype(float); print(im.size)
pink = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]; pure = pink > 200
near = np.asarray(Image.fromarray((pure * 255).astype('uint8')).filter(ImageFilter.MaxFilter(9))) > 0
al = np.where(near, np.clip(1 - (pink - 25) / 185, 0, 1), 1); al[pure] = 0
M = np.array([255, 0, 255.]); c = np.clip((a - (1 - al[..., None]) * M) / np.maximum(al[..., None], .05), 0, 255)
edge = near & (al > 0); g = c[..., 1]; lim = np.maximum(g * 1.6, 40); c[..., 2] = np.where(edge, np.minimum(c[..., 2], lim), c[..., 2])
al = np.where((np.minimum(c[..., 0], c[..., 2]) - c[..., 1] > 28) & (al > 0), 0, al)  # crumbs of pink left between the leaves
o = Image.fromarray(np.dstack([c, al * 255]).astype('uint8'), 'RGBA')
def chan(y0, y1, x):  # the empty run around the middle of a frame, down one column
    col = pure[y0:y1, x]; mid = len(col) // 2 + 8; t = mid
    while col[t]: t -= 1
    b = mid
    while col[b]: b += 1
    return y0 + t + 1, y0 + b
for name, box, x in (('life', (64, 62, 1946, 290), 1000), ('lifej', (64, 309, 1946, 537), 1100), ('boss', (60, 532, 1942, 780), 600)):
    p = o.crop(box); print(name, 'channel', chan(box[1], box[3], x), 'of', box); p.resize((940, round(940 * p.height / p.width)), Image.LANCZOS).save(f'{sys.argv[2]}/{name}.webp', quality=90)
for name, y in (('fire', 861), ('leaf', 1074), ('water', 1287)): im.crop((153, y, 1847, y + 118)).resize((860, 60), Image.LANCZOS).save(f'{sys.argv[2]}/fill_{name}.webp', quality=86)
