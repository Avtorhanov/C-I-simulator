const test=require('node:test'),assert=require('node:assert/strict'),G=require('../core/gas/model');
for(const id of ['atom','advant']){
 test(id+' · динамика, шкала и диагностика',()=>{
  const s=G.init(id),c=s.channels[0],r=()=>G.observe(s).results[0];
  assert.equal(r().current,4);
  c.input=50; G.step(s,id==='atom'?10:5); assert.equal(c.pv,45);
  G.step(s,200);assert.equal(r().current,12);assert.equal(r().alarm,2);
  c.input=100;G.step(s,200);assert.equal(r().current,20);
  c.input=110;G.step(s,200);assert.equal(r().current,s.dual?22:23);
  c.fault='sensor';assert.equal(r().current,1.5);assert(!r().over);
  c.fault='loop';assert.equal(r().current,0);assert(r().over);
  s.paused=true;c.input=0;G.step(s,20);assert.equal(c.pv,110);
 });
}
test('IR + EC · независимые каналы и общий порог',()=>{
 const s=G.init('advant');s.channels[1].input=60;G.step(s,15);
 assert.equal(s.channels[1].pv,54);
 assert.equal(G.observe(s).alarm,2);assert.equal(G.observe(s).results[0].current,4);
 s.channels[0].fault='sensor';assert(G.observe(s).lost);assert.equal(G.observe(s).alarm,2);
});
