const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
global.FlowModel = require('../core/flow/model.js');
const M = global.FlowModel, H = require('../core/flow/menu.js'), F = require('../core/flow/faults.js'), L = require('../core/flow/lessons.js'), S = require('../core/flow/scheme.js');
const root = path.join(__dirname, '..');
const near = (a, b, e, m) => assert.ok(a != null && Math.abs(a - b) <= e, (m || '') + ' ' + a + ' ≠ ' + b);
const at = (o = {}, c = {}) => { const s = Object.assign(M.init(o), { hmi: H.init(), pressed: [] }); Object.assign(s.c, c); M.settle(s); return s; };

test('Масса, объём, скорость и ток согласованы', () => {
  const r = M.read(at());
  near(r.qm, 2000, 0.5);
  near(r.mA, 12, 0.01);
  // Воздух: плотность p·M/(R·T)
  near(r.rho, (6e5 * 0.028965) / (8.314 * 298.15), 0.03);
  near(r.qv, r.qm / r.rho, 0.5);
  near(r.v, r.qv / 3600 / (Math.PI * 0.075 ** 2), 0.03);
  near(r.qn, r.qm / 1.2922, 3);
});

test('Нагрев больше при большем расходе, без питания нагрева нет', () => {
  const W = [0, 500, 2000, 4000].map((q) => M.read(at({ q })).W);
  assert.ok(W.every((w, i) => !i || w > W[i - 1]), W.join());
  assert.equal(M.read(at({ supply: 0 })).W, 0);
});

test('Ошибка настройки: диаметр — квадрат, газ — множитель', () => {
  near(M.read(at({}, { dia: 200 })).qm, 2000 * (200 / 150) ** 2, 2);
  assert.ok(M.read(at({}, { app: 'gas', gas: 'co2' })).qm > 3000);
});

test('Ток: насыщение 20,5 мА, отказ 3,59 и 22,5 мА', () => {
  near(M.read(at({ q: 5000 })).mA, 20.5, 0.01);
  near(M.read(at({ broken: 'sensor' }, { ofail: 'MAX' })).mA, 22.5, 0.01);
  near(M.read(at({ broken: 'sensor' }, { ofail: 'MIN' })).mA, 3.59, 0.01);
});

test('Диапазон записи и защита: чужое число и WP не проходят', () => {
  const s = at();
  assert.ok(!M.write(s, 'dia', 'abc').ok);
  assert.ok(!M.write(s, 'dia', -5).ok);
  assert.ok(M.write(s, 'dia', '150,5').ok);
  near(s.c.dia, 150.5, 1e-9);
  M.protect(s, true);
  assert.ok(!M.write(s, 'dia', 150).ok);
  near(s.c.dia, 150.5, 1e-9);
});

test('Сумматор считает массу, сброс обнуляет', () => {
  const s = at({ q: 3600 });
  M.total(s, 0, 'RESET_RUN');
  for (let i = 0; i < 100; i++) M.step(s, 0.1);
  near(s.tot[0].sum, 10, 0.05);
  M.total(s, 0, 'HOLD');
  const was = s.tot[0].sum;
  M.step(s, 1);
  assert.equal(s.tot[0].sum, was);
});

test('Отказы: код и ток, после «Исправно» всё возвращается', () => {
  const see = { supply: [0], polarity: [0], loop: [0, 'F803'], dirt: [10.56], turn: [10.51], wet: [13.75, 'S979'], sensor: [22.5, 'F004'], io: [0, 'F275'], hot: [12, 'S832'], gas: [19.11], dia: [18.22], span: [9.33], cut: [4, 'S842'], sim: [8, 'C491'], wp: [12] };
  const clean = (s) => JSON.stringify([s.supply, s.polarity, s.loopOpen, s.dirt, s.skew, s.wet, s.broken, s.amb, s.wp, s.c, s.sim]);
  for (const id of Object.keys(F.LIST)) {
    const s = at({}, { odamp: 2 }), was = clean(s);
    F.set(s, id, M);
    if (id !== 'ok') {
      const r = M.read(s), [mA, code] = see[id];
      near(r.mA, mA, 0.02, id);
      assert.equal(r.alerts[0]?.key, code, id);
      assert.ok(!F.fixed(s), id);
      assert.match(S(s, r, M), /^<svg/);
    }
    F.set(s, 'ok', M);
    assert.equal(clean(s), was, id);
    assert.equal(M.read(s).status, 'ok', id);
  }
});

test('Уроки проходятся своими же кнопками', () => {
  // Имя действия — это data-a кнопки на странице, иначе «Показать» её не найдёт.
  const page = fs.readFileSync(path.join(root, 'units/flow/index.html'), 'utf8') + fs.readFileSync(path.join(root, 'core/flow/ui.js'), 'utf8'),
    known = (q) => (q[0] === '#' ? page.includes('id="' + q.slice(1).split('=')[0] + '"') || q.startsWith('#c-') : page.includes('data-a="' + q + '"') || /dataset\.a = |setAttribute\('data-a'/.test(page) && ['two', 'cut', 'solid'].includes(q));
  for (const l of L) {
    let s = at(), look = 'solid';
    const ctx = () => { const r = M.read(s); return {
      s, r, M, H, v: H.view(s, r), look,
      fresh(o = {}, fault) {
        const { q = 2000, c = {}, lid = false, flap = false, ...rest } = o;
        s = Object.assign(at({ q, ...rest }, c), { lid, flap, failure: 'ok' });
        if (fault) F.set(s, fault, M);
        M.settle(s);
      },
    }; };
    const act = {
      lid: () => ((s.lid = !s.lid), s.lid || (s.flap = false)), flap: () => (s.flap = !s.flap), wp: () => M.protect(s, !s.wp),
      power: () => ((s.supply = s.supply > 0 ? 0 : 24), M.step(s, 0.001)), two: () => (look = look === 'two' ? 'solid' : 'two'), cut: () => (look = 'cut'), solid: () => (look = 'solid'),
      settle: () => M.settle(s),
    };
    const input = { slider: (v) => (s.q = +v), failure: (v) => F.set(s, v, M), tProc: (v) => (s.T = +v), supply: (v) => (s.supply = +v) };
    l.init(ctx());
    for (const [n, step] of l.steps.entries()) {
      const where = l.id + ' · шаг ' + (n + 1) + ' «' + step.t + '»';
      if (step.ask) { assert.ok(step.ask.o[step.ask.a] && step.ask.no && step.ask.o.length > 1, where); continue; }
      assert.ok(step.ok && !step.ok(ctx()), where + ': закрыт раньше действия');
      for (let k = 0; k < 400 && !step.ok(ctx()); k++) {
        const list = typeof step.path === 'function' ? step.path(ctx()) : step.path;
        for (const q of list) {
          assert.ok(known(q), where + ': на странице нет ' + q);
          const f = q.match(/^#([\w-]+)=(.*)$/);
          if (f) f[1].startsWith('c-') ? assert.ok(M.write(s, f[1].slice(2), f[2]).ok, where) : input[f[1]](f[2]);
          else if (q.startsWith('key:')) H.press(s, q.slice(4));
          else act[q]();
          if (step.ok(ctx())) break;
        }
        M.step(s, 0.1);
      }
      assert.ok(step.ok(ctx()), where + ', экран: ' + H.words(ctx().v));
    }
  }
  assert.equal(new Set(L.map((l) => l.id)).size, L.length);
});

test('Файлы стенда есть в кэше и на странице', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), html = fs.readFileSync(path.join(root, 'units/flow/index.html'), 'utf8');
  for (const f of fs.readdirSync(path.join(root, 'core/flow'))) assert.ok(sw.includes("'" + f + "'") && html.includes('core/flow/' + f), f);
  assert.ok(html.includes('10-FT-106') && html.includes('Не заменяет РЭ производителя'));
});
