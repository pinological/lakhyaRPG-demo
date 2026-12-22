import cv2,numpy as np
a=cv2.imread('albedo.png').astype(np.float32); T=a.shape[0]; g=cv2.GaussianBlur(a@np.array([.114,.587,.299],np.float32),(0,0),1.1); nx=-cv2.Sobel(g,cv2.CV_32F,1,0)*.0075; ny=cv2.Sobel(g,cv2.CV_32F,0,1)*.0075; n=np.dstack([np.ones_like(nx),ny,nx]); n/=np.linalg.norm(n,axis=2,keepdims=True); cv2.imwrite('normal.png',((n+1)*127.5).clip(0,255).astype(np.uint8))
ao=cv2.resize(cv2.imread('hp_ao.png',0),(T,T)).astype(np.float32)/255; r=cv2.imread('rm.png').astype(np.float32); r[...,2]=(.3+.7*ao)*255; cv2.imwrite('orm.png',r.clip(0,255).astype(np.uint8))
