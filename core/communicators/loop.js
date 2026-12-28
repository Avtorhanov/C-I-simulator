/*
Приложение «Диагностика токовой петли» коммуникатора Trex (руководство пользователя, гл. 4).
Петля стенда: источник РСУ 24 В, 250 Ом, шкаф — 20 Ом — коробка — 20 Ом — прибор.
Питание с клемм HART + pwr: 22,9 В без нагрузки, внутренние 289 Ом (16,4 В при 22,5 мА).
Отказ в питании при напряжении на клеммах от 8 В, источник тока 3,5–22,5 мА.
*/
const TrexLoop = (() => {
  const EXT = 24,
    R = 250,
    RUN = 20,
    V0 = 22.9,
    RI = 289,
    MIN = 10.5;
  const points = ['cab', 'box', 'dev'];
  const init = () => ({
    ext: true, // внешнее питание петли
    dev: true, // прибор подключён к петле
    wires: 'hart', // гнёзда Trex: hart, pwr, ma, none
    point: 'dev',
    cut: null, // обрыв: 1 — шкаф…коробка, 2 — коробка…прибор
    on: false, // питание петли от коммуникатора
    src: null, // задатчик, мА
    goal: null,
    ramp: 0,
    step: 0.1,
    trip: '',
    wrong: false, // красный щуп на «−», важно только при питании от Trex
  });
  // want — ток прибора-датчика; для позиционера датчика нет, want = null и ток задаёт РСУ (dcs)
  function solve(p, want, dcs = 4) {
    const r = { v: 0, i: 0, powered: false, dcs: 0, points: [0, 0, 0] };
    const at = points.indexOf(p.point);
    if (p.on) {
      // Коммуникатор у прибора питает его сам, внешнего источника нет
      // Щупы перепутаны (hookup.js): прибор питания не получает
      if (p.wrong) return { ...r, v: V0 };
      const i = p.src ?? (p.dev ? (want ?? 0) : 0);
      r.i = i;
      r.v = Math.max(0, V0 - (RI * i) / 1000);
      r.powered = p.dev && r.v > MIN;
      return r;
    }
    const alive = (n) => p.ext && !(p.cut === 1 && n > 0) && !(p.cut === 2 && n > 1);
    let i = 0;
    if (p.dev && alive(2)) i = want ?? dcs;
    else if (!p.dev && p.src != null && p.wires === 'hart' && alive(at)) i = p.src;
    r.i = i;
    r.dcs = i;
    r.powered = p.dev && alive(2);
    r.points = points.map((_, n) => (alive(n) ? EXT - ((R + RUN * n) * i) / 1000 : 0));
    r.v = r.points[at];
    return r;
  }
  // Что видно на экране: напряжение на клеммах HART, ток на клеммах мА, оба — при питании петли
  function reading(p, r) {
    if (p.wires === 'none') return { v: null, i: null };
    if (p.wires === 'ma') return { v: null, i: p.point === 'dev' ? r.i : null };
    if (p.wires === 'pwr') return { v: r.v, i: p.on ? r.i : null };
    return { v: r.v, i: p.src != null ? r.i : null };
  }
  function power(p, r) {
    if (p.on) {
      p.on = false;
      p.src = p.goal = null;
      return '';
    }
    if (p.wires !== 'pwr') return 'Переставьте провода на клеммы HART + pwr';
    if (r.v >= 8) return 'Питание не подано: на клеммах уже ' + r.v.toFixed(1).replace('.', ',') + ' В';
    if (!p.dev) return 'Прибор не подключён к проводам';
    p.on = true;
    return '';
  }
  function source(p, tx) {
    if (p.src != null) {
      p.src = p.goal = null;
      return '';
    }
    if (p.on && tx) return 'Ток задаёт сам датчик. Для проверки входа РСУ отключите его от петли';
    if (!p.on && p.wires !== 'hart') return 'Нужны клеммы HART при внешнем питании или HART + pwr с питанием петли';
    if (!p.on && !p.ext) return 'В петле нет питания';
    if (!p.on && p.dev) return tx ? 'Датчик сам держит ток. Отключите его от петли' : 'Ток задаёт РСУ. Отключите её и подайте питание петли';
    p.src = p.goal = 4;
    return '';
  }
  function set(p, mA) {
    if (!(mA >= 3.5 && mA <= 22.5)) return 'Задатчик работает от 3,5 до 22,5 мА';
    p.goal = Math.round(mA * 100) / 100;
    if (!p.ramp) p.src = p.goal;
    return '';
  }
  function step(p, dt) {
    if (p.src == null || p.src === p.goal) return;
    const d = p.goal - p.src,
      s = p.ramp ? (16 / p.ramp) * dt : Infinity;
    p.src = Math.abs(d) <= s ? p.goal : p.src + Math.sign(d) * s;
  }
  function advance(p, seconds) {
    while (seconds > 1e-9) {
      const dt = Math.min(0.001, seconds);
      step(p, dt);
      seconds -= dt;
    }
  }
  return { init, solve, reading, power, source, set, advance, points, EXT, R, RUN, V0, RI };
})();
if (typeof module !== 'undefined') module.exports = TrexLoop;
