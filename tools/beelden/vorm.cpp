// Rekent aan het lichaam in rusthouding: afstand, richting en de textuur met spiervezels, pezen, broek en schoenen.
#include <cstdio>
#include <cmath>
#include <cstring>
#include <vector>
#include <thread>
#include <algorithm>
using namespace std; typedef float F;
struct V{F x,y,z;};
static inline V operator+(V a,V b){return{a.x+b.x,a.y+b.y,a.z+b.z};} static inline V operator-(V a,V b){return{a.x-b.x,a.y-b.y,a.z-b.z};} static inline V operator*(V a,F s){return{a.x*s,a.y*s,a.z*s};}
static inline F dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};} static inline F len(V a){return sqrtf(dot(a,a));} static inline V norm(V a){return a*(1/(len(a)+1e-20f));}
static inline F cl(F x,F a=0,F b=1){return x<a?a:x>b?b:x;} static inline F ss(F a,F b,F x){x=cl((x-a)/(b-a));return x*x*(3-2*x);} static inline F mx(F a,F b,F t){return a+(b-a)*t;}
struct P{int t,kd,fib;V a,b,u,v,w,bc;F r0,r1,m,k,br;}; vector<P> B,X; struct Leg{V h,k,u;}; vector<Leg> legs; F waist=9;
static F sd(const P&p,V q){
  if(p.t==0){V d=q-p.a;V l={dot(d,p.u),dot(d,p.v),dot(d,p.w)};V s={l.x/p.b.x,l.y/p.b.y,l.z/p.b.z};V s2={s.x/p.b.x,s.y/p.b.y,s.z/p.b.z};F k0=len(s),k1=len(s2);return k1<1e-6f?-min(p.b.x,min(p.b.y,p.b.z)):k0*(k0-1)/k1;}
  V ba=p.b-p.a;F l2=dot(ba,ba),rr=p.r0-p.r1,a2=l2-rr*rr,il2=1/l2;V pa=q-p.a;F y=dot(pa,ba),z=y-l2;V xx=pa*l2-ba*y;F x2=dot(xx,xx),y2=y*y*l2,z2=z*z*l2;F k=(rr>0?1:rr<0?-1:0)*rr*rr*x2;
  if((z>0?1:-1)*a2*z2>k)return sqrtf(x2+z2)*il2-p.r1;if((y>0?1:-1)*a2*y2<k)return sqrtf(x2+y2)*il2-p.r0;return(sqrtf(x2*a2*il2)+y*rr)*il2-p.r0;}
// zwarte broek: van de taille tot halverwege het bovenbeen
static F shorts(V q){if(q.y>waist+.02f||legs.size()<2)return 0;const Leg&L=q.x*legs[0].h.x>0?legs[0]:legs[1];V d=q-L.h;F t=dot(d,L.u);F r=len(d-L.u*t);if(t>.24f||r>.24f)return 0;return ss(waist+.002f,waist-.002f,q.y)*ss(.202f,.198f,t);}
static F map(V q){F d=1e9;for(auto&p:B){F lo=len(q-p.bc)-p.br;if(lo>d+.06f)continue;F e=sd(p,q);F h=max(p.k-fabsf(d-e),0.f)/p.k;d=min(d,e)-h*h*p.k*.25f;}
  for(auto&p:X){if(len(q-p.bc)-p.br>.03f)continue;F e=-sd(p,q);F h=max(p.k-fabsf(d-e),0.f)/p.k;d=max(d,e)+h*h*p.k*.25f;} if(d<.05f)d-=.0055f*shorts(q);return d;}
static V nrm(V q,F e=.0011f){V k1={1,-1,-1},k2={-1,-1,1},k3={-1,1,-1},k4={1,1,1};return norm(k1*map(q+k1*e)+k2*map(q+k2*e)+k3*map(q+k3*e)+k4*map(q+k4*e));}
static F hs(int x,int y,int s){unsigned h=x*374761393u+y*668265263u+s*2147483647u;h=(h^(h>>13))*1274126177u;return((h^(h>>16))&0xffff)/65535.f;}
static F ns(F x,F y,int s,int wrap){int i=floorf(x),j=floorf(y);F a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);auto w=[&](int k){return wrap?((k%wrap)+wrap)%wrap:k;};return mx(mx(hs(w(i),j,s),hs(w(i+1),j,s),a),mx(hs(w(i),j+1,s),hs(w(i+1),j+1,s),a),b);}
struct Mat{F h,lum,tint;};
// hoogte, helderheid en kleurbaarheid van het oppervlak
static Mat mat(V q){
  int a=-1,b=-1;F da=1e9,db=1e9;for(size_t i=0;i<B.size();i++){const P&p=B[i];if(len(q-p.bc)-p.br>db)continue;F e=sd(p,q);if(e<da){b=a;db=da;a=i;da=e;}else if(e<db){b=i;db=e;}}
  const P&p=B[a];int kb=b<0?p.kd:B[b].kd;Mat o={0,.5f,0};F fine=ns(q.x*900,q.y*900+q.z*700,3,0);
  F sh=shorts(q);
  if(sh>.5f){F t=ns(q.x*60,q.y*22+q.z*30,8,0);F hem=0;const Leg&L=q.x*legs[0].h.x>0?legs[0]:legs[1];F tt=dot(q-L.h,L.u);hem=ss(.0022f,.0f,fabsf(tt-.186f))+ss(.0022f,.0f,fabsf(q.y-(waist-.024f)));return{(t-.5f)*.0022f-hem*.0007f+fine*.00006f,.030f+.012f*fine-.012f*hem,.0f};}
  if(p.kd==3)return{fine*.00012f,.085f+.03f*ns(q.x*240,q.z*240+q.y*90,5,0),0};
  if(p.kd==4)return{0,.80f,0};
  if(p.kd==2){F m=ns(q.x*70,q.y*70+q.z*50,4,0);return{fine*.00005f,.37f+.05f*m,0};}
  auto fib=[&](const P&p,F&along,F&st){V d;F ang;if(p.t==0){d=q-p.a;F x=dot(d,p.u)/p.b.x,y=dot(d,p.v)/p.b.y,z=dot(d,p.w)/p.b.z;if(p.fib){swap(x,y);}along=y;ang=atan2f(x,z);F r=p.fib?(p.b.y+p.b.z)*.5f:(p.b.x+p.b.z)*.5f;int nn=max(8,(int)(6.283f*r/.0042f));F c=(ang/6.2832f+.5f)*nn;st=ns(c+ns(along*2.2f,c*.15f,9,0)*1.6f,along*2.4f,a+11,nn)*.62f+ns(c*2,along*4,a+31,nn*2)*.38f;}
    else{V ba=p.b-p.a;F L=len(ba);V y=ba*(1/L);d=q-p.a;F t=dot(d,y);along=2*t/L-1;V x=norm(cross(y,fabsf(y.y)<.8f?V{0,1,0}:V{0,0,1}));V z=cross(x,y);ang=atan2f(dot(d,x),dot(d,z));int nn=max(8,(int)(6.283f*p.r0/.0042f));F c=(ang/6.2832f+.5f)*nn;st=ns(c+ns(along*2,c*.15f,9,0)*1.6f,along*2,a+11,nn)*.62f+ns(c*2,along*4,a+31,nn*2)*.38f;along*=.8f;}};
  F gap=db-da;
  if(p.kd==0){// pees en bot: licht, met fijne strepen in de lengte
    F s=ns(q.x*330+q.z*200,q.y*46,6,0)*.6f+fine*.4f;F w=ss(.030f,.004f,gap);return{s*.00030f,mx(.36f+.15f*s,.56f+.20f*s,w*.8f),0};}
  F al,st;fib(p,al,st);al=fabsf(al);
  F ten=ss(.60f,.98f,al+(st-.5f)*.42f);// vezels lopen uit in wit peesweefsel
  F seam=ss(.0046f,.0006f,gap)*(kb==2?.3f:1);
  F edge=kb==0?ss(.010f,.001f,gap)*.55f:0;
  F l=mx(.255f,.56f,st*st);l=mx(l,.60f+.18f*st,ten*.85f);l=mx(l,.62f,edge);l=mx(l,.12f,seam*.66f);
  return{st*.00085f*(1-ten*.5f)-seam*.0011f,l,(1-ten*.72f)*(1-edge*.8f)*(1-seam*.35f)};
}
static F aoAt(V p,V n){F o=0,s=1;for(int i=1;i<=6;i++){F h=.004f+.020f*(i-1)*(1+.35f*i);o+=max(0.f,h-map(p+n*h))*s/(h+.01f)*.02f;s*=.86f;}return cl(1-o*13.f);}
int main(){char t[8];while(scanf("%7s",t)==1&&t[0]!='e'){P p;memset(&p,0,sizeof p);
  if(t[0]=='W'){(void)!scanf("%f",&waist);continue;} if(t[0]=='L'){Leg l;(void)!scanf("%f%f%f%f%f%f",&l.h.x,&l.h.y,&l.h.z,&l.k.x,&l.k.y,&l.k.z);l.u=norm(l.k-l.h);legs.push_back(l);continue;}
  if(t[0]=='E'||t[0]=='X'){p.t=0;(void)!scanf("%f%f%f%f%f%f%f%f%f%f%f%f%f%f",&p.a.x,&p.a.y,&p.a.z,&p.u.x,&p.u.y,&p.u.z,&p.v.x,&p.v.y,&p.v.z,&p.b.x,&p.b.y,&p.b.z,&p.m,&p.k);p.w=cross(p.u,p.v);p.bc=p.a;p.br=max(p.b.x,max(p.b.y,p.b.z));if(t[0]=='X'){X.push_back(p);continue;}}
  else{p.t=1;(void)!scanf("%f%f%f%f%f%f%f%f%f%f",&p.a.x,&p.a.y,&p.a.z,&p.b.x,&p.b.y,&p.b.z,&p.r0,&p.r1,&p.m,&p.k);p.bc=(p.a+p.b)*.5f;p.br=len(p.b-p.a)*.5f+max(p.r0,p.r1);}
  (void)!scanf("%d%d",&p.kd,&p.fib);B.push_back(p);}
  getchar();int n,mode;(void)!fread(&n,4,1,stdin);(void)!fread(&mode,4,1,stdin);vector<V>q(n);(void)!fread(q.data(),12,n,stdin);int c=mode==0?1:mode==1?4+(int)B.size():mode==3?4:6;vector<F>o((size_t)n*c);
  auto f=[&](int a,int b){for(int i=a;i<b;i++){F*w=&o[(size_t)i*c];if(mode==0){w[0]=map(q[i]);continue;}V m=nrm(q[i]);
    if(mode!=2){w[0]=map(q[i]);w[1]=m.x;w[2]=m.y;w[3]=m.z;if(mode==1)for(size_t j=0;j<B.size();j++)w[4+j]=sd(B[j],q[i]);continue;}
    Mat k=mat(q[i]);V s=norm(cross(m,fabsf(m.y)<.9f?V{0,1,0}:V{1,0,0})),r=cross(m,s);const F e=.0009f;F hx=(mat(q[i]+s*e).h-mat(q[i]-s*e).h)/(2*e),hy=(mat(q[i]+r*e).h-mat(q[i]-r*e).h)/(2*e);V g=norm(m-s*cl(hx,-.8f,.8f)-r*cl(hy,-.8f,.8f));
    w[0]=g.x;w[1]=g.y;w[2]=g.z;w[3]=k.lum;w[4]=k.tint;w[5]=aoAt(q[i],m);}};
  int T=max(1u,thread::hardware_concurrency());vector<thread> th;for(int i=0;i<T;i++)th.emplace_back(f,(int)((long)n*i/T),(int)((long)n*(i+1)/T));for(auto&x:th)x.join();fwrite(o.data(),4,o.size(),stdout);}
