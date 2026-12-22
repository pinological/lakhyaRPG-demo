"""Lit preview of a character with its exported maps: python-free check of what the game will show."""
import bpy,sys,math
d,name=sys.argv[-2:]; bpy.ops.wm.open_mainfile(filepath=d+'/uv.blend'); o=bpy.data.objects[name]; m=bpy.data.materials.new('L'); m.use_nodes=True; t=m.node_tree; b=t.nodes['Principled BSDF']
def tx(f,nc): i=t.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(d+'/'+f); i.image.colorspace_settings.name='Non-Color' if nc else 'sRGB'; return i
t.links.new(tx('albedo.png',0).outputs[0],b.inputs['Base Color']); q=t.nodes.new('ShaderNodeSeparateColor'); t.links.new(tx('orm.png',1).outputs[0],q.inputs[0]); t.links.new(q.outputs[1],b.inputs['Roughness']); t.links.new(q.outputs[2],b.inputs['Metallic']); n=t.nodes.new('ShaderNodeNormalMap'); t.links.new(tx('normal.png',1).outputs[0],n.inputs[1]); t.links.new(n.outputs[0],b.inputs['Normal'])
o.data.materials.clear(); o.data.materials.append(m); o.hide_render=False
for x in bpy.data.objects:
    if x.type=='MESH' and x!=o: x.hide_render=True
sc=bpy.context.scene; sc.render.engine='BLENDER_EEVEE'; sc.view_settings.view_transform='AgX'; sc.render.resolution_x=640; sc.render.resolution_y=1000; w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.30,.34,.42,1); w.node_tree.nodes['Background'].inputs[1].default_value=.9
piv=bpy.data.objects.new('p',None); sc.collection.objects.link(piv)
for l,e,c,s in(((-2.5,-3,3.2),260,(1,.93,.85),1.5),((3,-1.5,1.6),110,(.7,.8,1),2),((1.5,3,3),260,(.8,.87,1),1)):
    L=bpy.data.lights.new('l','AREA'); L.energy=e; L.color=c; L.size=s; k=bpy.data.objects.new('l',L); sc.collection.objects.link(k); k.location=l; k.parent=piv; k.rotation_euler=(__import__('mathutils').Vector((0,0,1))-k.location).to_track_quat('-Z','Y').to_euler()
c=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera=c; c.data.type='ORTHO'
for i,(a,z,s) in enumerate(((0,1,2.06),(50,1,2.06),(120,1,2.06),(180,1,2.06),(240,1,2.06),(300,1,2.06),(15,1.62,.85),(180,.9,1.1))): r=math.radians(a); piv.rotation_euler=(0,0,r); c.data.ortho_scale=s; c.location=(math.sin(r)*5,-math.cos(r)*5,z); c.rotation_euler=(math.pi/2,0,r); sc.render.filepath=d+f'/p{i}.png'; bpy.ops.render.render(write_still=True)
