"""Kali: straighten her body, give her flat (parentless) bones and the measured weights. The game poses her with IK."""
import bpy,sys,numpy as np
d=sys.argv[-1]; sys.path.insert(0,d); from bones import B
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=d+'/../old/kali.glb'); o=[x for x in bpy.data.objects if x.type=='MESH'][0]; z=np.load(d+'/W.npz'); P=z['P']; me=o.data; assert len(me.vertices)==len(P)
from mathutils import Matrix
o.parent=None; o.matrix_world=Matrix.Identity(4); me.vertices.foreach_set('co',P.astype('f4').ravel())
if 'custom_normal' in me.attributes: me.attributes.remove(me.attributes['custom_normal'])
[setattr(p,'use_smooth',True) for p in me.polygons]; me.update()
ar=bpy.data.armatures.new('KaliRig'); a=bpy.data.objects.new('KaliRig',ar); bpy.context.scene.collection.objects.link(a); bpy.context.view_layer.objects.active=a; bpy.ops.object.mode_set(mode='EDIT')
for n,(h,t,r) in B.items(): b=ar.edit_bones.new(n); b.head=h; b.tail=t
bpy.ops.object.mode_set(mode='OBJECT'); names=[str(n) for n in z['names']]; vg=[o.vertex_groups.new(name=n) for n in names]
for v in range(len(P)):
    for i,w in zip(z['i'][v],z['w'][v]):
        if w>0: vg[i].add([v],float(w),'REPLACE')
o.parent=a; m=o.modifiers.new('a','ARMATURE'); m.object=a; bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=d+'/kali.glb',export_format='GLB',use_selection=True,export_animations=False,export_def_bones=False); print('KALI OK',len(P))
