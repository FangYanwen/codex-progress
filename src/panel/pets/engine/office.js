import { director } from './motion.js'
import { compositor } from './paint.js'
import { setupRig, TILE, TILEY } from './gpu.js'
import { surface, loadRoom, loadActor } from './textures.js'
import { rig } from './gait.js'

// One component owns one GL context. Keep only the cast actually on screen,
// or waiting to enter. Never keep a renderer for the settings / statistics tabs.
export function startOffice(canvas,onChange){
 const ctx=canvas.getContext('2d',{alpha:false})
 if(!ctx)throw Error('无法启动画布')
 const atlas=surface(TILE*2,TILEY),actors=new Map(),inflight=new Set()
 const directorState=director()
 let priming=false,primed=false
 let gpu,paint,scene,rooms,prev,stopped=false,raf=0,last=0,changed=true,loaded=false,fast=true,failed=false
 const status=v=>{if(!stopped)onChange(v)}
 const wake=()=>{
  changed=true
  if(!stopped&&scene?.visible&&!failed&&!priming&&!raf)raf=requestAnimationFrame(frame)
 }
 function canvasFallback(){
  const old=gpu;gpu=null
  if(old)old.dispose()
  canvas.dataset.renderer='canvas2d'
 }
 function lost(e){
  e.preventDefault()
  if(stopped||!gpu)return
  gpu=null;canvas.dataset.renderer='canvas2d';wake()
 }
 function boot(){
  atlas.addEventListener('webglcontextlost',lost)
  try{gpu=setupRig(atlas,actors)}catch{gpu=null}
  canvas.dataset.renderer=gpu?'webgl2':'canvas2d'
  return loadRoom().then(assets=>{
    if(stopped)return
    paint=compositor(ctx,atlas,assets);wake()
  }).catch(error)
 }
 function error(){
  if(stopped)return
  failed=true;status('error');cancelAnimationFrame(raf);raf=0
 }
 function trim(){
  const keep=new Set([scene.index,...directorState.used()])
  for(const i of actors.keys()){
   if(keep.has(i))continue
   gpu?.release(i);actors.delete(i)
  }
 }
 async function prepare(i){
  if(inflight.has(i)||actors.has(i))return
  inflight.add(i)
  try{
   const a=await loadActor(i,!!gpu)
   if(stopped||scene.index!==i)return
   if(!a.planes&&gpu)canvasFallback()
   actors.set(i,a)
   if(gpu)try{
    // Prime both co-registered directions and the independent shoe layer.
    // One joint upload per paint while the preceding partner keeps working.
    for(const k of [0,1,7,6,2,5,3,4]){
     if(stopped||scene.index!==i||!scene.visible||!gpu)break
     gpu.mesh(i,k)
     if(loaded&&scene.animate){
      await new Promise(r=>setTimeout(r,7))
     }
    }
   }catch{canvasFallback()}
   if(!stopped){trim();wake()}
  }catch{if(scene.index===i)error()}
  finally{inflight.delete(i)}
 }
 // A first side turn uses different vertex attributes, shoe paths and
 // gradients from a stationary pose. Commit them to the *same* backing
 // canvas under the cover, before accepting live animation timestamps.
 async function prime(i){
  priming=true
  try{
   const first=rig(.94,i,569,580,575,574,2,{path:[280,1150],turn:0})
   const next=rig(.48,i,1330,0,0,0,1.89,{turn:1})
   const sample={t:.8,ambient:0,pan:0,night:Number(scene.dark),people:[first,next],dir:1,
    transfer:{u:.45,opacity:1},pose:'code',tool:'code',ratio:.5,alert:false,done:false}
   // A two-person pose alone can still defer the single, interpolated
   // front-to-side draw. Warm both on the real compositor, including
   // the desk closing behind a stepping partner.
   for(const phase of [null,1.03,2.85,6.07,.56]){
    if(stopped||!scene.visible||!gpu)break
    if(phase!==null){
     const p=rig(.74,i,564,0,0,0,phase,{turn:1,work:.4,reach:1})
     p.panel=.5;p.panelSide=1
     sample.people=[p];sample.transfer=null
    }
    paint(sample,actors,gpu)
    if(typeof createImageBitmap==='function'){
     try{(await createImageBitmap(canvas)).close()}catch{ /* snapshot optional */ }
    }
    if(!stopped&&!document.hidden)await new Promise(resolve=>requestAnimationFrame(resolve))
   }
   let prior=0,stable=0
   for(let count=0;count<7&&stable<2&&!stopped&&scene.visible&&!document.hidden;count++){
    const stamp=await new Promise(resolve=>requestAnimationFrame(resolve))
    stable=prior&&stamp-prior<27?stable+1:0
    prior=stamp
   }
  }catch{
   ctx.restore();canvasFallback()
  }finally{
   priming=false;primed=true;last=0;wake()
  }
 }
 function frame(at){
  raf=0
  if(!scene.visible||stopped||failed)return
  const step=fast?0:1000/(scene.work?30:20)
  if(paint&&actors.size&&(changed||!last||at-last>=step-1)){
   const dt=last?Math.min(.075,Math.max(0,at-last)/1000):0
   last=at
   if(!actors.has(scene.index)&&(!loaded||!scene.animate))return
   try{
    const displayWidth=Math.max(canvas.clientWidth,canvas.clientHeight*16/9)
    const width=Math.min(1536,Math.max(384,Math.round(displayWidth*Math.max(1.5,devicePixelRatio))))
    if(canvas.width!==width){
     canvas.width=width;canvas.height=Math.round(width*9/16)
     ctx.lineCap=ctx.lineJoin='round'
     ctx.imageSmoothingQuality='high'
    }
    if(!primed&&!loaded&&gpu&&scene.animate&&actors.has(scene.index)){
     void prime(scene.index)
     return
    }
    const s=directorState.poses(dt,scene,i=>actors.has(i),scene.animate)

    try{paint(s,actors,gpu)}catch(e){
     if(!gpu)throw e
     ctx.restore();canvasFallback();paint(s,actors,null)
    }
    fast=s.moving
    if(canvas.dataset.phase!==s.mode)canvas.dataset.phase=s.mode
    const key=s.people.map(p=>p.i).join(',')
    if(canvas.dataset.actors!==key)canvas.dataset.actors=key
    prev=s;changed=false
    if(!loaded){loaded=true;status('ready')}
    if(actors.size>1)trim()
   }catch(e){console.error('工作室绘制失败',e);error();return}
  }
  if(scene.animate&&paint&&loaded)raf=requestAnimationFrame(frame)
 }
 function update(input){
  if(stopped)return
  const resuming=!scene?.visible&&input.visible
  scene=input
  if(!scene.visible){
   cancelAnimationFrame(raf);raf=0;last=0;prev=null
   canvas.dataset.paused='true';return
  }
  if(resuming)last=0
  canvas.dataset.paused=String(!scene.animate)
  if(failed)return
  rooms??=boot()
  void prepare(input.index)
  wake()
 }
 function cue(name){
  if(!stopped&&scene?.visible&&scene.animate&&!scene.alert){
    directorState.cue(name);fast=true;wake()
  }
 }
 function hits(x,y){
  return !!prev?.people.some(p=>{
   const view=Math.min(1920,1080*canvas.clientWidth/Math.max(1,canvas.clientHeight))
   const px=(960+(x-.5)*view-p.x)/p.scale,py=(p.y-y*1080)/p.scale-p.air
   return py>=0&&py<453&&Math.abs(px)<(py>190?151:185)
  })
 }
 function stop(){
  stopped=true;cancelAnimationFrame(raf)
  atlas.removeEventListener('webglcontextlost',lost)
  gpu?.dispose();gpu=null
  atlas.width=atlas.height=1;actors.clear();prev=paint=rooms=null
 }
 return {update,stop,cue,hits,resize:wake}
}