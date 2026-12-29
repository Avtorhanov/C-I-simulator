/*
 * Газоанализаторы АТОМ, ЭРИС Advant 2 и ДГС ЭРИС-210, мм, Y вверх, +z — лицо прибора; масштаб .001 м.
 * По РЭ АТОМ: габарит 120 × 152 × 105, проушины Ø7 на 97 мм (рис. 2); состав и порядок разборки
 * (рис. 3, 22, 48); тыльная сторона электронного модуля — клеммник «+ S −», 2-штырьковый джампер,
 * 5-контактный разъём сенсора, паз (рис. 23); маска с боковыми вырезами (рис. 34).
 * По РЭ Advant 2: габарит 145 × 232,5 × 111, отверстия на 126 мм (рис. 2); состав (рис. 5, 24);
 * лицевая панель (рис. 6); модуль внешней коммутации — ряд клемм «F 1 2 / + S − / A B», 2-рядный
 * межплатный разъём, 4 винта (рис. 18, 19); барьер искрозащиты и реле (с. 11).
 * Условно, РЭ этого не показывает: разводка и номиналы плат, расположение микросхем, внутренняя
 * оптика IR и слои EC, глубины внутри корпуса, цвета жил, разъём жгута сенсора на плате коммутации.
 * Разрез: вертикальная плоскость через ось прибора, левая половина корпуса снята, платы целые.
 * ДГС ЭРИС-210 — РЭ v8.6: габарит 145 × 230,5 × 110, тот же ряд корпусов, один сенсор, лицевая панель
 * без экрана (рис. 6), электронный модуль с дуговой ручкой. Плата светодиодов показана условно.
 * Разборка (core/dismantle.js): порядок по РЭ — АТОМ, п. 10.3, 14.2.3 и 15.1, рис. 22, 48; Advant, п. 12.1 и 18.5, рис. 15, 24;
 * ДГС ЭРИС-210, п. 12.1, 13.1 и 17.5, рис. 15, 24. Условно: винты и снятие модуля коммутации, отвод жил, раскрытие электронного модуля.
 * Polytron 8310 — корпус в poly-view.js, лицо в poly-face.js.
 * Динамика сигнала и потеря связи с сенсором — в model.js.
 */
function gasView(canvas){
 const T=THREE,{GEO:G,MAT:M,studioEnvironment,section}=MachineKit,pi=Math.PI;
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 renderer.localClippingEnabled=true;renderer.toneMapping=T.ACESFilmicToneMapping;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.005,4);
 scene.environment=studioEnvironment(renderer,'night');
 for(const [color,power,x,y,z] of [[0xfff6e8,2.1,-3,6,5],[0xb5dcff,2.35,4,3,-4]]){
  const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
 }
 scene.add(new T.HemisphereLight(0xe4f6ff,0x768cae,.55));
 const steel=M.stainless({roughness:.5}),dark=M.steelDark(),gold=M.brass({cap:0xe0ab45}),
  rubber=M.rubber({cap:0x3b4650}),white=M.satin({color:0xe9e9e6}),black=M.plastic({color:0x14181f,cap:0x4a5866}),
  resin=M.satin({color:0x232c36,cap:0x5d6b78}),gel=M.satin({color:0x3f8fc4,cap:0x5db4e6}),ptfe=M.satin({color:0xf2f4f4,cap:0xf4f7f7}),
  carbon=M.satin({color:0x0c0e10,cap:0x1b1f23}),tag=M.satin({color:0xb9c1c6}),sinter=M.castIron({cap:0x8e8372}),
  glass=M.glass({transmission:0,opacity:.11,depthWrite:false});
 const beam=new T.MeshBasicMaterial({color:0xff7a2e,transparent:true,opacity:.42,depthWrite:false,toneMapped:false});
 const {board}=MachineKit,models={},wire={red:0xd2322a,black:0x20252a,blue:0x2467c9,yellow:0xe8c51f,green:0x2f9e4f,white:0xe6e8e6,brown:0x7a4a26,grey:0x8a949b,orange:0xe07a1c,violet:0x7b4fb3};
 // Детали вне плат: собственные мм-координаты, без текстолита. Сечением не режутся.
 function loose(fill){const b=board({w:1,h:1,px:1,traces:0});fill(b);const g=b.build(),pcb=g.children[0];g.remove(pcb);pcb.geometry.dispose();return g}
 // Резьба: наружная (dir = 1) или внутренняя (−1), профиль для тела вращения.
 const thread=(r,y0,y1,dir=1,pitch=2)=>{const p=[],n=Math.round(Math.abs(y1-y0)/pitch),k=(y1-y0)/n;for(let i=0;i<n;i++)p.push([r-dir*1.1,y0+k*(i+.08)],[r,y0+k*(i+.5)]);p.push([r-dir*1.1,y1]);return p};
 // Сектор стенки корпуса между углами a0…a1 с гладкими нормалями: окна под вводы остаются открытыми.
 function wall(ro,ri,depth,a0,a1){
  const sh=new T.Shape();sh.absarc(0,0,ro,a0,a1,false);sh.absarc(0,0,ri,a1,a0,true);
  const g=new T.ExtrudeGeometry(sh,{depth,bevelEnabled:false,curveSegments:48}),p=g.attributes.position,n=g.attributes.normal;
  for(let i=0;i<p.count;i++){if(Math.abs(n.getZ(i))>.5)continue;const x=p.getX(i),y=p.getY(i),l=Math.hypot(x,y),d=(n.getX(i)*x+n.getY(i)*y)/l;if(Math.abs(d)>.8)n.setXYZ(i,Math.sign(d)*x/l,Math.sign(d)*y/l,0)}
  return g.translate(0,0,-depth/2);
 }
 const poly=pts=>{const s=new T.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s};
 const hole=(sh,pts)=>{const h=new T.Path();if(pts.length===3)h.absarc(...pts,0,2*pi,true);else pts.forEach(([x,y],i)=>i?h.lineTo(x,y):h.moveTo(x,y));sh.holes.push(h);return sh};
 const rect=(x,y,w,h)=>[[x-w/2,y-h/2],[x-w/2,y+h/2],[x+w/2,y+h/2],[x+w/2,y-h/2]];
 const slab=(sh,depth)=>new T.ExtrudeGeometry(sh,{depth,bevelEnabled:false,curveSegments:48});
 // Предупредительная надпись по кольцу крышки.
 function warning(r0,r1){
  const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d'),k=1024/(2*r1),s='ОТКРЫВАТЬ, ОТКЛЮЧИВ ОТ СЕТИ';
  g.translate(512,512);g.fillStyle='#ffffffd8';g.font='700 '+5.2*k+'px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';
  [...s].forEach((ch,i)=>{g.save();g.rotate((i-(s.length-1)/2)*.098);g.fillText(ch,0,-(r0+r1)/2*k);g.restore()});
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  return new T.Mesh(new T.RingGeometry(r0,r1,96),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,clippingPlanes:steel.clippingPlanes,clipIntersection:true}));
 }
 const TWIST=.314,PULL=66;// АТОМ: поворот электронного модуля «до щелчка» (угол условный) и выход на проводах, мм
 // Оснастка сборки: детали одного материала, смещения и узла (zone) сливаются в один меш.
 const v0=[0,0,0];
 function rig(body){
  const parts=[],labels=[],bins=new Map();
  // Деталь для слияния: один меш на материал, смещение и признак «оболочка».
  function put(mat,geo,{p=v0,r:q=v0,move=v0,shell=false}={}){
   const g=geo.index?geo.toNonIndexed():geo.clone();
   g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...p),new T.Quaternion().setFromEuler(new T.Euler(...q)),new T.Vector3(1,1,1)));
   const key=mat.uuid+move+shell+R.zone;if(!bins.has(key))bins.set(key,{mat,move,shell,zone:R.zone,list:[]});bins.get(key).list.push(g);
  }
  const axial=(mat,geo,z=0,o={})=>put(mat,geo,{...o,p:[0,0,z],r:[pi/2,0,0]});
  // Провода с несколькими положениями: fill(b, k) строит k-е, между ними форма меняется плавно.
  const bend=(name,n,fill)=>{R.zone=name;const f=Dismantle.flex([...Array(n).keys()].map(k=>loose(b=>fill(b,k))));add(f.obj);R.zone='';return f};
  const add=(obj,move=v0,p=v0)=>{obj.position.set(...p);body.add(obj);parts.push({obj,at:p,move,zone:R.zone});return obj};
  const label=(text,p,move,right,modes)=>labels.push({text,p,move,right,modes});
  function merge(){
   for(const {mat,move,shell,zone:own,list} of bins.values()){
    let n=0;for(const g of list)n+=g.attributes.position.count;const o=new T.BufferGeometry();
    for(const [k,w] of [['position',3],['normal',3],['uv',2]]){const a=new Float32Array(n*w);let i=0;for(const g of list){a.set(g.attributes[k].array,i);i+=g.attributes[k].array.length}o.setAttribute(k,new T.BufferAttribute(a,w))}
    list.forEach(g=>g.dispose());
    add(new T.Mesh(o,mat),move);Object.assign(parts.at(-1),{mat,zone:own,ghost:shell?new T.MeshPhongMaterial({color:mat===glass?0xffffff:mat.color,opacity:mat===glass?.03:.13,transparent:true,depthWrite:false}):null});
   }
  }
  const R={zone:'',parts,labels,put,axial,bend,add,label,merge};return R;
 }
 // dual — семейство корпуса 145 мм (Advant 2 и ДГС ЭРИС-210), led — исполнение без экрана с одним сенсором.
 function build(id){
  if(id==='polytron')return polyBody({T,G,M,pi,scene,board,rig,loose,thread,wall,poly,hole,rect,slab,wire,steel,dark,gold,rubber,white,black,resin,ptfe,tag,sinter,glass,beam});
  const dual=id!=='atom',led=id==='dgs';
  const body=new T.Group();body.scale.setScalar(.001);scene.add(body);
  const paint=M.paint({color:dual?0xffbd00:0x0072ce,roughness:.52,clearcoat:.28});
  const r=dual?52:47,ri=r-7,back=dual?-30:-29,front=dual?81:76,top=dual?61:60,bottom=dual?-171.5:-92;
  const R=rig(body),{parts,labels,put,axial,bend,add,label}=R;
  let power,plug;
  // Порядок расхождения — рис. 3 и 22 РЭ АТОМ, рис. 5 РЭ Advant 2.
  // Электронный модуль раскрыт дальше, чем при обслуживании: стакан, основная плата, плата OLED, маска.
  const lid=[0,0,dual?232:192],mod=[0,0,dual?78:50],pcb=[0,0,mod[2]+(dual?38:36)],oledM=[0,0,pcb[2]+(dual?24:22)],maskM=[0,0,oledM[2]+(dual?20:18)],F={move:maskM,shell:true},com=[0,0,48],sen=[0,dual?-52:-36,0],cap=[0,dual?-94:-74,0],hood=[0,-142,0];

  // ---------- Корпус: задняя чаша, средний пояс с окнами вводов, передний пояс с резьбой
  const zb=14,gy=dual?37:21,gr=dual?9:11,L={shell:true};
  const down=Math.asin((dual?13:14)/r),g0=dual?.62:.3,g1=dual?1.1:.82;
  axial(paint,G.lathe([[0,back+5],[r-15,back+5],[r-5,back+7.5],[r-1,back+11],[r,back+15],[r,-zb],[ri,-zb],[ri,back+15],[ri-1.5,back+12],[ri-5,back+11],[0,back+11]]),0,L);
  for(const [a,b] of [[-pi/2+down,g0],[g1,pi-g1],[pi-g0,1.5*pi-down]])put(paint,wall(r,ri,2*zb-.12,a,b),L);
  axial(paint,G.lathe([[ri,zb],[r,zb],[r,23],[r-1,24],...thread(r-3.4,25,45),[r-5,46],[ri,46]]),0,L);
  axial(rubber,G.tube(r-1.2,r-4,2),25,L);
  // Монтажная пластина с проушинами.
  const pitch=dual?63:48.5,ear=dual?0:-28,ring=[[-pitch,ear],[pitch,ear]];
  const plate=dual?new T.Shape():poly([[-34,6],[-46,-14],[-58,-22],[-60,-34],[-56,-39],[-30,-39],[-20,-44],[20,-44],[30,-39],[56,-39],[60,-34],[58,-22],[46,-14],[34,6]]);
  if(dual){plate.moveTo(-pitch,-9.4);plate.lineTo(-44,-15);plate.lineTo(44,-15);plate.lineTo(pitch,-9.4);plate.absarc(pitch,0,9.4,-pi/2,pi/2,false);plate.lineTo(44,15);plate.lineTo(-44,15);plate.lineTo(-pitch,9.4);plate.absarc(-pitch,0,9.4,pi/2,1.5*pi,false)}
  for(const c of ring)hole(plate,[...c,3.5]);
  put(paint,slab(plate,dual?7:9),{p:[0,0,back],shell:true});
  for(const [x,y] of ring)put(steel,G.tube(6,3.5,.8),{p:[x,y,back+(dual?7.4:9.4)],r:[pi/2,0,0],shell:true});
  // Площадка с вогнутым основанием по корпусу и шильд.
  const saddle=(w,y,d)=>{const q=r+.2,h=Math.sqrt(q*q-w*w/4),sh=new T.Shape(),a=Math.asin(w/2/q);sh.moveTo(-w/2,y-2);sh.lineTo(-w/2,h);sh.absarc(0,0,q,pi/2+a,pi/2-a,true);sh.lineTo(w/2,y-2);sh.lineTo(w/2-2,y);sh.lineTo(2-w/2,y);sh.closePath();return slab(sh,d).translate(0,0,-d/2)};
  if(dual){
   put(paint,saddle(78,60.4,36),L);
   put(tag,G.rbox(70,1,31,.4),{p:[0,top,0],shell:true});
   for(const x of [-31,31])put(dark,G.disc(1.8,1,.3,16),{p:[x,top+.8,0],shell:true});
  }else{
   put(paint,saddle(46,52.5,27),{p:[0,0,-1],shell:true});
   for(const x of [-15,15])put(paint,G.rbox(6,12,7,1.5),{p:[x,52,-12],shell:true});
   put(tag,slab(poly([[-22,-13],[22,-13],[26,-6],[26,8],[19,15],[-19,15],[-26,8],[-26,-6]]),1.2),{p:[0,55.5,-13],r:[-.62,0,0],shell:true});
  }
  const plateText=loose(b=>{b.box(0,0,dual?52:34,.2,.1,0x55616b);for(let i=0;i<4;i++)b.box(-2,-3-i*3,(dual?48:32)-i*5,.7,.12,0x55616b);b.box(0,6,dual?50:36,5,.12,0xc4ced4,{label:'ГАЗОАНАЛИЗАТОР',ink:'#22303a'})});
  plateText.userData.whole=true;plateText.rotation.x=dual?-pi/2:-.62;add(plateText,v0,dual?[0,top+.4,2]:[0,56.4,-11.8]);
  // Боковые вводы: слева заглушка, справа кабельный ввод с кабелем. Окна в стенке открыты.
  for(const d of [-1,1]){
   const a=dual?37:35,o={r:[0,0,-pi/2],shell:true},ro=dual?16:19.5;
   put(paint,G.lathe([[gr+1.1,-a],[ro,-a],...[[ro,-60],[ro-1,-61],[gr+1.1,-61]],...thread(gr,-60,-a-3,-1)].map(([q,y])=>[q,y*-d])),{...o,p:[0,gy,0]});
   if(!dual)put(paint,G.tube(17.5,gr+1.1,5),{...o,p:[d*33.6,gy,0]});
  }
  put(dark,G.lathe([[0,-50],[gr-.4,-50],...thread(gr-.3,-50,-60),[gr+3,-61],[gr+3,-64],[5,-64],[5,-60],[0,-60]].map(([q,y])=>[q,-y])),{p:[0,gy,0],r:[0,0,pi/2],shell:true});
  const X={r:[0,0,-pi/2],shell:true},gx=h=>({...X,p:[h,gy,0]});
  put(steel,G.lathe([[4.2,48],...thread(gr-.3,48,61),[gr+.4,61],[4.2,61]]),gx(0));
  put(steel,G.disc(gr+4.5,7,.8,6,4.2),gx(64.8));put(rubber,G.tube(gr+1,4.2,1.4),gx(61.4));
  put(steel,G.lathe([[4.2,68.3],[gr+1.5,68.3],[gr+1.5,71],[gr-1,75],[6,78],[4.2,78]]),gx(0));
  put(black,G.disc(4.1,56,.4,40),gx(66));

  // ---------- Крышка: внутренняя резьба, стекло, рёбра, стопорный винт
  const C={move:lid,shell:true};
  axial(paint,G.lathe([...thread(r-3.1,45,28,-1).map(([q,y])=>[q,y]),[r-3,26.4],[r+1.6,26.4],[r+3,28.5],[r+3,front-9],[r-.5,front-1.5],[r-3,front],[r-14,front],[r-15,front-1.2],[r-15,front-4],[r-10,front-4],[r-10,front-12],[r-6,front-13],[r-6,46],[r-3,46]]),0,C);
  axial(glass,G.disc(r-10.3,6),front-7.2,C);
  axial(rubber,G.tube(r-10.1,r-13,1),front-10.8,C);axial(dark,G.lathe([[r-13,-.8],[r-10,-.8],[r-10,.8],[r-13,.8]]),front-11.9,C);
  const n=dual?8:12;
  for(let i=0;i<n;i++){
   const a=2*pi*(i+.5*!dual)/n,h=front-(dual?40:42);
   put(paint,G.rbox(dual?11:8.5,5.4,h,1.6),{p:[Math.sin(a)*(r+2.2),Math.cos(a)*(r+2.2),front-6-h/2],r:[0,0,-a],...C});
   if(!dual)put(paint,G.rbox(3.4,8,1.6,.7),{p:[Math.sin(a)*(r-4.8),Math.cos(a)*(r-4.8),front],r:[0,0,-a],...C});
  }
  const la=dual?-1.15:-.95,lx=Math.cos(la)*(r+5),ly=Math.sin(la)*(r+5);
  put(paint,G.rbox(11,10,9,2),{p:[lx,ly,31.5],r:[0,0,la+pi/2],...C});
  R.zone='Стопорный винт';put(steel,G.lathe([[0,-8],[2.4,-8],[2.4,1],[4.1,1],[4.1,5],[2,5],[2,2.6],[0,2.6]],6),{p:[lx,ly,32],r:[-pi/2,0,0],...C});R.zone='';
  const say=warning(r-13.5,r-2.5);if(!dual)say.rotation.z=.13;say.userData.paint=true;add(say,lid,[0,0,front+(dual?.12:.9)]);

  // ---------- Винт заземления снаружи на горловине
  const ex=dual?37:19,ey=dual?-41:-52;
  put(paint,G.rbox(13,11,11,2),{p:[ex+(dual?-3:5),ey+(dual?3:0),-4],shell:true});
  put(steel,G.disc(4.4,1.2,.2,32),{p:[ex+(dual?4:12),ey,-4],r:[0,0,pi/2],shell:true});
  put(gold,G.rbox(1.4,12,7,.4),{p:[ex+(dual?5.2:13.2),ey+1,-4],shell:true});
  put(steel,G.disc(3.4,3.4,.4,6),{p:[ex+(dual?7.4:15.4),ey,-4],r:[0,0,pi/2],shell:true});

  // ---------- Электронный модуль: чёрный корпус, основная плата, плата OLED, маска
  const tr=ri-1.6,z0=dual?13:14.5,zf=54,E={move:mod,shell:true};
  axial(black,G.lathe([[tr-2.2,z0],[tr-1,z0],[tr,z0+1.2],[tr,zf-5],[tr-1.4,zf-3.8],[tr-1.4,zf],[tr-4,zf],[tr-4,zf-2.4],[tr-2.2,zf-3]]),0,E);
  const back0=new T.Shape();back0.absarc(0,0,tr-2.2,0,2*pi,false);
  if(dual)hole(back0,rect(0,-22,33,10));
  else{hole(back0,rect(-17,-1,19,10));hole(back0,rect(-5.5,9,7.4,5))}
  put(black,slab(back0,2),{p:[0,0,z0],...E});
  // Маска. У АТОМ — с боковыми вырезами (рис. 34), сквозь них виден корпус модуля.
  const fr=tr-4.4,mask=new T.Shape();
  if(dual)mask.absarc(0,0,fr,0,2*pi,false);
  else{const {angle:a,neck}=GAS_MASK;mask.absarc(0,0,fr,a,pi-a,false);mask.quadraticCurveTo(-fr*neck,0,-Math.cos(a)*fr,-Math.sin(a)*fr);mask.absarc(0,0,fr,pi+a,2*pi-a,false);mask.quadraticCurveTo(fr*neck,0,Math.cos(a)*fr,Math.sin(a)*fr)}
  axial(resin,G.disc(tr-4.2,1.2,.1),zf-1.8,F);
  put(black,slab(mask,1),{p:[0,0,zf-1.2],...F});
  const face=document.createElement('canvas');face.width=face.height=1024;
  const texture=new T.CanvasTexture(face);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
  const fg=new T.ShapeGeometry(mask,64),uv=fg.attributes.uv,fp=fg.attributes.position;
  for(let i=0;i<uv.count;i++)uv.setXY(i,fp.getX(i)/fr/2+.5,fp.getY(i)/fr/2+.5);
  const display=add(new T.Mesh(fg,new T.MeshBasicMaterial({map:texture,toneMapped:false})),maskM,[0,0,zf+.06]);
  // Плата дисплея: драйвер, кварц и магнитные датчики с тыльной стороны; стекло OLED с лица.
  const ow=dual?58:52,oh=dual?50:44,zo=46;
  const oled=board({w:ow,h:oh,t:1.4,color:'black',seed:31,px:16,traces:60,name:'Плата OLED'})
   .soic(-10,8,{n:16,label:'OLED-ДРВ'}).soic(13,9,{n:8,label:'ПИТ 12 В'}).coil(19,-9,{size:5,label:'100'}).header(0,-15,8,{shroud:false,z:6})
   .soic(-ow/2+3,dual?-5:0,{n:4,w:4,h:2.4,label:'ХОЛЛ',z:1.1}).soic(ow/2-3,dual?-13:0,{n:4,w:4,h:2.4,label:'ХОЛЛ',z:1.1}).soic(0,oh/2-5,{n:4,w:4,h:2.4,label:'ХОЛЛ',z:1.1})
   .text(-10,1,'ПЛАТА ИНДИКАЦИИ',2).fill(16).build();
  // У ДГС ЭРИС-210 вместо OLED — круглая плата с восемью красными светодиодами по кольцу и «Статус».
  const lamps=led?board({r:35,t:1.4,color:'black',seed:33,px:16,traces:70,name:'Плата индикации'})
   .soic(0,2,{n:16,label:'ДРАЙВЕР'}).soic(-6,-25,{n:8,label:'ПИТ 12 В'}).soic(0,24.5,{n:4,w:4,h:2.4,label:'ХОЛЛ',z:1.1}).soic(-19,-11.8,{n:4,w:4,h:2.4,label:'ХОЛЛ',z:1.1}).soic(19,-11.8,{n:4,w:4,h:2.4,label:'ХОЛЛ',z:1.1})
   .header(6,-16,8,{shroud:false,z:6}).text(0,12,'ПЛАТА СВЕТОДИОДОВ',2).fill(18).build():null;
  const pane=lamps||oled;pane.rotation.y=pi;add(pane,oledM,[0,0,zo]);
  if(led){
   add(loose(b=>{for(let i=0;i<8;i++){const a=i*pi/4,x=31.2*Math.sin(a),y=31.2*Math.cos(a);b.box(x,y,3.4,2.8,.6,0xe9ecee,{z:zo+.8}).box(x,y,2,1.6,.9,0xd8432f,{z:zo+1.4})}b.box(-4.6,1.4,3,3,.6,0xe9ecee,{z:zo+.8}).box(-4.6,1.4,1.8,1.8,.9,0x9fe8b8,{z:zo+1.4})}),oledM);
   // Дуговая ручка, за которую вынимают электронный модуль.
   const arc=new T.TubeGeometry(new T.CatmullRomCurve3([[-30,20,zf+.6],[-26,25,zf+5],[0,33.5,zf+7],[26,25,zf+5],[30,20,zf+.6]].map(p=>new T.Vector3(...p))),40,1.5,12);
   put(steel,arc,{move:maskM,shell:true});
  }else add(loose(b=>{b.box(0,dual?.5:0,ow-10,dual?30:25,2.6,0x0a1118,{z:zo+.8});b.box(0,dual?.5:0,ow-16,dual?25:20,.1,0x14252c,{z:zo+3.4,label:'OLED 128 × 64',ink:'#3f7f86'});
   for(const x of dual?[-6,0,6]:[-5,0,5])b.box(x,oh/2-3,1.7,1.4,.9,0xe6eef0,{z:zo+.7}).box(x,oh/2-3,3,1.5,.4,0xd3d8db,{z:zo+.7,metal:true});}),oledM);
  const zm=dual?25:24,M1={r:dual?39.5:34.5,t:1.6,px:18,traces:150,name:'Основная плата'};
  const main=dual?
   // Лицом вперёд. Слева — цифровая часть, она видна в разрезе между дисплеем и платой коммутации.
   board({...M1,seed:12,color:'blue',holes:[[-26,-24,1.6],[26,-24,1.6],[-26,24,1.6],[26,24,1.6]]})
    .qfp(-21,8,{size:11,n:13,label:['MCU','32 бит']}).crystal(-17,20,{label:'8.000'}).soic(-31,-3,{n:8,rot:90,label:'EEPROM'})
    .soic(-19,-7,{n:16,label:'HART-МОДЕМ'}).soic(-29,-15,{n:8,rot:90,label:'ЦАП 4–20'}).soic(-15,-19,{n:8,label:'RS-485'})
    .elcap(7,24,{r:4,h:8,label:'100 35В'}).elcap(17,23,{r:4,h:8,label:'47 µF'}).coil(4,11,{size:8,label:'220'}).soic(15,11,{n:8,label:'DC/DC'}).tant(26,13,{rot:90,label:'22'})
    .box(24,-3,16,7,4.5,0xc7b089,{label:'БАРЬЕР'}).cyl(31,6,1.3,4,0x2a2f33).res(20,-10,{label:'10R'}).res(25,-10,{label:'10R'}).res(30,-10,{label:'10R'})
    .soic(8,-3,{n:8,label:'ИЗОЛЯТОР'}).ffc(4,-15,12,{pitch:1}).led(-27,19,{color:0x35e06b}).text(24,2.6,'Ex i',2.4).text(-16,-28,'MCU / HART',2.2).fill(46).build():
   // Компоненты — к тыльной стороне: разъём сенсора, джампер и клеммник по рис. 23.
   board({...M1,seed:5,color:'green',holes:[[-24,20,1.6],[24,20,1.6],[-24,-20,1.6]]})
    .qfp(17,17.5,{size:9.6,n:12,label:['MCU','32 бит'],z:1.3}).crystal(3,24,{label:'8.000'}).header(17,-1,5,{rows:1,z:8.5,color:0xf0eee3}).jumper(5.5,9,{n:2,on:1,label:''})
    .soic(20,-13,{n:16,label:'HART-МОДЕМ'}).soic(28,5,{n:8,rot:90,label:'ЦАП 4–20'}).coil(5,-6,{size:7,label:'220'}).soic(6,-14.5,{n:8,label:'DC/DC'})
    .elcap(5,-24.5,{r:3.6,h:6,label:'47 35В'}).tant(15,-23,{label:'22'}).soic(-8,20,{n:8,label:'EEPROM'}).led(27,13,{color:0x35e06b})
    .soic(-14,-22,{n:8,label:'СТАБ 3V3'}).coil(-24,8,{size:6,label:'101'}).tant(-25,-8,{rot:90,label:'47'}).text(17,5,'SENSOR',2.1).text(18,-19,'HART / 4–20 мА',1.8).fill(40).build();
  if(!dual)main.rotation.y=pi;
  // Лицевая сторона платы АТОМ: детали под платой индикации. Набор условный.
  if(!dual)add(loose(b=>b.soic(-14,14,{n:8,label:'ОЗУ'}).soic(4,17,{n:16,label:'ДРАЙВЕР'}).soic(-20,-2,{n:8,rot:90,label:'ОУ'}).coil(16,3,{size:6,label:'470'}).elcap(-2,2,{r:4,h:7,label:'22 35В'})
   .tant(9,-5,{label:'10'}).res(-9,-6).res(-5,-6).res(-9,8).cap(-5,8).cap(22,-4).res(22,-8).cap(12,11).led(-26,8,{color:0x35e06b})),pcb,[0,0,zm+.3]);
  add(main,pcb,[0,0,zm]);
  // Стык с платой дисплея: у Advant — плоский шлейф, у АТОМ — межплатный разъём и стойки.
  add(loose(b=>{
   if(dual)b.ribbon([[4,-14,28],[4,-20,30],[4,-27,36],[4,-26,42],[1,-19,43]],12,0xe9ecee,12);
   else{b.box(0,-15,24,5,13,0x17191c,{z:25});for(let i=0;i<8;i++)b.box((i-3.5)*2.54,-15,.64,.64,2,0xe9bd57,{z:37.8,metal:true})}
   for(const [x,y] of dual?[[-24,20],[24,20],[-24,-20],[24,-20]]:[[-21,17],[21,17],[-21,-17],[21,-17]])b.cyl(x,y,2.1,zo-zm-1.5,0xd2b25c,{z:zm+.8,metal:true});
  }),pcb);

  // ---------- Коммутация и провода
  const xs=[];
  if(dual){
   // Модуль внешней коммутации, рис. 18: F, 1, 2 — по три контакта, «+ S −», «A B».
   const zc=-12,b=board({r:43,t:1.6,px:17,seed:3,traces:150,color:'green',holes:[[-31,21,2],[31,21,2],[-29,-21,2],[29,-21,2]],name:'Модуль коммутации'});
   for(const [x,n] of [[-14.9,9],[17,3],[30.4,2]]){b.terminal(x,-3.6,n,{pitch:5,rot:180});for(let i=0;i<n;i++)xs.push(x+(i-(n-1)/2)*5)}
   xs.forEach((x,i)=>{b.text(x,-10,i<9?['О','НЗ','НР'][i%3]:'+S−AB'[i-9],i<9?1.8:2.9);if(i%3===1&&i<9)b.text(x,-13,'F12'[(i-1)/3],2.9)});
   for(let i=0;i<5;i++)b.box((i-2)*2.5,-35,.7,.7,.5,0xe9bd57,{z:6.85,metal:true});
   for(const [x,n] of [[-16,'РЕЛЕ F'],[0,'РЕЛЕ 1'],[16,'РЕЛЕ 2']])b.relay(x,15.6,{w:14.6,h:9,z:9.5,label:n});
   b.optron(-13,26).optron(0,26).optron(13,26).header(0,-22,10,{z:8.5}).box(0,-35,14.9,5.8,6,0xf1efe4).box(0,-35,12.9,4,.08,0x34383a,{z:6.8})
    .soic(20.5,-26,{n:8,label:'RS-485',rot:90}).tant(-21,-28,{label:'22'}).box(22,-15,6,2.4,6,0x2b63b5,{label:''})
    .text(0,-29.4,'ЭЛЕКТРОННЫЙ МОДУЛЬ',1.7).text(-14,-36.5,'СЕНСОР',1.8);
   add(b.fill(26).build(),com,[0,0,zc]);
   const four=[[-31,21],[31,21],[-29,-21],[29,-21]];
   for(const [x,y] of four){R.zone='Винты модуля коммутации';add(loose(q=>q.screw(x,y,{r:3,z:1.6}).cyl(x,y,1.5,8,0xc9cfd3,{z:-7.2,metal:true})),com,[0,0,zc+.3]);R.zone=''}
   for(const [x,y] of four)put(gold,G.tube(3,1.6,6),{p:[x,y,-16],r:[pi/2,0,0]});
   // Ответная часть межплатного разъёма на электронном модуле.
   add(loose(q=>{q.box(0,-22,27.5,7.2,27.5,0x202428,{z:-3.6});for(let i=0;i<10;i++)for(const y of [-23.3,-20.7])q.box((i-4.5)*2.54,y,.7,.7,.7,0xe9bd57,{z:-4.2,metal:true})}),pcb);
   const hues=['red','white','grey','orange','white','grey','violet','white','grey','red','yellow','blue','green','brown'].map(k=>wire[k]);
   // Положения: в клеммах; вынуты вверх; отведены в ввод.
   power=bend('Провода кабеля',3,(q,p)=>xs.forEach((x,i)=>{
    const a=i*2.4,m=i?.95*Math.sqrt(i):0,cy=gy+Math.cos(a)*m,cz=Math.sin(a)*m,k=i/13,end=[[36,cy,cz],[42,cy,cz]];
    q.wire([...[
     [[x,.2,-7.8],[x,4,-7.6],[x*.97+1,8,-3],[x*.93+2,14,1+k],[x*.62+11,24,2+2*k],[24+k*5,33,2+k]],
     [[x*.95+2,9,9+k*3],[x*.95+2,11,9+k*3],[x*.9+3,14,8+k*3],[x*.85+4,19,6+2*k],[x*.6+12,26,4+2*k],[25+k*4,34,2+k]],
     [[29,cy,cz],[30,cy,cz],[31,cy,cz],[32,cy,cz],[33,cy,cz],[34,cy,cz]]
    ][p],...end],hues[i],.72);
   }));
  }else{
   // Клеммник стоит на тыльной крышке модуля, окна — к наклейке.
   const g=loose(b=>{
    b.terminal(-18,1,3,{pitch:5.6,depth:9.5,rot:90,color:0x2a8b57,z:9.5});
    b.box(-4.6,-2,9.6,33,.35,0xf2f3f1);
    b.box(-6.4,5,17,4.6,.05,0xf2f3f1,{rot:90,z:1.16,label:'−   S   +',ink:'#11161a'}).box(-2.4,5,17,3.4,.05,0xf2f3f1,{rot:90,z:1.16,label:'16–36 В',ink:'#11161a'})
     .box(-4.6,-11.5,14,4.6,.05,0xf2f3f1,{rot:90,z:1.16,label:'Зав. №',ink:'#4a545b'});
    b.box(0,-28.5,2.6,11,2.4,0x20262e);
   });g.rotation.y=pi;add(g,mod,[0,0,z0]);
   const shelf=new T.Shape(),q=Math.asin(15/(tr-3.4));shelf.absarc(0,0,tr-3.4,q,pi-q,false);shelf.closePath();
   put(black,slab(shelf,3),{p:[0,0,z0-3],...E});
   // Питание: «+» красный, S жёлтый, «−» синий. Жгут сенсора — фишкой в 5-контактный разъём.
   // Положения: собрано; модуль повёрнут; модуль вынут и висит на проводах; отсоединено.
   const cs=Math.cos(TWIST),sn=Math.sin(TWIST),on=(k,[x,y,z])=>k?[x*cs-y*sn,x*sn+y*cs,z+(k>1?PULL:0)]:[x,y,z];
   power=bend('Провода питания',4,(b,k)=>[[-4.6,'blue'],[1,'yellow'],[6.6,'red']].forEach(([y,c],i)=>{
    const cy=gy+[1.7,-1.5,-1.5][i],cz=[0,1.6,-1.6][i],m=Math.min(k,2),tip=[[13.6,y,10],[11,y,9.6],[4.5,y+1,7]],far=k>1;
    const lead=k<3?tip.map(p=>on(m,p)):[[4+i*7,8+i*2,62],[4+i*7,8+i*2,57],[4+i*6.5,9+i*2,46]];
    b.wire([...lead,far?[6+i*5,14+i,30]:[1+i,y+7,1],far?[14+i*3,19+i,12]:[10,18+i*1.5,-5],[24,cy,cz-2],[36,cy,cz],[42,cy,cz]],wire[c],1);
    const [t,q]=k<3?[on(m,[14.8,y,10]),on(m,[12.2,y,10])]:[[4+i*7,8+i*2,63.4],[4+i*7,8+i*2,60.8]];b.wire([q,t],0xd3d8db,1.05);
   }));
   plug=bend('Фишка сенсора',4,(b,k)=>{
    // Фишка сходит со штырей назад, к корпусу, и опускается.
    const m=Math.min(k,2),rot=k===1||k===2?TWIST*180/pi:0,P=p=>k<3?on(m,p):[p[0]+13,p[1]-20,p[2]+44];
    const part=(x,y,sx,sy,sz,c,z,o)=>{const q=P([x,y,z]);b.box(q[0],q[1],sx,sy,sz,c,{z:q[2],rot,...o})};
    part(-17,-1,14.2,5,5,0xdedac9,9.6);part(-17,2.1,5,1,5.4,0xc9c4b2,9);
    ['red','black','yellow','green','white'].forEach((c,i)=>{const j=i-2,far=k>1;part(-17+j*2.54,-3.55,1,.16,1.6,0xe9bd57,11,{metal:true});
     b.wire([P([-17+j*2.5,-1,10.5]),P([-17+j*2.4,-3.8,7.6]),k===3?[-4+j*2,-24,42]:far?on(2,[-16.5+j*1.9,-10,-6]):on(m,[-16.5+j*1.9,-12,5.6]),far?[-7+j*1.5,-31,20]:[-10+j*1.5,-28,3],[j*1.5,-40,far?3:.6*j],[j*1.7,-46,0]],wire[c],.62)});
    const [hx,hy,hz]=k<2?on(k,[-13.4,-19,2.6]):[-9,-28,28];b.box(hx,hy,8,3.4,4.4,0x1a1e22,{rot:-62,z:hz});
   });
  }

  // ---------- Измерительная часть. Оси сенсоров в плоскости разреза.
  // Детали в столбик: локальная z смотрит вниз (−Y).
  const stack=(move,y,z,fill)=>{const g=loose(fill);g.rotation.x=pi/2;return add(g,move,[0,y,z])};
  const disc=(mat,q,y,h,zc,move,o={})=>put(mat,G.disc(q,h,Math.min(.3,h*.2),64,o.hole||0),{p:[0,y-h/2,zc],move,shell:o.shell});
  const ringY=(mat,a,b,y,h,zc,move)=>put(mat,G.tube(a,b,h,64),{p:[0,y-h/2,zc],move});
  function smallBoard(q,y,zc,move,fill,o={}){
   if(!R.zone&&move===v0){R.zone=dual?'Плата гнёзд сенсоров':'Плата гнезда сенсора';const g=smallBoard(q,y,zc,move,fill,o);R.zone='';return g}const b=board({r:q,t:1.2,px:36,traces:26,seed:q*3|0,...o});fill(b);const g=b.build();g.rotation.x=o.up?-pi/2:pi/2;return add(g,move,[0,y,zc])}
  const pins=(b,q,n=5)=>{for(let i=0;i<n;i++){const a=2*pi*i/n+.6;b.cyl(Math.cos(a)*q,Math.sin(a)*q,.55,7,0xe9bd57,{z:-4.2,metal:true})}};
  // IR: излучатель и пироприёмник смотрят вниз в золочёную камеру, луч дважды отражается.
  function infrared(y,zc,q,h,move){
   R.zone='IR-сенсор';
   ringY(steel,q,q-1,y,h,zc,move);disc(resin,q-1.1,y-.4,1.8,zc,move);
   stack(move,y,zc,b=>{pins(b,q*.62);
    b.cyl(0,-q*.46,2.9,3.2,0xc9ced2,{z:9.6,metal:true}).cyl(0,-q*.46,2.1,1.2,0xffb45a,{z:12.8});b.cyl(0,-q*.46,3.6,.7,0xb8a164,{z:9.2,metal:true});
    b.cyl(0,q*.46,3.6,3.6,0xb9c0c5,{z:9.6,metal:true}).box(0,q*.46,3.4,3.4,.3,0x37265c,{z:13.2});b.cyl(0,q*.46,4.2,.7,0xb8a164,{z:9.2,metal:true});
    for(const s of [-1,1])for(const x of [-1,1])b.cyl(x,s*q*.46,.3,4,0xd3d8db,{z:5.6,metal:true});
   });
   smallBoard(q-1.6,y-5.4,zc,move,b=>b.qfp(0,0,{size:5,n:6,label:'MCU',z:.9}).res(6,4).cap(-6,4).cap(6,-4).res(-6,-4).res(0,7).cap(0,-7),{up:true});
   put(resin,G.tube(q-1.1,q-3,2.6,64),{p:[0,y-9,zc],move});
   const b=y-h+2.4;
   put(gold,G.lathe([[q-1.1,y-14.4],[q-2,y-14.4],[q-2,b+6.4],[q-3.2,b+3.6],[q-5.4,b+1.7],[3.4,b+1],[3.4,b],[q-1.1,b]],72),{p:[0,0,zc],move});
   put(gold,G.disc(3.3,.5,.05,48),{p:[0,y-14.9,zc],move});
   put(sinter,G.disc(3.3,.8,.05,48),{p:[0,b+.4,zc],move});disc(dark,q-1.1,b-.2,1,zc,move,{hole:3.4});
   const e=q*.46,L=[[y-14.2,-e],[b+1.9,-e-.4],[b+1.9,e+.4],[y-13.4,e]];
   for(let i=0;i<3;i++){const [ya,za]=L[i],[yb,zb]=L[i+1],m=new T.Mesh(new T.CylinderGeometry(.8,.8,Math.hypot(ya-yb,za-zb),16),beam);m.rotation.x=Math.atan2(zb-za,yb-ya);m.userData.beam=true;add(m,move,[0,(ya+yb)/2,zc+(za+zb)/2])}
   R.zone='';
  }
  // EC: сверху вниз — потенциостат, электролит, пакет электродов с сепараторами, мембрана.
  function electro(y,zc,q,h,move){
   R.zone='EC-сенсор';
   put(resin,G.lathe([[q,y],[q,y-h],[2,y-h],[2,y-h+2],[q-1.6,y-h+2],[q-1.6,y-2],[0,y-2],[0,y]],72),{p:[0,0,zc],move});
   stack(move,y,zc,b=>{pins(b,q*.6,3);for(const x of [-1,1])b.cyl(x*(q-3),1,.35,21,0xdfe3e6,{z:6,metal:true})});
   smallBoard(q-2,y-6,zc,move,b=>b.soic(0,0,{n:8,label:'ПОТЕНЦИОСТАТ',h:3.4}).res(5,4).cap(-5,4).res(-4,-5).cap(4,-5),{up:true,color:'blue'});
   disc(white,q-1.7,y-9,1.2,zc,move);disc(gel,q-1.7,y-10.3,h-21.7,zc,move);
   let t=y-h+11.2;for(const [m,k] of [[carbon,1.5],[ptfe,1.1],[steel,.9],[ptfe,1.1],[carbon,1.5],[ptfe,1.9]]){disc(m,q-1.7,t,k-.14,zc,move);t-=k}
   ringY(rubber,q-1.7,q-3.4,t,1.1,zc,move);R.zone='';
  }
  if(dual){
   put(paint,G.tube(18,10,21),{p:[0,-55.6,0],shell:true});
   put(steel,G.disc(26,8.7,.7,6,10),{p:[0,-70.6,0],r:[0,pi/6,0],shell:true});
   put(white,G.lathe([[10,-75.2],[31,-75.2],[34,-78],[34,-96],[32,-97],[32,-100],[35,-101],[35,-106],[30.2,-106],...thread(29.2,-105.6,-95.6,-1).map(([a,b])=>[a,b]),[29,-94],[29,-83],[10,-83]]),L);
   for(const z of [-9,9])put(steel,G.disc(1.8,1.2,.2,6),{p:[33.8,-88,z],r:[0,0,pi/2],shell:true});
   // Плата блока Smart-сенсоров с гнёздами под сменные сенсоры.
   smallBoard(27.5,-88,0,v0,b=>{for(const [y,t] of led?[[0,'IR']]:[[13,'IR'],[-13,'EC']]){for(let i=0;i<5;i++){const a=2*pi*i/5+.6;b.cyl(Math.cos(a)*7.3,Math.sin(a)*7.3,1.3,3,0x202428)}b.text(15,y,t,3)}b.soic(-19,0,{n:8,rot:90,label:'КОММ'}).soic(19,0,{n:8,rot:90,label:'СТАБ'})},{px:16,traces:70});
   // Положения: в разъёме платы; снята на себя; опущена в горловину.
   plug=bend('Фишка сенсора',3,(b,k)=>{
    b.box(0,[-35,-35,-57][k],13.6,4.8,3.6,0xdedac9,{z:[-4.6,8,-1.8][k]});
    ['red','black','yellow','green','white'].forEach((c,i)=>{const j=i-2,a=i*1.257,ax=Math.cos(a)*2.4,az=Math.sin(a)*2.4;
     b.wire([...[[[j*2.5,-35,-1.4],[j*2.4,-36.5,1.6],[j*2,-42,1.6],[j*1.3,-50,.6*j],[ax,-62,az]],
      [[j*2.5,-35,11],[j*2.4,-37,14],[j*2,-43,12],[j*1.3,-50,6],[ax,-62,az]],
      [[j*2.5,-57,1.4],[j*2.4,-60.5,.6],[j*1.8,-63,0],[j*1.2,-66,0],[ax,-70,az]]][k],[ax,-76,az],[j*2,-83,0],[j*2,-87,0]],wire[c],.62)});
    b.box(0,-85.2,13,4.4,5,0xf0eee3,{z:-2.5});
   });
   if(led)infrared(-92.5,0,12.5,37,sen);else{infrared(-92.5,13,12,37,sen);electro(-92.5,-13,12,37,sen)}
   const ports=led?[0]:[-13,13];
   // Крышка сенсоров: наружная резьба, дно с двумя фильтрами.
   put(steel,G.lathe([[26.4,-95],...thread(28.8,-95,-105),[28.8,-107],[28.8,-134],[26.4,-134]]),{move:cap,shell:true});
   const base=new T.Shape();base.absarc(0,0,28.8,0,2*pi,false);for(const y of ports)hole(base,[0,y,9]);
   put(steel,slab(base,4.5),{p:[0,-134,0],r:[pi/2,0,0],move:cap,shell:true});
   for(const z of ports)put(sinter,G.disc(8.95,3.2,.2,64),{p:[0,-136.2,z],move:cap});
   const guard=G.drilled('guard');guard.setAttribute('uv',new T.BufferAttribute(new Float32Array(guard.attributes.position.count*2),2));put(black,guard,{move:hood,shell:true});
  }else{
   // Горловина с внутренней резьбой, гнездо сенсора, сменный сенсор, крышка сенсора.
   put(paint,G.lathe([[14.2,-41],[24,-41],[24,-68],[18.4,-68],...thread(17.3,-67.6,-54,-1),[14.2,-53]]),L);
   smallBoard(13.4,-46.5,0,v0,b=>{for(let i=0;i<5;i++){const a=2*pi*i/5+.6;b.cyl(Math.cos(a)*7.75,Math.sin(a)*7.75,1.3,3,0x202428)}b.res(0,0).cap(0,3)});
   put(rubber,G.tube(14.1,12.8,1.2),{p:[0,-48.4,0]});
   infrared(-51,0,12.5,33.5,sen);
   put(steel,G.disc(2,2.4,.3,6),{p:[0,-60,23.6],r:[pi/2,0,0],shell:true});
   put(steel,G.lathe([[13,-55],...thread(17,-55,-68),[17,-69],[24.4,-69],[24.4,-86],[22,bottom],[13.2,bottom],[13.2,-91],[15.2,-91],[15.2,-86],[13,-86]]),{move:cap,shell:true});
   put(sinter,G.disc(15.1,4.8,.2),{p:[0,-88.4,0],move:cap});
   put(rubber,G.tube(19.4,17,1),{p:[0,-68.5,0],move:cap});
   for(let i=0;i<16;i++){const a=2*pi*i/16;put(steel,G.rbox(4.4,14,2.2,.8),{p:[24*Math.sin(a),-78,24*Math.cos(a)],r:[0,a,0],move:cap,shell:true})}
  }
  R.merge();
  // Выноски: текст, точка, смещение разноса, сторона, режимы.
  if(led){
   label('Крышка',[-46,20,62],lid,0,'solid explode');label('Насадка',[30,-125,0],hood,1,'solid explode');
   label('Модуль коммутации',[-22,14,-2],com,0,'cut');label('Модуль коммутации',[-10,-3,0],com,1,'xray explode');
   label('Основная плата',[-21,8,28],pcb,0,'cut explode');label('Электронный модуль',[20,-30,54],mod,0,'xray');label('Лицевая панель',[-20,-26,54],maskM,0,'explode');
   label('Светодиоды',[22,22,47],oledM,1,'explode');label('Плата индикации',[-14,-8,46],mod,1,'cut');label('Ручка',[18,29,59],maskM,1,'solid explode');
   label('Клеммы F · 1 · 2',[-20,-3,-2],com,0,'cut');label('Жгут сенсора',[0,-50,0],v0,0,'cut');
   label('IR: камера',[0,-116,0],sen,1,'cut');label('Фильтр',[0,-136,0],cap,1,'cut explode');label('IR-сенсор',[0,-108,10],sen,0,'explode xray');label('Насадка',[0,-150,24],hood,1,'cut');
  }else if(dual){
   label('Крышка',[-46,20,62],lid,0,'solid explode');label('Насадка',[30,-125,0],hood,1,'solid explode');
   label('Модуль коммутации',[-22,14,-2],com,0,'cut');label('Модуль коммутации',[-10,-3,0],com,1,'xray explode');
   label('Основная плата',[-21,8,28],pcb,0,'cut explode');label('Электронный модуль',[20,-30,54],mod,0,'xray');label('Лицевая панель',[-20,-26,54],maskM,0,'explode');label('Плата OLED',[10,24,46],oledM,1,'explode');label('OLED',[-16,-8,54],mod,1,'cut');
   label('Клеммы F · 1 · 2',[-20,-3,-2],com,0,'cut');label('Жгут сенсоров',[0,-50,0],v0,0,'cut');
   label('IR: камера',[0,-116,13],sen,1,'cut');label('EC: электролит',[0,-108,-13],sen,0,'cut');label('EC: электроды',[0,-121,-13],sen,0,'cut');label('Фильтр',[0,-136,13],cap,1,'cut explode');
   label('IR',[0,-108,20],sen,0,'explode xray');label('EC',[0,-112,-16],sen,1,'explode xray');label('Насадка',[0,-150,24],hood,1,'cut');
  }else{
   label('Крышка',[-40,20,58],lid,0,'solid explode');label('Фильтр',[20,-78,10],cap,1,'solid explode xray');
   label('Электронный модуль',[20,-26,54],mod,0,'xray');label('Лицевая панель',[-20,-20,54],maskM,0,'explode');label('Плата OLED',[8,21,46],oledM,1,'explode');label('Основная плата',[-10,-30,24],pcb,0,'explode');label('Smart-сенсор',[8,-64,8],sen,1,'xray explode');
   label('Клеммник + S −',[20,4,5],mod,0,'cut');label('MCU',[-17,17,21],mod,1,'cut');label('HART-модем',[-24,-13,21],mod,1,'cut');
   label('Разъём сенсора',[-17,-1,9],mod,0,'cut');label('OLED',[-20,4,47],mod,1,'cut');label('Жгут сенсора',[-9,-28,4],v0,0,'cut');
   label('IR: приёмник',[0,-63,6],sen,1,'cut');label('IR: излучатель',[0,-63,-6],sen,0,'cut');label('Фильтр',[0,-88,8],cap,1,'cut');label('Кабель',[70,21,0],v0,1,'xray');
  }
  // Газ идёт к сенсору диффузией: через фильтр в камеру IR или к мембране EC. Размер и скорость меток условные.
  const gas=(led?[[0,-112,0x5dffda]]:dual?[[13,-112,0x5dffda],[-13,-129,0xffb866]]:[[0,-68,0x5dffda]]).map(([z,y1,color],c)=>{
   const y0=dual?-176:-116,yf=dual?-139:-92,lanes=9,st=MachineKit.stream(body,{lanes,per:6,r:.72,len:1.1,color,fast:color,round:3,seed:11+c});
   const path=l=>{const a=l*2.4,k=.4+.6*Math.sqrt((l+.5)/lanes),q=dual?7.6:9.5,at=(y,w)=>[Math.cos(a)*q*k*w,y,z+Math.sin(a)*q*k*w];
    return dual?[[Math.cos(a)*7*k,y0,Math.sin(a)*7*k],[Math.cos(a)*7*k,-160,z*.35+Math.sin(a)*7*k],at(yf,1),at(-130.4,.9),...(c?[]:[at(-129,.28),at(-126,.28)]),at(y1,c?.9:.7)]:[at(y0,1.5),at(yf,1),at(-86,.9),at(-83,.26),at(-80,.26),at(y1,.7)]};
   return (q,dt)=>st.update(dt*.55,q,path,{scale:.55+.6*Math.min(1,q),swirl:()=>.9,key:1});
  });
  // Детали для отдельного просмотра: части с общим смещением разноса — один узел.
  const names=new Map([[lid,'Крышка'],[mod,'Корпус электронного модуля'],[pcb,'Основная плата'],[oledM,led?'Плата индикации':'Плата OLED'],[maskM,'Лицевая панель'],[com,'Модуль коммутации'],[cap,'Крышка сенсора с фильтром'],[hood,'Защитная насадка'],[v0,'Корпус']]);
  const groups=new Map(),rest=o=>{const p=parts.find(p=>p.obj===o);return p.at.map((v,i)=>v-o.position.getComponent(i))};
  for(const p of parts){if(p.obj.userData.beam)continue;const n=p.zone||names.get(p.move);groups.set(n,[...(groups.get(n)||[]),p.obj])}
  const order=['Электронный модуль в сборе','Основная плата','Плата OLED','Плата индикации','Модуль коммутации','IR-сенсор','EC-сенсор',dual?'Плата гнёзд сенсоров':'Плата гнезда сенсора','Лицевая панель','Корпус электронного модуля','Провода питания','Провода кабеля','Фишка сенсора','Винты модуля коммутации','Стопорный винт','Крышка сенсора с фильтром','Защитная насадка','Крышка','Корпус'];
  groups.set(order[0],parts.filter(p=>[mod,pcb,oledM,maskM].includes(p.move)&&!p.zone).map(p=>p.obj));
  const items=[...groups].map(([name,objs])=>({name,objs,rest,assembly:name===order[0]})).sort((a,b)=>order.indexOf(a.name)-order.indexOf(b.name));
  // ---------- План разборки. Смещения в мм от собранного места, стол — вокруг прибора.
  const by=n=>parts.filter(p=>p.zone===n).map(p=>p.obj),of=(...m)=>parts.filter(p=>m.includes(p.move)&&!p.zone).map(p=>p.obj);
  const module=of(mod,pcb,oledM,maskM),inside='В РЭ электронный модуль — один узел, его раскрытие показано условно.';
  const steps=[
   {id:'lock',name:'Стопорный винт',objs:by('Стопорный винт'),kind:'screw',axis:[0,0,-1],turns:5,out:15,move:[-26,-10,-15],away:dual?[-150,-20,10]:[-150,-20,10],text:'Отверните стопорный винт крышки шестигранным ключом из комплекта.'},
   {id:'lid',name:'Крышка',objs:of(lid),kind:'thread',axis:[0,0,1],pivot:[0,0,0],turns:6,out:22,move:[0,0,dual?76:62],away:dual?[-140,22,20]:[-126,30,20],turn:[0,2.45,0],needs:['lock'],moves:[lid],text:'Открутите крышку по резьбе руками, против часовой стрелки. Проверьте уплотнительное кольцо.'}];
  if(dual)steps.push(
   {id:'module',name:'Электронный модуль',objs:module,kind:'slide',move:[[0,0,74],[118,24,74]],away:[146,26,0],needs:['lid'],moves:[mod,pcb,oledM,maskM],text:'Снимите электронный модуль с разъёмов: потяните за дугу на себя, не вращая.'},
   {id:'power',name:'Провода кабеля',objs:by('Провода кабеля'),kind:'slide',on:t=>power.set(2*t),ms:1500,needs:['module'],text:'Ослабьте винты клемм, выньте жилы и отведите их в ввод. Условно: обратный порядок подключения по РЭ.'},
   {id:'plug',name:'Фишка сенсора',objs:by('Фишка сенсора'),kind:'slide',on:t=>plug.set(2*t),ms:1300,needs:['module'],text:'Снимите фишку жгута сенсора с платы: беритесь за корпус, не за провода. Условно.'},
   {id:'screws',name:'Винты модуля коммутации',objs:by('Винты модуля коммутации'),kind:'screw',axis:[0,0,1],turns:5,out:14,move:[0,0,66],away:[[-108,-96,30],[-158,-96,30],[-110,-72,30],[-156,-72,30]],needs:['module'],moves:[],text:'Отверните четыре винта модуля внешней коммутации. Условно: в РЭ снятие модуля не описано.'},
   {id:'com',name:'Модуль внешней коммутации',objs:of(com),kind:'lift',move:[[0,0,84],[112,-60,84]],away:[142,-72,30],needs:['power','plug','screws'],moves:[com],text:'Выньте модуль внешней коммутации на себя, не задевая жилы.'});
  else steps.push(
   {id:'pull',name:'Электронный модуль',objs:module,kind:'thread',axis:[0,0,1],pivot:[0,0,0],turns:TWIST/2/pi,out:0,move:[0,0,PULL],ms:1500,needs:['lid'],moves:[mod,pcb,oledM,maskM],on:(t,p)=>{const k=p.spin/TWIST+p.shift[2]/PULL;power.set(k);plug.set(k)},text:'Поверните электронный модуль против часовой стрелки до щелчка и потяните на себя. Модуль держится на проводах.'},
   {id:'plug',name:'Фишка сенсора',objs:by('Фишка сенсора'),kind:'slide',on:t=>t&&plug.set(2+t),needs:['pull'],text:'Снимите фишку жгута сенсора с пяти штырей: беритесь за корпус, не за провода. Разъёмы видны сбоку и сзади.'},
   {id:'power',name:'Провода питания',objs:by('Провода питания'),kind:'slide',on:t=>t&&power.set(2+t),needs:['pull'],text:'Ослабьте винты клеммника «+ S −» и выньте три жилы.'},
   {id:'module',name:'Электронный модуль: на стол',objs:module,kind:'lift',move:[0,0,18],away:[126,66,-10],turn:[0,0,-TWIST],needs:['plug','power'],moves:[],text:'Отложите электронный модуль в сторону.'});
  steps.push(
   {id:'mask',name:'Лицевая панель',objs:of(maskM),kind:'lift',move:[0,0,30],away:dual?[-250,108,20]:[-205,70,20],needs:['module'],text:'Снимите лицевую панель с электронного модуля. '+inside},
   {id:'oled',name:led?'Плата индикации':'Плата OLED',objs:of(oledM),kind:'plug',axis:[0,0,1],out:12,move:[0,0,28],away:dual?[-142,108,20]:[-118,70,20],needs:['mask'],text:'Снимите плату индикации с разъёма основной платы. '+inside},
   {id:'main',name:'Основная плата',objs:of(pcb),kind:'lift',move:[0,0,dual?56:44],away:dual?[-34,108,20]:[-30,70,20],needs:['oled'],text:'Выньте основную плату из корпуса модуля. '+inside});
  if(dual)steps.push({id:'hood',name:'Защитная насадка',objs:of(hood),kind:'slide',move:[0,-64,0],away:[-125,-30,0],moves:[hood],text:'Снимите влагозащитную насадку измерительного модуля.'});
  steps.push({id:'cap',name:'Крышка сенсора с фильтром',objs:of(cap),kind:'thread',axis:[0,-1,0],pivot:[0,0,0],turns:5,out:16,move:[0,dual?-52:-42,0],away:dual?[118,-64,0]:[-74,-62,0],needs:dual?['hood']:[],moves:[cap],text:dual?'Выкрутите крышку сенсора. В ней металлокерамический фильтр, меняют их вместе.':'Открутите крышку сенсора вместе с фильтром-огнепреградителем.'});
  const heads=['IR-сенсор','EC-сенсор'].filter(n=>by(n).length);
  heads.forEach((n,i)=>steps.push({id:n.startsWith('IR')?'ir':'ec',name:n,objs:by(n),kind:'plug',axis:[0,-1,0],out:8,move:[0,-46,0],away:dual?[i?28:heads[1]?-24:0,-76,i?16:-10]:[62,-66,0],needs:['cap'],moves:[sen],text:'Аккуратно потяните сенсор и выньте его из разъёма, не вращая.'}));
  const plan={id,steps,prep:'снимите питание, убедитесь, что зона безопасна. Монтаж и разборка — при отключённом напряжении',
   source:led?'РЭ ДГС ЭРИС-210 v8.6, с. 29, 34, 61, рис. 15 и 24':dual?'РЭ ЭРИС Advant v1.0, с. 37, 70, рис. 15 и 24':'РЭ АТОМ v1.7, с. 23, 85–86, рис. 22 и 48'};
  return {plan,body,gas,parts,items,face,texture,display,labels,bottom,top};
 }
 let az=.37,el=.105,zoom=1,ro=0,ox=0,oy=0,oz=0,reach=.5,dirty=true,last='',exp=0,mode='solid',current;
 const spread=MachineKit.tween(),swing=MachineKit.glide();
 // Разрез АТОМ смотрим с тыла модуля (рис. 23 РЭ), Advant 2 — с лица, на плату коммутации (рис. 18).
 const aim=MachineKit.glide(),home=()=>({az:mode==='explode'?.91:mode==='cut'?current==='polytron'?-1.12:current!=='atom'?-1.02:-2.06:.37,el:mode==='cut'?.17:mode==='explode'?.16:.105,zoom:1,ro:0,ox:0,oy:0,oz:0});
 let fit={};
 // Кадр по исходному ракурсу режима: центр и половины ширины, высоты и глубины, мм.
 function frame(){
  const {az,el}=home(),e=mode==='explode'?1:0,ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
  const axes=[[ca,0,-sa],[-sa*se,ce,-ca*se],[sa*ce,se,ca*ce]].map(v=>new T.Vector3(...v)),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],v=new T.Vector3();
  for(const {obj,at,move} of models[current].parts){
   const b=new T.Box3();obj.updateMatrix();obj.traverse(m=>{if(!m.geometry)return;m.geometry.boundingBox??m.geometry.computeBoundingBox();const q=m.geometry.boundingBox.clone();if(m!==obj)q.applyMatrix4(m.matrix);b.union(q)});
   b.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...at).addScaledVector(new T.Vector3(...move),e),obj.quaternion,obj.scale));
   if(mode==='cut'){b.min.x=Math.max(b.min.x,-34);b.max.x=Math.max(b.max.x,-34)}
   for(let i=0;i<8;i++){v.set(i&1?b.min.x:b.max.x,i&2?b.min.y:b.max.y,i&4?b.min.z:b.max.z);axes.forEach((a,k)=>{const d=a.dot(v);lo[k]=Math.min(lo[k],d);hi[k]=Math.max(hi[k],d)})}
  }
  const c=new T.Vector3();axes.forEach((a,k)=>c.addScaledVector(a,(lo[k]+hi[k])/2));
  return {cx:c.x,cy:c.y,cz:c.z,hw:(hi[0]-lo[0])/2,hh:(hi[1]-lo[1])/2,hd:(hi[2]-lo[2])/2};
 }
 function reset(){swing.stop();aim.stop();hand.stop();({az,el,zoom,ro,ox,oy,oz}=home());if(models[current])fit=frame();dirty=true}
 function scale(k){hand.nudge(k)}
 const sharp=MachineKit.sharp(),hand=MachineKit.hand(canvas,{
  grab(){swing.stop()},
  // Сдвиг цели — мм в осях прибора от середины кадра fit.
  rig:{camera,unit:.001,free(){if(start){({az,el,ro}=start);zoom=start.zoom*reach;ox=start.x-fit.cx;oy=start.y-fit.cy;oz=start.z-fit.cz}},root:()=>models[current]?.body,base:()=>reach,home:reset,
   get:()=>({az,el,ro,zoom,x:ox,y:oy,z:oz}),set(p){({az,el,ro,zoom,x:ox,y:oy,z:oz}=p);dirty=true}}
 });
 // Деталь показывают сразу после смены режима: кадр считаем по конечному ракурсу, летим из текущего.
 let again=()=>{},start=null;const near=hand.focus;
 hand.focus=(objs,pad)=>{
  if(!swing.active&&!aim.active&&!spread.active)return near(objs,pad);
  const from={az,el,ro,zoom:zoom/reach,x:fit.cx+ox,y:fit.cy+oy,z:fit.cz+oz};
  spread.set(+(mode==='explode'));reset();again();start=from;near(objs,pad);start=null;again();
 };
 // Общий вид тоже могут попросить посреди смены режима: кадр fit ставим сразу конечный, камера летит из текущего места.
 const main=hand.home;
 hand.home=()=>{
  if(!aim.active)return main();
  const from={az,el,ro,zoom:zoom/reach,x:fit.cx+ox,y:fit.cy+oy,z:fit.cz+oz};
  reset();again();start=from;main();start=null;again();
 };
 new ResizeObserver(()=>dirty=true).observe(canvas);
 MachineKit.guard(canvas,{renderer,scene,light:'night',redraw(){dirty=true}});
 function draw(s,r,m,labels,dt,key){
  again=()=>draw(s,r,m,labels,0,key);
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||MachineKit.inspecting)return;
  models[s.id]??=build(s.id);
  if(current!==s.id){if(current)hand.clear();current=s.id;inspector.clear();mode=m;spread.set(+(m==='explode'));reset()}
  else if(m!==mode){const before={az,el,zoom,ro,ox,oy,oz};mode=m;swing.start(before,home());aim.start(fit,frame())}
  const pose=swing.step();if(pose){({az,el,zoom,ro,ox,oy,oz}=pose);dirty=true}
  const sight=aim.step();if(sight){fit=sight;dirty=true}
  exp=spread.step(mode==='explode');if(spread.active)dirty=true;
  const led=hand.step();if(led)dirty=true;
  if(sharp.step(led||!!pose||hand.moving||hand.held||spread.active)){renderer.setPixelRatio(sharp.ratio);dirty=true}
  const inflow=s.channels.map(c=>mode==='cut'&&!s.paused&&exp<.001?c.input/c.span:0);if(inflow.some(q=>q>0))dirty=true;
  if(!dirty&&last===key)return;
  dirty=false;last=key;
  const model=models[current];
  for(const other of Object.values(models))other.body.visible=other===model;
  const {body,parts,display,face,texture}=model;
  model.gas.forEach((move,i)=>move(inflow[i],(dt||0)*(s.slow?.25:1)));
  const cutting=mode==='cut',xray=mode==='xray';
  // Плоскость сечения стенда — z = 0 мира. Прибор повёрнут на 90° вместе с камерой: снята его левая половина.
  section(cutting);body.rotation.y=cutting?pi/2:0;
  for(const {obj,mat,ghost,at,move} of parts){
   if(ghost)obj.material=xray?ghost:mat;
   if(obj.userData.beam)obj.visible=cutting;
   if(obj.userData.whole)obj.visible=!cutting;
   if(obj.userData.paint)obj.visible=!xray;
   obj.position.set(at[0]+exp*move[0],at[1]+exp*move[1],at[2]+exp*move[2]);
  }
  display.visible=!xray;
  // Разбирают прибор без питания: экран и светодиоды гаснут.
  const taken=inspector.dismantle?.taken.map(id=>model.plan.steps.find(p=>p.id===id))||[];
  if(display.visible){if(taken.length){const dead={...s,power:false,phase:'off'};gasFace(face,dead,Gas.observe(dead))}else gasFace(face,s,r);texture.needsUpdate=true}
  const aspect=w/h;camera.aspect=aspect;
  if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
  body.updateMatrixWorld(true);
  const tan=Math.tan(camera.fov*pi/360);
  reach=(Math.max(fit.hh*1.07,fit.hw*(labels?1.3:1.07)/aspect)/tan+fit.hd*.75)*.001;
  const center=body.localToWorld(new T.Vector3(fit.cx+ox,fit.cy+oy,fit.cz+oz));
  hand.aim(center.x,center.y,center.z,reach/zoom,body.rotation.y);camera.updateProjectionMatrix();
  renderer.render(scene,camera);
  const box=document.getElementById('marks');box.replaceChildren();
  if(labels){
   const busy=[];
   for(const {text,p,move,right,modes} of model.labels){
    if(!modes.includes(mode)||taken.some(t=>t?.moves?.includes(move)))continue;
    const v=body.localToWorld(new T.Vector3(p[0]+exp*move[0],p[1]+exp*move[1],p[2]+exp*move[2])).project(camera);
    const x=(v.x+1)*w/2,y=(1-v.y)*h/2;
    if(x<0||y<0||x>w||y>h)continue;
    let offset=Math.max(2,Math.min(h-30,y-12));
    while(busy.some(b=>b.right===right&&Math.abs(b.offset-offset)<28))offset+=28;
    if(offset>h-25)continue;
    busy.push({offset,right});
    const label=document.createElement('b');label.textContent=text;
    label.style.cssText=(right?'right':'left')+':2px;top:'+offset+'px;pointer-events:none';box.append(label);
    const start=right?w-label.offsetWidth-2:label.offsetWidth+2;
    const leader=document.createElement('i');
    leader.style.cssText='position:absolute;height:1px;background:var(--muted);transform-origin:left;left:'+start+'px;top:'+(offset+11)+'px;width:'+Math.hypot(x-start,y-offset-11)+'px;transform:rotate('+Math.atan2(y-offset-11,x-start)+'rad)';
    box.append(leader);
   }
  }
 }
 const inspector=partInspector({canvas,scene,camera,root:()=>models[current].body,list:()=>models[current]?.items||[],mat:m=>models[current].parts.find(p=>p.obj===m)?.mat,redraw(){dirty=true},dismantle:()=>models[current]?.plan||null});
 return {draw,reset,scale,inspector,refresh(){dirty=true},orbit(a,e){swing.stop();hand.stop();az=a;el=e;ro=0;dirty=true}};
}
