# Maakt het 3D-model (figuur.bin) en per oefening de beweging (<id>.bin).
import sys, json, struct, gzip, subprocess, os
from anim import *
from skimage.measure import marching_cubes; import fast_simplification
OUT=os.path.join(HERE,'../../public/oefeningen'); N=7
MUS=['borst','schouders','biceps','triceps','rug','buik','quadriceps','hamstrings','billen','kuiten']
KD=dict(kern=0,spier=1,huid=2,schoen=3,zool=4)
class Rec(Scene):
    def __init__(s): super().__init__(); s.b=[]; s.g=[]; s.i=[]; s.c=[]
    def E(s,c,u,v,r,m=0,k=.016,kd=None,fib='v'):
        super().E(c,u,v,r,m,k); w=np.cross(u,v); s.b.append(('E',np.array(c),np.stack([u,v,w],1),np.array(r,float),m,k)); s.i.append((KD[kd or ('kern' if k>=.02 else 'spier')],int(fib=='u')))
    def R(s,a,b,ra,rb,m=0,k=.016,ref=None,kd=None):
        super().R(a,b,ra,rb,m,k); a,b=np.asarray(a,float),np.asarray(b,float); d=b-a; l=np.linalg.norm(d); y=d/l; x=np.asarray(ref,float); x=x-y*np.dot(x,y); assert np.linalg.norm(x)>.02; x=n(x)
        s.b.append(('R',a,np.stack([x,y,np.cross(x,y)],1),np.array([1,l,1.]),m,k)); s.i.append((KD[kd or 'kern'],0))
    def carve(s,c,u,v,r,k): s.c.append('X '+' '.join('%.5f'%x for x in (*c,*u,*v,*r,0,k)))
    def box(s,c,h,R=None,r=.012,m=1): super().box(c,h,R,r,m); R=np.eye(3) if R is None else np.stack([R[:,0],R[:,1],np.cross(R[:,0],R[:,1])],1); s.g.append(('B',np.array(c,float),R,np.array(h,float),min(r,min(h)*.95),m))
    def cyl(s,a,b,r,m=0,e=.004): super().cyl(a,b,r,m,e); s.g.append(('C',np.asarray(a,float),np.asarray(b,float),r,min(e,r*.9),m))
def rest(act,op):
    S=Rec(); o=[(.75,-.55,.35),(-.75,-.55,.35)] if op else (0,0)
    S.J=body0(S,V(0,1,0),frame(0),frame(0),(V(.62,1.12,.16),V(-.62,1.12,.16)),(V(.2,-.4,-1),V(-.2,-.4,-1)),(V(.24,.34,.02),V(-.24,.34,.02)),(V(.12,.1,1),V(-.12,.1,1)),(V(.12,-.2,1),V(-.12,-.2,1)),act,sole=(V(0,1,.2),V(0,1,.2)),openh=o); return S
def vorm(S,pts,mode,nrm=None):
    """mode 0: alleen afstand; 1: afstand, richting en afstand per vorm; 2: textuur (richting 3, helderheid, spier, schaduw)"""
    L_=[o+f' {k} {f}' for o,(k,f) in zip((o for o in S.o if o[0] in 'ER'),S.i)]+S.c+['L '+' '.join('%.5f'%x for x in (*S.J[f'hp{i}'],*S.J[f'kn{i}'])) for i in (0,1)]+['W %.5f'%(1+.088)]
    r=subprocess.run([HERE+'/vorm'],input=('\n'.join(L_)+'\nend\n').encode()+struct.pack('<ii',len(pts),mode)+np.asarray(pts,'<f4').tobytes(),capture_output=True); return np.frombuffer(r.stdout,'<f4').reshape(len(pts),-1).copy()
def mesh(S,tris):
    lo=V(-.85,.18,-.36); hi=V(.85,1.90,.46); h=.0046; dim=np.ceil((hi-lo)/h).astype(int); g=np.stack(np.meshgrid(*[lo[i]+h*np.arange(dim[i]) for i in range(3)],indexing='ij'),-1).reshape(-1,3)
    d=vorm(S,g,0)[:,0].reshape(dim); v,f,_,_=marching_cubes(d,0,spacing=(h,)*3); v=v+lo; v,f=fast_simplification.simplify(v.astype('f4'),f.astype('u4'),1-tris/len(f)); v=v.astype(float)
    for _ in range(3): q=vorm(S,v,1); v=v-q[:,1:4]*q[:,:1]
    q=vorm(S,v,1); nn=q[:,1:4]; t=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    if (t*nn[f[:,0]]).sum()<0: f=f[:,::-1]
    return v,nn,f,q[:,4:]
TEX=1536
def bake(S,T,v,uv,f):
    """vult de textuur voor de driehoeken f"""
    P2=uv*TEX-.5; key=[]; pos=[]
    a,b,c=P2[f[:,0]],P2[f[:,1]],P2[f[:,2]]; lo=np.floor(np.minimum(np.minimum(a,b),c)).astype(int)-1; hi=np.ceil(np.maximum(np.maximum(a,b),c)).astype(int)+1
    for z in range(len(f)):
        X,Y_=np.meshgrid(np.arange(max(0,lo[z,0]),min(TEX,hi[z,0]+1)),np.arange(max(0,lo[z,1]),min(TEX,hi[z,1]+1))); q=np.stack([X.ravel(),Y_.ravel()],1)
        e0,e1=b[z]-a[z],c[z]-a[z]; D=e0[0]*e1[1]-e0[1]*e1[0]
        if abs(D)<1e-9: continue
        r_=q-a[z]; s=(r_[:,0]*e1[1]-r_[:,1]*e1[0])/D; t=(e0[0]*r_[:,1]-e0[1]*r_[:,0])/D; ok=(s>=-.35)&(t>=-.35)&(s+t<=1.35); s,t,q=s[ok],t[ok],q[ok]
        out=np.maximum(0,np.maximum(np.maximum(-s,-t),s+t-1)); key.append(np.c_[q[:,1]*TEX+q[:,0],out]); pos.append(v[f[z,0]]*(1-s-t)[:,None]+v[f[z,1]]*s[:,None]+v[f[z,2]]*t[:,None])
    k=np.concatenate(key); p_=np.concatenate(pos); o=np.lexsort((k[:,1],k[:,0])); k=k[o,0].astype(int); p_=p_[o]; u,i=np.unique(k,return_index=True); p_=p_[i]
    for _ in range(2): q=vorm(S,p_,3); p_=p_-np.clip(q[:,1:4]*q[:,:1],-.01,.01)
    T.reshape(-1,6)[u]=vorm(S,p_,2); return u
def model():
    import xatlas; from PIL import Image; from scipy.ndimage import distance_transform_edt
    SO,SC=rest({},1),rest({},0); out=[]
    for S,op in ((SC,0),(SO,1)):
        F=np.zeros((len(S.b),11))
        for j,m in enumerate(MUS): F[:,j]=[b[4] if b[4]>0 else 0 for b in rest({m:1},op).b]
        v,nn,f,D=mesh(S,50000); mn=D.min(1,keepdims=True); W=np.exp(-(D-mn)/.011); ix=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,ix,1); w/=w.sum(1,keepdims=True)
        A=np.exp(-np.maximum(D,-.02)/.0024); A/=A.sum(1,keepdims=True); M=A@F; mi=np.argsort(-M,1)[:,:2]; mw=np.take_along_axis(M,mi,1)
        hm=np.zeros(len(v),int); dom=D.argmin(1)
        for i,(a,b) in enumerate(S.marks): hm[(dom>=a)&(dom<b)]=i+1
        out.append(dict(v=v,n=nn,f=f,ix=ix,w=w,mi=mi,mw=mw,hand=hm,S=S))
    C,O=out; nb=len(C['S'].b); cm,om=C['S'].marks,O['S'].marks; mp=np.zeros(len(O['S'].b),int); c=0
    for k in range(len(O['S'].b)):
        i=next((q for q,(a,b) in enumerate(om) if a<=k<b),None)
        if i is None:
            while any(a<=c<b for a,b in cm): c+=1
            mp[k]=c; c+=1
        else: mp[k]=nb+i*6+(k-om[i][0])
    O['ix']=mp[O['ix']]; allv={k:[] for k in ('v','n','ix','w','mi','mw')}; idx=[]; rng=[]; off=0; src=[]
    def add(m,fs,z):
        nonlocal off
        u,inv=np.unique(fs,return_inverse=True)
        for k in allv: allv[k].append(m[k][u])
        idx.append(inv.reshape(-1,3)+off); off+=len(u); rng.append(len(fs)*3); src.append(z)
    fh=lambda m: m['hand'][m['f']].max(1)
    add(C,C['f'][fh(C)==0],0)
    for i in (1,2): add(C,C['f'][fh(C)==i],0); add(O,O['f'][fh(O)==i],1)
    A={k:np.concatenate(x) for k,x in allv.items()}; I=np.concatenate(idx)
    at=xatlas.Atlas(); at.add_mesh(A['v'].astype('f4'),I.astype('u4'),A['n'].astype('f4')); po=xatlas.PackOptions(); po.resolution=TEX; po.padding=4; po.bilinear=True; co=xatlas.ChartOptions(); co.max_iterations=2; at.generate(co,po); vm,I2,uv=at[0]; print('kaarten',at.chart_count,'vulling',round(at.utilization,2),'punten',len(vm))
    A={k:x[vm] for k,x in A.items()}; off=len(vm); assert off<65536; assert at.atlas_count==1
    T=np.zeros((TEX,TEX,6),'f4'); have=np.zeros(TEX*TEX,bool); a=0
    for z,k in zip(src,rng): have[bake((C,O)[z]['S'],T,A['v'],uv,I2[a//3:(a+k)//3])]=1; a+=k
    _,(yy,xx)=distance_transform_edt(~have.reshape(TEX,TEX),return_indices=True); T=T[yy,xx]
    Image.fromarray(np.round((T[...,:3]*.5+.5)*255).clip(0,255).astype('u1')).save(OUT+'/figuur-vorm.webp',quality=88,method=6); Image.fromarray(np.round(T[...,3:]*255).clip(0,255).astype('u1')).save(OUT+'/figuur-kleur.webp',quality=84,method=6)
    q=lambda x,s,t: np.clip(np.round(x*s),*((-32767,32767) if t=='<i2' else (0,65535) if t=='<u2' else (0,255))).astype(t).tobytes()
    head=json.dumps(dict(verts=off,ranges=rng,bones=nb+12)).encode(); head+=b' '*(-len(head)%4); w=np.round(A['w']*255); w[:,0]+=255-w.sum(1)
    blob=struct.pack('<I',len(head))+head+q(np.c_[A['v'],np.zeros(off)],8192,'<i2')+q(uv,65535,'<u2')+A['ix'].astype('u1').tobytes()+w.astype('u1').tobytes()+np.c_[A['mi'],np.round(np.clip(A['mw'],0,1)*255)].astype('u1').tobytes()+I2.reshape(-1).astype('<u2').tobytes()
    open(OUT+'/figuur.bin','wb').write(gzip.compress(blob,9,mtime=0)); print('driehoeken',len(I2)); return C['S'],O['S'],mp,nb
def mat(r,p):
    # beeldt rustvorm r af op houding p
    A=p[2]@np.diag(p[3]/r[3])@r[2].T; return np.c_[A,p[1]-A@r[1]]
def pack(ex,RC,RO,mp,nb):
    i=ex['id']; act={m:.5 for m in ex['secondary']}; act[ex['primary']]=1; fr=frames(i,act,N,Rec); y,p,k=REG[i][1:]
    H=fr[-1].hand; assert all(S.hand==H for S in fr),(i,[S.hand for S in fr])
    B=np.zeros((nb+12,N,3,4)); used=np.zeros(nb+12,bool)
    for t,S in enumerate(fr):
        c=0; o=0; k0=0
        # loop door de vormen van de houding en leg ze naast vuist- of open-rust
        ci=oi=0; hi=0; q=0
        while q<len(S.b):
            mk=next((h for h,(a,b) in enumerate(S.marks) if a==q),None)
            if mk is None:
                B[ci,t]=mat(RC.b[ci],S.b[q]); used[ci]=1; ci+=1; oi+=1; q+=1; continue
            L_=S.marks[mk][1]-q
            if H[mk]:
                for z in range(L_): B[nb+mk*6+z,t]=mat(RO.b[RO.marks[mk][0]+z],S.b[q+z])
                # polspunten van de romp hangen deels aan de vuist; laat die de onderarm volgen
                for z in range(*RC.marks[mk]): B[z,t]=B[RC.marks[mk][0]-5,t]
            else:
                for z in range(L_): B[RC.marks[mk][0]+z,t]=mat(RC.b[RC.marks[mk][0]+z],S.b[q+z])
            q+=L_; ci=RC.marks[mk][1]
    gear=[]; GB=[]; g0=fr[0].g; assert all(len(S.g)==len(g0) for S in fr),i
    for z,a in enumerate(g0):
        ms=[]
        if a[0]=='B':
            for S in fr: b=S.g[z]; assert np.allclose(b[3],a[3],atol=2e-3),(i,z,a[3],b[3]); ms.append(np.c_[b[2],b[1]])
            d=['B',a[5],*a[3],a[4]]
        else:
            ref=None
            for S in fr:
                b=S.g[z]; ax=b[2]-b[1]; l=np.linalg.norm(ax); ax=ax/l; ref=n(np.cross(ax,V(.31,.52,.79))) if ref is None else n(ref-ax*np.dot(ref,ax)); ms.append(np.c_[np.stack([ref,ax*l,np.cross(ref,ax)],1),b[1]])
            d=['C',a[5],a[3],a[4],float(np.linalg.norm(a[2]-a[1]))]
        ms=np.array(ms); gear.append([d[0],int(d[1])]+[round(float(x),4) for x in d[2:]]); GB.append(ms)
    pts=fr[0].pts+fr[-1].pts
    if k.get('crop'): cr=[q for S in (fr[0],fr[-1]) for q in S.crop]; pts=[p_ for p_ in pts if not any(p_ is q for q in cr)]
    e,c,fov,(gx,gz,gr)=camera(pts,y,p,margin=.07)
    M=np.concatenate([B]+([np.array(GB)] if GB else [])); bad=np.where(np.abs(M).max((1,2,3))>3.99)[0]; assert not len(bad),(i,bad,[(RC.b[z] if z<nb else gear[z-nb-12] if z>=nb+12 else z) for z in bad],np.abs(M[bad]).max((1,2,3)))
    st=np.abs(M-M[:,:1]).max((1,2,3))<2e-4
    head=dict(hand=H,frames=N,still=[int(x) for x in np.where(st)[0]],gear=gear,act=[act.get(m,0) for m in MUS],cam=[y,p,round(float(np.linalg.norm(e-c)),3),*[round(float(x),3) for x in c]],floor=[round(float(x),3) for x in (gx,gz,gr)])
    hb=json.dumps(head,separators=(',',':')).encode(); hb+=b' '*(-len(hb)%4); Q=np.round(M*8192).astype('<i2')
    pay=Q[st][:,0].tobytes()+Q[~st].reshape(-1,N,12).transpose(0,2,1).tobytes()
    b=gzip.compress(struct.pack('<I',len(hb))+hb+pay,9,mtime=0); open(f'{OUT}/{i}.bin','wb').write(b); return len(b)
if __name__=='__main__':
    m=model(); s=[pack(e,*m) for e in json.load(open('ex.json'))]; print('beweging',sum(s)//1024,'kB, grootste',max(s)); print('model',os.path.getsize(OUT+'/figuur.bin')//1024)
