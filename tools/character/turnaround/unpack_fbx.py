"""Any FBX to src.obj. blender -b -P unpack_fbx.py -- <folder with src.fbx>"""
import bpy,sys,numpy as np
d=sys.argv[-1]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=d+'/src.fbx')
o=''; b=0
for x in bpy.data.objects:
    print('OBJ',x.name,x.type,x.dimensions[:] if x.type=='MESH' else '')
    if x.type!='MESH': continue
    me=x.data; me.calc_loop_triangles(); print('MESH',len(me.vertices),len(me.loop_triangles),'uv',len(me.uv_layers),'mats',len(me.materials))
    for v in me.vertices: p=x.matrix_world@v.co; o+=f'v {p.x} {p.y} {p.z}\n'
    for t in me.loop_triangles: o+='f '+' '.join(str(i+1+b) for i in t.vertices)+'\n'
    b+=len(me.vertices)
open(d+'/src.obj','w').write(o)
