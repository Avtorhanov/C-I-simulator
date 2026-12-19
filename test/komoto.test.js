const test=require('node:test');
const assert=require('node:assert/strict');
const {initial,observe,step}=require('../core/komoto/model.js');
function run(s,n=500){for(let i=0;i<n;i++)step(s,.01);return observe(s)}
test('LV • ход по шкале и равновесие',()=>{
  const s=initial(false);
  for(const [ma,mm,p] of [[4,0,.4],[8,7.5,.8],[12,15,1.2],[16,22.5,1.6],[20,30,2]]){
    s.input=ma;
    assert.ok(Math.abs(run(s).value-mm)<.001);assert.ok(Math.abs(s.p-p)<.0001);
  }
  assert.equal(s.history.length,250);
});
test('LV • разрыв петли и потеря воздуха при 20 мА',()=>{
  for(const fault of ['loop','air']){
    const s=initial(false);s.input=20;run(s);s.fault=fault;
    assert.equal(run(s).value,0);assert.ok(s.p<.001);
  }
});
test('XZV • механические упоры и независимый контакт ZSO',()=>{
  const s=initial(true);assert.ok(observe(s).shut);s.input=1;
  const mid=run(s,55);assert.ok(!mid.open&&!mid.shut&&mid.value>0&&mid.value<90);
  assert.ok(run(s).open);s.fault='limit';
  assert.equal(run(s).open,false);assert.equal(observe(s).value,90);
  s.input=0;assert.equal(run(s).value,0);assert.ok(observe(s).shut);
});
test('XZV • пружина при потере воздуха и сбросе SOV',()=>{
  for(const fault of ['sov','air']){
    const s=initial(true);s.input=1;run(s);s.fault=fault;assert.ok(run(s).shut);
  }
});
test('Оба привода • заклинивание, пауза, восстановление и лимит 30 с',()=>{
  for(const rot of [false,true]){
    const s=initial(rot);const x=s.x;s.fault='jam';s.input=rot?1:20;run(s);
    assert.equal(s.x,x);assert.ok(s.p>1.9);s.paused=true;const snapshot=structuredClone(s);
    run(s);assert.deepEqual(s,snapshot);s.paused=false;s.fault='ok';run(s,3200);
    assert.equal(s.x,1);assert.equal(s.history.length,300);
  }
});
