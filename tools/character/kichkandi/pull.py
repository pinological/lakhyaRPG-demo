import cv2,numpy as np,glob
g=lambda k:cv2.imread(glob.glob(f'out/*_{k}.png')[0],cv2.IMREAD_UNCHANGED)
def e8(a): return (a/257).round().astype(np.uint8) if a.dtype==np.uint16 else a
one=lambda k:e8(g(k)) if g(k).ndim==2 else e8(g(k))[...,0]
al=e8(g('baseColor'))[...,:3]; cv2.imwrite('albedo.png',al); r=lambda k:cv2.imread(f'm/k_{k}.png',0).astype(np.float32)/255
# relief: painted folds at half strength on cloth, real strands on hair, and the weave from TextureCraft
def vec(n): return n[...,:3].astype(np.float32)/127.5-1
t=vec(e8(g('normal'))); o=vec(cv2.imread('nrm0.png')); h=r('hair')[...,None]; st=cv2.GaussianBlur(r('tips')-r('roots'),(0,0),2.0)*70; hn=np.dstack([np.ones_like(st),cv2.Sobel(st,cv2.CV_32F,0,1)*.008,-cv2.Sobel(st,cv2.CV_32F,1,0)*.008])
k=o*(1-h)*np.array([1,.6,.6],np.float32)+hn*h; n=np.dstack([np.maximum(t[...,0]*np.maximum(k[...,0],.3),.2),t[...,1]*.5+k[...,1],t[...,2]*.5+k[...,2]]); n/=np.linalg.norm(n,axis=2,keepdims=True); cv2.imwrite('normal.png',((n+1)*127.5).clip(0,255).astype(np.uint8))
ao=cv2.resize(cv2.imread('hp_ao.png',0),al.shape[:2]).astype(np.float32)/255; cv2.imwrite('orm.png',np.dstack([one('metallic'),one('roughness'),((.25+.75*ao)*255).astype(np.uint8)])); print(al.shape,al.mean((0,1)).round())
