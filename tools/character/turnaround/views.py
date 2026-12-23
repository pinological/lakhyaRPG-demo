"""Line the three painted views up with the model. python views.py <folder>"""
import sys,cv2,numpy as np; from scipy.optimize import minimize
d=sys.argv[1]; m=np.load(d+'/pick.npz'); V,F=m['V'],m['F']; art=cv2.imread(d+'/ref.jpg'); lab=cv2.cvtColor(art,cv2.COLOR_BGR2LAB).astype(float); bg=np.median(lab[:20].reshape(-1,3),0); A=(np.linalg.norm(lab-bg,axis=2)>22).astype(np.uint8); A=cv2.morphologyEx(A,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); n,l,st,_=cv2.connectedComponentsWithStats(A); big=sorted(sorted(range(1,n),key=lambda i:-st[i,4])[:3],key=lambda i:st[i,0]); print(art.shape,[st[i].tolist() for i in big]); ax={'front':(0,1),'side':(1,1),'back':(0,-1)}; out={}; ims=[]
for nm,i in zip(('front','side','back'),big):
    M=(l==i).astype(np.uint8); ff=M.copy(); x,y,w,h,_=st[i]; h_,s_=ax[nm]; P0=np.c_[V[:,h_]*s_,-V[:,2]]
    def pts(p): return np.c_[P0[:,0]*p[0]*100+p[2]*100,P0[:,1]*p[1]*100+p[3]*100]
    def sil(p):
        g=np.zeros(M.shape,np.uint8); q=np.round(pts(p)*16).astype(np.int32)
        for t in F: cv2.fillConvexPoly(g,q[t],1,shift=4)
        return g
    iou=lambda p:(lambda g:-float((g&M).sum())/float((g|M).sum()))(sil(p)); s=h/100/(V[:,2].max()-V[:,2].min()); p0=[s,s,(x+w/2)/100-(P0[:,0].min()+P0[:,0].max())/2*s,(y+h)/100]; r=minimize(iou,p0,method='Nelder-Mead',options=dict(maxfev=130,initial_simplex=np.array([p0]+[[v+(e if a==b else 0) for b,v in enumerate(p0)] for a,e in enumerate((.12,.12,.12,.12))]))); print(nm,r.x.round(3),'IoU',round(-r.fun,3)); out[nm]=r.x
    g=sil(r.x); o=art.copy(); c,_=cv2.findContours(g,cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE); cv2.drawContours(o,c,-1,(0,0,255),2); ims.append(o[:,max(0,x-30):x+w+30])
np.savez(d+'/views.npz',mask=np.isin(l,big),**out); cv2.imwrite(d+'/views.jpg',np.hstack(ims))
