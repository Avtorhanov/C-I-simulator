/* Наряд: лицевая панель позиционера на весь экран.
   Меню, ЖК и клавиши — core/lab/hmi.js, рисунок — Positioners.art.asd() из core/lab/panels.js. Второй копии меню нет.
   hmi.js написан для стенда и берёт из общей области $, s, cl, num, put, press, initial, solve. Здесь эти имена даёт
   тонкое окружение: s — снимок комплекса, solve пустой (физику считает модель наряда), а узлы стенда, которых нет
   на панели (задания, счёт, пояснения), подменены пустышкой, поэтому их тексты никуда не выводятся.
   Панель на странице одна: состояние меню в hmi.js общее. */
(function(root){
'use strict';
// Ниже 3,6 мА позиционеру не хватает питания от петли (как в esd-model.js, условно). Ниже 1,4 бар — мало воздуха (шильд ASD-5000: 1,4–7 бар).
const LOOP_MIN=3.6,AIR_MIN=1.4;
// Шаг автонастройки, с. Полный ход комплекса 3,2 с, у стенда вдвое быстрее. У прибора вся настройка 3–5 мин, время сжато.
const STAGE=5;
// ЖК обновляется 5 раз в секунду, на нажатие отвечает сразу (условно).
const LCD=.2;
const KEYS=[['U','Вверх'],['D','Вниз'],['M','Mo'],['E','Ent']];
const stub=()=>({style:{},firstChild:{style:{}},children:[],value:'',textContent:'',replaceChildren(){},setAttribute(){}});
const LCD_ASD=`<div id="terms"></div>
<div id="lcd" class="lcdG fpLcd" role="group" aria-label="Экран позиционера"><div id="indicators"></div><div id="reading"><div id="flags"></div><div class="pv"><span id="what">PV</span><strong id="digits">0.0</strong><small>%</small></div><div id="legendLCD" aria-live="polite"></div></div></div>
<div class="fpKeys asdKeys">${KEYS.map(([k,n])=>`<button type="button" data-key="${k}" aria-label="${n}"></button>`).join('')}</div>`;
// mini — у открытого прибора: ЖК и кнопки одной строкой, клапан остаётся на виду. «Крупно» показывает весь прибор.
const markup=(o,face,cls)=>`<section id="hmi" class="nPanel${o.mini?' mini':''}${o.dev==='ts800'?' ts':''}" aria-label="Панель позиционера">
<div class="npBar"><button class="npBack" type="button">${o.back||'← К клапану'}</button><b>${o.title||'Позиционер'}</b>${o.mini?'<button class="npWide" type="button" aria-pressed="false">Крупно</button>':''}</div>
<div class="npStage"><div id="lidIn" class="lidIn" hidden></div><div class="npUnit" id="faceOut">
<div class="case ${cls}">${face}</div></div></div>
<div class="npHold"><div id="held"></div></div>${o.help?'<p class="npHelp" id="guide" role="status"></p>':''}
<div class="lidBar"${o.dev==='ts800'?' hidden':''}><button id="lidSide" type="button" aria-pressed="false">Крышка изнутри</button><button id="lidZoom" type="button" aria-pressed="false" hidden>Схема крупно</button></div></section>`;

function create(host,o={}){
 const {address=0,onExit,dev='asd'}=o;
 const el=new Map(),find=k=>{if(!el.has(k))el.set(k,host.querySelector('#'+k)||stub());return el.get(k)};
 const engine=dev==='ts800'&&root.Positioners.makers.ts800;
 const state=()=>({t:0,cmd:4,x:0,target:0,err:0,fault:'ok',paused:false});
 Object.assign(root,{$:find,cl:(v,l=0,h=1)=>Math.min(h,Math.max(l,v)),num:(v,d=1)=>v.toFixed(d).replace('.',','),
  put:(id,v)=>{const e=find(id);if(e.textContent!==String(v))e.textContent=v},press:(b,v)=>b.setAttribute('aria-pressed',String(!!v)),
  initial:state,solve(){},s:state()});
 // Прибор TS800 описан в core/lab/panels.js целиком, меню ASD-5000 — в core/lab/hmi.js.
 const E=engine?engine():null;
 host.innerHTML=markup(o,E?E.face:`<div class="fp">${LCD_ASD}</div>`,E?E.cls:'fpCase asdCase');
 const wide=o.mini?host.querySelector('.npWide'):null,full=on=>{const n=find('hmi');n.classList.toggle('mini',!on);n.classList.toggle('wide',on);wide.setAttribute('aria-pressed',String(on));wide.textContent=on?'К клапану':'Крупно';o.onSize?.(on)};
 if(wide)wide.onclick=()=>full(find('hmi').classList.contains('mini'));
 if(E)return tissin(host,E,{find,onExit,full:o.mini&&full});
 wirePanel();
 // Допуск к работе уже оформлен, обмена с АРМ на чужом адресе нет: условия стенда выполнены сразу.
 // Связь возвращает только запись HARTADD: RESET адрес не трогает (условно).
 Object.assign(H,{keepAddress:true,safe:true,offline:true,tips:!!o.help,beat:false,stageTime:STAGE});config.HARTADD=address;
 const box=find('hmi'),glass=find('lcd');let power=true,drawn=-1,shown=true;
 const target=mA=>mA<LOOP_MIN?0:controllerTarget(mA),online=()=>power&&H.mode!=='boot';
 const draw=()=>{glass.classList.toggle('off',!power);if(shown)drawPanel();drawn=s.t};
 function sync({x=0,mA=0,supply=0,t=0}){
  s.t=t;s.x=x;s.cmd=mA;s.fault=supply<AIR_MIN?'fail':'ok';
  const on=mA>=LOOP_MIN;
  // Питание пропало: экран гаснет, незаписанное теряется, после возврата прибор запускается заново.
  if(on!==power){power=on;clearHold();if(on)reboot();else run();drawn=-1}
  if(power)tickPanel();
  s.target=target(mA);s.err=s.target-x;H.beat=online()&&config.HARTADD===0;
  if(drawn<0||Math.abs(t-drawn)>=LCD)draw();
 }
 // Без питания клавиши молчат: событие не доходит до обработчиков hmi.js.
 const mute=e=>{if(!power&&e.target.closest?.('[data-key]')&&(e.type!=='click'||!e.detail)){e.stopPropagation();e.preventDefault()}};
 for(const type of ['pointerdown','click'])box.addEventListener(type,mute,true);
 host.querySelector('.npBack').onclick=()=>onExit?.();
 box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();onExit?.()}});
 draw();
 return {
  sync,target,
  show(){shown=true;box.hidden=false;draw()},
  hide(){shown=false;if(wide)full(false);clearHold();box.hidden=true;if(find('faceOut').hidden)find('lidSide').onclick()},
  get address(){return config.HARTADD},
  get online(){return online()},            // включён и не перезапускается: только тогда отвечает по HART
  get mode(){return power?H.mode:'off'},    // run, manual, test, cal, install… Не run — задание петли не действует
  get needTune(){return H.reset},           // после RESET автонастройка ещё не пройдена
  get params(){return {...config}},
  get screen(){return power?lcdState():null} // для ЖК на 3D-модели
 };
}
// TS800: те же кнопки и меню, что на его стенде. Ход разрешён: клапан комплекса учебный, рядом его видно.
function tissin(host,E,{find,onExit,full}){
 const box=find('hmi'),glass=host.querySelector('.tsLcd');let power=true,shown=true,drawn=-1,since=0;
 E.start('free');E.keep();Object.assign(E.H,{safe:true,offline:true});
 const text=q=>host.querySelector(q)?.textContent||'';
 const draw=()=>{glass.classList.toggle('off',!power);if(power)E.drawFace(host);const g=find('guide');put('guide',power?E.hint():'Нет тока в петле: прибор выключен.');g.style.color=power&&E.H.message?'var(--wire)':'';drawn=s.t};
 E.draw=draw;
 for(const type of ['pointerdown','click'])box.addEventListener(type,e=>{if(!power&&e.target.closest?.('[data-key]')){e.stopPropagation();e.preventDefault()}},true);
 root.Positioners.wireKeys(E,host);
 host.querySelector('.npBack').onclick=()=>onExit?.();
 box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();onExit?.()}});
 return {
  sync({x=0,mA=0,supply=0,t=0}){
   s.t=t;s.x=x;s.cmd=mA;s.fault=supply<AIR_MIN?'fail':'ok';
   const on=mA>=LOOP_MIN;
   if(on!==power){power=on;Object.assign(E.H,{mode:'boot',at:t,stack:[],force:null});drawn=-1}
   // Меню считает скорость и ход по шагу 0,03 с.
   if(power&&t-since>=.03){since=t;E.tick()}
   s.target=power?E.target(mA):0;
   if(t<since)since=t;
   if(drawn<0||Math.abs(t-drawn)>=LCD)draw();
  },
  target:mA=>mA<LOOP_MIN||E.H.mode==='boot'?0:E.target(mA),ctl:()=>E.ctl(),
  show(){shown=true;box.hidden=false;draw()},hide(){shown=false;full?.(false);box.hidden=true},
  get online(){return power&&E.H.mode!=='boot'},get mode(){return power?E.H.mode:'off'},get force(){return E.H.force||''},get crumb(){return E.crumb()},
  // Читается с нарисованного ЖК: на 3D-модели то же самое, что на панели.
  get screen(){return power?{what:text('.tsSep')||text('.tsInfo'),value:text('.tsVal .sr')||text('.tsVal'),unit:text('.tsUnit'),text:text('.tsText')}:null}
 };
}
root.NaryadPanel={create};
})(globalThis);
