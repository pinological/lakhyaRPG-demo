"""Kichkandi texture: project the art, inpaint cloth under the hair locks, rebuild the back from the art's own colours and border."""
import cv2,numpy as np,sys,time
from scipy.spatial import cKDTree
import cam
cv2.setNumThreads(8); t0=time.time(); T=int(sys.argv[1]) if len(sys.argv)>1 else 2048
d=np.load('mesh.npz'); V,N,F,UV,L=[d[k] for k in('V','N','F','UV','L')]; art=cv2.imread('art.jpg').astype(np.float32); AH,AW=art.shape[:2]; s=AW/cam.W; p=np.load('cam.npy')
CL=['hair','skin','blouse','sari','gold','silver','bangle']; I={k:i for i,k in enumerate(CL)}
def raster(q,at,w,h,z=None):
    out=np.zeros((h,w,at.shape[2]),np.float32); fid=np.full((h,w),-1,np.int32); zb=np.full((h,w),1e9,np.float32)
    for i in range(len(q)):
        a,b,c=q[i]; x0,y0=np.maximum(np.floor(q[i].min(0)).astype(int),0); x1,y1=np.minimum(np.ceil(q[i].max(0)).astype(int)+1,(w,h)); D=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if x1<=x0 or y1<=y0 or abs(D)<1e-9: continue
        X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5); u=((X-a[0])*(c[1]-a[1])-(Y-a[1])*(c[0]-a[0]))/D; v=((b[0]-a[0])*(Y-a[1])-(b[1]-a[1])*(X-a[0]))/D; m=(u>=-1e-4)&(v>=-1e-4)&(u+v<=1.0001)
        if not m.any(): continue
        if z is not None: zz=z[i][0]*(1-u-v)+z[i][1]*u+z[i][2]*v; m&=zz<zb[y0:y1,x0:x1]; zb[y0:y1,x0:x1][m]=zz[m]
        out[y0:y1,x0:x1][m]=(at[i][0]*(1-u-v)[...,None]+at[i][1]*u[...,None]+at[i][2]*v[...,None])[m]; fid[y0:y1,x0:x1][m]=i
    return out,fid,zb
fl=L[F[:,0]]; cnt=np.bincount(L)
def klass(P,isl):
    x,y,z=P.T; ax=np.abs(x); k=np.full(len(P),I['sari']); k[isl==1]=I['hair']; k[np.isin(isl,[2,3])]=I['skin']; k[np.isin(isl,[4,5,15,16])]=I['silver']; k[(isl==6)|np.isin(isl,[11,12,13,14])|(isl>=18)]=I['gold']; k[np.isin(isl,[7,8,17])]=I['bangle']; k[np.isin(isl,[9,10])]=I['skin']
    b=isl==0; arm=b&(((z<1.41)&(ax>.17+(1.41-z)*.5))|((z>=1.41)&(ax>.2)))&(z>.9); k[arm]=I['blouse']; k[arm&((ax-.377)*.57-(z-1.25)*.82>0)&(ax>.28)]=I['skin']; k[b&(z>1.64)&(ax<.13)]=I['skin']; return k
fc=V[F].mean(1); cls=klass(fc,fl)
q0,y0=cam.proj(p,V); q0=q0*s; _,af,az=raster(q0[F],np.zeros((len(F),3,1),np.float32),AW,AH,y0[F]); ac=np.where(af>=0,cls[af],-1)
b=fl!=1; _,bf,bz=raster(q0[F[b]],np.zeros((b.sum(),3,1),np.float32),AW,AH,y0[F[b]])   # body with the hair taken off
_,kf,kz=raster((np.c_[-V[:,0],-V[:,2]]*500+[400,1050])[F[b]],np.zeros((b.sum(),3,1),np.float32),800,1100,-V[F[b]][...,1])  # seen from behind, no hair
am=(np.abs(art-131).max(2)>9).astype(np.uint8); am=cv2.morphologyEx(am,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); ff=am.copy(); cv2.floodFill(ff,np.zeros((AH+2,AW+2),np.uint8),(0,0),2); am=(ff!=2)
sdf=lambda m:np.clip(cv2.distanceTransform(cv2.resize(m.astype(np.uint8),(AW//4,AH//4)),2,3)-cv2.distanceTransform(1-cv2.resize(m.astype(np.uint8),(AW//4,AH//4)),2,3),-20,20)
fw=cv2.calcOpticalFlowFarneback(*[(sdf(m)*6+128).astype(np.uint8) for m in(af>=0,am)],None,.5,3,25,5,7,1.5,0); fw*=np.minimum(1,3/(np.linalg.norm(fw,axis=2,keepdims=True)+1e-6)); fw=cv2.resize(cv2.GaussianBlur(fw,(0,0),4),(AW,AH))*4
mx,my=(np.arange(AW)[None]+fw[...,0]).astype(np.float32),(np.arange(AH)[:,None]+fw[...,1]).astype(np.float32); artw=cv2.remap(art,mx,my,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); amw=cv2.remap(am.astype(np.uint8),mx,my,cv2.INTER_NEAREST)
zf=np.where(az<1e8,az,9).astype(np.float32); jump=(cv2.dilate(zf,np.ones((5,5)))-cv2.erode(zf,np.ones((5,5))))>.07; good=(~cv2.dilate(jump.astype(np.uint8),np.ones((5,5))).astype(bool))&(af>=0)&(cv2.erode(amw,np.ones((9,9)))>0)
hsv=cv2.cvtColor(artw.clip(0,255).astype(np.uint8),cv2.COLOR_BGR2HSV); dark=artw.max(2)<74
# cloth and skin behind the front hair locks
hm=(((ac==I['hair'])|(dark&cv2.dilate((ac==I['hair']).astype(np.uint8),np.ones((25,25))).astype(bool)))&(bf>=0)); hm=cv2.dilate(hm.astype(np.uint8),np.ones((7,7)))&(bf>=0); hm[:int(AH*.18)]=0
fg=(cv2.erode(amw,np.ones((9,9)))>0)&(bf>=0); _,lb=cv2.distanceTransformWithLabels((~(fg&~hm.astype(bool))).astype(np.uint8),2,5,labelType=cv2.DIST_LABEL_PIXEL); lut=np.zeros(lb.max()+1,np.int64); src=fg&~hm.astype(bool); lut[lb[src]]=np.flatnonzero(src.ravel()); near=artw.reshape(-1,3)[lut[lb]]
base=np.where(fg[...,None],artw,near); under=cv2.inpaint(base.clip(0,255).astype(np.uint8),(hm&fg).astype(np.uint8),9,cv2.INPAINT_TELEA).astype(np.float32); under=np.where((hm>0)[...,None],cv2.GaussianBlur(under,(0,0),2),under); print('prep',round(time.time()-t0,1))
G,fid,_=raster(np.stack([UV[...,0]*T,(1-UV[...,1])*T],-1),np.concatenate([V[F],N[F]],-1).astype(np.float32),T,T); on=fid>=0; P=G[on][:,:3]; Nn=G[on][:,3:]; Nn/=np.linalg.norm(Nn,axis=1)[:,None]+1e-9; isl=fl[fid[on]]; K=klass(P,isl); print('uv fill',round(on.mean(),2),round(time.time()-t0,1))
pq,py=cam.proj(p,P); pq*=s; vd=np.array([0,-1,0.]); face=Nn@vd; ix=np.clip(pq.astype(int),0,[AW-1,AH-1]); u,v=ix.T
def bil(im,xy): return cv2.remap(im,xy[:,0].astype(np.float32).reshape(-1,1)[None].reshape(1,-1)[:, :],xy[:,1].astype(np.float32).reshape(1,-1),cv2.INTER_LINEAR)
def samp(im): return np.concatenate([cv2.remap(im,(pq[i:i+30000,0]-.5).astype(np.float32).reshape(1,-1),(pq[i:i+30000,1]-.5).astype(np.float32).reshape(1,-1),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)[0] for i in range(0,len(pq),30000)])
col=samp(artw); x,y,z=P.T; front=py-az[v,u]<.022; vis=good[v,u]&front&(face>.1)
# a lock may drift a pixel off its geometry: black on cloth or skin, or cloth colours on hair, are misses, not paint
vis&=~((K!=I['hair'])&(hm[v,u]>0)); vis&=~((K==I['hair'])&(col.max(1)>88)&(z<1.93))
vis&=~((K==I['sari'])&(col.max(1)<78)&(face<.6)); thr=~vis&np.isin(K,[I[k] for k in('skin','blouse','gold','silver','bangle')])&good[v,u]&(ac[v,u]==K)&(hm[v,u]==0)
res=col.copy(); done=vis|thr
bg=(bf>=0)&(hm>0); sub=~done&(K!=I['hair'])&bg[v,u]&(py-bz[v,u]<.022)&(face>.05); res[sub]=samp(under)[sub]; done|=sub
rng=np.random.default_rng(3); lum=lambda c:c@[.114,.587,.299]
def noise(w,h,sx,sy,seed): r=np.random.default_rng(seed).standard_normal((h,w)).astype(np.float32); r=cv2.GaussianBlur(np.hstack([r]*3),(0,0),sigmaX=sx,sigmaY=sy)[:,w:2*w]; return (r-r.mean())/r.std()
def look(nm,a,b): h,w=nm.shape; return nm[(np.clip(b,0,.999)*h).astype(int),np.minimum(((a%1)*w).astype(int),w-1)]
def ramp(px,cuts): px=px[np.argsort(lum(px))]; return np.array([np.median(px[int(len(px)*a):int(len(px)*b)],0) for a,b in cuts])
def shade(r,val): f=np.clip(val,0,.999)*(len(r)-1); i=f.astype(int); return r[i]*(1-(f-i))[:,None]+r[i+1]*(f-i)[:,None]
th=np.arctan2(x,-(y+.03)); a=th/(2*np.pi)
# border strip rectified from the art's hem
red=((hsv[...,0]<14)|(hsv[...,0]>170))&(hsv[...,1]>95); cols=[]
for cx in range(566,776):
    r=np.flatnonzero(red[1560:1720,cx])+1560
    if len(r)>40: cols.append(cv2.resize(artw[r.min()+2:r.max()-3,cx][:,None],(1,96),interpolation=cv2.INTER_AREA)[:,0])
strip=np.stack(cols,1); print('strip',strip.shape)
def border(al,ac_): w=strip.shape[1]; q=np.abs(((al/.24)%2)-1); return strip[(np.clip(ac_,0,.999)*96).astype(int),(q*(w-1)).astype(int)]
cream=ramp(artw[1000:1500,600:900][(hsv[1000:1500,600:900,1]<75)&(hsv[1000:1500,600:900,2]>110)],((.02,.08),(.1,.25),(.35,.5),(.6,.75),(.85,.97)))
n1,n2,n3=noise(2048,512,14,90,1),noise(2048,512,5,60,2),noise(1024,1024,9,9,5)
sm=K==I['sari']; ww=.02*np.sin(z*9+a*20); cc=shade(cream,.60+.13*look(n1,a+ww*.3,z/2)+.07*look(n2,a,z/2)-.10*np.clip(look(n3,a*2,z/2)-.6,0,2)-.22*np.clip((.45-z)/.45,0,1)*np.clip(.5+.4*look(n3,a*3+.3,z/2),0,1))
un=th*.22
def band(pts,wd):   # inside strip along the wrap's edge, in unrolled (angle, height) space
    best=np.full(len(P),9.); along=np.zeros(len(P)); acc=0
    for (a0,z0),(a1,z1) in zip(pts,pts[1:]):
        e=np.array([a1-a0,z1-z0]); l=np.hypot(*e); t=np.clip(((un-a0)*e[0]+(z-z0)*e[1])/l**2,0,1); dd=np.hypot(un-a0-t*e[0],z-z0-t*e[1]); m=dd<best; best=np.where(m,dd,best); along=np.where(m,acc+t*l,along); acc+=l
    im=np.zeros((2200,3000),np.uint8); poly=np.array(pts+[(pts[-1][0],1.3),(pts[0][0]+.05,1.3)]); cv2.fillPoly(im,[np.round((poly+[2,0])*1000).astype(np.int32)],1); ins=im[np.clip((z*1000).astype(int),0,2199),np.clip(((un+2)*1000).astype(int),0,2999)]>0
    return ins&(best<wd),along,best/wd
uu=lambda X,Y:np.arctan2(X,-(Y+.03))*.22
def lay(sel,al,acr): cc[sel]=border(al[sel],acr[sel])
body=sm.copy(); seenb=np.zeros(len(P),bool); bx=np.clip((np.c_[-x,-z]*500+[400,1050]).astype(int),0,[799,1099]); seenb=(-y-kz[bx[:,1],bx[:,0]]<.02)
xi=np.interp(z,[.5,.75,1.1,1.62],[.06,.066,.07,.075]); xo=np.interp(z,[.72,1.61],[.315,.25]); zb=np.interp(x,[.071,.31],[.505,.722]); pal=sm&seenb&(x>xi+.008)&(x<xo+.02)&(z>zb+.012)&(y>.02)
nb=sm&~pal
# right shoulder at the back is blouse, edged by the wrap's border
sh=np.interp(x,[-.22,.12],[1.30,1.64]); shf=np.where(y>-.02,sh,np.interp(x,[-.2,-.07],[1.35,1.47])); bl=nb&(z>shf)&(x<np.where(y>-.02,.12,-.05)); brd=ramp(artw[(ac==I['blouse'])&good&(hsv[...,1]>110)],((.05,.15),(.3,.5),(.6,.8),(.88,.97))); cc[bl]=shade(brd,.5+.12*look(n1,a*2,z/2)+.08*look(n2,a*2,z/2))[bl]
k=nb&(y>0)&(z<=sh)&(z>sh-.09); lay(k,x*1.4,(sh-z)/.09)
E=[(uu(-.21,-.2),.70),(uu(-.235,-.118),.633),(uu(-.22,0),.56),(uu(-.16,.124),.5),(uu(-.098,.19),.5),(uu(-.053,.2),.6),(uu(.036,.2),.9)]
# the wrap's lower edge spirals round the hip; past the back seam the angle keeps running
E=[(e if e<=0 else e-2*np.pi*.22,zz) for e,zz in E]; un=np.where(un>.1,un-2*np.pi*.22,un); k,al,acr=band(E,.095); w=k&nb&(z<1.0)&((y>-.1)|(x<-.15)); lay(w,al,1-acr)
bins=((a%1)*180).astype(int); hem=np.full(180,9.); allz=(K==I['sari'])&(z<.45); np.minimum.at(hem,bins[allz],z[allz]); hem=np.where(hem>8,.24,hem); hem=cv2.blur(np.r_[hem,hem,hem].reshape(1,-1),(9,1))[0,180:360]; hz=z-np.interp(a%1*180,np.arange(180)+.5,hem,period=180); k=nb&(hz<.105); lay(k,th*.25,1-hz/.105)
cc[pal]=shade(cream,.62+.16*np.sin(x*62+np.sin(z*3)*.8)+.08*look(n2,a*2,z/2))[pal]; k=pal&(xo-x<.085); lay(k,z,(xo-x)/.085); k=pal&(x-xi<.05); lay(k,z,(x-xi)/.05); k=pal&(z-zb<.105); lay(k,x*1.2,1-(z-zb)/.105)
wv=np.clip((face-.14)/.28,0,1); wv=wv*wv*(3-2*wv)*done; res[sm]=(res*wv[:,None]+cc*(1-wv[:,None]))[sm]; done|=sm
# hair: long straight strands in the art's blacks, a soft sheen across the crown
hs=artw[(ac==I['hair'])&good&(artw.max(2)<130)]; hr=ramp(hs,((.02,.1),(.2,.35),(.45,.6),(.7,.82),(.9,.96),(.98,.995))); h=K==I['hair']; dn=np.clip((2-z)/1.15,0,1); aw=a+.004*np.sin(dn*9+th*6); hv=.30+.12*look(noise(8192,512,1.7,60,11),aw,dn)+.13*look(noise(4096,512,6,90,12),aw,dn)+.24*np.exp(-((z-1.86-.02*np.sin(th*9))/.05)**2)+.13*np.exp(-((z-1.45-.03*np.sin(th*7))/.08)**2)-.12*np.clip((dn-.7)*3,0,1); hc=shade(hr,hv); w=np.clip((face-.12)/.3,0,1)*vis; m=h; res[m]=(col*w[:,None]+hc*(1-w[:,None]))[m]; done|=h
sc=(isl==0)&(z>1.76)&((y>-.06)|(z>1.93))&~vis; res[sc]=hr[1]; done|=sc
for i in range(len(CL)):
    mi=(K==i)&~done
    if not mi.any(): continue
    js=np.where((K==i)&(vis|thr))[0]; js=js[rng.permutation(len(js))[:120000]]; dd,j=cKDTree(P[js]).query(P[mi],k=16,workers=8); w4=1/(dd+.004)[...,None]; res[mi]=(res[js[j]]*w4).sum(1)/w4.sum(1)
# feet and calves: the front view smears along the foot, so everything it could not see gets clean skin, with toes and dark nails painted in
lg=np.isin(isl,[2,3]); fs=artw[1690:1960,560:940][cv2.erode(am.astype(np.uint8),np.ones((13,13)))[1690:1960,560:940]>0]; hv_=cv2.cvtColor((fs/255).astype(np.float32)[None],cv2.COLOR_BGR2HSV)[0]; fs=fs[(hv_[:,1]<.22)&(hv_[:,2]>.35)&(hv_[:,2]<.8)]; sr=ramp(fs,((.05,.15),(.25,.35),(.45,.55),(.65,.75),(.9,.97))); warm=np.clip((.12-z)/.1,0,1)[:,None]*np.array([-.01,-.05,.05])
base=shade(sr,.55+.09*look(n3,a*3+x,z/2)+.10*Nn[:,2]-.12*np.clip((z-.22)/.2,0,1))*(1+warm); vein=np.exp(-(look(n1,a*2+x*2,z*.9)/.16)**2)*np.clip((z-.09)/.05,0,1); base=base*(1-.10*vein[:,None]*np.array([.3,.8,1.2])); wv=np.clip((face-.35)/.4,0,1)*vis*np.clip((z-.02)/.03,0,1)*np.clip((.19-z)/.05,0,1); m=lg; new=res*wv[:,None]+base*(1-wv[:,None])
for i_ in(2,3):
    f_=np.where((isl==i_)&(z<.105))[0]; q=P[f_,:2]; c_=q.mean(0); _,_,vt=np.linalg.svd((q-c_)[::7],full_matrices=False); ax_=vt[0]*np.sign(vt[0][1]); sd_=np.array([ax_[1],-ax_[0]]); sd_*=np.sign(sd_[0])*np.sign(c_[0]); t=(q-c_)@ax_; l=(q-c_)@sd_; t=(t-t.min())/np.ptp(t); bn=(t*40).astype(int).clip(0,39); lo_=np.array([np.percentile(l[bn==b],1) if (bn==b).any() else 0 for b in range(40)]); hi_=np.array([np.percentile(l[bn==b],99) if (bn==b).any() else 1 for b in range(40)]); lo_=np.interp(t*40-.5,np.arange(40),lo_); hi_=np.interp(t*40-.5,np.arange(40),hi_); w_=np.clip((l-lo_)/(hi_-lo_+1e-6),0,1)
    print('foot',i_,c_.round(3),ax_.round(2)); cut=np.array([.31,.50,.67,.83]); tz=np.clip((t-.80)/.05,0,1); dk=np.exp(-(np.abs(w_[:,None]-cut).min(1)/.022)**2)*tz; mid=np.array([.155,.405,.585,.75,.915]); wd=np.array([.105,.06,.055,.05,.05]); tt=np.array([.955,.955,.945,.93,.915]); nl=np.zeros(len(t))
    for m_,w2,t2 in zip(mid,wd,tt): nl=np.maximum(nl,np.clip(1.6-1.6*np.hypot((w_-m_)/w2,(t-t2)/.042),0,1))
    nl=np.clip(nl*1.6,0,1)*(Nn[f_,2]>.1); c2=new[f_]*(1-.62*dk[:,None]); new[f_]=c2*(1-nl[:,None])+np.array([38,30,42.])*nl[:,None]
res[m]=new[m]
print({CL[i]:(round(float(vis[K==i].mean()),2),round(float(thr[K==i].mean()),2)) for i in range(len(CL))},round(time.time()-t0,1))
out=np.zeros((T,T,3),np.float32); out[on]=res.clip(0,255); Km=np.full((T,T),-1); Km[on]=K; Z=np.zeros((T,T,3),np.float32); Z[on]=P
def pad(im): m=on.astype(np.uint8); _,lb=cv2.distanceTransformWithLabels(1-m,2,5,labelType=cv2.DIST_LABEL_PIXEL); lut=np.zeros(lb.max()+1,np.int64); lut[lb[on]]=np.flatnonzero(on.ravel()); return im.reshape(-1,*im.shape[2:])[lut[lb]]
h2=cv2.cvtColor(out/255,cv2.COLOR_BGR2HSV); H,S,Vv=h2[...,0],h2[...,1],h2[...,2]; cloth=np.isin(Km,[I['sari'],I['blouse']]); thread=cloth&(H>14)&(H<48)&(S>.5)&(Vv>.5)
met=cv2.GaussianBlur(np.where(np.isin(Km,[I['gold'],I['silver']]),.95,np.where(thread,.75,0)).astype(np.float32),(0,0),1); rough=np.select([np.isin(Km,[I['gold'],I['silver']]),Km==I['bangle'],Km==I['hair'],Km==I['skin']],[.3,.16,.42,.5],.82)-.36*thread
eye=(Km==I['skin'])&(Z[...,2]>1.81)&(Z[...,2]<1.89)&(np.abs(Z[...,0])<.075)&(Z[...,1]<-.12)&(Vv>.60)&(S<.16); em=cv2.GaussianBlur(eye.astype(np.float32),(0,0),1.2)[...,None]*out
sss=np.select([Km==I['skin'],Km==I['hair'],cloth],[1,.1,.3],0)*255
for n,im in(('albedo',out),('emissive',em)): cv2.imwrite(n+'.png',pad(im).clip(0,255).astype(np.uint8))
cv2.imwrite('rm.png',pad(np.dstack([met*255,rough.clip(.05,1)*255,np.full((T,T),255.)])).clip(0,255).astype(np.uint8)); cv2.imwrite('sss.png',pad(sss).astype(np.uint8)); print('eye px',int(eye.sum()),'done',round(time.time()-t0,1))
# masks for TextureCraft: one per material, plus strands for the hair and the red-and-gold border
def out(name,v,c=1):
    o=np.zeros((T,T,c),np.float32); o[on]=v.reshape(len(P),-1); o=o.reshape(T*T,-1)[NEAR]; cv2.imwrite('m/k_'+name+'.png',o.clip(0,255).astype(np.uint8))
_,lb_=cv2.distanceTransformWithLabels((~on).astype(np.uint8),2,5,labelType=cv2.DIST_LABEL_PIXEL); lu_=np.zeros(lb_.max()+1,np.int64); lu_[lb_[on]]=np.flatnonzero(on.ravel()); NEAR=lu_[lb_]
for k_ in CL: out(k_,(K==I[k_])*255.)
s1,s2=noise(2048,512,1.6,60,21),noise(1024,512,6,80,22); st=np.clip(.5+.2*(look(s1,a*3,z/2.05)*.8+look(s2,a*2,z/2.05)*.45),0,1); h_=K==I['hair']; out('tips',h_*np.clip((st-.52)*2.6,0,1)*255); out('roots',h_*np.clip((.42-st)*3,0,1)*255)
hv2=cv2.cvtColor((res/255).clip(0,1).astype(np.float32)[None],cv2.COLOR_BGR2HSV)[0]; bz_=(K==I['sari'])&((hv2[:,0]<28)|(hv2[:,0]>340))&(hv2[:,1]>.42); out('border',bz_*255.); out('thread',bz_*np.clip((lum(res)-85)/50,0,1)*255); print('masks')
