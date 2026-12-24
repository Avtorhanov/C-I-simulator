/*
 * 3D-сцены стендов KOMOTO. Миллиметры под корнем с масштабом 0,001.
 * LV и XZV: фото IMG_2471…2475, 2478, 2479. Габариты условные (см. README).
 * 31-XZV-700 (фото IMG_2438, 2449, 2450, 2495, 2497): шаровой кран 6″ ANSI 300, лицо к лицу 403 мм
 * (длинный ряд B16.10), фланец Ø318 × 35 мм, 12 шпилек 3/4″ на Ø270 (B16.5), проход Ø152, шар Ø256.
 * Привод шестерня-рейка с пружинным возвратом, синие удлинённые крышки с пружинами. Делительный радиус
 * шестерни 60 мм: ход реек 94 мм на 90°. Над приводом кронштейн NAMUR, БКВ LSB-3060 и позиционер ASD-5000.
 * Под приводом панель: ФР, тройник, бустер, SOV ПАЗ, SOV РСУ. Внутреннее устройство узлов типовое.
 * ФР, бустер, ESV-31 и ASD-5000 собраны по РЭ и каталогам изготовителя: страницы и условности указаны у каждого узла.
 * Узлы отдельно: ФР, бустер, БКВ, угловой седельный клапан DN25 (НО, пилот 2…10 бар).
 * Среда показана штрихами в проходном сечении, воздух — метками по трубкам и облачками сброса. Скорость условная.
 * Сцена берёт состояние только из моделей. Собственного интегратора положения нет.
 */
window.makeKomoto3D = function(canvas,{job=false}={}) {
  const T=THREE,{GEO:G,MAT:M,studioEnvironment,section}=MachineKit;
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.localClippingEnabled=true;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.96;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.015,18);
  scene.environment=studioEnvironment(renderer,'night');
  const key=new T.DirectionalLight(0xfff7ee,2.1);
  key.position.set(3,5,4);scene.add(key);
  const rim=new T.DirectionalLight(0xcfe8ff,1.6);
  rim.position.set(-4,3,-4);scene.add(rim);
  const pi=Math.PI, clamp01=x=>Math.max(0,Math.min(1,x));
  const metal=M.steel({roughness:.52}),dark=M.steelDark({roughness:.83}),
    cast=M.aluminium({roughness:.78,color:[.48,.54,.60]}),blue=M.paint({color:0x0756ba,roughness:.82,clearcoat:.32}),
    ink=M.plastic({color:0x192a3b}),brass=M.brass(),seal=M.rubber(),
    bright=M.stainless({roughness:.46}), gold=M.paint({color:0xffae21}),
    signal=M.paint({color:0x00a28a}),white=M.enamel();
  // Материалы 31-XZV-700 и узлов
  const body=M.castIron({color:[.43,.45,.47],roughness:.7}), alu=M.aluminium({roughness:.42,color:[.76,.79,.82]}),
    polish=M.chrome({roughness:.12}), black=M.satin({color:[.035,.04,.045],roughness:.62}),
    red=M.paint({color:0xd21f1b}), green=M.paint({color:0x1fae4b}), dim=M.plastic({color:0x2a3138}),
    graphite=M.satin({color:[.09,.09,.095],roughness:.9}), sinter=M.ceramic({color:[.62,.55,.43],roughness:.95}),
    ptfe=M.plastic({color:0xe9e6dc,roughness:.5}), glass=M.glass({opacity:.35}), copper=M.copper(),
    yellow=M.paint({color:0xf0b400}), lens=new T.MeshPhysicalMaterial({color:0xf4fbff,transparent:true,opacity:.28,roughness:.05,depthWrite:false});
  lens.clippingPlanes=metal.clippingPlanes;lens.clipIntersection=true;
  const inner=new Map();
  function noCut(mat){
    if(!inner.has(mat)){
      const m=mat.clone();m.clippingPlanes=null;m.side=T.FrontSide;
      inner.set(mat,m);
    }
    return inner.get(mat);
  }
  // Прозрачные объёмы и частицы режутся тем же сечением, что и корпуса.
  function clipped(m){m.clippingPlanes=metal.clippingPlanes;m.clipIntersection=true;return m}
  const unseen=m=>{m.userData.skip=true;return m};
  const air=()=>unseen(clipped(new T.MeshStandardMaterial({color:0x58a8ff,transparent:true,opacity:0,depthWrite:false,roughness:.4,emissive:0x0d3f86,emissiveIntensity:.5})));
  // Имя детали для экрана «Детали»; вложенная названная деталь в состав внешней не входит.
  const tag=(...list)=>{for(let i=0;i<list.length;i+=2)for(const g of [].concat(list[i]))g.userData.part=list[i+1]};
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  function mesh(parent,g,m,x=0,y=0,z=0,axis='y',shell=false){
    const a=new T.Mesh(g,shell?m:noCut(m));a.position.set(x,y,z);
    if(axis==='x')a.rotation.z=-pi/2;
    if(axis==='-x')a.rotation.z=pi/2;
    if(axis==='z')a.rotation.x=pi/2;
    parent.add(a);return a;
  }
  const cylinder=(p,m,r,h,x,y,z,axis='y',hole=0,shell=false)=>mesh(p,G.disc(r,h,Math.min(2,h*.14),48,hole),m,x,y,z,axis,shell);
  const block=(p,m,w,h,d,x,y,z,b=3,shell=false)=>mesh(p,G.rbox(w,h,d,b,2),m,x,y,z,'y',shell);
  const hex=(p,m,r,h,x,y,z,axis='y',shell=false)=>mesh(p,new T.CylinderGeometry(r,r,h,6),m,x,y,z,axis,shell);
  function hose(p,m,r,pts){
    const curve=new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v)));
    const a=mesh(p,new T.TubeGeometry(curve,Math.max(36,pts.length*14),r,10),m);
    a.userData.curve=curve;a.userData.r=r;return a;
  }
  // Трубка или кабель по осям: прямые участки и дуги одного радиуса R. ends — обжимные гайки в начале и в конце.
  function pipe(p,m,r,pts,{R=r*3.6,ends=[1,1]}={}){
    const way=MachineKit.route(pts,R),n=way.stations.length-1,rings=way.follow(way.stations);
    const a=mesh(p,new T.TubeGeometry(rings,n,r,14),m);a.userData.curve=way.follow();a.userData.r=r;a.userData.path=pts;
    ends.forEach((on,i)=>{
      const q=a.userData.curve,at=q.getPointAt(i),d=q.getTangentAt(i).multiplyScalar(i?-1:1);
      if(!on){const c=mesh(p,new T.CircleGeometry(r,14),m);c.position.copy(at);c.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),d.negate());return}
      const g=group(p,at.x,at.y,at.z);g.quaternion.setFromUnitVectors(up,d);g.name='Гайка';
      hex(g,metal,r*1.75,r*1.7,0,r*.85,0);cylinder(g,brass,r*1.3,r*.9,0,r*2.1,0);
    });
    return a;
  }
  // Опора трубок: колодка вокруг линии и стойка от поверхности back до неё.
  function saddle(p,x,y,z,w,back){
    block(p,dim,w,14,16,x,y,z,2);block(p,metal,w*.6,10,z-back-6,x,y,(z-8+back)/2+1,1);
    if(w>30)cylinder(p,metal,2.6,3,x,y,z+8,'z');
  }
  // Клеммная коробка с вводом снизу.
  function junction(p,x,y,z,w,h,d){
    block(p,cast,w,h,d,x,y,z,5);block(p,cast,w-4,h-4,5,x,y,z+d/2+1.5,4);
    for(const i of [-1,1])for(const j of [-1,1])cylinder(p,metal,2.8,3,x+i*(w/2-8),y+j*(h/2-8),z+d/2+4.5,'z');
    hex(p,metal,9,7,x,y-h/2-3,z);hex(p,bakelite,7,5,x,y-h/2-8,z);
  }
  function bolts(p,r,n,size,h,x,y,axis='y',phase=pi/8,z=0){
    const g=group(p,x,y,z);
    if(axis==='x')g.rotation.z=-pi/2;
    for(let i=0;i<n;i++){
      const a=i*2*pi/n+phase;
      mesh(g,new T.CylinderGeometry(size,size,h,6),metal,Math.sin(a)*r,0,Math.cos(a)*r,'y',true);
    }
    return g;
  }
  function plate(p,label,w,h,x,y,z,light=true,colors){
    const c=document.createElement('canvas');c.width=512;c.height=128;
    const ctx=c.getContext('2d');ctx.fillStyle=colors?.[0]??(light?'#dce4e9':'#11253a');ctx.fillRect(0,0,512,128);
    ctx.fillStyle=colors?.[1]??(light?'#122940':'#90ffe6');ctx.font='bold 76px monospace';ctx.textAlign='center';ctx.fillText(label,256,91,478);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    const t=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
    t.position.set(x,y,z);p.add(t);return t;
  }
  function gauge(p,x,y,z,r){
    cylinder(p,bright,r,16,x,y,z,'z');
    cylinder(p,white,r*.87,2,x,y,z+8,'z');
    const dial=group(p,x,y,z+10);
    for(let i=-5;i<=5;i++){
      const g=group(dial);g.rotation.z=i*.46;
      block(g,ink,1.1,r*.14,1,0,r*.73,0,.2);
    }
    const needle=group(dial,0,0,1.2);
    block(needle,ink,1.7,r*.85,1.5,0,r*.24,0,.5);
    cylinder(needle,brass,2.4,2,0,0,1,'z');
    return needle;
  }
  // Растягивает единичный цилиндр между двумя точками (тяга, связь).
  const up=new T.Vector3(0,1,0);
  function rod(p,m,r){const a=mesh(p,new T.CylinderGeometry(r,r,1,12),m);return a}
  function stretch(a,from,to){
    const d=new T.Vector3().subVectors(to,from);a.position.copy(from).addScaledVector(d,.5);
    a.scale.set(1,Math.max(1e-3,d.length()),1);a.quaternion.setFromUnitVectors(up,d.normalize());
  }
  // ---------- частицы: среда, воздух, сброс ----------
  const sphere=new T.IcosahedronGeometry(1,1), tmp=new T.Object3D();
  function rand(seed){let s=seed>>>0||1;return()=>(s=(s*1664525+1013904223)>>>0)/4294967296}
  const beadMat=clipped(new T.MeshStandardMaterial({color:0x7cc4ff,emissive:0x2a86ff,emissiveIntensity:1.1,roughness:.3}));
  const puffMat=clipped(new T.MeshStandardMaterial({color:0xeaf3fb,transparent:true,opacity:.34,roughness:1,depthWrite:false}));
  function instanced(p,n,m){const im=new T.InstancedMesh(sphere,m,n);im.frustumCulled=false;p.add(im);return im}
  function hide(im,i){tmp.position.set(0,0,0);tmp.scale.setScalar(0);tmp.updateMatrix();im.setMatrixAt(i,tmp.matrix)}
  // Paired half-castings from tools/castings.py. Only the faces in z=0 carry
  // a section finish. Machined passages are part of the mesh, including in orbit.
  const geometryCache=new Map(), sectionFinish=new T.MeshBasicMaterial({color:0x91aec6,toneMapped:false});
  sectionFinish.onBeforeCompile=sh=>{
   sh.vertexShader="varying vec3 cutXYZ;\n"+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n cutXYZ=(modelMatrix*vec4(transformed,1.)).xyz;');
   sh.fragmentShader="varying vec3 cutXYZ;\n"+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float v=(cutXYZ.x+cutXYZ.y)/.009;
    float w=max(.01,fwidth(v));
    diffuseColor.rgb*=1.-.24*(1.-smoothstep(.0,.08+w,abs(fract(v)-.5)))*(1.-smoothstep(.35,1.,w));`);
  };
  function casting(p,key,m,x=0,y=0){
    if(!geometryCache.has(key)){
      const [nv,ns,encoded]=CICastings[key],data=new Int16Array(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)).buffer);
      const pos=new T.BufferAttribute(Float32Array.from(data.subarray(0,3*nv),v=>v/50),3);
      const make=arr=>{const g=new T.BufferGeometry();g.setAttribute('position',pos);g.setIndex(new T.BufferAttribute(new Uint16Array(arr),1));g.computeVertexNormals();return g};
      geometryCache.set(key,[make(data.subarray(nv*3,nv*3+ns)),make(data.subarray(nv*3+ns))])
    }
    const [shell,cut]=geometryCache.get(key),g=group(p,x,y);
    const rear=mesh(g,shell,m),front=mesh(g,shell,m);front.scale.z=-1;
    const face=new T.Mesh(cut,sectionFinish);face.visible=false;g.add(face);
    rear.userData.wall=front.userData.wall=true;g.userData.section=cutting=>{front.visible=!cutting;face.visible=cutting};
    return g;
  }
  function port(p,x1,x2,y,bore=5,r=10,axis='x',cx=0){
   const h=Math.abs(x1-x2),v=(x1+x2)/2;
   return mesh(p,G.tube(r,bore,h,48),bright,axis==='x'?v:cx,axis==='x'?y:v,0,axis,true)
  }
  function ferrule(p,x,y,r,bore,axis='x',h=7){
    return mesh(p,G.disc(r,h,.65,6,bore+.35),metal,x,y,0,axis,true)
  }
  // Visual markers are short tangential dashes, in mm. Each route is a piecewise
  // straight polyline through the machined bores. No Catmull overshoot at a bend.
  // Воздух в каналах: несколько линий тока вокруг оси канала, разброс не выходит за радиус метки.
  let trailSeed=1;
  function trail(p,color=0x5dffda,count=21,r=1.5,len=10){
    const lanes=3,flow=MachineKit.stream(p,{lanes,per:Math.ceil(count*.8),r:r*.62,len:len*.8,color,fast:0xffffff,round:Math.max(1.2,r*1.4),seed:trailSeed++});
    flow.mesh.userData.flow=true;
    return (dt,q,pts,scale=1)=>flow.update(dt,q,l=>{const a=l*2*pi/lanes,k=r*.62;return pts.map(([x,y,z=0])=>[x,y+k*Math.cos(a),z+k*Math.sin(a)])},{scale});
  }
  // Среда в арматуре. Линии тока строит CIFlow, скорость в щели растёт обратно пропорционально просвету.
  const poolShape={
   ball:{w:1228,h:290,inside:'(abs(x)>99.&&abs(y)<75.5)||(length(p)<138.5&&abs(x)<97.)',up:'x<-97.'},
   plug:{w:628,h:236,inside:'(length(p)<79.&&y<78.)||(abs(x)>60.&&abs(y)<40.8)||(abs(x)<37.&&y>0.&&y<82.)',up:'x<-51.||(x<34.&&y<0.)'},
   disc:{w:930,h:300,inside:'abs(y)<149.',up:'x<0.'}};
  function processStream(p,kind){
   const wide=kind==='ball'?2.6:kind==='disc'?3.2:1.7,span=kind==='ball'?128:kind==='disc'?150:46;
   const flow=MachineKit.stream(p,{lanes:kind==='plug'?9:13,per:24,r:wide,len:kind==='plug'?8:17,color:0x2fd6c4,fast:0xf2fffc,round:kind==='plug'?5:9,seed:5});
   const fill=MachineKit.pool(p,poolShape[kind]);
   const run=(dt,x,disabled)=>{
    const {q,scale}=CIFlow.valve(kind,x,1),open=Math.max(.05,q),jet=Math.min(2.6,1/Math.sqrt(open));
    fill.update(dt,disabled?0:q);
    flow.update(dt,disabled?0:q,(l,n)=>CIFlow.valve(kind,x,2*l/(n-1)).pts,{scale,key:x.toFixed(4),
     speed:(X,Y,Z)=>1+(jet-1)*Math.exp(-((X/span)**2)*1.1),
     // Завихрения гаснут вниз по потоку и исчезают при полном открытии.
     swirl:X=>X<span*1.02?0:(1-q)*(kind==='plug'?7:15)*Math.exp(-(X-span)/(span*1.7))*Math.min(1,(X-span)/40)});
   };
   run.flow=flow;run.fill=fill;return run
  }

  // Бусины воздуха по трубке. speed > 0 — по ходу кривой, < 0 — обратно (сброс).
  function airStream(p,tube,n=7,seed=3){
    n=Math.max(18,n*4);const curve=tube.userData.curve,im=instanced(p,n,beadMat),R=rand(seed),U=[];
    for(let i=0;i<n;i++)U.push((i+R()*.4)/n);
    const P=new T.Vector3(),D=new T.Vector3(),ahead=new T.Vector3(0,0,1),r=tube.userData.r*.4;
    if(tube.material){
      const skin=tube.material.clone();skin.transparent=true;skin.depthWrite=false;skin.opacity=.74;
      tube.userData.wallSkin=skin;tube.userData.steel=tube.material;
    }
    function update(dt,q,ref=.8){
      const k=Math.min(1,Math.abs(q)/ref);
      im.visible=k>.03;
      if(tube.material)tube.material=im.visible?tube.userData.wallSkin:tube.userData.steel;
      if(!im.visible)return;
      const v=Math.sign(q)*(.12+.55*Math.sqrt(k));
      for(let i=0;i<n;i++){
        U[i]=((U[i]+v*dt)%1+1)%1;
        curve.getPointAt(U[i],P);curve.getTangentAt(U[i],D);const a=i*2.4;tmp.position.copy(P);tmp.position.x+=r*.8*Math.cos(a)*(1-D.x*D.x);tmp.position.y+=r*.8*Math.sin(a)*(1-D.y*D.y);tmp.position.z+=r*.8*Math.cos(a+1)*(1-D.z*D.z);tmp.quaternion.setFromUnitVectors(ahead,D);const b=r*(.8+.3*Math.sin(i*1.7));tmp.scale.set(b,b,b*(2+3*k));tmp.updateMatrix();im.setMatrixAt(i,tmp.matrix);
      }
      tmp.quaternion.identity();im.instanceMatrix.needsUpdate=true;
    }
    return {update,im};
  }
  // Облачко сброса воздуха из порта: интенсивность по расходу.
  function puffs(p,pos,dir,{n=10,size=9,reach=70,ref=.8}={}){
    const im=instanced(p,n,puffMat),age=new Float32Array(n).fill(-1),R=rand(n*11+size),off=[];
    for(let i=0;i<n;i++)off.push([R()-.5,R()-.5,R()-.5]);
    const o=new T.Vector3(...pos),d=new T.Vector3(...dir).normalize();
    let acc=0;
    function update(dt,q){
      const k=Math.min(1,Math.max(0,q)/ref);
      acc+=k*dt*14;
      for(let i=0;i<n;i++){
        if(age[i]<0&&acc>=1){age[i]=0;acc-=1}
        if(age[i]>=0){age[i]+=dt*1.6;if(age[i]>1)age[i]=-1}
        if(age[i]<0){hide(im,i);continue}
        const a=age[i],sp=reach*a;
        tmp.position.set(o.x+d.x*sp+off[i][0]*sp*.8,o.y+d.y*sp+off[i][1]*sp*.8,o.z+d.z*sp+off[i][2]*sp*.8);
        tmp.scale.setScalar(size*(.4+1.6*a)*(1-a*a));tmp.updateMatrix();im.setMatrixAt(i,tmp.matrix);
      }
      acc=Math.min(acc,2);
      im.instanceMatrix.needsUpdate=true;
    }
    return {update,im};
  }
  // ---------- LV и XZV (геометрия прежняя, добавлены потоки) ----------
  function buildLegacy(rot,only=false){
    const root=group(scene);root.scale.setScalar(.001);
    const base=group(root),drive=group(root),head=group(root),detail=group(root);
    const cover=group(head), extern=group(detail), L=rot?465:314, R=rot?150:41;
    const flange=rot?77:153,F=rot?215:89,spools=[],valve=[];
    for(const sign of [-1,1]){
      const spool=group(base);spool.userData.pull=sign;
      spool.scale.x=sign;spools.push(spool);
      casting(spool,rot?'discPipe':'globePipe',cast);
      for(const x of [flange-31.5,flange+31.5])bolts(spool,F-15,rot?12:8,rot?12:9,13,x,0,'x',pi/(rot?12:8));
      if(rot&&sign>0)bolts(spool,F-15,12,8,104,0,0,'x',pi/12);
      
    }
    let move,sig;
    tag(root,'Прочее',base,rot?'Корпус затвора':'Корпус клапана',drive,'Бугель',head,rot?'Цилиндр':'Мембранный привод',cover,rot?'Пружинный блок':'Крышка привода',extern,'Навесные приборы',spools,'Патрубки с фланцами');
    if(!rot){
      valve.push(casting(base,'globe',cast),mesh(base,G.tube(34,27,12,64),brass,0,-6,0,'y',true));
      casting(base,'bonnet',cast);
      bolts(base,62,8,8,12,0,120);
      cylinder(base,graphite,12,40,0,139,0,'y',8.4,true);
      cylinder(drive,blue,90,16,0,168,0,'y',15,true);
      for(const k of [-1,1]){
        block(drive,blue,22,194,54,86*k,264,0,7);
        block(drive,blue,36,26,52,81*k,184,0,6);
      }
      cylinder(drive,blue,104,22,0,363,0,'y',20,true);
      const stem=group(base);tag(stem,'Шток с плунжером');
      cylinder(stem,bright,8,433,0,237.5,0);
      mesh(stem,G.lathe([[0,-3],[10,-3],[13,0],[33,0],[34,2],[34,9],[22,19],[8,21],[0,21]]),bright);
      block(stem,metal,53,33,36,0,244,0);
      for(const k of [-1,1])cylinder(stem,dark,6,9,15*k,244,20,'z');
      block(stem,gold,61,6,10,-53,244,23);
      block(drive,white,23,61,3,-88,259,28);
      for(let j=0;j<=6;j++)block(drive,ink,j%2?7:14,1.3,1,-89,244+j*5,30,.3);
      casting(head,'diaphragm',blue);
      port(head,161,185,426,10,14);ferrule(head,175,426,17,10);
      
      mesh(cover,G.lathe([[138,492],[145,492],[145,547],[141,561],[130,571],[110,576],[0,576],[0,567],[107,567],[126,562],[137,545]]),blue,0,0,0,'y',true);
      for(const y of [474,487])cylinder(y===474?head:cover,blue,175,10,0,y,0,'y',136,true);
      cylinder(head,seal,174,3,0,480.5,0,'y',134,true);
      for(const y of [464,497])bolts(y===464?head:cover,160,14,8,11,0,y);
      const membrane=group(head);tag(membrane,'Мембранный узел');
      const diaphragm=mesh(head,G.lathe([[119,0],[136,24],[136,28],[119,5]],64),signal,0,454,0,'y',true);
      cylinder(membrane,signal,119,6,0,454,0,'y',0,true);
      cylinder(membrane,cast,118,10,0,462,0,'y',0,true);
      const volume=mesh(head,G.disc(136,1,0,60,10),air(),0,430,0,'y',true);
      const inlet=trail(head,0x68cbff,7,2.4,6);
      let prevX=.5;
      const springs=[];
      for(let i=0;i<6;i++)springs.push(mesh(head,G.spring(21,3.8,5,100,100),dark,79*Math.cos(i*pi/3),467,79*Math.sin(i*pi/3)));
      block(cover,metal,79,64,5,0,524,146,2,true);
      const badge=group(cover);
      plate(badge,'KOMOTO',68,16,0,544,149);
      plate(badge,'AO-3607',68,14,0,523,149);
      if(!only){
      block(extern,ink,154,89,85,105,258,108,11);
      block(extern,dark,147,84,12,105,258,153,6);
      block(extern,ink,87,36,7,102,267,160);
      plate(extern,'4–20 mA',75,23,102,267,164,false);
      plate(extern,'Power-Genex',81,14,102,236,160);
      block(extern,metal,55,80,20,197,255,124);
      block(extern,cast,225,6,128,136,319,104,2);
      block(extern,metal,16,124,48,96,258,46);
      cylinder(extern,brass,10,43,201,253,123,'x');
      const dial=gauge(extern,201,280,145,20);
      const feedGauge=gauge(extern,201,233,145,20);
      cylinder(extern,metal,19,70,262,243,120);
      cylinder(extern,dark,24,8,262,283,120);
      const supply=gauge(extern,262,243,141,19);
      // Воздух: фильтр стоит вплотную к блоку манометров, выход идёт за козырьком прямо к штуцеру привода.
      pipe(extern,bright,4,[[244,258,122],[223,258,122]]);
      sig=pipe(extern,bright,4,[[204,280,115],[204,280,0],[204,426,0],[185,426,0]]);
      // Кабель 4–20 мА: ввод снизу, один гиб, коробка на полке бугеля.
      hex(extern,metal,10,8,110,210,118);cylinder(extern,metal,8,8,110,203,118);
      pipe(extern,seal,5.5,[[110,204,118],[110,148,118],[201,148,118]],{R:26,ends:[0,0]});
      hex(extern,metal,10,8,197,148,118,'x');
      block(extern,metal,215,5,40,157,178.5,72,1.5);junction(extern,231,148,112,62,54,44);
      extern.userData.dials=[dial,supply,feedGauge];
      }
      move=(s,o,e,dt)=>{
        badge.visible=extern.visible||only&&e>0;
        const motion=(s.x-prevX)/Math.max(dt,.001);
        prevX=s.x;inlet(dt,e?0:motion,[[184,426],[107,426],[76,430]]);
        volume.position.y=430+15*s.x;volume.scale.y=42+30*s.x;
        volume.material.opacity=.04+.25*s.x;
        diaphragm.position.y=454+30*s.x;diaphragm.scale.y=Math.max(.08,(26-30*s.x)/26);

        stem.position.y=30*s.x;
        membrane.position.y=30*s.x;
        for(const a of springs){a.position.y=467+30*s.x;a.scale.y=1-.30*s.x}
        if(!only){const [dial,supply,feedGauge]=extern.userData.dials;
        dial.rotation.z=2.3-4.6*s.p/2.5;
        supply.rotation.z=feedGauge.rotation.z=2.3-4.6*o.supply/6}
        // Корпус уходит вниз, седло остаётся на полпути: видны плунжер и посадочная поверхность.
        valve[0].position.y=-165*e;valve[1].position.y=-6-52*e;for(const a of spools)a.position.set(a.userData.pull*95*e,-165*e,0);
        drive.position.y=e*37;head.position.y=e*90;cover.position.y=e*115;
        detail.position.x=86*e;detail.position.z=75*e;
      };
    }else{
      casting(base,'butterfly',cast);
      cylinder(base,seal,150,22,0,0,0,'x',146,true);
      const shaft=group(base);tag(shaft,'Диск с валом');
      cylinder(shaft,bright,145,21,0,0,0,'x');
      cylinder(shaft,metal,22,669,0,182,0);
      for(const y of [262,285])cylinder(base,metal,94,22,0,y,0,'y',26,true);
      bolts(base,78,10,11,14,0,303);
      cylinder(drive,metal,45,103,0,346,0,'y',26,true);
      cylinder(drive,cast,112,16,0,390,0,'y',30,true);
      const Y=491;
      casting(head,'yoke',blue,0,Y);
      cylinder(head,blue,107,21,0,410,0,'y',31,true);
      cylinder(head,blue,108,270,-255,Y,0,'x',99,true);
      for(const x of [-399.5,-111.5]){
        cylinder(head,blue,124,19,x,Y,0,'x',x===-111.5?23:11,true);
        bolts(head,115,8,10,14,x+(x===-399.5?-16:16),Y,'x');
      }
      bolts(head,115,8,5,290,-255,Y,'x');
      cylinder(cover,blue,72,296,268,Y,0,'x',65,true);
      cylinder(cover,blue,78,15,423.5,Y,0,'x',0,true);
      cylinder(head,blue,83,18,111,Y,0,'x',20,true);
      const slide=group(head);tag(slide,'Поршень со штоком');
      cylinder(slide,cast,98,28,-251,Y,0,'x');
      cylinder(slide,seal,99,10,-251,Y,0,'x');
      cylinder(slide,bright,14,462,-20,Y,0,'x');
      cylinder(slide,metal,61,14,210,Y,0,'x');
      const spring=mesh(head,G.spring(43,7,8,200,170),gold,217,Y,0,'x');
      const crank=group(head,0,Y,0);tag(crank,'Кривошип');
      cylinder(crank,brass,38,103,0,0,0);
      block(crank,brass,32,28,92,0,0,37);
      block(slide,metal,25,29,60,0,Y,26);
      cylinder(slide,metal,12,53,0,Y,52);
      port(head,-437,-409,491,11,17);ferrule(head,-421,Y,20,11);
      const inlet=trail(head,0x78cdff,10,4,10);
      const volume=mesh(head,G.disc(98,1,0,60),air(),-342,Y,0,'x',true);
      let prevX=.5;
      if(!only){
      block(extern,metal,222,10,225,0,587,0);
      block(extern,metal,242,9,224,0,724,7);
      block(extern,metal,224,142,8,0,655,-100);
      block(extern,metal,112,12,86,0,597,0);
      block(extern,blue,147,78,106,0,641,0,12);
      cylinder(extern,bright,41,12,0,685,0);
      const pointer=group(extern,0,696,0);
      block(pointer,gold,66,10,16,0,0,0);
      plate(extern,'2 × SPDT',109,28,0,650,54);
      const zso=block(extern,signal,44,10,5,32,621,54);
      const zsc=block(extern,gold,44,10,5,-32,621,54);
      block(extern,cast,150,80,54,2,530,121,7);
      cylinder(extern,dark,26,82,80,534,130,'x');
      cylinder(extern,metal,26,90,-99,527,133);
      cylinder(extern,brass,12,46,-84,527,133,"x");
      const dial=gauge(extern,-100,542,158,22);
      // Воздух: вдоль цилиндра на высоте его оси и в торцевой штуцер.
      sig=pipe(extern,bright,5,[[-124,Y,138],[-462,Y,138],[-462,Y,0],[-436,Y,0]]);
      saddle(extern,-255,Y,138,18,107);
      // Кабель катушки: прямо в коробку на корпусе пружины.
      hex(extern,metal,11,9,125,534,130,'x');
      pipe(extern,seal,6,[[128,534,130],[222,534,130]],{ends:[0,0]});
      hex(extern,metal,11,9,218,534,130,'x');junction(extern,257,524,109,72,68,70);
      plate(extern,'AO-3811',106,28,2,530,150);
      extern.userData.instruments=[zsc,zso,pointer,dial]
      }
      move=(s,o,e,dt)=>{
        const travel=52*(2*s.x-1);
        const motion=(s.x-prevX)/Math.max(dt,.001);
        prevX=s.x;inlet(dt,e?0:motion,[[-436,Y],[-285+travel,Y]]);
        volume.scale.y=124+travel;volume.position.x=-327+travel/2;
        volume.material.opacity=.05+.28*s.x;
        shaft.rotation.y=o.fraction*pi/2;
        if(!only){const [zsc,zso,pointer,dial]=extern.userData.instruments;
        dial.rotation.z=2.3-4.6*o.supply/6;
        zsc.material=noCut(o.shut?gold:ink);zso.material=noCut(o.open?signal:ink);
        pointer.rotation.y=shaft.rotation.y;}
        crank.rotation.y=shaft.rotation.y-pi/4;
        slide.position.x=52*(2*s.x-1);
        spring.position.x=217+slide.position.x;spring.scale.y=(199-slide.position.x)/200;
        shaft.position.z=330*e;for(const a of spools)a.position.x=a.userData.pull*150*e;
        head.position.y=e*98;cover.position.x=e*160;detail.position.y=e*219;
      };
    }
    const proc=processStream(base,rot?'disc':'plug');
    const airS=only?null:airStream(extern,sig);
    const vent=rot?puffs(extern,[-99,500,133],[0,-1,.5],{size:10}):puffs(extern,[150,232,160],[.4,-1,.6],{size:8});
    const legacy=move;let settle=0;
    move=(s,o,e,dt)=>{
      legacy(s,o,e,dt);
      const flow=rot?1-Math.cos(o.fraction*pi/2):o.fraction, q=only?0:(o.feed-s.p)*3;
      settle=flow>.01||Math.abs(q)>.06?6:Math.max(0,settle-dt);
      proc(dt,o.fraction,e);airS?.update(dt,q,1);vent.update(dt,-q);
    };
    const covers=[];
    root.traverse(a=>{if(a.isMesh && a.material.clippingPlanes && a.material!==lens && !a.isInstancedMesh)covers.push([a,a.material])});
    return {root,move,extern,covers,
      live:()=>settle>0,
      frame:rot?{center:only?.196:.25,r:1.08,width:1.12,az:-.48,el:.19}:{center:.245,r:.815,width:.74,az:.5,el:.18,shift:.012,exp:.44},
      marks:rot?[[3,4,'Цилиндр'],[67,4,'Пружина'],[4,88,'Затвор']]
        :[[2,4,'Мембрана'],[74,42,(s,o,m)=>only||m==='cut'||m==='xray'?'Шток':'Позиционер'],[3,89,'Плунжер']],
      mounts:(s,o,e)=>rot?[[-.26,.49+.098*e,0],[.32+.16*e,.49+.098*e,0],[0,0,0]]
        :[[0,.454+.09*e+.03*s.x,0],!only&&extern.visible?[.105+.086*e,.26,.16+.075*e]:[0,.25,0],[0,.03*s.x+.01,0]],
      groups:{}};
  }
  // ---------- узлы обвязки 31-XZV-700: общая геометрия для панели и для отдельного показа ----------
  // Начало координат — центр корпуса узла. Порты по оси x, лицевая сторона +z.
  // Training sections, not production drawings. Left/right and elevations are
  // shared with the negative solids in tools/castings.py. SI solver -> mm display.
  const IN=0x6abaff,OUT=0x54f7d1,EX=0xff886a,SIG=0xffc857;
  function branch(q,eps=.012){return q>eps?1:q< -eps?-1:0}
  function union(p,sign,start,y,end,bore=5){
    port(p,sign*start,sign*(start+15),y,bore,bore+6);
    ferrule(p,sign*(start+10),y,bore+9,bore);
    if(end>start+15)port(p,sign*(start+15),sign*end,y,bore,bore+2.6);
  }
  // ---------- приборы: общие детали ----------
  // По РЭ и каталогам: состав и порядок сборки (взрыв-схемы), форма корпусов, порты, органы настройки.
  // Условно: внутренние диаметры каналов, шаг сёдел, номиналы и разводка плат, цвет деталей.
  const nbr=M.rubber({color:[.05,.05,.055],cap:0x17a48c}),nbr2=M.rubber({color:[.05,.05,.055],cap:0xe0a020}),
    winding=M.copper({roughness:.45,cap:0xb8632c}),epoxy=M.paint({color:0x26364a,roughness:.55,clearcoat:.3}),
    inox=M.aluminium({color:[.66,.67,.66],metalness:.62,roughness:.5}),bronze=M.brass({metalness:.62,roughness:.38}),
    machined=M.aluminium({color:[.76,.77,.77],metalness:.7,roughness:.3}),bakelite=M.plastic({color:0x0d0f11,roughness:.5}),stamped=M.steel({roughness:.35});
  // Сливает неподвижные детали группы по материалам: много мелочи при малом числе вызовов отрисовки.
  // Узлы с userData.live, литые половины, потоки и картинки не трогает.
  function bake(g){
    const sets=new Map(),gone=[],m4=new T.Matrix4();
    g.updateMatrixWorld(true);const inv=g.matrixWorld.clone().invert();
    (function walk(n){for(const c of n.children){
      if(c.userData.live||c.userData.section)continue;walk(c);
      const m=c.material;
      if(!c.isMesh||c.isInstancedMesh||!c.visible||c.userData.wall||c.userData.flow||c.userData.curve||Array.isArray(m)||m.map||m.vertexColors||m.transparent)continue;
      if(!sets.has(m))sets.set(m,[]);sets.get(m).push(c);gone.push(c);
    }})(g);
    for(const [m,list] of sets){
      let nv=0,ni=0;for(const {geometry:q} of list){nv+=q.attributes.position.count;ni+=q.index?q.index.count:q.attributes.position.count}
      const P=new Float32Array(nv*3),N=new Float32Array(nv*3),U=new Float32Array(nv*2),I=new Uint32Array(ni);let v=0,i=0;
      for(const c of list){
        const q=c.geometry.clone().applyMatrix4(m4.multiplyMatrices(inv,c.matrixWorld)),k=q.attributes.position.count;
        P.set(q.attributes.position.array,v*3);N.set(q.attributes.normal.array,v*3);if(q.attributes.uv)U.set(q.attributes.uv.array,v*2);
        const from=i;if(q.index)for(let j=0;j<q.index.count;j++)I[i++]=v+q.index.getX(j);else for(let j=0;j<k;j++)I[i++]=v+j;
        // Зеркальная половина отливки: обход треугольников меняется на обратный.
        if(m4.determinant()<0)for(let j=from;j<i;j+=3){const w=I[j];I[j]=I[j+2];I[j+2]=w}
        v+=k;q.dispose();
      }
      const o=new T.BufferGeometry();o.setAttribute('position',new T.BufferAttribute(P,3));o.setAttribute('normal',new T.BufferAttribute(N,3));o.setAttribute('uv',new T.BufferAttribute(U,2));o.setIndex(new T.BufferAttribute(I,1));
      g.add(new T.Mesh(o,m));
    }
    for(const c of gone)c.removeFromParent();
    return g;
  }
  const live=g=>{g.userData.live=true;return g};
  // Наклейка или гравировка: прозрачный фон, режется сечением вместе с корпусом. arc — радиус цилиндра.
  function decal(p,w,h,x,y,z,draw,{px=512,arc=0,at=0,clip=true}={}){
    const c=document.createElement('canvas');c.width=px;c.height=Math.max(16,Math.round(px*h/w));
    const g=c.getContext('2d');g.textAlign='center';g.textBaseline='middle';draw(g,c.width,c.height);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
    const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:T.FrontSide});
    if(clip)clipped(mat);
    const t=new T.Mesh(arc?new T.CylinderGeometry(arc,arc,h,32,1,true,at-w/arc/2,w/arc):new T.PlaneGeometry(w,h),mat);
    t.position.set(x,y,z);p.add(t);return t;
  }
  const sign=(p,s,size,x,y,z,ink='#e8eef2',o={})=>decal(p,size*Math.max(1,s.length*.64),size*1.2,x,y,z,(g,w,h)=>{g.fillStyle=ink;g.font='700 '+h*.82+'px Arial,sans-serif';g.fillText(s,w/2,h*.54,w)},{px:Math.min(512,64*s.length),...o});
  const label=(p,rows,w,h,x,y,z,{head='#c62828',...o}={})=>decal(p,w,h,x,y,z,(g,W,H)=>{
    g.fillStyle='#e6e8e6';g.fillRect(0,0,W,H);g.fillStyle=head;const k=H/(rows.length+.5);g.fillRect(0,0,W,k*1.25);
    rows.forEach((s,i)=>{g.fillStyle=i?'#1b242b':'#fff';g.font=(i?'600 ':'700 ')+k*(i?.68:.86)+'px Arial,sans-serif';g.fillText(s,W/2,i?k*(i+.85):k*.66,W*.92)})},o);
  // Манометр: корпус, ободок, шкала 0…10 бар. Возвращает стрелку, угол 2,3 − 4,6·p/10.
  let dialMap;
  function dial(p,x,y,z,r,stem=6){
    const g=group(p,x,y,z);
    cylinder(g,bright,r*.3,stem,0,0,-8-stem/2,'z');
    mesh(g,G.lathe([[0,-8],[r*.86,-8],[r,-4],[r,7],[r*.96,9],[r*.88,9],[r*.88,5],[0,5]],48),bright,0,0,0,'z');
    if(!dialMap){
      const c=document.createElement('canvas');c.width=c.height=512;const q=c.getContext('2d');
      q.fillStyle='#f6f6f2';q.fillRect(0,0,512,512);q.translate(256,256);q.strokeStyle=q.fillStyle='#14181b';q.textAlign='center';q.textBaseline='middle';
      for(let i=0;i<=50;i++){const a=2.3-4.6*i/50,s=-Math.sin(a),k=-Math.cos(a),big=i%5===0;q.lineWidth=big?7:3;q.beginPath();q.moveTo(s*222,k*222);q.lineTo(s*(big?186:204),k*(big?186:204));q.stroke();
        if(i%10===0){q.font='700 46px Arial,sans-serif';q.fillText(String(i/5),s*146,k*146)}}
      q.font='600 38px Arial,sans-serif';q.fillText('бар',0,112);
      dialMap=new T.CanvasTexture(c);dialMap.colorSpace=T.SRGBColorSpace;dialMap.anisotropy=8;
    }
    const face=new T.Mesh(new T.CircleGeometry(r*.88,48),new T.MeshStandardMaterial({map:dialMap,roughness:.5}));face.position.z=5.2;g.add(face);
    const needle=live(group(g,0,0,6.4));
    block(needle,ink,r*.055,r*.92,.6,0,r*.24,0,.1);cylinder(needle,ink,r*.1,1.4,0,0,0,'z');
    bake(g);return needle;
  }
  // Мембрана: зажата по кромке R, середина r < rc ходит вместе с диском. rim — превышение кромки.
  function membrane(p,m,R,rc,hole,t,y,rim=0,wave=2.4){
    const top=[],n=16;for(let i=0;i<=n;i++){const r=rc+(R-rc)*i/n,u=i/n;top.push([r,rim*u*u*(3-2*u)+wave*Math.sin(pi*u)**2])}
    const a=mesh(p,G.lathe([[hole,0],...top,...top.map(([r,h])=>[r,h-t]).reverse(),[hole,-t]],56,{crease:50}),m,0,y,0,'y',true);
    const pos=a.geometry.attributes.position,base=pos.array.slice();let was=0;
    return d=>{if(Math.abs(d-was)<.004)return;was=d;
      for(let i=0;i<pos.count;i++){const r=Math.hypot(base[3*i],base[3*i+2]),u=Math.min(1,Math.max(0,(R-r)/(R-rc)));pos.array[3*i+1]=base[3*i+1]+d*u*u*(3-2*u)}
      pos.needsUpdate=true};
  }
  const extruded=(sh,depth,b=0,seg=2)=>new T.ExtrudeGeometry(sh,{depth,bevelEnabled:b>0,bevelSize:b,bevelThickness:b,bevelSegments:seg,curveSegments:20});
  function rounded(w,h,r,Path=T.Shape,x=0,y=0){
    const s=new Path(),a=w/2,b=h/2;s.moveTo(x-a+r,y-b);s.lineTo(x+a-r,y-b);s.absarc(x+a-r,y-b+r,r,-pi/2,0);s.lineTo(x+a,y+b-r);s.absarc(x+a-r,y+b-r,r,0,pi/2);
    s.lineTo(x-a+r,y+b);s.absarc(x-a+r,y+b-r,r,pi/2,pi);s.lineTo(x-a,y-b+r);s.absarc(x-a+r,y-b+r,r,pi,1.5*pi);return s;
  }
  // Резьбовой стержень вдоль +Y от y1 до y2, хвостовик cone — конус иглы.
  function thread(p,m,r,y1,y2,{pitch=1.5,cone=0,x=0}={}){
    const pts=[[0,y1-cone]];if(cone)pts.push([r*.25,y1-cone]);
    for(let y=y1;y<y2-.01;y+=pitch)pts.push([r*.86,y],[r,y+pitch/2]);
    pts.push([r*.86,y2],[0,y2]);return mesh(p,G.lathe(pts,20,{crease:20}),m,x);
  }
  // Правая винтовая нитка вдоль +Y: гребень поднимается на шаг за оборот, поэтому вращение видно.
  function helix(p,m,r,y1,y2,pitch,cone=0){
    const n=28,k=6,rows=Math.ceil((y2-y1)/pitch*k),P=[],I=[];
    const depth=pitch*.42,ring=(y,f)=>{for(let j=0;j<=n;j++){const a=j/n,R=f(a,y);P.push(R*Math.sin(a*2*pi),y,R*Math.cos(a*2*pi))}};
    if(cone)ring(y1-cone,()=>.2);
    for(let i=0;i<=rows;i++)ring(y1+(y2-y1)*i/rows,(a,y)=>{const u=y/pitch-a,w=Math.abs(2*(u-Math.floor(u))-1);return r-depth*Math.min(1,Math.max(0,1.25*w-.12))});
    const R=P.length/3/(n+1);for(let i=0;i<R-1;i++)for(let j=0;j<n;j++){const a=i*(n+1)+j,b=a+n+1;I.push(a,a+1,b,b,a+1,b+1)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();
    return mesh(p,g,m);
  }
  // Рукоятка на резьбе: догоняет заданный осевой ход (мм) за доли секунды, угол = ход / шаг. Часы свои, на паузе тоже крутится.
  function driven(g,pitch,cap){
    const go=MachineKit.follow({tau:.1,cap});
    return want=>{const y=go(want);if(go.active)dirty=true;g.position.y=y;g.rotation.y=2*pi*y/pitch;return y};
  }
  // Винт с крестовым шлицем, головкой к +z.
  function screwZ(p,x,y,z,r=4,len=12){
    cylinder(p,metal,r*.55,len,x,y,z-len/2,'z');mesh(p,G.lathe([[0,0],[r,0],[r,r*.45],[r*.6,r*.8],[0,r*.8]],24),metal,x,y,z,'z');
    for(const a of [pi/4,-pi/4])block(p,bakelite,r*1.2,r*.24,.3,x,y,z+r*.8,.05).rotation.z=a;
  }
  // Обмотка: рёбра витков снаружи, на разрезе — ряды проводов. Ось Y.
  function coilPack(p,r1,r2,y1,y2,n){
    const pts=[[r1,y1]];for(let i=0;i<n;i++){const h=(y2-y1)/n,y=y1+i*h;pts.push([r2-h*.24,y+h*.04],[r2,y+h*.5],[r2-h*.24,y+h*.96])}pts.push([r1,y2]);
    return mesh(p,G.lathe(pts,40,{crease:25}),winding,0,0,0,'y',true);
  }
  let wireMap;
  function wireFace(p,x,y,w,h){
    if(!wireMap){const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.fillStyle='#5b2c12';g.fillRect(0,0,512,128);
      for(let j=0;j<6;j++)for(let i=0;i<25;i++){const u=(i+(j%2?1:.5))*20.6,v=(j+.5)*21.3,q=g.createRadialGradient(u-2,v-3,1,u,v,10);q.addColorStop(0,'#ffd9b0');q.addColorStop(.6,'#d98a4e');q.addColorStop(1,'#8a4a20');g.fillStyle=q;g.beginPath();g.arc(u,v,9,0,7);g.fill()}
      wireMap=new T.CanvasTexture(c);wireMap.colorSpace=T.SRGBColorSpace}
    const g=group(p),f=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:wireMap,toneMapped:false}));f.position.set(x,y,2.12);g.add(f);
    g.visible=false;g.userData.section=c=>{g.visible=c};return g;
  }
  const at=(g,e,x,y,z)=>g.position.set(x*e,y*e,(z||0)*e);

  // Регулировочный винт ФР: 1,875 мм на бар и шаг 2,5 мм, то есть 6 оборотов на шкалу 0…8 бар. Значения условные.
  const FR_PITCH=2.5,FR_TRAVEL=1.875;
  // ФР. MFR20 с. 4, MFR30 с. 5, каталог FR с. 1–2 (FR31: 86 × 252 мм со штурвалом, FR21: 66 × 181 мм).
  function unitFR(p,ext,solo=false){
    casting(p,'fr',inox);
    const G0=()=>group(p),screw=G0(),nut=G0(),cap=G0(),capBolts=G0(),press=G0(),coil=G0(),dia=G0(),valve=G0(),vspring=G0(),
      holder=G0(),filter=G0(),fseat=G0(),oring=G0(),bowl=G0(),bowlBolts=G0(),drain=G0(),end=solo?100:53;
    if(solo)tag(p,'Корпус фильтра-редуктора',[screw,nut],'Регулировочный винт',[cap,capBolts],'Крышка пружины',[press,coil],'Пружина с опорой',dia,'Мембранный узел',[valve,vspring],'Впускной клапан',holder,'Держатель клапана',filter,'Фильтр 5 мкм',fseat,'Опора фильтра',[bowl,bowlBolts,oring],'Стакан',drain,'Слив конденсата');
    union(p,-1,38,-16,end);union(p,1,38,13,end);
    // 1/8 · Регулировочный винт со штурвалом и контргайкой
    const adj=live(group(screw));helix(adj,metal,4.7,96,164,FR_PITCH);
    {const s=new T.Shape();for(let i=0;i<=72;i++){const a=i*pi/36,r=16.5+3.2*Math.cos(5*a);i?s.lineTo(r*Math.cos(a),r*Math.sin(a)):s.moveTo(r,0)}
     const k=mesh(adj,extruded(s,8,2.4,3),bakelite,0,167,0);k.rotation.x=-pi/2;cylinder(adj,bakelite,8,8,0,163,0);cylinder(adj,metal,4,1,0,178,0);block(adj,white,9,.8,1.6,12,177.6,0,.3)}
    hex(nut,metal,9.5,6,0,124.2,0,'y',true);bake(adj);
    const wind=driven(adj,FR_PITCH,FR_PITCH*4.5);
    // 2/9 · Крышка пружины
    casting(cap,'frCap',inox);
    label(cap,['ФИЛЬТР-РЕДУКТОР','FR21 / FR31','OUT 0…8 бар','SUP ≤ 10 бар','фильтр 5 мкм'],44,32,0,68,0,{arc:35.4});
    const bolt=(g,x,z,y,d)=>{cylinder(g,metal,4.6,4.5,x,y+d*2.2,z,'y',0,true);cylinder(g,bakelite,2.3,.6,x,y+d*4.5,z,'y',0,true);cylinder(g,metal,2.6,13,x,y-d*6.5,z,'y',0,true)};
    for(const x of [-29,29])for(const z of [-29,29]){bolt(capBolts,x,z,37,1);bolt(bowlBolts,x,z,-37,-1)}
    bake(capBolts);bake(bowlBolts);
    // 10, 11 · Опора и пружина, 2/5 · мембранный узел с седлом сброса
    mesh(press,G.lathe([[0,97],[6,97],[8,94],[22,93],[22,90],[13.5,90],[13.5,87],[0,87]],40),stamped);
    const spring=mesh(coil,G.spring(17,2.4,5.5,58,220),stamped,0,35,0);
    const setDia=membrane(dia,nbr,32,19,4,1.8,31.8,-1,2.2),plates=live(group(dia));
    mesh(plates,G.lathe([[4,28.5],[19,28.5],[20,29.4],[20,30],[4,30]],40),metal,0,0,0,'y',true);
    mesh(plates,G.lathe([[4,31.8],[20,31.8],[21,33.8],[19.6,33.8],[19,33.2],[13.4,33.2],[12.6,36.4],[9.4,36.4],[9,33.2],[4,33.2]],40),metal,0,0,0,'y',true);
    // 8 · Седло, 9/12 · впускной клапан, 13 · пружина клапана, 6/10 · держатель
    mesh(p,G.lathe([[5.2,-5],[7,-5],[7,3],[9,3],[9,4.6],[5.2,4.6]],36),bronze,0,0,0,'y',true);
    mesh(valve,G.lathe([[0,-20],[2.4,-20],[2.4,-12],[8,-12],[10,-10],[10,-6.4],[2.1,-6.4],[2.1,26.6],[5.6,26.6],[5.6,27.6],[3,28.5],[0,28.5]],36),bronze);
    mesh(valve,G.disc(9.4,1.4,.3,36,2.1),seal,0,-5.7,0);
    mesh(vspring,G.spring(4.4,.8,5,14,120),stamped,0,-26,0);
    mesh(holder,G.lathe([[14.6,-30],[17,-30],[17,-5],[14.6,-5]],40),bronze,0,0,0,'y',true);
    mesh(holder,G.lathe([[0,-30],[6,-30],[6,-21],[5.6,-21],[5.6,-26.6],[3,-26.6],[3,-29],[0,-29]],30),bronze,0,0,0,'y',true);
    mesh(holder,G.tube(14.8,9.8,2.4,40),bronze,0,-28.8,0,'y',true);
    for(let i=0;i<4;i++)block(holder,bronze,5,2.4,3,7.9*Math.cos(pi/4+i*pi/2),-28.8,7.9*Math.sin(pi/4+i*pi/2),.3,true).rotation.y=-pi/4-i*pi/2;
    // 11/5 · Фильтр 5 мкм, 12/14 · опора фильтра с болтом, 7 · кольцо, 13/15 · стакан, слив
    mesh(filter,G.tube(17,10,45,48),sinter,0,-53,0,'y',true);
    mesh(fseat,G.lathe([[0,-76],[18.5,-76],[18.5,-79],[14,-80.5],[0,-80.5]],40),bronze);thread(fseat,metal,2.3,-80,-31);hex(fseat,metal,5,4,0,-82.5,0);
    mesh(oring,G.lathe([[26.3,-30.4],[27.4,-29.4],[28.6,-30.4],[27.4,-31.4]],40),nbr,0,0,0,'y',true);
    casting(bowl,'frBowl',inox);
    mesh(drain,G.lathe([[2,-104],[4,-104],[4,-113.5],[8.5,-113.5],[8.5,-121],[4.5,-122],[4.5,-128],[2,-128]],24),bakelite,0,0,0,'y',true);
    const needle=dial(ext,0,4,54,22,9);
    const feed=trail(p,IN,30,1.15,4),load=trail(p,OUT,11,1.35,4),relief=trail(p,EX,16,1.15,3.8);
    return {handle:adj,needle,get depth(){return -adj.position.y},update(st,e=0,dt=0){
      const d=-wind(-st.set*FR_TRAVEL),q=st.flow,k=branch(q);
      const lift=k*(3.3+2*clamp01(Math.abs(q)/3)),open=Math.max(0,lift);
      setDia(-lift);plates.position.y=-lift;
      needle.rotation.z=2.3-4.6*st.p/10;
      const s=.55*e;
      at(screw,e,0,180);at(nut,e,0,156);at(capBolts,e,0,160);at(cap,e,0,138);at(dia,e,0,22);
      press.position.y=-d*(1-s)+62*e;coil.position.y=-lift+38*e;
      spring.scale.y=(54-d*(1-s)+lift)/58;
      valve.position.y=-open-72*e;vspring.position.y=-88*e;vspring.children[0].scale.y=(14-open)/14;
      at(holder,e,0,-112);at(filter,e,0,-122);at(fseat,e,0,-160);at(oring,e,0,-222);at(bowl,e,0,-232);at(bowlBolts,e,0,-258);at(drain,e,0,-246);
      const g=-5-lift/2,up=28.5-lift/2;
      feed(dt,k>0?q:0,[[-end,-16],[-21.6,-16],[-21.6,-54],[-8,-54],[0,-56,6],[7.9,-54],[7.9,-22],[12.3,-19],[12.3,g],[3.7,g],[3.7,9],[10,13]]);
      load(dt,k<0?q:st.load??(k?q:0),[[10,13],[end,13]]);
      relief(dt,k<0?-q:0,[[10,13],[10,up],[0,up],[0,46],[-48,46]]);
    }};
  }
  // Бустер. Каталог AVB с. 1–2, форма корпуса по фотографиям: узкий литой корпус с SUP и OUT на одной оси под круглым
  // фланцем, три точёных пояса, литая крышка с шестигранным приливом SIG и винтом чувствительности (байпас SIG — OUT).
  // Условно: выхлоп показан со стороны SUP, чтобы он попал в плоскость разреза.
  function unitBooster(p,ext,solo=false){
    casting(p,'avb',inox);
    const G0=()=>group(p),ring=G0(),dia=G0(),lid=G0(),lidBolts=G0(),adj=G0(),pop=G0(),coil=G0(),cup=G0(),end=solo?96:67;
    if(solo)tag(p,'Корпус бустера',ring,'Кольцо с выхлопом',dia,'Мембранный узел',[lid,lidBolts],'Крышка',adj,'Винт чувствительности',[pop,coil],'Клапан с пружиной',cup,'Нижняя пробка');
    union(p,-1,52,-8,end,6);union(p,1,52,-8,end,6);
    const band=(g,y1,y2,m=machined,r=54.08)=>mesh(g,G.tube(r,53.4,y2-y1,96),m,0,(y1+y2)/2,0,'y',true);
    band(p,23,30.4);band(p,30.4,31.4,nbr);casting(ring,'stack',inox);band(ring,31.6,58.4);band(lid,58.6,59.6,nbr);band(lid,59.6,66);
    mesh(ring,G.tube(6.4,4,1.4,36),bright,-54.4,44.5,0,'x',true);cylinder(ring,sinter,4,1,-53.8,44.5,0,'x',0,true);
    label(ring,['УСИЛИТЕЛЬ РАСХОДА 1 : 1','AVB-2113-N','SIG ≤ 8 бар · SUP ≤ 10 бар'],74,20,0,45,0,{arc:54.5,head:'#30424f'});
    for(const k of [-1,1]){const a=k*.74,r=cylinder(ring,metal,1.7,1,Math.sin(a)*54.3,45,Math.cos(a)*54.3,'y',0,true);r.quaternion.setFromUnitVectors(up,new T.Vector3(Math.sin(a),0,Math.cos(a)))}
    // Надписи и стрелка снизу, как на литье
    for(const [s,x] of [['SUP',-42],['OUT',42]]){const t=sign(p,s,8,x,-23.8,0,'#16222b');t.rotation.set(pi/2,0,x<0?-pi/2:pi/2)}
    decal(p,30,12,0,21.8,36,(g,w,h)=>{g.strokeStyle='#26323a';g.lineWidth=h*.05;g.beginPath();[[.04,.34],[.62,.34],[.62,.1],[.96,.5],[.62,.9],[.62,.66],[.04,.66]].forEach(([x,y],i)=>g[i?'lineTo':'moveTo'](x*w,y*h));g.closePath();g.stroke()}).rotation.x=pi/2;
    casting(lid,'avbCap',inox);
    {const f=new T.Shape();[[22,0],[26,-4.6],[37,-4.6],[37,4.6],[26,4.6]].forEach(([x,y],i)=>i?f.lineTo(x,y):f.moveTo(x,y));mesh(lid,extruded(f,.5,.3,1),inox,0,81,0,'y',true).rotation.x=-pi/2}
    sign(lid,'SIG',5.6,31,82.1,0,'#16222b').rotation.x=-pi/2;
    ferrule(lid,0,83.5,8,5,'y',5);
    if(solo){casting(lid,'elbow',inox,0,100);
      const pts=[[3.4,0]];for(let y=0;y<13;y+=1.6)pts.push([5.8,y],[6.8,y+.8]);pts.push([5.8,13],[3.4,13]);
      mesh(lid,G.lathe(pts,32,{crease:20}),metal,14,100,0,'x',true)}
    else port(lid,86,89,0,5,8,'y');
    // Винты с полукруглой головкой и крестовым шлицем в открытых гнёздах крышки
    for(let i=0;i<6;i++){const a=i*pi/3,x=Math.sin(a)*46,z=Math.cos(a)*46;
      mesh(lidBolts,G.lathe([[0,66.2],[5.4,66.2],[5.4,68],[4.6,69.8],[2.8,71],[0,71.4]],28),metal,x,0,z,'y',true);cylinder(lidBolts,metal,2.8,45,x,44,z,'y',0,true);
      for(const k of [0,1])block(lidBolts,bakelite,5.4,.5,1.1,x,71.1,z,.1,true).rotation.y=a+k*pi/2}
    bake(lidBolts);
    const pin=live(group(adj,44,0,0));helix(pin,metal,2.5,76,94,1.2,5);cylinder(pin,metal,2.4,.4,0,94,0);block(pin,bakelite,4.4,.5,.9,0,94.2,0,.1);const wind=driven(pin,1.2,5);
    hex(adj,metal,6.6,4.5,44,87.3,0,'y',true);
    const setLow=membrane(dia,nbr,51,31,6,1.8,37,0,2.4),setTop=membrane(dia,nbr2,51,31,0,1.8,53,0,2.4),hub=live(group(dia));
    for(const y of [37,53])for(const k of [0,1])cylinder(hub,metal,31,2,0,y+(k?1.1:-2.9),0,'y',y===53?0:6,true);
    for(const k of [-1,1])cylinder(hub,bright,3.5,11,k*23,43.6,-13);
    cylinder(hub,metal,9,25.5,0,28.25,0,'y',6,true);cylinder(hub,bronze,12,4,0,13.5,0,'y',6,true);bake(hub);
    mesh(pop,G.lathe([[0,-10],[12,-10],[12,-7.2],[2.7,-7.2],[2.7,9],[10,9],[10,11.5],[0,11.5]],36),bronze);
    mesh(pop,G.disc(11.4,1.2,.3,36,2.7),seal,0,-6.6,0);mesh(pop,G.disc(9.4,.8,.2,36,0),seal,0,11.4,0);
    mesh(p,G.lathe([[6.4,-6.4],[9,-6.4],[9,5],[10.5,5],[10.5,6.6],[6.4,6.6]],36),bronze,0,0,0,'y',true);
    const spring=mesh(coil,G.spring(8,1.4,5,21,140),stamped,0,-31,0);
    mesh(cup,G.lathe([[0,-31],[5.6,-31],[5.6,-28],[7,-28],[7,-31],[14.8,-31],[18.4,-31],[18.4,-33],[0,-33]],48),inox,0,0,0,'y',true);
    mesh(cup,G.lathe([[14.9,-30.8],[15.9,-29.9],[16.9,-30.8],[15.9,-31.7]],36),nbr,0,0,0,'y',true);hex(cup,machined,18.4,11,0,-38.5,0,'y',true);
    const airIn=trail(p,IN,19,1.25,4),airOut=trail(p,OUT,14,1.5,4),
      bleed=trail(p,EX,14,1.5,4),pilot=trail(p,SIG,solo?9:5,1.5,4),bypassFlow=trail(p,SIG,17,.95,3.2),
      inlet=solo?[[27,100],[0,100]]:[[0,89]];
    return {handle:pin,update(st,e=0,dt=0){
      const q=st.q,by=st.by||0,dir=branch(q),lift=dir*(3.4+1.1*clamp01(Math.abs(q)/3)),open=Math.max(0,lift);
      setLow(-lift);setTop(-lift);hub.position.y=-lift;wind(.4+3.4*(st.screw??.35));
      at(ring,e,0,34);at(dia,e,0,96);at(lid,e,0,104);at(lidBolts,e,0,150);at(adj,e,0,136);
      pop.position.y=-open-52*e;at(coil,e,0,-68);at(cup,e,0,-88);
      spring.scale.y=1-open/21;
      const gap=-6-lift/2;
      airIn(dt,dir>0?q:0,[[-end,-8],[-16,-8],[-13.5,gap],[-6,gap],[-4.24,gap,-4.24],[0,gap,-6],[4.24,gap,-4.24],[6,gap],[6,7],[15,9]]);
      airOut(dt,Math.abs(q+by)>.012?q+by:0,[[15,9],[33,-8],[end,-8]]);
      bleed(dt,dir<0?-q:0,[[33,-8],[17,9],[14,11.5-lift/2],[0,11.5-lift/2],[0,44.5],[-60,44.5]]);
      pilot(dt,Math.abs(st.pilot)>.012?st.pilot:0,[...inlet,[0,60]]);
      bypassFlow(dt,Math.abs(by)>.012?by:0,[...inlet,[0,72],[50.3,72],[50.3,-7]]);
    }};
  }
  // Соленоид ESV-31, 3/2 НЗ. MESV-31-32, PDF с. 5 (исполнение, порты), 6 (принцип, разрез), 8 (28 позиций), каталог ESV с. 2.
  // Ось вдоль X: золотник слева, катушка справа, клеммная коробка сверху. На панели узел стоит вертикально, катушкой вверх.
  // P·1 и R·3 сверху, A·2 снизу. Условно: шаг портов 17 вместо 12 мм, диаметры, ход золотника, плата клемм.
  function unitSOV(p,ext,solo=false){
    const g=group(p,solo?-38:0,0,0);if(!solo)g.rotation.z=pi/2;
    const G0=()=>group(g),cover=G0(),ret=G0(),spool=G0(),orifice=G0(),core=G0(),box=G0(),tube=G0(),vent=G0(),coil=G0(),jacket=G0(),plug=G0(),nut=G0(),lead=group(coil),
      head=group(g,84,0,0),topCap=group(g,84,0,0),front=solo?1:-1,end=solo?62:43,part=inox;
    if(solo)tag(g,'Корпус золотника',cover,'Крышка золотника',[spool,ret],'Золотник с пружиной',orifice,'Корпус дросселя',core,'Сердечник с пружинами',tube,'Седло и трубка сердечника',vent,'Выпускной канал',coil,'Катушка',jacket,'Кожух катушки',box,'Коробка катушки',[plug,nut],'Крышка катушки',head,'Клеммная коробка',topCap,'Крышка клеммной коробки',lead,'Розетка с выводами катушки');
    if(!solo)head.rotation.y=pi;
    // 1 · Корпус золотника, 2 · крышка
    casting(g,'esv',part);
    const nip=(s,k,to)=>{port(g,k*21,k*to,0,4,5.6,'y',s);ferrule(g,s,k*27,10,4,'y',9);hexes.push(ferrule(g,s,k*35,8,4,'y',5))},hexes=[];
    nip(-17,1,end);nip(0,-1,end);
    // Глушитель выхлопа из пористой бронзы
    hex(g,bronze,8.6,6,17,24,0,'y',true);const muf=solo?46:41;
    mesh(g,G.lathe([[3,18],[6,18],[6,27],[6.8,27],[6.8,muf-3],[4,muf],[3,muf],[3,18]],28),sinter,17,0,0,'y',true);
    for(const [s,x,y] of [['1',-17,13],['3',17,13],['2',0,-14]])sign(g,s,8,x-10,y,front*24.2,'#dfe7ec').rotation.y=solo?0:pi;
    label(g,['ЭЛЕКТРОМАГНИТНЫЙ КЛАПАН','ESV-31 · 3/2 НЗ','24 В DC · 1,5…10 бар'],44,14,-4,-1,front*24.3,{head:'#30424f'}).rotation.y=solo?0:pi;
    block(cover,part,8,42,48,-46.2,0,0,2.4,true);cylinder(cover,nbr,10,1.4,-42.4,0,0,'x',8);
    for(const y of [-16,16])for(const z of [-19,19]){cylinder(cover,metal,3.6,3,-51.6,y,z,'x',0,true);cylinder(cover,metal,2,14,-44,y,z,'x',0,true)}
    bake(cover);
    const back=mesh(ret,G.spring(5.6,1,6,18,150),stamped,-46,0,0,'x');
    // 8 · Золотник, 28 · кольца NBR
    const sp=live(group(spool));
    mesh(sp,G.lathe([[0,-28],[7.8,-28],[7.8,-22.4],[4.2,-22.4],[4.2,-9.6],[7.8,-9.6],[7.8,-4.4],[4.2,-4.4],[4.2,14.4],[7.8,14.4],[7.8,19.6],[4.2,19.6],[4.2,42],[13,42],[13,48],[4,48],[0,48]],36),alu,0,0,0,'x');
    for(const [x,r] of [[-26.4,8.3],[-24,8.3],[-7,8.3],[17,8.3],[45,13.4]])mesh(sp,G.lathe([[r-1.6,-1],[r-.3,-1],[r,0],[r-.3,1],[r-1.6,1]],32),nbr,x,0,0,'x');
    bake(sp);
    // 3 · Корпус дросселя, 9 · сопло, 13 · ручной дублёр
    casting(orifice,'esvPilot',part);
    mesh(orifice,G.lathe([[1.2,55],[3.4,55],[3.4,59],[2,60.2],[1.2,60.2],[1.2,55]],20),bronze,0,0,1.6,'x',true);
    const am=group(orifice,45,17,front*24);cylinder(am,bronze,4,4,0,0,0,'z',0,true);block(am,bakelite,6,1.1,.5,0,0,front*2,.1,true);const turnAm=MachineKit.follow({tau:.08,cap:9});
    sign(orifice,'0  1',5,45,9.4,front*24.2,'#dfe7ec').rotation.y=solo?0:pi;
    for(const y of [-17,17])for(const z of [-19,19]){cylinder(orifice,metal,3.4,4,57.6,y,z,'x',0,true)}
    // 10 · Сердечник с пружиной, 17–19 · седло и трубка, 20 · выпускной канал
    // Как в разрезе РЭ, с. 5: сердечник сквозной. Внутри одна пружина разжимает два уплотнения: левое закрывает сопло, правое (штифт 11) —
    // седло выпуска. Снаружи бурт сердечника поджат к соплу второй пружиной, она опирается на седло 18.
    const arm=live(group(core)),low=live(group(core)),pin=live(group(core));
    mesh(arm,G.lathe([[3,61],[8.6,61],[8.6,62.8],[5.8,62.8],[5.8,88.3],[2.6,88.3],[2.6,86.2],[3.7,86.2],[3.7,62.6],[3,62.6],[3,61]],36),metal,0,0,0,'x',true);
    mesh(low,G.lathe([[0,60.3],[2.8,60.3],[2.8,62.7],[3.5,62.7],[3.5,67],[0,67]],28),seal,0,0,0,'x');
    mesh(pin,G.lathe([[0,79],[1.7,81.5],[3.5,81.5],[3.5,86.1],[2.4,86.1],[2.4,89],[0,89]],28),brass,0,0,0,'x');
    const cs=mesh(core,G.spring(2.7,.5,8,1,160),bronze,67,0,0,'x'),rs=mesh(core,G.spring(7.8,.5,3.5,1,120),bronze,62.8,0,0,'x');
    // Пружины строятся единичной длины, проволоку от сплющивания спасает пересчёт по длине.
    const wind=(m,R,w,n,L)=>{if(m.userData.L===L)return;m.userData.L=L;m.geometry.dispose();m.geometry=G.spring(R,w,n,L,Math.round(n*20))};
    mesh(tube,G.lathe([[9.5,62.2],[18.6,62.2],[18.6,71.6],[8.6,71.6],[8.6,97],[7.2,97],[7.2,70.4],[9.5,70.4],[9.5,62.2]],40),stamped,0,0,0,'x',true);
    mesh(vent,G.lathe([[.9,91],[7.1,91],[7.1,99],[6,100],[6,117],[2.4,117],[2.4,95],[.9,93],[.9,91]],32),bright,0,0,1.6,'x',true);
    // Пилотный воздух у поршня: единственная связь сердечника с золотником.
    const mist=()=>unseen(clipped(new T.MeshBasicMaterial({color:SIG,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,toneMapped:false})));
    const cloud=mist(),room=new T.Mesh(new T.CylinderGeometry(13.2,13.2,1,40),cloud),hall=new T.Mesh(G.lathe([[4.2,56.2],[9.3,56.2],[9.3,70],[6,70],[6,62]],36),cloud);
    for(const m of [room,hall]){m.rotation.z=-pi/2;orifice.add(m)}
    // 21 · Каркас, 22 · обмотка, 23 · кожух, 4 · коробка катушки, 5 · крышка, 27 · выпуск
    mesh(coil,G.lathe([[8.8,72],[19,72],[19,74],[10.2,74],[10.2,102],[19,102],[19,104],[8.8,104],[8.8,72]],40),ptfe,0,0,0,'x',true);
    const turns=group(coil);turns.rotation.z=-pi/2;coilPack(turns,10.3,17.6,74,102,22);
    for(const k of [-1,1])wireFace(coil,88,k*14,27.6,7.2);
    mesh(jacket,G.tube(20.6,19.4,28.4,48),stamped,90,0,0,'x',true);
    casting(box,'esvBox',part);
    mesh(plug,G.lathe([[7.6,108],[14,108],[14,104.4],[21.8,104.4],[21.8,109],[25.5,109],[25.5,115],[22,118],[7.6,118],[7.6,108]],44),part,0,0,0,'x',true);
    mesh(plug,G.lathe([[22,108.4],[23.4,107.4],[24.4,108.4],[23.4,109.4]],36),nbr,0,0,0,'x',true);
    mesh(nut,G.lathe([[2,117.5],[11,117.5],[11,126],[8,129],[2,129],[2,117.5]],6),bright,0,0,1.4,'x',true);
    // 7 · Клеммная коробка, 6 · резьбовая крышка, плата клемм
    const box7=group(head,-84,0,0),bolts7=[];casting(box7,'esvTerm',part);
    for(const x of [-17.5,17.5])for(const z of [-17.5,17.5]){const b=job?live(group(head)):head;if(job)bolts7.push(b);cylinder(b,metal,3.6,4,x,49,z,'y',0,true);cylinder(b,bakelite,1.8,.4,x,51,z,'y',0,true)}
    const tb=MachineKit.board({r:15.5,color:'green',seed:21,traces:26,name:'Плата клемм'});
    tb.terminal(0,-3,3,{pitch:6,depth:8,z:9,color:0x2a7f4c}).cyl(-7,8,3.2,3.4,0x2f66b8).box(3,8,5,3.4,2.2,0x1b1e21,{label:'TVS'}).box(9.6,5.5,3,2,1.4,0x1b1e21)
      .text(-6,3.6,'+',2.6).text(0,3.6,'−',2.6).text(6,3.6,'PE',2.2).post(-9,-9.5,{r:1.6,h:4}).post(9,-9.5,{r:1.6,h:4});
    const tray=group(head),board=tb.build();board.rotation.x=-pi/2;board.position.y=48;tray.add(board);
    mesh(head,G.lathe([[12,-1],[13,-1],[13,1],[12,1],[12,-1]],30),nbr,0,43,0);
    hex(head,metal,13.5,9,43,57,0,'x',true);mesh(head,G.lathe([[4,46],[10,46],[8,53],[4,53],[4,46]],24),black,0,57,0,'x',true);
    if(solo)hose(head,seal,4.2,[[36,57,0],[52,57,0],[58,56,0],[63,53,0]]);
    [red,ink,green].forEach((m,i)=>hose(tray,m,.9,[[34,57+i-1,i*2-2],[24,57,6],[(job?9.4:14)-i*(job?2.6:4),54.5,job?13.8:14.5],[6*(1-i),52,12.5],[6*(1-i),52,8]]));
    mesh(topCap,G.lathe([[0,79],[14.5,79],[14.5,68],[15.4,64],[17.7,64],[17.7,73.5],[24,74.5],[24.5,76],[24.5,81],[22,82.5],[17,82.5],[15.5,81],[0,81]],44),part,0,0,0,'y',true);
    for(let i=0;i<8;i++){const a=i*pi/4+.39,b=block(topCap,part,5,9,9,Math.sin(a)*21.6,81.5,Math.cos(a)*21.6,1.4,true);b.rotation.y=a}
    decal(topCap,26,26,0,81.4,0,(c,w)=>{c.fillStyle='#9fb0bb';c.font='700 '+w*.15+'px Arial,sans-serif';c.fillText('НЕ ОТКРЫВАТЬ',w/2,w*.42,w);c.fillText('ПОД НАПРЯЖ.',w/2,w*.6,w)},{px:256}).rotation.x=-pi/2;
    bake(topCap);bake(head);
    // Разъём катушки: вилка висит на проводах платы, розетка остаётся на выводах обмотки. В РЭ он отдельно не обозначен, форма условная.
    const male=group(tray),cord=group(male,0,46.5,0);male.userData.part='Штекер платы';
    block(male,ptfe,12,6,7,0,33.2,0,.8);block(male,ptfe,4,4,1.2,0,32,4,.4);
    for(const x of [-3,3])cylinder(male,brass,.8,4.6,x,28.2,0);
    for(const [m,x] of [[red,-3],[ink,3]])hose(cord,m,.9,[[x*1.4,0,0],[x*1.7,-4,1],[x,-10.6,0]]);
    block(lead,black,13.4,6.4,8.4,84,26.8,0,.8);block(lead,black,6,2,1.4,84,29,4.7,.3);
    for(const x of [-3,3])mesh(lead,G.disc(1.2,.3,.05,20),metal,84+x,30.1,0);
    for(const [m,z] of [[red,-2],[ink,2]])hose(lead,m,.9,[[80,24.4,z],[76.8,23,z],[74.9,20.6,z],[74.9,17,z]]);
    const feed=trail(g,IN,13,1.2,3.4),out=trail(g,OUT,14,1.2,3.4),ex=trail(g,EX,12,1.1,3.2),pil=trail(g,SIG,22,.85,2.6),bleed=trail(g,EX,14,.7,2.4);
    let pos=null;
    // Разборка на узлы: h — клеммная коробка вверх, m — электромагнитный узел вправо, c — катушка из коробки, u — штекер.
    const goes={},gap={h:0,m:0,c:0,u:0},homeAt=new Map([head,topCap,box,tube,vent,core,coil,jacket,plug,nut,cover,spool,ret,orifice].map(o=>[o,o.position.clone()]));
    const rest=o=>homeAt.get(o).clone().sub(o.position).toArray();
    const below=[[0,8,-3],[0,6.5,-7.6],[0,0,-10.2],[0,-6.5,-7.6],[0,-10.5,0],[0,-end,0]];
    const units=[{name:'Клеммная коробка · узел',objs:[head,topCap]},{name:'Электромагнитный узел',objs:[box,tube,vent,core,coil,jacket,plug,nut]},{name:'Золотниковый узел',objs:[cover,spool,ret,orifice]}].map(u=>({...u,rest,whole:true,assembly:true}));
    return {handle:am,units,gap,bits:{g,head,topCap,box,tube,vent,core,coil,jacket,plug,nut,ret,spool,tray,board,male,lead,gas:[room,hall],hexes,bolts7},update(st,e=0,dt=0){
      const a=st.apart||{};
      for(const [k,on] of [['h',a.head],['m',a.unit],['c',a.coil],['u',a.plug]]){const go=goes[k]??=MachineKit.follow({tau:.13,cap:3});gap[k]=go(on?1:0)*(1-e);if(go.active)dirty=true}
      const {h,m,c,u}=gap,M=64*m,C=54*c;
      am.rotation.z=.9-turnAm((st.manual||0)*pi/2);if(turnAm.active)dirty=true;
      const goal=st.on?1:0;
      if(pos===null)pos=goal;else{const w=pos;pos=goal+(pos-goal)*Math.exp(-dt/.045);if(Math.abs(pos-goal)<.004)pos=goal;else if(dt)dirty=true}
      // Сердечник срабатывает раньше золотника; ручной дублёр его не двигает.
      const pull=st.pull??st.on,arms=pull?Math.min(1,pos*2.5):Math.max(0,(pos-.6)*2.5)*(st.on?0:1),k=2.7*arms,kl=Math.max(0,k-.1),kr=Math.min(2,k);
      sp.position.x=-10*pos;arm.position.x=k;low.position.x=kl-9*e;pin.position.x=kr+9*e;back.scale.y=(18-10*pos)/18;
      wind(cs,2.7,.5,8,+(14.5-kl+kr).toFixed(1));cs.position.x=67+kl;wind(rs,7.8,.5,3.5,+(7.6-k).toFixed(1));rs.position.x=62.8+k;
      const air=st.on&&e<.02&&M+C<.5;room.visible=hall.visible=air;hall.visible&&=pull;cloud.opacity=.34*pos;room.scale.y=2+10*pos;room.position.x=50-(2+10*pos)/2;
      at(cover,e,-46,0);ret.position.x=-20*e;at(spool,e,74,0);at(orifice,e,94,0);at(core,e,104,0);at(box,e,140,0);
      at(tube,e,196,0);at(vent,e,206,0);at(coil,e,262,0);at(jacket,e,304,0);at(plug,e,304,0);at(nut,e,316,0);
      for(const o of [core,box,tube,vent])o.position.x+=M;coil.position.x+=M+C;jacket.position.x+=M+C*1.62;plug.position.x+=M+C*1.85;nut.position.x+=M+C*2.05;
      head.position.set(84+140*e+M,34*e+50*h,0);topCap.position.set(84+140*e+M,100*e+50*h,0);tray.position.y=34*e;
      const lift=5.4*u*(1-h);male.position.y=lift;cord.scale.y=1-lift/10.6;cord.position.y=46.5-lift;
      if(solo)g.position.x=-38-138*e;
      const q=st.q,go=st.on&&q>.012,off=!st.on&&q<-.012;
      feed(dt,go?q:0,[[-17,end],[-17,10.6],[-14,9.6],[-11.5,6.2],[-2.5,6.2],[0,8,-3]]);
      out(dt,go||off?q:0,below);
      ex(dt,off?-q:0,[[0,8,-3],[2.5,6.2],[11.5,6.2],[14,9.6],[17,10.6],[17,muf+8]]);
      pil(dt,go?q:0,pull?[[-17,-8,-8.5],[6,-17,-8.5],[10,-17],[52.7,-17],[52.7,0],[61.2,0],[61.8,3],[59.6,7],[49.8,7]]:[[-17,-8,-8.5],[6,-17,-8.5],[10,-17],[46,-17]]);
      bleed(dt,off?-q:0,[[49.8,7],[57.5,7],[59.6,9.1],[63.6,9.1],[69,6.9],[88.6,6.5],[90,2],[91.4,0,1.4],[133,0,1.4]]);
    }};
  }
  function separate(id){
    if(id==='asd')return positioner();
    const root=group(scene);root.scale.setScalar(.001);
    const unit=group(root),extern=group(root),covers=[];
    const fr=id==='fr',avb=id==='booster',u=(fr?unitFR:avb?unitBooster:unitSOV)(unit,extern,true);
    let frame,marks,mounts;
    if(fr){
     frame={center:.018,r:.336,width:.25,shift:-.02,az:-.32,el:.13,exp:1.24,apart:[-.55,.2,1]};
     marks=[[2,5,'Винт'],[66,16,'Пружина'],[2,34,'Мембрана'],[68,42,'Седло'],[2,78,'Фильтр 5 мкм'],[68,82,'Стакан']];
     mounts=(s,o,e)=>[[0,(143-u.depth/2)/1000+.18*e,0],[.017,.062+.038*e,0],[-.026,.031+.022*e,0],[.007,0,0],[-.0135,-.055-.122*e,0],[.029,-.07-.232*e,0]];
    }else if(avb){
     frame={center:.031,r:.225,width:.275,az:-.3,el:.2,shift:.03,exp:.72,apart:[-.45,.24,1]};
     marks=[[2,5,'SIG'],[60,4,'Винт чувств.'],[66,30,'Мембраны'],[2,30,'EXH'],[2,80,'SUP'],[72,76,'OUT']];
     mounts=(s,o,e)=>[[.02,.1+e*.104,0],[.044,.092+e*.136,0],[.036,.052+e*.096,0],[-.055,.0445+e*.034,0],[-.078,-.008,0],[.075,-.008,0]];
    }else{
     frame={center:.016,r:.2,width:.222,az:-.21,el:.16,shift:.03,exp:1.5,apart:[-.4,.26,1]};
     marks=[[2,5,'P · 1'],[27,5,'R · 3'],[47,5,'Штекер'],[60,5,'Клеммы'],[72,90,'Катушка'],[46,90,'Сердечник'],[2,90,'Золотник'],[2,72,'A · 2']];
     mounts=(s,o,e)=>{const v=(x,y,k=0)=>[(x-38-138*e+k*e)/1000,y/1000,0],{h,m,c,u:p}=u.gap,M=64*m;
      return [v(-17,46),v(17,38),[(84-38+M+2*e)/1000,(33+68*e+50*h+5.4*p*(1-h))/1000,.004],[(84-38+M+2*e)/1000,(54+68*e+50*h)/1000,0],v(92+M+54*c,-14,262),v(65+M,-5,104),v(-7,-7,74),v(0,-44)]};
    }
    root.traverse(m=>{if(m.isMesh&&m.material.clippingPlanes&&!m.isInstancedMesh&&!m.material.transparent)covers.push([m,m.material])});
    // Разобранный соленоид занимает больше места: кадр расширяется вслед за узлами.
    const fit=u.gap&&(()=>{const {h,m,c}=u.gap,w=Math.max(0,64*m+112*c-8*(m||c));return {x:w/2000,y:.021*h,r:.05*h,w:w/1000}});
    return {root,extern,covers,units:u.units,fit,groups:{},frame,marks,mounts,turns:{[fr?'fr':avb?'bypass':'manual']:u.handle},live:()=>true,move(s,o,e,dt){
      const r=o.o;
      if(fr){u.update({set:s.sim.cfg.supply.p,flow:r.frFlow,p:r.pSup,load:s.viewID?s.load*.18*CISim.orifice(s.p,0):Math.max(0,r.qB)+Math.max(0,r.qRelay)},e,dt);extern.position.z=e*70}
      else if(avb)u.update({q:r.qB,by:r.qBy??s.qBy,pilot:s.viewID?s.qBy:r.q2-r.ex2,screw:s.bypass??s.sim.cfg.booster?.bypass},e,dt);
      else{
       const a=s.sovSide==='R';
       u.update({on:(a?r.sovR:r.sovP).pass,q:a?r.q1-r.ex1:r.q2-r.ex2,manual:s.manual,pull:s.pull,apart:s.apart},e,dt);
      }
    }};
  }
  // Крышка ASD-5000 с окном ЖКИ (РЭ с. 9): общая для отдельного прибора и панели.
  const LCDX=44,LCDY=12;
  function asdCover(p){
    const f=rounded(191,114,9);f.holes.push(rounded(62,44,4,T.Path,LCDX,LCDY));
    mesh(p,extruded(f,2,5,4),epoxy,0,0,55,'y',true);
    const w=rounded(201,124,13);w.holes.push(rounded(188,110,8,T.Path));mesh(p,extruded(w,16,0),epoxy,0,0,40,'y',true);
    const b=rounded(74,56,7);b.holes.push(rounded(62,44,4,T.Path,0,0));mesh(p,extruded(b,.8,1,2),epoxy,LCDX,LCDY,61,'y',true);
    mesh(p,new T.PlaneGeometry(63,45),lens,LCDX,LCDY,59,'y',true);
    decal(p,42,9,58,-36,62.3,(g,W,H)=>{g.fillStyle='#c9d0d4';g.fillRect(0,0,W,H);g.fillStyle='#17222c';g.fillRect(6,6,W-12,H-12);g.fillStyle='#e8eef2';g.font='700 '+H*.56+'px Arial,sans-serif';g.fillText('ПОЗИЦИОНЕР ASD-5000',W/2,H*.53,W*.9)},{clip:false});
  }
  // Начинка ASD-5000 под крышкой: общая для отдельного прибора и для сборки.
  // Основная плата: клеммы слева (РЭ с. 25), контроллер, модем HART, ЦАП I/P, опторазвязка, разъёмы.
  function asdMain(){
    const mb=MachineKit.board({w:58,h:98,color:'green',seed:3,traces:120,holes:[],name:'Основная плата'}),tx=-21.5,tk={pitch:6,depth:9,z:10,rot:-90,color:0x1f8f58};
    mb.terminal(tx,36,3,tk).terminal(tx,15.5,3,tk).terminal(tx,-5,3,tk).terminal(tx,-22.5,2,tk);
    ['16','15','14'].forEach((s,i)=>mb.text(-14,42-6*i,s,2.6));['13','12','11'].forEach((s,i)=>mb.text(-14,21.5-6*i,s,2.6));
    ['1 +','2 −','3 F'].forEach((s,i)=>mb.text(-13,1-6*i,s,2.6));['4 +','5 −'].forEach((s,i)=>mb.text(-13,-19.5-6*i,s,2.6));
    mb.text(-9.6,36,'LIMIT 2',2.2,'#e9f2ea',90).text(-9.6,15.5,'LIMIT 1',2.2,'#e9f2ea',90).text(-8.8,-5,'INPUT',2.2,'#e9f2ea',90).text(-8.8,-22.5,'OUTPUT',2.2,'#e9f2ea',90)
      .qfp(8,14,{size:12,n:14,label:['MCU','32 бит']}).crystal(8,1.4,{label:'8.000'}).soic(8,-8,{n:16,label:'HART',w:10.4}).soic(-2,39,{n:8,label:'РЕЛЕ 2'}).soic(-2,29.6,{n:8,label:'РЕЛЕ 1'})
      .soic(21,-6,{n:8,label:'ЦАП I/P',rot:90}).soic(-3,-19,{n:8,label:'4–20'}).coil(8,-19,{size:7,label:'470'}).elcap(19.5,-20.5,{r:3.6,h:7,label:'47 µF'}).tant(9,31,{label:'22'}).tant(19,30,{rot:90,label:'10'})
      .header(22.4,13,8,{rot:90,pitch:2,z:7}).plug(-18,-39,3,{wires:[],z:5}).plug(-2,-39,4,{wires:[],z:5}).plug(15,-39,2,{wires:[],z:5})
      .text(-18,-33.6,'MPS',2).text(-2,-33.6,'P SENS',2).text(15,-33.6,'I/P COIL',2).text(17.5,24,'ЖКИ',2).led(20,41,{}).text(20,38,'RUN',1.6)
      .screw(-26,46,{r:1.9}).screw(26,46,{r:1.9}).screw(-26,-46,{r:1.9}).screw(26,-46,{r:1.9});
    [[4,41,0],[4,38,0],[4,30,90],[-2,24,0],[1,24,0],[-4,8,90],[-4,14,90],[18,1.5,0],[14,-14,90],[24,-14,0],[2,-14.4,0],[-4,-27,0],[1,-27,0],[8,-27,0],[13,-27,0],[25,34,90],[14,37,0],[14,41,0]].forEach(([x,y,rot],i)=>i%2?mb.cap(x,y,{rot}):mb.res(x,y,{rot,label:['103','472','101'][i%3]}));
    return mb.build();
  }
  // Плата ЖКИ с кнопками. Возвращает show(задание, положение, ток).
  function asdKeys(p){
    const lb=MachineKit.board({w:76,h:84,color:'green',seed:9,traces:70,name:'Плата ЖКИ'});
    lb.box(LCDX-44,LCDY+2,64,46,2.4,0x20262b).header(-33,-20,8,{rot:90,pitch:2,shroud:false}).soic(-20,-34,{n:16,label:'ЖКИ'}).fill(14);
    [-24,-8,8,24].forEach(x=>lb.button(x,-24,{size:7,cap:2.6}));
    const lg=lb.build();lg.position.set(44,-2,38);p.add(lg);const show=asdScreen(p,47.4);block(p,ink,60,42,2,LCDX,LCDY,46.2,.5);return show;
  }
  // Крышка плат: окно, кнопки ▲ ▼ Mo Ent, надписи клемм. plate и rim — контуры, у сборки углы вырезаны под приливы винтов.
  function asdFace(p,plate,rim){
    const s=new T.Shape();plate.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));
    s.holes.push(rounded(60,42,2,T.Path,LCDX,LCDY));for(const x of [-24,-8,8,24]){const h=new T.Path();h.absarc(44+x,-26,5.4,0,2*pi,true);s.holes.push(h)}
    mesh(p,extruded(s,1.6,.5,1),bakelite,0,0,41.5,'y',true);
    const r=rim?new T.Shape(rim.map(v=>new T.Vector2(...v))):rounded(84,92,5,T.Shape,44,0);r.holes.push(...s.holes);mesh(p,extruded(r,3.4,.8,2),bakelite,0,0,44.4,'y',true);
    for(const x of [-24,-8,8,24])cylinder(p,dim,5,5,44+x,-26,46,'z');
    decal(p,84,92,44,0,48.8,(g,W,H)=>{const X=x=>W*(.5+x/84),Y=y=>H*(.5-y/92);g.strokeStyle=g.fillStyle='#e8eef2';g.font='700 '+H*.045+'px Arial,sans-serif';g.fillText('Mo 5 с — автонастройка',X(6),Y(40));
      g.lineWidth=4;for(const [x,k] of [[-24,1],[-8,-1]]){g.beginPath();g.moveTo(X(x),Y(-15+k*2.6));g.lineTo(X(x-3.2),Y(-15-k*2.6));g.lineTo(X(x+3.2),Y(-15-k*2.6));g.closePath();g.stroke()}
      g.strokeRect(X(4),Y(-12),X(12)-X(4),Y(-18)-Y(-12));g.fillText('Mo',X(8),Y(-15));g.fillText('Ent',X(24),Y(-15))},{clip:false});
    decal(p,40,94,-52,0,43.8,(g,W,H)=>{const Y=y=>H*(.5-y/94);g.fillStyle=g.strokeStyle='#e8eef2';g.font='700 '+H*.032+'px Arial,sans-serif';g.lineWidth=3;
      const put=(l,y0,t)=>{l.forEach((n,i)=>g.fillText(n,W*.12,Y(y0-6*i)));g.save();g.translate(W*.34,Y(y0-3*(l.length-1)));g.rotate(-pi/2);g.fillText(t,0,0);g.restore()};
      put(['16','15','14'],42,'LIMIT 2');put(['13','12','11'],21.5,'LIMIT 1');put(['1 +','2 −','3 F'],1,'INPUT');put(['4 +','5 −'],-19.5,'OUTPUT')},{px:256,clip:false});
  }
  const corners=[[-92,-53],[-92,53],[92,-53],[92,53]];
  // ЖКИ: задание и положение в процентах. Перерисовка только при смене цифр.
  function asdScreen(p,z,still){
    const t=decal(p,52,36,LCDX,LCDY,z,()=>{},{clip:false});t.material.transparent=false;t.material.depthWrite=true;let was='';
    const show=(sp,pv,mA)=>{
      const key=sp+pv+mA;if(key===was)return;was=key;
      const c=t.material.map.image,g=c.getContext('2d'),W=c.width,H=c.height;g.fillStyle='#b7c4a5';g.fillRect(0,0,W,H);g.fillStyle=g.strokeStyle='#182016';
      g.textAlign='left';g.font='600 '+H*.09+'px Arial,sans-serif';g.fillText('ВХОД '+mA+' мА',W*.04,H*.1);g.fillText('ЗАДАНИЕ',W*.04,H*.23);g.fillText('ПОЛОЖЕНИЕ',W*.04,H*.93);
      g.font='700 '+H*.25+'px Arial,sans-serif';g.textAlign='right';g.fillText(sp,W*.62,H*.41);g.fillText(pv,W*.62,H*.71);
      g.font='600 '+H*.12+'px Arial,sans-serif';g.textAlign='left';g.fillText('%',W*.65,H*.45);g.fillText('%',W*.65,H*.75);
      g.lineWidth=3;g.strokeRect(W*.84,H*.12,W*.1,H*.78);g.fillRect(W*.84,H*(.9-.78*clamp01(pv/100)),W*.1,H*.78*clamp01(pv/100));
      g.font='600 '+H*.07+'px Arial,sans-serif';g.textAlign='right';for(let i=0;i<5;i++)g.fillText(String(i*25),W*.82,H*(.88-.19*i));
      t.material.map.needsUpdate=true};
    show('50.0','50.0','12.00');show.screen=t;
    // Без питания экран пустой.
    show.blank=()=>{if(was==='-')return;was='-';const c=t.material.map.image,g=c.getContext('2d');g.fillStyle='#8f9a82';g.fillRect(0,0,c.width,c.height);t.material.map.needsUpdate=true};return show;
  }
  // Позиционер ASD-5000. РЭ MASD-5000: с. 9 (внешний вид), 12 (принцип), 25 (клеммы), 33 (разборка), 34 (16 позиций).
  // Цепь: ток 4…20 мА → основная плата → моментный двигатель и сопло → пилотная мембрана → пилотный клапан → OUT1.
  // Обратная связь: рычаг → вал с магнитом → бесконтактный датчик MPS. Датчики давления — на плате I/P.
  // Условно: ширина платы в разрезе (не закрывает механику), микросхемы и разводка, размеры сёдел, магнит крупнее.
  function positioner(){
    const root=group(scene);root.scale.setScalar(.001);
    const all=group(root,-14,0,0),extern=group(all),housing=group(all),airline=group(all),motor=group(all,-4,16,0),relay=group(all,52,3,0),mps=group(all,-10,-33,0),
      sensor=group(all,11,-31,-8),main=group(all,-60,0,26),links=group(all),block5=group(all),rings=group(all),amScrew=group(all),
      lcdB=group(extern),face=group(extern),lid=group(extern),lidRing=group(extern),lidScrews=group(extern),faceScrews=group(extern),gauges=group(extern),covers=[];
    tag(housing,'Корпус',airline,'Воздушная плита',motor,'Моментный двигатель I/P',relay,'Пилотный клапан',mps,'Датчик положения: механика',links,'Провода',block5,'Блок манометров',rings,'Кольца блока манометров',amScrew,'Винт «Авто / Ручной»',[face,faceScrews],'Крышка плат',[lid,lidScrews,lidRing],'Крышка с окном',gauges,'Манометры');
    // 1 · Корпус, кабельный ввод и заглушка слева, вентиляция снизу
    block(housing,epoxy,198,119,7,0,0,-42,3,true);casting(housing,'asdRim',epoxy);
    for(const [x,y] of [[-86,46],[-86,-46],[-34,46],[-34,-46]])cylinder(housing,metal,2.6,60,x,y,-7,'z');
    mesh(housing,G.lathe([[4,-3],[4,-28],[8,-28],[11,-22],[11,-9],[9,-7],[9,8],[4,8]],28),bakelite,-102,-22,0,'x',true);hex(housing,bakelite,14,6,-105,-22,0,'x',true);
    for(let i=0;i<10;i++){const a=i*pi/5;block(housing,bakelite,12,2,2.4,-118,-22+Math.sin(a)*11,Math.cos(a)*11,.6,true).rotation.x=-a}
    mesh(housing,G.lathe([[0,-9],[10,-9],[14,-3],[14,0],[9,0],[9,11],[0,11]],36),epoxy,-100,22,0,'x',true);
    screwZ(housing,-96,0,42,4,8);
    mesh(housing,G.lathe([[3,-81],[14,-81],[17,-77],[17,-60.6],[6.6,-60.6],[6.6,-52],[3,-52]],32),bakelite,20,0,0,'y',true);
    for(let i=0;i<7;i++)block(housing,ink,1.4,7,.6,11+i*3,-70,16.9-Math.abs(i-3)*.75,.1);
    hose(housing,seal,3.9,[[-88,-22,0],[-110,-22,0],[-134,-22,0],[-144,-27,0],[-148,-38,0]]);
    // 4 · Винт «Авто / Ручной»
    thread(amScrew,bronze,4,45,58);mesh(amScrew,G.lathe([[0,58],[6,58],[6.6,60],[6,63],[0,63]],24),bronze,0,0,0).position.x=0;
    for(const m of amScrew.children)m.position.x=52;block(amScrew,bakelite,8,1,1.4,52,63,0,.2);sign(housing,'А   М',7,52,60.8,20,'#e8eef2').rotation.x=-pi/2;
    // 3 · Воздушная плита с каналами под пилотом и двигателем
    {const s=new T.Shape();[[-32,46],[84,46],[84,-46],[26,-46],[26,-14],[-32,-14]].forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));
     for(const [x,y] of [[-22,38],[78,40],[78,-40]]){const h=new T.Path();h.absarc(x,y,2.6,0,2*pi,true);s.holes.push(h)}
     mesh(airline,extruded(s,8,1,1),inox,0,0,-37);}
    for(const [x,y] of [[34,34],[70,34],[34,-34],[70,-34],[52,-3]]){cylinder(airline,inox,8,8,x,y,-26,'z');cylinder(airline,nbr,5,1,x,y,-21.8,'z',3)}
    block(airline,inox,34,34,6,8,-31,-24,3);for(const [x,y] of [[-28,42],[80,20],[80,-20],[30,-42]])screwZ(airline,x,y,-28,3.6,6);
    // 8 · Моментный двигатель: ярмо, две катушки, магнит, заслонка на пружинной подвеске, сопло
    cylinder(motor,epoxy,25.5,40,0,0,-2,'z',24,true);cylinder(motor,epoxy,24.4,2,0,0,-21,'z',0,true);cylinder(motor,epoxy,24.4,2,0,0,17,'z',0,true);
    for(const a of [.75,2.4,3.9,5.5])screwZ(motor,Math.cos(a)*22,Math.sin(a)*22,18,2.4,3);
    block(motor,dark,32,4,13,-6,-19,0,.6);
    for(const x of [-13,1]){cylinder(motor,dark,3.4,24,x,-7,0);const c=group(motor,x,0,0);coilPack(c,3.6,6.4,-15.5,1,11).material=noCut(winding);
      for(const y of [-16.4,1.9])cylinder(motor,ptfe,6.9,1.6,x,y,0,'y',3.5)}
    block(motor,red,7,5,10,-6,-14.5,0,.5);block(motor,blue,7,5,10,-6,-9.5,0,.5);
    const flapper=live(group(motor,-6,9.5,0));
    block(flapper,bright,40,2.6,9,5,0,0,.6);block(flapper,bronze,3,1.4,5,19.5,-1.9,0,.3);
    block(motor,bronze,1,9,8,-6,14,0,.2);block(motor,metal,14,3,10,-6,19,0,.5);cylinder(motor,bronze,1.8,10,-6,9.5,0,'z');
    mesh(motor,G.lathe([[.9,-9],[3,-9],[3,2],[1.6,5.4],[.9,5.4]],20),bronze,13.5,0,1.6,'y',true);
    port(motor,12,25,-7,1.4,2.7).position.z=1.6;port(motor,-8.4,20.4,0,1.4,2.7,'y',23.4).position.z=1.6;port(motor,22,29,19,1.4,2.7).position.z=1.6;
    block(motor,bakelite,8,6,5,-19,-16,14,.6);
    // 7 · Пилотный клапан
    casting(relay,'pilot',inox);casting(relay,'pilotCover',inox);bolts(relay,26.5,4,2.8,3,0,44.4,'y',pi/4);
    const setPilot=membrane(relay,nbr,27,17,0,1.6,21.4,2.4,1.4),cap=live(group(relay));
    cylinder(cap,metal,16.5,2,0,22.3,0,'y',0,true);cylinder(cap,metal,16.5,2.2,0,18.6,0,'y',0,true);casting(cap,'pilotStem',bright);
    cylinder(cap,bronze,9,2,0,-12.5,0,'y',3.3,true);
    const pop=live(group(relay));
    mesh(pop,G.lathe([[0,-31],[9,-31],[9,-28.6],[2,-28.6],[2,-15.5],[7,-15.5],[7,-13.5],[0,-13.5]],30),bronze);mesh(pop,G.disc(8.4,.9,.2,30,2),seal,0,-28.2,0);
    const spring=mesh(relay,G.spring(7,1,4,13,100),stamped,0,-44,0);
    for(const y of [-36,-16]){port(relay,29.6,50,y,4,7.4);mesh(relay,G.lathe([[7.2,-1],[8.2,0],[7.2,1],[6.4,0]],24),nbr,44,y,0,'x')}
    for(const [x,y] of [[-25,-30],[-25,-2],[25,8]])screwZ(relay,x,y,22,3.2,6);
    // 5 · Блок манометров, 6 · манометры, 16 · кольца
    casting(block5,'asdBlock',epoxy);
    for(const y of [32,-33]){ferrule(block5,146,y,10,4,'x',9);port(block5,140,166,y,4,5.6)}
    hex(block5,metal,9,5,142.5,0,0,'x',true);cylinder(block5,metal,6,10,136,0,0,'x',0,true);
    [['OUT1',32],['OUT2',0],['SUP',-33]].forEach(([s,y])=>sign(block5,s,4.6,134.6,y,12.3,'#f2f5f7'));
    for(const y of [-33,-13])mesh(rings,G.lathe([[8.2,-1],[9.4,0],[8.2,1],[7.4,0]],28),nbr,101,y,0,'x');
    const out=dial(gauges,108,21,35,19,14),sup=dial(gauges,108,-21,35,19,14);
    // 10 · Модуль MPS: вал, кольцевой магнит, датчик Холла на плате, рычаг сзади
    mesh(mps,G.lathe([[6,-44],[20,-44],[20,-38],[14,-37],[14,9],[12.2,9],[12.2,-30],[6,-30]],36),inox,0,0,0,'z',true);
    const axis=live(group(mps));
    cylinder(axis,bright,5,64,0,0,-34,'z');cylinder(axis,metal,8,3,0,0,-4,'z');
    for(const k of [0,1])mesh(axis,extruded(new T.Shape().absarc(0,0,8.6,k*pi,k*pi+pi),4,0),k?blue:red,0,0,-2.4);
    sign(axis,'N',5,0,4,1.8,'#fff',{clip:false});sign(axis,'S',5,0,-4,1.8,'#fff',{clip:false});
    {const L=group(axis,0,0,-62);cylinder(L,bright,9,10,0,0,0,'z');const s=rounded(100,14,6,T.Shape,-44,0);s.holes.push(rounded(66,5,2.4,T.Path,-52,0));mesh(L,extruded(s,2.4,.3,1),bright,0,0,-6);
     cylinder(L,metal,3.4,12,-60,0,-8,'z');bake(L)}
    const hall=MachineKit.board({r:11.8,holes:[[0,0,6]],color:'green',seed:5,traces:20,px:24,name:'Датчик MPS'});
    hall.box(0,8.8,4,2.8,1.1,0x1b1e21,{label:'HALL'}).res(-6.4,6.2,{rot:45}).cap(6.4,6.2,{rot:-45}).res(-8.8,0,{rot:90}).cap(8.8,0,{rot:90}).box(0,-8.8,7,3,2.4,0xf1efe4);
    const hb=hall.build();hb.position.z=6.6;mps.add(hb);
    // 11 · Плата датчиков давления I/P
    const ipb=MachineKit.board({w:15,h:30,color:'blue',seed:11,traces:30,px:24,name:'Плата датчиков I/P'});
    for(const [y,s] of [[10.4,'P OUT1'],[2.6,'P SUP']])ipb.box(-1.6,y,6.6,6.6,2.4,0xc7cdd1,{metal:true,label:s,ink:'#26323a'}).cyl(-3.6,y+2.1,.55,3,0x1a1d20);
    ipb.soic(-1,-5.4,{n:8,label:'АЦП',h:3.2}).res(5.4,9,{rot:90}).cap(5.4,4,{rot:90}).res(5.6,-1,{rot:90}).plug(0,-11.6,4,{pitch:2,z:4});
    sensor.add(ipb.build());
    // 12 · Основная плата: клеммы слева (РЭ с. 25), контроллер, модем HART, ЦАП I/P, опторазвязка, разъёмы
    main.add(asdMain());
    // Провода между узлами: видны в сборе и в разрезе, при разносе фишки отстёгнуты.
    const lead=(m,pts)=>hose(links,m,.62,pts);
    [red,ink,yellow].forEach((m,i)=>lead(m,[[-80.5+i*2.5,-39,36],[-80.5+i*2.5,-44,40],[-50,-47+i,34],[-30,-46+i,22],[-14+i*2,-42.4,10]]));
    [red,ink,green,white].forEach((m,i)=>lead(m,[[-65.7+i*2.5,-39,36],[-65+i*2.5,-46,42],[-40,-49.4+i*.8,30],[-6,-49.5+i*.8,14],[8+i*2,-46,2],[8+i*2,-42.8,0]]));
    [red,blue].forEach((m,i)=>lead(m,[[-46.2+i*2.5,-39,36],[-45+i*2.5,-34,42],[-34,-22+i*2,34],[-26,-6+i*2,22],[-23,i*2,17]]));
    [red,ink,green].forEach((m,i)=>{const y=1-6*i;hose(links,m,.9,[[-88,-22+i-1,0],[-91,-21+i,12],[-91.5,y-7,26],[-91,y-1,31],[-86,y,30.6]])});
    // 14 · Плата ЖКИ с кнопками
    const show=asdKeys(lcdB);
    // 9 · Крышка плат: окно, кнопки ▲ ▼ Mo Ent, надписи клемм; зелёные клеммы остаются открыты слева
    asdFace(face,[[-74,48],[88,48],[88,-40],[78,-48],[-74,-48]]);
    for(const [x,y] of [[-38,44],[-38,-44],[2,45],[2,-45]])screwZ(faceScrews,x,y,44,3.6,16);
    // 2 · Крышка, 13 · кольцо крышки
    asdCover(lid);{const s=rounded(194,115,9);s.holes.push(rounded(189,110,7,T.Path));mesh(lidRing,extruded(s,2,0),nbr,0,0,38.4,'y',true)}
    for(const [x,y] of corners)screwZ(lidScrews,x,y,57,5,20);
    for(const g of [housing,airline,motor,relay,mps,block5,amScrew,face,lid,lidScrews,faceScrews])bake(g);
    const inAir=trail(relay,IN,17,1.2,3.4),outAir=trail(relay,OUT,19,1.2,3.4),
     exh=trail(relay,EX,17,1.1,3),ip=trail(all,SIG,11,.9,2.6);
    root.traverse(m=>{if(m.isMesh&&m.material.clippingPlanes&&!m.isInstancedMesh&&!m.material.transparent)covers.push([m,m.material])});
    const pt=(x,y,z=0)=>[(x-14)/1000,y/1000,z/1000];
    return {root,extern,covers,groups:{},frame:{center:-.006,r:.226,width:.322,az:.12,el:.15,shift:.01,exp:1.2,apart:[-.95,.36,1]},
     marks:[[2,5,(s,o,m)=>m==='solid'?'Крышка':'Двигатель I/P'],[64,5,(s,o,m)=>m==='solid'?'ЖКИ':'Мембрана'],[2,86,(s,o,m)=>m==='solid'?'Ввод кабеля':'Основная плата'],[34,92,(s,o,m)=>m==='solid'?'Вентиляция':'Датчик MPS'],[68,86,(s,o,m)=>m==='solid'?'OUT / SUP':'Пилот']],
     mounts:(s,o,e)=>extern.visible&&!e?[pt(-50,40,62),pt(44,20,62),pt(-124,-24),pt(20,-78,8),pt(152,-33)]:
      [pt(-4,26,-8*e+18*(e>0)),pt(60,24,2*e),pt(-60,-30,26+92*e),pt(-10,-33,-251*e-60*e),pt(70,-30,2*e)],
     live:()=>true,move(s,o,e,dt){
      const q=o.o.qRelay,dir=branch(q),dy=dir*(2.9+1.4*clamp01(Math.abs(q)));
      show(Math.max(0,Math.min(100,(s.cmd-4)/.16)).toFixed(1),(100*o.fraction).toFixed(1),s.cmd.toFixed(2));
      axis.rotation.z=pi/4-o.fraction*pi/2;flapper.rotation.z=-dy*.022;
      setPilot(-dy);cap.position.y=-dy;pop.position.y=-Math.max(dy,0);spring.scale.y=(13-Math.max(dy,0))/13;
      out.rotation.z=2.3-4.6*Math.min(10,o.o.pPos??s.p)/10;sup.rotation.z=2.3-4.6*Math.min(10,o.supply)/10;
      inAir(dt,dir>0?q:0,[[114,-36],[12,-36],[11,-28-dy/2],[4,-28-dy/2],[4,-21.7],[12,-21.7],[12,-16]]);
      outAir(dt,dir?q:0,[[12,-16],[58,-16],[58,29],[114,29]]);
      exh(dt,dir<0?-q:0,[[12,-16],[12,-13.5-dy/2],[0,-13.5-dy/2],[0,2],[-31,2],[-33,-3,6],[-32,-46,6],[-32,-54],[-32,-88]]);
      ip(dt,dir?q:0,[[9.5,24,1.6],[9.5,9,1.6],[19.4,9,1.6],[19.4,35,1.6],[50,35]]);
      links.visible=e<.02;
      housing.position.z=-175*e;at(amScrew,e,0,34,-175);at(block5,e,46,0,-175);at(rings,e,22,0,-175);at(gauges,e,46,0,-129);
      mps.position.z=-251*e;airline.position.z=-82*e;motor.position.z=-8*e;relay.position.z=2*e;sensor.position.z=-8-8*e;
      main.position.z=26+92*e;lcdB.position.z=130*e;face.position.z=158*e;faceScrews.position.z=182*e;lidRing.position.z=202*e;lid.position.z=222*e;lidScrews.position.z=254*e;
     }};
  }

  // БКВ LSB-3060: та же геометрия, что на стенде блока (core/switchbox/body.js), опорная плоскость на y = 0.
  // Привод открывает по часовой стрелке, поэтому dir = −1. Кулачки стоят на углах срабатывания модели сборки: 3°, 87° и 83°.
  function unitLSB(p){
    const u=switchboxBody(p,'lsb3060',{dir:-1,bracket:false,second:false,scale:1}),at={};
    const name=n=>/^(Крышка|Винты|Колпак)/.test(n)?'Крышка БКВ':/^Диск/.test(n)?'Индикатор БКВ':n==='Вал привода'?'Муфта с прорезью':/^(Вал|Кулачок)/.test(n)?'Кулачковый вал БКВ':/^(Датчик|Кронштейн)/.test(n)?'Датчики NAMUR':'Корпус БКВ';
    for(const q of u.parts){tag(q.obj,name(q.name));if(!(job?/^(Клеммник|Провода|Винты)/:/^(Клеммник|Провода)/).test(q.name))bake(q.obj);at[q.name]=q}
    at['Шильд'].obj.userData.section=cut=>{at['Шильд'].obj.visible=!cut};
    const set=[3,87,83],bodies=[1,2,3].map(k=>{const l=[];at['Датчик '+k].obj.traverse(m=>{if(m.isMesh)l.push([m,m.material])});return l});
    // Крышка уходит вверх, затем в сторону: детали не проходят сквозь корпус.
    const S=v=>{v=clamp01(v);return v*v*(3-2*v)},way=(m,e)=>Math.abs(m[1])>25&&m[0]?[m[0]*S((e-.4)/.6),m[1]*S(e/.55),m[2]*S((e-.4)/.6)]:m.map(v=>v*e);
    let broken='';
    return {u,at,set,update(st){
      const deg=st.theta*180/pi,e=st.apart||0;
      for(const q of u.parts){
        const d=way(q.move,e);q.obj.position.set(q.home[0]+d[0],q.home[1]+d[1],q.home[2]+d[2]);
        if(q.spin)q.obj.rotation.y=-(deg-(q.cam==null?0:set[q.cam]+st.shift*180/pi))*pi/180;
      }
      const key=st.sensors.map(x=>+!!x.fault).join('');
      if(key!==broken){broken=key;bodies.forEach((l,i)=>{for(const [m,was] of l)m.material=st.sensors[i].fault?noCut(red):was})}
    }};
  }
  // Оболочка по сечениям вдоль z: rings — [точки против часовой стрелки, z], повтор сечения даёт ребро. Торцы закрыты.
  function loft(p,m,rings,caps=[1,1]){
    const n=rings[0][0].length,P=[],I=[];
    for(const [pts,z] of rings)for(const [x,y] of pts)P.push(x,y,z);
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n;I.push(a,b,b+n,a,b+n,a+n)}
    for(const [k,front] of [[0,0],[rings.length-1,1]]){
      if(!caps[front])continue;
      const o=P.length/3,[pts,z]=rings[k];for(const [x,y] of pts)P.push(x,y,z);P.push(0,0,z);
      for(let j=0;j<n;j++){const q=(j+1)%n;front?I.push(o+j,o+q,o+n):I.push(o+q,o+j,o+n)}
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();
    return mesh(p,g,m,0,0,0,'y',true);
  }
  // Контур корпуса ASD-5000: x от −l до r, y ±h. scoop — выемки радиуса R под винты в точках (±SX, ±SY), иначе скругление q.
  const SX=81.5,SY=43.8;
  function asdOutline(l,r,h,q,scoop=0){
    const out=[],n=10;
    for(const [sx,sy] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
      const w=sx>0?r:l,c=[];
      if(scoop&&w-SX>-scoop){
        const a=-Math.acos(Math.min(1,(w-SX)/scoop)),b=-pi-Math.asin(Math.max(-1,Math.min(1,(h-SY)/scoop)));
        for(let i=0;i<=n;i++){const t=a+(b-a)*i/n;c.push([SX+scoop*Math.cos(t),SY+scoop*Math.sin(t)])}
      }else{const k=scoop?Math.max(.4,Math.min(q,SX-scoop-w)):q;for(let i=0;i<=n;i++){const t=i*pi/2/n;c.push([w-k+k*Math.cos(t),h-k+k*Math.sin(t)])}}
      if(sx*sy<0)c.reverse();
      for(const [x,y] of c)out.push([x*sx,y*sy]);
    }
    return out;
  }
  // Тот же корпус для Наряда: полый, крышка снимается, винты отворачиваются. Состав под крышкой — РЭ MASD-5000, с. 9 и 25.
  // Условно: толщина стенок, глубина посадки плат, прокладка, фланец крышки под головками и шаг резьбы (крупнее настоящего, чтобы ход был виден).
  // Лицевая панель под крышкой: тот же рисунок, что у рабочей панели наряда (asdArt в core/lab/panels.js, по фото прибора).
  // Координаты рисунка 1000 × 620 переведены в миллиметры проёма. ЖКИ рисует show.state({what,value,text,flags,lit}), null — нет питания.
  function asdPanel(g){
    const X=x=>(x-500)*.1687,Y=y=>(310-y)*.148,plum=M.paint({color:0x453841,roughness:.6,clearcoat:.2}),plum2=M.paint({color:0x55474f,roughness:.52,clearcoat:.3}),
      kant=M.paint({color:0xb4bac1,roughness:.42,clearcoat:.4}),orange=M.plastic({color:0xf47a18,roughness:.38}),rim=d=>asdOutline(82-d,83.2-d,45.2-d,6,8.2+d);
    const shape=(l,hole)=>{const s=new T.Shape(l.map(v=>new T.Vector2(...v)));if(hole)s.holes.push(new T.Path(hole.map(v=>new T.Vector2(...v))));return s};
    mesh(g,extruded(shape(rim(1.2),rim(3.1)),6,.5,2),kant,0,0,76);
    // Накладка: слева вырез под колодки, чтобы к винтам подошли щупы.
    const e=rim(3.5),h=Math.max(...e.map(v=>v[1])),k=e.findIndex(v=>v[0]<0),right=e.filter(v=>v[0]>0);right.splice(k,0,[-58.4,h],[-58.4,-26.4],[-70,-26.4],[-70,-h]);
    mesh(g,extruded(shape(right),1.6,.3,1),plum,0,0,79.6);
    const field=(o,l=2.5,c=9)=>{const x1=X(304)-o,x2=76.4+o,y=37.4+o,s=new T.Shape();l+=o;c+=o;s.moveTo(x1+l,-y);s.lineTo(x2-c,-y);s.absarc(x2-c,-y+c,c,-pi/2,0);s.lineTo(x2,y-c);s.absarc(x2-c,y-c,c,0,pi/2);s.lineTo(x1+l,y);s.absarc(x1+l,y-l,l,pi/2,pi);s.lineTo(x1,-y+l);s.absarc(x1+l,-y+l,l,pi,1.5*pi);return s};
    mesh(g,extruded(field(.45),1,.2,1),kant,0,0,81.2);mesh(g,extruded(field(0),1.2,.3,2),plum2,0,0,81.5);
    // ЖКИ в чёрной рамке
    const cx=X(634),cy=Y(252),gw=97,gh=35.4,f=rounded(gw+7,gh+6,2.2);f.holes.push(rounded(gw,gh,.8,T.Path));
    mesh(g,extruded(f,4.4,.6,2),black,cx,cy,82.9);block(g,black,gw+4,gh+3,3,cx,cy,84.4,.1);
    for(const x of [405,557,711,863]){mesh(g,G.lathe([[6.3,0],[7.7,0],[7.7,1.5],[7,2.2],[6.3,1.6]],40),metal,X(x),Y(512),82.9,'z');mesh(g,G.lathe([[0,0],[6.2,0],[6.2,1.8],[5.6,2.9],[3.6,3.9],[0,4.3]],40,{crease:60}),orange,X(x),Y(512),82.9,'z')}
    decal(g,108,74,(X(304)+75)/2,0,83.05,(c,w,h)=>{const px=x=>w*(.5+(X(x)-(X(304)+75)/2)/108),py=y=>h*(.5-Y(y)/74),u=w/108*.1687;c.fillStyle=c.strokeStyle='#f1e9ee';
      c.font='700 '+27*u+'px Arial,sans-serif';c.fillText('Mo · 5 s     AUTO CALIBRATION',px(634),py(84));c.font='700 '+38*u+'px Arial,sans-serif';c.fillText('Mo',px(711),py(438));c.fillText('Ent',px(863),py(438));
      c.lineWidth=4.5*u;c.lineJoin='round';for(const [x,d] of [[405,1],[557,-1]]){c.beginPath();c.moveTo(px(x)-17*u,py(438)+13*u*d);c.lineTo(px(x)+17*u,py(438)+13*u*d);c.lineTo(px(x),py(438)-15*u*d);c.closePath();c.stroke()}},{px:1024,clip:false});
    decal(g,25,84,-45.6,0,81.75,(c,w,h)=>{const px=x=>w*(.5+(x+45.6)/25),py=y=>h*(.5-(y*.88-.46)/84);c.fillStyle='#f0eaed';
      for(const [l,y,t] of [[['16','15','14'],42,'LIMIT 2'],[['13','12','11'],21.5,'LIMIT 1'],[['1 +','2 −','3 F'],1,'INPUT'],[['4 +','5 −'],-19.5,'OUTPUT']]){
       c.textAlign='left';c.font='700 '+h*.052+'px Arial,sans-serif';l.forEach((n,i)=>c.fillText(n,px(-56.4),py(y-6*i)));
       const a=py(y+2.4),b=py(y-6*(l.length-1)-2.4);c.fillRect(px(-44.6),a,w*.012,b-a);c.save();c.translate(px(-40.6),(a+b)/2);c.rotate(-pi/2);c.textAlign='center';c.font='700 '+h*(l.length>2?.036:.03)+'px Arial,sans-serif';c.fillStyle='#d5cbd1';c.fillText(t,0,0);c.restore()}},{px:384,clip:false});
    const t=decal(g,gw,gh,cx,cy,86.6,()=>{},{px:1024,clip:false});t.material.transparent=false;t.material.depthWrite=true;let was;
    const seg=['M5 4H31','M33 7V33','M33 41V67','M5 70H31','M3 41V67','M3 7V33','M5 37H31'].map(d=>new Path2D(d)),on={0:'012345',1:'12',2:'01346',3:'01236',4:'1256',5:'02356',6:'023456',7:'012',8:'0123456',9:'012356','-':'6',' ':''};
    const show=()=>{};
    show.state=o=>{
      const key=JSON.stringify(o);if(key===was)return false;was=key;const c=t.material.map.image,q=c.getContext('2d'),w=c.width,h=c.height,u=h/240;q.setTransform(1,0,0,1,0,0);
      const bg=q.createLinearGradient(0,0,0,h);[['#667971',0],['#9aaa99',.22],['#aab6a5',.6],['#94a493',1]].forEach(v=>bg.addColorStop(v[1],v[0]));q.fillStyle=bg;q.fillRect(0,0,w,h);
      if(o){
       const dark='#14251f',mono='ui-monospace,"DejaVu Sans Mono",Menlo,monospace';q.fillStyle=q.strokeStyle=dark;q.textBaseline='middle';q.textAlign='left';q.font='700 '+22*u+'px '+mono;
       ['DISP','MAN','MON','RUN','AUTO','PARM','TEST','LOCK'].forEach((n,i)=>{q.globalAlpha=o.lit?.includes(n)?1:.11;q.fillText(n,14*u,(22+i*28)*u)});q.globalAlpha=1;
       const x0=112*u,x1=w-16*u;q.textAlign='right';q.font='700 '+30*u+'px '+mono;q.fillText(o.flags||'',x1,20*u);
       q.textAlign='left';q.font='700 '+33*u+'px '+mono;q.fillText(o.what||'PV',x0,118*u);q.textAlign='right';q.fillText('%',x1,118*u);
       const v=String(o.value??'');
       if(/^[-\d. ]+$/.test(v)){const list=[...v].filter(z=>z!=='.');let i=5-list.length,left=x1-34*u-5*66*u;q.lineCap='butt';q.lineWidth=6.4;
        const all=[...' '.repeat(Math.max(0,i)),...v];let n=0;for(const z of all){if(z==='.'){q.beginPath();q.arc(left+n*66*u-6*u,132*u,6.5*u,0,7);q.fill();continue}
         q.save();q.translate(left+n*66*u,34*u);q.scale(1.42*u,1.42*u);q.transform(1,0,-.07,1,3,0);seg.forEach((d,k)=>{q.globalAlpha=(on[z]||'').includes(k)?1:.06;q.stroke(d)});q.restore();n++}}
       else{q.font='700 '+92*u+'px '+mono;q.fillText(v,x1-36*u,88*u)}
       q.fillRect(x0,148*u,x1-x0,2.2*u);q.font='700 '+66*u+'px '+mono;q.fillText(o.text||'',x1,196*u,x1-x0);
      }
      q.fillStyle='rgba(255,255,255,.1)';q.beginPath();q.moveTo(0,0);q.lineTo(w*.5,0);q.lineTo(w*.3,h);q.lineTo(0,h);q.fill();
      t.material.map.needsUpdate=true;return true};
    show.state(null);show.screen=t;return show;
  }
  function asdOpen(g,navy,hull,half,W){
    const hole=(d,z)=>[asdOutline(82-d,83.2-d,45.2-d,6,8.2+d),z];
    loft(g,navy,[...hull,...hull.slice(-1),hole(0,77.5),hole(0,77.5),hole(.8,46),hole(.8,46)]);
    // Прокладка по бурту
    const lip=asdOutline(84.6,84.8,47.3,5,6.6).map(([x,y])=>new T.Vector3(x,y,77.6));const rope=new T.CurvePath();lip.forEach((v,i)=>rope.add(new T.LineCurve3(v,lip[(i+1)%lip.length])));mesh(g,new T.TubeGeometry(rope,420,.75,6,true),nbr);
    const inner=group(g,W[0]-LCDX*.88,W[1]-2.4-LCDY*.88,40),board=asdMain();
    inner.scale.set(.88,.88,1);board.position.set(-60,0,26);inner.add(board);const show=asdPanel(g);
    cylinder(g,bakelite,5.4,5,-81,-22.5,55,'x',3.4);screwZ(g,-71,24,52,3.4,6);
    // Жилы петли от ввода к клеммам 1 +, 2 −, 3 F. Первую при замере тока отсоединяют: loose — куда её отвели, 0…1.
    const root0=[-101,-25,15],path=(i,q=0)=>{const y=1-6*i;return [root0,[-99,-21+i*1.6,19],[-97-q*2,-8-2*i,25+q*3],[-96+q,y-3-q*2,30.4+q*7],[-91-q*3,y+q*4,30.8+q*17],[-83-q*10,y+q*15,30.6+q*24]]};
    const wires=[red,ink,green].map((m,i)=>hose(inner,m,1,path(i)));
    const tip=group(inner);cylinder(tip,metal,.75,6,0,0,0,'x');let was=0;
    const loose=q=>{if(Math.abs(q-was)<1e-3&&tip.userData.set)return;was=q;tip.userData.set=1;const pts=path(0,q).map(v=>new T.Vector3(...v)),c=new T.CatmullRomCurve3(pts);
      wires[0].geometry.dispose();wires[0].geometry=new T.TubeGeometry(c,40,1,8);const e=pts[5],d=c.getTangentAt(1);tip.position.copy(e).addScaledVector(d,2);tip.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),d)};
    loose(0);live(tip);
    // Крышка: полая оболочка, лицевая стенка с окном, фланец под головками винтов.
    const cover=live(group(g)),skin=(k,t)=>{const a=k/16*pi/2,s=Math.sin(a),z=77.4+18.6*s,u=clamp01((z-84)/12),d=1.8+(Math.min(z,84)-77.4)*.07+11*(1-Math.sqrt(1-u*u))+t,l=1.8+27*(1-Math.cos(a))+t;
      return [asdOutline(half-l,half-d,50-d,5+d*.3,7+(d-t)*.35+t),t?77.4+15.6*s:Math.max(z,79.6)]};
    const outer=[],inside=[],foot=z=>[asdOutline(half-1.8,half-1.8,48.2,8),z];
    for(let i=0;i<=16;i++){outer.push(skin(i,0));inside.unshift(skin(i,2.4))}
    loft(cover,navy,[...inside,inside.at(-1),foot(77.6),foot(77.6),foot(79.6),foot(79.6),outer[0],...outer],[0,0]);
    const wall=new T.Shape(outer.at(-1)[0].map(v=>new T.Vector2(...v)));wall.holes.push(rounded(56,36,3,T.Path,...W));mesh(cover,extruded(wall,3,0),navy,0,0,93);
    const frame=rounded(61,38,3);frame.holes.push(rounded(55,35,2.4,T.Path));mesh(cover,extruded(frame,.5,0),ink,W[0],W[1],95.8);
    const screws=[[-SX,SY],[SX,SY],[-SX,-SY],[SX,-SY]].map(([x,y])=>{
      cylinder(g,bakelite,2.3,.3,x,y,77.45,'z');cylinder(cover,bakelite,3.1,.2,x,y,79.65,'z');
      const a=live(group(g,x,y,79.7)),t=group(a);t.rotation.x=pi/2;helix(t,metal,2.2,-14.5,0,2.8);mesh(t,G.lathe([[0,0],[4.6,0],[4.6,2],[2.8,3.7],[0,3.7]],24),metal);
      for(const k of [pi/4,-pi/4])block(a,bakelite,5.6,1.1,.3,0,0,3.7,.05).rotation.z=k;return a});
    // Клеммы в координатах inner: винты 1 +, 2 − и конец отведённой жилы.
    return {g,cover,screws,inner,show,loose,tip,spots:{plus:[-80.3,1,37.3],minus:[-80.3,-5,37.3]}};
  }
  // Позиционер ASD-5000 на приводе. Габариты — РЭ MASD-5000, с. 36: 226 × 100 мм, глубина 96, манометры через 48, штуцеры через 32,
  // ось штуцеров 19,5 от задней плоскости. Форма крышки, выемки под винты и вентиляция — по фотографии изготовителя.
  // z = 0 — задняя плоскость, крышка к +z. Знаков изготовителя нет, OUT2 заглушён.
  function unitPositioner(p){
    const g=group(p),navy=M.paint({color:0x434d56,roughness:.62,clearcoat:.18}),half=87.75;
    const box=(d,z,q=9)=>[asdOutline(half-d,half-d,50-d,q),z];
    const hull=[box(4.5,0,6),box(2.6,.8,7),box(1.9,3),box(1.4,63),box(1.4,63),box(0,65),box(0,71),box(0,71),box(1.3,71.4),box(1.3,72.4),box(0,72.8),box(0,72.8),box(0,76.6),box(.9,77.5)];
    const W=[45.5,12.5],open=job&&asdOpen(g,navy,hull,half,W);
    if(!open)loft(g,navy,hull);
    const front=open?open.cover:g,top=[];
    for(let i=0;i<=16;i++){
      const a=i/16*pi/2,z=77.4+18.6*Math.sin(a),u=clamp01((z-84)/12),d=1.8+(Math.min(z,84)-77.4)*.07+11*(1-Math.sqrt(1-u*u)),l=1.8+27*(1-Math.cos(a));
      top.push([asdOutline(half-l,half-d,50-d,5+d*.3,7+d*.35),z]);
    }
    if(!open){loft(g,navy,top);for(const x of [-SX,SX])for(const y of [-SY,SY])screwZ(g,x,y,77.8,4.6,6)}
    // Окно ЖКИ в рамке, под ним табличка
    const f=rounded(70,47,5);f.holes.push(rounded(61,38,3,T.Path));let show=open?.show;
    mesh(front,extruded(f,1.4,.5,2),navy,W[0],W[1],95.6,'y',true);
    if(!open){block(g,ink,61,38,.6,W[0],W[1],96.1,.1);const lcd=group(g,W[0]-LCDX*.88,W[1]-2.4-LCDY*.88,0);lcd.scale.set(.88,.88,1);show=asdScreen(lcd,96.6)}
    sign(front,'Mo 5 с — автонастройка',3,W[0],W[1]+16.3,96.6,'#e8eef2',{clip:false});
    mesh(front,new T.PlaneGeometry(61,38),lens,W[0],W[1],97.2,'y',true);
    decal(front,35,10.5,46,-27.5,96.2,(q,w,h)=>{q.fillStyle='#e9ecec';q.fillRect(0,0,w,h);q.fillStyle='#1d2b3a';q.font='700 '+h*.52+'px Arial,sans-serif';q.fillText('ASD-5000',w/2,h*.54)},{px:256,clip:false});
    // Сверху — шильд и винт «Авто / Ручной», слева — ввод, заглушка и заземление
    label(g,['ПОЗИЦИОНЕР ASD-5000','4–20 мА · HART','Питание 1,4–7 бар'],84,42,0,48.9,40,{head:'#30424f',clip:false}).rotation.x=-pi/2;
    cylinder(g,bronze,5.5,2,-12,49,9);block(g,bakelite,7,.5,1.4,-12,50.1,9,.1);
    mesh(g,G.lathe([[0,-2],[14,-2],[14,3],[12.6,5],[7,5],[7,3.4],[0,3.4]],40),navy,-86.4,22.5,52,'-x');
    mesh(g,G.lathe([[0,-2],[14,-2],[14,3],[12.6,4],[0,4]],40),navy,-86.4,-22.5,52,'-x');
    hex(g,bakelite,13,7,-93.5,-22.5,52,'x');mesh(g,G.lathe([[4,0],[12,0],[12,12],[8.5,19],[4,19]],28),bakelite,-97,-22.5,52,'-x');
    hex(g,metal,4.5,4,-88,0,24,'x');
    // Вентиляция снизу: полукруглая чёрная крышка на двух винтах
    {const v=new T.Shape();v.moveTo(-17,0);v.lineTo(17,0);v.lineTo(17,7);v.absarc(0,7,17,0,pi,false);v.closePath();
     const c=mesh(g,extruded(v,8,.8,2),bakelite,34,-48.4,1.5);c.rotation.x=pi/2;
     for(const x of [-12,12])cylinder(g,metal,2.6,1.2,34+x,-57.6,8,'y');block(g,ink,4,1,9,48,-57.4,17,.2)}
    // Блок манометров: фланец у корпуса, три штуцера 1/4″, два прилива под манометры
    block(g,navy,28,97,29,97,0,16.5,4);for(const y of [-16,16])block(g,navy,16,12,20,114,y,17,3);
    for(const [n,y] of [['OUT1',32],['OUT2',0],['SUP',-32]]){
      mesh(g,G.lathe([[6.6,-3],[12.6,-3],[13,-2],[13,22],[12,24],[7.6,24],[6.6,23]],40),navy,109.4,y,19.5,'x');
      const cut=[];for(let i=0;i<8;i++)cut.push([5.7,i*1.4],[6.6,i*1.4+.7]);mesh(g,G.lathe([...cut,[6.7,11],[6.7,0]],28,{crease:20}),metal,122,y,19.5,'x');cylinder(g,ink,6.6,1,118,y,19.5,'x');
      block(g,navy,8,20,4,126,y,32.2,1);sign(g,n,6,126,y,34.4,'#dfe6ea',{clip:false}).rotation.z=pi/2;
    }
    hex(g,metal,7.5,5,135,0,19.5,'x');
    for(const y of [-44,44])screwZ(g,95,y,31.5,3.4,6);
    const needle=[24,-24].map(y=>{
      mesh(g,G.lathe([[0,28],[11,28],[9,33],[8.4,38],[0,38]],32),navy,111.6,y,0,'z');
      mesh(g,G.lathe([[0,37.5],[17.5,37.5],[19.6,39],[19.8,56],[0,56]],48),bright,111.6,y,0,'z');return dial(g,111.6,y,59,20.8,3)});
    bake(g);
    return {...open,update(st){
      needle[0].rotation.z=2.3-4.6*clamp01(st.out/10);needle[1].rotation.z=2.3-4.6*clamp01(st.sup/10);
      show((100*st.sp).toFixed(1),(100*st.x).toFixed(1),st.mA.toFixed(2));
    }};
  }
  // ---------- 31-XZV-700: шаровой кран 6″ ANSI 300 + реечный привод + обвязка ----------
  function buildEsd(only=false){
    const root=group(scene);root.scale.setScalar(.001);
    const base=group(root),drive=group(root),head=group(root),capL=group(head),capR=group(head),
      top=group(root),detail=group(root),extern=group(detail),panel=group(extern),wires=group(panel);
    const groups={valve:base,shaft:drive,act:head,bkv:top};
    tag(base,'Корпус крана',drive,'Кронштейн и муфта',head,'Корпус привода',capL,'Крышка пружин левая',capR,'Крышка пружин правая',top,'Кронштейн NAMUR',extern,'Рычаг и тяга позиционера',panel,'Панель и трубки',wires,'Кабели и лоток');
    const Y=470;                       // ось привода
    // Трубопровод и ответные фланцы
    for(const k of [-1,1]){
      const first=base.children.length;
      const tail=casting(base,'ballTail',cast);tail.scale.x=k;tail.userData.pull=k;
      bolts(base,135,12,9.5,124,203*k,0,'x',pi/12);
      for(const x of [141,265])bolts(base,135,12,16,20,x*k,0,'x',pi/12);
      for(const m of base.children.slice(first))if(Math.abs(m.position.x)>201)m.userData.pull=k;
    }
    // Корпус крана, разъём корпус — переходник, горловина, нижняя цапфа
    casting(base,'ball',body);
    bolts(base,181,10,11,64,-112,0,'x',pi/10);
    
    cylinder(base,body,130,22,0,262,0,'y',27,true);
    bolts(base,108,8,9,40,0,268,'y',pi/8);
    
    cylinder(base,body,92,18,0,-238,0,'y',0,true);
    bolts(base,76,6,7,26,0,-240,'y',pi/6);
    mesh(base,G.tube(40,25,40,32),graphite,0,222,0);
    const inscription=group(base);
    plate(inscription,'31-XZV-700',112,26,0,-14,178.2,true);
    plate(inscription,'6″ ANSI 300 · LCC',112,18,0,-42,174.5,true);
    // Шар SS316 с проходом Ø152, сёдла, шток
    const ball=group(base);tag(ball,'Шар со штоком');
    const arc=[];for(let i=0;i<=24;i++){const y=-103+206*i/24;arc.push([Math.sqrt(128*128-y*y),y])}
    // Шар всегда целый: сечение вскрывает только корпус, поэтому поворот виден на всей сфере.
    // Фаска прохода и риска по экватору показывают, куда смотрит отверстие.
    const sphereMat=M.stainless({roughness:.36,color:[.74,.77,.80],metalness:.62,clearcoat:.5,clearcoatRoughness:.18}),bore=M.steel({roughness:.5,color:[.40,.44,.48]});
    const profile=arc.slice(1,-1);
    mesh(ball,G.lathe([[79,-100.6],...profile.filter(([,y])=>Math.abs(y)<100.6),[79,100.6],[76.2,102],[76.2,-102]],96),sphereMat,0,0,0,'x');
    mesh(ball,G.tube(76.6,75.6,202,96),bore,0,0,0,'x');
    for(const k of [-1,1])mesh(ball,G.lathe([[75.6,98.8*k],[79.4,100.7*k],[78.4,102.4*k],[75.6,101.6*k]],96),polish,0,0,0,'x');
    cylinder(ball,sphereMat,26,20,0,-129,0);
    // Проход за стенкой шара: контур и поток видны на разрезе и рентгене как прозрачный слой.
    const veil=(color,opacity)=>unseen(new T.MeshBasicMaterial({color,transparent:true,opacity,depthTest:false,depthWrite:false,toneMapped:false}));
    const channel=mesh(ball,new T.CylinderGeometry(76,76,204,48,1,true),veil(0x2fd6c4,.10),0,0,0,'x');
    const rims=[-1,1].map(k=>{const a=new T.Mesh(new T.TorusGeometry(76,1.1,6,72),veil(0x9ffff0,.55));a.rotation.y=pi/2;a.position.x=101*k;ball.add(a);return a});
    root.userData.ghosts=[channel,...rims];
    block(ball,polish,34,26,60,0,118,0,3);
    cylinder(ball,bright,24,200,0,198,0);
    block(ball,bright,30,14,36,0,293,0,3);
    const seats=[-1,1].map(k=>{const g=group(base);g.userData.k=k;tag(g,'Сёдла');mesh(g,G.tube(112,80,15,48),bright,109.5*k,0,0,'x',true);mesh(g,G.tube(92,80,3,48),ptfe,100.5*k,0,0,'x',true);return g});
    // Кронштейн и муфта
    for(const k of [-1,1])block(drive,metal,14,34,170,92*k,290,0,3,true);
    for(const y of [280,306])cylinder(drive,metal,120,14,0,y,0,'y',34,true);
    const coupling=group(drive);block(coupling,dark,64,22,64,0,293,0,6);
    // Реечный привод: корпус, удлинённые синие крышки с пружинами
    casting(head,'rack',alu,0,Y);
    for(const a of [pi/4,3*pi/4,5*pi/4,7*pi/4])block(head,alu,560,12,12,0,Y+Math.sin(a)*138,Math.cos(a)*138,3,true);
    port(head,Y-184,Y-157,0,10,17,'y',-140);
    const inlet=trail(head,0x79ccff,7,3,7);
    let prevX=.5;
    for(const [cap,k] of [[capL,-1],[capR,1]]){
      cylinder(cap,blue,152,14,307*k,Y,0,'x',124,true);
      cylinder(cap,blue,146,406,517*k,Y,0,'x',124,true);
      cylinder(cap,blue,150,26,733*k,Y,0,'x',0,true);
      bolts(cap,128,8,7,14,750*k,Y,'x');
      bolts(cap,135,8,6,26,306*k,Y,'x',pi/8);
      const sign=group(cap,560*k,Y+118,96);sign.rotation.x=-.68;
      plate(sign,'CAUTION',92,22,0,0,0,true,['#f0b400','#1a1a1a']);
    }
    const chamber=mesh(head,G.disc(118,1,0,40),air(),0,Y,0,'x',true);
    const pistons=[],springs=[],racks=[];
    for(const k of [-1,1]){
      const pg=group(head);tag(pg,'Поршни с рейками');cylinder(pg,alu,121,46,0,Y,0,'x');cylinder(pg,seal,122,6,0,Y,0,'x');
      cylinder(pg,dark,44,12,30*k,Y,0,'x');pistons.push(pg);
      const rk=group(pg);block(rk,metal,300,40,26,-150*k,Y,80*-k,3);
      for(let i=0;i<14;i++)block(rk,metal,9,40,10,(-290+i*20)*k,Y,64*-k,1);
      racks.push(rk);
      for(const [R,w,n] of [[95,11,7],[58,8,9]]){const sp=mesh(head,G.spring(R,w,n,521,520),gold,0,Y,0,k>0?'x':'-x');springs.push([sp,k])}
    }
    const shaft=group(head,0,Y,0);tag(shaft,'Шестерня с валом');
    cylinder(shaft,metal,56,70,0,0,0);
    for(let i=0;i<18;i++){const g=group(shaft);g.rotation.y=i*pi/9;block(g,metal,10,70,12,0,0,60,1.5)}
    cylinder(shaft,bright,22,340,0,20,0);
    if(!only)cylinder(shaft,bright,14,10,0,194,0);
    const gas=processStream(base,'ball');
    const inside=new T.InstancedMesh(gas.flow.mesh.geometry,veil(0x7dfff0,.5),gas.flow.mesh.count);
    inside.instanceMatrix=gas.flow.mesh.instanceMatrix;inside.frustumCulled=false;inside.userData.flow=true;inside.renderOrder=3;base.add(inside);
    // Повторно рисуются только метки внутри сферы, остальные и так на виду.
    inside.material.onBeforeCompile=sh=>{sh.vertexShader='varying vec3 vIn;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vIn=(instanceMatrix*vec4(transformed,1.)).xyz;');sh.fragmentShader='varying vec3 vIn;\n'+sh.fragmentShader.replace('void main() {','void main() {\n if(length(vIn)>126.)discard;')};
    root.userData.ghosts.push(inside);
    function actuate(x,e,dt,pa){
      const th=x*pi/2,d=60*th;
      inscription.visible=extern.visible;
      // Разбор: патрубки в стороны, шар со штоком и сёдлами вперёд из корпуса.
      for(const m of base.children)if(m.userData.pull){m.userData.x0??=m.position.x;m.position.x=m.userData.x0+m.userData.pull*150*e}
      ball.position.z=430*e;for(const g of seats)g.position.set(g.userData.k*75*e,0,430*e);
      ball.rotation.y=pi/2-th;coupling.rotation.y=shaft.rotation.y=-th;
      pistons[0].position.x=-(d+176);pistons[1].position.x=d+176;
      for(const [sp,k] of springs){sp.position.x=(199+d)*k;sp.scale.y=(521-d)/521}
      chamber.scale.y=2*(153+d);chamber.material.opacity=.04+.32*clamp01(pa/5);
      const q=(x-prevX)/Math.max(.001,dt);prevX=x;
      inlet(dt,e?0:q,[[-140,Y-182],[-140,Y-47]]);
      gas(dt,x,e);inside.userData.on=gas.flow.mesh.visible;drive.position.y=e*60;head.position.y=e*150;capL.position.x=-e*170;capR.position.x=e*170;
    }
    if(only){
      (function(){const cap=cylinder(head,blue,44,12,0,Y+163,0,'y',23,true);
       cylinder(shaft,dark,27,22,0,180,0);block(shaft,gold,48,5,8,0,192,0,2)})();
      const covers=[];
      root.traverse(a=>{if(a.isMesh && a.material.clippingPlanes && !a.isInstancedMesh && !a.material.transparent)covers.push([a,a.material])});
      return {root,extern,covers,groups,live:()=>true,frame:{center:.203,r:1.16,width:1.69,az:-.42,el:.19},
       marks:[[3,5,'Поршни'],[68,5,'Пружины'],[6,84,'Шар'],[72,81,'Муфта']],
       mounts:(s,o,e)=>[[-.176-.094*s.x,.47+e*.15,0],[.5+e*.17,.47+e*.15,0],[0,0,0],[0,.293+e*.06,0]],
       move:(s,o,e,dt)=>actuate(s.x,e,dt,4.5*s.x)};
    }
    // Кронштейн NAMUR, БКВ, рычаг обратной связи, позиционер. Язычок вала БКВ сидит в прорези муфты привода.
    for(const k of [-1,1])block(top,metal,12,70,150,100*k,Y+192,0,3,true);
    {const s=rounded(500,170,3,T.Shape,130,0);s.holes.push(rounded(44,44,21.9,T.Path));mesh(top,extruded(s,9,.5),metal,0,Y+227.5,0,'y',true).rotation.x=-pi/2}
    const lsbG=group(top,0,Y+237,0),lsb=unitLSB(lsbG);
    for(const x of [-17.7,17.7])for(const z of [-17.7,17.7]){hex(top,metal,5,4,x,Y+225,z);cylinder(top,metal,3,14,x,Y+232,z)}
    // Рычаг на валу ходит ±45° от среднего, тяга с шаровыми наконечниками поворачивает рычаг за задней стенкой позиционера.
    const AR=110,LV=110,LINK=260,LX=260,LY=Y+293,LZ=-112;
    const arm=group(top,0,Y+195,0);block(arm,metal,15,7,AR-14,0,0,-AR/2-7,2);cylinder(arm,metal,20,7,0,0,0);cylinder(arm,bright,5,12,0,0,-AR);
    const posG=group(extern,272,Y+305,-95),pos=unitPositioner(posG);
    block(extern,metal,150,130,4,262,Y+292,-97.2,2);block(extern,metal,150,5,34,262,Y+239.6,-82,1);
    for(const x of [195,330])hex(extern,metal,6,5,x,Y+244,-80);
    const crank=group(extern,LX,LY,LZ);block(crank,bright,14,LV,3,0,-LV/2,0,1);cylinder(crank,bright,10,8,0,0,0,'z');cylinder(crank,bright,5,14,0,-LV,0,'z');cylinder(extern,metal,5,22,LX,LY,-101,'z');
    const link=rod(extern,bright,3.4),ballA=mesh(extern,new T.SphereGeometry(7.5,24,16),metal),ballB=mesh(extern,new T.SphereGeometry(7.5,24,16),metal),pA=new T.Vector3(),pB=new T.Vector3();
    let lean=0;
    // Угол рычага позиционера: длина тяги постоянна.
    function linkage(th){
      const f=th-pi/4;arm.rotation.y=-f;pA.set(AR*Math.sin(f),Y+195,-AR*Math.cos(f));
      const miss=t=>pB.set(LX+LV*Math.sin(t),LY-LV*Math.cos(t),LZ).distanceTo(pA)-LINK;
      for(let i=0;i<8;i++){const m=miss(lean),k=(miss(lean+1e-3)-m)/1e-3;if(Math.abs(m)<1e-4)break;lean-=m/k}
      miss(lean);crank.rotation.z=lean;stretch(link,pA,pB);ballA.position.copy(pA);ballB.position.copy(pB);
    }
    // Панель пневматики
    // Ось всех штуцеров панели лежит в одной плоскости z = Z: между приборами трубки идут по прямой.
    const Z=228;
    block(panel,bright,760,210,6,-180,215,168,3);
    for(const x of [-50,50])block(panel,bright,40,11,78,x,293,127,2);
    const frG=group(panel,-470,215,Z),boG=group(panel,-250,236,Z),spG=group(panel,-45,205,Z),srG=group(panel,110,205,Z);
    spG.rotation.y=srG.rotation.y=pi;
    const fr=unitFR(frG,frG),bo=unitBooster(boG,boG),sovP=unitSOV(spG,spG),sovR=unitSOV(srG,srG);
    const teeG=group(panel,-390,228,Z);block(teeG,bright,26,26,26,0,0,0,3);cylinder(teeG,bright,8,18,0,18,0);
    block(panel,metal,40,30,22,-470,215,181,1.5);block(panel,metal,40,22,8,-250,281,173,1.5);
    for(const x of [-45,110])block(panel,metal,26,56,36,x,215,187,1.5);
    // Вентиль воздуха КИП перед ФР: четверть оборота, ручка вдоль трубы — открыт.
    const tapG=group(panel,-630,199,Z),lever=group(tapG);
    hex(tapG,brass,13,34,0,0,0,'x');cylinder(tapG,bright,11,14,0,0,0);for(const k of [-1,1])hex(tapG,brass,11,12,k*20,0,0,'x');
    cylinder(tapG,brass,6,12,0,15,0);cylinder(lever,metal,4,8,0,23,0);block(lever,yellow,64,3.4,11,-25,26,0,1.4);cylinder(lever,metal,5,4,0,29,0);
    tag(frG,'Фильтр-редуктор',boG,'Бустер',spG,'SOV ПАЗ',srG,'SOV РСУ',posG,'Позиционер',teeG,'Тройник',tapG,'Вентиль воздуха КИП');
    for(const g of [frG,boG,spG,srG,posG,tapG])g.userData.whole=true;
    Object.assign(groups,{fr:frG,booster:boG,sovP:spG,sovR:srG,tee:teeG,pos:posG});
    const T6=(pts,ends)=>pipe(panel,bright,5,pts,{R:18,ends});
    const tubes={
      supply:T6([[-760,199,Z],[-523,199,Z]]),
      frTee:T6([[-417,228,Z],[-403,228,Z]],[0,0]),
      teeBoost:T6([[-377,228,Z],[-317,228,Z]],[1,0]),
      teePos:T6([[-390,255,Z],[-390,378,Z],[438,378,Z],[438,743,Z],[438,743,-75.5],[407,743,-75.5]]),
      posSov:T6([[407,807,-75.5],[462,807,-75.5],[462,807,Z],[462,188,Z],[153,188,Z]],[1,0]),
      sovSov:T6([[67,205,Z],[41,205,Z],[24,188,Z],[-2,188,Z]],[0,0]),
      sovBoost:T6([[-88,205,Z],[-113,205,Z],[-113,357,Z],[-250,357,Z],[-250,325,Z]],[0,1]),
      boostAct:T6([[-183,228,Z],[-140,228,Z],[-140,228,0],[-140,286,0]],[0,1])
    };
    // Проход линии привода через панель и опоры длинных участков.
    for(const z of [161,175])hex(panel,metal,10,8,-140,228,z,'z');
    for(const x of [-330,35]){block(panel,metal,18,84,4,x,345,173,1);saddle(panel,x,378,Z,18,173)}
    block(panel,metal,18,66,4,-712,176,173,1);saddle(panel,-712,199,Z,18,173);
    block(panel,dim,46,14,16,450,Y,Z,2);cylinder(panel,metal,2.6,3,450,Y,Z+8,'z');
    const band=group(capR);mesh(band,G.tube(148.4,146,24,64),metal,450,Y,0,'x');block(band,metal,20,10,75,450,Y,184,1);
    // Кабели: SOV — из вводов назад к панели и вниз, БКВ и позиционер — спереди вертикально; все четыре ложатся в лоток и уходят влево.
    const W=181,C=(pts,R=30)=>pipe(wires,seal,6,pts,{R,ends:[0,0]});
    const leads=[C([[12,238,Z],[12,210,Z],[12,210,W],[12,141,W],[-760,141,W]]),
      C([[167,238,Z],[167,210,Z],[167,210,W],[167,128,W],[-760,128,W]])];
    // Для Наряда оба верхних кабеля проложены левее: спереди они закрывали бы винты и съём крышки позиционера.
    const cx=job?[150,188]:[200,222];
    if(job){C([[122,Y+262,41],[150,Y+262,41],[150,Y+262,W],[150,115,W],[-760,115,W]],26);C([[158,Y+282.5,-43],[136,Y+282.5,-43],[136,Y+243.5,-43],[136,Y+243.5,104],[188,Y+243.5,104],[188,Y+243.5,W],[188,102,W],[-760,102,W]],19)}
    else C([[122,Y+262,41],[200,Y+262,41],[200,Y+262,W],[200,115,W],[-760,115,W]],48);
    // Петля 4–20 мА позиционера: из ввода вперёд, рядом с кабелем БКВ вниз и в тот же лоток.
    if(!job)C([[158,Y+282.5,-43],[136,Y+282.5,-43],[136,Y+282.5,66],[222,Y+282.5,66],[222,Y+282.5,W],[222,102,W],[-760,102,W]],22);
    block(wires,metal,945,63,3,-287.5,121.5,172.5,.6);for(const [x1,x2,y] of [[-760,185,91.5],[-760,-14,152],[38,141,152]])block(wires,metal,x2-x1,2,16,(x1+x2)/2,y,180,.6);
    for(let x=-720;x<0;x+=120)block(wires,dim,7,55,2.4,x,121.5,188.2,.8);
    {const x=(cx[0]+cx[1])/2,w=cx[1]-cx[0];block(wires,metal,w+18,10,34,x,Y,157,1);block(wires,dim,w+24,12,16,x,Y,W,2)}
    const flows={};for(const k in tubes)flows[k]=airStream(panel,tubes[k],k==='teePos'||k==='posSov'?14:7,k.length);
    const vents={
      booster:puffs(panel,[-308,281,Z],[-1,.3,.1],{size:12,reach:90,ref:6}),
      sovP:puffs(panel,[4,222,Z],[1,.3,1],{size:8}),
      sovR:puffs(panel,[159,222,Z],[1,.3,1],{size:8}),
      pos:puffs(extern,[306,Y+244,-80],[0,-1,.2],{size:7}),
      leak:puffs(head,[-200,Y+120,110],[0,.6,1],{size:9,ref:.3})
    };
    let settle=0;
    function move(s,o,e,dt){
      const r=o.o,th=o.fraction*pi/2;
      actuate(o.fraction,e,dt,r.pAct);
      lsb.update({theta:th,shift:s.sim.cfg.bkv.camShiftDeg*pi/180,sensors:r.sensors,apart:e*.6});
      linkage(th);link.visible=ballA.visible=ballB.visible=e<.02;
      fr.update({set:s.sim.cfg.supply.p,flow:r.frFlow/8,p:r.pSup},0,dt);
      bo.update({q:r.qB,by:r.qBy,pilot:r.q2-r.ex2,screw:s.sim.cfg.booster.bypass},0,dt);
      band.visible=extern.visible;lever.rotation.y=(1-(s.own?.air??1))*pi/2;
      sovP.update({on:r.sovP.pass,q:r.q2-r.ex2},0,dt);sovR.update({on:r.sovR.pass,q:r.q1-r.ex1},0,dt);
      pos.update({sup:r.pSupPos,out:r.pPos,sp:clamp01((r.i-4)/16),x:o.fraction,mA:r.i});
      const use=Math.max(0,r.qRelay)+Math.max(0,r.qB);
      flows.supply.update(dt,use,6);flows.frTee.update(dt,use,6);
      flows.teeBoost.update(dt,Math.max(0,r.qB),6);flows.teePos.update(dt,Math.max(0,r.qRelay));
      flows.posSov.update(dt,r.q1);flows.sovSov.update(dt,r.q2-r.ex1);
      flows.sovBoost.update(dt,r.q2-r.ex2);flows.boostAct.update(dt,r.qB+r.qBy,6);
      vents.booster.update(dt,-r.qB);vents.sovP.update(dt,r.ex2);vents.sovR.update(dt,r.ex1);
      vents.pos.update(dt,-r.qRelay);vents.leak.update(dt,-r.qLeak);

      const busy=r.flowRel>.01||Math.abs(r.qB)>.2||r.ex1>.2||r.ex2>.2||r.qRelay< -.2||r.q1>.2||r.qLeak< -.05;
      settle=busy?6:Math.max(0,settle-dt);
      // разнесение: привод вверх, крышки в стороны, верх и обвязка дальше
      drive.position.y=e*60;head.position.y=e*150;capL.position.x=-e*170;capR.position.x=e*170;
      top.position.y=e*300;detail.position.y=e*60;panel.position.z=e*170;
    }
    const covers=[];
    root.traverse(a=>{if(a.isMesh && a.material.clippingPlanes && a.material!==lens && !a.isInstancedMesh && !a.material.transparent)covers.push([a,a.material])});
    return {root,move,extern,covers,groups,live:()=>settle>0,turns:{air:lever,fr:fr.handle,bypass:bo.handle},
      bits:{base,drive,head,capL,capR,top,extern,panel,wires,inner:[ball,...seats,...pistons,...springs.map(v=>v[0]),chamber],shaft,coupling,arm,crank,rod:[link,ballA,ballB],leads,tubes,tapG,lever,frG,boG,spG,srG,posG,lsbG,sovP,sovR,pos,lsb,fr,bo,linkage,flows,vents},
      frame:{center:.275,r:1.52,az:-.62,el:.24},
      marks:[[2,10,'Реечный привод'],[64,6,(s,o)=>'БКВ · '+o.o.sensors.map(x=>x.fault?'обрыв':(x.i.toFixed(1)).replace('.',',')).join(' / ')+' мА'],[3,84,'Шаровой кран 6″'],[66,80,'Бустер']],
      mounts:(s,o,e)=>[[-.52,Y/1000+.15*e,.1],[0,(Y+340)/1000+.3*e,0],[0,0,0],extern.visible?[-.25,.25+.06*e,.22+.17*e]:[0,.2,0]]};
  }
  // ---------- отдельный показ узла ----------
  function unitAngle(p,ext){
    casting(p,'angle',bright);
    for(const k of [-1,1])ferrule(p,k*74,0,23,13,'x',22);
    const tg=group(p);tg.rotation.z=43*pi/180;tag(p,'Корпус клапана',tg,'Пневмопривод',ext,'Шильдик');
    port(tg,53,155,0,6,14,'y');ferrule(tg,0,75,18,6,'y',12);
    mesh(tg,G.lathe([[6,155],[36,155],[41,161],[41,236],[35,244],[5,244],[5,236],[37,232],[37,164],[6,164]]),bright,0,0,0,'y',true);
    port(tg,244,268,0,5,9,'y');ferrule(tg,0,254,12,5,'y');
    const tag=plate(ext,'2-NO · PS 16',60,13,-118,152,42,true);tag.rotation.z=tg.rotation.z;
    const mov=group(tg);tag(mov,'Поршень с тарелкой');
    cylinder(mov,alu,36,12,0,215,0);cylinder(mov,seal,37,4,0,215,0);
    cylinder(mov,bright,4.5,205,0,112.5,0);cylinder(mov,metal,15,7,0,17,0);cylinder(mov,ptfe,13,2,0,13,0);
    const spring=mesh(tg,G.spring(26,3,5,45,150),copper,0,164,0);
    const pilot=mesh(tg,G.disc(36,1,0,32),air(),0,228,0,'y',true);
    const gas=trail(p,OUT,27,1.3,3.6),airline=trail(tg,IN,6,1.2,3);
    return {tg,update(A,e,dt,sup){
      const d=-12*(1-A.x);mov.position.y=d;spring.scale.y=(45+d)/45;
      const top=221+d;pilot.position.y=(top+232)/2;pilot.scale.y=232-top;
      pilot.material.opacity=.06+.5*clamp01(A.p/6);
      const h=6*A.x,rot=(x,y)=>[x*.73135-y*.682,x*.682+y*.73135];
      gas(dt,A.x,[[-154,0],[-25,0],rot(-19,h),rot(-6,h),rot(-6,-12),[18,-9],[29,0],[154,0]],clamp01(A.x*3));
      airline(dt,(A.pilot?sup:0)-A.p,[[0,267],[0,top+5]]);
    }};
  }

  function buildPart(id){
    const root=group(scene);root.scale.setScalar(.001);
    const unit=group(root),extern=group(root);
    let u,frame,marks,mounts,move,live=()=>false;
    if(id==='lsb'){
      u=unitLSB(unit);
      move=(s,o,e)=>u.update({theta:o.fraction*pi/2,shift:s.sim.cfg.bkv.camShiftDeg*pi/180,sensors:o.o.sensors,apart:e});
      const mA=(k,t)=>(s,o)=>{const x=o.o.sensors[k];return t+' · '+(x.fault?'обрыв 0':x.i.toFixed(1).replace('.',','))+' мА'};
      frame={center:.05,r:.25,width:.2,az:-.42,el:.32,exp:.75};
      marks=[[3,74,mA(0,'ЗАКР')],[3,44,mA(1,'ОТКР')],[3,14,mA(2,'№3 PST')],[64,6,(s,o)=>'Индикатор · '+(o.fraction>.99?'ОТКР':o.fraction<.01?'ЗАКР':'ход')]];
      mounts=(s,o,e)=>[[.018,.025+.09*e,0],[.018,.041+.096*e,0],[.018,.057+.102*e,0],[.15*e,.115+.072*e,.02]];
    }else{
      u=unitAngle(unit,extern);
      for(const k of [-1,1])cylinder(root,cast,17,70,121*k,0,0,'x',13,true);
      let settle=0;
      move=(s,o,e,dt)=>{const A=s.angle;u.update(A,e,dt,o.supply);settle=A.x>.01||Math.abs(A.p-(A.pilot?o.supply:0))>.01?4:Math.max(0,settle-dt)};
      live=()=>settle>0;
      frame={center:.05,r:.56,az:-.35,el:.2};
      marks=[[46,6,(s)=>'Пилот '+s.angle.p.toFixed(1).replace('.',',')+' бар'],[52,70,(s)=>s.angle.x>.99?'Открыт':s.angle.x<.01?'Закрыт':'Тарелка в ходе'],[3,84,'Вход · порт 2']];
      mounts=(s,o,e)=>[[-.15,.17+.05*e,0],[.016,-.02,0],[-.12,0,0]];
    }
    // Условное разнесение: детали выше корпуса вверх, ниже — вниз, наружные элементы вперёд.
    root.updateMatrixWorld(true);
    const kids=(id==='lsb'?[]:unit.children).map(ch=>{const b=new T.Box3().setFromObject(ch);const c=b.isEmpty()?0:(b.min.y+b.max.y)/2/.001;return [ch,ch.position.clone(),c]});
    const step=move;
    move=(s,o,e,dt)=>{step(s,o,e,dt);
      for(const [ch,p0,c] of kids){
       if(!ch.userData.dynamic)ch.position.y=p0.y+e*(c>105?58:c>60?39:c>28?19:c<-95?-54:c<-60?-38:c<-22?-18:0);
     }
      extern.position.z=80*e};
    const covers=[];
    root.traverse(a=>{if(a.isMesh && a.material.clippingPlanes && a.material!==lens && !a.isInstancedMesh && !a.material.transparent)covers.push([a,a.material])});
    return {root,move,extern,covers,groups:{},frame,marks,mounts,live};
  }
  // ---------- камера, жесты, кадр ----------
  // Наряд (core/naryad/scene.js): та же сборка и те же детали, а камера, касания и анимации свои.
  if(job)return {T,renderer,scene,camera,esd:buildEsd(),
    kit:{G,M,group,mesh,cylinder,block,hex,hose,helix,decal,label,extruded,rounded,bake,live,noCut,coilPack,
      mat:{metal,dark,cast,ink,brass,seal,bright,gold,white,alu,polish,black,red,green,blue,dim,graphite,ptfe,yellow,lens,nbr,winding,epoxy,inox,bronze,bakelite,stamped}}};
  const assets={};
  const builders={plug:()=>buildLegacy(false,true),disc:()=>buildLegacy(true,true),ball:()=>buildEsd(true),asd:()=>separate('asd'),sov:()=>separate('sov'),lv:()=>buildLegacy(false),xzv:()=>buildLegacy(true),esd:buildEsd,fr:()=>separate('fr'),booster:()=>separate('booster'),lsb:()=>buildPart('lsb'),angle:()=>buildPart('angle')};
  const viewOf=s=>s.viewID|| (s.kind==='esd'?(s.part||'esd'):s.rot?'xzv':'lv');
  let az,el,zoom,pan,panX=0,panZ=0,reach=1,dirty=true,last='',active,marksFor;
  const spread=MachineKit.tween(),swing=MachineKit.glide();
  const stands={open:null};
  const inspector=partInspector({canvas,scene,camera,redraw(){dirty=true},root:()=>assets[active].root,
    mat:m=>assets[active].original.get(m),
    // Узел сборки, в который входит деталь. Стенд задаёт open(узел) и получает касание «Стенд ↗».
    stand(item){
      if(!stands.open||!assets[active])return null;
      for(const [name,g] of Object.entries(assets[active].groups))for(let o=item.objs[0];o;o=o.parent)if(o===g)return stands.open(name);
      return null},
    list(){const a=assets[active];if(!a)return [];
      const g=new Map();(function walk(o,inside){if(o.userData.chips&&!inside)o.userData.part??=o.name;const n=!inside&&o.userData.part;if(n)g.set(n,[...(g.get(n)||[]),o]);for(const c of o.children)walk(c,inside||o.userData.whole)})(a.root,false);
      const has=o=>{let k=0;(function walk(x){if(x!==o&&x.userData.part)return;if(x.isMesh&&!x.isInstancedMesh&&!x.material.userData?.skip)k=1;else x.children.forEach(walk)})(o);return k};
      const rank=o=>o.userData.chips?0:/^(Корпус|Прочее|Кабели|Панель)/.test(o.userData.part)?2:1;
      return [...g].map(([name,objs])=>({name,objs:objs.filter(has),whole:!!objs[0].userData.whole})).filter(i=>i.objs.length).sort((a,b)=>rank(a.objs[0])-rank(b.objs[0])).concat(a.units||[])}});
  function home(id=active){swing.stop();hand.stop();const f=(assets[id]||{}).frame||{az:-.5,el:.22};az=f.az;el=f.el;zoom=1;pan=panX=panZ=0;dirty=true}
  function scale(v){hand.nudge(v)}
  // Сдвиг идёт за пальцами вдоль экрана: reach — высота кадра в метрах на расстоянии прибора.
  const slide=(x,y)=>{const u=reach/(canvas.clientHeight||1),lim=.6*(assets[active]?.frame.width||assets[active]?.frame.r||1),keep=v=>Math.max(-lim,Math.min(lim,v));
    pan=keep(pan+y*u);panX=keep(panX-x*u*Math.cos(az));panZ=keep(panZ+x*u*Math.sin(az))};
  const sharp=MachineKit.sharp(),hand=MachineKit.hand(canvas,{
    grab(){swing.stop()},pan:slide,
    zoom(v){zoom=Math.max(.65,Math.min(3.8,zoom*v))},
    turn(a,b){az+=a;el=Math.min(1.48,Math.max(-1.48,el+b))}
  });
  // Двойное касание: рукоятка под пальцем прокручивается до упора или обратно, мимо рукоятки — исходный ракурс.
  // Стенд задаёт turn[имя] = {get,set,shut,work}: текущее значение, запись в модель, упор и рабочее положение.
  const turn={},ray=new T.Raycaster(),spot=new T.Box3(),pt=new T.Vector3();
  const under=(o,g)=>{for(;o;o=o.parent)if(o===g)return true;return false};
  const seen=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true};
  function gripAt(e){
    const a=assets[active],b=canvas.getBoundingClientRect(),X=e.clientX-b.left,Y=e.clientY-b.top;let best=null,near=22;
    for(const [name,g] of Object.entries(a?.turns||{})){
      if(!turn[name]||!g||!seen(g))continue;
      let x1=1e9,x2=-1e9,y1=1e9,y2=-1e9;spot.setFromObject(g);
      for(let i=0;i<8;i++){pt.set(i&1?spot.max.x:spot.min.x,i&2?spot.max.y:spot.min.y,i&4?spot.max.z:spot.min.z).project(camera);const x=(pt.x+1)*b.width/2,y=(1-pt.y)*b.height/2;x1=Math.min(x1,x);x2=Math.max(x2,x);y1=Math.min(y1,y);y2=Math.max(y2,y)}
      const d=Math.hypot(Math.max(x1-X,0,X-x2),Math.max(y1-Y,0,Y-y2));if(d>near||d===near&&best)continue;
      // Рукоятка, закрытая другой деталью, не крутится. Срезанная и прозрачная часть не мешает.
      const clear=(x,y)=>{
        ray.setFromCamera({x:2*x/b.width-1,y:1-2*y/b.height},camera);
        for(const h of ray.intersectObject(a.root,true)){
          const m=h.object.material;if(h.object.isInstancedMesh||h.object.userData.flow||m.transparent||m.colorWrite===false||!seen(h.object))continue;
          if(m.clipIntersection&&m.clippingPlanes?.length&&m.clippingPlanes.every(c=>c.distanceToPoint(h.point)<0))continue;
          return under(h.object,g);
        }
        return false;
      };
      const cx=(x1+x2)/2,cy=(y1+y2)/2,grid=[[X,Y],[cx,cy],[cx,y1+3],[cx,y2-3],[x1+3,cy],[x2-3,cy]];
      if(grid.some(([x,y])=>clear(x,y))){best=name;near=d}
    }
    return best;
  }
  const worked={};let ramp=0;
  function twist(name){
    const k=turn[name],now=k.get(),mem=worked[name]??={},eps=Math.abs(k.work-k.shut)*.01;
    const to=mem.to!=null?(mem.to===k.shut?mem.work:k.shut):Math.abs(now-k.shut)>eps?k.shut:mem.work??k.work;
    if(mem.to==null&&to===k.shut)mem.work=now;
    if(mem.to==null&&Math.abs(to-k.shut)<=eps&&Math.abs(now-k.shut)<=eps)return;
    const id=++ramp,t0=performance.now(),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
    const time=still?1:Math.max(450,Math.min(1300,1300*Math.abs(to-now)/Math.abs(k.work-k.shut)));mem.to=to;let put=now;
    (function step(){
      // Ползунок тронули во время хода — уступаем.
      if(id!==ramp||Math.abs(k.get()-put)>eps*2){mem.to=null;return}
      const u=Math.min(1,(performance.now()-t0)/time),v=u<1?now+(to-now)*u*u*(3-2*u):to;k.set(v);put=k.get();dirty=true;
      if(u<1)requestAnimationFrame(step);else mem.to=null;
    })();
  }
  MachineKit.twice(canvas,e=>{const name=!MachineKit.inspecting&&gripAt(e);inspector.clear();if(name)twist(name);else home()});
  // Подсветка узла в пошаговом сценарии.
  const glowCache=new Map();
  function glow(m){
    if(!glowCache.has(m)){const g=m.clone();g.emissive=new T.Color(0x1c8fff);g.emissiveIntensity=.55;glowCache.set(m,g)}
    return glowCache.get(m);
  }
  function highlight(a,name){
    if(a.lit===name)return;
    if(a.litList)for(const [m,orig] of a.litList)m.material=orig;
    a.litList=null;a.lit=name;
    const g=name&&a.groups[name];if(!g)return;
    a.litList=[];
    g.traverse(m=>{if(m.isMesh&&!m.isInstancedMesh&&!m.material.transparent&&!m.material.map){a.litList.push([m,m.material]);m.material=glow(m.material)}});
  }
  function syncMarks(a,s,o,mode){
    const box=canvas.parentElement.querySelector('#marks');if(!box)return [];
    if(marksFor!==active){
      marksFor=active;
      box.innerHTML=a.marks.map(([x,y])=>`<span style="left:${x}%;top:${y}%"></span><i></i>`).join('');
    }
    const spans=box.querySelectorAll('span');
    a.marks.forEach(([,,t],j)=>{const v=typeof t==='function'?t(s,o,mode):t;if(spans[j]&&spans[j].textContent!==v)spans[j].textContent=v});
    return spans;
  }
  function render(s,o,mode,labels,force=false){
    if(MachineKit.inspecting)return renderer.info.render;
    const id=viewOf(s);
    if(active!==id){
      active=id;inspector.clear();spread.set(+(mode==='explode'));assets[id]??=builders[id]();
      for(const k in assets)assets[k].root.visible=k===id;
      const item=assets[id];item.cuts=[];item.flows=[];
      const covered=new Set(item.covers.map(([m])=>m));
      item.root.traverse(m=>{
        if(m.userData.section)item.cuts.push(m.userData.section);
        if(m.isInstancedMesh||m.userData.flow)item.flows.push(m);
        if(m.userData.wall&&!covered.has(m))item.covers.push([m,m.material]);
      });
      item.original=new Map(item.covers);
      home(id);
    }
    const a=assets[id],w=canvas.clientWidth,h=canvas.clientHeight;
    // Свой ракурс разнесённого вида (frame.apart) камера занимает плавно.
    if(mode!==a.shown){
      const to=a.frame.apart,{az:A,el:E}=a.frame;
      if(to&&(mode==='explode'||a.shown==='explode'))swing.start({az,el,zoom,pan,panX,panZ},{...mode==='explode'?{az:to[0],el:to[1],zoom:to[2]}:{az:A,el:E,zoom:1},pan:0,panX:0,panZ:0});
      a.shown=mode;
    }
    const pose=swing.step();if(pose){({az,el,zoom,pan,panX,panZ}=pose);dirty=true}
    const e=spread.step(mode==='explode');if(spread.active)dirty=true;
    const led=hand.step();if(led)dirty=true;
    if(sharp.step(led||!!pose||hand.held||spread.active,Math.min(2,1250/Math.max(w,h,1))))dirty=true;
    if(!w||!h)return;
    const dt=a.t0==null||s.t<a.t0?0:Math.min(.25,s.t-a.t0);a.t0=s.t;
    const live=!e&&!s.paused&&(s.viewID?
      (s.viewID==='fr'?Math.abs(s.q)>.012||s.load>0&&s.p>.002:
       ['booster','sov','asd'].includes(s.viewID)?Math.max(Math.abs(s.q),Math.abs(s.qBy))>.01:
       s.rel>.0001||Math.abs(s.x-(a.lastX??s.x))>.00001):a.live(s,o));
    a.lastX=s.x;
    const k=[w,h,mode,labels,s.paused,s.fault,o.open,o.shut,s.x.toFixed(5),s.p.toFixed(3),o.supply,s.focus||'',s.sovSide,s.cmd,s.frType,s.manual,s.bypass,s.pull,s.sim?.cfg.supply.p,s.sim?.cfg.booster?.bypass,s.own?.air,live,live?s.t:0,
      s.kind==='esd'?[s.o.pSig.toFixed(2),s.o.pPos.toFixed(2),s.o.sensors.map(x=>x.i).join(),s.angle.x.toFixed(4),s.angle.p.toFixed(2)].join():''].join();
    if(!dirty && k===last && !force)return;
    last=k;dirty=false;
    const dpr=sharp.ratio;
    if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr))renderer.setSize(Math.floor(w*dpr),Math.floor(h*dpr),false);
    const cut=mode==='cut';
    section(cut);for(const section of a.cuts)section(cut);
    // Прозрачный слой прохода нужен только со стороны вскрытия.
    const see=!e&&(mode==='xray'||cut&&Math.cos(az)>0);
    a.extern.visible=!cut && mode!=='xray';
    highlight(a,null);
    for(const [m,original] of a.covers)m.material=mode==='xray'?xglass:original;
    if(mode!=='xray')highlight(a,s.focus);
    a.move(s,o,e,dt);
    if(s.paused||e){
      for(const im of a.flows)im.visible=false;
      a.root.traverse(m=>{if(m.userData.steel)m.material=m.userData.steel});
    }
    for(const g of a.root.userData.ghosts||[])g.visible=see&&(!g.isInstancedMesh||g.userData.on&&!s.paused);
    const f=a.frame,grow=a.fit?.()||{x:0,y:0,r:0,w:0},center=f.center+pan+grow.y+(f.shift??(.095*f.r/1.2))*e,px=panX+grow.x;
    camera.aspect=w/h;
    const r=Math.max(f.r+grow.r,((f.width||f.r)+grow.w)/camera.aspect)*(1+(f.exp??.25)*e)/zoom;
    reach=r;const dist=r/(2*Math.tan(29*pi/360));
    camera.near=Math.max(.005,dist*.02);camera.far=dist*12;
    camera.position.set(px+dist*Math.cos(el)*Math.sin(az),center+dist*Math.sin(el),panZ+dist*Math.cos(el)*Math.cos(az));
    camera.lookAt(px,center,panZ);camera.updateProjectionMatrix();renderer.render(scene,camera);
    const nodes=syncMarks(a,s,o,mode);
    if(labels){
      // Каждая выноска заново проецируется после движения камеры и механизма.
      const mounts=a.mounts(s,o,e);
      const screen=canvas.getBoundingClientRect();
      for(const tag of nodes){const x=parseFloat(tag.style.left);if(x>50){tag.style.left='auto';tag.style.right='2%'}}
      const bounds=Array.from(nodes,m=>m.getBoundingClientRect());
      mounts.forEach((v,j)=>{
        const tag=nodes[j];if(!tag)return;
        const pt=new T.Vector3(...v).project(camera);
        const box=bounds[j],line=tag.nextElementSibling;
        tag.style.visibility=line.style.visibility=Math.max(Math.abs(pt.x),Math.abs(pt.y))>1?'hidden':'visible';
        const x=box.x-screen.x+box.width/2,y=box.y-screen.y+box.height/2;
        const dx=(pt.x+1)*w/2-x,dy=(1-pt.y)*h/2-y;
        Object.assign(line.style,{left:x+'px',top:y+'px',width:Math.hypot(dx,dy)+'px',transform:'rotate('+Math.atan2(dy,dx)+'rad)'});
      });
    }
    return renderer.info.render;
  }
  const xglass=new T.MeshPhysicalMaterial({color:0x5997dd,transparent:true,opacity:.17,roughness:.32,depthWrite:false});
  MachineKit.guard(canvas,{renderer,scene,light:'night',redraw(){dirty=true}});
  function view(a,b,z,p=0,x=0,y=0){swing.stop();hand.stop();az=a;el=b;zoom=z;pan=p;panX=x;panZ=y;dirty=true}
  function orbit(k){view(az+(k==='ArrowLeft'?-.13:k==='ArrowRight'?.13:0),Math.max(-1.48,Math.min(1.48,el+(k==='ArrowDown'?-.1:k==='ArrowUp'?.1:0))),zoom,pan,panX,panZ)}
  return {inspector,stands,turn,twist,gripAt,render,home:()=>home(),scale,view,orbit,get active(){return active},invalidate(){marksFor=null;dirty=true}};
};
