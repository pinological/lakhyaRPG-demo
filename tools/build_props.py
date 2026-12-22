"""Blender: builds the Newari-square props, fractures them, and bakes each collapse at 15 FPS.
   blender -b --factory-startup -P tools/build_props.py -- public/models"""
import bpy,bmesh,sys,math,json,random,numpy as np
from mathutils import Vector as V, Matrix, Quaternion
out=sys.argv[-1]; bpy.ops.wm.read_factory_settings(use_empty=True)
MATS=['brick','wood','roof','stone','gold','clay','lamp','cloth','plaster','window']; mats=[bpy.data.materials.new(n) for n in MATS]; MI={n:i for i,n in enumerate(MATS)}
FPS,FR=15,40
# ---------- closed primitive parts: each returns a bmesh
def fin(b,m,bev=0):
    if bev: bmesh.ops.bevel(b,geom=list(b.edges),offset=bev,segments=1,affect='EDGES')
    bmesh.ops.recalc_face_normals(b,faces=b.faces)
    for f in b.faces: f.material_index=MI[m]
    return b
def box(m,c,s,rz=0,bev=.0):
    b=bmesh.new(); bmesh.ops.create_cube(b,size=1); bmesh.ops.transform(b,matrix=Matrix.Translation(c)@Matrix.Rotation(rz,4,'Z')@Matrix.Diagonal((*s,1)),verts=b.verts); return fin(b,m,bev)
def lathe(m,prof,seg=14,c=(0,0,0)):
    b=bmesh.new(); rs=[[b.verts.new((c[0]+r*math.cos(2*math.pi*i/seg),c[1]+r*math.sin(2*math.pi*i/seg),c[2]+z)) for i in range(seg)] for r,z in prof]
    for a,d in zip(rs,rs[1:]):
        for i in range(seg): b.faces.new((a[i],a[(i+1)%seg],d[(i+1)%seg],d[i]))
    b.faces.new(rs[0][::-1]); b.faces.new(rs[-1]); r=fin(b,m)
    for f in r.faces: f.smooth=len(f.verts)==4
    return r
def roof(z,w,h,top,m='roof'):
    """flared square pagoda roof"""
    b=bmesh.new(); pr=[(w*.97,z-.07),(w,z+.05),(w*.72+top*.28,z+h*.24),(w*.38+top*.62,z+h*.58),(top,z+h)]; rs=[]
    for j,(r,zz) in enumerate(pr):
        ring=[]
        for sx,sy in((-1,-1),(0,-1),(1,-1),(1,0),(1,1),(0,1),(-1,1),(-1,0)):
            up=.16*w/2.5 if (sx and sy and j<2) else 0; ring.append(b.verts.new((sx*r,sy*r,zz+up)))
        rs.append(ring)
    for a,d in zip(rs,rs[1:]):
        for i in range(8): b.faces.new((a[i],a[(i+1)%8],d[(i+1)%8],d[i]))
    b.faces.new(rs[0][::-1]); b.faces.new(rs[-1]); return fin(b,m)
def pinnacle(z,s): return lathe('gold',[(.22*s,z),(.26*s,z+.1*s),(.12*s,z+.18*s),(.24*s,z+.34*s),(.2*s,z+.5*s),(.07*s,z+.62*s),(.09*s,z+.72*s),(.02*s,z+1.15*s)],10)
def pagoda(tiers,w,plinth):
    p=[]; z=0
    for i in range(plinth): s=w*1.75-i*.42*w/2; p.append(box('brick',(0,0,z+.2),(2*s,2*s,.4))); p.append(box('stone',(0,0,z+.43),(2*s+.1,2*s+.1,.07))); z+=.46
    for t in range(tiers):
        k=1-t*.25; bw=w*.62*k; h=(1.9 if t==0 else 1.05)*w/2.2
        p.append(box('brick',(0,0,z+h/2),(2*bw,2*bw,h)))
        for a in range(4):
            r=Matrix.Rotation(a*math.pi/2,4,'Z'); q=lambda x,y,zz:tuple(r@V((x,y,zz)))
            p.append(box('wood',q(0,-bw-.04,z+h*.46),(.62*k*w/2.2,.14,h*.8) if a%2==0 else (.14,.62*k*w/2.2,h*.8)))
            p.append(box('window',q(0,-bw-.1,z+h*.46),(.36*k*w/2.2,.06,h*.56) if a%2==0 else (.06,.36*k*w/2.2,h*.56)))
            p.append(box('wood',q(bw*1.3,-bw*1.3,z+h/2),(.13,.13,h)) if t==0 else box('wood',q(bw,-bw,z+h/2),(.16,.16,h)))
            p.append(box('wood',q(0,-bw*1.25,z+h-.06),(2*bw*1.3,.12,.14) if a%2==0 else (.12,2*bw*1.3,.14)))
        z+=h; rh=.95*k*w/2.2; p.append(roof(z,w*k*1.12,rh,bw*.62 if t<tiers-1 else .12)); z+=rh*.93
    p.append(pinnacle(z,.9*w/2.2)); return p
def P_pot(): return [lathe('clay',[(.16,0),(.3,.12),(.38,.32),(.33,.52),(.18,.62),(.2,.7),(.25,.74)],16)]
def P_urn(): return [lathe('gold',[(.2,0),(.22,.05),(.12,.12),(.3,.3),(.36,.46),(.28,.6),(.15,.68),(.24,.76)],18)]
def P_crate():
    p=[box('wood',(0,0,.45),(.8,.8,.8))]
    for sx in(-1,1):
        for sy in(-1,1): p.append(box('wood',(sx*.42,sy*.42,.46),(.1,.1,.92)))
        for z in(.06,.86): p+= [box('wood',(sx*.43,0,z),(.08,.78,.1)),box('wood',(0,sx*.43,z),(.78,.08,.1))]
    return p
def P_lantern(): return [box('stone',(0,0,.12),(.9,.9,.24)),box('stone',(0,0,.3),(.62,.62,.14)),lathe('stone',[(.2,.36),(.15,.5),(.15,1.35),(.24,1.5)],8),box('wood',(0,0,1.56),(.6,.6,.1)),box('lamp',(0,0,1.8),(.32,.32,.4)),*[box('wood',(x*.21,y*.21,1.8),(.06,.06,.42)) for x in(-1,1) for y in(-1,1)],roof(2.04,.46,.34,.05),pinnacle(2.34,.3)]
def P_chaitya(): return [box('stone',(0,0,.2),(2,2,.4)),box('stone',(0,0,.55),(1.6,1.6,.3)),lathe('stone',[(.7,.7),(.76,.8),(.7,1.2),(.5,1.5),(.26,1.62)],18),box('gold',(0,0,1.77),(.4,.4,.3)),lathe('gold',[(.24,1.92),(.2,2.05),(.14,2.3),(.07,2.6),(.02,2.85)],10)]
def P_wall(): return [box('brick',(0,0,.5),(2.6,.42,1.0)),box('stone',(0,0,1.05),(2.75,.56,.1))]
def P_stall():
    p=[box('wood',(0,0,.8),(2.2,1.1,.1)),box('wood',(0,.5,.4),(2.1,.07,.7)),box('cloth',(0,-.56,.62),(2.2,.04,.42))]
    for x in(-1,1):
        for y in(-1,1): p.append(box('wood',(x*1.05,y*.52,1.15),(.1,.1,2.3)))
    r=box('cloth',(0,-.1,2.38),(2.7,1.7,.07)); bmesh.ops.rotate(r,cent=(0,0,2.38),matrix=Matrix.Rotation(.16,3,'X'),verts=r.verts); p.append(r)
    for i in range(5): p.append(lathe('clay' if i%2 else 'gold',[(.07,.85),(.14,.95),(.12,1.06),(.07,1.13)],10,(-.8+i*.4,0,0)))
    return p
def P_bell():
    p=[box('stone',(0,0,.15),(2.4,1.1,.3))]
    for x in(-1,1): p.append(box('stone',(x*.85,0,1.4),(.28,.36,2.2)))
    return p+[box('wood',(0,0,2.55),(2.4,.3,.22)),lathe('gold',[(.46,1.3),(.42,1.36),(.34,1.75),(.27,2.1),(.1,2.3),(.05,2.45)],20),box('roof',(0,0,2.76),(2.7,.8,.14))]
def house(w,h,seed):
    r=random.Random(seed); d=2.4; p=[box('plaster' if seed%3==1 else 'brick',(0,0,h/2),(w,d,h)),box('stone',(0,-.05,.18),(w+.12,d+.2,.36))]; n=max(2,int(w/1.5)); fl=int(h/2.1)
    for f in range(fl):
        z=1.15+f*2.1
        p.append(box('wood',(0,-d/2-.06,(f+1)*2.1),(w+.06,.16,.14)))
        for i in range(n):
            x=(i+.5)*w/n-w/2; door=f==0 and i==n//2; hh=1.7 if door else 1.05; zz=.95 if door else z
            p.append(box('wood',(x,-d/2-.05,zz),(.95,.16,hh))); p.append(box('wood',(x,-d/2-.1,zz+hh/2+.03),(1.25,.24,.1)))
            p.append(box('window' if r.random()<.55 and not door else 'wood',(x,-d/2-.12,zz-.02),(.62,.08,hh-.3)))
            if not door:
                for k in(-1,0,1): p.append(box('wood',(x+k*.17,-d/2-.175,zz),(.04,.04,hh-.3)))
    b=bmesh.new(); e=.75; A=[(-w/2-.3,-d/2-e,h-.12),(w/2+.3,-d/2-e,h-.12),(w/2+.3,d/2+e,h-.12),(-w/2-.3,d/2+e,h-.12),(-w/2-.3,0,h+1.25),(w/2+.3,0,h+1.25)]; v=[b.verts.new(a) for a in A]
    for q in((0,1,5,4),(2,3,4,5),(0,4,3),(1,2,5),(3,2,1,0)): b.faces.new([v[i] for i in q])
    p.append(fin(b,'roof'))
    for i in range(int(w/1.1)+1): s=box('wood',((i*1.1)-w/2+.1,-d/2-.35,h-.42),(.08,.85,.1)); bmesh.ops.rotate(s,cent=((i*1.1)-w/2,-d/2-.35,h-.42),matrix=Matrix.Rotation(-.7,3,'X'),verts=s.verts); p.append(s)
    return p
# name:(parts,cells per m^3-ish target,mode)
PROPS={'pot':(P_pot,14,'burst'),'urn':(P_urn,10,'burst'),'crate':(P_crate,22,'burst'),'lantern':(P_lantern,30,'topple'),'chaitya':(P_chaitya,46,'topple'),'wall':(P_wall,34,'topple'),'stall':(P_stall,40,'burst'),'bell':(P_bell,36,'topple'),
'shrine':(lambda:pagoda(2,1.35,2),110,'collapse'),'pagoda':(lambda:pagoda(3,2.6,3),190,'collapse')}
HOUSES=((6,6.4),(7.6,8.4),(5,4.3),(9,6.4))
for _i,(_w,_h) in enumerate(HOUSES): PROPS[f'house{_i}']=(lambda w=_w,h=_h,i=_i:house(w,h,i),300,'facade')
# ---------- helpers
def to_mesh(bms,name,shard=None):
    me=bpy.data.meshes.new(name); vs=[];fs=[];mi=[];sm=[];sh=[];o=0
    for i,b in enumerate(bms):
        b.verts.index_update(); vs+=[v.co[:] for v in b.verts]
        for f in b.faces: fs.append([v.index+o for v in f.verts]); mi.append(f.material_index); sm.append(f.smooth)
        sh+=[float(shard[i]) if shard else 0.]*len(b.verts); o+=len(b.verts)
    me.from_pydata(vs,[],fs); [me.materials.append(m) for m in mats]
    me.polygons.foreach_set('material_index',mi); me.polygons.foreach_set('use_smooth',sm)
    uv=me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n=p.normal; a=max(range(3),key=lambda k:abs(n[k])); 
        for l in p.loop_indices:
            c=me.vertices[me.loops[l].vertex_index].co; uv.data[l].uv=((c.y,c.z) if a==0 else (c.x,c.z) if a==1 else (c.x,c.y))
    if shard: at=me.attributes.new('_SHARD','FLOAT','POINT'); at.data.foreach_set('value',sh)
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); return o
def bvol(b):
    try: return abs(b.calc_volume())
    except: return 0
def fracture(bms,target,rng):
    vol=[bvol(b)**.6+1e-4 for b in bms]; tot=sum(vol); res=[]
    for b,vv in zip(bms,vol):
        k=max(1,round(target*vv/tot)); lo=V([min(v.co[i] for v in b.verts) for i in range(3)]); hi=V([max(v.co[i] for v in b.verts) for i in range(3)])
        pts=[V([rng.uniform(lo[i],hi[i]) for i in range(3)]) for _ in range(k)]
        if k==1: res.append(b.copy()); continue
        for i,p in enumerate(pts):
            c=b.copy(); 
            for j,q in enumerate(pts):
                if i==j or not c.verts: continue
                r=bmesh.ops.bisect_plane(c,geom=list(c.verts)+list(c.edges)+list(c.faces),plane_co=(p+q)/2,plane_no=(q-p).normalized(),clear_outer=True,dist=1e-5)
                e=[g for g in r['geom_cut'] if isinstance(g,bmesh.types.BMEdge)]
                if len(e)>2:
                    f=bmesh.ops.edgenet_fill(c,edges=e)['faces']
                    for g in f: g.smooth=False; g.material_index=c.faces[0].material_index if len(c.faces) and False else b.faces[:][0].material_index
            if len(c.verts)>3: bmesh.ops.recalc_face_normals(c,faces=c.faces); res.append(c)
    return res
def simulate(sh,mode,rng):
    n=len(sh); pts=[np.array([v.co[:] for v in b.verts]) for b in sh]; c=np.array([(p.min(0)+p.max(0))/2 for p in pts]); loc=[p-k for p,k in zip(pts,c)]
    top=c[:,2].max(); R=np.linalg.norm(c[:,:2],axis=1).max()+.1; pos=c.copy(); vel=np.zeros((n,3)); q=[Quaternion() for _ in range(n)]; w=np.zeros((n,3)); delay=np.zeros(n); sz=np.array([np.linalg.norm(np.ptp(p,axis=0)) for p in pts])
    for i in range(n):
        d=c[i]*(1,1,0); d=d/(np.linalg.norm(d)+.05); rn=np.array([rng.gauss(0,1) for _ in range(3)]); hf=c[i,2]/top
        if mode=='burst': vel[i]=d*rng.uniform(1.6,4.2)+rn*.5+(0,0,rng.uniform(1.5,4.5)); w[i]=rn*6
        elif mode=='facade': vel[i]=(rn[0]*.5,-rng.uniform(.3,3.2)*(.35+hf)+(1.1 if c[i,1]>.5 else 0),rng.uniform(-.2,1.4)*(1-hf)); w[i]=rn*1.5; delay[i]=.5*hf+rng.uniform(0,.12)   # falls into the square
        elif mode=='topple': vel[i]=d*rng.uniform(.9,2.8)+rn*.45+(0,0,rng.uniform(.4,2.8)); w[i]=rn*3.5; delay[i]=.12*hf
        else: vel[i]=d*rng.uniform(.5,3.0)*(1.2-hf*.5)+rn*.35+(0,0,rng.uniform(-.2,2.2)*(1-hf)); w[i]=rn*1.8; delay[i]=.42*hf+rng.uniform(0,.1)
    rec=np.zeros((FR,n,7)); sub=6; dt=1/(FPS*sub); rest=np.zeros(n,bool)
    for f in range(FR):
        for i in range(n): rec[f,i]=(*pos[i],q[i].x,q[i].y,q[i].z,q[i].w)
        for s in range(sub):
            t=(f*sub+s)*dt
            for i in range(n):
                if t<delay[i] or rest[i]: continue
                vel[i,2]-=9.81*dt; pos[i]+=vel[i]*dt; a=np.linalg.norm(w[i])
                if a>1e-3: q[i]=(Quaternion(V(w[i]/a),a*dt)@q[i]).normalized()
                M=np.array(q[i].to_matrix()); z=(loc[i]@M.T); k=z[:,2].argmin(); g=pos[i,2]+z[k,2]
                if g<0:
                    pos[i,2]-=g; r=z[k]; vv=vel[i,2]
                    if vv<0: 
                        vel[i,2]=-vv*.24; vel[i,:2]*=.72; tq=np.cross(r,(0,0,1))*(-vv)*2.2/(sz[i]**2+.05); w[i]=w[i]*.62+np.clip(tq,-5,5)
                        if abs(vv)<.35 and np.linalg.norm(vel[i,:2])<.35: w[i]*=.6; rest[i]=np.linalg.norm(w[i])<.5
    return c,rec
man={}; blob=[]; off=0
for name,(fn,tgt,mode) in PROPS.items():
    rng=random.Random(name); bms=fn(); lo=np.min([[min(v.co[i] for v in b.verts) for i in range(3)] for b in bms],0); hi=np.max([[max(v.co[i] for v in b.verts) for i in range(3)] for b in bms],0)
    to_mesh(bms,name); sh=fracture(bms,tgt,rng); to_mesh(sh,name+'_shards',list(range(len(sh)))); c,rec=simulate(sh,mode,rng)
    # Blender Z-up -> three.js Y-up
    cc=np.c_[c[:,0],c[:,2],-c[:,1],np.zeros(len(c))]; tr=np.concatenate([rec[...,0:1],rec[...,2:3],-rec[...,1:2],np.zeros(rec.shape[:2]+(1,)),rec[...,3:4],rec[...,5:6],-rec[...,4:5],rec[...,6:7]],-1)
    # layout: rows = shards, columns = [pivot, (pos,quat)*frames], RGBA32F
    a=np.concatenate([cc[:,None,:],tr.transpose(1,0,2).reshape(len(c),FR*2,4)],1).astype('<f4'); blob.append(a.tobytes())
    man[name]={'shards':len(c),'frames':FR,'fps':FPS,'offset':off,'half':[float(max(-lo[0],hi[0])),float(max(-lo[1],hi[1]))],'height':float(hi[2])}; off+=a.nbytes; print('PROP',name,len(c),mode)
for i,(w,h) in enumerate(HOUSES): man[f'house{i}'].update(w=w,h=h,half=[w/2+.03,1.2])
open(out+'/shatter.bin','wb').write(b''.join(blob)); json.dump(man,open(out+'/shatter.json','w'))
if '--save' in sys.argv: bpy.ops.wm.save_as_mainfile(filepath=out+'/../../source/props.blend')
bpy.ops.export_scene.gltf(filepath=out+'/props.glb',export_format='GLB',export_attributes=True,export_animations=False)
# contact render
sc=bpy.context.scene; col=dict(brick=(.45,.16,.1),wood=(.22,.12,.07),roof=(.4,.2,.13),stone=(.45,.43,.4),gold=(.9,.65,.2),clay=(.6,.3,.18),lamp=(1,.7,.3),cloth=(.6,.05,.05),plaster=(.7,.65,.55),window=(1,.75,.35))
for m in mats: m.diffuse_color=(*col[m.name],1)
x=0
for n in PROPS:
    o=bpy.data.objects[n]; w=o.dimensions.x; o.location.x=x+w/2; x+=w+.8
    if n+'_shards' in bpy.data.objects: bpy.data.objects[n+'_shards'].hide_render=True
sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.show_cavity=True; sc.display.shading.color_type='MATERIAL'; sc.render.resolution_x=2400; sc.render.resolution_y=520
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=x; cam.data.clip_end=500; cam.location=(x/2,-60,20); cam.rotation_euler=(math.radians(76),0,0); sc.render.filepath=sys.argv[-2]; bpy.ops.render.render(write_still=True)
