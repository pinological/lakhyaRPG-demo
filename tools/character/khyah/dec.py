import bpy,sys,math,time,numpy as np
from mathutils import Matrix
d=sys.argv[-1]; t=time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=sys.argv[-2]); o=[x for x in bpy.data.objects if x.type=='MESH'][0]; bpy.context.view_layer.objects.active=o; o.select_set(True)
def dec(r): m=o.modifiers.new('d','DECIMATE'); m.ratio=r; bpy.ops.object.modifier_apply(modifier='d'); print('DEC',len(o.data.polygons),round(time.time()-t,1),flush=True)
dec(.1); me=o.data; me.transform(Matrix.Rotation(-math.pi/2,4,'Z')@o.matrix_world); o.matrix_world=Matrix.Identity(4); P=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',P); P=P.reshape(-1,3); s=2/(np.ptp(P[:,2])); me.transform(Matrix.Scale(s,4)@Matrix.Translation((0,0,-P[:,2].min())))
if 'custom_normal' in me.attributes: me.attributes.remove(me.attributes['custom_normal'])
o.name='KhyahHigh'; hi=o; lo=o.copy(); lo.data=o.data.copy(); bpy.context.scene.collection.objects.link(lo); lo.name='Khyah'; o.select_set(False); o=lo; o.select_set(True); bpy.context.view_layer.objects.active=o; dec(18000/len(o.data.polygons)); hi.hide_render=True; bpy.ops.wm.save_as_mainfile(filepath=d+'/khy0.blend')
P=np.array([v.co for v in o.data.vertices]); print('BB',P.min(0).round(3),P.max(0).round(3))
sc=bpy.context.scene; sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.show_cavity=True; sc.render.resolution_x=640; sc.render.resolution_y=960; c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera=c; c.data.type='ORTHO'; c.data.ortho_scale=2.06
for i,a in enumerate((0,90,180,270)): r=math.radians(a); c.location=(math.sin(r)*6,-math.cos(r)*6,1); c.rotation_euler=(math.pi/2,0,r); sc.render.filepath=d+f'/v{i}.png'; bpy.ops.render.render(write_still=True)
