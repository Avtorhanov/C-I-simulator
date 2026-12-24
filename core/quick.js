// Миниатюры режимов под прибором, обычный и полноэкранный вид: принцип, разрез, рентген и другие.
// Кнопки повторяют кнопки стенда, поэтому логика режимов остаётся на своём месте.
(()=>{
 const q=s=>document.querySelector(s),scene=q('#scene')||q('#studio'),bar=q('#minimal');
 if(!scene||!bar)return;
 const icon=d=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
 const list=[
  ['two','Принцип','[data-v=diagram],#two'],
  ['panel','Панель','[data-v=hmi],#board'],
  ['solid','3D','[data-v=solid],[data-mode=solid]'],
  ['cut','Разрез','[data-v=cut],[data-mode=cut]'],
  ['cell','Ячейка','[data-mode=cell]'],
  ['xray','Рентген','[data-v=xray],[data-mode=xray]'],
  ['explode','Разнести','[data-v=explode],[data-mode=explode]'],
  ['focus','Узел','#focus'],
  ['labels','Подписи','#labels'],
  ['home','Ракурс','#home'],
  ['parts','Детали','.partsBtn']
 ];
 const rail=document.createElement('div'),row=document.createElement('div'),hide=document.createElement('button'),back=document.createElement('button');
 rail.id='quick';row.className='row modeRail';row.setAttribute('role','group');row.setAttribute('aria-label','Режимы просмотра');hide.className='quickHide';
 const only=q('#views')?.hidden,made=[];
 const flat=()=>[q('[data-v=diagram]'),q('#two')].some(b=>b?.ariaPressed==='true');
 const board=()=>[q('[data-v=hmi]'),q('#board')].some(b=>b?.ariaPressed==='true');
 for(const [key,name,find] of only?[]:list){
  if(key!=='parts'&&!q(find)||key==='panel'&&q(find).hidden)continue;
  const b=document.createElement('button');b.dataset.q=key;b.innerHTML=CIIcons.svg(key)+'<span>'+name+'</span>';
  b.onclick=()=>{
   // В газоанализаторах и клапанах режимы 3D доступны после возврата из схемы.
   if(q(find).dataset.mode&&(flat()||board()))q('#three').click();
   q(find).click();sync();
  };
  row.append(b);made.push([key,find,b]);
 }
 document.body.classList.add('quickRail');
 // Панель без других видов: миниатюр нет, прятать нечего.
 if(only)return document.body.classList.add('quickOnly');
 // Строка скрыта — возврат к исходному ракурсу остаётся под рукой.
 back.className='quickBack';back.ariaLabel='Исходный ракурс';back.innerHTML=CIIcons.svg('home');back.onclick=()=>q('#home')?.click();
 rail.append(row,back,hide);bar.before(rail);
 let shut=false;try{shut=localStorage.getItem('cis.quick')==='0'}catch{}
 const set=(b,k,v)=>{if(b.getAttribute(k)!==String(v))b.setAttribute(k,v)};
 function sync(){
  const f=flat(),p=board();
  for(const [key,find,b] of made){
   const src=q(find),mode=src?.dataset.mode;
   const on=key==='home'||key==='parts'?null:key==='labels'||key==='focus'?src.ariaPressed==='true':src.ariaPressed==='true'&&(!mode||!f&&!p);
   if(on!==null)set(b,'aria-pressed',on);
   const off=key==='labels'?p||src.disabled:key==='focus'?f||p||src.hidden||src.disabled:key==='home'||key==='parts'?f||p||!src||src.disabled:src.disabled||!!mode&&q('#three').disabled;
   if(b.disabled!==off)b.disabled=off;
   if(key==='home'&&back.hidden!==off)back.hidden=off;
  }
 }
 function fold(){
  document.body.classList.toggle('quickOff',shut);
  hide.innerHTML=icon(shut?'M6 15l6-6 6 6':'M6 9l6 6 6-6');
  hide.setAttribute('aria-label',shut?'Показать кнопки':'Скрыть кнопки');hide.setAttribute('aria-expanded',String(!shut));
 }
 hide.onclick=()=>{shut=!shut;try{localStorage.setItem('cis.quick',shut?'0':'1')}catch{}fold();dispatchEvent(new Event('resize'))};
 new MutationObserver(sync).observe(document.body,{subtree:true,attributes:true,attributeFilter:['aria-pressed','disabled','hidden','class']});
 fold();sync();
})();
