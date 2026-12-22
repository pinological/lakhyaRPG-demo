import cv2,numpy as np,glob
g=lambda k:cv2.imread(glob.glob(f'out/*_{k}.png')[0],cv2.IMREAD_UNCHANGED)
def e8(a): return (a/257).round().astype(np.uint8) if a.dtype==np.uint16 else a
al=e8(g('baseColor'))[...,:3]; n=e8(g('normal'))[...,:3]; h=cv2.imread('hp_normal.png').astype(int); on=np.abs(h-[255,128,128]).sum(2)>25
dg=lambda c:np.corrcoef(n[...,c][on].astype(float),h[...,c][on])[0,1]; print('normal agreement g,r',round(dg(1),2),round(dg(2),2))
if dg(1)<0: n=n.copy(); n[...,1]=255-n[...,1]
one=lambda k:e8(g(k)) if g(k).ndim==2 else e8(g(k))[...,0]
cv2.imwrite('albedo.png',al); cv2.imwrite('normal.png',n); ao=one('ambientOcclusion'); cv2.imwrite('orm.png',np.dstack([one('metallic'),one('roughness'),ao])); print(al.shape,al[on].mean(0).round(),one('roughness')[on].mean().round(),one('metallic')[on].mean().round())
try:
    m=cv2.imread('m/k_eye.png',0); em=cv2.GaussianBlur(m,(0,0),1.2)[...,None]/255.*al; cv2.imwrite('emissive.png',em.clip(0,255).astype(np.uint8))
except Exception as x: print(x)
