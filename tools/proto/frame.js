// Прототип единого каркаса стенда. Стенды в репозитории не меняются: файл подключает tools/proto/build.js.
// Элементы стенда переезжают в общий каркас вместе со своими обработчиками:
//   шапка · сцена 3D · инструменты · регулятор · панель раздела · разделы
// Варианты A, B, C отличаются только раскладкой и переключаются на ходу: postMessage({ui:'a'|'b'|'c'}).
(()=>{
 const $=id=>document.getElementById(id),q=s=>document.querySelector(s),body=document.body;
 const make=(tag,cls,html='')=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;if(tag==='button')e.type='button';return e};
 const svg=d=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
 const level=!!$('mounts'),lab=!!$('views');
 const up=(id,s)=>$(id)?.closest(s);

 const slow=$('slow'),slowRow=make('div','line','<span>Замедлить модель</span>');
 if(slow){slow.before(slowRow);slowRow.append(slow)}

 // Что в какой раздел попадает. Порядок и названия разделов одинаковы у всех приборов.
 const map=level?{
  ctl:[$('mounts'),$('mountNote'),$('valves')],
  see:[up('state','section')],
  set:[$('device'),up('product','label')],
  bad:[up('failure','label')],
  plot:[$('echo')]
 }:lab?{
  ctl:[$('split'),$('typ'),$('extra'),$('other')],
  see:[$('feedback'),$('explainNow'),up('actual','.line')],
  set:[slowRow,$('complex')],
  bad:[up('fault','.line'),$('faultMsg')],
  plot:[q('.trend:not(#journal)')]
 }:{
  ctl:[$('detail')],
  see:[q('#scene .measure'),$('facts'),$('caption'),$('mountInfo')],
  set:[$('mfRow'),up('base','div').querySelector('.second'),$('base'),$('tf'),$('optRow'),slowRow],
  bad:[up('fault','.line'),$('note'),$('zeroPractice')],
  plot:[q('.trend')]
 };
 const tabs=[
  ['view','Вид','M12 3 4 7.5v9l8 4.5 8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9'],
  ['take','Разбор','M4 4h6v6H4zM14 14h6v6h-6zM17 4v6m-3-3h6M7 14v6m-3-3h6'],
  ['ctl','Управление','M4 7h9m4 0h3M4 17h3m4 0h9M13 4.5h4v5h-4zM7 14.5h4v5H7z'],
  ['see','Показания','M4 17a9 9 0 1 1 16 0M12 15l4-6M12 15v.1'],
  ['set','Настройка','M5 4v5m0 5v6M12 4v9m0 5v2M19 4v2m0 5v9M3 11.500h4M10 15.500h4M17 8.500h4'],
  ['bad','Отказ','M12 4 2.500 20h19zM12 10v5M12 17.500v.1'],
  ['plot','График','M4 4v16h16M7 15l4-5 3 3 5-7'],
  ['more','Ещё','M5 12h.1M12 12h.1M19 12h.1']
 ];

 const app=make('div','fApp'),scene=$('scene'),dock=make('div','fDock'),sheet=make('div','fSheet'),bar=make('nav','fTabs'),panes={};
 bar.setAttribute('aria-label','Разделы стенда');sheet.hidden=true;
 const grip=make('button','fGrip');grip.setAttribute('aria-label','Свернуть раздел');
 const sub=make('div','fSub');sub.hidden=true;
 sheet.append(grip,sub);
 const rail=$('tools')||q('#quick .row'),drive=$('minimal')||$('panel');
 rail.classList.add('fRail');drive.classList.add('fDrive');
 for(const [k] of tabs){if(k==='more')continue;const p=panes[k]=make('div','fPane');p.dataset.p=k;p.hidden=true;sheet.append(p);for(const e of map[k]||[])if(e)p.append(e)}
 // Сброс у всех приборов живёт в «Настройке».
 const reset=$('reset');reset.innerHTML='Сброс стенда';reset.removeAttribute('aria-label');panes.set.append(reset);
 const header=q('header');
 app.append(header,scene,dock,sheet,bar);body.prepend(app);
 dock.append(rail,drive);
 // Пошаговая разборка занимает место панели раздела.
 let dm=null;
 function strip(){
  if(dm)return;dm=q('.dmPanel');if(!dm)return;dock.after(dm);
  new MutationObserver(()=>{if(!dm.hidden&&now)open('')}).observe(dm,{attributes:true,attributeFilter:['hidden']});
 }
 for(const e of document.querySelectorAll('main,.quickHide'))e.classList.add('fGone');

 // Шапка одинакова: назад, название со списком моделей, уроки, справка.
 if(level){
  const t=q('.headTitle'),pick=make('details','modelPicker'),s=make('summary','');s.setAttribute('aria-label','Выбор модели');
  t.before(pick);s.append($('title'),make('strong','','Уровнемеры'));$('models').className='';pick.append(s,$('models'));t.remove();
  $('models').addEventListener('click',()=>pick.open=false);document.addEventListener('click',e=>{if(!pick.contains(e.target))pick.open=false});
 }
 // Кнопки сцены: слева назад и общий вид, справа камера и полный экран.
 const right=make('div','fRight'),cam=make('button','fCam',svg('M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.500 3.500 0 1 0 .01 0')),full=make('button','fFull',svg('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'));
 cam.setAttribute('aria-label','Кнопки камеры');cam.setAttribute('aria-pressed','false');full.setAttribute('aria-label','На весь экран');
 right.append(cam,full);scene.append(right);
 cam.onclick=()=>cam.setAttribute('aria-pressed',body.classList.toggle('fCamOn'));
 full.onclick=()=>{const on=body.classList.toggle('fFullOn');full.innerHTML=svg(on?'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5':'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5');full.setAttribute('aria-label',on?'Свернуть':'На весь экран');if(on)open('')};
 // Главное показание: у всех в одном углу.
 const read=make('div','fRead','<small></small><b></b><i></i>');scene.append(read);
 const txt=id=>$(id)?.textContent.trim()||'';
 function reading(){
  const v=level?['Ток петли',txt('vAmp'),txt('vLevel')]:lab?['Выход A',txt('pvmini'),txt('phase')]:['Ток петли',txt('amps')+' мА','Δp '+txt('pv').replace(/^Δp\s*/,'')];
  [...read.children].forEach((e,i)=>{if(e.textContent!==v[i])e.textContent=v[i]});
  const f=$('failure')||$('fault'),warn=!!f&&f.selectedIndex>0;
  for(const b of bar.children)if(b.dataset.t==='bad'||b.dataset.t==='more')b.classList.toggle('warn',warn);
 }
 setInterval(reading,120);

 // Порядок инструментов общий, особые кнопки прибора стоят в конце.
 const order=['3D','Разрез','Рентген','Разнести','Разобрать','Детали','Подписи','Принцип'];
 for(const b of rail.children){const n=b.textContent.trim(),i=order.indexOf(n);b.style.order=i<0?20:i;b.dataset.g=/Разнести|Разобрать|Детали|Узел/.test(n)?'take':'view'}

 let ui='a',now='',last='set';
 const inMore=['set','bad','plot'];
 function open(k){
  if(k==='more')k=last;
  if(k&&inMore.includes(k))last=k;
  now=k;const c=ui==='c';
  for(const n in panes)panes[n].hidden=n!==k;
  sheet.hidden=!k;sheet.scrollTop=0;
  if(c){
   rail.dataset.only=k==='take'?'take':'view';
   if(k==='view'||k==='take')panes[k].append(rail);
  }
  sub.hidden=!(c&&inMore.includes(k));for(const b of sub.children)b.setAttribute('aria-pressed',b.dataset.t===k);
  for(const b of bar.children){const on=b.dataset.t===k||b.dataset.t==='more'&&c&&inMore.includes(k);b.setAttribute('aria-expanded',on)}
  // «Разобрать» и раздел не открываются вместе.
  if(k&&k!=='take'&&dm&&!dm.hidden)window.__dismantle?.close?.();
 }
 function set(v){
  ui=v;body.classList.remove('uiA','uiB','uiC');body.classList.add('ui'+v.toUpperCase());
  const list=v==='c'?['view','take','ctl','see','more']:['ctl','see','set','bad','plot'];
  const button=k=>{const [,name,d]=tabs.find(t=>t[0]===k),b=make('button','',svg(d)+'<span>'+(k==='plot'&&level?'Эхограмма':name)+'</span>');b.dataset.t=k;return b};
  bar.replaceChildren(...list.map(button));
  sub.replaceChildren(...inMore.map(k=>{const b=button(k);b.querySelector('svg').remove();return b}));
  if(v==='b')scene.append(rail);else dock.prepend(rail);
  if(v==='c')panes.ctl.prepend(drive);else dock.append(drive);
  open('');
 }
 bar.onclick=sub.onclick=e=>{const k=e.target.closest('button')?.dataset.t;if(!k)return;
  if(e.currentTarget===bar&&(k===now||k==='more'&&inMore.includes(now)))open('');else open(k)};
 grip.onclick=()=>open('');
 let y0=null;grip.onpointerdown=e=>{y0=e.clientY;grip.setPointerCapture(e.pointerId)};grip.onpointerup=e=>{if(y0!==null&&e.clientY-y0>24)open('');y0=null};

 // Справка: окно поверх, длинный текст сложен по заголовкам.
 function tidy(d){
  if(d.querySelector('.fFold')||d.id!=='help'&&d.id!=='dialog')return;
  const h=d.querySelector('h2');if(!h)return;
  const top=h.closest('.dlgHead')||h;let box=null,first=true;
  for(const e of [...d.children]){
   if(e===top||e.tagName==='FORM'||e.id==='about')continue;
   if(!box||/^H[23]$/.test(e.tagName)){box=make('details','fFold');box.append(make('summary','',/^H[23]$/.test(e.tagName)?e.textContent:'Главное'));box.open=first;first=false;d.append(box);if(/^H[23]$/.test(e.tagName)){e.remove();continue}}
   box.append(e);
  }
  d.scrollTop=0;
 }
 for(const d of document.querySelectorAll('dialog')){
  if(d.closest('main'))body.append(d);
  new MutationObserver(()=>{if(d.open)tidy(d)}).observe(d,{attributes:true,attributeFilter:['open']});
  d.addEventListener('click',e=>{if(e.target===d)d.close()});
 }
 // Уроки в прототипе не перенесены: их подсказки ведут к старым местам кнопок.
 const note=make('dialog','fNote','<h2></h2><p></p><button type="button">Понятно</button>');
 body.append(note);note.querySelector('button').onclick=()=>note.close();
 const say=(h,t)=>{note.querySelector('h2').textContent=h;note.querySelector('p').textContent=t;note.showModal()};
 document.addEventListener('click',e=>{
  const book=e.target.closest('#bookBtn,#lessons'),away=e.target.closest('.back,[data-a=trex],#complex');if(!book&&!away)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(book)say('Уроки','Уроки останутся, но в прототипе не подключены. Их подсказки перенесём на новые места кнопок, когда выберем вариант.');
  else say('Переход отключён','В прототипе только три прибора. В приложении эта кнопка работает как раньше.');
 },true);

 body.classList.add('fr');set(window.name==='b'||window.name==='c'?window.name:'a');reading();
 addEventListener('message',e=>{if(/^[abc]$/.test(e.data?.ui))set(e.data.ui)});
 // Первым открывается 3D без подписей.
 if(lab){q('[data-v=solid]').click();if($('labels').ariaPressed==='true')$('labels').click()}
 strip();
 window.CIFrame={set,open};
})();
