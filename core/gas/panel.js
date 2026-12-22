// Вкладка «Панель» и учебник. Модель — model.js, меню — hmi.js, уроки — lessons.js.
function gasPanel({get,update,show,restart}){
 const $=id=>document.getElementById(id),PGS=50;
 const box=$('gasPanel'),face=$('face'),ink=$('faceInk'),keys=[...face.querySelectorAll('button')];
 const num=(v,d=2)=>v.toFixed(d).replace('.',',');
 const put=(e,t)=>{if(e.textContent!==t)e.textContent=t};
 const mark=(b,v)=>{if(b.ariaPressed!==String(v))b.setAttribute('aria-pressed',String(v))};
 let demo=null,pcOpen=false,shown='',steps='';
 const passed=k=>{try{return localStorage.getItem('cis.gas.'+k)==='1'}catch{return false}};

 // ---------- Магнитный ключ: удержание кнопки = ключ у зоны
 const press=k=>{const s=get();if(!demo)GasHmi.down(s,k)},lift=()=>{if(!demo)GasHmi.up(get())};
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
 for(const b of $('supply').children)b.onclick=()=>{act[b.dataset.act]();update(0)};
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
 function lessonList(s){
  const id=s.lesson?.id,key=[s.id,id,s.lesson?.i,s.lesson?.done].join();
  if(steps===key)return;steps=key;
  $('lessonList').replaceChildren(...GasLessons.of(s.id).map(l=>{
   const b=document.createElement('button'),n=document.createElement('b'),g=document.createElement('small'),i=document.createElement('i');
   n.textContent=l.title;g.textContent=l.goal;i.textContent=passed(s.id+'.'+l.id)?'✓':'';if(i.textContent)i.ariaLabel='Пройден';
   b.append(n,g,i);b.dataset.lesson=l.id;mark(b,l.id===id);b.onclick=()=>start(l.id);return b;
  }));
  const L=GasLessons.of(s.id).find(l=>l.id===id);
  $('steps').hidden=!L;
  $('steps').replaceChildren(...(L?.steps||[]).map((x,i)=>Object.assign(document.createElement('li'),{textContent:x.t,className:i<s.lesson.i?'done':i===s.lesson.i?'now':''})));
 }
 function start(id){
  stopDemo();pcOpen=false;const s=get();GasLessons.begin(s,id);restart();show();update(0);
  scrollTo({top:0,behavior:'smooth'});
 }
 $('guideNext').onclick=()=>{
  const s=get(),list=GasLessons.of(s.id);
  if(!s.lesson)return start(list[0].id);
  if(s.lesson.done)return start(list[(list.findIndex(l=>l.id===s.lesson.id)+1)%list.length].id);
  if(demo)return stopDemo();
  const a=hint(s);if(a)run(s,a);
 };
 $('guideStop').onclick=()=>{stopDemo();const s=get();if(s.lesson){s.lesson=null;steps='';update(0)}};
 const hint=s=>{const a=s.lesson;if(!a||a.done||s.h.key)return null;const L=GasLessons.of(s.id).find(l=>l.id===a.id);return L.steps[a.i]?GasLessons.next(s,L.steps[a.i]):null};
 // «Показать»: стенд сам делает одно действие.
 function run(s,a){
  s.paused=false;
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
 const tell=(a,s)=>!a?'':a.k?({E:'✓',D:'▼',U:'▲'})[a.k]+(a.hold?' удерживать '+a.hold+' с':' коротко'):a.pc?'окно «ПК»':a.feed==='png'?'кнопка «ПНГ»':a.feed==='pgs'?'кнопка «ПГС»':'feed' in a?'отключите газ':'power' in a?'кнопка «Питание»':'input' in a?'ползунок: '+a.input:'fault' in a?'«Настройки стенда»':a.wait>=30?'«+1 мин»':'ждём';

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
  face.hidden=pcOpen;pc.hidden=!pcOpen;face.dataset.id=s.id;
  put($('guideTitle'),L?L.title:'Учебник');
  put($('guideCount'),L?Math.min(s.lesson.i+1,L.steps.length)+' / '+L.steps.length:GasLessons.of(s.id).length+' уроков');
  put($('guideText'),!L?'Пройдите урок или работайте свободно. Нажмите и держите зону ✓ ▼ ▲ — это магнитный ключ.':s.lesson.done?'Урок пройден.':L.steps[s.lesson.i].t);
  put($('guideTip'),L&&!s.lesson.done?tell(a,s):'');
  put($('guideNext'),!L?'Начать с первого урока':s.lesson.done?'Следующий урок':'Показать действие');$('guideStop').hidden=!L;
  for(const b of keys){
   b.classList.toggle('next',!!a&&a.k===b.dataset.key&&!demo);
   const held=h.key===b.dataset.key;b.classList.toggle('held',held);
   if(held){const st=GasHmi.screen(s).k,goal=st==='main'&&b.dataset.key==='E'?5:2;b.style.setProperty('--p',h.fired?1:Math.min(1,h.held/goal).toFixed(3))}
  }
  for(const b of $('supply').children){
   const k=b.dataset.act;
   if(k==='pc')b.hidden=!s.led;
   if(k!=='skip')mark(b,k==='power'?s.power:k==='pc'?pcOpen:s.feed===k);
   b.classList.toggle('next',!!a&&!demo&&(k==='power'&&'power' in a||k===a.feed||a.feed==='air'&&k===s.feed||k==='skip'&&a.wait>=30||k==='pc'&&a.pc?.[0]==='open'));
  }
  for(const b of pc.querySelectorAll('[data-pc],[data-set]')){const c=a?.pc;b.classList.toggle('next',!!c&&(b.dataset.pc===c[0]&&(c[0]!=='test'||+b.dataset.v===c[1])||b.dataset.set===(c[0]==='set'?c[1].k:c[0])))}
  const horn=!s.dual||s.set.szo!=='ДА'?null:h.szo.fault||h.szo.p1||h.szo.p2||r.alarm>0||r.over||r.lost;
  const chips=[['Авария',r.relays.fault],['Порог 1',r.relays.p1],['Порог 2',r.relays.p2]];if(horn!=null)chips.push(['СЗО',horn]);
  const line=JSON.stringify(chips);
  if($('relays').dataset.v!==line){$('relays').dataset.v=line;$('relays').replaceChildren(...[...(s.led?[['Статус',false,1]]:[]),...chips].map(([t,on,lamp])=>{const e=document.createElement('span');if(lamp)e.append(document.createElement('i'));e.append(t);e.classList.toggle('on',on);e.title=lamp?'Светодиод «Статус»':'Реле «'+t+'»';return e}))}
  $('relays').style.setProperty('--lamp',r.light);
  if(pcOpen)drawPc(s);
  else{
   const v=GasHmi.screen(s),key=JSON.stringify([s.id,v,r.leds,r.light,s.time%1<.6]);
   if(key!==shown){shown=key;gasFace(ink,s,r)}
   const say=s.led?'Светодиодная индикация':v.k==='list'?v.title+': '+v.rows[v.i].n+' '+v.rows[v.i].v:v.k==='ask'?(v.text||'Измерение')+' '+v.opts[v.i]:v.k==='edit'?v.title+' '+v.chars:v.k==='main'?v.rows.map(x=>x.gas+' '+(x.lost?'нет связи':x.v+' '+x.unit)).join(', '):v.text||v.k;
   if(ink.ariaLabel!==say)ink.ariaLabel=say;
  }
 }
 return {advance,draw,start,reset(){stopDemo();shown=steps='';pcOpen=false}};
}
