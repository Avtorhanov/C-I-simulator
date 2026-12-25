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
 run("syncApart(s,k=>k==='plug');step(8)");
 assert.ok(run('!s.pass&&!s.pull&&s.p<.05'));
 run("syncApart(s,()=>false);step(8)");assert.ok(run('s.p>5.5'));
});
test('ESV · ручной дублёр подаёт воздух без катушки и сердечник не двигает',()=>{
 const run=bench();run("s=initial();syncApart(s,k=>k==='plug');s.manual=1;step(8)");
 assert.ok(run('s.pass&&!s.pull&&s.p>5.5'));
});
test('ESV · вынутый штекер ещё не разборка: клапан с воздухом, снятая коробка, катушка или деталь тракта — разборка',()=>{
 const run=bench();run("s=initial();syncApart(s,k=>['lid','headBolts','plug'].includes(k))");assert.ok(run('s.apart.plug&&!opened(s)'));
 for(const key of ['head','coil','vent','spool','cover']){run("syncApart(s,k=>k==='"+key+"')");assert.ok(run('opened(s)'),key)}
});
test('ESV · разобранный клапан без воздуха и напряжения, после сборки работает',()=>{
 const run=bench();run("s=initial();s.cmd=24;step(8);syncApart(s,k=>k==='orifice');s.manual=1;step(8)");
 assert.ok(run('!s.pass&&s.supply===0&&s.p<.05'));
 run("s.manual=0;syncApart(s,()=>false);step(8)");assert.ok(run('s.pass&&s.p>5.5'));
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
