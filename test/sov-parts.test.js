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
// Разборка без 3D: порядок шагов — core/dismantle.js, план повторяет зависимости из core/komoto/view3d.js.
const {order}=require('../core/dismantle.js');
function swapBench(){
 const src=fs.readFileSync(require.resolve('../core/komoto/view3d.js'),'utf8'),plan=src.slice(src.indexOf("{id:'sov',source"));
 const steps=[...plan.slice(0,plan.indexOf("{id:'ret'")).matchAll(/\{id:'(\w+)',name:[^\n]*/g)].map(m=>({id:m[1],needs:[...(m[0].match(/needs:\[([^\]]*)\]/)?.[1]||'').matchAll(/'(\w+)'/g)].map(x=>x[1])}));
 const ord=order(steps),ctx=vm.createContext({CISim,document:{body:{dataset:{initial:'sov'}}},dm:{
  take:k=>{for(const i of ord.toTake(k))ord.take(i)},put:k=>{for(const i of ord.toPut(k))ord.put(i)},all:()=>{for(const i of [...ord.off].reverse())ord.put(i)}}});
 vm.runInContext(code,ctx);
 const run=x=>{ctx.off=[...ord.off];vm.runInContext('if(globalThis.ready)syncApart(s,k=>off.includes(k))',ctx);return vm.runInContext(x,ctx)};
 run('s=initial();globalThis.ready=true');return {run,off:ord.off};
}
test('ESV · замена катушки проходит по шагам и устраняет обрыв',()=>{
 const {run,off}=swapBench();run('startSwap(s);step(3)');
 assert.ok(run('!s.pass&&s.cmd===24&&swapStep(s,off)===0'),'24 В есть, клапан не переключается');
 for(let i=0;i<11;i++){
  assert.equal(run('swapStep(s,off)'),i);
  if(i===6)assert.ok(run("s.apart.coil&&s.supply===0&&s.cmd===0&&s.fault==='fail'"));
  run('SWAP[s.job][2](s,dm)');run('step(8)');
 }
 assert.equal(run('swapStep(s,off)'),11);assert.equal(off.length,0);
 assert.ok(run("s.fault==='ok'&&s.pass&&s.p>5.5"));
});
test('ESV · возврат старой катушки обрыв не устраняет, новую без снятия не поставить',()=>{
 const {run}=swapBench();run("startSwap(s);for(let i=0;i<2;i++)SWAP[i][2](s,dm);dm.take('coil')");
 assert.equal(run('swapStep(s,off)'),6);
 run('dm.all()');assert.ok(run("s.fault==='fail'&&!fitNewCoil(s)&&swapStep(s,off)===6"));
 run('SWAP[6][2](s,dm)');assert.ok(run("s.apart.coil&&s.fault==='fail'"),'сначала катушку снимают снова');
 run('SWAP[6][2](s,dm)');assert.equal(run('swapStep(s,off)'),7);
});
