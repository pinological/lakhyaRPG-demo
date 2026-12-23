"""Find the camera that lays the painting over the model."""
import cv2,numpy as np,time
from scipy.optimize import minimize
d=np.load('mesh.npz'); V,F,L=d['V'],d['F'],d['L']; art=cv2.imread('ref.jpg'); W,H=375,500; sm=cv2.resize(art,(W,H),interpolation=cv2.INTER_AREA)
m=(sm.min(2)<195).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)); ff=m.copy(); cv2.floodFill(ff,np.zeros((H+2,W+2),np.uint8),(0,0),2); A=(ff!=2).astype(np.uint8); n,l,st,_=cv2.connectedComponentsWithStats(A); A=np.isin(l,[i for i in range(1,n) if st[i,4]>300]); C=np.array([0,0,1.0])
def proj(p,V=V):
    yaw,pit,rol,dist,s,tx,ty=p; X=V-C; c,q=np.cos(yaw),np.sin(yaw); x=X[:,0]*c-X[:,1]*q; y=X[:,0]*q+X[:,1]*c; z=X[:,2]; c,q=np.cos(pit),np.sin(pit); y,z=y*c-z*q,y*q+z*c; c,q=np.cos(rol),np.sin(rol); x,z=x*c-z*q,x*q+z*c; k=dist/(dist+y); return np.c_[W/2+tx*100+x*k*s*100,H/2+ty*100-z*k*s*100],y
def sil(p):
    q,_=proj(p); g=np.zeros((H,W),np.uint8)
    for t in np.round(q[F]*16).astype(np.int32): cv2.fillConvexPoly(g,t,1,shift=4)
    return g
if __name__=='__main__':
    B=lambda a,s:cv2.GaussianBlur(a.astype(np.float32),(0,0),s); A6=B(A,5); A2=B(A,1.5); t=time.time()
    def cost(p,s=5):
        if not 2.5<p[3]<60: return 9
        return ((B(sil(p),s)-(A6 if s==5 else A2))**2).mean()
    c=sorted((cost([y,pt,0,9,2.2,0,0]),y,pt) for y in(-.4,-.28,-.15,0,.15,.28,.4) for pt in(-.05,.05)); print(c[:4]); best=None
    for _,y,pt in c[:2]:
        r=minimize(cost,[y,pt,0,9,2.2,0,0],method='Nelder-Mead',options=dict(maxfev=330,initial_simplex=np.array([[y,pt,0,9,2.2,0,0]]+[[v+(e if i==j else 0) for j,v in enumerate([y,pt,0,9,2.2,0,0])] for i,e in enumerate((.06,.05,.02,3,.06,.05,.05))])))
        if best is None or r.fun<best.fun: best=r
    r=minimize(lambda p:cost(p,1.5),best.x,method='Nelder-Mead',options=dict(maxfev=350,initial_simplex=np.array([best.x]+[[v+(e if i==j else 0) for j,v in enumerate(best.x)] for i,e in enumerate((.02,.02,.008,1,.02,.02,.02))]))); p=r.x; g=sil(p); print('params',p.round(3),'IoU',round((g&A).sum()/(g|A).sum(),4),'t',round(time.time()-t)); np.save('cam.npy',p)
    q,y=proj(p); T=q[F]; k=3; o=cv2.resize(art,(W*k,H*k)); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); fn/=np.linalg.norm(fn,axis=1)[:,None]+1e-9; G=np.full((H*k,W*k,3),255,np.uint8)
    for i in np.argsort(-y[F].mean(1)): cv2.fillConvexPoly(G,np.round(T[i]*k*16).astype(np.int32),tuple([int(60+180*abs(fn[i]@np.array([.35,-.75,.55])))]*3),shift=4)
    e=cv2.Canny(G,50,140); o2=o.copy(); o2[e>0]=(255,60,0); cv2.imwrite('cam.jpg',cv2.resize(np.hstack([G,o2]),None,fx=.75,fy=.75,interpolation=cv2.INTER_AREA))
