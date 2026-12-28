/*
Волноводные (рефлекс-) уровнемеры: Rosemount 5300 и ТЭКФЛЕКС. Метры, милливольты, секунды.
Дальность D = H − уровень. Уровень = заданная высота резервуара − измеренная дальность.
Амплитуда эхосигнала: U = 8000·r·e^(−0,1·D), r = (√ε − 1)/(√ε + 1). Масштаб 8000 мВ и затухание учебные.
Правила порога 5300 — РЭ 00809-0107-4530, прил. C: ≈ 1/3 самого слабого эха, не ниже 700 мВ на 0–6 м, запас 500 мВ.
Токи 5300: насыщение 3,9/20,8, авария 3,75/21,75 мА. ТЭКФЛЕКС: авария 3,2/22,5 мА, коды состояния по §2.4.17.
*/
const LevelModel = (() => {
  const clamp = (v, l = 0, h = 1) => Math.min(h, Math.max(l, v));
  const H = 3,
    L = 2.9;
  const products = {
    water: { name: 'Вода', eps: 80 },
    acid: { name: 'Спирт', eps: 6 },
    oil: { name: 'Нефтепродукт', eps: 2.2 },
  };
  // Диапазоны ДП из табл. E-8 и автоматические пороги стенда
  const ranges = [
    ['1.4–1.9', 700],
    ['1.9–2.5', 700],
    ['2.5–4', 700],
    ['4–10', 1000],
    ['>10', 1800],
  ];
  const faults = {
    ok: 'Без отказа',
    weak: 'Продукт сменился',
    false: 'Помеха от патрубка',
    probe: 'Зонд не подключён',
    shift: 'Сдвиг дальности +40 мм',
    height: 'Неверная высота резервуара',
    dac: 'Погрешность токового выхода',
  };
  // Исполнения 5300: зонд, присоединение, место монтажа. Пределы — РЭ, табл. A-6 и разделы A.3.7, 3.2.5
  const mounts = {
    rod: { name: 'Стержень', note: 'Жёсткий одинарный зонд Ø8 мм на фланце. Длина 0,4–3 м, вязкость до 8000 сП.' },
    chamber: { name: 'Камера', note: 'Выносная камера с жёстким зондом и центрирующим диском. Верхний ввод не ближе 500 мм от фланца, UNZ 350 мм.' },
    rope: { name: 'Трос', note: 'Гибкий одинарный зонд Ø4 мм с грузом Ø22 × 140 мм на резьбе NPT. Длина 1–50 м.' },
    coax: { name: 'Коаксиал', note: 'Коаксиальный зонд, исполнение HTHP. Не чувствует патрубок и стенку. Длина 0,4–6 м, вязкость до 500 сП, налипание не допускается.' },
  };
  // В камере 4 и 20 мА стоят на вводах: 0,3 и 2,5 м
  function setMount(a, k) {
    a.mount = k;
    a.cl = a.level;
    a.valves = { low: { open: true, u: 1 }, up: { open: true, u: 1 } };
    Object.assign(a, k === 'chamber' ? { l: 0.3, h: 2.5, hold: 0.35 } : { l: 0.2, h: 2.6, hold: 0 });
    a.r = analyse(a);
  }
  /*
  Отсечные вентили камеры. Уровень в камере a.cl следует за ёмкостью, только когда открыты оба: продукт идёт через нижний,
  газ через верхний. Закрыт любой — уровень заперт: сжатие газа над продуктом не считаем. Ход 1,2 с и время выравнивания 0,5 с учебные.
  */
  const STROKE = 1.2,
    EQUAL = 0.5;
  function setValve(a, k, open, instant = false) {
    const v = a.valves[k];
    v.open = open;
    if (instant) v.u = open ? 1 : 0;
  }
  const locked = (a) => a.mount === 'chamber' && !(a.valves.low.open && a.valves.up.open);
  // Уровень на зонде: в камере или в ёмкости
  const seen = (a) => (a.mount === 'chamber' ? a.cl : a.level);
  function stepValves(a, dt) {
    if (a.mount !== 'chamber') return;
    for (const v of Object.values(a.valves)) v.u = v.open ? Math.min(1, v.u + dt / STROKE) : Math.max(0, v.u - dt / STROKE);
    const gap = a.level - a.cl,
      pass = Math.min(a.valves.low.u, a.valves.up.u);
    if (gap && pass) a.cl = Math.abs(gap) < 1e-4 ? a.level : a.cl + gap * (1 - Math.exp((-dt * pass) / EQUAL));
  }
  function init(kind = '5300') {
    const tek = kind === 'tekflex';
    return {
      i: tek ? 3 : 2,
      kind,
      tag: tek ? 'LT-302' : 'LT-301',
      online: true,
      probes: 3,
      stack: ['overview'],
      events: [],
      protected: false,
      t: 0,
      // Стенд
      level: 1.4,
      cl: 1.4,
      valves: { low: { open: true, u: 1 }, up: { open: true, u: 1 } },
      mount: 'rod',
      product: 'water',
      fault: 'ok',
      obstacle: null,
      noProbe: false,
      shift: 0,
      // Настройки прибора
      H,
      L,
      base: tek ? L - H : 0,
      hold: tek ? 0.15 : 0,
      dc: 4,
      thr: 1800,
      auto: true,
      atc: null,
      // Фильтр помех ТЭКФЛЕКС: границы и отражения, запомненные внутри них
      filter: { from: 0.15, to: 2.75, mask: [] },
      cd: 0,
      l: 0.2,
      h: 2.6,
      d: 2,
      alarm: 'hi',
      fix: null,
      dac: { z: 0, g: 1 },
      trim: { z: 0, g: 1 },
      // Тип зонда, монтаж, объём, подстройка ближней зоны и расчёт по концу зонда
      ptype: 'rs',
      mnt: 'unknown',
      mid: 0,
      mh: 0,
      vol: { type: 'none', w: 2, len: 3, add: 0 },
      tnz: false,
      pep: { on: false, dc: 2.2 },
      pv: 1.4,
      held: 12,
    };
  }
  const log = (a, t) => {
    a.events.unshift(t);
    a.events.length = Math.min(25, a.events.length);
  };
  // Настоящие высота ёмкости и длина зонда. Свои есть у второго прибора (копирование настроек), иначе — размеры стенда
  const depth = (a) => a.tank?.H ?? H,
    rod = (a) => a.tank?.L ?? L;
  const refl = (eps) => (Math.sqrt(eps) - 1) / (Math.sqrt(eps) + 1);
  const amp = (eps, d) => 8000 * refl(eps) * Math.exp(-0.1 * d);
  // Пики эхограммы: d — измеренная прибором дальность от привалочной плоскости
  function peaks(a) {
    if (a.noProbe) return [{ k: 'ref', d: 0, mv: 6200 }];
    const list = [{ k: 'ref', d: 0, mv: -4200 }],
      off = a.shift + a.cd,
      H = depth(a),
      L = rod(a);
    const masked = (d) => a.filter.mask.some((x) => Math.abs(x - d) < 0.06);
    // Коаксиальный зонд не видит предметы снаружи трубы (РЭ, табл. выбора зонда, §2.5)
    if (a.obstacle && a.mount !== 'coax' && a.obstacle.d < H - seen(a))
      list.push({ k: 'false', d: a.obstacle.d + off, mv: masked(a.obstacle.d + off) ? 60 : a.obstacle.mv * (a.tnz && a.obstacle.d < NEAR ? 0.15 : 1) });
    const d = H - seen(a);
    if (d < L) list.push({ k: 'surface', d: d + off, mv: amp(products[a.product].eps, d) * (masked(d + off) ? 0.1 : 1) });
    // Конец стержня виден под слабым отражателем и в пустом резервуаре
    const share = d < L ? 1 - refl(products[a.product].eps) ** 2 : 1,
      slow = d < L ? Math.sqrt(products[a.product].eps) : 1,
      end = d < L ? d + (L - d) * slow : L;
    if (end < 4.4) list.push({ k: 'end', d: end + off, mv: -3000 * share * Math.exp(-0.1 * end) });
    return list;
  }
  // Порог на дальности d: общий и, после обучения, поднятый над помехами
  const threshold = (a, d) =>
    Math.max(a.thr, ...(a.atc || []).filter((p) => Math.abs(p.d - d) < 0.14).map((p) => p.mv + 500));
  function analyse(a) {
    const list = peaks(a);
    if (a.boot > 0) return { status: 'boot', list };
    if (a.noProbe) return { status: 'probe', list };
    const H = depth(a),
      L = rod(a);
    const hit = list.find((p) => p.mv > 0 && p.d >= a.hold && p.mv > threshold(a, p.d));
    if (hit) return { status: 'ok', hit, d: hit.d, list };
    // Пустой резервуар 5300 узнаёт по отражению от конца зонда там, где его ждёт: у Probe Length. Допуск 0,1 м учебный
    if (H - seen(a) >= L && (a.kind === 'tekflex' || Math.abs(a.L - L) <= 0.1)) return { status: 'empty', d: L + a.shift + a.cd, list };
    if (H - seen(a) + a.shift + a.cd < a.hold) return { status: 'full', d: a.hold, list };
    const d = projected(a, list);
    if (d !== undefined) return { status: 'ok', d, pep: true, list };
    return { status: 'lost', list };
  }
  /*
  Probe End Projection (РЭ 00809-0100-4530, прил. C.3): поверхности не видно, но виден конец зонда. В продукте импульс идёт
  медленнее, поэтому конец кажется дальше: D' = d + (L − d)·√ДП. Отсюда d = (L·√ДП − D') / (√ДП − 1).
  */
  function projected(a, list) {
    const end = a.pep?.on && list.find((p) => p.k === 'end');
    if (!end) return;
    const n = Math.sqrt(a.pep.dc);
    return n > 1.05 ? clamp((a.L * n - end.d) / (n - 1), 0, a.L) : undefined;
  }
  // Trim Near Zone гасит постоянную помеху в пределах 1 м от фланца. Нужен продукт ниже этой зоны (РЭ, §7.9.1)
  const NEAR = 1;
  function trimNear(a) {
    const d = depth(a) - seen(a);
    if (a.mount === 'coax') return 'Для коаксиального зонда Trim Near Zone недоступна';
    if (d >= rod(a)) return 'В резервуаре должен быть продукт';
    if (d < NEAR) return 'Опустите уровень: продукт должен быть ниже 1 м от фланца';
    a.tnz = true;
    return '';
  }
  // Объём по типовой форме (РЭ, прил. B.2.4): w — диаметр, len — высота или длина без днищ, add — Volume Offset. Метры, м³
  const shapes = { none: 'None', vcyl: 'Vertical Cylinder', hcyl: 'Horizontal Cylinder', vbul: 'Vertical Bullet', hbul: 'Horizontal Bullet', sph: 'Sphere' };
  function volume(a, level = a.pv) {
    const { type, w, len, add } = a.vol || {};
    if (!type || type === 'none') return null;
    const R = w / 2,
      ball = (h) => ((h = clamp(h, 0, w)), Math.PI * h * h * (R - h / 3)),
      part = (h) => ((h = clamp(h, 0, w)), R * R * Math.acos((R - h) / R) - (R - h) * Math.sqrt(Math.max(0, 2 * R * h - h * h)));
    const v = {
      vcyl: () => Math.PI * R * R * clamp(level, 0, len),
      hcyl: () => part(level) * len,
      vbul: () => ball(Math.min(level, R)) + Math.PI * R * R * clamp(level - R, 0, len) + (level > R + len ? ball(level - len) - ball(R) : 0),
      hbul: () => part(level) * len + ball(level),
      sph: () => ball(level),
    }[type]();
    return v + add;
  }
  const levelOf = (a, d) => (a.kind === 'tekflex' ? a.L - (d + a.base) : a.H - d);
  const valid = (r) => r.d !== undefined;
  const pct = (a) => (a.pv - a.l) / (a.h - a.l);
  const limits = (a) =>
    a.kind === 'tekflex' ? { lo: 3.8, hi: 20.8, alo: 3.2, ahi: 22.5 } : { lo: 3.9, hi: 20.8, alo: 3.75, ahi: 21.75 };
  // Цифровое значение аналогового выхода, мА
  function output(a) {
    if (a.fix != null) return a.fix;
    const m = limits(a);
    if (!valid(a.r || (a.r = analyse(a)))) return a.alarm === 'hi' ? m.ahi : a.alarm === 'lo' ? m.alo : a.held;
    return clamp(4 + 16 * pct(a), m.lo, m.hi);
  }
  function step(a, dt) {
    stepValves(a, dt);
    // Перезапуск: пока прибор стартует, выход стоит на токе аварии
    if (a.boot > 0) a.boot -= dt;
    a.r = analyse(a);
    a.t += dt;
    if (!valid(a.r)) return;
    const want = clamp(levelOf(a, a.r.d), -1, 6);
    a.pv = a.d > 0 ? want + (a.pv - want) * Math.exp(-dt / a.d) : want;
    a.held = output(a);
  }
  function advance(a, seconds) {
    while (seconds > 1e-9) {
      const dt = Math.min(0.001, seconds);
      step(a, dt);
      seconds -= dt;
    }
  }
  function setFault(a, k) {
    a.fault = k;
    a.product = k === 'weak' ? 'oil' : k === 'false' ? 'oil' : 'water';
    a.obstacle = k === 'false' ? { d: 0.45, mv: 1100 } : null;
    if (k === 'false') Object.assign(a, { dc: 1, thr: 700, auto: true, atc: null, filter: { from: 0, to: 0, mask: [] }, hold: a.kind === 'tekflex' ? 0.15 : 0 });
    else if (a.mount === 'chamber') a.hold = 0.35;
    if (k === 'weak') Object.assign(a, { dc: 4, thr: 1800, auto: true, atc: null });
    a.noProbe = k === 'probe';
    a.shift = k === 'shift' ? 0.04 : 0;
    if (k === 'height') Object.assign(a, a.kind === 'tekflex' ? { base: 0 } : { H: 3.2 });
    a.dac = k === 'dac' ? { z: 0.12, g: 0.99 } : { z: 0, g: 1 };
    a.r = analyse(a);
  }
  // Обучение: помехи ближе текущего уровня попадают под поднятый порог
  function learn(a) {
    a.atc = peaks(a)
      .filter((p) => p.k === 'false')
      .map(({ d, mv }) => ({ d, mv }));
  }
  // ТЭКФЛЕКС запоминает все отражения между началом и концом фильтра, в том числе поверхность
  function teach(a, from, to) {
    a.filter = { from, to, mask: [] };
    if (to > from) a.filter.mask = peaks(a).filter((p) => p.mv > 0 && p.d >= from && p.d <= to).map((p) => p.d);
  }
  function setRange(a, k) {
    a.dc = k;
    a.thr = ranges[k][1];
    a.auto = true;
  }
  // Точки кривой для графика
  function curve(a, n = 240, far = 3.4) {
    const list = peaks(a),
      out = [];
    for (let j = 0; j <= n; j++) {
      const d = -0.15 + (j / n) * (far + 0.15);
      let v = 35 * Math.sin(j * 2.1) * Math.sin(j * 0.37);
      for (const p of list) v += p.mv * Math.exp(-(((d - p.d) / 0.045) ** 2));
      out.push([d, v]);
    }
    return out;
  }
  const codes = { ok: 0, empty: 0, full: 0, probe: 3, lost: 22 };
  const code = (a) => codes[(a.r || analyse(a)).status];
  return { H, L, NEAR, depth, rod, shapes, volume, trimNear, init, advance, analyse, peaks, threshold, amp, refl, pct, output, limits, products, ranges, faults, mounts, setMount, setValve, locked, seen, setFault, learn, teach, setRange, curve, code, levelOf, log, clamp };
})();
if (typeof module !== 'undefined') module.exports = LevelModel;
