import numpy as np,cv2,heapq
from cam import V,F,lab,cnt
from scipy.spatial import cKDTree
L=np.load('labels.npy'); fl=L[F[:,0]]; nF=len(F)
fc=V[F].mean(1); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); ar=np.linalg.norm(fn,axis=1); fn/=ar[:,None]+1e-12
CL=['hair','face','skin','torso','collar','sash','skirt','pants','crown','gold','teeth','panel','flame']
C={k:i for i,k in enumerate(CL)}
main=cKDTree(V[L==0])
cls=np.full(nF,-1)
for r in range(1,len(cnt)):
    q=V[L==r]; n=len(q); c=q.mean(0); s=fl==r
    if r==1: k='pants'
    elif r==2: k='crown'
    elif r in(3,4): k='flame'
    elif r==5: k='panel'
    elif r in(6,7,11): k='sash'
    elif r in(8,9): k='gold'
    elif c[2]<.3: k='gold'
    elif r in(28,29): k='teeth'
    else:
        dm=main.query(q)[0].min(); span=np.ptp(q,axis=0).max()
        # tassels hug the collar; wisps touch hair; anything floating is a spark
        if dm>.022 or (c[1]<-.12 and abs(c[0])>.36): k='flame'
        elif c[1]<.12 and c[2]<1.42 and span<.14: k='gold'
        else: k='hair'
    cls[s]=C[k]
# crease-aware region growing on the fused body
seeds={'hair':[(0,.4,1.6),(0,.45,1.2),(.4,.3,1.2),(-.4,.3,1.2),(0,.1,1.85),(.3,0,1.7),(-.3,0,1.7),(0,.3,1.0),(.45,.1,1.4),(-.45,.1,1.4)],
'face':[(0,-.42,1.45),(.1,-.38,1.5),(-.1,-.38,1.5),(0,-.4,1.3),(.18,-.25,1.42),(-.18,-.25,1.42)],
'skin':[(.42,-.1,1.12),(-.42,-.05,1.15),(.55,-.4,.95),(-.6,-.35,1.0),(.62,-.55,.85),(-.62,-.5,.92),(.36,-.1,1.25),(-.36,-.05,1.25)],
'torso':[(0,-.3,1.0),(.17,-.2,1.0),(-.17,-.2,1.0),(0,0,1.0)],
'collar':[(0,-.38,1.13),(.15,-.3,1.2),(-.15,-.3,1.2),(.27,-.12,1.36),(-.27,-.1,1.36)],
'sash':[(0,-.28,.88),(.18,-.15,.88),(-.18,-.1,.88),(0,.05,.88)],
'skirt':[(0,-.3,.7),(.4,-.2,.6),(-.4,-.1,.6),(0,.3,.5),(.6,-.1,.5),(-.6,0,.5),(0,.25,.7)]}
idx=np.where(fl==0)[0]; t=cKDTree(fc[idx])
ed={}
for f in idx:
    for a,b in((0,1),(1,2),(2,0)): ed.setdefault((min(F[f,a],F[f,b]),max(F[f,a],F[f,b])),[]).append(f)
adj={f:[] for f in idx}
for e,fs in ed.items():
    for i in range(len(fs)):
        for j in range(i+1,len(fs)):
            a,b=fs[i],fs[j]; d=fc[b]-fc[a]; l=np.linalg.norm(d); conc=max(0,fn[a]@d/l) if l>0 else 0
            bend=1-fn[a]@fn[b]; w=l*(1+60*conc**1.0*(bend>.05)+3*bend); adj[a].append((b,w)); adj[b].append((a,w))
D=np.full(nF,1e9); h=[]
for k,ps in seeds.items():
    for p in ps:
        f=idx[t.query(p)[1]]; D[f]=0; cls[f]=C[k]; heapq.heappush(h,(0,f,C[k]))
while h:
    d,f,c=heapq.heappop(h)
    if d>D[f]: continue
    cls[f]=c
    for g,w in adj[f]:
        if d+w<D[g]: D[g]=d+w; heapq.heappush(h,(d+w,g,c))
if __name__=='__main__':
    np.save('cls.npy',cls)
    pal=np.array([[40,40,200],[80,120,255],[120,170,220],[60,60,60],[60,200,255],[0,220,120],[200,90,40],[200,60,180],[0,255,255],[0,160,200],[255,255,255],[255,120,120],[0,120,255]])
    out=[]
    for ax,sg,dep in((0,1,(1,1)),(0,-1,(1,-1)),(1,1,(0,-1)),(1,-1,(0,1))):
        k=430; im=np.full((900,740,3),30,np.uint8); P=np.c_[370+sg*V[:,ax]*k,885-V[:,2]*k]; dd=(V[:,dep[0]]*dep[1])[F].mean(1)
        for i in np.argsort(-dd): cv2.fillConvexPoly(im,np.round(P[F[i]]*16).astype(np.int32),(pal[cls[i]]*(.4+.6*abs(fn[i]@[.3,.8,.5]))).tolist() if cls[i]>=0 else (0,255,0),shift=4)
        out.append(im)
    cv2.imwrite('seg.jpg',np.hstack(out)); print({k:int((cls==i).sum()) for k,i in C.items()},(cls<0).sum())
