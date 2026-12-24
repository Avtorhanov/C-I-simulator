/* Наружная оболочка головы Rosemount 3051: корпус, крышки, шейка, заглушка, надпись крышки.
 * Размеры в мм, начало координат — центр головы (у шейки — ось прибора). Форма сделана по фотографиям,
 * внутренние диаметры прежние: 42 мм под платы. Общая для core/instruments и core/communicators.
 */
function RoseShell(){
 const T=THREE,{GEO:G}=MachineKit,pi=Math.PI,BLUE=0x4681ad;
 // Нормали с изломом: рёбра литья остаются чёткими, скругления гладкими.
 function crease(geo,deg=38){
  const g=geo.index?geo.toNonIndexed():geo,p=g.attributes.position,n=p.count,N=new Float32Array(n*3),F=[],at=new Map(),lim=Math.cos(deg*pi/180);
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<n;i+=3){
   a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,i+1).sub(a);c.fromBufferAttribute(p,i+2).sub(a);
   const f=b.clone().cross(c),u=f.clone().normalize();F.push([f,u]);
   for(let j=0;j<3;j++){const key=[p.getX(i+j),p.getY(i+j),p.getZ(i+j)].map(v=>Math.round(v*50)).join();let l=at.get(key);if(!l)at.set(key,l=[]);l.push(i/3)}
  }
  for(let i=0;i<n;i++){
   const [f,u]=F[i/3|0];a.copy(f);
   for(const j of at.get([p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*50)).join()))if(j!==(i/3|0)&&F[j][1].dot(u)>lim)a.add(F[j][0]);
   a.normalize().toArray(N,i*3);
  }
  g.setAttribute('normal',new T.BufferAttribute(N,3));return g;
 }
 // Несколько тел одним мешем. Каждое тело замкнуто, поэтому сечение остаётся сплошным.
 function fuse(list){
  const all={position:[],normal:[],uv:[]};
  for(let g of list){
   if(g.index)g=g.toNonIndexed();
   for(const n of ['position','normal','uv'])all[n].push(g.attributes[n]?.array||new Float32Array(g.attributes.position.count*2));
  }
  const g=new T.BufferGeometry();
  for(const n in all){const q=new Float32Array(all[n].reduce((v,a)=>v+a.length,0));let at=0;for(const a of all[n]){q.set(a,at);at+=a.length}g.setAttribute(n,new T.BufferAttribute(q,n==='uv'?2:3))}
  return g;
 }
 // Контур на толщину d вдоль z, фаска r внутрь контура.
 function slab(q,d,r=1,holes=[],curve=12){
  if(Array.isArray(q))q=new T.Shape(q.map(v=>new T.Vector2(...v)));
  q.holes.push(...holes);
  const g=new T.ExtrudeGeometry(q,{depth:d-2*r,bevelEnabled:r>0,bevelSize:r,bevelThickness:r,bevelOffset:-r,bevelSegments:2,curveSegments:curve});
  return crease(g.translate(0,0,r-d/2),32);
 }
 // Двухкамерный корпус с глухой перегородкой: +z — электроника и ЖКИ, −z — клеммы.
 function body(){
  const barrel=G.lathe([[42,-40.5],[47,-40.5],[48,-39.5],[48.6,-14],[48.6,14],[48,39.5],[47,40.5],[42,40.5],[42,0],[0,0],[0,-8],[42,-8]],72).rotateX(pi/2);
  // Верхняя площадка под табличку, плечи к вводам и приливы: замкнутые тела поверх стенки.
  const roof=new T.Shape();roof.moveTo(45*Math.cos(.42),45*Math.sin(.42));
  for(const v of [[52,30],[52,40],[43,53],[-43,53],[-52,40],[-52,30]])roof.lineTo(...v);
  roof.lineTo(-45*Math.cos(.42),45*Math.sin(.42));roof.absarc(0,0,45,pi-.42,.42,true);
  const top=slab(roof,72,3,[],20).translate(0,0,-3.5),tp=top.attributes.position;
  // К крышкам площадка сужается: грани сходят на цилиндр.
  for(let i=0;i<tp.count;i++){const z=Math.abs(tp.getZ(i)+3.5),x=tp.getX(i),y=tp.getY(i),t=Math.max(0,(z-18)/18);if(Math.abs(x)>41&&y>24)tp.setX(i,x*(1-.16*t))}
  const lug=(x,y,a,b,r)=>G.disc(r,b-a,1,24).rotateX(pi/2).translate(x,y,(a+b)/2);
  const bosses=[-1,1].map(d=>G.lathe([[9,38],[18.6,38],[18.2,46],[17,53],[16.2,61],[17.2,62],[17.2,66],[16.4,67],[9,67]],48).rotateZ(-d*pi/2).translate(0,24,-22));
  return fuse([barrel,crease(top,30),...bosses,lug(-35,-37,-36,34,7.5),lug(33,-40,-30,38,5)]);
 }
 // Крышка с окном (front) или глухая крышка клеммного отсека.
 function lid(front){
  const r=front?37.7:0;
   // Крышка: резьбовая юбка и толстый лицевой обод с двумя пазами под ключ на 3 и 9 часов.
   const skirt=G.lathe([[42.5,42.3],[51,42.3],[51.6,43],[51.6,56.5],[50,58.5],[r,58.5],[r,55],[42.5,55]],80).rotateX(pi/2);
   const rim=new T.Shape(),half=Math.asin(7.5/50.5);
   rim.absarc(0,0,50.5,half,pi-half,false);rim.lineTo(-40.5,7.5);rim.lineTo(-40.5,-7.5);
   rim.absarc(0,0,50.5,pi+half,2*pi-half,false);rim.lineTo(40.5,-7.5);rim.lineTo(40.5,7.5);rim.closePath();
   const hole=[];if(r){const h=new T.Path();h.absarc(0,0,r,0,2*pi,true);hole.push(h)}
   const lid=fuse([skirt,slab(rim,8,1.1,hole,40).translate(0,0,61.5)]);return front?lid:lid.rotateY(pi);
 }
 // Прямоугольные выступы по окружности крышки одной геометрией.
 function ribs(){
  const list=[];
  for(let j=0;j<10;j++)list.push(G.rbox(14,6.5,10.5,1,2).translate(0,51,0).rotateZ(-pi*(j+.5)/5));
  return fuse(list);
 }
 function plug(){
    const thread=[[0,60],[12.2,60]];for(let j=0;j<6;j++)thread.push([12.8,67.2+j*2],[11.5,68.2+j*2]);
    return G.lathe([...thread,[11.4,80],[7,80],[7,75],[0,75]],48,{crease:20}).rotateZ(pi/2);
 }
 const tag=()=>slab([[-41,-15],[-35,-20],[35,-20],[41,-15],[41,15],[35,20],[-35,20],[-41,15]],1.4,.3).rotateX(-pi/2);
 const funnel=()=>G.lathe([[35.7,63.6],[37.4,64.4],[37.4,49],[36,48.4]],64);
 function neck(Y,r0=36,y0=99.5,bore=22){
  // Шейка литья: вогнутый переход от кольца модуля к цилиндру корпуса. Верх повторяет цилиндр и не входит в камеры.
  const pos=[],idx=[],nf=64,prof=[];for(let j=0;j<=10;j++)prof.push([j/10,0]);prof.push([1,1],[0,1]);
  for(let i=0;i<=nf;i++)for(const [t,inner] of prof){
   const a=2*pi*i/nf,g=t<.12?0:((t-.12)/.88)**2.1,rx=inner?bore:r0+(43-r0)*g,rz=inner?bore:r0+(37.5-r0)*g,x=rx*Math.cos(a),z=rz*Math.sin(a);
   pos.push(x,y0+(Y-Math.sqrt(45.4*45.4-x*x)-y0)*t,z);
  }
  const np=prof.length;for(let i=0;i<nf;i++)for(let j=0;j<np;j++){const a=i*np+j,b=a+np,c=i*np+(j+1)%np,e=c+np;idx.push(a,c,b,b,c,e)}
  const neck=new T.BufferGeometry();neck.setAttribute('position',new T.Float32BufferAttribute(pos,3));neck.setIndex(idx);
  return crease(neck,40);
 }
 // Надпись обода 1024×1024.
 function rim(r){
  r.clearRect(0,0,1024,1024);r.textAlign='center';r.textBaseline='middle';r.font='800 74px Arial';
  // Буквы как рельеф литья: тёмная тень снизу, светлая кромка сверху, тело цвета крышки.
  const arc=(text,dir,mid)=>{
   const R=445,w=[...text].map(c=>r.measureText(c).width+9),all=w.reduce((a,b)=>a+b,0);let u=-all/2;
   [...text].forEach((c,i)=>{const a=mid+dir*(u+w[i]/2)/R;u+=w[i];
    for(const [dx,dy,f] of [[2.5,3.5,'#0c2f4ccc'],[-2,-2.5,'#b9dcf2b0'],[0,0,'#4b8cc0']]){r.save();r.translate(512+dx,512+dy);r.rotate(a);r.translate(0,dir>0?-R:R);r.fillStyle=f;r.fillText(c,0,0);r.restore()}
   });
  };
  arc('IN EXPLOSIVE ATMOSPHERE',1,0);arc('KEEP TIGHT WHEN CIRCUIT ALIVE',-1,0);
 }
 return {BLUE,crease,fuse,slab,body,lid,ribs,plug,tag,funnel,neck,rim};
}
/* Ход вентиля. Шпиндель идёт по резьбе: угол строго пропорционален осевому ходу, x — доля хода от седла (0…1).
 * Правая резьба: открытие — против часовой, если смотреть на ручку снаружи, и наружу; закрытие — по часовой и внутрь.
 * Среда переключается, когда игла сходит с седла: при открытии в начале хода, при закрытии в конце.
 *   ValveTurn({v0:true}, {apply(id,open), still}) — положения по состоянию модели; apply вызывается в момент переключения среды
 *   go(id, open?) повернуть, put(id, open) поставить сразу, settle() довести все ходы, at(id) доля хода, want(id) куда идёт
 *   step(dt) — вызывать в каждом кадре с настоящим временем (и на паузе модели); true, если кадр надо перерисовать
 */
const ValveTurn=(()=>{
 const TURNS=3,LIP=.02,DT=.002,SPEED=1.35,PUSH=6;// обороты, отрыв от седла, шаг расчёта, скорость и разгон в долях хода
 const angle=(x,turns=TURNS)=>2*Math.PI*turns*x;
 function create(start,{apply=()=>{},still=false}={}){
  const wheels=new Map(Object.entries(start).map(([id,open])=>[id,{x:+!!open,v:0,goal:!!open,open:!!open}]));let rest=0;
  const pass=(id,w)=>{const open=w.x>LIP;if(open!==w.open){w.open=open;apply(id,open)}};
  const moving=w=>w.x!==+w.goal;
  const put=(id,open)=>{const w=wheels.get(id);if(!w)return;w.goal=!!open;w.x=+w.goal;w.v=0;pass(id,w)};
  function advance(w){
   const d=+w.goal-w.x,to=Math.sign(d)*Math.min(SPEED,Math.sqrt(2*PUSH*Math.abs(d))),dv=PUSH*DT;
   w.v+=Math.max(-dv,Math.min(dv,to-w.v));w.x+=w.v*DT;
   if(Math.abs(+w.goal-w.x)<.0006||w.x<0||w.x>1){w.x=+w.goal;w.v=0}
  }
  return {put,has:id=>wheels.has(id),at:id=>wheels.get(id)?.x??0,want:id=>!!wheels.get(id)?.goal,
   get active(){return [...wheels.values()].some(moving)},
   settle(){for(const [id,w] of wheels)if(moving(w))put(id,w.goal)},
   go(id,open){const w=wheels.get(id);if(!w)return false;w.goal=open===undefined?!w.goal:!!open;if(still)put(id,w.goal);return true},
   step(dt){
    if(!this.active){rest=0;return false}
    rest+=Math.min(.1,dt);let n=Math.floor(rest/DT+1e-9);rest-=n*DT;
    for(;n>0;n--)for(const [id,w] of wheels)if(moving(w)){advance(w);pass(id,w)}
    return true;
   }};
 }
 return Object.assign(create,{TURNS,LIP,angle});
})();
/* Вентиль под пальцем: луч в точку касания и ещё два кольца лучей, допуск 22 px. Срезанное, скрытое и загороженное не нажимается.
 *   ValvePick({canvas,camera,root,key}) → find(e): id или null; key(hit|object) → id вентиля у детали
 *   guard() — на время второго касания убрать из-под пальца плашку выбранной детали */
function ValvePick({canvas,camera,root,key}){
 const T=THREE,ray=new T.Raycaster(),p=new T.Vector2(),REACH=22;
 const spots=[[0,0]];for(const [r,n] of [[REACH/2,6],[REACH,12]])for(let i=0;i<n;i++)spots.push([r*Math.cos(2*Math.PI*i/n),r*Math.sin(2*Math.PI*i/n)]);
 const paint=h=>[].concat(h.object.material)[h.face?.materialIndex||0]||[].concat(h.object.material)[0];
 const kept=h=>{const m=paint(h),c=m.clippingPlanes;return !c?.length||(m.clipIntersection?c.some(a=>a.distanceToPoint(h.point)>=-1e-5):c.every(a=>a.distanceToPoint(h.point)>=-1e-5))};
 const solid=h=>{const m=paint(h);return !(m.transparent&&(m.map||m.opacity<.6))};
 function find(e){
  const b=canvas.getBoundingClientRect(),all=[],own=[];
  root().traverseVisible(o=>{if(!o.isMesh||o.isInstancedMesh||o.userData.flow)return;(key(o)?own:all).push(o)});
  if(!own.length)return null;
  for(const [dx,dy] of spots){
   ray.setFromCamera(p.set(2*(e.clientX+dx-b.left)/b.width-1,1-2*(e.clientY+dy-b.top)/b.height),camera);ray.far=Infinity;
   const hit=ray.intersectObjects(own,false).find(kept);if(!hit)continue;
   ray.far=hit.distance-1e-4;
   if(!ray.intersectObjects(all,false).some(h=>kept(h)&&solid(h)))return key(hit.object);
  }
  return null;
 }
 let timer;
 function guard(){const bar=canvas.parentElement.querySelector('.partPick');if(!bar)return;bar.style.pointerEvents='none';clearTimeout(timer);timer=setTimeout(()=>bar.style.pointerEvents='',420)}
 return {find,guard};
}
if(typeof module!=='undefined')module.exports={ValveTurn};
