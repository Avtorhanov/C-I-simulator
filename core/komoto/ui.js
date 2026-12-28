(()=>{
'use strict';
const $=id=>document.getElementById(id);
const K=KomotoModel,B=window.EsdBench;
const fmt=(n,d=1)=>n.toFixed(d).replace('.',',');
const put=(id,t)=>{const el=$(id);if(el && el.textContent!==t)el.textContent=t};
const pressed=(el,b)=>{if(el && el.getAttribute('aria-pressed')!==String(b))el.setAttribute('aria-pressed',String(b))};
const dock=window.PosDock&&$('dock')?PosDock({dev:'asd',title:'ASD-5000',lab:()=>three?lab:null,stage:()=>mode==='solid'&&!s.part,
  cover:{get:()=>s.cover||0,set:v=>{s.cover=v;render()}},
  note:()=>s.own.air<.15?'Коренной вентиль закрыт: воздуха нет. Дважды коснитесь жёлтой ручки перед ФР.':!s.o.powered?'':!s.o.sovR.pass||!s.o.sovP.pass?'Соленоид сброшен: воздух до крана не дойдёт. Подайте «Открыть».':''}):null;
const snd=CISound.create(),hear={lv:CISoundFlow.drive(false),xzv:CISoundFlow.drive(true),esd:CISoundFlow.esd()};
const sing=quiet=>snd.play(s.kind==='esd'?hear.esd(s.t,s.o,s.x):hear[tagOf(s)](s,model(s).observe(s)),{quiet});
// Панель позиционера живёт на времени модели и задаёт положение вместо линейной шкалы 4–20 мА.
const feed=()=>{if(dock&&s.kind==='esd')dock.panel.sync({x:s.o.a,mA:s.o.i,supply:s.o.pSupPos,t:s.t})};
const attach=()=>{if(dock&&s.kind==='esd'&&!s.char){s.char=mA=>dock.panel.target(mA);s.sim.cfg.posit.char=s.char}};
const make={lv:()=>K.initial(false),xzv:()=>K.initial(true),esd:()=>B.initial()};
const states={lv:make.lv(),xzv:make.xzv(),esd:make.esd()};
const model=s=>s.kind==='esd'?B:K;
const tagOf=s=>s.kind==='esd'?'esd':s.rot?'xzv':'lv';
const passKey={lv:'komoto-lv',xzv:'komoto-xzv',esd:'esd-ball-rp'};
const fileName={lv:'10-LV-101',xzv:'10-XZV-102',esd:'10-XZV-103'};
let s,diagram,lab,mode='solid',three=true,labels=false,failed=false,prev,tracking=false,seq=null,seqI=0;
try{const t=JSON.parse(localStorage.getItem('cis.skin')??'"navy"');if(t)document.documentElement.dataset.skin=t;else delete document.documentElement.dataset.skin}catch{}
const doc=(path,txt)=>`<a href="https://www.thaipnb.co.th/wp-content/uploads/2024/01/${path}.pdf" target="_blank" rel="noopener">${txt}</a>`;
const ext=(href,txt)=>`<a href="${href}" target="_blank" rel="noopener">${txt}</a>`;
const esc=t=>String(t).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c]);
const list=a=>'<ul>'+a.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
const TEXT={
  lv:{type:'KOMOTO   /   AO-3607',title:'Регулирующий клапан',unit:'%',cmd:'Ток задания',
    limits:'Шкала 30 мм по фото. Линейное задание и закрытие пружиной приняты для упражнения.',
    math:'<p>Задание u = (I − 4) / 16. Давление под мембраной стремится к 0,4 + 1,6u бар, ход к 100 · (p − 0,4) / 1,6 %. При обрыве петли модель выпускает воздух. Модель позиционера упрощена, алгоритм конкретного прибора неизвестен.</p><p>Давление в камере и ход приближаются к равновесию по закону y = y₀ + (y₁ − y₀)(1 − exp(−Δt/τ)). Для давления τ = 0,24 с, для штока 0,23 с.</p>',
    refs:`IMG_2471–2473. ${doc('Series-07_Globe-Valve','B-070, с. 9')}, ${doc('Manual_Series-3600_Diaphragm-Actuator','серия 3600, с. 7')}, ${doc('Series-3600_Diaphragm-Actuator','A-360, с. 4–5')}. На шкале IMG_2473 указан ход 30 мм. В стандартной таблице A-360 на с. 5 такого значения нет. Модель Power-Genex по фото не установлена.`},
  xzv:{type:'KOMOTO   /   AO-3811',title:'Дисковый затвор',unit:'°',cmd:'Команда на SOV',
    limits:'Учебный БКВ 2 × SPDT. Привязка «Ямала» к тегу по фото не установлена.',
    math:'<p>В учебной схеме SOV подаёт воздух в цилиндр при команде открытия. При сбросе давления пружина возвращает диск. Доля хода поршня x стремится к (p − 0,8) / 3, где p в барах. Угол симметричной кулисы θ = 45° + atan(2x − 1) · 180°/π. Упоры при 0° и 90° включают ZSC и ZSO. При обрыве ZSO механическое положение не меняется.</p><p>Для давления τ = 0,24 с, для поршня 0,38 с.</p>',
    refs:`IMG_2474, 2475, 2478, 2479 и отдельный БКВ IMG_1805. ${doc('Series-10_Butterfly-Valve','B-100, с. 3–6')}, ${doc('Series-3800_Cylinder-Actuator','A-380, с. 1–2')}, ${doc('Manual_Series-3800_Cylinder-Actuator','серия 3800, с. 9')}, ${ext('https://arhimed.tech/files/BKV/Vzryvozashita/i_by_25_1_instrukciya_blok_koncevyh_vyklyuchatelej_yamal.pdf','«Ямал», I.BY.25.1, с. 6')}. Типоразмер, тип кулисы и модель БКВ узла не подтверждены.`},
  esd:{type:'KOMOTO   /   10-XZV-103',title:'Отсечной шаровой кран ПАЗ',unit:'°',cmd:'Команда РСУ',
    limits:'Шильд крана: этан, 6″ (150A), ANSI 300, корпус ASTM A352 LCC, шар SS 316, уплотнение графит, утечка ГОСТ класс B, ход 90°, On/Off, при отказе питания ЗАКРЫТ. Не заменяет РЭ производителя.',
    refs:`Фото пользователя: шильд крана IMG_2450, сборка IMG_2438, бустер IMG_2495, ФР IMG_2497 и IMG_2777, БКВ IMG_2449, угловой клапан IMG_2767, SOV IMG_2779. ${ext('https://www.pepperl-fuchs.com/sv-se/products-gp25581/103717','NJ4-12GK-SN, лист данных')}, ${ext('https://beaverprocess.com.au/wp-content/uploads/2020/10/Powergenex-AVB-Series-Air-Volume-Booster-Datasheet.pdf','бустеры AVB, каталог')}, ${ext('https://emerson.com/documents/automation/catalog-series-290-pressure-operated-valve-asco-en-5144788.pdf','угловые клапаны серии 290, каталог')}. Внутреннее устройство привода, ФР, бустера, SOV и БКВ показано типовым. Привязка углового клапана к схеме крана не установлена.`}
};
function esdMath(){
  const H=B.HELP;
  return '<p>ФР · сеть 8 бар, выходной объём 0,7 л, уставка 4,5 бар. Просадка зависит от расхода в ветвях SUP. Это расчётный пример.</p>'+H.general.map(p=>'<p>'+esc(p)+'</p>').join('')+
  '<p>Расчёт: давления в линиях позиционера, между SOV, сигнала бустера и привода интегрируются с шагом 1 мс по расходу через дроссели. Момент на шаре: воздух против пружин (2,0 бар экв. закрыт, 3,0 бар экв. открыт), трение трогания у седла 0,6 и в ходе 0,15 бар экв., демпфирование 0,25 бар·с. PST: 10 %, выдержка 1 с, предел 10 с. Контроль рассогласования 15 с. NAMUR: флажок перед датчиком 1,0 мА, свободен 3,0 мА, обрыв 0 мА.</p>'+
  '<p>Метки среды и воздуха показывают направление и наличие расхода. Их скорость условная. Расход крана в модели растёт как квадрат доли хода.</p>'+
  Object.keys(H).filter(k=>k!=='general').map(k=>`<details><summary>${esc(H[k].t)}</summary><p>${esc(H[k].what)}</p><p>${esc(H[k].how)}</p>${list(H[k].chk)}</details>`).join('')+
  '<h3>Узлы на фото</h3>'+Object.values(B.PARTS).map(p=>`<details><summary>${esc(p.t)}</summary><p><b>${esc(p.plate)}</b></p><p>${esc(p.note)}</p></details>`).join('');
}
function select(tag){
  s=states[tag];attach();feed();
  const esd=tag==='esd',rot=tag!=='lv';
  $('chain').hidden=$('routeInfo').hidden=$('kin').hidden=!esd;
  if(!esd)$('kinetic').setAttribute('hidden','');
  if(seq)stopSeq();
  $('demand').hidden=rot;
  $('contacts').hidden=!rot;$('third').hidden=!esd;
  for(const id of ['esdBox','seqBox'])$(id).hidden=!esd;
  for(const t of ['lv','xzv','esd'])pressed($(t),t===tag);
  const T=TEXT[tag];
  put('type',T.type);put('title',T.title);put('unit',T.unit);put('commandTitle',T.cmd);
  const cmds=rot?[[0,'Закрыть'],[1,'Открыть']]:[];
  $('commands').hidden=!rot;
  $('commands').innerHTML=cmds.map(([v,t])=>`<button data-set="${v}">${t}</button>`).join('');
  for(const b of $('commands').children)b.onclick=()=>set(+b.dataset.set);
  const faults=esd?{ok:'Исправно',...Object.fromEntries(Object.entries(B.FI).map(([k,v])=>[k,v.n]))}
    :{ok:'Исправно',air:'Потеря воздуха',jam:rot?'Заклинивание диска':'Заклинивание штока',...(rot?{limit:'Обрыв ZSO',sov:'SOV не переключается'}:{loop:'Обрыв петли 4–20 мА'})};
  $('fault').innerHTML=Object.entries(faults).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('');
  $('fault').value=s.fault;
  put('limits',T.limits);
  $('math').innerHTML=esd?esdMath():T.math;
  $('refs').innerHTML=T.refs;
  diagram=makeSection($(esd?'kinetic':'scheme'),tag);
  if(lab)lab.invalidate();
  changeView(three);prev=null;
  if(lab)lab.home();
}
function changeView(use3d){
  if(use3d && !lab && !failed){
    try{lab=makeKomoto3D($('gl'))}catch(err){fallback(err);return}
    // Рукоятки сцены: двойное касание крутит их и меняет модель.
    const grip=(name,get,shut,work)=>lab.turn[name]={get,set:v=>{B.turn(s,name,v);render()},shut,work};
    grip('air',()=>s.own.air,0,1);
    grip('fr',()=>s.sim.cfg.supply.p,0,B.BASE.supply.p);
    lab.stands.open=name=>s.kind==='esd'&&STAND[name]&&CINest.ready?()=>openStand(name):null;
    if(dock)lab.turn.cover={get:()=>s.cover||0,set:v=>dock.put(v),shut:0,work:1};
    grip('bypass',()=>s.sim.cfg.booster.bypass,0,B.BASE.booster.bypass);
  }
  three=use3d && !failed;
  for(const id of ['gl','modes','zoom','home'])$(id).hidden=!three;
  $('parts').hidden=!(three&&s.kind==='esd');
  $('scheme').toggleAttribute('hidden',three);$('legend').hidden=three;
  pressed($('two'),!three);pressed($('three'),three);
  render(true);
}
function fallback(err){
  console.warn('3D:',err);labels=true;failed=true;$('three').disabled=true;
  $('three').title='WebGL 2 недоступен. Включена схема 2D.';put('legend','WebGL 2 недоступен · включена схема 2D');
  changeView(false);
}
function set(v){
  if(s.kind==='esd')B.command(s,'cmd',v);else s.input=v;
  render();
}
function reason(o){
  if(s.kind==='esd'){
    const r=o.o;
    if(s.fault!=='ok')return B.FI[s.fault].n+'. '+B.FI[s.fault].sym[0];
    if(s.own.air<.15)return 'Коренной вентиль КИП перед ФР закрыт. Давление питания упало до нуля, кран закрывается пружинами. Двойное касание вентиля в 3D открывает его.';
    if(s.own.fr===0)return 'Винт ФР вывернут, пружина ослаблена: редуктор не подаёт воздух. Двойное касание маховика возвращает уставку.';
    if(r.pst)return 'Идёт PST: '+({down:'позиционер снижает сигнал, кран отходит от ОТКР',hold:'выдержка в нижней точке',up:'возврат в открытое положение'})[r.pst.phase]+'.';
    if(r.pazTrip)return o.shut?'ПАЗ сработала: SOV-ПАЗ сбросил сигнал бустера, пружины закрыли кран. Позиционер при этом может выдавать давление.':'ПАЗ сработала. Бустер стравливает привод, пружины закрывают кран.';
    if(o.open)return 'Кран открыт: оба SOV под напряжением, бустер держит привод под давлением. Флажок перед датчиком ОТКР, ток '+fmt(r.sensors[1].i)+' мА.';
    if(o.shut)return r.cmdOpen?'Команда ОТКРЫТЬ подана, привод заполняется.':'Кран закрыт: сигнал бустера сброшен, пружины прижимают шар к закрытому положению. Датчик ЗАКР демпфирован.';
    return 'Кран между упорами: ЗАКР и ОТКР не демпфированы. '+(r.cmdOpen?'Воздух разводит поршни.':'Пружины сводят поршни.');
  }
  if(s.fault==='air')return 'Питание снято. Давление в камере падает, пружина возвращает механизм в закрытое положение.';
  if(s.fault==='jam')return 'Механизм зафиксирован. Измените задание и сравните давление в камере с фактическим ходом.';
  if(s.fault==='limit')return o.fraction===1?'Диск на упоре 90°, но ZSO = 0. В этом упражнении нарушена цепь подтверждения открытия.':'Сигнал ZSO отключён. Откройте затвор до упора, чтобы увидеть расхождение.';
  if(s.fault==='sov')return 'SOV остался в положении сброса. Даже при команде открытия цилиндр не заполняется.';
  if(s.fault==='loop')return 'Ток на входе равен нулю. В этой модели позиционер выпускает воздух из мембранной камеры.';
  if(s.rot)return o.open?'Диск вдоль потока. Кулачок на валу активировал концевик открытия ZSO.':o.shut?'Диск перекрывает проход. Замкнут концевик закрытия ZSC.':'Между упорами оба сигнала равны нулю. Поршень через кулису поворачивает вал и диск.';
  return 'При '+fmt(s.input)+' мА задано '+fmt(o.target*100)+' % хода. '+(Math.abs(s.x-o.target)<.001?'Давление под мембраной уравновешивает усилие пружин.':'Положение штока меняется с задержкой относительно задания.');
}
function statusText(o){
  if(s.kind==='esd'){
    const r=o.o;
    if(r.pst)return 'PST';
    if(r.stroke)return r.stroke.dir==='open'?'Открывается':'Закрывается';
    if(s.own.air<.15)return 'Коренной вентиль закрыт';
    return o.open?'Открыт':o.shut?'Закрыт':r.desired?'Нет ОТКР':'Нет ЗАКР';
  }
  return s.fault==='jam'?'Заклинивание':s.rot&&s.x===1&&!o.open?'Нет ZSO':s.x===1?'Открыто':s.x===0?'Закрыто':Math.abs(o.target-o.fraction)<.001?'Установилось':'Между упорами';
}
const volt=x=>x.u+' В · '+(x.pass?(x.energized?'P → A':'залип P → A'):'A → R');
function esdPanel(o){
  const r=o.o,b=(v)=>fmt(v,2)+' бар';
  const rows=[
    ['Коренной вентиль',s.own.air<.15?'закрыт':'открыт'],['P питания (ФР)',b(r.pSup)],['Позиционер',fmt(r.i)+' мА · OUT '+b(r.pPos)],
    ['SOV РСУ',r.sovR.stuck?'залип':volt(r.sovR)],['SOV ПАЗ',volt(r.sovP)],
    ['Сигнал бустера',b(r.pSig)],['Привод',b(r.pAct)],
    ['Время хода',r.stroke?'идёт '+fmt(r.stroke.t)+' с':r.lastStroke?(r.lastStroke.dir==='open'?'открытие ':'закрытие ')+fmt(r.lastStroke.time)+' с':'—'],
    ['PST',r.pst?'идёт':B.pstText(r.pstResult)||'—']
  ];
  if(s.part==='angle')rows.push(['Угловой клапан','пилот '+fmt(s.angle.p)+' бар · '+(s.angle.x>.99?'открыт':s.angle.x<.01?'закрыт':'в ходе')]);
  const html=rows.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('');
  if($('esdData').dataset.v!==html){$('esdData').dataset.v=html;$('esdData').innerHTML=html}
  const al=B.alarms(r).map(([c,t])=>`<span class="${c}">${esc(t)}</span>`).join('')||'<span class="okay">Нет сигнализаций</span>';
  if($('alarms').dataset.v!==al){$('alarms').dataset.v=al;$('alarms').innerHTML=al}
  pressed($('paz'),s.paz);put('paz',s.paz?'ПАЗ · сработала':'ПАЗ · норма');
  put('pilot',s.angle.pilot?'Пилот · сбросить':'Пилот · подать');pressed($('pilot'),s.angle.pilot);
  $('pilot').hidden=s.part!=='angle';
  for(const b of $('parts').children)if(b.dataset.part!=null)pressed(b,b.dataset.part===s.part);
}
function faultInfo(){
  let html='',node='';
  if(s.kind==='esd' && s.fault!=='ok'){
    const f=B.FI[s.fault];
    html=`<div class="fi"><b>Признаки</b>${list(f.sym)}<b>Возможные причины</b>${list(f.cause)}<b>Что проверить</b>${list(f.chk)}<b>Устранение</b>${list(f.fix)}<small>Действия типовые. Конкретные операции — по РЭ и регламентам предприятия.</small></div>`;
  }
  if(s.kind==='esd' && s.part){
    const p=B.PARTS[s.part];node=`<div class="fi"><b>${esc(p.t)}</b><p>${esc(p.plate)}</p><p>${esc(p.note)}</p></div>`;
  }
  // Справка по узлу стоит в «Показаниях», на старых страницах — на месте разбора отказа.
  if(!$('pinfo'))html=html||node;else if($('pinfo').dataset.v!==node){$('pinfo').dataset.v=node;$('pinfo').innerHTML=node}
  if($('finfo').dataset.v!==html){$('finfo').dataset.v=html;$('finfo').innerHTML=html}
}
function render(force=false){
  const o=model(s).observe(s),rot=s.kind==='esd'||s.rot,esd=s.kind==='esd';
  if(dock&&esd){s.screen=dock.panel.screen;s.key=JSON.stringify(s.screen);dock.tick();put('lid',s.cover>.5?'Закрыть крышку':'Позиционер');pressed($('lid'),s.cover>.5);$('lid').hidden=!!s.part}
  $('marks').hidden=!three||!labels;
  pressed($('labels'),labels);
  if(three){
    try{lab.render(s,o,mode,labels,force)}catch(e){fallback(e);return}
  }else if(esd){
 const mech=s.kin&&!s.part;
 if(mech)diagram(s,o,labels);else drawPneumatic($('scheme'),s.part||'chain',chainState(s),labels)
 }else diagram(s,o,labels);
 if(esd){
 const mech=!three&&s.kin&&!s.part;
 $('scheme').toggleAttribute('hidden',three||!!mech);$('kinetic').toggleAttribute('hidden',!mech);
 $('kin').hidden=three||!!s.part;put('kin',mech?'Показать давления':'Показать механику');
 chainSync(s,three)}
  for(const b of $('modes').children)pressed(b,b.dataset.mode===mode);
  put('actual',fmt(o.value));put('percent',s.kind!=='esd'&&!s.rot?fmt(o.fraction*30)+' мм':fmt(o.fraction*100,0)+' %');
  $('travel').style.width=o.fraction*100+'%';
  put('status',statusText(o));
  put('pressure',(esd?'Привод  ':'Камера  ')+fmt(s.p,2)+' бар');
  put('requested',rot?(s.input?'Открыть':'Закрыть'):fmt(s.fault==='loop'?0:s.input)+' мА');
  if(+$('demand').value!==s.input && !rot)$('demand').value=s.input;
  for(const b of $('commands').children)pressed(b,s.input===+b.dataset.set);
  const sens=esd?o.o.sensors:null,mA=k=>sens[k].fault?' · обрыв':' · '+fmt(sens[k].i)+' мА';
  for(const [id,on,t] of [['closed',o.shut,esd?'ЗАКР':'ZSC · Закрыт'],['opened',o.open,esd?'ОТКР':'ZSO · Открыт']]){
    put(id,t+'  '+Number(on)+(esd?mA(id==='closed'?0:1):''));$(id).classList.toggle('on',on);
  }
  if(esd){put('third','№3  '+Number(o.o.diPst)+mA(2));$('third').classList.toggle('on',o.o.diPst);esdPanel(o)}
  for(const id of ['fault','status'])$(id).classList.toggle('bad',s.fault!=='ok');
  syncDock();
  pressed($('hold'),s.paused);put('hold',s.paused?'Продолжить':'Пауза');

  pressed($('slow'),s.slow);
  put('reason',reason(o));
  faultInfo();
  const goals=model(s).goals(s),n=goals.length;
  put('practice',s.task<0?'Начать практику →':s.task===n?'Повторить практику':'Выйти из практики');
  $('task').hidden=s.task<0;
  if(s.task>=0)put('task',s.task===n?'Практика пройдена. Нажмите «Сброс» для возврата к исправной модели.':(s.task+1)+' / '+n+' · '+goals[s.task].text);
  if(force||tracking!==s.history.at(-1)){
    tracking=s.history.at(-1);
    for(const [j,id] of [[1,'plan'],[2,'real']])$(id).setAttribute('points',s.history.map(row=>[(610-(s.t-row[0])*610/30).toFixed(1),(88-82*row[j]).toFixed(1)].join(',')).join(' '));
    put('clock',fmt(s.t)+' с');
  }
}
function advance(dt){
  const n=Math.ceil(dt*100),task=s.task,M=model(s),goal=M.goals(s).length;
  for(let i=0;i<n;i++){M.step(s,dt/n);if(i%2||i===n-1)feed()}
  if(task!==goal && s.task===goal)try{localStorage.setItem('cis.passed.'+passKey[tagOf(s)],'1')}catch{}
}
function frame(t){
  // Сборка под открытым стендом узла стоит: вернулись — продолжили с той же точки.
  if(window.CINest?.active){prev=null;sing(true);requestAnimationFrame(frame);return}
  if(prev!=null && !document.hidden)advance(Math.min(.25,(t-prev)/1000)*(s.slow?.25:1));
  prev=t;
  sing(s.paused||s.slow||document.hidden);
  if(three || !s.paused)render();
  requestAnimationFrame(frame);
}
function reset(practice=false){
  const tag=tagOf(s);
  if(dock){if(s.cover)dock.put(0);dock.reset()}
  states[tag]=make[tag]();if(practice)states[tag].task=0;
  select(tag);
}
// ---------- пошаговые сценарии 10-XZV-103 ----------
function startSeq(k){
  seq=B.SEQS[k];seqI=0;
  B.prepare(s,seq.pre);s.task=-1;s.part='';mode='solid';
  $('cap').hidden=false;showStep();
}
function showStep(){
  const st=seq.steps[seqI];
  if(st.a)B.command(s,st.a[0],st.a[1]);
  s.focus=st.f;
  put('capN',(seqI+1)+' / '+seq.steps.length);put('capT',st.t);
  put('capNext',seqI===seq.steps.length-1?'Готово':'Далее ›');$('capPrev').disabled=seqI===0;
  render(true);
}
function stopSeq(){seq=null;if(s)s.focus=null;$('cap').hidden=true;$('seqSel').value='';render(true)}
$('seqSel').innerHTML='<option value="">Выберите сценарий</option>'+B.SEQS.map((q,i)=>`<option value="${i}">${esc(q.name)}</option>`).join('');
$('seqSel').onchange=e=>{if(e.target.value==='')stopSeq();else startSeq(+e.target.value)};
$('capNext').onclick=()=>{if(seqI===seq.steps.length-1)stopSeq();else{seqI++;showStep()}};
$('capPrev').onclick=()=>{if(seqI>0){seqI--;s.focus=seq.steps[seqI].f;put('capN',(seqI+1)+' / '+seq.steps.length);put('capT',seq.steps[seqI].t);$('capPrev').disabled=seqI===0;put('capNext','Далее ›');render(true)}};
$('capStop').onclick=stopSeq;
// ---------- органы управления ----------
for(const t of ['lv','xzv','esd'])$(t).onclick=()=>select(t);
$('three').onclick=()=>changeView(true);$('two').onclick=()=>{labels=true;changeView(false)};
$('labels').onclick=()=>{labels=!labels;render(true)};
$('home').onclick=()=>lab.home();
$('plus').onclick=()=>lab.scale(1.2);$('minus').onclick=()=>lab.scale(1/1.2);
$('gl').onkeydown=e=>{
  if(['+','=','-'].includes(e.key))lab.scale(e.key==='-'?.85:1.18);
  if(e.key.startsWith('Arrow')){e.preventDefault();lab.orbit(e.key)}
};
$('gl').addEventListener('cis:glgone',()=>fallback('Контекст WebGL потерян'));
for(const b of $('modes').children)b.onclick=()=>{mode=b.dataset.mode;render(true)};
// ---------- узлы: полный стенд поверх сборки или узел в цепи ----------
// Имена узлов 3D-сцены и схемы → стенд в units/lab. Углового клапана отдельно нет; БКВ есть в units/switchbox, но в сборке его смотрят здесь.
const STAND={fr:'fr',booster:'booster',pos:'asd',sovR:'sov',sovP:'sov',valve:'ball',shaft:'ball',act:'ball'};
function openStand(name){
  const r=s.o,sv=name==='sovR'?r.sovR:r.sovP;
  const cmd={fr:s.sim.cfg.supply.p,booster:r.pSig,pos:r.i,sovR:sv.pass?24:0,sovP:sv.pass?24:0}[name]??(r.deg);
  CINest.open(STAND[name],{cmd,bypass:s.sim.cfg.booster.bypass,view:!three?'diagram':mode==='cut'||mode==='xray'?mode:'solid'});
}
const nodeOf=part=>({asd:'pos',sov:s?.sovSide==='R'?'sovR':'sovP'})[part]||part;
if(dock)$('lid').onclick=()=>{if(three&&mode!=='solid'&&!(s.cover>.5)){mode='solid';render(true)}dock.turn(!(s.cover>.5))};
addEventListener('cis:assemble',()=>{if(s.part)pickPart('',true)});
function pickPart(part,quiet){if(part&&dock&&s.cover)dock.put(0);s.part=part;s.kin=false;if(seq)stopSeq();render(true);if(lab)lab.home();if(!quiet&&typeof CIFrame!=='undefined')CIFrame.showFault()}
for(const b of $('parts').children)if(b.dataset.part!=null){
  const full=!!STAND[nodeOf(b.dataset.part)]&&CINest.ready;
  b.classList.toggle('toStand',full);if(full)b.title='Открыть полный стенд';
  b.onclick=()=>full?openStand(nodeOf(b.dataset.part)):pickPart(b.dataset.part);
}
$('inChain').onchange=e=>pickPart(e.target.value);
// Схема перерисовывается каждый кадр, поэтому узел ищем под точкой касания.
$('scheme').addEventListener('click',e=>{
  const name=document.elementFromPoint(e.clientX,e.clientY)?.closest?.('#scheme [data-stand]')?.dataset.stand;
  if(name&&CINest.ready)openStand(name);
});
$('paz').onclick=()=>{B.command(s,'paz',!s.paz);render()};
$('pst').onclick=()=>{B.command(s,'pst');render()};
$('pilot').onclick=()=>{s.angle.pilot=!s.angle.pilot;render()};
$('kin').onclick=()=>{s.kin=!s.kin;render(true)};
function chainState(s){
 const r=s.o,a=s.sovSide==='R',sv=a?r.sovR:r.sovP;
 return {...s,cmd:s.part==='fr'?s.sim.cfg.supply.p:s.part==='booster'?r.pSig:s.part==='sov'?sv.u:r.i,
 p:s.part==='fr'?r.pSup:s.part==='sov'?(a?r.pMid:r.pSig):s.part==='asd'?r.pPos:r.pAct,
 q:s.part==='fr'?r.frFlow:s.part==='sov'?(a?r.q1-r.ex1:r.q2-r.ex2):s.part==='asd'?r.qRelay:r.qB,
 target:r.sp,pass:sv.pass,qBy:r.qBy,supply:s.part==='sov'?(a?r.pPos:r.pMid):s.part==='fr'?8:s.part==='asd'?r.pSupPos:r.pSup}
}
$('chain').innerHTML='<button id="side">ESV · ПАЗ</button><button id="openNode">К узлу ↗</button>';
$('side').onclick=()=>{s.sovSide=s.sovSide==='R'?'P':'R';render(true)};
$('openNode').onclick=()=>openStand(nodeOf(s.part||'valve'));
function chainSync(s,three){
 const r=s.o,sv=s.sovSide==='R'?r.sovR:r.sovP;
 $('parts').hidden=false;
 $('side').hidden=s.part!=='sov';put('side',s.sovSide==='R'?'ESV · РСУ':'ESV · ПАЗ');
 $('openNode').hidden=['angle','lsb'].includes(s.part)||!CINest.ready;put('openNode',s.part?'Стенд ↗':'Кран ↗');
 if($('inChain').value!==s.part)$('inChain').value=s.part;
 put('routeInfo',({fr:'ФР → тройник → SUP позиционера и усилителя. После ФР '+fmt(r.pSup,2)+' бар.',booster:'SIG '+fmt(r.pSig,2)+' → OUT '+fmt(r.pAct,2)+' бар · '+(r.qB>.02?'подача':r.qB<-.02?'выхлоп':'основные сёдла закрыты'),sov:(s.sovSide==='R'?'РСУ':'ПАЗ')+' · '+sv.u+' В · '+(sv.pass?'P → A':'A → R')+' · после клапана '+fmt(s.sovSide==='R'?r.pMid:r.pSig,2)+' бар',asd:fmt(r.i)+' мА → OUT '+fmt(r.pPos,2)+' бар · ход '+fmt(r.a*100)+' %',lsb:'ЗАКР / ОТКР / №3 · '+r.sensors.map(x=>fmt(x.i)).join(' / ')+' мА',angle:'Дополнительный стенд DN25. Связь с обвязкой не подтверждена.'})[s.part]||('ФР '+fmt(r.pSup)+' → ASD '+fmt(r.pPos)+' → РСУ '+fmt(r.pMid)+' → ПАЗ '+fmt(r.pSig)+' → привод '+fmt(r.pAct)+' бар'));
}

const syncDock=sceneDock({
 scene:$('studio'),
 read(){
  const o=model(s).observe(s),binary=s.kind==='esd'||s.rot,pilot=s.part==='angle';
  return {value:pilot?'Пилот':binary?fmt(o.value)+'°':fmt(s.input)+' мА\n'+fmt(o.value)+' %',
    paused:s.paused,binary:binary&&!pilot,low:pilot?!s.angle.pilot:s.input<=(binary?0:4),high:pilot?s.angle.pilot:s.input>=(binary?1:20)};
 },
 adjust(d){
  if(s.part==='angle'){s.angle.pilot=d>0;render();return}
  set(s.kind==='esd'||s.rot?+(d>0):Math.max(4,Math.min(20,Math.round((s.input+d*.1)*10)/10)));
 },
 pause:()=>$('hold').click()
});
$('demand').oninput=e=>set(+e.target.value);
// Отказ показываем на всей сборке: отдельный узел других деталей не содержит.
$('fault').onchange=e=>{if(s.part&&e.target.value!=='ok')pickPart('');if(s.kind==='esd')B.setFault(s,e.target.value);else s.fault=e.target.value;render()};
$('info').onclick=()=>$('help').showModal();
$('hold').onclick=()=>{s.paused=!s.paused;prev=null;render()};
$('slow').onclick=()=>{s.slow=!s.slow;render()};
$('reset').onclick=()=>reset();
$('practice').onclick=()=>{const n=model(s).goals(s).length;if(s.task<0||s.task===n)reset(true);else{s.task=-1;render()}};
$('csv').onclick=()=>{
  const rows=s.history.map(r=>r.map((v,i)=>fmt(i===1||i===2?v*100:v,i>3?0:3)).join(';'));
  const content='\uFEFFВремя с;Задание %;Ход %;'+(s.kind==='esd'?'Привод':'Камера')+' бар;Закрыт;Открыт\r\n'+rows.join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));
  a.download=fileName[tagOf(s)]+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
select(document.querySelector('main').dataset.unit);
requestAnimationFrame(frame);
})();
