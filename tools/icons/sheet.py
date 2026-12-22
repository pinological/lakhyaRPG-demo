# Lays the painted icon sheet out on an exact 6 x 4 grid and replaces the masks and dancers with the game's own Lakhey.
# python -I sheet.py painted.jpg renders.jpg out.png   (renders: 5 x 2 tiles, each pose on black then on white)
import sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageChops
src = Image.open(sys.argv[1]).convert('RGB'); ren = Image.open(sys.argv[2]).convert('RGB'); N = 512; R = 246
CX = [235.5, 640, 1045.5, 1450.5, 1855.5, 2260.5]; CY = [235, 633, 1031.5, 1430]; r0 = 186.5
yy, xx = np.mgrid[0:N, 0:N]; D = np.hypot(xx - 255.5, yy - 255.5)
disc = Image.fromarray((np.clip(R - D, 0, 1) * 255).astype('uint8')); inner = Image.fromarray((np.clip((R * .895 - D) / 2, 0, 1) * 255).astype('uint8'))
def cell(c, r):
    k = r0 * 256 / R; return src.crop((round(CX[c] - k), round(CY[r] - k), round(CX[c] + k), round(CY[r] + k))).resize((N, N), Image.LANCZOS)
def pose(i, con=1.12, sat=1.15, br=.86):
    t = ren.width // 5; g = lambda j: np.asarray(ren.crop((j % 5 * t, j // 5 * t, (j % 5 + 1) * t, (j // 5 + 1) * t))).astype(float)
    b, w = g(i * 2), g(i * 2 + 1); white = w[4, 4].mean() or 1; a = np.clip(1 - (w - b).mean(2) / white, 0, 1); a = np.clip((a - .12) / .76, 0, 1)
    im = Image.fromarray(np.dstack([np.clip(b / np.maximum(a, .25)[..., None], 0, 255), a * 255]).astype('uint8'), 'RGBA'); al = im.getchannel('A'); rgb = im.convert('RGB')
    for E, v in ((ImageEnhance.Brightness, br), (ImageEnhance.Contrast, con), (ImageEnhance.Color, sat)): rgb = E(rgb).enhance(v)
    v = np.asarray(rgb.filter(ImageFilter.MedianFilter(3))).astype(float) / 255; v = v ** np.array([1.02, 1.3, 1.5]) * np.array([1.08, .96, .86]); rgb = Image.fromarray(np.clip(v * 255, 0, 255).astype('uint8')); rgb.putalpha(al); return rgb # warm, like the painted ones
def back(hi, lo, glow=None):
    t = np.clip(D / R, 0, 1)[..., None]; a = np.array(hi) * (1 - t) ** .9 + np.array(lo) * (1 - (1 - t) ** .9); return Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
def fig(base, p, size, dx=0, dy=0, rim=(255, 140, 40), rot=0):
    b = p.getchannel('A').point(lambda v: 255 if v > 90 else 0).getbbox(); p = p.crop(b); k = size / max(p.size); p = p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS)
    if rot: p = p.rotate(rot, Image.BICUBIC, expand=True)
    L = Image.new('RGBA', (N, N)); L.paste(p, (round(256 - p.width / 2 + dx), round(256 - p.height / 2 + dy))); a = L.getchannel('A')
    g = a.filter(ImageFilter.GaussianBlur(16)).point(lambda v: int(v * .8)); base.paste(Image.new('RGB', (N, N), rim), (0, 0), g); base.paste((26, 8, 5), (0, 0), a.filter(ImageFilter.MaxFilter(7))); base.paste(L.convert('RGB'), (0, 0), a); return base
def lighten(a, b, m=None):
    o = ImageChops.lighter(a, b); return o if m is None else Image.composite(o, a, m)
def arcs(col, items, blur=2):
    im = Image.new('RGB', (N, N)); d = ImageDraw.Draw(im)
    for (rx, ry, a0, a1, w, ox, oy) in items:
        n = 90
        for i in range(n): # tapered at both ends
            t = i / n; a = math.radians(a0 + (a1 - a0) * t); s = w * math.sin(math.pi * t ** .7); x, y = 256 + ox + math.cos(a) * rx, 256 + oy + math.sin(a) * ry; d.ellipse((x - s, y - s, x + s, y + s), fill=tuple(int(c * (.35 + .65 * t)) for c in col))
    return ImageChops.screen(im.filter(ImageFilter.GaussianBlur(blur)), im.filter(ImageFilter.GaussianBlur(12)))
low = Image.fromarray((np.clip((yy - 262) / 26, 0, 1) * 255).astype('uint8'))
fire = cell(1, 3); f = np.asarray(fire).astype(float); fire = Image.fromarray(np.clip((f - np.array([70, 44, 74])) * 1.35 * np.clip((R * .8 - D) / 14, 0, 1)[..., None], 0, 255).astype('uint8')) # only the flames of the fire ring
maroon, red, plum = ((96, 30, 26), (40, 8, 14)), ((176, 48, 20), (92, 14, 12)), ((92, 44, 70), (30, 14, 44))
def ult(): return fig(back(*maroon), pose(2, 1.15, 1.2, .82), 452, 0, 26, (255, 90, 20))
def gmask():
    p = pose(3, 1.2, .8, .86); w, h = p.size; m = Image.new('L', p.size); ImageDraw.Draw(m).polygon([(w * x, h * y) for x, y in [(.417, .02), (.35, .13), (.27, .12), (.155, .17), (.185, .3), (.225, .4), (.19, .46), (.215, .6), (.27, .66), (.31, .75), (.38, .82), (.47, .82), (.55, .775), (.61, .75), (.63, .64), (.68, .65), (.715, .52), (.69, .42), (.735, .21), (.62, .13), (.53, .14), (.47, .1)]], fill=255); p.putalpha(ImageChops.multiply(p.getchannel('A'), m.filter(ImageFilter.GaussianBlur(1.5))))
    g = np.asarray(p.convert('L')).astype(float) / 255; gold = np.dstack([np.interp(g, [0, .35, .7, 1], v) for v in ([34, 150, 240, 255], [14, 92, 190, 246], [6, 22, 84, 196])]).astype('uint8'); q = Image.blend(p.convert('RGB'), Image.fromarray(gold), .72); q.putalpha(p.getchannel('A')); return fig(back(*red), q, 390, 0, 0, (255, 190, 70))
def dodge():
    b = lighten(back(*maroon), arcs((255, 214, 170), [(205, 150, 150, 330, 7, 0, 10), (180, 120, 170, 310, 4, 0, -4)])); b = fig(b, pose(1), 372, 0, 4, (255, 110, 40), 14); return lighten(b, arcs((255, 236, 214), [(205, 120, 20, 165, 8, 0, 60), (170, 90, 30, 150, 4, 0, 40)]))
def hop():
    b = fig(back((120, 46, 40), maroon[1]), pose(4), 318, 4, 0, (255, 150, 80)); a = np.asarray(b).astype(float); r = 192; k = np.clip(D / r, 0, 1); an = np.arctan2(yy - 256, xx - 256); rim = np.where(D < r, k ** 7, np.clip(1 - (D - r) / 3, 0, 1))[..., None]
    hue = np.dstack([.62 + .38 * np.sin(an * 2 + s + k * 3) for s in (0, 2.1, 4.2)]); a = a * (1 - rim * .35) + hue * 255 * rim * .85 + np.where(D < r, 12, 0)[..., None]; b = Image.fromarray(np.clip(a, 0, 255).astype('uint8')); h = Image.new('RGB', (N, N)); d = ImageDraw.Draw(h); d.ellipse((118, 118, 176, 152), fill=(255, 255, 255)); return ImageChops.screen(b, h.rotate(38, center=(147, 135)).filter(ImageFilter.GaussianBlur(3)))
def dance():
    b = lighten(back(*plum), ImageChops.offset(fire, 0, 44)); b = fig(b, pose(0), 372, 0, -18, (255, 120, 30)); return lighten(b, ImageChops.offset(fire, 0, 44), Image.eval(ImageChops.offset(low, 0, 60), lambda v: v))
new = {(3, 0): dodge, (4, 0): ult, (5, 0): hop, (5, 2): gmask, (2, 3): dance}; out = Image.new('RGB', (N * 6, N * 4))
for r in range(4):
    for c in range(6):
        im = cell(c, r)
        if (c, r) in new: im = Image.composite(new[(c, r)](), im, inner)
        out.paste(im, (c * N, r * N), disc)
out.save(sys.argv[3])
