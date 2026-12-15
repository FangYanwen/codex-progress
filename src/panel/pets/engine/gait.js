import { smooth, mix, clamp, frac, getFace, directionAt, TAU, sin, cos, gate, pulse } from './skeleton.js'
// Support-foot travel is measured in world space. In contact, root velocity and
// ankle velocity cancel. During recovery, Hermite interpolation matches both
// the position AND the derivative at toe-off and heel-strike.
const BASE=451, SCALE=1.57, GROUND=926, STRIDE=195;
function travel(q,r=.2){
 q=clamp(q);
 if(q<r)return (q*q*q/(r*r)-.5*q*q*q*q/(r*r*r))/(1-r);
 if(q>1-r)return 1-travel(1-q,r);
 return (q-.5*r)/(1-r)
}
// A segment is divided into whole half-strides with a short departure step
// and a gathering step. Planted shoes stay at a world coordinate even on a
// ramp or while braking. No dependence on frame rate or previous seeks.
function footprints(x,path,stride){
 if(!path)return null;
 const [from,to]=path,d=Math.abs(to-from);
 if(d<1)return null;
 const n=Math.max(2,Math.round(2*d/(stride*SCALE))),span=d/n;
 return {n,span:span/SCALE,s:clamp((x-from)/(to-from))*n,sign:Math.sign(to-from)}
}
function plant(step,near,stance){
 const {s,span,n}=step,parity=near?1:0;
 const k=2*Math.floor((s+stance-parity)/2)+parity;
 const src=Math.max(k,0),dst=Math.min(k+2,n);
 const a=Math.max(0,k+stance),b=Math.min(n,k+2-stance);
 const u=clamp((s-a)/Math.max(.001,b-a));
 return {path:(mix(src,dst,smooth(0,1,u))-s)*span,u,
  swinging:s>a&&s<b,height:src+1===dst?.72:1}
}
function stepLeg(p,near){
 const phase=frac(p.phase+(near?.5:0)),s=p.face;
 const contact=.367,span=p.stride*contact*.5;
 const foot=p.step&&p.step.sign===s?plant(p.step,near,contact):null;
 const u=foot?foot.u:clamp((phase-contact)/(1-contact)),swinging=foot?foot.swinging:phase>contact;
 const path=foot?foot.path:swinging?mix(-span,span,smooth(0,1,u))-p.stride*(1-contact)*u*(1-u)*(1-2*u):p.stride*(.5*contact-phase);
 const footUp=swinging?Math.pow(Math.max(0,sin(Math.PI*u)),1.7):0;
 const run=p.run,jump=p.jump,stride=(foot?foot.height*p.land:run)*(1-jump*.9);
 const [ankleX,cutY,ankleY,half]=getFace(p.i,p.d).foot;
 const limited=[1,.86,.98,1,1,.69][p.i];
 const lift=(stride*(24+17*p.speed)*footUp*(.98+.5*cos(Math.PI*u))+jump*(near?5:27))*limited;
 const angle=s*(stride*footUp*(.16+1.03*cos(Math.PI*u))+jump*(near?-.22:.87))*limited;
 const x=(ankleX-240)+s*(foot?(1-jump*.9)*p.land:stride)*path+s*jump*(near?32:-47)*limited;
 const y=BASE-lift;
 const ankle=[x+(BASE-ankleY)*sin(angle),y-(BASE-ankleY)*cos(angle)];
 const hip=[(ankleX-240)+p.shift,354+p.bob];
 const vx=ankle[0]-hip[0],vy=ankle[1]-hip[1],d=Math.max(1,Math.hypot(vx,vy));
 const k=(.33+.67*footUp)*Math.min(31,Math.sqrt(Math.max(0,45*45-.25*d*d)))*Math.max(run,jump,p.squat);
 const knee=[hip[0]+.50*vx+s*vy/d*k,hip[1]+.5*vy-s*vx/d*k];
 return {near,x,y,angle,hip,knee,ankle,half,contact:!swinging,phase,footUp,light:near?1:.855}
}
function airTime(t,start,end,height=144){
 const q=clamp((t-start)/(end-start)),f=4*q*(1-q);
 return {jump:f,air:height/SCALE*f,squat:.8*pulse(start-.23,.23,t)+pulse(end,.31,t)}
}
function glance(t,seed){
 const time=t+seed*2.231;
 const blink=(k,d)=>{let q=frac((time+k)/d)*d;return gate(0,.071,.108,.196,q)};
 return Math.max(blink(.34,4.783),blink(1.21,7.651),blink(.043,13.31))
}
function rig(t,i,x,vel,prev,next,heading,act={},phaseOffset=0){
 const {jump=0,air=0,squat=0,work=0,send=0,receive=0,joy=0,rest=0,point=0,target=0,hold=0,reach=0,turn=0}=act;
 // Heading remains continuous even when it wraps through the front.
 const base=Math.floor(heading),arc=heading-base,view=Math.round(heading);
 const segment=((base%8)+8)%8,d=directionAt(view);
 const profile=d===2||d===6,weight=profile?1-smooth(.016,.232,Math.abs(heading-view)):0;
 const side=weight>.00001,face=Math.sign(sin(heading*Math.PI/4))||1;
 const a=i*.876+t,speed=clamp(Math.abs(vel)/570);
 const run=weight*smooth(6,266,Math.abs(vel));
 const move=clamp(vel/551,-1,1),lag=clamp(prev/551,-1,1),start=clamp(next/551,-1,1);
 const inertia=clamp((next-prev)/588,-1,1),stride=STRIDE*[1,.954,1,1.036,1.01,.908][i];
 const step=footprints(x,act.path,stride);
 const phase=step?step.s*.5+.1835:x*face/(stride*SCALE)+.141+phaseOffset;
 const f=TAU*phase,beat=sin(f+.46)*run*(1-jump),drive=cos(2*f-1.79);
 const bounce=drive*run*(1-jump),sway=sin(f-1.14)*run*(1-jump);
 const tap=sin(11.4*t+i*.8)+.32*sin(18*t+.37*i);
 const breathe=sin(a*2.62)+.16*sin(4.8*a),wave=sin(4.32*a);
 const lookAt=clamp(target+start*.43+move*.3+reach*(work*.48+.71*(receive+send))+.39*turn,-1,1);
 const motion=move*.72+lag*.28;
 const bob=1.17*breathe-run*4.64+7.7*bounce+15*squat+work*(1.31*wave+tap*.53)+5.42*rest-joy*5.3-1.69*jump;
 const shift=beat*2.1+move*3.4+inertia*7.1+reach*point*1.5;
 const lean=(motion*.164+inertia*.068+reach*(.041*work+.042*send-.033*receive)+.0062*sin(a*2.14)+turn*.033+face*.04*squat)*(.99-.27*jump);
 const roll=.0139*sin(a*1.61)-lean*.33+.029*beat+work*.044*sin(t*3.3+i)+.069*rest+joy*.064*wave;
 const yaw=.07*lookAt+.029*sin(a*1.55)+reach*.06*point;
 const pitch=.077*breathe+.08*bounce+.28*work+.34*rest-.18*jump+.17*joy*sin(8.4*t)+.17*send;
 const trail=-lag-.13*inertia+.06*wave-.41*turn;
 const spring=jump+.43*run-.63*squat+joy*.76+.43*send;
 const blink=Math.max(glance(t,i),smooth(.51,.81,rest),gate(.31,.74,.9,1.02,joy));
 function raise(side){
  const active=.73+.27*side*reach;
  return (work*(9.3+4.1*sin(8*t+side*1.69+i)+tap*1.86)+point*11.3+17*send+12*receive)*active
  +joy*(12+4.7*sin(12.7*a+side))+jump*(10+4*side*face)+2.3*run+1.*breathe-.8*rest
 }
 const p={i,d,segment,arc,side,step,weight,land:(act.land??1)*weight,time:a,x,y:GROUND,scale:SCALE,heading,face,vel,run,speed,phase,stride,bob,shift,lean,roll,yaw,pitch,trail,
  beat,swing:sway,work,spring,wings:.33*speed+.9*jump+.55*joy+work*.27+send*.42,liftL:raise(-1),liftR:raise(1),
  reach,blink,look:lookAt,down:work-.7*jump,happy:joy,rest,point,send,receive,joy,hold,jump,air,squat,turn,
  flare:-7*run-8*jump-3*squat-4*joy-2*Math.abs(turn)};
 p.legs=side?[stepLeg(p,false),stepLeg(p,true)]:[];
 return p
}
export { travel, rig, airTime, SCALE, BASE, GROUND }