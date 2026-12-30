// Позиционер комплекса: крышка в 3D, под ней экран и кнопки самого прибора (core/komoto/keys3d.js). Поверх сцены — только строка справки.
// Без 3D панель прибора встаёт под схемой.
//   const pos=PosDock({dev,title,lab,stage,cover:{get,set},note});
// Крышку снимают в любом виде 3D и в «Разобрать», остальное остаётся на месте и работает. Снято что-то ещё — прибор без воздуха и питания, кнопки ждут.
// lab() — 3D-сцена с рукояткой turn.cover или null; stage() — виден ли комплекс с позиционером; note() — подсказка поверх справки меню.
// Нужны core/lab/hmi.js, core/lab/panels.js, core/naryad/panel.js, core/lab/face.css и пустой <div id="dock">.
// aside() — разбирают другой узел комплекса, прибор при этом работает.
window.PosDock=({dev,title,lab,stage,cover,note,aside=()=>false})=>{
 const dock=document.getElementById('dock'),hint=document.createElement('p');let panel;hint.className='npNote';hint.hidden=true;
 // Прибор как после включения: параметры заводские, режим рабочий.
 function reset(){panel=NaryadPanel.create(dock,{dev,mini:true,help:true,back:'Закрыть',title,onExit:()=>turn(false)});dock.firstElementChild.append(hint);if(!opened)panel.hide()}
 let opened=false,layer=null,keys=null;reset();dock.hidden=true;
 function shown(on){
  if(on===opened)return;opened=on;dock.hidden=!on;seat();
  on?panel.show():panel.hide();
  if(on){CIFrame.leave();if(!plan()?.open)CIFrame.open('');layer=window.CILayers?.open(()=>{layer=null;turn(false)})}else{const l=layer;layer=null;l?.()}
  dispatchEvent(new Event('resize'));
 }
 // В 3D нажимают на модель, на схеме панель стоит под ней.
 function seat(){
  const l3=opened&&lab(),scene=document.querySelector('.fScene');document.body.classList.toggle('posOpen',!!l3);
  if(opened){dock.classList.toggle('bare',!!l3);l3?scene.append(dock):scene.after(dock)}
  if(l3){keys??=PosKeys({canvas:l3.canvas,camera:()=>l3.camera,keys:()=>l3.keys(),on:()=>opened&&!!lab()&&stage(),root:()=>dock,redraw:()=>l3.redraw(),aim:()=>l3.aimKeys()});l3.aimKeys()}
 }
 // Крышка в 3D ходит плавно, панель появляется, когда крышка снята.
 const plan=()=>lab()?.inspector.dismantle,cold=()=>!aside()&&!!plan()?.cold;
 function put(v){cover.set(v);shown(v>.6&&!cold())}
 function turn(on){if(on===cover.get()>.5&&(on===opened||cold()))return;const l=lab();if(l&&stage())l.twist('cover');else put(on?1:0)}
 // «Разобрать» снимает что-то кроме крышки: панель с кнопками уходит, камера показывает весь прибор.
 addEventListener('cis:cold',()=>{if(opened&&!aside()){shown(false);lab()?.home()}});
 // Быстрая сборка из «Разобрать»: крышка едет на место, камера отходит.
 addEventListener('cis:whole',()=>{if(opened)lab()?.home()});
 // «Собрать и показать целиком»: крышка закрывается.
 addEventListener('cis:assemble',()=>turn(false));
 return {get panel(){return panel},get screen(){return cold()?null:panel.screen},put,turn,reset,get open(){return opened},
  tick(){
   plan()?.sync('cover',cover.get()>.5);const open=cover.get()>.6&&!cold();if(open!==opened&&(open||cold()))shown(open);
   if(opened&&dock.classList.contains('bare')!==!!lab()){seat();dispatchEvent(new Event('resize'))}
   const t=opened&&note?.()||'';if(hint.textContent!==t)hint.textContent=t;hint.hidden=!t}};
};
