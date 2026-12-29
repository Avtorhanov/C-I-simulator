// Configuration for training, not plant setpoints. IR/EC lower T90 bounds
// for Advant 2 (manual §8.4), ATOM IR §3.3, ATOM App. Л / Advant 2 tab. 5.
// ДГС ЭРИС-210: РЭ v8.6, табл. 2–4. Панель и меню — в hmi.js, они задают c.force, s.led и s.relayTest.
const Gas=(()=>{
 const P=typeof PolyModel==='object'?PolyModel:require('./poly-model');
 const OFF='#183137',GREEN='#41ff9a',RED='#ff3439',YELLOW='#ffcd32',WHITE='#f4f8ff',RGB=[RED,GREEN,'#4a7dff'];
 // Длительности запуска и прогрева сокращены для занятия.
 const START=2,WARM=15,INIT=5;
 function init(id){
  const dual=id==='advant',led=id==='dgs';
  function channel(gas,unit,t90,p1,p2){
   return {gas,unit,t90,p1,p2,h1:.4,h2:.4,d1:0,d2:0,low1:false,low2:false,span:100,i20:100,input:0,raw:0,pv:0,fault:'ok',
    err:{zero:0,gain:1},cal:{zero:0,gain:1},conc:50,dac:{e4:0,e20:0,t4:0,t20:0},force:null,trip:[false,false],wait:[0,0]};
  }
  const poly=id==='polytron',channels=[channel('CH₄','% НКПР',poly?P.T90:id==='atom'?10:5,10,20)];
  if(dual)channels.push(channel('CO','мг/м³',15,20,50));
  const s={id,dual,led,channels,chosen:0,time:0,paused:false,slow:false,trace:[],task:0,
   power:true,phase:'run',phaseT:0,feed:'air',lamp:null,relayTest:null};
  return poly?P.init(s):s;
 }
 const wire=(c,mA)=>mA+(c.dac.e4+c.dac.t4)*(20-mA)/16+(c.dac.e20+c.dac.t20)*(mA-4)/16;
 function read(c,s){
  if(s.poly)return P.observe(s).results[0];
  const none={lost:false,over:false,alarm:0};
  if(!s.power)return {...none,off:true,current:0,status:'Нет питания'};
  if(s.phase!=='run')return {...none,warm:true,current:c.fault==='loop'?0:s.phase==='start'?0:2,status:s.phase==='start'?'Запуск':'Прогрев'};
  const lost=c.fault==='sensor',service=c.force!=null,over=c.pv>c.span+1e-6;
  const alarm=lost||service?0:c.trip[1]?2:c.trip[0]?1:0;
  const output=service?wire(c,c.force):lost?1.5:over?(s.id==='atom'?23:22):wire(c,Math.min(20.5,4+16*c.pv/c.i20));
  return {lost,over:over&&!lost&&!service,alarm,service,current:c.fault==='loop'?0:output,
   status:lost?'Нет связи':service?'Обслуживание':over?'Выше шкалы':alarm?'Порог '+alarm:'Ниже П1'};
 }
 // Рисунок вспышек внутри секунды: одна, две или три.
 const pulse=(n,p)=>p<.13||n>1&&p>.24&&p<.37||n>2&&p>.48&&p<.61;
 function observe(s){
  if(s.poly)return P.observe(s);
  const results=s.channels.map(c=>read(c,s)),on=s.power,run=on&&s.phase==='run';
  const alarm=Math.max(...results.map(r=>r.alarm));
  const lost=results.some(r=>r.lost),over=results.some(r=>r.over),service=results.some(r=>r.service)||!!s.lamp;
  const p=s.time%1;
  const flash=pulse(lost||over?3:alarm,p);
  let status=lost||over?YELLOW:alarm?RED:GREEN,lit=lost||alarm&&!over||p<.55;
  if(run&&s.lamp){
   const {color,mode}=s.lamp;status=color;
   lit=mode==='on'||(mode==='fast'?s.time*10%1<.5:mode==='blink'?p<.55:pulse(mode==='double'?2:1,p));
  }
  if(on&&s.phase==='start'){status=!s.led&&s.phaseT<1.5?RGB[Math.floor(s.phaseT*6)%3]:WHITE;lit=true}
  if(on&&s.phase==='warm'){const init=s.led&&s.phaseT<INIT;status=init?RGB[Math.floor(s.phaseT*3)%3]:WHITE;lit=init||p<.55}
  const blink=run&&!!((alarm||lost||over)&&flash);
  const starting=on&&s.phase==='start';
  // Красные светодиоды: три на лицевой панели АТОМ и Advant, восемь по кольцу у ДГС ЭРИС-210.
  const n=s.led?8:3,leds=Array.from({length:n},(_,i)=>{
   if(starting)return true;
   if(s.led&&on&&s.phase==='warm'&&s.phaseT<INIT)return Math.floor(s.phaseT*8)%8===i;
   return blink&&(!lost||over||(s.led?i%2===0:i!==1));
  });
  const relays={fault:!on||lost||over,p1:run&&(alarm>0||over),p2:run&&(alarm>1||over)};
  if(run&&s.relayTest)for(const k in s.relayTest)relays[k]=s.relayTest[k];
  return {results,alarm,lost,over,service,light:on&&lit?status:OFF,flash:blink,leds,relays};
 }
 function trips(c,dt,live){
  for(const i of [0,1]){
   const p=i?c.p2:c.p1,h=i?c.h2:c.h1,low=i?c.low2:c.low1;
   if(!live){c.trip[i]=false;c.wait[i]=0;continue}
   if(c.trip[i]){if(low?c.pv>p+h:c.pv<p-h){c.trip[i]=false;c.wait[i]=0}}
   else if(low?c.pv<=p:c.pv>=p){c.wait[i]+=dt;if(c.wait[i]>=(i?c.d2:c.d1))c.trip[i]=true}
   else c.wait[i]=0;
  }
 }
 const signal=c=>c.raw*c.err.gain+c.err.zero;
 function step(s,dt){
  if(s.paused)return;
  dt*=s.slow?.25:1;
  const prev=s.time;s.time+=dt;
  if(s.power&&s.phase!=='run'){
   s.phaseT+=dt;
   const start=s.poly?P.START:s.led?4:START;
   if(s.phase==='start'&&s.phaseT>=start){s.phase='warm';s.phaseT-=start}
   if(s.phase==='warm'&&s.phaseT>=WARM)s.phase='run';
  }
  if(s.poly)P.step(s,dt);
  else for(const c of s.channels){
   // Exact ZOH solution. C(0) + 0.9*ΔC after T90 seconds.
   c.raw+=(c.input-c.raw)*-Math.expm1(-Math.LN10*dt/c.t90);
   if(Math.abs(c.input-c.raw)<1e-8)c.raw=c.input;
   c.pv=Math.max(0,(signal(c)-c.cal.zero)*c.cal.gain);
   trips(c,dt,s.power&&s.phase==='run'&&c.fault!=='sensor'&&c.force==null);
  }
  if(Math.floor(prev*10)!==Math.floor(s.time*10)){
   s.trace.push([s.time,...s.channels.flatMap(c=>{const r=read(c,s);return [c.input,r.lost||r.off||r.warm?null:c.pv,r.current]})]);
   if(s.trace.length>300)s.trace.shift();
  }
  const c=s.channels[0],r=read(c,s);
  if(s.task===1&&c.input===(s.poly?25:15)&&r.alarm===1&&c.fault==='ok')s.task++;
  else if(s.task===2&&r.alarm===2&&!r.over&&c.fault==='ok')s.task++;
  else if(s.task===3&&r.lost)s.task++;
  else if(s.task===4&&c.fault==='loop')s.task++;
 }
 function power(s,on){
  if(s.power===on)return;
  s.power=on;s.phase=on?'start':'off';s.phaseT=0;s.lamp=null;s.relayTest=null;if(s.poly)P.clear(s);
  for(const c of s.channels){c.force=null;c.trip=[false,false];c.wait=[0,0]}
 }
 // Подача газа на выбранный канал: воздух, поверочный нулевой газ или поверочная смесь.
 function feed(s,kind,value=0,i=s.chosen){
  s.feed=kind;
  // Насадка общая: нулевой газ приходит на все сенсоры.
  if(kind==='png')for(const c of s.channels)c.input=0;
  else s.channels[i].input=value;
 }
 function fault(c,kind){
  c.fault=kind;
  c.err=kind==='drift'?{zero:3.2,gain:.86}:{zero:0,gain:1};
  if(kind!=='drift')c.cal={zero:0,gain:1};
  c.dac=kind==='dac'?{e4:c.poly?-.3:.14,e20:c.poly?-.3:-.22,t4:0,t20:0}:{e4:0,e20:0,t4:0,t20:0};
 }
 // Сохранение нуля и чувствительности. Ошибка — если сигнал не похож на поданный газ.
 function zero(c){const x=signal(c);if(c.fault==='sensor'||Math.abs(x)>15)return false;c.cal.zero=x;return true}
 function span(c,conc){const x=signal(c)-c.cal.zero;if(c.fault==='sensor'||x<15||conc<=0||x/conc<.5||x/conc>2)return false;c.cal.gain=conc/x;c.conc=conc;return true}
 return {init,step,observe,power,feed,fault,zero,span,START,WARM,INIT};
})();
if(typeof module==='object')module.exports=Gas;
