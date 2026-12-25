"""Kali, step 3: carry one picture from the scan's texture layout to the new one. blender -b -P bake.py -- <workdir> albedo|emissive|orm|normal"""
import bpy,sys
d,k=sys.argv[-2:]; bpy.ops.wm.open_mainfile(filepath=d+'/closed.blend'); hi,lo=bpy.data.objects['High'],bpy.data.objects['Kali']; s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=1 if k!='normal' else 4; s.cycles.device='CPU'; s.render.threads_mode='FIXED'; s.render.threads=6
R=1024 if k=='orm' else 2048
def mat(o,n): m=bpy.data.materials.new(n); m.use_nodes=True; o.data.materials.clear(); o.data.materials.append(m); [setattr(p,'material_index',0) for p in o.data.polygons]; m.node_tree.nodes.clear(); return m.node_tree
t=mat(hi,'hi'); N=t.nodes; i=N.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(f'{d}/kali_{k}.png'); out=N.new('ShaderNodeOutputMaterial')
if k!='albedo' and k!='emissive': i.image.colorspace_settings.name='Non-Color'
if k=='normal': n=N.new('ShaderNodeNormalMap'); b=N.new('ShaderNodeBsdfDiffuse'); t.links.new(i.outputs[0],n.inputs['Color']); t.links.new(n.outputs[0],b.inputs['Normal']); t.links.new(b.outputs[0],out.inputs[0])
else: e=N.new('ShaderNodeEmission'); t.links.new(i.outputs[0],e.inputs[0]); t.links.new(e.outputs[0],out.inputs[0])
t=mat(lo,'lo'); im=bpy.data.images.new('b',R,R,alpha=False); im.colorspace_settings.name='sRGB' if k in('albedo','emissive') else 'Non-Color'; x=t.nodes.new('ShaderNodeTexImage'); x.image=im; t.nodes.active=x
s.view_settings.view_transform='Standard'
for o in bpy.data.objects: o.select_set(o in(hi,lo)); o.hide_render=False; o.hide_set(False)
bpy.context.view_layer.objects.active=lo; b=s.render.bake; b.use_selected_to_active=True; b.cage_extrusion=.006; b.max_ray_distance=.015; b.margin=8; b.normal_g='POS_Y'
bpy.ops.object.bake(type='NORMAL' if k=='normal' else 'EMIT'); im.filepath_raw=f'{d}/new_{k}.png'; im.file_format='PNG'; im.save(); print('BAKED',k)
