const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../core/level/model.js');
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) < e, a + ' ≠ ' + b);
const run = (a, t = 20) => (M.advance(a, t), a);

test('5300 · уровень, дальность и ток', () => {
  const a = run(M.init('5300'));
  near(a.pv, 1.4);
  near(M.output(a), 12);
  a.level = 2.6;
  M.advance(a, 2);
  near(a.pv, 2.6 - 1.2 * Math.exp(-1), 0.003);
  run(a);
  near(M.output(a), 20);
  assert.equal(JSON.stringify(run(M.init('5300'), 3.3).pv), JSON.stringify(run(M.init('5300'), 3.3).pv));
});

test('5300 · выход за диапазон насыщает ток, а не даёт аварийный', () => {
  const a = M.init('5300');
  a.level = 2.8;
  run(a, 30);
  assert.equal(M.output(a), 20.8);
  a.level = 0;
  run(a, 30);
  assert.equal(a.r.status, 'empty');
  assert.equal(M.output(a), 3.9);
});

test('5300 · слабое эхо под порогом, исправление диапазоном ДП', () => {
  const a = M.init('5300');
  M.setFault(a, 'weak');
  run(a);
  assert.equal(a.r.status, 'lost');
  assert.equal(M.output(a), 21.75);
  a.alarm = 'lo';
  assert.equal(M.output(a), 3.75);
  M.setRange(a, 1);
  run(a);
  assert.equal(a.r.status, 'ok');
  near(M.output(a), 12);
  // Запас над порогом не меньше 500 мВ по РЭ
  assert.ok(a.r.hit.mv - a.thr >= 500);
});

test('5300 · помеха: обучение порога и мёртвая зона', () => {
  for (const fix of [M.learn, (a) => (a.hold = 0.6)]) {
    const a = M.init('5300');
    M.setFault(a, 'false');
    run(a);
    assert.equal(a.r.hit.k, 'false');
    near(a.pv, 2.55);
    fix(a);
    run(a);
    assert.equal(a.r.hit.k, 'surface');
    near(a.pv, 1.4);
  }
});

test('5300 · калибровка дальности, затем высоты', () => {
  const a = M.init('5300');
  M.setFault(a, 'shift');
  run(a);
  near(a.r.d, 1.64);
  a.cd = -0.04;
  a.H = 3.1;
  run(a, 30);
  near(a.r.d, 1.6);
  near(a.pv, 1.5);
  a.H = 3;
  run(a, 30);
  near(a.pv, 1.4);
});

test('5300 · отключённый зонд даёт аварийный ток', () => {
  const a = M.init('5300');
  M.setFault(a, 'probe');
  run(a, 1);
  assert.equal(a.r.status, 'probe');
  assert.equal(M.output(a), 21.75);
});

test('5300 · исполнения: камера ставит диапазон по вводам, коаксиал не видит патрубок', () => {
  const a = M.init('5300');
  assert.equal(a.mount, 'rod');
  M.setMount(a, 'chamber');
  near(M.output(run(a)), 12);
  a.level = 2.5;
  near(M.output(run(a)), 20);
  a.level = 0.3;
  near(M.output(run(a)), 4);
  M.setFault(a, 'false');
  M.setFault(a, 'ok');
  assert.equal(a.hold, 0.35);
  const b = M.init('5300');
  M.setFault(b, 'false');
  assert.equal(b.r.hit.k, 'false');
  M.setMount(b, 'coax');
  assert.equal(b.r.hit.k, 'surface');
});

test('ТЭКФЛЕКС · отсчёт от конца зонда, базовое смещение, коды', () => {
  const a = run(M.init('tekflex'));
  near(a.pv, 1.4);
  a.base = 0;
  run(a, 30);
  near(a.pv, 1.3);
  M.setFault(a, 'weak');
  run(a, 1);
  assert.equal(M.code(a), 22);
  assert.equal(M.output(a), 22.5);
  a.thr = 700;
  run(a, 1);
  assert.equal(M.code(a), 0);
  M.setFault(a, 'probe');
  assert.equal(M.code(a), 3);
});

test('ТЭКФЛЕКС · фильтр помех обучают на осушенном зонде', () => {
  const a = M.init('tekflex');
  M.setFault(a, 'false');
  run(a);
  assert.equal(a.r.hit.k, 'false');
  // Обучение при заполненном резервуаре прячет и поверхность
  M.teach(a, 0.15, 2.8);
  a.obstacle = null;
  M.teach(a, 0.15, 2.8);
  run(a, 1);
  assert.equal(a.r.status, 'lost');
  a.obstacle = { d: 0.45, mv: 1100 };
  a.level = 0;
  M.teach(a, 0.15, 2.8);
  a.level = 1.4;
  run(a, 30);
  assert.equal(a.r.hit.k, 'surface');
  near(a.pv, 1.4);
});

test('3051L · страница раздела «Уровнемеры» совпадает со стендом «Приборы»', () => {
  const read = (p) => require('node:fs').readFileSync(require('node:path').join(__dirname, '../units', p), 'utf8');
  const page = read('instruments/index.html')
    .replace('data-skin="navy"', 'data-skin="navy" data-models="L"')
    .replace('Rosemount 3051 · Приборы', 'Rosemount 3051L · Уровнемеры')
    .replace('<strong>Приборы</strong>', '<strong>Уровнемеры</strong>');
  assert.equal(read('level/3051l.html'), page);
});
