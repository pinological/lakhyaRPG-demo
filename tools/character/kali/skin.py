"""Kali, steps 4a and 5. blender -b -P skin.py -- <workdir> dump   then straight.py, then   -- <workdir> build   writes <workdir>/kali.glb"""
import bpy,sys,os,numpy as np
from mathutils import Matrix
d,mode=sys.argv[-2:]; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from bones import B
bpy.ops.wm.open_mainfile(filepath=d+'/closed.blend'); o=bpy.data.objects['Kali']; me=o.data
if mode=='dump':
    P=np.empty(len(me.vertices)*3,'f4'); me.vertices.foreach_get('co',P); np.save(d+'/low_P.npy',P.reshape(-1,3).astype('f8')); np.save(d+'/low_T.npy',np.array([p.vertices[:] for p in me.polygons]))
    bpy.ops.import_scene.gltf(filepath=d+'/old.glb'); q=[x for x in bpy.context.selected_objects if x.type=='MESH'][0]; np.save(d+'/old_A.npy',np.array([q.matrix_world@v.co for v in q.data.vertices])); print('DUMPED',len(me.vertices)); sys.exit()
bpy.data.objects.remove(bpy.data.objects['High']); z=np.load(d+'/W2.npz'); P=z['P'].copy(); assert len(P)==len(me.vertices)
# a clean strap where the scanned collar was: follow the neck all round, a little outside it, and tuck the old ragged one underneath
C=np.array((.001,-.169,.46)); n=np.array((-.0691,-.6229,.7793)); n/=np.linalg.norm(n); C=C-n*(C@n-.464); ex=np.cross(n,(0,0,1)); ex/=np.linalg.norm(ex); ey=np.cross(n,ex); D=P-C; h=D@n; X,Y=D@ex,D@ey; r=np.hypot(X,Y); th=np.arctan2(Y,X); K=64; near=(r<.105)
R=np.array([np.percentile(r[near&(np.abs(h)<.013)&(np.abs((th-2*np.pi*k/K+np.pi)%(2*np.pi)-np.pi)<.11)],70) for k in range(K)])
for _ in range(14): R=.5*R+.25*np.roll(R,1)+.25*np.roll(R,-1)
R+=.0025; ri=np.interp(th%(2*np.pi),np.arange(K+1)*2*np.pi/K,np.r_[R,R[0]]); m=near&(np.abs(h)<.019)&(r>ri-.002)&(r<ri+.014); f=(ri-.003)/np.maximum(r,1e-6); P[m]=P[m]+(ex*X[m,None]+ey*Y[m,None])*(f[m,None]-1); print('COLLAR radius',R.min().round(4),R.max().round(4),'tucked',int(m.sum()))
sec=[(-.0098,-.002),(-.0098,.0026),(-.0068,.0046),(.0068,.0046),(.0098,.0026),(.0098,-.002)]; SV=[]; SF=[]
for k in range(K):
    a=2*np.pi*k/K; u=ex*np.cos(a)+ey*np.sin(a); SV+=[C+n*q[0]+u*(R[k]+q[1]) for q in sec]
for k in range(K):
    for j in range(6): SF.append((k*6+j,k*6+(j+1)%6,((k+1)%K)*6+(j+1)%6,((k+1)%K)*6+j))
SV=np.array(SV)
me.vertices.foreach_set('co',P.astype('f4').ravel()); me.update()
if 'custom_normal' in me.attributes: me.attributes.remove(me.attributes['custom_normal'])
me.materials.clear(); me.materials.append(bpy.data.materials.new('Kali'))
ar=bpy.data.armatures.new('KaliRig'); a=bpy.data.objects.new('KaliRig',ar); bpy.context.scene.collection.objects.link(a); bpy.context.view_layer.objects.active=a; bpy.ops.object.mode_set(mode='EDIT')
for n,(h,t,r) in B.items(): b=ar.edit_bones.new(n); b.head=h; b.tail=t
bpy.ops.object.mode_set(mode='OBJECT'); vg=[o.vertex_groups.new(name=str(n)) for n in z['names']]
for v in range(len(P)):
    for i,w in zip(z['i'][v],z['w'][v]):
        if w>0: vg[i].add([v],float(w),'REPLACE')
# the strap goes with the neck skin under it
sm=bpy.data.meshes.new('strap'); sm.from_pydata([tuple(v) for v in SV],[],SF); uvs=sm.uv_layers.new(name=me.uv_layers[0].name)
for l in uvs.data: l.uv=(.5,.996)
bm_=__import__('bmesh').new(); bm_.from_mesh(sm); __import__('bmesh').ops.recalc_face_normals(bm_,faces=bm_.faces); bm_.to_mesh(sm); bm_.free()
so=bpy.data.objects.new('strap',sm); bpy.context.scene.collection.objects.link(so); sm.materials.append(me.materials[0]); [setattr(p,'use_smooth',True) for p in sm.polygons]; W=np.zeros((len(P),len(z['names']))); np.put_along_axis(W,z['i'],z['w'],1); sg=[so.vertex_groups.new(name=str(x)) for x in z['names']]; SW=[]
for v in SV: q=np.argsort(((P-v)**2).sum(1))[:10]; SW.append(W[q].mean(0))
SW=np.array(SW).reshape(K,6,-1).mean(1)
for _ in range(6): SW=.5*SW+.25*np.roll(SW,1,0)+.25*np.roll(SW,-1,0)
for k in range(K):
    t=np.argsort(-SW[k])[:4]; w=SW[k][t]/SW[k][t].sum()
    for j in range(6):
        for i,x in zip(t,w):
            if x>.01: sg[i].add([k*6+j],float(x),'REPLACE')
bpy.ops.object.select_all(action='DESELECT'); so.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.join(); me=o.data
o.parent=a; m=o.modifiers.new('a','ARMATURE'); m.object=a; bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=d+'/kali.glb',export_format='GLB',use_selection=True,export_animations=False,export_def_bones=False); bpy.ops.wm.save_as_mainfile(filepath=d+'/rigged.blend'); print('KALI OK',len(P))
