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
  ['dismantle','Разобрать','.dismantleBtn'],
  ['focus','Узел','#focus'],
  ['labels','Подписи','#labels'],
  ['parts','Детали','.partsBtn']
 ];
 const rail=document.createElement('div'),row=document.createElement('div'),hide=document.createElement('button');
 rail.id='quick';row.className='row modeRail';row.setAttribute('role','group');row.setAttribute('aria-label','Режимы просмотра');hide.className='quickHide';
 const only=q('#views')?.hidden,made=[];
 const flat=()=>[q('[data-v=diagram]'),q('#two')].some(b=>b?.ariaPressed==='true');
 const board=()=>[q('[data-v=hmi]'),q('#board')].some(b=>b?.ariaPressed==='true');
 const LAYER=/^(labels|focus|dismantle|parts)$/,viewer=()=>q('#gl')?.ciHand;let cam=null;
 for(const [key,name,find] of only?[]:list){
  if(key!=='parts'&&key!=='dismantle'&&!q(find)||key==='panel'&&q(find).hidden)continue;
  const b=document.createElement('button');b.dataset.q=key;b.innerHTML=CIIcons.svg(key)+'<span>'+name+'</span>';
  // В газоанализаторах и клапанах режимы 3D доступны после возврата из схемы.
  b.act=()=>{if(q(find).dataset.mode&&(flat()||board()))q('#three').click();q(find).click();sync()};
  b.onclick=()=>{
   // Режим — шаг для «Назад»: возвращаются прежний режим и ракурс. Слой выключается повторным нажатием.
   const was=made.find(([k,,x])=>!LAYER.test(k)&&x.ariaPressed==='true')?.[2],prev=/^(labels|focus)$/.test(key)?b:LAYER.test(key)||was===b?null:was;
   if(prev)viewer()?.mark(prev.act);
   b.act();
  };
  row.append(b);made.push([key,find,b]);
 }
 document.body.classList.add('quickRail');
 // Панель без других видов: миниатюр нет, прятать нечего.
 if(only)return document.body.classList.add('quickOnly');
 // Кнопки камеры стоят в строке «⛶» над сценой, одинаково в обычном и полноэкранном виде. Часть стендов строит 3D при первом показе.
 function camera(){
  const h=viewer(),tools=q(':is(#scene,#studio)>.tools:first-child');if(!h||!tools)return;
  cam=MachineKit.viewBar(h);tools.classList.add('camTools');tools.prepend(cam);tools.after(cam.note);document.body.classList.add('camRail');
 }
 rail.append(row,hide);bar.before(rail);
 let shut=false;try{shut=localStorage.getItem('cis.quick')==='0'}catch{}
 const set=(b,k,v)=>{if(b.getAttribute(k)!==String(v))b.setAttribute(k,v)};
 function sync(){
  const f=flat(),p=board();if(!cam)camera();if(cam&&cam.classList.contains('flat')!==(f||p))cam.classList.toggle('flat',f||p);cam?.lay();
  for(const [key,find,b] of made){
   const src=q(find),mode=src?.dataset.mode;
   const on=key==='parts'?null:key==='dismantle'?src?.ariaPressed==='true':key==='labels'||key==='focus'?src.ariaPressed==='true':src.ariaPressed==='true'&&(!mode||!f&&!p);
   if(on!==null)set(b,'aria-pressed',on);
   const off=key==='labels'?p||src.disabled:key==='focus'?f||p||src.hidden||src.disabled:key==='parts'||key==='dismantle'?f||p||!src||src.disabled:src.disabled||!!mode&&q('#three').disabled;
   if(b.disabled!==off)b.disabled=off;
   if(key==='dismantle'&&b.hidden!==(!src||src.hidden))b.hidden=!src||src.hidden;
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
