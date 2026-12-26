"""Blender: the stupa and the landmarks of the Basantapur court, with contact shading baked into the corners.
   blender -b --factory-startup -P tools/build_landmarks.py -- public/models [preview.png]
   Front of every building is -Y here, +Z in the game. One unit is one metre."""
import bpy,bmesh,sys,math,json,random
from mathutils import Vector as V, Matrix
from mathutils.bvhtree import BVHTree
args=sys.argv[sys.argv.index('--')+1:]; out=args[0]; bpy.ops.wm.read_factory_settings(use_empty=True); pi=math.pi
MATS={'brick':(.42,.16,.09),'wood':(.16,.06,.03),'roof':(.3,.1,.06),'stone':(.36,.34,.31),'gold':(.9,.6,.15),'clay':(.4,.14,.06),'lamp':(1,.6,.2),'cloth':(.6,.1,.05),'window':(.05,.03,.02),'lime':(.9,.88,.82),'saffron':(.9,.55,.03),'red':(.62,.03,.02),'black':(.025,.025,.03),'water':(.4,.65,.7),'sky':(.25,.55,.8),'brass':(.5,.38,.17),'leaf':(.16,.36,.07)}
mats=[]; MI={}
for i,(n,c) in enumerate(MATS.items()): m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Metallic'].default_value=1 if n=='gold' else 0; b.inputs['Roughness'].default_value=.35 if n=='gold' else .8; mats.append(m); MI[n]=i
tau_=2*pi
class Kit:
    def __init__(s): s.b=bmesh.new(); s.M=Matrix.Identity(4)
    def at(s,x=0,y=0,z=0,rz=0,k=1): s.M=Matrix.Translation((x,y,z))@Matrix.Rotation(rz,4,'Z')@Matrix.Scale(k,4); return s
    def side(s,a,d): s.M=Matrix.Rotation(a,4,'Z')@Matrix.Translation((0,-d,0)); return s
    def _in(s,b,m,M=None,smooth=False):
        bmesh.ops.recalc_face_normals(b,faces=b.faces); b.normal_update(); b.faces.ensure_lookup_table(); len(b.faces)==1 and b.faces[0].normal.y>0 and b.faces[0].normal_flip(); me=bpy.data.meshes.new('t')
        for f in b.faces: f.material_index=MI[m]; f.smooth=smooth and len(f.verts)<=4
        b.to_mesh(me); b.free(); me.transform(s.M@(M or Matrix.Identity(4))); s.b.from_mesh(me); bpy.data.meshes.remove(me); return s
    def box(s,m,w,d,h,x=0,y=0,z=0,rx=0,ry=0,rz=0,bev=0,top=1):  # z is the foot
        b=bmesh.new(); bmesh.ops.create_cube(b,size=1)
        for v in b.verts:
            if v.co.z>0 and top!=1: v.co.x*=top; v.co.y*=top
            v.co=V((v.co.x*w,v.co.y*d,v.co.z*h))
        if bev: bmesh.ops.bevel(b,geom=list(b.edges),offset=bev,segments=1,affect='EDGES')
        return s._in(b,m,Matrix.Translation((x,y,z+h/2))@Matrix.Rotation(rz,4,'Z')@Matrix.Rotation(ry,4,'Y')@Matrix.Rotation(rx,4,'X'))
    def turn(s,m,prof,seg=16,x=0,y=0,smooth=True,sq=0,z=0):
        b=bmesh.new(); rs=[]
        for r,h in prof: rs.append([b.verts.new((x+max(r,.0005)*math.cos(2*pi*(i+sq)/seg),y+max(r,.0005)*math.sin(2*pi*(i+sq)/seg),z+h)) for i in range(seg)])
        for a,c in zip(rs,rs[1:]):
            for i in range(seg): b.faces.new((a[i],a[(i+1)%seg],c[(i+1)%seg],c[i]))
        if prof[-1][0]>.02: b.faces.new(rs[-1])
        return s._in(b,m,None,smooth)
    def ball(s,m,r,x,y,z,sx=1,sy=1,sz=1,u=8,v=5,rx=0,ry=0): b=bmesh.new(); bmesh.ops.create_uvsphere(b,u_segments=u,v_segments=v,radius=1); return s._in(b,m,Matrix.Translation((x,y,z))@Matrix.Rotation(ry,4,'Y')@Matrix.Rotation(rx,4,'X')@Matrix.Diagonal((r*sx,r*sy,r*sz,1)),True)
    def limb(s,m,a,b_,r0,r1,seg=6,cap=True): # a tapered round bar between two points
        a=V(a); c=V(b_); d=c-a; b=bmesh.new(); bmesh.ops.create_cone(b,cap_ends=cap,segments=seg,radius1=r0,radius2=r1,depth=d.length); return s._in(b,m,Matrix.Translation((a+c)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4(),True)
    def pour(s,m,x,y0,z0,y1,z1,n=16,seg=12): # falling water: one unbroken skin along the curve a stream really takes, thin as it speeds up, spread where it lands
        b=bmesh.new(); rs=[]
        for i in range(n+1):
            t=i/n; y=y0+(y1-y0)*t; z=z0+.035*4*t*(1-t)*(t<.5)-(z0-z1)*t*t; dy=(y1-y0); dz=-(z0-z1)*2*t-.02; l=math.hypot(dy,dz); ny,nz=-dz/l,dy/l; w=.05*(1-.25*t)+.05*max(0,t-.86)/.14*(t>.86)+.0025*math.sin(t*17+x*3); d=w*(.62+.25*max(0,t-.8)/.2)
            rs.append([b.verts.new((x+math.cos(tau_*k/seg)*w,y+math.sin(tau_*k/seg)*d*ny,z+math.sin(tau_*k/seg)*d*nz)) for k in range(seg)])
        for a,c in zip(rs,rs[1:]):
            for k in range(seg): b.faces.new((a[k],a[(k+1)%seg],c[(k+1)%seg],c[k]))
        return s._in(b,m,None,True)
    # clay: rough shapes melted into one smooth body, then thinned to `tris` triangles
    def sculpt(s,m,c,tris,vox=.02,soft=3,M=None):
        me=bpy.data.meshes.new('c'); c.b.to_mesh(me); o=bpy.data.objects.new('c',me); bpy.context.collection.objects.link(o)
        q=o.modifiers.new('r','REMESH'); q.mode='VOXEL'; q.voxel_size=vox; q=o.modifiers.new('s','SMOOTH'); q.iterations=soft; q.factor=.5; q=o.modifiers.new('d','DECIMATE')
        def bake(ratio):
            q.ratio=ratio; e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); b=bmesh.new(); b.from_mesh(e.to_mesh()); e.to_mesh_clear(); bmesh.ops.triangulate(b,faces=b.faces); return b
        b=bake(1); n=len(b.faces); b.free(); b=bake(min(1,tris/n)); bpy.data.objects.remove(o); bpy.data.meshes.remove(me); return s._in(b,m,M,True)
    def ring(s,m,R,r,x,y,z,to=(0,0,1),seg=12,sx=1): # a band around the direction `to`
        b=bmesh.new(); W=[[b.verts.new(((R+r*math.cos(2*pi*j/4))*math.cos(2*pi*i/seg)*sx,(R+r*math.cos(2*pi*j/4))*math.sin(2*pi*i/seg),r*1.3*math.sin(2*pi*j/4))) for j in range(4)] for i in range(seg)]
        for i in range(seg):
            for j in range(4): b.faces.new((W[i][j],W[(i+1)%seg][j],W[(i+1)%seg][(j+1)%4],W[i][(j+1)%4]))
        return s._in(b,m,Matrix.Translation((x,y,z))@V(to).to_track_quat('Z','Y').to_matrix().to_4x4(),True)
    def leaf(s,m,w,h,x,y,z,a=0,t=.05): # a pointed petal standing on (x,y,z), leaning by a in the picture plane
        b=bmesh.new(); P=[(-.32,0),(-.5,.3),(-.36,.62),(0,1),(.36,.62),(.5,.3),(.32,0)]; e=[b.verts.new((u*w,0,v*h)) for u,v in P]; c=b.verts.new((0,-t*1.6,h*.38)); d=[b.verts.new((u*w,t,v*h)) for u,v in P]
        for i in range(7): j=(i+1)%7; b.faces.new((e[i],e[j],c)); b.faces.new((e[i],d[i],d[j],e[j]))
        return s._in(b,m,Matrix.Translation((x,y,z))@Matrix.Rotation(a,4,'Y'))
    def skull(s,x,y,z,k,a=0):
        s.ball('lime',k,x,y,z,1,.8,1,7,5).box('lime',k*1.0,k*.9,k*.7,x,y-k*.25,z-k*1.35)
        for q in(-1,1): s.ball('black',k*.27,x+q*k*.4,y-k*.68,z-k*.05,1,.6,1.1,5,3)
        return s
    def beads(s,pts,r,m=('saffron','red'),u=6,v=4): # a flower garland along points
        for i,q in enumerate(pts): s.ball(m[0] if i%4 else m[1],r,*q,1,1,.8,u,v)
        return s
    # a flared Newar roof over a rectangle: half widths out at the eaves, half widths where it ends
    def roof(s,z,wx,wy,h,tx,ty,lift=.2,m='roof'):
        b=bmesh.new(); rs=[]; e=min(wx,wy)
        for j,(f,zz) in enumerate([(-.03,z-.09),(0,z+.05),(.3,z+h*.25),(.64,z+h*.6),(1,z+h)]):
            X=wx+(tx-wx)*f; Y=wy+(ty-wy)*f; rs.append([b.verts.new((sx*X,sy*Y,zz+(lift if sx and sy and j<2 else 0))) for sx,sy in((-1,-1),(0,-1),(1,-1),(1,0),(1,1),(0,1),(-1,1),(-1,0))])
        for a,d in zip(rs,rs[1:]):
            for i in range(8): b.faces.new((a[i],a[(i+1)%8],d[(i+1)%8],d[i]))
        b.faces.new(rs[0][::-1]); b.faces.new(rs[-1]); s._in(b,m)
        for sx in(-1,1):
            for sy in(-1,1): q=[(sx*(wx+(tx-wx)*f),sy*(wy+(ty-wy)*f),zz) for f,zz in((0,z+.07+lift),(.3,z+h*.25+.02),(.64,z+h*.6+.02),(1,z+h+.02))]; [s.limb('wood',a,b,.075,.075,4,False) for a,b in zip(q,q[1:])] # ridge
        return s
    def struts(s,wx,wy,z,ox,h,gap=1.0): # slanted carved supports under the eaves
        for a,(L,D) in enumerate([(wx,wy),(wy,wx),(wx,wy),(wy,wx)]):
            s.side(a*pi/2,D); n=max(2,round(2*L/gap))
            for i in range(n+1): x=-L+2*L*i/n; s.limb('wood',(x,-.02,z-h),(x,-ox,z),.055,.075,4)
        return s.at()
    # carved window on the wall set by side(): winged lintel, frame, sill, lattice
    def win(s,x,z,w,h,m='wood',bars=2):
        s.box(m,w*1.62,.14,h*.13,x,-.05,z+h*.98).box(m,w*1.3,.18,h*.09,x,-.06,z-h*.08).box(m,w*.17,.16,h,x-w*.52,-.05,z).box(m,w*.17,.16,h,x+w*.52,-.05,z).box('window',w*.92,.05,h,x,-.005,z)
        for i in range(bars): s.box(m,.045,.05,h,x+w*(.5*(i+1)/(bars+1)*2-.5)*.88,-.045,z)
        return s
    def fine(s,x,z,w,h):
        s.win(x,z,w,h,'wood',0); n=4
        for i in range(-n+1,n):
            for q in(-1,1):
                c=i/n*h*.5; X0,X1=-w*.45,w*.45; Z=lambda X:z+h*.5+c+q*X*h/w*.55; s.limb('wood',(x+X0,-.045,min(z+h,max(z,Z(X0)))),(x+X1,-.045,min(z+h,max(z,Z(X1)))),.02,.02,4,False)
        for i in range(7): s.ball('wood',w*.075,x+(i-3)*w*.235,-.13,z+h*1.04,1,.7,.8,6,4)
        for q in(-1,1): s.leaf('wood',w*.3,h*.42,x+q*w*.72,-.1,z+h*.55,q*.25).ball('wood',w*.08,x+q*w*.72,-.1,z+h*.5,u=6,v=4)
        return s
    def pin(s,z,k,x=0,y=0): return s.turn('gold',[(.22*k,0),(.26*k,.1*k),(.12*k,.18*k),(.24*k,.34*k),(.2*k,.5*k),(.07*k,.62*k),(.09*k,.72*k),(.01,1.15*k)],10,x,y,z=z)
    def lion(s,x,y,z,k=1,m='lime'): # a seated temple lion facing -Y, mane in rows of curls
        c=Kit(); B=lambda r,*q:c.ball('lime',r,*q,u=12,v=8); L=lambda a,b,r0,r1:c.limb('lime',a,b,r0,r1,10)
        B(.25,0,.2,.52,1.05,1.2,1); B(.23,0,-.04,.72,1.05,.95,1.3); B(.25,0,-.12,1.0,1.1,.95,1.05); B(.21,0,-.22,1.14,1.1,1,.95)
        B(.12,0,-.42,1.12,1.25,.95,.62); B(.1,0,-.38,1.0,1.15,1,.5); B(.05,0,-.53,1.17,1.3,.7,.8)
        for q in(-1,1):
            L((q*.15,-.2,.82),(q*.17,-.3,.42),.1,.075); B(.095,q*.17,-.36,.36,1,1.35,.65); B(.19,q*.2,.14,.5,.7,1.15,1.05); B(.1,q*.24,-.06,.36,.9,1.7,.65); B(.065,q*.1,-.43,1.24,1.1,.7,.6); B(.06,q*.17,-.08,1.36,.6,.6,1.2); B(.055,q*.08,-.5,1.1,1.2,.8,.8)
            for t in(-.05,0,.05): L((q*.17+t,-.42,.37),(q*.17+t,-.49,.34),.035,.025)
        for j,(rr,zz,n) in enumerate(((.27,1.28,9),(.31,1.1,11),(.3,.9,11),(.25,.73,9))):
            for i in range(n):
                a=pi*(i/(n-1)*1.5-.25); X=math.cos(a)*rr; Y=math.sin(a)*rr*.85-.08
                if j>1 or Y>-.22: B(.062,X,Y,zz)
        for i in range(5): t=i/4; B(.05,.06*math.sin(t*5),.4+.05*math.sin(t*3),.42+t*.5)
        B(.08,.02,.42,.98,1,.8,1.2)
        s.box('stone',.62*k,.95*k,.1*k,x,y,z).box('stone',.52*k,.85*k,.12*k,x,y,z+.1*k).box('stone',.62*k,.95*k,.08*k,x,y,z+.22*k); T=Matrix.Translation((x,y,z))@Matrix.Scale(k,4); s.sculpt(m,c,1900,.021,2,T)
        for q in(-1,1): s.ball('black',.034*k,x+q*.095*k,y-.475*k,z+1.2*k,1.15,.6,1,6,4).ball('saffron',.045*k,x+q*.095*k,y-.462*k,z+1.2*k,1.2,.5,1,6,4)
        s.ball('red',.085*k,x,y-.475*k,z+1.055*k,1.1,.5,.32,8,4)
        for i in range(7): t=i/6*2-1; s.ball('saffron',.03*k,x+t*.16*k,y-(.35-.12*t*t+.02)*k,z+(.86+.09*t*t)*k,u=5,v=3)
        return s
K={}
def done(k,name,hx,hy,shade=1.3): K[name]=(k.b,hx,hy,shade)
def stupa():
    k=Kit(); k.turn('saffron',[(1.0,0),(1.0,.14),(.94,.16)],28)
    for i in range(24): k.at(rz=i/24*2*pi).ball('saffron',.115,0,-.985,.078,.95,.4,.75,5,3)
    k.at().turn('lime',[(.95,.13),(.95,.33),(1.0,.355),(1.0,.42),(.9,.455),(.87,.6),(.81,.63)],28).turn('lime',[(.8,.6),(.8,.74),(.79,.86),(.755,1.03),(.68,1.2),(.55,1.36),(.38,1.46),(.2,1.5)],28)
    k.turn('saffron',[(.8,.63),(.822,.64),(.822,.69),(.8,.7)],28)
    for i in range(32):
        a=i/32*2*pi
        if min((a%(pi/2)),pi/2-(a%(pi/2)))>.2: k.at(rz=a).ball('saffron',.066,0,-.797,.7,1,.3,.7,4,3)
    k.at().box('lime',.44,.44,.06,z=1.47,bev=.01).box('lime',.32,.32,.17,z=1.53,bev=.01).box('lime',.44,.44,.045,z=1.7,bev=.01).box('lime',.35,.35,.045,z=1.745,bev=.01)
    for a in range(4): k.side(a*pi/2,.16).box('saffron',.2,.012,.025,z=1.64)
    r=[]; 
    for i in range(13): q=.19-i*.0088; y=1.79+i*.051; r+=[(q*.8,y),(q,y+.012),(q,y+.036),(q*.8,y+.05)]
    k.at().turn('clay',r,14).turn('gold',[(.07,2.44),(.08,2.55),(.15,2.59),(.165,2.61),(.16,2.7),(.14,2.72),(.15,2.75),(.09,2.82),(.04,2.87),(.055,2.91),(.02,2.97),(.0,3.08)],14)
    for i in range(10): k.at(rz=i/10*2*pi).box('gold',.05,.012,.09,y=-.163,z=2.53) # hanging fringe of the crown
    for a in range(4):
        k.side(a*pi/2,.8); k.box('gold',.38,.26,.05,z=.455).box('gold',.33,.22,.04,z=.5).box('gold',.3,.15,.33,y=.03,z=.54)
        for x in(-.125,.125): k.turn('gold',[(.032,.54),(.022,.57),(.022,.8),(.036,.84)],5,x,-.07)
        k.box('black',.19,.02,.24,y=-.047,z=.55)
        k.box('gold',.4,.27,.035,z=.84,bev=.008).box('gold',.32,.21,.04,z=.875).box('gold',.24,.16,.04,z=.915).box('gold',.15,.11,.035,z=.955).ball('lime',.05,0,0,1.01,u=6,v=4).turn('gold',[(.03,1.05),(.02,1.07),(.0,1.15)],6)
        k.ball('gold',.055,0,-.07,.575,1.2,.7,.5,6,3).ball('gold',.038,0,-.07,.64,.95,.7,1.15,6,4).ball('gold',.025,0,-.072,.705,1,1,1.2,5,4)
    k.at(); done(k,'chaitya',1,1,.35)
def tower():
    k=Kit(); w=3.6; k.box('stone',2*w+.7,2*w+.7,.5,bev=.04).box('brick',2*w,2*w,9.4,z=.5)
    for z in(2.9,5.4,7.7): k.box('stone',2*w+.14,2*w+.14,.12,z=z)
    for a in range(4):
        k.side(a*pi/2,w)
        for z,h in((3.5,1.25),(5.9,1.2)):
            for x in(-2.3,0,2.3): (k.fine if not a and z<4 else k.win)(x,z,.85,h)
        if a: [k.win(x,1.05,.7,1.2) for x in(-2.3,0,2.3)]
    k.side(0,w) # the golden gate
    k.box('gold',2.5,.22,3.0,z=.5).box('wood',1.62,.1,2.3,y=-.12,z=.5)
    for q in(-1,1):
        X=q*.38; k.box('red',.7,.06,2.15,x=X,y=-.17,z=.52).ring('gold',.085,.018,X-q*.2,-.225,1.42,(0,1,0),10).ball('gold',.05,X-q*.2,-.21,1.5,1,.6,1,6,4) # doors with rings and watching eyes
        for z in(.6,1.12,1.95,2.5): k.box('gold',.7,.03,.07,x=X,y=-.205,z=z); [k.ball('gold',.026,X-.27+i*.135,-.225,z+.035,1,.7,1,5,3) for i in range(5)]
        k.ball('lime',.15,X,-.2,1.76,1.25,.14,.55,12,6).ball('black',.062,X,-.215,1.76,1,.2,1.1,8,5).ball('saffron',.022,X,-.23,1.77,1,.3,1,5,3); k.limb('black',(X-.18,-.205,1.87),(X+.18,-.205,1.87),.018,.018,4)
        for i in range(12): z=.72+i*.215; k.ball('gold',.075,q*1.03,-.12,z,1,.6,1,7,4).box('gold',.3,.06,.03,x=q*1.03,y=-.12,z=z+.092)
        k.box('gold',.36,.34,.2,x=q*1.03,y=-.06,z=.5).box('gold',.34,.32,.12,x=q*1.03,y=-.06,z=3.2)
    k.box('gold',3.3,.3,.16,y=-.08,z=3.3) # the torana: half a wheel of petals over the door
    for i in range(13): a=pi*i/12; k.leaf('gold',.34,.46,math.cos(a)*.88,-.2,3.42+math.sin(a)*.72,pi/2-a,.05)
    for i in range(17): a=pi*i/16; k.ball('gold',.055,math.cos(a)*.86,-.25,3.45+math.sin(a)*.7,u=6,v=4)
    b=bmesh.new(); f=[b.verts.new((math.cos(pi*i/16)*.88,-.16,3.44+math.sin(pi*i/16)*.72)) for i in range(17)]; b.faces.new(f[::-1]); k._in(b,'red')
    c=Kit(); c.ball('gold',.2,0,-.2,3.6,1.3,.7,.5,10,6).ball('gold',.13,0,-.22,3.76,1,.7,1.2,10,6).ball('gold',.095,0,-.24,3.95,u=10,v=7)
    for q in(-1,1): c.limb('gold',(q*.12,-.2,3.83),(q*.24,-.26,3.7),.045,.035,8).limb('gold',(q*.24,-.26,3.7),(q*.05,-.34,3.72),.035,.03,8).limb('gold',(q*.12,-.2,3.84),(q*.3,-.22,3.95),.04,.03,8)
    k.sculpt('gold',c,700,.018,2).turn('gold',[(.1,4.0),(.11,4.05),(.05,4.12),(0,4.2)],8,0,-.23)
    k.at().lion(-1.9,-w-.75,0,1.05,'stone').lion(1.9,-w-.75,0,1.05,'stone')
    z=8.3; k.box('wood',2*w+1.0,2*w+1.0,.16,z=z).box('wood',2*w+.7,2*w+.7,1.6,z=z+.16)
    for a in range(4):
        k.side(a*pi/2,w+.35)
        for i in range(6): k.win(-3.1+i*1.24,z+.5,.62,.95,'wood',2)
    k.at().struts(w+.3,w+.3,z+2.0,1.0,.95,1.3).roof(z+1.95,w+1.75,w+1.75,1.5,2.55,2.55,.28); z=11.6
    k.box('brick',4.9,4.9,1.9,z=z)
    for a in range(4):
        k.side(a*pi/2,2.45); [k.win(x,z+.55,.62,.95) for x in(-1.35,0,1.35)]
    k.at().struts(2.45,2.45,z+1.95,.95,.9,1.25).roof(z+1.9,3.75,3.75,1.25,1.65,1.65,.24); z=14.6
    k.box('brick',3.1,3.1,1.5,z=z)
    for a in range(4): k.side(a*pi/2,1.55); [k.win(x,z+.4,.5,.75) for x in(-.7,.7)]
    k.at().struts(1.55,1.55,z+1.5,.75,.7,1.05).roof(z+1.45,2.6,2.6,1.7,.12,.12,.2).pin(z+3.1,1.25); done(k,'basantapur',w,w)
def kumari():
    k=Kit(); X,Y=5,3; k.box('stone',2*X+.8,2*Y+.8,.35,bev=.04).box('brick',2*X,2*Y,6.6,z=.35)
    for z in(2.6,4.75): k.box('wood',2*X+.12,2*Y+.12,.16,z=z)
    k.side(0,Y).box('wood',1.9,.2,2.2,z=.35).box('window',1.05,.08,1.75,y=-.1,z=.35).box('gold',2.7,.24,.2,y=-.06,z=2.5)
    for x in(-3.6,-2.1,2.1,3.6): k.fine(x,1.0,.75,1.0)
    for x in(-3.7,-2.3,2.3,3.7): k.fine(x,3.05,.8,1.2)
    for i in range(9): a=pi*i/8; k.leaf('wood',.3,.4,math.cos(a)*.72,-.2,2.74+math.sin(a)*.5,pi/2-a)
    k.ball('gold',.2,0,-.2,2.95,1.2,.5,1,10,6)
    k.box('gold',1.7,.34,1.5,y=-.1,z=2.95).box('window',1.15,.1,1.1,y=-.26,z=3.12)
    for x in(-.4,-.13,.13,.4): k.box('gold',.06,.06,1.1,x=x,y=-.31,z=3.12)
    k.box('wood',2*X-.3,.5,1.1,y=-.25,z=5.0) # the long bay under the roof
    for i in range(7): k.box('window',.9,.06,.7,x=-3.9+i*1.3,y=-.5,z=5.2).box('wood',.05,.07,.7,x=-3.9+i*1.3,y=-.52,z=5.2)
    for a,D,xs in((pi/2,X,(-1.4,1.4)),(pi,Y,(-3.4,-1.1,1.1,3.4)),(-pi/2,X,(-1.4,1.4))):
        k.side(a,D); [k.win(x,z,.75,1.1) for x in xs for z in(1,3.1,5.2)]
    k.at().struts(X,Y,6.95,1.0,.95,1.25).roof(6.9,X+1.2,Y+1.2,1.9,X-1.7,.12,.25)
    for x in(-2,0,2): k.pin(8.7,.8,x)
    k.lion(-1.55,-Y-.75,0,1.0).lion(1.55,-Y-.75,0,1.0); done(k,'kumari',X,Y)
def gaddi():
    k=Kit(); X,Y=7,2.4; k.box('lime',2*X+.9,2*Y+1.6,.6,y=-.3,bev=.04).box('lime',2*X,2*Y,7.1,z=.6)
    for i in range(8):
        x=-6.3+i*1.8; k.at(x,-Y-.55).box('lime',.62,.62,.35,z=.6).turn('lime',[(.27,.95),(.24,1.1),(.21,5.6),(.27,5.75),(.3,5.95)],10).box('lime',.66,.66,.14,z=5.95)
    k.at().box('lime',2*X+.3,1.35,.55,y=-Y-.4,z=6.09).box('lime',2*X+.75,1.65,.16,y=-Y-.4,z=6.64).box('lime',2*X+.5,2*Y+.4,.2,z=7.6)
    k.side(0,Y)
    for i in range(7):
        x=-5.4+i*1.8
        for z,h in((.95,1.9),(3.6,1.75)): k.box('wood',.78,.07,h,x=x,y=-.02,z=z).box('window',.6,.05,h-.2,x=x,y=-.06,z=z+.1).box('lime',1.05,.2,.13,x=x,y=-.06,z=z+h+.04).box('lime',.05,.04,h-.2,x=x,y=-.09,z=z+.1)
    k.at()
    for i in range(24): k.turn('lime',[(.07,0),(.1,.14),(.05,.34),(.08,.42)],6,-6.9+i*.6,-Y-.95,z=6.8)
    k.box('lime',2*X+.5,.24,.1,y=-Y-.95,z=7.22)
    for a in(pi/2,-pi/2):
        k.side(a,X)
        for x in(-1.2,1.2): [k.box('wood',.78,.06,h,x=x,y=-.02,z=z).box('window',.6,.05,h-.2,x=x,y=-.05,z=z+.1).box('lime',1.05,.18,.13,x=x,y=-.05,z=z+h+.04) for z,h in((.95,1.9),(3.6,1.75))]
    k.at().box('lime',4.2,.5,.7,y=-Y-.75,z=7.3).box('lime',2.8,.5,.45,y=-Y-.75,z=8.0).pin(8.4,.55,0,-Y-.75); done(k,'gaddi',X,Y+1.0)
def kastha():
    k=Kit(); k.box('brick',9.2,9.2,.32,bev=.03).box('stone',8.9,8.9,.1,z=.32).box('brick',1.7,1.7,3.4,z=.42).box('wood',1.9,1.9,.2,z=3.3)
    for i in range(4):
        for j in range(4):
            if i in(0,3) or j in(0,3): x=-3.6+i*2.4; y=-3.6+j*2.4; k.box('stone',.44,.44,.16,x,y,.42).box('wood',.27,.27,2.8,x,y,.58).box('wood',1.15,.24,.2,x,y,3.2)
    for a in range(4):
        k.side(a*pi/2,3.6).box('wood',7.8,.26,.26,z=3.4)
        k.side(a*pi/2,.85).win(0,1.1,.6,1.1)
    k.at().struts(3.6,3.6,4.0,1.35,.95,1.2).roof(3.95,5.5,5.5,1.65,2.95,2.95,.3).box('wood',5.7,5.7,1.45,z=5.4)
    for a in range(4): k.side(a*pi/2,2.85); [k.win(-2.1+i*1.05,5.9,.52,.7) for i in range(5)]
    k.at().struts(2.85,2.85,6.95,1.05,.8,1.15).roof(6.9,4.2,4.2,1.35,1.75,1.75,.25).box('wood',3.3,3.3,1.1,z=8.1)
    for a in range(4): k.side(a*pi/2,1.65); [k.win(x,8.4,.42,.55) for x in(-.9,0,.9)]
    k.at().struts(1.65,1.65,9.25,.8,.65,1.1).roof(9.2,2.75,2.75,1.7,.14,.14,.2).pin(10.8,1.1); done(k,'kastha',4.6,4.6)
def shivaparvati():
    k=Kit(); 
    for i,(x,y) in enumerate(((4.4,3.4),(3.9,2.9),(3.4,2.4))): k.box('brick',2*x,2*y,.42,z=i*.48).box('stone',2*x+.1,2*y+.1,.07,z=i*.48+.41)
    for i in range(5): k.box('stone',1.7,.32,.29,y=-3.4-.12+i*.32-.3,z=i*.285)
    z=1.44; X,Y=2.9,1.9; k.box('brick',2*X,2*Y,4.1,z=z).box('wood',2*X+.14,2*Y+.14,.16,z=z+2.15)
    k.side(0,Y)
    for x in(-2,-1,0,1,2): k.box('wood',.86,.14,1.75,x=x,y=-.03,z=z).box('window',.6,.06,1.45,x=x,y=-.09,z=z+.05).box('wood',.05,.05,1.45,x=x,y=-.12,z=z+.05)
    k.win(-2,z+2.55,.62,.95).win(2,z+2.55,.62,.95).box('wood',1.9,.2,1.25,y=-.06,z=z+2.45).box('black',1.5,.06,.95,y=-.15,z=z+2.6).box('gold',2.2,.26,.12,y=-.08,z=z+3.7)
    for x,m,h in((-.36,'lime',.05),(.36,'saffron',0)):
        z0=z+2.78+h; c=Kit(); B=lambda r,*q:c.ball(m,r,*q,u=12,v=9); L=lambda a,b,p,q:c.limb(m,a,b,p,q,10); g=x/abs(x)
        B(.19,0,0,.02,1.15,.75,1.1); B(.17,0,-.02,.2,1.35,.75,.8); L((0,-.02,.3),(0,-.05,.42),.06,.055); B(.125,0,-.07,.5,.95,1,1.15); B(.028,0,-.19,.49,.9,1,1.3); B(.05,0,-.16,.41,1.1,.8,.6)
        for q in(-1,1): B(.04,q*.06,-.15,.47,1.1,.6,.8); B(.035,q*.12,-.06,.49,.4,.8,1.7)
        L((-g*.2,-.02,.24),(-g*.27,-.12,.0),.055,.045); L((-g*.27,-.12,.0),(-g*.1,-.3,-.02),.045,.035); B(.045,-g*.08,-.32,-.01,1.3,1,.6); L((g*.2,-.02,.24),(g*.26,-.2,.02),.055,.045); L((g*.26,-.2,.02),(g*.22,-.34,-.06),.045,.035); B(.045,g*.21,-.36,-.07,1,1.3,.6)
        T=Matrix.Translation((x,-.2,z0))@Matrix.Rotation(-g*.12,4,'Y')@Matrix.Rotation(.16,4,'X'); k.sculpt(m,c,1300,.014,2,T); O=k.M; k.M=O@T
        k.ball('red',.2,0,-.005,-.02,1.2,.82,.75,12,6).ring('gold',.1,.018,0,-.06,.33,(0,-.3,1),12,1.2).limb('red',(-.004,-.19,.418),(.04,-.176,.434),.01,.004,5).limb('red',(.004,-.19,.418),(-.04,-.176,.434),.01,.004,5).ball('red',.014,0,-.2,.56,1,.5,1.6,5,3).turn('gold',[(.128,.55),(.14,.6),(.1,.66),(.11,.7),(.05,.8),(.0,.9)],10,0,-.05)
        for q in(-1,1): k.ball('lime' if m!='lime' else 'saffron',.03,q*.05,-.178,.51,1.3,.4,.55,8,4).ball('black',.016,q*.05,-.188,.51,1,.45,1,6,3).limb('black',(q*.022,-.187,.553),(q*.055,-.182,.566),.006,.006,4).limb('black',(q*.055,-.182,.566),(q*.09,-.163,.551),.006,.004,4).ball('gold',.026,q*.125,-.06,.41,u=5,v=4)
        k.beads([(math.sin(t)*.15,-.15-.05*math.cos(t),.24-.17*math.cos(t)) for t in[(i/10-.5)*3.6 for i in range(11)]],.027,u=5,v=3); k.M=O
    for a,D,xs in((pi/2,X,(-.85,.85)),(pi,Y,(-1.9,0,1.9)),(-pi/2,X,(-.85,.85))): k.side(a,D); [k.win(x,z+q,.62,.95) for x in xs for q in(.5,2.55)]
    k.at().struts(X,Y,z+4.25,.95,.85,1.15).roof(z+4.2,X+1.15,Y+1.15,1.75,X-1.2,.12,.24)
    for x in(-1,0,1): k.pin(z+5.85,.62,x)
    k.lion(-1.35,-3.9,0,1.0,'saffron').lion(1.35,-3.9,0,1.0,'saffron'); done(k,'shivaparvati',4.4,3.4)
def bhairav(): # after photographs of the shrine: a squat black figure with a plain round face, on a sky blue wall inside a carved arch
    k=Kit(); y=-.3; k.box('stone',4.9,2.5,.35,y=-.35,bev=.04).box('stone',4.7,.7,.3,z=.35,y=0).box('stone',4.5,.55,4.3,y=.28,z=.35).box('stone',4.75,.75,.16,y=.2,z=4.65,bev=.02).roof(4.82,2.75,1.0,.6,2.0,.12,.1)
    P=lambda q,g=0:((1.5+g)*math.cos(q),2.55+(1.72+g)*math.sin(q)**.92) if 0<q<pi else ((1.5+g)*(1 if q<=0 else -1),2.55) # the arch: straight sides, round head
    b=bmesh.new(); f=[b.verts.new((x,-.015,z)) for x,z in [(1.5,.65)]+[P(pi*i/20) for i in range(21)]+[(-1.5,.65)]]; b.faces.new(f[::-1]); k._in(b,'sky')
    for g,w,m,d in((.27,.21,'stone',.2),(.06,.055,'red',.15),(-.045,.024,'lime',.1)): # carved stone, the painted rim, a white line
        pts=[(1.5+g,.65),(1.5+g,1.6)]+[P(pi*i/20,g) for i in range(21)]+[(-1.5-g,1.6),(-1.5-g,.65)]; [k.limb(m,(p0[0],-d*.45,p0[1]),(p1[0],-d*.45,p1[1]),w,w,6,False) for p0,p1 in zip(pts,pts[1:])]
    for i in range(35): q=pi*i/34; x,z=P(q,.075); k.ball('saffron',.05,x,-.13,z,1,.6,1,5,3)
    for i in range(6):
        for x in(-1.58,1.58): k.ball('saffron',.05,x,-.13,.9+i*.3,1,.6,1,5,3)
    for i in range(15): x,z=P(pi*(i+.5)/15,.29); k.ball('stone',.12,x,-.22,z,1,.55,1,7,4)
    for i in range(24): x=-2.2+i*4.4/23; k.limb('red',(x,-.42,4.68),(x,-.46,4.36-.03*(i%2)),.09,.105,5,False) # red cloth along the eaves
    for x in(-1.98,1.98): # sun and moon faces
        k.ball('gold',.25,x,-.02,3.95,1,.25,1,14,8).ball('gold',.05,x,-.09,3.93,.8,.5,1.2,6,4)
        for q in(-1,1): k.ball('lime',.042,x+q*.085,-.075,3.99,1.3,.3,.6,6,4).ball('black',.02,x+q*.085,-.09,3.99,1,.3,1,5,3)
        k.ball('red',.05,x,-.08,3.83,1.1,.3,.4,6,4)
    # the red mane, a tall rounded shape behind the head
    c=Kit()
    for i in range(13): t=i/12; q=pi*t; c.ball('red',.2,.43*math.cos(q),y+.06,2.95+.5*math.sin(q),1,.7,1,10,6)
    for i in range(7): [c.ball('red',.19,x,y+.06,1.75+i*.2,1,.7,1,10,6) for x in(-.44,.44)]
    c.ball('red',.42,0,y+.1,2.9,1,.4,1.1,12,8); k.sculpt('red',c,1100,.03,2)
    for i in range(12):
        for g in(.44,.56): q=pi*(i+.5*(g>.5))/11.5; k.ball('saffron',.03,g*math.cos(q),y-.09+(.06 if g>.5 else 0),2.95+(g+.08)*math.sin(q),1,.6,1,5,3)
    # the body: wide shoulders, round belly, short bent legs, six smooth arms
    c=Kit(); B=lambda r,*q:c.ball('black',r,*q,u=16,v=10); L=lambda a,b,p,q:c.limb('black',a,b,p,q,12)
    B(.47,0,y-.05,1.55,1.08,.85,.95); B(.46,0,y,2.02,1.2,.75,.8); B(.3,0,y,1.15,1.7,.85,.8); L((0,y,2.2),(0,y-.05,2.5),.2,.17)
    B(.36,0,y-.12,2.74,1.13,.95,.95); B(.075,0,y-.47,2.7,1.35,.8,.8)
    for q in(-1,1):
        B(.2,q*.56,y,2.22); L((q*.3,y,1.15),(q*.78,y-.12,1.12),.24,.18); B(.18,q*.78,y-.12,1.1); L((q*.78,y-.12,1.1),(q*.62,y-.05,.75),.16,.12); B(.12,q*.66,y-.18,.72,1.2,1.7,.55)
        up=((q*.6,y,2.22),(q*1.0,y-.05,2.2),(q*1.12,y-.16,2.78)) # raised, sword and disc
        lo=((q*.58,y,2.02),(q*1.0,y-.08,1.72),(q*1.2,y-.2,1.42)) # lowered at the sides
        mi=((q*.5,y-.08,2.1),(q*.62,y-.32,1.72),(q*.2,y-.56,1.86)) # holding the bowl before his chest
        for S,E,H in(up,lo,mi):
            L(S,E,.16,.125); B(.125,*E); L(E,H,.125,.085); B(.105,*H,1,.8,1); d=(V(H)-V(E)).normalized(); w=d.cross(V((0,-1,0))).normalized()
            for i in range(4): t=(i-1.5)*.05; o=V(H)+w*t+d*.07; L(o,o+d*.05+V((0,-.06,0)),.032,.026)
    k.sculpt('black',c,4200,.021,4)
    for q in(-1,1):
        for (x,Y,z,to,R) in((q*1.09,y-.13,2.6,(q*.2,-.18,1),.105),(q*1.14,y-.16,1.55,(q*.55,-.35,-.8),.105),(q*.38,y-.45,1.8,(q*-.85,-.5,.3),.105)): k.ring('gold',R,.03,x,Y,z,to,12)
        for i in range(8): t=i/7; k.ball('red' if i%2 else 'saffron',.055,q*(.52-.1*t),y-.12-.16*math.sin(pi*t)*.8,2.38-.75*t,1,.7,1,6,4) # his long garlands
        k.ring('gold',.105,.024,q*.42,y-.16,2.55,(q*.35,-1,0),12) # hoops
        k.ball('sky',.1,q*.47,y-.14,2.98,1,.45,1,10,6).ball('saffron',.065,q*.47,y-.18,2.98,1,.45,1,8,5).ball('red',.03,q*.47,y-.215,2.98,1,.45,1,6,4) # flowers over the ears
        # the face is painted, not carved deep: red round the eyes, white, a dark pupil, a gold brow
        k.ball('red',.115,q*.155,y-.405,2.8,1.25,.32,.78,12,6).ball('lime',.082,q*.155,y-.43,2.8,1.25,.32,.72,12,6).ball('black',.04,q*.15,y-.452,2.8,1,.3,1.15,8,5)
        k.limb('saffron',(q*.03,y-.475,2.875),(q*.17,y-.455,2.93),.02,.022,6).limb('saffron',(q*.17,y-.455,2.93),(q*.32,y-.35,2.9),.022,.01,6)
    k.ball('lime',.03,0,y-.462,2.97,.8,.4,1.4,7,5).ball('black',.014,0,y-.476,2.97,1,.4,1.2,5,3)
    k.ball('red',.17,0,y-.4,2.565,1.3,.34,.42,14,6).ball('lime',.115,0,y-.435,2.572,1.3,.26,.24,12,5) # a wide mouth with a plain row of teeth
    for i in range(7): k.box('black',.006,.02,.05,x=(i-3)*.04,y=y-.462,z=2.547)
    k.turn('gold',[(.36,0),(.385,.03),(.385,.1),(.355,.13)],20,0,y-.1,z=2.99) # crown: five plain leaves over a band, small skulls between
    for i in range(5): a=(i-2)*.5; X,Z=math.sin(a)*.34,y-.1-math.cos(a)*.3; k.leaf('gold',.25,.4-abs(i-2)*.05,X,Z+.02,3.09,a*.3,.06).ball('red',.032,X,Z-.06,3.24,1,.5,1.2,6,4)
    for i in range(4): a=(i-1.5)*.5; k.ball('lime',.05,math.sin(a)*.375,y-.1-math.cos(a)*.375,3.06,1,.7,1.1,7,5); [k.ball('black',.013,math.sin(a)*.375+g*.02,y-.1-math.cos(a)*.375-.035,3.065,u=5,v=3) for g in(-1,1)]
    k.ring('gold',.27,.04,0,y-.04,2.33,(0,-.4,1),18,1.2).beads([(math.sin(t)*.26,y-.32-.2*math.cos(t*.7),2.02-.26*math.cos(t)) for t in[(i/18-.5)*3.6 for i in range(19)]],.05,('saffron','saffron'),6,4) # necklace, marigolds
    k.turn('gold',[(.0,1.86),(.12,1.88),(.17,1.96),(.18,2.0)],14,0,y-.6) # the bowl
    k.beads([(math.sin(t)*.72,y-.2-.3*math.cos(t*.8),1.12-.12*math.cos(t)) for t in[(i/22-.5)*3.0 for i in range(23)]],.055,('saffron','red'),6,4) # belt of flowers
    pr=[(0,0),(.05,.22),(.12,.55),(.24,.88),(.42,1.16),(.56,1.24),(.55,1.02),(.44,.72),(.31,.4),(.2,.1),(.13,-.03)] # the broad sword, white along its edge
    def blade(m,g,t,y0):
        b=bmesh.new(); cx=sum(p[0] for p in pr)/11; cz=sum(p[1] for p in pr)/11; F=[b.verts.new((cx+(p[0]-cx)*g,-t,cz+(p[1]-cz)*g)) for p in pr]; G=[b.verts.new((cx+(p[0]-cx)*g,t,cz+(p[1]-cz)*g)) for p in pr]; b.faces.new(F); b.faces.new(G[::-1]); [b.faces.new((F[i],G[i],G[(i+1)%11],F[(i+1)%11])) for i in range(11)]; k._in(b,m,Matrix.Translation((-1.17,y0,2.95)))
    blade('lime',1.0,.015,y+.0); blade('black',.86,.03,y+.0); k.limb('red',(-1.12,y-.18,2.68),(-1.1,y-.02,3.0),.035,.035,7)
    k.ball('lime',.31,1.06,y+.14,3.08,1,.12,1,18,8).ball('black',.28,1.06,y+.12,3.08,1,.16,1,18,8) # the dark disc behind his other raised hand
    for x in(-1.72,1.72): k.lion(x,-1.12,.35,.92)
    k.at(); done(k,'bhairav',2.45,1.6)
def hanuman():
    k=Kit(); k.box('stone',1.7,1.7,.3,bev=.04).box('stone',1.25,1.25,.85,z=.3,bev=.03).box('stone',1.4,1.4,.12,z=1.15,bev=.02)
    c=Kit(); B=lambda r,*q:c.ball('red',r,*q,u=14,v=9); L=lambda a,b,p,q:c.limb('red',a,b,p,q,9)
    B(.4,0,.02,1.5,1.15,1,.75); B(.33,0,.02,1.82,1.1,.9,1); B(.23,0,-.03,2.36,1.05,1,1.12); B(.13,0,-.2,2.28,1.15,.85,.8); L((0,0,2.0),(0,0,2.25),.24,.17)
    for q in(-1,1):
        B(.2,q*.3,-.02,2.0,1,.85,.8); L((q*.36,-.04,1.95),(q*.4,-.24,1.62),.11,.09); B(.19,q*.34,-.26,1.45,1.05,1.25,.85); B(.1,q*.24,-.46,1.35,1.2,1.3,.7); B(.05,q*.09,-.235,2.42,1.2,.6,.7); B(.06,q*.235,-.02,2.4,.5,.8,1.2)
    for i in range(11): a=pi*(1+i/10); L((math.cos(a)*.26,math.sin(a)*.2,2.1),(math.cos(a)*(.52+.02*(i%2)),math.sin(a)*.42,1.3),.035,.05+.02*(i%2))
    k.sculpt('red',c,2600,.021,3).ring('gold',.5,.028,0,-.02,1.31,(0,0,1),20,1.05).turn('gold',[(.2,2.52),(.23,2.56),(.21,2.62),(.12,2.7),(.13,2.74),(0,2.86)],14,0,-.01)
    for q in(-1,1): k.ball('gold',.036,q*.085,-.265,2.395,1.35,.4,.6,8,4).ball('black',.016,q*.085,-.28,2.395,1,.4,1,5,3).ball('gold',.04,q*.245,-.03,2.27,u=6,v=4)
    k.beads([(math.sin(t)*.3,-.12-.3*math.cos(t*.75),1.98-.3*math.cos(t)) for t in[(i/20-.5)*3.5 for i in range(21)]],.043).beads([(math.sin(t)*.24,-.12-.22*math.cos(t*.75),2.08-.16*math.cos(t)) for t in[(i/14-.5)*3.4 for i in range(15)]],.034,('red','saffron'))
    k.limb('gold',(0,.45,1.2),(0,.45,3.35),.035,.035,6).turn('red',[(.85,3.05),(.8,3.2),(.45,3.38),(0,3.46)],14,0,.12).turn('gold',[(.86,2.95),(.86,3.06)],14,0,.12).pin(3.42,.28,0,.12)
    for x in(-.75,.75): k.limb('gold',(x,-.75,.3),(x,-.75,1.0),.03,.03,5).ball('lamp',.055,x,-.75,1.05,1,1,1.4,5,4)
    done(k,'hanuman',.85,.85)
def column():
    k=Kit(); k.box('stone',1.9,1.9,.3,bev=.04).box('stone',1.4,1.4,.3,z=.3,bev=.03).box('stone',.95,.95,.8,z=.6,bev=.02).turn('stone',[(.42,1.4),(.36,1.5),(.31,1.7),(.27,5.4),(.36,5.5)],8,smooth=False,sq=.5)
    k.turn('stone',[(.34,5.5),(.62,5.75),(.66,5.85),(.6,5.92)],14).box('gold',1.0,1.0,.14,z=5.92,bev=.02)
    c=Kit(); B=lambda r,*q:c.ball('gold',r,*q,u=12,v=8); L=lambda a,b,p,q:c.limb('gold',a,b,p,q,9)
    B(.2,0,.03,6.22,1.2,1,.7); B(.17,0,.02,6.42,1.05,.8,1.1); B(.17,0,0,6.55,1.3,.8,.7); L((0,0,6.62),(0,-.01,6.76),.06,.055); B(.115,0,-.02,6.86,.95,1,1.15); B(.025,0,-.135,6.85,.9,1,1.3); B(.045,0,-.1,6.78,1.1,.8,.6)
    for q in(-1,1): L((q*.12,-.02,6.2),(q*.3,-.18,6.14),.1,.08); L((q*.3,-.18,6.14),(q*.06,-.27,6.11),.075,.055); L((q*.2,0,6.58),(q*.24,-.13,6.4),.055,.045); L((q*.24,-.13,6.4),(q*.03,-.24,6.52),.042,.034); L((q*.02,-.24,6.5),(q*.012,-.25,6.64),.028,.016); B(.03,q*.11,-.01,6.84,.4,.8,1.6)
    k.sculpt('gold',c,1500,.0145,2).turn('gold',[(.12,6.92),(.135,6.95),(.12,7.0),(.08,7.02),(.09,7.06),(0,7.16)],12,0,-.01).ring('red',.1,.016,0,-.03,6.66,(0,-.3,1),12,1.2)
    for i in range(5): a=(i-2)*.36; k.leaf('gold',.15,.5-abs(i-2)*.05,math.sin(a)*.1,.13,6.62,a,.03)
    for i in range(16): a=2*pi*i/16; k.ball('gold',.075,math.cos(a)*.38,math.sin(a)*.38,6.09,1,1,.8,6,4)
    for x in(-.42,.42):
        for y in(-.42,.42): k.limb('gold',(x,y,6.05),(x,y,7.2),.022,.022,5)
    k.roof(7.25,.62,.62,.4,.05,.05,.06).pin(7.62,.25); done(k,'column',.95,.95)
def bigbell():
    k=Kit(); k.box('brick',4.4,4.4,.5,bev=.03).box('stone',4.5,4.5,.1,z=.5).box('brick',3.8,3.8,.5,z=.6).box('stone',3.9,3.9,.1,z=1.1)
    for x in(-1.45,1.45):
        for y in(-1.45,1.45): k.box('lime',.55,.55,2.6,x,y,1.2,bev=.03).box('lime',.72,.72,.14,x,y,3.75)
    k.box('wood',3.7,.3,.3,z=3.85).box('wood',.3,3.7,.3,z=3.85).turn('gold',[(.95,1.65),(.98,1.72),(.86,1.85),(.78,2.3),(.72,2.8),(.55,3.15),(.2,3.32),(.12,3.5),(.12,3.85)],20).turn('gold',[(.8,2.25),(.83,2.29),(.8,2.33)],20).turn('gold',[(.12,1.5),(.13,1.62),(.04,1.75),(.03,2.4)],8)
    k.struts(1.7,1.7,4.25,.7,.5,1.7).roof(4.2,2.75,2.75,1.35,.14,.14,.2).pin(5.45,.8); done(k,'bigbell',2.2,2.2)
def hiti():
    k=Kit(); k.box('stone',5.6,.55,2.0,y=1.1,bev=.03).box('stone',5.9,.7,.14,y=1.1,z=2.0,bev=.02).box('stone',5.6,.3,.42,y=-1.25).box('stone',.3,2.4,.42,x=-2.65).box('stone',.3,2.4,.42,x=2.65).box('water',5.0,2.1,.03,y=-.1,z=.24)
    for x in(-1.65,0,1.65): # makara spouts: raised trunk, open jaw
        k.box('stone',.72,.12,1.05,x=x,y=.8,z=.7,bev=.02); c=Kit(); B=lambda r,*q:c.ball('gold',r,*q,u=12,v=8); L=lambda a,b,p,q:c.limb('gold',a,b,p,q,9)
        L((0,.85,1.2),(0,.48,1.24),.17,.17); B(.18,0,.45,1.28,1,1.2,.95); L((0,.38,1.27),(0,.14,1.31),.13,.085); L((0,.14,1.31),(0,.0,1.42),.08,.055); L((0,.0,1.42),(0,.03,1.55),.055,.04); L((0,.03,1.55),(0,.12,1.57),.04,.025); L((0,.4,1.15),(0,.12,1.12),.1,.06)
        for q in(-1,1): B(.055,q*.115,.37,1.4,1,1.3,.7); L((q*.13,.5,1.38),(q*.23,.62,1.5),.06,.02); B(.07,q*.15,.55,1.22,.6,1.3,1); L((q*.1,.62,1.05),(q*.2,.42,.92),.06,.045); B(.055,q*.2,.37,.9,1,1.4,.6)
        for i in range(4): B(.05-.006*i,0,.36+i*.13,1.47+.02*i,.6,1,1.2)
        k.sculpt('gold',c,1300,.0165,2,Matrix.Translation((x,0,0)))
        for q in(-1,1): k.ball('lime',.034,x+q*.12,.325,1.385,.8,1,1,6,4).ball('black',.018,x+q*.13,.298,1.385,u=5,v=3); [k.limb('lime',(x+q*.075,.17+i*.06,1.235),(x+q*.075,.165+i*.06,1.185),.012,.003,4) for i in range(3)]
        k.pour('water',x,.2,1.16,-.1,.255)
        for i in range(7): a=pi*i/6; k.leaf('gold',.16,.22,x+math.cos(a)*.24,.72,1.5+math.sin(a)*.22,pi/2-a,.03)
        k.ball('gold',.12,x,.74,1.62,1,.4,1.1,8,5)
    for x in(-2.2,2.2): k.box('stone',.5,.4,.75,x=x,y=1.1,z=2.14).ball('lime',.17,x,1.1,3.02).box('window',.3,.06,.4,x=x,y=.9,z=2.3)
    done(k,'hiti',2.95,1.45)
def dabali():
    k=Kit(); k.box('brick',6.4,6.4,.5,bev=.03).box('stone',6.6,6.6,.12,z=.5,bev=.03)
    for a in range(4):
        k.side(a*pi/2,3.2).box('stone',1.6,.4,.32,y=-.2)
        for i in range(7): k.box('stone',.5,.06,.26,x=-2.7+i*.9,y=-.02,z=.13)
    k.at()
    for x in(-2.95,2.95):
        for y in(-2.95,2.95): k.box('stone',.36,.36,.5,x,y,.62,bev=.03).turn('gold',[(.12,1.12),(.17,1.2),(.1,1.3),(.0,1.46)],8,x,y)
    k.turn('red',[(1.5,.625),(1.5,.632)],24).turn('saffron',[(1.2,.633),(1.2,.637)],24).turn('red',[(.95,.638),(.95,.642)],24); done(k,'dabali',3.3,3.3)
def eyes(k,w,y0): # the all-seeing eyes on one side of a harmika: lids, whites, pupils, brows, the dot between them and the curl that is the number one
    for q in(-1,1):
        k.ball('lime',.3*w,q*.42*w,y0,0,1.0,.06,.36,14,8).ball('sky',.115*w,q*.40*w,y0-.03*w,.01*w,1,.12,.92,10,6).ball('black',.06*w,q*.40*w,y0-.045*w,.01*w,1,.12,1,8,5)
        lid=[(q*(.10+.64*t)*w,y0-.03*w,(.02+.13*math.sin(pi*min(1,t*1.05))**.7-.06*t)*w) for t in[i/9 for i in range(10)]]; [k.limb('black',a,b,.022*w,.022*w,5) for a,b in zip(lid,lid[1:])]
        low=[(q*(.10+.64*t)*w,y0-.03*w,(.02-.10*math.sin(pi*t)-.03*t)*w) for t in[i/7 for i in range(8)]]; [k.limb('red',a,b,.016*w,.016*w,5) for a,b in zip(low,low[1:])]
        brow=[(q*(.08+.72*t)*w,y0-.02*w,(.27+.11*math.sin(pi*min(1,t*1.15))-.05*t)*w) for t in[i/8 for i in range(9)]]; [k.limb('sky',a,b,.032*w,.026*w,5) for a,b in zip(brow,brow[1:])]
    k.ball('red',.055*w,0,y0,.33*w,1,.3,1.25,8,5)
    c=[(.0+.13*math.sin(t*1.0)*w*(1-.09*t),y0-.02*w,(-.06-.075*t)*w) for t in[i*.42 for i in range(12)]]; [k.limb('red',a,b,.022*w,.02*w,5) for a,b in zip(c,c[1:])]
HILL=5.1 # the top of the terrace the great stupa stands on; the engine puts every building at the ground, so the height is in the model
def swayambhu():
    k=Kit(); O=HILL; k.turn('stone',[(8.1,O-.3),(8.1,O+.28),(7.7,O+.34)],40).turn('lime',[(7.5,O+.3),(7.5,O+.95),(7.2,O+1.05)],40)
    k.turn('lime',[(6.9,O+1),(6.95,O+1.8),(6.8,O+2.7),(6.4,O+3.7),(5.6,O+4.7),(4.4,O+5.45),(3.0,O+5.9),(1.6,O+6.1)],44)
    k.turn('saffron',[(7.0,O+1.55),(7.06,O+1.58),(7.06,O+1.78),(7.0,O+1.82)],44)
    for i in range(44): # the row of prayer wheels round its foot
        a=i/44*2*pi
        if min(a%(pi/2),pi/2-a%(pi/2))>.17: k.at(rz=a).box('wood',.62,.1,.09,y=-7.58,z=O+1.12).turn('gold',[(.05,O+.42),(.2,O+.46),(.2,O+.98),(.05,O+1.02)],8,0,-7.72)
    k.at(); w=1.75; k.box('lime',2*w+.5,2*w+.5,.3,z=O+5.95,bev=.05).box('saffron',2*w,2*w,2.0,z=O+6.2,bev=.03).box('gold',2*w+.35,2*w+.35,.16,z=O+8.2,bev=.03).box('red',2*w+.12,2*w+.12,.12,z=O+6.25)
    for a in range(4):
        k.side(a*pi/2,0); M=k.M; k.M=M@Matrix.Translation((0,0,O+7.18)); eyes(k,1.75,-w-.02); k.M=M
        k.leaf('gold',2.7,2.2,0,-w-.02,O+8.3,0,.1).ball('sky',.24,0,-w-.12,O+9.0,1,.3,1,8,5); [k.ball('gold',.13,q*.52,-w-.12,O+8.75,1,.4,1.1,7,4) for q in(-1,1)] # the gilded shield over the eyes
    k.at(); r=[]
    for i in range(13): q=1.22-i*.066; y=O+8.36+i*.36; r+=[(q*.78,y),(q,y+.07),(q,y+.27),(q*.78,y+.35)]
    k.turn('gold',r,20).turn('gold',[(.3,O+13),(.34,O+13.2),(1.0,O+13.3),(1.08,O+13.42),(1.0,O+13.52),(.6,O+13.8),(.3,O+14.1),(.36,O+14.35),(.16,O+14.6),(.2,O+14.8),(.03,O+15.7)],18)
    for i in range(20): k.at(rz=i/20*2*pi).box('red' if i%2 else 'saffron',.24,.02,.5,y=-1.05,z=O+12.85) # cloth round the crown
    for a in range(4): # four gilded shrines, one for each direction
        k.side(a*pi/2,6.95); k.box('stone',2.5,1.5,.5,z=O+.3).box('gold',2.1,1.2,.16,z=O+.8).box('gold',1.8,.7,2.0,y=.2,z=O+.95).box('black',1.05,.1,1.45,y=-.18,z=O+1.05)
        for q in(-1,1): k.turn('gold',[(.13,O+.95),(.09,O+1.1),(.09,O+2.6),(.15,O+2.8)],8,q*.8,-.4)
        k.box('gold',2.5,1.5,.16,z=O+2.85,bev=.03).box('gold',1.9,1.15,.3,z=O+3.0).box('gold',1.3,.8,.26,z=O+3.3).pin(O+3.55,.8,0,0)
        k.ball('gold',.32,0,-.2,O+1.3,1.25,.7,.55,10,6).ball('gold',.21,0,-.2,O+1.62,1,.75,1.25,10,6).ball('gold',.135,0,-.22,O+1.98,1,1,1.2,8,6)
        for i in range(9): t=pi*i/8; k.leaf('gold',.26,.34,math.cos(t)*.62,-.24,O+2.2+math.sin(t)*.42,pi/2-t,.04)
    k.at(); done(k,'swayambhu',8.1,8.1,1.6)
def vajra(): # the great thunderbolt at the head of the stairs, on its drum
    k=Kit(); O=HILL; k.turn('stone',[(1.55,O-.2),(1.55,O+.25),(1.4,O+.3)],24).turn('stone',[(1.3,O+.3),(1.22,O+.5),(1.22,O+1.05),(1.32,O+1.2)],24)
    for i in range(12): a=i/12*2*pi; k.at(rz=a).box('stone',.36,.1,.42,y=-1.24,z=O+.54,bev=.03)
    k.at().turn('gold',[(1.36,O+1.18),(1.4,O+1.24),(1.4,O+1.34),(1.2,O+1.4)],24); z=O+1.98; T=k.M; c=Matrix.Translation((0,0,z))@Matrix.Rotation(pi/2,4,'Y'); k.M=T@c
    k.turn('gold',[(.12,-.34),(.24,-.3),(.3,-.2),(.2,-.1),(.26,0),(.2,.1),(.3,.2),(.24,.3),(.12,.34)],14)
    for s_ in(-1,1):
        for i in range(8): a=i/8*2*pi; k.ball('gold',.13,.24*math.cos(a),.24*math.sin(a),s_*.36,1,1,.8,6,4)
        k.turn('gold',[(.1,min(s_*.3,s_*1.32)),(.09,(s_*.8)),(.1,max(s_*.3,s_*1.32))],8)
        for i in range(4):
            a=i/4*2*pi+pi/4; p=[(.12+.36*math.sin(pi*min(1,t*1.02))**.8,s_*(.42+.92*t)) for t in[j/8 for j in range(9)]]; q=[(r*math.cos(a),r*math.sin(a),h) for r,h in p]; [k.limb('gold',u,v,.075,.07,6) for u,v in zip(q,q[1:])]
        k.ball('gold',.12,0,0,s_*1.38,1,1,1.5,8,5)
    k.M=T; k.box('gold',.5,.5,.4,z=O+1.36,bev=.06); done(k,'vajra',1.45,1.45)
def maruganesh(): # Ashok Binayak at Maru: a very small gilded shrine, open at the front, with no pinnacle on its roof
    k=Kit(); k.box('stone',2.5,2.5,.22,bev=.03).box('stone',2.1,2.1,.2,z=.22,bev=.03).box('gold',1.62,1.5,.1,z=.42)
    k.box('brick',1.5,.16,1.75,y=.66,z=.5).box('gold',1.36,.05,1.6,y=.56,z=.52)
    for q in(-1,1):
        k.box('brick',.16,1.1,1.75,x=q*.68,y=.2,z=.5).turn('gold',[(.11,.5),(.07,.62),(.07,1.9),(.12,2.1)],8,q*.68,-.6); k.box('gold',.06,.9,.08,x=q*.77,y=.15,z=1.2)
    k.box('gold',1.75,1.62,.16,z=2.15,bev=.02)
    for i in range(11): t=pi*i/10; k.leaf('gold',.2,.28,math.cos(t)*.52,-.72,1.72+math.sin(t)*.4,pi/2-t,.04)
    M=k.M; c=Kit(); B=lambda r,*q:c.ball('stone',r,*q,u=12,v=9); L=lambda a,b,p,q:c.limb('stone',a,b,p,q,10) # Ganesh, seated, the trunk curling to his left
    B(.3,0,.16,.86,1.15,.9,1.0); B(.24,0,.1,1.22,1.15,.95,1.0)
    for q in(-1,1): B(.2,q*.29,.08,1.22,.75,.28,1.15); B(.16,q*.24,-.06,.68,1.3,1,.65); L((q*.26,.1,1.0),(q*.4,-.08,.82),.08,.065)
    tr=[(0,-.1,1.18),(-.01,-.2,1.03),(.0,-.23,.9),(.05,-.24,.8),(.13,-.24,.78)]; [L(a,b,.085-.012*i,.078-.012*i) for i,(a,b) in enumerate(zip(tr,tr[1:]))]
    k.sculpt('red',c,1500,.018,2,Matrix.Translation((0,.05,.02)))
    for q in(-1,1): k.ball('black',.026,q*.1,-.12,1.3,1.2,.6,1,6,4).limb('lime',(q*.1,-.1,1.12),(q*.15,-.25,1.06),.025,.01,5)
    k.turn('gold',[(.2,1.42),(.23,1.48),(.16,1.56),(.18,1.6),(.06,1.74),(0,1.78)],10,0,.14).beads([(math.sin(t)*.26,-.12-.1*math.cos(t),1.0-.3*math.cos(t)) for t in[(i/12-.5)*3.6 for i in range(13)]],.04,u=5,v=3)
    k.M=M; k.box('gold',2.5,2.3,.09,z=2.32,bev=.02).box('gold',2.0,1.85,.2,z=2.4).box('gold',2.1,1.95,.07,z=2.6,bev=.02).box('gold',1.3,1.2,.18,z=2.67).box('gold',1.4,1.3,.06,z=2.85,bev=.02)
    for a in range(4):
        k.side(a*pi/2,1.22 if a%2 else 1.12); [k.leaf('gold',.12,.16,-1.05+i*.3,0,2.22,pi,.02) for i in range(8)]
    k.at().box('stone',.5,.8,.1,y=-1.5,z=0); done(k,'maruganesh',1.25,1.25)
def guardian(): k=Kit(); k.box('stone',1.5,2.0,.7,bev=.05).box('stone',1.25,1.75,.12,z=.7,bev=.02).lion(0,0,.8,1.35,'stone'); done(k,'guardian',.75,1.0)
def ribs(k,z,w,h,t,n,m='brass'): # the seams of a sheet metal roof, laid with roof(): same curve
    for a in range(4):
        k.side(a*pi/2,0)
        for i in range(n):
            u=(i+.5)/n*2-1; P=[(u*(w+(t-w)*f)*.93,-(w+(t-w)*f)-.01,zz) for f,zz in((0,z+.07),(.3,z+h*.25+.02),(.64,z+h*.6+.02),(.99,z+h+.01))]; [k.limb(m,p,q,.045,.04,4,False) for p,q in zip(P,P[1:])]
    return k.at()
def fringe(k,z,w,n,lift=.2,m='gold',s=.17): # gilt leaves and little bells hanging along the eaves
    for a in range(4):
        k.side(a*pi/2,w)
        for i in range(n): u=(i+.5)/n*2-1; c=lift*max(0,abs(u)-.55)*1.6; k.leaf(m,s*.8,s,u*w*.97,-.02,z+c,pi,.015)
    return k.at()
def ribbon(k,P,w=.2): # the pataka: a gilt ribbon that hangs from the pinnacle down over the roofs
    for (y0,z0),(y1,z1) in zip(P,P[1:]): l=math.hypot(y1-y0,z1-z0); k.box('gold',w,l+.03,.035,0,(y0+y1)/2,(z0+z1)/2-.017,rx=math.atan2(z1-z0,y1-y0))
    return k.leaf('gold',w*2.1,.5,0,P[-1][0]-.02,P[-1][1]+.06,pi,.03)
def torana(k,m,x,z,rx,rz,y=-.2,n=11): # half a wheel of petals over a door
    for i in range(n): a=pi*i/(n-1); k.leaf(m,rx*.4,rx*.52,x+math.cos(a)*rx,y,z+math.sin(a)*rz,pi/2-a,.05)
    k.ball(m,rx*.42,x,y,z+rz*.35,1.2,.5,1,9,6); return k
def annapurna(): # Ason, after photographs: three brass roofs one above the other, the shrine open below behind red panels and rows of bells
    k=Kit(); k.box('stone',6.6,6.6,.22,bev=.03).box('stone',5.6,5.6,.2,z=.22,bev=.03).box('wood',3.3,3.3,2.95,z=.42)
    for a in range(4):
        k.side(a*pi/2,1.65); k.box('gold',1.5,.2,2.35,z=.42).box('black',.86,.1,1.6,y=-.1,z=.95).box('gold',1.0,.24,.42,y=-.05,z=.5)
        for q in(-1,1): k.turn('gold',[(.1,.42),(.07,.55),(.07,2.3),(.12,2.5)],8,q*.62,-.14).box('red',.74,.1,1.15,x=q*1.2,y=-.02,z=.42).box('gold',.8,.12,.1,x=q*1.2,y=-.02,z=1.57).box('black',.7,.06,.75,x=q*1.2,y=.0,z=1.7)
        torana(k,'gold',0,2.62,.62,.42,-.18)
        if not a: k.ball('gold',.2,0,-.16,1.25,1,.6,1.1,10,7).ball('red',.09,0,-.24,1.5,1,.5,1,7,5).beads([(math.sin(t)*.27,-.24,1.3-.2*math.cos(t)) for t in[(i/8-.5)*3.4 for i in range(9)]],.045,u=5,v=3)
    k.at()
    for x in(-2.35,2.35):
        for y in(-2.35,2.35):
            k.box('wood',.24,.24,2.8,x,y,.42)
            for i in range(6): k.turn('gold',[(.12,0),(.1,.07),(.03,.13)],7,x+(.17 if x>0 else -.17),y-.05,z=.95+i*.32) # bells up the posts
    for q in(-1,1): k.lion(q*1.35,-3.25,0,.82,'gold').box('stone',.75,.16,1.25,x=q*2.7,y=-3.05,z=0,bev=.05)
    for a,b,h,t,z,l in((3.75,2.0,1.2,1.62,3.3,.42),(2.75,1.45,1.0,1.05,5.35,.36),(1.8,.85,.95,.1,7.15,.32)):
        k.struts(b,b,z+.05,(a-b)*.72,.75,.85).roof(z,a,a,h,t,t,l,'brass'); ribs(k,z,a,h,t,7); fringe(k,z-.02,a,18 if a>3 else 13,l)
        for x in(-1,1):
            for y in(-1,1): k.limb('gold',(x*a,y*a,z+l),(x*(a+.22),y*(a+.22),z+l+.26),.05,.02,5)
    k.box('wood',3.0,3.0,1.0,z=4.45).box('wood',1.95,1.95,.85,z=6.3)
    for a in range(4):
        k.side(a*pi/2,1.5); [k.win(x,4.62,.5,.55) for x in(-.85,0,.85)]; k.side(a*pi/2,.97); [k.win(x,6.45,.42,.45) for x in(-.42,.42)]
    k.at().pin(8.05,1.15)
    for x in(-1,1): k.pin(8.0,.5,x*.24,0)
    ribbon(k,[(-.2,8.35),(-1.15,7.62),(-1.95,7.2),(-2.0,6.35),(-2.95,5.45),(-3.0,4.4),(-3.95,3.42),(-3.97,2.75)],.2); done(k,'annapurna',2.9,2.9)
def akash(): # Indra Chowk, after photographs: shops below, golden beasts along the balcony, a black carved gallery and one great tiled roof
    k=Kit(); X,Y=7,3.9; k.box('stone',2*X+.7,2*Y+.7,.22,bev=.03).box('brick',2*X,2*Y,5.7,z=.22)
    k.box('stone',2*X+.12,2*Y+.12,.1,z=3.05); k.side(0,Y)
    for i in range(9): x=-5.2+i*1.12; k.box('black',1.0,.12,2.15,x=x,y=-.02,z=.25); [k.box('wood',.045,.1,2.1,x=x+q,y=-.08,z=.27) for q in(-.46,0,.46)]
    k.box('brass',10.6,1.35,.07,x=-.75,y=-.62,z=2.78,rx=.3); [k.box('wood',.07,1.35,.07,x=-5.9+i*.86,y=-.62,z=2.84,rx=.3) for i in range(13)]
    # the balcony
    k.box('brick',10.6,1.05,.42,x=-.75,y=-.5,z=3.05).box('wood',10.7,.08,.08,x=-.75,y=-1.0,z=4.0).box('wood',10.7,.06,.06,x=-.75,y=-1.0,z=3.66); [k.box('wood',.05,.05,.55,x=-5.95+i*.4,y=-1.0,z=3.47) for i in range(27)]
    for x in(-5.4,-2.75,1.3,3.9): k.box('brick',.72,.7,.75,x=x,y=-.8,z=3.05); O=k.M; k.M=O@Matrix.Translation((x,-.8,3.72)); T=k.M; beast(k,.62); k.M=O
    # the gilded doors behind it
    k.box('gold',1.7,.2,1.95,x=-.75,y=-.03,z=3.45).box('black',.95,.12,1.5,x=-.75,y=-.13,z=3.5); torana(k,'gold',-.75,5.3,.8,.5,-.2)
    for q in(-1,1): k.leaf('gold',.5,1.5,-.75+q*1.25,-.75,3.9,q*.12,.04)
    for x in(-3.9,2.55): k.box('gold',1.5,.18,1.25,x=x,y=-.03,z=3.75).box('black',.8,.1,.8,x=x,y=-.1,z=3.95); torana(k,'gold',x,4.95,.6,.34,-.16,9)
    for x in(-6.15,5.75): k.fine(x,3.75,.95,1.25)
    # the way up, at the right hand end, with its own lion
    k.box('gold',1.5,.22,2.3,x=5.75,y=-.04,z=.22).box('black',.85,.12,1.75,x=5.75,y=-.14,z=.24); torana(k,'gold',5.75,2.45,.72,.45,-.2,9); k.at().lion(6.75,-Y-.75,0,.8,'gold')
    for a,D,xs in((pi/2,X,(-2.3,0,2.3)),(pi,Y,(-5,-2.5,0,2.5,5)),(-pi/2,X,(-2.3,0,2.3))): k.side(a,D); [k.win(x,z,.85,1.1) for x in xs for z in(.9,3.7)]
    # the black gallery, wider than the walls, and the deep eaves
    k.at().box('black',2*X+.5,2*Y+.5,.16,z=5.5).box('black',2*X+1.0,2*Y+1.0,.7,z=5.66).box('black',2*X+1.2,2*Y+1.2,.1,z=6.36).box('black',2*X+.7,2*Y+.7,1.1,z=6.46)
    for a,D,L,n in((0,Y+.5,X+.4,20),(pi,Y+.5,X+.4,20),(pi/2,X+.5,Y+.4,11),(-pi/2,X+.5,Y+.4,11)):
        k.side(a,D); [k.box('wood',.07,.08,.6,x=-L+2*L*i/n,y=-.02,z=5.71) for i in range(n+1)]; [k.box('window',L*2/n*1.45,.05,.62,x=-L+2*L*(i+.5)/n,y=.14,z=6.62) for i in range(0,n,2)]
    k.at().struts(X+.35,Y+.35,7.5,1.35,.95,1.45).roof(7.4,X+2.1,Y+2.1,3.0,X-3.0,.15,.22)
    for a,D,L in((0,Y+2.05,X+2.05),(pi,Y+2.05,X+2.05),(pi/2,X+2.05,Y+2.05),(-pi/2,X+2.05,Y+2.05)):
        k.side(a,D).box('gold',2*L-.2,.05,.16,y=.03,z=7.32); k.box('red',2*L-.3,.03,.34,y=.07,z=7.0); n=round(L*3); [k.leaf('gold',.12,.16,-L+.15+(2*L-.3)*(i+.5)/n,.0,7.33,pi,.015) for i in range(n)]
    k.at()
    for x,q in((-.75,.95),(-1.45,.6),(-.05,.6)): k.pin(10.35,q,x)
    k.at(-.75); T=k.M; ribbon(k,[(-.1,10.62),(-.25,10.42),(-2.26,9.29),(-4.25,8.24),(-6.03,7.55),(-6.07,5.9)],.2); k.M=T; k.at(); done(k,'akash',7.1,4.0)
def beast(k,s): # a standing temple beast in gilt bronze, half lion and half horse, one forepaw lifted; faces -Y
    c=Kit(); B=lambda r,*q:c.ball('gold',r,*q,u=10,v=7); L=lambda a,b,p,q:c.limb('gold',a,b,p,q,8)
    B(.3,0,.1,1.0,.85,1.7,.95); B(.29,0,-.38,1.12,.9,.9,1.15); L((0,-.42,1.2),(0,-.62,1.62),.21,.16); B(.21,0,-.72,1.75,.95,1.25,.9); B(.12,0,-.95,1.68,1.05,1,.7)
    for q in(-1,1):
        L((q*.17,.45,.95),(q*.18,.55,.5),.14,.08); L((q*.18,.55,.5),(q*.18,.45,.06),.08,.07); B(.09,q*.18,.38,.06,1,1.5,.6); B(.06,q*.12,-.62,1.95,.6,.6,1.6)
        if q<0: L((q*.17,-.45,1.0),(q*.18,-.42,.5),.12,.08); L((q*.18,-.42,.5),(q*.18,-.45,.06),.08,.07); B(.09,q*.18,-.52,.06,1,1.5,.6)
        else: L((q*.17,-.45,1.0),(q*.2,-.8,.85),.12,.08); L((q*.2,-.8,.85),(q*.2,-.78,.5),.07,.06)
    for i in range(6): B(.1,0,-.42+i*.05,1.72-i*.13,.8,1,1)
    L((0,.58,1.1),(0,.85,1.35),.07,.06); L((0,.85,1.35),(0,.72,1.75),.07,.09)
    T=Matrix.Scale(s,4); k.sculpt('gold',c,900,.03,2,T); O=k.M; k.M=O@T
    for q in(-1,1): k.ball('black',.035,q*.12,-.9,1.82,1,.7,1,5,3)
    k.box('red',.62,.6,.05,y=.12,z=1.27); k.M=O; return k
def nyalon(): # the stone fish of Ason, lying in its trough
    k=Kit(); k.box('stone',2.3,1.5,.2,bev=.03).box('stone',2.0,1.2,.3,z=.2,bev=.02).box('clay',1.8,1.0,.03,z=.5)
    for q in(-1,1): k.box('stone',2.0,.12,.12,y=q*.54,z=.5,bev=.02).box('stone',.12,1.2,.12,x=q*.94,z=.5,bev=.02)
    c=Kit(); [c.ball('stone',r,x,0,.66,1.25,.85,.8,u=12,v=8) for x,r in((-.55,.13),(-.42,.18),(-.25,.21),(-.05,.215),(.15,.19),(.33,.15),(.48,.1),(.58,.07))]; c.limb('stone',(.6,0,.66),(.8,.13,.7),.05,.03).limb('stone',(.6,0,.66),(.8,-.13,.7),.05,.03).limb('stone',(.62,0,.66),(.84,0,.68),.05,.03).limb('stone',(-.3,0,.85),(.12,0,.86),.035,.02); [c.limb('stone',(-.22,q*.16,.66),(-.05,q*.3,.6),.04,.02) for q in(-1,1)]
    k.sculpt('stone',c,900,.016,1)
    for q in(-1,1): k.ball('lime',.035,-.56,q*.085,.72,1,.6,1,8,5).ball('black',.02,-.565,q*.1,.725,1,.6,1,6,4)
    for i in range(6): k.ring('stone',.2-.02*abs(i-1.5),.012,-.34+i*.14,0,.66,(1,0,0),12)
    for x,m in((-.36,'red'),(-.1,'saffron'),(.05,'red'),(.2,'saffron')): k.ball(m,.09,x,0,.8,1.2,.9,.45,7,4)
    rr=random.Random(3); [k.ball(rr.choice(('red','saffron','lime')),.035,rr.uniform(-.8,.8),rr.choice((-1,1))*rr.uniform(.28,.42),.545,1,1,.5,5,3) for i in range(16)]; done(k,'nyalon',1.15,.75)
def shiva(): # Indra Chowk: a small white domed shrine
    k=Kit(); k.box('stone',4.0,4.0,.35,bev=.03).box('stone',3.4,3.4,.3,z=.35,bev=.03).box('lime',2.7,2.7,2.3,z=.65).box('lime',3.05,3.05,.16,z=2.95,bev=.03).box('lime',2.6,2.6,.3,z=3.11)
    for a in range(4):
        k.side(a*pi/2,1.35).box('lime',1.35,.2,1.95,y=-.03,z=.65).box('black',.85,.12,1.55,y=-.1,z=.67); torana(k,'lime',0,2.25,.55,.36,-.12,9)
        for q in(-1,1): k.turn('lime',[(.14,.65),(.1,.8),(.1,2.65),(.15,2.9)],8,q*1.15,-.08)
    k.at().turn('lime',[(1.22,3.4),(1.27,3.6),(1.24,3.95),(1.08,4.35),(.78,4.68),(.4,4.88),(.16,4.94)],24).turn('saffron',[(1.28,3.42),(1.31,3.47),(1.28,3.53)],24).pin(4.92,.85)
    for x in(-1,1):
        for y in(-1,1): k.turn('lime',[(.2,3.41),(.22,3.55),(.12,3.75),(.02,3.95)],8,x*1.15,y*1.15)
    done(k,'shiva',1.75,1.75)
def veg(): # what the market sells: greens, radishes, oranges and spices in baskets on a mat
    k=Kit(); rr=random.Random(8); k.box('cloth',1.5,1.15,.03)
    for x,y,r,m in((-.42,-.24,.27,'saffron'),(.2,-.28,.25,'red'),(-.36,.28,.29,'lime'),(.32,.24,.31,'leaf')):
        k.turn('wood',[(r*.72,.02),(r,.24),(r*1.06,.27),(r*.9,.25)],10,x,y)
        for i in range(12): a=i*2.4; q=r*.78*math.sqrt((i+.5)/12); (k.limb('lime',(x+math.cos(a)*q-.08,y+math.sin(a)*q,.29+.05*(1-q/r)),(x+math.cos(a)*q+.12,y+math.sin(a)*q,.33),.035,.008,5) if m=='lime' else k.ball(m,.082,x+math.cos(a)*q,y+math.sin(a)*q,.27+.11*(1-q/r),1,1,.9,6,4))
    done(k,'veg',.75,.58)
def pote(): # the glass bead sellers of Raki Bazaar: strings of beads hanging in rows
    k=Kit(); k.box('wood',2.3,.95,.62,bev=.02).box('cloth',2.34,.98,.08,z=.6)
    for x in(-1.1,1.1): k.box('wood',.09,.09,2.45,x,.38,0)
    for z in(1.6,2.35): k.limb('wood',(-1.15,.38,z),(1.15,.38,z),.035,.035,5)
    C=('red','red','saffron','leaf','sky','red','black','lime','red','sky','saffron','red','leaf','red')
    for j,z in enumerate((2.33,1.58)): [k.limb(C[(i*5+j*3)%14],(-1.02+i*.157,.36,z),(-1.02+i*.157,.33,z-.66),.055,.045,5) for i in range(14)]
    for i in range(7): k.ball(C[(i*3)%14],.12,-.9+i*.3,-.12+(i%2)*.2,.7,1.1,1,.5,7,4)
    k.box('roof',2.6,1.5,.06,y=-.1,z=2.5,rx=.12); done(k,'pote',1.2,.55)
for f in(stupa,swayambhu,vajra,maruganesh,guardian,tower,kumari,gaddi,kastha,shivaparvati,bhairav,hanuman,column,bigbell,hiti,dabali,annapurna,akash,nyalon,shiva,veg,pote): f()
FLOOR={'swayambhu':HILL,'vajra':HILL}
rnd=random.Random(4); man={}; objs=[]
DIR=[V((math.cos(t)*r,math.sin(t)*r,math.sqrt(1-r*r))) for i in range(20) for t,r in((i*2.39996,math.sqrt((i+.5)/20)),)]
for name,(b,hx,hy,shade) in K.items():
    bmesh.ops.delete(b,geom=[f for f in b.faces if f.normal.z<-.95 and max(v.co.z for v in f.verts)<.02],context='FACES') # never seen
    bmesh.ops.triangulate(b,faces=[f for f in b.faces if len(f.verts)>4]); b.normal_update(); b.verts.index_update(); bv=BVHTree.FromBMesh(b); uv=b.loops.layers.uv.new('UVMap'); sh=b.loops.layers.float.new('_shade'); zs=[v.co.z for v in b.verts]
    b.verts.ensure_lookup_table(); seen={}
    for f in b.faces:
        n=f.normal; c=f.calc_center_median()
        for l in f.loops:
            if f.smooth and l.vert.index in seen: l[uv].uv,l[sh]=seen[l.vert.index]; continue # one shared corner: a third of the memory
            p=l.vert.co; a=l.vert.normal if f.smooth else n; q=(p.x,p.y) if abs(a.z)>.6 else (p.y,p.z) if abs(a.x)>abs(a.y) else (p.x,p.z); l[uv].uv=q
            nn=l.vert.normal if f.smooth else n; o=p+(nn*.014 if f.smooth else (c-p)*.14+n*.012); Q=nn.to_track_quat('Z','Y'); s=0
            for d in DIR:
                w=Q@d; h=bv.ray_cast(o,w,shade); g=max(0,o.z-FLOOR.get(name,0))/-w.z if w.z<-.01 else 9; t=min(h[3] if h[0] else 9,g)
                if t<shade: s+=1-t/shade
            l[sh]=max(0,1-s/len(DIR)*1.25)
            if f.smooth: seen[l.vert.index]=(l[uv].uv.copy(),l[sh])
    me=bpy.data.meshes.new(name); b.to_mesh(me); [me.materials.append(m) for m in mats]; me.validate(); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); objs.append(o); man[name]={'half':[hx,hy],'height':round(max(zs),3)}; print('MODEL',name,sum(len(f.verts)-2 for f in b.faces),'triangles',man[name])
json.dump(man,open(out+'/landmarks.json','w'))
bpy.ops.export_scene.gltf(filepath=out+'/landmarks.glb',export_format='GLB',export_attributes=True,export_animations=False)
if len(args)>1:
    x=0
    for o in objs: w=man[o.name]['half'][0]; o.location=(x+w,0,0); x+=2*w+3
    sc=bpy.context.scene; sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.light='STUDIO'; sc.display.shading.color_type='MATERIAL'; sc.display.shading.show_cavity=True
    for m,c in zip(mats,MATS.values()): m.diffuse_color=(*c,1)
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; sc.render.resolution_x=2200; sc.render.resolution_y=620
    for part,(a,b2) in enumerate(((0,5),(5,12),(16,22))):
        L=objs[a:b2]; x0=L[0].location.x-man[L[0].name]['half'][0]; x1=L[-1].location.x+man[L[-1].name]['half'][0]; cam.data.ortho_scale=x1-x0+3; H=(x1-x0+3)*620/2200; cam.location=((x0+x1)/2+8,-40,H*.5-.8+9); cam.rotation_euler=(V((-8,40,-9))).to_track_quat('-Z','Y').to_euler(); sc.render.filepath=args[1].replace('.png',f'{part}.png'); bpy.ops.render.render(write_still=True)
