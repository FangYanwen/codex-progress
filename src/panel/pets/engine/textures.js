import { petIds } from '../../../shared/pets'

const packed=import.meta.glob('../art/office/*.bin',{eager:true,query:'?url',import:'default'})
const frames=import.meta.glob('../art/office/*.webp',{eager:true,query:'?inline',import:'default'})
export function surface(w,h){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c
}
async function picture(name){
 const img=new Image()
 img.src=frames['../art/office/'+name+'.webp']
 await img.decode()
 return img
}
// Decode one actor on demand. No fetch, URL object or extra MCP message.
async function motion(id){
 const uri=packed['../art/office/'+id+'.bin']
 const raw=atob(uri.slice(uri.indexOf(',')+1)),bytes=new Uint8Array(raw.length)
 for(let p=0;p<raw.length;p++)bytes[p]=raw.charCodeAt(p)
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
 const data=new Uint8Array(await new Response(stream).arrayBuffer())
 let pos=0
 const n=120,r=2*(n+1),planes=[]
 for(let k=0;k<8;k++){
  const q=new Float32Array(r*(n+1)+8)
  for(let y=0;y<=n;y++)for(let x=0;x<=n;x++)for(let d=0;d<2;d++){
   let v=0,j=y*r+2*x+d,shift=0,b
   do{
    if(pos>=data.length||shift>21)throw Error('转身数据已损坏')
    b=data[pos++];v|=(b&127)<<shift;shift+=7
   }while(b&128)
   const delta=((v>>>1)^-(v&1))/16
   q[j]=delta+(x?q[j-2]:0)+(y?q[j-r]:0)-(x&&y?q[j-r-2]:0)
  }
  planes.push(q)
 }
 if(pos!==data.length)throw Error('方向数据不匹配')
 return {n,planes}
}
export async function loadActor(i,withMotion){
 const name=petIds[i]
 const [frames,cage]=await Promise.all([
   Promise.all(Array.from({length:8},(_,d)=>picture(name+d))),
   withMotion?motion(name).catch(()=>null):null
 ])
 return {frames,...cage}
}
export async function loadRoom(){
 const map=new Map()
 await Promise.all(['day','night','oak','blue','leaf'].map(async key=>map.set(key,await picture(key))))
 return map
}