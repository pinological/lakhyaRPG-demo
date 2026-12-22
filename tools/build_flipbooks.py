"""2D fluid sim -> flipbook atlas. Left 8x8: explosion (one shot). Right 8x8: looping flame. R=heat G=smoke density."""
import numpy as np,cv2,sys
from numpy.fft import rfft2,irfft2,fftfreq,rfftfreq
N=192; X,Y=np.meshgrid(np.arange(N,dtype=np.float32),np.arange(N,dtype=np.float32)); kx=rfftfreq(N)[None]*2*np.pi; ky=fftfreq(N)[:,None]*2*np.pi; k2=kx**2+ky**2; k2[0,0]=1
def adv(f,u,v,dt): return cv2.remap(f.astype(np.float32),X-u*dt,Y-v*dt,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT)
def proj(u,v,div=None):
    U,W=rfft2(u),rfft2(v); d=1j*(kx*U+ky*W)
    if div is not None: d=d-rfft2(div)
    p=-d/k2; p[0,0]=0; return (irfft2(U-1j*kx*p,s=(N,N))).astype(np.float32),(irfft2(W-1j*ky*p,s=(N,N))).astype(np.float32)
def conf(u,v,e):
    w=np.gradient(v,axis=1)-np.gradient(u,axis=0); a=np.abs(w); gy,gx=np.gradient(a); l=np.sqrt(gx*gx+gy*gy)+1e-4; return u+e*gy/l*w,v-e*gx/l*w
rng=np.random.default_rng(4)
def noise(s): n=cv2.GaussianBlur(rng.standard_normal((N,N)).astype(np.float32),(0,0),s); return n/np.abs(n).max()
def run(kind,frames,warm=0,sub=4):
    u=np.zeros((N,N),np.float32); v=u.copy(); T=u.copy(); D=u.copy(); out=[]
    for f in range(warm+frames):
        for s in range(sub):
            t=f*sub+s; div=None
            if kind=='ex':
                r=np.hypot(X-N/2,Y-N*.55)
                if t==0: nz=noise(7)*.6+noise(3)*.35
                if t<16: m=np.clip(np.exp(-(r/17)**2)*(1+1.5*nz),0,1.3); T=np.maximum(T,m); D=np.maximum(D,np.minimum(m,1)); div=np.exp(-(r/16)**2)*(1+2.2*nz)*(.62*(1-t/17))
                buoy,cool,dd=.028,.988 if t<50 else .972,.9975
            else:
                m=np.exp(-((X-N/2-3*np.sin(t*.13))/(27+4*np.sin(t*.31)))**2-((Y-N*.88)/7)**2)*(.75+.45*noise(7)); m=np.clip(m,0,1.2); T=np.maximum(T,m); D=np.maximum(D,m*.8); buoy,cool,dd=.17,.976,.965
            v-=buoy*T; u,v=conf(u,v,.32 if kind=='ex' else .28); u+=noise(10)*.14*(D>.05); v+=noise(10)*.14*(D>.05)*(kind=='ex'); u,v=proj(u,v,div); u*=.985 if kind=='ex' else .994; v*=.985 if kind=='ex' else .994
            u,v,T,D=adv(u,u,v,1),adv(v,u,v,1),adv(T,u,v,1)*cool-.0012,adv(D,u,v,1)*dd; T=np.maximum(T,0)
        if f>=warm: out.append(np.dstack([np.zeros_like(T),D,T]).copy())
    return out
def edge(im): 
    r=np.maximum(np.abs(X-N/2+.5),np.abs(Y-N/2+.5))/(N/2); return im*np.clip((1-r)/.12,0,1)[...,None]
def sheet(fr): 
    fr=[cv2.resize(edge(f),(128,128),interpolation=cv2.INTER_AREA) for f in fr]; return np.vstack([np.hstack(fr[i*8:i*8+8]) for i in range(8)])
ex=run('ex',64); fl=run('fl',80,warm=30); L=[fl[i] if i>=16 else fl[i]*(i/16)+fl[64+i]*(1-i/16) for i in range(64)]
im=np.hstack([sheet(ex),sheet(L)]); print(im.reshape(-1,3).max(0)); cv2.imwrite(sys.argv[1],np.clip(im*225,0,255).astype(np.uint8))
