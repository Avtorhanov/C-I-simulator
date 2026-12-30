/*
 * 3D-сцены стендов KOMOTO. Миллиметры под корнем с масштабом 0,001.
 * LV и XZV: фото IMG_2471…2475, 2478, 2479. Габариты условные. Бугель, шкала 30 мм, соединитель и табличка LV — по фото IMG_2471…2473, 3750.
 * 10-XZV-103 (фото IMG_2438, 2449, 2450, 2495, 2497): шаровой кран 6″ ANSI 300, лицо к лицу 403 мм
 * (длинный ряд B16.10), фланец Ø318 × 35 мм, 12 шпилек 3/4″ на Ø270 (B16.5), проход Ø152, шар Ø256.
 * Привод шестерня-рейка с пружинным возвратом, синие удлинённые крышки с пружинами. Делительный радиус
 * шестерни 60 мм: ход реек 94 мм на 90°. Над приводом кронштейн NAMUR, БКВ LSB-3060 и позиционер ASD-5000.
 * Под приводом панель: ФР, тройник, бустер, SOV ПАЗ, SOV РСУ. Внутреннее устройство узлов типовое.
 * ФР, бустер, ESV-31 и ASD-5000 собраны по РЭ и каталогам изготовителя: страницы и условности указаны у каждого узла.
 * Узлы отдельно: ФР, бустер, БКВ, угловой седельный клапан DN25 (НО, пилот 2…10 бар).
 * Среда показана штрихами в проходном сечении, воздух — метками по трубкам и облачками сброса. Скорость условная.
 * Сцена берёт состояние только из моделей. Собственного интегратора положения нет.
 */
// Схема с внутренней стороны крышки ASD-5000: перерисована по фотографии наклейки. Берут 3D-крышка и рабочая панель (core/lab/panels.js).
window.AsdWiring=(()=>{
  const text=[['< IN / OUT >',330,40,30],['HART',110,94,24],['Communicator',110,120,24],['INPUT SIGNAL',110,170,24],['4~20mA',110,196,24],['Monitoring',133,310,24],['(AI, Analog Input)',133,343,24],
    ['(DCS, PLC, Ammeter)',133,376,22],['V',390,272,19],['Power Supply',390,303,22],['12…30Vdc',390,329,22]];
  const ring=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`;
  const sign=(c,x,y,r)=>{const k=r*.62;if(c==='F')text.push(['F',x,y+1,r*1.35]);return ring(x,y,r)+(c==='F'?'':`M${x-k} ${y}H${x+k}`)+(c==='+'?`M${x} ${y-k}V${y+k}`:'')};
  let lines='M228 58H432M24 78H196V136H24ZM24 154H196V210H24ZM24 292H242V394H24ZM496 76H616V388H496ZM556 76V388M496 138H616M496 201H616M496 263H616M496 326H616'
    +'M196 95H316V155Q326 163 316 171V197M196 118H280V163M196 163H386V107H496M196 197H434V169H496'// HART и вход 4–20 мА к клеммам 1 и 2
    +'M232 232H496M232 232V246M218 246H246M223 252H241M228 258H236'+ring(232,248,15)// клемма 3 F — на землю
    +'M242 316H296V271H377M403 271H470V294H496M242 369H496'+ring(390,271,13)// выход 4 и 5: питание 12…30 В и вход АСУ
    +sign('+',220,149,10)+sign('-',220,183,10)+sign('-',357,253,10)+sign('+',421,253,10)+sign('-',262,299,10)+sign('+',262,351,10);
  ['1+','2-','3F','4+','5-'].forEach(([n,c],i)=>{const y=107+62.4*i;text.push([n,526,y+1,34]);lines+=sign(c,586,y,20)});
  return {w:660,h:408,ink:'#050607',sheet:'M18 0H642Q660 0 660 18V390Q660 408 642 408H18Q0 408 0 390V18Q0 0 18 0Z',lines,dots:ring(280,163,7)+ring(316,197,7),text};
})();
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
  // Материалы 10-XZV-103 и узлов
  const body=M.castIron({color:[.43,.45,.47],roughness:.7}), alu=M.aluminium({roughness:.42,color:[.76,.79,.82]}),
    polish=M.chrome({roughness:.12}), black=M.satin({color:[.035,.04,.045],roughness:.62}),
    red=M.paint({color:0xd21f1b}), green=M.paint({color:0x1fae4b}), dim=M.plastic({color:0x2a3138}),
    graphite=M.satin({color:[.09,.09,.095],roughness:.9}), sinter=M.ceramic({color:[.62,.55,.43],roughness:.95}),
    ptfe=M.plastic({color:0xe9e6dc,roughness:.5}), copper=M.copper(),
    yellow=M.paint({color:0xf0b400}), lens=new T.MeshPhysicalMaterial({color:0xf4fbff,transparent:true,opacity:.28,roughness:.05,depthWrite:false});
  lens.clippingPlanes=metal.clippingPlanes;lens.clipIntersection=true;
  const inner=new Map();
  function noCut(mat){
    if(!inner.has(mat)){
      const m=mat.clone();m.clippingPlanes=null;m.side=T.FrontSide;
      if(mat.userData.grain){m.onBeforeCompile=grain;m.customProgramCacheKey=()=>'grain'}
      inner.set(mat,m);
    }
    return inner.get(mat);
  }
  // Дробеструйное литьё: мелкая шагрень по нормали, координаты — миллиметры детали. Вдали гаснет, чтобы не рябило.
  function grain(sh){
    sh.vertexShader='varying vec3 vGrain;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vGrain=position;');
    sh.fragmentShader=`varying vec3 vGrain;
    vec3 grainAt(vec3 p){vec3 i=floor(p),f=fract(p),k=vec3(4375.85,3758.55,2843.27);f=f*f*(3.-2.*f);float q=dot(i,vec3(12.99,78.23,37.72));
     #define GR(d) fract(sin(q+(d))*k)
     return mix(mix(mix(GR(0.),GR(12.99),f.x),mix(GR(78.23),GR(91.22),f.x),f.y),mix(mix(GR(37.72),GR(50.71),f.x),mix(GR(115.95),GR(128.94),f.x),f.y),f.z)-.5;}
    `+sh.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    {vec3 g=vGrain*1.1;float far=length(fwidth(g));if(far<1.2)normal=normalize(normal+grainAt(g)*.13*(1.-smoothstep(.4,1.2,far)));}`);
  }
  // Прозрачные объёмы и частицы режутся тем же сечением, что и корпуса.
  function clipped(m){m.clippingPlanes=metal.clippingPlanes;m.clipIntersection=true;return m}
  const unseen=m=>{m.userData.skip=true;return m};
  const air=()=>unseen(clipped(new T.MeshStandardMaterial({color:0x58a8ff,transparent:true,opacity:0,depthWrite:false,roughness:.4,emissive:0x0d3f86,emissiveIntensity:.5})));
  // Имя детали для экрана «Детали»; вложенная названная деталь в состав внешней не входит.
  let dirty=true;// кадр устарел: детали просят перерисовку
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
      (a.userData.nuts??=[]).push([g,d.toArray()]);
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
  // Одна геометрия из нескольких: болт с головкой и стержнем рисуется одним вызовом.
  function fuse(...list){
    const P=[],N=[],U=[],I=[];
    for(const g of list){const k=P.length/3,{position:p,normal:n,uv}=g.attributes;P.push(...p.array);N.push(...n.array);U.push(...(uv?uv.array:new Array(p.count*2).fill(0)));
      if(g.index)for(const i of g.index.array)I.push(k+i);else for(let i=0;i<p.count;i++)I.push(k+i);g.dispose()}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);return g;
  }
  // len — стержень болта вдоль −оси, при len < 0 вдоль +оси. Он виден, когда болт отвернут.
  function bolts(p,r,n,size,h,x,y,axis='y',phase=pi/8,z=0,len=0){
    const g=group(p,x,y,z);
    if(axis==='x')g.rotation.z=-pi/2;
    const head=new T.CylinderGeometry(size,size,h,6),L=job?0:Math.abs(len);
    const geo=L?fuse(head,new T.CylinderGeometry(size*.56,size*.56,L,12).translate(0,-Math.sign(len)*(h+L)/2,0)):head;
    for(let i=0;i<n;i++){
      const a=i*2*pi/n+phase;
      mesh(g,geo,metal,Math.sin(a)*r,0,Math.cos(a)*r,'y',true);
    }
    return g;
  }
  // ---------- разборка: шаги для core/dismantle.js ----------
  const X1=[1,0,0],X0=[-1,0,0],Y1=[0,1,0],Y0=[0,-1,0],Z1=[0,0,1];
  // Крепёж отпускают крест-накрест.
  const cross=l=>{const n=l.length,h=n>>1;return n%2?l:l.flatMap((_,i)=>i%2?[]:[l[i/2],l[i/2+h]])};
  // Полные смещения узлов до мест на «столе»: рядами по n от точки at, в осях root.
  function laydown(root,list,at,{n=4,dx=26,dz=26,dy=0}={}){
    root.updateMatrixWorld(true);const box=new T.Box3(),v=new T.Vector3();
    return list.map((o,i)=>{root.worldToLocal(box.setFromObject(o).getCenter(v));return [at[0]+i%n*dx-v.x,at[1]+Math.floor(i/n)*dy-v.y,at[2]+Math.floor(i/n)*dz-v.z]});
  }
  const nutStep=(id,name,tubes,o={})=>{const l=tubes.flatMap(t=>t.userData.nuts||[]);return {id,name,kind:'screw',objs:l.map(v=>v[0]),axis:l.map(v=>v[1]),out:3.4*tubes[0].userData.r,turns:4,
    text:'Удерживая штуцер вторым ключом, отверните накидные гайки: они остаются на трубке.',...o}};
  // Прибор, у которого что-то снято, стоит без воздуха и питания: стрелки на нуле, механизм в положении отказа. k — доля перехода.
  function calmed(s,o,k){
    const q=1-k,p=Object.create(s),low=(r,skip='')=>{const c={...r};for(const n in c)if(typeof c[n]==='number'&&!skip.includes(n))c[n]*=q;return c};
    for(const n of ['x','p','q','qBy'])if(typeof s[n]==='number')p[n]=s[n]*q;
    p.manual=0;p.pull=false;p.load=0;p.sovSide='R';
    if(s.angle)p.angle={...s.angle,x:s.angle.x*q,p:s.angle.p*q};
    const c=s.sim?.cfg;if(c)p.sim={cfg:{...c,supply:{...c.supply,p:c.supply.p*q}}};
    const n={...o,fraction:o.fraction*q,supply:(o.supply||0)*q,feed:(o.feed||0)*q};
    // Штурвал дублёра держит подхваченный шток и без воздуха.
    if(s.kind==='manual')p.x=Math.min(s.wheel,s.lift?Math.max(p.x,s.wheel):p.x);
    if(o.o)n.o={...low(o.o),sovR:{...o.o.sovR,pass:false},sovP:{...o.o.sovP,pass:false}};
    return [p,n];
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
  const geometryCache=new Map(), sectionFinish=new T.MeshBasicMaterial({color:MachineKit.WALL,toneMapped:false});
  // Те же белый цвет и штриховка, что у срезов в kit.js.
  sectionFinish.onBeforeCompile=sh=>{
   sh.vertexShader="varying vec3 cutXYZ;\n"+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n cutXYZ=(modelMatrix*vec4(transformed,1.)).xyz;');
   sh.fragmentShader="varying vec3 cutXYZ;\n"+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float hs=(cutXYZ.x+cutXYZ.y)*.7071/.012;
    diffuseColor.rgb*=.84+.16*smoothstep(0.,.08,abs(fract(hs)-.5)-.42);`);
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
  // Сидельный клапан с бугелем и мембранным приводом: один и тот же на 10-LV-101 и на комплексе с ручным дублёром.
  // percent — шкала хода в процентах, rod — радиус отверстия в куполе под шток дублёра, drop — на сколько палец обратной связи ниже соединителя.
  function globeUnit(base,drive,head,cover,{no='10-LV-101',percent=false,rod=0,drop=0,grow=0}={}){
    const valve=[casting(base,'globe',cast),mesh(base,G.tube(34,27,12,64),brass,0,-6,0,'y',true)];
    const bonnet=group(base),bonnetBolts=bolts(base,62,8,8,11,0,124.5,'y',pi/8,0,34);tag(bonnet,'Крышка клапана с сальником');
    casting(bonnet,'bonnet',cast);cylinder(bonnet,graphite,12,40,0,139,0,'y',8.4,true);
    const yokeNut=ferrule(drive,0,182,34,17,'y',12),lugsOf=[];
    // Бугель — отливка по фото: ноги сходятся к кольцу на горловине крышки. В разрезе она целая: внутри бугеля всё видно и так.
    const yoke=casting(drive,'lvYoke',blue);yoke.userData.section=null;
    // grow — удлинённый бугель: ноги между y = 240 и 340 прямые, верх сдвинут вверх. На столько же подняты привод (head) и его шток.
    if(grow){const done=new Map();for(const o of yoke.children){let g=done.get(o.geometry);if(!g){g=o.geometry.clone();const p=g.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)>300)p.setY(i,p.getY(i)+grow);g.boundingBox=g.boundingSphere=null;done.set(o.geometry,g)}o.geometry=g}}
    // Прилив на левой ноге держит шкалу хода 30 мм, шкала на двух винтах в пазах: при настройке её сдвигают.
    const steel=bright;{const s=rounded(44,92,7,T.Shape,-79,262);mesh(drive,extruded(s,8,1,2),blue,0,0,8)}
    {const s=rounded(25,66,.8,T.Shape,-70.5,262);for(const y of [246,277])s.holes.push(rounded(4,12,1.9,T.Path,-76.5,y));mesh(drive,extruded(s,1.2),steel,0,0,17.2)}
    decal(drive,25,66,-70.5,262,18.55,(g,W,H)=>{
      g.fillStyle='#d3d6d7';g.fillRect(0,0,W,H);g.clearRect(W/2-8*W/25,H/2-(284-262)*W/25,4*W/25,14*W/25);g.clearRect(W/2-8*W/25,H/2-(253-262)*W/25,4*W/25,14*W/25);const u=W/25,Y=y=>H/2-(y-262)*u,X=x=>W/2+(x+70.5)*u;g.strokeStyle=g.fillStyle='#8e2f2c';g.lineWidth=.35*u;g.strokeRect(X(-70.6),Y(286),12.2*u,48*u);
      if(percent){g.font='700 '+3.6*u+'px Arial,sans-serif';for(let i=0;i<=10;i++){const l=i%5===0?6:3.6,y=Y(244+3*i);g.beginPath();g.moveTo(X(-58.4),y);g.lineTo(X(-58.4-l),y);g.stroke();if(i%5===0)g.fillText(String(i*10),X(-69.4),y,7.6*u)}}
      else for(let i=0;i<=30;i++){const l=i%10===0?9.5:i%5===0?7:4.4;g.beginPath();g.moveTo(X(-58.4),Y(244+i));g.lineTo(X(-58.4-l),Y(244+i));g.stroke()}
      g.font='600 '+3.5*u+'px Arial,sans-serif';g.fillText('OPEN',X(-64.5),Y(280.6),11*u);g.fillText('SHUT',X(-64.5),Y(240.4),11*u);g.font='600 '+3.9*u+'px Arial,sans-serif';g.fillText(percent?'%':'30 mm',X(-71),Y(232.4),15*u)},{px:400,clip:false});
    for(const y of [246,277]){cylinder(drive,bright,5.6,1,-76.5,y,18.9,'z');screwZ(drive,-76.5,y,19.4,4.2,8)}
    // Заводская табличка на левой ноге
    {const s=block(drive,bright,1.4,86,40,-110.6,296,0,.4);for(const y of [259,333])for(const z of [-16,16])cylinder(drive,metal,1.8,1.2,-111.6,y,z,'x')}
    // Нажимная втулка сальника на двух шпильках внутри гайки бугеля
    const follower=group(base);tag(follower,'Нажимная втулка сальника');      const stem=group(base);tag(stem,'Шток с плунжером');
    cylinder(stem,bright,8,225,0,133.5,0);
    mesh(stem,G.lathe([[0,-3],[10,-3],[13,0],[33,0],[34,2],[34,9],[22,19],[8,21],[0,21]]),bright);
    // Фланец сальника: овал со шпильками, гайки сверху.
    {const s=rounded(31,17,8.4);s.holes.push(new T.Path().absarc(0,0,8.4,0,2*pi));mesh(follower,extruded(s,6,.6),cast,0,190,0,'y',true).rotation.x=-pi/2;mesh(follower,G.tube(11,8.4,22,40),cast,0,180,0,'y',true);
     for(const x of [-12.2,12.2]){hex(follower,metal,4,4,x,199,0,'y',true);thread(follower,metal,2.3,176,206,{x})}}
    // Гайка бугеля с пазами под ключ
    for(let i=0;i<6;i++){const a=i*pi/3,b=block(drive,metal,11,12,6,34.5*Math.sin(a),182,34.5*Math.cos(a),1);b.rotation.y=a;lugsOf.push(b)}
    const clamp=group(stem),clampBolts=group(stem);tag(clamp,'Соединитель штоков');
    // Соединитель: две половины с отлитым указателем, болты утоплены в шестигранные гнёзда.
    {const outline=()=>{const s=new T.Shape();s.moveTo(-22,-21);s.lineTo(20,-21);s.absarc(20,-15,6,-pi/2,0);s.lineTo(26,15);s.absarc(20,15,6,0,pi/2);s.lineTo(-20,21);s.absarc(-20,15,6,pi/2,pi);s.lineTo(-26,14);s.lineTo(-55.5,.6);s.lineTo(-55.5,-.6);s.lineTo(-26,-5);s.lineTo(-26,-17);s.absarc(-22,-17,4,pi,1.5*pi);return s};
     const nest=(s,x,y)=>{const h=new T.Path();for(let i=0;i<6;i++){const a=i*pi/3+pi/6,v=[x+7.6*Math.cos(a),y+7.6*Math.sin(a)];i?h.lineTo(...v):h.moveTo(...v)}h.closePath();s.holes.push(h)};
     for(const k of [1,-1]){const half=group(clamp,0,244,0);if(k<0)half.rotation.x=pi;const s=outline();for(const x of [-16,16])for(const y of [-12.5,12.5])nest(s,x,y);
       const o=mesh(half,extruded(s,5,.8,2),body,0,0,14.4),q=mesh(half,extruded(outline(),12,.8,2),body,0,0,1.6);if(k<0)for(const m of [o,q]){m.scale.y=-1;m.geometry=flipped(m.geometry)}}
     block(clamp,dark,45,7.4,.8,3,244,20.4,.1);
     // Рычаг обратной связи на двух болтах в пазу: палец входит в вилку позиционера.
     const s=rounded(74,9,4.4,T.Shape,33,244);s.holes.push(rounded(20,4.4,2.1,T.Path,52,244));mesh(clamp,extruded(s,3,.3,1),bright,0,0,20.8);
     for(const x of [2,20]){cylinder(clamp,metal,6.4,1.4,x,244,24.8,'z');hex(clamp,metal,5.4,4.4,x,244,27.6,'z')}
     if(drop)mesh(clamp,extruded(rounded(11,drop+11,4.4,T.Shape,62,244-drop/2),3,.3,1),bright,0,0,24.2);cylinder(clamp,metal,5,5,62,244-drop,drop?29:26,'z');cylinder(clamp,bright,2.6,drop?21:24,62,244-drop,drop?39.5:38,'z')}
    for(const x of [-16,16])for(const y of [-12.5,12.5])mesh(clampBolts,fuse(new T.CylinderGeometry(6,6,4.6,6),new T.CylinderGeometry(3.4,3.4,30,12).translate(0,-17,0)),bright,x,244+y,17.6,'z');
    casting(head,'diaphragm',blue);
    port(head,161,185,426,10,14);ferrule(head,175,426,17,10);
    {// Купол: ровная стенка, скругление 34 мм, чуть выпуклый верх.
     const arc=(R,r,y)=>Array.from({length:10},(_,i)=>[R-r+r*Math.cos(i*pi/18),y+r*Math.sin(i*pi/18)]),out=arc(145,32,546),inn=arc(137,24,546).reverse();
     mesh(cover,G.lathe([[137,492],[145,492],...out,[60,581],...(rod?[[rod,582],[rod,574]]:[[0,582],[0,574]]),[60,573],...inn]),blue,0,0,0,'y',true)}
    for(const y of [474,487])cylinder(y===474?head:cover,blue,175,10,0,y,0,'y',136,true);
    cylinder(head,seal,174,3,0,480.5,0,'y',134,true);
    const caseNuts=bolts(head,160,14,8,11,0,463.5),caseBolts=bolts(cover,160,14,8,11,0,497.5,'y',pi/8,0,40),yokeBolts=bolts(head,62,6,7,8,0,385,'y',0,0,26);
    const membrane=group(head);tag(membrane,'Мембранный узел');
    const diaphragm=mesh(head,G.lathe([[119,0],[136,24],[136,28],[119,5]],64),signal,0,454,0,'y',true);
    cylinder(membrane,bright,8,100+grow,0,404-grow/2,0);
    // Ступенчатая втулка штока привода и резьбовая шпилька с контргайкой в соединителе
    cylinder(membrane,metal,17,54,0,346-grow,0);cylinder(membrane,metal,13.4,13,0,313-grow,0);thread(membrane,dark,6.4,246-grow,308-grow);hex(membrane,metal,11,8,0,271-grow,0);cylinder(membrane,metal,14,2,0,266-grow,0);cylinder(membrane,signal,119,6,0,454,0,'y',0,true);
    cylinder(membrane,cast,118,10,0,462,0,'y',0,true);
    const volume=mesh(head,G.disc(136,1,0,60,10),air(),0,430,0,'y',true);
    const inlet=trail(head,0x68cbff,7,2.4,6);
    const springs=[];
    for(let i=0;i<6;i++)springs.push(mesh(head,G.spring(21,3.8,5,100,100),dark,79*Math.cos(i*pi/3),467,79*Math.sin(i*pi/3)));
    // Табличка прибора — карточка 42 × 46 мм на четырёх заклёпках, прямо на нижней части крышки привода. Без марки изготовителя и номеров заказа.
    const badge=group(cover),turn=.6;tag(badge,'Табличка привода');
    mesh(badge,new T.CylinderGeometry(145.8,145.8,46,24,1,true,turn-.145,.29),bright,0,521,0);
    for(const a of [-1,1])for(const y of [500.6,541.4]){const q=group(badge);q.rotation.y=turn+a*.128;cylinder(q,metal,1.1,1.2,0,y,146.2,'z')}
    decal(badge,40,44,0,521,0,(g,W,H)=>{
      const k=W/90;g.fillStyle='#a9adaf';g.fillRect(0,0,W,H);g.strokeStyle='#15181b';g.fillStyle='#101316';g.lineWidth=.7*k;g.strokeRect(1.5*k,1.5*k,W-3*k,H-3*k);
      g.font='700 '+7*k+'px Arial,sans-serif';g.fillText('CONTROL VALVE',W/2,11*k);
      [['Tag. No',no],['Ex marking','1Ex ia IIC T6 Gb'],['Protective Class','IP65'],['Climatic Design','−50 DegC'],['Output Signal','HART Protocol'],['Model No.','AO-3607'],['Travel','30 mm']].forEach(([a,b],i)=>{const y=(22.5+i*10.8)*k;
        g.font='600 '+5*k+'px Arial,sans-serif';g.textAlign='left';g.fillText(a,6*k,y,34*k);g.strokeRect(41*k,y-4.4*k,43*k,8.8*k);g.textAlign='center';g.font='700 '+5.4*k+'px Arial,sans-serif';g.fillText(b,62.5*k,y+.3*k,41*k)})},{clip:false,arc:145.95,at:turn});
    return {valve,bonnet,bonnetBolts,yokeNut,lugsOf,follower,stem,clamp,clampBolts,caseNuts,caseBolts,yokeBolts,membrane,diaphragm,volume,inlet,springs,badge};
  }
  function buildLegacy(rot,only=false){
    const root=group(scene);root.scale.setScalar(.001);
    const base=group(root),drive=group(root),head=group(root),detail=group(root);
    const cover=group(head), extern=group(detail);
    const flange=rot?77:153,F=rot?215:89,spools=[],valve=[];
    for(const sign of [-1,1]){
      const spool=group(base);spool.userData.pull=sign;
      spool.scale.x=sign;spools.push(spool);
      casting(spool,rot?'discPipe':'globePipe',cast);
      for(const x of [flange-31.5,flange+31.5])bolts(spool,F-15,rot?12:8,rot?12:9,13,x,0,'x',pi/(rot?12:8));
      if(rot&&sign>0)bolts(spool,F-15,12,8,104,0,0,'x',pi/12);
      
    }
    let move,sig,strip;const kip={};
    tag(root,'Прочее',base,rot?'Корпус затвора':'Корпус клапана',drive,'Бугель',head,rot?'Цилиндр':'Мембранный привод',cover,rot?'Пружинный блок':'Крышка привода',extern,'Навесные приборы',spools,'Патрубки с фланцами');
    if(!rot){
      const lv=globeUnit(base,drive,head,cover),{bonnet,bonnetBolts,yokeNut,lugsOf,follower,stem,clamp,clampBolts,caseNuts,caseBolts,yokeBolts,membrane,diaphragm,volume,inlet,springs,badge}=lv;valve.push(...lv.valve);let prevX=.5;
      if(!only){
      const unit=kip.unit=group(extern),shelf=kip.shelf=group(extern),cable=kip.cable=group(extern),gland=kip.gland=group(extern);
      tag(unit,'Позиционер с фильтром',cable,'Кабель 4–20 мА',gland,'Гайка кабельного ввода',shelf,'Полка с коробкой');
      // Прибор тот же, что на стенде и на комплексе: unitPositioner. Кронштейн держат два болта сбоку в стойку бугеля.
      kip.pos=unitPositioner(group(unit,95,260,62));
      block(unit,cast,225,3,128,136,319,104,1);for(const y of [214,302])block(unit,metal,16,36,48,96,y,46);
      block(unit,bright,176,150,4,240,232,54,2);
      // Вилка обратной связи: две щёки, между ними ходит палец рычага.
      const arm=kip.arm=group(unit,116,259,45);cylinder(arm,bright,5,16,0,0,8,'z');cylinder(arm,metal,8,4,0,0,0,'z');
      {const s=rounded(82,13,3,T.Shape,-34,0);s.holes.push(rounded(56,5.6,2.6,T.Path,-42,0));mesh(arm,extruded(s,2.4,.2,1),bright,0,0,-1.2)}
      kip.bolts=[215,300].map(y=>mesh(extern,fuse(new T.CylinderGeometry(8,8,8,6),new T.CylinderGeometry(4.6,4.6,30,12).translate(0,-19,0)),metal,108,y,34,'x'));
      // Воздух: фильтр у штуцера SUP, выход OUT1 обходит козырёк и идёт к штуцеру привода.
      // Фильтр-регулятор тот же, что на своём стенде, исполнение ¼″: SUP справа, OUT к позиционеру.
      const frG=group(unit,308,228,88),frX=group(frG);frG.scale.setScalar(.72);frG.rotation.y=frX.rotation.y=pi;
      const reg=unitFR(frG,frX);reg.update({set:4.5,flow:0,p:4.5});bake(frG);// здесь у него ходит только стрелка
      pipe(unit,bright,4,[[270,228,88],[252,228,88],[252,228,81.5],[232,228,81.5]],{R:3});
      pipe(unit,bright,4,[[346,228,88],[372,228,88]],{ends:[0,0]});
      sig=pipe(extern,bright,4,[[232,292,81.5],[266,292,81.5],[266,292,0],[266,426,0],[185,426,0]]);
      // Кабель 4–20 мА: ввод слева, петля вниз, коробка на полке бугеля.
      hex(gland,metal,10,8,-26,237.5,114,'x');
      pipe(cable,seal,5.5,[[-20,237.5,114],[-62,237.5,114],[-62,148,114],[201,148,114]],{R:26,ends:[0,0]});
      hex(cable,metal,10,8,197,148,114,'x');
      block(shelf,metal,215,5,40,157,178.5,72,1.5);junction(shelf,231,148,112,62,54,44);
      kip.reg=reg;
      }
      move=(s,o,e,dt)=>{
        badge.visible=extern.visible||e>0;
        const motion=(s.x-prevX)/Math.max(dt,.001);
        prevX=s.x;inlet(dt,e?0:motion,[[184,426],[107,426],[76,430]]);
        volume.position.y=430+15*s.x;volume.scale.y=42+30*s.x;
        volume.material.opacity=.04*Math.min(1,s.p*9)+.25*s.x;
        diaphragm.position.y=454+30*s.x;diaphragm.scale.y=Math.max(.08,(26-30*s.x)/26);

        stem.position.y=30*s.x;
        membrane.position.y=30*s.x;
        for(const a of springs){a.position.y=467+30*s.x;a.scale.y=1-.30*s.x}
        if(!only){kip.pos.update({out:s.p,sup:o.supply,sp:clamp01((s.input-4)/16),x:s.x,mA:s.input,dead:s.fault==='loop'});kip.reg.needle.rotation.z=2.3-4.6*o.supply/10;kip.arm.rotation.z=-Math.atan2(30*s.x-15,54)}
        // Корпус уходит вниз, седло остаётся на полпути: видны плунжер и посадочная поверхность.
        valve[0].position.y=-165*e;valve[1].position.y=-6-52*e;for(const a of spools)a.position.set(a.userData.pull*95*e,-165*e,0);
        drive.position.y=e*37;head.position.y=e*90;cover.position.y=e*115;
        detail.position.x=86*e;detail.position.z=75*e;
      };
      // Порядок — по близкому по устройству: Fisher 667 (D100310X012), с. 13–14, и ES (D100397X012), с. 8 и 12.
      strip=()=>{
        const lower=[...head.children].filter(o=>![cover,membrane,diaphragm,volume,caseNuts,yokeBolts,...springs].includes(o)&&!o.userData.flow),
          yoke=[...drive.children].filter(o=>o!==yokeNut&&!lugsOf.includes(o)),l=o=>cross([...o.children]),cn=l(caseNuts),cb=l(caseBolts),yb=l(yokeBolts),bb=l(bonnetBolts),n=(...a)=>only?a.filter(v=>v!=='kip'):a;
        const outside=only?[]:[
          {id:'gland',name:'Гайка кабельного ввода',kind:'thread',objs:[kip.gland],axis:X0,turns:4,out:16,text:'Снимите питание петли и отверните наружную гайку ввода: она остаётся на кабеле.'},
          {id:'cable',name:'Кабель 4–20 мА',kind:'plug',objs:[kip.cable,kip.gland],axis:X0,out:42,away:[230,-320,0],needs:['gland'],text:'Снимите крышку, отсоедините жилы и вытяните кабель из ввода.'},
          nutStep('nuts','Накидные гайки трубки',[sig]),
          {id:'tube',name:'Трубка к приводу',kind:'slide',objs:[sig,...sig.userData.nuts.map(v=>v[0])],move:[70,0,0],away:[-150,330,0],needs:['nuts'],text:'Снимите трубку выхода позиционера целиком, не сгибая.'},
          {id:'kipBolts',name:'Болты кронштейна позиционера',kind:'screw',objs:kip.bolts,axis:X1,out:44,away:laydown(root,kip.bolts,[420,-60,60],{dx:30}),needs:['tube'],text:'Отверните два болта сбоку, позиционер придерживайте.'},
          {id:'kip',name:'Позиционер с фильтром',kind:'slide',objs:[kip.unit],move:[60,0,120],away:[330,430,0],needs:['cable','kipBolts'],text:'Снимите позиционер с фильтром и кронштейном в сборе.'}];
        return {id:only?'plug':'lv',source:'Порядок по близким конструкциям: Fisher 667, D100310X012, с. 13–14; Fisher ES, D100397X012, с. 8 и 12. Для этого клапана условно',
          prep:'вывести клапан из работы, сбросить давление и слить среду, перекрыть и стравить воздух.',steps:[...outside,
          {id:'caseNuts',name:'Гайки корпуса мембраны',kind:'screw',objs:cn,axis:Y0,turns:5,out:20,ms:2400,away:laydown(root,cn,[-460,-70,150],{n:7}),needs:n('kip'),text:'Пружины сжаты. Отпускайте гайки понемногу и крест-накрест, пока верхняя крышка не освободится.'},
          {id:'caseBolts',name:'Болты корпуса мембраны',kind:'screw',objs:cb,axis:Y1,turns:4,out:56,ms:2400,away:laydown(root,cb,[-460,-50,220],{n:7}),needs:['caseNuts'],text:'Выньте болты разъёма вверх.'},
          {id:'cover',name:'Крышка привода',kind:'lift',objs:[cover],move:[0,130,0],away:[-400,0,0],needs:['caseBolts'],text:'Снимите верхнюю крышку, когда пружины полностью разжаты.'},
          {id:'springs',name:'Пружины привода',kind:'lift',objs:springs,move:[0,170,0],away:[-400,130,0],needs:['cover'],text:'Выньте шесть пружин.'},
          {id:'clampBolts',name:'Болты соединителя',kind:'screw',objs:[...clampBolts.children],axis:Z1,turns:6,out:46,away:laydown(root,[...clampBolts.children],[380,-70,150],{dx:30}),needs:['springs'],text:'Соединитель штоков разжимают только без усилия пружин.'},
          {id:'clamp',name:'Соединитель штоков',kind:'slide',objs:[clamp],move:[0,0,120],away:[420,-170,60],needs:['clampBolts'],text:'Разведите половины и снимите соединитель с указателем хода.'},
          {id:'membrane',name:'Мембранный узел',kind:'lift',objs:[membrane,diaphragm],also:[volume],move:[0,270,0],away:[400,150,0],needs:['clamp'],text:'Выньте мембрану с тарелкой и штоком, не повредите резьбой уплотнение втулки.'},
          {id:'yokeBolts',name:'Винты нижнего корпуса',kind:'screw',objs:yb,axis:Y1,turns:5,out:120,away:laydown(root,yb,[380,-70,190],{n:6}),needs:['membrane'],text:'Отверните винты внутри нижнего корпуса.'},
          {id:'case',name:'Нижний корпус мембраны',kind:'lift',objs:lower,move:[0,100,0],away:[400,-130,0],needs:['yokeBolts'],text:'Снимите нижний корпус с бугеля.'},
          {id:'yokeNut',name:'Гайка бугеля',kind:'thread',objs:[yokeNut,...lugsOf],axis:Y1,pivot:[0,182,0],turns:4,out:26,move:[0,240,0],away:[400,-60,150],needs:['case'],text:'Отверните гайку и снимите её через шток клапана.'},
          {id:'yoke',name:'Бугель',kind:'lift',objs:yoke,also:only?[]:[kip.shelf],move:[0,110,0],away:[-400,0,0],needs:n('yokeNut','kip'),text:'Снимите бугель с крышки клапана.'},
          {id:'bonnetBolts',name:'Гайки крышки клапана',kind:'screw',objs:bb,axis:Y1,turns:5,out:50,away:laydown(root,bb,[380,-70,230],{n:8}),needs:['yoke'],text:'Убедитесь, что давления нет. Сначала ослабьте гайки на 3 мм, затем отверните полностью.'},
          {id:'bonnet',name:'Крышка клапана с сальником',kind:'lift',objs:[bonnet,follower],move:[0,170,0],away:[400,30,0],needs:['bonnetBolts'],text:'Поднимите крышку по штоку. Следите, чтобы плунжер не упал на седло.'},
          {id:'stem',name:'Шток с плунжером',kind:'lift',objs:[stem],away:[0,190,0],needs:['bonnet'],text:'Выньте плунжер со штоком, берегите посадочную поверхность.'},
          {id:'seat',name:'Седло',kind:'thread',objs:[valve[1]],axis:Y1,turns:4,out:26,away:[0,150,0],needs:['stem'],text:'Отверните и выньте седло.'}]};
      };
    }else{
      casting(base,'butterfly',cast);
      const seat=cylinder(base,seal,150,22,0,0,0,'x',146,true);
      const shaft=group(base),axle=group(shaft),pins=group(shaft);tag(shaft,'Диск с валом');
      const plateD=cylinder(shaft,bright,145,21,0,0,0,'x');
      cylinder(axle,metal,22,669,0,182,0);
      for(const y of [-70,0,70])cylinder(pins,bright,6,50,0,y,0,'x');
      cylinder(base,metal,94,22,0,262,0,'y',26,true);cylinder(drive,metal,94,22,0,285,0,'y',26,true);
      const legBolts=bolts(drive,78,10,11,14,0,303,'y',pi/8,0,48);
      cylinder(drive,metal,45,103,0,346,0,'y',26,true);
      cylinder(drive,cast,112,16,0,390,0,'y',30,true);
      const Y=491;
      casting(head,'yoke',blue,0,Y);
      cylinder(head,blue,107,21,0,410,0,'y',31,true);
      const barrel=group(head),lid=group(head);bolts(barrel,115,8,5,290,-255,Y,'x');tag(barrel,'Гильза цилиндра',lid,'Торцевая крышка цилиндра');
      cylinder(barrel,blue,108,270,-255,Y,0,'x',99,true);
      cylinder(lid,blue,124,19,-399.5,Y,0,'x',11,true);cylinder(head,blue,124,19,-111.5,Y,0,'x',23,true);
      const lidNuts=bolts(head,115,8,10,14,-415.5,Y,'x');bolts(head,115,8,10,14,-95.5,Y,'x');
      // Фланец пружинного блока на восьми болтах.
      cylinder(cover,blue,86,7,123.5,Y,0,'x',65,true);const canBolts=bolts(cover,79,8,5,6,130,Y,'x',pi/8,0,22);
      cylinder(cover,blue,72,296,268,Y,0,'x',65,true);
      cylinder(cover,blue,78,15,423.5,Y,0,'x',0,true);
      cylinder(head,blue,83,18,111,Y,0,'x',20,true);
      const slide=group(head);tag(slide,'Поршень со штоком');
      cylinder(slide,cast,98,28,-251,Y,0,'x');
      cylinder(slide,seal,99,10,-251,Y,0,'x');
      cylinder(slide,bright,14,462,-20,Y,0,'x');
      const push=cylinder(slide,metal,61,14,210,Y,0,'x');
      const spring=mesh(head,G.spring(43,7,8,200,170),gold,217,Y,0,'x');
      const crank=group(head,0,Y,0);tag(crank,'Кривошип');
      cylinder(crank,brass,38,103,0,0,0);
      block(crank,brass,32,28,92,0,0,37);
      const fork=[block(slide,metal,25,29,60,0,Y,26),cylinder(slide,metal,12,53,0,Y,52)];
      port(lid,-437,-409,491,11,17);ferrule(lid,-421,Y,20,11);
      const inlet=trail(head,0x78cdff,10,4,10);
      const volume=mesh(head,G.disc(98,1,0,60),air(),-342,Y,0,'x',true);
      let prevX=.5;
      if(!only){
      const bkv=kip.bkv=group(extern),sov=kip.sov=group(extern),cable=kip.cable=group(extern),gland=kip.gland=group(extern);
      tag(bkv,'Блок концевых выключателей',sov,'Соленоид',cable,'Кабель соленоида',gland,'Гайка кабельного ввода');
      block(bkv,metal,222,10,225,0,587,0);
      block(bkv,metal,242,9,224,0,724,7);
      block(bkv,metal,224,142,8,0,655,-100);
      block(bkv,metal,112,12,86,0,597,0);
      block(bkv,blue,147,78,106,0,641,0,12);
      cylinder(bkv,bright,41,12,0,685,0);
      const pointer=group(bkv,0,696,0);
      block(pointer,gold,66,10,16,0,0,0);
      plate(bkv,'2 × SPDT',109,28,0,650,54);
      const zso=block(bkv,signal,44,10,5,32,621,54);
      const zsc=block(bkv,gold,44,10,5,-32,621,54);
      const bolt=(x,y,z,axis,l=46)=>mesh(extern,fuse(new T.CylinderGeometry(8,8,7,6),new T.CylinderGeometry(4.6,4.6,l,12).translate(0,-3.5-l/2,0)),metal,x,y,z,axis);
      kip.bkvBolts=[[-90,86],[90,-60],[90,86],[-90,-60]].map(([x,z])=>bolt(x,595.5,z,'y',30));
      kip.sovBolts=[[-60,560],[66,500],[66,560],[-40,500]].map(([x,y])=>bolt(x,y,151.5,'z'));
      block(sov,cast,150,80,54,2,530,121,7);
      cylinder(sov,dark,26,82,80,534,130,'x');
      cylinder(sov,metal,26,90,-99,527,133);
      cylinder(sov,brass,12,46,-84,527,133,"x");
      const dial=gauge(sov,-100,542,158,22);
      // Воздух: вдоль цилиндра на высоте его оси и в торцевой штуцер.
      sig=pipe(extern,bright,5,[[-124,Y,138],[-462,Y,138],[-462,Y,0],[-436,Y,0]]);
      saddle(extern,-255,Y,138,18,107);
      // Кабель катушки: прямо в коробку на корпусе пружины.
      hex(gland,metal,11,9,125,534,130,'x');
      pipe(cable,seal,6,[[128,534,130],[222,534,130]],{ends:[0,0]});
      hex(cable,metal,11,9,218,534,130,'x');junction(cable,257,524,109,72,68,70);
      plate(sov,'AO-3811',106,28,2,530,150);
      extern.userData.instruments=[zsc,zso,pointer,dial]
      }
      move=(s,o,e,dt)=>{
        const travel=52*(2*s.x-1);
        const motion=(s.x-prevX)/Math.max(dt,.001);
        prevX=s.x;inlet(dt,e?0:motion,[[-436,Y],[-285+travel,Y]]);
        volume.scale.y=124+travel;volume.position.x=-327+travel/2;
        volume.material.opacity=.05*Math.min(1,s.p*9)+.28*s.x;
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
      // Порядок — по близкому по устройству: затвор Fisher 8532 (D101550X012), с. 27–29, реечный EL-O-Matic F (DOC.IOM.EF.EN), с. 24–31.
      strip=()=>{
        const c=o=>cross([...o.children]),lb=c(legBolts),sb=c(canBolts),nb=c(lidNuts),right=spools[1],
          studs=right.children.filter(o=>o.children.length===12).flatMap(o=>c(o)),
          outside=only?[]:[
          {id:'gland',name:'Гайка кабельного ввода',kind:'thread',objs:[kip.gland],axis:X1,turns:4,out:18,text:'Снимите напряжение и отверните гайку ввода соленоида: она остаётся на кабеле.'},
          {id:'cable',name:'Кабель соленоида',kind:'plug',objs:[kip.cable,kip.gland],axis:X1,out:40,away:[230,-190,0],needs:['gland'],text:'Отсоедините жилы от катушки, вытяните кабель и снимите коробку.'},
          nutStep('nuts','Накидные гайки трубки',[sig]),
          {id:'tube',name:'Трубка к цилиндру',kind:'slide',objs:[sig,...sig.userData.nuts.map(v=>v[0])],move:[0,0,90],away:[-60,-760,200],needs:['nuts'],text:'Убедитесь, что давления нет, и снимите трубку целиком.'},
          {id:'sovBolts',name:'Винты соленоида',kind:'screw',objs:kip.sovBolts,axis:Z1,out:62,away:laydown(root,kip.sovBolts,[330,300,120],{dx:28}),needs:['cable','tube'],text:'Отверните четыре винта, соленоид придерживайте.'},
          {id:'sov',name:'Соленоид',kind:'slide',objs:[kip.sov],move:[0,0,120],away:[420,140,0],needs:['sovBolts'],text:'Снимите соленоид с привода.'},
          {id:'bkvBolts',name:'Болты кронштейна БКВ',kind:'screw',objs:kip.bkvBolts,axis:Y1,out:46,away:laydown(root,kip.bkvBolts,[330,270,120],{dx:28}),text:'Перед снятием отключите цепи ZSO и ZSC. Отверните четыре болта кронштейна.'},
          {id:'bkv',name:'Блок концевых выключателей',kind:'lift',objs:[kip.bkv],move:[0,90,0],away:[-500,-330,250],needs:['bkvBolts'],text:'Поднимите блок с кронштейном: вал выходит из муфты вверх.'}];
        const clear=only?[]:['sov','bkv'];
        return {id:only?'disc':'xzv',source:'Порядок по близким конструкциям: Fisher 8532, D101550X012, с. 27–29; EL-O-Matic F, DOC.IOM.EF.EN, с. 24–31. Для этого затвора условно',
          prep:'закрыть затвор, сбросить давление и слить участок, перекрыть и стравить воздух, снять напряжение с соленоида.',steps:[...outside,
          {id:'legBolts',name:'Болты крепления привода',kind:'screw',objs:lb,axis:Y1,turns:5,out:64,ms:2200,away:laydown(root,lb,[250,-180,300],{n:5}),needs:clear,text:'Проверьте, что диск на закрытом упоре и пружина не нагружает вал. Отверните болты фланца привода.'},
          {id:'act',name:'Привод в сборе',kind:'lift',objs:[drive,head],move:[0,290,0],away:[0,300,-330],needs:['legBolts'],text:'Застропите привод и поднимите его с вала вертикально.'},
          {id:'canBolts',name:'Болты пружинного блока',kind:'screw',objs:sb,axis:X1,turns:6,out:40,ms:2200,away:laydown(root,sb,[250,-180,390],{n:8}).map(v=>[v[0],v[1]-300,v[2]+330]),needs:['act'],text:'Пружина сжата. Отпускайте болты по 1/4–1/2 оборота крест-накрест. Если усилие не спало, остановитесь.'},
          {id:'can',name:'Пружинный блок',kind:'slide',objs:[cover],move:[330,0,0],away:[60,190,0],needs:['canBolts'],text:'Снимите корпус пружины вдоль оси, стоя в стороне от торца.'},
          {id:'spring',name:'Возвратная пружина',kind:'slide',objs:[spring],move:[300,0,0],away:[60,330,0],needs:['can'],text:'Снимите пружину со штока.'},
          {id:'push',name:'Тарелка пружины',kind:'thread',objs:[push],axis:X1,turns:4,out:40,away:[170,0,0],needs:['spring'],text:'Отверните тарелку со штока.'},
          {id:'lidNuts',name:'Гайки торцевой крышки',kind:'screw',objs:nb,axis:X0,turns:6,out:26,away:laydown(root,nb,[-460,-180,300],{n:8}).map(v=>[v[0],v[1]-300,v[2]+330]),needs:['act'],text:'Отверните гайки шпилек цилиндра крест-накрест.'},
          {id:'lid',name:'Торцевая крышка цилиндра',kind:'slide',objs:[lid],move:[-90,0,0],away:[-170,-60,0],needs:['lidNuts'],text:'Снимите крышку со шпилек.'},
          {id:'barrel',name:'Гильза цилиндра',kind:'slide',objs:[barrel],move:[-330,0,0],away:[-60,250,0],needs:['lid'],text:'Сдвиньте гильзу со шпильками с поршня.'},
          {id:'piston',name:'Поршень со штоком',kind:'slide',objs:[slide,...fork],move:[-90,0,0],away:[-90,0,0],needs:['barrel','push'],text:'Отсоедините шток от кулисы внутри корпуса и выдвиньте поршень.'},
          {id:'studs',name:'Шпильки фланца',kind:'screw',objs:studs,axis:X1,turns:4,out:110,ms:2600,away:laydown(root,studs,[230,-330,330],{n:12,dx:22,dz:30}),needs:['act'],text:'Ослабляйте шпильки крест-накрест, участок должен быть пуст.'},
          {id:'spool',name:'Правый патрубок с фланцем',kind:'slide',objs:[right],move:[120,0,0],away:[240,0,0],needs:['studs'],text:'Отведите патрубок. Затвор подоприте, чтобы он не сместился.'},
          {id:'pins',name:'Штифты диска',kind:'plug',objs:[pins],axis:X1,out:60,away:[150,-280,120],needs:['spool'],text:'Вытяните штифты диска резьбовым съёмником.'},
          {id:'axle',name:'Вал',kind:'lift',objs:[axle],move:[0,560,0],away:[0,430,0],needs:['pins'],text:'Подоприте диск и вытяните вал вверх через сальник.'},
          {id:'disc',name:'Диск',kind:'slide',objs:[plateD],move:[130,0,0],away:[130,0,0],needs:['axle'],text:'Выведите диск в сторону от седла, не задевая уплотнение.'},
          {id:'seat',name:'Уплотнение седла',kind:'slide',objs:[seat],move:[70,0,0],away:[70,0,0],needs:['disc'],text:'Выньте кольцо уплотнения.'}]};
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
      groups:{},dismantle:strip?.()};
  }
  // ---------- узлы обвязки 10-XZV-103: общая геометрия для панели и для отдельного показа ----------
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
  // Ввёртный штуцер с наружной резьбой: лента ФУМ, шестигранник, резьба, при длинном выводе накидная гайка и трубка.
  function fitting(p,sign,x,y,end,{r=13.5,bore=5,axis='x',cx=0,thin=1}={}){
    const at=v=>axis==='x'?[sign*v,y,0]:[cx,sign*v,0],part=(m,g,v)=>mesh(p,g,m,...at(v),axis,true),k=thin;
    part(ptfe,G.tube(r*.74,bore,1.6*k,32),x+.6*k);
    const nut=part(bright,fuseHex(r,9*k,bore),x+1.4*k+4.5*k);
    const pts=[[bore,0]],R=r*.76;for(let i=0;i<6;i++)pts.push([R*.92,i*1.5*k],[R,(i+.5)*1.5*k]);pts.push([R*.92,9*k],[bore,9*k],[bore,0]);
    const th=part(bright,G.lathe(pts,40,{crease:20}),x+10.4*k);if(sign<0)th.rotation[axis==='x'?'z':'x']=axis==='x'?pi/2:pi;
    if(end>x+24*k){part(bright,fuseHex(r*1.02,10*k,bore),x+19*k);part(bright,G.tube(bore+2.4,bore,end-x-22*k,40),(end+x+22*k)/2)}
    return nut;
  }
  // Шестигранник с отверстием и снятыми углами.
  function fuseHex(r,h,hole){return G.lathe([[hole,-h/2],[r*.9,-h/2],[r,-h/2+r*.07],[r,h/2-r*.07],[r*.9,h/2],[hole,h/2],[hole,-h/2]],6,{crease:12})}
  // ---------- приборы: общие детали ----------
  // По РЭ и каталогам: состав и порядок сборки (взрыв-схемы), форма корпусов, порты, органы настройки.
  // Условно: внутренние диаметры каналов, шаг сёдел, номиналы и разводка плат, цвет деталей.
  const nbr=M.rubber({color:[.05,.05,.055],cap:0x17a48c}),nbr2=M.rubber({color:[.05,.05,.055],cap:0xe0a020}),
    winding=M.copper({roughness:.45,cap:0xb8632c}),epoxy=M.paint({color:0x26364a,roughness:.55,clearcoat:.3}),
    inox=M.aluminium({color:[.66,.67,.66],metalness:.62,roughness:.5}),bronze=M.brass({metalness:.62,roughness:.38}),

    machined=M.aluminium({color:[.76,.77,.77],metalness:.7,roughness:.3}),bakelite=M.plastic({color:0x0d0f11,roughness:.5}),stamped=M.steel({roughness:.35});
  inox.userData.grain=true;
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
  // Бирка на импульсной трубке у штуцера позиционера: белая пластина на хомуте, надпись к зрителю. Едет вместе с трубкой.
  function tubeTag(tube,text,x,y,z){
    const g=group(tube,x,y,z),r=tube.userData.r;cylinder(g,bakelite,r+1.2,5,0,0,0,'x');
    block(g,white,30,14,1.6,0,0,r+2.2,.6);sign(g,text,12,0,0,r+3.1,'#10181f',{clip:false,px:256});return g;
  }
  // Позиционер комплекса не режется и не бывает стеклянным: в «Разрезе» и «Рентгене» его видно, только когда снята крышка.
  const uncut=g=>g.traverse(m=>{if(m.isMesh&&m.material.clippingPlanes)m.material=noCut(m.material)});
  // Крышка позиционера в плане разборки: ничего больше снимать не нужно, прибор под ней работает. Двигает её стенд (core/komoto/posdock.js).
  const lidStep=(objs,text)=>({id:'cover',name:'Крышка позиционера',kind:'lift',objs,live:true,where:'снята, висит под прибором',on:t=>turn.cover?.set(t),text:text+' Трубки SUP и OUT, кабель и рычаг не трогайте: прибор работает, кнопки нажимают прямо на нём.'});
  // Манометр: корпус, ободок, шкала 0…10 бар. Возвращает стрелку, угол 2,3 − 4,6·p/10.
  // mpa — шкала 0…1,0 МПа, как на манометре ФР31: 0,1 МПа = 1 бар.
  const dialMaps={};
  function dial(p,x,y,z,r,stem=6,mpa=false){
    let dialMap=dialMaps[+mpa];
    const g=group(p,x,y,z);
    cylinder(g,bright,r*.3,stem,0,0,-8-stem/2,'z');
    mesh(g,G.lathe([[0,-8],[r*.86,-8],[r,-4],[r,7],[r*.96,9],[r*.88,9],[r*.88,5],[0,5]],48),bright,0,0,0,'z');
    if(!dialMap){
      const c=document.createElement('canvas');c.width=c.height=512;const q=c.getContext('2d');
      q.fillStyle='#f6f6f2';q.fillRect(0,0,512,512);q.translate(256,256);q.strokeStyle=q.fillStyle='#14181b';q.textAlign='center';q.textBaseline='middle';
      for(let i=0;i<=50;i++){const a=2.3-4.6*i/50,s=-Math.sin(a),k=-Math.cos(a),big=i%5===0;q.lineWidth=big?7:3;q.beginPath();q.moveTo(s*222,k*222);q.lineTo(s*(big?186:204),k*(big?186:204));q.stroke();
        if(i%10===0){q.font='700 46px Arial,sans-serif';q.fillText(mpa?(i/50).toFixed(1).replace('.',','):String(i/5),s*146,k*146)}}
      q.font='600 38px Arial,sans-serif';q.fillText(mpa?'МПа':'бар',0,112);
      dialMap=dialMaps[+mpa]=new T.CanvasTexture(c);dialMap.colorSpace=T.SRGBColorSpace;dialMap.anisotropy=8;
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
  // Зеркальная копия: обход треугольников меняется на обратный.
  function flipped(g){const o=g.index?g.toNonIndexed():g;for(const k of ['position','normal','uv']){const a=o.attributes[k],n=a.itemSize,v=a.array;for(let i=0;i<a.count;i+=3)for(let j=0;j<n;j++){const s=v[i*n+j];v[i*n+j]=v[(i+2)*n+j];v[(i+2)*n+j]=s}}return o}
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
  // ФР31. Форма — по четырём фотографиям прибора и шильду FR31-223-M: SUP и OUT на одной оси, квадратный низ корпуса с площадками под
  // манометр и крепёж, круглый купол, стакан с восемью плоскими накладками. Габарит 86 × 254 мм. Состав: MFR20 с. 4, MFR30 с. 5, каталог FR с. 1–2 (FR31: 86 × 252 мм со штурвалом, FR21: 66 × 181 мм).
  function unitFR(p,ext,solo=false){
    casting(p,'fr',inox);
    const G0=()=>group(p),screw=G0(),nut=G0(),cap=G0(),capBolts=G0(),press=G0(),coil=G0(),dia=G0(),valve=G0(),vspring=G0(),
      holder=G0(),filter=G0(),fseat=G0(),oring=G0(),bowl=G0(),bowlBolts=G0(),drain=G0(),end=solo?104:53;
    if(solo)tag(p,'Корпус фильтра-редуктора',[screw,nut],'Регулировочный винт',[cap,capBolts],'Крышка пружины',[press,coil],'Пружина с опорой',dia,'Мембранный узел',[valve,vspring],'Впускной клапан',holder,'Держатель клапана',filter,'Фильтр 5 мкм',fseat,'Опора фильтра',[bowl,bowlBolts,oring],'Стакан',drain,'Слив конденсата');
    fitting(p,-1,43.8,0,end,{r:14.5,thin:solo?1.15:.85});fitting(p,1,43.8,0,end,{r:14.5,thin:solo?1.15:.85});
    // 1/8 · Регулировочный винт со штурвалом и контргайкой
    const adj=live(group(screw));helix(adj,metal,4,84,124,FR_PITCH);
    {const s=new T.Shape();for(let i=0;i<=112;i++){const a=i*pi/56,r=17.6+3.4*Math.tanh(1.5*Math.cos(7*a));i?s.lineTo(r*Math.cos(a),r*Math.sin(a)):s.moveTo(21,0)}
     const k=mesh(adj,extruded(s,13,2.2,3),bakelite,0,133,0);k.rotation.x=-pi/2;mesh(adj,G.lathe([[0,122],[10.5,122],[11.5,123],[13.5,131],[15,133],[0,133]],40),bakelite);
     mesh(adj,G.lathe([[0,148],[15,148],[14,149.4],[9,150.2],[0,150.4]],40),bakelite);block(adj,white,7,.5,1.6,10,150,0,.1)}
    hex(nut,bright,7.6,5.4,0,103.3,0,'y',true);bake(adj);
    const wind=driven(adj,FR_PITCH,FR_PITCH*4.5);
    // 2/9 · Крышка пружины
    casting(cap,'frCap',inox);
    // Табличка по шильду, без марки изготовителя. Исполнение FR21 меняет только её.
    const card=(a,b)=>decal(cap,40,30,0,64,0,(g,W,H)=>{
      g.strokeStyle='rgba(20,24,28,.35)';g.lineWidth=2;g.strokeRect(2,2,W-4,H-4);g.fillStyle='#101417';g.font='700 '+H*.125+'px Arial,sans-serif';g.fillText('Фильтр-регулятор воздуха',W/2,H*.11,W*.94);
      g.textAlign='left';g.font='600 '+H*.108+'px Arial,sans-serif';[['Модель',a],['Возд. присоед-е',b],['Диап-н регулир-я','0 … 8 BAR'],['Фильтр','5 мкм']].forEach(([x,y],i)=>{const v=H*(.27+i*.145);g.fillText(x,W*.04,v,W*.42);g.fillText(': '+y,W*.48,v,W*.5)});
      g.fillText('II Gb c IIC / III Db c',W*.04,H*.88,W*.62);g.fillText('SIL3',W*.8,H*.88)},{arc:28.75});
    const cards=[card('FR31-223-M','NPT 1/2'),card('FR21-N23-M','NPT 1/4')],kind=t=>{cards[0].visible=t!==21;cards[1].visible=t===21};kind(solo?31:21);
    // Литые надписи и заглушка второго гнезда манометра.
    const cast3=(s,k,x,y,z,ry)=>{const m=sign(p,s,k,x,y,z,'rgba(38,44,49,.78)');m.rotation.y=ry;return m};
    for(const [z,ry] of [[43.75,0],[-43.75,pi]])cast3('GAU',4.4,9.5,-16,z,ry);
    cast3('316L',4.6,-6,-22.2,43.15,0);cast3('SUP',5,-44.05,-19.5,0,-pi/2);cast3('OUT',5,44.05,-19.5,0,pi/2);
    mesh(p,G.lathe([[0,-4],[4.4,-4],[4.4,-.6],[2.2,-.6],[2.2,-2.6],[0,-2.6]],6),metal,9.5,-2.5,-43.4,'z').rotation.x=-pi/2;
    const bolt=(g,x,z,y,d)=>{const h=mesh(g,G.lathe([[0,0],[6.6,0],[6.6,1.1],[5.2,1.1],[5.2,2.6],[4.3,4.1],[2.4,4.9],[0,5]],28),bright,x,y,z,'y',true);if(d<0)h.rotation.x=pi;for(const a of [pi/4,-pi/4])block(g,bakelite,5,.5,1,x,y+d*4.8,z,.1,true).rotation.y=a;cylinder(g,metal,2.6,13,x,y-d*6.5,z,'y',0,true)},one=g=>solo?live(group(g)):g;
    for(const x of [-33.5,33.5])for(const z of [-33.5,33.5]){bolt(one(capBolts),x,z,37,1);bolt(one(bowlBolts),x,z,-35.5,-1)}
    for(const g of [capBolts,bowlBolts]){g.children.filter(o=>o.userData.live).forEach(bake);bake(g)}
    // 10, 11 · Опора и пружина, 2/5 · мембранный узел с седлом сброса
    mesh(press,G.lathe([[0,85],[6,85],[8,82],[22,81],[22,78],[13.5,78],[13.5,75],[0,75]],40),stamped);
    const spring=mesh(coil,G.spring(17,2.4,5.5,50,220),stamped,0,30,0);
    const setDia=membrane(dia,nbr,30,19,4,1.8,26.8,-.8,1.6),plates=live(group(dia));
    // Край мембраны виден чёрной полосой между корпусом и крышкой.
    {const s=rounded(76,76,7);s.holes.push(rounded(56,56,27.9,T.Path));mesh(dia,extruded(s,2),nbr,0,24,0,'y',true).rotation.x=-pi/2;for(const x of [-33.5,33.5])for(const z of [-33.5,33.5])cylinder(dia,nbr,7.6,2,x,25,z,'y',2.7,true)}
    mesh(plates,G.lathe([[4,23.5],[19,23.5],[20,24.4],[20,25],[4,25]],40),metal,0,0,0,'y',true);
    mesh(plates,G.lathe([[4,26.8],[20,26.8],[21,28.8],[19.6,28.8],[19,28.2],[13.4,28.2],[12.6,31.4],[9.4,31.4],[9,28.2],[4,28.2]],40),metal,0,0,0,'y',true);
    // 8 · Седло, 9/12 · впускной клапан, 13 · пружина клапана, 6/10 · держатель
    mesh(p,G.lathe([[5.2,-5],[7,-5],[7,3],[9,3],[9,4.6],[5.2,4.6]],36),bronze,0,0,0,'y',true);
    mesh(valve,G.lathe([[0,-20],[2.4,-20],[2.4,-12],[8,-12],[10,-10],[10,-6.4],[2.1,-6.4],[2.1,21.6],[5.6,21.6],[5.6,22.6],[3,23.5],[0,23.5]],36),bronze);
    mesh(valve,G.disc(9.4,1.4,.3,36,2.1),seal,0,-5.7,0);
    mesh(vspring,G.spring(4.4,.8,5,14,120),stamped,0,-26,0);
    mesh(holder,G.lathe([[14.6,-30],[17,-30],[17,-5],[14.6,-5]],40),bronze,0,0,0,'y',true);
    mesh(holder,G.lathe([[0,-30],[6,-30],[6,-21],[5.6,-21],[5.6,-26.6],[3,-26.6],[3,-29],[0,-29]],30),bronze,0,0,0,'y',true);
    mesh(holder,G.tube(14.8,9.8,2.4,40),bronze,0,-28.8,0,'y',true);
    for(let i=0;i<4;i++)block(holder,bronze,5,2.4,3,7.9*Math.cos(pi/4+i*pi/2),-28.8,7.9*Math.sin(pi/4+i*pi/2),.3,true).rotation.y=-pi/4-i*pi/2;
    // 11/5 · Фильтр 5 мкм, 12/14 · опора фильтра с болтом, 7 · кольцо, 13/15 · стакан, слив
    mesh(filter,G.tube(17,10,38,48),sinter,0,-49.5,0,'y',true);
    mesh(fseat,G.lathe([[0,-69],[18.5,-69],[18.5,-72],[14,-73.5],[0,-73.5]],40),bronze);thread(fseat,metal,2.3,-73,-31);hex(fseat,metal,5,4,0,-75.5,0);
    mesh(oring,G.lathe([[26.3,-30.4],[27.4,-29.4],[28.6,-30.4],[27.4,-31.4]],40),nbr,0,3.4,0,'y',true);
    casting(bowl,'frBowl',inox);
    mesh(drain,G.lathe([[2,-87],[4,-87],[4,-96.4],[5.4,-97],[2,-97]],24),bright,0,0,0,'y',true);
    // Слив: стальная головка с накаткой.
    {const s=new T.Shape();for(let i=0;i<=72;i++){const a=i*pi/36,r=i%2?7.1:7.7;i?s.lineTo(r*Math.cos(a),r*Math.sin(a)):s.moveTo(r,0)}s.holes.push(new T.Path().absarc(0,0,2,0,2*pi));mesh(drain,extruded(s,6.6,.3,1),bright,0,-103.8,0,'y',true).rotation.x=-pi/2}
    const needle=dial(ext,9.5,-2.5,60,27,10,true);hex(ext,bright,6.5,5,9.5,-2.5,46,'z');
    const feed=trail(p,IN,30,1.15,4),load=trail(p,OUT,11,1.35,4),relief=trail(p,EX,16,1.15,3.8);
    // Порядок и состав — взрыв-схемы РЭ FR20 (с. 4) и FR30 (с. 5): сверху винт, крышка, пружина, мембрана, снизу стакан, фильтр, клапан.
    const strip=root=>{
      const put=(o,...at)=>laydown(root,[o],at)[0],row=(g,at)=>laydown(root,cross([...g.children]),at,{n:4,dx:22});
      return {id:'fr',source:'Взрыв-схемы РЭ FR20, с. 4, и FR30, с. 5',prep:'перекрыть подачу, стравить давление до нуля и слить конденсат.',steps:[
        {id:'gauge',name:'Манометр',kind:'thread',objs:[ext],axis:Z1,pivot:[9.5,-2.5,60],turns:4,out:22,away:[165,-10,20],text:'Стрелка на нуле. Отверните манометр ключом за шестигранник, не за корпус.'},
        {id:'nut',name:'Контргайка винта',kind:'thread',objs:[nut],axis:Y1,pivot:[0,103,0],turns:1,out:4,text:'Ослабьте контргайку. Она остаётся на винте.'},
        {id:'screw',name:'Регулировочный винт',kind:'thread',objs:[screw,nut],axis:Y1,pivot:[0,103,0],turns:7,out:48,away:put(screw,165,95,0),needs:['nut'],text:'Выверните винт до конца: пружина должна быть отпущена.'},
        {id:'capBolts',name:'Болты крышки пружины',kind:'screw',objs:cross([...capBolts.children]),axis:Y1,turns:6,out:18,away:row(capBolts,[-215,-175,30]),needs:['screw'],text:'Отверните четыре болта крест-накрест. Крышку придерживайте.'},
        {id:'cap',name:'Крышка пружины',kind:'lift',objs:[cap],move:[0,120,0],away:put(cap,-160,120,0),needs:['capBolts'],text:'Поднимите крышку вертикально.'},
        {id:'press',name:'Опора пружины',kind:'lift',objs:[press],move:[0,70,0],away:put(press,-160,50,0),needs:['cap'],text:'Снимите опору с торца пружины.'},
        {id:'spring',name:'Регулировочная пружина',kind:'lift',objs:[coil],move:[0,80,0],away:put(coil,-160,0,0),needs:['press'],text:'Выньте пружину.'},
        {id:'dia',name:'Мембранный узел',kind:'lift',objs:[dia],move:[0,60,0],away:put(dia,165,25,0),needs:['spring'],text:'Снимите мембрану с тарелками. Проверьте края и центр на разрывы.'},
        {id:'drain',name:'Сливной клапан',kind:'thread',objs:[drain],axis:Y0,turns:4,out:16,away:put(drain,165,-115,0),text:'Отверните сливной клапан.'},
        {id:'bowlBolts',name:'Болты стакана',kind:'screw',objs:cross([...bowlBolts.children]),axis:Y0,turns:6,out:18,away:row(bowlBolts,[130,-175,30]),text:'Отверните четыре болта стакана крест-накрест.'},
        {id:'bowl',name:'Стакан',kind:'lift',objs:[bowl],move:[0,-115,0],away:put(bowl,-160,-100,0),needs:['drain','bowlBolts'],text:'Опустите стакан вертикально, чтобы не задеть фильтр.'},
        {id:'oring',name:'Уплотнительное кольцо',kind:'lift',objs:[oring],move:[0,-70,0],away:put(oring,-85,-185,0),needs:['bowl'],text:'Снимите кольцо с проточки корпуса.'},
        {id:'fseat',name:'Опора фильтра',kind:'thread',objs:[fseat],axis:Y0,turns:6,out:54,away:put(fseat,165,-60,0),needs:['bowl'],text:'Отверните болт опоры: он держит фильтр.'},
        {id:'filter',name:'Фильтр 5 мкм',kind:'lift',objs:[filter],move:[0,-70,0],away:put(filter,0,-160,0),needs:['fseat'],text:'Снимите фильтрующий элемент вниз.'},
        {id:'holder',name:'Держатель клапана',kind:'thread',objs:[holder],axis:Y0,turns:5,out:30,away:put(holder,60,-165,0),needs:['filter'],text:'Выверните держатель. Клапан поджат пружиной.'},
        {id:'vspring',name:'Пружина клапана',kind:'lift',objs:[vspring],move:[0,-50,0],away:put(vspring,95,-110,0),needs:['holder'],text:'Выньте пружину клапана.'},
        {id:'valve',name:'Впускной клапан',kind:'lift',objs:[valve],move:[0,-75,0],away:put(valve,-60,-120,0),needs:['vspring','dia'],text:'Выньте клапан вниз. Проверьте уплотнение тарелки.'}]};
    };
    return {handle:adj,needle,strip,kind,get depth(){return -adj.position.y},update(st,e=0,dt=0){
      const d=-wind(-st.set*FR_TRAVEL),q=st.flow,k=branch(q);
      const lift=k*(3.3+2*clamp01(Math.abs(q)/3)),open=Math.max(0,lift);
      setDia(-lift);plates.position.y=-lift;
      needle.rotation.z=2.3-4.6*st.p/10;
      const s=.55*e;
      at(screw,e,0,180);at(nut,e,0,156);at(capBolts,e,0,160);at(cap,e,0,138);at(dia,e,0,22);
      press.position.y=-d*(1-s)+62*e;coil.position.y=-lift+38*e;
      spring.scale.y=(47-d*(1-s)+lift)/50;
      valve.position.y=-open-72*e;vspring.position.y=-88*e;vspring.children[0].scale.y=(14-open)/14;
      at(holder,e,0,-112);at(filter,e,0,-122);at(fseat,e,0,-160);at(oring,e,0,-222);at(bowl,e,0,-232);at(bowlBolts,e,0,-258);at(drain,e,0,-246);
      const g=-5-lift/2,up=23.5-lift/2;
      feed(dt,k>0?q:0,[[-end,0],[-32,0],[-22.5,-13],[-21.6,-50],[-8,-50],[0,-52,6],[7.9,-50],[7.9,-22],[12.3,-19],[12.3,g],[3.7,g],[3.7,9],[14,10]]);
      load(dt,k<0?q:st.load??(k?q:0),[[14,10],[20,10],[31,0],[end,0]]);
      relief(dt,k<0?-q:0,[[14,10],[10,up],[0,up],[0,46],[46,46]]);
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
    const elb=group(lid);if(solo){tag(elb,'Угольник SIG');casting(elb,'elbow',inox,0,100);
      const pts=[[3.4,0]];for(let y=0;y<13;y+=1.6)pts.push([5.8,y],[6.8,y+.8]);pts.push([5.8,13],[3.4,13]);
      mesh(elb,G.lathe(pts,32,{crease:20}),metal,14,100,0,'x',true)}
    else port(lid,86,89,0,5,8,'y');
    // Винты с полукруглой головкой и крестовым шлицем в открытых гнёздах крышки
    for(let i=0;i<6;i++){const a=i*pi/3,x=Math.sin(a)*46,z=Math.cos(a)*46,b=solo?live(group(lidBolts)):lidBolts;
      mesh(b,G.lathe([[0,66.2],[5.4,66.2],[5.4,68],[4.6,69.8],[2.8,71],[0,71.4]],28),metal,x,0,z,'y',true);cylinder(b,metal,2.8,45,x,44,z,'y',0,true);
      for(const k of [0,1])block(b,bakelite,5.4,.5,1.1,x,71.1,z,.1,true).rotation.y=a+k*pi/2}
    lidBolts.children.filter(o=>o.userData.live).forEach(bake);bake(lidBolts);
    const pin=live(group(adj,44,0,0));helix(pin,metal,2.5,76,94,1.2,5);cylinder(pin,metal,2.4,.4,0,94,0);block(pin,bakelite,4.4,.5,.9,0,94.2,0,.1);const wind=driven(pin,1.2,5);
    hex(adj,metal,6.6,4.5,44,87.3,0,'y',true);
    const setLow=membrane(dia,nbr,51,31,6,1.8,37,0,2.4),setTop=membrane(dia,nbr2,51,31,0,1.8,53,0,2.4),hub=live(group(dia));
    for(const y of [37,53])for(const k of [0,1])cylinder(hub,metal,31,2,0,y+(k?1.1:-2.9),0,'y',y===53?0:6,true);
    for(const k of [-1,1])cylinder(hub,bright,3.5,11,k*23,43.6,-13);
    cylinder(hub,metal,9,25.5,0,28.25,0,'y',6,true);cylinder(hub,bronze,12,4,0,13.5,0,'y',6,true);bake(hub);
    mesh(pop,G.lathe([[0,-10],[12,-10],[12,-7.2],[2.7,-7.2],[2.7,9],[10,9],[10,11.5],[0,11.5]],36),bronze);
    mesh(pop,G.disc(11.4,1.2,.3,36,2.7),seal,0,-6.6,0);mesh(pop,G.disc(9.4,.8,.2,36,0),seal,0,11.4,0);
    const seat=group(p);if(solo)tag(seat,'Седло');mesh(seat,G.lathe([[6.4,-6.4],[9,-6.4],[9,5],[10.5,5],[10.5,6.6],[6.4,6.6]],36),bronze,0,0,0,'y',true);
    const spring=mesh(coil,G.spring(8,1.4,5,21,140),stamped,0,-31,0);
    mesh(cup,G.lathe([[0,-31],[5.6,-31],[5.6,-28],[7,-28],[7,-31],[14.8,-31],[18.4,-31],[18.4,-33],[0,-33]],48),inox,0,0,0,'y',true);
    mesh(cup,G.lathe([[14.9,-30.8],[15.9,-29.9],[16.9,-30.8],[15.9,-31.7]],36),nbr,0,0,0,'y',true);hex(cup,machined,18.4,11,0,-38.5,0,'y',true);
    const airIn=trail(p,IN,19,1.25,4),airOut=trail(p,OUT,14,1.5,4),
      bleed=trail(p,EX,14,1.5,4),pilot=trail(p,SIG,solo?9:5,1.5,4),bypassFlow=trail(p,SIG,17,.95,3.2),
      inlet=solo?[[27,100],[0,100]]:[[0,89]];
    // В каталоге AVB есть разрез, взрыв-схемы нет: порядок условный, по расположению деталей в разрезе.
    const strip=root=>{
      const put=(o,...at)=>laydown(root,[o],at)[0],b=cross([...lidBolts.children]);
      return {id:'booster',source:'Каталог AVB, с. 1–2, разрез. Порядок условный: взрыв-схемы в каталоге нет',prep:'перекрыть SUP, снять сигнал SIG, стравить выход до нуля. Отметить положение винта чувствительности.',steps:[
        {id:'elbow',name:'Угольник SIG',kind:'thread',objs:[elb],axis:Y1,pivot:[0,95,0],turns:3,out:18,away:put(elb,-125,112,0),text:'Отсоедините трубку сигнала и выверните угольник.'},
        {id:'adj',name:'Винт чувствительности',kind:'thread',objs:[adj],axis:Y1,pivot:[44,90,0],turns:8,out:24,away:put(adj,125,112,0),text:'Сосчитайте обороты до упора, запишите их, затем выверните винт с контргайкой.'},
        {id:'lidBolts',name:'Винты крышки',kind:'screw',objs:b,axis:Y1,turns:8,out:52,ms:2200,away:laydown(root,b,[80,-85,40],{n:6,dx:16}),text:'Отверните шесть длинных винтов крест-накрест: они стягивают весь пакет.'},
        {id:'lid',name:'Крышка',kind:'lift',objs:[lid],move:[0,75,0],away:put(lid,-130,60,0),needs:['lidBolts','elbow','adj'],text:'Поднимите крышку. Отметьте её положение относительно корпуса.'},
        {id:'dia',name:'Мембранный узел',kind:'lift',objs:[dia],move:[0,75,0],away:put(dia,130,40,0),needs:['lid'],text:'Выньте обе мембраны со ступицей. Кольцо между ними остаётся в пакете.'},
        {id:'ring',name:'Кольцо с выхлопом',kind:'lift',objs:[ring],move:[0,60,0],away:[0,60,0],needs:['dia'],text:'Поднимите кольцо. Проверьте сетку выхлопа.'},
        {id:'cup',name:'Нижняя пробка',kind:'thread',objs:[cup],axis:Y0,turns:4,out:16,away:put(cup,-70,-90,0),text:'Отверните пробку снизу: под ней пружина клапана.'},
        {id:'spring',name:'Пружина клапана',kind:'lift',objs:[coil],move:[0,-45,0],away:put(coil,-20,-90,0),needs:['cup'],text:'Выньте пружину.'},
        {id:'pop',name:'Клапан с седлом',kind:'lift',objs:[pop,seat],move:[0,-50,0],away:put(pop,35,-90,0),needs:['spring'],text:'Выньте клапан вместе с седлом. Проверьте уплотнения.'}]};
    };
    return {handle:pin,strip,update(st,e=0,dt=0){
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
  // Форма ESV-31 — по двум фотографиям прибора в литом корпусе: торцевые блоки, узкая талия с приливами портов и ушами, круглая чёрная
  // крышка выхлопа, коробка с зубчатой крышкой и кабельным вводом. На приборе коробка повёрнута на 90° к портам, здесь она в плоскости разреза.
  // Соленоид ESV-31, 3/2 НЗ. MESV-31-32, PDF с. 5 (исполнение, порты), 6 (принцип, разрез), 8 (28 позиций), каталог ESV с. 2.
  // Ось вдоль X: золотник слева, катушка справа, клеммная коробка сверху. На панели узел стоит вертикально, катушкой вверх.
  // P·1 и R·3 сверху, A·2 снизу. Условно: шаг портов 17 вместо 12 мм, диаметры, ход золотника, плата клемм.
  function unitSOV(p,ext,solo=false){
    const g=group(p,solo?-38:0,0,0);if(!solo)g.rotation.z=pi/2;
    const G0=()=>group(g),cover=G0(),ret=G0(),spool=G0(),orifice=G0(),core=G0(),box=G0(),tube=G0(),vent=G0(),coil=G0(),jacket=G0(),plug=G0(),nut=G0(),lead=group(coil),
      head=group(g,84,0,0),topCap=group(g,84,0,0),front=solo?1:-1,end=solo?62:43,part=inox;
    if(solo)tag(g,'Корпус золотника',cover,'Крышка золотника',[spool,ret],'Золотник с пружиной',orifice,'Корпус дросселя',core,'Сердечник с пружинами',tube,'Седло и трубка сердечника',vent,'Выпускной канал',coil,'Катушка',jacket,'Кожух катушки',box,'Коробка катушки',[plug,nut],'Крышка катушки',head,'Клеммная коробка',topCap,'Крышка клеммной коробки',lead,'Штекер с выводами катушки');
    if(!solo)head.rotation.y=pi;
    // 1 · Корпус золотника, 2 · крышка
    casting(g,'esv',part);
    const nip=(s,k,to)=>{if(solo){hexes.push(fitting(g,k,21.6,0,to,{r:9.6,bore:4,axis:'y',cx:s,thin:.8}));return}port(g,k*21,k*to,0,4,5.6,'y',s);ferrule(g,s,k*27,10,4,'y',9);hexes.push(ferrule(g,s,k*35,8,4,'y',5))},hexes=[];
    nip(-17,1,end);nip(0,-1,end);
    // Выхлоп: чёрная крышка на двух винтах, воздух выходит вбок через окна у шестигранника.
    const muf=26;mesh(g,fuseHex(13.4,5,5),bakelite,17,24.4,0,'y',true);
    mesh(g,G.lathe([[0,32],[5.4,32],[5.4,27],[8.4,27],[8.4,32],[11.4,32],[11.4,29.6],[14.4,29.6],[14.4,37],[13.6,37.8],[0,37.8]],48),bakelite,17,0,0,'y',true);
    for(const k of [-1,1])for(const z of [-9.8,9.8]){block(g,bakelite,4,6,3.4,17+k*6.4,28.6,z*.95,.6,true)}
    for(const z of [-10.4,10.4]){cylinder(g,bright,2.3,1.4,17,38.2,z,'y',0,true);block(g,bakelite,3,.4,.6,17,39,z,.1,true)}
    for(const [s,x,y,z] of [['1',-34.5,13,24.2],['3',30,13,24.2],['2',-34.5,-13,24.2]])sign(g,s,8,x,y,front*z,'rgba(38,44,49,.82)').rotation.y=solo?0:pi;
    // Наклейка со знаком 3/2 НЗ стоит на корпусе дросселя, как на приборе.
    decal(orifice,16.5,16.5,46,-7.5,front*24.3,(c,w,h)=>{
      c.fillStyle='#eceeec';c.fillRect(0,0,w,h);c.fillStyle=c.strokeStyle='#15191d';c.lineWidth=w*.014;c.font='700 '+h*.17+'px Arial,sans-serif';c.fillText('ESV-31',w/2,h*.13);
      const x=w*.18,y=h*.34,b=w*.26,q=h*.3,line=(...p)=>{c.beginPath();p.forEach(([a,d],i)=>i?c.lineTo(a,d):c.moveTo(a,d));c.stroke()};
      c.strokeRect(x,y,b,q);c.strokeRect(x+b,y,b,q);line([x+b*.25,y],[x+b*.8,y+q]);line([x+b*.25,y+q],[x+b*.25,y+q*.72]);line([x+b*.12,y+q*.72],[x+b*.38,y+q*.72]);
      line([x+b*1.25,y+q],[x+b*1.25,y]);line([x+b*1.8,y+q],[x+b*1.8,y+q*.72]);line([x+b*1.67,y+q*.72],[x+b*1.93,y+q*.72]);
      c.strokeRect(x+2*b,y+q*.25,b*.45,q*.5);line([x+2*b,y+q*.75],[x+2.45*b,y+q*.25]);const s=[[x,y+q*.5]];for(let i=1;i<6;i++)s.push([x-i*w*.022,y+q*(i%2?.25:.75)]);line(...s);
      c.font='600 '+h*.1+'px Arial,sans-serif';c.fillText('2',x+b*.25,y-h*.06);c.fillText('1',x+b*.25,y+q+h*.07);c.fillText('3',x+b*.85,y+q+h*.07);c.font='600 '+h*.11+'px Arial,sans-serif';c.fillText('Normally-closed',w/2,h*.9,w*.9)},{px:256}).rotation.y=solo?0:pi;
    block(cover,part,8,42,48,-46.2,0,0,1.6,true);cylinder(cover,nbr,10,1.4,-42.4,0,0,'x',8);
    const coverBolts=[],pilotBolts=[],bolt=(p,list,r,x,y,z,k,len)=>{const b=solo?live(group(p)):p;if(solo)list.push(b);cylinder(b,metal,r,4,x,y,z,'x',0,true);cylinder(b,bakelite,r*.5,.4,x+2*k,y,z,'x',0,true);cylinder(b,metal,2,len,x-k*len/2,y,z,'x',0,true);if(solo)bake(b)};
    for(const y of [-16,16])for(const z of [-19,19])bolt(cover,coverBolts,3.6,-52.1,y,z,-1,15);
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
    for(const y of [-17,17])for(const z of [-19,19])bolt(orifice,pilotBolts,3.4,57.6,y,z,1,28);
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
    mesh(nut,fuseHex(10.6,6.4,2),bright,120.8,0,1.4,'x',true);mesh(nut,G.lathe([[2,124],[9.4,124],[9.4,128],[8.6,129],[2,129],[2,124]],36),bright,0,0,1.4,'x',true);for(let i=0;i<6;i++)cylinder(nut,bakelite,1.1,.5,126.4,9.4*Math.cos(i*pi/3),1.4+9.4*Math.sin(i*pi/3),'z',0,true).rotation.x=pi/2-(i*pi/3);
    // 7 · Клеммная коробка, 6 · резьбовая крышка, плата клемм
    const box7=group(head,-84,0,0),bolts7=[];casting(box7,'esvTerm',part);
    for(const x of [-17.5,17.5])for(const z of [-17.5,17.5]){const b=job||solo?live(group(head)):head;if(job||solo)bolts7.push(b);cylinder(b,metal,3.6,4,x,49,z,'y',0,true);cylinder(b,bakelite,1.8,.4,x,51,z,'y',0,true);if(solo){cylinder(b,metal,2,14,x,41,z,'y',0,true);bake(b)}}
    const tb=MachineKit.board({r:15.5,color:'green',seed:21,traces:26,name:'Плата клемм'});
    tb.terminal(0,-3,3,{pitch:6,depth:8,z:9,color:0x2a7f4c}).cyl(-7,8,3.2,3.4,0x2f66b8).box(3,8,5,3.4,2.2,0x1b1e21,{label:'TVS'}).box(9.6,5.5,3,2,1.4,0x1b1e21)
      .text(-6,3.6,'+',2.6).text(0,3.6,'−',2.6).text(6,3.6,'PE',2.2).post(-9,-9.5,{r:1.6,h:4}).post(9,-9.5,{r:1.6,h:4});
    const tray=group(head),board=tb.build();board.rotation.x=-pi/2;board.position.y=48;tray.add(board);
    mesh(head,G.lathe([[12,-1],[13,-1],[13,1],[12,1],[12,-1]],30),nbr,0,43,0);
    if(solo){// Взрывозащищённый кабельный ввод M20: контргайка, крупный шестигранник, резиновое уплотнение кабеля
      mesh(head,fuseHex(16.4,4.4,6),bright,41.4,57,0,'x',true);mesh(head,G.lathe([[6,43.6],[14.6,43.6],[14.6,46.4],[6,46.4],[6,43.6]],40),bright,0,57,0,'x',true);
      mesh(head,fuseHex(18.6,20,6),bright,56.4,57,0,'x',true);mesh(head,G.lathe([[4,66],[11,66],[11,68.4],[9.6,69.4],[4,69.4],[4,66]],36),black,0,57,0,'x',true);
    }else{hex(head,metal,13.5,9,43,57,0,'x',true);mesh(head,G.lathe([[4,46],[10,46],[8,53],[4,53],[4,46]],24),black,0,57,0,'x',true)}
    // Наружный болт заземления на фланце
    cylinder(head,bright,3,2.4,-22.4,39.4,front*13,'-x',0,true);cylinder(head,bakelite,1.5,.5,-23.6,39.4,front*13,'x',0,true);
    if(solo)hose(head,seal,4.2,[[36,57,0],[66,57,0],[74,56.4,0],[84,53,0]]);
    [red,ink,green].forEach((m,i)=>hose(tray,m,.9,[[34,57+i-1,i*2-2],[24,57,6],[9.4-i*2.6,54.5,13.8],[6*(1-i),52,12.5],[6*(1-i),52,8]]));
    mesh(topCap,G.lathe([[0,79],[14.5,79],[14.5,68],[15.4,64],[17.7,64],[17.7,74.4],[21.6,74.4],[22.3,75.2],[22.3,80.6],[21.4,81.6],[15,81.6],[14.6,83.2],[13.8,83.6],[13.2,82.6],[0,82.6]],56),part,0,0,0,'y',true);
    // Восемь зубьев под ключ: каждый заходит с торца на бок крышки.
    for(let i=0;i<8;i++){const a=i*pi/4+.39,tooth=new T.Shape();tooth.moveTo(15.6,81);tooth.lineTo(15.6,84.4);tooth.lineTo(24,84.4);tooth.lineTo(25.4,83);tooth.lineTo(25.4,75);tooth.lineTo(21,75);tooth.lineTo(21,81);tooth.closePath();
      const b=group(topCap);b.rotation.y=a;mesh(b,extruded(tooth,7.6,.6,2),part,0,0,-3.8,'y',true)}
    decal(topCap,25,25,0,82.75,0,(c,w)=>{c.fillStyle='#9fb0bb';c.font='700 '+w*.15+'px Arial,sans-serif';c.fillText('НЕ ОТКРЫВАТЬ',w/2,w*.42,w);c.fillText('ПОД НАПРЯЖ.',w/2,w*.6,w)},{px:256}).rotation.x=-pi/2;
    bake(topCap);bake(head);
    // Разъём катушки: розетка на проводах платы, штыри на стороне катушки — после разъединения нет открытых контактов под 24 В.
    // В РЭ разъём отдельно не обозначен, форма условная.
    const male=group(tray),cord=group(male,0,46.5,0);male.userData.part='Розетка платы';
    block(male,ptfe,12,6,7,0,33.2,0,.8);block(male,ptfe,4,4,1.2,0,32,4,.4);
    for(const x of [-3,3])mesh(male,G.disc(1.2,.3,.05,20),ink,x,30.1,0);
    for(const [m,x] of [[red,-3],[ink,3]])hose(cord,m,.9,[[x*1.4,0,0],[x*1.7,-4,1],[x,-10.6,0]]);
    block(lead,black,13.4,6.4,8.4,84,26.8,0,.8);block(lead,black,6,2,1.4,84,29,4.7,.3);
    for(const x of [-3,3])cylinder(lead,brass,.8,4.6,84+x,32.2,0);
    for(const [m,z] of [[red,-2],[ink,2]])hose(lead,m,.9,[[80,24.4,z],[76.8,23,z],[74.9,20.6,z],[74.9,17,z]]);
    const feed=trail(g,IN,13,1.2,3.4),out=trail(g,OUT,14,1.2,3.4),ex=trail(g,EX,12,1.1,3.2),pil=trail(g,SIG,22,.85,2.6),bleed=trail(g,EX,14,.7,2.4);
    let pos=null;
    const homeAt=new Map([head,topCap,box,tube,vent,core,coil,jacket,plug,nut,cover,spool,ret,orifice].map(o=>[o,o.position.clone()]));
    const rest=o=>homeAt.get(o).clone().sub(o.position).toArray();
    const below=[[0,8,-3],[0,6.5,-7.6],[0,0,-10.2],[0,-6.5,-7.6],[0,-10.5,0],[0,-end,0]];
    const units=[{name:'Клеммная коробка · узел',objs:[head,topCap]},{name:'Электромагнитный узел',objs:[box,tube,vent,core,coil,jacket,plug,nut]},{name:'Золотниковый узел',objs:[cover,spool,ret,orifice]}].map(u=>({...u,rest,whole:true,assembly:true}));
    // Состав — взрыв-схема РЭ ESV-31/32, с. 7. Последовательность в РЭ не описана: она следует из посадки деталей, условно.
    // Штекер, коробка, катушка и пневматика по шагам сообщают стенду, что цепь разорвана (core/lab/model.js, syncApart).
    const strip=root=>{
      tag(lead,'Выводы катушки');
      const put=(o,...at)=>laydown(root,[o],at)[0],row=(l,...at)=>laydown(root,cross(l),at,{n:4,dx:13});
      return {id:'sov',source:'Взрыв-схема РЭ ESV-31/32, с. 7. Порядок условный: в РЭ он не описан',prep:'снять напряжение 24 В, проверить его отсутствие, перекрыть P и стравить A.',steps:[
        {id:'lid',name:'Крышка клеммной коробки',kind:'thread',objs:[topCap],axis:Y1,pivot:[46,80,0],turns:4,out:18,away:put(topCap,115,135,0),text:'Напряжение снято. Отверните резьбовую крышку, поз. 6.'},
        {id:'headBolts',name:'Болты клеммной коробки',kind:'screw',objs:cross(bolts7),axis:Y1,turns:6,out:36,away:row(bolts7,-105,115,20),needs:['lid'],text:'Отсоедините кабель от клемм и отверните четыре болта, поз. 25.'},
        {id:'plug',name:'Штекер катушки',kind:'plug',objs:[head],axis:Y1,out:32,needs:['headBolts'],text:'Приподнимите коробку и разъедините штекер. Тяните за колодку, не за провода.'},
        {id:'head',name:'Клеммная коробка',kind:'lift',objs:[head],move:[0,60,0],away:put(head,30,135,0),needs:['plug'],text:'Уберите коробку с платой клемм, поз. 7.'},
        {id:'nut',name:'Гайка выпуска',kind:'thread',objs:[nut],axis:X1,turns:5,out:14,away:put(nut,150,-75,0),text:'Отверните выпускную гайку, поз. 27.'},
        {id:'cap',name:'Крышка катушки',kind:'thread',objs:[plug],axis:X1,turns:4,out:16,away:put(plug,115,-75,0),needs:['nut'],text:'Отверните крышку коробки катушки, поз. 5.'},
        {id:'jacket',name:'Кожух катушки',kind:'slide',objs:[jacket],move:[56,0,0],away:put(jacket,70,-75,0),needs:['cap'],text:'Выдвиньте стальной кожух, поз. 23.'},
        {id:'lead',name:'Выводы катушки',kind:'slide',objs:[lead],move:[0,-7.6,0],ride:true,needs:['plug'],text:'Заправьте выводы со штекером в коробку, чтобы не оборвать их.'},
        {id:'coil',name:'Катушка',kind:'slide',objs:[coil],move:[60,0,0],away:put(coil,15,-78,0),needs:['jacket','lead'],text:'Снимите катушку с трубки сердечника, поз. 21, 22. Без сердечника под током она перегревается.'},
        {id:'vent',name:'Выпускной канал',kind:'thread',objs:[vent],axis:X1,turns:5,out:30,away:put(vent,150,-105,0),needs:['nut'],text:'Выверните выпускной канал, поз. 20. Внутри седло выпуска.'},
        {id:'tube',name:'Седло и трубка сердечника',kind:'slide',objs:[tube],move:[52,0,0],away:put(tube,-35,-75,0),needs:['coil','vent'],text:'Выдвиньте трубку с седлом, поз. 18, 19.'},
        {id:'core',name:'Сердечник с пружинами',kind:'slide',objs:[core],move:[60,0,0],away:put(core,-75,-75,0),needs:['tube'],text:'Выньте сердечник с уплотнениями и пружинами, поз. 10–12, 17.'},
        {id:'box',name:'Коробка катушки',kind:'slide',objs:[box],move:[60,0,0],away:put(box,-125,-90,0),needs:['core','head'],text:'Снимите коробку, поз. 4.'},
        {id:'pilotBolts',name:'Болты корпуса дросселя',kind:'screw',objs:cross(pilotBolts),axis:X1,turns:6,out:36,away:row(pilotBolts,80,-125,20),needs:['box'],text:'Отверните четыре болта, поз. 15.'},
        {id:'orifice',name:'Корпус дросселя',kind:'slide',objs:[orifice],move:[40,0,0],away:[70,0,0],needs:['pilotBolts'],text:'Отделите корпус дросселя с соплом и ручным дублёром, поз. 3, 9, 13. Канал пилота не потеряйте при сборке.'},
        {id:'spool',name:'Золотник',kind:'slide',objs:[spool],move:[62,0,0],away:put(spool,20,-125,0),needs:['orifice'],text:'Вытяните золотник за поршень, поз. 8. Кольца, поз. 28, не цепляйте за кромки.'},
        {id:'coverBolts',name:'Болты крышки золотника',kind:'screw',objs:cross(coverBolts),axis:X0,turns:6,out:20,away:row(coverBolts,-70,-125,20),text:'Отверните четыре болта, поз. 16.'},
        {id:'cover',name:'Крышка золотника',kind:'slide',objs:[cover],move:[-30,0,0],away:[-55,0,0],needs:['coverBolts'],text:'Снимите крышку, поз. 2. За ней возвратная пружина.'},
        {id:'ret',name:'Возвратная пружина',kind:'slide',objs:[ret],move:[-24,0,0],away:[-22,0,0],needs:['cover'],text:'Выньте пружину золотника.'}]};
    };
    return {handle:am,units,strip,bits:{g,head,topCap,box,tube,vent,core,coil,jacket,plug,nut,ret,spool,tray,board,male,lead,gas:[room,hall],hexes,bolts7},update(st,e=0,dt=0){
      am.rotation.z=.9-turnAm((st.manual||0)*pi/2);if(turnAm.active)dirty=true;
      const goal=st.on?1:0;
      if(pos===null)pos=goal;else{pos=goal+(pos-goal)*Math.exp(-dt/.045);if(Math.abs(pos-goal)<.004)pos=goal;else if(dt)dirty=true}
      // Сердечник срабатывает раньше золотника; ручной дублёр его не двигает.
      const pull=st.pull??st.on,arms=pull?Math.min(1,pos*2.5):Math.max(0,(pos-.6)*2.5)*(st.on?0:1),k=2.7*arms,kl=Math.max(0,k-.1),kr=Math.min(2,k);
      sp.position.x=-10*pos;arm.position.x=k;low.position.x=kl-9*e;pin.position.x=kr+9*e;back.scale.y=(18-10*pos)/18;
      wind(cs,2.7,.5,8,+(14.5-kl+kr).toFixed(1));cs.position.x=67+kl;wind(rs,7.8,.5,3.5,+(7.6-k).toFixed(1));rs.position.x=62.8+k;
      const air=st.on&&e<.02;room.visible=hall.visible=air;hall.visible&&=pull;cloud.opacity=.34*pos;room.scale.y=2+10*pos;room.position.x=50-(2+10*pos)/2;
      at(cover,e,-46,0);ret.position.x=-20*e;at(spool,e,74,0);at(orifice,e,94,0);at(core,e,104,0);at(box,e,140,0);
      at(tube,e,196,0);at(vent,e,206,0);at(coil,e,262,0);at(jacket,e,304,0);at(plug,e,304,0);at(nut,e,316,0);
      head.position.set(84+140*e,34*e,0);topCap.position.set(84+140*e,100*e,0);tray.position.y=34*e;
      if(solo)g.position.x=-38-138*e;
      const q=st.q,go=st.on&&q>.012,off=!st.on&&q<-.012;
      feed(dt,go?q:0,[[-17,end],[-17,10.6],[-14,9.6],[-11.5,6.2],[-2.5,6.2],[0,8,-3]]);
      out(dt,go||off?q:0,below);
      ex(dt,off?-q:0,[[0,8,-3],[2.5,6.2],[11.5,6.2],[14,9.6],[17,10.6],[17,muf],[17,30.5],[24,30.5],[36,30.5]]);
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
     frame={center:.023,r:.29,width:.235,shift:-.02,az:-.36,el:.13,exp:1.45,apart:[-.55,.2,1]};
     marks=[[2,5,'Винт'],[66,16,'Пружина'],[2,34,'Мембрана'],[68,42,'Седло'],[2,78,'Фильтр 5 мкм'],[68,82,'Стакан']];
     mounts=(s,o,e)=>[[0,(114-u.depth/2)/1000+.18*e,0],[.017,.054+.038*e,0],[-.026,.026+.022*e,0],[.007,0,0],[-.0135,-.05-.122*e,0],[.029,-.062-.232*e,0]];
    }else if(avb){
     frame={center:.031,r:.225,width:.275,az:-.3,el:.2,shift:.03,exp:.72,apart:[-.45,.24,1]};
     marks=[[2,5,'SIG'],[60,4,'Винт чувств.'],[66,30,'Мембраны'],[2,30,'EXH'],[2,80,'SUP'],[72,76,'OUT']];
     mounts=(s,o,e)=>[[.02,.1+e*.104,0],[.044,.092+e*.136,0],[.036,.052+e*.096,0],[-.055,.0445+e*.034,0],[-.078,-.008,0],[.075,-.008,0]];
    }else{
     frame={center:.016,r:.2,width:.236,az:-.3,el:.2,shift:.03,exp:1.5,apart:[-.4,.26,1]};
     marks=[[2,5,'P · 1'],[27,5,'R · 3'],[47,5,'Штекер'],[60,5,'Клеммы'],[72,90,'Катушка'],[46,90,'Сердечник'],[2,90,'Золотник'],[2,72,'A · 2']];
     mounts=(s,o,e)=>{const v=(x,y,k=0)=>[(x-38-138*e+k*e)/1000,y/1000,0];
      return [v(-17,46),v(17,38),[(84-38+2*e)/1000,(33+68*e)/1000,.004],[(84-38+2*e)/1000,(54+68*e)/1000,0],v(92,-14,262),v(65,-5,104),v(-7,-7,74),v(0,-44)]};
    }
    root.traverse(m=>{if(m.isMesh&&m.material.clippingPlanes&&!m.isInstancedMesh&&!m.material.transparent)covers.push([m,m.material])});
    return {root,extern,covers,units:u.units,dismantle:u.strip(root),groups:{},frame,marks,mounts,turns:{[fr?'fr':avb?'bypass':'manual']:u.handle},live:()=>true,move(s,o,e,dt){
      const r=o.o;
      if(fr){u.kind(s.frType);u.update({set:s.sim.cfg.supply.p,flow:r.frFlow,p:r.pSup,load:s.viewID?s.load*.18*CISim.orifice(s.p,0):Math.max(0,r.qB)+Math.max(0,r.qRelay)},e,dt);extern.position.z=e*70}
      else if(avb)u.update({q:r.qB,by:r.qBy??s.qBy,pilot:s.viewID?s.qBy:r.q2-r.ex2,screw:s.bypass??s.sim.cfg.booster?.bypass},e,dt);
      else{
       const a=s.sovSide==='R';
       u.update({on:(a?r.sovR:r.sovP).pass,q:a?r.q1-r.ex1:r.q2-r.ex2,manual:s.manual,pull:s.pull},e,dt);
      }
    }};
  }
  // ---------- ASD-5000: общие детали ----------
  // Один и тот же прибор на стенде, на приводе и в Наряде. Форма — по трём фотографиям прибора (закрыт, открыт, крышка изнутри),
  // габарит 175,5 × 100 мм — РЭ MASD-5000, с. 36. Координаты — миллиметры прибора, крышка к +z, стык крышки z = ASDZ.
  // Стенд крупнее в ASDK раз: туда детали ставит asdFrame. Логотипов нет: на табличке и шкалах нейтральные надписи.
  // Условно: толщина стенок, высота площадок кожуха, резьба винтов крупнее настоящей, чтобы ход был виден.
  const ASDK=198/175.5,ASDZ=77.5,LCDX=45.5,LCDY=15.5,WINX=45.5,WINY=14.5,SX=82.5,SY=44.8,BTN=[21,37.3,53.6,69.9];
  const navy=M.paint({color:0x343a47,roughness:.86,clearcoat:0}),maroon=M.plastic({color:0x42302c,roughness:.52}),cordRed=M.rubber({color:[.2,.022,.018]}),
    orange=M.plastic({color:0xf07112,roughness:.4}),bezel=M.aluminium({color:[.74,.75,.75],roughness:.34}),edge=M.paint({color:0x515866,roughness:.8,clearcoat:0}),
    clear=new T.MeshPhysicalMaterial({color:0xf4fbff,transparent:true,opacity:.09,roughness:.05,depthWrite:false});
  const asdFrame=p=>{const g=group(p,0,0,40-ASDZ*ASDK);g.scale.setScalar(ASDK);return g};
  // Прямоугольник ±w × ±h со срезанными углами: c — катет среза, r — скругление вершин. При c = 0,586 r угол круглый.
  function asdCut(w,h,c,r=2){
    const out=[],m=5,k=r/Math.cos(pi/8);
    [[w,c-h],[w,h-c],[w-c,h],[c-w,h],[-w,h-c],[-w,c-h],[c-w,-h],[w-c,-h]].forEach(([x,y],i)=>{
      const a=(i-1)*pi/4,cx=x-k*Math.cos(a+pi/8),cy=y-k*Math.sin(a+pi/8);
      for(let j=0;j<=m;j++){const t=a+j/m*pi/4;out.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])}});
    return out;
  }
  const asdRound=(w,h,r)=>asdCut(w,h,r*.5858,r),poly=(l,Path=T.Shape)=>new Path(l.map(v=>new T.Vector2(...v)));
  // Крестовый винт: стержень с ниткой вдоль −z, головка к +z. Каждый — отдельный узел, крутится вокруг своей оси.
  function crossScrew(p,x,y,z,r,len,rod=r*.5){
    const a=live(group(p,x,y,z)),t=group(a);t.rotation.x=pi/2;helix(t,metal,rod,-len,0,rod*1.2);
    mesh(t,G.lathe([[0,0],[r,0],[r,r*.3],[r*.8,r*.62],[r*.45,r*.78],[0,r*.78]],28,{crease:20}),metal);
    for(const k of [pi/4,-pi/4])block(a,bakelite,r*1.15,r*.24,.3,0,0,r*.78,.05).rotation.z=k;
    return bake(a);
  }
  // Крышка: оболочка со срезанными углами, фланец под головками винтов, окно в рамке, табличка.
  // Изнутри — бобышка-кольцо с четырьмя приливами, следы выталкивателей, схема подключения. Прокладку кладёт asdCord.
  function asdLid(p){
    const outer=[],inside=[],foot=z=>[asdCut(87.5,49.7,3.2,5),z],n=8;
    for(let i=0;i<=n;i++){const z=86+10*Math.sin(i/n*pi/2),u=(z-86)/10,d=2.4+6.8*(1-Math.sqrt(Math.max(0,1-u*u)));outer.push([asdCut(87.75-d,50-d,15.4-d*.9,3),z])}
    outer.unshift([asdCut(86,48.3,13.8,2.6),79.8]);
    for(let i=0;i<=n;i++){const u=i/n;inside.unshift([asdCut(80.4-3*u*u,42.9-3.5*u*u,12-6*u,2+2*u).map(([x,y])=>[x<0?x*(1-.05*u*u):x,y<0?y*(1-.09*u*u):y]),84+9*Math.sin(u*pi/2)])}
    inside.push([asdCut(81,43.5,12,2),ASDZ+.1]);
    loft(p,navy,[...inside,inside.at(-1),foot(ASDZ+.1),foot(ASDZ+.1),foot(79.4),foot(79.4),outer[0],...outer],[0,0]);
    const hole=(w,h,r,x=0,y=0)=>rounded(w,h,r,T.Path,x,y),wall=(l,z,d)=>{const s=poly(l);s.holes.push(hole(62,39,2,WINX,WINY));mesh(p,extruded(s,d,0),navy,0,0,z)};
    wall(outer.at(-1)[0],93,3);
    const ring=(w,h,r,z,d,b,m=navy)=>{const s=rounded(w,h,r);s.holes.push(hole(62+2*b,39+2*b,2));mesh(p,extruded(s,d,b),m,WINX,WINY,z)};
    ring(71,48,4,93,3.4,.8);ring(69,46,2.5,89.6,3.2,.5,edge);
    {const s=rounded(62.4,39.4,2);s.holes.push(hole(60.6,37.6,1.4));mesh(p,extruded(s,2.6,0),bakelite,WINX,WINY,93)}
    mesh(p,new T.PlaneGeometry(61,38),clear,WINX,WINY,95.7);mesh(p,new T.PlaneGeometry(61,38),clear,WINX,WINY,92.6).rotation.y=pi;
    // Табличка в утопленной рамке
    block(p,bakelite,38.6,11.6,.5,44,-29.5,96,.1);
    decal(p,37.6,10.6,44,-29.5,96.32,(g,w,h)=>{
      const q=g.createLinearGradient(0,0,w,h);[[0,'#b9bdbf'],[.35,'#e3e5e5'],[.6,'#c2c6c8'],[1,'#d8dbdb']].forEach(v=>q.addColorStop(...v));g.fillStyle=q;g.fillRect(0,0,w,h);
      g.strokeStyle='#ffffff38';g.lineWidth=1.5;for(let i=0;i<70;i++){const y=(i*.618%1)*h;g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()}
      g.fillStyle='#1d3f86';g.font='italic 700 '+h*.52+'px Arial,sans-serif';g.fillText('ASD-5000',w*.5,h*.4,w*.9);
      g.fillStyle='#20262c';g.font='600 '+h*.21+'px Arial,sans-serif';g.fillText('ПОЗИЦИОНЕР · 4–20 мА · HART',w*.5,h*.81,w*.9)},{px:1024,clip:false});
    // Изнутри: кольцо, приливы, перемычки к рамке окна
    mesh(p,G.lathe([[19,89.4],[21.7,89.4],[21.7,93.4],[19,93.4]],64),edge,-7.5,-10.5,0,'z');
    for(const x of [-15.3,15.3])for(const y of [-15.3,15.3]){mesh(p,G.lathe([[1.4,88.8],[3.4,88.8],[3.4,93.4],[1.4,93.4]],28),edge,x-7.5,y-10.5,0,'z');cylinder(p,bakelite,1.5,.4,x-7.5,y-10.5,89.6,'z')}
    for(const l of [[[11.4,-10],[11.4,-19],[9.8,-27.6],[7,-25],[9.4,-20],[10.2,-14]],[[11.4,1],[11.4,8],[8,8],[7,5],[10.4,2]]])mesh(p,extruded(poly(l),3.4,0),edge,0,0,89.6);
    for(const [x,y] of [[23,-22],[3,28],[-16,17],[-64,31],[-27,-34],[58,-24]])mesh(p,G.lathe([[3.2,92.75],[3.5,92.75],[3.5,93.1],[3.2,93.1]],36),edge,x,y,0,'z');
    block(p,edge,6,8,3,43,39.6,91.6,.5);
    asdWiring(p);
  }
  // Наклейка со схемой подключения на внутренней стороне крышки: верх — к манометрам. Рисунок — AsdWiring.
  function asdWiring(p){
    const t=decal(p,56,34.6,-52.6,-5.6,92.72,(g,w)=>{
      const A=AsdWiring,u=w/A.w,bg=g.createLinearGradient(0,0,A.w,A.h);g.scale(u,u);[['#c9cccd',0],['#dcdfe0',.5],['#c2c6c8',1]].forEach(v=>bg.addColorStop(v[1],v[0]));
      g.fillStyle=bg;g.fill(new Path2D(A.sheet));g.strokeStyle=g.fillStyle=A.ink;g.lineWidth=3.2;g.lineCap='round';g.stroke(new Path2D(A.lines));g.fill(new Path2D(A.dots));
      g.lineWidth=.9;for(const [v,x,y,z] of A.text){g.font=z+'px "Arial Narrow",Arial,sans-serif';g.fillText(v,x,y);g.strokeText(v,x,y)}
    },{px:2048,clip:false});t.material.toneMapped=false;t.material.map.anisotropy=16;
    t.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0,1,0),new T.Vector3(1,0,0),new T.Vector3(0,0,-1)));return t;
  }
  // Красно-бордовая прокладка в канавке по периметру крышки.
  function asdCord(p){
    const l=asdCut(84.1,46.4,12.9,2).map(([x,y])=>new T.Vector3(x,y,ASDZ)),way=new T.CurvePath();
    l.forEach((v,i)=>way.add(new T.LineCurve3(v,l[(i+1)%l.length])));return mesh(p,new T.TubeGeometry(way,240,1.25,8,true),cordRed);
  }
  const asdLidScrews=p=>[[-SX,SY],[SX,SY],[-SX,-SY],[SX,-SY]].map(([x,y])=>crossScrew(p,x,y,79.5,4.1,14.5,2.2));
  // Кожух плат: карманы под колодки, гладкое поле с заглушкой, площадка с окном ЖКИ и кнопками ▲ ▼ Mo Ent.
  const SHROUD=[[-38.6,-41],[-38.6,40.6],[28.6,-40.4],[28.6,40.4],[76.6,-17]];
  // keys — список, в который кладём подвижные кнопки (для прибора, у которого их нажимают в 3D).
  function asdShroud(p,keys){
    const x0=-62.5,x1=-48.4,comb=[[-46.4,-45],[-46.4,45],[x0,45]];
    for(const [y,h] of [[26.7,8.7],[7.4,8.7],[-12.1,8.7],[-28.5,6]])comb.push([x0,y+h],[x1,y+h],[x1,y-h],[x0,y-h]);comb.push([x0,-45]);
    mesh(p,extruded(poly(comb),5.2,.35,1),maroon,0,0,72);
    mesh(p,extruded(poly([[-46.8,71],[-42.4,71],[-42.4,73.8],[-45.6,77.5],[-46.8,77.5]]),90,0),maroon,0,45,0).rotation.x=pi/2;
    const circle=(s,x,y,r)=>{const h=new T.Path();h.absarc(x,y,r,0,2*pi,true);s.holes.push(h)};
    const floor=poly([[-46.6,-45],[12,-45],[12,45],[-46.6,45]]);for(const [x,y] of SHROUD.slice(0,2))circle(floor,x,y,3.2);mesh(p,extruded(floor,2,0),maroon,0,0,72);
    for(const [x,y] of SHROUD)mesh(p,G.lathe([[1.9,70],[4.7,70],[4.7,74.7],[4,74.7],[4,72.6],[1.9,72.6]],32),maroon,x,y,0,'z');
    // Площадка
    const deck=poly([[10.3,-44.6],[69.4,-44.6],[81.5,-32.5],[81.5,32.5],[69.4,44.6],[10.3,44.6]]);
    deck.holes.push(rounded(62.6,38.8,1,T.Path,LCDX,LCDY));for(const x of BTN)circle(deck,x,-29.6,6.2);for(const [x,y] of SHROUD.slice(2))circle(deck,x,y,3.9);
    mesh(p,extruded(deck,9,.6,2),maroon,0,0,72.6);
    const bar=rounded(65,15,1.6,T.Shape,45.45,-29.6);for(const x of BTN)circle(bar,x,-29.6,6.2);mesh(p,extruded(bar,.5,.3,1),maroon,0,0,82.2);
    BTN.forEach((x,i)=>{const cap=keys?live(group(p,x,-29.6,85)):p;keys?.push({k:'UDME'[i],cap,w:14,h:20});mesh(cap,G.lathe([[0,76],[5.7,76],[5.7,83.6],[5.2,84.5],[3.6,85],[0,85.2]],40,{crease:50}),orange,keys?0:x,keys?0:-29.6,keys?-85:0,'z')});
    mesh(p,G.lathe([[0,0],[1.7,0],[1.4,1.1],[0,1.6]],20,{crease:60}),lens,12.6,-15.2,82.2,'z');
    // Заглушка в поле
    mesh(p,G.lathe([[0,73.6],[4.3,73.6],[4.3,75.4],[3.7,76],[0,76.2]],36,{crease:50}),bakelite,-13.7,-12.6,0,'z');
    // Белая краска: без тональной коррекции, иначе сереет. Размеры сняты с фотографии.
    const W='#ffffff',print=(...a)=>{const t=decal(...a);t.material.toneMapped=false;t.material.map.anisotropy=16;return t},F='600 ',S='px Arial,sans-serif';
    print(p,46,10,55.4,39.6,82.28,(g,w)=>{const u=w/46,f=s=>g.font=F+s*u+S;g.fillStyle=g.strokeStyle=W;g.textAlign='left';
      f(3.3);g.fillText('Push',2.2*u,2.7*u);const a=2.8*u+g.measureText('Push ').width;f(2.7);const m=g.measureText('Mo').width;g.fillText('Mo',a+.7*u,2.8*u);g.lineWidth=.36*u;g.strokeRect(a,.8*u,m+1.4*u,3.8*u);
      f(3.3);g.fillText('button 5 seconds',a+m+2.9*u,2.7*u);g.fillText('to start auto-calibration.',2.2*u,7.2*u)},{px:1536,clip:false});
    print(p,61,11,45.45,-12.6,82.28,(g,w)=>{const u=w/61,X=x=>(x-14.95)*u,y=5.5*u;g.fillStyle=g.strokeStyle=W;g.lineWidth=.6*u;g.lineJoin=g.lineCap='round';
      for(const [x,k] of [[BTN[0],1],[BTN[1],-1]]){g.beginPath();g.moveTo(X(x)-3.7*u,y+2.9*u*k);g.lineTo(X(x)+3.7*u,y+2.9*u*k);g.lineTo(X(x),y-3.2*u*k);g.closePath();g.stroke()}
      g.strokeRect(X(BTN[2])-4.3*u,y-3.2*u,8.6*u,6.4*u);g.font=F+5.1*u+S;g.fillText('Mo',X(BTN[2]),y+.25*u);
      const e=X(BTN[3])-1.6*u;g.fillText('Ent',e-.4*u,y-1.5*u);g.lineWidth=.5*u;g.stroke(new Path2D(`M${e+4.6*u} ${y-3*u}V${y+2.9*u}H${e-3.6*u}M${e-2*u} ${y+1.7*u}L${e-3.6*u} ${y+2.9*u}L${e-2*u} ${y+4.1*u}`))},{px:1536,clip:false});
    // Печать у клемм: номера, знаки, скобки, названия цепей
    print(p,17,84,-33.4,-2,74.12,(g,w)=>{const u=w/17,X=x=>(x+41.9)*u,Y=y=>(40-y)*u,f=s=>g.font=F+s*u+S;g.fillStyle=g.strokeStyle=W;g.lineWidth=.45*u;
      const name=(s,y)=>{f(3.7);g.save();g.translate(X(-28.2),Y(y));g.rotate(pi/2);g.fillText(s,0,0);g.restore()},no=(s,y)=>{f(4.2);g.fillText(s,X(-39.2),Y(y))};
      for(const [y,l,t] of [[26.7,['16','15','14'],'LIMIT 2'],[7.4,['13','12','11'],'LIMIT 1']]){l.forEach((s,i)=>no(s,y+5.3-5.3*i));g.stroke(new Path2D(`M${X(-36)} ${Y(y+5.3)}H${X(-33)}V${Y(y-5.3)}H${X(-36)}M${X(-33)} ${Y(y)}H${X(-31)}`));name(t,y)}
      for(const [y,s,c] of [[-6.8,'1','+'],[-12.1,'2','-'],[-17.4,'3','F'],[-25.85,'4','+'],[-31.15,'5','-']]){no(s,y);if(c==='F'){g.fillText('F',X(-34),Y(y));continue}
        g.beginPath();g.arc(X(-34),Y(y),2.15*u,0,7);g.stroke();g.stroke(new Path2D(`M${X(-35.4)} ${Y(y)}H${X(-32.6)}`+(c==='+'?`M${X(-34)} ${Y(y-1.4)}V${Y(y+1.4)}`:'')))}
      name('INPUT',-11.4);name('OUTPUT',-28.9)},{px:410,clip:false});
    decal(p,9,9,-10,13.6,74.12,(g,w)=>{g.fillStyle='#eceeee';g.beginPath();g.arc(w/2,w/2,w/2,0,7);g.fill();g.fillStyle='#26303a';g.font='600 '+w*.34+'px Arial,sans-serif';g.fillText('ОТК',w/2,w*.52)},{px:128,clip:false});
  }
  const asdShroudScrews=p=>SHROUD.map(([x,y])=>crossScrew(p,x,y,72.6,3.4,12,1.6));
  // ЖКИ. state({what,value,text,flags,lit}) — экран меню и цифры, null — нет питания: видны только деления стекла.
  // Вызов show(задание, положение, ток) — рабочий экран RUN. Перерисовка только при смене содержимого.
  // Семисегментные цифры ЖК: контуры сегментов и какие горят.
  const seg=['M5 4H31','M33 7V33','M33 41V67','M5 70H31','M3 41V67','M3 7V33','M5 37H31'].map(d=>new Path2D(d)),on={0:'012345',1:'12',2:'01346',3:'01236',4:'1256',5:'02356',6:'023456',7:'012',8:'0123456',9:'012356','-':'6',' ':''};
  function asdScreen(p){
    block(p,bakelite,64.6,41,2,LCDX,LCDY,79.3,.3);
    const t=decal(p,62.4,38.6,LCDX,LCDY,80.4,()=>{},{px:1024,clip:false});t.material.transparent=false;t.material.depthWrite=true;let was;
    const show=(sp,pv,mA)=>show.state({what:'PV',value:pv,text:'SV '+sp,flags:mA+' mA  ○',lit:['RUN']});
    show.state=o=>{
      const key=JSON.stringify(o);if(key===was)return false;was=key;const c=t.material.map.image,q=c.getContext('2d'),w=c.width,h=c.height,mono='ui-monospace,"DejaVu Sans Mono",Menlo,monospace';q.setTransform(1,0,0,1,0,0);q.globalAlpha=1;
      const bg=q.createLinearGradient(0,0,w,h);(o?['#929d80','#a5b093','#8b9679']:['#5a5d4b','#6d705b','#56594a']).forEach((v,i)=>bg.addColorStop(i/2,v));q.fillStyle=bg;q.fillRect(0,0,w,h);
      q.strokeStyle=q.fillStyle='#161d14';q.lineWidth=3;
      q.stroke(new Path2D(`M${w*.137} ${h*.05}V${h*.98}M${w*.137} ${h*.165}H${w*.96}M${w*.25} ${h*.05}V${h*.165}M${w*.43} ${h*.05}V${h*.165}M${w*.66} ${h*.05}V${h*.165}M${w*.16} ${h*.68}H${w*.96}`));
      if(o){
        const x1=w*.95;q.textBaseline='middle';q.textAlign='left';q.font='700 42px '+mono;
        ['DISP','MAN','MON','RUN','AUTO','PARM','TEST','LOCK'].forEach((n,i)=>{q.globalAlpha=o.lit?.includes(n)?1:.14;q.fillText(n,w*.014,h*(.075+.122*i),w*.115)});q.globalAlpha=1;
        q.textAlign='right';q.font='700 50px '+mono;q.fillText(o.flags||'',x1,h*.1);q.font='700 56px '+mono;q.fillText('%',x1,h*.6);
        q.textAlign='left';q.fillText(o.what||'PV',w*.16,h*.245);
        const v=String(o.value??'');
        if(/^[-\d. ]+$/.test(v)){const k=3.15,m=46*k,dot=44,left=x1-50-Math.max([...v].filter(z=>z!=='.').length,1)*m-(v.includes('.')?dot:0),y=h*.245;let n=0,dx=0;q.lineCap='butt';
          for(const z of v){if(z==='.'){q.beginPath();q.arc(left+n*m+8,y+70*k-4,15,0,7);q.fill();dx=dot;continue}
            q.save();q.translate(left+n*m+dx,y);q.scale(k,k);q.transform(1,0,-.07,1,3,0);q.lineWidth=6.6;seg.forEach((d,i)=>{q.globalAlpha=(on[z]||'').includes(i)?1:.06;q.stroke(d)});q.restore();n++}}
        else{q.textAlign='right';q.font='700 200px '+mono;q.fillText(v,x1-60,h*.43,w*.6)}
        q.textAlign='right';q.font='700 150px '+mono;q.fillText(o.text||'',x1,h*.84,w*.79);
      }
      q.fillStyle='rgba(255,255,255,.06)';q.beginPath();q.moveTo(0,0);q.lineTo(w*.45,0);q.lineTo(w*.25,h);q.lineTo(0,h);q.fill();
      t.material.map.needsUpdate=true;return true};
    show.blank=()=>show.state(null);show.screen=t;show.state(null);return show;
  }
  // Манометр прибора: нержавеющий обод, белая шкала bar / psi. Возвращает стрелку, угол даёт asdTurn(бар).
  const asdTurn=bar=>2.356-4.712*clamp01(bar/10.342);let asdDialMap;
  function asdGauge(p,x,y,z,r,stem=6){
    const g=group(p,x,y,z);cylinder(g,brass,r*.3,stem,0,0,-8-stem/2,'z');
    mesh(g,G.lathe([[0,-8],[r*.9,-8],[r*.96,-6.5],[r*.96,3],[r,4],[r,7.4],[r*.97,8.6],[r*.93,9],[r*.89,8.6],[r*.88,5],[0,5]],56),bezel,0,0,0,'z');
    if(!asdDialMap){
      const c=document.createElement('canvas');c.width=c.height=1024;const q=c.getContext('2d'),ink='#050607';q.fillStyle='#d3d6d7';q.fillRect(0,0,1024,1024);q.translate(512,512);q.strokeStyle=q.fillStyle=ink;q.textAlign='center';q.textBaseline='middle';
      const tick=(bar,a,b,w)=>{const t=asdTurn(bar),s=-Math.sin(t),k=-Math.cos(t);q.lineWidth=w;q.beginPath();q.moveTo(s*a,k*a);q.lineTo(s*b,k*b);q.stroke()},put=(s,bar,r,size)=>{const t=asdTurn(bar);q.font='700 '+size+'px "Arial Narrow",Arial,sans-serif';q.fillText(s,-Math.sin(t)*r,-Math.cos(t)*r,size*1.5)},turn=v=>-pi/2-asdTurn(v);
      q.lineWidth=9;q.beginPath();q.arc(0,0,316,turn(0),turn(10.342));q.stroke();
      for(let i=0;i<=20;i++)tick(i/2,318,i%4?290:268,i%4?8:15);
      for(let i=0;i<=30;i++)tick(i*5/14.504,314,i%6?348:366,i%6?8:15);
      for(const v of [0,2,4,6,8,10])put(String(v),v,214,88);for(const v of [30,60,90,120,150])put(String(v),v/14.504,434,88);
      q.font='700 66px "Arial Narrow",Arial,sans-serif';q.fillText('bar',0,316);q.fillText('psi',0,382);
      for(const k of [-1,1]){q.fillStyle='#8d9296';q.strokeStyle='#2a2d30';q.lineWidth=6;q.beginPath();q.arc(k*46,232,27,0,7);q.fill();q.stroke();q.lineWidth=9;q.beginPath();q.moveTo(k*46-15,232);q.lineTo(k*46+15,232);q.moveTo(k*46,217);q.lineTo(k*46,247);q.stroke()}
      asdDialMap=new T.CanvasTexture(c);asdDialMap.colorSpace=T.SRGBColorSpace;asdDialMap.anisotropy=16;
    }
    const face=new T.Mesh(new T.CircleGeometry(r*.88,56),new T.MeshBasicMaterial({map:asdDialMap,toneMapped:false})/* свет и фонарь не выжигают шкалу */);face.position.z=5.2;g.add(face);
    const needle=live(group(g,0,0,6.2)),a=r*.78;
    mesh(needle,extruded(poly([[-r*.085,-r*.34],[r*.085,-r*.34],[r*.085,-r*.08],[r*.05,0],[r*.016,a],[-r*.016,a],[-r*.05,0],[-r*.085,-r*.08]]),.5,0),bakelite);cylinder(needle,bezel,r*.09,1.2,0,0,.6,'z');bake(needle);
    mesh(g,new T.CircleGeometry(r*.89,56),clear,0,0,8.2);bake(g);return needle;
  }
  // Начинка ASD-5000 под кожухом: общая для отдельного прибора и для сборки, в координатах стенда.
  // Основная плата: зелёные колодки под карманами кожуха (РЭ с. 25), контроллер, модем HART, ЦАП I/P, опторазвязка, гнёзда фишек.
  function asdMain(){
    const mb=MachineKit.board({w:44,h:98,color:'green',seed:3,traces:120,holes:[],name:'Основная плата'}),tx=-12,tk={pitch:6,depth:9,z:12,rot:-90,color:0x4fa257};
    mb.terminal(tx,30.1,3,tk).terminal(tx,8.35,3,tk).terminal(tx,-13.65,3,tk).terminal(tx,-32.2,2,tk);
    for(const [y,l] of [[36.1,['16','15','14']],[14.35,['13','12','11']],[-7.65,['1','2','3F']],[-29.2,['4','5']]])l.forEach((s,i)=>mb.text(-19.2,y-6*i,s,2.4));
    mb.text(-4.6,30.1,'LIMIT 2',2,'#e9f2ea',90).text(-4.6,8.35,'LIMIT 1',2,'#e9f2ea',90).text(-4.6,-13.65,'INPUT',2,'#e9f2ea',90).text(-4.6,-32.2,'OUTPUT',2,'#e9f2ea',90)
      .qfp(7,14,{size:12,n:14,label:['MCU','32 бит']}).crystal(8,1.4,{label:'8.000'}).soic(8,-8,{n:16,label:'HART',w:10.4}).soic(2,39,{n:8,label:'РЕЛЕ 2'}).soic(2,29.6,{n:8,label:'РЕЛЕ 1'})
      .soic(18.4,-7,{n:8,label:'ЦАП I/P',rot:90}).soic(1.6,-18.6,{n:8,label:'4–20'}).coil(11,-18.6,{size:6.4,label:'470'}).elcap(18,-19,{r:3,h:6,label:'47 µF'}).tant(11,31,{label:'22'}).tant(18.4,28,{rot:90,label:'10'})
      .box(18.6,13,5.8,17,4,0xf1efe4).box(...PLUG.mps,9.9,5.8,4,0xf1efe4).box(...PLUG.sens,12.4,5.8,4,0xf1efe4).box(...PLUG.coil,7.4,5.8,4,0xf1efe4)
      .text(1.6,-36.6,'MPS',2).text(14.6,-36.6,'P SENS',2).text(5.6,-27,'I/P COIL',2).text(14.6,23.6,'ЖКИ',2).led(17.6,41,{}).text(17.6,38,'RUN',1.6)
      .screw(-19.6,46.4,{r:1.7}).screw(19.6,46.4,{r:1.7}).screw(-19.6,-46.4,{r:1.7}).screw(19.6,-34,{r:1.7});
    [[9.4,41,0],[9.4,38,0],[-2.6,24,0],[1,24,0],[14.4,1.5,0],[14,-13,90],[.4,-1.4,0],[2,-13.6,0],[5.4,-13.6,0],[12.4,34.6,0],[12.4,43.6,0]].forEach(([x,y,rot],i)=>i%2?mb.cap(x,y,{rot}):mb.res(x,y,{rot,label:['103','472','101'][i%3]}));
    return mb.build();
  }
  // Гнёзда фишек на основной плате: РЭ разъёмов не показывает, места условные.
  const PLUG={mps:[1.6,-42],sens:[14.6,-42],coil:[5.6,-31],lcd:[18.6,13]},MAINX=-50,MAINZ=23;
  // Фишка в гнезде основной платы: колодка с защёлкой, выходит вдоль +z. Лежит в одной группе со своим жгутом.
  function asdPlug(p,key,n,turn=0){
    const g=group(p,MAINX+PLUG[key][0],PLUG[key][1],MAINZ+4.8);g.rotation.z=turn;const L=n*2.5+.9;
    block(g,ptfe,L,4.4,3.4,0,0,1.7,.4);block(g,ptfe,L*.34,.9,4,0,2.5,1.6,.2);for(let i=0;i<n;i++)block(g,brass,1,.3,1.6,(i-(n-1)/2)*2.5,-2.2,2,.05);
    return bake(g);
  }
  // Плата ЖКИ с кнопками и сам экран. Возвращает show(задание, положение, ток).
  function asdKeys(p){
    const lb=MachineKit.board({w:78,h:84,color:'green',seed:9,traces:70,name:'Плата ЖКИ'}),X=x=>x*ASDK-54;
    lb.box(X(LCDX),LCDY*ASDK+2,72,46,8,0x20262b).header(-24,-13,8,{pitch:2,shroud:false}).soic(16,-14,{n:16,label:'ЖКИ'}).fill(14);
    BTN.forEach(x=>lb.button(X(x),-31.4,{size:7,cap:2.6}));
    const lg=lb.build();lg.position.set(54,-2,32);p.add(lg);return asdScreen(asdFrame(p));
  }
  // Позиционер ASD-5000. РЭ MASD-5000: с. 9 (внешний вид), 12 (принцип), 25 (клеммы), 33 (разборка), 34 (16 позиций).
  // Цепь: ток 4…20 мА → основная плата → моментный двигатель и сопло → пилотная мембрана → пилотный клапан → OUT1.
  // Обратная связь: рычаг → вал с магнитом → бесконтактный датчик MPS. Датчики давления — на плате I/P.
  // Условно: ширина платы в разрезе (не закрывает механику), микросхемы и разводка, размеры сёдел, магнит крупнее.
  function positioner(){
    const root=group(scene);root.scale.setScalar(.001);
    const all=group(root,-14,0,0),extern=group(all),housing=group(all),aero=group(all),airline=group(aero),motor=group(aero,-4,16,0),relay=group(aero,52,3,0),motorB=group(aero,-4,16,0),relayB=group(aero,52,3,0),mps=group(all,-10,-33,0),
      sensor=group(aero,11,-31,-8),main=group(all,MAINX,0,MAINZ),links=group(all),block5=group(all),rings=group(all),amScrew=group(all),
      lcdB=group(extern),face=group(extern),lid=group(extern),lidRing=group(lid),lidScrews=group(extern),faceScrews=group(extern),gauges=group(extern),covers=[];
    tag(housing,'Корпус',airline,'Воздушная плита',motor,'Моментный двигатель I/P',relay,'Пилотный клапан',mps,'Датчик положения: механика',block5,'Блок манометров',rings,'Кольца блока манометров',amScrew,'Винт «Авто / Ручной»',face,'Кожух плат',faceScrews,'Винты кожуха',lid,'Крышка с окном',lidRing,'Прокладка крышки',lidScrews,'Винты крышки',gauges,'Манометры');
    // 1 · Корпус, кабельный ввод и заглушка слева, вентиляция снизу
    block(housing,navy,198,112.8,7,0,0,-42,3,true);casting(housing,'asdRim',navy);
    for(const y of [-22,22])mesh(housing,asdBore(ASDK),metal,-99.2,y,0,'x',true);
    for(const [x,y] of [[-86,46],[-86,-46],[-34,46],[-34,-46]])cylinder(housing,metal,2.6,60,x,y,-7,'z');
    mesh(housing,G.lathe([[4,-3],[4,-28],[8,-28],[11,-22],[11,-9],[9,-7],[9,8],[4,8]],28),bakelite,-102,-22,0,'x',true);hex(housing,bakelite,14,6,-105,-22,0,'x',true);
    for(let i=0;i<10;i++){const a=i*pi/5;block(housing,bakelite,12,2,2.4,-118,-22+Math.sin(a)*11,Math.cos(a)*11,.6,true).rotation.x=-a}
    mesh(housing,G.lathe([[0,-9],[10,-9],[14,-3],[14,0],[9,0],[9,5],[0,5]],36),navy,-100,22,0,'x',true);
    screwZ(housing,-96,0,42,4,8);
    mesh(housing,G.lathe([[3,-78],[14,-78],[17,-74],[17,-57.4],[6.6,-57.4],[6.6,-49],[3,-49]],32),bakelite,20,0,0,'y',true);
    for(let i=0;i<7;i++)block(housing,ink,1.4,7,.6,11+i*3,-67,16.9-Math.abs(i-3)*.75,.1);
    hose(housing,seal,3.9,[[-88,-22,0],[-110,-22,0],[-134,-22,0],[-144,-27,0],[-148,-38,0]]);
    // 4 · Винт «Авто / Ручной»
    thread(amScrew,bronze,4,42,55);mesh(amScrew,G.lathe([[0,55],[6,55],[6.6,57],[6,60],[0,60]],24),bronze,0,0,0).position.x=0;
    for(const m of amScrew.children)m.position.x=52;block(amScrew,bakelite,8,1,1.4,52,60,0,.2);sign(housing,'А   М',7,52,57.6,20,'#e8eef2').rotation.x=-pi/2;
    // 3 · Воздушная плита с каналами под пилотом и двигателем
    {const s=new T.Shape();[[-32,46],[84,46],[84,-46],[26,-46],[26,-14],[-32,-14]].forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));
     for(const [x,y] of [[-22,38],[78,40],[78,-40]]){const h=new T.Path();h.absarc(x,y,2.6,0,2*pi,true);s.holes.push(h)}
     mesh(airline,extruded(s,8,1,1),inox,0,0,-37);}
    for(const [x,y] of [[34,34],[70,34],[34,-34],[70,-34],[52,-3]]){cylinder(airline,inox,8,8,x,y,-26,'z');cylinder(airline,nbr,5,1,x,y,-21.8,'z',3)}
    block(airline,inox,34,34,6,8,-31,-24,3);const airBolts=[[-28,42],[80,20],[80,-20],[30,-42]].map(([x,y])=>crossScrew(airline,x,y,-28,3.6,12));tag(airBolts,'Винты воздушной плиты');
    // 8 · Моментный двигатель: ярмо, две катушки, магнит, заслонка на пружинной подвеске, сопло
    cylinder(motor,epoxy,25.5,40,0,0,-2,'z',24,true);cylinder(motor,epoxy,24.4,2,0,0,-21,'z',0,true);cylinder(motor,epoxy,24.4,2,0,0,17,'z',0,true);
    const coilBolts=[.75,2.4,3.9,5.5].map(a=>crossScrew(motorB,Math.cos(a)*22,Math.sin(a)*22,18,2.4,8));tag(coilBolts,'Винты двигателя');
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
    const pilotBolts=[[-25,-30],[-25,-2],[25,8],[25,-22]].map(([x,y])=>crossScrew(relayB,x,y,22,3.2,10));tag(pilotBolts,'Винты пилота');
    // 5 · Блок манометров, 6 · манометры, 16 · кольца
    casting(block5,'asdBlock',navy);
    for(const y of [32,-33]){ferrule(block5,146,y,10,4,'x',9);port(block5,140,166,y,4,5.6)}
    hex(block5,metal,9,5,142.5,0,0,'x',true);cylinder(block5,metal,6,10,136,0,0,'x',0,true);
    [['OUT1',32],['OUT2',0],['SUP',-33]].forEach(([s,y])=>sign(block5,s,4.6,134.6,y,12.3,'#f2f5f7'));
    for(const y of [-33,-13])mesh(rings,G.lathe([[8.2,-1],[9.4,0],[8.2,1],[7.4,0]],28),nbr,101,y,0,'x');
    const out=asdGauge(gauges,122,24.6,34,22.6,16),sup=asdGauge(gauges,122,-24.6,34,22.6,16);
    // Три винта блока манометров, взрыв-схема на с. 34. Глубина условная.
    const blockBolts=[[44,8],[16,9],[-46,8]].map(([y,z])=>{const g=group(block5,126.2,y,z);g.rotation.y=pi/2;crossScrew(g,0,0,0,3.4,20);return live(g)});tag(blockBolts,'Винты блока манометров');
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
    // Провода между узлами: видны в сборе и в разрезе, при разносе фишки отстёгнуты. У каждой фишки свой жгут.
    const loom={},plug=(k,n,name,turn)=>{const g=group(loom[k]=group(links));asdPlug(g,k,n,turn);tag(g,name)};
    plug('mps',3,'Фишка MPS');plug('sens',4,'Фишка P SENS');plug('coil',2,'Фишка I/P COIL');plug('lcd',6,'Фишка ЖКИ',pi/2);
    const lead=(k,m,pts,r=.62)=>hose(loom[k].children[0],m,r,pts),px=(k,i,n)=>MAINX+PLUG[k][0]+(i-(n-1)/2)*2.5;
    [red,ink,yellow].forEach((m,i)=>lead('mps',m,[[px('mps',i,3),-42,31],[px('mps',i,3),-46,32.4],[-40+i,-49,26],[-24+i*2,-47,14],[-14+i*2,-42.4,10]]));
    [red,ink,green,white].forEach((m,i)=>lead('sens',m,[[px('sens',i,4),-42,31],[px('sens',i,4),-46.5,32],[-24+i*1.2,-50,26],[-2+i,-50,12],[8+i*2,-46,2],[8+i*2,-42.8,0]]));
    [red,blue].forEach((m,i)=>lead('coil',m,[[px('coil',i,2),-31,31],[px('coil',i,2),-26,33],[-34+i*2,-18,32.6],[-26+i,-6+i*2,26],[-23,i*2,17]]));
    for(let i=0;i<8;i++)lead('lcd',i?dim:red,[[-31.4,6+i*2,31],[-28.6,6+i*2,32.4],[-16,4+i*2,32],[2,i*1.6-2,29.4],[14,i*1.6-4,28.6],[19,i*1.6-6,30.6]],.55);
    const cores=group(housing);[red,ink,green].forEach((m,i)=>{const y=-7.65-6*i;hose(cores,m,.9,[[-90,-22+i-1,0],[-86,-21+i,10],[-80,y-3,22],[-75,y,27.6],[-66.4,y,27.9]])});
    // 14 · Плата ЖКИ с кнопками
    const show=asdKeys(lcdB);
    // 9 · Кожух плат с окном и кнопками; зелёные колодки видны в его карманах
    asdShroud(asdFrame(face));const faceB=asdShroudScrews(asdFrame(faceScrews));
    // 2 · Крышка, 13 · прокладка крышки
    asdLid(asdFrame(lid));asdCord(asdFrame(lidRing));const lidB=asdLidScrews(asdFrame(lidScrews));
    live(lidRing);for(const g of [housing,airline,motor,relay,mps,block5,amScrew,face,lid])bake(g);
    const inAir=trail(relay,IN,17,1.2,3.4),outAir=trail(relay,OUT,19,1.2,3.4),
     exh=trail(relay,EX,17,1.1,3),ip=trail(all,SIG,11,.9,2.6);
    root.traverse(m=>{if(m.isMesh&&m.material.clippingPlanes&&!m.isInstancedMesh&&!m.material.transparent)covers.push([m,m.material])});
    const pt=(x,y,z=0)=>[(x-14)/1000,y/1000,z/1000];
    const dismantle=asdPlan({lid,lidB,faceB,face,lcdB,loom,main,aero,airBolts,relay,pilotBolts,motor,coilBolts,sensor,mps,gauges,block5,blockBolts,rings,amScrew});
    return {root,extern,covers,dismantle,groups:{},frame:{center:-.006,r:.226,width:.322,az:.12,el:.15,shift:.01,exp:1.2,apart:[-.95,.36,1]},
     marks:[[2,5,(s,o,m)=>m==='solid'?'Крышка':'Двигатель I/P'],[64,5,(s,o,m)=>m==='solid'?'ЖКИ':'Мембрана'],[2,86,(s,o,m)=>m==='solid'?'Ввод кабеля':'Основная плата'],[34,92,(s,o,m)=>m==='solid'?'Вентиляция':'Датчик MPS'],[68,86,(s,o,m)=>m==='solid'?'OUT / SUP':'Пилот']],
     mounts:(s,o,e)=>extern.visible&&!e?[pt(-50,40,62),pt(52,17,58),pt(-124,-24),pt(20,-75,8),pt(152,-33)]:
      [pt(-4,26,-8*e+18*(e>0)),pt(60,24,2*e),pt(-50,-30,26+92*e),pt(-10,-33,-251*e-60*e),pt(70,-30,2*e)],
     live:()=>true,move(s,o,e,dt){
      const q=o.o.qRelay,dir=branch(q),dy=dir*(2.9+1.4*clamp01(Math.abs(q)));
      // На своём стенде ток задаёт ползунок (cmd), в комплексе — петля крана, экран ведёт меню прибора.
      const mA=s.cmd??s.o?.i??4;s.screen!==undefined?show.state(s.screen):show(Math.max(0,Math.min(100,(mA-4)/.16)).toFixed(1),(100*o.fraction).toFixed(1),mA.toFixed(2));
      axis.rotation.z=pi/4-o.fraction*pi/2;flapper.rotation.z=-dy*.022;
      setPilot(-dy);cap.position.y=-dy;pop.position.y=-Math.max(dy,0);spring.scale.y=(13-Math.max(dy,0))/13;
      out.rotation.z=asdTurn(o.o.pPos??s.p);sup.rotation.z=asdTurn(o.supply);
      inAir(dt,dir>0?q:0,[[114,-36],[12,-36],[11,-28-dy/2],[4,-28-dy/2],[4,-21.7],[12,-21.7],[12,-16]]);
      outAir(dt,dir?q:0,[[12,-16],[58,-16],[58,29],[114,29]]);
      exh(dt,dir<0?-q:0,[[12,-16],[12,-13.5-dy/2],[0,-13.5-dy/2],[0,2],[-31,2],[-33,-3,6],[-32,-46,6],[-32,-54],[-32,-88]]);
      ip(dt,dir?q:0,[[9.5,24,1.6],[9.5,9,1.6],[19.4,9,1.6],[19.4,35,1.6],[50,35]]);
      links.visible=e<.02;loom.lcd.visible=extern.visible;
      housing.position.z=-175*e;at(amScrew,e,0,34,-175);at(block5,e,46,0,-175);at(rings,e,22,0,-175);at(gauges,e,46,0,-129);
      mps.position.z=-251*e;airline.position.z=-82*e;motor.position.z=motorB.position.z=-8*e;relay.position.z=relayB.position.z=2*e;sensor.position.z=-8-8*e;
      main.position.z=MAINZ+92*e;lcdB.position.z=130*e;face.position.z=158*e;faceScrews.position.z=182*e;lidRing.position.z=-18*e;lid.position.z=222*e;lidScrews.position.z=254*e;
     }};
  }

  // БКВ LSB-3060: та же геометрия, что на стенде блока (core/switchbox/body.js), опорная плоскость на y = 0.
  // Привод открывает по часовой стрелке, поэтому dir = −1. Кулачки стоят на углах срабатывания модели сборки: 3°, 87° и 83°.
  function unitLSB(p){
    const u=switchboxBody(p,'lsb3060',{dir:-1,bracket:false,sensors:3,scale:1}),at={};
    const name=n=>/^(Крышка|Винты кр|Винты кол|Колпак|Уплотнение|Вал крышки)/.test(n)?'Крышка БКВ':/^Диск/.test(n)?'Индикатор БКВ':n==='Вал привода'?'Муфта с прорезью':/^(Вал|Кулачок)/.test(n)?'Кулачковый вал БКВ':/датчика? \d$|^Датчик/.test(n)?'Датчики NAMUR':'Корпус БКВ';
    for(const q of u.parts){tag(q.obj,name(q.name));if(!/^(Клеммник|Провода|Винты крышки)/.test(q.name))bake(q.obj);at[q.name]=q}
    at['Шильд'].obj.userData.section=cut=>{at['Шильд'].obj.visible=!cut};
    // Флажки «Закрыто» и «Открыто» в крайних положениях стоят по оси датчика. Сигналы считает esd-model.js по углу вала.
    // Сбитый кулачок «Открыто» показан сильнее, чем сдвиг в модели: флажок уходит от торца датчика.
    const {camC,camO,camP}=SwitchBox.SET.lsb3060,set=[camC,camO,camP],angle=(q,deg,shift)=>-(deg-(q.cam==null?0:set[q.cam]+(q.cam===1?shift*4:0)))*pi/180;
    const bodies=[1,2,3].map(k=>{const l=[];at['Датчик '+k].obj.traverse(m=>{if(m.isMesh)l.push([m,m.material])});return l});
    // Крышка уходит вверх, затем в сторону: детали не проходят сквозь корпус.
    const S=v=>{v=clamp01(v);return v*v*(3-2*v)},way=(m,e)=>Math.abs(m[1])>25&&m[0]?[m[0]*S((e-.4)/.6),m[1]*S(e/.55),m[2]*S((e-.4)/.6)]:m.map(v=>v*e);
    let broken='';
    // Каждый болт крышки — свой узел: при разборке крутятся по одному.
    const bolts=[...at['Винты крышки'].obj.children],lids=u.parts.filter(q=>q.lid&&q.name!=='Винты крышки').map(q=>q.obj);
    if(!job)for(const b of bolts)b.userData.live=true;
    // Шаги разборки для плана сборки: lay — полные смещения от собранного места, болты ложатся рядом по 16 мм.
    const steps=(lay,id='bkv.')=>[
      {id:id+'screws',name:'Винты крышки БКВ',objs:bolts,kind:'screw',axis:[0,1,0],turns:7,out:26,away:bolts.map((b,i)=>[lay.screws[0]+i*16-b.position.x+bolts[0].position.x,lay.screws[1],lay.screws[2]-b.position.z+bolts[0].position.z]),needs:[],text:'Отверните четыре винта крышки БКВ шестигранным ключом.'},
      {id:id+'lid',name:'Крышка БКВ',objs:lids,kind:'lift',move:[0,75,0],away:lay.lid,needs:[id+'screws'],text:'Поднимите крышку БКВ вертикально: вместе с ней выходит верхний вал с индикатором.'}];
    return {u,at,angle,steps,update(st){
      const deg=st.theta*180/pi,e=st.apart||0;
      for(const q of u.parts){
        const d=way(q.move,e);q.obj.position.set(q.home[0]+d[0],q.home[1]+d[1],q.home[2]+d[2]);
        if(q.spin)q.obj.rotation.y=angle(q,deg,st.shift*180/pi);
      }
      const key=st.sensors.map(x=>+!!x.fault).join('');
      if(key!==broken){broken=key;bodies.forEach((l,i)=>{for(const [m,was] of l)m.material=st.sensors[i].fault?noCut(red):was})}
    }};
  }
  // БКВ «Ямал» BY-2M11 на сидельном клапане: геометрия со стенда блока, опорная плоскость на y = 0, свои кронштейн и муфта сняты.
  function unitBY(p){
    const u=switchboxBody(p,'by2m11',{dir:-1,bracket:false,scale:1}),set={id:'by2m11',...SwitchBox.SET.by2m11,camC:3,camO:87},cams=[set.camC,set.camO],spin=[];
    const name=n=>/^(Крышка|Винты кр|Винты кол|Колпак|Уплотнение|Монтажная)/.test(n)?n+' БКВ':/^Диск/.test(n)?'Индикатор БКВ':n==='Вал'?'Вал БКВ':/^Кулачок/.test(n)?n+' БКВ':/^Выкл/.test(n)?n+' БКВ':/^(Клеммник|Провода)/.test(n)?n+' БКВ':/^(Винты выкл|Основание)/.test(n)?'Крепление выключателей БКВ':'Корпус БКВ',of=n=>u.parts.find(q=>q.name===n).obj;
    // Винты, которые крутят по одному, в общую сетку не сливаем.
    if(!job)for(const n of ['Винты крышки','Винты выключателей','Винты монтажной платы'])of(n).children.forEach(live);
    for(const q of u.parts){
      if(q.name==='Вал привода'){q.obj.removeFromParent();continue}
      tag(q.obj,name(q.name));q.obj.position.set(...q.home);if(q.spin)spin.push(q);
      if(!/^(Клеммник|Провода|Выключатель)/.test(q.name))bake(q.obj);
    }
    // Крышка с колпаком и диском индикатора: сначала вдоль вала, мимо его хвостовика, затем вправо. Остальное стоит на месте.
    // Жилы кабеля: от ввода к клеммам 2, 3, 5, 6 со стороны, свободной от проводов выключателей. Номера клемм — по схеме стенда, цвета условные.
    const cores=group(u.body),X=n=>-8+(n-4.5)*7.4;
    mesh(cores,new T.TubeGeometry(new T.LineCurve3(new T.Vector3(-60,25.5,21),new T.Vector3(-46,25.5,21)),1,4.2,20),noCut(seal));
    [[2,0xb9bec4],[3,0x2f8f4e],[5,0xd9a51c],[6,0xc7452f]].forEach(([n,c],i)=>mesh(cores,new T.TubeGeometry(new T.CatmullRomCurve3([[-48,25+i*.7,20+i*.8],[-42,27+i,14],[-44+i*1.5,30+i,-8],[-37+i*2.5,33+i,-31],[X(n)-3,34+i*.6,-43+i*.4],[X(n),27,-38]].map(p=>new T.Vector3(...p)),false,'centripetal'),40,.95,8),noCut(M.satin({color:c}))));
    tag(cores,'Жилы кабеля БКВ');
    const lids=u.parts.filter(q=>q.lid),inner=u.parts.filter(q=>!q.lid&&/^(Вал|Кулачок|Выкл|Клеммник|Провода)/.test(q.name)&&q.obj.parent).map(q=>q.obj),lidScrews=[...of('Винты крышки').children],S=v=>{v=clamp01(v);return v*v*(3-2*v)};
    let kept=0;
    // Снятая деталь за валом не поворачивается: gone(шаг) говорит, что уже снято.
    const at={};
    return {lid:lids.map(q=>q.obj),lids,inner,cores,of,update(deg,open=0,box=null,gone=()=>false){
      if(box){set.camC=cams[0]=box.camC;set.camO=cams[1]=box.camO}
      const real=deg;if(box?.shaft!=null)deg=box.shaft;
      const out=22*S(open/.3)+58*S((open-.25)/.4),side=178*S((open-.5)/.5);for(const v of lidScrews){v.position.y=(v.userData.y0??=v.position.y)+14*S(open/.3)*(1-S((open-.85)/.15));v.rotation.y=-12*S(open/.3)}for(const q of lids)q.obj.position.set(q.home[0]+side,q.home[1]+out,q.home[2]);
      // Снятый диск с валом не связан; на закрытии он садится на вал по его углу.
      const disc=box?.disc??deg;if(!open)kept=disc;
      for(const q of spin){
        const id=q.spin==='disc'?'':q.cam==null?'b.shaft':'b.cam'+q.cam;if(id&&gone(id)){at[id]??=q.obj.rotation.y;q.obj.rotation.y=at[id];continue}delete at[id];
        q.obj.rotation.y=-((q.spin==='disc'?kept+(disc-kept)*(1-S(open/.4)):deg)-(cams[q.cam]??0))*pi/180;
      }
      u.live.levers.forEach((l,k)=>l.rotation.y=Math.atan2((gone('b.cam'+k)?11:SwitchBox.radius(set,k,deg))+2.3-19.7,12));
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
  // Резьба кабельного ввода изнутри: витки в стенке, за ними темно.
  const asdBore=(k=1)=>{const l=[];for(let i=0;i<6;i++)l.push([9.4*k,i*k],[8.6*k,(i+.5)*k]);return G.lathe([...l,[9.4*k,6*k],[9.5*k,6*k],[9.5*k,0]],36,{crease:20})};
  // Винты крышки, крышка, винты кожуха, кожух — первые шаги разборки, одни и те же на стенде и на приводе.
  // place — куда что уложить: полное смещение от собранного места, мм. Крышка ложится внутренней стороной к зрителю.
  function asdOpening({lidB,lid,faceB,face},place,id=''){
    return [
      {id:id+'lidScrews',name:'Винты крышки',objs:lidB,kind:'screw',axis:[0,0,1],turns:5,out:18,away:place.lidScrews,text:'Отверните четыре винта крышки крестовой отвёрткой.'},
      {id:id+'lid',name:'Крышка с окном',objs:[lid],kind:'lift',move:[0,0,70],away:place.lid,turn:[pi,0,-pi/2],needs:[id+'lidScrews'],text:'Снимите крышку. Прокладка остаётся в канавке, на внутренней стороне — схема подключения.'},
      {id:id+'faceScrews',name:'Винты кожуха',objs:faceB,kind:'screw',axis:[0,0,1],turns:5,out:16,away:place.faceScrews,needs:[id+'lid'],text:'Отверните винты кожуха.'},
      {id:id+'face',name:'Кожух плат',objs:[face],kind:'lift',move:[0,0,55],away:place.face,needs:[id+'faceScrews'],text:'Снимите кожух с кнопками прямо на себя: колодки выходят из карманов.'}];
  }
  // Разборка ASD-5000. По РЭ MASD-5000, с. 33: снять воздух, крышку плат, четыре болта воздушной плиты, плиту целиком, с неё пилот и двигатель.
  // Состав — взрыв-схема, с. 34. Условно: платы по отдельности, порядок фишек, снятие MPS и блока манометров (в РЭ нет текста).
  function asdPlan(q){
    const row=(list,x,y,step=11)=>list.map((o,i)=>{const p=o.getWorldPosition(new T.Vector3()).multiplyScalar(1000);return [x+i*step-p.x,y-p.y,-p.z]});
    q.lid.parent.updateWorldMatrix(true,true);let rootOf=q.lid;while(rootOf.parent)rootOf=rootOf.parent;rootOf.updateMatrixWorld(true);
    const lift=(id,name,objs,move,away,needs,text,o={})=>({id,name,objs,kind:'lift',move,away,needs,text,...o}),bolts=(id,name,objs,away,needs,text,axis=[0,0,1])=>({id,name,objs,kind:'screw',axis,turns:5,out:14,away,needs,text});
    const plug=(key,id,name,needs,text)=>({id,name,objs:[q.loom[key].children[0]],kind:'plug',axis:[0,0,1],out:9,needs,text});
    const steps=[
      ...asdOpening(q,{lidScrews:row(q.lidB,-150,82),lid:[-72,-184,-10],faceScrews:row(q.faceB,-90,82),face:[84,-132,-20]}),
      plug('lcd','plugLcd','Фишка ЖКИ',['face'],'Отстегните шлейф платы ЖКИ от основной платы.'),
      lift('lcd','Плата ЖКИ',[q.lcdB],[0,0,60],[20,-236,-20],['plugLcd'],'Снимите плату ЖКИ с экраном и кнопками.',{also:[q.loom.lcd]}),
      plug('mps','plugMps','Фишка MPS',['face'],'Отстегните фишку датчика положения MPS. Тяните за колодку, не за провода.'),
      plug('sens','plugSens','Фишка P SENS',['face'],'Отстегните фишку платы датчиков давления.'),
      plug('coil','plugCoil','Фишка I/P COIL',['face'],'Отстегните фишку катушек моментного двигателя.'),
      lift('main','Основная плата',[q.main],[0,0,70],[190,-236,0],['plugLcd','plugMps','plugSens','plugCoil'],'Отсоедините жилы кабеля от колодок и снимите основную плату.'),
      bolts('airBolts','Винты воздушной плиты',q.airBolts,row(q.airBolts,-20,82),['main','lcd'],'Отверните четыре болта воздушной плиты.'),
      lift('airline','Воздушная плита',[q.aero],[0,0,90],[-10,152,0],['airBolts'],'Выньте воздушную плиту вместе с пилотом и двигателем.',{also:[q.loom.sens,q.loom.coil]}),
      bolts('pilotBolts','Винты пилота',q.pilotBolts,row(q.pilotBolts,74,-56).map(v=>[v[0],v[1],0]),['airline'],'Отверните четыре болта пилотного клапана.'),
      lift('pilot','Пилотный клапан',[q.relay],[0,0,50],[84,0,10],['pilotBolts'],'Снимите пилотный клапан с плиты.'),
      bolts('coilBolts','Винты двигателя',q.coilBolts,row(q.coilBolts,-76,-54,8).map(v=>[v[0],v[1],0]),['airline'],'Удалите пломбы и отверните четыре болта двигателя.'),
      lift('motor','Моментный двигатель I/P',[q.motor],[0,0,50],[-84,0,10],['coilBolts'],'Снимите моментный двигатель.',{also:[q.loom.coil]}),
      lift('sensor','Плата датчиков I/P',[q.sensor],[0,0,40],[-57,30,10],['airline'],'Снимите плату датчиков давления.',{also:[q.loom.sens]}),
      lift('mps','Датчик положения: механика',[q.mps],[0,0,-90],[-150,175,0],['airline'],'Выньте модуль MPS с рычагом с тыльной стороны.',{also:[q.loom.mps]}),
      {id:'gauges',name:'Манометры',objs:[...q.gauges.children],kind:'screw',axis:[0,0,1],turns:4,out:16,away:[[74,40,0],[74,-20,0]],text:'Выверните манометры из блока.'},
      bolts('blockBolts','Винты блока манометров',q.blockBolts,[[60,30,0],[60,20,0],[60,30,0]],['gauges'],'Отверните винты блока манометров.',[1,0,0]),
      lift('block','Блок манометров',[q.block5],[40,0,0],[70,-10,0],['blockBolts'],'Снимите блок манометров с корпуса.'),
      lift('rings','Кольца блока манометров',[q.rings],[20,0,0],[34,0,0],['block'],'Снимите уплотнительные кольца каналов.'),
      {id:'amScrew',name:'Винт «Авто / Ручной»',objs:[q.amScrew],kind:'screw',axis:[0,1,0],turns:6,out:20,away:[0,30,0],needs:['airline'],text:'Выверните винт «Авто / Ручной».'}];
    return {id:'asd',source:'РЭ MASD-5000, с. 33–34',prep:'Полностью снимите давление питания, отключите петлю 4–20 мА. После сборки повторите автокалибровку.',steps};
  }

  // Полость прибора на приводе: проём со срезанными углами, вводы, платы, кожух, снимаемая крышка с винтами.
  // Условно: толщина стенок, глубина посадки плат, шаг резьбы винтов.
  function asdOpen(g,hull){
    const hole=(d,z)=>[asdCut(82.5-d,45-d,12.5,1.5),z];
    loft(g,navy,[...hull,...hull.slice(-1),hole(0,ASDZ),hole(0,ASDZ),hole(.8,30),hole(.8,30)]);
    for(const [x,y] of [[-SX,SY],[SX,SY],[-SX,-SY],[SX,-SY]])cylinder(g,bakelite,2.3,.3,x,y,ASDZ-.05,'z');
    for(const y of [-22.5,22.5]){mesh(g,asdBore(),metal,-86,y,52,'x');cylinder(g,bakelite,8.8,.4,-83.8,y,52,'x')}
    screwZ(g,-70,-1,60,3.2,30);
    // Общая начинка записана в координатах стенда.
    const inner=group(g,0,0,ASDZ-40/ASDK);inner.scale.setScalar(1/ASDK);
    const board=group(inner,MAINX,0,MAINZ);board.add(asdMain());const show=asdKeys(inner);
    const face=group(g),faceB=asdShroudScrews(g),keys=[];asdShroud(face,keys);
    // Жилы петли от ввода к клеммам 1 +, 2 −, 3 F. Первую при замере тока отсоединяют: loose — куда её отвели, 0…1.
    const path=(i,q=0)=>{const y=-7.65-6*i;return [[-98,-25,11],[-92,-23+i*1.4,14],[-86-q*2,-18-i,21+q*3],[-80-q*2,y-2-q,26.6+q*8],[-74-q*5,y+q*5,27.9+q*17],[-66.6-q*11,y+q*14,27.9+q*25]]};
    const wires=[red,ink,green].map((m,i)=>hose(inner,m,1,path(i)));
    const tip=group(inner);cylinder(tip,metal,.75,6,0,0,0,'x');let was=0;
    const loose=q=>{if(Math.abs(q-was)<1e-3&&tip.userData.set)return;was=q;tip.userData.set=1;const pts=path(0,q).map(v=>new T.Vector3(...v)),c=new T.CatmullRomCurve3(pts);
      wires[0].geometry.dispose();wires[0].geometry=new T.TubeGeometry(c,40,1,8);const e=pts[5],d=c.getTangentAt(1);tip.position.copy(e).addScaledVector(d,2);tip.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),d)};
    loose(0);live(tip);
    const cover=live(group(g)),screws=asdLidScrews(g);asdLid(cover);asdCord(cover);
    // Клеммы в координатах inner: винты 1 +, 2 − и конец отведённой жилы.
    return {g,cover,screws,keys,inner,face,faceB,show,loose,tip,spots:{plus:[-60.8,-7.65,36.2],minus:[-60.8,-13.65,36.2]}};
  }
  // Позиционер ASD-5000 на приводе. Габариты — РЭ MASD-5000, с. 36: 226 × 100 мм, глубина 96, манометры через 48, штуцеры через 32,
  // ось штуцеров 19,5 от задней плоскости. z = 0 — задняя плоскость, крышка к +z. OUT2 заглушён.
  function unitPositioner(p){
    const g=group(p),half=87.75,box=(d,z,q=5)=>[asdRound(half-d,50-d,q),z];
    const open=asdOpen(g,[box(4.5,0,4),box(2.6,.8),box(1.9,3),box(1.4,63),box(1.4,63),box(0,65),box(0,71),box(0,71),box(1.1,71.4),box(1.1,72.4),box(0,72.8),box(0,72.8),box(0,76.6),box(.6,ASDZ)]);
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
    const needle=[24,-24].map(y=>{mesh(g,G.lathe([[0,28],[11,28],[9,33],[8.4,42],[0,42]],32),navy,111.6,y,0,'z');return asdGauge(g,111.6,y,50,21,4)});
    live(open.face);bake(open.face);if(!job)bake(open.cover);bake(g);tag(open.cover,'Крышка позиционера',open.screws,'Винты крышки позиционера',open.face,'Кожух плат позиционера',open.faceB,'Винты кожуха позиционера');
    // Крышка с винтами отходит вперёд и повисает на шнурке под прибором: ЖКИ и кнопки открыты.
    let lidAt=0;
    const lid=q=>{if(job||q===lidAt)return;lidAt=q;const a=Math.min(1,q*2.2),b=clamp01(q*1.8-.8),e=b*b*(3-2*b),y=-112*e,z=46*a*(1-.7*e);for(const m of [open.cover,...open.screws]){m.userData.lid0??=m.position.clone();m.position.copy(m.userData.lid0).add(new T.Vector3(0,y,z))}};
    return {...open,lid,update(st){
      needle[0].rotation.z=asdTurn(st.out);needle[1].rotation.z=asdTurn(st.sup);
      if(!job)st.screen!==undefined?open.show.state(st.screen):st.dead?open.show.blank():open.show((100*st.sp).toFixed(1),(100*st.x).toFixed(1),st.mA.toFixed(2));
    }};
  }
  // Крышка пружин реечного привода, по фото: чуть сходится к торцу, восемь продольных канавок внутрь, скруглённая кромка
  // с выемками на концах канавок, литая надпись на торце. Винты стоят в канавках у фланца. Условно: уклон, глубина и ширина канавок.
  function springCap(cap,k,Y){
    const N=192,CUT=8,X0=300,X1=746,HOLE=124,EDGE=20,g=group(cap,0,Y,0);g.rotation.y=k*pi/2;
    const wide=x=>151-12*(x-X0)/(X1-X0),step=(a,b,x)=>{const u=clamp01((x-a)/(b-a));return u*u*(3-2*u)};
    // d — глубина канавки: плоское дно и пологие борта.
    const ring=(r,d,x)=>{const l=[];for(let i=0;i<N;i++){const a=2*pi*i/N,u=Math.abs(((a*CUT/(2*pi)+.5)%1+1)%1-.5)/CUT*2*pi*r,R=r-d*(1-step(7.5,19,u));l.push([R*Math.cos(a),R*Math.sin(a)])}return [l,x]};
    const twice=(...v)=>[ring(...v),ring(...v)],rings=[ring(HOLE,0,734),...twice(HOLE,0,X0),...twice(153,0,X0),ring(154,0,X0+1),ring(154,0,X0+12),...twice(153,0,X0+13),...twice(wide(X0+13),9,X0+13)];
    for(let i=1;i<=6;i++){const x=X0+13+(X1-EDGE-X0-13)*i/6;rings.push(ring(wide(x),9,x))}
    // Кромка: канавка мелеет и выходит на торец выемкой.
    for(let i=1;i<=8;i++){const t=i/8*pi/2,x=X1-EDGE+EDGE*Math.sin(t);rings.push(ring(wide(X1-EDGE)-EDGE+EDGE*Math.cos(t),9-5.5*step(.1,.8,i/8),x))}
    rings.push(...twice(112,0,X1),...twice(112,0,X1));
    loft(g,blue,rings);
    // Литые буквы: рельеф и тёмная обводка, где собирается грязь.
    const art=(ink,body,blur)=>{const c=document.createElement('canvas');c.width=c.height=1024;const q=c.getContext('2d');q.fillStyle=body;q.fillRect(0,0,1024,1024);q.translate(512,512);q.textAlign='center';q.textBaseline='middle';q.lineJoin='round';
      const put=(s,x,y,h,turn=0)=>{q.save();q.rotate(turn);q.font='600 '+h+'px Arial,sans-serif';if(blur){q.filter='blur(5px)';q.strokeStyle='#5c7ea8';q.lineWidth=13;q.strokeText(s,x,y);q.filter='none'}else q.filter='blur(4px)';q.fillStyle=ink;q.fillText(s,x,y);q.restore()};
      [...'CAUTION'].forEach((s,i)=>put(s,0,-350,165,(i-3)*.42));put('250',0,-50,190);put('COMPRESSED',0,150,96);put('SPRINGS',0,250,96);
      const t=new T.CanvasTexture(c);t.anisotropy=8;return t};
    const m=blue.clone();m.clippingPlanes=metal.clippingPlanes;m.clipIntersection=true;m.map=art('#ffffff','#ffffff',true);m.map.colorSpace=T.SRGBColorSpace;m.bumpMap=art('#ffffff','#000000');m.bumpScale=2.2;
    const face=new T.Mesh(new T.CircleGeometry(112,64),m);face.position.z=X1+.15;g.add(face);
    // Винты с внутренним шестигранником: головка утоплена в канавку.
    const set=group(cap,0,Y,0);set.rotation.z=-pi/2;const geo=job?G.disc(7,12,1.2,20):fuse(G.disc(7,12,1.2,20),new T.CylinderGeometry(4.2,4.2,26,12).translate(0,-19*k,0));
    for(let i=0;i<CUT;i++){const a=2*pi*i/CUT,b=mesh(set,geo,metal,-Math.sin(a)*147.5,(X0+20)*k,Math.cos(a)*147.5);cylinder(b,bakelite,3.4,.3,0,6.1*k,0)}
    return set;
  }
  // Коренной вентиль на подводе воздуха, ось трубы — X. Ручка вдоль трубы — открыт. Возвращает ручку.
  function rootValve(tapG){
    const lever=group(tapG);
    hex(tapG,brass,13,34,0,0,0,'x');cylinder(tapG,bright,11,14,0,0,0);for(const k of [-1,1])hex(tapG,brass,11,12,k*20,0,0,'x');
    cylinder(tapG,brass,6,12,0,15,0);cylinder(lever,metal,4,8,0,23,0);block(lever,yellow,64,3.4,11,-25,26,0,1.4);cylinder(lever,metal,5,4,0,29,0);
    return lever;
  }
  // ---------- 10-XZV-103: шаровой кран 6″ ANSI 300 + реечный привод + обвязка ----------
  function buildEsd(only=false){
    const root=group(scene);root.scale.setScalar(.001);
    const base=group(root),drive=group(root),head=group(root),capL=group(head),capR=group(head),
      top=group(root),detail=group(root),extern=group(detail),panel=group(extern),wires=group(panel);
    const groups={valve:base,shaft:drive,act:head,bkv:top};
    tag(base,'Корпус крана',drive,'Кронштейн и муфта',head,'Корпус привода',capL,'Крышка пружин левая',capR,'Крышка пружин правая',top,'Кронштейн NAMUR',extern,'Рычаг и тяга позиционера',panel,'Панель и трубки',wires,'Кабели и лоток');
    const Y=470;                       // ось привода
    const off={};                      // узлы для разборки
    // Трубопровод и ответные фланцы
    for(const k of [-1,1]){
      const first=base.children.length;
      const tail=casting(base,'ballTail',cast);tail.scale.x=k;tail.userData.pull=k;
      const set=[bolts(base,135,12,9.5,124,203*k,0,'x',pi/12),...[141,265].map(x=>bolts(base,135,12,16,20,x*k,0,'x',pi/12))];
      if(k<0)Object.assign(off,{tail,stud:set.slice(0,2),nuts:set[2]});
      for(const m of base.children.slice(first))if(Math.abs(m.position.x)>201)m.userData.pull=k;
    }
    // Корпус крана, разъём корпус — переходник, горловина, нижняя цапфа
    casting(base,'ball',body);const closure=casting(base,'ballCap',body);tag(closure,'Боковая крышка корпуса');
    const closeBolts=bolts(base,181,10,11,12,-132,0,'x',pi/10,0,-40);bolts(base,181,10,11,12,-92,0,'x',pi/10);
    cylinder(base,body,130,22,0,262,0,'y',27,true);
    const legBolts=bolts(base,108,8,9,11,0,245.5,'y',pi/8,0,-44);
    cylinder(base,body,92,18,0,-238,0,'y',0,true);
    bolts(base,76,6,7,26,0,-240,'y',pi/6);
    mesh(base,G.tube(40,25,40,32),graphite,0,222,0);
    const inscription=group(base);
    plate(inscription,'10-XZV-103',112,26,0,-14,178.2,true);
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
    const spindle=group(ball);
    block(spindle,polish,34,26,30,0,118,0,3);
    cylinder(spindle,bright,24,200,0,198,0);
    block(spindle,bright,30,14,30,0,293,0,3);
    const seats=[-1,1].map(k=>{const g=group(base);g.userData.k=k;tag(g,'Сёдла');mesh(g,G.tube(112,80,15,48),bright,109.5*k,0,0,'x',true);mesh(g,G.tube(92,80,3,48),ptfe,100.5*k,0,0,'x',true);return g});
    // Кронштейн и муфта
    for(const k of [-1,1])block(drive,metal,14,34,170,92*k,290,0,3,true);
    for(const y of [280,306])cylinder(drive,metal,120,14,0,y,0,'y',34,true);
    const footBolts=bolts(drive,62,4,7,8,0,268.5,'y',pi/4,0,-56);
    const coupling=group(drive);block(coupling,dark,64,22,64,0,293,0,6);
    // Реечный привод: корпус, удлинённые синие крышки с пружинами
    casting(head,'rack',alu,0,Y);
    for(const a of [pi/4,3*pi/4,5*pi/4,7*pi/4])block(head,alu,560,12,12,0,Y+Math.sin(a)*138,Math.cos(a)*138,3,true);
    port(head,Y-184,Y-157,0,10,17,'y',-140);
    const inlet=trail(head,0x79ccff,7,3,7);
    let prevX=.5;
    for(const [cap,k] of [[capL,-1],[capR,1]]){
      off[k<0?'boltsL':'boltsR']=springCap(cap,k,Y);
    }
    const chamber=mesh(head,G.disc(118,1,0,40),air(),0,Y,0,'x',true);
    const pistons=[],springs=[],racks=[];
    for(const k of [-1,1]){
      const pg=group(head);tag(pg,'Поршни с рейками');cylinder(pg,alu,121,46,0,Y,0,'x');cylinder(pg,seal,122,6,0,Y,0,'x');
      cylinder(pg,dark,44,12,30*k,Y,0,'x');pistons.push(pg);
      const rk=group(pg);block(rk,metal,300,40,26,-150*k,Y,80*-k,3);
      for(let i=0;i<14;i++)block(rk,metal,9,40,10,(-290+i*20)*k,Y,64*-k,1);
      racks.push(rk);
      for(const [R,w,n] of [[95,11,7],[58,8,9]]){const sp=mesh(head,G.spring(R,w,n,521,520),gold,0,Y,0,k>0?'x':'-x');tag(sp,k>0?'Пружины правые':'Пружины левые');springs.push([sp,k])}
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
      chamber.scale.y=2*(153+d);chamber.material.opacity=.04*clamp01(pa*9)+.32*clamp01(pa/5);
      const q=(x-prevX)/Math.max(.001,dt);prevX=x;
      inlet(dt,e?0:q,[[-140,Y-182],[-140,Y-47]]);
      gas(dt,x,e);inside.userData.on=gas.flow.mesh.visible;drive.position.y=e*60;head.position.y=e*150;capL.position.x=-e*170;capR.position.x=e*170;
    }
    // Порядок — по близкому по устройству приводу: EL-O-Matic F, DOC.IOM.EF.EN, с. 24–32. Кран с боковой крышкой в этом РЭ не описан: условно.
    function strip(needs=[],more=[]){
      const c=g=>cross([...g.children]),side=(k,s,word)=>{
        const b=c(off['bolts'+s]),sp=springs.filter(v=>v[1]===k).map(v=>v[0]),cap=k<0?capL:capR,low=word.toLowerCase();
        return [
          {id:'capBolts'+s,name:'Винты крышки пружин, '+low+' сторона',kind:'screw',objs:b,axis:[k,0,0],turns:9,out:125,ms:2600,away:laydown(root,b,[k<0?-740:330,-215,300],{n:4,dx:130,dz:36}).map(v=>[v[0],v[1]-190,v[2]]),needs:['act'],
            text:'Внутри сжатые пружины. Отпускайте винты равномерно, по 1/4–1/2 оборота по схеме. Нагрузка осталась на вывернутых винтах — остановитесь: пружина сломана.'},
          {id:'cap'+s,name:'Крышка пружин '+(k<0?'левая':'правая'),kind:'slide',objs:[cap],move:[[k*470,0,0],[k*470,325,0]],away:[k*20,325,0],needs:['capBolts'+s],text:'Стоя сбоку, снимите крышку вдоль оси.'},
          {id:'springs'+s,name:'Пружины '+(k<0?'левые':'правые'),kind:'slide',objs:sp,move:[[k*430,0,0],[k*430,-345,0]],away:[k*135,-345,0],needs:['cap'+s],text:'Выньте пружины. Меняют их только комплектом.'},
          {id:'piston'+s,name:'Поршень с рейкой, '+low+' сторона',kind:'slide',objs:[pistons[k<0?0:1]],move:[k*500,0,0],away:[k*440,0,0],needs:['springsL','springsR'],text:'Поворачивайте вал ключом, пока поршень не выйдет из корпуса.'}]};
      const L=side(-1,'L','Левая'),R=side(1,'R','Правая'),lb=c(legBolts),fb=c(footBolts),nb=c(off.nuts),cb=c(closeBolts);
      return {id:only?'ball':'esd',source:'Порядок по близкому приводу: EL-O-Matic F, DOC.IOM.EF.EN, с. 24–32'+(only?'':'; позиционер MASD-5000, с. 33')+'. Для этой сборки условно',
        prep:'закрыть кран, сбросить давление, в том числе из полости корпуса, стравить воздух, снять напряжение.',steps:[...more,
        {id:'legBolts',name:'Болты крепления привода',kind:'screw',objs:lb,axis:Y0,turns:6,out:58,ms:2200,away:laydown(root,lb,[330,-215,220],{n:8,dx:34}),needs,text:'Кран должен стоять на закрытом упоре: в среднем положении пружины провернут привод. Отверните восемь болтов фланца снизу.'},
        {id:'act',name:'Привод в сборе',kind:'lift',objs:[drive,head,top],away:[0,190,0],needs:['legBolts'],text:'Застропите привод и снимите его со шпинделя вверх вместе с кронштейном.'},
        ...L.slice(0,3),...R.slice(0,3),L[3],R[3],
        {id:'footBolts',name:'Болты кронштейна',kind:'screw',objs:fb,axis:Y0,turns:6,out:70,away:laydown(root,fb,[-130,-215,300],{n:4,dx:34}).map(v=>[v[0],v[1]-190,v[2]]),needs:['act'],text:'Отверните болты кронштейна от корпуса привода.'},
        {id:'drive',name:'Кронштейн и муфта',kind:'lift',objs:[drive],away:[0,-75,0],needs:['footBolts'],text:'Снимите кронштейн с муфтой. Вал-шестерня остаётся в корпусе.'},
        {id:'flange',name:'Гайки левого фланца',kind:'screw',objs:nb,axis:X0,turns:5,out:34,ms:2400,away:laydown(root,nb,[-740,-215,220],{n:12,dx:34}),needs:['act'],text:'Участок пуст и отглушен. Ослабьте гайки крест-накрест, затем снимите.'},
        {id:'tail',name:'Левый патрубок с фланцем',kind:'slide',objs:[off.tail],move:[-70,0,0],away:[-330,0,0],needs:['flange'],text:'Отведите патрубок. Кран подоприте.'},
        {id:'closeBolts',name:'Болты боковой крышки корпуса',kind:'screw',objs:cb,axis:X0,turns:6,out:50,ms:2200,away:laydown(root,cb,[-740,-215,150],{n:10,dx:34}),needs:['tail'],text:'Отверните болты разъёма корпуса крест-накрест.'},
        {id:'closure',name:'Боковая крышка корпуса',kind:'slide',objs:[closure,...off.stud],move:[-260,0,0],away:[-260,0,0],needs:['closeBolts'],text:'Выдвиньте крышку из корпуса.'},
        {id:'seat',name:'Седло',kind:'slide',objs:[seats[0]],move:[-60,0,0],away:[-60,0,0],needs:['closure'],text:'Выньте седло с фторопластовой вставкой.'},
        {id:'spindle',name:'Шпиндель',kind:'lift',objs:[spindle],move:[0,60,0],away:[0,60,0],needs:['closure','act'],text:'Поднимите шпиндель из паза шара через сальник.'},
        {id:'ball',name:'Шар',kind:'slide',objs:[ball],move:[-330,0,0],away:[-330,0,260],needs:['seat','spindle'],text:'Выкатите шар через открытую сторону корпуса на мягкую опору.'}]};
    }
    if(only){
      (function(){cylinder(head,blue,44,12,0,Y+163,0,'y',23,true);
       cylinder(shaft,dark,27,22,0,180,0);block(shaft,gold,48,5,8,0,192,0,2)})();
      const covers=[];
      root.traverse(a=>{if(a.isMesh && a.material.clippingPlanes && !a.isInstancedMesh && !a.material.transparent)covers.push([a,a.material])});
      return {root,extern,covers,groups,live:()=>true,frame:{center:.203,r:1.16,width:1.69,az:-.42,el:.19},
       marks:[[3,5,'Поршни'],[68,5,'Пружины'],[6,84,'Шар'],[72,81,'Муфта']],
       mounts:(s,o,e)=>[[-.176-.094*s.x,.47+e*.15,0],[.5+e*.17,.47+e*.15,0],[0,0,0],[0,.293+e*.06,0]],
       move:(s,o,e,dt)=>actuate(s.x,e,dt,4.5*s.x),dismantle:strip()};
    }
    // Кронштейн NAMUR, БКВ, рычаг обратной связи, позиционер. Язычок вала БКВ сидит в прорези муфты привода.
    for(const k of [-1,1])block(top,metal,12,70,150,100*k,Y+192,0,3,true);
    {const s=rounded(500,170,3,T.Shape,130,0);s.holes.push(rounded(44,44,21.9,T.Path));mesh(top,extruded(s,9,.5),metal,0,Y+227.5,0,'y',true).rotation.x=-pi/2}
    const lsbG=group(top,0,Y+237,0),lsb=unitLSB(lsbG);
    const lsbBolts=[],posBolts=[];
    for(const x of [-17.7,17.7])for(const z of [-17.7,17.7]){const b=group(top,x,Y+225,z);hex(b,metal,5,4);cylinder(b,metal,3,14,0,7,0);lsbBolts.push(b)}
    // Рычаг на валу ходит ±45° от среднего, тяга с шаровыми наконечниками поворачивает рычаг за задней стенкой позиционера.
    const AR=110,LV=110,LINK=260,LX=260,LY=Y+293,LZ=-112;
    const arm=group(top,0,Y+195,0);block(arm,metal,15,7,AR-14,0,0,-AR/2-7,2);cylinder(arm,metal,20,7,0,0,0);cylinder(arm,bright,5,12,0,0,-AR);
    const posG=group(extern,272,Y+305,-95),pos=unitPositioner(posG);
    const posFoot=group(extern);block(posFoot,metal,150,130,4,262,Y+292,-97.2,2);block(posFoot,metal,150,5,34,262,Y+239.6,-82,1);
    for(const x of [195,330]){const b=group(extern,x,Y+244,-80);hex(b,metal,6,5);if(!job)cylinder(b,metal,3.4,18,0,-11,0);posBolts.push(b)}
    const crank=group(extern,LX,LY,LZ);block(crank,bright,14,LV,3,0,-LV/2,0,1);cylinder(crank,bright,10,8,0,0,0,'z');cylinder(crank,bright,5,14,0,-LV,0,'z');cylinder(posFoot,metal,5,22,LX,LY,-101,'z');
    const rodG=group(extern),link=rod(rodG,bright,3.4),ballA=mesh(rodG,new T.SphereGeometry(7.5,24,16),metal),ballB=mesh(rodG,new T.SphereGeometry(7.5,24,16),metal),pA=new T.Vector3(),pB=new T.Vector3();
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
    const frG=group(panel,-470,228,Z),boG=group(panel,-250,236,Z),spG=group(panel,-45,205,Z),srG=group(panel,110,205,Z);
    spG.rotation.y=srG.rotation.y=pi;
    const fr=unitFR(frG,frG),bo=unitBooster(boG,boG),sovP=unitSOV(spG,spG),sovR=unitSOV(srG,srG);
    const teeG=group(panel,-390,228,Z);block(teeG,bright,26,26,26,0,0,0,3);cylinder(teeG,bright,8,18,0,18,0);
    block(panel,metal,60,26,15,-470,221,178,1.5);block(panel,metal,40,22,8,-250,281,173,1.5);
    for(const x of [-45,110])block(panel,metal,26,56,36,x,215,187,1.5);
    // Коренной вентиль КИП перед ФР: четверть оборота, ручка вдоль трубы — открыт.
    const tapG=group(panel,-630,228,Z),lever=rootValve(tapG);
    tag(frG,'Фильтр-редуктор',boG,'Бустер',spG,'SOV ПАЗ',srG,'SOV РСУ',posG,'Позиционер',teeG,'Тройник',tapG,'Коренной вентиль КИП');
    for(const g of [frG,boG,spG,srG,posG,tapG])g.userData.whole=true;
    Object.assign(groups,{fr:frG,booster:boG,sovP:spG,sovR:srG,tee:teeG,pos:posG});
    const T6=(pts,ends)=>pipe(panel,bright,5,pts,{R:18,ends});
    const tubes={
      supply:T6([[-760,228,Z],[-523,228,Z]]),
      frTee:T6([[-417,228,Z],[-403,228,Z]],[0,0]),
      teeBoost:T6([[-377,228,Z],[-317,228,Z]],[1,0]),
      teePos:T6([[-390,255,Z],[-390,378,Z],[472,378,Z],[472,743,Z],[472,743,-75.5],[407,743,-75.5]]),
      posSov:T6([[407,807,-75.5],[496,807,-75.5],[496,807,Z],[496,188,Z],[153,188,Z]],[1,0]),
      sovSov:T6([[67,205,Z],[41,205,Z],[24,188,Z],[-2,188,Z]],[0,0]),
      sovBoost:T6([[-88,205,Z],[-113,205,Z],[-113,357,Z],[-250,357,Z],[-250,325,Z]],[0,1]),
      boostAct:T6([[-183,228,Z],[-140,228,Z],[-140,228,0],[-140,286,0]],[0,1])
    };
    if(!job)uncut(posG);
    tubeTag(tubes.posSov,'OUT',438,807,-75.5);tubeTag(tubes.teePos,'SUP',438,743,-75.5);
    // Проход линии привода через панель и опоры длинных участков.
    for(const z of [161,175])hex(panel,metal,10,8,-140,228,z,'z');
    for(const x of [-330,35]){block(panel,metal,18,84,4,x,345,173,1);saddle(panel,x,378,Z,18,173)}
    block(panel,metal,18,95,4,-712,190.5,173,1);saddle(panel,-712,228,Z,18,173);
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
    // Навесное снимают до привода. Позиционер — MASD-5000, с. 33; порядок остального условный.
    function outside(){
      tag(rodG,'Тяга обратной связи',posG,'Позиционер');
      const T7=Object.values(tubes),loose=[tubes.supply,tubes.frTee,tubes.teeBoost,tubes.teePos,tubes.posSov,tubes.sovSov,tubes.sovBoost],nuts=l=>l.flatMap(t=>(t.userData.nuts||[]).map(v=>v[0]));
      const row=(list,x,y,z,step)=>{root.updateMatrixWorld(true);return list.map((o,i)=>{const p=root.worldToLocal(o.getWorldPosition(new T.Vector3()));return [x+i*step-p.x,y-p.y,z-p.z]})};
      const FL=-330,ZF=250,to=(g,x,y=FL)=>row([g],x,y,ZF,0)[0];
      const unit=(id,name,g,x,text)=>({id,name,kind:'slide',objs:[g],move:[0,0,150],away:to(g,x),needs:['tubes'],text});
      return [
        lidStep([pos.cover,...pos.screws],'Отверните четыре винта и снимите крышку, она повиснет на шнурке.'),
        {id:'wires',name:'Кабели с лотком',kind:'slide',objs:[wires],move:[[0,-34,0],[0,-34,190]],away:[430,-1150,-60],text:'Снимите напряжение. Выведите жилы из клемм, ослабьте вводы и вытяните кабели.'},
        ...lsb.steps({screws:[-1010,FL-810,ZF],lid:to(lsbG,-880,FL+140)},'bkv.'),
        nutStep('nuts','Накидные гайки трубок',T7),
        {id:'tubes',name:'Трубки с коренным вентилем',kind:'slide',objs:[...loose,...nuts(loose)],move:[0,0,170],away:[-200,-1230,ZF],needs:['nuts','wires'],text:'Стравите воздух до нуля, раскройте хомуты и снимите трубки. Концы закройте.'},
        unit('tap','Коренной вентиль КИП',tapG,-640,'Снимите вентиль. Подвод перекрыт выше.'),
        unit('fr','Фильтр-редуктор',frG,-480,'Отпустите пружину винтом, слейте стакан и снимите фильтр-редуктор с панели.'),
        unit('tee','Тройник',teeG,-350,'Снимите тройник.'),
        unit('booster','Бустер',boG,-220,'Снимите бустер с панели.'),
        unit('sovP','SOV ПАЗ',spG,0,'Снимите соленоид ПАЗ. Метку на трубках сохраните: соленоиды одинаковы.'),
        unit('sovR','SOV РСУ',srG,170,'Снимите соленоид РСУ.'),
        {id:'panel',name:'Панель обвязки',kind:'slide',objs:[panel],move:[[0,-70,0],[0,-70,220]],away:[180,-1400,ZF],needs:['tap','fr','tee','booster','sovP','sovR'],text:'Выведите трубку к приводу из нижнего порта и снимите панель.'},
        {id:'rod',name:'Тяга обратной связи',kind:'slide',objs:[rodG],move:[0,24,0],away:[250,-990,ZF+80],text:'Отсоедините шаровые наконечники. Длину тяги не меняйте: от неё зависит ход.'},
        {id:'posBolts',name:'Болты кронштейна позиционера',kind:'screw',objs:posBolts,axis:Y1,out:26,away:row(posBolts,560,FL-50,ZF,40),needs:['rod','tubes'],text:'Отверните болты кронштейна, прибор придерживайте.'},
        {id:'pos',name:'Позиционер с кронштейном',kind:'lift',objs:[posG,posFoot,crank],move:[0,90,0],away:to(posG,420),needs:['posBolts','wires'],text:'Снимите позиционер вместе с рычагом и кронштейном.'},
        {id:'lsbBolts',name:'Болты БКВ',kind:'screw',objs:lsbBolts,axis:Y0,out:24,away:row(lsbBolts,-1010,FL-50,ZF,24),needs:['wires'],text:'Отверните четыре болта под плитой NAMUR.'},
        {id:'bkv',name:'БКВ LSB-3060',kind:'lift',objs:[lsbG],move:[0,110,0],away:to(lsbG,-840),needs:['lsbBolts'],text:'Поднимите блок: язычок вала выходит из муфты.'}];
    }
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
      pos.update({sup:r.pSupPos,out:r.pPos,sp:clamp01((r.i-4)/16),x:o.fraction,mA:r.i,screen:s.screen});pos.lid(s.cover||0);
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
    return {root,move,extern,covers,groups,dismantle:job?null:strip(['bkv','pos','panel'],outside()),live:()=>settle>0,turns:{air:lever,fr:fr.handle,bypass:bo.handle,...(job?{}:{cover:pos.cover})},pos,
      bits:{base,drive,head,capL,capR,top,extern,panel,wires,inner:[ball,...seats,...pistons,...springs.map(v=>v[0]),chamber],shaft,coupling,arm,crank,rod:[link,ballA,ballB],leads,tubes,tapG,lever,frG,boG,spG,srG,posG,lsbG,sovP,sovR,pos,lsb,fr,bo,linkage,flows,vents},
      frame:{center:.275,r:1.52,az:-.62,el:.24},
      marks:[[2,24,'Реечный привод'],[64,12,(s,o)=>'БКВ · '+o.o.sensors.map(x=>x.fault?'обрыв':(x.i.toFixed(1)).replace('.',',')).join(' / ')+' мА'],[70,20,'OUT · выход'],[70,28,'SUP · питание'],[3,84,'Шаровой кран 6″'],[66,80,'Бустер']],
      mounts:(s,o,e)=>[[-.52,Y/1000+.15*e,.1],[0,(Y+340)/1000+.3*e,0],...[[.424,.807],[.424,.743]].map(([x,y])=>extern.visible?[x,y+.06*e,-.068]:[9,0,0]),[0,0,0],extern.visible?[-.25,.25+.06*e,.22+.17*e]:[0,.2,0]]};
  }
  // ---------- регулирующий клапан с ручным дублёром ----------
  // Позиционер TS800 на приводе, по фото: чёрный корпус, плоская крышка на четырёх винтах, окно ЖК, рёбра справа внизу,
  // два штуцера и манометр справа. z = 0 — задняя плоскость. Условно: платы под крышкой, толщина стенок.
  function unitTS(p){
    const g=group(p),W=152,H=92,box=(d,z)=>[asdRound(W/2-d,H/2-d,5),z];
    loft(g,black,[box(3,0),box(0,3),box(0,44),box(0,44),box(5,44),box(5,44),box(5,30),box(5,30)]);
    block(g,bakelite,W-10,H-10,2,0,0,31,1);
    // Под крышкой — та же плата, что на панели стенда TS800 (рисунок tsArt из core/lab/panels.js, по фото). Клеммы, экран,
    // регулятор и клавиши приподняты над платой, сверху на них лежит их же участок рисунка.
    const art=globalThis.Positioners?.art.ts?.()||'',AW=1000,AH=+(/viewBox="0 0 1000 (\d+)/.exec(art)?.[1]||620),K=146/AW,mx=u=>(u-AW/2)*K,my=v=>(AH/2-v)*K;
    const pic=document.createElement('canvas');pic.width=2048;pic.height=Math.round(2048*AH/AW);{const q=pic.getContext('2d');q.fillStyle='#d9dde2';q.fillRect(0,0,pic.width,pic.height)}
    const map=new T.CanvasTexture(pic);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;map.repeat.set(1/(AW*K),1/(AH*K));map.offset.set(.5,.5);
    if(art){const img=new Image();img.onload=()=>{pic.getContext('2d').drawImage(img,0,0,pic.width,pic.height);map.needsUpdate=true;dirty=true};
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(art.replace('<svg ',`<svg xmlns="http://www.w3.org/2000/svg" width="${pic.width}" height="${pic.height}" `))}
    const print=new T.MeshStandardMaterial({map,roughness:.55,metalness:0}),board=live(group(g)),BZ=39;
    const part=(u1,v1,u2,v2,h,side,r=1.5,to=board,x=0,y=0,z=BZ)=>{const sh=()=>rounded((u2-u1)*K,(v2-v1)*K,r,T.Shape,mx((u1+u2)/2),my((v1+v2)/2));mesh(to,extruded(sh(),h),side,x,y,z);mesh(to,new T.ShapeGeometry(sh(),12),print,x,y,z+h+.05)};
    block(g,white,146,AH*K,4,0,0,BZ-2.2,3);mesh(board,new T.ShapeGeometry(rounded(146,AH*K,4),12),print,0,0,BZ);
    part(4,152,186,272,8,green,.6);part(208,262,326,602,6,bakelite,.8);part(588,52,988,300,3.4,white,2.5);
    {const c=()=>{const s=new T.Shape();s.absarc(mx(482),my(299),59*K,0,2*pi);return s};mesh(board,extruded(c(),4),green,0,0,BZ);mesh(board,new T.ShapeGeometry(c(),32),print,0,0,BZ+4.05)}
    const keys=[];for(let i=0;i<4;i++){const u=654+i*94,cx=mx(u),cy=my(408),cap=group(board,cx,cy,BZ+3);part(u-30,342,u+30,474,3,bright,3.6,cap,-cx,-cy,-3);keys.push({k:'UDEX'[i],cap,w:60*K,h:132*K})}
    // Жилы петли 4–20 мА от ввода к IN+ и IN−
    const core=job?live(group(g)):g;hose(core,red,1.2,[[mx(262),my(304),BZ+7],[mx(196),my(330),BZ+9],[mx(120),my(430),BZ+5],[mx(60),my(520),BZ+2],[-74,-23,30]]);hose(g,ink,1.2,[[mx(262),my(366),BZ+7],[mx(200),my(390),BZ+9],[mx(130),my(470),BZ+5],[mx(70),my(540),BZ+2],[-74,-24,28]]);
    const LX=mx(782),LY=my(176);
    const glass=decal(g,352*K,208*K,LX,LY,BZ+3.8,()=>{},{px:1024,clip:false});glass.material.transparent=false;glass.material.depthWrite=true;let was;
    const screen=o=>{
      const key=JSON.stringify(o);if(key===was)return;was=key;const c=glass.material.map.image,q=c.getContext('2d'),w=c.width,h=c.height;q.setTransform(1,0,0,1,0,0);q.globalAlpha=1;
      const bg=q.createLinearGradient(0,0,w,h);(o?['#929d80','#a5b093','#8b9679']:['#5a5d4b','#6d705b','#56594a']).forEach((v,i)=>bg.addColorStop(i/2,v));q.fillStyle=bg;q.fillRect(0,0,w,h);
      if(o){q.fillStyle=q.strokeStyle='#161d14';q.textBaseline='alphabetic';const f=k=>'700 '+h*k+'px ui-monospace,"DejaVu Sans Mono",Menlo,monospace',v=String(o.value||'');
        q.textAlign='left';q.font=f(.12);q.fillText(o.what||'',w*.03,h*.58);q.fillText(o.unit||'',w*.93,h*.58,w*.06);
        if(/^[-\d. ]+$/.test(v)){const k=h*.0056,m=46*k;let x=w*.91-[...v].filter(z=>z!=='.').length*m,n=0;
          for(const z of v){if(z==='.'){q.beginPath();q.arc(x+n*m-5*k,h*.2+70*k,5*k,0,7);q.fill();continue}
            q.save();q.translate(x+n*m,h*.2);q.scale(k,k);q.transform(1,0,-.07,1,3,0);q.lineWidth=6.6;seg.forEach((d,i)=>{q.globalAlpha=(on[z]||'').includes(i)?1:.06;q.stroke(d)});q.restore();n++}}
        else{q.textAlign='right';q.font=f(.36);q.fillText(v,w*.9,h*.58,w*.7)}
        q.fillRect(w*.03,h*.68,w*.94,3);q.textAlign='center';q.font=f(.24);q.fillText(o.text||'',w/2,h*.93,w*.92)}
      glass.material.map.needsUpdate=true};
    screen(null);
    // Крышка по фото: плита на четырёх винтах, выпуклая панель с плавными кромками, утопленное окно открыто к правому краю,
    // три косых ребра под ним. Вместо знака изготовителя — табличка с моделью.
    const cover=live(group(g)),plateC=rounded(W,H,5),curve=f=>{const s=new T.Shape();f(s);return s};plateC.holes.push(rounded(42,23,2,T.Path,LX,LY));
    mesh(cover,extruded(plateC,8,1.2,3),black,0,0,45.4);
    mesh(cover,extruded(curve(s=>{s.moveTo(-73,-22);s.lineTo(-72,33);s.quadraticCurveTo(-50,42,-14,43);s.lineTo(74,43);s.lineTo(74,38);s.lineTo(21,38);s.quadraticCurveTo(18,38,18,35);s.lineTo(18,10);s.quadraticCurveTo(18,7,21,7);s.lineTo(74,7);s.lineTo(74,-27);s.quadraticCurveTo(0,-19,-73,-22)}),4.6,1.6,4),black,0,0,55.2);
    mesh(cover,extruded(curve(s=>{s.moveTo(-60,-26);s.quadraticCurveTo(0,-24,60,-31);s.lineTo(60,-40);s.lineTo(-60,-40)}),1.8,1.4,3),black,0,0,55.2);
    {const s=rounded(46,27,2,T.Shape,LX,LY);s.holes.push(rounded(40,21,1.5,T.Path,LX,LY));mesh(cover,extruded(s,.8,.5,2),bakelite,0,0,55)}
    for(let i=0;i<3;i++){const x=27+i*10,y=-6-i*6;mesh(cover,extruded(curve(s=>{s.moveTo(x,y);s.lineTo(74,y);s.lineTo(74,y-3.4);s.lineTo(x+7,y-3.4)}),1.6,.6,2),black,0,0,61.6)}
    mesh(cover,G.rbox(43,24,1,.3,1),lens,LX,LY,52);
    block(cover,white,30,8.6,1,44,1.6,61.9,.3);sign(cover,'TS800',6.4,44,1.6,62.6,'#a3202f',{clip:false});
    // В наряде каждый винт крутится отдельно.
    const screws=[];for(const x of [-70,70])for(const y of [40,-40]){cylinder(cover,bakelite,4.6,1.4,x,y,55.2,'z');if(job){const q=live(group(cover,x,y,56));screwZ(q,0,0,0,3.2,10);screws.push(q)}else screwZ(cover,x,y,56,3.2,10)}
    hose(g,ink,1,[[-60,-41,40],[-60,-52,48],[-52,-64,54]]);
    // Блок штуцеров по РЭ: снизу вверх SUP, OUT1, OUT2. Привод одностороннего действия, OUT2 заглушён. Нижний манометр — питание.
    block(g,black,30,88,34,89,0,20,3);const PZ=20;
    for(const y of [2,-24]){hex(g,bright,9,8,101,y,PZ,'x');cylinder(g,bright,6.4,8,108,y,PZ,'x')}hex(g,metal,9,5,101,28,PZ,'x');cylinder(g,metal,5,2,104.5,28,PZ,'x');
    const needle=[23,-21].map(y=>{cylinder(g,black,14,10,96,y,40,'z');return asdGauge(g,96,y,56,19.5,5)});
    // Ввод кабеля и дренаж
    hex(g,metal,10,8,-80,-22,26,'x');cylinder(g,seal,8,8,-87,-22,26,'x');cylinder(g,black,10.5,20,9,-54,24);cylinder(g,bakelite,9.5,1.2,9,-64.4,24);for(const x of [3,15])cylinder(g,metal,1.4,1,x,-65.2,24);for(const x of [28,36])screwZ(g,x,-38,44,2.4,3);
    bake(cover);bake(g);tag(cover,'Крышка позиционера');
    let at=-1;
    return {g,cover,board,keys,screen,screws,core,spots:{plus:[mx(262),my(304),BZ+7],minus:[mx(262),my(366),BZ+7]},update(st){
      needle[0].rotation.z=asdTurn(st.out);needle[1].rotation.z=asdTurn(st.sup);screen(st.screen);
      // Крышка отходит вперёд и повисает на тросике под прибором.
      const q=st.cover||0;if(q!==at){at=q;const a=Math.min(1,q*2.2),b=clamp01(q*1.8-.8),e=b*b*(3-2*b);cover.position.set(-8*e,-104*e,34*a*(1-.8*e));cover.rotation.z=.05*e}
    }};
  }
  // Сборка по фото: клапан с фланцами, открытый бугель, мембранный привод, колонка со штурвалом, ФР слева, трубки петлями справа.
  // Условно: внутреннее устройство дублёра (обойма держит буртик штока), пружины, шаг винта 7,5 мм — один оборот на 25 % хода.
  function buildManual(){
    const root=group(scene);root.scale.setScalar(.001);
    const base=group(root),drive=group(root),head=group(root),dub=group(root),cover=group(head),detail=group(root),extern=group(detail);
    const spools=[],PITCH=7.5,STROKE=30,LIFT=57,topY=524,LOW=40,UP=80; // LOW — на столько позиционер опущен, UP — на столько удлинён бугель: БКВ стоит между позиционером и приводом с зазором около 10 мм
    for(const k of [-1,1]){const sp=group(base);sp.scale.x=k;sp.userData.pull=k;spools.push(sp);casting(sp,'globePipe',cast);for(const x of [121.5,184.5])bolts(sp,74,8,8,13,x,0,'x',pi/8)}
    const {valve:[shell,seat],bonnet,bonnetBolts,yokeNut,lugsOf,follower,stem,clamp,clampBolts,caseNuts,caseBolts,yokeBolts,membrane,diaphragm,volume,inlet,springs,badge}=globeUnit(base,drive,head,cover,{no:'10-FV-104',percent:true,rod:19,drop:LOW,grow:UP});
    // Шток привода продолжен вверх до буртика в обойме дублёра. Дублёр стоит на куполе: его размеры отсчитаны от topY и подняты на LIFT.
    cylinder(membrane,bright,9,168,0,543,0);cylinder(membrane,metal,13,8,0,564+LIFT,0);thread(membrane,metal,6,552+LIFT,560+LIFT);
    cylinder(cover,bakelite,7,8,-84,582,0);cylinder(cover,bakelite,13,9,-84,590,0);
    // Ручной дублёр: колонка, винт с обоймой, штурвал
    cylinder(dub,blue,50,7,0,topY+5,0,'y',19,true);const dubBolts=bolts(dub,41,6,5.5,7,0,topY+12,'y',pi/6,0,20);
    mesh(dub,G.lathe([[20,topY+8],[36,topY+8],[32,topY+16],[31,636],[29,639],[10.6,639],[10.6,628],[20,628]]),blue,0,0,0,'y',true);
    for(const a of [pi/4,3*pi/4,5*pi/4,7*pi/4])block(dub,blue,4,100,6,32*Math.sin(a),590,32*Math.cos(a),1).rotation.y=a;
    const cage=live(group(dub)),grip=live(group(dub)),wheel=live(group(dub));
    mesh(cage,G.lathe([[14.5,554],[18,554],[18,606],[0,606],[0,598],[14.5,598],[14.5,554]]),brass,0,0,0,'y',true);
    // Захват в обойме: поднимается под буртик, когда клапан открывают штурвалом без позиционера.
    mesh(grip,G.lathe([[10.5,554],[14.2,554],[14.2,560],[10.5,560],[10.5,554]]),bright,0,0,0,'y',true);
    helix(wheel,metal,10,604,676,PITCH);
    {const N=72,O=112,ring=new T.TorusGeometry(O,9,18,N);ring.scale(1,1,.78);mesh(wheel,ring,blue,0,676,0).rotation.x=pi/2;
     for(let i=0;i<3;i++){const a=i*2*pi/3+pi/6,arm=group(wheel,0,676,0);arm.rotation.y=a;const s=new T.Shape([[14,-13],[60,-8],[106,-9],[106,9],[60,8],[14,13]].map(v=>new T.Vector2(...v)));const m=mesh(arm,extruded(s,7,2.4,2),blue,0,4,0);m.rotation.x=pi/2}
     mesh(wheel,G.lathe([[10,660],[21,660],[23,664],[23,686],[21,690],[10,690]]),blue);mesh(wheel,G.lathe([[0,690],[18,690],[19,692],[19,712],[16.5,715],[0,715]],40),bakelite);block(wheel,white,3,1,14,0,715.2,8,.2);}
    bake(wheel);const wind=driven(wheel,PITCH,PITCH*2.4);
    // Обвязка. Позиционер стоит на кронштейне у правой ноги бугеля, как на 10-LV-101; вилка рычага берёт палец соединителя.
    const posG=group(extern,70,272-LOW,62),pos=unitTS(posG);
    // Общий кронштейн: снизу позиционер, сверху БКВ. Держится на правой ноге бугеля.
    const BX=70,BY=354,foot=group(extern);for(const y of [256,308])block(foot,metal,16,30,40,96,y,40);
    {const s=rounded(68,BY+36-196,6,T.Shape,72,(BY+36+196)/2);s.holes.push(new T.Path().absarc(BX,BY,11,0,2*pi));mesh(foot,extruded(s,4,.4,1),metal,0,0,58)}
    for(const y of [256,308])mesh(foot,fuse(new T.CylinderGeometry(8,8,8,6),new T.CylinderGeometry(4.6,4.6,30,12).translate(0,-19,0)),metal,108,y,34,'x');
    const arm=group(extern,116,259-LOW,45);cylinder(arm,bright,5,16,0,0,8,'z');cylinder(arm,metal,8,4,0,0,0,'z');{const s=rounded(82,13,3,T.Shape,-34,0);s.holes.push(rounded(56,5.6,2.6,T.Path,-42,0));mesh(arm,extruded(s,2.4,.2,1),bright,0,0,-1.2)}
    // БКВ «Ямал»: вал смотрит назад, индикатор вперёд. Кривошип 15·√2 мм и тяга от соединителя: 30 мм хода — 90° вала.
    const bkvG=group(extern,BX,BY,62);bkvG.rotation.x=pi/2;const bkv=unitBY(bkvG),CR=15*Math.SQRT2,LINK=BY-259;
    for(let i=0;i<4;i++){const a=pi/4+i*pi/2;hex(foot,metal,5,4,BX+25*Math.cos(a),BY+25*Math.sin(a),55.6,'z')}
    const linkG=group(extern),crank=group(linkG,BX,BY,0),rod=group(linkG);
    cylinder(crank,metal,8.5,13,0,0,36.5,'z');mesh(crank,extruded(rounded(CR+13,11,5,T.Shape,-CR/2,0),3.4,.4,2),bright,0,0,31.4);cylinder(crank,metal,3,10,-CR,0,30.5,'z');
    hex(crank,metal,4.6,3,-CR,0,36.2,'z');hex(crank,metal,4,4,0,8.6,36.5,'y');
    cylinder(rod,bright,2.4,LINK-14,0,-LINK/2,28.6);for(const y of [0,-LINK]){cylinder(rod,metal,5.4,5,0,y,28.6,'z');hex(rod,metal,3.8,4,0,y?y+9:-9,28.6)}cylinder(rod,metal,2.4,9,0,-LINK,26,'z');
    const Z=82,frG=group(extern,-182,262,Z),frX=group(frG);frG.scale.setScalar(.8);const fr=unitFR(frG,frX);
    const tapG=group(extern,-292,262,Z),lever=rootValve(tapG);live(lever);tapG.userData.whole=true;
    const frFoot=group(extern);block(frFoot,metal,84,20,5,-122,330,30,1);block(frFoot,metal,30,20,44,-150,330,50,1);for(const x of [-100,-88])hex(frFoot,metal,5,4,x,330,34.5,'z');
    const T4=(pts,ends)=>pipe(extern,bright,5,pts,{R:24,ends});
    const tubes={
      supply:pipe(extern,bright,5,[[-340,262,Z],[-225,262,Z]],{ends:[0,1]}),
      feed:T4([[-138,262,Z],[-108,262,Z],[-108,190-LOW,Z],[236,190-LOW,Z],[236,248-LOW,Z],[183,248-LOW,Z]]),
      out:T4([[183,274-LOW,Z],[236,274-LOW,Z],[236,274-LOW,0],[236,426+UP,0],[185,426+UP,0]])};
    if(!job){uncut(posG);uncut(bkvG)}
    tubeTag(tubes.out,'OUT',214,274-LOW,Z);tubeTag(tubes.feed,'SUP',214,248-LOW,Z);
    // Кабели идут перед трубкой SUP в общую коробку: сверху БКВ, снизу позиционер.
    const wires=group(extern),leads=group(extern),shelf=group(extern),J=97;
    mesh(shelf,G.tube(47,43,12,48),metal,0,148,0);block(shelf,metal,176,5,34,-134,148,0,1);block(shelf,metal,74,5,133,-222,148,49.5,1);
    junction(shelf,-222,121,J,58,46,42);
    for(const y of [131,110])hex(shelf,metal,8.4,7,-190,y,J,'x');
    pipe(wires,seal,5,[[-20,250-LOW,88],[-50,250-LOW,J],[-50,110,J],[-187,110,J]],{R:20,ends:[0,0]});
    pipe(leads,seal,5,[[-58,BY-21,87.5],[-122,BY-21,J],[-122,131,J],[-187,131,J]],{R:22,ends:[0,0]});
    pipe(wires,seal,5,[[-222,84,J],[-222,-88,J]],{R:22,ends:[0,0]});
    tag(root,'Прочее',base,'Корпус клапана',spools,'Патрубки с фланцами',bonnet,'Крышка клапана с сальником',stem,'Шток с плунжером',clamp,'Соединитель штоков',drive,'Бугель',head,'Мембранный привод',cover,'Крышка привода',membrane,'Мембранный узел',follower,'Нажимная втулка сальника',badge,'Табличка привода',
      dub,'Колонка ручного дублёра',cage,'Обойма дублёра',grip,'Обойма дублёра',wheel,'Штурвал',extern,'Трубки обвязки',posG,'Позиционер Tissin TS800',foot,'Кронштейн позиционера и БКВ',arm,'Рычаг обратной связи',bkvG,'БКВ Ямал BY-2M11',linkG,'Кривошип и тяга БКВ',frG,'Фильтр-регулятор',frFoot,'Кронштейн ФР',tapG,'Коренной вентиль КИП',wires,'Кабель 4–20 мА',leads,'Кабель БКВ',shelf,'Полка с коробкой');
    frG.userData.whole=true;
    const flows={supply:airStream(extern,tubes.supply,7,2),feed:airStream(extern,tubes.feed,14,4),out:airStream(extern,tubes.out,9,5)};
    const vents={pos:puffs(extern,[79,204-LOW,86],[0,-1,.35],{size:8}),fr:puffs(extern,[-182,330,Z+26],[-.3,.5,1],{size:7}),leak:puffs(cover,[-84,597,0],[-.4,1,.3],{size:9,ref:.25})};
    const proc=processStream(base,'plug');let prev=null,settle=0,hook=0;
    function move(s,o,e,dt){
      const x=s.x,y=STROKE*x,q=o.o,rate=prev==null?0:(x-prev)/Math.max(dt,.001);prev=x;
      stem.position.y=y;membrane.position.y=y;diaphragm.position.y=454+y;diaphragm.scale.y=Math.max(.08,(26-y)/26);
      volume.position.y=430+y/2;volume.scale.y=42+y;volume.material.opacity=.04*Math.min(1,s.p*9)+.25*clamp01(s.p/5);
      for(const a of springs){a.position.y=467+y;a.scale.y=1-.3*x}
      badge.visible=extern.visible||e>0;
      lever.rotation.y=(1-s.air)*pi/2;const w=wind(STROKE*(s.wheel-1)),up=s.lift?y:w;cage.position.y=w;
      hook+=Math.max(-90*dt,Math.min(90*dt,up-hook));if(!dt||hook<w)hook=up;grip.position.y=hook;
      const deg=ManualValve.switches(x).theta,a=(45-deg)*pi/180,px=BX-CR*Math.cos(a),py=BY-CR*Math.sin(a);
      bkv.update(deg,s.bkvLid||0,o.box,id=>!job&&!!inspector.dismantle?.off(id));crank.rotation.z=a;rod.position.set(px,py,0);rod.rotation.z=Math.atan2(52-px,py-244-y);
      fr.update({set:s.set,flow:(q.qFr-q.qRelief)/3,p:s.pSup},0,dt);
      pos.update({sup:s.pSup,out:s.p,screen:s.screen,cover:s.cover});arm.rotation.z=-Math.atan2(y-15,54);
      inlet(dt,e?0:rate,[[184,426],[107,426],[76,430]]);
      proc(dt,x,e);
      flows.supply.update(dt,q.qFr,4);flows.feed.update(dt,Math.max(0,q.qPos),4);flows.out.update(dt,q.qPos,4);
      vents.pos.update(dt,Math.max(0,-q.qPos));vents.fr.update(dt,q.qRelief);vents.leak.update(dt,q.qLeak);
      settle=x>.005||Math.abs(q.qPos)>.03||q.qRelief>.03||q.qLeak>.03?6:Math.max(0,settle-dt);
      shell.position.y=-165*e;seat.position.y=-6-52*e;for(const a of spools)a.position.set(a.userData.pull*95*e,-165*e,0);
      drive.position.y=37*e;head.position.y=UP+90*e;cover.position.y=115*e;dub.position.y=UP+LIFT+290*e;detail.position.z=130*e;
    }
    // Порядок для клапана — по близкому по устройству Fisher ES (D100397X012), с. 8 и 12. Привод с дублёром снимают целиком: условно.
    const c=g=>cross([...g.children]),bb=c(bonnetBolts),nutsOf=[tubes.supply,tubes.feed,tubes.out],nutObjs=nutsOf.flatMap(v=>(v.userData.nuts||[]).map(n=>n[0]));
    let bkvOpen,bkvCores;
    const dismantle=job?null:{id:'manual',source:'Порядок для клапана по близкой конструкции: Fisher ES, D100397X012, с. 8 и 12. Обвязка и привод с дублёром — условно',
      prep:'вывести клапан из работы, сбросить давление и слить среду, перекрыть и стравить воздух, вернуть штурвал в нейтраль.',steps:[
      lidStep([pos.cover],'Отверните четыре винта и снимите крышку, она повиснет на тросике.'),
      bkvOpen={id:'bkvLid',name:'Крышка БКВ',kind:'lift',objs:bkv.lid,live:true,where:'снята, лежит рядом',on:t=>turn.bkv?.set(t),text:'Снимите питание цепей сигнализации, отверните четыре винта и снимите крышку вместе с индикатором. Больше ничего снимать не нужно: клапан ходит, кулачки и выключатели видны в работе.'},
      bkvCores={id:'cores',name:'Жилы кабеля БКВ',kind:'plug',objs:[bkv.cores],axis:[0,0,1],out:6,away:[0,4,10],needs:['bkvLid'],text:'Ослабьте винты клемм и выньте жилы кабеля. Перед этим пометьте, какая жила на какой клемме.'},
      {id:'leads',name:'Кабель БКВ',kind:'slide',objs:[leads],also:[bkv.cores],move:[-90,0,0],away:[-280,60,120],needs:['cores'],text:'Ослабьте гайку кабельного ввода и вытяните кабель вместе с жилами.'},
      {id:'link',name:'Кривошип и тяга БКВ',kind:'slide',objs:[linkG],move:[0,0,-60],away:[150,-330,60],needs:['bkv'],text:'Снимите тягу с пальцев соединителя и кривошипа.'},
      {id:'bkv',name:'БКВ Ямал BY-2M11',kind:'slide',objs:[bkvG],move:[0,0,120],away:[290,150,60],needs:['leads'],text:'Ослабьте винт кривошипа, отверните четыре болта за кронштейном и снимите блок вперёд.'},
      {id:'wires',name:'Кабель 4–20 мА',kind:'slide',objs:[wires],move:[-20,0,60],away:[-240,-150,120],text:'Снимите питание петли, отсоедините жилы и вытяните кабель из вводов.'},
      nutStep('nuts','Накидные гайки трубок',nutsOf),
      {id:'tubes',name:'Трубки обвязки',kind:'slide',objs:[...nutsOf,...nutObjs,tapG],move:[0,0,90],away:[-60,-420,120],needs:['nuts'],text:'Стравите воздух до нуля и снимите трубки целиком.'},
      {id:'fr',name:'Фильтр-регулятор',kind:'slide',objs:[frG,frFoot],move:[-60,0,40],away:[-200,90,60],needs:['tubes'],text:'Отверните кронштейн от бугеля и снимите фильтр-регулятор.'},
      {id:'pos',name:'Позиционер с кронштейном',kind:'slide',objs:[posG,foot,arm],move:[60,0,110],away:[290,20,60],needs:['tubes','wires','link'],text:'Снимите позиционер вместе с кронштейном и рычагом.'},
      {id:'clamp',name:'Соединитель штоков',kind:'slide',objs:[clamp,clampBolts],move:[0,0,110],away:[330,-190,60],needs:['pos'],text:'Штурвал в нейтрали, воздуха нет. Разведите половины соединителя.'},
      {id:'act',name:'Привод с дублёром в сборе',kind:'lift',objs:[drive,head,dub],also:[shelf],move:[0,120,0],away:[-330,60,-60],needs:['fr','clamp'],text:'Застропите привод и снимите его с крышки клапана вместе с бугелем и штурвалом.'},
      {id:'bonnetBolts',name:'Гайки крышки клапана',kind:'screw',objs:bb,axis:Y1,turns:5,out:50,away:laydown(root,bb,[300,-70,190],{n:8}),needs:['act'],text:'Убедитесь, что давления нет. Сначала ослабьте гайки на 3 мм, затем отверните полностью.'},
      {id:'bonnet',name:'Крышка клапана с сальником',kind:'lift',objs:[bonnet,follower],move:[0,170,0],away:[320,60,0],needs:['bonnetBolts'],text:'Поднимите крышку по штоку. Следите, чтобы плунжер не упал на седло.'},
      {id:'stem',name:'Шток с плунжером',kind:'lift',objs:[stem],away:[0,190,0],needs:['bonnet'],text:'Выньте плунжер со штоком, берегите посадочную поверхность.'},
      {id:'seat',name:'Седло',kind:'thread',objs:[seat],axis:Y1,turns:4,out:26,away:[0,150,0],needs:['stem'],text:'Отверните и выньте седло.'}]};
    // Начинка БКВ разбирается на месте: свой план, комплекс при этом собран и работает. Снятое лежит вокруг блока в плоскости перед ним.
    // Порядок — как на стенде блока (core/switchbox/body.js): руководство I.BY.25.1, разд. 6 и 10.
    const bkvPlan=job?null:(()=>{
      const v=new T.Vector3(),box=new T.Box3(),put=(o,x,y)=>{root.updateMatrixWorld(true);box.setFromObject(o).getCenter(v);root.worldToLocal(v);return [BX+x-v.x,BY+y-v.y,172-v.z]};
      const F=[0,0,1],up=n=>[0,0,n],of=bkv.of,row=(list,x,y)=>list.map((o,i)=>put(o,x+i*13,y)),wires=of('Провода').children,sw=[...of('Винты выключателей').children],bs=[...of('Винты монтажной платы').children];
      const lift=(id,name,part,needs,x,y,text,more)=>({id:'b.'+id,name,kind:'lift',objs:[of(part)],move:up(80),away:put(of(part),x,y),needs,text,...more});
      return {id:'manual-bkv',source:'Состав: руководство I.BY.25.1, разд. 6 и 10. Порядок внутри корпуса условный',prep:'снять питание цепей сигнализации и выдержать 35 минут до вскрытия.',
        scope:()=>[...bkv.inner,of('Корпус'),of('Крышка')],steps:[
        bkvOpen,
        lift('seal','Уплотнение разъёма','Уплотнение разъёма',['bkvLid'],178,140,'Снимите кольцо уплотнения.'),
        bkvCores,
        {id:'b.wires',name:'Провода выключателей',kind:'plug',objs:[of('Провода')],axis:F,out:6,away:up(9),needs:['bkvLid'],text:'Ослабьте винты клемм и выньте провода выключателей.'},
        lift('terminal','Клеммник','Клеммник',['cores','b.wires'],0,96,'Снимите клеммник.'),
        {id:'b.swScrews',name:'Винты выключателей',kind:'screw',objs:sw,axis:F,turns:5,out:22,away:row(sw,-150,96),needs:['bkvLid'],text:'Отверните два винта, стягивающих выключатели.'},
        lift('swO','Выключатель «Открыто»','Выключатель «Открыто»',['b.swScrews','b.wires'],-140,48,'Снимите верхний выключатель.',{also:wires.slice(3)}),
        lift('swC','Выключатель «Закрыто»','Выключатель «Закрыто»',['b.swO'],-140,2,'Снимите нижний выключатель.',{also:wires.slice(0,3)}),
        lift('cam1','Кулачок «Открыто»','Кулачок «Открыто»',['b.swC'],-104,-48,'Снимите верхний кулачок с вала.'),
        lift('cam0','Кулачок «Закрыто»','Кулачок «Закрыто»',['b.cam1'],-144,-48,'Снимите нижний кулачок с вала.'),
        lift('stand','Основание выключателей','Основание выключателей',['b.swC'],-104,60,'Снимите проставку под выключателями.'),
        {id:'b.boardScrews',name:'Винты монтажной платы',kind:'screw',objs:bs,axis:F,turns:5,out:14,away:row(bs,-150,-86),needs:['b.stand','b.terminal'],text:'Отверните винты монтажной платы.'},
        lift('shaft','Вал','Вал',['b.cam0','b.boardScrews'],-104,14,'Ослабьте винт кривошипа за кронштейном и выньте вал вперёд.',{move:up(130)}),
        lift('board','Монтажная плата','Монтажная плата',['b.shaft'],0,-122,'Снимите монтажную плату. Корпус остаётся на кронштейне.'),
        {id:'leads',name:'Кабель БКВ',kind:'slide',objs:[leads],also:[bkv.cores],move:[-90,0,0],away:[-130,-40,90],needs:['cores'],text:'Ослабьте гайку кабельного ввода и вытяните кабель вместе с жилами.'}]};
    })();
    const covers=[];root.traverse(a=>{if(a.isMesh&&a.material.clippingPlanes&&a.material!==lens&&!a.isInstancedMesh&&!a.material.transparent)covers.push([a,a.material])});
    return {root,move,extern,covers,bkvPlan,groups:{fr:frG,pos:posG,bkv:bkvG,wheel,act:head,valve:base,tube:dub},dismantle,...(job?{bits:{base,drive,head,dub,wheel,posG,bkvG,linkG,leads,LOW,UP,foot,arm,frG,frFoot,tapG,lever,wires,shelf,tubes,vents,screws:pos.screws}}:{}),live:()=>settle>0,turns:{air:lever,fr:fr.handle,wheel,cover:pos.cover,bkv:bkv.lid[0]},pos,bkv,
      frame:{center:.375,r:1.09,width:.78,az:.2,el:.13,exp:.5},
      marks:[[60,14,'Штурвал дублёра'],[3,20,'Мембранный привод'],[70,50,'OUT · выход'],[70,64,'SUP · питание'],[3,88,'Седельный клапан'],[3,36,(s,o)=>'БКВ · '+(o.bkv.shut?'ЗАКРЫТО':o.bkv.open?'ОТКРЫТО':'ход')],[62,88,()=>extern.visible?'Позиционер':'Шток']],
      mounts:(s,o,e)=>[[.1,.813+.29*e+.03*(s.wheel-1),0],[-.12,.58+.09*e,.03],...[.274,.248].map(y=>extern.visible?[.222,y-.001*LOW,.09+.13*e]:[9,0,0]),[-.05,-.165*e,.05],extern.visible?[.05,.001*BY+.03,.15+.13*e]:[9,0,0],extern.visible?[.05,.24,.1+.13*e]:[0,.25,0]]};
  }
  // ---------- отдельный показ узла ----------
  function unitAngle(p,ext){
    casting(p,'angle',bright);
    for(const k of [-1,1])ferrule(p,k*74,0,23,13,'x',22);
    const tg=group(p);tg.rotation.z=43*pi/180;tag(p,'Корпус клапана',tg,'Пневмопривод',ext,'Шильдик');
    port(tg,53,155,0,6,14,'y');ferrule(tg,0,75,18,6,'y',12);
    mesh(tg,G.lathe([[6,155],[36,155],[41,161],[41,236],[35,244],[5,244],[5,236],[37,232],[37,164],[6,164]]),bright,0,0,0,'y',true);
    port(tg,244,268,0,5,9,'y');ferrule(tg,0,254,12,5,'y');
    const label2=plate(ext,'2-NO · PS 16',60,13,-118,152,42,true);label2.rotation.z=tg.rotation.z;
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
      mounts=(s,o,e)=>[[.025,.034+.09*e,-.018],[-.025,.046+.096*e,-.018],[0,.058+.102*e,-.03],[.15*e,.115+.072*e,.02]];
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
  // Наряд (core/naryad/scene.js; job:'fv' — core/naryad/fv-scene.js): та же сборка и те же детали, а камера, касания и анимации свои.
  if(job)return {T,renderer,scene,camera,get stale(){const d=dirty;dirty=false;return d},...(job==='fv'?{manual:buildManual()}:{esd:buildEsd()}),
    kit:{G,M,group,mesh,cylinder,block,hex,hose,helix,decal,label,extruded,rounded,bake,live,noCut,coilPack,
      mat:{metal,dark,cast,ink,brass,seal,bright,gold,white,alu,polish,black,red,green,blue,dim,graphite,ptfe,yellow,lens,nbr,winding,epoxy,inox,bronze,bakelite,stamped}}};
  const assets={};
  const builders={plug:()=>buildLegacy(false,true),disc:()=>buildLegacy(true,true),ball:()=>buildEsd(true),asd:()=>separate('asd'),sov:()=>separate('sov'),lv:()=>buildLegacy(false),xzv:()=>buildLegacy(true),esd:buildEsd,manual:buildManual,fr:()=>separate('fr'),booster:()=>separate('booster'),lsb:()=>buildPart('lsb'),angle:()=>buildPart('angle')};
  const viewOf=s=>s.viewID|| (s.kind==='esd'?(s.part||'esd'):s.kind==='manual'?'manual':s.rot?'xzv':'lv');
  let az,el,zoom,pan,panX=0,panZ=0,ro=0,reach=1,last='',active,marksFor;
  const calm=MachineKit.tween(.7),spread=MachineKit.tween(),swing=MachineKit.glide();
  const stands={open:null};let part=null;
  const inspector=partInspector({canvas,scene,camera,redraw(){dirty=true},root:()=>assets[active].root,
    // План разборки прибора: сборщик возвращает его полем dismantle.
    // Открыт БКВ на месте (study) — план его начинки, комплекс остаётся собранным.
    dismantle:()=>part&&assets[active]?.[part+'Plan']||assets[active]?.dismantle||null,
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
  function home(id=active){swing.stop();hand.stop();const f=(assets[id]||{}).frame||{az:-.5,el:.22};az=f.az;el=f.el;zoom=1;ro=pan=panX=panZ=0;dirty=true}
  function scale(v){hand.nudge(v)}
  const sharp=MachineKit.sharp(),hand=MachineKit.hand(canvas,{
    grab(){swing.stop()},
    // reach — расстояние камеры при zoom=1, метры; сдвиг цели — метры.
    rig:{camera,unit:1,root:()=>assets[active]?.root,base:()=>reach,home:()=>home(),
      get:()=>({az,el,ro,zoom,x:panX,y:pan,z:panZ}),set(p){({az,el,ro,zoom,x:panX,y:pan,z:panZ}=p);dirty=true}}
  });
  // Двойное касание: рукоятка под пальцем прокручивается до упора или обратно, мимо рукоятки — исходный ракурс.
  // Стенд задаёт turn[имя] = {get,set,shut,work}: текущее значение, запись в модель, упор и рабочее положение.
  // Штурвал дублёра поворачивают делениями: {tap()} — одно двойное касание, одно деление.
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
  const worked={};
  function twist(name){
    const k=turn[name],now=k.get(),mem=worked[name]??={},eps=Math.abs(k.work-k.shut)*.01;
    const to=mem.to!=null?(mem.to===k.shut?mem.work:k.shut):Math.abs(now-k.shut)>eps?k.shut:mem.work??k.work;
    if(mem.to==null&&to===k.shut)mem.work=now;
    if(mem.to==null&&Math.abs(to-k.shut)<=eps&&Math.abs(now-k.shut)<=eps)return;
    const id=mem.id=(mem.id||0)+1,t0=performance.now(),still=matchMedia('(prefers-reduced-motion:reduce)').matches;
    const time=still?1:Math.max(450,Math.min(1300,1300*Math.abs(to-now)/Math.abs(k.work-k.shut)));mem.to=to;let put=now;
    (function step(){
      // Ползунок тронули во время хода — уступаем.
      if(id!==mem.id||Math.abs(k.get()-put)>eps*2){mem.to=null;return}
      const u=Math.min(1,(performance.now()-t0)/time),v=u<1?now+(to-now)*u*u*(3-2*u):to;k.set(v);put=k.get();dirty=true;
      if(u<1)requestAnimationFrame(step);else mem.to=null;
    })();
  }
  MachineKit.twice(canvas,e=>{const name=!MachineKit.inspecting&&gripAt(e),k=turn[name];if(name!=='cover'&&name!=='bkv')inspector.clear();if(k)k.tap?k.tap():twist(name);else hand.home()});
  // Подсветка узла в пошаговом сценарии: вспышка на секунду, как при выборе детали.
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
      if(active)hand.clear();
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
      if(to&&(mode==='explode'||a.shown==='explode'))hand.stop(),swing.start({az,el,zoom,ro,pan,panX,panZ},{...mode==='explode'?{az:to[0],el:to[1],zoom:to[2]}:{az:A,el:E,zoom:1},ro:0,pan:0,panX:0,panZ:0});
      a.shown=mode;
    }
    const pose=swing.step();if(pose){({az,el,zoom,ro,pan,panX,panZ}=pose);dirty=true}
    const e=spread.step(mode==='explode');if(spread.active)dirty=true;
    const bare=!part&&!!inspector.dismantle?.cold,still=calm.step(bare);if(calm.active)dirty=true;
    const led=hand.step();if(led)dirty=true;
    if(sharp.step(led||!!pose||hand.moving||hand.held||spread.active,Math.min(2,1250/Math.max(w,h,1))))dirty=true;
    if(!w||!h)return;
    const dt=a.t0==null||s.t<a.t0?0:Math.min(.25,s.t-a.t0);a.t0=s.t;
    const live=!e&&!s.paused&&!bare&&(s.viewID?
      (s.viewID==='fr'?Math.abs(s.q)>.012||s.load>0&&s.p>.002:
       ['booster','sov','asd'].includes(s.viewID)?Math.max(Math.abs(s.q),Math.abs(s.qBy))>.01:
       s.rel>.0001||Math.abs(s.x-(a.lastX??s.x))>.00001):a.live(s,o));
    a.lastX=s.x;
    const k=[w,h,mode,labels,s.paused,s.fault,o.open,o.shut,s.x.toFixed(5),s.p.toFixed(3),o.supply,s.focus||'',s.sovSide,s.cmd,s.frType,s.manual,s.bypass,s.pull,s.sim?.cfg.supply.p,s.sim?.cfg.booster?.bypass,s.own?.air,s.cover,s.key,live,live?s.t:0,
      s.kind==='esd'?[s.o.pSig.toFixed(2),s.o.pPos.toFixed(2),s.o.sensors.map(x=>x.i).join(),s.angle.x.toFixed(4),s.angle.p.toFixed(2)].join():''].join();
    if(!dirty && k===last && !force)return;
    last=k;dirty=false;
    const dpr=sharp.ratio;
    if(canvas.width!==Math.floor(w*dpr)||canvas.height!==Math.floor(h*dpr))renderer.setSize(Math.floor(w*dpr),Math.floor(h*dpr),false);
    const cut=mode==='cut';
    section(cut);for(const section of a.cuts)section(cut);
    // Прозрачный слой прохода нужен только со стороны вскрытия.
    const see=!e&&(mode==='xray'||cut&&Math.cos(az)*Math.cos(el)>0);
    // Крышка позиционера снята — прибор с обвязкой виден и в «Разрезе», и в «Рентгене».
    a.extern.visible=!cut && mode!=='xray' || s.cover>.01 || s.bkvLid>.01;
    highlight(a,null);
    for(const [m,original] of a.covers)m.material=mode==='xray'?xglass:original;
    const step=s.focus||null,at=performance.now();
    if(a.stepLit!==step){a.stepLit=step;a.stepT=0}else a.stepT+=Math.min(100,at-a.stepAt);
    a.stepAt=at;const u=a.stepT/1000;
    if(step&&u<1){dirty=true;if(mode!=='xray'){highlight(a,step);for(const [m] of a.litList||[])m.material.emissiveIntensity=.55*(1-u*u*(3-2*u))}}
    a.move(...(still?calmed(s,o,still):[s,o]),e,dt);
    if(s.paused||e||bare){
      for(const im of a.flows)im.visible=false;
      a.root.traverse(m=>{if(m.userData.steel)m.material=m.userData.steel});
    }
    for(const g of a.root.userData.ghosts||[])g.visible=see&&(!g.isInstancedMesh||g.userData.on&&!s.paused);
    const f=a.frame,grow={x:0,y:0,r:0,w:0},center=f.center+pan+grow.y+(f.shift??(.095*f.r/1.2))*e,px=panX+grow.x;
    camera.aspect=w/h;
    const r=Math.max(f.r+grow.r,((f.width||f.r)+grow.w)/camera.aspect)*(1+(f.exp??.25)*e);
    reach=r/(2*Math.tan(29*pi/360));
    hand.aim(px,center,panZ,reach/zoom);camera.updateProjectionMatrix();renderer.render(scene,camera);
    const nodes=syncMarks(a,s,o,mode);
    // Выноски указывают на собранный механизм: у разобранного их нет.
    if(bare)for(const n of nodes)n.style.visibility=n.nextElementSibling.style.visibility='hidden';
    else if(labels){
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
  function view(a,b,z,p=0,x=0,y=0){swing.stop();hand.stop();az=a;el=b;ro=0;zoom=z;pan=p;panX=x;panZ=y;dirty=true}
  function orbit(k){view(az+(k==='ArrowLeft'?-.13:k==='ArrowRight'?.13:0),el+(k==='ArrowDown'?-.1:k==='ArrowUp'?.1:0),zoom,pan,panX,panZ)}
  // Позиционер комплекса: клавиши и кадр, в котором их нажимают (клапан рядом остаётся виден).
  const pose3d=()=>assets[active]?.pos;
  // Начинка БКВ под снятой крышкой: вид вдоль вала.
  // Разбирают — отъезжает, чтобы снятое вокруг блока было в кадре.
  const aimBkv=wide=>{const b=assets[active]?.bkv;if(b)hand.focus(wide?[b.of('Корпус'),b.of('Крышка')]:b.inner,wide?1.35:1.5,{az:.1,el:.16,ro:0})};
  return {canvas,camera,aimBkv,study(v){part=v;inspector.dismantle?.refresh();dirty=true},get part(){return part},bkv:()=>assets[active]?.bkv,keys:()=>pose3d()?.keys,aimKeys(){const p=pose3d();if(p)hand.focus(p.board||p.face,1.06,{az:0,el:.12,ro:0})},redraw(){dirty=true},wheel:()=>assets[active]?.turns?.wheel,
    inspector,stands,turn,twist,gripAt,render,home:()=>home(),scale,view,orbit,get active(){return active},invalidate(){marksFor=null;dirty=true}};
};
