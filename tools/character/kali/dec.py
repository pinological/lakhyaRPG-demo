import bpy,sys,math,numpy as np
from mathutils import Matrix
d,out=sys.argv[-2:]; bpy.ops.wm.open_mainfile(filepath=d+'/kali0.blend'); o=[x for x in bpy.data.objects if x.type=='MESH'][0]; bpy.context.view_layer.objects.active=o; o.select_set(True); me=o.data
def dec(r): m=o.modifiers.new('d','DECIMATE'); m.ratio=r; bpy.ops.object.modifier_apply(modifier='d')
n0=len(me.polygons); dec(.1); n1=len(o.data.polygons); me=o.data; me.name='Kali'; o.name='Kali'; me.transform(o.matrix_world); o.matrix_world=Matrix.Identity(4)
z=min(v.co.z for v in me.vertices); me.transform(Matrix.Translation((0,0,-z))); [setattr(p,'use_smooth',True) for p in me.polygons]
if 'custom_normal' in me.attributes: me.attributes.remove(me.attributes['custom_normal'])
print('TENTH',n0,n1); 
for im in list(bpy.data.images): bpy.data.images.remove(im)
me.materials.clear(); me.materials.append(bpy.data.materials.new('Kali')); bpy.ops.export_scene.gltf(filepath=d+'/kali_10pct.glb',export_format='GLB',use_selection=True); bpy.ops.wm.save_as_mainfile(filepath=d+'/kali10.blend')
dec(26000/n1); print('GAME',len(o.data.polygons),len(o.data.vertices)); bpy.ops.wm.save_as_mainfile(filepath=d+'/kaligame.blend'); bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',use_selection=True)
# height field normal: carry fine fur relief of the tenth-size mesh onto the light one
