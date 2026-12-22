import bpy,sys
d=sys.argv[-1]; bpy.ops.wm.open_mainfile(filepath=d+'/uv.blend'); o=bpy.data.objects['Kichkandi']; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.export_scene.gltf(filepath=d+'/low.glb',use_selection=True); print('EXPORTED')
