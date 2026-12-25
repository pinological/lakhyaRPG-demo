"""The Himalaya as seen from Kathmandu, as one 360 degree strip for the sky shader (src/game/sky.js).
The big peaks stand at their true compass bearing and distance; the ground between them is made up (ridged noise), and heights are
stretched so they rise over the rooftops. No photograph and no downloaded data. Top half: slope east, slope south, snow. Bottom half: distance, cover, crevices.
    python tools/build_himal.py      -> public/tex/himal.webp"""
import numpy as np, os
from multiprocessing import Pool
from PIL import Image
HOME = (27.704, 85.307)
PEAKS = {'Manaslu': (28.550, 84.560, 8.163), 'Himalchuli': (28.436, 84.640, 7.893), 'Ganesh Himal': (28.391, 85.129, 7.422), 'Ganesh II': (28.375, 85.057, 7.118), 'Ganesh IV': (28.345, 85.09, 7.104), 'Langtang Lirung': (28.256, 85.517, 7.227), 'Shishapangma': (28.353, 85.779, 8.027), 'Dorje Lakpa': (28.174, 85.779, 6.966), 'Langshisa': (28.20, 85.70, 6.42), 'Phurbi Chachu': (28.165, 85.87, 6.637), 'Choba Bhamare': (28.02, 86.02, 5.93), 'Gaurishankar': (27.967, 86.336, 7.134), 'Melungtse': (27.974, 86.432, 7.181), 'Numbur': (27.74, 86.57, 6.958), 'Karyolung': (27.68, 86.60, 6.511), 'Cho Oyu': (28.094, 86.661, 8.188), 'Yangra side': (28.39, 85.21, 6.60), 'Gangchenpo': (28.17, 85.63, 6.387), 'Naya Kanga': (28.17, 85.56, 5.863)}
km = lambda la, lo: ((lo - HOME[1]) * 111.32 * np.cos(np.radians(HOME[0])), (la - HOME[0]) * 110.8)
W, H, K, LO, HI, S = 3072, 448, .6, -1.5, 25., 2 # K: how much more room the north gets
rng = np.random.default_rng(5); PERM = rng.random((512, 512, 2)) * 2 - 1; PERM /= np.linalg.norm(PERM, axis=2, keepdims=True); PERM = PERM.astype('f4')
def noise(x, y):
    i, j = np.floor(x).astype('i4'), np.floor(y).astype('i4'); u, v = (x - i).astype('f4'), (y - j).astype('f4'); s, t = u * u * u * (u * (u * 6 - 15) + 10), v * v * v * (v * (v * 6 - 15) + 10)
    g = lambda a, b: (lambda q: q[..., 0] * (u - a) + q[..., 1] * (v - b))(PERM[(j + b) & 511, (i + a) & 511])
    n0 = g(0, 0) * (1 - s) + g(1, 0) * s; return (n0 * (1 - t) + (g(0, 1) * (1 - s) + g(1, 1) * s) * t) * 1.5
def ridged(x, y, n, f=1.): # sharp crests; every finer layer is strongest where the one before is high, as on eroded rock
    a, w, out, tot = 1., 1., 0., 0.
    for k in range(n): r = (1 - np.abs(noise(x * f + 17.3 * k, y * f - 9.1 * k))) ** 2; out = out + r * w * a; tot += a; w = np.clip(r * 1.6, 0, 1); f *= 2.07; a *= .52
    return out / tot
def soft(a, b, k=.25): h = np.clip(.5 + .5 * (a - b) / k, 0, 1); return b + (a - b) * h + k * h * (1 - h)
def land(x, y):
    d = np.hypot(x, y); wx, wy = noise(x * .06, y * .06) * 5, noise(x * .06 + 40, y * .06) * 5; north = y + .30 * x # the range runs west-north-west to east-south-east
    hills = 1.3 + np.clip((d - 7) / 9, 0, 1) * (.35 + 1.15 * ridged((x + wx) * .075, (y + wy) * .075, 7))
    up = np.clip((north - 22) / 48, 0, 1); base = hills + up ** 1.3 * (1.4 + 2.3 * ridged((x + wx) * .05 + 5, (y + wy) * .05, 9)); base = base + np.clip((north - 62) / 14, 0, 1) * .5
    for la, lo, h in PEAKS.values():
        px, py = km(la, lo); u, v = x - px, y - py; r = np.hypot(u, v); near = r < 19
        if not near.any(): continue
        R, A, X, Y = r[near], np.arctan2(v, u)[near], x[near], y[near]; q = rng2(la + lo); w = noise(X * .16, Y * .16) * 1.6; arms = .55 * np.cos(A * 3 + q * 6 + w) + .3 * np.cos(A * 5 + q * 11 + w * 1.4) # three to five long ridges run down from every summit
        cone = h - (.30 + .06 * q) * R ** .97 * (1 - .42 * arms) + (ridged(X * .17 + 9 * q, Y * .17, 6) - .6) * np.clip(R / 5, 0, 1) * 1.35 + (ridged(X * .7, Y * .7, 4) - .6) * np.clip(R / 2, 0, 1) * .16; b = base[near]; base[near] = soft(cone, b, .25)
    return base
def rng2(s): return np.sin(s * 91.7) * .5 + .5
def bearings(n):
    u = (np.arange(n) + .5) / n * 2 * np.pi - np.pi; a = u.copy() # bearing from north, east positive: u = a + K sin a
    for _ in range(40): a -= (a + K * np.sin(a) - u) / (1 + K * np.cos(a))
    return a
def strip(job): # some columns of the picture: march out from the town, and keep the first ground seen at every height above the horizon
    c, w, n, hh = job; A = bearings(n)[c:c + w, None]; d = np.geomspace(5, 128, 1500); el = HI - (np.arange(hh) + .5) / hh * (HI - LO); z = land(np.sin(A) * d, np.cos(A) * d)
    far = np.clip((d - 14) / 44, 0, 1); far = far * far * (3 - 2 * far); ang = np.degrees(np.arctan((z - 1.38 - d * d / 12742 * .87) / d)) * (1.25 + 2.55 * far) # nearer hills are kept low, or they would hide the snows (as Shivapuri does in the real city)
    top = np.maximum.accumulate(ang, axis=1); k = np.stack([np.searchsorted(t, el) for t in top], 1); ok = k < len(d); r = d[np.minimum(k, len(d) - 1)]; out = np.zeros((hh, w, 6), 'f4'); i, j = np.nonzero(ok); r = r[i, j]; a = A[j, 0]; x, y = np.sin(a) * r, np.cos(a) * r
    e, big, s = .09, .5, .95; z = land(x, y); zx, zy = (land(x + e, y) - z) / e, (land(x, y + e) - z) / e; mean = (land(x + big, y) + land(x - big, y) + land(x, y + big) + land(x, y - big)) / 4; nx, ny = -zx * s, -zy * s; l = np.sqrt(nx * nx + ny * ny + 1); steep = np.hypot(zx, zy)
    snow = np.clip((z - 4.75 - .9 * noise(x * .8, y * .8)) / .55, 0, 1) * np.clip(1.25 - (steep - 1.05) / .85, .12, 1)
    out[i, j] = np.stack([nx / l * .5 + .5, -ny / l * .5 + .5, snow, np.clip((r - 5) / 100, 0, 1) ** .6, np.clip(.62 + (z - mean) * 1.5, 0, 1), np.ones_like(r)], 1); return out
def main():
    n, hh = W * S, H * S
    with Pool(6) as p: N = np.concatenate(p.map(strip, [(c, 96, n, hh) for c in range(0, n, 96)], chunksize=1), 1)
    N = N.reshape(H, S, W, S, 6).mean((1, 3)); cov = N[..., 5:6]; full = np.where(cov > 0, N[..., :5] / np.maximum(cov, 1e-4), np.nan)
    for i in range(H - 2, -1, -1): full[i] = np.where(np.isnan(full[i]), full[i + 1] * .8 + np.array([.5, .5, .6, .8, .5]) * .2, full[i]) # carry the crest's values a little way up into the sky, so edges do not darken, then settle: streaks there would show through the compression
    full = np.nan_to_num(full, nan=.5); out = np.concatenate([full[..., :3], np.concatenate([full[..., 3:4], cov, full[..., 4:5]], 2)], 0); Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype('u1')).save('public/tex/himal.webp', quality=90, method=6); print(os.path.getsize('public/tex/himal.webp'), 'bytes')
    for k, (la, lo, h) in PEAKS.items(): x, y = km(la, lo); print(f'{k}: {np.degrees(np.arctan2(x, y)):.0f} deg, {np.hypot(x, y):.0f} km')
if __name__ == '__main__': main()
