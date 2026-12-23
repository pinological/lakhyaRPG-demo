"""Rig Jakari. He is modelled holding his drum and stick, so the joints sit in that pose and the clips are carried over from there.
blender -b -P rig.py -- <folder with uv.blend> <AnimationLibrary gltf> <out.glb>"""
import bpy,sys,os,math,numpy as np
from collections import defaultdict
from mathutils import Vector as Vc, Matrix, Quaternion
d,anim,out=sys.argv[-3:]; HERE=os.path.dirname(os.path.abspath(__file__)); lib=HERE+'/../rig.py'
bpy.ops.wm.open_mainfile(filepath=d+'/uv.blend'); ob=bpy.data.objects['Jakari']; me=ob.data; sc=bpy.context.scene
for o in list(bpy.data.objects):
    if o is not ob: bpy.data.objects.remove(o)
for i in(5,6): # the thighs are never seen, so they are made slim and stay clear of the skirt
    m_=[v for v in me.vertices if me.attributes['isl'].data[v.index].value==i]
    for v in m_:
        t=min(1,max(0,(v.co.z-.50)/.10)); t=t*t*(3-2*t)
        if t>0: c=np.mean([w.co[:] for w in m_ if abs(w.co.z-v.co.z)<.05],0); v.co.x+=(c[0]-v.co.x)*.55*t; v.co.y+=(c[1]-v.co.y)*.55*t
P='mixamorig'; KI=True; who='Kichkandi'; HIPZ=1.0; V=np.array([v.co for v in me.vertices]); E=np.array([e.vertices[:] for e in me.edges]); n=len(V); I=np.array([a.value for a in me.attributes['isl'].data])
J={'Hips':(None,(.03,-.08,1.0),(.03,-.09,1.1)),'Spine':('Hips',(.03,-.09,1.1),(.03,-.09,1.26)),'Spine2':('Spine',(.03,-.09,1.26),(.04,-.06,1.5)),'Neck':('Spine2',(.04,-.06,1.5),(.035,-.1,1.62)),'Head':('Neck',(.035,-.1,1.62),(.035,-.1,2.0))}
ARM={'Left':[(.10,-.05,1.44),(.245,-.05,1.42),(.315,-.075,1.16),(.336,-.19,.96),(.33,-.215,.84)],'Right':[(-.04,-.03,1.44),(-.17,-.01,1.42),(-.21,.0,1.17),(-.31,-.24,1.17),(-.355,-.33,1.175)]}
LEG={'Left':[(.12,-.085,.96),(.185,-.115,.52),(.228,.02,.13),(.265,-.17,.03)],'Right':[(-.065,-.06,.96),(-.15,-.065,.52),(-.178,.06,.13),(-.235,-.11,.03)]}
for s in('Left','Right'):
    a,l=ARM[s],LEG[s]
    for nm,pa,x0,x1 in((s+'Shoulder','Spine2',a[0],a[1]),(s+'Arm',s+'Shoulder',a[1],a[2]),(s+'ForeArm',s+'Arm',a[2],a[3]),(s+'Hand',s+'ForeArm',a[3],a[4]),(s+'UpLeg','Hips',l[0],l[1]),(s+'Leg',s+'UpLeg',l[1],l[2]),(s+'Foot',s+'Leg',l[2],l[3])): J[nm]=(pa,x0,x1)
def comps(keep):
    par=np.arange(n)
    def f(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for a,b in E:
        if keep[a] and keep[b]: par[f(a)]=f(b)
    return np.array([f(i) if keep[i] else -1 for i in range(n)])
CH={}
def chain(nm,anchor,pts):
    for i in range(len(pts)-1): J[f'{nm}{i}']=(anchor if i==0 else f'{nm}{i-1}',pts[i],pts[i+1])
    J[f'{nm}End']=(f'{nm}{len(pts)-2}',pts[-1],tuple(np.array(pts[-1])+(0,0,-.04))); CH[nm]=len(pts)-1
chain('Hair','Head',[(.03,.02,1.64),(-.01,.13,1.44),(-.05,.2,1.28),(-.1,.26,1.14)]); NS=8; SC_=np.array([.03,-.07])
for i in range(NS):
    a=2*math.pi*i/NS; dr=np.array([math.sin(a),-math.cos(a)]); pts=[]
    for zz in(.98,.77,.56,.36):
        q=V[(I==0)&(np.abs(V[:,2]-zz)<.06)][:,:2]-SC_; q=q[np.linalg.norm(q,axis=1)<.45]; r=np.linalg.norm(q,axis=1); m=(q@dr)/(r+1e-6)>.85; rr=np.percentile(r[m],80) if m.any() else .25; pts.append((float(SC_[0]+dr[0]*rr),float(SC_[1]+dr[1]*rr),zz))
    chain(f'Skirt{chr(65+i)}','Hips',pts)
for k in('Head','LeftHand','RightHand','LeftFoot','RightFoot'): J[k+'End']=(k,J[k][2],tuple(np.array(J[k][2])+(0,0,.03)))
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

b=I==0; W[:]=soft(V,['Hips','Spine','Spine2'],4); la=b&(x>.235+.05*(z<1.0))&(z<1.5)&(z>.78); ra=b&(x<-.165-.1*(z<1.0))&(z<1.5)&(z>1.0); big=lambda m:(lambda c:c==np.bincount(c[c>=0]).argmax())(comps(m)); la=big(la); ra=big(ra); up=b&(z>1.40)&~la&~ra
for m,s in((up&(x>.03),'Left'),(up&(x<=.03),'Right')): W[m]=soft(V[m],['Spine2',s+'Shoulder','Neck'],4)
for m,s in((la,'Left'),(ra,'Right')): W[m]=soft(V[m],[s+'Shoulder',s+'Arm',s+'ForeArm',s+'Hand'],6)
hd=b&(z>1.60)&(np.abs(x-.03)<.2); t=ss(1.55,1.62,z); m=b&(z>1.53)&(np.abs(x-.03)<.14); nk=soft(V[m],['Neck','Spine2'],4); W[m]=nk*(1-t[m,None]); W[m,ix['Head']]+=t[m]
sk=b&~la&~ra&(z<.99); t=np.clip((.99-z)/.10,0,1); an=(np.arctan2(x-SC_[0],-(y-SC_[1]))/(2*np.pi)%1)*NS; i0=np.floor(an).astype(int)%NS; f=an-np.floor(an); f=f*f*(3-2*f); S=np.zeros_like(W)
for i in range(NS): S+=along(f'Skirt{chr(65+i)}',z,'Hips')*(np.where(i0==i,1-f,0)+np.where((i0+1)%NS==i,f,0))[:,None]
W[sk]=(W*(1-t)[:,None]+S*t[:,None])[sk]
for q,s in((6,'Left'),(5,'Right')): W[I==q]=soft(V[I==q],[s+'UpLeg',s+'Leg',s+'Foot'],7)
def one(m,k): W[m]=0; W[m,ix[k]]=1
h=I==1; W[h]=along('Hair',z[h],'Head',.12); fr=h&(y<-.02)&(z<1.6); t=ss(1.6,1.46,z)[fr][:,None]; W[fr]*=1-t; W[fr,ix['Spine2']]+=t[:,0]
rigid_=np.zeros(n,bool); from_=V[b]; Wb=W[b].copy()
from mathutils.kdtree import KDTree
kd=KDTree(len(from_)); [kd.insert(Vc(p),i) for i,p in enumerate(from_)]; kd.balance()
for q in np.unique(I):
    if q in(0,1,5,6): continue
    m=I==q; c=V[m].mean(0); rigid_|=m
    if c[2]>1.62 or q==3: one(m,'Head')
    elif q==4 or c[0]<-.36 or (q!=2 and c[0]<-.3): one(m,'RightHand') # drum, spike, ribbons
    elif q==9 or (c[0]>.36 and c[2]<.92): one(m,'LeftHand')
    elif q==2: # the beads lie on the cloth, so they move exactly as it does
        for v in np.flatnonzero(m): W[v]=Wb[kd.find(Vc(V[v]))[1]]
    elif c[2]<.3: one(m,'LeftFoot' if c[0]>.03 else 'RightFoot')
    else: # bells, leaves, vines, sash, bag: hang on whatever is closest
        W[m]=np.mean([Wb[kd.find(Vc(p))[1]] for p in V[m]],0)
W/=W.sum(1,keepdims=True)+1e-9
deg=np.bincount(E.ravel(),minlength=n)[:,None]+1e-9; rigid=rigid_
for _ in range(4 if KI else 6): A=np.zeros_like(W); np.add.at(A,E[:,0],W[E[:,1]]); np.add.at(A,E[:,1],W[E[:,0]]); W[~rigid]=(.5*W+.5*A/deg)[~rigid]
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
if KI: sub("math.radians(11*g)","math.radians(1*g)"); sub("math.radians(4*g)","math.radians(0*g)"); sub("math.radians(14)","math.radians(4)")
else: sub("math.radians(14)","math.radians(20)"); sub("math.radians(11*g)","math.radians(7*g)")
if KI: # small steps under a long sari: her thighs move at under half of the source swing
    sub("    ar.animation_data_create(); act=bpy.data.actions.new(name)","    act_rows=[calm(*carry(r,name),.4 if name in('Swing','PunchR','PunchL','Slam') else 1) for r in act_rows]; ar.animation_data_create(); act=bpy.data.actions.new(name)")
# He carries the drum in front of him and the stick at his side, the way he was sculpted, and he walks tall
HOLD={'Idle':(.92,.8),'Walk':(.86,.62),'Jog':(.84,.6),'Sprint':(.8,.55),'Hit':(.75,.6),'PunchL':(.85,0),'PunchR':(0,.6),'Swing':(.55,0)}
def carry(r,name):
    dl,hip=r; dl={k:m.copy() for k,m in dl.items()}; mix=lambda a,b,t:a.to_quaternion().slerp(b.to_quaternion(),t).to_matrix(); one=Matrix.Identity(3); old=dl['Spine2'].copy()
    up={'Jog':.7,'Sprint':.6,'Walk':.4,'Idle':.3}.get(name,0)
    if up:
        for k in('Spine','Spine2','Neck','Head'): dl[k]=mix(dl[k],one,up)
        t=dl['Spine2']@old.inverted()
        for s_ in('Left','Right'):
            for b in('Shoulder','Arm','ForeArm','Hand'): dl[s_+b]=t@dl[s_+b]
    for s_,w in zip(('Right','Left'),HOLD.get(name,(0,0))):
        for b in('Shoulder','Arm','ForeArm','Hand'): dl[s_+b]=mix(dl[s_+b],dl['Spine2'],w)
    return dl,hip
def calm(dl,hip,g=1): # a sari allows short steps: take the foot path, shorten it, and solve hip-knee-ankle again so both knees stay under the cloth
    gh=ground(dl,hip,0); low=(hip.z-gh.z)*.3; p_=fk(dl,gh); dl={k:m.copy() for k,m in dl.items()}; dl['Hips']=Quaternion((1,0,0,0)).slerp(dl['Hips'].to_quaternion(),.45).to_matrix(); hz=min(.99,max(.972,gh.z)); hp=Vc((H['Hips'][0]+(gh.x-H['Hips'][0])*.6,H['Hips'][1]+(gh.y-H['Hips'][1])*.5,hz+low))
    for s_,q_ in(('Left',1),('Right',-1)):
        a_=p_[s_+'Foot']; root=hp+dl['Hips']@off[s_+'UpLeg']; fwd=max(-.24,min(.24,(a_.y-gh.y)*.7*g)); t_=Vc((hp.x+q_*(.15+.02*g),hp.y+.06+fwd,.13+low+.55*min(.22,max(0,a_.z-.13)))); v_=t_-root; l1=Vc(D(H,s_+'UpLeg',s_+'Leg')).length; l2=Vc(D(H,s_+'Leg',s_+'Foot')).length; d_=min(v_.length,(l1+l2)*.998); u_=v_.normalized()
        ca=(l1*l1+d_*d_-l2*l2)/(2*l1*d_); pole=Vc((0,-1,0)); pole=(pole-u_*pole.dot(u_)).normalized(); kn=root+u_*(l1*ca)+pole*(l1*math.sqrt(max(0,1-ca*ca))); X_=(1,0,0)
        dl[s_+'UpLeg']=fr(kn-root,X_)@fr(D(H,s_+'UpLeg',s_+'Leg'),X_).inverted(); dl[s_+'Leg']=fr(t_-kn,X_)@fr(D(H,s_+'Leg',s_+'Foot'),X_).inverted()
        f_=dl[s_+'Foot'].to_quaternion(); f_=f_ if f_.w>=0 else -f_; e_=f_.to_euler(); dl[s_+'Foot']=Matrix.Rotation(max(-.35,min(.35,e_.x*.45)),3,'X')
    return dl,hp
exec(s)
