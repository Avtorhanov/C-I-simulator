const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../core/communicators/rzu420.js');
const H = require('../core/communicators/h375.js');

const rzu = (net, ...keys) => { const m = R.create(net); for (const k of keys) R.press(m, k); R.advance(m, 800); return m; };
const wires = ['red', 'black'];

test('РЗУ-420 · пассивный вход: ток, падение и сопротивление', () => {
  const m = rzu({ R: 100 }, 'MODE', 'MODE', ...wires, 'ENT');
  assert.ok(Math.abs(m.I - 4) < 1e-3);
  assert.equal(R.read(m).ohm, null);
  for (let i = 0; i < 8; i++) R.press(m, 'UP');
  R.advance(m, 800);
  const r = R.read(m);
  assert.equal(r.set, 20); assert.equal(r.pct, 100); assert.equal(r.ohm, 100); assert.ok(Math.abs(r.drop - 2) < 0.01); assert.equal(r.open, false);
});
test('РЗУ-420 · 700 Ом при 25 мА держит, 1000 Ом при 20 мА — ОБРЫВ', () => {
  const m = rzu({ R: 700 }, 'MODE', 'MODE', ...wires, 'ENT', ...Array(10).fill('UP'));
  assert.equal(R.read(m).set, 25); assert.ok(Math.abs(m.I - 25) < 0.01);
  R.press(m, 'DOWN'); R.press(m, 'DOWN'); m.net.R = 1000; R.advance(m, 800);
  assert.ok(R.read(m).open); assert.ok(Math.abs(m.I - 17.5) < 0.01);
});
test('РЗУ-420 · полярность при внешнем питании и защита от двух источников', () => {
  const m = rzu({ kind: 'loop', plus: 'red' }, ...wires);
  assert.equal(R.read(m).I, 0); assert.ok(R.read(m).wrong);
  R.press(m, 'swap'); R.advance(m, 800);
  assert.ok(Math.abs(m.I - 12) < 0.01); assert.equal(R.read(m).wrong, false);
  assert.match(R.press(m, 'ENT'), /29 В/); assert.equal(m.inner, false);
});
test('РЗУ-420 · грубый и точный шаг, пределы 0–25 мА', () => {
  const m = rzu({}, 'MODE', 'MODE', 'MODE', 'UP', 'UP!', 'COMBO', 'UP', 'UP!');
  assert.equal(m.fine, 5.21);
  for (let i = 0; i < 400; i++) R.press(m, 'UP!');
  assert.equal(m.fine, 25);
});
test('РЗУ-420 · формы функции и счётчик периодов', () => {
  const f = { max: 20, min: 4, T: 10, dc: 50, t: 0 };
  const at = (shape, t, dc = 50) => +R.wave({ ...f, shape, t, dc }).toFixed(3);
  assert.deepEqual([at(0, 4.9), at(0, 5)], [20, 4]);
  assert.deepEqual([at(1, 0), at(1, 2.5), at(1, 5), at(1, 7.5)], [4, 12, 20, 12]);
  assert.deepEqual([at(2, 3.5, 70), at(2, 8, 70)], [12, 4]);
  assert.deepEqual([at(3, 0), at(3, 2.5), at(3, 5)], [20, 12, 4]);
  const m = rzu({}, 'MODE', 'MODE', 'MODE', 'MODE', ...wires, 'DOWN', 'ENT');
  R.advance(m, 23300);
  assert.equal(m.f.n, 2); assert.ok(m.I > 19.9);
  R.press(m, 'UP'); R.advance(m, 800); assert.ok(m.I < 0.2);
});
test('РЗУ-420 · автовыключение от батарей, отсрочка кнопкой, разряд', () => {
  const m = R.create(); m.adapter = false;
  R.advance(m, 585000); assert.equal(R.read(m).warn, 15);
  R.press(m, 'ENT'); assert.equal(m.inner, false); R.advance(m, 585000); assert.ok(m.on);
  R.advance(m, 15000); assert.equal(m.on, false);
  m.ubat = 3.1; R.press(m, 'PWR!'); assert.ok(m.low); R.advance(m, 1300); assert.equal(m.on, false);
});
test('HART · связь только при 250–500 Ом, поиск адреса, потеря связи', () => {
  for (const [ohms, ok] of [[100, 0], [240, 0], [250, 1], [500, 1], [510, 0]]) {
    const m = H.create({ net: { a: true, b: true, R: ohms } }); H.press(m, '1'); H.advance(m, 400);
    assert.equal(+H.online(m), ok, ohms + ' Ом');
  }
  const m = H.create({ net: { a: true, b: true }, dev: { addr: 15 } });
  H.press(m, '1'); H.advance(m, 400); H.press(m, 'ENT'); H.advance(m, 5000); assert.ok(H.online(m)); assert.equal(H.digital(m), 4);
  H.press(m, 'fault'); H.advance(m, 1000); assert.equal(H.top(m).k, 'msg'); assert.equal(H.online(m), false);
});
test('HART · границы ввода и сдвиг букв', () => {
  const m = H.create({ net: { a: true, b: true }, online: true });
  for (const k of ['4', '2', '2', 'LT', 'LT', 'ENT', '9', '9', 'RT', 'RT', 'ENT']) H.press(m, k);
  assert.equal(H.top(m).k, 'msg'); assert.equal(m.dev.urv, 10);
  H.press(m, 'ENT'); assert.equal(H.top(m).k, 'edit');
  assert.match(H.press(m, 'S1') || H.press(m, '7'), /число/);
  const t = H.create({ net: { a: true, b: true }, online: true });
  for (const k of ['3', '4', 'S3', '6']) H.press(t, k);
  assert.ok(H.top(t).text.endsWith('R'));
});
test('HART · нуль не подстраивается под давлением, строки меню входят в 21 знак', () => {
  const m = H.create({ net: { a: true, b: true }, online: true });
  for (const k of ['2', '3', '3', '1', 'ENT']) H.press(m, k);
  assert.match(H.top(m).text, /failed/); assert.equal(m.dev.trim, 0);
  for (const [, rows] of Object.values(H.MENUS)) { assert.ok(rows.length <= 7); for (const [t] of rows) assert.ok(t.length <= 19, t); }
});
for (const [name, U, make] of [['РЗУ-420', R, l => { const m = R.create(l.net); l.init?.(m); return m; }], ['HART', H, l => { const m = H.create(l.setup); l.init?.(m); return m; }]])
  test(name + ' · каждый урок проходится по своим шагам', () => {
    U.LESSONS.forEach((l, i) => {
      const m = make(l), id = i + 1 + ' ' + l.name;
      m.noSleep = !m.sleepy;
      for (const s of l.steps) {
        if (s.k === 'level') { const p = l.slider[5]; const o = p in m ? m : p in m.net ? m.net : m.dev; assert.ok(p in o, id); o[p] = s.to; }
        else if (s.k === 'wait') { for (let n = 0; n < 100 && !s.until(m); n++) U.advance(m, 100); assert.ok(s.until(m), id + ': ' + s.t); }
        else { const e = U.press(m, s.k); assert.ok(!e || /29 В/.test(e), id + ' · ' + s.t + ': ' + e); }
        U.advance(m, s.k === 'PWR!' ? 1100 : 50);
      }
      U.advance(m, 800);
      assert.ok(l.ok(m), id); assert.ok(l.desc && l.math && l.src, id);
    });
  });
