(()=>{
const $=id=>document.getElementById(id), num=(x,n=2)=>x.toFixed(n).replace('.',','),fmt=x=>num(x/1000);
try{const theme=JSON.parse(localStorage.getItem('cis.skin')??'"navy"');if(theme)document.documentElement.dataset.skin=theme;else delete document.documentElement.dataset.skin}catch{}
// 3051L стоит в разделе «Уровнемеры» на своей странице: <html data-models="L">
const only=document.documentElement.dataset.models,codes=Object.keys(Rose.specs).filter(k=>only?k===only:k!=='L'),states={},isFilm=new URLSearchParams(location.search).has('film');
let view,s,three=true,mode='solid',labels=false,dirty=true,lastScheme='';
const press=(node,on)=>{if(node.getAttribute('aria-pressed')!==String(on))node.setAttribute('aria-pressed',String(on))};
const explanations={
 CD:'Для примера выбран фильтр на газопроводе. HP подключён к отбору слева, LP справа. Задайте давления на отборах независимо. Установите HP = 120 кПа и LP = 100 кПа. На шкале 0–40 кПа это 50 %, ток 12 мА.',
 L:'Закрытый сосуд с сухой линией LP. HP = Pгаза + ρgh, LP = Pгаза. Вода 998 кг/м³, g = 9,80665 м/с². Уровень от 0 до 3 м отсчитывается от оси разделителя. Принята компенсация постоянного смещения нуля. Сосуд в 3D показан в сокращённом масштабе.',
 CFA:'Зонд Annubar усредняет давления по сечению трубы. Показаны напорная и тыльная стороны зонда.',
 CFC:'Вариант с диафрагмой 405C. Четыре отверстия Ø25 мм в проходе 100 мм дают эквивалентное β = 0,50. Отборы расположены до и после пластины.',
 CFP:'Встроенная диафрагма с отверстием 12,70 мм для линии 1 дюйм, код 0500. Поток проходит через одно отверстие.'
};
try{if(!$('gl').getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:isFilm,powerPreference:'low-power'}))throw Error('WebGL 2');view=makeRose($('gl'),key=>{if(!['cut','cell'].includes(mode))setMode('cut');highlight(key)})}catch(err){console.warn('2D',err);three=false;$('three').disabled=true}
$('gl').addEventListener('webglcontextlost',e=>{
 e.preventDefault();view=null;$('three').disabled=true;display(false);
});
const installation='https://www.emerson.com/is/content/emerson/en/measurement-instrumentation/technical/products/pressure/documents/doc-rosemount-3051-00809-0100-4001.pdf#page=';
const orientation='https://www.emerson.com/is/content/emerson/en/measurement-instrumentation/technical/products/dp-flow/documents/product-data-sheet-rosemount-dp-flow-installation-and-flowmeter-orientation.pdf#page=';
const mount={CD:'Газопровод · перепад на фильтре',L:'Закрытый сосуд · сухая линия LP',CFA:'Газопровод · зонд Annubar',CFC:'Газопровод · диафрагма 405C',CFP:'Газопровод · диафрагма 1195'};
const manual='https://www.emerson.com/is/content/emerson/en/measurement-instrumentation/technical/products/pressure/documents/manual-rosemount-3051-revision-5.pdf#page=';
const catalog='Перепадчики.pdf · 00813-0107-4001 WG · с. ';
function notes(){
 const level=s.k==='L';
 return {
  membrane:['Мембрана Δp','Края закреплены. Центр прогибается к стороне с меньшим давлением. Жёлтая стрелка показывает направление, пунктир отмечает ноль. Прогиб увеличен.',11],
  electrode:['Электроды','При прогибе изменяются зазоры между мембраной и электродами, а с ними и ёмкости. Электроника преобразует изменение в сигнал. Геометрия условна.',11],
  oil:['Масло сенсора','Бирюзовым показано силиконовое масло выбранного исполнения. Две раздельные полости передают давление на мембрану. Сквозного потока нет.',11,'10, 98'],
  isolator:['Разделители','Две гофрированные мембраны отделяют подводы HP и LP от масла сенсора. Кромки закреплены. Для примера выбрана сталь 316L.',11,'9, 97'],
  process:['Камеры HP / LP',level?'Фиолетовый канал HP заполнен Silicone 200 за фланцевым разделителем. В сухой линии LP находится газ над жидкостью.':'Внизу под разделителями находится среда процесса. В примере это газ. Штриховка показывает металл стенок. Белые стрелки обозначают передачу давления.',11,level?'72, 98':'97–98'],
  vent:['Дренаж',level?'Дренаж LP сообщается с газовой полостью. На герметичной стороне HP дренаж не моделируется.':'Игла открывает боковой отвод из камеры перед разделителем. Сброс идёт в учебный приёмник с давлением 90 кПа. Масло сенсора остаётся внутри.',32,'97'],
  ...(Rose.flow(s.k)?{equal:['Уравнительный','Третий вентиль блока соединяет камеры HP и LP за отсечными. В работе закрыт. Для подстройки нуля под давлением закрывают вход LP, затем открывают уравнительный.',0],block:['Отсечка','Запорная игла отделяет отбор от камеры. При закрытом дренаже давление запирается. При открытом оно стремится к давлению приёмника 90 кПа.',32]}:{}),
  electronics:['Электроника','Преобразователь переводит изменение ёмкости в цифровой сигнал. В выбранном исполнении выходной каскад задаёт ток 4–20 мА.',11,'87–88'],
  primary:[mount[s.k],explanations[s.k],0,({CD:'7–10',L:'68–72',CFA:'31–32',CFC:'32, 48',CFP:'32, 59'})[s.k]]
 };
}
function highlight(key){
 const data=notes();
 if(!data[key])return;
 s.focus=key;dirty=true;
 const [,body,page,pages]=data[key];
 $('part').value=key;$('description').textContent=body;
 const refs=$('source');refs.replaceChildren();
 if(page){
  const a=document.createElement('a');a.target='_blank';a.rel='noopener';a.href=manual+page;
  a.textContent='Emerson 00809-0100-4051 · PDF '+page+' ↗';refs.append(a);
 }
 if(key==='primary'){
  const a=document.createElement('a'),flow=Rose.flow(s.k);
  const number=flow?(s.k==='CFA'?4:2):s.k==='L'?67:48;
  a.href=(flow?orientation:installation)+number;a.target='_blank';a.rel='noopener';
  a.textContent='Emerson '+(flow?'00813-1000-4485':'00809-0100-4001')+' · PDF '+number+' ↗';
  refs.append(a,' · ');
 }
 if(pages)refs.append((page?' · ':'')+catalog+pages);
}
function details(){
 const shown=!three||mode==='cell'||mode==='cut';
 // У расходомеров вентили видны и снаружи, поэтому их кнопки доступны и в монтажном виде.
 const outside=!shown&&mode==='solid'&&Rose.flow(s.k);
 $('detail').hidden=!shown&&!outside;$('detail').classList.toggle('outside',outside);
 $('scene').classList.toggle('inspect',shown);
 $('diagram').hidden=three;
 $('mountInfo').hidden=!three||mode!=='solid';
 $('mountInfo').textContent=({CD:'HP и LP подключены с двух сторон фильтра. Измените давление и сравните знак Δp с направлением стрелок.',L:'Нижний фланец воспринимает давление жидкости и газа. Верхний отбор передаёт на LP давление газа.',CFA:'Зонд пересекает поток. Отборы на напорной и тыльной сторонах передают перепад в измерительную ячейку.',CFC:'Пластина 405C зажата между фланцами. Откройте разрез, чтобы увидеть четыре отверстия.',CFP:'В корпусе 1195 одно отверстие. Отборы давления расположены по обе стороны диафрагмы.'})[s.k];
 $('caption').textContent=shown?'Прогиб увеличен · выберите узел':mount[s.k];
 $('labels').disabled=!three;
 $('legendHP').textContent=s.k==='L'?'● HP · Silicone 200':'● HP';
 $('legendHP').style.color=s.k==='L'?'#bc9cff':'';
}
function controls(r,set){
 const flow=Rose.flow(s.k);
 for(let i=0;i<2;i++){
  const side=i?'LP':'HP';
  set('v'+i,'Дренаж '+side+(s.vent[i]?' открыт':' закрыт'));press($('v'+i),s.vent[i]);
  if(flow){set('b'+i,'Вход '+side+(s.block[i]?' закрыт':' открыт'));press($('b'+i),s.block[i])}
 }
 if(flow){set('eq','Уравнительный'+(s.eq?' открыт':' закрыт'));press($('eq'),s.eq)}
 set('balance','Δp '+fmt(r.cell)+' кПа');
}
function scheme(r){
 const stamp=RoseCell.stamp(s,r);
 const diagram=$('diagram');
 if(stamp!==diagram.dataset.stamp){
  diagram.dataset.stamp=stamp;RoseCell.draw(diagram.getContext('2d'),s,r);
 }
 const id=[s.k,s.paused,s.fault,s.input,r.h.toFixed(1),r.l.toFixed(1),r.i.toFixed(3)].join();
 if(id===lastScheme){
  if(!s.paused&&Rose.flow(s.k)&&s.input>0){
   for(const line of $('scheme').querySelectorAll('[data-tracer]'))line.setAttribute('stroke-dashoffset',-s.travel*280%28);
  }
  return;
 }
 lastScheme=id;
 const h='var(--wire)',l='var(--air)',f='var(--fluid)',d='var(--line)',b='var(--chip)',ink='var(--ink)';
 const text=(x,y,t,c=ink,z=14)=>`<text x="${x}" y="${y}" fill="${c}" font-size="${z}" text-anchor="middle" stroke="none">${t}</text>`;
 const path=(p,c,w=3,fill='none')=>`<path d="${p}" stroke="${c}" stroke-width="${w}" fill="${fill}" stroke-linejoin="round"/>`;

 const flow=Rose.flow(s.k), level=s.k==='L';
 let lower='';
 if(flow){
  const a=s.k==='CFA',c=s.k==='CFC';
  lower=path('M26 278H374V352H26Z','none',0,b)+path(a?'M26 278H185M215 278H374M26 352H374':'M26 278H174M180 278H220M226 278H374M26 352H374',ink,4);
  if(a){
   lower+=path('M186 272H214V349H186Z',ink,2,d)
    +path('M120 239V261H193V339',h,4)+path('M280 239V261H207V339',l,4);
   for(const y of [291,307,323,339])lower+=path(`M184 ${y}H193`,h,3)+path(`M207 ${y}H216`,l,3);
  }else{
   lower+=path('M120 239V261H177V289',h,4)+path('M280 239V261H223V289',l,4);
   lower+=path(c?'M200 274V292M200 306V324M200 338V356':'M200 274V307M200 323V356',ink,9);
  }
  if(s.input>0&&!s.paused){
   const stripe=d=>'<path data-tracer="" d="'+d+'" stroke="'+f+'" fill="none" stroke-linecap="round" stroke-width="2.7" stroke-dasharray="9 19" stroke-dashoffset="'+(-s.travel*280%28)+'"/>';
   for(const k of [-1,1]){
    const y=315+18*k,yy=315+(c?16:4)*k;
    lower+=stripe(a?'M31 '+y+'H177M223 '+y+'H369':'M31 '+y+'H143Q170 '+y+' 190 '+yy+'H210Q240 '+y+' 264 '+y+'H369')
   }
  }
  if(!a){
   const holes=c?[[340,239],[356,239],[340,255],[356,255]]:[[348,247]];
   lower+='<circle cx="348" cy="247" r="23" fill="var(--chip)" stroke="var(--muted)" stroke-width="2"/>';
   for(const [x,y] of holes)lower+='<circle cx="'+x+'" cy="'+y+'" r="'+(c?6:11)+'" fill="var(--bg)" stroke="var(--muted)"/>';
  }
  lower+=text(200,383,Rose.specs[s.k][1]);
 }else if(level){
  const y=351-87*s.input/3;
  lower=path('M80 252H320V365H80Z',ink,3,b)+path(`M82 ${y}H318V363H82Z`,'none',0,'#1db5b955')+path('M120 240H60V350H86','#bc9cff',4)+path('M80 341V359M72 341V359',ink,5)+path('M280 240V261',l)+text(200,312,num(s.input,2)+' м',ink,20)+text(200,385,'Закрытый сосуд · сухая линия LP');
 }else{
  lower=path('M23 285H377M23 344H377',ink,4)+path('M120 240V293',h,4)+path('M280 240V293',l,4);
  lower+=path('M182 276H218V353H182Z',d,3,b);
  for(let j=0;j<5;j++)lower+=path(`M186 ${290+12*j}l28 -8`,f,2);
  if(!s.paused&&Math.abs(r.dp)>.001)lower+=path(r.dp>0?'M55 315H145l-12 -9M145 315l-12 9M255 315H345l-12 -9M345 315l-12 9':'M145 315H55l12 -9M55 315l12 9M345 315H255l12 -9M255 315l12 9',f,3);
  lower+=text(70,269,fmt(r.hp),h,15)+text(330,269,fmt(r.lp),l,15)+text(200,381,'Фильтр · давления в отборах, кПа');
 }
 const lineY=flow?231:185;
 const pipe=(x,end,c)=>{
  const p=`M${x} ${lineY}V${lineY+3}L${end} 241`;
  return path(p,'var(--bg)',8)+path(p,c,4);
 };
 $('scheme').innerHTML=`<g font-family="system-ui" font-weight="550">
 ${text(200,24,'Ток петли  '+num(r.i)+' мА',f,17)}
 ${text(78,49,'HP  '+fmt(r.h),h,15)}${text(322,49,'LP  '+fmt(r.l),l,15)}
 ${text(200,51,'кПа',ink,13)}
 ${pipe(146,s.fault==='swap'?280:120,level?'#bc9cff':h)}
 ${pipe(254,s.fault==='swap'?120:280,l)}
 ${s.fault==='equal'?path('M120 241H280',f):''}
 <g id="processDiagram" style="pointer-events:visiblePainted;cursor:pointer">${lower}</g></g>`;
}
$('scheme').onclick=e=>{if(e.target.closest('#processDiagram'))highlight('primary')};
$('diagram').onclick=e=>{
 const b=e.currentTarget.getBoundingClientRect();
 const key=RoseCell.pick(192*(e.x-b.left)/b.width-96,70-96*(e.y-b.top)/b.height,s.k);
 if(key)highlight(key);
};
$('part').onchange=e=>highlight(e.target.value);
for(let i=0;i<2;i++)for(const type of ['vent','block']){
 $(type[0]+i).onclick=()=>{Rose.valve(s,type,i);highlight(type);update(0)};
}
$('eq').onclick=()=>{Rose.valve(s,'equal');highlight('equal');update(0)};
$('zero').onclick=()=>{
 const ok=Rose.trimZero(s);s.said=[ok?'Ноль подстроен. Верните вентили в рабочее положение.':'Подстройка отклонена: показание дальше 3 % ВПИ от нуля. Уравняйте камеры.',s.clock+6];dirty=true;
 if(ok)s.trimmed=s.clock;
};
function setMode(m){
 mode=m;view?.setMode(m);details();dirty=true;
 document.querySelectorAll('[data-mode]').forEach(n=>press(n,n.dataset.mode===m));
}
function display(on){
 three=!!(view&&on);dirty=true;
 $('gl').hidden=$('modes').hidden=document.querySelector('.zoom').hidden=!three;
 $('scheme').toggleAttribute('hidden',three);$('home').disabled=!three;$('labels').disabled=!three;
 $('marks').hidden=!three||!labels;$('leaders').toggleAttribute('hidden',!three||!labels);
 press($('three'),three);press($('two'),!three);press($('labels'),labels);
 details();
}
function select(k,reset=false){
 if(!codes.includes(k))k=codes[0];
 if(reset||!states[k])states[k]=Object.assign(Rose.init(k),{paused:false,slow:false,task:0,travel:0});
 s=states[k];const flow=Rose.flow(k),level=k==='L';
 $('title').textContent='Rosemount 3051'+k;$('kind').textContent=Rose.specs[k][0];$('scale').textContent='0–'+fmt(s.span)+' кПа';
 $('explain').textContent=explanations[k]+(flow?' При постоянных плотности и коэффициенте расхода Δp = Δp₁₀₀ · (Q/Q₁₀₀)². Расход задан в % от Q₁₀₀, шкала '+fmt(s.span)+' кПа выбрана для занятия. Абсолютный расход без расчётного листа не определяется.':'');
 $('driveName').textContent=flow?'Расход Q':level?'Уровень h':'Давление HP';
 $('baseName').textContent=level?'Давление газа':flow?'Давление LP':'Давление LP';
 Object.assign($('drive'),{min:k==='CD'?90:0,max:level?3:flow?110:150,step:level?.01:flow?1:.5,value:s.input});
 $('base').value=s.base;$('fault').value=s.fault;$('tf').hidden=!flow;$('transfer').value=s.root?'sqrt':'linear';
 $('presets').replaceChildren(...[0,25,50,75,100].map(p=>{
  const n=document.createElement('button');n.textContent=p+'%';n.dataset.p=p;n.onclick=()=>{
   s.input=k==='CD'?s.base+.4*p:level?p*.03:p;$('drive').value=s.input;dirty=true
  };return n;
 }));
 for(const n of $('models').children)press(n,n.dataset.k===k);
 $('v0').hidden=level;$('blocks').hidden=$('equalRow').hidden=$('zeroPractice').hidden=!flow;
 $('part').replaceChildren(...Object.entries(notes()).map(([key,[name]])=>new Option(name,key)));
 highlight(s.focus||'membrane');
 s.prevLen=-1;view?.build(k);setMode('solid');display(three);update(0);
}
function advance(dt){
 if(s.paused)dt=0;if(s.slow)dt*=.1;
 s.travel+=dt*s.input/240;
 const r=Rose.step(s,dt);
 if(s.task>0&&s.task<5&&dt){
  if(s.task===1&&s.fault==='ok'&&Math.abs(r.dp)<1&&Math.abs(r.i-4)<.02)s.task++;
  else if(s.task===2&&s.fault==='ok'&&Math.abs(r.i-12)<.02&&Math.abs(r.dp/s.span-(Rose.flow(s.k)?.25:.5))<.001&&(!Rose.flow(s.k)||s.root))s.task++;
  else if(s.task===3&&s.fault==='hp'&&Math.abs(r.dp/s.span-1)<.001&&Math.abs(r.cell/s.span-(Rose.flow(s.k)?.25:.5))<.001)s.task++;
  else if(s.task===4&&s.fault==='ok'&&Math.abs(r.dp/s.span-1)<.001&&Math.abs(r.i-20)<.02){
   s.task=5;try{localStorage.setItem('cis.passed.3051'+s.k,'1')}catch{}
  }
 }
 // Подстройка нуля при статическом давлении: 00809-0100-4001 KB, §3.11.4.
 if(s.task>10&&s.task<16&&dt){
  const quiet=Math.abs(r.cell)<1&&Math.abs(s.signal)<1;
  if(s.task===11&&s.block[1]&&!s.block[0]&&!s.eq)s.task++;
  else if(s.task===12&&s.block[1]&&!s.block[0]&&s.eq&&quiet)s.task++;
  else if(s.task===13&&s.trimmed!=null&&Math.abs(s.pv)<.5&&s.eq)s.task++;
  else if(s.task===14&&!s.eq)s.task++;
  else if(s.task===15&&!s.eq&&!s.block[0]&&!s.block[1]&&Math.abs(r.pv-r.dp)<2){s.task=16;try{localStorage.setItem('cis.passed.3051'+s.k+'.zero','1')}catch{}}
 }
 return r;
}
function update(dt){
 const r=advance(dt);
 const set=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v};
 if(!$('detail').hidden)controls(r,set);
 set('amps',num(r.i));set('pv','Δp '+fmt(r.pv)+' кПа');set('mini',num(r.i)+' мА');
 set('actual','Процесс Δp '+fmt(r.dp)+' кПа');
 set('hp','HP '+fmt(r.h)+' кПа');set('lp','LP '+fmt(r.l)+' кПа');
 set('out',num(s.input,s.k==='L'?2:1)+(s.k==='L'?' м':s.k==='CD'?' кПа':' %'));set('baseOut',num(s.base,1)+' кПа');
 syncDock();set('hold',s.paused?'Пуск':'Пауза');press($('hold'),s.paused);press($('slow'),s.slow);
 $('fill').style.width=Math.max(0,Math.min(100,(r.i-4)*6.25))+'%';
 const warning=s.fault!=='ok'||r.i<4-.001||r.i>20.001;
 $('note').classList.toggle('warn',warning);
 set('note',s.said&&s.clock<s.said[1]?s.said[0]:s.eq?'Уравнительный открыт: камеры HP и LP соединены'+(s.block.some(Boolean)?', Δp на сенсоре равен нулю.':'. Входы тоже открыты — среда перетекает через блок. Закройте вход LP.'):s.vent.some(Boolean)||s.block.some(Boolean)?'Камеры HP и LP показаны после вентилей. Сравните их перепад с процессом. Для возврата закройте дренажи и откройте входы.':({
 ok:warning?'Выход за шкалу. Проверьте знак и величину Δp.':Rose.flow(s.k)?'Перепад составляет '+num(r.dp/s.span*100,1)+' % шкалы. Сравните линейный выход и √Δp.':s.k==='L'?'Измените давление газа. В исправной схеме оно действует на обе стороны.':'Установите одинаковое давление на входах и проверьте ноль.',
 hp:'HP заперт на '+fmt(r.h)+' кПа. Измените процесс и сравните с показанием.',
 lp:'LP заперт на '+fmt(r.l)+' кПа. Измените '+(s.k==='L'?'давление газа.':'давление LP.'),
 equal:'Давления на сенсоре уравнены. Перепад процесса '+fmt(r.dp)+' кПа.',
 swap:'Стороны поменяны местами. Знак перепада инвертирован.',
 open:'Петля обесточена. Ток равен нулю, Δp показан по расчёту стенда.'
 })[s.fault]);
 $('task').hidden=!s.task;set('practice',s.task?'Завершить':'Практика');
 if(s.task)set('task',['','1 / 4 · Выберите 0 % и дождитесь 4 мА.','2 / 4 · Задайте 50 %'+(Rose.flow(s.k)?' при выходе √Δp':'')+' и дождитесь 12 мА.','3 / 4 · При 50 % включите закупорку HP, затем задайте 100 %.','4 / 4 · Оставьте 100 % и снимите отказ. Дождитесь 20 мА.','Практика пройдена. При заблокированной HP ток не следовал за процессом.','','','','','',
  '1 / 5 · Прибор показывает лишнее. Закройте вход LP.','2 / 5 · Откройте уравнительный вентиль и дождитесь, пока показание установится.','3 / 5 · Нажмите «Подстроить ноль».','4 / 5 · Закройте уравнительный вентиль.','5 / 5 · Откройте вход LP. Показание вернётся к расходу.','Практика пройдена. Ноль подстроен без остановки линии.'][s.task]);
 if(three)view.draw(s,r,dt,dirty);else scheme(r);
 dirty=false;
 if(s.trace.length!==s.prevLen||s.prevTime!==s.trace.at(-1)?.[0]){
  s.prevLen=s.trace.length;s.prevTime=s.trace.at(-1)?.[0];
  $('curve').setAttribute('d',s.trace.slice(-264).map((a,i)=>(i?'L':'M')+(336-(s.clock-a[0])*26).toFixed(1)+' '+(67-3*a[6]).toFixed(1)).join(' '));
 }
}
for(const k of codes){
 const button=document.createElement('button');button.textContent='3051'+k;button.dataset.k=k;
 button.onclick=()=>{if(s.k!==k){if(!document.body.dataset.initial)location.hash=k;select(k)}};$('models').append(button);
}
onhashchange=()=>{if(location.hash.slice(1)!==s.k)select(location.hash.slice(1))};
$('drive').oninput=e=>{s.input=+e.target.value;dirty=true};
$('base').oninput=e=>{s.base=+e.target.value;dirty=true};
$('fault').onchange=e=>{Rose.fault(s,e.target.value);dirty=true};
$('transfer').onchange=e=>s.root=e.target.value==='sqrt';
$('hold').onclick=()=>s.paused=!s.paused;$('slow').onclick=()=>s.slow=!s.slow;
$('practice').onclick=()=>{if(s.task)s.task=0;else{select(s.k,true);$('practice').parentElement.after($('task'));s.task=1}};
$('zeroPractice').onclick=()=>{select(s.k,true);$('detail').prepend($('task'));s.drift=Math.min(1500,s.span*.08);s.task=11;dirty=true};
$('reset').onclick=()=>select(s.k,true);
$('three').onclick=()=>display(true);$('two').onclick=()=>display(false);
$('labels').onclick=()=>{labels=!labels;display(three)};
$('home').onclick=()=>view?.reset();
$('plus').onclick=()=>view.scale(1.23);$('minus').onclick=()=>view.scale(1/1.23);
const syncDock=sceneDock({
 scene:$('scene'),
 read:()=>({value:($('driveName').textContent.split(' ')[0]+' '+$('out').textContent)+'\n'+$('mini').textContent,paused:s.paused,low:s.input<=+$('drive').min,high:s.input>=+$('drive').max}),
 adjust(d){const input=$('drive');if(d>0)input.stepUp();else input.stepDown();input.oninput({target:input});update(0)},
 pause(){s.paused=!s.paused;update(0)}
});
addEventListener('resize',()=>{dirty=true});
$('info').onclick=()=>$('help').showModal();
document.querySelectorAll('[data-mode]').forEach(n=>n.onclick=()=>setMode(n.dataset.mode));
$('csv').onclick=()=>{
 const link=document.createElement('a');link.download='3051'+s.k+'.csv';
 link.href=URL.createObjectURL(new Blob(['\ufefftime_s;process_HP_Pa;process_LP_Pa;sensor_HP_Pa;sensor_LP_Pa;PV_Pa;loop_mA\n'+s.trace.map(a=>a.map(v=>v.toFixed(5)).join(';')).join('\n')],{type:'text/csv'}));
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),4000);
};
addEventListener('keydown',e=>{
 if($('help').open||e.target.matches('input,button,select'))return;

 if(e.code==='Space'){e.preventDefault();$('hold').click()}
 if(e.code==='KeyL')$('labels').click();if(e.code==='KeyS')$('slow').click();
});
if(!only&&location.hash==='#L'&&!document.body.hasAttribute('data-initial'))location.replace('../level/3051l.html');
select(document.body.dataset.initial||location.hash.slice(1));
// Команды стенда: подстройка нуля и точки шкалы.
globalThis.CIActions?.register({title:()=>$('title').textContent,
 busy:()=>s.task>0&&s.task!==5&&s.task!==16?'Идёт практика. Команды доступны в свободном режиме.':'',
 free(){s.task=0;dirty=true},
 list(){
  const k=s.k,at=p=>k==='CD'?s.base+.4*p:k==='L'?p*.03:p,put=v=>{s.input=v;$('drive').value=v;dirty=true};
  let run;
  return [
   {g:'Калибровка',t:'Подстройка нуля',note:'Принимается в пределах 3 % ВПИ от нуля',run(){const before=s.said;$('zero').onclick();dirty=true;return s.said!==before&&s.said[0].startsWith('Ноль')?'ноль подстроен':{bad:'показание слишком далеко от нуля'}}},
   {g:'Тесты',t:'Прогон шкалы 0–100–0 %',note:'Пять точек вверх и обратно, по 4 с',run(){s.paused=false;run=CIActions.sequence([0,25,50,75,100,75,50,25,0].map(p=>[at(p),4]),{time:()=>s.clock,value:()=>s.input,set:put})},watch:()=>run()},
   ...[0,25,50,75,100].map(p=>({g:'Точка шкалы',t:p+' %',run(){put(at(p));return 'задано '+p+' %'}})),
   ...(Rose.flow(k)?[{g:'Вентили',t:s.eq?'Закрыть уравнительный':'Открыть уравнительный',run(){$('eq').onclick();return s.eq?'открыт':'закрыт'}}]:[])];
 }});
let prev=performance.now();
document.addEventListener('visibilitychange',()=>{prev=performance.now();dirty=true});
function loop(t){const dt=Math.max(0,Math.min(.25,(t-prev)/1000));prev=t;update(dt);requestAnimationFrame(loop)}
if(!isFilm)requestAnimationFrame(loop);
else window.film={view,select,setMode,update,advance,state:()=>s,labels(v){labels=v;display(three)}};
})();
