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
const markup=()=>`<section id="hmi" class="nPanel" aria-label="Панель позиционера">
<div class="npBar"><button class="npBack" type="button">← К клапану</button><b>Позиционер</b></div>
<div class="npStage"><div id="lidIn" class="lidIn" hidden></div><div class="npUnit" id="faceOut">
<div class="case fpCase asdCase"><div class="fp"><div id="terms"></div>
<div id="lcd" class="lcdG fpLcd" role="group" aria-label="Экран позиционера"><div id="indicators"></div><div id="reading"><div id="flags"></div><div class="pv"><span id="what">PV</span><strong id="digits">0.0</strong><small>%</small></div><div id="legendLCD" aria-live="polite"></div></div></div>
<div class="fpKeys asdKeys">${KEYS.map(([k,n])=>`<button type="button" data-key="${k}" aria-label="${n}"></button>`).join('')}</div>
</div></div></div></div>
<div class="lidBar"><button id="lidSide" type="button" aria-pressed="false">Крышка изнутри</button><button id="lidZoom" type="button" aria-pressed="false" hidden>Схема крупно</button></div></section>`;

function create(host,{address=0,onExit}={}){
 host.innerHTML=markup();
 const el=new Map(),find=k=>{if(!el.has(k))el.set(k,host.querySelector('#'+k)||stub());return el.get(k)};
 const state=()=>({t:0,cmd:4,x:0,target:0,err:0,fault:'ok',paused:false});
 Object.assign(root,{$:find,cl:(v,l=0,h=1)=>Math.min(h,Math.max(l,v)),num:(v,d=1)=>v.toFixed(d).replace('.',','),
  put:(id,v)=>{const e=find(id);if(e.textContent!==String(v))e.textContent=v},press:(b,v)=>b.setAttribute('aria-pressed',String(!!v)),
  initial:state,solve(){},s:state()});
 wirePanel();
 // Допуск к работе уже оформлен, обмена с АРМ на чужом адресе нет: условия стенда выполнены сразу.
 // Связь возвращает только запись HARTADD: RESET адрес не трогает (условно).
 Object.assign(H,{keepAddress:true,safe:true,offline:true,tips:false,beat:false,stageTime:STAGE});config.HARTADD=address;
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
  hide(){shown=false;clearHold();box.hidden=true;if(find('faceOut').hidden)find('lidSide').onclick()},
  get address(){return config.HARTADD},
  get online(){return online()},            // включён и не перезапускается: только тогда отвечает по HART
  get mode(){return power?H.mode:'off'},    // run, manual, test, cal, install… Не run — задание петли не действует
  get needTune(){return H.reset},           // после RESET автонастройка ещё не пройдена
  get params(){return {...config}},
  get screen(){return power?lcdState():null} // для ЖК на 3D-модели
 };
}
root.NaryadPanel={create};
})(globalThis);
