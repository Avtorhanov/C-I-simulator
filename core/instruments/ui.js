(()=>{
const $=id=>document.getElementById(id), num=(x,n=2)=>x.toFixed(n).replace('.',','),fmt=x=>num(x/1000);
try{const theme=JSON.parse(localStorage.getItem('cis.skin')??'"navy"');if(theme)document.documentElement.dataset.skin=theme;else delete document.documentElement.dataset.skin}catch{}
// 3051L стоит в разделе «Уровнемеры» на своей странице: <html data-models="L">
const only=document.documentElement.dataset.models,codes=Object.keys(Rose.specs).filter(k=>only?k===only:k!=='L'),states={};
const units=globalThis.RoseUnits||{},blocks=globalThis.RoseManifolds,U=()=>s.mf&&blocks?.unit(s.k,s.mf)||units[s.k];
let view,s,turn,three=true,mode='solid',labels=false,dirty=true,lastScheme='',held=0;
const hint='Вентиль на модели крутится двойным касанием.';
const press=(node,on)=>{if(node.getAttribute('aria-pressed')!==String(on))node.setAttribute('aria-pressed',String(on))};
const explanation='Закрытый сосуд с сухой линией LP. HP = Pгаза + ρgh, LP = Pгаза. Вода 998 кг/м³, g = 9,80665 м/с². Уровень от 0 до 3 м отсчитывается от оси разделителя. Принята компенсация постоянного смещения нуля. Сосуд в 3D показан в сокращённом масштабе.';
try{if(!$('gl').getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'}))throw Error('WebGL 2');view=makeRose($('gl'),key=>{if(!['cut','cell'].includes(mode))setMode('cut');highlight(key)},id=>twist(id))}catch(err){console.warn('2D',err);three=false;$('three').disabled=true}
$('gl').addEventListener('webglcontextlost',e=>{
 e.preventDefault();view=null;$('three').disabled=true;display(false);
});
const installation='https://www.emerson.com/is/content/emerson/en/measurement-instrumentation/technical/products/pressure/documents/doc-rosemount-3051-00809-0100-4001.pdf#page=';
const mount='Закрытый сосуд · сухая линия LP';
const manual='https://www.emerson.com/is/content/emerson/en/measurement-instrumentation/technical/products/pressure/documents/manual-rosemount-3051-revision-5.pdf#page=';
const catalog='Перепадчики.pdf · 00813-0107-4001 WG · с. ';
function notes(){
 if(U())return U().notes(s);
 return {
  membrane:['Мембрана Δp','Края закреплены. Центр прогибается к стороне с меньшим давлением. Жёлтая стрелка показывает направление, пунктир отмечает ноль. Прогиб увеличен.',11],
  electrode:['Электроды','При прогибе изменяются зазоры между мембраной и электродами, а с ними и ёмкости. Электроника преобразует изменение в сигнал. Геометрия условна.',11],
  oil:['Масло сенсора','Бирюзовым показано силиконовое масло выбранного исполнения. Две раздельные полости передают давление на мембрану. Сквозного потока нет.',11,'10, 98'],
  isolator:['Разделители','Две гофрированные мембраны отделяют подводы HP и LP от масла сенсора. Кромки закреплены. Для примера выбрана сталь 316L.',11,'9, 97'],
  process:['Камеры HP / LP','Фиолетовый канал HP заполнен Silicone 200 за фланцевым разделителем. В сухой линии LP находится газ над жидкостью.',11,'72, 98'],
  vent:['Дренаж','Дренаж LP сообщается с газовой полостью. На герметичной стороне HP дренаж не моделируется.',32,'97'],
  electronics:['Электроника','Преобразователь переводит изменение ёмкости в цифровой сигнал. В выбранном исполнении выходной каскад задаёт ток 4–20 мА.',11,'87–88'],
  primary:[mount,explanation,0,'68–72']
 };
}
function highlight(key){
 const data=notes();
 if(!data[key])return;
 s.focus=key;dirty=true;
 const [,body,page,pages]=data[key],links=U()?data[key][2]||[]:null;
 $('part').value=key;$('description').textContent=body+(view&&['vent','block','equal'].includes(key)?' '+hint:'');
 const refs=$('source');refs.replaceChildren();
 if(links){
  links.forEach(([text,href],i)=>{
   if(i)refs.append(' · ');
   if(!href){refs.append(text);return}
   const a=document.createElement('a');a.target='_blank';a.rel='noopener';a.href=href;a.textContent=text+' ↗';refs.append(a);
  });
  return;
 }
 if(page){
  const a=document.createElement('a');a.target='_blank';a.rel='noopener';a.href=manual+page;
  a.textContent='Emerson 00809-0100-4051 · PDF '+page+' ↗';refs.append(a);
 }
 if(key==='primary'){
  const a=document.createElement('a');
  a.href=installation+67;a.target='_blank';a.rel='noopener';
  a.textContent='Emerson 00809-0100-4001 · PDF 67 ↗';
  refs.append(a,' · ');
 }
 if(pages)refs.append((page?' · ':'')+catalog+pages);
}
function details(){
 const shown=!three||mode==='cell'||mode==='cut';
 // У расходомеров вентили видны и снаружи, поэтому их кнопки доступны и в монтажном виде.
 const outside=!shown&&mode==='solid'&&Rose.manifold(s.k);
 $('detail').hidden=!shown&&!outside;$('detail').classList.toggle('outside',outside);
 $('scene').classList.toggle('inspect',shown);
 $('diagram').hidden=three;
 $('mountInfo').hidden=!three||mode!=='solid';

 const list=mode==='cut'&&three?view.cuts():[],row=$('cuts');
 row.hidden=list.length<2;
 if(!row.hidden){
  if(row.dataset.k!==s.k+s.mf){row.dataset.k=s.k+s.mf;row.replaceChildren(...list.map(c=>{const b=document.createElement('button');b.textContent=c.name;b.dataset.cut=c.id;b.onclick=()=>{view.setCut(c.id);if(c.note)highlight(c.note);details()};return b}))}
  for(const b of row.children)press(b,b.dataset.cut===view.cut());
 }
 const shot=list.find(c=>c.id===view?.cut());
 $('mountInfo').textContent=(U()?U().info:'Нижний фланец воспринимает давление жидкости и газа. Верхний отбор передаёт на LP давление газа.')+' '+hint;
 $('caption').textContent=shot?.hint||(shown?'Прогиб увеличен · выберите узел':U()?.mount||mount);
 $('labels').disabled=!three;
 $('legendHP').textContent=s.k==='L'?'● HP · Silicone 200':'● HP';
 $('legendHP').style.color=s.k==='L'?'#bc9cff':'';
}
function controls(r,set){
 const flow=Rose.manifold(s.k);
 for(let i=0;i<2;i++){
  const side=i?'LP':'HP';
  // Кнопка показывает, куда идёт вентиль. Среда переключается в свой момент хода.
  const v=turn.want('v'+i),b=!turn.want('b'+i);
  set('v'+i,'Дренаж '+side+(v?' открыт':' закрыт'));press($('v'+i),v);
  if(flow){set('b'+i,(s.mf?'Входной ':'Вход ')+side+(b?' закрыт':' открыт'));press($('b'+i),b)}
 }
 if(flow){
  const one=turn.want('eq'),two=turn.want('eq2'),mid=turn.want('vm');set('eq','Уравнительный'+(s.gas?' HP':'')+(one?' открыт':' закрыт'));press($('eq'),one);
  if(s.gas){set('eq2','Уравнительный LP'+(two?' открыт':' закрыт'));press($('eq2'),two);set('vm','Дренаж блока'+(mid?' открыт':' закрыт'));press($('vm'),mid)}
 }
 set('balance','Δp '+fmt(r.cell)+' кПа');
}
function scheme(r){
 const stamp=RoseCell.stamp(s,r);
 const diagram=$('diagram');
 if(stamp!==diagram.dataset.stamp){
  diagram.dataset.stamp=stamp;RoseCell.draw(diagram.getContext('2d'),s,r,true);
 }
 const id=[s.k,s.paused,s.fault,s.input,s.opt,s.vent,s.block,s.eq,s.mf,s.e,s.mv,s.gas?s.mid.toFixed(0):0,s.focus,r.hp.toFixed(1),r.lp.toFixed(1),r.h.toFixed(1),r.l.toFixed(1),r.i.toFixed(3)].join();
 if(id===lastScheme){
  if(!s.paused){
   for(const line of $('scheme').querySelectorAll('[data-tracer]'))line.setAttribute('stroke-dashoffset',-s.travel*280%28);
  }
  return;
 }
 if(performance.now()<held)return;
 lastScheme=id;
 const h='var(--wire)',l='var(--air)',f='var(--fluid)',d='var(--line)',b='var(--chip)',ink='var(--ink)';
 const text=(x,y,t,c=ink,z=14)=>`<text x="${x}" y="${y}" fill="${c}" font-size="${z}" text-anchor="middle" stroke="none">${t}</text>`;
 const path=(p,c,w=3,fill='none')=>`<path d="${p}" stroke="${c}" stroke-width="${w}" fill="${fill}" stroke-linejoin="round"/>`;

 if(U()){
  // Узел рисует всё ниже модуля сенсора: каналы начинаются в точках (146,164) и (254,164).
  // cam — цвет камер по их давлению, feed — цвет входов: при перепутанных линиях меняется местами.
  const at=(p,i)=>RoseCell.tint(s,r,i,p)[0],cam=[at(r.h,0),at(r.l,1)],feed=[at(r.hp,0),at(r.lp,1)];if(s.fault==='swap')feed.reverse();
  const c={h,l,cam,feed,mid:s.gas?at(s.mid,0):'',f,d,b,ink,bg:'var(--bg)',muted:'var(--muted)',text,path,num,fmt,dash:-s.travel*280%28};
  $('scheme').innerHTML='<g font-family="system-ui" font-weight="550">'+text(200,18,'Ток петли  '+num(r.i)+' мА',f,16)+text(94,38,'HP  '+fmt(r.h),h,14)+text(306,38,'LP  '+fmt(r.l),l,14)+text(200,38,'кПа',ink,12)+'<g style="pointer-events:visiblePainted;cursor:pointer">'+U().scheme(c,s,r)+'</g></g>';
  return;
 }
 // 3051L: сосуд с сухой линией.
 const y=351-87*s.input/3;
 const lower=path('M80 252H320V365H80Z',ink,3,b)+path(`M82 ${y}H318V363H82Z`,'none',0,'#1db5b955')+path('M120 240H60V350H86','#bc9cff',4)+path('M80 341V359M72 341V359',ink,5)+path('M280 240V261',l)+text(200,312,num(s.input,2)+' м',ink,20)+text(200,385,'Закрытый сосуд · сухая линия LP');
 const lineY=185;
 const pipe=(x,end,c)=>{
  const p=`M${x} ${lineY}V${lineY+3}L${end} 241`;
  return path(p,'var(--bg)',8)+path(p,c,4);
 };
 $('scheme').innerHTML=`<g font-family="system-ui" font-weight="550">
 ${text(200,24,'Ток петли  '+num(r.i)+' мА',f,17)}
 ${text(78,49,'HP  '+fmt(r.h),h,15)}${text(322,49,'LP  '+fmt(r.l),l,15)}
 ${text(200,51,'кПа',ink,13)}
 ${pipe(146,s.fault==='swap'?280:120,'#bc9cff')}
 ${pipe(254,s.fault==='swap'?120:280,l)}
 ${s.fault==='equal'?path('M120 241H280',f):''}
 <g id="processDiagram" style="pointer-events:visiblePainted;cursor:pointer">${lower}</g></g>`;
}
// Пока палец на схеме, она не перерисовывается: иначе узел под пальцем заменяется и касание теряется.
$('scheme').addEventListener('pointerdown',()=>{held=performance.now()+500});
$('scheme').onclick=e=>{
 held=0;
 // data-valve="b0|b1|v0|v1|eq" переключает вентиль, data-part — открывает пояснение.
 const hit=e.target.closest('[data-valve],[data-part]');
 if(hit){if(hit.dataset.valve)$(hit.dataset.valve).click();else highlight(hit.dataset.part);return}
 if(U()){highlight('primary');return}
 if(e.target.closest('#processDiagram'))highlight('primary')};
$('diagram').onclick=e=>{
 const b=e.currentTarget.getBoundingClientRect();
 const key=RoseCell.pick(192*(e.x-b.left)/b.width-96,70-96*(e.y-b.top)/b.height,s.k);
 if(key)highlight(key);
};
$('part').onchange=e=>highlight(e.target.value);
// Вентили: тип и номер для модели, пояснение, открыт ли сейчас. Имя совпадает с кнопкой и с data-valve на схеме.
const taps={
 v0:['vent',0,()=>s.vent[0]],v1:['vent',1,()=>s.vent[1]],b0:['block',0,()=>!s.block[0]],b1:['block',1,()=>!s.block[1]],
 eq:['equal',0,()=>s.gas?s.e[0]:s.eq],eq2:['equal',1,()=>s.e[1]],vm:['mid',0,()=>s.mv]
};
const fitted=()=>s.k==='L'?['v1']:['v0','v1','b0','b1','eq',...(s.gas?['eq2','vm']:[])];
const still=matchMedia('(prefers-reduced-motion:reduce)');
// Положения вентилей прибора: сразу по модели, дальше ход ведёт ValveTurn и сам переключает среду.
function seat(){
 const own=s;
 turn=s.turn=ValveTurn(Object.fromEntries(fitted().map(id=>[id,taps[id][2]()])),{still:still.matches,apply(id){Rose.valve(own,taps[id][0],taps[id][1]);dirty=true}});
}
// Один обработчик для кнопки, схемы и двойного касания. На 2D-схеме хода не видно, поэтому там без задержки.
function twist(id){
 if(!turn.has(id))return;
 turn.go(id);if(!three)turn.settle();
 highlight(id==='vm'?'vent':taps[id][0]);dirty=true;update(0);
}
for(const id in taps)$(id).onclick=()=>twist(id);
$('zero').onclick=()=>{
 const ok=Rose.trimZero(s);s.said=[ok?'Ноль подстроен. Верните вентили в рабочее положение.':'Подстройка отклонена: показание дальше 3 % ВПИ от нуля. Уравняйте камеры.',s.clock+6];dirty=true;
 if(ok)s.trimmed=s.clock;
};
function setMode(m){
 mode=m;view?.setMode(m);details();dirty=true;
 document.querySelectorAll('[data-mode]').forEach(n=>press(n,n.dataset.mode===m));
}
function display(on){
 three=!!(view&&on);dirty=true;if(!three)turn?.settle();
 $('gl').hidden=$('modes').hidden=document.querySelector('.zoom').hidden=!three;
 $('scheme').toggleAttribute('hidden',three);$('home').disabled=!three;$('labels').disabled=!three;
 $('marks').hidden=!three||!labels;$('leaders').toggleAttribute('hidden',!three||!labels);
 press($('three'),three);press($('two'),!three);press($('labels'),labels);
 details();
}
function select(k,reset=false){
 if(!codes.includes(k))k=codes[0];
 turn?.settle();const kept=states[k]?.mf;
 if(reset||!states[k])states[k]=Object.assign(Rose.init(k),{opt:units[k]?.option?.list[0][0],paused:false,slow:false,task:0,travel:0});
 if(reset&&kept)Rose.fit(states[k],kept,!!blocks.types[kept].gas);
 s=states[k];seat();const flow=Rose.flow(k),level=k==='L';
 $('title').textContent='Rosemount 3051'+k;$('kind').textContent=Rose.specs[k][0];$('scale').textContent='0–'+fmt(s.span)+' кПа';
 $('explain').textContent=(U()?.explain||explanation)+(flow?' При постоянных плотности и коэффициенте расхода Δp = Δp₁₀₀ · (Q/Q₁₀₀)². Расход задан в % от Q₁₀₀, шкала '+fmt(s.span)+' кПа выбрана для занятия. Абсолютный расход без расчётного листа не определяется.':'');
 $('driveName').textContent=flow?'Расход Q':level?'Уровень h':'Давление HP';
 $('baseName').textContent=level?'Давление газа':flow?'Давление LP':'Давление LP';
 Object.assign($('drive'),{min:k==='CD'?90:0,max:level?3:flow?110:150,step:level?.01:.1,value:s.input});
 $('base').value=s.base;$('fault').value=s.fault;$('tf').hidden=!flow;$('transfer').value=s.root?'sqrt':'linear';
 for(const n of $('models').children)press(n,n.dataset.k===k);
 $('v0').hidden=level;$('blocks').hidden=$('equalRow').hidden=$('zeroPractice').hidden=!Rose.manifold(k);
 const option=U()?.option;$('optRow').hidden=!option;
 if(option){$('optName').textContent=option.name;$('opt').replaceChildren(...option.list.map(([v,name])=>new Option(name,v)));$('opt').value=s.opt;s.gain=U().gain?.(s.opt)||1}else s.gain=1;
 const kinds=blocks?.list(k)||[];$('mfRow').hidden=!kinds.length;$('gasRow').hidden=!s.gas;
 if(kinds.length){$('mf').replaceChildren(new Option('Штатный блок',''),...kinds.map(([id,name])=>new Option(name,id)));$('mf').value=s.mf}
 $('part').replaceChildren(...Object.entries(notes()).map(([key,[name]])=>new Option(name,key)));
 highlight(notes()[s.focus]?s.focus:'membrane');
 s.prevLen=-1;view?.build(k,U());setMode('solid');display(three);update(0);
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
// Контрольные точки практики названы величинами стенда: ноль, середина и верх шкалы.
const goal=p=>{
 const n={0:0,mid:.5,top:1}[p];
 return s.k==='CD'?'Задайте HP '+num(s.base+40*n,1)+' кПа':s.k==='L'?'Задайте уровень '+num(3*n,1)+' м':'Задайте расход '+100*n+' %';
};
function update(dt){
 if(turn.step(dt))dirty=true;
 const r=advance(dt);
 const set=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v};
 if(!$('detail').hidden)controls(r,set);
 set('amps',num(r.i));set('pv','Δp '+fmt(r.pv)+' кПа');set('mini',num(r.i)+' мА');
 set('actual','Процесс Δp '+fmt(r.dp)+' кПа');
 set('hp','HP '+fmt(r.h)+' кПа');set('lp','LP '+fmt(r.l)+' кПа');
 set('out',num(s.input,s.k==='L'?2:1)+(s.k==='L'?' м':s.k==='CD'?' кПа':' %'));set('baseOut',num(s.base,1)+' кПа');
 syncDock();set('hold',s.paused?'Пуск':'Пауза');press($('hold'),s.paused);press($('slow'),s.slow);
 const facts=U()?.facts?.(s,r)||'';set('facts',facts);if($('facts').hidden===!!facts)$('facts').hidden=!facts;
 $('drive').setAttribute('aria-valuetext',$('out').textContent+', '+num(r.i)+' мА');
 $('fill').style.width=Math.max(0,Math.min(100,(r.i-4)*6.25))+'%';
 const warning=s.fault!=='ok'||r.i<4-.001||r.i>20.001;
 $('note').classList.toggle('warn',warning);
 set('note',s.said&&s.clock<s.said[1]?s.said[0]:s.gas&&s.mv?(s.e.some(Boolean)?s.eq&&s.block.every(Boolean)?'Входные закрыты, обе камеры сбрасываются через дренаж блока.':s.eq?'Открыты входной, уравнительные и дренаж: среда из линии уходит в сброс. Закройте оба входных.':'Дренаж блока открыт вместе с одним уравнительным: сбрасывается только его камера.':'Полость между уравнительными сброшена. Если бы поток не прекращался, один из уравнительных не держал бы.'):s.eq?'Уравнительный открыт: камеры HP и LP соединены'+(s.block.some(Boolean)?', Δp на сенсоре равен нулю.':'. Входы тоже открыты — среда перетекает через блок. Закройте вход LP.'):s.vent.some(Boolean)||s.block.some(Boolean)?'Камеры HP и LP показаны после вентилей. Сравните их перепад с процессом. Для возврата закройте дренажи и откройте входы.':({
 ok:warning?'Выход за шкалу. Проверьте знак и величину Δp.':Rose.flow(s.k)?'Перепад составляет '+num(r.dp/s.span*100,1)+' % шкалы. Сравните линейный выход и √Δp.':s.k==='L'?'Измените давление газа. В исправной схеме оно действует на обе стороны.':'Установите одинаковое давление на входах и проверьте ноль.',
 hp:'HP заперт на '+fmt(r.h)+' кПа. Измените процесс и сравните с показанием.',
 lp:'LP заперт на '+fmt(r.l)+' кПа. Измените '+(s.k==='L'?'давление газа.':'давление LP.'),
 equal:'Давления на сенсоре уравнены. Перепад процесса '+fmt(r.dp)+' кПа.',
 swap:'Стороны поменяны местами. Знак перепада инвертирован.',
 open:'Петля обесточена. Ток равен нулю, Δp показан по расчёту стенда.'
 })[s.fault]);
 $('task').hidden=!s.task;set('practice',s.task?'Завершить':'Практика');
 if(s.task)set('task',['','1 / 4 · '+goal('0')+' и дождитесь 4 мА.','2 / 4 · '+goal('mid')+(Rose.flow(s.k)?' при выходе √Δp':'')+' и дождитесь 12 мА.','3 / 4 · Не меняя режим, включите закупорку HP, затем: '+goal('top').toLowerCase().replace('hp','HP').replace('кпа','кПа')+'.','4 / 4 · Не меняя режим, снимите отказ и дождитесь 20 мА.','Практика пройдена. При заблокированной HP ток не следовал за процессом.','','','','','',
  '1 / 5 · Прибор показывает лишнее. Закройте вход LP.','2 / 5 · '+(s.gas?'Откройте оба уравнительных вентиля':'Откройте уравнительный вентиль')+' и дождитесь, пока показание установится.','3 / 5 · Нажмите «Подстроить ноль».',s.gas?'4 / 5 · Закройте оба уравнительных вентиля.':'4 / 5 · Закройте уравнительный вентиль.','5 / 5 · Откройте вход LP. Показание вернётся к расходу.','Практика пройдена. Ноль подстроен без остановки линии.'][s.task]);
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
$('opt').onchange=e=>{s.opt=e.target.value;s.gain=U().gain?.(s.opt)||1;dirty=true};
// Другой вентильный блок: процесс и настройки прибора прежние, вентили в рабочем положении.
$('mf').onchange=e=>{const was=mode,flat=!three;turn.settle();Rose.fit(s,e.target.value,!!blocks.types[e.target.value]?.gas);s.task=0;s.focus='block';select(s.k);if(flat)display(false);else if(was!=='solid')setMode(was);highlight('block')};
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
 // Ползунок идёт мелким шагом, кнопки — заметным.
 adjust(d){const input=$('drive'),step=s.k==='L'?.05:s.k==='CD'?.5:1;input.value=+(Math.round(s.input/step+d)*step).toFixed(2);input.oninput({target:input});update(0)},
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
let prev=performance.now();
document.addEventListener('visibilitychange',()=>{prev=performance.now();dirty=true});
function loop(t){const dt=Math.max(0,Math.min(.25,(t-prev)/1000));prev=t;update(dt);requestAnimationFrame(loop)}
requestAnimationFrame(loop);
})();
