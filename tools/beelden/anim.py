# Maakt vloeiende tussenhoudingen uit begin en eind: gewrichten draaien, vaste handen en voeten blijven staan.
import ast, inspect, poses
from fig import *
src=open(HERE+'/poses.py').read(); tree=ast.parse(src)
class Tr(ast.NodeTransformer):
    def visit_IfExp(s,nd):
        s.generic_visit(nd); c=nd.test
        if isinstance(c,ast.Compare) and isinstance(c.left,ast.Name) and c.left.id=='t':
            if isinstance(c.ops[0],ast.In): return nd.body
            a,b=(nd.body,nd.orelse) if isinstance(c.ops[0],ast.Lt) else (nd.orelse,nd.body)
            lam=lambda e: ast.Lambda(ast.arguments([],[],None,[],[],None,[]),e)
            return ast.Call(ast.Name('MIX',ast.Load()),[lam(a),lam(b),ast.Name('t',ast.Load())],[])
        return nd
    def visit_FunctionDef(s,nd):
        if nd.name=='f': s.generic_visit(nd)
        return nd
def isn(x): return isinstance(x,(int,float,np.floating,np.integer,np.ndarray))
def lerp(a,b,t):
    if a is None or b is None: return a if t<.5 else b
    if isinstance(a,FK) and isinstance(b,FK): return FK(slerp(a.d[0],b.d[0],t),slerp(a.d[1],b.d[1],t))
    if isinstance(a,(tuple,list)) and isinstance(b,(tuple,list)) and type(a)==type(b) and len(a)==len(b): return type(a)(lerp(x,y,t) for x,y in zip(a,b))
    if isinstance(a,tuple) and isinstance(b,list): a=both(a)
    if isinstance(b,tuple) and isinstance(a,list): b=both(b)
    if isinstance(a,list) and isinstance(b,list): return [lerp(x,y,t) for x,y in zip(a,b)]
    if isn(a) and isn(b): return a*(1-t)+b*t
    try: return np.asarray(a,float)*(1-t)+np.asarray(b,float)*t
    except Exception: return a if t<.5 else b
def slerp(a,b,t):
    a,b=n(a),n(b); d=float(np.clip(np.dot(a,b),-1,1)); w=math.acos(d)
    if w<1e-3: return n(a*(1-t)+b*t)
    if w>3.05: m=n(np.cross(np.cross(a,V(.2,.1,1)),a)); return slerp(a,m,t*2) if t<.5 else slerp(m,b,t*2-1)
    return (math.sin((1-t)*w)*a+math.sin(t*w)*b)/math.sin(w)
def MIX(a,b,t):
    if t<=0: return a()
    if t>=1: return b()
    return lerp(a(),b(),t)
FK=None
ns={'__name__':'poses2','MIX':MIX}; exec(compile(ast.fix_missing_locations(Tr().visit(tree)),'poses2','exec'),ns)
FK=ns['FK']; both=ns['both']; REG=ns['REG']; man0=ns['man']; body0=ns['body']
ARM_LIVE=set('squat front-squat goblet-squat smith-squat squat-band hip-thrust hip-thrust-dumbbell hip-thrust-smith crunch sit-up russian-twist muurzit band-good-morning calf-raise calf-raise-smith calf-raise-dumbbell calf-raise-zittend calf-raise-gebogen kabel-crunch bulgaarse-split-squat abductie-band lunge-lichaam lunge-stang'.split())
LEG_LIVE=set('leg-press calf-press glijdende-beencurl band-leg-curl calf-raise calf-raise-smith calf-raise-dumbbell calf-raise-eenbenig calf-raise-zittend calf-raise-gebogen optrekken chin-up dips-borst dips-triceps glute-bridge abductie-band'.split())
class St: pass
st=St(); st.mode=None
def body2(S,P,Rp,Rc,hands,elbows,feet,knees,toes,act,Rh=None,sole=None,openh=(0,0),shrug=0):
    sole=[Y,Y] if sole is None else sole; Rh=Rc if Rh is None else Rh
    if st.mode=='rec': st.args=dict(P=P,Rp=Rp,Rc=Rc,hands=hands,elbows=elbows,feet=feet,knees=knees,toes=toes,Rh=Rh,sole=sole,openh=openh,shrug=shrug); return body0(S,P,Rp,Rc,hands,elbows,feet,knees,toes,act,Rh,sole,openh,shrug)
    t=st.t; a,b=st.a,st.b
    def rot(k): 
        R=np.stack([slerp(a[k][:,1],b[k][:,1],t),slerp(a[k][:,2],b[k][:,2],t)],1); u=n(R[:,0]); w=n(R[:,1]-u*np.dot(R[:,1],u)); return np.stack([np.cross(u,w),u,w],1)
    angs=st.k
    P=a['P']*(1-t)+b['P']*t
    Rp,Rc,Rh=[frame(*lerp(angs[0][k],angs[1][k],t)) for k in ('p','c','h')]
    C=P+Rp@V(0,.10,0)
    def limb(root,e,h,l1,l2,i,live,cur,curp,lim):
        A,B=a[e][i],b[e][i]
        ends=[ik(root(x),x[e][i],l1,l2,x[h][i]) for x in (a,b)]
        if live: return cur,lerp(a[h][i],b[h][i],t)
        if np.linalg.norm(A-B)<lim: return lerp(A,B,t),lerp(a[h][i],b[h][i],t)
        d=[(n(q[0]-root(x)),n(q[1]-q[0])) for q,x in zip(ends,(a,b))]; r=root(None); u=slerp(d[0][0],d[1][0],t); f=slerp(d[0][1],d[1][1],t); el=r+u*l1; T=el+f*l2; v=n(T-r); p=u-v*np.dot(u,v)
        return T,(p if np.linalg.norm(p)>.03 else lerp(a[h][i],b[h][i],t))
    hs,es,fs,ks=[],[],[],[]
    for i,s in enumerate((1,-1)):
        def sh(x,s=s,i=i):
            if x is None: c,R=C,Rc; tgt=None; sg=lerp(a['shrug'],b['shrug'],t); so=c+R@V(s*.178,.355,-.012); q0=[n(y['hands'][i]-(y['P']+y['Rp']@V(0,.1,0)+y['Rc']@V(s*.178,.355,-.012))) for y in (a,b)]; loc=[y['Rc'].T@q for y,q in zip((a,b),q0)]; re=R@slerp(loc[0],loc[1],t)
            else: c=x['P']+x['Rp']@V(0,.1,0); R=x['Rc']; sg=x['shrug']; so=c+R@V(s*.178,.355,-.012); re=n(x['hands'][i]-so)
            rs=max(0,np.dot(re,R[:,1])); fw=np.dot(re,R[:,2]); return so+R[:,1]*(.035*rs**2+.045*sg)+R[:,2]*(.018*fw)-R[:,0]*s*(.018*rs)
        def hp(x,s=s): return (P+Rp@V(s*.092,-.025,0)) if x is None else x['P']+x['Rp']@V(s*.092,-.025,0)
        h,e=limb(sh,'hands','elbows',UA,FA,i,st.id in ARM_LIVE,hands[i],elbows[i],.07); hs.append(h); es.append(e)
        g,k=limb(hp,'feet','knees',TH,SH,i,st.id in LEG_LIVE,feet[i],knees[i],.13); fs.append(g); ks.append(k)
    ts=[slerp(a['toes'][i],b['toes'][i],t) for i in (0,1)]; so=[slerp(a['sole'][i],b['sole'][i],t) for i in (0,1)]
    oh=[]
    for i in (0,1):
        x,y=a['openh'][i],b['openh'][i]; vx,vy=hasattr(x,'__len__'),hasattr(y,'__len__'); oh.append(slerp(x,y,t) if vx and vy else (x if t<.5 else y))
    st.g=hs; return body0(S,P,Rp,Rc,hs,es,fs,ks,ts,act,Rh,so,oh,lerp(a['shrug'],b['shrug'],t))
def man2(S,act,P,lean=0,chest=None,head=None,yaw=0,yawc=None,roll=0,rollc=None,**k):
    c=lean if chest is None else chest; h=c*.8 if head is None else head; yc=yaw if yawc is None else yawc; rc=roll if rollc is None else rollc
    A=dict(p=(float(lean),float(yaw),float(roll)),c=(float(c),float(yc),float(rc)),h=(float(h),float(yc),float(rc)))
    st.ang=A
    if st.mode=='rec': return man0(S,act,P,lean,chest,head,yaw,yawc,roll,rollc,**k)
    J=man0(S,act,P,lean,chest,head,yaw,yawc,roll,rollc,**k)
    J['g']=[np.asarray(x,float) for x in st.g]; P2=st.a['P']*(1-st.t)+st.b['P']*st.t; Rp=frame(*lerp(st.k[0]['p'],st.k[1]['p'],st.t)); J.update(P=P2,Rp=Rp,Rc=frame(*lerp(st.k[0]['c'],st.k[1]['c'],st.t)),C=P2+Rp@V(0,.1,0)); return J
ns['body']=body2; ns['man']=man2
def frames(e,act,N=9,cls=Scene):
    f,yaw,pitch,k=REG[e]; st.id=e; r=[None]*N; st.mode='rec'; ks=[];As=[]
    for t in (0,1): S=cls(); f(S,t,act,e); r[0 if t==0 else -1]=S; As.append(st.args); ks.append(st.ang)
    st.a,st.b=As; st.k=ks; st.mode='mid'
    for i in range(1,N-1): S=cls(); st.t=i/(N-1); f(S,st.t,act,e); r[i]=S
    st.mode=None; return r
