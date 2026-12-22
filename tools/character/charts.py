"""Few, large UV pieces: grow charts over smoothed face directions, then unwrap each with minimum stretch."""
import bpy,numpy as np,heapq,math,time
def charts(o,cone=.30,small=60,smooth=14,headz=None,headx=9,boost=1.0,margin=.004):
    t=time.time(); me=o.data; nf=len(me.polygons); N=np.array([p.normal for p in me.polygons]); A=np.array([p.area for p in me.polygons]); C=np.array([p.center for p in me.polygons]); ek={}
    for p in me.polygons:
        for k in p.edge_keys: ek.setdefault(k,[]).append(p.index)
    E=np.array([v[:2] for v in ek.values() if len(v)>=2]); S=N*A[:,None]
    for _ in range(smooth):
        Q=S.copy(); np.add.at(Q,E[:,0],S[E[:,1]]); np.add.at(Q,E[:,1],S[E[:,0]]); n=np.linalg.norm(Q,axis=1)[:,None]+1e-12; S=Q/n*A[:,None]
    S/=np.linalg.norm(S,axis=1)[:,None]+1e-12; adj=[[] for _ in range(nf)]
    for a,b in E: adj[a].append(b); adj[b].append(a)
    lab=-np.ones(nf,int); k=0
    for s in np.argsort(-A):
        if lab[s]>=0: continue
        m=S[s]*A[s]; h=[(0,s)]
        while h:
            c,f=heapq.heappop(h)
            if lab[f]>=0: continue
            d=1-S[f]@(m/np.linalg.norm(m))
            if d>cone+.35: continue
            if d>cone and lab[s]>=0: continue
            lab[f]=k; m=m+S[f]*A[f]
            for g in adj[f]:
                if lab[g]<0: heapq.heappush(h,(1-S[g]@(m/np.linalg.norm(m)),g))
        k+=1
    for _ in range(12):                                             # fold scraps into the neighbour they share most edges with
        cnt=np.bincount(lab,minlength=k); ch=0
        for q in np.flatnonzero((cnt>0)&(cnt<small)):
            fs=np.flatnonzero(lab==q); w={}
            for f in fs:
                for g in adj[f]:
                    if lab[g]!=q: w[lab[g]]=w.get(lab[g],0)+1
            if w: lab[fs]=max(w,key=w.get); ch+=1
        if not ch: break
    for _ in range(4):                                              # straighten the borders
        for f in range(nf):
            l=[lab[g] for g in adj[f]]
            if len(l)>=2:
                u,c=np.unique(l,return_counts=True)
                if c.max()>=2 and u[c.argmax()]!=lab[f]: lab[f]=u[c.argmax()]
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; T3=np.array([[me.vertices[v].co[:] for v in p.vertices[:3]] for p in me.polygons]); W=A.copy()
    for rnd in range(9):
        for e in me.edges: q=ek.get(tuple(sorted(e.vertices)),[]); e.use_seam=bool(len(q)!=2 or lab[q[0]]!=lab[q[1]])
        while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
        me.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED',margin=.002); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.minimize_stretch(iterations=60); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
        U=np.array([[me.uv_layers[0].data[l].uv[:] for l in p.loop_indices[:3]] for p in me.polygons]); a1=U[:,1]-U[:,0]; a2=U[:,2]-U[:,0]; ar=(a1[:,0]*a2[:,1]-a1[:,1]*a2[:,0])/2; bad=[]
        for q in np.unique(lab):
            fs=np.flatnonzero(lab==q)
            if len(fs)<24: continue
            r=ar[fs]; sg=np.sign(np.median(r)) or 1; r=r*sg; w=A[fs]; k0=np.abs(r).sum()/w.sum(); d=np.abs(np.log2(np.clip(r/w/k0,1e-3,1e3))); b=(w*(d>1.25)).sum()/w.sum()                      # share of the surface squeezed or stretched past 2.4x, or folded over
            # overlap: draw the chart coarsely and compare painted area with the sum of its faces
            if b>.10: bad.append((q,fs,b))
        print('round',rnd,'charts',len(np.unique(lab)),'bad',len(bad),flush=True)
        if not bad or rnd==8: break
        nl=lab.max()+1
        for q,fs,b in bad:
            X=np.c_[(C[fs]-C[fs].mean(0))/C[fs].std(),S[fs]*1.2]; X-=X.mean(0); _,_,vt=np.linalg.svd(X*np.sqrt(A[fs])[:,None],full_matrices=False); t_=X@vt[0]; lab[fs[t_>0]]=nl; nl+=1
        # pieces that fell apart become their own charts, crumbs join a neighbour
        seen=np.zeros(nf,bool); L2=-np.ones(nf,int); k=0
        for f0 in range(nf):
            if seen[f0]: continue
            st=[f0]; seen[f0]=True
            while st:
                f=st.pop(); L2[f]=k
                for g in adj[f]:
                    if not seen[g] and lab[g]==lab[f]: seen[g]=True; st.append(g)
            k+=1
        lab=L2; cnt=np.bincount(lab)
        for q in np.argsort(cnt):
            if cnt[q]>=30: break
            fs=np.flatnonzero(lab==q); w={}
            for f in fs:
                for g in adj[f]:
                    if lab[g]!=q: w[lab[g]]=w.get(lab[g],0)+1
            if w: lab[fs]=max(w,key=w.get)
    if headz is not None:                                           # more pixels for the face
        uv=me.uv_layers[0].data
        for q in np.unique(lab):
            fs=np.flatnonzero(lab==q); c=(C[fs]*A[fs,None]).sum(0)/A[fs].sum()
            if c[2]>headz and abs(c[0])<headx:
                for f in fs:
                    for l in me.polygons[f].loop_indices: uv[l].uv=uv[l].uv*boost
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=margin,rotate=True,shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    U=np.array([[me.uv_layers[0].data[l].uv[:] for l in p.loop_indices[:3]] for p in me.polygons]); e1=U[:,1]-U[:,0]; e2=U[:,2]-U[:,0]; ar=(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0])/2; print('CHARTS',len(np.unique(lab)),'fill',round(np.abs(ar).sum(),2),'flipped',int((ar<0).sum()),'range',U.min().round(2),U.max().round(2),round(time.time()-t,1),flush=True); return lab
