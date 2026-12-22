"""Fluid simulations -> one sheet of eight animations, 16 frames each, one per line:
   0 blast, 1 blast with jets, 2 flame, 3 broad fire, 4 torn lick, 5 rolling smoke, 6 wisps, 7 magic swirl.
   R = heat, G = thickness, B = light from above, so smoke has a bright and a dark side.   python build_flipbooks.py out.png"""
import numpy as np,cv2,sys
from numpy.fft import rfft2,irfft2,fftfreq,rfftfreq
from multiprocessing import Pool
N=256; X,Y=np.meshgrid(np.arange(N,dtype=np.float32),np.arange(N,dtype=np.float32)); kx=rfftfreq(N)[None]*2*np.pi; ky=fftfreq(N)[:,None]*2*np.pi; k2=kx**2+ky**2; k2[0,0]=1; C=N/2
def adv(f,u,v,m=cv2.INTER_CUBIC): return cv2.remap(f,X-u,Y-v,m,borderMode=cv2.BORDER_CONSTANT)
def proj(u,v,div=None):
    U,W=rfft2(u),rfft2(v); d=1j*(kx*U+ky*W)
    if div is not None: d=d-rfft2(div)
    p=-d/k2; p[0,0]=0; return irfft2(U-1j*kx*p,s=(N,N)).astype(np.float32),irfft2(W-1j*ky*p,s=(N,N)).astype(np.float32)
def conf(u,v,e):
    w=cv2.GaussianBlur(np.gradient(v,axis=1)-np.gradient(u,axis=0),(0,0),1.2); a=np.abs(w); gy,gx=np.gradient(a); l=np.sqrt(gx*gx+gy*gy)+1e-3; return u+e*gy/l*w,v-e*gx/l*w
def noise(rng,s): n=irfft2(rfft2(rng.standard_normal((N,N)))*np.exp(-k2*s*s/2),s=(N,N)).astype(np.float32); return n/n.std()
def light(D): # how much of the sky, up and to the left, reaches each point
    s=np.zeros_like(D); 
    for i in range(1,15): s+=cv2.warpAffine(D,np.float32([[1,0,i*2.2],[0,1,i*3.4]]),(N,N))
    return np.exp(-s*.13)
def tongues(row): # flames: a tapering body, its edge eaten away by noise that climbs through it
    rng=np.random.default_rng(60+row); A,B,F=noise(rng,15),noise(rng,7),noise(rng,3.6); x=(X-C)/C; y=1-Y/N; out=[]; S=lambda f,k:np.roll(f,-int(round(k)),0)
    for i in range(16):
        k=i/16; a=S(A,k*N); b=S(B[:, ::-1],k*N*1); c=S(F,k*N*2); h=np.clip((y-.06)/.86,0,1); X2=x+a*.13*h**1.1+b*.045*h
        if row==2: w=.40*np.clip(h*9,0,1)**.5*(1-h)**.72+1e-3; q=1-np.abs(X2)/w
        elif row==3:
            q=-9*np.ones_like(x)
            for px,pw,ph,f in((-.42,.27,.62,1),(.0,.36,.92,2),(.44,.25,.55,1)): H=np.clip((y-.06)/(.86*ph*(1+.12*np.sin(2*np.pi*(f*k)+px*7))),0,1); w=pw*np.clip(H*9,0,1)**.5*(1-H)**.7+1e-3; q=np.maximum(q,1-np.abs(X2-px)/w)
        else: # torn lick: one breath, leaves the base and breaks up as it goes
            y0=.06+.34*k**1.4; h=np.clip((y-y0)/(.9-y0*.55),0,1); X2=x+a*(.10+.12*k)*h+b*.05; w=(.36-.10*k)*np.clip(h*6,0,1)**.6*(1-h)**.8+1e-3; q=1-np.abs(X2)/w
        e=(b*.17+c*.12)*(.45+h*1.1)-h*.12-(k*.62 if row==4 else 0); T=np.clip((q*1.25+e),0,1); T=np.where(y<.045,0,T); T=cv2.GaussianBlur((T*(1.12-.45*h)).astype(np.float32),(0,0),1.3); D=np.clip(T*1.2,0,1)
        out.append(np.dstack([np.ones_like(T),D*.7,np.clip(T,0,1)*(1-k*.35 if row==4 else 1)]).astype(np.float32))
    e=np.clip((1-np.maximum(np.abs(X-C+.5),np.abs(Y-C+.5))/C)/.05,0,1)[...,None]
    return np.hstack([cv2.resize(np.dstack([f[...,:1],f[...,1:]*e]),(128,128),interpolation=cv2.INTER_AREA) for f in out])
def sim(row):
    if row in(2,3,4): return tongues(row)
    rng=np.random.default_rng(20+row); u=np.zeros((N,N),np.float32); v=u.copy(); T=u.copy(); D=u.copy(); r=np.hypot(X-C,Y-C); a=np.arctan2(Y-C,X-C); out=[]; curl=[np.gradient(noise(rng,s)*s) for s in(9,9,16,16,5,5)]
    loop=row in(2,3); steps=(16+8)*5 if loop else 96; warm=70 if loop else 0; n1,n2,n3=noise(rng,20),noise(rng,8),noise(rng,3.5)
    if row==0: T=np.clip(np.exp(-(r/24)**2)*(1.1+.35*n2),0,1.3).astype(np.float32); D=np.minimum(T,1)
    if row==1: J=np.clip(np.cos(a*3.5+1.3*np.sin(a*2+.6))*.5+.5+.3*np.sin(a*8+1),0,1.3); T=np.clip(np.exp(-(r/(13+22*J))**2)*1.25,0,1.3).astype(np.float32); D=np.minimum(T,1); q=np.exp(-(r/38)**2)*7*J; u=(np.cos(a)*q).astype(np.float32); v=(np.sin(a)*q).astype(np.float32)
    if row==4: s=(Y-C-38)/60; T=np.clip(np.exp(-((X-C-16*np.sin(s*2.4))/(17*(1.1+s*.6)))**2-s**2*1.5)*1.3*(1+.22*n2),0,1.3).astype(np.float32); D=T*.7; u=(2.3*np.sin(Y/21)*np.exp(-(r/75)**2)).astype(np.float32); v=(-1.6*np.exp(-((X-C)/26)**2)).astype(np.float32)
    if row==5: D=sum(np.exp(-(((X-C-x)**2+(Y-C-y)**2)/q**2)) for x,y,q in((0,0,34),(-26,14,24),(24,10,26),(-10,-24,24),(16,-20,20))); D=np.clip(D*(1+.25*n2),0,1.15).astype(np.float32); T=D*.25
    if row==6: D=np.clip(sum(np.exp(-((X-C-x-13*np.sin(Y/19+p))/6.5)**2) for x,p in((-26,0),(4,2),(30,4)))*np.exp(-((Y-C)/62)**2)*1.15,0,1.1).astype(np.float32); T=D*.5; sw=np.sin(X/27+.5)*np.cos(Y/31); u,v=[(g*46).astype(np.float32) for g in(np.gradient(sw,axis=0),-np.gradient(sw,axis=1))]
    if row==7: th=a*3+r*.085; T=np.clip((np.cos(th)*.5+.5)**2.2*np.exp(-((r-34)/27)**2)*1.5+np.exp(-(r/10)**2),0,1.3).astype(np.float32); D=T*.5; w=np.exp(-(r/46)**2)*.085; u=(-(Y-C)*w).astype(np.float32); v=((X-C)*w).astype(np.float32)
    for t in range(-warm,steps):
        div=None; k=t/steps
        if row==0 and t<26: div=np.exp(-(r/27)**2)*(1+.5*n2+.35*n1)*.3*(1-t/26)
        if row==1 and t<16: div=np.exp(-(r/20)**2)*(.35+J)*.22*(1-t/16)
        if row==5 and t<70: div=D*(.018+.012*np.clip(n1,-1,2))
        if row==7 and t<40: div=np.exp(-(r/30)**2)*.03
        if row==4 and t<20: div=np.exp(-(r/40)**2)*.02
        if loop:
            sway=5*np.sin(t*.11)+3*np.sin(t*.27); f=.85+.2*np.sin(t*.5)+.15*np.sin(t*.83)
            m=np.exp(-((X-C-sway)/25)**2-((Y-N*.87)/11)**2)*f*1.25 if row==2 else sum(np.exp(-((X-C-x-sway*.6)/q)**2-((Y-N*.87)/9)**2)*(.95+.45*np.sin(t*w+p)) for x,q,w,p in((-42,17,.31,0),(-6,21,.23,2),(32,18,.37,4)))
            T=np.maximum(T,np.clip(m,0,1.25).astype(np.float32)); D=np.maximum(D,np.clip(m,0,1).astype(np.float32)*.7)
        g=[curl[i][j]*(.5+.5*np.sin(t*(.13+.05*i)+i*2)) for i in range(6) for j in(0,1)]; tu=sum(g[0::2]); tv=-sum(g[1::2]); amp=(.03,.03,.05,.055,.035,.028,.012,.012)[row]*np.clip(D*3,0,1)
        u=u+tu*amp; v=v+tv*amp-T*(.02,.0,.2,.17,.035,.02,.012,.0)[row]
        u,v=conf(u.astype(np.float32),v.astype(np.float32),(.07,.06,.13,.13,.12,.06,.05,.03)[row]); u,v=proj(u,v,div); dr=(.975,.95,.985,.985,.985,.972,.99,.992)[row]; u*=dr; v*=dr
        uu,vv=u,v; u,v=adv(uu,uu,vv,cv2.INTER_LINEAR),adv(vv,uu,vv,cv2.INTER_LINEAR); c,s,dd=((.984,.0016,.996),(.972,.0025,.985),(.984,.0072,.965),(.984,.0075,.965),(.982,.0035,.975),(.96,.001,.998),(.985,.001,.995),(.99,.0022,.985))[row]
        T=np.clip(adv(T,uu,vv)*c-s,0,1.3); D=np.clip(adv(D,uu,vv)*dd,0,1.2)
        if row in(0,1,5,6): b=(.45,.45,0,0,0,.55,.5)[row]; T=cv2.GaussianBlur(T,(0,0),b); D=cv2.GaussianBlur(D,(0,0),b)
        if t>=0 and t%(steps//(24 if loop else 16))==0: out.append(np.dstack([light(D),D,T]))
    if loop: out=[out[i] if i>=8 else out[i]*(i/8)+out[16+i]*(1-i/8) for i in range(16)]
    e=np.clip((1-np.maximum(np.abs(X-C+.5),np.abs(Y-C+.5))/C)/.1,0,1)[...,None]; mx=max(1,max(f[...,2].max() for f in out[:16]))
    fr=[np.dstack([f[...,:1],f[...,1:2]*e,f[...,2:]*e/mx]) for f in out[:16]]; return np.hstack([cv2.resize(f,(128,128),interpolation=cv2.INTER_AREA) for f in fr])
if __name__=='__main__':
    with Pool(8) as p: im=np.vstack(p.map(sim,range(8)))
    im=np.clip(im*250,0,255).astype(np.uint8); cv2.imwrite(sys.argv[1],im); print(im.shape,[tuple((im[i*128:i*128+128].reshape(-1,3).max(0))) for i in range(8)])
