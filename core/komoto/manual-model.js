/* Регулирующий седельный клапан с ручным дублёром: ФР → позиционер → мембранный привод → плунжер.
   Состояние детерминированное, шаг 1 мс, без DOM. Давления — бар (изб.), расходы — нормальные л/с, объёмы — л.
   Учебные допущения (не паспортные данные):
   • пружина и трение подобраны под правило стенда: при питании ниже 4,5 бар клапан не проходит дальше 70 %;
   • коренной вентиль КИП до ФР: air 0…1, закрыт — питания нет, остаток уходит через сброс ФР;
   • штурвал один, его положение wheel — в тех же долях хода, что и у клапана: 1 — открыт (рабочее положение), 0 — закрыт.
     Обойма не пускает шток выше wheel, ниже этого упора клапаном управляет сигнал 4–20 мА;
   • позиционер без воздуха или тока клапан не ведёт. Тогда штурвал, который идёт вверх, подхватывает шток и открывает клапан
     против пружины. Управление вернулось — обойма отпускает шток;
   • bare — с прибора что-то снято («Разобрать»): позиционер шток не ведёт, штурвал подхватывает его так же, как без воздуха;
   • блок концевых выключателей BY-2M11 стоит на кривошипе с тягой от штока: 30 мм хода — 90° вала, кулачки 3° и 87°, как на 10-XZV-103. */
(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory(require('../sim-core.js'));
 else root.ManualValve=factory(root.CISim);
})(typeof self!=='undefined'?self:this,function(C){
'use strict';
const NET=8,NEED=4.5,KNEE=.7,LOOP_MIN=3.6,AIR_MIN=1.4,WHEEL_STEP=.25,WHEEL_RATE=.25,DAMP=.3;
const cl=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
const FAULTS={
 ok:{n:'Исправно'},
 air:{n:'Нет воздуха в сети',sym:'Манометры ФР и позиционера на нуле, пружина закрыла клапан.',chk:['Вентиль и давление в сети КИП до ФР','Забит ли фильтр ФР, есть ли конденсат'],note:'Открыть клапан можно только штурвалом.'},
 loop:{n:'Обрыв петли 4–20 мА',sym:'Экран позиционера погас, выход сброшен, клапан закрыт. Давление питания в норме.',chk:['Ток в петле миллиамперметром','Клеммы IN+ и IN−, кабельный ввод'],note:'Позиционер питается от петли, поэтому без тока не работает и меню.'},
 jam:{n:'Заедание штока',sym:'Давление в приводе меняется, а ход стоит на месте.',chk:['Сальник: не перетянут ли','Следы задиров на штоке','Не упёрт ли шток в штурвал'],note:'На стенде штурвал заевший шток не двигает.'},
 leak:{n:'Негерметична мембрана',sym:'Воздух постоянно выходит через дыхательную пробку привода, клапан не держит положение.',chk:['Дыхательная пробка: дует ли из неё','Обмыливание разъёма привода и трубок'],note:'Мембрану меняют по инструкции изготовителя привода.'},
 bkvC:{n:'БКВ: сбит кулачок «Закрыто»',sym:'Сигнал «Закрыто» приходит, когда клапан ещё приоткрыт.',chk:['Ход по шкале, на котором появляется сигнал','Под крышкой БКВ: положение красного кулачка'],note:'Снимите крышку и верните кулачок ползунком: на стенде допуск 3–12°.'},
 bkvO:{n:'БКВ: сбит кулачок «Открыто»',sym:'Сигнал «Открыто» приходит раньше полного хода.',chk:['Ход по шкале, на котором появляется сигнал','Под крышкой БКВ: положение жёлтого кулачка'],note:'Снимите крышку и верните кулачок ползунком: на стенде допуск 78–87°.'},
 bkvWire:{n:'БКВ: обрыв провода «Закрыто»',sym:'Клапан закрыт, рычаг нажат, а пара 2–3 не замыкается.',chk:['Прозвонка пары 2–3 при закрытом клапане','Провод от выключателя к клемме 3'],note:'Пара 1–2 при этом переключается: выключатель исправен.'},
 bkvSw:{n:'БКВ: неисправен выключатель «Открыто»',sym:'Клапан открыт, кулачок нажал рычаг, а пары 4–5 и 5–6 не переключились.',chk:['Прозвонка пар 4–5 и 5–6 при открытом клапане','Ход рычага верхнего выключателя'],note:'Кулачок исправен, регулировка не поможет.'},
 bkvDisc:{n:'БКВ: индикатор не сел на вал',sym:'Сигналы верные, а индикатор стоит на месте.',chk:['Сравнить индикатор со шкалой хода и сигналами','Посадка диска на вал'],note:'Верить шкале хода на бугеле.'},
 bkvLink:{n:'БКВ: вал не связан с кривошипом',sym:'Клапан ходит, а вал БКВ и индикатор стоят, сигналов нет.',chk:['Винт кривошипа на валу БКВ','Тяга и пальцы кривошипа'],note:'Кривошип при этом качается вместе со штоком.'}};
// Давление, при котором пружина уравновешена на ходе x. Закрыт — 1,0 бар, 70 % — 4,41, 100 % — 4,44.
const spring=x=>x<=KNEE?1+3.41*x/KNEE:4.41+.03*(x-KNEE)/(1-KNEE);
const linear={target:mA=>{const w=cl((mA-4)/16);return w<=.003?0:w},ctl:()=>({db:.003,gain:8,ki:.5,d1:1.6,d2:1.6})};
function initial(){
 return {kind:'manual',t:0,input:12,set:5,air:1,wheel:1,wheelTo:1,wheelDir:-1,lift:false,bare:false,fault:'ok',pSup:5,p:spring(.5),x:.5,v:0,integral:0,task:-1,
  posit:linear,cover:0,bkvLid:0,box:{...CAMS,off:false},paused:false,slow:false,history:[],out:{qFr:0,qRelief:0,qPos:0,qLeak:0,target:.5},peak:0,alone:0};
}
const limits=s=>({lo:s.lift?s.wheel:0,hi:s.wheel});
// Вал БКВ: кривошип радиусом 15·√2 мм стоит горизонтально на половине хода. Отсюда же угол берёт 3D.
const SHUT=3,OPEN=87,shaft=x=>45+Math.asin((cl(x)-.5)*Math.SQRT2)*180/Math.PI;
const switches=x=>{const theta=shaft(x);return {theta,shut:theta<=SHUT,open:theta>=OPEN}};
// Блок в комплексе: 1–2 и 4–5 НЗ, 2–3 и 5–6 НО. Кулачки настраивают под снятой крышкой, питание цепей тогда снято и сигнала в систему нет.
const CAMS={camC:SHUT,camO:OPEN},BAD={bkvC:['camC',28],bkvO:['camO',62]},STUCK=40;
const inBand=b=>b.camC>=3&&b.camC<=12&&b.camO>=78&&b.camO<=87;
function box(s){
 const b=s.box,shaft=s.fault==='bkvLink'?STUCK:switches(s.x).theta,disc=s.fault==='bkvDisc'?STUCK:shaft,c=shaft<=b.camC,o=shaft>=b.camO&&s.fault!=='bkvSw',on=!b.off;
 return {shaft,disc,camC:b.camC,camO:b.camO,off:b.off,power:s.bkvLid<=.01,pairs:[['1–2',on&&!c],['2–3',on&&c&&s.fault!=='bkvWire'],['4–5',on&&!o],['5–6',on&&o]]};
}
function fault(s,key){s.fault=key;Object.assign(s.box,CAMS);if(BAD[key])s.box[BAD[key][0]]=BAD[key][1]}
// Кулачок вернули в допуск — отказ снят.
function tune(s,key,v){
 if(s.bkvLid<.5)return 'Сначала снимите крышку БКВ.';
 s.box[key]=v;if(BAD[s.fault]&&inBand(s.box))s.fault='ok';return '';
}
const current=s=>s.fault==='loop'?0:s.input;
function solve(s,dt){
 const F=C.orifice,A=C.PATM,shutOff=s.air<.15,net=s.fault==='air'||shutOff?0:NET,o=s.out;
 // ФР: пружина винта против давления под мембраной. Винт вывернут — редуктор закрыт и стравливает.
 const e=s.set-s.pSup;
 const qFr=e>0?1.6*cl(s.air/.6)*cl(e/.12)*F(net,s.pSup):0,qRelief=e<0?.52*cl(-e/.25)*F(s.pSup,0):0;
 const back=net<s.pSup?.25*F(s.pSup,net):0;
 // Позиционер
 const mA=current(s),alive=mA>=LOOP_MIN&&s.pSup>AIR_MIN*.5,sp=alive?s.posit.target(mA):0,k=s.posit.ctl(),err=sp-s.x;
 s.integral=Math.abs(err)<k.db||sp<=0||sp>=1?0:cl(s.integral+err*dt,-.1,.1);
 const u=!alive||sp<=0?-1:sp>=1?1:Math.abs(err)<k.db?0:cl(k.gain*err+k.ki*s.integral-(err>0?k.d1:k.d2)*s.v,-1,1);
 const qPos=u>0?u*.58*F(s.pSup,s.p):u*.62*F(s.p,0),qLeak=s.fault==='leak'?.16*F(s.p,0):0;
 // Штурвал крутится с конечной скоростью и сам двигает шток.
 const w=cl(s.wheelTo-s.wheel,-WHEEL_RATE*dt,WHEEL_RATE*dt);
 if(alive&&!s.bare||s.wheel+w<=0)s.lift=false;else if(w>0)s.lift=true;
 if(!(s.fault==='jam'&&(s.wheel+w<s.x&&w<0||s.lift&&s.wheel+w>s.x)))s.wheel+=w;else s.wheelTo=s.wheel;
 const x0=s.x;
 if(s.fault!=='jam'){
  s.x=cl(s.x+cl((s.p-spring(s.x))/DAMP,-1.2,1.2)*dt,0,1);
  s.x=Math.min(s.x,s.wheel);
  // Подхваченный шток идёт вверх не быстрее самого штурвала.
  if(s.lift&&s.x<s.wheel)s.x=Math.min(s.wheel,Math.max(s.x,x0)+WHEEL_RATE*dt);
 }
 s.v=dt?(s.x-x0)/dt:0;
 const V=.38+.55*s.x,dV=.55*(s.x-x0);
 s.pSup=cl(s.pSup+dt*A*(qFr-qRelief-back-Math.max(0,qPos))/.7,0,NET);
 s.p=cl(s.p+(dt*A*(qPos-qLeak)-(s.p+A)*dV)/V,0,NET);
 s.t+=dt;Object.assign(o,{qFr,qRelief:qRelief+back,qPos,qLeak,target:sp,err,alive});
}
function step(s,dt){
 if(s.paused)return;
 for(let n=Math.round(dt*1000);n-->0;)solve(s,.001);
 if(s.t-(s.history.at(-1)?.[0]??-1)>=.12){s.history.push([s.t,s.out.target,s.x,s.p]);if(s.history.length>250)s.history.shift()}
 if(s.task>=0){const g=GOALS[s.task];if(g){if(g.ok(s))s.alone+=dt;else s.alone=0;if(s.alone>.4){s.task++;s.alone=0}}}
}
// Один поворот — деление 25 %. Идёт в одну сторону до упора, следующий — обратно.
function turn(s){
 if(s.wheelTo<.001)s.wheelDir=1;else if(s.wheelTo>.999)s.wheelDir=-1;
 const k=s.wheelTo/WHEEL_STEP;
 return s.wheelTo=cl((s.wheelDir<0?Math.ceil(k-1.001):Math.floor(k+1.001))*WHEEL_STEP);
}
const observe=s=>{
 const {lo,hi}=limits(s),x=s.x,b=box(s);
 const held=s.lift&&x>.005&&x>=lo-.002?'lift':s.wheel<.995&&x>=hi-.002&&s.out.target>hi+.002?'stop':'';
 return {fraction:x,value:x*100,open:x>.995,shut:x<.005,supply:s.pSup,target:s.out.target,lo,hi,held,bkv:{theta:b.shaft,shut:b.pairs[1][1],open:b.pairs[3][1]},box:b,
  closed:s.air<.15,weak:s.out.target>KNEE&&s.set<NEED-.049&&!held,o:s.out};
};
const GOALS=[
 {text:'Поверните винт ФР ползунком внизу до 4 бар и подайте 20 мА. Клапан остановится около 60 %.',ok:s=>s.set<=4.05&&s.set>=3.9&&s.input>=19.9&&s.x>.55&&s.x<.7&&Math.abs(s.v)<.01},
 {text:'Поднимите давление до 4,5 бар или выше. Клапан откроется полностью.',ok:s=>s.set>=4.5&&s.x>.99},
 {text:'Прикройте клапан штурвалом: коснитесь его дважды. Дублёр встанет на 75 %, выше клапан не пойдёт.',ok:s=>s.wheel<=.75&&s.input>=19.9&&s.x<.76&&s.x>.2},
 {text:'Доведите штурвал двойными касаниями до 0 % и обратно до 100 %, затем подайте 4 мА. Клапан закроется.',ok:s=>s.wheel>.99&&s.input<=4.05&&s.x<.005},
 {text:'Откройте клапан без воздуха: выверните винт ФР до 0, доведите штурвал до 0 % и начните открывать.',ok:s=>s.set<=.05&&s.p<.6&&s.lift&&s.x>=.24}];
return {initial,step,observe,turn,spring,limits,switches,fault,tune,CAMS,current,linear,FAULTS,GOALS,NET,NEED,KNEE,LOOP_MIN,AIR_MIN,WHEEL_STEP};
});
