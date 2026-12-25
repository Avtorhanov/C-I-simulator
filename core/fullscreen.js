// Keep controls in the layout, outside the orbit / drawing surface.
function sceneDock({scene,read,adjust,pause}){
 const el=id=>document.getElementById(id),exit=el('full'),home=exit.parentElement;
 const bar=document.createElement('div');
 bar.id='minimal';bar.hidden=false;let big=false;
 bar.innerHTML='<button id="decrease" aria-label="Уменьшить">−</button><output id="miniValue"></output><button id="increase" aria-label="Увеличить">+</button><button id="miniPause" aria-label="Пауза">Ⅱ</button>';
 const stage=el('stage'),zoom=stage.querySelector('.zoom,#zoom');
 stage.after(bar);
 if(zoom){home.insertBefore(zoom,el('home'));el('plus').textContent='⊕';el('minus').textContent='⊖'}
 if(el('drive')){bar.insertBefore(el('drive'),el('increase'));el('driveName').parentElement.style.display='none'}
 if(el('demand'))document.querySelector('.command').hidden=true;
 
 const dec=el('decrease'),inc=el('increase'),hold=el('miniPause');
 let timer;
 function stop(){clearTimeout(timer)}
 function sync(){
  bar.classList.toggle("binary",!!read().binary);
  const {value,paused,low,high,binary}=read();
  const output=el('miniValue');
  if(output.dataset.value!==value){
   output.dataset.value=value;
   if(scene.id==='studio')output.textContent=value;
   else output.replaceChildren(...value.split('\n').map(text=>Object.assign(document.createElement('span'),{textContent:text})));
  }
  for(const [button,disabled,label] of [[dec,low,binary?'Закрыть':'Уменьшить'],[inc,high,binary?'Открыть':'Увеличить']]){
   const symbol=binary?label:button===inc?'+':'−';
   if(button.textContent!==symbol)button.textContent=symbol;
   if(button.disabled!==!!disabled)button.disabled=!!disabled;
   if(button.ariaLabel!==label)button.ariaLabel=label;
  }
  const glyph=paused?'▶':'Ⅱ';
  if(hold.textContent!==glyph){hold.textContent=glyph;hold.ariaLabel=paused?'Продолжить':'Пауза'}
 }
 for(const button of [dec,inc]){
  const step=()=>{adjust(button===inc?1:-1);sync()};
  let repeated=false;
  button.onpointerdown=e=>{
   repeated=false;stop();
   if(e.button||read().binary)return;
   button.setPointerCapture(e.pointerId);
   timer=setTimeout(function repeat(){
    if(bar.hidden||button.disabled)return;
    repeated=true;step();timer=setTimeout(repeat,75);
   },370);
  };
  button.onclick=e=>{if(!repeated||!e.detail)step();repeated=false};
  button.onpointerup=button.onlostpointercapture=button.onpointercancel=stop;
 }
 addEventListener('blur',stop);
 hold.onclick=()=>{pause();sync()};
 function toggle(){
  stop();
  const on=!big;big=on;
  CILayers.full(on,()=>big&&toggle());
  document.body.classList.toggle('big',on);
  scene.classList.toggle('full',on);
  
  (on?bar:home).append(exit);
  exit.setAttribute('aria-label',on?'Свернуть':'На весь экран');
  exit.setAttribute('aria-pressed',String(on));
  exit.textContent=on?'✕':'⛶';
  for(const node of document.querySelectorAll(':is(header,nav,aside,footer,main > .trend):not(.partView *)'))node.inert=on;
  exit.focus({preventScroll:true});sync();
  window.dispatchEvent(new Event('resize'));
 }
 exit.onclick=toggle;
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&big)toggle()});
 return sync;
}
