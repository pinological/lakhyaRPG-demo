"""Rig Khyah or Kichkandi with Lakhya's skeleton names and motions, plus loose chains (hair, shawl, skirt) that the game moves as cloth."""
import bpy,sys,math,numpy as np
from collections import defaultdict
from mathutils import Vector as Vector2, Vector as Vc, Matrix, Quaternion
who,lib,d,anim,out=sys.argv[-5:]
bpy.ops.wm.open_mainfile(filepath=d+'/uv.blend'); ob=bpy.data.objects[who]; me=ob.data; sc=bpy.context.scene
for o in list(bpy.data.objects):
    if o is not ob: bpy.data.objects.remove(o)
P='mixamorig'; KI=who=='Kichkandi'
if KI: # the source legs are open tubes that stop below the knee: grow real knees and thighs up to the hips
    import bmesh; bm=bmesh.new(); bm.from_mesh(me); il=bm.verts.layers.int['isl']; uvl=bm.loops.layers.uv.active
    for L_ in(2,3):
        tz_=max(v.co.z for v in bm.verts if v[il]==L_); cap=[f for f in bm.faces if f.verts[0][il]==L_ and f.normal.z>.8 and min(v.co.z for v in f.verts)>tz_-.03]; print('CAP',len(cap)); bmesh.ops.delete(bm,geom=cap,context='FACES')
        ed_=[e for e in bm.edges if e.is_boundary and e.verts[0][il]==L_ and min(v.co.z for v in e.verts)>.40]; vs={v for e in ed_ for v in e.verts}; q=1 if sum(v.co.x for v in vs)>0 else -1; c0=sum((v.co for v in vs),Vc())/len(vs); print('TOP',L_,len(vs),[round(x,3) for x in c0],round(max((v.co-c0).length for v in vs),3))
        cf=min((f for f in bm.faces if f.verts[0][il]==L_),key=lambda f:abs(f.calc_center_median().z-.36)+3*max(0,f.calc_center_median().y+.05)); ucen=sum((l[uvl].uv for l in cf.loops),Vector2((0,0)))/len(cf.loops); uvs={v:ucen.copy() for v in vs}; cur=ed_; prev={v:v for v in vs}; org={v:(v.co-c0)*Vc((1,1,0)) for v in vs}
        for z_,sc_ in((.485,.92),(.53,.90),(.60,.98),(.72,1.16),(.84,1.26),(.93,1.18)):
            r_=bmesh.ops.extrude_edge_only(bm,edges=cur)['geom']; nv=[g for g in r_ if isinstance(g,bmesh.types.BMVert)]; t_=(z_-c0.z)/(.96-c0.z); cx=c0.x+(.09*q-c0.x)*t_; cy=c0.y+(-.07-c0.y)*t_-(.012 if .5<z_<.6 else 0); np_={}
            for v in nv: o_=min(org,key=lambda k:(Vc((k.co.x if 0 else org[k].x,org[k].y))-Vc((0,0))).length if 0 else (prev[k].co-v.co).length); np_[o_]=v
            for v in nv: uvs[v]=uvs[[k for k,x in np_.items() if x is v][0]]
            for k,v in np_.items(): v.co=Vc((cx,cy,z_))+org[k]*sc_; v[il]=L_
            for g in r_:
                if isinstance(g,bmesh.types.BMFace):
                    for l in g.loops: l[uvl].uv=uvs[l.vert]
            prev=np_; cur=[g for g in r_ if isinstance(g,bmesh.types.BMEdge) and g.is_boundary and all(v in nv for v in g.verts)]
    bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if f.verts[0][il] in(2,3)]); bm.to_mesh(me); bm.free(); [setattr(p_,'use_smooth',True) for p_ in me.polygons]
V=np.array([v.co for v in me.vertices]); E=np.array([e.vertices[:] for e in me.edges]); n=len(V)
def comps(keep):
    par=np.arange(n)
    def f(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for a,b in E:
        if keep[a] and keep[b]: par[f(a)]=f(b)
    return np.array([f(i) if keep[i] else -1 for i in range(n)])
if KI:
    A_=dict(hip=(0,-.09,1.0),sp=(0,-.1,1.08),s2=(0,-.1,1.24),nk=(0,-.09,1.52),hd=(0,-.11,1.66),top=(0,-.12,1.98),s0=(.05,-.08,1.53),ar=(.185,-.07,1.545),el=(.32,-.065,1.32),wr=(.457,-.15,1.13),ha=(.545,-.19,.93),ul=(.09,-.07,.96),kn=(.11,-.08,.53),an=(.12,-.059,.13),ft=(.15,-.2,.03)); HIPZ=.985
else:
    A_=dict(hip=(0,-.03,.95),sp=(0,-.03,1.05),s2=(0,-.02,1.2),nk=(0,0,1.48),hd=(0,-.02,1.62),top=(0,-.04,2.0),s0=(.08,0,1.5),ar=(.29,.01,1.47),el=(.405,.03,1.22),wr=(.548,-.04,.97),ha=(.58,-.1,.81),ul=(.14,-.04,.92),kn=(.17,-.02,.52),an=(.215,.055,.16),ft=(.25,-.12,.03)); HIPZ=.94
mx=lambda q,p:(q*p[0],p[1],p[2]); J={'Hips':(None,A_['hip'],A_['sp']),'Spine':('Hips',A_['sp'],A_['s2']),'Spine2':('Spine',A_['s2'],A_['nk']),'Neck':('Spine2',A_['nk'],A_['hd']),'Head':('Neck',A_['hd'],A_['top'])}
for s,q in(('Left',1),('Right',-1)):
    for nm,pa,a,b in((s+'Shoulder','Spine2','s0','ar'),(s+'Arm',s+'Shoulder','ar','el'),(s+'ForeArm',s+'Arm','el','wr'),(s+'Hand',s+'ForeArm','wr','ha'),(s+'UpLeg','Hips','ul','kn'),(s+'Leg',s+'UpLeg','kn','an'),(s+'Foot',s+'Leg','an','ft')): J[nm]=(pa,mx(q,A_[a]),mx(q,A_[b]))
CH={}
def chain(nm,anchor,pts):
    for i in range(len(pts)-1): J[f'{nm}{i}']=(anchor if i==0 else f'{nm}{i-1}',pts[i],pts[i+1])
    J[f'{nm}End']=(f'{nm}{len(pts)-2}',pts[-1],tuple(np.array(pts[-1])+(0,0,-.04))); CH[nm]=len(pts)-1
core0=list(J)
if KI:
    chain('Hair','Head',[(0,.02,1.62),(0,.10,1.36),(0,.17,1.12),(0,.21,.88)]); chain('Pallu','Spine2',[(.19,.05,1.52),(.19,.10,1.20),(.19,.15,.88),(.19,.19,.55)]); NS=8; sk=V[(V[:,2]>.21)&(V[:,2]<.96)&(np.abs(V[:,0])<.24)]
    for i in range(NS):
        a=2*math.pi*i/NS; dr=np.array([math.sin(a),-math.cos(a)]); pts=[]
        for z in(.94,.70,.46,.22): pts.append((float(dr[0]*np.interp(z,[.22,.94],[.225,.20])),float(-.07+dr[1]*np.interp(z,[.22,.94],[.20,.15])),z))
        chain(f'Skirt{chr(65+i)}','Hips',pts)
else: chain('FlapF','Hips',[(0,-.21,.96),(0,-.225,.77),(0,-.235,.58)]); chain('FlapB','Hips',[(0,.17,.96),(0,.185,.85),(0,.195,.74)])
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
if KI:
    I=np.array([a.value for a in me.attributes['isl'].data]); b=I==0; W[:]=soft(V,['Hips','Spine','Spine2'],4)
    arm=b&(((z<1.41)&(ax>.17+(1.41-z)*.5))|((z>=1.41)&(ax>.165)))&(z>.9); up=b&(z>1.45)&(ax<.17); lr(up,['Spine2','*Shoulder','Neck'],4)
    C=comps(b&(z<1.30)&~arm); low=np.unique(C[(C>=0)]); 
    for c in low: q=C==c; print('COMP',q.sum(),V[q].min(0).round(2),V[q].max(0).round(2)) if q.sum()>15 else None
    skirt=b&~arm&(z<1.02); t=np.clip((1.02-z)/.12,0,1); an=(np.arctan2(x,-(y+.07))/(2*np.pi)%1)*NS; i0=np.floor(an).astype(int)%NS; f=an-np.floor(an); f=f*f*(3-2*f); S=np.zeros_like(W)
    for i in range(NS):
        w=np.where(i0==i,1-f,0)+np.where((i0+1)%NS==i,f,0); S+=along(f'Skirt{chr(65+i)}',z,'Hips')*w[:,None]
    W[skirt]=(W*(1-t)[:,None]+S*t[:,None])[skirt]
    pal=np.zeros(n,bool)
    for c in low:
        q=C==c
        if q.sum()>15 and x[q].min()>.02 and y[q].max()>.12 and z[q].min()>.35: pal|=q
    print('PALLU',pal.sum()); pal|=b&~arm&(z>=1.30)&(z<1.5)&(x>.08)&(x<.30)&(y>.055); W[pal]=along('Pallu',z[pal],'Spine2')
    lr(arm,['*Shoulder','*Arm','*ForeArm','*Hand'],6); lr(np.isin(I,[2,3,4,5,15,16]),['*UpLeg','*Leg','*Foot'],7); lr(np.isin(I,[7,8,17]),['*ForeArm'],1); hd=(b&(z>1.70))|np.isin(I,[9,10,11,12,13,14]); W[hd]=0; W[hd,ix['Head']]=1; nk=b&(z>1.58)&(z<=1.70)&(ax<.13); W[nk]=soft(V[nk],['Neck','Head','Spine2'],4); W[(I==6)|(I>=18)]=0; W[(I==6)|(I>=18),ix['Spine2']]=1
    h=I==1; W[h]=along('Hair',z[h],'Head',.14); fr=h&(y<-.03)&(z<1.66); t=ss(1.66,1.52,z)[fr][:,None]; W[fr]*=1-t; W[fr,ix['Spine2']]+=t[:,0]
else:
    arm=(ax>np.interp(z,[.6,.9,1.3,1.42],[.40,.35,.262,.20]))&(z>.62)&(z<1.62); W[:]=soft(V,['Hips','Spine','Spine2'],4); up=(z>1.38)&~arm; lr(up,['Spine2','*Shoulder','Neck','Head'],4); lr(arm,['Spine2','*Shoulder','*Arm','*ForeArm','*Hand'],5); hd=(z>1.60)&(ax<.24); t=ss(1.56,1.66,z)[hd][:,None]; W[hd]*=1-t; W[hd,ix['Head']]+=t[:,0]
    col=(z>1.30)&(z<1.60)&(ax<.27)&(y<.0)&(segd(V,'Neck')>.12)&~arm; W[col]=0; W[col,ix['Spine2']]=1; leg=(z<1.0)&~arm; k=ss(1.0,.84,z)[leg][:,None]; B0=W[leg].copy(); lr(leg,['Hips','*UpLeg','*Leg','*Foot'],6); W[leg]=B0*(1-k)+W[leg]*k
    c=leg&(ax<.10)&(z>.6)&(np.abs(y+.02)<.14); t=(1-ss(0,.10,ax))[c][:,None]*.5; W[c]=W[c]*(1-t)+np.stack([W[c][:,ix.get(names[j].replace('Left','#').replace('Right','Left').replace('#','Right'),j)] for j in range(len(names))],1)*t
    for nm,m in(('FlapF',(y<-.165)&(ax<.16)&(z<.985)&(z>.5)),('FlapB',(y>.13)&(ax<.16)&(z<.985)&(z>.70))): W[m]=along(nm,z[m],'Hips',.08)
    sd=leg&(z>.64)&(z<.98)&(ax>.18)&~((np.abs(y)<.1)&(ax<.24)); W[sd,ix['Hips']]+=.9*ss(.62,.95,z[sd]); rg=(z>.95)&(z<1.17)&~arm; W[rg]=0; W[rg,ix['Hips']]=1
W/=W.sum(1,keepdims=True)+1e-9
deg=np.bincount(E.ravel(),minlength=n)[:,None]+1e-9; rigid=np.isin(I,[4,5,6,7,8,17])|(I>=9) if KI else (z>.95)&(z<1.17)&~arm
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
    sub("    ar.animation_data_create(); act=bpy.data.actions.new(name)","    act_rows=[calm(*r,.4 if name in('Swing','PunchR','PunchL','Slam') else 1) for r in act_rows]; ar.animation_data_create(); act=bpy.data.actions.new(name)")
def calm(dl,hip,g=1): # a sari allows short steps: take the foot path, shorten it, and solve hip-knee-ankle again so both knees stay under the cloth
    gh=ground(dl,hip,0); low=(hip.z-gh.z)*.3; p_=fk(dl,gh); dl={k:m.copy() for k,m in dl.items()}; dl['Hips']=Quaternion((1,0,0,0)).slerp(dl['Hips'].to_quaternion(),.45).to_matrix(); hz=min(.99,max(.972,gh.z)); hp=Vc((gh.x*.6,H['Hips'][1]+(gh.y-H['Hips'][1])*.5,hz+low))
    for s_,q_ in(('Left',1),('Right',-1)):
        a_=p_[s_+'Foot']; root=hp+dl['Hips']@off[s_+'UpLeg']; fwd=max(-.15,min(.15,(a_.y-gh.y)*.5*g)); t_=Vc((hp.x+q_*(.10+.02*g),hp.y+.03+fwd,.13+low+.55*min(.22,max(0,a_.z-.13)))); v_=t_-root; l1=Vc(D(H,s_+'UpLeg',s_+'Leg')).length; l2=Vc(D(H,s_+'Leg',s_+'Foot')).length; d_=min(v_.length,(l1+l2)*.998); u_=v_.normalized()
        ca=(l1*l1+d_*d_-l2*l2)/(2*l1*d_); pole=Vc((0,-1,0)); pole=(pole-u_*pole.dot(u_)).normalized(); kn=root+u_*(l1*ca)+pole*(l1*math.sqrt(max(0,1-ca*ca))); X_=(1,0,0)
        dl[s_+'UpLeg']=fr(kn-root,X_)@fr(D(H,s_+'UpLeg',s_+'Leg'),X_).inverted(); dl[s_+'Leg']=fr(t_-kn,X_)@fr(D(H,s_+'Leg',s_+'Foot'),X_).inverted()
        f_=dl[s_+'Foot'].to_quaternion(); f_=f_ if f_.w>=0 else -f_; e_=f_.to_euler(); dl[s_+'Foot']=Matrix.Rotation(max(-.35,min(.35,e_.x*.45)),3,'X')
    return dl,hp
exec(s)
