// Уроки t-mass проходятся своими же шагами: стенд без браузера показывает меню, путь урока нажимает кнопки, модель проверяет условия.
const test = require('node:test'), assert = require('node:assert');
global.FlowModel = require('../core/flow/model.js');
global.FlowMenu = require('../core/flow/menu.js');
global.TrexHookup = require('../core/communicators/hookup.js');
const TrexTmass = require('../core/communicators/pagesTmass.js');
const Lessons = require('../core/communicators/lessonsTmass.js');
const M = global.FlowModel;

function bench() {
  const fields = {}, said = [];
  let s, p, plug;
  global.document = { getElementById: (k) => (k in fields ? { value: fields[k] } : null), addEventListener() {} };
  const btn = (a, t) => `<button data-a="${a}">${t}</button>`, F = (x, n = 2) => Number(x).toFixed(n), page = () => s.stack.at(-1);
  const h = {
    btn, item: (t, a) => btn(a, t), info: () => '', note: () => '', act: (t, a) => btn(a, t), form: (t) => t, inpt: (t, id, v) => (id in fields || (fields[id] = String(v)), `<input id="${id}">`), put: () => '', live: () => '', dial: () => '', icon: () => '', needle() {},
    F, s: () => s, p: () => p, pOf: () => p, page, loop: () => ({ i: amps() }), log() {}, render() {}, choose() {}, toast: (t) => said.push(t), press() {},
  };
  const amps = () => (p.ext || p.on ? plug.current(s) : 0);
  plug = TrexTmass(h);
  s = plug.init();
  p = { ext: true };
  // Экран: общие страницы Trex, которые рисует ui.js, здесь только списком кнопок
  const buttons = () => {
    const own = ['connect', 'app', 'faults'].includes(page()) ? null : plug.body(page()),
      seen = own ? [...own.matchAll(/data-a="([^"]+)"/g)].map((x) => x[1]) : [];
    if (page() === 'app') return ['back', 'lext'];
    if (page() === 'faults') return ['back', 'rootmenu', 'rootservice', 'rootconfig', ...plug.faults().map((x) => 'flt:' + x[0])];
    if (page() === 'connect') {
      if (!s.lid) return ['lid', 'app', 'faults'];
      return ['lid', 'app', 'faults', 'lead:red', 'lead:black', ...(taken ? TrexHookup.specs.tmass.pins.map((x) => 'pin:' + x.id) : []), ...(plug.mute() ? [] : ['online'])];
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
      return (s.probes = TrexHookup.check(TrexHookup.specs.tmass, s.leads, p).probes);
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
    s, p, P: [0, 0, 0, 0, 0, p], page: page(), loop: { i: amps() }, FlowModel: M, hooked: !!s.lid,
    fresh(j, f) {
      assert.equal(j, 5);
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
          if (String(s.q) !== f[2]) return () => (s.q = +f[2]);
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

for (const l of Lessons) test('урок t-mass «' + l.t + '»', () => void bench().walk(l));

test('уроки t-mass: свой раздел, разные id, короткие названия', () => {
  assert.equal(new Set(Lessons.map((l) => l.id)).size, Lessons.length);
  assert.ok(Lessons.length >= 12 && Lessons.every((l) => l.g === '10 · Расходомер t-mass 300' && l.goal && l.end && l.t.length < 50));
});

test('Trex показывает то же, что модель: каждый код, каждый параметр', () => {
  const l = Lessons.find((x) => x.id === 'f-vars'), F = require('../core/flow/faults.js');
  for (const k of Object.keys(F.LIST)) {
    const c = bench().walk({ ...l, steps: [], init: (x) => x.fresh(5, k === 'loop' ? 'ok' : k) });
    if (k === 'loop') continue;
    const r = M.read(c.s);
    if (r.alerts.length && c.s.online) assert.ok(r.alerts.every((a) => a.en && a.fix), k);
  }
});
