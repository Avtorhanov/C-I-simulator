// Каждый урок Trex по ADL9 и AML9 проходится по своим подсказкам: кнопка есть на экране, шаг закрывается после действия, а не раньше.
const test = require('node:test'), assert = require('node:assert');
const M = require('../core/a9/model.js'), HartModel = require('../core/communicators/model.js'), TrexHookup = require('../core/communicators/hookup.js');
Object.assign(globalThis, { A9Model: M, HartModel, TrexHookup });
const TrexA9 = require('../core/communicators/pagesA9.js'), Lessons = require('../core/communicators/lessonsA9.js');

const btn = (a, t) => `<button data-a="${a}">${t}</button>`;
function bench() {
  let s, plug, taken, fields = {};
  const said = [];
  const page = () => s.stack.at(-1), amps = () => (s ? HartModel.amps(s, M.output(s)) : 0);
  const tools = {
    btn, item: (t, a, v = '') => btn(a, t + v), info: (t, v) => `<i>${t} ${v}</i>`, note: (t) => t, act: (t, a) => btn(a, t), form: (t) => t, live: (k) => `[${k}]`, put: (t, k) => `${t} [${k}]`,
    inpt: (t, id, v) => `<input id="${id}" value="${v}">`, icon: () => '', F: (x, n = 2) => Number(x).toFixed(n),
    s: () => s, page, loop: () => ({ i: amps() }), log: (t) => said.push(t), render() {}, choose() {}, toast: (t) => said.push(t),
  };
  const plugs = { 6: TrexA9(tools, 'adl9'), 7: TrexA9(tools, 'aml9') };
  globalThis.document = { getElementById: (id) => ({ value: fields[id] ?? '' }) };
  // Общие страницы ui.js: подстройка тока, отказы, подключение
  function shown() {
    if (!s.online) return ['red', 'black'].map((c) => btn('lead:' + c, c)).join('') + (taken ? btn('pin:plus', '') + btn('pin:minus', '') : '') + btn('online', 'HART');
    const n = s.dt?.n || 0;
    const common = page() === 'dactrim' ? (n === 0 ? btn('dt0', '') : n < 3 ? '<input id="ref">' + btn('dt' + n, '') : btn('dtc4', '') + btn('dtc20', '') + btn('dtend', '')) : page() === 'menu' ? btn('faults', '') : page() === 'faults' ? plug.faults().map(([k, t]) => btn('flt:' + k, t)).join('') : null;
    return ['menu', 'overview', 'service', 'config'].map((k) => btn('root' + k, k)).join('') + (s.stack.length > 1 ? btn('back', '') : btn('disconnect', '')) + (plug.changed() && page() !== 'tsend' ? btn('snd', '') : '') + (common ?? plug.body(page()) ?? '');
  }
  const has = (a) => shown().includes(`data-a="${a}"`);
  function press(a) {
    if (a.startsWith('lead:')) return (taken = a.slice(5));
    if (a.startsWith('pin:')) {
      s.leads[taken] = a.slice(4);
      taken = null;
      return (s.probes = TrexHookup.check(TrexHookup.specs[plug.key], s.leads).probes);
    }
    if (a === 'online') return s.probes === 3 && Object.assign(s, { online: true, stack: ['overview'] });
    if (a === 'disconnect') return Object.assign(s, { online: false, stack: ['connect'] });
    if (a.startsWith('flt:')) return plug.fault(a.slice(4));
    const number = (k) => Number(String(fields[k]).replace(',', '.'));
    if (plug.action(a, { number, fail: (t) => said.push('ОШИБКА ' + t) })) return void (fields = {});
    if (a === 'back') return s.stack.pop();
    if (a.startsWith('root')) return (s.stack = [a.slice(4)]);
    if (/^ma\d/.test(a) || a === 'other') return (s.fix = a === 'other' ? number('ma') : +a.slice(2));
    if (a === 'end') return (s.fix = null);
    if (a === 'dt0') return Object.assign(s, { dt: { n: 1 }, fix: 4 });
    if (a === 'dt1') return Object.assign(s, { dt: { n: 2, m4: number('ref') }, fix: 20 }), (fields = {});
    if (a === 'dt2') return assert.ok(HartModel.analogTrim(s, s.dt.m4, number('ref'))), Object.assign(s, { dt: { n: 3 }, fix: 4 });
    if (a.startsWith('dtc')) return (s.fix = +a.slice(3));
    if (a === 'dtend') return Object.assign(s, { dt: null, fix: null });
    s.stack.push(a);
  }
  const ctx = () => ({
    s, page: s ? page() : '', loop: { i: amps() }, A9Model: M,
    fresh(j, f) {
      plug = plugs[j];
      s = Object.assign(plug.init(), { leads: TrexHookup.on(), probes: 3 });
      if (f) plug.fault(f);
      return s;
    },
  });
  const val = (v) => (typeof v === 'function' ? v(ctx()) : v);
  // То же правило, что в core/course.js: самый глубокий видимый пункт пути
  function hint(step) {
    let best = null;
    for (const q of val(step.path) || []) {
      const f = q.match(/^#([\w-]+)=(.*)$/);
      if (f?.[1] === 'slider') {
        if (String(s.h) !== f[2]) best = () => (s.h = +f[2]);
      } else if (f) {
        if (shown().includes(`id="${f[1]}"`) && fields[f[1]] !== f[2]) return () => (fields[f[1]] = f[2]);
      } else if (has(q)) best = () => press(q);
    }
    return best;
  }
  return {
    get s() { return s; }, get plug() { return plug; }, said, press, fields: () => fields, ctx, shown,
    walk(l) {
      s = M.init('adl9');
      l.init(ctx());
      for (const [n, step] of l.steps.entries()) {
        const where = l.id + ' · шаг ' + (n + 1);
        assert.ok(val(step.t), where);
        if (step.ask) assert.ok(step.ask.o[step.ask.a] && step.ask.no && step.ask.o.length > 1, where);
        if (step.ask || !step.ok) continue;
        assert.ok(!step.ok(ctx()), where + ': закрыт раньше действия');
        for (let k = 0; k < 1500 && !step.ok(ctx()); k++) {
          if (k % 5 === 0) hint(step)?.();
          if (!step.ok(ctx())) plug.advance(s, 0.05);
        }
        assert.ok(step.ok(ctx()), where + ': «' + val(step.t) + '», экран ' + page() + ', ' + said.slice(-2).join(' | '));
      }
    },
  };
}
for (const l of Lessons) test('урок «' + l.t + '»', () => bench().walk(l));

test('диапазон уходит одной записью, перевёрнутый прибор не принимает', () => {
  const b = bench();
  b.ctx().fresh(6);
  b.s.stack = ['overview', 'grange'];
  for (const [k, v] of [['lrv', '500'], ['urv', '400']]) {
    b.press('e:' + k);
    b.fields().tv = v;
    b.press('tok');
  }
  assert.ok(b.plug.changed() && b.s.l === 0 && b.s.u === 600);
  b.press('snd');
  b.press('sgo');
  assert.ok(b.s.no && b.s.l === 0, 'прибор отказал');
  b.press('sdrop');
  assert.ok(!b.plug.changed());
});

test('каждый экран общего описания собирается у обоих приборов', () => {
  for (const j of [6, 7]) {
    const b = bench();
    b.ctx().fresh(j);
    for (const k of Object.keys(b.plug.pages).concat('overview', 'config', 'service', 'vars', 'id', 'comm', 'alerts', 'loop')) {
      const t = b.plug.body(k);
      assert.ok(t && !/undefined|NaN|null/.test(t), k);
      for (const [, key] of t.matchAll(/\[(\w+)\]/g)) assert.ok(key === 'meter' || b.plug.vals()[key] !== undefined, k + ' ' + key);
    }
    assert.equal(b.plug.body('menu'), null);
  }
});

test('состояние: сигнал магнита пропал — отказ, застрявший поплавок прибор не видит', () => {
  const b = bench();
  b.ctx().fresh(7, 'magnet');
  b.plug.advance(b.s, 0.5);
  assert.equal(b.plug.status(), 'Failure');
  b.plug.fault('stick');
  b.plug.advance(b.s, 0.5);
  assert.equal(b.plug.status(), 'Good');
});
