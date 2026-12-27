import numpy as np, math, os
HERE=os.path.dirname(os.path.abspath(__file__))
V=lambda *a: np.array(a,float)
def n(v): v=np.asarray(v,float); return v/np.linalg.norm(v)
def mir(v): return v*V(-1,1,1)
Y=V(0,1,0)
def frame(lean=0,yaw=0,roll=0):
    """kolommen: zij (links), op, voor"""
    a,b,c=[math.radians(x) for x in (lean,yaw,roll)]
    X=np.array([[1,0,0],[0,math.cos(a),-math.sin(a)],[0,math.sin(a),math.cos(a)]])
    Yy=np.array([[math.cos(b),0,math.sin(b)],[0,1,0],[-math.sin(b),0,math.cos(b)]])
    Z=np.array([[math.cos(c),-math.sin(c),0],[math.sin(c),math.cos(c),0],[0,0,1]])
    return Yy@X@Z
LEG=('quadriceps','hamstrings','billen','kuiten')
class Scene:
    def __init__(s): s.o=[]; s.pts=[]; s.hand=[0,0]; s.marks=[]
    # kd: 'kern' (pees en bot, licht), 'spier' (vezels langs v, of langs u bij fib='u'), 'huid', 'schoen', 'zool'
    def E(s,c,u,v,r,m=0,k=.016,kd=None,fib='v'): s.o.append('E '+' '.join('%.5f'%x for x in (*c,*u,*v,*r,m,k)))
    def R(s,a,b,ra,rb,m=0,k=.016,ref=None,kd=None): s.o.append('R '+' '.join('%.5f'%x for x in (*a,*b,ra,rb,m,k)))
    def carve(s,c,u,v,r,k): pass
    def box(s,c,h,R=None,r=.012,m=1):
        R=np.eye(3) if R is None else R; s.o.append('B '+' '.join('%.5f'%x for x in (*c,*R[:,0],*R[:,1],*h,min(r,min(h)*.95)))+f' {m}')
    def cyl(s,a,b,r,m=0,e=.004): s.o.append('C '+' '.join('%.5f'%x for x in (*a,*b,r,min(e,r*.9)))+f' {m}')
    def path(s,ps,r,m=0):
        for a,b in zip(ps,ps[1:]):
            if np.linalg.norm(np.asarray(b)-a)>1e-3: s.cyl(a,b,r,m,r*.9)
    def key(s,*p): s.pts+= [np.asarray(x,float) for x in p]
def ik(a,t,l1,l2,pole):
    d=t-a; L=np.linalg.norm(d); 
    if L>(l1+l2)*.9995: t=a+d/L*(l1+l2)*.9995; d=t-a; L=np.linalg.norm(d)
    L=max(L,abs(l1-l2)+.02); u=d/np.linalg.norm(d); p=np.asarray(pole,float); p=p-u*np.dot(p,u)
    if np.linalg.norm(p)<1e-4: p=np.cross(u,V(.3,.2,1))
    p=n(p); x=(l1*l1-l2*l2+L*L)/(2*L); h=math.sqrt(max(0,l1*l1-x*x)); return a+u*x+p*h,t,p
UA,FA,TH,SH=.285,.335,.435,.425
def body(S,P,Rp,Rc,hands,elbows,feet,knees,toes,act,Rh=None,sole=None,openh=(0,0),shrug=0,round_=0):
    """hands/feet: (links,rechts) wereldpunten. act: spier -> 0..1"""
    A=lambda m: act.get(m,0)
    Rh=Rc if Rh is None else Rh
    p=lambda R,o,*q: o+R@V(*q)
    Wt=p(Rp,P,0,.10,0); C=Wt
    Rm=np.stack([n(Rp[:,0]+Rc[:,0]),n(Rp[:,1]+Rc[:,1]),V(0,0,0)],1); Rm[:,2]=n(np.cross(Rm[:,0],Rm[:,1])); Rm[:,1]=np.cross(Rm[:,2],Rm[:,0])
    J={'pelvis':P,'neck':p(Rc,C,0,.43,-.01)}
    # romp
    S.E(p(Rp,P,0,.02,-.005),Rp[:,0],Rp[:,1],(.150,.115,.098),0,.05)
    S.E(p(Rm,Wt,0,.0,-.002),Rm[:,0],Rm[:,1],(.128,.15,.088),0,.06)
    S.E(p(Rc,C,0,.225,-.012),Rc[:,0],Rc[:,1],(.150,.195,.105),0,.05)
    S.R(p(Rc,C,-.09,.37,-.015),p(Rc,C,.09,.37,-.015),.062,.062,0,.05,ref=Rc[:,1])
    nk=p(Rc,C,0,.385,-.025); hc=p(Rc,C,0,.455,-.005)+Rh@V(0,.110,.020)
    S.R(nk,hc-Rh@V(0,.025,.028),.072,.060,0,.035,ref=Rc[:,0])
    for s in (1,-1): S.R(p(Rc,C,s*.020,.372,.050),hc+Rh@V(s*.054,-.035,-.026),.015,.019,0,.012,ref=Rc[:,0],kd='spier')
    H=lambda *q: hc+Rh@V(*q)
    HE=lambda c,rr,k,**w: S.E(H(*c),Rh[:,0],Rh[:,1],rr,0,k,kd='huid',**w)
    HE((0,.036,-.014),(.074,.084,.094),.03); HE((0,-.016,.026),(.056,.084,.064),.03)
    S.R(H(-.020,-.066,.046),H(.020,-.066,.046),.024,.024,0,.03,ref=Rh[:,1],kd='huid'); HE((0,-.084,.066),(.019,.014,.016),.016)
    S.R(H(-.028,.034,.080),H(.028,.034,.080),.009,.009,0,.014,ref=Rh[:,1],kd='huid')
    for s in (1,-1): HE((s*.047,-.042,.004),(.016,.032,.028),.02); HE((s*.037,-.006,.066),(.017,.012,.017),.016); HE((s*.026,.012,.0775),(.0125,.0085,.0105),.003)
    S.R(H(0,.024,.086),H(0,-.014,.105),.0058,.0085,0,.009,ref=Rh[:,0],kd='huid'); HE((0,-.0395,.0885),(.019,.0052,.0085),.003); HE((0,-.0495,.0865),(.0165,.0058,.0085),.003)
    for s in (1,-1):
        HE((s*.0088,-.017,.097),(.0062,.0056,.0088),.005); S.carve(H(s*.027,.012,.101),Rh[:,0],Rh[:,1],(.0165,.0105,.0165),.010)
    J['head']=hc+Rh@V(0,.115,0)
    for s in (1,-1): HE((s*.077,.000,-.010),(.0075,.029,.017),.006); S.carve(H(s*.086,.002,-.004),Rh[:,0],Rh[:,1],(.006,.016,.009),.004)
    # buik: raster van zes plus onderbuik
    for s in (1,-1):
        for i,(y,t) in enumerate(((.150,.15),(.092,.35),(.034,.55))):
            R=np.stack([Rc[:,0]*(1-t)+Rp[:,0]*t,Rc[:,1]*(1-t)+Rp[:,1]*t,V(0,0,0)],1); R[:,0]=n(R[:,0]); R[:,1]=n(R[:,1]); R[:,2]=n(np.cross(R[:,0],R[:,1])); R[:,1]=np.cross(R[:,2],R[:,0])
            S.E(p(R,Wt,s*.037,y,.077-.003*i),R[:,0],R[:,1],(.0355,.031,.021),A('buik'),.008)
        S.E(p(Rp,P,s*.032,.060,.074),n(Rp[:,0]+Rp[:,1]*s*.22),n(Rp[:,1]-Rp[:,0]*s*.22),(.036,.072,.022),A('buik'),.012)
        u=n(Rm[:,1]+Rm[:,0]*s*.18); w=n(np.cross(np.cross(u,Rm[:,2]),u)); 
        S.E(p(Rm,Wt,s*.100,.045,.022),np.cross(u,w),u,(.036,.110,.062),A('buik')*.8,.014)
        for j in range(4):
            v_=n(Rc[:,1]*.55-Rc[:,2]*.75+Rc[:,0]*s*.15); x_=n(np.cross(v_,n(Rc[:,0]*s+Rc[:,2]*.35))); S.E(p(Rc,C,s*(.135-.004*j),.215-.036*j,.030-.004*j),x_,v_,(.013,.044,.018),0,.009)
        # rug
        S.R(p(Rp,P,s*.034,.03,-.078),p(Rc,C,s*.036,.12,-.090),.030,.028,A('rug'),.012,ref=Rc[:,0],kd='spier')
        w=Rc[:,2]
        for sl,c,rr in ((.40,(.092,.185,-.056),(.066,.150,.050)),(.30,(.140,.235,-.022),(.034,.115,.054))):
            u=n(Rc[:,1]+Rc[:,0]*s*sl); x=n(np.cross(u,w)); S.E(p(Rc,C,s*c[0],c[1],c[2]),x,n(np.cross(w,x)),rr,A('rug'),.016)
        u=n(Rc[:,1]+Rc[:,0]*s*.95); x=n(np.cross(u,w)); S.E(p(Rc,C,s*.098,.315,-.074),x,n(np.cross(w,x)),(.040,.070,.040),A('rug'),.014)
        u=n(Rc[:,1]+Rc[:,0]*s*.28); x=n(np.cross(u,w)); S.E(p(Rc,C,s*.032,.280,-.092),x,n(np.cross(w,x)),(.034,.120,.034),A('rug'),.012)
        u=n(Rc[:,1]*.45+Rc[:,0]*s); x=n(np.cross(u,w)); S.E(p(Rc,C,s*.120,.272,-.076),x,n(np.cross(w,x)),(.026,.066,.034),A('rug')*.8,.010)
        # benen
    sh=[]
    for i,s in enumerate((1,-1)):
        so=p(Rc,C,s*.178,.355,-.012); h=np.asarray(hands[i],float); reach=n(h-so)
        rs=max(0,np.dot(reach,Rc[:,1])); fw=np.dot(reach,Rc[:,2]); so=so+Rc[:,1]*(.035*rs**2+.045*shrug)+Rc[:,2]*(.018*fw)-Rc[:,0]*s*(.018*rs)
        el,h2,pole=ik(so,h,UA,FA,elbows[i]); u=n(el-so); f=n(h2-el)
        fl=f-u*np.dot(f,u); fl=n(fl) if np.linalg.norm(fl)>.12 else -pole
        x=n(np.cross(u,fl)); wr=el+f*(FA-.075)
        S.R(p(Rc,C,s*.040,.420,-.038),so+Rc[:,1]*.030-Rc[:,2]*.012,.044,.032,A('rug')*.9,.016,ref=Rc[:,2],kd='spier')
        # borst
        mid=so*.35+p(Rc,C,s*.045,.285,.082)*.65; ax=n(so-u*-.03-p(Rc,C,s*.03,.27,.08)); up=n(np.cross(np.cross(ax,Rc[:,1]),ax)); 
        S.E(p(Rc,C,s*.080,.285,.068)+Rc[:,1]*.018*rs,ax,up,(.100,.072,.038),A('borst'),.010,fib='u')
        S.E(p(Rc,C,s*.082,.338,.052)+Rc[:,1]*.022*rs,ax,up,(.088,.036,.034),A('borst'),.014,fib='u')
        # schouder
        D=A('schouders'); 
        S.R(so,el,.040,.036,0,.03,ref=x)
        S.E(so+u*.030,x,u,(.052,.080,.054),D,.016)
        out=n(Rc[:,0]*s+Rc[:,1]*.25-u*np.dot(Rc[:,0]*s,u)*.8)
        for q,w in ((out*.022,1),(Rc[:,2]*.030+out*.006,1),(-Rc[:,2]*.030+out*.006,1)):
            S.E(so+u*.032+q,x,u,(.036,.074,.036),D*w,.010)
        S.E(so+u*.170+fl*.026,x,u,(.036,.092,.034),A('biceps'),.012)
        S.E(so+u*.160+fl*.030+x*.012,x,u,(.020,.080,.030),A('biceps'),.010)
        for q in (.018,-.018): S.E(so+u*(.150 if q>0 else .165)-fl*.026+x*q,x,u,(.026,.100,.034),A('triceps'),.010)
        S.E(so+u*.205+x*s*.026+fl*.002,x,u,(.018,.070,.022),0,.009); S.E(so+u*.205-x*s*.026+fl*.002,x,u,(.016,.070,.020),0,.009)
        S.R(el-u*.03-fl*.02,el-u*.0-fl*.014,.028,.026,0,.02,ref=x)
        S.R(el,wr,.038,.024,0,.02,ref=x); S.E(el+f*.075+x*.012,x,f,(.036,.108,.034),0,.010); S.E(el+f*.07-x*.016,x,f,(.030,.080,.032),0,.009); S.E(el+f*.110-fl*.014,x,f,(.023,.125,.024),0,.008); S.E(el+f*.110+fl*.016,x,f,(.021,.125,.022),0,.008)
        s_=len([o for o in S.o if o[0] in 'ER'])
        if hasattr(openh[i],'__len__'):
            S.hand[i]=1; g=n(openh[i]) if hasattr(openh[i],'__len__') else f
            S.R(wr,wr+g*.045,.025,.030,0,.02,ref=x,kd='huid'); 
            pn=n(np.cross(g,x)) if abs(np.dot(g,x))<.9 else fl
            for k in (-1.5,-.5,.5,1.5): S.R(wr+g*.055+x*k*.014,wr+g*(.135-.006*k*k)+x*k*.017,.0105,.008,0,.008,ref=x,kd='huid')
            S.R(wr+g*.03+x*.022,wr+g*.075+x*.05,.012,.009,0,.012,ref=x,kd='huid')
        else:
            S.hand[i]=0; c=el+f*FA; S.R(wr,c-f*.02,.025,.030,0,.02,ref=x,kd='huid'); S.box if 0 else S.E(c+f*.002,x,f,(.036,.034,.027),0,.014,kd='huid')
            for k in (-1.5,-.5,.5,1.5): S.E(c+f*(.010-.0016*k*k)+x*k*.0185+fl*.004,x,fl,(.0108,.031,.0305-.0012*k*k),0,.0035,kd='huid')
            S.R(c-f*.022+fl*.020+x*.026,c+f*.010+fl*.034-x*.004,.0125,.0095,0,.006,ref=x,kd='huid')
        S.marks.append((s_,len([o for o in S.o if o[0] in 'ER'])))
        J[f'sh{i}']=so;J[f'el{i}']=el;J[f'ha{i}']=el+f*(FA+.03 if not hasattr(openh[i],'__len__') else .06+FA)
        # been
        hp=p(Rp,P,s*.092,-.025,0); a=np.asarray(feet[i],float); kn,a2,kp=ik(hp,a,TH,SH,knees[i]); u=n(kn-hp); f=n(a2-kn)
        bend=f-u*np.dot(f,u); fr=-n(bend) if np.linalg.norm(bend)>.12 else kp; x=n(np.cross(u,fr))
        flex=max(0,np.dot(u,Rp[:,2]))
        S.R(hp,kn,.078,.050,0,.05,ref=x)
        S.E(p(Rp,P,s*.030,-.075,-.012),Rp[:,0],Rp[:,1],(.075,.055,.078),0,.05)
        gc=p(Rp,P,s*.072,-.035,-.070)+(-Rp[:,1]*.02)*flex
        S.E(gc,n(Rp[:,0]+Rp[:,1]*s*.2),n(Rp[:,1]-Rp[:,0]*s*.2),(.078,.088+.02*flex,.066-.022*flex),A('billen'),.022+.028*flex)
        S.E(p(Rp,P,s*.128,.012,-.025),Rp[:,0],Rp[:,1],(.040,.070,.058),A('billen')*.9,.020)
        q=A('quadriceps'); S.E(hp+u*.215+fr*.046,x,u,(.042,.185,.042),q,.012)
        o=x*(1 if np.dot(x,Rp[:,0])*s>0 else -1)
        S.E(hp+u*.235+fr*.026+o*.042,x,u,(.040,.178,.048),q,.012); S.E(hp+u*.305+fr*.030-o*.036,x,u,(.032,.095,.036),q,.012)
        S.E(hp+u*.13-o*.040-fr*.002,x,u,(.042,.130,.055),0,.014); S.E(hp+u*.20-o*.052-fr*.018,x,u,(.024,.140,.032),0,.010); S.E(hp+u*.10+fr*.040+o*.040,x,u,(.024,.085,.026),0,.012)
        hm=A('hamstrings')
        for d,w in ((.024,.034),(-.026,.032)): S.E(hp+u*.235-fr*.044+o*d,x,u,(w,.150,.040),hm,.012)
        S.E(kn+fr*.022,x,n(u+f) if np.linalg.norm(u+f)>.3 else u,(.031,.036,.026),0,.020)
        S.R(kn,a2,.046,.030,0,.03,ref=x)
        fs=n(np.cross(f,x)); fs=fs if np.dot(fs,fr)>0 or np.dot(fs,u)>0 else -fs
        cf=A('kuiten')
        for d,l in ((.022,.0),(-.024,.012)): S.E(kn+f*(.125+l)-fs*.030+o*d,x,f,(.031,.095,.038),cf,.012)
        S.E(kn+f*.235-fs*.020,x,f,(.028,.090,.022),cf*.8,.016); S.E(kn+f*.15+fs*.018+o*.014,x,f,(.026,.150,.028),0,.010); S.E(kn+f*.18+o*.034-fs*.002,x,f,(.015,.150,.022),0,.008); S.E(kn+f*.225-fs*.016-o*.026,x,f,(.014,.115,.020),cf*.8,.008); S.E(kn+f*.225-fs*.014+o*.028,x,f,(.014,.115,.020),cf*.8,.008)
        t=n(toes[i]); so_=n(sole[i]) if sole else Y; so_=n(so_-t*np.dot(so_,t))
        S.R(a2-so_*.035-t*.045,a2-so_*.044+t*.085,.040,.035,-1,.02,ref=np.cross(so_,t),kd='schoen'); S.R(a2-so_*.044+t*.085,a2-so_*.055+t*.160,.036,.024,-1,.02,ref=np.cross(so_,t),kd='schoen'); S.E(a2-so_*.066+t*.045,n(np.cross(so_,t)),t,(.046,.138,.017),-1,.006,kd='zool')
        S.R(a2,a2-so_*.03,.036,.040,-1,.02,ref=np.cross(so_,t),kd='schoen')
        J[f'kn{i}']=kn;J[f'an{i}']=a2;J[f'to{i}']=a2-so_*.06+t*.18; J[f'hp{i}']=hp
    S.crop=[J[k] for k in ('an0','an1','to0','to1')]; S.pts+= [v for v in J.values()]+[P-Y*.14,P-Rp[:,2]*.13]
    return J
def camera(pts,yaw,pitch=8,fov=22,W=800,H=600,margin=.09,shift=(0,0)):
    pts=np.array(pts); a,b=math.radians(yaw),math.radians(pitch); d=V(math.sin(a)*math.cos(b),math.sin(b),math.cos(a)*math.cos(b))
    fw=-d; r=n(np.cross(fw,Y)); u=np.cross(r,fw); th=math.tan(math.radians(fov/2)); c=pts.mean(0); m=1-margin*2
    dist=5.
    for _ in range(30):
        e=c+d*dist; q=pts-e; z=q@fw; x=(q@r)/z/th/(W/H); y=(q@u)/z/th
        c=c+r*((x.max()+x.min())/2*th*W/H*dist)+u*((y.max()+y.min())/2*th*dist); s=max(x.max()-x.min(),y.max()-y.min())/2; dist*=s/m
    c=c+r*shift[0]+u*shift[1]
    return c+d*dist,c,fov,(pts[:,0].mean(),pts[:,2].mean(),max(1.0,np.ptp(pts[:,[0,2]],axis=0).max()*.75+.5))
