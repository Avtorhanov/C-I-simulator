// Позиционер комплекса: крышка в 3D, под ней экран и кнопки самого прибора (core/komoto/keys3d.js). Поверх сцены — только строка справки.
// Без 3D панель прибора встаёт под схемой.
//   const pos=PosDock({dev,title,lab,stage,cover:{get,set},note});
// lab() — 3D-сцена с рукояткой turn.cover или null; stage() — можно ли двигать крышку в 3D; note() — подсказка поверх справки меню.
// Нужны core/lab/hmi.js, core/lab/panels.js, core/naryad/panel.js, core/lab/face.css и пустой <div id="dock">.
window.PosDock=({dev,title,lab,stage,cover,note})=>{
 const dock=document.getElementById('dock'),hint=document.createElement('p');let panel;hint.className='npNote';hint.hidden=true;
 // Прибор как после включения: параметры заводские, режим рабочий.
 function reset(){panel=NaryadPanel.create(dock,{dev,mini:true,help:true,back:'Закрыть',title,onExit:()=>turn(false)});dock.firstElementChild.append(hint);if(!opened)panel.hide()}
 let opened=false,layer=null,keys=null;reset();dock.hidden=true;
 function shown(on){
  if(on===opened)return;opened=on;const l3=on&&lab(),scene=document.querySelector('.fScene');dock.hidden=!on;document.body.classList.toggle('posOpen',!!l3);
  if(on){dock.classList.toggle('bare',!!l3);l3?scene.append(dock):scene.after(dock)}
  if(l3){keys??=PosKeys({canvas:l3.canvas,camera:()=>l3.camera,keys:()=>l3.keys(),on:()=>opened&&!!lab()&&stage(),root:()=>dock,redraw:()=>l3.redraw(),aim:()=>l3.aimKeys()});l3.aimKeys()}
  on?panel.show():panel.hide();
  if(on){CIFrame.leave();CIFrame.open('');layer=window.CILayers?.open(()=>{layer=null;turn(false)})}else{const l=layer;layer=null;l?.()}
  dispatchEvent(new Event('resize'));
 }
 // Крышка в 3D ходит плавно, панель появляется, когда крышка снята.
 function put(v){cover.set(v);shown(v>.6)}
 function turn(on){if(on===cover.get()>.5&&on===opened)return;const l=lab();if(l&&stage())l.twist('cover');else put(on?1:0)}
 // Разборка двигает те же детали: крышку возвращаем на место.
 addEventListener('cis:dismantle',()=>{if(cover.get())put(0)});
 // «Собрать и показать целиком»: крышка закрывается.
 addEventListener('cis:assemble',()=>turn(false));
 return {get panel(){return panel},put,turn,reset,get open(){return opened},
  tick(){const t=opened&&note?.()||'';if(hint.textContent!==t)hint.textContent=t;hint.hidden=!t}};
};
