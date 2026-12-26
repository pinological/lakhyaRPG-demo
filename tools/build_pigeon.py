# Turns the pigeon ("Low-poly pigeon" by TenderMeatPopsicle, CC BY 4.0, https://sketchfab.com/3d-models/low-poly-pigeon-1707cf074a7e45fbbf621a886b4fb74e)
# into src/game/pigeon_data.js and public/tex/pigeon.webp. Usage: python tools/build_pigeon.py <folder with scene.gltf, scene.bin and textures/>
import base64, os, sys
import numpy as np
from PIL import Image
src, root = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
b = open(src + '/scene.bin', 'rb').read()
I = np.frombuffer(b, '<u4', 1038, 0); UV = np.frombuffer(b, '<f4', 400, 4152).reshape(-1, 2); P = np.frombuffer(b, '<f4', 600, 5752).reshape(-1, 3); N = np.frombuffer(b, '<f4', 600, 5752 + 2400).reshape(-1, 3)
turn = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)  # the file is z up and looks along -y; the game is y up and looks along +z
pos, nor = turn(P) * .0035, turn(N)                          # a third of a metre from beak to tail
pos[:, 1] -= pos[:, 1].min()
# loose pieces: body, two wings, two legs. The wings are the two that reach out furthest
_, inv = np.unique(np.round(P, 2), axis=0, return_inverse=True); inv = inv.ravel(); up = list(range(inv.max() + 1))
def top(a):
    while up[a] != a: a = up[a]
    return a
for a, c, d in inv[I].reshape(-1, 3): up[top(a)] = top(c); up[top(c)] = top(d)
piece = np.array([top(i) for i in inv]); wing = np.zeros(len(P), np.int8)
for k in np.unique(piece):
    x = P[piece == k, 0]; z = P[piece == k, 2]
    if np.abs(x).min() > 6 and z.min() > 10: wing[piece == k] = 1 if x.mean() > 0 else -1
assert (wing == 1).sum() == (wing == -1).sum() > 0
q = np.round(pos / .4 * 32767).astype('<i2'); assert np.abs(pos).max() < .4
enc = lambda a: base64.b64encode(a.tobytes()).decode()
w = wing != 0; print('verts', len(P), 'wing', w.sum(), 'wing box', pos[wing == 1].min(0), pos[wing == 1].max(0), 'all', pos.min(0), pos.max(0))
open(root + '/src/game/pigeon_data.js', 'w', newline='\n').write('// written by tools/build_pigeon.py: "Low-poly pigeon" by TenderMeatPopsicle, CC BY 4.0\nexport const P = \'%s\',\n  N = \'%s\',\n  U = \'%s\',\n  W = \'%s\',\n  I = \'%s\';\n' % (enc(q), enc(np.round(nor * 127).astype('i1')), enc(np.round(np.stack([UV[:, 0], 1 - UV[:, 1]], 1) * 65535).astype('<u2')), enc(wing), enc(I.astype('u1'))))
# the picture: colours spread into the black around them, so no dark seams show from far away
im = np.array(Image.open(src + '/textures/pigeon_texture_baseColor.png').convert('RGB')).astype(float); have = im.sum(2) > 24
for _ in range(14):
    s = np.zeros_like(im); n = np.zeros(have.shape)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1): m = np.roll(have, (dy, dx), (0, 1)); s += np.roll(im, (dy, dx), (0, 1)) * m[..., None]; n += m
    new = ~have & (n > 0); im[new] = s[new] / n[new][:, None]; have |= new
Image.fromarray(im.astype('uint8')).save(root + '/public/tex/pigeon.webp', quality=90)
