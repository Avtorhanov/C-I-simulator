/*
 * Выносные вентильные блоки для 3051CD, CFA, CFC и CFP. Блок стоит под копланарным фланцем с дренажами датчика,
 * снизу к нему приходят импульсные трубки. Штатный блок прибора описан в его собственном файле и не меняется.
 * Размеры и места вентилей: Rosemount 00813-0100-4733 Rev NB, с. 3–4, 17–19; HAM-LET (UCT), каталог манифольдов, 2023, с. 16.
 * Соответствие исполнениям: 00813-0107-4485, выносной монтаж, коды F2/F6 (3 и 5 вентилей).
 * Условно: ход сверлений внутри блока, длина и трасса трубок. Тела: tools/bodies/manifold.js.
 */
(()=>{
const T15=[0,-Math.sin(Math.PI/12),Math.cos(Math.PI/12)],along=(a,d,k)=>a.map((v,i)=>v+d[i]*k);
const pdf='https://www.transcat.com/media/pdf/304-305-306%20Manifolds.pdf#page=',uct='https://static1.squarespace.com/static/5b1ea318710699a445e16ebe/t/65d4ccd851e22f471edf2f19/1708444892668/PtNGS+Valve+Manifolds+Catalog+June+2023.pdf#page=16';
const rm=p=>['Rosemount 00813-0100-4733 NB · с. '+p,pdf+p],ham=['HAM-LET (UCT), 2023 · с. 16',uct],own=['ход каналов внутри блока условный'],code=['00813-0107-4485 · коды F2, F6'];
const manual=p=>['00809-0100-4001 KB · с. '+p,'https://www.emerson.com/is/content/emerson/en/measurement-instrumentation/technical/products/pressure/documents/doc-rosemount-3051-00809-0100-4001.pdf#page='+(p+8)];
// at — седло, face — от седла до грани. Знак d: −1 — HP, +1 — LP. bottom — низ блока, port — порт процесса по x.
const TYPES={
 t3:{name:'3 вентиля · Rosemount 304',title:'Rosemount 304, традиционный',n:3,bottom:-95,port:27,src:[rm(3),rm(17)],row:-71,
  iso:d=>({at:[d*26,-71,0],face:14}),eq:[{at:[0,-45,-1],dir:[0,0,1],face:16,spin:.17}],
  text:'Два входных вентиля по бокам, уравнительный спереди. Дренажного вентиля в блоке нет: давление стравливают дренажами датчика на фланце. Боковые проверочные порты закрыты заглушками.'},
 w3:{name:'3 вентиля · 304 плоский',title:'Rosemount 304, бесфланцевый',n:3,bottom:-32,port:19,src:[rm(3),rm(19)],row:-16,
  iso:d=>({at:[d*34,-16,0],face:17.5}),eq:[{at:[0,-14.5,10],dir:T15,face:19/T15[2]}],
  text:'Плоский блок зажат между фланцем и трубками. Входные вентили по бокам, уравнительный спереди с наклоном 15°. Сброс — через дренажи датчика.'},
 h4:{name:'4 вентиля · HAM-LET M-40H',title:'HAM-LET M-40H',n:4,bottom:-95,port:27,src:[ham],row:-60,key:true,
  iso:d=>({at:[d*36,-60,0],face:19}),eq:[{at:[34,-12.6,8],dir:[1,0,0],face:21}],drain:[{at:[-38,-12.6,8],dir:[-1,0,0],face:17},null],
  text:'Два входных в шейке, в верхнем фланце уравнительный и один дренаж на стороне HP. Вторая камера сбрасывается через открытый уравнительный. Уравнительный и дренаж без рукоятки: их поворачивают ключом, чтобы не открыть случайно.'},
 w5:{name:'5 вентилей · 304 плоский',title:'Rosemount 304, бесфланцевый',n:5,bottom:-32,port:19,src:[rm(4),rm(19)],row:-16,
  iso:d=>({at:[d*42,-16,0],face:30.5}),eq:[{at:[0,-14.5,10],dir:T15,face:22/T15[2]}],drain:[-1,1].map(d=>({at:[d*58,-14.5,11],dir:T15,face:21/T15[2]})),
  text:'Входные по бокам, спереди в ряд дренаж HP, уравнительный, дренаж LP. У каждой камеры свой сброс, порты дренажей выходят вниз.'},
 g5:{name:'5 вентилей · 304 для газа',title:'Rosemount 304 для природного газа',n:5,gas:true,bottom:-95,port:27,src:[rm(4),rm(18)],row:-63,
  iso:d=>({at:[d*26,-63,0],face:16}),eq:[-1,1].map(d=>({at:[d*18,-45,-1],dir:[0,0,1],face:16,spin:-d*.8})),mid:{at:[0,-80,-1],dir:[0,0,1],face:16,spin:.9},
  text:'Два уравнительных подряд и дренаж между ними. Пока один уравнительный держит, перепад верный. Открытый дренаж покажет пропуск: если поток не прекращается, один из уравнительных не держит. Камеры сбрасывают через него же, открыв оба уравнительных.'}
};
const flowOf={CFA:'зонд Annubar',CFC:'диафрагма 405C',CFP:'диафрагма 1195'};

function build(kit,k,id,t){
 const {T,mats,note}=kit,B=[0,-34,0],set=(name,key,mat,off,shell)=>kit.part(name,kit.body(key,'manifold'),mat,0,0,0,off,shell);
 note(kit.part('Копланарный фланец',kit.body('flange','CFA'),mats.grey,0,0,0,[0,-8,0],true),'vent');
 note(set('Блок вентилей',id+'_block',mats.steel,B,true),'block');
 for(const i of [0,1]){
  const d=i*2-1,S=i?'L':'H',side=i?'LP':'HP';
  note(kit.placed('Кольцо PTFE',kit.G.disc(7.9,1.7,.3,40,4.3),mats.zinc,[d*27,-.85,0],[0,1,0],[0,-20,0],false),'process');
  note(set('Камера фланца '+side,'flange'+S,kit.chamber(i),[0,-8,0],false),'process');
  note(set('Среда до входного '+side,id+'_proc'+S,kit.process(i),B,false),'process');
  note(set('Среда за входным '+side,id+'_cham'+S,kit.chamber(i),B,false),'process');
  const v=t.iso(d);
  kit.needleValve({...v,dir:[d,0,0],type:'block',i,ring:'blue',long:t.key?42:53,grip:45,name:'Входной вентиль '+side,off:[d*34,-34,0]});
  kit.label(kit.part('Метка входного',new T.BufferGeometry(),mats.dark,...along(v.at,[d,0,0],v.face+20),[d*34,-34,0]),'Входной '+side,d,.66).userData.note='block';
  // Дренаж датчика на фланце остаётся там, где у блока нет своего для этой стороны.
  const dr=t.drain?.[i];
  if(dr){
   head(kit.needleValve({...dr,type:'vent',i,ring:'red',long:t.key?42:53,grip:45,name:'Дренажный вентиль '+side,off:along([0,-34,0],dr.dir,34)}),dr);
   note(set('Сброс '+side,id+'_vent'+S,kit.spent(i),B,false),'vent');
   note(kit.placed('Пробка фланца',kit.fuse([kit.cyl(6.6,-8.6,0,24),kit.cyl(7.4,0,6,6,0,.8)]),mats.shine,[d*51.5,10,0],[d,0,0],[d*24,-8,0],true),'vent');
  }else kit.drainValve({at:[d*51.5,10,0],dir:[d,0,0],i,off:[d*34,-8,0],out:0});
  const at=dr?along(dr.at,dr.dir,dr.face+16):[d*62,10,0];
  kit.label(kit.part('Метка дренажа',new T.BufferGeometry(),mats.dark,...at,[d*24,-20,0]),'Дренаж '+side,d,.42).userData.note='vent';
  tubes(kit,k,t,i);
  kit.plug(i,[d*t.port,t.bottom+7,0],'y',5,6);
 }
 function head(h,v){if(!t.key)return h;h.geometry.dispose();h.geometry=kit.cyl(6.3,v.face+34,v.face+43,6,0,.9);h.name='Головка под ключ';return h}
 t.eq.forEach((v,j)=>{const two=t.eq.length>1,side=j?'LP':'HP';
  head(kit.needleValve({...v,type:two?'equal'+j:'equal',ring:'green',long:t.key?42:53,grip:45,name:'Уравнительный вентиль'+(two?' '+side:''),off:along([0,-34,0],v.dir,46)}),v);
  kit.label(kit.part('Метка уравнительного',new T.BufferGeometry(),mats.dark,...along(v.at,v.dir,v.face+20),along([0,-34,0],v.dir,40)),(two?'Уравнит. '+side:'Уравнительный'),two?j*2-1:t.key?1:-1,two?.59:t.key?.54:.78).userData.note='equal';
 });
 if(t.mid){
  kit.needleValve({...t.mid,type:'mid',ring:'red',long:53,grip:45,name:'Дренаж блока',off:[0,-34,46]});
  note(set('Полость между уравнительными',id+'_mid',kit.fluid('gasMid',s=>s.mid,.5),B,false),'equal');
  note(set('Сброс блока',id+'_ventM',kit.fluid('gasOut',s=>s.mv?s.mid:0,.5),B,false),'vent');
  kit.label(kit.part('Метка дренажа блока',new T.BufferGeometry(),mats.dark,0,-80,34,[0,-34,46]),'Дренаж',1,.8).userData.note='vent';
 }
 // Заглушки проверочных портов 304.
 if(id==='t3'||id==='g5')for(const d of [-1,1]){const g=id==='g5';note(kit.placed('Заглушка проверочного порта',kit.fuse([kit.cyl(4.8,-6.6,0,22),kit.cyl(8,0,7,6,0,.9)]),mats.shine,g?[d*29.3,-45,-15]:[d*40,-45,0],g?[0,0,-1]:[d,0,0],g?[0,-34,-30]:[d*22,-34,0],true),'block')}
 const yb=id==='t3'||id==='g5'?-12:id==='h4'?-24:-32;
 for(const x of [-27,27])for(const z of [-20.65,20.65])note(kit.part('Болт блока',kit.fuse([kit.cyl(8.4,yb-7,yb,6,0,.9),kit.cyl(5.4,yb,8,20)]),mats.zinc,x,0,z,[0,-62,0],true),'block');
 if(k==='CD')filter(kit,t);
 // Метки движения: сброс и переток через блок.
 const stuck=(s,i)=>s.block[i]||s.fault===(i?'lp':'hp'),p=(r,i)=>i?r.l:r.h,small={per:12,r:.9,len:4};
 const feed=(d)=>{const v=t.iso(d).at,x=id==='t3'||id==='g5'?21:t.port;return[[d*t.port,t.bottom-16,0],[d*x,t.bottom+12,0],[d*x,v[1],0],along(v,[d,0,0],4)]},rise=d=>[...feed(d),[d*28,-4,0]],up=d=>[...rise(d),[d*27,10,0]];
 for(const i of [0,1]){
  const d=i*2-1,v=t.drain?.[i],out=v?(id==='h4'?[[-29.8,-12.6,0],v.at,along(v.at,v.dir,4),[0,-85,10],[0,-104,10]]:[along(v.at,v.dir,-5),along(v.at,v.dir,5),[d*48,-24,12],[d*48,-42,12]]):[[d*27,10,0],[d*44,10,0],[d*58.5,10,0],[d*58.5,32,0]];
  const on=(s,r)=>s.vent[i]&&p(r,i)>Rose.receiver+20;
  kit.trickle([[d*27,-4,0],...out],(s,r)=>on(s,r)?.6:0,small);
  kit.trickle(v?rise(d):up(d),(s,r)=>on(s,r)&&!stuck(s,i)?.6:0,small);
 }
 const e=t.eq,link=e.length>1?[[-29.3,-45,0],[-18,-45,3],[-18,-45,-6],[18,-45,-6],[18,-45,3],[29.3,-45,0]]:id==='h4'?[[-29.8,-12.6,0],[20,-12.6,8],[37,-12.6,8],[29.8,-12.6,0]]:id==='t3'?[[-29.3,-45,0],[0,-45,-5],[0,-45,3],[29.3,-45,0]]:[[-27,-4,0],along(e[0].at,T15,-6),along(e[0].at,T15,5),[27,-4,0]];
 const cross=(s,r)=>s.eq&&!s.mv&&!s.vent[0]&&!s.vent[1]&&!stuck(s,0)&&!stuck(s,1)&&Math.abs(r.dp)>1?Math.sign(r.dp)*(s.fault==='swap'?-1:1)*.5:0;
 kit.trickle([...rise(-1),...link,...rise(1).reverse()],cross,{per:40,r:.9,len:4});
 if(t.mid)kit.trickle([[0,-45,-6],[0,-80,-6],[0,-80,3],[0,-104,3]],s=>s.mv&&s.mid>Rose.receiver+20?.6:0,small);
}
// Импульсные трубки Ø12×2 от портов блока. У CD они приходят к отборам на газопроводе, у расходомеров уходят к первичному элементу.
function tubes(kit,k,t,i){
 const d=i*2-1,y=t.bottom,off=[0,-52,0],{mats,note}=kit,end=k==='CD'?[[d*92,y-53,0],[d*92,y-98,0]]:[[d*(t.port+26),y-46,0],[d*(t.port+26),y-104,0]];
 const own=[[d*t.port,y-1,0],[d*t.port,y-26,0],...end],other=[[d*t.port,y-1,0],[d*t.port,y-22,0],[d*t.port*.5,y-32,15],[-d*60,y-50,15],...end.map(q=>[-q[0],q[1],q[2]])];
 note(kit.part('Штуцер порта',kit.fuse([kit.cyl(t.key?6:9,.2,7.5,28,6.1,.4),kit.cyl(11.5,-11,.1,6,6.1,.9)]),mats.dark,d*t.port,y,0,off,true),'lines');
 const list=[own,other].map((path,x)=>{const a=note(kit.line('Импульсная трубка',x?(i?mats.cold:mats.hot):mats.metal,path,6,off,true),'lines'),m=note(kit.line('Среда в трубке',kit.process(x?1-i:i),path.map((q,j)=>j?q:[q[0],q[1]+7,q[2]]),4.1,off,false),'lines');return[a,m]});
 kit.tick((s,r,dt,{cut})=>{const x=s.fault==='swap',near=cut&&cut!=='main';list[0].forEach(q=>q.visible=!x&&!near);list[1].forEach(q=>q.visible=x&&!near)});
 kit.label(kit.part('Метка линии',new kit.T.BufferGeometry(),mats.dark,end[1][0],end[1][1]+8,0,off),k==='CD'?'Отбор '+(i?'LP':'HP'):(i?'LP':'HP')+' · от трубы',d,.92).userData.note='lines';
}
// Газопровод с фильтром тот же, что у штатного исполнения CD, опущен под выносной блок.
function filter(kit,t){
 const {mats,note}=kit,Y=-165,dy=t.bottom+7,off=[0,-90,0];
 const g=kit.group(0,()=>{
  const b=(n,key,m,o=off,shell=true)=>note(kit.part(n,kit.body(key,'CD'),m,0,0,0,o,shell),'primary');
  for(const i of [0,1]){const d=i*2-1,turn=q=>{if(d<0)q.rotation.y=Math.PI;return q};
   turn(b('Газопровод','pipe',mats.cast,[d*56,-90,0]));turn(b('Газ в отборе','tap',kit.process(i),[d*56,-90,0],false));
   note(kit.disc('Гайка отбора',mats.dark,11,11,d*92,-93,0,'y',off,true,6.05,6),'lines');
   note(kit.disc('Прокладка',mats.black,52,2,d*29,Y,0,'x',[d*28,-90,0],true,45),'primary');
   for(let j=0;j<8;j++){const a=Math.PI*(j+.5)/4;note(kit.disc('Гайка фильтра',mats.metal,8,8,d*48.2,Y+59*Math.cos(a),59*Math.sin(a),'x',[d*56,-90,0],true,4.4,6),'primary')}
   b('Опорная решётка','grid',mats.shine,[0,-90,120],false).position.x=d*19.6;
  }
  kit.label(b('Корпус фильтра','case',mats.navy),'Фильтр',-1,.86);b('Шпильки фильтра','studs',mats.dark);b('Обойма кассеты','frame',mats.brass,[0,-90,120],false);b('Гофрированная сетка','mesh',mats.bright,[0,-90,120],false);
  kit.pipeEnds(45,Y,190,off);kit.medium(off,{y:Y,r:45,half:186});
 },[0,dy,0]);
 kit.tick((s,r,dt,{cut})=>{g.visible=!cut||cut==='main'});
}

// ---------- 2D: тот же блок в условном разрезе. Каналы развёрнуты в одну плоскость.
function scheme(c,s,r,k,id,t){
 const X=[146,254],INK=c.cam,out=[],live=s.input>0&&!s.paused,wall='var(--bg)',p=[r.h,r.l],stuck=i=>s.block[i]||s.fault===(i?'lp':'hp'),swap=s.fault==='swap',m=(i,x)=>i?400-x:x,A=i=>i?'end':'start';
 const run=d=>live?`<path data-tracer="" d="${d}" stroke="${c.f}" fill="none" stroke-linecap="round" stroke-width="2.4" stroke-dasharray="9 19" stroke-dashoffset="${c.dash}"/>`:'';
 const pipe=(d,color,w=8)=>`<path d="${d}" stroke="#1d2a31" stroke-width="${w+3}" fill="none" stroke-linejoin="round"/><path d="${d}" stroke="${color}" stroke-width="${w}" fill="none" stroke-linejoin="round"/>`;
 const say=(x,y,v,a='middle',f=c.ink,z=14)=>`<text x="${x}" y="${y}" text-anchor="${a}" font-size="${z}" fill="${f}" stroke="none">${v}</text>`;
 // Касание засчитывается на всей площади от подписи до вентиля.
 const zone=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent"/>`;
 // Вентиль в разрезе: x, y — седло, turn — куда смотрит шпиндель, L — от седла до грани корпуса, room — цвет полости.
 const valve=(v,x,y,turn,L,room,on,ring,name,lx,ly,an)=>{const b=L+20,key=t.key&&(v==='eq'||v==='v0');return `<g data-valve="${v}" role="button">${turn===90?zone(x-46,y-6,92,ly+18-y+6):zone(turn?-10:x-8,ly-14,turn?x+18:418-x,y+15-ly+14)}<g transform="translate(${x},${y})rotate(${turn})"><path d="M1-7H22V7H1Z" fill="${room}" stroke="#1d2a31" stroke-width="1.5"/><path d="M-4-7H3L1-3H-4ZM-4 7H3L1 3H-4Z" fill="#4c5a62"/><path d="M22-9H${b}V9H22Z" fill="#aeb8bd" stroke="#1d2a31" stroke-width="1.2"/><path d="M25-8H32V8H25Z" fill="#f4f1e4" stroke="#1d2a31"/><path d="M${L+6}-10H${L+12}V10H${L+6}Z" fill="${ring}"/><g transform="translate(${on?6:0},0)"><path d="M-3 0L4-4H7V-2.500H${b+8}V2.500H7V4H4Z" fill="#e9eef0" stroke="#1d2a31"/>${key?`<path d="M${b+2}-5H${b+9}V5H${b+2}Z" fill="#e9eef0" stroke="#1d2a31"/>`:`<path d="M${b+6}-14H${b+12}V14H${b+6}Z" fill="#e9eef0" stroke="#1d2a31"/>`}</g></g>${say(lx,ly,name,an)}${say(lx,ly+14,on?'открыт':'закрыт',an,on?c.f:c.muted)}</g>`};
 const BLUE='#2f8fe0',GREEN='#2ea55a',RED='#d8382e',L0=88,yi=296,ye=234;
 // Фланец датчика и корпус блока.
 out.push(`<g data-part="vent"><rect x="${L0}" y="166" width="${400-2*L0}" height="24" fill="${c.b}" stroke="${c.d}" stroke-width="1.6"/></g><g data-part="block"><rect x="${L0}" y="194" width="${400-2*L0}" height="126" fill="#75838a" fill-opacity=".45" stroke="${c.ink}" stroke-width="1.6"/></g>`);
 const vents=[],valves=[],col=[];
 for(const i of [0,1]){
  const k0=INK[i],x=X[i],pr=c.feed[swap?1-i:i],side=i?'LP':'HP',d=i*2-1,u=a=>m(i,a);
  out.push(pipe(`M${u(172)} 346V${yi}H${u(158)}`,pr));col.push(pipe(`M${x} ${yi}V164`,k0));
  valves.push(valve('b'+i,u(162),yi,i?0:180,74,k0,!s.block[i],BLUE,'Входной '+side,u(-8),yi-32,A(i)));
  if(t.drain?.[i]){const y=212,on=s.vent[i],sp=on&&p[i]>Rose.receiver+20?k0:c.b;
   vents.push(pipe(`M${x} ${y}H${u(134)}`,k0,6)+pipe(`M${u(118)} ${y}V240H${u(62)}V252`,sp,6));
   valves.push(valve('v'+i,u(132),y,i?0:180,44,sp,on,RED,'Дренаж '+side,u(-8),y-25,A(i)));
   if(sp!==c.b)vents.push(run(`M${x} ${y}H${u(118)}V240H${u(62)}V262`)+`<path d="M${u(62)-4} 256L${u(62)} 263L${u(62)+4} 256" stroke="${c.f}" fill="none" stroke-width="2"/>`+(stuck(i)?'':run(`M${u(172)} 346V${yi}H${x}V${y}`)));
  }else{const on=s.vent[i],y=178,flow=on&&p[i]>Rose.receiver+20;
   vents.push(pipe(`M${x} ${y}H${u(98)}`,k0,5));
   valves.push(`<g data-valve="v${i}" role="button">${zone(i?296:-10,y-42,114,58)}<path d="M${u(98)} ${y-6}H${u(62)}V${y+6}H${u(98)}Z" fill="#aeb8bd" stroke="#1d2a31" stroke-width="1.2"/><path d="M${u(100-(on?5:0))} ${y}L${u(93-(on?5:0))} ${y-4}H${u(52-(on?5:0))}V${y+4}H${u(93-(on?5:0))}Z" fill="#e9eef0" stroke="#1d2a31"/><path d="M${u(68)} ${y-7}H${u(64)}V${y+7}H${u(68)}Z" fill="${RED}"/>${say(u(-8),y-28,'Дренаж '+side,A(i))}${say(u(-8),y-15,on?'открыт':'закрыт',A(i),on?c.f:c.muted)}</g>`);
   if(flow)vents.push(run(`M${x} ${y}H${u(80)}V154`)+`<path d="M${u(80)-4} 160L${u(80)} 153L${u(80)+4} 160" stroke="${c.f}" fill="none" stroke-width="2"/>`+(stuck(i)?'':run(`M${u(172)} 346V${yi}H${x}V${y}`)));
  }
  if(s.fault===(i?'lp':'hp'))valves.push(`<path d="M${u(172)-8} 330H${u(172)+8}" stroke="#ff4732" stroke-width="8"/>`+say(u(172)+d*14,336,'пробка',i?'start':'end','#ff6a55'));
 }
 let eq='';
 if(t.gas){
  const mk=c.mid,on=s.mv&&s.mid>Rose.receiver+20;
  eq+=pipe(`M166 ${ye}H234`,mk,6)+pipe(`M200 ${ye}V244`,mk,6)+pipe(`M200 262H217V346`,on?mk:c.b,6);
  for(const i of [0,1])valves.push(valve(i?'eq2':'eq',m(i,160),ye,i?0:180,72,INK[i],s.e[i],GREEN,'Уравнит. '+(i?'LP':'HP'),m(i,-8),ye-25,A(i)));
  valves.push(valve('vm',200,247,90,73,on?mk:c.b,s.mv,RED,'Дренаж',200,370));
  if(on)eq+=run(`M200 ${ye}V262H217V356`);
 }else if(id==='h4'){
  // Уравнительный входит справа и проходит за камерой LP.
  eq+=pipe(`M146 ${ye}H246M262 ${ye}H272`,INK[0],6)+pipe(`M288 ${ye}V252H254`,INK[1],6);
  valves.push(valve('eq',274,ye,0,38,INK[1],s.eq,GREEN,'Уравнит.',408,ye-25,'end'));
 }else{
  eq+=pipe(`M146 ${ye}H200V244`,INK[0],6)+pipe(`M200 262H254`,INK[1],6);
  valves.push(valve('eq',200,247,90,73,INK[1],s.eq,GREEN,'Уравнительный',200,370));
 }
 if(s.eq&&!s.mv&&!s.vent[0]&&!s.vent[1]&&!stuck(0)&&!stuck(1)&&!swap&&Math.abs(r.dp)>1){const q=t.gas?`M172 346V${yi}H146V${ye}H254V${yi}H228V346`:id==='h4'?`M172 346V${yi}H146V${ye}H288V252H254V${yi}H228V346`:`M172 346V${yi}H146V${ye}H200V262H254V${yi}H228V346`;valves.push(r.dp>0?run(q):`<g transform="matrix(-1 0 0 1 400 0)">${run(`M172 346V${yi}H146V262H200V${ye}H254V${yi}H228V346`)}</g>`)}
 if(s.fault==='equal')eq+=say(200,212,'перетечка','middle','var(--bad,#ff6a55)');
 // Линии и источник перепада.
 const L=`<g data-part="lines">`+[0,1].map(i=>{const a=m(swap?1-i:i,172),b=m(i,110);return pipe(`M${a} 344V350L${b} 362V372`,c.feed[i],5)}).join('')+'</g>';
 const foot=`<g data-part="primary">${say(m(0,104),390,'HP '+c.fmt(swap?r.lp:r.hp),'middle',c.h,13)}${say(m(1,104),390,'LP '+c.fmt(swap?r.hp:r.lp),'middle',c.l,13)}${say(200,398,k==='CD'?'фильтр':flowOf[k].split(' ').pop(),'middle',c.muted,11)}</g>`;
 return L+out.join('')+eq+vents.join('')+col.join('')+valves.join('')+foot;
}

const cache={};
function unit(k,id){
 const t=TYPES[id];if(!t)return null;
 const key=k+id;if(cache[key])return cache[key];
 const base=window.RoseUnits[k],low=t.bottom,D=t.drain?.find(Boolean),cd=k==='CD';
 const cuts=[{id:'main',name:'Весь блок',hint:'От портов процесса до мембраны',note:'process',az:.16,el:.07,...(cd?{}:{zoom:1})},
  {id:'top',name:'Входные',hint:'Порт → седло → камера за вентилем',note:'block',n:[0,0,1],at:[0,0,0],bare:true,az:.14,el:.12,zoom:low>-40?(cd?1.9:1.45):cd?2.3:1.75},
  {id:'equal',name:'Уравнительный',hint:t.gas?'Два седла подряд и дренаж между ними':'Седло между камерами HP и LP',note:'equal',n:id==='h4'?[0,1,0]:[1,0,0],at:t.eq[0].at,bare:true,az:id==='h4'?0:1.3,el:id==='h4'?1.25:.2,zoom:cd?3.6:2.7},
  ...(t.gas?[{id:'mid',name:'Полость сброса',hint:'Канал между уравнительными и дренаж',note:'equal',n:[0,0,1],at:[0,0,-6],bare:true,az:.12,el:.14,zoom:cd?2.6:2}]:[]),
  {id:'drain',name:D?'Дренаж блока':'Дренаж датчика',hint:D?'Камера → седло → порт сброса':'Камера → дренаж на фланце',note:'vent',n:D?(id==='h4'?[0,0,1]:[1,0,0]):[0,0,1],at:D?.at||[0,0,0],bare:true,az:D&&id!=='h4'?1.3:.1,el:.16,zoom:cd?3:2.3}];
 const frame={top:214,bottom:cd?low-172:low-112,width:cd?400:280,az:.42,el:.17},mid=(frame.top+frame.bottom)/2;
 // Крупные планы наводятся на центр блока.
 for(const q of cuts)if(q.bare)q.dy=(q.id==='drain'&&!D?0:q.id==='equal'?t.eq[0].at[1]:q.id==='drain'?D.at[1]:low/2)-mid;
 if(D&&id==='w5')cuts.at(-1).px=-58;
 cuts.forEach(q=>{if(q.id==='equal'&&t.gas)q.px=-18});
 const notes=s=>{const n={...base.notes(s)};
  n.process=['Каналы HP и LP','Среда приходит снизу в порт процесса, поднимается к седлу входного вентиля и за ним попадает в камеру: вверх к разделителю, вбок к уравнительному и дренажу. При закрытых уравнительном и дренаже потока нет, передаётся только давление.',[...t.src,own]];
  n.vent=['Дренаж',t.gas?'Дренаж блока стоит между двумя уравнительными. Сброс камер: закрыть входные, открыть оба уравнительных, затем дренаж. На фланце есть и дренажи самого датчика. Сброс на стенде идёт в приёмник 90 кПа.':t.n===3?'В этом блоке дренажа нет. Давление из камер стравливают дренажами датчика на копланарном фланце. Сброс на стенде идёт в приёмник 90 кПа.':t.n===4?'Один дренаж на стороне HP, порт сброса снизу. Камеру LP сбрасывают через открытый уравнительный. Со стороны LP на фланце оставлен дренаж датчика.':'У каждой камеры свой дренаж с портом 1/4 NPT. К порту подключают и калибратор при поверке на месте.',t.src];
  n.equal=['Уравнительный',(t.gas?'Два вентиля подряд с полостью между ними. Камеры HP и LP соединяются, только когда открыты оба.':'Соединяет камеры HP и LP за входными вентилями.')+' В работе закрыт. Для проверки нуля закрывают вход LP, затем открывают уравнительный: обе камеры под давлением HP, Δp = 0.',[manual(54),...t.src]];
  n.block=[t.title,t.text,[...t.src,code]];
  n.lines=['Импульсные трубки',cd?'Идут от отборов до и после фильтра к портам блока. Перепутанные трубки меняют знак Δp.':'При выносном монтаже датчик с блоком стоит отдельно, а давление от первичного элемента приходит по двум трубкам. Сам элемент ('+flowOf[k]+') виден в штатном исполнении.',[manual(39)]];
  delete n.mount;delete n.slots;return n};
 return cache[key]={frame,cuts,notes,build:kit=>build(kit,k,id,t),scheme:(c,s,r)=>scheme(c,s,r,k,id,t),facts:base.facts,
  mount:cd?'Газопровод · выносной блок, '+t.name.split(' · ')[0]:'Выносной монтаж · '+t.name.split(' · ')[0],
  info:t.title+'. '+t.text+' Кольца: синие — входные, зелёное — уравнительный, красные — дренажи.',
  explain:base.explain+' Выбран выносной блок '+t.title+': '+t.text+' Наружная форма, места вентилей и портов взяты с чертежей изготовителя, ход каналов внутри и трубки показаны условно.'};
}
window.RoseManifolds={types:TYPES,unit,list:k=>window.RoseUnits?.[k]?Object.entries(TYPES).map(([id,t])=>[id,t.name]):[]};
})();
