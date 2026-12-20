// Button sequences drive the same state machine as the four on-screen keys.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),CISim=require('../core/sim-core.js');
const scripts=['model','hmi'].map(k=>fs.readFileSync(require.resolve('../core/lab/'+k+'.js'),'utf8')).join('\n');
const address='MEEDEEUUE'+'D'.repeat(7)+'E'+'D'.repeat(5)+'E';
function setup(job,offline=true){
 const nodes=new Map();
 const createElement=()=>({style:{},firstChild:{style:{}},children:[],replaceChildren(...children){this.children=children},setAttribute(k,v){this[k]=v}});
 const document={body:{dataset:{initial:'asd'}},createElement,getElementById(k){
  if(!nodes.has(k))nodes.set(k,createElement());return nodes.get(k);
 }};
 const env=vm.createContext({CISim,document,clearTimeout,job,offline});
 vm.runInContext(scripts,env);
 vm.runInContext('startJob(job);H.safe=true;H.offline=offline',env);
 const read=js=>vm.runInContext(js,env);
 return {read,send(seq){env.seq=seq;read('for(const k of seq)key(k);drawPanel()')},
  wait(seconds){env.seconds=seconds;read('for(let j=0;j<seconds*20;j++){step(.05);tickPanel()}drawPanel()')},
  done(){assert.ok(read("H.done&&H.errors===0"),read('H.message'));assert.match(nodes.get('score').textContent,/Готово/)}};
}
test('HARTADD 05 → 00 requires restart and leaves other parameters intact',()=>{
 const p=setup('hart'),before=p.read('JSON.stringify({...config,HARTADD:0})');
 p.send(address);assert.equal(p.read('H.mode'),'boot');assert.ok(!p.read('H.done'));
 p.wait(2);p.done();assert.equal(p.read('JSON.stringify(config)'),before);
});
test('Active HART session prevents writing the new address',()=>{
 const p=setup('hart',false);p.send(address);
 assert.equal(p.read('config.HARTADD'),5);assert.equal(p.read('H.errors'),1);assert.ok(!p.read('H.done'));
});
test('Long Mo, rotary single acting, CAL-1 traverses both stops',()=>{
 const p=setup('cal');p.send('LDEDEE');assert.equal(p.read('H.stage'),5);
 p.wait(23);p.done();assert.ok(p.read('H.max>.94&&H.low<.06&&H.tunes===1'));
});
test('No actuator travel without air, no calibration credit',()=>{
 const p=setup('cal');p.read("s.fault='fail'");p.send('LDEDEE');p.wait(5);
 assert.equal(p.read('H.mode'),'error');assert.ok(!p.read('H.done'));
});
test('ST TEST waits for two automatic steps and return to RUN',()=>{
 const p=setup('test');p.send('MEEDEDEED'+'D'.repeat(14)+'E'+'D'.repeat(5)+'E');
 p.wait(23);assert.ok(p.read('H.reached&&!H.done'));p.send('MMM');p.done();
});
test('INSTALL requires confirmation at both stops',()=>{
 const p=setup('install');p.send('MEEDEDEDE');p.wait(5);assert.ok(p.read('s.x>.995'));p.send('E');
 p.wait(5);assert.ok(p.read('s.x<.005'));p.send('EMMM');p.done();
});
