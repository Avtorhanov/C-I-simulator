/*
 * Наряд: 3D-комплекс 31-XZV-700, вид только снаружи. Договор — docs/naryad.md, раздел NaryadScene.
 * Геометрия сборки берётся из core/komoto/view3d.js (makeKomoto3D с job), здесь камера, касания, анимации и щупы.
 * Миллиметры, y вверх, лицевая сторона +z. Состояние только читается из job.view, решений сцена не принимает.
 *
 * Порядок разборки соленоида — взрыв-схема РЭ ESV-31/32, с. 7: клеммная коробка (7) на четырёх болтах (25), выпускной штуцер (27),
 * крышка коробки катушки (5), кожух (23), катушка (21, 22) поверх трубки сердечника. Клеммы — РЭ с. 6, позиционера — MASD-5000, с. 25.
 * Условно: разъём катушки, число оборотов и шаг резьбы, отвод жилы при замере тока, гибкость кабеля, магнитный лоток, вид перегретой обмотки,
 * невыпадающие винты крышек, разрыв петли 4–20 мА на жиле «1 +».
 */
window.NaryadScene=(()=>{
'use strict';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k;
const soft=u=>{u=clamp(u);return u*u*u*(u*(6*u-15)+10)},S=(t,a,b)=>soft((t-a)/(b-a));
const PI=Math.PI,SOV=['sovR','sovP'];

function create(canvas,{onPick,onReady}={}){
 const st=makeKomoto3D(canvas,{job:true}),{T,renderer,scene,camera,esd,kit:K}=st,{G,mat:C}=K,B=esd.bits,root=esd.root;
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),calm=matchMedia('(prefers-reduced-motion:reduce)');
 const TURN=(axis,a)=>new T.Quaternion().setFromAxisAngle(axis,a),X=V(1),Y=V(0,1),Z=V(0,0,1),ONE=new T.Quaternion();
 let dirty=true,view=null;
 scene.environmentIntensity=1.3;scene.add(new T.HemisphereLight(0xdfeaf5,0x4a4640,.55));// вид снаружи: тёмные щиты и чёрные корпуса не должны сливаться

 // ---------- подготовка сборки: внутренности убраны, неподвижное слито по материалам, сечений нет ----------
 B.fr.update({set:4.5,flow:0,p:0});B.bo.update({q:0,by:0,pilot:0,screw:.35});
 const spin=[];// вращается вместе с валом
 for(const o of [...B.inner,...(root.userData.ghosts||[])])o.removeFromParent();
 for(const s of [B.sovP,B.sovR])for(const o of [s.bits.spool,s.bits.ret,s.bits.core,s.bits.male,s.bits.lead,s.bits.coil,...s.bits.gas])o.removeFromParent();
 {
  const puff=new Set(Object.values(B.vents).map(v=>v.im)),drop=[];
  // Воздух: облачко прозрачно к краям.
  const haze=new T.MeshLambertMaterial({color:0xf2f7fb,emissive:0x8fa3b3,emissiveIntensity:.35,transparent:true,opacity:.42,depthWrite:false});
  haze.onBeforeCompile=c=>{c.fragmentShader=c.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=pow(abs(dot(normalize(vNormal),normalize(vViewPosition))),2.2);\n#include <opaque_fragment>')};
  for(const im of puff)im.material=haze;
  root.traverse(o=>{
   if(o.isInstancedMesh&&!puff.has(o)||o.userData.flow||o.isMesh&&!o.visible)drop.push(o);
   delete o.userData.section;delete o.userData.wall;
   if(o.isMesh&&o.material.clippingPlanes)o.material=K.noCut(o.material);
  });
  for(const o of drop)o.removeFromParent();
  for(const t of Object.values(B.tubes))delete t.userData.curve;
  B.wires.traverse(o=>{if(o.userData.curve&&!B.leads.includes(o))delete o.userData.curve});
 }
 root.updateMatrixWorld(true);
 // Точка вращения в центре детали: переносит готовые объекты в новую группу, не сдвигая их.
 const pivot=(parent,at,list)=>{const g=K.live(K.group(parent,...at));g.updateMatrixWorld(true);for(const o of list)g.attach(o);return g};

 // ---------- соленоиды ----------
 const FLOOR=-108;// дно лотка от центра соленоида
 // Катушка с каркасом и выводами, ось по y. burnt — следы перегрева.
 function coil(parent,burnt){
  const g=K.live(K.group(parent)),frame=burnt?scorch('#a88a5c','#1a120b',.62):C.ptfe,wire=burnt?scorch('#3b2214','#080605',.75):C.winding;
  K.mesh(g,G.lathe([[8.8,-16],[17,-16],[17,-14],[10.2,-14],[10.2,14],[17,14],[17,16],[8.8,16]],48),frame);
  K.coilPack(g,10.3,16,-14,14,20).material=wire;
  K.decal(g,27,15,0,0,0,(c,w,h)=>{c.fillStyle=burnt?'#8d7146':'#f0ead8';c.fillRect(0,0,w,h);c.fillStyle='#20262b';c.font='700 '+h*.27+'px Arial,sans-serif';c.fillText('24 В DC',w/2,h*.36);c.font='600 '+h*.2+'px Arial,sans-serif';c.fillText('ESV-31',w/2,h*.7);
   if(burnt){const q=c.createRadialGradient(w*.72,h*.8,2,w*.72,h*.8,w*.62);q.addColorStop(0,'rgba(8,5,3,.97)');q.addColorStop(.5,'rgba(24,14,8,.82)');q.addColorStop(1,'rgba(40,24,12,.12)');c.fillStyle=q;c.fillRect(0,0,w,h)}},{arc:16.35,at:.55,clip:false});
  if(burnt){// Потёки компаунда у нижней щёчки
   const tar=frame;for(const [a,y,r] of [[.9,-12.4,2.4],[1.35,-13,3],[1.75,-11.6,2],[-.2,-13.2,1.8]]){const m=K.mesh(g,new T.SphereGeometry(r,14,10),tar,Math.sin(a)*15.2,y,Math.cos(a)*15.2);m.scale.set(1,.8,1)}}
  K.bake(g);
  // Разъём: плоский, чтобы при съёме лечь в зазор между катушкой и стенкой коробки.
  const plug=K.live(K.group(g)),wires=K.live(K.group(g)),skin=[C.red,C.ink];
  K.block(plug,burnt?C.bakelite:C.black,9,3.6,8,0,0,0,.7);K.block(plug,C.bakelite,3,1.2,3,-1,2.2,0,.3);
  const pins=[-2,2].map(z=>{K.mesh(plug,G.disc(1.25,1,.2,20),C.brass,4.7,0,z,'x');const p=new T.Object3D();p.position.set(5.2,0,z);plug.add(p);return p});K.bake(plug);
  let was=-1,row=-1;
  // q — разъём прижат к катушке, w — повёрнут контактами в ряд, чтобы к ним подошли щупы.
  const tuck=(q,w=0)=>{if(Math.abs(q-was)+Math.abs(w-row)<.004)return;was=q;row=w;
   plug.position.set(lerp(27,19.3,q),lerp(-4,2,q),0);plug.quaternion.copy(TURN(Z,q*PI/2)).multiply(TURN(X,w*PI/2));plug.updateMatrix();
   wires.children.slice().forEach(m=>{m.geometry.dispose();m.removeFromParent()});
   skin.forEach((m,i)=>{const z=i?2:-2,e=V(-4.4,0,z).applyMatrix4(plug.matrix),d=V(-9,0,z).applyMatrix4(plug.matrix);
    K.hose(wires,m,.75,[[15,-13.2,z*1.4],[17.6,-13.4,z*1.3],d.toArray(),e.toArray()])})};
  tuck(0);
  return {g,pins,tuck,burnt};
 }
 // Обугленная поверхность: основной тон, тёмные разводы и остатки цвета.
 function scorch(base,char,k){
  const c=document.createElement('canvas');c.width=c.height=256;const q=c.getContext('2d');let s=77;const R=()=>(s=(s*1664525+1013904223)>>>0)/4294967296;
  q.fillStyle=base;q.fillRect(0,0,256,256);
  for(let i=0;i<70;i++){const x=R()*256,y=R()*256,r=14+R()*46,g=q.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,char);g.addColorStop(1,'rgba(0,0,0,0)');q.globalAlpha=k*(.35+.65*R());q.fillStyle=g;for(const d of [-256,0,256]){q.save();q.translate(d,0);q.fillRect(x-r,y-r,2*r,2*r);q.restore()}}
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;
  const m=new T.MeshStandardMaterial({map,roughness:.92,metalness:.05});m.userData.own=1;return m;
 }
 // Путь детали: k 0…1 — отворачивание (h мм, n оборотов вдоль axis), 1…2 — по дуге на место rest.
 function piece(g,{axis=Y,h=0,n=0,lift=10,rest,turn=ONE,via=[]}){
  const home=g.position.clone(),q0=g.quaternion.clone(),end=V(...rest),out=home.clone().addScaledVector(axis,h);
  const curve=new T.CatmullRomCurve3([out,out.clone().addScaledVector(axis,lift*.55),out.clone().addScaledVector(axis,lift),...via.map(v=>V(...v)),end.clone().add(V(0,14,0)),end],false,'centripetal');
  const p=V(),q=new T.Quaternion(),q1=turn.clone().multiply(q0);let base=null;
  return {g,home,q0,end,k:0,
   // base — смещение дома, если деталь сидит на другой, уже отведённой.
   set(k,at=null){this.k=k;base=at;
    if(k<=1){p.copy(home).addScaledVector(axis,h*k);q.copy(q0).premultiply(TURN(axis,2*PI*n*k));if(at){p.sub(at.c).applyQuaternion(at.q).add(at.c).add(at.d);q.premultiply(at.q)}}
    else{const u=k-1;curve.getPointAt(clamp(u),p);const s=soft((u-.22)/.62);q.copy(q0).slerp(q1,s);
     if(at){const w=1-soft(u/.55),d=V().copy(p).sub(at.c).applyQuaternion(at.q).add(at.c).add(at.d);p.lerp(d,w);q.slerp(at.q.clone().multiply(q0),w)}}
    g.position.copy(p);g.quaternion.copy(q)}};
 }
 const shade=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const q=c.getContext('2d'),g=q.createRadialGradient(32,32,4,32,32,32);g.addColorStop(0,'rgba(0,0,0,.62)');g.addColorStop(.55,'rgba(0,0,0,.34)');g.addColorStop(1,'rgba(0,0,0,0)');q.fillStyle=g;q.fillRect(0,0,64,64);
  const m=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  return (p,w,d,x,y,z)=>{const s=new T.Mesh(new T.PlaneGeometry(w,d),m.clone());s.rotation.x=-PI/2;s.position.set(x,y,z);s.userData.ghost=1;p.add(s);return s}})();

 const sov={};
 for(const id of SOV){
  const u=id==='sovR'?B.sovR:B.sovP,holder=id==='sovR'?B.srG:B.spG,b=u.bits,c=holder.position.clone(),lead=B.leads[id==='sovR'?1:0];
  // Гайки штуцеров остаются на трубках, при замене соленоида отходят по ним в стороны.
  const nuts=b.hexes.map(o=>{const at=B.panel.worldToLocal(o.getWorldPosition(V()));return {g:pivot(B.panel,at.toArray(),[o]),x:at.x,s:Math.sign(at.x-c.x)}});
  const rig=K.live(K.group(B.panel,...c.toArray()));rig.updateMatrixWorld(true);rig.attach(holder);
  for(const m of b.topCap.children)if(m.geometry?.type==='PlaneGeometry')m.rotateZ(-PI/2);// надпись на крышке читается с места
  const P=(at,list)=>pivot(rig,at,list);
  const box=P([58,84,0],[b.head]),lid=P([73,84,0],[b.topCap]),cap=P([0,111,0],[b.plug]),nut=P([0,123,0],[]),tin=P([0,90,0],[b.jacket]);
  b.nut.removeFromParent();
  // Выпускной штуцер: шестигранник с фаской и конусом.
  K.mesh(nut,new T.CylinderGeometry(11,11,7,6),C.bright,0,-1.6,0);K.mesh(nut,G.lathe([[2.4,1.6],[10.2,1.6],[8.4,5.6],[4.4,6.4],[2.4,6.4],[2.4,1.6]],32),C.bright);K.mesh(nut,G.disc(2.5,.4,.05,20),C.bakelite,0,6.1,0);K.bake(nut);K.bake(cap);K.bake(tin);K.bake(lid);
  // Вилка со стороны платы клемм, на двух проводах.
  const plug=K.group(box);K.block(plug,C.ptfe,8,5.4,9.6,35.6-58,-0,0,.8);for(const z of [-2,2]){K.cylinder(plug,C.brass,.7,3.4,30.6-58,0,z,'x');K.hose(plug,z<0?C.red:C.ink,.9,[[39-58,0,z],[42-58,.6,z*1.6],[47-58,0,z*1.4]])}
  b.board.updateMatrixWorld(true);
  const term=[-6,0,6].map(x=>{const o=new T.Object3D();o.position.set(x,-1.96,10.35);b.board.add(o);return o});
  // Лоток: стальное корытце на магнитах, держится за край кабельного лотка.
  const tray=K.live(K.group(B.panel,c.x,c.y,c.z)),tw=150,td=112,tz=20;
  {const steel=C.bright,mat=C.graphite,y=FLOOR-1;
   K.block(tray,steel,tw,1.6,td,0,y-1.4,tz,.6);K.block(tray,mat,tw-6,1,td-6,0,y,tz,.3);
   for(const k of [-1,1]){K.block(tray,steel,1.6,9,td,k*(tw/2-.8),y+2.6,tz,.6);K.block(tray,steel,tw,9,1.6,0,y+2.6,tz+k*(td/2-.8),.6)}
   for(const k of [-1,1]){K.block(tray,C.bakelite,22,16,5,k*48,y-3,tz-td/2-1.5,1.5)}
   K.bake(tray)}
  const spot={cap:[-34,FLOOR+6.6,-6],nut:[5,FLOOR+5.1,-14],tin:[43,FLOOR+14.2,-8],lid:[3,FLOOR+9.5,49],old:[-46,FLOOR+17,50],fresh:[52,FLOOR+17,50]};
  const dark={cap:shade(tray,66,66,spot.cap[0],FLOOR+.1,spot.cap[2]),nut:shade(tray,32,32,spot.nut[0],FLOOR+.15,spot.nut[2]),tin:shade(tray,56,56,spot.tin[0],FLOOR+.2,spot.tin[2]),lid:shade(tray,64,64,3,FLOOR+.25,49),old:shade(tray,46,46,-46,FLOOR+.3,50),fresh:shade(tray,46,46,52,FLOOR+.3,50)};
  const roll=(a)=>TURN(X,a).multiply(TURN(Z,PI/2));
  const A={id,u,b,c,rig,holder,box,lid,cap,nut,tin,term,tray,dark,spot,lead,nuts,plug,
   parts:{
    lid:piece(lid,{axis:X,h:12,n:3,lift:20,rest:spot.lid,turn:TURN(Z,PI/2),via:[[108,30,62],[34,-50,82]]}),
    cap:piece(cap,{h:9,n:2,lift:15,rest:spot.cap,via:[[-8,118,66],[-26,-20,86],[-34,FLOOR+34,46]]}),
    nut:piece(nut,{h:9,n:4,lift:12,rest:spot.nut,via:[[4,112,68],[6,-20,86],[5,FLOOR+32,42]]}),
    tin:piece(tin,{lift:46,rest:spot.tin,via:[[10,108,70],[36,-10,88],[43,FLOOR+44,50]]})},
   coils:{old:null,fresh:null},box0:box.position.clone(),pose:-1};
  // Катушка: k 0 на месте, 1 лежит на лотке. Разъём смотрит вверх и на зрителя.
  const route=(to,side)=>new T.CatmullRomCurve3([V(0,88,0),V(0,116,0),V(0,142,0),V(side*14,120,66),V(to[0]*.8,-8,92),V(to[0],to[1]+32,to[2]+14),V(...to)],false,'centripetal');
  const tray0=roll(.72),ways={old:route(spot.old,-1),fresh:route(spot.fresh,1)};// ось катушки вдоль x, разъём повёрнут к зрителю
  A.carry=(o,where,k)=>{ways[where].getPointAt(clamp(k),o.g.position);o.g.quaternion.copy(ONE).slerp(tray0,soft((k-.34)/.5));o.tuck(k<=0?0:Math.min(S(k,0,.05),1-S(k,.24,.42)),S(k,.45,.85))};
  A.make=(where,burnt)=>{const was=A.coils[where];if(was)drop(was);return A.coils[where]=coil(rig,burnt)};
  A.in=A.make('old',false);
  // Коробка: 0 на месте, 1 отстыкована (вилка вышла), 2 отведена вправо и вперёд. Кабель изгибается следом.
  A.shift=k=>{const a=S(k,0,1),q=clamp(k-1);box.position.copy(A.box0).add(V(11*a+27*q,13*q,24*q));box.quaternion.copy(TURN(Y,-.34*q));A.at={c:A.box0,d:box.position.clone().sub(A.box0),q:box.quaternion.clone()}};
  A.shift(0);
  const gland=new T.Object3D();gland.position.copy(box.worldToLocal(root.localToWorld(V(c.x+57,238,228))));box.add(gland);
  // Кабель: гибкий участок от ввода до панели, дальше неподвижно в лоток.
  const x0=c.x+57,low=id==='sovR'?128:141,way=MachineKit.route([[x0,186,181],[x0,low,181],[-760,low,181]],30);
  lead.geometry.dispose();lead.geometry=new T.TubeGeometry(way.follow(way.stations),way.stations.length-1,6,14);delete lead.userData.curve;
  for(const m of [...B.wires.children])if(m.geometry?.type==='CircleGeometry'&&Math.hypot(m.position.x-x0,m.position.y-238)<2)m.removeFromParent();
  const flex=K.live(new T.Mesh(new T.BufferGeometry(),lead.material));B.panel.add(flex);
  A.free=0;A.cable=()=>{
   const s=A.swapK>0?V(x0,238,228):B.panel.worldToLocal(gland.getWorldPosition(V())),f=A.free,key=[s.x,s.y,s.z,f].map(v=>v.toFixed(1)).join();if(A.key===key)return;A.key=key;
   const e=V(x0,238,228).lerp(s,1-f).add(V(8*f,-14*f,16*f)),q=new T.CubicBezierCurve3(e.clone().add(V(0,3,0)),e.clone().add(V(0,-36,8*f)),V(x0,232,181),V(x0,186,181));
   flex.geometry.dispose();flex.geometry=new T.TubeGeometry(q,34,6,14)};
  sov[id]=A;
 }
 function drop(o){o.g.removeFromParent();o.g.traverse(m=>{if(m.isMesh){m.geometry.dispose();if(m.material.userData.own){m.material.map.dispose();m.material.dispose()}}})}

 // ---------- БКВ ----------
 const box3=B.lsb,at=box3.at,bkv=(()=>{
  const body=box3.u.body;body.updateMatrixWorld(true);
  const lid=pivot(body,[0,62,0],[at['Крышка'].obj,at['Колпак индикатора'].obj,at['Диск индикатора'].obj]),list=[...at['Винты крышки'].obj.children],bolts=[];
  for(let i=0;i<list.length;i+=2){const p=list[i].position,g=K.live(K.group(lid,p.x,0,p.z));g.updateMatrixWorld(true);g.attach(list[i]);g.attach(list[i+1]);K.helix(g,C.metal,2.75,-11.5,2,1.8);K.mesh(g,new T.CylinderGeometry(2.6,2.6,.5,6),C.bakelite,0,13.2,0);bolts.push(g)}
  at['Винты крышки'].obj.removeFromParent();
  // Клеммы датчиков: винты 1…6, пары по порядку.
  const strip=at['Клеммник'].obj,pins=[1,2,3,4,5,6].map(n=>{const o=new T.Object3D();o.position.set(-4+(n-4.5)*7.6,28.5,-33.6);strip.add(o);return o});
  for(const q of box3.u.parts)if(q.spin)spin.push(q);
  // Плюсовая (коричневая) жила каждого датчика: для замера тока её вынимают из клеммы и щупы встают в разрыв.
  const cores=at['Провода'].obj,slack=[0,1,2].map(k=>{
   const w=cores.children[2*k],pts=w.geometry.parameters.path.points.map(p=>p.clone()),tip=K.live(K.group(cores)),end=new T.Object3D();K.live(w);
   K.mesh(tip,new T.CylinderGeometry(.85,.85,7,14),C.bright,0,2.5,0);end.position.y=5;tip.add(end);
   const move=q=>{const l=pts.map(p=>p.clone());l[2].add(V(-2*q,3*q,1*q));l[3].add(V(-9*q,8*q,7*q));l[4].add(V(-10*q,20*q,15*q));const c=new T.CatmullRomCurve3(l,false,'centripetal'),d=c.getTangentAt(1);
    w.geometry.dispose();w.geometry=new T.TubeGeometry(c,44,.95,8);tip.visible=q>.02;tip.position.copy(l[4]);tip.quaternion.setFromUnitVectors(Y,d)};
   move(0);return {loose:0,want:0,move,end}});
  // Снятая крышка ложится на корпус позиционера: он рядом, сверху плоский.
  const way=new T.CatmullRomCurve3([V(0,62,0),V(0,100,0),V(0,158,0),V(90,196,-6),V(214,176,-40),V(272,136,-47),V(272,118.8,-47)],false,'centripetal');
  return {body,lid,bolts,pins,way,slack,set(k){const a=clamp(k),u=clamp(k-1);bolts.forEach((g,i)=>{const s=S(a,i*.12,.64+i*.12);g.position.y=14*s;g.rotation.y=2*PI*6*s});way.getPointAt(u,lid.position);lid.rotation.set(0,.32*S(u,.35,.9),0)}};
 })();
 for(const p of box3.u.parts)if(!/^(Клеммник|Провода|Винты)/.test(p.name)&&!p.spin)K.bake(p.obj);

 // ---------- позиционер ----------
 const pos=(()=>{
  const P=B.pos,{cover,screws}=P,way=new T.CatmullRomCurve3([V(0,0,0),V(0,0,26),V(2,4,64),V(8,-14,104),V(6,-92,118),V(3,-133,132.5),V(3,-145.4,133.5)],false,'centripetal');
  const base=screws.map(s=>s.position.clone()),anchor=(p,list)=>{const o=new T.Object3D();o.position.set(...list);p.add(o);return o};
  K.bake(cover);
  // Крышка ложится на площадку кронштейна перед прибором, лицом вверх; винты остаются в ней.
  for(const s of screws)cover.attach(s);
  const shadow=shade(P.g,206,112,3,-67.6,133);
  return {P,cover,screws,plus:anchor(P.inner,P.spots.plus),minus:anchor(P.inner,P.spots.minus),end:anchor(P.tip,[4,0,0]),slack:{loose:0,want:0,move:P.loose},
   screw(i,k){const s=screws[i];s.position.copy(base[i]);s.position.z+=14*k;s.rotation.z=2*PI*5*k},
   set(k){way.getPointAt(k,cover.position);cover.rotation.x=-PI/2*S(k,.36,.86);cover.rotation.z=0;shadow.material.opacity=S(k,.72,1);shadow.visible=k>.7}};
 })();

 // ---------- вал, рычаг, вентиль; слияние неподвижного ----------
 for(const g of [B.shaft,B.coupling,B.arm,B.crank,...B.rod,B.lever,B.lsbG,B.posG,B.tapG,B.frG,B.boG])K.live(g);
 for(const g of [B.shaft,B.coupling,B.arm,B.crank,B.lever])K.bake(g);
 for(const id of SOV)for(const g of [sov[id].b.box,sov[id].b.tube,sov[id].b.vent])K.bake(K.live(g));
 for(const g of [B.frG,B.boG,B.tapG,...SOV.map(s=>sov[s].holder),...SOV.map(s=>sov[s].box)])K.bake(g);
 for(const id of SOV)for(const b of sov[id].b.bolts7)K.bake(b);
 for(const g of [B.base,B.drive,B.capL,B.capR])K.bake(g);
 K.live(B.capL);K.live(B.capR);K.bake(B.head);K.bake(B.top);K.live(B.panel);K.bake(B.extern);B.panel.userData.live=false;K.bake(B.panel);
 const LSB=B.lsbG;let frozen=null;
 function mechanism(a){
  const th=a*PI/2;B.shaft.rotation.y=B.coupling.rotation.y=-th;B.linkage(th);
  const deg=a*90,shift=view?.cfg?.bkv?.camShiftDeg||0;
  for(const q of spin){
   if(q.name==='Диск индикатора'){if(tracks.bkv.u>1.02){frozen??=deg;q.obj.rotation.y=-frozen*PI/180;continue}frozen=null}
   q.obj.rotation.y=-(deg-(q.cam==null?0:box3.set[q.cam]+shift))*PI/180;
  }
 }

 // ---------- дорожки: состояние детали 0…1 (или 0…2), своя длительность и точное место в любой момент ----------
 const tracks={};
 // state — чему дорожка равна в покое по job.view; goals — конечные значения.
 const track=(name,dur,state,pose)=>tracks[name]={name,dur,state,pose,u:0,from:0,to:0,t:0,on:false,held:undefined,wait:0};
 track('air',.7,v=>Math.round(v.air??1),u=>{B.lever.rotation.y=(1-u)*PI/2});
 for(let i=0;i<4;i++)track('screw'+i,1.15,v=>+!!v.screws?.[i],u=>pos.screw(i,u));
 track('cover',1.7,v=>+!!v.open?.cover,u=>pos.set(u));
 track('bkv',2.6,v=>2*!!v.open?.bkv,u=>bkv.set(u));
 for(const id of SOV){
  const A=sov[id],stage=v=>v.coil?.[id]?.stage||'in';
  track(id+'.box',2.2,v=>2*!!v.open?.[id],u=>A.lidK=u);
  track(id+'.swap',4.6,()=>0,u=>A.swapK=u);
  // 0 собран со старой катушкой, 1 разобран, 2 собран с новой.
  track(id+'.coil',7.6,v=>({in:0,out:1,new:2})[stage(v)],u=>A.coilK=u);
 }
 function start(tr,to,{from=tr.u,dur=tr.dur}={}){tr.from=from;tr.to=to;tr.t=0;tr.len=dur;tr.on=true;tr.u=from}
 const linear=/coil|swap/;// у длинных последовательностей своя раскадровка внутри
 function advance(dt){
  let moving=false;
  for(const n in tracks){const tr=tracks[n];if(!tr.on)continue;moving=true;tr.t+=dt;const k=clamp(tr.t/tr.len);tr.u=lerp(tr.from,tr.to,linear.test(n)?k:/box|bkv/.test(n)?k:soft(k));if(k>=1){tr.u=tr.to;tr.on=false;if(n.endsWith('.swap'))tr.u=0}}
  return moving;
 }
 // Если состояние сменилось без анимации (загрузка, пропуск), деталь сама приходит на место.
 function settle(first,dt){
  // Сцена создана заново посреди ремонта: снятая катушка остаётся сгоревшей.
  if(first)for(const id of SOV)if(view.coil?.[id]?.stage==='out'&&view.cfg?.[id]?.coilBurnt)sov[id].make('old',true);
  for(const n in tracks){const tr=tracks[n],want=tr.state(view);if(tr.on||busy.some(b=>b.names.includes(n)))continue;
   if(tr.held!==undefined&&want!==tr.held)tr.held=undefined;
   if(want===tr.u||tr.held!==undefined){tr.wait=0;continue}
   if(first||calm.matches){tr.u=want;dirty=true;continue}
   if((tr.wait+=dt)>.35){tr.wait=0;start(tr,want);dirty=true}}
 }

 // Положение частей соленоида по трём дорожкам.
 function poseSov(A){
  const u=A.coilK,T0=7.6,lid=A.lidK,p=A.parts,v=A.swapK;
  // Замена: разборка 0…1 идёт 7,6 с, сборка 1…2 — столько же времени дорожки, моменты в секундах.
  const t=clamp(u)*T0,f=clamp(u-1)*T0;
  const io=(a,b,c,d)=>S(t,a,b)*(1-S(f,c,d));
  const bolt=io(.35,.95,6.7,7.4),off=S(t,.95,1.45)+S(t,1.55,2.45)-S(f,5.5,6.35)-S(f,6.35,6.75);
  A.b.bolts7.forEach(g=>{g.position.y=6.5*bolt});
  A.shift(clamp(off,0,2));A.cable();
  p.lid.set(lid<=1?soft(lid):1+soft(lid-1),A.at);
  p.nut.set(S(t,2,3)+S(t,2.95,4)-S(f,3.55,4.6)-S(f,4.55,5.5));
  p.cap.set(S(t,3.45,4.2)+S(t,4.15,5.15)-S(f,2.2,3.2)-S(f,3.15,3.85));
  p.tin.set(u?1+S(t,4.75,5.75)-S(f,1.25,2.35):0);if(!u||u>=2)p.tin.set(0);
  const c=A.coils;
  if(u<=0){if(c.fresh){drop(c.fresh);c.fresh=null}A.carry(c.old,'old',0)}
  else{
   A.carry(c.old,'old',S(t,5.4,6.95));
   if(!c.fresh)A.make('fresh',false);
   A.carry(c.fresh,'fresh',1-S(f,.15,1.75));
   const come=1-S(t,6.6,7.6);c.fresh.g.visible=come<1;c.fresh.g.position.add(V(120*come,-26*come,90*come));
  }
  // Лоток выезжает снизу, когда нужен.
  const need=Math.max(S(lid,0,.35),u?Math.max(S(t,0,.75),0):0);A.tray.visible=need>0;A.tray.position.set(A.c.x,A.c.y-150*(1-need),A.c.z+150*(1-need));
  const lay=(m,k)=>{m.visible=k>.6;m.material.opacity=S(k,.6,1)};
  lay(A.dark.lid,lid-1);lay(A.dark.cap,p.cap.k-1);lay(A.dark.nut,p.nut.k-1);lay(A.dark.tin,p.tin.k-1);lay(A.dark.old,u?S(t,5.4,6.95):0);lay(A.dark.fresh,u?S(t,6.6,7.6)*(1-S(f,.15,1.1)):0);
  // Замена целиком: гайки штуцеров, кабель, старый уходит, новый приходит.
  const s=v*4.6,loose=S(s,.15,.85)*(1-S(s,3.7,4.45));
  for(const n of A.nuts){n.g.position.x=n.x+n.s*7*loose;n.g.rotation.x=n.s*2*PI*3*loose}
  A.free=S(s,.35,.9)*(1-S(s,3.35,3.95));
  if(v>0){
   if(!A.ghost){A.ghost=twin(A.rig,A.lidK>1?[A.lid]:[]);A.rig.parent.add(A.ghost)}
   const g=S(s,.95,2.8),n=1-S(s,1.35,3.45);
   A.ghost.position.copy(A.c).add(curveAt(leave,g));A.ghost.rotation.set(.35*S(g,.45,1),-.3*S(g,.3,1),0);A.ghost.visible=g<1;
   A.rig.position.copy(A.c).add(curveAt(arrive,n));A.rig.rotation.set(.12*S(n,.3,1),.35*S(n,.25,1),0);A.rig.visible=n<1;
  }else if(A.ghost){A.ghost.removeFromParent();A.ghost=null;A.rig.position.copy(A.c);A.rig.rotation.set(0,0,0);A.rig.visible=true}
 }
 const leave=new T.CatmullRomCurve3([V(),V(0,0,60),V(-6,2,130),V(-90,-70,260),V(-230,-330,420)],false,'centripetal'),arrive=new T.CatmullRomCurve3([V(),V(0,0,60),V(4,4,130),V(80,-40,260),V(230,-300,420)],false,'centripetal');
 const tmp=V(),curveAt=(c,k)=>c.getPointAt(clamp(k),tmp);
 // Точная копия видимого узла без повторения геометрии.
 function twin(o,skip){const g=o.isMesh?new T.Mesh(o.geometry,o.material):new T.Group();g.position.copy(o.position);g.quaternion.copy(o.quaternion);g.scale.copy(o.scale);g.visible=o.visible;g.userData.ghost=1;for(const c of o.children)if(!skip.includes(c)&&!c.isInstancedMesh)g.add(twin(c,skip));return g}

 // ---------- очередь анимаций ----------
 const queue=[],busy=[];
 function plan(anim,node){
  const m=/^screw\.(out|in)\.(\d)$/.exec(anim);
  if(m)return [['screw'+m[2],+(m[1]==='out')]];
  switch(anim){
   case 'cover.off':return [['cover',1]];case 'cover.on':return [['cover',0]];
   case 'bkv.open':return [['bkv',2]];case 'bkv.close':return [['bkv',0]];
   case 'air.on':return [['air',1]];case 'air.off':return [['air',0]];
   case 'box.open':return [[node+'.box',2]];case 'box.close':return [[node+'.box',0]];
   case 'coil.replace':return [[node+'.coil',1]];case 'coil.fit':return [[node+'.coil',2]];
   case 'swap':return [[node+'.swap',1],[node+'.box',0],[node+'.coil',0]];// новый приходит собранным
  }
  return [];
 }
 function play(anim,{node}={}){
  const parts=/^(sov[RP])\.(.+)$/.exec(anim||'');if(parts){node=parts[1];anim=parts[2]}
  return new Promise(done=>{queue.push({anim,node:node||now.node,done});dirty=true;pump()});
 }
 function pump(){
  while(queue.length){
   const q=queue[0],goals=plan(q.anim,q.node).filter(([n])=>tracks[n]),names=goals.map(g=>g[0]);
   // Винты можно крутить одновременно, остальное строго по очереди.
   if(busy.length&&!(/^screw/.test(q.anim)&&busy.every(b=>/^screw/.test(b.anim)&&!b.names.some(n=>names.includes(n)))))return;
   queue.shift();
   if(!goals.length){q.done();continue}
   if(q.anim==='coil.replace'){const A=sov[q.node],tr=tracks[q.node+'.coil'];// Повторная замена: снимается та катушка, что стоит сейчас.
    if(tr.u>=2){drop(A.coils.old);A.coils.old=A.coils.fresh;A.coils.fresh=null;tr.u=0;if(view.cfg?.[q.node]?.coilBurnt&&!A.coils.old.burnt)A.make('old',true)}else if(tr.u<=0&&!A.coils.old.burnt&&A.burnt)A.make('old',true)}
   if(q.anim==='swap'){const A=sov[q.node];tracks[q.node+'.box'].u=0;tracks[q.node+'.coil'].u=0;A.burnt=false;A.reset=true}
   const job={...q,names,goals};busy.push(job);probe(null);
   for(const [n,to] of goals){const tr=tracks[n];if(tr.u===to){tr.on=false;continue}
    if(calm.matches){tr.u=to===1&&n.endsWith('.swap')?0:to;tr.on=false}
    else start(tr,to,{dur:tr.dur*(/coil|swap/.test(n)?1:Math.max(.35,Math.abs(to-tr.u)/Math.max(1,to,tr.u)))})}
   if(!/^screw/.test(q.anim))frame();// винт кадра не двигает: следом могут коснуться другого
  }
 }
 function finish(){
  let settled=false;
  for(let i=busy.length;i--;){const b=busy[i];if(b.names.some(n=>tracks[n].on))continue;busy.splice(i,1);settled||=!/^screw/.test(b.anim);
   for(const [n,to] of b.goals){const tr=tracks[n],want=view?tr.state(view):to;tr.held=want!==tr.u?want:undefined;tr.wait=0}
   b.done()}
  if(queue.length&&!busy.length)pump();
  else if(settled&&!busy.length&&!touched&&!probing)frame();
 }

 // ---------- камера ----------
 const FOV=29,now={node:null,x:0,y:330,z:0,az:-.62,el:.24,ld:8},inset={top:0,bottom:0},drift={top:0,bottom:0};
 const glide=MachineKit.glide(1.15);let hop=0,home=null,touched=false,W=0,H=0;
 const mm=o=>{const b=new T.Box3().setFromObject(o);b.min.multiplyScalar(1000);b.max.multiplyScalar(1000);return b};
 const cube=(x1,y1,z1,x2,y2,z2)=>new T.Box3(V(x1,y1,z1),V(x2,y2,z2));
 root.updateMatrixWorld(true);
 const act=mm(B.head).union(mm(B.capL)).union(mm(B.capR)),size={
  all:cube(-770,-250,-110,770,880,240),tall:[cube(-770,345,-125,770,595,125),cube(-72,700,-190,420,850,70),cube(-660,120,150,220,330,270),cube(-190,-250,-190,190,60,190)],air:mm(B.tapG).expandByScalar(16),fr:mm(B.frG).expandByScalar(4),booster:mm(B.boG).expandByScalar(6),act,valve:cube(-300,-250,-165,300,300,180),
  bkv:cube(-72,700,-70,92,842,72),pos:mm(B.posG)};
 const rel=(id,...a)=>{const c=sov[id].c;return cube(a[0]+c.x,a[1]+c.y,a[2]+c.z,a[3]+c.x,a[4]+c.y,a[5]+c.z)};
 // Кадр узла зависит от того, что с ним сейчас: закрыт, открыт, разобран.
 function shot(node){
  switch(node){
   case 'air':return [size.air,-.5,.36];case 'fr':return [size.fr,-.42,.14];case 'booster':return [size.booster,-.38,.24];
   case 'act':return [cube(-430,320,-160,430,850,160),-.5,.24];case 'valve':return [size.valve,-.5,.2];
   case 'bkv':return tracks.bkv.u>.9||goal('bkv')>1?[cube(-66,707,-66,66,775,66),.12,1.02]:[size.bkv,.3,.3];
   case 'pos':return tracks.cover.u>.5||goal('cover')>0?[cube(184,700,-10,396,832,92),-.1,.42]:[cube(181,724,-40,358,826,16),-.42,.6];
   case 'sovR':case 'sovP':{
    const k=goal(node+'.coil')??tracks[node+'.coil'].u,b=goal(node+'.box')??tracks[node+'.box'].u;
    if(goal(node+'.swap'))return [rel(node,-90,-90,-30,120,150,60),.3,.24];
    if(k>=.5&&k<1.5||busy.some(q=>q.anim==='coil.fit'))return [rel(node,-76,-112,-20,116,150,60),.3,.42];
    if(b>1||k>=2)return [rel(node,-70,-112,-10,96,130,40),.72,.36];
    return [rel(node,-32,-54,-26,86,130,26),.55,.24];}
  }
  // В портрете комплекс повёрнут торцом, так он занимает экран по высоте; труба может уйти за край.
  return W<H-inset.top-inset.bottom?[size.tall,-1.08,.4,1.03]:[size.all,-.74,.26];
 }
 const goal=n=>{const b=busy.find(b=>b.names.includes(n));return b?b.goals.find(g=>g[0]===n)[1]:undefined};
 const cam={r:V(),u:V(),f:V()},half=Math.tan(FOV*PI/360);
 function basis(az,el){cam.f.set(Math.cos(el)*Math.sin(az),Math.sin(el),Math.cos(el)*Math.cos(az));cam.r.set(Math.cos(az),0,-Math.sin(az));cam.u.crossVectors(cam.f,cam.r)}
 // Расстояние и центр, при которых коробка целиком входит в свободную часть экрана.
 function fit([box,az,el,pad=1.1]){
  basis(az,el);const free=Math.max(.35,(H-inset.top-inset.bottom)/H),kx=half*W/H/pad,ky=half*free/pad,list=[box].flat(),c=list.reduce((a,b)=>a.union(b),new T.Box3()).getCenter(V()),P=[];
  for(const box of list)for(let i=0;i<8;i++){const p=V(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z).sub(c);P.push([p.dot(cam.r),p.dot(cam.u),p.dot(cam.f)])}
  let d=0,ox=0,oy=0;
  for(let n=0;n<4;n++){d=0;for(const [x,y,z] of P)d=Math.max(d,z+Math.abs(x-ox)/kx,z+Math.abs(y-oy)/ky);
   const e=[1e9,-1e9,1e9,-1e9];for(const [x,y,z] of P){const s=d-z,a=(x-ox)/s,b=(y-oy)/s;e[0]=Math.min(e[0],a);e[1]=Math.max(e[1],a);e[2]=Math.min(e[2],b);e[3]=Math.max(e[3],b)}ox+=(e[0]+e[1])/2*d;oy+=(e[2]+e[3])/2*d}
  c.addScaledVector(cam.r,ox).addScaledVector(cam.u,oy);
  return {x:c.x,y:c.y,z:c.z,az,el,ld:Math.log(d)};
 }
 let waiting=[];
 function go(to,instant){
  home=to;touched=false;hand.stop();const free=()=>{const l=waiting;waiting=[];l.forEach(f=>f())};
  if(instant||calm.matches||!W){glide.stop();Object.assign(now,to);hop=0;free()}
  else{const far=Math.hypot(to.x-now.x,to.y-now.y,to.z-now.z)/Math.exp((to.ld+now.ld)/2);hop=.55*clamp(far-.25,0,1.2);
   if(far<1e-4&&Math.abs(to.ld-now.ld)<1e-4&&Math.abs(to.az-now.az)+Math.abs(to.el-now.el)<1e-4)free();else glide.start({x:now.x,y:now.y,z:now.z,az:now.az,el:now.el,ld:now.ld,k:0},{...to,k:1})}
  dirty=true;
 }
 function frame(instant){if(W&&!probing)go(fit(shot(now.node)),instant)}
 // Лист снизу растёт от первого касания. Кадр ждёт полсекунды, чтобы винт не ушёл из-под пальца до второго.
 let pending=null,tapped=-1e9;
 function margins(quiet){
  const o=pending;pending=null;let f=false;if(o)for(const k of ['top','bottom'])if(o[k]!==undefined&&o[k]!==inset[k]){inset[k]=o[k];f=true}
  if(!f)return;dirty=true;if(!quiet&&!touched&&!probing)frame(!ready);
 }
 function focus(node,{instant}={}){
  margins(true);
  now.node=node||null;return new Promise(r=>{waiting.push(r);if(!W){return}if(probing)probe(null);frame(instant)});
 }
 const hand=MachineKit.hand(canvas,{grab(){glide.stop();const l=waiting;waiting=[];l.forEach(f=>f())},
  turn(a,b){now.az+=a;now.el=clamp(now.el+b,-.9,1.45);touched=true},
  zoom(k){now.ld=clamp(now.ld-Math.log(k),home?home.ld-1.5:5,Math.min(8.6,(home?.ld??8)+1.1));touched=true},
  pan(x,y){const u=2*half*Math.exp(now.ld)/H,lim=.5*Math.exp(home?.ld??now.ld);basis(now.az,now.el);for(const [i,a] of ['x','y','z'].entries())now[a]=clamp(now[a]+(cam.u.getComponent(i)*y-cam.r.getComponent(i)*x)*u,(home?.[a]??0)-lim,(home?.[a]??0)+lim);touched=true}});

 // ---------- щупы ----------
 const lines=[0,1].map(i=>{
  const g=K.live(K.group(root)),skin=new T.MeshStandardMaterial({color:i?0x15181b:0xc41f1a,roughness:.48}),soft=new T.MeshStandardMaterial({color:i?0x23282c:0x8e1512,roughness:.7});
  // Наконечник вдоль +y от точки касания, затем изолированный нос, упорный буртик, рифлёная ручка, хвостовик.
  K.mesh(g,G.lathe([[0,0],[.35,.8],[.75,2.6],[.75,17],[0,17]],20),C.bright);K.mesh(g,G.lathe([[0,14],[1.35,14],[1.7,16],[2,27],[3.1,33],[0,33]],28),skin);
  K.mesh(g,G.lathe([[0,33],[5.4,33],[6,33.8],[6,35],[5.2,36],[3.6,36.6],[0,36.6]],32),skin);
  const rib=[[0,36]];for(let y=36;y<74;y+=2.4)rib.push([3.7,y],[4.1,y+.7],[4.1,y+1.5],[3.7,y+2.2]);rib.push([4.2,76],[4.2,104],[3,110],[0,110]);K.mesh(g,G.lathe(rib,28,{crease:25}),skin);
  const tail=[[0,109]];for(let y=109;y<126;y+=2.6)tail.push([2.7-(y-109)*.05,y],[2.7-(y-109)*.05,y+1.5],[1.9,y+1.9]);tail.push([1.7,128],[0,128]);K.mesh(g,G.lathe(tail,20,{crease:25}),soft);K.bake(g);
  g.scale.setScalar(.72);g.visible=false;const wire=new T.Mesh(new T.BufferGeometry(),soft);wire.visible=false;root.add(wire);
  return {g,wire,from:null,to:null,p:V(),q:new T.Quaternion()};
 });
 let probing=null,flight=null,meterMode=null;const slacks=[pos.slack,...bkv.slack];
 const local=(o,v=V())=>root.worldToLocal(o.getWorldPosition(v)),normal=(o,v)=>v.clone().applyQuaternion(o.getWorldQuaternion(new T.Quaternion())).normalize();
 // Точка замера: два контакта, наружная нормаль и ракурс.
 function place(point,mode){
  const m=/^(sov[RP])\.(term|old|new)$/.exec(point);
  if(m){const A=sov[m[1]];
   if(m[2]==='term'){const n=normal(A.box,X);return {a:A.term[0],b:A.term[1],n,dirs:[n.clone().add(V(0,.06,0)).addScaledVector(V(n.z,0,-n.x),.34),n.clone().add(V(0,-.44,0)).addScaledVector(V(n.z,0,-n.x),-.12)],drop:[230,-30,60],az:Math.atan2(n.x,n.z)-.5,el:.34,r:30}}
   const c=m[2]==='old'?A.coils.old:A.coils.fresh;if(!c)return null;
   return {a:c.pins[0],b:c.pins[1],n:normal(c.g,X),dirs:[V(-.8,.5,.5),V(.8,.5,.5)],az:.12,el:.5,r:40}}
  if(point==='pos.loop'){const cut=mode==='mA';return {cut:cut?pos.slack:null,a:cut?pos.end:pos.plus,b:cut?pos.plus:pos.minus,n:Z.clone(),dirs:[V(.85,.3,.85),V(.5,-.34,1.05)],drop:[170,60,260],az:-.34,el:.3,r:40}}
  const k=/^bkv\.([123])$/.exec(point);
  if(k){const i=2*(k[1]-1),cut=mode==='mA'?bkv.slack[k[1]-1]:null;return {cut,a:bkv.pins[i],b:cut?cut.end:bkv.pins[i+1],n:Y.clone(),dirs:[V(-.34,1,.1),V(.12,1,.16)],drop:[-330,-290,40],az:[.02,-.2,-.86][k[1]-1],el:.86,r:50}}
  return null;
 }
 function probe(point,{mode}={}){
  if(!point&&!probing&&!flight)return Promise.resolve();
  if(point&&probing===point&&(mode===undefined||mode===meterMode))return flight?flight.wait:Promise.resolve();
  const spot=point&&place(point,mode);if(point&&!spot)return Promise.resolve(false);
  probing=point||null;meterMode=mode;flight?.done();dirty=true;
  let done;const wait=new Promise(r=>done=r);
  if(spot){
   for(const s of slacks)s.want=s===spot.cut?1:0;spot.cut?.move(1);root.updateMatrixWorld(true);
   const A=local(spot.a),Bp=local(spot.b),n=spot.n,ends=[A,Bp].map((p,i)=>({p:p.clone(),d:spot.dirs[i].normalize()}));
   spot.cut?.move(soft(spot.cut.loose));
   // Провода уходят из кадра мимо узла: стороны считаются от камеры замера.
   basis(spot.az,0);const right=cam.r.clone(),face=cam.f.clone();
   lines.forEach((l,i)=>{const e=ends[i],hover=e.p.clone().addScaledVector(e.d,26),q=new T.Quaternion().setFromUnitVectors(Y,e.d),off=l.g.visible;
    const start0=off?l.g.position.clone():e.p.clone().addScaledVector(n,150).add(V(i?46:-46,-150,60).multiplyScalar(.9)),q0=off?l.g.quaternion.clone():TURN(X,.9).multiply(q),pull=off?start0.clone().addScaledVector(Y.clone().applyQuaternion(q0),26):start0.clone().lerp(hover,.4).addScaledVector(n,40);
    l.path=new T.CatmullRomCurve3([start0,pull,hover,e.p],false,'centripetal');l.q0=q0;l.q1=q;l.on=true;l.exit=e.p.clone().addScaledVector(e.d,150).addScaledVector(right,spot.drop?spot.drop[i]:i?40:-40).addScaledVector(face,spot.drop?spot.drop[2]:120).add(V(0,-640,0))});
   const mid=A.clone().add(Bp).multiplyScalar(.5).addScaledVector(n,8),r=spot.r;
   // Кадр вокруг контактов: ручки уходят вниз, поэтому центр чуть ниже.
   go(fit([cube(mid.x-r,mid.y-r,mid.z-4,mid.x+r,mid.y+r*.7,mid.z+4),spot.az,spot.el,1.02]));
   flight={t:0,len:1.35,wait,done,out:false,spot};
  }else{
   for(const s of slacks)s.want=0;lines.forEach(l=>{const p=l.g.position.clone(),d=Y.clone().applyQuaternion(l.g.quaternion);l.path=new T.CatmullRomCurve3([p,p.clone().addScaledVector(d,34),p.clone().addScaledVector(d,150).add(V(0,-190,40))],false,'centripetal');l.q0=l.g.quaternion.clone();l.q1=l.q0});
   flight={t:0,len:.7,wait,done,out:true};if(!busy.length||true)frame();
  }
  if(calm.matches){flight.t=flight.len;for(const s of slacks){s.loose=s.want;s.move(s.loose)}}
  return wait;
 }
 function fly(dt){
  let on=false;
  for(const s of slacks)if(s.loose!==s.want){const d=s.want-s.loose;s.loose=Math.abs(d)<dt/.5?s.want:s.loose+Math.sign(d)*dt/.5;s.move(soft(s.loose));on=true}
  if(!flight)return on;
  flight.t+=dt;const u=clamp(flight.t/flight.len);
  for(const [i,l] of lines.entries()){
   // Чёрный щуп касается чуть позже красного.
   const k=flight.out?soft(u):S(u,.1*i,.9+.1*i);l.path.getPointAt(k,l.g.position);l.g.quaternion.copy(l.q0).slerp(l.q1,S(k,0,.6));l.g.visible=l.wire.visible=!(flight.out&&u>=1);
   const e=V(0,127*.72,0).applyQuaternion(l.g.quaternion).add(l.g.position),d=Y.clone().applyQuaternion(l.g.quaternion),far=l.exit;
   const c=new T.CubicBezierCurve3(e,e.clone().addScaledVector(d,120),far.clone().add(V(0,330,0)),far);l.wire.geometry.dispose();l.wire.geometry=new T.TubeGeometry(c,90,1.55,8);
  }
  if(u>=1){const f=flight;flight=null;f.done(true)}
  return true;
 }

 // ---------- касания ----------
 // Вокруг пальца рисуется маленький кадр, где цвет — номер детали: видно всё, что попало под палец, за один проход.
 const ray=new T.Raycaster(),R=22,PAD=2*R+1,patch=new T.WebGLRenderTarget(PAD,PAD),pixels=new Uint8Array(PAD*PAD*4),names=[null],paints=[null];
 const where=[[B.tapG,'air'],[B.frG,'fr'],[B.boG,'booster'],[sov.sovR.rig,'sovR'],[sov.sovP.rig,'sovP'],[sov.sovR.tray,'sovR'],[sov.sovP.tray,'sovP'],[B.lsbG,'bkv'],[B.posG,'pos'],[B.head,'act'],[B.capL,'act'],[B.capR,'act'],[B.top,'act'],[B.base,'valve'],[B.drive,'valve']];
 const under=(o,g)=>{for(;o;o=o.parent)if(o===g)return true;return false},seen=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true};
 function number(node,part){const key=node+'.'+part;let i=names.findIndex(n=>n&&n.key===key);if(i<0){i=names.push({key,node,part})-1;paints[i]=new T.MeshBasicMaterial({color:new T.Color().setRGB(i/255,0,1,T.LinearSRGBColorSpace),toneMapped:false,side:T.DoubleSide})}return i}
 function part(node,o){
  const A=sov[node];if(A){if(under(o,A.box)||under(o,A.lid))return 'head';return [A.cap,A.nut,A.tin,A.coils.old?.g,A.coils.fresh?.g,A.b.tube,A.b.vent,A.b.box].some(g=>g&&under(o,g))?'coil':'body'}
  if(node==='pos'&&under(o,pos.cover)){const i=pos.screws.findIndex(s=>under(o,s));return i>=0&&tracks.cover.u<.01?'screw'+i:'cover'}
  return node==='bkv'&&under(o,bkv.lid)?'cover':'body';
 }
 // Плата, клеммы и экран слиты в один меш, их различает место касания.
 function refine(hit,x,y){
  if(hit.part!=='body'||!(hit.node==='pos'&&tracks.cover.u>.5||hit.node==='bkv'&&tracks.bkv.u>1))return hit;
  ray.setFromCamera({x:2*x/W-1,y:1-2*y/H},camera);const g=hit.node==='pos'?B.posG:B.lsbG,h=ray.intersectObject(g,true).find(h=>!h.object.isInstancedMesh&&!h.object.userData.ghost&&!(h.object.material.transparent&&!h.object.material.map));
  if(!h)return hit;const q=g.worldToLocal(h.point.clone());
  if(hit.node==='pos'){if(q.z>44&&Math.abs(q.y)<47)hit.part=q.x<-36&&q.x>-83?'term':q.x>-34&&q.x<78?'lcd':'body'}
  else if(q.z<-20&&q.y>12&&q.y<40&&Math.hypot(q.x,q.z)<50)hit.part='term';
  return hit;
 }
 function scan(x,y){
  const back=[],hidden=[],bg=scene.background,busyMat=(o,m)=>{back.push([o,o.material]);o.material=m};
  scene.traverse(o=>{
   if(!o.isMesh||!o.visible)return;
   const m=o.material;if(o.isInstancedMesh||o.userData.ghost||m.transparent&&!m.map||lines.some(l=>o===l.wire||under(o,l.g))){hidden.push(o);o.visible=false;return}
   const w=where.find(([g])=>under(o,g));busyMat(o,w?paints[number(w[1],part(w[1],o))]:paints[number('','')])});
  camera.setViewOffset(W,H,x-R-.5,y-R-.5+(drift.bottom-drift.top)/2,PAD,PAD);camera.updateProjectionMatrix();
  scene.background=null;renderer.setRenderTarget(patch);renderer.clear();renderer.render(scene,camera);renderer.readRenderTargetPixels(patch,0,0,PAD,PAD,pixels);renderer.setRenderTarget(null);scene.background=bg;
  for(const [o,m] of back)o.material=m;for(const o of hidden)o.visible=true;
  camera.setViewOffset(W,H,0,(drift.bottom-drift.top)/2,W,H);camera.updateProjectionMatrix();
  // Для каждой детали — ближайшая к пальцу точка.
  const found=new Map();for(let j=0;j<PAD;j++)for(let i=0;i<PAD;i++){const k=4*(j*PAD+i),n=names[pixels[k]];if(!n?.node)continue;const dx=i-R,dy=R-j,d=Math.hypot(dx,dy),old=found.get(n);if(d<=R&&(!old||d<old.d))found.set(n,{node:n.node,part:n.part,d,x:x+dx,y:y+dy})}
  return [...found.values()].sort((a,b)=>a.d-b.d);
 }
 // Палец шире детали: рядом с касанием сначала ищутся винт и катушка открытого узла, на общем виде — небольшой узел, а не привод за ним.
 function pick(x,y){
  const list=scan(x,y),f=now.node,at=list[0]?.d<.8?list[0]:null,big=h=>h.node==='act'||h.node==='valve';
  const best=f==='pos'&&list.find(h=>h.node==='pos'&&/^screw/.test(h.part))||sov[f]&&(!at||at.node===f)&&list.find(h=>h.node===f&&h.part==='coil'&&h.d<(at?12:R))||(at&&!big(at)?at:null)||list.find(h=>!big(h)&&(!at||h.d<16))||list[0];
  return best?refine({node:best.node,part:best.part},best.x,best.y):null;
 }
 const px=(o)=>{const p=o.getWorldPosition(V()).project(camera);return {x:(p.x+1)*W/2,y:(1-p.y)*H/2,visible:p.z<1&&Math.abs(p.x)<=1&&Math.abs(p.y)<=1}};
 // Короткая подсветка выбранного: загорается и гаснет, цвет детали остаётся настоящим.
 let lit=null;const LIT=new T.Color(0x2f8fff);
 function flash(hit){
  dim();const A=sov[hit.node],list=A?hit.part==='coil'?[A.cap,A.nut,A.tin]:hit.part==='head'?[A.box,A.lid]:[A.holder]:hit.node==='pos'?/^screw/.test(hit.part)?[pos.screws[+hit.part.slice(5)]]:hit.part==='cover'?[pos.cover]:[]:
   hit.node==='bkv'?hit.part==='cover'?[bkv.lid]:hit.part==='term'?[at['Клеммник'].obj]:[B.lsbG]:where.filter(w=>w[1]===hit.node&&w[0]!==B.top).map(w=>w[0]);
  const mats=new Map(),swap=[];
  for(const g of list)g.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||Array.isArray(m.material)||!m.material.emissive||m.material.transparent)return;if(!mats.has(m.material)){const k=m.material.clone();k.userData.e=m.material.emissive.clone();mats.set(m.material,k)}swap.push([m,m.material]);m.material=mats.get(m.material)});
  lit={t:0,mats,swap};dirty=true;
 }
 function dim(){if(!lit)return;for(const [m,was] of lit.swap)m.material=was;for(const k of lit.mats.values())k.dispose();lit=null}
 function glow(dt){if(!lit)return false;lit.t+=dt;const k=.3*Math.min(1,lit.t/.09)*(1-S(lit.t,.2,.85));if(lit.t>.9||calm.matches&&lit.t>.35){dim();return true}for(const m of lit.mats.values())m.emissive.copy(m.userData.e).lerp(LIT,k);return true}
 let down=null,last=null;
 canvas.addEventListener('pointerdown',e=>{if(e.button||e.isPrimary===false){down=null;return}down={x:e.clientX,y:e.clientY,t:e.timeStamp}});
 canvas.addEventListener('pointermove',e=>{if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>9)down=null});
 canvas.addEventListener('pointercancel',()=>{down=null});
 canvas.addEventListener('pointerup',e=>{
  const d=down;down=null;if(!d||e.timeStamp-d.t>450||!W||!view)return;tapped=performance.now();
  const b=canvas.getBoundingClientRect();scene.updateMatrixWorld();const h=pick(d.x-b.left,d.y-b.top);
  const twice=last&&e.timeStamp-last.t<450&&Math.hypot(d.x-last.x,d.y-last.y)<28;
  if(twice&&/^screw/.test(h?.part||'')){last=null;flash(h);onPick?.({node:h.node,part:h.part,kind:'double'});return}
  // Второе касание того же места вне винта ничего нового не сообщает.
  if(twice&&h&&last.key===h.node+h.part){last=null;return}
  last={x:d.x,y:d.y,t:e.timeStamp,key:h?.node?h.node+h.part:''};
  if(h?.node){flash(h);onPick?.({node:h.node,part:h.part,kind:'tap'})}else onPick?.({node:null,part:null,kind:'tap'});
 });

 // ---------- воздух наружу, стрелки, экран ----------
 let screen,screenKey='',old=null;// screen — что сейчас на панели (panel.screen); пока не задан, ЖКИ показывает ход и задание сам
 function live(v,dt){
  const r=v.o,air=Math.max(0,r.qB);
  mechanism(r.a);
  B.fr.needle.rotation.z=2.3-4.6*clamp(r.pSup/10);
  const P=pos.P,on=r.powered!==false;P.update({sup:r.pSupPos,out:r.pPos,sp:r.sp??0,x:r.a,mA:r.i});
  P.show.state(screen!==undefined?screen:on?{what:'PV',value:(100*r.a).toFixed(1),text:'SV '+(100*clamp((r.i-4)/16)).toFixed(1),flags:'○',lit:['RUN']}:null);
  B.vents.booster.update(dt,-r.qB);B.vents.sovP.update(dt,r.ex2);B.vents.sovR.update(dt,r.ex1);B.vents.pos.update(dt,-r.qRelay);B.vents.leak.update(dt,-r.qLeak);
  return Math.abs(r.qB)>.2||r.ex1>.2||r.ex2>.2||r.qRelay<-.2||r.qLeak<-.05||air>.2;
 }
 const keyOf=v=>{const r=v.o,f=(x,n=2)=>(+x||0).toFixed(n);return [f(r.a,4),f(r.pSup),f(r.pSupPos),f(r.pPos),f(r.pAct,1),f(r.i),f(r.sp,3),r.powered,v.cfg?.bkv?.camShiftDeg].join()};
 let clock=0,tail=0,ready=false,lastKey='';const sharp=MachineKit.sharp();
 function render(v){
  if(!v)return;view=v;
  const t=performance.now(),dt=clock?Math.min(.1,(t-clock)/1000):0;clock=t;
  for(const id of SOV){const A=sov[id];if((v.coil?.[id]?.stage||'in')==='in'&&!tracks[id+'.coil'].on&&!busy.length)A.burnt=!!v.cfg?.[id]?.coilBurnt}
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const sized=w!==W||h!==H;if(sized){const first=!W;W=w;H=h;if(first||!touched)frame(true);dirty=true}
  for(const k of ['top','bottom'])if(drift[k]!==inset[k]){drift[k]=calm.matches||!ready?inset[k]:drift[k]+(inset[k]-drift[k])*(1-Math.exp(-dt/.12));if(Math.abs(drift[k]-inset[k])<.5)drift[k]=inset[k];dirty=true}
  if(pending&&t-tapped>500)margins();
  settle(!ready,dt);
  if(advance(dt))dirty=true;
  if(hand.step())dirty=true;
  const step=glide.step();if(step){const {k,...q}=step;Object.assign(now,q);now.ld+=hop*Math.sin(PI*k);dirty=true;if(!glide.active){const l=waiting;waiting=[];l.forEach(f=>f())}}
  if(fly(dt))dirty=true;if(glow(dt))dirty=true;
  if(sharp.step(hand.held||glide.active||busy.length>0,Math.min(2,1250/Math.max(w,h))))dirty=true;
  const sim=old===null||v.t<old?0:Math.min(.25,v.t-old);old=v.t;
  const r=v.o,active=Math.abs(r.qB)>.2||r.ex1>.2||r.ex2>.2||r.qRelay<-.2||r.qLeak<-.05;tail=active?1.2:Math.max(0,tail-dt);
  const key=keyOf(v);if(key!==lastKey||tail>0&&sim>0){dirty=true;lastKey=key}
  if(!dirty){finish();return}
  dirty=false;
  const ratio=sharp.ratio;if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(Math.floor(w*ratio),Math.floor(h*ratio),false);
  for(const n in tracks)tracks[n].pose(tracks[n].u);
  for(const id of SOV)poseSov(sov[id]);
  live(v,sim);
  const d=Math.exp(now.ld)/1000;basis(now.az,now.el);
  camera.aspect=w/h;camera.near=Math.max(.01,d*.08);camera.far=d+4;camera.position.set(now.x/1000,now.y/1000,now.z/1000).addScaledVector(cam.f,d);camera.up.copy(cam.u);camera.lookAt(now.x/1000,now.y/1000,now.z/1000);
  camera.setViewOffset(w,h,0,(drift.bottom-drift.top)/2,w,h);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  renderer.render(scene,camera);finish();
  if(!ready){ready=true;onReady?.()}
 }
 renderer.localClippingEnabled=false;
 MachineKit.guard(canvas,{renderer,scene,light:'night',redraw(){dirty=true}});
 return {render,focus,play,probe,
  inset(o={}){pending={...pending,...o};if(performance.now()-tapped>500)margins()},
  get current(){return now.node},get busy(){return busy.length>0||queue.length>0},
  anchor(name){const s=place(name,meterMode);if(s){const a=px(s.a),b=px(s.b);return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,visible:a.visible&&b.visible}}
   const b=size[name]?size[name].getCenter(V()):sov[name]?sov[name].c.clone().add(V(20,40,0)):null;if(!b)return {x:0,y:0,visible:false};const o=new T.Object3D();o.position.copy(b.multiplyScalar(.001));return px(o)},
  // ЖКИ позиционера: state — panel.screen, null — прибор без питания.
  lcd(state){const k=JSON.stringify(state);if(k===screenKey||state===undefined)return;screenKey=k;screen=state;dirty=true},
  redraw(){dirty=true},
  // Для проверок раскадровки.
  stage:{renderer,scene,camera,tracks,now,pick,root,sov,pos,bkv}};
}
return {create};
})();
