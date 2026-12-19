/*
 * Rosemount 3051, учебный стенд. СИ внутри расчёта. 00813-0107-4001 WG,
 * с. 31–32, 48, 59, 69, 83, 85, 88, 102. Характеристика у нуля и
 * ограничение выхода по 00809-0100-4001 KA §2.9.2, табл. 2-3.
 * Выбран диапазон 2 (±62160 Па). Шкалы стенда заданы отдельно.
 * Δp=PH−PL, PH=Pгаз+ρgh или Δp=Δp100·(Q/Q100)² при постоянных ρ и K.
 * 4+16·F(Δp/URV) мА. При закупорке давление запирается на стороне
 * сенсора. Изменение процесса не передаётся по заблокированному каналу.
 */
const Rose = (()=>{
 const rho=998, g=9.80665;
 const specs={
  CD:['Перепад давления','Копланарный фланец',40000],
  L:['Уровень жидкости','Фланцевый разделитель',rho*g*3],
  CFA:['Расход · Annubar','Осредняющая трубка',4000],
  CFC:['Расход · 405C','Стабилизирующая диафрагма',25000],
  CFP:['Расход · 1195','Встроенная диафрагма',16000]
 };
 const flow=k=>k.startsWith('CF');
 function transfer(x,root){
  if(!root||x<=.006)return x;
  if(x>=.008)return Math.sqrt(x);
  // Непрерывная интерполяция. Наклон 41,72 (округлён до 42 в РЭ).
  return .006+(x-.006)*(Math.sqrt(.008)-.006)/.002;
 }
 const current=(x,root)=>Math.max(3.9,Math.min(20.8,4+16*transfer(x,root)));
 function process(s){
  const lp=s.base*1000;
  const dp=flow(s.k)?s.span*(s.input/100)**2:s.k==='L'?rho*g*s.input:s.input*1000-lp;
  return {hp:lp+dp,lp,dp};
 }
 function ports(s){
  const {hp,lp}=process(s);
  switch(s.fault){
   case 'hp':return [s.trapped,lp];
   case 'lp':return [hp,s.trapped];
   case 'swap':return [lp,hp];
   case 'equal':return [(hp+lp)/2,(hp+lp)/2];
   default:return [hp,lp];
  }
 }
 function fault(s,f){
  const p=process(s);
  s.trapped=f==='hp'?p.hp:p.lp;
  s.fault=f;
 }
 function init(k){
  const span=specs[k][2],input=k==='CD'?120:k==='L'?1.5:50;
  const s={k,span,input,base:100,root:flow(k),fault:'ok',clock:0,tick:0,carry:0,trace:[],queue:[]};
  const d=process(s).dp;
  return Object.assign(s,{pv:d,cell:d,delayed:d,signal:d});
 }
 function read(s){
  const [h,l]=ports(s), {hp,lp,dp}=process(s);
  return {h,l,hp,lp,dp,cell:h-l,pv:s.pv,i:s.fault==='open'?0:current(s.pv/s.span,s.root)};
 }
 // Integrate the delay and two cascaded poles at 1 ms. Output sampling at 22 Hz.
 function step(s,dt){
  s.carry+=dt*1000;
  const [h,l]=ports(s), target=h-l;
  const a=-Math.expm1(-.001/.055), b=-Math.expm1(-.001/.4);
  while(s.carry>=1-1e-9){
   s.carry--;s.tick++;s.clock=s.tick/1000;
   s.queue.push(target);
   if(s.queue.length>45)s.delayed=s.queue.shift();
   s.cell+=(s.delayed-s.cell)*a;
   s.signal+=(s.cell-s.signal)*b;
   if((s.tick*22)%1000<22){
    s.pv=s.signal;
    const r=read(s);
    s.trace.push([s.clock,r.hp,r.lp,r.h,r.l,r.pv,r.i]);
    if(s.trace.length>660)s.trace.shift();
   }
  }
  return read(s);
 }
 return {specs,flow,init,process,ports,fault,step,read,current,transfer};
})();
if(typeof module!=='undefined')module.exports=Rose;
