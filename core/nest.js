// Полный стенд узла поверх сборки: сборка под ним замирает и после возврата остаётся в той же точке.
//   CINest.open(id,seed) — открыть units/lab/index.html#id; seed = {cmd, bypass?, view} — рабочая точка узла в сборке
//   CINest.active — стенд открыт, сборке считать и рисовать не нужно
// Открытый стенд находит себя через frameElement.ciNest = {id, seed, go(id), close()}.
// Возврат: «← Сборка» на стенде, системная кнопка «Назад» или жест. Запись в истории одна на всё время, сколько бы узлов ни открыли.
(()=>{
 const local=()=>document.body.hasAttribute('data-initial');
 let box=null,back=null,leaving=false,queued=null;
 const main=()=>document.querySelector('main');
 function show(id,seed){
  const old=box?.querySelector('iframe');
  if(!box){
   back=document.activeElement;box=document.createElement('div');box.id='nest';
   box.innerHTML='<p role="status">Открываю стенд…</p>';document.body.append(box);
   main().inert=true;document.documentElement.classList.add('nesting');
  }
  if(old){free(old);old.remove()}
  // Каждый узел — новый iframe: первая загрузка не добавляет записей в историю.
  const f=document.createElement('iframe');f.title='Стенд узла';
  f.ciNest={id,seed,go:next=>show(next),close};
  f.onload=()=>{f.classList.add('ready');f.contentWindow?.focus()};
  if(local())f.srcdoc=parent.labPage(id);else f.src=new URL('../../lab/index.html#'+id,location.href).href;
  box.append(f);
 }
 // Браузер держит ограниченное число 3D-контекстов: отдаём контекст сразу, не дожидаясь сборщика мусора.
 function free(f){try{for(const c of f.contentDocument.querySelectorAll('canvas'))c.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()}catch{}}
 function drop(){
  if(!box)return;
  free(box.querySelector('iframe'));box.remove();box=null;
  main().inert=false;document.documentElement.classList.remove('nesting');
  dispatchEvent(new Event('resize'));back?.focus?.({preventScroll:true});
 }
 function close(){
  if(!box)return;
  drop();if(history.state?.ciNest){leaving=true;history.back()}
 }
 function open(id,seed){
  // «Детали» или полный экран ещё возвращают свою запись истории: ждём.
  if(!box&&window.CILayers?.busy)return CILayers.after(()=>open(id,seed));
  if(leaving){queued=[id,seed];return}
  if(!box)history.pushState({ciNest:id},'');
  show(id,seed);
 }
 addEventListener('popstate',e=>{
  if(leaving){leaving=false;const q=queued;queued=null;if(q)open(...q);return}
  const id=e.state?.ciNest;id?box||show(id):drop();
 });
 if(history.state?.ciNest)history.replaceState(null,'');
 window.CINest={open,close,get active(){return !!box},
  // Одиночная сборка из файла не содержит остальных стендов.
  get ready(){return local()?!!parent.labPage:location.protocol!=='file:'}};
})();
