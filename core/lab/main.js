const src='https://powergenex.com/files/',doc=src+'manuals/ASD-standard-parameter-manual-English.pdf',link=(u,t)=>'<a target="_blank" rel="noopener" href="'+u+'">'+t+'</a>';
const about={
 fr:'FR21 и FR31. Для исполнений на фото выбран диапазон 0–8 бар. Сетка 5 мкм, самосброс. Учебная сеть 8 бар. Пропускные коэффициенты 0,7 и 1,15 условны. При постоянном расходе возможна просадка. '+link('https://www.power-genex.fr/en/air-filter-regulator/fr20','FR21')+' · '+link('https://power-genex.fr/filtre-detendeur/fr30','FR31')+'. Внутренние детали — по взрыв-схемам: '+link(src+'manuals/FR20-instruction-manual-English.pdf#page=4','РЭ FR20, стр. 4')+', '+link(src+'manuals/FR30-instruction-manual-English.pdf#page=5','РЭ FR30, стр. 5'),
 booster:'AVB-2113-N. По шильдику SIG до 8 бар, SUP до 10 бар. Стенд ограничен 6 бар. Равновесие при SIG ≈ OUT. Учебная зона ±0,05 бар, объём 3 л. Байпас пропускает воздух в обе стороны. '+link(src+'PG_Catalog_2026_AVB.pdf','Каталог AVB')+' · '+link('https://www.askalon.com/uploads/downloads/instruction_manual_fisher_2625_volume_booster.pdf#page=5','Типовой двухмембранный механизм, аналог Fisher 2625'),
 sov:'ESV-31C-D24K-FH50. По шильдику 24 В DC. Функция 3/2 НЗ. Учебный выходной объём 0,65 л. Клапан с пилотным управлением: сердечник катушки открывает сопло, воздух от P давит на поршень и двигает золотник. Состав и работа — по РЭ MESV-31-32, с. 5 и 7. Размеры каналов, ход золотника и плата клемм условные. Деление на три узла — по взрыв-схеме, с. 7. Штекер между платой и катушкой в РЭ не обозначен, его форма условная. Порядок разборки и замены катушки учебный: в РЭ его нет. '+link(src+'manuals/ESV-31-32-instruction-manual-English.pdf','РЭ ESV-31')+' · '+''+link(src+'PG_Catalog_2026_ESV.pdf#page=3','Каталог ESV, стр. 3'),
 asd:'ASD-5000, вход 4–20 мА, питание 1,4–7 бар по шильдику. См. приложенное РЭ, с. 12–13 и 26–29. Схематический разрез по функциональной схеме на с. 12. Показаны моментный двигатель, пилотный клапан с мембраной, платы и магнитный датчик положения. Расположение узлов — по РЭ, с. 9, 12, 33 и 34. Внутренние каналы и сёдла показаны условно. Позиционер сравнивает задание с положением и управляет I/P. Учебный привод одинарного действия. Пружина 1–4 бар экв., объём 0,38–0,93 л, демпфирование 0,55 бар·с. Команда от ошибки и скорости. Форсирование на краях.<p>'+link(src+'manuals/ASD-5000-instruction-manual-English.pdf#page=33','РЭ ASD-5000')+'. Панель Standard по фото. '+link(doc+'#page=4','Быстрый старт')+' · '+link(doc+'#page=9','Блокировка')+' · '+link(doc+'#page=14','TUNE')+' · '+link(doc+'#page=16','Тесты')+' · '+link(doc+'#page=42','HARTADD')+'.</p><p>Названия и переходы зависят от прошивки. Автокалибровка обычно занимает 3–5 мин, здесь около 19 с. Паузы перезапуска, команды движения и значения датчика учебные. Сервисные диапазоны и коэффициенты ПИД учебные. T-OFSET представлен справочно. Параметры компенсации и диагностики сохраняются только в текущем упражнении. Параметры настройки регулятора, выходного преобразователя и диагностики не воспроизводят алгоритм прошивки. Проверка оценивает действия в заданиях и достижение цели.</p><p>«Разрешить ход» и «Отключить HART» — условия упражнения вне клавиатуры. Реальный клапан во время калибровки перемещается. Смена адреса вызывает перезапуск, перед изменением требуется прекратить обмен. Не открывайте корпус при возможном присутствии взрывоопасной атмосферы.</p>'
};
const explain={
 plug:'Ход 0–30 мм. Плунжер поднимается над седлом. Открытая площадь цилиндрической щели πDh ограничена площадью прохода πD²/4, D = 54 мм в модели.',
 disc:'Диск пересекает поток. Относительная открытая площадь в проекции равна 1 − cos θ для тонкого диска без учёта вала.',
 ball:'При повороте шара проход совмещается с осью трубы. Для индикации использована условная доля просвета max(0, 1 − 128 sin((90° − θ)/2) / 76). Она не определяет расход.'
};
let mode='solid',lab,labels=false,oldTime,lastSample=-1,failed=false;
s=initial();
function change(v){s.cmd=+cl(v,m[4],m[5]).toFixed(2);$('drive').value=s.cmd;solve(s,0);refresh(true)}
// Соленоид из трёх узлов: взрыв-схема РЭ, с. 7. Номера позиций — оттуда же. Кнопки снимают те же шаги, что «Разобрать» (core/dismantle.js).
const NODES={
 head:['Клеммная коробка','Сюда приходит кабель 24 В DC. Внутри плата клемм, провод от неё идёт к катушке через штекер. Поз. 6, 7, 25.',[['plug','Вынуть штекер','Вставить штекер'],['head','Снять коробку','Поставить коробку']]],
 mag:['Электромагнитный узел','Катушка с током втягивает сердечник. Он открывает сопло и закрывает выпуск. Без тока пружина возвращает его на сопло. Поз. 4, 5, 10–12, 17–23, 27.',[['coil','Вынуть катушку','Вставить катушку'],['box','Разобрать узел','Собрать узел']]],
 body:['Золотниковый узел','Золотник соединяет выход A с питанием P или сбросом R. С сердечником он не связан: его двигает воздух, который приходит через сопло. Поз. 1–3, 8, 9, 13–16, 28.',[['spool','Вынуть золотник','Вставить золотник']]]
};
let node='',splitKey='';
function drawSplit(){
 const box=$('split');if(!box)return;
 box.hidden=id!=='sov'||failed||['diagram','explode','hmi'].includes(mode);if(box.hidden)return;
 const dm=steps(),off=dm?.taken||[];if(s.job!==null)swapStep(s,off);
 const key=[node,s.job,off].join();if(key===splitKey)return;splitKey=key;
 for(const b of box.querySelectorAll('[data-node]'))press(b,b.dataset.node===node);
 put('splitAll',dm?.taken.length?'Собрать':'Разобрать');
 const job=s.job!==null,done=job&&s.job>=SWAP.length;
 press($('swapBtn'),job);put('swapBtn',job?'Закрыть':'Замена катушки');box.querySelector('small').textContent=job?'Замена катушки':'Три узла';$('swap').hidden=!job;$('splitAll').hidden=box.querySelector('.splitNodes').hidden=job;
 if(job){put('swapHead',done?'Замена выполнена':'Шаг '+(s.job+1)+' из '+SWAP.length);put('swapText',done?'Новая катушка переключает клапан.':SWAP[s.job][0]);$('swapDo').hidden=done}
 $('splitInfo').hidden=job||!node;if(job||!node)return;
 const [name,text,acts]=NODES[node];put('splitName',name);put('splitText',text);
 $('splitActs').replaceChildren(...acts.map(([k,off,on])=>{const b=document.createElement('button');b.textContent=dm?.off(k)?on:off;b.dataset.apart=k;b.onclick=()=>apart(k,!steps()?.off(k));return b}));
}
const steps=()=>lab?.inspector.dismantle;
function apart(k,on){steps()?.[on?'take':'put'](k);if(focused)focusView(false);refresh(true);$('splitActs').querySelector('[data-apart="'+k+'"]')?.focus({preventScroll:true})}
// Шаги замены меняют команду и отказ: ползунок и список идут следом.
function swapped(){
 $('drive').value=s.cmd;const f=$('fault');if(f.value!==s.fault){f.value=s.fault;f.dispatchEvent(new Event('change',{bubbles:true}))}
 if(focused)focusView(false);solve(s,0);refresh(true)
}
function wireSplit(){
 $('swapBtn').onclick=()=>{const dm=steps();if(!dm)return;lab.inspector.clear();if(s.job===null)startSwap(s);else{s.job=null;s.airOff=false}dm.all();swapped()};
 $('swapDo').onclick=()=>{const dm=steps(),i=s.job===null||!dm?SWAP.length:swapStep(s,dm.taken);if(i<SWAP.length)SWAP[i][2](s,dm);swapped()};
 for(const b of $('split').querySelectorAll('[data-node]'))b.onclick=()=>{node=node===b.dataset.node?'':b.dataset.node;lab?.inspector.clear();refresh(true)};
 $('splitAll').onclick=()=>{const dm=steps();if(dm?.taken.length)dm.all();else for(const k of ['box','spool','ret'])dm?.take(k);if(focused)focusView(false);refresh(true)};
 $('splitOpen').onclick=()=>lab?.inspector.open({head:'Клеммная коробка · узел',mag:'Электромагнитный узел',body:'Золотниковый узел'}[node]);
}
let focused=false;
function focusView(on){
 focused=on;press($('focus'),on);put('focus',on?'Общий':'Узел');$('focus').ariaLabel=on?'Вернуть общий вид':'Увеличить рабочий узел';
 if(!lab)return;
 if(on){
  const [pan,zoom]=({plug:[-.245,2.52],disc:[-.196,1.9],ball:[-.203,2.4],fr:[-.012,1.9],asd:[.006,1.3],booster:[-.008,1.5],sov:[-.002,1.2]})[id];
  lab.view(-.05,.05,zoom,pan);
 }else lab.home()
}
// Рукоятки 3D-сцены: двойное касание крутит их, значения и ползунки идут следом.
function grips(){
 const set={
  fr:[()=>s.cmd,change,0,m[7]],
  bypass:[()=>s.bypass,v=>{s.bypass=v;$('other').value=100*v;refresh(true)},0,.35],
  manual:[()=>s.manual,v=>{s.manual=v;refresh(true)},0,1]};
 const name={fr:'fr',booster:'bypass',sov:'manual'}[id],k=set[name];
 if(k)lab.turn[name]={get:k[0],set:k[1],shut:k[2],work:k[3]};
}
function toView(v){
 if(focused)focusView(false);
 if(v!=='diagram'&&v!=='hmi'&&!lab&&!failed)try{lab=makeKomoto3D($('gl'));grips()}catch(e){fallback(e);return}
 if(failed&&v!=='hmi')v='diagram';mode=v;const panel=v==='hmi',three=!panel&&mode!=='diagram';
 $('stage').hidden=$('options').hidden=panel;
 $('hmi').hidden=$('meter').hidden=$('journal').hidden=$('book').hidden=$('preflight').hidden=!panel;
 document.body.classList.toggle('panelMode',panel);
 $('scheme').toggleAttribute('hidden',three||panel);$('gl').hidden=!three;
 $('feedback').hidden=$('explainNow').hidden=panel;
 for(const b of document.querySelectorAll('[data-v]'))press(b,b.dataset.v===v);
 for(const b of document.querySelectorAll('#options button:not(#labels)'))b.hidden=!three;
 $('focus').hidden=!three||mode==='explode';
 if(three)lab.invalidate();$('options').classList.toggle('flat',!three);refresh(true)
}
function fallback(e){console.warn(e);failed=true;for(const b of document.querySelectorAll('[data-v]'))if(!['diagram','hmi'].includes(b.dataset.v))b.disabled=true;toView('diagram')}
function refresh(force=false){
 if(id==='sov'&&steps())syncApart(s,steps().off);
 const pc=s.x*100,q=s.q,vent=q<-.012,feed=q>.012,fail=s.fault==='fail',bar=v=>num(v,2)+' бар';
 const input=(id==='sov'?s.cmd:num(s.cmd,id==='asd'?2:1))+' '+m[3],v=value(),unit=valve?m[3]:id==='asd'?'%':'бар',end=valve?m[5]:id==='asd'?100:id==='fr'?8:6;
 let ph,txt;
 if(valve){ph=fail?'Заклинивание':pc<.01?'Закрыто':pc>99.99?'Открыто':Math.abs(s.cmd-v)>.05?'В движении':'Промежуточное положение';txt=({plug:'Плунжер меняет зазор над седлом. При посадке на седло проход закрыт.',disc:'При 0° диск стоит поперёк потока. При 90° его плоскость параллельна трубе.',ball:'При 90° канал шара совпадает с осью трубы. В закрытом положении среду удерживают сёдла.'})[id]}
 else if(id==='fr'){ph=vent?'Самосброс':feed?'Впуск открыт':'Равновесие';txt=vent?'Давление поднимает мембрану. Избыток воздуха уходит через разгрузочный канал.':feed?'Пружина отжимает клапан от седла. Воздух проходит через фильтр к выходу.':'Выходное давление уравновешивает пружину. Добавьте расход или измените уставку.'}
 else if(id==='booster'){ph=feed?'SUP → OUT':vent?'OUT → EXH':Math.abs(s.qBy)>.01?'Работает байпас':'Сёдла закрыты';txt=feed?'SIG выше OUT. Мембраны опускаются, и привод заполняется из линии питания.':vent?'OUT выше SIG. Мембраны поднимаются, и воздух из привода уходит через выхлоп.':'При малой разнице давлений работает байпас. Усилитель увеличивает расход при смене задания.'}
 else if(id==='sov'&&opened(s)){ph='Разобран';txt='Узлы разъединены: воздух и напряжение на стенде сняты. Соберите клапан, чтобы продолжить работу.'}
 else if(id==='sov'&&s.airOff){ph='Воздух перекрыт';txt='Давление на P сброшено: клапан не подаёт воздух ни от катушки, ни от ручного дублёра.'}
 else if(id==='sov'&&s.manual>.5){ph='Ручной дублёр: P → A';txt='Винт дублёра повёрнут в положение 1: сопло открыто вручную, воздух проходит P → A без напряжения на катушке. Двойное касание винта возвращает его в 0.'}
 else if(id==='sov'&&s.apart.plug){ph='A → R · сброс';txt='Штекер катушки вынут: '+(s.cmd?'24 В есть на клеммах, но до обмотки не доходит. ':'')+'Пружина прижимает сердечник к соплу, выход A сообщается с атмосферой через R.'}
 else if(id==='sov'){ph=s.pass?'P → A · подача':'A → R · сброс';txt=s.pass?'Катушка притянула сердечник: сопло открыто, выпуск закрыт штифтом. Пилотный воздух давит на поршень золотника, P соединён с A.':'Пружина прижала сердечник к соплу. Воздух из-под поршня ушёл вдоль сердечника в выпуск, золотник вернулся. Вход P перекрыт, выход A сообщается с атмосферой через R.'}
 else{ph=feed?'Наполнение':vent?'Сброс':'Удержание';txt='Микропроцессор сравнивает задание с ходом. Через I/P и пилот меняется давление в приводе.'}
 if(id==='asd'&&mode==='cut'){
  txt=(feed?'Мембрана опускается. Нижнее седло открывает подачу SUP → OUT.':vent?'Мембрана поднимается. Воздух выходит через полый толкатель OUT → EXH.':'Пилот перекрыл подачу и сброс. Датчик считывает угол магнита на валу.')+' Давление OUT '+bar(s.p)+'.'
 }else if(valve&&id==='ball'&&!s.rel&&pc>.01)txt='Шар поворачивается, но кромка ещё перекрывает проход. При дальнейшем открытии появится поток.';
 if(s.paused)ph='Пауза';
 if(fail&&!(id==='sov'&&(opened(s)||s.airOff||s.apart.plug))){txt=({fr:'Сечение фильтра уменьшено. Откройте расход и сравните OUT с уставкой.',asd:'Подача перекрыта. Пружина возвращает привод к 0 %.',sov:'При 24 В обрыв не даёт току пройти через обмотку. Пружина удерживает A → R.',booster:'Основной выхлоп перекрыт. Снизьте сигнал и проверьте, как влияет байпас.'})[id]||'Измените задание. Запорный орган остаётся на месте.'}
 put('phase',ph);put('pvmini',num(v,unit==='бар'?2:1)+' '+unit);put('explainNow',txt);
 put('actual',num(v,unit==='бар'?2:1));put('out',input);put('param',id==='asd'?'Ток петли':m[2]);put('unit',unit);
 put('secondary',valve?num(pc)+' %':id==='asd'?bar(s.p):num(s.q+s.qBy,2)+' нл/с');
 put('caption',valve?'Доля хода':id==='asd'?'На приводе':'Поток к нагрузке');
 $('fill').style.width=100*v/end+'%';put('faultMsg',fail?txt:failed?'WebGL недоступен. Активна схема.':'');
 $('decrease').disabled=s.cmd<=m[4];$('increase').disabled=s.cmd>=m[5];put('pause',s.paused?'▶':'Ⅱ');$('pause').ariaLabel=s.paused?'Продолжить':'Пауза';
 if(id==='fr'||id==='booster')put('otherVal',num(100*(id==='fr'?s.load:s.bypass),0)+' %');
 if(id==='fr'){press($('fr21'),s.frType===21);press($('fr31'),s.frType===31)}
 drawSplit();
 $('marks').hidden=!labels||mode==='diagram'||mode==='hmi';press($('labels'),labels);
 if(mode==='diagram')drawPneumatic($('scheme'),id,s,labels);
 else if(mode==='hmi'){
  (engine()?.draw||drawPanel)();
  put('stemValue',num(pc)+' %');put('airValue',bar(s.p));put('faceStroke',num(pc)+' %');put('faceAir',bar(s.p));
 }
 else if(lab)try{lab.render(s,{fraction:s.x,o:s.o,supply:s.supply,open:s.x>=.999,shut:s.x<=.001},mode,labels,force)}catch(e){fallback(e)}
 if(s.t-lastSample>=.09||lastSample>s.t||force){
  if(lastSample>s.t||s.t-lastSample>=.09){lastSample=s.t;s.hist.push([s.t,s.cmd,v]);if(s.hist.length>220)s.hist.shift()}
  for(const [j,key] of [[1,'ref'],[2,'trace']])$(key).setAttribute('d',s.hist.map((p,i)=>(i?'L':'M')+((p[0]-s.t+22)*15).toFixed(1)+' '+(80-70*(j===1?(p[1]-m[4])/(m[5]-m[4]):p[2]/end)).toFixed(1)).join(' '))
 }
}
// Стенд открыт поверх сборки (core/nest.js): возврат и смена узла идут через неё.
const nest=(()=>{try{return frameElement?.ciNest||null}catch{return null}})();
function navigate(next){
 if(nest){next==='esd-ball-rp'?nest.close():next!==firstDevice&&nest.go(next);return}
 if(window!==parent&&document.body.hasAttribute('data-initial')){parent.location.hash=next;return}
 if(next==='esd-ball-rp'){location.href='../drives/esd-ball-rp/index.html';return}
 location.hash=next;
}
if(!document.body.dataset.initial)window.addEventListener('hashchange',()=>{if(firstDevice!==location.hash.slice(1))location.reload()});
// Своё название, тег и папка из каталога (cis.catalog).
// У TS800, SAMSON и Maxonic своей 3D-модели и схемы нет: только панель.
const panelOnly=id==='asd'&&dev!=='asd';
let custom={};
function naming(){
 custom={};try{custom=JSON.parse(localStorage.getItem('cis.catalog')||'{}').items?.[firstDevice]||{}}catch{}
 put('family',valve?'Клапаны':id==='asd'?'Позиционер':'Приводы');put('model',[custom.tag,custom.title||m[1]].filter(Boolean).join(' · '));put('device',custom.title||m[0]);
}
function init(){
 try{
  const skin=JSON.parse(localStorage.getItem('cis.skin')??'"navy"');if(skin)document.documentElement.dataset.skin=skin;else delete document.documentElement.dataset.skin;
  localStorage.setItem('cis.viewed.'+firstDevice,'1')
 }catch{}
 naming();addEventListener('cis:catalog',naming);put('about',m[0]);put('bad',m[8]);put('traceName','Вход и отклик · нормированные шкалы');
 $('math').innerHTML=valve?'<p>'+explain[id]+'</p><p>Арматура с пневмоприводом. Воздушный сигнал и обвязка показаны на отдельном стенде комплекса. Профиль корпуса, посадки и каналы — учебная реконструкция. В разрезе размеры малых зазоров и меток потока увеличены. Прямое задание хода с постоянной времени 0,29 с. Частицы показывают только направление потока.</p>':'<p>'+about[id]+'</p><p>Изотермическая модель воздуха. dP/dt = (Pатм Qн − Pабс dV/dt) / V. Давление на шкалах избыточное. Расход через дроссель пропорционален √(P₁² − P₂²) в абсолютных давлениях, с ограничением при критическом отношении 0,528. Коэффициенты учебные.</p>';
 for(const [code,key] of Object.entries(codes))if(!!explain[key]===valve){let b=document.createElement('button');b.textContent=({'komoto-lv':'Плунжер','komoto-xzv':'Диск',ball:'Шар',fr:'ФР',booster:'AVB',sov:'ESV',asd:'PG',ts800:'Tissin',samson:'Samson',maxonic:'Maxonic'})[code];b.onclick=()=>navigate(code);press(b,codes[firstDevice]?code===firstDevice:key===id);$('tabs').append(b)}
 $('tabs').classList.toggle('many',$('tabs').children.length>4);
 $('drive').min=m[4];$('drive').max=m[5];$('drive').step=m[6];$('drive').value=s.cmd;$('drive').oninput=e=>change(+e.target.value);
 for(const [n,d] of [['decrease',-1],['increase',1]]){
  const b=$(n);let timer,repeat=false;const step=()=>change(s.cmd+d*m[6]);
  b.onpointerdown=e=>{if(e.button)return;b.setPointerCapture(e.pointerId);repeat=false;timer=setTimeout(function again(){if(b.disabled)return;step();repeat=true;timer=setTimeout(again,75)},380)};
  b.onpointercancel=b.onpointerup=b.onlostpointercapture=()=>clearTimeout(timer);addEventListener('blur',()=>clearTimeout(timer));b.onclick=e=>{if(!repeat||!e.detail)step();repeat=false};b.oncontextmenu=e=>e.preventDefault()
 }
 $('other').hidden=$('extra').hidden=!['fr','booster'].includes(id);$('other').value=id==='fr'?0:35;$('other').step=5;
 put('otherName',id==='fr'?'Открытие потребителя':'Открытие байпаса');$('other').oninput=e=>{s[id==='fr'?'load':'bypass']=e.target.value/100;refresh()};
 $('typ').hidden=id!=='fr';for(const z of [21,31])$('fr'+z).onclick=()=>{s.frType=z;refresh(true)};
 if(id==='sov')wireSplit();
 $('fault').onchange=e=>{if(s.fault!==e.target.value)s.job=null,s.airOff=false;s.fault=e.target.value;refresh(true)};
 $('slow').onclick=()=>{s.slow=!s.slow;press($('slow'),s.slow)};
 $('pause').onclick=()=>{s.paused=!s.paused;refresh(true)};
 $('reset').onclick=()=>{s=initial();steps()?.reset();if(id==='asd'){const P=engine();if(P)P.begin(P.task||P.H.job);else startJob(H.task||H.job)}$('fault').value='ok';$('other').value=id==='fr'?0:35;press($('slow'),false);change(m[7])};
 $('labels').onclick=()=>{labels=!labels;refresh(true)};$('home').onclick=()=>{focusView(false);refresh(true)};
 $('focus').onclick=()=>{if(mode==='solid')toView('cut');focusView(!focused);refresh(true)};
 $('info').onclick=()=>$('help').showModal();$('complex').onclick=()=>navigate('esd-ball-rp');
 $('csv').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeffВремя с;'+m[2]+' '+m[3]+';Отклик '+$('unit').textContent+'\n'+s.hist.map(r=>r.map(z=>num(z,3)).join(';')).join('\n')],{type:'text/csv'}));a.download=id+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
 $('drive').ariaLabel=m[2]+', '+m[3];
 $('scheme').setAttribute('aria-label',m[0]+' · принцип работы');
 $('gl').setAttribute('aria-label',m[0]+' · ракурс стрелками, масштаб клавишами + и −');
 $('gl').tabIndex=0;
 $('gl').onkeydown=e=>{
  if(!lab)return;
  if(e.key.startsWith('Arrow'))lab.orbit(e.key);
  else if(['+','=','-'].includes(e.key))lab.scale(e.key==='-'?1/1.15:1.15);
  else if(e.key==='Home')focusView(false);
  else return;
  e.preventDefault();refresh(true)
 };
 $('gl').addEventListener('cis:glgone',e=>{e.preventDefault();if(!failed)fallback('Потеря контекста WebGL')});

 if(id==='asd'){
  document.querySelector('[data-v="hmi"]').hidden=false;
  globalThis.Tutor?.bind({dev,get name(){return m[1]+(custom.tag?' · '+custom.tag:'')},errors:()=>(engine()?.H||H).errors});
  if(dev==='asd')wirePanel();
  else{const E=Positioners.mount(dev),ps=[...$('math').querySelectorAll('p')];$('math').innerHTML=E.about+ps.at(-1).outerHTML}
 }
 for(const b of document.querySelectorAll('[data-v]'))b.onclick=()=>toView(b.dataset.v);
 if(nest)fromNest();
 if(panelOnly){mode='hmi';$('views').hidden=true}
 solve(s,0);toView(mode)
}
// Начинаем с рабочей точки узла в сборке, установившийся режим.
function fromNest(){
 document.body.classList.add('nested');put('complex','← Сборка');
 const b=document.querySelector('.back');b.textContent='Сборка';b.setAttribute('aria-label','Вернуться в сборку');b.onclick=e=>{e.preventDefault();nest.close()};
 const v=nest.seed;if(!v)return;
 if(v.view)mode=v.view;
 if(id==='booster'&&v.bypass!=null){s.bypass=v.bypass;$('other').value=100*v.bypass}
 s.cmd=+cl(v.cmd,m[4],m[5]).toFixed(2);$('drive').value=s.cmd;
 const part=(s.cmd-m[4])/(m[5]-m[4]);
 if(valve)s.x=part;else if(id==='asd'){s.x=part;s.p=1+3*part}else s.p=id==='sov'?(part?s.sup:0):s.cmd;
}
function tick(t){let dt=oldTime?Math.min(.2,(t-oldTime)/1000):0;oldTime=t;
 if(!document.hidden){if(!s.paused){step(dt*(s.slow?.25:1));if(id==='asd'){(engine()?.tick||tickPanel)();globalThis.Tutor?.update()}}
  if(!s.paused||!['diagram','hmi'].includes(mode))refresh()}
 requestAnimationFrame(tick)}
init();requestAnimationFrame(tick)
