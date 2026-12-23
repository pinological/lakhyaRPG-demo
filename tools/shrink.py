"""Small copies of the textures for the light build and for phones, at the sizes src/game/lite.js would have shrunk them to anyway.
Run after any texture changes:  python tools/shrink.py"""
import os, re, glob
from PIL import Image
CHAR = 'khyah|kichkandi|masan|banjhankrini|jakari|kali'
SMALL = [(r'_sky$', 2048), (rf'^(lakhya_(albedo|normal)|({CHAR})_albedo|\w+_diff)$', 1024), (rf'^({CHAR})_(emissive|orm)$', 256), (r'.', 512)]  # keep in step with lite.js
os.makedirs('public/tex/s', exist_ok=True); a = b = 0
for f in sorted(glob.glob('public/tex/*.jpg')):
    n = os.path.basename(f)[:-4]; most = next(s for r, s in SMALL if re.search(r, n)); im = Image.open(f).convert('RGB'); k = min(1, most / im.width)
    if k < 1: im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    out = f'public/tex/s/{n}.webp'; im.save(out, 'WEBP', quality=92 if re.search(r'_(normal|nor)$', n) else 86, method=6); a += os.path.getsize(f); b += os.path.getsize(out)
print(f'{a / 1048576:.1f} MB of textures, {b / 1048576:.1f} MB small copies')
