"""Paint Masan from his three views. Each view is first pulled on to the model's own outline, then every spot takes the view that sees it best, and what no view sees is
filled from the nearest painted spot on the same part. python bake.py <folder> [size]"""
import sys,os,json,cv2,numpy as np,time; from scipy.spatial import cKDTree; from scipy.ndimage import distance_transform_edt as edt
t0=time.time(); d=sys.argv[1]; who=sys.argv[2].lower(); T=int(sys.argv[3]) if len(sys.argv)>3 else 1024; C=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),who+'.json'))); PT=C['paint']; m=np.load(d+'/mesh.npz'); V,N,F,UV,L=(m[k] for k in('V','N','F','UV','L')); vw=np.load(d+'/views.npz'); art=cv2.imread(d+'/ref.jpg'); M=vw['mask']; H,W=M.shape; NM=['front','side','back']; ax={'front':(0,1),'side':(1,1),'back':(0,-1)}; DIR={'front':np.array([0,-1,0.]),'side':np.array([1.,0,0]),'back':np.array([0,1.,0])}
def proj(nm,P): p=vw[nm]; h,s=ax[nm]; return np.c_[(P[:,h]*s*p[0]+p[2])*100,(-P[:,2]*p[1]+p[3])*100]
bounds={'front':(0,800),'side':(800,1200),'back':(1200,2000)}; ART={}; Z={}; KIND={}
# what is painted where: 1 garland, 2 rope, 3 the arm that hangs in front of him in the side view
hs=cv2.cvtColor(art,cv2.COLOR_BGR2HSV).astype(int); el=lambda k:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k)); mo=lambda a,o,k:cv2.morphologyEx(a.astype(np.uint8),o,el(k))
gar=mo(mo((hs[...,0]>=6)&(hs[...,0]<=27)&(hs[...,1]>150)&(hs[...,2]>120),cv2.MORPH_CLOSE,9),cv2.MORPH_OPEN,17); rope=mo(mo((hs[...,0]>=8)&(hs[...,0]<=24)&(hs[...,1]>75)&(hs[...,1]<=165)&(hs[...,2]>70),cv2.MORPH_CLOSE,7),cv2.MORPH_OPEN,7)
armp=np.zeros((H,W),np.uint8); cv2.fillPoly(armp,[np.array(PT['armPoly'])],1)
kind=np.zeros((H,W),np.uint8); kind[rope>0]=2 if PT['garland'] else 0; kind[cv2.dilate(armp,el(7))>0]=3; kind[cv2.dilate(gar,el(9))>0]=1 if PT['garland'] else kind[cv2.dilate(gar,el(9))>0]
for nm in NM:
    q=proj(nm,V); g=np.zeros((H,W),np.uint8); [cv2.fillConvexPoly(g,np.round(q[t]*16).astype(np.int32),1,shift=4) for t in F]; a=np.zeros((H,W),np.uint8); x0,x1=bounds[nm]; a[:,x0:x1]=M[:,x0:x1]
    def cont(b):
        P=[]; Nn=[]; f=cv2.GaussianBlur(b.astype(np.float32),(0,0),3); gx=cv2.Sobel(f,cv2.CV_32F,1,0); gy=cv2.Sobel(f,cv2.CV_32F,0,1)
        for c in cv2.findContours(b,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)[0]:
            c=c[::3,0]; P.append(c); n=np.c_[gx[c[:,1],c[:,0]],gy[c[:,1],c[:,0]]]; Nn.append(n/(np.linalg.norm(n,axis=1)[:,None]+1e-6))
        return np.vstack(P).astype(float),np.vstack(Nn)
    ga,na=cont(g); aa,nb=cont(a); tree=cKDTree(np.c_[aa,nb*32]); D=np.zeros_like(ga); Kt=cKDTree(ga); nn=[np.array(i) for i in Kt.query_ball_point(ga,45)]
    for it in range(14): # nearest outline point that faces the same way, smoothed along the outline
        dd,j=tree.query(np.c_[ga+D,na*32]); step=aa[j]-(ga+D); step*=np.clip(60/(np.linalg.norm(step,axis=1)[:,None]+1e-6),0,1); D=D+.6*step; D=np.array([D[i].mean(0) for i in nn])
    # spread it over the whole view
    gw=np.zeros((H//4,W//4,3),np.float32); np.add.at(gw,(np.clip(ga[:,1]//4,0,H//4-1).astype(int),np.clip(ga[:,0]//4,0,W//4-1).astype(int)),np.c_[D,np.ones(len(D))]); num=sum(cv2.GaussianBlur(gw,(0,0),s)*k for s,k in((4,1),(10,.2),(30,.03),(90,.01))); fl=num[...,:2]/(num[...,2:]+1e-9); fl=cv2.resize(cv2.GaussianBlur(fl,(0,0),3),(W,H)); X,Y=np.meshgrid(np.arange(W,dtype=np.float32),np.arange(H,dtype=np.float32)); mx,my=X+fl[...,0],Y+fl[...,1]
    inn=cv2.erode(a,np.ones((13,13),np.uint8))>0; _,(iy,ix)=edt(~inn,return_indices=True); clean=art[iy,ix]; ART[nm]=cv2.remap(clean,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    KIND[nm]=cv2.remap(kind,mx,my,cv2.INTER_NEAREST)
    wa=cv2.remap(a,mx,my,cv2.INTER_NEAREST); print(nm,'outline IoU',round(float((wa&g).sum()/(wa|g).sum()),3),'pull',np.abs(D).mean().round(1),'px')
def rast(q,W,H,attrs,z=None):
    out=[np.zeros((H,W,a.shape[2]),np.float32) for a in attrs]; idx=-np.ones((H,W),np.int32); zb=np.full((H,W),1e9,np.float32)
    for i in range(len(q)):
        a,b,c=q[i]; x0,y0=np.maximum(np.floor(q[i].min(0)-1).astype(int),0); x1,y1=np.ceil(q[i].max(0)+1).astype(int); x1=min(x1,W-1); y1=min(y1,H-1)
        if x1<x0 or y1<y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); D=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(D)<1e-9: continue
        w1=((X-a[0])*(c[1]-a[1])-(Y-a[1])*(c[0]-a[0]))/D; w2=((b[0]-a[0])*(Y-a[1])-(b[1]-a[1])*(X-a[0]))/D; w0=1-w1-w2; k=(w0>=-.02)&(w1>=-.02)&(w2>=-.02); s=(slice(y0,y1+1),slice(x0,x1+1))
        if z is not None: zz=w0*z[i,0]+w1*z[i,1]+w2*z[i,2]; k&=zz<zb[s]; zb[s][k]=zz[k]
        if not k.any(): continue
        idx[s][k]=i
        for o,at in zip(out,attrs): o[s][k]=w0[k,None]*at[i,0]+w1[k,None]*at[i,1]+w2[k,None]*at[i,2]
    return out,idx,zb
for nm in NM: q=proj(nm,V); Z[nm]=rast(q[F],W,H,[],(-(V@DIR[nm]))[F])[2]
Vm=V*[-1,1,1]; Zm=rast(proj('side',Vm)[F],W,H,[],(-(Vm@DIR['side']))[F])[2]
uv=UV.copy(); uv[...,1]=1-uv[...,1]; (Pt,Nt),ti,_=rast(uv*T,T,T,[V[F],N[F]]); on=ti>=0; P=Pt[on].astype(float); Nn=Nt[on].astype(float); Nn/=np.linalg.norm(Nn,axis=1)[:,None]+1e-9; isl=L[F[ti[on],0]]; print('uv',on.mean().round(2),round(time.time()-t0,1))
x,y,z=P.T; arm=(isl==0)&(np.abs(x)>np.interp(z,C['arm']['z'],C['arm']['x']))&(z<1.56)&(z>.6); head=(isl==0)&(z>PT['head']); leg=np.isin(isl,PT['legs']); loose=isl>=PT['loose']; cord=np.isin(isl,PT['cords'])
col=np.zeros((len(P),3)); w=np.zeros(len(P))
def pick(im,q): # OpenCV samples a picture, not a list, so the list is folded into rows
    n=len(q); r=-(-n//1000); g=np.zeros((r*1000,2),np.float32); g[:n]=q; return cv2.remap(im,g[:,0].reshape(r,1000),g[:,1].reshape(r,1000),cv2.INTER_LINEAR).reshape(-1,3)[:n].astype(float)
def take(nm,P,Nn,zb,allow,pw):
    q=proj(nm,P); xi=np.clip(q[:,0].astype(int),0,W-1); yi=np.clip(q[:,1].astype(int),0,H-1); dep=-(P@DIR[nm]); zz=cv2.erode(zb,np.ones((3,3)))[yi,xi]; vis=(dep<zb[yi,xi]+.022)&(dep<zz+.06); f=np.clip((Nn@DIR[nm]-.12)/.88,0,1)**pw*vis*allow; k=KIND[nm][yi,xi]; own=np.where(loose,k==1 if PT['garland'] else True,np.where(cord,k==2,(k!=1)&((k==3)==arm if nm=='side' else ~((k==2)&((z>1.13)|(z<.90)))))); c=pick(ART[nm],q); return c,f*own
for nm,pw,k in(('front',2.2,1.15),('back',2.2,1.1)): c,f=take(nm,P,Nn,Z[nm],1,pw); col+=c*(f*k)[:,None]; w+=f*k
side_ok=np.where(arm|head|leg|loose|(z<1.02),1,.9); c,f=take('side',P,Nn,Z['side'],side_ok*(~cord),2.6); col+=c*f[:,None]; w+=f
Pm,Nm=P*[-1,1,1],Nn*[-1,1,1]; c,f=take('side',Pm,Nm,Zm,(arm|head|leg|(z<.93))*(~cord),2.6); col+=c*f[:,None]; w+=f
good=w>.05; col[good]/=w[good][:,None]; grp=np.where(arm,20+(x>0),np.where(head,22,np.where((isl==0)&(z<1.02),23,np.where(loose,24,np.where(cord,25,isl))))); print('seen',good.mean().round(3))
for g_ in np.unique(grp):
    a=grp==g_; s=a&good; t=a&~good
    if not t.any(): continue
    if s.sum()<8: print('no paint for',g_,t.sum()); s=(isl==0)&good
    si=np.flatnonzero(s)[::3]; dd,j=cKDTree(np.c_[P[si],Nn[si]*.05]).query(np.c_[P[t],Nn[t]*.05],k=8); k=1/(dd+.004)**2; col[t]=(col[si[j]]*k[...,None]).sum(1)/k.sum(1)[:,None]
hid=leg&(z>PT['hem']); grey=np.median(col[leg&good&(z<PT['hem']-.05)],0); u=np.clip((z-PT['hem'])/.08,0,1)[:,None]*.9; col=np.where(hid[:,None],col*(1-u)+grey*.55*u,col)   # under the cloth: bare legs in shadow
def put(vals,ch,bg=0):
    o=np.zeros((T,T,ch),np.float32); o[on]=vals.reshape(-1,ch); _,(iy,ix)=edt(~on,return_indices=True); return o[iy,ix]
A=put(col,3); hsv=cv2.cvtColor(np.clip(A,0,255).astype(np.uint8),cv2.COLOR_BGR2HSV).astype(int); gp=put(grp.astype(np.float32),1)[...,0]; zp=put(z.astype(np.float32),1)[...,0]
hot=((hsv[...,0]>=3)&(hsv[...,0]<=27)&(hsv[...,1]>105)&(hsv[...,2]>95)&np.isin(gp,(0,1,20,21,22,23))&~((zp>.93)&(zp<1.12)&(gp==0))).astype(np.float32); hot=cv2.GaussianBlur(hot,(0,0),1.1*T/1024)
eye=np.zeros(len(P),np.float32); q=proj('front',P); fr=ART['front']; fh=cv2.cvtColor(fr,cv2.COLOR_BGR2HSV).astype(int); 
em=np.clip(A*np.array([.25,.62,1.25])*hot[...,None]*1.15,0,255)
if PT['glow']=='eyes': # only the eyes shine
    fr=ART['front']; g_=np.zeros((H,W),np.uint8); [cv2.circle(g_,(x_,y_),r_,1,-1) for x_,y_,r_ in PT['eyes']]; h_=cv2.cvtColor(art,cv2.COLOR_BGR2HSV).astype(int); g_&=((h_[...,0]>=8)&(h_[...,0]<=32)&(h_[...,1]>110)&(h_[...,2]>110)).astype(np.uint8)
    q=proj('front',P); e_=cv2.GaussianBlur(g_.astype(np.float32),(0,0),1); sv=pick(cv2.cvtColor(e_,cv2.COLOR_GRAY2BGR),q)[:,0]*((Nn@DIR['front'])>.15)*(P[:,2]>1.6)*(P[:,1]<0); em=np.clip(put(sv.astype(np.float32),1)*np.array([60,190,255.]),0,255)
lum=cv2.cvtColor(np.clip(A,0,255).astype(np.uint8),cv2.COLOR_BGR2GRAY).astype(np.float32)/255; hgt=lum-cv2.GaussianBlur(lum,(0,0),14*T/1024); hgt=cv2.GaussianBlur(hgt,(0,0),1.2*T/1024); gx=cv2.Sobel(hgt,cv2.CV_32F,1,0)*1.5; gy=cv2.Sobel(hgt,cv2.CV_32F,0,1)*1.5; nrm=np.dstack([-gx,gy,np.ones_like(gx)]); nrm/=np.linalg.norm(nrm,axis=2)[...,None]
rough=np.clip(.86+.1*(.5-lum),.7,.97); cav=np.clip(1+hgt*1.6,.55,1); under=np.where((gp==1)&(zp>.55),.55,1); arm_=cav*under; orm=np.dstack([np.zeros_like(rough),rough,arm_])*255
A=np.clip(A*1.04,0,255); w_=lambda n,i,q=90:cv2.imwrite(f'{d}/{who}_{n}.jpg',np.clip(i,0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,q]); w_('albedo',A,91); w_('emissive',em); w_('normal',(nrm[...,::-1]*.5+.5)*255,90); w_('orm',orm,88)
# a quick look from five sides
rows=[]; tex=A*.92+em*1.2
for ang in(0,40,90,180,-90,-40):
    r=np.radians(ang); R=np.array([[np.cos(r),-np.sin(r),0],[np.sin(r),np.cos(r),0],[0,0,1]]); Q=V@R.T; K=480; p2=np.c_[330+Q[:,0]*K,975-Q[:,2]*K]; (u_,n_),ii,_=rast(p2[F],660,1000,[uv,(N@R.T)[F]],Q[F][:,:,1]); o=np.full((1000,660,3),(120,95,80),np.float32); k=ii>=0; o[k]=cv2.remap(tex.astype(np.float32),(u_[...,0]*T).astype(np.float32),(u_[...,1]*T).astype(np.float32),cv2.INTER_LINEAR)[k]*np.clip(.72+.34*(n_[k]@np.array([-.35,-.7,.6])),.4,1.15)[:,None]; rows.append(o)
cv2.imwrite(d+'/look.jpg',np.clip(np.vstack([np.hstack(rows[:3]),np.hstack(rows[3:])]),0,255).astype(np.uint8)); print('done',round(time.time()-t0,1))
