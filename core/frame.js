// Единый экран стенда (вариант «В»): шапка · сцена 3D · строка инструментов · раздел · пять кнопок внизу.
// Элементы стенда переезжают сюда вместе со своими обработчиками, логика стенда не меняется. Подключать последним.
//   CIFrame({
//     scene:'#scene',                      сцена, внутри неё #stage или #view
//     rail:'#quick .row',                  строка режимов: кнопки стенда с подписями
//     drive:'#minimal',                    главный регулятор — первым в «Управлении»
//     face:['#hmi'],                       лицевая панель: занимает место сцены, когда стенд её показывает
//     sections:{ctl:[],see:[],set:[],bad:[],plot:[],take:[]},  что в какой раздел; селектор, элемент или null.
//       take — свои кнопки разборки под строкой «Разбор»
//     names:{plot:'Эхограмма'},            своё название раздела
//     read:()=>['Ток петли','12,00 мА','Δp 20 кПа'],   главное показание в углу сцены
//     fault:'#fault',                      список отказов, первый пункт — «исправно»
//     faults:{id:{part:'Название детали',text:'Что случилось',mode:'cut',pad:3}} или функция id → то же;
//       part — имя из окна «Детали» или список имён, вместо него objs:[Object3D]; mode: solid, cut, xray; pad: 1.2 — вплотную, 3 — с соседями
//   })
// Методы: open(раздел), reveal(элемент) — открыть раздел, где он лежит (уроки, проверки), showFault().
window.CIFrame=(()=>{
 const q=s=>typeof s==='string'?document.querySelector(s):s,body=document.body;
 const make=(tag,cls,html='')=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;if(tag==='button')e.type='button';return e};
 const svg=d=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
 const TABS=[
  ['view','Вид','M12 3 4 7.500v9l8 4.500 8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9'],
  ['take','Разбор','M4 4h6v6H4zM14 14h6v6h-6zM17 4v6m-3-3h6M7 14v6m-3-3h6'],
  ['ctl','Управление','M4 7h9m4 0h3M4 17h3m4 0h9M13 4.500h4v5h-4zM7 14.500h4v5H7z'],
  ['see','Показания','M4 17a9 9 0 1 1 16 0M12 15l4-6M12 15v.1'],
  ['set','Настройка'],['bad','Отказ'],['plot','График'],
  ['more','Ещё','M5 12h.1M12 12h.1M19 12h.1']];
 const MORE=['set','bad','plot'],BAR=['view','take','ctl','see','more'];
 // Подписи кнопок пользователь может сменить, поэтому узнаём их по ключу: data-q из core/quick.js или id на уровнемерах.
 const ORDER=['lid','lidBkv','solid','cut','xray','labels','two','panel','dismantle','explode','parts','details','focus'],TAKE=/^(dismantle|explode|parts|details|focus)$/,modeOf=b=>b.dataset.q||b.id;
 const EXPAND='M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',SHRINK='M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5';
 const api={open(){},reveal(){return false},showFault(){}};

 function start(o){
  const scene=q(o.scene||'#scene'),stage=scene.querySelector('#stage,#view'),rail=q(o.rail||'#quick .row')||make('div',''),drive=q(o.drive||'#minimal'),sections=o.sections||{};
  const canvas=()=>scene.querySelector('#gl')||scene.querySelector('canvas'),viewer=()=>MachineKit.viewer||canvas()?.ciHand;
  const app=make('main','fApp'),strip=make('div','fStrip'),sheet=make('div','fSheet'),bar=make('nav','fTabs'),sub=make('div','fSub'),grip=make('button','fGrip'),panes={};
  bar.setAttribute('aria-label','Разделы стенда');grip.setAttribute('aria-label','Свернуть раздел');sheet.hidden=true;sub.hidden=true;
  scene.classList.add('fScene');rail.classList.add('fRail');rail.classList.remove('row');drive?.classList.add('fDrive');
  sheet.append(grip,sub);strip.append(rail);
  // Элементы собираем до переноса: у вынутых из страницы селектор уже не найдёт.
  const found=Object.fromEntries(['take','ctl','see',...MORE].map(k=>[k,(sections[k]||[]).map(q).filter(Boolean)]));
  if(drive)found.ctl.unshift(drive);
  for(const k in found){const p=panes[k]=make('div','fPane');p.dataset.p=k;p.hidden=true;p.append(...found[k]);sheet.append(p)}
  // У прибора без своего 3D-корпуса строки режимов нет: на месте сцены стоит его панель.
  const has=k=>k==='view'||k==='take'?rail.childElementCount>0:panes[k].childElementCount>0;
  // Свои кнопки разборки стоят под строкой инструментов, пока не открыта пошаговая разборка.
  const extra=k=>k==='take'&&(!dm||dm.hidden)&&[...panes.take.children].some(e=>!e.hidden);
  const old=q('main'),header=q('header'),lesson=[...document.querySelectorAll('#lessonBar,body>.coach,main>.coach')];
  for(const f of o.face||[]){const e=q(f);if(e){e.classList.add('fFace');scene.append(e)}}
  old.before(app);app.append(header,...lesson,scene,strip,sheet,bar);
  // Окна лежали в прежней разметке, она теперь скрыта.
  for(const d of old.querySelectorAll('dialog'))body.append(d);
  old.classList.add('fGone');old.id='fOld';

  // Инструменты: общий порядок, особые кнопки прибора следом за общими.
  function sort(){
   for(const b of rail.children){
    const n=modeOf(b),i=ORDER.indexOf(n),g=TAKE.test(n)?'take':'view';
    if(b.dataset.g!==g){b.style.order=i<0?20:i;b.dataset.g=g}
   }
  }
  sort();new MutationObserver(sort).observe(rail,{childList:true});

  // Кнопки сцены
  const right=make('div','fRight'),cam=make('button','fCam',svg('M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.500 3.500 0 1 0 .01 0')),full=make('button','fFull',svg(EXPAND)),level=make('button','fLevel',CIIcons.svg('level'));
  cam.setAttribute('aria-label','Камера: свет, фиксация, масштаб');cam.setAttribute('aria-pressed','false');full.setAttribute('aria-label','На весь экран');full.setAttribute('aria-pressed','false');level.setAttribute('aria-label','Выровнять прибор');level.title='Выровнять прибор';
  right.append(cam,full);if(window.CISound)right.prepend(CISound.button());
  const read=make('div','fRead','<small></small><b></b><i></i>');
  const note=make('div','fBad');note.setAttribute('role','status');
  scene.append(right,read,level,note);
  cam.onclick=()=>cam.setAttribute('aria-pressed',body.classList.toggle('fCamOn'));
  level.onclick=()=>viewer()?.level();
  const keep=fn=>{viewer()?.hold();fn();dispatchEvent(new Event('resize'))};
  let big=false;
  function setFull(on){
   if(big===on)return;big=on;CILayers.full(on,()=>setFull(false));
   keep(()=>body.classList.toggle('fFullOn',on));
   full.innerHTML=svg(on?SHRINK:EXPAND);full.setAttribute('aria-label',on?'Свернуть':'На весь экран');full.setAttribute('aria-pressed',String(on));
  }
  full.onclick=()=>setFull(!big);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&big&&!document.querySelector('dialog[open]'))setFull(false)});

  // ---------- Разделы
  let now='',last='set';
  const button=k=>{const [,name,d]=TABS.find(t=>t[0]===k),b=make('button','',(d?svg(d):'')+'<span></span>');b.lastChild.textContent=o.names?.[k]||name;b.dataset.t=k;return b};
  bar.replaceChildren(...BAR.filter(k=>k==='more'?MORE.some(has):has(k)).map(button));
  sub.replaceChildren(...MORE.filter(has).map(button));
  if(!has(last))last=MORE.find(has);
  function open(k){
   if(k==='more')k=last;if(k===now)return;
   if(MORE.includes(k))last=k;
   keep(()=>{
    now=k;const tools=k==='view'||k==='take';
    if(tools){rail.dataset.only=k;rail.scrollLeft=0}
    strip.hidden=!tools;sheet.hidden=!k||tools&&!extra(k);sheet.scrollTop=0;
    for(const n in panes)panes[n].hidden=n!==k;
    sub.hidden=!MORE.includes(k);
    for(const b of sub.children)b.setAttribute('aria-pressed',String(b.dataset.t===k));
    for(const b of bar.children)b.setAttribute('aria-expanded',String(b.dataset.t===k||b.dataset.t==='more'&&MORE.includes(k)));
    body.dataset.pane=k;
   });
   if(k&&k!=='take'&&k!=='view'&&dm&&!dm.hidden)window.__dismantle?.close();
  }
  bar.onclick=e=>{const k=e.target.closest('button')?.dataset.t;if(k)open(k===now||k==='more'&&MORE.includes(now)?'':k)};
  sub.onclick=e=>{const k=e.target.closest('button')?.dataset.t;if(k)open(k)};
  grip.onclick=()=>open('');
  let y0=null;grip.onpointerdown=e=>{y0=e.clientY;grip.setPointerCapture(e.pointerId)};grip.onpointerup=e=>{if(y0!==null&&e.clientY-y0>24)open('');y0=null};

  // Пошаговая разборка встаёт на место раздела. Часть стендов строит 3D при первом показе, поэтому ждём её.
  let dm=null;
  function adopt(){
   if(dm||!(dm=q('.dmPanel')))return;sheet.after(dm);
   const sync=()=>{if(!dm.hidden){leave();if(now!=='take')open('take')}if(now==='take')sheet.hidden=!extra(now)};
   new MutationObserver(sync).observe(dm,{attributes:true,attributeFilter:['hidden']});sync();
  }

  // ---------- Приближение щипком убирает кнопки, одно касание возвращает
  let fingers=new Set(),from=1,pinched=false,tap=null;
  const zoomed=()=>{const h=viewer(),on=!!h&&(h.grown>1.12||Math.abs(Math.sin(h.rig.get().ro||0))>.02);if(body.classList.contains('fZoomed')!==on)body.classList.toggle('fZoomed',on)};
  function clean(on){
   body.classList.remove('fPinch');if(body.classList.contains('fClean')===on)return;
   keep(()=>body.classList.toggle('fClean',on));zoomed();
  }
  const leave=()=>clean(false);
  const onStage=e=>e.target.nodeName==='CANVAS'&&stage.contains(e.target);
  addEventListener('pointerdown',e=>{
   if(!onStage(e))return;if(e.isPrimary)fingers.clear();fingers.add(e.pointerId);
   tap=fingers.size===1?{x:e.clientX,y:e.clientY,t:e.timeStamp}:null;
   if(fingers.size===2){pinched=true;from=viewer()?.grown||1}
  },true);
  addEventListener('pointermove',e=>{
   if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>8)tap=null;
   if(pinched&&fingers.size===2&&!body.classList.contains('fClean'))body.classList.toggle('fPinch',(viewer()?.grown||1)>Math.max(1.12,from*1.04));
  },true);
  const up=e=>{
   if(!fingers.delete(e.pointerId))return;
   if(pinched&&!fingers.size){
    pinched=false;const g=viewer()?.grown||1;
    if(g>Math.max(1.12,from*1.04))clean(true);else if(g<1.12)clean(false);else body.classList.remove('fPinch');
    tap=null;return;
   }
   // Касание по чистому экрану только возвращает кнопки: деталь под пальцем не выбирается.
   if(e.type==='pointerup'&&tap&&e.timeStamp-tap.t<500&&body.classList.contains('fClean')){e.stopImmediatePropagation();e.target.dispatchEvent(new CustomEvent('cis:tap',{detail:{x:e.clientX,y:e.clientY,t:e.timeStamp}}));clean(false)}
   tap=null;
  };
  addEventListener('pointerup',up,true);addEventListener('pointercancel',up,true);

  // ---------- Показание и отметка отказа
  const fault=q(o.fault||'#fault'),broken=()=>!!fault&&fault.selectedIndex>0;
  // Ключ — отказ и модель: стенд может сменить их и сам, например сбросом.
  let shown='';
  const key=()=>broken()&&!body.classList.contains('lesson')&&!body.classList.contains('practice')?fault.value+'|'+(q('#title,#model')?.textContent||''):'';
  const find=()=>typeof o.faults==='function'?o.faults(fault.value):o.faults?.[fault.value];
  function tick(){
   const v=o.read?.()||[];[...read.children].forEach((e,i)=>{const t=v[i]||'';if(e.textContent!==t)e.textContent=t});
   for(const b of [...bar.children,...sub.children])if(b.dataset.t==='bad'||b.dataset.t==='more')b.classList.toggle('warn',broken());
   const show=(o.face||[]).map(q).some(e=>e&&!e.hidden),flat=!show&&!(canvas()&&canvas().checkVisibility());
   // На панели и схеме метки на детали нет, поэтому отказ назван строкой внизу сцены.
   const f=broken()&&find(),text=f&&(show||flat)?f.text:'';if(note.textContent!==text)note.textContent=text;
   body.classList.toggle('fFaceOn',show);body.classList.toggle('fFlat',flat);
   adopt();if(now==='take'&&sheet.hidden===extra(now))keep(()=>sheet.hidden=!extra(now));
   zoomed();if(key()!==shown)showFault();
  }
  setInterval(tick,120);
  // Выбранный отказ показываем на самом приборе: нужный вид, красная деталь, метка и подлёт камеры.
  function showFault(){
   const id=key(),f=id&&find();
   const spot=canvas()?.ciInspector;
   if(!f||!f.part&&!f.objs){if(shown&&spot?.fault(null))viewer()?.home();shown=id;return}
   const mode=[...rail.children].find(b=>modeOf(b)===(f.mode||'solid'));
   if(mode&&mode.ariaPressed!=='true'&&!mode.disabled)mode.click();
   shown=id;leave();
   // Стенд меняет режим в следующем кадре, 3D может строиться впервые.
   let n=0;const go=()=>{const c=canvas()?.ciInspector;if(shown!==id||key()!==id)return;if(c)c.fault(f);else if(n++<40)setTimeout(go,100)};
   requestAnimationFrame(()=>requestAnimationFrame(go));
  }

  // ---------- Справка: длинный текст сложен по заголовкам
  function tidy(d){
   if(d.classList.contains('partView')||d.classList.contains('courseList')||d.querySelector('.fFold'))return;
   const h=d.querySelector('h2');if(!h||d.textContent.length<900)return;
   const top=h.closest('.dlgHead')||h;let box=null;
   for(const e of [...d.children]){
    if(e===top||e.tagName==='FORM')continue;
    const head=/^H[234]$/.test(e.tagName);
    if(!box||head){box=make('details','fFold');const s=make('summary','');s.textContent=head?e.textContent:'Главное';box.append(s);box.open=!d.querySelector('.fFold');d.append(box);if(head){e.remove();continue}}
    box.append(e);
   }
   d.scrollTop=0;
  }
  const watch=d=>{new MutationObserver(()=>{if(d.open)tidy(d)}).observe(d,{attributes:true,attributeFilter:['open']});if(!d.matches('.partView'))d.addEventListener('click',e=>{if(e.target===d)d.close()})};
  for(const d of document.querySelectorAll('dialog'))watch(d);

  // Открыть раздел, где лежит элемент.
  function reveal(e){
   e=q(e);if(!e)return false;leave();
   if(rail.contains(e))open(e.dataset.g||'view');
   else{const p=e.closest('.fPane');if(p)open(p.dataset.p);else if(e.closest('.viewBar')&&/light|lock|plus|minus/.test(e.dataset.view||'')&&!body.classList.contains('fCamOn'))cam.click()}
   return e.offsetWidth>0;
  }
  body.classList.add('fr');open(has('view')?'view':'ctl');tick();
  Object.assign(api,{open,reveal,showFault,leave});
 }
 return Object.assign(start,{api,open:k=>api.open(k),reveal:e=>api.reveal(e),showFault:()=>api.showFault(),leave:()=>api.leave?.()});
})();
