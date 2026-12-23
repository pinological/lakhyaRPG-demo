"""Paint Jakari: the artwork is projected from its own camera on to what it can see. What it cannot see is filled from the same material, unrolled round the body."""
import cv2,numpy as np,time,sys
from scipy.ndimage import distance_transform_edt as edt
import cam
t0=time.time(); HEM=.728; d=np.load('mesh.npz'); V,F,UV,N,L=d['V'],d['F'],d['UV'],d['N'],d['L']; art=cv2.imread('ref.jpg').astype(np.float32); AH,AW=art.shape[:2]; p=np.load('cam.npy'); K=AW/cam.W; T=int(sys.argv[1]) if len(sys.argv)>1 else 2048
yaw,pit=p[0],p[1]
def view(P): q,y=cam.proj(p,P); return q*K,y
def rast(q,W,H,attrs,z=None): # triangles to pixels, nearest wins when z is given
    out=[np.zeros((H,W)+a.shape[2:],np.float32) for a in attrs]; idx=-np.ones((H,W),np.int32); zb=np.full((H,W),1e9,np.float32)
    for i in range(len(q)):
        a,b,c=q[i]; x0,y0=np.floor(q[i].min(0)-.6).astype(int); x1,y1=np.ceil(q[i].max(0)+.6).astype(int); x0,y0=max(x0,0),max(y0,0); x1,y1=min(x1,W-1),min(y1,H-1)
        if x1<x0 or y1<y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); D=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(D)<1e-9: continue
        w1=((X-a[0])*(c[1]-a[1])-(Y-a[1])*(c[0]-a[0]))/D; w2=((b[0]-a[0])*(Y-a[1])-(b[1]-a[1])*(X-a[0]))/D; w0=1-w1-w2; e=-.03 if z is None else -1e-4; m=(w0>=e)&(w1>=e)&(w2>=e); s=(slice(y0,y1+1),slice(x0,x1+1))
        if z is not None: zz=w0*z[i,0]+w1*z[i,1]+w2*z[i,2]; m&=zz<zb[s]; zb[s][m]=zz[m]
        if not m.any(): continue
        idx[s][m]=i
        for o,at in zip(out,attrs): o[s][m]=(w0[m,None]*at[i,0]+w1[m,None]*at[i,1]+w2[m,None]*at[i,2])
    return out,idx,zb
# which stuff each face is made of
def keep(m): # the biggest connected piece only, so no scrap of the tunic counts as an arm
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    f=np.flatnonzero(m); q=F[f]; _,l=connected_components(coo_matrix((np.ones(len(q)*2),(np.r_[q[:,0],q[:,1]],np.r_[q[:,1],q[:,2]])),shape=(len(V),)*2),directed=False); l=l[q[:,0]]; o=np.zeros(len(F),bool); o[f[l==np.bincount(l).argmax()]]=True; return o
C=V[F].mean(1); I=L[F[:,0]]; x,y,z=C.T; cls=I.copy()+100
body=I==0; arm=body&(z<1.40)&(z>.78)&(((x>.235+.05*(z<1.0))|(x<-.165-.10*(z<1.0)))); head=body&(z>1.50)&(np.abs(x-.02)<.17); cls[body]=1; cls[body&(z<1.135)&(z>1.02)]=2; cls[body&(z<.738)]=3; arm=keep(arm&(x>0))|keep(arm&(x<=0)); cls[arm&(x>0)]=4; cls[arm&(x<0)]=5; cls[head]=6; zc=np.array([V[L==i,2].mean() for i in range(L.max()+1)])[I]; toe=(zc<.3)&(I!=5)&(I!=6); cls[toe]=np.where(x[toe]>.03,106,105)
nm=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); nm/=np.linalg.norm(nm,axis=1)[:,None]+1e-9
q,dep=view(V); (_,),fi,zb=rast(q[F],AW,AH,[np.zeros((len(F),3,1))],dep[F]); vis=np.where(fi>=0,cls[np.maximum(fi,0)],-1); print('view',round(time.time()-t0,1))
# the art of one material, spread past its own edges
m0=(art.min(2)<200).astype(np.uint8); m0=cv2.morphologyEx(m0,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); ff=m0.copy(); cv2.floodFill(ff,np.zeros((AH+2,AW+2),np.uint8),(0,0),2); hv=cv2.cvtColor(art.astype(np.uint8),cv2.COLOR_BGR2HSV).astype(int); hu,sa,va=hv[...,0],hv[...,1],hv[...,2]
bg=cv2.dilate((ff==2).astype(np.uint8),np.ones((7,7),np.uint8))>0; close=lambda m,k:cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k)))>0
# a painted pixel only counts for a material when it has that material's colour. Thin ink lines inside it stay
skin=close((hu>=4)&(hu<=19)&(sa>55)&(sa<205)&(va>112),9); red=close(((hu<7)|(hu>170))&(sa>95)&(va>60),9); cream=close((sa<62)&(va>125),9); SK=(4,5,105,106)
nec=np.zeros((AH,AW),bool); q0,_=view(np.array([[-.09,-.16,1.40],[.15,-.16,1.40],[.15,-.16,1.62],[-.09,-.16,1.62]])); nec[int(q0[2:,1].min()):int(q0[:2,1].max()),int(q0[:,0].min()):int(q0[:,0].max())]=True
shl=np.zeros((AH,AW),bool)
for bx in((.17,.40),(-.32,-.13)): q0,_=view(np.array([[bx[0],-.1,1.30],[bx[1],-.1,1.30],[bx[1],-.1,1.50],[bx[0],-.1,1.50]])); shl[int(q0[2:,1].min()):int(q0[:2,1].max()),int(q0[:,0].min()):int(q0[:,0].max())]=True
OK={1:red|nec|(skin&shl),3:cream}; OK.update({c:skin for c in SK}); ks=np.unique(cls); Ext={}; med={}; use={}
for c in ks:
    m=(vis==c).astype(np.uint8); e=13 if c in(1,3) else 7 if c<100 else 5 if m.sum()>3000 else 3; m2=(cv2.erode(m,np.ones((e,e),np.uint8))>0)&~bg
    if c in OK: m2&=OK[c]
    elif c==6 or c in(101,104,110): m2&=~((sa<26)&(va>120))
    elif c==109: m2&=~((sa<70)&(va>110))&~((((hu<7)|(hu>170))&(sa>95)))
    elif c>100: zz=V[L==c-100,2].mean(); m2&=~((sa<20)&(va>185)) if zz<1.6 else ~((sa<16)&(va>228))
    if m2.sum()<25: continue
    ys,xs=np.where(m2); pad=90 if c>100 else 400; y0,y1,x0,x1=max(ys.min()-pad,0),min(ys.max()+pad,AH),max(xs.min()-pad,0),min(xs.max()+pad,AW); dist,(iy,ix)=edt(~m2[y0:y1,x0:x1],return_indices=True); Ext[c]=(y0,x0,(iy+y0).astype(np.int16),(ix+x0).astype(np.int16)); med[c]=np.median(art[m2],0); use[c]=cv2.GaussianBlur(np.exp(-dist/5).astype(np.float32),(0,0),2)
mean=med; print('classes',len(ks),'seen',len(Ext),round(time.time()-t0,1)); cen={i:V[L==i].mean(0) for i in np.unique(L)}
# ---- texture space
uv=UV.copy(); uv[...,1]=1-uv[...,1]; at=[V[F],N[F]]; (Pt,Nt),ti,_=rast(uv*T,T,T,at); on=ti>=0; P=Pt[on]; Nn=Nt[on]; Nn/=np.linalg.norm(Nn,axis=1)[:,None]+1e-9; ct=cls[ti[on]]; isl=I[ti[on]]; fn=nm[ti[on]]; bd=np.isin(ct,(1,2,3)); ct=np.where(bd&(P[:,2]<HEM),3,np.where(bd&(ct==3),1,ct)); aw=np.array([[.245,-.05,1.42],[.315,-.075,1.16]]),np.array([[-.17,-.01,1.42],[-.21,0,1.17]]); print('uv',round(time.time()-t0,1),on.mean())
Q,dp=view(P); cy,sy=np.cos(yaw),np.sin(yaw); eye=np.array([-sy*-1*0-np.sin(yaw)*np.cos(pit),-np.cos(yaw)*np.cos(pit),0]); 
def camdir(n): a=n[:,0]*sy+n[:,1]*cy; b=a*np.cos(pit)-n[:,2]*np.sin(pit); return -b
fac=.5*camdir(Nn)+.5*np.abs(camdir(fn)); fac=np.where(camdir(Nn)<-.05,0,fac); qx=np.clip(Q[:,0].astype(int),0,AW-1); qy=np.clip(Q[:,1].astype(int),0,AH-1); zmin=cv2.erode(np.where(zb>1e8,50,zb).astype(np.float32),np.ones((3,3))) ; zmax=cv2.dilate(np.where(zb>1e8,-50,zb).astype(np.float32),np.ones((5,5)))
seen_=(dp<zb[qy,qx]+.022)|(dp<zmax[qy,qx]+.006)
w=np.clip((fac-.16)/.26,0,1)*seen_
def samp(c,X,Y,what=None):
    y0,x0,iy,ix=Ext[c]; h,w_=iy.shape; a=np.clip(Y.astype(int)-y0,0,h-1); b=np.clip(X.astype(int)-x0,0,w_-1); return (art[iy[a,b],ix[a,b]],use[c][a,b])
rng=np.random.RandomState(1); nz=cv2.GaussianBlur(rng.rand(512,512).astype(np.float32),(0,0),1.2); nz=(nz-nz.mean())/nz.std(); soft=cv2.GaussianBlur(rng.rand(512,512).astype(np.float32),(0,0),14); soft=(soft-soft.mean())/soft.std(); soft=.5*(soft+soft[::-1])
def at2(t,a,b): # smooth, and folded back at the edge so no seam shows
    a=np.abs((np.asarray(a,np.float64)+4096)%1020-510); b=np.abs((np.asarray(b,np.float64)+4096)%1020-510); i,j=a.astype(int),b.astype(int); u,v=a-i,b-j; return (t[i,j]*(1-u)+t[i+1,j]*u)*(1-v)+(t[i,j+1]*(1-u)+t[i+1,j+1]*u)*v
SS=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); lamp=np.array([-.45,-.35,.82]); lamp/=np.linalg.norm(lamp); BGR=lambda *a:np.array(a,np.float32)
gm_=np.median([med[c] for c in med if c>100 and 20<=(L==c-100).sum()<=50 and med[c][2]>med[c][0]*1.45 and med[c][2]>105 and med[c][1]<med[c][2]],0); print('brass',gm_.round(),'red',med[1].round(),'cream',med[3].round(),'skin',med[4].round())
dr=V[L==4]; hd=dr[dr[:,2]>1.30]; dc=(hd.min(0)+hd.max(0))/2; ev,ew=np.linalg.eigh(np.cov((hd-hd.mean(0)).T)); ax_=ew[:,0]; print('drum axis',ax_.round(2),ev.round(4))
def paint(c,p,n,f): # what the artist would have painted where the picture does not reach: flat colour, two soft tones, and the pattern of the stuff
    l=n@lamp*.5+.5; tone=(.70+.34*SS(.25,.62,l))[:,None]; an=np.arctan2(p[:,0]-.03,-(p[:,1]+.07)); i=c-100
    if c in SK:
        if c>100: tone=tone*(1-.26*SS(.24,.44,p[:,2])[:,None])
        s=at2(soft,p[:,2]*260,an*80)*.022; return med[4 if c<100 else 105 if 105 in med else 4]*(tone+s[:,None])
    if c==2:
        v=(p[:,2]-1.02)/.115+.06*np.sin(an*3); row=(v*3)%1; zz_=np.abs(((an*11)%1)*2-1); line=SS(.16,.06,np.abs(row-.22-zz_*.55)); edge=SS(.10,.02,np.minimum(row,1-row)); o=BGR(46,54,112)*(1-line[:,None]*.75)+BGR(74,112,166)*line[:,None]*.75; return o*(1-.45*edge[:,None])*tone
    if c==1:
        sk=np.zeros(len(p),bool)
        for a0,b0 in aw: t_=np.clip(((p-a0)@(b0-a0))/((b0-a0)@(b0-a0)),0,1); sk|=np.linalg.norm(p-(a0+t_[:,None]*(b0-a0)),axis=1)<.062+.012*(p[:,2]<1.40)
        sk&=p[:,2]<1.445
        fold=np.sin(an*17+np.sin(an*4)*1.4+p[:,2]*2.2)*SS(1.02,.80,p[:,2])*.07; hem=np.exp(-((p[:,2]-.755)/.004)**2)*.0; w_=at2(nz,p[:,2]*620,an*190)*.018; return np.where(sk[:,None],med[4]*tone*.9,med[1]*(tone+(fold+w_-hem)[:,None]))
    if c==3:
        a=an*23+np.sin(an*5)*1.1+np.sin(p[:,2]*5+an*3)*.35; v=np.cos(a)*.5+.5; line=SS(.045,.0,v)*.26; sh=(.80+.22*SS(.05,.75,v)-line-.13*SS(.60,.74,p[:,2])); inside=(n[:,0]*(p[:,0]-.03)+n[:,1]*(p[:,1]+.07))<-.02; sh=np.where(inside,sh*.74,sh)[:,None]; warm=BGR(.93,.98,1.0)*(1-sh)*.35+1; return np.clip(BGR(214,224,232)*sh*warm,0,250)
    if c==101:
        u=an*46+p[:,2]*3; s=at2(nz,p[:,2]*22,u)*.6+at2(nz,p[:,2]*11,u*3)*.5; lock=np.clip(at2(nz,p[:,2]*4.4,u/3+200)-1,0,1)[:,None]; o=BGR(36,31,30)*(1+.32*s[:,None])+np.clip(s-.9,0,2)[:,None]*BGR(36,32,28); o=o*(1-lock*.3)+BGR(44,74,40)*lock*.3; t=np.clip((1.25-p[:,2])/.35,0,1)[:,None]; return o*(1-.35*t)+BGR(48,78,36)*.35*t
    if c==104:
        q=p-dc; h=q@ax_; r=q-h[:,None]*ax_; e1=np.cross(ax_,[0,0,1]); e1/=np.linalg.norm(e1); e2=np.cross(ax_,e1); th=np.arctan2(r@e2,r@e1); R_=np.hypot(r@e1,r@e2); hh_=hd-dc; hr=hh_-(hh_@ax_)[:,None]*ax_; head=np.linalg.norm(hr,axis=1).max(); isd=(R_<head*1.02)&(p[:,2]>1.24); cap=np.abs(n@ax_)>.72; H_=np.percentile(np.abs(hd@ax_-dc@ax_),92); k=h/H_
        skin_=BGR(142,190,214)*(1-.10*SS(.6,1,R_/head)[:,None]+at2(soft,r@e1*300,r@e2*300)[:,None]*.03); tri=np.abs(((th/6.2832*18)%1)*2-1)*2-1; cord=SS(.17,.08,np.abs(k/.72-tri))*(np.abs(k)<.74); wood=BGR(38,62,104)*(tone+at2(nz,k*50,th*30)[:,None]*.05); rim=wood*(1-cord[:,None])+BGR(120,168,196)*tone*cord[:,None]; band=(np.abs(k)>.74)[:,None]; rim=np.where(band,BGR(108,156,186)*tone,rim); stick=BGR(34,54,94)*(tone+at2(nz,p[:,2]*30,an*200)[:,None]*.05); return np.where(isd[:,None],np.where(cap[:,None],skin_,rim),stick)
    if c>100:
        q=V[L==i]; zz=q[:,2].mean(); nv=len(q); ext=np.sort(q.max(0)-q.min(0)); bell=18<=nv<=34 and ext[2]<.105 and ext[0]>.028
        if zz>1.62 and bell: return gm_*(tone*1.15)
        if zz>1.62 and nv<=16 and ext[2]>ext[1]*1.7 and cen[i][1]<-.05: b=(np.sin(p[:,2]*105+i)>.1)[:,None]; return np.where(b,BGR(168,186,196),BGR(38,44,58))*tone
        if zz>1.62: hv_=np.arctan2(p[:,0]-.035,p[:,2]-1.62); t=SS(q[:,2].min(),q[:,2].max(),p[:,2])[:,None]; return (BGR(52,50,28)*(1-t)+BGR(84,92,44)*t)*(tone+at2(nz,hv_*170,p[:,2]*26+p[:,1]*20)[:,None]*.17)
        if c==102: b=np.sin((p[:,2]+np.abs(p[:,0]))*150)*.5+.5; return BGR(38,42,84)*(tone*(.62+.55*b[:,None]))
        if c==109: return BGR(52,88,138)*(tone+at2(nz,p[:,1]*40,an*90)[:,None]*.05)
        if c==110: return BGR(84,120,150)*(tone+at2(soft,p[:,2]*300,an*90)[:,None]*.05)
        if c in med and med[c][1]>med[c][2]*1.08: return med[c]*tone
        if .95<zz<1.36 and abs(cen[i][0]-.03)>.2 and cen[i][0]>-.36 and not bell and nv>=13 and (c not in med or med[c][1]>med[c][2]*.8): return BGR(50,112,84)*tone
        if bell and .95<zz<1.5: return gm_*(tone*1.12)
        if c in med: return med[c]*tone
        return BGR(52,120,72)*tone if zz<1.5 and abs(cen[i][0]-.03)>.24 else BGR(44,62,98)*tone
    if c==6: s=at2(soft,p[:,2]*260,an*80)*.02; crown=SS(1.70,1.73,p[:,2])[:,None]; return med[4]*(tone+s[:,None])*(1-crown)+BGR(54,88,128)*tone*(.8+.3*(np.sin(p[:,2]*260+np.abs(((an*9)%1)-.5)*14)>0)[:,None])*crown
    return med.get(c,BGR(60,80,120))*tone
w=SS(.24,.50,fac)*seen_; hv3=V[(L==0)&(V[:,2]>1.60)&(V[:,2]<1.76)&(np.abs(V[:,0]-.035)<.13)&(V[:,1]<-.08)]; KT=__import__('scipy.spatial',fromlist=['x']).cKDTree(hv3); best=(9,)
for ang in np.linspace(-.5,.5,41):
    for off in np.linspace(-.02,.09,23):
        nn_=np.array([np.cos(ang),np.sin(ang),0]); c0=np.array([off,-.13,0]); m_=hv3-2*((hv3-c0)@nn_)[:,None]*nn_; e_=np.sort(KT.query(m_)[0])[:int(len(m_)*.8)].mean()
        if e_<best[0]: best=(e_,ang,off,nn_,c0)
print('face mirror',best[:3]); flip=lambda p:p-2*((p-best[4])@best[3])[:,None]*best[3]; turn=lambda n:n-2*(n@best[3])[:,None]*best[3]
col=np.zeros((len(P),3),np.float32)
for c in ks:
    m=ct==c
    if not m.any(): continue
    pm=P[m]; back=paint(c,pm,Nn[m],fn[m]).astype(np.float32); ww=w[m].copy()
    if c==6:
        pf=flip(pm); qf,_=view(pf); f2=camdir(turn(Nn[m])); cf,ok2=samp(6,qf[:,0],qf[:,1]); q2=(SS(.12,.36,f2)*ok2*SS(.20,.13,np.abs(pm[:,0]-.035)))[:,None]; back=back*(1-q2)+cf*q2
    if c in SK[2:]: ww=ww*SS(.21,.13,pm[:,2])
    if c in Ext: fr_,ok=samp(c,Q[m,0],Q[m,1]); ww=ww*(ok if c in OK else 1); ww=ww[:,None]; col[m]=fr_*ww+back*(1-ww)
    else: col[m]=back; ww=ww*0
    w[m]=ww.ravel()
img=np.zeros((T,T,3),np.float32); img[on]=col; wm=np.zeros((T,T),np.float32); wm[on]=w
# ---- soft contact shadow from the shape itself
from scipy.spatial import cKDTree
S=C; area=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1)/2; tr=cKDTree(S); ao=np.zeros(len(V))
for i in range(len(V)):
    j=tr.query_ball_point(V[i],.16); D=S[j]-V[i]; r=np.linalg.norm(D,axis=1)+1e-4; cs=np.clip((D@N[i])/r,0,1); ao[i]=(cs*area[j]/(r*r+.0006)).sum()/np.pi
ao=np.clip(1-.55*ao,.35,1); (At,),_,_=rast(uv*T,T,T,[ao[F][...,None]]); At=At[...,0]
g=np.zeros((T,T),np.int32); g[on]=ct; img*=1-((1-At)*np.where(g==3,.22,.5)*(1-.6*wm))[...,None]*np.array([1.,.94,.86])
def spread(a): dd,(iy,ix)=edt(~on,return_indices=True); return a[iy,ix]
met=np.zeros((T,T),np.float32); hsv=cv2.cvtColor(np.clip(img,0,255).astype(np.uint8),cv2.COLOR_BGR2HSV); green={c for c in ks if c>=100 and c in mean and mean[c][1]>mean[c][2]*1.08 and mean[c][1]>70 and cen[c-100][2]<1.45}; gold={c for c in ks if c>=100 and c in mean and 20<=(L==c-100).sum()<=50 and mean[c][2]>mean[c][0]*1.45 and mean[c][2]>105}
print('green',sorted(green),'gold',len(gold)); gm=np.isin(g,list(green)); au=np.isin(g,list(gold)); lum=img.max(2)
met[au]=.75; rough=np.full((T,T),.82,np.float32); rough[au]=.38; rough[np.isin(g,[4,5,6,105,106])]=.62; rough[g==101]=.9
em=np.zeros_like(img); em[gm]=np.array([60,235,110.])*np.clip(lum[gm]/170,.25,1)[:,None]
np.savez_compressed('texel.npz',P=Pt.astype(np.float16),g=g.astype(np.int16)); img=spread(np.clip(img,0,255)); em=spread(em); met,rough,Ao=map(spread,(met,rough,At))
h=cv2.cvtColor(img.astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32); h=cv2.GaussianBlur(h,(0,0),1.4)-cv2.GaussianBlur(h,(0,0),14); gx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)/8; gy=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)/8; n=np.dstack([-gx*.055,gy*.055,np.ones_like(gx)]); n/=np.linalg.norm(n,axis=2)[...,None]
cv2.imwrite('albedo.png',img.astype(np.uint8)); cv2.imwrite('normal.png',((n[...,::-1]*.5+.5)*255).astype(np.uint8)); cv2.imwrite('orm.png',(np.dstack([met,rough,Ao])*255).clip(0,255).astype(np.uint8)); cv2.imwrite('emissive.png',em.clip(0,255).astype(np.uint8)); print('done',round(time.time()-t0,1))
