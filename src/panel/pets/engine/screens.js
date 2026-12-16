import { TAU, smooth, clamp, frac, sin, cos, rgba } from './skeleton.js'

// A 528 × 334 illustration, not a miniature terminal or a copy of project data.
// Large silhouettes should remain legible even on a 320px-wide sidebar.
export function createScreens({g, box, oval, segment, shape, star, ring, blend, design}) {
 const paper='#fff6e6',ink='#4d456a',ice='#a6dcff',white='#f8f5ff',lilac='#c4aeff',
       gold='#ffd48b',mint='#7de7cb',rose='#ff9da6',muted='#8583aa',pane='#393952'
 const point=(x,y,r,c)=>oval(x,y,r,r,c)
 const bar=(x,y,w,c,h=12)=>box(x,y,w,h,h/2,c)
 function place(x,y,angle,draw){
  g.save();g.translate(x,y);g.rotate(angle);draw();g.restore()
 }
 function pencil(x,y,angle,color=gold){
  place(x,y,angle,()=>{
   box(-12,-104,24,80,4,color,'#fff6db',2.5)
   box(-12,-92,24,11,1,ink)
   segment(-5,-74,-5,-32,'#fff8c8',3)
   shape('M-12 -25H12L0 0Z',paper,paper,2)
   shape('M-4 -9H4L0 0Z',ink)
  })
 }
 function glass(x,y,angle){
  place(x,y,angle,()=>{
   segment(0,57,0,106,ink,24)
   segment(0,59,0,100,gold,17)
   oval(0,0,64,64,'#7de1ff26',ink,16)
   oval(0,0,64,64,null,ice,10)
   ring(0,0,49,3.68,4.71,'#ffffffed',7)
  })
 }
 function arrow(x,y,angle,color){
  place(x,y,angle,()=>{
   shape('M-37 0H35M14 -22L36 0L14 22',null,color,12)
  })
 }
 function cursor(x,y,press){
  place(x,y,-.24,()=>{
   g.scale(1-.16*press,1-.16*press)
   shape('M0 0L2 57L17 43L31 66L45 57L30 35L54 33Z',ink,white,4)
  })
 }
 function folder(x,y,w,h,fill){
  box(x,y,w*.5,h*.42,10,fill)
  box(x,y+16,w,h-16,12,fill)
  box(x+13,y+29,w-26,h-39,7,white)
  box(x,y+43,w,h-43,11,blend(x,y+43,x,y+h,fill,gold),'#ffeabd',3)
 }
 function sheet(x,y,w,h,c){
  box(x,y,w,h,12,c)
  bar(x+20,y+20,w*.43,ink,15)
  for(let j=0;j<3;j++)bar(x+20,y+55+23*j,w-(j===2?83:44),'#b0abc9',9)
 }
 function terminal(t){
  box(30,89,468,201,16,'#13172c',muted,3)
  shape('M61 125L94 151L61 177',null,mint,14)
  const n=frac(.17*t+.36),x=133+Math.round(8*n)*29
  for(let k=0;k<8&&133+k*29<x;k++)box(133+k*29,136,20,30,5,k>4?gold:ice)
  box(x,129,11,44,4,rgba(white,.74+.25*sin(7*t)))
  for(let j=0;j<3;j++){
   bar(64,209+j*24,[281,197,309][j],j===1?muted:pane,10)
   point(447,212+j*24,6,rgba(mint,.65+.35*sin(t*3-j)))
  }
 }
 function book(t){
  const f=frac(t*.28+.26),v=smooth(.29,.85,f)
  shape('M64 112Q151 76 264 117Q373 76 464 112V284Q370 255 265 298Q154 260 64 284Z','#d48753','#f7c688',8)
  for(const dir of [-1,1]){
   g.save();g.translate(264,0);g.scale(dir,1)
   shape('M0 111Q91 73 186 102V268Q95 242 0 282Z',blend(0,113,190,170,'#e8c19d',paper,'#fffaf4'))
   bar(26,127,84,dir===1?'#9eb3da':'#d58d61',17)
   for(let j=0;j<4;j++)bar(26,162+22*j,j===3?87:135,'#b19990',9)
   if(dir===1)shape('M134 94L158 96V146L146 134L134 144Z','#e8866e')
   g.restore()
  }
  if(v>0&&v<1){
   const w=186*cos(Math.PI*v),h=34*sin(Math.PI*v)
   const leaf=new Path2D()
   leaf.moveTo(264,111);leaf.quadraticCurveTo(264+w*.5,77-h,264+w,102-h*.46)
   leaf.lineTo(264+w,268-h);leaf.quadraticCurveTo(264+w*.5,238-h,264,282)
   shape(leaf,v<.5?'#fff9eb':'#ffe8ca','#dbbb9e',3)
  }
  segment(264,113,264,282,'#ca9e83',4)
 }
 function code(t){
  const colors=[lilac,ice,mint,gold,white],q=frac(t*.19+.34)
  for(let j=0;j<6;j++){
   const y=95+j*37,tab=[0,1,2,2,1,0][j],end=clamp((q*6.6-j)*1.9)
   point(36,y+5,5,muted)
   let x=67+tab*30
   for(let n=0;n<3;n++){
    const len=37+((n+3)*31+(j+7)*26)%87
    const w=len*(j<2?1:.25+.75*clamp(end*3-n))
    bar(x,y,w,colors[(n+j)%5],13);x+=w+12
   }
   if(j===Math.floor(q*6))box(x,y-5,6,24,2,white)
  }
 }
 function chart(t){
  const path=new Path2D(),pts=[]
  for(let j=0;j<7;j++){
   const x=62+67*j,h=46+[15,42,84,55,92,109,139][j]+16*sin(.92*t+j)
   const c=j<4?'#a2b3ff':'#65edcf'
   box(x-18,296-h,36,h,8,blend(0,296-h,0,296,c,rgba(c,.3)))
   pts.push([x,290-h]);path.lineTo(x,290-h)
  }
  shape(path,null,'#ebfbfe',5)
  for(const [x,y] of pts)oval(x,y,7,7,pane,white,4)
 }
 function browser(t,mobile=false){
  const u=.5+.5*sin(t*1.46)
  if(mobile){
   box(70,81,139,220,22,ink,white,6)
   box(81,94,117,192,15,'#eff0ff')
   bar(118,97,44,ink,9)
   box(90,123,99,48,8,lilac)
   for(let j=0;j<3;j++)bar(94,187+23*j,j===2?57:87,'#9697c3',9)
   bar(102,256,76,mint,19)
   for(let k=0;k<3;k++){
    const x=292+(k===1?80:0),y=115+(k===2?80:0)
    box(x,y,57,57,7,null,white,8);box(x+15,y+15,27,27,4,ice)
   }
   shape('M372 193H399V217H423V247H396M373 231V247',null,white,9)
   bar(265,110+148*u,192,mint,7)
  }else{
   box(44,87,440,208,14,'#eff4ff')
   box(44,87,440,39,13,'#a6bbdf')
   box(44,111,440,15,0,'#a6bbdf')
   for(let j=0;j<3;j++)point(65+19*j,106,6,[white,gold,mint][j])
   bar(146,99,262,'#f6f8ff',15)
   box(63,142,138,134,8,'#c7dbff')
   point(160,174,17,'#fff8c9')
   shape('M63 246L107 186L139 227L166 202L201 246V272H63Z','#86a9ea')
   bar(227,148,129,ink,18)
   for(let i=0;i<2;i++)bar(227,186+i*21,210-i*42,'#a5afce',10)
   box(227,232,123,40,12,u<.55?'#99bbff':'#54c9b4')
   cursor(330+61*u,235-57*u,1-u)
  }
 }
 function server(x,y,c,t){
  for(let j=0;j<3;j++){
   box(x,y+54*j,123,43,9,pane,c,4)
   point(x+22,y+21+j*54,7,rgba(c,.7+.3*sin(t*3-j)))
   bar(x+47,y+17+j*54,51,c,9)
  }
 }
 function gear(x,y,r,t,c){
  place(x,y,t,()=>{
   for(let j=0;j<8;j++){g.rotate(TAU/8);box(-r*.18,-r*1.21,r*.36,r*.44,4,c)}
   oval(0,0,r*.7,r*.7,null,c,r*.55);point(0,0,r*.19,white)
  })
 }
 function parcel(t){
  place(264,186+9*sin(2*t),0,()=>{
   shape('M-95 -41L0 -86L95 -41L0 7Z','#f1d4a4','#fff3bb',4)
   shape('M-95 -41L0 7V96L-95 47Z','#b3765c','#ffe5b5',4)
   shape('M95 -41L0 7V96L95 47Z','#eaaf76','#ffe3a4',4)
   shape('M-68 -52L26 -6V38L54 24V-21L-40 -66Z','#fff0be')
   shape('M-40 57V6M-59 27L-40 6L-21 43',null,paper,7)
   star(128,-50,25+6*sin(t*4),'#ffeeb8',.4);star(-150,12,22+4*sin(t*4),ice,-.2)
  })
 }
 const scenes={
  plan(t,u){
   for(let i=0;i<3;i++){
    const x=37+158*i,c=[ice,lilac,mint][i]
    box(x,87,139,204,14,pane);bar(x+13,100,76,c,13)
    for(let j=0;j<2;j++){
     if((i===1&&j===0)||(i===2&&j===1))continue
     box(x+12,130+j*77,115,64,9,ink)
     bar(x+24,142+j*77,53,c,11);bar(x+24,166+j*77,83,'#cac5e1',8)
    }
   }
   const x=207+158*u,y=129+77*u-23*sin(u*Math.PI)
   box(x,y,115,64,9,paper);bar(x+12,y+12,52,'#db976a');bar(x+12,y+35,84,muted,9)
   cursor(x+73,y+34,.1)
  },
  search(t,u){
   for(let i=0;i<3;i++)folder(40+i*157,122,135,122,[ice,lilac,mint][i])
   glass(129+251*u,182+16*sin(t*2.4),-.65)
  },
  read:book,
  review(t,u){
   const rows=[mint,rose,lilac]
   for(let i=0;i<3;i++){
    const y=88+i*72,c=rows[i]
    box(29,y,457,62,12,rgba(c,.12))
    if(i===2){
     shape('M48 270V252Q48 247 54 247H80Q86 247 86 253V268Q86 273 81 273H64L54 282V273H49Z',null,c,4)
    }else{
     segment(52,y+31,82,y+31,c,8)
     if(i===0)segment(67,y+16,67,y+46,c,8)
    }
    bar(110,y+14,[166,207,150][i],white,13)
    bar(110,y+38,[243,152,209][i],rgba(c,.76),9)
   }
   bar(114,286,27+162*u,gold,5)
   pencil(339+61*sin(t*1.76),177+99*u,.52+.13*sin(t*4))
  },
  write(t,u){
   box(86,97,334,203,15,'#a484b3')
   sheet(94,83,325,205,paper)
   for(let j=0;j<5;j++)bar(74,109+36*j,32,ice,11)
   bar(116,247,58+139*u,ink)
   pencil(174+139*u,247+3*sin(t*8),.63+.1*sin(t*4),rose)
  },
  code,
  design(t,u){design(t,.16+.65*u)},
  media(t,u){
   box(59,98,361,177,15,'#b2cff8',white,6)
   point(331,143,25,'#fff2b9')
   shape('M61 255L159 135L260 257L325 192L418 269H61Z','#817cd2')
   shape('M66 270L206 180L316 270Z','#a698f1')
   const x=98+125*u
   shape('M'+x+' 142v-29h38M'+(x+188)+' 142v-29h-38M'+x+' 220v29h38M'+(x+188)+' 220v29h-38',null,white,8)
   pencil(x+181,246,.6,rose)
  },
  preview(t){browser(t)},
  mobile(t){browser(t,true)},
  api(t,u){
   server(33,113,ice,t);server(372,113,mint,t+.84)
   for(const dir of [-1,1]){
    const x=264+dir*(u-.5)*70,y=189-dir*34
    segment(182,y,344,y,ink,8)
    arrow(x,y,dir>0?0:Math.PI,dir>0?gold:lilac)
   }
  },
  sql(t,u){
   for(let i=2;i>=0;i--){
    const y=119+i*56
    box(49,y,146,49,0,'#7a88d6')
    oval(122,y+48,73,22,'#7a88d6',ice,4)
    oval(122,y,73,22,'#b6d3ff',white,4)
    point(156,y+44,6,i===Math.round(u*2)?mint:white)
   }
   box(251,102,230,176,10,pane,ice,4)
   box(253,104,226,37,6,ice)
   box(256,145+86*u,220,39,4,rgba(mint,.24))
   for(let j=0;j<3;j++){
    segment(254,141+45*j,476,141+45*j,muted,2)
    for(let k=0;k<3;k++)bar(268+76*k,159+j*45,32+(j+k)%2*14,k===1?mint:lilac,10)
   }
  },
  data:chart,
  perf(t,u){
   for(let j=0;j<3;j++){
    const a=Math.PI+j*1.047
    ring(264,267,157,a+.04,a+.997,[ice,mint,gold][j],30)
   }
   for(let j=0;j<=10;j++){
    const a=Math.PI+j*.314
    segment(264+117*cos(a),267+117*sin(a),264+128*cos(a),267+128*sin(a),white,5)
   }
   const angle=3.61+1.83*u+.03*sin(t*8)
   segment(264,267,264+122*cos(angle),267+122*sin(angle),rose,14)
   point(264,267,25,white);point(264,267,12,ink)
  },
  config(t,u){
   for(let j=0;j<3;j++){
    const y=118+70*j,w=118+(.5+.5*sin(t*1.35+j*2))*174,c=[ice,lilac,mint][j]
    bar(59,y-8,410,pane,16);bar(59,y-8,w,c,16)
    point(59+w,y,24,white);point(59+w,y,14,c)
   }
  },
  terminal,
  build(t,u){
   gear(222,199,79,t*.63,gold);gear(353,153,48,-t*.63+.38,ice)
   for(let i=0;i<3;i++)box(59,252-i*55,59,40,6,i===2?rgba(lilac,.54+u*.46):lilac)
   star(411,242,12+12*u,white)
  },
  git(t,u){
   segment(91,222,444,222,muted,13)
   shape('M91 222C160 222 134 128 214 128H326C390 128 353 222 444 222',null,mint,12)
   for(const [x,y] of [[91,222],[214,128],[326,128],[264,222],[444,222]]){
    oval(x,y,21,21,ink,y===128?mint:lilac,8)
   }
   point(214+112*u,128,10,white);point(91+353*u,222,9,gold)
  },
  test(t,u){
   box(40,89,286,207,15,'#ececfc')
   bar(117,80,129,muted,22)
   for(let j=0;j<3;j++){
    const y=121+53*j
    box(62,y,34,34,8,null,'#8682b2',5)
    bar(119,y+3,154-17*j,ink,11);bar(119,y+23,109+13*j,'#aba8ce',8)
    if(j===Math.round(u*2))point(79,y+17,9,'#7055d7')
   }
   const a=TAU*t*.29
   oval(418,188,62,62,pane,muted,5)
   ring(418,188,48,a,a+4.1,mint,10)
   shape('M405 169L440 188L405 208Z',mint)
  },
  debug(t,u){
   for(let j=0;j<5;j++){
    bar(46,114+j*36,118+53*(j%2),j===2?rose:muted,13)
    bar(251,114+j*36,196-49*(j%2),pane,13)
   }
   const x=318+61*sin(t*1.36),y=176+16*sin(t*2.62)
   for(const dir of [-1,1]){
    for(let j=-1;j<=1;j++)segment(x+16*dir,y+10*j,x+40*dir,y+24*j,rose,7)
    segment(x,y-14,x+22*dir,y-39,rose,5)
   }
   oval(x,y,27,33,rose);segment(x,y-12,x,y+28,ink,5);bar(x-23,y-16,46,ink,6)
   glass(x-30+41*u,y+4,-.71)
  },
  deploy(t,u){
   shape('M137 253C54 252 42 138 135 137C169 55 303 70 317 148C410 93 484 244 388 252Z',
    blend(160,85,189,259,'#dbedff','#8d9de5'),white,5)
   place(258,214-39*u,-Math.PI/2,()=>{
    segment(-64,0,39,0,ink,19);shape('M13 -34L49 0L13 34',null,ink,18)
   })
   for(let j=0;j<3;j++)point(181+78*j,287,8,rgba(mint,.63+.36*sin(t*3-j)))
  },
  publish:parcel,
  clean(t,u){
   for(let j=0;j<7;j++){
    const x=67+(j*97)%363
    star(x,136+(j*73)%145,10+10*(.5+.5*sin(t*2.14-j)),j%2?mint:gold)
   }
   place(206+116*u,194+17*sin(t*3),.46+.19*sin(t*2),()=>{
    segment(0,-118,0,9,'#f7c68d',20)
    shape('M-34 0H34L62 79Q-4 98 -62 79Z',gold,paper,4)
    box(-44,-10,88,35,8,lilac)
    for(let j=-1;j<=1;j++)segment(j*18,52,j*26,85,'#cd855f',5)
   })
  },
  wait(t,u){
   oval(260,190,99,99,pane,white,8)
   for(let k=0;k<12;k++){
    const a=k*TAU/12
    point(260+78*cos(a),190+78*sin(a),k%3?4:7,k%3?muted:mint)
   }
   segment(260,190,226,158,lilac,12)
   segment(260,190,260+63*sin(t*1.09),190-63*cos(t*1.09),gold,10)
   point(260,190,11,white)
   for(const x of [74,445])for(let j=0;j<3;j++)point(x,151+j*40,7,rgba(ice,.55+.4*sin(t*2-j)))
  },
  save(t,u){
   folder(124,132,281,153,'#e3a161')
   sheet(156,84+68*u,210,136,'#f8f1ff')
   box(123,193,283,95,14,blend(0,187,0,287,'#ffdf9d','#e8975a'),paper,4)
   bar(219,225,92,paper,28)
   arrow(455,156+55*u,Math.PI/2,mint)
  },
  mini(t,u){
   // The simulator and its inspection rail use only schematic elements.
   box(43,90,442,198,17,pane,muted,4)
   box(65,104,143,171,20,ink,white,5)
   box(76,116,121,148,11,'#edfbff')
   bar(119,119,36,ink,9)
   for(let j=0;j<6;j++){
    const x=88+35*(j%3),y=145+34*Math.floor(j/3)
    box(x,y,26,26,8,[lilac,ice,mint,rose,gold,'#b19bef'][j])
   }
   bar(93,229,85,'#55bda8',16)
   for(let j=0;j<4;j++){
    const y=123+j*37
    point(259,y+5,8,j===1?mint:ice)
    bar(279,y,[104,162,83,128][j],j===1?mint:muted)
   }
   cursor(136+27*sin(t*1.7),208-42*u,1-u)
  },
  spec(t,u){
   const w=176+128*u
   box(72,143,w,108,13,'#6963a2',lilac,4)
   bar(96,167,w*.57,white,17);bar(96,203,w*.73,ice,13)
   segment(72,103,72+w,103,rose,4)
   for(const x of [72,72+w]){
    segment(x,90,x,269,rose,4)
    for(const y of [143,251])box(x-8,y-8,16,16,3,white,rose,3)
   }
   for(let j=0;j<2;j++){
    const x=420+45*j
    segment(x,143,x,251,mint,5)
    for(const y of [143,251])segment(x-12,y,x+12,y,mint,4)
   }
   box(32,271,464,27,5,gold)
   for(let j=0;j<=24;j++)segment(47+j*18,273,47+j*18,j%4?281:290,ink,3.5)
  },
  contract(t,u){
   box(107,90,314,200,18,white)
   shape('M74 114Q52 114 52 135V171Q52 190 30 190Q52 190 52 209V242Q52 265 74 265 M454 114Q476 114 476 135V171Q476 190 498 190Q476 190 476 209V242Q476 265 454 265',null,lilac,10)
   bar(130,108,124,ink,19)
   for(let j=0;j<3;j++){
    const y=157+43*j
    box(130,y-8,24,24,6,ink)
    bar(169,y,74,'#978acb')
    arrow(288,y+5,0,'#65a9d5')
    bar(342,y,51,j===1?'#df8c73':'#49b7a3')
   }
   box(119,138+86*u,289,47,10,'#6ecbfa1a','#9685e8',4)
  },
  network(t){
   server(354,111,ice,t)
   box(34,131,110,91,10,ink,white,6)
   box(47,144,84,64,4,pane)
   shape('M88 156V197M69 176H108M61 244H117M89 225V241',null,mint,8)
   for(let j=0;j<2;j++){
    const y=146+j*79,x=j?325:171,dir=j?-1:1,k=frac(.48*t+.5*j)
    const tone=j?gold:mint
    segment(169,y,322,y,muted,5)
    shape(j?'M192 208L169 225L192 242':'M302 129L325 146L302 163',null,tone,8)
    box(x+dir*k*154-16,y-11,32,22,5,tone,white,3)
   }
  },
  scan(t,u){
   // Decorative finder marks only. No QR payload or link is encoded.
   box(163,88,202,202,18,white)
   for(const [x,y] of [[185,110],[280,110],[185,205]]){
    box(x,y,63,63,7,null,ink,10)
    box(x+19,y+19,25,25,4,ink)
   }
   for(const [x,y] of [[275,200],[321,200],[298,223],[275,246],[321,246]])box(x,y,20,20,3,ink)
   for(const d of [-1,1])place(264,189,0,()=>{
    g.scale(d,1);shape('M-123 -96H-161V-58M-161 58V96H-123',null,ice,9)
   })
   const y=101+175*u
   box(121,y-16,286,32,16,'#58e9c050');bar(117,y-4,294,'#35cbab',9)
  },
  slice(t,u){
   box(42,106,246,171,16,ice,white,4)
   point(104,155,25,gold)
   shape('M48 243L151 152L195 202L229 168L282 219V271H48Z','#7d78bb')
   shape('M48 259L100 211L154 251L211 200L282 251V271H48Z',mint)
   const x=82+76*u
   for(const i of [-1,1])for(const j of [-1,1]){
    const a=x+48+48*i,b=191+54*j
    segment(a,b,a-i*25,b,white,7);segment(a,b,a,b-j*25,white,7)
   }
   arrow(337,192,0,gold)
   for(let k=0;k<2;k++)box(398,99+k*99,84,81,12,k?mint:lilac,white,4)
   star(441,139,27,white,.21*t);point(440,238,22,ink)
  },
  compare(t,u){
   const x=111+306*u
   box(37,99,454,177,13,'#7772a1',white,4)
   point(391,139,23,paper)
   shape('M40 245L144 151L213 203L307 127L488 242V272H40Z','#b2a9e5')
   g.save();g.beginPath();g.rect(37,99,x-37,177);g.clip()
   box(37,99,454,177,13,'#b1e8ff')
   point(127,146,24,gold)
   shape('M40 245L144 151L213 203L307 127L488 242V272H40Z','#68bea9')
   shape('M40 253L138 207L266 260L363 199L488 243V272H40Z',mint)
   g.restore()
   box(37,99,454,177,13,null,white,4)
   segment(x,85,x,290,white,8);point(x,191,32,white)
   place(x,191,0,()=>shape('M-7 -9L-17 0L-7 9M7 -9L17 0L7 9',null,ink,5))
  },
  logs(t){
   box(36,91,456,197,14,'#15192e',muted,4)
   const cycle=frac(t*.64),row=Math.floor(t*.64)
   g.save();g.beginPath();g.rect(43,100,439,179);g.clip()
   for(let j=0;j<6;j++){
    const y=112+(j-cycle)*38,k=(row+j)%6
    const color=k===3?rose:k===1?gold:mint
    point(72,y+4,8,color);bar(94,y,45,muted)
    bar(164,y,[104,76,143,80,66,116][k],color)
    bar(329,y,k%2?98:63,k===3?rose:ice)
   }
   g.restore()
   shape('M450 126V231M430 211L450 232L470 211',null,gold,7)
  },
  migrate(t){
   for(const [x,color] of [[109,lilac],[419,mint]]){
    for(let j=2;j>=0;j--){
     const y=120+j*54
     box(x-70,y,140,65,22,pane,color,5)
     oval(x,y+7,70,24,ink,color,5)
     point(x+34,y+44,6,color)
    }
   }
   for(let i=0;i<3;i++){
    const k=frac(.38*t+i/3)
    const x=189+150*k,y=180-57*sin(Math.PI*k)
    place(x,y,(k-.5)*.84,()=>{
     box(-15,-19,30,38,5,[white,ice,gold][i])
     for(let j=0;j<2;j++)bar(-9,-9+j*11,18,ink,5)
    })
   }
   arrow(264,241,0,gold)
  },
  ci(t){
   const k=frac(.19*t)*4
   shape('M61 192H464',null,muted,15)
   segment(61,192,61+403*clamp(k/3),192,mint,9)
   for(let j=0;j<4;j++){
    const x=61+134*j,finished=j<Math.floor(k),active=j===Math.floor(k)
    oval(x,192,40,40,pane,finished?mint:active?ice:muted,6)
    if(finished)shape('M'+(x-20)+' 192l14 14 27-30',null,mint,9)
    else if(active)gear(x,192,20,t*1.88,gold)
    else point(x,192,10,muted)
    bar(x-26,256,52,active?gold:muted,10)
   }
   const x=61+134*Math.floor(k)
   place(x,110+6*sin(4*t),0,()=>shape('M-21 -9H21L0 13Z',gold))
  },
  install(t,u){
   shape('M102 222V264Q102 282 120 282H408Q426 282 426 264V222',null,ice,16)
   const y=148+48*u
   place(264,y,0,()=>{
    box(-74,-58,148,117,14,'#d5996f',gold,6)
    box(-70,-56,140,35,8,gold)
    box(-17,-56,34,53,3,paper)
    segment(-47,35,-19,35,paper,9)
   })
   for(const x of [94,434])place(x,137+29*u,Math.PI/2,()=>shape('M-42 0H28M5 -21L28 0L5 21',null,mint,12))
   star(375,105,13+9*u,white,.3)
  },
  privacy(t,u){
   shape('M264 85Q307 116 369 123V181Q369 255 264 298Q159 255 159 181V123Q221 116 264 85Z',
     blend(190,91,327,271,'#7e70cd','#376e95'),ice,7)
   oval(264,173,31,37,null,paper,12)
   box(213,173,102,69,12,paper)
   point(264,198,12,ink);segment(264,201,264,222,ink,10)
   for(const j of [-1,1]){
    for(let i=0;i<3;i++)bar(264+j*176-33,149+i*43,66,muted)
    star(264+j*175,125+133*u,25,mint,.14)
   }
  },
  charts(t,u){
   const parts=[.31+.1*u,.25,.44-.1*u]
   let a=-Math.PI/2
   for(let i=0;i<3;i++){
    const b=a+TAU*parts[i],dist=i===0?11:0
    ring(147+dist*cos((a+b)/2),191+dist*sin((a+b)/2),68,a+.067,b-.067,[gold,ice,lilac][i],35)
    a=b
   }
   for(let j=0;j<3;j++){
    const y=116+65*j
    box(299,y,23,23,5,[gold,ice,lilac][j])
    bar(340,y+5,144,muted);bar(340,y+5,144*parts[j]*2.1,[gold,ice,lilac][j])
   }
   star(147,191,24,mint,.5*t)
  },
  confirm(t,u){
   box(181,175,299,91,36,'#8175ba',lilac,5)
   shape('M367 263L437 294L424 258Z','#8175ba')
   box(48,96,306,114,40,white)
   shape('M96 197L72 244L156 203Z',white)
   for(let j=0;j<3;j++)point(141+58*j,152-9*sin(4*t-j),15,[ink,'#8972cf','#b978b5'][j])
   bar(241,228,137,lilac,13)
   place(414,217+4*u,0,()=>shape('M-14 -1L-3 11L18 -14',null,mint,9))
  },
  web(t,u){
   oval(219,188,101,101,'#355381',ice,6)
   oval(219,188,43+19*u,101,null,ice,5)
   for(let j=0;j<3;j++){
    const y=142+j*46,w=j===1?99:88
    segment(219-w,y,219+w,y,ice,5)
   }
   for(let j=0;j<2;j++){
    const y=121+116*j, x=82+((j+1)%2)*7
    star(x,y,13+6*sin(3*t+j),mint,.35)
   }
   const x=302+83*u,y=156+23*sin(1.8*t)
   glass(x,y,-.71);point(x,y,11,gold)
  },
  toolWait(t){
   const f=frac(t*.26),k=smooth(0,.78,f)
   place(264,190,Math.PI*smooth(.79,1,f),()=>{
    shape('M-64 -79Q-62 -32 -13 -9V9Q-62 32 -64 79H64Q62 32 13 9V-9Q62 -32 64 -79Z',pane,ice,6)
    if(k<1)shape('M-48 -59H48Q27 -28 0 -19Q-27 -28 -48 -59Z',gold)
    // Sand drains from the narrow waist and accumulates on the other side.
    g.save();g.beginPath();g.rect(-53,-68,106,49*k);g.clip()
    shape('M-48 -59H48Q27 -28 0 -19Q-27 -28 -48 -59Z',pane)
    g.restore()
    if(k<1)point(0,-8+frac(t*1.8)*70,5,gold)
    const heap=new Path2D();heap.moveTo(-49,69);heap.lineTo(0,69-46*k);heap.lineTo(49,69)
    shape(heap,gold)
    for(const y of [-89,89])bar(-88,y-8,176,lilac,16)
   })
   for(const x of [90,438])gear(x,192,35,t*(x===90?.53:-.53),muted)
  },
  work(t,u){
   oval(264,192,60,60,pane,lilac,9)
   ring(264,192,95,t,t+4.31,ice,9)
   point(264+95*cos(t),192+95*sin(t),12,white)
   for(let j=0;j<3;j++)point(239+25*j,192,8,rgba(mint,.65+.35*sin(t*3-j)))
  },
 }
 return function screen(tool,t,opacity=1){
  g.save()
  g.globalAlpha*=opacity
  g.translate(0,(1-opacity)*12)
  const job=Object.hasOwn(scenes,tool)?tool:'work'
  scenes[job](t,(1-cos(t*1.17))*.5)
  g.restore()
 }
}
