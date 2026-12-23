// Свои подписи: чистая логика.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs');
const A=require('../core/actions.js');

test('Подпись: замена здесь и во всех стендах, возврат исходной',()=>{
 let d=A.parse(null);
 d=A.rename(d,'asd','Пилот','Усилитель',false);
 assert.equal(A.lookup(d,'asd','Пилот'),'Усилитель');assert.equal(A.lookup(d,'ts800','Пилот'),undefined);
 d=A.rename(d,'asd','Пилот','Реле',true);
 assert.equal(A.lookup(d,'asd','Пилот'),'Реле');assert.equal(A.lookup(d,'ts800','Пилот'),'Реле');
 d=A.rename(d,'ts800','Пилот','  Свой   узел ',false);
 assert.equal(A.lookup(d,'ts800','Пилот'),'Свой узел');assert.equal(A.lookup(d,'asd','Пилот'),'Реле');
 d=A.rename(d,'ts800','Пилот','');d=A.rename(d,'asd','Пилот','Пилот');
 assert.deepEqual(d,{all:{},units:{}});
});
test('Подпись: чужие и испорченные данные не ломают словарь',()=>{
 for(const t of ['','null','[]','{"all":3,"units":[]}','{'])assert.deepEqual(A.parse(t),{all:{},units:{}});
 const d=A.parse('{}');
 assert.equal(A.lookup(d,'constructor','toString'),undefined);
 assert.equal(A.clean('я'.repeat(200)).length,60);
});
test('Показания не переименовываются, подписи — да',()=>{
 for(const t of ['4,00 мА','0,0 %','45 °','−12.5','≈ 3 бар','12:05'])assert(!A.named(t),t);
 for(const t of ['Пилот','3D','HP · плюс','Ток петли','RN1','4–20 мА'])assert(A.named(t),t);
});
test('SG-004A: уроки «Подать ток» и «Имитировать датчик»',()=>{
 const page=fs.readFileSync(require.resolve('../units/communicators/sg004a.html'),'utf8');
 assert(page.includes("'Подать ток'")&&page.includes("'Имитировать датчик'"));assert(!/(Активная|Пассивная) подача тока/.test(page));
});
