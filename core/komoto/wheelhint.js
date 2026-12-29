// Положение ручного дублёра у штурвала: бледное число, пока он идёт, обычное — пока штурвал выбран. В покое ничего нет.
//   const h=WheelHint({canvas,camera,wheel,value,chosen});
// camera() — камера, wheel() — узел штурвала: ось вращения его +Y, обод на высоте Y0, мм.
// value() — положение 0…1, где 1 — открыт; chosen() — штурвал выбран. h.tick() — каждый кадр.
(()=>{
'use strict';
// Что показывать: 'on' — выбран, 'dim' — идёт или только что остановился, '' — ничего.
const REST=450,state=(chosen,since)=>chosen?'on':since<REST?'dim':'';
if(typeof module==='object'&&module.exports){module.exports={state,REST};return}

const Y0=676;
window.WheelHint=({canvas,camera,wheel,value,chosen})=>{
 const box=document.createElement('div'),v=new THREE.Vector3();box.className='wheelHint';box.setAttribute('role','status');canvas.parentElement.append(box);
 let old=null,moved=-1e9,was=null,text='';
 function tick(){
  const now=performance.now(),x=value(),w=wheel(),cam=camera(),W=canvas.clientWidth,H=canvas.clientHeight;
  if(x==null||!w||!cam||!W){box.className='wheelHint';was=null;return}
  if(old!=null&&Math.abs(x-old)>1e-5)moved=now;old=x;
  const to=state(chosen(),now-moved);if(to!==was){was=to;box.className='wheelHint '+to}
  // Уходящая надпись стоит на месте и гаснет: число и точку держим последние.
  if(!to)return;
  const t='Дублёр '+Math.round(100*x)+' %';if(t!==text)box.textContent=text=t;
  w.updateWorldMatrix(true,false);cam.updateMatrixWorld();v.set(0,Y0+46,0).applyMatrix4(w.matrixWorld).project(cam);
  const a=box.offsetWidth/2+6,h=box.offsetHeight,px=(v.x+1)*W/2,py=(1-v.y)*H/2-h-4;
  box.style.visibility=v.z>1||px<0||px>W||py<-h||py>H?'hidden':'';
  box.style.transform=`translate(${(Math.max(a,Math.min(W-a,px))-a+6).toFixed(1)}px,${Math.max(8,py).toFixed(1)}px)`;
 }
 return {tick,get shown(){return was||''}};
};
})();
