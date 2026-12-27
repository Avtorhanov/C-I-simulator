/*
 * Общая графика электроники и движения для всех 3D-стендов. Миллиметры, плата в плоскости XY,
 * лицевая сторона смотрит на +z, z = 0 — середина текстолита.
 *   MachineKit.tween()   — единый плавный разнос: 1,1 с, одинаковая кривая, обратимый на ходу
 *   MachineKit.glide()   — плавный доворот камеры за то же время
 *   MachineKit.hand()    — камера и жесты: поворот через полюс, щипок к точке, фиксация, история ракурсов, перелёты
 *   MachineKit.viewBar() — кнопки камеры: назад, исходный ракурс, свет, фиксация, «+» и «−»
 *   MachineKit.twice()   — двойное касание: крутит вентиль или рукоятку под пальцем
 *   MachineKit.guard()   — фонарь от камеры и возврат 3D после того, как система отобрала графический контекст
 *   MachineKit.sharp()   — чёткость кадра: на слабом телефоне ниже во время движения, в покое полная
 *   MachineKit.board(o)  — плата с дорожками, шёлкографией и корпусами SOIC, QFP, DIP, разъёмами и клеммами
 * Маркировка на деталях типовая (назначение узла), без торговых марок.
 */
(()=>{
 const T=THREE,pi=Math.PI;
 const DURATION=1.1,smooth=u=>u*u*u*(u*(6*u-15)+10);
 // Собственные часы: разнос идёт одинаково на паузе, на замедлении ×0,25 и при любом шаге модели.
 function clock(){let old=0;return ()=>{const now=performance.now(),dt=old?Math.min(.1,(now-old)/1000):0;old=now;return dt}}
 function tween(duration=DURATION){
  let u=0;const lap=clock();
  return {value:0,active:false,
   step(target){const dt=lap(),goal=target?1:0;this.active=u!==goal;
    if(this.active){u=goal?Math.min(1,u+dt/duration):Math.max(0,u-dt/duration);this.value=smooth(u)}
    return this.value},
   set(v){u=v;this.value=smooth(v);this.active=false}};
 }
 function glide(duration=DURATION){
  let from=null,to=null,u=1;const lap=clock();
  return {get active(){return u<1},stop(){u=1},
   start(a,b){from={...a};to={...b};u=0;
    for(const n of ['az','el','ro'])if(n in to&&n in from)from[n]-=Math.round((from[n]-to[n])/(2*pi))*2*pi},
   step(){const dt=lap();if(u>=1)return null;u=Math.min(1,u+dt/duration);const k=smooth(u),r={};
    for(const n in to)r[n]=from[n]+(to[n]-from[n])*k;return r}};
 }
 // Палец задаёт цель, камера догоняет её за несколько кадров; после отпускания вращение плавно затухает.
 // Стенд отдаёт камеру через rig, остальное — поворот, щипок к точке, фиксация, история ракурсов, перелёты — здесь:
 //   rig={camera, root()        — корень стенда для поиска поверхности под пальцем,
 //        get(),set(p)          — ракурс {az,el,ro,zoom,x,y,z}: углы в радианах, ro — наклон кадра, x,y,z — сдвиг цели в осях стенда,
 //        base()                — расстояние до цели при zoom=1, м;  unit — метров в единице сдвига,
 //        whole?()              — расстояние исходного кадра, м (если не base);  mid?() — цель исходного кадра;  span?() — предел сдвига, м,
 //        home()                — поставить исходный ракурс;  free?() — остановить свои перелёты камеры,
 //        low?,high?            — пределы угла места;  seen? — самая мелкая высота кадра, м;  roll:false — без наклона;  skew?() — сдвиг центра кадра вниз, пикс.}
 // Без rig жест отдаётся в turn(da,de) — радианы, zoom(k) — множитель, pan(dx,dy) — пиксели. step() вызывают в каждом кадре.
 const SEEN=.008;// SEEN — самая мелкая высота кадра, м
 const wrap=a=>a-Math.round(a/(2*pi))*2*pi,clip=(v,a,b)=>Math.max(a,Math.min(b,v));
 // Оси кадра: r — вправо, u — вверх, f — к зрителю. Через полюс проходят без скачка.
 function basis(az,el,ro=0){
  const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el),c=Math.cos(ro),s=Math.sin(ro),r=[ca,0,-sa],u=[-se*sa,ce,-se*ca];
  return {f:[ce*sa,se,ce*ca],r:r.map((v,i)=>v*c+u[i]*s),u:u.map((v,i)=>v*c-r[i]*s)};
 }
 function hand(canvas,{turn,zoom,pan,grab,wake,rig}){
  const FOLLOW=.05,COAST=.3,fingers=new Map(),lap=clock(),still=matchMedia('(prefers-reduced-motion:reduce)');
  let ax=0,ay=0,z=0,px=0,py=0,vx=0,vy=0,at=0,fly=false;
  let ox=0,oy=0,twist=0,twisted=false,side=1,deep=true,before=null,kind='',locked=false,wide=null;
  const steps=[],heard=new Set(),air=glide(.7);
  const gap=()=>{const [a,b]=fingers.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
  const slope=()=>{const [a,b]=fingers.values();return Math.atan2(b.clientY-a.clientY,b.clientX-a.clientX)};
  const stir=()=>wake?.(),tell=()=>{for(const f of heard)f()};
  // ---------- камера стенда
  const tan=()=>Math.tan(rig.camera.fov*pi/360),far=p=>rig.base()*spare()/p.zoom,whole=()=>(rig.whole?.()??rig.base())*spare();
  // Полоса кнопок поверх сцены: кадр чуть отодвинут и опущен, прибор под кнопки не заходит.
  let room=0;const spare=()=>{const h=canvas.clientHeight||1;return rig.skew?1:h/(h-strip())},strip=()=>rig.skew||canvas.clientWidth>600?0:Math.min(room,(canvas.clientHeight||0)*.3),drop1=()=>rig.skew?rig.skew():strip()/2;
  // Во сколько раз кадр крупнее исходного.
  const grown=()=>rig?whole()/far(rig.get()):1;
  const least=()=>(rig.seen||SEEN)/2/tan();
  function shift(p,r,u,f=0){const b=basis(p.az,p.el,p.ro),k=1/rig.unit;for(const [i,n] of ['x','y','z'].entries())p[n]+=(b.r[i]*r+b.u[i]*u+b.f[i]*f)*k;return p}
  function keep(p){
   const m=rig.mid?.()||{x:0,y:0,z:0},lim=Math.max(rig.span?.()??whole()*tan()*1.2*Math.max(1,rig.camera.aspect||1),wide?.lim||0)/rig.unit;
   for(const n of ['x','y','z'])p[n]=clip(p[n],m[n]-lim,m[n]+lim);return p;
  }
  // Глубина поверхности под точкой экрана: по ней ставится цель, иначе камера прошла бы сквозь стенку, а надпись уезжала бы из кадра при повороте.
  let ray=null;const hitAt=new T.Vector3(),look=new T.Vector3();
  function depth(x,y){
   const root=rig.root?.(),c=rig.camera;if(!root)return 0;
   ray??=new T.Raycaster();c.updateMatrixWorld();ray.setFromCamera({x:2*x/canvas.clientWidth,y:-2*y/canvas.clientHeight},c);look.setFromMatrixColumn(c.matrixWorld,2);
   let best=0;
   for(const h of ray.intersectObject(root,true)){
    const o=h.object;if(!o.isMesh||o.isInstancedMesh||o.userData.flow||o.userData.beam)continue;
    let q=o;while(q&&q.visible)q=q.parent;if(q)continue;
    const m=[].concat(o.material)[h.face?.materialIndex||0]||[].concat(o.material)[0];if(m.colorWrite===false||m.transparent&&!m.map&&m.opacity<.6)continue;
    const cut=m.clippingPlanes;if(cut?.length&&(m.clipIntersection?cut.every(a=>a.distanceToPoint(h.point)<0):cut.some(a=>a.distanceToPoint(h.point)<0)))continue;
    best=hitAt.copy(c.position).sub(h.point).dot(look);break;
   }
   return best;
  }
  // Цель переносится вдоль взгляда, картинка при этом не меняется.
  function dive(d){
   if(!(d>least()*.6))return;const p=rig.get();
   shift(p,0,0,far(p)-d);p.zoom=rig.base()*spare()/d;rig.set(p);
  }
  // Общий вид крутится вокруг середины прибора.
  function rise(){
   const p=rig.get(),m=rig.mid?.()||{x:0,y:0,z:0},b=basis(p.az,p.el),t=((m.x-p.x)*b.f[0]+(m.y-p.y)*b.f[1]+(m.z-p.z)*b.f[2])*rig.unit,d=far(p)-t;
   if(Math.abs(t)>1e-5&&d>least()){shift(p,0,0,t);p.zoom=rig.base()*spare()/d;rig.set(p)}
  }
  function move(k,dx,dy){// масштаб k вокруг точки (ox, oy) и сдвиг кадра, пикс.
   const p=rig.get(),d=far(p),to=clip(d/k,least(),Math.max(d,whole()*1.9,wide?.d*1.25||0)),f=d/to,u=2*d*tan()/(canvas.clientHeight||1),cy=oy-drop1();
   const mx=dx+ox*(1/f-1),my=dy+cy*(1/f-1);p.zoom*=f;rig.set(keep(shift(p,-mx*u,my*u)));
  }
  if(rig){
   pan=(x,y)=>move(1,x,y);
   zoom=k=>move(k,0,0);
   turn=(a,b)=>{const p=rig.get();if(deep){deep=false;grown()>1.35?dive(depth(0,drop1())):rise();Object.assign(p,rig.get())}
    const slow=clip(Math.pow(grown(),-.45),.28,1);p.az+=a*slow*side;p.el=clip(wrap(p.el+b*slow),rig.low??-9,rig.high??9);rig.set(p)};
  }
  // ---------- история ракурсов
  const pose=()=>({...rig.get()});
  function begin(what){if(!rig)return;commit();before=pose();kind=what}
  function commit(){
   if(!before)return;const a=before,b=rig.get();before=null;
   const d=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)*rig.unit,turned=Math.abs(a.az-b.az)+Math.abs(a.el-b.el)+Math.abs((a.ro||0)-(b.ro||0))>.03,sized=Math.abs(Math.log(a.zoom/b.zoom))>.04;
   if(!turned&&!sized&&d<far(b)*.01)return;
   // Короткие повороты подряд и нажатия «+» — один шаг назад.
   const now=performance.now(),last=steps.at(-1);if(last&&last.kind===kind&&!last.undo&&now-last.t<1500){last.t=now;return}
   push({pose:a,kind,t:now});
  }
  function push(s){steps.push(s);if(steps.length>40)steps.shift();tell()}
  // Стенд сам меняет ракурс или режим: шаг запоминается, undo() возвращает режим.
  function mark(undo){if(rig){commit();push({pose:pose(),undo,kind:undo?'mode':'jump',t:performance.now()})}}
  // Слой поверх стенда: «Назад» закроет его, когда дойдёт очередь. Возвращает снятие шага.
  function enter(undo){if(!rig)return;commit();const s={undo,kind:'layer',t:0};push(s);return ()=>{const i=steps.indexOf(s);if(i>=0){steps.splice(i,1);tell()}}}
  const flat=p=>({az:p.az,el:p.el,ro:p.ro||0,x:p.x,y:p.y,z:p.z,lz:Math.log(p.zoom)});
  function send(to){stop();rig.free?.();grab?.();if(still.matches){rig.set({...to});stir();return}air.start(flat(rig.get()),flat(to));stir()}
  function back(){
   if(!rig)return false;commit();const s=steps.pop();if(!s)return false;
   // Режим стенд меняет в следующем кадре, ракурс возвращаем после него.
   if(s.undo){s.undo();if(s.pose)requestAnimationFrame(()=>requestAnimationFrame(()=>send(s.pose)))}else send(s.pose);
   tell();return true;
  }
  // Оси кадра и цель в мире для ракурса p. Считаем от последнего отрисованного кадра: между жестом и отрисовкой камера отстаёт.
  let drawn=null;
  function seenFrom(p){
   const b=basis(p.az+drawn.yaw,p.el,p.ro),k=rig.unit,x=(p.x-drawn.p.x)*k,y=(p.y-drawn.p.y)*k,z=(p.z-drawn.p.z)*k,c=Math.cos(drawn.yaw),s=Math.sin(drawn.yaw);
   b.to=[drawn.to[0]+x*c+z*s,drawn.to[1]+y,drawn.to[2]-x*s+z*c];return b;
  }
  // Коробка (в осях мира) целиком в кадре без смены ракурса.
  function sight(box,pad=1.15,view={}){
   const p={...pose(),...view},c=rig.camera,b=seenFrom(p),w=[b.r,b.u,b.f].map(a=>new T.Vector3(...a)),mid=box.getCenter(new T.Vector3()),t=tan(),P=[];
   const off=mid.clone().sub(new T.Vector3(...b.to)),v=new T.Vector3();
   for(let i=0;i<8;i++){v.set(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z).sub(mid);P.push(w.map(a=>a.dot(v)))}
   let d=least();for(const [x,y,z] of P)d=Math.max(d,z+Math.abs(x)*pad/t/(c.aspect||1),z+Math.abs(y)*pad*spare()/t);
   shift(p,off.dot(w[0]),off.dot(w[1]),off.dot(w[2]));p.zoom=rig.base()*spare()/d;return {p,d};
  }
  // Выровнять прибор: сначала убираем наклон кадра, если его нет — ставим взгляд по горизонтали. Масштаб и точка в кадре остаются.
  function level(){
   if(!rig)return;const p=pose(),up=Math.cos(p.el)<0,tilted=Math.abs(wrap(p.ro||0))>.02||up;mark();
   if(up){p.az+=pi;p.el=pi*Math.sign(wrap(p.el))-wrap(p.el);p.el=wrap(p.el)}
   p.ro=0;if(!tilted)p.el=clip(0,rig.low??-9,rig.high??9);send(p);
  }
  // Сцена сейчас сменит размер: приближенная деталь остаётся на том же месте экрана и того же размера.
  let held=null;
  function hold(){
   if(!rig||!drawn||!canvas.clientHeight||grown()<1.15)return;const r=canvas.getBoundingClientRect();
   held={h:canvas.clientHeight,d:far(rig.get()),y:r.top+r.height/2+drop1(),t:performance.now()};
  }
  const boxOf=objs=>{const b=new T.Box3(),q=new T.Box3();for(const o of objs)(function walk(o){if(!o.visible||o.userData.flow||o.isInstancedMesh)return;
   if(o.isMesh){o.geometry.boundingBox??o.geometry.computeBoundingBox();b.union(q.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld))}o.children.forEach(walk)})(o);return b};
  function focus(objs,pad=1.2,view){const box=boxOf([].concat(objs));if(!rig||!drawn||box.isEmpty())return;const to=sight(box,pad,view).p;if(pad>1.2)to.zoom=Math.max(to.zoom,rig.base()*spare()/whole());mark();send(to)}
  function home(){
   if(!rig)return;commit();const a=pose();rig.home();const b=pose();
   if(wide){b.x=wide.p.x;b.y=wide.p.y;b.z=wide.p.z;b.zoom=wide.p.zoom}
   if(Math.abs(wrap(a.az-b.az))+Math.abs(a.el-b.el)+Math.abs(a.ro||0)>.01||Math.abs(Math.log(a.zoom/b.zoom))>.01||Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)*rig.unit>1e-4)push({pose:a,kind:'home',t:0});
   rig.set({...a});send(b);
  }
  // Разборка (core/dismantle.js) просит кадр по прибору вместе со снятыми деталями. Если рассматривают деталь вблизи, кадр не трогаем.
  if(rig)canvas.addEventListener('cis:fit',e=>{
   const {box,root}=e.detail||{},near=grown()>1.3&&(!wide||far(rig.get())<wide.d*.75);
   if(!drawn)return;
   if(box&&root){root.updateWorldMatrix(true,false);const g=sight(box.clone().applyMatrix4(root.matrixWorld),1.12);wide={...g,lim:Math.max(...['x','y','z'].map(n=>Math.abs(g.p[n]-(rig.mid?.()[n]||0))))*rig.unit*1.3+g.d*tan()};if(!near)send(g.p)}
   else if(wide){wide=null;if(!near){const a=pose();rig.home();const b=pose();rig.set({...a});send({...b,az:a.az,el:a.el,ro:a.ro})}}
  });
  // ---------- пальцы
  function stop(){ax=ay=z=px=py=vx=vy=0;fly=false;air.stop()}
  function mid(){const b=canvas.getBoundingClientRect?.(),f=[...fingers.values()];if(!b)return;ox=f.reduce((s,e)=>s+e.clientX,0)/f.length-b.left-b.width/2;oy=f.reduce((s,e)=>s+e.clientY,0)/f.length-b.top-b.height/2}
  function drop(e){
   if(!fingers.delete(e.pointerId))return;
   if(e.type==='pointerup'&&!fingers.size&&!locked&&!still.matches&&e.timeStamp-at<50&&Math.hypot(vx,vy)>120)fly=true;else vx=vy=0;
   deep=true;stir();
  }
  canvas.addEventListener('pointerdown',e=>{if(e.button)return;grab?.();stop();
   // Первый палец нового касания: если отпускание прошлого не дошло (шторка, звонок, свёрнутая вкладка), забываем его, иначе поворот принимается за щипок.
   if(e.isPrimary!==false)fingers.clear();
   if(rig&&!fingers.size)begin('turn');
   try{canvas.setPointerCapture(e.pointerId)}catch{}fingers.set(e.pointerId,e);at=e.timeStamp;deep=true;
   if(rig&&fingers.size===1)side=Math.cos(rig.get().el)<0?-1:1;
   if(rig&&fingers.size===2){kind='zoom';twist=0;twisted=false;mid();dive(depth(ox,oy))}});
  canvas.addEventListener('pointermove',e=>{
   const p=fingers.get(e.pointerId);if(!p)return;
   const two=fingers.size>1,was=two?gap():0,lean=two?slope():0,dx=e.clientX-p.clientX,dy=e.clientY-p.clientY;fingers.set(e.pointerId,e);
   if(two){z+=Math.log(gap()/Math.max(1,was)||1);px+=dx/2;py+=dy/2;vx=vy=0;
    if(rig){mid();
     // Наклон кадра: два пальца проворачиваются больше чем на 14°.
     if(!locked&&rig.roll!==false&&fingers.size===2){const a=wrap(slope()-lean);twist+=a;if(!twisted&&Math.abs(twist)>.25)twisted=true;else if(twisted){const p=rig.get();p.ro=wrap((p.ro||0)+a);rig.set(p)}}}}
   else if(e.shiftKey||locked){px+=dx;py+=dy;if(rig)kind='pan'}
   else{
    ax+=dx;ay+=dy;const dt=Math.max(4,e.timeStamp-at)/1000,k=1-Math.exp(-dt/.04);
    vx+=(dx/dt-vx)*k;vy+=(dy/dt-vy)*k;
   }
   at=e.timeStamp;stir();
  });
  for(const n of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(n,drop);
  const release=()=>{fingers.clear();stop();stir()};
  window.addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden)release()});
  let rolled=-1e9;
  canvas.addEventListener('wheel',e=>{e.preventDefault();grab?.();air.stop();
   if(rig){const now=performance.now();if(now-rolled>250){begin('wheel');fingers.clear();const b=canvas.getBoundingClientRect();ox=e.clientX-b.left-b.width/2;oy=e.clientY-b.top-b.height/2;dive(depth(ox,oy))}rolled=now}
   z-=e.deltaY*(e.deltaMode?.03:.0015);stir()},{passive:false});
  const api={stop,back,home,level,hold,boxOf,mark,enter,focus,steps,rig,
   // Другой прибор на стенде: прежние ракурсы к нему не относятся.
   clear(){before=wide=null;for(let i=steps.length;i--;)if(steps[i].kind!=='layer')steps.splice(i,1);tell()},
   get held(){return fingers.size>0},get moving(){return air.active},
   get locked(){return locked},set locked(v){locked=!!v;if(rig&&locked){ax=ay=vx=vy=0;fly=false}tell()},
   get grown(){return grown()},set room(v){if(v!==room){room=v;if(rig)rig.set(rig.get());stir()}},on(f){heard.add(f)},
   // Перелёт к ракурсу с записью шага.
   go(to){mark();send({...pose(),...to})},
   // Масштаб кнопками идёт тем же плавным ходом, к середине кадра.
   nudge(k){if(rig&&!z){grab?.();air.stop();begin('nudge');ox=0;oy=drop1();dive(depth(ox,oy))}z+=Math.log(k);stir()},
   // Поставить камеру: цель и расстояние в метрах, yaw — поворот самого стенда.
   aim(x,y,zz,d,yaw=0){
    const c=rig.camera,p=rig.get(),b=basis(p.az+yaw,p.el,p.ro),w=canvas.clientWidth,h=canvas.clientHeight;
    if(held&&(h!==held.h||performance.now()-held.t>400)){
     const k=held,r=canvas.getBoundingClientRect();held=null;
     if(h&&h!==k.h){const total=k.d*h/k.h,f=total/(d*spare()),m=2*total*tan()/h,lift=(k.y-(r.top+r.height/2+drop1()))*m;
      d*=f;p.zoom/=f;shift(p,0,lift);x+=b.u[0]*lift;y+=b.u[1]*lift;zz+=b.u[2]*lift;rig.set({...p})}
    }
    d*=spare();drawn={p:{...p},to:[x,y,zz],yaw};
    if(!rig.skew){if(strip())c.setViewOffset(w,h,0,-strip()/2,w,h);else if(c.view)c.clearViewOffset()}
    c.position.set(x+b.f[0]*d,y+b.f[1]*d,zz+b.f[2]*d);c.up.set(...b.u);c.near=Math.max(.0004,d*.03);c.far=d+6;c.lookAt(x,y,zz);
   },
   step(){
    const dt=lap(),p=air.step();
    if(p){const {lz,...q}=p;rig.set({...q,zoom:Math.exp(lz)});return true}
    if(fly){const c=Math.exp(-dt/COAST);ax+=vx*dt;ay+=vy*dt;vx*=c;vy*=c;if(Math.hypot(vx,vy)<8){fly=false;vx=vy=0}}
    if(!(ax||ay||z||px||py)){if(before&&!fingers.size)commit();return false}
    let k=1-Math.exp(-dt/FOLLOW);if(Math.abs(ax)+Math.abs(ay)+Math.abs(px)+Math.abs(py)<.08&&Math.abs(z)<.0004)k=1;
    if(ax||ay){const o=rig?.get().ro||0,c=Math.cos(o),s=Math.sin(o),x=ax*c+ay*s,y=ay*c-ax*s;turn(-x*k*.0105,y*k*.0095)}
    if(px||py)pan(px*k,py*k);
    if(z)zoom(Math.exp(z*k));
    ax*=1-k;ay*=1-k;z*=1-k;px*=1-k;py*=1-k;return true;
   }};
  canvas.ciHand=api;if(rig&&!canvas.closest?.('dialog'))MachineKit.viewer=api;return api;
 }
 // Свет от камеры, как фонарь на каске: общий для всех видов страницы. 0 — слабая подсветка, 1 — фонарь, 2 — яркий фонарь.
 // Вместе с фонарём светлеют и отражения: чёрный пластик и глубину корпуса видно прежде всего по ним.
 const LAMP=[1,4.5,13],SKY=[1.3,1.75,2.5],lamps3d=new Set();
 const lamp={level:0,names:['обычный','фонарь','яркий фонарь'],
  set(n){this.level=n%3;try{localStorage.setItem('cis.light',this.level)}catch{}for(const f of lamps3d)f()}};
 try{lamp.level=(+localStorage.getItem('cis.light')||0)%3}catch{}
 function torch(scene,redraw){
  const l=new T.DirectionalLight(0xfffaf0,LAMP[lamp.level]);l.name='Фонарь';l.matrixAutoUpdate=l.target.matrixAutoUpdate=false;scene.add(l);
  const was=scene.onBeforeRender,sky=scene.environmentIntensity;
  scene.onBeforeRender=function(r,s,c,...rest){was?.call(this,r,s,c,...rest);
   const e=c.matrixWorld.elements,p=l.matrixWorld.elements,q=l.target.matrixWorld.elements;l.intensity=LAMP[lamp.level];scene.environmentIntensity=sky*SKY[lamp.level];
   // Чуть выше и правее глаз: рельеф и гравировка читаются по тени на гранях.
   for(let i=0;i<3;i++){q[12+i]=0;p[12+i]=e[8+i]+e[i]*.22+e[4+i]*.3}};
  lamps3d.add(redraw);
 }
 // Кнопки камеры, одинаковые на стендах, в «Деталях» и в наряде.
 function viewBar(h,{main=true,exit}={}){
  const bar=document.createElement('div'),note=document.createElement('p'),b={};let timer=0;
  bar.className='viewBar';bar.setAttribute('role','group');bar.setAttribute('aria-label','Камера');note.className='viewNote';note.hidden=true;note.setAttribute('role','status');
  const say=t=>{note.textContent=t;note.hidden=false;clearTimeout(timer);timer=setTimeout(()=>note.hidden=true,1800)};
  for(const [k,name,run] of [
   ['back','Назад на шаг',()=>{if(main&&window.__dismantle?.open)window.__dismantle.close();else if(!h.back())exit?.()}],
   ['home','Общий вид',()=>h.home()],
   ['light','Свет',()=>{lamp.set(lamp.level+1);say('Свет: '+lamp.names[lamp.level])}],
   ['level','Выровнять',()=>h.level()],
   ['lock','Фиксация',()=>{h.locked=!h.locked;say(h.locked?'Ракурс закреплён: палец сдвигает кадр, щипок приближает':'Ракурс свободен: палец поворачивает')}],
   ['plus','Крупнее',()=>h.nudge(1.35)],['minus','Мельче',()=>h.nudge(1/1.35)]]){
   const x=b[k]=document.createElement('button');x.type='button';x.dataset.view=k;x.title=name;x.setAttribute('aria-label',name);x.innerHTML=CIIcons.svg(k==='home'?'house':k);x.onclick=run;bar.append(x);
   // Удержание «+» и «−» ведёт камеру дальше.
   if(k==='plus'||k==='minus'){let t=0;const end=()=>clearInterval(t);x.addEventListener('pointerdown',()=>{end();t=setTimeout(()=>t=setInterval(run,130),380)});for(const n of ['pointerup','pointercancel','pointerleave'])x.addEventListener(n,end)}
  }
  function sync(){
   b.back.disabled=!exit&&!h.steps.length&&!(main&&window.__dismantle?.open);
   if(b.lock.ariaPressed!==String(h.locked)){b.lock.setAttribute('aria-pressed',String(h.locked));b.lock.innerHTML=CIIcons.svg(h.locked?'lock':'unlock')}
   b.light.dataset.level=lamp.level;b.light.setAttribute('aria-pressed',String(lamp.level>0));b.light.setAttribute('aria-label','Свет: '+lamp.names[lamp.level]);
  }
  const lay=()=>{const box=bar.closest('.camTools')||bar;h.room=bar.offsetWidth&&getComputedStyle(box).position==='absolute'&&!bar.classList.contains('flat')?50:0};
  new ResizeObserver(lay).observe(bar);
  h.on(sync);lamps3d.add(sync);sync();return Object.assign(bar,{note,sync,lay});
 }
 // Телефон отбирает 3D-контекст у свёрнутой страницы. Ждём его возврата, заново строим отражения и перерисовываем кадр.
 // Если за 5 с на открытой странице контекст не вернулся, холст получает событие 'cis:glgone': стенд переходит на схему, на ней кнопка «Вернуть 3D» (страница откроется заново).
 function guard(canvas,{renderer,scene,light,redraw}){
  let timer=0,lost=false;torch(scene,redraw);
  const host=canvas.closest('#stage,#scene,#studio'),wait=()=>{clearTimeout(timer);if(lost&&!document.hidden)timer=setTimeout(gone,5000)};
  function gone(){
   if(!lost||document.hidden)return;
   canvas.dispatchEvent(new Event('cis:glgone'));
   if(!host||host.querySelector('.glBack'))return;
   const b=Object.assign(document.createElement('button'),{type:'button',className:'glBack',textContent:'↻ Вернуть 3D',onclick:()=>location.reload()});host.append(b);
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;wait()});
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;clearTimeout(timer);scene.environment=MachineKit.studioEnvironment(renderer,light);redraw()});
  document.addEventListener('visibilitychange',wait);
 }
 // Двойное касание одним пальцем в одну точку: fn(e) получает событие второго отпускания.
 function twice(canvas,fn){
  const GAP=450,NEAR=26,STILL=9;let from=null,first=null;
  const off=()=>{from=first=null};
  canvas.addEventListener('pointerdown',e=>{
   if(e.button||e.isPrimary===false)return off();
   if(first&&(e.timeStamp-first.t>GAP||Math.hypot(e.clientX-first.x,e.clientY-first.y)>NEAR))first=null;
   from={x:e.clientX,y:e.clientY,t:e.timeStamp};
  });
  canvas.addEventListener('pointermove',e=>{if(from&&Math.hypot(e.clientX-from.x,e.clientY-from.y)>STILL)off()});
  canvas.addEventListener('pointercancel',off);
  canvas.addEventListener('pointerup',e=>{
   const f=from;from=null;if(!f||e.timeStamp-f.t>350){first=null;return}
   if(first){first=null;fn(e)}else first={x:f.x,y:f.y,t:e.timeStamp};
  });
 }
 // Держит частоту кадров: если во время движения кадр дольше 20 мс, рисует его с меньшим разрешением.
 function sharp(cap=2){
  const steps=[1,.75,.56];let level=0,mean=16,n=0,old=0,before=0,locked=false,quiet=0;
  return {ratio:0,
   step(busy,limit=cap){
    const now=performance.now(),dt=now-old;old=now;
    if(busy){
     quiet=now;
     if(dt<120){mean+=(dt-mean)*.15;n++}
     if(!locked&&n>14){
      if(before&&mean>before*.9){level=0;locked=true}// Меньший кадр не ускорил: дело не в разрешении.
      else if(mean>20&&level<steps.length-1){before=mean;level++}
      else before=0;
      n=0;
     }
    }
    const k=busy||now-quiet<160?steps[level]:1,ratio=Math.max(1,Math.min(devicePixelRatio||1,limit)*k),changed=ratio!==this.ratio;
    this.ratio=ratio;return changed;
   },
   // Пока кадр упрощён, вид должен один раз перерисоваться в покое.
   get coarse(){return level>0&&performance.now()-quiet<400}};
 }
 const cols={green:['#0d5b3a','#1d7d52','#0a4a30'],blue:['#0e3f78','#1f5f9f','#0b3160'],black:['#15191c','#2b3338','#0e1113'],red:['#7c1d1d','#a83a34','#651515']};
 const plastic=new T.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:0});
 const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.88});
 const lamps=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
 const C=v=>new T.Color(v),tin=0xd3d8db,gold=0xe9bd57;
 // Склейка деталей в один меш на материал: плата в сцене — четыре-пять вызовов отрисовки.
 function merge(list,mat){
  let nv=0,ni=0;for(const [g] of list){nv+=g.attributes.position.count;ni+=g.index?g.index.count:g.attributes.position.count}
  const P=new Float32Array(nv*3),N=new Float32Array(nv*3),K=new Float32Array(nv*3),I=new Uint32Array(ni);let v=0,i=0;
  for(const [g,m,color] of list){
   const c=g.attributes.position.count,q=g.clone().applyMatrix4(m);
   P.set(q.attributes.position.array,v*3);N.set(q.attributes.normal.array,v*3);
   for(let j=0;j<c;j++)color.toArray(K,(v+j)*3);
   if(g.index)for(let j=0;j<g.index.count;j++)I[i++]=v+g.index.getX(j);else for(let j=0;j<c;j++)I[i++]=v+j;
   v+=c;q.dispose();
  }
  const o=new T.BufferGeometry();o.setAttribute('position',new T.BufferAttribute(P,3));o.setAttribute('normal',new T.BufferAttribute(N,3));o.setAttribute('color',new T.BufferAttribute(K,3));o.setIndex(new T.BufferAttribute(I,1));
  return new T.Mesh(o,mat);
 }
 const cube=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,28).rotateX(pi/2),hexa=new T.CylinderGeometry(1,1,1,6).rotateX(pi/2);
 function board({w=60,h=60,r=0,t=1.6,color='green',seed=7,px=14,traces=90,holes=[],outline=null,name='Плата'}={}){
  const W=r?2*r:w,H=r?2*r:h,shades=cols[color]||cols.green,top=t/2;
  const pl=[],mt=[],lit=[],pads=[],texts=[],vias=[],chips=[],cables=[];
  let rs=seed*7919;const R=()=>(rs=(rs*1664525+1013904223)>>>0)/4294967296;
  // Локальная система детали: центр (x, y), поворот rot в градусах.
  const at=(x,y,rot=0)=>{const a=rot*pi/180,c=Math.cos(a),s=Math.sin(a);return {rot,p:(u,v)=>[x+u*c-v*s,y+u*s+v*c]}};
  const E=new T.Euler(),Q=new T.Quaternion(),S=new T.Vector3(),V=new T.Vector3();
  function put(list,geo,f,u,v,z,sx,sy,sz,color,tilt=0){
   const [x,y]=f.p(u,v);E.set(tilt,0,f.rot*pi/180,'ZXY');Q.setFromEuler(E);
   list.push([geo,new T.Matrix4().compose(V.set(x,y,z).clone(),Q.clone(),S.set(sx,sy,sz).clone()),C(color)]);
  }
  const box=(l,f,u,v,z,sx,sy,sz,c)=>put(l,cube,f,u,v,z,sx,sy,sz,c);
  const rod=(l,f,u,v,z,rad,hh,c)=>put(l,cyl,f,u,v,z,rad,rad,hh,c);
  const pad=(f,u,v,a,b,keep)=>{const [x,y]=f.p(u,v);pads.push([x,y,a,b,f.rot,keep])};
  const mark=(f,u,v,z,sw,sh,lines,ink='#cfd6da',spin=0)=>{const [x,y]=f.p(u,v);chips.push({x,y,z,w:sw,h:sh,rot:f.rot+spin,lines:[].concat(lines),ink})};
  const b={top,
   text(x,y,s,size=2,ink='#e9f2ea',rot=0){texts.push([x,y,String(s),size,ink,rot]);return b},
   // Микросхема с выводами по двум длинным сторонам.
   soic(x,y,{n=8,w,h=4,rot=0,label='',pitch=1.27,z=1.6}={}){
    const k=n/2,L=w??k*pitch+.7,f=at(x,y,rot);
    box(pl,f,0,0,top+z/2+.15,L,h,z,0x1b1e21);
    for(let i=0;i<k;i++)for(const d of [-1,1]){const u=(i-(k-1)/2)*pitch;
     box(mt,f,u,d*(h/2+.35),top+z*.42,.42,.8,.2,tin);box(mt,f,u,d*(h/2+.75),top+.22,.42,.3,.5,tin);box(mt,f,u,d*(h/2+1.15),top+.1,.42,.7,.16,tin);
     pad(f,u,d*(h/2+1.2),.7,1.3)}
    rod(pl,f,-L/2+.7,-h/2+.7,top+z+.16,.28,.05,0x51585d);
    mark(f,0,0,top+z+.19,L*.86,h*.72,label);return b},
   // Микроконтроллер: выводы с четырёх сторон.
   qfp(x,y,{size=10,n=12,rot=0,label='MCU',z=1.4}={}){
    const f=at(x,y,rot),p=(size-1.6)/(n-1);
    box(pl,f,0,0,top+z/2+.1,size,size,z,0x17191c);box(pl,f,0,0,top+z+.11,size-1,size-1,.05,0x202327);
    for(let q=0;q<4;q++){const g=at(x,y,rot+90*q);for(let i=0;i<n;i++){const u=(i-(n-1)/2)*p;
     box(mt,g,u,size/2+.4,top+z*.36,p*.42,.85,.16,tin);box(mt,g,u,size/2+1,top+.12,p*.42,.7,.16,tin);pad(g,u,size/2+1.05,p*.55,1.2)}}
    rod(pl,f,-size/2+1.3,size/2-1.3,top+z+.15,.42,.05,0x5a6166);
    mark(f,0,0,top+z+.16,size*.8,size*.5,label);return b},
   elcap(x,y,{r=4,h=9,label='100 µF'}={}){
    const f=at(x,y);box(pl,f,0,0,top+.5,2*r+.6,2*r+.6,1,0x15181a);rod(mt,f,0,0,top+1+h/2,r,h,0xb9c0c5);
    box(pl,f,-r*.55,0,top+1+h+.03,r*.75,r*1.25,.06,0x20262b);mark(f,r*.28,0,top+1+h+.05,r*1.25,r*.9,label,'#23292d');
    pad(f,-r-.6,0,1.6,1.4);pad(f,r+.6,0,1.6,1.4);return b},
   tant(x,y,{rot=0,label='22'}={}){const f=at(x,y,rot);box(pl,f,0,0,top+1.1,5.2,3,2,0xd9992b);box(pl,f,-2.1,0,top+2.12,.7,3,.05,0x6b3d10);for(const d of [-1,1]){box(mt,f,d*2.75,0,top+.6,.3,2,1,tin);pad(f,d*3,0,1.5,2.2)}mark(f,.4,0,top+2.14,3.4,2,label,'#4b2c0b');return b},
   res(x,y,{rot=0,label='103'}={}){const f=at(x,y,rot);box(pl,f,0,0,top+.3,2,1.25,.5,0x17191b);for(const d of [-1,1]){box(mt,f,d*.95,0,top+.31,.35,1.27,.52,tin);pad(f,d*1.2,0,.9,1.4)}mark(f,0,0,top+.57,1.5,.9,label);return b},
   cap(x,y,{rot=0}={}){const f=at(x,y,rot);box(pl,f,0,0,top+.45,2,1.25,.85,0xb08d62);for(const d of [-1,1]){box(mt,f,d*.95,0,top+.45,.4,1.28,.88,tin);pad(f,d*1.2,0,.9,1.4)}return b},
   coil(x,y,{size=7,label='220'}={}){const f=at(x,y);box(pl,f,0,0,top+1.8,size,size,3.5,0x2b2f33);rod(pl,f,0,0,top+3.6,size*.36,.12,0x3d4348);mark(f,0,0,top+3.7,size*.6,size*.35,label);for(const d of [-1,1])pad(f,d*(size/2+.3),0,1.2,size*.45);return b},
   crystal(x,y,{rot=0,label='8.000'}={}){const f=at(x,y,rot);box(mt,f,0,0,top+1.7,10,3.6,3.2,0xc7cdd1);for(const d of [-1,1]){rod(mt,f,d*5,0,top+1.7,1.8,3.2,0xc7cdd1);pad(f,d*2.4,0,1.4,1.4)}mark(f,0,0,top+3.33,8,2,label,'#3a4146');return b},
   led(x,y,{color=0x35e06b,on=true}={}){const f=at(x,y);box(mt,f,0,0,top+.3,3,1.5,.5,tin);box(on?lit:pl,f,0,0,top+.65,1.7,1.4,.6,color);pad(f,-1.7,0,.9,1.5);pad(f,1.7,0,.9,1.5);return b},
   relay(x,y,{w=15,h=7.4,z=10,rot=0,label='РЕЛЕ 24 В',color=0xe7e9e6}={}){const f=at(x,y,rot);box(pl,f,0,0,top+z/2+.3,w,h,z,color);mark(f,0,0,top+z+.35,w*.86,h*.7,label,'#22303a');for(const u of [-.4,-.13,.13,.4])for(const d of [-1,1])pad(f,u*w,d*h*.34,1.5,1.5,1);return b},
   optron(x,y,o={}){return b.soic(x,y,{n:4,h:4.4,pitch:2.54,z:2,label:'ОПТО',...o})},
   // Винтовые клеммы: корпус, винт со шлицем, приёмное окно со стороны −v, подписи на плате.
   terminal(x,y,n,{pitch=5,depth=8.6,z=10,rot=0,color=0x1f8f58,labels=[],ink='#eef6ee',wires=[]}={}){
    const f=at(x,y,rot),L=n*pitch;box(pl,f,0,0,top+z*.35,L,depth,z*.7,color);box(pl,f,0,depth*.13,top+z*.8,L,depth*.62,z*.4,color);
    for(let i=0;i<n;i++){const u=(i-(n-1)/2)*pitch;
     rod(pl,f,u,depth*.13,top+z+.02,pitch*.39,.12,0x101415);rod(mt,f,u,depth*.13,top+z+.06,pitch*.34,.5,0xc8ced2);box(pl,f,u,depth*.13,top+z+.32,pitch*.56,pitch*.11,.06,0x22282b);
     box(pl,f,u,-depth/2-.02,top+z*.34,pitch*.62,.12,z*.42,0x0c1011);box(mt,f,u,-depth/2-.06,top+z*.2,pitch*.5,.1,z*.12,0xb7bec3);
     if(i)box(pl,f,u-pitch/2,0,top+z*.52,.22,depth+.06,z*.98,0x155f3b);
     pad(f,u,1,2.1,2.1,1);
     if(labels[i]!==undefined){const [tx,ty]=f.p(u,depth/2+pitch*.42);b.text(tx,ty,labels[i],pitch*.52,ink,rot)}
     if(wires[i]){const [ax,ay]=f.p(u,-depth/2+1),[bx,by]=f.p(u,-depth/2-7);b.wire([[ax,ay,top+z*.34],[bx,by,top+z*.34]],wires[i],pitch*.2)}
    }return b},
   // Штыревая колодка в пластиковом кожухе, под плоский шлейф или межплатный стык.
   header(x,y,cols,{rows=2,pitch=2.54,rot=0,shroud=true,color=0x1b1f22,z=8.5}={}){
    const f=at(x,y,rot),L=cols*pitch+(shroud?5:0),D=rows*pitch+(shroud?3.6:0);
    if(shroud){box(pl,f,0,0,top+1,L,D,2,color);for(const d of [-1,1]){box(pl,f,0,d*(D/2-.5),top+z/2,L,1,z,color);box(pl,f,d*(L/2-.5),0,top+z/2,1,D,z,color)}box(pl,f,0,-D/2+.45,top+z-1.5,4.2,1.1,3.2,0x0b0d0e)}
    else box(pl,f,0,0,top+1.25,L,D,2.5,color);
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const u=(i-(cols-1)/2)*pitch,v=(j-(rows-1)/2)*pitch;box(mt,f,u,v,top+z*.46,.64,.64,z*.88,gold);pad(f,u,v,1.6,1.6,1)}return b},
   // Разъём с фишкой: гнездо, вставленная вилка с защёлкой и цветные провода через точки path.
   plug(x,y,n,{pitch=2.5,rot=0,color=0xf1efe4,wires=[],path=null,z=6}={}){
    const f=at(x,y,rot),L=n*pitch+2.4;box(pl,f,0,0,top+z/2,L,5.8,z,color);box(pl,f,0,-.2,top+z+1.6,L-1,4.6,3.4,0xdcd8c8);box(pl,f,0,2.7,top+z+1.2,L*.34,.9,4,0xcfcabb);
    for(let i=0;i<n;i++){const u=(i-(n-1)/2)*pitch,[ax,ay]=f.p(u,-.2);box(mt,f,u,-2.55,top+z+1.7,1,.16,1.5,gold);pad(f,u,0,1.5,1.5,1);
     if(wires.length){const c=wires[i%wires.length],base=[ax,ay,top+z+3],k=(i-(n-1)/2)*1.25;
      b.wire(path?[base,...path.map(([px,py,pz],j)=>[px+(j===path.length-1?k:k*1.3),py,pz])]:[base,[ax,ay,top+z+9]],c,.62)}}
    return b},
   // Гнездо под плоский шлейф FFC.
   ffc(x,y,n,{pitch=1,rot=0}={}){const f=at(x,y,rot),L=n*pitch+4;box(pl,f,0,0,top+1.1,L,4.4,2.1,0xe9e4d2);box(pl,f,0,1.9,top+1.5,L+1,1.1,1.8,0x34302b);for(let i=0;i<n;i++){const u=(i-(n-1)/2)*pitch;box(mt,f,u,-2.6,top+.2,pitch*.4,1.3,.18,tin);pad(f,u,-2.9,pitch*.5,1.5)}return b},
   jumper(x,y,{n=3,on=1,rot=0,color=0x1d62c9,label=''}={}){const f=at(x,y,rot);box(pl,f,0,0,top+1.2,n*2.54,2.54,2.4,0x17191c);for(let i=0;i<n;i++){const u=(i-(n-1)/2)*2.54;box(mt,f,u,0,top+4,.64,.64,7,gold);pad(f,u,0,1.6,1.6,1)}box(pl,f,(on-1-(n-1)/2+.5)*2.54,0,top+5.6,5,2.4,5.6,color);if(label){const [tx,ty]=f.p(0,3.1);b.text(tx,ty,label,1.7,'#e9f2ea',rot)}return b},
   dip(x,y,n=4,{rot=0,on=[],color=0xc9302c}={}){const f=at(x,y,rot),L=n*2.54+1.4;box(pl,f,0,0,top+1.7,L,7,3.2,color);for(let i=0;i<n;i++){const u=(i-(n-1)/2)*2.54;box(pl,f,u,0,top+3.32,1.3,3.8,.06,0x24282b);box(pl,f,u,on[i]?1:-1,top+3.6,1.1,1.5,.7,0xf4f4ef);for(const d of [-1,1])pad(f,u,d*4.3,1,1.3)}return b},
   button(x,y,{size=6,cap=1.8,color=0x24292d}={}){const f=at(x,y);box(pl,f,0,0,top+1.6,size,size,3,0x1a1d20);box(mt,f,0,0,top+3.2,size*.94,size*.94,.3,0xbfc6ca);rod(pl,f,0,0,top+4.3,cap,2.2,color);for(const u of [-1,1])for(const v of [-1,1])pad(f,u*(size/2+.6),v*size*.32,1.4,1);return b},
   screw(x,y,{r=2.6,z=1.5}={}){const f=at(x,y);rod(mt,f,0,0,top+z/2,r,z,0xc9cfd3);for(const a of [0,90])box(pl,at(x,y,45+a),0,0,top+z+.02,r*1.3,.5,.06,0x2b3135);pads.push([x,y,r*2.9,r*2.9,0,2]);return b},
   post(x,y,{r=2.8,h=10,below=true}={}){const f=at(x,y);put(mt,hexa,f,0,0,(below?-1:1)*(top+h/2),r,r,h,0xd2b25c);return b},
   box(x,y,sx,sy,sz,color,{rot=0,z=top,metal:m=false,label='',ink}={}){const f=at(x,y,rot);box(m?mt:pl,f,0,0,z+sz/2,sx,sy,sz,color);if(label)mark(f,0,0,z+sz+.04,sx*.86,sy*.7,label,ink);return b},
   cyl(x,y,rad,hh,color,{z=top,metal:m=false}={}){rod(m?mt:pl,at(x,y),0,0,z+hh/2,rad,hh,color);return b},
   wire(points,color=0xd13b2e,rad=.7){cables.push([points,color,rad]);return b},
   ribbon(points,width=12,color=0x9aa3a8,n=10){for(let i=0;i<n;i++){const k=(i-(n-1)/2)*width/n;cables.push([points.map(([x,y,z])=>[x+k,y,z]),i?color:0xc23a31,width/n*.47])}return b},
   // Россыпь мелочи вокруг главных деталей: конденсаторы и резисторы там, где свободно.
   fill(count=24){
    const lim=pads.map(p=>[p[0],p[1]]).concat(chips.map(c=>[c.x,c.y]));let made=0;
    for(let k=0;k<count*40&&made<count;k++){
     const x=(R()-.5)*(W-8),y=(R()-.5)*(H-8);if(r&&Math.hypot(x,y)>r-5)continue;
     if(lim.some(([a,c])=>Math.hypot(a-x,c-y)<4.2)||chips.some(c=>Math.abs(c.x-x)<Math.max(c.w,c.h)*.75+2&&Math.abs(c.y-y)<Math.max(c.w,c.h)*.75+2)||holes.some(([a,c,q])=>Math.hypot(a-x,c-y)<q+3))continue;
     const rot=R()<.5?0:90;R()<.5?b.res(x,y,{rot,label:['103','472','101','220','331'][R()*5|0]}):b.cap(x,y,{rot});lim.push([x,y]);made++}
    return b},
   // Готовая группа. shape(Shape) позволяет вырезать нестандартный контур.
   build(){
    const g=new T.Group();g.name=name;if(chips.length)g.userData.chips=chips;
    let sh=outline;if(!sh){sh=new T.Shape();if(r)sh.absarc(0,0,r,0,2*pi);else{const q=1.6;sh.moveTo(-w/2+q,-h/2);sh.lineTo(w/2-q,-h/2);sh.quadraticCurveTo(w/2,-h/2,w/2,-h/2+q);sh.lineTo(w/2,h/2-q);sh.quadraticCurveTo(w/2,h/2,w/2-q,h/2);sh.lineTo(-w/2+q,h/2);sh.quadraticCurveTo(-w/2,h/2,-w/2,h/2-q);sh.lineTo(-w/2,-h/2+q);sh.quadraticCurveTo(-w/2,-h/2,-w/2+q,-h/2)}}
    for(const [x,y,q] of holes){const p=new T.Path();p.absarc(x,y,q,0,2*pi,true);sh.holes.push(p)}
    const pg=new T.ExtrudeGeometry(sh,{depth:t,bevelEnabled:false,curveSegments:48});pg.translate(0,0,-t/2);
    // Текстура лицевой стороны: полигон, дорожки 45°, площадки, шёлк.
    const scale=Math.min(px,1536/Math.max(W,H)),cv=document.createElement('canvas');cv.width=Math.ceil(W*scale);cv.height=Math.ceil(H*scale);
    const c=cv.getContext('2d');c.fillStyle=shades[0];c.fillRect(0,0,cv.width,cv.height);
    c.setTransform(scale,0,0,-scale,cv.width/2,cv.height/2);
    c.strokeStyle=shades[1];c.lineCap=c.lineJoin='round';
    const ends=pads.filter(p=>p[5]!==2);
    for(let i=0;i<traces&&ends.length>1;i++){
     const a=ends[R()*ends.length|0],near=ends.filter(p=>p!==a&&Math.hypot(p[0]-a[0],p[1]-a[1])<Math.max(W,H)*.45),e=near[R()*near.length|0];if(!e)continue;
     const dx=e[0]-a[0],dy=e[1]-a[1],d=Math.min(Math.abs(dx),Math.abs(dy)),sx=Math.sign(dx),sy=Math.sign(dy);
     c.lineWidth=R()<.18?.9:.32;c.beginPath();c.moveTo(a[0],a[1]);
     if(R()<.5)c.lineTo(a[0]+sx*d,a[1]+sy*d);else c.lineTo(e[0]-sx*d,e[1]-sy*d);
     c.lineTo(e[0],e[1]);c.stroke();if(R()<.5)vias.push([a[0]+sx*d,a[1]+sy*d]);
    }
    for(const [x,y] of vias){c.fillStyle='#c6a95a';c.beginPath();c.arc(x,y,.55,0,7);c.fill();c.fillStyle='#0c1512';c.beginPath();c.arc(x,y,.25,0,7);c.fill()}
    for(const [x,y,a,q,rot,kind] of pads){c.save();c.translate(x,y);c.rotate(rot*pi/180);c.fillStyle=kind===2?shades[2]:kind?'#d8b659':'#c9ced0';
     if(kind){c.beginPath();c.arc(0,0,a/2,0,7);c.fill()}else c.fillRect(-a/2,-q/2,a,q);c.restore()}
    const write=(x,y,s,size,ink,rot,max)=>{c.save();c.translate(x,y);c.rotate(rot*pi/180);c.scale(1/scale,-1/scale);c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';c.font='600 '+size*scale+'px Arial,sans-serif';c.fillText(s,0,0,max&&max*scale);c.restore()};
    c.strokeStyle='#e4ece6';c.lineWidth=.22;
    for(const q of chips){c.save();c.translate(q.x,q.y);c.rotate(q.rot*pi/180);if(q.w>5)c.strokeRect(-q.w*.62,-q.h*.78,q.w*1.24,q.h*1.56);c.restore()}
    for(const q of texts)write(...q);
    const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;map.repeat.set(1/W,1/H);map.offset.set(.5,.5);
    const face=new T.MeshStandardMaterial({map,roughness:.72,metalness:0,envMapIntensity:.45}),edge=new T.MeshStandardMaterial({color:shades[2],roughness:.6});
    const pcb=new T.Mesh(pg,[face,edge]);g.add(pcb);
    if(pl.length)g.add(merge(pl,plastic));if(mt.length)g.add(merge(mt,metal));if(lit.length)g.add(merge(lit,lamps));
    if(cables.length)g.add(merge(cables.map(([p,k,q])=>[new T.TubeGeometry(new T.CatmullRomCurve3(p.map(v=>new T.Vector3(...v)),false,'centripetal'),Math.max(2,p.length*7),q,8),new T.Matrix4(),C(k)]),plastic));
    // Маркировка корпусов: общий атлас, отдельный прозрачный слой над крышками.
    const list=chips.filter(q=>q.lines.join(''));
    if(list.length){
     const n=Math.ceil(Math.sqrt(list.length)),A=1024,cell=A/n,at=document.createElement('canvas');at.width=at.height=A;const x=at.getContext('2d');x.textAlign='center';x.textBaseline='middle';
     const P=[],U=[],I=[];
     list.forEach((q,i)=>{const cx=i%n*cell,cy=(i/n|0)*cell,k=Math.min(cell*.94/q.w,cell*.94/q.h),dw=q.w*k,dh=q.h*k,m=q.lines.length;
      x.fillStyle=q.ink;const long=Math.max(...q.lines.map(s=>String(s).length)),fs=Math.min(dh/m*.86,dw/long*1.6);x.font='600 '+fs+'px Arial,sans-serif';
      q.lines.forEach((s,j)=>x.fillText(s,cx+cell/2,cy+cell/2+(j-(m-1)/2)*fs*1.12,dw));
      const a=q.rot*pi/180,co=Math.cos(a),si=Math.sin(a),o=P.length/3;
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const lx=u*q.w/2,ly=v*q.h/2;P.push(q.x+lx*co-ly*si,q.y+lx*si+ly*co,q.z);U.push((cx+cell/2+u*dw/2)/A,1-(cy+cell/2-v*dh/2)/A)}
      I.push(o,o+1,o+2,o,o+2,o+3)});
     const mg=new T.BufferGeometry();mg.setAttribute('position',new T.Float32BufferAttribute(P,3));mg.setAttribute('uv',new T.Float32BufferAttribute(U,2));mg.setIndex(I);mg.computeVertexNormals();
     const mm=new T.CanvasTexture(at);mm.colorSpace=T.SRGBColorSpace;mm.anisotropy=8;
     const lay=new T.Mesh(mg,new T.MeshBasicMaterial({map:mm,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));lay.userData.marks=true;g.add(lay);
    }
    return g}
  };
  return b;
 }
 Object.assign(MachineKit,{lamp,viewBar,basis,tween,glide,hand,guard,twice,sharp,board});
})();
