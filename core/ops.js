// Обмен операциями учебника: разбор текста и файлов, окно «Добавить операцию», отправка.
// Текст: первая строка — название, дальше шаги по одному в строке. Необязательные строки «Прибор:» и «Цель:».
// Записанная на панели операция передаётся в JSON. Хранит операции учебник стенда, здесь только обмен.
(root=>{
'use strict';
const DEVICES={atom:'АТОМ',advant:'ЭРИС Advant 2',dgs:'ДГС ЭРИС-210',polytron:'Polytron 8310',asd:'ASD-5000',ts800:'TS800',samson:'SAMSON 3730-3',maxonic:'Maxonic'};
const NAME=60,STEP=400,STEPS=100,SIZE=200000;
const line=(t,max)=>String(t??'').replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
const plain=t=>line(t,80).toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9]/g,'');
const device=t=>Object.keys(DEVICES).find(k=>k===t||plain(DEVICES[k])===plain(t));
// Номер вида «1.», «2)», «Шаг 3:» или маркер. «0.5 л/мин» номером не считается.
const MARK=/^(?:шаг\s*\d{1,3}\s*[.:)–—-]?\s*|\d{1,3}[.)](?!\d)\s*|[-–—•*]\s+)/i;

function fromText(text,o){
 const rows=text.split(/\r\n?|\n/).map(t=>line(t,1000)).filter(Boolean),op={name:line(o.name,NAME),goal:'',steps:[]},body=[];
 for(const r of rows){
  const m=r.match(/^(название|прибор|цель)\s*:\s*(.+)$/i),k=m?.[1].toLowerCase();
  if(!m||op.steps.length)body.push(r);
  else if(k==='название')op.name=op.name||line(m[2],NAME);
  else if(k==='цель')op.goal=line(m[2],STEP);
  else{op.dev=device(m[2]);if(!op.dev)return {error:'Прибор «'+line(m[2],40)+'» не найден. Уберите строку «Прибор:», чтобы добавить сюда.'}}
 }
 const first=body.findIndex(r=>MARK.test(r)&&r.replace(MARK,''));
 if(first<0){
  // Шаги без номеров: название — из поля, иначе первая строка.
  if(!op.name&&body.length>1)op.name=line(body.shift(),NAME);
  op.steps=body;
 }else{
  const head=body.slice(0,first);
  if(!op.name&&head.length)op.name=line(head.shift(),NAME);
  else if(head[0]&&line(head[0],NAME)===op.name)head.shift();
  if(!op.goal)op.goal=line(head.join(' '),STEP);
  // Строка без номера продолжает предыдущий шаг.
  for(const r of body.slice(first))if(MARK.test(r)&&r.replace(MARK,''))op.steps.push(r.replace(MARK,''));else op.steps[op.steps.length-1]+=' '+r;
 }
 op.name=op.name||line(String(o.file||'').replace(/\.[^.]*$/,''),NAME);
 if(!op.steps.length)return {error:'Не нашёл шагов. Напишите каждый шаг с новой строки.'};
 if(op.steps.length>STEPS)return {error:'Слишком много шагов: '+op.steps.length+'. Допустимо '+STEPS+'.'};
 if(op.steps.some(t=>t.length>STEP))return {error:'Шаг длиннее '+STEP+' знаков. Разделите его на несколько строк.'};
 return {ops:[op]};
}
// Запись с панели позиционера. Берём только известные поля.
function record(x){
 const bad=()=>{throw Error('Файл операции повреждён.')},num=(v,a,b)=>typeof v==='number'&&v>=a&&v<=b?v:bad(),str=v=>typeof v==='string'&&v?v.slice(0,STEP):bad();
 if(!x||typeof x!=='object'||!Array.isArray(x.steps)||!x.steps.length||x.steps.length>STEPS*2)bad();
 const dev=Object.hasOwn(DEVICES,x.dev)?x.dev:bad();
 const steps=x.steps.map(s=>{
  switch(s?.t){
   case 'key':return {t:'key',k:str(s.k),p:str(s.p),label:str(s.label),n:Math.round(num(s.n,1,99)),screen:str(s.screen),skel:str(s.skel)};
   case 'wait':return {t:'wait',screen:str(s.screen),skel:str(s.skel)};
   case 'mA':return {t:'mA',v:num(s.v,0,25)};
   case 'safe':case 'hart':return {t:s.t,v:typeof s.v==='boolean'?s.v:bad()};
   default:return bad();
  }
 });
 return {name:line(x.name,NAME)||bad(),dev,goal:'',recorded:true,steps,check:{mA:num(x.check?.mA,0,25),x:num(x.check?.x,0,1)}};
}
// → {ops:[{name, dev?, goal, steps}]} или {error}
function parse(text,o={}){
 text=String(text??'').replace(/^\uFEFF/,'').trim();
 if(!text)return {error:'Вставьте или напишите шаги.'};
 if(text.length>SIZE)return {error:'Слишком большой текст.'};
 if(text[0]==='{'&&text.includes('"steps"')){
  try{const op=record(JSON.parse(text));if(o.name)op.name=line(o.name,NAME);return {ops:[op]}}
  catch(e){return {error:e instanceof SyntaxError?'Операция скопирована не полностью.':e.message}}
 }
 return fromText(text,o);
}
const toText=op=>op.recorded?JSON.stringify({ciOperation:1,dev:op.dev,name:op.name,steps:op.steps,check:op.check}):
 [op.name,'Прибор: '+DEVICES[op.dev],...(op.goal?['Цель: '+op.goal]:[]),'',...op.steps.map((t,i)=>i+1+'. '+t)].join('\n')+'\n';
// Блокнот Windows сохраняет текст и в UTF-16, и в cp1251.
function decode(buf){
 const b=new Uint8Array(buf);
 if(b[0]===0xff&&b[1]===0xfe||b[0]===0xfe&&b[1]===0xff)return new TextDecoder(b[0]===0xff?'utf-16le':'utf-16be').decode(b);
 if(b.some(x=>x<9||x>13&&x<32))return null;
 try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{return new TextDecoder('windows-1251').decode(b)}
}
const fileName=t=>(line(String(t).replace(/[\\/:*?"<>|]+/g,' '),NAME)||'operaciya')+'.txt';
const api={DEVICES,parse,toText,decode,device,fileName};

// ── Окна ──
const doc=root.document,UI=()=>root.CIActions;
const el=(tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const btn=(text,fn,cls='')=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
// add(op) → {ok:'сообщение'} или {bad:'причина'}
function open({add,title='Добавить операцию',name='',text='',save='Добавить',files=true}){
 const d=UI().sheet('ciSheet ciOps',title),top=el('header');
 top.append(el('h2','',title),el('span'),btn('✕',()=>d.close()));top.lastChild.setAttribute('aria-label','Закрыть');
 const box=el('div','ciList'),input=el('input'),area=el('textarea'),msg=el('p','ciMsg'),pick=el('input');
 input.id='opName';input.value=name;input.maxLength=NAME;input.autocomplete='off';input.placeholder='Если пусто — первая строка текста';
 area.id='opText';area.value=text;area.rows=8;area.placeholder='Калибровка нуля\n1. Подайте питание\n2. Удерживайте ключ у ✓ 5 с';
 msg.id='opMsg';msg.setAttribute('role','status');
 pick.type='file';pick.id='opFile';pick.multiple=true;pick.hidden=true;pick.accept='.txt,.json,text/plain,application/json,application/octet-stream';
 const say=(t,bad)=>{msg.textContent=t;msg.classList.toggle('bad',!!bad)};
 const look=()=>{
  if(!area.value.trim())return say('');
  const r=parse(area.value,{name:input.value}),op=r.ops?.[0];
  say(op?'«'+(op.name||'без названия')+'» · шагов: '+op.steps.length+(op.dev?' · '+DEVICES[op.dev]:''):r.error,!op);
 };
 input.oninput=area.oninput=look;
 const put=(t,o)=>{
  const r=parse(t,o);if(r.error)return {bad:r.error};
  return r.ops[0].name?add(r.ops[0]):{bad:'Введите название операции.'};
 };
 pick.onchange=async()=>{
  const list=[...pick.files],good=[],bad=[];pick.value='';
  for(const f of list){
   let r;
   try{const t=f.size>SIZE?null:decode(await f.arrayBuffer());r=t==null?{bad:'нужен текстовый файл .txt до 200 КБ'}:put(t,{file:f.name})}catch{r={bad:'файл не прочитан'}}
   if(r.bad)bad.push(f.name+': '+r.bad);else good.push(r.ok);
  }
  if(good.length)UI().toast(good.join('. '));
  if(bad.length)say(bad.join(' '),true);else if(good.length)d.close();
 };
 const paste=async()=>{
  try{const t=await navigator.clipboard.readText();if(!t.trim())return say('Буфер обмена пуст.',true);area.value=t;look()}
  catch{area.focus();say('Удерживайте палец на поле и выберите «Вставить».')}
 };
 const row=el('div','ciRow');row.append(btn('Вставить',paste));if(files)row.append(btn('Выбрать файл',()=>pick.click()));
 row.firstChild.id='opPaste';
 const l1=el('label'),l2=el('label');l1.append(el('span','','Название'),input);l2.append(el('span','','Шаги, каждый с новой строки'),area);
 const ok=btn(save,()=>{const r=put(area.value,{name:input.value});if(r.bad)return say(r.bad,true);d.close();UI().toast(r.ok)},'main');ok.id='opSave';
 box.append(row,pick,l1,l2,msg,ok,el('p','ciFoot','Порядок действий сверяйте с РЭ производителя. Стенд его не заменяет.'));
 d.append(top,box);look();d.showModal();
}
function ask(title,text,yes,fn){
 const d=UI().sheet('ciForm',title),row=el('div','ciRow');
 row.append(btn('Отмена',()=>d.close()),btn(yes,()=>{d.close();fn()},'bad'));
 d.append(el('h2','',title),el('p','',text),row);d.showModal();
}
async function copy(op){
 const t=toText(op);let ok=false;
 try{await navigator.clipboard.writeText(t);ok=true}catch{
  const a=el('textarea');a.value=t;a.style='position:fixed;opacity:0';doc.body.append(a);a.select();
  try{ok=doc.execCommand('copy')}catch{}
  a.remove();
 }
 UI().toast(ok?'Текст операции скопирован':'Браузер не разрешил копирование',!ok);
}
async function send(op){
 const file=new File([toText(op)],fileName(op.name),{type:'text/plain'});
 if(navigator.canShare?.({files:[file]}))try{return await navigator.share({files:[file],title:op.name})}catch(e){if(e.name==='AbortError')return}
 const a=el('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 UI().toast('Файл сохранён: '+file.name);
}
Object.assign(api,{open,ask,copy,send});
if(typeof module==='object'&&module.exports)module.exports=api;
root.CIOps=api;
})(globalThis);
