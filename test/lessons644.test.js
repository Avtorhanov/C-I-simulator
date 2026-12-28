// Уроки 644 проходятся своими же шагами: стенд без браузера показывает меню, путь урока нажимает кнопки, модель проверяет условия.
const test = require('node:test'), assert = require('node:assert');
global.TempModel = require('../core/temp/model.js');
global.TrexHookup = require('../core/communicators/hookup.js');
const Trex644 = require('../core/communicators/pages644.js');
const Lessons = require('../core/communicators/lessons644.js');
const M = global.TempModel;

function bench() {
  const fields = {}, said = [];
  let s, p, plug;
  global.document = { getElementById: (k) => (k in fields ? { value: fields[k] } : null), addEventListener() {} };
  const btn = (a, t) => `<button data-a="${a}">${t}</button>`, F = (x, n = 2) => Number(x).toFixed(n), page = () => s.stack.at(-1);
  const h = {
    btn, item: (t, a) => btn(a, t), info: () => '', note: () => '', act: (t, a) => btn(a, t), form: (t) => t, inpt: (t, id, v) => (id in fields || (fields[id] = String(v)), `<input id="${id}">`), put: () => '', live: () => '', dial: () => '', icon: () => '', needle() {},
    F, s: () => s, p: () => p, pOf: () => p, page, loop: () => ({ i: amps() }), log() {}, render() {}, choose() {}, toast: (t) => said.push(t), press() {},
  };
  const amps = () => (p.ext || p.on ? M.read(s).mA : 0);
  plug = Trex644(h);
  s = plug.init();
  p = { ext: true };
  // Экран: общие страницы Trex, которые рисует ui.js, здесь только списком кнопок
  const buttons = () => {
    const own = ['connect', 'app', 'faults'].includes(page()) ? null : plug.body(page()),
      seen = own ? [...own.matchAll(/data-a="([^"]+)"/g)].map((x) => x[1]) : [];
    if (page() === 'app') return ['back', 'lext'];
    if (page() === 'faults') return ['back', 'rootmenu', 'rootservice', 'rootconfig', ...plug.faults().map((x) => 'flt:' + x[0])];
    if (page() === 'connect') {
      if (!s.lid) return ['lid', 'app'];
      return ['lid', 'dip', 'app', 'lead:red', 'lead:black', ...(taken ? TrexHookup.specs[644].pins.map((x) => 'pin:' + x.id) : []), ...(plug.mute() ? [] : ['online'])];
    }
    if (page() === 'rootmenu') return ['faults', 'app', 'disconnect', ...['overview', 'service', 'config'].map((x) => 'root' + x)];
    return [...seen, 'back', 'rootmenu', 'rootoverview', 'rootservice', 'rootconfig', ...(Object.keys(s.pend).length && page() !== 'tsend' ? ['snd'] : [])];
  };
  let taken = null;
  // Экран перерисовался: поле снова показывает значение прибора
  function press(a) {
    tap(a);
    for (const k in fields) delete fields[k];
  }
  function tap(a) {
    if (a === 'lid' || a === 'dip') return plug.touch(a);
    if (a.startsWith('lead:')) return (taken = a.slice(5));
    if (a.startsWith('pin:')) {
      s.leads[taken] = a.slice(4);
      taken = null;
      return (s.probes = TrexHookup.check(TrexHookup.specs[644], s.leads, p).probes);
    }
    if (a === 'online') return s.probes === 3 && p.ext && Object.assign(s, { online: true, stack: ['overview'] });
    if (a === 'lext') return Object.assign(p, { ext: !p.ext }), !p.ext && Object.assign(s, { online: false, stack: ['connect', 'app'] });
    if (a === 'disconnect') return Object.assign(s, { online: false, stack: ['connect'] });
    if (a.startsWith('flt:')) return plug.fault(a.slice(4));
    if (plug.action(a, { number: (k) => Number(String(fields[k]).replace(',', '.')), fail: (t) => said.push('ОШИБКА ' + t) })) return;
    if (a === 'back') return s.stack.length > 1 && s.stack.pop();
    if (a.startsWith('root')) return (s.stack = [a === 'rootmenu' ? a : a.slice(4)]);
    s.stack.push(a);
  }
  const ctx = () => ({
    s, p, P: [0, 0, 0, p], page: page(), loop: { i: amps() }, TempModel: M, hooked: !!s.lid,
    fresh(j, f) {
      assert.equal(j, 3);
      s = plug.init();
      p = { ext: true, on: false, cut: 0, dev: true, wires: 'hart' };
      Object.assign(s, { leads: TrexHookup.on(), probes: 3 });
      for (const k of [f || []].flat()) plug.fault(k);
      return s;
    },
  });
  const val = (v) => (typeof v === 'function' ? v(ctx()) : v);
  function hint(step) {
    let best = null;
    const now = buttons();
    for (const q of val(step.path) || []) {
      const f = q.match(/^#([\w-]+)=(.*)$/);
      if (f) {
        if (f[1] === 'slider') {
          if (String(s.T) !== f[2]) return () => (s.T = +f[2]);
        } else if (now.length && new RegExp(`id="${f[1]}"`).test(plug.body(page()) || '') && fields[f[1]] !== f[2]) return () => (fields[f[1]] = f[2]);
      } else if (now.includes(q)) best = () => press(q);
    }
    return best;
  }
  return {
    walk(l) {
      l.init(ctx());
      for (const [n, step] of l.steps.entries()) {
        const where = l.id + ' · шаг ' + (n + 1);
        assert.ok(val(step.t), where);
        if (step.ask) {
          assert.ok(step.ask.o[step.ask.a] && step.ask.no && step.ask.o.length > 1, where);
          continue;
        }
        if (!step.ok) continue;
        assert.ok(!step.ok(ctx()), where + ': закрыт раньше действия');
        let k = 0;
        for (; k < 1500 && !step.ok(ctx()); k++) {
          if (k % 5 === 0) hint(step)?.();
          if (step.ok(ctx())) break;
          plug.advance(s, 0.05);
        }
        assert.ok(step.ok(ctx()), where + ': «' + val(step.t) + '», экран ' + page() + ', ' + said.slice(-2).join(' | '));
      }
      return ctx();
    },
  };
}

// Питание от Trex идёт через мастер подключения из ui.js, его проверяет e2e
for (const l of Lessons.filter((x) => x.id !== 't-bench')) test('урок 644 «' + l.t + '»', () => void bench().walk(l));

test('уроки 644: свой раздел, разные id, короткие названия', () => {
  assert.equal(new Set(Lessons.map((l) => l.id)).size, Lessons.length);
  assert.ok(Lessons.length >= 20 && Lessons.every((l) => l.g === '7 · Преобразователь температуры 644' && l.goal && l.end && l.t.length < 50));
});

test('после урока прибор в рабочем состоянии', () => {
  const end = (id) => bench().walk(Lessons.find((l) => l.id === id));
  let c = end('t-alarm');
  assert.equal(c.s.levels.loA, 3.75);
  assert.equal(c.s.alarm, 'L');
  c = end('t-dac');
  assert.ok(Math.abs(c.loop.i - 10.4) < 0.01);
  c = end('t-off');
  assert.equal(c.s.s[1].on, false);
  c = end('t-calc');
  assert.deepEqual([c.s.pv, c.s.lrv, c.s.urv], ['FIRST', 0, 300]);
});
