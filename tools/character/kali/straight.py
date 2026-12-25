"""Kali, step 4 (system python): straighten the finished skin the way the earlier build was straightened, then weigh it to the bones.
python straight.py <workdir>   reads low_P.npy (from skin.py -- dump), old_A.npy, W.npz; writes W2.npz"""
import numpy as np,sys,os
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix,diags
d=sys.argv[1]; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from bones import B
L=np.load(d+'/low_P.npy'); T=np.load(d+'/low_T.npy'); A=np.load(d+'/old_A.npy'); P0=np.load(d+'/W.npz')['P']
# each point turns and moves with the patch around it (best rigid fit), so nothing is torn or squashed
D,I=cKDTree(A).query(L,k=48); w=np.exp(-(D/.014)**2)+1e-9; w/=w.sum(1,keepdims=True); a=A[I]; b=P0[I]; ca=(w[...,None]*a).sum(1); cb=(w[...,None]*b).sum(1)
H=np.einsum('nk,nki,nkj->nij',w,a-ca[:,None],b-cb[:,None]); U,S,Vt=np.linalg.svd(H); g=np.sign(np.linalg.det(np.einsum('nji,nkj->nik',Vt,U))); Vt[:,2]*=g[:,None]; R=np.einsum('nji,nkj->nik',Vt,U); P=cb+np.einsum('nij,nj->ni',R,L-ca)
E=np.vstack([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); E=np.vstack([E,E[:,::-1]]); n=len(P); M=coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(n,n)).tocsr(); M.data[:]=1; M=diags(1/np.asarray(M.sum(1)).ravel())@M
l0=np.linalg.norm(L[E[:,0]]-L[E[:,1]],axis=1); dl=lambda P:np.percentile(np.linalg.norm(P[E[:,0]]-P[E[:,1]],axis=1)/l0,[1,50,99])
print('stretch',dl(P),'bounds',P.min(0),P.max(0))
N=list(B); x,y,z=P.T; ss=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1)); W=np.zeros((n,len(N)))
for i,k in enumerate(N):
    a,b,r=B[k]; a,b=np.array(a),np.array(b); e=b-a; h=np.clip(((P-a)@e)/(e@e),0,1); q=np.linalg.norm(P-a-h[:,None]*e,axis=1)/r; w=1/(q**4+.02)
    if k[-1] in 'LR' and k[0] in 'FH' and k!='Head': w*=ss(-.012,.012,x*(1 if k[-1]=='L' else -1)); w*=ss(.14,.08,y) if k[0]=='F' else ss(.14,.2,y)
    if k.startswith('FUp'): w*=ss(.45,.31,z)*.9
    if k.startswith('HUp'): w*=ss(.48,.34,z)*.9
    if k in('Hips','Belly','Ribs','Chest'): w*=ss(.17,.27,z)
    if k=='Head': w*=ss(-.185,-.235,y)*6
    if k=='Neck': w*=ss(-.10,-.17,y)*ss(-.30,-.22,y)*ss(.36,.42,z)
    if k.startswith('Tail'): w*=ss(.365,.41,y)*4
    if k=='Hips': w*=ss(.46,.40,y)
    W[:,i]=w
W/=W.sum(1,keepdims=True); hd=(y<-.235)&(z>.40)|(z>.55)
# spread along the skin itself, never across a gap from one leg to the other
for i in range(26):
    W=.4*W+.6*(M@W)
    if i>19: W[hd]=0; W[hd,N.index('Head')]=1
o=np.argsort(-W,1)[:,:4]; w4=np.take_along_axis(W,o,1); w4[w4<.015]=0; w4/=w4.sum(1,keepdims=True); np.savez(d+'/W2.npz',P=P,i=o,w=w4,names=N); print({k:int((o[:,0]==i).sum()) for i,k in enumerate(N)})
