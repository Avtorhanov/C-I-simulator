/*
 * Rosemount 3051, учебный стенд. СИ внутри расчёта. 00813-0107-4001 WG,
 * с. 31–32, 48, 59, 69, 83, 85, 88, 102. Характеристика у нуля и
 * ограничение выхода по 00809-0100-4001 KB §2.9.2, табл. 2-3.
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
  DL:['Rosemount 3051CD','Закрытый сосуд',40000],
  CFA:['Расход · Annubar','Осредняющая трубка',4000],
  CFC:['Расход · 405C','Стабилизирующая диафрагма',25000],
  CFP:['Расход · 1195','Встроенная диафрагма',16000]
 };
 const flow=k=>k.startsWith('CF');
 // Трёхвентильный блок (две отсечки и уравнительный) есть у всех исполнений, кроме фланцевого 3051L.
 const manifold=k=>k!=='L';
 function transfer(x,root){
  if(!root||x<=.006)return x;
  if(x>=.008)return Math.sqrt(x);
  // Непрерывная интерполяция. Наклон 41,72 (округлён до 42 в РЭ).
  return .006+(x-.006)*(Math.sqrt(.008)-.006)/.002;
 }
 const current=(x,root)=>Math.max(3.9,Math.min(20.8,4+16*transfer(x,root)));
 /* DL: тот же 3051CD на закрытом сосуде. Между отборами T = 2 м, прибор на s.drop ниже нижнего отбора.
  * Нижняя линия всегда полна водой: Pниз = Pгаза + ρgh + ρ₀g·d. Верхняя: сухая — Pгаза, заполненная — Pгаза + ρ₀g·(T + d − потеря).
  * Плотности: s.rho в сосуде, ρ₀ = 998 кг/м³ в линиях. Массой газа и пара пренебрегаем.
  * Обвязка s.opt: dry — HP внизу, верх сухой; wet — HP внизу, верх заполнен; rev — HP вверху, верх заполнен. */
 const T=2,HOOK={dry:{low:0,wet:false},wet:{low:0,wet:true},rev:{low:1,wet:true}};
 const hook=s=>HOOK[s.opt]||HOOK.wet;
 // Высота столба в верхней линии над прибором, м.
 const column=s=>hook(s).wet?Math.max(0,T+s.drop-s.miss):0;
 function tapsAt(s,level){
  const gas=s.base*1000,low=gas+s.rho*g*level+rho*g*s.drop,up=gas+rho*g*column(s);
  return hook(s).low?[up,low]:[low,up];
 }
 // Точки 4 и 20 мА для уровня 0 и T при полных линиях. Считаются по тому, как линии подключены на самом деле.
 function range(s,crossed=s.fault==='swap'){
  const full={...s,miss:0},k=crossed?-1:1;
  return [0,T].map(h=>{const [a,b]=tapsAt(full,h);return k*(a-b)});
 }
 // Доля шкалы. У DL обе точки задаёт настройка прибора, 4 мА может стоять выше 20 мА.
 const share=(s,p=s.pv)=>s.k==='DL'?(p-s.lrv)/(s.urv-s.lrv):p/s.span;
 // Уровень, который по току видит система управления, м.
 const told=s=>T*share(s);
 // Верхняя линия — столб воды, который держат закрытые вентили. Уходит через открытый дренаж своей камеры
 // и через блок, если открыты оба входа и уравнительный: линии становятся сообщающимися сосудами. Скорости учебные.
 function leg(s){
  if(s.k!=='DL'||!hook(s).wet)return;
  const up=(1-hook(s).low)^(s.fault==='swap'?1:0),shut=i=>blocked(s,i),full=T+s.drop;
  let c=full-s.miss,busy=false;
  if(s.vent[up]&&!shut(up)){c=Math.max(0,c-.001*1.2);busy=true}
  else if((s.eq||s.fault==='equal')&&!shut(0)&&!shut(1)){
   const rest=Math.min(full,s.drop+s.rho*s.input/rho);
   c+=(rest-c)*-Math.expm1(-.001*.9);busy=true;
  }else if(s.refill)c=Math.min(full,c+.001*1.2);
  s.miss=full-c;if(s.miss<1e-9||busy)s.refill=false;
 }
 function process(s){
  if(s.k==='DL'){const [hp,lp]=tapsAt(s,s.input);return {hp,lp,dp:hp-lp}}
  const lp=s.base*1000;
  const dp=flow(s.k)?s.span*(s.input/100)**2*(s.gain||1):s.k==='L'?rho*g*s.input:s.input*1000-lp;
  return {hp:lp+dp,lp,dp};
 }
 /* Камеры импульсных линий. Давления избыточные, сброс идёт в атмосферу: receiver = 0.
  * Газ: dP/dt = a(Pотбора − P) + b(Pатм − P), пока открыты соответствующие вентили. a, b — учебные, с⁻¹, не Cv вентиля.
  * Жидкость почти не сжимается: те же доли, но в STIFF раз быстрее. Вытекает она только туда, куда может войти воздух
  * или давит процесс: из отсечённой полости с одним открытым отверстием уходят капли, полость остаётся полной.
  */
 const receiver=0,IN=3,OUT=6,STIFF=20,ATM=101325;
 const sides=['hp','lp'];
 function source(s){
  const {hp,lp}=process(s);
  return s.fault==='swap'?[lp,hp]:[hp,lp];
 }
 function blocked(s,i){return s.fault===sides[i]||s.block[i]}
 function ports(s){
  const feed=source(s);
  if(s.fault==='equal'){
   const p=s.dynamic.some(Boolean)?s.pressure[0]:(feed[0]+feed[1])/2;
   return [p,p];
  }
  return feed.map((p,i)=>s.dynamic[i]||blocked(s,i)?s.pressure[i]:p);
 }
 /* Что стоит в камере процесса и на какую долю высоты она заполнена жидкостью.
  * У 3051L сторона HP — запаянная мембрана фланца; полость с жидкостью появляется с промывочным кольцом. */
 function content(s,i){
  if(s.k==='DL')return hook(s).wet||(i^(s.fault==='swap'?1:0))===hook(s).low?{medium:'liquid',fill:1}:{medium:'gas',fill:0};
  if(s.k==='L')return i?{medium:'gas',fill:0}:s.ring?{medium:'liquid',fill:s.fill}:{medium:'sealed',fill:1};
  return s.wet?{medium:'liquid',fill:1}:{medium:'gas',fill:0};
 }
 // Число открытых отверстий камеры в атмосферу. Пока в отстойнике сухой линии конденсат, газ через него не выходит.
 const outlets=(s,i)=>s.k!=='L'?+s.vent[i]:i?s.vent[1]+(s.drip&&!s.cond):s.ring?s.vent[0]+s.top:0;
 const stiff=(s,i)=>content(s,i).medium==='liquid'&&!(s.ring&&s.fill<1)?STIFF:1;
 // Промывочное кольцо 3051L: воздух входит только через верхний вентиль, при закрытом верхнем остаётся сжатый пузырь.
 function cavity(s){
  if(!s.ring)return;
  const p=Math.max(0,s.pressure[0]),open=!blocked(s,0);
  if(s.top){
   if(open)s.fill=Math.min(1,s.fill+.001/2.5);
   else if(s.vent[0]&&p<500)s.fill=Math.max(0,Math.sqrt(s.fill)-.001/6)**2;
   s.air=(1-s.fill)*(1+p/ATM);
  }else s.fill=1-s.air/(1+p/ATM);
  if(s.air>0)s.dynamic[0]=true;
 }
 // Отстойник в нижней точке сухой линии: конденсат выдавливает газ, без давления он стекает, если воздух может войти сверху.
 function pocket(s){
  if(!s.drip||!s.cond)return;
  const p=Math.max(0,s.pressure[1]),v=.5*Math.sqrt(p/1e5)+(s.vent[1]||!blocked(s,1)?.2:0);
  s.cond=s.cond>.001*v?s.cond-.001*v:0;
 }
 // Фланец HP у 3051L: без кольца или с промывочным кольцом (код F2) и краном на штуцере.
 function ring(s,on){
  if(s.k!=='L')return s;
  const p=ports(s);
  return Object.assign(s,{ring:!!on,top:false,fill:1,air:0,vent:[false,s.vent[1]],block:[false,s.block[1]],dynamic:[false,s.dynamic[1]],pressure:[source(s)[0],p[1]]});
 }
 // Уравнительный вентиль трёхвентильного блока соединяет камеры HP и LP за отсечными вентилями.
 function valve(s,type,i){
  if(type==='equal'){
   if(!manifold(s.k))return;
   s.pressure=ports(s);
   if(s.gas){if(![0,1].includes(i??=0))return;s.e[i]=!s.e[i];s.eq=s.e[0]&&s.e[1]}else s.eq=!s.eq;
   s.dynamic=[true,true];
   return;
  }
  // Дренаж полости между двумя уравнительными, только у газового блока.
  if(type==='mid'){if(!s.gas)return;s.pressure=ports(s);s.mv=!s.mv;s.dynamic=[true,true];return}
  // У 3051L: верхний вентиль кольца и дренаж в нижней точке сухой линии.
  if(type==='top'){if(!s.ring)return;s.pressure=ports(s);s.top=!s.top;s.dynamic[0]=true;return}
  if(type==='drip'){if(s.k!=='L')return;s.pressure=ports(s);s.drip=!s.drip;s.dynamic[1]=true;return}
  if(![0,1].includes(i)||!['vent','block'].includes(type))return;
  if(s.k==='L'&&i===0&&!s.ring)return;
  s.pressure=ports(s);
  s[type][i]=!s[type][i];
  s.dynamic[i]=true;
 }
 // Выбор вентильного блока. gas: два уравнительных с дренажом между ними. Вентили встают в рабочее положение.
 function fit(s,id,gas=false){
  if(!manifold(s.k))return s;
  return Object.assign(s,{mf:id||'',gas,e:[false,false],mv:false,mid:receiver,eq:false,vent:[false,false],block:[false,false],dynamic:[false,false],pressure:source(s)});
 }
 function fault(s,f){
  s.pressure=ports(s);
  if(f==='equal')s.pressure.fill((s.pressure[0]+s.pressure[1])/2);
  s.fault=f;
 }
 function balance(s,feed){
  const equal=s.fault==='equal';
  const rate=i=>blocked(s,i)?0:IN*stiff(s,i);
  const vent=i=>outlets(s,i)*OUT*stiff(s,i);
  // Exact exponential for each 1 ms interval with piecewise constant inputs.
  for(let i=0;i<(equal?1:2);i++){
   const a=rate(i),b=equal?rate(1):0,v=vent(i)+(equal?vent(1):0),sum=a+b+v;
   if(!sum)continue;
   const target=(a*feed[i]+b*feed[1]+v*receiver)/sum;
   const next=s.pressure[i]+(target-s.pressure[i])*-Math.expm1(-.001*sum/(equal?2:1));
   s.pressure[i]=Math.abs(next-target)<.01?target:next;
   if(equal)s.pressure[1]=s.pressure[0];
   else if(!v&&!s.eq&&!(i&&s.drip)&&!(s.gas&&(s.e[i]||s.mv))&&s.pressure[i]===target)s.dynamic[i]=false;
  }
  if(s.gas){
   // Полость между уравнительными: каждый открытый вентиль выравнивает её со своей камерой, дренаж сбрасывает.
   for(const i of [0,1])if(s.e[i]){
    const mean=(s.pressure[i]+s.mid)/2,half=(s.pressure[i]-s.mid)/2*Math.exp(-.001*2*40);
    s.pressure[i]=mean+half;s.mid=mean-half;
   }
   if(s.mv){s.mid+=(receiver-s.mid)*-Math.expm1(-.001*24);if(Math.abs(s.mid-receiver)<.01)s.mid=receiver}
   if(s.eq&&!s.mv&&Math.abs(s.pressure[0]-s.pressure[1])<.005)s.pressure[0]=s.pressure[1]=s.mid;
   return s.pressure[0]-s.pressure[1];
  }
  if(s.eq){
   const mean=(s.pressure[0]+s.pressure[1])/2,half=(s.pressure[0]-s.pressure[1])/2*Math.exp(-.001*2*40);
   s.pressure=Math.abs(half)<.005?[mean,mean]:[mean+half,mean-half];
  }
  return s.pressure[0]-s.pressure[1];
 }
 // Подстройка нуля: показание у истинного нуля должно быть в пределах 3 % ВПИ (00809-0100-4001).
 const URL=62160;
 function trimZero(s){if(Math.abs(s.pv)>.03*URL)return false;s.trim-=s.pv;s.pv=0;return true}
 // Display magnification only. Both faces have a clamped perimeter.
 const bow=(dp,span)=>Math.tanh(2*dp/span);
 const profile=u=>(1-u*u)**2;
 function init(k){
  const span=specs[k][2],input=k==='CD'?120:k==='L'?1.5:k==='DL'?1:50;
  const s={k,span,input,base:100,root:flow(k),fault:'ok',clock:0,tick:0,carry:0,trace:[],queue:[]};
  if(k==='DL'){Object.assign(s,{opt:'wet',rho,drop:3,miss:0,refill:false,head:false});[s.lrv,s.urv]=range(s)}
  const d=process(s).dp;
  return Object.assign(s,{pressure:source(s),vent:[false,false],block:[false,false],eq:false,mf:'',gas:false,e:[false,false],mv:false,mid:receiver,wet:false,ring:false,top:false,fill:1,air:0,drip:false,cond:k==='L'?.6:0,drift:0,trim:0,dynamic:[false,false],pv:d,cell:d,delayed:d,signal:d});
 }
 function read(s){
  const [h,l]=ports(s), {hp,lp,dp}=process(s);
  return {h,l,hp,lp,dp,cell:h-l,pv:s.pv,i:s.fault==='open'?0:current(share(s),s.root)};
 }
 // Integrate the delay and two cascaded poles at 1 ms. Output sampling at 22 Hz.
 function step(s,dt){
  s.carry+=dt*1000;
  let feed=source(s);const [h,l]=ports(s);
  s.pressure=[h,l];
  let target=h-l;
  const a=-Math.expm1(-.001/.055), b=-Math.expm1(-.001/.4);
  while(s.carry>=1-1e-9){
   s.carry--;s.tick++;s.clock=s.tick/1000;
   if(s.k==='DL'){leg(s);feed=source(s);if(!s.dynamic[0]&&!s.dynamic[1]){const q=ports(s);s.pressure=q;target=q[0]-q[1]}}
   if(s.dynamic[0]||s.dynamic[1]){target=balance(s,feed);cavity(s);pocket(s)}
   s.queue.push(target);
   if(s.queue.length>45)s.delayed=s.queue.shift();
   s.cell+=(s.delayed-s.cell)*a;
   s.signal+=(s.cell-s.signal)*b;
   if((s.tick*22)%1000<22){
    s.pv=s.signal+s.drift+s.trim;
    const r=read(s);
    s.trace.push([s.clock,r.hp,r.lp,r.h,r.l,r.pv,r.i]);
    if(s.trace.length>660)s.trace.shift();
   }
  }
  return read(s);
 }
 return {T,URL,rho,g,hook,column,range,share,told,specs,flow,manifold,init,fit,valve,trimZero,receiver,content,outlets,ring,blocked,profile,bow,source,process,ports,fault,step,read,current,transfer};
})();
if(typeof module!=='undefined')module.exports=Rose;
