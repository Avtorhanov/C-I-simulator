/*
 * Наряд: экран. Список заявок, бумажный наряд, полноэкранная сцена с листом действий, АРМ, связь с АСУ ТП, отчёт.
 * О конкретном комплексе экран не знает: названия, модель, сцену и панель даёт NaryadKits[заявка.kit].
 * Что можно сделать, решает модель (job.actions, job.points); здесь только показ и жесты, подсказок нет. Договор: docs/naryad.md.
 * Слои сцены (сцена → узел → прибор → АРМ) лежат в стеке, каждому слою — запись истории: системная «Назад» закрывает верхний.
 */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const local=()=>document.body.hasAttribute('data-initial');
const still=matchMedia('(prefers-reduced-motion:reduce)');
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const btn=(text,fn,cls='')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
const put=(e,t)=>{if(e&&e.textContent!==t)e.textContent=t};
const attr=(e,k,v)=>{if(e.getAttribute(k)!==String(v))e.setAttribute(k,v)};
// Тег не рвётся на дефисах, диапазон — на тире.
const whole=t=>String(t).replace(/(?<=\w)-(?=\w)/g,'\u2011').replace(/(?<=\d)–(?=\d)/g,'–\u2060');
const pct=v=>v==null?'—':v.toFixed(v>99.95||v<.05?0:1).replace('.',',')+' %';
const span=s=>{s=Math.round(s||0);return s<60?s+' с':Math.floor(s/60)+' мин '+String(s%60).padStart(2,'0')+' с'};
const ICON={
 arrow:'M4 12h15m-6-6 6 6-6 6',back:'M19 12H5m6-6-6 6 6 6',close:'M6 6l12 12M18 6 6 18',nodes:'M4 6h16M4 12h16M4 18h10',paper:'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
 probe:'M5 4v8l3 3v5M19 4v8l-3 3v5M3 4h4M17 4h4',ok:'m5 12.500 4.500 4.500L19 7',again:'M19.500 12a7.500 7.500 0 1 1-2.200-5.300L20 9.400M20 4.500v5h-5',next:'m9 6 6 6-6 6'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+ICON[k]+'"/></svg>';
const withIcon=(b,k,before)=>{b.insertAdjacentHTML(before?'afterbegin':'beforeend',icon(k));return b};
// Комплекс текущей заявки и его узлы.
let kit=null,NODES={},PARTS={};
const kitOf=j=>window.NaryadKits?.[j?.kit]||null;
const useKit=k=>{kit=k;NODES=k.nodes;PARTS=k.parts||{}};

// ── Слои и системная «Назад» ──
const stack=[],queue=[];let waiting=0,waitTimer;
function push(layer){
 if(waiting){queue.push(()=>push(layer));return}
 stack.push(layer);try{history.pushState({nd:stack.length},'')}catch{}
 layer.open?.();
}
function popTo(n){
 const k=stack.length-n;if(k<=0)return;
 while(stack.length>n)stack.pop().close?.();
 waiting++;try{history.go(-k)}catch{}
 // Если браузер не прислал popstate, очередь всё равно освобождается.
 clearTimeout(waitTimer);waitTimer=setTimeout(settle,700);
}
function settle(){clearTimeout(waitTimer);waiting=0;while(queue.length&&!waiting)queue.shift()()}
const has=name=>stack.findIndex(l=>l.name===name);
const top=()=>stack.at(-1)?.name;
const drop=name=>{const i=has(name);if(i>=0)popTo(i)};
addEventListener('popstate',e=>{
 if(waiting){settle();return}
 const d=e.state?.nd||0;
 if(d>stack.length){waiting++;history.go(stack.length-d);return}
 while(stack.length>d)stack.pop().close?.();
});

// ── Состояние ──
let task=null,job=null,sc=null,noGL=false,panel=null,meter=null;
let node=null,part=null,point=null,busy=false,moving=false,running=false,prev=null,V=null,sheetKey='',began=0;
let entered=false,wasReady=false,sent={},trail=[],handed=false,cardOpen=false,confirming=null,told=false,owed=0;

// ── Список заявок ──
const jobs=()=>(window.NaryadJobs?.list||[]).filter(kitOf);
const doneMap=()=>{try{return NaryadJobs.done()||{}}catch{return {}}};
const count=r=>Array.isArray(r)?r.length:+r||0;
// Дата в журнале — ДД.ММ.ГГГГ.
const stamp=d=>String(d.date).split('.').reverse().join('');
const plural=(n,a,b,c)=>n%10===1&&n%100!==11?a:n%10>1&&n%10<5&&(n%100<10||n%100>20)?b:c;
function list(){
 const box=$('n-list'),done=doneMap();
 put($('n-title'),'Наряды');put($('n-sub'),[...new Set(jobs().map(j=>j.tag))].join(' · '));
 box.replaceChildren(el('h2','nHead','Заявки'));
 for(const j of jobs()){
  const d=done[j.id],a=btn('',()=>go(j.id),'nTicket'+(d?' done':''));a.dataset.job=j.id;
  const h=el('span','nTicketTop');h.append(el('b','','№ '+j.no));
  if(d)h.append(el('i','nTag ok','Сдан'));else if(j.urgent)h.append(el('i','nTag bad','Срочно'));else h.append(el('i','nTag','В очереди'));
  a.append(h,el('strong','',j.title),el('span','nTicketText',whole(j.brief)),el('small','',j.tag+' · '+j.from));withIcon(a,'next');box.append(a);
 }
 box.append(el('h2','nHead','Журнал сданных'));
 const rows=jobs().filter(j=>done[j.id]).sort((a,b)=>stamp(done[b.id]).localeCompare(stamp(done[a.id])));
 if(!rows.length)box.append(el('p','nEmpty','Сданных нарядов пока нет.'));
 else{
  const u=el('ul','nLog');
  for(const j of rows){const d=done[j.id],n=count(d.remarks),li=el('li');li.append(el('b','','№ '+j.no+' · '+j.title),el('span','',d.date+' · '+(typeof d.time==='number'?span(d.time):d.time||'')),el('em',n?'warn':'ok',n?n+' '+plural(n,'замечание','замечания','замечаний'):'без замечаний'));u.append(li)}
  box.append(u);
 }
}

// ── Бумажный наряд ──
function order(){
 const box=$('n-order'),j=task;
 put($('n-title'),'Наряд № '+j.no);put($('n-sub'),j.tag);
 const p=el('article','nPaper');
 const h=el('div','nPaperHead');h.append(el('small','','Служба КИПиА · участок автоматики'),el('h1','','Наряд-заявка'),el('b','','№ '+j.no));
 const dl=el('dl');
 const row=(k,v,c)=>{const d=el('div',c||'');d.append(el('dt','',k),el('dd','',whole(v)));dl.append(d)};
 row('Позиция',j.tag);row('Оборудование',kit.equipment);row('Заявитель',j.from);
 row('Подана',new Date(began).toLocaleString('ru',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}));
 row('Очерёдность',j.urgent?'Срочно':'Плановая',j.urgent?'hot':'');row('Тема',j.title);row('Что случилось',j.brief,'wide');if(j.permit)row('Допуск',j.permit,'wide');
 p.append(h,dl,el('div','nTaken','Принято в работу'));
 const start=withIcon(btn(entered?'Вернуться к клапану':'К клапану',enter,'nMain'),'arrow');start.id='n-go';
 box.replaceChildren(p,start);
}
function start(){
 // seed в адресе нужен проверкам; обычный запуск каждый раз новый.
 const s=new URLSearchParams(location.search).get('seed');
 job=kit.model.create(task.id,{seed:s!=null?+s:Math.floor(Math.random()*1e6)});
 // Панель хранит адрес и настройки прибора: новой заявке — новая.
 panel=null;node=part=point=null;busy=false;wasReady=handed=false;owed=0;sent={address:job.address,needTune:false};trail=[];sheetKey='';cardOpen=told=false;
 V=job.view;
}
function show(which){
 for(const id of ['n-list','n-order'])$(id).hidden=id!==which;
 $('n-page').hidden=which==='n-report';$('n-report').hidden=which!=='n-report';
 scrollTo(0,0);
}
function open(id){
 task=NaryadJobs.get(id);if(!kitOf(task))task=null;
 if(!task){job=null;list();show('n-list');return}
 useKit(kitOf(task));id=task.id;job=null;entered=false;began=Date.now();order();show('n-order');
 // Сцена собирается заранее, пока обучаемый читает наряд.
 setTimeout(()=>{if(task?.id!==id||running)return;start();ensureScene();if(sc)sc.render(V)},400);
}
function go(id){
 popTo(0);
 if(local()){open(id);return}
 if(location.hash.slice(1)===(id||''))open(id);
 else if(id)location.hash=id;
 else{history.pushState(null,'',location.pathname+location.search);open('')}
}
const route=()=>open(local()?document.body.dataset.initial:location.hash.slice(1));
let shownHash=null;
addEventListener('hashchange',()=>{if(!local()&&location.hash!==shownHash){shownHash=location.hash;while(stack.length)stack.pop().close?.();route()}});
addEventListener('popstate',()=>{if(!local()&&!stack.length&&location.hash!==shownHash){shownHash=location.hash;route()}});

// ── Сцена ──
// У каждого комплекса своя сцена на своём холсте: прежнюю убираем вместе с её кнопками и памятью видеокарты.
let scKit=null;
function fresh3D(){
 const old=$('n-gl'),was=sc,c=old.cloneNode(false);sc=null;scKit=null;old.replaceWith(c);
 for(const e of [...$('n-stage').children])if(e!==c&&e.id!=='n-nogl')e.remove();
 $('n-scene').classList.remove('ready');
 try{was?.dispose?.();was?.stage?.renderer?.dispose();was?.stage?.renderer?.forceContextLoss()}catch{}
}
function ensureScene(){
 if(sc&&scKit!==kit)fresh3D();
 if(sc||noGL)return;
 try{
  sc=kit.scene.create($('n-gl'),{onPick:pick,onReady(){$('n-scene').classList.add('ready')}});scKit=kit;
  // Крышка снята — клавиши жмут прямо на приборе, из любого кадра, где их видно.
  const mine=sc;
  PosKeys({canvas:mine.canvas,camera:()=>mine.camera,keys:mine.keys,on:()=>sc===mine&&!!job&&running&&!busy&&!noGL&&job.view.open.cover&&!job.view.pending.length&&!['meter','arm','asu','nodes'].includes(top()),root:()=>$('n-panel'),redraw:mine.redraw,aim:()=>look('panel')});
  mine.canvas.addEventListener('cis:glgone',()=>{if(sc===mine)lostGL()},{once:true});inset();
 }catch(err){console.warn('3D:',err);sc=null;lostGL()}
}
function lostGL(){noGL=true;sheetKey='';fallback()}
function again3D(){
 fresh3D();noGL=false;$('n-nogl').hidden=true;
 ensureScene();if(sc&&node)look(node,{instant:true});sheetKey='';
}
function fallback(){
 const box=$('n-nogl');box.hidden=!noGL;if(!noGL)return;
 const grid=el('div','nGrid');for(const k in NODES){const b=btn(NODES[k],()=>pick({node:k,part:'body',kind:'tap'}));b.dataset.node=k;grid.append(b)}
 box.replaceChildren(el('h2','','3D недоступно'),el('p','','Графика WebGL 2 не запустилась или её отобрала система. Работать можно по списку узлов: действия и замеры те же.'),grid,withIcon(btn('Вернуть 3D',again3D),'again',true));
}
function enter(){
 if(!job)start();
 ensureScene();
 if(!panel){
  // Прибор приходит со своей калибровкой, если модель её задала.
  Positioners.saved=job.calibration;
  panel=NaryadPanel.create($('n-panel'),{address:job.address,dev:kit.panel.dev,mini:true,back:'Закрыть',title:kit.panel.title,onSize:()=>requestAnimationFrame(inset),onExit:()=>drop('panel')});panel.hide();
 }
 link(true);entered=true;
 push({name:'scene',open(){
  document.documentElement.classList.add('nFull');$('n-scene').classList.add('on');$('n-scene').removeAttribute('aria-hidden');$('n-page').inert=true;
  put($('n-no'),'Наряд № '+task.no);put($('n-tag'),task.tag);
  full(true);look(null,{instant:true});fallback();running=true;prev=null;sheetKey='';requestAnimationFrame(frame);
 },close(){
  running=false;snd.set({});$('n-scene').classList.remove('on');$('n-scene').setAttribute('aria-hidden','true');$('n-page').inert=false;
  document.documentElement.classList.remove('nFull');full(false);news(null);if(task&&!handed)order();
 }});
}
// Полный экран по жесту. Системная «Назад» сначала снимает его без popstate: тогда закрываем верхний слой сами.
let wantFull=false;
function full(on){
 const d=document.documentElement;wantFull=on;
 try{
  if(on)d.requestFullscreen?.({navigationUI:'hide'})?.catch(()=>{wantFull=false});
  else if(document.fullscreenElement)document.exitFullscreen()?.catch(()=>{});
 }catch{wantFull=false}
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&wantFull){wantFull=false;if(stack.length>1)popTo(stack.length-1)}});

// Новый адрес начинает отвечать, когда прибор перезапустился (panel.online).
function link(force){
 if(!panel||!job)return;
 const a=panel.online===false?sent.address:panel.address??sent.address,n=!!panel.needTune;
 if(force||a!==sent.address||n!==sent.needTune){sent={address:a,needTune:n};job.setPanel({...sent,target:mA=>panel.target(mA),ctl:()=>panel.ctl?.(),panel})}
}
function frame(now){
 if(!running)return;
 requestAnimationFrame(frame);
 if(document.hidden){prev=null;return}
 const dt=prev==null?0:Math.min(.25,(now-prev)/1000);prev=now;
 // Меню прибора живёт на времени модели: ход оно получает не реже чем каждые 20 мс.
 owed+=dt;let ran=false;
 while(owed>=.02||!ran){const k=Math.min(owed,.02);owed-=k;ran=true;link();if(k)job.step(k);panel.sync(job.panelInput())}
 V=job.view;sound(!dt);
 if(sc&&!noGL){sc.lcd?.(panel.screen);sc.render(V)}
 watch(V);sheet(V);bar(V);record(V);
 if(meter&&point)read();
 if(has('arm')>=0)arm(V);
 if(has('asu')>=0)asu(V);
}
document.addEventListener('visibilitychange',()=>{prev=null});

// ── Касания и действия ──
function pick(p){
 if(busy||!p||!p.node||!running)return;
 if(['meter','panel','arm','asu','nodes'].includes(top()))return;
 const kind=p.kind,first=node!==p.node;
 // Двойное касание рукоятки поворачивает её, что именно — знает сцена.
 if(!first&&kind==='double'&&p.act){part=p.part;if(p.arg)regulate(p.act,p.arg);else act(p.act);return}
 if(!first&&kind==='double'&&/^screw\d$/.test(p.part||'')){part=p.part;act(kit.panel.node+'.screw.'+p.part.slice(5));return}
 part=p.part||'body';sheetKey='';
 if(first){
  const was=node;node=p.node;
  if(was==null)push({name:'node',open(){},close(){node=part=null;sheetKey='';look(null)}});
  sheet(V);look(node);return;
 }
 sheet(V);
 const keys=kit.panel.node+'.panel';if(p.part==='lcd'&&can(keys))act(keys);
}
let moves=0;
async function look(n,opt){if(!sc)return;const k=++moves;moving=true;try{await sc.focus(n,opt)}finally{if(k===moves)moving=false}}
// Крышка прибора одним действием: винты, крышка и сразу кнопки. По шагам — касаниями винтов и крышки.
const lidJob=()=>kit.lid&&node===kit.panel.node&&!/^(screw\d|term)$/.test(part||'')&&!job.view.pending.length?job.view.open.cover?[{id:'lid.close',label:'Закрыть на все винты'},...(part==='lcd'?[]:[{id:'lid.keys',label:'Работать с кнопок'}])]:[{id:'lid.open',label:'Открыть и работать с кнопок'}]:[];
async function lid(id){
 if(busy)return;const task0=job,P=kit.panel.node,on=id==='lid.close',same=()=>job===task0&&node===P,screws=async()=>{for(let n=0;n<job.view.screws.length&&same();n++)if(job.view.screws[n]!==!on){part='screw'+n;await act(P+'.screw.'+n)}};
 if(!on&&!job.view.open.cover){await screws();part='body';if(same())await act(P+'.cover.off')}
 if(on){part='body';await act(P+'.cover.on');await screws();part='body';sheetKey=''}
 else if(same()&&job.view.open.cover){part='lcd';await act(P+'.panel')}
}
const can=id=>node&&job.actions(node,part).some(a=>a.id===id);
async function act(id){
 if(busy)return;
 if(id.startsWith('lid.'))return lid(id);
 const r=job.do(id)||{};
 if(r.ok===false){toast(r.msg||'Сейчас это сделать нельзя',true);sheetKey='';return}
 if(r.anim&&sc&&!noGL){lock(true);try{await sc.play(r.anim,{node:NODES[id.split('.')[0]]?id.split('.')[0]:node})}catch(e){console.warn('Анимация:',e)}lock(false)}
 job.after(id);link(true);sheetKey='';
 // Последний винт отвёрнут: сразу видно, что делать с крышкой.
 if(/\.screw\.\d$/.test(id)&&job.view.screws.every(Boolean))part='body';
 if(r.msg)toast(r.msg);
 if(id===kit.panel.node+'.panel')openPanel();
}
function lock(on){busy=on;$('n-scene').classList.toggle('busy',on);for(const b of $('n-sheet').querySelectorAll('button'))b.disabled=on}
function openPanel(){
 push({name:'panel',open(){$('n-panel').hidden=false;$('n-panel').classList.toggle('bare',!noGL);panel.show();$('n-scene').classList.add('paneled');put($('n-no'),'Позиционер');inset();look('panel')},close(){panel.hide();$('n-panel').hidden=true;$('n-scene').classList.remove('paneled');put($('n-no'),'Наряд № '+task.no);inset();look(node);link(true)}});
}

// ── Мультиметр ──
// Для тока щупы встают в разрыв цепи, поэтому сцена знает режим прибора.
let turned=0;
const snd=CISound.create();let hear=null,heard=null;
function sound(quiet){
 const a=job.air;if(!a)return;
 if(heard!==job){heard=job;hear=kit.sound==='esd'?CISoundFlow.esd():CISoundFlow.fv()}
 snd.play(kit.sound==='esd'?hear(a.t,a,a.a):hear(a,V),{quiet});
}
const aim=mode=>{turned=performance.now();if(point&&sc&&!noGL&&!/^off$/i.test(mode||'off'))sc.probe(point.id,{mode})};
async function openMeter(p){
 if(busy)return;
 const add=!point,loose=q=>/\.(old|new)$/.test(q.id);
 // От снятой катушки к цепи — с выключенным прибором: режим выбирают заново.
 if(!add&&loose(point)&&!loose(p))meter.mode='off';
 point=p;
 if(add)push({name:'meter',open(){},close(){point=null;meter.mode='off';meter.hide();sheetKey='';sc?.probe(null)}});
 sheetKey='';sheet(V);
 lock(true);try{if(sc&&!noGL)await sc.probe(p.id,{mode:/^off$/i.test(meter.mode||'off')?undefined:meter.mode})}catch(e){console.warn('Щупы:',e)}lock(false);
}
function read(){
 if(busy||!meter||/^off$/i.test(meter.mode||'off')){meter?.set(null);return}
 // Переключатель проходит Ω по пути к мА: замер начинается, когда ручка остановилась.
 if(meter.mode==='ohm'&&performance.now()-turned<600){meter.set(null);return}
 meter.set(job.measure(point.id,meter.mode));
}

// ── Нижний лист ──
function sheet(v){
 const box=$('n-sheet');
 const acts=node&&!point?[...lidJob(),...job.actions(node,part)]:[],pts=node?job.points(node):[];
 const key=[node,part,point?.id,v.ready,!!v.arm.program,noGL,v.test,acts.map(a=>a.id+a.label),pts.map(p=>p.id)].join('|');
 if(key!==sheetKey){sheetKey=key;build(box,v,acts,pts);if(busy)for(const b of box.querySelectorAll('button'))b.disabled=true;inset()}
 for(const a of acts)if(a.kind==='range')level(a,box);
 if(!node&&v.arm.program)progress(v);
}
// Регулируемое действие: винт редуктора, штурвал. Пока палец на ползунке, значение ставит он.
const digits=a=>String(a.step).split('.')[1]?.length||0,shown=a=>a.text||a.value.toFixed(digits(a)).replace('.',',').replace('-','−')+(a.unit?' '+a.unit:'');
function ranged(a,send){
 const d=el('div','nRange'),h=el('div','nRangeTop'),i=el('input'),row=el('div','nRangeRow');d.dataset.act=a.id;
 h.append(el('b','',a.label),el('output'));Object.assign(i,{type:'range',min:a.min,max:a.max,step:a.step,value:a.value});i.setAttribute('aria-label',a.label);
 const set=v=>{v=Math.min(a.max,Math.max(a.min,+(Math.round(v/a.step)*a.step).toFixed(6)));i.value=v;send(a.id,{value:v})};
 i.oninput=()=>set(+i.value);
 const step=(t,k,name)=>{const b=btn(t,()=>set(+i.value+k*a.step));b.setAttribute('aria-label',a.label+': '+name);return b};
 row.append(step('−',-1,'меньше'),i,step('+',1,'больше'));d.append(h,row);return d;
}
function level(a,box){const d=box.querySelector(`.nRange[data-act="${a.id}"]`);if(!d)return;const i=d.querySelector('input');put(d.querySelector('output'),shown(a));if(!i.matches(':active')&&+i.value!==a.value)i.value=a.value}
function regulate(id,arg){const r=job.do(id,arg)||{};if(r.ok===false)toast(r.msg||'Сейчас это сделать нельзя',true);else if(r.msg)toast(r.msg);V=job.view;sheet(V)}
const title=(a,b)=>{const d=el('div','nName');d.append(el('h2','',a));if(b)d.append(el('span','',b));return d};
function build(box,v,acts,pts){
 box.dataset.mode=point?'meter':node?'node':v.ready?'done':v.arm.program?'run':'idle';
 const kids=[];
 if(point){
  const h=el('div','nSheetHead');h.append(title(NODES[node],point.label));
  h.append(withIcon(Object.assign(btn('',()=>drop('meter'),'nRound'),{ariaLabel:'Убрать прибор'}),'close'));
  const chips=el('div','nChips');
  if(pts.length>1)for(const p of pts){const b=btn(p.label,()=>{if(p.id!==point.id)openMeter(p)});b.dataset.point=p.id;attr(b,'aria-pressed',p.id===point.id);chips.append(b)}
  let host=$('n-meter');if(!host){host=el('div');host.id='n-meter';meter=NaryadMeter.create(host,{onMode:aim})}
  kids.push(h);if(pts.length>1)kids.push(chips);kids.push(host);
  box.replaceChildren(...kids);meter.show(point.modes);return;
 }
 if(node){
  const h=el('div','nSheetHead');h.append(title(NODES[node],PARTS[node]?.[part]));
  h.append(withIcon(btn('Назад к комплексу',()=>drop('node'),'nBack'),'back',true));kids.push(h);
  if(noGL&&PARTS[node]){const c=el('div','nChips');for(const k in PARTS[node]){const b=btn(PARTS[node][k],()=>{part=k;sheetKey='';sheet(V)});b.dataset.part=k;attr(b,'aria-pressed',k===part);c.append(b)}kids.push(c)}
  if(acts.length){const a=el('div','nActs');for(const x of acts){if(x.kind==='range'){a.append(ranged(x,regulate));continue}const b=btn(x.label,()=>act(x.id),'nAct');b.dataset.act=x.id;a.append(b)}kids.push(a)}
  if(pts.length){
   const a=el('div','nPts');a.append(withIcon(el('span','','Замерить'),'probe',true));
   for(const p of pts){const b=btn(p.label,()=>openMeter(p));b.dataset.point=p.id;a.append(b)}kids.push(a);
  }
  box.replaceChildren(...kids);return;
 }
 const tools=el('div','nTools');
 tools.append(withIcon(btn('Узлы',openNodes),'nodes',true),withIcon(btn('Заявка',()=>popTo(0)),'paper',true));tools.firstChild.id='n-nodes';
 if(v.ready){
  const d=el('div','nDone');d.innerHTML='<i class="nTick">'+icon('ok')+'</i>';
  const t=el('div');t.append(el('b','','Неисправность устранена'),el('span','',(kit.pst?'Пороги и PST 15 % пройдены':'Пороги пройдены')+', клапан в работе.'));d.append(t);
  const b=withIcon(btn('Сдать наряд',hand,'nMain'),'arrow');b.id='n-hand';kids.push(d,b);
 }else if(v.arm.program)kids.push(runBox());
 else kids.push(el('p','nIdle',v.test==='run'?'Команда «Открыть» подана. Ждём ход клапана.':'Коснитесь узла, чтобы подойти к нему.'));
 kids.push(tools);box.replaceChildren(...kids);
}
// Пока узел тот же, место под лист не сжимается: кадр не скачет от каждого выбора детали.
let room={node:null,low:0};
function inset(){
 if(!sc||noGL)return;
 const t=Math.round($('n-bar').getBoundingClientRect().bottom),b=$('n-sheet').getBoundingClientRect();
 if(!b.height)return;
 // Панель у открытого прибора занимает низ экрана, клапан виден над ней.
 if(top()==='panel'){const p=$('n-panel').getBoundingClientRect(),side=p.width<innerWidth*.7;room.node=null;sc.inset({top:t,bottom:side?12:Math.round(innerHeight-p.top)+6});return}
 // Телефон лёжа: лист сбоку, холст шире окна на ширину листа (style.css), поэтому узел стоит слева от него.
 if(innerWidth>innerHeight&&innerHeight<=520){room.node=null;sc.inset({top:t,bottom:node?t:12});return}
 let low=Math.round(innerHeight-b.top);
 if(node&&top()!=='meter'){low=Math.max(low,144,room.node===node?room.low:0);room={node,low}}else room.node=null;
 sc.inset({top:t,bottom:low});
}
new ResizeObserver(inset).observe($('n-sheet'));addEventListener('resize',inset);
function openNodes(){
 const box=$('n-list9'),g=el('div','nGrid');
 for(const k in NODES){const b=btn(NODES[k],()=>{drop('nodes');after(()=>pick({node:k,part:'body',kind:'tap'}))});b.dataset.node=k;g.append(b)}
 const h=el('div','nSheetHead');h.append(el('h2','','Узлы комплекса'),withIcon(Object.assign(btn('',()=>drop('nodes'),'nRound'),{ariaLabel:'Закрыть'}),'close'));
 box.replaceChildren(h,g);cover('nodes',box);
}
// Действие после того, как история вернулась на место.
const after=fn=>waiting?queue.push(fn):fn();
function cover(name,box){
 push({name,open(){box.hidden=false;$('n-shade').hidden=false;requestAnimationFrame(()=>{box.classList.add('on');$('n-shade').classList.add('on')})},
  close(){box.classList.remove('on');$('n-shade').classList.remove('on');setTimeout(()=>{if(has(name)<0){box.hidden=true;if(!['arm','asu','nodes'].includes(top()))$('n-shade').hidden=true}},still.matches?0:280)}});
}
$('n-shade').onclick=()=>popTo(stack.length-1);
addEventListener('keydown',e=>{if(e.key==='Escape'&&stack.length&&!document.fullscreenElement){e.preventDefault();popTo(stack.length-1)}});

// ── Ход проверки ──
function runBox(){
 const d=el('div','nRun');d.innerHTML='<div class="nRunTop"><b id="n-runName"></b><output id="n-runVal"></output></div><div class="nMarks" id="n-marks"></div>'+chartSVG('n-mini');
 return d;
}
function marks(box,v){
 if(!box)return;const p=v.arm.program,res=v.arm.results,S=kit.steps,names=[...S.map(n=>n+' %'),...(kit.pst?['PST']:[])];
 if(box.children.length!==names.length){box.replaceChildren(...names.map(t=>el('i','',t)));box.style.gridTemplateColumns='repeat('+names.length+',1fr)'}
 [...box.children].forEach((e,i)=>{
  const at=S[i],r=res.points?.find(x=>x.target===at),now=!!p&&(p.name==='pst'?i===S.length:at===Math.round(p.target));
  const was=i===S.length?res.pst:r&&(r.ok?'ok':'fail'),c=now?'now':was==='ok'?'ok':was?'bad':'';if(e.className!==c)e.className=c});
}
const progName=p=>!p?'':p.name==='pst'?'PST 15 %':'Проверка по порогам';
function progress(v){
 put($('n-runName'),progName(v.arm.program));put($('n-runVal'),pct(v.arm.pv));marks($('n-marks'),v);chart('n-mini',v,30);
}
const chartSVG=id=>'<svg class="nChart" id="'+id+'" viewBox="0 0 320 90" preserveAspectRatio="none" role="img" aria-label="Задание и факт"><path class="grid" d="M0 5H320M0 25H320M0 45H320M0 65H320M0 85H320"/><polyline class="nSp"/><polyline class="nPv"/></svg>';
function record(v){
 const p=v.arm.program,last=trail.at(-1);
 if(last&&v.t-last.t<.1)return;
 trail.push({t:v.t,sp:p?p.target:v.arm.sp??(v.arm.cmdOpen&&!v.arm.paz?100:0),pv:v.arm.pv});
 while(trail.length&&v.t-trail[0].t>62)trail.shift();
}
function chart(id,v,sec){
 const s=$(id);if(!s)return;
 const x=t=>(320-(v.t-t)*320/sec).toFixed(1),y=n=>(85-n*.8).toFixed(1),row=trail.filter(r=>v.t-r.t<=sec);
 let a='';row.forEach((r,i)=>{if(i&&row[i-1].sp!==r.sp)a+=x(r.t)+','+y(row[i-1].sp)+' ';a+=x(r.t)+','+y(r.sp)+' '});
 let from=row.length;while(from>0&&row[from-1].pv!=null)from--;
 const b=row.slice(from).map(r=>x(r.t)+','+y(r.pv)).join(' ');
 const [sp,pv]=s.querySelectorAll('polyline');attr(sp,'points',a.trim());attr(pv,'points',b);
}

// ── Шапка и события ──
function bar(v){
 const a=v.arm,state=a.alarms.length||a.paz?'bad':a.link!=='ok'?'bad':a.program?'run':'ok';
 attr($('n-lamp'),'data-s',state);const q=v.asu||{},b=$('n-asuBtn');b.classList.toggle('call',!!(q.unread||q.nudge));attr(b,'aria-label',q.unread?'АСУ ТП: новых ответов '+q.unread:'Связь с АСУ ТП');
 put($('n-armMini'),a.program?pct(a.pv):a.link!=='ok'?'нет ответа':a.di.open?'ОТКР':a.di.closed?'ЗАКР':'ход');
}
function watch(v){
 if(v.ready!==wasReady){wasReady=v.ready;sheetKey=''}
 if(v.ready&&!told){told=true;if(node||has('arm')>=0||has('asu')>=0)news('Неисправность устранена',kit.pst?'Клапан прошёл пороги и PST 15 %.':'Клапан прошёл пороги.','ok',4200)}
}
let newsTimer;
function news(title,text,kind='ok',ms=4000){
 const n=$('n-news');clearTimeout(newsTimer);
 if(!title){n.classList.remove('on');return}
 n.className=kind;n.innerHTML='<i>'+icon('ok')+'</i>';const d=el('div');d.append(el('b','',title),el('span','',text));n.append(d);
 void n.offsetWidth;n.classList.add('on');newsTimer=setTimeout(()=>n.classList.remove('on'),ms);
}
let toastTimer;
function toast(text,bad){const t=$('n-toast');t.textContent=text;t.classList.toggle('bad',!!bad);t.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('on'),bad?4200:2600)}

// ── АРМ оператора ──
const clock=t=>new Date(began+t*1000).toLocaleTimeString('ru');
function openArm(){
 confirming=null;news(null);const box=$('n-arm');
 box.innerHTML=`<header><div><b>АРМ оператора</b><small>${kit.sub}</small></div><time id="n-aClock"></time><button class="nRound" id="n-aClose" aria-label="Закрыть АРМ">${icon('close')}</button></header>
<div class="aBody">
<div id="n-aAlarms" aria-live="polite"></div>
<section class="aMimic">
<svg viewBox="0 0 340 176" role="img" aria-label="Мнемосхема клапана">
<path class="pipe" d="M0 132H128M212 132H340"/><path class="pipeIn" d="M0 132H128M212 132H340"/>
<g id="n-aValve"><path d="M128 106V158L212 106V158Z"/></g><path class="stem" d="M170 132V84"/><rect class="act" x="128" y="50" width="84" height="34" rx="5"/><path class="spring" d="M178 58l4 18 5-18 5 18 5-18 5 18"/><path class="act2" d="M172 50V84"/>
<text x="170" y="32" class="tag">${kit.tag}</text><text x="12" y="158" class="lbl">${kit.plantText}</text>
<g transform="translate(236 40)"><rect class="box" width="96" height="54" rx="5"/><text x="8" y="17" class="lbl">Положение</text><text x="88" y="42" id="n-aPv" class="val"></text></g>
<g transform="translate(8 40)"><rect class="box" width="96" height="54" rx="5"/><g id="n-aShut"><circle cx="14" cy="17" r="5.500"/><text x="27" y="21.500" class="di">ЗАКР</text></g><g id="n-aOpen"><circle cx="14" cy="39" r="5.500"/><text x="27" y="43.500" class="di">ОТКР</text></g></g>
</svg>
<div class="aState"><span>Команда <b id="n-aCmd"></b></span><span>Состояние <b id="n-aNow"></b></span>${V.arm.paz==null?'':'<span>ПАЗ <b id="n-aPaz"></b></span>'}</div>
<div class="aCmd" id="n-aCmds"></div>
</section>
<section class="aCard"${kit.hart===false?' hidden':''}><h3>HART</h3><button id="n-aDev" aria-expanded="false"><i id="n-aDot"></i><span><b>${kit.tag}</b><small>Позиционер · в работе</small></span><em id="n-aLink"></em></button>
<div id="n-aInfo" hidden><dl><div><dt>Тег</dt><dd>${kit.tag}</dd></div><div><dt>Тип</dt><dd>Позиционер, HART</dd></div><div><dt>В списке приборов</dt><dd>Да</dd></div><div><dt>Обслуживание</dt><dd>В работе</dd></div><div><dt>Адрес опроса</dt><dd id="n-aAddr"></dd></div><div><dt>Ответ</dt><dd id="n-aReply"></dd></div><div><dt>Положение по HART</dt><dd id="n-aPv2"></dd></div></dl><button id="n-aPoll">Опросить</button></div></section>
<section class="aCard"><h3>Проверка хода <small id="n-aProg"></small></h3><div class="nMarks" id="n-aMarks"></div>
<div class="aChart"><div class="aAxis"><span>100</span><span>50</span><span>0 %</span></div>${chartSVG('n-aChart')}</div><div class="aLegend"><span class="nSp">Задание</span><span class="nPv">${kit.hart===false?'Факт':'Факт по HART'}</span><span>60 с</span></div>
<table id="n-aPoints" hidden></table>
<div class="aCmd"><button id="n-aSteps">Пороги 0–100 %</button>${kit.pst?'<button id="n-aPst">PST 15 %</button>':''}</div></section>
<section class="aCard"><h3>Журнал событий</h3><ol id="n-aLog"></ol></section>
</div>`;
 $('n-aClose').onclick=()=>drop('arm');
 $('n-aDev').onclick=()=>{cardOpen=!cardOpen;arm(V)};
 $('n-aPoll').onclick=()=>send('arm.poll');$('n-aSteps').onclick=()=>send('arm.steps');if(kit.pst)$('n-aPst').onclick=()=>send('arm.pst');
 armButtons();arm.logN=arm.key=arm.points=-1;arm(V);cover('arm',box);
}
$('n-armBtn').onclick=()=>{if(busy)return;has('arm')>=0?drop('arm'):openArm()};
$('n-bar').after(CISound.button());
$('n-exit').onclick=()=>popTo(stack.length-1);
function send(id,arg){
 if(busy)return;const r=job.do(id,arg)||{};
 if(r.ok===false)toast(r.msg||'Команда не принята',true);else{job.after(id);if(r.msg)toast(r.msg)}
 V=job.view;if(has('arm')>=0)arm(V);if(has('asu')>=0)asu(V);
}
// Команды клапану даёт модель; пороги, PST и опрос стоят в своих карточках.
const armActs=()=>job.actions('arm').filter(a=>!['arm.steps','arm.pst','arm.poll'].includes(a.id));
function armButtons(){
 const box=$('n-aCmds');if(!box)return;
 if(confirming){
  const q=el('p','',confirming.ask),no=btn('Отмена',()=>{confirming=null;armButtons()}),yes=btn('Подтвердить',()=>{const id=confirming.id;confirming=null;armButtons();send(id)},'go');yes.id='n-aYes';
  box.className='aCmd ask';box.replaceChildren(q,no,yes);return;
 }
 box.className='aCmd';box.replaceChildren(...armActs().map(a=>{if(a.kind==='range')return ranged(a,send);const b=btn(a.label,()=>{confirming={id:a.id,ask:a.label+' · '+kit.tag+'?'};armButtons()});b.dataset.act=a.id;return b}));
}
function arm(v){
 const a=v.arm,ok=a.link==='ok',di=a.di;if(!$('n-aClock'))return;
 put($('n-aClock'),clock(v.t));
 const al=a.alarms.join('|');if($('n-aAlarms').dataset.v!==al){$('n-aAlarms').dataset.v=al;$('n-aAlarms').replaceChildren(...(a.alarms.length?a.alarms.map(t=>el('span','bad',t)):[el('span','','Активных сигнализаций нет')]))}
 attr($('n-aValve'),'data-s',di.open?'open':di.closed?'shut':'move');
 attr($('n-aShut'),'data-on',!!di.closed);attr($('n-aOpen'),'data-on',!!di.open);
 for(const id of ['n-aPv','n-aPv2'])put($(id),pct(a.pv));
 put($('n-aCmd'),a.program?progName(a.program):a.cmdText?a.cmdText:a.cmdOpen?'ОТКРЫТЬ':'ЗАКРЫТЬ');put($('n-aNow'),di.open?'ОТКРЫТ':di.closed?'ЗАКРЫТ':'В ХОДЕ');
 if($('n-aPaz'))put($('n-aPaz'),a.paz?'СРАБОТАЛА':'НОРМА'),attr($('n-aPaz'),'class',a.paz?'bad':'');
 attr($('n-aDot'),'data-s',ok?'ok':'bad');put($('n-aLink'),a.polling?'Опрос…':ok?'Есть ответ':'Нет ответа');attr($('n-aLink'),'class',ok?'ok':'bad');
 $('n-aInfo').hidden=!cardOpen;attr($('n-aDev'),'aria-expanded',cardOpen);
 put($('n-aAddr'),String(a.pollAddress??0).padStart(2,'0'));put($('n-aReply'),a.polling?'Опрос…':ok?'Получен':'Нет');
 const list=job.actions('arm'),can=new Set(list.map(x=>x.id)),key=[...can].join();
 for(const [id,x] of [['n-aSteps','arm.steps'],['n-aPst','arm.pst'],['n-aPoll','arm.poll']])if($(id))attr($(id),'aria-disabled',!can.has(x));
 if(arm.key!==key){arm.key=key;if(!confirming)armButtons()}
 for(const x of list)if(x.kind==='range')level(x,$('n-aCmds'));
 table(a.results.points||[]);
 const run=!!a.program;put($('n-aProg'),run?progName(a.program)+' · задание '+Math.round(a.program.target)+' %':'не идёт');marks($('n-aMarks'),v);chart('n-aChart',v,60);
 if(arm.logN!==a.events.length+'/'+a.events.at(-1)?.t){arm.logN=a.events.length+'/'+a.events.at(-1)?.t;
  $('n-aLog').replaceChildren(...a.events.slice(-40).reverse().map(e=>{const li=el('li',e.kind||'');li.append(el('time','',clock(e.t)),el('span','',e.text));return li}))}
}

// Пороги: задание и факт. Допуск проверяет модель.
function table(list){
 const box=$('n-aPoints'),key=JSON.stringify(list);if(arm.points===key)return;arm.points=key;box.hidden=!list.length;
 const row=(tag,cells,cls)=>{const r=el('tr',cls||'');r.append(...cells.map(t=>el(tag,'',t)));return r},sign=x=>x==null?'—':(x>0?'+':x<0?'−':'')+Math.abs(x).toFixed(1).replace('.',',');
 box.replaceChildren(row('th',['Задание','Факт','Отклонение']),...list.map(p=>row('td',[p.target+' %',pct(p.fact),sign(p.fact==null?null:Math.round(10*(p.fact-p.target))/10)],p.ok?'':'bad')));
}

// ── Связь с АСУ ТП: что просили и что ответили. Просьбы всегда одни и те же ──
function openAsu(){
 news(null);const box=$('n-asu');
 box.innerHTML=`<div class="nSheetHead"><h2>Связь с АСУ ТП</h2><button class="nRound" id="n-sClose" aria-label="Закрыть связь с АСУ ТП">${icon('close')}</button></div><ol id="n-sLog" aria-live="polite"></ol><div class="sAsk" id="n-sAsk"></div>`;
 $('n-sClose').onclick=()=>drop('asu');
 $('n-sAsk').append(...job.requests().filter(r=>kit.pst||r.id!=='asu.pst').map(r=>{const b=btn(whole(r.label),()=>send(r.id));b.dataset.act=r.id;return b}));
 asu.n=-1;asu(V);cover('asu',box);
}
function asu(v){
 const q=v.asu,box=$('n-sLog');if(!q||!box)return;
 if(q.unread||q.nudge)job.do('asu.read');
 const off=new Set(job.requests().filter(r=>r.disabled).map(r=>r.id));for(const b of $('n-sAsk').children)if(b.disabled!==off.has(b.dataset.act))b.disabled=!b.disabled;
 if(asu.n===q.log.length)return;asu.n=q.log.length;
 box.replaceChildren(...(q.log.length?q.log.slice(-40).map(m=>{const li=el('li',m.who);li.append(el('span','',m.text),el('time','',clock(m.t)));return li}):[el('li','none','Сообщений пока нет.')]));
 box.scrollTop=box.scrollHeight;
}
$('n-asuBtn').onclick=()=>{if(busy)return;has('asu')>=0?drop('asu'):openAsu()};

// ── Сдача ──
const textOf=x=>typeof x==='string'?x:x.text||x.label||'';
function hand(){
 const r=job.finish();if(!r.ok){toast(r.verdict,true);sheetKey='';return}
 handed=true;
 try{NaryadJobs.save(task.id,r)}catch(e){console.warn(e)}
 try{if(jobs().every(j=>doneMap()[j.id]))localStorage.setItem('cis.passed.naryad','1')}catch{}
 const box=$('n-report'),p=el('article','nPaper nReport'),h=el('div','nPaperHead');
 h.append(el('small','','Служба КИПиА · участок автоматики'),el('h1','','Отчёт о работе'),el('b','','№ '+task.no));
 const now=new Date(),nums=el('div','nNums');
 for(const [n,t] of [[span(r.time),'время'],[count(r.measures),plural(count(r.measures),'замер','замера','замеров')],[count(r.remarks),plural(count(r.remarks),'замечание','замечания','замечаний')]]){const d=el('div');d.append(el('b','',String(n)),el('small','',t));nums.append(d)}
 p.append(h,el('p','nVerdict',r.verdict||'Неисправность устранена'),nums);
 const part=(title,rows,cls,empty)=>{
  p.append(el('h2','',title));
  if(!rows?.length){p.append(el('p','nNone',empty));return}
  const u=el('ul',cls);for(const x of rows){const li=el('li');if(x&&x.t!=null)li.append(el('time','',clock(x.t)));li.append(el('span','',textOf(x)));u.append(li)}p.append(u);
 };
 part('Выполнено',r.steps,'','Действий на клапане не было.');part('Замеры',r.measures,'','Замеров не было.');part('Замечания',r.remarks,'warn','Нет.');
 const sign=el('div','nSign');sign.append(el('span','',task.tag+' · сдан в работу'),el('span','',now.toLocaleString('ru',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'})));
 const st=el('div','nStamp');st.append(el('b','','Наряд сдан'),el('small','',now.toLocaleDateString('ru')));p.append(sign,st);
 const id=task.id,row=el('div','nRow');
 row.append(btn('К списку нарядов',()=>go(''),'nMain'),withIcon(btn('Повторить',()=>{handed=false;local()||location.hash.slice(1)===id?open(id):go(id)}),'again',true));row.firstChild.id='n-toList';
 box.replaceChildren(p,row,el('p','nNote','Учебный отчёт. Не заменяет РЭ производителя и документы предприятия.'));
 popTo(0);show('n-report');job=null;
}

try{localStorage.setItem('cis.viewed.naryad','1')}catch{}
if(history.state?.nd)history.replaceState(null,'');
shownHash=location.hash;route();
window.NaryadUI={get job(){return job},get scene(){return sc},get node(){return node},get part(){return part},get busy(){return busy||moving},get layers(){return stack.map(l=>l.name)}};
})();
