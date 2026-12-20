/*
 * Offline Machine Kit adaptation. Dimensions from ATOM fig. 2 and Advant 2
 * fig. 2 (without optional beacon), assemblies per figs. 3 and 4.
 * mm, Y up, 1 unit = .001 m. ATOM envelope .120 × .152 × .105 m,
 * Advant .145 × .2325 × .111 m, lower module Ø .070 m. Mounting holes
 * .007 m on .097 / .126 m centres. Inner dimensions illustrative.
 * Rear plate, painted Al housing, ports, terminals, PCB, OLED, cover,
 * glass, threaded neck, sensing elements, filter or splash guard.
 * Signal dynamics and loss of sensor communication in model.js.
 */
function gasView(canvas){
 const T=THREE,{GEO:G,MAT:M,studioEnvironment,section}=MachineKit,pi=Math.PI;
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:location.search.includes('film')});
 renderer.localClippingEnabled=true;renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.005,4);
 scene.environment=studioEnvironment(renderer,'night');
 for(const [color,power,x,y,z] of [[0xfff6e8,2.1,-3,6,5],[0xb5dcff,2.35,4,3,-4]]){
  const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
 }
 scene.add(new T.HemisphereLight(0xe4f6ff,0x768cae,.55));
 const steel=M.stainless({roughness:.65,cap:0xd9e6ef}),dark=M.steelDark({cap:0x697f92}),copper=M.copper({cap:0xffae48}),gold=M.brass({cap:0xecba66}),
  rubber=M.rubber({cap:0x495767}),white=M.satin({color:0xe9e9e6,cap:0xcedcea}),green=M.satin({color:0x006652,cap:0x35b994}),
  black=M.plastic({color:0x101521,cap:0x465b70}),glass=M.glass({transmission:0,opacity:.11,depthWrite:false});
 const models={};
 function build(dual){
  const body=new T.Group();body.scale.setScalar(.001);scene.add(body);
  const paint=M.paint({color:dual?0xffbd00:0x0072ce,cap:dual?0xe7b548:0x418ecf,roughness:.52,clearcoat:.28}),
   r=dual?52:47,back=dual?-30:-29,front=dual?81:76,top=dual?61:60,bottom=dual?-171.5:-92;
  const parts=[],labels=[];
  function part(name,geo,mat,x,y,z,axis='y',move=0,shell=false,label=''){
   const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.name=name;
   if(axis==='z')mesh.rotation.x=pi/2;
   if(axis==='x')mesh.rotation.z=-pi/2;
   const ghost=shell?new T.MeshPhongMaterial({color:mat.color,opacity:.14,transparent:true,depthWrite:false}):null;
   body.add(mesh);parts.push({mesh,mat,ghost,y,z,move});
   if(label)labels.push([mesh,label]);
   return mesh;
  }
  const axial=(name,geo,mat,z,move=0,shell=false,label='')=>part(name,geo,mat,0,0,z,'z',move,shell,label);
  // Plate with actual through holes on the mounting pitch.
  const pitch=dual?63:48.5,ear=dual?0:-28;
  const plate=new T.Shape();
  plate.moveTo(-pitch,ear-9);plate.lineTo(pitch,ear-9);
  plate.absarc(pitch,ear,9,-pi/2,pi/2,false);plate.lineTo(-pitch,ear+9);plate.absarc(-pitch,ear,9,pi/2,3*pi/2,false);
  for(const d of [-1,1]){
   const hole=new T.Path();hole.absarc(pitch*d,ear,3.5,0,pi*2);plate.holes.push(hole);
  }
  part('Монтажная пластина',new T.ExtrudeGeometry(plate,{depth:6,bevelEnabled:false}),paint,0,0,back);
  axial('Литой корпус',G.lathe([[0,back+5],[r-9,back+5],[r,back+12],[r,32],[r-2,36],[r-6,36],[r-6,back+11],[0,back+11]]),paint,0,0,true);
  part('Площадка маркировки',G.rbox(dual?68:52,top-r+1,36,2),paint,0,(top+r-3)/2,1,'y',0,true);
  part('Шильд',G.rbox(dual?68:52,1,36,.4),steel,0,top-.5,1,'y',0,true);
  for(const d of [-1,1]){
   const x=d*(dual?41:47),y=dual?37:21;
   part('Кабельный ввод',G.tube(dual?16:21,11,dual?38:26),paint,x,y,0,'x',0,true);
   part('Резьба',G.tube(11,9,14),steel,53*d,y,0,'x',0,true);
   part('Заглушка',G.disc(10,4,.6,6),dark,58*d,y,0,'x',0,true);
  }
  axial('Модуль внешней коммутации',G.disc(r-9,4),green,-11,0,false,'Коммутация');
  for(let i=-3;i<=3;i++){
   part('Клемма',G.rbox(8,13,12,1),black,i*9,13,-3);
   part('Зажим',G.disc(2.6,2,.2,6),gold,i*9,13,4,'z');
  }
  for(const d of [-1,1]){
   part('Стойка',G.tube(3,1.5,27),gold,d*27,-10,4.5,'z');
   part('Контакт',G.disc(1.6,26),copper,d*6,-20,4,'z');
  }
  axial('Электронный модуль',G.disc(r-8,4),green,20,36,false,'Электроника');
  axial('Обойма дисплея',G.tube(r-7,r-11,34),black,39,36,true);
  for(const d of [-1,1]){
   part('Разъём',G.rbox(12,9,29,1),white,d*19,0,36.5,'y',0).userData.board=true;
   part('Микросхема',G.rbox(15,13,3,1),black,d*13,18,23.5).userData.board=true;
  }
  axial('Панель',G.disc(r-10,5),black,53.5,36,true);
  const face=document.createElement('canvas');face.width=face.height=768;
  const texture=new T.CanvasTexture(face);texture.colorSpace=T.SRGBColorSpace;
  const panel=new T.MeshBasicMaterial({map:texture,toneMapped:false});
  const display=axial('OLED',new T.CircleGeometry(r-12,96),panel,56.15,36);
  display.rotation.x=0;
  axial('Уплотнение',G.tube(r+1,r-3,3),rubber,36,0,true);
  axial('Крышка',G.lathe([[r-3,37],[r+1,37],[r+3,41],[r+3,front-8],[r-2,front],[r-14,front],[r-15,front-3],[r-15,front-8],[r-5,front-10],[r-5,40],[r-3,40]]),paint,0,106,true,'Крышка');
  axial('Стекло',G.disc(r-14,3),glass,front-7,106,true);
  const n=dual?8:12;
  for(let i=0;i<n;i++){
   const a=2*pi*i/n;
   const lug=part('Ребро крышки',G.rbox(dual?9:8,5,front-44,1.6),paint,Math.sin(a)*(r+3),Math.cos(a)*(r+3),front/2+18,'z',106,true);
   lug.rotation.set(0,0,-a);
  }
  part('Стопорный винт',G.disc(3,7,.3,6),steel,0,-r-3,42,'z',106,true).rotation.set(0,0,0);
  const neck=dual?-66:-68;
  part('Нижний ввод',G.tube(dual?18:24,14,-neck-32),paint,0,(neck-32)/2,0,'y',0,true);
  part('Шлейф',G.rbox(9,42,3,.8),copper,0,-31,-8);
  part('Контакты сенсора',G.rbox(13,5,11,1),gold,0,-47,-4);
  for(const d of [-1,1])part('Дорожка',G.rbox(1.6,17,1,.3),gold,5*d,-.5,-8.6);
  if(dual){
   part('Шестигранник',G.disc(26,9,.5,6,15),white,0,-70.5,0,'y',0,true);
   part('Измерительный модуль',G.lathe([[17,-75],[31,-75],[34,-78],[34,-96],[32,-97],[32,-100],[35,-101],[35,-106],[29,-106],[29,-84],[17,-84]]),white,0,0,0,'y',0,true);
   part('Разъём блока',G.disc(16,30),black,0,-69,0);
   part('Блок Smart-сенсоров',G.disc(28,9),green,0,-88.5,0,'y',-40,false);
   for(const d of [-1,1]){
    part(d<0?'IR':'EC',G.tube(12,9,36),steel,13*d,-111,0,'y',-40,false,d<0?'IR':'EC');
    part('Чувствительный элемент',G.disc(9,33),d<0?dark:green,13*d,-109.5,0,'y',-40);
    part('Газопроницаемый фильтр',G.disc(10,3),dark,13*d,-130.5,0,'y',-40);
    part('Оправка',G.tube(12.5,10,7),gold,13*d,-129,0,'y',-40);
   }
   part('Влагозащитная насадка',G.lathe([[30,-106],[35,-106],[35,-148],[29,-148],[29,-161],[20,bottom],[12,bottom],[12,-167],[24,-159],[24,-144],[30,-144]]),rubber,0,0,0,'y',-89,true,'Насадка');
   for(let i=0;i<10;i++){
    const a=2*pi*i/10;
    const vent=part('Вход газа',G.disc(4,.9),black,34.9*Math.sin(a),-137,34.9*Math.cos(a),'y',-89,true);
    vent.rotation.set(pi/2,a,0,'YXZ');
   }
  }else{
   part('Smart-сенсор IR',G.tube(13,10,30),steel,0,-67,0,'y',-31,false,'Сенсор IR');
   part('Измерительная ячейка',G.disc(10,26),dark,0,-65,0,'y',-31);
   part('Контактная плата',G.disc(13,3),green,0,-50.5,0,'y',-31);
   part('Корпус фильтра',G.lathe([[16,-68],[24,-68],[24,-88],[22,bottom],[16,bottom]]),steel,0,0,0,'y',-64,true,'Фильтр');
   part('Металлический фильтр',G.disc(16,5),dark,0,-89.5,0,'y',-64);
   for(let i=0;i<12;i++){
    const a=2*pi*i/12;
    part('Накатка',G.rbox(2,15,2,.7),dark,23.5*Math.sin(a),-78,23.5*Math.cos(a),'y',-64,true).rotation.y=a;
   }
  }
  return {body,parts,face,texture,display,labels,bottom,top};
 }
 let az=.37,el=.105,zoom=1,dirty=true,last='',exp=0,mode='solid',current;
 function reset(){az=mode==='explode'?.91:mode==='cut'?0:.37;el=mode==='cut'?0:.105;zoom=1;dirty=true}
 function scale(k){zoom=Math.max(.56,Math.min(3,zoom*k));dirty=true}
 const fingers=new Map(),dist=()=>{const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e)};
 canvas.onpointermove=e=>{
  const before=fingers.get(e.pointerId);if(!before)return;
  const pinch=fingers.size===2?dist():0;fingers.set(e.pointerId,e);
  if(pinch)scale(dist()/pinch);
  else{az-=(e.x-before.x)*.011;el=Math.max(-1.45,Math.min(1.45,el+(e.y-before.y)*.01));dirty=true}
 };
 canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>fingers.delete(e.pointerId);
 canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.0015))};
 new ResizeObserver(()=>dirty=true).observe(canvas);
 function draw(s,r,m,labels,dt,key){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  if(current!==s.id||m!==mode){current=s.id;mode=m;reset()}
  const target=+(mode==='explode');
  if(exp!==target){exp+=(target-exp)*(1-Math.exp(-dt*7));if(Math.abs(target-exp)<.002)exp=target;dirty=true}
  if(!dirty&&last===key)return;
  dirty=false;last=key;
  const model=models[current]??=build(s.dual);
  for(const other of Object.values(models))other.body.visible=other===model;
  const {body,parts,display,face,texture,bottom,top}=model;
  const cutting=mode==='cut',xray=mode==='xray';
  section(cutting);
  for(const {mesh,mat,ghost,move,y,z} of parts){
   mesh.material=xray&&ghost?ghost:mat;
   mesh.position.z=z+exp*(mesh.userData.board?36:Math.max(0,move));
   mesh.position.y=y+exp*Math.min(0,move);
  }
  display.visible=!cutting&&!xray;
  if(display.visible){gasFace(face,s,r);texture.needsUpdate=true}
  const aspect=w/h;camera.aspect=aspect;camera.updateProjectionMatrix();
  if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
  const center=new T.Vector3(0,(top+bottom-exp*(s.dual?89:64))*.0005,(cutting?-10:22+exp*45)*.001);
  const extent=Math.max(top-bottom+exp*(s.dual?89:64),(s.dual?162:142)/aspect+exp*115/aspect);
  const radius=(extent*2.35+40+exp*105)*.001/zoom;
  camera.position.setFromSphericalCoords(radius,pi/2-el,az).add(center);camera.lookAt(center);
  renderer.render(scene,camera);
  const box=document.getElementById('marks');box.replaceChildren();
  if(labels){
   const busy=[];
   for(const [mesh,text] of model.labels){
    if(cutting&&mesh.position.z>2||!exp&&!cutting&&!xray&&['Коммутация','Электроника','Сенсор IR','IR','EC'].includes(text))continue;
    if(cutting&&text==='Крышка')continue;
    const v=new T.Box3().setFromObject(mesh).getCenter(new T.Vector3());
    if(text==='Фильтр')v.y-=.009;
    if(text==='Коммутация')v.y+=.013;
    if(text==='Крышка'){v.x-=.036;v.z+=.017}
    if(text==='Электроника')v.x+=.028;
    v.project(camera);
    const x=(v.x+1)*w/2,y=(1-v.y)*h/2;
    if(x<0||y<0||x>w||y>h)continue;
    const right=['EC','Электроника','Фильтр','Насадка'].includes(text)||(exp>.2&&x>w/2);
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
 return {draw,reset,scale,refresh(){dirty=true},orbit(a,e){az=a;el=e;dirty=true}};
}
