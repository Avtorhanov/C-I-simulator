// Кнопки позиционера на 3D-модели: палец жмёт клавишу самого прибора, нажатие уходит в его меню (core/naryad/panel.js).
//   const k=PosKeys({canvas,camera,keys,on,root,redraw,aim});
// camera(), keys() — камера и клавиши [{k,cap,w,h}] (cap — подвижная шляпка, w и h — её размер), on() — крышка открыта.
// root() — узел с кнопками [data-key]. Удержание работает как на приборе. Сдвиг пальца или второй палец отдаёт касание камере.
window.PosKeys=({canvas,camera,keys,on,root,redraw,aim})=>{
 // STILL — сдвиг, после которого это поворот, а не нажатие; REACH — запас вокруг клавиши под палец; MIN — ближе этого шага клавиш не различить.
 const STILL=14,REACH=22,MIN=20,ID=987,T=THREE,v=new T.Vector3(),n=new T.Vector3(),q=new T.Quaternion();
 const seen=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true};
 let held=null,pass=false,mute=0;
 function spots(){
  const c=camera(),b=canvas.getBoundingClientRect();if(!on()||!c||!b.width)return [];
  const px=()=>{v.project(c);return {x:b.left+(v.x+1)*b.width/2,y:b.top+(1-v.y)*b.height/2}};
  return (keys()||[]).filter(k=>seen(k.cap)).map(k=>{
   k.cap.updateWorldMatrix(true,false);n.set(0,0,1).applyQuaternion(k.cap.getWorldQuaternion(q));k.cap.getWorldPosition(v);
   const front=n.dot(v.clone().sub(c.position))<0,at=px(),side=(x,y)=>{v.set(x,y,0).applyMatrix4(k.cap.matrixWorld);const p=px();return Math.hypot(p.x-at.x,p.y-at.y)};
   return {k:k.k,...at,front,rx:side(k.w/2,0),ry:side(0,k.h/2)};
  }).filter(p=>p.front);
 }
 function hit(e){
  const s=spots();if(s.length<2||Math.hypot(s[1].x-s[0].x,s[1].y-s[0].y)<MIN)return null;
  let best=null,near=REACH;for(const p of s){const d=Math.hypot(Math.max(0,Math.abs(e.clientX-p.x)-p.rx),Math.max(0,Math.abs(e.clientY-p.y)-p.ry));
   if(d<near||d===near&&best&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<Math.hypot(e.clientX-best.x,e.clientY-best.y)){best=p;near=d}}
  return best&&best.k;
 }
 const send=(type,k)=>root().querySelector(`[data-key="${k}"]`)?.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:ID,isPrimary:true,button:0}));
 const sink=(k,z)=>{const c=(keys()||[]).find(x=>x.k===k)?.cap;if(c){c.position.z=(c.userData.z??=c.position.z)-z;redraw()}};
 function free(type){const h=held;held=null;sink(h.k,0);send(type,h.k)}
 // Касание оказалось жестом: камера получает его с начала.
 function yieldTo(){const h=held;free('pointercancel');pass=true;canvas.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:h.id,pointerType:h.type,isPrimary:true,button:0,buttons:1,clientX:h.x,clientY:h.y}));pass=false}
 const eat=e=>{e.stopImmediatePropagation();mute=performance.now()+400};
 canvas.addEventListener('pointerdown',e=>{
  if(pass||e.button)return;
  if(held){yieldTo();return}
  const k=hit(e);if(!k)return;
  held={k,id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY};try{canvas.setPointerCapture(e.pointerId)}catch{}
  eat(e);sink(k,1.6);send('pointerdown',k);
 },true);
 canvas.addEventListener('pointermove',e=>{if(!held||e.pointerId!==held.id)return;if(Math.hypot(e.clientX-held.x,e.clientY-held.y)>STILL)yieldTo();else e.stopImmediatePropagation()},true);
 for(const t of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(t,e=>{if(!held||e.pointerId!==held.id)return;eat(e);free(t==='pointerup'?t:'pointercancel')},true);
 for(const t of ['click','dblclick'])canvas.addEventListener(t,e=>{if(performance.now()<mute)e.stopImmediatePropagation()},true);
 addEventListener('blur',()=>{if(held)free('pointercancel')});
 return PosKeys.last={spots,hit,aim:()=>aim?.(),get held(){return held?.k}};
};
