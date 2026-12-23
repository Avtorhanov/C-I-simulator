// Общие действия каталога и стендов: удержание → меню, свои названия, отправка команд, сообщения.
// Подключается в <head>. Названия хранятся в браузере: cis.names (подписи) и cis.catalog (карточки).
// Подпись меняется только на экране: исходный текст остаётся ключом, модель и уроки его не видят.
(root=>{
'use strict';
const KEY='cis.names',CAT='cis.catalog',HOLD=520,MOVE=10,MAX=60;

// ── Словарь подписей. Чистые функции, проверяются в test/actions.test.js ──
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
function parse(text){try{const v=obj(JSON.parse(text||'{}'));return {all:obj(v.all),units:obj(v.units)}}catch{return {all:{},units:{}}}}
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k)?o[k]:undefined;
const lookup=(d,unit,t)=>own(obj(own(d.units,unit)),t)??own(d.all,t);
const clean=t=>String(t??'').replace(/\s+/g,' ').trim().slice(0,MAX);
// Пустое имя или совпавшее с исходным снимает замену. Замена действует здесь или во всех стендах.
function rename(d,unit,from,to,everywhere){
 const here={...obj(own(d.units,unit))},all={...d.all},units={...d.units};
 delete here[from];to=clean(to);
 if(!to||to===from)delete all[from];
 else if(everywhere)all[from]=to;
 else here[from]=to;
 if(Object.keys(here).length)units[unit]=here;else delete units[unit];
 return {all,units};
}
// Показания не переименовываются: число с единицей или без неё.
const reading=t=>/^[<>≤≥≈+\-−×]?\s*\d+([.,:]\d+)?\s*(%|°C?|мА|mA|мВ|В|бар|кПа|мм|м|Ом|Ω|Гц|с|нл\/с)?$/.test(t);
const named=t=>t.length>0&&t.length<=80&&t.length>1&&/\p{L}/u.test(t)&&!reading(t);
// Ступени по модельному времени: [[значение, секунд]…]. next(t, текущее) → значение, null (ждать) или 'end'/'stop'.
function stepper(list,t0){
 let i=-1,at=t0,last;
 return (t,now)=>{
  if(t<at||i>=0&&now!==last)return 'stop';
  if(i>=0&&t-at<list[i][1])return null;
  if(++i>=list.length)return 'end';
  at=t;return last=list[i][0];
 };
}
const api={parse,lookup,rename,clean,reading,named,stepper};
if(typeof module==='object'&&module.exports){module.exports=api;return}

// ── Где мы ──
const doc=root.document,read=k=>{try{return localStorage.getItem(k)}catch{return null}},write=(k,v)=>{try{localStorage.setItem(k,v);return true}catch{return false}};
function hash(){
 let h=doc.body?.dataset.initial||location.hash.slice(1);
 if(!h&&doc.body?.hasAttribute('data-initial'))try{h=parent.location.hash.slice(1)}catch{}
 return h;
}
function unit(){
 const p=location.pathname,h=hash();
 if(p.includes('/units/level/'))return p.includes('3051l')?'3051L':h||'5300';
 if(p.includes('/units/instruments/')||/^(CD|L|CFA|CFC|CFP)$/.test(h))return '3051'+(h||'CD');
 if(doc.body?.hasAttribute('data-initial')){if(h)return h;try{return parent.location.hash.slice(1)||'catalog'}catch{return 'catalog'}}
 if(p.includes('/units/lab/'))return h||'fr';
 if(p.includes('/units/gas/'))return h||'atom';
 const c=p.match(/\/units\/communicators\/([\w-]*)/);if(c)return !c[1]||c[1]==='index'?'trex':c[1];
 return p.match(/\/units\/drives\/([\w-]+)/)?.[1]||'catalog';
}
let dict=parse(read(KEY)),place='catalog';
const card=()=>{try{return obj(obj(JSON.parse(read(CAT)||'{}')).items)[place]||{}}catch{return {}}};

// ── Замена подписей ──
// Не трогаем экраны и клавиши приборов, журнал, поля ввода и своё меню.
const SKIP='script,style,textarea,canvas,.ciUI,.fp,.mxFace,.mxKeys,#lcd,#face,#pad,#pc,#trex,#ops,#log,.cards,.folders,#catDlg';
const LIVE='output,#read,#actual,#amps,#pvmini,#mini,#sv,#stemValue,#airValue,#percent,#clock,#score,#total,#progress,#offline';
const HEAD='.modelPicker #title,header.shell .headTitle>b';
const memo=new WeakMap();
let watching=false;
const source=n=>{const r=memo.get(n);return r&&r.shown===n.data?r.orig:n.data};
function apply(n){
 const el=n.parentElement;if(!el||!n.data.trim()||el.closest(SKIP))return;
 const orig=source(n),key=orig.trim();let to=lookup(dict,place,key);
 const head=el.closest(HEAD);
 if(head){
  const maker=head.querySelector('.maker'),title=card().title;
  if(maker)maker.hidden=!!title;
  if(title&&!el.closest('.maker'))to=title;
 }
 const out=to===undefined?orig:orig.replace(key,()=>to);
 if(out===n.data)return;
 // У пункта списка без value значением служит текст: закрепляем исходное.
 if(el.tagName==='OPTION'&&!el.hasAttribute('value'))el.setAttribute('value',orig);
 memo.set(n,{orig,shown:out});n.data=out;
}
function walk(node){
 if(node.nodeType===3)return apply(node);
 if(node.nodeType!==1||node.closest(SKIP))return;
 const w=doc.createTreeWalker(node,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode())apply(n);
}
const watcher=new MutationObserver(list=>{for(const m of list)if(m.type==='characterData')apply(m.target);else for(const n of m.addedNodes)walk(n)});
function refresh(){
 place=unit();
 const it=card(),on=Object.keys(dict.all).length||own(dict.units,place)||it.title;
 // Наблюдатель нужен, только если есть что заменять.
 if(on&&!watching)watcher.observe(doc.body,{subtree:true,childList:true,characterData:true});
 if(!on&&watching)watcher.disconnect();
 watching=!!on;walk(doc.body);
 // Тег позиции в шапке. Стенды «Клапаны», «Приводы» и Trex показывают его сами.
 const sub=doc.querySelector('.modelPicker #title')?doc.querySelector('.modelPicker summary strong'):doc.querySelector('header.shell .headTitle>b')?doc.querySelector('header.shell .headTitle small'):null;
 if(sub)if(it.tag)sub.dataset.tag=it.tag+' · ';else delete sub.dataset.tag;
}
function setName(from,to,everywhere){dict=rename(dict,place,from,to,everywhere);const ok=write(KEY,JSON.stringify(dict));refresh();toast(ok?'Название сохранено':'Браузер не разрешил сохранить название',!ok)}

// ── Окна ──
const h=(tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const btn=(text,fn,cls='')=>{const b=h('button',cls,text);b.type='button';b.onclick=fn;return b};
function sheet(cls,label){
 const d=h('dialog','ciUI '+cls);d.setAttribute('aria-label',label);
 d.addEventListener('click',e=>{if(e.target===d)d.close()});
 d.addEventListener('close',()=>setTimeout(()=>d.remove(),400));
 // Клавиши стенда не должны срабатывать, пока открыто окно.
 d.addEventListener('keydown',e=>e.stopPropagation());
 doc.body.append(d);return d;
}
let toastTimer;
function toast(text,bad=false){
 let t=doc.querySelector('.ciToast');
 if(!t){t=h('div','ciUI ciToast');t.setAttribute('role','status');doc.body.append(t)}
 t.textContent=text;t.classList.toggle('bad',bad);t.classList.add('on');
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('on'),bad?5200:2800);
}
// Выпадающее меню у точки нажатия. items: {t, note, run, bad}
function menu(title,items,x,y){
 doc.querySelector('.ciMenu[open]')?.close();
 const d=sheet('ciMenu',title);d.append(h('p','ciHead',title));
 for(const it of items){const b=btn('',()=>{d.close();it.run()},it.bad?'bad':'');b.append(h('span','',it.t));if(it.note)b.append(h('small','',it.note));d.append(b)}
 d.showModal();
 const w=d.offsetWidth,H=d.offsetHeight,l=Math.max(8,Math.min(innerWidth-w-8,x-w/2)),below=y+14+H<innerHeight-8,t=Math.max(8,below?y+14:y-H-14);
 d.style.left=l+'px';d.style.top=t+'px';d.style.transformOrigin=(x-l)+'px '+(below?'0':'100%');
 return d;
}
// Форма: fields {k, label, value, note, check}
function form(title,fields,ok,reset){
 const d=sheet('ciForm',title),f=h('form');f.method='dialog';f.append(h('h2','',title));
 const inputs={};
 for(const x of fields){
  const l=h('label',x.check?'ciCheck':'');const i=h('input');inputs[x.k]=i;
  if(x.check){i.type='checkbox';i.checked=!!x.value;l.append(i,h('span','',x.label))}
  else{i.value=x.value||'';i.maxLength=x.max||MAX;i.autocomplete='off';i.placeholder=x.ph||'';l.append(h('span','',x.label),i)}
  f.append(l);if(x.note)f.append(h('small','',x.note));
 }
 const row=h('div','ciRow'),save=h('button','main','Сохранить');save.type='submit';
 row.append(btn('Отмена',()=>d.close()));if(reset)row.append(btn('Исходное',()=>{d.close();reset()}));row.append(save);
 f.append(row);f.onsubmit=e=>{e.preventDefault();d.close();ok(Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.type==='checkbox'?i.checked:clean(i.value)])))};
 d.append(f);d.showModal();const first=f.querySelector('input:not([type=checkbox])');first?.focus();first?.select();
}

// ── Переименование ──
function renameForm(from,shown){
 form('Изменить название',[{k:'name',label:'Название',value:shown,note:shown===from?'':'Исходное: '+from},
  {k:'all',label:'Во всех стендах',value:own(dict.all,from)!==undefined&&own(obj(own(dict.units,place)),from)===undefined,check:true}],
  v=>setName(from,v.name,v.all),shown===from?null:()=>setName(from,''));
}
// Название и тег прибора общие с карточкой каталога.
function saveCard(patch){
 let v;try{v=obj(JSON.parse(read(CAT)||'{}'))}catch{v={}}
 const items={...obj(v.items)},it={...obj(items[place]),...patch};
 for(const k in it)if(!it[k])delete it[k];
 if(Object.keys(it).length)items[place]=it;else delete items[place];
 const ok=write(CAT,JSON.stringify({...v,items}));
 refresh();dispatchEvent(new CustomEvent('cis:catalog'));toast(ok?'Сохранено':'Браузер не разрешил сохранить название',!ok);
}
function deviceItems(shown){
 const it=card(),items=[
  {t:'Изменить название прибора',note:it.title||shown,run:()=>form('Название прибора',[{k:'title',label:'Название',value:it.title||shown,max:48}],v=>saveCard({title:v.title===shown&&!it.title?'':v.title}),it.title?()=>saveCard({title:''}):null)},
  {t:'Изменить тег позиции',note:it.tag||'не задан',run:()=>form('Тег позиции',[{k:'tag',label:'Тег',value:it.tag||'',ph:'например FV-217B',max:24}],v=>saveCard({tag:v.tag}),it.tag?()=>saveCard({tag:''}):null)}];
 return items;
}
function resetAll(){
 const d=sheet('ciForm','Сбросить подписи');
 d.append(h('h2','','Вернуть все исходные подписи?'),h('p','','Сбросятся ваши подписи во всех стендах. Карточки, теги и папки каталога останутся.'));
 const row=h('div','ciRow');row.append(btn('Отмена',()=>d.close()),btn('Сбросить',()=>{d.close();dict={all:{},units:{}};write(KEY,JSON.stringify(dict));refresh();toast('Исходные подписи возвращены')},'bad'));
 d.append(row);d.showModal();
}

// ── Поиск подписи под пальцем ──
// Кнопки с повтором, ползунки и клавиши приборов занимают удержание сами.
const BUSY=SKIP.replace(',canvas','').replace(',.cards,.folders','')+',input,#decrease,#increase,#add,#sub,#presets,#hold,[data-key]';
const inside=(r,x,y,p=0)=>x>=r.left-p&&x<=r.right+p&&y>=r.top-p&&y<=r.bottom+p;
function texts(el){
 const w=doc.createTreeWalker(el,NodeFilter.SHOW_TEXT),out=[];let n;
 while(n=w.nextNode()){const p=n.parentElement;if(!p.closest(SKIP+','+LIVE)&&named(n.data.trim())&&p.getClientRects().length)out.push(n)}
 return out;
}
function at(nodes,x,y,pad){
 const g=doc.createRange();
 return nodes.find(n=>{g.selectNodeContents(n);return [...g.getClientRects()].some(r=>inside(r,x,y,pad))});
}
// Подписи сцены перерисовываются, поэтому запоминаем текст, а не узел.
const hitOf=n=>({shown:n.data.trim(),from:source(n).trim(),head:!!n.parentElement.closest('.modelPicker summary,header.shell .headTitle,#device,#model')});
const providers=[];
function find(target,x,y){
 if(!target?.closest||target.closest(BUSY))return null;
 for(const p of providers){const r=p(target);if(r)return r}
 // Подписи поверх сцены нажатия не принимают, ищем их по месту.
 const stage=target.closest('#stage,#scene,#view,#studio svg');
 if(stage&&!target.closest('button,summary,select,label')){
  const n=at([...doc.querySelectorAll('#marks,#stage svg,.marks')].filter(e=>e.getClientRects().length).flatMap(texts),x,y,8);
  if(n)return hitOf(n);
  if(target.closest('canvas,svg'))return null;
 }
 if(target.closest('select')){const s=target.closest('select'),n=s.selectedOptions[0]?.firstChild;return n&&named(n.data.trim())?hitOf(n):null}
 const el=target.closest('button,summary,label,a,h1,h2,h3,h4,dt,dd,li,small,strong,b,span,legend,i,div');
 if(!el)return null;
 const list=texts(el),n=at(list,x,y,6)||(el.matches('button,summary,label,a')?list[0]:null);
 return n?hitOf(n):null;
}
function open(hit,x,y){
 navigator.vibrate?.(12);
 if(hit.items)return menu(hit.title,hit.items,x,y);
 const {shown,from,head}=hit;
 const items=head?deviceItems(shown):[{t:'Изменить название',note:shown===from?'':'исходное: '+from,run:()=>renameForm(from,shown)}];
 if(!head&&shown!==from)items.push({t:'Вернуть исходное',run:()=>setName(from,'')});
 if(station)items.push({t:'Отправить команду…',run:commands});
 if(Object.keys(dict.all).length||Object.keys(dict.units).length)items.push({t:'Сбросить все подписи',bad:true,run:resetAll});
 menu('«'+shown+'»',items,x,y);
}
let timer=0,start=null,swallow=false;
const stop=()=>{clearTimeout(timer);timer=0;start?.el?.classList.remove('ciHold');start=null};
doc.addEventListener('pointerdown',e=>{
 stop();swallow=false;
 if(e.button||!e.isPrimary||e.target.closest?.('.ciUI'))return;
 const hit=find(e.target,e.clientX,e.clientY);if(!hit)return;
 const el=e.target.closest('button,summary,.unit');
 start={x:e.clientX,y:e.clientY,el};
 // Отклик на удержание появляется не сразу, чтобы обычное касание не мигало.
 timer=setTimeout(()=>{el?.classList.add('ciHold');timer=setTimeout(()=>{const p=start;stop();swallow=true;open(hit,p.x,p.y)},HOLD-160)},160);
},true);
doc.addEventListener('pointermove',e=>{if(start&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>MOVE)stop()},true);
for(const t of ['pointerup','pointercancel','dragstart'])doc.addEventListener(t,stop,true);
// Прокрутка пальцем приходит как pointercancel, отдельно её слушать не нужно.
addEventListener('blur',stop);
// Отпускание пальца после меню не должно нажать кнопку под ним.
doc.addEventListener('click',e=>{if(!swallow)return;swallow=false;if(e.isTrusted&&e.detail){e.preventDefault();e.stopImmediatePropagation()}},true);
// Правая кнопка мыши, клавиша меню и длинное касание Android приходят этим событием.
doc.addEventListener('contextmenu',e=>{
 if(e.target.closest?.('.ciUI')){if(!e.target.matches('input'))e.preventDefault();return}
 if(swallow||doc.querySelector('.ciMenu[open]')){e.preventDefault();return}
 const r=e.target.getBoundingClientRect?.(),x=e.clientX||r?.left+20||0,y=e.clientY||r?.bottom||0,hit=find(e.target,x,y);
 if(!hit)return;
 const touch=!!start;e.preventDefault();stop();swallow=touch&&e.pointerType!=='mouse';open(hit,x,y);
});

// ── Команды стенду ──
// station: {title, busy() → текст или '', free(), list() → [{g,t,note,move,run,watch}]}
// run() и watch() отвечают {bad:'причина'} или строкой; watch — null, пока команда выполняется.
let station=null,poll=0;const sent=[];
const clock=()=>new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
function send(c){
 clearInterval(poll);
 const live=sent.find(x=>x.state==='…');if(live)live.state='прервана';
 const e={t:c.t,at:clock(),state:'…'};sent.unshift(e);sent.length=Math.min(12,sent.length);
 const end=r=>{e.bad=!!r?.bad;e.state=r?.bad||(typeof r==='string'?r:'принята');toast((e.bad?'× ':'✓ ')+c.t+' · '+e.state,e.bad)};
 let r;try{r=c.run()}catch(x){console.warn(x);r={bad:'стенд не принял команду'}}
 if(r?.bad||!c.watch)return end(r);
 toast('▸ Отправлено: '+c.t);
 poll=setInterval(()=>{const w=c.watch();if(w==null)return;clearInterval(poll);end(w)},200);
}
function commands(){
 if(!station)return;
 const d=sheet('ciSheet','Команды стенду'),top=h('header');
 top.append(h('h2','','Команды'),h('small','',station.title()),btn('✕',()=>d.close(),'x'));top.lastChild.setAttribute('aria-label','Закрыть');
 const box=h('div','ciList');d.append(top,box);
 const draw=()=>{
  box.replaceChildren();
  const why=station.busy?.();
  if(why){const p=h('div','ciNote');p.append(h('p','',why));if(station.free)p.append(btn('Перейти в свободный режим',()=>{station.free();draw()},'main'));box.append(p)}
  let group='';
  for(const c of station.list()){
   if(c.g!==group){group=c.g;box.append(h('h3','',group))}
   const b=btn('',()=>{
    box.querySelector('.ciAsk')?.remove();
    if(!c.move){d.close();return send(c)}
    const a=h('div','ciAsk'),r=h('div','ciRow');
    a.append(h('p','',typeof c.move==='string'?c.move:'Клапан придёт в движение. Разрешить ход и отправить?'));
    r.append(btn('Отмена',()=>a.remove()),btn('Отправить',()=>{d.close();send(c)},'main'));a.append(r);b.after(a);a.scrollIntoView({block:'nearest',behavior:'smooth'});r.lastChild.focus({preventScroll:true});
   },'cmd');
   const w=h('span');w.append(h('b','',c.t));if(c.note)w.append(h('small','',c.note));
   b.append(w,h('i','','▸'));b.disabled=!!why&&!c.always;box.append(b);
  }
  if(sent.length){box.append(h('h3','','Отправленные'));const ol=h('ol','ciSent');for(const e of sent){const li=h('li',e.bad?'bad':'');li.append(h('small','',e.at),h('span','',e.t),h('small','',e.state));ol.append(li)}box.append(ol)}
  box.append(h('p','ciFoot','Команды действуют только на учебную модель. Стенд не заменяет РЭ производителя.'));
 };
 draw();d.showModal();
}
function register(x){
 station=x;
 const place=()=>{
  if(doc.getElementById('commandsBtn'))return;
  const b=btn('Команды',commands),aside=doc.querySelector('aside');b.id='commandsBtn';
  b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h13M12 6l6 6-6 6M4 5v14"/></svg><span>Команды</span>';
  aside?.prepend(b);
 };
 // Оболочка стенда переставляет разделы после загрузки, кнопку ставим последней.
 if(doc.readyState==='complete')place();else addEventListener('load',place);
}
// Прогон ступенями. rig: {time, value, set}. Своё задание или сброс стенда прогон прекращает.
function sequence(steps,rig){
 const next=stepper(steps,rig.time());let end=null;
 const tick=()=>{const v=next(rig.time(),rig.value());if(v==='end')end='завершён';else if(v==='stop')end={bad:'прерван: задание изменено'};else if(v!=null)rig.set(v);return end};
 return tick;
}

Object.assign(api,{provide:f=>providers.push(f),menu,toast,register,commands,sequence,refresh});
root.CIActions=api;
doc.addEventListener('DOMContentLoaded',()=>{
 refresh();
 addEventListener('hashchange',refresh);
 addEventListener('storage',e=>{if(e.key===KEY||e.key===CAT){dict=parse(read(KEY));refresh();dispatchEvent(new CustomEvent('cis:catalog'))}});
 addEventListener('pageshow',e=>{if(e.persisted){dict=parse(read(KEY));refresh()}});
});
})(globalThis);
