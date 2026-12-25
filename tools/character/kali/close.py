"""Kali, step 2: the last few holes in the slim skin, then a fresh texture layout. blender -b -P close.py -- <workdir>"""
import bpy,bmesh,sys
d=sys.argv[-1]; bpy.ops.wm.open_mainfile(filepath=d+'/low.blend'); o=bpy.data.objects['Kali']; bm=bmesh.new(); bm.from_mesh(o.data)
op=lambda:[e for e in bm.edges if len(e.link_faces)==1]; bad=lambda:[e for e in bm.edges if len(e.link_faces)>2]
for k in range(8):
    b=bad()
    if not b and not op(): break
    if b: # of the faces that share one edge, keep the two largest
        kill=set()
        for e in b: kill|=set(sorted(e.link_faces,key=lambda f:-f.calc_area())[2:])
        bmesh.ops.delete(bm,geom=list(kill),context='FACES')
    loose=[e for e in bm.edges if not e.link_faces]
    if loose: bmesh.ops.delete(bm,geom=loose,context='EDGES')
    v=list({v for e in op() for v in e.verts}); bmesh.ops.remove_doubles(bm,verts=v,dist=.0015*(1+k*.5)); bmesh.ops.holes_fill(bm,edges=op(),sides=0)
    left=[l for l in op()]
    if left: bmesh.ops.contextual_create(bm,geom=left)
    bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3]); print('PASS',k,'open',len(op()),'over',len(bad()))
bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
seen=set(); isl=[]; bm.faces.ensure_lookup_table()
for f in bm.faces:
    if f in seen: continue
    st=[f]; seen.add(f); g=[]
    while st:
        a=st.pop(); g.append(a)
        for e in a.edges:
            for x in e.link_faces:
                if x not in seen: seen.add(x); st.append(x)
    isl.append(g)
isl.sort(key=len,reverse=True); print('PARTS',[len(g) for g in isl][:12]); 
for g in isl[1:]:
    if len(g)<12: bmesh.ops.delete(bm,geom=g,context='FACES')
print('DONE faces',len(bm.faces),'verts',len(bm.verts),'open',len(op()),'volume',round(bm.calc_volume(),4)); bm.to_mesh(o.data); bm.free(); me=o.data
[setattr(p,'use_smooth',True) for p in me.polygons]
for h in bpy.data.objects: h.select_set(h==o); 
bpy.context.view_layer.objects.active=o
while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
# the layout is cut on a smoothed copy of her shape: cut on the furry surface itself it falls into thousands of scraps
import numpy as np
P=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',P); Q=P.reshape(-1,3).copy(); E=np.empty(len(me.edges)*2,'i4'); me.edges.foreach_get('vertices',E); E=E.reshape(-1,2); deg=np.bincount(E.ravel(),minlength=len(Q))[:,None]
for _ in range(60): A=np.zeros_like(Q); np.add.at(A,E[:,0],Q[E[:,1]]); np.add.at(A,E[:,1],Q[E[:,0]]); Q=.4*Q+.6*A/deg
me.vertices.foreach_set('co',Q.ravel()); me.update(); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.002,area_weight=.6); bpy.ops.object.mode_set(mode='OBJECT'); me.vertices.foreach_set('co',P); me.update()
# even out the scale on the real shape, pack again; the top strip stays empty for the collar
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
u=me.uv_layers[0].data; uv=np.empty(len(u)*2,'f4'); u.foreach_get('uv',uv); uv=uv.reshape(-1,2); uv=(uv-uv.min(0))/(uv.max(0)-uv.min(0)).max(); uv[:,1]*=.975; u.foreach_set('uv',uv.ravel())
li=np.empty(len(me.loops),'i4'); me.loops.foreach_get('vertex_index',li); par=list(range(len(me.polygons))); key={}
def f(x):
    while par[x]!=x: par[x]=par[par[x]]; x=par[x]
    return x
for g in me.polygons:
    for l in g.loop_indices:
        k=(li[l],round(float(uv[l][0]),5),round(float(uv[l][1]),5))
        if k in key: par[f(g.index)]=f(key[k])
        else: key[k]=g.index
n=np.bincount([f(i) for i in range(len(par))]); n=np.sort(n[n>0])[::-1]; print('ISLANDS',len(n),n[:14])
bpy.ops.wm.save_as_mainfile(filepath=d+'/closed.blend')
