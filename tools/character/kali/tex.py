import cv2,numpy as np
a=cv2.imread('kimg_0.png').astype(np.float32); h=cv2.cvtColor(a/255,cv2.COLOR_BGR2HSV); H,S,V=h[...,0],h[...,1],h[...,2]
keep=((S>.42)&(V>.24)&((H>255)&(H<335)|(H>32)&(H<80)))|((S>.33)&(V>.16)&((H<18)|(H>340)))  # collar, eyes and bell; pink ears and nose
keep=cv2.morphologyEx(keep.astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5))); keep=cv2.morphologyEx(keep,cv2.MORPH_CLOSE,np.ones((31,31))); w=cv2.GaussianBlur(cv2.dilate(keep,np.ones((9,9))).astype(np.float32),(0,0),6)[...,None]
l=a@np.array([.114,.587,.299],np.float32); lo=cv2.GaussianBlur(l,(0,0),55); sd=np.sqrt(cv2.GaussianBlur((l-lo)**2,(0,0),55))+3
t=np.clip((l-lo)/sd,-2.2,3)*7.5+25; t=np.clip(t+(np.clip(lo,8,60)-25)*.12,4,82); fur=t[...,None]*np.array([.98,.965,1.05],np.float32)   # one black coat, strands kept
o=a*w+fur*(1-w); o=cv2.resize(o,(2048,2048),interpolation=cv2.INTER_AREA).clip(0,255).astype(np.uint8); cv2.imwrite('kali_albedo.png',o)
eye=cv2.resize(((H>50)&(H<78)&(S>.35)&(V>.5)).astype(np.float32),(2048,2048),interpolation=cv2.INTER_AREA); cv2.imwrite('kali_emissive.png',(o*cv2.GaussianBlur(eye,(0,0),1.5)[...,None]).clip(0,255).astype(np.uint8))
# strands become real relief: normal from the coat's fine detail, over the original normal map
hf=cv2.GaussianBlur(cv2.resize(t*(1-w[...,0]),(2048,2048),interpolation=cv2.INTER_AREA),(0,0),.8); gx=cv2.Sobel(hf,cv2.CV_32F,1,0)*.012; gy=cv2.Sobel(hf,cv2.CV_32F,0,1)*.012; n=cv2.resize(cv2.imread('kimg_1.png'),(2048,2048),interpolation=cv2.INTER_AREA).astype(np.float32)/127.5-1; n[...,2]-=gx; n[...,1]+=gy; n/=np.linalg.norm(n,axis=2,keepdims=True); cv2.imwrite('kali_normal.png',((n+1)*127.5).astype(np.uint8))
cv2.imwrite('kali_orm.png',cv2.resize(cv2.imread('kimg_2.png'),(1024,1024),interpolation=cv2.INTER_AREA))
