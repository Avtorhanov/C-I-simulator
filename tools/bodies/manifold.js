/* Выносные вентильные блоки под копланарным фланцем 3051: node tools/bodies/manifold.js
 * → core/instruments/bodies/manifold.js. Без внешних библиотек: все тела — выпуклые призмы и цилиндры,
 * поверхность результата собирается отсечением по плоскостям. Мм, оси как в docs/pribory-uzel.md,
 * верх блока y = 0. Размеры корпусов, места вентилей и портов:
 *  t3, g5  — Rosemount 304 традиционный, 3 вентиля и газовый 5: 00813-0100-4733 Rev NB, с. 17–18
 *  w3, w5  — Rosemount 304 бесфланцевый: там же, с. 19
 *  m1, m2  — Rosemount 306 на 1 и 2 вентиля для датчика избыточного давления: там же, с. 24–25;
 *            отдельный файл core/communicators/manifold306.js, ось блока x = z = 0, низ y = 0
 *  h4      — HAM-LET M-40H: каталог манифольдов UCT, июнь 2023, с. 16
 * Ход сверлений между портами и вентилями условный: проложен по схеме соединений производителя.
 */
const fs=require('node:fs'),path=require('node:path');
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a),unit=a=>{const l=len(a);return a.map(v=>v/l)};
const E=.12; // зазор среды до стенки, как в lib.py
// Выпуклое тело: грани {p:[точки],g:группа сглаживания,n} и плоскости.
function convex(faces){for(const f of faces){f.n=unit(cross(sub(f.p[1],f.p[0]),sub(f.p[2],f.p[0])));f.w=dot(f.n,f.p[0])}return {faces}}
function rod(r,a,b,seg=r<3?16:r<6?22:28){
 const y=unit(sub(b,a)),x=unit(cross(Math.abs(y[1])>.9?[0,0,1]:[0,1,0],y)),z=cross(x,y),R=r/Math.cos(Math.PI/seg)**.5,at=(o,i)=>{const t=2*Math.PI*i/seg;return add(add(o,x,R*Math.cos(t)),z,R*Math.sin(t))};
 const A=[...Array(seg)].map((_,i)=>at(a,i)),B=[...Array(seg)].map((_,i)=>at(b,i)),f=[];
 for(let i=0;i<seg;i++){const j=(i+1)%seg;f.push({p:[A[i],B[i],B[j],A[j]],g:1})}
 const c=convex([...f,{p:A.slice(),g:2},{p:B.slice().reverse(),g:3}]);
 // Нормали наружу
 const mid=add(a,sub(b,a),.5);for(const q of c.faces)if(q.w-dot(q.n,mid)<0){q.p.reverse();q.n=q.n.map(v=>-v);q.w=-q.w}
 return c;
}
function hull(faces){const all=faces.flat(),mid=all.reduce((a,b)=>add(a,b),[0,0,0]).map(v=>v/all.length),c=convex(faces.map((p,i)=>({p,g:i})));for(const q of c.faces)if(q.w-dot(q.n,mid)<0){q.p.reverse();q.n=q.n.map(v=>-v);q.w=-q.w}return c}
// Выпуклый контур в плоскости, вытянутый вдоль оси.
function prism(pts,a,b,axis){const m=(p,h)=>axis==='x'?[h,p[0],p[1]]:[p[0],h,p[1]],A=pts.map(p=>m(p,a)),B=pts.map(p=>m(p,b));return hull([A,B,...pts.map((_,i)=>{const j=(i+1)%pts.length;return[A[i],B[i],B[j],A[j]]})])}
const boxed=(x1,x2,y1,y2,z1,z2)=>prism([[x1,z1],[x2,z1],[x2,z2],[x1,z2]],y1,y2,'y');
// Канал по ломаной: на повороте сверла чуть заходят друг за друга.
const pipe=(r,...p)=>p.slice(1).map((b,i)=>{const d=unit(sub(b,p[i]));return rod(r,i?add(p[i],d,-r*.7):p[i],i<p.length-2?add(b,d,r*.7):b)});
const seat=(at,d,face,r=4)=>{d=unit(d);const f=k=>add(at,d,k);return[rod(r,f(0),f(face-8.9)),rod(7,f(face-9),f(face+30))]};
function split(p,n,w){const F=[],B=[],s=p.map(v=>dot(n,v)-w),eps=1e-6;if(s.every(v=>v<=eps))return[null,p];if(s.every(v=>v>=-eps))return[p,null];
 p.forEach((v,i)=>{const j=(i+1)%p.length,a=s[i],b=s[j];if(a>=-eps)F.push(v);if(a<=eps)B.push(v);if(a>eps&&b<-eps||a<-eps&&b>eps){const q=add(v,sub(p[j],v),a/(a-b));F.push(q);B.push(q)}});return[F.length>2?F:null,B.length>2?B:null]}
function parts(p,c,e){let inn=p;const out=[];if(c.faces.some(f=>p.every(v=>dot(f.n,v)>=f.w+e-1e-6)))return{out:[p],inn:null};for(const f of c.faces){const[F,B]=split(inn,f.n,f.w+e);if(F)out.push(F);if(!B)return{out:[p],inn:null};inn=B}return{out,inn}}
const outside=(list,c,e)=>list.flatMap(p=>parts(p,c,e).out);
function insideAny(p,solids){let rest=[p];const got=[];for(const c of solids){const next=[];for(const q of rest){const r=parts(q,c,1e-4);if(r.inn)got.push(r.inn);next.push(...r.out)}rest=next}return got}
// Объединение выпуклых тел минус выпуклые сверления.
function build(adds,cuts=[]){const out=[];
 adds.forEach((c,i)=>c.faces.forEach(f=>{let l=[f.p];adds.forEach((o,j)=>{if(j!==i)l=outside(l,o,j<i?1e-4:-1e-4)});for(const k of cuts)l=outside(l,k,0);out.push(...l.map(p=>({p,g:'a'+i+'.'+f.g})))}));
 cuts.forEach((c,i)=>c.faces.forEach(f=>{let l=insideAny(f.p,adds);cuts.forEach((o,j)=>{if(j!==i)l=outside(l,o,j<i?1e-4:-1e-4)});out.push(...l.map(p=>({p:p.slice().reverse(),g:'c'+i+'.'+f.g})))}));
 return out}
function pack(name,polys){const v=[],ix=[],at=new Map();
 for(const{p,g}of polys){const q=p.map(a=>a.map(c=>Math.round(c*50))),id=q.map(a=>{const k=g+a;if(!at.has(k)){at.set(k,v.length);v.push(a)}return at.get(k)});for(let i=1;i<id.length-1;i++){const t=[id[0],id[i],id[i+1]];if(new Set(t).size===3&&len(cross(sub(v[t[1]],v[t[0]]),sub(v[t[2]],v[t[0]])))>0)ix.push(...t)}}
 if(v.length>65535)throw Error(name+': '+v.length);const b=Buffer.alloc(v.length*6+ix.length*2);v.flat().forEach((c,i)=>b.writeInt16LE(c,i*2));ix.forEach((c,i)=>b.writeUInt16LE(c,v.length*6+i*2));
 console.log(name,v.length,ix.length/3,(b.length*1.34/1024).toFixed(1)+' КБ');return`  ${name}:[${v.length},${ix.length},"${b.toString('base64')}"]`}
const out={},SIDE=[['H',-1],['L',1]];
// e > 0 — среда: тот же канал, на E тоньше и короче.
function block(id,solids,{proc,cham,vents={},mid,valves,extra=[]}){
 const cuts=[...extra];for(const[,d]of SIDE)cuts.push(...proc(d,0),...cham(d,0));if(mid)cuts.push(...mid(0));for(const k in vents)cuts.push(...vents[k](0));for(const v of valves)cuts.push(...seat(...v).slice(v[3]?0:0));
 out[id+'_block']=build(solids,cuts);for(const[n,d]of SIDE){out[id+'_proc'+n]=build(proc(d,E));out[id+'_cham'+n]=build(cham(d,E))}
 if(mid)out[id+'_mid']=build(mid(E));for(const k in vents)out[id+'_'+k]=build(vents[k](E))}
const top=(d,e)=>rod(5-e,[d*27,-4.5+e,0],[d*27,e?-1.8:.1,0]),ring=d=>rod(8,[d*27,-1.7,0],[d*27,1,0]);
const room=(at,d,face,e)=>{d=unit(d);return rod(4-e,add(at,d,e),add(at,d,face-8.9-e))};
const bolts=(y)=>[-27,27].flatMap(x=>[-20.65,20.65].map(z=>rod(6,[x,y,z],[x,1,z])));

// ---- 304 традиционный: фланец сверху, резьбовые порты снизу. g — газовый на пять вентилей.
function trad(id,g){
 const W=g?42:40,yi=g?-63:-71,yt=-45,sx=26,P=[[0,28],[-12,28],[-24,15],[-95,15],[-95,-15],[-24,-15],[-12,-28],[0,-28]];
 const solids=[prism([[0,-28],[0,28],[-12,28],[-12,-28]],-W,W,'x'),prism([[-12,-28],[-12,28],[-24,15],[-24,-15]],-W,W,'x'),prism([[-24,-15],[-24,15],[-95,15],[-95,-15]],-W,W,'x')];
 const proc=(d,e)=>[rod(9.3-e,[d*27,e?-86.5:-96,0],[d*27,-82-e,0]),...pipe(2.2-e,[d*21,-84+e,0],[d*21,yi,0],[d*(sx-e),yi,0])];
 const test=(d,e)=>g?pipe(2.2-e,[d*29.3,yt,-8+e],[d*29.3,yt,0]):pipe(2.2-e,[d*(33-e),yt,0],[d*29.3,yt,0]);
 const eq=(d,e)=>g?[room([d*18,yt,-1],[0,0,1],16,e),rod(1.9-e,[d*29.3,yt,0],[d*18,yt,3])]:d<0?pipe(1.9-e,[-29.3,yt,0],[0,yt,-5],[0,yt,-1-e]):[room([0,yt,-1],[0,0,1],16,e),rod(1.9-e,[29.3,yt,0],[1,yt,3])];
 const cham=(d,e)=>[room([d*sx,yi,0],[d,0,0],W-sx,e),rod(2.3-e,[d*29.3,yi,0],[d*29.3,-3.5,0]),top(d,e),...test(d,e),...eq(d,e)];
 const valves=SIDE.map(([,d])=>[[d*sx,yi,0],[d,0,0],W-sx]);
 const plug=SIDE.map(([,d])=>g?rod(5,[d*29.3,yt,-15.1],[d*29.3,yt,-7]):rod(5,[d*(W+.1),yt,0],[d*32,yt,0]));
 const extra=[...SIDE.map(([,d])=>ring(d)),...plug,...bolts(-13),...[-27,27].flatMap(x=>[-20.65,20.65].map(z=>rod(9.6,[x,-26,z],[x,-12,z]))),...[-14.5,14.5].map(x=>rod(3.5,[x,-64,-16],[x,-64,16]))];
 if(!g)return block(id,solids,{proc,cham,valves:[...valves,[[0,yt,-1],[0,0,1],16]],extra});
 const mid=e=>[...pipe(1.9-e,[-18,yt,-1-e],[-18,yt,-6],[18,yt,-6],[18,yt,-1-e]),...pipe(1.9-e,[0,yt,-6],[0,-80,-6],[0,-80,-1-e])];
 block(id,solids,{proc,cham,mid,vents:{ventM:e=>[room([0,-80,-1],[0,0,1],16,e),rod(1.9-e,[0,-80,3],[0,-89,3]),rod(5-e,[0,-88,3],[0,e?-94.8:-96,3])]},valves:[...valves,...SIDE.map(([,d])=>[[d*18,yt,-1],[0,0,1],16]),[[0,-80,-1],[0,0,1],16]],extra});
}
// ---- 304 бесфланцевый лежит под фланцем: датчик сверху, порты процесса снизу, рукоятки к зрителю.
const TILT=[0,-Math.sin(Math.PI/12),Math.cos(Math.PI/12)];
function wafer(id,five){
 const W=five?72.5:51.5,zf=five?32:29,sx=five?42:34,q=(at,k)=>add(at,TILT,k),eq=[0,-14.5,10],ef=(zf-10)/TILT[2];
 const solids=[boxed(-W,W,-32,0,-32,zf)],vat=d=>[d*58,-14.5,11],vf=(zf-11)/TILT[2];
 const proc=(d,e)=>[rod(9.3-e,[d*19,e?-23.5:-33,0],[d*19,-15-e,0]),rod(2.2-e,[d*19,-16,0],[d*(sx-e),-16,0])];
 const cham=(d,e)=>[room([d*sx,-16,0],[d,0,0],W-sx,e),rod(2.2-e,[d*(sx+4),-14,0],[d*30,-4,0]),top(d,e),...(d<0?pipe(1.9-e,[-26,-4,0],q(eq,-6),q(eq,-e)):[room(eq,TILT,ef,e),rod(1.9-e,q(eq,4),[26,-4,1])]),...(five?pipe(1.9-e,[d*30,-4,1],q(vat(d),-5),q(vat(d),-e)):[])];
 const vents={};if(five)for(const[n,d]of SIDE)vents['vent'+n]=e=>[room(vat(d),TILT,vf,e),rod(1.9-e,q(vat(d),5),[d*48,-24,12]),rod(5-e,[d*48,-22-e,12],[d*48,e?-31.8:-33,12])];
 block(id,solids,{proc,cham,vents,valves:[...SIDE.map(([,d])=>[[d*sx,-16,0],[d,0,0],W-sx]),[eq,TILT,ef],...(five?SIDE.map(([,d])=>[vat(d),TILT,vf]):[])],
  extra:[...SIDE.map(([,d])=>ring(d)),...bolts(-33),...[-42.5,42.5].map(x=>rod(4,[x,-16,-33],[x,-16,-18]))]});
}
// ---- HAM-LET M-40H: уравнительный и дренаж в верхнем фланце, отсечки в шейке, порт дренажа снизу.
function hform(id){
 const z=8,yu=-12.6,yi=-60,cx=y=>40+(y-yi)*(28-40)/(-4-yi),solids=[boxed(-55,55,-24,0,-30,30),boxed(-55,55,-70,-24,-15,15),boxed(-55,55,-95,-70,-30,30)],c0=cx(yu);
 const proc=(d,e)=>[rod(6.4-e,[d*27,e?-88:-96,0],[d*27,-83-e,0]),...pipe(2.2-e,[d*27,-84+e,0],[d*27,yi,0],[d*(36-e),yi,0])];
 const cham=(d,e)=>[room([d*36,yi,0],[d,0,0],19,e),rod(2.3-e,[d*40,yi,0],[d*28,-4,0]),top(d,e),...(d<0?[...pipe(1.9-e,[-c0,yu,0],[-34,yu,z],[-38+e,yu,z]),...pipe(1.9-e,[-c0,yu,0],[20,yu,z],[34-e,yu,z])]:[room([34,yu,z],[1,0,0],21,e),rod(1.9-e,[c0,yu,0],[37.5,yu,6.5])])];
 block(id,solids,{proc,cham,vents:{ventH:e=>[room([-38,yu,z],[-1,0,0],17,e),rod(1.9-e,[-42,yu-1,z+1],[0,-85,10]),rod(6-e,[0,-84-e,10],[0,e?-94.8:-96,10])]},valves:[...SIDE.map(([,d])=>[[d*36,yi,0],[d,0,0],19]),[[34,yu,z],[1,0,0],21],[[-38,yu,z],[-1,0,0],17]],
  extra:[...SIDE.map(([,d])=>ring(d)),...bolts(-25),...[-27,27].flatMap(x=>[-20.65,20.65].map(k=>rod(3.4,[x,-96,k],[x,-82,k])))]});
}
for(const[n,d]of SIDE)out['flange'+n]=build([rod(2.2-E,[d*27,-1.75,0],[d*27,14.3,0]),rod(1.5-E,[d*27,10,0],[d*42.4,10,0])]); // среда в копланарном фланце
trad('t3');wafer('w3');hform('h4');wafer('w5',1);trad('g5',1);
// ---- Rosemount 306: на оси, резьба к датчику сверху. Конус перехода и наружная резьба упрощены до цилиндра.
const cone=(r1,r2,y1,y2,n=28)=>{const o=(r,y)=>[...Array(n)].map((_,i)=>[r*Math.cos(2*Math.PI*i/n),y,r*Math.sin(2*Math.PI*i/n)]),A=o(r1,y1),B=o(r2,y2);return hull([A,B,...A.map((_,i)=>{const j=(i+1)%n;return[A[i],B[i],B[j],A[j]]})])};
const m306={};
function inline(id,two){
 const cube=two?[0,84]:[28,95],yi=two?33:64,d=two?1:-1,solids=[boxed(-19,19,...cube,-19,19),cone(19,10.4,cube[1],cube[1]+10),rod(10.3,[0,cube[1]+10,0],[0,cube[1]+28,0])];
 if(!two)solids.push(cone(10.4,19,18,28),rod(10.3,[0,0,0],[0,18,0]));
 const end=cube[1]+28;
 const proc=e=>two?[rod(9-e,[0,e?17:-1,0],[0,18-e,0]),...pipe(2.6-e,[0,17,0],[0,yi,0],[5-e,yi,0])]:pipe(2.8-e,[0,e||-1,0],[0,yi,0],[-5+e,yi,0]);
 const cham=e=>[room([d*5,yi,0],[d,0,0],14,e),...pipe(2.4-e,[d*9,yi,0],[0,yi+26,0]),rod(2.9-e,[0,two?44:76,0],[0,e?end-e:end+1,0]),...(two?pipe(2.4-e,[0,47,0],[-5+e,47,0]):pipe(1.8-e,[0,80,0],[8-e,80,0]))];
 const vent=e=>two?[room([-5,47,0],[-1,0,0],14,e),...pipe(2.4-e,[-9,47,0],[-8,60,7]),rod(5.5-e,[-6,60,5],[-6,60,e?18.8:20])]:[rod(4-e,[8+e,80,0],[e?18.8:20,80,0])];
 const cuts=[...proc(0),...cham(0),...vent(0),...seat([d*5,yi,0],[d,0,0],14),...(two?seat([-5,47,0],[-1,0,0],14):[])];
 m306[id+'_block']=build(solids,cuts);m306[id+'_proc']=build(proc(E));m306[id+'_cham']=build(cham(E));m306[id+'_vent']=build(vent(E));
}
inline('m1');inline('m2',1);
const write=(rel,key,set)=>{const f=path.join(__dirname,'../..',rel);fs.writeFileSync(f,'// Создаёт tools/bodies/manifold.js: вершины int16 (1/50 мм), индексы uint16\n(window.RoseBodies??={}).'+key+'={\n'+Object.entries(set).map(([k,v])=>pack(k,v)).join(',\n')+'\n};\n');console.log(rel,(fs.statSync(f).size/1024).toFixed(0)+' КБ')};
write('core/communicators/manifold306.js','m306',m306);
write('core/instruments/bodies/manifold.js','manifold',out);
