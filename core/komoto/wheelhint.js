// Штурвал ручного дублёра: две дуги-стрелки «Выкрутить» и «Вкрутить» вокруг обода и строка с текущим пределом хода.
//   const h=WheelHint({canvas,camera,wheel,on,text,left});
// camera() — камера, wheel() — узел штурвала: ось вращения его +Y, обод радиусом R на высоте Y0, мм.
// on() — штурвал на месте и подписи нужны; text() → {mid, note?, inOff, outOff}: строка предела, строка под ней, упоры.
// left — слева от этой границы, пикс., стоят кнопки сцены: подписи туда не заходят.
// h.tick() — каждый кадр. h.side(e) → +1 вкрутить, −1 выкрутить: сторона обода, ближайшая к касанию. h.at(e) — то же для касания стрелки или подписи, мимо — 0.
// h.spin(side) — показать, куда пошёл штурвал. h.poke(мс) — показать подписи на время.
// Стрелки лежат в плоскости обода и идут туда же, куда пойдёт колесо: вкручивание — по часовой стрелке, если смотреть на штурвал сверху.
(()=>{
'use strict';
// Оси штурвала на экране для камеры с осью «вправо» r и «вверх» u, axis — ось штурвала (единичные тройки).
// d — направление обода к стрелке «Вкрутить», e = axis × d: поворот «против часовой сверху» ведёт точку d к e.
function frame(r,u,axis){
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],flat=v=>v.map((x,i)=>x-axis[i]*dot(v,axis)),len=v=>Math.hypot(...v);
 // Кадр повёрнут набок: обод виден вертикальной чертой, «правой» становится верхняя сторона.
 let d=flat(r);if(len(d)<.35)d=flat(u);
 const k=len(d)||1;d=d.map(x=>x/k);
 return {d,e:[axis[1]*d[2]-axis[2]*d[1],axis[2]*d[0]-axis[0]*d[2],axis[0]*d[1]-axis[1]*d[0]]};
}
// Точки дуги в долях полуосей (d, e): вкручивание идёт к убыванию угла, выкручивание — к возрастанию.
const SPAN=52,arc=side=>Array.from({length:21},(_,i)=>{const a=(side>0?SPAN-2*SPAN*i/20:180-SPAN+2*SPAN*i/20)*Math.PI/180;return [Math.cos(a),Math.sin(a)]});
// b раскрыта до доли LEAST от a: на экране y вниз, при взгляде сверху от a к b — против часовой.
const LEAST=.3;
function open(a,b){
 const r=Math.hypot(a.x,a.y)||1,n={x:a.y/r,y:-a.x/r},k=n.x*b.x+n.y*b.y;if(Math.abs(k)>=LEAST*r)return b;
 return {x:b.x+n.x*(LEAST*r-k),y:b.y+n.y*(LEAST*r-k)};
}
if(typeof module==='object'&&module.exports){module.exports={frame,arc,open};return}

const Y0=676,R=121,NS='http://www.w3.org/2000/svg';
window.WheelHint=({canvas,camera,wheel,on,text,left=6})=>{
 const T=THREE,host=canvas.parentElement,box=document.createElement('div'),svg=document.createElementNS(NS,'svg');box.className='wheelHint';box.hidden=true;box.append(svg);
 const SIDES=[[-1,'Выкрутить'],[1,'Вкрутить']].map(([side,name])=>{
  const edge=document.createElementNS(NS,'path'),line=document.createElementNS(NS,'path'),tag=document.createElement('b');
  edge.setAttribute('class','edge');svg.append(edge,line);tag.textContent=name;tag.dataset.side=side;box.append(tag);return {side,edge,line,tag,pts:[],w:0,h:0,x:0,y:0}});
 const mid=document.createElement('span'),note=document.createElement('small');box.append(mid);mid.append(document.createElement('i'),note);host.append(box);
 const c=new T.Vector3(),v=new T.Vector3(),q=new T.Vector3(),axis=new T.Vector3();
 let key='',until=0,shown=false,go=0,goAt=0,geo=null;
 // Центр обода и полуоси в пикселях холста.
 function look(k=1){
  const w=wheel(),cam=camera(),W=canvas.clientWidth,H=canvas.clientHeight;if(!w||!cam||!W)return null;
  w.updateWorldMatrix(true,false);cam.updateMatrixWorld();
  const px=p=>{p.project(cam);return {x:(p.x+1)*W/2,y:(1-p.y)*H/2,z:p.z}},m=cam.matrixWorld.elements;
  axis.setFromMatrixColumn(w.matrixWorld,1);const scale=axis.length();axis.divideScalar(scale);
  c.set(0,Y0,0).applyMatrix4(w.matrixWorld);const at=px(v.copy(c)),f=frame([m[0],m[1],m[2]],[m[4],m[5],m[6]],axis.toArray());
  const half=dir=>{const p=px(q.copy(c).addScaledVector(v.fromArray(dir),R*scale*k));return {x:p.x-at.x,y:p.y-at.y}};
  return {W,H,at,a:half(f.d),b:half(f.e),ok:at.z<1};
 }
 const local=e=>{const b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
 function side(e){const g=look(),[x,y]=local(e);return !g||(x-g.at.x)*g.a.x+(y-g.at.y)*g.a.y>=0?1:-1}
 function at(e){
  if(!shown)return 0;const [x,y]=local(e);
  for(const s of SIDES)if(x>s.x-8&&x<s.x+s.w+8&&y>s.y-10&&y<s.y+s.h+10||s.pts.some(p=>Math.hypot(p[0]-x,p[1]-y)<16))return s.side;
  return 0;
 }
 // Штурвал в кадре и шире 60 пикс.: иначе подписи только сбивали бы.
 const inside=g=>{const r=.6*Math.hypot(g.a.x,g.a.y);return g.ok&&r>18&&g.at.x>-r&&g.at.x<g.W+r&&g.at.y>0&&g.at.y<g.H};
 // Обод занимает заметную часть экрана.
 function near(){const g=look();return !!g&&inside(g)&&Math.hypot(g.a.x,g.a.y)>Math.min(g.W,g.H)*.14}
 const poke=ms=>{until=Math.max(until,performance.now()+ms)};
 function tick(){
  const now=performance.now(),g=look(),want=!!g&&inside(g)&&!!on(near,now<until);if(go&&now-goAt>1300)go=0;
  if(want!==shown){shown=want;box.hidden=!want;key=''}
  if(!shown)return;
  const r=Math.hypot(g.a.x,g.a.y),big=r*1.35>g.W/2-8,k=big?.66:1.3,t=text(),id=[g.W,g.H,...[g.at,g.a,g.b].flatMap(p=>[p.x.toFixed(1),p.y.toFixed(1)]),t.mid,t.note,t.inOff,t.outOff,go].join();
  if(id===key)return;key=id;geo=g;
  svg.setAttribute('viewBox',`0 0 ${g.W} ${g.H}`);
  // Обод почти с ребра: дугу раскрываем, как если бы смотрели чуть сверху, иначе стрелка не читается.
  const a=g.a,b=open(a,g.b);
  for(const s of SIDES){
   s.pts=arc(s.side).map(([u,w])=>[g.at.x+k*(a.x*u+b.x*w),g.at.y+k*(a.y*u+b.y*w)]);
   const [p,z]=[s.pts.at(-4),s.pts.at(-1)],l=Math.hypot(z[0]-p[0],z[1]-p[1])||1,x=(z[0]-p[0])/l,y=(z[1]-p[1])/l,n=v=>v.toFixed(1),h=11;
   const d='M'+s.pts.map(p=>p.map(n).join(' ')).join('L')+`M${n(z[0]-h*x-h*.7*y)} ${n(z[1]-h*y+h*.7*x)}L${n(z[0])} ${n(z[1])}L${n(z[0]-h*x+h*.7*y)} ${n(z[1]-h*y-h*.7*x)}`;
   s.edge.setAttribute('d',d);s.line.setAttribute('d',d);const off=s.side>0?t.inOff:t.outOff;
   for(const e of [s.line,s.tag]){e.classList.toggle('off',!!off);e.classList.toggle('go',go===s.side)}
   s.w=s.tag.offsetWidth;s.h=s.tag.offsetHeight;
   // Подпись — снаружи стрелки, при большом ободе — под её концом.
   const to=Math.sign(a.x*s.side)||s.side,out=[g.at.x+k*a.x*s.side,g.at.y+k*a.y*s.side];
   s.x=big?z[0]-s.w/2:out[0]+to*10-(to<0?s.w:0);s.y=big?z[1]+12:out[1]-s.h/2;
   s.x=Math.max(left,Math.min(g.W-s.w-6,s.x));s.y=Math.max(66,Math.min(g.H-s.h-8,s.y));
   // Набок: «правая» сторона наверху, подписи разводим по высоте.
   if(Math.abs(a.x)<r*.35&&!big){s.x=Math.max(left,Math.min(g.W-s.w-6,out[0]+16));s.y=Math.max(66,Math.min(g.H-s.h-8,out[1]-s.h/2))}
   s.tag.style.transform=`translate(${n(s.x)}px,${n(s.y)}px)`;
  }
  mid.firstChild.textContent=t.mid;note.textContent=t.note||'';note.hidden=!t.note;
  const rise=Math.abs(a.y)+Math.abs(b.y),w=mid.offsetWidth,h=mid.offsetHeight;
  const y=Math.max(66,g.at.y-rise*(big?1.05:k)-h-14);let x=g.at.x-w/2;
  // Показание стенда в углу сцены не закрываем.
  const read=canvas.closest('.fScene')?.querySelector('.fRead');if(read?.offsetWidth&&y<read.offsetTop+read.offsetHeight)x=Math.max(x,read.offsetLeft+read.lastChild.offsetLeft+read.lastChild.offsetWidth+8);
  mid.style.transform=`translate(${Math.max(left,Math.min(g.W-w-6,x)).toFixed(1)}px,${y.toFixed(1)}px)`;
 }
 canvas.addEventListener('pointerdown',e=>{if(at(e))poke(8000)},true);
 return {tick,side,at,poke,spin(s){go=s;goAt=performance.now();poke(6000)},get shown(){return shown},get geo(){return geo}};
};
})();
