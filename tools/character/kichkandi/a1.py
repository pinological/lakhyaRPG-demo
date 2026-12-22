import bpy,bmesh,sys,math,numpy as np
from mathutils import Matrix
from collections import defaultdict
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath='k.fbx'); o=[x for x in bpy.data.objects if x.type=='MESH'][0]; me=o.data; me.transform(Matrix.Rotation(-math.pi/2,4,'Z')@o.matrix_world); o.matrix_world=Matrix.Identity(4); z=min(v.co.z for v in me.vertices); me.transform(Matrix.Scale(2,4)@Matrix.Translation((0,0,-z)))
bm=bmesh.new(); bm.from_mesh(me); seen=set(); I=[]
for v in bm.verts:
    if v in seen: continue
    st=[v]; seen.add(v); isl=[]
    while st:
        x=st.pop(); isl.append(x)
        for e in x.link_edges:
            y=e.other_vert(x)
            if y not in seen: seen.add(y); st.append(y)
    I.append(isl)
I.sort(key=lambda i:-len(i)); print('N',len(I))
for k,i in enumerate(I[:60]): P=np.array([v.co for v in i]); print('I',k,len(i),P.min(0).round(3),P.max(0).round(3))
for s in(-1,1):
    for zz in(.1,.13,.16,.2,.24,.28):
        P=np.array([v.co for i in I for v in i if v.co.x*s>0 and abs(v.co.z-zz)<.015]); print('Z',s,zz,len(P),P.min(0).round(3),P.max(0).round(3)) if len(P) else None
bpy.ops.wm.save_as_mainfile(filepath='k0.blend')
sc=bpy.context.scene; sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.show_cavity=True; sc.display.shading.color_type='RANDOM' if 0 else 'MATERIAL'; sc.render.resolution_x=700; sc.render.resolution_y=500
c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera=c; c.data.type='ORTHO'; c.data.ortho_scale=.62
for i,a in enumerate((0,90,180)): r=math.radians(a); c.location=(math.sin(r)*5,-math.cos(r)*5,.19); c.rotation_euler=(math.pi/2,0,r); sc.render.filepath=sys.argv[-1]+f'/f{i}.png'; bpy.ops.render.render(write_still=True)
