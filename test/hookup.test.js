const test = require('node:test'), assert = require('node:assert');
const H = require('../core/communicators/hookup.js');

test('щупы: связь есть только на клеммах петли разного знака', () => {
  for (const [key, spec] of Object.entries(H.specs)) {
    assert.ok(H.check(spec, H.on()).ok, key);
    // Петлю питает внешний источник: полярность не важна
    const back = H.check(spec, { red: 'minus', black: 'plus' });
    assert.ok(back.ok && back.reversed, key);
    // Прибор питает Trex: щупы наоборот — питания нет
    assert.ok(!H.check(spec, { red: 'minus', black: 'plus' }, { wires: 'pwr', on: true }).ok, key);
    assert.ok(H.check(spec, H.on(), { wires: 'pwr', on: true }).ok, key);
    assert.match(H.check(spec, { red: 'plus', black: null }).why, /один щуп/);
    assert.equal(H.check(spec, { red: null, black: null }).probes, 0);
    assert.ok(!H.check(spec, H.on(), { wires: 'ma' }).ok);
    // Клеммы не наезжают друг на друга под пальцем на рисунке 360×240
    for (const a of spec.pins) for (const b of spec.pins) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 26, key + ' ' + a.id + ' ' + b.id);
  }
});

test('щуп на клемме сенсора или TEST связи не даёт', () => {
  const s = H.check(H.specs[644], { red: 't3', black: 'minus' });
  assert.ok(!s.ok && s.probes === 2);
  assert.match(s.why, /сенсора 3/);
  assert.match(H.check(H.specs[3051], { red: 'plus', black: 'test' }).why, /TEST/);
  assert.match(H.check(H.specs.dvc, { red: 'plus', black: 'talkp' }).why, /одного знака/);
});
