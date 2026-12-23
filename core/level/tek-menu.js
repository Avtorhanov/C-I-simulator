/*
Меню местного индикатора ТЭКФЛЕКС по РЭ ГРВТ.407629.001, §2.5. Чистая логика без экрана.
ENT — вход и ввод, ESC — выход, «−» — вниз, «+» — вверх. В числе «−» выбирает разряд, «+» увеличивает цифру.
После правки ESC открывает окно сохранения: выбор «+»/«−», подтверждение ENT.
*/
const TekMenu = (() => {
  const M = typeof LevelModel === 'undefined' ? require('./model.js') : LevelModel;
  const mm = (v) => Math.round(v * 1000);
  // Пункт: [название, подпункты | {вид, get, set}]
  const num = (n, get, set, o = {}) => ({ kind: 'num', n, get, set, ...o });
  const list = (o, get, set) => ({ kind: 'list', o, get, set });
  const graph = (get, set) => ({ kind: 'graph', get, set });
  const units = ['мм', 'м', '%'];
  const second = ['Дальность продукта', 'Амплитуда 3'];
  const alarms = [['hi', '> 21 мА'], ['lo', '< 3,8 мА'], ['frz', 'Заморозить']];
  const setThr = (a, v) => Object.assign(a, { thr: v, auto: false });
  const tree = [
    ['Индикация', [
      ['Строка 1', list(['Перв. перем. (PV)', 'Втор. перем. (SV)'], (a) => a.ind.r1, (a, v) => (a.ind.r1 = v))],
      ['Ед. изм 1', list(units, (a) => a.ind.u1, (a, v) => (a.ind.u1 = v))],
      ['Строка 2', list(['Перв. перем. (PV)', 'Втор. перем. (SV)'], (a) => a.ind.r2, (a, v) => (a.ind.r2 = v))],
      ['Ед. изм 2', list(units.slice(0, 2), (a) => a.ind.u2, (a, v) => (a.ind.u2 = v))],
    ]],
    ['Настройка', [
      ['Тип зонда', { kind: 'info', t: () => 'Открытый' }],
      ['Режим работы', { kind: 'info', t: () => 'Уровень' }],
      ['L ЧЭ, мм', num(4, (a) => mm(a.L), (a, v) => (a.L = v / 1000), { min: 400, max: 3000 })],
      ['е, газа', { kind: 'info', t: () => '1,0' }],
      ['е, жидкости', num(2, (a) => a.eps, (a, v) => (a.eps = v), { min: 2, max: 99 })],
      ['Базовое смещение', num(4, (a) => mm(a.base), (a, v) => (a.base = v / 1000), { sign: true, min: -2000, max: 2000 })],
    ]],
    ['Переменные HART', [
      ['Перв. перем. (PV)', [
        ['Величина', { kind: 'info', t: () => 'Уровень' }],
        ['Диапазон', [
          ['Минимум', num(4, (a) => mm(a.l), (a, v) => (a.l = v / 1000), { min: 0, max: (a) => mm(a.h) - 100 })],
          ['Максимум', num(4, (a) => mm(a.h), (a, v) => (a.h = v / 1000), { min: (a) => mm(a.l) + 100, max: 3000 })],
        ]],
        ['Время демпфирования', num(2, (a) => Math.round(a.d), (a, v) => (a.d = v), { min: 0, max: 30 })],
        ['Ток аварии', list(alarms.map((x) => x[1]), (a) => alarms.findIndex((x) => x[0] === a.alarm), (a, v) => (a.alarm = alarms[v][0]))],
      ]],
      ['Втор. перем. (SV)', [['Величина', list(second, (a) => a.ind.sv, (a, v) => (a.ind.sv = v))]]],
    ]],
    ['Цифровой выход', [
      ['Сетевой адрес', num(3, (a) => a.ind.addr, (a, v) => (a.ind.addr = v), { min: 0, max: 255 })],
      ['HART интерфейс', { kind: 'info', t: () => 'Включён' }],
    ]],
    ['Рефлектограмма', [
      ['Порог уровня', [
        ['Ввести', num(4, (a) => a.thr, setThr, { min: 0, max: 8000 })],
        ['По графику', graph((a) => M.H - a.level, (a, d) => { const p = M.peaks(a).filter((x) => x.mv > 200).sort((x, y) => Math.abs(x.d - d) - Math.abs(y.d - d))[0]; if (p && Math.abs(p.d - d) < 0.12) setThr(a, Math.round(p.mv / 20) * 10); })],
      ]],
      ['Порог ГРС', { kind: 'info', t: () => '0 мВ' }],
      ['Порог КЗ', { kind: 'info', t: () => '0 мВ' }],
      ['Строб уровня', [
        ['Ввести', num(4, (a) => mm(a.hold), (a, v) => (a.hold = v / 1000), { min: 0, max: 2500 })],
        ['По графику', graph((a) => a.hold, (a, d) => (a.hold = d))],
      ]],
      ['Фильтр помех', [
        ['Начало', graph((a) => a.filter.from, (a, d) => M.teach(a, d, a.filter.to))],
        ['Конец', graph((a) => a.filter.to, (a, d) => M.teach(a, a.filter.from, d))],
      ]],
    ]],
    ['О приборе', [
      ['Информация', { kind: 'info', t: () => 'Учебная модель' }],
      ['Заводские настройки', { kind: 'cmd', t: 'Восстановить?', run: (a) => factory(a) }],
    ]],
  ];
  function prepare(a) {
    a.eps ??= 80;
    a.ind ??= { r1: 0, u1: 0, r2: 1, u2: 0, sv: 0, addr: 0 };
    a.menu ??= { path: null, cur: 0, echo: false, edit: null, ask: null };
    return a;
  }
  function factory(a) {
    const f = M.init('tekflex');
    for (const k of ['L', 'base', 'hold', 'thr', 'l', 'h', 'd', 'alarm']) a[k] = f[k];
    a.base = 0;
    a.l = 0;
    a.h = a.L;
    a.eps = 80;
    a.ind = null;
    prepare(a);
  }
  const at = (path) => path.reduce((t, i) => (i === undefined ? t : t[i][1]), tree);
  const digits = (node, v) => {
    const s = String(Math.abs(v)).padStart(node.n, '0').split('');
    return node.sign ? [v < 0 ? '−' : '+', ...s] : s;
  };
  const number = (ds) => (ds[0] === '−' ? -1 : 1) * +ds.filter((x) => /\d/.test(x)).join('');
  const lim = (x, a) => (typeof x === 'function' ? x(a) : x);
  function press(a, key) {
    prepare(a);
    const m = a.menu;
    m.msg = '';
    if (m.ask) {
      // Окно сохранения
      if (key === 'P' || key === 'M') m.ask.yes = !m.ask.yes;
      else if (key === 'ENT') {
        if (m.ask.yes) {
          m.ask.run();
          a.r = M.analyse(a);
          m.msg = 'Сохранено';
        }
        m.ask = m.edit = null;
      } else m.ask = null;
      return;
    }
    if (m.path === null) {
      if (key === 'ENT') Object.assign(m, { path: [], cur: 0 });
      else if (key !== 'ESC') m.echo = !m.echo;
      return;
    }
    const items = at(m.path),
      node = items[m.cur][1];
    if (!m.edit) {
      if (key === 'M') m.cur = (m.cur + 1) % items.length;
      else if (key === 'P') m.cur = (m.cur + items.length - 1) % items.length;
      else if (key === 'ESC') {
        if (!m.path.length) m.path = null;
        else m.cur = m.path.pop();
      } else if (Array.isArray(node)) {
        m.path.push(m.cur);
        m.cur = 0;
      } else if (node.kind === 'num') m.edit = { ds: digits(node, node.get(a)), i: node.sign ? 1 : 0 };
      else if (node.kind === 'list') m.edit = { v: node.get(a) };
      else if (node.kind === 'graph') m.edit = { d: Math.round(node.get(a) * 100) / 100, zoom: false };
      else if (node.kind === 'cmd') m.ask = { yes: false, t: node.t, run: () => node.run(a) };
      return;
    }
    const e = m.edit;
    if (key === 'ESC' && e.zoom) return (e.zoom = false), undefined;
    if (key === 'ESC') {
      if (node.kind === 'num') {
        const v = number(e.ds);
        if (v < lim(node.min, a) || v > lim(node.max, a)) {
          m.msg = 'Вне пределов ' + lim(node.min, a) + '…' + lim(node.max, a);
          return;
        }
        m.ask = { yes: true, t: 'Сохранить?', run: () => node.set(a, v) };
      } else m.ask = { yes: true, t: 'Сохранить?', run: () => node.set(a, node.kind === 'list' ? e.v : e.d) };
      return;
    }
    if (node.kind === 'num') {
      if (key === 'M') e.i = (e.i + 1) % e.ds.length;
      if (key === 'P') e.ds[e.i] = e.ds[e.i] === '+' ? '−' : e.ds[e.i] === '−' ? '+' : String((+e.ds[e.i] + 1) % 10);
    } else if (node.kind === 'list') {
      if (key === 'M') e.v = (e.v + 1) % node.o.length;
      if (key === 'P') e.v = (e.v + node.o.length - 1) % node.o.length;
    } else {
      const s = e.zoom ? 0.01 : 0.05;
      if (key === 'ENT') e.zoom = true;
      if (key === 'P') e.d = Math.min(3.2, Math.round((e.d + s) * 100) / 100);
      if (key === 'M') e.d = Math.max(0, Math.round((e.d - s) * 100) / 100);
    }
  }
  const status = (a) => ({ 0: 'OK', 3: '3 · стержень не подключён', 22: '22 · нет перехода газ–среда' })[M.code(a)];
  function row(a, which, unit) {
    const bad = M.code(a) !== 0;
    if (which === 0) return bad ? '— — —' : unit === 2 ? (100 * M.pct(a)).toFixed(1).replace('.', ',') + ' %' : unit ? a.pv.toFixed(3).replace('.', ',') + ' м' : mm(a.pv) + ' мм';
    if (a.ind.sv === 1) return a.r?.hit ? Math.round(a.r.hit.mv) + ' мВ' : '— мВ';
    return a.r?.d === undefined ? '— — —' : unit ? a.r.d.toFixed(3).replace('.', ',') + ' м' : mm(a.r.d) + ' мм';
  }
  // Что показывает экран: {screen, title, lines:[{t, v, on}], value…}
  function view(a) {
    prepare(a);
    const m = a.menu;
    if (m.path === null)
      return {
        screen: m.echo ? 'echo' : 'main',
        rows: [
          [m.path === null && a.ind.r1 === 0 ? 'Уровень' : second[a.ind.sv], row(a, a.ind.r1, a.ind.u1)],
          [a.ind.r2 === 0 ? 'Уровень' : second[a.ind.sv], row(a, a.ind.r2, a.ind.u2)],
        ],
        status: status(a),
      };
    const items = at(m.path),
      [name, node] = items[m.cur],
      parent = m.path.length ? at(m.path.slice(0, -1))[m.path.at(-1)][0] : 'Меню';
    if (m.ask) return { screen: 'ask', title: name, t: m.ask.t, yes: m.ask.yes };
    if (m.edit)
      return node.kind === 'num'
        ? { screen: 'num', title: name, ds: m.edit.ds, i: m.edit.i, msg: m.msg }
        : node.kind === 'list'
          ? { screen: 'list', title: name, v: node.o[m.edit.v] }
          : { screen: 'graph', title: name, d: m.edit.d, zoom: m.edit.zoom };
    const show = (n) => (n.kind === 'num' ? String(n.get(a)).replace('-', '−') : n.kind === 'list' ? n.o[n.get(a)] : n.kind === 'graph' ? mm(n.get(a)) + ' мм' : n.t && n.kind === 'info' ? n.t(a) : '');
    return { screen: 'menu', title: parent, msg: m.msg, lines: items.map(([t, n], j) => ({ t, v: Array.isArray(n) ? '›' : show(n), on: j === m.cur })) };
  }
  // Следующая клавиша к цели: names — путь по названиям, value — нужное значение. Для подсказок уроков
  function next(a, names, value) {
    prepare(a);
    const m = a.menu,
      goal = [];
    let t = tree;
    for (const n of names) {
      const i = t.findIndex((x) => x[0] === n);
      goal.push(i);
      t = t[i][1];
    }
    const node = t,
      where = m.path === null ? null : [...m.path, m.cur];
    const same = where && where.length === goal.length && goal.every((x, i) => x === where[i]);
    if (m.ask) return same ? (m.ask.yes ? 'ENT' : 'P') : 'ESC';
    if (m.edit) {
      if (!same) return m.edit.zoom ? 'ESC' : 'ESC';
      const e = m.edit;
      if (node.kind === 'num') {
        const want = digits(node, value);
        for (let k = 0; k < want.length; k++) {
          const i = (e.i + k) % want.length;
          if (e.ds[i] !== want[i]) return k ? 'M' : 'P';
        }
        return 'ESC';
      }
      if (node.kind === 'list') return e.v === value ? 'ESC' : e.v < value ? 'M' : 'P';
      return Math.abs(e.d - value) < (e.zoom ? 0.006 : 0.026) ? 'ESC' : e.d < value ? 'P' : 'M';
    }
    if (m.path === null) return 'ENT';
    if (!m.path.every((x, i) => x === goal[i]) || m.path.length >= goal.length) return 'ESC';
    const want = goal[m.path.length];
    if (m.cur !== want) {
      const n = at(m.path).length,
        down = (want - m.cur + n) % n;
      return down <= n / 2 ? 'M' : 'P';
    }
    return 'ENT';
  }
  return { press, view, next, prepare, tree, status };
})();
if (typeof module !== 'undefined') module.exports = TekMenu;
