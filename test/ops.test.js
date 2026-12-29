// Обмен операциями учебника: разбор текста друга, файлы, свои уроки газоанализатора.
const {test}=require('node:test'),assert=require('node:assert/strict');
const O=require('../core/ops.js'),G=require('../core/gas/model'),H=require('../core/gas/hmi'),L=require('../core/gas/lessons');
const one=(t,o)=>{const r=O.parse(t,o);assert(!r.error,r.error);return r.ops[0]};

test('Текст из мессенджера: название, цель и шаги',()=>{
 const op=one('Калибровка нуля\nПосле замены сенсора\n1. Подайте ПНГ,\nрасход\n0.5 л/мин\n2) Ключ к ▼\nШаг 3: Дождитесь синего\n- Отключите ПНГ');
 assert.equal(op.name,'Калибровка нуля');assert.equal(op.goal,'После замены сенсора');
 assert.deepEqual(op.steps,['Подайте ПНГ, расход 0.5 л/мин','Ключ к ▼','Дождитесь синего','Отключите ПНГ']);
});
test('Без номеров: первая строка — название, название из поля или файла важнее',()=>{
 assert.deepEqual(one('Нуль\nПодайте ПНГ\nПодождите').steps,['Подайте ПНГ','Подождите']);
 assert.deepEqual(one('Подайте ПНГ\nПодождите',{name:'Нуль'}).steps,['Подайте ПНГ','Подождите']);
 assert.equal(one('1. Подайте ПНГ',{file:'Нуль ДГС.txt'}).name,'Нуль ДГС');
 assert.equal(one('Диапазон\n1. Подайте ПГС',{file:'x.txt'}).name,'Диапазон');
 assert.equal(one('1. Подайте ПНГ').name,'');
});
test('Плохой текст отклоняется с причиной',()=>{
 for(const t of ['','  \n ','Прибор: Утюг\n1. Включите','{"steps":[','{"dev":"ts800","name":"x","steps":[{"t":"eval"}]}','1. '+'я'.repeat(500),Array(200).fill('- шаг').join('\n')])assert(O.parse(t).error,t.slice(0,30));
});
test('Каждый встроенный урок передаётся текстом без потерь',()=>{
 for(const dev of ['atom','advant','dgs','polytron'])for(const l of L.base(dev)){
  const op={dev,name:l.title,goal:l.goal,steps:l.steps.map(x=>x.t)};
  assert.deepEqual(one(O.toText(op)),op);
 }
});
test('Запись с панели позиционера передаётся целиком, лишние поля отбрасываются',()=>{
 const op={recorded:true,dev:'ts800',name:'Инверсия',steps:[{t:'safe',v:true},{t:'key',k:'E!',p:'E',label:'ENTER 3 с',n:1,screen:'AUTO CAL',skel:'AUTO CAL'},{t:'mA',v:12},{t:'wait',screen:'RUN 5',skel:'RUN #'}],check:{mA:12,x:.5}};
 const x=one(O.toText({...op,evil:1}));assert.deepEqual({...x},{...op,goal:''});
});
test('Файл Блокнота: UTF-8, UTF-16 и cp1251 читаются, двоичный — нет',()=>{
 const buf=a=>Uint8Array.from(a).buffer;
 assert.equal(O.decode(Buffer.from('Шаг')),'Шаг');
 assert.equal(O.decode(buf([0xff,0xfe,...Buffer.from('Шаг','utf16le')])),'Шаг');
 assert.equal(O.decode(buf([0xd8,0xe0,0xe3])),'Шаг');
 assert.equal(O.decode(buf([0x50,0x4b,3,4,0])),null);
 assert.equal(O.fileName('Нуль: ДГС/210'),'Нуль ДГС 210.txt');
});
test('Своя операция: шаги отмечают вручную, удалённый урок скрыт и возвращается',()=>{
 const s=H.init(G.init('dgs'));
 L.use({own:[{id:'u1',dev:'dgs',name:'Моя',goal:'',steps:['Раз','Два']}],hidden:['dgs.mzero']});
 assert.equal(L.of('dgs')[0].title,'Моя');assert(!L.of('dgs').some(l=>l.id==='mzero'));assert(L.of('atom').some(l=>l.id==='mzero'));
 L.begin(s,'u1');L.step(s);assert.equal(s.lesson.i,0);assert.equal(L.next(s,L.of('dgs')[0].steps[0]),null);
 L.mark(s,1);L.step(s);assert.equal(s.lesson.i,1);L.step(s);assert.equal(s.lesson.i,1);
 L.mark(s,-1);L.step(s);assert.equal(s.lesson.i,0);
 L.mark(s,1);L.step(s);L.mark(s,1);L.step(s);assert(s.lesson.done);
 L.begin(s,'u1');L.use({own:[],hidden:[]});L.step(s);assert.equal(s.lesson,null);
 assert(L.of('dgs').some(l=>l.id==='mzero'));
});
