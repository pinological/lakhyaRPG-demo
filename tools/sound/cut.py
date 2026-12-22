import subprocess,numpy as np,glob,os,sys
from concurrent.futures import ThreadPoolExecutor
O=sys.argv[1]; SR=44100
def rd(f): 
    g=[x for x in glob.glob('x/**/'+f+'*',recursive=True) if '__MACOSX' not in x]; assert g,f
    r=subprocess.run(['ffmpeg','-nostdin','-v','error','-i',g[0],'-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True).stdout; return np.frombuffer(r,np.float32).copy()
def hp(a,f): S=np.fft.rfft(a); fr=np.fft.rfftfreq(len(a),1/SR); return np.fft.irfft(S*np.clip(fr/f,0,1)**2,len(a)).astype(np.float32)
def pit(a,k): return np.interp(np.arange(0,len(a)-1,k),np.arange(len(a)),a).astype(np.float32)
def fin(n,a,loud=.16,mx=3,loop=0,cut=.12):
    e=np.abs(a); 
    if not loop:
        i=np.argmax(e>e.max()*cut); a=a[max(0,i-int(.004*SR)):]; w=np.convolve(np.abs(a),np.ones(882)/882,'same'); j=len(a)-np.argmax(w[::-1]>w.max()*.012); a=a[:min(j+400,int(mx*SR))]; f=min(len(a)//4,int(.08*SR)); a[-f:]*=np.linspace(1,0,f)**1.5; a[:64]*=np.linspace(0,1,64)
    else: k=int(.25*SR); t=np.linspace(0,1,k); a[:k]=a[:k]*np.sqrt(t)+a[-k:]*np.sqrt(1-t); a=a[:-k]
    # same loudness for all: the loudest 60 ms sets the level, peaks are rounded off softly
    w=np.sqrt(np.convolve(a*a,np.ones(2646)/2646,'same')).max()+1e-9; a=a*(loud*1.6/w); a=np.tanh(a*1.05)*.95; r=subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-f','f32le','-ac','1','-ar',str(SR),'-i','-','-b:a','80k' if not loop else '64k',f'{O}/{n}.mp3'],input=a.astype(np.float32).tobytes(),capture_output=True); assert not r.stderr,r.stderr; return n,round(len(a)/SR,2)
J=[]
def add(n,fs,**k): p=k.pop('p',1); h=k.pop('hp',0); J.extend((f'{n}{i+1}',f,p,h,k) for i,f in enumerate(fs))
add('punch',['hit19','hit23','hit31','hit34','hit25'],mx=.5); add('heavy',['hit21','hit22','hit35'],mx=.8,p=.85); add('whoosh',['swish-4','swish-7','swish-9','swish-10'],p=.62,loud=.13,mx=.5)
add('boom',['cannon_01','cannon_04','bang_03'],p=.9,mx=1.6,loud=.2); add('blast',['bang_01','bang_09','bang_06'],mx=1.2); add('rumble',['NenadSimic'],mx=4.5,loud=.2); add('fire',['spell_fire_01','spell_fire_03','spell_fire_04','spell_fire_06'],mx=1.6,loud=.13)
add('wood',['bfh1_wood_breaking_01','bfh1_wood_breaking_03','bfh1_wood_breaking_04'],p=.8,mx=1); add('rubble',['bfh1_rock_falling_01','bfh1_falling_04','bfh1_falling_05','bfh1_breaking_01'],p=.8,mx=1.8); add('pot',['bfh1_breaking_02','bfh1_breaking_03','bfh1_rock_breaking_03'],mx=.8); add('stone',['stones_01','stones_03'],mx=1.2)
add('thud',['bfh1_hit_07','bfh1_wood_hit_02','bfh1_wood_hit_03'],mx=.5); add('hurt',['hurt_04','hurt_05'],p=.9,mx=.6); add('gong',['gong_01'],p=.45,mx=4); add('bell',['bell_01','bell_03'],mx=2,loud=.1); add('jingle',['bell_02'],mx=.6,loud=.08)
add('khyah',['grunt_01','grunt_03','troll_02','monster_06'],p=.85,mx=1.3); add('roar',['roar_02','monster_07','monster_04'],p=.75,hp=70,mx=1.9,loud=.22); add('kich',['scream_01','scream_02'],p=.8,hp=300,mx=1.4,loud=.12); add('moan',['qubodup-GhostMoan01','qubodup-GhostMoan05','qubodup-GhostMoan02'],hp=160,p=1.25,mx=3.2,cut=.06)
add('meow',['Meow','cat_mewfood','kitten_mew','cat_mewpurr2'],mx=2.4,loud=.13,cut=.05); add('step',['stone01','gravel','wood01'],mx=.35,loud=.1)
add('purr',['cat_purrsleepy_loop'],loop=1,loud=.16); add('crackle',['fire-1_0'],loop=1,loud=.1)
def go(j): n,f,p,h,k=j; a=rd(f); a=hp(a,h) if h else a; a=pit(a,p) if p!=1 else a; return fin(n,a,**k)
with ThreadPoolExecutor(6) as ex: print(*[f'{n}:{s}' for n,s in ex.map(go,J)])
