// Вкладка «Панель» и учебник. Модель — model.js, меню — hmi.js, уроки — lessons.js.
function gasPanel({get,update,show,restart}){
 const $=id=>document.getElementById(id),PGS=50;
 const face=$('face'),ink=$('faceInk'),zeroKey=$('zeroKey'),keys=[...face.querySelectorAll('button'),zeroKey];
 const num=(v,d=2)=>v.toFixed(d).replace('.',',');
 const put=(e,t)=>{if(e.textContent!==t)e.textContent=t};
 const mark=(b,v)=>{if(b.ariaPressed!==String(v))b.setAttribute('aria-pressed',String(v))};
 let demo=null,pcOpen=false,shown='',steps='';
 const passed=k=>{try{return localStorage.getItem('cis.gas.'+k)==='1'}catch{return false}};

 // ---------- Магнитный ключ: удержание кнопки = ключ у зоны
 const press=k=>{const s=get();if(!demo&&!s.posed)GasHmi.down(s,k)},lift=()=>{if(!demo)GasHmi.up(get())};
 for(const b of keys){
  const k=b.dataset.key;
  b.onpointerdown=e=>{if(e.button)return;e.preventDefault();b.focus({preventScroll:true});b.setPointerCapture(e.pointerId);press(k)};
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=lift;
  b.oncontextmenu=e=>e.preventDefault();
  b.onkeydown=e=>{if(e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();if(!e.repeat)press(k)};
  b.onkeyup=e=>{if(e.key==='Enter'||e.key===' ')lift()};
  // Программное нажатие вспомогательных технологий: короткое касание.
  b.onclick=e=>{if(e.detail===0&&e.isTrusted&&!get().h.key){press(k);lift()}};
 }
 addEventListener('blur',lift);

 // ---------- Газ, питание, время
 const act={
  power:()=>{const s=get();GasHmi.power(s,!s.power)},
  png:()=>{const s=get();Gas.feed(s,s.feed==='png'?'air':'png',0)},
  pgs:()=>{const s=get();Gas.feed(s,s.feed==='pgs'?'air':'pgs',s.feed==='pgs'?0:PGS)},
  skip:()=>{const s=get(),slow=s.slow;s.slow=false;for(let i=0;i<600&&!s.h.key;i++)tick(s,.1);s.slow=slow},
  pc:()=>{pcOpen=!pcOpen;GasHmi.pc(get(),pcOpen?'open':'close')}
 };
 for(const b of $('supply').children)if(b.dataset.act)b.onclick=()=>{act[b.dataset.act]();update(0)};
 function tick(s,dt){Gas.step(s,dt);GasHmi.step(s,dt);GasLessons.step(s)}

 // ---------- ПК: своя упрощённая программа, последовательность действий — по РЭ ДГС ЭРИС-210, 16.5–16.6
 const pc=$('pc');
 function drawPc(s){
  const p=s.pc,c=s.channels[0],key=[p.stage,p.mode,p.wait>0,p.port,p.addr].join();
  if(pc.dataset.key!==key){
   pc.dataset.key=key;
   const f=(name,label,value,type='number',extra='')=>'<label>'+label+'<input data-set="'+name+'" type="'+type+'" inputmode="decimal" value="'+value+'" '+extra+'></label>';
   const b=(cmd,text,off)=>'<button data-pc="'+cmd+'"'+(off?' disabled':'')+'>'+text+'</button>';
   const busy=!!p.mode,wait=p.wait>0;
   pc.innerHTML='<h2>ПК · RS-485</h2>'+(p.stage==='off'?
    '<div class="row"><label>Порт<select data-set="port">'+['COM3','COM7','COM15'].map(x=>'<option'+(x===p.port?' selected':'')+'>'+x+'</option>').join('')+'</select></label>'+f('addr','Адрес Modbus',p.addr,'number','min="1" max="247"')+'</div><small>Преобразователь на COM15. Зав. № ER00000000'+GasHmi.PC_ADDR+'. 9600, без паритета.</small>'+b('start','Старт'):
    p.stage==='run'?'<div id="pcValue"></div><div class="row">'+f('p1','Порог 1, % НКПР',c.p1)+f('p2','Порог 2, % НКПР',c.p2)+f('h1','Гистерезис 1',c.h1,'number','step="0.1"')+f('d1','Задержка 1, с',c.d1)+'</div>'+b('cal','Калибровка'):
    '<div id="pcValue"></div><svg viewBox="0 0 300 62" preserveAspectRatio="none" aria-label="График концентрации"><path fill="none" stroke="var(--fluid)" stroke-width="2"/></svg>'+
    (p.mode==='zero'?b('go','Калибровать ноль!',wait):p.mode==='span'?f('conc','Калибровочная концентрация, % НКПР',p.conc)+b('go','Записать диапазон',wait):
     p.mode==='i4'||p.mode==='i20'?f('measured','Показание мультиметра, мА',p.measured,'number','step="0.01"')+b('go','Записать',wait):
     p.mode==='test'?'':'<div class="row">'+b('zero','Калибровка нуля')+b('span','Калибровка диапазона')+b('i4','Калибровать 4 мА')+b('i20','Калибровать 20 мА')+'</div>')+
    (p.mode&&p.mode!=='test'?'':'<div class="row" style="grid-template-columns:repeat(3,1fr)">'+[4,12,20].map(v=>'<button data-pc="test" data-v="'+v+'">Тест '+v+' мА</button>').join('')+'</div>')+
    (busy?b('cancel','Отмена',wait):b('main','← К параметрам')))+'<p id="pcMsg" role="status"></p>';
   for(const x of pc.querySelectorAll('[data-pc]'))x.onclick=()=>{GasHmi.pc(get(),x.dataset.pc,x.dataset.v?+x.dataset.v:undefined);update(0)};
   for(const x of pc.querySelectorAll('[data-set]'))x.onchange=()=>{
    const n=x.dataset.set,v=n==='port'?x.value:+x.value.replace(',','.');
    if(n!=='port'&&!Number.isFinite(v))return;
    if('p1 p2 h1 d1'.split(' ').includes(n)){const max=n==='d1'?60:n==='h1'?20:100,k=Math.max(0,Math.min(max,v));x.value=k;GasHmi.pc(get(),'set',{k:n,v:k})}
    else GasHmi.pc(get(),n,v);
    update(0);
   };
  }
  // Значения, изменённые учебником, а не вводом.
  for(const x of pc.querySelectorAll('[data-set]')){const n=x.dataset.set,v=String(n in p?p[n]:c[n]);if(document.activeElement!==x&&x.value!==v)x.value=v}
  if($('pcValue'))put($('pcValue'),(c.fault==='sensor'?'—':num(c.pv,1))+' '+c.unit);
  put($('pcMsg'),p.msg);
  const path=pc.querySelector('svg path');
  if(path)path.setAttribute('d',s.trace.map((a,i)=>a[2]==null?'':(i&&s.trace[i-1][2]!=null?'L':'M')+(300-(s.time-a[0])*10).toFixed(1)+' '+(58-54*Math.min(1,a[2]/100)).toFixed(1)).join(''));
 }

 // ---------- Учебник
 const STORE='cis.gas.ops',obj=v=>v&&typeof v==='object'?v:{};
 function load(){
  let b;try{b=obj(JSON.parse(localStorage.getItem(STORE)||'{}'))}catch{b={}}
  const own=(Array.isArray(b.own)?b.own:[]).filter(o=>o&&typeof o.id==='string'&&typeof o.name==='string'&&Array.isArray(o.steps)&&o.steps.length&&o.steps.every(t=>typeof t==='string'));
  return {own,hidden:Array.isArray(b.hidden)?b.hidden:[]};
 }
 function keep(b){
  try{localStorage.setItem(STORE,JSON.stringify(b))}catch{return false}
  apply(b);return true;
 }
 function apply(b){GasLessons.use(b);steps='';const s=get();if(s?.lesson&&!GasLessons.of(s.id).some(l=>l.id===s.lesson.id)){stopDemo();s.lesson=null}}
 const FULL={bad:'Браузер не сохранил операцию: нет места или запрещено хранение.'};
 // Новая операция с тем же названием заменяет прежнюю свою: так приходит исправленный текст.
 function save(op,old){
  const dev=op.dev||get().id,name=CIOps.DEVICES[dev];
  if(op.recorded||!['atom','advant','dgs','polytron'].includes(dev))return {bad:'Операция для '+name+'. Добавьте её в учебнике этого прибора.'};
  const b=load(),same=o=>old?o.id===old:o.dev===dev&&o.name===op.name,was=b.own.some(same);
  const o={id:'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),dev,name:op.name,goal:op.goal,steps:op.steps};
  b.own=[o,...b.own.filter(x=>!same(x))];
  if(!keep(b))return FULL;
  update(0);return {ok:(was?'Обновлена: «':'Добавлена: «')+op.name+'»'+(dev===get().id?'':' для '+name)};
 }
 const book=CIBook.sheet('Уроки');book.box.append($('lessons'));
 CIBook.button(()=>{const s=get();book.name.textContent='Уроки · '+$('title').textContent;$('signals').hidden=!s.led;$('signals').open=false;signalRows();lessonList(s);book.dlg.showModal();paint()});
 const addOp=()=>CIOps.open({add:op=>save(op)});
 $('opAdd').onclick=addOp;
 $('opBack').onclick=()=>{const b=load(),id=get().id+'.';b.hidden=b.hidden.filter(x=>!x.startsWith(id));if(keep(b))update(0)};
 function more(l,at){
  const s=get(),dev=s.id,op={dev,name:l.title,goal:l.own&&l.goal.startsWith('Своя операция · ')?'':l.goal,steps:l.steps.map(x=>x.t)},text=CIOps.toText(op).replace(/^.*\n/,'');
  const drop=()=>{const b=load();if(l.own)b.own=b.own.filter(o=>o.id!==l.id);else b.hidden.push(dev+'.'+l.id);if(keep(b)){update(0);CIActions.toast('Удалена: «'+l.title+'»')}else CIActions.toast(FULL.bad,true)};
  const r=at.getBoundingClientRect();
  CIActions.menu('«'+l.title+'»',[
   {t:'Отправить файлом',run:()=>CIOps.send(op)},{t:'Скопировать текст',run:()=>CIOps.copy(op)},
   l.own?{t:'Изменить',run:()=>CIOps.open({title:'Изменить операцию',name:l.title,text,save:'Сохранить',files:false,add:x=>save(x,l.id)})}:
    {t:'Исправить копию',note:'Шаги в копии отмечают вручную',run:()=>CIOps.open({title:'Исправить копию',name:l.title,text,files:false,add:x=>save(x)})},
   {t:'Удалить',bad:true,run:()=>CIOps.ask('Удалить «'+l.title+'»?',l.own?'Операция удалится с этого устройства. Вернуть её можно только из файла или текста.':'Урок исчезнет из списка. Его можно вернуть кнопкой под списком.','Удалить',drop)}],r.left+r.width/2,r.bottom-8);
 }
 addEventListener('storage',e=>{if(e.key===STORE)apply(load())});
 apply(load());
 function lessonList(s){
  const id=s.lesson?.id,key=[s.id,id,s.lesson?.i,s.lesson?.done].join();
  if(steps===key)return;steps=key;
  let group='';
  $('lessonList').replaceChildren(...GasLessons.of(s.id).flatMap(l=>{
   const b=document.createElement('button'),n=document.createElement('b'),g=document.createElement('small'),i=document.createElement('i');
   n.textContent=l.title;g.textContent=l.goal;i.textContent=passed(s.id+'.'+l.id)?'✓':'';if(i.textContent)i.ariaLabel='Пройден';
   b.append(n,g,i);b.dataset.lesson=l.id;mark(b,l.id===id);b.onclick=()=>start(l.id);
   const row=document.createElement('div'),m=document.createElement('button');row.className='lessonRow';row.classList.toggle('own',!!l.own);
   m.className='more';m.textContent='⋯';m.setAttribute('aria-label','Действия: '+l.title);m.onclick=()=>more(l,m);row.append(b,m);
   const title=l.own?'Мои операции':l.g||'';if(title===group)return [row];
   group=title;return [Object.assign(document.createElement('h4'),{textContent:title||'Уроки'}),row];
  }));
  const gone=GasLessons.base(s.id).length-GasLessons.of(s.id).filter(l=>!l.own).length;
  $('opBack').hidden=!gone;put($('opBack'),'Вернуть удалённые уроки · '+gone);
  const L=GasLessons.of(s.id).find(l=>l.id===id);
  $('steps').hidden=!L;
  $('steps').replaceChildren(...(L?.steps||[]).map((x,i)=>Object.assign(document.createElement('li'),{textContent:x.t,className:i<s.lesson.i?'done':i===s.lesson.i?'now':''})));
 }
 function start(id){
  stopDemo();pcOpen=false;book.dlg.close();const s=get();GasLessons.begin(s,id);feeding=null;restart();show();update(0);
 }
 $('guideNext').onclick=()=>{
  const s=get(),list=GasLessons.of(s.id);
  if(!list.length)return addOp();
  if(!s.lesson)return start(list[0].id);
  if(s.lesson.done)return start(list[(list.findIndex(l=>l.id===s.lesson.id)+1)%list.length].id);
  if(demo)return stopDemo();
  const L=list.find(l=>l.id===s.lesson.id);
  if(L?.own||L?.steps[s.lesson.i]?.read){GasLessons.mark(s,1);GasLessons.step(s);return update(0)}
  const a=hint(s);if(a)run(s,a);
 };
 $('guidePrev').onclick=()=>{GasLessons.mark(get(),-1);update(0)};
 $('guideStop').onclick=()=>{stopDemo();const s=get();if(s.lesson){
  // Отказ, заданный уроком, в свободный режим не переносится.
  s.lesson=null;steps='';for(const c of s.channels)Gas.fault(c,'ok');GasLessons.step(s);restart();update(0);CIFrame.open('view')}};
 const hint=s=>{const a=s.lesson;if(!a||a.done||s.h.key)return null;const L=GasLessons.of(s.id).find(l=>l.id===a.id);return L.steps[a.i]?GasLessons.next(s,L.steps[a.i]):null};
 // ---------- Сигналы ДГС ЭРИС-210: кольцо и «Статус» значком, в шагах урока и в таблице
 const NS='http://www.w3.org/2000/svg';
 function lamp(id){
  const g=document.createElementNS(NS,'svg');g.setAttribute('viewBox','0 0 40 40');g.setAttribute('aria-hidden','true');g.classList.add('lamp');g.dataset.sig=id;
  g.innerHTML='<circle class="rim" cx="20" cy="20" r="18"/>'+Array.from({length:8},(_,i)=>'<rect x="17.500" y="3" width="5" height="6" rx="1" transform="rotate('+i*45+' 20 20)"/>').join('')+'<circle class="eye" cx="20" cy="20" r="7"/>';
  return g;
 }
 function paint(){
  const t=performance.now()/1000;let any=false;
  for(const g of document.querySelectorAll('.lamp')){
   if(!g.getClientRects().length)continue;any=true;
   const r=GasSignals.look(g.dataset.sig,t),key=r.light+r.leds;if(g.dataset.v===key)continue;g.dataset.v=key;
   const c=g.children;c[9].style.fill=r.light;for(let i=0;i<8;i++)c[i+1].style.fill=r.leds[i]?'#ff3a2c':'#46504c';
  }
  return any;
 }
 function signalRows(){
  if($('signalList').children.length)return;
  $('signalList').replaceChildren(...GasSignals.list.map((x,i)=>{
   const b=document.createElement('button'),w=document.createElement('span'),n=document.createElement('b'),d=document.createElement('small'),e=document.createElement('small');
   n.textContent=x.name;d.textContent=x.see;e.textContent='Выход '+x.mA+(x.mA==='—'?'':' мА')+(x.relay?' · реле: '+x.relay:'');e.className='mA';w.append(n,d,e);b.append(lamp(x.id),w);b.dataset.signal=x.id;
   b.onclick=()=>{const s=get();if(!GasLessons.of(s.id).some(l=>l.id==='signals'))return;start('signals');s.lesson.i=s.lesson.ack=i;GasLessons.step(s);update(0)};
   return b;
  }));
 }
 for(const [k,name] of [['ok','Исправно'],['sensor','Нет сенсора'],['loop','Обрыв петли']]){
  const b=document.createElement('button');b.textContent=name;b.dataset.fault=k;b.onclick=()=>{Gas.fault(get().channels[0],k);update(0)};$('faultRow').append(b);
 }
 // Подробности шага перестраиваются только при смене шага.
 let drawn='',feeding=null;
 function drawStep(s,L){
  const st=L&&!s.lesson.done?L.steps[s.lesson.i]:null,key=L?[s.id,L.id,s.lesson.i,s.lesson.done].join():'';
  if(st?.seq){const n=s.h.svc?5:GasLessons.seqDone(s);[...$('guideSeq').children].forEach((e,i)=>e.classList.toggle('ok',i<n))}
  if(drawn===key)return;drawn=key;
  // Место отдано прибору; «Управление» с ползунком открыто, пока шаг просит менять концентрацию.
  if(L){const need=!!st&&'input' in st;if(feeding!==need){feeding=need;CIFrame.open(need?'ctl':'')}}
  $('guideWhy').textContent=st?.u||'';
  $('guideSeq').hidden=!st?.seq;$('guideSeq').replaceChildren(...(st?.seq?[...GasLessons.SEQ]:[]).map(k=>Object.assign(document.createElement('span'),{textContent:ZONE[k]})));
  if(st?.seq){const n=GasLessons.seqDone(s);[...$('guideSeq').children].forEach((e,i)=>e.classList.toggle('ok',i<n))}
  $('guideSig').hidden=!st?.sig;
  $('guideSig').replaceChildren(...(st?.sig||[]).map(id=>{const e=document.createElement('span'),n=document.createElement('span');n.textContent=GasSignals.by[id].short;e.append(lamp(id),n);return e}));
  $('guideAsk').hidden=!st?.ask;
  $('guideAsk').replaceChildren(...(st?.ask||[]).map(id=>{
   const b=document.createElement('button'),x=GasSignals.by[id];b.textContent=x.name;b.dataset.answer=id===st.pose?'yes':'no';
   b.onclick=()=>{
    if(id===st.pose){GasLessons.mark(s,1);GasLessons.step(s);return update(0)}
    b.classList.add('bad');$('guideWhy').textContent='Нет. '+x.name+': '+x.see.replace(/^«Статус»: /,'');
   };return b;
  }));
  paint();
 }
 const ZONE={E:'✓',D:'▼',U:'▲'},POLY={E:'OK',D:'▼M',U:'▲',Z:'кнопка «Ключ ↓0»'};
 // «Показать»: стенд сам делает одно действие.
 function run(s,a){
  s.paused=false;
  if(a.ack){GasLessons.mark(s,1);GasLessons.step(s);return update(0)}
  if(a.k){GasHmi.down(s,a.k);demo={k:a.k,left:(a.hold||.25)+.05};return}
  if('power' in a)GasHmi.power(s,a.power);
  if('fault' in a)Gas.fault(s.channels[0],a.fault);
  if('input' in a)Gas.feed(s,'air',a.input,0);
  if('feed' in a)Gas.feed(s,a.feed,a.feed==='pgs'?PGS:0,0);
  if(a.pc){GasHmi.pc(s,...a.pc);if(a.pc[0]==='open')pcOpen=true}
  if(a.wait>=30)act.skip();else if(a.wait)for(let i=0;i<a.wait*10;i++)tick(s,.1);
  restart();update(0);
 }
 function stopDemo(){if(demo){demo=null;GasHmi.up(get())}}
 const tell=(a,s)=>!a?'':a.k?(s.poly?POLY:ZONE)[a.k]+(a.hold?' удерживать '+a.hold+' с':' коротко'):a.pc?'окно «ПК»':a.feed==='png'?'кнопка «ПНГ»':a.feed==='pgs'?'кнопка «ПГС»':'feed' in a?'отключите газ':'power' in a?'кнопка «Питание»':'input' in a?'ползунок: '+a.input:'fault' in a?'кнопка под прибором':a.wait>=30?'«+1 мин»':'ждём';

 function advance(dt){
  const s=get();
  if(!s.paused){
   const n=Math.max(1,Math.ceil(dt/.05));
   for(let i=0;i<n;i++){
    tick(s,dt/n);
    if(demo&&(demo.left-=dt/n*(s.slow?.25:1))<=0){demo=null;GasHmi.up(s)}
   }
  }else if(dt===0)GasLessons.step(s);
 }
 function draw(r,visible){
  const s=get(),h=s.h;
  const a=hint(s),L=s.lesson&&GasLessons.of(s.id).find(l=>l.id===s.lesson.id);
  if(s.lesson?.done&&!passed(s.id+'.'+L.id)){try{localStorage.setItem('cis.gas.'+s.id+'.'+L.id,'1')}catch{}steps=''}
  lessonList(s);
  if(!visible)return;
  pcOpen=s.led&&s.pc.on;
  face.hidden=pcOpen;pc.hidden=!pcOpen;
  if(face.dataset.id!==s.id){face.dataset.id=s.id;keys[0].textContent=s.poly?'OK':'✓';keys[1].textContent=s.poly?'▼M':'▼'}
  const st=L&&!s.lesson.done?L.steps[s.lesson.i]:null,done=!!s.lesson?.done,has=f=>!!L&&L.steps.some(f);
  $('guide').hidden=!L;$('guide').classList.toggle('ok',done);
  // Урок: на экране прибор, шаг и только нужные ему органы стенда.
  CIBook.flag('lesson',!!L);
  $('faultRow').hidden=!has(x=>'fault' in x);
  $('supply').hidden=!!L&&!L.own&&('input' in (st||{})||L.steps.every(x=>x.pose||'fault' in x||'input' in x));
  zeroKey.hidden=!s.poly||!!L&&!L.own&&!has(x=>x.key==='Z');
  $('relays').hidden=!!L&&L.id!=='relay'&&L.g!=='Газ и тревоги';
  for(const b of $('faultRow').children){mark(b,s.channels[0].fault===b.dataset.fault);b.classList.toggle('next',a?.fault===b.dataset.fault)}
  if(L){
   put($('guideTitle'),(done?'✓ ':'')+L.title);
   put($('guideCount'),done?'':s.lesson.i+1+' / '+L.steps.length);
   put($('guideText'),done?'Урок пройден.':st.seq?st.t.replace(/:.*/,':'):st.t);
   const left=st?.hold&&s.h.svc?Math.max(0,Math.ceil(st.hold-s.h.svc.gasT)):0;
   put($('guideTip'),!st||st.pose||st.read?'':L.own?'Выполните шаг и нажмите «Готово»':left?'Осталось '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):s.led?'':tell(a,s));
   const after=!done&&!st.pose&&L.steps[s.lesson.i+1];
   put($('guideAfter'),after?'Дальше: '+after.t:'');$('guideAfter').hidden=!after;
   $('guidePrev').hidden=done||!s.lesson.i||!(L.own||L.steps[s.lesson.i-1].read);
   put($('guideNext'),done?'Следующий урок':L.own?'Готово':st.read?'Дальше':'Показать');
   $('guideNext').hidden=!!st?.ask;
  }
  drawStep(s,L);paint();
  const o=r.results[s.chosen],mA=num(o.current)+' мА',sig=s.led&&!st?.ask?GasSignals.of(s):null;
  $('now').hidden=!!st?.ask||pcOpen;
  put($('now'),sig?'Сейчас: '+sig.name.toLowerCase()+' · '+mA:L?'Выход '+mA:'Нажатие на '+(s.poly?'▲ ▼M OK':'✓ ▼ ▲')+' — магнитный ключ');
  $('now').title=sig?.see||'';
  for(const b of keys){
   b.classList.toggle('next',!!a&&a.k===b.dataset.key&&!demo);
   const held=h.key===b.dataset.key;b.classList.toggle('held',held);
   if(held){const k=b.dataset.key,st=GasHmi.screen(s).k,goal=s.poly?k==='Z'?PolyHmi.HOLD.zero:st==='main'&&k!=='E'?3:1:st==='main'&&b.dataset.key==='E'?5:2;b.style.setProperty('--p',h.fired?1:Math.min(1,h.held/goal).toFixed(3))}
  }
  for(const b of $('supply').children){
   const k=b.dataset.act;if(!k)continue;
   if(k==='pc')b.hidden=!s.led||!!L&&!L.own&&!has(x=>x.pc);
   if(k!=='skip')mark(b,k==='power'?s.power:k==='pc'?pcOpen:s.feed===k);
   b.classList.toggle('next',!!a&&!demo&&(k==='power'&&'power' in a||k===a.feed||a.feed==='air'&&k===s.feed||k==='skip'&&a.wait>=30||k==='pc'&&a.pc?.[0]==='open'));
  }
  for(const b of pc.querySelectorAll('[data-pc],[data-set]')){const c=a?.pc;b.classList.toggle('next',!!c&&(b.dataset.pc===c[0]&&(c[0]!=='test'||+b.dataset.v===c[1])||b.dataset.set===(c[0]==='set'?c[1].k:c[0])))}
  const horn=!s.dual||s.set.szo!=='ДА'?null:h.szo.fault||h.szo.p1||h.szo.p2||r.alarm>0||r.over||r.lost;
  const [f,p1,p2]=s.poly?['Неисправность','A1','A2']:['Авария','Порог 1','Порог 2'],chips=[[f,r.relays.fault],[p1,r.relays.p1],[p2,r.relays.p2]];if(horn!=null)chips.push(['СЗО',horn]);
  const line=JSON.stringify(chips);
  if($('relays').dataset.v!==line){$('relays').dataset.v=line;$('relays').replaceChildren(...[...(s.led?[['Статус',false,1]]:[]),...chips].map(([t,on,lamp])=>{const e=document.createElement('span');if(lamp)e.append(document.createElement('i'));e.append(t);e.classList.toggle('on',on);e.title=lamp?'Светодиод «Статус»':'Реле «'+t+'»';return e}))}
  $('relays').style.setProperty('--lamp',r.light);
  if(pcOpen)drawPc(s);
  else{
   const v=GasHmi.screen(s),key=JSON.stringify([s.id,v,r.leds,r.light,s.time%1<.6]);
   if(key!==shown){shown=key;gasFace(ink,s,r)}
   const say=s.poly?PolyHmi.say(v):s.led?'Светодиодная индикация':v.k==='list'?v.title+': '+v.rows[v.i].n+' '+v.rows[v.i].v:v.k==='ask'?(v.text||'Измерение')+' '+v.opts[v.i]:v.k==='edit'?v.title+' '+v.chars:v.k==='main'?v.rows.map(x=>x.gas+' '+(x.lost?'нет связи':x.v+' '+x.unit)).join(', '):v.text||v.k;
   if(ink.ariaLabel!==say)ink.ariaLabel=say;
  }
 }
 return {advance,draw,start,reset(){stopDemo();shown=steps=drawn='';pcOpen=false}};
}
