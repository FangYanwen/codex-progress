const clamp=(q,a=0,b=1)=>Math.max(a,Math.min(b,q)),mix=(a,b,k)=>a+(b-a)*k,frac=x=>x-Math.floor(x);
function smooth(a,b,x){let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
// Iris x/y and aperture radii measured on each native directional drawing.
// Side views have just one visible eye, rear views never draw a face.
const eyes=[
 [[205,202,24,17,271,195,24,17],[185,198,16,16,242,195,24,17],[197,191,12,16],[286,191,12,17],[246,185,24,17,293,186,13,16]],
 [[210,197,24,15,273,193,24,16],[200,197,16,15,254,192,24,16],[207,191,12,16],[275,187,12,16],[233,188,24,16,285,186,15,16]],
 [[205,206,24,16,274,203,23,16],[184,203,16,16,243,202,24,16],[199,199,12,16],[283,195,13,16],[234,197,24,16,297,194,15,16]],
 [[212,195,24,16,278,187,25,17],[197,194,17,16,254,188,24,17],[196,188,12,16],[298,181,12,16],[244,187,24,16,295,181,12,16]],
 [[206,203,24,17,271,199,24,17],[198,202,15,16,254,200,24,16],[202,199,12,15],[287,193,12,15],[231,196,24,17,288,196,15,16]],
 [[205,203,24,17,274,199,24,17],[191,201,16,16,248,200,24,17],[205,198,12,16],[282,194,13,16],[241,198,24,16,294,195,15,16]]
];
// Screen-space origin, hem seam and heel-to-ball pivot in each side view.
// The side shoe is articulated twice, so the rear step has the same exact
// heel, bow, buckles, and embroidery as the foot facing the viewer.
const feet=[
 [[248,399,434,18],[230,400,434,18]],
 [[248,416,435,19],[231,416,435,22]],
 [[249,407,432,18],[231,407,432,19]],
 [[246,394,434,21],[234,392,434,21]],
 [[244,394,435,19],[235,394,435,18]],
 [[249,431,442,23],[233,430,442,25]]
];
// x, surface of the cuff, half width and slope for the drawn boot.
const cuffs=[
 [[249,404,16,-.08],[232,405,16,.09]],
 [[249,422,16,.05],[236,421,16,-.15]],
 [[249,412,16,-.06],[229,412,15,-.03]],
 [[246,404,19,-.09],[234,401,19,.1]],
 [[244,407,17,-.05],[235,407,17,.041]],
 [[246,432,18,.0],[231,431,18,-.07]]
];
const lipPoints=[
 [[240,229],[275,217],[301,222],null,null,null,[182,225],[210,225]],
 [[242,221],[267,216],[288,218],null,null,null,[195,221],[225,221]],
 [[239,228],[266,221],[297,222],null,null,null,[177,224],[213,227]],
 [[251,222],[276,212],[307,211],null,null,null,[182,217],[222,220]],
 [[240,227],[265,223],[299,223],null,null,null,[190,225],[224,226]],
 [[242,228],[269,224],[296,223],null,null,null,[184,225],[215,226]]
];
const chin=[245,236,248,236,246,253];
const palm=[
 [[151,317,322,319],[182,321,251,319],[232,324,233,324],[252,318,253,319],[215,317,275,318]],
 [[235,326,248,326],[198,326,212,326],[180,327,192,327],[291,323,299,323],[260,320,279,320]],
 [[225,323,264,340],[208,322,240,342],[176,307,189,313],[283,311,310,311],[238,316,282,333]],
 [[192,260,286,307],[193,267,268,306],[168,279,215,252],[267,251,300,284],[238,256,294,295]],
 [[192,329,320,303],[194,324,278,301],[207,312,221,303],[251,314,281,310],[214,320,301,298]],
 [[177,313,283,332],[179,308,254,334],[187,294,189,305],[276,296,276,300],[220,310,281,333]]
];
function getFace(i,d){let v=[0,1,2,-1,-1,-1,3,4][d];return {
 eyes:eyes[i][v]||[],wrist:palm[i][v]||[-201,-201,-201,-201],foot:d===2?feet[i][0]:d===6?feet[i][1]:[240,509,439,16]
}}
function directionAt(k){return (8-(k%8)+8)%8}
// Two chamfer sweeps give a continuous silhouette field. The original mask
// remains in red for native angles, soles and fine gaps between hair strands.
function edgeField(a){
 const w=480,n=w*w,r=new Uint8Array(n*2),dist=new Uint16Array(n);
 dist.fill(91);
 for(let j=w+1;j<n-w-1;j++){
  const q=a[j]>127;
  if(q!==(a[j-1]>127)||q!==(a[j+1]>127)||q!==(a[j-w]>127)||q!==(a[j+w]>127))dist[j]=1;
  else dist[j]=Math.min(dist[j-1]+3,dist[j-w-1]+4,dist[j-w]+3,dist[j-w+1]+4,91)
 }
 for(let j=n-1;j>=0;j--){
  if(j<n-w-1)dist[j]=Math.min(dist[j],dist[j+1]+3,dist[j+w-1]+4,dist[j+w]+3,dist[j+w+1]+4);
  r[2*j]=a[j];r[2*j+1]=128+(a[j]>127?1:-1)*Math.round(dist[j]*1.38)
 }
 return r
}
const TAU=2*Math.PI,sin=Math.sin,cos=Math.cos;
function gate(a,b,c,d,x){return smooth(a,b,x)*(1-smooth(c,d,x))}
function pulse(a,d,x){return smooth(0,.38,(x-a)/d)*(1-smooth(.38,1,(x-a)/d))}
function rgba(hex,alpha=1){let rgb=parseInt(hex.slice(1),16);return 'rgba('+(rgb>>16)+','+((rgb>>8)&255)+','+(rgb&255)+','+clamp(alpha)+')'}
function rgb3(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)}
export { smooth, mix, clamp, frac, cuffs, lipPoints, chin, getFace, directionAt, edgeField, TAU, sin, cos, gate, pulse, rgba, rgb3 }