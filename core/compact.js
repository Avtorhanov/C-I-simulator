// Общая оболочка стендов. Перемещаем существующие элементы вместе с обработчиками.
(()=>{
 const el=id=>document.getElementById(id);
 const scene=el('scene')||el('studio'),aside=document.querySelector('aside');
 const icons={
  settings:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 4h4v4H7zM13 10h4v4h-4zM7 16h4v4H7z',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  chart:'M3 3v17h18M6 15l4-5 4 3 7-8',
  journal:'M8 5H5v16h14V5h-3M8 3h8v4H8zM9 11h6m-6 5h6'
 };
 function fold(section,key,label){
  const box=document.createElement('details'),head=document.createElement('summary');
  box.className='drawer';box.id=key+'Drawer';
  head.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[key]+'"/></svg>';
  head.append(label);
  section.before(box);box.append(head,section);
  box.hidden=section.hidden;
  new MutationObserver(()=>{box.hidden=section.hidden}).observe(section,{attributes:true,attributeFilter:['hidden']});
  return box;
 }
 const menu=document.querySelector('main>nav:not([hidden])');
 if(menu){
  const family=document.querySelector('header strong'),picker=document.createElement('details');
  const label=document.createElement('summary'),title=el('title')||document.createElement('b');
  picker.className='modelPicker';label.setAttribute('aria-label','Выбор модели');
  family.before(picker);label.append(title,family);picker.append(label,menu);
  function updateTitle(){
   const name=(el('title')||el('model')).textContent;
   if(title.textContent!==name)title.textContent=name;
  }
  updateTitle();
  if(el('model'))new MutationObserver(updateTitle).observe(el('model'),{childList:true});
  menu.onclick=()=>{picker.open=false;label.focus({preventScroll:true})};
  document.addEventListener('click',e=>{if(!picker.contains(e.target))picker.open=false});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&picker.open){picker.open=false;label.focus()}});
  const back=document.querySelector('.back');
  if(back){back.textContent='←';back.setAttribute('aria-label','Каталог')}
  el('info').textContent='ⓘ';el('info').setAttribute('aria-label','О модели');
 }
 if(el('studio')){
  const controls=document.createElement('section');
  controls.className='panel';
  const children=[...aside.children];
  controls.append(...children.slice(children.indexOf(el('fault').closest('label'))));
  aside.append(controls);
 }
 const settings=el('settings')||aside.querySelector('.panel');
 if(settings){
  const box=fold(settings,'settings','Настройки стенда');
  const badge=document.createElement('small'),fault=el('fault');
  box.firstChild.append(badge);
  function faultState(){
   const text=fault.selectedOptions[0]?.textContent||'';
   if(badge.textContent!==text)badge.textContent=text;
   badge.classList.toggle('warn',fault.value!=='ok');
  }
  faultState();
  document.addEventListener('change',faultState);
  document.addEventListener('click',faultState);
  new MutationObserver(faultState).observe(fault,{childList:true,subtree:true});
 }
 if(el('book')){
  const book=fold(el('book'),'book','Учебник');
  el('mission').addEventListener('change',()=>{book.open=el('mission').value!=='free'});
 }else if(el('readout')||el('presets')){
  // Быстрые значения есть не у всех стендов: без них показания идут сразу под регулятором.
  if(el('presets'))el('minimal').after(el('presets'));
  if(el('channels'))el('minimal').after(el('channels'));
  if(el('detail'))aside.prepend(el('detail'));
  for(const key of ['mountInfo','desc']){
   if(el(key))settings.prepend(el(key));
  }
  // Измеренное значение и единицы остаются видны при закрытых настройках.
  const readings=document.createElement('div');readings.className='measure';
  const row=el('amps').closest('.line');
  readings.append(row,el('fill').parentElement,settings.querySelector('.values'));
  if(el('actual'))readings.append(el('actual'));
  (el('presets')||el('channels')||el('minimal')).after(readings);
 }
 if(el('lessons'))fold(el('lessons'),'book','Учебник');
 const chart=document.querySelector('.trend');
 if(chart)fold(chart,'chart','График');
 if(el('journal'))fold(el('journal'),'journal','Журнал');
 // Оставляем место под рабочей частью для чтения и ввода на небольшом экране.
 function fit(){
  if(document.body.classList.contains('big'))return;
  const h=scene.offsetHeight;
  scene.style.setProperty('--scene-height',h+'px');
  const pinned=Math.max(0,Math.min(h,innerHeight-218));
  scene.style.setProperty('--pin-offset',(pinned-h)+'px');
  document.documentElement.style.setProperty('--pinned',pinned+'px');
 }
 new ResizeObserver(fit).observe(scene);
 addEventListener('resize',fit);fit();
})();
