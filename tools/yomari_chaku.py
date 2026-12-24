# lays the chaku over the TextureCraft dough: the mouth of the Yomari and what runs out of it
import sys,numpy as np
from PIL import Image,ImageFilter
src,out,png,rim=sys.argv[1],sys.argv[2],sys.argv[3],float(sys.argv[4]); N=256
a=np.asarray(Image.open(src).convert('RGB').resize((N,N)),float); a=np.clip((a-a.mean((0,1)))*2.2+[243,232,208],0,255)
rng=np.random.default_rng(3); y,x=np.mgrid[0:N,0:N]; v=1-(y+.5)/N; u=(x+.5)/N
low=rim-.045+.018*np.sin(u*2*np.pi*5+1)
for c,w,d in ((.167,.1,.42),(.31,.045,.22),(.5,.07,.32),(.66,.045,.16),(.84,.065,.27)):
    k=np.clip(1-(np.minimum(abs(u-c),1-abs(u-c))/w)**2,0,1); low=np.minimum(low,rim-.03-d*np.sqrt(k))
m=(v>low).astype(float); m=np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2)),float)/255
halo=np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.GaussianBlur(7)),float)/255
g=np.asarray(Image.fromarray(rng.integers(0,255,(40,40),'uint8')).resize((N,N),3),float)/255
brown=np.array([92,40,14])[None,None]*(.75+.6*g[...,None]); a=a*(1-.35*halo[...,None])+np.array([196,128,62])*.35*halo[...,None]; a=a*(1-m[...,None])+brown*m[...,None]
im=Image.fromarray(np.clip(a,0,255).astype('uint8')); im.save(png); im.save(out,quality=88)
