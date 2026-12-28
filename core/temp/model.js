/*
Преобразователь температуры 644 (HART 7, головной монтаж, два входа) с термометром 0065: 2 × Pt100, 3 провода.
Без DOM, детерминированная. Внутри время идёт целыми миллисекундами, опрос входов — по 0,5 с на датчик.

Источники: РЭ 00809-0200-4728 ред. SF (01.2023), лист 00813-0100-4728 ред. WH (02.2026), IEC 60751, ГОСТ 6651.
 Аварии и насыщение — табл. 2-4 (опция A1 = NAMUR, лист, с. 10): 3,6/21,0 и 3,8/20,5 мА. ROSEMOUNT: 3,75/21,75 и 3,9/20,5.
 Демпфирование — §2.8.2, Hot Backup и First Good — §2.7.3, дрейф — §2.7.4, питание 12–42,4 В — §4.3.2, сообщения — §6.4.
Условно: пороги распознавания обрыва и КЗ, постоянная времени датчика (12 с — предел для датчиков серии Volume 1 в воде),
 величины отказов, ток при запуске, приближённые кривые Ni120 и Cu10.

СОСТОЯНИЕ s = TempModel.init(opts). Температуры всегда в °C, перевод в единицы — toUnit().
 t, T процесс, amb температура клемм (холодный спай), power В, loopR Ом, polarity 1|−1
 s: [датчик 1, датчик 2]:
   on       false — вход «Не используется» (Not Used)
   type, wires     настройка прибора: ключ TYPES и 2|3|4 провода
   offset   поправка на два провода, Ом (2-wire offset, §2.6.3), действует при wires = 2
   trim     {z,g} подстройка датчика: t = z + g·t (§5.4); damp демпфирование датчика, с
   cvd      null | {R0,alpha,delta,beta} — согласование с датчиком по Каллендару — Ван Дюзену (§5.6); sn серийный номер датчика
   fault    null|'open'|'short'|'drift'|'leak'|'comp'|'swap'  — что случилось с самим датчиком и проводами:
            обрыв, замыкание, уход характеристики, влага (утечка), обрыв компенсационного провода 1 (6), перепутаны провода
   real     {type, wires, R0}  что подключено на самом деле; lead [Ом, Ом, Ом] сопротивления проводов
 pv 'S1'|'S2'|'AVG'|'DIFF'|'FIRST'|'TERM', map {SV,TV,QV}, lrv, urv, unit, damp (1–32 с, 0 — выключено)
 alarm 'H'|'L' переключатель на таблетке; levels {hiA,loA,hiS,loS} мА
 lock программная блокировка HART; fix null | мА (проверка контура); sim [null|°C, null|°C] имитация датчика (HART 7)
 dac {z,g} погрешность выхода, aoTrim {z,g} подстройка выхода: I = dac.z + dac.g·(aoTrim.z + aoTrim.g·Iрасч)
 backup, hot (true — Hot Backup сработал и держит датчик 2 до сброса), drift {on,limit,mode:'WARN'|'ALARM'}
 tag (8), longTag (32), descriptor (16), message (32), date, poll, multidrop, hz 50|60, hold 'NORMAL'|'FAST', transient %
 track {on, min, max} — минимумы и максимумы (§2.11.4)

ФУНКЦИИ
 step(s, dt), settle(s) — сразу установившееся состояние
 read(s) → {S1,S2,AVG,DIFF,FIRST,terminal (°C или null), R:[Ом,Ом] измеренное, pv, pct, mA, V (на клеммах),
            status:'off'|'boot'|'lowV'|'fixed'|'multidrop'|'alarm'|'sat'|'ok', use:'S1'|'S2'|…, alerts:[{code,text,sev:'fail'|'maint'|'info',s}], hart:{ok,why}}
 write(s, patch) → {ok,why}  запись настройки как из коммуникатора: блокировка, границы, согласованность. Датчик: {s1:{…}, s2:{…}}
 config(s) / apply(s, cfg)   выгрузить / записать всю настройку (копирование на другой прибор)
 trimSensor(s, i, [{ref}] | [{read,ref},{read,ref}]), recallSensor(s, i), trimOutput(s, i4, i20), recallOutput(s)
 resetBackup(s), restart(s); питание меняют полем power
 resistance(type, T, own), temperature(type, R, own), TYPES, wiring(type, dual) — допустимые схемы, ohms(s, a, b) — омметр
 toUnit(v, unit, delta), UNITS
*/
const TempModel = (() => {
  const clamp = (v, l, h) => Math.min(h, Math.max(l, v));
  // ---------- Датчики: пределы и точность — лист 00813-0100-4728, табл. 16
  const PT385 = [3.9083e-3, -5.775e-7, -4.183e-12],
    PT3916 = [3.9739e-3, -5.87e-7, -4.4e-12],
    PT391 = [3.969e-3, -5.841e-7, -4.33e-12];
  const rtd = (name, R0, k, lo, hi, acc, std) => ({ name, kind: 'rtd', R0, k, lo, hi, acc, std, span: 10 }),
    tc = (name, uv, lo, hi, acc, std) => ({ name, kind: 'tc', uv, lo, hi, acc, std, span: 25 });
  const TYPES = {
    PT100_385: rtd('Pt100 α385', 100, PT385, -200, 850, 0.1, 'IEC 751'),
    PT200_385: rtd('Pt200 α385', 200, PT385, -200, 850, 0.15, 'IEC 751'),
    PT500_385: rtd('Pt500 α385', 500, PT385, -200, 850, 0.19, 'IEC 751'),
    PT1000_385: rtd('Pt1000 α385', 1000, PT385, -200, 300, 0.19, 'IEC 751'),
    PT100_3916: rtd('Pt100 α3916', 100, PT3916, -200, 645, 0.1, 'JIS 1604'),
    PT200_3916: rtd('Pt200 α3916', 200, PT3916, -200, 645, 0.27, 'JIS 1604'),
    NI120: rtd('Ni120', 120, [5.796e-3, 9.242e-6, 0], -70, 300, 0.15, 'Edison № 7'),
    CU10: rtd('Cu10', 9.042, [4.27e-3, 0, 0], -50, 250, 1.4, 'Edison № 15'),
    PT50_391: rtd('Pt50 α391', 50, PT391, -200, 550, 0.3, 'ГОСТ 6651'),
    PT100_391: rtd('Pt100 α391', 100, PT391, -200, 550, 0.1, 'ГОСТ 6651'),
    CU50_426: rtd('Cu50 α426', 50, [4.26e-3, 0, 0], -50, 200, 1.34, 'ГОСТ 6651'),
    CU50_428: rtd('Cu50 α428', 50, [4.28e-3, 0, 0], -185, 200, 1.34, 'ГОСТ 6651'),
    CU100_426: rtd('Cu100 α426', 100, [4.26e-3, 0, 0], -50, 200, 0.67, 'ГОСТ 6651'),
    CU100_428: rtd('Cu100 α428', 100, [4.28e-3, 0, 0], -185, 200, 0.67, 'ГОСТ 6651'),
    TC_B: tc('Термопара B', 6, 100, 1820, 0.77, 'IEC 584'),
    TC_E: tc('Термопара E', 61, -200, 1000, 0.2, 'IEC 584'),
    TC_J: tc('Термопара J', 52, -180, 760, 0.35, 'IEC 584'),
    TC_K: tc('Термопара K', 41, -180, 1372, 0.5, 'IEC 584'),
    TC_N: tc('Термопара N', 28, -200, 1300, 0.5, 'IEC 584'),
    TC_R: tc('Термопара R', 8, 0, 1768, 0.75, 'IEC 584'),
    TC_S: tc('Термопара S', 7, 0, 1768, 0.7, 'IEC 584'),
    TC_T: tc('Термопара T', 43, -200, 400, 0.35, 'IEC 584'),
    TC_L_DIN: tc('Термопара L (DIN)', 54, -200, 900, 0.35, 'DIN 43710'),
    TC_U: tc('Термопара U', 43, -200, 600, 0.35, 'DIN 43710'),
    TC_C: tc('Термопара C', 14, 0, 2000, 0.7, 'ASTM E988'),
    TC_L_GOST: tc('Термопара L (ГОСТ)', 64, -200, 800, 0.25, 'ГОСТ Р 8.585'),
    MV: { name: 'Милливольты', kind: 'mv', lo: -10, hi: 100, acc: 0.015, std: '', span: 3 },
    OHM: { name: 'Омы', kind: 'ohm', lo: 0, hi: 2000, acc: 0.45, std: '', span: 20 },
  };
  /** Допустимые схемы: одиночный вход 2, 3, 4 провода; на двойном 4 провода не помещаются (РЭ, рис. 4-2). */
  const wiring = (type, dual = true) => (/rtd|ohm/.test(TYPES[type]?.kind) ? (dual ? [2, 3] : [2, 3, 4]) : [2]);
  // Каллендар — Ван Дюзен: α, δ, β → A, B, C
  const abc = (o) => [o.alpha * (1 + o.delta / 100), -o.alpha * o.delta * 1e-4, -o.alpha * o.beta * 1e-8];
  function resistance(type, T, own) {
    const q = TYPES[type];
    if (!q) return null;
    if (q.kind === 'ohm') return T;
    if (q.kind !== 'rtd') return null;
    const R0 = own?.R0 || q.R0,
      [A, B, C] = own?.alpha ? abc(own) : q.k;
    // Медь α = 0,00428 ниже нуля — свой многочлен ГОСТ 6651
    if (T < 0 && /_428/.test(type)) return R0 * (1 + A * T - 6.2032e-7 * T * (T + 6.7) + 8.5154e-10 * T ** 3);
    return R0 * (1 + A * T + B * T * T + (T < 0 ? C * (T - 100) * T ** 3 : 0));
  }
  function temperature(type, R, own) {
    const q = TYPES[type];
    if (!q) return null;
    if (q.kind === 'ohm') return R;
    if (q.kind !== 'rtd') return null;
    // Кривые монотонны: деление отрезка с запасом за пределами датчика, чтобы был виден выход за диапазон
    let a = -242, b = 1000;
    if (R <= resistance(type, a, own)) return a;
    if (R >= resistance(type, b, own)) return b;
    for (let i = 0; i < 60; i++) {
      const m = (a + b) / 2;
      if (resistance(type, m, own) < R) a = m;
      else b = m;
    }
    return (a + b) / 2;
  }
  // ---------- Единицы
  const UNITS = { C: '°C', F: '°F', R: '°R', K: 'K', OHM: 'Ом', MV: 'мВ' };
  function toUnit(v, unit, delta = false) {
    if (v == null) return null;
    if (unit === 'F') return v * 1.8 + (delta ? 0 : 32);
    if (unit === 'R') return (v + (delta ? 0 : 273.15)) * 1.8;
    if (unit === 'K') return v + (delta ? 0 : 273.15);
    return v;
  }
  const LEVELS = {
    ROSEMOUNT: { hiA: 21.75, loA: 3.75, hiS: 20.5, loS: 3.9 },
    NAMUR: { hiA: 21, loA: 3.6, hiS: 20.5, loS: 3.8 },
  };
  const PVS = { S1: 'Датчик 1', S2: 'Датчик 2', AVG: 'Среднее', DIFF: 'Разность', FIRST: 'Первый исправный', TERM: 'Температура клемм' };
  const TAU = 12, // с, постоянная времени датчика без гильзы
    UPDATE = 500, // мс на датчик
    BOOT = 5000; // мс, в листе — не более 6 с
  const LIM = { open: 2200, short: 8 }; // Ом, условно
  const LEAK = 4000; // Ом, утечка по влаге
  const DRIFT = { to: 6, rate: 0.5 }; // °C и °C/с, условно
  const sensor = (o = {}) => ({
    on: true, type: 'PT100_385', wires: 3, offset: 0, damp: 0, cvd: null, sn: '', fault: null,
    ...o,
    trim: { z: 0, g: 1, ...o.trim },
    real: { type: 'PT100_385', wires: 3, R0: 100, ...o.real },
    lead: [...(o.lead || [0.12, 0.12, 0.12])],
  });
  function init(o = {}) {
    const s = {
      t: 0, T: 25, amb: 25, pv: 'S1', lrv: 0, urv: 300, unit: 'C', damp: 5,
      alarm: 'H', lock: false, fix: null, backup: false, hot: false,
      tag: '10TT105', longTag: '10-TT-105', descriptor: 'UZEL T', message: '', date: '01.03.2022',
      poll: 0, multidrop: false, power: 24, loopR: 250, polarity: 1, hz: 50, hold: 'NORMAL', transient: 0.2,
      model: '644', hw: '1.0.1', sw: '1.1.2', hart: 7,
      ...o,
      s: [0, 1].map((i) => sensor(o.s?.[i])),
      map: { SV: 'TERM', TV: 'S2', QV: 'AVG', ...o.map },
      levels: { ...LEVELS.NAMUR, ...o.levels },
      dac: { z: 0, g: 1, ...o.dac },
      aoTrim: { z: 0, g: 1, ...o.aoTrim },
      drift: { on: false, limit: 3, mode: 'WARN', ...o.drift },
      sim: [...(o.sim || [null, null])],
      track: { on: true, min: {}, max: {}, ...o.track },
      f: {}, // отфильтрованные значения
      raw: [{}, {}],
    };
    s.wait = 0; // мс до следующего опроса
    s.boot = 0;
    s.carry = 0;
    s.live = null;
    settle(s);
    return s;
  }
  // ---------- Что видит вход: сопротивления проводов, отказ, схема
  /** Сопротивление чувствительного элемента, Ом: то, что даёт сам датчик без проводов. */
  function element(s, i) {
    const q = s.s[i], { type, R0 } = q.real;
    if (q.fault === 'short') return 0.4;
    const R = resistance(type, q.body + (q.fault === 'drift' ? q.gone || 0 : 0), { R0: (TYPES[type]?.R0 || 100) * (R0 / 100) });
    return q.fault === 'leak' ? (R * LEAK) / (R + LEAK) : R;
  }
  /** Измеренное прибором сопротивление, Ом. */
  function measured(s, i) {
    const q = s.s[i],
      R = element(s, i),
      [r1, r2, r3] = q.lead;
    // Вторая жила вышла из-под винта: цепь датчика разомкнута при целом элементе
    if (q.fault === 'open' || (q.fault === 'comp' && q.wires > 2)) return Infinity;
    // Одиночный провод стоит на месте одного из пары: прибор вычитает из датчика сам датчик
    if (q.fault === 'swap' && q.wires > 2) return isFinite(R) ? Math.max(0, r3 - r1) : Infinity;
    if (q.wires === 2) return R + r2 + r3 - q.offset;
    // Настроено больше проводов, чем подключено: компенсационная цепь разомкнута
    if (q.wires > q.real.wires) return Infinity;
    return q.wires === 4 ? R : R + r3 - r1;
  }
  /** Омметр между клеммами 1–6 или клеммой и корпусом ('PE'), провода от прибора отсоединены. */
  function ohms(s, a, b) {
    if (a === b) return 0;
    const at = (n) => (n === 'PE' ? null : n <= 3 ? { i: 0, k: n - 1 } : { i: 1, k: 6 - n }),
      A = at(a), B = at(b);
    if (!A || !B) {
      const q = s.s[(A || B).i];
      return q.fault === 'leak' ? LEAK * 0.6 : 1e9;
    }
    if (A.i !== B.i) return s.s.some((q) => q.fault === 'leak') ? LEAK * 1.8 : 1e9;
    const q = s.s[A.i],
      gone = (k) => (q.fault === 'comp' && k === 0) || (q.fault === 'open' && k === 1) || (q.real.wires < 3 && k === 0),
      // Перепутаны провода 2 и 3: одиночный провод на средней клемме
      wire = (k) => (q.fault === 'swap' ? [0, 2, 1][k] : k);
    if (gone(A.k) || gone(B.k)) return Infinity;
    const x = wire(A.k), y = wire(B.k);
    return q.lead[x] + q.lead[y] + (x === 2 || y === 2 ? element(s, A.i) : 0);
  }
  function sample(s, i) {
    const q = s.s[i],
      out = { R: null, v: null, bad: null };
    if (!q.on) return out;
    if (s.sim[i] != null) return { R: null, v: s.sim[i], bad: null, sim: true };
    const def = TYPES[q.type], R = measured(s, i);
    out.R = isFinite(R) ? R : null;
    if (def.kind === 'tc' || def.kind === 'mv') {
      // На входе термопары термометр сопротивления: 0 мВ, прибор показывает температуру клемм
      const wrong = TYPES[q.real.type].kind === 'rtd';
      if (q.fault === 'open') return { ...out, bad: 'OPEN' };
      out.R = null;
      out.v = def.kind === 'mv' ? 0 : wrong ? s.amb : q.body;
    } else {
      if (!(R < LIM.open)) return { ...out, bad: 'OPEN' };
      if (R < LIM.short * ((def.R0 || 100) / 100) && def.kind !== 'ohm') return { ...out, bad: 'SHORT' };
      out.v = temperature(q.type, R, q.cvd);
    }
    out.v = q.trim.z + q.trim.g * out.v;
    if (out.v < def.lo || out.v > def.hi) {
      out.v = clamp(out.v, def.lo, def.hi);
      out.limit = true;
    }
    return out;
  }
  // Уравнение демпфирования РЭ §2.8.2: за время T проходит 63 % скачка
  const damped = (P, N, T, U) => (P == null || !(T > 0) ? N : N + (P - N) * Math.max(0, (2 * T - U) / (2 * T + U)));
  function scan(s, snap = false) {
    const U = (UPDATE / 1000) * Math.max(1, s.s.filter((q) => q.on).length),
      put = (k, v, T) => (s.f[k] = v == null ? null : snap ? v : damped(s.f[k], v, T, U));
    const [a, b] = (s.raw = s.s.map((q, i) => sample(s, i)));
    // Датчики фильтруются своим демпфированием, выход — демпфированием PV
    put('S1', a.v, s.s[0].damp);
    put('S2', b.v, s.s[1].damp);
    s.f.TERM = s.amb;
    if (s.backup && a.bad && b.v != null) s.hot = true;
    const S1 = s.f.S1, S2 = s.f.S2;
    s.f.DIFF = S1 != null && S2 != null ? S1 - S2 : null;
    s.f.AVG = S1 != null && S2 != null ? (S1 + S2) / 2 : s.backup ? (S1 ?? S2) : null;
    s.f.FIRST = s.hot ? (S2 ?? S1) : (S1 ?? S2);
    put('PV', s.f[s.pv], s.damp);
    if (s.track.on)
      for (const k of ['S1', 'S2', 'AVG', 'DIFF', 'FIRST', 'TERM'])
        if (s.f[k] != null) {
          s.track.min[k] = Math.min(s.track.min[k] ?? Infinity, s.f[k]);
          s.track.max[k] = Math.max(s.track.max[k] ?? -Infinity, s.f[k]);
        }
  }
  // ---------- Ток и напряжение
  function output(s) {
    const L = s.levels,
      alarm = s.alarm === 'H' ? L.hiA : L.loA,
      raw = s.raw,
      used = { S1: [0], S2: [1], AVG: [0, 1], DIFF: [0, 1], FIRST: [0, 1] }[s.pv] || [];
    let state = 'ok', mA;
    const pv = s.f.PV,
      far = drifted(s) && s.drift.mode === 'ALARM';
    if (s.boot > 0) { state = 'boot'; mA = L.loA; }
    else if (s.fix != null) { state = 'fixed'; mA = s.fix; }
    else if (s.multidrop) { state = 'multidrop'; mA = 4; }
    else if (pv == null || far) { state = 'alarm'; mA = alarm; }
    else {
      const x = 4 + (16 * (pv - s.lrv)) / (s.urv - s.lrv || 1e-9);
      mA = clamp(x, L.loS, L.hiS);
      if (mA !== x || used.some((i) => raw[i].limit && s.f['S' + (i + 1)] != null)) state = 'sat';
    }
    mA = s.dac.z + s.dac.g * (s.aoTrim.z + s.aoTrim.g * mA);
    if (s.polarity < 0 || s.power <= 0) return { state: 'off', mA: 0, V: 0 };
    // Прибору остаётся не меньше 12 В: при большом сопротивлении или низком питании ток упирается в предел
    const top = ((s.power - 12) / Math.max(s.loopR, 1)) * 1000;
    if (top < L.loA) return { state: 'off', mA: 0, V: Math.max(0, s.power) };
    if (mA > top) return { state: 'lowV', mA: top, V: 12 };
    return { state, mA, V: s.power - (mA * s.loopR) / 1000 };
  }
  const drifted = (s) => s.drift.on && s.f.S1 != null && s.f.S2 != null && Math.abs(s.f.S1 - s.f.S2) > s.drift.limit;
  const powered = (s) => s.polarity > 0 && ((s.power - 12) / Math.max(s.loopR, 1)) * 1000 >= s.levels.loA;
  function heat(q, T, amb, ms) {
    q.body = q.body == null || !ms ? T : T + (q.body - T) * Math.exp(-ms / 1000 / TAU);
    if (q.fault === 'drift') q.gone = ms ? Math.min(DRIFT.to, (q.gone || 0) + (DRIFT.rate * ms) / 1000) : DRIFT.to;
    else q.gone = 0;
  }
  function step(s, dt) {
    s.carry += Math.max(0, dt) * 1000;
    let ms = Math.floor(s.carry + 1e-6);
    s.carry -= ms;
    while (ms > 0) {
      const on = powered(s),
        every = UPDATE * Math.max(1, s.s.filter((q) => q.on).length);
      if (on && !s.live) s.boot = s.live === null ? 0 : BOOT;
      // Перезапуск питания снимает Hot Backup и проверку контура (§2.7.3)
      if (!on && s.live !== false) { s.hot = false; s.fix = null; s.sim = [null, null]; s.f = {}; s.wait = 0; }
      s.live = on;
      if (!(s.wait > 0)) s.wait = every;
      const part = Math.max(1, Math.min(ms, on ? s.wait : ms, s.boot > 0 ? s.boot : ms));
      for (const q of s.s) heat(q, s.T, s.amb, part);
      s.t += part / 1000;
      ms -= part;
      if (!on) continue;
      s.boot = Math.max(0, s.boot - part);
      s.wait -= part;
      if (s.wait <= 0) scan(s, s.f.PV === undefined);
    }
    return s;
  }
  function settle(s) {
    for (const q of s.s) heat(q, s.T, s.amb, 0);
    s.live = powered(s);
    s.boot = 0;
    if (s.live) scan(s, true);
    return s;
  }
  // ---------- Чтение
  function read(s) {
    const { state, mA, V } = output(s),
      off = state === 'off' || state === 'boot',
      f = off ? {} : s.f,
      g = (k) => f[k] ?? null,
      pv = g('PV'),
      alerts = [],
      say = (code, text, sev, n) => alerts.push({ code, text, sev, s: n });
    if (!off) {
      s.raw.forEach((r, i) => {
        const n = i + 1, name = 'Датчик ' + n;
        if (r.bad === 'OPEN') say('S' + n + '_OPEN', name + ': обрыв', 'fail', n);
        if (r.bad === 'SHORT') say('S' + n + '_SHORT', name + ': замыкание', 'fail', n);
        if (r.limit) say('S' + n + '_LIMIT', name + ' вне рабочих пределов', 'maint', n);
        if (r.sim) say('SIM', name + ': включена имитация', 'info', n);
      });
      if ((s.pv === 'S2' && !s.s[1].on) || (s.pv === 'S1' && !s.s[0].on) || (/AVG|DIFF/.test(s.pv) && s.s.some((q) => !q.on)))
        say('CONFIG', 'Неверная настройка: PV берётся с выключенного входа', 'fail');
      if (s.hot) say('HOTBU', 'Работает резерв: выход идёт с датчика 2', 'maint', 1);
      if (drifted(s)) say('DRIFT', 'Расхождение датчиков больше ' + String(s.drift.limit).replace('.', ',') + ' °C', 'maint');
      if (s.amb < -40 || s.amb > 85) say('TERM_LIMIT', 'Температура клемм вне −40…85 °C', 'maint');
      if (state === 'fixed') say('AO_FIXED', 'Токовый выход зафиксирован', 'info');
      if (state === 'sat') say('AO_SAT', 'Токовый выход в насыщении', 'info');
      if (state === 'lowV') say('LOW_V', 'Напряжения на клеммах не хватает', 'maint');
    }
    return {
      S1: g('S1'), S2: g('S2'), AVG: g('AVG'), DIFF: g('DIFF'), FIRST: g('FIRST'), terminal: g('TERM'),
      R: off ? [null, null] : s.raw.map((r) => r.R),
      pv, pct: pv == null ? null : (100 * (pv - s.lrv)) / (s.urv - s.lrv || 1e-9),
      mA, V, status: state, alerts, use: s.pv === 'FIRST' ? (s.hot || s.f.S1 == null ? 'S2' : 'S1') : s.pv, hart: link(s, state, V),
    };
  }
  // Связь: 250–1100 Ом в петле, на клеммах от 12,5 В (РЭ §6.3.1, рис. 4-4)
  function link(s, state, V) {
    if (state === 'off') return { ok: false, why: s.polarity < 0 ? 'Прибор без питания: перепутаны «+» и «−»' : 'Прибор без питания' };
    if (state === 'boot') return { ok: false, why: 'Прибор запускается' };
    if (s.loopR < 248) return { ok: false, why: 'В контуре меньше 250 Ом' };
    if (s.loopR > 1100) return { ok: false, why: 'В контуре больше 1100 Ом' };
    if (V < 12.5) return { ok: false, why: 'На клеммах меньше 12,5 В' };
    return { ok: true, why: '' };
  }
  // ---------- Запись настройки
  const LEN = { tag: 8, longTag: 32, descriptor: 16, message: 32 };
  const PLAIN = ['pv', 'lrv', 'urv', 'unit', 'damp', 'backup', 'tag', 'longTag', 'descriptor', 'message', 'date', 'poll', 'multidrop', 'hz', 'hold', 'transient'],
    DEEP = ['map', 'levels', 'drift', 'aoTrim', 'track'],
    SENSOR = ['on', 'type', 'wires', 'offset', 'damp', 'cvd', 'sn', 'trim'];
  const copy = (x) => (x == null ? x : JSON.parse(JSON.stringify(x)));
  const no = (why) => ({ ok: false, why });
  function write(s, patch) {
    if (s.lock && !(Object.keys(patch).length === 1 && 'lock' in patch)) return no('Включена блокировка HART');
    const n = copy({ ...s, f: 0, raw: 0 });
    for (const [k, v] of Object.entries(patch)) {
      if (k === 's1' || k === 's2') {
        const q = n.s[k === 's1' ? 0 : 1];
        for (const j in v) if (!SENSOR.includes(j)) return no('Нет такой настройки: ' + j);
        Object.assign(q, copy(v), v.trim ? { trim: { ...q.trim, ...v.trim } } : {});
      } else if (DEEP.includes(k)) n[k] = { ...n[k], ...copy(v) };
      else if (PLAIN.includes(k) || k === 'lock') n[k] = v;
      else return no('Нет такой настройки: ' + k);
    }
    const [a, b] = n.s;
    for (const q of n.s) {
      if (!TYPES[q.type]) return no('Нет такого датчика');
      if (!wiring(q.type, a.on && b.on).includes(+q.wires)) {
        // У термопары и милливольт схема одна; 4 провода при двух входах невозможны
        if (/tc|mv/.test(TYPES[q.type].kind)) q.wires = 2;
        else if (q.on) return no('Четыре провода возможны, только когда датчик 2 не используется');
      }
      if (!(q.offset >= 0 && q.offset <= 100)) return no('Поправка на провода: 0–100 Ом');
    }
    if (!a.on && !b.on) return no('Нужен хотя бы один датчик');
    if (!PVS[n.pv]) return no('Нет такой переменной');
    if ((n.pv === 'S1' && !a.on) || (/S2|AVG|DIFF/.test(n.pv) && !b.on) || (/AVG|DIFF/.test(n.pv) && !a.on)) return no('PV берётся с выключенного входа. Сначала смените PV');
    if (n.backup && !(a.on && b.on)) return no('Для Hot Backup нужны оба датчика');
    if (n.backup && !/FIRST|AVG/.test(n.pv)) return no('С Hot Backup PV — «Первый исправный» или «Среднее»');
    if (n.drift.on && !(a.on && b.on)) return no('Для контроля дрейфа нужны оба датчика');
    if (!(n.drift.limit > 0)) return no('Порог дрейфа больше нуля');
    if (!(n.damp === 0 || (n.damp >= 1 && n.damp <= 32))) return no('Демпфирование: 0 или 1–32 с');
    if (!(isFinite(n.lrv) && isFinite(n.urv)) || Math.abs(n.urv - n.lrv) < 1e-6) return no('Пределы диапазона не должны совпадать');
    const src = TYPES[(n.pv === 'S2' ? b : a).type];
    if (!/DIFF|TERM/.test(n.pv) && ('lrv' in patch || 'urv' in patch) && [n.lrv, n.urv].some((v) => v < src.lo || v > src.hi)) return no('Пределы датчика: ' + src.lo + '…' + src.hi);
    const L = n.levels;
    if (!(L.loA >= 3.5 && L.loA <= 3.75 && L.hiA >= 21 && L.hiA <= 23 && L.loS >= 3.7 && L.loS <= 3.9 && L.hiS >= 20.5 && L.hiS <= 20.9)) return no('Уровни вне пределов табл. 2-4 РЭ');
    if (L.loS - L.loA < 0.0999 || L.hiA - L.hiS < 0.0999) return no('Между аварией и насыщением нужно 0,1 мА');
    for (const k in LEN) if (String(n[k]).length > LEN[k]) return no('Не больше ' + LEN[k] + ' знаков');
    if (!(n.poll >= 0 && n.poll <= 63)) return no('Адрес 0–63');
    const swapped = n.pv !== s.pv || patch.s1 || patch.s2;
    n.s.forEach((q, i) => Object.assign(s.s[i], Object.fromEntries(SENSOR.map((k) => [k, q[k]]))));
    for (const k of [...PLAIN, ...DEEP, 'lock']) s[k] = n[k];
    if ('backup' in patch) s.hot = false;
    if (swapped && powered(s) && !s.boot) scan(s, true);
    return { ok: true, why: '' };
  }
  /** Вся настройка прибора: то, что переносят на другой экземпляр. Подстройки (trim, aoTrim) и память min/max принадлежат экземпляру и не копируются; переключатель аварии — механический. */
  const config = (s) => {
    const own = (q) => Object.fromEntries(SENSOR.filter((k) => k !== 'trim').map((k) => [k, q[k]]));
    return copy({ ...Object.fromEntries([...PLAIN, 'map', 'levels', 'drift'].map((k) => [k, s[k]])), s1: own(s.s[0]), s2: own(s.s[1]) });
  };
  const apply = (s, cfg) => write(s, copy(cfg));
  // ---------- Подстройки
  function trimSensor(s, i, pts) {
    if (s.lock) return no('Включена блокировка HART');
    const q = s.s[i], own = (r) => (r - q.trim.z) / q.trim.g, now = s.f['S' + (i + 1)];
    const p = pts.map((x) => ({ ref: x.ref, raw: own(x.read ?? now) }));
    if (p.some((x) => !isFinite(x.raw) || x.raw == null || !isFinite(x.ref))) return no('Нет показаний датчика');
    // «Calibration error»: точка далека от приложенной температуры (§6.4.2). Порог 10 °C условный
    if (p.some((x) => Math.abs(x.ref - x.raw) > 10)) return no('Ошибка калибровки: точка далеко от показаний');
    if (p.length === 1) q.trim = { z: p[0].ref - q.trim.g * p[0].raw, g: q.trim.g };
    else {
      if (Math.abs(p[1].raw - p[0].raw) < TYPES[q.type].span) return no('Точки ближе минимальной шкалы');
      const g = (p[1].ref - p[0].ref) / (p[1].raw - p[0].raw);
      q.trim = { z: p[0].ref - g * p[0].raw, g };
    }
    scan(s, true);
    return { ok: true, why: '' };
  }
  const recallSensor = (s, i) => (s.lock ? no('Включена блокировка HART') : ((s.s[i].trim = { z: 0, g: 1 }), scan(s, true), { ok: true, why: '' }));
  /** i4, i20 — показания образцового миллиамперметра, когда прибор выдаёт 4 и 20 мА. */
  function trimOutput(s, i4, i20) {
    if (s.lock) return no('Включена блокировка HART');
    if (!(Math.abs(i4 - 4) < 0.5 && Math.abs(i20 - 20) < 0.5)) return no('Показание далеко от 4 и 20 мА');
    const g = (i20 - i4) / 16, z = i4 - 4 * g; // действительная характеристика вместе с прежней подстройкой
    const { z: z0, g: g0 } = s.aoTrim;
    // Было I = z + g·x; нужно x: подставляем (x − z)/g в прежнюю подстройку
    s.aoTrim = { z: z0 - (g0 * z) / g, g: g0 / g };
    return { ok: true, why: '' };
  }
  const recallOutput = (s) => ((s.aoTrim = { z: 0, g: 1 }), { ok: true, why: '' });
  function resetBackup(s) { s.hot = false; scan(s, true); }
  /** Перезапуск электроники (Processor Reset): настройка остаётся, Hot Backup и фиксация тока снимаются. */
  function restart(s) { Object.assign(s, { hot: false, fix: null, sim: [null, null], f: {}, wait: 0, boot: BOOT }); }
  function setFault(s, i, f) { s.s[i].fault = f; s.s[i].gone = 0; }
  return { init, step, settle, read, write, config, apply, trimSensor, recallSensor, trimOutput, recallOutput, resetBackup, restart, setFault, element, measured, ohms, resistance, temperature, wiring, toUnit, TYPES, UNITS, LEVELS, PVS, LEN, TAU, DRIFT };
})();
if (typeof module !== 'undefined') module.exports = TempModel;
