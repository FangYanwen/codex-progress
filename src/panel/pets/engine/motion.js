import { clamp, smooth, mix, sin, gate, pulse } from './skeleton.js'
import { travel, airTime, rig } from './gait.js'
import { poseSeconds } from './clips.js'

const middle=960,desk=396
// Seconds per transition. Keep stride timing, feedback and working loops intact.
const transitionExtra=.5, toolDuration=.28+transitionExtra
const turnBy=(from,to)=>{
 const d=to-from
 return d-8*Math.round(d/8)
}
const lift=(t,start,duration)=>travel((t-start)/duration,.23)

// Props track the sprite's wrist. Swap the pose while the hands are empty.
function applyGesture(p,tool,time,amount){
 if(amount<=0)return
 const t=time,scan=sin(1.71*t),tap=sin(13.7*t+.4),turn=sin(3.61*t)
 const sweep=.5+.5*scan,press=pulse(.41,.24,(t*.76)%1)
 const grip=(kind,x=0,y=0,angle=0,phase=0)=>{
  p.grips??=[]
  p.grips.push({kind,x,y,angle,phase,opacity:amount})
 }
 switch(tool){
  case 'read':case 'contract':{
   const page=tool==='read'?pulse(.52,.34,(t*.28+.26)%1):pulse(.6,.31,(t*.42)%1)
   grip('book',-16,5+4*page,-.07+.06*scan,page);break
  }
  case 'plan':case 'review':case 'test':{
   const check=tool==='test'?press:tool==='review'?sweep:.5+.5*turn
   grip('board',-3,-4*check,.09*scan,check);break
  }
  case 'write':grip('pencil',13*turn,6*tap,.25+turn*.13);break
  case 'save':case 'migrate':{
   const raise=gate(.13,.42,.6,.87,(t*(tool==='save' ? .32 : .46))%1)
   grip('folder',-10+28*raise,11-24*raise,.16*(1-raise),raise);break
  }
  case 'code':case 'terminal':case 'sql':grip('keys',0,0,-.09);break
  case 'api':case 'network':{
   const link=.5+.5*sin(t*(tool==='api'?2.03:3.2))
   grip('plug',7+29*link,2-8*link,-.14-.16*link,link);break
  }
  case 'config':case 'build':case 'install':{
   const twist=sin(t*(tool==='config'?3.7:tool==='build'?2.9:2.25))
   grip('wrench',8,4-10*twist,.42+.47*twist);break
  }
  case 'git':case 'ci':{
   const push=tool==='ci'?press:sweep
   grip('switch',12*push,5*push,-.09,push);break
  }
  case 'design':case 'media':{
   const stroke=tool==='media'?sin(t*2.23):scan
   grip('brush',12+18*stroke,10*turn,.45+.46*stroke);break
  }
  case 'spec':grip('ruler',-4+16*scan,-6,-.3+.33*scan);break
  case 'slice':grip('snips',16+17*scan,2,.27*scan,.5+.5*sin(t*5.3));break
  case 'clean':grip('broom',17+22*turn,13,.28-.5*turn);break
  case 'search':case 'debug':case 'web':{
   const track=tool==='search'?scan:tool==='debug'?sin(2.34*t):sin(1.26*t)
   grip('lens',13+17*track,-9+10*turn,.24+.26*track);break
  }
  case 'perf':case 'toolWait':{
   const check=tool==='perf' ? .5+.5*turn : gate(.26,1.1,2.6,3.34,t%5.4)
   grip('watch',6-17*check,9-16*check,-.2*check,t);break
  }
  case 'mobile':case 'mini':case 'scan':{
   const focus=tool==='scan'?sweep:tool==='mini'?press:.5+.5*sin(2.45*t)
   grip('phone',-6+23*focus,9-18*focus,-.12+.21*focus,focus);break
  }
  case 'preview':case 'compare':{
   const shift=tool==='preview'?sin(1.2*t):scan
   grip('frame',6+17*shift,-4,.11*shift,shift);break
  }
  case 'data':case 'charts':case 'logs':{
   const height=tool==='logs'?turn:tool==='charts'?sin(t*2.45):scan
   grip('pointer',9,3-8*height,.43+.38*height);break
  }
  case 'privacy':grip('shield',7+7*scan,-6*turn,.1*scan);break
  case 'wait':p.sip=gate(.35,1.27,2.08,2.96,t%6.5);p.cup=amount;break
  case 'confirm':grip('envelope',-1,5*turn,.22*scan);break
  case 'deploy':grip('flag',9+10*turn,-10,.14+.28*turn);break
  case 'publish':grip('parcel',-7+24*sweep,10-13*sweep,.1*scan);break
 }
}

// No step ever ends on the local clock. These clips move the actors to
// the latest server-authorized pose. A newer step can supersede a pending one.
export function director(){
 let lead,clip,feedback,previousStep,currentStep,notice,instance,finishWaiting
 let tool,prior,switched=0,priorStart=0
 let clock=0,night,ambient=0,panel=0,attention=0,pan=0
 const create=(i,x,h)=>({i,x,h,from:x,to:x})
 const sign=()=>lead.x>middle?-1:1
 function move(a,to,start,duration){
  return {from:a.x,to,start,duration}
 }
 function getX(path,t){
  const {from,to,start,duration}=path
  return mix(from,to,travel((t-start)/duration,.195))
 }
 function actor(a,t,path,angle,act){
  const x=u=>path?getX(path,u):a.x
  const v=u=>60*(x(u+1/120)-x(u-1/120))
  const h=angle(t)
  a.x=x(t);a.h=h
  const stepPath=path&&t>=path.start&&t<=path.start+path.duration?[path.from,path.to]:undefined
  return rig(clock,a.i,a.x,v(t),h,{path:stepPath,...act})
 }
 function cue(name){
  // The body prepares immediately. Start the actual wave or jump afterwards,
  // keeping the takeoff, landing and original exposure times in sync.
  if(!clip&&feedback?.kind!==name)feedback={kind:name}
 }
 function assign(i){
  const dir=sign()
  const end=middle+dir*desk
  const second=create(i,middle+dir*1380,-2*dir)
  const left=middle-dir*desk,centered=Math.abs(lead.x-left)>3
  const facing=centered?-2*dir:dir
  const enter=move(second,end,0,1.24),exit=move(create(lead.i,left,0),middle-dir*1376,2.53,1.28)
  const meet=centered?move(lead,left,.44,.64):null
  const aim=lead.h+turnBy(lead.h,facing)
  const share=aim+turnBy(aim,dir),out=share+turnBy(share,-dir*2)
  clip={kind:'pass',time:clock,dir,second,enter,exit,meet,from:lead.h,aim,share,out,end:3.82+transitionExtra}
  feedback=null
 }
 function position(target,kind='move'){
  const dir=target>middle?-1:1
  const far=Math.abs(target-lead.x),run=far>3
  const aim=run?lead.h+turnBy(lead.h,Math.sign(target-lead.x)*2):lead.h
  // Share the extra time between looking up and turning back after the run.
  // Faults still interrupt immediately and use the original return timing.
  const added=kind==='halt'?0:transitionExtra
  const prep=run?.16+.093*Math.abs(aim-lead.h)+added/2:0
  const duration=run?Math.max(.59,far/686):0
  const path=run?move(lead,target,prep,duration):null
  const final=aim+turnBy(aim,0)
  const end=prep+duration
  const settle=.16+.102*Math.abs(aim-final)+(run?added/2:added)
  clip={kind,time:clock,dir,aim,final,path,from:lead.h,prep,arrival:end,end:end+settle}
 }
 function reset(s){
  const dir=s.index===0?-1:1
  lead=create(s.index,middle-(s.work?dir*desk:0),0)
  if(s.alert||s.done)lead.x=middle
  feedback=clip=undefined
  previousStep=currentStep=s.step;instance=s.instance;finishWaiting=false
  tool=s.tool;prior=undefined;switched=clock
  panel=s.work?1:0;notice=s.pose
  attention=0;night=Number(s.dark);pan=(lead.x-middle)*.65
 }
 function poses(dt,s,resident,animated){
  clock+=dt
  if(s.ambient)ambient+=dt
  if(!lead||!animated){
   reset(s)
   // Start with the same resting pose as the loading view. Let the work
   // screen open over ~120 ms before the hands pick up the first tool.
   if(animated&&s.work&&!s.done&&!s.alert)panel=.72
  }else if(instance!==s.instance){
   instance=s.instance
   feedback=undefined
   finishWaiting=false;attention=0;notice=undefined
   previousStep=currentStep=s.step
  }
  if(tool!==s.tool){
   // Retarget a fading prop in place. When reversing, mirror the clock so
   // the visible hand and opacity stay continuous instead of flashing back.
   const remaining=prior?Math.max(0,toolDuration-(clock-switched)):0
   if(remaining<=toolDuration/2||s.tool===prior){
    prior=tool;priorStart=switched;switched=clock-remaining
   }
   tool=s.tool
   if(panel<=.01)prior=undefined
  }
  if(!s.work||s.alert)prior=undefined
  const age=clock-switched,blend=prior?smooth(0,toolDuration,age):1
  if(blend===1)prior=undefined
  const gesture=prior&&blend<.5?prior:tool
  const poseAge=prior?age-(toolDuration-poseSeconds)/2:undefined
  night+=clamp(Number(s.dark)-night,-dt/1.2,dt/1.2)
  if(s.alert){
   // A fault takes precedence over a game-like gesture or an exchanged file.
   // Keep the closest-to-centre actor on screen; never display a success cue.
   if(clip?.kind==='pass'&&Math.abs(clip.second.x-middle)<Math.abs(lead.x-middle))lead=clip.second
   feedback=undefined
   finishWaiting=false
   if(clip&&clip.kind!=='halt')clip=null
   // A different partner can own the blocked step. Keep the same anchor
   // and heading while the new artwork loads instead of restarting a pass.
   if(lead.i!==s.index&&resident(s.index))lead.i=s.index
  }
  if(currentStep!==s.step){
   previousStep=currentStep;currentStep=s.step;feedback=undefined
   if(previousStep&&s.work)attention=1
  }
  if(s.pose!==notice){
   notice=s.pose
   finishWaiting=s.done&&!s.alert
   if(!s.done&&feedback?.kind==='finished')feedback=null
  }
  if(!clip){
   const onDesk=Math.abs(lead.x-middle)>40
   if(lead.i!==s.index&&resident(s.index)&&!s.alert)assign(s.index)
   else if(s.work&&(!onDesk||Math.abs(turnBy(lead.h,0))>.01)){
    position(middle-sign()*desk)
   }else if(!s.work&&(onDesk||Math.abs(turnBy(lead.h,0))>.01)){
    position(middle,s.alert?'halt':'return')
   }
  }
  // Start the feedback only after returning to centre. Otherwise its
  // take-off and landing disappear inside the preceding walk or handover.
  if(finishWaiting&&s.done&&!clip&&lead.i===s.index){
   cue('finished')
   finishWaiting=false
  }
  if(feedback)feedback.time??=clock+(feedback.kind==='pet'?0:poseSeconds)
  const a=clip,elapsedClip=a?clock-a.time:0,dir=a?.dir??sign()
  // Stretch only the shared glance and card flight. This clock rejoins the
  // original choreography at full speed before the outgoing actor runs off.
  const t=a?.kind==='pass'
   ? elapsedClip-transitionExtra*smooth(a.enter.duration,a.exit.start+transitionExtra,elapsedClip)
   : elapsedClip
  const people=[]
  let transfer
  const deskVisible=s.work&&(!a||a.kind==='pass'&&t>2.62||a.kind==='move'&&t>a.arrival+.015)
  panel+=clamp(Number(deskVisible)-panel,-dt*3.25,dt*2.28)
  if(s.alert)panel=0
  attention=Math.max(0,attention-dt*.94)
  if(feedback&&clock-feedback.time>=({wave:1.05,greet:1.12,pet:.83}[feedback.kind]??1.12))feedback=undefined
  const elapsed=feedback?clock-feedback.time:100
  const joy=gate(0,.3,.68,1.52,elapsed)
  const accent=animated?Math.max(s.done?.19:0,joy,attention*.34):s.done?.28:0
  const pow=s.alert?0:accent
  if(a?.kind==='pass'){
   const u=smooth(1.54,2.28,t)
   const passing=gate(1.22,1.58,1.91,2.36,t)
   const catchIt=gate(1.54,2.12,2.32,2.72,t)
   const leftAngle=q=>mix(a.from,a.aim,lift(q,0,.44))+(a.share-a.aim)*lift(q,1.02,.49)+(a.out-a.share)*lift(q,2.23,.39)
   const rightAngle=q=>-2*dir+dir*lift(q,1.18,.38)+dir*lift(q,2.66,.4)
   const p=actor(lead,t,t<2.36?a.meet:a.exit,leftAngle,{send:passing,work:t<.4?panel:0})
   const q=actor(a.second,t,a.enter,rightAngle,{receive:catchIt,work:t>2?panel:0,joy:pulse(2.18,.85,t)*.43})
   p.panel=t<.5?panel:0;p.panelSide=dir
   q.panel=t>2?panel:0;q.panelSide=-dir
   people.push(p,q)
   transfer={u,opacity:gate(.25,.79,2.51,3.06,t)}
   if(elapsedClip>=a.end){lead=a.second;clip=null}
  }else{
   let angle=()=>lead.h
   if(a)angle=q=>mix(a.from,a.aim,lift(q,0,a.prep||.001))+(a.final-a.aim)*lift(q,a.arrival,a.end-a.arrival)
   const cheer=feedback&&['cheer','finished','catch'].includes(feedback.kind)
   const hop=cheer&&!a?airTime(elapsed,.24,.82,feedback.kind==='finished'?75:54):{}
   const p=actor(lead,t,a?.path,angle,{...hop,work:panel,joy:pow})
   if(!a&&s.work&&!s.alert){
    const strength=panel*(1-pow)*smooth(0,1,Math.abs(2*blend-1))
    const heldFor=gesture===prior?clock-priorStart:age
    applyGesture(p,gesture,gesture==='wait'||gesture==='toolWait'?heldFor:clock,strength)
   }
   p.panel=panel;p.panelSide=dir
   people.push(p)
   if(a&&t>=a.end){clip=null;lead.h-=Math.round(lead.h/8)*8}
  }
  const focus=people.length===1?lead.x:mix(people[0].x,people[1].x,transfer.u)
  pan=mix(pan,clamp(focus-middle,-410,410)*.65,1-Math.exp(-dt*6.5))
  const moving=!!(clip||prior||elapsed<1.58||attention>0||night!==Number(s.dark)||(panel>0&&panel<1))
  return {t:clock,ambient,pan,night,people,transfer,feedback:feedback&&{kind:feedback.kind,age:elapsed},dir:sign(),pose:s.pose,tool,prior,blend,gesture,poseAge,observed:s.observed,done:s.done,
   alert:s.alert,ratio:s.ratio,moving,mode:a?.kind??(s.alert?'attention':s.done?'complete':s.work?'working':'idle')}
 }
 return {cue,poses,used:()=>[lead?.i,clip?.second?.i],reset}
}
