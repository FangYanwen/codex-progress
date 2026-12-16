import { handAnchor, keySide } from './clips.js'
import { sin, cos } from './skeleton.js'

// Local drawings in the actor's coordinate system. The sprite and the prop
// share the same step, hand lift, direction and transition clock.
export function createProps({g,box,oval,shape,segment,star}) {
 const ink='#413752',paper='#fff9e7',gold='#ffc760',mint='#66e5bb',
       rose='#ff818a',blue='#83d5ff',violet='#ad92ff',steel='#b8d4e7'
 const dot=(x,y,r,c,stroke,w)=>oval(x,y,r,r,c,stroke,w)
 const line=(x,y,x2,y2,c,w=6)=>segment(x,y,x2,y2,c,w)
 const items={
  book(u){
   for(const d of [-1,1]){
    g.save();g.scale(d,1)
    shape('M0 -30Q27 -52 70 -44V42Q33 33 0 54Z',gold,ink,6)
    shape('M0 -34Q27 -59 62 -51V31Q31 24 0 46Z',paper,ink,4)
    for(let j=0;j<3;j++)line(13,-21+18*j,47,-28+18*j,'#c39f8e',5)
    g.restore()
   }
   if(u>.01&&u<.99){
    g.save();g.scale(1-2*u,1)
    shape('M0 -32Q19 -82 61 -62L61 18Q22 23 0 43Z',paper,ink,4);g.restore()
   }
  },
  board(u){
   box(-48,-62,96,124,12,'#ca9161',ink,6);box(-39,-52,78,104,6,paper)
   box(-24,-68,48,25,7,steel,ink,5)
   for(let k=0;k<3;k++)line(-23,-22+25*k,22,-22+25*k,'#aa9aba',7)
   if(u>.23)shape('M-5 20L13 38L51 -5',null,'#148e75',12)
  },
  pencil(){
   box(-16,-73,32,112,7,gold,ink,6);box(-15,-70,30,26,6,rose)
   line(-15,-43,15,-43,ink);line(-6,-28,-6,26,paper,5)
   shape('M-16 37H16L0 71Z',paper,ink,5);dot(0,66,5,ink)
  },
  folder(u){
   shape('M-63 46V-48H-11L5 -33H61V46Z','#d78b42',ink,6)
   box(-49,-51+26*u,98,68,8,paper,ink,4)
   box(-65,-19,132,76,10,gold,ink,6);box(-29,4,60,16,7,paper)
  },
  keys(u){
   box(-84,-40,168,80,15,ink,paper,5)
   for(let y=0;y<2;y++)for(let x=0;x<6;x++)
    box(-69+x*24,-26+y*19,18,13,4,x===(u>0?4:1)&&y===0?gold:steel)
   box(-43,13,86,12,5,mint)
  },
  plug(u){
   shape('M-74 33Q-26 48 -14 3',null,ink,14)
   for(const y of [-19,19])line(21,y,67,y,steel,12)
   box(-32,-36,68,72,17,u>.72?mint:blue,ink,6)
   line(-10,-17,-10,17,paper,8)
  },
  wrench(){
   shape('M-10 70V-18Q-51 -48 -17 -81L-13 -50H14L17 -81Q52 -47 12 -18V70Q0 83 -10 70Z',steel,ink,6)
   line(0,-6,0,40,blue,7);dot(0,60,6,ink)
  },
  switch(u){
   box(-51,-32,102,78,15,ink,paper,5)
   line(-27,14,27,14,u>.5?mint:rose,12)
   const x=69*u-34
   line(0,9,x,-42,steel,11);dot(x,-46,21,gold,ink,6)
  },
  brush(){
   shape('M-14 -28L-9 71Q0 94 9 71L14 -28Z',gold,ink,6)
   shape('M-19 -30Q-41 -58 6 -91Q4 -69 21 -55Q32 -42 16 -30Z',rose,ink,6)
   box(-17,-33,34,26,4,steel,ink,4)
  },
  ruler(){
   box(-84,-20,168,40,6,gold,ink,6)
   for(let j=0;j<11;j++)line(-70+j*14,-19,-70+j*14,j%2?-7:3,ink,4)
  },
  snips(u){
   for(const d of [-1,1]){
    g.save();g.rotate(d*(.12+.43*u))
    shape('M-33 -9H74L49 8H-33Z',steel,ink,4)
    dot(-48,0,20,d>0?rose:gold,ink,5);dot(-48,0,9,paper)
    g.restore()
   }
   dot(0,0,10,gold,ink,4)
  },
  broom(){
   line(0,-86,0,25,ink,19);line(0,-83,0,23,'#edaf77',11)
   shape('M-24 15H24L53 83Q0 100 -53 83Z',gold,ink,6)
   for(let j=-1;j<2;j++)line(12*j,49,22*j,86,'#ce834f',5)
   box(-31,7,62,25,6,violet,ink,4)
  },
  lens(){
   line(0,7,0,73,ink,26);line(0,20,0,66,gold,15)
   dot(0,-30,48,'#85caffbb',ink,10);dot(0,-30,39,null,paper,6)
   shape('M-24 -38Q-21 -53 -7 -54',null,paper,9)
  },
  watch(t){
   box(-15,-76,30,37,9,gold,ink,6)
   dot(0,0,56,paper,ink,8);dot(0,0,45,null,'#e49d42',7)
   line(0,0,-20,-16,ink,8);line(0,0,32*sin(t*1.9),-32*cos(t*1.9),rose,7)
   dot(0,0,7,ink)
  },
  phone(u){
   box(-39,-69,78,138,15,ink,paper,5)
   box(-29,-53,58,101,8,blue)
   box(-20,-37,40,34,7,paper);box(-19,9,38,19,7,u>.6?gold:mint)
   line(-9,57,9,57,paper,4);dot(13,20,6+4*u,rose)
  },
  frame(u){
   box(-68,-48,136,96,11,ink,paper,5)
   box(-56,-36,112,72,6,blue)
   shape('M-55 28L-24 -9L-4 12L25 -22L55 13V35H-55Z','#5da485')
   line(u*34,-36,u*34,36,paper,5);dot(u*34,0,10,paper)
  },
  pointer(){
   line(0,54,0,-85,ink,14);line(0,51,0,-85,paper,8)
   line(0,56,0,14,violet,14);star(0,-88,26,gold,.17)
  },
  shield(){
   shape('M0 -70Q32 -48 57 -49L53 2Q47 49 0 69Q-47 49 -53 2L-57 -49Q-34 -47 0 -70Z',blue,ink,6)
   shape('M-25 -4L-5 18L27 -20',null,ink,11)
   shape('M-25 -8L-5 14L27 -24',null,paper,8)
  },
  envelope(){
   box(-65,-44,130,88,11,paper,ink,6)
   shape('M-62 -35L0 12L62 -35',null,'#ad7955',7)
   dot(0,9,16,rose);star(0,9,11,paper)
  },
  flag(){
   line(-21,-84,-21,73,ink,14);line(-21,-84,-21,73,gold,8)
   shape('M-18 -81Q10 -91 38 -72Q57 -63 78 -73L63 -38L78 -10Q54 4 26 -9Q3 -24 -18 -16Z',mint,ink,6)
   star(22,-48,22,paper)
  },
  parcel(){
   box(-60,-55,120,110,9,'#e39961',ink,6)
   box(-58,-52,116,35,6,gold);box(-11,-54,22,54,3,paper)
   box(-43,14,42,23,4,paper)
  },
 }
 return function props(p){
  if(!p.grips)return
  const dir=p.panelSide
  for(const prop of p.grips){
   if(prop.opacity<.002)continue
   g.save()
   g.globalAlpha*=prop.opacity
   let phase=prop.phase
   const [hx,hy]=handAnchor(p,prop.kind)
   const desk=prop.kind==='keys'
   const grip=desk ? 0 : ['book','board'].includes(prop.kind) ? .33 : .7
   g.translate(hx+dir*prop.x*grip,hy+prop.y*grip)
   if(desk){
    phase=keySide(p.cel)
    g.scale(1.15,.93)
   }else g.scale(dir,1)
   g.rotate(prop.angle)
   items[prop.kind](phase)
   g.restore()
  }
 }
}
