"""Khyah: 10k game mesh with UVs; normal and shadow maps baked from the 500k one."""
import bpy,sys,math,time,numpy as np
d=sys.argv[-1]; t=time.time(); bpy.ops.wm.open_mainfile(filepath=d+'/khy0.blend'); hi=bpy.data.objects['KhyahHigh']; o=bpy.data.objects['Khyah']; sc=bpy.context.scene
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
m=o.modifiers.new('d','DECIMATE'); m.ratio=11000/len(o.data.polygons); bpy.ops.object.modifier_apply(modifier='d'); me=o.data; print('LOW',len(me.polygons),len(me.vertices))
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.003); bpy.ops.object.mode_set(mode='OBJECT')
for x in(o,hi): [setattr(p,'use_smooth',True) for p in x.data.polygons]
V=np.array([v.co for v in me.vertices]); N=np.array([v.normal for v in me.vertices]); F=np.array([p.vertices[:] for p in me.polygons]); UV=np.array([[me.uv_layers[0].data[l].uv[:] for l in p.loop_indices] for p in me.polygons]); np.savez(d+'/mesh.npz',V=V,N=N,F=F,UV=UV)
mt=bpy.data.materials.new('Khyah'); mt.use_nodes=True; me.materials.clear(); me.materials.append(mt); tn=mt.node_tree.nodes.new('ShaderNodeTexImage'); mt.node_tree.nodes.active=tn
sc.render.engine='CYCLES'
try:
    pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='OPTIX'; pr.get_devices(); [setattr(x,'use',x.type!='CPU') for x in pr.devices]; sc.cycles.device='GPU'
except Exception as e: print('CPU',e)
hi.hide_render=False; hi.select_set(True); bk=sc.render.bake; bk.use_selected_to_active=True; bk.cage_extrusion=.02; bk.max_ray_distance=.05; bk.margin=12
for n,ty,s in(('normal','NORMAL',1),('ao','AO',48)):
    im=bpy.data.images.new(n,2048,2048,is_data=True); tn.image=im; sc.cycles.samples=s; bpy.ops.object.bake(type=ty); im.filepath_raw=d+f'/hp_{n}.png'; im.file_format='PNG'; im.save(); print('BAKED',n,round(time.time()-t,1),flush=True)
bpy.data.objects.remove(hi); bpy.ops.wm.save_as_mainfile(filepath=d+'/uv.blend')
