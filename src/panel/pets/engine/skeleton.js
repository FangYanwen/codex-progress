const clamp=(q,a=0,b=1)=>Math.max(a,Math.min(b,q)),mix=(a,b,k)=>a+(b-a)*k,frac=x=>x-Math.floor(x);
function smooth(a,b,x){let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const TAU=2*Math.PI,sin=Math.sin,cos=Math.cos;
function gate(a,b,c,d,x){return smooth(a,b,x)*(1-smooth(c,d,x))}
function pulse(a,d,x){return smooth(0,.38,(x-a)/d)*(1-smooth(.38,1,(x-a)/d))}
function rgba(hex,alpha=1){let rgb=parseInt(hex.slice(1),16);return 'rgba('+(rgb>>16)+','+((rgb>>8)&255)+','+(rgb&255)+','+clamp(alpha)+')'}
export { smooth, mix, clamp, frac, TAU, sin, cos, gate, pulse, rgba }
