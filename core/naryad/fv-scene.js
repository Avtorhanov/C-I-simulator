/*
 * Наряд: 3D-комплекс 10-FV-104 (клапан с ручным дублёром), вид только снаружи. Договор тот же, что у NaryadScene (docs/naryad.md).
 * Геометрия — buildManual из core/komoto/view3d.js (makeKomoto3D с job:'fv'), здесь камера, касания, анимации и щупы.
 * Миллиметры, y вверх, лицевая сторона +z. Состояние только читается из job.view, решений сцена не принимает.
 * Двойное касание вентиля и штурвала приходит в onPick с act и arg: вентиль переключается, штурвал идёт на деление, 25 % хода.
 * Положение дублёра видно у штурвала, пока он выбран, и бледно — пока идёт (core/komoto/wheelhint.js).
 * Крышку БКВ двойное касание снимает и ставит (act bkv.open, bkv.close), под ней точки замера bkv.1 и bkv.2.
 * Условно: число оборотов винтов крышек, снятая крышка БКВ висит справа от блока, крышка на тросике под прибором, разрыв петли 4–20 мА на жиле IN+.
 */
window.NaryadFvScene=(()=>{
'use strict';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k;
const soft=u=>{u=clamp(u);return Math.min(1,u*u*u*(u*(6*u-15)+10))},S=(t,a,b)=>soft((t-a)/(b-a));
const PI=Math.PI;

function create(canvas,{onPick,onReady}={}){
 const st=makeKomoto3D(canvas,{job:'fv'}),{T,renderer,scene,camera,manual:rig3,kit:K}=st,{G,mat:C}=K,B=rig3.bits,root=rig3.root,P=rig3.pos,{LOW,UP}=B;
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Y=V(0,1),calm=matchMedia('(prefers-reduced-motion:reduce)');
 let dirty=true,view=null;
 scene.environmentIntensity=1.3;scene.add(new T.HemisphereLight(0xdfeaf5,0x4a4640,.55));
 // Вид снаружи: потоки внутри трубок убраны, сечений нет. Остаются облачка воздуха у выхлопов.
 {
  const puff=new Set(Object.values(B.vents).map(v=>v.im)),gone=[];
  root.traverse(o=>{
   if(o.isInstancedMesh&&!puff.has(o)||o.userData.flow)gone.push(o);
   delete o.userData.section;delete o.userData.wall;
   if(o.isMesh&&!Array.isArray(o.material)&&o.material.clippingPlanes)o.material=K.noCut(o.material);
  });
  for(const o of gone)o.removeFromParent();
 }
 root.updateMatrixWorld(true);

 // ---------- позиционер: винты крышки, жила IN+, клеммы ----------
 const anchor=(p,at)=>{const o=new T.Object3D();o.position.set(...at);p.add(o);return o};
 const plus=anchor(P.board,P.spots.plus),minus=anchor(P.board,P.spots.minus),screwZ0=P.screws.map(s=>s.position.z);
 // Для замера тока жилу IN+ вынимают из клеммы, щупы встают в разрыв.
 const wire=P.core.children[0],line=wire.userData.curve.points.map(p=>p.clone()),tip=K.live(K.group(P.core)),end=anchor(tip,[0,5,0]);
 K.mesh(tip,new T.CylinderGeometry(.8,.8,7,12),C.bright,0,2.5,0);
 const slack={loose:0,want:0,move(q){const l=line.map(p=>p.clone());l[0].add(V(-13*q,-3*q,24*q));l[1].add(V(-7*q,-2*q,14*q));
  const c=new T.CatmullRomCurve3(l);wire.geometry.dispose();wire.geometry=new T.TubeGeometry(c,48,1.2,10);tip.visible=q>.02;tip.position.copy(l[0]);tip.quaternion.setFromUnitVectors(Y,c.getTangentAt(0).negate())}};
 slack.move(0);

 // ---------- дорожки: состояние детали 0…1 ----------
 const tracks={};
 const track=(name,dur,state)=>tracks[name]={name,dur,state,u:0,from:0,to:0,t:0,on:false,held:undefined,wait:0};
 track('air',.7,v=>+(v.pending?.includes('air.toggle')?tracks.air.to:v.air>.5));
 for(let i=0;i<4;i++)track('screw'+i,1.15,v=>+!!v.screws?.[i]);
 track('cover',1.7,v=>+!!v.open?.cover);track('bkv',2.6,v=>+!!v.open?.bkv);
 function start(tr,to,dur=tr.dur){Object.assign(tr,{from:tr.u,to,t:0,len:dur,on:true})}
 function advance(dt){let on=false;for(const n in tracks){const tr=tracks[n];if(!tr.on)continue;on=true;tr.t+=dt;const k=clamp(tr.t/tr.len);tr.u=k>=1?tr.to:lerp(tr.from,tr.to,n==='bkv'?k:soft(k));if(k>=1)tr.on=false}return on}
 // Состояние сменилось без анимации: деталь сама приходит на место.
 function settle(first,dt){
  for(const n in tracks){const tr=tracks[n],want=tr.state(view);if(tr.on||busy.some(b=>b.name===n))continue;
   if(tr.held!==undefined&&want!==tr.held)tr.held=undefined;
   if(want===tr.u||tr.held!==undefined){tr.wait=0;continue}
   if(first||calm.matches){tr.u=want;dirty=true;continue}
   if((tr.wait+=dt)>.35){tr.wait=0;start(tr,want);dirty=true}}
 }
 const queue=[],busy=[];
 function plan(a){
  const m=/^screw\.(out|in)\.(\d)$/.exec(a);if(m)return ['screw'+m[2],+(m[1]==='out')];
  return {'cover.off':['cover',1],'cover.on':['cover',0],'bkv.open':['bkv',1],'bkv.close':['bkv',0],'air.on':['air',1],'air.off':['air',0]}[a];
 }
 const play=anim=>new Promise(done=>{queue.push({anim,done});dirty=true;pump()});
 function pump(){
  while(queue.length){
   const q=queue[0],goal=plan(q.anim),turns=/^screw/.test(q.anim);
   if(busy.length&&!(turns&&busy.every(b=>/^screw/.test(b.anim)&&b.name!==goal?.[0])))return;
   queue.shift();if(!goal){q.done();continue}
   const [name,to]=goal,tr=tracks[name];busy.push({...q,name,to});probe(null);
   if(calm.matches){tr.u=to;tr.on=false}else if(tr.u!==to)start(tr,to);
   if(!turns)frame();
  }
 }
 function finish(){
  let settled=false;
  for(let i=busy.length;i--;){const b=busy[i],tr=tracks[b.name];if(tr.on)continue;busy.splice(i,1);settled||=!/^screw/.test(b.anim);
   const want=view?tr.state(view):b.to;tr.held=want!==tr.u?want:undefined;tr.wait=0;b.done()}
  if(queue.length&&!busy.length)pump();else if(settled&&!busy.length&&!touched&&!probing)frame();
 }

 // ---------- камера: кадр узла, перелёты, поля под шапкой и листом ----------
 const FOV=29,now={node:null,x:0,y:330,z:0,az:.2,el:.13,ld:8,ro:0},inset={top:0,bottom:0},drift={top:0,bottom:0};
 const glide=MachineKit.glide(1.15);let hop=0,home=null,touched=false,W=0,H=0;
 const cube=(x1,y1,z1,x2,y2,z2)=>new T.Box3(V(x1,y1,z1),V(x2,y2,z2));
 const mm=(...l)=>{const b=new T.Box3();for(const o of l)b.expandByObject(o);b.min.multiplyScalar(1000);b.max.multiplyScalar(1000);return b};
 const size={act:cube(-125,420+UP,-125,125,600+UP,125),valve:cube(-195,-90,-90,195,165,90),wheel:mm(B.wheel,B.dub),fr:mm(B.frG),air:mm(B.tapG).expandByScalar(16),pos:mm(B.posG),bkv:mm(B.bkvG),stem:cube(-112,180,-60,75,330,80)};
 const goal=n=>busy.find(b=>b.name===n)?.to;
 const boxOpen=()=>goal('bkv')!==undefined?goal('bkv')>0:tracks.bkv.u>.5;
 function shot(node){
  const wide=boxOpen()?345:246;// снятая крышка БКВ висит справа
  switch(node){
   case 'air':return [size.air,-.35,.4,1.2];case 'fr':return [size.fr,-.25,.12];case 'wheel':return [size.wheel,.3,.34];
   case 'act':return [size.act,.3,.2];case 'valve':return [size.valve,.35,.2];case 'stem':return [size.stem,-.12,.08];
   case 'panel':return [cube(-6,226-LOW,92,146,318-LOW,112),0,.12,1.06];
   case 'bkv':return boxOpen()?[cube(8,292,100,132,416,114),.08,.3,1.06]:[size.bkv,-.2,.12];
   case 'pos':return tracks.cover.u>.5||goal('cover')>0?[cube(-42,120-LOW,70,150,322-LOW,112),-.08,.18]:[cube(-56,214-LOW,70,176,330-LOW,124),-.2,.2];
  }
  return W<H-inset.top-inset.bottom?[[cube(-150,-85,-110,150,300,110),cube(-335,225,60,wide,430,110),cube(-125,430,-125,125,745+UP,125)],.2,.13,1.04]:[cube(-330,-90,-120,wide,745+UP,125),.2,.13];
 }
 const cam={r:V(),u:V(),f:V()},half=Math.tan(FOV*PI/360);
 function basis(az,el){cam.f.set(Math.cos(el)*Math.sin(az),Math.sin(el),Math.cos(el)*Math.cos(az));cam.r.set(Math.cos(az),0,-Math.sin(az));cam.u.crossVectors(cam.f,cam.r)}
 // Расстояние и центр, при которых коробки целиком входят в свободную часть экрана.
 function fit([box,az,el,pad=1.1]){
  basis(az,el);const free=Math.max(.35,(H-inset.top-inset.bottom)/H),kx=half*W/H/pad,ky=half*free/pad,list=[box].flat(),c=list.reduce((a,b)=>a.union(b),new T.Box3()).getCenter(V()),pts=[];
  for(const b of list)for(let i=0;i<8;i++){const p=V(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).sub(c);pts.push([p.dot(cam.r),p.dot(cam.u),p.dot(cam.f)])}
  let d=0,ox=0,oy=0;
  for(let n=0;n<4;n++){d=0;for(const [x,y,z] of pts)d=Math.max(d,z+Math.abs(x-ox)/kx,z+Math.abs(y-oy)/ky);
   const xs=pts.map(p=>(p[0]-ox)/(d-p[2])),ys=pts.map(p=>(p[1]-oy)/(d-p[2]));ox+=(Math.min(...xs)+Math.max(...xs))/2*d;oy+=(Math.min(...ys)+Math.max(...ys))/2*d}
  c.addScaledVector(cam.r,ox).addScaledVector(cam.u,oy);return {x:c.x,y:c.y,z:c.z,az,el,ld:Math.log(d),ro:0};
 }
 let waiting=[];const arrive=()=>{const l=waiting;waiting=[];l.forEach(f=>f())};
 function go(to,instant){
  home=to;touched=false;hand.stop();
  if(instant||calm.matches||!W){glide.stop();Object.assign(now,to);hop=0;arrive()}
  else{const far=Math.hypot(to.x-now.x,to.y-now.y,to.z-now.z)/Math.exp((to.ld+now.ld)/2);hop=.55*clamp(far-.25,0,1.2);
   if(far<1e-4&&Math.abs(to.ld-now.ld)+Math.abs(to.az-now.az)+Math.abs(to.el-now.el)<1e-4)arrive();else glide.start({...now,k:0},{...to,k:1})}
  dirty=true;
 }
 function frame(instant){if(W&&!probing)go(fit(shot(now.node)),instant)}
 // Лист снизу растёт от первого касания: кадр ждёт полсекунды, чтобы винт не ушёл из-под пальца до второго.
 let pending=null,tapped=-1e9;
 function margins(quiet){
  const o=pending;pending=null;let f=false;if(o)for(const k of ['top','bottom'])if(o[k]!==undefined&&o[k]!==inset[k]){inset[k]=o[k];f=true}
  if(!f)return;dirty=true;if(!quiet&&!touched&&!probing)frame(!ready);
 }
 function focus(node,{instant}={}){
  margins(true);now.node=node||null;return new Promise(r=>{waiting.push(r);if(!W)return;if(probing)probe(null);frame(instant)});
 }
 const hand=MachineKit.hand(canvas,{grab(){glide.stop();arrive()},
  rig:{camera,unit:.001,root:()=>root,base:()=>1,whole:()=>Math.exp(home?.ld??8)/1000,mid:()=>home,span:()=>Math.max(.6,Math.exp(home?.ld??8)/1000*.6),
   low:-1.25,high:1.5,skew:()=>(inset.top-inset.bottom)/2,home(){glide.stop();if(home){const {node}=now;Object.assign(now,home,{node})}touched=false},
   get:()=>({az:now.az,el:now.el,ro:now.ro,zoom:1000/Math.exp(now.ld),x:now.x,y:now.y,z:now.z}),
   set(p){now.az=p.az;now.el=p.el;now.ro=p.ro;now.ld=Math.log(1000/p.zoom);now.x=p.x;now.y=p.y;now.z=p.z;touched=true;dirty=true}}});
 const tools=MachineKit.viewBar(hand);canvas.parentElement.append(tools,tools.note);

 // ---------- щупы ----------
 const probes=[0,1].map(i=>{
  const g=K.live(K.group(root)),skin=new T.MeshStandardMaterial({color:i?0x15181b:0xc41f1a,roughness:.48}),cord=new T.MeshStandardMaterial({color:i?0x23282c:0x8e1512,roughness:.7});
  K.mesh(g,G.lathe([[0,0],[.35,.8],[.75,2.6],[.75,17],[0,17]],20),C.bright);
  K.mesh(g,G.lathe([[0,14],[1.35,14],[2,27],[3.1,33],[5.4,33],[6,34],[5.2,36],[3.8,36.6],[4.1,74],[4.2,104],[2.4,110],[1.8,126],[0,126]],28,{crease:25}),skin);K.bake(g);
  g.scale.setScalar(.72);g.visible=false;const w=new T.Mesh(new T.BufferGeometry(),cord);w.visible=false;root.add(w);return {g,wire:w};
 });
 let probing=null,flight=null,meterMode=null;
 // Контакт «Закрыто» — клеммы 2 и 3, «Открыто» — 5 и 6.
 const pins=B.bkv.pins.map(p=>anchor(B.bkvG,p)),pair=k=>[pins[3*k-2],pins[3*k-1]];
 const local=o=>root.worldToLocal(o.getWorldPosition(V()));
 function probe(point,{mode}={}){
  if(!point&&!probing&&!flight)return Promise.resolve();
  if(point&&!/^(pos\.loop|bkv\.[12])$/.test(point))return Promise.resolve(false);
  if(point&&probing===point&&(mode===undefined||mode===meterMode))return flight?flight.wait:Promise.resolve();
  probing=point||null;meterMode=mode;flight?.done();dirty=true;
  let done;const wait=new Promise(r=>done=r);
  if(point){
   const box=/^bkv\.(\d)/.exec(point),cut=!box&&mode==='mA';slack.want=+cut;slack.move(+cut);root.updateMatrixWorld(true);
   const ends=(box?pair(+box[1]):[cut?end:plus,cut?plus:minus]).map(local),dirs=box?[V(-.45,-.5,1).normalize(),V(.3,-.62,1).normalize()]:[V(-.6,.5,.9).normalize(),V(-.5,-.55,1).normalize()];slack.move(soft(slack.loose));
   probes.forEach((l,i)=>{const e=ends[i],q=new T.Quaternion().setFromUnitVectors(Y,dirs[i]),on=l.g.visible,hover=e.clone().addScaledVector(dirs[i],26);
    const from=on?l.g.position.clone():e.clone().add(V(i?-60:-110,-150,150));
    l.path=new T.CatmullRomCurve3([from,on?from.clone().add(V(0,0,20)):from.clone().lerp(hover,.4).add(V(0,0,40)),hover,e],false,'centripetal');l.q0=on?l.g.quaternion.clone():q.clone();l.q1=q;
    l.exit=e.clone().add(V(i?-150:-210,-560,190))});
   const m=ends[0].clone().add(ends[1]).multiplyScalar(.5);go(fit(box?[cube(m.x-42,m.y-46,m.z-4,m.x+42,m.y+22,m.z+4),.05,.12,1.02]:[cube(m.x-34,m.y-40,m.z-4,m.x+60,m.y+34,m.z+4),-.1,.22,1.02]));
   flight={t:0,len:1.35,wait,done};
  }else{
   slack.want=0;probes.forEach(l=>{const p=l.g.position.clone(),d=Y.clone().applyQuaternion(l.g.quaternion);l.path=new T.CatmullRomCurve3([p,p.clone().addScaledVector(d,34),p.clone().addScaledVector(d,150).add(V(0,-190,40))],false,'centripetal');l.q0=l.q1=l.g.quaternion.clone()});
   flight={t:0,len:.7,wait,done,out:true};frame();
  }
  if(calm.matches){flight.t=flight.len;slack.loose=slack.want;slack.move(slack.loose)}
  return wait;
 }
 function fly(dt){
  let on=false;
  if(slack.loose!==slack.want){const d=slack.want-slack.loose;slack.loose=Math.abs(d)<dt/.5?slack.want:slack.loose+Math.sign(d)*dt/.5;slack.move(soft(slack.loose));on=true}
  if(!flight)return on;
  flight.t+=dt;const u=clamp(flight.t/flight.len);
  for(const [i,l] of probes.entries()){
   const k=flight.out?soft(u):S(u,.1*i,.9+.1*i);l.path.getPointAt(k,l.g.position);l.g.quaternion.copy(l.q0).slerp(l.q1,S(k,0,.6));l.g.visible=l.wire.visible=!(flight.out&&u>=1);
   const d=Y.clone().applyQuaternion(l.g.quaternion),e=l.g.position.clone().addScaledVector(d,125*.72);
   l.wire.geometry.dispose();l.wire.geometry=new T.TubeGeometry(new T.CubicBezierCurve3(e,e.clone().addScaledVector(d,110),l.exit.clone().add(V(0,320,0)),l.exit),80,1.55,8);
  }
  if(u>=1){const f=flight;flight=null;f.done(true)}
  return true;
 }

 // ---------- касания ----------
 const R=22,ray=new T.Raycaster();
 const where=[[B.tapG,'air'],[B.frG,'fr'],[B.frFoot,'fr'],[B.posG,'pos'],[B.foot,'pos'],[B.arm,'pos'],[B.bkvG,'bkv'],[B.linkG,'bkv'],[B.wheel,'wheel'],[B.dub,'wheel'],[B.head,'act'],[B.drive,'stem'],[B.base,'valve']];
 const under=(o,g)=>{for(;o;o=o.parent)if(o===g)return true;return false},seen=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true};
 const px=o=>{const p=o.getWorldPosition(V()).project(camera);return {x:(p.x+1)*W/2,y:(1-p.y)*H/2,visible:p.z<1&&Math.abs(p.x)<=1&&Math.abs(p.y)<=1}};
 function at(x,y){
  ray.setFromCamera({x:2*x/W-1,y:1-2*y/H},camera);
  for(const h of ray.intersectObject(root,true)){
   const o=h.object,m=o.material;if(!o.isMesh||o.isInstancedMesh||m.transparent&&!m.map||!seen(o)||probes.some(l=>o===l.wire||under(o,l.g)))continue;
   const w=where.find(([g])=>under(o,g));if(!w)return null;// труба или кабель закрывает то, что за ней
   return {node:w[1],part:w[1]==='pos'?part(o,h.point):w[1]==='bkv'?inBox(o,h.point):'body'};
  }
  return null;
 }
 // Плата, клеммы и экран различаются местом касания.
 function part(o,point){
  if(under(o,P.cover))return 'cover';if(!under(o,B.posG)||tracks.cover.u<.5)return 'body';
  const q=B.posG.worldToLocal(point.clone());if(q.z<34)return 'body';
  return q.x<-44&&q.y<14?'term':q.x>8?'lcd':'body';
 }
 function inBox(o,point){
  if(B.bkv.lid.some(l=>under(o,l)))return 'cover';if(!under(o,B.bkvG)||tracks.bkv.u<.5)return 'body';
  const q=B.bkvG.worldToLocal(point.clone());return q.y>12&&q.z<-18&&Math.hypot(q.x,q.z)<52?'term':'body';
 }
 // Палец шире детали: сначала винты открытого узла, потом точка под пальцем, потом кольцо вокруг неё. Небольшой узел важнее привода.
 function pick(x,y){
  if(now.node==='pos'&&tracks.cover.u<.01){let best=null,near=R;P.screws.forEach((s,i)=>{const p=px(s),d=Math.hypot(p.x-x,p.y-y);if(d<near){best=i;near=d}});if(best!=null)return {node:'pos',part:'screw'+best}}
  const big=h=>['act','valve','stem'].includes(h.node),mid=at(x,y);if(mid&&!big(mid))return mid;
  let any=mid;
  for(const [r,n] of [[9,6],[18,8]])for(let i=0;i<n;i++){const a=2*PI*i/n+r,h=at(x+r*Math.cos(a),y+r*Math.sin(a));if(!h)continue;if(!big(h)&&(!mid||r<16))return h;any??=h}
  return any;
 }
 // Короткая подсветка выбранного.
 let lit=null;const LIT=new T.Color(0x2f8fff);
 function flash(hit){
  dim();const list=hit.node==='pos'?/^screw/.test(hit.part)?[P.screws[+hit.part.slice(5)]]:hit.part==='cover'?[P.cover]:[]:hit.node==='bkv'&&hit.part!=='body'?hit.part==='cover'?B.bkv.lid:[]:hit.node==='wheel'?[B.wheel]:where.filter(w=>w[1]===hit.node).map(w=>w[0]);
  const mats=new Map(),swap=[];
  for(const g of list)g.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||Array.isArray(m.material)||!m.material.emissive||m.material.transparent)return;if(!mats.has(m.material)){const k=m.material.clone();k.userData.e=m.material.emissive.clone();mats.set(m.material,k)}swap.push([m,m.material]);m.material=mats.get(m.material)});
  lit={t:0,mats,swap};dirty=true;
 }
 function dim(){if(!lit)return;for(const [m,was] of lit.swap)m.material=was;for(const k of lit.mats.values())k.dispose();lit=null}
 function glow(dt){if(!lit)return false;lit.t+=dt;const k=.3*Math.min(1,lit.t/.09)*(1-S(lit.t,.2,1));if(lit.t>1){dim();return true}for(const m of lit.mats.values())m.emissive.copy(m.userData.e).lerp(LIT,k);return true}
 let down=null,last=null;
 const hint=WheelHint({canvas,camera:()=>camera,wheel:()=>B.wheel,value:()=>view&&!probing?view.wheel:null,chosen:()=>now.node==='wheel'});
 canvas.addEventListener('pointerdown',e=>{down=e.button||e.isPrimary===false?null:{x:e.clientX,y:e.clientY,t:e.timeStamp}});
 canvas.addEventListener('pointermove',e=>{if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>9)down=null});
 canvas.addEventListener('pointercancel',()=>{down=null});
 canvas.addEventListener('pointerup',e=>{
  const d=down;down=null;if(!d||e.timeStamp-d.t>450||!W||!view)return;tapped=performance.now();
  const b=canvas.getBoundingClientRect(),x=d.x-b.left;scene.updateMatrixWorld();
  const twice=last&&e.timeStamp-last.t<450&&Math.hypot(d.x-last.x,d.y-last.y)<28,h=pick(x,d.y-b.top),key=h?h.node+h.part:'';
  if(twice&&last.wheel){
   const hit={node:'wheel',part:'body'};last=null;flash(hit);onPick?.({...hit,kind:'double',act:'wheel.turn',arg:{turn:true}});
   // Второе касание остановило перелёт к штурвалу: продолжаем.
   if(!touched)frame();return;
  }
  if(twice&&h&&(/^screw/.test(h.part)||last.near===h.node&&(h.node==='air'||h.node==='bkv'&&h.part==='cover'))){
   last=null;flash(h);
   onPick?.({...h,kind:'double',...(h.node==='air'?{act:'air.toggle'}:h.node==='bkv'?{act:tracks.bkv.u>.5?'bkv.close':'bkv.open'}:{})});
   return;
  }
  if(twice&&h&&last.key===key){last=null;return}
  // near — узел, у которого камера стояла до касания: первое двойное касание вентиля издали только подходит.
  last={x:d.x,y:d.y,t:e.timeStamp,key,near:now.node,wheel:h?.node==='wheel'};
  if(h){flash(h);onPick?.({...h,kind:'tap'})}else onPick?.({node:null,part:null,kind:'tap'});
 });

 // ---------- кадр ----------
 let screen,screenKey='',old=null,clock=0,tail=0,ready=false,lastKey='';const sharp=MachineKit.sharp();
 const keyOf=v=>[v.x.toFixed(4),v.pSup.toFixed(2),v.p.toFixed(2),v.set.toFixed(1),v.wheel.toFixed(3)].join();
 function render(v){
  if(!v)return;view=v;
  const t=performance.now(),dt=clock?Math.min(.1,(t-clock)/1000):0;clock=t;
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  if(w!==W||h!==H){const first=!W;W=w;H=h;if(first||!touched)frame(true);dirty=true}
  for(const k of ['top','bottom'])if(drift[k]!==inset[k]){drift[k]=calm.matches||!ready?inset[k]:drift[k]+(inset[k]-drift[k])*(1-Math.exp(-dt/.12));if(Math.abs(drift[k]-inset[k])<.5)drift[k]=inset[k];dirty=true}
  if(pending&&t-tapped>500)margins();
  settle(!ready,dt);
  if(advance(dt))dirty=true;if(hand.step())dirty=true;
  const step=glide.step();if(step){const {k,...q}=step;Object.assign(now,q);now.ld+=hop*Math.sin(PI*k);dirty=true;if(!glide.active)arrive()}
  if(fly(dt))dirty=true;if(glow(dt))dirty=true;
  if(sharp.step(hand.held||hand.moving||glide.active||busy.length>0,Math.min(2,1250/Math.max(w,h))))dirty=true;
  const sim=old===null||v.t<old?0:Math.min(.25,v.t-old);old=v.t;
  // Выхлоп и доворот рукояток рисуются ещё немного после последнего изменения.
  const o=v.o,key=keyOf(v),blow=o.qPos<-.03||o.qRelief>.03;if(key!==lastKey||blow){lastKey=key;tail=1.2;dirty=true}else if(tail>0){tail-=dt;dirty=true}
  if(st.stale)dirty=true;// подгрузился рисунок платы, рукоятка ещё доворачивается
  if(!dirty){finish();hint.tick();return}
  dirty=false;
  const ratio=sharp.ratio;if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(Math.floor(w*ratio),Math.floor(h*ratio),false);
  P.screws.forEach((s,i)=>{const u=tracks['screw'+i].u;s.position.z=screwZ0[i]+6*u;s.rotation.z=2*PI*4*u});
  const lcd=screen!==undefined?screen:o.powered?{what:'PV',value:(100*v.x).toFixed(1),unit:'%',text:'MAIN LIN'}:null;
  rig3.move({x:v.x,p:v.p,pSup:v.pSup,air:tracks.air.u,wheel:v.wheel,lift:v.lift,set:v.set,screen:lcd,cover:tracks.cover.u,bkvLid:tracks.bkv.u},{o:{qFr:o.qFr,qRelief:o.qRelief,qPos:o.qPos,qLeak:0}},0,sim);
  const d=Math.exp(now.ld)/1000;camera.aspect=w/h;hand.aim(now.x/1000,now.y/1000,now.z/1000,d);
  camera.setViewOffset(w,h,0,(drift.bottom-drift.top)/2,w,h);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  renderer.render(scene,camera);finish();hint.tick();
  if(!ready){ready=true;onReady?.()}
 }
 renderer.localClippingEnabled=false;
 MachineKit.guard(canvas,{renderer,scene,light:'night',redraw(){dirty=true}});
 return {render,focus,play,probe,
  inset(o={}){pending={...pending,...o};if(performance.now()-tapped>500)margins()},
  get current(){return now.node},get busy(){return busy.length>0||queue.length>0},
  anchor(name){
   const c=/^bkv\.([12])$/.exec(name);if(c){const [a,b]=pair(+c[1]).map(px);return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,visible:a.visible&&b.visible}}
   if(name==='pos.loop'){const a=px(meterMode==='mA'?end:plus),b=px(meterMode==='mA'?plus:minus);return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,visible:a.visible&&b.visible}}
   const m=/^screw([0-3])$/.exec(name);if(m)return px(P.screws[m[1]]);
   if(!size[name])return {x:0,y:0,visible:false};const o=new T.Object3D();o.position.copy(size[name].getCenter(V()).multiplyScalar(.001));return px(o)},
  lcd(state){const k=JSON.stringify(state);if(k===screenKey||state===undefined)return;screenKey=k;screen=state;dirty=true},
  redraw(){dirty=true},canvas,camera,keys:()=>P.keys,
  // Для проверок раскадровки.
  stage:{renderer,scene,camera,tracks,now,pick,root,bits:B,pos:P}};
}
return {create};
})();
