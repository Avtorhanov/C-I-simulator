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
function makeRose(canvas,onPick,onValve=()=>{}){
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
 const BLUE=Shell.BLUE;
 const metal=M.stainless({color:[.73,.765,.81],metalness:.62,roughness:.36}),cast=M.aluminium({color:0xb8c3d1,roughness:.82}),
 grey=M.satin({color:0x84898d,metalness:.35,roughness:.74}),
 black=M.rubber(),dark=M.steelDark({roughness:.72}),brass=M.brass(),shine=M.steel({color:[.8,.81,.82],metalness:.8,roughness:.27,finish:null}),
 zinc=M.brass({color:[.72,.6,.34],roughness:.34}),
 navy=M.paint({color:BLUE,roughness:.45,clearcoat:.3}),
 ringBlue=M.plastic({color:0x0a35c8,roughness:.4}),ringGreen=M.plastic({color:0x2ea55a,roughness:.42}),ringRed=M.plastic({color:0xb81f24,roughness:.4}),
 gold=M.paint({color:0xf0a13a}),cool=M.paint({color:0x2f86e0}),
 glass=M.glass({transmission:0,opacity:.10,depthWrite:false}),ghost=new T.MeshStandardMaterial({color:0x70b6d2,transparent:true,opacity:.135,depthWrite:false,roughness:.35});
 const faultMat=new T.MeshBasicMaterial({color:0xff4732});
 const fixed=m=>{const x=m.clone();x.clippingPlanes=null;x.side=T.FrontSide;return x};
 const hot=fixed(gold),cold=fixed(cool),copper=fixed(brass),core=fixed(metal);
 const tracer=new T.MeshBasicMaterial({color:0x49eccc});
 const liquid=new T.MeshStandardMaterial({color:0x0dcdb4,transparent:true,opacity:.55});
 const root=new T.Group();root.scale.setScalar(.001);scene.add(root);
 // Своя секущая плоскость головы: те же крышки сечения, но другие параметры плоскости.
 const headCut={value:new T.Vector4(1,0,0,1e5)},headPlane=new T.Plane(new T.Vector3(1,0,0),1e5),headPlanes=[headPlane];
 MachineKit.CUTS.push({planes:headPlanes,uniforms:[headCut]});
 const own=m=>{const patch=m.onBeforeCompile;m.onBeforeCompile=sh=>{patch(sh);sh.uniforms.uCutA=sh.uniforms.uCutB=headCut};m.clippingPlanes=headPlanes;return m};
 const paintH=own(M.paint({color:BLUE,roughness:.5,clearcoat:.3,clearcoatRoughness:.35})),
 metalH=own(M.stainless({color:[.74,.75,.76],metalness:.75,roughness:.38})),darkH=own(M.steelDark({roughness:.72})),blackH=own(M.rubber()),bezelH=own(M.plastic({color:0x0b0d0f})),
 steelF=fixed(metal),plugF=fixed(M.plastic({color:0x0c0e10})),sealF=fixed(M.ceramic()),jumpF=own(M.plastic({color:0x2a4a86}));
 const flat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.6});
 let home=root,headUnit,band,wiring,clip,front=0,yaw=0;
 // Ход разборки, который меняет форму: плата выдвинута, фишка шлейфа, кабель вынут, жилы отведены.
 const ZERO=[0,0,0],loose={pull:ZERO,lead:ZERO,cable:0,core:ZERO};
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
 let pausedBefore,k,opt,U=null,cut=null,ticks=[],nodes={},parts=[],points,flex,water,arrows,pulses,last=null,mode='solid',explode=0;
 face.m.clippingPlanes=rimText.m.clippingPlanes=tagPlate.m.clippingPlanes=headPlanes;
 const spread=MachineKit.tween(),facing=MachineKit.tween(),swing=MachineKit.glide(),pivot=MachineKit.tween(),snug=MachineKit.tween();
 let az=.42,el=.17,ro=0,reach=1,zoom=1,dy=0,px=0,pz=0,seen=null,dirty=true,W,H,D,top,bottom,width,center;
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
 const oilMat=new T.MeshStandardMaterial({color:0x22c4ae,roughness:.36}),sealMat=fixed(M.paint({color:0xb092ff})),sealW=fixed(M.paint({color:0xb092ff}));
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
 function needle(i,type,y,off){
  const d=i*2-1,stroke={i,type,dir:new T.Vector3(d,0,0),travel:RoseCell.TRAVEL};
  // Дренажный клапан на торце фланца: корпус, боковой выход и игла под ключ.
  const o=[d*28,off[1],0],keep=(q,still)=>{q.userData.stroke={...stroke,still};q.userData.valve=valveId(type,i);q.rotation.z=-d*pi/2;return q};
  keep(part('Корпус дренажа',fuse([cyl(9,50.5,52.5,36),cyl(8.4,52.5,64,6,0,1),cyl(6.4,64,69,36)]),metal,0,y,0,o,true),true);
  keep(part('Игла',fuse([cyl(3.4,67,72,24),cyl(5,72,78,6,0,.8)]),shine,0,y,0,[d*50,off[1],0]));
  const spout=disc('Выход дренажа',metal,3,6,d*58,y-9.5,0,'y',o,true,1.6);spout.userData.stroke={...stroke,still:true};
 }
 // Винт со шлицем: головка и стержень вдоль y, наружу +y.
 const screwHead=(r,h,len)=>fuse([G.disc(r,h,.3,28).translate(0,h/2,0),G.disc(r*.55,len,.3,16).translate(0,-len/2,0)]);
 // Имя вентиля то же, что у его кнопки.
 const valveId=(type,i=0)=>type==='equal1'?'eq2':type.startsWith('equal')?'eq':type==='mid'?'vm':type[0]+i;
 // Рёбра крышки одной геометрией.
 function ribs(d,off){part('Рёбра крышки',Shell.ribs(),paintH,0,157,d*49.5,off,true)}
 // Лазерная гравировка на корпусе модуля, табличка и рельефная надпись крышки. Номера условные.
 function engrave(){
  const model=k==='DL'?'CD':k,g=plate.g,span=(Rose.specs[k][2]/1000).toFixed(1).replace('.0',''),ink='#20282e';
  g.clearRect(0,0,1536,384);g.fillStyle=ink;g.strokeStyle=ink;g.textAlign='left';g.lineWidth=3;
  const row=(t,x,y,z,f='600 ')=>{g.font=f+z+'px "DejaVu Sans Mono",Menlo,monospace';g.fillText(t,x,y)};
  row('SW 1.0.2   HW 1.0.0',300,62,27);row('SERIAL NO. 000000 · УЧЕБНЫЙ',300,102,27);row('MAX W.P. 250 BAR',300,142,27);row('MODEL 3051'+model,300,182,30,'700 ');row('CAL. '+(k==='DL'?'SEE LRV / URV':'0 TO '+span+' kPa'),300,222,27);
  g.strokeRect(300,244,250,96);g.strokeRect(562,244,250,96);g.strokeRect(824,244,250,96);
  g.fillRect(312,256,22,22);row('HART 4–20 mA',344,277,24);row('2-WIRE',344,318,24);
  row('SUPPLY',632,280,24);row('10.5–42.4 VDC',586,318,25);row('OUTPUT',894,280,24);row('4–20 mA DC',876,318,25);
  g.font='800 58px Arial';g.fillText('ROSEMOUNT',824,92);g.font='700 42px Arial';g.fillText('3051'+model,824,146);row('PRESSURE TRANSMITTER',824,190,24);
  plate.t.needsUpdate=true;
  const t=tagPlate.g;t.fillStyle='#c3cacf';t.fillRect(0,0,1024,512);t.fillStyle='#27333b';t.textAlign='center';
  t.font='700 66px Arial';t.fillText('3051'+model,512,130);t.font='600 40px monospace';
  ['4–20 mA · HART','Перепад давления','Учебная модель · не заменяет РЭ'].forEach((v,i)=>t.fillText(v,512,230+80*i));tagPlate.t.needsUpdate=true;
  Shell.rim(rimText.g);rimText.t.needsUpdate=true;
 }
 // Шлейф сенсорного модуля. Нижний конец стоит в шейке, верхний держит фишку: идёт за ней, когда плату выдвигают и фишку снимают.
 const LEAD=[0,131.5,8.4];
 function ribbon(offset){
  const wires=12,cols=wires*3+1,rows=26,pitch=1.05,color=[],idx=[];
  const grey=new T.Color(0xaab2b7),edge=new T.Color(0xc5372d),dim=new T.Color(0x7d868c);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)(i%3?(i<3?edge:grey):dim).toArray(color,3*(j*cols+i));
  for(let j=1;j<rows;j++)for(let i=1;i<cols;i++){const a=(j-1)*cols+i-1,b=j*cols+i-1;idx.push(a,a+1,b,b,a+1,b+1)}
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(new Float32Array(rows*cols*3),3));
  g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setIndex(idx);
  const mesh=part('Шлейф сенсора',g,flat,0,0,0,offset);mesh.frustumCulled=false;mesh.userData.upper=true;
  let old='';
  // a — поворот головы, d — смещение фишки от разъёма платы.
  return (a,d)=>{
   const key=a+'/'+d.map(v=>v.toFixed(2));if(old===key)return;old=key;
   const fold=1+d[1]/36,p=g.attributes.position;
   const q=new T.CatmullRomCurve3([[0,97,7.5],[0,101,9.5],[0,106,8],[0,113,6],[0,121,6],[0,127,7.2],[0,132,8.4]].map(([x,y,z],i)=>{const t=i/6,w=t*t*(3-2*t);return new T.Vector3(x+d[0]*w,97+(y-97)*fold,z+d[2]*w+(1-fold)*5*Math.sin(t*pi)*(i%2?-1:1))}));
   for(let j=0;j<rows;j++){
    const u=j/(rows-1),c=q.getPoint(u),t=Math.min(1,Math.max(0,(u-.06)/.4)),b=a*t*t*(3-2*t);
    for(let i=0;i<cols;i++){
     const x=(i/3-wires/2)*pitch+c.x,z=c.z+(i%3?.42:.12);
     p.setXYZ(j*cols+i,x*Math.cos(b)+z*Math.sin(b),c.y,z*Math.cos(b)-x*Math.sin(b));
    }
   }
   g.computeVertexNormals();p.needsUpdate=true;
  };
 }
 // Жилы кабеля: от ввода под винты «+» и «−», с наконечниками. Кабель вынимают — жилы уходят за ним через ввод.
 const CORES=[[0xd3382c,[[69,181,-22],[43,181,-23.2],[36,181,-26],[25,178,-32],[16,171.5,-34],[12.8,167.6,-32],[12.5,164.4,-29.6]]],[0x262b33,[[69,178.6,-22],[43,178.4,-23.2],[36,178.4,-27],[23,174.4,-34.7],[8,171.6,-35.4],[.8,168,-32.6],[0,164.4,-29.6]]]];
 function cores(off0){
  const list=CORES.map(([color,path])=>{
   const curve=new T.CatmullRomCurve3(path.map(q=>new T.Vector3(...q)),false,'catmullrom',.4);
   const g=fuse([new T.TubeGeometry(curve,44,1.15,8,false),G.rbox(3.4,4.6,.8,.2,1).translate(path[6][0],165.2,-29.2)]);
   part('Жилы кабеля',g,fixed(M.plastic({color,roughness:.45})),0,0,0,off0).frustumCulled=false;
   const base=g.attributes.position.array.slice(),L=curve.getLength(),P=curve.getSpacedPoints(120),at=[];
   // Для каждой вершины: место вдоль жилы и смещение от её оси.
   for(let i=0;i<base.length/3;i++){let b=0,near=1e9;for(let j=0;j<=120;j++){const d=(base[3*i]-P[j].x)**2+(base[3*i+1]-P[j].y)**2+(base[3*i+2]-P[j].z)**2;if(d<near){near=d;b=j}}at.push([b/120*L,base[3*i]-P[b].x,base[3*i+1]-P[b].y,base[3*i+2]-P[b].z])}
   return {g,base,at,L,spot:s=>s<=0?[69-s,path[0][1],path[0][2]]:P[Math.min(120,Math.round(s/L*120))].toArray()};
  });
  let old='';
  // d — насколько кабель вынут, off — насколько жилы отведены от клемм: в проходе ввода они остаются на месте.
  return (d,off)=>{
   const key=d.toFixed(1)+'/'+off.map(v=>v.toFixed(1));if(key===old)return;old=key;
   for(const {g,base,at,spot,L} of list){
    const p=g.attributes.position,D=Math.min(d,L+4);
    if(D<.05&&!off.some(v=>Math.abs(v)>.05))p.array.set(base);
    else for(let i=0;i<at.length;i++){const [s,x,y,z]=at[i],q=spot(s-D),k=Math.max(0,Math.min(1,(q[0]-18)/22));
     p.setXYZ(i,q[0]-D+x-off[0]*k,q[1]+y-off[1]*k,q[2]+z-off[2]*k)}
    g.computeVertexNormals();p.needsUpdate=true;
   }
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
   .text(-17,-24,'4–20 мА · HART',2,'#e9f2ea',-38).fill(30);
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
  // Знак заземления возле винта корпуса.
  for(const [y,w] of [[16.6,7],[15,4.4],[13.4,1.8]])b.box(12,y+1.4,w,.6,.1,0xf1f3ee,{z:6});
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
  // Невыпадающие винты клеммного блока, 9 и 5 часов (п. 5.4.2).
  for(const [x,y] of [[31.5,-1],[-17.5,-27]])part('Винт клеммного блока',screwHead(3.1,2.2,9),steelF,x,Y+y,-21.2,B).rotation.x=-pi/2;
  wiring=cores([0,lift,-46]);
  label(mount(mainBoard(),0,Y,14,P),'Электроника',k==='L'?1:-1,k==='L'?.1:.16);
  // Невыпадающие винты платы: стойки, за которые её вытягивают (п. 5.4.3). В них же входят винты ЖКИ.
  for(const d of [-1,1])part('Винт платы',fuse([G.disc(2.9,12.6,.4,6).translate(0,7.1,0),G.disc(1.7,9,.3,16).translate(0,-3.6,0)]),copper,d*33,Y,14,P).rotation.x=pi/2;
  box('Фишка шлейфа',plugF,15,4.6,3.6,...LEAD,P,false,.5);clip=parts.at(-1);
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
  // Стопорный винт поворота корпуса под шестигранник 5/64″ (рис. 3-10). Место на переходнике условное.
  {const n=[-Math.SQRT1_2,0,Math.SQRT1_2],p=n.map(v=>v*36);p[1]=105;
   placed('Прилив стопора',G.disc(5.6,7,.9,32).translate(0,.5,0),paintH,p,n,up,true);
   placed('Стопорный винт',fuse([G.disc(2.9,6,.4,24).translate(0,2.2,0),G.disc(3.6,1,.2,24,1.5).translate(0,4.9,0)]),steelF,p,n,up,false)}
  box('Внутренняя заглушка шлейфа',plugF,22,15,11,0,112.5,6.4,up,false,2);
  home=root;
  const upper=parts.length,mid=[0,46,0];
  disc('Шейка',metal,36,33,0,83,0,'y',mid,true,25);
  disc('Кольцо',navy,37,4.6,0,68.6,0,'y',mid,true,25);
  disc('Кольцо',black,35,1.6,0,99.4,0,'y',mid,true,25);
  mount(sensorBoard(),0,83,4.5,[0,13,0]).userData.upper=true;
  band=ribbon([0,13,0]);
  part('Шильдик',new T.CylinderGeometry(36.12,36.12,26,64,1,true,-1.47,2.94),plate.m,0,84,0,mid,true);
  engrave();
  // Сенсорный модуль: литьё с покатыми плечами, аркой спереди и карманами под болты.
  const off=[0,10,0];
  const plan=slab([[-47.5,-28],[-42,-33.5],[42,-33.5],[47.5,-28],[47.5,28],[42,33.5],[-42,33.5],[-47.5,28]],21,1.2).rotateX(pi/2).translate(0,35.6,0);
  const wing=slab([[-47.5,44],[-47.5,54],[-37,66],[37,66],[47.5,54],[47.5,44]],27,1.6);
  const arch=new T.Shape();arch.moveTo(-34,44);arch.bezierCurveTo(-28,46,-25,50,-22,57);arch.bezierCurveTo(-19,64,-13,66,0,66);
  arch.bezierCurveTo(13,66,19,64,22,57);arch.bezierCurveTo(25,50,28,46,34,44);arch.closePath();
  const bell=slab(arch,66,1.6,[],10),bp=bell.attributes.position;
  for(let i=0;i<bp.count;i++)bp.setZ(i,bp.getZ(i)*(1-.17*Math.max(0,(bp.getY(i)-50)/16)));
  const dome=G.lathe([[0,44],[31,44],[31.5,52],[34,60],[36,63],[36,66.6],[0,66.6]],56);
  const signs=[...stamp('H',-39,35,33.7),...stamp('L',39,35,33.7)];
  part('Основание сенсора',fuse([plan,wing,crease(bell,30),dome,...signs]),grey,0,0,0,off,true);
  const block=(h,y)=>slab([[-51.5,-31],[-47,-35.5],[47,-35.5],[51.5,-31],[51.5,31],[47,35.5],[-47,35.5],[-51.5,31]],h,1.4).rotateX(pi/2).translate(0,y,0);
  if(!U)part('Копланарный фланец',fuse([block(25,12.5),...stamp('H',-40,13,35.7),...stamp('L',40,13,35.7)]),grey,0,0,0,[0,-17,0],true);
  disc('Обойма ячейки',dark,16,24,0,49,0,'x',[0,9,0],true,13);
  const first=parts.length;
  label(sheet('Чувствительная мембрана',copper,0,49,13,'x',[0,9,0],RoseCell.center),'Мембрана Δp',1,.49);
  for(let i=0;i<2;i++){
   const d=i*2-1,x=d*27,sealed=k==='L'&&!i,ink=sealed?sealW:chamber(i);
   disc('Электрод',core,12,1.5,d*9,49,0,'x',[d*16,9,0],false,2.6);
   sheet('Масляная полость',fill,0,49,13,'x',[d*8,9,0],RoseCell.center,
    (u,h)=>i?[h+.28,8.25]:[-8.25,h-.28]);
   disc('Кольцо PTFE',sealF,16,3,x,25,0,'y',[0,-2,0],true,14).userData.ring=true;
   const shape=(u,w)=>RoseCell.isolate(u,d,w)-25;
   sheet('Разделительная мембрана',core,x,25,14,'y',[0,-2,0],shape);
   line('Масло',oilMat,[[x,30,0],[x,41,0],[d*20,49,0],[d*8,49,0]],2.5,[0,9,0]);
   sheet('Полость под разделителем',ink,x,25,14,'y',[0,-17,0],shape,
    (u,h)=>[-12+11*u*u,h-.28]);
   sheet('Масло за разделителем',fill,x,25,14,'y',[0,9,0],shape,
    (u,h)=>[h+.28,9-8*u*u]);
   if(!U)disc('Канал',ink,3.5,14,x,7,0,'y',[0,-17,0]);
   if(!U&&!sealed){
    disc('Подвод к седлу',ink,2.1,23,d*38.5,13,0,'x',[0,-17,0]);
    needle(i,'vent',13,[0,-17,0]);
   }
   for(const z of [-24,24]){
    // У блока 305 болты стоят снизу, наверху видны только их концы (п. 3.11.1): их рисует узел.
    if(!U?.bolted)part('Болт фланца',fuse([cyl(4,.5,46.4,24),cyl(7.2,46.8,52.4,6,0,.9),cyl(8,45.9,47,32)]),shine,d*39,0,z,[0,57,0],true);
   }
   if(U)continue;
   const v=disc('Маркер',ink,2.3,1,x,13,35.7,'z',[0,-17,0]);
   const stop=disc('Блокировка',faultMat,8,4,x,1,1,'y',[0,-17,0]);
   stop.userData.fault=d<0?'hp':'lp';
   label(v,d<0?'HP · плюс':'LP · минус',d,.65);
  }
  for(const p of parts.slice(first))if(!p.shell)p.obj.userData.internal=true;
  // Что уходит вместе с сенсорным модулем при разборке; остальное ниже плоскости y = 25 — фланец.
  for(const {obj:o} of parts.slice(upper))if(!/^(Болт фланца|Кольцо PTFE|Копланарный фланец|Полость под разделителем|Канал|Подвод к седлу|Маркер|Блокировка|Корпус дренажа|Игла|Выход дренажа)$/.test(o.name))o.userData.module=true;
  if(U)for(const p of parts.slice(upper))p.top=true;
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
  const st=MachineKit.stream(home,{lanes,per:10,r:r>20?1.5:.8,len:r>20?9:5,round:14,seed:7});
  const lane=(l,back)=>{const q=r*.86*Math.sqrt((l+.5)/lanes),h=q*Math.cos(l*ga),z=q*Math.sin(l*ga);return[h,back?Math.sign(back)*(Math.abs(z)+1):z]};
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
 /* 3051L на закрытом сосуде. HP — мембрана фланца, полость за ней запаяна на заводе: сбрасывать в приборе нечего.
  * LP — газ сосуда через копланарный фланец с дренажным клапаном (лист 00813-0100-4001, рис. 23, с. 107).
  * С кольцом (код F2, рис. 24, с. 108): полость Ø61 × 25 перед мембраной, два порта ¼–18 NPT по вертикали
  * (РЭ 00809-0100-4002, п. 3.3, с. 26). Вентили портов, кран штуцера, кран отбора и отстойник — типовая обвязка, условно. */
 const RINGED={shift:109,x:-124,R:30.4,Y:-20};
 // Вентиль в кубике: вход и выход по вертикали через боковое седло, шпиндель вдоль +x. up — вход снизу.
 function cube({at:[x,y],type,i,feed,past,off,name,from,to}){
  const d=Math.sign(to-from);
  note(box('Корпус вентиля',bodySteel,22,22,22,x,y,0,off,true,2),type);
  line('Канал к вентилю',feed,[[x-3,from,0],[x-3,y-d*3,0],[x-2,y,0],[x+1.5,y,0]],2.6,off).userData.note=type;
  line('Канал за седлом',past,[[x+3,y,0],[x+6,y,0],[x+7,y+d*3,0],[x+7,to,0]],2.4,off).userData.note=type;
  disc('Выход вентиля',metal,4.6,10,x+7,y+d*15,0,'y',off,true,2.6);
  return needleValve({at:[x+2,y,0],dir:[1,0,0],face:9,long:36,grip:34,type,i,ring:'red',name,off});
 }
 const note=(q,type)=>{q.userData.note=type==='top'?'flush':type==='drip'?'vent':type==='vent'?'flush':type;return q};
 // Часть круглой полости ниже (или выше) зеркала: u — доля высоты.
 function segment(R,len,u,above){
  const h=R*(2*u-1),a=Math.asin(Math.max(-1,Math.min(1,h/R))),q=new T.Shape();
  if(above)q.absarc(0,0,R,a,pi-a,false);else q.absarc(0,0,R,pi-a,2*pi+a,false);
  return new T.ExtrudeGeometry(q,{depth:len,curveSegments:40,bevelEnabled:false}).translate(0,0,-len/2).rotateY(pi/2);
 }
 function vessel(off,S){
  const x=-246-S,floor=bottom+3;
  const volume=disc('Жидкость',liquid,100,1,x,-57,0,'y',off);
  water=volume;
  drilled('Стенка сосуда','tank',ghost,x,0,off,false);
  const lid=y=>part('Эллиптическое днище',G.lathe([[0,0],[105,0],[104,7],[94,16],[78,22],[58,27],[30,30],[0,31]],80),cast,x,y,0,off,true);
  lid(223);lid(-58).rotation.x=pi;
  for(const y of [-56,222])disc('Шов днища',metal,107,7,x,y,0,'y',off,true,99);
  for(const d of [-1,1]){
   for(const z of [-52,52]){
    disc('Опора ёмкости',dark,9,-69-floor,x+65*d,(floor-69)/2,z,'y',off,true);
    disc('Пята',metal,16,5,x+65*d,floor,z,'y',off,true);
   }
  }
  disc('Штуцер сосуда',metal,33,24,-132-S,-20,0,'x',off,true,26);
  flange('Ответный фланец DN50',cast,82.5,26,16,-118-S,-20,4,62.5,9,off);
  // Стяжки фланцев: [центр, длина, гайки].
  for(const [c,len,...nuts] of S?[[-122,92,-161,-81],[-217,56,-241,-193]]:[[-106,58,-131,-81]])for(let j=0;j<4;j++){
   const a=(j+.5)*pi/2,cy=-20+62.5*Math.cos(a),z=62.5*Math.sin(a);
   disc('Шпилька фланца',dark,7.8,len,c,cy,z,'x',off,true);
   for(const f of nuts)disc('Гайка фланца',metal,12,10,f,cy,z,'x',off,true,0,6);
  }
  for(let i=0;i<=12;i++)box('Риска уровня',core,i%4?8:20,2,2,x,-20+i*14.25,106,off);
 }
 // Кран на отборе газа, сухая линия и отстойник в её нижней точке.
 function dryLeg(off,S){
  const X=-123-S,gas=fluid('gasL',(s,r)=>s.fault==='swap'?r.hp:r.lp,true),cam=fluid('dryL',(s,r)=>r.l,true),low=-104;
  label(disc('Отбор газа',metal,12,10,-139-S,197,0,'x',off,true,4),'Отбор газа',-1,.15).userData.note='process';
  note(box('Корпус крана отбора',bodySteel,22,24,24,X,197,0,off,true,2),'block');
  line('Газ до крана',gas,[[-142-S,197,0],[X-8,197,0],[X-5,191,0],[X,191,0],[X,196.5,0]],3,off).userData.note='process';
  line('Газ за краном',cam,[[X,201,0],[X+5,201,0],[X+8,197,0],[-101-S,197,0]],3,off).userData.note='process';
  label(needleValve({at:[X,199,0],dir:[0,1,0],face:10,long:38,grip:40,type:'block',i:1,ring:'blue',name:'Кран отбора LP',off,spin:pi/2}),'Кран отбора',-1,.02);
  disc('Муфта LP',dark,11,10,-106-S,197,0,'x',off,true,4,6);
  line('Конец линии',cam,[[27,0,0],[27,-20,0],[27,-39.5,0]],3.9,off);
  const way=[[27,-58,0],[60,-58,0],[96,-56,0],[106,-46,0],[106,187,0],[100,197,0],[94,197,-81],[78,197,-95],[-78-S,197,-95],[-91-S,197,-81],[-91-S,197,-9],[-94-S,197,-2],[-101-S,197,0]];
  // Линия окрашена по давлению среды. При разборке среды нет, видна сама труба.
  const tube=line('Сухая линия LP',metal,way,4,off);tube.userData.note='process';ticks.push(()=>{tube.visible=taken()});
  label(line('Сухая линия LP',cam,way,4,off),'Сухая линия LP',1,.22).userData.note='process';
  disc('Гайка LP',metal,12,12,27,-40,0,'y',off,true,5,6);
  line('Ввод в отстойник',cam,[[27,-39,0],[27,-52,0],[27,-68,0]],4,off);
  note(disc('Тройник линии',metal,9,17,27,-57,0,'y',off,true,4.2),'process');
  note(disc('Отстойник',metal,12,28,27,-80,0,'y',off,true,9.4),'drip');
  const pot=disc('Конденсат',fluid('cond',(s,r)=>r.l,true),9.2,1,27,-92,0,'y',off),air=disc('Газ в отстойнике',fluid('potL',(s,r)=>r.l,true),9.2,1,27,-92,0,'y',off);
  // Жидкость темнее газа под тем же давлением: граница видна.
  const ink=new T.Color(0x06222b);ticks.push(s=>{const m=nodes.cond.mat;m.color.lerp(ink,.55);const h=24*s.cond;pot.visible=h>.2;for(const [q,a,b] of [[pot,0,h],[air,h,24]]){q.scale.y=Math.max(.01,b-a);q.position.y+=(a+b)/2}});
  label(cube({at:[27,low],type:'drip',i:1,feed:fluid('cond2',(s,r)=>r.l,true),past:fluid('outD',(s,r)=>s.drip?r.l:Rose.receiver,true),off,name:'Дренаж сухой линии',from:-92,to:-124}),'Дренаж линии',1,.93);
  jet(1,[34,-124,0],[0,-1,0],s=>s.drip,s=>s.cond>0);
  jet(1,[58,-2,0],[0,-1,0]);
 }
 // Кран на штуцере и промывочное кольцо между ответным фланцем и мембраной.
 function flush(off){
  const {x,R,Y}=RINGED,wet=chamber(0),proc=process(0),C=-184,A=[-30,-50,0];
  note(disc('Корпус крана HP',bodySteel,52,34,C,Y,0,'x',off,true,29),'block');
  for(const e of [-1,1]){flange('Фланец крана',bodySteel,82.5,18,14,C+e*23,Y,4,62.5,9,off).userData.note='block';note(disc('Седло крана',packing,28.6,3,C+e*18.5,Y,0,'x',off,false,18),'block')}
  flange('Фланец кольца DN50',cast,82.5,26,16,-146,Y,4,62.5,9,off);
  const e=Math.sqrt(27*27-18*18),arc=Array.from({length:25},(_,i)=>{const a=-Math.asin(e/27)+2*Math.asin(e/27)*i/24;return[27*Math.cos(a),27*Math.sin(a)]});
  const ball=part('Шар крана',G.lathe([...arc,arc[0]].map(([a,b])=>[a,b]),64).rotateZ(pi/2),bright,C,Y,0,off,false),core_=part('Жидкость в шаре',G.disc(17.8,2*e,.2,40).rotateZ(-pi/2),wet,C,Y,0,off,false);
  const lever=part('Рычаг крана',fuse([cyl(5.5,24,72,28),G.rbox(92,6,13,2,2).translate(-34,74,0)]),shine,C,Y,0,off,true);
  for(const q of [ball,core_,lever]){q.userData.note='block';q.userData.valve='b0'}
  label(lever,'Кран HP',-1,.42);
  ticks.push(s=>{const a=(1-(s.turn?s.turn.at('b0'):+!s.block[0]))*pi/2;for(const q of [ball,core_,lever])q.rotation.y=a});
  const run=(name,m,r,a,b)=>note(disc(name,m,r,b-a,(a+b)/2,Y,0,'x',off,false),'process');
  run('Жидкость до крана',proc,25.8,-256,-204);run('Жидкость у седла',proc,17.8,-204,C-e);
  run('Жидкость за седлом',wet,17.8,C+e,-164);
  for(const g of [-110.5,-137.5])note(disc('Прокладка кольца',black,46,2,g,Y,0,'x',off,true,31),'flush');
  label(note(flange('Промывочное кольцо',bodySteel,82.5,R+.2,25,x,Y,4,62.5,9,off),'top'),'Кольцо F2',-1,.9);
  // Полость кольца и труба до крана опорожняются вместе: у них общая верхняя точка.
  const liquidH=note(part('Полость кольца',segment(R,27,1),wet,x,Y,0,off),'top'),pipeH=note(part('Жидкость у кольца',segment(25.8,27,1),wet,-151,Y,0,off),'process');
  const airMat=new T.MeshBasicMaterial({color:0xdcecf2,transparent:true,opacity:.22,depthWrite:false}),airH=part('Воздух в кольце',segment(R,27,.5,true),airMat,x,Y,0,off);
  let shown=1;
  const f=s=>{
   airH.visible=s.fill<.995&&!taken();liquidH.visible=pipeH.visible=s.fill>.004;
   const u=Math.round(s.fill*120)/120;if(u===shown)return;shown=u;
   const v=Math.max(0,Math.min(1,(R*(2*u-1)+25.8)/51.6)),swap=(q,g)=>{q.geometry.dispose();q.geometry=g};
   if(u>0){swap(liquidH,segment(R,27,u));swap(pipeH,segment(25.8,27,Math.max(.001,v)))}if(u<1)swap(airH,segment(R,27,u,true));
  };
  f.dispose=()=>airMat.dispose();ticks.push(f);
  const port=(type,i,d,open)=>{
   const y=Y+d*93.5,q=cube({at:[x,y],type,i,feed:fluid('port'+type,(s,r)=>r.h,true),past:fluid('past'+type,(s,r)=>open(s)?r.h:Rose.receiver,true),off,name:d>0?'Вентиль кольца, верх':'Вентиль кольца, низ',from:Y+d*30,to:y+d*20});
   jet(0,[x+7,y+d*20,0],[0,d,0],s=>open(s)&&(d<0||!s.block[0]||s.fill>.98),s=>d<0||s.fill>.98);return q};
  label(port('top',0,1,s=>s.top),'Верх кольца',-1,.52);label(port('vent',0,-1,s=>s.vent[0]),'Низ кольца',-1,.97);
 }
 function lower(){
  const off=[0,-50,0],ringed=opt==='ring',S=ringed?RINGED.shift:0;
  if(U){U.build(kit);return}
   box('Переходник HP',cast,96,39,56,0,-19.5,0,off,true,6);
   disc('Горловина',metal,25,40,-66,-20,0,'x',off,true,8);
   label(flange('Фланец DN50',metal,82.5,26,20,-96,-20,4,62.5,9,[-46,-50,0]),'Фланец',-1,.83);
   note(sheet('Разделитель HP',core,-108,-20,29,'x',[-60,-50,0],(u,w)=>Rose.profile(u)*(w*5.6*(13/29)**2+.75*Math.cos(12*pi*u))),'seal');
   disc('Кольцо фланцевой мембраны',dark,38,4,-108,-20,0,'x',[-60,-50,0],true,29);
   line('Заполнение HP',sealMat,[[-106,-20,0],[-35,-20,0],[-27,-14,0],[-27,0,0]],4,off).userData.note='seal';
   vessel(off,S);dryLeg(off,S);
   if(ringed)flush(off);else note(disc('Жидкость у мембраны',process(0),25.8,37,-128.5,-20,0,'x',off,false),'seal');
  
 }
 // ---------- Набор для узлов core/instruments/units/*.js. Описание: docs/pribory-uzel.md
 const opened=(s,type,i)=>type==='equal'?s.eq:type==='equal0'?s.e[0]:type==='equal1'?s.e[1]:type==='mid'?s.mv:type==='top'?s.top:type==='drip'?s.drip:type==='vent'?s.vent[i]:!s.block[i];
 function body(key,set){
  const [n,,blob]=RoseBodies[set||U?.bodies||k][key],raw=Uint8Array.from(atob(blob),v=>v.charCodeAt(0)).buffer;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(Float32Array.from(new Int16Array(raw,0,n*3),v=>v/50),3));
  g.setIndex(new T.BufferAttribute(new Uint16Array(raw.slice(n*6)),1));g.computeVertexNormals();return g;
 }
 // Среда узла цепи: цвет по давлению, шкала RoseCell.tone. f(s,r) → Па. whole — деталь не режется секущей плоскостью.
 function fluid(name,f,whole){
  if(nodes[name])return nodes[name].mat;
  const paint=M.paint({color:0xffffff,roughness:.5,clearcoat:.1}),m=whole===true?fixed(paint):paint;
  nodes[name]={mat:m,dispose:()=>m.dispose(),tint(s,r){m.color.set(RoseCell.tone(f(s,r),s,r));if(m.userData.capColor?.isColor)m.userData.capColor.copy(m.color)}};
  return m;
 }
 const chamber=i=>fluid(i?'camL':'camH',(s,r)=>i?r.l:r.h),process=i=>fluid(i?'tapL':'tapH',(s,r)=>i?r.lp:r.hp);
 const spent=i=>fluid(i?'outL':'outH',(s,r)=>s.vent[i]?(i?r.l:r.h):Rose.receiver);
 function orient(q,p,dir,spin=0){
  const Y=new T.Vector3(...dir).normalize(),ref=Math.abs(Y.y)>.9?new T.Vector3(0,0,1):new T.Vector3(0,1,0),X=ref.addScaledVector(Y,-ref.dot(Y)).normalize();
  q.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X,Y,X.clone().cross(Y))).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),spin));
  q.position.set(...p);return Y;
 }
 const placed=(name,geo,mat,p,dir,off,shell,spin)=>{const q=part(name,geo,mat,0,0,0,off,shell);const Y=orient(q,p,dir,spin);parts.at(-1).p.copy(q.position);q.userData.axis=Y;return q};
 /* Запорный вентиль целиком: корпус с сальником, накидная гайка, кольцо, шпиндель с конусом, рукоятка.
  * at — центр седла, dir — ось наружу, face — от седла до грани корпуса, long — вылет рукоятки от грани. */
 function needleValve({at,dir,face,type,i=0,ring='blue',long=62,grip=62,name,off=[0,0,0],spin=0}){
  const Y=new T.Vector3(...dir).normalize(),far=Y.clone().multiplyScalar(face).add(new T.Vector3(...at)).toArray(),note=type.startsWith('equal')?'equal':type==='mid'||type==='drip'?'vent':type==='top'?'flush':type;
  const title=name||(type==='equal'?'Уравнительный вентиль':'Запорный вентиль'),add=(n,g,m,p,shell)=>{const q=placed(n,g,m,p,dir,off,shell,spin);q.userData.note=note;q.userData.valve=valveId(type,i);q.userData.depth=face;return q};
  add(title,body('bonnet','common'),metal,far,true);
  add('Гайка сальника',body('gland','common'),glandMat,far,true);
  add('Набивка сальника',cyl(5.2,.4,11,32,2.65,.3),packing,far,false);
  add('Втулка сальника',cyl(5.15,11.2,20,32,2.65,.3),brass,far,false);
  if(ring)add('Кольцо вентиля',cyl(7.6,26,32,40,3.4,.8),{blue:ringBlue,green:ringGreen,red:ringRed}[ring],far,false);
  add('Контргайка',cyl(6.4,32,36,6,3.4,.8),shine,far,false);
  const b=face+long,stem=G.lathe([[0,-1.6],[1.2,-1.2],[2.55,3.2],[2.55,face+24],[3.25,face+25],[3.25,b],[0,b]],36);
  const q=add('Игла',stem,bright,at,false),bar=G.disc(4.6,grip,1.1,32);bar.rotateX(pi/2);
  const h=add('Ручка',bar.translate(0,b,0),shine,at,false);
  for(const o of [q,h])o.userData.stroke={type,i,dir:Y};
  return h;
 }
 // Дренажный клапан: корпус ввёрнут в грань, седло на 9 мм глубже неё, выход вбок (out — угол выхода вокруг оси).
 function drainValve({at,dir,i,off=[0,0,0],out=0}){
  const add=(n,g,m,shell)=>{const q=placed(n,g,m,at,dir,off,shell,out);q.userData.note='vent';q.userData.valve='v'+i;q.userData.depth=9;return q};
  add('Корпус дренажа',body('vent','common'),metal,true);
  const s=add('Игла дренажа',fuse([G.lathe([[0,-6.6],[.9,-6.4],[2.95,-3],[2.95,17],[0,17]],32),cyl(4.6,17,23,6,0,.6)]),bright,false);
  s.userData.stroke={type:'vent',i,dir:s.userData.axis,travel:3,turns:2};
  return s;
 }
 // Метки движения: показываются только там, где среда действительно течёт (сброс, переток через уравнительный).
 function trickle(path,when,{per=16,r=.8,len=4,lanes=1,color,speed,swirl}={}){
  const st=MachineKit.stream(home,{lanes,per,r,len,round:3,...(color?{color}:{})});
  const f=(s,r0,dt,c)=>{const q=c.live?+when(s,r0,c):0;f.live=!!q;st.update(dt,q,typeof path==='function'?l=>path(l,c):()=>path,{speed,swirl,key:c.mode+c.cut})};
  f.dispose=()=>st.mesh.dispose();ticks.push(f);return st;
 }
 // Струя у открытого дренажа: видна и снаружи. Газ — широкий бледный факел, жидкость — плотная струя. Длина — по давлению в камере.
 function jet(i,at,dir,when=s=>s.vent[i],wet=s=>Rose.content(s,i).medium==='liquid'){
  const m=new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false}),q=new T.Mesh(G.lathe([[0,0],[.16,0],[1,1],[0,1]],20),m);
  q.name='Струя';q.userData.flow=true;home.add(q);orient(q,at,dir);
  const f=(s,r,dt,c)=>{
   const p=Math.max(0,(i?r.l:r.h)-Rose.receiver),on=c.out&&!!when(s)&&p>20,w=wet(s),k=Math.sqrt(Math.min(1,p/1e5));
   q.visible=on;if(!on)return;
   const wide=w?1.9:4+4*k;q.scale.set(wide,w?14+22*k:14+26*k,wide);m.opacity=w?.85:.2+.25*k;m.color.set(RoseCell.tone(p,s,r)).lerp(white,w?.35:.7);
  };
  f.dispose=()=>m.dispose();ticks.push(f);return q;
 }
 // Пробка отказа «закупорка».
 function plug(i,at,axis='y',r=4,h=4){const q=disc('Пробка',fixed(faultMat),r,h,...at,axis,[0,0,0]);q.userData.fault=i?'lp':'hp';return q}
 // Группа с поворотом: внутри неё труба идёт вдоль x, снаружи — вдоль нужной оси.
 function group(turn,fn,pos=[0,0,0]){const g=new T.Group(),was=home;g.rotation.y=turn;g.position.set(...pos);was.add(g);home=g;try{fn(g)}finally{home=was}return g}
 const white=new T.Color(0xffffff),bodySteel=M.stainless({color:[.73,.765,.81],metalness:.62,roughness:.36}),bright=M.steel({color:[.8,.81,.82],metalness:.8,roughness:.27,finish:null,cap:MachineKit.INNER}),glandMat=M.steelDark({roughness:.6,cap:MachineKit.INNER}),packing=M.ceramic({color:0xeeeade,cap:0xf3edc8});
 const kit={T,G,M,Shell,pi,get option(){return opt},fuse,slab,crease,cyl,segment,part,placed,disc,box,line,flange,sheet,label,stamp,body,solid:(name,key,mat,off=[0,0,0],shell=true)=>part(name,body(key),mat,0,0,0,off,shell),
  fluid,chamber,process,spent,needleValve,drainValve,trickle,jet,plug,group,pipeEnds,medium:(off,o)=>medium(off,o),
  tick(f){ticks.push(f)},note(q,key){q.userData.note=key;return q},
  mats:{steel:bodySteel,bright,metal,cast,grey,black,dark,brass,shine,zinc,navy,ringBlue,ringGreen,ringRed,hot,cold,core,oil:oilMat,tracer,glass,ghost}};
 // Детали для отдельного просмотра: одинаковые имена — один узел, платы первыми.
 let strip=null;
 const HIDE=/^(Тень|Сечение камер|Направление потока|Маркер)$/;
 const inspector=partInspector({canvas,scene,camera,root:()=>root,redraw(){dirty=true},mat:m=>parts.find(p=>p.obj===m)?.mat,list(){
  return MachineKit.partList(parts.map(p=>p.obj).filter(obj=>obj.name&&!HIDE.test(obj.name)&&!obj.userData.fault&&!obj.userData.gas&&!(obj.userData.stroke&&!U&&!obj.userData.depth)));
 },dismantle(){
  const id='3051'+k+(U?.mf||'');
  if(!parts.length)return null;
  if(strip?.id!==id||strip.first!==parts[0])strip=Object.assign(RosePlan({id,k,U,parts,loose}),{first:parts[0]});
  return strip;
 }});
 const taken=id=>{const d=inspector.dismantle;return d?id?d.off(id):d.taken.length>0:false};
 function build(key,unit,option){
  inspector.clear();if(k)hand.clear();
  root.traverse(o=>{if(!o.geometry)return;o.geometry.dispose();if(o.parent?.isGroup&&!parts.some(p=>p.obj===o))for(const m of [].concat(o.material)){if(m.map){m.map.dispose();m.dispose()}}});pulses?.mesh.dispose();for(const t of ticks)t.dispose?.();for(const n of Object.values(nodes))n.dispose();root.clear();
  k=key;opt=option;U=unit||globalThis.RoseUnits?.[k]||null;cut=null;ticks=[];nodes={};parts=[];points=[];pulses=null;water=null;last=null;explode=0;spread.set(0);pivot.set(0);home=root;
  ({top,bottom,width,center=0}=U?U.frame:opt==='ring'?{top:290,bottom:-172,width:575,center:-175}:{top:290,bottom:-150,width:465,center:-120});
  arrows=[];flex=[];lastBow=undefined;lastStamp='';
  head();lower();flex.forEach(f=>f(0));lastBow=0;
  cutFace=part('Сечение камер',new T.PlaneGeometry(192,96),cap.m,0,22,U?.5:2.3);
  const sh=part('Тень',new T.PlaneGeometry(width*1.35,170),shadow.m,center,bottom-1,0,[0,-50,0]);
  sh.rotation.x=-pi/2;reset();setMode('solid');
 }
 function reset(){hand.stop();ro=0;if(mode==='cell'){setMode('cell');return}az=U?.frame.az??(U?.34:-.25);el=U?.frame.el??.165;zoom=1;dy=px=pz=0;dirty=true}
 const pose=()=>({az,el,ro,zoom,dy,px,pz});
 // Нажатие на голову в разрезе приближает её: сначала плата и ЖКИ, повторно — отсек клемм.
 function approach(){
  if(mode!=='cut')return;
  const from=seen||pose(),w=canvas.clientWidth/canvas.clientHeight||1;
  front=from.zoom>1.9?-front||1:1;ro=0;
  const span=Math.max(top-bottom,width/w);
  az=front>0?cutYaw()-.72:cutYaw()-pi+.72;el=.2;zoom=Math.min(8,span/Math.max(134,134/w));
  dy=155-(top+bottom)/2;px=-center;pz=0;
  swing.start(from,pose());dirty=true;
 }
 const cutAz=.18,cutYaw=()=>cutAz+.92;
 // Ракурс нового режима берётся сразу, камера доезжает до него плавно.
 function setMode(m){const before=pose(),same=m===mode;swing.stop();pickMode(m);if(!same&&m!=='cell')swing.start(before,pose())}
 function pickMode(m){
  const wasCell=mode==='cell',open=m==='cut'||m==='cell';
  mode=m;ro=0;lastStamp='';cut=U&&open?(m==='cell'?null:U.cuts.find(c=>c.id===cut?.id)||U.cuts[0]):null;
  plane(open);dirty=true;
  const main=!cut?.n;headPlane.constant=headCut.value.w=open&&main?.0001:1e5;
  if(wasCell&&m!=='cell')reset();
  for(let p of parts){
   const u=p.obj.userData;
   if(p.mat)p.obj.material=p.shell&&m==='xray'?ghost:p.mat;
   p.obj.visible=!(open&&main&&([plate.m,glass,tagPlate.m].includes(p.mat)||u.stroke&&!U&&!u.depth))&&!(m==='cell'&&u.upper)&&!(m==='xray'&&u.screen);
   if(p.obj===cutFace)p.obj.visible=open&&main;
   if(u.internal)p.obj.visible=!(open&&main);
   if(u.gas)p.obj.visible=open||m==='xray';
   if(cut?.bare&&(u.upper||p.top))p.obj.visible=false;
  }
  headUnit.visible=!cut?.bare;
  if(m==='cell'){az=.035;el=.025;zoom=1;dy=px=pz=0}
  if(m==='cut'){az=cut?.az??cutAz;el=cut?.el??.09;zoom=cut?.zoom??1;dy=cut?.dy??0;px=cut?.px??0;pz=cut?.pz??0}
  if(m==='xray'&&U){az=U.frame.az??.34;el=U.frame.el??.165;zoom=1;dy=px=pz=0}
  if(m==='explode'){az=.86;el=.25;zoom=1;dy=px=pz=0}
  if(m==='solid')reset();
 }
 // Секущая плоскость узла: n — нормаль в сторону удаляемой части, at — точка на плоскости, мм. n2, at2 — вторая плоскость: вырезается угол.
 function plane(open){
  if(!U){section(open);return}
  const c=MachineKit.CUTS[0],set=(i,n,at)=>{const v=new T.Vector3(...n).normalize().negate(),w=open?-v.dot(new T.Vector3(...at))*.001+1e-5:1e5;c.planes[i].normal.copy(v);c.planes[i].constant=w;c.uniforms[i].value.set(v.x,v.y,v.z,w)};
  const n=cut?.n||[0,0,1],at=cut?.at||[0,0,0];set(0,n,at);set(1,cut?.n2||n,cut?.at2||at);
 }
 function setCut(id){
  if(!U||mode!=='cut')return;
  const before=pose();swing.stop();cut=U.cuts.find(c=>c.id===id)||U.cuts[0];pickMode('cut');swing.start(before,pose());
 }
 const spun=new T.Quaternion(),along=new T.Vector3(0,1,0);
 const flowing=(s,r)=>k==='DL'?0:k==='CD'?(Math.abs(r.dp)>.001?Math.sign(r.dp)*Math.min(1,Math.abs(r.dp)/60):0):s.input/110;
 function draw(s,r,dt,force=false){
  if(MachineKit.inspecting)return;
  const moved=swing.step();if(moved){({az,el,ro,zoom,dy,px,pz}=moved);dirty=true}
  const led=hand.step();if(led)dirty=true;
  if(sharp.step(led||!!moved||hand.moving||hand.held||spread.active,1.75))dirty=true;
  if(mode==='cell')spread.set(0);
  explode=spread.step(mode==='explode');if(spread.active)dirty=true;
  // На узком экране прибор стоит во всю ширину, а у близких разрезов кадр с запасом под рукоятки.
  const tight=snug.step(!!cut?.zoom);if(snug.active)dirty=true;
  // «Повернуть корпус»: голова идёт на 180°, модуль с H и L стоит. В разрезе головы у неё свой угол.
  const back=pi*facing.step(!!s.head&&!(mode==='cut'&&!cut?.n));if(facing.active)dirty=true;
  const turned=back+cutYaw()*pivot.step(mode==='cut'&&!cut?.n);if(pivot.active||turned!==yaw)dirty=true;
  yaw=turned;
  if(mode==='cut'&&!cut?.n){const flat=explode<.001&&!taken('module');if(cutFace.visible!==flat){cutFace.visible=flat;dirty=true}}
  const bare=taken(),str=s.fault==='open'||bare?'':(r.pv/1000).toFixed(2),shown=str+s.root+bare;
  const stamp=RoseCell.stamp(s,r);
  if(stamp!==lastStamp){dirty=true;lastStamp=stamp;if(cutFace.visible){RoseCell.draw(cap.g,s,r);cap.t.needsUpdate=true}}
  if(!dirty&&!force&&pausedBefore===s.paused&&shown===last&&(!ticks.some(t=>t.live)&&(!pulses||!U&&!flowing(s,r))||mode==='solid'||mode==='cell'||mode==='explode'||!dt))return;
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
  headUnit.rotation.y=yaw;const drawn=loose.pull.map((v,i)=>v+loose.lead[i]);band(yaw,drawn);
  if(clip)clip.obj.position.add({x:drawn[0],y:drawn[1],z:drawn[2]});wiring(loose.cable,loose.core);
  headPlane.normal.set(Math.cos(yaw),0,-Math.sin(yaw));headCut.value.set(Math.cos(yaw),0,-Math.sin(yaw),headPlane.constant);
  for(const {obj} of parts){
   if(obj.userData.fault)obj.visible=(U||!cutFace.visible)&&s.fault===obj.userData.fault;
   const stroke=obj.userData.stroke;
   if(!stroke||stroke.still)continue;
   // Угол и осевой ход связаны резьбой, поворот — вокруг собственной оси поверх исходной ориентации.
   const {type,i,dir,travel=4.5,turns}=stroke,x=s.turn?s.turn.at(valveId(type,i)):+opened(s,type,i);
   stroke.rest??=obj.quaternion.clone();
   obj.position.addScaledVector(dir,travel*x);
   obj.quaternion.copy(stroke.rest).multiply(spun.setFromAxisAngle(along,ValveTurn.angle(x,turns)));
  }
  const bow=Rose.bow(r.cell,s.span);
  if(lastBow!==bow&&!cutFace.visible&&(mode!=='solid'||k==='L')){flex.forEach(f=>f(bow));lastBow=bow}
  pausedBefore=s.paused;for(const arrow of arrows){
   arrow.visible=!bare&&!s.paused&&mode==='solid'&&(k==='CD'?Math.abs(r.dp)>.001:s.input>0);
   arrow.rotation.z=k==='CD'&&r.dp<0?pi:0;
  }
  for(const n in nodes){nodes[n].tint(s,r);nodes[n].mat.visible=!bare}
  sealW.visible=sealMat.visible=!bare;if(k==='L'){sealMat.color.set(RoseCell.seal(r.h,s,r));sealW.color.copy(sealMat.color)}
  if(water){water.scale.y=37+171*s.input/3;water.visible=!taken('flange');water.position.y+=water.scale.y/2}
  if(pulses){
   const seen=!bare&&!s.paused&&explode<.001&&(mode==='xray'||mode==='cut');
   pulses.update(seen?flowing(s,r):0,cut?.flow??(mode==='cut'?-1:0),dt||0);
  }
  const live=!bare&&!s.paused&&explode<.001&&(mode==='xray'||mode==='cut');
  for(const t of ticks)t(s,r,dt||0,{live,out:!bare&&!s.paused&&explode<.001&&mode!=='cell',mode,cut:cut?.id||null});
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  if(w!==W||h!==H||D!==sharp.ratio){W=w;H=h;D=sharp.ratio;renderer.setPixelRatio(D);renderer.setSize(w,h,false)}
  const close=mode==='cell',span=close?Math.max(108,161/(w/h)):Math.max(top-bottom+160*explode,(width*(.84+.16*tight)+155*explode)/(w/h));
  reach=.001*span*2.35;const tx=close?0:(center+px)*.001,ty=((close?22:(top+bottom)/2+16*explode)+dy)*.001,tz=pz*.001;
  camera.aspect=w/h;seen={...pose(),span};hand.aim(tx,ty,tz,reach/zoom);camera.updateProjectionMatrix();renderer.render(scene,camera);
  const lines=document.getElementById('leaders'),tags=document.getElementById('marks');
  if(tags.hidden){lines.innerHTML='';return;}
  if(close){
   const labels=[['Мембрана',0,49,1,13],['Масло',-24,45,-1,18],['Разделитель',-27,25,-1,79],['Дренаж LP',54,13,1,78]].slice(0,U?3:4);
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
   const node=tags.children[i];node.textContent=typeof text==='function'?text(s):text;node.style.left=node.style.right='';node.style[side<0?'left':'right']='1%';node.style.top=y*100+'%';
   node.onclick=()=>{const key=obj.userData.note||(obj.name==='Плата электроники'?'electronics':obj.name==='Маркер'?'process':obj.name==='Чувствительная мембрана'?'membrane':'primary');onPick(key);if(key==='electronics')approach()};
   node.hidden=a<0||b<0||a>400||b>400;
   if(!node.hidden)paths.push(`<path d="M${a} ${b} L${side<0?38:362} ${y*400+11*400/h}" stroke="var(--muted)" stroke-width=".8"/><circle cx="${a}" cy="${b}" r="2" fill="var(--fluid)"/>`);
  });lines.innerHTML=paths.join('');
 }
 let tap=null;
 const ray=new T.Raycaster();
 const knobs=ValvePick({canvas,camera,root:()=>root,key:o=>o.userData.valve});
 // У 3051L игла в сечении нарисована на плоскости разреза.
 function valveAt(e){
  if(!U&&cutFace.visible){
   const b=canvas.getBoundingClientRect();ray.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},camera);
   const p=ray.intersectObject(cutFace)[0]?.point;return p&&p.x>0&&RoseCell.pick(p.x*1000,p.y*1000,k)==='vent'?'v1':knobs.find(e);
  }
  return knobs.find(e);
 }
 canvas.addEventListener('pointerup',e=>{
  if(!tap||Math.hypot(e.x-tap.x,e.y-tap.y)>6)return;
  // Под пальцем вентиль: первое касание показывает пояснение и не трогает камеру, второе крутит.
  const id=valveAt(e);
  if(id){knobs.guard();if(mode==='cut'||mode==='cell')onPick(id[0]==='b'?'block':id[0]==='e'?'equal':id==='t0'||id==='v0'&&k==='L'?'flush':'vent');return}
  if(!(U?mode==='cut'||mode==='cell':cutFace.visible))return;
  const b=canvas.getBoundingClientRect();
  ray.setFromCamera({x:2*(e.x-b.left)/b.width-1,y:1-2*(e.y-b.top)/b.height},camera);
  const hit=cutFace.visible&&ray.intersectObject(cutFace)[0];
  const key=hit&&RoseCell.pick(hit.point.x*1000,hit.point.y*1000,k);
  if(key)onPick(key);
  else if(mode==='cut'&&(U||!hit)){
   const P=MachineKit.CUTS[0].planes,kept=v=>P.some(p=>p.distanceToPoint(v)>=-1e-5);
   const part=ray.intersectObjects(root.children.filter(o=>o.visible&&o.name!=='Тень'&&o!==cutFace),true).find(v=>v.object.visible&&(!U||!cut||kept(v.point)));
   if(part){const up=part.point.y>.07;let o=part.object;while(o&&!o.userData.note)o=o.parent;onPick(up?'electronics':o?.userData.note||'primary');if(up)approach()}
  }
 });
 function scale(f){hand.nudge(f)}
 let down=0;
 canvas.addEventListener('pointerdown',e=>{if(e.isPrimary)down=0;tap=down++?null:e});
 canvas.addEventListener('pointermove',e=>{if(tap&&Math.hypot(e.x-tap.x,e.y-tap.y)>6)tap=null});
 for(const n of ['pointerup','pointercancel'])canvas.addEventListener(n,()=>down=Math.max(0,down-1));
 const sharp=MachineKit.sharp(1.75),hand=MachineKit.hand(canvas,{
  grab(){swing.stop()},
  // Сдвиг цели — мм в осях стенда.
  rig:{camera,unit:.001,root:()=>root,base:()=>reach,home:reset,
   get:()=>({az,el,ro,zoom,x:px,y:dy,z:pz}),set(p){({az,el,ro,zoom,x:px,y:dy,z:pz}=p);dirty=true}}
 });
 MachineKit.twice(canvas,e=>{const id=valveAt(e);if(id){inspector.clear();onValve(id)}});
 new ResizeObserver(()=>dirty=true).observe(canvas);
 MachineKit.guard(canvas,{renderer,scene,light:'night',redraw(){dirty=true;last=lastStamp=null}});
 return {build,draw,reset,inspector,valveAt,setMode,setCut,cuts:()=>U?.cuts||[],cut:()=>cut?.id,scale,pose(a,e,z=1,y=0,x){swing.stop();hand.stop();az=a;el=e;zoom=z;dy=y;ro=px=pz=0;if(x!==undefined){explode=x;spread.set(x)}dirty=true}};
}
