const {test}=require('node:test'),A=require('node:assert/strict');
const Rose=require('../core/instruments/model.js');
const near=(a,b,e=.5)=>A.ok(Math.abs(a-b)<=e,a+' ≠ '+b),W=998*9.80665;
const mk=(o={})=>{const s=Rose.init('DL');Object.assign(s,o);[s.lrv,s.urv]=Rose.range(s,false);settle(s);return s};
const settle=(s,t=8)=>{for(let i=0;i<t*20;i++)Rose.step(s,.05);return Rose.read(s)};

test('уровень по Δp · три обвязки: формулы диапазона и ток',()=>{
 const dry=mk({opt:'dry'}),wet=mk({opt:'wet'}),rev=mk({opt:'rev'});
 near(dry.lrv,W*3);near(dry.urv,W*5);
 near(wet.lrv,-W*2);near(wet.urv,0);
 near(rev.lrv,W*2);near(rev.urv,0);
 for(const s of [dry,wet,rev])for(const [h,mA] of [[0,4],[1,12],[2,20]]){s.input=h;near(settle(s).i,mA,.01);near(Rose.told(s),h,.001)}
});
test('уровень по Δp · давление газа вычитается',()=>{
 const s=mk();const a=settle(s).i;s.base=600;near(settle(s).i,a,.001);A.ok(Rose.read(s).h>600000);
});
test('уровень по Δp · высота прибора: с заполненной линией не влияет, с сухой сдвигает диапазон',()=>{
 for(const opt of ['wet','rev']){const s=mk({opt}),a=settle(s).i;s.drop=6;near(settle(s).i,a,.001)}
 const s=mk({opt:'dry'});s.drop=4;near(settle(s).pv,W*5,1);near(settle(s).i,20,.001);
 [s.lrv,s.urv]=Rose.range(s);near(settle(s).i,12,.01);
 s.drop=6;s.input=2;A.ok(settle(s).pv>Rose.URL,'сенсор диапазона 2 не дотягивается');
});
test('уровень по Δp · линии перепутаны: ток стоит на упоре при любом уровне',()=>{
 for(const [opt,mA] of [['dry',3.9],['wet',20.8],['rev',20.8]])for(const h of [0,1,1.8]){
  const s=mk({opt,input:h});Rose.fault(s,'swap');const r=settle(s);near(r.i,mA,.001);near(r.pv,-r.dp,1);
 }
});
test('уровень по Δp · перепутанные линии: диапазон по факту возвращает показание',()=>{
 for(const opt of ['dry','wet','rev']){
  const s=mk({opt,input:.5});Rose.fault(s,'swap');[s.lrv,s.urv]=Rose.range(s);near(settle(s).i,8,.01);
 }
 // Скрещённые линии у обвязки wet — это обвязка rev.
 const a=Rose.range({...Rose.init('DL'),opt:'wet'},true),b=Rose.range({...Rose.init('DL'),opt:'rev'},false);near(a[0],b[0]);near(a[1],b[1]);
});
test('уровень по Δp · плотность: горячая вода легче, при старой настройке уровень занижен',()=>{
 const s=mk({input:2});s.rho=943;settle(s);near(Rose.told(s),2*943/998,.001);
});
test('уровень по Δp · столб верхней линии уходит через блок до равновесия',()=>{
 const s=mk({input:.5});Rose.valve(s,'equal');settle(s,20);
 near(Rose.column(s),3.5,.01);near(Rose.read(s).cell,0,1);
 Rose.valve(s,'equal');const r=settle(s,10);near(Rose.told(s),2,.01);A.ok(r.i>19.9,'после закрытия прибор врёт вверх');
 s.refill=true;settle(s,10);near(Rose.told(s),.5,.001);A.equal(s.refill,false);
});
test('уровень по Δp · один вход закрыт: ноль проверяется без потери столба',()=>{
 const s=mk();Rose.valve(s,'block',1);Rose.valve(s,'equal');settle(s,10);near(Rose.read(s).pv,0,2);near(s.miss,0,1e-9);
 A.equal(Rose.trimZero(s),true);
});
test('уровень по Δp · подстройкой нуля столб не убрать',()=>{
 const s=mk({input:0});A.equal(Rose.trimZero(s),false);
});
test('уровень по Δp · открытый дренаж опорной камеры сливает столб',()=>{
 const s=mk();Rose.valve(s,'vent',1);settle(s,10);near(Rose.column(s),0,1e-6);
 Rose.valve(s,'vent',1);settle(s,3);A.equal(Rose.read(s).i,20.8);
});
test('уровень по Δp · что в камерах',()=>{
 const s=mk({opt:'dry'});A.equal(Rose.content(s,0).medium,'liquid');A.equal(Rose.content(s,1).medium,'gas');
 s.fault='swap';A.equal(Rose.content(s,0).medium,'gas');
 A.equal(Rose.content(mk({opt:'rev'}),0).medium,'liquid');
});
