// Учебник по газоанализаторам. Шаг: t — текст, ok(s) — условие, остальное — подсказка для next().
//  path — путь по меню, val — значение в редакторе, dlg — вопросы, которые надо подтвердить,
//  u — пояснение, sig — сигналы, которые увидит обучаемый, pose — состояние, в котором держать прибор,
//  read — шаг закрывает «Дальше», ask — варианты ответа (id сигналов), верный — pose, hold — секунды под газом.
//  feed / wait / power / meter / pc — действия на стенде. next(s,step) возвращает одно следующее действие.
const GasLessons=(()=>{
 const H=typeof GasHmi==='object'?GasHmi:require('./hmi');
 const G=typeof Gas==='object'?Gas:require('./model');
 const S=typeof GasSignals==='object'?GasSignals:require('./signals');
 const V=typeof PolyLessons==='object'?PolyLessons:require('./poly-lessons');
 const did=(s,k,f=()=>true)=>s.h.log.some(e=>e.k===k&&f(e));
 const res=(s,i=0)=>G.observe(s).results[i];
 const main=s=>s.h.view==='main'&&!s.h.svc;
 const inside=(s,...names)=>names.every(n=>s.h.stack.some(x=>x.name===n));
 const PNG='png',PGS='pgs';
 const home={t:'Выйдите в режим измерения: удерживайте ✓ 2 с на каждом уровне.',ok:main,path:[]};

 // ---------- ДГС ЭРИС-210: работа у прибора, вся информация — от лампы. РЭ v8.6, разд. 13–14, 16.1–16.2
 const FIELD='У прибора · по лампе';
 const count=(s,k)=>s.h.log.filter(e=>e.k===k).length;
 const SEQ='UEUDE';
 function field(add,drift){
  const zero=n=>[
   {t:'Держите ключ у ▼ 2 секунды и уберите.',u:'Прибор должен быть прогрет: для IR 10 минут после включения.',sig:['enter','zero'],ok:s=>s.h.svc?.k==='zero'||did(s,'zero'),enter:'zero'},
   {t:'Подайте ПНГ.',u:'Через калибровочную насадку, 0,5–1,0 л/мин.',sig:['zero'],ok:s=>s.feed===PNG||did(s,'zero'),feed:PNG},
   {t:'Ждите 3 минуты.',u:'Кнопка «+1 мин» ускоряет время.',sig:['zero'],hold:180,ok:s=>s.h.svc?.gasT>=180||did(s,'zero',e=>e.wait>=180),wait:30,svc:'zero',gas:PNG},
   {t:'Коротко поднесите ключ к ▼.',u:'Синий 5 секунд — нуль записан.',sig:['save','zero'],ok:s=>did(s,'zero',e=>e.ok&&e.gas===PNG&&e.wait>=180),key:'D',svc:'zero',gas:PNG},
   {t:'Отключите ПНГ.',sig:['zero'],ok:s=>s.feed==='air',feed:'air'},
   {t:'Коротко поднесите ключ к ✓.',u:'Без ключа прибор выйдет сам через 2 минуты.',sig:['exit','ok'],ok:s=>count(s,'exit')>=n&&!s.h.svc,key:'E',svc:'zero'}];
  const span=n=>[
   {t:'Поднесите ключ по очереди: ▲ ✓ ▲ ▼ ✓.',u:'Каждый раз коротко.',seq:true,sig:['enter','span'],ok:s=>s.h.svc?.k==='span'||did(s,'span'),enter:'span'},
   {t:'Подайте ПГС 50 %.',u:'Через калибровочную насадку, 0,4–0,6 л/мин. Допустимо 25–75 % диапазона.',sig:['span'],ok:s=>s.feed===PGS||did(s,'span'),feed:PGS},
   {t:'Ждите 3 минуты.',u:'Кнопка «+1 мин» ускоряет время.',sig:['span'],hold:180,ok:s=>s.h.svc?.gasT>=180||did(s,'span',e=>e.wait>=180),wait:30,svc:'span',gas:PGS},
   {t:'Коротко поднесите ключ к ▼.',u:'Синий 5 секунд — диапазон записан.',sig:['save','span'],ok:s=>did(s,'span',e=>e.ok&&e.gas===PGS&&e.wait>=180),key:'D',svc:'span',gas:PGS},
   {t:'Отключите ПГС.',sig:['span'],ok:s=>s.feed==='air',feed:'air'},
   {t:'Коротко поднесите ключ к ✓.',u:'Без ключа прибор выйдет сам через 5 минут.',sig:['exit','ok'],ok:s=>count(s,'exit')>=n&&!s.h.svc,key:'E',svc:'span'},
   {t:'Верните влагозащитную насадку.',u:'Красный сразу после выхода — остаток ПГС у сенсора. Дождитесь зелёного.',sig:['ok'],read:true}];
  add('signals','Сигналы прибора','Все сигналы лампы по порядку. Листайте и смотрите на прибор.',S.list.map(x=>({t:x.name,u:x.see+' '+x.mean,pose:x.id,sig:[x.id],read:true})));
  const quiz=[['ok','warm','p1'],['p2','lost','p1'],['lost','over','p2'],['zero','save','span'],['p1','p2','over'],['span','exit','zero'],['over','lost','p2'],['save','zero','warm'],['init','p1','start']];
  add('quiz','Проверьте себя','Прибор даёт сигнал, вы называете режим.',quiz.map((q,n)=>({t:'Что показывает прибор?',pose:q[0],ask:q.map((_,i)=>q[(i+n)%3])})));
  add('start','Включение','От подачи питания до зелёного.',[
   {t:'Снимите питание.',sig:['off'],ok:s=>did(s,'power',e=>!e.on),power:false},
   {t:'Подайте питание. Кольцо загорится красным: это запуск, не тревога.',sig:['start','init'],ok:s=>s.power&&(s.phase==='warm'||did(s,'power',e=>e.on)&&s.phase==='run'),power:true,wait:1},
   {t:'Дождитесь белого «Статус»: идёт прогрев.',sig:['warm'],ok:s=>s.power&&(s.phase==='run'||s.phase==='warm'&&s.phaseT>=G.INIT),wait:1},
   {t:'Дождитесь зелёного: прибор измеряет.',u:'После первого включения калибруют нуль. Красный до калибровки ещё не означает газ.',sig:['ok'],ok:s=>s.power&&s.phase==='run',wait:3}]);
  add('gas','Сработка по газу','Порог 1, порог 2 и выход за диапазон.',[
   {t:'Поставьте ползунок на 15 %. Одна вспышка кольца — порог 1.',sig:['p1'],ok:s=>res(s).alarm===1,input:15},
   {t:'Поднимите до 50 %. Двойная вспышка — порог 2.',sig:['p2'],ok:s=>res(s).alarm===2,input:50},
   {t:'Поднимите до 115 %. Тройная вспышка и жёлтый — выше диапазона.',sig:['over'],ok:s=>res(s).over,input:115},
   {t:'Верните 0 и дождитесь зелёного.',sig:['ok'],ok:s=>s.channels[0].input===0&&!res(s).alarm&&!res(s).over,input:0}]);
  add('mzero','Калибровка нуля ключом','Ключ, ПНГ, 3 минуты.',zero(1),drift);
  add('mspan','Калибровка диапазона ключом','Ключ, ПГС 50 %, 3 минуты. Делают после нуля.',span(1),s=>{drift(s);s.channels[0].cal.zero=3.2});
  add('mfull','Нуль и диапазон подряд','Полная калибровка у прибора.',[...zero(1),...span(2)],drift);
  add('relay','Проверка реле','Питание и ПГС. Оператор подтверждает сигналы на щите.',[
   {t:'Снимите питание. На щите — «Авария».',sig:['off'],ok:s=>did(s,'power',e=>!e.on),power:false},
   {t:'Подайте питание и дождитесь зелёного.',sig:['warm','ok'],ok:s=>s.power&&s.phase==='run',power:true,wait:5},
   {t:'Подайте ПГС 50 %. На щите — «Порог 1» и «Порог 2».',sig:['p2'],ok:s=>{const r=G.observe(s).relays;return r.p1&&r.p2&&s.feed===PGS},feed:PGS,wait:5},
   {t:'Отключите ПГС. Реле вернутся сами.',sig:['ok'],ok:s=>s.feed==='air'&&!G.observe(s).relays.p1,feed:'air',wait:5}]);
  add('faults','Неисправности','Что видно по лампе, а что нет.',[
   {t:'Нажмите «Нет сенсора».',u:'Жёлтый горит ровно, вспыхивает половина кольца. На щите 1,5 мА.',sig:['lost'],ok:s=>res(s).lost,fault:'sensor'},
   {t:'Нажмите «Исправно».',sig:['ok'],ok:s=>s.channels[0].fault==='ok'&&!res(s).lost,fault:'ok'},
   {t:'Нажмите «Обрыв петли».',u:'По лампе обрыв не виден: она зелёная, а на щите 0 мА.',sig:['ok'],ok:s=>s.channels[0].fault==='loop',fault:'loop'},
   {t:'Нажмите «Исправно».',sig:['ok'],ok:s=>s.channels[0].fault==='ok',fault:'ok'}]);
 }

 function lessons(id){
  const atom=id==='atom',dual=id==='advant',led=id==='dgs';
  const SPAN=atom?'50–100 %':'25–75 %';
  const K=dual?['КАЛИБРОВКА','СЕНСОР 1']:['КАЛИБРОВКА'];
  const drift=s=>G.fault(s.channels[0],'drift');
  const open={t:'Удерживайте ключ у ✓ 5 с. Откроется главное меню.',ok:s=>did(s,'menu'),path:['*']};
  const list=[];
  let group='';
  const add=(id,title,goal,steps,setup)=>list.push({id,title,goal,steps,setup,g:group});

  if(led)group=FIELD,field(add,drift);
  // ---------- Общие
  if(!led)add('start','Включение и индикация','Запуск, прогрев и сигналы при росте концентрации.',[
   {t:'Снимите питание.',ok:s=>did(s,'power',e=>!e.on),power:false},
   {t:'Подайте питание. Красные светодиоды загорятся, «Статус» переберёт цвета и станет белым.',ok:s=>did(s,'power',e=>e.on),power:true},
   {t:'Прогрев: «Статус» мигает белым, выход 2 мА. Дождитесь зелёного.',ok:s=>s.power&&s.phase==='run',wait:5},
   {t:'Подайте 15 % НКПР CH₄. «Статус» красный, одиночная вспышка — порог 1.',ok:s=>res(s).alarm===1,input:15},
   {t:'Поднимите до 50 % НКПР. Двойная вспышка — порог 2.',ok:s=>res(s).alarm===2,input:50},
   {t:'Поднимите до 115 %. Тройная вспышка, «Статус» жёлтый, выход '+(atom?23:22)+' мА.',ok:s=>res(s).over,input:115},
   {t:'Верните 0. Дождитесь зелёного «Статус».',ok:s=>s.channels[0].input===0&&!res(s).alarm&&!res(s).over,input:0}]);

  if(!led){
   add('keys','Ключ, график и меню','Все приёмы работы магнитным ключом.',[
    {t:'Поднесите ключ к ▼ и уберите. Откроется график концентрации.',ok:s=>did(s,'graph'),key:'D'},
    {t:'Верните экран измерения: ещё раз ▼ или ✓.',ok:main,path:[]},
    {t:'Поднесите ключ к ▲. Откроется краткая информация.',ok:s=>did(s,'info'),key:'U'},
    {t:'Вернитесь: ▲ или ✓.',ok:main,path:[]},
    open,
    {t:'Откройте «Информация». ▼ и ▲ двигают курсор, ✓ — вход.',ok:s=>inside(s,'ИНФОРМАЦИЯ'),path:['ИНФОРМАЦИЯ','*']},
    {t:'Откройте «Информация о датчике».',ok:s=>inside(s,'ИНФОРМАЦИЯ О ДАТЧИКЕ'),path:['ИНФОРМАЦИЯ','ИНФОРМАЦИЯ О ДАТЧИКЕ','*']},
    home]);

   const off=dual?2.6:3,on=dual?3.4:3;
   add('zero','Калибровка нуля через меню','Прибор показывает лишнее в чистом воздухе. Нужен ПНГ, расход 0,5–1,0 л/мин.',[
    open,
    {t:'Откройте «'+K.at(-1)+(dual?'» в меню «Калибровка':'')+'».',ok:s=>inside(s,...K),path:[...K,'*']},
    {t:'«Калибровка нуля» → ✓. '+(atom?'Пароль 1: ▲ коротко один раз, затем удерживайте ✓ 2 с.':'Пароль 0000: удерживайте ✓ 2 с.'),ok:s=>s.h.ask?.q?.startsWith('zero')||did(s,'zero'),path:[...K,'КАЛИБРОВКА НУЛЯ']},
    {t:'На вопрос о запуске выберите «ДА» и ✓. Выход перейдёт на '+off.toFixed(1).replace('.',',')+' мА.',ok:s=>['zero-gas','zero-wait'].includes(s.h.ask?.q)||did(s,'zero'),path:[...K,'КАЛИБРОВКА НУЛЯ'],dlg:['zero-start']},
    {t:'Подайте ПНГ.',ok:s=>s.feed===PNG||did(s,'zero'),feed:PNG},
    {t:'Выберите «ДАЛЕЕ».',ok:s=>s.h.ask?.q==='zero-wait'||did(s,'zero'),path:[...K,'КАЛИБРОВКА НУЛЯ'],dlg:['zero-start','zero-gas']},
    {t:'Подождите не меньше 30 с, пока показание установится.',ok:s=>s.h.ask?.q==='zero-wait'&&s.h.ask.t>=30||did(s,'zero'),wait:10},
    {t:'Выберите «СОХРАНИТЬ».',ok:s=>did(s,'zero',e=>e.ok&&e.gas===PNG&&e.wait>=30),path:[...K,'КАЛИБРОВКА НУЛЯ'],dlg:['zero-start','zero-gas','zero-wait']},
    {t:'Дождитесь возврата в меню. Отключите ПНГ.',ok:s=>!s.h.note&&!s.h.ask&&s.feed==='air',feed:'air'},home],drift);

   add('span','Калибровка диапазона через меню','После нуля проверяют чувствительность. Нужна ПГС '+SPAN+' диапазона, расход 0,4–0,6 л/мин.',[
    open,
    {t:'Откройте «'+K.at(-1)+(dual?'» в меню «Калибровка':'')+'».',ok:s=>inside(s,...K),path:[...K,'*']},
    {t:'«Калибровка диапазона» → ✓, пароль.',ok:s=>s.h.ask?.q?.startsWith('span')||did(s,'span'),path:[...K,'КАЛИБРОВКА ДИАПАЗОНА']},
    {t:'«ДА» → ✓. Выход перейдёт на '+on.toFixed(1).replace('.',',')+' мА.',ok:s=>/^span-(conc|gas|wait)/.test(s.h.ask?.q)||did(s,'span'),path:[...K,'КАЛИБРОВКА ДИАПАЗОНА'],dlg:['span-start']},
    {t:'Проверьте концентрацию: 50,0. Сверьте с паспортом баллона и выберите «ДАЛЕЕ».',ok:s=>/^span-(gas|wait)/.test(s.h.ask?.q)||did(s,'span'),path:[...K,'КАЛИБРОВКА ДИАПАЗОНА'],dlg:['span-start','span-conc']},
    {t:'Подайте ПГС 50 %.',ok:s=>s.feed===PGS||did(s,'span'),feed:PGS},
    {t:'Выберите «ДАЛЕЕ».',ok:s=>s.h.ask?.q==='span-wait'||did(s,'span'),path:[...K,'КАЛИБРОВКА ДИАПАЗОНА'],dlg:['span-start','span-conc','span-gas']},
    {t:'Подождите не меньше 30 с.',ok:s=>s.h.ask?.q==='span-wait'&&s.h.ask.t>=30||did(s,'span'),wait:10},
    {t:'Выберите «СОХРАНИТЬ». Показание станет равным ПГС.',ok:s=>did(s,'span',e=>e.ok&&e.gas===PGS&&e.wait>=30&&Math.abs(e.conc[0]-e.input[0])<.05),path:[...K,'КАЛИБРОВКА ДИАПАЗОНА'],dlg:['span-start','span-conc','span-gas','span-wait']},
    {t:'Отключите ПГС и дождитесь меню.',ok:s=>!s.h.note&&!s.h.ask&&s.feed==='air',feed:'air'},home],s=>{drift(s);s.channels[0].cal.zero=3.2});

   if(dual)add('both','Нуль двух сенсоров сразу','Общий пункт калибрует оба канала одной подачей ПНГ.',[
    open,{t:'Откройте «Калибровка».',ok:s=>inside(s,'КАЛИБРОВКА'),path:['КАЛИБРОВКА','*']},
    {t:'Нижний пункт «Калибровка нуля» → «ДА».',ok:s=>/^zero-(gas|wait)/.test(s.h.ask?.q)||did(s,'zero'),path:['КАЛИБРОВКА','КАЛИБРОВКА НУЛЯ'],dlg:['zero-start']},
    {t:'Подайте ПНГ.',ok:s=>s.feed===PNG||did(s,'zero'),feed:PNG},
    {t:'«ДАЛЕЕ», 30 с, «СОХРАНИТЬ». На экране оба канала.',ok:s=>did(s,'zero',e=>e.ok&&e.ch.length===2&&e.gas===PNG),path:['КАЛИБРОВКА','КАЛИБРОВКА НУЛЯ'],dlg:['zero-start','zero-gas','zero-wait']},
    {t:'Отключите ПНГ.',ok:s=>!s.h.note&&!s.h.ask&&s.feed==='air',feed:'air'},home],s=>{drift(s);G.fault(s.channels[1],'drift')});

   const T=dual?['НАСТРОЙКА','ИЗМЕРЕНИЯ','СЕНСОР 1']:['НАСТРОЙКА','ИНТЕРФЕЙСЫ','ПОРОГИ'],t1=dual?'НАСТРОЙКА ПОРОГА 1':'ПОРОГ 1',t2=dual?'НАСТРОЙКА ПОРОГА 2':'ПОРОГ 2';
   add('limits','Настройка порогов','Учебные значения: порог 1 — 15, порог 2 — 30 % НКПР. На объекте берут из проекта.',[
    open,
    {t:'Откройте '+T.join(' → ')+' → '+t1+'.',ok:s=>inside(s,t1),path:[...T,t1,'*']},
    {t:'«ПОРОГ» → ✓. ▼ 2 с — следующий разряд, ▲ — изменить цифру. Наберите 015.0, удерживайте ✓ 2 с.',ok:s=>s.channels[0].p1===15,path:[...T,t1,'ПОРОГ'],val:15},
    {t:'Гистерезис: задайте 1.0.',ok:s=>s.channels[0].h1===1,path:[...T,t1,'ГИСТЕРЕЗИС'],val:1},
    {t:'Выйдите и откройте '+t2+'. Задайте 030.0.',ok:s=>s.channels[0].p2===30,path:[...T,t2,'ПОРОГ'],val:30},
    home,
    {t:'Проверьте: подайте 20 %. Должен сработать только порог 1.',ok:s=>main(s)&&res(s).alarm===1&&s.channels[0].pv>19.5,input:20},
    {t:'Подайте 40 %. Сработает порог 2.',ok:s=>res(s).alarm===2,input:40},
    {t:'Верните 0 и дождитесь сброса.',ok:s=>s.channels[0].input===0&&res(s).alarm===0,input:0}]);

   const A=dual?['НАСТРОЙКА','ИНТЕРФЕЙСЫ','АНАЛОГОВЫЙ ВЫХОД','АНАЛОГ.ВЫХОД 1']:['НАСТРОЙКА','ИНТЕРФЕЙСЫ','АНАЛОГОВЫЙ ВЫХОД'];
   const cal=(k,n)=>[
    {t:'«КАЛИБРОВКА т.'+n+' мА» → «ДА». Прибор держит '+n+' мА, «Статус» голубой.',ok:s=>s.h.stack.at(-1)?.trim===k||did(s,k),path:[...A,'КАЛИБРОВКА т.'+n+' мА'],dlg:[k+'-start']},
    {t:'Введите показание мультиметра в строку «ИЗМЕРЕНИЕ».',ok:s=>s.h.stack.at(-1)?.trim===k&&did(s,'save',e=>e.n==='ИЗМЕРЕНИЕ, мА'&&Math.abs(e.v-res(s).current)<.006)||did(s,k),path:[...A,'КАЛИБРОВКА т.'+n+' мА','ИЗМЕРЕНИЕ, мА'],dlg:[k+'-start'],val:s=>+res(s).current.toFixed(2)},
    {t:'«СОХРАНИТЬ». Ток станет ровно '+n+',00 мА.',ok:s=>did(s,k,e=>e.ok)&&!s.h.note,path:[...A,'КАЛИБРОВКА т.'+n+' мА','СОХРАНИТЬ'],dlg:[k+'-start']}];
   add('loop','Калибровка токового выхода','Мультиметр в петле показывает не 4 и 20 мА. Подгоните обе точки.',[
    open,{t:'Откройте '+A.join(' → ')+'.',ok:s=>inside(s,...A),path:[...A,'*']},
    ...cal('i4',4),...cal('i20',20),home],s=>G.fault(s.channels[0],'dac'));

   const Q=dual?['ТЕСТИРОВАНИЕ','ТЕСТ АНАЛОГ.ВЫХОДА','АНАЛОГ.ВЫХОД 1']:['ТЕСТИРОВАНИЕ','ТЕСТ АНАЛОГ.ВЫХОДА'];
   add('aout','Тест аналогового выхода','Прибор задаёт ток, вы сверяете его у приёмника.',[
    open,{t:'Откройте '+Q.join(' → ')+'.',ok:s=>inside(s,...Q),path:[...Q,'*']},
    {t:'«УСТАНОВКА» → 12.00, удерживайте ✓ 2 с. Мультиметр покажет 12 мА.',ok:s=>did(s,'atest',e=>e.v===12),path:[...Q,'УСТАНОВКА, мА'],val:12},
    {t:'Задайте 20.00.',ok:s=>did(s,'atest',e=>e.v===20),path:[...Q,'УСТАНОВКА, мА'],val:20},home]);

   add('disp','Тест дисплея и график','Проверка экрана и интервал записи графика.',[
    open,{t:'ТЕСТИРОВАНИЕ → «ТЕСТ ДИСПЛЕЯ». Дождитесь «Тест завершен».',ok:s=>did(s,'dtest'),path:['ТЕСТИРОВАНИЕ','ТЕСТ ДИСПЛЕЯ']},
    {t:'НАСТРОЙКА → ИНТЕРФЕЙСЫ → ДИСПЛЕЙ → «ГРАФИК.ИНТ.»: 02 с.',ok:s=>s.set.graph===2,path:['НАСТРОЙКА','ИНТЕРФЕЙСЫ','ДИСПЛЕЙ','ГРАФИК.ИНТ., с'],val:2},home,
    {t:'Откройте график: ▼.',ok:s=>s.h.view==='graph',key:'D'}]);

   add('addr',dual?'Адреса HART и RS485':'Адрес HART','Адрес прибора в сети.',[
    open,{t:'НАСТРОЙКА → ИНТЕРФЕЙСЫ → HART → адрес 05.',ok:s=>s.set.hart===5,path:['НАСТРОЙКА','ИНТЕРФЕЙСЫ','HART','HART АДРЕС'],val:5},
    ...(dual?[{t:'RS485 → «СЕТЕВОЙ АДРЕС» 011.',ok:s=>s.set.addr===11,path:['НАСТРОЙКА','ИНТЕРФЕЙСЫ','RS485','СЕТЕВОЙ АДРЕС'],val:11},
     {t:'«СКОРОСТЬ» 19200: ▼ выбирает, ✓ 2 с сохраняет.',ok:s=>s.set.baud==='19200',path:['НАСТРОЙКА','ИНТЕРФЕЙСЫ','RS485','СКОРОСТЬ'],val:'19200'}]:[]),home]);

   add('pass','Пароль доступа','Смена пароля '+(atom?'0001':'0000')+' и проверка входа.',[
    open,{t:'НАСТРОЙКА → ДОСТУП → «ИЗМЕНИТЬ ПАРОЛЬ». Наберите 1234, удерживайте ✓ 2 с.',ok:s=>s.set.pass==='1234',path:['НАСТРОЙКА','ДОСТУП','ИЗМЕНИТЬ ПАРОЛЬ'],val:'1234'},home,
    {t:'Снова войдите в меню.',ok:s=>s.h.view==='menu',path:['*']},
    {t:'Откройте НАСТРОЙКА → ДОСТУП с новым паролем 1234.',ok:s=>inside(s,'ДОСТУП'),path:['НАСТРОЙКА','ДОСТУП','*']},home]);

   const R=dual?'ДАТЧИК':'ВОССТАНОВИТЬ ДАТЧИК';
   add('factory','Заводские настройки','Кто-то сменил пороги и пароль на 2222. Верните заводские значения.',[
    open,{t:'НАСТРОЙКА → ЗАВОД.НАСТРОЙКИ, пароль 2222.',ok:s=>inside(s,'ЗАВОД.НАСТРОЙКИ'),path:['НАСТРОЙКА','ЗАВОД.НАСТРОЙКИ','*']},
    {t:'«'+R+'» → «ДА».',ok:s=>did(s,'factory'),path:['НАСТРОЙКА','ЗАВОД.НАСТРОЙКИ',R],dlg:['factory']},
    {t:'Пороги снова 10 и 20 %, пароль '+(atom?'0001':'0000')+'. Выйдите в измерение.',ok:s=>main(s)&&s.channels[0].p1===10&&s.set.pass===(atom?'0001':'0000'),path:[]}],s=>{s.set.pass='2222';s.channels[0].p1=45;s.channels[0].p2=80});

   if(dual){
    add('relay','Тест реле и СЗО','Переключите реле и оповещатель без подачи газа.',[
     open,{t:'ТЕСТИРОВАНИЕ → ТЕСТ РЕЛЕ. ✓ переключает реле: включите «АВАРИЯ».',ok:s=>s.relayTest?.fault||did(s,'szo'),path:['ТЕСТИРОВАНИЕ','ТЕСТ РЕЛЕ','АВАРИЯ']},
     {t:'Включите «ПОРОГ 1».',ok:s=>s.relayTest?.p1||did(s,'szo'),path:['ТЕСТИРОВАНИЕ','ТЕСТ РЕЛЕ','ПОРОГ 1']},
     {t:'Включите «ПОРОГ 2».',ok:s=>s.relayTest?.p2||did(s,'szo'),path:['ТЕСТИРОВАНИЕ','ТЕСТ РЕЛЕ','ПОРОГ 2']},
     {t:'Выйдите и откройте ТЕСТ СЗО. «НАЛИЧИЕ СЗО» → ДА.',ok:s=>s.set.szo==='ДА',path:['ТЕСТИРОВАНИЕ','ТЕСТ СЗО','НАЛИЧИЕ СЗО'],val:'ДА'},
     {t:'Включите «ПОРОГ 1»: СЗО даст вспышку и сирену.',ok:s=>s.h.szo.p1,path:['ТЕСТИРОВАНИЕ','ТЕСТ СЗО','ПОРОГ 1']},home]);
    add('sensors','Поиск сенсоров','Проверка связи после замены сенсора.',[
     open,{t:'НАСТРОЙКА → СЕНСОРЫ → «ПОИСК».',ok:s=>did(s,'search',e=>e.n===2)&&!s.h.note,path:['НАСТРОЙКА','СЕНСОРЫ','ПОИСК']},
     {t:'«СОХРАНИТЬ».',ok:s=>did(s,'sensors')&&!s.h.note,path:['НАСТРОЙКА','СЕНСОРЫ','СОХРАНИТЬ']},
     {t:'ТЕСТИРОВАНИЕ → ТЕСТ СЕНСОРА 2: все строки «НОРМА».',ok:s=>inside(s,'ТЕСТ СЕНСОРА 2'),path:['ТЕСТИРОВАНИЕ','ТЕСТ СЕНСОРА 2','*']},home]);
   }
  }

  if(atom){
   const e0={t:'Удерживайте ключ у ▼ 2 с и уберите. «Статус» часто мигает зелёным, затем розовым 1 раз в секунду.',ok:s=>s.h.svc?.k==='zero'||did(s,'zero'),enter:'zero'};
   add('mzero','Нуль магнитным ключом','Калибровка без меню. ПНГ подают 3 минуты.',[
    e0,{t:'Подайте ПНГ, 0,5–1,0 л/мин.',ok:s=>s.feed===PNG||did(s,'zero'),feed:PNG},
    {t:'Держите ПНГ 3 минуты. «+1 мин» ускоряет время.',ok:s=>s.h.svc?.gasT>=180||did(s,'zero',e=>e.wait>=180),wait:30,svc:'zero',gas:PNG},
    {t:'Коротко поднесите ключ к ▼. Синий «Статус» 5 с — нуль записан.',ok:s=>did(s,'zero',e=>e.ok&&e.gas===PNG&&e.wait>=180),key:'D',svc:'zero',gas:PNG},
    {t:'Дождитесь розовой одиночной вспышки, поднесите ключ к ✓ — выход.',ok:s=>did(s,'exit')&&!s.h.svc,key:'E',svc:'zero'},
    {t:'Отключите ПНГ.',ok:s=>s.feed==='air',feed:'air'}],drift);
   add('mspan','Диапазон магнитным ключом','ПГС '+SPAN+' диапазона. Прибор считает, что подана концентрация 50 %.',[
    e0,{t:'Коротко ▲: двойная вспышка — калибровка диапазона.',ok:s=>s.h.svc?.k==='span'||did(s,'span'),key:'U'},
    {t:'Подайте ПГС 50 %.',ok:s=>s.feed===PGS||did(s,'span'),feed:PGS},
    {t:'Держите ПГС 3 минуты.',ok:s=>s.h.svc?.gasT>=180||did(s,'span',e=>e.wait>=180),wait:30,svc:'span',gas:PGS},
    {t:'Коротко ▼. Синий «Статус» 5 с — диапазон записан.',ok:s=>did(s,'span',e=>e.ok&&e.gas===PGS&&e.wait>=180),key:'D',svc:'span',gas:PGS},
    {t:'После записи — ключ к ✓, выход.',ok:s=>did(s,'exit')&&!s.h.svc,key:'E',svc:'span'},
    {t:'Проверьте показание: 50 ± 1 %. Отключите ПГС.',ok:s=>s.feed==='air',feed:'air'}],s=>{drift(s);s.channels[0].cal.zero=3.2});
  }

  if(led){
   const link=[{t:'Откройте окно «ПК».',ok:s=>s.pc.on,pc:['open']},
    {t:'Порт — COM15.',ok:s=>s.pc.port==='COM15',pc:['port','COM15']},
    {t:'Адрес Modbus — две последние цифры зав. № ER00000000'+H.PC_ADDR+'.',ok:s=>s.pc.addr===H.PC_ADDR,pc:['addr',H.PC_ADDR]},
    {t:'Нажмите «Старт».',ok:s=>s.pc.stage!=='off',pc:['start']}],box={t:'Нажмите «Калибровка».',ok:s=>s.pc.stage==='cal',pc:['cal']};
   group='С компьютера · RS-485';
   add('pczero','Нуль с ПК','Прибор связан с компьютером через преобразователь RS-485 / USB.',[...link,box,
    {t:'«Калибровка нуля». Выход 2,6 мА.',ok:s=>s.pc.mode==='zero'||did(s,'zero'),pc:['zero']},
    {t:'Подайте ПНГ.',ok:s=>s.feed===PNG||did(s,'zero'),feed:PNG},
    {t:'Дождитесь ровной линии: около 30 с.',ok:s=>s.pc.gasT>=30||did(s,'zero'),wait:10},
    {t:'«Калибровать ноль!» и дождитесь «Калибровка завершена».',ok:s=>did(s,'zero',e=>e.ok&&e.gas===PNG),pc:['go']},
    {t:'Отключите ПНГ.',ok:s=>s.feed==='air',feed:'air'}],drift);
   add('pcspan','Диапазон с ПК','Концентрацию ПГС вводят в программе.',[...link,box,
    {t:'«Калибровка диапазона». Выход 3,4 мА.',ok:s=>s.pc.mode==='span'||did(s,'span'),pc:['span']},
    {t:'Калибровочная концентрация — 50.',ok:s=>s.pc.conc===50,pc:['conc',50]},
    {t:'Подайте ПГС 50 %.',ok:s=>s.feed===PGS||did(s,'span'),feed:PGS},
    {t:'Дождитесь ровной линии.',ok:s=>s.pc.gasT>=30||did(s,'span'),wait:10},
    {t:'«Записать диапазон». Показание должно совпасть с ПГС.',ok:s=>did(s,'span',e=>e.ok&&e.gas===PGS&&Math.abs(e.conc[0]-e.input[0])<.05),pc:['go']},
    {t:'Отключите ПГС.',ok:s=>s.feed==='air',feed:'air'}],s=>{drift(s);s.channels[0].cal.zero=3.2;s.pc.conc=40});
   const trim=(k,n)=>[{t:'«Калибровать '+n+' мА» → «Начать». «Статус» голубой.',ok:s=>s.pc.mode===k||did(s,k),pc:[k]},
    {t:'Введите показание мультиметра.',ok:s=>did(s,k)||s.pc.mode===k&&Math.abs(s.pc.measured-res(s).current)<.006,pc:s=>['measured',+res(s).current.toFixed(2)]},
    {t:'«Записать». Ток станет '+n+',00 мА.',ok:s=>did(s,k,e=>e.ok),pc:['go']}];
   add('loop','Калибровка 4–20 мА с ПК','Мультиметр в петле показывает не 4 и 20 мА.',[...link,box,...trim('i4',4),...trim('i20',20),
    {t:'Проверьте середину: тест 12 мА.',ok:s=>did(s,'atest',e=>e.v===12),pc:['test',12]},
    {t:'Остановите тест: «Отмена».',ok:s=>!s.pc.mode&&did(s,'atest'),pc:['cancel']}],s=>G.fault(s.channels[0],'dac'));
   add('limits','Пороги с ПК','Учебные значения: 15 и 30 % НКПР. На объекте берут из проекта.',[...link,
    {t:'Порог 1 — 15.',ok:s=>s.channels[0].p1===15,pc:['set',{k:'p1',v:15}]},{t:'Порог 2 — 30.',ok:s=>s.channels[0].p2===30,pc:['set',{k:'p2',v:30}]},
    {t:'Подайте 20 %. Сработает только порог 1.',ok:s=>res(s).alarm===1&&s.channels[0].pv>19.5,input:20},
    {t:'Верните 0.',ok:s=>s.channels[0].input===0&&res(s).alarm===0,input:0}]);
  }

  if(!led)add('faults','Поиск неисправности','Чем отличаются отказ сенсора и обрыв петли.',[
   {t:'В списке «Отказ» выберите «Нет связи с сенсором». Выход 1,5 мА, «Статус» жёлтый.',ok:s=>res(s).lost,fault:'sensor'},
   {t:'Верните «Исправно».',ok:s=>s.channels[0].fault==='ok'&&!res(s).lost,fault:'ok'},
   {t:'Выберите «Обрыв петли». Прибор работает, у приёмника 0 мА.',ok:s=>s.channels[0].fault==='loop',fault:'loop'},
   {t:'Верните «Исправно».',ok:s=>s.channels[0].fault==='ok',fault:'ok'}]);
  return list;
 }

 // Сколько касаний последовательности ▲ ✓ ▲ ▼ ✓ уже принято.
 const seqDone=s=>{for(let n=SEQ.length-1;n>0;n--)if(s.h.seq.endsWith(SEQ.slice(0,n)))return n;return 0};
 // ---------- Подсказчик
 const press=(k,hold=0)=>({k,hold});
 function digits(e,want){
  if(e.kind==='pick'){
   if(e.options[e.i]===want)return press('E',e.hold||2);
   return press('D');
  }
  const d=(e.mask.split('.')[1]||'').length,goal=typeof want==='string'?want:want.toFixed(d).padStart(e.mask.length,'0');
  if(e.chars===goal)return e.quick?press('E'):press('E',2);
  if(e.chars[e.pos]!==goal[e.pos]){const up=(+goal[e.pos]-+e.chars[e.pos]+10)%10;return press(up<=5?'U':'D')}
  return press(e.right?'U':'D',2);
 }
 function next(s,step){
  if(s.poly)return V.next(s,step);
  const h=s.h;
  if(h.key||step.manual)return null;
  if(step.read||step.ask)return {ack:1};
  if('fault' in step)return {fault:step.fault};
  if(step.power!=null&&s.power!==step.power)return {power:step.power};
  if('input' in step&&s.channels[0].input!==step.input)return {input:step.input};
  if('feed' in step&&s.feed!==step.feed)return {feed:step.feed};
  if(step.pc){const a=typeof step.pc==='function'?step.pc(s):step.pc;return s.pc.wait>0?{wait:1}:{pc:a}}
  if(!s.power)return {power:true};
  if(s.phase!=='run'||h.note||h.view==='test')return {wait:1};
  if(h.svc?.t>0)return {wait:1};
  // Обучаемый вышел из калибровки раньше времени — возвращаем его в нужный режим.
  const mode=step.enter||step.svc;
  if(mode&&h.svc?.k!==mode&&!(step.key==='E'&&!h.svc)){
   if(h.svc)return mode==='span'&&h.svc.k==='zero'&&!s.led?press('U'):press('E');
   if(h.view!=='main'||h.stack.length)return leave(s);
   return mode==='zero'||!s.led?press('D',2):press(SEQ[seqDone(s)]||'U');
  }
  if(step.enter)return null;
  if(step.gas&&s.feed!==step.gas)return {feed:step.gas};
  if(step.gas===undefined?false:step.key==='D'&&h.svc.gasT<180)return {wait:30};
  if(step.key){
   if(h.sleep)return press('E');
   if(h.svc)return press(step.key);
   if(h.view!=='main'||h.edit||h.ask)return leave(s);
   return press(step.key);
  }
  if(step.path)return go(s,step);
  return {wait:step.wait||1};
 }
 function leave(s){
  const h=s.h;
  if(h.edit)return h.edit.quick?press('E',2):press('E');
  if(h.ask)return press('E',2);
  if(h.view==='menu')return press('E',2);
  return press('E');
 }
 function go(s,step){
  const h=s.h,path=step.path.filter(x=>x!=='*');
  if(h.svc)return press('E');
  if(!step.path.length)return h.view==='main'?{wait:1}:leave(s);
  if(h.view==='main')return press('E',5);
  if(h.view!=='menu')return press('E');
  if(h.edit){
   if(h.edit.pass)return digits(h.edit,s.set.pass);
   const last=path.at(-1);
   if(step.val==null||h.edit.n!==last&&!(last==='ИЗМЕНИТЬ ПАРОЛЬ'))return leave(s);
   return digits(h.edit,typeof step.val==='function'?step.val(s):step.val);
  }
  if(h.ask){
   if(!step.dlg?.includes(h.ask.q))return leave(s);
   if(h.ask.min&&h.ask.t<h.ask.min)return {wait:5};
   return h.ask.i===h.ask.opts.length-1?press('E'):press('D');
  }
  const names=h.stack.slice(1).map(n=>n.name);
  let d=0;while(d<names.length&&names[d]===path[d])d++;
  if(d<names.length)return press('E',2);
  if(d>=path.length)return {wait:1};
  const node=h.stack.at(-1),list=H.items(node),at=list.findLastIndex(x=>x.n===path[d]);
  if(at<0)return press('E',2);
  const n=list.length,down=(at-node.i+n)%n;
  return !down?press('E'):down<=n/2?press('D'):press('U');
 }
 // Текущий урок хранится в s.lesson: {id, i, done}.
 const cache={};
 const base=id=>cache[id]??=(id==='polytron'?V.list:lessons(id)).map(l=>({...l,steps:l.steps.map((x,n)=>x.read||x.ask?{...x,ok:acked(n)}:x)}));
 // Свои операции и убранные уроки: {own:[{id, dev, name, goal, steps:[текст]}], hidden:['прибор.урок']}.
 // Условия для чужого текста неизвестны, поэтому шаг отмечает обучаемый.
 const acked=n=>s=>(s.lesson?.ack||0)>n;
 let book={own:[],hidden:[]},shown={};
 const manual=(t,n)=>({t,manual:true,ok:s=>(s.lesson?.ack||0)>n});
 function use(b){book=b;shown={}}
 const of=id=>shown[id]??=[...book.own.filter(o=>o.dev===id).map(o=>({id:o.id,own:true,title:o.name,goal:o.goal||'Своя операция · шагов: '+o.steps.length,steps:o.steps.map(manual)})),
  ...base(id).filter(l=>!book.hidden.includes(id+'.'+l.id))];
 function mark(s,d){const a=s.lesson;if(!a||a.done)return;a.i=Math.max(0,d<0?a.i-1:a.i);a.ack=d<0?a.i:a.i+1}
 function begin(s,id){
  const L=of(s.id).find(l=>l.id===id);if(!L)return;
  H.power(s,false);H.power(s,true);
  const f=G.init(s.id);
  s.channels.forEach((c,i)=>Object.assign(c,f.channels[i]));
  H.init(s);s.feed='air';s.paused=false;s.slow=false;s.task=0;s.phase='run';s.phaseT=0;s.chosen=0;
  s.posed=null;L.setup?.(s);s.lesson={id,i:0,done:false};
  G.step(s,0);
  return L;
 }
 function step(s){
  const a=s.lesson,L=a&&of(s.id).find(l=>l.id===a.id);
  if(a&&!L)s.lesson=null;
  const at=L&&!a.done&&L.steps[a.i]?.pose;
  if(at)S.pose(s,at);else if(s.posed)S.pose(s,null);
  if(!L||a.done)return;
  if(a.i<L.steps.length&&L.steps[a.i].ok(s))a.i++;
  if(a.i>=L.steps.length)a.done=true;
 }
 return {of,base,use,mark,begin,step,next,seqDone,SEQ};
})();
if(typeof module==='object')module.exports=GasLessons;
