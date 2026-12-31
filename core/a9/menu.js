/*
Экран преобразователя AML9 с тремя клавишами. Порядок — ТО LevelMag AML9 (A9 Systems, 03.2026), с. 20:
M по кругу: измерение → ZERO → SPAN → DAMP → DISP → FIX → измерение.
В ZERO, SPAN и DAMP: Z меняет цифру или место запятой, S переходит к следующему разряду, M записывает и ведёт дальше.
В DISP и FIX: S выбирает, M ведёт дальше. FIX: 3,8; 4; 8; 12; 16; 20; 22,8 мА.
Единица ZERO и SPAN в ТО не названа: на стенде это сантиметры шкалы. Подпись mA на экране — как на рисунке ТО.
*/
const A9Menu = (() => {
  const order = ['ZERO', 'SPAN', 'DAMP', 'DISP', 'FIX'],
    fixed = [3.8, 4, 8, 12, 16, 20, 22.8];
  const get = { ZERO: (a) => a.l / 10, SPAN: (a) => a.u / 10, DAMP: (a) => a.d };
  // Число на экране: четыре цифры и место запятой (сколько цифр после неё)
  const split = (v) => {
    const dot = v >= 100 ? 1 : 2;
    return { ds: String(Math.round(v * 10 ** dot)).padStart(4, '0').slice(-4).split('').map(Number), dot };
  };
  const value = (m) => Number(m.ds.join('')) / 10 ** m.dot;
  const text = (m) => (m.dot ? m.ds.slice(0, 4 - m.dot).join('') + '.' + m.ds.slice(4 - m.dot).join('') : m.ds.join(''));
  function enter(a, name) {
    a.menu = name ? { name, i: -1, ...(get[name] ? split(get[name](a)) : {}) } : null;
    a.fix = name === 'FIX' ? fixed[(a.menu.n = 0)] : null;
  }
  // Запись при выходе клавишей M. Неверное число не пишется
  function save(a) {
    const { name } = a.menu;
    if (a.menu.i < 0) return true;
    const v = Math.round(value(a.menu) * 100) / 100;
    if (name === 'DAMP') return v <= 99.99 && ((a.d = v), true);
    const mm = v * 10,
      [l, u] = name === 'ZERO' ? [mm, a.u] : [a.l, mm];
    if (u - l < 100 || u > 6000) return false;
    Object.assign(a, { l, u });
    return true;
  }
  function press(a, k) {
    const m = a.menu;
    if (k === 'M') {
      if (!m) return enter(a, order[0]);
      if (!save(a)) return void Object.assign(m, split(get[m.name](a)), { i: -1, bad: true });
      return enter(a, order[order.indexOf(m.name) + 1]);
    }
    if (!m) return;
    m.bad = false;
    if (m.name === 'DISP') return void (k === 'S' && (a.disp = a.disp === 'mA' ? '%' : 'mA'));
    if (m.name === 'FIX') return void (k === 'S' && (a.fix = fixed[(m.n = (m.n + 1) % fixed.length)]));
    if (k === 'S') m.i = (m.i + 1) % 5;
    else if (m.i < 0) m.i = 0;
    else if (m.i === 4) m.dot = (m.dot + 1) % 4;
    else m.ds[m.i] = (m.ds[m.i] + 1) % 10;
  }
  // Что рисовать: число, подпись слева, единица, полоса 0…1, номер мигающей цифры (4 — запятая)
  function view(a, M = A9Model) {
    const x = M.output(a),
      share = M.clamp((x - 4) / 16),
      num = (v) => v.toFixed(2);
    if (!a.menu) {
      if (a.disp === '%') return { v: num(a.lost ? 0 : 100 * share), cap: '', unit: '%', bar: share };
      return { v: num(x), cap: '', unit: 'mA', bar: share };
    }
    const m = a.menu;
    if (m.name === 'DISP') return { v: a.disp === '%' ? num(100 * share) : num(x), cap: 'DISP', unit: a.disp, bar: share };
    if (m.name === 'FIX') return { v: num(a.fix), cap: 'FIX', unit: 'mA', bar: share };
    return { v: text(m), cap: m.name, unit: 'mA', bar: m.name === 'SPAN' ? 1 : 0, on: m.i, bad: m.bad };
  }
  /* Следующая клавиша к цели для урока: next(a, 'SPAN', 60) — войти в пункт и набрать число; next(a, null) — вернуться в измерение.
     Возвращает 'M' | 'S' | 'Z' или '' — готово. */
  function next(a, name, want) {
    const m = a.menu;
    if (!name) return m ? 'M' : '';
    if (!m || m.name !== name) return 'M';
    if (name === 'DISP') return a.disp === want ? 'M' : 'S';
    if (name === 'FIX') return a.fix === want ? '' : 'S';
    if (get[name](a) === want && m.i < 0) return 'M';
    const goal = split(want),
      off = goal.ds.findIndex((d, i) => d !== m.ds[i]);
    if (off < 0 && m.dot === goal.dot) return 'M';
    const at = off < 0 ? 4 : off;
    return m.i === at ? 'Z' : m.i < 0 && at === 0 ? 'Z' : 'S';
  }
  return { order, fixed, press, view, next, enter };
})();
if (typeof module !== 'undefined') module.exports = A9Menu;
