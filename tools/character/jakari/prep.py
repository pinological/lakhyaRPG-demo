"""Jakari: turn him to face front, scale to the game, unwrap, dump arrays. blender -b -P prep.py -- <folder with jakari.fbx>"""
import bpy,sys,math,numpy as np; T=__import__('os').environ['TOOLS']; sys.path.insert(0,T)
from charts import charts
from mathutils import Matrix
import bmesh
d=sys.argv[-1]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=d+'/jakari.fbx'); o=[x for x in bpy.data.objects if x.type=='MESH'][0]; me=o.data; o.name='Jakari'
SC=2.05; me.transform(Matrix.Scale(SC,4)@Matrix.Rotation(-math.pi/2+math.radians(16),4,'Z')@o.matrix_world); o.matrix_world=Matrix(); V=np.array([v.co for v in me.vertices]); feet=V[V[:,2]<V[:,2].min()+.25]; me.transform(Matrix.Translation((-(feet[:,0].min()+feet[:,0].max())/2,-(feet[:,1].min()+feet[:,1].max())/2-.03,-V[:,2].min())))
n=len(me.vertices); par=list(range(n))
def f(a):
    while par[a]!=a: par[a]=par[par[a]]; a=par[a]
    return a
for e in me.edges: par[f(e.vertices[0])]=f(e.vertices[1])
root=np.array([f(i) for i in range(n)]); u,inv,cnt=np.unique(root,return_inverse=True,return_counts=True); order=np.argsort(-cnt,kind='stable'); rank=np.empty_like(order); rank[order]=np.arange(len(order)); L=rank[inv]
bm=bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); lay=bm.verts.layers.int.new('isl')
for v in bm.verts: v[lay]=int(L[v.index])
bmesh.ops.triangulate(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
if not me.uv_layers: me.uv_layers.new(name='UVMap')
charts(o,small=14,headz=1.62,headx=.2,boost=1.7); bpy.ops.object.shade_smooth()
V=np.array([v.co for v in me.vertices]); N=np.array([v.normal for v in me.vertices]); F=np.array([p.vertices[:] for p in me.polygons]); uv=np.array([[me.uv_layers[0].data[l].uv[:] for l in p.loop_indices] for p in me.polygons]); L=np.array([x.value for x in me.attributes['isl'].data])
np.savez(d+'/mesh.npz',V=V,N=N,F=F,UV=uv,L=L); bpy.ops.wm.save_as_mainfile(filepath=d+'/uv.blend'); print('OK',V.shape,F.shape,V.min(0),V.max(0))
