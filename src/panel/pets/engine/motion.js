import { clamp, smooth, mix, sin, gate, pulse } from './skeleton.js'
import { travel, airTime, rig } from './gait.js'

const middle=960,desk=396
const turnBy=(from,to)=>{
 const d=to-from
 return d-8*Math.round(d/8)
}
const lift=(t,start,duration)=>travel((t-start)/duration,.23)

// Add small, independently eased head / wrist accents to the existing rig.
// Step changes, transfers, gestures and alerts continue to own locomotion.
function applyGesture(p,tool,dir,time,amount){
 if(amount<=0)return
 const a=amount,t=time,scan=sin(1.71*t),tap=sin(13.7*t+.4),turn=sin(3.61*t)
 const hands=(near,far)=>{
  p.liftL+=a*(dir<0?near:far)
  p.liftR+=a*(dir>0?near:far)
 }
 switch(tool){
  case 'read':case 'review':case 'write':case 'plan':case 'save':
   p.pitch+=a*(.13+.085*turn)
   p.roll+=a*dir*.034*scan
   p.look*=1-a*(.32+.22*turn)
   hands(tool==='read'?10*pulse(.32,.58,(t*.28+.26)%1):6*turn,4+2*scan)
   break
  case 'code':case 'terminal':case 'api':case 'sql':case 'config':case 'git':
   hands(6*tap,4-5*tap);p.yaw+=a*dir*.024*scan
   break
  case 'design':case 'media':case 'build':case 'clean':
   hands(7+6*scan,2*turn);p.roll+=a*dir*.055*scan
   break
  case 'search':case 'debug':case 'perf':case 'test':case 'mobile':case 'preview':case 'data':
   p.lean+=a*dir*(.027+.019*scan)
   p.pitch+=a*(.045+.106*scan)
   p.look*=1-a*(.13+.12*turn)
   hands(4*scan,-2)
   break
  case 'wait':{
   const sip=gate(.35,1.27,2.08,2.96,t%6.5)
   p.pitch-=a*(.14+.33*sip)
   p.lean-=a*dir*.046*sip
   p.look*=1-.43*a
   p.blink=Math.max(p.blink,a*gate(1.32,1.63,1.86,2.18,t%6.5))
   hands(9+10*sip,6+11*sip)
   p.sip=sip;p.cup=a
   break
  }
  case 'deploy':case 'publish':
   hands(3+7*turn,3-4*turn);p.pitch+=a*.13*scan
 }
}

// No step ever ends on the local clock. These clips move the actors to
// the latest server-authorized pose. A newer step can supersede a pending one.
export function director(){
 let lead,clip,feedback,pending,previousStep,currentStep,notice,instance,finishWaiting
 let tool,prior,switched=0,priorStart=0
 let clock=0,night,ambient=0,panel=0,attention=0,lean=0,accent=0,pan=0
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
  const h=angle(t),omega=clamp((angle(t+.047)-angle(t-.047))*1.64,-1,1)
  a.x=x(t);a.h=h
  const stepPath=path&&t>=path.start&&t<=path.start+path.duration?[path.from,path.to]:undefined
  return rig(clock,a.i,a.x,v(t),v(t-.12),v(t+.12),h,{path:stepPath,turn:omega,...act})
 }
 function cue(name){
  if(name==='turn'||name==='trick'){
   if(clip?.kind!=='turn')pending='turn'
  }else{
   feedback={kind:name,time:clock}
  }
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
  clip={kind:'pass',time:clock,dir,second,enter,exit,meet,from:lead.h,aim,share,out,end:3.82}
  feedback=null
 }
 function position(target,kind='move'){
  const dir=target>middle?-1:1
  const far=Math.abs(target-lead.x),run=far>3
  const aim=run?lead.h+turnBy(lead.h,Math.sign(target-lead.x)*2):lead.h
  const prep=run?.16+.093*Math.abs(aim-lead.h):0
  const duration=run?Math.max(.59,far/686):0
  const path=run?move(lead,target,prep,duration):null
  const final=aim+turnBy(aim,kind==='move'?dir:0)
  const end=prep+duration
  clip={kind,time:clock,dir,aim,final,path,from:lead.h,prep,arrival:end,end:end+.16+.102*Math.abs(aim-final)}
 }
 function reset(s){
  const dir=s.index%2===0?-1:1
  lead=create(s.index,middle-(s.work?dir*desk:0),s.work?dir:0)
  if(s.alert||s.done)lead.x=middle
  feedback=clip=pending=undefined
  previousStep=currentStep=s.step;instance=s.instance;finishWaiting=false
  tool=s.tool;prior=undefined;switched=clock
  panel=s.work?1:0;lean=Number(s.alert);notice=s.pose
  accent=s.done?.28:0
  attention=0;night=Number(s.dark);pan=(lead.x-middle)*.65
 }
 function poses(dt,s,resident,animated){
  clock+=dt
  if(s.ambient)ambient+=dt
  if(!lead||!animated)reset(s)
  else if(instance!==s.instance){
   instance=s.instance
   pending=feedback=undefined
   finishWaiting=false;attention=0;notice=undefined
   previousStep=currentStep=s.step
  }
  if(tool!==s.tool){
   prior=s.work&&panel>.01&&!s.alert?tool:undefined
   priorStart=switched;tool=s.tool;switched=clock
  }
  const age=clock-switched,blend=prior?smooth(0,.28,age):1
  if(blend===1)prior=undefined
  night+=clamp(Number(s.dark)-night,-dt/1.2,dt/1.2)
  if(s.alert){
   // A fault takes precedence over a game-like gesture or an exchanged file.
   // Keep the closest-to-centre actor on screen; never display a success cue.
   if(clip?.kind==='pass'&&Math.abs(clip.second.x-middle)<Math.abs(lead.x-middle))lead=clip.second
   pending=feedback=undefined
   finishWaiting=false
   if(clip&&clip.kind!=='halt')clip=null
   // A different partner can own the blocked step. Keep the same anchor
   // and heading while the new artwork loads instead of restarting a pass.
   if(lead.i!==s.index&&resident(s.index))lead.i=s.index
  }
  if(currentStep!==s.step){
   previousStep=currentStep;currentStep=s.step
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
   else if(pending&&!s.alert){
    clip={kind:'turn',time:clock,from:lead.h,end:1.67}
    pending=undefined
   }else if(s.work&&(!onDesk||Math.abs(turnBy(lead.h,sign()))>.01)){
    position(middle-sign()*desk)
   }else if(!s.work&&(onDesk||Math.abs(turnBy(lead.h,0))>.01)){
    position(middle,s.alert?'halt':'return')
   }
  }
  // Start the feedback only after returning to centre. Otherwise its
  // take-off and landing disappear inside the preceding walk or handover.
  if(finishWaiting&&s.done&&!clip&&lead.i===s.index){
   feedback={kind:'finished',time:clock}
   finishWaiting=false
  }
  const a=clip,t=a?clock-a.time:0,dir=a?.dir??sign()
  const people=[]
  let transfer
  const deskVisible=s.work&&(!a||a.kind==='pass'&&t>2.62||a.kind==='move'&&t>a.arrival+.015)
  panel+=clamp(Number(deskVisible)-panel,-dt*3.25,dt*2.28)
  if(s.alert)panel=0
  attention=Math.max(0,attention-dt*.94)
  lean+=clamp(Number(s.alert)-lean,-dt*3,dt*3)
  const elapsed=feedback?clock-feedback.time:100
  const joy=gate(0,.3,.68,1.52,elapsed)
  const rest=!s.work&&!s.done&&!s.alert&&!clip?gate(7.6,8.91,11.22,12.24,clock%19):0
  accent=animated?Math.max(s.done?.19:0,joy,attention*.34):s.done?.28:0
  const pow=s.alert?0:accent
  if(a?.kind==='pass'){
   const u=smooth(1.54,2.28,t)
   const passing=gate(1.22,1.58,1.91,2.36,t)
   const catchIt=gate(1.54,2.12,2.32,2.72,t)
   const leftAngle=q=>mix(a.from,a.aim,lift(q,0,.44))+(a.share-a.aim)*lift(q,1.02,.49)+(a.out-a.share)*lift(q,2.23,.39)
   const rightAngle=q=>-2*dir+dir*lift(q,1.18,.38)+(s.work?0:dir*lift(q,2.66,.4))
   const p=actor(lead,t,t<2.36?a.meet:a.exit,leftAngle,{send:passing,reach:dir,work:t<.4?panel:0,target:dir})
   const q=actor(a.second,t,a.enter,rightAngle,{receive:catchIt,reach:-dir,work:t>2?panel:0,target:-dir,joy:pulse(2.18,.85,t)*.43})
   p.panel=t<.5?panel:0;p.panelSide=dir
   q.panel=t>2?panel:0;q.panelSide=-dir
   people.push(p,q)
   transfer={u,opacity:gate(.25,.79,2.51,3.06,t)}
   if(t>=a.end){lead=a.second;clip=null}
  }else{
   let angle=()=>lead.h
   if(a?.kind==='turn')angle=q=>a.from+8*travel(q/1.67,.155)
   else if(a)angle=q=>mix(a.from,a.aim,lift(q,0,a.prep||.001))+(a.final-a.aim)*lift(q,a.arrival,a.end-a.arrival)
   const cheer=feedback&&['cheer','finished','catch','greet'].includes(feedback.kind)
   const hop=cheer&&!a?airTime(elapsed,.24,.82,feedback.kind==='finished'?75:54):{}
   const p=actor(lead,t,a?.path,angle,{...hop,work:panel,joy:pow,rest,
    point:panel*(.43+.38*sin(clock*2.17)+attention*.25),reach:dir,target:dir*panel})
   if(!a&&s.work&&!s.alert){
    const strength=panel*(1-pow)
    if(prior)applyGesture(p,prior,dir,prior==='wait'?clock-priorStart:clock,strength*(1-blend))
    applyGesture(p,tool,dir,tool==='wait'?age:clock,strength*blend)
   }
   p.pitch+=.29*lean;p.roll+=.071*lean;p.look*=1-lean
   if(feedback?.kind==='pet'){p.blink=Math.max(p.blink,gate(.03,.22,.55,.88,elapsed));p.roll+=.07*joy}
   p.panel=panel;p.panelSide=dir
   people.push(p)
   if(a&&t>=a.end){clip=null;lead.h-=Math.round(lead.h/8)*8}
  }
  const focus=people.length===1?lead.x:mix(people[0].x,people[1].x,transfer.u)
  pan=mix(pan,clamp(focus-middle,-410,410)*.65,1-Math.exp(-dt*6.5))
  const moving=!!(clip||prior||elapsed<1.58||attention>0||night!==Number(s.dark)||(panel>0&&panel<1))
  return {t:clock,ambient,pan,night,people,transfer,dir:sign(),pose:s.pose,tool,prior,blend,observed:s.observed,done:s.done,
   alert:s.alert,ratio:s.ratio,moving,mode:a?.kind??(s.alert?'attention':s.done?'complete':s.work?'working':'idle')}
 }
 return {cue,poses,used:()=>[lead?.i,clip?.second?.i],reset}
}
