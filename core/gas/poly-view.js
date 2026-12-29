/*
 * Polytron 8310 с ИК-сенсором, мм, Y вверх, +z — лицо прибора. Собирается оснасткой gasView (view.js).
 * По РЭ Dräger Polytron 8200/8310: состав — крышка, скоба, держатель с блоком электроники и релейной платой, основание,
 * сенсор (с. 5); габарит без e-Box 295 × 150 × 130 мм, три ввода ¾" NPT (с. 28–29); тыл блока — 9- и 5-контактные соединители,
 * разъём сенсора, вентиляционные отверстия, порядок клемм (с. 9–10); фланец, крышка с четырьмя площадками, лицевая панель,
 * сенсор с метками «↑S» и «↓0» и корзиной — по фото на обложке РЭ.
 * Условно, РЭ этого не показывает: устройство внутри держателя, платы и микросхемы, оптика сенсора, длины проводов, глубины внутри корпуса.
 * Разборка — с. 9 и 27; раскрытие держателя показано условно.
 */
function polyBody({T,G,M,pi,scene,board,rig,loose,thread,wall,poly,hole,rect,slab,wire,dark,gold,rubber,white,black,resin,ptfe,sinter,glass,beam}){
 const body=new T.Group();body.scale.setScalar(.001);scene.add(body);
 const R=rig(body),{parts,labels,put,axial,bend,add,label}=R,v0=[0,0,0];
 const cast=M.stainless({color:[.45,.43,.395],metalness:.42,roughness:.62,finish:'cast'}),steel=M.stainless({color:[.62,.61,.59],metalness:.7,roughness:.4}),
  shellGrey=M.plastic({color:0xb9c0c2,cap:0xdfe3e4}),plate=M.plastic({color:0xc6ced3,cap:0xe6eaec}),mirror=M.gold({cap:0xe0ab45});
 // Разнос: крышка, держатель (стакан, основная плата, релейная плата, дисплей, лицевая панель), сенсор, корзина.
 const lid=[0,0,286],mod=[0,0,74],rel=[0,0,112],pcb=[0,0,134],lcd=[0,0,162],front=[0,0,192],plugM=[0,0,46],sen=[0,-62,0],cage=[0,-132,0];
 const S={shell:true},C={move:lid,shell:true},E={move:mod,shell:true};
 const back=-55,face=75;

 // ---------- Основание: фланец с карманами под четыре винта, горловина, резьба крышки
 const flange=new T.Shape(),lobes=8;
 for(let i=0;i<=240;i++){
  // Контур по фото: круг Ø150 с уступами у карманов.
  const a=2*pi*i/240,d=Math.abs(((a*lobes/(2*pi)+.5)%1)-.5),q=75-2.6*Math.max(0,Math.min(1,(d-.27)*14));
  i?flange.lineTo(Math.cos(a)*q,Math.sin(a)*q):flange.moveTo(q,0);
 }
 const mount=[50,130,230,310].map(d=>[Math.cos(d*pi/180)*65,Math.sin(d*pi/180)*65]);
 for(const p of mount)hole(flange,[...p,3.6]);
 put(cast,slab(flange,7),{p:[0,0,back],shell:true});
 // Рёбра вокруг карманов.
 for(const d of [31,69,111,149,211,249,291,329]){const a=d*pi/180;put(cast,G.rbox(17,3.4,9,1.2),{p:[Math.cos(a)*64,Math.sin(a)*64,back+9],r:[0,0,a],shell:true})}
 for(const p of mount){put(cast,G.tube(7.4,3.7,1.8,48),{p:[...p,back+7.6],r:[pi/2,0,0],shell:true});put(dark,G.tube(6.6,3.6,.9,48),{p:[...p,back+8.9],r:[pi/2,0,0],shell:true});put(steel,G.disc(5,6,.6,40,2.4),{p:[...p,back+12.4],r:[pi/2,0,0],shell:true});put(steel,G.tube(2.4,2.35,.4,6),{p:[...p,back+15.4],r:[pi/2,0,0],shell:true})}
 const w0=-32,w1=-8,gy=-20;// пояс с вводами и ось вводов
 axial(cast,G.lathe([[0,back+.5],[66,back+.5],[66,back+7],[61,back+9],[57.5,back+14],[56,w0],[49,w0],[49,back+15],[46,back+11],[0,back+11]]),0,S);
 for(const [a,b] of [[-pi/2+.28,-.28],[.28,pi-.28],[pi+.28,1.5*pi-.28]])put(cast,wall(56,49,w1-w0+.1,a,b),{p:[0,0,gy],shell:true});
 axial(cast,G.lathe([[49,w1],[56,w1],[55.4,0],[54.6,3],[53,3.6],...thread(52.6,5,25),[51,26],[49,26]]),0,S);
 axial(rubber,G.tube(54,51.4,1.8),4.4,S);
 // Бобышки вводов с внутренней резьбой ¾" NPT.
 const port=(r)=>[[13.2,46],[19.5,46],[18.5,60.5],[17.6,62],[13.2,62],...thread(13.2,61,48,-1)];
 for(const [rz] of [[-pi/2],[pi/2],[pi]])put(cast,G.lathe(port()),{p:[0,0,gy],r:[0,0,rz],shell:true});
 // Слева — заглушка.
 put(steel,G.lathe([[0,47],[12.6,47],...thread(12.9,47,64),[13.4,64.5],[13.4,67],[0,67],[0,60]]),{p:[0,0,gy],r:[0,0,pi/2],shell:true});
 put(dark,G.disc(5.6,.5,.05,6),{p:[-67.1,0,gy],r:[0,0,pi/2],shell:true});
 // Справа — кабельный ввод и кабель.
 const X=h=>({p:[h,0,gy],r:[0,0,-pi/2],shell:true});
 put(steel,G.lathe([[6.4,47],[12.6,47],...thread(12.9,47,63),[13.4,63.4],[6.4,63.4]]),X(0));
 put(steel,G.disc(19,9,.9,6,6.4),X(68));put(rubber,G.tube(15,6.4,1.4),X(63.2));
 put(steel,G.lathe([[6.4,72.5],[15.5,72.5],[15.5,75],[13.5,81],[8,84.5],[6.4,84.5]]),X(0));
 put(black,G.disc(6.1,58,.4,48),X(78));
 // Винт защитного заземления снаружи, сверху на горловине.
 put(cast,G.rbox(14,17,11,2),{p:[0,61,-41],shell:true});put(steel,G.rbox(12,15,1.6,.5),{p:[0,62.5,-34.6],shell:true});
 put(steel,G.disc(4.2,2.6,.9,40),{p:[0,64,-32.6],r:[pi/2,0,0],shell:true});for(const a of [0,pi/2])put(dark,G.rbox(4.6,1,.5,.1),{p:[0,64,-31.2],r:[0,0,a],shell:true});
 // Внутренняя клемма защитной земли на дне.
 put(gold,G.disc(3.2,2.2,.3,6),{p:[34,20,-42.8],r:[pi/2,0,0]});

 // ---------- Крышка: конус, четыре площадки, выступы между ними, U-образные рёбра, стекло, стопорный винт
 axial(cast,G.lathe([...thread(52.9,25,7,-1),[53,5.4],[61.4,5.4],[62.2,7],[62,14],[59.6,48],[58.4,62],[56.4,67],[53,face-6],[44.4,face-6],[43.4,face-7.5],[43.4,face-11],[48.4,face-11],[48.4,face-18.6],[50.6,face-20],[51.4,26],[52.9,26]]),0,C);
 axial(glass,G.disc(48,7),face-14.8,C);axial(rubber,G.tube(48.2,45,1),face-18.9,C);axial(dark,G.lathe([[45,-.8],[48.4,-.8],[48.4,.8],[45,.8]]),face-20,C);
 // Толстые выступы переднего кольца: четыре сектора между площадками.
 const seg=new T.Shape(),half=pi/4-.17;seg.absarc(0,0,55,-half,half,false);seg.absarc(0,0,46.4,half,-half,true);
 const ridge=new T.ExtrudeGeometry(seg,{depth:4.4,bevelEnabled:true,bevelThickness:1.6,bevelSize:1.6,bevelSegments:4,curveSegments:40});
 for(let i=0;i<4;i++){
  const a=pi/4+i*pi/2;put(cast,ridge,{p:[0,0,face-6],r:[0,0,a],...C});
  // Площадка 12/3/6/9 часов и её плечи.
  const b=i*pi/2,u=[Math.cos(b),Math.sin(b)];
  put(cast,G.rbox(15,12.4,6,1),{p:[u[0]*51.4,u[1]*51.4,face-8.4],r:[0,0,b],...C});
  for(const d of [-1,1]){
   const e=b+d*.185;put(cast,G.rbox(4.6,3.4,56,1.4),{p:[Math.cos(e)*59.6,Math.sin(e)*59.6,38.5],r:[0,0,e],...C});
   const f=b+d*.47;put(cast,G.rbox(4,3.4,40,1.4),{p:[Math.cos(f)*59.7,Math.sin(f)*59.7,46],r:[0,0,f],...C});
   put(cast,wall(61.4,58,3.4,Math.min(e,f),Math.max(e,f)),{p:[0,0,65],...C});
  }
  const g=b+pi/4;for(const d of [-1,1]){const f=g+d*.13;put(cast,G.rbox(4,3.2,42,1.4),{p:[Math.cos(f)*59.7,Math.sin(f)*59.7,45],r:[0,0,f],...C})}
  put(cast,wall(61.6,58,3.2,g-.15,g+.15),{p:[0,0,24.6],...C});
 }
 const la=-2.2,lx=Math.cos(la)*62.5,ly=Math.sin(la)*62.5;
 put(cast,G.rbox(10,10,10,2),{p:[lx,ly,11.4],r:[0,0,la],...C});
 R.zone='Стопорный винт';put(steel,G.lathe([[0,-9],[2,-9],[2,1],[3.4,1],[3.4,4.6],[1.7,4.6],[1.7,2.2],[0,2.2]],6),{p:[lx,ly,13],r:[-pi/2,0,0],...C});R.zone='';

 // ---------- Держатель блока электроники: стакан с защёлками, тыльная крышка с соединителями
 const hr=46.6,z0=18,z1=52;
 axial(shellGrey,G.lathe([[hr-2.4,z0],[hr-.8,z0],[hr,z0+1],[hr,z1-8],[hr+.9,z1-7],[hr+.9,z1-4.6],[hr-.6,z1-3],[hr-.6,z1],[hr-2.4,z1]]),0,E);
 for(const d of [22,68,112,158,202,248,292,338]){const a=d*pi/180;put(shellGrey,G.rbox(2.2,6.4,18,.8),{p:[Math.cos(a)*(hr+.7),Math.sin(a)*(hr+.7),32],r:[0,0,a],...E})}
 // Вентиляционные отверстия и окна соединителей.
 const rear=new T.Shape();rear.absarc(0,0,hr-2.4,0,2*pi,false);
 const tilt=pi/4,rot=(x,y,a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
 // Вид с тыла зеркален виду с лица: xт = −x.
 const quad=(x,y,w,h,a)=>[[-w/2,-h/2],[-w/2,h/2],[w/2,h/2],[w/2,-h/2]].map(([u,v])=>{const [p,q]=rot(u,v,a);return [-(x+p),y+q]});
 hole(rear,quad(-20,17,45,8.4,tilt));hole(rear,quad(27,-2,8.4,25,0));hole(rear,quad(-14,-31,15,6.4,-.3));
 for(let i=0;i<9;i++)for(let j=0;j<4;j++){const [p,q]=rot((i-4)*3.6,(j-1.5)*3.6,tilt);if(Math.abs(p-3+27)<99)hole(rear,[-(-3+p),2+q,1.05])}
 put(shellGrey,slab(rear,2),{p:[0,0,z0],...E});
 // Подписи клемм с тыла: порядок по с. 9–10.
 const REL=['FLT NO','FLT C','FLT NC','A2 NO','A2 C','A2 NC','A1 NO','A1 C','A1 NC'],PWR=['V+','V−','V−','4–20','PE'];
 const marks=loose(b=>{
  for(let i=0;i<9;i++){const [p,q]=rot((i-4)*4.9,-9.4,tilt);b.box(-20+p,17+q,9.4,3.2,.12,0xe6e9ea,{rot:45-90,label:REL[i],ink:'#20282c'})}
  PWR.forEach((t,i)=>b.box(17.4,7.8-i*4.9,9.6,3.4,.12,0xe6e9ea,{label:t,ink:'#20282c'}));
  b.cyl(15.4,-20.8,3.1,.2,0x20282c).box(15.4,-19.8,3.6,.5,.1,0xf2f4f4,{z:1}).box(15.4,-20.9,2.4,.5,.1,0xf2f4f4,{z:1}).box(15.4,-22,1.2,.5,.1,0xf2f4f4,{z:1}).box(15.4,-18.6,.5,2,.1,0xf2f4f4,{z:1});
 });marks.rotation.y=pi;marks.userData.whole=true;add(marks,mod,[0,0,z0+.4]);
 // Лицевая панель и скоба.
 const fr=43.6,facing=new T.Shape();facing.absarc(0,0,fr,0,2*pi,false);
 axial(plate,G.lathe([[0,z1+.4],[hr-1,z1+.4],[hr-1,z1+1.6],[fr,z1+3],[0,z1+3]]),0,{move:front,shell:true});
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
 const fg=new T.ShapeGeometry(facing,64),uv=fg.attributes.uv,fp=fg.attributes.position;
 for(let i=0;i<uv.count;i++)uv.setXY(i,fp.getX(i)/fr/2+.5,fp.getY(i)/fr/2+.5);
 const display=add(new T.Mesh(fg,new T.MeshBasicMaterial({map:texture,toneMapped:false})),front,[0,0,z1+3.06]);
 R.zone='Скоба';
 const arc=[];for(let i=0;i<=24;i++){const a=.16+(pi-.32)*i/24;arc.push(new T.Vector3(Math.cos(a)*45.4,Math.sin(a)*45.4,z1+4.6-Math.sin(a)*.8))}
 put(steel,new T.TubeGeometry(new T.CatmullRomCurve3(arc),64,.95,12),{move:front,shell:true});
 for(const d of [-1,1])put(steel,G.disc(2,3.4,.4,24),{p:[d*45.2,5.4,z1+3.4],r:[0,0,pi/2],move:front,shell:true});
 R.zone='';

 // ---------- Платы держателя. Расположение деталей условное
 const zl=z1-3,zm=36,zr=26;
 const pane=board({r:41,t:1.4,color:'green',seed:81,px:16,traces:90,name:'Плата дисплея'})
  .soic(0,24,{n:16,label:'LCD-ДРВ'}).soic(-24.6,23,{n:4,w:4,h:2.4,label:'ХОЛЛ',z:1.1}).soic(-24.2,-23,{n:4,w:4,h:2.4,label:'ХОЛЛ',z:1.1}).soic(24.2,-23,{n:4,w:4,h:2.4,label:'ХОЛЛ',z:1.1})
  .coil(18,18,{size:5,label:'100'}).header(0,-26,10,{shroud:false,z:6}).text(0,4,'ПЛАТА ДИСПЛЕЯ',2.2).text(0,0,'128 × 64',2).fill(26).build();
 pane.rotation.y=pi;add(pane,lcd,[0,0,zl-3.4]);
 add(loose(b=>{b.box(0,.6,66,36,4.2,0xc9cfd2,{z:zl-2.6}).box(0,.6,62,31,.4,0x8d957e,{z:zl+1.6,label:'LCD 128 × 64',ink:'#4a5340'});
  for(const [x,c] of [[-6,0xd8432f],[0,0xe8c51f],[6,0x2fb35a]])b.box(x,-24,3,2.4,1.4,0xeef1f2,{z:zl-2.6}).box(x,-24,1.8,1.6,.5,c,{z:zl-1.2})}),lcd);
 const main=board({r:42.5,t:1.6,color:'green',seed:83,px:18,traces:170,name:'Основная плата',holes:[[-29,24,1.6],[29,24,1.6],[-29,-24,1.6],[29,-24,1.6]]})
  .qfp(-14,12,{size:12,n:16,label:['MCU','32 бит']}).crystal(-29,10,{label:'8.000'}).soic(-15,27,{n:8,label:'FRAM'}).soic(7,26,{n:16,label:'HART-МОДЕМ'}).soic(17,10,{n:8,label:'ЦАП 4–20'}).soic(29,2,{n:8,rot:90,label:'ИЗОЛЯТОР'})
  .coil(20,-9,{size:8,label:'220'}).elcap(31,-12,{r:4,h:8,label:'100 35В'}).soic(6,-8,{n:8,label:'DC/DC'}).tant(-3,-20,{label:'47'}).soic(-24,-8,{n:8,rot:90,label:'СТАБ 3V3'}).ffc(0,-30,12,{pitch:1})
  .plug(-26,-24,4,{pitch:2,color:0x20262b}).led(12,18,{color:0x35e06b}).text(-12,1.6,'MCU / HART',2.2).fill(54).build();
 add(main,pcb,[0,0,zm]);
 add(loose(b=>{b.ribbon([[0,-30,zm+2],[0,-33,zm+3],[0,-34,zm+7],[0,-31,zl-7],[0,-27,zl-6]],12,0xe9ecee,12);for(const [x,y] of [[-29,24],[29,24],[-29,-24],[29,-24]])b.cyl(x,y,2.1,zl-zm-6.4,0xd2b25c,{z:zm+.8,metal:true});
  // Гнездо донгла регистратора данных.
  b.box(26,24,15,8,4,0x20262b,{z:zm+1,label:'ДОНГЛ'})}),pcb);
 const relays=board({r:42,t:1.6,color:'green',seed:85,px:16,traces:90,name:'Релейная плата',holes:[[-29,24,1.6],[29,24,1.6],[-29,-24,1.6],[29,-24,1.6]]});
 for(const [i,t] of ['РЕЛЕ FLT','РЕЛЕ A2','РЕЛЕ A1'].entries())relays.relay(-19+i*18,-14,{w:15,h:10,z:6,label:t});
 relays.soic(0,12,{n:8,label:'ДРАЙВЕР'}).optron(-14,24).optron(0,24).optron(14,24).text(0,3,'РЕЛЕЙНАЯ ПЛАТА',2.2).fill(24);
 add(relays.build(),rel,[0,0,zr]);

 // ---------- Соединители с тыла: колодка в держателе, фишка с винтами, провода
 const socket=loose(b=>{
  b.box(-20,17,46,8,4,0x1c2125,{rot:45,z:-1}).box(27,-2,8,26,4,0x1c2125,{z:-1}).box(-14,-31,14.4,6,5,0x1c2125,{rot:-17,z:-1});
  for(let i=0;i<5;i++){const [p,q]=rot((i-2)*2.5,0,-.3);b.box(-14+p,-31+q,.7,.7,4,0xe9bd57,{z:3.4,metal:true})}
 });socket.rotation.y=pi;add(socket,mod,[0,0,z0]);
 const term=(b,x,y,n,a,lift=0)=>{
  // Чёрная винтовая фишка: корпус, входы проводов, винты по краям.
  const L=n*4.9,at=(u,v)=>{const [p,q]=rot(u,v,a);return [x+p,y+q]},deg=a*180/pi;
  b.box(x,y,L+11,9.4,3,0x23282c,{rot:deg,z:3.4+lift}).box(x,y,L,10,9,0x15191c,{rot:deg,z:4+lift});
  for(let i=0;i<n;i++){const u=(i-(n-1)/2)*4.9,[p,q]=at(u,1.8),[c,d]=at(u,-2.6);b.cyl(p,q,1.7,.5,0xc9cfd3,{z:12.9+lift,metal:true}).box(p,q,2.6,.5,.1,0x20262b,{rot:deg,z:13.4+lift});b.box(c,d,3.2,3,.1,0x050708,{rot:deg,z:13+lift})}
  for(const d of [-1,1]){const [p,q]=at(d*(L/2+3),0);b.cyl(p,q,1.9,1.4,0xc9cfd3,{z:6.4+lift,metal:true}).box(p,q,3,.5,.1,0x20262b,{rot:deg,z:7.8+lift})}
 };
 // Фишки построены в осях «вид с тыла»: x зеркальный, z наружу назад.
 const flip=g=>{const o=new T.Group();g.rotation.y=pi;g.position.z=z0;o.add(g);return o};
 R.zone='Соединитель реле';add(flip(loose(b=>term(b,-20,17,9,tilt))),plugM);R.zone='';
 // Положения: 0 — вставлен, 1 — держатель вынут, провода вытянуты, 2 — фишка снята и лежит в основании.
 const PULL=74,hues=['red','black','grey','yellow','green'];
 const power=bend('Соединитель питания и сигнала',3,(b,k)=>{
  const dz=[0,PULL,-4][k],dx=k===2?16:0,x0=-27+dx,yy=-2,zc=z0+dz;
  b.box(x0,yy,9.4,35.5,3,0x23282c,{z:zc-6.4}).box(x0,yy,10,24.5,9,0x15191c,{z:zc-13});
  for(const d of [-1,1])b.cyl(x0,yy+d*15.2,1.9,1.4,0xc9cfd3,{z:zc-7.8,metal:true});
  hues.forEach((c,i)=>{if(i===2)return;const y=yy+(2-i)*4.9,a=i*1.5,cy=Math.cos(a)*2.4,cz=gy+Math.sin(a)*2.4;b.cyl(x0-1.8,y,1.7,.5,0xc9cfd3,{z:zc-13.4,metal:true});
   b.wire([[x0+2.6,y,zc-11.5],[x0+2.8,y,zc-16],[x0+8,y*.9,zc-(k===1?30:18)],[k===1?4:-2,y*.7+cy*.3,k===1?22:-19+i],[k===1?22:18,cy*1.5,k===1?-4:cz],[34,cy,cz],[44,cy,cz],[58,cy,cz]],wire[c],.95)});
 });
 const plug=bend('Разъём сенсора',3,(b,k)=>{
  const dz=[0,PULL,-6][k],x0=14-(k===2?4:0),y0=-31+(k===2?-4:0),zc=z0+dz;
  b.box(x0,y0,13,5.4,6.4,0xe9e6da,{rot:17,z:zc-10}).box(x0,y0-2.9,5,1,6.8,0xd3cfc0,{rot:17,z:zc-9});
  ['red','black','yellow','green','white'].forEach((c,i)=>{const j=i-2,a=i*1.257,ax=Math.cos(a)*2.6,az=gy+Math.sin(a)*2.6,[p,q]=rot(j*2.4,0,.3);
   b.wire([[x0+p,y0+q,zc-9],[x0+p,y0+q,zc-13],[x0*.7+j,y0-2,zc-(k===1?34:17)],[k===1?6:4+j,-38,k===1?16:-18+j],[ax,-47,az],[ax,-56,az],[ax,-68,az],[ax,-74,az]],wire[c],.72)});
 });

 // ---------- ИК-сенсор: резьба ¾", шестигранник, корпус с метками, электроника, оптика
 const at=(mat,geo,y,o={})=>put(mat,geo,{p:[0,y,gy],...o}),Q={move:sen,shell:true};
 R.zone='ИК-сенсор';
 at(steel,G.lathe([[8,-49],...thread(13,-49,-66),[11.6,-67],[8,-67]]),0,Q);
 at(steel,G.lathe([[8,-66.6],[17,-66.6],[18.4,-68],[18.4,-139],[17.2,-140],[16.4,-140],[16.4,-72],[8,-72]]),0,Q);
 at(steel,G.disc(20.4,13,.9,6,18.2),-75,Q);at(steel,G.tube(18.7,18.2,.8),-83,Q);at(dark,G.tube(18.5,18,.7),-130.4,Q);
 // Красные шильды с метками «↑S» и «↓0» — места магнитного ключа.
 const wrap=(y,h,paint)=>{
  const c=document.createElement('canvas');c.width=2048;c.height=Math.round(2048*h/(2*pi*18.55));const g=c.getContext('2d');paint(g,c.width,c.height);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  const m=new T.Mesh(new T.CylinderGeometry(18.55,18.55,h,96,1,true,pi),new T.MeshStandardMaterial({map,roughness:.45,transparent:true,clippingPlanes:steel.clippingPlanes,clipIntersection:true}));m.userData.paint=true;add(m,sen,[0,y,gy]);
 };
 const red=(box,small)=>(g,w,h)=>{
  g.fillStyle='#d5372c';for(let i=0;i<3;i++){const x=i*w/3+18;g.beginPath();g.roundRect(x,4,w/3-36,h-8,14);g.fill();
   g.strokeStyle=g.fillStyle='#1d1412';g.lineWidth=7;const m=x+w/3-36;g.strokeRect(m-330,h*.14,290,h*.46);
   const ax=m-255,ay=h*.37,d=box[0]==='↑'?-1:1;g.beginPath();g.moveTo(ax,ay+d*42);g.lineTo(ax-30,ay+d*4);g.lineTo(ax-11,ay+d*4);g.lineTo(ax-11,ay-d*38);g.lineTo(ax+11,ay-d*38);g.lineTo(ax+11,ay+d*4);g.lineTo(ax+30,ay+d*4);g.fill();
   g.font='600 92px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(box[1],m-130,ay+4);g.font='600 40px Arial,sans-serif';g.fillText(small,m-185,h*.8);
   g.textAlign='left';g.font='700 44px Arial,sans-serif';g.fillText('Ex d IIC',x+24,h*.3);g.font='600 34px Arial,sans-serif';g.fillText('DSIR',x+24,h*.62);g.fillStyle='#d5372c'}
 };
 wrap(-92,17,red(['↑','S'],'−40 °C … +65 °C'));wrap(-121,17,red(['↓','0'],'IR · CH₄'));
 wrap(-106.5,11,(g,w,h)=>{g.fillStyle='#4a4f52c0';g.font='600 46px Arial,sans-serif';for(let i=0;i<3;i++)['ИК-СЕНСОР','Не вскрывать','под напряжением'].forEach((t,j)=>g.fillText(t,i*w/3+60,52+j*52))});
 // Внутри: круглые платы на стойках, лампы и приёмники смотрят вниз через окно.
 const stack=(y,fill)=>{const g=loose(fill);g.rotation.x=pi/2;return add(g,sen,[0,y,gy])};
 const round=(y,seed,fill,name)=>{const b=board({r:15.4,t:1.2,px:30,traces:36,seed,color:'green',name});fill(b);const g=b.build();g.rotation.x=pi/2;return add(g,sen,[0,y,gy])};
 round(-80,91,b=>b.soic(0,5,{n:8,label:'СТАБ'}).coil(-6,-5,{size:5,label:'100'}).tant(6,-5,{label:'22'}).fill(8),'Плата питания сенсора');
 round(-97,92,b=>b.qfp(0,0,{size:9,n:10,label:['MCU','DSP']}).crystal(9,8,{label:'8.000'}).soic(-8,9,{n:4,w:4,h:2.4,label:'ХОЛЛ',z:1.1}).fill(8),'Плата обработки сенсора');
 round(-114,93,b=>b.soic(0,8,{n:8,label:'АЦП'}).soic(-7,0,{n:8,rot:90,label:'ОУ'}).soic(7,0,{n:8,rot:90,label:'ОУ'}).soic(0,-9,{n:4,w:4,h:2.4,label:'ХОЛЛ',z:1.1}).fill(6),'Плата усилителей сенсора');
 stack(-80,b=>{for(let i=0;i<3;i++){const a=2*pi*i/3+.5;b.cyl(Math.cos(a)*13,Math.sin(a)*13,1.3,50,0xd2b25c,{z:0,metal:true})}for(let i=0;i<6;i++)b.cyl((i-2.5)*2,-12.4,.32,34,0xe9bd57,{z:0,metal:true})});
 at(resin,G.disc(16.2,6,.3,64),-129);
 stack(-126,b=>{for(const s of [-1,1]){b.cyl(s*3.6,-7,2.7,7,0xc9ced2,{z:0,metal:true}).cyl(s*3.6,-7,2.1,.8,0xffb45a,{z:7});b.cyl(s*3.6,7,3.1,6.4,0xb9c0c5,{z:0,metal:true}).box(s*3.6,7,3,3,.3,0x37265c,{z:6.4})}});
 at(M.glass({transmission:0,opacity:.28,color:0xcfe6f2,depthWrite:false}),G.disc(15.6,1.8,.2),-137.4);at(rubber,G.tube(16.4,15.6,1.8),-137.4);
 R.zone='';
 // Корзина: чёрный каркас с окнами, белый фильтр, зеркало на дне, штуцер калибровочного шланга.
 const K={move:cage,shell:true},grid=(mat,geo,y,o)=>at(mat,geo,y,{move:cage,...o});
 grid(black,G.lathe([[16.6,-138],[18.8,-138],[18.8,-150],[16.6,-151]]),0,K);
 for(let i=0;i<5;i++){const a=2*pi*i/5+pi/2+pi/5;put(black,G.rbox(4.4,54,8.4,1.2),{p:[Math.cos(a)*17,-174,gy+Math.sin(a)*17],r:[0,-a,0],...K})}
 grid(black,G.lathe([[0,-201],[15,-201],[17.6,-199.4],[18.8,-197],[18.8,-195],[0,-195]]),0,K);
 grid(black,G.lathe([[1.4,-201],[3.6,-201],[3.6,-205],[4.4,-207.4],[3.2,-207.4],[4.2,-211],[3,-211],[3.8,-214.6],[2.6,-216.6],[1.4,-216.6]]),0,K);
 grid(ptfe,G.lathe([[13.4,-140.4],[15.4,-140.4],[15.4,-195],[13.4,-195]]),0,K);
 grid(mirror,G.lathe([[0,-193.4],[4,-193],[9,-191.6],[13,-189],[13.2,-194.8],[0,-194.8]]),0,{});
 // Луч: от ламп вниз к зеркалу и обратно к приёмникам. Путь условный.
 R.zone='ИК-сенсор';
 for(const [za,zb,ya,yb] of [[-7,-1,-134,-192.4],[1,7,-192.4,-133]]){const h=Math.hypot(ya-yb,za-zb),m=new T.Mesh(new T.CylinderGeometry(1.3,1.3,h,16),beam);m.rotation.x=Math.atan2(zb-za,yb-ya);m.userData.beam=true;add(m,cage,[0,(ya+yb)/2,gy+(za+zb)/2])}
 R.zone='';
 R.merge();

 // ---------- Подписи, поток газа, список деталей
 label('Крышка',[-44,30,66],lid,0,'solid explode');label('Основание',[-60,-30,-48],v0,0,'solid explode');label('Кабельный ввод',[72,0,gy],v0,1,'solid');label('Винт заземления',[0,64,-32],v0,1,'solid');
 label('Лицевая панель',[-24,24,56],front,0,'explode');label('Дисплей',[14,10,51],lcd,1,'explode');label('Основная плата',[-16,14,38],pcb,0,'cut explode');label('Релейная плата',[10,-12,28],rel,1,'cut explode');label('Держатель',[30,-34,30],mod,1,'cut explode xray');
 label('ИК-сенсор',[0,-100,gy+18],sen,0,'solid explode xray');label('Ключ: ↓0',[0,-121,gy+18],sen,1,'solid');label('Корзина с фильтром',[0,-176,gy+18],cage,0,'solid explode');label('Штуцер ПГС',[0,-210,gy],cage,1,'solid explode');
 label('Питание и 4–20 мА',[-27,-2,6],v0,0,'xray');label('Плата обработки',[0,-97,gy],sen,1,'cut');label('Лампы',[0,-130,gy-7],sen,0,'cut');label('Приёмники',[0,-130,gy+7],sen,1,'cut');label('Фильтр',[0,-165,gy+14],cage,1,'cut');label('Зеркало',[0,-192,gy],cage,0,'cut');label('Разъём сенсора',[14,-31,10],v0,1,'cut xray');
 const lanes=12,st=MachineKit.stream(body,{lanes,per:7,r:.8,len:1.2,color:0x5dffda,fast:0x5dffda,round:3,seed:17});
 const flow=l=>{const a=l*2.4,k=.35+.65*Math.sqrt((l+.5)/lanes),y=-146-l%6*8,p=(q,yy)=>[Math.cos(a)*q,yy,gy+Math.sin(a)*q];return [p(40,y-14),p(28,y-5),p(19,y),p(14.4,y-.6),p(9*k,y-4),p(5*k,y-9)]};
 const gas=[(q,dt)=>st.update(dt*.45,q,flow,{scale:.55+.6*Math.min(1,q),swirl:()=>.9,key:1})];
 const names=new Map([[lid,'Крышка'],[mod,'Держатель блока электроники'],[pcb,'Основная плата'],[rel,'Релейная плата'],[lcd,'Плата дисплея'],[front,'Лицевая панель'],[sen,'ИК-сенсор'],[cage,'Корзина с фильтром'],[v0,'Основание корпуса']]);
 const groups=new Map(),rest=o=>{const p=parts.find(p=>p.obj===o);return p.at.map((v,i)=>v-o.position.getComponent(i))};
 for(const p of parts){if(p.obj.userData.beam)continue;const n=p.zone||names.get(p.move);groups.set(n,[...(groups.get(n)||[]),p.obj])}
 const order=['Блок электроники в сборе','Основная плата','Релейная плата','Плата дисплея','ИК-сенсор','Корзина с фильтром','Соединитель питания и сигнала','Соединитель реле','Разъём сенсора','Лицевая панель','Скоба','Держатель блока электроники','Стопорный винт','Крышка','Основание корпуса'];
 const of=(...m)=>parts.filter(p=>m.includes(p.move)&&!p.zone).map(p=>p.obj),by=n=>parts.filter(p=>p.zone===n&&!p.obj.userData.beam).map(p=>p.obj);
 const relayPlug=by('Соединитель реле'),module=[...of(mod,pcb,rel,lcd,front),...by('Скоба')];
 groups.set(order[0],module);
 const items=[...groups].map(([name,objs])=>({name,objs,rest,assembly:name===order[0]})).sort((a,b)=>order.indexOf(a.name)-order.indexOf(b.name));

 // ---------- План разборки: с. 9 и 27
 const inside='В РЭ держатель не вскрывают, его устройство показано условно.';
 const steps=[
  {id:'lock',name:'Стопорный винт',objs:by('Стопорный винт'),kind:'screw',axis:[0,0,-1],turns:5,out:12,move:[-20,-22,-10],away:[-128,-60,10],text:'Ослабьте стопорный винт крышки.'},
  {id:'lid',name:'Крышка',objs:of(lid),kind:'thread',axis:[0,0,1],pivot:[0,0,0],turns:6,out:22,move:[0,0,84],away:[-168,30,20],turn:[0,2.45,0],needs:['lock'],moves:[lid],text:'Свинтите крышку. При сборке — до упора, не менее 30 Н·м.'},
  {id:'module',name:'Держатель с блоком электроники',objs:module,also:relayPlug,kind:'slide',move:[0,0,PULL],ms:1500,needs:['lid'],moves:[mod,pcb,rel,lcd,front],on:t=>{power.set(t);plug.set(t)},text:'Поднимите скобу и выньте держатель. Он остаётся на проводах, соединители — с тыла.'},
  {id:'sensorPlug',name:'Разъём сенсора',objs:by('Разъём сенсора'),kind:'slide',on:t=>t&&plug.set(1+t),needs:['module'],text:'Отсоедините кабель сенсора от гнезда на тыле блока.'},
  {id:'power',name:'Соединитель питания и сигнала',objs:by('Соединитель питания и сигнала'),kind:'slide',on:t=>t&&power.set(1+t),needs:['module'],text:'Ослабьте два винта и отсоедините 5-контактный соединитель: V+, V−, V−, 4–20 мА, PE.'},
  {id:'relay',name:'Соединитель реле',objs:relayPlug,kind:'plug',axis:[0,0,-1],out:10,move:[0,0,-26],away:[150,-60,30],turn:[0,2.5,0],needs:['module'],text:'Отсоедините 9-контактный соединитель реле: FLT, A2, A1, у каждого NO, C, NC.'},
  {id:'table',name:'Блок электроники: на стол',objs:module,kind:'lift',move:[0,0,26],away:[150,70,-10],turn:[0,2.75,0],needs:['sensorPlug','power','relay'],moves:[],text:'Отложите держатель с блоком электроники в сторону. С тыла — гнёзда соединителей, порядок клемм и вентиляционные отверстия.'},
  {id:'front',name:'Лицевая панель со скобой',objs:[...of(front),...by('Скоба')],kind:'lift',move:[0,0,30],away:[-240,130,20],ride:false,needs:['table'],text:'Снимите лицевую панель. '+inside},
  {id:'lcd',name:'Плата дисплея',objs:of(lcd),kind:'plug',axis:[0,0,1],out:10,move:[0,0,28],away:[-142,130,20],ride:false,needs:['front'],text:'Снимите плату дисплея с шлейфа. '+inside},
  {id:'main',name:'Основная плата',objs:of(pcb),kind:'lift',move:[0,0,40],away:[-46,130,20],ride:false,needs:['lcd'],text:'Выньте основную плату. '+inside},
  {id:'relays',name:'Релейная плата',objs:of(rel),kind:'lift',move:[0,0,52],away:[50,130,20],ride:false,needs:['main'],text:'Выньте релейную плату. '+inside},
  {id:'cage',name:'Корзина с фильтром',objs:of(cage),kind:'slide',move:[0,-66,0],away:[-84,-30,0],moves:[cage],text:'Снимите корзину с фильтром вниз. Условно: сверяйте с руководством на сенсор.'},
  {id:'sensor',name:'ИК-сенсор',objs:by('ИК-сенсор').concat(of(sen)),kind:'thread',axis:[0,-1,0],pivot:[0,0,gy],turns:6,out:20,move:[0,-60,0],away:[92,-40,0],needs:['sensorPlug','cage'],moves:[sen],text:'Вывинтите сенсор, провода выходят через резьбовой ввод. Новый ввинчивают не менее чем на 5 витков, 30 Н·м: от этого зависит взрывозащита.'}];
 const plan={id:'polytron',steps,prep:'снимите питание или убедитесь, что зона безопасна',source:'РЭ Dräger Polytron 8200/8310, с. 5, 9–10, 27, 29'};
 return {plan,body,gas,parts,items,face:canvas,texture,display,labels,bottom:-217,top:75};
}
