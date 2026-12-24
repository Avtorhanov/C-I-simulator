/*
 * Блоки концевых выключателей, мм, Y вверх, y = 0 — опорная плоскость корпуса, вал по оси Y; масштаб .001 м.
 * by2m11 — РЭ I.BY.25.1, разд. 8: 147 × 134, корпус с куполом 113, вал Ø9,5 с хвостовиком Ø5, выступ 28, лапы 30 × 80 / 130, вводы 3/4″ NPT;
 *   состав — рисунок «Устройство», разд. 6 и 10: клеммник на 8, два выключателя один над другим, кулачки красный и жёлтый, силиконовые кольца.
 * lsb3060 — LSB-3000, разд. 2 и 10: 134 × 134, высота 132, купол 61 × 36, ось вводов 25, крепление 4 × M6 на Ø50. Датчик M12 × 34 мм.
 * Условно: толщины стенок, внутренние размеры, места датчиков, форма кулачков, разводка проводов, кронштейн и муфта.
 * Разрез: плоскость через ось вала, передняя половина корпуса снята, начинка целая.
 */
function switchboxView(canvas){
 const T=THREE,{GEO:G,MAT:M,studioEnvironment,section}=MachineKit,pi=Math.PI,rad=pi/180,v0=[0,0,0];
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 renderer.localClippingEnabled=true;renderer.toneMapping=T.ACESFilmicToneMapping;
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.005,6);
 scene.environment=studioEnvironment(renderer,'night');
 for(const [c,p,x,y,z] of [[0xfff6e8,2.3,-3,6,5],[0xb5dcff,2.2,4,3,-4]]){const l=new T.DirectionalLight(c,p);l.position.set(x,y,z);scene.add(l)}
 scene.add(new T.HemisphereLight(0xe4f6ff,0x768cae,.7));
 // Корпусные детали режутся плоскостью, начинка остаётся целой.
 const whole=m=>{m.clippingPlanes=null;m.side=T.FrontSide;return m};
 const steel=M.stainless({roughness:.42,cap:0xb9c6cf}),rubber=M.satin({color:0xb8321f,cap:0xd2503a}),black=M.plastic({color:0x15191e,cap:0x4a5866}),hose=M.rubber({cap:0x3b4650}),
  glass=M.glass({transmission:0,color:0xdcecf5,opacity:.17,depthWrite:false,roughness:.08}),
  inSteel=whole(M.aluminium({color:[.74,.76,.78],roughness:.46})),inBlack=whole(M.plastic({color:0x171b20})),inGrey=whole(M.steelDark({})),inRed=whole(M.satin({color:0xc4261d})),inYellow=whole(M.satin({color:0xe9a912})),inBlue=whole(M.satin({color:0x2c55b8})),inRubber=whole(M.satin({color:0xb8321f})),inWhite=whole(M.satin({color:0xf0efe9})),grey=whole(M.aluminium({roughness:.5}));
 // Детали из конструктора плат без текстолита: клеммник и провода.
 function loose(fill){const b=MachineKit.board({w:1,h:1,px:1,traces:0});fill(b);const g=b.build(),p=g.children[0];g.remove(p);p.geometry.dispose();return g}
 // Плоский контур в плане (x, z), выдавленный вверх от y0 на высоту h.
 const plan=(shape,y0,h,bevel=0)=>new T.ExtrudeGeometry(shape,{depth:h-2*bevel,bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel,bevelOffset:-bevel,bevelSegments:2,curveSegments:48}).rotateX(pi/2).translate(0,y0+h-bevel,0);
 const circle=(x,y,r)=>{const p=new T.Path();p.absarc(x,y,r,0,2*pi,true);return p};
 const poly=pts=>{const s=new T.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s};
 function picture(w,h,k,draw){const c=document.createElement('canvas');c.width=w*k;c.height=h*k;const g=c.getContext('2d');g.scale(k,k);draw(g);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
 function plateMap(w,h,rows,ink,paper){return picture(w,h,12,g=>{
  g.fillStyle=paper;g.fillRect(0,0,w,h);g.strokeStyle=ink;g.lineWidth=.35;g.strokeRect(1,1,w-2,h-2);g.fillStyle=ink;g.textBaseline='middle';
  rows.forEach(([text,size,bold],i)=>{g.font=(bold?700:500)+' '+size+'px Arial,sans-serif';g.textAlign='center';g.fillText(text,w/2,(i+.7)*h/(rows.length+.4),w-6)})})}
 // Барабан индикатора: четыре сектора, надписи по окружности и сверху.
 function drum(r0,r1,h,open,names){
  const shut='#c62a20',side=picture(400,64,2.5,g=>{for(let i=0;i<4;i++){const o=i%2;g.fillStyle=o?open:shut;g.fillRect(i*100,0,100,64);g.fillStyle=o&&open==='#f0bd1b'?'#17191c':'#fff';g.font='700 19px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(names[o],i*100+50,34,92)}}),
   top=picture(64,64,8,g=>{for(let i=0;i<4;i++){g.fillStyle=i%2?open:shut;g.beginPath();g.moveTo(32,32);g.arc(32,32,32,i*pi/2,(i+1)*pi/2);g.fill()}});
  // Середина сектора смотрит вдоль x и z: в окнах видна одна надпись.
  const o=new T.Mesh(new T.CylinderGeometry(r1,r0,h,96,1,false,-pi/4),[new T.MeshStandardMaterial({map:side,roughness:.5}),new T.MeshStandardMaterial({map:top,roughness:.5}),inBlack]);
  return o;
 }
 // Кулачок по той же формуле радиуса, что и в модели.
 function cam(id,k,h,mat){
  const {base,lobe}=SwitchBox.CAM[id],s={id,camC:0,camO:0,camP:0},sh=new T.Shape(),n=180;
  for(let i=0;i<=n;i++){const a=i*2*pi/n,r=SwitchBox.radius(s,k,-a/rad);i?sh.lineTo(r*Math.cos(a),-r*Math.sin(a)):sh.moveTo(r,0)}
  sh.holes.push(circle(0,0,4.8));
  return new T.Mesh(plan(sh,-h/2,h),mat);
 }
 function build(id){
  const lsb=id==='lsb3060',body=new T.Group();body.scale.setScalar(.001);scene.add(body);
  const parts=[],labels=[],live={levers:[],cams:[]};
  const paint=M.paint({color:lsb?0x14181d:0x174a96,cap:0xaab8c2,roughness:lsb?.5:.36,clearcoat:lsb?.25:.6});
  // move — смещение разноса, lid — деталь уходит вместе с крышкой, spin — вращается: 'shaft' | 'disc' | 'drive'.
  function part(name,move,list,o={}){
   const g=new T.Group();g.name=name;for(const m of list)g.add(m);body.add(g);const p={name,obj:g,move,...o};parts.push(p);return g;
  }
  const mesh=(mat,geo,p=v0,r=v0)=>{const m=new T.Mesh(geo,mat);m.position.set(...p);m.rotation.set(...r);return m};
  const label=(text,p,part,right,modes)=>labels.push({text,p,part,right,modes});
  const X=[0,0,-pi/2];
  // Высоты по чертежам: приливы, разъём, купол крышки, окно.
  const H=lsb?{boss:5,split:62,lo:56,hi:69,dome:95,win:95,top:132}:{boss:8,split:49.5,lo:43,hi:56,dome:79,win:92,top:113};
  const R=lsb?59.5:61,cave=lsb?53:53;
  const lidMove=[150,lsb?28:36,0],drumMove=[150,lsb?72:78,0],capMove=[150,lsb?112:114,0],shaftMove=[-116,lsb?78:70,0],guts=[0,lsb?96:80,0],foot=[0,-44,0],drive=[0,-74,0];

  // ---------- Корпус: чаша с дном, фланец разъёма, площадки вводов и шильда
  const shell=[mesh(paint,G.lathe([[7.2,0],[lsb?34:36,0],[lsb?34:36,H.boss],[R-4,H.boss],[R,H.boss+4],[R,H.lo+1],[cave,H.lo+1],[cave,H.boss+8],[cave-3,H.boss+6],[7.2,H.boss+6]]))];
  const ears=lsb?[[49.5,49.5],[-49.5,49.5],[-49.5,-49.5],[49.5,-49.5]]:[[52,47],[-52,47],[-52,-47],[52,-47]];
  function flange(y0,h,bore){
   const s=new T.Shape();
   if(lsb){const a=67,b=38;poly([[-b,-a],[b,-a],[57,-57],[a,-b],[a,b],[57,57],[b,a],[-b,a],[-57,57],[-a,b],[-a,-b],[-57,-57]]).getPoints().forEach((p,i)=>i?s.lineTo(p.x,p.y):s.moveTo(p.x,p.y));s.closePath()}
   else{const n=240;for(let i=0;i<=n;i++){const a=i*2*pi/n;let r=65.5;for(const [x,z] of ears){const d=Math.hypot(x,z),t=Math.atan2(z,x),e=a-t,q=d*Math.sin(e);if(Math.cos(e)>0&&Math.abs(q)<9)r=Math.max(r,d*Math.cos(e)+Math.sqrt(81-q*q)-3)}i?s.lineTo(r*Math.cos(a),r*Math.sin(a)):s.moveTo(r,0)}}
   s.holes.push(circle(0,0,bore));return plan(s,y0,h,1.2);
  }
  shell.push(mesh(paint,flange(H.lo,H.split-H.lo-.25,cave)));
  // Плоская грань: у LSB спереди шильд и по бокам вводы, у BY вводы на левой грани.
  if(lsb){
   const s=new T.Shape(),q=8*rad,r=R-1.5;s.moveTo(-62,67);s.lineTo(62,67);s.lineTo(62,r*Math.sin(q));s.lineTo(r*Math.cos(q),r*Math.sin(q));s.absarc(0,0,r,q,pi-q,false);s.lineTo(-62,r*Math.sin(q));s.closePath();
   shell.push(mesh(paint,plan(s,H.boss+1,H.lo-H.boss-2,1.5)));
   for(const [d,z] of [[1,41],[-1,41],[-1,0]])shell.push(mesh(paint,G.tube(17,10,d>0||z?12:14),[d*61,25,z],X));
  }else{
   const s=new T.Shape(),q=48*rad,r=R-1.5;s.moveTo(-72,-40);s.lineTo(-72,40);s.lineTo(-r*Math.cos(q),r*Math.sin(q));s.absarc(0,0,r,pi-q,pi+q,false);s.closePath();
   shell.push(mesh(paint,plan(s,H.boss+1,H.lo-H.boss-2,1.5)));
   for(const z of [-21,21])shell.push(mesh(paint,G.tube(17.5,13.5,3),[-73,25.5,z],X));
   shell.push(mesh(paint,G.rbox(4,30,62,1.5),[61.5,25,0]));
  }
  shell.push(mesh(steel,G.disc(4,3,.4,6),lsb?[60,H.lo-10,-22]:[-22,25,-63],lsb?X:[pi/2,0,0]));
  part('Корпус',v0,shell,{});
  part('Уплотнение разъёма',[0,40,0],[mesh(rubber,new T.TorusGeometry(cave+2.2,1.3,12,120),[0,H.split-.1,0],[pi/2,0,0])]);
  const rows=lsb?[['БЛОК КОНЦЕВЫХ ВЫКЛЮЧАТЕЛЕЙ',4,1],['LSB-3060-I7AE3NN',4.6,1],['3 × NJ4-12GK-SN · 8,2 В · 4 мм',3.6],['1Ex d IIC T6…T4 Gb X',3.6],['−50…+80 °C · M20 × 1,5',3.6]]:[['БЛОК КОНЦЕВЫХ ВЫКЛЮЧАТЕЛЕЙ',3.6,1],['BY-2M11 · 2 × SPDT',4,1],['1Ex ia IIC T6/T4 Gb X · IP67',3.2],['Ui 30 В · Ii 200 мА · Pi 34 мВт',3.2],['−63…+55 °C (T6)',3.2]];
  const pw=lsb?92:58,ph=lsb?38:26,tag=new T.MeshStandardMaterial({map:plateMap(pw,ph,rows,lsb?'#1c2024':'#ffffff',lsb?'#c3c4bf':'#2a50b0'),roughness:.55,metalness:.1});
  const face=mesh(tag,new T.PlaneGeometry(pw,ph),lsb?[0,29,67.4]:[63.8,25,0],lsb?v0:[0,pi/2,0]);
  part('Шильд',lsb?[0,0,34]:[30,-20,0],[face,...(lsb?[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>mesh(steel,G.disc(1.8,1,.3,20),[a*(pw/2-3.5),29+b*(ph/2-3.5),67.6],[pi/2,0,0])):[])],{whole:true});

  // ---------- Вводы: гайка, корпус ввода, металлорукав; неиспользуемое отверстие закрыто заглушкой
  function gland(d,y,z,x){
   const at=k=>[d*(x+k),y,z];
   const h=[];for(let i=0;i<9;i++)h.push([8.4,24+i*4.2],[9.8,25.4+i*4.2],[9.8,26.6+i*4.2],[8.4,28+i*4.2]);
   return [mesh(steel,G.disc(13.6,5,.8,6),at(2.6),X),mesh(steel,G.disc(15,17,1.2,6),at(13.6),X),mesh(hose,G.lathe([[0,20],...h,[0,h.at(-1)[1]]],48),[d*x,y,z],[0,0,-d*pi/2])];
  }
  const plug=(d,y,z,x)=>[mesh(steel,G.disc(13,4,.8,64),[d*(x+2),y,z],X),mesh(steel,G.disc(7,6,.6,6),[d*(x+6),y,z],X)];
  part('Кабельный ввод',lsb?[46,0,0]:[-46,0,0],lsb?gland(1,25,41,67):gland(-1,25.5,21,74.5));
  if(lsb){part('Второй кабельный ввод',[-46,0,0],gland(-1,25,41,67));part('Заглушка',[-34,0,-18],plug(-1,25,0,68))}else part('Заглушка',[-34,0,-18],plug(-1,25.5,-21,74.5));

  // ---------- Крышка с винтами
  const lid=[mesh(paint,flange(H.split+.25,H.hi-H.split,cave)),mesh(paint,lsb?
    G.lathe([[7,95],[36,95],[44,92],[55,80],[59,70],[59,66],[cave,66],[52,76],[42,86],[35,89],[7,89]]):
    G.lathe([[7,82],[29,82],[31,79],[46,78.5],[57,70],[62,57],[62,54],[cave,54],[51,66],[42,72],[7,74]]))];
  if(lsb){for(let q=0;q<4;q++)for(let i=-2;i<=2;i++){const a=q*pi/2,c=i*6.6;lid.push(mesh(paint,G.rbox(3,17,13,1.2),[Math.cos(a)*51.5+Math.sin(a)*c,81,-Math.sin(a)*51.5+Math.cos(a)*c],[0,a+pi/2,0]))}}
  part('Крышка',lidMove,lid,{lid:1});
  const bolt=[];for(const [x,z] of ears){bolt.push(mesh(steel,G.lathe([[0,0],[2.6,0],[2.6,20],[5,20],[5,26],[4.4,26.6],[2.4,26.6],[2.4,23.4],[0,23.4]],40),[x,H.hi-20+.2,z]),mesh(steel,G.tube(6,2.8,1),[x,H.hi+.5,z]))}
  part('Винты крышки',[lidMove[0],lidMove[1]+34,0],bolt,{lid:1});

  // ---------- Индикатор: барабан на валу, колпак с двумя тёмными секторами
  const dr=lsb?25:22,db=lsb?98:94,dh=lsb?28:14.5,D=drum(dr,dr-(lsb?1:3),dh,lsb?'#f0bd1b':'#1d8f45',lsb?['CLOSE','OPEN']:['ЗАКРЫТО','ОТКРЫТО']);D.position.y=db+dh/2;
  part('Диск индикатора',drumMove,[D],{lid:1,spin:'disc'});
  const w=lsb?30.5:28.5,wt=lsb?28.5:24.5,b=H.win,t=H.top;
  const cap=[mesh(glass,G.lathe([[w,b],[wt,t-3],[wt-3,t],[0,t],[0,t-2],[wt-4,t-2],[wt-2.2,t-4],[w-2.4,b]],96))];
  for(const a of [pi/4,5*pi/4])cap.push(mesh(black,G.lathe([[w+.25,b+1],[wt+.25,t-3],[wt-3,t+.2],[4,t+.2],[4,t-.2],[wt-3,t-.2],[wt-.2,t-3.2],[w-.2,b+1]],40,{phi0:a,phiLen:pi/2})));
  if(lsb)cap.push(mesh(black,G.tube(36,27,3.4),[0,96.6,0]));
  else{const s=poly([[-20,-32],[20,-32],[32,-20],[32,20],[20,32],[-20,32],[-32,20],[-32,-20]]);s.holes.push(circle(0,0,26.4));cap.push(mesh(M.aluminium({roughness:.4,cap:0xb9c6cf}),plan(s,82,10,1)))}
  for(let i=0;i<4;i++){const a=pi/4+i*pi/2,q=lsb?33:34;cap.push(mesh(steel,G.disc(3,2.6,.5,24),[Math.cos(a)*(lsb?33:33.5),(lsb?99:93),Math.sin(a)*q*(lsb?1:1)]))}
  part('Колпак индикатора',capMove,cap,{lid:1,cap:1});

  // ---------- Вал с кулачками
  const top=lsb?121:104,shaft=[mesh(inSteel,G.lathe([[0,-28],[2.5,-28],[2.5,-20.5],[4.75,-20],[4.75,-4],[4.1,-3.4],[4.1,-1.8],[4.75,-1.2],[4.75,top-12],[3.4,top-11],[3.4,top],[0,top]],64)),mesh(inSteel,G.rbox(4,8,7.6,.4),[0,-23.8,0])];
  for(const y of [-2.6,H.dome-6])shaft.push(mesh(inRubber,new T.TorusGeometry(4.6,1,10,48),[0,y,0],[pi/2,0,0]));
  part('Вал',shaftMove,shaft,{spin:'shaft'});
  const level=lsb?[25,41,57]:[26,38],colors=lsb?[inBlue,inRed,inYellow]:[inRed,inYellow];
  level.forEach((y,k)=>{
   const c=lsb?[cam(id,k,6,inSteel),mesh(colors[k],G.disc(8.2,3,.4,64,4.8),[0,4.6,0]),mesh(colors[k],G.disc(8.2,3,.4,64,4.8),[0,-4.6,0])]:[cam(id,k,7,colors[k]),mesh(colors[k],G.disc(8.6,2.4,.3,64,4.8),[0,k?4.6:-4.6,0])];
   const g=part(['Кулачок «Закрыто»','Кулачок «Открыто»','Кулачок датчика 3'][k],[shaftMove[0],shaftMove[1]+(k-.5)*(lsb?6:8),0],c,{spin:'shaft',cam:k});g.position.y=y;g.userData.y=y;
  });

  // ---------- Начинка: плата-основание, датчики или выключатели, клеммник, провода
  const base=new T.Shape();base.absarc(0,0,50,0,2*pi,false);base.holes.push(circle(0,0,7));
  const py=H.boss+7,mount=[mesh(inBlack,plan(base,py,2))];
  mount.push(lsb?mesh(inSteel,G.disc(3.2,2.4,.4,32),[0,py+3,44]):mesh(inYellow,G.disc(6,.5,.1,40),[-22,py+2.3,26]));for(const a of [.6,2.4,4.1])mount.push(mesh(inSteel,G.disc(2.6,1.8,.3,24),[Math.cos(a)*42,py+3,Math.sin(a)*42]));
  part('Монтажная плата',[0,guts[1]-30,0],mount);
  const term=loose(b=>b.terminal(0,0,8,{pitch:lsb?7.6:7.4,depth:12,z:13,color:0xf1efe7,labels:['1','2','3','4','5','6','7','8'],ink:'#17191c'}));term.rotation.x=-pi/2;term.position.set(lsb?-4:-8,py+2,-32);
  // Номера на клеммах: у конструктора подписи лежат на плате, здесь платы нет.
  const nums=picture(61,5,16,g=>{g.fillStyle='#f1efe7';g.fillRect(0,0,61,5);g.fillStyle='#17191c';g.font='700 4.4px Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';for(let i=0;i<8;i++)g.fillText(String(i+1),30.5+(i-3.5)*(lsb?7.6:7.4),2.7)}),strip=mesh(new T.MeshBasicMaterial({map:nums}),new T.PlaneGeometry(61,5),[term.position.x,py+6.4,-25.7]);
  part('Клеммник',guts,[term,strip],{whole:true});
  const tx=n=>term.position.x+(n-4.5)*(lsb?7.6:7.4),wires=[];
  const wire=(pts,color)=>wires.push(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),false,'centripetal'),36,.95,8),whole(M.satin({color}))));
  if(lsb){
   level.forEach((y,k)=>{
    const s=[mesh(inBlack,G.lathe([[0,0],[5.2,0],[6,.8],[6,33],[5,34],[0,34]],48),v0,X),mesh(inSteel,G.disc(8.6,3.6,.5,6,6),[14,0,0],X),mesh(inSteel,G.disc(8.6,3.6,.5,6,6),[21.6,0,0],X)];
    const g=part('Датчик '+(k+1),[guts[0],guts[1]+(k-1)*6,0],s,{sensor:k});g.position.set(14,y,0);g.userData.home=[14,y,0];
    const n=1+k*2,z0=y;wire([[48,z0,0],[51,z0,-6],[44,z0+2,-22],[tx(n+1)+4,py+24-k*2,-20],[tx(n),py+12,-27]],0x7a4a26);wire([[48,z0-1.6,0],[50,z0-2,-7],[42,z0,-23],[tx(n+1)+5,py+21-k*2,-21],[tx(n+1),py+12,-27]],0x2467c9);
   });
   const posts=[];for(const z of [-10.5,10.5])posts.push(mesh(inGrey,G.rbox(3,50,3,.6),[31.8,py+27,z]));for(const y of level){const s=poly([[-13,-7.4],[13,-7.4],[13,7.4],[-13,7.4]]);s.holes.push(circle(0,0,6.1));posts.push(mesh(inGrey,new T.ExtrudeGeometry(s,{depth:3,bevelEnabled:false,curveSegments:32}),[30.3,y,0],[0,pi/2,0]))}
   part('Кронштейн датчиков',[0,guts[1]-4,0],posts);
  }else{
   level.forEach((y,k)=>{
    const s=[mesh(inBlack,G.rbox(15.9,10.3,27.8,.8),[32,0,3]),mesh(inRed,G.disc(1.5,2.4,.3,20),[23.6,0,-3],X)];
    for(const z of [-6,3,13])s.push(mesh(inSteel,G.rbox(7,.7,5,.2),[42.5,k?1.5:-1.5,z]),mesh(inWhite,G.rbox(8,3.4,6.4,1),[46,k?1.5:-1.5,z]));
    for(const z of [-7,12])s.push(mesh(inSteel,G.disc(2,.8,.2,24),[34,5.5,z]));
    const g=part(k?'Выключатель «Открыто»':'Выключатель «Закрыто»',[0,guts[1]+k*7,0],s,{});g.position.y=y;g.userData.home=[0,y,0];
    // Рычаг: ось у края корпуса, ролик катится по кулачку.
    const lever=new T.Group();lever.position.set(22.6,0,-12);lever.add(mesh(inSteel,G.rbox(.7,5,15,.2),[-.4,0,6.4]),mesh(inSteel,G.disc(2.3,4.4,.3,32),[-2.9,0,12]));g.add(lever);live.levers[k]=lever;
    const n=1+k*3;[[0x2467c9,-6],[0x22272c,3],[0x7a4a26,13]].forEach(([c,z],i)=>wire([[48,y+(k?1.5:-1.5),z],[51,y+3,z-6],[47,y+4,-17],[tx(n+i)+3,py+22-i,-20],[tx(n+i),py+12,-27]],c));
   });
   part('Основание выключателей',[0,guts[1]-10,0],[mesh(inBlack,G.rbox(18,3.6,28,.6),[32,18.9,3])]);
  }
  part('Провода',guts,wires);

  // ---------- Кронштейн и муфта привода (условно)
  const leg=lsb?35:40,holes=lsb?40:65,fold=lsb?1:-1,metal=lsb?M.stainless({color:[.5,.45,.36],roughness:.6,cap:0xb9a98a}):M.satin({color:0x14171b,cap:0x59636c}),bk=[];
  const p0=poly([[-54,-30],[54,-30],[54,30],[-54,30]]);p0.holes.push(circle(0,0,20));bk.push(mesh(metal,plan(p0,-2.6,2.5)));
  for(const d of [-1,1]){const x=lsb?54:54;bk.push(mesh(metal,G.rbox(2.5,leg,60,.5),[d*(x-1.2),-leg/2-.1,0]));const f=poly([[-11,-30],[11,-30],[11,30],[-11,30]]);for(const z of [-15,15]){const o=new T.Path();o.absarc(-2,z,3,pi/2,1.5*pi,false);o.absarc(2,z,3,-pi/2,pi/2,false);o.closePath();f.holes.push(o)}bk.push(mesh(metal,plan(f,-leg-.1,2.5),[d*(x+(lsb?-11:11)),0,0]))}
  for(let i=0;i<4;i++){const a=pi/4+i*pi/2;bk.push(mesh(steel,G.disc(5,4,.6,6),[Math.cos(a)*25,-4.7,Math.sin(a)*25]))}
  part('Кронштейн',foot,bk);
  const cp=new T.Shape();cp.absarc(0,0,17,0,2*pi,false);const sl=new T.Path();sl.moveTo(-2.1,-9);sl.lineTo(-2.1,9);sl.lineTo(2.1,9);sl.lineTo(2.1,-9);sl.closePath();cp.holes.push(sl);
  part('Вал привода',drive,[mesh(grey,plan(cp,-30,9,.6)),mesh(grey,G.disc(17,9,.6),[0,-34.6,0]),mesh(inYellow,G.rbox(1.2,16,5,.3),[16.8,-30,0]),mesh(inYellow,G.rbox(1.2,16,5,.3),[-16.8,-30,0])],{spin:'drive'});

  // ---------- Выноски
  const L=(t,p,n,r,m)=>label(t,p,n,r,m);
  L('Индикатор',[-14,db+dh*.6,16],'Диск индикатора',0,'solid cut xray explode');L('Крышка',[40,H.hi+8,30],'Крышка',1,'solid explode');L('Вал',[0,lsb?80:66,4],'Вал',0,'cut explode');L('Клеммник',[tx(1),py+14,-30],'Клеммник',0,'cut xray explode');
  L('Кабельный ввод',lsb?[80,25,41]:[-90,25,21],'Кабельный ввод',lsb?1:0,'solid');L('Кронштейн',[lsb?-50:50,-20,28],'Кронштейн',lsb?0:1,'solid explode');L('Вал привода',[8,-32,14],'Вал привода',1,'cut explode');
  if(lsb){L('Датчик 3 · вероятно PST',[36,57,6],'Датчик 3',1,'cut explode xray');L('Датчик 2 · «Открыто»',[36,41,6],'Датчик 2',1,'cut explode xray');L('Датчик 1 · «Закрыто»',[36,25,6],'Датчик 1',1,'cut explode xray');L('Кулачки',[-7,41,4],'Кулачок «Открыто»',0,'cut explode')}
  else{L('Выключатель «Открыто»',[36,38,14],'Выключатель «Открыто»',1,'cut explode xray');L('Выключатель «Закрыто»',[36,26,14],'Выключатель «Закрыто»',1,'cut explode xray');L('Кулачки',[-9,38,4],'Кулачок «Открыто»',0,'cut explode')}
  // Призрачные материалы рентгена для корпусных деталей.
  const outer=['Корпус','Крышка','Шильд','Кабельный ввод','Второй кабельный ввод','Заглушка','Винты крышки','Колпак индикатора','Кронштейн'];
  for(const p of parts){p.y=p.obj.userData.y||0;p.home=p.obj.userData.home||[0,p.y,0];if(outer.includes(p.name))p.obj.traverse(m=>{if(m.isMesh)m.userData.solid=m.material})}
  const ghosts=new Map(),ghost=m=>{if(!ghosts.has(m)){const c=m.color||new T.Color(0xffffff);ghosts.set(m,new T.MeshPhongMaterial({color:c.clone().lerp(new T.Color(0x9fc4e6),.55),transparent:true,opacity:m===glass?.05:.12,depthWrite:false}))}return ghosts.get(m)};
  const first=['Крышка','Диск индикатора','Вал','Клеммник'],rank=n=>{const i=first.indexOf(n);return i<0?9:i};
  const items=parts.map(p=>({name:p.name,objs:[p.obj],whole:true,rest:()=>p.home.map((v,i)=>v-p.obj.position.getComponent(i))})).sort((a,b)=>rank(a.name)-rank(b.name));
  return {body,parts,labels,live,ghost,items,lsb};
 }

 const models={};let current,mode='solid',az=.5,el=.3,zoom=1,px=0,py=0,unit=.2,dirty=true,last='',fit={},exp=0,up=0,opened=false;
 const spread=MachineKit.tween(),raise=MachineKit.tween(),swing=MachineKit.glide(),aim=MachineKit.glide();
 const home=()=>({az:mode==='explode'?.42:mode==='cut'?.34:.52,el:mode==='explode'?.3:mode==='cut'?.34:.36,zoom:1,px:0,py:0});
 // Сначала вверх, затем в сторону: детали не проходят сквозь корпус.
 const path=(move,e)=>{const s=u=>{u=Math.max(0,Math.min(1,u));return u*u*(3-2*u)},v=s(e/.55),h=s((e-.4)/.6);return Math.abs(move[1])>25&&move[0]?[move[0]*h,move[1]*v,move[2]*h]:move.map(x=>x*e)};
 const shiftOf=(p,e,u)=>path(p.move,p.lid?Math.max(e,u):e);
 function frame(){
  const {az,el}=home(),e=mode==='explode'?1:0,u=opened?1:0,ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
  const axes=[[ca,0,-sa],[-sa*se,ce,-ca*se],[sa*ce,se,ca*ce]].map(v=>new T.Vector3(...v)),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],v=new T.Vector3();
  for(const p of models[current].parts){
   if(!p.box){p.box=new T.Box3();const inv=new T.Matrix4();p.obj.updateMatrixWorld(true);inv.copy(p.obj.matrixWorld).invert();p.obj.traverse(m=>{if(!m.isMesh)return;m.geometry.boundingBox??m.geometry.computeBoundingBox();p.box.union(m.geometry.boundingBox.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld)))})}
   const s=shiftOf(p,e,u);
   // В разрезе передняя половина снята: кадр ставим по оставшейся.
   const front=mode==='cut'&&/ввод|Шильд/.test(p.name)?null:mode==='cut'?Math.min(12,p.box.max.z):p.box.max.z;if(front===null)continue;
   for(let i=0;i<8;i++){v.set(i&1?p.box.min.x:p.box.max.x,i&2?p.box.min.y:p.box.max.y,i&4?p.box.min.z:front);v.x+=p.home[0]+s[0];v.y+=p.home[1]+s[1];v.z+=p.home[2]+s[2];axes.forEach((a,k)=>{const d=a.dot(v);lo[k]=Math.min(lo[k],d);hi[k]=Math.max(hi[k],d)})}
  }
  const c=new T.Vector3();axes.forEach((a,k)=>c.addScaledVector(a,(lo[k]+hi[k])/2));
  return {cx:c.x,cy:c.y,cz:c.z,hw:(hi[0]-lo[0])/2,hh:(hi[1]-lo[1])/2,hd:(hi[2]-lo[2])/2};
 }
 function reset(){swing.stop();aim.stop();hand.stop();({az,el,zoom,px,py}=home());if(models[current])fit=frame();dirty=true}
 const sharp=MachineKit.sharp(),hand=MachineKit.hand(canvas,{
  grab(){swing.stop();aim.stop()},
  pan(x,y){px=Math.max(-200,Math.min(200,px-x*unit));py=Math.max(-200,Math.min(200,py+y*unit));dirty=true},
  zoom(k){zoom=Math.max(.56,Math.min(6,zoom*k));dirty=true},
  turn(a,b){az+=a;el=Math.max(-1.45,Math.min(1.45,el+b))}
 });
 new ResizeObserver(()=>dirty=true).observe(canvas);
 MachineKit.guard(canvas,{renderer,scene,light:'night',redraw(){dirty=true}});
 function draw(s,m,labels){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||MachineKit.inspecting)return;
  models[s.id]??=build(s.id);
  if(current!==s.id){current=s.id;inspector.clear();mode=m;opened=s.open;spread.set(+(m==='explode'));raise.set(+s.open);reset()}
  else if(m!==mode||opened!==s.open){const old={az,el,zoom,px,py},turn=m!==mode;mode=m;opened=s.open;if(turn)swing.start(old,home());aim.start(fit,frame())}
  const pose=swing.step();if(pose){({az,el,zoom,px,py}=pose);dirty=true}
  const sight=aim.step();if(sight){fit=sight;dirty=true}
  exp=spread.step(mode==='explode');up=raise.step(s.open);if(spread.active||raise.active)dirty=true;
  const led=hand.step();if(led)dirty=true;
  if(sharp.step(led||!!pose||hand.held||spread.active||raise.active||s.angle!==s.target)){renderer.setPixelRatio(sharp.ratio);dirty=true}
  const key=[s.id,mode,labels,s.angle,s.shaft,s.disc,s.camC,s.camO,s.gap].join();
  if(!dirty&&last===key)return;
  dirty=false;last=key;
  const model=models[current],{body,parts,live}=model,cutting=mode==='cut',xray=mode==='xray';
  for(const o of Object.values(models))o.body.visible=o===model;
  section(cutting);
  for(const p of parts){
   const d=shiftOf(p,exp,up);p.obj.position.set(p.home[0]+d[0],p.home[1]+d[1],p.home[2]+d[2]);
   if(p.sensor===1)p.obj.position.x+=s.gap-SwitchBox.GAP;
   if(p.spin)p.obj.rotation.y=(p.spin==='drive'?s.angle:p.spin==='disc'?s.disc:s.shaft)*rad-(p.cam===0?s.camC:p.cam===1?s.camO:p.cam===2?s.camP:0)*rad;
   p.obj.traverse(m=>{if(m.userData.solid)m.material=xray?model.ghost(m.userData.solid):m.userData.solid});
   if(p.name==='Шильд')p.obj.visible=!cutting||!model.lsb;
  }
  live.levers.forEach((l,k)=>{const x=SwitchBox.radius(s,k)+2.3;l.rotation.y=Math.atan2(x-19.7,12)});
  camera.aspect=w/h;
  if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
  body.updateMatrixWorld(true);
  const tan=Math.tan(camera.fov*pi/360),radius=(Math.max(fit.hh*1.07,fit.hw*(labels?1.25:1.06)/camera.aspect)/tan+fit.hd*.6)*.001/zoom;
  camera.updateProjectionMatrix();unit=2*radius*tan*1000/h;
  // При увеличении кадр съезжает на кулачки.
  const near=T.MathUtils.smoothstep(zoom,1,2.4),center=new T.Vector3(fit.cx,fit.cy,fit.cz);if(cutting||xray)center.lerp(new T.Vector3(16,36,0),near);
  center.add(new T.Vector3(Math.cos(az)*px-Math.sin(az)*Math.sin(el)*py,Math.cos(el)*py,-Math.sin(az)*px-Math.cos(az)*Math.sin(el)*py)).multiplyScalar(.001);
  camera.position.setFromSphericalCoords(radius,pi/2-el,az).add(center);camera.lookAt(center);
  renderer.render(scene,camera);
  const box=document.getElementById('marks');box.replaceChildren();if(!labels)return;
  const busy=[],list=[];
  for(const {text,p,part,right,modes} of model.labels){
   if(!modes.includes(mode))continue;
   const q=parts.find(x=>x.name===part),d=shiftOf(q,exp,up),v=body.localToWorld(new T.Vector3(p[0]+d[0],p[1]+d[1],p[2]+d[2])).project(camera);
   const x=(v.x+1)*w/2,y=(1-v.y)*h/2;if(x<0||y<0||x>w||y>h)continue;list.push({text,x,y,right});
  }
  for(const {text,x,y,right} of list.sort((a,b)=>a.y-b.y)){
   let top=Math.max(2,Math.min(h-30,y-12));while(busy.some(b=>b.right===right&&Math.abs(b.top-top)<27))top+=27;if(top>h-24)continue;busy.push({top,right});
   const e=document.createElement('b');e.textContent=text;e.style.cssText=(right?'right':'left')+':2px;top:'+top+'px;pointer-events:none';box.append(e);
   const start=right?w-e.offsetWidth-2:e.offsetWidth+2,mid=top+e.offsetHeight/2,i=document.createElement('i');
   i.style.cssText='position:absolute;height:1px;background:var(--muted);transform-origin:left;left:'+start+'px;top:'+mid+'px;width:'+Math.hypot(x-start,y-mid)+'px;transform:rotate('+Math.atan2(y-mid,x-start)+'rad)';box.append(i);
  }
 }
 const inspector=partInspector({canvas,scene,camera,root:()=>models[current].body,list:()=>models[current]?.items||[],mat:m=>m.userData.solid,redraw(){dirty=true}});
 return {draw,reset,scale:k=>hand.nudge(k),refresh(){dirty=true},pose(a,e,z=1,y=0){swing.stop();hand.stop();az=a;el=e;zoom=z;py=y;dirty=true}};
}
