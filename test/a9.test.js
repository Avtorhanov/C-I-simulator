const test = require('node:test'), assert = require('node:assert');
const M = require('../core/a9/model.js'), Menu = require('../core/a9/menu.js');
const run = (a, s) => { for (let t = 0; t < s; t += 0.1) M.advance(a, 0.1); return a; };
const near = (x, y, e = 0.02) => assert.ok(Math.abs(x - y) <= e, x + ' ≈ ' + y);

test('ADL9: масса на подвеске по методике поверки и 4–20 мА', () => {
  assert.equal(M.mass(0), M.buoy.m0);
  near(M.buoy.V, 1.178, 0.001);
  near(M.mass(600), 2.6 - 0.9425, 0.001);
  for (const [h, mA] of [[0, 4], [150, 8], [300, 12], [600, 20]]) {
    const a = M.init('adl9');
    a.h = h;
    near(M.output(run(a, 9)), mA);
  }
});
test('ADL9: плотность не с шильдика — ошибка пропорциональна уровню, у нуля её нет', () => {
  const a = M.init('adl9');
  a.product = 'light';
  a.h = 600;
  near(run(a, 9).pv, 540, 1);
  a.h = 0;
  near(run(a, 9).pv, 0, 1);
  a.product = 'water';
  a.h = 300;
  near(run(a, 9).pv, 375, 1);
});
test('ADL9: отказы', () => {
  const at = (f) => { const a = M.init('adl9'); M.setFault(a, f); return run(a, 9); };
  near(M.output(at('chain')), 20.5);
  near(M.output(at('leak')), 3.8);
  assert.ok(at('dirt').pv < 240);
  near(M.current(at('dac')), 12.168, 0.01);
  assert.ok(M.twist(at('ok')) < M.buoy.turn && M.twist(at('chain')) === 0);
});
test('ADL9: грузы ставят только на отсечённой пустой колонке, пять точек дают 4–20 мА', () => {
  const a = M.init('adl9');
  assert.equal(M.setBench(a, 0), false);
  assert.equal(M.setValve(a, 'drain', true), false);
  M.setValve(a, 'low', false);
  assert.ok(M.setValve(a, 'drain', true));
  assert.equal(M.setValve(a, 'low', true), false);
  run(a, 3);
  M.setValve(a, 'up', false);
  run(a, 3);
  M.points.forEach((x) => {
    assert.ok(M.setBench(a, x));
    near(M.output(run(a, 6)), 4 + 16 * x);
  });
  M.setValve(a, 'up', true);
  assert.equal(a.valves.up.open, false);
});
test('закрытый вентиль запирает уровень в колонке', () => {
  for (const k of ['low', 'up']) {
    const a = M.init('aml9');
    M.setValve(a, k, false);
    run(a, 1);
    const was = a.hc;
    a.h = 700;
    run(a, 5);
    assert.equal(a.hc, was);
    M.setValve(a, k, true);
    near(run(a, 9).pv, 700, 1);
  }
});
test('AML9: пластины и сигнализаторы запоминают проход поплавка', () => {
  const a = M.init('aml9');
  assert.equal(a.flags.length, 80);
  a.h = 760;
  run(a, 6);
  assert.equal(a.flags.filter(Boolean).length, 76);
  assert.ok(a.gls.hi.on && a.gls.lo.on);
  a.h = 750;
  run(a, 6);
  assert.ok(a.gls.hi.on, 'бистабильный: держится, пока поплавок не уйдёт ниже');
  a.h = 40;
  run(a, 8);
  assert.ok(!a.gls.hi.on && !a.gls.lo.on);
  assert.equal(a.flags.filter(Boolean).length, 4);
});
test('AML9: отказы', () => {
  const a = M.init('aml9');
  M.setFault(a, 'magnet');
  a.h = 700;
  run(a, 6);
  near(M.output(a), M.LOST);
  assert.equal(a.flags.filter(Boolean).length, 40, 'без магнита пластины стоят');
  const s = M.init('aml9');
  M.setFault(s, 'stick');
  s.h = 700;
  near(run(s, 6).pv, 400, 1);
  const d = M.init('aml9');
  M.setFault(d, 'sunk');
  near(M.output(run(d, 9)), 3.8);
  const f = M.init('aml9');
  M.setFault(f, 'flags');
  assert.equal(f.flags.filter(Boolean).length, 32);
  near(M.output(run(f, 6)), 12);
  M.setFault(f, 'ok');
  assert.equal(f.flags.filter(Boolean).length, 40);
});
test('AML9: MLT идёт ступенями, MST — плавно', () => {
  const a = M.init('aml9');
  a.h = 403;
  near(run(a, 9).pv, 403, 0.2);
  a.probe = 'mlt';
  near(run(a, 9).pv, 400, 0.2);
});
test('подстройка сенсора: ноль и наклон', () => {
  const a = M.init('adl9');
  a.product = 'light';
  a.h = a.hc = 600;
  assert.ok(M.upperTrim(a, 600));
  near(M.level(a), 600, 0.01);
  a.hc = 0;
  assert.ok(!M.lowerTrim(a, 300), 'далёкая точка не принимается');
  assert.ok(!M.upperTrim(a, 600), 'верхнюю точку на пустой колонке не берут');
});
test('меню AML9: круг M, набор числа, DISP, FIX', () => {
  const a = M.init('aml9'), go = (name, want) => {
    let n = 0;
    for (let k; (k = Menu.next(a, name, want)) && n < 60; n++) {
      Menu.press(a, k);
      if (k === 'M' && a.menu?.name !== name) break;
    }
    assert.ok(n < 60);
  };
  assert.deepEqual(Menu.view(a, M), { v: '12.00', cap: '', unit: 'mA', bar: 0.5 });
  const seen = [];
  for (let i = 0; i < 6; i++) {
    Menu.press(a, 'M');
    seen.push(a.menu?.name || '');
  }
  assert.deepEqual(seen, [...Menu.order, '']);
  // Дойти до SPAN и набрать 60.00
  while (a.menu?.name !== 'SPAN') Menu.press(a, 'M');
  assert.equal(Menu.view(a, M).v, '80.00');
  go('SPAN', 60);
  assert.equal(a.u, 600);
  assert.equal(a.menu.name, 'DAMP');
  go('DAMP', 5);
  assert.equal(a.d, 5);
  Menu.press(a, 'S');
  assert.equal(a.disp, '%');
  Menu.press(a, 'M');
  assert.equal(M.output(a), 3.8);
  Menu.press(a, 'S');
  Menu.press(a, 'S');
  assert.equal(M.output(a), 8);
  Menu.press(a, 'M');
  assert.equal(a.fix, null);
  assert.equal(Menu.view(a, M).unit, '%');
});
test('меню AML9: SPAN ниже ZERO не пишется', () => {
  const a = M.init('aml9');
  Menu.press(a, 'M');
  Menu.press(a, 'M');
  Menu.press(a, 'Z');
  for (let i = 0; i < 2; i++) Menu.press(a, 'Z'); // 80.00 → 00.00
  assert.equal(Menu.view(a, M).v, '00.00');
  Menu.press(a, 'M');
  assert.equal(a.menu.name, 'SPAN');
  assert.ok(Menu.view(a, M).bad);
  assert.equal(a.u, 800);
});
test('расчёт повторяется', () => {
  const go = () => { const a = M.init('aml9'); a.h = 633; run(a, 3.3); return JSON.stringify(a); };
  assert.equal(go(), go());
});
