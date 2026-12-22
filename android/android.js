// Только для APK. Файлы уже внутри приложения, поэтому офлайн-кэш сайта отключаем.
// Ссылка с blob: не скачивается во встроенном браузере, файл передаём оболочке.
(()=>{
 delete Navigator.prototype.serviceWorker;
 addEventListener('DOMContentLoaded',()=>{
  const e=document.getElementById('offline');
  if(e){e.textContent='Все стенды внутри приложения';e.dataset.ok=''}
 });
 const click=HTMLAnchorElement.prototype.click;
 HTMLAnchorElement.prototype.click=function(){
  if(!this.download||!this.href.startsWith('blob:')||!window.AndroidFiles)return click.call(this);
  const name=this.download;
  fetch(this.href).then(r=>r.blob()).then(blob=>{
   const f=new FileReader();
   f.onload=()=>AndroidFiles.save(name,blob.type.split(';')[0],f.result.slice(f.result.indexOf(',')+1));
   f.readAsDataURL(blob);
  });
 };
})();
