// Package the catalog and all labs for file://. Reuse shared scripts once.
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'..',p),'utf8');
let catalog=read('index.html').replace(/<link [^>]+>/g,'')
 .replace(/src="(icons\/icon-192\.png)(?:\?[^"]*)?"/,(_,file)=>'src="data:image/png;base64,'+fs.readFileSync(path.resolve(__dirname,'..',file)).toString('base64')+'"')
 .replace('<script src="core/actions.js"></script>',()=>'<script>'+read('core/actions.js')+'</script>')
 .replace('<script src="core/naryad/jobs.js"></script>',()=>'<script>'+read('core/naryad/jobs.js')+'</script>')
 .replace('</head>',()=>'<style>'+read('core/theme.css')+read('core/actions.css')+'</style></head>')
 .replace(/function unavailable\(\)[\s\S]*?<\/script>/,"statusEl.textContent='Автономная версия';statusEl.dataset.ok='';</script>");
// Снимки карточек и второй заявки баннера.
for(const id of [...JSON.parse(read('units/index.json')).map(x=>x.id),'naryad-fv']){
 const file='icons/units/'+id+'.webp';
 catalog=catalog.replaceAll('"'+file+'"','"data:image/webp;base64,'+fs.readFileSync(path.resolve(__dirname,'..',file)).toString('base64')+'"');
}
const files={},pages={};
for(const item of JSON.parse(read('units/index.json'))){
 const p=item.path.split('#')[0],dir=path.posix.dirname(p);
 if(pages[p])continue;
 pages[p]=read(p).replace(/<link rel="manifest".*?>/,'').replace(/<script>if\('serviceWorker'.*?<\/script>/,'')
 .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,src)=>'<style>'+read(path.join(dir,src))+'</style>')
 .replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>{
  const key=path.posix.join(dir,src);
  files[key]=read(key);return '<!--LIB '+key+'-->';
 }).replace(/<a class="back"[^>]*>/,'<a class="back" href="#" onclick="parent.closeLab();return false">');
}
function bundle(){
 const frame=document.createElement('iframe');
 frame.title='C&I Simulator';
 frame.style='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:20;background:var(--bg)';
 const page=(p,k)=>pages[p].replace('<body>','<body data-initial="'+(k||'')+'">')
   .replace(/<!--LIB (.*?)-->/g,(_,key)=>'<script>'+files[key]+'<'+ '/script>')
   .replace('data-skin="navy"','data-skin="'+skin.value+'"');
 // Стенд узла поверх сборки (core/nest.js).
 window.labPage=id=>page('units/lab/index.html',id);
 function route(){
  // #стенд или #naryad/заявка
  const [id,sub]=location.hash.slice(1).split('/'),item=[...document.querySelectorAll('.unit')].find(a=>a.dataset.id===id);
  if(!item){frame.remove();frame.srcdoc='';document.body.style.overflow='';refresh();return}
  if(currentFolder!=='all')folder(item.closest('nav').id);
  const [p,k]=item.getAttribute('href').split('#');
  frame.srcdoc=page(p,sub||k);document.body.style.overflow='hidden';if(!frame.isConnected)document.body.append(frame);
 }
 for(const a of document.querySelectorAll('.unit'))a.onclick=e=>{e.preventDefault();location.hash=a.dataset.id};
 // Баннер перерисовывается, поэтому касание ловим на ленте.
 document.getElementById('ad').addEventListener('click',e=>{const a=e.target.closest('.adGo');if(a){e.preventDefault();location.hash='naryad/'+a.dataset.job}});
 window.closeLab=()=>{history.replaceState(null,'',location.href.split('#')[0]);route()};
 window.addEventListener('hashchange',route);route();
}
const inline=JSON.stringify({pages,files}).replace(/</g,'\\u003c');
catalog=catalog.replace('</body>',()=>'<script>const {pages,files}='+inline+';('+bundle.toString()+')()</script></body>');
fs.writeFileSync(path.resolve(__dirname,'../dist/CI-Simulator.html'),catalog);
