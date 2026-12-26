// Учебник по операциям позиционеров и журнал выполненных операций.
// Шаг засчитывается, когда состояние панели совпало с его условием. Шаги идут строго по порядку.
// У TS800, SAMSON и Maxonic (live) текущий шаг каждый раз выводится из состояния прибора: ушёл из меню — шаг открывается снова.
// Третье поле шага у них — функция: следующая кнопка {k, code, n, t, back} из любого экрана. back — вернуть на путь.
// В конце обучаемый сам выполняет проверку и нажимает «Подтвердить». Только тогда операция попадает в журнал.
// Свои операции: запись нажатий на панели → название → пункт в списке заданий и урок по записанным шагам.
(function(root){
'use strict';
const KEY='cis.journal',near=(a,b,t)=>Math.abs(a-b)<=t,el=id=>document.getElementById(id);
const P=()=>root.Positioners?.active,E=()=>P()?.H||{},C=()=>P()?.cfg||{};
const asdH=()=>typeof H!=='undefined'?H:null;
const at=n=>(asdH()?.stack||[]).some(z=>z.name===n);
const io=()=>'вход '+fmt(s.cmd,2)+' мА, ход '+fmt(s.x*100,1)+' %';
const fmt=(v,d)=>(+v).toFixed(d).replace('.',',');
function travel(mA,lo,hi,msg){
 return ()=>{if(!near(s.cmd,mA,.05))return 'Подайте '+mA+' мА ползунком или кнопками − и +.';if(s.x<lo||s.x>hi)return msg||'Ход ещё не установился. Дождитесь и подтвердите снова.';return true};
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
  check:{text:'Откройте раздел «Показания»: строка состояния над ходом штока.',ask:['Какой адрес теперь показан?','HART 05','HART 00','HART 63'],ok:a=>a!=='HART 00'?'Посмотрите строку состояния ещё раз.':config.HARTADD===0||'Адрес не записан.'}}),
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
const nav=(...a)=>P().nav(...a),home=()=>P().home(),mode=()=>E().mode;
const SAFE=done=>['Разрешите ход.',()=>E().safe||done(),()=>({t:'Нажмите «Разрешить ход».'})];
const feed=(mA,done,tol=.05)=>['Подайте '+mA+' мА.',()=>near(s.cmd,mA,tol)||done(),()=>({t:'Подайте '+mA+' мА ползунком или кнопками − и +.'})];
// Прочитанный экран остаётся засчитанным и после выхода из него.
const seen=(k,on)=>()=>E()['see'+k]||on()&&(E()['see'+k]=true);
const under=name=>E().stack?.some(z=>z.name===name)&&!['run','cal','pst'].includes(mode());
const T={
 cal:()=>{
  const ok=()=>E().cals>0&&E().calKind==='Q',on=()=>mode()==='cal'&&E().kind==='Q',stop=()=>mode()==='cal'&&!on()?{k:'X',back:true,t:'Запущена другая калибровка. ESC — отменить.'}:null;
  return {title:'Быстрая автокалибровка TS800',goal:'РЭ, п. 6.3: 18 мА и удержание UP 3 с. Шаги STEP1–7.',live:true,steps:[
  SAFE(()=>ok()||on()),feed(18,()=>ok()||on(),.3),
  ['Удерживайте UP 3 с.',()=>ok()||on(),()=>stop()||home()||{k:'U',code:'LU',t:'Удерживайте UP 3 с.'}],
  ['Дождитесь STEP1…STEP7 и возврата в MAIN.',()=>ok()&&mode()==='run',()=>on()?null:stop()||home()]],
  check:{text:'Подайте 12 мА. Ход должен быть 50 ± 1 %.',ok:travel(12,.49,.51)}}},
 run1:()=>{
  const ok=()=>E().cals>0&&E().calKind==='RN1',on=()=>mode()==='cal'&&E().kind==='RN1',go=()=>mode()==='cal'?{k:'X',back:true,t:'Запущена другая калибровка. ESC — отменить.'}:nav(['TUNNING','AUTO RN1']);
  return {title:'Автокалибровка AUTO RN1',goal:'РЭ, п. 6.7.1: меню TUNNING, одинаковый PID на открытие и закрытие.',live:true,steps:[
  SAFE(()=>ok()||on()),
  ['Удерживайте ENTER 3 с — меню параметров.',()=>ok()||on()||E().stack?.length>0&&mode()!=='cal',go],
  ['Откройте TUNNING.',()=>ok()||on()||under('TUNNING'),go],
  ['AUTO RN1 → ENTER.',()=>ok()||on(),go],
  ['Дождитесь STEP7 и возврата в меню.',()=>ok()&&mode()!=='cal',()=>null],
  ['ESC до MAIN.',()=>mode()==='run',home]],
  check:{text:'Подайте 12 мА. Ход должен быть 50 ± 1 %.',ok:travel(12,.49,.51)}}},
 inv:()=>{
  const ok=()=>C().ACT==='REVE',go=()=>nav(['DEVICE P','ACT'],'REVE');
  return {title:'Инверсия TS800: ACT REVE',goal:'РЭ, п. 6.7.3: DEVICE P › ACT. После записи при 4 мА клапан откроется.',live:true,allow:['ACT'],steps:[
  SAFE(ok),
  ['Удерживайте ENTER 3 с.',()=>ok()||E().stack?.length>0,go],
  ['Откройте DEVICE P.',()=>ok()||under('DEVICE P'),go],
  ['ACT NORM → ENTER.',()=>ok()||mode()==='edit'&&E().field==='ACT',go],
  ['UP или DOWN → ACT REVE, ENTER.',()=>ok()&&mode()!=='edit',go],
  ['ESC до MAIN.',()=>mode()==='run',home]],
  check:{text:'Подайте 4 мА. Клапан должен открыться не меньше чем на 98 %.',ok:travel(4,.98,1)}}},
 stroke:()=>{
  const z=()=>C().vz<.003,e=()=>C().ve>.997;
  return {title:'Ноль и конец хода вручную',goal:'После перемонтажа ход смещён: при 20 мА шток не доходит до упора, промежуточные точки сбиты. Ориентир — показание «Ход» у панели. При 4 мА FORCE CL 0,3 % сам закрывает клапан.',live:true,allow:['vz','ve'],steps:[
  SAFE(()=>z()&&e()),feed(4,z),
  ['Удерживайте ENTER 3 с, откройте TUNNING.',()=>z()||under('TUNNING'),()=>P().edge(1)],
  ['VAL ZERO → ENTER.',()=>z()||mode()==='vz',()=>P().edge(1)],
  ['DOWN, пока «Ход» не станет 0 %, ENTER.',z,()=>P().edge(1)],
  feed(20,e),
  ['VAL END → ENTER.',()=>e()||mode()==='ve',()=>P().edge(0)],
  ['UP, пока «Ход» не станет 100 %, ENTER.',e,()=>P().edge(0)],
  ['ESC до MAIN.',()=>mode()==='run',home]],
  check:{text:'Подайте 8 мА. Ход должен быть 25 ± 0,8 %.',ok:travel(8,.242,.258)}}},
 pst:()=>{
  const ok=()=>C().PST==='SUCS'&&mode()!=='pst',on=()=>mode()==='pst',go=()=>nav(['DIAGNOST','PST RUN']);
  return {title:'Тест частичного хода PST',goal:'РЭ, п. 6.7.5: исходное 0P 100 %, цели 90 % и 80 %. Клапан должен стоять в 0P ±1 %.',live:true,steps:[
  SAFE(()=>ok()||on()),
  ['Подайте 20 мА и дождитесь 100 %.',()=>near(s.cmd,20,.05)&&s.x>.99||on()||ok(),()=>({t:near(s.cmd,20,.05)?'Клапан открывается. Дождитесь 100 %.':'Подайте 20 мА ползунком или кнопками − и +.'})],
  ['Удерживайте ENTER 3 с, откройте DIAGNOST.',()=>on()||ok()||under('DIAGNOST'),go],
  ['PST RUN → ENTER.',()=>on()||ok(),go],
  ['Дождитесь окончания теста.',ok,()=>null],
  ['PST SUCS → ENTER — результат.',seen('Pst',()=>ok()&&mode()==='info'&&E().field==='PST REDy'),()=>nav(['DIAGNOST','PST REDy'])]],
  check:{text:'Прочитайте результат на экране.',ask:['Что показал прибор?','PST SUCS','PST TOUT','PST FIXD','PST EMRG'],ok:a=>a!=='PST '+C().PST?'Ответ не совпал с экраном.':C().PST==='SUCS'||'Тест не пройден. Устраните причину и повторите.'}}},
 hart:()=>{
  const see=seen('Poll',()=>mode()==='info'&&E().field==='POLL ADD'),go=()=>nav(['INFOMATN','POLL ADD']);
  return {title:'Адрес HART TS800',goal:'По карте контура нужен адрес 00. В РЭ (п. 6.7.4) POLL ADD — только просмотр: проверьте адрес с кнопок, записывайте с HART-мастера.',live:true,steps:[
  ['Удерживайте ENTER 3 с.',()=>see()||E().stack?.length>0,go],
  ['Откройте INFOMATN.',()=>see()||under('INFOMATN'),go],
  ['POLL ADD → ENTER.',see,go]],
  check:{text:'Прочитайте адрес на экране.',ask:['Какой адрес опроса показал прибор?','00','05','15','63'],ok:a=>a===String(C().POLL).padStart(2,'0')||'Ответ не совпал с экраном.'},
  done:'Адрес 05 не совпадает с картой. Запишите 00 с HART-мастера или РСУ.'}}
};
// ── SAMSON 3730-3 ──
const sCode=()=>String(P()?.codeNo?.()??''),still=()=>mode()==='run'&&!E().edit,to=(n,v)=>P().path(n,v);
const S={
 init:()=>{
  const ok=()=>C().init&&C().c7==='↗↗'&&mode()==='run',on=()=>mode()==='init',ready=()=>ok()||on();
  return {title:'Инициализация MAX',goal:'Привод одинарного действия, пружина закрывает. Метод MAX — от ЗАКР до противоположного упора.',live:true,allow:['sw','c0','c6','c7'],steps:[
  SAFE(ready),
  ['Переключатель → AIR TO OPEN.',()=>C().sw==='AIR TO OPEN'||on(),()=>({k:'S',t:'Сдвиньте переключатель в AIR TO OPEN.'})],
  ['Поверните ручку до кода 6, проверьте MAX.',()=>ready()||sCode()==='6'&&C().c6==='MAX'&&C().c0!=='SAFE'&&!E().edit,()=>mode()==='stop'?{t:'STOP. Дождитесь перехода в SAFE.'}:C().c0==='SAFE'?to(0,'MAN'):C().c6!=='MAX'||E().edit?to(6,'MAX'):P().nav(6)],
  ['Нажмите INIT.',ready,()=>({k:'I',t:'Нажмите INIT.'})],
  ['Дождитесь окончания: код 0 = AUTO.',()=>ok()&&still()&&C().c0==='AUTO',()=>on()?null:to(0,'AUTO')]],
  check:{text:'Подайте 20 мА. Ход должен быть не меньше 98 %.',ok:travel(20,.98,1,'Клапан не открылся. Проверьте положение переключателя и код 7.')}}},
 hart:()=>{
  const ok=()=>C().c46===0;
  return {title:'Адрес HART → 0',goal:'Код 46 (Polling Address), для связи точка-точка нужен 0. Коды со звёздочкой — после кода 3 = YES.',live:true,allow:['c46'],steps:[
  ['Отключите обмен HART на стенде.',()=>E().offline||ok(),()=>({t:'Нажмите «Отключить HART».'})],
  ['Код 3: нажмите, YES, нажмите.',()=>C().c3==='YES'||ok(),()=>to(3,'YES')],
  ['Поверните до кода 46 и нажмите — код мигает.',()=>ok()||E().edit&&sCode()==='46',()=>to(46,0)],
  ['Поверните до 0 и нажмите.',()=>ok()&&still(),()=>to(46,0)]],
  check:{text:'Посмотрите код 46 на экране.',ask:['Что показывает код 46?','5','0','15'],ok:a=>a!=='0'?'Посмотрите на экран ещё раз.':C().c46===0||'Адрес не записан.'}}},
 inv:()=>{
  const ok=()=>C().c7==='↗↘';
  return {title:'Направление действия, код 7',goal:'↗↗ — ток растёт, клапан открывается. ↗↘ — ток растёт, клапан закрывается.',live:true,allow:['c7'],steps:[
  SAFE(ok),
  ['Код 3: нажмите, YES, нажмите.',()=>C().c3==='YES'||ok(),()=>to(3,'YES')],
  ['Поверните до кода 7 и нажмите.',()=>ok()||E().edit&&sCode()==='7',()=>to(7,'↗↘')],
  ['Выберите ↗↘ и нажмите.',()=>ok()&&still(),()=>to(7,'↗↘')]],
  check:{text:'Подайте 4 мА. Клапан должен открыться не меньше чем на 98 %.',ok:travel(4,.98,1)}}},
 man:()=>{
  const ok=()=>E().man50;
  return {title:'Ручной режим',goal:'Код 0 = MAN, код 1 — ручное задание w в % номинального диапазона.',live:true,allow:['c0'],steps:[
  SAFE(ok),
  ['Код 0: нажмите, MAN, нажмите.',()=>C().c0==='MAN'||ok(),()=>to(0,'MAN')],
  ['Код 1: нажмите, 50.0, нажмите.',()=>near(C().c1,50,.05)&&!E().edit||ok(),()=>to(1,50)],
  ['Дождитесь хода 50 %.',ok,()=>null],
  ['Код 0: AUTO — вернуть управление сигналу.',()=>ok()&&C().c0==='AUTO'&&still(),()=>to(0,'AUTO')]],
  check:{text:'Вспомните ход в ручном режиме.',ask:['Ход при w = 50 %?','0 %','50 %','100 %'],ok:a=>a==='50 %'||'Ответ не совпал с ходом штока.'}}}
};
// ── Maxonic ──
const mx=(...a)=>P().at(...a),eff=n=>P().eff(n);
// Общий хвост настройки: ожидание END и выход кнопкой A/M.
const tail=ok=>[['Дождитесь STEP1…STEP5 и END. На booSt ждите 10 с или нажмите ▼.',ok,()=>['end','err'].includes(mode())?home():null],['A/M — вернуться в рабочий режим.',()=>ok()&&mode()==='run'&&E().sub==='A',home]];
const M={
 cal:()=>{
  const ok=()=>E().cals>0&&E().calKind==='A',on=()=>mode()==='cal'&&E().kind==='A',go=()=>nav('01','StArt');
  return {title:'Калибровка Maxonic',goal:'РЭ, п. 5.4.2: параметр 01 INIA, удержание ▲ 3 с. После перемонтажа ход сбит, калибровка заново находит упоры.',live:true,allow:['vz','ve'],steps:[
  SAFE(()=>ok()||on()),
  ['Удерживайте A/M 3 с — P1 CONFI.',()=>ok()||on()||mode()==='grp'||mx(1),go],
  ['▲ — параметр 01 INIA.',()=>ok()||on()||mx(1,'01'),go],
  ['A/M — INIA мигает.',()=>ok()||on()||mode()==='edit'&&mx(1,'01'),go],
  ['Удерживайте ▲ 3 с: StArt, затем STEP1.',()=>ok()||on(),go],
  ...tail(ok)],
  check:{text:'Подайте 12 мА. Ход должен быть 50 ± 1 %.',ok:travel(12,.49,.51)}}},
 inim:()=>{
  const ok=()=>E().cals>0&&E().calKind==='M'&&C().vz<.004&&C().ve>.996,on=()=>mode()==='cal'&&E().kind==='M'&&E().z0<.004&&E().z1>.996,inn=()=>['zero','span'].includes(mode()),go=()=>mode()==='cal'?{k:'M',back:true,t:'Настройка запущена с неверными пределами. A/M — прервать.'}:nav('02','StArt');
  const edge=z=>()=>mode()!==(z?'zero':'span')?z||mode()!=='zero'?go():null:(z?E().man>0:E().man<1)?{k:z?'D':'U',t:'Держите '+(z?'▼, пока «Ход» не станет 0 %.':'▲, пока «Ход» не станет 100 %.')}:Math.abs(s.x-E().man)>.002?{t:'Клапан идёт. Дождитесь '+(z?0:100)+' %.'}:{k:'M',t:'A/M — принять '+(z?'ZERO.':'SPAN.')};
  const span=()=>mode()==='span'&&E().z0<.004;
  return {title:'Ручная настройка Maxonic',goal:'РЭ, п. 5.4.3: параметр 02 INIM. Ноль и конец хода задают кнопками, затем идут STEP1–STEP5.',live:true,allow:['vz','ve'],steps:[
  SAFE(()=>ok()||on()),
  ['Удерживайте A/M 3 с — P1 CONFI.',()=>ok()||on()||inn()||mode()==='grp'||mx(1),go],
  ['▲ — до параметра 02 INIM.',()=>ok()||on()||inn()||mx(1,'02'),go],
  ['A/M — INIM мигает.',()=>ok()||on()||inn()||mode()==='edit'&&mx(1,'02'),go],
  ['Удерживайте ▲ 3 с: StArt, затем ZERO.',()=>ok()||on()||inn(),go],
  ['▼, пока «Ход» не станет 0 %, A/M.',()=>ok()||on()||span(),()=>mode()==='span'?{k:'M',code:'LM',back:true,t:'Ноль принят не на упоре. Удерживайте A/M 3 с — выйти и начать INIM заново.'}:edge(1)()],
  ['▲, пока «Ход» не станет 100 %, A/M.',()=>ok()||on(),edge(0)],
  ...tail(ok)],
  check:{text:'Подайте 12 мА. Ход должен быть 50 ± 1 %.',ok:travel(12,.49,.51)}}},
 inv:()=>{
  const ok=()=>C().p09==='rISE',set=()=>eff('09')==='rISE',go=()=>nav('09','rISE');
  return {title:'Инверсия Maxonic',goal:'РЭ, 09 SDIR: FALL → rISE. Сейчас FALL: 4 мА — открыт, 20 мА — закрыт. rISE — наоборот.',live:true,allow:['p09'],steps:[
  SAFE(ok),
  ['Удерживайте A/M 3 с — P1 CONFI.',()=>ok()||mode()==='grp'||mx(2),go],
  ['A/M — P2 CONFI.',()=>ok()||mode()==='grp'&&E().g===2||mx(2),go],
  ['▲ — параметр 09 SDIR.',()=>ok()||mx(2,'09'),go],
  ['A/M — SDIR мигает.',()=>ok()||mx(2,'09')&&(mode()==='edit'||set()),go],
  ['▲ — rISE, A/M — принять.',()=>ok()||set()&&mode()==='par',go],
  ['Удерживайте A/M 3 с — сохранить и выйти.',()=>ok()&&mode()==='run'&&E().sub==='A',()=>ok()?home():go()]],
  check:{text:'Подайте 20 мА. Клапан должен открыться не меньше чем на 98 %.',ok:travel(20,.98,1)}}}
};
const lessons={asd:A,ts800:T,samson:S,maxonic:M};

// ── Свои операции ──
// Шаг записи: key (код, физическая кнопка, число нажатий, экран после), safe, hart, mA, wait (экран, до которого ждать).
const OPS='cis.ops';
const skel=t=>String(t??'').replace(/[-+]?\d+(?:[.,]\d+)?/g,'#').replace(/\s+/g,' ').trim();
const panelH=()=>P()?.H||asdH()||{};
function screen(){try{return P()?P().screenText():typeof screenText==='function'?screenText():''}catch{return ''}}
function readOps(){try{const a=JSON.parse(localStorage.getItem(OPS)||'[]');return Array.isArray(a)?a:[]}catch{return []}}
function writeOps(a){try{localStorage.setItem(OPS,JSON.stringify(a.slice(0,100)))}catch{}}
const myOps=()=>src?readOps().filter(o=>o.dev===src.dev):[];
const isOp=j=>String(j).startsWith('u:');
function stepText(st){
 if(st.t==='key')return st.label+(st.n>1?' ×'+st.n:'')+' → «'+st.screen+'»';
 if(st.t==='safe')return st.v?'Разрешите ход.':'Снимите разрешение хода.';
 if(st.t==='hart')return st.v?'Отключите обмен HART.':'Включите обмен HART.';
 if(st.t==='mA')return 'Подайте '+fmt(st.v,2)+' мА.';
 if(st.t==='text')return st.text;
 if(st.t==='wait')return 'Дождитесь экрана «'+st.screen+'».';
 return '';
}
function cond(st){
 const h=panelH();
 if(st.t==='key'||st.t==='text')return !!st.done;
 if(st.t==='safe')return !!h.safe===st.v;
 if(st.t==='hart')return !!h.offline===st.v;
 if(st.t==='mA')return near(s.cmd,st.v,.05);
 if(st.t==='wait')return skel(screen())===st.skel;
 return false;
}
function custom(op){
 if(!op.check){
  const raw=op.steps.map(x=>({...x,done:false}));
  return {title:op.name,custom:true,byHand:true,id:op.id,raw,goal:(op.goal?op.goal+' ':'')+'Добавлена '+when(op.at)+'. Выполните шаг и нажмите «Готово».',
   steps:raw.map(st=>[stepText(st),()=>cond(st),'']),check:{text:'Автоматической проверки нет. Сверьте результат с РЭ и подтвердите.',ok:()=>true,proof:'без автоматической проверки'}};
 }
 const raw=op.steps.map(x=>({...x,c:0,done:false})),c=op.check;
 return {title:op.name,custom:true,id:op.id,raw,
  goal:'Своя операция от '+when(op.at)+'. Повторите шаги по порядку, начиная со свободного режима. Цифры на экране могут отличаться от записи.',
  steps:raw.map(st=>[stepText(st),()=>cond(st),st.t==='key'?st.p:'']),
  check:{text:'Подайте '+fmt(c.mA,2)+' мА. Ход должен быть '+fmt(c.x*100,1)+' ± 2 %.',ok:travel(c.mA,c.x-.02,c.x+.02)}};
}
let rec=null,delArmed=0;
function snap(){const h=panelH();return {safe:!!h.safe,offline:!!h.offline,mA:+(+s.cmd).toFixed(2)}}
function flush(){
 const n=snap(),o=rec.snap;
 if(n.safe!==o.safe)rec.steps.push({t:'safe',v:n.safe});
 if(n.offline!==o.offline)rec.steps.push({t:'hart',v:n.offline});
 if(Math.abs(n.mA-o.mA)>.004)rec.steps.push({t:'mA',v:n.mA});
 rec.snap=n;
}
function waitFor(sc){
 const last=[...rec.steps].reverse().find(x=>x.t==='key'||x.t==='wait');
 if(last&&skel(sc)!==last.skel)rec.steps.push({t:'wait',screen:sc,skel:skel(sc)});
}
// Операция из текста или файла. С тем же названием заменяет прежнюю.
function addOp(x){
 const dev=x.dev||src.dev,name=root.CIOps.DEVICES[dev];
 if(!lessons[dev])return {bad:'Операция для '+name+'. Добавьте её в учебнике этого прибора.'};
 const a=readOps(),same=o=>o.dev===dev&&o.name===x.name,was=a.filter(same);
 const op={id:'u:'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),dev,name:x.name,at:new Date().toISOString(),goal:x.goal,steps:x.recorded?x.steps:x.steps.map(text=>({t:'text',text})),check:x.recorded?x.check:null};
 writeOps([op,...a.filter(o=>!same(o))]);
 if(!readOps().some(o=>o.id===op.id))return {bad:'Браузер не сохранил операцию.'};
 if(was.some(o=>o.id===job))restart(dev===src.dev?op.id:'free');else fill();
 return {ok:(was.length?'Обновлена: «':'Добавлена: «')+op.name+'»'+(dev===src.dev?'':' для '+name)};
}
function shareOp(){
 const o=readOps().find(o=>o.id===L?.id);if(!o)return;
 const op=o.check?{...o,recorded:true}:{...o,steps:o.steps.map(st=>st.text)},r=el('opShare').getBoundingClientRect();
 root.CIActions.menu('«'+o.name+'»',[{t:'Отправить файлом',run:()=>root.CIOps.send(op)},{t:'Скопировать текст',run:()=>root.CIOps.copy(op)}],r.left+r.width/2,r.bottom);
}
function restart(j){
 const E=P();
 if(E?.begin)E.begin(j);
 else if(E){E.start(isOp(j)?'free':j);start(j)}
 else if(typeof startJob==='function')startJob(j);
 else start(j);
}
function recStart(){
 if(!src)return;
 restart('free');
 rec={steps:[],snap:snap(),seen:screen(),naming:false,edit:null};msg='';render();
}
function recStop(){
 if(!rec||rec.naming)return false;
 flush();waitFor(screen());
 if(!rec.steps.some(x=>x.t==='key')){rec=null;msg='Нажатий на панели нет — сохранять нечего.';render();return false}
 rec.check={mA:+(+s.cmd).toFixed(2),x:+cl(s.target??s.x).toFixed(3)};
 rec.naming=true;msg='';render();
 const inp=el('recInput');if(inp){inp.value='';inp.focus?.()}
 return true;
}
function recSave(name){
 if(!rec?.naming)return null;
 name=String(name??el('recInput')?.value??'').trim().slice(0,60);
 if(!name){msg='Введите название операции.';render();return null}
 const a=readOps();
 if(rec.edit){
  const op=a.find(o=>o.id===rec.edit);if(op)op.name=name;writeOps(a);rec=null;
  if(L?.custom&&L.id===op?.id)L.title=name;fill();msg='';render();return op?.id||null;
 }
 const op={id:'u:'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),dev:src.dev,name,at:new Date().toISOString(),steps:rec.steps,check:rec.check};
 a.unshift(op);writeOps(a);rec=null;msg='';restart(op.id);return op.id;
}
function recCancel(){if(!rec)return;rec=null;msg='';render()}
function rename(){
 if(!L?.custom)return;
 rec={naming:true,edit:L.id,steps:[]};render();
 const inp=el('recInput');if(inp){inp.value=L.title;inp.focus?.()}
}
function remove(id){writeOps(readOps().filter(o=>o.id!==id));if(job===id)restart('free');else fill()}
function fill(){
 const sel=el('mission');if(!sel)return;
 sel.querySelector?.('optgroup[data-my]')?.remove();
 const list=myOps();
 if(list.length){
  const g=document.createElement('optgroup');g.label='Мои операции';g.dataset.my='1';
  for(const o of list){const op=document.createElement('option');op.value=o.id;op.textContent=o.name;g.append(op)}
  sel.append(g);
 }
 sel.value=job;
}
// Нажатие на панели после обработки: запись или проверка шага своей операции.
function onKey(code,key,label,want,failed){
 if(rec&&!rec.naming){
  flush();waitFor(rec.seen);
  const sc=screen(),last=rec.steps.at(-1);
  if(last?.t==='key'&&last.k===code){last.n++;last.screen=sc;last.skel=skel(sc)}
  else rec.steps.push({t:'key',k:code,p:key,label,n:1,screen:sc,skel:skel(sc)});
  rec.seen=sc;render();return;
 }
 if(L?.live){strayed(code,label,want,failed);return}
 if(!L?.custom||L.byHand||done)return;
 advance();
 const st=L.raw[i],h=panelH(),bad=t=>{msg='× '+t;h.errors=(h.errors||0)+1;render()};
 if(!st){bad('Все шаги выполнены. Лишнее нажатие: '+label+'.');return}
 if(st.t!=='key'){bad('Сейчас шаг: '+stepText(st)+' Нажатие '+label+' не по записи.');return}
 if(code!==st.k){bad('По записи нужна кнопка '+st.label+', нажата '+label+'. Если экран сбился — «Заново».');return}
 st.c++;
 if(st.c<st.n)return;
 if(skel(screen())===st.skel){st.done=true;msg='';advance();render()}
 else bad('Экран «'+screen()+'» не совпал с записью «'+st.screen+'». Нажмите «Заново».');
}

// Нажатие не по подсказке. Ошибка — только если оно увело с пути; встречное направление листания ошибкой не считается.
function strayed(code,label,want,failed){
 if(done||failed)return;
 const h=panelH(),now=action();
 if(now?.back&&!want?.back){h.errors=(h.errors||0)+1;P().log('× '+now.t);return}
 if(!want?.k||h.message||code===(want.code||want.k))return;
 const pair={U:'D',D:'U',L:'R',R:'L'};
 if(pair[code]!==want.k)h.message='Нажато '+label+'.';
}
// Следующее действие урока из текущего состояния: лишняя настройка, затем шаг. null — ждать или урока нет.
function action(){
 if(rec||done||!L?.live)return null;
 const n=stepNow(),a=safe(()=>P().drift?.(L.allow||[]))||(n<L.steps.length?safe(()=>L.steps[n][2]()):{t:'Шаги выполнены. Осталась проверка.'})||null;
 return a&&(a.back||panelH().tips!==false)?a:null;
}
function stepNow(){let n=0;while(n<L.steps.length&&safe(L.steps[n][1]))n++;return n}
// Шаги закончены и ни одна настройка не изменена лишний раз.
const ready=()=>i>=L.steps.length&&!(L.live&&safe(()=>P().drift?.(L.allow||[])));

// ── Состояние ──
let src=null,L=null,i=0,t0=0,job='free',done=false,msg='',wired=false,sig='',was='';
function read(){try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?a:[]}catch{return []}}
function write(a){try{localStorage.setItem(KEY,JSON.stringify(a.slice(0,300)))}catch{}}
function bind(o){src=o;wire();renderJournal()}
function start(j){
 if(rec)rec=null;
 job=j;const op=isOp(j)?readOps().find(o=>o.id===j):null,f=!op&&src&&lessons[src.dev]?.[j];
 L=op?custom(op):f?f():null;i=0;was='';t0=Date.now();done=false;msg='';sig='';fill();render();
 // Во время урока под рукой ток, разрешение хода и связь.
 if(L)root.CIFrame?.open('ctl');
}
function safe(fn){try{return fn()}catch{return false}}
function advance(){
 if(L?.live){const n=stepNow(),r=n+'|'+(n>=L.steps.length&&!!safe(()=>P().drift?.(L.allow||[]))),moved=r!==was;i=n;was=r;return moved}
 let moved=false;while(L&&i<L.steps.length&&safe(L.steps[i][1])){i++;moved=true}return moved}
function update(){
 if(rec){if(!rec.naming)rec.seen=screen();return}
 if(!L||done)return;
 if(advance()){msg='';render()}else hint();
}
function confirm(){
 if(!L||done)return;
 advance();
 if(!ready()){msg=action()?.back?action().t:'Сначала выполните все шаги.';render();return}
 const ask=el('tAsk'),ans=L.check.ask?ask.value:'';
 if(L.check.ask&&!ans){msg='Выберите ответ.';render();return}
 const r=safe(()=>L.check.ok(ans));
 if(r!==true){msg='× '+(typeof r==='string'?r:'Проверка не пройдена.');const h=P()?.H||asdH();if(h)h.errors++;render();return}
 done=true;msg='';
 const e={at:new Date().toISOString(),dev:src.name,op:L.title,err:src.errors(),sec:Math.round((Date.now()-t0)/1000),steps:L.steps.length,proof:L.check.proof?L.check.proof:L.check.ask?L.check.ask[0]+' — '+ans:io()};
 const a=read();a.unshift(e);write(a);try{localStorage.setItem('cis.passed.'+src.dev,'1')}catch{}renderJournal();render();
}
// ── Отрисовка учебника ──
function recUI(){
 const on=!!rec&&!rec.naming,naming=!!rec?.naming,my=!rec&&!!L?.custom;
 const b=el('recBtn');if(!b)return;
 b.hidden=naming;b.textContent=on?'■ Стоп и назвать':'● Записать операцию';press(b,on);
 el('recAbort').hidden=!on;el('recName').hidden=!naming;el('recRen').hidden=!my;el('recDel').hidden=!my;
 if(el('opAdd')){el('opAdd').hidden=on||naming;el('opShare').hidden=!my;el('tStep').hidden=!(my&&L.byHand&&!done&&i<L.steps.length)}
 if(!my){el('recDel').textContent='Удалить';delArmed=0}
}
function render(){draw();api.onrender?.()}
function draw(){
 const box=el('tutor');if(!box)return;
 recUI();
 if(rec){
  el('tTitle').textContent=rec.edit?'Новое название':'● Запись операции';
  el('tProg').textContent=rec.edit?'':rec.steps.length+' шаг.';
  el('tGoal').textContent=rec.edit?'Название видно в списке заданий и в журнале.':rec.naming?'Введите название. Операция появится в списке заданий в группе «Мои операции».':'Выполните операцию на панели: нажатия, ток, разрешение хода. Шаги записываются сами. Дождитесь результата и нажмите «Стоп».';
  el('tSteps').replaceChildren(...rec.steps.map(st=>{const li=document.createElement('li');li.textContent=stepText(st);li.className='ok';return li}));
  el('tCheck').hidden=true;el('tDone').hidden=true;el('tMsg').textContent=msg;el('tMsg').hidden=!msg;
  for(const b of document.querySelectorAll('#hmi [data-key]'))b.classList.remove('cue');sig='';
  return;
 }
 if(!L){
  el('tTitle').textContent='Свои операции';el('tProg').textContent='';
  el('tGoal').textContent=job==='free'?'':'Для этого задания учебник не подготовлен.';
  el('tSteps').replaceChildren();el('tCheck').hidden=true;el('tDone').hidden=true;hint();return;
 }
 el('tTitle').textContent=L.title;el('tProg').textContent=done?'✓ в журнале':Math.min(i,L.steps.length)+' / '+L.steps.length;
 el('tGoal').textContent=L.goal;
 el('tSteps').replaceChildren(...L.steps.map((st,j)=>{const li=document.createElement('li');li.textContent=st[0];li.className=j<i?'ok':j===i?'now':'';if(j===i)li.setAttribute('aria-current','step');return li}));
 const end=ready();
 el('tCheck').hidden=!end||done;
 if(end&&!done){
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
 if(rec)return;
 const tips=(P()?.H||asdH()||{}).tips!==false,k=L?.live?action()?.k||'':L&&!done&&L.steps[i]?.[2]||'';
 const s2=k+'|'+tips+'|'+!!L?.live;if(s2===sig)return;sig=s2;
 for(const b of document.querySelectorAll('#hmi [data-key]'))b.classList.toggle('cue',(tips||L?.live)&&!!k&&b.dataset.key===k);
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
function tab(v){press(el('jOps'),v==='ops');press(el('jKeys'),v==='keys');el('jOpsBox').hidden=v!=='ops';el('log').hidden=v!=='keys'}
function full(on){
 const j=el('journal');j.classList.toggle('open',on);document.body.classList.toggle('journalOpen',on);
 el('jFull').textContent=on?'✕':'⛶';el('jFull').setAttribute('aria-label',on?'Свернуть журнал':'Журнал на весь экран');press(el('jFull'),on);
 for(const n of document.querySelectorAll('.fApp>:not(:has(#journal)),.fSheet>:not(:has(#journal)),.fPane:has(#journal)>:not(#journal)'))n.inert=on;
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
 if(el('recBtn')){
  el('recBtn').onclick=()=>rec&&!rec.naming?recStop():recStart();
  el('recAbort').onclick=recCancel;el('recCancel').onclick=recCancel;
  el('recSave').onclick=()=>recSave();
  el('recInput').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();recSave()}if(e.key==='Escape')recCancel()};
  el('opAdd').onclick=()=>root.CIOps.open({add:addOp});el('opShare').onclick=shareOp;
  el('tStep').onclick=()=>{const st=L?.raw?.[i];if(st?.t==='text'){st.done=true;advance();msg='';render()}};
  el('recRen').onclick=rename;
  el('recDel').onclick=()=>{
   if(!L?.custom)return;
   if(Date.now()-delArmed<3000){delArmed=0;remove(L.id);return}
   delArmed=Date.now();el('recDel').textContent='Удалить навсегда?';setTimeout(()=>{if(Date.now()-delArmed>=2900&&el('recDel'))el('recDel').textContent='Удалить'},3000);
  };
 }
 el('jClear').onclick=()=>{
  if(Date.now()-armed<3000){write([]);renderJournal();el('jClear').textContent='Очистить';armed=0;return}
  armed=Date.now();el('jClear').textContent='Удалить всё?';setTimeout(()=>{if(Date.now()-armed>=2900)el('jClear').textContent='Очистить'},3000);
 };
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&el('journal').classList.contains('open')){e.stopPropagation();full(false)}},true);
 addEventListener('storage',e=>{if(e.key===KEY)renderJournal()});
 tab('ops');
}
const api={bind,start,update,action,confirm,read,lessons,onKey,recStart,recStop,recSave,recCancel,remove,addOp,ops:myOps,
 state:()=>({job,i,done,total:L?.steps.length||0,title:L?.title||'',rec:rec?{steps:rec.steps.length,naming:rec.naming}:null,msg})};
if(typeof module==='object'&&module.exports)module.exports=api;
root.Tutor=api;
})(globalThis);
