"""Blender: a Yomari, the Newar rice-flour dumpling of Yomari Punhi: a round belly, a long neck and a small three-pointed tail.
   blender -b --factory-startup -P tools/build_yomari.py -- out.glb [preview.png]"""
import bpy,sys,math
from mathutils import Vector as V
args=sys.argv[sys.argv.index('--')+1:]; bpy.ops.wm.read_factory_settings(use_empty=True); tau=2*math.pi
SEG=18
# (height, radius), from the bottom up; the last three turn in over the lip and down to the chaku
P=[(0,.0),(.012,.075),(.045,.125),(.095,.160),(.155,.170),(.215,.160),(.275,.134),(.330,.104),(.380,.080),(.425,.066),(.462,.068),(.488,.080),(.488,.066),(.476,.056)]
RIM=11
def ring(i):
    h,r=P[i]; out=[]
    for k in range(SEG+1):
        a=tau*(k%SEG)/SEG; rr=r; hh=h; lobe=max(0,math.cos(3*a))**3; front=max(0,math.cos(a-math.pi/3))**2
        if i==RIM-1: rr*=.94+.16*lobe
        if i in (RIM,RIM+1): rr*=.94+.34*lobe; hh+=lobe*.036-front*.022*(1-lobe)          # three pinched points round a torn mouth, lower on one side
        rr*=1+.03*math.cos(9*a)*max(0,min(1,(h-.19)/.1))*(1 if i<RIM-1 else 0)   # the pinched folds up the neck
        bend=.045*max(0,(h-.2)/.32)**2                                            # the neck leans a little
        out.append(V((math.cos(a)*rr+bend, math.sin(a)*rr*.86, hh-.25)))
    return out
rings=[ring(i) for i in range(1,len(P))]; V_=[]; F=[]; U=[]
for R in rings: V_+=R
base=len(V_); V_.append(V((0,0,-.25))); tip=len(V_); V_.append(V((.034,0,.512-.25)))  # the chaku swells up in the mouth
n=SEG+1; H=len(rings); vs=lambda j:.06+.88*j/(H-1)
for j in range(H-1):
    for k in range(SEG):
        a=j*n+k; F.append((a,a+1,a+n+1,a+n)); U.append([(k/SEG,vs(j)),((k+1)/SEG,vs(j)),((k+1)/SEG,vs(j+1)),(k/SEG,vs(j+1))])
for k in range(SEG):
    F.append((base,k+1,k)); U.append([((k+.5)/SEG,.005),((k+1)/SEG,vs(0)),(k/SEG,vs(0))])
    a=(H-1)*n+k; F.append((tip,a,a+1)); U.append([((k+.5)/SEG,.995),(k/SEG,vs(H-1)),((k+1)/SEG,vs(H-1))])
me=bpy.data.meshes.new('yomari'); me.from_pydata([tuple(v) for v in V_],[],F); uv=me.uv_layers.new()
for p,u in zip(me.polygons,U):
    p.use_smooth=True
    for li,c in zip(p.loop_indices,u): uv.data[li].uv=c
o=bpy.data.objects.new('yomari',me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True)
import bmesh
bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
print('RIMV',vs(RIM-1),vs(RIM)); print('TRIS',sum(len(p.vertices)-2 for p in me.polygons))
bpy.ops.export_scene.gltf(filepath=args[0],export_format='GLB',export_yup=True,export_materials='NONE')
if len(args)>1:
    m=bpy.data.materials.new('m'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; me.materials.append(m)
    if len(args)>2: t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(args[2]); nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value=(.82,.75,.6,1)
    b.inputs['Roughness'].default_value=.35
    sc=bpy.context.scene
    for x,rz in ((-.33,0),(.0,1.0),(.33,2.3)):
        d=o if x==0 else o.copy(); d!=o and sc.collection.objects.link(d); d.location.x=x; d.rotation_euler.z=rz
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.lens=70; cam.location=(0,-1.9,1.0); cam.rotation_euler=(math.radians(62),0,0)
    for e,r in ((3,(50,0,35)),(1.2,(60,0,-60))):
        l=bpy.data.objects.new('l',bpy.data.lights.new('l','SUN')); sc.collection.objects.link(l); l.data.energy=e; l.rotation_euler=[math.radians(q) for q in r]
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs['Color'].default_value=(.06,.05,.09,1)
    sc.render.resolution_x=900; sc.render.resolution_y=500; sc.view_settings.view_transform='Standard'; sc.render.filepath=args[1]; bpy.ops.render.render(write_still=True)
