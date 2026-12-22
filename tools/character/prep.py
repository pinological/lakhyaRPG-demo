# import, orient (+X front -> -Y front), feet on ground, UV unwrap, dump arrays
import bpy,sys,math,mathutils,numpy as np
f,out=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f)
o=[o for o in bpy.data.objects if o.type=='MESH'][0]; bpy.context.view_layer.objects.active=o; o.select_set(True)
o.name='Lakhya'; S=2.0
M=mathutils.Matrix.Rotation(-math.pi/2,4,'Z')@o.matrix_world
o.data.transform(M); o.matrix_world=mathutils.Matrix.Identity(4)
z=min(v.co.z for v in o.data.vertices); o.data.transform(mathutils.Matrix.Scale(S,4)@mathutils.Matrix.Translation((0,0,-z)))
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.quads_convert_to_tris(); 
bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=0.003,area_weight=0.0)
bpy.ops.object.mode_set(mode='OBJECT'); bpy.ops.object.shade_smooth()
me=o.data; n=len(me.vertices)
V=np.array([v.co[:] for v in me.vertices]); N=np.array([v.normal[:] for v in me.vertices])
F=np.array([p.vertices[:] for p in me.polygons]); uv=np.array([[me.uv_layers[0].data[l].uv[:] for l in p.loop_indices] for p in me.polygons])
np.savez(out+'/mesh.npz',V=V,N=N,F=F,UV=uv); bpy.ops.wm.save_as_mainfile(filepath=out+'/uv.blend'); print('OK',V.min(0),V.max(0),F.shape)
