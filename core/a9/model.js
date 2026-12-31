/*
Уровнемеры выносной колонки: буйковый LevelTors ADL9 и магнитный поплавковый LevelMag AML9.
Миллиметры, килограммы, секунды, миллиамперы. Расчёт детерминированный, шаг 1 мс, без экрана.

ADL9. ТО A9 Systems, 03.2026: буёк на цепочке нагружает торсионную трубку, поворот снимает тензорезистивный механизм.
  Масса на подвеске — МП-1250-2026: m = m0 − V·ρ1 − (h/hmax)·V·(ρ2 − ρ1); для уровня жидкости ρ1 = 0.
  Прибор считает уровень по плотности с шильдика: h = (m0 − m)·hmax / (V·ρ).
AML9. ТО A9 Systems, 03.2026: поплавок с магнитом переворачивает пластины указателя (шаг 10 мм), преобразователь MST (магнитострикция)
  или MLT (герконы с резисторами) выдаёт 4–20 мА, герконовые сигнализаторы GLS держат состояние до обратного прохода поплавка.
Учебные величины (в ТО их нет): размеры и масса буйка, диаметр колонки, время выравнивания и слива, ток насыщения 3,8 и 20,5 мА,
  ток при потере сигнала 22,8 мА, угол закручивания трубки, шаг опроса герконов.
*/
const A9Model = (() => {
  const clamp = (v, l = 0, h = 1) => Math.min(h, Math.max(l, v));
  const kinds = {
    adl9: { name: 'LevelTors ADL9', tag: 'LT-401', L: 600, step: 10 },
    aml9: { name: 'LevelMag AML9', tag: 'LT-402', L: 800, step: 10 },
  };
  const PLATE = 800; // плотность продукта с шильдика, кг/м³
  const products = {
    oil: { name: 'Нефтепродукт', rho: 800 },
    light: { name: 'Бензин', rho: 720 },
    water: { name: 'Вода', rho: 1000 },
  };
  // Буёк: ⌀50 мм, длина равна диапазону. V — литры, поэтому масса жидкости = V·ρ/1000
  const buoy = { d: 50, m0: 2.6, leak: 0.62, dirt: 0.12, turn: 4.5 };
  buoy.V = (Math.PI * (buoy.d / 100) ** 2 * (kinds.adl9.L / 100)) / 4;
  const LOW = -70, // дно колонки ниже нижнего патрубка
    SAT = [3.8, 20.5],
    LOST = 22.8,
    EQUAL = 0.6, // выравнивание колонки с ёмкостью, с
    STROKE = 0.8, // ход крана, с
    DRAIN = 260; // слив, мм/с
  const faults = {
    adl9: {
      ok: 'Без отказа',
      dirt: 'Отложения на буйке',
      leak: 'Буёк потерял герметичность',
      chain: 'Обрыв цепочки буйка',
      dac: 'Погрешность токового выхода',
    },
    aml9: {
      ok: 'Без отказа',
      stick: 'Поплавок застрял',
      sunk: 'Поплавок затонул',
      magnet: 'Магнит поплавка размагничен',
      flags: 'Пластины не перевернулись',
      dac: 'Погрешность токового выхода',
    },
  };
  // Преобразователи AML9: погрешность и питание — ТО, табл. раздела 1
  const probes = {
    mst: { name: 'MST', note: 'Магнитострикция: импульс тока бежит по волноводу, магнит поплавка рождает в нём ультразвуковую волну. Время её прихода даёт уровень. Погрешность ±3,5 мм.' },
    mlt: { name: 'MLT', note: 'Герконы с резисторами: магнит замыкает ближайший геркон, меняется сопротивление цепочки. Показание идёт ступенями по 10 мм.' },
  };
  const ways = ['low', 'up', 'drain'];

  function init(kind = 'adl9') {
    const k = kinds[kind],
      aml = kind === 'aml9',
      a = {
        kind,
        L: k.L,
        tag: k.tag,
        // Стенд: h — уровень в ёмкости, hc — в колонке; ноль — ось нижнего патрубка
        h: k.L / 2,
        hc: k.L / 2,
        product: 'oil',
        valves: { low: { open: true, u: 1 }, up: { open: true, u: 1 }, drain: { open: false, u: 0 } },
        fault: 'ok',
        t: 0,
        // Прибор
        l: 0,
        u: k.L,
        d: aml ? 2 : 1,
        fix: null,
        sens: { z: 0, g: 1 }, // подстройка сенсора
        dac: { z: 0, g: 1 },
        trim: { z: 0, g: 1 },
        pv: k.L / 2,
        lost: false,
        online: true, probes: 3, stack: ['overview'], events: [], protected: false,
      };
    if (aml)
      Object.assign(a, {
        probe: 'mst',
        float: k.L / 2,
        flags: Array.from({ length: k.L / k.step }, (_, i) => (i + 0.5) * k.step < k.L / 2),
        gls: { hi: { at: 0.9 * k.L, on: false }, lo: { at: 0.1 * k.L, on: true } },
        disp: 'mA',
        menu: null,
      });
    else a.bench = null; // проверка грузами: null или доля диапазона
    a.pv = level(a);
    return a;
  }

  const rho = (a) => products[a.product].rho;
  // Масса на подвеске буйка при уровне h в колонке
  const mass = (h, density = PLATE) => buoy.m0 - (clamp(h / kinds.adl9.L) * buoy.V * density) / 1000;
  function hung(a) {
    if (a.bench !== null) return mass(a.bench * a.L);
    if (a.fault === 'chain') return 0;
    return mass(a.hc, rho(a)) + (a.fault === 'leak' ? buoy.leak : a.fault === 'dirt' ? buoy.dirt : 0);
  }
  // Поворот торсионной трубки, градусы: полная масса буйка — buoy.turn
  const twist = (a) => (hung(a) / buoy.m0) * buoy.turn;
  // Уровень по сенсору до подстройки; null — сигнала нет
  function raw(a) {
    if (a.kind === 'adl9') return ((buoy.m0 - hung(a)) * 1000 * a.L) / (buoy.V * PLATE);
    if (a.fault === 'magnet') return null;
    return a.probe === 'mlt' ? Math.round(a.float / 10) * 10 : a.float;
  }
  function level(a) {
    const v = raw(a);
    return v === null ? null : a.sens.z + a.sens.g * v;
  }
  const pct = (a) => (a.pv - a.l) / (a.u - a.l);
  function output(a) {
    if (a.fix !== null) return a.fix;
    if (a.lost) return LOST;
    return clamp(4 + 16 * pct(a), ...SAT);
  }
  const current = (a, x = output(a)) => a.dac.z + a.dac.g * (a.trim.z + a.trim.g * x);
  // Подстройка сенсора: точку «сейчас» прибор примет за v. Нижняя двигает ноль, верхняя меняет наклон
  function lowerTrim(a, v) {
    const r = raw(a);
    if (r === null || Math.abs(v - a.sens.g * r - a.sens.z) > a.L * 0.25) return false;
    a.sens.z = v - a.sens.g * r;
    return true;
  }
  function upperTrim(a, v) {
    const r = raw(a);
    if (r === null || r < a.L * 0.3) return false;
    const g = (v - a.sens.z) / r;
    if (g < 0.6 || g > 1.6) return false;
    a.sens.g = g;
    return true;
  }
  const settle = (a) => {
    const v = level(a);
    a.lost = v === null;
    if (!a.lost) a.pv = v;
    return a;
  };

  const locked = (a) => !(a.valves.low.open && a.valves.up.open);
  /* Почему стенд не даёт повернуть кран; '' — можно. Дренаж при открытом нижнем вентиле выпустит продукт из ёмкости. */
  function why(a, k, open) {
    if (a.bench !== null && a.bench !== undefined) return 'Идёт проверка грузами: буёк снят, колонка открыта.';
    if (k === 'drain' && open && a.valves.low.open) return 'Сначала закройте нижний вентиль: иначе через дренаж пойдёт продукт из ёмкости.';
    if (k === 'low' && open && a.valves.drain.open) return 'Сначала закройте дренаж.';
    return '';
  }
  function setValve(a, k, open, instant = false) {
    if (why(a, k, open)) return false;
    const v = a.valves[k];
    v.open = open;
    if (instant) v.u = open ? 1 : 0;
    return true;
  }
  // Проверка грузами: колонка отсечена и пуста (МП-1250-2026: буёк снят, на подвеске гири)
  const dry = (a) => locked(a) && !a.valves.low.open && a.hc <= LOW + 25;
  function setBench(a, x) {
    if (x !== null && (a.kind !== 'adl9' || !dry(a) || a.valves.up.open)) return false;
    a.bench = x;
    return true;
  }
  function setFault(a, k) {
    a.fault = k in faults[a.kind] ? k : 'ok';
    a.dac = k === 'dac' ? { z: 0.12, g: 1.004 } : { z: 0, g: 1 };
    if (a.kind !== 'aml9') return;
    // Пластины с 20 по 27: магнит прошёл, а они остались белыми
    a.stuck = k === 'flags' ? [Math.floor(a.L * 0.25 / 10), Math.floor(a.L * 0.35 / 10)] : null;
    if (a.stuck) for (let i = a.stuck[0]; i < a.stuck[1]; i++) a.flags[i] = false;
    if (k === 'ok') sweep(a);
  }
  // Пластины перевернуты заново по месту поплавка
  function sweep(a) {
    a.flags = a.flags.map((_, i) => (i + 0.5) * kinds.aml9.step < a.float);
  }
  // Поплавок прошёл от p до q: магнит переворачивает пластины и сигнализаторы, мимо которых он прошёл
  function pass(a, p, q) {
    if (p === q || a.fault === 'magnet') return;
    const s = kinds.aml9.step, up = q > p, [lo, hi] = up ? [p, q] : [q, p];
    for (let i = Math.max(0, Math.floor(lo / s) - 1); i < a.flags.length && (i + 0.5) * s <= hi; i++)
      if ((i + 0.5) * s > lo && !(a.stuck && i >= a.stuck[0] && i < a.stuck[1])) a.flags[i] = up;
    for (const g of Object.values(a.gls)) if (g.at > lo && g.at <= hi) g.on = up;
  }

  const MS = 0.001,
    kEq = 1 - Math.exp(-MS / EQUAL);
  function step(a) {
    a.t++;
    for (const k of ways) {
      const v = a.valves[k];
      v.u = v.open ? Math.min(1, v.u + MS / STROKE) : Math.max(0, v.u - MS / STROKE);
    }
    const { low, up, drain } = a.valves,
      flow = Math.min(low.u, up.u);
    if (flow) a.hc = Math.abs(a.h - a.hc) < 1e-3 ? a.h : a.hc + (a.h - a.hc) * kEq * flow;
    // Верхний вентиль закрыт — газ в колонку не идёт, продукт сливается медленно
    else if (drain.u && !low.u) a.hc = Math.max(LOW, a.hc - DRAIN * MS * drain.u * (up.u ? 1 : 0.25));
    if (a.kind === 'aml9' && a.fault !== 'stick') {
      const to = a.fault === 'sunk' ? LOW + 20 : clamp(a.hc, LOW + 20, a.L + 60),
        was = a.float,
        max = 900 * MS;
      a.float += clamp(to - was, -max, max);
      pass(a, was, a.float);
    }
    const v = level(a);
    a.lost = v === null;
    if (!a.lost) a.pv = a.d > 0 ? a.pv + (v - a.pv) * (1 - Math.exp(-MS / (a.d * 0.4))) : v;
  }
  // dt секунд. За один вызов считаем не больше половины секунды: вкладка могла спать
  function advance(a, dt) {
    a.rest = (a.rest || 0) + Math.min(0.5, Math.max(0, dt)) * 1000;
    for (; a.rest >= 1; a.rest--) step(a);
  }

  // Что видно на приборе и что об этом сказать
  function state(a) {
    if (a.bench !== null && a.bench !== undefined) return ['Проверка грузами: на подвеске ' + hung(a).toFixed(3).replace('.', ',') + ' кг', ''];
    if (a.lost) return ['Преобразователь не видит магнит поплавка', 'bad'];
    if (a.fix !== null) return ['Тестовый выход: ток не связан с уровнем', 'bad'];
    const x = 4 + 16 * pct(a);
    if (x > SAT[1]) return ['Выше диапазона: ток в насыщении 20,5 мА', 'bad'];
    if (x < SAT[0]) return ['Ниже диапазона: ток в насыщении 3,8 мА', 'bad'];
    return ['Прибор отказов не видит', 'ok'];
  }
  // Точки проверки по МП-1250-2026, п. 10.1: 0–5, 20–30, 45–55, 70–80 и 95–100 % диапазона
  const points = [0, 0.25, 0.5, 0.75, 1];
  return { init, kinds, products, faults, probes, buoy, points, PLATE, LOW, SAT, LOST, mass, hung, twist, raw, level, pct, output, current, lowerTrim, upperTrim, settle, locked, dry, why, setValve, setBench, setFault, sweep, step, advance, state, rho, clamp };
})();
if (typeof module !== 'undefined') module.exports = A9Model;
