/*
 * 3D-сцены стендов KOMOTO. Миллиметры под корнем с масштабом 0,001.
 * LV и XZV: фото IMG_2471…2475, 2478, 2479. Габариты условные (см. README).
 * 31-XZV-700 (фото IMG_2438, 2449, 2450, 2495, 2497): шаровой кран 6″ ANSI 300, лицо к лицу 403 мм
 * (длинный ряд B16.10), фланец Ø318 × 35 мм, 12 шпилек 3/4″ на Ø270 (B16.5), проход Ø152, шар Ø256.
 * Привод шестерня-рейка с пружинным возвратом, синие удлинённые крышки с пружинами. Делительный радиус
 * шестерни 60 мм: ход реек 94 мм на 90°. Над приводом кронштейн NAMUR, БКВ с куполом и позиционер.
 * Под приводом панель: ФР, тройник, бустер, SOV ПАЗ, SOV РСУ. Внутреннее устройство узлов типовое.
 * Узлы отдельно: ФР, бустер, БКВ, угловой седельный клапан DN25 (НО, пилот 2…10 бар).
 * Среда показана пузырьками, воздух — бусинами по трубкам и облачками сброса. Скорость условная.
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
  const bubbleMat=c=>clipped(new T.MeshPhysicalMaterial({color:c,transparent:true,opacity:.62,roughness:.08,metalness:0,clearcoat:1,emissive:c,emissiveIntensity:.18,depthWrite:false}));
  const beadMat=clipped(new T.MeshStandardMaterial({color:0x7cc4ff,emissive:0x2a86ff,emissiveIntensity:1.1,roughness:.3}));
  const puffMat=clipped(new T.MeshStandardMaterial({color:0xeaf3fb,transparent:true,opacity:.34,roughness:1,depthWrite:false}));
  function instanced(p,n,m){const im=new T.InstancedMesh(sphere,m,n);im.frustumCulled=false;p.add(im);return im}
  function hide(im,i){tmp.position.set(0,0,0);tmp.scale.setScalar(0);tmp.updateMatrix();im.setMatrixAt(i,tmp.matrix)}
  /* Поток среды по оси трубы. u ∈ [0,1] вдоль кривой. При закрытом проходе частицы до затвора
     поджимаются к нему, после затвора уходят: видно, где есть давление и куда нет расхода. */
  function pipeStream(p,{pts,n=110,size=[6,11],radius=40,gate=[.45,.55],color=0x9fe4ff,warp,seed=7}){
    const curve=new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v))),len=curve.getLength();
    const im=instanced(p,n,bubbleMat(color)),R=rand(seed),U=[],A=[],Q=[],S=[],K=[];
    for(let i=0;i<n;i++){U.push((i+R())/n);A.push(R()*2*pi);Q.push(Math.sqrt(R())*radius);S.push(size[0]+R()*(size[1]-size[0]));K.push(R()*.32)}
    const P=new T.Vector3(),D=new T.Vector3(),N=new T.Vector3(),Z=new T.Vector3(0,0,1);
    let wob=0;
    function update(dt,flow){
      wob+=dt;
      const open=flow>.01, v=(55+560*flow)/len;
      for(let i=0;i<n;i++){
        let u=U[i];
        if(open){u+=v*dt;if(u>1)u-=1}
        else if(u<gate[0]){const stop=gate[0]-K[i];if(u<stop)u=Math.min(stop,u+90*dt/len)}
        else if(u>gate[1]){u+=170*dt/len;if(u>1)u=R()*.05}
        U[i]=u;
        curve.getPointAt(u,P);curve.getTangentAt(u,D);
        N.set(-D.y,D.x,0).normalize();
        const jig=open?0:Math.sin(wob*7+i)*1.2;
        const ox=Math.cos(A[i])*Q[i]+jig,oz=Math.sin(A[i])*Q[i];
        P.addScaledVector(N,ox).addScaledVector(Z,oz);
        if(warp)warp(P,u);
        tmp.position.copy(P);tmp.scale.setScalar(S[i]);tmp.updateMatrix();im.setMatrixAt(i,tmp.matrix);
      }
      im.instanceMatrix.needsUpdate=true;
    }
    return {update,im,curve};
  }
  // Бусины воздуха по трубке. speed > 0 — по ходу кривой, < 0 — обратно (сброс).
  function airStream(p,tube,n=7,seed=3){
    const curve=tube.userData.curve,im=instanced(p,n,beadMat),R=rand(seed),U=[];
    for(let i=0;i<n;i++)U.push((i+R()*.4)/n);
    const P=new T.Vector3(),r=tube.userData.r*1.45;
    function update(dt,q,ref=.8){
      const k=Math.min(1,Math.abs(q)/ref);
      im.visible=k>.2;
      if(!im.visible)return;
      const v=Math.sign(q)*(.12+.55*Math.sqrt(k));
      for(let i=0;i<n;i++){
        U[i]=((U[i]+v*dt)%1+1)%1;
        curve.getPointAt(U[i],P);tmp.position.copy(P);tmp.scale.setScalar(r*(.8+.4*Math.sin(i*1.7)));tmp.updateMatrix();im.setMatrixAt(i,tmp.matrix);
      }
      im.instanceMatrix.needsUpdate=true;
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
  function buildLegacy(rot){
    const root=group(scene);root.scale.setScalar(.001);
    const base=group(root),drive=group(root),head=group(root),detail=group(root);
    const cover=group(head), extern=group(detail), L=rot?465:314, R=rot?150:41;
    const flange=rot?76:153,F=rot?215:89;
    for(const sign of [-1,1]){
      const spool=group(base);
      if(sign<0)spool.rotation.y=pi;
      cylinder(spool,cast,R+9,L-flange, (L+flange)/2,0,0,'x',R,true);
      cylinder(spool,metal,R+14,18,L-9,0,0,'x',R,true);
      for(const x of [flange-13,flange+13])cylinder(spool,cast,F,24,x,0,0,'x',R,true);
      cylinder(spool,seal,F-12,2,flange,0,0,'x',R,true);
      for(const x of [flange-31,flange+31])bolts(spool,F-15,rot?12:8,rot?12:9,13,x,0,'x',pi/(rot?12:8));
      if(rot)bolts(spool,F-15,12,8,105,0,0,'x',pi/12);
      else cylinder(spool,cast,52,68,95,0,0,'x',R,true);
    }
    let move,sig;
    if(!rot){
      mesh(base,G.lathe([[34,-81],[58,-74],[86,-47],[94,-20],[94,20],[83,48],[58,69],[54,92],[38,92],[38,59],[68,36],[78,6],[67,-37],[37,-60],[0,-60],[0,-81]],64),cast,0,0,0,'y',true);
      cylinder(base,brass,50,12,0,-6,0,'y',27,true);
      for(const k of [-1,1])block(base,cast,18,55,72,k*46,k===1?-31:23,0,3,true);
      for(const y of [86,105])cylinder(base,metal,75,18,0,y,0,'y',16,true);
      bolts(base,62,8,8,12,0,120);
      cylinder(base,cast,43,56,0,135,0,'y',12,true);
      cylinder(drive,blue,90,16,0,168,0,'y',15,true);
      for(const k of [-1,1]){
        block(drive,blue,22,194,54,86*k,264,0,7);
        block(drive,blue,36,26,52,81*k,184,0,6);
      }
      cylinder(drive,blue,104,22,0,363,0,'y',20,true);
      const stem=group(base);
      cylinder(stem,bright,8,440,0,236,0);
      mesh(stem,G.lathe([[0,-16],[20,-16],[23,-7],[28,0],[34,0],[34,10],[23,21],[8,24],[0,24]]),bright);
      block(stem,metal,53,33,36,0,244,0);
      for(const k of [-1,1])cylinder(stem,dark,6,9,15*k,244,20,'z');
      block(stem,gold,61,6,10,-53,244,23);
      block(drive,white,23,61,3,-88,259,28);
      for(let j=0;j<=6;j++)block(drive,ink,j%2?7:14,1.3,1,-89,244+j*5,30,.3);
      mesh(head,G.lathe([[12,371],[105,371],[128,377],[140,389],[145,405],[145,473],[137,473],[137,407],[124,388],[12,382]]),blue,0,0,0,'y',true);
      mesh(cover,G.lathe([[138,488],[145,488],[145,547],[141,561],[130,571],[110,576],[0,576],[0,567],[107,567],[126,562],[137,545]]),blue,0,0,0,'y',true);
      for(const y of [474,487])cylinder(y===474?head:cover,blue,175,10,0,y,0,'y',136,true);
      cylinder(head,seal,174,3,0,480.5,0,'y',134,true);
      for(const y of [464,497])bolts(y===464?head:cover,160,14,8,11,0,y);
      const membrane=group(head);
      cylinder(membrane,seal,135,6,0,454,0);
      cylinder(membrane,cast,118,10,0,462,0);
      const springs=[];
      for(let i=0;i<6;i++)springs.push(mesh(head,G.spring(21,3.8,5,100,100),dark,79*Math.cos(i*pi/3),467,79*Math.sin(i*pi/3)));
      block(cover,metal,79,64,5,0,524,146,2,true);
      const badge=group(cover);
      plate(badge,'KOMOTO',68,16,0,544,149);
      plate(badge,'AO-3607',68,14,0,523,149);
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
      move=(s,o,e)=>{
        badge.visible=extern.visible;
        stem.position.y=30*s.x;
        membrane.position.y=30*s.x;
        for(const a of springs){a.position.y=467+30*s.x;a.scale.y=1-.30*s.x}
        dial.rotation.z=2.3-4.6*s.p/2.5;
        supply.rotation.z=feedGauge.rotation.z=2.3-4.6*o.supply/6;
        drive.position.y=e*37;head.position.y=e*90;cover.position.y=e*115;
        detail.position.x=86*e;detail.position.z=75*e;
      };
    }else{
      cylinder(base,cast,184,104,0,0,0,'x',149,true);
      cylinder(base,dark,155,22,0,0,0,'x',146,true);
      const shaft=group(base);
      cylinder(shaft,bright,145,21,0,0,0,'x');
      cylinder(shaft,metal,22,694,0,171,0);
      cylinder(base,cast,57,104,0,218,0,'y',23,true);
      for(const y of [262,285])cylinder(base,metal,94,22,0,y,0,'y',26,true);
      bolts(base,78,10,11,14,0,303);
      cylinder(drive,metal,45,103,0,346,0,'y',26,true);
      cylinder(drive,cast,112,16,0,390,0,'y',30,true);
      const Y=491;
      block(head,blue,204,182,192,0,Y,0,24,true);
      cylinder(head,blue,107,21,0,410,0,'y',31,true);
      cylinder(head,blue,108,298,-250,Y,0,'x',99,true);
      for(const x of [-399,-110]){
        cylinder(head,blue,124,19,x,Y,0,'x',x===-110?23:0,true);
        bolts(head,115,8,10,14,x+(x===-399?-16:16),Y,'x');
      }
      bolts(head,115,8,5,290,-255,Y,'x');
      cylinder(cover,blue,72,322,263,Y,0,'x',65,true);
      cylinder(cover,blue,78,15,423,Y,0,'x',0,true);
      cylinder(head,blue,83,21,109,Y,0,'x',20,true);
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
      move=(s,o,e)=>{
        zsc.material=noCut(o.shut?gold:ink);zso.material=noCut(o.open?signal:ink);
        shaft.rotation.y=pointer.rotation.y=o.fraction*pi/2;
        crank.rotation.y=shaft.rotation.y-pi/4;
        slide.position.x=52*(2*s.x-1);
        spring.position.x=217+slide.position.x;spring.scale.y=(199-slide.position.x)/200;
        dial.rotation.z=2.3-4.6*o.supply/6;
        head.position.y=e*98;cover.position.x=e*160;detail.position.y=e*219;
      };
    }
    const proc=rot?pipeStream(base,{pts:[[-465,0,0],[465,0,0]],radius:118,size:[8,15],gate:[.47,.53],color:0x6fe0c8,seed:5})
      :pipeStream(base,{pts:[[-314,0,0],[-120,0,0],[-70,-22,0],[-25,-38,0],[0,-28,0],[0,8,0],[22,26,0],[70,20,0],[120,0,0],[314,0,0]],radius:22,size:[3.5,6.5],gate:[.36,.64],color:0x6fe0c8,seed:9});
    const airS=airStream(extern,sig);
    const vent=rot?puffs(extern,[-99,500,133],[0,-1,.5],{size:10}):puffs(extern,[150,232,160],[.4,-1,.6],{size:8});
    const legacy=move;let settle=0;
    move=(s,o,e,dt)=>{
      legacy(s,o,e);
      const flow=rot?1-Math.cos(o.fraction*pi/2):o.fraction, q=(o.feed-s.p)*3;
      settle=flow>.01||Math.abs(q)>.06?6:Math.max(0,settle-dt);
      proc.update(dt,flow);airS.update(dt,q,1);vent.update(dt,-q);
    };
    const covers=[];
    root.traverse(a=>{if(a.isMesh && a.material.clippingPlanes && a.material!==lens && !a.isInstancedMesh)covers.push([a,a.material])});
    return {root,move,extern,covers,
      live:()=>settle>0,
      frame:rot?{center:.25,r:1.18,az:-.48,el:.22}:{center:.245,r:.82,az:.51,el:.22},
      marks:rot?[[3,12,'Пневмоцилиндр'],[66,12,'Пружина'],[4,82,'Дисковый затвор']]
        :[[2,12,'Мембрана'],[70,42,(s,o,m)=>m==='cut'||m==='xray'?'Шток':'Позиционер'],[3,77,'Плунжер']],
      mounts:(s,o,e)=>rot?[[-.26,.49+.098*e,0],[.32+.16*e,.49+.098*e,0],[0,0,0]]
        :[[0,.454+.09*e+.03*s.x,0],extern.visible?[.105+.086*e,.26,.16+.075*e]:[0,.25,0],[0,.03*s.x+.01,0]],
      groups:{}};
  }
  // ---------- узлы обвязки 31-XZV-700: общая геометрия для панели и для отдельного показа ----------
  // Начало координат — центр корпуса узла. Порты по оси x, лицевая сторона +z.
  function unitFR(p,ext){
    block(p,bright,76,58,64,0,0,0,6,true);
    for(const k of [-1,1]){cylinder(p,bright,11,16,46*k,0,0,'x',4,true);hex(p,metal,12,8,56*k,0,0,'x',true)}
    mesh(p,G.lathe([[0,29],[33,29],[33,92],[27,108],[13,116],[0,116]],48),bright,0,0,0,'y',true);
    const adj=group(p);
    cylinder(adj,metal,5,62,0,140,0);hex(adj,metal,9,7,0,122,0);hex(adj,metal,7,6,0,170,0);
    const spring=mesh(p,G.spring(17,2.4,6,60,240),dark,0,34,0);
    const button=cylinder(p,metal,19,4,0,94,0);
    cylinder(p,seal,31,3,0,31,0);cylinder(p,metal,20,4,0,34,0);
    const pop=group(p);
    cylinder(pop,metal,2.4,32,0,13,0);
    mesh(pop,G.lathe([[0,-12],[9,-6],[9,-3],[0,-3]],24),brass);
    cylinder(p,brass,11,4,0,-1,0,'y',6);
    mesh(p,G.tube(18,10,46,32),sinter,0,-50,0);
    cylinder(p,metal,21,3,0,-26,0);
    mesh(p,G.lathe([[0,-29],[30,-29],[30,-92],[23,-106],[0,-109]],48),bright,0,0,0,'y',true);
    cylinder(p,metal,5,14,0,-115,0);
    const needle=gauge(ext,0,0,33,22);
    return {update(st){
      const d=st.set*3.2;
      adj.position.y=-d;button.position.y=94-d;spring.scale.y=(60-d)/60;
      pop.position.y=-clamp01(st.flow)*3.5;
      needle.rotation.z=2.3-4.6*st.p/10;
    }};
  }
  function unitBooster(p,ext){
    block(p,cast,104,52,86,0,0,0,5,true);
    cylinder(p,cast,54,26,0,39,0,'y',0,true);
    mesh(p,G.lathe([[0,52],[54,52],[54,62],[45,72],[13,75],[0,75]],48),cast,0,0,0,'y',true);
    bolts(p,46,6,3.5,6,0,76,'y',pi/6);
    cylinder(p,bright,9,14,0,82,0);hex(p,metal,10,6,0,91,0);
    for(const k of [-1,1]){cylinder(p,bright,12,14,52*k,0,0,'x',5,true);hex(p,metal,13,8,61*k,0,0,'x',true)}
    cylinder(p,dark,22,12,0,-31,0);cylinder(p,dim,19,2,0,-38,0);
    cylinder(ext,metal,4,26,30,39,66,'z');cylinder(ext,metal,8,8,30,39,80,'z');
    const dia=group(p);
    cylinder(dia,seal,50,3,0,50,0);cylinder(dia,metal,42,5,0,46,0);cylinder(dia,seal,40,3,0,30,0);
    cylinder(dia,metal,32,5,0,27,0);cylinder(dia,bright,5,48,0,24,0);cylinder(dia,brass,8,3,0,1,0,'y',3);
    const pop=group(p);
    mesh(pop,G.lathe([[0,-20],[12,-14],[12,-10],[4,-4],[0,-4]],24),brass);
    const spring=mesh(p,G.spring(8,1.2,5,16,120),dark,0,-36,0);
    cylinder(p,brass,13,3,0,-6,0,'y',7);
    const sig=mesh(p,G.disc(49,8,1,32),air(),0,57,0,'y',true),out=mesh(p,G.rbox(90,22,70,4,2),air(),0,-14,0,'y',true);
    return {update(st){
      const k=Math.sqrt(Math.min(1,Math.abs(st.q)/6));
      dia.position.y=st.q>0?-2.5*k:2.5*k;pop.position.y=st.q>0?-2.5*k:0;spring.scale.y=1-(st.q>0?.15*k:0);
      sig.material.opacity=.08+.42*clamp01(st.sig/6);out.material.opacity=.06+.38*clamp01(st.out/6);
    }};
  }
  function unitSOV(p,ext){
    block(p,bright,56,40,46,0,0,0,4,true);
    mesh(p,G.lathe([[0,20],[33,20],[33,92],[29,100],[0,100]],48),bright,0,0,0,'y',true);
    plate(ext,'Ex d · 35 мин',44,12,0,64,34.5,false,['#c8261f','#ffffff']);
    for(const k of [-1,1])cylinder(p,bright,8,12,32*k,0,0,'x',3,true);
    cylinder(p,sinter,7,18,0,-8,30,'z');
    hex(p,metal,13,16,26,92,0,'x',true);
    const core=group(p);cylinder(core,metal,7,40,0,48,0);cylinder(core,seal,5,3,0,27,0);
    cylinder(p,copper,22,52,0,58,0,'y',9);
    return {update(st){core.position.y=st.on?2.5:0}};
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
    plate(ext,'4–20 мА · PST',84,26,-30,22,57.5,false);
    const sup=gauge(ext,62,28,55,17),out=gauge(ext,62,-26,55,17);
    cylinder(p,black,22,14,-30,-72,0);
    for(const z of [-30,30])cylinder(p,bright,7,12,106,-20,z,'x',3);
    return {update(st){sup.rotation.z=2.3-4.6*st.sup/10;out.rotation.z=2.3-4.6*st.out/10}};
  }
  // ---------- 31-XZV-700: шаровой кран 6″ ANSI 300 + реечный привод + обвязка ----------
  function buildEsd(){
    const root=group(scene);root.scale.setScalar(.001);
    const base=group(root),drive=group(root),head=group(root),capL=group(head),capR=group(head),
      top=group(root),detail=group(root),extern=group(detail),panel=group(extern);
    const groups={valve:base,shaft:drive,act:head,bkv:top};
    const Y=470;                       // ось привода
    // Трубопровод и ответные фланцы
    for(const k of [-1,1]){
      cylinder(base,cast,84,382,429*k,0,0,'x',76,true);
      cylinder(base,cast,159,35,221*k,0,0,'x',76,true);
      cylinder(base,cast,96,34,255*k,0,0,'x',76,true);
      cylinder(base,graphite,108,3,202*k,0,0,'x',76,true);
      cylinder(base,body,159,35,184*k,0,0,'x',76,true);
      bolts(base,135,12,9.5,124,203*k,0,'x',pi/12);
      for(const x of [141,265])bolts(base,135,12,16,20,x*k,0,'x',pi/12);
    }
    // Корпус крана, разъём корпус — переходник, горловина, нижняя цапфа
    mesh(base,G.lathe([[76,-166],[120,-166],[128,-140],[175,-95],[178,0],[175,95],[128,140],[120,166],[76,166],[76,128],[140,100],[143,0],[140,-100],[76,-128]],72),body,0,0,0,'x',true);
    cylinder(base,body,196,28,-112,0,0,'x',140,true);
    bolts(base,181,10,11,64,-112,0,'x',pi/10);
    cylinder(base,body,72,98,0,207,0,'y',27,true);
    cylinder(base,body,130,22,0,262,0,'y',27,true);
    bolts(base,108,8,9,40,0,268,'y',pi/8);
    cylinder(base,body,64,72,0,-196,0,'y',0,true);
    cylinder(base,body,92,18,0,-238,0,'y',0,true);
    bolts(base,76,6,7,26,0,-240,'y',pi/6);
    mesh(base,G.tube(40,25,40,32),graphite,0,222,0);
    plate(base,'31-XZV-700',112,26,0,-14,178.2,true);
    plate(base,'6″ ANSI 300 · LCC',112,18,0,-42,174.5,true);
    // Шар SS316 с проходом Ø152, сёдла, шток
    const ball=group(base);
    const arc=[];for(let i=0;i<=24;i++){const y=-103+206*i/24;arc.push([Math.sqrt(128*128-y*y),y])}
    mesh(ball,G.lathe([[76,-103],...arc,[76,103]],72),polish,0,0,0,'x');
    block(ball,polish,34,26,60,0,118,0,3);
    cylinder(ball,bright,24,200,0,198,0);
    block(ball,bright,30,14,36,0,293,0,3);
    for(const k of [-1,1]){mesh(base,G.tube(112,80,16,48),bright,108*k,0,0,'x');mesh(base,G.tube(92,80,6,48),ptfe,99*k,0,0,'x')}
    // Кронштейн и муфта
    for(const k of [-1,1])block(drive,metal,14,34,170,92*k,290,0,3,true);
    block(drive,metal,240,14,200,0,280,0,3,true);block(drive,metal,240,14,200,0,306,0,3,true);
    const coupling=group(drive);block(coupling,dark,64,22,64,0,293,0,6);
    // Реечный привод: корпус, удлинённые синие крышки с пружинами
    cylinder(head,alu,140,600,0,Y,0,'x',122,true);
    for(const a of [pi/4,3*pi/4,5*pi/4,7*pi/4])block(head,alu,560,12,12,0,Y+Math.sin(a)*138,Math.cos(a)*138,3,true);
    block(head,alu,260,18,150,0,Y+148,0,4,true);block(head,alu,260,18,150,0,Y-148,0,4,true);
    block(head,alu,46,40,30,-40,Y-95,128,4,true);
    for(const [cap,k] of [[capL,-1],[capR,1]]){
      cylinder(cap,blue,152,14,306*k,Y,0,'x',124,true);
      cylinder(cap,blue,146,414,514*k,Y,0,'x',124,true);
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
    cylinder(shaft,bright,14,100,0,240,0);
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
    const fr=unitFR(frG,frG),bo=unitBooster(boG,boG),sovP=unitSOV(spG,spG),sovR=unitSOV(srG,srG);
    const teeG=group(panel,-390,215,210);block(teeG,bright,26,26,26,0,0,0,3);cylinder(teeG,bright,8,18,0,18,0);
    Object.assign(groups,{fr:frG,booster:boG,sovP:spG,sovR:srG,tee:teeG,pos:posG});
    const T6=(pts)=>hose(panel,bright,5,pts);
    const tubes={
      supply:T6([[-690,30,250],[-620,140,236],[-548,215,214],[-516,215,210]]),
      frTee:T6([[-424,215,210],[-403,215,210]]),
      teeBoost:T6([[-377,215,210],[-336,215,215],[-302,215,220]]),
      teePos:T6([[-390,228,210],[-400,300,198],[-450,360,186],[-470,470,178],[-430,620,160],[-250,680,140],[60,690,120],[300,690,60],[384,755,-40]]),
      posSov:T6([[384,725,-90],[405,700,40],[410,600,175],[415,470,178],[300,330,206],[170,250,205],[102,205,205]]),
      sovSov:T6([[38,205,205],[-48,205,205]]),
      sovBoost:T6([[-112,205,205],[-160,250,214],[-230,318,220],[-250,300,220]]),
      boostAct:T6([[-198,215,220],[-165,255,214],[-118,330,180],[-72,382,142],[-40,388,128]])
    };
    const C=(pts)=>hose(extern,seal,8,pts);
    C([[140,Y+270,0],[158,Y+238,80],[200,Y+170,150],[222,Y-50,192],[230,-160,200]]);
    C([[-140,Y+270,0],[-165,Y+235,-85],[-228,Y+160,-160],[-258,Y-50,-192],[-270,-160,-200]]);
    for(const x of [-80,70])C([[x+34,297,205],[x+48,290,205],[x+52,200,212],[x+52,-160,214]]);
    const flows={};for(const k in tubes)flows[k]=airStream(panel,tubes[k],k==='teePos'||k==='posSov'?14:7,k.length);
    const vents={
      booster:puffs(panel,[-250,180,220],[0,-1,.35],{size:12,reach:90,ref:6}),
      sovP:puffs(panel,[-80,197,240],[0,-.4,1],{size:8}),
      sovR:puffs(panel,[70,197,240],[0,-.4,1],{size:8}),
      pos:puffs(extern,[242,Y+232,-60],[0,-1,.2],{size:7}),
      leak:puffs(head,[-200,Y+120,110],[0,.6,1],{size:9,ref:.3})
    };
    // Среда: этан, пузырьки по оси трубы; внутри шара траектория повёрнута вместе с проходом.
    let phi=pi/2;
    const gas=pipeStream(base,{pts:[[-620,0,0],[620,0,0]],radius:60,size:[6,11.5],gate:[(620-104)/1240,(620+104)/1240],color:0xbfeaff,seed:31,
      warp:(P)=>{if(Math.abs(P.x)<103){const c=Math.cos(phi),s=Math.sin(phi),x=P.x,z=P.z;P.x=x*c+z*s;P.z=-x*s+z*c}}});
    let settle=0;
    function move(s,o,e,dt){
      const r=o.o,th=o.fraction*pi/2,d=94*o.fraction;
      phi=pi/2-th;
      ball.rotation.y=-(th-pi/2);coupling.rotation.y=shaft.rotation.y=arm.rotation.y=-th;
      pistons[0].position.x=-(d+176);pistons[1].position.x=d+176;
      for(const [sp,k] of springs){sp.position.x=(199+d)*k;sp.scale.y=(521-d)/521}
      chamber.scale.y=2*(153+d);chamber.material.opacity=.05+.4*clamp01(r.pAct/5);
      lsb.update({theta:th,shift:s.sim.cfg.bkv.camShiftDeg*pi/180,sensors:r.sensors});
      stretch(link,new T.Vector3(Math.sin(th)*120,Y+202,-Math.cos(th)*120),stub);
      fr.update({set:s.sim.cfg.supply.p,flow:(Math.max(0,r.qRelay)+Math.max(0,r.qB))/8,p:r.pSup});
      bo.update({q:r.qB,sig:r.pSig,out:r.pAct});
      sovP.update({on:r.sovP.energized});sovR.update({on:r.sovR.energized});
      pos.update({sup:r.pSupPos,out:r.pPos});
      const use=Math.max(0,r.qRelay)+Math.max(0,r.qB);
      flows.supply.update(dt,use,6);flows.frTee.update(dt,use,6);
      flows.teeBoost.update(dt,Math.max(0,r.qB),6);flows.teePos.update(dt,Math.max(0,r.qRelay));
      flows.posSov.update(dt,r.q1);flows.sovSov.update(dt,r.q2-r.ex1);
      flows.sovBoost.update(dt,r.q2-r.ex2);flows.boostAct.update(dt,r.qB+r.qBy,6);
      vents.booster.update(dt,-r.qB);vents.sovP.update(dt,r.ex2);vents.sovR.update(dt,r.ex1);
      vents.pos.update(dt,-r.qRelay);vents.leak.update(dt,-r.qLeak);
      gas.update(dt,r.flowRel);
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
    mesh(p,G.lathe([[0,-40],[26,-38],[36,-20],[38,0],[34,22],[22,34],[0,36]],48),bright,0,0,0,'y',true);
    for(const k of [-1,1]){cylinder(p,bright,20,44,44*k,0,0,'x',13,true);hex(p,bright,23,24,74*k,0,0,'x',true)}
    const tg=group(p);tg.rotation.z=.75;
    cylinder(tg,bright,18,52,0,50,0,'y',6,true);hex(tg,bright,17,14,0,82,0,'y',true);
    cylinder(tg,bright,13,66,0,122,0,'y',5,true);cylinder(tg,ink,2.2,2,13.4,125,0,'x');
    mesh(tg,G.lathe([[0,155],[36,155],[41,161],[41,236],[35,244],[0,244]],48),bright,0,0,0,'y',true);
    cylinder(tg,bright,8,14,0,250,0);hex(tg,metal,9,8,0,259,0);
    const tag=plate(ext,'2-NO · PS 16',60,13,-118,152,30,true);tag.rotation.z=.75;
    cylinder(tg,bright,14,4,0,-27,0,'y',10);
    const mov=group(tg);
    cylinder(mov,alu,39,12,0,215,0);cylinder(mov,seal,40,4,0,215,0);
    cylinder(mov,bright,4.5,225,0,102.5,0);cylinder(mov,metal,15,8,0,-6,0);cylinder(mov,ptfe,13,3,0,-11.5,0);
    const spring=mesh(tg,G.spring(27,3,5,50,220),dark,0,160,0);
    const pilot=mesh(tg,G.disc(38,1,0,32),air(),0,228,0,'y',true);
    return {tg,update(A){
      const d=-12*(1-A.x);mov.position.y=d;spring.scale.y=(50+d)/50;
      const top=221+d;pilot.position.y=(top+236)/2;pilot.scale.y=Math.max(1,236-top);
      pilot.material.opacity=.06+.5*clamp01(A.p/6);
    }};
  }
  function buildPart(id){
    const root=group(scene);root.scale.setScalar(.001);
    const unit=group(root),extern=group(root);
    let u,frame,marks,mounts,move,live=()=>false;
    if(id==='fr'){
      u=unitFR(unit,extern);
      for(const k of [-1,1])hose(root,bright,5,[[64*k,0,0],[150*k,0,0]]);
      const path=airStream(root,fake([[-150,0,0],[-40,0,-4],[-24,-38,-16],[0,-68,-22],[20,-50,-12],[0,-56,0],[0,-22,0],[0,-6,0],[12,6,-6],[40,0,-4],[150,0,0]],2.6),16,4);
      let settle=0;
      move=(s,o,e,dt)=>{const r=o.o,q=Math.max(0,r.qRelay)+Math.max(0,r.qB);
        u.update({set:s.sim.cfg.supply.p,flow:q/8,p:r.pSup});path.update(dt,q,6);settle=q>.2?3:Math.max(0,settle-dt)};
      live=()=>settle>0;
      frame={center:.02,r:.42,az:-.5,el:.18};
      marks=[[3,10,(s)=>'Уставка '+String(s.sim.cfg.supply.p).replace('.',',')+' бар'],[62,46,(s,o)=>'Манометр '+o.o.pSup.toFixed(2).replace('.',',')+' бар'],[4,84,'Фильтрующий элемент · стакан']];
      mounts=(s,o,e)=>[[0,.15+.06*e,0],[0,0,.05],[0,-.05-.06*e,0]];
    }else if(id==='booster'){
      u=unitBooster(unit,extern);
      for(const k of [-1,1])hose(root,bright,6,[[62*k,0,0],[150*k,0,0]]);
      hose(root,bright,4,[[0,96,0],[0,180,0]]);
      const sup=airStream(root,fake([[-150,0,0],[-55,0,0],[-22,-8,-12],[0,-16,-10],[22,-8,-12],[55,0,0],[150,0,0]],3),12,5);
      const exh=airStream(root,fake([[150,0,0],[55,0,-4],[14,-6,-8],[0,-18,-4],[0,-34,0],[0,-60,0]],3),9,6);
      const sig=airStream(root,fake([[0,180,0],[0,96,0],[0,62,-6]],2.5),6,7);
      const vent=puffs(root,[0,-42,0],[0,-1,.2],{size:14,reach:90,ref:6});
      let settle=0;
      move=(s,o,e,dt)=>{const r=o.o;u.update({q:r.qB,sig:r.pSig,out:r.pAct});
        sup.update(dt,Math.max(0,r.qB),6);exh.update(dt,Math.max(0,-r.qB),6);sig.update(dt,r.q2-r.ex2);vent.update(dt,-r.qB);
        settle=Math.abs(r.qB)>.2?3:Math.max(0,settle-dt)};
      live=()=>settle>0;
      frame={center:.02,r:.36,az:-.55,el:.2};
      marks=[[3,8,(s,o)=>'Сигнал '+o.o.pSig.toFixed(2).replace('.',',')+' бар'],[60,44,(s,o)=>'Выход '+o.o.pAct.toFixed(2).replace('.',',')+' бар'],[4,86,(s,o)=>o.o.qB<-.2?'Выхлоп открыт':o.o.qB>.2?'Подача открыта':'Клапаны закрыты']];
      mounts=(s,o,e)=>[[0,.06+.05*e,0],[.06,0,0],[0,-.035-.05*e,0]];
    }else if(id==='lsb'){
      u=unitLSB(unit,extern);
      move=(s,o)=>u.update({theta:o.fraction*pi/2,shift:s.sim.cfg.bkv.camShiftDeg*pi/180,sensors:o.o.sensors});
      const mA=(k,t)=>(s,o)=>{const x=o.o.sensors[k];return t+' · '+(x.fault?'обрыв 0':x.i.toFixed(1).replace('.',','))+' мА'};
      frame={center:.0,r:.46,az:-.42,el:.32};
      marks=[[3,62,mA(0,'ЗАКР')],[3,38,mA(1,'ОТКР')],[3,14,mA(2,'№3 PST')],[64,6,(s,o)=>'Купол · '+(o.fraction>.99?'ОТКР':o.fraction<.01?'ЗАКР':'ход')]];
      mounts=(s,o,e)=>[[0,-.034,.06],[0,-.01,.06],[0,.011,.06],[0,.08+.07*e,0]];
    }else{
      u=unitAngle(unit,extern);
      for(const k of [-1,1])cylinder(root,cast,17,70,121*k,0,0,'x',13,true);
      const pil=hose(root,bright,3,[[-178,205,0],[-150,262,30],[-60,282,60],[60,262,60]]);
      const ps=airStream(root,pil,8,9),vent=puffs(root,[60,262,60],[1,.2,0],{size:8});
      const c=Math.cos(.75),sn=Math.sin(.75),seat=[27*sn,-27*c];
      const proc=pipeStream(root,{pts:[[-156,0,0],[-60,-2,0],[-14,-30,0],[seat[0]+6,seat[1]-10,0],[seat[0],seat[1]+4,0],[seat[0]-10,seat[1]+18,0],[24,16,0],[70,4,0],[156,0,0]],radius:8,size:[3,5.5],gate:[.4,.56],color:0x6fe0c8,seed:13});
      let settle=0;
      move=(s,o,e,dt)=>{const A=s.angle;u.update(A);const q=((A.pilot?o.supply:0)-A.p)*3;
        ps.update(dt,q,1);vent.update(dt,-q);proc.update(dt,A.x);settle=A.x>.01||Math.abs(q)>.06?4:Math.max(0,settle-dt)};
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
      for(const [ch,p0,c] of kids)ch.position.set(p0.x,p0.y+(c>28?60:c<-22?-60:0)*e,p0.z);
      extern.position.z=80*e};
    const covers=[];
    root.traverse(a=>{if(a.isMesh && a.material.clippingPlanes && a.material!==lens && !a.isInstancedMesh && !a.material.transparent)covers.push([a,a.material])});
    return {root,move,extern,covers,groups:{},frame,marks,mounts,live};
  }
  // ---------- камера, жесты, кадр ----------
  const assets={};
  const builders={lv:()=>buildLegacy(false),xzv:()=>buildLegacy(true),esd:buildEsd,fr:()=>buildPart('fr'),booster:()=>buildPart('booster'),lsb:()=>buildPart('lsb'),angle:()=>buildPart('angle')};
  const viewOf=s=>s.kind==='esd'?(s.part||'esd'):s.rot?'xzv':'lv';
  let az,el,zoom,pan,dirty=true,last='',active,marksFor;
  function home(id=active){const f=(assets[id]||{}).frame||{az:-.5,el:.22};az=f.az;el=f.el;zoom=1;pan=0;dirty=true}
  function scale(v){zoom=Math.max(.65,Math.min(3.8,zoom*v));dirty=true}
  let touches=new Map();
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,e)};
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
      active=id;assets[id]??=builders[id]();
      for(const k in assets)assets[k].root.visible=k===id;
      home(id);
    }
    const a=assets[id],w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const dt=a.t0==null||s.t<a.t0?0:Math.min(.25,s.t-a.t0);a.t0=s.t;
    const live=a.live(s,o);
    const k=[w,h,mode,labels,o.open,o.shut,s.x.toFixed(5),s.p.toFixed(3),o.supply,s.focus||'',live?s.t:0,
      s.kind==='esd'?[s.o.pSig.toFixed(2),s.o.pPos.toFixed(2),s.o.sensors.map(x=>x.i).join(),s.angle.x.toFixed(4),s.angle.p.toFixed(2)].join():''].join();
    if(!dirty && k===last && !force)return;
    last=k;dirty=false;
    const dpr=Math.min(window.devicePixelRatio,2,1250/Math.max(w,h));
    if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr))renderer.setSize(Math.floor(w*dpr),Math.floor(h*dpr),false);
    const e=mode==='explode'?1:0,cut=mode==='cut';
    section(cut);
    a.extern.visible=!cut && mode!=='xray';
    highlight(a,null);
    for(const [m,original] of a.covers)m.material=mode==='xray'?xglass:original;
    if(mode!=='xray')highlight(a,s.focus);
    a.move(s,o,e,dt);
    const f=a.frame,center=f.center+pan+.095*e*(f.r/1.2);
    camera.aspect=w/h;
    const r=Math.max(f.r,f.r/camera.aspect)*(1+.25*e)/zoom;
    const dist=r/(2*Math.tan(29*pi/360));
    camera.near=Math.max(.005,dist*.02);camera.far=dist*12;
    camera.position.set(dist*Math.cos(el)*Math.sin(az),center+dist*Math.sin(el),dist*Math.cos(el)*Math.cos(az));
    camera.lookAt(0,center,0);camera.updateProjectionMatrix();renderer.render(scene,camera);
    const nodes=syncMarks(a,s,o,mode);
    if(labels){
      // Каждая выноска заново проецируется после движения камеры и механизма.
      const mounts=a.mounts(s,o,e);
      const screen=canvas.getBoundingClientRect();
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
  function view(a,b,z,p=0){az=a;el=b;zoom=z;pan=p;dirty=true}
  function orbit(k){view(az+(k==='ArrowLeft'?-.13:k==='ArrowRight'?.13:0),Math.max(-1.48,Math.min(1.48,el+(k==='ArrowDown'?-.1:k==='ArrowUp'?.1:0))),zoom,pan)}
  return {render,home:()=>home(),scale,view,orbit,get active(){return active},invalidate(){marksFor=null;dirty=true}};
};
