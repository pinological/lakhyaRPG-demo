import bpy,sys,math,numpy as np
from mathutils import Vector as Vc, Matrix, Quaternion
d,anim,out=sys.argv[-3:]; who='Lakhya'
bpy.ops.wm.open_mainfile(filepath=d+'/body.blend'); ob=bpy.data.objects['Lakhya']; me=ob.data
z=np.load(d+'/m2.npz'); V,F,cls=z['V'],z['F'],z['cls']; sc=bpy.context.scene
P='mixamorig'
J={ # name:(parent,head,tail)
'Hips':(None,(0,-.07,.84),(0,-.07,.94)),'Spine':('Hips',(0,-.07,.94),(0,-.08,1.08)),'Spine2':('Spine',(0,-.08,1.08),(0,-.13,1.28)),
'Neck':('Spine2',(0,-.13,1.28),(0,-.17,1.38)),'Head':('Neck',(0,-.17,1.38),(0,-.2,1.72)),
'LeftShoulder':('Spine2',(.08,-.10,1.27),(.30,-.13,1.27)),'LeftArm':('LeftShoulder',(.30,-.13,1.27),(.48,-.20,1.00)),'LeftForeArm':('LeftArm',(.48,-.20,1.00),(.575,-.40,.90)),'LeftHand':('LeftForeArm',(.575,-.40,.90),(.61,-.68,.84)),
'RightShoulder':('Spine2',(-.07,-.05,1.27),(-.26,0,1.27)),'RightArm':('RightShoulder',(-.26,0,1.27),(-.45,-.03,1.06)),'RightForeArm':('RightArm',(-.45,-.03,1.06),(-.585,-.225,1.0)),'RightHand':('RightForeArm',(-.585,-.225,1.0),(-.61,-.50,.95)),
'LeftUpLeg':('Hips',(.14,-.09,.82),(.36,-.31,.47)),'LeftLeg':('LeftUpLeg',(.36,-.31,.47),(.50,-.22,.13)),'LeftFoot':('LeftLeg',(.50,-.22,.13),(.61,-.44,.04)),
'RightUpLeg':('Hips',(-.13,-.06,.82),(-.38,-.13,.47)),'RightLeg':('RightUpLeg',(-.38,-.13,.47),(-.42,.08,.13)),'RightFoot':('RightLeg',(-.42,.08,.13),(-.52,-.12,.04)),
'HairA':('Head',(0,.12,1.72),(0,.30,1.42)),'HairB':('HairA',(0,.30,1.42),(0,.30,1.12)),'HairC':('HairB',(0,.30,1.12),(0,.28,.85)),
'SkirtF':('Hips',(0,-.30,.78),(0,-.40,.25)),'SkirtB':('Hips',(0,.16,.74),(0,.30,.28)),'Sash':('Hips',(-.16,.02,.85),(-.25,.45,.62))}
names=list(J); H={k:np.array(v[1],float) for k,v in J.items()}; TT={k:np.array(v[2],float) for k,v in J.items()}
ad=bpy.data.armatures.new('Rig'); ar=bpy.data.objects.new('Rig',ad); sc.collection.objects.link(ar); bpy.context.view_layer.objects.active=ar
bpy.ops.object.mode_set(mode='EDIT')
for k,(p,h,t) in J.items():
    b=ad.edit_bones.new(P+k); b.head=h; b.tail=t; b.roll=0
    if p: b.parent=ad.edit_bones[P+p]
bpy.ops.object.mode_set(mode='OBJECT')
# ---- skin weights
n=len(V); W=np.zeros((n,len(names))); cw=np.zeros(n); ix={k:i for i,k in enumerate(names)}
def segd(p,k): a,b=H[k],TT[k]; t=np.clip(((p-a)@(b-a))/((b-a)@(b-a)),0,1); return np.linalg.norm(p-(a+t[:,None]*(b-a)),axis=1)
def soft(p,ks,pw=5): D=np.stack([segd(p,k) for k in ks],1)+.012; w=(D.min(1,keepdims=True)/D)**pw; w/=w.sum(1,keepdims=True); o=np.zeros((len(p),len(names))); o[:,[ix[k] for k in ks]]=w; return o
def one(p,k): o=np.zeros((len(p),len(names))); o[:,ix[k]]=1; return o
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def classW(c,p):
    x,y,zz=p.T; s=np.where(x>0,1,0)[:,None]
    if c==0:
        o=np.zeros((len(p),len(names))); back=ss(-.02,.16,y)
        c1=back*ss(1.78,1.5,zz) if False else back*(1-ss(1.5,1.78,zz)); c2=back*(1-ss(1.2,1.42,zz)); c3=back*(1-ss(.92,1.12,zz))
        o[:,ix['Head']]=1-c1; o[:,ix['HairA']]=c1-c2*c1; o[:,ix['HairB']]=c1*c2*(1-c3); o[:,ix['HairC']]=c1*c2*c3
        f=(y<-.05)*(1-ss(1.18,1.38,zz)); o*=(1-f)[:,None]; o[:,ix['Spine2']]+=f; return o
    if c in(1,8,10): return one(p,'Head')
    if c==2: return np.where(s,soft(p,['LeftShoulder','LeftArm','LeftForeArm','LeftHand'],6),soft(p,['RightShoulder','RightArm','RightForeArm','RightHand'],6))
    if c==3: return soft(p,['Hips','Spine','Spine2'],4)
    if c==4: 
        a=ss(.17,.36,np.abs(x))[:,None]*.75; return one(p,'Spine2')*(1-a)+np.where(s,one(p,'LeftShoulder'),one(p,'RightShoulder'))*a
    if c==5:
        t=ss(.12,.3,y)*(1-ss(.84,.9,zz)); t=np.maximum(t,ss(.24,.32,-x)*(zz<.88)); t=t[:,None]; return one(p,'Sash')*t+soft(p,['Hips','Spine'],3)*(1-t)
    if c in(6,11):
        dn=1-ss(.45,.80,zz); lr=1/(1+np.exp(-x/.07)); side=ss(.03,.22,np.abs(x)); bk=ss(-.02,.2,y)
        th=dn*(.35+.4*side)*(1-.45*bk); sw=dn*(1-side*.8)*.55*(1-th); o=one(p,'Hips')*(1-th-sw)[:,None]
        o[:,ix['LeftUpLeg']]+=th*lr; o[:,ix['RightUpLeg']]+=th*(1-lr); o[:,ix['SkirtB']]+=sw*bk; o[:,ix['SkirtF']]+=sw*(1-bk); return o
    if c==7: return np.where(s,soft(p,['Hips','LeftUpLeg','LeftLeg','LeftFoot'],6),soft(p,['Hips','RightUpLeg','RightLeg','RightFoot'],6))
    if c==9: # bells, earrings, tassels
        o=one(p,'Head'); a=zz<.3; o[a]=np.where(s,one(p,'LeftLeg'),one(p,'RightLeg'))[a]; b=(zz>=.3)&~((zz>1.28)&(np.abs(x)<.19)); o[b]=classW(4,p)[b]; return o
for c in range(12):
    f=F[cls==c]; ids=np.unique(f); cnt=np.bincount(f.ravel(),minlength=n)[ids]; W[ids]+=classW(c,V[ids])*cnt[:,None]; cw[ids]+=cnt
W/=cw[:,None]
E_=np.unique(np.sort(np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]],1),axis=0); deg=np.bincount(E_.ravel(),minlength=n)[:,None]
vc=np.zeros(n,int); vc[F.ravel()]=np.repeat(cls,3); smooth=np.isin(vc,[2,3,4,5,6,7,11,0])
for _ in range(6):
    A=np.zeros_like(W); np.add.at(A,E_[:,0],W[E_[:,1]]); np.add.at(A,E_[:,1],W[E_[:,0]]); W[smooth]=(.5*W+.5*A/deg)[smooth]
top=np.argsort(-W,1)[:,4:]; np.put_along_axis(W,top,0,1); W/=W.sum(1,keepdims=True)
for i,k in enumerate(names):
    g=ob.vertex_groups.new(name=P+k)
    for v in np.where(W[:,i]>.004)[0]: g.add([int(v)],float(W[v,i]),'REPLACE')
pv=np.unique(F[cls==7])
for i_ in pv:
    c_=me.vertices[i_].co
    if c_.z>.62 and c_.y>-.12: k_=min(1,(c_.z-.62)/.1)*min(1,(c_.y+.12)/.1); c_.y-=.10*k_; c_.x*=1-.12*k_
# the source mesh has no back under the hair: close it with a dark cloth shell
rg=[(.80,.22,.165,-.10),(.90,.215,.165,-.10),(1.0,.225,.17,-.105),(1.12,.24,.175,-.11),(1.24,.24,.16,-.11),(1.36,.15,.10,-.11)]; sg=20; bv=[];bf=[]
for zz,rx,ry,cy in rg: bv+=[(.03+rx*math.cos(2*math.pi*i/sg),cy+ry*math.sin(2*math.pi*i/sg),zz) for i in range(sg)]
for r_ in range(len(rg)-1): bf+=[(r_*sg+i,r_*sg+(i+1)%sg,(r_+1)*sg+(i+1)%sg,(r_+1)*sg+i) for i in range(sg)]
bf.append(tuple(range((len(rg)-1)*sg,len(rg)*sg)))
bm_=bpy.data.meshes.new('back'); bm_.from_pydata(bv,[],bf); uvb=bm_.uv_layers.new(name=me.uv_layers[0].name)
for l in uvb.data: l.uv=(0.44788,0.78255)
bm_.materials.append(me.materials[0]); bo=bpy.data.objects.new('back',bm_); sc.collection.objects.link(bo); [setattr(p_,'use_smooth',True) for p_ in bm_.polygons]
wb=soft(np.array(bv),['Hips','Spine','Spine2'],4)
for k in('Hips','Spine','Spine2'):
    g=bo.vertex_groups.new(name=P+k)
    for v_ in range(len(bv)): g.add([v_],float(wb[v_,ix[k]]),'REPLACE')
bpy.ops.object.select_all(action='DESELECT'); bo.select_set(True); ob.select_set(True); bpy.context.view_layer.objects.active=ob; bpy.ops.object.join()
ob.parent=ar; md=ob.modifiers.new('a','ARMATURE'); md.object=ar
# ---- retarget
before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=anim); src=[o for o in bpy.data.objects if o not in before and o.type=='ARMATURE'][0]
SB={'Hips':'DEF-hips','Spine':'DEF-spine.001','Spine2':'DEF-spine.003','Neck':'DEF-neck','Head':'DEF-head'}
for a,b in(('Left','L'),('Right','R')):
    for t,s in(('Shoulder','shoulder'),('Arm','upper_arm'),('ForeArm','forearm'),('Hand','hand'),('UpLeg','thigh'),('Leg','shin'),('Foot','foot')): SB[a+t]=f'DEF-{s}.{b}'
M0=src.matrix_world; sr={k:(M0@src.data.bones[b].matrix_local) for k,b in SB.items()}; sh={k:np.array(m.to_translation()) for k,m in sr.items()}
print('SRC',{k:sh[k].round(2).tolist() for k in('Hips','LeftArm','LeftHand','LeftFoot','Head')})
toe={s:np.array((M0@src.data.bones[f'DEF-toe.{s[0]}'].matrix_local).to_translation()) for s in('Left','Right')}
fing={s:np.array((M0@src.data.bones[f'DEF-f_middle.01.{s[0]}'].matrix_local).to_translation()) for s in('Left','Right')}
def fr(a,h): a=Vc(a).normalized(); h=Vc(h); h=(h-a*h.dot(a)).normalized(); return Matrix((a,h,a.cross(h))).transposed()
A={}; fw=(0,-1,0)
def D(x,a,b): return x[b]-x[a]
for k in('Hips','Spine','Spine2','Neck','Head'): A[k]=fr((0,0,1),fw)@fr((0,-.0,1),fw).inverted()
for s in('Left','Right'):
    A[s+'Shoulder']=Matrix.Identity(3)
    hs=np.cross(D(sh,s+'Arm',s+'Hand'),fw); ht=np.cross(D(H,s+'Arm',s+'ForeArm'),D(H,s+'ForeArm',s+'Hand'))
    A[s+'Arm']=fr(D(sh,s+'Arm',s+'ForeArm'),hs)@fr(D(H,s+'Arm',s+'ForeArm'),ht).inverted()
    A[s+'ForeArm']=fr(D(sh,s+'ForeArm',s+'Hand'),hs)@fr(D(H,s+'ForeArm',s+'Hand'),ht).inverted()
    A[s+'Hand']=A[s+'ForeArm']
    A[s+'UpLeg']=fr(D(sh,s+'UpLeg',s+'Leg'),(1,0,0))@fr(D(H,s+'UpLeg',s+'Leg'),np.cross(D(H,s+'UpLeg',s+'Leg'),D(H,s+'Leg',s+'Foot'))).inverted()
    A[s+'Leg']=fr(D(sh,s+'Leg',s+'Foot'),(1,0,0))@fr(D(H,s+'Leg',s+'Foot'),np.cross(D(H,s+'UpLeg',s+'Leg'),D(H,s+'Leg',s+'Foot'))).inverted()
    A[s+'Foot']=fr(toe[s]*(1,1,0)-sh[s+'Foot']*(1,1,0),(0,0,1))@fr((TT[s+'Foot']-H[s+'Foot'])*(1,1,0),(0,0,1)).inverted()
R0={k:ad.bones[P+k].matrix_local.to_3x3() for k in names}
core=[k for k in names if k in SB]; hipscale=.98/sh['Hips'][2]; par={k:J[k][0] for k in names}
off={k:Vc(H[k]-H[par[k]]) if par[k] else Vc((0,0,0)) for k in names}
def key(act_rows,name):
    """act_rows: list of (dict bone->world delta 3x3 applied to rest, hip pos)"""
    ar.animation_data_create(); act=bpy.data.actions.new(name); ar.animation_data.action=act
    for pb in ar.pose.bones: pb.rotation_mode='QUATERNION'; pb.matrix_basis=Matrix.Identity(4)
    prev={}
    for f,(dl,hip) in enumerate(act_rows):
        for k in core:
            pb=ar.pose.bones[P+k]; pw=dl.get(par[k]) if par[k] else Matrix.Identity(3)
            # local delta: parent-world^-1 * world, in bone rest space
            q=(R0[k].inverted()@(pw.inverted()@dl[k])@R0[k]).to_quaternion()
            if k in prev and prev[k].dot(q)<0: q.negate()
            prev[k]=q.copy(); pb.rotation_quaternion=q; pb.keyframe_insert('rotation_quaternion',frame=f)
            if k=='Hips': pb.location=R0[k].inverted()@(hip-Vc(H['Hips'])); pb.keyframe_insert('location',frame=f)
    act.use_fake_user=True; t=ar.animation_data.nla_tracks.new(); t.name=name; t.strips.new(name,0,act); t.mute=True; ar.animation_data.action=None; return act
def fk(dl,hip):
    pos={'Hips':hip}
    for k in core[1:]: pos[k]=pos[par[k]]+dl[par[k]]@off[k]
    return pos
def ground(dl,hip,lift):
    p=fk(dl,hip); lo=min((p[s+'Foot']+dl[s+'Foot']@Vc((0,0,-.13))).z for s in('Left','Right')); lo2=min((p[s+'Foot']+dl[s+'Foot']@Vc(TT[s+'Foot']-H[s+'Foot'])).z-.04 for s in('Left','Right')); return hip-Vc((0,0,min(lo,lo2)-lift))
def widen(dl,g=1):
    for s,q in(('Left',1),('Right',-1)):
        r=Matrix.Rotation(-math.radians(11*g)*q,3,'Y'); dl[s+'UpLeg']=r@dl[s+'UpLeg']; r2=Matrix.Rotation(-math.radians(4*g)*q,3,'Y'); dl[s+'Leg']=r2@dl[s+'Leg']
        r3=Matrix.Rotation(-math.radians(14)*q,3,'Y'); dl[s+'Arm']=r3@dl[s+'Arm']; dl[s+'ForeArm']=r3@dl[s+'ForeArm']; dl[s+'Hand']=r3@dl[s+'Hand']
    return dl
clips={'Idle_Loop':'Idle','Walk_Loop':'Walk','Jog_Fwd_Loop':'Jog','Sprint_Loop':'Sprint','Jump_Start':'JumpStart','Jump_Loop':'JumpLoop','Jump_Land':'JumpLand','Roll':'Roll','Spell_Simple_Shoot':'Cast','Spell_Simple_Enter':'CastEnter','Punch_Cross':'PunchR','Punch_Jab':'PunchL','Sword_Attack':'Swing','Dance_Loop':'Dance','Hit_Chest':'Hit'}
sinv={k:sr[k].to_3x3().normalized().inverted() for k in core}; idle0=None; air=('Jump_Start','Jump_Loop','Roll')
for t in src.animation_data.nla_tracks: t.mute=True
for a_ in list(bpy.data.actions): a_.name='SRC_'+a_.name
sfoot=min(sh['LeftFoot'][2],sh['RightFoot'][2])
for sn,tn in clips.items():
    a=next(x for x in bpy.data.actions if x.name.split('.')[0]=='SRC_'+sn or x.name.startswith('SRC_'+sn+'_Arm') or x.name.startswith('SRC_'+sn+'_Rig')); src.animation_data.action=a
    if hasattr(src.animation_data,'action_slot') and a.slots: src.animation_data.action_slot=a.slots[0]
    f0,f1=[int(round(v)) for v in a.frame_range]; rows=[]
    for f in range(f0,f1+1):
        sc.frame_set(f); M={k:M0@src.pose.bones[SB[k]].matrix for k in core}
        dl={k:(M[k].to_3x3().normalized()@sinv[k])@A[k] for k in core}; widen(dl)
        hp=M['Hips'].to_translation(); hip=Vc((hp.x*hipscale,hp.y*hipscale,hp.z*hipscale)); 
        if tn!='Roll': hip.y=hip.y if abs(hip.y)<.2 else 0
        lift=0 if sn not in('Jog_Fwd_Loop','Sprint_Loop') else max(0,min(M[s+'Foot'].to_translation().z for s in('Left','Right'))-sfoot)*hipscale*.7
        hip=ground(dl,hip,lift) if tn!='Roll' else ground(dl,hip,0) if False else hip-Vc((0,0,.04)); rows.append((dl,hip))
    if tn=='Idle': idle0=rows[0]
    key(rows,tn); print('CLIP',tn,len(rows))
# ---- hand-keyed skills from the idle pose
def aim(dl,s,up,fo):
    T0=D(sh,s+'Arm',s+'ForeArm'); o={}
    q=1 if s=='Left' else -1; up=Vc((up[0]*q,up[1],up[2])); fo=Vc((fo[0]*q,fo[1],fo[2])); hs=up.cross(fo) if up.cross(fo).length>.05 else Vc(np.cross(up,fw))
    dl[s+'Arm']=fr(up,hs)@fr(D(H,s+'Arm',s+'ForeArm'),np.cross(D(H,s+'Arm',s+'ForeArm'),D(H,s+'ForeArm',s+'Hand'))).inverted()
    dl[s+'ForeArm']=fr(fo,hs)@fr(D(H,s+'ForeArm',s+'Hand'),np.cross(D(H,s+'Arm',s+'ForeArm'),D(H,s+'ForeArm',s+'Hand'))).inverted(); dl[s+'Hand']=dl[s+'ForeArm'].copy()
def pose(up,fo,bend=0,crouch=0,lift=0,head=0,wide=1.0):
    dl={k:m.copy() for k,m in idle0[0].items()}; rx=lambda a:Matrix.Rotation(math.radians(a),3,'X')
    for k,fa in(('Hips',.25),('Spine',.6),('Spine2',1),('Neck',1),('Head',1)): dl[k]=rx(bend*fa+(head if k=='Head' else 0))
    for s,q in(('Left',1),('Right',-1)):
        dl[s+'Shoulder']=dl['Spine2'].copy(); aim(dl,s,up,fo)
        th=Vc((.35*q*wide,-math.sin(crouch),-math.cos(crouch))); shn=Vc((.12*q*wide,math.sin(crouch)*.75,-math.cos(crouch*.75))); hg=np.cross(D(H,s+'UpLeg',s+'Leg'),D(H,s+'Leg',s+'Foot'))
        dl[s+'UpLeg']=fr(th,(1,.3*q,0))@fr(D(H,s+'UpLeg',s+'Leg'),hg).inverted(); dl[s+'Leg']=fr(shn,(1,.3*q,0))@fr(D(H,s+'Leg',s+'Foot'),hg).inverted()
        dl[s+'Foot']=Matrix.Rotation(math.radians(20*q),3,'Z')@A[s+'Foot']
    return dl,ground(dl,Vc((0,0,1)),lift)
def tween(keys,name):
    rows=[]; end=keys[-1][0]
    for f in range(end+1):
        i=max(j for j in range(len(keys)) if keys[j][0]<=f); a=keys[i]; b=keys[min(i+1,len(keys)-1)]; t=0 if a is b else (f-a[0])/(b[0]-a[0]); t=t*t*(3-2*t) if len(b)<3 else t**b[2]
        rows.append(({k:a[1][0][k].to_quaternion().slerp(b[1][0][k].to_quaternion(),t).to_matrix() for k in core},a[1][1].lerp(b[1][1],t)))
    key(rows,name)
low=pose((.6,-.1,-.75),(.4,-.9,-.1),8,.7); up=pose((.35,-.15,.95),(-.12,.1,1),-14,.25,.85,-10); smash=pose((.25,-.9,-.5),(.0,-.75,-.75),42,1.0,0,-25); hold=pose((.4,-.8,-.55),(.1,-.8,-.6),32,.95,0,-20)
tween([(0,idle0),(7,low),(17,up),(21,up),(26,smash,2),(38,hold),(52,idle0)],'Slam')
g1=pose((.3,-.35,-.85),(-.6,-.7,.25),24,.8,0,8); r1=pose((.95,.15,.35),(.55,-.1,.85),-16,.55,0,-16,1.3); r2=pose((.95,.2,.5),(.45,.0,.95),-20,.5,.0,-22,1.3)
tween([(0,idle0),(16,g1),(26,g1),(32,r1,2),(44,r2),(56,r1),(68,r2),(80,r1),(96,idle0)],'Ultimate')
# fists: each arm posed on its own, with a twist of hips and chest behind it
def fist(L,R_,bend=0,crouch=0,twist=0,lift=0,head=0):
    dl,_=pose((.4,-.5,-.7),(0,-.8,.2),bend,crouch,0,head,.9); rz=lambda a:Matrix.Rotation(math.radians(a),3,'Z')
    for k,w in(('Hips',.35),('Spine',.7),('Spine2',1),('Neck',.5),('Head',.15)): dl[k]=rz(twist*w)@dl[k]
    for s_,v_ in(('Left',L),('Right',R_)): dl[s_+'Shoulder']=dl['Spine2'].copy(); aim(dl,s_,v_[0],v_[1])
    return dl,ground(dl,Vc((0,0,1)),lift)
gd=((.35,-.45,-.8),(-.35,-.6,.7))
if who!='Kichkandi':
    tween([(0,idle0),(4,fist(((.95,.1,-.1),(.1,-.95,.1)),gd,6,.35,32)),(8,fist(((.45,-.9,.08),(-.85,-.5,.08)),gd,12,.45,-42),2),(12,fist(((.15,-.95,.05),(-.95,-.2,.05)),gd,12,.42,-55)),(20,idle0)],'Hook')
    tween([(0,idle0),(6,fist(gd,((.35,.35,-.88),(.05,-.75,-.55)),26,.85,-34)),(11,fist(gd,((.12,-.72,.68),(-.06,-.22,.98)),-10,.12,36,.28,-14),2),(16,fist(gd,((.12,-.5,.86),(-.05,-.08,1)),-14,.18,42,.34,-18)),(21,fist(gd,((.3,-.6,-.3),(-.1,-.9,.2)),8,.5,12)),(28,idle0)],'Uppercut')
for o in list(bpy.data.objects):
    if o not in(ob,ar): bpy.data.objects.remove(o)
for pb in ar.pose.bones: pb.matrix_basis=Matrix.Identity(4)
keep=set(clips.values())|{'Slam','Ultimate','Hook','Uppercut'}
for a in list(bpy.data.actions):
    if a.name not in keep: bpy.data.actions.remove(a)
sc.render.fps=30; bpy.ops.wm.save_as_mainfile(filepath=d+'/rigged.blend')
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); ar.select_set(True)
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',use_selection=True,export_animation_mode='NLA_TRACKS',export_force_sampling=True,export_materials='NONE',export_attributes=False)
print('DONE')
