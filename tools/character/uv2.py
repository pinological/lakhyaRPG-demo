import bpy,sys,math,numpy as np,bmesh
d=sys.argv[-1]; bpy.ops.wm.open_mainfile(filepath=d+'/uv.blend'); o=bpy.data.objects['Lakhya']; me=o.data; c=np.load(d+'/cls.npy')
a=me.attributes.new('cls','INT','FACE'); a.data.foreach_set('value',c.astype(np.int32))
bm=bmesh.new(); bm.from_mesh(me); la=bm.faces.layers.int['cls']; bmesh.ops.delete(bm,geom=[f for f in bm.faces if f[la]==12],context='FACES')
bm.to_mesh(me); bm.free()
bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.normals_make_consistent(inside=False) if False else None
bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=0.0015); bpy.ops.object.mode_set(mode='OBJECT')
V=np.array([v.co[:] for v in me.vertices]);N=np.array([v.normal[:] for v in me.vertices]);F=np.array([p.vertices[:] for p in me.polygons]);uv=np.array([[me.uv_layers[0].data[l].uv[:] for l in p.loop_indices] for p in me.polygons])
cc=np.zeros(len(F),np.int32); me.attributes['cls'].data.foreach_get('value',cc)
np.savez(d+'/m2.npz',V=V,N=N,F=F,UV=uv,cls=cc); me.materials.clear(); m=bpy.data.materials.new('Lakhya'); me.materials.append(m)
bpy.ops.wm.save_as_mainfile(filepath=d+'/body.blend')
bpy.ops.export_scene.gltf(filepath=d+'/body.glb',export_format='GLB'); print('OK',len(V),len(F))
