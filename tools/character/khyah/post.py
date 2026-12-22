import cv2,numpy as np
r=lambda k:cv2.imread(f'm/k_{k}.png',0).astype(np.float32)/255; w=lambda k,v:cv2.imwrite(f'm/k_{k}.png',(v*255).clip(0,255).astype(np.uint8))
w('gold2',r('goldt')*r('skirt')); s=r('strand'); w('tips',r('fur')*np.clip((s-.50)*2.6,0,1)); w('roots',r('fur')*np.clip((.42-s)*3,0,1))
