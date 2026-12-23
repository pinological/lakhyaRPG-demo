"""Three-view art often comes back from Tripo as three copies side by side in one file. Take one, whole parts only, stand it up facing -y, and round it off with one Loop subdivision.
python pick.py <folder with src.obj> <which copy, 0 to 2, from his right> <height> <up axis of the file: y or z>"""
import sys,numpy as np
d,which,tall,upax=sys.argv[1],int(sys.argv[2]),float(sys.argv[3]),sys.argv[4]; V=[];F=[]
for l in open(d+'/src.obj'):
    t=l.split()
    if t[0]=='v': V.append(list(map(float,t[1:])))
    else: F.append([int(x)-1 for x in t[1:]])
V=np.array(V);F=np.array(F); V=np.c_[-V[:,2],-V[:,0],V[:,1]] if upax=='y' else np.c_[V[:,1],-V[:,0],V[:,2]]
_,k,inv=np.unique(V.round(5),axis=0,return_index=True,return_inverse=True); V=V[k]; F=inv.ravel()[F]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,2]!=F[:,0])]  # weld
par=list(range(len(V)))
def r(a):
    while par[a]!=a: par[a]=par[par[a]];a=par[a]
    return a
for t in F: par[r(t[0])]=r(t[1]); par[r(t[1])]=r(t[2])
c=np.array([r(i) for i in range(len(V))]); q,cnt=np.unique(c,return_counts=True); big=sorted(q[np.argsort(-cnt)][:3],key=lambda i:np.median(V[c==i,0])); print('bodies',[(int((c==i).sum()),V[c==i,0].min().round(3),V[c==i,0].max().round(3)) for i in big])
bx=[V[c==i] for i in big]; from scipy.spatial import cKDTree; tr=[cKDTree(b) for b in bx]; near=np.zeros(len(V),bool)
for i in q: # a loose part belongs to the body it is closest to
    m=c==i; near[m]=(i==big[which]) if i in big else int(np.argmin([np.median(t.query(V[m])[0]) for t in tr]))==which
f=F[near[F[:,0]]]; u,i=np.unique(f,return_inverse=True); v=V[u]; f=i.reshape(-1,3); s=tall/(v[:,2].max()-v[:,2].min()); t=v[v[:,2]<v[:,2].min()+.1/s]; v=(v-[(t[:,0].min()+t[:,0].max())/2,(t[:,1].min()+t[:,1].max())/2,v[:,2].min()])*s
def loop(v,f):
    E={}; 
    for a,b,c in f:
        for x,y,z in((a,b,c),(b,c,a),(c,a,b)): E.setdefault((min(x,y),max(x,y)),[]).append(z)
    n=len(v); mid={}; new=[]
    for k,((a,b),o) in enumerate(E.items()): mid[(a,b)]=n+k; new.append((v[a]+v[b])*.375+(v[o[0]]+v[o[1]])*.125 if len(o)==2 else (v[a]+v[b])/2)
    nb=[[] for _ in range(n)]; bd=[[] for _ in range(n)]
    for (a,b),o in E.items():
        nb[a].append(b); nb[b].append(a)
        if len(o)!=2: bd[a].append(b); bd[b].append(a)
    p=v.copy()
    for a in range(n):
        if bd[a]:
            if len(bd[a])==2: p[a]=.75*v[a]+.125*(v[bd[a][0]]+v[bd[a][1]])
        elif nb[a]: k=len(nb[a]); w=(.625-(.375+.25*np.cos(2*np.pi/k))**2)/k; p[a]=(1-k*w)*v[a]+w*v[nb[a]].sum(0)
    p=v+(p-v)*.6  # keep most of his thin fingers and sharp hem
    m=lambda a,b:mid[(min(a,b),max(a,b))]; g=[]
    for a,b,c in f: x,y,z=m(a,b),m(b,c),m(c,a); g+=[(a,x,z),(x,b,y),(z,y,c),(x,y,z)]
    return np.r_[p,np.array(new)],np.array(g)
v2,f2=loop(v,f); print(len(v),len(f),'->',len(v2),len(f2),v2.min(0).round(3),v2.max(0).round(3)); np.savez(d+'/pick.npz',V=v2,F=f2)
