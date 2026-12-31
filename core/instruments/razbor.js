/*
 * План разборки 3051 для core/dismantle.js. Порядок по РЭ 00809-0100-4001 ред. KB, пп. 5.4.1–5.5.3, 3.8.5, 3.8.6, 3.11:
 * провода и кабель → крышка клемм → клеммный блок на двух невыпадающих винтах → крышка электроники → ЖКИ на двух винтах →
 * плата: два невыпадающих винта, выдвинуть, снять фишку шлейфа, вынуть → фишку в чёрную заглушку → стопорный винт на оборот →
 * корпус свинтить с модуля → четыре болта фланца → модуль → кольца PTFE.
 * В РЭ датчик сначала снимают с процесса целиком. Здесь болты тоже можно отвернуть первыми: голова уйдёт вместе с модулем.
 * Условно (в РЭ 3051 нет): вентили и дренажи из блока, сам блок, диафрагмы, зонд, фланец DN50. Труба и сосуд остаются на месте.
 * Мм, оси прибора. Снятое ложится столбцами слева и справа, в плоскости кадра (угол az).
 */
function RosePlan({id,k,U,parts,loose}){
 const L=k==='L',mf=U?.mf||'',az=U?.frame.az??.0,C=Math.cos(az),S=Math.sin(az),pi=Math.PI;
 const all=parts.map(p=>p.obj),named=(...n)=>all.filter(o=>n.includes(o.name)),like=r=>all.filter(o=>r.test(o.name)),home=o=>parts.find(p=>p.obj===o).p;
 // Точка стола: x вправо по экрану, y вверх, z к зрителю. to — полное смещение детали с центром c.
 const at=(x,y,z=0)=>[x*C+z*S,y,z*C-x*S],to=(c,x,y,z=0)=>at(x,y,z).map((v,i)=>v-c[i]);
 const X=L?178:152,LX=L?290:-X,UP=k==='CFP'?45:0,steps=[],add=(id,name,kind,objs,text,o={})=>{if(objs.length)steps.push({id,name,kind,objs,text,needs:[],...o})};
 const head=all.filter(o=>o.parent?.name==='Голова'||o.parent?.parent?.name==='Голова'),only=(list,f)=>list.filter(f),z=o=>home(o).z;
 const lid=d=>only(like(/^(Крышка|Рёбра крышки|Стекло|Воронка окна|Надпись крышки)$/),o=>d>0?front(o):!front(o));
 // Обе крышки стоят в центре головы, различаются рёбрами: деталь после ребра с z > 0 — передняя.
 const front=o=>/^(Стекло|Воронка окна|Надпись крышки)$/.test(o.name)||(o.name==='Рёбра крышки'?z(o)>0:o.geometry.boundingBox.max.z>50);
 for(const o of named('Крышка'))if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
 // Фишка шлейфа остаётся в приборе: её место считает стенд, от разъёма платы до чёрной заглушки.
 const along=(t,q)=>{const n=q.length-1,j=Math.min(n-1,Math.floor(t*n)),f=t*n-j;return q[j].map((v,i)=>v+(q[j+1][i]-v)*f*f*(3-2*f))};
 // ---------- Клеммный отсек
 const rear=lid(-1),cable=named('Кабель'),wires=named('Жилы кабеля'),gland=named('Гайка ввода'),block=named('Клеммный блок'),bs=named('Винт клеммного блока');
 // У 3051L за головой проходит сухая линия LP: снятое обходит её сверху.
 const over=L?110:0,back=(c,y,out)=>[[0,over,-out],to(c,LX,Math.max(y,c[1]+over),-out-30)];
 add('rear','Крышка клеммного отсека','thread',rear,'Отверните крышку со стороны FIELD TERMINALS: ключ в пазы, против часовой стрелки.',
  {axis:[0,0,-1],pivot:[0,157,-54],turns:6,out:15,move:L?back([0,157,-54],250,15):[to([0,157,-54],-40,157,-150),to([0,157,-54],LX,250+UP,-120)],away:to([0,157,-54],LX,250+UP),turn:[0,az,0]});
 add('wires','Жилы кабеля','plug',wires,'Ослабьте винты «+» и «−», выведите наконечники из-под шайб.',
  {axis:[0,0,-1],out:7,ride:true,needs:['rear'],on:(t,p)=>loose.core=p.shift});
 add('gland','Гайка ввода','thread',gland,'Отверните гайку кабельного ввода: она отпустит кабель.',
  {axis:[1,0,0],pivot:[80,181,-22],turns:4,out:9,ride:true,needs:['wires']});
 add('cable','Кабель','slide',cable,'Вытяните кабель через ввод. Наконечники не зацепите за край.',
  {needs:['wires','gland'],also:[...wires,...gland],move:[[118,0,0],to([90,181,-22],L?240:205,325+UP)],away:to([90,181,-22],L?240:205,325+UP),on:(t,p)=>loose.cable=Math.hypot(...p.shift),ms:1900});
 add('bscrews','Винт клеммного блока','screw',bs,'Ослабьте два винта блока, на 9 и 5 часов. Они невыпадающие.',{axis:[0,0,-1],turns:4,out:4,ride:true,needs:['rear']});
 add('block','Клеммный блок','lift',block,'Потяните блок на себя: он сойдёт с двух штырей корпуса.',
  {needs:['bscrews','cable'],also:bs,move:L?back([0,151,-22],160,44):[[0,0,-46],to([0,151,-22],LX,160+UP,-90)],away:to([0,151,-22],LX,160+UP),turn:[0,pi+az,0]});
 // ---------- Отсек электроники
 const lcd=named('Плата ЖКИ','Корпус ЖКИ','Индикация'),jump=named('Перемычка'),ls=named('Винт ЖКИ'),board=named('Плата электроники'),ms=named('Винт платы'),lead=named('Фишка шлейфа');
 add('front','Крышка электроники','thread',lid(1),'Отверните крышку с окном. Плата чувствительна к статике: наденьте браслет.',
  {axis:[0,0,1],pivot:[0,157,54],turns:6,out:15,move:[to([0,157,54],20,157,130),to([0,157,54],X,250+UP,110)],away:to([0,157,54],X,250+UP),turn:[0,az,0]});
 add('jumpers','Перемычка','plug',jump,'Снимите перемычки ALARM и SECURITY. Запомните их положение.',
  {axis:[0,0,1],out:8,needs:['front'],move:to([0,157,50],X+52,160+UP,60),away:to([0,157,50],X+52,160+UP)});
 add('lscrews','Винт ЖКИ','screw',ls,'Ослабьте два невыпадающих винта слева и справа от индикатора.',{axis:[0,0,1],turns:4,out:3,ride:true,needs:['front']});
 add('lcd','Корпус ЖКИ','plug',lcd,'Снимите индикатор прямо на себя: под ним межплатный разъём.',
  {axis:[0,0,1],out:24,needs:['lscrews'],also:[...ls,...jump],move:[to([0,157,41],20,157,120),to([0,157,41],X,160+UP,90)],away:to([0,157,41],X,160+UP),turn:[0,az,0]});
 add('mscrews','Винт платы','screw',ms,'Ослабьте два невыпадающих винта, которые держат плату в корпусе.',{axis:[0,0,1],turns:5,out:4,ride:true,needs:['lcd']});
 add('pull','Плата электроники','slide',board,'Медленно выдвиньте плату за два винта. Её держит шлейф сенсора.',
  {move:[0,0,27],ride:true,needs:['mscrews'],on:(t,p)=>loose.pull=p.shift});
 add('lead','Фишка шлейфа','plug',lead,'Нажмите защёлку, снимите фишку шлейфа и уложите её в чёрную заглушку.',
  {axis:[0,-.35,-1],needs:['pull'],on:t=>loose.lead=along(t,[[0,0,0],[0,-2,-7],[0,-6,-24],[0,-18.5,-29]]),ms:1300});
 add('board','Плата электроники','lift',board,'Выньте плату. Держите её за края.',
  {needs:['lead'],ride:false,also:ms,move:[to([0,157,18],10,157,120),to([0,157,18],X,75+UP,90)],away:to([0,157,18],X,75+UP),turn:[0,az,0]});
 // ---------- Корпус и модуль
 const plug=named('Заглушка','Шестигранник заглушки'),set=named('Стопорный винт'),
  apart=new Set([...rear,...lid(1),...cable,...wires,...gland,...block,...bs,...lcd,...jump,...ls,...board,...ms,...lead,...plug,...set,...named('Внутренняя заглушка шлейфа')]),
  shell=head.filter(o=>!apart.has(o)),module=all.filter(o=>o.userData.module),bolts=named(U?.bolted?'Болт блока':'Болт фланца'),RISE=80;
 add('plug','Заглушка','thread',plug,'Выверните заглушку свободного ввода шестигранным ключом.',
  {axis:[-1,0,0],pivot:[-70,181,-22],turns:5,out:22,away:L?[-34,-86,30]:to([-70,181,-22],-X,325+UP),move:L?[-26,-60,0]:[-50,60,0]});
 add('set','Стопорный винт','screw',set,'Ослабьте стопорный винт поворота корпуса на один оборот, ключ 5/64″.',{axis:[-Math.SQRT1_2,0,Math.SQRT1_2],turns:1,out:.8,ride:true,ms:700});
 add('shell','Литой корпус','thread',shell,'Свинтите корпус с сенсорного модуля. Заглушка и шлейф не должны за него цепляться.',
  {axis:[0,1,0],pivot:[0,150,0],turns:4,out:16,away:[0,RISE+30,0],needs:['board','cable','set'],also:[...rear,...lid(1),...block,...plug,...set],ms:1900});
 const low=!!U?.bolted;
 const row=bolts.map((o,i)=>(L?LX:-X)+(i-1.5)*21);
 add('bolts',low?'Болт блока':'Болт фланца','screw',bolts,low?'Крест-накрест отверните четыре болта снизу. Модуль придерживайте.':'Крест-накрест отверните четыре болта. Модуль придерживайте.',
  low?{axis:[0,-1,0],turns:7,out:64,away:bolts.map((o,i)=>{const p=home(o);return to([p.x,18,p.z],(p.x<0?-1:1)*158+Math.sign(p.z)*12,-46)})}
   :{axis:[0,1,0],turns:7,out:51,move:bolts.map(o=>[0,51,home(o).z<0?-58:46]),away:bolts.map((o,i)=>{const p=home(o);return to([p.x,26,p.z],row[i],75+UP)})});
 add('module','Основание сенсора','lift',module,'Снимите сенсорный модуль вверх. Не касайтесь разделительных мембран.',
  {away:[0,RISE,0],needs:['bolts'],also:[...shell,...lead,...named('Внутренняя заглушка шлейфа'),...cable,...board,...lcd]});
 add('rings','Кольцо PTFE','lift',all.filter(o=>o.userData.ring),'Осмотрите кольца PTFE. С надрезами и вмятинами — заменить.',{away:[0,mf||k==='CFA'?62:RISE-18,0],needs:['module']});

 // ---------- Ниже модуля
 const VALVE={v0:'Дренаж HP',v1:'Дренаж LP',b0:'Отсечной вентиль HP',b1:'Отсечной вентиль LP',eq:'Уравнительный вентиль',eq2:'Уравнительный вентиль LP',vm:'Дренаж блока',...(L?{v0:'Вентиль кольца, низ',t0:'Вентиль кольца, верх',b1:'Кран отбора LP',d1:'Дренаж сухой линии'}:{})};
 const groups=new Map();for(const o of all)if(o.userData.valve){const v=o.userData.valve;groups.set(v,[...(groups.get(v)||[]),o])}
 const gear=(prefix='')=>[...groups].flatMap(([v,list])=>v.startsWith(prefix)?list:[]),valves=(ids,needs=[])=>{
  for(const [v,list] of groups){if(!ids.test(v))continue;
   const o=list[0],s=o.userData.stroke,dir=(o.userData.axis||s.dir).toArray(),depth=(o.userData.depth??12)+(v[0]==='v'&&v!=='vm'?1:5),p=home(o),drain=depth<16;
   const pivot=L&&!o.userData.depth?[0,13,0]:[p.x,p.y,p.z];
   add('valve-'+v,VALVE[v],'thread',list,(v==='b1'&&L?'Выверните кран из корпуса':drain&&v!=='t0'&&!(L&&v==='v0')?'Выверните дренажный клапан':'Выверните вентиль из корпуса')+': резьба правая, против часовой стрелки.',{axis:dir,pivot,turns:drain?4:6,out:depth,away:dir.map(q=>q*(depth+(drain?26:34))),needs})}};
 const wet=like(/^(Среда|Сброс|Газ в|Камера|Полость)/).filter(o=>!o.userData.module);
 if(mf){
  add('mbolts','Болт блока','screw',named('Болт блока'),'Отверните снизу четыре болта блока.',{axis:[0,-1,0],turns:7,out:28,away:named('Болт блока').map(o=>[Math.sign(home(o).x)*42,-44,Math.sign(home(o).z)*10]),needs:['module','rings']});
  add('flange','Копланарный фланец','lift',named('Копланарный фланец'),'Снимите фланец с блока.',{away:[0,38,0],needs:['mbolts'],also:[...gear('v0'),...gear('v1'),...like(/^Камера фланца/)]});
  add('seals','Кольцо фланца','lift',named('Кольцо PTFE').filter(o=>!o.userData.ring),'Достаньте кольца из гнёзд блока.',{away:[0,17,0],needs:['flange']});
  valves(/^(b|e|vm)/);valves(/^v\d/);
  add('ports','Заглушка проверочного порта','screw',named('Заглушка проверочного порта'),'Выверните заглушки проверочных портов.',{axis:named('Заглушка проверочного порта').map(o=>o.userData.axis.toArray()),turns:5,out:8,away:named('Заглушка проверочного порта').map(o=>o.userData.axis.toArray().map(q=>q*26))});
 }else if(k==='CD'||k==='DL'){
  valves(/./);
  add('unions','Штуцер линии','thread',named('Штуцер линии').slice(0,1),'Отверните гайку штуцера линии HP.',{axis:[0,-1,0],pivot:[-27,-9,0],turns:4,out:2.5});
  add('unions2','Штуцер линии','thread',named('Штуцер линии').slice(1),'Отверните гайку штуцера линии LP.',{axis:[0,-1,0],pivot:[27,-9,0],turns:4,out:2.5});
  add('body','Блок вентилей 305','lift',named('Блок вентилей 305','Клеймо H и L','Маркер','Выход дренажа'),'Поднимите блок с импульсных линий.',{away:[0,30,0],needs:['module','unions','unions2'],also:[...gear(),...wet.filter(o=>!/^Газ/.test(o.name))]});
 }else if(k==='CFA'){
  add('nuts','Гайка головы','screw',named('Гайка головы'),'Отверните снизу четыре гайки головы зонда.',{axis:[0,-1,0],turns:4,out:9,away:named('Гайка головы').map(o=>[Math.sign(home(o).x)*36,-12,Math.sign(home(o).z)*8]),needs:['module','rings']});
  add('flange','Копланарный фланец','lift',named('Копланарный фланец'),'Снимите фланец с головы зонда.',{away:[0,38,0],needs:['nuts'],also:gear('v')});
  add('seals','Кольцо фланца','lift',named('Кольцо PTFE').filter(o=>!o.userData.ring),'Достаньте кольца из гнёзд головы зонда.',{away:[0,17,0],needs:['flange']});
  valves(/^[be]/);valves(/^v/);
  const pn=named('Гайка Pak-Lok');
  add('paknuts','Гайка Pak-Lok','screw',pn,'Убедитесь, что давления в трубе нет. Отверните три гайки Pak-Lok.',{axis:[0,1,0],turns:4,out:10,away:pn.map(o=>{const p=home(o),q=1+34/Math.hypot(p.x,p.z);return [p.x*(q-1),14,p.z*(q-1)]})});
  add('washers','Гровер','lift',named('Гровер'),'Снимите шайбы.',{move:[0,18,0],away:[0,18,0],needs:['paknuts']});
  add('plate','Прижимная плита','lift',named('Прижимная плита','Нажимная втулка'),'Поднимите плиту и нажимную втулку. Зонд остаётся в трубе.',{away:[0,14,0],needs:['washers']});
 }else if(k==='CFC'){
  valves(/./);
  const fn=named('Гайка фланца').filter(o=>z(o)>0),st=named('Шпилька фланца'),rn=named('Гайка фланца').filter(o=>z(o)<0);
  add('nuts','Гайка фланца','screw',fn,'Убедитесь, что трубопровод пуст. Отверните восемь гаек крест-накрест.',{axis:[0,0,1],turns:5,out:22,away:fn.map(()=>[0,0,40])});
  add('studs','Шпилька фланца','slide',st,'Вытяните шпильки назад.',{away:[0,0,-122],needs:['nuts'],also:rn});
  const ring=all.filter(o=>/^(Блок вентилей|Шейка|Обойма 405C|Знаки H и L|Шпилька блока|Гайка блока|Заглушка сверления|Выход дренажа|Заглушка порта Pt100|Пробка)$/.test(o.name)&&!o.userData.module);
  add('plate','Обойма 405C','slide',ring,'Разведите фланцы и выньте диафрагму 405C вместе с блоком.',{away:[262,0,0],needs:['studs','module','rings'],also:[...gear(),...wet,...like(/^(Канал отбора|Диафрагма)/)]});
  add('gaskets','Прокладка','lift',named('Прокладка','Центрирующее кольцо'),'Снимите прокладки и центрирующее кольцо. Прокладки ставят новые.',{away:[-196,0,0],needs:['plate']});
 }else if(k==='CFP'){
  valves(/./);
  const bn=named('Гайка блока');
  add('nuts','Гайка блока','screw',bn,'Отверните четыре гайки, которые держат блок на корпусе диафрагмы.',{axis:[0,0,-1],turns:4,out:12,away:bn.map(o=>[Math.sign(home(o).x)*40,Math.sign(home(o).y-5)*26,-14])});
  add('body','Блок вентилей 305','slide',named('Блок вентилей 305'),'Снимите блок со шпилек корпуса на себя.',{away:[0,0,52],needs:['nuts','module','rings'],also:[...gear(),...wet]});
  add('seals','Прокладка блока','slide',named('Прокладка блока'),'Снимите прокладки с портов корпуса.',{away:[0,0,20],needs:['body']});
  const cn=named('Гайка корпуса').filter(o=>home(o).x<0),cr=named('Гайка корпуса').filter(o=>home(o).x>0),half=d=>all.filter(o=>new RegExp('^(Корпус 1195|Труба) · '+(d<0?'вход':'выход')).test(o.name)||/^(Кольцо пластины|Сварной шов)$/.test(o.name)&&Math.sign(o.userData.half)===d);
  add('cnuts','Гайка корпуса','screw',cn,'Убедитесь, что трубопровод пуст. Отверните четыре гайки корпуса 1195.',{axis:[-1,0,0],turns:4,out:14,away:cn.map(o=>[-16,Math.sign(home(o).y-5)*34,Math.sign(home(o).z+135)*26])});
  add('cstuds','Шпилька корпуса','slide',named('Шпилька корпуса'),'Вытяните шпильки.',{away:[72,0,0],needs:['cnuts'],also:cr});
  add('halfL','Корпус 1195 · выход','slide',half(1),'Отведите выходную половину корпуса с трубой.',{away:[34,0,0],needs:['cstuds','body']});
  add('halfH','Корпус 1195 · вход','slide',half(-1),'Отведите входную половину.',{away:[-34,0,0],needs:['cstuds','body']});
  add('plate','Пластина диафрагмы','lift',named('Пластина диафрагмы','Метка пластины'),'Выньте пластину вверх. Острую кромку отверстия берегите.',{move:[0,104,0],away:[42,112,0],needs:['halfL','halfH']});
 }else{
  // Шаровой кран штуцера остаётся на сосуде.
  valves(/^(v1|d1|b1|v0|t0)$/);
  const lines=named('Гайка LP','Муфта LP'),pot=[...like(/^(Тройник линии|Отстойник|Конденсат|Газ в отстойнике|Ввод в отстойник)$/),...all.filter(o=>/^(Корпус вентиля|Канал к вентилю|Канал за седлом|Выход вентиля)$/.test(o.name)&&o.userData.note==='vent'),...gear('d1')];
  add('unions','Гайка LP','screw',lines,'Отверните накидные гайки сухой линии.',{axis:[[0,-1,0],[1,0,0]].slice(0,lines.length),turns:4,out:5,ride:true});
  add('line','Сухая линия LP','slide',named('Сухая линия LP'),'Отведите сухую линию назад. Открытые концы закройте.',{away:[40,0,-150],needs:['unions'],also:[...lines,...pot]});
  const fn=named('Гайка фланца').filter(o=>home(o).x>-100);
  add('nuts','Гайка фланца','screw',fn,'Убедитесь, что сосуд пуст. Отверните четыре гайки фланца DN50.',{axis:[1,0,0],turns:5,out:14,away:fn.map(o=>[22,Math.sign(home(o).y+20)*8,Math.sign(home(o).z)*34])});
  add('flange','Фланец DN50','slide',like(/^(Фланец DN50|Горловина|Переходник HP|Копланарный фланец|Разделитель HP|Кольцо фланцевой мембраны)$/),'Снимите фланец с сосуда. Мембрану не царапайте.',
   {away:[46,0,0],needs:['nuts','line','module','rings'],also:[...gear('v1'),...like(/^(Выход дренажа|Заполнение HP|Конец линии|Канал|Подвод к седлу|Маркер|Полость под разделителем|Блокировка)$/)]});
 }
 return {id,steps,source:'РЭ 00809-0100-4001 ред. KB, с. 84–87'+(U?', узел ниже фланца — условно':', фланец сосуда — условно'),
  prep:'снимите питание, отсеките и сбросьте давление. Во взрывоопасной зоне крышку под напряжением не открывать',
  scope:()=>all.filter(o=>!/^(Тень|Сечение камер)$/.test(o.name))};
}
