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
 // Anchor each prop to the same easing and wrist cycle as its gesture.
 // Two props coexist only during the brief transition between jobs.
 const grip=(kind,x=0,y=0,angle=0,phase=0)=>{
  p.grips??=[]
  p.grips.push({kind,x,y,angle,phase,opacity:a})
 }
 const nod=(pitch,roll=0,lean=0)=>{
  p.pitch+=a*pitch;p.roll+=a*dir*roll;p.lean+=a*dir*lean
 }
 const sweep=.5+.5*scan, press=pulse(.41,.24,(t*.76)%1)
 switch(tool){
  case 'read':case 'contract':{
   const page=tool==='read'?pulse(.52,.34,(t*.28+.26)%1):pulse(.6,.31,(t*.42)%1)
   nod(.16+.07*turn,-.045*page);p.look*=1-a*(.39+.21*turn)
   hands(5+12*page,6-2*scan);grip('book',-16,5+4*page,-.07+.06*scan,page)
   break
  }
  case 'plan':case 'review':case 'test':{
   const check=tool==='test'?press:tool==='review'?sweep:.5+.5*turn
   nod(.12+.15*check,.032*scan,.017*check)
   hands(6+10*check,3+4*turn);grip('board',-3,-4*check,.09*scan,check)
   break
  }
  case 'write':
   nod(.2+.05*scan,.038*turn);hands(6+3*tap,3)
   grip('pencil',13*turn,6*tap,.25+turn*.13)
   break
  case 'save':case 'migrate':{
   const raise=gate(.13,.42,.6,.87,(t*(tool==='save' ? .32 : .46))%1)
   hands(14*raise,11*raise);nod(.13-.18*raise,-.046*raise,.03*(1-raise))
   grip('folder',-10+28*raise,11-24*raise,.16*(1-raise),raise)
   break
  }
  case 'code':case 'terminal':case 'sql':{
   const key=tool==='terminal'?sin(10.2*t):tool==='sql'?turn:tap
   hands(6*key,5-6*key);p.yaw+=a*dir*.031*scan
   nod(.11+.044*key);grip('keys',-12,9+2*key,-.09,key)
   break
  }
  case 'api':case 'network':{
   const link=.5+.5*sin(t*(tool==='api'?2.03:3.2))
   hands(5+9*link,12-8*link);nod(.06*turn,.02*scan,.055*link)
   grip('plug',7+29*link,2-8*link,-.14-.16*link,link)
   break
  }
  case 'config':case 'build':case 'install':{
   const twist=sin(t*(tool==='config'?3.7:tool==='build'?2.9:2.25))
   hands(9+8*twist,4-4*twist);nod(.08+.12*twist,.05*twist,.03)
   grip('wrench',8,4-10*twist,.42+.47*twist)
   break
  }
  case 'git':case 'ci':{
   const push=tool==='ci'?press:sweep
   hands(12-10*push,5+9*push);nod(.1*push,.03*scan,.045*push)
   grip('switch',12*push,5*push,-.09,push)
   break
  }
  case 'design':case 'media':{
   const stroke=tool==='media'?sin(t*2.23):scan
   hands(9+8*stroke,3*turn);nod(.11*turn,.065*stroke,.026*scan)
   grip('brush',12+18*stroke,10*turn,.45+.46*stroke)
   break
  }
  case 'spec':
   hands(11+6*scan,7-6*scan);nod(-.1*scan,.058*scan,.025)
   grip('ruler',-4+16*scan,-6,-.3+.33*scan)
   break
  case 'slice':{
   const cut=.5+.5*sin(t*5.3)
   hands(5+9*cut,2+3*scan);nod(.12+.1*cut,.024*scan)
   grip('snips',16+17*scan,2,.27*scan,cut)
   break
  }
  case 'clean':
   hands(2+8*turn,10-3*turn);nod(.2,.068*turn,.043+.028*turn)
   grip('broom',17+22*turn,13,.28-.5*turn)
   break
  case 'search':case 'debug':case 'web':{
   const track=tool==='search'?scan:tool==='debug'?sin(2.34*t):sin(1.26*t)
   nod(.025+.15*track,.048*track,.057+.024*track)
   p.look*=1-a*(.19+.12*turn);hands(12+8*track,-2)
   grip('lens',13+17*track,-9+10*turn,.24+.26*track)
   break
  }
  case 'perf':case 'toolWait':{
   const check=tool==='perf' ? .5+.5*turn : gate(.26,1.1,2.6,3.34,t%5.4)
   hands(5+13*check,6*check);nod(.23*check,.06*check,-.045*check)
   p.look*=1-.47*check*a;grip('watch',6-17*check,9-16*check,-.2*check,t)
   break
  }
  case 'mobile':case 'mini':case 'scan':{
   const focus=tool==='scan'?sweep:tool==='mini'?press:.5+.5*sin(2.45*t)
   hands(12+5*focus,5+10*focus);nod(.15-.18*focus,.042*turn,.026*(1-focus))
   grip('phone',-6+23*focus,9-18*focus,-.12+.21*focus,focus)
   break
  }
  case 'preview':case 'compare':{
   const shift=tool==='preview'?sin(1.2*t):scan
   hands(7+4*shift,7-4*shift);nod(.056*turn,.055*shift,.045*shift)
   p.yaw+=a*dir*.097*shift;grip('frame',6+17*shift,-4,.11*shift,shift)
   break
  }
  case 'data':case 'charts':case 'logs':{
   const height=tool==='logs'?turn:tool==='charts'?sin(t*2.45):scan
   hands(6+10*height,3);nod(.11*height,.022*turn,.023)
   grip('pointer',9,3-8*height,.43+.38*height)
   break
  }
  case 'privacy':
   hands(10+4*turn,9+4*turn);nod(-.07,.035*scan,-.029)
   grip('shield',7+7*scan,-6*turn,.1*scan)
   break
  case 'wait':{
   const sip=gate(.35,1.27,2.08,2.96,t%6.5)
   nod(-.14-.33*sip,0,-.046*sip);p.look*=1-.43*a
   p.blink=Math.max(p.blink,a*gate(1.32,1.63,1.86,2.18,t%6.5))
   hands(9+10*sip,6+11*sip)
   p.sip=sip;p.cup=a
   break
  }
  case 'confirm':
   hands(8+7*scan,2);nod(-.13+.05*turn,.088*scan,-.03)
   p.look*=1-.49*a;grip('envelope',-1,5*turn,.22*scan)
   break
  case 'deploy':
   hands(9+9*turn,5-4*turn);nod(-.12-.11*turn,.064*turn,.03)
   grip('flag',9+10*turn,-10,.14+.28*turn)
   break
  case 'publish':
   hands(5+10*sweep,6+8*sweep);nod(.16-.19*sweep,.025*turn,.04*sweep)
   grip('parcel',-7+24*sweep,10-13*sweep,.1*scan)
   break
  case 'work':
   hands(4*scan,3*turn);nod(.04*scan)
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
    if(prior)applyGesture(p,prior,dir,prior==='wait'||prior==='toolWait'?clock-priorStart:clock,strength*(1-blend))
    applyGesture(p,tool,dir,tool==='wait'||tool==='toolWait'?age:clock,strength*blend)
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
