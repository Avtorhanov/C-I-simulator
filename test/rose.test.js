const {test}=require('node:test'), A=require('node:assert/strict'), R=require('../core/instruments/model');
const near=(a,b,t=1e-6)=>A.ok(Math.abs(a-b)<t,a+' ≠ '+b);
for(const k of Object.keys(R.specs)){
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

for(const k of Object.keys(R.specs)){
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
 if(R.flow(k))test(k+' · isolate, bleed, reseal, reconnect',()=>{
  const s=R.init(k),h=R.read(s).h;
  R.valve(s,'block',0);s.input=100;near(R.step(s,2).h,h);
  R.valve(s,'vent',0);near(R.step(s,4).h,90000);
  R.valve(s,'vent',0);near(R.step(s,2).h,90000);
  R.valve(s,'block',0);near(R.step(s,8).h,R.process(s).hp);
 });
}
test('CD · drain into receiver, both sides equal, opposite deflections',()=>{
 const s=R.init('CD');
 A.ok(R.bow(R.read(s).cell,s.span)>0);
 R.valve(s,'vent',0);
 near(R.step(s,9).cell,0);near(R.read(s).i,4);
 s.input=110;A.ok(R.step(s,2).cell<0);
 R.fault(s,'equal');near(R.step(s,2).cell,0);
 near(R.bow(0,s.span),0);near(R.bow(-1,s.span),-R.bow(1,s.span));
 near(R.profile(-1),0);near(R.profile(1),0);near(R.profile(0),1);
});
test('CD · plugged side can vent independently of feed',()=>{
 const s=R.init('CD');
 R.fault(s,'hp');R.valve(s,'vent',0);near(R.step(s,3).h,90000);
 R.valve(s,'vent',0);s.input=150;near(R.step(s,3).h,90000);
 R.fault(s,'ok');near(R.step(s,8).h,150000);
});

for(const k of ['CFA','CFC','CFP'])test(k+' · equalize valve, zero trim under static pressure',()=>{
 const s=R.init(k);s.drift=300;const dp=R.process(s).dp;R.step(s,6);near(s.pv,dp+300);
 A.equal(R.trimZero(s),dp+300<=.03*62160);s.trim=0;
 R.valve(s,'block',1);R.valve(s,'equal');let r=R.step(s,12);
 near(r.h,r.l);near(r.h,r.hp);near(s.pv,300);A(R.trimZero(s));
 R.valve(s,'equal');R.valve(s,'block',1);r=R.step(s,14);near(r.l,r.lp);near(s.pv,dp);
});
test('equalize valve exists only on the flowmeter manifold',()=>{
 for(const k of ['CD','L']){const s=R.init(k);R.valve(s,'equal');A.equal(s.eq,false)}
});
