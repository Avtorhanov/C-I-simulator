/* Снимок модели стенда → что звучит. Чистые функции, без DOM и Web Audio: тесты в test/sound.test.js.
   Каждая функция создаёт слушателя стенда. Он помнит прошлый снимок и отдаёт {flows, hits} для CISound.play():
     const hear=CISoundFlow.lab('plug');  …  snd.play(hear(s),{quiet:s.paused});
   Правила: расход и скорость берутся из модели. Время тоже модельное: на паузе скорости нет, значит, и звука хода нет.
   Воздух слышен, только пока его впускают или выпускают: меняется давление или движется затвор. Затвор встал, в том числе
   на упор, — тишина, даже если в модели остался постоянный расход (утечка, байпас). Это решает puffs().
   Расхода среды в моделях клапанов нет, есть просвет. Поэтому line() считает его для клапана в линии с постоянным
   напором: чем меньше просвет, тем меньше расход и тем больше перепада достаётся клапану. */
(function(root){
'use strict';
const cl=(v,l=0,h=1)=>Math.min(h,Math.max(l,v)),pos=q=>Math.max(0,q||0);
// Свой слушатель у каждого снимка состояния: сменили прибор или нажали «Сброс» — скачка нет.
const per=make=>{const own=new WeakMap();return (s,...a)=>{let f=own.get(s);if(!f)own.set(s,f=make());return f(s,...a)}};
// Скорость величины по модельному времени.
const rate=()=>{let x0=null,t0=0;return (x,t)=>{const v=x0===null||!(t>t0)?0:(x-x0)/(t-t0);x0=x;t0=t;return v}};
// Кадр без шага модели повторяет прошлый снимок, но без разовых звуков.
const hold=f=>{let t0=null,was={flows:{},hits:[]};return (t,...a)=>{if(t===t0)return {flows:was.flows,hits:[]};t0=t;return was=f(t,...a)}};
// Клапан в линии. a — просвет 0…1, LINE — сопротивление остальной линии. q — доля полного расхода, dp — доля перепада на клапане.
const LINE=.45;
function line(a){a=cl(a);if(!(a>.002))return {q:0,dp:0};const d=a*a+LINE*LINE;return {q:a*Math.sqrt((1+LINE*LINE)/d),dp:LINE*LINE/d}}
// Просвет по ходу, те же формулы, что в core/lab/model.js. Диск — по доле угла.
const AREA={plug:x=>cl(30*x*4/54),disc:x=>1-Math.cos(x*Math.PI/2)};
// Жидкость: ровный шум и журчание, в щели — струя, при большом перепаде — кавитация. oil — нефтепродукт, глуше.
function liquid({q,dp},{oil=false,free=.45}={}){
 return {[oil?'oil':'water']:[q,.2+.6*dp],bubble:[q*(free+(1-free)*dp),oil?.1:.4],rush:[q*dp*dp,oil?dp*.4:dp],cav:q*cl((dp-.72)/.28)*(oil?.4:1)};
}
// Газ: широкое шипение, с перепадом выше и резче, у самого седла — свист.
const gas=({q,dp})=>({gas:[q,.15+.6*dp],jet:[q*dp*dp,.2+.7*dp],whistle:[q*cl((dp-.86)/.14),dp]});
// Скорость догоняющей величины. Ползунок меняет уровень сразу, а продукт наливается и сливается около секунды.
const pour=(tau=.45)=>{let y=null,t0=0;return (x,t)=>{if(y===null||t<t0)y=x;const dt=Math.max(0,t-t0);t0=t;const v=(x-y)/tau;y+=(x-y)*-Math.expm1(-dt/tau);return v}};
// Ход по резьбе: самый быстрый из нескольких вентилей.
const screws=()=>{const own={};return (list,t)=>{let m=0;for(const [id,x] of list)m=Math.max(m,Math.abs((own[id]??=pour(.08))(x??0,t)));return m}};

// Идёт ли впуск или выпуск воздуха. x — ход 0…1 (null — затвора нет), press — давления в приводе и перед ним, бар.
// Давление, которое растёт у открытого до упора клапана или падает у закрытого, не считается: заслонка уже стоит.
// TAIL — сколько ещё звучит после остановки, с: короткий сброс успевает дать целый выхлоп.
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
 const move=rate(),turn=screws(),puff=puffs();let pull=null;
 const f=hold((t,s)=>{
  const v=move(s.x,t),q=s.q,hits=[];
  if(id==='plug')return {flows:{...liquid(line(s.rel)),stem:v},hits};
  if(id==='disc')return {flows:{...liquid(line(s.rel)),rack:v},hits};
  if(id==='ball')return {flows:{...gas(line(s.rel)),rack:v},hits};
  if(id==='fr')return {flows:{...puff(t,null,[s.p],{feed:pos(q),relief:pos(-q)}),screw:turn([['set',s.cmd/8]],t)},hits};
  if(id==='booster')return {flows:{...puff(t,null,[s.p],{feed:pos(q),exhaust:pos(-q),posIn:Math.abs(s.qBy)}),screw:turn([['by',s.bypass]],t)},hits};
  if(id==='sov'){
   if(pull!==null&&pull!==s.pull)hits.push('click');pull=s.pull;
   return {flows:{...puff(t,null,[s.p],{feed:pos(q),sov:pos(-q)}),screw:turn([['man',s.manual]],t)},hits};
  }
  return {flows:{...puff(t,s.x,[s.p],{posIn:pos(q),pos:pos(-q)}),stem:v},hits};
 });
 return s=>f(s.t,s);
});
// Старые страницы LV и XZV (core/komoto/model.js): давление идёт к feed за TAU, расход воздуха — по скорости давления и учебному объёму камеры, л.
const TAU=.24;
const drive=rot=>per(()=>{
 const move=rate(),puff=puffs();let coil=null;
 const f=hold((t,s,o)=>{
  const q=(o.feed-s.p)/TAU*(rot?.6+1.4*s.x:.38+.55*s.x),v=move(s.x,t),hits=[];
  const c=!!(rot&&s.input&&s.fault!=='sov');if(rot&&coil!==null&&coil!==c)hits.push('click');coil=c;
  const w=liquid(line(rot?AREA.disc(o.fraction):AREA.plug(o.fraction)));
  return {flows:{...w,...puff(t,s.x,[s.p],rot?{feed:pos(q),sov:pos(-q)}:{posIn:pos(q),pos:pos(-q)}),[rot?'rack':'stem']:v},hits};
 });
 return (s,o)=>f(s.t,s,o);
});
// Комплекс 10-XZV-103 (стенд и «Наряд»): снимок esd-model.js. x — доля хода, t — время модели, с. Среда — этан.
function esd(){
 const move=rate(),puff=puffs();let x0=null,on=null;
 return hold((t,r,x)=>{
  const v=move(x,t),valves=r.sovR.pass+'|'+r.sovP.pass,hits=[];
  if(on!==null&&on!==valves)hits.push('click');on=valves;
  if(x0!=null&&(x>=.999&&x0<.999||x<=.001&&x0>.001)&&Math.abs(v)>.08)hits.push('stop');x0=x;
  const air={feed:Math.max(pos(r.qB),pos(r.frFlow)*.5),exhaust:pos(-r.qB),sov:pos(r.ex1)+pos(r.ex2),pos:pos(-r.qRelay),posIn:pos(r.qRelay),leak:Math.abs(r.qLeak||0)};
  return {flows:{...gas(line(r.flowRel)),...puff(t,x,[r.pAct,r.pSig,r.pMid,r.pPos],air),stem:v,rack:v},hits};
 });
}
// ФР здесь сам себе устройство: слышен, пока меняется давление за ним.
// Комплекс 10-FV-104: снимок manual-model.js. Среда — этан, просвет принят равным ходу. Штурвал, винт ФР и коренной вентиль идут по резьбе.
const manual=()=>per(()=>{
 const turn=screws(),puff=puffs(),reg=puffs();
 const f=hold((t,s)=>{
  const q=s.out;
  return {flows:{...gas(line(s.x)),...puff(t,s.x,[s.p],{pos:pos(-q.qPos),posIn:pos(q.qPos),leak:q.qLeak}),...reg(t,null,[s.pSup],{feed:q.qFr,relief:q.qRelief}),stem:s.v,screw:turn([['wheel',s.wheel*2],['air',s.air],['set',s.set/8]],t)},hits:[]};
 });
 return s=>f(s.t,s);
});
// То же в «Наряде»: a — job.air (воздух и шток), v — job.view (ход, давления, время).
const fv=()=>{
 const puff=puffs(),reg=puffs(),f=hold((t,{hit,stem,feed,relief,...air},v)=>({flows:{...gas(line(v.x)),...puff(t,v.x,[v.p],air),...reg(t,null,[v.pSup],{feed,relief}),stem},hits:[]}));
 return (a,v)=>{const o=f(v.t,a,v);return a.hit?{...o,hits:[a.hit]}:o};
};

/* Датчики 3051 (core/instruments/model.js). Расходы — те же слагаемые, что в balance(): вход IN·(Pотбора − P), дренаж OUT·P, бар/с.
   Жидкость из отсечённой полости не вытекает, выходит капля. Поток в трубе слышен тихо, у 3051L вместо него меняется уровень в сосуде. */
const IN=3,OUT=6,MID=24,PIPE=.1,VALVES=['v0','v1','b0','b1','eq','eq2','vm','t0','d1'];
const rose=M=>per(()=>{
 const turn=screws(),fill=rate(),pot=rate(),level=pour(),puff=[puffs(),puffs(),puffs()];let was=null,seats={};
 // Сброс газа слышен, пока давление в камере меняется. Дальше газ идёт насквозь, это фон.
 const f=hold((t,s,r)=>{
  const feed=M.source(s),flows={},hits=[],add=(k,q,tone)=>{const x=flows[k];flows[k]=[(x?x[0]:0)+q,Math.max(x?x[1]:0,tone)]};
  const df=fill(s.fill,t),dc=pot(s.cond,t),open=[M.outlets(s,0),M.outlets(s,1)];
  for(const i of [0,1]){
   const p=pos(s.pressure[i])/1e5,wet=M.content(s,i).medium==='liquid',shut=M.blocked(s,i),n=open[i];
   const out=puff[i](t,null,[p],{vent:wet||!n?0:n*OUT*p/7}).vent;
   if(n&&p*n>.002){
    if(!wet)add(out?'vent':'gas',out||cl(n*OUT*p/7),cl(p));
    else if(!shut){add('spray',.8*n*Math.sqrt(p),cl(p));add('bubble',.3*n*Math.sqrt(p),.5)}
   }
   if(wet&&shut&&n&&was&&!was[i])hits.push('drop');
   // Переток через открытый блок: газ в камере стоит, пока ему некуда идти.
   if(!shut&&(s.eq||n)&&s.dynamic[i]){const q=Math.abs(feed[i]/1e5-p)*IN/4;if(wet)add('rush',q,.3);else add('gas',q,.6)}
  }
  if(s.ring&&df){const q=cl(Math.abs(df)*1.2);add('bubble',q,.3);add('water',.6*q,.4);if(df<0)add('spray',.4*q,.1)}
  if(dc<0){add('spray',cl(-dc*.7),.3);add('bubble',cl(-dc),.5)}
  const mid=puff[2](t,null,[pos(s.mid)/1e5],{vent:s.gas&&s.mv?MID*pos(s.mid)/1e5/7:0}).vent;
  if(mid)add('vent',mid,cl(s.mid/1e5));
  // Поток в самой трубе
  if(s.k==='L'){const q=cl(Math.abs(level(s.input,t))/2);if(q){add('water',q,.3);add('bubble',.8*q,.35)}}
  else{const q=M.flow(s.k)?s.input/100:Math.sqrt(Math.abs(r.dp)/s.span);add(s.wet?'water':'gas',PIPE*q*q,.2)}
  add('screw',s.turn?turn(VALVES.filter(id=>s.turn.has(id)).map(id=>[id,s.turn.at(id)]),t):0,.4);
  if(s.turn)for(const id of VALVES)if(s.turn.has(id)){const x=s.turn.at(id);if(x===0&&seats[id]>0)hits.push('seat');seats[id]=x}
  was=open;
  return {flows,hits};
 });
 return (s,r)=>f(s.clock,s,r);
});
// Уровнемеры (core/level/model.js): налив и слив ёмкости, переток через вентили камеры, ход вентилей. Глухой звук у нефтепродукта.
const level=()=>per(()=>{
 const flow=pour(),cham=rate(),turn=screws();let shut={};
 const f=hold((t,a)=>{
  const oil=a.product==='oil',v=Math.abs(flow(a.level,t)),q=cl(v/.6),hits=[],on=a.mount==='chamber';
  const w=q?liquid({q,dp:.25},{oil,free:.9}):{},c=on?cl(Math.abs(cham(a.cl,t))/1.2):0;
  if(c){w.rush=[Math.max(w.rush?.[0]||0,.6*c),.2];w.bubble=[Math.max(w.bubble?.[0]||0,c),oil?.1:.5]}
  const u=on?['low','up'].map(k=>[k,a.valves[k].u]):[];
  for(const [k,x] of u){if(x===0&&shut[k]>0)hits.push('seat');shut[k]=x}
  return {flows:{...w,screw:turn(u,t)},hits};
 });
 return a=>f(a.t,a);
});
/* Стенд AMS Trex. a — выбранный прибор, t — время модели, с.
   Датчик: блок 306 (core/communicators/model.js, chamber()), сброс струёй: камера обменивается с трубой в 20 раз быстрее газовой, то есть жидкостью.
   Клапан с DVC6200: воздух привода по скорости давления и объёму под мембраной, жидкость через просвет. Уровнемер — как в level(). */
const trex=(L=.038)=>per(()=>{
 const turn=screws(),air=rate(),tank=level(),stem=rate(),puff=puffs(),seats={};
 const f=hold((t,a,i)=>{
  if(i===2)return tank(a);
  const hits=[];
  if(i===1){
   const x=a.x/L,q=air(a.pa,t)/1e5*(.3+1.19*x);
   return {flows:{...liquid(line(x)),...puff(t,x,[a.pa/1e5],{posIn:pos(q),pos:pos(-q)}),stem:stem(x,t)},hits};
  }
  const at=id=>a.turn?a.turn.at(id):+a[id],screw=turn(['iso','bleed'].map(id=>[id,at(id)]),t);
  if(!a.mf)return {flows:{},hits};
  const out=a.bleed?(a.mf===1?4:12)*pos(a.pc)/1e5:0;
  for(const id of ['iso','bleed']){const x=at(id);if(x===0&&seats[id]>0)hits.push('seat');seats[id]=x}
  return {flows:{spray:[out/50,cl(a.pc/2e6)],bubble:[out/110,.5],screw},hits};
 });
 return (a,i,t)=>f(t,a,i);
});
// Газоанализаторы: подали ПНГ или ПГС — короткий пуск газа в насадку, SHOT секунд модели. relays — из Gas.observe(s).
const SHOT=1.2;
const detector=()=>per(()=>{
 let was=null,feed='air',from=-1e9;
 return (s,relays)=>{const on=s.feed==='png'||s.feed==='pgs';if(s.feed!==feed){feed=s.feed;from=s.time}
  const key=['fault','p1','p2'].map(k=>+!!relays[k]).join(''),hits=was!==null&&was!==key?['relay']:[];was=key;
  return {flows:{bottle:on&&s.time-from<SHOT?1:0},hits}};
});
// Блоки выключателей: поворот вала и щелчок микровыключателя. У индуктивного датчика щёлкать нечему.
const box=()=>per(()=>{
 const move=rate();let was=null;
 const f=hold((t,s)=>{const key=''+s.hold,hits=was!==null&&was!==key&&s.id==='by2m11'?['micro']:[];was=key;return {flows:{rack:.35*move(s.angle/90,t)},hits}});
 return s=>f(s.time/1000,s);
});
const api={line,liquid,gas,AREA,lab,drive,esd,manual,fv,rose,level,trex,detector,box};
if(typeof module==='object'&&module.exports)module.exports=api;else root.CISoundFlow=api;
})(typeof globalThis!=='undefined'?globalThis:this);
