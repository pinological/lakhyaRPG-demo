"""Records four different collapses for everything that breaks, from the shards already in props.glb. The game only plays them back on the graphics card.
python tools/record_collapses.py <props.glb> <first shatter.bin (float32)> <first shatter.json> <out folder>
Out: shatter.bin as half floats. Rows: for every prop, recording 0, 1, 2, 3, each one row per shard. Columns: pivot, then place and turn for each frame."""
import sys,json,struct,numpy as np
glb,bin0,js0,out=sys.argv[1:5]; b=open(glb,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; J=json.loads(b[20:20+n]); B=b[28+n:]; man=json.load(open(js0)); old=np.fromfile(bin0,'<f4')
def acc(i):
    a=J['accessors'][i]; v=J['bufferViews'][a['bufferView']]; t={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']]; k={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); assert 'byteStride' not in v or v['byteStride']==np.dtype(t).itemsize*k; return np.frombuffer(B,t,a['count']*k,o).reshape(-1,k)
pts={}
for m in J['nodes']:
    if 'mesh' in m and m['name'].endswith('_shards'): pts[m['name'][:-7]]=[np.concatenate([acc(p['attributes'][k]) for p in J['meshes'][m['mesh']]['primitives']]) for k in('POSITION','_SHARD')]
qm=lambda a,b:np.stack([a[:,3]*b[:,0]+a[:,0]*b[:,3]+a[:,1]*b[:,2]-a[:,2]*b[:,1],a[:,3]*b[:,1]-a[:,0]*b[:,2]+a[:,1]*b[:,3]+a[:,2]*b[:,0],a[:,3]*b[:,2]+a[:,0]*b[:,1]-a[:,1]*b[:,0]+a[:,2]*b[:,3],a[:,3]*b[:,3]-(a[:,:3]*b[:,:3]).sum(1)],1)
def rot(q,v): u=q[:,None,:3]; return v+2*np.cross(u,np.cross(u,v)+q[:,None,3:]*v)
def sim(c,loc,sz,kind,FR,FPS,rng,house):
    n=len(c); top=c[:,1].max()+.01; hf=c[:,1]/top; g=rng.normal(size=(n,3)); U=lambda a,b:rng.uniform(a,b,n); d=c*(1,0,1); d/=np.linalg.norm(d,axis=1)[:,None]+.05; w=g*1.5; W=np.abs(c[:,0]).max()+.1; s=rng.choice([-1,1])
    if kind=='pancake':  # the floors come straight down, one on the other
        vel=d*U(.2,1.1)[:,None]*(1-hf*.6)[:,None]+g*.22; delay=.62*hf+U(0,.07); w=g*.9
    elif kind=='topple': # one corner gives way and the whole of it leans over sideways
        lean=(.5+.5*s*c[:,0]/W); vel=np.stack([s*(.5+3.4*hf)+g[:,0]*.3,U(-.2,.5),g[:,2]*.35+.5*hf],1); delay=.45*(1-lean)+.12*(1-hf)+U(0,.06); w=np.stack([g[:,0]*.6,g[:,1]*.6,-s*(1.1+hf*1.3)+g[:,2]*.4],1)
    else:                # blown out from the inside
        vel=d*U(2.2,5.6 if house else 4.4)[:,None]+g*.6; vel[:,1]+=U(1.2,5.2)*(1.15-.5*hf); vel[:,2]=np.where((c[:,2]<-.4)&house,np.abs(vel[:,2])*.3,vel[:,2]); delay=.05*np.linalg.norm(c[:,::2],axis=1)/W; w=g*5
    pos=c.copy(); q=np.tile([0,0,0,1.],(n,1)); rest=np.zeros(n,bool); rec=np.zeros((FR,n,7)); sub=6; dt=1/(FPS*sub)
    for f in range(FR):
        rec[f,:,:3]=pos; rec[f,:,3:]=q
        for k in range(sub):
            t=(f*sub+k)*dt; go=(t>=delay)&~rest; vel[go,1]-=9.81*dt; pos[go]+=vel[go]*dt; a=np.linalg.norm(w,axis=1)*dt*go; ax=w/(np.linalg.norm(w,axis=1)[:,None]+1e-9); q=qm(np.c_[ax*np.sin(a/2)[:,None],np.cos(a/2)],q); q/=np.linalg.norm(q,axis=1)[:,None]
            z=rot(q,loc); y=z[...,1]+pos[:,None,1]; j=y.argmin(1); lo=y[np.arange(n),j]; hit=go&(lo<0)
            if hit.any():
                r=z[np.arange(n),j]; vv=np.minimum(0,vel[:,1]); pos[hit,1]-=lo[hit]; h=hit&(vv<0); tq=np.clip(np.cross(r,[0,1.,0])*(-vv)[:,None]*2.2/(sz**2+.05)[:,None],-5,5); w[h]=w[h]*.62+tq[h]; vel[h]*=(.72,1,.72); vel[h,1]=-vv[h]*.24
                st=h&(np.abs(vv)<.35)&(np.hypot(vel[:,0],vel[:,2])<.35); w[st]*=.6; rest|=st&(np.linalg.norm(w,axis=1)<.5)
    return rec
blob=[]; row=0; made=0
for name in sorted((k for k in man if man[k].get('shards')),key=lambda k:man[k]['offset']):
    m=man[name]; n_,FR=m['shards'],m['frames']; a=old[m['offset']//4:][:n_*(1+FR*2)*4].reshape(n_,1+FR*2,4); P,S=pts[name]; S=np.round(S.ravel()).astype(int); c=a[:,0,:3].astype(float); assert S.max()==n_-1,name
    k=np.bincount(S).max(); loc=np.zeros((n_,k,3)); 
    for i in range(n_): p=P[S==i]-c[i]; loc[i]=p[np.arange(k)%len(p)]
    sz=np.linalg.norm(np.ptp(loc,axis=1),axis=1); house=name.startswith('house'); blob.append(a)
    for i,kind in enumerate(('pancake','topple','burst')):
        rec=sim(c,loc,sz,kind,FR,m['fps'],np.random.default_rng([len(name),ord(name[-1]),i]),house); o=a.copy(); o[:,1::2,:3]=rec[...,:3].transpose(1,0,2); o[:,2::2]=rec[...,3:].transpose(1,0,2); assert np.isfinite(o).all() and np.abs(o).max()<60,(name,kind); low=(rec[-1,:,1]).max()/(c[:,1].max()+.01); blob.append(o); made+=1
        if house or name=='pot': print(name,kind,'spread',round(float(np.abs(rec[-1,:,:3:2]).max()),1),'height left',round(float(low),2))
    m['row']=row; m['takes']=4; row+=n_*4; del m['offset']
np.concatenate(blob).astype('<f2').tofile(out+'/shatter.bin'); json.dump(man,open(out+'/shatter.json','w')); print('rows',row,'recordings',made+len(pts))
