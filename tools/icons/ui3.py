# Cuts the title, the button sheet and the small-button sheet out of their magenta. python -I tools/icons/ui3.py
# Prompts: docs/ui-prompts-3.md. The title came with a painted glow; only its solid letters and mask are kept, the game draws its own glow.
import numpy as np
import cv2
from PIL import Image
from scipy import ndimage as nd
def load(n): return np.asarray(Image.open(f'tools/icons/{n}.jpg').convert('RGB')).astype(float)
def save(rgb, al, box, name, h=None, w=None):
    y, x = box; o = Image.fromarray(np.dstack([rgb[y, x], al[y, x] * 255]).astype('uint8'), 'RGBA')
    if h: o = o.resize((round(o.width * h / o.height), h), Image.LANCZOS)
    if w: o = o.resize((w, round(o.height * w / o.width)), Image.LANCZOS)
    o.save(f'public/ui/{name}.webp', quality=90); print(name, o.size)
def keyed(a):  # see-through by how much pure magenta a pixel holds, only along the edges; that share is taken back out of its colour
    pink = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]; pure = pink > 190; near = nd.binary_dilation(pure, iterations=4)
    al = np.where(near, np.clip(1 - (pink - 25) / 175, 0, 1), 1); al[pure] = 0
    c = np.clip((a - (1 - al[..., None]) * np.array([255, 0, 255.])) / np.maximum(al[..., None], .05), 0, 255)
    c[..., 2] = np.where(near, np.minimum(c[..., 2], np.maximum(c[..., 1] * 1.3, 30)), c[..., 2])
    al = np.where(near & (np.minimum(c[..., 0], c[..., 2]) - c[..., 1] > 60), 0, al); return c, al
def pieces(al, n):
    lab, k = nd.label(al > .5); boxes = nd.find_objects(lab); big = [(b, i) for i, b in enumerate(boxes) if (b[0].stop - b[0].start) * (b[1].stop - b[1].start) > 20000]
    assert len(big) == n, (len(big), n)
    return [b for b, i in big]
def grid(boxes, cols): s = sorted(boxes, key=lambda b: b[0].start + b[0].stop); return [b for i in range(0, len(s), cols) for b in sorted(s[i:i + cols], key=lambda b: b[1].start)]
def pad(b, p=2): return (slice(max(0, b[0].start - p), b[0].stop + p), slice(max(0, b[1].start - p), b[1].stop + p))

c, al = keyed(load('buttons'))
for b, name in zip(grid(pieces(al, 8), 2), ['btn-fire', 'btn-fire-on', 'btn-gold', 'btn-gold-on', 'btn-leaf', 'btn-leaf-on', 'btn-plum', 'btn-plum-on']): save(c, al, pad(b), name, h=128)
c, al = keyed(load('kit'))
names = ['ui-pause', 'ui-full', 'ui-back', 'ui-close', 'ui-sound', 'ui-mute', 'ui-wheel', 'ui-turn', 'ui-plate', 'ui-panel', 'ui-card', 'ui-ring']
for b, name in zip(grid(pieces(al, 12), 4), names):
    if name not in ('ui-close', 'ui-full', 'ui-wheel'): save(c, al, pad(b), name, h={'ui-plate': 128, 'ui-panel': 320, 'ui-card': 420, 'ui-ring': 384}.get(name, 160))

a = load('title'); r, g, b = a[..., 0], a[..., 1], a[..., 2]
# GrabCut: certainly the letters where blue is very low and the pixel is warm, certainly background where it is pink or pale, the rest decided by it
hard = (b < 70) & (g > b - 10); core = nd.binary_opening(hard, iterations=2)
lab, k = nd.label(core); size = nd.sum(core, lab, range(1, k + 1)); core = np.isin(lab, 1 + np.where(size > 1500)[0])
m = np.full(b.shape, cv2.GC_PR_BGD, np.uint8); m[nd.binary_dilation(core, iterations=7)] = cv2.GC_PR_FGD; m[nd.binary_erosion(core, iterations=2)] = cv2.GC_FGD
m[(b > 165) | (~nd.binary_dilation(core, iterations=22))] = cv2.GC_BGD
cv2.setRNGSeed(1); cv2.grabCut(cv2.cvtColor(a.astype(np.uint8), cv2.COLOR_RGB2BGR), m, None, np.zeros((1, 65)), np.zeros((1, 65)), 8, cv2.GC_INIT_WITH_MASK)
solid = (m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD); solid = nd.binary_opening(solid, iterations=2); solid |= nd.binary_closing(solid, iterations=7) & (b < 215) & (np.minimum(r, b) - g < 25)  # nicks where a glint sat on the gold edge
holes = nd.binary_fill_holes(solid) & ~solid; lab, k = nd.label(holes); size = nd.sum(holes, lab, range(1, k + 1)); solid |= np.isin(lab, 1 + np.where(size < 900)[0])
lab, k = nd.label(solid); size = nd.sum(solid, lab, range(1, k + 1)); solid = np.isin(lab, 1 + np.where(size > 3000)[0])
al = np.clip((nd.gaussian_filter(solid.astype(float), 1.3) - .35) / .4, 0, 1)
c = a.copy(); edge = solid & ~nd.binary_erosion(solid, iterations=3); c[..., 2] = np.where(edge, np.minimum(b, g * .6), np.minimum(b, np.maximum(g, 40))); c[edge] *= .8
ys, xs = np.where(al > .05); save(c, al, (slice(ys.min() - 4, ys.max() + 5), slice(xs.min() - 4, xs.max() + 5)), 'title', w=1100)
