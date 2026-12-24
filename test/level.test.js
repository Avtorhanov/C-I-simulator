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

const Tank = require('../core/level/tank.js');
// Наибольший внутренний радиус на высоте y: ступени профиля дают больший из двух
function bore(shape, y) {
  let r = 0;
  shape.bore.slice(1).forEach(([r1, y1], j) => {
    const [r0, y0] = shape.bore[j];
    if (y < Math.min(y0, y1) || y > Math.max(y0, y1)) return;
    r = Math.max(r, y1 === y0 ? Math.max(r0, r1) : r0 + ((r1 - r0) * (y - y0)) / (y1 - y0));
  });
  return r;
}

test('Продукт не выходит за внутренний профиль ёмкости и выше фланца', () => {
  for (const [name, shape] of [['5300', Tank.tank(25, 28)], ['ТЭКФЛЕКС', Tank.tank(20, 24)], ['камера', Tank.chamber]])
    for (const cut of [false, true]) {
      let last = -Infinity;
      for (let level = 0; level <= 3.2; level += 0.05) {
        const f = Tank.fill(shape, level * 100, { az: -0.78, cut });
        assert.ok(f.y > last || level > 3, name + ': зеркало поднимается монотонно');
        if (level < 2.99) near(f.y, level * 100, 1e-6);
        last = f.y;
        for (const { pos, idx } of [...f.body, f.top]) {
          assert.ok(idx.every((i) => i < pos.length / 3) && pos.every(Number.isFinite));
          for (let j = 0; j < pos.length; j += 3) {
            const r = Math.hypot(pos[j], pos[j + 2]), y = pos[j + 1];
            assert.ok(y <= f.y + 1e-6 && y < Tank.FACE, name + ' ' + level + ': вершина выше зеркала или фланца, y = ' + y);
            assert.ok(y > shape.bore[0][1] && r <= bore(shape, y) + 1e-6, name + ' ' + level + ': вершина вне стенки, r = ' + r + ', y = ' + y);
          }
        }
      }
    }
});

test('Продукт замкнут и смотрит наружу: объём растёт с уровнем и близок к объёму профиля', () => {
  const volume = (f) => {
    let v = 0;
    for (const { pos, idx } of [...f.body, f.top])
      for (let i = 0; i < idx.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => pos.slice(idx[i + k] * 3, idx[i + k] * 3 + 3));
        v += (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
      }
    return v;
  };
  const shape = Tank.tank(25, 28), at = (y) => volume(Tank.fill(shape, y));
  assert.ok(at(0) > 0 && at(100) > at(0) && at(260) > at(200) && at(295) > at(270));
  // Обечайка: круг без сегмента, отрезанного плоскостью выреза
  const w = Tank.OPEN, area = 99.6 ** 2 * (Math.PI - w + Math.sin(w) * Math.cos(w));
  near((at(200) - at(100)) / 100 / area, 1, 0.005);
});

test('Труба ввода заполнена только до уровня', () => {
  assert.equal(Tank.pipe(30, 9, 0, 10, 20), null);
  for (const y of [24, 30, 36, 90]) {
    const { pos } = Tank.pipe(30, 9, 0, 10, y);
    for (let j = 0; j < pos.length; j += 3) assert.ok(pos[j + 1] <= y + 1e-9 && Math.hypot(pos[j + 1] - 30, pos[j + 2]) < 9);
  }
});

test('Маховик: угол и ход шпинделя связаны шагом резьбы', () => {
  assert.deepEqual(Tank.stem(0), { angle: 0, lift: 0 });
  near(Tank.stem(1).lift, 18, 1e-9);
  for (const u of [0.1, 0.37, 0.8]) near(Tank.stem(u).lift / Tank.stem(u).angle, Tank.screw.pitch / (2 * Math.PI), 1e-9);
});

test('5300 · отсечные вентили камеры запирают уровень и выравнивают его при открытии', () => {
  for (const shut of [['low'], ['up'], ['low', 'up']]) {
    const a = M.init('5300');
    M.setMount(a, 'chamber');
    run(a, 1);
    shut.forEach((k) => M.setValve(a, k, false));
    assert.ok(M.locked(a));
    run(a, 1.3);
    assert.equal(a.valves[shut[0]].u, 0);
    a.level = 2.4;
    run(a, 20);
    assert.equal(a.cl, 1.4);
    near(a.pv, 1.4);
    near(M.output(a), 12);
    shut.forEach((k) => M.setValve(a, k, true));
    let last = a.cl;
    for (let j = 0; j < 20; j++) {
      run(a, 0.1);
      assert.ok(a.cl >= last && a.cl <= 2.4);
      last = a.cl;
    }
    assert.ok(last > 1.6, 'уровень выравнивается');
    run(a, 25);
    assert.equal(a.cl, 2.4);
    near(a.pv, 2.4);
  }
  // Без движения вентилей и в других исполнениях датчик видит ёмкость
  const b = M.init('5300');
  M.setValve(b, 'low', false, true);
  assert.equal(b.valves.low.u, 0);
  assert.ok(!M.locked(b));
  b.level = 2;
  near(run(b, 30).pv, 2);
  M.setMount(b, 'chamber');
  assert.ok(!M.locked(b) && b.cl === 2);
});
