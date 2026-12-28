/* Снимок модели стенда → какой воздух звучит. Чистые функции, без DOM и Web Audio: тесты в test/sound.test.js.
   Звук один: шипение воздуха, пока его впускают в привод или выпускают. Среда, ход механизмов и щелчки не озвучены.
   Каждая функция создаёт слушателя стенда. Он помнит прошлый снимок и отдаёт расходы для CISound.set(), л/с:
     const hear=CISoundFlow.lab('plug');  …  snd.set(hear(s),{quiet:s.paused});
   Воздух слышен, пока движется затвор или меняется давление. Затвор встал, в том числе на упор, — тишина,
   даже если в модели остался постоянный расход (утечка, байпас). Это решает puffs(). Время модельное. */
(function(root){
'use strict';
const pos=q=>Math.max(0,q||0);
// Свой слушатель у каждого снимка состояния: сменили прибор или нажали «Сброс» — скачка нет.
const per=make=>{const own=new WeakMap();return (s,...a)=>{let f=own.get(s);if(!f)own.set(s,f=make());return f(s,...a)}};
// Скорость величины по модельному времени.
const rate=()=>{let x0=null,t0=0;return (x,t)=>{const v=x0===null||!(t>t0)?0:(x-x0)/(t-t0);x0=x;t0=t;return v}};
// Кадр без шага модели повторяет прошлый снимок.
const hold=f=>{let t0=null,was={};return (t,...a)=>{if(t!==t0){t0=t;was=f(t,...a)}return was}};

// Идёт ли впуск или выпуск воздуха. x — ход 0…1 (null — затвора нет), press — давления в приводе и перед ним, бар.
// Давление, которое растёт у открытого до упора клапана или падает у закрытого, не считается: заслонка уже стоит.
// TAIL — сколько ещё звучит после остановки, с: короткий сброс не обрывается на полузвуке.
const MOVE=.01,PRESS=.05,TAIL=.2;
const puffs=()=>{
 const own=[];let last=-1e9,t0=null;
 return (t,x,press,air)=>{
  const v=x===null?0:(own[0]??=rate())(x,t),dp=press.map((p,i)=>(own[i+1]??=rate())(p,t));
  if(t<t0)last=-1e9;t0=t;
  const room=q=>x===null||(q>0?x<.999:x>.001);
  if(Math.abs(v)>MOVE||dp.some(q=>Math.abs(q)>PRESS&&room(q)))last=t;
  if(t-last<=TAIL)return air;
  const off={};for(const k in air)off[k]=0;return off;
 };
};

// Стенды units/lab: plug, disc, ball, fr, booster, sov, asd (все позиционеры)
const lab=id=>per(()=>{
 const move=rate(),puff=puffs();
 const f=hold((t,s)=>{
  const q=s.q;
  if(id==='fr')return puff(t,null,[s.p],{feed:pos(q),relief:pos(-q)});
  if(id==='booster')return puff(t,null,[s.p],{feed:pos(q),exhaust:pos(-q),posIn:Math.abs(s.qBy)});
  if(id==='sov')return puff(t,null,[s.p],{feed:pos(q),sov:pos(-q)});
  if(id==='asd')return puff(t,s.x,[s.p],{posIn:pos(q),pos:pos(-q)});
  // У клапанов воздуха в модели нет, есть только ход. Расход — по скорости хода для того же учебного привода,
  // что у позиционеров: p = 1 + 3x бар, V = 0,38 + 0,55x л. Воздух открывает, пружина закрывает.
  const air=(2.24+3.3*s.x)*move(s.x,t);
  return puff(t,s.x,[],id==='plug'?{posIn:pos(air),pos:pos(-air)}:{feed:pos(air),sov:pos(-air)});
 });
 return s=>f(s.t,s);
});
// Старые страницы LV и XZV (core/komoto/model.js): давление идёт к feed за TAU, расход воздуха — по скорости давления и учебному объёму камеры, л.
const TAU=.24;
const drive=rot=>per(()=>{
 const puff=puffs();
 const f=hold((t,s,o)=>{
  const q=(o.feed-s.p)/TAU*(rot?.6+1.4*s.x:.38+.55*s.x);
  return puff(t,s.x,[s.p],rot?{feed:pos(q),sov:pos(-q)}:{posIn:pos(q),pos:pos(-q)});
 });
 return (s,o)=>f(s.t,s,o);
});
// Комплекс 10-XZV-103 (стенд и «Наряд»): снимок esd-model.js. x — доля хода, t — время модели, с.
function esd(){
 const puff=puffs();
 return hold((t,r,x)=>puff(t,x,[r.pAct,r.pSig,r.pMid,r.pPos],
  {feed:Math.max(pos(r.qB),pos(r.frFlow)*.5),exhaust:pos(-r.qB),sov:pos(r.ex1)+pos(r.ex2),pos:pos(-r.qRelay),posIn:pos(r.qRelay)}));
}
// Комплекс 10-FV-104. ФР — сам себе устройство: слышен, пока меняется давление за ним.
const globe=()=>{
 const puff=puffs(),reg=puffs();
 return hold((t,x,p,pSup,{feed,relief,...air})=>({...puff(t,x,[p],air),...reg(t,null,[pSup],{feed,relief})}));
};
// Стенд: снимок manual-model.js.
const manual=()=>per(()=>{
 const f=globe();
 return s=>{const q=s.out;return f(s.t,s.x,s.p,s.pSup,{feed:q.qFr,relief:q.qRelief,pos:pos(-q.qPos),posIn:pos(q.qPos)})};
});
// «Наряд»: a — job.air, v — job.view (ход, давления, время).
const fv=()=>{const f=globe();return (a,v)=>f(v.t,v.x,v.p,v.pSup,a)};
// Стенд AMS Trex: воздух есть только у клапана с DVC6200, это прибор i = 1. t — время модели, с.
// Расход — по скорости давления и объёму под мембраной.
const trex=(L=.038)=>per(()=>{
 const air=rate(),puff=puffs();
 const f=hold((t,a)=>{const x=a.x/L,q=air(a.pa,t)/1e5*(.3+1.19*x);return puff(t,x,[a.pa/1e5],{posIn:pos(q),pos:pos(-q)})});
 return (a,i,t)=>i===1?f(t,a):{};
});
const api={lab,drive,esd,manual,fv,trex};
if(typeof module==='object'&&module.exports)module.exports=api;else root.CISoundFlow=api;
})(typeof globalThis!=='undefined'?globalThis:this);
