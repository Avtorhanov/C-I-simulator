/*
Копирование конфигурации прибора через AMS Trex.
Источник порядка и подписей: AMS Trex User Guide, ред. 8 (февраль 2023), §3.3 «Forward Compatibility rules», §3.8.3 «Menu screen»
(рис. 3-6, 3-7), §3.14.5, §3.14.8, §3.14.9, §3.15 «Offline HART configurations».
- Menu → Save Config → имя → OK. В файле только нединамические параметры.
- HART Offline → Offline Config → New, Edit Existing, Copy, Rename, Delete. Галочка у параметра — «отправлять». Неотмеченный хранится, но не уходит.
- Menu → Send Config → выбрать файл → OK → проверить список → Send.
- Описание прибора (DD): тот же тип, ревизия не ниже ревизии файла. С общим описанием (generic DD) сохранить и отправить нельзя.
Условно, в руководстве этого нет: начальные галочки (на стенде стоят все), тексты отказов, ход передачи, проверка тега перед отправкой.
Что калибруют на самом приборе (подстройки сенсора и ЦАП), стенд в файл не пишет.
*/
const ConfigClone = (() => {
  const node = typeof module !== 'undefined',
    Level = node ? require('../level/model.js') : LevelModel,
    Hart = node ? require('./model.js') : HartModel,
    Temp = node ? require('../temp/model.js') : typeof TempModel === 'undefined' ? null : TempModel;
  const U = { bar: 1e5, kPa: 1000, MPa: 1e6 };
  const c = (x, n = 2) => String(+Number(x).toFixed(n)).replace('.', ',').replace('-', '−');
  const copy = (v) => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);
  const at = (k) => ({ get: (a) => copy(a[k]), set: (a, v) => (a[k] = copy(v)) });
  const num = (t, k, unit, lo, hi, o = {}) => ({ k, t, kind: 'num', unit, lo, hi, n: 3, ...at(k), show: (v) => c(v, o.n ?? 3) + ' ' + unit, ...o });
  const list = (t, k, opts, o = {}) => ({ k, t, kind: 'list', opts, ...at(k), show: (v) => opts.find((x) => x[0] === v)?.[1] ?? '—', ...o });
  const tag = { k: 'tag', t: 'HART Tag', ru: 'Обозначение прибора', kind: 'text', own: 'у каждого прибора свой', ...at('tag'), show: (v) => v || '—' };
  const curve = [['lin', 'Linear'], ['sqrt', 'Square Root']];
  const press = (t, k, ru) => ({
    k, t, ru, kind: 'num', ...at(k),
    unit: (v) => v.u, lo: 0, hi: (v) => 2e6 / U[v.u], scale: (v) => U[v.u], n: 4,
    show: (x, v) => c(x / U[v.u], 4) + ' ' + v.u,
  });
  const probes = [['rs', 'Rigid Single Lead'], ['seg', 'Segmented Rigid Single'], ['fs', 'Flexible Single Lead'], ['cx', 'Coaxial'], ['lcx', 'Large Coaxial'], ['user', 'User Defined']];
  const mounts = [['unknown', 'Unknown'], ['pipe', 'Pipe/Chamber'], ['nozzle', 'Nozzle'], ['direct', 'Direct/Bracket']];
  const kinds = {
    3051: {
      name: 'Rosemount 3051', maker: 'Rosemount', revs: [3, 10], now: 10,
      list: [
        tag,
        list('Pressure Units', 'u', Object.keys(U).map((u) => [u, u]), { ru: 'Единицы давления' }),
        press('Upper Range Value', 'h', 'Давление для 20 мА'),
        press('Lower Range Value', 'l', 'Давление для 4 мА'),
        num('Damping', 'd', 's', 0, 30, { ru: 'Демпфирование' }),
        list('AO Transfer Function', 'xf', curve, { ru: 'Передаточная функция выхода' }),
        {
          k: 'sat', t: 'Alarm/Saturation Levels', ru: 'Уровни насыщения и аварии, мА', kind: 'set', since: 10,
          get: (a) => ({ sat: a.sat, lim: { ...a.lim } }), set: (a, v) => Object.assign(a, copy(v)),
          show: (v) => c(v.lim.ls) + '/' + c(v.lim.hs) + ' · ' + c(v.lim.la) + '/' + c(v.lim.ha),
        },
        {
          k: 'sv', t: 'Scaled Variable', ru: 'Расчётная переменная', kind: 'set', since: 10, ...at('sv'),
          show: (v, all) => c(v.p1 / U[all.u], 4) + '…' + c(v.p2 / U[all.u], 4) + ' ' + all.u + ' → ' + c(v.s1) + '…' + c(v.s2) + ' ' + v.u,
        },
      ],
      // Заводские настройки учебные: шкала равна пределу стенда
      init: () => Object.assign(Hart.init(0), { tag: 'NEW-PT', u: 'kPa', l: 0, h: 2e6, d: 0.4, fault: true }),
      source: () => Object.assign(Hart.init(0), { l: 0, h: 1e6, d: 1.6, u: 'bar', sat: 'namur', lim: { ...Hart.levels.namur }, sv: { p1: 0, s1: 0, p2: 1e6, s2: 50, u: 't', xf: 'lin' } }),
      why: 'Подстройка нуля в файл не входит: её делают на месте после монтажа.',
    },
    5300: {
      name: 'Rosemount 5300', maker: 'Rosemount', revs: [3, 4], now: 4,
      list: [
        tag,
        list('Probe Type', 'ptype', probes, { ru: 'Тип зонда', own: 'по бирке этого зонда' }),
        num('Probe Length', 'L', 'm', 0.4, 5, { ru: 'Длина зонда', own: 'по бирке этого зонда' }),
        num('Hold Off Distance / UNZ', 'hold', 'm', 0, 2, { ru: 'Верхняя мёртвая зона', own: 'зависит от патрубка' }),
        num('Tank Height', 'H', 'm', 0.5, 5, { ru: 'Высота резервуара', own: 'своя у каждой ёмкости' }),
        list('Mounting Type', 'mnt', mounts, { ru: 'Вид монтажа' }),
        num('Inner Diameter', 'mid', 'mm', 0, 500, { ru: 'Внутренний диаметр патрубка или камеры', n: 0 }),
        num('Nozzle Height', 'mh', 'mm', 0, 1000, { ru: 'Высота патрубка', n: 0 }),
        list('Product Dielectric Range', 'dc', Level.ranges.map((x, j) => [j, x[0]]), { ru: 'Диапазон диэлектрической проницаемости' }),
        {
          k: 'thr', t: 'Surface Threshold', ru: 'Порог поверхности', kind: 'set',
          get: (a) => ({ thr: a.thr, auto: a.auto }), set: (a, v) => Object.assign(a, copy(v)), show: (v) => (v.auto ? 'Auto · ' : 'User · ') + v.thr + ' mV',
        },
        num('Damping Value', 'd', 's', 0, 60, { ru: 'Демпфирование' }),
        num('Upper Range Value', 'h', 'm', 0, 5, { ru: 'Уровень для 20 мА' }),
        num('Lower Range Value', 'l', 'm', 0, 5, { ru: 'Уровень для 4 мА' }),
        list('Alarm Mode', 'alarm', [['hi', 'High'], ['lo', 'Low'], ['frz', 'Freeze']], { ru: 'Ток при отказе' }),
        {
          k: 'vol', t: 'Volume Setup', ru: 'Форма ёмкости для расчёта объёма', kind: 'set', ...at('vol'),
          show: (v) => Level.shapes[v.type] + (v.type === 'none' ? '' : ' Ø' + c(v.w) + ' m'),
        },
        {
          k: 'pep', t: 'Probe End Projection', ru: 'Расчёт уровня по концу зонда', kind: 'set', ...at('pep'),
          show: (v) => (v.on ? 'On · DC ' + c(v.dc) : 'Off'),
        },
        num('Calibration Distance', 'cd', 'm', -0.5, 0.5, { ru: 'Поправка дальности', own: 'поправка этого монтажа' }),
      ],
      init: () => {
        const a = Object.assign(Level.init('5300'), { tag: 'NEW-LT', tank: { H: 2.8, L: 2.7 }, nozzle: 0.3 });
        // Патрубок выше, чем у исходного: отражение от его кромки отсекает только UNZ не меньше 0,3 м
        a.obstacle = { d: 0.25, mv: 2600, rim: true };
        restore(a);
        return settle(a);
      },
      source: () => settle(Object.assign(Level.init('5300'), { hold: 0.2, thr: 1500, auto: false, l: 0.3, h: 2.5, d: 4, alarm: 'lo', mnt: 'nozzle', mid: 150, mh: 200, vol: { type: 'vcyl', w: 2, len: 3, add: 0 } })),
      why: 'Высота ёмкости, зонд и UNZ у каждого уровнемера свои.',
    },
    dvc: {
      name: 'Fisher DVC6200', maker: 'Fisher Controls', revs: [3], now: 3,
      list: [
        tag,
        num('Travel Deviation Alert Point', 'threshold', '%', 0.1, 100, { ru: 'Порог отклонения хода', n: 1 }),
        num('Travel Deviation Time', 'delay', 's', 0.1, 60, { ru: 'Выдержка тревоги', n: 1 }),
        num('Travel Alert Deadband', 'db', '%', 0, 99, { ru: 'Зона возврата', n: 1 }),
      ],
      init: () => Hart.init(1),
      why: 'Автокалибровка хода остаётся своей у каждого клапана.',
    },
  };
  // 644: запись идёт через проверки модели. Датчики и PV связаны, поэтому уходят одним набором
  if (Temp) {
    const own = (q) => Object.fromEntries(['on', 'type', 'wires', 'offset', 'damp', 'cvd'].filter((k) => k in q).map((k) => [k, copy(q[k])])),
      put = (f) => (a, v) => Temp.write(a, f(copy(v))),
      deg = (v, all) => c(Temp.toUnit(v, all.unit), 1) + ' ' + Temp.UNITS[all.unit];
    kinds['644'] = {
      name: 'Rosemount 644', maker: 'Rosemount', revs: [7], now: 7,
      list: [
        { ...tag, set: put((v) => ({ tag: v })) },
        { k: 'longTag', t: 'Long Tag', ru: 'Длинный тег', kind: 'set', own: 'у каждого прибора свой', get: (a) => a.longTag, set: put((v) => ({ longTag: v })), show: (v) => v || '—' },
        {
          k: 'sens', t: 'Sensors, Primary Variable', ru: 'Датчики, главная переменная, резервирование и контроль дрейфа', kind: 'set', own: 'по подключённому датчику',
          get: (a) => ({ s1: own(a.s[0]), s2: own(a.s[1]), pv: a.pv, backup: a.backup, drift: { ...a.drift } }), set: put((v) => v),
          show: (v) => [v.s1, v.s2].map((q, j) => j + 1 + ': ' + (q.on === false ? 'Not Used' : Temp.TYPES[q.type].name + ', ' + q.wires + ' W')).join('; ') + '; PV ' + v.pv,
        },
        { k: 'unit', t: 'Engineering Units', ru: 'Единицы температуры', kind: 'list', opts: Object.entries(Temp.UNITS), get: (a) => a.unit, set: put((v) => ({ unit: v })), show: (v) => Temp.UNITS[v] },
        { k: 'range', t: 'Range Values', ru: 'Температура для 4 и 20 мА', kind: 'set', get: (a) => ({ lrv: a.lrv, urv: a.urv }), set: put((v) => v), show: (v, all) => deg(v.lrv, all) + ' … ' + deg(v.urv, all) },
        { ...num('PV Damping', 'damp', 's', 0, 32, { ru: 'Демпфирование' }), set: put((v) => ({ damp: v })) },
        { k: 'levels', t: 'Alarm/Saturation Levels', ru: 'Уровни насыщения и аварии, мА', kind: 'set', get: (a) => ({ ...a.levels }), set: put((v) => ({ levels: v })), show: (v) => c(v.loS) + '/' + c(v.hiS) + ' · ' + c(v.loA) + '/' + c(v.hiA) },
        { k: 'hz', t: 'AC Power Filter', ru: 'Частота сети', kind: 'list', opts: [[50, '50 Hz'], [60, '60 Hz']], get: (a) => a.hz, set: put((v) => ({ hz: v })), show: (v) => v + ' Hz' },
      ],
      init: () => Temp.init(),
      why: 'Подстройка датчика и сторона аварии (переключатель на приборе) в файл не входят.',
    };
  }
  // Уровнемер с настройками, но с прежним показанием: сразу поставить установившееся
  function settle(a) {
    a.r = Level.analyse(a);
    if (a.r.d !== undefined) a.pv = Level.levelOf(a, a.r.d);
    return a;
  }
  // Restore Default Settings у 5300. Зонд на заводе уже вписан (РЭ, прил. B.2.2), остальное учебное
  function restore(a) {
    Object.assign(a, {
      H: 5, L: Level.rod(a), ptype: 'rs', hold: 0, dc: 2, thr: 700, auto: true, atc: null, l: 0, h: 5, d: 2, alarm: 'hi', cd: 0,
      mnt: 'unknown', mid: 0, mh: 0, tnz: false, vol: { type: 'none', w: 2, len: 3, add: 0 }, pep: { on: false, dc: 2.2 },
    });
    return settle(a);
  }
  const register = (kind, spec) => (kinds[kind] = spec);
  const kindOf = (a) => (a.kind === '5300' ? '5300' : a.model === '644' && kinds['644'] ? '644' : a.kind && kinds[a.kind] ? a.kind : a.i === 0 ? '3051' : a.i === 1 ? 'dvc' : null);
  const revOf = (a) => a.rev || kinds[kindOf(a)]?.now;
  const params = (cfg) => kinds[cfg.kind].list.filter((p) => !p.since || cfg.rev >= p.since);
  function capture(a, name) {
    const kind = kindOf(a),
      cfg = { name, kind, rev: revOf(a), v: {}, m: {} };
    for (const p of params(cfg)) {
      cfg.v[p.k] = p.get(a);
      cfg.m[p.k] = true;
    }
    return cfg;
  }
  // Offline Config → New: настройки по умолчанию, ничего не отмечено
  function blank(kind, rev) {
    const cfg = capture(Object.assign(kinds[kind].init(), { rev }), '');
    for (const k in cfg.m) cfg.m[k] = false;
    cfg.v.tag = '';
    return cfg;
  }
  const show = (cfg, p) => p.show(cfg.v[p.k], cfg.v);
  const label = (cfg) => kinds[cfg.kind].name + ' · Dev Rev ' + cfg.rev;
  // Правила §3.3 руководства. Пусто — файл подходит
  function fits(cfg, a) {
    const kind = kindOf(a);
    if (!kind) return 'Для этого прибора нет своего описания (DD), только общее. С общим описанием Trex не сохраняет и не отправляет конфигурацию.';
    if (kind !== cfg.kind) return 'Файл снят с ' + kinds[cfg.kind].name + ', подключён ' + kinds[kind].name + '. Отправить можно только в прибор того же типа.';
    if (revOf(a) < cfg.rev) return 'Файл для Device Revision ' + cfg.rev + ', у прибора ревизия ' + revOf(a) + '. Описание прибора должно быть той же ревизии, что файл, или новее.';
    return '';
  }
  function busy(a) {
    if (a.protected || a.lock || a.ex?.wp) return 'Write Protected. Снимите защиту от записи и повторите.';
    if (a.fix != null || a.dt) return 'Выход зафиксирован. Завершите Loop Test и повторите.';
    if (a.cal) return 'Идёт калибровка.';
    return '';
  }
  // Что уйдёт в прибор: отмеченные параметры, значение в файле и сейчас в приборе
  const review = (cfg, a) =>
    params(cfg)
      .filter((p) => cfg.m[p.k])
      .map((p) => ({ p, file: show(cfg, p), now: p.show(p.get(a), a) }))
      .map((x) => ({ ...x, same: x.file === x.now }));
  const diff = (cfg, a) =>
    params(cfg).map((p) => ({ p, sent: !!cfg.m[p.k], file: show(cfg, p), now: p.show(p.get(a), a) })).map((x) => ({ ...x, same: x.file === x.now }));
  function write(cfg, a, k) {
    params(cfg).find((p) => p.k === k).set(a, cfg.v[k]);
    // Обученный порог и ближняя зона относятся к прежнему монтажу, в файле их нет
    if (a.kind === '5300') a.r = Level.analyse(a);
  }
  function send(cfg, a) {
    const err = fits(cfg, a) || busy(a);
    if (err) return { err, done: [] };
    const keys = review(cfg, a).map((x) => x.p.k);
    for (const k of keys) write(cfg, a, k);
    return { err: '', done: keys };
  }
  // Правка значения в файле. Возвращает текст ошибки или пусто
  const lim = (x, v) => (typeof x === 'function' ? x(v) : x);
  function edit(cfg, k, v) {
    const p = params(cfg).find((x) => x.k === k);
    if (p.kind === 'num') {
      if (!(v >= lim(p.lo, cfg.v) && v <= lim(p.hi, cfg.v))) return p.t + ': ' + c(lim(p.lo, cfg.v), 4) + ' … ' + c(lim(p.hi, cfg.v), 4) + ' ' + lim(p.unit, cfg.v);
      cfg.v[k] = v * (p.scale ? p.scale(cfg.v) : 1);
    } else if (p.kind === 'text') {
      if (!/^[A-Z0-9_-]{1,8}$/.test(v)) return 'До 8 знаков A–Z, 0–9, _ или -';
      cfg.v[k] = v;
    } else if (p.kind === 'list') cfg.v[k] = v;
    if (cfg.v.h !== undefined && !(cfg.v.h > cfg.v.l)) return 'Upper Range Value должен быть больше Lower Range Value';
    cfg.m[k] = true;
    return '';
  }
  return { kinds, U, register, kindOf, revOf, params, capture, blank, show, label, fits, busy, review, diff, write, send, edit, restore, settle, lim, probes, mounts, c };
})();
if (typeof module !== 'undefined') module.exports = ConfigClone;
