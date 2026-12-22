"""Downloads the CC0 textures used by the sandbox from Poly Haven."""
import json,urllib.request as u,os,concurrent.futures as cf
H={'User-Agent':'asset-fetch/1.0'}
def get(x): return u.urlopen(u.Request(x,headers=H),timeout=60).read()
R=os.path.join(os.path.dirname(__file__),'..','public')
T={'ground':'worn_brick_floor','brick':'red_brick','roof':'clay_roof_tiles','wood':'dark_wood','stone':'stone_tiles_02','plaster':'castle_brick_02_red'}
def tex(k,n):
    f=json.loads(get(f'https://api.polyhaven.com/files/{n}'))
    for a,b in(('Diffuse','diff'),('nor_gl','nor'),('arm','arm')):
        if a in f: open(f'{R}/tex/{k}_{b}.jpg','wb').write(get(f[a]['2k' if k=='ground' else '1k']['jpg']['url']))
        else: print('missing',n,a,list(f))
    return k,n
with cf.ThreadPoolExecutor(6) as e:
    fs=[e.submit(tex,*i) for i in T.items()]
    for f in fs: print(f.result())
