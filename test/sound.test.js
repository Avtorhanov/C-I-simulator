const {test}=require('node:test'),assert=require('node:assert/strict');
global.localStorage={v:{},getItem(k){return this.v[k]??null},setItem(k,x){this.v[k]=x}};
const S=require('../core/sound.js');
test('Звук: нет расхода — тишина, больше расход — громче, есть предел',()=>{
 for(const k in S.TONE){assert.equal(S.level(k,0),0);const full=S.TONE[k][3];assert.ok(S.level(k,full/4)<S.level(k,full));assert.equal(S.level(k,full*9),S.TONE[k][2]);assert.ok(S.TONE[k][2]<.4)}
});
test('Звук: пауза и выключатель глушат всё',()=>{
 const a=S.create();a.set({exhaust:5});assert.ok(a.levels.exhaust>0);a.set({exhaust:5},{quiet:true});assert.equal(a.levels.exhaust,0);
 localStorage.setItem('cis.sound','0');a.set({exhaust:5});assert.equal(a.levels.exhaust,0);localStorage.setItem('cis.sound','1');
});
