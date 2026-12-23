"""A turnaround character (WHO=name): number the loose parts, unwrap, dump arrays. TOOLS=tools/character blender -b -P prep.py -- <folder with pick.npz>"""
import bpy,sys,os,numpy as np
sys.path.insert(0,os.environ['TOOLS']); from charts import charts
d=sys.argv[-1]; bpy.ops.wm.read_factory_settings(use_empty=True); q=np.load(d+'/pick.npz'); who=os.environ.get('WHO','Masan'); me=bpy.data.meshes.new(who); me.from_pydata(q['V'].tolist(),[],q['F'].tolist()); me.update(); o=bpy.data.objects.new(who,me); bpy.context.scene.collection.objects.link(o)
n=len(me.vertices); par=list(range(n))
def f(a):
    while par[a]!=a: par[a]=par[par[a]]; a=par[a]
    return a
for e in me.edges: par[f(e.vertices[0])]=f(e.vertices[1])
u,inv,cnt=np.unique([f(i) for i in range(n)],return_inverse=True,return_counts=True); order=np.argsort(-cnt,kind='stable'); rank=np.empty_like(order); rank[order]=np.arange(len(order)); L=rank[inv]; me.attributes.new('isl','INT','POINT').data.foreach_set('value',L.astype('i')); me.uv_layers.new(name='UVMap'); charts(o,small=14,headz=1.62,headx=.2,boost=1.6); [setattr(p,'use_smooth',True) for p in me.polygons]
V=np.array([v.co for v in me.vertices]); N=np.array([v.normal for v in me.vertices]); F=np.array([p.vertices[:] for p in me.polygons]); uv=np.array([[me.uv_layers[0].data[l].uv[:] for l in p.loop_indices] for p in me.polygons])
for i in range(min(9,L.max()+1)): print('isl',i,(L==i).sum(),V[L==i].min(0).round(2),V[L==i].max(0).round(2))
np.savez(d+'/mesh.npz',V=V,N=N,F=F,UV=uv,L=L); bpy.ops.wm.save_as_mainfile(filepath=d+'/uv.blend'); print('OK',L.max()+1)
