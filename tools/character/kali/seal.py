"""Kali, step 1: join the pieces of the original scan, close every gap, slim her down as ONE closed skin, new texture layout.
blender -b --factory-startup -P seal.py -- <workdir>   needs kali0.blend. She keeps the pose she was scanned in; straight.py straightens the finished skin"""
import bpy,bmesh,sys,numpy as np
from mathutils import Matrix
d=sys.argv[-1]; bpy.ops.wm.open_mainfile(filepath=d+'/kali0.blend'); o=[x for x in bpy.data.objects if x.type=='MESH'][0]; bpy.context.view_layer.objects.active=o; o.select_set(True); me=o.data
me.transform(o.matrix_world); o.matrix_world=Matrix.Identity(4); me.transform(Matrix.Translation((0,0,-min(v.co.z for v in me.vertices))))
if 'custom_normal' in me.attributes: me.attributes.remove(me.attributes['custom_normal'])
me.update(); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
me.name=o.name='High'
low=o.copy(); low.data=me.copy(); low.name=low.data.name='Kali'; bpy.context.scene.collection.objects.link(low); bm=bmesh.new(); bm.from_mesh(low.data)
op=lambda:[e for e in bm.edges if len(e.link_faces)==1]
bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4); print('OPEN joined',len(op()))
for r in (3e-4,6e-4,1e-3,1.6e-3): bmesh.ops.remove_doubles(bm,verts=list({v for e in op() for v in e.verts}),dist=r); print('OPEN',r,len(op()))
for _ in range(4):
    bad=[e for e in bm.edges if len(e.link_faces)>2]
    if bad: bmesh.ops.delete(bm,geom=list({f for e in bad for f in e.link_faces if f.calc_area()<2e-6} or {f for e in bad for f in e.link_faces}),context='FACES')
    bmesh.ops.holes_fill(bm,edges=op(),sides=0); print('OPEN filled',len(op()),'over-shared',sum(len(e.link_faces)>2 for e in bm.edges))
bmesh.ops.triangulate(bm,faces=bm.faces); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(low.data); bm.free()
bpy.ops.object.select_all(action='DESELECT'); low.select_set(True); bpy.context.view_layer.objects.active=low
while low.data.uv_layers: low.data.uv_layers.remove(low.data.uv_layers[0])
m=low.modifiers.new('d','DECIMATE'); m.ratio=24000/len(low.data.polygons); m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d')
bm=bmesh.new(); bm.from_mesh(low.data); print('GAME faces',len(bm.faces),'verts',len(bm.verts),'open',len(op()),'over-shared',sum(len(e.link_faces)>2 for e in bm.edges)); bm.free()
bpy.ops.wm.save_as_mainfile(filepath=d+'/low.blend')
