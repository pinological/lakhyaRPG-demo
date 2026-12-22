import json,os
R=os.getcwd().replace('\\','/'); S=[]; a=lambda i,**p:S.append({'id':i,'params':p})
for k in('paint','hair','tips','roots','sari','blouse','skin','gold','silver','bangle','thread'): a('resource.import',path=f'{R}/m/k_{k}.png')
def fill(name,color,rough,metal=0,mask=None,base=None):
    a('layer.add.fill',name=name,color=color,roughness=rough,metallic=metal)
    if mask: a('mask.add.bitmap',image=f'k_{mask}.png',projection='uv')
    if base is not None: a('layer.blending.set',channels={'baseColor':{'mode':'normal','opacity':base}})
def mat(name,m,mask,scale,base,rough=1):
    a('layer.add.fill',name=name); a('layer.fill.material',material=m); a('layer.fill.projection',projection='triplanar',scale=scale); a('mask.add.bitmap',image=f'k_{mask}.png',projection='uv'); a('layer.blending.set',channels={'baseColor':{'mode':'multiply','opacity':base},'roughness':{'opacity':rough}})
fill('Under','#8d8a88',.55)
a('layer.add.image',name='k_paint.png',channel='baseColor',projection='uv')
fill('Skin finish','#9a9aa0',.46,0,'skin',.12)
fill('Sari cotton','#cfc4b2',.86,0,'sari',.10); mat('Sari weave','linen','sari',18,.30)
fill('Blouse silk','#7c1f22',.58,0,'blouse',.18); mat('Blouse weave','fabric','blouse',24,.25)
fill('Border thread','#c08a3c',.40,.6,'thread',.25)
fill('Hair','#17151a',.52,0,'hair',.86); fill('Hair roots','#070608',.70,0,'roots'); fill('Hair shine strands','#3f3a44',.44,0,'tips',.75)
fill('Gold','#b98c3a',.34,.95,'gold',.45); fill('Silver','#a9adb3',.32,.95,'silver',.55); fill('Bangles','#8d1a1d',.22,.1,'bangle',.35)
fill('Shadow in the folds','#1a1216',.85); a('mask.smart.apply',name='dirt_cavities'); a('layer.blending.set',channels={'baseColor':{'mode':'multiply','opacity':.35},'roughness':{'opacity':.2},'metallic':{'opacity':0}})
json.dump({'open':R+'/k2.tcraft','steps':S,'save':R+'/kich.tcraft'},open('batch.json','w'))
