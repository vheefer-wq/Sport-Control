// SDF-renderer voor de oefenfiguren. Leest een scene van stdin, schrijft RGB naar stdout.
#include <cstdio>
#include <cmath>
#include <vector>
#include <algorithm>
#include <cstring>
using namespace std;
typedef float F;
struct V{F x,y,z;};
static inline V operator+(V a,V b){return{a.x+b.x,a.y+b.y,a.z+b.z};}
static inline V operator-(V a,V b){return{a.x-b.x,a.y-b.y,a.z-b.z};}
static inline V operator*(V a,F s){return{a.x*s,a.y*s,a.z*s};}
static inline V operator*(V a,V b){return{a.x*b.x,a.y*b.y,a.z*b.z};}
static inline F dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
static inline F len(V a){return sqrtf(dot(a,a));}
static inline V norm(V a){return a*(1/len(a));}
static inline F cl(F x,F a=0,F b=1){return x<a?a:x>b?b:x;}
static inline V mix(V a,V b,F t){return a+(b-a)*t;}
static inline F sst(F a,F b,F x){x=cl((x-a)/(b-a));return x*x*(3-2*x);}
struct P{int t;V a,b,u,v,w;F r0,r1,k,m;V bc;F br;};
vector<P> body,gear;
static inline F sd(const P&p,V q){
  if(p.t==0){V d=q-p.a;V l={dot(d,p.u),dot(d,p.v),dot(d,p.w)};V s={l.x/p.b.x,l.y/p.b.y,l.z/p.b.z};V s2={s.x/p.b.x,s.y/p.b.y,s.z/p.b.z};F k0=len(s),k1=len(s2);return k1<1e-6f?-min(p.b.x,min(p.b.y,p.b.z)):k0*(k0-1)/k1;}
  if(p.t==1){V ba=p.b-p.a;F l2=dot(ba,ba),rr=p.r0-p.r1,a2=l2-rr*rr,il2=1/l2;V pa=q-p.a;F y=dot(pa,ba),z=y-l2;V xx=pa*l2-ba*y;F x2=dot(xx,xx),y2=y*y*l2,z2=z*z*l2;F k=(rr>0?1:rr<0?-1:0)*rr*rr*x2;
    if((z>0?1:-1)*a2*z2>k)return sqrtf(x2+z2)*il2-p.r1;if((y>0?1:-1)*a2*y2<k)return sqrtf(x2+y2)*il2-p.r0;return(sqrtf(x2*a2*il2)+y*rr)*il2-p.r0;}
  if(p.t==2){V d=q-p.a;V l={fabsf(dot(d,p.u))-p.b.x+p.r0,fabsf(dot(d,p.v))-p.b.y+p.r0,fabsf(dot(d,p.w))-p.b.z+p.r0};V m={max(l.x,0.f),max(l.y,0.f),max(l.z,0.f)};return len(m)+min(max(l.x,max(l.y,l.z)),0.f)-p.r0;}
  // cilinder a-b straal r0, afronding r1
  V ba=p.b-p.a;F L=len(ba);V n=ba*(1/L);V pa=q-(p.a+p.b)*.5f;F y=dot(pa,n);F x=sqrtf(max(0.f,dot(pa,pa)-y*y));F dx=x-p.r0+p.r1,dy=fabsf(y)-L/2+p.r1;return min(max(dx,dy),0.f)+sqrtf(max(dx,0.f)*max(dx,0.f)+max(dy,0.f)*max(dy,0.f))-p.r1;
}
typedef vector<const P*> L;
static F mapB(V q,const L&l){F d=1e9;for(auto p:l){F lo=len(q-p->bc)-p->br;if(lo>d+.06f)continue;F e=sd(*p,q);F k=p->k;F h=max(k-fabsf(d-e),0.f)/k;d=min(d,e)-h*h*k*.25f;}return d;}
static F mapG(V q,const L&l,int*id=0){F d=1e9;for(auto p:l){F lo=len(q-p->bc)-p->br;if(lo>d)continue;F e=sd(*p,q);if(e<d){d=e;if(id)*id=(int)p->m;}}return d;}
static F mapA(V q,const L&b,const L&g,bool fl){F d=min(mapB(q,b),mapG(q,g));return fl?min(d,q.y):d;}
static void actAt(V q,const L&l,F&act,F&shoe){F s=0,a=0,sh=0;for(auto p:l){if(len(q-p->bc)-p->br>.03f)continue;F w=expf(-max(sd(*p,q),-.02f)/.0032f);s+=w;if(p->m<0)sh+=w;else a+=w*p->m;}act=s?a/s:0;shoe=s?sh/s:0;}

// Afstand, richting, omgevingslicht en afstand per vorm voor een lijst punten.
#include <thread>
static F aoB(V p,V n,const L&B){F o=0,s=1;for(int i=1;i<=5;i++){F h=.012f+.045f*(i-1);F d=mapB(p+n*h,B);o+=max(0.f,h-d)*s;s*=.72f;}return cl(1-2.6f*o);}
int main(){char t[8];while(scanf("%7s",t)==1&&t[0]!='e'){P p;memset(&p,0,sizeof p);
 if(t[0]=='E'){p.t=0;scanf("%f%f%f%f%f%f%f%f%f%f%f%f%f%f",&p.a.x,&p.a.y,&p.a.z,&p.u.x,&p.u.y,&p.u.z,&p.v.x,&p.v.y,&p.v.z,&p.b.x,&p.b.y,&p.b.z,&p.m,&p.k);p.w=cross(p.u,p.v);p.bc=p.a;p.br=max(p.b.x,max(p.b.y,p.b.z));}
 else{p.t=1;scanf("%f%f%f%f%f%f%f%f%f%f",&p.a.x,&p.a.y,&p.a.z,&p.b.x,&p.b.y,&p.b.z,&p.r0,&p.r1,&p.m,&p.k);p.bc=(p.a+p.b)*.5f;p.br=len(p.b-p.a)*.5f+max(p.r0,p.r1);}
 body.push_back(p);}
 getchar();int n;fread(&n,4,1,stdin);vector<V>q(n);fread(q.data(),12,n,stdin);L A;for(auto&p:body)A.push_back(&p);int c=5+body.size();bool big=n>1000000;if(big)c=1;vector<F>o((size_t)n*c);
 auto f=[&](int a,int b){for(int i=a;i<b;i++){F*w=&o[(size_t)i*c];w[0]=mapB(q[i],A);if(big)continue;F e=.0012f;V k1={1,-1,-1},k2={-1,-1,1},k3={-1,1,-1},k4={1,1,1};V m=norm(k1*mapB(q[i]+k1*e,A)+k2*mapB(q[i]+k2*e,A)+k3*mapB(q[i]+k3*e,A)+k4*mapB(q[i]+k4*e,A));w[1]=m.x;w[2]=m.y;w[3]=m.z;w[4]=aoB(q[i],m,A);for(size_t j=0;j<body.size();j++)w[5+j]=sd(body[j],q[i]);}};
 thread T(f,0,n/2);f(n/2,n);T.join();fwrite(o.data(),4,o.size(),stdout);}
