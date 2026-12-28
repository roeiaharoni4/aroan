// Product scene as signed distance fields, path traced. 1 unit = 10 cm. y up, camera looks along -z.
#include <metal_stdlib>
using namespace metal;
struct U { uint w,h,frame,spp; float horizon,ppu; int variant; float pad; };
struct Hit { float d; int m; };
static float hash(thread uint &s){ s=s*747796405u+2891336453u; uint r=((s>>((s>>28)+4))^s)*277803737u; r=(r>>22)^r; return float(r)/4294967295.0; }
static float n3(float3 p){ float3 i=floor(p),f=fract(p); f=f*f*(3-2*f);
  auto h=[](float3 q){ q=fract(q*float3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); };
  return mix(mix(mix(h(i),h(i+float3(1,0,0)),f.x),mix(h(i+float3(0,1,0)),h(i+float3(1,1,0)),f.x),f.y),
             mix(mix(h(i+float3(0,0,1)),h(i+float3(1,0,1)),f.x),mix(h(i+float3(0,1,1)),h(i+float3(1,1,1)),f.x),f.y),f.z); }
static float cyl(float3 p,float r,float hh,float e){ float2 q=float2(length(p.xz)-r,abs(p.y)-hh)+e; return min(max(q.x,q.y),0.)+length(max(q,0.))-e; }
static float rbox(float3 p,float3 b,float e){ float3 q=abs(p)-b+e; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-e; }
static float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
static float cap(float3 p,float3 a,float3 b,float r){ float3 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
static float2x2 rot(float a){ float c=cos(a),s=sin(a); return float2x2(float2(c,s),float2(-s,c)); }
static void add(thread Hit &h,float d,int m){ if(d<h.d){h.d=d;h.m=m;} }
// a paper roll standing at the origin of p (base on y=0)
static void roll(thread Hit &H,float3 p,float r,float h,float core,int m){
  float3 q=p-float3(0,h*.5,0); float b=length(q)-length(float2(r,h*.5)); if(b>.4){ add(H,b,m); return; }
  float a=atan2(p.x,p.z); float wob=.006*sin(a*3+p.y*1.3)+.004*sin(a*7);
  float d=cyl(q,r+wob,h*.5,.035); d=max(d,-(length(p.xz)-core));
  add(H,d*.95,m); float c=abs(length(p.xz)-core+.012)-.014; add(H,max(c,abs(q.y)-h*.5+.012),3); }
static void cup(thread Hit &H,float3 p,int stack){
  float b=length(p-float3(0,.8,0))-1.15; if(b>.4){ add(H,b,4); return; }
  float r=length(p.xz); float2 a=float2(.335,.0),c=float2(.5,1.22); float2 q=float2(r,p.y)-a,e=c-a; float t=clamp(dot(q,e)/dot(e,e),0.,1.);
  add(H,length(q-e*t)-.016,4); add(H,max(r-.335,abs(p.y-.07)-.015),4);
  for(int i=0;i<=stack;i++){ float y=1.22+i*.115; add(H,length(float2(r-.5-.012,p.y-y))-.03,4); if(i>0){ float2 a2=float2(.488,y-.12),c2=float2(.503,y); float2 q2=float2(r,p.y)-a2,e2=c2-a2; float t2=clamp(dot(q2,e2)/dot(e2,e2),0.,1.); add(H,length(q2-e2*t2)-.014,4);} } }
// 4 litre jerrycan: square body, ribbed shoulder on the left, loop handle on the right
static void jug(thread Hit &H,float3 p){
  float b=length(p-float3(0,1.5,0))-1.95; if(b>.4){ add(H,b,5); return; }
  float d=rbox(p-float3(0,.92,0),float3(.95,.92,.54),.17);
  float l=rbox(p-float3(-.40,1.92,0),float3(.55,.56,.42),.2);
  float rib=smoothstep(.0,.12,p.y-1.80)*smoothstep(.0,.10,2.36-p.y)*smoothstep(.12,-.02,p.x); l+=.022*rib*sin((p.y+p.x*.22)*44.);
  d=smin(d,l,.26);
  float3 q=p; q.z*=.80; float h=min(min(cap(q,float3(-.05,2.28,0),float3(.30,2.62,0),.185),cap(q,float3(.30,2.62,0),float3(.60,2.62,0),.185)),min(cap(q,float3(.60,2.62,0),float3(.745,2.40,0),.185),cap(q,float3(.745,2.40,0),float3(.755,1.70,0),.19)));
  d=smin(d,h,.16); d+=.014*smoothstep(.035,.0,abs(p.y-.16)); add(H,d*.8,5);
  add(H,cyl(p-float3(-.50,2.52,0),.25,.10,.02),5);
  float a=atan2(p.x+.50,p.z); add(H,cyl(p-float3(-.50,2.76,0),.295+.006*cos(a*30),.165,.045)*.6,6); }
// 750 ml trigger bottle: flat shouldered body, ribbed grip, curved trigger head
static void spray(thread Hit &H,float3 p){
  float b=length(p-float3(0,1.35,0))-1.6; if(b>.4){ add(H,b,7); return; }
  float k=smoothstep(1.10,1.95,p.y); float3 hb=float3(mix(.50,.17,k),1.0,mix(.31,.15,k)); float3 q=p-float3(0,1.0,0);
  float d=rbox(q,hb,mix(.15,.13,k)); d+=.012*sin(p.y*46.)*smoothstep(1.34,1.42,p.y)*smoothstep(1.86,1.78,p.y); add(H,d*.7,7);
  float a=atan2(p.x,p.z); add(H,cyl(p-float3(0,2.08,0),.205+.005*cos(a*28),.12,.03)*.6,8);
  float3 t=p; t.z*=1.12;
  float h=smin(cap(t,float3(.03,2.24,0),float3(.07,2.58,0),.155),cap(t,float3(.09,2.63,0),float3(-.34,2.67,0),.115),.12);
  h=smin(h,cap(t,float3(.12,2.62,0),float3(.31,2.47,0),.085),.12); add(H,h*.9,8);
  float3 n=p-float3(-.51,2.67,0); add(H,cyl(float3(n.y,n.x,n.z),.105,.075,.02),21);
  float tr=smin(cap(t,float3(-.17,2.55,0),float3(-.30,2.32,0),.055),cap(t,float3(-.30,2.32,0),float3(-.29,2.02,0),.045),.05); add(H,tr*.8,21); }
static void bagroll(thread Hit &H,float3 p,float seed){
  float b=length(p)-1.25; if(b>.4){ add(H,b,9); return; }
  float a=atan2(p.y,p.z); float r=.355+.020*n3(float3(p.x*1.7+seed,cos(a)*1.6,sin(a)*1.6+seed))+.012*n3(float3(p.x*5+cos(a)*2.,cos(a)*3.,sin(a)*3.+seed));
  float d=max(length(p.yz)-r,abs(p.x)-.86-.03*n3(float3(p.yz*9,seed))); float s=length(p.yz); d=max(d,-(max(abs(s-.10)-.045,.80-abs(p.x))));
  add(H,d*.72,9); }
static void cloths(thread Hit &H,float3 p,int n,int m){
  float b=length(p-float3(0,.4,0))-1.45; if(b>.4){ add(H,b,m); return; }
  for(int i=0;i<n;i++){ float3 q=p-float3(.02*sin(i*2.3),.105+i*.2,.02*cos(i*3.1)); q.xz=rot(.03*sin(i*4.))*q.xz; float sag=.02*n3(float3(q.xz*2.,i));
    float d=rbox(q+float3(0,sag,0),float3(1.0,.098,.66),.09); float seam=abs(q.y+sag)-.007; d=max(d,-max(seam,-(q.z-.45))); d+=.006*n3(q*38.); add(H,d*.8,m);} }
static float tc(float3 p,float3 a,float3 b,float r0,float r1){ float3 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(r0,r1,h); }
static float hand(float3 p){
  float3 f=float3(p.x,p.y,p.z*1.25);
  float g=smin(cap(f,float3(-.16,.95,0),float3(-.11,.45,0),.21),cap(f,float3(.15,.93,0),float3(.10,.45,0),.21),.16); g=smin(g,cap(f,float3(0,.45,0),float3(0,-.6,0),.235),.16);
  float k=.055;
  g=smin(g,min(tc(f,float3(-.27,1.05,0),float3(-.36,1.42,.03),0.098,0.088),tc(f,float3(-.36,1.42,.03),float3(-.39,1.70,.10),0.088,0.080)),k);
  g=smin(g,min(tc(f,float3(-.09,1.10,0),float3(-.11,1.56,.03),0.104,0.093),tc(f,float3(-.11,1.56,.03),float3(-.11,1.92,.10),0.093,0.084)),k);
  g=smin(g,min(tc(f,float3(.10,1.10,0),float3(.14,1.52,.03),0.102,0.091),tc(f,float3(.14,1.52,.03),float3(.17,1.84,.12),0.091,0.082)),k);
  g=smin(g,min(tc(f,float3(.27,1.02,0),float3(.36,1.34,.04),0.090,0.080),tc(f,float3(.36,1.34,.04),float3(.42,1.56,.13),0.080,0.072)),k);
  g=smin(g,min(tc(f,float3(-.20,.62,.05),float3(-.50,.92,.12),0.121,0.106),tc(f,float3(-.50,.92,.12),float3(-.66,1.20,.12),0.106,0.092)),.12);
  g+=.012*n3(float3(p.x*9.,p.y*6.,p.z*8.))+.010*sin(p.y*34.+p.x*9.)*smoothstep(.55,.30,p.y)*smoothstep(-.1,.1,p.y); 
  return max(g,-.02-p.y)*.6; }
static void glovebox(thread Hit &H,float3 p,int m){
  float b=length(p-float3(0,.95,0))-1.65; if(b>.4){ add(H,b,m); return; }
  float d=rbox(p-float3(0,.62,0),float3(1.15,.62,.42),.02); float2 e=(p.xz-float2(.1,.0))/float2(.62,.17); float ring=max(abs((length(e)-1.)*.17)-.012,1.225-p.y); add(H,max(d,-ring),m);
 }
// two reams of A4, a pen pot on top
constant float RA[2]={-.10,.07}; constant float3 PEN[4]={float3(-.10,.98,.05),float3(.09,1.06,-.06),float3(.12,.92,.10),float3(-.03,1.10,-.10)};
static float3 reamP(float3 p,int i){ float3 q=p-float3(i==0?0.:.04,.265+i*.525,0); q.xz=rot(RA[i])*q.xz; return q; }
constant float3 POT=float3(-.72,1.05,-.12);
static void office(thread Hit &H,float3 p){
  float b=length(p-float3(0,1.0,0))-1.9; if(b>.4){ add(H,b,14); return; }
  for(int i=0;i<2;i++){ float3 q=reamP(p,i); float d=rbox(q,float3(1.16,.255,.80),.035); d+=.006*n3(q*float3(2.,5.,2.)); add(H,d*.9,14); }
  float3 q=p-POT; float o=cyl(q-float3(0,.33,0),.29,.33,.03); o=max(o,-cyl(q-float3(0,.46,0),.245,.41,.01)); add(H,o,15);
  for(int i=0;i<4;i++){ float3 t=PEN[i]; float3 a=float3(-t.x*.6,.06,-t.z*.6),e=float3(t.x*1.7,t.y,t.z*1.7); add(H,cap(q,a,e,.050),16+i); float3 u=normalize(e-a); add(H,cap(q,e,e+u*.07,.024),16+i); add(H,cap(q,e-u*.36+float3(0,0,.066),e-u*.04+float3(0,0,.066),.014),20); } }
// variant bit 8 = school: tub of wet cloths, hand soap, four toilet rolls
constant float3 TP[4]={float3(1.57,.5,2.30),float3(2.53,.5,2.34),float3(2.05,.5,1.50),float3(2.08,1.31,2.10)};
constant float3 SO=float3(.02,0,2.85);
static void tub(thread Hit &H,float3 p){
  float b=length(p-float3(0,1.2,0))-1.8; if(b>.4){ add(H,b,23); return; }
  float r=1.0+.17*p.y/2.2; add(H,cyl(p-float3(0,1.1,0),r,1.1,.05)*.95,23);
  add(H,cyl(p-float3(0,1.93,0),1.235,.12,.03),23); add(H,cyl(p-float3(0,2.17,0),1.20,.13,.05),24); add(H,cyl(p-float3(0,2.30,0),1.04,.03,.02),24);
  float3 q=p-float3(0,1.93,0);
  add(H,rbox(float3(abs(q.x)-1.27,q.y,q.z),float3(.07,.10,.12),.03),23); }
static void soap(thread Hit &H,float3 p){
  float b=length(p-float3(0,.95,0))-1.2; if(b>.4){ add(H,b,25); return; }
  float k=smoothstep(.95,1.32,p.y); add(H,rbox(p-float3(0,.63,0),float3(mix(.40,.17,k),.63,mix(.27,.17,k)),.15)*.7,25);
  add(H,cyl(p-float3(0,1.34,0),.165,.09,.02),26); add(H,cyl(p-float3(0,1.50,0),.055,.12,.01),26);
  add(H,min(cyl(p-float3(0,1.66,0),.15,.055,.03),cap(p,float3(0,1.67,0),float3(-.36,1.66,.14),.050)),26); }
static float podium(float3 p,float r,float h){ return cyl(p-float3(0,h*.5,0),r,h*.5,.05); }
constant float3 PD[5]={float3(-2.95,2.0,-1.0),float3(2.95,2.0,-1.0),float3(0,1.25,.1),float3(-2.0,.5,2.0),float3(2.05,.5,2.0)};
constant float PR[5]={1.75,1.75,1.72,1.3,1.42};
// variant bit 16 = plain floor for cut-outs: the whole order, or one item (v>>8 = its id). bit 32 = white mask of the items.
// Every item keeps its own coordinates; only this shift says where it stands.
enum { TOWEL=1, BIG, ROLL, JUG, SPRAY, CUPS, GLOVES, OFFICE, BAGS, SOAP, CARTON, TUB, PYRAMID };
constant float3 HOME[14]={float3(0),float3(-2.12,2,-.72),float3(0,1.25,.1),float3(.02,0,2.62),float3(3.55,2,-1.15),float3(2.02,2,-.62),float3(-2.,.5,2.05),float3(-2.,.5,2.1),float3(2.1,.5,2.),float3(2.1,.5,2.05),float3(.02,0,2.85),float3(0),float3(0,1.25,.1),float3(2.05,.5,2.05)};
constant float3 SPOT[14]={float3(0),float3(-2.95,0,-.9),float3(0,2.72,-1.3),float3(2.95,0,1.75),float3(3.0,0,-.8),float3(4.45,0,-.55),float3(1.05,0,1.65),float3(-1.25,0,1.75),float3(-3.75,0,1.45),float3(-4.95,0,-1.),float3(5.35,0,.45),float3(0,0,-1.3),float3(0),float3(0)};
static float3 sh(int id,int v){ if(!(v&16)) return float3(0); return ((v>>8)?float3(0):SPOT[id])-HOME[id]; }
static int owner(int m,int v){ switch(m){ case 2: return TOWEL; case 11: return BIG; case 13: return ROLL; case 5: return JUG; case 7: return SPRAY; case 12: return GLOVES; case 14: return OFFICE; case 23: return TUB; case 25: return SOAP; case 27: return PYRAMID; case 28: return CARTON; } return 0; }
static Hit plainMap(float3 p,int v){
  Hit H; H.d=p.y; H.m=0; int so=v>>8;
  auto on=[&](int i){ return so==i||(so==0&&i<TUB); };
  if(on(TOWEL)) roll(H,p-sh(TOWEL,v)-float3(-2.12,2.0,-.72),.88,2.05,.2,2);
  if(on(BIG)) roll(H,p-sh(BIG,v)-float3(0,1.25,.1),1.42,1.95,.24,11);
  if(on(ROLL)){ float3 q=p-sh(ROLL,v)-float3(.02,.62,2.62); q.xz=rot(.42)*q.xz; q=float3(q.x,q.z+.5,-q.y); roll(H,q,.62,1.02,.23,13); }
  if(on(JUG)){ float3 j=p-sh(JUG,v)-float3(3.55,2.0,-1.15); j.xz=rot(-.18)*j.xz; jug(H,j); }
  if(on(SPRAY)){ float3 q=p-sh(SPRAY,v)-float3(2.02,2.0,-.62); q.xz=rot(.2)*q.xz; spray(H,q); }
  if(on(CUPS)){ float3 q=p-sh(CUPS,v); cup(H,q-float3(-2.58,.5,1.75),5); cup(H,q-float3(-1.42,.5,1.72),2); cup(H,q-float3(-1.98,.5,2.55),0); }
  if(on(GLOVES)){ float3 g=p-sh(GLOVES,v)-float3(-2.0,.5,2.1); g.xz=rot(.12)*g.xz; glovebox(H,g,12); }
  if(on(OFFICE)) office(H,p-sh(OFFICE,v)-float3(2.1,.5,2.0));
  if(on(BAGS)){ float3 t=p-sh(BAGS,v)-float3(2.1,.5,2.05); t.xz=rot(-.62)*t.xz; bagroll(H,t-float3(0,.37,.40),1); bagroll(H,t-float3(.04,.37,-.36),5); bagroll(H,t-float3(-.03,1.0,.02),9); }
  if(on(SOAP)){ float3 q=p-sh(SOAP,v)-SO; q.xz=rot(-.12)*q.xz; soap(H,q); }
  if(on(TUB)) tub(H,p-sh(TUB,v)-float3(0,1.25,.1));
  if(on(PYRAMID)) for(int i=0;i<4;i++) roll(H,p-sh(PYRAMID,v)-TP[i],.44,.80,.13,27);
  if(on(CARTON)){ float3 q=p-sh(CARTON,v)-float3(0,1.36,0); float d=rbox(q,float3(1.95,1.36,1.25),.03); d+=.006*n3(q*float3(1.5,2.,1.5)); d+=.012*smoothstep(.022,.0,abs(q.z))*step(1.3,q.y); add(H,d*.9,28); }
  return H; }
static Hit map(float3 p,int v){
  if(v&16) return plainMap(p,v);
  Hit H; H.d=p.y; H.m=0; if(v&4){ add(H,hand(float3(p.x,p.y,p.z)/2.6)*2.6,22); return H; } for(int i=0;i<5;i++) add(H,podium(p-float3(PD[i].x,0,PD[i].z),PR[i],PD[i].y),1);
  roll(H,p-float3(-3.62,2.0,-1.15),.88,2.05,.2,10); roll(H,p-float3(-2.12,2.0,-.72),.88,2.05,.2,2);
  if(v&8){ tub(H,p-float3(0,1.25,.1)); float3 q=p-SO; q.xz=rot(-.12)*q.xz; soap(H,q); for(int i=0;i<4;i++) roll(H,p-TP[i],.44,.80,.13,27); }
  else { roll(H,p-float3(0,1.25,.1),1.42,1.95,.24,11); float3 q=p-float3(.02,.62,2.62); q.xz=rot(.42)*q.xz; q=float3(q.x,q.z+.5,-q.y); roll(H,q,.62,1.02,.23,13); }
  float3 j=p-float3(3.55,2.0,-1.15); j.xz=rot(-.18)*j.xz; jug(H,j);
  float3 s=p-float3(2.02,2.0,-.62); s.xz=rot(.2)*s.xz; spray(H,s);
  if((v&1)==0){ cup(H,p-float3(-2.58,.5,1.75),5); cup(H,p-float3(-1.42,.5,1.72),2); cup(H,p-float3(-1.98,.5,2.55),0); }
  else { float3 g=p-float3(-2.0,.5,2.1); g.xz=rot(.12)*g.xz; glovebox(H,g,12); }
  if(v&1){ float3 t=p-float3(2.1,.5,2.05); t.xz=rot(-.62)*t.xz; bagroll(H,t-float3(0,.37,.40),1); bagroll(H,t-float3(.04,.37,-.36),5); bagroll(H,t-float3(-.03,1.0,.02),9); }
  else if(!(v&8)) { office(H,p-float3(2.1,.5,2.0)); }
  return H; }
static float3 nrm(float3 p,int v){ float2 e=float2(1,-1)*.0016; return normalize(e.xyy*map(p+e.xyy,v).d+e.yyx*map(p+e.yyx,v).d+e.yxy*map(p+e.yxy,v).d+e.xxx*map(p+e.xxx,v).d); }
static bool march(float3 o,float3 d,int v,float mx,thread float &t,thread int &m){
  t=.002; for(int i=0;i<150;i++){ float3 p=o+d*t; if(p.y>6.&&d.y>0.) return false; Hit h=map(p,v); if(h.d<.0007*max(1.,t*.12)){ m=h.m; return true; } t+=h.d; if(t>mx) return false; } m=1; return false; }
static float3 sky(float3 o,float3 d,texture2d<float> env,sampler S,int v){
  // the room behind is a picture on a far wall; everything else is a big soft white ceiling
  float3 soft=mix(float3(.78,.84,.78),float3(1.12,1.12,1.06),smoothstep(-.1,.7,d.y))*(.40+.22*smoothstep(.5,-.6,d.x));
  if(v&16) return soft;
  if(d.z<-.02){ float t=(-26.-o.z)/d.z; float3 q=o+d*t; float2 uv=float2(q.x/52.+.5,1.-(q.y)/30.); float k=smoothstep(1.,.86,abs(uv.x-.5)*2.)*smoothstep(-.02,.1,uv.y)*step(uv.y,1.2);
    float3 c=pow(env.sample(S,clamp(uv,.002,.998),level(0)).rgb,2.2)*((v&2)?.62:1.5); return mix((v&2)?soft*.35:soft,c,k); }
  return soft; }
static float3 cosdir(float3 n,thread uint &s){ float a=6.28318*hash(s),z=2*hash(s)-1; float r=sqrt(max(0.,1-z*z)); return normalize(n+float3(r*cos(a),r*sin(a),z)*.999); }
kernel void trace(texture2d<float,access::read_write> out[[texture(0)]],texture2d<float> env[[texture(1)]],texture2d<float> lab[[texture(2)]],constant U &u[[buffer(0)]],uint2 g[[thread_position_in_grid]]){
  constexpr sampler S(filter::linear,address::clamp_to_edge,mip_filter::linear);
  uint s=(g.x*1973u+g.y*9277u+u.frame*26699u)|1u; for(int i=0;i<3;i++) hash(s);
  const float D=16.5,CY=4.3; float3 sum=0; const float3 L=normalize(float3(-.62,.95,.62));
  for(uint k=0;k<u.spp;k++){
    float2 px=float2(g)+float2(hash(s),hash(s)); float3 o=float3(0,CY,D);
    float3 d=normalize(float3((px.x-u.w*.5)/u.ppu,(u.horizon-px.y)/u.ppu,-D)); float3 thr=1,col=0; bool spec=true;
    for(int b=0;b<5;b++){
      float t; int m; if(!march(o,d,u.variant,70.,t,m)){ if(u.variant&32) break; col+=thr*sky(o,d,env,S,u.variant); break; }
      if(u.variant&32){ col=m!=0?float3(9):float3(0); break; }
      if(m==0&&b==0&&!(u.variant&16)){ float fz=smoothstep(-3.,-13.,(o+d*t).z); if(hash(s)<fz){ float3 e=d; e.y=abs(e.y)*.6+.02; col+=thr*sky(o,normalize(e),env,S,u.variant)*.93; break; } }
      float3 p=o+d*t,n=nrm(p,u.variant); float3 a=.8; float3 wp=p; p-=sh(owner(m,u.variant),u.variant); float rough=.5,f0=.04; float gloss=1;
      float3 lp; float ang;
      auto label=[&](float4 r,float2 uv,float3 base){ if(uv.x<0||uv.x>1||uv.y<0||uv.y>1) return base; float4 c=lab.sample(S,r.xy+uv*r.zw,level(.4)); return mix(base,pow(c.rgb,2.2),c.a); };
      switch(m){
        case 0: if(u.variant&16){ a=.78; gloss=0; break; } a=(u.variant&8)?float3(.74,.70,.55):(u.variant&2)?float3(.035,.115,.075):float3(.50,.60,.52); rough=.17; f0=.07; break;
        case 1: a=(u.variant&8)?float3(.90,.60,.10):(u.variant&2)?float3(.040,.150,.095):float3(.50,.68,.56); rough=.40; break;
        case 2: case 10: case 11: { float3 c=m==2?float3(-2.12,2.0,-.72):m==10?float3(-3.62,2.0,-1.15):float3(0,1.25,.1); float R=m==11?1.42:.88,Hh=m==11?1.95:2.05; lp=p-c; a=float3(.86,.855,.83); rough=.9; gloss=.25;
          if(abs(n.y)<.6){ ang=atan2(lp.x,lp.z)*R; float2 q=float2(ang,lp.y)*7.5; float2 f=fract(q+float2(step(1.,fmod(floor(q.y)+200.,2.))*.5,0))-.5; float dots=smoothstep(.34,.12,length(f)); a*=1-.045*dots; n=normalize(n+float3(cos(ang/R),0,-sin(ang/R))*f.x*dots*.16+float3(0,1,0)*f.y*dots*.16);
            if(m==11) a=label(float4(0,0,.5,.375),float2(ang/1.5+.5,1-(lp.y-.42)/1.125),a); if(m==2) a=label(float4(.5,0,.5,.375),float2((ang-.12)/1.1+.5,1-(lp.y-.55)/.825),a); }
          else { float r=length(lp.xz); float w=sin((r+.012*sin(atan2(lp.x,lp.z)*3.))*150.); a*=.955+.035*w; float3 rd=float3(lp.x,0,lp.z)/max(r,.01); n=normalize(n+rd*w*.10); } break; }
        case 13: { float3 q=p-float3(.02,.62,2.62); q.xz=rot(.42)*q.xz; float3 nn=n; nn.xz=rot(.42)*nn.xz; a=float3(.86,.855,.83); rough=.9; gloss=.25;
          if(abs(nn.z)>.6){ float rr=length(q.xy); float w=sin((rr+.010*sin(atan2(q.x,q.y)*3.))*170.); a*=.95+.04*w; float3 rd=float3(q.x,q.y,0)/max(rr,.01); rd.xz=rot(-.42)*rd.xz; n=normalize(n+rd*w*.10); }
          else { float aa=atan2(q.x,q.y)*.62; float2 f=fract(float2(aa,q.z)*8.)-.5; a*=1-.05*smoothstep(.34,.1,length(f)); } break; }
        case 3: a=float3(.46,.33,.20); rough=.8; gloss=.4; break;
        case 4: a=float3(.88,.875,.855); rough=.38; break;
        case 5: { a=float3(.030,.30,.66); rough=.2; float3 q=p-float3(3.55,2.0,-1.15); q.xz=rot(-.18)*q.xz; if(q.z>.5) a=label(float4(0,.375,.5,.5),float2((q.x+.80)/1.6,1-(q.y-.26)/1.36),a); break; }
        case 6: a=float3(.88,.89,.88); rough=.25; break;
        case 7: { a=float3(.88,.89,.88); rough=.18; float3 q=p-float3(2.02,2.0,-.62); q.xz=rot(.2)*q.xz; if(q.z>.2) a=label(float4(.5,.375,.25,.34375),float2(q.x/.84+.5,1-(q.y-.12)/1.12),a); break; }
        case 8: a=float3(.025,.17,.10); rough=.25; break;
        case 23: { a=float3(.88,.885,.875); rough=.22; float3 q=p-float3(0,1.25,.1); if(q.z>.2&&q.y<1.8) a=label(float4(.75,.6021,.25,.1875),float2(atan2(q.x,q.z)*1.08/2.0+.5,1-(q.y-.17)/1.5),a); break; }
        case 24: a=float3(.012,.035,.19); rough=.22; break;
        case 25: { a=float3(.80,.09,.20); rough=.16; float3 q=p-SO; q.xz=rot(-.12)*q.xz; if(q.z>.15) a=label(float4(.75,.8125,.125,.15625),float2(q.x/.62+.5,1-(q.y-.17)/.775),a); break; }
        case 26: a=float3(.88,.89,.88); rough=.22; break;
        case 27: { int k=0; float bd=9; for(int i=0;i<4;i++){ float3 q=p-TP[i]; float e=max(length(q.xz)-.44,max(q.y-.8,-q.y)); if(e<bd){bd=e;k=i;} } float3 q=p-TP[k]; a=float3(.87,.865,.84); rough=.9; gloss=.25; float an=atan2(q.x,q.z);
          if(abs(n.y)>.6){ float rr=length(q.xz); float w=sin((rr+.008*sin(an*3.))*190.); a*=.955+.035*w; n=normalize(n+float3(q.x,0,q.z)/max(rr,.01)*w*.1); } else { float2 f=fract(float2(an*.44,q.y)*9.)-.5; a*=1-.05*smoothstep(.34,.1,length(f)); } break; }
        case 28: { a=float3(.60,.40,.215); rough=.75; gloss=.4; float3 q=p-float3(0,1.36,0); a*=.97+.05*n3(q*float3(3.,40.,3.));
          if(q.y>1.33){ float k=smoothstep(.30,.27,abs(q.z)); a=mix(a,float3(.70,.52,.32),k); if(abs(q.z)<.012) a*=.75; } else if(q.z>1.2){ float k=smoothstep(.30,.29,abs(q.x))*0.; a=mix(a,float3(.70,.52,.32),k); a=label(float4(0,.875,.5,.125),float2((q.x+2.2)/4.4,1-(q.y-.12)/1.1),a); } break; }
        case 21: a=float3(.93,.40,.02); rough=.25; break;
        case 22: a=float3(.07,.27,.66); rough=.42; break;
        case 9: a=float3(.010,.011,.012); rough=.17; f0=.09; break;
        case 14: { a=float3(.87,.875,.86); rough=.3; float3 c=p-float3(2.1,.5,2.0); int i=c.y>.527?1:0; float3 q=reamP(c,i);
          if(q.z>.76) a=label(float4(.75,.375,.25,.0547),float2((q.x+1.16)/2.32,1-(q.y+.255)/.51),a); else if(q.y>.23) a=label(float4(.75,.4297,.25,.1724),float2((q.x+1.16)/2.32,(q.z+.8)/1.6),a); break; }
        case 15: a=float3(.035,.15,.09); rough=.28; break;
        case 16: a=float3(.02,.10,.50); rough=.2; break; case 17: a=float3(.90,.20,.07); rough=.2; break;
        case 18: a=float3(.93,.66,.07); rough=.2; break; case 19: a=float3(.02,.02,.022); rough=.2; break; case 20: a=float3(.75,.77,.78); rough=.2; f0=.3; break;
        case 12: { a=float3(.015,.13,.34); rough=.32; float3 q=p-float3(-2.0,.5,2.1); q.xz=rot(.12)*q.xz; if(q.z>.41) a=label(float4(.5,.875,.25,.125),float2((q.x+1.15)/2.3,1-q.y/1.24),a); break; }
      }
      p=wp; if(dot(n,d)>0) n=-n; float fr=(f0+(1-f0)*pow(1-max(0.,-dot(n,d)),5.)*(1-rough*.75))*gloss; float3 q=p+n*.004;
      if(hash(s)<fr){ float3 r=reflect(d,n); d=normalize(r+cosdir(r,s)*rough*rough*1.3); if(dot(d,n)<0) d=reflect(d,n); o=q; spec=true; continue; }
      thr*=a; // direct sun through a big window: soft disc
      float3 l=normalize(L+(cosdir(L,s)-L)*.075); float nl=dot(n,l); if(nl>0){ float tt; int mm; if(!march(q,l,u.variant,25.,tt,mm)) col+=thr*nl*float3(2.35,2.16,1.80); }
      d=cosdir(n,s); o=q; thr*=.80; spec=false;
      if(b>1){ float pp=max(thr.x,max(thr.y,thr.z)); if(hash(s)>pp) break; thr/=pp; }
    }
    sum+=min(col,float3(6)); }
  float4 old=u.frame==0?float4(0):out.read(g); out.write(old+float4(sum,u.spp),g); }
