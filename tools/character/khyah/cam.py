import cv2,numpy as np,time
from scipy.optimize import minimize
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
d=np.load('mesh.npz'); V,F=d['V'],d['F']
W,H=438,584; a=cv2.imread('art.jpg'); sm=cv2.resize(a,(W,H),interpolation=cv2.INTER_AREA)
A=(np.abs(sm.astype(int)-sm[5,5].astype(int)).max(2)>14).astype(np.uint8); A=cv2.morphologyEx(A,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)); hh=np.zeros((H+2,W+2),np.uint8); ff=A.copy(); cv2.floodFill(ff,hh,(0,0),2); A=(ff!=2).astype(np.uint8)
n,l,st,_=cv2.connectedComponentsWithStats(A); 
A=np.isin(l,[i for i in range(1,n) if st[i,4]>400]); 
C=V.mean(0); C[2]=1.0
def proj(p,V=V):
    yaw,pit,rol,dist,s,tx,ty=p; X=V-C
    c,s_=np.cos(yaw),np.sin(yaw); x=X[:,0]*c-X[:,1]*s_; y=X[:,0]*s_+X[:,1]*c; z=X[:,2]
    c,s_=np.cos(pit),np.sin(pit); y,z=y*c-z*s_,y*s_+z*c
    c,s_=np.cos(rol),np.sin(rol); x,z=x*c-z*s_,x*s_+z*c
    k=dist/(dist+y); return np.c_[W/2+tx*100+x*k*s*100, H/2+ty*100-z*k*s*100],y
nc,lab=connected_components(coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),shape=(len(V),)*2),directed=False)
cnt=np.bincount(lab); big=cnt[lab[F[:,0]]]>30; Fb=F[big]
def sil(p):
    q,_=proj(p); m=np.zeros((H,W),np.uint8)
    for t in np.round(q[Fb]*16).astype(np.int32): cv2.fillConvexPoly(m,t,1,shift=4)
    return m
def run():
    Ab=cv2.GaussianBlur(A.astype(np.float32),(0,0),3)
    def cost(p):
        if not(2<p[3]<60): return 9
        return ((cv2.GaussianBlur(sil(p).astype(np.float32),(0,0),3)-Ab)**2).mean()
    t=time.time(); c0=[]
    for yaw in (-.12,0,.12):
        for pit in (-.08,0,.08): p=[yaw,pit,0,9,2.57,0,.02]; c0.append((cost(p),p))
    c0.sort(key=lambda x:x[0]); best=None
    for _,p in c0[:2]:
        r=minimize(cost,p,method='Nelder-Mead',options=dict(maxfev=450,initial_simplex=np.array([p]+[[p[j]+(e if i==j else 0) for j in range(7)] for i,e in enumerate((.06,.05,.02,3,.06,.04,.04))])))
        if best is None or r.fun<best.fun: best=r
    p=best.x; m=sil(p); print('params',p.round(3),'cost',best.fun,'IoU',(m&A).sum()/(m|A).sum(),'t',time.time()-t)
    np.save('cam.npy',p)
    e=cv2.morphologyEx(m,cv2.MORPH_GRADIENT,np.ones((2,2),np.uint8))
    q,y=proj(p); T=q[F]; dep=y[F].mean(1); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); fn/=np.linalg.norm(fn,axis=1)[:,None]+1e-9
    k=2; g=np.full((H*k,W*k,3),255,np.uint8)
    for i in np.argsort(-dep):
        s=abs(fn[i]@np.array([.35,-.75,.55])); cv2.fillConvexPoly(g,np.round(T[i]*k*16).astype(np.int32),tuple([int(60+190*s)]*3),shift=4)
    b=cv2.resize(a,(W*k,H*k)); ed=cv2.Canny(g,60,160); o2=b.copy(); o2[ed>0]=(255,90,0)
    cv2.imwrite('cam.jpg',np.hstack([g,o2]))
if __name__=='__main__': run()
