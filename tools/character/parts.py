import numpy as np,cv2,colorsys
from cam import V,F,lab,cnt
order=np.argsort(-cnt); rank=np.empty_like(order); rank[order]=np.arange(len(order)); L=rank[lab]; np.save('labels.npy',L)
def view(ax,sg,dep,sel=None):
    k=520; img=np.full((1080,900,3),30,np.uint8); P=np.c_[450+sg*V[:,ax]*k,1060-V[:,2]*k]; D=(V[:,dep[0]]*dep[1])[F].mean(1)
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); fn/=np.linalg.norm(fn,axis=1)[:,None]+1e-9
    for i in np.argsort(-D):
        r=L[F[i,0]]
        if sel is not None and not sel(r): continue
        c=np.array(colorsys.hsv_to_rgb((r*.381)%1,.75 if r else .1,1))*255*(.45+.55*abs(fn[i]@[.3,.8,.5])); cv2.fillConvexPoly(img,np.round(P[F[i]]*16).astype(np.int32),c.tolist(),shift=4)
    for r in range(len(cnt)):
        if cnt[order[r]]<12 or (sel is not None and not sel(r)): continue
        c=np.median(P[L==r],0).astype(int); cv2.putText(img,str(r),tuple(int(v) for v in c),0,.55,(255,255,255),2); cv2.putText(img,str(r),tuple(int(v) for v in c),0,.55,(0,0,0),1)
    return img
cv2.imwrite('parts.jpg',np.hstack([view(0,1,(1,1)),view(0,-1,(1,-1)),view(1,1,(0,-1))]))
for r in range(30):
    q=V[L==r]; print(r,cnt[order[r]],q.min(0).round(2),q.max(0).round(2))
