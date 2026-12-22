"""Blender: turns Poly Haven's 3.9M-face jacaranda (CC0) into a game tree. Every frond becomes one card fitted to its real position.
   blender -b --factory-startup -P tools/build_tree.py -- <tree.gltf> <leaves_diff.jpg> public/models/tree.glb public/tex/leaves.webp"""
import bpy,sys,numpy as np
src,leaf,out,ltex=sys.argv[-4:]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
o=[x for x in bpy.data.objects if x.type=='MESH'][0]; me=o.data; me.transform(o.matrix_world); o.matrix_world.identity()
nv,nl,nf=len(me.vertices),len(me.loops),len(me.polygons); P=np.empty(nv*3,'f4'); me.vertices.foreach_get('co',P); P=P.reshape(-1,3)
lv=np.empty(nl,'i4'); me.loops.foreach_get('vertex_index',lv); uv=np.empty(nl*2,'f4'); me.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
ls=np.empty(nf,'i4'); me.polygons.foreach_get('loop_start',ls); lt=np.empty(nf,'i4'); me.polygons.foreach_get('loop_total',lt); mi=np.empty(nf,'i4'); me.polygons.foreach_get('material_index',mi)
names=[m.name for m in me.materials]; print('MATS',{n:int((mi==i).sum()) for i,n in enumerate(names)}); L=[i for i,n in enumerate(names) if 'leaves' in n][0]
# fronds = runs of vertices with no face spanning the boundary
fl=np.repeat(mi==L,lt); vv=lv; fid=np.repeat(np.arange(nf),lt); lo=np.full(nf,nv); hi=np.zeros(nf,int); np.minimum.at(lo,fid,vv); np.maximum.at(hi,fid,vv)
span=np.zeros(nv+1,int); np.add.at(span,lo,1); np.add.at(span,hi,-1); cut=np.flatnonzero(np.cumsum(span)[:nv]==0); st=np.r_[0,cut+1]; en=np.r_[cut+1,nv]; ok=en>st; st,en=st[ok],en[ok]
VU=np.zeros((nv,2),'f4'); VU[lv]=uv; isl=np.zeros(nv,bool); isl[lv[fl]]=True
C=[(a,b) for a,b in zip(st,en) if b-a>=12 and isl[a]]; print('FRONDS',len(C),'median verts',np.median([b-a for a,b in C]))
sc=8.5/P[:,2].max(); rng=np.random.default_rng(4); pick=rng.permutation(len(C))[:5200]; V=[];F=[];U=[];X=[]
grow=float(np.clip((len(C)/max(1,len(pick)))**.5,1,2.1)); print('GROW',grow)
for i in pick:
    a,b=C[i]; u=VU[a:b]; p=P[a:b]; A,_,rk,_=np.linalg.lstsq(np.c_[u,np.ones(b-a)],p,rcond=None)
    if rk<3: continue
    m,M=u.min(0),u.max(0)
    if (M-m).min()<.02: continue
    q=np.array([[m[0],m[1],1],[M[0],m[1],1],[M[0],M[1],1],[m[0],M[1],1]])@A; c=q.mean(0); d=np.linalg.norm(q-P[a:b].mean(0),axis=1); q=c+(q-c)*grow
    k=len(V); V+=list(q*sc); F.append((k,k+1,k+2,k+3)); U+=[(m[0],m[1]),(M[0],m[1]),(M[0],M[1]),(m[0],M[1])]; r=rng.random(); X+=[r]*4
me2=bpy.data.meshes.new('leaves'); me2.from_pydata([tuple(map(float,v)) for v in V],[],F); l=me2.uv_layers.new(name='UVMap'); l.data.foreach_set('uv',np.array(U,'f4').ravel())
at=me2.attributes.new('_SEED','FLOAT','POINT'); at.data.foreach_set('value',np.array(X,'f4'))
# round normals: the crown is lit as one soft volume rather than as thousands of flat cards
va=np.array(V); cen=np.array([va[:,0].mean(),va[:,1].mean(),va[:,2].min()+.35*np.ptp(va[:,2])]); n=va-cen; n/=np.linalg.norm(n,axis=1)[:,None]; me2.normals_split_custom_set_from_vertices(n.tolist())
lo2=bpy.data.objects.new('leaves',me2); bpy.context.scene.collection.objects.link(lo2); me2.materials.append(bpy.data.materials.new('leaf'))
# trunk and boughs: drop twigs too thin to see, then decimate
import bmesh; from mathutils import Matrix
T=[i for i,n in enumerate(names) if 'trunk' in n][0]; B=[i for i,n in enumerate(names) if 'branches' in n][0]
def wood(mat,target,least,weld):
    d=me.copy(); bm=bmesh.new(); bm.from_mesh(d); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index!=mat],context='FACES'); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=weld)  # weld texture seams so nothing tears open
    seen=set(); drop=[]; size=[]
    for v in bm.verts:
        if v in seen: continue
        st=[v]; seen.add(v); isl=[]
        while st:
            x=st.pop(); isl.append(x)
            for e in x.link_edges:
                y=e.other_vert(x)
                if y not in seen: seen.add(y); st.append(y)
        c=[x.co for x in isl]
        size.append((max(max(p[i] for p in c)-min(p[i] for p in c) for i in range(3)),len(isl),isl))
    size.sort(key=lambda q:-q[0]); tot=0   # longest boughs first, up to a vertex budget: twigs vanish behind the leaves anyway
    for e,n,isl in size:
        tot+=n
        if tot>least: drop+=isl
    bmesh.ops.delete(bm,geom=drop,context='VERTS'); bm.to_mesh(d); bm.free(); d.transform(Matrix.Scale(sc,4)); x=bpy.data.objects.new('w',d); bpy.context.scene.collection.objects.link(x); bpy.context.view_layer.objects.active=x; n=len(d.polygons)
    m=x.modifiers.new('d','DECIMATE'); m.ratio=min(1,target/max(1,n)); bpy.ops.object.modifier_apply(modifier='d'); d=x.data; d.materials.clear(); d.materials.append(bark); d.polygons.foreach_set('material_index',np.zeros(len(d.polygons),'i4')); z=np.array([v.co.z for v in d.vertices]); print('WOOD',names[mat],n,'->',len(d.polygons),'z',z.min(),z.max()); return x
bark=bpy.data.materials.new('bark'); w1=wood(T,2600,1e9,2e-4); w2=wood(B,6000,1e9,.035); bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='DESELECT'); w1.select_set(True); w2.select_set(True); bpy.context.view_layer.objects.active=w1; bpy.ops.object.join(); w1.name='trunk'; [setattr(p,'use_smooth',True) for p in w1.data.polygons]
im=bpy.data.images.load(leaf); w,h=im.size; px=np.empty(w*h*4,'f4'); im.pixels.foreach_get(px); px=px.reshape(h,w,4); al=np.clip((px[...,:3].max(2)-.07)/.08,0,1); avg=px[al>.9][:,:3].mean(0); px[...,:3]=px[...,:3]*al[...,None]+avg*(1-al[...,None]); px[...,3]=al
i2=bpy.data.images.new('leaves',w,h,alpha=True); i2.pixels.foreach_set(px.ravel()); i2.file_format='WEBP'; i2.filepath_raw=ltex; i2.save()
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_attributes=True,export_animations=False,export_materials='EXPORT')
