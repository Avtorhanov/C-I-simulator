// Configuration for training, not plant setpoints. IR/EC lower T90 bounds
// for Advant 2 (manual §8.4), ATOM IR §3.3, ATOM App. Л / Advant 2 tab. 5.
const Gas=(()=>{
 function init(id){
  const dual=id==='advant';
  function channel(gas,unit,t90,p1,p2){
   return {gas,unit,t90,p1,p2,span:100,input:0,pv:0,fault:'ok'};
  }
  const channels=[channel('CH₄','% НКПР',dual?5:10,10,20)];
  if(dual)channels.push(channel('CO','мг/м³',15,20,50));
  return {id,dual,channels,chosen:0,time:0,paused:false,slow:false,trace:[],task:0};
 }
 function read(c,dual){
  const lost=c.fault==='sensor',over=c.pv>c.span;
  const alarm=lost?0:c.pv>=c.p2?2:c.pv>=c.p1?1:0;
  const output=lost?1.5:over?(dual?22:23):4+16*c.pv/c.span;
  return {lost,over:over&&!lost,alarm,current:c.fault==='loop'?0:output,
   status:lost?'Нет связи':over?'Выше шкалы':alarm?'Порог '+alarm:'Ниже П1'};
 }
 function observe(s){
  const results=s.channels.map(c=>read(c,s.dual));
  const alarm=Math.max(...results.map(r=>r.alarm));
  const lost=results.some(r=>r.lost),over=results.some(r=>r.over);
  const phase=s.time%1;
  const flash=phase<.13||((alarm===2||lost||over)&&phase>.24&&phase<.37)||((lost||over)&&phase>.48&&phase<.61);
  const status=lost||over?'#ffcd32':alarm?'#ff3439':'#41ff9a';
  const light=lost||alarm&&!over||phase<.55?status:'#183137';
  return {results,alarm,lost,over,light,flash:!!((alarm||lost||over)&&flash)};
 }
 function step(s,dt){
  if(s.paused)return;
  dt*=s.slow?.25:1;
  const prev=s.time;s.time+=dt;
  for(const c of s.channels){
   // Exact ZOH solution. C(0) + 0.9*ΔC after T90 seconds.
   c.pv+=(c.input-c.pv)*-Math.expm1(-Math.LN10*dt/c.t90);
   if(Math.abs(c.input-c.pv)<1e-8)c.pv=c.input;
  }
  if(Math.floor(prev*10)!==Math.floor(s.time*10)){
   s.trace.push([s.time,...s.channels.flatMap(c=>[c.input,c.fault==='sensor'?null:c.pv,read(c,s.dual).current])]);
   if(s.trace.length>300)s.trace.shift();
  }
  const c=s.channels[0],r=read(c,s.dual);
  if(s.task===1&&c.input===15&&r.alarm===1&&c.fault==='ok')s.task++;
  else if(s.task===2&&r.alarm===2&&!r.over&&c.fault==='ok')s.task++;
  else if(s.task===3&&r.lost)s.task++;
  else if(s.task===4&&c.fault==='loop')s.task++;
 }
 return {init,step,observe};
})();
if(typeof module==='object')module.exports=Gas;
