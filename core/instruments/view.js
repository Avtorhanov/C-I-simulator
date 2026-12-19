/*
 * Dimensional references: 00809-0100-4001 KA Fig. A-2, 0.105 x 0.127 x
 * 0.209 m, body 0.110 m, ports on 0.054 m pitch. DN50 flange example
 * 0.165 m / PCD 0.125 m. 405C example 0.100 m bore, beta 0.50.
 * CFP orifice 0.01270 m. Other details illustrative, not fabrication CAD.
 * Assembly: stainless spools, taps, primary element, valve block, seal,
 * isolators, oil channels, electrodes, diaphragm, neck, painted Al head,
 * PCB, terminals, LCD, cover, glass and cable entries. mm under SI root.
 * The input moves the central membrane toward the low pressure side.
 * Output, dynamics and trapped-pressure failure are in model.js.
 */
function makeRose(canvas){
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
 let k,parts,points,mem,water,pulses,last=null,mode='solid',explode=0;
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
 function line(name,mat,path,r,offset,shell=false){
  const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)),false,'catmullrom',.16);
  const g=new T.TubeGeometry(curve,24,r,10,false);
  const pos=g.attributes.position,idx=Array.from(g.index.array);
  for(let i=1;i<9;i++)idx.push(0,i+1,i,pos.count-11,pos.count-11+i,pos.count-10+i);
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
  line('Шлейф',copper,[[0,53,0],[0,105,0],[0,137,20]],3,up);
  // sensor cell and process flange
  part('Переход модуля',G.lathe([[24,42],[39,42],[39,49],[33,67],[24,67]],64),cast,0,0,0,[0,10,0],true);
  box('Основание сенсора',cast,95,21,68,0,36,0,[0,10,0],true,5);
  box('Копланарный фланец',metal,103,26,70,0,13,0,[0,-17,0],true,4);
  disc('Обойма ячейки',dark,15,18,0,49,0,'x',[0,9,0],true,12);
  mem=label(disc('Чувствительная мембрана',copper,12,.85,0,49,0,'x',[0,9,0]),'Сенсор Δp',1,.49);
  const pos=mem.geometry.attributes.position;mem.userData.raw=pos.array.slice();
  for(let d of [-1,1]){
   const x=d*27,ink=d<0?hot:cold;
   disc('Электрод',core,11,1.5,d*6,49,0,'x',[d*11,9,0]);
   disc('Разделитель',core,14,1.4,x,25,0,'y',[0,-2,0]);
   for(let j=1;j<4;j++)disc('Гофр',copper,j*3.6,.6,x,24,0,'y',[0,-2,0],false,j*3.6-.7);
   line('Масло',ink,[[x,26,0],[x,40,0],[d*21,49,0],[d*7,49,0]],3,[0,9,0]);
   disc('Канал',ink,4,24,x,12,1,'y',[0,-17,0]);
   for(const z of [-24,24]){
    disc('Стяжка',dark,4,47,d*39,24,z,'y',[0,-50,0],true);
    disc('Головка болта',metal,7,6,d*39,49,z,'y',[0,30,0],true,0,6);
    disc('Шайба',shine,8,1,d*39,46.6,z,'y',[0,30,0],true);
   }
   disc('Дренаж',cast,9,19,d*60,13,0,'x',[d*26,-17,0],true,0,6);
   disc('Шток дренажа',shine,5,13,d*76,13,0,'x',[d*26,-17,0],true,0,6);
   const v=disc('Маркер',ink,6,3,x,13,36,'z',[0,-17,0]);
   const stop=disc('Блокировка',faultMat,8,4,x,1,1,'y',[0,-17,0]);
   stop.userData.fault=d<0?'hp':'lp';
   label(v,d<0?'HP · плюс':'LP · минус',d,.65);
  }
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
   box('Опора стенда',dark,133,10,78,0,-75,0,off,true,5);
   box('Вкладыш',cast,117,4,66,0,-68,0,off,true);
  }else if(k==='L'){
   box('Переходник HP',cast,96,39,56,0,-19.5,0,off,true,6);
   disc('Горловина',metal,25,40,-66,-20,0,'x',off,true,8);
   label(flange('Фланец DN50',metal,82.5,26,20,-96,-20,4,62.5,9,[-46,-50,0]),'Фланец',-1,.83);
   disc('Разделитель HP',core,33,4,-108,-20,0,'x',[-60,-50,0]);
   for(let j=1;j<6;j++)disc('Гофр',shine,5*j,1.5,-110,-20,0,'x',[-60,-50,0],false,5*j-2);
   line('Заполнение HP',hot,[[-111,-20,0],[-27,-20,0],[-27,0,0]],4,off);
   line('Сухая линия LP',cold,[[27,0,0],[27,-55,0],[87,-55,0],[87,12,0],[87,12,-86],[-142,12,-86],[-142,132,-86],[-142,132,-29]],4,off);
   disc('Гайка LP',metal,12,12,27,-45,0,'y',off,true,5,6);
   water=box('Уровень в окне',liquid,55,1,55,-142,-20,0,off);
   for(let j=0;j<2;j++)box('Обечайка',dark,62,4,62,-142,-23+j*170,0,off);
   box('Окно сосуда',ghost,60,166,60,-142,62,0,off);
  }else{
   const a=k==='CFA',c=k==='CFC',r=a?60:c?50:12.7,y=a?-193:c?-176:-77,len=a?360:c?310:275;
   box('Блок вентилей',cast,104,23,64,0,-11,0,off,true,4);
   for(let d of [-1,1]){
    disc('Вентиль',metal,9,28,66*d,-11,0,'x',off,true,0,6);
    disc('Вставка',navy,8,6,82*d,-11,0,'x',off,true);
    disc('Ручка',shine,3,44,86*d,-11,0,'z',off,true);
    const tap=a?4:c?8:11;
    line('Импульсный канал',d<0?hot:cold,[[27*d,0,0],[27*d,-15,0],[tap*d,-31,0],[tap*d,y+r-3,0]],2.5,off);
    const half=len/2,gap=a?0:c?15:19;
    const move=[d*68,-50,0];
    disc('Трубопровод',cast,r+5,half-gap,d*(half+gap)/2,y,0,'x',move,true,r);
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
    disc('Муфта',metal,28,40,0,-104,0,'y',off,true,18);
    disc('Фланец зонда',cast,40,14,0,-63,0,'y',off,true,18);
    for(let d of [-1,1])disc('Крепёж',metal,6,15,30*d,-51,0,'y',off,true,0,6);
    label(box('Зонд Annubar',core,6,2*r,23,-6,y,0,off),'Annubar',-1,.84);
    box('Профиль зонда',core,16,2*r,6,4,y,0,off);
    for(let j=-2;j<=2;j++)box('Окно отбора',voidMat,1,15,3,-9,y+21*j,0,off);
   }else{
    disc('Держатель',cast,c?68:32,c?30:38,0,y,0,'x',off,true,r);
    const holes=c?[-1,1].flatMap(d=>[-1,1].map(e=>[d*20,e*20,12.5])):[[0,0,6.35]];
    const p=flange('Диафрагма',metal,r,0,4,0,y,0,0,0,off,holes);
    parts.at(-1).shell=false;p.material=core;parts.at(-1).mat=core;
    label(p,c?'405C · 4 отв.':'Ø12,7 мм',-1,.86);
   }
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
  k=key;parts=[];points=[];pulses=null;water=null;last=null;explode=0;
  top=211;bottom={CD:-80,L:-103,CFA:-258,CFC:-266,CFP:-118}[k];
  width={CD:175,L:275,CFA:360,CFC:310,CFP:275}[k];center=k==='L'?-37:0;
  head();lower();
  const sh=part('Тень',new T.PlaneGeometry(width*1.35,170),shadow.m,center,bottom-1,0,[0,-50,0]);
  sh.rotation.x=-pi/2;reset();setMode('solid');
 }
 function reset(){az=k==='L'?-0.59:.48;el=.185;zoom=1;dy=0;dirty=true}
 function setMode(m){
  mode=m;section(m==='cut');dirty=true;
  for(let p of parts){
   p.obj.material=p.shell&&m==='xray'?ghost:p.mat;
   p.obj.visible=!(m==='cut'&&([face.m,plate.m,glass].includes(p.mat)||p.obj.name==='Маркер'));
  }
  if(m==='cut'){az=k==='CFC'||k==='CFP'?-.63:.18;el=.09;zoom=1;dy=0}
  if(m==='explode'){az=.86;el=.25;zoom=1;dy=0}
  if(m==='solid')reset();
 }
 function draw(s,r,dt,force=false){
  const goal=mode==='explode'?1:0;
  if(explode!==goal){explode+=(goal-explode)*(1-Math.exp(-(dt||.016)*6));if(Math.abs(goal-explode)<.002)explode=goal;dirty=true}
  const str=s.fault==='open'?'':(r.pv/1000).toFixed(2);
  if(!dirty&&!force&&str===last&&(!pulses||s.input===0||mode==='solid'||mode==='explode'||!dt))return;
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
  for(const {obj} of parts)if(obj.userData.fault)obj.visible=s.fault===obj.userData.fault;
  const pos=mem.geometry.attributes.position,raw=mem.userData.raw;
  for(let i=0;i<pos.count;i++)pos.setX(i,raw[i*3]+Math.max(-1,Math.min(1,r.cell/s.span))*4.3*(1-(raw[i*3+1]**2+raw[i*3+2]**2)/144)**2);
  pos.needsUpdate=true;
  if(water){water.scale.y=Math.max(.01,137*s.input/3);water.position.y+=water.scale.y/2}
  if(pulses)pulses.forEach(({ob,y,z,h,len},i)=>{
   ob.visible=(mode==='xray'||(mode==='cut'&&z<0))&&s.input>0;
   ob.position.set(len*((i/16+(s.travel||0))%1-.5),y+h,z);
  });
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  if(w!==W||h!==H){W=w;H=h;renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75));renderer.setSize(w,h,false)}
  const span=Math.max(top-bottom+148*explode,(width+155*explode)/(w/h));
  const dist=.001*span*2.35/zoom,tx=center*.001,ty=((top+bottom)/2+dy)*.001;
  camera.aspect=w/h;camera.position.set(tx+dist*Math.cos(el)*Math.sin(az),ty+dist*Math.sin(el),dist*Math.cos(el)*Math.cos(az));
  camera.lookAt(tx,ty,0);camera.updateProjectionMatrix();renderer.render(scene,camera);
  const lines=document.getElementById('leaders'),tags=document.getElementById('marks');
  if(tags.hidden){lines.innerHTML='';return;}
  if(tags.childElementCount!==points.length)tags.replaceChildren(...points.map(()=>document.createElement('b')));
  const paths=[];
  points.forEach(({obj,text,side,y},i)=>{
   const v=obj.getWorldPosition(new T.Vector3());if(obj.name==='Маркер'&&mode==='cut')v.z=0;v.project(camera);const a=(v.x+1)*200,b=(1-v.y)*200;
   const node=tags.children[i];node.textContent=text;node.style.left=node.style.right='';node.style[side<0?'left':'right']='1%';node.style.top=y*100+'%';
   node.hidden=a<0||b<0||a>400||b>400;
   if(!node.hidden)paths.push(`<path d="M${a} ${b} L${side<0?38:362} ${y*400+11*400/h}" stroke="var(--muted)" stroke-width=".8"/><circle cx="${a}" cy="${b}" r="2" fill="var(--fluid)"/>`);
  });lines.innerHTML=paths.join('');
 }
 const fingers=new Map();
 function distance(){const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
 function scale(f){zoom=Math.max(.65,Math.min(4,zoom*f));dirty=true}
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e)};
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>fingers.delete(e.pointerId);
 canvas.onpointermove=e=>{
  const p=fingers.get(e.pointerId);if(!p)return;
  const pair=fingers.size===2, before=pair?distance():0;
  fingers.set(e.pointerId,e);
  if(pair||e.shiftKey){if(before)scale(distance()/before);dy=Math.min(250,Math.max(-250,dy+(e.y-p.y)*(top-bottom)/H/zoom/(pair?2:1)))}
  else {az-=(e.x-p.x)*.011;el=Math.max(-1.3,Math.min(1.3,el+(e.y-p.y)*.009))}
  dirty=true;
 };
 canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001))};
 new ResizeObserver(()=>dirty=true).observe(canvas);
 return {build,draw,reset,setMode,scale,pose(a,e,z=1,y=0,x){az=a;el=e;zoom=z;dy=y;if(x!==undefined)explode=x;dirty=true},stats:()=>[parts.length,renderer.info.render.triangles]};
}
