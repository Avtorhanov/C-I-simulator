(()=>{
const $=id=>document.getElementById(id),all=q=>document.querySelectorAll(q);
const put=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t};
const press=(b,v)=>{if(b.ariaPressed!==String(v))b.setAttribute('aria-pressed',String(v))};
const fmt=(x,n=1)=>x.toFixed(n).replace('.',',');
try{const skin=JSON.parse(localStorage.getItem('cis.skin')??'"navy"');if(skin)document.documentElement.dataset.skin=skin;else delete document.documentElement.dataset.skin}catch{}
const states={},tasks=['','Канал CH₄. Задайте 15 % НКПР и дождитесь П1.','Задайте 50 % НКПР и дождитесь П2.','Отключите связь с сенсором CH₄. Сравните ток с рабочей шкалой.','Выберите обрыв петли CH₄. Сравните дисплей и ток у приёмника.','Практика пройдена. При потере связи — 1,5 мА, при обрыве внешней цепи — 0 мА.'];
let s,view,three=true,labels=false,mode='solid',lastTime=0,stamp='',traceTime=-1;
const film=location.search.includes('film');
function fallback(e){console.warn('2D',e);view=null;three=false;$('three').disabled=true;$('three').title='WebGL 2 недоступен'}
try{view=gasView($('gl'))}catch(e){fallback(e)}
$('gl').addEventListener('webglcontextlost',()=>{fallback('WebGL');display(false)});
function display(on){
 three=!!(view&&on);
 $('modes').hidden=$('gl').hidden=document.querySelector('.zoom').hidden=!three;
 $('home').disabled=!three;$('marks').hidden=!three||!labels;
 $('diagram2d').hidden=three;press($('three'),three);press($('two'),!three);
 press($('labels'),three?labels:showText);
 stamp='';view?.refresh();describe();
}
let showText=true;
function describe(){
 const ref=s.dual?'РЭ · с. 11–13':'РЭ · с. 12–14';
 put('desc',(!three?'Газ поступает снизу. Стрелки показывают передачу сигнала от сенсора к электронному модулю. ':
 mode==='explode'?(s.dual?'Порядок разборки: крышка, электронный модуль, модуль внешней коммутации. Модуль раскрыт для наглядности: лицевая панель, плата OLED, основная плата; в РЭ он показан одним узлом. Вниз — насадка, крышка сенсоров, сенсоры. ':'Порядок разборки: крышка, электронный модуль. Модуль раскрыт для наглядности: лицевая панель, плата OLED, основная плата; в РЭ он показан одним узлом. Провода питания и жгут сенсора остаются в корпусе. Вниз — крышка сенсора с фильтром и Smart-сенсор. '):
 mode==='cut'?(s.dual?'Левая половина корпуса снята, платы целые. Сзади — модуль коммутации с клеммами, перед ним основная плата и дисплей. ':'Вид с тыла электронного модуля: клеммник, разъём сенсора, основная плата. Поверните прибор, чтобы увидеть дисплей. '):
 mode==='xray'?'Через корпус видны платы, контакты и измерительный узел. ':
 s.dual?'Под влагозащитной насадкой расположены два сенсора. При превышении порога на любом канале срабатывает общее реле. ':
 'Газ поступает через металлический фильтр в крышке Smart-сенсора. ')+ref);
}
function choose(index){
 s.chosen=index;
 const c=s.channels[index];$('drive').value=c.input;$('fault').value=c.fault;
 put('driveName',c.gas+' у сенсора');put('limits','П1 · '+c.p1+'     П2 · '+c.p2+' '+c.unit);
 put('t90','T₉₀ = '+c.t90+' с');
 $('presets').replaceChildren();
 for(const v of [0,index?30:15,index?60:50,100,115]){
  const b=document.createElement('button');b.textContent=v;b.dataset.v=v;b.onclick=()=>{c.input=v;$('drive').value=v;update(0)};$('presets').append(b);
 }
 traceTime=-1;stamp='';update(0);
}
function select(id,reset=false,practice=false){
 if(id!=='advant')id='atom';
 if(!states[id]||reset)states[id]=Gas.init(id);
 s=states[id];if(practice)s.task=1;
 for(const b of all('[data-id]'))press(b,b.dataset.id===id);
 put('title',s.dual?'ЭРИС Advant 2':'АТОМ');
 put('kind',s.dual?'ДВА КАНАЛА  /  IR + EC':'ОДИН КАНАЛ  /  IR');
 put('modelName',s.dual?'145 × 232,5 × 111 мм':'120 × 152 × 105 мм');
 $('channels').hidden=!s.dual;display(three);choose(s.chosen);
}
function setMode(m){mode=m;for(const b of all('[data-mode]'))press(b,b.dataset.mode===mode);describe();view?.refresh()}
function trend(){
 if(traceTime===s.trace.at(-1)?.[0])return;
 traceTime=s.trace.at(-1)?.[0];
 for(const [id,n] of [['goal',1],['trace',2]]){
  let path='',move=true;
  for(const a of s.trace){
   const v=a[s.chosen*3+n];if(v==null){move=true;continue}
   path+=(move?'M':'L')+(319-(s.time-a[0])*10.6).toFixed(1)+' '+(82-74*v/120).toFixed(1);move=false;
  }
  $(id).setAttribute('d',path);
 }
}
function update(dt){
 const old=s.task;Gas.step(s,dt);
 if(s.task===5&&old!==5)try{localStorage.setItem('cis.passed.'+s.id,'1')}catch{}
 const c=s.channels[s.chosen],r=Gas.observe(s),o=r.results[s.chosen];
 const key=three&&mode==='xray'?[s.id,mode,labels].join():[s.id,s.paused,s.chosen,mode,labels,r.light,r.flash,...s.channels.map(c=>[c.pv.toFixed(1),c.fault])].join();
 if(three){
  try{view.draw(s,r,mode,labels,dt,key)}catch(e){fallback(e);display(false)}
 }
 if(!three&&(!s.paused||key!==stamp))gasDiagram($('diagram2d'),s,r,showText);
 stamp=key;
 put('amps',fmt(o.current,2));put('out',c.input+' '+c.unit);
 put('pv',o.lost?'—':(o.over?'>100':fmt(c.pv))+' '+c.unit);
 put('status',c.fault==='loop'?'Обрыв петли':o.status);
 $('readout').toggleAttribute('data-alarm',!!o.alarm);
 $('readout').toggleAttribute('data-fault',o.over||c.fault!=='ok');
 $('fill').style.width=(o.lost?0:Math.min(100,c.pv))+'%';
 $('fill').style.background=o.alarm?'var(--alarm)':'var(--fluid)';
 put('state',[r.lost?'Нет связи':r.over?'Выход за шкалу':'',r.alarm?'П1'+(r.alarm===2?' + П2':''):''].filter(Boolean).join(' · ')||'Измерение');
 put('clock',fmt(s.time)+' с');
 put('note',o.lost?'Нет цифровой связи с сенсором. Измерение недоступно.':c.fault==='loop'?'Питание сохранено. Приёмник не видит ток петли.':o.over?'Сигнал превышения диапазона показаний.':o.alarm?'Порог '+o.alarm+' · '+(o.alarm===2?'две вспышки':'одна вспышка')+' в секунду.':'Учебная шкала 0–100 '+c.unit+'. Измените концентрацию и проследите за откликом.');
 if(s.dual)all('[data-channel]').forEach((b,i)=>{
  const a=s.channels[i],x=r.results[i],t=a.gas+' · '+(i?'EC':'IR')+'\n'+(x.lost?'—':fmt(a.pv))+'  /  '+fmt(x.current,2)+' мА';
  if(b.textContent!==t)b.textContent=t;press(b,i===s.chosen);b.classList.toggle('trip',!!x.alarm);
 });
 for(const b of $('presets').children)press(b,c.input===+b.dataset.v);
 press($('hold'),s.paused);press($('slow'),s.slow);put('hold',s.paused?'Пуск':'Пауза');
 $('task').hidden=!s.task;put('task',tasks[s.task]);
 put('practice',s.task>0&&s.task<5?'Завершить практику':'Начать практику →');
 syncDock();trend();
}
const syncDock=sceneDock({scene:$('scene'),read(){
 const c=s.channels[s.chosen];
 return {value:c.gas+' '+c.input+' '+c.unit+'\n'+$('amps').textContent+' мА',paused:s.paused,low:c.input===0,high:c.input===120};
},adjust(d){const a=$('drive');a.value=+a.value+d;a.oninput()},pause:()=>$('hold').click()});
new ResizeObserver(()=>{stamp='';view?.refresh()}).observe($('stage'));
for(const b of all('[data-id]'))b.onclick=()=>{
 if(!document.body.dataset.initial)location.hash=b.dataset.id;
 select(b.dataset.id);
};
addEventListener('hashchange',()=>{if(!document.body.dataset.initial&&s.id!==location.hash.slice(1))select(location.hash.slice(1))});
for(const b of all('[data-channel]'))b.onclick=()=>choose(+b.dataset.channel);
for(const b of all('[data-mode]'))b.onclick=()=>setMode(b.dataset.mode);
$('info').onclick=()=>$('methods').showModal();
$('three').onclick=()=>display(true);$('two').onclick=()=>display(false);
$('home').onclick=()=>view.reset();$('plus').onclick=()=>view.scale(1.2);$('minus').onclick=()=>view.scale(1/1.2);
$('labels').onclick=()=>{if(three)labels=!labels;else showText=!showText;display(three)};
$('drive').oninput=()=>{s.channels[s.chosen].input=+$('drive').value;update(0)};
$('fault').onchange=()=>{s.channels[s.chosen].fault=$('fault').value;update(0)};
$('hold').onclick=()=>{s.paused=!s.paused;update(0)};
$('slow').onclick=()=>s.slow=!s.slow;
$('reset').onclick=()=>select(s.id,true);
$('practice').onclick=()=>{if(s.task>0&&s.task<5)s.task=0;else select(s.id,true,true)};
$('csv').onclick=()=>{
 const rows=[['time_s',...s.channels.flatMap((c,i)=>['input','pv','mA'].map(name=>(i?'CO_mg_m3':'CH4_pct_LEL')+'_'+name))],...s.trace];
 const a=document.createElement('a');a.download=s.id+'.csv';a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(a=>a.join(';')).join('\n')],{type:'text/csv;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
select(document.body.dataset.initial||location.hash.slice(1));setMode('solid');
function tick(now){
 const dt=lastTime?Math.min(.5,(now-lastTime)/1000):0;lastTime=now;
 if(!document.hidden)update(dt);requestAnimationFrame(tick);
}
if(film)window.gasShot=(t,id,m,a,e,input,fault)=>{
 if(id!==s.id)select(id,true);
 if(m!==mode){setMode(m);update(0)}
 s.channels[0].input=input;s.channels[0].fault=fault;$('drive').value=input;$('fault').value=fault;
 view.orbit(a,e);update(t);
};else requestAnimationFrame(tick);
})();
