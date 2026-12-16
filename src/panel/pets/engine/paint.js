import { TAU, smooth, clamp, frac, mix, sin, cos, cuffs, getFace, lipPoints, gate, pulse, rgba } from './skeleton.js'
import { BASE, SCALE } from './gait.js'
import { TILE, TILEY } from './gpu.js'
import { cast } from '../catalog'
import { jobs } from '../../../shared/activity'
import { createScreens } from './screens.js'
import { createProps } from './props.js'

export function compositor(g, atlas, setCache){
g.lineCap='round';g.lineJoin='round';g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
function shape(d,fill,edge,line=1){
 const p=typeof d==='string'?new Path2D(d):d;
 if(fill){g.fillStyle=fill;g.fill(p)}
 if(edge){g.strokeStyle=edge;g.lineWidth=line;g.stroke(p)}
}
function oval(x,y,w,h,paint,edge,line=1,angle=0){const p=new Path2D();p.ellipse(x,y,w,h,angle,0,TAU);shape(p,paint,edge,line)}
function box(x,y,w,h,r,fill,edge,line=1){const p=new Path2D();p.roundRect(x,y,w,h,r);shape(p,fill,edge,line)}
function blend(x,y,a,b,...colors){const grad=g.createLinearGradient(x,y,a,b);colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));return grad}
function segment(x,y,a,b,c,w){const p=new Path2D();p.moveTo(x,y);p.lineTo(a,b);shape(p,null,c,w)}
function star(x,y,s,c,angle=0){
 g.save();g.translate(x,y);g.rotate(angle);g.scale(s,s);
 shape('M0 -1 C.15 -.23 .18 -.16 .83 0 Q.115 .095 0 1 Q-.12 .1 -.83 0 Q-.12 -.13 0 -1Z',c);g.restore()
}
function shadow(p){
 g.save();g.translate(p.x,p.y+2);g.scale(p.scale,p.scale);
 function spread(x,y,w,h,alpha){
   g.save();g.translate(x,y);g.scale(1,h/w);
   let c=g.createRadialGradient(0,0,0,0,0,w);
   c.addColorStop(0,rgba('#200e28',alpha));c.addColorStop(.52,rgba('#321635',alpha*.52));c.addColorStop(1,'rgba(46,25,47,0)');
   oval(0,0,w,w,c);g.restore()
 }
 const flight=clamp(p.air/102);
 spread(-8,1,170-42*flight,25,.25-.14*flight);
 spread(4,0,97,18,.25-.19*flight);
 if(p.weight<1)spread(0,0,54,7,.61*(1-flight)*(1-p.weight));
 for(const f of p.legs)spread(f.x+p.face*8,0,43,7,p.weight*.6*(1-smooth(0,46,BASE-f.y+p.air)));
 g.restore()
}
function stocking(p,f){
 const a=f.hip,b=f.knee,cx=f.ankle;
 const [cuffX,cuffY,wide,slope]=cuffs[p.i][p.d===2?0:1];
 const [ankleX,,ankleY]=getFace(p.i,p.d).foot;
 const theta=f.angle;
 const tint=p.i===1?['#ae98c6','#e6ddf1','#fff6ff','#bfa6d6']:p.i===5?['#7565a6','#aba4d5','#c4bded','#8b83bf']:['#e29c96','#ffe3d8','#fff1e7','#efa89a'];
 const edge=['#704463','#745086','#844332','#904b79','#552039','#322454'][p.i];
 function cap(s){
  const x=cuffX-ankleX+s*wide*.86,y=cuffY-ankleY+6+s*wide*slope;
  return [cx[0]+x*cos(theta)-y*sin(theta),cx[1]+x*sin(theta)+y*cos(theta)]
 }
 const l=cap(-1),rt=cap(1),w=wide*.84;
 const path=new Path2D();path.moveTo(a[0]-w,a[1]);
 path.quadraticCurveTo(b[0]-w,b[1],l[0],l[1]);path.lineTo(...rt);path.quadraticCurveTo(b[0]+w,b[1],a[0]+w,a[1]);path.closePath();
 const grad=blend(b[0]-w,b[1],b[0]+w,b[1],...tint);
 shape(path,grad,edge,1.3);
 if(!f.near)shape(path,'rgba(35,20,64,.20)')
}
function sprite(p){
 g.save();g.translate(p.x,p.y-(BASE+p.air)*p.scale);g.scale(p.scale,p.scale);
 if(p.side){g.save();g.globalAlpha*=p.weight;for(const f of p.legs)stocking(p,f);g.restore()}
 g.drawImage(atlas,p.cell*TILE,0,TILE,TILEY,-330,-78,660,576);
 g.restore()
}

function bloom(x,y,r,color,alpha=.55,ratio=1){
 g.save();g.translate(x,y);g.scale(1,ratio);
 let q=g.createRadialGradient(0,0,0,0,0,r);q.addColorStop(0,rgba(color,alpha));q.addColorStop(.44,rgba(color,alpha*.36));q.addColorStop(1,rgba(color,0));
 g.fillStyle=q;g.fillRect(-r,-r,2*r,2*r);g.restore()
}
function scene(state,cam){
 const t=state.ambient,night=state.night,drift=cam.pan*.266,track=cam.pan*.47;

 g.drawImage(setCache.get('day'),-336-drift,0,2592,1080);
 if(night){g.globalAlpha=night;g.drawImage(setCache.get('night'),-336-drift,0,2592,1080);g.globalAlpha=1}
 if(night>.01){
  for(let j=0;j<20;j++){
   const x=40+(j*371.173)%1790-drift,y=284+(j*17.39)%95;
   const f=.18+.082*sin(j+t*1.9);
   bloom(x,y,8+(j%7),'#ffeac1',f*night)
  }
 }
 g.drawImage(setCache.get('oak'),-440-track,0,2800,830);
 if(night){g.globalAlpha=night;g.drawImage(setCache.get('blue'),-440-track,0,2800,830);g.globalAlpha=1}
 g.save();g.translate(-track,0);
 bloom(392,325,185,'#958bf9',.1+night*.28);
 bloom(1520,342,222,'#cab4ff',.08+night*.37);
 bloom(988,422,222,'#ffd18b',.11+night*.15);
 for(let j=0;j<3;j++){
   let f=frac(t*.32+j/3),u=521+sin(f*5+j)*5,v=455-40*f;
   const steam=new Path2D();steam.moveTo(u,v);steam.bezierCurveTo(u-18,v-18,u+9,v-16,u-1,v-33);
   shape(steam,null,rgba('#fff5db',.37*sin(f*Math.PI)),3)
 }
 g.restore();
 if(!night)bloom(981-drift,323,673,'#ffe6bc',.128,.72);
 for(let j=0;j<41;j++){
   let u=(71+j*457.23+sin(j+t*.53)*17)%2180-track*.6-116;
   let v=124+frac(t*.038+j*.673)*649;
   let q=sin(.85*t+4.526*j);
   oval(u,v,1+j%3,1+j%3,rgba('#fffdda',(.34+.32*q)*sin((v-125)/649*Math.PI)))
 }
}
function foreground(state,cam){
 g.save();g.globalAlpha=.94-.23*state.night;
 g.drawImage(setCache.get('leaf'),-750-cam.pan*.293+sin(.75*state.ambient)*6,515,3420,650);
 g.restore()
}
function label(v,x,y,size,color,weight=550,align='left',face='system-ui,"Microsoft YaHei UI",sans-serif'){
 g.font=weight+' '+size+'px '+face;g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;g.fillText(v,x,y)
}
function ring(x,y,r,start,end,c,w=2){
 if(end<=start)return;
 const a=new Path2D();a.arc(x,y,r,start,end);shape(a,null,c,w)
}
function tick(x,y,r,c,progress=1){
 const q=clamp(progress*2.76),z=clamp((progress-.36)/.64);
 if(q>0)segment(x-r*.73,y-.01*r,x-r*.73+q*r*.48,y+q*r*.47,c,.216*r);
 if(z>0)segment(x-r*.25,y+r*.47,x-r*.25+z*r*.98,y+r*.47-z*r*1.01,c,.216*r)
}
function castGlow(p){
 const tone=cast[p.i].tint,amplitude=Math.max(p.work,p.send,p.receive,p.joy);
 g.save();g.translate(p.x,p.y);g.scale(p.scale/SCALE,p.scale/SCALE);
 if(amplitude>.001){
  g.save();g.globalAlpha=amplitude;g.scale(1,.188);
  bloom(0,0,296,tone,.23+.09*p.joy);
  const r=168+19*amplitude;
  oval(0,0,r,r,null,rgba('#fffffd',.64),3.8);
  for(let j=0;j<3;j++)ring(0,0,r+12,p.time*.93+j*TAU/3,p.time*.93+.82+j*TAU/3,rgba(tone,.84),6.5);
  oval(0,0,r-18,r-18,null,rgba('#ffffff',.63),2.2);g.restore()
 }
 // Dust born at individual footfalls, left in the room as the runner moves on.
 for(let j=0;j<9&&p.run>0;j++){
  let d=frac(p.phase*2+j/9),wr=(d+.09)*194;
  const x=-p.face*(wr+17*sin(j*2.1)),y=-11-43*d*sin(1.1+j*.49);
  if(!p.jump)oval(x,Math.min(y,-3),6+10*d,3+6*d,rgba('#faeddf',p.run*(1-d)*.51))
 }
 if(p.squat>.01){g.save();g.scale(1,.173);oval(0,0,146-59*p.squat,146-59*p.squat,null,rgba('#fff8df',.66*p.squat),5.9);g.restore()}
 g.restore()
}

// A plain Canvas fallback uses the same individual direction drawings, carrier
// position, desk and gesture timing on hosts without a WebGL2 context.
function flat(p,actor){
 const a=p.arc,k=p.segment,anim=actor.frames
 const x=anim[(8-k)%8],y=anim[(15-k)%8]
 const q=smooth(.19,.81,a)
 g.save();g.translate(p.x,p.y-p.air*p.scale)
 g.scale(p.scale,p.scale);g.rotate(p.lean*.48)
 g.translate(.9*p.shift,-BASE+Math.min(0,p.bob)-Math.abs(p.beat)*9)
 // Keep the body opaque at the centre while transitioning the visible side.
 if(q<1){g.globalAlpha=1-q*q;g.drawImage(x,-240,0)}
 if(q>0){g.globalAlpha=1-(1-q)*(1-q);g.drawImage(y,-240,0)}
 g.restore()
}
const props=createProps({g,box,oval,shape,segment,star})
const screen=createScreens({g,box,oval,segment,shape,star,ring,blend,design})
function plate(p){
 const a=p.panel||0;
 // Use CSS pixels so a high-DPI backing store does not shrink a narrow panel.
 const cssWidth=g.canvas.clientWidth||640, zoom=clamp(460/cssWidth,1.09,1.41)
 const font=clamp(Math.round(11*1920/(cssWidth*zoom)),37,52)
 const x=(p.consoleX??p.x+p.panelSide*641)+p.panelSide*(zoom-1.09)*264
 return {x,y:514+8*sin(p.time*2.4),size:(.57+.43*a)*zoom,open:a,font}
}
function design(t,f){
 box(29,89,360,201,13,'#f4f0ff');
 box(42,101,77,177,7,'#e7e0f3');
 for(let j=0;j<5;j++)box(54,124+22*j,j===0?48:38,7,3,j===0?'#a486f0':'#b4acc6');
 box(139,108,73,12,6,'#6d6097');box(138,133,223,32,5,'#e6e3f7');
 const color=f<.49?'#94abff':'#d78ceb';
 for(let j=0;j<7;j++){
  let h=12+[32,50,21,63,54,41,72][j]*smooth(.05,.34,f);
  box(141+32*j,265-h,22,h,4,j>4?color:'#9386e5')
 }
 for(let j=0;j<3;j++){
  oval(454,119+j*68,20,20,['#9bacff','#dc98eb','#95e7cf'][j]);
  if((j===0&&f<.49)||(j===1&&f>=.49))ring(454,119+68*j,27,0,TAU,'#fff',2.8)
 }
 let a=gate(.14,.47,.52,.76,f);
 let x=mix(326,452,a),y=mix(204,185,a)+6*sin(t*5);
 if(f>.63){g.save();g.setLineDash([6,4]);box(293,172,75,103,4,null,'#cb53c1',2);g.restore()}
 g.save();g.translate(x,y);g.scale(1-.19*pulse(.465,.15,f),1-.19*pulse(.465,.15,f));shape('M0 0L9 42L20 31L33 48L41 42L28 24L44 19Z','#423863','#fff',3);g.restore()
}
function tokenAt(p){
 let f=sin(p.heading*TAU/8);
 const x=p.x+f*(192+43*p.run)+p.shift*1.1;
 const y=p.y-230-(p.air-.55*p.bob)*SCALE+sin(p.time*3.19)*8-36*(p.send+p.receive)-27*p.run;
 return {x,y}
}
function relayCard(x,y,size,t,glow,angle,check=false){
 g.save();g.translate(x,y);g.scale(size,size);g.rotate(angle);bloom(0,0,133,glow,.42);
 g.save();g.rotate(-.244);box(-36,-42,71,89,10,'#f4c268','#fff6c6',2.5);g.restore();
 box(-32,-48,75,92,10,blend(-28,-45,36,42,'#fffee8','#fffaf3','#ffeec3'),'#8e663b',2.3);
 box(-22,-33,51,30,5,glow);
 if(check)tick(4,-18,15,'#fff',1);else{
  segment(-10,-20,-3,-26,'#fff',2.6);segment(-10,-20,-3,-13,'#fff',2.6);
  segment(17,-26,24,-21,'#fff',2.6);segment(17,-14,24,-21,'#fff',2.6);segment(10,-28,4,-11,'#fff',2.5)
 }
 for(let j=0;j<3;j++)box(-21,6+j*11,[49,34,40][j],4,2,j===0?'#997258':'#c9a684');
 star(39,-40,12+3*sin(t*4),'#fff9c2',.11);star(-51,22,7-sin(t*5),'#fff5a8',.08);
 g.restore()
}
function signature(i,x,y,r,angle){
 g.save();g.translate(x,y);g.rotate(angle);g.scale(r/22,r/22);
 if(i===0){
  oval(0,0,18,18,blend(0,-20,4,18,'#abeeffc1','#81d5ff59','#80b6f8ce'),'#eaffff',2.4);
  ring(0,0,12,3.45,4.42,'#fff',3.2);oval(9,7,3,3,'#daffff')
 }else if(i===1){
  g.rotate(.42);shape('M-12 19Q-22 -8 11 -23Q18 -13 12 -2L8 1L12 1Q8 14 -12 19Z',blend(5,-23,-6,18,'#fff','#e8d1ff'),'#fff',2);
  segment(-15,22,6,-10,'#b99ae0',2)
 }else if(i===2){
  for(let j=0;j<9;j++){
   g.rotate(TAU/9);segment(0,-12,0,-19,'#ffdf8d',3.5)
  }
  oval(0,0,8,8,'#ffae64','#fff8cb',2.5)
 }else if(i===3){
  shape('M0 -23 Q5 -6 21 0 Q5 6 0 23 Q-5 6 -21 0 Q-5 -6 0 -23Z',blend(-12,-18,12,18,'#6b9eff','#e6c4ff','#ff98db'),'#fff2c2',2.6);
  star(0,0,11,'#fffeef')
 }else if(i===4){
  shape('M-20 -10L-9 -2L0 -17L9 -2L20 -10L14 10H-14Z',blend(-8,-12,7,10,'#ffdf8d','#ffaa40'),'#ffefca',2.2);
  segment(-14,14,14,14,'#fff4c8',2.8);oval(0,2,3,4,'#bc3651')
 }else{
  for(let j=0;j<5;j++){g.rotate(TAU/5);oval(0,-10,6.2,10,'#ebdbff','#fffcfa',1.6)}
  oval(0,0,5,5,'#ffd889','#fff8d3',1.5)
 }
 g.restore()
}
function afterFX(state){
 for(const p of state.people){
  const power=Math.max(p.joy,p.receive*.69);
  if(power<=.003)continue;
  const tone=cast[p.i].tint;
  g.save();g.globalAlpha=power;g.translate(p.x,p.y-427-p.air*SCALE*.48);
  for(let j=0;j<9;j++){
   let a=(j-4)*.429+.18*sin(p.time*1.41),r=251+66*power+16*sin(p.time*2.6+j);
   let x=r*sin(a),y=-r*cos(a),size=10+8*(1+sin(p.time*9+j*.83));
   bloom(x,y,size*1.98,tone,.62);
   if(j%3===1)signature(p.i,x,y,18+6*power+3*sin(p.time*6+j),a*.42+.19*sin(p.time*4+j));
   else star(x,y,size*.89,j%2?'#fff9c2':'#fffdec',a*.54)
  }
  g.restore()
 }
}

// Only step progress is literal. The local illustrations never report a
// result, error count or preview of project files. The meter is actual steps.
function projection(p,state){
 const {t,tool}=state,a=plate(p),hue=cast[p.i].tint
 if(a.open<.002)return
 const v=tokenAt(p),target=a.x-p.panelSide*250*a.size
 g.save();g.globalAlpha=a.open
 const edge=new Path2D();edge.moveTo(v.x,v.y)
 edge.bezierCurveTo(v.x+60*p.panelSide,v.y-78,target-54*p.panelSide,a.y+168,target,a.y+99)
 shape(edge,null,rgba(hue,.47),8);g.setLineDash([4,14]);g.lineDashOffset=-39*t
 shape(edge,null,'#fff4cc',3.4);g.setLineDash([])
 star(v.x,v.y,15+3*sin(6*t),'#fffcd5',t*.56)
 bloom(a.x,a.y,436,hue,.22,.74)
 g.translate(a.x,a.y);g.scale(a.size,a.size);g.transform(1,-p.panelSide*.024,.006,1,0,0)
 g.translate(-264,-167)
 box(0,9,528,334,26,'#17142c36')
 box(0,0,528,334,25,blend(0,0,511,358,'#282741f8','#27233cf5','#19283ef9'),'#fbf8ffdf',3)
 for(let j=0;j<3;j++)oval(32+j*21,33,6.5,6.5,[hue,'#ffd28d','#72debc'][j])
 segment(20,66,508,66,'#ffffff26',2)
 ring(485,33,12,t*2.8,t*2.8+4.63,hue,4)
 // Keep a single legible title while the illustrations cross-fade.
 label(jobs[tool]?.[0] ?? jobs.work[0],264,34,a.font,'#f8f5ff',650,'center')
 if(state.observed)oval(485,33,5,5,'#7de7cb')
 if(state.prior)screen(state.prior,t,1-state.blend)
 screen(tool,t,state.blend)
 box(45,322,438,6,3,'#ffffff18')
 if(state.ratio>0)box(45,322,438*state.ratio,6,3,hue)
 g.restore()
}
function tea(p){
 if(!p.cup||p.cup<.002)return
 const lip=lipPoints[p.i][p.d]
 if(!lip)return
 const dir=p.panelSide,sip=p.sip
 const x=p.x+mix(dir*105,(lip[0]-240)*p.scale+dir*22,sip)
 const y=p.y+mix(-221,(lip[1]-BASE)*p.scale+47,sip)+p.bob*p.scale
 g.save();g.globalAlpha*=p.cup;g.translate(x,y)
 g.rotate(dir*(.03+.29*sip))
 const tint=cast[p.i].tint,whiteCup='#fffdf5'
 for(let k=0;k<2;k++){
  const f=frac(.51*p.time+.47*k)
  const steam=new Path2D(),sx=13-27*k,sy=-40-f*38
  steam.moveTo(sx,sy);steam.bezierCurveTo(sx+13,sy-13,sx-13,sy-19,sx,sy-33)
  shape(steam,null,rgba('#fff8eb',.86*sin(f*Math.PI)*(1-sip)),5)
 }
 oval(38*dir,-2,22,24,null,whiteCup,12)
 box(-41,-29,82,69,21,blend(-41,0,41,0,'#e0e2ff','#fffef5','#f8e7e4'),tint,4)
 oval(0,-29,41,12,'#bc7551',whiteCup,6)
 star(0,7,20,tint,.16)
 g.restore()
}
function delivery(state){
 if(state.transfer){
   const {u,opacity}=state.transfer
   const [from,to]=state.people
   const a=tokenAt(from),b=tokenAt(to)
   const x=mix(a.x,b.x,u),y=mix(a.y,b.y,u)-186*sin(u*Math.PI)
   const tint=cast[from.i].tint
   g.save();g.globalAlpha=opacity
   for(let j=1;j<=11&&u>0&&u<1;j++){
    const s=clamp(u-j*.021)
    const xx=mix(a.x,b.x,s),yy=mix(a.y,b.y,s)-186*sin(s*Math.PI)
    oval(xx,yy,12-j,12-j,rgba('#fff8cb',.56*(1-j/12)))
   }
   relayCard(x,y,1.1,state.t,tint,.11*sin(state.t*3)+sin(u*TAU)*.27)
   g.restore()
 }else if(state.alert||state.done){
   const p=state.people[0],done=state.done
   const x=p.x+395*state.dir,y=466+9*sin(p.time*2.3)
   const color=done?'#16ac89':state.pose==='failed'?'#dc536a':state.pose==='blocked'?'#ce740d':'#677793'
   g.save();g.translate(x,y);g.rotate(.077*state.dir+.025*sin(p.time*2.4))
   oval(0,0,84,84,'#fffbf1fa','#ffffffe0',4);oval(0,0,69,69,color)
   if(done)tick(0,2,52,'#fff');else if(state.pose==='interrupted'){
    for(let j of [-1,1])box(j*17-8,-29,16,58,6,'#fff')
   }else{segment(0,-32,0,9,'#fff',15);oval(0,35,8,8,'#fff')}
   g.restore()
 }
}
return function paint(state,actors,gpu){
 const cam={pan:state.pan}
 g.save()
 const w=g.canvas.width,h=g.canvas.height
 g.setTransform(w/1920,0,0,h/1080,0,0)
 scene(state,cam)
 gpu?.draw(state.people)
 for(const p of state.people){castGlow(p);shadow(p);projection(p,state)}
 for(const p of state.people)if(gpu)sprite(p);else flat(p,actors.get(p.i))
 for(const p of state.people){tea(p);props(p)}
 delivery(state);afterFX(state);foreground(state,cam)
 g.restore()
}
}
