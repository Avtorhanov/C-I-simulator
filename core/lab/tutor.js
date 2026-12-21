// Учебник по операциям позиционеров и журнал выполненных операций.
// Шаг засчитывается, когда состояние панели совпало с его условием. Шаги идут строго по порядку.
// В конце обучаемый сам выполняет проверку и нажимает «Подтвердить». Только тогда операция попадает в журнал.
(function(root){
'use strict';
const KEY='cis.journal',near=(a,b,t)=>Math.abs(a-b)<=t,el=id=>document.getElementById(id);
const P=()=>root.Positioners?.active,E=()=>P()?.H||{},C=()=>P()?.cfg||{};
const asdH=()=>typeof H!=='undefined'?H:null;
const at=n=>(asdH()?.stack||[]).some(z=>z.name===n);
const io=()=>'вход '+fmt(s.cmd,2)+' мА, ход '+fmt(s.x*100,1)+' %';
const fmt=(v,d)=>(+v).toFixed(d).replace('.',',');
function travel(mA,lo,hi,msg){
 return ()=>{if(!near(s.cmd,mA,.05))return 'Подайте '+mA+' мА кнопкой под панелью или ползунком.';if(s.x<lo||s.x>hi)return msg||'Ход ещё не установился. Дождитесь и подтвердите снова.';return true};
}
// ── Уроки ASD-5000 (глобальные H, config из hmi.js) ──
const A={
 cal:()=>({title:'Автокалибровка ASD-5000',goal:'Поворотный привод с возвратной пружиной. Быстрый запуск: удержание Mo 5 с.',steps:[
  ['Разрешите ход на стенде: клапан пройдёт от упора до упора.',()=>H.safe],
  ['Удерживайте Mo 5 с до появления TYPE.',()=>H.mode==='edit'&&H.field==='TYPE'||config.TYPE==='ROTARY','M'],
  ['▼ до ROTARY, Ent.',()=>config.TYPE==='ROTARY'],
  ['SINGLE — одна полость и пружина. Ent.',()=>config.ACT==='SINGLE'],
  ['CAL-1 — обычный ход. Ent запускает калибровку.',()=>H.mode==='cal'||H.tunes>0,'E'],
  ['Дождитесь END и возврата в RUN.',()=>H.tunes>0&&H.mode==='run']],
  check:{text:'Подайте 12 мА. Ход должен установиться на 50 ± 1 %.',ok:travel(12,.49,.51)}}),
 hart:()=>({title:'Адрес HART 05 → 00',goal:'Сменить адрес опроса без сброса остальных параметров.',steps:[
  ['Разрешите ход и отключите обмен HART на стенде.',()=>H.safe&&H.offline],
  ['Mo — появится MODE.',()=>H.mode==='mode'||!H.locked,'M'],
  ['Ent → LOCK, стрелками OFF, Ent.',()=>!H.locked],
  ['Откройте PARAMET.',()=>at('PARAMET')],
  ['Откройте SUBPARA.',()=>at('SUBPARA')],
  ['Откройте HARTADD.',()=>H.mode==='edit'&&H.field==='HARTADD'||config.HARTADD===0],
  ['▼ до 00, Ent — запись и перезапуск.',()=>config.HARTADD===0],
  ['Дождитесь RUN.',()=>H.mode==='run'&&config.HARTADD===0]],
  check:{text:'Посмотрите строку состояния под панелью.',ask:['Какой адрес теперь показан?','HART 05','HART 00','HART 63'],ok:a=>a!=='HART 00'?'Посмотрите строку под экраном ещё раз.':config.HARTADD===0||'Адрес не записан.'}}),
 test:()=>({title:'Ступенчатый тест',goal:'Ступень 10 %, интервал 10 с. Две автоматические ступени.',steps:[
  ['Разрешите ход.',()=>H.safe],
  ['Mo, Ent, LOCK → OFF, Ent.',()=>!H.locked],
  ['Откройте TEST.',()=>at('TEST')],
  ['ST TEST → Ent.',()=>H.mode==='edit'&&H.field==='CMD'||H.mode==='test'],
  ['CMD 10 %, Ent.',()=>config.CMD===10&&(H.field==='TIME'||H.mode==='test')],
  ['TIME 10 с, Ent — тест запущен.',()=>H.mode==='test'],
  ['Дождитесь двух автоматических ступеней.',()=>H.reached],
  ['Mo — остановить тест.',()=>H.test,'M'],
  ['Mo — вернуться в RUN.',()=>H.test&&H.mode==='run','M']],
  check:{text:'Вспомните, до какого хода дошёл тест.',ask:['Ход после двух ступеней?','10 %','20 %','50 %'],ok:a=>a==='20 %'||'Две ступени по 10 % — посчитайте ещё раз.'}}),
 install:()=>({title:'Проверка монтажа INSTALL',goal:'Проверить оба предела датчика.',steps:[
  ['Разрешите ход.',()=>H.safe],
  ['Mo, Ent, LOCK → OFF, Ent.',()=>!H.locked],
  ['Откройте TEST.',()=>at('TEST')],
  ['INSTALL → Ent.',()=>H.mode==='install'||H.limits],
  ['Дождитесь верхнего упора, Ent.',()=>H.idx===1||H.limits,'E'],
  ['Дождитесь нижнего упора, Ent.',()=>H.limits,'E'],
  ['Mo до RUN.',()=>H.limits&&H.mode==='run','M']],
  check:{text:'Подайте 20 мА. Клапан должен открыться полностью.',ok:travel(20,.98,1)}}),
 inv:()=>({title:'Инверсия входа ASD-5000',goal:'PARAMET › INPUT: 4-20mA → 20-4mA.',steps:[
  ['Разрешите ход: после записи клапан откроется.',()=>H.safe],
  ['Mo, Ent, LOCK → OFF, Ent.',()=>!H.locked],
  ['Откройте PARAMET.',()=>at('PARAMET')],
  ['INPUT → Ent.',()=>H.mode==='edit'&&H.field==='INPUT'||config.INPUT==='20-4mA'],
  ['Стрелкой 20-4mA, Ent.',()=>config.INPUT==='20-4mA'],
  ['Mo до RUN.',()=>H.mode==='run'&&config.INPUT==='20-4mA','M']],
  check:{text:'Подайте 4 мА. Клапан должен открыться не меньше чем на 98 %.',ok:travel(4,.98,1)}})
};
// ── TS800 ──
const T={
 cal:()=>({title:'Быстрая автокалибровка TS800',goal:'РЭ, п. 6.3: 18 мА и удержание UP 3 с. Шаги STEP1–7.',steps:[
  ['Разрешите ход.',()=>E().safe],
  ['Подайте 18 мА: пресет 18 мА под панелью.',()=>near(s.cmd,18,.3)||E().mode==='cal'||E().cals>0],
  ['Удерживайте UP 3 с.',()=>E().mode==='cal'||E().cals>0,'U'],
  ['Дождитесь STEP1…STEP7 и возврата в MAIN.',()=>E().cals>0&&E().mode==='run']],
  check:{text:'Подайте 12 мА. Ход должен быть 50 ± 1 %.',ok:travel(12,.49,.51)}}),
 run1:()=>({title:'Автокалибровка AUTO RN1',goal:'РЭ, п. 6.7.1: меню TUNNING, одинаковый PID на открытие и закрытие.',steps:[
  ['Разрешите ход.',()=>E().safe],
  ['Удерживайте ENTER 3 с — меню параметров.',()=>E().stack?.length>0||E().mode==='cal','E'],
  ['Откройте TUNNING.',()=>E().stack?.some(z=>z.name==='TUNNING')],
  ['AUTO RN1 → ENTER.',()=>E().mode==='cal'||E().cals>0,'E'],
  ['Дождитесь STEP7 и возврата в меню.',()=>E().cals>0&&E().calKind==='RN1'&&E().mode!=='cal'],
  ['ESC до MAIN.',()=>E().mode==='run','X']],
  check:{text:'Подайте 12 мА. Ход должен быть 50 ± 1 %.',ok:travel(12,.49,.51)}}),
 inv:()=>({title:'Инверсия TS800: ACT REVE',goal:'РЭ, п. 6.7.3: DEVICE P › ACT. После записи при 4 мА клапан откроется.',steps:[
  ['Разрешите ход.',()=>E().safe],
  ['Удерживайте ENTER 3 с.',()=>E().stack?.length>0,'E'],
  ['Откройте DEVICE P.',()=>E().stack?.some(z=>z.name==='DEVICE P')],
  ['ACT NORM → ENTER.',()=>E().mode==='edit'&&E().field==='ACT'||C().ACT==='REVE'],
  ['UP или DOWN → ACT REVE, ENTER.',()=>C().ACT==='REVE'&&E().mode!=='edit','E'],
  ['ESC до MAIN.',()=>E().mode==='run','X']],
  check:{text:'Подайте 4 мА. Клапан должен открыться не меньше чем на 98 %.',ok:travel(4,.98,1)}}),
 stroke:()=>({title:'Ноль и конец хода вручную',goal:'После перемонтажа ход смещён: при 20 мА шток не доходит до упора, промежуточные точки сбиты. Ориентир — линейка «Шток» под панелью. При 4 мА FORCE CL 0,3 % сам закрывает клапан.',steps:[
  ['Разрешите ход.',()=>E().safe],
  ['Подайте 4 мА.',()=>near(s.cmd,4,.05)||C().vz<.003],
  ['Удерживайте ENTER 3 с, откройте TUNNING.',()=>E().stack?.some(z=>z.name==='TUNNING')],
  ['VAL ZERO → ENTER.',()=>E().mode==='vz'||C().vz<.003,'E'],
  ['DOWN до 0 % по линейке, ENTER.',()=>C().vz<.003],
  ['Подайте 20 мА.',()=>near(s.cmd,20,.05)||C().ve>.997],
  ['VAL END → ENTER.',()=>E().mode==='ve'||C().ve>.997,'E'],
  ['UP до 100 % по линейке, ENTER.',()=>C().ve>.997],
  ['ESC до MAIN.',()=>E().mode==='run','X']],
  check:{text:'Подайте 8 мА. Шток по линейке — 25 ± 0,8 %.',ok:travel(8,.242,.258)}}),
 pst:()=>({title:'Тест частичного хода PST',goal:'РЭ, п. 6.7.5: исходное 0P 100 %, цели 90 % и 80 %. Клапан должен стоять в 0P ±1 %.',steps:[
  ['Разрешите ход.',()=>E().safe],
  ['Подайте 20 мА и дождитесь 100 %.',()=>near(s.cmd,20,.05)&&s.x>.99||E().mode==='pst'||C().PST!=='REDy'],
  ['Удерживайте ENTER 3 с, откройте DIAGNOST.',()=>E().stack?.some(z=>z.name==='DIAGNOST')],
  ['PST RUN → ENTER.',()=>E().mode==='pst'||C().PST!=='REDy','E'],
  ['Дождитесь окончания теста.',()=>C().PST!=='REDy'&&E().mode!=='pst'],
  ['PST REDy → ENTER — результат.',()=>E().mode==='info'&&E().field==='PST REDy','E']],
  check:{text:'Прочитайте результат на экране.',ask:['Что показал прибор?','PST SUCS','PST TOUT','PST FIXD','PST EMRG'],ok:a=>a!=='PST '+C().PST?'Ответ не совпал с экраном.':C().PST==='SUCS'||'Тест не пройден. Устраните причину и повторите.'}}),
 hart:()=>({title:'Адрес HART TS800',goal:'По карте контура нужен адрес 00. В РЭ (п. 6.7.4) POLL ADD — только просмотр: проверьте адрес с кнопок, записывайте с HART-мастера.',steps:[
  ['Удерживайте ENTER 3 с.',()=>E().stack?.length>0,'E'],
  ['Откройте INFOMATN.',()=>E().stack?.some(z=>z.name==='INFOMATN')],
  ['POLL ADD → ENTER.',()=>E().mode==='info'&&E().field==='POLL ADD','E']],
  check:{text:'Прочитайте адрес на экране.',ask:['Какой адрес опроса показал прибор?','00','05','15','63'],ok:a=>a===String(C().POLL).padStart(2,'0')||'Ответ не совпал с экраном.'},
  done:'Адрес 05 не совпадает с картой. Запишите 00 с HART-мастера или РСУ.'})
};
// ── SAMSON 3730-3 ──
const sCode=()=>String(P()?.codeNo?.()??'');
const S={
 init:()=>({title:'Инициализация MAX',goal:'Привод одинарного действия, пружина закрывает. Метод MAX — от ЗАКР до противоположного упора.',steps:[
  ['Разрешите ход: клапан пройдёт весь ход.',()=>E().safe],
  ['Переключатель → AIR TO OPEN.',()=>C().sw==='AIR TO OPEN','S'],
  ['Поверните ручку до кода 6, проверьте MAX.',()=>sCode()==='6'&&C().c6==='MAX'||E().mode==='init'||C().init],
  ['Нажмите INIT.',()=>E().mode==='init'||C().init,'I'],
  ['Дождитесь окончания: код 0 = AUTO.',()=>C().init&&E().mode==='run'&&C().c0==='AUTO']],
  check:{text:'Подайте 20 мА. Ход должен быть не меньше 98 %.',ok:travel(20,.98,1,'Клапан не открылся. Проверьте положение переключателя и код 7.')}}),
 hart:()=>({title:'Адрес HART → 0',goal:'Код 46 (Polling Address), диапазон 0–15. Коды со звёздочкой — после кода 3 = ON.',steps:[
  ['Отключите обмен HART на стенде.',()=>E().offline],
  ['Код 3: нажмите, ON, нажмите.',()=>C().c3==='ON'],
  ['Поверните до кода 46 и нажмите — код мигает.',()=>E().edit&&sCode()==='46'||C().c46===0,'P'],
  ['Поверните до 0 и нажмите.',()=>C().c46===0&&!E().edit,'P']],
  check:{text:'Посмотрите код 46 на экране.',ask:['Что показывает код 46?','5','0','15'],ok:a=>a!=='0'?'Посмотрите на экран ещё раз.':C().c46===0||'Адрес не записан.'}}),
 inv:()=>({title:'Направление действия, код 7',goal:'↗↗ — ток растёт, клапан открывается. ↗↘ — ток растёт, клапан закрывается.',steps:[
  ['Разрешите ход: клапан сменит положение.',()=>E().safe],
  ['Код 3: нажмите, ON, нажмите.',()=>C().c3==='ON'],
  ['Поверните до кода 7 и нажмите.',()=>E().edit&&sCode()==='7'||C().c7==='↗↘','P'],
  ['Выберите ↗↘ и нажмите.',()=>C().c7==='↗↘'&&!E().edit,'P']],
  check:{text:'Подайте 4 мА. Клапан должен открыться не меньше чем на 98 %.',ok:travel(4,.98,1)}}),
 man:()=>({title:'Ручной режим',goal:'Код 0 = MAN, код 1 — ручное задание w в % номинального диапазона.',steps:[
  ['Разрешите ход.',()=>E().safe],
  ['Код 0: нажмите, MAN, нажмите.',()=>C().c0==='MAN'||E().man50],
  ['Код 1: нажмите, 50.0, нажмите.',()=>near(C().c1,50,.05)&&!E().edit||E().man50],
  ['Дождитесь хода 50 %.',()=>E().man50],
  ['Код 0: AUTO — вернуть управление сигналу.',()=>E().man50&&C().c0==='AUTO']],
  check:{text:'Вспомните ход в ручном режиме.',ask:['Ход при w = 50 %?','0 %','50 %','100 %'],ok:a=>a==='50 %'||'Ответ не совпал с ходом штока.'}})
};
// ── Maxonic ──
const M={
 cal:()=>({title:'Калибровка Maxonic',goal:'Параметр 01 INIt: no → Strt. После перемонтажа ход сбит, калибровка заново находит упоры. Последовательность восстановлена по видео.',steps:[
  ['Разрешите ход: клапан пройдёт от упора до упора.',()=>E().safe],
  ['Удерживайте A/M 3 с — P1 CONF.',()=>E().mode&&E().mode!=='run'||E().cals>0,'M'],
  ['▲ — параметр 01 INIt.',()=>['par','edit','cal'].includes(E().mode)&&E().g===1||E().cals>0,'U'],
  ['A/M — значение no мигает.',()=>E().mode==='edit'&&E().g===1||E().mode==='cal'||E().cals>0,'M'],
  ['▲ — Strt.',()=>E().draft==='Strt'||E().mode==='cal'||E().cals>0,'U'],
  ['A/M — запуск, на экране STEP1.',()=>E().mode==='cal'||E().cals>0,'M'],
  ['Дождитесь окончания и возврата в RUN.',()=>E().cals>0&&E().mode==='run']],
  check:{text:'Подайте 12 мА. Ход должен быть 50 ± 1 %.',ok:travel(12,.49,.51)}}),
 inv:()=>({title:'Инверсия Maxonic',goal:'Параметр 09 SdIr: FALL → rISE. Последовательность восстановлена по видео.',steps:[
  ['Разрешите ход: клапан сменит положение.',()=>E().safe],
  ['Удерживайте A/M 3 с — P1 CONF.',()=>E().mode&&E().mode!=='run'||C().dir==='rISE','M'],
  ['A/M — P2 CONF.',()=>E().g===2||C().dir==='rISE','M'],
  ['▲ — параметр 09 SdIr.',()=>['par','edit'].includes(E().mode)||C().dir==='rISE','U'],
  ['A/M — значение мигает.',()=>E().mode==='edit'||E().keep||C().dir==='rISE','M'],
  ['▲ — rISE, A/M — принять.',()=>E().keep==='rISE'||C().dir==='rISE'],
  ['Удерживайте A/M 3 с — сохранить и выйти.',()=>C().dir==='rISE'&&E().mode==='run','M']],
  check:{text:'Подайте 4 мА. Клапан должен открыться не меньше чем на 98 %.',ok:travel(4,.98,1)}})
};
const lessons={asd:A,ts800:T,samson:S,maxonic:M};

// ── Состояние ──
let src=null,L=null,i=0,t0=0,job='free',done=false,msg='',wired=false,view='ops',sig='';
function read(){try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?a:[]}catch{return []}}
function write(a){try{localStorage.setItem(KEY,JSON.stringify(a.slice(0,300)))}catch{}}
function bind(o){src=o;wire();renderJournal()}
function start(j){
 job=j;const f=src&&lessons[src.dev]?.[j];L=f?f():null;i=0;t0=Date.now();done=false;msg='';sig='';render();
}
function safe(fn){try{return fn()}catch{return false}}
function update(){
 if(!L||done)return;
 let moved=false;
 while(i<L.steps.length&&safe(L.steps[i][1])){i++;moved=true}
 if(moved){msg='';render()}else hint();
}
function confirm(){
 if(!L||done)return;
 if(i<L.steps.length){msg='Сначала выполните все шаги.';render();return}
 const ask=el('tAsk'),ans=L.check.ask?ask.value:'';
 if(L.check.ask&&!ans){msg='Выберите ответ.';render();return}
 const r=safe(()=>L.check.ok(ans));
 if(r!==true){msg='× '+(typeof r==='string'?r:'Проверка не пройдена.');const h=P()?.H||asdH();if(h)h.errors++;render();return}
 done=true;msg='';
 const e={at:new Date().toISOString(),dev:src.name,op:L.title,err:src.errors(),sec:Math.round((Date.now()-t0)/1000),steps:L.steps.length,proof:L.check.ask?L.check.ask[0]+' — '+ans:io()};
 const a=read();a.unshift(e);write(a);try{localStorage.setItem('cis.passed.'+src.dev,'1')}catch{}renderJournal();render();
}
// ── Отрисовка учебника ──
function render(){
 const box=el('tutor');if(!box)return;
 if(!L){
  el('tTitle').textContent='Учебник';el('tProg').textContent='';
  el('tGoal').textContent=job==='free'?'Выберите задание в списке над панелью. Учебник покажет шаги, проверку результата и запишет операцию в журнал.':'Для этого задания учебник не подготовлен.';
  el('tSteps').replaceChildren();el('tCheck').hidden=true;el('tDone').hidden=true;hint();return;
 }
 el('tTitle').textContent=L.title;el('tProg').textContent=done?'✓ в журнале':Math.min(i,L.steps.length)+' / '+L.steps.length;
 el('tGoal').textContent=L.goal;
 el('tSteps').replaceChildren(...L.steps.map((st,j)=>{const li=document.createElement('li');li.textContent=st[0];li.className=j<i?'ok':j===i?'now':'';if(j===i)li.setAttribute('aria-current','step');return li}));
 const ready=i>=L.steps.length;
 el('tCheck').hidden=!ready||done;
 if(ready&&!done){
  el('tCheckText').textContent='Проверка. '+L.check.text;
  const ask=el('tAsk');ask.hidden=!L.check.ask;
  if(L.check.ask&&ask.dataset.q!==L.title){ask.dataset.q=L.title;ask.replaceChildren(...['',...L.check.ask.slice(1)].map((v,j)=>{const o=document.createElement('option');o.value=v;o.textContent=j?v:L.check.ask[0];return o}))}
 }
 el('tMsg').textContent=msg;el('tMsg').hidden=!msg;
 el('tDone').hidden=!done;
 if(done)el('tDone').textContent='✓ Операция подтверждена и записана в журнал. '+(L.done||'');
 hint();
}
function hint(){
 const tips=(P()?.H||asdH()||{}).tips!==false,k=L&&!done&&L.steps[i]?.[2]||'';
 const s2=k+'|'+tips;if(s2===sig)return;sig=s2;
 for(const b of document.querySelectorAll('#hmi [data-key]'))b.classList.toggle('cue',tips&&!!k&&b.dataset.key===k);
}
// ── Журнал ──
const pad=v=>String(v).padStart(2,'0');
function when(iso){const d=new Date(iso);return pad(d.getDate())+'.'+pad(d.getMonth()+1)+'.'+d.getFullYear()+' '+pad(d.getHours())+':'+pad(d.getMinutes())}
function dur(sec){return sec<60?sec+' с':Math.floor(sec/60)+' мин '+pad(sec%60)+' с'}
function renderJournal(){
 const ol=el('ops');if(!ol)return;
 const all=read(),f=el('jDev').value,list=f?all.filter(e=>e.dev===f):all;
 const devs=[...new Set(all.map(e=>e.dev))];
 if(el('jDev').dataset.k!==devs.join('|')){el('jDev').dataset.k=devs.join('|');const keep=f;el('jDev').replaceChildren(new Option('Все приборы',''),...devs.map(d=>new Option(d,d)));el('jDev').value=devs.includes(keep)?keep:''}
 el('jCount').textContent=list.length?'Записей: '+list.length:'';
 ol.replaceChildren(...(list.length?list.map(e=>{
  const li=document.createElement('li'),b=document.createElement('b'),sp=document.createElement('span'),sm=document.createElement('small');
  b.textContent='✓ '+e.op;sp.textContent=e.dev+' · '+when(e.at);
  sm.textContent='ошибок '+e.err+' · '+dur(e.sec)+' · шагов '+e.steps+' · '+e.proof;
  li.append(b,sp,sm);return li;
 }):[Object.assign(document.createElement('li'),{className:'empty',textContent:'Пока пусто. Выполните задание и подтвердите проверку.'})]));
}
function tab(v){view=v;press(el('jOps'),v==='ops');press(el('jKeys'),v==='keys');el('jOpsBox').hidden=v!=='ops';el('log').hidden=v!=='keys'}
function full(on){
 const j=el('journal');j.classList.toggle('open',on);document.body.classList.toggle('journalOpen',on);
 el('jFull').textContent=on?'✕':'⛶';el('jFull').setAttribute('aria-label',on?'Свернуть журнал':'Журнал на весь экран');press(el('jFull'),on);
 for(const n of document.querySelectorAll('header,nav,#scene,aside>section:not(#journal)'))n.inert=on;
 el('jFull').focus({preventScroll:true});
}
function csv(){
 const rows=read().map(e=>[when(e.at),e.dev,e.op,e.err,e.sec,e.proof].map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';'));
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeffДата;Прибор;Операция;Ошибок;Время, с;Проверка\n'+rows.join('\n')],{type:'text/csv'}));a.download='journal.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
let armed=0;
function wire(){
 if(wired||!el('tutor'))return;wired=true;
 el('tConfirm').onclick=confirm;
 el('jOps').onclick=()=>tab('ops');el('jKeys').onclick=()=>tab('keys');
 el('jFull').onclick=()=>full(!el('journal').classList.contains('open'));
 el('jDev').onchange=renderJournal;el('jCsv').onclick=csv;
 el('jClear').onclick=()=>{
  if(Date.now()-armed<3000){write([]);renderJournal();el('jClear').textContent='Очистить';armed=0;return}
  armed=Date.now();el('jClear').textContent='Удалить всё?';setTimeout(()=>{if(Date.now()-armed>=2900)el('jClear').textContent='Очистить'},3000);
 };
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&el('journal').classList.contains('open')){e.stopPropagation();full(false)}},true);
 addEventListener('storage',e=>{if(e.key===KEY)renderJournal()});
 tab('ops');
}
const api={bind,start,update,confirm,read,lessons,state:()=>({job,i,done,total:L?.steps.length||0,title:L?.title||''})};
if(typeof module==='object'&&module.exports)module.exports=api;
root.Tutor=api;
})(globalThis);
