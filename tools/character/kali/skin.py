"""Kali, steps 4a and 5. blender -b -P skin.py -- <workdir> dump   then straight.py, then   -- <workdir> build   writes <workdir>/kali.glb"""
import bpy,sys,os,numpy as np
from mathutils import Matrix
d,mode=sys.argv[-2:]; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from bones import B
bpy.ops.wm.open_mainfile(filepath=d+'/closed.blend'); o=bpy.data.objects['Kali']; me=o.data
if mode=='dump':
    P=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',P); np.save(d+'/low_P.npy',P.reshape(-1,3).astype('f8')); np.save(d+'/low_T.npy',np.array([p.vertices[:] for p in me.polygons]))
    bpy.ops.import_scene.gltf(filepath=d+'/old.glb'); q=[x for x in bpy.context.selected_objects if x.type=='MESH'][0]; np.save(d+'/old_A.npy',np.array([q.matrix_world@v.co for v in q.data.vertices])); print('DUMPED',len(me.vertices)); sys.exit()
bpy.data.objects.remove(bpy.data.objects['High']); z=np.load(d+'/W2.npz'); P=z['P']; assert len(P)==len(me.vertices); me.vertices.foreach_set('co',P.astype('f4').ravel()); me.update()
if 'custom_normal' in me.attributes: me.attributes.remove(me.attributes['custom_normal'])
me.materials.clear(); me.materials.append(bpy.data.materials.new('Kali'))
ar=bpy.data.armatures.new('KaliRig'); a=bpy.data.objects.new('KaliRig',ar); bpy.context.scene.collection.objects.link(a); bpy.context.view_layer.objects.active=a; bpy.ops.object.mode_set(mode='EDIT')
for n,(h,t,r) in B.items(): b=ar.edit_bones.new(n); b.head=h; b.tail=t
bpy.ops.object.mode_set(mode='OBJECT'); vg=[o.vertex_groups.new(name=str(n)) for n in z['names']]
for v in range(len(P)):
    for i,w in zip(z['i'][v],z['w'][v]):
        if w>0: vg[i].add([v],float(w),'REPLACE')
o.parent=a; m=o.modifiers.new('a','ARMATURE'); m.object=a; bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=d+'/kali.glb',export_format='GLB',use_selection=True,export_animations=False,export_def_bones=False); bpy.ops.wm.save_as_mainfile(filepath=d+'/rigged.blend'); print('KALI OK',len(P))
