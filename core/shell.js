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
