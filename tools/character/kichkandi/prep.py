"""Kichkandi: turn the backwards feet back the way the art has them, unwrap, dump arrays."""
import bpy,sys,math,numpy as np; sys.path.insert(0,sys.argv[-1]+'/..'); from charts import charts
d=sys.argv[-1]; bpy.ops.wm.open_mainfile(filepath=d+'/k0.blend'); o=[x for x in bpy.data.objects if x.type=='MESH'][0]; me=o.data; o.name='Kichkandi'
n=len(me.vertices); par=list(range(n))
def find(a):
    while par[a]!=a: par[a]=par[par[a]]; a=par[a]
    return a
for e in me.edges: par[find(e.vertices[0])]=find(e.vertices[1])
root=np.array([find(i) for i in range(n)]); u,inv,cnt=np.unique(root,return_inverse=True,return_counts=True); order=np.argsort(-cnt,kind='stable'); rank=np.empty_like(order); rank[order]=np.arange(len(order)); L=rank[inv]
V=np.array([v.co for v in me.vertices]); flip=np.zeros(n,bool)
for r in range(len(u)):
    q=V[L==r]
    if len(q)==165 and q[:,2].min()<.02:   # a whole leg: its top is hidden inside the skirt
        a=q[(q[:,2]>.146)&(q[:,2]<.2)]; cy=(a[:,1].min()+a[:,1].max())/2; V[L==r,1]=2*cy-V[L==r,1]; flip|=L==r; print('LEG',r,'about y',round(cy,3))
me.vertices.foreach_set('co',V.astype('f4').ravel())
import bmesh; bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); bmesh.ops.reverse_faces(bm,faces=[f for f in bm.faces if flip[f.verts[0].index]]); lay=bm.verts.layers.int.new('isl')
for v in bm.verts: v[lay]=int(L[v.index])
bmesh.ops.triangulate(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
charts(o,small=24,headz=1.62,headx=.13,boost=1.6); bpy.ops.object.shade_smooth()
V=np.array([v.co for v in me.vertices]); N=np.array([v.normal for v in me.vertices]); F=np.array([p.vertices[:] for p in me.polygons]); uv=np.array([[me.uv_layers[0].data[l].uv[:] for l in p.loop_indices] for p in me.polygons]); L=np.array([x.value for x in me.attributes['isl'].data])
np.savez(d+'/mesh.npz',V=V,N=N,F=F,UV=uv,L=L); bpy.ops.wm.save_as_mainfile(filepath=d+'/uv.blend'); print('OK',V.shape,F.shape,V.min(0),V.max(0))
