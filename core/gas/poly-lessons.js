// Учебник Polytron 8310. Порядок действий — РЭ Dräger Polytron 8200/8310; страница указана в пояснении шага.
// Шаг: t — текст, u — пояснение, ok(s) — условие. Подсказка для next():
//  path — ключи меню до функции, root — каким входом ('set' по умолчанию, 'cal', 'quick'), fill — что выставить на странице {строка: значение},
//  stay — остаться на странице, key/hold — клавиша в режиме измерения, feed / input / power / fault / wait — стенд, read — закрывает «Дальше».
//  path: [] — вернуться в измерение.
const PolyLessons=(()=>{
 const V=typeof PolyHmi==='object'?PolyHmi:require('./poly-hmi');
 const P=typeof PolyModel==='object'?PolyModel:require('./poly-model');
 const G=typeof Gas==='object'?Gas:require('./model');
 const en=k=>V.STR[k]?.[0]||k,way=(...k)=>k.map(en).join(' → '),q=k=>'«'+en(k)+'»';
 const c=s=>s.channels[0],obs=s=>P.observe(s),mA=s=>obs(s).results[0].current;
 const did=(s,k,f=()=>true)=>s.h.log.some(e=>e.k===k&&f(e));
 const main=s=>s.phase==='run'&&s.h.view==='main';
 const at=(s,id,page)=>s.h.fn?.id===id&&(page==null||s.h.fn.page===page);
 const within=(s,...k)=>k.every(n=>s.h.stack.some(x=>x.node.k===n));
 const PNG='png',PGS='pgs';
 const list=[];let group='';
 const add=(id,title,goal,steps,setup)=>list.push({id,g:group,title,goal,steps,setup});
 const home=(u)=>({t:'Вернитесь в измерение: '+q('back')+' на каждом уровне, затем '+q('toMeas')+'.',u:u||'▲▼ выбирают строку, OK подтверждает.',ok:main,path:[]});
 // Вход с паролем: удержание ▼M и четыре разряда.
 const login=(root='set')=>[
  {t:'Удерживайте ключ у ▼M дольше 3 секунд.',u:'Появится запрос пароля. С. 13.',ok:s=>s.h.view==='pass'||s.h.view==='menu',path:['*'],root},
  {t:'Введите пароль '+(root==='set'?'_ _ _2':'_ _ _1')+'.',u:'OK на '+q('enterPass')+'. Затем OK три раза пропускает пустые разряды, ▲ меняет последний, OK подтверждает.',ok:s=>s.h.view==='menu'&&s.h.root===root,path:['*'],root}];
 const fn=(path,u,root)=>({t:'Откройте '+way(...path)+'.',u,ok:s=>at(s,path.at(-1)),path,root,stay:true});
 // Шаг на странице функции: выставить и подтвердить.
 const put=(t,path,fill,ok,u,more={})=>({t,u,ok,path,fill,...more});
 const say=(t,u,more={})=>({t,u,read:true,...more});
 const gas=(t,input,ok,u)=>({t,u,input,ok});

 // ---------- Основы
 group='Основы';
 add('start','Включение и индикация','Запуск, прогрев, экран измерения и три светодиода.',[
  {t:'Подайте питание.',u:'Прибор сам проверит дисплей: надпись инвертируется, загорятся все светодиоды. С. 13.',ok:s=>s.power,power:true},
  {t:'Дождитесь версии программы и инициализации.',ok:s=>s.phase!=='start',wait:1},
  {t:'Дождитесь конца прогрева.',u:'На экране обратный отсчёт и гаечный ключ: идёт сигнал обслуживания 3,4 мА. На стенде прогрев сокращён до 15 с.',ok:s=>s.phase==='run',wait:3},
  say('Прочитайте экран: концентрация, газ, единицы. Горит зелёный.','%LEL — это % НКПР. На выходе 4 мА.'),
  say('Светодиоды: красный — тревога, жёлтый — неисправность или предупреждение, зелёный — прибор включён.','Одиночные вспышки красного — A1, двойные — A2. С. 12.')],s=>V.power(s,false));
 add('info','Режим информации','Версия, номера и пороги без пароля.',[
  {t:'Удерживайте ключ у ▲ 3 секунды.',u:'Изменить здесь ничего нельзя. С. 12.',ok:s=>s.h.view==='info',key:'U',hold:3},
  {t:'Коснитесь ▼: данные сенсора.',ok:s=>s.h.view==='info'&&s.h.info===1,tap:'D'},
  {t:'Коснитесь ▼ ещё раз: газ, шкала и пороги.',ok:s=>s.h.view==='info'&&s.h.info===2,tap:'D'},
  {t:'Коснитесь OK, чтобы выйти.',u:'Без нажатий прибор выйдет сам через 30 секунд.',ok:main,tap:'E'}]);
 add('quick','Быстрое меню','Состояние прибора без пароля.',[
  {t:'Удерживайте ключ у ▼M 1–2 секунды и уберите.',u:'Дольше 3 секунд откроется запрос пароля. С. 13.',ok:s=>s.h.view==='menu'&&s.h.root==='quick',path:['*'],root:'quick'},
  fn(['modules'],'Галочка — модуль установлен.','quick'),
  put('Вернитесь и откройте '+q('nextCal')+'.',['nextCal'],null,s=>at(s,'nextCal'),'Дата последней калибровки плюс интервал.',{root:'quick',stay:true}),
  home()]);
 add('pass','Меню с паролем','Два пароля: для калибровки и для настроек.',[
  ...login('cal'),
  say('Доступны только Information и Calibration.','Пароль _ _ _1 не открывает настройки.'),
  home(),...login('set'),
  say('Добавился раздел Settings.','Значки: стрелка — возврат, папка — раздел, лист — функция. С. 11.'),home()]);

 // ---------- Газ и тревоги
 group='Газ и тревоги';
 add('alarm','Тревоги A1 и A2','Рост концентрации, вспышки, реле и квитирование.',[
  gas('Задайте 30 % НКПР. Дождитесь A1.',30,s=>c(s).input===30&&s.al[0].on,'Красный мигает одиночными вспышками, реле A1 переключилось. Порог 20.'),
  {t:'Коснитесь OK: квитируйте A1.',u:'Красный горит ровно, реле A1 отпущено. Он погаснет, когда уйдёт причина. С. 12.',ok:s=>s.al[0].acked,key:'E'},
  gas('Задайте 60 % НКПР. Дождитесь A2.',60,s=>c(s).input===60&&s.al[1].on,'Вспышки двойные. Порог 40. Тревога A2 с самоблокировкой.'),
  {t:'Коснитесь OK. A2 не сбросится.',u:'Заводская настройка A2: '+q('ackNo')+'. Квитировать можно только после ухода причины. С. 19, 29.',ok:s=>did(s,'refuse')||s.al[1].on&&did(s,'ack',e=>e.t>s.h.log[0].t),key:'E'},
  gas('Верните 0 % НКПР. Показание упадёт, A2 останется.',0,s=>c(s).input===0&&P.held(s,1),'Самоблокировка держит тревогу без газа.'),
  {t:'Коснитесь OK: сбросьте A2.',ok:s=>!s.al[1].on,key:'E'}]);
 add('over','Выход за шкалу','Что показывают экран и ток выше 100 %.',[
  gas('Задайте 110 % НКПР. Дождитесь стрелок ↑↑↑↑.',110,s=>obs(s).over,'Концентрация выше диапазона сенсора. С. 11.'),
  say('Ток 20,5 мА, у правого края знак превышения.','20–20,5 мА — превышение диапазона, выше 21 мА — неисправность выхода. С. 28.'),
  gas('Верните 0 % НКПР.',0,s=>c(s).input===0&&c(s).pv<20),
  {t:'Коснитесь OK: сбросьте A2.',ok:s=>!s.al[1].on,key:'E'}]);
 const A1=['set','inst','alarm','alarm1'];
 add('setA1','Настройка тревоги A1','Порог, направление, самоблокировка, квитирование, гистерезис.',[
  ...login(),fn(A1,'Число 10 — учебное. Пороги на объекте берут из проекта.'),
  put('Порог: OK, выставьте 10, OK. Затем '+q('next')+'.',A1,{threshold:10},s=>at(s,'alarm1',1)&&s.h.fn.t.set===10,'▲▼ меняют число, удержание — быстрее. С. 18.'),
  put('Выберите '+q('rising')+' и '+q('next')+'.',A1,{rising:true},s=>at(s,'alarm1',2)&&s.h.fn.t.rise,'Рост — тревога при превышении порога.'),
  put('Выберите '+q('nolatch')+' и '+q('next')+'.',A1,{nolatch:true},s=>at(s,'alarm1',3)&&!s.h.fn.t.latch,'Без самоблокировки тревога уходит вместе с газом.'),
  put('Выберите '+q('ackYes')+' и '+q('next')+'.',A1,{ackYes:true},s=>at(s,'alarm1',4)&&s.h.fn.t.ack==='yes'),
  put('Гистерезис 2, затем '+q('next')+'.',A1,{hyst:2},s=>at(s,'alarm1',5)&&s.h.fn.t.hyst===2,'Включение при ≥10, отключение при ≤8. Не даёт реле дребезжать.'),
  put('Проверьте сводку и нажмите '+q('ok')+'.',A1,null,s=>s.cfg.a[0].set===10&&s.cfg.a[0].hyst===2&&!s.h.fn,q('back')+' вышел бы без сохранения.'),
  home(),gas('Проверьте: задайте 15 % НКПР.',15,s=>c(s).input===15&&s.al[0].on),gas('Верните 0 % НКПР.',0,s=>c(s).input===0&&!s.al[0].on)]);
 add('latch','Предварительное квитирование','A1 с самоблокировкой, приём тревоги заранее.',[
  ...login(),fn(A1),
  put('Оставьте порог 20, '+q('next')+' дважды до самоблокировки.',A1,{threshold:20,rising:true},s=>at(s,'alarm1',2),'Каждая страница — один параметр.'),
  put('Выберите '+q('latch')+' и '+q('next')+'.',A1,{latch:true},s=>at(s,'alarm1',3)&&s.h.fn.t.latch),
  put('Выберите '+q('ackPre')+' и '+q('next')+'.',A1,{ackPre:true},s=>at(s,'alarm1',4)&&s.h.fn.t.ack==='pre','Квитируют при газе, сброс — после его ухода. С. 19.'),
  put('Дойдите до сводки и нажмите '+q('ok')+'.',A1,null,s=>s.cfg.a[0].latch&&!s.h.fn),home(),
  gas('Задайте 30 % НКПР. Дождитесь A1.',30,s=>c(s).input===30&&s.al[0].on),
  {t:'Коснитесь OK. Тревога принята, но не сброшена.',ok:s=>s.al[0].pre,key:'E'},
  gas('Верните 0 % НКПР. A1 сбросится сама.',0,s=>c(s).input===0&&!s.al[0].on)]);
 const RL=['set','inst','alarm','relay1'];
 add('relay','Режим реле A1','Под напряжением в норме или по тревоге.',[
  ...login(),fn(RL,'Сейчас реле под напряжением в норме: при потере питания оно тоже переключится. С. 18.'),
  put('Выберите '+q('onAlarm')+'.',RL,{onAlarm:true},s=>!s.cfg.a[0].energ&&!s.h.fn,'Теперь пропадание питания тревогой A1 не станет.'),home(),
  {t:'Снимите питание. Посмотрите на реле под панелью.',u:'A1 в норме, A2 и «Неисправность» переключились.',ok:s=>!s.power,power:false},
  {t:'Подайте питание и дождитесь измерения.',ok:s=>s.power&&s.phase==='run',power:true,wait:3},
  ...login(),
  put('Верните '+q('normal')+'.',RL,{normal:true},s=>s.cfg.a[0].energ&&!s.h.fn,'Это отказоустойчивый режим, заводская настройка.'),home()]);
 const T1=['set','inst','alarm','test1'],T2=['set','inst','alarm','test2'],TF=['set','inst','alarm','testF'];
 add('test','Проверка тревог и реле','Имитация A1, A2 и неисправности без газа.',[
  say('Сначала предупредите операторов и отключите блокировки в контроллере.','Проверка переключает реле и меняет ток на самом деле.'),
  ...login(),put('Откройте '+way(...T1)+' и выберите '+q('on')+'.',T1,{on:true},s=>s.test.a1&&at(s,'test1'),'Одиночные вспышки, реле A1. С. 19.',{stay:true}),
  put('Выйдите строкой '+q('back')+'.',T1,null,main,'Прибор сам вернётся в измерение.'),
  ...login(),put('Так же проверьте '+q('test2')+'.',T2,{on:true},s=>s.test.a2&&at(s,'test2'),'Двойные вспышки, реле A2.',{stay:true}),home(),
  ...login(),put('Проверьте '+q('testF')+'.',TF,{on:true},s=>s.test.fault&&at(s,'testF'),'Жёлтый, реле неисправности, ток 1,2 мА.',{stay:true}),home()]);
 const AO=['set','inst','alarm','alarmOn'];
 add('mute','Отключение тревог','Предупреждение #113 и обратное включение.',[
  ...login(),put('Откройте '+way(...AO)+' и выберите '+q('off')+'.',AO,{off:true},s=>!s.cfg.alarm&&!s.h.fn,'Светодиод и реле перестанут показывать тревогу. С. 18.'),home(),
  gas('Задайте 60 % НКПР. Тревоги нет.',60,s=>c(s).input===60&&c(s).pv>45,'Показание и ток растут, а реле молчат. Горит жёлтый: предупреждение.'),
  gas('Верните 0 % НКПР.',0,s=>c(s).input===0&&c(s).pv<15),
  ...login(),put('Верните '+q('on')+'.',AO,{on:true},s=>s.cfg.alarm&&!s.h.fn),home()]);

 // ---------- Калибровка
 group='Калибровка';
 const drift=s=>G.fault(c(s),'drift'),off={t:'Отключите газ и дождитесь, пока показание упадёт.',ok:s=>s.feed==='air'&&c(s).raw<10,feed:'air',wait:5};
 const zero=[
  {t:'Подайте нулевой газ: кнопка «ПНГ».',u:'Синтетический воздух или азот, 0,5–2,0 л/мин через калибровочный адаптер. С. 14.',ok:s=>s.feed===PNG,feed:PNG},
  put('Нажмите '+q('next')+' и дождитесь устойчивого показания.',['cal','zero'],null,s=>at(s,'zero',1)&&Math.abs(c(s).raw)<.2,'На стенде время ускоряет «+1 мин».',{upto:1,wait:5,root:'cal'}),
  put('Строка '+q('value')+': OK, значение 0, OK.',['cal','zero'],{value:0},s=>did(s,'zero',e=>e.ok&&e.steady&&e.gas===PNG),'Прибор попросит подождать: '+q('wait')+'. С. 15.',{root:'cal',from:1}),
  put('Проверьте значение и нажмите '+q('next')+'.',['cal','zero'],null,s=>!s.h.fn&&did(s,'zero',e=>e.ok),'Показание должно быть около нуля.',{root:'cal'})];
 const span=[
  {t:'Подайте калибровочный газ: кнопка «ПГС 50».',u:'50 % НКПР метана, 0,5–2,0 л/мин.',ok:s=>s.feed===PGS,feed:PGS},
  put('Нажмите '+q('next')+' и дождитесь устойчивого показания.',['cal','span'],null,s=>at(s,'span',1)&&Math.abs(c(s).raw-50)<.2,'',{upto:1,wait:5,root:'cal'}),
  put('Строка '+q('value')+': OK, значение 50, OK.',['cal','span'],{value:50},s=>did(s,'span',e=>e.ok&&e.steady&&e.gas===PGS&&e.v===50),'Введите концентрацию из паспорта баллона. С. 15.',{root:'cal',from:1}),
  {...off,t:'Отключите газ. Дождитесь, пока показание упадёт.',u:'Пока открыта калибровка, тревоги не срабатывают. Выйдете раньше — сработает A2.'},
  put('Нажмите '+q('next')+'.',['cal','span'],null,s=>!s.h.fn&&did(s,'span',e=>e.ok),'',{root:'cal'})];
 add('magnet','Автоустановка нуля ИК-сенсора','Ключ у метки «↓0» на корпусе сенсора.',[
  {t:'Подайте нулевой газ: «ПНГ».',u:'Метан у сенсора собьёт нуль. С. 14.',ok:s=>s.feed===PNG&&c(s).raw<.2,feed:PNG,wait:5},
  {t:'Держите ключ у метки «↓0» не меньше 5 секунд и уберите.',u:'Пока ключ у метки, на экране −10 %LEL.',ok:s=>did(s,'magnet'),key:'Z',hold:5},
  {t:'Подождите 30 секунд. Снова появится −10.',u:'Это подтверждение, что нуль установлен.',ok:s=>did(s,'autozero',e=>e.ok),wait:5},
  {t:'Проверьте: на экране 0.',u:'Не ноль — выполните Zero calibration в меню.',ok:s=>did(s,'autozero')&&!s.h.zero&&Math.abs(c(s).pv)<.2,wait:2},
  {t:'Отключите ПНГ.',ok:s=>s.feed==='air',feed:'air'}],s=>{G.fault(c(s),'drift');c(s).err.gain=1});
 add('zero','Калибровка нуля','Показание не ноль на чистом воздухе.',[
  ...login('cal'),fn(['cal','zero'],'Прибор передаёт сигнал обслуживания и просит нулевой газ.','cal'),...zero,{t:'Отключите ПНГ.',ok:s=>s.feed==='air',feed:'air'},home()],drift);
 add('span','Калибровка чувствительности','Поверочная смесь 50 % НКПР.',[
  say('Нуль калибруют раньше чувствительности.','В этом уроке нуль уже проверен. Обратный порядок даёт ошибку. С. 14.'),
  ...login('cal'),fn(['cal','span'],'Появится просьба подать газ.','cal'),...span,home()],s=>{drift(s);P.zero(s,0)});
 add('both','Полная калибровка','Сначала нуль, затем чувствительность, затем проверка.',[
  ...login('cal'),fn(['cal','zero'],'','cal'),...zero,fn(['cal','span'],'','cal'),...span,home(),
  gas('Проверьте: задайте 15 % НКПР. На экране должно быть 15.',15,s=>c(s).input===15&&Math.abs(c(s).pv-15)<.3),gas('Верните 0 % НКПР.',0,s=>c(s).input===0)],drift);
 const AC=['set','sensor','autoOn'],CA=['cal','auto'];
 add('auto','Автоматическая калибровка','Прибор сам ждёт устойчивого сигнала.',[
  ...login(),put('Откройте '+way(...AC)+' и выберите '+q('on')+'.',AC,{on:true},s=>s.cfg.sens.auto&&!s.h.fn,'Без этого пункта нет в меню Calibration. С. 23.'),
  {t:'Подайте нулевой газ: «ПНГ».',u:'Нужен до запуска: нуль начнётся сразу.',ok:s=>s.feed===PNG,feed:PNG},
  put('Откройте '+way(...CA)+'. Нуль пройдёт сам.',CA,null,s=>at(s,'auto',1),'Дождитесь страницы с концентрацией.',{upto:1}),
  put('Проверьте 50 %LEL и нажмите '+q('next')+'.',CA,{conc:50},s=>at(s,'auto',2)&&s.h.fn.t.v===50,'Без подтверждения 10 минут — выход без калибровки. С. 15.',{upto:2}),
  {t:'Подайте калибровочный газ: «ПГС 50».',ok:s=>s.feed===PGS,feed:PGS},
  put('Дождитесь вопроса '+q('valueOk')+'.',CA,null,s=>at(s,'auto',3),'',{upto:3}),
  off,put('Нажмите '+q('accept')+'.',CA,null,s=>main(s)&&did(s,'span',e=>e.ok&&e.auto),q('repeat')+' повторит калибровку.')],drift);
 add('fail','Ошибка калибровки #055','Калибровка без газа и её исправление.',[
  ...login('cal'),fn(['cal','span'],'','cal'),
  put('Не подавая газ, нажмите '+q('next')+' и подтвердите 50.',['cal','span'],{value:50},s=>did(s,'span',e=>!e.ok),'Так бывает при закрытом баллоне.',{root:'cal'}),
  put('Нажмите '+q('next')+' и вернитесь в измерение.',[],null,main,'Горит жёлтый, на экране чередуются – – – – и X, ток 1,2 мА.'),
  {t:'Коснитесь ▲: откройте список неисправностей.',u:'Заводская функция клавиши — Faults. С. 20, 29.',ok:s=>at(s,'faults'),key:'U'},
  say('Код #055: калибровка чувствительности с ошибкой.','Действие по РЭ: повторить калибровку чувствительности. С. 25.'),home(),
  ...login('cal'),fn(['cal','span'],'','cal'),...span,home()]);
 const IV=['set','sensor','interval'];
 add('interval','Интервал калибровки','Срок до следующей калибровки, 0–720 дней.',[
  ...login(),put('Откройте '+way(...IV)+' и выставьте 180 дней.',IV,{interval:180},s=>s.cfg.sens.interval===180&&!s.h.fn,'Число учебное. OK, удержание ▼, OK, затем Confirm. С. 23.'),
  put('Проверьте дату: '+way('info','sensor','nextCal')+'.',['info','sensor','nextCal'],null,s=>at(s,'nextCal'),'После срока появится предупреждение #167.',{stay:true}),home()]);
 const FK=['set','inst','fkey'];
 add('bump','Функциональная проверка','Bumptest: газ на сенсор без тревоги.',[
  ...login(),put('Откройте '+way(...FK)+' и выберите '+q('bump')+'.',FK,{bump:true},s=>s.cfg.fkey==='bump'&&!s.h.fn,'Функция назначается клавише ▲. С. 19–20.'),home(),
  {t:'Коснитесь ▲. На экране гаечный ключ.',u:'На выходе сигнал обслуживания, тревоги не сработают.',ok:s=>s.bump,key:'U'},
  {t:'Подайте «ПГС 50». Дождитесь отклика.',ok:s=>s.feed===PGS&&c(s).pv>45,feed:PGS,wait:5},
  {t:'Отключите газ. Дождитесь показания ниже 10.',ok:s=>s.feed==='air'&&c(s).pv<10,feed:'air',wait:5},
  {t:'Коснитесь ▲ ещё раз: завершите проверку.',ok:s=>!s.bump,key:'U'}]);

 // ---------- Настройки прибора
 group='Настройки прибора';
 const DT=['set','inst','date'];
 add('date','Дата и время','Без них калибровка недоступна.',[
  {t:'Удерживайте ▼M 1–2 секунды и откройте '+q('warnings')+'.',u:'Жёлтый горит из-за предупреждения.',ok:s=>at(s,'warnings'),path:['warnings'],root:'quick',stay:true},
  say('Код #104: дата и время не установлены.','С. 26.'),home(),
  ...login(),fn(DT),
  put('Строка '+q('dateRow')+': OK, выставьте 15.01.2026.',DT,{dateRow:[15,1,2026]},s=>at(s,'date')&&JSON.stringify(s.h.fn.t.d)==='[15,1,2026]','OK переходит к следующему числу. Дата учебная.',{stay:true}),
  put('Строка '+q('timeRow')+': выставьте 12:30.',DT,{timeRow:[12,30]},s=>at(s,'date')&&JSON.stringify(s.h.fn.t.h)==='[12,30]','',{stay:true}),
  put('Нажмите '+q('ok')+'.',DT,null,s=>s.clock.set&&!s.h.fn,'Только теперь время сохранено.'),home()],s=>{s.clock={base:Date.UTC(2000,0,1),at:s.time,set:false}});
 const LG=['set','inst','lang'];
 add('lang','Язык дисплея','Немецкий и обратно.',[
  ...login(),put('Откройте '+way(...LG)+' и выберите «Deutsch».',LG,{Deutsch:true},s=>s.cfg.lang==='de'&&!s.h.fn,'На стенде два языка: английский и немецкий.'),
  put('Теперь «Sprache» → «English».',LG,{English:true},s=>s.cfg.lang==='en'&&!s.h.fn,'Settings по-немецки — Einstellungen, Faults — Fehler.'),home()]);
 const PC=['set','inst','passwords','passCal'];
 add('passwords','Смена пароля калибровки','Новый пароль и вход с ним.',[
  ...login(),fn(PC),put('Введите _ _ _ 5 в строке '+q('password')+'.',PC,{password:'___5'},s=>at(s,'passCal')&&s.h.fn.t.v==='___5','Пароль учебный. OK — следующий разряд. С. 19.',{stay:true}),
  put('Нажмите '+q('ok')+'.',PC,null,s=>s.cfg.passCal==='___5'&&!s.h.fn,'Запишите новый пароль по правилам объекта.'),home(),
  {t:'Удерживайте ▼M дольше 3 с и войдите с паролем _ _ _5.',ok:s=>s.h.root==='cal'&&s.h.view==='menu',path:['*'],root:'cal'},home()]);
 add('fkey','Клавиша ▲','Какой экран открывает касание.',[
  ...login(),put('Откройте '+way(...FK)+' и выберите '+q('warnings')+'.',FK,{warnings:true},s=>s.cfg.fkey==='warnings'&&!s.h.fn,'Повторный выбор отключает функцию.'),home(),
  {t:'Коснитесь ▲.',ok:s=>at(s,'warnings'),key:'U'},home()]);
 const GS=['set','sensor','gas'];
 add('range','Газ, единицы и шкала','20 мА на 50 %LEL вместо 100.',[
  ...login(),fn(GS),
  put('Газ '+q('Methane')+'.',GS,{Methane:true},s=>at(s,'gas',1),'Выбор сразу открывает единицы. С. 23.',{press:'Methane'}),
  put('Единицы %LEL.',GS,{'%LEL':true},s=>at(s,'gas',2)&&s.h.fn.t.unit==='%LEL','%LEL — международное обозначение % НКПР.',{press:'%LEL'}),
  put('Шкала: выставьте 50 и нажмите '+q('next')+'.',GS,{range:50},s=>at(s,'gas',3)&&s.h.fn.t.range===50,'Это значение, при котором на выходе 20 мА.'),
  put('Проверьте сводку, '+q('ok')+'.',GS,null,s=>s.cfg.sens.range===50&&!s.h.fn,'Ту же шкалу надо задать в контроллере.'),home(),
  gas('Задайте 25 % НКПР. На выходе 12 мА.',25,s=>c(s).input===25&&Math.abs(mA(s)-12)<.05),gas('Верните 0 % НКПР.',0,s=>c(s).input===0)]);
 const DC=['set','inst','display','contrast'],DM=['set','inst','display','dMode'],DS=['set','inst','display','dTest'];
 add('display','Дисплей','Контраст, режим без показаний и проверка.',[
  ...login(),put('Откройте '+way(...DC)+' и выставьте 60 %.',DC,{contrast:60},s=>s.cfg.contrast===60&&!s.h.fn),
  put(q('dMode')+' → '+q('noRead')+'.',DM,{noRead:true},s=>s.cfg.display==='none'&&!s.h.fn,'Показание на экране появится только при тревоге. С. 20.'),
  put(q('dMode')+' → '+q('standard')+'.',DM,{standard:true},s=>s.cfg.display==='std'&&!s.h.fn),
  put(q('dTest')+' → '+q('on')+'.',DS,{on:true},s=>s.test.display&&at(s,'dTest'),'Экран инвертирован, горят все светодиоды.',{stay:true}),home()]);
 const SL=['set','sil'];
 add('sil','Режим SIL','Проверка параметров перед возвратом в измерение.',[
  say('SIL доступен только для некоторых сенсоров.','Сверьте со спецификацией сенсора и Safety Manual. С. 18.'),
  ...login(),put('Откройте '+way(...SL)+' и выберите '+q('on')+'.',SL,{on:true},s=>s.cfg.sil&&!s.h.fn),
  {t:'Выйдите в измерение. Прибор покажет параметры.',ok:s=>at(s,'review'),path:['review']},
  put('Сверьте газ, шкалу и тревоги, '+q('next')+'.',['review'],null,s=>at(s,'review',1),'',{upto:1}),
  put('Сверьте токи, '+q('ok')+'.',['review'],null,main,'На экране измерения появилась надпись SIL.'),
  ...login(),put('Верните '+q('off')+'.',SL,{off:true},s=>!s.cfg.sil&&!s.h.fn,'Урок возвращает исходную настройку.'),home()]);
 const FI=['set','inst','factory'];
 add('factory','Заводские настройки',en('factory')+' и что он меняет.',[
  ...login(),put('Откройте '+way(...FI)+' и нажмите '+q('ok')+'.',FI,null,s=>did(s,'factory'),'Сбросит тревоги, пароли, язык, клавишу ▲, HART, регистратор и токовый выход. Калибровка сенсора не меняется. С. 20.'),
  put('Проверьте порог: '+way(...A1)+'.',A1,null,s=>at(s,'alarm1'),'В начале урока было 10, теперь снова 20.',{stay:true}),home()],s=>{s.cfg.a[0].set=10;s.cfg.fkey='graph';P.sync(s)});

 // ---------- Связь и токовый выход
 group='Токовый выход и HART';
 const AI=['set','comm','analog'],IO=(...k)=>[...AI,...k];
 add('setI','Проверка петли: Set current','4, 12 и 20 мА от прибора.',[
  say('Прибор выдаст заданный ток. Отключите тревоги и блокировки в контроллере.','Приёмник воспримет ток как концентрацию. С. 22.'),
  ...login(),fn(IO('setI')),put('Подтвердите '+q('noAlarms')+'.',IO('setI'),null,s=>at(s,'setI',1),'',{upto:1}),
  put('Введите 12.0 mA, '+q('next')+'.',IO('setI'),{current:12},s=>at(s,'setI',2)&&s.h.fn.t.v===12,'',{upto:2}),
  put('Выберите '+q('iOn')+'. На выходе 12 мА.',IO('setI'),{iOn:true},s=>s.force?.mA===12,'Сверьте с показанием контроллера.',{stay:true}),
  put(q('next')+' снимает ток.',IO('setI'),{iOff:true},s=>at(s,'setI',3)&&!s.force,'',{upto:3}),
  put('Подтвердите '+q('yesAlarms')+'.',IO('setI'),null,s=>!s.h.fn,'Включите тревоги в контроллере.'),home()]);
 add('setC','Проверка концентрацией',en('setC')+' ток по шкале.',[
  ...login(),fn(IO('setC'),'Сначала отключите тревоги в контроллере.'),
  put('Подтвердите и введите 50 %.',IO('setC'),{conc:50},s=>at(s,'setC',2)&&s.h.fn.t.v===50,'50 % шкалы — это 12 мА.',{upto:2}),
  put('Выберите '+q('cOn')+'.',IO('setC'),{cOn:true},s=>s.force?.c===50,'',{stay:true}),
  put('Снимите и подтвердите включение тревог.',IO('setC'),{cOff:true},s=>!s.h.fn&&!s.force),home()]);
 add('offset','Смещение токового выхода','Миллиамперметр в петле показывает не 4 мА.',[
  {t:'Посмотрите на ток под панелью: 3,70 мА вместо 4,00.',u:'Газа нет, на экране 0. Ошибка одинаковая по всей шкале.',read:true},
  ...login(),put('Откройте '+way(...IO('offset'))+'. Выставьте 0.3 mA и '+q('ok')+'.',IO('offset'),{offset:.3},s=>s.cfg.out.offset===.3&&!s.h.fn,'Диапазон от −0,2 до 1,5 мА. С. 22.'),home(),
  {t:'Проверьте: 4,00 мА.',ok:s=>main(s)&&Math.abs(mA(s)-4)<.006,wait:1}],s=>G.fault(c(s),'dac'));
 add('currents','Токи состояний','Неисправность, обслуживание, предупреждение.',[
  ...login(),put(way(...IO('iFault'))+': выставьте 1.0 mA.',IO('iFault'),{iFault:1},s=>s.cfg.out.fault===1&&!s.h.fn,'Заводское 1,2 мА. Приёмник должен отличать его от нуля шкалы. С. 21.'),
  put(q('maintType')+' → '+q('dynamic')+'.',IO('maintType'),{dynamic:true},s=>s.cfg.out.maintType==='dynamic'&&!s.h.fn,'Прямоугольный сигнал 1 Гц между 3 и 5 мА.'),
  put(q('outM')+' → '+q('on')+'. Посмотрите на ток.',IO('outM'),{on:true},s=>s.test.outMaint,'',{stay:true}),
  {...home(),t:'Выйдите строкой '+q('back')+'.'},...login(),
  put('Верните '+q('maintType')+' → '+q('static')+'.',IO('maintType'),{static:true},s=>s.cfg.out.maintType==='static'&&!s.h.fn,'Статический ток 3,4 мА.'),
  put('Верните '+q('iFault')+' 1.2 mA.',IO('iFault'),{iFault:1.2},s=>s.cfg.out.fault===1.2&&!s.h.fn),home()]);
 add('warnI','Предупреждение по току','Импульс 3 мА с интервалами T1 и T2.',[
  ...login(),put(way(...IO('warnOn'))+' → '+q('on')+'.',IO('warnOn'),{on:true},s=>s.cfg.out.warnOn&&!s.h.fn,'С. 21.'),
  put(q('warnT')+': T1 5 s, '+q('next')+'.',IO('warnT'),{T1:5},s=>at(s,'warnT',1)&&s.h.fn.t.a===5,'T1 — сколько передаётся измерение.',{upto:1}),
  put('T2 1 s, '+q('ok')+'.',IO('warnT'),{T2:1},s=>s.cfg.out.t1===5&&s.cfg.out.t2===1&&!s.h.fn,'T2 — длительность сигнала предупреждения.'),
  put('Для примера отключите тревоги: '+way('alarm','alarmOn')+'.',AO,{off:true},s=>!s.cfg.alarm&&!s.h.fn),home(),
  {t:'Дождитесь 3,0 мА на выходе.',ok:s=>main(s)&&Math.abs(mA(s)-3)<.01,wait:.5},
  ...login(),put('Включите тревоги обратно.',AO,{on:true},s=>s.cfg.alarm&&!s.h.fn),home()]);
 const HA=['set','comm','hart','addr'],HT=['set','comm','hart','tag'];
 add('hart','HART: адрес и тег','Многоточечный режим и обозначение прибора.',[
  ...login(),put('Откройте '+way(...HA)+'. Выставьте 1 и '+q('ok')+'.',HA,{address:1},s=>s.cfg.hart.addr===1&&!s.h.fn,'Адреса 1–15 — многоточечный режим. С. 20.'),
  say('Ток стал около 1 мА и больше не зависит от газа.','Показание теперь читают только по HART.'),
  put('Верните адрес 0.',HA,{address:0},s=>s.cfg.hart.addr===0&&!s.h.fn,'Адрес 0 — обычный выход 4–20 мА.'),
  put('Откройте '+way('hart','tag')+' и введите «A1».',HT,{tag:'A1______'},s=>s.cfg.hart.tag==='A1______'&&!s.h.fn,'До 8 букв и цифр. Тег учебный.'),home()]);

 // ---------- Регистратор
 group='Регистратор данных';
 const LO=['set','log','logOn'],LC=(...k)=>['set','log','logCfg',...k];
 add('logger','Запись и график','Включение, период, режим и просмотр.',[
  ...login(),put(way(...LC('logTime'))+' → «10 s».',LC('logTime'),{'10 s':true},s=>s.cfg.logger.sample===10&&!s.h.fn,'Память — около 3000 записей. С. 24.'),
  put(q('logMode')+' → '+q('stack')+'.',LC('logMode'),{stack:true},s=>s.cfg.logger.mode==='stack'&&!s.h.fn,'Стек останавливает запись при заполнении. Roll пишет поверх старых.'),
  put(way('log','logOn')+' → '+q('on')+'.',LO,{on:true},s=>s.cfg.logger.on&&!s.h.fn),home('Нужен донгл регистратора. На стенде он установлен.'),
  gas('Задайте 15 % НКПР и подождите минуту.',15,s=>c(s).input===15&&s.graph.length>5),
  {t:'Подождите минуту.',ok:s=>s.graph.length>10,wait:30},
  gas('Верните 0 % НКПР.',0,s=>c(s).input===0),
  ...login(),fn(['info','log','graph'],'Последние 15 минут. С. 17.'),
  put(way('info','log','logState')+': число записей.',['info','log','logState'],null,s=>at(s,'logState'),'',{stay:true}),
  put('Очистите: '+way('set','log','logClear')+'.',['set','log','logClear'],null,s=>did(s,'logClear'),'Сначала считайте данные программой на ПК.'),home()]);
 const DL=['set','inst','dongle','dLog'];
 add('dongle','Отключение донгла','Как снять донгл без предупреждения #110.',[
  ...login(),put('Откройте '+way(...DL)+' и нажмите '+q('disable')+'.',DL,null,s=>!s.dongle,'Так делают перед извлечением или при отказе донгла. С. 20.',{press:'disable'}),home(),
  {t:'Снимите питание.',u:'Донгл извлекают при снятом питании. С. 10.',ok:s=>!s.power,power:false},
  {t:'Подайте питание и дождитесь измерения.',u:'Установленный донгл снова активен после перезапуска.',ok:s=>s.power&&s.phase==='run',power:true,wait:3}]);

 // ---------- Неисправности
 group='Неисправности и предупреждения';
 add('sensor','Сенсор не распознан: #045','Признаки на экране, ток и поиск кода.',[
  {t:'Нажмите «Нет сенсора».',u:'– – – – и X по очереди, жёлтый, реле неисправности, 1,2 мА.',ok:s=>c(s).fault==='sensor',fault:'sensor'},
  {t:'Коснитесь ▲: код неисправности.',ok:s=>at(s,'faults'),key:'U'},
  say('#045: прибор не видит сенсор. Проверьте подключение.','Работают при снятом питании: крышка, держатель, разъём сенсора. Не помогло — в сервис. С. 25.'),home(),
  {t:'Снимите питание.',ok:s=>!s.power,power:false},{t:'Восстановите подключение: «Исправно».',ok:s=>c(s).fault==='ok',fault:'ok'},
  {t:'Подайте питание и дождитесь измерения.',ok:s=>s.power&&s.phase==='run',power:true,wait:3}]);
 add('loop','Обрыв петли: #010','Прибор работает, контроллер видит 0 мА.',[
  {t:'Нажмите «Обрыв петли».',u:'У приёмника 0 мА.',ok:s=>c(s).fault==='loop',fault:'loop'},
  {t:'Коснитесь ▲: код неисправности.',ok:s=>at(s,'faults'),key:'U'},
  say('#010: кабель 4–20 мА не подключён.','Порядок: снять питание, подсоединить кабель, подать питание. С. 25.'),home(),
  {t:'Снимите питание.',ok:s=>!s.power,power:false},{t:'Подсоедините кабель: «Исправно».',ok:s=>c(s).fault==='ok',fault:'ok'},
  {t:'Подайте питание и дождитесь измерения.',ok:s=>s.power&&s.phase==='run'&&mA(s)>3.7,power:true,wait:3}]);
 add('expired','Истёк интервал: #167','Предупреждение и новая калибровка.',[
  {t:'Удерживайте ▼M 1–2 секунды, откройте '+q('warnings')+'.',ok:s=>at(s,'warnings'),path:['warnings'],root:'quick',stay:true},
  say('#167: истёк межкалибровочный интервал.','Прибор измеряет, но его пора калибровать. С. 26.'),home(),
  ...login('cal'),fn(['cal','zero'],'','cal'),...zero,fn(['cal','span'],'','cal'),...span,home('Дата калибровки обновилась, предупреждение снято.')],s=>{s.calDate=P.now(s)-400*P.DAY});
 const ST=['info','inst','status'];
 add('codes','Коды состояния','Таблица в шестнадцатеричном виде.',[
  ...login(),put('Откройте '+way(...ST)+'.',ST,null,s=>at(s,'status'),'00 во всех полях — кодов нет. С. 17.',{stay:true}),
  say('Ищите значения, отличные от 00.','При обращении в сервис сообщите полный код. На стенде кодировка таблицы условная.'),home()],s=>{s.cfg.alarm=false});

 // ---------- Монтаж: чтение, действия — в 3D кнопкой «Разобрать»
 group='Монтаж и замена';
 add('wiring','Подключение питания и сигнала','Пять клемм и порядок работ.',[
  say('Снимите питание или убедитесь, что зона безопасна.','Реле и сенсор подключают раньше питания. С. 9.'),
  say('Ослабьте стопорный винт и свинтите крышку. Поднимите скобу и выньте держатель с блоком электроники.','Посмотрите в 3D: кнопка «Разобрать».'),
  say('Соедините прибор с защитной землёй.'),
  say('Переверните блок и отсоедините 5-контактный соединитель.'),
  say('Клеммы: 1 — питание +, 2 и 3 — питание −, 4 — 4–20 мА, 5 — PE.','10–30 В постоянного тока. Провод 0,5–2,5 мм², момент 0,5–0,8 Н·м. С. 9, 29.'),
  say('Источник тока: приёмник между клеммами 4 и −. Потребитель: между + и 4.','Автономная работа без контроллера: соедините 3 и 4.'),
  say('Вставьте соединитель и привинтите. Экран кабеля — только у контроллера.'),
  say('Верните держатель. Крышку до упора, не менее 30 Н·м. Затяните стопорный винт.','Неиспользуемые вводы закрыты заглушками, не менее 30 Н·м. С. 29.')]);
 add('relays','Подключение реле','Девять клемм и отказоустойчивость.',[
  say('При снятом питании отсоедините 9-контактный соединитель с тыла блока.','С. 9.'),
  say('Клеммы 1–3: неисправность NO, C, NC. 4–6: A2. 7–9: A1.','Порядок у каждого реле один: NO, C, NC. С. 10.'),
  say('В норме реле под напряжением. Потеря питания даёт тревогу.','Подпись клемм дана для этого состояния.'),
  say('Подключите сигнальное устройство и к реле неисправности.','Контакт: 5 А 230 В AC или 5 А 30 В DC, резистивная нагрузка. С. 28.'),
  say('Вставьте соединитель, привинтите и наденьте защитную крышку.')]);
 add('replace','Замена сенсора','Порядок работ и проверка после замены.',[
  say('Снимите питание или убедитесь, что зона безопасна.','С. 27.'),
  say('Ослабьте стопорный винт, свинтите крышку, выньте держатель за скобу.'),
  say('Отсоедините кабель сенсора и вывинтите сенсор.'),
  say('Проведите провода нового сенсора через резьбовой ввод и ввинтите его.','Не менее 5 витков резьбы и 30 Н·м: от этого зависит взрывозащита.'),
  say('Вставьте разъём сенсора, верните держатель и крышку, затяните стопорный винт.'),
  say('Подайте питание. Проверьте настройки, при необходимости откалибруйте.','Если включён SIL, перед калибровкой его отключают, после — включают.'),
  say('Проверьте работу нового сенсора целевым газом.')]);
 add('board','Замена блока электроники','Что переставить и что проверить.',[
  say('Снимите питание или убедитесь, что зона безопасна.','С. 27.'),
  say('Стопорный винт, крышка, держатель за скобу.'),
  say('Снимите защитные крышки разъёмов. Отсоедините сенсор, питание и реле.'),
  say('Замените блок. Подключите сенсор, питание и реле, привинтите.','Верните защитные крышки разъёмов.'),
  say('Установите держатель, крышку до упора, стопорный винт.'),
  say('Подайте питание. Проверьте конфигурацию и откалибруйте при необходимости.','Новый блок приходит с заводскими настройками: пороги, шкала, токи.')]);

 // ---------- Подсказка: одно следующее действие
 const dir=(x,goal)=>{
  if(x.loop){const n=x.max-x.min+1,up=(goal-x.n+n)%n;return up<=n/2?1:-1}
  return goal>x.n?1:-1;
 };
 function dial(e,val){
  const x=e.segs[e.pos],goal=val==null?x.n:e.sp.kind==='num'?Math.round(val/e.sp.step):e.sp.kind==='text'?e.sp.chars.indexOf(val[e.pos]):val[e.pos];
  if(goal===x.n)return {k:'E'};
  const d=dir(x,goal),hold=(goal-x.n)*d>0?V.reach(x,d,goal):0;return {k:d>0?'U':'D',...(hold?{hold}:{})};
 }
 const move=(i,to)=>to===i?{k:'E'}:{k:to>i?'D':'U'};
 function back(s){
  const h=s.h;if(h.edit)return {k:'E'};
  if(h.view==='info')return {k:'E'};
  if(h.view==='pass')return move(h.pass.i,1);
  if(h.view==='menu')return move(h.stack.at(-1).i,0);
  const rows=V.page(s).rows;if(h.fn.shut>0||!rows.length)return {wait:1};
  const own=h.fn.id==='review'?-1:rows.findIndex(r=>r.icon==='back');
  return move(Math.min(h.fn.i,rows.length-1),own<0?0:own);
 }
 function go(s,step){
  const h=s.h,path=step.path.filter(x=>x!=='*'),root=step.root||'set';
  if(h.view==='main')return path.length||step.path.length?{k:'D',hold:root==='quick'?1.3:3}:{wait:1};
  if(!step.path.length&&!at(s,'review'))return back(s);
  if(h.view==='info')return {k:'E'};
  if(h.view==='pass')return h.edit?dial(h.edit,s.cfg[root==='cal'?'passCal':'passSet']):move(h.pass.i,0);
  if(h.view==='menu'){
   if((h.root==='quick')!==(root==='quick')||root==='set'&&h.root==='cal')return back(s);
   const q=h.stack.at(-1),names=h.stack.slice(1).map(x=>x.node.k);let d=0;while(d<names.length&&names[d]===path[d])d++;
   if(d<names.length)return back(s);
   const list=V.items(s,q.node,h.stack.length-1),to=list.findIndex(x=>x.k===path[d]);
   return to<0?back(s):move(q.i,to);
  }
  const f=h.fn,rows=V.page(s).rows;
  if(f.id!=='review'&&f.id!==path.at(-1))return back(s);
  if(h.edit)return dial(h.edit,step.fill?.[h.edit.row]);
  if(f.shut>0||!rows.length)return {wait:2};
  if(step.upto!=null&&f.page>=step.upto)return {wait:step.wait||1};
  for(const [k,val] of Object.entries(step.fill||{})){
   const i=rows.findIndex(r=>r.k===k),r=rows[i];if(!r)continue;
   if(k===step.press||(r.sp?JSON.stringify(r.raw)!==JSON.stringify(val):!r.on))return move(f.i,i);
  }
  if(step.stay)return {wait:1};
  let i=rows.findIndex(r=>r.k===step.press);if(i<0)i=rows.findIndex(r=>['next','ok','accept'].includes(r.k));
  if(i<0)i=rows.findIndex(r=>r.sp);if(i<0)i=rows.findIndex(r=>r.icon==='back');
  return move(Math.min(f.i,rows.length-1),Math.max(0,i));
 }
 function next(s,step){
  const h=s.h;if(h.key||step.manual)return null;
  if(step.read)return {ack:1};
  if('fault' in step)return {fault:step.fault};
  if('power' in step&&s.power!==step.power)return {power:step.power};
  if(s.phase!=='run')return {wait:step.wait||2};
  if('feed' in step&&s.feed!==step.feed)return {feed:step.feed};
  if('input' in step)return c(s).input!==step.input?{input:step.input}:{wait:5};
  if(h.note)return {wait:1};
  if(step.tap)return {k:step.tap};
  if(step.key)return h.view==='main'?{k:step.key,...(step.hold?{hold:step.hold}:{})}:back(s);
  if(step.path)return go(s,step);
  return {wait:step.wait||1};
 }
 return {list,next};
})();
if(typeof module==='object')module.exports=PolyLessons;
