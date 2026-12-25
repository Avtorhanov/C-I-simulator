const test=require('node:test'),assert=require('node:assert/strict'),D=require('../core/dismantle');
const plan=(...steps)=>({id:'t',source:'РЭ, с. 1',steps:steps.map(s=>({name:s.id,text:'т',kind:'lift',away:[1,0,0],...s}))});
const good=plan({id:'lock',kind:'screw',axis:[0,1,0],out:5},{id:'lid',kind:'thread',axis:[0,0,1],turns:6,out:20,needs:['lock']},{id:'plug',kind:'plug',axis:[0,0,1],out:4,needs:['lid']},{id:'board',needs:['plug']},{id:'cap',kind:'thread',axis:[0,-1,0],out:9});

test('План: повтор, неизвестный шаг, цикл и пропавшая ось видны',()=>{
 assert.deepEqual(D.validate(good),[]);
 assert.match(D.validate(plan({id:'a',needs:['b']},{id:'b',needs:['a']})).join(),/цикл/);
 assert.match(D.validate(plan({id:'a',needs:['x']})).join(),/нет шага x/);
 assert.match(D.validate(plan({id:'a'},{id:'a'})).join(),/повтор/);
 assert.match(D.validate(plan({id:'a',kind:'screw'})).join(),/нет оси/);
});
test('Порядок: снимается только доступное, «по порядку» снимает всё, что мешает',()=>{
 const o=D.order(good.steps);
 assert.equal(o.next(),'lock');assert.deepEqual(o.locks('board'),['plug']);
 assert.deepEqual(o.toTake('board'),['lock','lid','plug','board']);
 assert(o.depends('board','lid')&&!o.depends('cap','lid'));
 for(const id of o.toTake('board')){assert.deepEqual(o.locks(id),[]);o.take(id)}
 assert.equal(o.next(),'cap');o.take('cap');assert.equal(o.next(),undefined);
});
test('Сборка: обратный порядок, посторонние детали не трогаются, в конце исходное состояние',()=>{
 const o=D.order(good.steps);for(const id of ['lock','cap','lid','plug','board'])o.take(id);
 assert.deepEqual(o.toPut('lid'),['board','plug','lid']);
 for(const id of o.toPut('lid'))o.put(id);
 assert.deepEqual(o.off,['lock','cap']);assert.deepEqual(o.toPut('board'),[]);
 for(const id of [...o.off].reverse())o.put(id);
 assert.deepEqual(o.off,[]);assert.equal(o.next(),'lock');
});
test('Поза: в нуле деталь на месте, в единице — на столе, путь без скачков',()=>{
 for(const s of [...good.steps,{id:'x',kind:'slide',move:[[0,0,40],[0,-30,40]],away:[80,-30,0]}])for(const n of [1,4])for(let i=0;i<n;i++){
  const a=D.pose(s,i,n,0),b=D.pose(s,i,n,1);
  assert.deepEqual(a.shift,[0,0,0]);assert(a.spin===0&&a.turn===0);assert.deepEqual(b.shift,s.away||[0,0,0].map((_,k)=>s.axis[k]*s.out));assert.equal(b.turn,1);
  let last=a.shift;for(let t=0;t<=1;t+=.002){const p=D.pose(s,i,n,t).shift;assert(Math.hypot(...p.map((v,k)=>v-last[k]))<6,s.id+' '+t);last=p}
 }
});
test('Крышка на резьбе не уходит вбок, пока не вышла из резьбы; винты идут по очереди',()=>{
 const s=good.steps[1];for(let t=0;t<.54;t+=.02){const p=D.pose(s,0,1,t).shift;assert.equal(p[0],0);assert.equal(p[1],0)}
 assert(Math.abs(D.pose(s,0,1,1).spin-12*Math.PI)<1e-9);
 const w={id:'w',kind:'screw',axis:[0,1,0],out:10,turns:4,away:[[5,0,0],[9,0,0]]};
 assert(D.pose(w,0,2,.3).shift[1]>D.pose(w,1,2,.3).shift[1]);assert.deepEqual(D.pose(w,1,2,1).shift,[9,0,0]);
});
