# Finds each round icon on the second painted sheet (4 x 3) and lays them out edge to edge. python -I sheet2.py painted2.jpg icons2.webp
import sys
import numpy as np
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB'); a = np.asarray(im).max(2) > 60; W, H = im.size; w, h, N = W / 4, H / 3, 320; out = Image.new('RGB', (N * 4, N * 3))
yy, xx = np.mgrid[0:N, 0:N]; disc = Image.fromarray((np.clip(N / 2 - 1 - np.hypot(xx - N / 2 + .5, yy - N / 2 + .5), 0, 1) * 255).astype('uint8'))
for r in range(3):
    for c in range(4):
        x0, y0 = round(c * w), round(r * h); m = a[y0:round(y0 + h), x0:round(x0 + w)]; xs = np.where(m.sum(0) > 6)[0]; ys = np.where(m.sum(1) > 6)[0]; cx, cy = x0 + (xs[0] + xs[-1] + 1) / 2, y0 + (ys[0] + ys[-1] + 1) / 2; R = min(np.ptp(xs), np.ptp(ys)) / 2 + .5; print(c, r, cx, cy, R)
        out.paste(im.resize((N, N), Image.LANCZOS, box=(cx - R, cy - R, cx + R, cy + R)), (c * N, r * N), disc)
out.save(sys.argv[2], quality=88)
