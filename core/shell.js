// Подключается в <head> каждого стенда: тема из каталога до первой отрисовки и заполнение ползунков.
(()=>{
 try{
  const skin=JSON.parse(localStorage.getItem('cis.skin')??'"navy"');
  if(skin)document.documentElement.dataset.skin=skin;else delete document.documentElement.dataset.skin;
 }catch{}
 const paint=r=>{
  const min=+r.min||0,max=r.max===''?100:+r.max,fill=(max>min?100*(r.value-min)/(max-min):0).toFixed(1)+'%';
  if(r.dataset.fill!==fill){r.dataset.fill=fill;r.style.setProperty('--fill',fill)}
 };
 const all=()=>{if(!document.hidden)for(const r of document.querySelectorAll('input[type=range]'))paint(r)};
 document.addEventListener('input',e=>{if(e.target.type==='range')paint(e.target)});
 // Модель тоже двигает ползунок, событий ввода при этом нет.
 document.addEventListener('DOMContentLoaded',()=>{all();setInterval(all,120)});
})();
// Слои поверх стенда: полный экран и «Детали». Системная кнопка «Назад» или жест закрывает верхний слой, а не уводит со стенда.
//   const done=CILayers.open(close) — слой открыт, close() закроет его по «Назад»; done() — слой закрыли кнопкой
//   CILayers.full(on,close) — то же для полного экрана
//   CILayers.after(fn) — выполнить, когда история браузера освободится (core/nest.js добавляет в неё свою запись)
(()=>{
 const list=[],later=[],leave=[];let waiting=0;
 const at=()=>history.state?.ciLayer||0;
 function sync(){
  if(waiting||history.state?.ciNest)return;
  if(at()>list.length){waiting=setTimeout(free,700);try{history.go(list.length-at())}catch{free()}return}
  while(at()<list.length){const n=at()+1;try{history.pushState({ciLayer:n},'')}catch{break}if(at()!==n)break}
  while(later.length&&!waiting)later.shift()();
 }
 function free(){clearTimeout(waiting);waiting=0}
 addEventListener('popstate',()=>{
  const own=waiting;free();if(history.state?.ciNest)return;
  if(!own)while(list.length>at())list.pop().close();
  if(own||list.length||later.length)sync();
 });
 if(history.state?.ciLayer)history.replaceState(null,'');
 window.CILayers={get size(){return list.length},get busy(){return !!waiting},
  open(close){const l={close};list.push(l);sync();return ()=>{const i=list.indexOf(l);if(i>=0){list.splice(i,1);sync()}}},
  after(fn){waiting?later.push(fn):fn()},
  // Полный экран — слой и шаг для кнопки «Назад» у камеры.
  full(on,close){leave.splice(0).forEach(f=>f?.());if(on)leave.push(this.open(close),typeof MachineKit==='undefined'?null:MachineKit.viewer?.enter(close))}};
})();
// Единый набор иконок режимов: core/quick.js и core/communicators/view.js.
window.CIIcons={
 two:'M4 6h5v5H4zM15 13h5v5h-5zM9 8.500h8.500V13M15 15.500H6.500V11',
 panel:'M3 5h18v14H3zM6 8h12v5H6zM7 16h.1M12 16h.1M17 16h.1',
 solid:'M12 3 20 7.500v9L12 21l-8-4.500v-9ZM4 7.500 12 12l8-4.500M12 12v9',
 cut:'M12 3v18M12 5H5v14h7M15 5h1m3 0v1m0 3v2m0 3v2m0 2v1h-1m-3 0h-.500M5 9l4-4M5 14l7-7M6 18l6-6',
 cell:'M12 4a8 8 0 1 0 .1 0M12 4v16M8.500 8v8M15.500 8v8',
 xray:'M2.500 12Q12 1.500 21.500 12 12 22.500 2.500 12M12 9a3 3 0 1 0 .1 0',
 explode:'M9 9h6v6H9zM7 7 3.500 3.500M3.500 7V3.500H7M17 7l3.500-3.500M17 3.500h3.500V7M7 17l-3.500 3.500M3.500 17v3.500H7M17 17l3.500 3.500M20.500 17v3.500H17',
 labels:'M4 4h8l8 8-8 8-8-8ZM8 8h.1',
 focus:'M12 8a4 4 0 1 0 .1 0M12 3v3M12 18v3M3 12h3M18 12h3',
 home:'M19.500 12a7.500 7.500 0 1 1-2.200-5.300L20 9.400M20 4.500v5h-5',
 parts:'M4 4h7v7H4zM13 13h7v7h-7zM16.500 4v7M13 7.500h7M4 16.500h7',
 dismantle:'M14.500 6.500a4.500 4.500 0 0 1 5.500-3.500l-3 3 1 2 2 1 3-3a4.500 4.500 0 0 1-6 5.500L9 19.500a2 2 0 0 1-3-3ZM3 3h7M6.500 3v9M4.500 5.500h4M4.500 8h4',
 house:'M3.500 11.500 12 4l8.500 7.500M6 9.500V20h12V9.500M10 20v-6h4v6',
 light:'M8 3h8v3.500l-1.500 3V21h-5V9.500L8 6.500ZM8 6.500h8M12 12v2.500M4.500 3.500l-1.500-1M4 6.500H2M19.500 3.500l1.500-1M20 6.500h2',
 lock:'M6 11h12v9H6zM8.500 11V7.500a3.500 3.500 0 0 1 7 0V11M12 14.500v2',
 unlock:'M6 11h12v9H6zM8.500 11V6.500a3.500 3.500 0 0 1 6.700-1.400M12 14.500v2',
 level:'M3 12h4m10 0h4M7 12a5 5 0 0 1 10 0M12 4v2M4 18h16',
 fault:'M12 4 2.500 20h19zM12 10v5M12 17.500v.1',
 back:'M8.500 5 4 9.500l4.500 4.500M4 9.500h10a5 5 0 0 1 0 10H8',
 plus:'M10.500 4a6.500 6.500 0 1 0 .1 0M15.500 15.500 20.500 20.500M10.500 7.500v6M7.500 10.500h6',
 minus:'M10.500 4a6.500 6.500 0 1 0 .1 0M15.500 15.500 20.500 20.500M7.500 10.500h6',
 pulse:'M12 3v18M7 7q5 4 10 0M7 11.500q5 4 10 0M7 16q5 4 10 0',
 svg(k){return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+this[k]+'"/></svg>'}
};
// Полный экран сцены на стендах «Уровнемеры» и AMS Trex: сцена, миниатюры и регулятор.
document.addEventListener('DOMContentLoaded',()=>{
 const b=document.getElementById('wide');if(!b)return;
 const set=on=>{
  CILayers.full(on,()=>set(false));
  document.body.classList.toggle('wide',on);b.setAttribute('aria-label',on?'Свернуть':'На весь экран');b.setAttribute('aria-pressed',String(on));
  for(const n of document.querySelectorAll('header.shell,#side,#right'))n.inert=on;
 };
 b.onclick=()=>set(!document.body.classList.contains('wide'));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&document.body.classList.contains('wide')){e.stopImmediatePropagation();set(false)}},true);
});

// Строка миниатюр длиннее экрана: отмечаем сторону, где есть ещё кнопки, и держим выбранный режим на виду.
document.addEventListener('DOMContentLoaded',()=>{
 for(const r of document.querySelectorAll('.modeRail')){
  // Телефон: подписи слегка ужимаются под ширину экрана и системного шрифта, чтобы весь ряд был виден. Не хватило — ряд прокручивается.
  const fit=()=>{r.style.removeProperty('--fit');if(innerWidth>=600||!r.clientWidth)return;
   for(let k=.97,low=innerWidth>345?.86:.8;k>=low&&r.scrollWidth>r.clientWidth+1;k-=.03)r.style.setProperty('--fit',k.toFixed(2))};
  const mark=()=>{const end=r.scrollWidth-r.clientWidth,v=((r.scrollLeft>2?'l ':'')+(end-r.scrollLeft>2?'r':'')).trim();if(v)r.dataset.more=v;else delete r.dataset.more};
  r.addEventListener('scroll',mark,{passive:true});
  if(window.ResizeObserver)new ResizeObserver(()=>{fit();mark()}).observe(r);
  new MutationObserver(mark).observe(r,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});
  r.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const a=r.getBoundingClientRect(),c=b.getBoundingClientRect(),d=c.left<a.left+30?c.left-a.left-30:c.right>a.right-30?c.right-a.right+30:0;if(d)r.scrollBy({left:d,behavior:'smooth'})});
  fit();mark();
 }
});
