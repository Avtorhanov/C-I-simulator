/*
 * Стенд «Уровень по перепаду» (units/level/dp.html): 3051CD на закрытом сосуде.
 * Здесь органы настройки: диапазон LRV и URV, высота прибора, плотность, заполнение линии, поворот корпуса, и уроки.
 * Модель и формулы: model.js (tapsAt, range), сцена и схема: units/DL.js, уроки: lessonsDL.js.
 */
(()=>{
 const $=id=>document.getElementById(id),U=RoseStand,num=(x,n=2)=>x.toFixed(n).replace('.',',').replace('-','−'),K=x=>num(x/1000)+' кПа';
 RoseLevel.shown=()=>{const s=U.s,h=Rose.told(s);return s.fault==='open'?'—':h>2.099?'> 2,1 м':h<-.0124?'< 0 м':num(Math.max(0,h))+' м'};
 const apply=()=>{U.redraw();sync()};
 // Точки диапазона держим с шагом 10 Па, как их видно на экране.
 const put=(a,b)=>{const s=U.s,r=v=>Math.round(v/10)*10;s.lrv=r(a);s.urv=r(b);apply()};
 const crossed=()=>U.s.fault==='swap';
 $('fitRange').onclick=()=>put(...Rose.range(U.s,crossed()));
 $('flipRange').onclick=()=>put(U.s.urv,U.s.lrv);
 // Меньше 0,62 кПа между точками прибор не примет: последнюю точку оставляем на месте.
 const slide=(id,key,other)=>$(id).oninput=e=>{const v=Math.round(+e.target.value*100)*10;if(Math.abs(v-U.s[other])>=620)U.s[key]=v;apply()};
 slide('lrv','lrv','urv');slide('urv','urv','lrv');
 $('drop').oninput=e=>{U.s.drop=+e.target.value;apply()};
 $('rho').oninput=e=>{U.s.rho=+e.target.value;apply()};
 $('refill').onclick=()=>{U.s.refill=true;apply()};
 $('turnHead').onclick=()=>{U.s.head=!U.s.head;apply()};
 for(const id of ['v0','v1','b0','b1','eq','zero','opt','fault','drive','two','reset'])$(id).dataset.a??=id;
 const set=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v},val=(id,v)=>{if(document.activeElement!==$(id)&&+$(id).value!==v)$(id).value=v};
 function sync(){
  const s=U.s;
  set('lrvOut',K(s.lrv));set('urvOut',K(s.urv));set('dropOut',num(s.drop,1)+' м');set('rhoOut',s.rho+' кг/м³');
  val('lrv',s.lrv/1000);val('urv',s.urv/1000);val('drop',s.drop);val('rho',s.rho);
  const ok=RoseLevel.fits(s);set('rangeState',ok?'по обвязке':'не по обвязке');$('rangeState').style.color=ok?'':'var(--warn)';
  const need=Rose.hook(s).wet&&s.miss>.01;if($('refill').disabled===need)$('refill').disabled=!need;
  if($('turnHead').ariaPressed!==String(!!s.head))$('turnHead').setAttribute('aria-pressed',!!s.head);
 }
 let course=null;
 if(globalThis.LevelDpLessons){
  course=Course({id:'dl',title:'Уроки · Уровень по перепаду',lessons:LevelDpLessons,fold:true,
   ctx:()=>{const s=U.s;return {s,r:Rose.read(s),mode:U.mode,flat:U.flat,fits:RoseLevel.fits(s),told:Rose.told(s),
    fresh(o={}){
     const f=U.fresh();Object.assign(f,{...o,fault:'ok'});
     if(o.lrv===undefined)put(...Rose.range(f,false));
     if(o.fault)Rose.fault(f,o.fault);
     f.pressure=Rose.source(f);Rose.step(f,6);f.trace=[];U.select();return f}}},
   onstart(l){if(U.flat===(l.view==='3d'))$(l.view==='3d'?'three':'two').click()}});
  CIBook.button(()=>course.open());window.__course=course;
 }
 try{localStorage.setItem('cis.viewed.dp-level','1')}catch{}
 sync();setInterval(()=>{sync();course?.tick()},120);
})();
