/*
   C&I 0.11.0. Standalone training rig. Geometry based on supplied nameplates and
   MachineKit in 0.9.0. AVB-1100 catalogue Ø.092 m H.097 m. Estimated teaching
   envelopes (m) FR body .076, cup .060, ESV coil .044, ASD case .200 x .124.
   Inputs bar(g), seconds, litres, normal litres/s. Ideal isothermal gas
   dP/dt=(Patm*(Qin-Qout)-Pabs*dV/dt)/V. Effective conductances are exercise values.
   Spring actuator p = 1 + 3x + 0.55 dx/dt; x is normalized stroke.
   FR diaphragm sign = sign(kx - Pg A); AVB drive = SIG - OUT.
   Valve travel governed by lag with hard stops. Relative area is geometric,
   not a claimed Kv. Source links in UI. All parameters local to this tab.
*/
const $=id=>document.getElementById(id),cl=(v,l=0,h=1)=>Math.min(h,Math.max(l,v)),num=(v,d=1)=>v.toFixed(d).replace('.',','),put=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v},press=(b,v)=>b.setAttribute('aria-pressed',String(!!v));
const meta={
 plug:['Седельный клапан','2135-LV-301','Ход штока','мм',0,30,.5,15,'Заедание штока'],
 disc:['Дисковый затвор','2146-XZV-708','Поворот','°',0,90,1,45,'Заклинивание диска'],
 ball:['Шаровой кран','31-XZV-700','Поворот','°',0,90,1,45,'Заклинивание шара'],
 fr:['Фильтр-редуктор','FR21 / FR31','Уставка','бар',0,8,.1,4.5,'Засор фильтра'],
 booster:['Усилитель расхода','AVB-2113-N','Сигнал SIG','бар',0,6,.1,3,'Засор выхлопа'],
 sov:['Соленоид 3/2 НЗ','ESV-31C-D24K-FH50','Катушка','В',0,24,24,0,'Обрыв катушки'],
 asd:['Позиционер','ASD-5000','Петля','мА',4,20,.1,4,'Нет воздуха']};
const codes={'komoto-lv':'plug','komoto-xzv':'disc',ball:'ball',fr:'fr',booster:'booster',sov:'sov',asd:'asd',ts800:'asd',samson:'asd',maxonic:'asd'};
const firstDevice=document.body.dataset.initial||location.hash.slice(1);
let id=codes[firstDevice]||'fr',valve=['plug','disc','ball'].includes(id),m=meta[id],s;
// dev — конкретный позиционер. Физика стенда у всех общая (id 'asd'), панель своя.
const dev=id==='asd'?firstDevice:id,engine=()=>dev!=='asd'&&globalThis.Positioners?.active||null;
if(id==='asd'&&dev!=='asd'){m=[...m];m[1]=({ts800:'TS800',samson:'SAMSON 3730-3',maxonic:'Maxonic'})[dev]}
function initial(){
 return {viewID:id,t:0,cmd:m[7],p:0,x:valve?m[7]/m[5]:0,q:0,rel:0,frType:21,sup:id==='fr'?8:id==='asd'?5:6,load:0,bypass:.35,manual:0,pull:false,apart:{plug:false,head:false,coil:false,unit:false},airOff:false,renewed:false,job:null,slow:false,paused:false,fault:'ok',sim:{cfg:{supply:{p:m[7]}}},hist:[],o:{},target:0,err:0,qBy:0};
}
// Соленоид по частям: шаги разборки (план в core/komoto/view3d.js) говорят, где цепь или воздушный тракт разомкнуты. off(id) — шаг снят.
function syncApart(s,off){
 s.apart={plug:off('plug'),head:off('head'),coil:off('coil'),unit:['vent','tube','core','orifice','spool','cover'].some(off)};
}
const opened=s=>s.apart.head||s.apart.coil||s.apart.unit;
// Замена катушки: [текст, сделано ли, действие]. off — снятые шаги разборки, dm — сама разборка (take, put, all). Порядок учебный: в РЭ его нет.
const out=(id,after)=>(s,off)=>after&&s.renewed||off.includes(id),back=(...ids)=>(s,off)=>!ids.some(k=>off.includes(k));
const SWAP=[
 ['Катушка не срабатывает при 24 В. Снимите напряжение и проверьте, что его нет.',s=>s.cmd===0||s.renewed,s=>{s.cmd=0}],
 ['Перекройте воздух на P и сбросьте давление.',s=>s.airOff||s.renewed,s=>{s.airOff=true}],
 ['Отверните крышку клеммной коробки, отсоедините кабель и отверните болты коробки.',out('headBolts',true),(s,dm)=>dm.take('headBolts')],
 ['Приподнимите коробку и разъедините штекер катушки.',out('plug',true),(s,dm)=>dm.take('plug')],
 ['Отверните выпускную гайку и крышку катушки, выдвиньте кожух.',out('jacket',true),(s,dm)=>dm.take('jacket')],
 ['Заправьте выводы в коробку и снимите неисправную катушку.',out('coil',true),(s,dm)=>dm.take('coil')],
 ['Наденьте новую катушку на трубку сердечника и выведите штекер наружу.',(s,off)=>s.renewed&&back('coil','lead')(s,off),(s,dm)=>fitNewCoil(s)?dm.put('lead'):dm.take('coil')],
 ['Верните кожух, крышку катушки и выпускную гайку.',back('jacket','cap','nut'),(s,dm)=>dm.put('nut')],
 ['Соедините штекер, закрепите коробку, подключите кабель и закройте крышку.',(s,off)=>!off.length,(s,dm)=>dm.all()],
 ['Подайте воздух на P.',s=>!s.airOff,s=>{s.airOff=false}],
 ['Подайте 24 В и проверьте: P → A, давление на выходе растёт.',s=>s.pass&&s.pull&&s.p>5,s=>{s.manual=0;s.cmd=24}]
];
// Начало: обрыв обмотки под напряжением. swapStep — первый невыполненный шаг, пройденные назад не возвращаются.
function startSwap(s){Object.assign(s,{fault:'fail',cmd:24,manual:0,airOff:false,renewed:false,job:0})}
function swapStep(s,off){while(s.job<SWAP.length&&SWAP[s.job][1](s,off))s.job++;return s.job}
// Новую ставят только на место снятой: возврат старой катушки обрыв не устраняет.
function fitNewCoil(s){if(!s.apart.coil)return s.renewed;s.fault='ok';return s.renewed=true}
function solve(s,dt){
 const k=s.cmd,p=s.p,x=s.x,F=CISim.orifice,atm=CISim.PATM,fail=s.fault==='fail',sup=fail&&id==='asd'||id==='sov'&&(opened(s)||s.airOff)?0:s.sup;
 let q=0,b=0,v=1,dv=0,net=0,delta=0,pass=false;
 if(valve){
  if(!fail)s.x=k/m[5]+(x-k/m[5])*Math.exp(-dt/.29);
  if(Math.abs(s.x-k/m[5])<.0002&&!fail)s.x=k/m[5];
  s.rel=id==='plug'?cl(30*s.x*4/54):id==='disc'?1-Math.cos(s.x*Math.PI/2):cl(1-Math.sin((1-s.x)*Math.PI/4)*128/76);
 }else if(id==='fr'){
  delta=k-p;
  const K=(s.frType===21?.7:1.15)*(fail?.012:1);
  q=delta>=0?K*cl(delta/.38)*F(sup,p):-.52*cl(-delta/.32)*F(p,0);
  net=q-s.load*.18*F(p,0);s.sim.cfg.supply.p=k;
 }else if(id==='booster'){
  delta=k-p;
  q=delta>.05?2.2*cl((delta-.05)/.15)*F(sup,p):delta<-.05&&!fail?-2.6*cl((-delta-.05)/.15)*F(p,0):0;
  b=.6*s.bypass*F(k,p);net=q+b;v=3;
 }else if(id==='sov'){
  s.pull=k===24&&!fail&&!s.apart.plug&&!opened(s);pass=!opened(s)&&(s.pull||s.manual>.5);
  q=(pass?.42*F(sup,p):-.55*F(p,0));net=q;v=.65;
 }else{
  const P=engine();
  let sp=P?P.target(k):controllerTarget(k);
  const c=P?P.ctl():{db:config.DEADZON/100,gain:config['P-GAIN']*.16,ki:config['I-GAIN'],d1:config['D1-GAIN']*1.6/15,d2:config['D2-GAIN']*1.6/15};
  s.target=sp;delta=sp-x;
  const rate=cl((p-1-3*x)/.55,-1.7,1.7);
  s.integral=cl((s.integral||0)+delta*dt,-.1,.1);
  if(Math.abs(delta)<c.db||sp===0||sp===1)s.integral=0;
  const gain=c.gain,der=delta>0?c.d1:c.d2;
  const u=sup===0?-1:sp<=0?-1:sp>=1?1:Math.abs(delta)<c.db?0:cl(gain*delta+c.ki*s.integral-der*rate,-1,1);
  q=u>0?u*.58*F(sup,p):u*.62*F(p,0);
  s.x=cl(x+rate*dt);v=.38+.55*x;dv=dt?.55*(s.x-x)/dt:0;net=q;
 }
 s.t+=dt;s.err=delta;s.q=q;s.qBy=b;s.pass=pass;s.supply=sup;
 s.p=cl(p+dt*(atm*net-(p+atm)*dv)/v,0,Math.max(sup,p));
 if(!valve&&id!=='asd')s.x=s.p/8;
 const r=s.o;
 Object.assign(r,{qB:id==='booster'?q:0,qRelay:id==='asd'?q:0,pSig:k,pAct:s.p,pSup:id==='fr'?s.p:sup,pPos:s.p,frFlow:q,qBy:b,q2:id==='sov'?Math.max(q,0):b,ex2:id==='sov'?Math.max(-q,0):0,sovP:{pass},sensors:[]});
}
function value(){return valve?s.x*m[5]:id==='asd'?s.x*100:s.p}
function step(dt){while(dt>1e-8){const h=Math.min(.001,dt);solve(s,h);dt-=h}}
