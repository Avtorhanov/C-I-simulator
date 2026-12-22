/*
 * 3D-сцены стендов KOMOTO. Миллиметры под корнем с масштабом 0,001.
 * LV и XZV: фото IMG_2471…2475, 2478, 2479. Габариты условные (см. README).
 * 31-XZV-700 (фото IMG_2438, 2449, 2450, 2495, 2497): шаровой кран 6″ ANSI 300, лицо к лицу 403 мм
 * (длинный ряд B16.10), фланец Ø318 × 35 мм, 12 шпилек 3/4″ на Ø270 (B16.5), проход Ø152, шар Ø256.
 * Привод шестерня-рейка с пружинным возвратом, синие удлинённые крышки с пружинами. Делительный радиус
 * шестерни 60 мм: ход реек 94 мм на 90°. Над приводом кронштейн NAMUR, БКВ с куполом и позиционер.
 * Под приводом панель: ФР, тройник, бустер, SOV ПАЗ, SOV РСУ. Внутреннее устройство узлов типовое.
 * Узлы отдельно: ФР, бустер, БКВ, угловой седельный клапан DN25 (НО, пилот 2…10 бар).
 * Среда показана штрихами в проходном сечении, воздух — метками по трубкам и облачками сброса. Скорость условная.
 * Сцена берёт состояние только из моделей. Собственного интегратора положения нет.
 */
window.makeKomoto3D = function(canvas) {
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
  const air=()=>clipped(new T.MeshStandardMaterial({color:0x58a8ff,transparent:true,opacity:0,depthWrite:false,roughness:.4,emissive:0x0d3f86,emissiveIntensity:.5}));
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
      const skin=tube.material.clone();skin.transparent=true;skin.depthWrite=false;skin.opacity=.29;
      tube.userData.wallSkin=skin;tube.userData.steel=tube.material;
    }
    function update(dt,q,ref=.8){
      const k=Math.min(1,Math.abs(q)/ref);
      im.visible=k>.015;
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
      const stem=group(base);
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
      const membrane=group(head);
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
      hose(extern,bright,4,[[260,228,118],[245,197,118],[215,201,118],[202,227,118]]);
      sig=hose(extern,metal,4,[[154,286,90],[179,306,81],[182,355,36],[166,416,10],[137,416,10]]);
      hose(extern,seal,7,[[34,252,117],[3,252,117],[-59,229,109],[-90,190,75],[-90,174,32]]);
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
      const shaft=group(base);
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
      const slide=group(head);
      cylinder(slide,cast,98,28,-251,Y,0,'x');
      cylinder(slide,seal,99,10,-251,Y,0,'x');
      cylinder(slide,bright,14,462,-20,Y,0,'x');
      cylinder(slide,metal,61,14,210,Y,0,'x');
      const spring=mesh(head,G.spring(43,7,8,200,170),gold,217,Y,0,'x');
      const crank=group(head,0,Y,0);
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
      sig=hose(extern,bright,5,[[-105,555,133],[-164,569,132],[-246,572,130],[-368,570,125],[-371,547,79]]);
      hose(extern,bright,4,[[82,540,146],[134,539,126],[155,512,105],[109,489,85],[91,491,79]]);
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
  function unitFR(p,ext,solo=false){
    casting(p,'fr',bright);
    const top=group(p),cup=group(p),end=solo?120:53;
    union(p,-1,38,-16,end);union(p,1,38,13,end);
    bolts(p,36,4,4,9,0,33,'y',pi/4);
    casting(top,'frCap',bright);
    port(top,-45,-33,46,3.6,5.5);
    const adj=group(top);
    cylinder(adj,metal,4.9,69,0,130.5,0);hex(top,metal,9,7,0,119,0,'y',true);hex(adj,metal,7,6,0,167,0);
    const spring=mesh(top,G.spring(17,2.4,6,58,200),copper,0,35,0);spring.rotation.y=.7;
    cylinder(adj,metal,19,4,0,94,0);
    const dia=group(top);
    cylinder(dia,signal,29,3,0,30,0,'y',4,true);cylinder(dia,metal,20,4,0,33.5,0,'y',4,true);
    const pop=group(p);
    cylinder(pop,metal,2.1,33,0,11.5,0);
    cylinder(pop,brass,6,2,0,27.5,0);
    mesh(pop,G.lathe([[0,-12],[10,-9],[10,-5],[0,-5]],36),brass);
    cylinder(p,brass,7,8,0,-1,0,'y',5.9,true);
    mesh(cup,G.lathe([[25,-29],[30,-29],[30,-92],[23,-106],[5,-109],[5,-103],[19,-99],[25,-91]]),bright,0,0,0,'y',true);
    cylinder(cup,metal,5,14,0,-115,0);
    ferrule(cup,0,-121,9,2,'y',5);
    mesh(cup,G.tube(16,10,46,48),sinter,0,-52,0,'y',true);
    for(let i=0;i<8;i++)cylinder(cup,brass,16.3,.7,0,-34-i*5.2,0,'y',15,true);
    cylinder(cup,metal,17,3,0,-76,0,'y',0,true);
    mesh(p,G.tube(17,10,6,48),metal,0,-26,0,'y',true);
    const needle=gauge(ext,0,4,39,23);
    const feed=trail(p,IN,21,1.3,4),load=trail(p,OUT,11,1.35,4),relief=trail(p,EX,11,1.15,3.8);
    return {update(st,e=0,dt=0){
      const d=st.set*2.7,q=st.flow,k=branch(q);
      const lift=k*(3.3+2*clamp01(Math.abs(q)/3));
      dia.position.y=-lift;spring.position.y=35.5-lift;
      adj.position.y=-d;spring.scale.y=(56.5-d+lift)/58;
      pop.position.y=-Math.max(0,lift);needle.rotation.z=2.3-4.6*st.p/10;
      cup.position.y=-e*42;top.position.y=e*51;
      feed(dt,k>0?q:0,[[-end,-16],[-21,-16],[-21,-54],[-5,-54],[0,-26],[0,-20],[14,-20],[14,-5-lift/2],[4,-5-lift/2],[4,9],[10,13]]);
      load(dt,k<0?q:st.load??(k?q:0),[[10,13],[end,13]]);
      relief(dt,k<0?-q:0,[[10,13],[10,30.1],[0,30.1],[0,46],[-45,46]]);
    }};
  }
  function unitBooster(p,ext,solo=false){
    casting(p,'avb',cast);
    const cap=group(p),cup=group(p),end=solo?121:67;
    union(p,-1,52,-17,end,6);union(p,1,52,11,67,6);
    casting(cap,'stack',cast);
    mesh(cap,G.lathe([[48,67],[54,67],[54,71],[44,79],[13,82],[5,82],[5,76],[40,73],[48,69]]),cast,0,0,0,'y',true);
    for(const y of [31,66])cylinder(cap,bright,55,2,0,y,0,'y',48,true);
    bolts(cap,49,6,3.5,6,0,76,'y',pi/6);
    if(!solo)port(cap,82,97,0,5,8,'y');ferrule(cap,0,91,12,5,'y');
    port(cap,-72,-54,49,4,8);ferrule(cap,-66,49,10,4);
    cylinder(cup,metal,34,11,0,-36.5,0,'y',0,true);
    const dia=group(cap);
    for(const y of [37,60]){
      cylinder(dia,y===60?gold:signal,47.9,2.6,0,y,0,'y',y===60?0:6,true);
      cylinder(dia,metal,31,3,0,y-2.8,0,'y',y===60?0:6,true);
    }
    for(const k of [-1,1])cylinder(dia,bright,3.5,18,k*23,47,-13);
    cylinder(dia,metal,9,25.5,0,28.25,0,'y',6,true);
    cylinder(dia,brass,12,4,0,13.5,0,'y',6,true);
    const pop=group(p);
    cylinder(pop,brass,12,4,0,-8,0);cylinder(pop,bright,2.7,15.5,0,1.75,0);
    cylinder(pop,brass,10,2.5,0,10.25,0);
    const spring=mesh(cup,G.spring(8,1.4,5,21,140),copper,0,-31,0);
    const airIn=trail(p,IN,19,1.25,4),airOut=trail(p,OUT,10,1.5,4),
      bleed=trail(p,EX,14,1.5,4),pilot=trail(p,SIG,5,1.5,4);
    const bypass=group(p);
    // External bypass meets the open ends at tee fittings, in the same section.
    if(solo){
      casting(bypass,'bypass',bright);
      ferrule(bypass,85,58,7,2,'y',13);
      cylinder(bypass,brass,6,6,85,58,6,'z');
    }
    const bypassFlow=trail(p,SIG,14,1,3.5);
    return {update(st,e=0,dt=0){
      const q=st.q,by=st.by||0,dir=branch(q),lift=dir*(3.4+1.1*clamp01(Math.abs(q)/3));
      dia.position.y=-lift;pop.position.y=-Math.max(0,lift);
      cap.position.y=e*38;cup.position.y=-e*34;bypass.position.x=e*32;
      spring.scale.y=1-Math.max(0,lift)/21;
      const gap=-6-lift/2;
      airIn(dt,dir>0?q:0,[[-end,-17],[-16,-17],[-15,gap],[-6,gap],[-4.24,gap,-4.24],[0,gap,-6],[4.24,gap,-4.24],[6,gap],[6,2],[15,2],[21,11]]);
      airOut(dt,Math.abs(q+by)>.012?q+by:0,[[21,11],[end,11]]);
      bleed(dt,dir<0?-q:0,[[21,11],[15,11],[14,11.5-lift/2],[0,11.5-lift/2],[0,49],[-72,49]]);
      pilot(dt,Math.abs(st.pilot)>.012?st.pilot:0,[[0,solo?115:96],[0,68]]);
      bypassFlow(dt,solo&&Math.abs(by)>.012?by:0,[[0,106],[85,106],[85,11]]);
    }};
  }
  function unitSOV(p,ext,solo=false){
    casting(p,'esv',bright);
    const coil=group(p),end=solo?84:43;
    union(p,-1,28,-17,end,4);union(p,1,28,0,end,4);union(p,-1,28,16,49,4);
    mesh(coil,G.lathe([[26,29],[33,29],[33,92],[28,100],[0,100],[0,93],[26,93]]),bright,0,0,0,'y',true);
    cylinder(coil,ink,10,59,0,58.5,0,'y',8,true);
    plate(ext,'ESV-31C',44,12,0,64,34.5,false,['#ad3c29','#ffffff']);
    const wire=group(coil);
    for(let i=0;i<14;i++)cylinder(wire,copper,22,3.3,0,33+4*i,0,'y',10,true);
    const arm=group(p);
    cylinder(arm,metal,7.8,34,0,46,0);cylinder(arm,bright,2.1,35,0,12,0);
    cylinder(arm,brass,9,3,0,-4.5,0);cylinder(arm,seal,8,2,0,-2,0);
    const spring=mesh(coil,G.spring(5,1,5,29,100),brass,0,63,0);
    const feed=trail(p,IN,11,1.1,3.4),out=trail(p,OUT,10,1.1,3.4),vent=trail(p,EX,10,1.1,3.4);
    return {update(st,e=0,dt=0){
      const d=st.on?7:0;
      arm.position.y=d;spring.scale.y=(29-d)/29;spring.position.y=63+d;coil.position.y=58*e;
      feed(dt,st.on&&st.q>.012?st.q:0,[[-end,-17],[4,-17],[4,-2],[12,-2],[14,0]]);
      out(dt,Math.abs(st.q)>.012?st.q:0,[[14,0],[end,0]]);
      vent(dt,!st.on&&st.q<-.012?-st.q:0,[[14,0],[11,2],[4,2],[4,16],[-49,16]]);
    }};
  }
  function separate(id){
    if(id==='asd')return positioner();
    const root=group(scene);root.scale.setScalar(.001);
    const unit=group(root),extern=group(root),covers=[];
    const fr=id==='fr',avb=id==='booster',u=(fr?unitFR:avb?unitBooster:unitSOV)(unit,extern,true);
    let frame,marks,mounts;
    if(fr){
     frame={center:.022,r:.346,width:.28,shift:.005,az:-.25,el:.1,exp:.32};
     marks=[[2,6,'Пружина'],[65,24,'Мембрана'],[2,85,'Фильтр'],[75,74,'Седло']];
     mounts=(s,o,e)=>[[0,.063+.051*e,0],[0,.03+.051*e,0],[-.015,-.052-.042*e,0],[0,-.006,0]];
    }else if(avb){
     frame={center:.035,r:.24,width:.282,az:-.21,el:.09,shift:0};
     marks=[[2,5,'SIG'],[60,5,'Мембраны'],[2,34,'EXH'],[2,83,'SUP'],[73,81,'OUT']];
     mounts=(s,o,e)=>[[0,.095+e*.038,0],[.021,.053+e*.038,0],[-.069,.049+e*.038,0],[-.078,-.017,0],[.075,.011,0]];
    }else{
     frame={center:.036,r:.187,width:.202,az:-.21,el:.12,shift:.026,exp:.34};
     marks=[[3,7,'Катушка'],[68,8,'Якорь'],[2,47,'R · 3'],[3,85,'P · 1'],[70,85,'A · 2']];
     mounts=(s,o,e)=>[[-.016,.056+e*.058,0],[0,.053,0],[-.041,.016,0],[-.052,-.017,0],[.061,0,0]];
    }
    root.traverse(m=>{if(m.isMesh&&m.material.clippingPlanes&&!m.isInstancedMesh&&!m.material.transparent)covers.push([m,m.material])});
    return {root,extern,covers,groups:{},frame,marks,mounts,live:()=>true,move(s,o,e,dt){
      const r=o.o;
      if(fr){u.update({set:s.sim.cfg.supply.p,flow:r.frFlow,p:r.pSup,load:s.viewID?s.load*.18*CISim.orifice(s.p,0):Math.max(0,r.qB)+Math.max(0,r.qRelay)},e,dt);extern.position.z=e*65}
      else if(avb)u.update({q:r.qB,by:r.qBy??s.qBy,pilot:s.viewID?s.qBy:r.q2-r.ex2},e,dt);
      else{
       const a=s.sovSide==='R';
       u.update({on:(a?r.sovR:r.sovP).pass,q:a?r.q1-r.ex1:r.q2-r.ex2},e,dt);extern.position.y=e*58;
      }
    }};
  }
  // ASD-5000, instruction manual pp.12–13. Functional layout. Torque motor ->
  // pilot pressure -> diaphragm -> relay. The magnetic pickup closes the loop.
  function positioner(){
    const root=group(scene);root.scale.setScalar(.001);
    const extern=group(root),housing=group(root),lid=group(extern),relay=group(root,47,3,0),
      motor=group(root,-44,7,0),feedback=group(root,-29,-52,0),covers=[];
    block(housing,dim,198,120,7,0,0,-41,3,true);
    casting(housing,'asdRim',dim);
    block(lid,dim,201,124,16,0,0,47,7,true);block(lid,seal,196,121,3,0,0,39.5,1,true);
    block(lid,black,90,50,5,34,6,56,2,true);
    plate(lid,'ASD-5000',72,14,34,-32,56);
    const lcd=plate(lid,'PV   %',77,34,34,6,59,true,['#b1bea0','#27352a']);let lastPV='';
    for(const x of [-89,89])for(const y of [-51,51])hex(lid,metal,5,4,x,y,55,'z',true);
    const face=group(extern);
    block(face,black,176,98,4,0,0,31,3,true);block(face,green,18,80,7,-66,0,36,2,true);
    for(let i=0;i<10;i++)cylinder(face,metal,3,3,-66,-36+i*8,40,'z',0,true);
    block(face,ptfe,78,42,3,28,12,35,1,true);
    for(let i=0;i<4;i++)cylinder(face,gold,6,4,i*20-2,-25,36,'z',0,true);
    // In section the body lifts away with the face. The circuit board, motor,
    // transducer, ports and magnetic sensor stay on the rear mounting plate.
    block(root,ink,172,99,5,0,0,-32,2);
    block(motor,green,81,57,3,0,9,-27);
    for(let i=0;i<4;i++){
     block(motor,black,9,13,3,-33+i*14,27,-24,1);
     for(const d of [-1,1])block(motor,brass,11,1.3,1,-33+i*14,27+d*5,-22,.3);
    }
    block(motor,metal,58,5,24,-3,-16,0,1.5);
    for(const x of [-20,12]){
     cylinder(motor,dark,7,30,x,0,0);
     for(let i=0;i<9;i++)cylinder(motor,copper,11.4,2.7,x,-11+i*2.7,0,'y',7);
     for(const y of [-13.5,13.5])cylinder(motor,graphite,12,2,x,y,0);
    }
    const flapper=group(motor,-4,18,0);
    block(flapper,bright,70,3.8,12,9,0,0,1);
    cylinder(motor,brass,4,15,-4,18,0,'z');
    cylinder(motor,brass,5,13,34,7,0,'y',2.4,true);
    port(motor,34,55,2,2,3.8);port(motor,2,28,0,2,3.8,'y',55);port(motor,55,62,28,2,3.8);
    casting(relay,'pilot',cast);
    casting(relay,'pilotCover',bright);
    const cap=group(relay);
    cylinder(cap,signal,23.8,2.7,0,20,0,'y',0,true);
    cylinder(cap,metal,17,3,0,17.2,0,'y',0,true);
    casting(cap,'pilotStem',bright);
    cylinder(cap,brass,9,2,0,-12.5,0,'y',3.3,true);
    // Vent window in hollow stem is in the upper chamber.
    const pop=group(relay);
    cylinder(pop,brass,9,3,0,-29.5,0);
    cylinder(pop,metal,2,13,0,-21.5,0);
    cylinder(pop,brass,7,2,0,-14.5,0);
    const spring=mesh(relay,G.spring(7,1,4,13,100),copper,0,-44,0);
    union(relay,1,29.5,-36,122-47,4);union(relay,1,29.5,-16,122-47,4);
    union(relay,1,29.5,2,63,4);
    // Rotor and non-contact pickup, housing does not intersect spindle in section.
    block(feedback,green,55,4,20,0,26,0,1);block(feedback,ink,13,5,12,0,22,0,1);
    for(const x of [-21,21])block(feedback,bright,4,5,26,x,26,-19,1);
    const axis=group(feedback);
    cylinder(feedback,metal,14,18,0,0,0,'y',8,true);
    cylinder(axis,bright,7.8,41,0,-5,0);
    for(const k of [-1,1])block(axis,k>0?red:blue,10,4,10,k*5,16,0,1);
    block(axis,gold,53,6,11,19,-24,0,2);cylinder(axis,bright,4,8,42,-24,0);
    const inAir=trail(relay,IN,11,1.2,3.4),outAir=trail(relay,OUT,8,1.2,3.4),
     exh=trail(relay,EX,9,1.06,3),ip=trail(root,SIG,8,1,3);
    root.traverse(m=>{if(m.isMesh&&m.material.clippingPlanes&&!m.isInstancedMesh&&!m.material.transparent)covers.push([m,m.material])});
    return {root,extern,covers,groups:{},frame:{center:-.009,r:.226,width:.289,az:.21,el:.10,shift:0,exp:.55,apart:[-1.14,.29,.91]},
     marks:[[2,5,(s,o,m)=>m==='solid'?'Крышка':'1 · Двигатель'],[63,5,(s,o,m)=>m==='solid'?'Индикатор':'2 · Мембрана'],[2,84,(s,o,m)=>m==='solid'?'Ось':'4 · Датчик'],[63,84,(s,o,m)=>m==='solid'?'Порты':'3 · Пилот']],
     mounts:(s,o,e)=>[[-.047-.038*e,.01,0],[.047+.038*e,.023,0],[-.029,-.035-.035*e,0],[.047+.038*e,-.019,0]],
     live:()=>true,move(s,o,e,dt){
      const q=o.o.qRelay,dir=branch(q),dy=dir*(2.9+1.4*clamp01(Math.abs(q)));
      const pv='PV '+(100*o.fraction).toFixed(1)+'%';
      if(lastPV!==pv){const tex=lcd.material.map,ctx=tex.image.getContext('2d');ctx.fillStyle='#b1bea0';ctx.fillRect(0,0,512,128);ctx.fillStyle='#192217';ctx.fillText(pv,256,91,478);tex.needsUpdate=true;lastPV=pv}
      const visible=extern.visible;
      housing.visible=visible;axis.rotation.y=-o.fraction*pi/2;
      flapper.rotation.z=-dy*.014;cap.position.y=-dy;pop.position.y=-Math.max(dy,0);spring.scale.y=(13-Math.max(dy,0))/13;
      inAir(dt,dir>0?q:0,[[75,-36],[12,-36],[11,-28-dy/2],[4,-28-dy/2],[4,-21.7],[12,-21.7],[12,-16]]);
      outAir(dt,dir?q:0,[[12,-16],[75,-16]]);
      exh(dt,dir<0?-q:0,[[12,-16],[12,-13.5-dy/2],[0,-13.5-dy/2],[0,2],[63,2]]);
      ip(dt,dir?q:0,[[-10,19],[-10,9],[11,9],[11,35],[47,35]]);
      relay.position.x=47+38*e;motor.position.x=-44-38*e;feedback.position.y=-52-35*e;
      housing.position.z=-98*e;lid.position.z=163*e;face.position.z=79*e;
     }};
  }

  // БКВ: корпус Ex d, купол-указатель, кулачковый вал с тремя флажками и три датчика NAMUR.
  function unitLSB(p,ext){
    const housing=group(p),lid=group(p);
    block(housing,black,210,70,150,0,-20,0,10,true);
    block(lid,black,210,42,150,0,36,0,10,true);
    for(const x of [-92,92])for(const z of [-62,62])cylinder(lid,metal,5,6,x,58,z);
    mesh(lid,G.lathe([[0,57],[46,57],[46,62],[40,84],[26,98],[0,102]],48),lens,0,0,0,'y',true);
    cylinder(lid,black,48,6,0,59,0,'y',40,true);
    for(const k of [-1,1]){hex(housing,bright,16,26,118*k,-20,0,'x',true);cylinder(housing,metal,11,10,134*k,-20,0,'x',6,true)}
    plate(ext,'LSB · 3 × NAMUR',110,20,0,-20,75.5,true);
    const cam=group(p);
    cylinder(cam,bright,7,100,0,-6,0);
    cylinder(cam,metal,14,12,0,-50,0);
    const ind=group(lid,0,74,0);
    const wedge=(a0,len,m)=>mesh(ind,G.lathe([[0,-12],[30,-12],[30,12],[0,12]],32,{phi0:a0,phiLen:len}),m);
    wedge(-pi/4,pi/2,red);wedge(pi/4,pi/2,green);wedge(3*pi/4,pi,dim);
    const tab=(y,beta,m)=>{const g=group(cam);g.rotation.y=beta;block(g,m,10,8,20,0,y,24,1.5);return g};
    tab(-34,0,metal);tab(-10,pi/2,metal);
    mesh(group(cam),G.lathe([[14,9],[34,9],[34,13],[14,13]],32,{phi0:-pi/18,phiLen:pi*(93/180)}),metal);
    const rings=[];
    for(const [k,y] of [[0,-34],[1,-10],[2,11]]){
      cylinder(p,dim,6,30,0,y,52,'z');hex(p,metal,8.5,4,0,y,44,'z');hex(p,metal,8.5,4,0,y,60,'z');
      rings.push(cylinder(p,dim,6.4,3,0,y,68,'z'));
      hose(p,[copper,brass,seal][k],1.4,[[0,y,68],[-30,y-6,66],[-60,-46,30],[-78,-48,-30]]);
    }
    block(p,green,26,16,96,-80,-48,0,2);
    for(let i=0;i<6;i++)cylinder(p,metal,3,4,-80,-38,-40+i*16);
    return {housing,lid,cam,ind,rings,update(st){
      cam.rotation.y=-(st.theta-st.shift);ind.rotation.y=-st.theta;
      st.sensors.forEach((x,i)=>rings[i].material=noCut(x.fault?red:x.damped?green:dim));
    }};
  }
  function unitPositioner(p,ext){
    block(p,black,200,130,110,0,0,0,10,true);
    block(p,dim,96,40,4,-30,22,55);
    plate(ext,'ASD-5000',84,26,-30,22,57.5,false);
    const sup=gauge(ext,62,28,55,17),out=gauge(ext,62,-26,55,17);
    cylinder(p,black,22,14,-30,-72,0);
    for(const z of [-30,30])cylinder(p,bright,7,12,106,-20,z,'x',3);
    return {update(st){sup.rotation.z=2.3-4.6*st.sup/10;out.rotation.z=2.3-4.6*st.out/10}};
  }
  // ---------- 31-XZV-700: шаровой кран 6″ ANSI 300 + реечный привод + обвязка ----------
  function buildEsd(only=false){
    const root=group(scene);root.scale.setScalar(.001);
    const base=group(root),drive=group(root),head=group(root),capL=group(head),capR=group(head),
      top=group(root),detail=group(root),extern=group(detail),panel=group(extern);
    const groups={valve:base,shaft:drive,act:head,bkv:top};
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
    const ball=group(base);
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
    const veil=(color,opacity)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthTest:false,depthWrite:false,toneMapped:false});
    const channel=mesh(ball,new T.CylinderGeometry(76,76,204,48,1,true),veil(0x2fd6c4,.10),0,0,0,'x');
    const rims=[-1,1].map(k=>{const a=new T.Mesh(new T.TorusGeometry(76,1.1,6,72),veil(0x9ffff0,.55));a.rotation.y=pi/2;a.position.x=101*k;ball.add(a);return a});
    root.userData.ghosts=[channel,...rims];
    block(ball,polish,34,26,60,0,118,0,3);
    cylinder(ball,bright,24,200,0,198,0);
    block(ball,bright,30,14,36,0,293,0,3);
    const seats=[-1,1].map(k=>{const g=group(base);g.userData.k=k;mesh(g,G.tube(112,80,15,48),bright,109.5*k,0,0,'x',true);mesh(g,G.tube(92,80,3,48),ptfe,100.5*k,0,0,'x',true);return g});
    // Кронштейн и муфта
    for(const k of [-1,1])block(drive,metal,14,34,170,92*k,290,0,3,true);
    for(const y of [280,306])cylinder(drive,metal,120,14,0,y,0,'y',34,true);
    const coupling=group(drive);block(coupling,dark,64,22,64,0,293,0,6);
    // Реечный привод: корпус, удлинённые синие крышки с пружинами
    casting(head,'rack',alu,0,Y);
    for(const a of [pi/4,3*pi/4,5*pi/4,7*pi/4])block(head,alu,560,12,12,0,Y+Math.sin(a)*138,Math.cos(a)*138,3,true);
    port(head,Y-184,Y-157,0,10,17,'y',-78);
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
      const pg=group(head);cylinder(pg,alu,121,46,0,Y,0,'x');cylinder(pg,seal,122,6,0,Y,0,'x');
      cylinder(pg,dark,44,12,30*k,Y,0,'x');pistons.push(pg);
      const rk=group(pg);block(rk,metal,300,40,26,-150*k,Y,80*-k,3);
      for(let i=0;i<14;i++)block(rk,metal,9,40,10,(-290+i*20)*k,Y,64*-k,1);
      racks.push(rk);
      for(const [R,w,n] of [[95,11,7],[58,8,9]]){const sp=mesh(head,G.spring(R,w,n,521,520),gold,0,Y,0,k>0?'x':'-x');springs.push([sp,k])}
    }
    const shaft=group(head,0,Y,0);
    cylinder(shaft,metal,56,70,0,0,0);
    for(let i=0;i<18;i++){const g=group(shaft);g.rotation.y=i*pi/9;block(g,metal,10,70,12,0,0,60,1.5)}
    cylinder(shaft,bright,22,340,0,20,0);
    if(!only)cylinder(shaft,bright,14,100,0,240,0);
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
      inlet(dt,e?0:q,[[-78,Y-182],[-78,Y-47]]);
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
    // Кронштейн NAMUR, рычаг обратной связи, БКВ, позиционер, козырёк
    for(const k of [-1,1])block(top,metal,12,70,150,100*k,Y+192,0,3,true);
    block(top,metal,500,10,170,130,Y+232,0,3,true);
    const lsbG=group(top,0,Y+290,0);const lsb=unitLSB(lsbG,lsbG);
    const arm=group(top,0,Y+202,0);block(arm,metal,16,10,130,0,0,-58,3);cylinder(arm,metal,14,22,0,0,0);
    const link=rod(top,bright,3);
    const posG=group(extern,272,Y+305,-60);const pos=unitPositioner(posG,posG);
    const stub=new T.Vector3(272,Y+202,-60);
    cylinder(extern,metal,5,90,272,Y+246,-60);
    block(extern,bright,560,4,320,130,Y+420,-20,2);
    for(const x of [-100,360])cylinder(extern,bright,6,183,x,Y+328,-70);
    // Панель пневматики
    block(panel,bright,720,210,6,-200,215,168,3);
    for(const x of [-480,80])block(panel,bright,40,14,60,x,326,140,2);
    const frG=group(panel,-470,215,210),boG=group(panel,-250,215,220),spG=group(panel,-80,205,205),srG=group(panel,70,205,205);
    spG.rotation.y=srG.rotation.y=pi;
    const fr=unitFR(frG,frG),bo=unitBooster(boG,boG),sovP=unitSOV(spG,spG),sovR=unitSOV(srG,srG);
    const teeG=group(panel,-390,228,210);block(teeG,bright,26,26,26,0,0,0,3);cylinder(teeG,bright,8,18,0,18,0);
    Object.assign(groups,{fr:frG,booster:boG,sovP:spG,sovR:srG,tee:teeG,pos:posG});
    const T6=(pts)=>hose(panel,bright,5,pts);
    const tubes={
      supply:T6([[-690,30,250],[-620,140,236],[-548,199,214],[-523,199,210]]),
      frTee:T6([[-417,228,210],[-403,228,210]]),
      teeBoost:T6([[-377,228,210],[-361,225,211],[-339,200,217],[-317,198,220]]),
      teePos:T6([[-390,255,210],[-399,300,198],[-450,360,186],[-470,470,178],[-430,620,160],[-250,680,140],[60,690,120],[300,690,60],[384,755,-40]]),
      posSov:T6([[384,725,-90],[405,700,40],[410,600,175],[415,470,178],[300,330,206],[170,206,205],[135,188,205],[113,188,205]]),
      sovSov:T6([[27,205,205],[8,205,205],[-20,188,205],[-37,188,205]]),
      sovBoost:T6([[-123,205,205],[-150,211,229],[-179,268,249],[-230,344,220],[-250,337,220],[-250,312,220]]),
      boostAct:T6([[-183,226,220],[-162,229,220],[-139,290,211],[-77,344,148],[-78,332,88],[-78,257,13],[-78,260,0],[-78,286,0]])
    };
    const C=(pts)=>hose(extern,seal,8,pts);
    C([[140,Y+270,0],[158,Y+238,80],[200,Y+170,150],[222,Y-50,192],[230,-160,200]]);
    C([[-140,Y+270,0],[-165,Y+235,-85],[-228,Y+160,-160],[-258,Y-50,-192],[-270,-160,-200]]);
    for(const x of [-80,70])C([[x+34,297,205],[x+48,290,205],[x+52,200,212],[x+52,-160,214]]);
    const flows={};for(const k in tubes)flows[k]=airStream(panel,tubes[k],k==='teePos'||k==='posSov'?14:7,k.length);
    const vents={
      booster:puffs(panel,[-322,264,220],[-1,.3,.1],{size:12,reach:90,ref:6}),
      sovP:puffs(panel,[-31,221,205],[1,.3,1],{size:8}),
      sovR:puffs(panel,[119,221,205],[1,.3,1],{size:8}),
      pos:puffs(extern,[242,Y+232,-60],[0,-1,.2],{size:7}),
      leak:puffs(head,[-200,Y+120,110],[0,.6,1],{size:9,ref:.3})
    };
    let settle=0;
    function move(s,o,e,dt){
      const r=o.o,th=o.fraction*pi/2;
      actuate(o.fraction,e,dt,r.pAct);
      lsb.update({theta:th,shift:s.sim.cfg.bkv.camShiftDeg*pi/180,sensors:r.sensors});
      stretch(link,new T.Vector3(Math.sin(th)*120,Y+202,-Math.cos(th)*120),stub);
      fr.update({set:s.sim.cfg.supply.p,flow:r.frFlow/8,p:r.pSup},0,dt);
      bo.update({q:r.qB,by:r.qBy,pilot:r.q2-r.ex2},0,dt);
      sovP.update({on:r.sovP.pass,q:r.q2-r.ex2},0,dt);sovR.update({on:r.sovR.pass,q:r.q1-r.ex1},0,dt);
      pos.update({sup:r.pSupPos,out:r.pPos});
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
      top.position.y=e*300;lsb.lid.position.y=e*70;detail.position.y=e*60;panel.position.z=e*170;
    }
    const covers=[];
    root.traverse(a=>{if(a.isMesh && a.material.clippingPlanes && a.material!==lens && !a.isInstancedMesh && !a.material.transparent)covers.push([a,a.material])});
    return {root,move,extern,covers,groups,live:()=>settle>0,
      frame:{center:.29,r:1.6,az:-.62,el:.24},
      marks:[[2,10,'Реечный привод'],[64,6,(s,o)=>'БКВ · '+o.o.sensors.map(x=>x.fault?'обрыв':(x.i.toFixed(1)).replace('.',',')).join(' / ')+' мА'],[3,84,'Шаровой кран 6″'],[66,80,'Бустер']],
      mounts:(s,o,e)=>[[-.52,Y/1000+.15*e,.1],[0,(Y+300)/1000+.3*e,0],[0,0,0],extern.visible?[-.25,.25+.06*e,.22+.17*e]:[0,.2,0]]};
  }
  // ---------- отдельный показ узла ----------
  const fake=(pts,r=3)=>({userData:{curve:new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v))),r}});
  function unitAngle(p,ext){
    casting(p,'angle',bright);
    for(const k of [-1,1])ferrule(p,k*74,0,23,13,'x',22);
    const tg=group(p);tg.rotation.z=43*pi/180;
    port(tg,53,155,0,6,14,'y');ferrule(tg,0,75,18,6,'y',12);
    mesh(tg,G.lathe([[6,155],[36,155],[41,161],[41,236],[35,244],[5,244],[5,236],[37,232],[37,164],[6,164]]),bright,0,0,0,'y',true);
    port(tg,244,268,0,5,9,'y');ferrule(tg,0,254,12,5,'y');
    const tag=plate(ext,'2-NO · PS 16',60,13,-118,152,42,true);tag.rotation.z=tg.rotation.z;
    const mov=group(tg);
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
      u=unitLSB(unit,extern);
      move=(s,o)=>u.update({theta:o.fraction*pi/2,shift:s.sim.cfg.bkv.camShiftDeg*pi/180,sensors:o.o.sensors});
      const mA=(k,t)=>(s,o)=>{const x=o.o.sensors[k];return t+' · '+(x.fault?'обрыв 0':x.i.toFixed(1).replace('.',','))+' мА'};
      frame={center:.0,r:.46,az:-.42,el:.32};
      marks=[[3,62,mA(0,'ЗАКР')],[3,38,mA(1,'ОТКР')],[3,14,mA(2,'№3 PST')],[64,6,(s,o)=>'Купол · '+(o.fraction>.99?'ОТКР':o.fraction<.01?'ЗАКР':'ход')]];
      mounts=(s,o,e)=>[[0,-.034,.06],[0,-.01,.06],[0,.011,.06],[0,.08+.07*e,0]];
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
    const kids=unit.children.map(ch=>{const b=new T.Box3().setFromObject(ch);const c=b.isEmpty()?0:(b.min.y+b.max.y)/2/.001;return [ch,ch.position.clone(),c]});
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
  const assets={};
  const builders={plug:()=>buildLegacy(false,true),disc:()=>buildLegacy(true,true),ball:()=>buildEsd(true),asd:()=>separate('asd'),sov:()=>separate('sov'),lv:()=>buildLegacy(false),xzv:()=>buildLegacy(true),esd:buildEsd,fr:()=>separate('fr'),booster:()=>separate('booster'),lsb:()=>buildPart('lsb'),angle:()=>buildPart('angle')};
  const viewOf=s=>s.viewID|| (s.kind==='esd'?(s.part||'esd'):s.rot?'xzv':'lv');
  let az,el,zoom,pan,dirty=true,last='',active,marksFor;
  const spread=MachineKit.tween(),swing=MachineKit.glide();
  function home(id=active){swing.stop();const f=(assets[id]||{}).frame||{az:-.5,el:.22};az=f.az;el=f.el;zoom=1;pan=0;dirty=true}
  function scale(v){zoom=Math.max(.65,Math.min(3.8,zoom*v));dirty=true}
  let touches=new Map();
  canvas.onpointerdown=e=>{swing.stop();canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,e)};
  canvas.onlostpointercapture=e=>touches.delete(e.pointerId);
  canvas.onpointermove=e=>{
    const a=touches.get(e.pointerId);if(!a)return;
    const b=[...touches.values()].find(x=>x!==a);
    if(b){
      const dist=u=>Math.hypot(u.clientX-b.clientX,u.clientY-b.clientY);
      scale(dist(e)/Math.max(1,dist(a)));
      pan=Math.max(-.42,Math.min(.42,pan+(e.clientY-a.clientY)/canvas.clientHeight/zoom));
    }else if(e.shiftKey){
      pan=Math.max(-.42,Math.min(.42,pan+(e.clientY-a.clientY)/canvas.clientHeight/zoom));
    }else{
      az-=(e.clientX-a.clientX)*.009;
      el=Math.min(1.48,Math.max(-1.48,el+(e.clientY-a.clientY)*.008));
    }
    touches.set(e.pointerId,e);dirty=true;
  };
  canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-.001*e.deltaY))};
  canvas.ondblclick=()=>home();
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
    const id=viewOf(s);
    if(active!==id){
      active=id;spread.set(+(mode==='explode'));assets[id]??=builders[id]();
      for(const k in assets)assets[k].root.visible=k===id;
      const item=assets[id];item.cuts=[];item.flows=[];
      const covered=new Set(item.covers.map(([m])=>m));
      item.root.traverse(m=>{
        if(m.userData.section)item.cuts.push(m.userData.section);
        if(m.isInstancedMesh||m.userData.flow)item.flows.push(m);
        if(m.userData.wall&&!covered.has(m))item.covers.push([m,m.material]);
      });
      home(id);
    }
    const a=assets[id],w=canvas.clientWidth,h=canvas.clientHeight;
    // Свой ракурс разнесённого вида (frame.apart) камера занимает плавно.
    if(mode!==a.shown){
      const to=a.frame.apart,{az:A,el:E}=a.frame;
      if(to&&(mode==='explode'||a.shown==='explode'))swing.start({az,el,zoom,pan},mode==='explode'?{az:to[0],el:to[1],zoom:to[2],pan:0}:{az:A,el:E,zoom:1,pan:0});
      a.shown=mode;
    }
    const pose=swing.step();if(pose){({az,el,zoom,pan}=pose);dirty=true}
    const e=spread.step(mode==='explode');if(spread.active)dirty=true;
    if(!w||!h)return;
    const dt=a.t0==null||s.t<a.t0?0:Math.min(.25,s.t-a.t0);a.t0=s.t;
    const live=!e&&!s.paused&&(s.viewID?
      (s.viewID==='fr'?Math.abs(s.q)>.012||s.load>0&&s.p>.002:
       ['booster','sov','asd'].includes(s.viewID)?Math.max(Math.abs(s.q),Math.abs(s.qBy))>.01:
       s.rel>.0001||Math.abs(s.x-(a.lastX??s.x))>.00001):a.live(s,o));
    a.lastX=s.x;
    const k=[w,h,mode,labels,s.paused,s.fault,o.open,o.shut,s.x.toFixed(5),s.p.toFixed(3),o.supply,s.focus||'',s.sovSide,s.cmd,s.frType,live,live?s.t:0,
      s.kind==='esd'?[s.o.pSig.toFixed(2),s.o.pPos.toFixed(2),s.o.sensors.map(x=>x.i).join(),s.angle.x.toFixed(4),s.angle.p.toFixed(2)].join():''].join();
    if(!dirty && k===last && !force)return;
    last=k;dirty=false;
    const dpr=Math.min(window.devicePixelRatio,2,1250/Math.max(w,h));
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
    const f=a.frame,center=f.center+pan+(f.shift??(.095*f.r/1.2))*e;
    camera.aspect=w/h;
    const r=Math.max(f.r,(f.width||f.r)/camera.aspect)*(1+(f.exp??.25)*e)/zoom;
    const dist=r/(2*Math.tan(29*pi/360));
    camera.near=Math.max(.005,dist*.02);camera.far=dist*12;
    camera.position.set(dist*Math.cos(el)*Math.sin(az),center+dist*Math.sin(el),dist*Math.cos(el)*Math.cos(az));
    camera.lookAt(0,center,0);camera.updateProjectionMatrix();renderer.render(scene,camera);
    const nodes=syncMarks(a,s,o,mode);
    if(labels){
      // Каждая выноска заново проецируется после движения камеры и механизма.
      const mounts=id==='asd'&&mode==='solid'?[[-.065,.035,.055],[.034,.006,.06],[-.029,-.071,0],[.119,-.013,0]]:a.mounts(s,o,e);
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
  function view(a,b,z,p=0){swing.stop();az=a;el=b;zoom=z;pan=p;dirty=true}
  function orbit(k){view(az+(k==='ArrowLeft'?-.13:k==='ArrowRight'?.13:0),Math.max(-1.48,Math.min(1.48,el+(k==='ArrowDown'?-.1:k==='ArrowUp'?.1:0))),zoom,pan)}
  return {render,home:()=>home(),scale,view,orbit,get active(){return active},invalidate(){marksFor=null;dirty=true}};
};
