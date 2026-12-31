const {test}=require('node:test'), A=require('node:assert/strict'), R=require('../core/instruments/model');
const near=(a,b,t=1e-6)=>A.ok(Math.abs(a-b)<t,a+' ≠ '+b);
// У DL шкала не от нуля и столб в линии: свои проверки в dplevel.test.js.
const KINDS=Object.keys(R.specs).filter(k=>k!=='DL');
for(const k of KINDS){
 test(k+' · zero / half / span',()=>{
  let s=R.init(k);
  for(const x of [0,.5,1]){
   s.input=k==='CD'?100+40*x:k==='L'?3*x:100*x;
   const r=R.step(s,10);near(r.i,4+16*x);
   near(r.pv,s.span*(R.flow(k)?x*x:x),.001);
  }
  A.equal(s.trace.length,660);
  R.fault(s,'open');near(R.read(s).i,0);
  R.fault(s,'equal');near(R.step(s,10).i,4);
  R.fault(s,'swap');near(R.step(s,10).i,3.9);
 });
 test(k+' · trapped pressure and recovery',()=>{
  let s=R.init(k);const r=R.read(s);R.fault(s,'hp');s.input*=1.1;
  near(R.step(s,5).i,r.i);R.fault(s,'ok');A.ok(R.step(s,5).i>r.i);
  R.fault(s,'lp');s.base+=3;near(R.read(s).l,r.l);R.fault(s,'ok');near(R.read(s).l,r.l+3000);
 });
}
test('22 samples/s · delay · high clamp · square root knees',()=>{
 const s=R.init('CD');s.input=150;near(R.step(s,.045).pv,20000);
 R.step(s,.955);A.equal(s.trace.length,22);near(R.step(s,4).i,20.8);
 near(R.transfer(.006,true),.006);near(R.transfer(.008,true),Math.sqrt(.008));
 near(R.current(.25,true),12);near(R.current(.25,false),8);
});

for(const k of KINDS){
 test(k+' · vent responds only on connected chamber',()=>{
  const s=R.init(k),initial=R.read(s);
  R.valve(s,'vent',1);
  const mid=R.step(s,.05);
  A.ok(mid.l<initial.l&&mid.l>R.receiver);
  const final=R.step(s,4);
  near(final.h,initial.h);near(final.l,(initial.l+2*R.receiver)/3,.01);
  R.valve(s,'vent',1);near(R.step(s,7).l,initial.l);
  R.valve(s,'vent',0);
  A.equal(s.vent[0],k!=='L');
  near(R.step(s,5).h,k==='L'?initial.h:(initial.h+2*R.receiver)/3,.01);
 });
 if(R.manifold(k))test(k+' · isolate, bleed, reseal, reconnect',()=>{
  const s=R.init(k),h=R.read(s).h;
  R.valve(s,'block',0);s.input=k==='CD'?140:100;near(R.step(s,2).h,h);
  R.valve(s,'vent',0);near(R.step(s,4).h,0);
  R.valve(s,'vent',0);near(R.step(s,2).h,0);
  R.valve(s,'block',0);near(R.step(s,8).h,R.process(s).hp);
 });
}
test('CD · drain to atmosphere, one side reverses the signal, both sides give zero',()=>{
 const s=R.init('CD');
 A.ok(R.bow(R.read(s).cell,s.span)>0);
 R.valve(s,'vent',0);
 near(R.step(s,9).cell,40000-100000,.1);near(R.read(s).i,3.9);
 R.valve(s,'block',0);R.valve(s,'block',1);R.valve(s,'vent',1);near(R.step(s,9).cell,0);near(R.read(s).i,4,1e-3);
 R.fault(s,'equal');near(R.step(s,2).cell,0);
 near(R.bow(0,s.span),0);near(R.bow(-1,s.span),-R.bow(1,s.span));
 near(R.profile(-1),0);near(R.profile(1),0);near(R.profile(0),1);
});
test('CD · plugged side can vent independently of feed',()=>{
 const s=R.init('CD');
 R.fault(s,'hp');R.valve(s,'vent',0);near(R.step(s,3).h,0);
 R.valve(s,'vent',0);s.input=150;near(R.step(s,3).h,0);
 R.fault(s,'ok');near(R.step(s,8).h,150000);
});

for(const k of ['CD','CFA','CFC','CFP'])test(k+' · equalize valve, zero trim under static pressure',()=>{
 const s=R.init(k);s.drift=300;const dp=R.process(s).dp;R.step(s,6);near(s.pv,dp+300);
 A.equal(R.trimZero(s),dp+300<=.03*62160);s.trim=0;
 R.valve(s,'block',1);R.valve(s,'equal');let r=R.step(s,12);
 near(r.h,r.l);near(r.h,r.hp);near(s.pv,300);A(R.trimZero(s));
 R.valve(s,'equal');R.valve(s,'block',1);r=R.step(s,14);near(r.l,r.lp);near(s.pv,dp);
});
test('у 3051L нет вентильного блока',()=>{
 for(const k of ['L']){const s=R.init(k);R.valve(s,'equal');A.equal(s.eq,false)}
});

// ---------- Камеры: порядок процессов
test('Дренаж при открытой отсечке: давление между отбором и атмосферой, среда идёт насквозь',()=>{
 for(const k of ['CD','CFA','CFC','CFP']){
  const s=R.init(k),{hp}=R.process(s);R.valve(s,'vent',0);
  let last=hp;for(let i=0;i<40;i++){const p=R.step(s,.05).h;A.ok(p<=last+1e-6&&p>0);last=p}
  near(last,hp/3,1);
  R.valve(s,'block',0);near(R.step(s,3).h,0);                          // отсечка закрыта: до атмосферного
  R.valve(s,'vent',0);near(R.step(s,3).h,0);                           // дренаж закрыт: сама камера не наполнится
  R.valve(s,'block',0);const mid=R.step(s,.1).h;A.ok(mid>0&&mid<hp);near(R.step(s,8).h,hp); // отсечка открыта: снова давление отбора
 }
});
test('Закрытые вентили держат давление сколько угодно долго',()=>{
 for(const wet of [false,true]){const s=R.init('CFP');s.wet=wet;const h=R.read(s).h;R.valve(s,'block',0);s.input=90;near(R.step(s,60).h,h)}
});
test('Жидкость сбрасывает давление быстрее газа, но отсечённая полость остаётся полной',()=>{
 const time=wet=>{const s=R.init('CFP');s.wet=wet;R.valve(s,'block',0);R.valve(s,'vent',0);const p=R.read(s).h;let t=0;while(R.step(s,.001).h>.05*p)t++;return [t,R.content(s,0)]};
 const [gas,g]=time(false),[water,w]=time(true);
 A.ok(water<gas/10,water+' '+gas);A.deepEqual(g,{medium:'gas',fill:0});A.deepEqual(w,{medium:'liquid',fill:1});
});
test('Уравнительный: сумма давлений равных камер сохраняется, при открытых входах давление между HP и LP',()=>{
 const s=R.init('CD');R.valve(s,'block',0);R.valve(s,'block',1);const a=R.read(s);R.valve(s,'equal');let r=R.step(s,.01);near(r.h+r.l,a.h+a.l,1e-3);r=R.step(s,2);near(r.h,110000,.01);near(r.l,110000,.01);
 R.valve(s,'vent',1);r=R.step(s,8);near(r.h,0);near(r.l,0);            // один дренаж сбрасывает обе камеры
 const q=R.init('CD');R.valve(q,'equal');r=R.step(q,5);A.ok(r.h>=r.l&&r.h<120000&&r.l>100000);
});
test('3051L · без кольца HP сбросить нельзя, кран отбора и дренажи работают на LP',()=>{
 const s=R.init('L'),h=R.read(s).h;
 for(const t of ['vent','block'])R.valve(s,t,0);R.valve(s,'top');A.ok(!s.vent[0]&&!s.block[0]&&!s.top);
 A.equal(R.content(s,0).medium,'sealed');A.equal(R.content(s,1).medium,'gas');
 R.valve(s,'block',1);near(R.step(s,3).l,100000);R.valve(s,'vent',1);near(R.step(s,4).l,0);near(R.read(s).h,h);
 R.valve(s,'vent',1);R.valve(s,'block',1);near(R.step(s,8).l,100000);
});
test('3051L · отстойник: сначала конденсат, потом газ',()=>{
 const s=R.init('L');R.valve(s,'drip');let r=R.step(s,.3);near(r.l,100000);A.ok(s.cond>0&&s.cond<.6);
 r=R.step(s,6);A.equal(s.cond,0);near(r.l,100000/3,.1);
 R.valve(s,'drip');near(R.step(s,8).l,100000);
 // Без давления и без входа воздуха конденсат стоит, с открытым дренажом фланца стекает.
 const q=R.init('L');R.valve(q,'block',1);R.valve(q,'vent',1);R.step(q,4);R.valve(q,'vent',1);R.valve(q,'drip');R.step(q,5);near(q.cond,.6);
 R.valve(q,'vent',1);R.step(q,5);A.equal(q.cond,0);
});
test('3051L · промывочное кольцо: полость пустеет, только если воздух входит сверху',()=>{
 const make=()=>{const s=R.ring(R.init('L'),true);R.valve(s,'block',0);return s},hp=R.process(R.init('L')).hp;
 let s=make();R.valve(s,'vent',0);near(R.step(s,3).h,0);A.equal(s.fill,1);          // низ открыт, верх закрыт: полная без давления
 R.valve(s,'top');R.step(s,2);A.ok(s.fill>0&&s.fill<1);R.step(s,6);A.equal(s.fill,0);  // открыли верх: слилась
 // Закрыли оба, открыли кран: остаётся сжатый пузырь p₀V₀ = pV.
 R.valve(s,'vent',0);R.valve(s,'top');R.valve(s,'block',0);let r=R.step(s,8);near(r.h,hp,.1);near((1-s.fill)*(1+r.h/101325),1,1e-6);A.ok(s.fill>.5&&s.fill<.6);
 R.valve(s,'top');R.step(s,4);A.equal(s.fill,1);R.valve(s,'top');near(R.step(s,4).h,hp);A.equal(s.fill,1); // воздух выпущен
 s=R.ring(R.init('L'),true);R.valve(s,'vent',0);R.valve(s,'top');near(R.step(s,4).h,hp/5,.1);A.equal(s.fill,1);  // насквозь через оба порта
});
test('Пределы и повторяемость: давление камеры не выходит за отбор и атмосферу',()=>{
 const run=()=>{const s=R.ring(R.init('L'),true),out=[];let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,all=[['vent',0],['vent',1],['block',0],['block',1],['top'],['drip']];
  for(let i=0;i<200;i++){R.valve(s,...all[Math.floor(rnd()*6)]);const r=R.step(s,.137);A.ok(r.h>=-1e-6&&r.h<=r.hp+1e-6&&r.l>=-1e-6&&r.l<=r.lp+1e-6);A.ok(s.fill>=0&&s.fill<=1&&s.cond>=0&&s.cond<=.6);out.push(r.h,r.l,s.fill)}return out};
 A.deepEqual(run(),run());
});
