// Polytron 8310 с ИК-сенсором (DSIR): измерение, токовый выход, тревоги, реле, коды. Меню — poly-hmi.js.
// Источник — РЭ Dräger Polytron 8200/8310: токи и заводские настройки — с. 28–29, тревоги — с. 12, 18–19, коды — с. 25–26.
// Условно: T₉₀ сенсора, длительность запуска и прогрева, ёмкость журнала по времени, поведение реле при пуске.
const PolyModel=(()=>{
 const T90=10,START=5,WARM=15,FULL=3000;
 const DAY=86400e3;
 // Заводские настройки прибора (Instrument init) и сенсора (Sensor init), с. 29.
 const instrument=()=>({alarm:true,
  a:[{set:20,rise:true,latch:false,ack:'yes',hyst:1,energ:true},{set:40,rise:true,latch:true,ack:'no',hyst:1,energ:true}],
  passCal:'___1',passSet:'___2',lang:'en',fkey:'faults',
  hart:{addr:0,tag:'________',regard:'2.0'},
  out:{fault:1.2,warnOn:false,t1:30,t2:1,warn:3,maintType:'static',maint:3.4,offset:0},
  logger:{on:false,trig:false,thr:2,mode:'roll',sample:60,peak:false}});
 const sensor=()=>({auto:false,gas:'Methane',unit:'%LEL',range:100,interval:360});
 function init(s){
  s.poly=true;s.channels[0].poly=true;
  s.cfg={...instrument(),sens:sensor(),sil:false,contrast:50,display:'std'};
  // Часы идут вместе с моделью. Дата задана, чтобы занятие было повторяемым.
  s.clock={base:Date.UTC(2026,0,15,12,0),at:s.time,set:true};s.calDate=Date.UTC(2026,0,10);
  s.dongle=true;s.log={n:0,next:0};s.graph=[];s.graphT=0;
  clear(s);sync(s);return s;
 }
 function clear(s){
  s.al=[0,1].map(()=>({on:false,acked:false,pre:false}));
  s.maint=false;s.bump=false;s.test={};s.force=null;s.review=false;s.neg=false;
 }
 // Общие поля канала, которые читает стенд: пороги, гистерезис, верх шкалы.
 function sync(s){const c=s.channels[0],[a,b]=s.cfg.a;c.p1=a.set;c.p2=b.set;c.h1=a.hyst;c.h2=b.hyst;c.i20=c.span=s.cfg.sens.range;c.unit=s.cfg.sens.unit==='%LEL'?'% НКПР':s.cfg.sens.unit}
 const now=s=>s.clock.base+(s.time-s.clock.at)*1000;
 const nextCal=s=>s.calDate+s.cfg.sens.interval*DAY;
 const running=s=>s.power&&s.phase==='run';
 function faults(s){
  const c=s.channels[0],l=[];
  if(c.fault==='loop')l.push(10);if(c.fault==='sensor')l.push(45);if(s.calFault)l.push(s.calFault);
  return l;
 }
 function warnings(s){
  const l=[],n=s.log.n/FULL;
  if(s.cfg.logger.mode==='stack'&&s.dongle){if(n>=1)l.push(101);else if(n>=.9)l.push(102)}
  if(!s.clock.set)l.push(104);if(!s.cfg.alarm)l.push(113);if(s.phase==='warm')l.push(164);
  if(s.cfg.sens.interval>0&&s.clock.set&&now(s)>nextCal(s))l.push(167);
  return l;
 }
 const servicing=s=>s.maint||s.bump||!!s.test.maint;
 // Причина тревоги есть (1), ушла за гистерезис (−1) или показание внутри гистерезиса (0).
 const cause=(a,pv)=>a.rise?(pv>=a.set?1:pv<=a.set-a.hyst?-1:0):(pv<=a.set?1:pv>=a.set+a.hyst?-1:0);
 function alarms(s){
  const pv=s.channels[0].pv,live=running(s)&&s.cfg.alarm&&!faults(s).length&&!servicing(s)&&!s.neg;
  s.cfg.a.forEach((a,i)=>{
   const x=s.al[i],k=cause(a,pv);
   if(!live){if(!a.latch||!running(s)||!s.cfg.alarm)Object.assign(x,{on:false,acked:false,pre:false});return}
   if(k>0){if(!x.on)Object.assign(x,{on:true,acked:false,pre:false})}
   else if(k<0&&x.on&&(!a.latch||a.ack==='yes'&&x.acked||a.ack==='pre'&&x.pre))Object.assign(x,{on:false,acked:false,pre:false});
  });
 }
 // Квитирование по таблице на с. 19. Возвращает true, если хоть одна тревога принята.
 function ack(s){
  let done=false;
  s.cfg.a.forEach((a,i)=>{
   const x=s.al[i],gone=cause(a,s.channels[0].pv)<0;if(!x.on||x.acked)return;
   if(a.ack==='yes'){if(gone)x.on=false;else x.acked=true;done=true}
   else if(a.latch&&a.ack==='no'){if(gone){x.on=false;done=true}}
   else if(a.latch&&a.ack==='pre'){if(gone)x.on=false;else x.pre=true;done=true}
  });
  return done;
 }
 // Причина ушла, но тревога держится: её надо квитировать.
 const held=(s,i)=>s.al[i].on&&cause(s.cfg.a[i],s.channels[0].pv)<0;
 function step(s,dt){
  const c=s.channels[0];
  c.raw+=(c.input-c.raw)*-Math.expm1(-Math.LN10*dt/c.t90);
  if(Math.abs(c.input-c.raw)<1e-8)c.raw=c.input;
  c.pv=(signal(c)-c.cal.zero)*c.cal.gain;if(Math.abs(c.pv)<1e-9)c.pv=0;
  alarms(s);
  if(!running(s))return;
  const l=s.cfg.logger;
  if(s.dongle&&l.on&&!faults(s).length){
   s.log.next-=dt;if(s.log.next<=0){s.log.next+=l.sample;s.log.next=Math.max(0,s.log.next);
    const far=s.log.last==null||Math.abs(c.pv-s.log.last)>=l.thr*s.cfg.sens.range/100;
    if(!l.trig||far){s.log.last=c.pv;s.log.n=Math.min(FULL,s.log.n+1)}}
   s.graphT-=dt;if(s.graphT<=0){s.graphT+=10;s.graphT=Math.max(0,s.graphT);s.graph.push(c.pv);if(s.graph.length>90)s.graph.shift()}
  }
 }
 const signal=c=>c.raw*c.err.gain+c.err.zero;
 function observe(s){
  const c=s.channels[0],o=s.cfg.out,on=s.power,run=running(s),bad=run?faults(s):[],warn=run?warnings(s):[];
  const start=on&&s.phase==='start',warm=on&&s.phase==='warm',t=s.test,m=run&&servicing(s);
  const lost=bad.length>0||run&&!!t.fault,over=run&&!lost&&c.pv>s.cfg.sens.range+1e-6;
  const active=[0,1].map(i=>run&&(!!t['a'+(i+1)]||s.al[i].on)),fresh=[0,1].map(i=>run&&(!!t['a'+(i+1)]||s.al[i].on&&!s.al[i].acked));
  const alarm=active[1]?2:active[0]?1:0,p=s.time%1;
  // Ток: проверка из меню важнее всего, затем неисправность, обслуживание, предупреждение, измерение.
  const maintain=()=>o.maintType==='static'?o.maint:s.time%1<.4?5:3;
  const value=c.pv,measured=Math.max(3.8,Math.min(20.5,4+16*value/s.cfg.sens.range));
  const pulse=o.warnOn&&warn.length&&s.time%(o.t1+o.t2)<o.t2;
  let mA=!on?0:s.cfg.hart.addr>0&&run?1:s.force?s.force.mA??4+16*s.force.c/100:t.outFault||lost?o.fault:t.outWarn?o.warn:m||t.outMaint||!run||s.neg?maintain():t.a2||t.a1?4+16*s.cfg.a[t.a2?1:0].set/s.cfg.sens.range:pulse?o.warn:measured;
  if(on)mA=Math.max(0,mA+o.offset+c.dac.e4);
  if(c.fault==='loop')mA=0;
  // Символ у правого края: ток выше или ниже шкалы, ток зафиксирован.
  const fixed=run&&(s.cfg.hart.addr>0||!!s.force||!!(t.outFault||t.outWarn||t.outMaint));
  const testing=on&&s.phase==='start'&&s.phaseT<1.5||run&&!!t.display;
  const blink=fresh[1]?p<.13||p>.24&&p<.37:p<.18;
  const red=testing||run&&alarm>0&&(fresh.some(Boolean)?blink:true),yellow=testing||run&&(lost||warn.length>0)||warm,green=on;
  // Реле «под напряжением в норме» при снятом питании переходит в положение тревоги.
  const relay=i=>on?fresh[i]:s.cfg.a[i].energ;
  const status=!on?'Нет питания':start?'Запуск':warm?'Прогрев':lost?'Неисправность':m?'Обслуживание':over?'Выше шкалы':alarm?'Тревога A'+alarm:'Измерение';
  const result={lost,over,alarm,service:m||fixed,current:mA,status,off:!on,warm:start||warm};
  return {results:[result],alarm,lost,over,service:m||fixed,maint:m||warm||start,fixed,bad,warn,red,yellow,green,acked:active.map((a,i)=>a&&!fresh[i]),
   light:red?'#ff3439':yellow?'#ffcd32':green?'#41ff9a':'#183137',flash:red,leds:[red,yellow,green],relays:{fault:!on||lost||start,p1:relay(0),p2:relay(1)}};
 }
 // Калибровка: ожидаемое значение, сохранение или код ошибки. Газ не похож на заданный — ошибка (границы условные).
 function zero(s,v=0){const c=s.channels[0],x=signal(c)-v,ok=c.fault!=='sensor'&&Math.abs(x)<=15;if(ok)c.cal.zero=x;done(s,ok,51);return ok}
 function span(s,v){const c=s.channels[0],x=signal(c)-c.cal.zero,ok=c.fault!=='sensor'&&x>=10&&v>0&&x/v>=.5&&x/v<=2;if(ok){c.cal.gain=v/x;c.conc=v}done(s,ok,55);return ok}
 function done(s,ok,code){if(ok){if(s.calFault===code)s.calFault=0;if(code===55)s.calDate=now(s)}else s.calFault=code;const c=s.channels[0];c.pv=(signal(c)-c.cal.zero)*c.cal.gain}
 return {init,clear,sync,step,observe,faults,warnings,ack,held,cause,zero,span,signal,now,nextCal,instrument,sensor,T90,START,WARM,FULL,DAY};
})();
if(typeof module==='object')module.exports=PolyModel;
