const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require.resolve('../core/lab/model.js'),'utf8'),CISim=require('../core/sim-core.js');
function bench(){
 const ctx=vm.createContext({CISim,document:{body:{dataset:{initial:'sov'}}}});vm.runInContext(code,ctx);
 return src=>vm.runInContext(src,ctx);
}
test('ESV · вынутый штекер равен обрыву: 24 В на клеммах, A сброшен',()=>{
 const run=bench();run('s=initial();s.cmd=24;step(8)');
 assert.ok(run('s.pass&&s.pull&&s.p>5.5'));
 run("takeApart(s,'plug',true);step(8)");
 assert.ok(run('!s.pass&&!s.pull&&s.p<.05'));
 run("takeApart(s,'plug',false);step(8)");assert.ok(run('s.p>5.5'));
});
test('ESV · ручной дублёр подаёт воздух без катушки и сердечник не двигает',()=>{
 const run=bench();run("s=initial();takeApart(s,'plug',true);s.manual=1;step(8)");
 assert.ok(run('s.pass&&!s.pull&&s.p>5.5'));
});
test('ESV · коробка и катушка снимаются только с вынутым штекером, вставленный штекер собирает их',()=>{
 for(const key of ['head','coil']){
  const run=bench();run("s=initial();takeApart(s,'"+key+"',true)");assert.ok(run('s.apart.plug&&opened(s)'),key);
  run("takeApart(s,'plug',false)");assert.ok(run('!opened(s)'),key);
 }
 const run=bench();run("s=initial();takeApart(s,'unit',true)");assert.ok(run('!s.apart.plug&&opened(s)'));
});
test('ESV · разобранный клапан без воздуха и напряжения, после сборки работает',()=>{
 const run=bench();run("s=initial();s.cmd=24;step(8);takeApart(s,'unit',true);s.manual=1;step(8)");
 assert.ok(run('!s.pass&&s.supply===0&&s.p<.05'));
 run("s.manual=0;takeApart(s,'unit',false);step(8)");assert.ok(run('s.pass&&s.p>5.5'));
});
test('ESV · схема рисуется и в сборке, где состояния разборки нет',()=>{
 const read=f=>fs.readFileSync(require.resolve('../core/lab/'+f),'utf8');
 const ctx=vm.createContext({CISim,document:{body:{dataset:{initial:'sov'}}},el:{}});
 vm.runInContext(['model.js','hmi.js','diagram.js'].map(read).join('\n'),ctx);
 for(const cmd of [0,24]){
  const html=vm.runInContext("s=initial();s.cmd="+cmd+";step(.135);delete s.apart;delete s.pull;drawPneumatic(el,'sov',s,true);el.innerHTML",ctx);
  assert.doesNotMatch(html,/NaN|undefined/);
 }
});
