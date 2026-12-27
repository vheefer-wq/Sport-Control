from fig import *
def L(a,b,t):
    if isinstance(a,(list,)): return [L(x,y,t) for x,y in zip(a,b)]
    return np.asarray(a,float)*(1-t)+np.asarray(b,float)*t
def both(v): return [np.asarray(v[0],float),np.asarray(v[1],float)] if isinstance(v,list) else [np.asarray(v,float),mir(v)]
class FK:
    def __init__(s,ua,fa,ua2=None,fa2=None): s.d=(ua,fa,ua2,fa2)
def lerpfk(a,b,t): return FK(*[None if x is None else n(L(x,y,t)) for x,y in zip(a.d,b.d)])
STAND=dict(foot=(.13,.085,0),knee=(.15,0,1),toe=(.22,0,1))
def man(S,act,P,lean=0,chest=None,head=None,yaw=0,yawc=None,roll=0,rollc=None,hand=(.27,.82,.05),elb=(.25,-.1,-1),foot=(.13,.085,0),knee=(.15,0,1),toe=(.22,0,1),sole=None,openh=0,shrug=0):
    chest=lean if chest is None else chest; head=chest*.8 if head is None else head
    P=np.asarray(P,float); Rp=frame(lean,yaw,roll); yc=yaw if yawc is None else yawc; rc=roll if rollc is None else rollc
    Rc=frame(chest,yc,rc); Rh=frame(head,yc,rc)
    C=P+Rp@V(0,.10,0)
    if isinstance(hand,FK) or (isinstance(hand,list) and any(isinstance(h,FK) for h in hand)):
        hs,es=[],[]; hh=hand if isinstance(hand,list) else [hand,hand]; ee=both(elb)
        for i,s in enumerate((1,-1)):
            h=hh[i]
            if isinstance(h,FK):
                u,f=h.d[0],h.d[1]
                u,f=n(u),n(f)
                if s<0 and not isinstance(hand,list): u,f=mir(u),mir(f)
                so=C+Rc@V(s*.178,.355,-.012); rs=max(0,np.dot(u,Rc[:,1])); so=so+Rc[:,1]*(.035*rs**2+.045*shrug)-Rc[:,0]*s*.018*rs+Rc[:,2]*.018*np.dot(u,Rc[:,2])
                el=so+u*UA; t=el+f*FA; hs.append(t); e=u-n(t-so)*np.dot(u,n(t-so)); es.append(e if np.linalg.norm(e)>.05 else ee[i])
            else: hs.append(np.asarray(h,float)); es.append(ee[i])
        hand,elb=hs,es
    oh=openh if isinstance(openh,list) else ([openh,mir(openh)] if hasattr(openh,'__len__') else [openh,openh])
    so=None if sole is None else both(sole)
    J=body(S,P,Rp,Rc,both(hand),both(elb),both(foot),both(knee),both(toe),act,Rh,so,oh,shrug)
    J['C']=C;J['Rc']=Rc;J['Rp']=Rp;J['P']=P;J['h']=[J['ha0'],J['ha1']]
    J['g']=[np.asarray(x,float) for x in both(hand)]
    return J
def ball(b,pitch,side=None):
    """voet rust op de bal; pitch>0 hiel omhoog"""
    a=math.radians(pitch); t=V(0,-math.sin(a),math.cos(a)); so=V(0,math.cos(a),math.sin(a)); return np.asarray(b,float)+so*.080-t*.085,t,so
# --- materiaal ---
def bar(S,c,ax=(1,0,0),half=.86,plates=True,r=.205,key=True):
    c=np.asarray(c,float); ax=n(ax); S.cyl(c-ax*half,c+ax*half,.0145,0)
    if plates:
        for s in (1,-1):
            for d,w,q in ((.655,.024,r),(.705,.020,r*.80)): S.cyl(c+ax*s*d,c+ax*s*(d+w*1.6),q,2,.010); 
            S.cyl(c+ax*s*.64,c+ax*s*.752,.034,0,.004); 
            if key: S.key(c+ax*s*.70+Y*.12,c+ax*s*.70-Y*.12)
def db(S,c,ax,big=1):
    c=np.asarray(c,float); ax=n(ax); S.cyl(c-ax*.075,c+ax*.075,.014,0)
    for s in (1,-1): S.cyl(c+ax*s*.062,c+ax*s*.140,.054*big,2,.012); S.cyl(c+ax*s*.138,c+ax*s*.146,.030*big,0,.003)
    S.key(c+ax*.13,c-ax*.13)
def kb(S,c,down=(0,-1,0),ax=(1,0,0)):
    c=np.asarray(c,float); d=n(down); ax=n(np.asarray(ax,float)-d*np.dot(ax,d)); S.path([c-ax*.04,c+ax*.04],.014,0)
    for s in (1,-1): S.path([c+ax*s*.04,c+ax*s*.062+d*.045,c+ax*s*.05+d*.10],.014,0)
    S.o.append('E ' if 0 else ''); S.o.pop(); m=c+d*.155; S.cyl(m-d*.070,m+d*.070,.085,2,.068); S.key(m+d*.07)
def ez(S,c,plates=True):
    c=np.asarray(c,float); q=[-.55,-.20,-.15,-.09,-.04,.04,.09,.15,.20,.55]; h=[0,0,-.03,.0,-.03,-.03,0,-.03,0,0]
    S.path([c+V(a,b,0) for a,b in zip(q,h)],.013,0)
    for s in (1,-1): S.cyl(c+V(s*.38,0,0),c+V(s*.425,0,0),.13,2,.01); S.cyl(c+V(s*.37,0,0),c+V(s*.46,0,0),.028,0)
    S.key(c+V(.42,0,0),c-V(.42,0,0))
def bench(S,z0=-.62,z1=.42,y=.45,x=0,w=.145):
    m=(z0+z1)/2; S.box((x,y-.035,m),(w,.035,(z1-z0)/2),r=.025,m=2); S.box((x,y-.085,m),(.03,.018,(z1-z0)/2-.06),m=3)
    for z in (z0+.14,z1-.14): S.box((x,(y-.09)/2,z),(.022,(y-.09)/2,.022),m=3); S.box((x,.02,z),(.21,.02,.026),m=3)
    S.key((x,y,z0+.05),(x,y,z1-.05))
def incline(S,P,lean,seat=True,length=.42,off=.128,front=False):
    R=frame(lean); P=np.asarray(P,float); s=1 if front else -1
    c=P+R@V(0,.30,s*off); c2=c+R@V(0,0,s*.03); S.box(c2,(.145,length,.032),R,.025,2)
    b=c2+R@V(0,-length+.05,s*.03); t=c2+R@V(0,length*.55,s*.045)
    if seat: S.box((0,P[1]-.128,P[2]+.10),(.16,.03,.17),r=.025,m=2)
    zb=P[2]+.05; S.box((0,(P[1]-.16)/2,zb),(.025,(P[1]-.16)/2,.025),m=3); S.cyl(t,V(0,.03,t[2]+s*.02*0),.022,3); S.box((0,.02,(zb+t[2])/2),(.03,.02,abs(zb-t[2])/2+.12),m=3)
    for z in (zb,t[2]): S.box((0,.02,z),(.24,.02,.028),m=3)
def seat(S,P,back=True,lean=0,h=None,w=.17):
    P=np.asarray(P,float); y=P[1]-.115; S.box((0,y-.03,P[2]+.06),(w,.03,.19),r=.025,m=2); S.box((0,(y-.06)/2,P[2]+.05),(.035,(y-.06)/2,.035),m=3); S.box((0,.02,P[2]+.05),(.26,.02,.20),r=.015,m=3)
    if back: R=frame(lean); S.box(P+R@V(0,.36,-.150),(.145,.30,.03),R,.025,2); S.box(P+R@V(0,.10,-.20),(.03,.34,.02),R,.01,3)
def column(S,x,z,h=2.15,ax='z',stack=True):
    S.box((x,h/2,z),(.045,h/2,.045),r=.01,m=3); S.box((x,.025,z),(.24,.025,.24),r=.012,m=3)
    if stack:
        dx=.16 if ax=='z' else 0; dz=0 if ax=='z' else -.16
        for i in range(9): S.box((x+dx,.14+i*.062,z+dz),(.095 if ax=='z' else .055,.027,.055 if ax=='z' else .095),r=.006,m=2)
        S.cyl((x+dx,.6,z+dz),(x+dx,h-.03,z+dz),.008,0)
        S.box((x+dx/2,h-.02,z+dz/2),(.13 if ax=='z' else .05,.025,.05 if ax=='z' else .13),m=3)
def pulley(S,p,ax=(1,0,0)):
    p=np.asarray(p,float); ax=n(ax); S.cyl(p-ax*.014,p+ax*.014,.045,0,.006); S.cyl(p-ax*.022,p+ax*.022,.02,1)
def cable(S,a,b,r=.0045): S.cyl(a,b,r,4,.002)
def handle(S,c,ax): c=np.asarray(c,float); S.cyl(c-n(ax)*.065,c+n(ax)*.065,.016,0,.006)
def dgrip(S,c,frm,ax):
    c=np.asarray(c,float); d=n(np.asarray(frm,float)-c); handle(S,c,ax); a=n(ax); k=c+d*.13
    for s in (1,-1): S.cyl(c+a*s*.058,k,.006,0,.002)
    cable(S,k,frm)
def rope(S,hs,frm,ext=.05):
    m=(hs[0]+hs[1])/2; d=n(np.asarray(frm,float)-m); w=np.linalg.norm(hs[0]-hs[1]); k=m+d*max(.10,w*.45)
    for h in hs: q=n(h-k); S.path([k,h+q*ext],.013,4); S.cyl(h+q*ext,h+q*(ext+.04),.022,1,.01)
    cable(S,k,frm); S.cyl(k-d*.015,k+d*.03,.014,0)
def band(S,ps,r=.009): S.path([np.asarray(p,float) for p in ps],r,4)
def smith(S,z,x=.60):
    for s in (1,-1): S.cyl((s*x,0,z-.055),(s*x,2.2,z-.055),.022,0); S.box((s*x,.02,z),(.03,.02,.36),m=3); S.box((s*x,1.1,z-.16),(.03,1.1,.03),m=3)
    S.box((0,2.18,z-.16),(x,.03,.03),m=3)
def smithbar(S,c): bar(S,c); [S.box((s*.60,c[1],c[2]-.03),(.028,.05,.05),m=1) for s in (1,-1)]
def post(S,x,z,h=2.1): S.box((x,h/2,z),(.05,h/2,.05),r=.01,m=3); S.box((x,.02,z),(.2,.02,.2),m=3)
def box(S,c,h): S.box(c,h,r=.018,m=2)
# --- houdingen ---
REG={}
def ex(ids,yaw,pitch=9,**k):
    def d(f):
        for i in ids.split(): REG[i]=(f,yaw,pitch,k)
        return f
    return d
def mid(h): return (h[0]+h[1])/2
SUP=dict(lean=-90,foot=(.27,.085,.62),knee=(.15,1,.6),toe=(.3,0,1))
def weights(S,i,J,t,ax=(1,0,0)):
    g=J['g']
    if 'dumbbell' in i or i in('schuin-dumbbell','floor-press','smal-dumbbell'): [db(S,h,a) for h,a in zip(g,both(ax))]
    elif 'smith' in i: smithbar(S,mid(g))
    else: bar(S,mid(g))
@ex('bankdrukken bankdrukken-dumbbell bankdrukken-smith smal-bankdrukken smal-dumbbell',52,16)
def f(S,t,a,i):
    d='dumbbell' in i; sm=i.startswith('smal'); w=(.13 if d else .19) if sm else (.42 if d else .40); w2=(.13 if d else .19) if sm else (.22 if d else .38)
    J=man(S,a,(0,.56,.25),hand=L((w,.715,-.08),(w2,1.135,-.17),t),elb=(.15,-1,.7) if sm else (.8,-1,.35),head=-90,**SUP); bench(S); weights(S,i,J,t,(0,0,1) if sm else (1,0,.15))
    if 'smith' in i: smith(S,-.12)
@ex('floor-press',68,18)
def f(S,t,a,i):
    J=man(S,a,(0,.115,.25),lean=-90,hand=L((.42,.42,-.12),(.22,.70,-.18),t),elb=(.8,-1,.4),head=-90,foot=(.17,.085,.68),knee=(.1,1,.2)); weights(S,i,J,t,(1,0,.15))
@ex('schuin-bankdrukken schuin-dumbbell schuin-smith',50,12)
def f(S,t,a,i):
    d='dumb' in i; P=(0,.60,.16); J=man(S,a,P,lean=-58,hand=L((.42 if d else .40,.98,.06),(.22 if d else .38,1.43,-.13),t),elb=(.8,-1,.2),head=-52,foot=(.27,.085,.56),knee=(.2,1,.6)); incline(S,P,-58); weights(S,i,J,t,(1,0,.15))
    if 'smith' in i: smith(S,-.06)
@ex('chest-press',48,9)
def f(S,t,a,i):
    P=(0,.58,0); J=man(S,a,P,lean=-8,hand=L((.36,.94,.20),(.26,.96,.55),t),elb=(1,-.25,-.4),foot=(.2,.085,.42),knee=(.1,1,1)); seat(S,P,lean=-8)
    for h,s in zip(J['g'],(1,-1)): handle(S,h,(0,1,0)); S.path([h+V(0,.07,0),h+V(s*.10,.10,-.02),V(s*.44,1.10,-.15),V(s*.44,1.75,-.32)],.022,3); S.path([h-V(0,.07,0),h+V(s*.10,.0,-.02),h+V(s*.10,.10,-.02)],.014,3)
    S.box((0,1.78,-.32),(.48,.03,.03),m=3); column(S,0,-.38,1.8)
def stand(S,a,**k): 
    q=dict(P=(0,.955,0)); q.update(k); P=q.pop('P'); return man(S,a,P,**q)
SPLIT=dict(P=(0,.93,-.02),foot=[(.11,.085,.20),(-.13,.10,-.25)],toe=[(.1,0,1),(-.15,-.1,1)],knee=[(.1,0,1),(-.1,0,1)])
@ex('kabel-borstdruk band-borstdruk',42,8)
def f(S,t,a,i):
    J=stand(S,a,lean=8,hand=L((.40,1.30,.17),(.13,1.33,.62),t),elb=(1,-.15,-.5),**SPLIT)
    if i[0]=='k':
        for h,s in zip(J['g'],(1,-1)): column(S,s*.78,-.55,ax='x' if 0 else 'z'); p=V(s*.78,1.32,-.48); pulley(S,p); dgrip(S,h,p,(0,1,0)); S.key(V(s*.72,1.6,-.5))
    else: C=J['C'];Rc=J['Rc']; band(S,[J['g'][0],C+Rc@V(.215,.29,.0),C+Rc@V(.12,.29,-.125),C+Rc@V(-.12,.29,-.125),C+Rc@V(-.215,.29,.0),J['g'][1]])
def plank(S,a,ank,shy,hand,elb,ang=None,**k):
    A=V(*ank); s=math.degrees(math.asin((shy-A[1])/1.34)); d=V(0,math.sin(math.radians(s)),math.cos(math.radians(s))); P=A*V(0,1,1)+d*.885
    q=dict(foot=ank,knee=(0,-1,.1),toe=(0,-1,.12),sole=(0,.12,1),openh=(0,0,1),head=82-s); q.update(k); return man(S,a,P,lean=90-s,hand=hand,elb=elb,**q)
@ex('opdrukken smal-opdrukken opdrukken-voeten-hoog opdrukken-handen-hoog triceps-extensie-lichaam',62,10)
def f(S,t,a,i):
    sm=i.startswith('smal'); y=0; ank=(.08,.15,-.65); hz=.62; top=.60
    if 'voeten' in i: ank=(.08,.60,-.65); box(S,(0,.225,-.82),(.26,.225,.22)); hz=.60
    if 'handen' in i or 'triceps' in i: y=.46; ank=(.08,.15,-.81); box(S,(0,.215+0,.78),(.34,.215,.22)); hz=.62; S.key((0,.43,.9))
    hand=(.13 if sm else .27,y-.035,hz-(.02 if y else 0)); hi=y+(.49 if y else top); lo=y+.26
    if 'triceps' in i: hand=(.15,y-.035,.64); lo=y+.20
    J=plank(S,a,ank,L(lo,hi,t) if not('opdr' in i) else L(hi,lo,t) if 0 else L(lo,hi,t),hand,(.12,.25,-1) if (sm or 'tric' in i) else (1,.3,-.7))
@ex('pec-deck',28,10)
def f(S,t,a,i):
    P=(0,.58,0); J=man(S,a,P,lean=-4,hand=L((.66,1.03,.20),(.09,1.03,.52),t),elb=(.6,-.5,-.6),foot=(.2,.085,.42),knee=(.1,1,1)); seat(S,P,lean=-4)
    for h,s in zip(J['g'],(1,-1)): handle(S,h,(0,1,0)); S.path([h+V(0,.10,0),h+V(0,.50,0),V(s*.16,1.62,-.22)],.02,3); S.cyl(h-V(0,.06,0),h+V(0,.12,0),.02,1)
    column(S,0,-.36,1.9); S.box((0,1.62,-.24),(.20,.03,.10),m=3)
@ex('kabel-crossover band-fly',28,8)
def f(S,t,a,i):
    k=i[0]=='k'; J=stand(S,a,lean=12,hand=L((.70,1.36 if k else 1.30,.12),(.07,.92 if k else 1.26,.52 if k else .60),t),elb=(.6,-.3,-1) if k else (.5,-.6,-.7),**SPLIT)
    for h,s in zip(J['g'],(1,-1)):
        if k: column(S,s*1.15,-.22); p=V(s*1.10,2.02,-.2); pulley(S,p); dgrip(S,h,p,(0,.5,1)); S.key(V(s*.85,1.7,-.1))
        else: post(S,s*.55,-.75); band(S,[h,V(s*.55,1.32,-.70)]); S.key(V(s*.55,1.4,-.7))
@ex('dumbbell-fly',40,20)
def f(S,t,a,i): J=man(S,a,(0,.56,.25),hand=L((.70,.62,-.17),(.09,1.12,-.17),t),elb=(.3,-1,.2),head=-90,**SUP); bench(S); [db(S,h,(0,0,1)) for h in J['g']]
@ex('dips-borst dips-triceps',50,6)
def f(S,t,a,i):
    b=i=='dips-borst'; y=L(.98,1.29,t); ln=(L(32,20,t) if b else L(10,2,t)); z=(-.10 if b else .0)
    J=man(S,a,(0,y,z-.02),lean=float(ln),hand=(.30 if b else .27,1.15,.10 if b else .02),elb=(.45 if b else .1,.2,-1),foot=(.06,y-.74,-.34+z),knee=(.05,-.2,1),toe=(.05,-1,-.35),sole=(0,-.3,1))
    for s in (1,-1): q=.30 if b else .27; S.cyl((s*q,1.15,-.42),(s*q,1.15,.38),.020,0); [S.box((s*(q+.03),.575,z2),(.025,.56,.025),m=3) for z2 in (-.38,)]; S.box((s*(q+.03),.02,-.2),(.03,.02,.35),m=3); S.key((s*q,1.15,.36),(s*q,1.15,-.40))
    S.box((0,.9,-.44),(.33,.03,.025),m=3)
BENT=dict(P=(0,.87,-.20),lean=62,chest=60,head=38,foot=(.14,.085,0),knee=(.1,0,1))
@ex('barbell-row smith-row dumbbell-row-dubbel',118,10)
def f(S,t,a,i):
    J=man(S,a,hand=L((.25,.49,.24),(.25,.80,.06),t),elb=(.35,1,-.8),**BENT)
    if 'dumb' in i: [db(S,h,(.25,0,1)) for h in both(J['g'][0])]
    else: (smithbar if 'smith' in i else bar)(S,mid(J['g']))
    if 'smith' in i: smith(S,.15)
def cabrow(S,J,pul): pulley(S,pul)
@ex('seated-row band-row',122,10)
def f(S,t,a,i):
    k=i[0]=='s'; y=.50 if k else .12; P=(0,y+.02,-.05)
    if k: J=man(S,a,P,lean=float(L(14,-4,t)),hand=L((.07,.80,.64),(.09,.73,.20),t),elb=(.25,-.4,-1),foot=(.13,.36,.70),knee=(.1,1,.3),toe=(0,1,.35),sole=(0,.35,-1)); S.box((0,.355,0),(.16,.03,.42),r=.025,m=2); S.box((0,.17,-.1),(.03,.16,.03),m=3); S.box((0,.02,.2),(.05,.02,.75),m=3); S.key((0,.03,-.4),(0,.1,.9)); S.box((0,.40,.82),(.24,.13,.015),frame(-20),m=3); column(S,0,1.15); p=V(0,.66,1.08); pulley(S,p); g=J['g']; [handle(S,h,(0,1,0)) for h in g]; c=mid(g)+V(0,0,.13); [S.cyl(h+V(0,q,0),c,.007,0,.002) for h in g for q in (.055,-.055)]; cable(S,c,p)
    else: J=man(S,a,P,lean=float(L(12,-6,t)),hand=L((.10,.36,.46),(.16,.34,.12),t),elb=(.3,-.2,-1),foot=(.09,.13,.76),knee=(.05,1,.2),toe=(0,1,.15),sole=(0,.15,-1)); g=J['g']; band(S,[g[0],V(.09,.12,.87),V(-.09,.12,.87),g[1]])
@ex('dumbbell-row',-122,14)
def f(S,t,a,i):
    J=man(S,a,(0,.925,-.26),lean=74,chest=74,head=50,hand=[(.17,.41,.26),L((-.22,.46,.22),(-.24,.86,-.05),t)],elb=[(.3,0,-1),(-.15,1,-.5)],openh=[(0,0,1),0],foot=[(.10,.53,-.66),(-.24,.085,-.22)],knee=[(0,-1,.3),(-.1,0,1)],toe=[(0,-.2,-1),(-.2,0,1)],sole=[(0,-1,0),(0,1,0)]); bench(S,-.78,.46,x=.14); db(S,J['g'][1],(0,0,1))
@ex('borststeun-row spider-curl',120,10)
def f(S,t,a,i):
    P=V(0,.83,-.22); r='row' in i; 
    if r: h=dict(hand=L((.24,.68,.24),(.27,.98,-.02),t),elb=(.4,1,-.8))
    else: h=dict(hand=lerpfk(FK((0,-1,.05),(0,-1,.12)),FK((0,-1,.05),(-.1,.62,.62)),t))
    J=man(S,a,P,lean=42,chest=44,head=30,foot=(.18,.13,-.66),knee=(.1,-.2,1),toe=(.1,-.45,1),**h); R=frame(43); c=P+R@V(0,.26,.155); S.box(c,(.13 if r else .12,.34,.03),R,.025,2); S.box((0,.35,.12),(.025,.36,.025),m=3); S.box((0,.02,.05),(.03,.02,.45),m=3); S.box((0,.02,.42),(.24,.02,.03),m=3); S.box((0,.02,-.36),(.24,.02,.03),m=3); S.box(P+R@V(0,-.02,.20)+V(0,-.10,.10),(.025,.2,.02),frame(60),m=3)
    if r: [db(S,q,(.15,0,1)) for q in both(J['g'][0])]
    else: ez(S,mid(J['g']))
REG['spider-curl']=(REG['spider-curl'][0],62,8,{})
@ex('kettlebell-row',-122,10)
def f(S,t,a,i): J=man(S,a,(0,.86,-.12),lean=55,chest=55,head=36,hand=[(.17,.66,.24),L((-.22,.52,.26),(-.24,.86,.02),t)],elb=[(1,.4,-.4),(-.2,1,-.7)],openh=[(0,-.6,.8),0],foot=[(.13,.085,.26),(-.16,.10,-.38)],knee=(.1,0,1),toe=[(.1,0,1),(-.3,-.1,1)]); kb(S,J['g'][1],(0,-1,0),(0,0,1))
@ex('inverted-row',66,10)
def f(S,t,a,i):
    sy=float(L(.40,.72,t)); A=V(0,.09,.80); s=math.asin((sy-A[1])/1.34); d=V(0,math.sin(s),-math.cos(s)); P=A+d*.885; Z=(P+d*.455)[2]
    J=man(S,a,P,lean=-(90-math.degrees(s)),hand=(.30,.99,-.40),elb=(.7,-1,.3),foot=(.09,.09,.80),knee=(0,1,.1),toe=(.05,1,.3),sole=(0,.3,-1)); bar(S,(0,.99,-.40),plates=False,half=.72)
    for q in (1,-1): S.box((q*.62,.95,-.48),(.03,.95,.03),m=3); S.box((q*.62,.02,-.40),(.03,.02,.34),m=3); S.box((q*.62,.985,-.42),(.025,.02,.05),m=0); S.key((q*.6,1.1,-.45))
@ex('handdoek-row',118,8)
def f(S,t,a,i):
    g=float(L(30,14,t)); d=V(0,math.cos(math.radians(g)),-math.sin(math.radians(g))); A=V(0,.085,.20); P=A+d*.875; an=V(0,1.08,.62)
    J=man(S,a,P,lean=-g,head=-g*.5,hand=L((.09,1.12,.30),(.13,1.14,.21),t) if 0 else (.09 if t<.5 else .14,1.12,.27 if t<.5 else .24),elb=(.4,-.5,-1),foot=(.13,.085,.24),knee=(0,0,1)); S.box((0,1.05,.66),(.42,1.05,.02),r=.01,m=2)
    for s,h in zip((1,-1),J['g']): S.cyl((s*.05,1.08,.58),(s*.05,1.08,.64),.015,0); band(S,[h-V(0,.07,0),h+V(0,.03,.02),V(s*.05,1.08,.60)],.017); 
    S.key((.3,1.4,.6),(-.3,.8,.6))
def pullbar(S,y=2.25,w=.62):
    S.cyl((-w,y,0),(w,y,0),.017,0)
    for s in (1,-1): S.box((s*w,y/2,-.05),(.03,y/2,.03),m=3); S.key((s*.42,y+.03,0))
@ex('optrekken chin-up',152,2)
def f(S,t,a,i):
    c=i[0]=='c'; y=float(L(1.15,1.56,t)); J=man(S,a,(0,y,-.10*t-.02),lean=float(L(0,-14,t)),chest=float(L(0,-18,t)),head=float(L(0,-10,t)),hand=(.19 if c else .37,2.25,0),elb=(.2,-1,.35) if c else (.6,-1,-.25),foot=(.07,y-.78,-.30),knee=(.05,-.2,1),toe=(0,-1,-.4),sole=(0,-.3,1)); pullbar(S)
REG['chin-up']=(REG['chin-up'][0],140,2,{})
@ex('lat-pulldown lat-pulldown-smal',146,8)
def f(S,t,a,i):
    sm='smal' in i; P=(0,.58,0); w=.10 if sm else .43; J=man(S,a,P,lean=float(L(-4,-14,t)),hand=L((w,1.64,.17),(w,1.17,.18),t),elb=(.2,-1,.1) if sm else (.5,-1,-.15),foot=(.18,.085,.40),knee=(.1,1,1)); seat(S,P,back=False); S.cyl((-.24,.735,.30),(.24,.735,.30),.05,2,.03); column(S,0,.62,2.35); S.box((0,.735,.46),(.03,.03,.16),m=3); S.box((0,2.33,.38),(.04,.03,.26),m=3); p=V(0,2.27,.17); pulley(S,p)
    h=mid(J['g'])
    if sm: [handle(S,q,(0,0,1)) for q in J['g']]; [S.cyl(q,h+V(0,.11,0),.008,0) for q in J['g']]; cable(S,h+V(0,.11,0),p)
    else: S.path([h+V(-.60,-.07,0),h+V(-.40,0,0),h+V(.40,0,0),h+V(.60,-.07,0)],.015,0); cable(S,h,p); S.key(h+V(.6,-.05,0),h-V(.6,.05,0))
@ex('kabel-pulldown band-pulldown',138,8)
def f(S,t,a,i):
    k=i[0]=='k'; P=(0,.56,0); base=dict(foot=[(.12,.085,.40),(-.12,.10,-.40)],knee=[(0,1,1),(-.05,-1,.5)],toe=[(0,0,1),(0,-.6,-1)],sole=[(0,1,0),(0,-.6,.6)])
    if k: J=man(S,a,P,hand=[(.24,.62,.36),L((-.20,1.60,.24),(-.24,1.10,.16),t)],elb=[(.6,0,-1),(-.4,-1,-.2)],openh=[(0,-.3,1),0],**base); column(S,0,.95); p=V(0,2.02,.88); pulley(S,p); dgrip(S,J['g'][1],p,(0,0,1))
    else: J=man(S,a,P,hand=L((.24,1.58,.30),(.30,1.04,.20),t),elb=(.5,-1,-.2),**base); post(S,0,.85); p=V(0,2.0,.80); [band(S,[h,p]) for h in J['g']]
@ex('pullover-kabel',118,8)
def f(S,t,a,i): J=stand(S,a,P=(0,.93,-.10),lean=24,chest=24,head=14,hand=L((.20,1.56,.62),(.20,.80,.26),t),elb=(.6,.1,-.4)); column(S,0,1.15,2.25); p=V(0,2.08,1.08); pulley(S,p); h=mid(J['g']); S.cyl(h-V(.30,0,0),h+V(.30,0,0),.015,0); cable(S,h,p)
@ex('pullover-dumbbell',72,14)
def f(S,t,a,i): J=man(S,a,(0,.56,.25),hand=L((.045,.70,-.80),(.045,1.12,-.24),t),elb=(1,.2,.2) if 0 else (.5,.4,-.6),head=-90,**SUP); bench(S); h=mid(J['g']); db(S,h-V(0,.03,0)*t,n(L((0,.35,1),(0,1,0),t)),1.25)
PRONE=dict(foot=(.10,.075,-.88),knee=(0,-1,0),toe=(.05,-.05,-1),sole=(0,-1,.05))
@ex('sneeuwengel',138,26)
def f(S,t,a,i): man(S,a,(0,.115,0),lean=90,chest=76,head=66,hand=L((.42,.20,1.12),(.36,.22,-.08),t) if t in(0,1) else 0,elb=(1,.2,0),openh=tuple(n(L((.2,.1,1),(.15,.05,-1),t))),**PRONE)
@ex('rugstrekker',68,12)
def f(S,t,a,i):
    q=dict(PRONE); q.update(foot=L((.10,.075,-.88),(.12,.36,-.84),t)); man(S,a,(0,.115,0),lean=90,chest=float(L(88,62,t)),head=float(L(84,58,t)),hand=L((.20,.05,1.02),(.24,.62,.92),t),elb=(1,0,0),openh=(0,.2,1),**q)
@ex('shrug-dumbbell shrug-stang',150,8)
def f(S,t,a,i):
    s='stang' in i; J=stand(S,a,hand=L((.25,.80,.13 if s else .02),(.25,.865,.13 if s else .02),t),shrug=float(t)*1.5,head=4); bar(S,mid(J['g'])) if s else [db(S,h,(0,0,1)) for h in J['g']]
@ex('overhead-press schouderdruk-staand-db arnold-press kettlebell-press band-schouderdruk',32,4)
def f(S,t,a,i):
    d='db' in i or 'arnold' in i; top=(.24,2.02,.02)
    if i[0]=='k': J=stand(S,a,hand=[L((.20,1.44,.17),(.20,2.02,.02),t),(-.34,.94,.04)],elb=[(.35,-1,.2),(-1,.1,-.4)],openh=0); h=J['g'][0]; kb(S,h,n(L((.6,-.1,.6),(.35,-.25,-.9),t)),(1,0,0) if t<.5 else (1,0,.3)); return
    st=(.13,1.44,.25) if 'arn' in i else (.33,1.50,.08) if d else (.27,1.47,.19)
    J=stand(S,a,hand=L(st,top if d else (.28,2.03,.03),t),elb=(.1,-1,.6) if 'arn' in i and t<.5 else (.5,-1,.1))
    if d: [db(S,h,(1,0,.1)) for h in J['g']]
    elif 'band' in i: [band(S,[h,V(s*.21,1.0,.12) if t<.5 else V(s*.25,1.2,.10),V(s*.13,.03,.05)]) for h,s in zip(J['g'],(1,-1))]; band(S,[V(.13,.02,.05),V(-.13,.02,.05)])
    else: bar(S,mid(J['g']))
@ex('schouderdruk-dumbbell shoulder-press schouderdruk-smith',34,6)
def f(S,t,a,i):
    P=(0,.58,0); J=man(S,a,P,lean=-7,hand=L((.36,1.13,.06),(.25,1.63,.0),t) if 'smith' not in i else L((.32,1.10,.18),(.32,1.62,.12),t),elb=(.6,-1,.1),foot=(.22,.085,.42),knee=(.1,1,1)); seat(S,P,lean=-7)
    if 'dumb' in i: [db(S,h,(1,0,.1)) for h in J['g']]
    elif 'smith' in i: smith(S,.15); smithbar(S,mid(J['g']))
    else:
        column(S,0,-.42,1.85)
        for h,s in zip(J['g'],(1,-1)): handle(S,h,(1,0,0)); S.path([h+V(s*.07,0,0),h+V(s*.13,0,-.05),V(s*.40,1.05,-.36)],.022,3)
        S.box((0,1.05,-.38),(.42,.035,.035),m=3)
@ex('pike-push-up',66,8)
def f(S,t,a,i): man(S,a,L((0,.80,.02),(0,.93,-.02),t),lean=float(L(128,142,t)),chest=float(L(134,142,t)),head=float(L(122,140,t)),hand=(.25,-.035,.50),elb=(.8,.4,-.8),openh=(0,0,1),foot=(.09,.15,-.42),knee=(0,-.2,1),toe=(0,-1,.2),sole=(0,.2,1))
@ex('zijwaarts-dumbbell zijwaarts-band',24,6)
def f(S,t,a,i):
    J=stand(S,a,hand=L((.27,.81,.05),(.76,1.41,.10),t),elb=(.2,.2,-1))
    if 'dumb' in i: [db(S,h,(0,0,1)) for h in J['g']]
    else: [band(S,[h,V(s*.13,.03,.05)]) for h,s in zip(J['g'],(1,-1))]; band(S,[V(.13,.02,.05),V(-.13,.02,.05)])
@ex('zijwaarts-kabel',22,6)
def f(S,t,a,i): J=stand(S,a,hand=[L((.16,.80,-.12),(.76,1.41,.08),t),(-.34,.94,.04)],elb=[(.2,.2,-1),(-1,.1,-.4)]); column(S,-.95,-.12); p=V(-.88,.20,-.12); pulley(S,p,(0,0,1)); dgrip(S,J['g'][0],p,(0,0,1)); S.key(p,V(-.95,.9,-.1))
@ex('zijplank-heffen zijplank',12,8)
def f(S,t,a,i):
    h='heffen' in i; sy=.70 if h else .40; hip=1 if h else t; A=V(-.72,.10,0); s=math.asin((sy-.16-A[1])/1.33); d=V(math.cos(s),math.sin(s),0); P=A+d*.885-Y*(.13*(1-hip)); r=-(90-math.degrees(s))
    if h: hd=[(.60,-.035,.02),L((.02,.72,.10),(.52,1.40,.02),t)]; e=[(-.2,0,-1),(.2,0,-1)]; o=[(0,0,1),(0,1,0) if t>.5 else (-1,.1,0)]
    else: hd=[(.56,.045,.30),tuple(P+V(.05,.20,.04))]; e=[(-.1,-1,-.4),(.2,1,-.5)]; o=[0,(-1,-.35,.1)]
    rr=r+(0 if hip else 0); man(S,a,P,roll=r+(1-hip)*8,rollc=r-(1-hip)*10,head=0,hand=hd,elb=e,openh=o,foot=[(-.74,.075,.03),(-.72,.165,-.01)],knee=(0,0,1) if 0 else [(0,0,1),(0,0,1)],toe=[(-.1,0,1),(-.1,0,1)],sole=[(.95,.2,0),(.95,.2,0)])
@ex('face-pull',150,8)
def f(S,t,a,i): J=stand(S,a,lean=-3,hand=L((.05,1.50,.60),(.25,1.60,.13),t),elb=(1,.12,-.3) if t>.5 else (1,-.2,0),**{**SPLIT,'P':(0,.94,-.02)}); column(S,0,1.2); p=V(0,1.56,1.12); pulley(S,p); rope(S,J['g'],p,.02)
@ex('reverse-pec-deck',152,10)
def f(S,t,a,i):
    P=(0,.58,0); J=man(S,a,P,lean=6,head=4,hand=L((.12,1.03,.60),(.72,1.03,.03),t),elb=(.5,-.6,-.4) if t<.5 else (.1,-.5,-1),foot=(.24,.085,.36),knee=(.5,1,1)); seat(S,P,back=False); S.box((0,1.00,.21),(.13,.20,.03),frame(6),.025,2); column(S,0,.62,1.9); S.box((0,.95,.42),(.03,.03,.18),m=3)
    for h,s in zip(J['g'],(1,-1)): handle(S,h,(0,1,0)); S.path([h+V(0,.07,0),h+V(0,.60,0),V(s*.14,1.72,.42)],.018,3)
@ex('reverse-fly',150,14)
def f(S,t,a,i): J=man(S,a,hand=L((.10,.52,.26),(.70,1.02,.22),t),elb=(.6,.4,-.6),**{**BENT,'lean':68,'chest':66}); [db(S,h,(0,0,1) if t<.5 else (.1,0,1)) for h in J['g']]
@ex('band-pull-apart',152,8)
def f(S,t,a,i): J=stand(S,a,hand=L((.24,1.40,.58),(.74,1.40,.14),t),elb=(.2,-.3,-1)); band(S,[J['g'][0],(0,1.38,.58) if t<.5 else (0,1.34,.24),J['g'][1]],.012)
@ex('ytw',142,24)
def f(S,t,a,i): man(S,a,(0,.115,0),lean=90,chest=float(L(87,76,t)),head=float(L(86,70,t)),hand=L((.50,.06,1.04),(.52,.46,1.0),t),elb=(1,.2,0),openh=(.35,.1,1),**PRONE)
@ex('voorwaarts-heffen voorwaarts-kabel',56,6)
def f(S,t,a,i):
    k='kabel' in i; J=stand(S,a,hand=[L((.23,.81,.13 if not k else .0),(.19,1.42,.60),t),(-.23,.81,.13) if not k else (-.34,.94,.04)] if k else L((.23,.81,.13),(.19,1.42,.60),t),elb=(.6,.1,-.6) if not k else [(.6,.1,-.6),(-1,.1,-.4)])
    if k: column(S,.12,-.85); p=V(.12,.18,-.78); pulley(S,p); h=J['g'][0]; dgrip(S,h,p if t<.5 else V(.27,.80,.10) if 0 else p,(1,0,0))
    else: [db(S,h,(1,0,0)) for h in J['g']]
CU=(FK((.10,-1,.02),(.08,-1,.12)),FK((.08,-1,.10),(-.02,.86,.52)))
@ex('barbell-curl ez-curl dumbbell-curl hamercurl kabel-curl band-curl hamercurl-kabel',42,6)
def f(S,t,a,i):
    J=stand(S,a,hand=lerpfk(*CU,t) if t in (0,1) else 0,elb=(.1,0,-1)); g=J['g']; m=mid(g)
    if i=='barbell-curl': bar(S,m,r=.16)
    elif i=='ez-curl': ez(S,m)
    elif i=='dumbbell-curl': [db(S,h,(1,0,0)) for h in g]
    elif i=='hamercurl': [db(S,h,(0,.2,1) if t<.5 else (0,.9,-.5)) for h in g]
    elif i=='band-curl': [band(S,[h,V(s*.13,.03,.05)]) for h,s in zip(g,(1,-1))]; band(S,[V(.13,.02,.05),V(-.13,.02,.05)])
    else:
        column(S,0,.95); p=V(0,.18,.88); pulley(S,p)
        if 'hamer' in i: rope(S,[V(.10,*g[0][1:]),V(-.10,*g[1][1:])] if 0 else g,p,.03)
        else: S.cyl(m-V(.32,0,0),m+V(.32,0,0),.015,0); cable(S,m,p)
REG['kabel-curl']=(REG['kabel-curl'][0],62,6,{}); REG['hamercurl-kabel']=(REG['kabel-curl'][0],62,6,{}); REG['hamercurl']=(REG['kabel-curl'][0],52,6,{})
@ex('handdoek-curl handdoek-houden',46,6)
def f(S,t,a,i):
    hold='houden' in i; u=t if not hold else 1; fy=float(L(.36,.62,u)) if not hold else float(L(.40,.50,t)); fa=n(L((.0,-.75,.65),(0,.35,.93),u)) if not hold else n(L((0,-.4,.9),(0,.03,1),t)); 
    J=stand(S,a,P=(-.03,.955,0),lean=-2,hand=[FK((.04,-1,.10),fa),(-.36,.94,.04)],elb=[(0,0,-1),(-1,.1,-.4)],foot=[(.12,fy,.46),(-.10,.085,0)],knee=(.1,.5,1),toe=[(.05,.12,1),(-.2,0,1)]); h=J['g'][0]; q=V(.12,fy-.085,.53); band(S,[h+V(.03,.05,0),h+V(.03,0,0),q+V(.055,.0,0)],.014); band(S,[h+V(-.03,.05,0),h+V(-.03,0,0),q+V(-.055,0,0),q+V(.055,0,0)],.014)
@ex('incline-curl',52,8)
def f(S,t,a,i): P=(0,.60,.10); J=man(S,a,P,lean=-32,head=-24,hand=lerpfk(FK((.12,-1,-.12),(.06,-1,.0)),FK((.12,-1,-.05),(0,.80,.60)),t),elb=(0,0,-1),foot=(.24,.085,.52),knee=(.1,1,1)); incline(S,P,-32); [db(S,h,(1,0,0)) for h in J['g']]
@ex('bayesian-curl',54,6)
def f(S,t,a,i): J=stand(S,a,lean=6,hand=[lerpfk(FK((.10,-1,-.55),(.05,-.9,-.45)),FK((.08,-1,-.25),(0,.75,.66)),t),(-.36,.93,.04)],elb=[(0,0,-1),(-1,.1,-.4)],**SPLIT); column(S,.22,-1.0); p=V(.22,.18,-.93); pulley(S,p); dgrip(S,J['g'][0],p,(1,0,0))
@ex('concentratiecurl',40,10)
def f(S,t,a,i): J=man(S,a,(0,.56,-.05),lean=36,chest=44,head=34,hand=[(.34,.60,.36),lerpfk(FK((-.02,-1,.22),(.05,-1,.10)),FK((-.02,-1,.22),(.42,.80,.42)),t)],elb=[(1,.4,-.4),(0,-.2,-1)],openh=[(0,-.6,.6),0],foot=(.36,.085,.38),knee=(.7,1,1)); bench(S,-.35,.17,w=.30); db(S,J['g'][1],(1,0,0))
@ex('pushdown-touw pushdown-stang band-pushdown',58,6)
def f(S,t,a,i): 
    J=stand(S,a,P=(0,.945,-.02),lean=8,hand=lerpfk(FK((.06,-1,.12),(-.12,.45,.95)),FK((.08,-1,.02),(-.03,-1,.22) if 'touw' not in i else (.12,-1,.20)),t),elb=(0,0,-1)); g=J['g']; m=mid(g); p=V(0,2.02,.62); 
    if i[0]=='b': post(S,0,.72); [band(S,[h,V(0,2.0,.67)]) for h in g]
    else:
        column(S,0,.72); pulley(S,p)
        if 'touw' in i: rope(S,g,p)
        else: S.cyl(m-V(.24,0,0),m+V(.24,0,0),.015,0); cable(S,m,p)
@ex('kickback-dumbbell',74,8)
def f(S,t,a,i): J=man(S,a,hand=lerpfk(FK((.08,-.32,-1),(.0,-1,.12)),FK((.08,-.28,-1),(.03,-.32,-1)),t),elb=(0,1,0),**BENT); [db(S,h,(0,.1,1) if t<.5 else (0,1,-.35)) for h in J['g']]
@ex('overhead-kabel overhead-dumbbell overhead-band',66,4)
def f(S,t,a,i):
    k='kabel' in i; J=stand(S,a,lean=14 if k else 0,chest=14 if k else -2,head=10 if k else 0,hand=lerpfk(FK((-.12,1,.30 if k else .18),(-.18,-.35,-.9)),FK((-.12,1,.42 if k else .06),(-.28 if not k else -.1,1,.50 if k else .02)),t),elb=(.2,.2,1),**(SPLIT if k else {})); g=J['g']; m=mid(g)
    if k: column(S,0,-1.0); p=V(0,1.05 if 0 else 1.35,-.93); pulley(S,p); rope(S,g,p,.03)
    elif 'dumb' in i: db(S,m-V(0,.05,0),(0,1,.15) if t>.5 else (0,1,-.25),1.2)
    else: [band(S,[h,V(s*.10,.98,-.17),V(s*.10,.03,-.04)]) for h,s in zip(g,(1,-1))]; band(S,[V(.1,.02,-.04),V(-.1,.02,-.04)])
@ex('bank-dips',56,10)
def f(S,t,a,i): man(S,a,L((0,.34,.11),(0,.57,.09),t),lean=float(L(6,-4,t)),hand=(.20,.415,-.11),elb=(.1,.2,-1),openh=(0,-.35,1),foot=(.11,.085,.80),knee=(.05,1,.3),toe=(.1,.35,1),sole=(0,1,-.35)); bench(S,-.36,-.05,w=.42)
@ex('skullcrusher liggende-extensie',62,14)
def f(S,t,a,i): J=man(S,a,(0,.56,.25),hand=lerpfk(FK((-.05,1,-.22),(-.06,-.22,-1)),FK((-.05,1,-.18),(-.05,1,-.05)),t),elb=(0,.3,1),head=-90,**SUP); bench(S); ez(S,mid(J['g'])) if i[0]=='s' else [db(S,h,(0,1,-.2) if t<.5 else (0,0,1)) for h in J['g']]
SQ=dict(foot=(.20,.085,0),toe=(.42,0,1),knee=(.55,0,1))
@ex('squat front-squat goblet-squat smith-squat squat-lichaam squat-band',48,7)
def f(S,t,a,i):
    fr=i in('front-squat','goblet-squat'); ln=float(L(4,26 if fr else 36,t)); P=L((0,.945,0),(0,.50,-.20 if fr else -.23),t); Rc=frame(ln); C=P+Rc@V(0,.10,0); q=dict(SQ)
    if i in('squat','smith-squat'): b=C+Rc@V(0,.395,-.125); J=man(S,a,P,lean=ln,head=ln*.45,hand=(.36,b[1]-.01,b[2]),elb=(.3,-1,-.5),**q); (smithbar if i[0:2]=='sm' else bar)(S,b); ('smith' in i) and smith(S,b[2])
    elif i=='front-squat': b=C+Rc@V(0,.385,.105); J=man(S,a,P,lean=ln,head=ln*.3,hand=(.27,b[1]+.01,b[2]+.02),elb=(.15,-.35,1),**q); bar(S,b)
    elif i=='goblet-squat': b=C+Rc@V(0,.24,.20); J=man(S,a,P,lean=ln,head=ln*.3,hand=(.055,b[1]+.02,b[2]),elb=(.45,-1,.1),**q); db(S,b-V(0,.04,0),(0,1,0),1.3)
    elif i=='squat-band': b=C+Rc@V(.23,.36,.12); J=man(S,a,P,lean=ln,head=ln*.4,hand=tuple(b),elb=(.3,-1,.1),**q); [band(S,[h,V(s*.21,.03,.05)]) for h,s in zip(J['g'],(1,-1))]; band(S,[V(.2,.02,.05),V(-.2,.02,.05)])
    else: J=man(S,a,P,lean=ln,head=ln*.4,hand=L((.20,1.06,.40),(.12,.93,.62),t) if 0 else L((.26,.85,.10),(.10,.88,.66),t),elb=(.6,-.6,-.2),openh=(0,-.5,.4) if t<.5 else (0,.05,1),**q)
@ex('leg-press calf-press',58,10)
def f(S,t,a,i):
    c=i[0]=='c'; P=V(0,.42,-.10); d=n(V(0,.64,.77)); hp=P+V(0,.02,.02); ln=-46; up=n(V(0,.77,-.64))
    r=.845 if c else float(L(.84,.50,t)); pl=hp+d*(r+.085)
    if c:
        p=float(L(-14,24,t)); ang=math.radians(p); tt=up*math.cos(ang)+d*math.sin(ang); so=-d*math.cos(ang)+up*math.sin(ang); bl=pl-up*.10+d*.0; A=bl+so*.080-tt*.085; pl=bl
    else: A=hp+d*r; tt=up; so=-d
    J=man(S,a,P,lean=ln,head=ln+22,hand=(.27,.40,.02),elb=(.6,.3,-1),foot=tuple(A+V(.13,0,0)),knee=(.12,1,-.8),toe=tuple(tt+V(.08,0,0)),sole=tuple(so)); R=np.stack([V(1,0,0),up,np.cross(V(1,0,0),up)],1); S.box(pl+d*.02+up*(.16 if c else .02),(.30,.20,.02),R,.01,3)
    Rb=frame(ln); S.box(P+Rb@V(0,.32,-.155),(.17,.36,.035),Rb,.025,2); S.box(P+V(0,-.135,.04),(.19,.035,.17),frame(-12),.025,2)
    for s in (1,-1): S.cyl(V(s*.30,.10,.20),V(s*.30,.10,.20)+d*1.55,.022,0); S.cyl(pl+d*.10+V(s*.32,-.0,0),pl+d*.10+V(s*.42,0,0),.19,2,.01); S.cyl(pl+d*.10+V(s*.28,0,0),pl+d*.10+V(s*.46,0,0),.022,0); handle(S,V(s*.27,.40,.02),(0,0,1)); S.box((s*.30,.06,.05),(.03,.03,.50),m=3); S.cyl(V(s*.30,.06,.95),V(s*.30,.10,.20)+d*1.0,.02,3); S.key(pl+d*.1+V(s*.44,.18,0),pl+d*.1+V(s*.44,0,.19),V(s*.3,.05,-.35))
    S.box(P+V(0,-.28,-.12),(.05,.12,.25),m=3)
HIPS=dict(hand=(.255,.0,.0),elb=(1,.1,-.5))
@ex('bulgaarse-split-squat',62,7)
def f(S,t,a,i): P=L((0,.84,-.02),(0,.56,-.10),t); J=man(S,a,P,lean=float(L(6,14,t)),head=5,hand=(.27,P[1]-.15,.02 if t<.5 else .0),elb=(.2,0,-1),foot=[(.10,.085,.30),(-.10,.53,-.70)],knee=[(.05,0,1),(-.05,-1,.5)],toe=[(.05,0,1),(0,-.35,-1)],sole=[(0,1,0),(0,-1,.3)]); bench(S,-.90,-.60,w=.36); [db(S,h,(0,0,1)) for h in J['g']]
@ex('lunge-dumbbell lunge-stang lunge-lichaam',62,6)
def f(S,t,a,i):
    A,to,so=ball((-.10,0,-.48),62); f0=[V(.10,.085,0),V(-.10,.085,0)]; 
    P=L((0,.955,0),(0,.535,-.02),t)
    if t<.5: k=dict(foot=(.10,.085,0),toe=(.1,0,1),knee=(.05,0,1))
    else: k=dict(foot=[(.10,.085,.40),tuple(A)],toe=[(.05,0,1),tuple(to)],sole=[(0,1,0),tuple(so)],knee=[(.03,0,1),(0,-1,1)])
    ln=float(L(2,6,t)); R=frame(ln); C=P+R@V(0,.1,0)
    if 'stang' in i: b=C+R@V(0,.395,-.125); man(S,a,P,lean=ln,hand=(.36,b[1]-.01,b[2]),elb=(.3,-1,-.5),**k); bar(S,b)
    elif 'dumb' in i: J=man(S,a,P,lean=ln,hand=(.27,P[1]-.14,.03),elb=(.2,0,-1),**k); [db(S,h,(0,0,1)) for h in J['g']]
    else: man(S,a,P,lean=ln,hand=tuple(P+V(.21,.09,.09)),elb=(1,.1,-.5),**k)
@ex('leg-extension',56,9)
def f(S,t,a,i): P=V(0,.66,-.02); y=L((.10,.20,.40),(.10,.70,.84),t); J=man(S,a,P,lean=-10,hand=(.25,.55,-.02),elb=(.4,.1,-1),foot=tuple(y),knee=(.03,1,.4),toe=tuple(n(L((0,.15,1),(0,1,.35),t))),sole=tuple(n(L((0,1,-.1),(0,.3,-1),t)))); seat(S,P,lean=-10); S.box((0,.515,.22),(.17,.03,.16),r=.025,m=2); y=J['an0']; f=n(y-J['kn0']); s=J['kn0']+f*.36; q=np.cross(V(1,0,0),f); q=q if q[1]+q[2]>0 else -q; m=s+q*.095; S.cyl(m*V(0,1,1)-V(.21,0,0),m*V(0,1,1)+V(.21,0,0),.045,2,.03); [S.cyl(V(x,.60,.42),m*V(0,1,1)+V(x,0,0),.018,3) for x in (.225,-.225)]; S.cyl((-.25,.60,.42),(.25,.60,.42),.035,0); [handle(S,V(x,.55,-.02),(0,0,1)) for x in (.25,-.25)]; column(S,0,-.42,1.5)
@ex('muurzit',52,8)
def f(S,t,a,i): P=L((0,.76,.0),(0,.53,.0),t); man(S,a,P,hand=tuple(P+V(.19,.08,.30 if t>.5 else .24)),elb=(.6,.1,-1),openh=(0,-.3,1),foot=(.13,.085,.44),knee=(.05,.5,1)); S.box((0,1.0,-.155),(.62,1.0,.03),r=.005,m=1); 
@ex('romanian-deadlift rdl-smith rdl-dumbbell deadlift',70,7)
def f(S,t,a,i):
    d=i=='deadlift'; ln=float(L(2,52 if d else 72,t)); P=L((0,.95,0),(0,.62,-.24) if d else (0,.86,-.27),t); R=frame(ln); sh=P+R@V(0,.455,0); h=L((.23,.80,.12),(.27 if d else .24,.225 if d else .47,.09 if d else .12),t); J=man(S,a,P,lean=ln,head=ln*.62,hand=tuple(h),elb=(.4,.1,-.6),foot=(.12,.085,0),knee=(.1,0,1)); (smithbar(S,mid(J['g'])),smith(S,h[2])) if 'smith' in i else bar(S,mid(J['g'])) if 'dumb' not in i else [db(S,q,(1,0,.1)) for q in J['g']]
@ex('band-good-morning',72,7)
def f(S,t,a,i): ln=float(L(2,70,t)); P=L((0,.95,0),(0,.87,-.26),t); R=frame(ln); C=P+R@V(0,.1,0); q=C+R@V(.15,.41,.06); J=man(S,a,P,lean=ln,head=ln*.7,hand=tuple(q+R@V(.05,-.03,.05)),elb=(.7,-.8,0) if t<.5 else (.7,-.6,-.6),foot=(.13,.085,0),knee=(.1,0,1)); b=C+R@V(0,.40,-.10); band(S,[V(.13,.02,.03),q,b,mir(q),V(-.13,.02,.03),V(.13,.02,.03)],.011)
@ex('rdl-eenbenig-db rdl-eenbenig',66,7)
def f(S,t,a,i):
    ln=float(L(2,78,t)); P=L((-.02,.95,0),(-.02,.90,-.10),t); J=man(S,a,P,lean=ln,head=ln*.75,hand=L((.25,.80,.06),(.20,.47,.30),t),elb=(.4,.1,-.6),foot=[(.04,.085,0),tuple(L((-.12,.12,-.10),(-.10,.99,-.94),t))],knee=[(.05,0,1),(0,-1,.6) if t>.5 else (0,0,1)],toe=[(.05,0,1),(0,-.9,-.35) if t>.5 else (0,-.4,1)],sole=[(0,1,0),(0,-.3,.95) if t>.5 else (0,1,.4)],openh=0 if 'db' in i else (0,-1,.1)); 'db' in i and [db(S,h,(1,0,.1)) for h in J['g']]
@ex('leg-curl',112,12)
def f(S,t,a,i): P=V(0,.76,0); y=L((.09,.76,-.87),(.09,1.13,-.30),t); J=man(S,a,P,lean=88,chest=86,head=70,hand=(.19,.42,.52),elb=(.8,.2,-.2),foot=tuple(y),knee=(0,-1,0),toe=tuple(n(L((0,-1,-.15),(0,.25,-1),t))),sole=tuple(n(L((0,-.15,1),(0,-1,-.2),t)))); S.box((0,.61,.14),(.17,.035,.55),r=.025,m=2); S.box((0,.29,.14),(.04,.29,.04),m=3); S.box((0,.02,.0),(.28,.02,.55),m=3); S.key((.2,.02,.5),(.2,.02,-.5)); y=J['an0']; f=n(y-J['kn0']); s=J['kn0']+f*.37; q=-V(0,-f[2],f[1]) ; q=q if np.dot(q,V(0,1,-.2) if t<.5 else V(0,0,-1))>0 else -q; m=(s+q*.09)*V(0,1,1); S.cyl(m-V(.20,0,0),m+V(.20,0,0),.045,2,.03); [S.cyl(V(x,.70,-.44),m+V(x,0,0),.018,3) for x in (.22,-.22)]; S.cyl((-.24,.70,-.44),(.24,.70,-.44),.035,0); [handle(S,V(x,.42,.52),(0,1,0)) for x in (.19,-.19)]; S.cyl((-.19,.50,.52),(.19,.50,.52),.015,0)
@ex('band-leg-curl',62,10)
def f(S,t,a,i): y=L((.10,.16,.72),(.10,.16,.22),t); J=man(S,a,(0,.56,-.05),lean=2,hand=(.23,.46,-.08),elb=(.3,.1,-1),foot=tuple(y),knee=(.05,1,.6),toe=(0,.25,1) if t<.5 else (0,-.35,1),sole=(0,1,-.2) if t<.5 else (0,1,.35)); S.box((0,.415,-.03),(.22,.03,.21),r=.02,m=2); [S.box((x,.20,z),(.018,.20,.018),m=3) for x in (.19,-.19) for z in (-.2,.14)]; S.box((0,.72,-.24),(.21,.24,.02),m=2); post(S,0,1.35,.9); p=V(0,.16,1.30); [band(S,[p,V(s*.15,y[1]-.0,y[2]-.02),V(s*.10,y[1]-.0,y[2]-.06),V(s*.05,y[1],y[2]-.02),p]) for s in (1,-1)]
@ex('glijdende-beencurl glute-bridge',62,13)
def f(S,t,a,i):
    g=i=='glute-bridge'
    if g: P=L((0,.13,0),(0,.335,.02),t); ln=float(L(-90,-116,t)); ft=[(.10,.085,.44),tuple(P+V(-.10,.36 if 0 else (.42*t+.42*(1-t)),.74))]; kn=[(.05,1,0),(0,1,.3)]; to=[(.05,0,1),(0,1,.3)]; so=[(0,1,0),(0,.3,-1)]
    else: P=L((0,.27,0),(0,.335,.02),t); ln=float(L(-108,-116,t)); y=float(L(.80,.44,t)); ft=(.11,.085,y); kn=(.05,1,0); to=(.05,.45,1); so=(0,1,-.45); S.box((0,.008,y+.03),(.24,.008,.13),r=.006,m=0)
    man(S,a,P,lean=ln,chest=ln,head=-88,hand=(.33,.045,-.12 if 0 else .10),elb=(1,.1,0),openh=(.1,0,1),foot=ft,knee=kn,toe=to,sole=so)
@ex('kettlebell-swing',64,6)
def f(S,t,a,i): ln=float(L(62,-2,t)); P=L((0,.80,-.24),(0,.955,.02),t); J=man(S,a,P,lean=ln,head=ln*.6,hand=L((.035,.58,-.10),(.035,1.30,.60),t),elb=(.7,.2,-.3),foot=(.21,.085,0),knee=(.3,0,1),toe=(.3,0,1)); kb(S,mid(J['g']),n(L((0,-.6,-1),(0,-.15,1),t)))
@ex('pull-through',66,6)
def f(S,t,a,i): ln=float(L(66,-2,t)); P=L((0,.83,-.22),(0,.955,.02),t); J=man(S,a,P,lean=ln,head=ln*.6,hand=L((.05,.60,-.16),(.05,.80,.16),t),elb=(.7,.2,-.3),foot=(.22,.085,0),knee=(.3,0,1),toe=(.3,0,1)); column(S,0,-1.15); p=V(0,.18,-1.08); pulley(S,p); g=J['g']; k=V(0,.62,-.06) if t>.5 else mid(g)+V(0,-.05,-.10); [S.path([h+V(0,-.05,.0),h,k],.012,4) for h in g]; cable(S,k,p)
@ex('hip-thrust hip-thrust-dumbbell hip-thrust-smith',62,10)
def f(S,t,a,i): P=L((0,.27,.02),(0,.51,.04),t); ln=float(L(-52,-91,t)); R=frame(ln); b=P+R@V(0,-.02,.135); w=.05 if 'dumb' in i else .34; J=man(S,a,P,lean=ln,head=-40 if t>.5 else -30,hand=(.17 if 'dumb' in i else w,b[1]+.01,b[2]),elb=(.8,.1,-.6),foot=(.17,.085,.47),knee=(.12,1,.2)); S.box((0,.405,-.52),(.52,.035,.145),r=.025,m=2); [S.box((x,.18,-.52),(.025,.18,.10),m=3) for x in (.38,-.38)]; S.key((.4,.42,-.6)); (db(S,b+V(0,.01,0),(1,0,0),1.3) if 'dumb' in i else (smithbar(S,b),smith(S,b[2])) if 'smith' in i else bar(S,b)); 'dumb' in i or S.cyl(b-V(.16,0,0),b+V(.16,0,0),.042,1,.02)
@ex('step-up-dumbbell step-up',62,7)
def f(S,t,a,i):
    A,to,so=ball((-.10,0,-.16),30); h=.40; box(S,(0,h/2,.36),(.34,h/2,.24)); S.key((.3,.02,.55))
    if t<.5: P=V(0,.92,.02); ln=18; k=dict(foot=[(.10,h+.085,.30),tuple(A)],toe=[(.05,0,1),tuple(to)],sole=[(0,1,0),tuple(so)],knee=[(.05,.3,1),(0,0,1)])
    else: P=V(0,1.35,.28); ln=3; k=dict(foot=[(.10,h+.085,.30),(-.10,h+.36,.10)],toe=[(.05,0,1),(0,-.5,1)],sole=[(0,1,0),(0,1,.5)],knee=[(.05,0,1),(0,.6,1)])
    d='dumb' in i; J=man(S,a,P,lean=ln,head=4,hand=(.27,P[1]-.14,P[2]+(.14 if t<.5 else .02)) if d else [FK((.1,-1,-.4),(0,-.1,1)),FK((-.1,-1,.4),(0,.3,1))],elb=(.2,0,-1),**k); d and [db(S,q,(0,0,1)) for q in J['g']]
@ex('kabel-kickback kickback-band',72,6)
def f(S,t,a,i): J=stand(S,a,P=(0,.93,-.05),lean=24,head=12,hand=(.17,1.12,.60),elb=(.4,-1,-.2),foot=[L((.10,.14,.08),(.10,.36,-.72),t),(-.10,.085,-.02)],knee=(.03,0,1),toe=[L((0,0,1),(0,-.75,.65),t),(-.1,0,1)],sole=[L((0,1,0),(0,.65,.75),t),(0,1,0)]); c=i[-1]=='k'; (column if c else post)(S,0,.80); S.cyl((-.24,1.12,.62),(.24,1.12,.62),.016,0); S.box((0,1.12,.70),(.03,.03,.09),m=3); q=J['an0']; k=J['kn0']; d=n(k-q); S.cyl(q+d*.03,q+d*.075,.050,1,.012); p=V(.05,.18,.73); c and pulley(S,p); (cable if c else (lambda S,x,y: band(S,[x,y])))(S,q+d*.05,p)
@ex('kickback-lichaam',72,10)
def f(S,t,a,i): man(S,a,(0,.50,-.05),lean=86,head=74,hand=(.18,-.035,.42),elb=(.4,.2,-1),openh=(0,0,1),foot=[L((.10,.07,-.42),(.10,1.02,-.44),t),(-.10,.07,-.42)],knee=[L((0,-1,.6),(0,-.6,-1),t),(0,-1,.6)],toe=[L((0,-.1,-1),(0,.25,-1),t),(0,-.1,-1)],sole=[L((0,-1,.1),(0,-1,-.2),t),(0,-1,.1)])
@ex('abductie-kabel',160,6)
def f(S,t,a,i): J=stand(S,a,P=(-.03,.955,0),roll=float(L(0,-4,t)),rollc=0,hand=[(.33,.94,.04),(-.58,1.08,.10)],elb=[(1,.1,-.4),(-.2,-1,-.3)],foot=[L((.06,.10,.06),(.56,.24,.03),t),(-.08,.085,0)],knee=(0,0,1),toe=[(.05,0,1),(-.05,0,1)],sole=[L((0,1,0),(-.55,1,0),t),(0,1,0)]); column(S,-.80,0); S.cyl((-.80,1.08,.05),(-.58,1.08,.10),.016,0); q=J['an0']; d=n(J['kn0']-q); S.cyl(q+d*.03,q+d*.075,.050,1,.012); p=V(-.74,.16,.03); pulley(S,p,(0,0,1)); cable(S,q+d*.05,p); S.key((-.80,1.2,0))
@ex('abductie-band',150,7)
def f(S,t,a,i): x=float(L(.15,.34,t)); J=man(S,a,(float(L(0,.09,t)),.80,-.12),lean=22,head=10,hand=(.10,1.02,.36) if t<.5 else [(.19,1.02,.36),(-.01,1.02,.36)],elb=(.8,-.8,0),foot=[(x,.085,0),(-.17,.085,0)],knee=(.35,0,1)); k=[J[f'kn{j}']*.86+J[f'hp{j}']*.14 for j in (0,1)]; o=.082; b=[k[0]+V(o,0,0),k[0]+V(.05,.01,o),k[1]+V(-.05,.01,o),k[1]-V(o,0,0),k[1]+V(-.05,-.01,-o),k[0]+V(.05,-.01,-o),k[0]+V(o,0,0)]; band(S,b,.014)
@ex('abductie-lichaam',166,12)
def f(S,t,a,i): man(S,a,(0,.155,0),roll=-90,rollc=-86,head=0,hand=[(.62,.10,.12),(.20,.10,.30)],elb=[(.6,-.2,1),(0,.8,.6)],openh=[(-.6,.6,0),(.2,0,1)],foot=[(-.86,.075,-.02),L((-.86,.24,0),(-.66,.72,0),t)],knee=(0,0,1) if 0 else [(0,0,1),(0,0,1)],toe=[(0,0,1),(0,0,1)],sole=[(1,0,0),tuple(L((1,0,0),(.75,-.65,0),t))])
@ex('calf-raise calf-raise-smith calf-raise-dumbbell calf-raise-eenbenig',128,6)
def f(S,t,a,i):
    p=float(L(-14,40,t)); b=.10; A,to,so=ball((.11,b,.10),p); one='een' in i; P=V(0,A[1]+.868,A[2]-.03); S.box((0,b/2,.14),(.30,b/2,.11),r=.012,m=2); S.key((.26,0,.2),(-.26,0,.2)); k=dict(foot=tuple(A),toe=tuple(to),sole=tuple(so),knee=(.05,0,1)); C=P+V(0,.1,0)
    if one: k=dict(foot=[tuple(A),tuple(P+V(-.10,-.62,-.32))],toe=[tuple(to),(0,-.8,-.6)],sole=[tuple(so),(0,-.6,.8)],knee=(.05,0,1)); S.box((0,1.05,.62),(.75,1.05,.02),r=.005,m=1); man(S,a,P,hand=(.20,1.36+A[1]-.18,.50),elb=(.4,-1,-.2),openh=(0,1,.1),**k)
    elif 'dumb' in i: J=man(S,a,P,hand=(.27,P[1]-.14,.02),elb=(.2,0,-1),**k); [db(S,h,(0,0,1)) for h in J['g']]
    elif 'smith' in i: q=C+V(0,.395,-.125); man(S,a,P,hand=(.36,q[1]-.01,q[2]),elb=(.3,-1,-.5),**k); smithbar(S,q); smith(S,q[2])
    else:
        J=man(S,a,P,hand=(.24,C[1]+.40,.22),elb=(.4,-1,.2),**k); column(S,0,.52,1.95); y=C[1]+.455
        for s in (1,-1): S.box((s*.165,y,.0),(.062,.032,.11),r=.025,m=2); S.box((s*.165,y+.05,.20),(.022,.022,.26),m=3)
        S.box((0,y+.05,.46),(.19,.025,.03),m=3); [handle(S,h,(0,0,1)) for h in J['g']]
@ex('calf-raise-zittend',56,9)
def f(S,t,a,i): p=float(L(-14,34,t)); A,to,so=ball((.12,.08,.52),p); P=V(0,.56,0); J=man(S,a,P,lean=4,hand=(.13,.0,.0) if 0 else tuple(V(.13,A[1]+.425+.125,.37)),elb=(.6,-.1,-1),foot=tuple(A),toe=tuple(to),sole=tuple(so),knee=(.03,1,.6)); bench(S,-.40,.16,w=.30); S.box((0,.04,.56),(.28,.04,.10),m=2); [db(S,V(s*.13,J['kn0'][1]+.115,J['kn0'][2]-.05),(1,0,0)) for s in (1,-1)]
@ex('calf-raise-gebogen',62,6)
def f(S,t,a,i): p=float(L(0,48,t)); A,to,so=ball((.13,0,.10),p); man(S,a,(0,A[1]+.66,A[2]-.02-.10),lean=16,head=6,hand=(.24,A[1]+.76,.10),elb=(1,.1,-.5),foot=tuple(A),toe=tuple(to),sole=tuple(so),knee=(.15,0,1))
@ex('calf-raise-band',62,12)
def f(S,t,a,i): p=float(L(-12,38,t)); q=math.radians(90-p); to=V(0,math.sin(q),math.cos(q)); so=V(0,math.cos(q),-math.sin(q)); J=man(S,a,(0,.12,-.05),lean=-6,hand=(.13,.42,.28),elb=(.4,-.4,-1),foot=(.09,.085,.82),toe=tuple(to),sole=tuple(so),knee=(0,1,0)); b=V(.09,.085,.82)+to*.10-so*.085; g=J['g']; band(S,[g[0],b+V(.03,0,0),b*V(-1,1,1)-V(.03,0,0),g[1]],.011)
@ex('kabel-crunch',66,8)
def f(S,t,a,i): c=float(L(22,98,t)); p=float(L(14,34,t)); P=L((0,.53,-.12),(0,.50,-.20),t); R=frame(c); C=P+frame(p)@V(0,.1,0); hd=C+R@V(.085,.56,.10); J=man(S,a,P,lean=p,chest=c,head=c+14,hand=tuple(hd),elb=tuple(R@V(.35,-1,.6)),foot=(.11,.08,-.52),knee=(0,-1,1),toe=(0,-.1,-1),sole=(0,-1,.1)); column(S,0,.95); q=V(0,2.0,.88); pulley(S,q); rope(S,J['g'],q,.03)
def floor(S,a,P=(0,.115,0),**k): q=dict(lean=-90,foot=(.12,.085,.46),knee=(.05,1,0),toe=(.05,0,1)); q.update(k); return man(S,a,P,**q)
def behind(P,ln,ch,up=.53): C=np.asarray(P,float)+frame(ln)@V(0,.1,0); R=frame(ch); return tuple(C+R@V(.10,up,-.045)),tuple(R@V(1,.15,.35))
@ex('crunch sit-up',72,11)
def f(S,t,a,i):
    s=i=='sit-up'; ln=float(L(-90,-18 if s else -90,t)); ch=float(L(-88,6 if s else -50,t)); P=(0,.115,0); h,e=behind(P,ln,ch); floor(S,a,P,lean=ln,chest=ch,head=ch+(12 if t>.5 else 4),hand=h,elb=e,openh=tuple(frame(ch)@V(-.9,.3,0)),foot=(.12,.085,.48))
@ex('hangend-beenheffen',58,3)
def f(S,t,a,i): P=L((0,1.15,0),(0,1.17,.05),t); man(S,a,P,lean=float(L(0,-28,t)),chest=float(L(0,-6,t)),head=4,hand=(.27,2.25,0),elb=(.6,-.3,.2),foot=L((.07,.31,.03),(.08,1.30,.88),t),knee=(0,.6,1),toe=L((0,-1,.5),(0,.5,1),t),sole=L((0,.5,1),(0,1,-.5),t)); pullbar(S)
@ex('reverse-crunch',62,11)
def f(S,t,a,i): ln=float(L(-90,-124,t)); P=L((0,.115,0),(0,.21,-.03),t); floor(S,a,P,lean=ln,chest=float(L(-90,-94,t)),head=-88,hand=(.32,.045,.12),elb=(1,.1,0),openh=(.1,0,1),foot=tuple(L((.09,.56,.42),(.09,.80,.02),t)),knee=tuple(L((0,1,-.1),(0,.6,-1),t)),toe=(0,.4,1),sole=(0,1,-.4))
@ex('plank',62,9)
def f(S,t,a,i):
    if t>.5: plank(S,a,(.09,.15,-.70),.40,(.17,.045,.84),(0,-1,-.6),openh=0)
    else: man(S,a,(0,.26,.13),lean=80,head=72,hand=(.17,.045,.84),elb=(0,-1,-.6),foot=(.09,.11,-.62),knee=(0,-1,.1),toe=(0,-.8,-.5),sole=(0,-.5,.8))
@ex('dead-bug',62,14)
def f(S,t,a,i): e=t>.5; floor(S,a,head=-86,hand=[(.16,.71,-.36),(-.19,.20,-1.05) if e else (-.16,.71,-.36)],elb=(.5,0,.3),openh=[(0,1,0),(0,.1,-1) if e else (0,1,0)],foot=[(.09,.21,.86) if e else (.09,.56,.42),(-.09,.56,.42)],knee=(0,1,-.1),toe=[(0,.7,.7) if e else (0,.3,1),(0,.3,1)],sole=[(0,.7,-.7) if e else (0,1,-.3),(0,1,-.3)])
@ex('russian-twist',22,20)
def f(S,t,a,i): y=float(L(42,-42,t)); P=(0,.125,0); R=frame(-30,y); C=V(*P)+frame(-30)@V(0,.1,0); c=C+R@V(0,.16,.38); w=R[:,0]*.03; man(S,a,P,lean=-30,chest=-26,head=-8,yawc=y,hand=[c+w,c-w],elb=[tuple(R@V(1,-.6,0)),tuple(R@V(-1,-.6,0))],foot=(.09,.30,.68),knee=(.05,1,.2),toe=(0,.4,1),sole=(0,1,-.4))
@ex('pallof-press',28,7)
def f(S,t,a,i): J=stand(S,a,P=(0,.92,-.03),lean=5,hand=L((.035,1.24,.20),(.035,1.27,.62),t),elb=(1,-.6,-.2),foot=(.19,.085,0),knee=(.2,0,1)); column(S,-1.05,.12); p=V(-.98,1.26,.18); pulley(S,p,(0,0,1)); m=mid(J['g']); dgrip(S,m,p,(0,1,0)); S.key((-1.0,1.5,.1),(-1.0,.9,.1))
@ex('toe-touch',66,9)
def f(S,t,a,i): ch=float(L(-88,-48,t)); floor(S,a,lean=-90,chest=ch,head=ch+8,hand=L((.13,.70,-.30),(.09,.82,.05),t),elb=(.6,0,.2),openh=(0,1,.05),foot=(.07,.94,.09),knee=(0,.1,-1),toe=(0,.45,-1) if 0 else (0,.8,-.7),sole=(0,-.7,-.8))
@ex('jackknife',66,9)
def f(S,t,a,i): ln=float(L(-90,-62,t)); ch=float(L(-90,-14,t)); floor(S,a,(0,.125,0),lean=ln,chest=ch,head=ch+4,hand=L((.16,.10,-1.10),(.09,.78,.44),t),elb=(.7,.1,0),openh=tuple(n(L((0,.05,-1),(0,.55,.8),t))),foot=tuple(L((.08,.10,.86),(.08,.80,.58),t)),knee=(0,1,-.3),toe=tuple(L((0,.5,1),(0,1,.1),t)),sole=tuple(L((0,1,-.5),(0,.1,-1),t)))
@ex('liggend-beenheffen',62,10)
def f(S,t,a,i): man(S,a,(0,.565,.15),lean=float(L(-90,-94,t)),chest=-90,head=-90,hand=(.17,.50,-.58),elb=(1,.5,0),foot=L((.08,.52,1.03),(.08,1.40,.32),t),knee=(0,.6,-1) if t>.5 else (0,1,0),toe=L((0,.5,1),(0,1,.1),t),sole=L((0,1,-.5),(0,.1,-1),t)); bench(S,-.75,.30)
@ex('fietscrunch',48,14)
def f(S,t,a,i): s=1 if t>.5 else -1; P=(0,.12,0); y=-24*s; R=frame(-52,0); C=V(*P)+frame(-90)@V(0,.1,0); Rc=frame(-54,y); hs=[tuple(C+Rc@V(q*.10,.54,-.04)) for q in (1,-1)]; es=[tuple(Rc@V(q*1,.1,.6)) for q in (1,-1)]; near=(.38,.24); fa=(.84,.24); f1=[(.09,.52,.24),(-.09,.24,.85)]; f1=f1 if s<0 else [(.09,.24,.85),(-.09,.52,.24)]; floor(S,a,P,lean=-90,chest=-54,yawc=y,head=-44,hand=hs,elb=es,openh=[tuple(Rc@V(-.9*q,.3,0)) for q in (1,-1)],foot=f1,knee=(0,1,-.25),toe=(0,.4,1),sole=(0,1,-.4))
@ex('mountain-climber',66,9)
def f(S,t,a,i):
    A=(.09,.15,-.66); s=math.asin((.58-.15)/1.34); d=V(0,math.sin(s),math.cos(s)); P=V(0,.15,-.66)+d*.885; B,to,so=ball((.10,0,.12),50); ft=[tuple(B),mir(A)]; 
    if t<.5: ft=[A,mir(B)]
    tp=(0,-1,.12); sp=(0,.12,1); man(S,a,P,lean=90-math.degrees(s),head=66,hand=(.20,-.035,.60),elb=(.4,.2,-1),openh=(0,0,1),foot=ft,knee=[(.1,-.2,1),(0,-1,.1)] if t>.5 else [(0,-1,.1),(-.1,-.2,1)],toe=[tuple(to),tp] if t>.5 else [tp,tuple(to)],sole=[tuple(so),sp] if t>.5 else [sp,tuple(so)])

for i in 'overhead-press arnold-press schouderdruk-staand-db kettlebell-press zijwaarts-dumbbell zijwaarts-kabel face-pull band-pull-apart voorwaarts-heffen voorwaarts-kabel barbell-curl ez-curl dumbbell-curl hamercurl kabel-curl hamercurl-kabel bayesian-curl pushdown-touw pushdown-stang band-pushdown overhead-kabel overhead-dumbbell shrug-dumbbell shrug-stang kabel-borstdruk band-borstdruk kabel-crossover band-fly pullover-kabel optrekken chin-up pallof-press'.split():
    f,y,p,k=REG[i]; REG[i]=(f,y,p,{**k,'crop':1})
