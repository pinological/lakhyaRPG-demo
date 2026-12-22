"""Khyah: work out what every spot of the body is made of. TextureCraft then lays a real material on each."""
import cv2,numpy as np,time
from scipy.spatial import cKDTree
import cam
t0=time.time(); T=2048; d=np.load('mesh.npz'); V,N,F,UV=[d[k] for k in('V','N','F','UV')]; art=cv2.imread('art.jpg').astype(np.float32); AH,AW=art.shape[:2]; s=AW/cam.W; p=np.load('cam.npy')
src=open('../kich/bake.py').read(); exec(src[src.index('def raster'):src.index("fl=L[F[:,0]]")])
q0,y0=cam.proj(p,V); q0=q0*s; _,af,az=raster(q0[F],np.zeros((len(F),3,1),np.float32),AW,AH,y0[F])
G,fid,_=raster(np.stack([UV[...,0]*T,(1-UV[...,1])*T],-1),np.concatenate([V[F],N[F]],-1).astype(np.float32),T,T); on=fid>=0; P=G[on][:,:3]; Nn=G[on][:,3:]; Nn/=np.linalg.norm(Nn,axis=1)[:,None]+1e-9
ao=cv2.imread('hp_ao.png',0).astype(np.float32)[on]/255; x,y,z=P.T; ax=np.abs(x); n=len(P); ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
pq,py=cam.proj(p,P); pq*=s; u,v=np.clip(pq.astype(int),0,[AW-1,AH-1]).T
bg=art[5,5]; am=(np.abs(art-bg).max(2)>14).astype(np.uint8); am=cv2.morphologyEx(am,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); ff=am.copy(); cv2.floodFill(ff,np.zeros((AH+2,AW+2),np.uint8),(0,0),2); am=(ff!=2)
er=cv2.erode(am.astype(np.uint8),np.ones((9,9))); _,lb=cv2.distanceTransformWithLabels(1-er,2,5,labelType=cv2.DIST_LABEL_PIXEL); lut=np.zeros(lb.max()+1,np.int64); lut[lb[er>0]]=np.flatnonzero(er.ravel()); artw=art.reshape(-1,3)[lut[lb]]
zf=np.where(az<1e8,az,9).astype(np.float32); jump=(cv2.dilate(zf,np.ones((5,5)))-cv2.erode(zf,np.ones((5,5))))>.07; good=(~cv2.dilate(jump.astype(np.uint8),np.ones((3,3))).astype(bool))&(af>=0); vis=good[v,u]&(py-az[v,u]<.03)&(-Nn[:,1]>.12)
def samp(im): return np.concatenate([cv2.remap(im,(pq[i:i+30000,0]-.5).astype(np.float32).reshape(1,-1),(pq[i:i+30000,1]-.5).astype(np.float32).reshape(1,-1),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).reshape(-1,im.shape[2]) for i in range(0,n,30000)])
col=samp(artw)
# bones of the arm, for coordinates that run down a limb
def limb(a,b): a,b=np.array(a),np.array(b); e=b-a; L=np.linalg.norm(e); e=e/L; w=P*[np.sign(x)[0]*0+1,1,1]; w=np.c_[ax,y,z]-a; h=w@e; r=w-h[:,None]*e; f=np.cross(e,[0,1,0]); f/=np.linalg.norm(f); g=np.cross(e,f); return h/L,np.linalg.norm(r,axis=1),np.arctan2(r@g,r@f)
sh,el,ha=(.27,0,1.43),(.415,0,1.17),(.555,-.06,.88); h1,r1,a1=limb(sh,el); h2,r2,a2=limb(el,ha); arm=ax>np.interp(z,[.6,.9,1.3,1.5],[.42,.36,.27,.30]); fore=arm&(h2>-.05); hand=arm&(h2>.80)
# relief of the sculpt: fur is rough, skin is smooth
H=np.load('high.npz'); hv,hn=H['V'],H['N']; tr=cKDTree(hv); rng=np.random.default_rng(1); si=rng.choice(len(hv),60000,replace=False); _,nb=tr.query(hv[si],k=60,workers=-1); nbm=hn[nb].mean(1); rough_=1-np.linalg.norm(nbm,axis=1); ts=cKDTree(hv[si]); ii=ts.query(P,k=24,workers=-1)[1]; rel=rough_[ii].mean(1); print('relief',np.percentile(rel,[10,50,90]).round(3))
# --- brass: found on the art in front, by height and radius behind
hsv=cv2.cvtColor((col/255).astype(np.float32)[None],cv2.COLOR_BGR2HSV)[0]; gold=((hsv[:,0]>24)&(hsv[:,0]<58)&(hsv[:,1]>.22)&(hsv[:,2]>.18)).astype(np.float32)
zb=lambda px:(1905-px)/888.
bt=1.135+.085*y; bb=1.020+.153*y; belt=ss(bb-.004,bb+.004,z)*ss(bt+.004,bt-.004,z)*(ax<.33)*(~arm); ank=ss(.156,.162,z)*ss(.240,.234,z)
mid=limb(sh,el)[0]; band=np.zeros(n)
for q in(1,-1):
    a_=arm&(q*x>0)&(z>1.2)&(z<1.50)&(mid>.12)&(mid<.75); g_=a_&vis&(gold>.5); c_=P[g_].mean(0); w_,e_=np.linalg.eigh(np.cov((P[g_]-c_).T)); nb=e_[:,0]; h_=(P-c_)@nb; lo_,hi_=np.percentile(h_[g_],[2,98]); print('band',g_.sum(),nb.round(2),round(hi_-lo_,3)); band=np.maximum(band,a_*ss(lo_-.006,lo_,h_)*ss(hi_+.006,hi_,h_))
neck_f=(z>1.27)&(z<1.67)&(ax<.27)&(y<.10)&~arm&~((ax<.12)&(z>1.592)); tg=cKDTree(P[vis&neck_f&(gold>.5)]); dg,_=tg.query(P,k=1,distance_upper_bound=.05,workers=-1); tn=cKDTree(P[vis&neck_f&(gold<.5)]); dn,_=tn.query(P,k=1,distance_upper_bound=.2,workers=-1); neck=np.where(vis,gold,(dg<dn)*(dg<.035))*neck_f
# --- skirt: the outer shell between belt and hem
th=np.arctan2(x,-y); rad=np.hypot(x,y); front=y<0; pf=ax<(.142+(.99-z)*.03); fr=front&pf&(np.abs(th)<1.2); bk=(~front)&(ax<.155)
hem=np.where(fr,.588,np.where(bk,.742,np.interp(np.abs(th),[.5,1.2,1.6,2.1,2.7],[.665,.694,.712,.732,.740]))); body=~arm&(z<bb+.004)&(z>.55)
ti=((th+np.pi)/(2*np.pi)*180).astype(int)%180; zi=np.clip(((z-.55)/.55*45).astype(int),0,44); mx=np.zeros((45,180)); np.maximum.at(mx,(zi[body],ti[body]),rad[body]); m3=np.hstack([mx]*3); m3=cv2.dilate(m3.astype(np.float32),np.ones((1,5)))[:,180:360]; shell=rad>m3[zi,ti]-.035
sk=body&(z>=hem)&shell; red=((hsv[:,0]<22)|(hsv[:,0]>335))&(hsv[:,1]>.35)&(hsv[:,2]>.15); cf=vis&(np.abs(th)<1.0)&body; sk=np.where(cf,sk&(red|(gold>.5)),sk); inner=body&(z>=hem-.02)&~shell&~sk&(rad>m3[zi,ti]-.075)&((Nn[:,0]*x+Nn[:,1]*y)<0)
def soften(m,r=.006,k=20): dd,ii=cKDTree(P).query(P,k=k,distance_upper_bound=r,workers=-1); q=np.r_[m.astype(np.float32),0]; w=(ii<n); return (q[ii]*w).sum(1)/np.maximum(w.sum(1),1)
pant=body|((z<=.55)&(z>.405)); pant=pant&~arm&(z<bb)
print('regions',round(time.time()-t0,1))
# --- fur
head=(z>1.40)&(ax<.24)&~arm; face=head&(y<.02)&vis&(((pq[:,0]-750)/88)**2+((pq[:,1]-330)/128)**2<1); throat=(z>1.42)&(z<1.60)&(y<.03)&(ax<.10)&~face
hair=(head&~face&~throat&(z>1.5))*1.+((y>.02)&(z>1.24)&(ax<.16)&(z<=1.5))*ss(.05,.09,rel); fz=ss(.034,.060,rel); fur=np.maximum(hair*1.,np.where(hand|(z<.15),0,fz)*((arm&(neck<.5))|((z>1.30)&(ax>.17))|((z<.42)&(z>.15)))); fur=soften(fur,.012,24)
fur*=(1-soften(neck))*(1-band)
# --- strands: noise pulled out along the way the fur lies
def noise(w,h,sx,sy,seed): r=np.random.default_rng(seed).standard_normal((h,w)).astype(np.float32); r=cv2.GaussianBlur(np.tile(r,(3,3)),(0,0),sigmaX=sx,sigmaY=sy)[h:2*h,w:2*w]; return (r-r.mean())/r.std()
def look(nm,a,b): h,w=nm.shape; return cv2.remap(np.pad(nm,((0,1),(0,1)),mode='wrap'),((a%1)*w).astype(np.float32).reshape(-1,1)[:32000] if 0 else np.zeros((1,1),np.float32),np.zeros((1,1),np.float32),0) if 0 else nm[(((b)%1)*h).astype(int)%h,((a%1)*w).astype(int)%w]
n1,n2,n3=noise(2048,1024,1.6,40,1),noise(2048,1024,5,70,2),noise(1024,1024,18,18,3); hu=np.where(fore,a2/6.283,np.where(arm,a1/6.283,np.where(z<.6,np.arctan2(ax-.17,-(y+.02))/6.283,th/6.283))); hv_=np.where(fore,h2*.32,np.where(arm,h1*.3,-z)); wob=look(n3,hu*2,hv_*2)*.004
st=.75*look(n1,hu*1.0+wob,hv_*1.6)+.28*look(n2,hu+wob,hv_*1.3)+.12*look(n3,hu*2,hv_); st=np.clip(.5+.19*st,0,1)
# --- brocade cut from the artwork's own cloth, repeated properly round the skirt
crop=artw[1050:1290,662:842]; g=cv2.cvtColor(crop.astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32); g-=cv2.GaussianBlur(g,(0,0),25); best=(-9,)
for py_ in range(80,125):
    c=(g[:-py_]*g[py_:]).mean()/g.var()
    if c>best[0]: best=(c,py_)
by=(-9,)
for px_ in range(62,110):
    c=(g[:,:-px_]*g[:,px_:]).mean()/g.var()
    if c>by[0]: by=(c,px_)
PX,PY=by[1],best[1]; print('repeat',by,best); a0=crop.astype(np.float32); flat=a0/(cv2.GaussianBlur(a0.mean(2),(0,0),30)[...,None]+1)*a0.mean(); acc=np.zeros((PY,PX,3)); wt=np.zeros((PY,PX,1))
for j in range(crop.shape[0]):
    for i in range(crop.shape[1]):
        w=np.exp(-((i-90)**2/3000+(j-120)**2/4500)); acc[j%PY,i%PX]+=flat[j,i]*w; wt[j%PY,i%PX]+=w
cell=(acc/wt); lo=cell.mean(2); lab=cv2.kmeans(cell.reshape(-1,3).astype(np.float32),2,None,(3,40,.1),4,cv2.KMEANS_PP_CENTERS)[1].reshape(PY,PX); c0,c1=[cell[lab==k].mean(0) for k in(0,1)]; gi=0 if c0[1]>c1[1] else 1; mot=(lab==gi).astype(np.float32); bigc=cv2.resize(np.tile(mot,(3,3)),None,fx=6,fy=6,interpolation=cv2.INTER_CUBIC); bigc=ss(.38,.62,cv2.GaussianBlur(bigc,(0,0),2.2))[PY*6:PY*12,PX*6:PX*12].astype(np.float32); cv2.imwrite('cell.png',np.hstack([cv2.resize(cell.clip(0,255).astype(np.uint8),(PX*6,PY*6)),cv2.cvtColor((bigc*255).astype(np.uint8),cv2.COLOR_GRAY2BGR)]))
arc=np.where(fr|bk,x,np.sign(x)*(np.abs(np.where(front,np.abs(th),np.pi-np.abs(th)))*.21)); mu=np.clip(arc*888/PX+.5,-50,50); mv=(z*888)/PY; hh,ww=bigc.shape; motif=bigc[((-mv%1)*hh).astype(int)%hh,((mu%1)*ww).astype(int)%ww]
edge=np.full(n,9.); 
side=np.where(fr,(.142+(.99-z)*.03)-ax,np.where(bk,.155-ax,np.where(front,ax-(.150+(.99-z)*.03),ax-.163))); dh=z-hem; edge=np.minimum(np.abs(side),dh); along=np.where(np.abs(side)<dh,z,arc); bw=.030; bd=edge<bw; e=edge/bw; k=along/.034
chain=(np.abs(np.abs(((k+.5)%1)-.5)*2+np.abs(e-.5)*2.1-.62)<.13)|(np.hypot((k%1-.5)*1.1,(e-.5)*1.0)<.10); lines=(np.abs(e-.10)<.045)|(np.abs(e-.90)<.045); goldt=np.where(bd,.62+.38*(chain|lines),motif); goldt=np.where((edge<bw*1.18)&~bd,0,goldt)
W=dict(skirt=soften(sk),lining=inner*1.,pant=pant*(1-soften(sk))*1.,brass=np.clip(np.maximum.reduce([belt*(1-0*x),ank,band,soften(neck,.004,12)]),0,1),fur=fur,strand=st,goldt=goldt)
# --- face: the artwork, with the flat even light it needs
fm=((pq[:,0]-750)/92)**2+((pq[:,1]-335)/135)**2; fw=ss(1,.72,fm)*vis*head*ss(.12,.35,-Nn[:,1]); lum=cv2.GaussianBlur(cv2.cvtColor(artw.astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32),(0,0),38); fl=artw*(1+.45*(58/np.clip(lum,30,120)-1))[...,None]; fc=samp(fl.astype(np.float32))
mouth=head&(y<-.03)&(z>1.46)&(z<1.70)&(ax<.10)&~(fw>.5); src_=fw>.6; ii=cKDTree(P[src_]).query(P[mouth],workers=-1)[1]; fc[mouth]=fc[src_][ii]*.85; fw2=fw.copy(); fw2[mouth]=np.maximum(fw2[mouth],ss(.05,.02,np.linalg.norm(P[mouth]-P[src_][ii],axis=1)))
eye=vis&(np.minimum(np.hypot(pq[:,0]-708,pq[:,1]-297),np.hypot(pq[:,0]-795,pq[:,1]-297))<13)&(hsv[:,1]>.4)&(hsv[:,2]>.3)
W.update(face=fw2,eye=eye*1.)
_,lb=cv2.distanceTransformWithLabels((~on).astype(np.uint8),2,5,labelType=cv2.DIST_LABEL_PIXEL); lut=np.zeros(lb.max()+1,np.int64); lut[lb[on]]=np.flatnonzero(on.ravel()); near=lut[lb]
def out(name,v):
    o=np.zeros((T,T,v.shape[1]) if v.ndim==2 else (T,T,1),np.float32); o[on]=v.reshape(n,-1); o=o.reshape(T*T,-1)[near]; cv2.imwrite(name+'.png',o.clip(0,255).astype(np.uint8))
import os; os.makedirs('m',exist_ok=True)
for k,v_ in W.items(): out('m/k_'+k,v_*255)
out('m/k_faceart',fc); print({k:round(float(v_.mean()),3) for k,v_ in W.items()},round(time.time()-t0,1))
# quick look: one flat colour per material
c=np.full((n,3),[72,66,66.]); 
for k,cc in(('fur',(38,34,34)),('pant',(30,38,42)),('lining',(20,14,60)),('skirt',(40,28,150)),('brass',(70,150,190))): c=c*(1-W[k][:,None])+np.array(cc)*W[k][:,None]
gm=(W['skirt']*goldt)[:,None]; c=c*(1-gm)+np.array([80,150,200])*gm; c=c*(1-fw2[:,None])+fc*fw2[:,None]; c*=(1+(st-.5)*1.1*fur)[:,None]; out('albedo',c*(.35+.65*ao)[:,None]); print('done',round(time.time()-t0,1))
