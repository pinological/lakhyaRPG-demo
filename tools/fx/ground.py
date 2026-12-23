"""Ground patterns for attacks, drawn with Newari ornament: spirits, Lakhey's fire, Jakari's forest, and the ring under the enemy you are locked on to.
Four cells, light on black, added on top of the stones. python tools/fx/ground.py  ->  public/tex/ground.webp"""
import numpy as np,cv2
N=1400; O=640; P=np.pi; y,x=np.mgrid[0:N,0:N]; x=(x+.5)/N*2-1; y=1-(y+.5)/N*2; r=np.hypot(x,y); t=np.arctan2(x,y)
ss=lambda a,b,v:(lambda k:k*k*(3-2*k))(np.clip((v-a)/(b-a),0,1)); line=lambda d,w:ss(w,w*.35,np.abs(d)); blur=lambda a,s:cv2.GaussianBlur(a.astype(np.float32),(0,0),s*N/1000)
rng=np.random.default_rng(4); n0=cv2.resize(rng.random((40,40)).astype(np.float32),(N,N),interpolation=cv2.INTER_CUBIC)*.6+cv2.resize(rng.random((130,130)).astype(np.float32),(N,N),interpolation=cv2.INTER_CUBIC)*.4
fold=lambda n,a=t,o=0:((a+o+P/n)%(2*P/n))-P/n
def petals(n,r0,r1,w,o=0,swirl=0,sharp=.62): # signed: above 0 inside. A row of pointed petals
    u=np.clip((r-r0)/(r1-r0),0,1); h=w*np.sin(P*u**sharp)**.85*(1-u*.12); return np.where((r>r0)&(r<r1),h-np.abs(fold(n,t+swirl*u*u,o))*r,-1)
def edge(d,w): return ss(-w,0,d)*ss(w*1.6,w*.5,d)
def star(n,rad,o): a=fold(n,t,o); return r*np.cos(a)-rad  # a polygon
def finish(lines,fill,core,mid,deep,soft=.55): # ink with a white-hot middle, coloured glow round it
    lines=np.clip(lines,0,1)*(.72+.5*n0); g1=blur(lines,5); g2=blur(lines,20); C=lambda c:np.array(c)[None,None]; img=lines[...,None]**1.6*C(core)+g1[...,None]*C(mid)*.85+g2[...,None]*C(deep)*soft+np.clip(fill,0,1)[...,None]*C(deep); return img*ss(.995,.955,r)[...,None]
def spirits():
    L=line(r-.93,.012)+line(r-.80,.006)*.9+line(r-.34,.008); L+=ss(.86,.84,r)*ss(.80,.82,r)*ss(.2,.45,np.sin(t*40))*.0
    rag=.865+.035*np.abs(np.sin(t*18))+.02*(n0-.5); L+=line(r-rag,.007)*.9
    p=petals(8,.36,.79,.150,swirl=.0); q=petals(8,.36,.70,.115,o=P/8); L+=edge(p,.011)+edge(q,.009)*(p<0)*.8
    e=petals(8,.47,.66,.05); L+=edge(e,.008)*.9; ey=((r-.565)**2+(fold(8)*r)**2)**.5; L+=ss(.018,.008,ey)
    for o in(0,P/4): L+=line(star(4,.235,o),.007)*(r<.335)
    L+=line(r-.10,.007)+ss(.045,.03,r); f=.30*ss(0,.1,p)+.18*ss(0,.08,q)*(p<0)+.22*ss(.80,.93,r)*(r<.93); return finish(L,f*(.5+n0),(1,.82,1),(.95,.16,.55),(.42,.05,.62))
def fire():
    L=line(r-.90,.011)+line(r-.30,.008); tip=petals(28,.885,.985,.055,swirl=.10); L+=edge(tip,.008)
    p=petals(8,.31,.86,.170,swirl=.34,sharp=.55); q=petals(8,.31,.74,.12,o=P/8,swirl=.30,sharp=.55); i=petals(8,.36,.64,.075,swirl=.26,sharp=.55); L+=edge(p,.012)+edge(q,.009)*(p<0)*.85+edge(i,.009)*.9
    for o in(0,P/6): L+=line(np.maximum(star(3,.12,o*2),-9),.007)*(r<.29)
    L+=ss(.05,.03,r); f=.38*ss(0,.12,p)+.2*ss(0,.08,q)*(p<0)+.35*ss(0,.03,tip); return finish(L,f*(.45+n0),(1,.93,.66),(1,.42,.07),(.72,.09,.02))
def forest():
    k=np.cos(t*13); a=.885+.036*np.sin(t*12); b=.885-.036*np.sin(t*12); L=line(r-a,.013)*(.55+.45*(np.cos(t*12)>0))+line(r-b,.013)*(.55+.45*(np.cos(t*12)<=0)); th=petals(24,.915,.985,.016,swirl=.05,sharp=1.3); L+=ss(-.004,.004,th)*.85
    lf=petals(12,.62,.84,.058,swirl=.22,sharp=.75); vein=line(fold(12,t+.22*np.clip((r-.62)/.22,0,1)**2)*r,.0045)*(lf>0); L+=edge(lf,.009)+vein*.7
    p=petals(6,.24,.62,.135,sharp=.8); L+=edge(p,.010); rib=line(np.sin((r-np.abs(fold(6))*r*.9)*62),.16)*(p>.012)*.35; L+=rib+line(fold(6)*r,.005)*(p>0)*.8
    q=petals(6,.24,.52,.09,o=P/6,sharp=.8); L+=edge(q,.008)*(p<0)*.8; L+=line(r-.225,.010)+line(r-.19,.005)+ss(.07,.05,r)*.8; tick=petals(18,.105,.18,.009); L+=ss(0,.003,tick)*.7
    f=.34*ss(0,.05,lf)+.32*ss(0,.1,p)+.16*ss(0,.06,q)*(p<0)+.12*(r<.22); return finish(L,f*(.45+n0),(.86,1,.62),(.26,.95,.2),(.03,.48,.13))
def lock():
    g=np.abs(fold(4))>.24; L=line(r-.84,.028)*g+line(r-.70,.011)*(np.abs(fold(4,t,P/4))>.2)*.8; tip=petals(4,.52,.97,.085,sharp=1.5); L+=ss(-.004,.012,tip); return finish(L,.0*r,(1,1,1),(.7,.7,.7),(.3,.3,.3))
cell=[cv2.resize(np.clip(f()[...,::-1],0,1).astype(np.float32),(O,O),interpolation=cv2.INTER_AREA) for f in(spirits,fire,forest,lock)]
im=np.vstack([np.hstack(cell[:2]),np.hstack(cell[2:])]); cv2.imwrite('public/tex/ground.webp',(im*255).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,88])
