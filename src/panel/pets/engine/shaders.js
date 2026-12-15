export const vert=String.raw`#version 300 es
precision highp float;
precision highp int;
in vec2 anchorUV, flow;
in vec4 tangents;
vec2 uv;
uniform vec4 sweep; // segment position, turn velocity, side shoe support, profile end
out vec2 peer;
out float phaseAt;
uniform vec4 clocked; // character clock, sub-view yaw, nominal yaw, head pitch
uniform vec4 lips, eyeA,eyeB,eyeC,eyeD;
uniform int other;
uniform vec4 upper;   // pivot height, head roll, wrist left, wrist right
uniform vec4 phase;   // heel beat, flow, run, jump and shoulder recoil
uniform vec4 posture; // hip x/y, spine tilt, shift in skirt
uniform vec4 hands;

uniform ivec2 who;
uniform vec4 work;
uniform vec4 shoe;    // ankle xy, rotation, rear-leg shade
uniform vec4 cut;     // pivot x, seam y, pivot y, radius
uniform int layer;
out vec2 pixel;
out float light;
vec2 rotate(vec2 v,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*v;}
float anchor(vec2 loc,vec2 r){return 1.-smoothstep(.20,1.,length((uv-loc)/r));}
void main(){
 float t=clocked.x, yaw=clocked.y, az=clocked.z, pitch=clocked.w;
 float jaw=upper.x, roll=upper.y;
 float rhythm=phase.x, wind=phase.y, running=phase.z, recoil=phase.w;
 float reach=work.x,swing=work.y,effort=work.z,flap=work.w;
 int i=who.x,d=who.y;
 // The dynamic rig is evaluated once, after both drawings have been
 // registered. Small phase offsets let the eyes lead the cloth and hair.
 float a=sweep.x;
 float lead=.058*(1.-smoothstep(jaw-28.,jaw+46.,anchorUV.y));
 float drag=.062*smoothstep(252.,400.,anchorUV.y)+
    .061*smoothstep(70.,164.,abs(anchorUV.x-240.))*smoothstep(145.,305.,anchorUV.y);
 float phaseEase=4.*a*(1.-a);
 phaseAt=a+sweep.y*(lead-drag)*phaseEase*phaseEase;
 pixel=anchorUV-.5*flow;peer=anchorUV+.5*flow;
 uv=mix(pixel,peer,phaseAt);
 float faceLock=0.;
 // Hold a curved facial patch between the three landmarks on two
 // frontal views. A cheek can narrow under the bangs. A lip or eyelid
 // should never be dragged sideways by a changing hair silhouette.
 if(layer==0&&(d==0||d==1)&&a>.00001){
  float u=phaseAt;
  vec4 L=mix(eyeA,eyeC,u),R=mix(eyeB,eyeD,u);
  vec2 mouth=mix(lips.xy,lips.zw,u);
  vec2 middle=(L.xy+R.xy)*.5;
  float side=smoothstep(.09,.91,(uv.x-L.x)/(R.x-L.x));
  vec2 left=eyeC.xy-eyeA.xy+(eyeC.zw-eyeA.zw)*clamp((uv-L.xy)/L.zw,vec2(-1.),vec2(1.));
  vec2 right=eyeD.xy-eyeB.xy+(eyeD.zw-eyeB.zw)*clamp((uv-R.xy)/R.zw,vec2(-1.),vec2(1.));
  float down=smoothstep(middle.y+4.,mouth.y-1.,uv.y);
  vec2 shift=mix(mix(left,right,side),lips.zw-lips.xy,down);
  vec2 dxy=uv-mix(middle,mouth,down*.6);
  float cheek=1.-smoothstep(54.,95.,abs(dxy.x));
  float extent=smoothstep(middle.y-68.,middle.y-26.,uv.y)*(1.-smoothstep(mouth.y+11.,mouth.y+47.,uv.y));
  faceLock=cheek*extent;
  pixel=mix(pixel,uv-u*shift,faceLock);
  peer=mix(peer,uv+(1.-u)*shift,faceLock);
 }
 // In a 3/4 -> profile turn the second eye is occluded, not stretched
 // over the nose. Project that small curved surface separately, keeping
 // the profile lip, iris and the contours of the jaw on the near side.
 if(layer==0&&(d==7||d==2)&&a>.00001){
  bool right=d==7;
  vec4 eye0=eyeA;
  vec4 eye1=right?eyeC:eyeD;
  vec4 eye=mix(eye0,eye1,phaseAt);
  vec2 mouth=mix(lips.xy,lips.zw,phaseAt);
  vec2 rel=uv-eye.xy;
  float x=rel.x*(right?1.:-1.);
  float mask=smoothstep(-46.,-15.,x)*(1.-smoothstep(54.,94.,x))*
    smoothstep(-70.,-28.,rel.y)*(1.-smoothstep(29.,69.,rel.y));
  faceLock=mask;
  float lower=smoothstep(5.,27.,rel.y);
  vec2 lever=uv-mouth;
  vec2 rateA=eye0.zw/eye.zw,rateB=eye1.zw/eye.zw;
  vec2 reachA=rel+(rateA-1.)*clamp(rel,vec2(-23.,-19.),vec2(22.,16.));
  vec2 reachB=rel+(rateB-1.)*clamp(rel,vec2(-23.,-19.),vec2(22.,16.));
  vec2 projectA=mix(eye0.xy+reachA,lips.xy+lever,lower);
  vec2 projectB=mix(eye1.xy+reachB,lips.zw+lever,lower);
  // Narrow the far eyelid as it approaches the rim. Its centre follows
  // the turning face, instead of sliding out across the nose in one frame.
  float towards=right?phaseAt:1.-phaseAt,sgn=right?1.:-1.;
  vec4 farEye=right?eyeB:eyeC;
  vec4 nearEye=right?eyeA:eyeD;
  float gap=abs(farEye.x-nearEye.x);
  float projectedGap=mix(gap,23.,towards);
  float start=eye.z*.81;
  float pin=smoothstep(start,max(start+7.,projectedGap-farEye.z*.66),x)
            *(1.-smoothstep(12.,30.,abs(rel.y)));
  float fx=farEye.x+sgn*(x-projectedGap)/max(.58,1.-.72*towards);
  if(right)projectA.x=mix(projectA.x,fx,pin);
  else projectB.x=mix(projectB.x,fx,pin);
  pixel=mix(pixel,projectA,mask*(right?.91:1.));
  peer=mix(peer,projectB,mask*(right?1.:.91));
 }
 vec2 q=uv+phaseAt*(1.-phaseAt)*mix(tangents.xy,-tangents.zw,phaseAt)*(1.-.71*faceLock);
 float x=q.x-240.,y=q.y,ax=abs(x),side=sign(x);
 float face=sin(az),front=cos(az);
 light=1.;
 if(layer==0){
  float head=1.-smoothstep(jaw-21.,jaw+36.+.077*ax,y);
  float edge=smoothstep(71.,165.,ax);
  float mane=smoothstep(133.,287.,y)*smoothstep(58.,150.,ax-face*(-25.));
  float trailing=smoothstep(167.,397.,y)*smoothstep(52.,141.,ax);
  float ear=1.-smoothstep(54.,122.,y);
  // Keep independent look, pitch and roll on the registered head.
  float centre=10.*face;
  vec2 r=q-vec2(240.+centre,jaw);
  float radius=114.;
  float z=sqrt(max(0.,radius*radius-.86*min(dot(vec2(r.x,.53*(r.y+87.)),vec2(r.x,.53*(r.y+87.))),radius*radius)));
  float depth=19.+(z-19.)*head;
  float angle=yaw*.44;
  float dx=(cos(angle)-1.)*r.x+sin(angle)*depth*(.91-.47*abs(face));
  q.x+=dx*(1.-.5*edge);
  q.y+=head*(depth*.33*pitch+3.*pitch)+ear*(recoil*.48+sin(t*3.57+x*.009)*.72);
  vec2 v=q-vec2(240.+centre,jaw);
  q+=head*(rotate(v,roll)-v);
  q.x+=ear*(wind*3.+sin(t*3.26+side*.7)*.88);
  // Independent wrist targets. Paired hands are constrained together on
  // the open book, clasped cuffs and fan to keep rigid props in register.
  float left=anchor(hands.xy,vec2(67.,69.));
  float right=anchor(hands.zw,vec2(68.,73.));
  float wl=upper.z,wr=upper.w;
  float joined=i==1||i==2?1.:i==3?0.:smoothstep(.74,1.,abs(face));
  float both=max(left,right);
  if(i==2)both=max(both,anchor(.5*(hands.xy+hands.zw)-vec2(0.,23.),vec2(68.,79.))*smoothstep(-.3,.32,front));
  vec2 centreHand=.5*(hands.xy+hands.zw),dv=uv-centreHand;
  vec2 together=both*(vec2(6.*swing*face+reach*6.,-(wl+wr)*.5+rhythm*2.)
            +rotate(dv,swing*.052+effort*.056)-dv);
  if(i==5){
   float fan=anchor(hands.xy-vec2(9.,29.),vec2(85.,75.))*smoothstep(.02,.62,front);
   vec2 rel=uv-hands.xy;
   q+=fan*(rotate(rel,-effort*(.09+.13*sin(t*5.))+.033*rhythm)-rel);
   left=max(left,fan);
  }
  vec2 separate=left*vec2(9.*swing+reach*5.,6.*rhythm-wl)+right*vec2(-9.*swing+reach*5.,-6.*rhythm-wr);
  q+=mix(separate,together,joined)*smoothstep(-.67,0.,front);
  // Spring chains in the hair. The wing, cat ears, fin, bows and tassel
  // have separate rest pivots from the two main pendula.
  float lag=sin(t*2.64+y*.018+side*.87);
  float windWeight=1.-smoothstep(-130.,109.,x*face);
  q.x+=mane*(side*lag*2.31+wind*(7.+17.*trailing)*(.36+windWeight*.86)+side*recoil*3.6);
  q.y+=trailing*(side*rhythm*4.3-abs(wind)*(8.+9.*windWeight)+lag*2.84-recoil*5.);
  if(i==1){
   float wing=anchor(vec2(240.+side*143.-face*44.,290.),vec2(76.,69.));
   vec2 diff=uv-vec2(240.+side*92.-face*39.,303.);
   q+=wing*(rotate(diff,-side*(flap*.19+.026*sin(t*3.7)+rhythm*.039))-diff);
  }else if(i==3){
   float earFlick=anchor(vec2(240.+side*92.,76.),vec2(56.,72.));
   q.x+=side*earFlick*(rhythm*2.4+sin(t*4.2+side)*1.63+recoil*3.);
   q.y-=earFlick*(2.*recoil+1.6*rhythm*side);
   float tail=anchor(vec2(mix(360.,240.-face*129.,smoothstep(0.,.68,abs(face))),340.),vec2(77.,89.));
   q+=tail*vec2(sin(t*3.6+side)*6.+3.8*wind,6.*sin(t*3.6+.6));
  }else if(i==0){
   float fin=anchor(vec2(240.+side*133.-face*40.,189.),vec2(77.,54.));
   q.y+=fin*(3.*sin(t*2.7+side)+4.*rhythm*side-5.*recoil);
   q.y+=anchor(vec2(240.+mix(-face*156.,156.,smoothstep(.71,.998,front)),362.),vec2(86.,56.))*(5.*sin(t*3.3)-4.*recoil);
  }else if(i==5){
   q.x+=anchor(vec2(332.-face*56.,137.),vec2(28.,60.))*(sin(t*3.)*2.28+rhythm*3.+wind*6.);
  }else if(i==4){
   q.y+=anchor(vec2(240.+side*129.-face*48.,127.),vec2(71.,48.))*(2.*sin(t*4.+side)+side*rhythm*2.);
  }
  float skirt=smoothstep(321.,408.,y);
  q.y+=skirt*(.034*x*rhythm+posture.w*(.3+edge*.45)+2.2*lag*edge);
  q.x+=skirt*(wind*5.+x*(.021*running+.029*recoil));
  float movingSkirt=1.-(1.-sweep.z)*smoothstep(389.,450.,y);
  vec2 root=vec2(240.,346.);
  q=mix(uv,rotate(q-root,posture.z)+root+posture.xy,movingSkirt);
 }else{
  q=vec2(shoe.x+240.,shoe.y)+rotate(uv-cut.xz,shoe.z);
  light=shoe.w;
 }
 gl_Position=vec4((q.x-240.)/330.,1.-(q.y+78.)/288.,0.,1.);
}`;
export const frag=String.raw`#version 300 es
precision highp float;
precision highp int;
uniform sampler2D art,alpha,artB,alphaB;
uniform vec4 eyeC,eyeD,sweep;
uniform int other;
in vec2 peer;
in float phaseAt;
uniform vec4 eyeA,eyeB,action;
uniform ivec2 who;
uniform vec4 cap;
uniform vec3 ink;
uniform vec4 cut;
uniform int layer;
in vec2 pixel;
in float light;
out vec4 color;
vec3 rgb(vec2 at,bool next){
 return next?textureLod(artB,at/480.,0.).rgb:textureLod(art,at/480.,0.).rgb;
}
vec3 eyelid(vec3 base,vec4 eye,float side,vec2 source,int dir,bool next){
 if(eye.z<=0.)return base;
 vec2 p=(source-eye.xy)/eye.zw;
 bool profile=dir==2||dir==6;
 if(dir==2)side=1.;
 if(abs(p.x)>2.15||abs(p.y)>1.67)return base;
 p.y+=.08*p.x;
 float edge=eye.z<15.?.88:1.;
 float mask=1.-smoothstep(.3,.86,length(p-vec2(-side*.08,.1)));
 vec2 look=vec2(action.y*min(2.1,eye.z*.082),action.z*.95);
 vec3 iris=mix(base,rgb(source-mask*look,next),step(.001,mask));
 if(action.x<.002)return iris;
 float ext=profile?.765:.148;
 float v=p.x-side*max(0.,p.x*side-.16)*ext/(.84+ext);
 float lo=1.04-.58*v*v+.05*side*v;
 float hi=-1.30+(profile?.66:.77)*v*v-.12*v*side;
 if(profile)hi-=.14*smoothstep(.26,.83,-p.x*side);
 float bounds=(1.-smoothstep(1.01,1.18,abs(v)))*smoothstep(hi-.1,hi+.072,p.y)*(1.-smoothstep(lo-.06,lo+.13,p.y));
 float line=mix(hi-.05,.25-.23*v*v+action.w*(.48*v*v-.44),action.x);
 float closed=max(1.-smoothstep(line-.06,line+.047,p.y),smoothstep(.69,.988,action.x));
 vec3 skin=mix(vec3(1.,.946,.923),vec3(1.,.82,.807),.61*smoothstep(-.44,1.,p.y));
 vec3 lid=mix(iris,skin,bounds*closed);
 float shape=(1.-smoothstep(.038,.126,abs(line-p.y)))*(1.-smoothstep(.69*edge,1.055*edge,abs(v)))*smoothstep(.06,.35,action.x);
 return mix(lid,ink,shape);
}
vec3 cel(vec2 u,bool next){
 int d=next?other:who.y;
 vec3 c=rgb(u,next);
 if(layer==0){
   c=eyelid(c,next?eyeC:eyeA,-1.,u,d,next);
   c=eyelid(c,next?eyeD:eyeB,1.,u,d,next);
 }
 return c;
}
void main(){
 vec2 ma=textureLod(alpha,pixel/480.,0.).rg;
 vec2 mb=textureLod(alphaB,peer/480.,0.).rg;
 float t=phaseAt;
 bool second=sweep.w>.5;
 vec2 src=second?peer:pixel;
 float a=second?mb.r:ma.r;
 vec3 c;
 if(layer!=0||sweep.x<=.00001){
  if(a<=.008)discard;
  c=cel(src,second);
 }else{
  if(max(ma.r,mb.r)<=.008)discard;
  vec2 u=mix(pixel,peer,t);
  float mid=t*(1.-t)*4.;
  // Stagger visibility around the cheek and shoulder as the nose turns
  // past profile. Match solid silhouettes in distance space, not opacity.
  float across=clamp((u.x-240.)/133.,-1.,1.);
  float roll=who.y>=2&&who.y<=5?1.:-1.;
  float bias=roll*.24*across+.15*cos((u.y-30.)*.034);
  // The eyelids, far cheek and mouth must all travel on the same plane.
  // Depth changes at the temple rather than across the centre of the face.
  float s=who.y==0||who.y>4?1.:-1.;
  float facing=who.y==0||other==0?0.:who.y==7||other==1?1.:who.y==6||other==2?2.:3.;
  float plane=1.-smoothstep(.66,1.,length((u-vec2(240.+s*(20.+32.*facing),198.))/vec2(109.-9.*facing,86.)));
  float cheek=facing<.5?-.083*s:facing<1.5?.048*s:-.094*s;
  if(facing>=2.5)plane=0.;
  bias=mix(bias,cheek,plane);
  float w=clamp(t+mid*bias,0.,1.);
  float silhouette=mix(t,smoothstep(.19,.84,w),max(.37,plane));
  if(facing==1.)silhouette=mix(silhouette,smoothstep(.38,.62,w),plane);
  float dist=mix(ma.g,mb.g,silhouette)-.502;
  float shape=smoothstep(-.012,.012,dist);
  a=mix(mix(ma.r,mb.r,silhouette),shape,smoothstep(.0,.64,mid));
  if(a<=.008)discard;
  vec3 A=cel(pixel,false),B=cel(peer,true);
  float spread=.15+plane*(facing<.5?.031:-.043);
  float m=smoothstep(.5-spread,.5+spread,w);
  // An outline that is still inside the interpolated silhouette
  // belongs to the hidden cheek. Keep that ink off the visible skin.
  float exposure=smoothstep(.006,.09,dist)*mid;
  float rim0=1.-smoothstep(.51,.58,ma.g);
  float rim1=1.-smoothstep(.51,.58,mb.g);
  m=mix(m,1.,exposure*rim0*(1.-rim1));
  m=mix(m,0.,exposure*rim1*(1.-rim0));
  float blend=clamp(m+(1.-smoothstep(.04,.7,ma.r))*(1.-m)-(1.-smoothstep(.04,.7,mb.r))*m,0.,1.);
  c=mix(A,B,blend);
  c=mix(c,ink,.32*mid*(1.-smoothstep(.0,.021,dist)));
 }
 float dx=src.x-cut.x;
 float seam=cut.y;
 bool rightView=(second?other:who.y)==6;
 float x=src.x;
 // The painted hems fall to different heights on the near and far side.
 // Follow the scallop over each ankle, keeping lace and overskirt with the torso.
 if(cut.y<470.){
   if(who.x==0)seam=rightView?396.3+2.7*smoothstep(217.,249.,x):399.4-2.9*smoothstep(234.,263.,x);
   if(who.x==1)seam=rightView?416.5-5.7*smoothstep(229.,243.,x):413.7+3.*smoothstep(235.,251.,x)+1.3*sin(.22*x);
   if(who.x==2)seam=rightView?407.8-5.*smoothstep(232.,247.,x):407.6-6.4*smoothstep(238.,258.,x);
   if(who.x==3)seam=rightView?397.5-3.*smoothstep(218.,251.,x):396.1-3.7*smoothstep(229.,264.,x);
   if(who.x==4)seam=rightView?395.3-4.2*smoothstep(233.,242.,x)+5.*smoothstep(245.,254.,x):394.2-2.7*smoothstep(235.,246.,x)+1.6*sin(.21*x);
   if(who.x==5)seam=rightView?432.6-4.*smoothstep(216.,247.,x):431.2+1.1*cos(.2*x);
 }
 float wd=cut.w+smoothstep(cut.y,cut.y+13.,src.y)*24.;
 bool foot=src.y>seam&&abs(dx)<wd;
 if(layer==0&&foot)a*=1.-sweep.z;
 if(layer!=0){
   float brim=cap.y+cap.w*dx+1.23*cos(dx*.45);
   float xc=cap.x;
   if(!foot||src.y<brim||src.x<xc-cap.z-4.-smoothstep(brim,brim+15.,src.y)*26.||src.x>xc+cap.z+4.+smoothstep(brim,brim+15.,src.y)*26.)discard;
   if(who.x==1&&rightView&&src.x<210.)discard;
   if(who.x==2&&rightView&&src.x>261.-min(18.,.027*(441.-src.y)*(441.-src.y)))discard;
   a*=sweep.z;
 }
 if(layer==0&&cut.y<470.&&abs(dx)<wd+1.1){
   float shade=smoothstep(seam-1.65,seam-.3,src.y)*(1.-smoothstep(wd-2.6,wd+1.1,abs(dx)));
   c*=1.-.28*shade*sweep.z;
 }
 color=vec4(c*light,a);
}`;