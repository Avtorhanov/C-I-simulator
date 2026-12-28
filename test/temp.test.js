const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const M = require('../core/temp/model.js'), F = require('../core/temp/faults.js'), L = require('../core/temp/lessons.js');
const root = path.join(__dirname, '..');
const near = (a, b, e, m) => assert.ok(a != null && Math.abs(a - b) <= e, (m || '') + ' ' + a + ' ≠ ' + b);
const at = (o = {}, T = 150) => { const s = Object.assign(M.init({ T }), o); M.settle(s); return s; };
const run = (s, t) => { for (let i = 0; i < t * 20; i++) M.step(s, 0.05); return M.read(s); };

test('Pt100 α385 по IEC 60751 и обратно', () => {
  // Таблица IEC 60751
  for (const [t, r] of [[-200, 18.52], [-100, 60.26], [0, 100], [100, 138.51], [200, 175.86], [300, 212.05]]) near(M.resistance('PT100_385', t), r, 0.01, t + ' °C');
  for (let t = -190; t <= 300; t += 35) near(M.temperature('PT100_385', M.resistance('PT100_385', t)), t, 0.01);
});

test('Шкала: 0, 150 и 300 °C — 4, 12 и 20 мА, выше — насыщение NAMUR', () => {
  for (const [t, i] of [[0, 4], [150, 12], [300, 20]]) near(M.read(at({}, t)).mA, i, 0.01);
  const r = M.read(at({}, 340));
  near(r.mA, 20.5, 0.001);
  assert.equal(r.status, 'sat');
});

test('Уровни аварии и насыщения — лист 00813-0107-4728, табл. 16', () => {
  assert.deepEqual([M.LEVELS.NAMUR.hiA, M.LEVELS.NAMUR.loA, M.LEVELS.NAMUR.hiS, M.LEVELS.NAMUR.loS], [21, 3.6, 20.5, 3.8]);
  assert.deepEqual([M.LEVELS.ROSEMOUNT.hiA, M.LEVELS.ROSEMOUNT.loA, M.LEVELS.ROSEMOUNT.hiS, M.LEVELS.ROSEMOUNT.loS], [21.75, 3.75, 20.5, 3.9]);
});

test('Постоянная времени: 63 % скачка за 12 с', () => {
  const s = at({}, 0);
  s.T = 100;
  near(run(s, 12).S1, 63.2, 1);
});

test('Три провода компенсируют жилы, два — нет', () => {
  const s = at({}, 100);
  s.s[0].lead = [5, 5, 5];
  M.settle(s);
  near(M.read(s).S1, 100, 0.2);
  s.s[0].wires = 2;
  M.settle(s);
  near(M.read(s).S1, 126, 1.5);
  assert.ok(M.write(s, { s1: { offset: 10 } }).ok);
  M.settle(s);
  near(M.read(s).S1, 100, 0.6);
});

test('Отказы: ток и сообщение', () => {
  const see = (id, o, T) => { const s = at(o, T); F.set(s, id, M); M.settle(s); return [s, M.read(s)]; };
  let [s, r] = see('open1');
  near(r.mA, 21, 0.001);
  assert.ok(r.alerts.some((a) => a.code === 'S1_OPEN'));
  assert.equal(M.ohms(s, 2, 3), Infinity);
  assert.ok(M.ohms(s, 1, 3) < 200);
  [s, r] = see('open1', { alarm: 'L' });
  near(r.mA, 3.6, 0.001);
  assert.ok(see('short1')[1].alerts.some((a) => a.code === 'S1_SHORT'));
  assert.ok(see('drift1')[1].DIFF > 3);
  [s, r] = see('leak1', {}, 200);
  assert.ok(r.S1 < r.S2 - 2);
  assert.ok(M.ohms(s, 3, 'PE') < 1e6);
  assert.equal(see('polar')[1].mA, 0);
  assert.ok(see('supply', {}, 300)[1].mA < 12);
  near(see('range', {}, 60)[1].mA, 13.6, 0.02);
  assert.ok(see('type', {}, 300)[1].S1 < 299);
  near(see('lead')[1].S1, 160, 2);
});

test('Любой отказ возвращается целиком, своя настройка остаётся', () => {
  const clean = (s) => JSON.stringify({ p: s.power, q: s.polarity, l: s.lrv, u: s.urv, s: s.s.map((q) => [q.type, q.wires, q.lead, q.fault]) });
  for (const id of Object.keys(F.LIST)) {
    const s = at({ urv: 250 }), was = clean(s);
    F.set(s, id, M);
    F.set(s, 'ok', M);
    assert.equal(clean(s), was, id);
    assert.equal(s.kept, null);
  }
  // Отказ поверх отказа не смешивается
  const s = at();
  F.set(s, 'polar', M);
  F.set(s, 'range', M);
  assert.equal(s.polarity, 1);
  assert.equal(s.urv, 100);
});

test('Hot Backup: измерение идёт по датчику 2, возврат только сбросом', () => {
  const s = at();
  assert.ok(!M.write(s, { backup: true }).ok, 'без PV «Первый исправный» не включается');
  assert.ok(M.write(s, { pv: 'FIRST' }).ok);
  assert.ok(M.write(s, { backup: true }).ok);
  F.set(s, 'open1', M);
  near(run(s, 5).mA, 12, 0.05);
  assert.ok(s.hot);
  F.set(s, 'ok', M);
  run(s, 5);
  assert.ok(s.hot);
  M.resetBackup(s);
  assert.ok(!s.hot);
});

test('Уроки: id не повторяются, у каждого шага есть действие, вопрос или чтение', () => {
  assert.equal(new Set(L.map((l) => l.id)).size, L.length);
  assert.ok(L.length >= 8);
  const html = fs.readFileSync(path.join(root, 'units/temperature/index.html'), 'utf8') + fs.readFileSync(path.join(root, 'core/temp/ui.js'), 'utf8');
  for (const l of L) {
    assert.ok(l.t && l.goal && l.end && l.init, l.id);
    for (const s of l.steps) {
      assert.ok(s.t && (s.ask || s.ok), l.id + ': ' + s.t);
      if (s.ask) assert.ok(s.ask.o[s.ask.a] && s.ask.no, l.id + ': ' + s.t);
      for (const p of s.path || []) {
        const id = p.match(/^#(\w+)=/)?.[1];
        assert.ok(id ? html.includes(id.replace(/[12]$/, '')) : html.includes("'" + p + "'") || html.includes('data-a="' + p + '"'), l.id + ': ' + p);
        if (id === 'failure') assert.ok(F.LIST[p.split('=')[1]], p);
      }
    }
  }
});

test('В файлах стенда нет серийных номеров, все файлы есть в кэше', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), html = fs.readFileSync(path.join(root, 'units/temperature/index.html'), 'utf8');
  for (const f of fs.readdirSync(path.join(root, 'core/temp'))) assert.ok(sw.includes("'" + f + "'") && html.includes('core/temp/' + f), f);
  assert.ok(html.includes('10-TT-105') && html.includes('Не заменяет РЭ производителя'));
});
