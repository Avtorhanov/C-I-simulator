/*
 * 3051CFP: расходомер со встроенной диафрагмой 1195, прямой монтаж, трёхвентильный блок (код D3).
 * Прибор стоит сбоку от трубы: блок 305 традиционного исполнения прикручен к двум рукам корпуса 1195.
 * Размеры: 00813-1000-4485 с. 25, 46 (межосевое 53,98, проточка 27,86, пластина 4,11, рукоятки 223,5, до торца
 * дренажа 134,5). Состав корпуса: 00809-0100-4686 рис. 2-7 и 00813-0107-4485 рис. 8. Схема вентилей: 00809-0100-4001 с. 53–54.
 * Учебное: трассы сверлений и форма отливок, фаска отверстия, длины труб (у прибора вход 568 и выход 276 мм),
 * вход слева (на чертеже 4485 с. 25 — справа), дно болтовых гнёзд.
 */
(()=>{
const D=27.86,d0=12.7,beta=d0/D,loss=1-beta**1.9,Y=5,PZ=-135,X0=-264,X1=172;
const M35='https://www.emerson.com/documents/automation/manual-rosemount-integral-orifice-flowmeter-series-en-76146.pdf#page=';
const ORI='https://www.emerson.com/is/content/emerson/en/measurement-instrumentation/technical/products/dp-flow/documents/product-data-sheet-rosemount-dp-flow-installation-and-flowmeter-orientation.pdf#page=';
const MAN='https://www.emerson.com/is/content/emerson/en/measurement-instrumentation/technical/products/pressure/documents/doc-rosemount-3051-00809-0100-4001.pdf#page=';
const SEN='https://www.emerson.com/is/content/emerson/en/measurement-instrumentation/technical/products/pressure/documents/manual-rosemount-3051-revision-5.pdf#page=11';
const R35=(n,p)=>['РЭ 1195 · 00809-0100-4686 с. '+n,M35+p],DOC=p=>['00813-0107-4485 с. '+p],DRW=p=>['00813-1000-4485 с. '+p,ORI+p],R30=(n,p)=>['РЭ 3051 · 00809-0100-4001 с. '+n,MAN+p],CELL=['00809-0100-4051 · PDF 11',SEN];
// Радиус струи в долях радиуса трубы: сужение до отверстия, сжатое сечение за пластиной, расширение.
const jet=[[X0,1],[-34,1],[-18,.93],[-9,.74],[-3.5,.52],[-1.6,.45],[1,.41],[7,.37],[14,.355],[22,.365],[40,.47],[66,.66],[100,.87],[135,.98],[X1,1]];
const wide=x=>{let i=1;while(i<jet.length-1&&x>jet[i][0])i++;const [a,p]=jet[i-1],[b,q]=jet[i];return p+(q-p)*Math.max(0,Math.min(1,(x-a)/(b-a)))};
// Доля перепада p(x): 1 — до пластины, 0 — у отбора LP, минимум в сжатом сечении, возврат по (1−β^1,9).
const drop=x=>{const f=t=>t*t*(3-2*t),u=(a,b)=>f(Math.max(0,Math.min(1,(x-a)/(b-a))));return x<-2?1+.02*u(-16,-3):x<4?1.02*(1-u(-2,3)):-.1*u(4,14)+(.1+1-loss)*u(16,130)};
const flat=c=>c==='top'||c==='plate',blocked=(s,i)=>s.block[i]||s.fault===['hp','lp'][i],back=s=>s.fault==='swap';
let ink=null;
const unit={
 frame:{top:214,bottom:-92,width:490,center:-22,az:.44,el:.24},
 cuts:[
  {id:'main',name:'Отсечки',hint:'Вертикально через отсечные вентили',note:'block',az:.2,el:.12,zoom:2.05,dy:-48,px:46},
  {id:'top',name:'Весь путь',hint:'Сверху: труба, пластина, отборы, блок',note:'process',n:[0,1,0],at:[0,Y+.07,0],bare:true,az:0,el:1.28,zoom:1.12,dy:-56,px:0,pz:-58},
  {id:'plate',name:'Диафрагма',hint:'Крупно: пластина и угловые отборы',note:'primary',n:[0,1,0],at:[0,Y+.07,0],bare:true,az:0,el:1.28,zoom:3.1,dy:-56,px:56,pz:-112},
  {id:'equal',name:'Уравнительный',hint:'Вертикально через уравнительный вентиль',note:'equal',n:[0,0,1],at:[0,0,12],az:.3,el:.12,zoom:2.3,dy:-66,px:46,pz:12},
  {id:'ventH',name:'Поперёк HP',hint:'Поперёк трубы через дренаж HP',note:'vent',n:[-1,0,0],at:[-27.15,0,0],az:-1.3,el:.12,zoom:2.1,dy:-46,px:20,pz:-48},
  {id:'ventL',name:'Поперёк LP',hint:'Поперёк трубы через дренаж LP',note:'vent',n:[1,0,0],at:[27.15,0,0],az:1.3,el:.12,zoom:2.1,dy:-46,px:72,pz:-48}
 ],
 // Прибор сбоку от трубы ставят и на газ, и на жидкость (РЭ 00809-0100-4001, с. 40).
 option:{name:'Среда',list:[['gas','Газ'],['water','Вода']]},wet:o=>o==='water',
 build(kit){
  const {T,mats:m,part,body}=kit,note=kit.note,HL=['H','L'];
  const own=[kit.fluid('leadH',(s,r)=>back(s)?r.lp:r.hp),kit.fluid('leadL',(s,r)=>back(s)?r.hp:r.lp)];
  const bore=[0,1].map(i=>kit.fluid('tap'+HL[i],(s,r)=>s.fault===['hp','lp'][i]?(i?r.l:r.h):back(s)===!!i?r.hp:r.lp));
  // Деталь с началом координат в точке p: к ней приходит выноска.
  const at=(name,key,mat,p,off,shell)=>part(name,body(key).translate(-p[0],-p[1],-p[2]),mat,...p,off,shell);
  const wet=(key,mat,off,n)=>{const q=note(kit.solid('Среда '+(key.endsWith('H')?'HP':'LP'),key,mat,off,false),n);q.renderOrder=-1;return q};
  note(kit.solid('Блок вентилей 305','block',m.steel,[0,-34,0]),'block');
  for(const i of [0,1]){
   const d=i*2-1,h=HL[i],arm=[d*34,-34,-50],x=27*d;
   note(kit.solid('Корпус 1195 · '+(i?'выход':'вход'),'body'+h,m.cast,arm),'primary');
   note(kit.solid('Труба · '+(i?'выход':'вход'),'pipe'+h,m.metal,[d*50,-34,-50]),'primary');
   at('Кольцо пластины','seal'+h,m.black,[2*d,Y,PZ],[d*15,-34,-50],false).userData.half=d;
   const seal=note(at('Прокладка блока','face'+h,m.black,[x,Y,-52.5],[d*20,-34,-22],false),'process');
   kit.label(seal,i?'Отбор LP':'Отбор HP',d,.69);
   wet('lead'+h,own[i],arm,'process');wet('tap'+h,bore[i],[0,-34,0],'process');wet('cam'+h,kit.chamber(i),[0,-34,0],'process');wet('out'+h,kit.spent(i),[0,-34,44],'vent');
   const grip=kit.needleValve({at:[33*d,Y,0],dir:[d,0,0],face:18.5,long:56,type:'block',i,off:[d*42,-34,0]});
   kit.label(grip,i?'Отсечка LP':'Отсечка HP',d,.59);
   const vent=kit.drainValve({at:[x,Y,52],dir:[0,0,1],i,out:Math.PI,off:[0,-34,44]});
   if(i)kit.label(vent,'Дренаж',1,.79);
   note(kit.plug(i,[x,Y,-58],'z',2.36,6),'process');
   // Шпильки C: рука 1195 к блоку, гайка со стороны трубы.
   for(const e of [-1,1]){
    const y=Y+e*20.65;
    kit.placed('Шпилька блока',kit.cyl(5.4,-13,22.5,24),m.zinc,[x,y,-62],[0,0,1],[d*34,-34,-28],false);
    kit.placed('Гайка блока',body('nut'),m.dark,[x,y,-62.2],[0,0,-1],[d*34,-34,-66],true);
    // Шпильки B: стягивают половины корпуса через пластину.
    for(const q of [-1,1])kit.placed('Гайка корпуса',body('nut'),m.shine,[20.2*d,Y+e*28,PZ+q*28],[d,0,0],[d*62,-34,-50],true);
   }
  }
  for(const e of [-1,1])for(const q of [-1,1])kit.placed('Шпилька корпуса',kit.cyl(4.95,-33,33,24),m.bright,[0,Y+e*28,PZ+q*28],[1,0,0],[0,-34,-50],false);
  // Швы у двух половин корпуса — отдельные детали: при разборке половины расходятся.
  for(const d of [-1,1]){const g=body('bead'),p=g.attributes.position,ix=g.index.array,own=[];for(let i=0;i<ix.length;i+=3)if(d*(p.getX(ix[i])+p.getX(ix[i+1])+p.getX(ix[i+2]))>0)own.push(ix[i],ix[i+1],ix[i+2]);
   g.setIndex(own);part('Сварной шов',g,m.shine,0,0,0,[d*50,-34,-50],true).userData.half=d}
  kit.label(note(at('Пластина диафрагмы','plate',m.bright,[0,Y,PZ],[0,-34,-50],false),'primary'),'Пластина Ø12,70',-1,.8);
  kit.label(kit.needleValve({at:[8,0,12],dir:[0,-1,0],face:26,long:52,type:'equal',ring:'green',off:[0,-78,0]}),'Уравнительный',1,.89);
  // Гравировка хвостовика: сторона входа обращена к HP (РЭ 1195, п. 2.3.3).
  const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d');g.fillStyle='#20262a';g.textAlign='center';g.font='600 40px Arial';g.fillText('INLET',128,48);g.fillText('0500',128,100);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  const tag=part('Метка пластины',new T.PlaneGeometry(26,13),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}),-2.2,Y,PZ-49,[0,-34,-50]);tag.rotation.y=-Math.PI/2;
  tag.addEventListener('removed',()=>{map.dispose();tag.material.dispose()});
  // Стрелка на трубе.
  const s=new T.Shape([[-24,-3.4],[4,-3.4],[4,-9],[24,0],[4,9],[4,3.4],[-24,3.4]].map(v=>new T.Vector2(...v))),ag=new T.ExtrudeGeometry(s,{depth:.8,bevelEnabled:false}),v=ag.attributes.position;
  for(let i=0;i<v.count;i++){const a=v.getY(i)/17.2,r=16.9+v.getZ(i);v.setY(i,r*Math.sin(a));v.setZ(i,r*Math.cos(a))}
  const arrow=part('Направление потока',ag,m.tracer,-150,Y,PZ,[-50,-34,-50]);
  kit.tick((s,r,dt,c)=>{arrow.visible=c.mode==='solid'&&s.input>0&&!s.paused;arrow.rotation.z=back(s)?Math.PI:0});
  // Карта давления в плоскости y = 5: качественная окраска между HP и LP.
  const nx=150,xs=Array.from({length:nx+1},(_,i)=>{const t=i/nx*2-1;return t<0?X0*(-t)**2.1:X1*t**2.1}),pos=[],idx=[];
  for(const x of xs){const r=x>-2.06&&x<2.06?(x<-1?6.3:6.3+(x+1)):13.85;pos.push(x,Y-.35,PZ-r,x,Y-.35,PZ+r)}
  for(let i=0;i<nx;i++){const a=2*i;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
  const pg=new T.BufferGeometry(),tone=new T.Float32BufferAttribute(new Float32Array(pos.length),3);pg.setAttribute('position',new T.Float32BufferAttribute(pos,3));pg.setAttribute('color',tone);pg.setIndex(idx);
  const field=part('Карта давления',pg,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide,toneMapped:false}),0,0,0,[0,-34,-50]);field.name='Тень';
  let seen='';const cold=new T.Color(RoseCell.hue(RoseCell.KNEE)),deep=new T.Color(0x0d3f96),mix=new T.Color(),even=.5*(1+RoseCell.KNEE);
  kit.tick((s,r,dt,c)=>{
   field.visible=flat(c.cut);const key=back(s)+'|'+Math.min(1,Math.abs(r.dp)/(.02*s.span)).toFixed(2);if(!field.visible||key===seen)return;seen=key;
   const on=+key.split('|')[1];
   xs.forEach((x,i)=>{const p=drop(back(s)?-x:x);if(p<0)mix.copy(cold).lerp(deep,Math.min(1,-p*8));else mix.set(RoseCell.hue(even+(RoseCell.KNEE+(1-RoseCell.KNEE)*Math.min(1,p)-even)*on));for(const j of [0,1])tone.setXYZ(2*i+j,mix.r,mix.g,mix.b)});
   tone.needsUpdate=true;
  });
  // Поток. Метки за плоскостью разреза срезаются.
  ink||=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false,clippingPlanes:MachineKit.CUTS[0].planes,clipIntersection:true});
  const run=(path,when,o)=>{const st=kit.trickle(path,when,o);st.mesh.material=ink;return st};
  for(const e of [1,-1]){
   const q=s=>back(s)===(e<0)?s.input/110:0,side=(c,h)=>flat(c.cut)?-Math.abs(h)-.6:h;
   run((l,c)=>{const n=16,a=(l+.5)*2.39996,R=D/2*.86*Math.sqrt((l+.5)/n),h=side(c,R*Math.cos(a)),z=R*Math.sin(a);return jet.map(([x,k])=>[e*(e<0?Math.max(x,-X1):x),Y+h*k,PZ+z*k])},q,
    {lanes:16,per:9,r:.75,len:5,speed:x=>Math.min(3.6,wide(e*x)**-1.25),swirl:x=>{x*=e;return x>30&&x<140?1.1*Math.sin(Math.PI*(x-30)/110):0}});
   // Возвратные вихри в углу за пластиной.
   run((l,c)=>{const a=flat(c.cut)?(l%2?-.16:Math.PI+.16):l*Math.PI/4+.4,w=l>>1&1?1:.62,P=(x,r)=>[e*x,Y+r*Math.sin(a)-(flat(c.cut)?.4:0),PZ+r*Math.cos(a)];
     const L=6+34*w;return [P(6,8.6),P(14,6.9),P(L*.7,7.2),P(L,9),P(L*.8,12.3),P(18,12.9),P(8,12.5),P(5,10.6),P(6,8.6)]},q,{lanes:4,per:9,r:.6,len:2.6,color:0xbfe9ff});
  }
  // Каналы: сброс через дренаж и переток через открытый уравнительный.
  const inlet=d=>[[27*d,Y,-50],[27*d,Y,0],[38*d,Y,0],[38*d,20,0],[27*d,18,4]];
  const o={per:14,r:.75,len:2.6};
  for(const i of [0,1]){
   const d=i*2-1,over=r=>Math.max(0,(i?r.l:r.h)-Rose.receiver)/1e4,go=(s,r)=>s.vent[i]&&over(r)>1e-4?.35+.65*Math.min(1,over(r)):0;
   run([[3.3*d,Y,PZ+12.6],[27*d,Y,-65],...inlet(d)],(s,r)=>blocked(s,i)?0:go(s,r),{...o,per:30});
   run([[27*d,18,4],[27*d,16,8],[27*d,Y,8],[27*d,Y,59],[27*d,-7,59]],go,o);
   kit.jet(i,[27*d,-7,59],[0,-1,0]);
  }
  run([...inlet(-1),[-27,16,8],[-27,Y,8],[-27,Y,12],[8,Y,12],[8,-9,12],[27,-9,12],[27,Y,12],[27,Y,8],[27,16,8],...inlet(1).reverse()],
   (s,r)=>s.eq&&!blocked(s,0)&&!blocked(s,1)&&s.fault!=='equal'&&Math.abs(r.dp)>1?(back(s)?-1:1)*Math.min(1,.25+Math.abs(r.dp)/s.span):0,{...o,per:44});
 },
 facts:(s,r)=>'β = 12,70 / 27,86 = '+beta.toFixed(3).replace('.',',')+' · скорость в отверстии в '+(1/beta**2).toFixed(1).replace('.',',')+' раза выше, чем в трубе · Δp '+(r.dp/1000).toFixed(2).replace('.',',')+' кПа',
 explain:'Прямой монтаж, код F010 · 0500 · D3: линия 1 дюйм, отверстие 12,70 мм, трёхвентильный блок. Прибор стоит сбоку от трубы. Поток сжимается в одном отверстии, сразу за пластиной струя ещё сужается, затем расширяется. Перепад снимают угловые отборы у самой пластины. Δp = Δp₁₀₀ · (Q/Q₁₀₀)², шкала 16 кПа учебная. Трассы сверлений, форма отливок, фаска отверстия и карта давления учебные. Трубы укорочены: у прибора с фланцами класса 150 вход 568 мм, выход 276 мм. Вход показан слева. Стенд не заменяет РЭ производителя.',
 mount:'Линия 1 дюйм · диафрагма 1195',
 info:'Прибор стоит сбоку от трубы: блок вентилей прикручен к двум рукам корпуса 1195. Отсечки слева и справа, уравнительный снизу, дренажи спереди.',
 notes:s=>({
  membrane:['Мембрана Δp','Края закреплены. Центр прогибается к стороне с меньшим давлением. Жёлтая стрелка показывает направление, пунктир отмечает ноль. Прогиб увеличен.',[CELL]],
  electrode:['Электроды','При прогибе меняются зазоры между мембраной и электродами, а с ними и ёмкости. Электроника преобразует изменение в сигнал. Геометрия условна.',[CELL]],
  oil:['Масло сенсора','Бирюзовым показано силиконовое масло. Две раздельные полости передают давление на мембрану. Сквозного потока нет.',[CELL]],
  isolator:['Разделители','Две гофрированные мембраны отделяют среду в блоке от масла сенсора. Кромки закреплены.',[CELL,DOC(121)]],
  process:['Отборы и каналы','Угловой отбор выходит в трубу вплотную к пластине. От него сверление идёт внутри руки корпуса 1195 в блок, к седлу отсечки, а за седлом поднимается под разделитель. Импульсных трубок нет, межосевое 54 мм совпадает с сенсором. В работе среда в каналах стоит и только передаёт давление.'+(s?.fault==='swap'?' Отказ «HP и LP перепутаны» показан как корпус 1195, поставленный против потока.':''),[DOC('121, 236'),DRW(46)]],
  vent:['Дренаж','Два клапана ввёрнуты в переднюю грань блока. Игла открывает боковой выход из камеры перед разделителем. '+(s?.wet?'Среда — вода, она почти не сжимается. Отсечка закрыта: давление падает сразу, вытекает несколько капель, камера остаётся полной, потому что воздуху войти некуда. Отсечка открыта: вода идёт насквозь. На жидкости через этот клапан выпускают газ, РЭ советует ставить его выходом вверх.':'Сброс идёт в атмосферу. Отсечка закрыта — давление в камере падает до нуля. Отсечка открыта — газ идёт насквозь, давление держится между отбором и атмосферой: на стенде около трети давления отбора. Среда — газ: уровня в камере нет.')+' На стенде выход направлен вниз.',[R30('40, 53–54',48),DOC(121)]],
  equal:['Уравнительный','Стоит снизу блока, ручка вниз, кольцо зелёное. Соединяет камеры HP и LP за отсечными вентилями. В работе закрыт. Для подстройки нуля под давлением закрывают отсечку LP, затем открывают уравнительный.',[R30('53–54',61)]],
  block:['Отсечки','Вентили слева и справа, кольца синие. Конус перекрывает сверление между отбором и камерой. За закрытым седлом остаются камера, дренаж и линия к уравнительному. Если дренаж закрыт, давление там запирается.',[R30('53–54',61),DRW(25)]],
  electronics:['Электроника','Преобразователь переводит изменение ёмкости в цифровой сигнал. Выходной каскад задаёт ток 4–20 мА.',[CELL]],
  primary:['Диафрагма 1195','Пластина зажата между двумя половинами корпуса на четырёх шпильках и встаёт по оси сама. Отверстие одно, Ø12,70 мм (код 0500), кромка прямоугольная. Труба проточена до 27,86 мм, β = 0,456. Точная проточка и центровка убирают ошибки, которые в малой трубе особенно заметны. Сторона INLET обращена к HP. Для 1 дюйма есть отверстия 3,81; 6,35; 8,76; 12,70; 16,00 и 20,32 мм.',[DOC('5, 94, 97, 237'),R35('5–6',11),DRW(25)]]
 }),
 scheme(c,s,r){
  const {path,text,fmt}=c,run=s.input>0&&!s.paused,swap=back(s),P=c.feed,C=c.cam;
  const trace=(d,w=2.4,rev)=>`<path data-tracer="" d="${d}" stroke="${c.f}" fill="none" stroke-linecap="round" stroke-width="${w}" stroke-dasharray="9 19" stroke-dashoffset="${c.dash}"/>`;
  const line=(d,col,w=4.5)=>path(d,c.bg,w+3.5)+path(d,col,w);
  // Вентиль на оси: 0 — центр седла, +x — наружу.
  const valve=(id,x,y,a,open,ring,hit)=>`<g data-valve="${id}" transform="translate(${x} ${y}) rotate(${a})"><rect x="${hit[0]}" y="-17" width="${hit[1]}" height="34" fill="transparent"/>`
   +path('M14 -9H34V9H14Z',c.muted,1.5,c.b)+path('M34 -7H42V7H34Z','none',0,ring)+path(`M${open?7:0} 0L${open?14:7} -5H${open?56:49}V5H${open?14:7}Z`,c.ink,1.2,open?c.f:c.ink)+path(`M${open?57:50} -15V15`,c.ink,6)+'</g>';
  let o='';
  // Блок 305 и корпус 1195 с руками
  o+=`<g data-part="block">${path('M86 166H314V262H86Z',c.d,2,c.b)}</g>`;
  o+=`<g data-part="primary">${path('M128 262H172L196 292V352H132V338H112V298H128Z',c.d,2,c.b)}${path('M272 262H228L204 292V352H268V338H288V298H272Z',c.d,2,c.b)}`
   +path('M16 298H384V338H16Z','none',0,c.bg)+path('M16 298H197M203 298H384M16 338H197M203 338H384',c.ink,3)+path('M200 286V309M200 327V360',c.ink,7)+'</g>';
  if(run){
   const k=swap?-1:1,X=x=>200+k*(x-200);
   for(const q of [-1,1])o+=trace(`M${X(22)} ${318+13*q}H${X(140)}C${X(170)} ${318+13*q} ${X(182)} ${318+6.5*q} ${X(200)} ${318+5.6*q}S${X(226)} ${318+4*q} ${X(238)} ${318+4.6*q}C${X(268)} ${318+6*q} ${X(300)} ${318+13*q} ${X(330)} ${318+13*q}H${X(378)}`)
    +path(`M${X(211)} ${318+15*q}Q${X(232)} ${318+18*q} ${X(240)} ${318+13*q}Q${X(230)} ${318+8.5*q} ${X(214)} ${318+10*q}`,c.f,1.2);
   o+=trace(`M${X(22)} 318H${X(378)}`);
  }
  // Каналы: угловой отбор, рука, блок до седла; за седлом камера, дренаж и линия уравнительного.
  o+='<g data-part="process">';
  for(const i of [0,1]){const X=x=>i?400-x:x;
   o+=line(`M${X(193)} 300L${X(146)} 266V238H${X(120)}`,P[i])+line(`M${X(114)} 238H${X(104)}V208H${X(146)}V163`,C[i])+line(`M${X(146)} 184H${X(92)}`,C[i],3.5);
  }
  o+=line('M146 208H193',C[0],3.5)+line('M254 208V230H200V222',C[1],3.5)+path('M193 208H200V214',C[0],3.5)+'</g>';
  if(s.fault==='equal')o+=path('M146 196H254',c.f,3);
  if(s.eq&&!s.paused&&!blocked(s,0)&&!blocked(s,1)&&Math.abs(r.dp)>1)o+=trace(swap?'M254 266V238H296V208H254V230H200V208H146V208H104V238H146V266':'M146 266V238H104V208H200V230H254V208H296V238H254V266',2);
  for(const i of [0,1]){const X=x=>i?400-x:x,p=i?r.l:r.h;
   if(!s.block[i])o+=path(`M${X(121)} 238H${X(112)}`,C[i],4.5);
   o+=valve('b'+i,X(117),238,i?0:180,!s.block[i],'#2f5ce8',[-6,70]);
   o+=`<g data-valve="v${i}">`+`<rect x="${X(70)-26}" y="168" width="52" height="32" fill="transparent"/>`+path(`M${X(92)} 184L${X(78)} 176V192Z`,c.ink,1.5,s.vent[i]?c.f:c.ink)+path(`M${X(78)} 184H${X(60)}`,s.vent[i]?C[i]:c.muted,3.5)
    +(s.vent[i]&&p>Rose.receiver+1&&!s.paused?trace(`M${X(92)} 184H${X(50)}`,2.2):'')+'</g>';
   if(s.fault===['hp','lp'][i])o+=path(`M${X(153)} 262L${X(165)} 278`,'#e2382d',8);
  }
  if(s.eq)o+=path('M200 212V224',C[0],3.5);
  o+=valve('eq',200,216,90,s.eq,'#1f9a55',[-4,64]);
  const t=(x,y,v,col=c.muted,z=11)=>text(x,y,v,col,z);
  o+=t(42,176,'Дренаж')+t(358,176,'Дренаж')+t(42,200,s.vent[0]?'открыт':'закрыт')+t(358,200,s.vent[1]?'открыт':'закрыт')
   +t(43,268,'Отсечка')+t(357,268,'Отсечка')+t(43,281,s.block[0]?'закрыта':'открыта')+t(357,281,s.block[1]?'закрыта':'открыта')+t(200,177,'Блок 305')+t(200,191,s.eq?'Уравнит. открыт':'Уравнит. закрыт')
   +t(158,349,'1195')+t(238,349,'Ø12,70');
  // Давление вдоль трубы: форма кривой, концы подписаны
  const on=s.input>0?1:0,g=x=>{const q=(swap?200-x:x-200),v=drop(q*(q<0?1.3:.95));return 388-22*(on?v:.5)},pts=[];
  for(let x=16;x<=384;x+=x>180&&x<240?1:4)pts.push(x+' '+g(x).toFixed(1));
  o+=path('M'+pts.join('L'),c.f,2.2)+t(swap?330:72,swap?360:380,'p '+fmt(r.hp)+' кПа',c.h,12)+t(swap?72:328,swap?395:366,'p '+fmt(r.lp)+' кПа',c.l,12);
  return o;
 },
 beta,drop
};
(window.RoseUnits??={}).CFP=unit;
})();
