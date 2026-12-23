const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../core/communicators/loop.js');
const H = require('../core/communicators/model.js');
const near = (a, b, e = 0.05) => assert.ok(Math.abs(a - b) < e, a + ' ≠ ' + b);

test('Петля · напряжения в точках и клеммы коммуникатора', () => {
  const p = P.init(),
    r = P.solve(p, 12);
  near(r.points[0], 21);
  near(r.points[2], 20.52);
  assert.deepEqual(P.reading(p, r).i, null);
  p.wires = 'ma';
  assert.equal(P.reading(p, r).i, 12);
  assert.equal(P.reading(p, r).v, null);
});

test('Петля · обрыв виден по напряжению до и после', () => {
  const p = P.init();
  p.cut = 2;
  const r = P.solve(p, 12);
  assert.equal(r.i, 0);
  assert.deepEqual(r.points, [24, 24, 0]);
  p.cut = 1;
  assert.deepEqual(P.solve(p, 12).points, [24, 0, 0]);
});

test('Питание петли · отказ при внешнем напряжении и нагрузочная кривая', () => {
  const p = P.init();
  p.wires = 'pwr';
  assert.match(P.power(p, P.solve(p, 12)), /уже/);
  p.ext = false;
  assert.equal(P.power(p, P.solve(p, 12)), '');
  near(P.solve(p, 0).v, 22.9);
  near(P.solve(p, 22.5).v, 16.4);
  assert.match(P.source(p, true), /датчик/);
});

test('Задатчик · имитация датчика, границы и рампа', () => {
  const p = P.init();
  assert.match(P.source(p, true), /Отключите/);
  p.dev = false;
  assert.equal(P.source(p, true), '');
  P.set(p, 20);
  assert.equal(P.solve(p, 12).dcs, 20);
  assert.match(P.set(p, 23), /22,5/);
  p.ramp = 16;
  P.set(p, 12);
  P.advance(p, 4);
  near(p.src, 16);
  P.advance(p, 9);
  assert.equal(p.src, 12);
});

test('3051 · подстройка сенсора в двух точках', () => {
  const a = H.init(0);
  a.span = 1.02;
  a.fault = true;
  a.p = 0;
  H.lowerTrim(a, 0);
  a.p = 1e6;
  assert.equal(H.upperTrim(a, 1e6), true);
  for (const p of [0, 3e5, 1e6]) {
    a.p = p;
    assert.ok(Math.abs(H.raw(a) - p) < 1);
  }
  assert.equal(H.upperTrim(a, 2e6), false);
});

test('Подстройка аналогового выхода по эталону', () => {
  const a = H.init(0);
  a.dac = { z: 0.12, g: 0.99 };
  const m = [H.amps(a, 4), H.amps(a, 20)];
  near(m[0], 4.08, 0.001);
  assert.equal(H.analogTrim(a, ...m), true);
  for (const x of [4, 12, 20]) near(H.amps(a, x), x, 1e-9);
  assert.equal(H.analogTrim(a, 9, 20), false);
});
