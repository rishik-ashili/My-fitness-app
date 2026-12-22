global.window=global;global.self=global;global.document={createElement:()=>({getContext:()=>null,style:{}}),addEventListener(){}};global.matchMedia=()=>({matches:false});
require('/home/claude/my-fitness-app/app/src/main/assets/www/anim3d.js');
const A=window.Anim3D.ANIMS,out={};
for(const k of Object.keys(A)){try{const p=A[k].f(0.5);out[k]={pel:p.pel||null,rx:p.rx??0,rz:p.rz??0,props:A[k].props||[],stand:!p.pel}}catch(e){out[k]={err:String(e)}}}
console.log(JSON.stringify(out));
