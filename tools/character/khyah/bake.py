"""Khyah texture: project the art, rebuild the back from the art's own skin, hair, belt and brocade, use the baked shadows for depth."""
import cv2,numpy as np,sys,time,re
from scipy.spatial import cKDTree
import cam
t0=time.time(); T=2048; d=np.load('mesh.npz'); V,N,F,UV=[d[k] for k in('V','N','F','UV')]; art=cv2.imread('art.jpg').astype(np.float32); AH,AW=art.shape[:2]; s=AW/cam.W; p=np.load('cam.npy')
src=open('../kich/bake.py').read(); exec(src[src.index('def raster'):src.index("fl=L[F[:,0]]")])
q0,y0=cam.proj(p,V); q0=q0*s; _,af,az=raster(q0[F],np.zeros((len(F),3,1),np.float32),AW,AH,y0[F]); _,kf,kz=raster((np.c_[-V[:,0],-V[:,2]]*500+[400,1050])[F],np.zeros((len(F),3,1),np.float32),800,1100,-V[F][...,1])
bg=art[5,5]; am=(np.abs(art-bg).max(2)>14).astype(np.uint8); am=cv2.morphologyEx(am,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); ff=am.copy(); cv2.floodFill(ff,np.zeros((AH+2,AW+2),np.uint8),(0,0),2); am=(ff!=2)
# bleed the figure outward so a rim texel never picks up the grey backdrop
er=cv2.erode(am.astype(np.uint8),np.ones((9,9))); _,lb=cv2.distanceTransformWithLabels(1-er,2,5,labelType=cv2.DIST_LABEL_PIXEL); lut=np.zeros(lb.max()+1,np.int64); lut[lb[er>0]]=np.flatnonzero(er.ravel()); artw=art.reshape(-1,3)[lut[lb]]
zf=np.where(az<1e8,az,9).astype(np.float32); jump=(cv2.dilate(zf,np.ones((5,5)))-cv2.erode(zf,np.ones((5,5))))>.07; good=(~cv2.dilate(jump.astype(np.uint8),np.ones((3,3))).astype(bool))&(af>=0)
G,fid,_=raster(np.stack([UV[...,0]*T,(1-UV[...,1])*T],-1),np.concatenate([V[F],N[F]],-1).astype(np.float32),T,T); on=fid>=0; P=G[on][:,:3]; Nn=G[on][:,3:]; Nn/=np.linalg.norm(Nn,axis=1)[:,None]+1e-9
ao=cv2.imread('hp_ao.png',0).astype(np.float32)/255; aot=ao[on]; pq,py=cam.proj(p,P); pq*=s; face=-Nn[:,1]; ix=np.clip(pq.astype(int),0,[AW-1,AH-1]); u,v=ix.T
def samp(im): return np.concatenate([cv2.remap(im,(pq[i:i+30000,0]-.5).astype(np.float32).reshape(1,-1),(pq[i:i+30000,1]-.5).astype(np.float32).reshape(1,-1),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)[0] for i in range(0,len(pq),30000)])
col=samp(artw); x,y,z=P.T; ax=np.abs(x); front=py-az[v,u]<.03; vis=good[v,u]&front&(face>.12); bx=np.clip((np.c_[-x,-z]*500+[400,1050]).astype(int),0,[799,1099]); back=(-y-kz[bx[:,1],bx[:,0]]<.02)
nh=~((np.abs(V[:,0])>.36)&(V[:,2]<1.25)); nf=nh[F].all(1); side=np.zeros(len(P),bool)
for q in(1,-1):
    _,_,sz=raster((np.c_[q*V[:,1],-V[:,2]]*500+[400,1050])[F[nf]],np.zeros((nf.sum(),3,1),np.float32),800,1100,-q*V[F[nf]][...,0]); b2=np.clip((np.c_[q*y,-z]*500+[400,1050]).astype(int),0,[799,1099]); side|=(q*x>.15)&(-q*x-sz[b2[:,1],b2[:,0]]<.025)
def noise(w,h,sx,sy,seed): r=np.random.default_rng(seed).standard_normal((h,w)).astype(np.float32); r=cv2.GaussianBlur(np.hstack([r]*3),(0,0),sigmaX=sx,sigmaY=sy)[:,w:2*w]; return (r-r.mean())/r.std()
def look(nm,a,b): h,w=nm.shape; return nm[(np.clip(b,0,.999)*h).astype(int),np.minimum(((a%1)*w).astype(int),w-1)]
lum=lambda c:c@[.114,.587,.299]
def ramp(px,cuts): px=px[np.argsort(lum(px))]; return np.array([np.median(px[int(len(px)*a):int(len(px)*b)],0) for a,b in cuts])
def shade(r,val): f=np.clip(val,0,.999)*(len(r)-1); i=f.astype(int); return r[i]*(1-(f-i))[:,None]+r[i+1]*(f-i)[:,None]
cut=((.03,.12),(.2,.35),(.45,.6),(.7,.85),(.92,.98)); a=np.arctan2(x,-(y+.02))/(2*np.pi); n1,n2,n3=noise(2048,512,3,60,1),noise(1024,1024,14,14,2),noise(4096,512,2,40,3)
sk=ramp(artw[1290//2*2-630:870,570:930].reshape(-1,3) if False else artw[660:870,570:930].reshape(-1,3),cut); hr=ramp(artw[150:210,680:820].reshape(-1,3),cut); pn=ramp(artw[1330:1480,520:620].reshape(-1,3),cut); print('ramps',sk[2].round(),hr[2].round(),pn[2].round())
skin=shade(sk,.42+.5*(aot-.62)+.05*look(n2,a*2,z/2)+.10*np.clip(np.abs(Nn[:,1]),0,1)); hair=shade(hr,.34+.55*(aot-.55)+.13*look(n1,a*2,z/2)+.10*look(n3,a,z/2)); pant=shade(pn,.4+.3*(aot-.6)+.12*look(n2,a*3,z/2))
arm=ax>np.interp(z,[.6,.9,1.3,1.5],[.42,.36,.27,.30]); fill=col.copy()                              # through-projection is right for belt, bands, brocade, limbs
head=(z>1.40)&(ax<.23)&~arm; fill[head]=hair[head]; ear=head&(z<1.52)&(y>.05); torso=(z>1.145)&(z<=1.47)&(ax<.30)&~arm&(y>-.04); fill[torso]=skin[torso]; mane=(y>.02)&(z>1.385)&(ax<.05+(z-1.385)*1.3); fill[mane]=hair[mane]
hs=cv2.cvtColor((fill/255).clip(0,1).astype(np.float32)[None],cv2.COLOR_BGR2HSV)[0]
sk_z=(z>.56)&(z<.985)&~arm; hid=sk_z&~vis&~back&~side; fill[hid]=pant[hid]; bc=sk_z&back&(z<.742)&(ax<.15); fill[bc]=pant[bc]
rim=sk_z&back&(z>=.742)&(z<.775)&(ax<.15); gold=ramp(artw[1345:1375,650:850].reshape(-1,3),cut); fill[rim]=shade(gold,.5+.15*look(n2,a*6,z*3))[rim]
inner=sk_z&~vis&~back&~side&(np.abs(y)>.14); fill[inner]=np.array([22,16,60.])*(.6+.5*aot[inner])[:,None]
bad=~vis&(np.abs(fill-bg).max(1)<26); fill[bad]=skin[bad]; w=np.clip((face-.12)/.25,0,1); w=w*w*(3-2*w)*vis; res=col*w[:,None]+fill*(1-w[:,None])*np.where(head|torso|mane,1,(.72+.28*aot))[:,None]
res=255*(res.clip(0,255)/255)**.90
h2=cv2.cvtColor((res/255).astype(np.float32)[None],cv2.COLOR_BGR2HSV)[0]; H,S,Vv=h2.T
brass=(H>24)&(H<58)&(S>.22)&(Vv>.2); band=((z>.975)&(z<1.16)&(ax<.32))|((z>.14)&(z<.24))|(arm&(z>1.25)&(z<1.46))|((z>1.3)&(z<1.62)&(y<.12)&(ax<.27)&brass); metal=np.where(brass&band,.92,np.where(brass&sk_z,.55,0)); fur=(hr is not None)&((z>1.38)&~brass)
rough=np.select([metal>.8,metal>.3,fur],[.36,.5,.62],.56); eye=vis&(np.minimum(np.hypot(pq[:,0]-708,pq[:,1]-297),np.hypot(pq[:,0]-795,pq[:,1]-297))<13)&(S>.4)&(Vv>.3); print('eye',eye.sum(),'vis',vis.mean().round(2),round(time.time()-t0,1))
def img(v,c=1): o=np.zeros((T,T,c),np.float32); o[on]=v.reshape(-1,c); return o
m1=on.astype(np.uint8); _,lb=cv2.distanceTransformWithLabels(1-m1,2,5,labelType=cv2.DIST_LABEL_PIXEL); lut=np.zeros(lb.max()+1,np.int64); lut[lb[on]]=np.flatnonzero(on.ravel()); pad=lambda im:im.reshape(-1,im.shape[2])[lut[lb]]
O=img(res,3); cv2.imwrite('albedo.png',pad(O).clip(0,255).astype(np.uint8)); em=cv2.GaussianBlur(img(eye.astype(np.float32)),(0,0),1.2)[...,None]*O; cv2.imwrite('emissive.png',em.clip(0,255).astype(np.uint8))
cv2.imwrite('orm.png',pad(np.dstack([img(metal*255),img(rough*255),img((.25+.75*aot)*255)])).astype(np.uint8))
g=cv2.GaussianBlur(lum(pad(O)).astype(np.float32),(0,0),1.0); nx=cv2.Sobel(g,cv2.CV_32F,1,0)*.006; ny=cv2.Sobel(g,cv2.CV_32F,0,1)*.006; n=cv2.imread('hp_normal.png').astype(np.float32)/127.5-1; n[...,2]-=nx; n[...,1]+=ny; n/=np.linalg.norm(n,axis=2,keepdims=True)+1e-6; cv2.imwrite('normal.png',((n+1)*127.5).clip(0,255).astype(np.uint8))
