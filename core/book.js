// Уроки за значком книги в шапке: одинаково на всех стендах, где есть обучение.
// Во время урока на экране остаются прибор и полоса с текущим шагом (.coach).
// Газоанализаторы строят окно сами (core/gas/panel.js), Trex, уровнемеры и калибраторы — через core/course.js и trainer.js.
const CIBook=(()=>{
 const $=id=>document.getElementById(id);
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
 const btn=(text,fn,cls='')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
 const title=()=>'Уроки · '+(document.querySelector('.modelPicker summary :is(b,h1),.headTitle b')?.textContent||'');
 // Значок в шапке слева от справки.
 function button(open){
  const b=btn('',open);b.id='bookBtn';b.setAttribute('aria-label','Уроки');
  b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 6Q8 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q16 3 12 6V21"/></svg>';
  $('info').before(b);return b;
 }
 function sheet(title){
  const dlg=el('dialog','courseList'),box=el('div','courseBox'),top=el('div','coachHead'),name=el('b','',title),x=btn('✕',()=>dlg.close());
  x.setAttribute('aria-label','Закрыть');top.append(name,x);box.append(top);dlg.append(box);document.body.append(dlg);
  dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
  return {dlg,box,name};
 }
 // rows: {t, goal, ok, key, run} или {g} — заголовок группы.
 function list(sh,rows){
  sh.box.replaceChildren(sh.box.firstChild,...rows.map(r=>{
   if(r.g)return el('h4','',r.g);
   const b=btn('',()=>{sh.dlg.close();r.run()},'courseItem'+(r.ok?' ok':'')),w=el('span');
   w.append(el('strong','',r.t));if(r.goal)w.append(el('small','',r.goal));
   b.append(w,el('i','',r.ok?'✓':'›'));b.dataset.job=r.key;return b;
  }));
  sh.dlg.showModal();
 }
 const flag=(k,on)=>{if(document.body.classList.contains(k)!==on)document.body.classList.toggle(k,on)};
 function bar(){const b=el('section','coach');b.id='lessonBar';b.hidden=true;b.setAttribute('aria-label','Урок');document.querySelector('header').after(b);return b}

 // ---------- Позиционеры: задания панели и учебник (core/lab/tutor.js)
 function positioners(){
  const sh=sheet('Уроки'),box=bar(),head=el('div','coachHead'),mission=$('mission'),book=$('book'),home=book.parentElement,pre=$('preflight'),preHome=pre.parentElement;
  const again=btn('↻',()=>$('restart').click()),quit=btn('✕',()=>go('free')),after=btn('Следующий урок',()=>go(next()),'main');
  again.setAttribute('aria-label','Начать урок заново');quit.setAttribute('aria-label','Закончить урок');
  head.append(again,quit);box.append(head,after);
  const view=()=>document.querySelector('[data-v=hmi]'),has=()=>document.body.classList.contains('panelMode')||!$('views').hidden&&!view().hidden;
  function go(job){
   if(!document.body.classList.contains('panelMode'))view().click();
   mission.value=job;mission.dispatchEvent(new Event('change',{bubbles:true}));if(job!=='free')scrollTo(0,0);
  }
  const jobs=()=>[...mission.options].map(o=>o.value).filter(v=>v!=='free');
  const next=()=>{const a=jobs();return a[(a.indexOf(Tutor.state().job)+1)%a.length]};
  const icon=button(()=>{
   sh.name.textContent=title();
   const done=(()=>{try{return JSON.parse(localStorage.getItem('cis.journal')||'[]')}catch{return []}})();
   const row=o=>({t:o.textContent,key:o.value,run:()=>go(o.value),ok:done.some?.(e=>e.op===o.textContent)});
   const rows=[...mission.children].flatMap(n=>n.tagName==='OPTGROUP'?[{g:n.label},...[...n.children].map(row)]:n.value==='free'?[]:[row(n)]);
   list(sh,[...rows,{g:'Без урока'},{t:'Свободный режим',goal:'Работа с панелью и запись своей операции',key:'free',run:()=>go('free')}]);
  });
  function sync(){
   const st=Tutor.state(),panel=document.body.classList.contains('panelMode'),on=panel&&!!st.job&&st.job!=='free'&&!!st.title;
   if(icon.hidden===has())icon.hidden=!has();
   if(box.hidden===on){
    box.hidden=!on;
    if(on){head.after(book);$('minimal').before(pre)}else{home.append(book);preHome.prepend(pre)}
   }
   if(after.hidden===!!st.done)after.hidden=!st.done;
   box.classList.toggle('ok',!!st.done);
   flag('lesson',on&&!st.done);
  }
  Tutor.onrender=sync;
  new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});
  new MutationObserver(sync).observe($('views'),{attributes:true,subtree:true,attributeFilter:['hidden']});
  sync();
 }

 // ---------- Практика датчиков и старых стендов клапанов: шаги в #task, отказ выбирают прямо в полосе
 function practice(){
  const gas=$('gasPanel'),sh=gas?null:sheet('Уроки'),box=bar(),head=el('div','coachHead'),name=el('b'),task=$('task'),cap=$('cap'),seq=$('seqSel');
  const fault=$('fault').closest('label,.line'),spot=document.createComment('fault'),valve=!!$('studio');
  const running=()=>!task.hidden,ended=()=>/пройдена/.test(task.textContent);
  const quit=btn('✕',stop);quit.setAttribute('aria-label','Закончить урок');
  head.append(name,quit);box.append(head,task);if(cap)box.append(cap);fault.before(spot);
  function stop(){
   if(cap&&!cap.hidden)$('capStop').click();
   if(running())((valve||gas)&&ended()?$('reset'):$('practice')).click();
  }
  const start=(t,id)=>()=>{stop();name.textContent=t;$(id).click();scrollTo(0,0)};
  // У газоанализаторов окно уроков своё, практика стоит в нём последней строкой.
  if(gas){
   const b=btn('Практика: отклик и отказы',()=>{b.closest('dialog').close();start('Практика','practice')()});b.id='practiceRow';$('lessons').append(b);
  }else button(()=>{
   sh.name.textContent=title();
   const rows=[{t:'Практика',goal:valve?'Ход, задание и отказ':'Ноль, середина шкалы, закупорка линии HP',key:'practice',run:start('Практика','practice')}];
   const zero=$('zeroPractice');
   if(zero&&!zero.hidden)rows.push({t:'Ноль под давлением',goal:'Подстройка через вентильный блок',key:'zero',run:start('Ноль под давлением','zeroPractice')});
   if(seq&&!$('seqBox').hidden){
    rows.push({g:'Пошаговые сценарии'});
    for(const o of seq.options)if(o.value)rows.push({t:o.textContent,key:'seq'+o.value,run(){stop();name.textContent=o.textContent;seq.value=o.value;seq.dispatchEvent(new Event('change',{bubbles:true}));scrollTo(0,0)}});
   }
   list(sh,rows);
  });
  function sync(){
   const work=running(),on=work||!!cap&&!cap.hidden;
   if(work&&!name.textContent)name.textContent='Практика';
   if(box.hidden===on)box.hidden=!on;
   const inBar=fault.parentElement===box;
   if(work&&!inBar)box.append(fault);else if(!work&&inBar)spot.after(fault);
   box.classList.toggle('ok',work&&ended());flag('practice',on&&!(work&&ended()));
  }
  for(const n of [task,cap])if(n)new MutationObserver(sync).observe(n,{attributes:true,attributeFilter:['hidden'],childList:true,characterData:true,subtree:true});
  sync();
 }
 document.addEventListener('DOMContentLoaded',()=>{
  if($('mission')&&typeof Tutor!=='undefined')positioners();
  else if($('practice')&&!document.documentElement.dataset.course)practice();   // data-course — уроки ведёт core/course.js
 });
 return {button,sheet,flag};
})();
