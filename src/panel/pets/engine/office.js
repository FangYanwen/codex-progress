import { createPlayer } from './player.js'
import { director } from './motion.js'
import { compositor } from './paint.js'
import { loadRoom, loadActor } from './textures.js'

// One sheet per actor from the first static pose through the final exit.
// Keep only the active partner and the partner entering for a hand-off.
export function startOffice(canvas,onChange){
 const ctx=canvas.getContext('2d',{alpha:false})
 if(!ctx)throw Error('无法启动画布')
 canvas.dataset.renderer='canvas2d'
 const actors=new Map(), directorState=director(), player=createPlayer()
 let pointer,paint,scene,rooms,prev,pending
 let stopped=false,raf=0,last=0,changed=true,loaded=false,fast=true,failed=false
 function wake(){
  changed=true
  if(!stopped&&scene?.visible&&!failed&&!raf)raf=requestAnimationFrame(frame)
 }
 function boot(){
  return loadRoom().then(assets=>{
   if(stopped)return
   paint=compositor(ctx,assets)
   wake()
  }).catch(error)
 }
 function error(){
  if(stopped)return
  failed=true;onChange('error');cancelAnimationFrame(raf);raf=0
 }
 function trim(){
  const keep=new Set(scene.animate?[scene.index,...directorState.used()]:[scene.index])
  for(const [i,actor] of actors)if(!keep.has(i)){
   actor.dispose()
   actors.delete(i)
  }
 }
 async function prepare(i){
  if(pending!=null||actors.has(i)||actors.size>=2)return
  pending=i
  try{
   const actor=await loadActor(i)
   if(stopped||scene.index!==i){actor.dispose();return}
   actors.set(i,actor)
   trim()
   wake()
  }catch{if(scene.index===i)error()}
  finally{
   pending=undefined
   if(!stopped&&!failed&&scene.visible&&!actors.has(scene.index))void prepare(scene.index)
  }
 }
 function frame(at){
  raf=0
  if(!scene.visible||stopped||failed)return
  const step=fast?0:1000/(scene.work?30:20)
  if(paint&&actors.size&&(changed||!last||at-last>=step-1)){
   const dt=last?Math.min(.075,Math.max(0,at-last)/1000):0
   last=at
   // A pause can evict part of a pass before the next static paint. If the
   // selection changes again, retain the last good canvas until its actor loads.
   const missingCast=directorState.used().some(i=>i!=null&&!actors.has(i))
   if(!actors.has(scene.index)&&(!loaded||!scene.animate||missingCast)){
    void prepare(scene.index)
    return
   }
   try{
    const displayWidth=Math.max(canvas.clientWidth,canvas.clientHeight*16/9)
    const width=Math.min(1536,Math.max(384,Math.round(displayWidth*Math.max(1.5,devicePixelRatio))))
    if(canvas.width!==width){
     canvas.width=width;canvas.height=Math.round(width*9/16)
     ctx.lineCap=ctx.lineJoin='round'
     ctx.imageSmoothingQuality='high'
    }
    if(missingCast)directorState.reset(scene)
    const s=directorState.poses(dt,scene,i=>actors.has(i),scene.animate)

    player.play(s,scene,pointer)
    paint(s,actors)
    fast=s.moving
    const animation=s.people.map(p=>p.transition?'transition':p.cel.name).join(',')
    if(canvas.dataset.animation!==animation)canvas.dataset.animation=animation
    const target=s.people[0].transition
    if(target!==canvas.dataset.poseTarget){
     if(target)canvas.dataset.poseTarget=target
     else delete canvas.dataset.poseTarget
    }
    const cells=s.people.map(p=>p.cel.cell).join(',')
    if(canvas.dataset.cells!==cells)canvas.dataset.cells=cells
    if(canvas.dataset.phase!==s.mode)canvas.dataset.phase=s.mode
    const key=s.people.map(p=>p.i).join(',')
    if(canvas.dataset.actors!==key)canvas.dataset.actors=key
    prev=s;changed=false
    if(!loaded){loaded=true;onChange('ready')}
    if(actors.size>1)trim()
    if(!actors.has(scene.index))void prepare(scene.index)
   }catch(e){console.error('工作室绘制失败',e);error();return}
  }
  if(scene.animate&&paint&&loaded)raf=requestAnimationFrame(frame)
 }
 function update(input){
  if(stopped)return
  const resuming=!scene?.visible&&input.visible
  scene=input
  if(!input.interactive||!input.animate||!input.visible)leave()
  if(!scene.visible){
   cancelAnimationFrame(raf);raf=0;last=0;prev=null
   canvas.dataset.paused='true';return
  }
  if(resuming)last=0
  canvas.dataset.paused=String(!scene.animate)
  if(failed)return
  rooms??=boot()
  trim()
  void prepare(input.index)
  wake()
 }
 function cue(name){
  if(!stopped&&scene?.visible&&scene.animate&&!scene.alert){
    directorState.cue(name);fast=true;wake()
  }
 }
 function aim(x,y){
  if(!scene?.visible||!scene.interactive||!scene.animate||stopped)return
  const view=Math.min(1920,1080*canvas.clientWidth/Math.max(1,canvas.clientHeight))
  pointer={x:960+(x-.5)*view,y:y*1080}
 }
 function leave(){pointer=undefined;player.clearGaze()}
 function hits(x,y){
  return !!prev?.people.some(p=>{
   const view=Math.min(1920,1080*canvas.clientWidth/Math.max(1,canvas.clientHeight))
   const px=(960+(x-.5)*view-p.x)/p.scale,py=(p.y-y*1080)/p.scale-p.air
   return py>=0&&py<453&&Math.abs(px)<(py>190?151:185)
  })
 }
 function stop(){
  stopped=true;cancelAnimationFrame(raf)
  for(const actor of actors.values())actor.dispose()
  actors.clear();prev=paint=rooms=null
 }
 return {update,stop,cue,hits,aim,leave,resize:wake}
}
