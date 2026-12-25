"""Lakhey's skirt as eight hanging strips instead of one bone in front and one behind. blender -b -P skirt.py -- <workdir with rigged.blend, m2.npz> <out.glb>
The strips carry the names the game's cloth looks for (SkirtA1, SkirtA2, SkirtAEnd ...), in a ring round his hips."""
import bpy,sys,math,numpy as np
d,out=sys.argv[-2:]; bpy.ops.wm.open_mainfile(filepath=d+'/rigged.blend'); ob=bpy.data.objects['Lakhya']; ar=bpy.data.objects['Rig']; me=ob.data; z=np.load(d+'/m2.npz'); F,c=z['F'],z['cls']
P=np.array([v.co for v in me.vertices]); cloth=np.isin(c,(6,11)); a=np.unique(F[cloth]); ids=np.setdiff1d(a,np.unique(F[~cloth])); q=P[ids]; CY=-.07; N=8
th=np.arctan2(q[:,0],-(q[:,1]-CY)); r=np.hypot(q[:,0],q[:,1]-CY); ring=[2*math.pi*i/N for i in range(N)]; Z=(.78,.53,.28); PP='mixamorig'
def rad(t,h):
    w=np.abs((th-t+math.pi)%(2*math.pi)-math.pi); m=(w<.42)&(np.abs(q[:,2]-h)<.09); return float(np.median(r[m])) if m.sum()>2 else .25
R=np.array([[rad(t,h) for h in Z] for t in ring]); R[:,0]=np.clip(R[:,0],.17,.3); R[:,1]=np.maximum(R[:,1],R[:,0]+.03); R[:,2]=np.maximum(R[:,2],R[:,1]); R=.6*R+.2*np.roll(R,1,0)+.2*np.roll(R,-1,0); print('RING',R.round(2).tolist())
bpy.context.view_layer.objects.active=ar; bpy.ops.object.mode_set(mode='EDIT'); eb=ar.data.edit_bones
for n in('SkirtF','SkirtB'): eb.remove(eb[PP+n])
at=lambda i,j:(math.sin(ring[i])*R[i][j],CY-math.cos(ring[i])*R[i][j],Z[j])
for i in range(N):
    L='ABCDEFGH'[i]; pa=eb[PP+'Hips']
    for j,k in enumerate(('1','2','End')):
        b=eb.new(PP+'Skirt'+L+k); b.head=at(i,j); t=at(i,j+1) if j<2 else (at(i,2)[0],at(i,2)[1],at(i,2)[2]-.06); b.tail=t; b.parent=pa; pa=b
bpy.ops.object.mode_set(mode='OBJECT')
for n in('SkirtF','SkirtB'):
    g=ob.vertex_groups.get(PP+n)
    if g: ob.vertex_groups.remove(g)
G={k:ob.vertex_groups.new(name=PP+k) for L in 'ABCDEFGH' for k in(f'Skirt{L}1',f'Skirt{L}2')}; H=ob.vertex_groups[PP+'Hips']; ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
for v,t in zip(ids,th):
    v=int(v)
    for g in list(me.vertices[v].groups): ob.vertex_groups[g.group].remove([v])
    zz=P[v][2]; hip=ss(.66,.80,zz); lo=1-ss(.42,.64,zz); u=(t/(2*math.pi)*N)%N; i=int(u)%N; f=u-int(u); f=f*f*(3-2*f); w={}
    for k,wk in((i,1-f),((i+1)%N,f)):
        L='ABCDEFGH'[k]; w[f'Skirt{L}1']=wk*(1-hip)*(1-lo); w[f'Skirt{L}2']=wk*(1-hip)*lo
    w=sorted(w.items(),key=lambda x:-x[1])[:3 if hip>.004 else 4]; s=sum(x[1] for x in w)+hip
    if hip>.004: H.add([v],hip/s,'REPLACE')
    for k,x in w:
        if x/s>.003: G[k].add([v],x/s,'REPLACE')
print('CLOTH',len(ids),'of',len(a)); left=[v.index for v in me.vertices if not v.groups]; print('UNWEIGHTED',len(left))
for pb in ar.pose.bones: pb.rotation_mode='QUATERNION'
bpy.context.scene.render.fps=30; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); ar.select_set(True)
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',use_selection=True,export_animation_mode='NLA_TRACKS',export_force_sampling=True,export_materials='NONE',export_attributes=False); print('OUT')
