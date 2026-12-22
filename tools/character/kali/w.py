import numpy as np,sys; sys.path.insert(0,'cat')
from bones import B
from scipy.spatial import cKDTree
P=np.load('cat/P.npy'); N=list(B); x,y,z=P.T; ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1)); W=np.zeros((len(P),len(N)))
for i,n in enumerate(N):
    a,b,r=B[n]; a,b=np.array(a),np.array(b); e=b-a; h=np.clip(((P-a)@e)/(e@e),0,1); d=np.linalg.norm(P-a-h[:,None]*e,axis=1)/r; w=1/(d**4+.02)
    if n[-1] in 'LR' and n[0] in 'FH' and n!='Head': w*=ss(-.012,.012,x*(1 if n[-1]=='L' else -1)); front=n[0]=='F'; w*=ss(.14,.08,y) if front else ss(.14,.2,y)
    if n.startswith('FUp'): w*=ss(.44,.33,z)*.9
    if n.startswith('HUp'): w*=ss(.47,.36,z)*.9
    if n in('Hips','Belly','Ribs','Chest'): w*=ss(.17,.27,z)
    if n=='Head': w*=ss(-.185,-.235,y)*6
    if n=='Neck': w*=ss(-.10,-.17,y)*ss(-.30,-.22,y)*ss(.36,.42,z)
    if n.startswith('Tail'): w*=ss(.365,.41,y)*4
    if n in('Hips',): w*=ss(.46,.40,y)
    W[:,i]=w
W/=W.sum(1,keepdims=True); tr=cKDTree(P); _,ii=tr.query(P,k=24)
for _ in range(5): W=.4*W+.6*W[ii].mean(1)
hd=(y<-.235)&(z>.40)|((z>.55)); W[hd]=0; W[hd,N.index('Head')]=1    # skull, ears and whiskers never bend
W=.5*W+.5*W[ii].mean(1); W[(y<-.25)&(z>.42)]=np.eye(len(N))[N.index('Head')]
o=np.argsort(-W,1)[:,:4]; w4=np.take_along_axis(W,o,1); w4[w4<.02]=0; w4/=w4.sum(1,keepdims=True); np.savez('cat/W.npz',P=P,i=o,w=w4,names=N); print({n:int((o[:,0]==i).sum()) for i,n in enumerate(N)})
