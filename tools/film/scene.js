/*
 * Демонстрационный ролик, 15 с: сцена, камера, рентген, разрез, разборка и сборка по времени.
 * Модель — комплекс 10-XZV-103 из core/komoto/view3d.js, шаги разборки — его же план. Время и движения условные.
 * Кадр рисует film.frame(i), снимает tools/film/render.js. Кадр зависит только от номера: рендер можно делить на части.
 */
(()=>{
const T=THREE,Q=new URLSearchParams(location.search),W=+Q.get('w')||1920,H=+Q.get('h')||1080,FPS=+Q.get('fps')||30,DUR=15,SS=+Q.get('ss')||1;
const canvas=document.getElementById('gl'),out=document.getElementById('out'),pi=Math.PI;
out.width=W;out.height=H;const C=out.getContext('2d');
const st=makeKomoto3D(canvas),{renderer,scene,camera,esd}=st,B=esd.bits,root=esd.root;
renderer.setPixelRatio(1);renderer.setSize(W*SS,H*SS,false);camera.aspect=W/H;camera.far=60;camera.updateProjectionMatrix();
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ramp=(t,a,b)=>clamp((t-a)/(b-a)),soft=(t,a,b)=>{const u=ramp(t,a,b);return u*u*(3-2*u)},mix=(a,b,k)=>a+(b-a)*k;

// ---------- Рентген: плоскость идёт по прибору, за ней корпус становится стеклом
const scan={value:new T.Vector4(1,0,0,-9)},edge={value:0},cutW={value:1e5},glassK={value:1};
const GLSL='uniform vec4 uScan;uniform float uEdge;';
// Метки среды вблизи: гладкие вытянутые штрихи вместо гранёных капель.
{const dash=new T.SphereGeometry(1,18,14).scale(.62,.62,1.25);B.base.traverse(m=>{if(m.isInstancedMesh&&m.userData.flow)m.geometry=dash})}
// Готовые грани среза корпуса крана: показываем, когда плоскость дошла до оси. Пока она движется, торец закрашивает материал.
const faces=[];B.base.traverse(g=>{if(g.isGroup&&g.children.filter(c=>c.userData.wall).length===2){const front=g.children.find(c=>c.userData.wall&&c.scale.z<0),face=g.children.find(c=>c.isMesh&&!c.userData.wall);if(face){face.material.color.setRGB(.24,.066,.016);faces.push([front,face])}}});
// Верхний фланец горловины входит в литой корпус: общий торец двумя прямоугольниками.
for(const k of [-1,1]){const q=new T.Mesh(new T.PlaneGeometry(103,11),faces[0][1].material);q.position.set(78.5*k,256.5,.3);q.visible=false;B.base.add(q);faces.push([{},q])}
// Литые корпуса: вместо готовой половины с гранью среза — целое тело, срез закрашивает материал.
root.traverse(m=>{const full=m.userData.wall&&CUTOF.get(m.material);if(full){m.material=full;esd.covers.push([m,full])}});
const shells=new Set(esd.covers.map(([,m])=>m)),names=root.getObjectByName('Таблички');
// Материалы корпусов общие с крепежом обвязки: метку ставим до первой компиляции.
for(const m of shells){
 if(m.userData.capColor?.isColor)m.userData.capColor.setRGB(.78,.24,.05);// торец среза тёплый, чтобы спорил с голубым рентгеном
 m.userData.extraKey=(m.userData.extraKey||'')+'film';
 m.userData.extraShader=sh=>{sh.uniforms.uScan=scan;sh.uniforms.uEdge=edge;
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n'+GLSL)
   .replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n float sd=dot(uScan.xyz,vLabW)+uScan.w;if(sd>0.)discard;')
   .replace('#include <opaque_fragment>','outgoingLight+=vec3(.25,.85,1.)*uEdge*(1.6*exp(sd*160.)+.35*exp(sd*22.));\n#include <opaque_fragment>')};
}
const glass=new T.ShaderMaterial({uniforms:{uScan:scan,uEdge:edge,uCutW:cutW,uK:glassK},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
 vertexShader:'varying vec3 vW,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
 fragmentShader:GLSL+`uniform float uCutW,uK;varying vec3 vW,vN;void main(){
  float sd=dot(uScan.xyz,vW)+uScan.w;if(sd<=0.||vW.z>uCutW)discard;
  float f=pow(1.-abs(dot(normalize(vN),normalize(cameraPosition-vW))),2.6);
  vec3 c=vec3(.012,.04,.075)+vec3(.10,.42,.72)*f*.62+vec3(.4,.95,1.)*uEdge*(1.1*exp(-sd*160.)+.16*exp(-sd*16.));
  gl_FragColor=vec4(c*uK,1.);}`});
const twins=esd.covers.map(([m])=>{const g=new T.Mesh(m.geometry,glass);g.userData.skip=true;g.userData.film=true;g.renderOrder=4;m.add(g);return g});

// Зацепление: эвольвентный зуб, модуль 6,667 мм, 18 зубьев на делительном радиусе 60 мм, угол 20°. У рейки тот же шаг 20,944 мм.
// При закрытом кране зуб шестерни стоит на оси напротив впадины: у левого поршня место касания — 176 мм от торца.
{const {gear,rack}=FilmGear,put=(p,shape,h,m,y)=>{const g=new T.ExtrudeGeometry(shape,{depth:h-2.4,bevelEnabled:true,bevelThickness:1.2,bevelSize:.5,bevelOffset:-.5,bevelSegments:2,curveSegments:32});g.translate(0,0,-(h-2.4)/2);const a=new T.Mesh(g,m);a.rotation.x=pi/2;a.position.y=y;p.add(a)},
 shape=l=>new T.Shape(l.map(([x,y])=>new T.Vector2(x,y)));
 const teeth=B.shaft.children.filter(c=>c.isGroup),disc=B.shaft.children[0],m=disc.material;for(const c of [...teeth,disc])c.removeFromParent();put(B.shaft,shape(gear()),70,m,0);
 // Ступица со шпонкой: видны на крупном плане.
 const hub=new T.Mesh(MachineKit.GEO.disc(35,77,1.6,64),m),pin=new T.Mesh(MachineKit.GEO.rbox(9,79,12,.8,2),m);pin.position.set(0,0,24);B.shaft.add(hub,pin);
 // Рейка левого поршня спереди (z > 0), правого сзади: зеркально по обеим осям.
 for(const pg of B.inner.filter(o=>o.userData.part==='Поршни с рейками')){const rk=pg.children.find(c=>c.isGroup),k=Math.sign(rk.children[0].position.x)*-1;rk.clear();put(rk,shape(rack().map(([x,z])=>[-x*k,-z*k])),40,m,470)}}
// Шестерня и рейки: сталь светлее, иначе на тёмном фоне зубья сливаются.
{const own=new Map(),light=m=>{if(!own.has(m)){const c=m.clone();c.metalness=.78;c.color.setRGB(.40,.43,.47);c.roughness=.40;c.bumpMap=c.normalMap=c.roughnessMap=c.map=null;
 // Следы обработки: кольца от резца на торцах, риски на боках, потёртость и масло пятнами.
 c.onBeforeCompile=sh=>{sh.vertexShader='varying vec3 vP,vNo;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vP=position;vNo=normal;');
  sh.fragmentShader=`varying vec3 vP,vNo;float h3(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.5);}
  float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0,1);return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+e.yyy),f.x),f.y),f.z);}
  `+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float face=step(.7,abs(vNo.z)),ring=n3(vec3(length(vP.xy)*5.5,1.,3.)),cut=n3(vec3(vP.xy*.12,vP.z*7.)),oil=smoothstep(.5,.95,n3(vP*.035+5.));
   float mark=mix(cut,ring,face);diffuseColor.rgb*=(.95+.10*mark)*mix(vec3(1.),vec3(.78,.75,.69),oil*.25);`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+.10*(mark-.5)-.12*oil,.12,1.);')};c.customProgramCacheKey=()=>'filmGear';own.set(m,c)}return own.get(m)};
 const rack=B.inner.filter(o=>o.userData.part==='Поршни с рейками').flatMap(o=>o.children.filter(c=>c.isGroup));for(const g of [B.shaft,...rack])g.traverse(m=>{if(m.isMesh&&!m.userData.film)m.material=light(m.material)})}

// ---------- Студия: тёмный фон, пол с сеткой, тени
const back=new T.Mesh(new T.SphereGeometry(28,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,toneMapped:false,
 vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 p;void main(){float h=p.y;vec3 c=mix(vec3(.010,.022,.042),vec3(.035,.085,.15),exp(-pow((h+.02)*3.2,2.)));
  c+=vec3(.03,.075,.12)*pow(max(0.,dot(p,normalize(vec3(-.6,.25,-.75)))),7.)+vec3(.02,.05,.10)*pow(max(0.,dot(p,normalize(vec3(.7,.2,.7)))),9.);
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/255.;gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`}));scene.add(back);
const FLOOR=-.62,floor=new T.Mesh(new T.PlaneGeometry(26,26),new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,
 vertexShader:'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
 fragmentShader:`varying vec3 p;float g(float s,float w){vec2 a=abs(fract(p.xz/s-.5)-.5)*s,d=fwidth(p.xz)*.8+w;vec2 l=1.-smoothstep(vec2(0.),d,a);return max(l.x,l.y)*min(1.,w*3./max(d.x,d.y));}
  void main(){float r=length(p.xz),f=exp(-r*r*.05);float l=g(.25,.0012)*.35+g(1.,.002)*.9;gl_FragColor=vec4(vec3(.16,.42,.62),l*f*.55);
  #include <colorspace_fragment>
 }`}));floor.rotation.x=-pi/2;floor.position.y=FLOOR;scene.add(floor);
const shade=new T.Mesh(new T.PlaneGeometry(9,9),new T.ShadowMaterial({opacity:.5}));shade.rotation.x=-pi/2;shade.position.y=FLOOR-.002;shade.receiveShadow=true;scene.add(shade);
const sun=scene.children.find(o=>o.isDirectionalLight);sun.position.set(1.6,4.2,2.6);sun.intensity=1.35;scene.children.filter(o=>o.isDirectionalLight)[1].intensity=.9;scene.environmentIntensity=.86;sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-2.3,right:2.3,top:2.3,bottom:-2.3,near:.5,far:10});sun.shadow.bias=-.0006;sun.shadow.normalBias=.004;sun.shadow.radius=3;
const lamp=new T.DirectionalLight(0xe8f4ff,.5);scene.add(lamp,lamp.target);// свет от камеры: у шестерни сильнее
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
root.traverse(m=>{if(m.isMesh&&!m.isInstancedMesh&&!m.userData.film&&!m.material.transparent){m.castShadow=m.receiveShadow=true}});

// ---------- Разборка: план стенда, места деталей — в ряд по осям, обвязка уходит за кадр
const plan=esd.dismantle,drop=new Set(plan.steps.filter(s=>/^(pos\.|bkv\.)/.test(s.id)||['lidScrews','lid','faceScrews','face'].includes(s.id)).map(s=>s.id));
plan.steps=plan.steps.filter(s=>!drop.has(s.id));for(const s of plan.steps)if(s.needs)s.needs=s.needs.filter(n=>!drop.has(n));
const far={wires:[[0,-34,190],[-900,-1900,900]],tubes:[[0,0,170],[-300,2300,700]],tap:[[0,0,150],[-2900,500,500]],fr:[[0,0,150],[-2700,900,900]],tee:[[0,0,150],[-1500,2100,700]],booster:[[0,0,150],[-2200,-1500,900]],
 sovP:[[0,0,150],[500,-2200,900]],sovR:[[0,0,150],[2500,-1000,900]],panel:[[0,-70,220],[300,-2300,900]],rod:[[0,24,0],[1700,2000,100]],posBolts:[null,[2300,1500,0]],pos:[[0,90,0],[2900,900,-200]],lsbBolts:[null,[-500,2300,0]],bkv:[[0,110,0],[300,2500,-100]],
 legBolts:[null,[0,-52,0]],act:[null,[0,400,0]],capBoltsL:[null,[-760,0,0]],capBoltsR:[null,[760,0,0]],capL:[null,[-620,0,0]],capR:[null,[620,0,0]],springsL:[null,[-360,0,0]],springsR:[null,[360,0,0]],pistonL:[null,[-330,0,0]],pistonR:[null,[330,0,0]],
 footBolts:[null,[0,-90,0]],drive:[null,[0,-170,0]],flange:[null,[-840,0,0]],tail:[null,[-700,0,0]],closeBolts:[null,[-640,0,0]],closure:[null,[-500,0,0]],seat:[null,[-375,0,0]],spindle:[null,[0,130,0]],ball:[null,[-300,0,0]]};
for(const s of plan.steps){const f=far[s.id];if(!f)continue;s.move=f[0]||undefined;s.away=f[1];if(!s.move)delete s.move}
const stage=document.createElement('canvas');document.getElementById('stage').append(stage);
const D=Dismantle.create({canvas:stage,root:()=>root,plan:()=>plan,redraw(){}}).film(plan);
// id: [снятие с, до, установка с, до]
const S={wires:[1.15,2.1],nuts:[1.2,1.75],tubes:[1.45,2.4],rod:[1.6,2.4],tap:[1.8,2.55],fr:[1.88,2.65],tee:[1.95,2.65],booster:[2.0,2.8],sovP:[2.1,2.9],sovR:[2.18,2.95],posBolts:[1.7,2.4],pos:[2.0,3.0],lsbBolts:[2.0,2.6],bkv:[2.25,3.15],panel:[2.35,3.25],
 legBolts:[7.35,7.95],act:[7.75,8.5],flange:[7.6,8.3],tail:[8.0,8.8],capBoltsL:[8.0,8.8],capBoltsR:[8.05,8.85],capL:[8.35,9.15],capR:[8.4,9.2],closeBolts:[8.3,9.0],closure:[8.55,9.3],springsL:[8.75,9.5],springsR:[8.8,9.55],seat:[8.9,9.55],spindle:[8.95,9.45],footBolts:[8.8,9.4],drive:[9.1,9.7],pistonL:[9.1,9.95],pistonR:[9.1,9.95],ball:[9.2,10.0]};
const TRIM=['wires','nuts','tubes','rod','tap','fr','tee','booster','sovP','sovR','posBolts','pos','lsbBolts','bkv','panel'];
for(const id in S){const [a,b]=S[id],trim=TRIM.includes(id),k=trim?.72:.84,end=trim?13.6:12.75,z=trim?1.15:7.35;S[id].push(end-(b-z)*k,end-(a-z)*k)}
const part=(id,t)=>{const [a,b,c,d]=S[id];return ramp(t,a,b)*(1-ramp(t,c,d))};

// ---------- Ход крана: пружины закрывают, воздух открывает
const stroke=t=>t<9?1-(soft(t,5.55,6.35)*.62+soft(t,6.5,7.3)*.38):soft(t,13.75,14.6);
const s=EsdBench.initial();EsdBench.prepare(s,'open');const ref={...s.o},base=JSON.parse(JSON.stringify(ref));
function state(t){
 const x=stroke(t),v=(stroke(t+.01)-x)/.01,air=t<9?1-soft(t,5.45,7.1):soft(t,13.62,14.4),on=t>9?soft(t,13.62,13.75)*(1-soft(t,14.7,15.2)):0;
 return {x,v,air,r:{...ref,sovP:{...ref.sovP,pass:t<1.2||t>13.62},sovR:{...ref.sovR,pass:t<1.2||t>13.62},a:x,deg:90*x,pAct:4.5*air,qB:7*on,qBy:0,qRelay:.8*on,frFlow:7*on,q1:.9*on,ex1:0,q2:.9*on,ex2:0,qLeak:0,flowRel:x}};
}

// ---------- Камера: [с, азимут, подъём, расстояние м, цель x y z]
const wide=Math.max(1,(16/9)/(W/H)*.62);
// Ритм: общий план — вплотную с остановкой — общий план. Остановки: шар (3,9–4,8), зубья (6,0–7,0), шар и седло (10,0–10,5), обвязка (13,0–13,6).
const K=[[-1,-2.4,.5,4.3,0,.3,0],[0,-1.7,.4,3.4,0,.3,0],[1.25,-.66,.22,2.75,-.03,.3,0],[2.5,.3,.16,2.45,0,.3,0],[3.8,.42,.13,.76,.06,.01,0],[4.75,.1,.15,.66,.07,.01,0],
 [5.95,-.42,.8,.43,0,.47,.04],[6.75,-.6,.9,.31,.005,.475,.055],[7.02,-.7,.88,.33,.005,.475,.05],[8.25,-1.42,.34,2.6,-.05,.42,0],[9.3,-2.05,.26,3.05,-.1,.4,0],[10.0,-2.42,.2,1.3,-.4,.05,0],[10.5,-2.64,.2,1.18,-.42,.04,0],
 [11.35,-3.5,.36,3.2,.06,.42,0],[12.25,-4.65,.36,2.55,0,.36,0],[13.05,-5.85,.16,1.2,-.16,.24,.2],[13.6,-6.1,.14,1.08,-.1,.24,.2],[14.35,-6.5,.19,2.35,-.02,.3,0],[15,-6.85,.21,2.8,-.02,.29,0],[16,-7.1,.22,3.0,0,.3,0]];
// Кубический сплайн с наклонами по соседям: скорость камеры без рывков.
const slope=K.map((k,i)=>k.map((v,j)=>i&&i<K.length-1?(()=>{const a=(v-K[i-1][j])/(k[0]-K[i-1][0]),b=(K[i+1][j]-v)/(K[i+1][0]-k[0]);return a*b<=0&&j===3?0:(a*(K[i+1][0]-k[0])+b*(k[0]-K[i-1][0]))/(K[i+1][0]-K[i-1][0])})():0));
function shot(t){let i=0;while(i<K.length-2&&K[i+1][0]<=t)i++;const a=K[i],b=K[i+1],h=b[0]-a[0],u=(t-a[0])/h,u2=u*u,u3=u2*u;
 return a.map((v,j)=>(2*u3-3*u2+1)*v+(u3-2*u2+u)*h*slope[i][j]+(-2*u3+3*u2)*b[j]+(u3-u2)*h*slope[i+1][j])}

// ---------- Подписи
const TEXT=[[.25,1.35,'Отсечной кран с реечным приводом','кран открыт, среда идёт'],[1.5,3.2,'Рентген','обвязку снимаем, внутри видно ход среды'],[3.45,5.3,'Разрез','проход шара открыт'],[5.6,7.3,'Шестерня и рейки','пружины поворачивают вал, кран закрывается'],
 [7.6,10.35,'Разборка',''],[10.5,12.6,'Сборка',''],[12.75,14.05,'Подключение','трубки, кабели, воздух']];
function type(t){
 C.textBaseline='alphabetic';C.textAlign='left';const u=H/1080*(W<H?1.25:1),x=84*u;let y=H-104*u;
 for(const [a,b,head,sub] of TEXT){const k=soft(t,a,a+.28)*(1-soft(t,b-.22,b));if(k<=0)continue;C.globalAlpha=k;const dx=x+(1-k)*-18*u;
  C.fillStyle='#fff';C.font='600 '+54*u+'px Inter,sans-serif';C.fillText(head,dx,sub?y:y+30*u);if(sub){C.fillStyle='#a9cfe6';C.font='400 '+29*u+'px Inter,sans-serif';C.fillText(sub,dx,y+46*u)}}
 const k=soft(t,14.15,14.6);if(k>0){C.globalAlpha=k;C.fillStyle='#fff';C.font='650 '+66*u+'px Inter,sans-serif';C.fillText('C&I Simulator',x,y);C.fillStyle='#a9cfe6';C.font='400 '+27*u+'px Inter,sans-serif';C.fillText('Учебная модель. Не заменяет РЭ производителя.',x,y+46*u)}
 C.globalAlpha=1;
}

// ---------- Кадр
const bloom=document.createElement('canvas');bloom.width=W/4|0;bloom.height=H/4|0;const bc=bloom.getContext('2d');
const v=new T.Vector3(),CUT=MachineKit.CUTS[0];let now=-1/FPS,seen=null;
function setCut(w){for(const p of CUT.planes)p.setComponents(0,0,-1,w);for(const u of CUT.uniforms)u.value.set(0,0,-1,w);cutW.value=w>9?1e5:w}
function pose(t,dt){
 const f=state(t);
 s.x=f.x;s.p=4.5*f.air;s.t=t;s.o=f.r;esd.move(s,{...EsdBench.observe(s),fraction:f.x},0,dt);
 for(const id in S){D.time[id]=part(id,t);const q=D.by(id);if(q)D.tell(q);if(TRIM.includes(id)&&id!=='nuts')D.time[id]===1?D.gone.add(id):D.gone.delete(id)}
 // Рейки выходят из зацепления и докручивают шестерню.
 const p=part('pistonL',t),out=330*(p*p*(3-2*p));B.shaft.rotation.y-=Math.min(out,170)/60;
 f.gear=-B.shaft.rotation.y;f.racks=out;return f;
}
function look(t,f){
 // Рентген: волна слева направо; снизу вверх корпус возвращается сначала на кране, потом на приводе. В конце стеклом остаётся кран.
 let e=0;const P=scan.value;
 if(t<3.0){const x=mix(-1.15,1.25,soft(t,1.3,2.75));P.set(-1,0,0,x);e=t>1.3&&t<2.75?1:0}
 else if(t<8.6){const y=mix(-.5,.262,soft(t,3.1,4.05))+soft(t,7.3,8.15)*.9;P.set(0,1,0,-y);e=(t>3.1&&t<4.05||t>7.3&&t<8.15)?.5:0}
 else{const x=mix(-1.15,1.25,soft(t,13.85,14.7)),lim=.262;P.set(-1,0,0,t<13.85?-9:x);e=t>13.85&&t<14.7?1:0;low.value=t<13.85?1e3:lim}
 edge.value=e;
 // Разрез: плоскость идёт спереди к оси и обратно.
 const c=t<3||t>8.3?1e5:t<6?mix(.36,.002,soft(t,3.0,4.0)):mix(.002,.36,soft(t,7.35,8.25));setCut(c);const fade=soft(t,3.96,4.3)*(1-soft(t,7.05,7.36));for(const [front,face] of faces){const m=face.material,see=fade<1;front.visible=c>.0022;face.visible=!front.visible&&fade>0;m.opacity=fade;if(m.transparent!==see){m.transparent=see;m.needsUpdate=true}}names.visible=t<2||t>8.25&&t<14.1;
 const wet=soft(t,3.75,4.3)*(1-soft(t,7.1,7.36));B.pool.visible=c<.05&&wet>0;B.pool.material.uniforms.side.value.multiplyScalar(wet);const open=soft(t,1.9,2.6)*(1-soft(t,7.2,7.6))+soft(t,14.0,14.5);
 for(const g of root.userData.ghosts){g.visible=open>.01&&(!g.isInstancedMesh||g.userData.on);g.material.userData.o??=g.material.opacity;g.material.opacity=g.material.userData.o*open}
 const x=t<8.2?soft(t,1.3,2.6)*(1-soft(t,7.3,8.1)):soft(t,13.85,14.7)*.6;sun.shadow.intensity=1-x*.85;
 const [,az,el,d,X,Y,Z]=shot(t),R=d*wide;camera.position.set(X+R*Math.sin(az)*Math.cos(el),Y+R*Math.sin(el),Z+R*Math.cos(az)*Math.cos(el));camera.lookAt(X,Y,Z);
 lamp.intensity=.5+1.5*soft(t,5.2,5.9)*(1-soft(t,7.1,7.8));lamp.position.copy(camera.position).add(v.set(-.5,.5,.2));lamp.target.position.set(X,Y,Z);
 // Лёгкий крен на виражах.
 const w=(shot(t+.05)[1]-shot(t-.05)[1])/.1;camera.rotateZ(clamp(-w*.035,-.07,.07));
 glassK.value=clamp(R/1.5,.42,1);
 f.gearDist=camera.position.distanceTo(v.set(0,.47,0));f.ballDist=camera.position.distanceTo(v.set(0,0,0));f.turn=w;f.cam=camera.position.toArray();
}
const low={value:1e3};
// Предел высоты для финального рентгена: стеклом становится только кран.
for(const m of shells){const old=m.userData.extraShader;m.userData.extraShader=sh=>{old(sh);sh.uniforms.uLow=low;sh.fragmentShader=sh.fragmentShader.replace(GLSL,GLSL+'uniform float uLow;').replace('if(sd>0.)discard;','if(vLabW.y>uLow||vLabW.z>.155&&vLabW.y>.085&&uLow<9.)sd=-1.;if(sd>0.)discard;')}}
// Копии материалов (литая надпись на крышке) свой шейдер теряют: рентген добавляем отдельно.
for(const m of shells)if(!m.userData.capColor?.isColor){const add=m.userData.extraShader;m.customProgramCacheKey=()=>'filmCopy';m.onBeforeCompile=sh=>{
 sh.vertexShader='varying vec3 vLabW;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vLabW=(modelMatrix*vec4(transformed,1.)).xyz;');sh.fragmentShader='varying vec3 vLabW;\n'+sh.fragmentShader;add(sh)}}
glass.uniforms.uLow=low;glass.fragmentShader=glass.fragmentShader.replace(GLSL,GLSL+'uniform float uLow;').replace('if(sd<=0.','if(vW.y>uLow||vW.z>.155&&vW.y>.085&&uLow<9.||sd<=0.');
B.pool={visible:false};root.traverse(m=>{if(m.material?.uniforms?.side)B.pool=m});
// Корпус целиком за волной рентгена или целиком срезан: лишнюю копию не рисуем, кадр от этого не меняется.
const ball=new T.Sphere();
function cull(){
 scene.updateMatrixWorld();const P=scan.value,part=low.value<9;
 esd.covers.forEach(([m],i)=>{const g=m.geometry;if(!g.boundingSphere)g.computeBoundingSphere();ball.copy(g.boundingSphere).applyMatrix4(m.matrixWorld);
  const d=P.x*ball.center.x+P.y*ball.center.y+P.z*ball.center.z+P.w,r=ball.radius+.002,gone=ball.center.z-r>cutW.value;
  m.layers.mask=gone||!part&&d-r>0?0:1;twins[i].layers.mask=gone||d+r<=0?0:1});
}
function draw(t){
 cull();renderer.render(scene,camera);C.globalCompositeOperation='source-over';C.filter='none';C.drawImage(canvas,0,0,W,H);
 // Свечение ярких мест.
 bc.filter='brightness(.72) contrast(2.3) blur(5px)';bc.drawImage(out,0,0,bloom.width,bloom.height);C.globalCompositeOperation='lighter';C.globalAlpha=.34;C.imageSmoothingQuality='high';C.drawImage(bloom,0,0,W,H);C.globalAlpha=1;C.globalCompositeOperation='source-over';
 const g=C.createRadialGradient(W/2,H/2,Math.min(W,H)*.45,W/2,H/2,Math.hypot(W,H)*.56);g.addColorStop(0,'rgba(2,6,12,0)');g.addColorStop(1,'rgba(2,6,12,.62)');C.fillStyle=g;C.fillRect(0,0,W,H);
 const b=C.createLinearGradient(0,H*.7,0,H);b.addColorStop(0,'rgba(2,6,12,0)');b.addColorStop(1,'rgba(2,6,12,.55)');C.fillStyle=b;C.fillRect(0,H*.7,W,H*.3);
 type(t);
 const k=1-soft(t,0,.35);if(k>0){C.fillStyle='rgba(3,8,15,'+k+')';C.fillRect(0,0,W,H)}
}
window.film={frames:Math.round(DUR*FPS),fps:FPS,S,
 /** Прогнать модель до кадра i без рисования: метки потока накапливают фазу. */
 seek(i){const n=i/FPS;let f;while(now<n-1e-6){now+=1/FPS;f=pose(now,1/FPS)}return seen=f||seen},
 frame(i){const t=i/FPS,f=film.seek(i);look(t,f);draw(t);return out.toDataURL('image/jpeg',.96)},
 track(){const l=[];for(let i=0;i<film.frames;i++){const t=i/FPS,f=film.seek(i);look(t,f);l.push([t,f.x,f.gear,f.gearDist,f.ballDist,f.turn,shot(t)[3],f.air])}return {fps:FPS,steps:S,trim:TRIM,rows:l}}};
document.fonts.load('600 40px Inter').finally(()=>window.ready=true);
})();
