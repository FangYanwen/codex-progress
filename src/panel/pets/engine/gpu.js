import { TAU, clamp, rgb3, mix, cuffs, getFace, directionAt, chin, edgeField, lipPoints } from './skeleton.js'
import { vert, frag } from './shaders.js'
import { cast } from '../catalog'
import { surface } from './textures.js'

// Match angular velocity on both sides of every painted direction. The
// neighboring cage is in its own halfway coordinates. Solve for the same
// landmark there by a short fixed-point lookup. This only runs on import.
function motionPlanes(cages,k){
 const n=cages.n,r=n+1,sp=n/480,group=0;
 const flow=cages.planes[group+k],result=new Float32Array(flow.length*3);
 for(let j=0;j<flow.length;j+=2){result[j*3]=flow[j];result[j*3+1]=flow[j+1]}
 for(let sign of [-1,1]){
  const other=cages.planes[group+(k+sign+8)%8];
  for(let y=0;y<=n;y++)for(let x=0;x<=n;x++){
   const j=2*(x+r*y),vx=flow[j],vy=flow[j+1];
   let startX=x+.5*sign*vx*sp,startY=y+.5*sign*vy*sp;
   let u=startX,v=startY,fx=0,fy=0;
   for(let round=0;round<5;round++){
    const px=clamp(u,0,n-.00001),py=clamp(v,0,n-.00001),l=px|0,t=py|0;
    const a=px-l,b=py-t,index=2*(l+r*t),end=index+2*r;
    fx=(other[index]*(1-a)+other[index+2]*a)*(1-b)+(other[end]*(1-a)+other[end+2]*a)*b;
    fy=(other[index+1]*(1-a)+other[index+3]*a)*(1-b)+(other[end+1]*(1-a)+other[end+3]*a)*b;
    u=startX+.5*sign*fx*sp;v=startY+.5*sign*fy*sp
   }
   // Limit tangents near fast-moving and partially occluded details.
   // The cap keeps a crown or ahoge from overshooting its silhouette.
   const at=3*j+(sign<0?2:4);
   result[at]=clamp((fx-vx)*.43,-26,26);
   result[at+1]=clamp((fy-vy)*.43,-17,17)
  }
 }
 return result
}
export const TILE=660,TILEY=576
// A single two-cell atlas lives for the lifetime of a visible studio.
// A cell holds the articulated body, independently moving shoes and clothing.
export function setupRig(atlas,actors){
 const keyOf=(i,d)=>i*8+d;
 const maskCanvas=surface(480,480);
 const reader=maskCanvas.getContext('2d',{willReadFrequently:true});
 function coverage(image){
  reader.clearRect(0,0,480,480);reader.drawImage(image,0,0);
  const px=reader.getImageData(0,0,480,480).data,mask=new Uint8Array(480*480);
  for(let i=0;i<mask.length;i++)mask[i]=px[4*i+3];
  return edgeField(mask)
 }
 const gl=atlas.getContext('webgl2',{antialias:false,alpha:true,depth:false,premultipliedAlpha:true,preserveDrawingBuffer:true});
 if(!gl)return null;
 const program=gl.createProgram();
 function compile(type,src){
  const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(program,sh);gl.deleteShader(sh)
 }
 compile(gl.VERTEX_SHADER,vert);compile(gl.FRAGMENT_SHADER,frag);
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const U={};
 for(let name of 'clocked sweep lips upper phase posture hands who work shoe cut cap layer art alpha eyeA eyeB eyeC eyeD action ink artB alphaB other'.split(' '))U[name]=gl.getUniformLocation(program,name);
 const n=120,xy=[],tri=[];
 for(let y=0;y<=n;y++)for(let x=0;x<=n;x++){
  const a=y*(n+1)+x;xy.push(480*x/n,480*y/n);
  if(x<n&&y<n)tri.push(a,a+1,a+n+2,a+n+2,a+n+1,a)
 }
 const size=tri.length,l=xy.length/2;
 xy.push(176,375,304,375,304,464,176,464);tri.push(l,l+1,l+2,l+2,l+3,l);
 const uvBuffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,uvBuffer);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(xy),gl.STATIC_DRAW);
 const flow=gl.getAttribLocation(program,'flow'),tangents=gl.getAttribLocation(program,'tangents');
 const a=gl.getAttribLocation(program,'anchorUV');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 const indexBuffer=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(tri),gl.STATIC_DRAW);
 gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
 const textures=new Map(),meshes=new Map();
 const neutral=[0,0,0,0];
 function texture(v){
   const tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);
   if(v instanceof Uint8Array)gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,480,480,0,gl.RG,gl.UNSIGNED_BYTE,v);
   else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,v);
   for(const j of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,j,gl.CLAMP_TO_EDGE);
   for(const j of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,j,gl.LINEAR);
   return tx
 }
 function preload(i,d){
  const key=keyOf(i,d);
  if(!textures.has(key)){
   const img=actors.get(i).frames[d];
   textures.set(key,[texture(img),texture(coverage(img))])
  }
  return textures.get(key)
 }
 function mesh(i,k){
  const id=i*8+k;
  if(!meshes.has(id)){
   preload(i,directionAt(k));preload(i,directionAt(k+1));
   const displacement=motionPlanes(actors.get(i),k);
   const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
   gl.bufferData(gl.ARRAY_BUFFER,displacement,gl.STATIC_DRAW);
   meshes.set(id,buf)
  }
  return meshes.get(id)
 }
 gl.uniform1i(U.artB,2);gl.uniform1i(U.alphaB,3);
 gl.uniform1i(U.art,0);gl.uniform1i(U.alpha,1);gl.clearColor(0,0,0,0);
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const draw=poses=>{
  gl.clear(gl.COLOR_BUFFER_BIT);
  for(let cell=0;cell<poses.length;cell++){
   const p=poses[cell],i=p.i,d=directionAt(p.segment),m=cast[i];
   const turning=p.arc>.00001,e=turning?directionAt(p.segment+1):d;
   const A=getFace(i,d),B=getFace(i,e),el=A.eyes,er=B.eyes;
   const tex=preload(i,d),otherTex=preload(i,e);
   const buf=turning?mesh(i,p.segment):null;
   if(turning){
    gl.enableVertexAttribArray(flow);
    gl.enableVertexAttribArray(tangents);
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.vertexAttribPointer(flow,2,gl.FLOAT,false,24,0);
    gl.vertexAttribPointer(tangents,4,gl.FLOAT,false,24,8)
   }else{
    gl.disableVertexAttribArray(flow);gl.vertexAttrib2f(flow,0,0);
    gl.disableVertexAttribArray(tangents);gl.vertexAttrib4f(tangents,0,0,0,0)
   }
   gl.viewport(TILE*cell,0,TILE,TILEY);
   for(let j=0;j<4;j++){
    gl.activeTexture(gl.TEXTURE0+j);gl.bindTexture(gl.TEXTURE_2D,j<2?tex[j]:otherTex[j-2])
   }
   gl.uniform4f(U.sweep,p.arc,p.turn,p.weight,p.d===e&&e!==d?1:0);
   gl.uniform2i(U.who,i,d);gl.uniform1i(U.other,e);
   const lip=lipPoints[i];
   gl.uniform4f(U.lips,...(lip[p.segment]||[0,0]),...(lip[(p.segment+1)%8]||[0,0]));
   gl.uniform4fv(U.hands,A.wrist[0]<0?B.wrist:B.wrist[0]<0?A.wrist:A.wrist.map((x,j)=>mix(x,B.wrist[j],p.arc)));
   gl.uniform4fv(U.cut,getFace(i,p.d).foot);
   gl.uniform4fv(U.eyeA,el.length?el.slice(0,4):neutral);gl.uniform4fv(U.eyeB,el.length===8?el.slice(4):neutral);
   gl.uniform4fv(U.eyeC,er.length?er.slice(0,4):neutral);gl.uniform4fv(U.eyeD,er.length===8?er.slice(4):neutral);
   gl.uniform3fv(U.ink,rgb3(m.ink));
   gl.uniform4f(U.clocked,p.time,p.yaw,p.heading*TAU/8,p.pitch);
   gl.uniform4f(U.upper,chin[i],p.roll,p.liftL,p.liftR);
   gl.uniform4f(U.phase,p.beat,p.trail,p.run,p.spring);
   gl.uniform4f(U.posture,p.shift,p.bob,p.lean,p.flare);
   gl.uniform4f(U.work,p.reach*(p.work+p.send+p.receive),p.swing,p.work,p.wings);
   gl.uniform4f(U.action,p.blink,p.look,p.down,p.happy);
   if(p.side){
    gl.uniform1i(U.layer,1);gl.uniform4fv(U.cap,cuffs[p.i][p.d===2?0:1]);
    for(const f of p.legs){
     gl.uniform4f(U.shoe,f.ankle[0],f.ankle[1],f.angle,f.light);
     gl.drawElements(gl.TRIANGLES,6,gl.UNSIGNED_SHORT,2*size)
    }
   }
   gl.uniform1i(U.layer,0);gl.drawElements(gl.TRIANGLES,size,gl.UNSIGNED_SHORT,0);
   p.cell=cell
  }
 };
 function release(i){
  for(let d=0;d<8;d++){
   const k=keyOf(i,d);
   for(const tx of textures.get(k)||[])gl.deleteTexture(tx);
   if(meshes.has(k))gl.deleteBuffer(meshes.get(k));
   textures.delete(k);meshes.delete(k)
  }
 }
 function dispose(){
  for(let i=0;i<6;i++)release(i);
  gl.deleteBuffer(uvBuffer);gl.deleteBuffer(indexBuffer);gl.deleteProgram(program);
  gl.getExtension('WEBGL_lose_context')?.loseContext()
 }
 return {draw,mesh,release,dispose}
}