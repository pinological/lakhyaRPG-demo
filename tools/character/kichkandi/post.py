# tidy her painted base: drop small flecks that belong to another material
import cv2,numpy as np,os
if not os.path.exists('base0.png'): cv2.imwrite('base0.png',cv2.imread('albedo.png')); cv2.imwrite('nrm0.png',cv2.imread('normal.png'))
a=cv2.imread('base0.png').astype(np.float32); r=lambda k:cv2.imread(f'm/k_{k}.png',0).astype(np.float32)/255
bl=r('blouse')>.5; hsv=cv2.cvtColor(a.astype(np.uint8),cv2.COLOR_BGR2HSV); red=((hsv[...,0]<13)|(hsv[...,0]>168))&(hsv[...,1]>85)
bad=bl&~red; bad=cv2.dilate(bad.astype(np.uint8),np.ones((7,7)))>0; bad&=bl; print('sleeve flecks',int(bad.sum()))
sa=r('sari')>.5; v=a.max(2); med=cv2.medianBlur(a.astype(np.uint8),31).astype(np.float32); dk=sa&~(r('border')>.3)&(v<med.max(2)*.72); n,lb,st,_=cv2.connectedComponentsWithStats(dk.astype(np.uint8)); small=np.isin(lb,np.flatnonzero(st[:,4]<900))&dk; small=cv2.dilate(small.astype(np.uint8),np.ones((5,5)))>0; small&=sa; print('cloth flecks',int(small.sum()))
b=a.clip(0,255).astype(np.uint8); fix=(bad|small).astype(np.uint8)
if fix.any(): b=cv2.inpaint(b,fix,5,cv2.INPAINT_TELEA)
cv2.imwrite('m/k_paint.png',b)
