// Учебник по операциям позиционеров и журнал выполненных операций.
// Шаг засчитывается, когда состояние панели совпало с его условием. Шаги идут строго по порядку.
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
const T={
 cal:()=>({title:'Быстрая автокалибровка TS800',goal:'РЭ, п. 6.3: 18 мА и удержание UP 3 с. Шаги STEP1–7.',steps:[
  ['Разрешите ход.',()=>E().safe],
  ['Подайте 18 мА ползунком «Ток петли».',()=>near(s.cmd,18,.3)||E().mode==='cal'||E().cals>0],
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
 stroke:()=>({title:'Ноль и конец хода вручную',goal:'После перемонтажа ход смещён: при 20 мА шток не доходит до упора, промежуточные точки сбиты. Ориентир — показание «Ход» у панели. При 4 мА FORCE CL 0,3 % сам закрывает клапан.',steps:[
  ['Разрешите ход.',()=>E().safe],
  ['Подайте 4 мА.',()=>near(s.cmd,4,.05)||C().vz<.003],
  ['Удерживайте ENTER 3 с, откройте TUNNING.',()=>E().stack?.some(z=>z.name==='TUNNING')],
  ['VAL ZERO → ENTER.',()=>E().mode==='vz'||C().vz<.003,'E'],
  ['DOWN, пока «Ход» не станет 0 %, ENTER.',()=>C().vz<.003],
  ['Подайте 20 мА.',()=>near(s.cmd,20,.05)||C().ve>.997],
  ['VAL END → ENTER.',()=>E().mode==='ve'||C().ve>.997,'E'],
  ['UP, пока «Ход» не станет 100 %, ENTER.',()=>C().ve>.997],
  ['ESC до MAIN.',()=>E().mode==='run','X']],
  check:{text:'Подайте 8 мА. Ход должен быть 25 ± 0,8 %.',ok:travel(8,.242,.258)}}),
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
function onKey(code,key,label){
 if(rec&&!rec.naming){
  flush();waitFor(rec.seen);
  const sc=screen(),last=rec.steps.at(-1);
  if(last?.t==='key'&&last.k===code){last.n++;last.screen=sc;last.skel=skel(sc)}
  else rec.steps.push({t:'key',k:code,p:key,label,n:1,screen:sc,skel:skel(sc)});
  rec.seen=sc;render();return;
 }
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

// ── Состояние ──
let src=null,L=null,i=0,t0=0,job='free',done=false,msg='',wired=false,view='ops',sig='';
function read(){try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(a)?a:[]}catch{return []}}
function write(a){try{localStorage.setItem(KEY,JSON.stringify(a.slice(0,300)))}catch{}}
function bind(o){src=o;wire();renderJournal()}
function start(j){
 if(rec)rec=null;
 job=j;const op=isOp(j)?readOps().find(o=>o.id===j):null,f=!op&&src&&lessons[src.dev]?.[j];
 L=op?custom(op):f?f():null;i=0;t0=Date.now();done=false;msg='';sig='';fill();render();
 // Во время урока под рукой ток, разрешение хода и связь.
 if(L)root.CIFrame?.open('ctl');
}
function safe(fn){try{return fn()}catch{return false}}
function advance(){let moved=false;while(L&&i<L.steps.length&&safe(L.steps[i][1])){i++;moved=true}return moved}
function update(){
 if(rec){if(!rec.naming)rec.seen=screen();return}
 if(!L||done)return;
 if(advance()){msg='';render()}else hint();
}
function confirm(){
 if(!L||done)return;
 if(i<L.steps.length){msg='Сначала выполните все шаги.';render();return}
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
 if(rec)return;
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
const api={bind,start,update,confirm,read,lessons,onKey,recStart,recStop,recSave,recCancel,remove,addOp,ops:myOps,
 state:()=>({job,i,done,total:L?.steps.length||0,title:L?.title||'',rec:rec?{steps:rec.steps.length,naming:rec.naming}:null,msg})};
if(typeof module==='object'&&module.exports)module.exports=api;
root.Tutor=api;
})(globalThis);
