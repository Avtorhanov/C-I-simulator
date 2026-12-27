const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../core/komoto/manual-model.js');
const run=(s,t=25)=>{for(let i=0;i<t*50;i++)M.step(s,.02);return s};
test('Дублёр: клапан стоит на задании, колебаний нет',()=>{
 for(const [mA,x] of [[4,0],[8,.25],[12,.5],[14.4,.65],[16,.75],[18.4,.9],[20,1]]){
  const s=M.initial();s.input=mA;run(s);assert.ok(Math.abs(s.x-x)<.006,mA+' мА: '+s.x);
  let a=1,b=0;for(let i=0;i<500;i++){M.step(s,.02);a=Math.min(a,s.x);b=Math.max(b,s.x)}
  assert.ok(b-a<.004,mA+' мА качается: '+(b-a));
 }
});
test('Дублёр: ниже 4,5 бар ход не больше 70 %, с 4,5 бар полный',()=>{
 let last=-1;
 for(let p=0;p<=4.4001;p+=.2){const s=M.initial();s.input=20;s.set=p;run(s,40);assert.ok(s.x<=.7001,p+' бар: '+s.x);assert.ok(s.x>=last-1e-6);last=s.x}
 for(const p of [4.5,5,8]){const s=M.initial();s.input=20;s.set=p;run(s,40);assert.ok(s.x>.995,p+' бар: '+s.x)}
});
test('Дублёр: полный ход за разумное время, пружина закрывает',()=>{
 const s=M.initial();s.input=4;run(s);s.input=20;let t=0;while(s.x<.99&&t<20){M.step(s,.02);t+=.02}
 assert.ok(t>1&&t<9,'открытие '+t);s.input=4;t=0;while(s.x>.01&&t<20){M.step(s,.02);t+=.02}assert.ok(t>1&&t<9,'закрытие '+t);
});
test('Дублёр: вкрученный штурвал ограничивает ход, выкрученный открывает без воздуха',()=>{
 let s=M.initial();s.input=20;run(s);M.turn(s,-1);run(s,3);assert.ok(Math.abs(s.x-.75)<.002);assert.equal(M.observe(s).held,'stop');
 for(let i=0;i<9;i++)M.turn(s,-1);run(s,5);assert.ok(s.x<.001);assert.equal(s.wheel,-1);assert.equal(M.turn(s,-1),false);
 s=M.initial();s.fault='air';run(s);assert.ok(s.x<.001);M.turn(s,1);M.turn(s,1);run(s,4);assert.ok(Math.abs(s.x-.5)<.002);assert.equal(M.observe(s).held,'lift');
 s=M.initial();s.input=16;run(s);M.turn(s,1);run(s);assert.ok(Math.abs(s.x-.75)<.006,'выше упора работает позиционер');
});
test('Дублёр: отказы',()=>{
 for(const f of ['air','loop']){const s=M.initial();s.fault=f;run(s);assert.ok(s.x<.001,f)}
 let s=M.initial();s.fault='jam';s.input=20;run(s);assert.equal(s.x,.5);assert.ok(s.p>4.5);M.turn(s,1);M.turn(s,1);M.turn(s,1);run(s,5);assert.equal(s.x,.5);
 s=M.initial();s.fault='leak';run(s,5);assert.ok(s.out.qLeak>0);
});
test('Дублёр: практика проходится, значения конечны',()=>{
 const s=M.initial();s.task=0;s.set=4;s.input=20;run(s);assert.equal(s.task,1);s.set=5;run(s);assert.equal(s.task,2);
 M.turn(s,-1);run(s,5);assert.equal(s.task,3);M.turn(s,1);s.input=4;run(s);assert.equal(s.task,4);s.set=0;M.turn(s,1);run(s,40);assert.equal(s.task,5);
 for(const v of [s.x,s.p,s.pSup])assert.ok(Number.isFinite(v));
});

test('Коренной вентиль закрыт: воздуха нет, клапан закрыт, штурвал работает; открыт — ход вернулся',()=>{
 const V=require('../core/komoto/manual-model.js'),s=V.initial(),run=n=>{for(let i=0;i<n*50;i++)V.step(s,.02)};
 s.input=20;run(8);assert.ok(s.x>.99);
 s.air=0;run(25);assert.ok(s.pSup<.1,'питание '+s.pSup);assert.ok(s.p<.1);assert.ok(s.x<.005);assert.equal(V.observe(s).closed,true);
 V.turn(s,1);run(3);assert.ok(Math.abs(s.x-.25)<.01);V.turn(s,-1);
 s.air=1;run(12);assert.ok(s.x>.99);assert.ok(s.pSup>4.9);
});
