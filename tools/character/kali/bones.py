# name: (head, tail, radius). Blender axes, metres, she looks along -Y
B={'Hips':((0,.33,.42),(0,.21,.43),.11),'Belly':((0,.21,.40),(0,.08,.41),.12),'Ribs':((0,.08,.40),(0,-.04,.40),.12),'Chest':((0,-.04,.38),(0,-.15,.38),.11),'Neck':((0,-.14,.44),(0,-.20,.49),.07),'Head':((0,-.20,.51),(0,-.33,.51),.09)}
for s,k in(('L',1),('R',-1)):
    B['FUp'+s]=((k*.075,-.095,.36),(k*.07,-.05,.225),.055); B['FLo'+s]=((k*.07,-.05,.225),(k*.058,-.105,.07),.034); B['FPaw'+s]=((k*.058,-.105,.07),(k*.055,-.165,.018),.035)
    B['HUp'+s]=((k*.07,.30,.38),(k*.09,.245,.235),.07); B['HLo'+s]=((k*.09,.245,.235),(k*.08,.345,.125),.042); B['HPaw'+s]=((k*.08,.345,.125),(k*.082,.275,.018),.034)
t=[(0,.385,.45),(-.012,.445,.37),(-.018,.495,.27),(-.03,.57,.19),(-.05,.65,.155),(-.09,.755,.19)]
# ten bones along a smooth curve through those six points; every second one sits on a point (the game swings the points, the bones follow the curve)
def cr(p,u):
    n=len(p)-1; i=min(int(u),n-1); f=u-i; a,b,c,d=(p[max(i-1,0)],p[i],p[i+1],p[min(i+2,n)]); return tuple(.5*(2*b[k]+(c[k]-a[k])*f+(2*a[k]-5*b[k]+4*c[k]-d[k])*f*f+(3*b[k]-a[k]-3*c[k]+d[k])*f**3) for k in range(3))
for i in range(10): B[f'Tail{i+1}']=(cr(t,i/2),cr(t,(i+1)/2),.035)
