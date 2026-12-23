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
 *
 * Голова прибора. По РЭ 00809-0100-4001 Rev KB: удлинённая крышка, ЖКИ,
 * джамперы ALARM/SECURITY сверху и снизу, межплатные штыри (рис. 3-11, 3-12);
 * клеммный блок «PWR/COMM +, −, TEST» под винт, винт заземления, два винта
 * блока на 9 и 5 часов (рис. 3-15, п. 5.4.2); плата электроники на двух
 * невыпадающих винтах, штыри корпуса, шлейф сенсора к обратной стороне платы
 * и внутренняя чёрная заглушка шлейфа (пп. 5.4.3–5.5.2).
 * Условно: состав и места микросхем, номиналы, разводка, форма разъёмов,
 * плата сенсорного модуля в шейке, проходные изоляторы перегородки.
 * Наружная форма (площадка с табличкой, вводы, обод крышки, сенсорный модуль, блоки вентилей) — по фотографиям
 * прибора; надписи на шильдике типовые, номера условные.
 * В «Разрезе» корпус головы повёрнут на шейке (он поворотный и в приборе)
 * и вскрыт своей продольной плоскостью, чтобы были видны обе камеры.
 */
function makeRose(canvas,onPick){
 const T=THREE,{MAT:M,GEO:G,studioEnvironment,section}=MachineKit,pi=Math.PI,Shell=RoseShell();
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 renderer.localClippingEnabled=true;renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.04;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.005,8);
 scene.environment=studioEnvironment(renderer,'night');
 function light(color,power,x,y,z){let a=new T.DirectionalLight(color,power);a.position.set(x,y,z);scene.add(a)}
 light(0xfff3df,2.1,-3,6,4);light(0xc1defe,2.5,4,2,-3);
 scene.add(new T.HemisphereLight(0xe4f6ff,0x768cae,.53));
 // Сечение показано цветом самого металла: нержавейка светлая, литьё темнее, окрашенный корпус — алюминий.
 const steelCut=0xb0afa9,castCut=0x9a958c,alCut=0xc6c1b7,BLUE=Shell.BLUE;
 const metal=M.stainless({color:[.73,.765,.81],metalness:.62,roughness:.36,cap:steelCut}),cast=M.aluminium({color:0xb8c3d1,roughness:.82,cap:castCut}),
 grey=M.satin({color:0x84898d,metalness:.35,roughness:.74,cap:castCut}),
 black=M.rubber(),dark=M.steelDark({roughness:.72,cap:castCut}),brass=M.brass(),shine=M.steel({color:[.8,.81,.82],metalness:.8,roughness:.27,finish:null,cap:steelCut}),
 zinc=M.brass({color:[.72,.6,.34],roughness:.34}),
 paint=M.paint({color:BLUE,roughness:.5,clearcoat:.3,clearcoatRoughness:.35,cap:alCut}),navy=M.paint({color:BLUE,roughness:.45,clearcoat:.3}),
 ringBlue=M.plastic({color:0x0a35c8,roughness:.4}),ringGreen=M.plastic({color:0x2ea55a,roughness:.42}),ringRed=M.plastic({color:0xb81f24,roughness:.4}),
 green=M.satin({color:0x14615c}),gold=M.paint({color:0xf0a13a}),cool=M.paint({color:0x2f86e0}),
 glass=M.glass({transmission:0,opacity:.10,depthWrite:false}),ghost=new T.MeshStandardMaterial({color:0x70b6d2,transparent:true,opacity:.135,depthWrite:false,roughness:.35});
 const faultMat=new T.MeshBasicMaterial({color:0xff4732});
 const fixed=m=>{const x=m.clone();x.clippingPlanes=null;x.side=T.FrontSide;return x};
 const hot=fixed(gold),cold=fixed(cool),board=fixed(green),copper=fixed(brass),core=fixed(metal),voidMat=fixed(black);
 const tracer=new T.MeshBasicMaterial({color:0x49eccc});
 const liquid=new T.MeshStandardMaterial({color:0x0dcdb4,transparent:true,opacity:.55});
 const root=new T.Group();root.scale.setScalar(.001);scene.add(root);
 // Своя секущая плоскость головы: те же крышки сечения, но другие параметры плоскости.
 const headCut={value:new T.Vector4(1,0,0,1e5)},headPlane=new T.Plane(new T.Vector3(1,0,0),1e5),headPlanes=[headPlane];
 MachineKit.CUTS.push({planes:headPlanes,uniforms:[headCut]});
 const own=m=>{const patch=m.onBeforeCompile;m.onBeforeCompile=sh=>{patch(sh);sh.uniforms.uCutA=sh.uniforms.uCutB=headCut};m.clippingPlanes=headPlanes;return m};
 const paintH=own(M.paint({color:BLUE,roughness:.5,clearcoat:.3,clearcoatRoughness:.35,cap:alCut})),
 metalH=own(M.stainless({color:[.74,.75,.76],metalness:.75,roughness:.38,cap:steelCut})),darkH=own(M.steelDark({roughness:.72})),blackH=own(M.rubber()),bezelH=own(M.plastic({color:0x0b0d0f})),
 steelF=fixed(metal),plugF=fixed(M.plastic({color:0x0c0e10})),sealF=fixed(M.ceramic()),jumpF=own(M.plastic({color:0x2a4a86}));
 const flat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.6});
 let home=root,headUnit,band,front=0,yaw=0;
 function texture(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  return {g:c.getContext('2d'),t,m:new T.MeshBasicMaterial({map:t,toneMapped:false})};
 }
 const face=texture(768,768),plate=texture(1536,384),tagPlate=texture(1024,512),rimText=texture(1024,1024);
 for(const q of [plate,rimText]){q.m.transparent=true;q.m.depthWrite=false}
 const shadow=texture(128,128), grad=shadow.g.createRadialGradient(64,64,2,64,64,64);
 grad.addColorStop(0,'#0009');grad.addColorStop(1,'#0000');shadow.g.fillStyle=grad;shadow.g.fillRect(0,0,128,128);
 shadow.m.transparent=true;shadow.m.depthWrite=false;
 let pausedBefore,k,parts=[],points,flex,water,arrows,pulses,last=null,mode='solid',explode=0;
 face.m.clippingPlanes=rimText.m.clippingPlanes=tagPlate.m.clippingPlanes=headPlanes;
 const spread=MachineKit.tween(),swing=MachineKit.glide(),pivot=MachineKit.tween();
 let az=.42,el=.17,zoom=1,dy=0,px=0,pz=0,seen=null,dirty=true,W,H,D,top,bottom,width,center;
 function part(name,geo,mat,x,y,z,offset=[0,0,0],shell=false,axis='y'){
  const obj=new T.Mesh(geo,mat);obj.name=name;obj.position.set(x,y,z);
  if(axis==='z')obj.rotation.x=pi/2;
  if(axis==='x')obj.rotation.z=-pi/2;
  home.add(obj);parts.push({obj,mat,offset,shell,p:obj.position.clone()});return obj;
 }
 // Плата из общего конструктора как одна деталь сборки.
 function mount(group,x,y,z,offset,turn=0){
  group.position.set(x,y,z);group.rotation.y=turn;home.add(group);
  parts.push({obj:group,offset,shell:false,p:group.position.clone()});return group;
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
 const {crease,fuse,slab}=Shell;
 const cyl=(r,a,b,seg=36,hole=0,ch=.6)=>G.disc(r,b-a,Math.min(ch,(b-a)*.3),seg,hole).translate(0,(a+b)/2,0);
 // Квадратная рамка H или L на литье: читается с лица прибора.
 function stamp(letter,x,y,z){
  const bar=(w,h,u,v)=>G.rbox(w,h,1.1,.35,1).translate(x+u,y+v,z),l=[bar(11,1.1,0,6.4),bar(11,1.1,0,-6.4),bar(1.1,13.8,-5.5,0),bar(1.1,13.8,5.5,0)];
  return l.concat(letter==='H'?[bar(1.3,8,-2.4,0),bar(1.3,8,2.4,0),bar(4.8,1.2,0,0)]:[bar(1.3,8,-1.8,0),bar(4.6,1.2,0,-3.4)]);
 }
 // Наружный вентиль: шестигранник, втулка, контргайка, цветное кольцо, шпиндель и рукоятка. Ось +y местной системы от a до b.
 function valve(name,ring,{a,b,p,dir,off,stroke,size=1,len=62}){
  // Рукоятка всегда горизонтальна: местная ось z лежит поперёк оси вентиля.
  const Yv=new T.Vector3(...dir).normalize(),Xv=new T.Vector3(0,1,0),turn=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(Xv,Yv,Xv.clone().cross(Yv))),L=b-a,z=size;
  const put=(n,g,m,o,shell,still)=>{const q=part(n,g,m,...p,o,shell);q.quaternion.copy(turn);q.userData.stroke={...stroke,still:still||stroke.still};return q};
  const body=[cyl(12.4*z,a-.5,a+1.5,40),cyl(12*z,a+1.5,a+L*.26,6,0,1.2),cyl(10.2*z,a+L*.26,a+L*.4,40),cyl(9.4*z,a+L*.4,a+L*.55,6,0,.9),cyl(7.8*z,a+L*.55,a+L*.7,40)];
  put(name,fuse(body),metal,off,true,true);
  put('Кольцо вентиля',cyl(8.6*z,a+L*.7,a+L*.83,40,0,1),ring,off,false,true);
  const grip=G.disc(5.6*z,len,1.2,40);grip.rotateX(pi/2);
  return put('Ручка',fuse([cyl(4*z,a+L*.62,b,24),grip.translate(0,b,0)]),shine,off,false);
 }
 function needle(i,type,y,off){
  const d=i*2-1,vent=type==='vent',stroke={i,type,d},p=[0,y,0],dir=[d,0,0];
  if(!vent){
   // Размах по осям рукояток 229 мм у CFA, 210 у CFC, 224 у CFP (00813-1000-4485).
   valve('Запорный вентиль',ringBlue,{a:51.5,b:{CFA:112,CFC:103,CFP:110}[k],p,dir,off:[d*42,off[1],0],stroke});return;
  }
  if(k==='CD'){valve('Корпус дренажа',ringRed,{a:80,b:124,p,dir,off:[d*34,off[1],0],stroke,size:.86,len:54});return}
  // Дренажный клапан на торце фланца: корпус, боковой выход и игла под ключ.
  const o=[d*28,off[1],0],keep=(q,still)=>{q.userData.stroke={...stroke,still};q.rotation.z=-d*pi/2;return q};
  keep(part('Корпус дренажа',fuse([cyl(9,50.5,52.5,36),cyl(8.4,52.5,64,6,0,1),cyl(6.4,64,69,36)]),metal,0,y,0,o,true),true);
  keep(part('Игла',fuse([cyl(3.4,67,72,24),cyl(5,72,78,6,0,.8)]),shine,0,y,0,[d*50,off[1],0]));
  const spout=disc('Выход дренажа',metal,3,6,d*58,y-9.5,0,'y',o,true,1.6);spout.userData.stroke={...stroke,still:true};
 }
 // Уравнительный вентиль: на лицевой стороне трёхвентильного блока, ось вперёд.
 function equalizer(y,off,front){
  const grip=valve('Уравнительный вентиль',ringBlue,{a:front,b:front+50,p:[0,y,0],dir:[0,0,1],off:[off[0],off[1],46],stroke:{type:'equal'},size:1.05,len:68});
  label(grip,'Уравнительный',1,.72);
 }
 // У 3051CD блок 305: отсечные вентили на скошенных гранях и уравнительный спереди. В модели CD они в рабочем положении.
 function manifold(off){
  const front=new T.Shape([[-80,-11],[-52,-33.5],[52,-33.5],[80,-11],[80,11],[52,33.5],[-52,33.5],[-80,11]].map(v=>new T.Vector2(...v)));
  const plan=slab(front,35,1.2).rotateX(pi/2).translate(0,7.5,0);
  const arch=new T.Shape();arch.moveTo(-23,24);arch.lineTo(-23,42);arch.absarc(0,42,23,pi,0,true);arch.lineTo(23,24);arch.closePath();
  part('Блок вентилей 305',fuse([plan,slab(arch,5,.8,[],24).translate(0,0,36)]),metal,0,0,0,off,true);
  for(const d of [-1,1])valve('Запорный вентиль',ringBlue,{a:0,b:56,p:[d*66,9,22.2],dir:[d*.626,0,.78],off:[d*30,off[1],34],stroke:{type:'fixed',still:true},len:58});
  valve('Уравнительный вентиль',ringGreen,{a:33.5,b:84,p:[8,9,0],dir:[0,0,1],off:[0,off[1],46],stroke:{type:'fixed',still:true},size:1.05,len:64});
 }
 // У CFC блок 305 цельный, дренажи стоят сзади. В разрезе они развёрнуты в плоскость сечения.
 function rearVent(i,y,off){
  const x=(i*2-1)*27,o=[off[0],off[1],-38],hold=(p,still)=>{p.userData.stroke={i,type:'vent',back:true,still};return p};
  hold(disc('Корпус дренажа',cast,8.5,15,x,y,-41,'z',o,true,0,6),true);
  hold(disc('Выход дренажа',metal,3,4,x,y-8,-43,'y',o,true,1.6),true);
  hold(disc('Игла',core,2.65,14,x,y,-53,'z',o));
  hold(disc('Привод иглы',core,5,6,x,y,-60,'z',o,false,0,6));
 }
 // Рёбра крышки одной геометрией.
 function ribs(d,off){part('Рёбра крышки',Shell.ribs(),paintH,0,157,d*49.5,off,true)}
 // Лазерная гравировка на корпусе модуля, табличка и рельефная надпись крышки. Номера условные.
 function engrave(){
  const g=plate.g,span=(Rose.specs[k][2]/1000).toFixed(1).replace('.0',''),ink='#20282e';
  g.clearRect(0,0,1536,384);g.fillStyle=ink;g.strokeStyle=ink;g.textAlign='left';g.lineWidth=3;
  const row=(t,x,y,z,f='600 ')=>{g.font=f+z+'px "DejaVu Sans Mono",Menlo,monospace';g.fillText(t,x,y)};
  row('SW 1.0.2   HW 1.0.0',300,62,27);row('SERIAL NO. 000000 · УЧЕБНЫЙ',300,102,27);row('MAX W.P. 250 BAR',300,142,27);row('MODEL 3051'+k,300,182,30,'700 ');row('CAL. 0 TO '+span+' kPa',300,222,27);
  g.strokeRect(300,244,250,96);g.strokeRect(562,244,250,96);g.strokeRect(824,244,250,96);
  g.fillRect(312,256,22,22);row('HART 4–20 mA',344,277,24);row('2-WIRE',344,318,24);
  row('SUPPLY',632,280,24);row('10.5–42.4 VDC',586,318,25);row('OUTPUT',894,280,24);row('4–20 mA DC',876,318,25);
  g.font='800 58px Arial';g.fillText('ROSEMOUNT',824,92);g.font='700 42px Arial';g.fillText('3051'+k,824,146);row('PRESSURE TRANSMITTER',824,190,24);
  plate.t.needsUpdate=true;
  const t=tagPlate.g;t.fillStyle='#c3cacf';t.fillRect(0,0,1024,512);t.fillStyle='#27333b';t.textAlign='center';
  t.font='700 66px Arial';t.fillText('3051'+k,512,130);t.font='600 40px monospace';
  ['4–20 mA · HART','Перепад давления','Учебная модель · не заменяет РЭ'].forEach((v,i)=>t.fillText(v,512,230+80*i));tagPlate.t.needsUpdate=true;
  Shell.rim(rimText.g);rimText.t.needsUpdate=true;
 }
 // Шлейф сенсорного модуля. Нижний конец стоит в шейке, верхний поворачивается с головой.
 function ribbon(offset){
  const wires=12,cols=wires*3+1,rows=26,pitch=1.05,color=[],idx=[];
  const grey=new T.Color(0xaab2b7),edge=new T.Color(0xc5372d),dim=new T.Color(0x7d868c);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)(i%3?(i<3?edge:grey):dim).toArray(color,3*(j*cols+i));
  for(let j=1;j<rows;j++)for(let i=1;i<cols;i++){const a=(j-1)*cols+i-1,b=j*cols+i-1;idx.push(a,a+1,b,b,a+1,b+1)}
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(rows*cols*3),3));
  g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setIndex(idx);
  const mesh=part('Шлейф сенсора',g,flat,0,0,0,offset);mesh.frustumCulled=false;mesh.userData.upper=true;
  let old=null;
  return a=>{
   if(old===a)return;old=a;
   const p=g.attributes.position,q=new T.CatmullRomCurve3([[0,97,7.5],[0,101,9.5],[0,106,8],[0,113,6],[0,121,6],[0,127,8.6],[0,132,10.2]].map(v=>new T.Vector3(...v)));
   for(let j=0;j<rows;j++){
    const c=q.getPoint(j/(rows-1)),t=Math.min(1,Math.max(0,(c.y-99)/13)),b=a*t*t*(3-2*t);
    for(let i=0;i<cols;i++){
     const x=(i/3-wires/2)*pitch,z=c.z+(i%3?.42:.12);
     p.setXYZ(j*cols+i,x*Math.cos(b)+z*Math.sin(b),c.y,z*Math.cos(b)-x*Math.sin(b));
    }
   }
   g.computeVertexNormals();p.needsUpdate=true;
  };
 }
 // Плата электроники: лицо к ЖКИ, шлейф и гнёзда штырей корпуса — с обратной стороны.
 function mainBoard(){
  const b=MachineKit.board({r:38,seed:31,px:20,traces:120,holes:[[-33,0,1.9],[33,0,1.9]],name:'Плата электроники'});
  b.qfp(-11,8,{size:12,n:14,label:['MCU','16 бит']}).crystal(-11,21.5,{label:'3.6864'})
   .soic(7,-3,{n:16,h:6,label:['HART','МОДЕМ']}).soic(-19,-11,{n:8,rot:90,label:['ЦАП','4–20']})
   .qfp(-5,-16,{size:8,n:9,label:['ASIC','АЦП']}).soic(7,21,{n:8,label:'EEPROM'}).soic(7,11,{n:8,label:'ИОН 2,5В'})
   .elcap(25,-13,{r:3.8,h:7,label:'47 µF'}).tant(14,-14,{label:'22'}).tant(14,-19,{label:'10'})
   .box(-27,14,6.4,6,2.4,0x1b1e21,{label:'VT1',ink:'#cfd6da'}).box(-27,18.2,5.4,2.4,.7,0xd3d8db,{metal:true})
   .header(23,8,6,{rows:2,rot:90,shroud:false,z:21}).text(29.4,8,'ЖКИ',2.1,'#e9f2ea',90)
   .header(0,31,3,{rows:1,shroud:false,z:7}).text(0,34.6,'ALARM',2).text(-7,31,'HI',2).text(7,31,'LO',2)
   .header(0,-31,3,{rows:1,shroud:false,z:7}).text(0,-34.6,'SECURITY',2).text(-7,-31,'ON',2).text(7,-31,'OFF',2)
   .screw(-33,0).screw(33,0).text(-17,-24,'4–20 мА · HART',2,'#e9f2ea',-38)
   .fill(30);
  for(const x of [-33,33])b.post(x,0,{h:12.6});
  const back=MachineKit.board({r:38,t:.1,seed:44,px:14,traces:70,name:'Обратная сторона платы'});
  // Обратная сторона: разъём шлейфа с защёлками, гнёзда питания, помехоподавление.
  back.box(0,-25.5,18,6.4,3.2,0x22272b).box(0,-28,16,1.6,2.2,0xe9e4d2,{z:1}).text(0,-19,'СЕНСОР',2);
  for(const d of [-1,1])back.box(d*8.8,-25.5,1.6,5,4.2,0xd8d2bc).cyl(d*12,-8,3,3.6,0x15181a).cyl(d*12,-8,1.6,.1,0xe0b75a,{z:3.62,metal:true});
  back.text(-12,-13,'+',3).text(12,-13,'−',3).coil(0,12,{size:9,label:'470'}).tant(14,12,{rot:90,label:'10'}).soic(-15,10,{n:8,label:'TVS'}).fill(14);
  return twoSided(b.build(),back.build());
 }
 // Общий конструктор печатает одну сторону: вторую добавляем тонким слоем, развёрнутым назад.
 function twoSided(g,back){back.rotation.y=pi;back.position.z=-.86;g.add(back);return g}
 function displayBoard(){
  const b=MachineKit.board({r:33.5,color:'blue',seed:12,traces:60,name:'Плата ЖКИ'});
  b.soic(-2,6,{n:20,h:6,label:['ДРАЙВЕР','ЖКИ']}).soic(-6,-10,{n:8,label:'РЕГ. 3 В'}).cap(12,-9).cap(12,-13)
   .box(-23,8,6,17,6.4,0x15181a).text(-17.5,-4,'К ПЛАТЕ',1.9,'#e9f2ea').fill(14);
  for(const d of [-1,1])b.screw(d*30,0,{r:2});
  const g=b.build();
  // Модуль ЖКИ в разрезе половинный: за ним видна плата электроники.
  g.traverse(o=>{if(o.isMesh){const cut=m=>{m=m.clone();m.clippingPlanes=[headPlane];if(!m.transparent)m.side=T.DoubleSide;return m};o.material=Array.isArray(o.material)?o.material.map(cut):cut(o.material)}});
  return g;
 }
 // Залитый компаундом клеммный блок: три винта под шайбу, барьеры, выводы кабеля.
 function terminals(){
  const a=.6,shape=new T.Shape();shape.absarc(0,0,37,a,pi-a,true);shape.closePath();
  const b=MachineKit.board({r:37,t:12,color:'black',traces:0,px:20,outline:shape,name:'Клеммный блок'}),ink='#f1f3ee';
  b.box(0,3,39,18,5,0x1d2225);
  for(const x of [-18.8,-6.3,6.3,18.8])b.box(x,3,1.7,18,11,0x23292d);
  for(const x of [-12.5,0,12.5]){
   b.box(x,2.5,9.6,14,.9,0xcfd4d7,{z:11,metal:true}).box(x,4,8.6,8.6,1.1,0xb9c0c4,{z:12.4,metal:true})
    .cyl(x,4,3.7,2.2,0xd9dde0,{z:13.5,metal:true}).box(x,4,5.6,.9,.12,0x1c2124,{z:15.66}).box(x,4,.9,5.6,.12,0x1c2124,{z:15.66});
  }
  b.text(-12.5,-10,'+',6,ink).text(0,-10,'−',6,ink).text(12.5,-10,'+',6,ink)
   .text(-6.3,-15.5,'PWR / COMM',3.1,ink).text(12.5,-15.5,'TEST',3.1,ink).text(-6,-22,'4–20 мА HART',2.8,'#aeb8bd');
  b.screw(-31.5,-1,{r:3}).screw(17.5,-27,{r:3});
  // Знак заземления возле винта корпуса.
  for(const [y,w] of [[16.6,7],[15,4.4],[13.4,1.8]])b.box(12,y+1.4,w,.6,.1,0xf1f3ee,{z:6});
  // Жилы от кабельного ввода под винты «+» и «−», красная и чёрная, в наконечниках.
  b.wire([[-43,24,8],[-36,24,11],[-25,21,17],[-16,14.5,19],[-12.8,10.6,17],[-12.5,7.4,14.4]],0xd3382c,1.15)
   .wire([[-43,21.4,8],[-36,21.4,12],[-23,17.4,19.5],[-8,14.6,20.2],[-.8,11,17.4],[0,7.4,14.4]],0x262b33,1.15);
  for(const x of [-12.5,0])b.box(x,7.6,3.4,4,.8,0xe0b75a,{z:13.6,metal:true});
  // Гнёзда проходных штырей с обратной стороны.
  for(const x of [-12,12])b.cyl(x,-8,3.4,1.2,0x2f363a,{z:-7});
  return b.build();
 }
 function sensorBoard(){
  const b=MachineKit.board({w:42,h:26,color:'blue',seed:5,px:22,traces:46,name:'Плата сенсорного модуля'});
  b.ffc(0,9.4,12,{pitch:1.05,rot:180}).qfp(-10,-3,{size:9,n:10,label:['АЦП','C → код']}).soic(6,-1.5,{n:8,label:['ПАМЯТЬ','ХАР-К']})
   .res(16,3,{label:'t°'}).cap(16,-1).cap(16,-5).text(6,-8,'МОДУЛЬ СЕНСОРА',1.7).res(1,-10.5).cap(-18,6).res(-18,2);
  for(const [x,c] of [[-6,0xe8a02c],[0,0xd8dcde],[6,0x2f7fe0]])b.wire([[x,-10.6,1],[x*.95,-14,2.4],[x*.7,-18,-1],[x*.6,-22,-4]],c,.65);
  return twoSided(b.build(),MachineKit.board({w:42,h:26,t:.1,color:'blue',seed:9,px:12,traces:30}).soic(8,2,{n:8,label:'ИОН'}).tant(-6,3,{label:'10'}).fill(10).build());
 }
 function head(){
  const lift=78,up=[0,lift,0],Y=157,F=[0,lift,112],D=[0,lift,74],P=[0,lift,46],B=[0,lift,-46],Q=[0,lift,-104];
  headUnit=new T.Group();headUnit.name='Голова';root.add(headUnit);home=headUnit;
  // Двухкамерный корпус с глухой перегородкой: +z — электроника и ЖКИ, −z — клеммы.
  part('Литой корпус',Shell.body(),paintH,0,Y,0,up,true);
  for(const [x,y,z,r] of [[-35,-37,34.4,4.2],[33,-40,38.4,2.8]])disc('Винт заземления',metalH,r,2,x,Y+y,z,'z',up,true,0,6);
  for(const d of [-1,1]){
   const off=d>0?F:Q;
   disc('Уплотнение',blackH,46,1.6,0,Y,d*41.3,'z',up,true,42);
   part('Крышка',Shell.lid(d>0),paintH,0,Y,0,off,true);
   ribs(d,off);
   disc('Проход ввода',blackH,8.8,3,d*39.6,Y+24,-22,'x',up,true,6);
   const side=[d*34,lift,0];
   if(d>0){
    disc('Кабельный ввод',metalH,13,8,70.5,Y+24,-22,'x',side,true,5,6);
    disc('Гайка ввода',darkH,11,10,79.5,Y+24,-22,'x',side,true,5,8);
    disc('Кабель',plugF,4.8,44,90,Y+24,-22,'x',side);
   }else{
    // Заглушка: наружная резьба и гнездо под шестигранный ключ.
    part('Заглушка',Shell.plug(),metalH,0,Y+24,-22,side,true);
    disc('Шестигранник заглушки',blackH,6.9,.8,-79.4,Y+24,-22,'x',side,true,0,6);
   }
  }
  // Табличка на площадке корпуса: два винта, гравировка.
  part('Табличка',Shell.tag(),metalH,0,210.5,-3.5,up,true);
  part('Надпись таблички',new T.PlaneGeometry(72,36).rotateX(-pi/2),tagPlate.m,0,211.3,-3.5,up,true);
  for(let d of [-1,1])disc('Винт таблички',metalH,3,2,d*30,212,-3.5,'y',up,true);
  // Проходные штыри перегородки между клеммным блоком и платой.
  for(const x of [-12,12]){
   disc('Проходной изолятор',sealF,4.6,10.6,x,Y-8,-4,'z',up);
   disc('Проходной штырь',copper,1.2,21,x,Y-8,-.4,'z',up);
  }
  disc('Винт заземления',steelF,4.6,7,2,Y+31,-11,'z',up);
  box('Шлиц винта заземления',plugF,7,1,.3,2,Y+31,-14.7,up);
  box('Шлиц винта заземления',plugF,1,7,.3,2,Y+31,-14.7,up);
  mount(terminals(),0,Y,-15.2,B,pi);
  label(mount(mainBoard(),0,Y,14,P),'Электроника',k==='L'?1:-1,k==='L'?.1:.16);
  mount(displayBoard(),0,Y,37,D,pi).userData.screen=true;
  disc('Корпус ЖКИ',bezelH,37.5,9.6,0,Y,42.8,'z',D,true);
  part('Индикация',new T.CircleGeometry(35.6,72),face.m,0,Y,47.75,D,true);
  for(const d of [-1,1]){
   box('Перемычка',jumpF,5,2.6,4.4,d*1.27,Y+d*29.6,50,D);
   disc('Винт ЖКИ',metalH,2.7,2.4,d*32.5,Y,48.4,'z',D);
  }
  disc('Стекло',glass,35.6,2.4,0,Y,60.4,'z',F,true);
  part('Воронка окна',Shell.funnel(),bezelH,0,Y,0,F,true,'z');
  part('Надпись крышки',new T.RingGeometry(38,49.4,96,1),rimText.m,0,Y,65.62,F,true);
  part('Переходник',Shell.neck(Y),paintH,0,0,0,up,true);
  box('Внутренняя заглушка шлейфа',plugF,22,15,11,0,112.5,6.4,up,false,2);
  home=root;
  const mid=[0,46,0];
  disc('Шейка',metal,36,33,0,83,0,'y',mid,true,25);
  disc('Кольцо',navy,37,4.6,0,68.6,0,'y',mid,true,25);
  disc('Кольцо',black,35,1.6,0,99.4,0,'y',mid,true,25);
  mount(sensorBoard(),0,83,4.5,[0,13,0]).userData.upper=true;
  band=ribbon([0,13,0]);
  part('Шильдик',new T.CylinderGeometry(36.12,36.12,26,64,1,true,-1.47,2.94),plate.m,0,84,0,mid,true);
  engrave();
  // Сенсорный модуль: литьё с покатыми плечами, аркой спереди и карманами под болты.
  const off=[0,10,0],C=k==='CD',one=Rose.flow(k);
  const plan=slab([[-47.5,-28],[-42,-33.5],[42,-33.5],[47.5,-28],[47.5,28],[42,33.5],[-42,33.5],[-47.5,28]],21,1.2).rotateX(pi/2).translate(0,35.6,0);
  const wing=slab([[-47.5,44],[-47.5,54],[-37,66],[37,66],[47.5,54],[47.5,44]],27,1.6);
  const arch=new T.Shape();arch.moveTo(-34,44);arch.bezierCurveTo(-28,46,-25,50,-22,57);arch.bezierCurveTo(-19,64,-13,66,0,66);
  arch.bezierCurveTo(13,66,19,64,22,57);arch.bezierCurveTo(25,50,28,46,34,44);arch.closePath();
  const bell=slab(arch,66,1.6,[],10),bp=bell.attributes.position;
  for(let i=0;i<bp.count;i++)bp.setZ(i,bp.getZ(i)*(1-.17*Math.max(0,(bp.getY(i)-50)/16)));
  const dome=G.lathe([[0,44],[31,44],[31.5,52],[34,60],[36,63],[36,66.6],[0,66.6]],56);
  const signs=C?[]:[...stamp('H',-39,35,33.7),...stamp('L',39,35,33.7)];
  part('Основание сенсора',fuse([plan,wing,crease(bell,30),dome,...signs]),grey,0,0,0,off,true);
  const block=(h,y)=>slab([[-51.5,-31],[-47,-35.5],[47,-35.5],[51.5,-31],[51.5,31],[47,35.5],[-47,35.5],[-51.5,31]],h,1.4).rotateX(pi/2).translate(0,y,0);
  if(C)manifold([0,-17,0]);
  else if(one)part(k==='CFC'?'Блок вентилей 305':'Блок вентилей',fuse([block(47.6,1.2),...stamp('H',-40,13,35.7),...stamp('L',40,13,35.7)]),metal,0,0,0,[0,-50,0],true);
  else part('Копланарный фланец',fuse([block(25,12.5),...stamp('H',-40,13,35.7),...stamp('L',40,13,35.7)]),grey,0,0,0,[0,-17,0],true);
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
    if(k==='CFC')rearVent(i,13,[0,-50,0]);else needle(i,'vent',C?9:13,[0,one?-50:-17,0]);
   }
   for(const z of [-24,24]){
    disc('Стяжка',dark,4,47,d*39,24,z,'y',[0,-50,0],true);
    part('Головка болта',fuse([cyl(7.2,46.8,52.4,6,0,.9),cyl(8,45.9,47,32)]),C?zinc:shine,d*39,0,z,[0,30,0],true);
   }
   const v=disc('Маркер',ink,2.3,1,C?d*37:x,C?17:13,C?33.7:35.7,'z',[0,one?-50:-17,0]);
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
 // Среда в трубе. В разрезе показана дальняя половина потока, на просвет — вся.
 // Метки ускоряются в отверстиях диафрагмы и завихряются за ними; скорость условная.
 function medium(off,{y,r,half,hole,probe}){
  const lanes=hole?12:14,ga=2.39996;
  const st=MachineKit.stream(root,{lanes,per:10,r:r>20?1.5:.8,len:r>20?9:5,round:14,seed:7});
  const lane=(l,back)=>{const q=r*.86*Math.sqrt((l+.5)/lanes),h=q*Math.cos(l*ga),z=q*Math.sin(l*ga);return[h,back?-Math.abs(z)-1:z]};
  const path=back=>l=>{
   const [h,z]=lane(l,back),at=(x,k=1)=>[x,y+h*k,z*k];
   if(probe){const side=z<0?-1:1,wide=side*Math.max(Math.abs(z),19);return[at(-half),at(-48),[-14,y+h,wide],[14,y+h,wide],at(70),at(half)]}
   if(!hole)return[at(-half),at(half)];
   const [H,Z,R]=hole,k=.62*R/r,sy=h<0?-1:1,sz=z<0?-1:1,X=r*.55;
   const in_=x=>[x,y+sy*H+h*k,sz*Z+z*k];
   return[at(-half),at(-X*1.5),in_(-5),in_(r>20?16:14),at(X*3.2),at(half)];
  };
  const X=r*.55,peak=hole?2.6:probe?1.5:1;
  const speed=x=>hole?1+(peak-1)*Math.exp(-(((x-6)/(X*1.1))**2)):probe?1+.5*Math.exp(-((x/26)**2)):1;
  const wake=hole?x=>x>X*1.5&&x<half*.85?r*.07:0:probe?x=>x>24&&x<150?3.2:0:null;
  st.mesh.position.set(0,0,0);
  pulses={mesh:st.mesh,update(q,back,dt){st.update(dt,q,path(back),{speed,swirl:wake,key:back})}};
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
  medium(off,{y,r,half:252});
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
   equalizer(-11,off,35.5);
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
   disc('Шейка',metal,16.5,-22-y-r-(a?0:17),0,(y+r-22+(a?0:17))/2,0,'y',off,true,13);
   // Болты блока снизу и круглый воротник под ним.
   for(const e of [-1,1])for(const f of [-1,1])part('Крепёж',fuse([cyl(7.4,-29.5,-22.4,6,0,.9),cyl(4.2,-36,-29,20)]),shine,e*39,0,f*24,off,true);
   if(k!=='CFP')disc('Фланец зонда',metal,27,12,0,-28.4,0,'y',off,true,13);
   if(a){
    drilled('Трубопровод','annubarPipe',cast,0,y,off);
    part('Муфта',G.lathe([[13,-133],[31,-133],[30,-127],[24,-121],[19.5,-112],[17,-100],[13,-100]],56),metal,0,0,0,off,true);
    label(drilled('Зонд Annubar','probe',metal,0,y,off),'Annubar',-1,.84);
   }else{
    drilled('Держатель',c?'holderC':'holderP',cast,0,y,off);
    const holes=c?[-1,1].flatMap(d=>[-1,1].map(e=>[d*20,e*20,12.5])):[[0,0,6.35]];
    const p=flange('Диафрагма',metal,r,0,4,0,y,0,0,0,off,holes);
    parts.at(-1).shell=false;p.material=core;parts.at(-1).mat=core;
    label(p,c?'405C · 4 отв.':'Ø12,7 мм',-1,.86);
   }
   pipeEnds(r,y,len/2,off);
   medium(off,{y,r,half:len/2,hole:a?0:c?[20,20,12.5]:[0,0,6.35],probe:a});
  }
 }
 // Детали для отдельного просмотра: одинаковые имена — один узел, платы первыми.
 const HIDE=/^(Тень|Сечение камер|Направление потока|Маркер)$/;
 const inspector=partInspector({canvas,scene,camera,root:()=>root,redraw(){dirty=true},mat:m=>parts.find(p=>p.obj===m)?.mat,list(){
  return MachineKit.partList(parts.map(p=>p.obj).filter(obj=>obj.name&&!HIDE.test(obj.name)&&!obj.userData.fault&&!obj.userData.gas&&!obj.userData.stroke));
 }});
 function build(key){
  inspector.clear();
  root.traverse(o=>{if(!o.geometry)return;o.geometry.dispose();if(o.parent?.isGroup&&!parts.some(p=>p.obj===o))for(const m of [].concat(o.material)){if(m.map){m.map.dispose();m.dispose()}}});pulses?.mesh.dispose();root.clear();
  k=key;parts=[];points=[];pulses=null;water=null;last=null;explode=0;spread.set(0);pivot.set(0);home=root;
  top=k==='L'?255:214;bottom={CD:-255,L:-120,CFA:-258,CFC:-266,CFP:-118}[k];
  width={CD:515,L:465,CFA:565,CFC:550,CFP:420}[k];center=k==='L'?-120:0;
  arrows=[];flex=[];lastBow=undefined;lastStamp='';
  head();lower();flex.forEach(f=>f(0));lastBow=0;
  cutFace=part('Сечение камер',new T.PlaneGeometry(192,96),cap.m,0,22,2.3);
  const sh=part('Тень',new T.PlaneGeometry(width*1.35,170),shadow.m,center,bottom-1,0,[0,-50,0]);
  sh.rotation.x=-pi/2;reset();setMode('solid');
 }
 function reset(){hand.stop();if(mode==='cell'){setMode('cell');return}az=k==='L'?-.25:.34;el=.165;zoom=1;dy=px=pz=0;dirty=true}
 const pose=()=>({az,el,zoom,dy,px,pz});
 // Нажатие на голову в разрезе приближает её: сначала плата и ЖКИ, повторно — отсек клемм.
 function approach(){
  if(mode!=='cut')return;
  const from=seen||pose(),w=canvas.clientWidth/canvas.clientHeight||1;
  front=from.zoom>1.9?-front||1:1;
  const span=Math.max(top-bottom,width/w);
  az=front>0?cutYaw()-.72:cutYaw()-pi+.72;el=.2;zoom=Math.min(8,span/Math.max(134,134/w));
  dy=155-(top+bottom)/2;px=-center;pz=0;
  swing.start(from,pose());dirty=true;
 }
 const cutAz=()=>k==='CFC'||k==='CFP'?-.63:.18,cutYaw=()=>cutAz()+.92;
 // Ракурс нового режима берётся сразу, камера доезжает до него плавно.
 function setMode(m){const before=pose(),same=m===mode;swing.stop();pickMode(m);if(!same&&m!=='cell')swing.start(before,pose())}
 function pickMode(m){
  const wasCell=mode==='cell',cut=m==='cut'||m==='cell';
  mode=m;lastStamp='';section(cut);headPlane.constant=headCut.value.w=cut?.0001:1e5;dirty=true;
  if(wasCell&&m!=='cell')reset();
  for(let p of parts){
   if(p.mat)p.obj.material=p.shell&&m==='xray'?ghost:p.mat;
   p.obj.visible=!(cut&&([plate.m,glass,tagPlate.m].includes(p.mat)||p.obj.userData.stroke))&&!(m==='cell'&&p.obj.userData.upper)&&!(m==='xray'&&p.obj.userData.screen);
   if(p.obj===cutFace)p.obj.visible=cut;
   if(p.obj.userData.internal)p.obj.visible=!cut;
   if(p.obj.userData.gas)p.obj.visible=cut||m==='xray';

  }
  if(m==='cell'){az=.035;el=.025;zoom=1;dy=px=pz=0}
  if(m==='cut'){az=cutAz();el=.09;zoom=1;dy=px=pz=0}
  if(m==='explode'){az=.86;el=.25;zoom=1;dy=px=pz=0}
  if(m==='solid')reset();
 }
 const flowing=(s,r)=>k==='CD'?(Math.abs(r.dp)>.001?Math.sign(r.dp)*Math.min(1,Math.abs(r.dp)/60):0):s.input/110;
 function draw(s,r,dt,force=false){
  if(MachineKit.inspecting)return;
  const moved=swing.step();if(moved){({az,el,zoom,dy,px,pz}=moved);dirty=true}
  const led=hand.step();if(led)dirty=true;
  if(sharp.step(led||!!moved||hand.held||spread.active,1.75))dirty=true;
  if(mode==='cell')spread.set(0);
  explode=spread.step(mode==='explode');if(spread.active)dirty=true;
  const turned=cutYaw()*pivot.step(mode==='cut');if(pivot.active||turned!==yaw)dirty=true;
  yaw=turned;
  if(mode==='cut'){const flat=explode<.001;if(cutFace.visible!==flat){cutFace.visible=flat;dirty=true}}
  const str=s.fault==='open'?'':(r.pv/1000).toFixed(2),shown=str+s.root;
  const stamp=RoseCell.stamp(s,r);
  if(stamp!==lastStamp){dirty=true;lastStamp=stamp;if(cutFace.visible){RoseCell.draw(cap.g,s,r);cap.t.needsUpdate=true}}
  if(!dirty&&!force&&pausedBefore===s.paused&&shown===last&&(!pulses||!flowing(s,r)||mode==='solid'||mode==='cell'||mode==='explode'||!dt))return;
  dirty=false;
  if(last!==shown){
   // Лицевая панель ЖКИ: окно, перемычки ALARM и SECURITY сверху и снизу (РЭ, рис. 3-12).
   const g=face.g,part=Math.max(0,Math.min(1,(r.i-4)/16));g.setTransform(1.5,0,0,1.5,0,0);g.fillStyle='#0b0d0f';g.fillRect(0,0,512,512);
   g.fillStyle='#15191c';g.fillRect(28,124,456,264);
   const grad=g.createLinearGradient(40,136,470,380);grad.addColorStop(0,'#cfd3d3');grad.addColorStop(1,'#b4b9b9');g.fillStyle=grad;g.fillRect(40,136,432,240);
   const ink='#23282b';g.fillStyle=g.strokeStyle=ink;
   if(str){
    g.lineWidth=2;g.strokeRect(54,150,404,26);g.fillRect(54,150,404*part,26);
    g.font='600 20px Arial';g.textAlign='left';g.fillStyle=part>.1?'#d6dada':ink;g.fillText('0%',60,170);g.textAlign='right';g.fillStyle=part>.97?'#d6dada':ink;g.fillText('100%',452,170);
    g.fillStyle=ink;g.textAlign='center';g.font='600 104px Arial';g.fillText(str,256,276,390);
    g.font='600 34px "DejaVu Sans Mono",Menlo,monospace';g.textAlign='right';g.fillText('kPa',446,320);
    if(s.root){g.lineWidth=3.5;g.beginPath();for(const [x,y] of [[66,308],[74,304],[82,320],[92,294],[116,294]])g.lineTo(x,y);g.stroke()}
    g.textAlign='center';g.fillText('DIFF PRESSURE',256,362);
   }
   g.fillStyle='#7f8a90';g.textAlign='center';g.font='600 15px Arial';g.fillText('ALARM',256,82);g.fillText('SECURITY',256,440);
   g.fillText('HI',206,48);g.fillText('LO',306,48);g.fillText('ON',206,474);g.fillText('OFF',310,474);
   g.setTransform(1,0,0,1,0,0);
   face.t.needsUpdate=true;last=shown;
  }
  for(const {obj,offset,p} of parts)obj.position.set(p.x+offset[0]*explode,p.y+offset[1]*explode,p.z+offset[2]*explode);
  headUnit.rotation.y=yaw;band(yaw);
  headPlane.normal.set(Math.cos(yaw),0,-Math.sin(yaw));headCut.value.set(Math.cos(yaw),0,-Math.sin(yaw),headPlane.constant);
  for(const {obj} of parts){
   if(obj.userData.fault)obj.visible=!cutFace.visible&&s.fault===obj.userData.fault;
   if(obj.userData.stroke){
    const {d,i,type,back,still}=obj.userData.stroke;
    if(still||!(type==='equal'?s.eq:type==='vent'?s.vent[i]:!s.block[i]))continue;
    if(type==='equal')obj.position.z+=9;else if(back)obj.position.z-=9;else obj.position.x+=9*d;
   }
  }
  const bow=Rose.bow(r.cell,s.span);
  if(lastBow!==bow&&!cutFace.visible&&(mode!=='solid'||k==='L')){flex.forEach(f=>f(bow));lastBow=bow}
  pausedBefore=s.paused;for(const arrow of arrows){
   arrow.visible=!s.paused&&mode==='solid'&&(k==='CD'?Math.abs(r.dp)>.001:s.input>0);
   arrow.rotation.z=k==='CD'&&r.dp<0?pi:0;
  }
  if(water){water.scale.y=37+171*s.input/3;water.position.y+=water.scale.y/2}
  if(pulses){
   const seen=!s.paused&&explode<.001&&(mode==='xray'||mode==='cut');
   pulses.update(seen?flowing(s,r):0,mode==='cut',dt||0);
  }
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  if(w!==W||h!==H||D!==sharp.ratio){W=w;H=h;D=sharp.ratio;renderer.setPixelRatio(D);renderer.setSize(w,h,false)}
  const close=mode==='cell',span=close?Math.max(108,161/(w/h)):Math.max(top-bottom+160*explode,(width+155*explode)/(w/h));
  const dist=.001*span*2.35/zoom,tx=close?0:(center+px)*.001,ty=((close?22:(top+bottom)/2+16*explode)+dy)*.001,tz=pz*.001;
  camera.aspect=w/h;seen={...pose(),span};camera.position.set(tx+dist*Math.cos(el)*Math.sin(az),ty+dist*Math.sin(el),tz+dist*Math.cos(el)*Math.cos(az));
  camera.lookAt(tx,ty,tz);camera.updateProjectionMatrix();renderer.render(scene,camera);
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
   node.onclick=()=>{const key=obj.name==='Плата электроники'?'electronics':obj.name==='Маркер'?'process':obj.name==='Чувствительная мембрана'?'membrane':'primary';onPick(key);if(key==='electronics')approach()};
   node.hidden=a<0||b<0||a>400||b>400;
   if(!node.hidden)paths.push(`<path d="M${a} ${b} L${side<0?38:362} ${y*400+11*400/h}" stroke="var(--muted)" stroke-width=".8"/><circle cx="${a}" cy="${b}" r="2" fill="var(--fluid)"/>`);
  });lines.innerHTML=paths.join('');
 }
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
   const part=ray.intersectObjects(root.children.filter(o=>o.visible&&o.name!=='Тень'),true).find(v=>v.object.visible);
   if(part){const up=part.point.y>.07;onPick(up?'electronics':'primary');if(up)approach()}
  }
 });
 const lim=v=>Math.min(300,Math.max(-300,v));
 function scale(f){hand.nudge(f)}
 let down=0;
 canvas.addEventListener('pointerdown',e=>{tap=down++?null:e});
 canvas.addEventListener('pointermove',e=>{if(tap&&Math.hypot(e.x-tap.x,e.y-tap.y)>6)tap=null});
 for(const n of ['pointerup','pointercancel'])canvas.addEventListener(n,()=>down=Math.max(0,down-1));
 const sharp=MachineKit.sharp(1.75),hand=MachineKit.hand(canvas,{
  grab(){swing.stop()},
  turn(a,b){az+=a;el=Math.max(-1.3,Math.min(1.3,el+b))},
  zoom(f){zoom=Math.max(.65,Math.min(8,zoom*f))},
  pan(x,y){const step=(seen?.span||top-bottom)/(H||1)/zoom,go=x*step;dy=lim(dy+y*step);px=lim(px-go*Math.cos(az));pz=lim(pz+go*Math.sin(az))}
 });
 new ResizeObserver(()=>dirty=true).observe(canvas);
 return {build,draw,reset,inspector,setMode,scale,pose(a,e,z=1,y=0,x){swing.stop();hand.stop();az=a;el=e;zoom=z;dy=y;px=pz=0;if(x!==undefined){explode=x;spread.set(x)}dirty=true},stats:()=>[parts.length,renderer.info.render.triangles]};
}
