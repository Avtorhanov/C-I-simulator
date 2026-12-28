const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../core/communicators/config-clone.js');
const H = require('../core/communicators/model.js');
const L = require('../core/level/model.js');
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) < e, a + ' ≠ ' + b);
const run = (a, t = 40) => ((a.kind ? L : H).advance(a, t), a);
const pair = (k) => [run(C.kinds[k].source()), run(C.kinds[k].init())];

test('5300 → 5300 · переносятся отмеченные настройки, своё остаётся', () => {
  const [a, b] = pair('5300');
  near(L.output(a), 12);
  const before = L.output(b);
  assert.ok(Math.abs(before - 12) > 1);
  const f = C.capture(a, 'LT-301');
  for (const k of ['tag', 'L', 'ptype']) f.m[k] = false;
  const r = C.send(f, b);
  assert.equal(r.err, '');
  assert.ok(!r.done.includes('tag') && r.done.includes('h'));
  assert.equal(b.tag, 'NEW-LT');
  assert.equal(b.L, 2.7);
  assert.equal(b.alarm, 'lo');
  assert.deepEqual(b.vol, a.vol);
  assert.notEqual(b.vol, a.vol);
  run(b);
  // Свой патрубок выше: Trex перенёс чужую UNZ, и прибор держит отражение от кромки
  near(b.pv, 2.75);
  b.hold = 0.3;
  run(b);
  // Высота чужая: ошибка ровно на разницу ёмкостей
  near(b.pv, 1.6);
  b.H = 2.8;
  run(b);
  near(b.pv, 1.4);
  near(L.output(b), 12);
  near(L.volume(b), Math.PI * 1.4);
});

test('5300 · чужая длина зонда: пустой резервуар не узнан, прибор уходит в аварию', () => {
  const [a, b] = pair('5300');
  C.send(C.capture(a, 'x'), b);
  Object.assign(b, { H: 2.8, hold: 0.3, level: 0 });
  run(b);
  assert.equal(b.r.status, 'lost');
  assert.equal(L.output(b), 3.75);
  b.L = 2.7;
  run(b);
  assert.equal(b.r.status, 'empty');
  assert.equal(L.output(b), 3.9);
});

test('3051 → 3051 · ток меняется от новых настроек, подстройка нуля не переносится', () => {
  const [a, b] = pair('3051');
  near(H.output(a), 12);
  near(H.output(b), 8.2);
  const f = C.capture(a, 'PT-101');
  f.m.tag = false;
  C.send(f, b);
  run(b);
  assert.equal(b.u, 'bar');
  near(H.output(b), 12.4);
  b.p = 0;
  run(b);
  b.bias -= H.raw(b);
  b.p = 5e5;
  run(b);
  near(H.output(b), 12);
  near(H.scaled(b), 25);
  b.p = 2e6;
  run(b);
  assert.equal(H.output(b), 20.5);
});

test('Другой тип, старая ревизия, защита, Loop Test и общий DD отклоняются без записи', () => {
  const [pt] = pair('3051');
  const [lt, fresh] = pair('5300');
  const f = C.capture(pt, 'PT-101');
  assert.match(C.send(f, fresh).err, /того же типа/);
  const old = C.kinds['3051'].init();
  old.rev = 3;
  assert.match(C.send(f, old).err, /ревизия 3/);
  assert.equal(old.h, 2e6);
  // Старый файл в новый прибор разрешён, новых полей в нём нет
  const g = C.capture(old, 'old');
  assert.ok(!('sv' in g.v));
  assert.equal(C.send(g, pt).err, '');
  fresh.protected = true;
  assert.match(C.send(C.capture(lt, 'LT'), fresh).err, /Write Protected/);
  fresh.protected = false;
  fresh.fix = 4;
  assert.match(C.send(C.capture(lt, 'LT'), fresh).err, /Loop Test/);
  assert.match(C.fits(f, { kind: 'tekflex', i: 4 }), /общее/);
});

test('Правка файла: пределы, единицы, новая конфигурация без отметок', () => {
  const f = C.blank('3051', 10);
  assert.deepEqual(Object.values(f.m).filter(Boolean), []);
  assert.equal(C.edit(f, 'u', 'bar'), '');
  assert.equal(C.edit(f, 'h', 16), '');
  assert.equal(f.v.h, 1.6e6);
  assert.match(C.edit(f, 'h', 21), /20 bar/);
  assert.equal(C.edit(f, 'tag', 'PT-7'), '');
  assert.match(C.edit(f, 'tag', 'тег'), /A–Z/);
  assert.deepEqual(C.review(f, C.kinds['3051'].init()).map((x) => x.p.k), ['tag', 'u', 'h']);
});

test('5300 · Probe End Projection считает уровень по концу зонда, ошибка длины видна', () => {
  const a = L.init('5300');
  L.setFault(a, 'weak');
  run(a, 1);
  assert.equal(a.r.status, 'lost');
  a.pep = { on: true, dc: 2.2 };
  run(a);
  assert.equal(a.r.status, 'ok');
  near(a.pv, 1.4);
  a.L = 2.6;
  run(a);
  assert.ok(Math.abs(a.pv - 1.4) > 0.3);
});

test('5300 · Trim Near Zone гасит помеху у фланца и требует продукта ниже 1 м', () => {
  const a = L.init('5300');
  L.setFault(a, 'false');
  a.level = 2.3;
  assert.match(L.trimNear(a), /ниже 1 м/);
  a.level = 0;
  assert.match(L.trimNear(a), /продукт/);
  a.level = 1.4;
  assert.equal(L.trimNear(a), '');
  run(a);
  assert.equal(a.r.hit.k, 'surface');
});

test('5300 · объём типовых ёмкостей', () => {
  const v = (type, level, w = 2, len = 3) => L.volume({ vol: { type, w, len, add: 0.5 } }, level) - 0.5;
  near(v('vcyl', 3), Math.PI * 3);
  near(v('hcyl', 1), (Math.PI / 2) * 3);
  near(v('sph', 2), (4 / 3) * Math.PI);
  near(v('vbul', 5), Math.PI * 3 + (4 / 3) * Math.PI);
  near(v('hbul', 2), Math.PI * 3 + (4 / 3) * Math.PI);
  assert.equal(L.volume(L.init('5300')), null);
});

test('3051 · корень с отсечкой малого расхода, свои уровни аварии', () => {
  const a = H.init(0);
  a.xf = 'sqrt';
  a.p = 2.5e5;
  run(a);
  near(H.output(a), 12);
  a.p = 1e3;
  run(a);
  assert.equal(H.output(a), 4);
  assert.equal(H.levelsBad(H.levels.std) , '');
  assert.match(H.levelsBad({ la: 3.75, ls: 3.8, hs: 20.8, ha: 21.75 }), /0,1/);
  assert.match(H.levelsBad({ la: 3.5, ls: 3.8, hs: 20.8, ha: 21.75 }), /Low/);
});

test('644 · файл проходит через проверки прибора, блокировка его не пускает', () => {
  const T = require('../core/temp/model.js');
  const a = T.init({ tag: '10TT105' }),
    b = T.init({ tag: 'NEW-TT' });
  assert.ok(T.write(a, { lrv: 0, urv: 150, unit: 'C', damp: 3 }).ok);
  const f = C.capture(a, 'TT');
  f.m.tag = false;
  b.lock = true;
  assert.match(C.send(f, b).err, /Write Protected/);
  b.lock = false;
  assert.equal(C.send(f, b).err, '');
  assert.deepEqual([b.lrv, b.urv, b.damp, b.tag], [0, 150, 3, 'NEW-TT']);
  assert.ok(C.diff(f, b).every((x) => x.same || x.p.k === 'tag'));
});

test('ТЭКФЛЕКС · файла нет, лист повторяют вручную, базовое смещение своё', () => {
  const M = require('../core/level/model.js');
  const a = M.init('tekflex');
  assert.equal(C.kindOf(a), null);
  const b = Object.assign(M.init('tekflex'), { tank: { H: 2.8, L: 2.7 } });
  assert.ok(Math.abs(M.rod(b) - M.depth(b) + 0.1) < 1e-9);
});
