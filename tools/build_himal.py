"""The Himalaya north of Kathmandu, from real height data, as one 360 degree strip for the sky shader (src/game/himal.js).
Ground: Copernicus DEM GLO-90, tiles N27-N28, E083-E087. Every summit and ridge is the real one, in its real order from west to east. Two liberties:
the range is seen as through a long lens (ZX wide, ZY high, nearly the same, so nothing is pulled into spikes), and from 2.3 km up with the hills nearer
than 20 km left out, and the ridges in front of the
snows sunk by about a kilometre, because Shivapuri and Gosaikunda really hide most of them from the old town. Snow lies by slope and hollow, not by height alone.
Top half: slope east, slope south, ground (0 forest, .5 bare rock, 1 snow). Bottom half: distance, cover, hollows.
    python tools/build_himal.py <folder with the DEM tiles> [preview.jpg]     -> public/tex/himal.webp
Contains Copernicus DEM (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved."""
import numpy as np, os, sys, rasterio
from numba import njit, prange
from scipy.ndimage import gaussian_filter as blur, zoom
from PIL import Image
HOME, EYE, NEAR = (27.704, 85.307), 2.3, 20.
W, H, K, LO, HI, S = 4096, 448, .6, -1., 17., 2 # K: how much more room the north gets
ZX, ZY, MID = 2.65, 3.3, 14. # the lens, and the real bearing that is put due north (Langtang stands just right of it)
KX, KY, C = 111.32 * np.cos(np.radians(HOME[0])), 110.8, .06 # km per degree; km per cell
X0, X1, Y0, Y1 = -140., 135., -28., 140.
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def ground(folder):
    rows = []
    for la in (28, 27): rows.append(np.concatenate([rasterio.open(f'{folder}/Copernicus_DSM_COG_30_N{la}_00_E{lo:03d}_00_DEM.tif').read(1).astype('f4') for lo in range(83, 88)], 1))
    return np.concatenate(rows, 0) # north up, 1200 cells to a degree
def fractal(shape, cell, rng, n=4):
    out = np.zeros(shape, 'f4'); a, tot = 1., 0.
    for k in range(n):
        s = max(2, int(cell / 2 ** k)); g = rng.random((shape[0] // s + 3, shape[1] // s + 3)).astype('f4'); z = zoom(g, s, order=1 if s > 24 else 2)[:shape[0], :shape[1]]; out += a * z; tot += a; a *= .5
    return out / tot
@njit(parallel=True, fastmath=True, cache=True)
def warp(D, ny, nx): # to a flat grid in km, by Catmull-Rom so that ridges stay sharp and round nowhere
    Z = np.zeros((ny, nx), np.float32)
    def w(t): return (-.5 * t + t * t - .5 * t ** 3, 1 - 2.5 * t * t + 1.5 * t ** 3, .5 * t + 2 * t * t - 1.5 * t ** 3, -.5 * t * t + .5 * t ** 3)
    for j in prange(ny):
        fy = (29. - (HOME[0] + (Y0 + j * C) / KY)) * 1200 - .5; iy = int(np.floor(fy)); wy = w(fy - iy)
        for i in range(nx):
            fx = (HOME[1] + (X0 + i * C) / KX - 83.) * 1200 - .5; ix = int(np.floor(fx)); wx = w(fx - ix); s = 0.
            for a in range(4):
                for b in range(4): s += wy[a] * wx[b] * D[min(max(iy - 1 + a, 0), D.shape[0] - 1), min(max(ix - 1 + b, 0), D.shape[1] - 1)]
            Z[j, i] = s
    return Z
@njit(fastmath=True, cache=True)
def at(Z, x, y):
    fx, fy = (x - X0) / C, (y - Y0) / C; i, j = int(fx), int(fy)
    if fx < 0 or fy < 0 or i >= Z.shape[1] - 1 or j >= Z.shape[0] - 1: return 0.
    u, v = fx - i, fy - j; return (Z[j, i] * (1 - u) + Z[j, i + 1] * u) * (1 - v) + (Z[j + 1, i] * (1 - u) + Z[j + 1, i + 1] * u) * v
@njit(parallel=True, fastmath=True, cache=True)
def march(Z, L, A, hh): # out from the town along every bearing; each height above the horizon keeps the first ground it meets
    n = len(A); out = np.zeros((hh, n, 6), np.float32)
    for c in prange(n):
        a = A[c]; back = max(0., abs(a) - 2.0) / 1.0; low = 1 - min(1., back) ** 2 * (3 - 2 * min(1., back)); r = np.radians(MID) + a / ZX; s, q = np.sin(r), np.cos(r); row = hh - 1; d = NEAR; pd, pe = d, -99.
        while d < 138 and row >= 0:
            z = at(Z, s * d, q * d) / 1000; h = min(1., max(0., (d - 44) / 14)); e = np.degrees(np.arctan((z - 1.25 * (1 - h * h * (3 - 2 * h)) - EYE - d * d / 12742 * .87) / d)) * ZY * low if z > 0 else -99.
            while row >= 0:
                el = HI - (row + .5) / hh * (HI - LO)
                if el > e: break
                t = 1. if pe < -90 or e <= pe else min(1., max(0., (el - pe) / (e - pe))); g = pd + (d - pd) * t; x, y = s * g, q * g
                gx, gy = at(L[0], x, y), at(L[1], x, y); k = ZY / ZX; nx, ny = -gx * k, -gy * k; l = np.sqrt(nx * nx + ny * ny + 1); w = a - r; cw, sw = np.cos(w), np.sin(w) # turned with the lens, so that the game's sun falls on it rightly
                out[row, c, 0] = (nx * cw + ny * sw) / l; out[row, c, 1] = -(-nx * sw + ny * cw) / l; out[row, c, 2] = at(L[2], x, y); out[row, c, 3] = min(1., max(0., (g - 5) / 100)) ** .6; out[row, c, 4] = at(L[3], x, y); out[row, c, 5] = 1; row -= 1
            pd, pe = d, max(e, pe) if e > -90 else pe; d += .03 + d * .0006
    return out
def bearings(n):
    u = (np.arange(n) + .5) / n * 2 * np.pi - np.pi; a = u.copy() # bearing from north, east positive: u = a + K sin a
    for _ in range(40): a -= (a + K * np.sin(a) - u) / (1 + K * np.cos(a))
    return a
def main():
    rng = np.random.default_rng(5); Z = warp(ground(sys.argv[1]), int((Y1 - Y0) / C), int((X1 - X0) / C)); gy, gx = np.gradient(Z, C * 1000); steep = np.hypot(gx, gy)
    # what 90 m data is too coarse for: small ribs and gullies, only where the ground is steep and high
    f = fractal(Z.shape, 7, rng, 3); f = 1 - np.abs(f - blur(f, 5)) * 9; Z = Z + np.clip(f, -1, 1) * 34 * ss(steep, .35, 1.) * ss(Z, 2800, 4400); gy, gx = np.gradient(Z, C * 1000)
    slope = 1 - 1 / np.sqrt(1 + gx * gx + gy * gy); b1, b2 = blur(Z, 1.2), blur(Z, 5); hollow = np.clip((b1 - Z) / 25 + (b2 - b1) / 60, -1.5, 1.5); n1 = fractal(Z.shape, 60, rng)
    line = 4150 + 600 * (n1 - .5) - 250 * np.clip(hollow, 0, 1)
    snow = ss(Z, line, line + 350) * (1 - ss(slope, .27 + .1 * np.clip(hollow, 0, 1), .47)) * np.clip(1 + .7 * hollow, 0, 1) * np.clip(1 + 1.2 * np.minimum(hollow, 0), .1, 1)
    snow = np.maximum(snow, ss(Z, 5000, 6200) * (1 - ss(slope, .40, .58)) * .95); land = .5 * np.maximum(ss(Z, 2900, 4300), ss(slope, .32, .45) * ss(Z, 2400, 3000)); land = land + snow * (1 - land)
    L = np.stack([gx, gy, land, np.clip(.62 - .3 * hollow, 0, 1)]).astype('f4'); del b1, b2, n1, line, f
    n, hh = W * S, H * S; N = march(Z, L, bearings(n), hh); N[..., :2] = np.clip(N[..., :2] * .5 + .5, 0, 1); N[..., :2][N[..., 5] == 0] = 0
    N = N.reshape(H, S, W, S, 6).mean((1, 3)); cov = N[..., 5:6]; full = np.where(cov > 0, N[..., :5] / np.maximum(cov, 1e-4), np.nan)
    for i in range(H - 2, -1, -1): full[i] = np.where(np.isnan(full[i]), full[i + 1] * .8 + np.array([.5, .5, .9, .8, .6]) * .2, full[i]) # the crest's values carried a little way up into the sky, so edges do not darken
    full = np.nan_to_num(full, nan=.5); out = np.concatenate([full[..., :3], np.concatenate([full[..., 3:4], cov, full[..., 4:5]], 2)], 0); Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype('u1')).save('public/tex/himal.webp', quality=90, method=6); print(os.path.getsize('public/tex/himal.webp'), 'bytes')
    a = np.degrees(bearings(W)); top = [HI - (np.argmax(cov[:, i, 0] > .5) + .5) / H * (HI - LO) if cov[:, i, 0].max() > .5 else 0 for i in range(W)]
    for k, la, lo in (('Manaslu', 28.55, 84.56), ('Ganesh Himal', 28.391, 85.129), ('Langtang Lirung', 28.256, 85.517), ('Dorje Lakpa', 28.174, 85.779), ('Gaurishankar', 27.967, 86.336)):
        r = np.degrees(np.arctan2((lo - HOME[1]) * KX, (la - HOME[0]) * KY)); q = (r - MID) * ZX; i = np.argmin(abs(a - q)); print(f'{k}: really {r:.0f} deg, drawn at {q:.0f} deg, skyline there {top[i]:.1f} deg high')
    if len(sys.argv) > 2: # a quick look at noon, 120 degrees wide
        nx, nz = full[..., 0] * 2 - 1, full[..., 1] * 2 - 1; ny = np.sqrt(np.maximum(1 - nx ** 2 - nz ** 2, .02)); lit = np.clip(nx * .37 + ny * .73 + nz * .57, 0, 1)[..., None]; g = full[..., 2:3]; col = np.where(g < .5, np.array([.09, .15, .09]) + (np.array([.32, .29, .28]) - np.array([.09, .15, .09])) * g * 2, np.array([.32, .29, .28]) + (np.array([.95, .97, 1]) - np.array([.32, .29, .28])) * (g * 2 - 1))
        c = col * (lit * 1.0 + np.array([.2, .3, .48]) * full[..., 4:5]); f = full[..., 3:4]; c = c + (np.array([.5, .66, .86]) - c) * f * .5; sky = np.array([.32, .52, .85]); c = c * cov + sky * (1 - cov); i = np.abs(a) < 62; Image.fromarray((np.clip(c[:, i], 0, 1) ** (1 / 2.2) * 255).astype('u1')).save(sys.argv[2], quality=92)
if __name__ == '__main__': main()
