"""Rig a turnaround character (Masan, ...): Lakhey's skeleton names and motions, strips round the skirt that the game moves as cloth.
blender -b -P rig.py -- <Name> ../rig.py <folder with uv.blend> <AnimationLibrary.gltf> <out.glb>. Joints are read off the model: width, depth (he faces -y), height."""
import bpy,sys,math,json,numpy as np
from mathutils import Vector as Vc, Matrix, Quaternion
who,lib,d,anim,out=sys.argv[-5:]
bpy.ops.wm.open_mainfile(filepath=d+'/uv.blend'); ob=bpy.data.objects[who]; me=ob.data; sc=bpy.context.scene
for o in list(bpy.data.objects):
    if o is not ob: bpy.data.objects.remove(o)
P='mixamorig'
C=json.load(open(sys.argv[-4].rsplit('rig.py',1)[0]+'turnaround/'+who.lower()+'.json'))  # joints and cloth of this character
V=np.array([v.co for v in me.vertices]); E=np.array([e.vertices[:] for e in me.edges]); n=len(V)
A_=C['joints']; HIPZ=A_['hip'][2]; cy=C['skirt']['y']
mx=lambda q,p:(q*p[0],p[1],p[2]); J={'Hips':(None,A_['hip'],A_['sp']),'Spine':('Hips',A_['sp'],A_['s2']),'Spine2':('Spine',A_['s2'],A_['nk']),'Neck':('Spine2',A_['nk'],A_['hd']),'Head':('Neck',A_['hd'],A_['top'])}
for s,q in(('Left',1),('Right',-1)):
    for nm,pa,a,b in((s+'Shoulder','Spine2','s0','ar'),(s+'Arm',s+'Shoulder','ar','el'),(s+'ForeArm',s+'Arm','el','wr'),(s+'Hand',s+'ForeArm','wr','ha'),(s+'UpLeg','Hips','ul','kn'),(s+'Leg',s+'UpLeg','kn','an'),(s+'Foot',s+'Leg','an','ft')): J[nm]=(pa,mx(q,A_[a]),mx(q,A_[b]))
CH={}
def chain(nm,anchor,pts):
    for i in range(len(pts)-1): J[f'{nm}{i}']=(anchor if i==0 else f'{nm}{i-1}',pts[i],pts[i+1])
    J[f'{nm}End']=(f'{nm}{len(pts)-2}',pts[-1],tuple(np.array(pts[-1])+(0,0,-.04))); CH[nm]=len(pts)-1
def chain(nm,anchor,pts):
    for i in range(len(pts)-1): J[f'{nm}{i}']=(anchor if i==0 else f'{nm}{i-1}',pts[i],pts[i+1])
    J[f'{nm}End']=(f'{nm}{len(pts)-2}',pts[-1],tuple(np.array(pts[-1])+(0,0,-.04))); CH[nm]=len(pts)-1
NS=8; SK=C['skirt']
if 'hair' in C: chain('Hair','Head',[tuple(p) for p in C['hair']])
for i in range(NS):
    a=2*math.pi*i/NS; dr=(math.sin(a),-math.cos(a)); chain(f'Skirt{chr(65+i)}','Hips',[(dr[0]*SK['rx'],cy+dr[1]*SK['ry'],z) for z in SK['z']])
for k,t in(('Head','top'),('LeftHand','ha'),('RightHand','ha'),('LeftFoot','ft'),('RightFoot','ft')): J[k+'End']=(k,J[k][2],tuple(np.array(J[k][2])+(0,0,.03)))
names=list(J); H={k:np.array(v[1],float) for k,v in J.items()}; TT={k:np.array(v[2],float) for k,v in J.items()}; ix={k:i for i,k in enumerate(names)}
ad=bpy.data.armatures.new('Rig'); ar=bpy.data.objects.new('Rig',ad); sc.collection.objects.link(ar); bpy.context.view_layer.objects.active=ar; bpy.ops.object.mode_set(mode='EDIT')
for k,(p,h,t) in J.items():
    b=ad.edit_bones.new(P+k); b.head=h; b.tail=t; b.roll=0
    if p: b.parent=ad.edit_bones[P+p]
bpy.ops.object.mode_set(mode='OBJECT')
# ---- weights
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); x,y,z=V.T; ax=np.abs(x); L=np.where(x>0,1,0); W=np.zeros((n,len(names)))
def segd(p,k): a,b=H[k],TT[k]; t=np.clip(((p-a)@(b-a))/((b-a)@(b-a)),0,1); return np.linalg.norm(p-(a+t[:,None]*(b-a)),axis=1)
def soft(p,ks,pw=5): D=np.stack([segd(p,k) for k in ks],1)+.012; w=(D.min(1,keepdims=True)/D)**pw; w/=w.sum(1,keepdims=True); o=np.zeros((len(p),len(names))); o[:,[ix[k] for k in ks]]=w; return o
def lr(m,ks,pw=5):
    for s,q in(('Left',1),('Right',-1)):
        mm=m&(x*q>0) if q>0 else m&(x<=0)
        if mm.any(): W[mm]=soft(V[mm],[s+k[1:] if k[0]=='*' else k for k in ks],pw)
def along(nm,zz,anchor,soften=.1): # weights down a chain by height
    zs=[H[f'{nm}{i}'][2] for i in range(CH[nm])]; o=np.zeros((len(zz),len(names))); o[:,ix[anchor]]=1; 
    for i,z0 in enumerate(zs): t=ss(z0+soften*.35,z0-soften,zz)[:,None]; o*=1-t; o[:,ix[f'{nm}{i}']]+=t[:,0]
    return o
I=np.array([a.value for a in me.attributes['isl'].data]); x,y,z=V.T; ax=np.abs(x); b=I==0; W[:]=soft(V,['Hips','Spine','Spine2'],4)
AR=C['arm']; arm=b&(ax>np.interp(z,AR['z'],AR['x']))&(z>.6)&(z<1.62); up=b&(z>1.38)&~arm; lr(up,['Spine2','*Shoulder','Neck','Head'],4)
skirt=b&~arm&(z<SK['z'][0]+.04); t=np.clip((SK['z'][0]+.04-z)/.12,0,1); an=(np.arctan2(x,-(y-cy))/(2*np.pi)%1)*NS; i0=np.floor(an).astype(int)%NS; f=an-np.floor(an); f=f*f*(3-2*f); S=np.zeros_like(W)
for i in range(NS):
    w=np.where(i0==i,1-f,0)+np.where((i0+1)%NS==i,f,0); S+=along(f'Skirt{chr(65+i)}',z,'Hips')*w[:,None]
W[skirt]=(W*(1-t)[:,None]+S*t[:,None])[skirt]
leg=np.isin(I,C['paint']['legs']); lr(arm,['*Shoulder','*Arm','*ForeArm','*Hand'],6); lr(leg,['*UpLeg','*Leg','*Foot'],7)
nk=b&(z>1.6)&(z<=1.72)&(ax<.14); W[nk]=soft(V[nk],['Neck','Head','Spine2'],4); hd=b&(z>1.72); W[hd]=0; W[hd,ix['Head']]=1
loose=~b&~leg
for k_ in np.unique(I[loose]): # every loose piece (beads, garland, rope ends, locks of hair) moves as one, by where it sits
    m_=I==k_; zz=z[m_].mean(); W[m_]=0; W[m_,ix['Head' if zz>C['headBits'] else 'Spine2' if zz>1.2 else 'Hips']]=1
if 'hair' in C: h=b&~arm&(y>C['hairY'])&(z<1.62)&(z>.9)&(ax<.27); W[h]=along('Hair',z[h],'Head',.16)
W/=W.sum(1,keepdims=True)+1e-9
deg=np.bincount(E.ravel(),minlength=n)[:,None]+1e-9; rigid=loose|(b&(z>1.74))
for _ in range(4): A=np.zeros_like(W); np.add.at(A,E[:,0],W[E[:,1]]); np.add.at(A,E[:,1],W[E[:,0]]); W[~rigid]=(.5*W+.5*A/deg)[~rigid]
top=np.argsort(-W,1)[:,4:]; np.put_along_axis(W,top,0,1); W/=W.sum(1,keepdims=True); print('WEIGHTS ok',bool(np.isfinite(W).all()),'bones',len(names))
for i,k in enumerate(names):
    g=ob.vertex_groups.new(name=P+k)
    for v in np.where(W[:,i]>.004)[0]: g.add([int(v)],float(W[v,i]),'REPLACE')
ob.parent=ar; md=ob.modifiers.new('a','ARMATURE'); md.object=ar
s=open(lib,encoding='utf-8').read(); s=s[s.index('# ---- retarget'):]
def sub(a,b):
    global s
    assert a in s,a; s=s.replace(a,b)
sub(".98/sh['Hips'][2]","HIPZ/sh['Hips'][2]"); sub("clips={'Idle_Loop':'Idle','Walk_Loop':'Walk','Jog_Fwd_Loop':'Jog','Sprint_Loop':'Sprint','Jump_Start':'JumpStart','Jump_Loop':'JumpLoop','Jump_Land':'JumpLand','Roll':'Roll','Spell_Simple_Shoot':'Cast','Spell_Simple_Enter':'CastEnter','Punch_Cross':'PunchR','Punch_Jab':'PunchL','Sword_Attack':'Swing','Dance_Loop':'Dance','Hit_Chest':'Hit'}","clips={'Idle_Loop':'Idle','Walk_Loop':'Walk','Jog_Fwd_Loop':'Jog','Sprint_Loop':'Sprint','Spell_Simple_Shoot':'Cast','Punch_Cross':'PunchR','Punch_Jab':'PunchL','Sword_Attack':'Swing','Hit_Chest':'Hit'}")
sub("math.radians(14)","math.radians(C['widen'][1])"); sub("math.radians(11*g)","math.radians(C['widen'][0]*g)"); sub("math.radians(4*g)","math.radians(0*g)")
# his own way of standing and walking: stooped, head pushed forward
sub("widen(dl)\n","widen(dl); hunch(dl,C['stoop'] if tn in('Idle','Walk','Jog') else C['stoop']*.4)\n")
def hunch(dl,a):
    for k in('LeftUpLeg','LeftLeg','RightUpLeg','RightLeg'): dl[k]=Matrix.Identity(3).to_quaternion().slerp(dl[k].to_quaternion(),C['calm']).to_matrix()  # short steps under a long skirt
    for k,f in(('Spine',.55),('Spine2',1),('Neck',.8),('Head',.1),('LeftShoulder',1),('RightShoulder',1)): dl[k]=Matrix.Rotation(math.radians(a*f),3,'X')@dl[k]
exec(s)
