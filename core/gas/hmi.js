// Панель газоанализатора: магнитный ключ, экраны и меню. Без DOM, время — модельное.
// Структура меню и приёмы работы ключом — РЭ АТОМ v1.7, разд. 13–14, и РЭ ЭРИС Advant v1.0, разд. 15–16.
// ДГС ЭРИС-210 без экрана: последовательности ключа и ПО на ПК — РЭ v8.6, разд. 16.
// Клавиши: E — «Ввод», D — вниз, U — вверх.
const GasHmi=(()=>{
 const G=typeof Gas==='object'?Gas:require('./model');
 const PINK='#ff5fd0',CYAN='#35d8ff',BLUE='#3f7bff',GREEN='#41ff9a';
 const fmt=(v,d=1)=>v.toFixed(d);
 const UNITS={'%НКПР':1,'%об.':.044,'мг/м³':293.5},CO={'мг/м³':1,'ppm':.859};
 const GASES={'МЕТАН':'CH₄','ПРОПАН':'C₃H₈','ГЕКСАН':'C₆H₁₄'};
 // АТОМ: заводской пароль 1, ввод с правого разряда — по практике эксплуатации. В РЭ v1.7 указан пароль 0000.
 const defaults=s=>({pass:s.id==='atom'?'0001':'0000',graph:s.dual?5:1,anim:'ВКЛ',sleep:'ВЫКЛ',iInit:2,iServ:3,hart:s.dual?2:0,gas:'МЕТАН',info:'ВЫКЛ',
  addr:1,baud:'9600',parity:'НЕТ',stop:'1',szo:'НЕТ',unit:s.channels.map((c,i)=>i?'мг/м³':'%НКПР'),two:s.channels.map(()=>'ВЫКЛ'),unit2:s.channels.map((c,i)=>i?'ppm':'%об.')});
 function init(s){
  s.set=defaults(s);
  s.h={view:'main',key:null,held:0,fired:false,stack:[],edit:null,ask:null,note:null,svc:null,seq:'',seqT:0,idle:0,open:false,sleep:false,after:null,log:[],hist:s.channels.map(()=>[]),histT:0,slide:0,szo:{f:false,p1:false,p2:false},hours:s.dual?103:1259};
  s.pc={on:false,port:'COM3',addr:1,stage:'off',mode:null,msg:'Нет подключения',conc:50,test:4,measured:null,wait:0};
  return s;
 }
 const log=(s,k,o={})=>{s.h.log.push({k,t:s.time,...o});if(s.h.log.length>200)s.h.log.shift()};
 const factor=(s,i,unit)=>(i?CO:UNITS)[unit]??1;
 const dec=v=>v>=1000?0:v<10?2:1;
 function shown(s,i,second){
  const unit=second?s.set.unit2[i]:s.set.unit[i],k=factor(s,i,unit),v=s.channels[i].pv*k;
  return {v:fmt(v,dec(100*k)),unit};
 }

 // ---------- Построение меню. Узел: title, items(), svc?()
 const par=(n,v,lock)=>({n,v,lock,read:true});
 const sub=(n,make,lock)=>({n,lock,go:s=>push(s,make(),n)});
 const act=(n,go,v,lock)=>({n,v,go,lock});
 const back={n:'ВЫХОД',go:s=>pop(s)};
 // Число: формат «000.0», минимум и максимум.
 function num(n,mask,min,max,get,set,lock){
  const d=(mask.split('.')[1]||'').length,text=()=>get().toFixed(d);
  return {n,v:text,lock,go:s=>{s.h.edit={n,kind:'num',mask,chars:get().toFixed(d).padStart(mask.length,'0'),pos:0,min,max,save:v=>{set(v);log(s,'save',{n,v})}}}};
 }
 const pick=(n,options,get,set,lock,hold=2)=>({n,v:get,lock,go:s=>{s.h.edit={n,kind:'pick',options,i:Math.max(0,options.indexOf(get())),hold,save:v=>{if(set(v)===false)return;log(s,'save',{n,v})}}}});
 function push(s,node,name){node.name=name;node.i=0;s.h.stack.push(node);s.h.slide=.16;if(node.enter)node.enter()}
 function pop(s){
  const h=s.h,node=h.stack.pop();node?.leave?.();h.slide=.16;
  if(!h.stack.length){h.view='main';h.open=false;log(s,'closed')}
 }
 const items=node=>[...node.items(),back];
 const ask=(s,o)=>{s.h.ask={i:0,t:0,...o}};
 const note=(s,text,t=2,then)=>{s.h.note={text,t,then}};

 const word=s=>s.id==='advant'?'СЕНСОРА':'ДАТЧИКА';
 const nodeCal=s=>({title:'КАЛИБРОВКА',items:()=>s.dual?
  [...s.channels.map((c,i)=>sub('СЕНСОР '+(i+1),()=>({title:'СЕНСОР '+(i+1)+' '+c.gas,items:()=>[
    act('КАЛИБРОВКА НУЛЯ',()=>startZero(s,[i]),'',1),act('КАЛИБРОВКА ДИАПАЗОНА',()=>startSpan(s,[i]),'',1),sub('ТЕСТ',()=>testSensor(s,i))]}))),
   act('КАЛИБРОВКА НУЛЯ',()=>startZero(s,[0,1]),'',1),act('КАЛИБРОВКА ДИАПАЗОНА',()=>startSpan(s,[0,1]),'',1)]:
  [act('КАЛИБРОВКА НУЛЯ',()=>startZero(s,[0]),'',1),act('КАЛИБРОВКА ДИАПАЗОНА',()=>startSpan(s,[0]),'',1)]});
 const amps=(s,k)=>s.dual?(k==='zero'?2.6:3.4):s.led?(k==='zero'?2.6:3.4):s.set.iServ;
 function service(s,k,ch){
  const lamp={zero:[PINK,'single'],span:[PINK,'double'],i4:[CYAN,'single'],i20:[CYAN,'double'],enter:[GREEN,'fast'],exit:[PINK,'fast'],save:[BLUE,'on']}[k];
  s.lamp=lamp?{color:lamp[0],mode:lamp[1]}:null;
  s.channels.forEach((c,i)=>{c.force=ch.includes(i)?(k==='i4'?4:k==='i20'?20:k==='save'?1:k==='enter'?s.set.iServ:k==='exit'?c.force:amps(s,k)):null});
 }
 function release(s){s.lamp=null;for(const c of s.channels)c.force=null}
 function startZero(s,ch){
  ask(s,{q:'zero-start',text:'ЗАПУСТИТЬ ПРОЦЕДУРУ КАЛИБРОВКИ '+word(s)+'?',opts:['НЕТ','ДА'],pick:i=>{
   if(!i){s.h.ask=null;return}
   service(s,'zero',ch);
   ask(s,{q:'zero-gas',text:'ПОДАЙТЕ НУЛЕВОЙ ГАЗ',opts:['ОТМЕНА','ДАЛЕЕ'],cancel:()=>release(s),pick:j=>{
    if(!j)return stop(s);
    ask(s,{q:'zero-wait',live:ch,opts:['ОТМЕНА','СОХРАНИТЬ'],min:30,cancel:()=>release(s),pick:n=>{
     if(!n)return stop(s);
     const ok=ch.map(i=>G.zero(s.channels[i])).every(Boolean);
     finish(s,'zero',{ch,ok,gas:s.feed,wait:s.h.ask.t,via:'menu'});
    }});
   }});
  }});
 }
 function startSpan(s,ch){
  ask(s,{q:'span-start',text:'ЗАПУСТИТЬ ПРОЦЕДУРУ КАЛИБРОВКИ '+word(s)+'?',opts:['НЕТ','ДА'],pick:i=>{
   if(!i){s.h.ask=null;return}
   service(s,'span',ch);
   const conc=ch.map(i=>s.channels[i].conc);
   const field=k=>{s.h.edit={n:'КОНЦЕНТРАЦИЯ '+s.channels[ch[k]].gas,kind:'num',quick:true,mask:'000.0',chars:conc[k].toFixed(1).padStart(5,'0'),pos:0,min:.1,max:100,save:v=>{conc[k]=v}}};
   ask(s,{q:'span-conc',text:'ВВЕДИТЕ КОНЦЕНТРАЦИЮ ПОДАВАЕМОГО ГАЗА',opts:[...ch.map((c,k)=>()=>fmt(conc[k])+' '+s.channels[c].unit),'ДАЛЕЕ'],cancel:()=>release(s),pick:j=>{
    if(j<ch.length)return field(j);
    ask(s,{q:'span-gas',text:'ПОДАЙТЕ ЭТАЛОННЫЙ ГАЗ',opts:['ОТМЕНА','ДАЛЕЕ'],cancel:()=>release(s),pick:j=>{
     if(!j)return stop(s);
     ask(s,{q:'span-wait',live:ch,opts:['ОТМЕНА','СОХРАНИТЬ'],min:30,cancel:()=>release(s),pick:n=>{
      if(!n)return stop(s);
      const ok=ch.map((i,k)=>G.span(s.channels[i],conc[k])).every(Boolean);
      finish(s,'span',{ch,ok,gas:s.feed,conc,input:ch.map(i=>s.channels[i].input),wait:s.h.ask.t,via:'menu'});
     }});
    }});
   }});
  }});
 }
 const stop=s=>{release(s);s.h.ask=null};
 function finish(s,k,o){
  s.h.ask=null;log(s,k,o);
  if(!o.ok&&s.id==='atom')for(const i of o.ch)s.channels[i].force=20.5;
  note(s,o.ok?'ЗАВЕРШЕНИЕ КАЛИБРОВКИ '+word(s):'ОШИБКА КАЛИБРОВКИ. ПРОВЕРЬТЕ ГАЗ',3,()=>release(s));
 }
 // Калибровка токового выхода: прибор держит 4 или 20 мА, в меню вводят показание мультиметра.
 function trim(s,i,k){
  const c=s.channels[i],nominal=k==='i4'?4:20;
  ask(s,{q:k+'-start',text:'ЗАПУСТИТЬ КАЛИБРОВКУ ТОКОВОГО ВЫХОДА, '+nominal+' мА?',opts:['НЕТ','ДА'],pick:j=>{
   if(!j){s.h.ask=null;return}
   s.h.ask=null;let got=nominal;service(s,k,[i]);
   push(s,{title:'КАЛИБРОВКА '+nominal+' мА',trim:k,leave:()=>release(s),items:()=>[
    par('ПОДАЧА, мА',()=>nominal.toFixed(2)),num('ИЗМЕРЕНИЕ, мА','00.00',1,25,()=>got,v=>{got=v}),
    act('СОХРАНИТЬ',()=>{
     const before=G.observe(s).results[i].current;
     if(k==='i4')c.dac.t4-=got-4;else c.dac.t20-=got-20;
     log(s,k,{ch:[i],got,before,ok:Math.abs(got-before)<.02});
     note(s,'ЗАВЕРШЕНИЕ КАЛИБРОВКИ ТОКОВОГО ВЫХОДА',3,()=>pop(s));
    })]},'КАЛИБРОВКА т.'+nominal+' мА');
  }});
 }
 function nodeThreshold(s,i,n){
  const c=s.channels[i],p='p'+n,h='h'+n,d='d'+n,low='low'+n;
  return {title:'ПОРОГ '+n+' '+c.gas+', '+c.unit,items:()=>[
   num('ПОРОГ','000.0',0,100,()=>c[p],v=>{c[p]=v}),num('ГИСТЕРЕЗИС','00.0',0,20,()=>c[h],v=>{c[h]=v}),
   pick('ОБРАБОТКА',['ПРЕВЫШ.','ПОНИЖ.'],()=>c[low]?'ПОНИЖ.':'ПРЕВЫШ.',v=>{c[low]=v==='ПОНИЖ.'}),
   num('ЗАДЕРЖ.ОБРАБ., с','00',0,60,()=>c[d],v=>{c[d]=v})]};
 }
 const nodeOut=(s,i)=>({title:'АНАЛОГОВЫЙ ВЫХОД'+(s.dual?' '+(i+1):''),items:()=>[
  act('КАЛИБРОВКА т.4 мА',()=>trim(s,i,'i4'),'',s.dual?0:1),act('КАЛИБРОВКА т.20 мА',()=>trim(s,i,'i20'),'',s.dual?0:1),
  num('Iout.20мА','000.0',10,100,()=>s.channels[i].i20,v=>{s.channels[i].i20=v}),
  par('ТОК ИНИЦ., мА',()=>s.set.iInit.toFixed(2)),s.dual?par('ТОК ОБСЛ., мА',()=>s.set.iServ.toFixed(2)):num('ТОК ОБСЛ., мА','0.00',1.5,3.9,()=>s.set.iServ,v=>{s.set.iServ=v})]});
 const both=(s,name,make)=>s.dual?{title:name,items:()=>s.channels.map((c,i)=>sub(name.split(' ')[0]==='АНАЛОГОВЫЙ'||name.startsWith('ТЕСТ')?'АНАЛОГ.ВЫХОД '+(i+1):'КАНАЛ '+(i+1),()=>make(i)))}:make(0);
 function nodeOutTest(s,i){
  let set=s.dual?4:3;const c=s.channels[i];
  return {title:'ТЕСТ АНАЛОГ.ВЫХОДА'+(s.dual?' '+(i+1):''),enter:()=>{c.force=set},leave:()=>{c.force=null},items:()=>[
   num('УСТАНОВКА, мА','00.00',3,20,()=>set,v=>{set=v;c.force=v;log(s,'atest',{ch:i,v})}),
   par('ИЗМЕРЕНИЯ, мА',()=>c.force==null?'—':G.observe(s).results[i].current.toFixed(2)),
   ...(s.dual?[par('НАПРЯЖЕНИЕ, В',()=>(G.observe(s).results[i].current*.5).toFixed(2)),par('НАГРУЗКА, Ом','500')]:[])]};
 }
 function testSensor(s,i){
  const ok=()=>s.channels[i].fault!=='sensor';
  return {title:'ТЕСТ СЕНСОРА '+(i+1),items:()=>[par('СВЯЗЬ',()=>ok()?'100 %':'НЕТ'),par('ПИТАНИЕ',()=>ok()?'НОРМА':'—'),par('АЦП',()=>ok()?'НОРМА':'—'),par('ПАМЯТЬ',()=>ok()?'НОРМА':'—')]};
 }
 function displayTest(s){s.h.view='test';s.h.testT=0}
 function factory(s,what,then){
  ask(s,{q:'factory',text:'ЗАГРУЗИТЬ ЗАВОДСКИЕ НАСТРОЙКИ '+what+'?',opts:['НЕТ','ДА'],pick:i=>{
   s.h.ask=null;if(!i)return;
   note(s,'ЗАГРУЗКА ЗАВОДСКИХ НАСТРОЕК',3,()=>{then();log(s,'factory',{what})});
  }});
 }
 function resetSettings(s){
  s.set=defaults(s);s.h.open=true;
  resetChannel(s,0,true);if(s.dual)resetChannel(s,1,true);
 }
 function resetChannel(s,i,keep){
  const c=s.channels[i],d=G.init(s.id).channels[i];
  for(const k of ['gas','unit','p1','p2','h1','h2','d1','d2','low1','low2','i20','span'])c[k]=d[k];
  if(!keep){c.cal={zero:0,gain:1};c.conc=50}
 }
 function nodeAccess(s){
  return {title:'ДОСТУП',items:()=>[act('ИЗМЕНИТЬ ПАРОЛЬ',()=>{s.h.edit={n:'ВВЕДИТЕ НОВЫЙ ПАРОЛЬ',kind:'num',text:true,mask:'0000',chars:s.set.pass,pos:s.id==='atom'?3:0,right:s.id==='atom',save:v=>{s.set.pass=v;log(s,'pass',{v})}}},()=>'****')]};
 }
 function nodeInfo(s){
  const c=s.channels[0],status=i=>()=>G.observe(s).results[i].lost?'ОБРЫВ':G.observe(s).results[i].alarm?'ПОРОГ '+G.observe(s).results[i].alarm:'ИЗМЕРЕНИЕ';
  if(!s.dual)return {title:'ИНФОРМАЦИЯ',items:()=>[
   sub('ИНФОРМАЦИЯ О ДАТЧИКЕ',()=>({title:'О ДАТЧИКЕ',items:()=>[par('ЗАВ.№','AT0000001'),par('ТИП','ATOM'),par('HW v.','1.07'),par('SW v.','4.03'),par('ДИАП.ИЗМ.','0.0/100.0'),
    num('ДИАП.ПОК.','000.0',20,100,()=>c.span,v=>{c.span=v},1),par('ЕД.ИЗМЕР.','%НКПР'),par('ЕД.ПОКАЗ.',()=>s.set.unit[0]),par('КОНЦ.КАЛИБ.',()=>fmt(c.conc)),par('НАРАБОТКА, ч',()=>''+s.h.hours),par('СТАТУС',status(0))]})),
   sub('ИНФОРМАЦИЯ О СЕНСОРЕ',()=>({title:'О СЕНСОРЕ',items:()=>[par('ЗАВ.№','0000001'),par('ТИП','IR'),par('ЕД.ИЗМЕР.','%НКПР'),par('ДИАП.ИЗМ.','0.0/100.0'),par('ТЕК.КОНЦ.',()=>c.fault==='sensor'?'—':fmt(c.pv))]})),
   sub('ДИАГНОСТИКА',()=>({title:'ДИАГНОСТИКА',items:()=>[par('Iout, мА',()=>G.observe(s).results[0].current.toFixed(2))]}))]};
  const power=[['Uпит, В','23.3'],['U3.3, В','3.3'],['U5.0, В','5.1'],['ТЕМПЕР., °C','33.0']];
  return {title:'ИНФОРМАЦИЯ',items:()=>[
   sub('ИНФОРМАЦИЯ О ДАТЧИКЕ',()=>({title:'О ДАТЧИКЕ',items:()=>[par('ЗАВ.№','ER0000001'),par('ТИП','ADVANT 2'),par('HW v.','0.00'),par('SW v.','1.06'),par('НАРАБОТКА, ч',()=>''+s.h.hours),par('РЕЛЕ','ЕСТЬ'),par('СЗО',()=>s.set.szo==='ДА'?'ЕСТЬ':'НЕТ'),
    ...s.channels.map((c,i)=>sub('КАНАЛ '+(i+1),()=>({title:'КАНАЛ '+(i+1)+' '+c.gas,items:()=>[par('ДИАП.ИЗМ.','0.0/100.0'),par('ДИАП.ПОК.','0.0/'+fmt(c.span)),par('ЕД.ИЗМ.',i?'мг/м³':'%НКПР'),par('КОНЦ.КАЛИБР.',()=>fmt(c.conc)),par('СТАТУС',status(i))]}))),
    act('ОБНОВИТЬ ПО',()=>{},'','f')]})),
   ...s.channels.map((c,i)=>sub('СЕНСОР '+(i+1),()=>({title:'СЕНСОР '+(i+1),items:()=>[par('ЗАВ.№','000000'+(i+1)),par('ТИП',i?'EC CO':'IR CH₄'),par('ЕД.ИЗМЕР.',i?'мг/м³':'%НКПР'),par('ДИАП.ИЗМ.','0.0/100.0'),
    par('АЦП',()=>''+Math.round(3500+20*(c.raw*c.err.gain+c.err.zero))),par('ТЕК.КОНЦЕНТ.',()=>c.fault==='sensor'?'—':fmt(c.pv)),par('МОЛЯРНАЯ МАССА',i?'28.0':'16.0'),par('НАРАБОТКА, ч',()=>''+s.h.hours)]}))),
   sub('ДИАГНОСТИКА',()=>({title:'ДИАГНОСТИКА',items:()=>[sub('ДАТЧИК',()=>({title:'ПИТАНИЕ ДАТЧИКА',items:()=>power.map(p=>par(...p))})),
    ...s.channels.map((c,i)=>sub('КАНАЛ '+(i+1),()=>({title:'КАНАЛ '+(i+1),items:()=>[par('U3.3, В','3.2'),par('U5.0, В','4.9'),par('Iout, мА',()=>G.observe(s).results[i].current.toFixed(2)),par('Rout, Ом','500')]})))]}))]};
 }
 function nodeMeasure(s){
  const one=i=>{
   const c=s.channels[i],set=(k,v)=>{s.set[k][i]=v},units=Object.keys(i?CO:UNITS);
   if(!s.dual)return {title:'НАСТРОЙКА ДАТЧИКА',items:()=>[
    pick('ЕД.ПОК.',units,()=>s.set.unit[0],v=>set('unit',v)),
    pick('ГАЗ',Object.keys(GASES),()=>s.set.gas,v=>{s.set.gas=v;c.gas=GASES[v]},0,3),
    num('ДИАП.ПОК.','000.0',20,100,()=>c.span,v=>{c.span=v}),
    pick('ОТОБР.2-е КОНЦ.',['ВЫКЛ','ВКЛ'],()=>s.set.two[0],v=>set('two',v)),pick('ЕД.ПОК.2',units,()=>s.set.unit2[0],v=>set('unit2',v)),
    pick('ИНФОРМ.КАН.',['ВЫКЛ','ВКЛ'],()=>s.set.info,v=>{s.set.info=v})]};
   return {title:'СЕНСОР '+(i+1)+' '+c.gas,items:()=>[
    act('ЕД.ИЗМЕРЕНИЯ',()=>{},()=>s.set.unit[i],'f'),pick('ОТОБР.2-Е КОНЦ.',['ВЫКЛ','ВКЛ'],()=>s.set.two[i],v=>set('two',v)),
    sub('НАСТРОЙКА ПОРОГА 1',()=>nodeThreshold(s,i,1)),sub('НАСТРОЙКА ПОРОГА 2',()=>nodeThreshold(s,i,2))]};
  };
  return s.dual?{title:'ИЗМЕРЕНИЯ',items:()=>s.channels.map((c,i)=>sub('СЕНСОР '+(i+1),()=>one(i)))}:one(0);
 }
 function nodeInterfaces(s){
  return {title:'ИНТЕРФЕЙСЫ',items:()=>[
   sub('ДИСПЛЕЙ',()=>({title:'НАСТРОЙКА ДИСПЛЕЯ',items:()=>[num('ГРАФИК.ИНТ., с','00',1,60,()=>s.set.graph,v=>{s.set.graph=v;s.h.hist.forEach(h=>h.length=0)}),
    pick('АНИМАЦИЯ МЕНЮ',['ВКЛ','ВЫКЛ'],()=>s.set.anim,v=>{s.set.anim=v}),...(s.dual?[]:[pick('АВТООТКЛЮЧЕНИЕ',['ВЫКЛ','ВКЛ'],()=>s.set.sleep,v=>{s.set.sleep=v})])]})),
   ...(s.dual?[]:[sub('ПОРОГИ',()=>({title:'НАСТРОЙКА ПОРОГОВ',items:()=>[1,2].map(n=>({...sub('ПОРОГ '+n,()=>nodeThreshold(s,0,n),1),v:()=>fmt(s.channels[0]['p'+n])}))}))]),
   sub('АНАЛОГОВЫЙ ВЫХОД',()=>both(s,'АНАЛОГОВЫЙ ВЫХОД',i=>nodeOut(s,i))),
   sub('HART',()=>({title:'НАСТРОЙКА HART',items:()=>[num('HART АДРЕС','00',0,63,()=>s.set.hart,v=>{s.set.hart=v})]})),
   ...(s.dual?[sub('RS485',()=>({title:'НАСТРОЙКА RS485',items:()=>[num('СЕТЕВОЙ АДРЕС','000',1,247,()=>s.set.addr,v=>{s.set.addr=v}),
    pick('СКОРОСТЬ',['2400','4800','9600','19200','38400','57600','115200'],()=>s.set.baud,v=>{s.set.baud=v}),pick('ПАРИТЕТ',['НЕТ','ЧЕТ','НЕЧЕТ'],()=>s.set.parity,v=>{s.set.parity=v}),pick('СТОП-БИТ',['1','2'],()=>s.set.stop,v=>{s.set.stop=v})]}))]:
    [pick('BLUETOOTH',['НЕТ','ЕСТЬ'],()=>'НЕТ',v=>{if(v==='ЕСТЬ')note(s,'МОДУЛЬ BLUETOOTH НЕ УСТАНОВЛЕН');return false})])]};
 }
 function nodeSetup(s){
  return {title:'НАСТРОЙКА',items:()=>[
   ...(s.dual?[sub('СЕНСОРЫ',()=>({title:'СЕНСОРЫ',items:()=>[act('ПОИСК',()=>note(s,'ПОИСК СЕНСОРОВ',3,()=>{const n=s.channels.filter(c=>c.fault!=='sensor').length;log(s,'search',{n});note(s,'НАЙДЕНО СЕНСОРОВ: '+n)}),'>>>'),
     ...s.channels.map((c,i)=>par('СЕНСОР '+(i+1),()=>c.fault==='sensor'?'НЕТ':i?'EC CO':'IR CH₄')),act('СОХРАНИТЬ',()=>{log(s,'sensors');note(s,'СОХРАНЕНО')})]}),1)]:[]),
   sub('ИЗМЕРЕНИЯ',()=>nodeMeasure(s),1),sub('ИНТЕРФЕЙСЫ',()=>nodeInterfaces(s)),sub('ДОСТУП',()=>nodeAccess(s),1),
   sub('ЗАВОД.НАСТРОЙКИ',()=>({title:'ЗАВОД.НАСТРОЙКИ',items:()=>s.dual?
    [act('ДАТЧИК',()=>factory(s,'ДАТЧИКА',()=>resetSettings(s))),...s.channels.map((c,i)=>act('КАНАЛ '+(i+1),()=>factory(s,'КАНАЛА',()=>resetChannel(s,i))))]:
    [act('ВОССТАНОВИТЬ ДАТЧИК',()=>factory(s,'ДАТЧИКА',()=>resetSettings(s))),act('ВОССТАНОВИТЬ СЕНСОР',()=>factory(s,'СЕНСОРА',()=>resetChannel(s,0)))]}),1)]};
 }
 function nodeTests(s){
  const toggle=(n,box,k,kind)=>act(n,()=>{if(kind==='szo'&&s.set.szo!=='ДА')return note(s,'СЗО НЕ ПОДКЛЮЧЕН');box()[k]=!box()[k];log(s,kind,{k,v:box()[k]})},()=>box()[k]?'ВКЛ':'ВЫКЛ');
  const relays=()=>({title:'ТЕСТ РЕЛЕ',enter:()=>{s.relayTest={fault:false,p1:false,p2:false}},leave:()=>{s.relayTest=null},
   items:()=>[['АВАРИЯ','fault'],['ПОРОГ 1','p1'],['ПОРОГ 2','p2']].map(([n,k])=>toggle(n,()=>s.relayTest||{},k,'relay'))});
  const horn=()=>({title:'ТЕСТ СЗО',leave:()=>{s.h.szo={fault:false,p1:false,p2:false}},items:()=>[pick('НАЛИЧИЕ СЗО',['НЕТ','ДА'],()=>s.set.szo,v=>{s.set.szo=v}),
   ...[['АВАРИЯ','fault'],['ПОРОГ 1','p1'],['ПОРОГ 2','p2']].map(([n,k])=>toggle(n,()=>s.h.szo,k,'szo'))]});
  return {title:'ТЕСТИРОВАНИЕ',items:()=>[
   ...(s.dual?[sub('ТЕСТ РЕЛЕ',relays)]:[]),sub('ТЕСТ АНАЛОГ.ВЫХОДА',()=>both(s,'ТЕСТ АНАЛОГ.ВЫХОДА',i=>nodeOutTest(s,i))),
   ...(s.dual?[sub('ТЕСТ СЗО',horn)]:[]),act('ТЕСТ ДИСПЛЕЯ',()=>displayTest(s)),
   ...(s.dual?[sub('ТЕСТ ДАТЧИКА',()=>({title:'ТЕСТ ДАТЧИКА',items:()=>[par('ПИТАНИЕ','НОРМА'),par('ПАМЯТЬ','НОРМА'),par('ТОКОВЫЙ ВЫХОД',()=>s.channels.some(c=>c.fault==='loop')?'ОБРЫВ':'НОРМА'),par('РЕЛЕ СВЯЗЬ','100 %')]})),
    ...s.channels.map((c,i)=>sub('ТЕСТ СЕНСОРА '+(i+1),()=>testSensor(s,i)))]:[])]};
 }
 const root=s=>({title:'МЕНЮ',items:()=>[sub('ИНФОРМАЦИЯ',()=>nodeInfo(s)),sub('КАЛИБРОВКА',()=>nodeCal(s)),sub('НАСТРОЙКА',()=>nodeSetup(s)),sub('ТЕСТИРОВАНИЕ',()=>nodeTests(s))]});

 // ---------- Ключ
 const live=s=>s.power&&s.phase==='run';
 function down(s,k){
  const h=s.h;if(h.key)return;
  h.key=k;h.held=0;h.fired=false;h.idle=0;
  if(h.sleep){h.sleep=false;h.fired=true}
 }
 function up(s){
  const h=s.h,k=h.key;if(!k)return;
  h.key=null;h.idle=0;
  if(!h.fired&&live(s))tap(s,k);
  h.held=0;h.fired=false;
 }
 function choose(s,item){
  if(!item.go)return;
  if(item.lock&&(item.lock==='f'||!s.h.open)){
   s.h.edit={n:item.lock==='f'?'ПАРОЛЬ ИЗГОТОВИТЕЛЯ':'ВВЕДИТЕ ПАРОЛЬ',kind:'num',text:true,pass:true,mask:'0000',chars:'0000',pos:s.id==='atom'?3:0,right:s.id==='atom',quick:false,save:v=>{
    if(item.lock==='f'||v!==s.set.pass)return note(s,'НЕВЕРНЫЙ ПАРОЛЬ');
    s.h.open=true;item.go(s);
   }};
  }else item.go(s);
 }
 function save(s){
  const h=s.h,e=h.edit,v=e.kind==='pick'?e.options[e.i]:e.text?e.chars:+e.chars;
  if(e.kind==='num'&&!e.text&&(v<e.min||v>e.max)){note(s,'ДОПУСТИМО '+e.min+'…'+e.max);return}
  h.edit=null;e.save(v);
 }
 function tap(s,k){
  const h=s.h;
  if(s.led||h.svc)return magnet(s,k);
  if(h.note||h.view==='test')return;
  if(h.edit){
   const e=h.edit;
   if(k==='E'){if(e.quick)save(s);else h.edit=null}
   else if(e.kind==='pick')e.i=(e.i+(k==='D'?1:e.options.length-1))%e.options.length;
   else{const d=(+e.chars[e.pos]+(k==='U'?1:9))%10;e.chars=e.chars.slice(0,e.pos)+d+e.chars.slice(e.pos+1)}
   return;
  }
  if(h.ask){
   const a=h.ask,n=a.opts.length;
   if(k==='E'){
    if(a.min&&a.i===n-1&&a.t<a.min)return note(s,'НЕ МЕНЕЕ '+a.min+' с',1.5);
    a.pick(a.i);
   }else a.i=(a.i+(k==='D'?1:n-1))%n;
   return;
  }
  if(h.view==='menu'){
   const node=h.stack.at(-1),list=items(node);
   if(k==='E')choose(s,list[node.i]);
   else node.i=(node.i+(k==='D'?1:list.length-1))%list.length;
   return;
  }
  if(h.view==='graph'||h.view==='info'){if(k==='E'||k===(h.view==='graph'?'D':'U'))h.view='main';return}
  if(k==='D'){h.view='graph';log(s,'graph')}
  if(k==='U'){h.view='info';log(s,'info')}
 }
 function shift(e,d){let i=e.pos;do i=(i+d+e.chars.length)%e.chars.length;while(e.chars[i]==='.');e.pos=i}
 function holding(s){
  const h=s.h,k=h.key,t=h.held;
  if(!live(s)||h.note||h.view==='test')return;
  const fire=()=>{h.fired=true};
  if(s.led||h.svc)return;
  if(h.edit){
   if(k==='E'&&t>=(h.edit.hold||2)){fire();if(h.edit.quick)h.edit=null;else save(s)}
   else if(k!=='E'&&t>=2){fire();if(h.edit.kind==='num')shift(h.edit,k==='D'?1:-1)}
   return;
  }
  if(h.ask){if(k==='E'&&t>=2){fire();h.ask.cancel?.();h.ask=null}return}
  if(h.view==='menu'){if(k==='E'&&t>=2){fire();pop(s)}return}
  if(h.view==='main'&&k==='E'&&t>=5){fire();h.view='menu';h.open=false;h.stack=[];push(s,root(s),'МЕНЮ');log(s,'menu')}
 }

 // ---------- Калибровка магнитным ключом без меню: АТОМ и ДГС ЭРИС-210
 function magnet(s,k){
  const h=s.h,v=h.svc;
  if(s.pc.mode)return;
  if(!v){
   h.seq=(h.seq+k).slice(-5);h.seqT=0;
   if(h.seq==='UEUDE'){h.seq='';phase(s,'enter-span',3)}
   return;
  }
  if(v.k==='zero'||v.k==='span'){
   v.idle=0;
   if(k==='E')return phase(s,'exit',2);
   if(k==='U'&&v.k==='zero'&&!s.led)return phase(s,'span');
   if(k==='D'){
    const c=s.channels[0],ok=v.k==='zero'?G.zero(c):G.span(c,c.conc);
    log(s,v.k,{ch:[0],ok,gas:s.feed,wait:v.gasT,conc:[c.conc],input:[c.input],via:'magnet'});
    phase(s,'save',5,v.k,ok);
   }
  }
 }
 function phase(s,k,t=0,next,ok=true){
  s.h.svc={k,t,next,idle:0,gasT:0,ok};
  service(s,k==='enter-span'?'enter':k,[0]);
  if(k==='save'&&!s.led)s.channels[0].force=s.set.iServ;
  if(k==='save'&&!ok){s.lamp={color:'#ffcd32',mode:'fast'};if(!s.led)s.channels[0].force=20.5}
 }
 function stepMagnet(s,dt){
  const h=s.h,v=h.svc;
  if(!v){
   h.seqT+=dt;if(h.seqT>10)h.seq='';
   return;
  }
  if(v.t>0){
   v.t-=dt;if(v.t>0)return;
   if(v.k==='enter')phase(s,'zero');
   else if(v.k==='enter-span')phase(s,'span');
   else if(v.k==='save')phase(s,v.next);
   else if(v.k==='exit'){h.svc=null;release(s);log(s,'exit')}
   return;
  }
  if(h.key)return;
  // Время под газом считаем, пока подана нужная смесь.
  const right=v.k==='zero'?s.feed==='png':s.feed==='pgs';
  v.gasT=right?v.gasT+dt:0;
  v.idle=right?0:v.idle+dt;
  if(v.idle>=(v.k==='zero'?120:300))phase(s,'exit',2);
 }

 // ---------- «Конфигуратор» на ПК по RS-485 для ДГС ЭРИС-210
 const PC_ADDR=11;
 function pc(s,cmd,arg){
  const p=s.pc,c=s.channels[0];
  if(cmd==='open'){p.on=true;return}
  if(cmd==='close'){pc(s,'cancel');p.on=false;p.stage='off';p.msg='Нет подключения';return}
  if(cmd==='port'){p.port=arg;return}
  if(cmd==='addr'){p.addr=arg;return}
  if(cmd==='conc'){p.conc=arg;return}
  if(cmd==='measured'){p.measured=arg;return}
  if(cmd==='start'){
   if(!live(s)||p.port!=='COM15'||p.addr!==PC_ADDR){p.stage='off';p.msg='Нет ответа. Проверьте порт, адрес и питание';return}
   p.stage='run';p.msg='Связь установлена';log(s,'pc');return;
  }
  if(p.stage==='off'||!live(s))return;
  if(s.h.svc){p.msg='Прибор в режиме калибровки ключом';return}
  if(cmd==='cal'){p.stage='cal';p.mode=null;p.msg='Ничего не происходит';return}
  if(cmd==='main'){pc(s,'cancel');p.stage='run';p.msg='Связь установлена';return}
  if(cmd==='cancel'){if(p.mode)release(s);p.mode=null;p.wait=0;p.msg=p.stage==='cal'?'Ничего не происходит':p.msg;return}
  if(cmd==='set'){c[arg.k]=arg.v;log(s,'save',{n:arg.k,v:arg.v,via:'pc'});p.msg='Параметр записан';return}
  if(p.wait>0)return;
  if(cmd==='zero'||cmd==='span'){p.mode=cmd;service(s,cmd,[0]);p.gasT=0;p.msg=cmd==='zero'?'Ожидание подтверждения от пользователя':'Ожидание ввода данных от пользователя';return}
  if(cmd==='i4'||cmd==='i20'){p.mode=cmd;p.measured=cmd==='i4'?4:20;service(s,cmd,[0]);p.msg='Введите показание мультиметра';return}
  if(cmd==='test'){p.mode='test';p.test=arg;c.force=arg;s.lamp=null;log(s,'atest',{ch:0,v:arg});p.msg='Тест: '+arg.toFixed(2)+' мА';return}
  if(cmd==='go'&&p.mode&&p.mode!=='test'){p.wait=3;p.msg='Калибровка…'}
 }
 function stepPc(s,dt){
  const p=s.pc;if(!p.mode||s.h.svc)return;
  if(p.mode==='zero'||p.mode==='span')p.gasT=s.feed===(p.mode==='zero'?'png':'pgs')?p.gasT+dt:0;
  if(!(p.wait>0))return;
  p.wait-=dt;if(p.wait>0)return;
  const c=s.channels[0],k=p.mode;let ok=true;
  if(k==='zero')log(s,k,{ch:[0],ok:ok=G.zero(c),gas:s.feed,wait:p.gasT,via:'pc'});
  else if(k==='span')log(s,k,{ch:[0],ok:ok=G.span(c,p.conc),gas:s.feed,conc:[p.conc],input:[c.input],wait:p.gasT,via:'pc'});
  else{
   const before=G.observe(s).results[0].current;
   if(k==='i4')c.dac.t4-=p.measured-4;else c.dac.t20-=p.measured-20;
   log(s,k,{ch:[0],got:p.measured,before,ok:Math.abs(p.measured-before)<.02,via:'pc'});
  }
  p.mode=null;release(s);p.msg=ok?'Калибровка завершена':'Ошибка калибровки. Проверьте газ и концентрацию';
 }

 function drop(s){
  const h=s.h;if(h.remote)stopRemote(s,{bad:'прервана'});for(const n of h.stack.splice(0).reverse())n.leave?.();
  h.view='main';h.edit=h.ask=h.note=h.svc=null;h.open=false;h.key=null;h.sleep=false;h.seq='';release(s);
 }
 function power(s,on){
  if(on===s.power)return;
  drop(s);s.pc.mode=null;s.pc.wait=0;if(!on&&s.pc.stage!=='off'){s.pc.stage='off';s.pc.msg='Связь потеряна'}
  G.power(s,on);log(s,'power',{on});
 }
 // ---------- Команда с пульта стенда: стенд сам подаёт газ, ждёт 30 с и сохраняет результат.
 // Расчёт нуля и чувствительности тот же, что у калибровки из меню.
 const WAIT=30;
 function remote(s,k,arg){
  const h=s.h;h.result=null;
  if(!live(s))return {bad:'прибор ещё не в режиме измерения'};
  if(h.view!=='main'||h.svc||h.note||h.ask||h.edit||h.remote||s.pc.on)return {bad:'прибор занят, вернитесь в режим измерения'};
  if(k==='display'){displayTest(s);return}
  const ch=k==='zero'?s.channels.map((c,i)=>i):[s.chosen];
  h.remote={k,ch,t:0,arg};
  if(k==='relay'){s.relayTest={fault:true,p1:true,p2:true};return}
  if(k==='amp'){s.channels[s.chosen].force=arg;return}
  service(s,k,ch);
  G.feed(s,k==='zero'?'png':'pgs',k==='zero'?0:arg);
  if(!s.led)ask(s,{q:k+'-wait',live:ch,opts:['ОТМЕНА','СОХРАНИТЬ'],min:WAIT,cancel:()=>stopRemote(s,{bad:'отменена на приборе'}),pick:i=>{if(i)saveRemote(s);else stopRemote(s,{bad:'отменена на приборе'})}});
 }
 function stopRemote(s,result){
  const r=s.h.remote;s.h.remote=null;s.h.result=result;
  if(r.k==='relay')s.relayTest=null;
  if(r.k==='zero'||r.k==='span'){s.h.ask=null;G.feed(s,'air',0,r.ch[0])}
  release(s);
 }
 function saveRemote(s){
  const {k,ch,arg}=s.h.remote,ok=ch.map(i=>k==='zero'?G.zero(s.channels[i]):G.span(s.channels[i],arg)).every(Boolean);
  log(s,k,{ch,ok,gas:s.feed,wait:s.h.remote.t,conc:[arg],via:'remote'});
  stopRemote(s,ok?'завершена':{bad:'сигнал не похож на поданный газ'});
 }
 function stepRemote(s,dt){
  const r=s.h.remote;r.t+=dt;
  if(r.k==='relay'){if(r.t>=5)stopRemote(s,'реле возвращены в работу')}
  else if(r.k==='amp'){if(r.t>=6)stopRemote(s,'выход снова показывает концентрацию')}
  else if(r.t>=WAIT)saveRemote(s);
 }
 // Вызывается после Gas.step с тем же dt.
 function step(s,dt){
  if(s.paused)return;
  dt*=s.slow?.25:1;const h=s.h;
  if(h.key){h.held+=dt;if(!h.fired)holding(s)}
  if(!live(s)){return}
  h.slide=Math.max(0,h.slide-dt);
  if(h.note){h.note.t-=dt;if(h.note.t<=0){const f=h.note.then;h.note=null;f?.()}}
  if(h.ask)h.ask.t+=dt;
  if(h.view==='test'){h.testT+=dt;if(h.testT>7){h.view=h.stack.length?'menu':'main';log(s,'dtest')}}
  // Удержание «вниз» в режиме измерения: вход в калибровку нуля после того, как ключ убран.
  if(!s.dual&&!h.svc&&!s.pc.mode&&h.view==='main'&&h.key==='D'&&h.held>=2&&!h.fired){h.fired=true;h.after='zero'}
  if(h.after&&!h.key){h.after=null;phase(s,'enter',3)}
  if(!s.dual)stepMagnet(s,dt);
  if(s.led)stepPc(s,dt);
  if(h.remote)stepRemote(s,dt);
  h.idle=h.key||h.ask||h.note||h.svc?0:h.idle+dt;
  // 2 минуты без ключа — выход в измерение. Идущая процедура не прерывается.
  if(h.view!=='main'&&h.view!=='test'&&h.idle>120&&!h.stack.at(-1)?.trim){drop(s);log(s,'timeout')}
  const seen=G.observe(s);
  if(s.set.sleep==='ВКЛ'&&h.view==='main'&&h.idle>60&&!seen.alarm&&!seen.lost&&!seen.over)h.sleep=true;
  if(h.sleep&&(seen.alarm||seen.lost||seen.over||h.svc))h.sleep=false;
  h.histT+=dt;
  if(h.histT>=s.set.graph){h.histT%=s.set.graph;s.channels.forEach((c,i)=>{h.hist[i].push(c.fault==='sensor'?null:c.pv);if(h.hist[i].length>60)h.hist[i].shift()})}
 }

 // ---------- Описание экрана для отрисовки и подсказок
 function screen(s){
  const h=s.h,r=G.observe(s);
  if(!s.power||s.led||h.sleep)return {k:'off'};
  if(s.phase==='start')return {k:'start',text:s.dual?'ADVANT 2':'ATOM'};
  if(s.phase==='warm')return {k:'warm',text:'ИНИЦИАЛИЗАЦИЯ',p:s.phaseT/G.WARM};
  const top={bars:h.key?Math.min(5,Math.floor(h.held)+1):0,magnet:!!h.key};
  if(h.note)return {k:'note',text:h.note.text,...top};
  if(h.view==='test')return h.testT<5?{k:'test',p:h.testT/5,...top}:{k:'note',text:'ТЕСТ ЗАВЕРШЕН',...top};
  if(h.edit)return {k:'edit',title:h.edit.n,kind:h.edit.kind,chars:h.edit.kind==='pick'?h.edit.options[h.edit.i]:h.edit.chars,pos:h.edit.pos,quick:!!h.edit.quick,hold:h.edit.hold||2,...top};
  if(h.ask){
   const a=h.ask;
   return {k:'ask',q:a.q,text:a.text||'',opts:a.opts.map(o=>typeof o==='function'?o():o),i:a.i,
    live:a.live?.map(i=>({gas:s.channels[i].gas,v:fmt(s.channels[i].pv),unit:s.channels[i].unit,mv:fmt((s.channels[i].raw*s.channels[i].err.gain+s.channels[i].err.zero)*4+400,0)})),t:Math.floor(a.t),...top};
  }
  if(h.view==='menu'){
   const node=h.stack.at(-1);
   return {k:'list',title:node.title,i:node.i,slide:s.set.anim==='ВКЛ'?h.slide/.16:0,rows:items(node).map(x=>({n:x.n,v:typeof x.v==='function'?x.v():x.v||'',lock:!!x.lock&&(x.lock==='f'||!h.open)})),...top};
  }
  if(h.view==='graph')return {k:'graph',hist:h.hist,sec:s.set.graph,...top};
  const rows=s.channels.map((c,i)=>{const o=r.results[i];return {gas:c.gas,...shown(s,i),second:s.set.two[i]==='ВКЛ'?shown(s,i,true):null,lost:o.lost,over:o.over,alarm:o.alarm,part:Math.min(1,c.pv/c.span),marks:[c.p1/c.span,c.p2/c.span]}});
  if(h.view==='info')return {k:'info',rows:[['ТИП',s.dual?'ADVANT 2':'ATOM'],...s.channels.flatMap((c,i)=>[[c.gas+' П1/П2',fmt(c.p1)+'/'+fmt(c.p2)],['Iout '+(s.dual?i+1:'')+', мА',r.results[i].current.toFixed(2)]]),['HART АДРЕС',''+s.set.hart]],...top};
  const v=h.svc&&{enter:'ВХОД В КАЛИБРОВКУ',zero:'КАЛИБРОВКА НУЛЯ',span:'КАЛИБРОВКА ДИАПАЗОНА',save:h.svc.ok?'СОХРАНЕНИЕ':'ОШИБКА КАЛИБРОВКИ',exit:'ВЫХОД'}[h.svc.k];
  return {k:'main',rows,service:v||'',info:s.set.info==='ВКЛ'?'Iout '+r.results[0].current.toFixed(2)+' мА':'',...top};
 }
 return {init,down,up,step,remote,screen,power,pc,items,drop,PC_ADDR};
})();
if(typeof module==='object')module.exports=GasHmi;
