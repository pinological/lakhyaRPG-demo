import numpy as np
from seg import *
c=cls; cx,cy,cz=fc.T; big=fl==0
c[c<0]=C['hair']
c[(c==C['face'])&((abs(cx)>.215)|(cz>1.62)|(cy>-.13))]=C['hair']
for r in np.unique(fl[(c==C['flame'])]):
    m=fl==r; q=fc[m].mean(0)
    if r not in(3,4) and q[1]<-.2 and abs(q[0])<.36 and 1.0<q[2]<1.25: c[m]=C['gold']
np.save('cls.npy',c); print((c==C['flame']).sum())
