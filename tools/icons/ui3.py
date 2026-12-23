# Cuts the title, the button sheet and the small-button sheet out of their magenta. python -I tools/icons/ui3.py
# Prompts: docs/ui-prompts-3.md. The game draws the glow and the moving light itself.
import numpy as np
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

c, al = keyed(load('title')); ys, xs = np.where(al > .05); save(c, al, (slice(ys.min() - 4, ys.max() + 5), slice(xs.min() - 4, xs.max() + 5)), 'title', w=1100)

# the light behind the title, baked so that a phone only has to turn and fade two pictures
t = Image.open('public/ui/title.webp').convert('RGBA'); PAD = 130
al = np.zeros((t.height + PAD * 2, t.width + PAD * 2)); al[PAD:-PAD, PAD:-PAD] = np.asarray(t)[..., 3] / 255
wide, tight = nd.gaussian_filter(al, 46), nd.gaussian_filter(al, 14)
a = np.clip(wide * .85 + tight * .7, 0, 1); k = np.clip(tight * 1.3, 0, 1)[..., None]
rgb = np.array([255, 84, 20.]) * (1 - k) + np.array([255, 190, 80.]) * k
Image.fromarray(np.dstack([rgb, a * 255]).astype('uint8'), 'RGBA').resize((680, round(680 * a.shape[0] / a.shape[1])), Image.LANCZOS).save('public/ui/title-glow.webp', quality=82)
N = 640; y, x = (np.mgrid[0:N, 0:N] - (N - 1) / 2) / (N / 2); r = np.hypot(x, y); th = np.arctan2(y, x); rng = np.random.default_rng(7); ray = np.zeros_like(r)
for c, w, s in zip(np.linspace(-np.pi, np.pi, 17)[:-1] + rng.uniform(-.14, .14, 16), rng.uniform(.035, .11, 16), rng.uniform(.35, 1, 16)):
    d = np.angle(np.exp(1j * (th - c))); ray = np.maximum(ray, s * np.exp(-(d / w) ** 2))
fade = np.clip((1 - r) / .7, 0, 1) ** 1.5 * np.clip(r / .12, 0, 1)
Image.fromarray(np.dstack([np.full(r.shape, 255), 190 + 55 * (1 - r).clip(0, 1), 95 + 100 * (1 - r).clip(0, 1), ray * fade * 235]).astype('uint8'), 'RGBA').save('public/ui/title-rays.webp', quality=80)
print('glow and rays')
