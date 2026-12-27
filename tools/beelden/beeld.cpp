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
static bool hitS(const P&p,V o,V d,F pad){V c=p.bc-o;F t=max(0.f,dot(c,d));V x=o+d*t;return len(x-p.bc)<p.br+pad;}
static void cull(const vector<P>&s,L&l,V o,V d,F pad){l.clear();for(auto&p:s)if(hitS(p,o,d,pad))l.push_back(&p);}
int W,H;V eye,tgt;F fov,gx,gz,gr;V BG={.0056f,.0056f,.0065f};
static F shadow(V o,V d,F mx,F soft){L b,g;cull(body,b,o,d,.05f);cull(gear,g,o,d,.05f);if(b.empty()&&g.empty())return 1;F r=1,t=.012f;for(int i=0;i<48&&t<mx;i++){F h=mapA(o+d*t,b,g,false);if(h<.0008f)return 0;r=min(r,soft*h/t);t+=cl(h,.008f,.12f);}return r*r*(3-2*r);}
static F ao(V p,V n,const L&B,const L&G){F o=0,s=1;for(int i=1;i<=5;i++){F h=.012f+.045f*(i-1);F d=mapA(p+n*h,B,G,true);o+=max(0.f,h-d)*s;s*=.72f;}return cl(1-2.6f*o);}
static V shade(V o,V d,const L&tb,const L&tg,const L&AB,const L&AG,V right,V up,V fw){
  F t=0,mx=14;bool hit=false;V p=o;
  L b,g;for(auto x:tb)if(hitS(*x,o,d,.03f))b.push_back(x);for(auto x:tg)if(hitS(*x,o,d,.01f))g.push_back(x);
  F tf=d.y<-1e-4f?-o.y/d.y:1e9;
  if(!b.empty()||!g.empty())for(int i=0;i<140&&t<mx;i++){p=o+d*t;F h=mapA(p,b,g,false);if(h<.0006f){hit=true;break;}t+=h*.9f;if(t>tf)break;}
  V key=norm(right*-.55f+up*.85f+fw*-.62f),rim=norm(right*.75f+up*.45f+fw*.75f),fill=norm(right*.7f+up*.1f+fw*-.7f);
  if(hit&&t<tf){
    F e=.0009f;V n;{auto f=[&](V q){return mapA(q,b,g,false);};V k1={1,-1,-1},k2={-1,-1,1},k3={-1,1,-1},k4={1,1,1};n=norm(k1*f(p+k1*e)+k2*f(p+k2*e)+k3*f(p+k3*e)+k4*f(p+k4*e));}
    int gid=0;F db=mapB(p,b),dg=mapG(p,g,&gid);V alb;F gloss,spec,em=0,rimk=1;
    if(db<=dg){F a,sh;actAt(p,b,a,sh);V grey={.082f,.083f,.096f},dim={.25f,.032f,.012f},hot={.95f,.062f,.010f};alb=a<.5f?mix(grey,dim,a*2):mix(dim,hot,a*2-1);alb=mix(alb,V{.032f,.032f,.038f},sh);gloss=30;spec=.17f;em=a>.5f?(a-.5f)*.16f:0;}
    else{static const V C[]={{.42f,.42f,.43f},{.030f,.030f,.034f},{.055f,.055f,.062f},{.17f,.17f,.185f},{.62f,.62f,.60f}};alb=C[gid];gloss=gid==0?90:gid==1?18:40;spec=gid==0?.9f:gid==1?.12f:.3f;rimk=gid==1?.7f:1;}
    F A=ao(p,n,AB,AG);F ks=shadow(p+n*.004f,key,4,11);F nk=max(0.f,dot(n,key)),nf=max(0.f,dot(n,fill)),nr=max(0.f,dot(n,rim));F rs=nr>0?shadow(p+n*.004f,rim,3,9):0;
    V v=d*-1;auto sp=[&](V l){return powf(max(0.f,dot(n,norm(l+v))),gloss);};
    V c=alb*(V{2.5f,2.45f,2.4f}*(nk*ks)+V{.30f,.32f,.38f}*(nf*A)+V{.20f,.21f,.25f}*(A*(.55f+.45f*n.y))+V{1.5f,1.55f,1.75f}*(nr*rs));
    c=c+V{1,1,1}*(spec*(sp(key)*ks*.55f+sp(rim)*rs*.6f));
    F fr=powf(1-cl(dot(n,v)),3.5f);c=c+(V{.16f,.17f,.21f}+alb*.35f)*(fr*A*rimk*(.35f+.65f*cl(dot(n,rim)*.7f+.5f)));
    c=c+alb*em;return c;
  }
  // achtergrond: vlak met zachte lichtvlek
  V c=BG;
  if(tf<1e8f&&tf<mx+10){V q=o+d*tf;F r2=((q.x-gx)*(q.x-gx)+(q.z-gz)*(q.z-gz))/(gr*gr);F g0=expf(-r2*1.5f);if(g0>.004f){F ks=shadow(q+V{0,.003f,0},key,4,7);F A=ao(q,V{0,1,0},AB,AG);F lit=(.25f+.75f*ks)*A;c=BG+V{.030f,.030f,.034f}*(g0*lit)-BG*((1-A)*.8f*cl(g0*2));}}
  return c;
}
static F tone(F x){x=max(0.f,x);x=x*(1+x*.12f)/(1+x*.62f);return x<.0031308f?12.92f*x:1.055f*powf(x,1/2.4f)-.055f;}
int main(){
  char t[8];
  while(scanf("%7s",t)==1){
    if(!strcmp(t,"cam")){scanf("%d%d%f%f%f%f%f%f%f%f%f%f",&W,&H,&eye.x,&eye.y,&eye.z,&tgt.x,&tgt.y,&tgt.z,&fov,&gx,&gz,&gr);continue;}
    P p;memset(&p,0,sizeof p);
    if(t[0]=='E'){p.t=0;scanf("%f%f%f%f%f%f%f%f%f%f%f%f%f%f",&p.a.x,&p.a.y,&p.a.z,&p.u.x,&p.u.y,&p.u.z,&p.v.x,&p.v.y,&p.v.z,&p.b.x,&p.b.y,&p.b.z,&p.m,&p.k);p.w=cross(p.u,p.v);p.bc=p.a;p.br=max(p.b.x,max(p.b.y,p.b.z));body.push_back(p);}
    else if(t[0]=='R'){p.t=1;scanf("%f%f%f%f%f%f%f%f%f%f",&p.a.x,&p.a.y,&p.a.z,&p.b.x,&p.b.y,&p.b.z,&p.r0,&p.r1,&p.m,&p.k);p.bc=(p.a+p.b)*.5f;p.br=len(p.b-p.a)*.5f+max(p.r0,p.r1);body.push_back(p);}
    else if(t[0]=='B'){p.t=2;scanf("%f%f%f%f%f%f%f%f%f%f%f%f%f%f",&p.a.x,&p.a.y,&p.a.z,&p.u.x,&p.u.y,&p.u.z,&p.v.x,&p.v.y,&p.v.z,&p.b.x,&p.b.y,&p.b.z,&p.r0,&p.m);p.w=cross(p.u,p.v);p.bc=p.a;p.br=len(p.b);gear.push_back(p);}
    else if(t[0]=='C'){p.t=3;scanf("%f%f%f%f%f%f%f%f%f",&p.a.x,&p.a.y,&p.a.z,&p.b.x,&p.b.y,&p.b.z,&p.r0,&p.r1,&p.m);p.bc=(p.a+p.b)*.5f;p.br=sqrtf(dot(p.b-p.a,p.b-p.a)*.25f+p.r0*p.r0);gear.push_back(p);}
  }
  L AB,AG;for(auto&p:body)AB.push_back(&p);for(auto&p:gear)AG.push_back(&p);
  V fw=norm(tgt-eye),right=norm(cross(fw,V{0,1,0})),up=cross(right,fw);F th=tanf(fov*.5f*M_PI/180);
  auto ray=[&](F x,F y){return norm(fw+right*((x/W*2-1)*th*W/H)+up*((1-y/H*2)*th));};
  vector<V> im((W+1)*(H+1));const int T=16;
  auto tile=[&](int x0,int y0,L&b,L&g){V c=ray(x0+T/2,y0+T/2);F ang=len(ray(x0-1,y0-1)-c)+.002f;b.clear();g.clear();
    for(auto p:AB){V q=p->bc-eye;F tt=dot(q,c);if(len(q-c*tt)<p->br+.03f+ang*(fabsf(tt)+p->br))b.push_back(p);}for(auto p:AG){V q=p->bc-eye;F tt=dot(q,c);if(len(q-c*tt)<p->br+.01f+ang*(fabsf(tt)+p->br))g.push_back(p);}};
  L b,g;
  for(int y0=0;y0<=H;y0+=T)for(int x0=0;x0<=W;x0+=T){tile(x0,y0,b,g);for(int y=y0;y<min(y0+T,H+1);y++)for(int x=x0;x<min(x0+T,W+1);x++)im[y*(W+1)+x]=shade(eye,ray(x,y),b,g,AB,AG,right,up,fw);}
  // hoeken middelen; waar het verschil groot is extra stralen
  vector<unsigned char> out(W*H*3);
  auto lum=[&](V c){return tone(c.x)*.5f+tone(c.y)+tone(c.z)*.5f;};
  for(int y0=0;y0<H;y0+=T)for(int x0=0;x0<W;x0+=T){tile(x0,y0,b,g);for(int y=y0;y<min(y0+T,H);y++)for(int x=x0;x<min(x0+T,W);x++){
    V c[4]={im[y*(W+1)+x],im[y*(W+1)+x+1],im[(y+1)*(W+1)+x],im[(y+1)*(W+1)+x+1]};F lo=9,hi=-9;for(auto&q:c){F l=lum(q);lo=min(lo,l);hi=max(hi,l);}
    V s={0,0,0};auto add=[&](V q,F w){s=s+V{tone(q.x),tone(q.y),tone(q.z)}*w;};
    if(hi-lo>.07f){for(int j=0;j<3;j++)for(int i=0;i<3;i++)add(shade(eye,ray(x+(i+.5f)/3,y+(j+.5f)/3),b,g,AB,AG,right,up,fw),1/9.f);}else for(auto&q:c)add(q,.25f);
    F v[3]={s.x,s.y,s.z};for(int i=0;i<3;i++)out[(y*W+x)*3+i]=(unsigned char)cl(v[i]*255+.5f,0,255);}}
  fwrite(out.data(),1,out.size(),stdout);
}
