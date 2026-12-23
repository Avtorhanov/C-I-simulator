// Миниатюры режимов в полноэкранном виде: принцип, разрез, рентген и другие.
// Кнопки повторяют кнопки стенда, поэтому логика режимов остаётся на своём месте.
(()=>{
 const q=s=>document.querySelector(s),scene=q('#scene')||q('#studio'),bar=q('#minimal');
 if(!scene||!bar)return;
 const icon=d=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
 const box='M12 3 20 7.500v9L12 21l-8-4.500v-9ZM4 7.500 12 12l8-4.500M12 12v9';
 const list=[
  ['two','Принцип','[data-v=diagram],#two','M4 6h5v5H4zM15 13h5v5h-5zM9 8.500h8.500V13M15 15.500H6.500V11'],
  ['panel','Панель','[data-v=hmi],#board','M3 5h18v14H3zM6 8h12v5H6zM7 16h.1M12 16h.1M17 16h.1'],
  ['solid','3D','[data-v=solid],[data-mode=solid]',box],
  ['cut','Разрез','[data-v=cut],[data-mode=cut]','M12 3v18M12 5H5v14h7M15 5h1m3 0v1m0 3v2m0 3v2m0 2v1h-1m-3 0h-.500M5 9l4-4M5 14l7-7M6 18l6-6'],
  ['cell','Ячейка','[data-mode=cell]','M12 4a8 8 0 1 0 .1 0M12 4v16M8.500 8v8M15.500 8v8'],
  ['xray','Рентген','[data-v=xray],[data-mode=xray]','M2.500 12Q12 1.500 21.500 12 12 22.500 2.500 12M12 9a3 3 0 1 0 .1 0'],
  ['explode','Разнести','[data-v=explode],[data-mode=explode]','M9 9h6v6H9zM7 7 3.500 3.500M3.500 7V3.500H7M17 7l3.500-3.500M17 3.500h3.500V7M7 17l-3.500 3.500M3.500 17v3.500H7M17 17l3.500 3.500M20.500 17v3.500H17'],
  ['home','Ракурс','#home','M19.500 12a7.500 7.500 0 1 1-2.200-5.300L20 9.400M20 4.500v5h-5'],
  ['parts','Детали','.partsBtn','M4 4h7v7H4zM13 13h7v7h-7zM16.500 4v7M13 7.500h7M4 16.500h7']
 ];
 const rail=document.createElement('div'),row=document.createElement('div'),hide=document.createElement('button');
 rail.id='quick';row.className='row';row.setAttribute('role','group');row.setAttribute('aria-label','Режимы просмотра');hide.className='quickHide';
 const only=q('#views')?.hidden,made=[];
 const flat=()=>[q('[data-v=diagram]'),q('#two')].some(b=>b?.ariaPressed==='true');
 const board=()=>[q('[data-v=hmi]'),q('#board')].some(b=>b?.ariaPressed==='true');
 for(const [key,name,find,d] of only?[]:list){
  if(key!=='parts'&&!q(find)||key==='panel'&&q(find).hidden)continue;
  const b=document.createElement('button');b.dataset.q=key;b.innerHTML=icon(d)+'<span>'+name+'</span>';
  b.onclick=()=>{
   // В газоанализаторах и клапанах режимы 3D доступны после возврата из схемы.
   if(q(find).dataset.mode&&(flat()||board()))q('#three').click();
   q(find).click();sync();
  };
  row.append(b);made.push([key,find,b]);
 }
 if(only)document.body.classList.add('quickOnly');
 rail.append(row,hide);bar.before(rail);
 let shut=false;try{shut=localStorage.getItem('cis.quick')==='0'}catch{}
 const set=(b,k,v)=>{if(b.getAttribute(k)!==String(v))b.setAttribute(k,v)};
 function sync(){
  const f=flat(),p=board();
  for(const [key,find,b] of made){
   const src=q(find),mode=src?.dataset.mode;
   const on=key==='home'||key==='parts'?null:src.ariaPressed==='true'&&(!mode||!f&&!p);
   if(on!==null)set(b,'aria-pressed',on);
   const off=key==='home'||key==='parts'?f||p||!src||src.disabled:src.disabled||!!mode&&q('#three').disabled;
   if(b.disabled!==off)b.disabled=off;
  }
 }
 function fold(){
  document.body.classList.toggle('quickOff',shut);
  hide.innerHTML=icon(shut?'M6 15l6-6 6 6':'M6 9l6 6 6-6');
  hide.setAttribute('aria-label',shut?'Показать кнопки':'Скрыть кнопки');hide.setAttribute('aria-expanded',String(!shut));
 }
 hide.onclick=()=>{shut=!shut;try{localStorage.setItem('cis.quick',shut?'0':'1')}catch{}fold();dispatchEvent(new Event('resize'))};
 new MutationObserver(()=>{if(document.body.classList.contains('big'))sync()}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['aria-pressed','disabled','hidden','class']});
 fold();sync();
})();
