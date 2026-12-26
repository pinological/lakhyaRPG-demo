"""The Himalaya north of Kathmandu as one 360 degree strip for the sky shader (src/game/himal.js): real heights, real snow and rock.
Heights: Copernicus DEM, 30 m where the great peaks are and 90 m around them. Snow, rock and forest: Sentinel-2 pictures of clear November days, 20 m a pixel,
with the light of that day taken out again so the game's own sun, dusk and moon can light them. Every summit is the real one, in its real order. Two liberties:
the range is seen as through a long lens (ZX wide, ZY high, nearly the same, so nothing is pulled into spikes), and from 2.3 km up with the hills nearer than 20 km
left out and the ridges in front sunk by about a kilometre, because Shivapuri and Gosaikunda really hide most of the snows from the old town.
Top half: slope east, slope south, ground (0 forest, .5 bare rock, 1 snow). Bottom half: distance, cover, the grain of the rock and snow.
    python tools/build_himal.py <90 m tiles> <30 m tiles and satellite pictures> [preview.jpg]     -> public/tex/himal.jpg
Contains Copernicus DEM (c) DLR e.V. 2010-2014 and (c) Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
Contains modified Copernicus Sentinel data 2020-2026."""
import numpy as np, os, sys, glob, rasterio
from numba import njit, prange
from rasterio.warp import reproject, Resampling
from rasterio.transform import Affine
from scipy.ndimage import gaussian_filter as blur
from PIL import Image
HOME, EYE, NEAR = (27.704, 85.307), 2.3, 20.
W, H, K, LO, HI, S = 4096, 512, .6, -1., 17., 2 # K: how much more room the north gets
ZX, ZY, MID = 2.65, 3.3, 14. # the lens, and the real bearing that is put due north (Langtang stands just right of it)
KX, KY, C = 111.32 * np.cos(np.radians(HOME[0])), 110.8, .035 # km per degree; km per cell
X0, X1, Y0, Y1 = -110., 125., 5., 128.
NX, NY = int((X1 - X0) / C), int((Y1 - Y0) / C)
ss = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
GRID = Affine(C / KX, 0, HOME[1] + X0 / KX, 0, C / KY, HOME[0] + Y0 / KY) # south row first
def onto(src, tr, crs, how=Resampling.cubic, nod=None): out = np.full((NY, NX), np.nan, 'f4'); reproject(src.astype('f4'), out, src_transform=tr, src_crs=crs, dst_transform=GRID, dst_crs='EPSG:4326', resampling=how, src_nodata=nod, dst_nodata=np.nan, num_threads=6); return out
def heights(coarse, fine):
    Z = np.full((NY, NX), np.nan, 'f4')
    for la in (27, 28):
        with_ = [rasterio.open(f'{coarse}/Copernicus_DSM_COG_30_N{la}_00_E{lo:03d}_00_DEM.tif') for lo in range(84, 87)]; a = onto(np.concatenate([w.read(1) for w in with_], 1), with_[0].transform, 'EPSG:4326'); Z = np.where(np.isnan(Z), a, Z)
    F = np.full_like(Z, np.nan)
    for f in glob.glob(fine + '/Copernicus_DSM_COG_10_*.tif'):
        with rasterio.open(f) as w: a = onto(w.read(1), w.transform, 'EPSG:4326'); F = np.where(np.isnan(F), a, F)
    Z = np.where(np.isnan(F), Z, F); bad = np.isnan(Z); Z[bad] = 0; m = blur((~bad).astype('f4'), 2); return np.where(bad, blur(Z, 2) / np.maximum(m, .05) * (m > .05), Z)
def picture(fine): # red, green, blue and short-wave infrared, on the same grid
    out = np.full((4, NY, NX), np.nan, 'f4'); sun = np.zeros((2, NY, NX), 'f4')
    for t in ('45RUM', '45RVM', '45RVL'):
        d = np.load(f'{fine}/sat_{t}.npz'); b = d['b']; tr = Affine(20, 0, float(d['x0']), 0, -20, float(d['y0'])); new = None
        for i in range(4):
            a = b[i].astype('f4'); a = np.where(a == 0, -1, np.maximum((a + float(d['off'])) / 10000, .001)); r = onto(a, tr, f"EPSG:{int(d['epsg'])}", Resampling.bilinear, -1); new = np.isnan(out[i]) & ~np.isnan(r) if new is None else new; out[i][new] = r[new]
        sun[0][new], sun[1][new] = d['sun']
    return out, sun
@njit(fastmath=True, cache=True)
def at(Z, x, y):
    fx, fy = (x - X0) / C, (y - Y0) / C; i, j = int(fx), int(fy)
    if fx < 0 or fy < 0 or i >= Z.shape[1] - 1 or j >= Z.shape[0] - 1: return 0.
    u, v = fx - i, fy - j; return (Z[j, i] * (1 - u) + Z[j, i + 1] * u) * (1 - v) + (Z[j + 1, i] * (1 - u) + Z[j + 1, i + 1] * u) * v
@njit(parallel=True, fastmath=True, cache=True)
def march(Z, L, A, hh): # out from the town along every bearing; each height above the horizon keeps the first ground it meets
    n = len(A); out = np.zeros((hh, n, 6), np.float32)
    for c in prange(n):
        a = A[c]; back = min(1., max(0., abs(a) - 2.0)); low = 1 - back ** 2 * (3 - 2 * back); r = np.radians(MID) + a / ZX; s, q = np.sin(r), np.cos(r); row = hh - 1; d = NEAR; pd, pe = d, -99.
        while d < 126 and row >= 0:
            z = at(Z, s * d, q * d) / 1000; h = min(1., max(0., (d - 44) / 14)); e = np.degrees(np.arctan((z - 1.25 * (1 - h * h * (3 - 2 * h)) - EYE - d * d / 12742 * .87) / d)) * ZY * low if z > 0 else -99.
            while row >= 0:
                el = HI - (row + .5) / hh * (HI - LO)
                if el > e: break
                t = 1. if pe < -90 or e <= pe else min(1., max(0., (el - pe) / (e - pe))); g = pd + (d - pd) * t; x, y = s * g, q * g
                gx, gy = at(L[0], x, y), at(L[1], x, y); k = ZY / ZX; nx, ny = -gx * k, -gy * k; l = np.sqrt(nx * nx + ny * ny + 1); w = a - r; cw, sw = np.cos(w), np.sin(w) # turned with the lens, so that the game's sun falls on it rightly
                out[row, c, 0] = (nx * cw + ny * sw) / l; out[row, c, 1] = -(-nx * sw + ny * cw) / l; out[row, c, 2] = at(L[2], x, y); out[row, c, 3] = min(1., max(0., (g - 5) / 100)) ** .6; out[row, c, 4] = at(L[3], x, y); out[row, c, 5] = 1; row -= 1
            pd, pe = d, max(e, pe) if e > -90 else pe; d += .02 + d * .0003
    return out
def bearings(n):
    u = (np.arange(n) + .5) / n * 2 * np.pi - np.pi; a = u.copy() # bearing from north, east positive: u = a + K sin a
    for _ in range(40): a -= (a + K * np.sin(a) - u) / (1 + K * np.cos(a))
    return a
def main():
    Z = heights(sys.argv[1], sys.argv[2]); gy, gx = np.gradient(Z, C * 1000); slope = 1 - 1 / np.sqrt(1 + gx * gx + gy * gy); b1, b2 = blur(Z, 2), blur(Z, 9); hollow = np.clip((b1 - Z) / 22 + (b2 - b1) / 60, -1.5, 1.5)
    # where there is no picture: snow by height, slope and hollow
    guess = np.maximum(ss(Z, 4500, 4900) * (1 - ss(slope, .27 + .1 * np.clip(hollow, 0, 1), .47)), ss(Z, 5200, 6300) * (1 - ss(slope, .40, .58))); land0 = .5 * np.maximum(ss(Z, 2900, 4300), ss(slope, .32, .45) * ss(Z, 2400, 3000)); land0 = land0 + guess * (1 - land0); grain0 = np.clip(.6 - .25 * hollow, 0, 1); del b1, b2
    (R, G, B, I), (az, el) = picture(sys.argv[2]); have = ~np.isnan(R); R, G, B, I = [np.nan_to_num(q, nan=.05) for q in (R, G, B, I)]
    ndsi = (G - I) / (G + I + 1e-3); snow = ss(ndsi, .25, .6) * ss(G, .07, .16) * ss(Z, 3700, 4200); lum = .35 * R + .45 * G + .2 * B
    a, e = np.radians(az), np.radians(el); l = np.sqrt(1 + gx * gx + gy * gy); ci = (-gx * np.sin(a) * np.cos(e) - gy * np.cos(a) * np.cos(e) + np.sin(e)) / l; own = np.clip(lum * (np.sin(e) + .28) / (np.maximum(ci, 0) + .28), .004, 1.4) # the light of that morning taken out
    tone = np.log(own); mean = blur(tone, 14); dark = ss(ci, .3, .02); grain = np.clip(.6 + .42 * (tone - mean) * (1 - .6 * dark) - .16 * hollow, 0, 1)
    rock = np.maximum(ss(own, .055, .13), ss(Z, 3900, 4500)); land = .5 * rock; land = land + snow * (1 - land); m = blur(have.astype('f4'), 25); m = ss(m, .5, .98); land = land * m + land0 * (1 - m); grain = grain * m + grain0 * (1 - m)
    L = np.stack([gx, gy, land, grain]).astype('f4'); del R, G, B, I, lum, own, tone, mean, dark
    n, hh = W * S, H * S; N = march(Z, L, bearings(n), hh); N[..., :2] = np.clip(N[..., :2] * .5 + .5, 0, 1); N[..., :2][N[..., 5] == 0] = 0
    N = N.reshape(H, S, W, S, 6).mean((1, 3)); cov = N[..., 5:6]; full = np.where(cov > 0, N[..., :5] / np.maximum(cov, 1e-4), np.nan)
    for i in range(H - 2, -1, -1): full[i] = np.where(np.isnan(full[i]), full[i + 1] * .8 + np.array([.5, .5, .9, .8, .6]) * .2, full[i]) # the crest's values carried a little way up into the sky, so edges do not darken
    full = np.nan_to_num(full, nan=.5); out = np.concatenate([full[..., :3], np.concatenate([full[..., 3:4], cov, full[..., 4:5]], 2)], 0); f = 'public/tex/himal.jpg'; Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype('u1')).save(f, quality=86, subsampling=0, optimize=True); print(os.path.getsize(f), 'bytes') # full colour detail: this is data, and halving it is what makes mountains look soft
    a = np.degrees(bearings(W))
    for k, la, lo in (('Ganesh Himal', 28.391, 85.129), ('Langtang Lirung', 28.256, 85.517), ('Dorje Lakpa', 28.174, 85.779), ('Gaurishankar', 27.967, 86.336)):
        r = np.degrees(np.arctan2((lo - HOME[1]) * KX, (la - HOME[0]) * KY)); q = (r - MID) * ZX; i = np.argmin(abs(a - q)); print(f'{k}: really {r:.0f} deg, drawn at {q:.0f} deg, skyline there {HI - (np.argmax(cov[:, i, 0] > .5) + .5) / H * (HI - LO):.1f} deg high')
    if len(sys.argv) > 3: # a quick look at a clear morning, 110 degrees wide
        nx, nz = full[..., 0] * 2 - 1, full[..., 1] * 2 - 1; ny = np.sqrt(np.maximum(1 - nx ** 2 - nz ** 2, .02)); lit = np.clip(nx * .62 + ny * .58 + nz * .52, 0, 1)[..., None]; g, q = full[..., 2:3], full[..., 4:5]; v = lambda *c: np.array(c); wood, stone, white = v(.05, .085, .045) * (.5 + q), v(.27, .24, .22) * (.25 + 1.3 * q), v(.95, .97, 1) * (.72 + .4 * q); col = np.where(g < .5, wood + (stone - wood) * g * 2, stone + (white - stone) * ss(g, .55, .92))
        c = col * (lit * 1.05 + v(.12, .19, .33)); f = full[..., 3:4]; c = c + (v(.5, .66, .86) - c) * f * .3; c = c * cov + v(.32, .52, .85) * (1 - cov); i = np.abs(a) < 55; Image.fromarray((np.clip(c[:, i], 0, 1) ** (1 / 2.2) * 255).astype('u1')).save(sys.argv[3], quality=92)
if __name__ == '__main__': main()
