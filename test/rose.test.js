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
