import cv2,numpy as np,time,sys
from cam import C as Ctr, W as W0,H as H0
from scipy.spatial import cKDTree
import cam
t0=time.time(); T=int(sys.argv[1]) if len(sys.argv)>1 else 2048
CL=['hair','face','skin','torso','collar','sash','skirt','pants','crown','gold','teeth','panel','flame']; I={k:i for i,k in enumerate(CL)}
d=np.load('m2.npz'); V,N,F,UV,cls=[d[k] for k in('V','N','F','UV','cls')]
art=cv2.imread('art.jpg').astype(np.float32); AH,AW=art.shape[:2]; s=AW/W0; p=np.load('cam.npy')
def raster(q,at,w,h,z=None):
    """barycentric raster; q (F,3,2) px, at (F,3,K); returns attr, face id"""
    K=at.shape[2]; out=np.zeros((h,w,K),np.float32); fid=np.full((h,w),-1,np.int32); zb=np.full((h,w),1e9,np.float32)
    for i in range(len(q)):
        a,b,c=q[i]; x0,y0=np.floor(q[i].min(0)).astype(int); x1,y1=np.ceil(q[i].max(0)).astype(int)+1
        x0,y0,x1,y1=max(x0,0),max(y0,0),min(x1,w),min(y1,h)
        D=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if x1<=x0 or y1<=y0 or abs(D)<1e-9: continue
        X,Y=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5)
        u=((X-a[0])*(c[1]-a[1])-(Y-a[1])*(c[0]-a[0]))/D; v=((b[0]-a[0])*(Y-a[1])-(b[1]-a[1])*(X-a[0]))/D
        m=(u>=-1e-4)&(v>=-1e-4)&(u+v<=1.0001)
        if not m.any(): continue
        val=at[i][0]*(1-u-v)[...,None]+at[i][1]*u[...,None]+at[i][2]*v[...,None]
        if z is not None:
            zz=z[i][0]*(1-u-v)+z[i][1]*u+z[i][2]*v; m&=zz<zb[y0:y1,x0:x1]; zb[y0:y1,x0:x1][m]=zz[m]
        out[y0:y1,x0:x1][m]=val[m]; fid[y0:y1,x0:x1][m]=i
    return out,fid,zb
# --- art-space depth and class buffers (full mesh incl. flame cards as occluders)
d0=np.load('mesh.npz'); c0=np.load('cls.npy')
q0,y0=cam.proj(p,d0['V']); q0=q0*s
_,af,az=raster(q0[d0['F']],np.zeros((len(d0['F']),3,1),np.float32),AW,AH,y0[d0['F']]); ac=np.where(af>=0,c0[af],-1)
# small residual warp: align blurred silhouettes by optical flow
hsv=cv2.cvtColor(art.astype(np.uint8),cv2.COLOR_BGR2HSV)
am=((art.min(2)<205)).astype(np.uint8); am[int(AH*.86):][hsv[int(AH*.86):,:,1]<45]=0
n_,l_,st_,_=cv2.connectedComponentsWithStats(am); am=np.isin(l_,[i for i in range(1,n_) if st_[i,4]>4000])
def sdf(m,k=4):
    m=cv2.resize(m.astype(np.uint8),(AW//k,AH//k)); return np.clip(cv2.distanceTransform(m,2,3)-cv2.distanceTransform(1-m,2,3),-20,20)
A_,B_=[(sdf(m)*6+128).astype(np.uint8) for m in(af>=0,am)]
fl=cv2.calcOpticalFlowFarneback(A_,B_,None,.5,3,31,5,7,1.5,0); mg=np.linalg.norm(fl,axis=2,keepdims=True); fl*=np.minimum(1,5/(mg+1e-6))
fl=cv2.GaussianBlur(fl,(0,0),6); fl=cv2.resize(fl,(AW,AH))*4; print('warp px',np.abs(fl).max(),time.time()-t0)
artw=cv2.remap(art,(np.arange(AW)[None]+fl[...,0]).astype(np.float32),(np.arange(AH)[:,None]+fl[...,1]).astype(np.float32),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
amw=cv2.remap(am.astype(np.uint8),(np.arange(AW)[None]+fl[...,0]).astype(np.float32),(np.arange(AH)[:,None]+fl[...,1]).astype(np.float32),cv2.INTER_NEAREST)
cv2.imwrite('artw.png',artw)
# reliable art pixels: away from class/depth discontinuities and background
zf=np.where(az<1e8,az,9).astype(np.float32); jump=(cv2.dilate(zf,np.ones((5,5)))-cv2.erode(zf,np.ones((5,5))))>.09
good=(~cv2.dilate(jump.astype(np.uint8),np.ones((5,5))).astype(bool))&(af>=0)&(cv2.erode(amw,np.ones((5,5)))>0)
# --- texture-space position / normal
q=np.stack([UV[...,0]*T,(1-UV[...,1])*T],-1)
G,fid,_=raster(q,np.concatenate([V[F],N[F]],-1).astype(np.float32),T,T); on=fid>=0; print('uv fill',on.mean(),time.time()-t0)
P=G[on][:,:3]; Nn=G[on][:,3:]; Nn/=np.linalg.norm(Nn,axis=1)[:,None]+1e-9; K=cls[fid[on]]
pq,py=cam.proj(p,P); pq*=s
yaw,pit=p[0],p[1]; vd=np.array([-np.sin(yaw)*np.cos(pit),-np.cos(yaw)*np.cos(pit),np.sin(pit)]); face=np.abs(Nn@vd)
ix=np.clip(np.round(pq).astype(int),0,[AW-1,AH-1]); u,v=ix[:,0],ix[:,1]
smp=cv2.remap(artw,pq[:,0].astype(np.float32).reshape(-1,1)[:32000],pq[:,1].astype(np.float32).reshape(-1,1)[:32000],cv2.INTER_LINEAR) if 0 else None
def bil(im,xy):
    x=np.clip(xy[:,0]-.5,0,AW-2.001);y=np.clip(xy[:,1]-.5,0,AH-2.001);a=x.astype(int);b=y.astype(int);fx=(x-a)[:,None];fy=(y-b)[:,None]
    return (im[b,a]*(1-fx)+im[b,a+1]*fx)*(1-fy)+(im[b+1,a]*(1-fx)+im[b+1,a+1]*fx)*fy
col=bil(artw,pq); g=good[v,u]; dz=py-az[v,u]
vis=g&(dz<.03)&(face>.12)
same=g&(ac[v,u]==K)&~vis     # project-through onto the hidden side of the same part
thr=np.isin(K,[I[k] for k in('skin','sash','pants','gold','panel','crown','collar','torso','teeth')])&same
print({CL[i]:(round(float(vis[K==i].mean()),2),round(float((thr&(K==i)).sum()/(K==i).sum()),2)) for i in range(12)})
res=col.copy(); done=vis|thr
x,y,z=P.T; rng=np.random.default_rng(3)
def patch(x0,y0,x1,y1): return artw[y0:y1,x0:x1]
def noise(w,h,sx,sy,seed): 
    r=np.random.default_rng(seed).standard_normal((h,w)).astype(np.float32); r=np.hstack([r]*3); r=cv2.GaussianBlur(r,(0,0),sigmaX=sx,sigmaY=sy)[:,w:2*w]; return (r-r.mean())/r.std()
def look(nm,a,b): h,w=nm.shape; return nm[(np.clip(b,0,.999)*h).astype(int),np.minimum(((a%1)*w).astype(int),w-1)]
# painted flames over the skin become skin again (real fire is added in-engine)
def deflame(c,sel):
    q=cv2.cvtColor((c[sel]/255).clip(0,1).astype(np.float32)[None],cv2.COLOR_BGR2HSV)[0]; l=c[sel]@[.114,.587,.299]
    f=np.clip(((q[:,2]-.62)*5),0,1)*np.clip((q[:,1]-.52)*6,0,1); f=np.maximum(f,np.clip((q[:,2]-.86)*8,0,1)); f=np.maximum(f,np.clip((q[:,1]-.66)*7,0,1)*(q[:,2]>.45))
    t=np.clip(l/255,0,1)[:,None]; sk=np.array([52,74,112.])*(1-t)+np.array([96,136,186.])*t; c[sel]=c[sel]*(1-f[:,None])+sk*f[:,None]
arm=(K==I['skin'])&(z<1.13)&(np.abs(x)>.36); deflame(res,arm)
# hair: strands flowing from the crown, coloured from the art's own hair palette
hp=artw[(ac==I['hair'])&good]; lum=hp@[.114,.587,.299]; hp=hp[np.argsort(lum)]
hs=hp[(hp[:,2]-hp[:,1]<150)|(hp[:,1]<110)]; ramp=np.array([np.median(hs[int(len(hs)*a):int(len(hs)*b)],0) for a,b in((0,.08),(.08,.25),(.25,.45),(.45,.65),(.65,.85),(.85,.97))])
th=np.arctan2(x,-(y-.05)); r=np.hypot(x,y-.05); down=np.clip((2.0-z)/1.3+.0*r,0,1); a=th/(2*np.pi)+.006*np.sin(down*7+th*5)+.004*np.sin(down*15+th*11)
top=np.clip((r)/.35,0,1); b_=down
h1=look(noise(8192,512,1.6,26,1),a*1,b_); h2=look(noise(4096,512,7,45,2),a+.01*np.sin(b_*20),b_); h3=look(noise(2048,256,9,16,5),a,b_)
val=np.clip(.44+.10*h1+.13*h2,0,.86); val=val*(1-.72*np.clip((h3-.75)*2.2,0,1)); val*=1-.35*np.clip((down-.55)*2,0,1); fidx=val*(len(ramp)-1); i0=np.clip(fidx.astype(int),0,len(ramp)-2); ff=(fidx-i0)[:,None]
hc=ramp[i0]*(1-ff)+ramp[i0+1]*ff
hm=(K==I['hair']); w=np.clip((face-.18)/.3,0,1)*(vis&(Nn@vd>-.2)); w=np.where(vis&(y<.02),np.maximum(w,.85),w); m=hm; res[m]=(col*w[:,None]+hc*(1-w[:,None]))[m]; done|=hm
# skirt back: layered red brocade over black cloth with gold trim, by distance to the hem
sk=(K==I['skirt'])&~vis
e={}; Fs=F[cls==I['skirt']]
for f in Fs:
    for a1,b1 in((0,1),(1,2),(2,0)): k=(min(f[a1],f[b1]),max(f[a1],f[b1])); e[k]=e.get(k,0)+1
bd=np.array([k for k,c in e.items() if c==1]); pts=np.concatenate([V[bd[:,0]]*(1-t)+V[bd[:,1]]*t for t in np.linspace(0,1,12)]); pts=pts[pts[:,2]<.66]
dh=cKDTree(pts).query(P[sk],workers=-1)[0] if sk.any() else 0
zs=z[sk]; ts=np.arctan2(x[sk],-(y[sk])); 
def tile(im,a,b): h,w=im.shape[:2]; a=np.abs((a%2)-1);b=np.abs((b%2)-1); return im[(b*(h-1)).astype(int),(a*(w-1)).astype(int)]
bro=patch(690,1420,840,1620); np.save('dbg.npy',bro)
# flat gold trim with an engraved wave, tones from the art
gp=artw[(ac==I['crown'])&good]; gp=gp[np.argsort(gp@[.114,.587,.299])]; gr=np.array([np.median(gp[int(len(gp)*a):int(len(gp)*b)],0) for a,b in((0,.1),(.25,.4),(.5,.65),(.8,.92))])
def gold(a,b):   # a along, b 0..1 across
    v=1.9+.8*np.sin(a*90)*np.cos(b*9.4+np.sin(a*45)*2); v=np.where((b<.1)|(b>.9),.2,v); v=np.clip(v,0,2.99); i=v.astype(int); return gr[i]*(1-(v-i)[:,None])+gr[np.minimum(i+1,3)]*(v-i)[:,None]
fold=look(noise(1024,256,10,60,9),ts/(2*np.pi),zs)[:,None]
blk=np.array([38,30,34.])*(1+.22*fold); red=tile(bro,ts*2.2,zs*4.5)*(1+.1*fold)
zt=zs+.012*np.sin(ts*3); sc=np.where((zt>.60)[:,None],red,blk)
mt=np.cos(ts*26)*np.cos(zs*62)+.5*np.cos(ts*52+zs*62)*np.cos(ts*52-zs*62); mk=(np.clip((mt-.78)*5,0,1)*.5*(zt<.58))[:,None]; sc=sc*(1-mk)+gr[2]*mk
for z0,wd in((.60,.022),): b=(zt-z0)/wd; k=(b>=0)&(b<=1); sc[k]=gold(ts[k]/6.28,b[k])
k=(dh<.05); sc[k]=gold(ts[k]/6.28,dh[k]/.05)
res[sk]=sc; done|=sk; print('proc',time.time()-t0)
pb=(K==I['pants'])&~done&(z>.24); res[pb]=tile(bro,x[pb]*3.2,z[pb]*3.2)*1.05; done|=pb
sb=(K==I['sash'])&~done; ta=np.arctan2(x[sb],-y[sb]); nf=look(noise(256,256,60,5,21),ta/6.283,z[sb]*3.1); vv=np.clip(1.55+.75*nf,0,2.99); i_=vv.astype(int); res[sb]=(gr[i_]*(1-(vv-i_))[:,None]+gr[np.minimum(i_+1,3)]*(vv-i_)[:,None]); done|=sb
# anything left: nearest finished texel of the same part
for i in range(12):
    mi=(K==i)&~done
    if not mi.any(): continue
    src=(K==i)&(vis if vis[K==i].sum()>200 else done); js=np.where(src)[0]; js=js[rng.permutation(len(js))[:200000]]
    dd,j=cKDTree(P[js]).query(P[mi],k=24,workers=-1); w4=1/(dd+.004)[...,None]; res[mi]=(res[js[j]]*w4).sum(1)/w4.sum(1)
deflame(res,arm)
# feather visible projection into the fill where the surface turns away
out=np.zeros((T,T,3),np.float32); out[on]=np.clip(res,0,255)
def pad(im):
    m=on.astype(np.uint8); _,lb=cv2.distanceTransformWithLabels(1-m,2,5,labelType=cv2.DIST_LABEL_PIXEL); lut=np.zeros(lb.max()+1,np.int64); lut[lb[on]]=np.flatnonzero(on.ravel()); return im.reshape(-1,*im.shape[2:])[lut[lb]]
hs2=cv2.cvtColor((out/255).astype(np.float32),cv2.COLOR_BGR2HSV); h_,s_,v_=hs2[...,0],hs2[...,1],hs2[...,2]; Km=np.full((T,T),-1); Km[on]=K
gm=((h_>25)&(h_<58)&(s_>.32)&(v_>.38)); goldc=np.isin(Km,[I['crown'],I['gold']]); clothc=np.isin(Km,[I['collar'],I['sash'],I['skirt'],I['panel'],I['torso']])
skin=np.isin(Km,[I['skin'],I['face']]); met=np.where(goldc,.95,np.where(clothc&gm,.8,np.where(skin&gm&(s_>.5),.6,0))).astype(np.float32); met=cv2.GaussianBlur(met,(0,0),1.2)
rough=np.select([goldc,Km==I['face'],Km==I['skin'],Km==I['hair'],Km==I['teeth']],[.3,.38,.52,.6,.25],.8)-.4*(clothc&gm); 
em=((Km==I['hair'])&(h_>14)&(h_<62)&(s_>.55)&(v_>.82)).astype(np.float32); 
em=cv2.GaussianBlur(em,(0,0),1.5)[...,None]*out
sss=(np.where(Km==I['face'],.7,np.where(Km==I['skin'],1,np.where(Km==I['hair'],.35,np.where(clothc,.12,0))))*255).astype(np.uint8)
for n,im in(('albedo',out),('emissive',em)): cv2.imwrite(n+'.png',pad(im).clip(0,255).astype(np.uint8))
cv2.imwrite('rm.png',pad(np.dstack([met*255,np.clip(rough,.05,1)*255,np.full((T,T),255.)])).clip(0,255).astype(np.uint8)); cv2.imwrite('sss.png',pad(sss)); print('done',time.time()-t0)
