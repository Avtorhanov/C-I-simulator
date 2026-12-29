/*
 * Блоки концевых выключателей, мм, Y вверх, y = 0 — опорная плоскость корпуса, вал по оси Y; масштаб .001 м.
 * by2m11 — РЭ I.BY.25.1, разд. 8: 147 × 134, корпус с куполом 113, вал Ø9,5 с хвостовиком Ø5, выступ 28, лапы 30 × 80 / 130, вводы 3/4″ NPT;
 *   состав — рисунок «Устройство», разд. 6 и 10: клеммник на 8, два выключателя один над другим, кулачки красный и жёлтый, силиконовые кольца.
 * lsb3060 — LSB-3000, мануал с. 4 (вид без крышки) и 12 (габариты): 134 × 134, высота 132, купол 61 × 36, ось вводов 25, крепление 4 × M6 на Ø50;
 *   спереди (+z) шильд, вводы, клеммник и заземление, сзади (−z) датчики. Датчик M12 × 34 мм, шаг клемм 8,2 мм по рисунку.
 *   Облик корпуса, датчиков с гайками и пластинами, кулачков, клеммника и вала — по фотографиям вскрытого блока.
 * Условно: толщины стенок, внутренние размеры, высоты датчиков, форма флажков, разводка проводов, кронштейн и муфта.
 * Разрез: плоскость через ось вала, передняя половина корпуса снята, начинка целая.
 * Одна геометрия на стенд блока и на сборки 10-XZV-103 и 10-FV-104 (core/komoto/view3d.js).
 *   dir −1 — привод открывает по часовой стрелке, если смотреть сверху; bracket — свой кронштейн; second — второй ввод у LSB занят кабелем;
 *   sensors — 2 (LSB-3060-I7AE2NN) или 3 (исполнение комплекса 10-XZV-103).
 */
function switchboxBody(parent,id,{dir=1,bracket=true,second=false,sensors=2,scale=.001}={}){
 const T=THREE,{GEO:G,MAT:M}=MachineKit,pi=Math.PI,rad=pi/180,v0=[0,0,0];
 // Корпусные детали режутся плоскостью, начинка остаётся целой.
 const whole=m=>{m.clippingPlanes=null;m.side=T.FrontSide;return m};
 const steel=M.stainless({roughness:.42}),rubber=M.satin({color:0xb8321f,cap:0xd2503a}),black=M.plastic({color:0x15191e,cap:0x4a5866}),hose=M.rubber({cap:0x3b4650}),
  glass=M.glass({transmission:0,color:0xdcecf5,opacity:.17,depthWrite:false,roughness:.08}),
  inSteel=whole(M.aluminium({color:[.74,.76,.78],roughness:.46})),inBlack=whole(M.plastic({color:0x171b20})),inGrey=whole(M.steelDark({})),inRed=whole(M.satin({color:0xc4261d})),inYellow=whole(M.satin({color:0xe9a912})),inRubber=whole(M.satin({color:0xb8321f})),inWhite=whole(M.satin({color:0xf0efe9})),grey=whole(M.aluminium({roughness:.5}));
 // Детали из конструктора плат без текстолита: клеммник и провода.
 function loose(fill){const b=MachineKit.board({w:1,h:1,px:1,traces:0});fill(b);const g=b.build(),p=g.children[0];g.remove(p);p.geometry.dispose();return g}
 // Плоский контур в плане (x, z), выдавленный вверх от y0 на высоту h.
 const plan=(shape,y0,h,bevel=0,arc=48)=>new T.ExtrudeGeometry(shape,{depth:h-2*bevel,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelOffset:-bevel,bevelSegments:arc>40?2:1,curveSegments:arc}).rotateX(pi/2).translate(0,y0+h-bevel,0);
 const circle=(x,y,r)=>{const p=new T.Path();p.absarc(x,y,r,0,2*pi,true);return p};
 const poly=pts=>{const s=new T.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s};
 function picture(w,h,k,draw){const c=document.createElement('canvas');c.width=w*k;c.height=h*k;const g=c.getContext('2d');g.scale(k,k);draw(g);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
 function plateMap(w,h,rows,ink,paper){return picture(w,h,12,g=>{
  g.fillStyle=paper;g.fillRect(0,0,w,h);g.strokeStyle=ink;g.lineWidth=.35;g.strokeRect(1,1,w-2,h-2);g.fillStyle=ink;g.textBaseline='middle';
  rows.forEach(([text,size,bold],i)=>{g.font=(bold?700:500)+' '+size+'px Arial,sans-serif';g.textAlign='center';g.fillText(text,w/2,(i+.7)*h/(rows.length+.4),w-6)})})}
 // Барабан индикатора: четыре сектора, надписи по окружности и сверху.
 function drum(r0,r1,h,open,names){
  const shut='#c62a20',side=picture(400,64,2.5,g=>{for(let i=0;i<4;i++){const o=i%2;g.fillStyle=o?open:shut;g.fillRect(i*100,0,100,64);g.fillStyle=o&&open==='#f0bd1b'?'#17191c':'#fff';g.font='700 19px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(names[o],i*100+50,34,92)}}),
   top=picture(64,64,8,g=>{for(let i=0;i<4;i++){g.fillStyle=i%2?open:shut;g.beginPath();g.moveTo(32,32);g.arc(32,32,32,(i-.5)*pi/2,(i+.5)*pi/2);g.fill()}});
  // Середина сектора и сверху, и сбоку смотрит вдоль x и z: в окнах виден один цвет и одна надпись.
  const o=new T.Mesh(new T.CylinderGeometry(r1,r0,h,96,1,false,-pi/4),[new T.MeshStandardMaterial({map:side,roughness:.5}),new T.MeshStandardMaterial({map:top,roughness:.5}),inBlack]);
  return o;
 }
 // Кулачок по той же формуле радиуса, что и в модели.
 function cam(id,k,h,mat){
  const s={id,camC:0,camO:0,camP:0},sh=new T.Shape(),n=180;
  for(let i=0;i<=n;i++){const a=i*2*pi/n,r=SwitchBox.radius(s,k,-dir*a/rad);i?sh.lineTo(r*Math.cos(a),-r*Math.sin(a)):sh.moveTo(r,0)}
  sh.holes.push(circle(0,0,4.8));
  return new T.Mesh(plan(sh,-h/2,h),mat);
 }
 // Мелочь одной детали сливается по материалам: на телефоне меньше вызовов отрисовки.
 function fuse(g){
  const sets=new Map(),m4=new T.Matrix4();g.updateMatrixWorld(true);const inv=g.matrixWorld.clone().invert();
  g.traverse(m=>{if(m.isMesh&&!Array.isArray(m.material)&&!m.material.map&&!m.material.transparent)sets.set(m.material,[...(sets.get(m.material)||[]),m])});
  for(const [mat,list] of sets){
   if(list.length<2)continue;
   const P=[],N=[],U=[],I=[];let v=0;
   for(const m of list){
    const q=m.geometry.clone().applyMatrix4(m4.multiplyMatrices(inv,m.matrixWorld)),a=q.attributes,k=a.position.count;
    for(let i=0;i<k*3;i++){P.push(a.position.array[i]);N.push(a.normal.array[i])}for(let i=0;i<k*2;i++)U.push(a.uv.array[i]);
    if(q.index)for(let i=0;i<q.index.count;i++)I.push(v+q.index.getX(i));else for(let i=0;i<k;i++)I.push(v+i);
    v+=k;q.dispose();m.geometry.dispose();m.removeFromParent();
   }
   const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(P,3));o.setAttribute('normal',new T.Float32BufferAttribute(N,3));o.setAttribute('uv',new T.Float32BufferAttribute(U,2));o.setIndex(I);
   g.add(new T.Mesh(o,mat));
  }
  for(const c of [...g.children])if(!c.isMesh&&!c.children.length)c.removeFromParent();
  return g;
 }
 const lsb=id==='lsb3060',body=new T.Group();body.scale.setScalar(scale);parent.add(body);
  const parts=[],labels=[],live={levers:[],cams:[]};
  const paint=M.paint({color:lsb?0x14181d:0x174a96,roughness:lsb?.5:.36,clearcoat:lsb?.25:.6});
  // fuse — слить мелочь. move — смещение разноса, lid — деталь уходит вместе с крышкой, spin — вращается: 'shaft' | 'disc' | 'drive'.
  function part(name,move,list,o={}){
   const g=new T.Group();g.name=name;for(const m of list)g.add(m);if(o.fuse)fuse(g);body.add(g);const p={name,obj:g,move,...o};parts.push(p);return g;
  }
  const mesh=(mat,geo,p=v0,r=v0)=>{const m=new T.Mesh(geo,mat);m.position.set(...p);m.rotation.set(...r);return m};
  const X=[0,0,-pi/2];
  // Высоты: опорный прилив, разъём, купол крышки, окно индикатора.
  const H=lsb?{boss:5,split:62,hi:66,win:95,top:132}:{boss:8,split:49.5,lo:43,hi:56,dome:79,win:92,top:113};
  const R=lsb?59.5:61,cave=53,ears=lsb?[[49.5,49.5],[-49.5,49.5],[-49.5,-49.5],[49.5,-49.5]]:[[52,47],[-52,47],[-52,-47],[52,-47]];
  const lidMove=[150,lsb?28:36,0],topMove=[150,50,0],drumMove=[150,lsb?72:78,0],capMove=[150,lsb?112:114,0],shaftMove=[-116,lsb?78:70,0],guts=[0,lsb?96:80,0],foot=[0,-44,0],drive=[0,-74,0];

  // ---------- Крепёж: начало координат на оси винта, поэтому каждый можно крутить на месте
  const dark=whole(M.plastic({color:0x0b0d10,roughness:.8})),slit=M.plastic({color:0x0b0d10,roughness:.8,cap:0x2a323b}); // slit — на корпусных деталях, режется вместе с ними
  // Винт с крестовым шлицем: опорная плоскость головки y = 0.
  function screw(p,{r=3.1,h=2.2,shank=1.7,len=9,mat=inSteel,axis=null}={}){
   const g=new T.Group(),mark=mat===steel?slit:dark;
   g.add(mesh(mat,G.lathe([[0,-len],[shank-.4,-len],[shank,-len+.6],[shank,0],[r*1.25,0],[r*1.25,.5],[r,.5],[r,h*.55],[r*.82,h*.9],[r*.45,h],[0,h]],16,{crease:40})),mesh(mark,new T.BoxGeometry(r*1.05,.5,r*.24),[0,h-.12,0]),mesh(mark,new T.BoxGeometry(r*.24,.5,r*1.05),[0,h-.12,0]));
   fuse(g);g.position.set(...p);if(axis)g.rotation.set(...axis);return g;
  }
  // Невыпадающий болт крышки с внутренним шестигранником: резьба только на конце.
  function bolt([x,y,z]){
   const th=[];for(let i=0;i<7;i++)th.push([2.9,-19.5+i],[2.4,-19+i]);
   const g=new T.Group();g.add(mesh(steel,G.lathe([[0,-20],[2.3,-20],...th,[2.4,0],[5,0],[5,5.4],[4.4,6],[2.7,6],[2.7,3],[0,3]],24)),mesh(slit,new T.CylinderGeometry(2.69,2.69,.6,6),[0,3.1,0]));g.position.set(x,y,z);return g;
  }
  const bolts=y=>ears.map(([x,z])=>bolt([x,y,z]));
  // Ввод: гайка, корпус, металлорукав.
  function gland(d,y,z,x){
   const at=k=>[d*(x+k),y,z];
   const h=[];for(let i=0;i<9;i++)h.push([8.4,24+i*4.2],[9.8,25.4+i*4.2],[9.8,26.6+i*4.2],[8.4,28+i*4.2]);
   return [mesh(steel,G.disc(13.6,5,.8,6),at(2.6),X),mesh(steel,G.disc(15,17,1.2,6),at(13.6),X),mesh(hose,G.lathe([[0,20],...h,[0,h.at(-1)[1]]],36),[d*x,y,z],[0,0,-d*pi/2])];
  }
  const screwsOf={},term={},L=(text,p,part,right,modes)=>labels.push({text,p,part,right,modes});
  if(lsb)buildLsb();else buildBy();

  // ---------- LSB-3060
  function buildLsb(){
   const three=sensors===3,S0=SwitchBox.CAM.lsb3060.lobe+SwitchBox.GAP,floor=11,pitch=8.2,tz=27,ty=50; // торец датчика от оси вала; дно чаши; клеммник
   const mach=M.aluminium({color:[.56,.57,.58],metalness:.72,roughness:.42}),bare=whole(M.stainless({color:[.6,.59,.57],metalness:.78,roughness:.36})),pin=whole(M.stainless({color:[.62,.62,.62],metalness:.75,roughness:.34})),
    choc=whole(M.satin({color:0xdde0da,roughness:.42})),zinc=whole(M.steel({color:[.7,.74,.78],roughness:.34})),shine=whole(M.plastic({color:0x0c0e11,roughness:.18})),pvc=whole(M.satin({color:0x1a2fa8,roughness:.38}));
   // Контур фланца: оболочка круга 134 мм и четырёх углов под болты; reach(θ) — расстояние до неё от оси.
   const hull=(()=>{
    const P=[];for(let i=0;i<72;i++){const a=i*5*rad;P.push([67*Math.cos(a),67*Math.sin(a)]);for(const [x,z] of ears)P.push([x+8*Math.cos(a),z+8*Math.sin(a)])}
    P.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const half=l=>{const o=[];for(const p of l){while(o.length>1){const [a,b]=o.slice(-2);if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>0)break;o.pop()}o.push(p)}return o.slice(0,-1)};
    return [...half(P),...half([...P].reverse())];
   })();
   const reach=a=>{const c=Math.cos(a),q=Math.sin(a);for(let i=0;i<hull.length;i++){const [x,y]=hull[i],[u,v]=hull[(i+1)%hull.length],k=c*(v-y)-q*(u-x);if(Math.abs(k)<1e-9)continue;const t=(x*(v-y)-y*(u-x))/k,w=(x*q-y*c)/k;if(t>0&&w>=-1e-6&&w<=1+1e-6)return t}return 67};
   function flange(y0,h,bore,{bevel=.8,inset=0,cut}={}){
    const s=new T.Shape(),n=144;for(let i=0;i<n;i++){const a=i*2*pi/n;let r=reach(a)-inset;if(cut)r=cut(a,r);i?s.lineTo(r*Math.cos(a),r*Math.sin(a)):s.moveTo(r,0)}
    s.closePath();s.holes.push(circle(0,0,bore));
    return new T.ExtrudeGeometry(s,{depth:h-2*bevel,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelOffset:-bevel,bevelSegments:1,curveSegments:40}).rotateX(pi/2).translate(0,y0+h-bevel,0);
   }
   // Ниша под головку болта: выемка радиуса 9,5 мм, открытая наружу.
   const pocket=(a,r)=>{for(const [x,z] of ears){const e=a-Math.atan2(z,x),d=Math.hypot(x,z),q=d*Math.sin(e);if(Math.cos(e)>0&&Math.abs(q)<9.5)r=Math.min(r,d*Math.cos(e)-Math.sqrt(90.25-q*q))}return r};

   // ---------- Корпус: чёрная литая чаша, проточенные пояс и плоскость разъёма
   const shell=[mesh(paint,G.lathe([[7.2,0],[36,0],[36,H.boss],[R-5,H.boss],[R-1.4,H.boss+1.4],[R,H.boss+5],[R,57],[58,57],[58,46],[cave,46],[cave,floor+6],[cave-1.8,floor+1.8],[cave-6,floor],[17,floor],[15,floor+1.6],[13,floor+7],[12,floor+8],[7.2,floor+8]],64)),
    mesh(mach,G.lathe([[cave,46],[58,46],[58,61.75],[56.4,61.75],[56.4,48],[55.8,47.4],[cave,47.2]],72)),mesh(paint,flange(55,6.1,58)),mesh(mach,flange(61.1,.65,56.4,{bevel:0,inset:.5}))];
   // Приливы под болтами и пазы под отвёртку на фланце.
   for(const [x,z] of ears){const a=Math.atan2(-z,x);shell.push(mesh(paint,G.lathe([[0,38],[4,38],[7.4,43],[7.4,56],[0,56]],20),[x,0,z]),mesh(paint,new T.BoxGeometry(9,12,12),[Math.cos(a)*61,49.5,-Math.sin(a)*61],[0,a,0]))}
   for(const a of [.42,2.72,3.56,5.86]){const q=reach(-a)-1.5;shell.push(mesh(slit,new T.BoxGeometry(2.4,1.3,8),[Math.cos(a)*q,61.2,-Math.sin(a)*q],[0,a,0]))}
   {const s=new T.Shape(),q=8*rad,r=R-1.5;s.moveTo(-60,67);s.lineTo(60,67);s.quadraticCurveTo(62,67,62,65);s.lineTo(62,r*Math.sin(q));s.lineTo(r*Math.cos(q),r*Math.sin(q));s.absarc(0,0,r,q,pi-q,false);s.lineTo(-62,r*Math.sin(q));s.lineTo(-62,65);s.quadraticCurveTo(-62,67,-60,67);
    s.holes.push(circle(0,0,cave+1));shell.push(mesh(paint,plan(s,H.boss+2,49,1.2,24)))}
   const ports=[[1,41],[-1,41],...(three?[[-1,0]]:[])];
   for(const [d,z] of ports){
    shell.push(mesh(paint,G.lathe([[10,-9],[17,-9],[17,4],[15.8,5.2],[10,5.2]],48),[d*62,25,z],[0,0,-d*pi/2]));
    // Резьбовое отверстие ввода изнутри.
    const t=[],x0=z?29:51;for(let i=0;i<9;i++)t.push([9.4,x0+1.5+i*1.5],[10,x0+2.25+i*1.5]);
    shell.push(mesh(paint,G.lathe([[11.6,x0],[11.6,x0+17],[10,x0+17],...t.reverse(),[9.4,x0]],28),[0,25,z],[0,0,-d*pi/2]));
   }
   for(const d of three?[1]:[1,-1])shell.push(screw([d*62.2,45,41],{mat:steel,r:3,axis:[0,0,-d*pi/2],len:4}));
   for(let i=0;i<4;i++){const a=pi/4+i*pi/2;shell.push(mesh(slit,G.disc(2.6,.2,0,16),[Math.cos(a)*25,-.02,Math.sin(a)*25]))}
   // Дно: метки толкателей, круглая метка литья, бобышки, полуколонны у стенки.
   const ring=(x,z,r,t=.32)=>mesh(paint,new T.TorusGeometry(r,t,5,28),[x,floor+.05,z],[pi/2,0,0]);
   for(const [x,z] of [[14,-43],[-1,-27],[-20,-42],[37,-6],[-38,-9]])shell.push(ring(x,z,4.6));
   const wx=-3,wz=-41.5;shell.push(ring(wx,wz,5.6,.35),ring(wx,wz,3,.3));for(let i=0;i<12;i++){const a=i*pi/6;shell.push(mesh(paint,new T.BoxGeometry(2.6,.6,.4),[wx+Math.cos(a)*4.3,floor+.1,wz-Math.sin(a)*4.3],[0,a,0]))}
   const post=(x,z,h=6,r=4.4)=>mesh(paint,G.lathe([[0,floor-1],[r+.9,floor-1],[r,floor+h-.6],[r-.6,floor+h],[0,floor+h]],16,{crease:50}),[x,0,z]);
   for(const [x,z] of [[17,16],[-17,15],[-39,8],[40,7]])shell.push(post(x,z,9));
   for(const [x,z] of [[22,-9],[-22,-9],[-13,-31]])shell.push(post(x,z,6,3.8),mesh(mach,G.disc(3.3,.5,.15,24,1.1),[x,floor+6.1,z]));
   for(let i=0;i<4;i++){const a=pi/4+i*pi/2;shell.push(mesh(paint,G.disc(5.4,27,1.2,20),[Math.cos(a)*51,floor+12,Math.sin(a)*51]))}
   for(const d of [-1,1])shell.push(mesh(paint,G.rbox(9,20,22,3,2),[d*49,floor+9,16]),post(d*24.7,26,5.2,4.8));
   shell.push(post(0,46,5,4));

   // ---------- Шильд: четыре заклёпки, поля по образцу; без логотипов и номеров
   const pw=98,ph=41,py=33.5,plate=picture(pw,ph,14,g=>{
    const bg=g.createLinearGradient(0,0,pw,ph);bg.addColorStop(0,'#c9cbcc');bg.addColorStop(.5,'#b2b5b7');bg.addColorStop(1,'#c4c6c7');g.fillStyle=bg;g.fillRect(0,0,pw,ph);
    g.globalAlpha=.09;for(let i=0;i<260;i++){g.fillStyle=i%2?'#fff':'#333';g.fillRect(0,(i*.618%1)*ph,pw,.07)}g.globalAlpha=1;
    const ink='#15181b',n=5.5,m=2.2;g.strokeStyle=ink;g.lineWidth=.22;g.beginPath();
    [[m+n,m],[pw-m-n,m],[pw-m-n+.8,m+n-.8],[pw-m,m+n],[pw-m,ph-m-n],[pw-m-n+.8,ph-m-n+.8],[pw-m-n,ph-m],[m+n,ph-m],[m+n-.8,ph-m-n+.8],[m,ph-m-n],[m,m+n],[m+n-.8,m+n-.8]].forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.stroke();
    const line=(a,b,c,d)=>{g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()};line(m,m+5.6,pw-m,m+5.6);line(48,m+5.6,48,ph-m);line(48,18.4,pw-m,18.4);line(48,30.2,pw-m,30.2);
    const say=(t,x,y,z=2,w=500,c=ink,al='left',max=50)=>{g.fillStyle=c;g.font=w+' '+z+'px Arial,sans-serif';g.textAlign=al;g.textBaseline='alphabetic';g.fillText(t,x,y,max)};
    say('БЛОК КОНЦЕВЫХ ВЫКЛЮЧАТЕЛЕЙ',pw/2,6.3,3.4,800,ink,'center',66);
    const row=(y,a,b)=>{say(a,4.4,y,1.9);const x=4.4+g.measureText(a).width+.9;say(b,x,y,2.3,600,'#5d3f1a','left',47-x)};
    row(11.6,'Номер модели:','LSB-3060-I7AE'+sensors+'NN');row(14.8,'Датчики:',sensors+' × NJ4-12GK-SN');row(18.8,'Номинальное напряжение:','8,2 В');row(22,'Расстояние срабатывания:','4 мм');
    row(29.4,'Электрические соединения:','M20 × 1,5');row(32.6,'Рабочая температура:','−50…+80 °C');row(35.8,'Серийный номер:','учебная модель');
    g.strokeRect(50,9.6,7,7);say('Ex',53.5,14.7,4.6,700,ink,'center',6);say('1Ex d IIC T6…T4 Gb X',59.2,12.6,2.7,600,ink,'left',34);say('IP67',59.2,16.2,2.4);
    say('ПРЕДУПРЕЖДЕНИЕ',71.5,21.6,2.4,700,ink,'center',42);say('1. Возможно накопление статического заряда.',50,24.4,1.75,500,ink,'left',44);say('2. Не открывать при наличии взрывоопасного газа.',50,26.8,1.75,500,ink,'left',44);say('3. См. инструкцию.',50,29.2,1.75);
    say('Модель тренажёра',71.5,34,2.3,600,ink,'center',42);say('не заменяет РЭ производителя',71.5,37,1.9,500,ink,'center',42);
   });

   // ---------- Датчики: торец смотрит на вал, две гайки с насечкой зажимают пластину
   const phi=[35*rad,145*rad,90*rad],level=three?[28,40,52]:[31,43],cos=phi.map(Math.cos),sin=phi.map(Math.sin);
   const toothed=(r,n,h,bore)=>{const s=new T.Shape();for(let i=0;i<2*n;i++){const a=i*pi/n,q=i%2?r:r-.55;i?s.lineTo(q*Math.cos(a),q*Math.sin(a)):s.moveTo(q,0)}s.closePath();s.holes.push(circle(0,0,bore));return new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:14}).rotateX(-pi/2)};
   // Точка в осях датчика k: s — вдоль оси от торца, t — поперёк.
   const spot=(k,s,t,y)=>[(S0+s)*cos[k]+t*sin[k],y,-(S0+s)*sin[k]+t*cos[k]];
   const fy=18.4,half=three?13:16.5,slot=three?9.4:12.2,thread=(a,n)=>{const l=[];for(let i=0;i<n;i++)l.push([6,a+i],[5.45,a+i+.5]);return l};
   for(let k=0;k<sensors;k++)for(const t of [-slot,slot]){const p=spot(k,29.4,t,0);shell.push(post(p[0],p[2],fy-1.5-floor,4.6))}
   part('Корпус',v0,shell,{fuse:true});
   part('Шильд',[0,0,34],[mesh(new T.MeshStandardMaterial({map:plate,roughness:.42,metalness:.35}),new T.PlaneGeometry(pw,ph),[0,py,67.75]),mesh(steel,new T.BoxGeometry(pw,ph,.6),[0,py,67.4]),
    ...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>mesh(steel,G.lathe([[0,0],[2,0],[1.85,.7],[1.2,1.4],[0,1.7]],16,{crease:60}),[a*(pw/2-3.2),py+b*(ph/2-3.2),67.7],[pi/2,0,0]))],{whole:true,fuse:true});

   // ---------- Вводы: на стенде кабель слева, справа заглушка; на комплексе кабель справа
   const plug=(d,z)=>[mesh(steel,G.disc(13.4,2.6,.5,36),[d*68.4,25,z],X),mesh(steel,G.lathe([[0,0],[13.6,0],[13.6,15],[12,17],[0,17]],6,{phi0:pi/6}),[d*69.6,25,z],[0,0,-d*pi/2]),mesh(steel,G.disc(9.8,10,.6,24),[d*62.5,25,z],X)];
   const side=three?1:-1;
   part('Кабельный ввод',[side*46,0,0],gland(side,25,41,67),{fuse:true});
   if(second)part('Второй кабельный ввод',[-side*46,0,0],gland(-side,25,41,67),{fuse:true});else part('Заглушка',[-side*40,0,0],plug(-side,41),{fuse:true});
   if(three)part('Заглушка третьего ввода',[-34,0,-18],plug(-1,0),{fuse:true});

   // ---------- Крышка: ниши под болты, купол, четыре группы рёбер, площадка с резьбовыми бобышками
   const y0=H.split+.25,dome=[[5.2,90],[5.2,95.6],[8.6,95.6],[9.6,94.6],[10.6,93.6],[25.4,93.6],[26.4,94.9],[37,94.9],[39.4,94],[45,91],[52.6,85.6],[56.6,80],[57.8,74],[57.8,66],[52,66],[52,75],[48,82.6],[37,89.6],[11,89.6],[10.4,87],[5.2,87]],
    lid=[mesh(paint,flange(y0,3.8,52)),mesh(paint,flange(H.hi,4.2,52,{cut:pocket,inset:.6})),mesh(paint,G.lathe(dome,72)),mesh(mach,G.lathe([[52,50],[55.3,50],[56.1,50.8],[56.1,54.6],[55,54.9],[55,57.2],[56.1,57.5],[56.1,y0+.1],[52,y0+.1]],72))];
   const rib=poly([[39,94.2],[41,94.4],[46,92.2],[53.6,86.8],[57.9,80.8],[59.1,74],[59.1,70.6],[56,70.6],[55,79],[51.4,84],[44.4,89.6],[39,92.4]]);
   for(let q=0;q<4;q++)for(let i=0;i<4;i++)lid.push(mesh(paint,new T.ExtrudeGeometry(rib,{depth:2,bevelEnabled:true,bevelSize:.4,bevelThickness:.4,bevelOffset:-.4,bevelSegments:1}).translate(0,0,(i-1.5)*6.4-1),v0,[0,q*pi/2,0]));
   for(let i=0;i<4;i++){const a=pi/4+i*pi/2,c=[Math.cos(a)*33,Math.sin(a)*33];lid.push(mesh(paint,G.lathe([[1.6,86],[7.4,86],[7,94.2],[6.2,95],[1.6,95]],24),[c[0],0,c[1]]),mesh(slit,new T.CylinderGeometry(1.62,1.62,.2,16),[c[0],91,c[1]]))}
   part('Крышка',lidMove,lid,{lid:1,fuse:true});
   part('Уплотнение разъёма',lidMove,[mesh(M.rubber({cap:0x3b4650}),new T.TorusGeometry(55.4,1.05,8,72),[0,56.05,0],[pi/2,0,0])],{lid:1});
   screwsOf.lid=bolts(H.hi);part('Винты крышки',[lidMove[0],lidMove[1]+34,0],screwsOf.lid,{lid:1});

   // ---------- Валы: нижний с прорезями-коронкой; верхний стоит в крышке на стопорном кольце и входит в прорези
   const crown=[0,1,2,3].map(i=>{const h=new T.Shape(),a=i*pi/2+.3,b=(i+1)*pi/2-.3;h.absarc(0,0,5.2,a,b,false);h.absarc(0,0,3,b,a,true);h.closePath();return mesh(pin,new T.ExtrudeGeometry(h,{depth:7,bevelEnabled:false,curveSegments:8}).rotateX(-pi/2),[0,73,0])});
   const last=level.at(-1),sleeve=mesh(inBlack,G.lathe([[4.7,floor+8.2],[8,floor+8.2],[8,floor+11],[6.6,floor+12],[6.6,last+6],[8.2,last+7],[8.2,last+10],[7.6,last+10.6],[4.7,last+10.6]],36));
   part('Вал',shaftMove,[mesh(pin,G.lathe([[0,-28],[2.5,-28],[2.5,-20.5],[4.75,-20],[4.75,-4],[4.1,-3.4],[4.1,-1.8],[4.75,-1.2],[4.75,20],[5.2,20.4],[5.2,68],[4.9,68.3],[4.9,69],[5.2,69.3],[5.2,73],[3,73],[3,71],[0,71]],40)),mesh(pin,G.rbox(4,8,7.6,.4,2),[0,-23.8,0]),...crown,sleeve,mesh(dark,G.disc(1.3,.3,0,16),[0,66,5.1],[pi/2,0,0]),mesh(inRubber,new T.TorusGeometry(4.6,1,8,32),[0,-2.6,0],[pi/2,0,0])],{spin:'shaft',fuse:true});
   const clip=new T.Shape();clip.absarc(0,0,7,.35,2*pi-.35,false);clip.absarc(0,0,4.4,2*pi-.35,.35,true);clip.closePath();
   part('Вал крышки',topMove,[mesh(pin,G.lathe([[0,80.4],[4.75,80.4],[4.75,96.2],[4.2,96.2],[4.2,97.4],[4.75,97.4],[4.75,109],[3.4,110],[3.4,121],[0,121]],36)),mesh(pin,new T.BoxGeometry(9.4,7,2),[0,77.4,0]),mesh(pin,new T.BoxGeometry(2,7,9.4),[0,77.4,0]),mesh(inGrey,new T.ExtrudeGeometry(clip,{depth:1,bevelEnabled:false,curveSegments:24}).rotateX(-pi/2),[0,96.3,0]),
    ...[.5,-.5].map(a=>mesh(inGrey,G.disc(1.5,1,.1,12),[Math.cos(a)*7.6,96.8,-Math.sin(a)*7.6])),mesh(inRubber,new T.TorusGeometry(4.6,1,8,32),[0,89,0],[pi/2,0,0])],{lid:1,spin:'disc',fuse:true});

   // ---------- Сборка датчиков, кабели и жилы
   const pipe=(pts,r,n=28,seg=8)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),false,'centripetal'),n,r,seg),X0=i=>(i-3.5)*pitch;
   const cores=[],cables=[];screwsOf.sensor=[];
   for(let k=0;k<sensors;k++){
    const y=level[k],home=[S0*cos[k],y,-S0*sin[k]],o={sensor:k,axis:[cos[k],0,-sin[k]],fuse:true},mv=[cos[k]*18,guts[1]+(three?k*4:0),-sin[k]*18];
    const place=g=>{g.position.set(...home);g.rotation.y=phi[k];g.userData.home=home;return g};
    const s=[mesh(inBlack,G.lathe([[0,0],[5,0],[5.5,.5],...thread(1,9),[5.7,10],[5.7,28.4],...thread(28.6,5),[5.7,33.8],[5.2,34.4],[0,34.4]],24),v0,X),mesh(inBlack,G.lathe([[0,34],[4.4,34],[4,36.4],[3,37],[0,37]],20),v0,X)];
    for(const [hex,knurl] of [[11.1,13.6],[28.9,20.8]])s.push(mesh(inBlack,G.disc(10,5,.5,6,5.6),[hex,0,0],X),mesh(inBlack,toothed(9.3,40,5.6,5.6),[knurl,0,0],X));
    place(part('Датчик '+(k+1),mv,s,o));
    // Пластина из нержавейки: стойка с отверстием и лапа с двумя пазами.
    const w=11.5,b=fy-y,st=new T.Shape();st.moveTo(-half,b);st.lineTo(half,b);st.lineTo(half,b+3);st.lineTo(w,b+7);st.lineTo(w,3);st.absarc(0,0,w+.38,.26,pi-.26,false);st.lineTo(-w,b+7);st.lineTo(-half,b+3);st.closePath();st.holes.push(circle(0,0,6.1));
    const lap=poly([[19.2,-half],[34.6,-half],[36,-half+1.4],[36,half-1.4],[34.6,half],[19.2,half]]);
    for(const t of [-slot,slot]){const q=new T.Path();q.absarc(27.6,t,2.1,pi/2,1.5*pi,false);q.absarc(32,t,2.1,-pi/2,pi/2,false);q.closePath();lap.holes.push(q)}
    place(part('Пластина датчика '+(k+1),mv,[mesh(bare,new T.ExtrudeGeometry(st,{depth:1.4,bevelEnabled:false,curveSegments:20}),[19.3,0,0],[0,pi/2,0]),mesh(bare,plan(lap,b-1.4,1.4))],o));
    screwsOf.sensor[k]=[-slot,slot].map(t=>screw(spot(k,28.6,t,fy)));
    part('Винты датчика '+(k+1),[mv[0],mv[1]+22,mv[2]],screwsOf.sensor[k]);
    // Кабель огибает чашу к клеммнику, под ним выходят коричневая и синяя жилы.
    const turn=k===1?1:-1,at=(da,r,y)=>[r*Math.cos(phi[k]+turn*da*rad),y,-r*Math.sin(phi[k]+turn*da*rad)],n=1+2*k;
    const brown=three?X0(n-1):[-4.1,-28.7][k],blue=three?X0(n):[12.3,-12.3][k],E=[three?[12,-12,20][k]:-turn*9,three?[30,36,42][k]:35,33];
    const run=k===2?[at(10,49.4,y-2),at(40,50,44),at(80,50,42),at(120,49.6,42),at(150,46,42)]:[at(9,49.6,y-2.5),at(26,49.8,y-5),at(48,49.6,27),at(72,49,28),at(98,45,31)];
    cables.push(part('Кабель датчика '+(k+1),mv,[mesh(pvc,pipe([spot(k,35.4,0,y),spot(k,38,turn*.6,y-.4),...run,E],2.55,60,10))]));
    // Жилы выходят в просвет между ножками кронштейна (|x| < 12), затем поднимаются к своим клеммам.
    for(const [x,h,color] of [[brown,40,0x6d3327],[blue,37,0x2039b8]]){const u=Math.max(-10,Math.min(10,E[0]*.5+x*.5));cores.push([[E,[u,h,21],[u+(x-u)*.55+(x===u?2:0),h+2,14.6],[x,50,13.5],[x,ty+4.4,18.4]],color])}
   }
   // Стяжка и бирка на кабеле датчика 2.
   {const k=1,a=phi[k]+17*rad,tie=new T.Group(),tag=new T.Group();
    tie.add(mesh(inBlack,new T.TorusGeometry(9,.7,5,36).scale(1,1,3)),mesh(inBlack,G.rbox(4,5,5,.6,2),[0,9.4,0]),mesh(inBlack,G.rbox(1,13,3.6,.3,2),[3,14,0],[0,0,-.5]));
    tie.position.set(...spot(k,32.4,0,level[k]-1));tie.rotation.y=phi[k]+pi/2;tie.scale.set(.78,.8,1);
    tag.add(mesh(inWhite,G.tube(3,2.5,7,20),v0,[pi/2,0,0]),mesh(inWhite,G.rbox(.5,8,6.6,.2,2),[-2.4,4.6,0]));tag.position.set(49.8*Math.cos(a),level[k]-4,-49.8*Math.sin(a));tag.rotation.y=a;cables[k].add(tie,tag);fuse(cables[k])}

   // ---------- Кулачки: чёрная ступица с насечкой, на ободе стальной флажок
   const disk=k=>{
    const s={id,camC:0,camO:0,camP:0},n=240,r=i=>SwitchBox.radius(s,k,-dir*i*360/n),on=i=>r(i)>9,at=(i,q)=>[q*Math.cos(i*2*pi/n),-q*Math.sin(i*2*pi/n)];
    let from=0;while(!on(from)||on(from-1))from++;let to=from;while(on(to+1))to++;
    const out=[],inn=[];for(let i=from;i<=to;i++){out.push(at(i,r(i)));if((i-from)%3===0||i===to)inn.unshift(at(i,8.4))}
    const g=new T.Group();g.add(mesh(inBlack,G.lathe([[6.7,-4],[9.6,-4],[9.9,-3.6],[9.9,3.4],[9.6,3.8],[8.2,3.8],[6.7,3.8]],48)),mesh(inBlack,toothed(8.7,44,2.6,6.7),[0,3.7,0]),mesh(bare,plan(poly([...out,...inn]),-4.6,8.8)));
    for(let i=0;i<4;i++)g.add(mesh(dark,G.disc(.8,.3,0,10),[Math.cos(i*pi/2+.4)*7.7,6.35,Math.sin(i*pi/2+.4)*7.7]));
    g.rotation.y=phi[k];return g;
   };
   level.forEach((y,k)=>{const g=part(['Кулачок «Закрыто»','Кулачок «Открыто»','Кулачок датчика 3'][k],[shaftMove[0],shaftMove[1]+(k-.5)*6,0],[disk(k)],{spin:'shaft',cam:k,fuse:true});g.position.y=y;g.userData.y=y});

   // ---------- Клеммник: белая колодка на 8 полюсов, гнутый кронштейн
   const tm=[];
   for(let i=0;i<8;i++){
    const x=X0(i);tm.push(mesh(choc,new T.BoxGeometry(6.6,9.4,19),[x,ty+4.7,tz]));
    for(const d of [-1,1])tm.push(mesh(choc,G.lathe([[2.3,ty+4],[3.35,ty+4],[3.2,ty+18],[2.35,ty+18]],18),[x,0,tz+d*5]),mesh(zinc,new T.CylinderGeometry(2.3,2.3,1,14),[x,ty+12.6,tz+d*5]),mesh(dark,new T.BoxGeometry(4,.2,.7),[x,ty+13.15,tz+d*5],[0,i*1.7+d,0]),mesh(dark,new T.BoxGeometry(3.9,3.9,.12),[x,ty+4.4,tz+d*9.5]),mesh(zinc,new T.BoxGeometry(3,.7,.12),[x,ty+3,tz+d*9.56]));
    if(i<7)tm.push(mesh(choc,G.tube(3,1.7,7,16,ty+1.2),[x+pitch/2,0,tz]));
   }
   part('Клеммник',[0,150,10],tm,{whole:true,fuse:true});
   screwsOf.term=[-2*pitch,2*pitch].map(x=>screw([x,ty+8.2,tz],{r:2.9,shank:1.4,len:12}));part('Винты клеммника',[0,178,10],screwsOf.term);
   const leg=[mesh(bare,new T.BoxGeometry(60,1.2,11),[0,ty-.7,tz])];
   for(const d of [-1,1])leg.push(mesh(shine,G.rbox(17,1.3,13,.4,2),[d*21.5,ty-1.9,tz-3.4]),mesh(shine,G.rbox(17,ty-18,1.3,.4,2),[d*21.5,(ty+14.6)/2,17.6]),mesh(shine,G.rbox(15,1.3,14,.4,2),[d*24,16.9,24]));
   part('Кронштейн клеммника',[0,122,10],leg,{fuse:true});
   screwsOf.bracket=[-24.7,24.7].map(x=>screw([x,17.6,26]));part('Винты кронштейна клеммника',[0,112,10],screwsOf.bracket);
   part('Провода',guts,cores.map(([p,color])=>new T.Mesh(pipe(p,.95,40),whole(M.satin({color})))));

   // ---------- Полевые жилы: чёрная и белая пара каждого датчика в красных наконечниках, земля жёлто-зелёная
   const poles=three?[0,1,2,3,4,5].map(i=>[X0(i),i%2]):[[-4.1,0],[12.3,1],[-28.7,0],[-12.3,1]],field=[],[blackW,whiteW,earth,redW,greenW]=[0x17191d,0xe9e8e2,0xd8c21c,0xd3221c,0x1d7a35].map(color=>whole(M.satin({color})));
   poles.forEach(([x,w],i)=>{const z=tz+9.4,q=(i%3-1)*3.4,h=(i>>1)*3.2;
    field.push(mesh(redW,new T.CylinderGeometry(1.75,1.55,3.6,14),[x,ty+4.4,z+1.7],[pi/2,0,0]),mesh(w?whiteW:blackW,pipe([[x,ty+4.4,z+3],[x+side*.6,ty+3,z+6],[x+side*4,ty-5,Math.min(z+7,Math.sqrt(2430-x*x))],[side*(20+i),32+h*.5,42-i*.8],[side*33,25+q+h*.4,40+q*.6],[side*60,25+q,41+(i%2?2.6:-2.6)]],1.5,34)))});
   for(const d of [-1,1])field.push(mesh(earth,pipe([[d*1.2,18.4,45],[side*8,21+d,44],[side*24,22+d*1.4,41],[side*60,24+d*1.8,41+d*5]],1.15,24)),mesh(greenW,pipe([[d*1.2,19,45],[side*8,21.6+d,44],[side*24,22.6+d*1.4,41],[side*60,24.6+d*1.8,41+d*5]],.75,24,6)));
   part('Полевые жилы',[0,30,44],field,{fuse:true});
   screwsOf.earth=[screw([0,17.4,46.4])];part('Винт заземления',[0,40,44],screwsOf.earth);

   L('Вал',[0,66,5],'Вал',0,'cut explode');L('Клеммник',[X0(7),ty+14,tz],'Клеммник',1,'cut xray explode');
   L('Кабельный ввод',[side*80,25,41],'Кабельный ввод',side>0?1:0,'solid');L('Кронштейн',[-side*38,-24,34],'Кронштейн',side>0?0:1,'solid explode');
   ['Датчик 1 · «Закрыто»','Датчик 2 · «Открыто»','Датчик 3 · вероятно PST'].slice(0,sensors).forEach((t,k)=>L(t,spot(k,20,0,level[k]+8),'Датчик '+(k+1),k!==1?1:0,'cut explode xray'));
   L('Кулачки',[-9,level[1],4],'Кулачок «Открыто»',0,'cut explode');
   // Винты клемм 1…6 со стороны жил датчиков: сюда встают щупы в наряде.
   term.pins=[0,1,2,3,4,5].map(i=>[X0(i),ty+13.4,tz-5]);
  }

  // ---------- «Ямал» BY-2M11
  function buildBy(){
   const shell=[mesh(paint,G.lathe([[7.2,0],[36,0],[36,H.boss],[R-4,H.boss],[R,H.boss+4],[R,H.lo+1],[cave,H.lo+1],[cave,H.boss+8],[cave-3,H.boss+6],[7.2,H.boss+6]]))];
   function flange(y0,h,bore){
    const s=new T.Shape(),n=240;for(let i=0;i<=n;i++){const a=i*2*pi/n;let r=65.5;for(const [x,z] of ears){const d=Math.hypot(x,z),t=Math.atan2(z,x),e=a-t,q=d*Math.sin(e);if(Math.cos(e)>0&&Math.abs(q)<9)r=Math.max(r,d*Math.cos(e)+Math.sqrt(81-q*q)-3)}i?s.lineTo(r*Math.cos(a),r*Math.sin(a)):s.moveTo(r,0)}
    s.holes.push(circle(0,0,bore));return plan(s,y0,h,1.2);
   }
   shell.push(mesh(paint,flange(H.lo,H.split-H.lo-.25,cave)));
   // Вводы на левой грани, шильд на правой.
   {const s=new T.Shape(),q=48*rad,r=R-1.5;s.moveTo(-72,-40);s.lineTo(-72,40);s.lineTo(-r*Math.cos(q),r*Math.sin(q));s.absarc(0,0,r,pi-q,pi+q,false);s.closePath();
    shell.push(mesh(paint,plan(s,H.boss+1,H.lo-H.boss-2,1.5)));for(const z of [-21,21])shell.push(mesh(paint,G.tube(17.5,13.5,3),[-73,25.5,z],X));shell.push(mesh(paint,G.rbox(4,30,62,1.5),[61.5,25,0]))}
   shell.push(mesh(steel,G.disc(4,3,.4,6),[-22,25,-63],[pi/2,0,0]));
   part('Корпус',v0,shell);
   part('Уплотнение разъёма',[0,40,0],[mesh(rubber,new T.TorusGeometry(cave+2.2,1.3,8,96),[0,H.split-.1,0],[pi/2,0,0])]);
   const rows=[['БЛОК КОНЦЕВЫХ ВЫКЛЮЧАТЕЛЕЙ',3.6,1],['BY-2M11 · 2 × SPDT',4,1],['1Ex ia IIC T6/T4 Gb X · IP67',3.2],['Ui 30 В · Ii 200 мА · Pi 34 мВт',3.2],['−63…+55 °C (T6)',3.2]];
   part('Шильд',[30,-20,0],[mesh(new T.MeshStandardMaterial({map:plateMap(58,26,rows,'#ffffff','#2a50b0'),roughness:.55,metalness:.1}),new T.PlaneGeometry(58,26),[63.8,25,0],[0,pi/2,0])],{whole:true});
   part('Кабельный ввод',[-46,0,0],gland(-1,25.5,21,74.5));
   part('Заглушка',[-34,0,-18],[mesh(steel,G.disc(13,4,.8,64),[-76.5,25.5,-21],X),mesh(steel,G.disc(7,6,.6,6),[-80.5,25.5,-21],X)]);
   part('Крышка',lidMove,[mesh(paint,flange(H.split+.25,H.hi-H.split,cave)),mesh(paint,G.lathe([[7,82],[29,82],[31,79],[46,78.5],[57,70],[62,57],[62,54],[cave,54],[51,66],[42,72],[7,74]]))],{lid:1});
   screwsOf.lid=bolts(H.hi+.2);part('Винты крышки',[lidMove[0],lidMove[1]+34,0],screwsOf.lid,{lid:1});

   // ---------- Вал с кулачками
   const top=104,shaft=[mesh(inSteel,G.lathe([[0,-28],[2.5,-28],[2.5,-20.5],[4.75,-20],[4.75,-4],[4.1,-3.4],[4.1,-1.8],[4.75,-1.2],[4.75,top-12],[3.4,top-11],[3.4,top],[0,top]],64)),mesh(inSteel,G.rbox(4,8,7.6,.4),[0,-23.8,0])];
   for(const y of [-2.6,H.dome-6])shaft.push(mesh(inRubber,new T.TorusGeometry(4.6,1,10,48),[0,y,0],[pi/2,0,0]));
   part('Вал',shaftMove,shaft,{spin:'shaft'});
   const level=[26,38],colors=[inRed,inYellow];
   level.forEach((y,k)=>{const g=part(k?'Кулачок «Открыто»':'Кулачок «Закрыто»',[shaftMove[0],shaftMove[1]+(k-.5)*8,0],[cam(id,k,7,colors[k]),mesh(colors[k],G.disc(8.6,2.4,.3,64,4.8),[0,k?4.6:-4.6,0])],{spin:'shaft',cam:k});g.position.y=y;g.userData.y=y});

   // ---------- Начинка: плата-основание, выключатели, клеммник, провода
   const base=new T.Shape();base.absarc(0,0,50,0,2*pi,false);base.holes.push(circle(0,0,7));
   const py=H.boss+7;
   part('Монтажная плата',[0,guts[1]-30,0],[mesh(inBlack,plan(base,py,2)),mesh(inYellow,G.disc(6,.5,.1,40),[-22,py+2.3,26])]);
   screwsOf.base=[.6,2.4,4.1].map(a=>screw([Math.cos(a)*42,py+2,Math.sin(a)*42],{r:2.6}));part('Винты монтажной платы',[0,guts[1]-22,0],screwsOf.base);
   const tb=loose(b=>b.terminal(0,0,8,{pitch:7.4,depth:12,z:13,color:0xf1efe7,labels:['1','2','3','4','5','6','7','8'],ink:'#17191c'}));tb.rotation.x=-pi/2;tb.position.set(-8,py+2,-32);
   // Номера на клеммах: у конструктора подписи лежат на плате, здесь платы нет.
   const nums=picture(61,5,16,g=>{g.fillStyle='#f1efe7';g.fillRect(0,0,61,5);g.fillStyle='#17191c';g.font='700 4.4px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';for(let i=0;i<8;i++)g.fillText(String(i+1),30.5+(i-3.5)*7.4,2.7)}),strip=mesh(new T.MeshBasicMaterial({map:nums}),new T.PlaneGeometry(61,5),[-8,py+6.4,-25.7]);
   part('Клеммник',guts,[tb,strip],{whole:true});
   const tx=n=>-8+(n-4.5)*7.4,wires=[];
   // Винты клемм 1…6: сюда встают щупы в наряде 10-FV-104.
   term.pins=[1,2,3,4,5,6].map(n=>[tx(n),py+16,-33.6]);
   const wire=(pts,color)=>wires.push(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),false,'centripetal'),36,.95,8),whole(M.satin({color}))));
   level.forEach((y,k)=>{
    const s=[mesh(inBlack,G.rbox(15.9,10.3,27.8,.8),[32,0,3]),mesh(inRed,G.disc(1.5,2.4,.3,20),[23.6,0,-3],X)];
    for(const z of [-6,3,13])s.push(mesh(inSteel,G.rbox(7,.7,5,.2),[42.5,k?1.5:-1.5,z]),mesh(inWhite,G.rbox(8,3.4,6.4,1),[46,k?1.5:-1.5,z]));
    const g=part(k?'Выключатель «Открыто»':'Выключатель «Закрыто»',[0,guts[1]+k*7,0],s,{});g.position.y=y;g.userData.home=[0,y,0];
    // Рычаг: ось у края корпуса, ролик катится по кулачку.
    const lever=new T.Group();lever.position.set(22.6,0,-12);lever.add(mesh(inSteel,G.rbox(.7,5,15,.2),[-.4,0,6.4]),mesh(inSteel,G.disc(2.3,4.4,.3,32),[-2.9,0,12]));g.add(lever);live.levers[k]=lever;
    const n=1+k*3;[[0x2467c9,-6],[0x22272c,3],[0x7a4a26,13]].forEach(([c,z],i)=>wire([[48,y+(k?1.5:-1.5),z],[51,y+3,z-6],[47,y+4,-17],[tx(n+i)+3,py+22-i,-20],[tx(n+i),py+12,-27]],c));
   });
   // Два выключателя стянуты общими винтами.
   screwsOf.sw=[-7,12].map(z=>screw([34,level[1]+5.2,z],{r:2.3,h:1.6,shank:1.4,len:20}));part('Винты выключателей',[0,guts[1]+18,0],screwsOf.sw);
   part('Основание выключателей',[0,guts[1]-10,0],[mesh(inBlack,G.rbox(18,3.6,28,.6),[32,18.9,3])]);
   part('Провода',guts,wires);
   L('Вал',[0,66,4],'Вал',0,'cut explode');L('Клеммник',[tx(1),py+14,-30],'Клеммник',0,'cut xray explode');L('Кабельный ввод',[-90,25,21],'Кабельный ввод',0,'solid');L('Кронштейн',[50,-20,28],'Кронштейн',1,'solid explode');
   L('Выключатель «Открыто»',[36,38,14],'Выключатель «Открыто»',1,'cut explode xray');L('Выключатель «Закрыто»',[36,26,14],'Выключатель «Закрыто»',1,'cut explode xray');L('Кулачки',[-9,38,4],'Кулачок «Открыто»',0,'cut explode');
  }

  // ---------- Индикатор: барабан на валу, колпак с двумя тёмными секторами
  const dr=lsb?25:22,db=lsb?98:94,dh=lsb?28:14.5,D=drum(dr,dr-(lsb?1:3),dh,lsb?'#f0bd1b':'#1d8f45',lsb?['CLOSE','OPEN']:['ЗАКРЫТО','ОТКРЫТО']);D.position.y=db+dh/2;
  part('Диск индикатора',drumMove,[D],{lid:1,spin:'disc'});
  const w=lsb?30.5:28.5,wt=lsb?28.5:24.5,b=H.win,t=H.top;
  const cap=[mesh(glass,G.lathe([[w,b],[wt,t-3],[wt-3,t],[0,t],[0,t-2],[wt-4,t-2],[wt-2.2,t-4],[w-2.4,b]],96))];
  for(const a of [pi/4,5*pi/4])cap.push(mesh(black,G.lathe([[w+.25,b+1],[wt+.25,t-3],[wt-3,t+.2],[4,t+.2],[4,t-.2],[wt-3,t-.2],[wt-.2,t-3.2],[w-.2,b+1]],40,{phi0:a,phiLen:pi/2})));
  if(lsb)cap.push(mesh(black,G.tube(36,27,3.4),[0,96.6,0]));
  else{const s=poly([[-20,-32],[20,-32],[32,-20],[32,20],[20,32],[-20,32],[-32,20],[-32,-20]]);s.holes.push(circle(0,0,26.4));cap.push(mesh(M.aluminium({roughness:.4}),plan(s,82,10,1)))}
  part('Колпак индикатора',capMove,cap,{lid:1,cap:1});
  screwsOf.cap=[0,1,2,3].map(i=>{const a=pi/4+i*pi/2;return screw([Math.cos(a)*(lsb?33:33.5),lsb?98.3:92.2,Math.sin(a)*(lsb?33:34)],{mat:steel,r:2.4,h:2,shank:1.4,len:lsb?9:8})});
  part('Винты колпака',[capMove[0],capMove[1]+14,0],screwsOf.cap,{lid:1,cap:1});

  // ---------- Кронштейн и муфта привода (условно). У LSB боковины с двумя длинными пазами, как на фотографии.
  if(bracket){
   const metal=lsb?M.stainless({color:[.66,.64,.6],metalness:.6,roughness:.5}):M.satin({color:0x14171b}),bk=[],wide=lsb?32:54;
   const p0=lsb?poly([[-30,-32],[30,-32],[30,32],[-30,32]]):poly([[-54,-30],[54,-30],[54,30],[-54,30]]);p0.holes.push(circle(0,0,20));bk.push(mesh(metal,plan(p0,-2.6,2.5)));
   for(const d of [-1,1]){
    if(lsb){
     const f=poly([[-30,0],[30,0],[32,-5],[38,-5],[40,-7],[40,-43],[38,-45],[-38,-45],[-40,-43],[-40,-7],[-38,-5],[-32,-5]]);
     for(const y of [-17,-33]){const o=new T.Path();o.absarc(-32,y,4,pi/2,1.5*pi,false);o.absarc(32,y,4,-pi/2,pi/2,false);o.closePath();f.holes.push(o)}
     bk.push(mesh(metal,new T.ExtrudeGeometry(f,{depth:2.5,bevelEnabled:true,bevelSize:.3,bevelThickness:.3,bevelOffset:-.3,bevelSegments:1,curveSegments:16}),[0,-.3,d>0?wide-2.5:-wide]));
    }else{
     bk.push(mesh(metal,G.rbox(2.5,40,60,.5),[d*52.8,-20.1,0]));const f=poly([[-11,-30],[11,-30],[11,30],[-11,30]]);
     for(const z of [-15,15]){const o=new T.Path();o.absarc(-2,z,3,pi/2,1.5*pi,false);o.absarc(2,z,3,-pi/2,pi/2,false);o.closePath();f.holes.push(o)}bk.push(mesh(metal,plan(f,-40.1,2.5),[d*65,0,0]));
    }
   }
   for(let i=0;i<4;i++){const a=pi/4+i*pi/2;bk.push(mesh(steel,G.disc(5,4,.6,6),[Math.cos(a)*25,-4.7,Math.sin(a)*25]))}
   part('Кронштейн',foot,bk,{fuse:true});
  }
  // Прорезь сквозная: сбоку видно, как она поворачивается вместе с валом. Вдоль z — «Закрыто», вдоль x — «Открыто».
  const ca=Math.asin(2.1/17),cp=[0,pi].map(t=>{const h=new T.Shape();h.absarc(0,0,17,t-pi/2+ca,t+pi/2-ca,false);h.closePath();return h});
  part('Вал привода',drive,[...cp.map(h=>mesh(grey,plan(h,-30,9,.6))),mesh(grey,G.disc(17,9,.6),[0,-34.6,0]),mesh(inYellow,G.rbox(1.2,16,5,.3),[16.8,-30,0]),mesh(inYellow,G.rbox(1.2,16,5,.3),[-16.8,-30,0])],{spin:'drive'});

  // ---------- Общие выноски
  L('Индикатор',[-14,db+dh*.6,16],'Диск индикатора',0,'solid cut xray explode');L('Крышка',[40,H.hi+8,30],'Крышка',1,'solid explode');L('Вал привода',[8,-32,14],'Вал привода',1,'cut explode');
  // Призрачные материалы рентгена для корпусных деталей.
  const outer=/^(Корпус|Крышка|Шильд|Кабельный ввод|Второй кабельный ввод|Заглушка.*|Винты крышки|Колпак индикатора|Винты колпака|Уплотнение разъёма|Кронштейн)$/;
  for(const p of parts){p.y=p.obj.userData.y||0;p.home=p.obj.userData.home||[0,p.y,0];if(outer.test(p.name)&&(lsb||p.name!=='Уплотнение разъёма'))p.obj.traverse(m=>{if(m.isMesh)m.userData.solid=m.material})}
  const ghosts=new Map(),ghost=m=>{if(!ghosts.has(m)){const c=m.color||new T.Color(0xffffff);ghosts.set(m,new T.MeshPhongMaterial({color:c.clone().lerp(new T.Color(0x9fc4e6),.55),transparent:true,opacity:m===glass?.05:.12,depthWrite:false}))}return ghosts.get(m)};
  const first=['Крышка','Диск индикатора','Вал','Клеммник'],rank=n=>{const i=first.indexOf(n);return i<0?9:i};
  const items=parts.map(p=>({name:p.name,objs:[p.obj],whole:true,rest:()=>p.home.map((v,i)=>v-p.obj.position.getComponent(i))})).sort((a,b)=>rank(a.name)-rank(b.name));

  // ---------- Разборка. Снятое лежит на столе (низ кронштейна): справа крышка с индикатором, слева начинка.
  // По мануалу LSB-3000: состав и клеммник — с. 4, схема — с. 9–10, кулачки — с. 11. Порядок снятия датчиков и вала условный.
  function strip(){
   const of=n=>parts.find(p=>p.name===n),desk=lsb?-45:-42,inv=new T.Matrix4(),steps=[];
   // Габарит детали в собранном положении.
   const size=p=>{const o=p.obj,box=new T.Box3();o.updateMatrixWorld(true);inv.copy(o.matrixWorld).invert();o.traverse(m=>{if(!m.isMesh)return;m.geometry.boundingBox??m.geometry.computeBoundingBox();box.union(m.geometry.boundingBox.clone().applyMatrix4(new T.Matrix4().makeRotationY(p.sensor==null?0:o.rotation.y).multiply(inv).multiply(m.matrixWorld)))});return box.translate(new T.Vector3(...p.home))};
   const lay=(p,x,z)=>{const q=size(p);return [x-(q.min.x+q.max.x)/2,desk-q.min.y,z-(q.min.z+q.max.z)/2]};
   const add=(id,names,kind,needs,text,o)=>{names=[].concat(names);steps.push({id,name:names[0],objs:names.map(n=>of(n).obj),kind,needs,text,...o})};
   const screws=(id,name,list,needs,text,x,z,o={})=>steps.push({id,name,objs:list,kind:'screw',axis:o.axis||[0,1,0],turns:o.turns||5,out:o.out||12,away:list.map((g,i)=>[x+i*(o.gap||12)-g.position.x,desk+(o.len||9)-g.position.y,z-g.position.z]),needs,text,...o.more});
   screws('capScrews','Винты колпака',screwsOf.cap,[],'Отверните четыре винта колпака индикатора.',118,162);
   add('cap','Колпак индикатора','lift',['capScrews'],'Снимите прозрачный колпак вверх.',{move:[0,70,0],away:lay(of('Колпак индикатора'),162,lsb?108:112)});
   add('disc','Диск индикатора','lift',['cap'],'Снимите диск индикатора с вала.',{move:[0,60,0],away:lay(of('Диск индикатора'),96,112)});
   screws('bolts','Винты крышки',screwsOf.lid,[],'Отверните четыре винта крышки шестигранным ключом.',14,112,{len:20,out:26,turns:7,gap:15});
   const lid=['Крышка',...(lsb?['Вал крышки','Уплотнение разъёма']:[])];
   add('lid',lid,'lift',['bolts','disc'],lsb?'Поднимите крышку вертикально: вместе с ней выходит верхний вал.':'Поднимите крышку вертикально.',{move:[0,75,0],away:lay(of('Крышка'),lsb?142:134,-5)});
   if(!lsb)add('seal','Уплотнение разъёма','lift',['lid'],'Снимите кольцо уплотнения.',{move:[0,50,0],away:lay(of('Уплотнение разъёма'),134,-125)});
   if(lsb){
    const wires=of('Провода').obj.children;
    screws('earth','Винт заземления',screwsOf.earth,['lid'],'Отверните винт заземления.',-78,150);
    add('field','Полевые жилы','plug',['lid','earth'],'Ослабьте винты клемм и выньте полевые жилы. Запомните полярность: чёрная +, белая −.',{axis:[0,0,1],out:5,away:[0,1,6]});
    add('wires','Провода','plug',['lid'],'Ослабьте винты и выньте жилы датчиков: коричневая +, синяя −.',{axis:[0,0,-1],out:5,away:[0,-6,-4]});
    screws('termScrews','Винты клеммника',screwsOf.term,['lid'],'Отверните два винта клеммника.',16,146,{len:12});
    add('terminal','Клеммник','lift',['termScrews','field','wires'],'Снимите белую колодку.',{move:[0,60,0],away:lay(of('Клеммник'),-36,108)});
    screws('bracketScrews','Винты кронштейна клеммника',screwsOf.bracket,['terminal'],'Отверните винты кронштейна.',16,162);
    add('bracket','Кронштейн клеммника','lift',['bracketScrews'],'Поднимите кронштейн клеммника.',{move:[0,75,0],away:lay(of('Кронштейн клеммника'),-36,146)});
    screwsOf.sensor.forEach((list,k)=>{const n=k+1;
     screws('sensorScrews'+n,'Винты датчика '+n,list,['bracket'],'Отметьте положение пластины и отверните два винта.',-108,82+k*14);
     add('sensor'+n,['Датчик '+n,'Пластина датчика '+n],'lift',['sensorScrews'+n],'Выньте датчик вместе с пластиной и кабелем. Гайки не трогайте: они держат зазор.',{also:[of('Кабель датчика '+n).obj,wires[2*k],wires[2*k+1]],move:[[0,55,0],[0,95,0]],away:lay(of('Датчик '+n),[-165,-128,-190][k],[-40,34,0][k])});
    });
   }else{
    add('wires','Провода','plug',['lid'],'Ослабьте винты клемм и выньте провода выключателей.',{axis:[0,1,0],out:6,away:[0,9,0]});
    add('terminal','Клеммник','lift',['wires'],'Снимите клеммник.',{move:[0,60,0],away:lay(of('Клеммник'),-36,108)});
    screws('swScrews','Винты выключателей',screwsOf.sw,['lid'],'Отверните два винта, стягивающих выключатели.',16,146,{len:20,out:22});
    add('swO','Выключатель «Открыто»','lift',['swScrews','wires'],'Снимите верхний выключатель.',{also:of('Провода').obj.children.slice(3),move:[0,60,0],away:lay(of('Выключатель «Открыто»'),-130,-70)});
    add('swC','Выключатель «Закрыто»','lift',['swO'],'Снимите нижний выключатель.',{also:of('Провода').obj.children.slice(0,3),move:[0,70,0],away:lay(of('Выключатель «Закрыто»'),-130,-20)});
   }
   const cams=parts.filter(p=>p.cam!=null).reverse(),free=lsb?screwsOf.sensor.map((_,k)=>'sensor'+(k+1)):['swC'];
   cams.forEach((p,i)=>add('cam'+p.cam,p.name,'lift',[i?'cam'+cams[i-1].cam:null,...free].filter(Boolean),lsb?'Поднимите кулачок по шлицам и снимите с вала.':'Снимите кулачок с вала вверх.',{move:[0,lsb?66:86,0],away:lay(p,-90-i*26,lsb?118:62)}));
   if(!lsb){
    add('stand','Основание выключателей','lift',['swC'],'Снимите проставку под выключателями.',{move:[0,70,0],away:lay(of('Основание выключателей'),-36,140)});
    screws('boardScrews','Винты монтажной платы',screwsOf.base,['stand','terminal'],'Отверните винты монтажной платы.',46,146);
   }
   add('shaft','Вал','lift',['cam0',...(lsb?[]:['boardScrews'])],'Выньте вал вверх.',{move:[0,120,0],away:lay(of('Вал'),-160,lsb?100:50)});
   if(!lsb)add('board','Монтажная плата','lift',['shaft'],'Снимите монтажную плату.',{move:[0,75,0],away:lay(of('Монтажная плата'),-145,135)});
   const d=-1;
   add('gland','Кабельный ввод','thread',lsb?['field']:['wires'],'Отверните кабельный ввод.',{axis:[d,0,0],turns:6,out:16,away:[d*32,0,0],...(lsb?{also:[of('Полевые жилы').obj]}:{})});
   add('plug','Заглушка','thread',[],'Отверните заглушку неиспользуемого ввода.',{axis:lsb?[1,0,0]:[-1,0,0],turns:6,out:14,away:lsb?[24,0,0]:[-60,0,-30]});
   return {id,source:lsb?'мануал LSB-3000, с. 4, 9–11; порядок внутри условный':'руководство I.BY.25.1, разд. 6 и 10; порядок внутри условный',
    prep:lsb?'Снимите питание. Во взрывоопасной среде крышку не открывают.':'Снимите питание и выдержите 35 минут до вскрытия.',steps,scope:()=>parts.filter(p=>p.name!=='Вал привода').map(p=>p.obj)};
  }
  return {body,parts,labels,live,ghost,items,lsb,pins:term.pins,plan:bracket?strip():null};
}
