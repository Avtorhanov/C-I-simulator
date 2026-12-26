const test = require('node:test'), assert = require('node:assert/strict'), B = require('../core/switchbox/model');
const go = (s, a) => { s.target = a; return B.observe(B.step(s, 4000)); };

test('BY-2M11 · контакты в крайних и среднем положении', () => {
  const s = B.init('by2m11');
  let o = go(s, 0); assert.equal(o.state, 'Закрыто'); assert(o.ch[0].no && !o.ch[0].nc && o.ch[1].nc && !o.ch[1].no);
  o = go(s, 45); assert.equal(o.state, 'Нет сигнала положения'); assert(o.ch.every(c => c.nc && !c.no));
  o = go(s, 90); assert.equal(o.state, 'Открыто'); assert(o.ch[1].no && o.ch[0].nc);
});
test('LSB-3060 · ток в паспортных пределах датчика', () => {
  const s = B.init('lsb3060');
  assert.equal(B.observe(s).ch.length, 2); // шильд LSB-3060-I7AE2NN
  for (const a of [0, 45, 90]) { const o = go(s, a); for (const c of o.ch) assert(c.metal ? c.ma <= 1 : c.ma >= 3, a + ' ' + c.name + ' ' + c.ma); }
  assert(B.curve(B.SAFE) <= 1); assert(B.curve(5) >= 3);
  assert.equal(go(s, 0).state, 'Закрыто'); assert.equal(go(s, 90).state, 'Открыто');
});
test('Ход 90° занимает 3 с, результат не зависит от разбиения шага', () => {
  const a = B.init('lsb3060'), b = B.init('lsb3060'); a.target = b.target = 90;
  B.step(a, 1500); for (let i = 0; i < 1500; i++) B.step(b, 1);
  assert(Math.abs(a.angle - 45) < 0.1); assert.deepEqual(a, b);
  a.paused = true; const t = a.time; B.step(a, 500); assert.equal(a.time, t);
});
test('Каждый отказ виден снаружи, «исправно» и настройка возвращают блок', () => {
  for (const id of ['by2m11', 'lsb3060']) for (const key of Object.keys(B.FAULTS[id])) {
    const seen = s => [0, 20, 40, 50, 70, 90].map(a => { const o = go(s, a); return [o.state, o.disc, ...o.ch.map(c => c.fault || c.signal)].join(); }).join('|');
    const s = B.init(id), good = seen(s);
    go(s, 0); B.fault(s, key); assert(!B.healthy(s), id + key); assert.notEqual(seen(s), good, id + ' ' + key);
    if (key.startsWith('cam') || key === 'gap') {
      const right = key === 'gap' ? B.GAP : B.SET[id][key];
      assert(B.tune(s, key, right)); assert(!B.healthy(s)); // крышка закрыта
      assert.equal(B.power(s, false), ''); assert.equal(B.cover(s, true), '');
      assert.equal(B.tune(s, key, right), ''); assert(B.healthy(s), id + key); B.cover(s, false); B.power(s, true);
    } else B.fault(s, 'ok');
    assert(B.healthy(s), id + key); assert.equal(seen(s), good, id + ' ' + key);
  }
});
test('Токи отказов: обрыв 0, замыкание 8,2 мА', () => {
  const s = B.init('lsb3060');
  B.fault(s, 'wire'); assert.equal(B.observe(s).ch[0].ma, 0); assert.equal(B.observe(s).ch[0].fault, 'break');
  B.fault(s, 'short'); assert.equal(B.observe(s).ch[1].ma, 8.2); assert.equal(B.observe(s).ch[1].fault, 'short');
});
test('Блокировка: питание и крышка', () => {
  const s = B.init('by2m11');
  assert(B.cover(s, true)); assert(!s.open); B.power(s, false); B.cover(s, true); assert(B.power(s, true)); assert(!s.power);
});
test('LSB-3060 · металл против датчика ровно тогда, когда флажок рядом', () => {
  const s = B.init('lsb3060'), { base, lobe } = B.CAM.lsb3060;
  for (let a = 0; a <= 90; a++) { s.target = a; B.step(s, 4000); B.observe(s).ch.forEach((c, k) => { const r = B.radius(s, k); if (r >= lobe - 0.5) assert(c.metal, a + '° ' + k); if (r <= base + 0.5) assert(!c.metal, a + '° ' + k); }); }
});
test('LSB-3060 · в крайнем положении середина флажка напротив торца датчика', () => {
  for (const [k, a] of [[0, 0], [1, 90]]) {
    const s = B.init('lsb3060'); let near = 0, sum = 0;
    for (let d = -180; d < 180; d += 0.25) if (B.radius(s, k, a + d) > 9) { near++; sum += d; }
    assert(Math.abs(sum / near) < 0.3, k + ' ' + sum / near); assert(near / 4 > 40 && near / 4 < 55);
  }
});
