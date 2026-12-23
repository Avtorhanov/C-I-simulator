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
 pulse:'M12 3v18M7 7q5 4 10 0M7 11.500q5 4 10 0M7 16q5 4 10 0',
 svg(k){return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+this[k]+'"/></svg>'}
};
// Полный экран сцены на стендах «Уровнемеры» и AMS Trex: сцена, миниатюры и регулятор.
document.addEventListener('DOMContentLoaded',()=>{
 const b=document.getElementById('wide');if(!b)return;
 const set=on=>{
  document.body.classList.toggle('wide',on);b.setAttribute('aria-label',on?'Свернуть':'На весь экран');b.setAttribute('aria-pressed',String(on));
  for(const n of document.querySelectorAll('header.shell,#side,#right'))n.inert=on;
 };
 b.onclick=()=>set(!document.body.classList.contains('wide'));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&document.body.classList.contains('wide')){e.stopImmediatePropagation();set(false)}},true);
});
