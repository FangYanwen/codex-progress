import { smooth, clamp, pulse } from './skeleton.js'

export const SCALE=1.57, GROUND=926
const stride=[195,186,202]

export function travel(q,r=.2){
 q=clamp(q)
 if(q<r)return (q*q*q/(r*r)-.5*q*q*q*q/(r*r*r))/(1-r)
 if(q>1-r)return 1-travel(1-q,r)
 return (q-.5*r)/(1-r)
}

export function airTime(t,start,end,height=144){
 const q=clamp((t-start)/(end-start)),f=4*q*(1-q)
 return {jump:f,air:height/SCALE*f,squat:.8*pulse(start-.23,.23,t)+pulse(end,.31,t)}
}

// Advance half-strides by distance, not time. The start and stop both land
// on gathered feet, even if animation frames are dropped or the path reverses.
export function rig(t,i,x,vel,heading,act={}){
 const {path,jump=0,air=0,squat=0,work=0,joy=0,send=0,receive=0}=act
 let step
 if(path){
  const [from,to]=path,d=Math.abs(to-from)
  if(d>=1){
   const count=Math.max(2,Math.round(2*d/(stride[i]*SCALE)))
   step={s:clamp((x-from)/(to-from))*count,sign:Math.sign(to-from)}
  }
 }
 const run=step?smooth(6,266,Math.abs(vel)):0
 const face=step?.sign??Math.sign(heading)
 return {i,x,y:GROUND,scale:SCALE,time:t+i*.876,heading,face,vel,step,run,
  phase:step?step.s*.5:0,air,jump,squat,work,joy,send,receive}
}
