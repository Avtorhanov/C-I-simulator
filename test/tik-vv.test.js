const test = require('node:test');
const assert = require('node:assert/strict');
const {signal, state, transition} = require('../units/tik-vv/sim.js');

test('80 Гц и 10 м/с² → СКЗ 14,067 мм/с, размах 79,16 мкм',()=>{
  const s=signal(80,10);
  assert.equal(s.periodMs,12.5);
  assert.ok(Math.abs(s.velocity-14.067)<0.001);
  assert.ok(Math.abs(s.displacement-79.16)<0.01);
});
test('4 периода в окне, нули и пики при крайних частотах',()=>{
  for(const f of [2,30,80,160,5000,10000]){
    const s=signal(f,0.5);
    assert.equal(s.windowMs,4*s.periodMs);
    assert.ok(Math.abs(s.acceleration(s.periodMs/4)-0.5)<1e-9);
    assert.ok(Math.abs(s.acceleration(3*s.periodMs/4)+0.5)<1e-9);
    assert.ok(Math.abs(s.acceleration(s.windowMs))<1e-9);
  }
});
test('нечисловые параметры и нулевая частота отклоняются',()=>{
  for (const pair of [[0,1],[Infinity,5],[80,NaN],[80,-1]]) assert.throws(()=>signal(...pair),RangeError);
});
test('пуск только с датчиком, с кабелем и без ключа',()=>{
  let s=state(0);
  for(let i=0;i<5;i++){
    assert.equal(s.running,false);
    s=transition(s.step,'next');
  }
  assert.deepEqual(s,{step:5,key:false,mounted:true,connected:true,running:true});
  assert.deepEqual(transition(5,'back'),s);
  assert.equal(transition(5,'stop').running,false);
  assert.equal(transition(6,'back').step,4);
  assert.deepEqual(transition(5,'reset'),state(0));
});
test('обратный ход восстанавливает фиксатор при монтаже',()=>{
  assert.deepEqual(transition(3,'back'),state(2));
  assert.equal(state(2).key,true);
  assert.equal(state(1).mounted,false);
  assert.equal(state(1).key,true);
});
