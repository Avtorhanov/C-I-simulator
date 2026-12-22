/*
 * Dimensional references: 00809-0100-4001 KB Fig. A-2, 0.105 x 0.127 x
 * 0.209 m, body 0.110 m, ports on 0.054 m pitch. DN50 flange example
 * 0.165 m / PCD 0.125 m. 405C example 0.100 m bore, beta 0.50.
 * CFP orifice 0.01270 m. Other details illustrative, not fabrication CAD.
 * Assembly: stainless spools, taps, primary element, valve block, seal,
 * isolators, oil channels, electrodes, diaphragm, neck, painted Al head,
 * PCB, terminals, LCD, cover, glass and cable entries. mm under SI root.
 * The input moves the central membrane toward the low pressure side.
 * Output, dynamics and trapped-pressure failure are in model.js.
 */
function makeRose(canvas,onPick){
 const T=THREE,{MAT:M,GEO:G,studioEnvironment,section}=MachineKit,pi=Math.PI;
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:location.search.includes('film')});
 renderer.localClippingEnabled=true;renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.04;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.005,8);
 scene.environment=studioEnvironment(renderer,'night');
 function light(color,power,x,y,z){let a=new T.DirectionalLight(color,power);a.position.set(x,y,z);scene.add(a)}
 light(0xfff3df,2.1,-3,6,4);light(0xc1defe,2.5,4,2,-3);
 scene.add(new T.HemisphereLight(0xe4f6ff,0x768cae,.53));
 const metal=M.stainless({roughness:.6}),cast=M.aluminium({color:0xb8c3d1,roughness:.82}),
 black=M.rubber(),dark=M.steelDark({roughness:.72}),brass=M.brass(),shine=M.steel({roughness:.35}),
 paint=M.paint({color:0x0076b0,roughness:.65,clearcoat:.32}),navy=M.paint({color:0x034770}),
 green=M.satin({color:0x14615c}),gold=M.paint({color:0xffa020}),cool=M.paint({color:0x0075ef}),
 glass=M.glass({transmission:0,opacity:.10,depthWrite:false}),ghost=new T.MeshStandardMaterial({color:0x70b6d2,transparent:true,opacity:.135,depthWrite:false,roughness:.35});
 const faultMat=new T.MeshBasicMaterial({color:0xff4732});
 const fixed=m=>{const x=m.clone();x.clippingPlanes=null;x.side=T.FrontSide;return x};
 const hot=fixed(gold),cold=fixed(cool),board=fixed(green),copper=fixed(brass),core=fixed(metal),voidMat=fixed(black);
 const tracer=new T.MeshBasicMaterial({color:0x49eccc});
 const liquid=new T.MeshStandardMaterial({color:0x0dcdb4,transparent:true,opacity:.55});
 const root=new T.Group();root.scale.setScalar(.001);scene.add(root);
 function texture(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  return {g:c.getContext('2d'),t,m:new T.MeshBasicMaterial({map:t,toneMapped:false})};
 }
 const face=texture(512,512),plate=texture(1024,176);
 const shadow=texture(128,128), grad=shadow.g.createRadialGradient(64,64,2,64,64,64);
 grad.addColorStop(0,'#0009');grad.addColorStop(1,'#0000');shadow.g.fillStyle=grad;shadow.g.fillRect(0,0,128,128);
 shadow.m.transparent=true;shadow.m.depthWrite=false;
 let pausedBefore,k,parts,points,flex,water,arrows,pulses,last=null,mode='solid',explode=0;
 const spread=MachineKit.tween(),swing=MachineKit.glide();
 let az=.42,el=.17,zoom=1,dy=0,dirty=true,W,H,top,bottom,width,center;
 function part(name,geo,mat,x,y,z,offset=[0,0,0],shell=false,axis='y'){
  const obj=new T.Mesh(geo,mat);obj.name=name;obj.position.set(x,y,z);
  if(axis==='z')obj.rotation.x=pi/2;
  if(axis==='x')obj.rotation.z=-pi/2;
  root.add(obj);parts.push({obj,mat,offset,shell,p:obj.position.clone()});return obj;
 }
 function disc(name,m,r,h,x,y,z,axis='y',off,shell=false,bore=0,n=48){
  return part(name,G.disc(r,h,Math.min(h*.15,1.3,(r-bore)*.18),n,bore),m,x,y,z,off,shell,axis);
 }
 function box(name,m,w,h,d,x,y,z,off,shell=false,r=1.5){
  return part(name,G.rbox(w,h,d,Math.min(w/3,h/3,d/3,r),2),m,x,y,z,off,shell);
 }
 // Join the two halves without the mid-plane faces. The standard section
 // shader now sees a closed volume with the actual tap bores on either side.
 function drilled(name,key,mat,x,y,off,shell=true){
  const geo=G.drilled(key);
  return part(name,geo,mat,x,y,0,off,shell);
 }
 function line(name,mat,path,r,offset,shell=false){
  const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)),false,'catmullrom',.16);
  const g=new T.TubeGeometry(curve,36,r,12,false);
  if(name==='Импульсная трубка'){
    const inner=new T.TubeGeometry(curve,36,4.3,12,false),a=g.attributes.position,b=inner.attributes.position;
    const outer=Array.from(g.index.array),inside=Array.from(inner.index.array).reverse().map(i=>i+a.count);
    const h=new T.BufferGeometry();
    h.setAttribute('position',new T.Float32BufferAttribute([...a.array,...b.array],3));
    for(let i=0;i<12;i++){
      const last=a.count-13+i,first=i;
      outer.push(first,first+1,first+a.count,first+1,first+1+a.count,first+a.count,last,last+a.count,last+1,last+1,last+a.count,last+1+a.count);
    }
    h.setIndex([...outer,...inside]);h.computeVertexNormals();g.dispose();inner.dispose();
    return part(name,h,mat,0,0,0,offset,shell);
  }
  const pos=g.attributes.position,idx=Array.from(g.index.array);
  for(let i=1;i<11;i++)idx.push(0,i+1,i,pos.count-13,pos.count-13+i,pos.count-12+i);
  g.setIndex(idx);return part(name,g,mat,0,0,0,offset,shell);
 }
 function label(obj,text,side,y){points.push({obj,text,side,y});return obj}
 function flange(name,m,R,bore,h,x,y,n,pitch,hole,off,holes=[]){
  const q=new T.Shape();q.absarc(0,0,R,0,2*pi,false);
  const drill=(a,b,r)=>{let p=new T.Path();p.absarc(a,b,r,0,2*pi,true);q.holes.push(p)};
  if(bore)drill(0,0,bore);
  for(let j=0;j<n;j++){let a=2*pi*(j+.5)/n;drill(pitch*Math.sin(a),pitch*Math.cos(a),hole)}
  for(const p of holes)drill(...p);
  const geo=new T.ExtrudeGeometry(q,{depth:h,curveSegments:26,bevelEnabled:false});geo.translate(0,0,-h/2);geo.rotateY(pi/2);
  return part(name,geo,m,x,y,0,off,true);
 }
 const cap=texture(1536,768);
 cap.m.alphaTest=.5;cap.t.generateMipmaps=false;cap.t.minFilter=T.LinearFilter;
 const fill=new T.MeshStandardMaterial({color:0x16dfbc,transparent:true,opacity:.32,depthWrite:false});
 const oilMat=new T.MeshStandardMaterial({color:0x22c4ae,roughness:.36}),sealMat=fixed(M.paint({color:0xb092ff}));
 let cutFace,lastStamp='',lastBow;
 // Two faces of a clamped, flexible circular sheet and a closed rim.
 function sheet(name,mat,x,y,r,axis,offset,profile,faces=null){
  const n=48,rings=faces?24:40,stride=1+n*rings;
  const geometry=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(stride*6),3);
  const idx=[],at=(side,j,i)=>side*stride+(j?1+(j-1)*n+i%n:0);
  for(let side=0;side<2;side++){
   for(let j=0;j<=rings;j++)for(let i=0;i<(j?n:1);i++){
    const a=2*pi*i/n,u=j/rings;
    pos.setXYZ(at(side,j,i),u*r*Math.cos(a),0,u*r*Math.sin(a));
    if(!j)continue;
    const A=at(side,j-1,i),B=at(side,j,i),C=at(side,j,i+1),D=at(side,j-1,i+1);
    idx.push(...(side?[A,C,B]:[A,B,C]));
    if(j>1)idx.push(...(side?[A,D,C]:[A,C,D]));
    if(j===rings&&!side)idx.push(B,B+stride,C,C,B+stride,C+stride);
   }
  }
  geometry.setAttribute('position',pos);geometry.setIndex(idx);
  const mesh=part(name,geometry,mat,x,y,0,offset,false,axis);
  mesh.frustumCulled=false;
  flex.push(w=>{
   for(let j=0;j<=rings;j++){
    const u=j/rings,height=profile(u,w);
    const [low,high]=faces?faces(u,height):[height-.28,height+.28];
    for(let i=0;i<(j?n:1);i++){
     const a=at(0,j,i);pos.setY(a,low);pos.setY(a+stride,high);
    }
   }
   geometry.computeVertexNormals();pos.needsUpdate=true;
  });
  return mesh;
 }
 function needle(i,type,y,off){
  const d=i*2-1,vent=type==='vent',a=vent?50:28,b=vent?78:81;
  const offset=[d*28,off[1],0],moving=[d*55,off[1],0];
  disc(vent?'Корпус дренажа':'Запорный вентиль',cast,8.5,21,d*59.5,y,0,'x',offset,true,3.8,6);
  if(vent)disc('Выход дренажа',metal,4,6,d*54,y-7,0,'y',offset,true,1.8);
  const stroke=o=>{o.userData.stroke={i,type,d};return o};
  stroke(disc('Игла',core,2.65,b-a-3,d*(b+a+3)/2,y,0,'x',moving));
  const tip=stroke(part('Конус иглы',new T.ConeGeometry(2.65,4,32),core,d*(a+1),y,0,moving));
  tip.rotation.z=d*pi/2;
  stroke(disc('Привод иглы',vent?core:navy,5,6,d*(b-2),y,0,'x',moving,false,0,6));
  if(!vent)stroke(disc('Ручка',core,2.4,39,d*b,y,0,'z',moving));
 }
 function head(){
  const up=[0,58,0],front=[0,58,95],back=[0,58,-85],Y=157;
  // head and display
  label(disc('Литой корпус',paint,48,81,0,Y,0,'z',up,true,42,72),'Электроника',-1,.16);
  for(const d of [-1,1]){
   const off=d>0?front:back;
   disc('Уплотнение',black,47,2,0,Y,d*41,'z',up,true,40);
   disc('Крышка',paint,51,21,0,Y,d*52.5,'z',off,true,d>0?35:0,80);
   disc('Обод крышки',navy,49,2,0,Y,d*63.3,'z',off,true,d>0?35:0,72);
   for(let j=0;j<12;j++){
    const a=pi*(j+.5)/6;
    box('Ребро крышки',paint,10,5,17,50*Math.sin(a),Y+50*Math.cos(a),d*52,off,true).rotation.z=-a;
   }
   disc('Бобышка',paint,15,24,d*48,Y+14,0,'x',up,true,9);
   disc('Кабельный ввод',metal,12,10,d*65,Y+14,0,'x',[d*34,58,0],true,0,6);
   disc('Заглушка',dark,8,2,d*70,Y+14,0,'x',[d*34,58,0],true,0,6);
   disc('Плата',board,40,3,0,Y,22*d,'z',[0,58,d*21]);
   for(let j=-1;j<2;j++){
    box('Клеммник',voidMat,20,13,9,j*21,Y+2,d*29,[0,58,d*21]);
    disc('Контакт',copper,4,2,j*21,Y+2,d*34,'z',[0,58,d*21]);
    box('Микросхема',voidMat,11,11,5,j*18,Y-16,d*26,[0,58,d*21]);
   }
  }
  box('Табличка',metal,64,3,39,0,205,0,up,true);
  for(let d of [-1,1])disc('Винт таблички',dark,3,2,d*26,207,0,'y',up,true);
  disc('Рамка ЖКИ',black,39,9,0,Y,46,'z',[0,58,47],true);
  part('Индикация',new T.CircleGeometry(35.3,72),face.m,0,Y,51,[0,58,47],true);
  disc('Стекло',glass,35,2,0,Y,61,'z',front,true);
  disc('Переходник',paint,33,23,0,110,0,'y',up,true,22);
  disc('Шейка',metal,36,32,0,83,0,'y',[0,28,0],true,25);
  disc('Кольцо',navy,37,5,0,98,0,'y',[0,28,0],true,23);
  const plateGeo=new T.CylinderGeometry(36.15,36.15,24,64,1,true,-1.47,2.94);
  part('Шильдик',plateGeo,plate.m,0,83,0,[0,28,0],true);
  const g=plate.g;g.fillStyle='#b9c3c9';g.fillRect(0,0,1024,176);g.fillStyle='#152a3a';g.textAlign='center';
  g.font='bold 54px Arial';g.fillText('ROSEMOUNT   3051'+k,512,66);
  g.fillRect(0,82,1024,4);g.font='34px monospace';g.fillText('DP     •     4–20 mA     •     HART',512,139);plate.t.needsUpdate=true;
  line('Шлейф',copper,[[0,64,0],[0,105,0],[0,137,20]],3,up);
  // sensor cell and process flange
  part('Переход модуля',G.lathe([[24,42],[39,42],[39,49],[33,67],[24,67]],64),cast,0,0,0,[0,10,0],true);
  box('Основание сенсора',cast,95,21,68,0,36,0,[0,10,0],true,5);
  box('Копланарный фланец',metal,103,26,70,0,13,0,[0,-17,0],true,4);
  disc('Обойма ячейки',dark,16,24,0,49,0,'x',[0,9,0],true,13);
  const first=parts.length;
  label(sheet('Чувствительная мембрана',copper,0,49,13,'x',[0,9,0],RoseCell.center),'Мембрана Δp',1,.49);
  for(let i=0;i<2;i++){
   const d=i*2-1,x=d*27,sealed=k==='L'&&!i,ink=sealed?sealMat:i?cold:hot;
   disc('Электрод',core,12,1.5,d*9,49,0,'x',[d*16,9,0],false,2.6);
   sheet('Масляная полость',fill,0,49,13,'x',[d*8,9,0],RoseCell.center,
    (u,h)=>i?[h+.28,8.25]:[-8.25,h-.28]);
   disc('Кольцо зажима',dark,16,3,x,25,0,'y',[0,-2,0],true,14);
   const shape=(u,w)=>RoseCell.isolate(u,d,w)-25;
   sheet('Разделительная мембрана',core,x,25,14,'y',[0,-2,0],shape);
   line('Масло',oilMat,[[x,30,0],[x,41,0],[d*20,49,0],[d*8,49,0]],2.5,[0,9,0]);
   sheet('Полость под разделителем',ink,x,25,14,'y',[0,-17,0],shape,
    (u,h)=>[-12+11*u*u,h-.28]);
   sheet('Масло за разделителем',fill,x,25,14,'y',[0,9,0],shape,
    (u,h)=>[h+.28,9-8*u*u]);
   disc('Канал',ink,3.5,14,x,7,0,'y',[0,-17,0]);
   if(!sealed){
    disc('Подвод к седлу',ink,2.1,23,d*38.5,13,0,'x',[0,-17,0]);
    needle(i,'vent',13,[0,-17,0]);
   }
   for(const z of [-24,24]){
    disc('Стяжка',dark,4,47,d*39,24,z,'y',[0,-50,0],true);
    disc('Головка болта',metal,7,6,d*39,49,z,'y',[0,30,0],true,0,6);
    disc('Шайба',shine,8,1,d*39,46.6,z,'y',[0,30,0],true);
   }
   const v=disc('Маркер',ink,6,3,x,13,36,'z',[0,-17,0]);
   const stop=disc('Блокировка',faultMat,8,4,x,1,1,'y',[0,-17,0]);
   stop.userData.fault=d<0?'hp':'lp';
   label(v,d<0?'HP · плюс':'LP · минус',d,.65);
  }
  for(const p of parts.slice(first))if(!p.shell)p.obj.userData.internal=true;
 }
 // Reduced lengths for the mounting examples. The arrows are annotations
 // on pipe surfaces, not bubbles in an impulse line.
 function pipeEnds(r,y,end,off){
  const outer=r+5;
  for(const d of [-1,1]){
   const x=d*(end-18);
   disc('Кольцо сварного шва',shine,outer+1.6,4,x,y,0,'x',off,true,r);
   disc('Пояс маркировки',navy,outer+1,19,x-d*15,y,0,'x',off,true,outer-.5);
   const p=new T.Shape();
   const h=Math.min(13,r*.63);
   p.moveTo(-26,-h*.38);p.lineTo(5,-h*.38);p.lineTo(5,-h);
   p.lineTo(28,0);p.lineTo(5,h);p.lineTo(5,h*.38);p.lineTo(-26,h*.38);p.closePath();
   const geo=new T.ExtrudeGeometry(p,{bevelEnabled:false,depth:1});
   const arrow=part('Направление потока',geo,tracer,d*(end-84),y,outer+1,off);
   arrows.push(arrow);
  }
 }
 function filter(off){
  const y=-185,r=45;
  for(const d of [-1,1]){
   const x=126*d,ink=d<0?hot:cold;
   drilled('Газопровод','cdTube',cast,0,y,off).scale.x=d;
   flange('Фланец фильтра',metal,70,r,16,d*31,y,8,59,5,off);
   disc('Прокладка',black,61,3,d*21.5,y,0,'x',off,true,r);
   for(let j=0;j<8;j++){
    const a=pi*(j+.5)/4,cy=y+59*Math.cos(a),cz=59*Math.sin(a);
    disc('Гайка фильтра',metal,8,8,43*d,cy,cz,'x',off,true,0,6);
    if(d===1)disc('Стяжная шпилька',dark,4.6,100,0,cy,cz,'x',off,true);
   }
   disc('Отбор давления',metal,13,16,x,-132,0,'y',off,true,5);
   disc('Муфта отбора',dark,11,12,x,-119,0,'y',off,true,5,6);
   const path=[[27*d,-62,0],[27*d,-72,0],[42*d,-79,0],[111*d,-91,0],[x,-99,0],[x,-142,0]];
   line('Импульсная трубка',metal,path,6,off,true);
   line('Газ в линии',ink,path,4,off).userData.gas=true;
   disc('Метка отбора',ink,8,8,x,-108,0,'y',off,false,4);
  }
  label(disc('Корпус фильтра',navy,69,40,0,y,0,'x',off,true,r),'Фильтр',-1,.86);
  for(let j=-4;j<=4;j++){
   const h=Math.sqrt(r*r-100*j*j);
   disc('Сетка фильтра',core,1.3,2*h,0,y,10*j,'y',off);
   disc('Сетка фильтра',core,1.3,2*h,2,y+10*j,0,'z',off);
  }
  pipeEnds(r,y,255,off);
 }
 function vessel(off){
  const x=-246;
  const volume=disc('Жидкость',liquid,100,1,x,-57,0,'y',off);
  water=volume;
  drilled('Стенка сосуда','tank',ghost,x,0,off,false);
  const lid=y=>part('Эллиптическое днище',G.lathe([[0,0],[105,0],[104,7],[94,16],[78,22],[58,27],[30,30],[0,31]],80),cast,x,y,0,off,true);
  lid(223);lid(-58).rotation.x=pi;
  for(const y of [-56,222])disc('Шов днища',metal,107,7,x,y,0,'y',off,true,99);
  for(const d of [-1,1]){
   for(const z of [-52,52]){
    disc('Опора ёмкости',dark,9,47,x+65*d,-93,z,'y',off,true);
    disc('Пята',metal,16,5,x+65*d,-117,z,'y',off,true);
   }
  }
  disc('Штуцер сосуда',metal,33,24,-132,-20,0,'x',off,true,26);
  flange('Ответный фланец DN50',cast,82.5,26,16,-118,-20,4,62.5,9,off);
  for(let j=0;j<4;j++){
   const a=(j+.5)*pi/2,cy=-20+62.5*Math.cos(a),z=62.5*Math.sin(a);
   disc('Шпилька фланца',dark,7.8,58,-106,cy,z,'x',off,true);
   for(const f of [-131,-81])disc('Гайка фланца',metal,12,10,f,cy,z,'x',off,true,0,6);
  }
  label(disc('Отбор газа',metal,12,36,-126,197,0,'x',off,true,4),'Газ · LP',-1,.15);
  disc('Муфта LP',dark,11,10,-106,197,0,'x',off,true,4,6);
  line('Сухая линия LP',cold,[[27,0,0],[27,-50,0],[42,-62,0],[96,-62,0],[106,-51,0],[106,187,0],[100,197,0],[94,197,-81],[78,197,-95],[-78,197,-95],[-91,197,-81],[-93,197,-9],[-102,197,0],[-142,197,0]],4,off);
  disc('Гайка LP',metal,12,12,27,-40,0,'y',off,true,5,6);
  for(let i=0;i<=12;i++)box('Риска уровня',core,i%4?8:20,2,2,x,-20+i*14.25,106,off);
 }
 function lower(){
  const off=[0,-50,0];
  if(k==='CD'){
   for(let d of [-1,1]){
    let x=d*27;
    disc('Штуцер',metal,12,19,x,-9,0,'y',off,true,4,6);
    disc('Кольцо линии',d<0?hot:cold,10,5,x,-20,0,'y',off,false,4);
    disc('Импульсная линия',metal,6,48,x,-46,0,'y',off,true,4);
    disc('Канал отбора',d<0?hot:cold,3.8,71,x,-35,0,'y',off);
    disc('Гайка',dark,11,12,x,-63,0,'y',off,true,4,6);
   }
   filter(off);
  }else if(k==='L'){
   box('Переходник HP',cast,96,39,56,0,-19.5,0,off,true,6);
   disc('Горловина',metal,25,40,-66,-20,0,'x',off,true,8);
   label(flange('Фланец DN50',metal,82.5,26,20,-96,-20,4,62.5,9,[-46,-50,0]),'Фланец',-1,.83);
   sheet('Разделитель HP',core,-108,-20,29,'x',[-60,-50,0],(u,w)=>Rose.profile(u)*(w*5.6*(13/29)**2+.75*Math.cos(12*pi*u)));
   disc('Кольцо фланцевой мембраны',dark,38,4,-108,-20,0,'x',[-60,-50,0],true,29);
   line('Заполнение HP',sealMat,[[-106,-20,0],[-35,-20,0],[-27,-14,0],[-27,0,0]],4,off);
   vessel(off);
  }else{
   const a=k==='CFA',c=k==='CFC',r=a?60:c?50:12.7,y=a?-193:c?-176:-77,len=a?565:c?550:420;
   box('Блок вентилей',cast,104,23,64,0,-11,0,off,true,4);
   for(let d of [-1,1]){
    needle((d+1)/2,'block',-11,off);
    const tap=a?(d<0?5.8:5):c?8:11;
    line('Импульсный канал',d<0?hot:cold,[[27*d,0,0],[27*d,-5,0],[32*d,-5,0],[32*d,-11,0],[20*d,-11,0],[20*d,-17,0],[27*d,-23,0],[tap*d,-31,0],[tap*d,y+r-3,0]],1.95,off);
    const half=len/2,gap=a?0:c?15:19;
    const move=[d*68,-50,0];
    if(!a)disc('Трубопровод',cast,r+5,half-gap,d*(half+gap)/2,y,0,'x',move,true,r);
    if(!a){
     const R=c?90:41,X=c?26:31;
     flange('Ответный фланец',metal,R,r,22,d*X,y,c?8:4,R-12,5,move);
     disc('Втулка',dark,r+13,11,d*(X+16),y,0,'x',move,true,r+4);
     for(let j=0;j<(c?8:4);j++){
      const b=2*pi*(j+.5)/(c?8:4);
      const h=y+Math.cos(b)*(R-12),z=-Math.sin(b)*(R-12);
      disc('Гайка',shine,8,8,d*(X+15),h,z,'x',move,true,0,6);
      if(d<0)disc('Шпилька',dark,4.7,X*2+46,0,h,z,'x',[0,-50,120],true,0,12);
     }
    }
   }
   disc('Шейка',metal,a?19:16,-22-y-r-(a?0:17),0,(y+r-22+(a?0:17))/2,0,'y',off,true,13);
   if(a){
    drilled('Трубопровод','annubarPipe',cast,0,y,off);
    disc('Муфта',metal,28,40,0,-104,0,'y',off,true,18);
    disc('Фланец зонда',cast,40,14,0,-63,0,'y',off,true,18);
    for(let d of [-1,1])disc('Крепёж',metal,6,15,30*d,-51,0,'y',off,true,0,6);
    label(drilled('Зонд Annubar','probe',metal,0,y,off),'Annubar',-1,.84);
   }else{
    drilled('Держатель',c?'holderC':'holderP',cast,0,y,off);
    const holes=c?[-1,1].flatMap(d=>[-1,1].map(e=>[d*20,e*20,12.5])):[[0,0,6.35]];
    const p=flange('Диафрагма',metal,r,0,4,0,y,0,0,0,off,holes);
    parts.at(-1).shell=false;p.material=core;parts.at(-1).mat=core;
    label(p,c?'405C · 4 отв.':'Ø12,7 мм',-1,.86);
   }
   pipeEnds(r,y,len/2,off);
   pulses=[];
   for(let i=0;i<16;i++){
    const d=i%2?1:-1,e=i%4<2?1:-1;
    const ob=disc('Поток',tracer,a?2.1:c?1.9:1,9,0,0,0,'x',off,false,0,8);
    pulses.push({ob,y,z:a?d*23:c?d*20:d*2,h:a?e*25:c?e*20:e*2,len});
   }
  }
 }
 function build(key){
  root.children.forEach(o=>o.geometry.dispose());root.clear();
  k=key;parts=[];points=[];pulses=null;water=null;last=null;explode=0;spread.set(0);
  top=k==='L'?255:211;bottom={CD:-255,L:-120,CFA:-258,CFC:-266,CFP:-118}[k];
  width={CD:515,L:465,CFA:565,CFC:550,CFP:420}[k];center=k==='L'?-120:0;
  arrows=[];flex=[];lastBow=undefined;lastStamp='';
  head();lower();flex.forEach(f=>f(0));lastBow=0;
  cutFace=part('Сечение камер',new T.PlaneGeometry(192,96),cap.m,0,22,2.3);
  const sh=part('Тень',new T.PlaneGeometry(width*1.35,170),shadow.m,center,bottom-1,0,[0,-50,0]);
  sh.rotation.x=-pi/2;reset();setMode('solid');
 }
 function reset(){if(mode==='cell'){setMode('cell');return}az=k==='L'?-.25:.34;el=.165;zoom=1;dy=0;dirty=true}
 // Ракурс нового режима берётся сразу, камера доезжает до него плавно.
 function setMode(m){const before={az,el,zoom,dy},same=m===mode;swing.stop();pickMode(m);if(!same&&m!=='cell')swing.start(before,{az,el,zoom,dy})}
 function pickMode(m){
  const wasCell=mode==='cell',cut=m==='cut'||m==='cell';
  mode=m;lastStamp='';section(cut);dirty=true;
  if(wasCell&&m!=='cell')reset();
  for(let p of parts){
   p.obj.material=p.shell&&m==='xray'?ghost:p.mat;
   p.obj.visible=!(cut&&([face.m,plate.m,glass].includes(p.mat)||p.obj.userData.stroke));
   if(p.obj===cutFace)p.obj.visible=cut;
   if(p.obj.userData.internal)p.obj.visible=!cut;
   if(p.obj.userData.gas)p.obj.visible=cut||m==='xray';

  }
  if(m==='cell'){az=.035;el=.025;zoom=1;dy=0}
  if(m==='cut'){az=k==='CFC'||k==='CFP'?-.63:.18;el=.09;zoom=1;dy=0}
  if(m==='explode'){az=.86;el=.25;zoom=1;dy=0}
  if(m==='solid')reset();
 }
 function draw(s,r,dt,force=false){
  const pose=swing.step();if(pose){({az,el,zoom,dy}=pose);dirty=true}
  if(mode==='cell')spread.set(0);
  explode=spread.step(mode==='explode');if(spread.active)dirty=true;
  if(mode==='cut'){const flat=explode<.001;if(cutFace.visible!==flat){cutFace.visible=flat;dirty=true}}
  const str=s.fault==='open'?'':(r.pv/1000).toFixed(2);
  const stamp=RoseCell.stamp(s,r);
  if(stamp!==lastStamp){dirty=true;lastStamp=stamp;if(cutFace.visible){RoseCell.draw(cap.g,s,r);cap.t.needsUpdate=true}}
  if(!dirty&&!force&&pausedBefore===s.paused&&str===last&&(!pulses||s.input===0||mode==='solid'||mode==='cell'||mode==='explode'||!dt))return;
  dirty=false;
  if(last!==str){
   const g=face.g;g.fillStyle='#121c25';g.fillRect(0,0,512,512);g.textAlign='center';
   g.fillStyle='#bccfc8';g.fillRect(29,96,454,309);g.fillStyle='#1a2c2e';
   if(str){
    g.font='bold 39px monospace';g.fillText('DP    kPa',256,160);
    g.font='bold 100px monospace';g.fillText(str,256,281,414);
    g.font='31px monospace';g.fillText('ΔP   '+(100*r.pv/s.span).toFixed(1)+' %',256,362);
   }
   g.fillStyle='#cad8e0';g.font='bold 29px Arial';g.fillText('ROSEMOUNT',256,69);g.fillText('3051'+k,256,460);
   face.t.needsUpdate=true;last=str;
  }
  for(const {obj,offset,p} of parts)obj.position.set(p.x+offset[0]*explode,p.y+offset[1]*explode,p.z+offset[2]*explode);
  for(const {obj} of parts){
   if(obj.userData.fault)obj.visible=!cutFace.visible&&s.fault===obj.userData.fault;
   if(obj.userData.stroke){
    const {d,i,type}=obj.userData.stroke;
    if(type==='vent'?s.vent[i]:!s.block[i])obj.position.x+=9*d;
   }
  }
  const bow=Rose.bow(r.cell,s.span);
  if(lastBow!==bow&&!cutFace.visible&&(mode!=='solid'||k==='L')){flex.forEach(f=>f(bow));lastBow=bow}
  pausedBefore=s.paused;for(const arrow of arrows){
   arrow.visible=!s.paused&&mode==='solid'&&(k==='CD'?Math.abs(r.dp)>.001:s.input>0);
   arrow.rotation.z=k==='CD'&&r.dp<0?pi:0;
  }
  if(water){water.scale.y=37+171*s.input/3;water.position.y+=water.scale.y/2}
  if(pulses)pulses.forEach(({ob,y,z,h,len},i)=>{
   ob.visible=!s.paused&&(mode==='xray'||(mode==='cut'&&z<0))&&s.input>0;
   ob.position.set(len*((i/16+(s.travel||0))%1-.5),y+h,z);
  });
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  if(w!==W||h!==H){W=w;H=h;renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75));renderer.setSize(w,h,false)}
  const close=mode==='cell',span=close?Math.max(108,161/(w/h)):Math.max(top-bottom+148*explode,(width+155*explode)/(w/h));
  const dist=.001*span*2.35/zoom,tx=close?0:center*.001,ty=((close?22:(top+bottom)/2)+dy)*.001;
  camera.aspect=w/h;camera.position.set(tx+dist*Math.cos(el)*Math.sin(az),ty+dist*Math.sin(el),dist*Math.cos(el)*Math.cos(az));
  camera.lookAt(tx,ty,0);camera.updateProjectionMatrix();renderer.render(scene,camera);
  const lines=document.getElementById('leaders'),tags=document.getElementById('marks');
  if(tags.hidden){lines.innerHTML='';return;}
  if(close){
   const labels=[['Мембрана',0,49,1,13],['Масло',-24,45,-1,18],['Разделитель',-27,25,-1,79],['Дренаж LP',54,13,1,78]];
   if(tags.childElementCount!==labels.length)tags.replaceChildren(...labels.map(()=>document.createElement('b')));
   lines.innerHTML=labels.map(([title,x,y,d,t],i)=>{
    const v=new T.Vector3(x*.001,y*.001,.0023).project(camera);
    const a=200*(v.x+1),b=200*(1-v.y),n=tags.children[i];
    n.onclick=()=>onPick(['membrane','oil','isolator','vent'][i]);
    n.textContent=title;n.style.left=n.style.right='';n.style[d<0?'left':'right']='1%';n.style.top=t+'%';
    n.hidden=a<0||b<0||a>400||b>400;
    return n.hidden?'':`<path d="M${a} ${b} L${d<0?42:356} ${t*4+10*400/h}" stroke="white" stroke-width=".75"/><circle cx="${a}" cy="${b}" r="2" fill="white"/>`;
   }).join('');
   return;
  }
  if(tags.childElementCount!==points.length)tags.replaceChildren(...points.map(()=>document.createElement('b')));
  const paths=[];
  points.forEach(({obj,text,side,y},i)=>{
   const v=obj.getWorldPosition(new T.Vector3());if(obj.name==='Маркер'&&mode==='cut')v.z=0;v.project(camera);const a=(v.x+1)*200,b=(1-v.y)*200;
   const node=tags.children[i];node.textContent=text;node.style.left=node.style.right='';node.style[side<0?'left':'right']='1%';node.style.top=y*100+'%';
   node.onclick=()=>onPick(obj.name==='Литой корпус'?'electronics':obj.name==='Маркер'?'process':obj.name==='Чувствительная мембрана'?'membrane':'primary');
   node.hidden=a<0||b<0||a>400||b>400;
   if(!node.hidden)paths.push(`<path d="M${a} ${b} L${side<0?38:362} ${y*400+11*400/h}" stroke="var(--muted)" stroke-width=".8"/><circle cx="${a}" cy="${b}" r="2" fill="var(--fluid)"/>`);
  });lines.innerHTML=paths.join('');
 }
 const fingers=new Map();
 let tap=null;
 const ray=new T.Raycaster();
 canvas.addEventListener('pointerup',e=>{
  if(!tap||!cutFace.visible||Math.hypot(e.x-tap.x,e.y-tap.y)>6)return;
  const b=canvas.getBoundingClientRect();
  ray.setFromCamera({x:2*(e.x-b.left)/b.width-1,y:1-2*(e.y-b.top)/b.height},camera);
  const hit=ray.intersectObject(cutFace)[0];
  if(hit){
   const {x,y}=hit.point;
   const key=RoseCell.pick(x*1000,y*1000,k);
   if(key)onPick(key);
  }else if(mode==='cut'){
   const part=ray.intersectObjects(root.children.filter(o=>o.visible&&o.name!=='Тень'),false)[0];
   if(part)onPick(part.point.y>.07?'electronics':'primary');
  }
 });
 function distance(){const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
 function scale(f){zoom=Math.max(.65,Math.min(4,zoom*f));dirty=true}
 canvas.onpointerdown=e=>{swing.stop();tap=fingers.size?null:e;canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e)};
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>fingers.delete(e.pointerId);
 canvas.onpointermove=e=>{
  const p=fingers.get(e.pointerId);if(!p)return;if(tap&&Math.hypot(e.x-tap.x,e.y-tap.y)>6)tap=null;
  const pair=fingers.size===2, before=pair?distance():0;
  fingers.set(e.pointerId,e);
  if(pair||e.shiftKey){if(before)scale(distance()/before);dy=Math.min(250,Math.max(-250,dy+(e.y-p.y)*(top-bottom)/H/zoom/(pair?2:1)))}
  else {az-=(e.x-p.x)*.011;el=Math.max(-1.3,Math.min(1.3,el+(e.y-p.y)*.009))}
  dirty=true;
 };
 canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001))};
 new ResizeObserver(()=>dirty=true).observe(canvas);
 return {build,draw,reset,setMode,scale,pose(a,e,z=1,y=0,x){swing.stop();az=a;el=e;zoom=z;dy=y;if(x!==undefined){explode=x;spread.set(x)}dirty=true},stats:()=>[parts.length,renderer.info.render.triangles]};
}
