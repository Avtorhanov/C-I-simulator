/*
Тепловой массовый расходомер, вставное исполнение: Proline t-mass I 300 HART. Без DOM, детерминированная, время — целые миллисекунды.

Источник: РЭ BA01993D/53/RU/03.23-00, ПО 01.00.zz (дальше «РЭ»). Параметры и их границы — с. 83–145, диагностика — с. 159–162,
 выход и аварийные токи — с. 187–191, диапазон по воздуху — раздел «Технические характеристики», HART — с. 76–80.
Принцип: из двух чувствительных элементов один меряет газ, второй держат горячее газа. Чем больше масса газа, тем больше нужно мощности.
Условно: перегрев 12 К и числа закона Кинга (W = ΔT·(a + b·k·√G)), свойства газов при 25 °C, постоянные времени 2,5 и 8 с,
 запуск 6 с, величины отказов, влияние поворота датчика.

СОСТОЯНИЕ s = FlowModel.init(opts)
 Процесс: q истинный массовый расход, кг/ч; T °C; P бар абс.; gas ключ GASES; bore мм — внутренний диаметр трубы; turn ° поворот датчика от оси трубы;
   dirt 0…1 отложения; wet — капли в газе; amb °C воздух вокруг.
 Питание и петля: supply В на клеммах 1–2 (0 — снято), polarity ±1, loopOpen — обрыв 26–27, loopR Ом.
 broken null|'sensor'|'isem'|'io'|'main'.   wp — переключатель защиты записи. role 'maint'|'oper', code — код доступа ('' — не задан).
 c — настройка (см. init). sim {proc:null|ключ VARS, val, mA:null|мА, alarm, event:null|номер}. tot[i] {sum, run}. backup — копия настройки.

ФУНКЦИИ
 step(s, с), settle(s) — сразу установившееся значение
 read(s) → {live, boot, qm, qn, qv, rho, rhoN, v, T, P, Te, W, dT, mA (реальный), out (расчётный), tot:[…], alerts:[…], status, hart:{ok,why}, led:{…}}
   величины в кг/ч, Нм³/ч, м³/ч, кг/м³, м/с, °C, бар; null — измерения нет
 write(s, путь, значение, откуда='hart'|'lcd') → {ok, why};  get(s, путь);  PARAMS — все параметры с границами
 total(s, i, действие, значение), resetAll(s), access(s, код), setCode(s, код), restart(s), factory(s), store(s, действие)
 val(s, ключ VARS) — значение в выбранных единицах, unit(s, ключ); fromUnit — обратно. bounds(s, путь), options(s, путь) — границы и варианты
*/
const FlowModel = (() => {
  const clamp = (v, l, h) => Math.min(h, Math.max(l, v));
  // Молярная масса г/моль, теплопроводность Вт/(м·К), вязкость мкПа·с, теплоёмкость Дж/(кг·К) при 25 °C
  const GASES = {
    air: ['Воздух', 'Air', 28.96, 0.0262, 18.5, 1006],
    n2: ['Азот N₂', 'Nitrogen N2', 28.013, 0.0258, 17.8, 1040],
    o2: ['Кислород O₂', 'Oxygen O2', 31.999, 0.0265, 20.5, 918],
    co2: ['Углекислый газ CO₂', 'Carbon dioxide CO2', 44.01, 0.0168, 14.9, 846],
    ch4: ['Метан CH₄', 'Methane CH4', 16.043, 0.0341, 11, 2230],
    c3h8: ['Пропан C₃H₈', 'Propane C3H8', 44.1, 0.018, 8.2, 1680],
    ar: ['Аргон Ar', 'Argon Ar', 39.95, 0.0177, 22.6, 520],
    nh3: ['Аммиак NH₃', 'Ammonia NH3', 17.03, 0.0246, 10.1, 2160],
    h2: ['Водород H₂', 'Hydrogen H2', 2.016, 0.182, 8.9, 14300],
    he: ['Гелий He', 'Helium He', 4.003, 0.155, 19.9, 5193],
  };
  const film = (g) => {
    const [, , , k, mu, cp] = GASES[g],
      a = GASES.air;
    return (k / a[3]) ** (2 / 3) * (cp / a[5]) ** (1 / 3) * (mu / a[4]) ** (-1 / 6);
  };
  const density = (g, P, T) => (P * 1e5 * GASES[g][2]) / 1000 / (8.31446 * (T + 273.15));
  const REFS = [[1.01325, 0], [1.01325, 15], [1.01325, 20], [1.01325, 25], [1, 0], [1, 15], [1, 20], [1, 25]];
  const refName = ([p, t]) => (p === 1 ? '1000' : '1013.25') + ' mbara, ' + t + ' °C';
  const DT = 12, KA = 0.003, KB = 0.0035, TAU = 2.5, TAUT = 8, BOOT = 6000;
  // Предел калибровки по воздуху, исполнение SA: 73–7335 кг/ч на DN150, растёт с площадью
  const limit = (dia) => 7335 * (dia / 150) ** 2;
  // Единицы: множитель к основной
  const UNITS = {
    qm: { 'kg/h': 1, 'kg/min': 1 / 60, 'kg/s': 1 / 3600, 't/h': 0.001, 'lb/h': 2.20462 },
    qn: { 'Nm³/h': 1, 'Nl/min': 1000 / 60, 'Nl/h': 1000, 'Sft³/h': 35.3147 * 1.0549 },
    qv: { 'l/h': 1000, 'l/min': 1000 / 60, 'm³/h': 1, 'ft³/h': 35.3147 },
    fq: { 'm³ FAD/h': 1, 'cf FAD/min': 35.3147 / 60 },
    m: { kg: 1, t: 0.001, lb: 2.20462 },
    vn: { 'Nm³': 1, 'Nl': 1000, 'Sft³': 35.3147 * 1.0549 },
    vv: { l: 1000, 'm³': 1, 'ft³': 35.3147 },
    fv: { 'm³ FAD': 1, 'cf FAD': 35.3147 },
    // Энергию стенд не считает: единицы хранятся, но ни на что не влияют
    e: { kW: 1, 'Btu/h': 3412.14 },
    en: { kWh: 1, Btu: 3412.14 },
    cal: { 'kWh/Nm³': 1, 'Btu/Sft³': 91.6 },
    L: { mm: 1, in: 1 / 25.4 },
    T: { '°C': 1, '°F': 1 },
    P: { 'bar a': 1, 'kPa a': 100, 'psi a': 14.5038 },
    v: { 'm/s': 1, 'ft/s': 3.28084 },
    rho: { 'kg/m³': 1, 'lb/ft³': 0.062428 },
  };
  // ключ: [русское имя по РЭ, имя на английском меню, группа единиц, знаков, короткое имя]
  const VARS = {
    qm: ['Массовый расход', 'Mass flow', 'qm', 1, 'Масс. расход'],
    qn: ['Скорректированный объёмный расход', 'Corrected volume flow', 'qn', 1, 'Привед. расход'],
    qv: ['Объёмный расход', 'Volume flow', 'qv', 1, 'Объём. расход'],
    qf: ['Объёмный расход FAD', 'FAD volume flow', 'fq', 1, 'Расход FAD'],
    T: ['Температура', 'Temperature', 'T', 1, 'Температура'],
    rho: ['Плотность', 'Density', 'rho', 3, 'Плотность'],
    v: ['Скорость потока', 'Flow velocity', 'v', 2, 'Скорость'],
    P: ['Давление', 'Pressure', 'P', 2, 'Давление'],
    Te: ['Температура электроники', 'Electronic temperature', 'T', 1, 'Т электроники'],
    tot1: ['Сумматор 1', 'Totalizer 1', '', 1, 'Сумматор 1'],
    tot2: ['Сумматор 2', 'Totalizer 2', '', 1, 'Сумматор 2'],
    tot3: ['Сумматор 3', 'Totalizer 3', '', 1, 'Сумматор 3'],
    out: ['Токовый выход 1', 'Current output 1', '', 2, 'Ток. выход 1'],
  };
  const FLOWS = { qm: 'm', qn: 'vn', qv: 'vv', qf: 'fv' };
  const FADS = [[1, 20, '1000 mbara, 20 °C'], [1, 20, '14.504 psia, 68 °F']];
  // Нижний и верхний предел тока: РЭ, с. 96
  const RANGES = { NAMUR: ['4...20 mA NAMUR', 3.8, 20.5, 4], US: ['4...20 mA US', 3.9, 20.8, 4], FULL: ['4...20 mA', 4, 20.5, 4], ZERO: ['0...20 mA', 0, 20.5, 0], FIXED: ['Fixed current', 0, 22.5, 4] };
  const FAILS = { MIN: ['Мин.', 'Min.'], MAX: ['Макс.', 'Max.'], LAST: ['Последнее значение', 'Last valid value'], ACT: ['Текущее значение', 'Actual value'], DEF: ['Заданное значение', 'Defined value'] };

  // Диагностика: номер: [сигнал NE 107, поведение, текст, действия, приоритет]. РЭ, с. 159–162
  const F = 'F', C = 'C', S = 'S', AL = 'alarm', WA = 'warn';
  const CODES = {
    '004': [F, AL, 'Ошибка датчика', 'Замените сенсор', 'Sensor error'],
    262: [F, AL, 'Сбой соединения электроники сенсора', '1. Проверьте соединение между ISEM и модулем электроники. 2. Замените ISEM или модуль электроники', 'Sensor electronic connection faulty'],
    275: [F, AL, 'Модуль Вв/Выв 1 неисправен', 'Замените модуль ввода/вывода', 'I/O module 1 defective'],
    803: [F, AL, 'Токовая петля', '1. Проверьте провода. 2. Замените модуль ввода/вывода', 'Current loop'],
    484: [C, AL, 'Симулирование неисправности', 'Деактивировать моделирование', 'Failure mode simulation'],
    485: [C, WA, 'Симуляция измеряемой переменной', 'Деактивировать моделирование', 'Measured variable simulation'],
    491: [C, WA, 'Моделир. токовый выход 1', 'Деактивировать моделирование', 'Current output 1 simulation'],
    495: [C, WA, 'Моделир. диагностическое событие', 'Деактивировать моделирование', 'Diagnostic event simulation'],
    539: [S, AL, 'Неверные настройки вычислителя расхода', '1. Проверьте входные значения (давление, температура). 2. Проверьте параметры измеряемой среды', 'Flow computer configuration incorrect'],
    441: [S, WA, 'Токовый выход 1', '1. Проверьте технологический процесс. 2. Проверьте настройки токового выхода', 'Current output 1'],
    832: [S, WA, 'Температура электроники слишком высокая', 'Снизьте температуру окружающей среды', 'Electronic temperature too high'],
    833: [S, WA, 'Температура электроники слишком низкая', 'Увеличьте температуру окружающей среды', 'Electronic temperature too low'],
    834: [S, WA, 'Слишком высокая температура процесса', 'Снизьте температуру процесса', 'Process temperature too high'],
    835: [S, WA, 'Слишком низкая температура процесса', 'Увеличьте температуру процесса', 'Process temperature too low'],
    842: [S, WA, 'Рабочее предельное значение', 'Активно отсечение при низком расходе. Проверьте его настройку', 'Process limit'],
    941: [S, AL, 'Слишком высокая скорость потока', '1. Проверьте условия процесса. 2. Увеличьте давление системы', 'Flow velocity too high'],
    976: [S, WA, 'Массовый расход вне диапазона калибровки', '1. Проверьте условия процесса. 2. Увеличьте давление системы', 'Mass flow out of calibrated range'],
    979: [S, WA, 'Нестабильные условия процесса', '1. Проверьте условия процесса. 2. Увеличьте давление системы', 'Unstable process conditions'],
  };
  const EVENTS = { I1000: 'Прибор ОК', I1089: 'Питание включено', I1091: 'Конфигурация изменена', I1137: 'Электроника заменена', I1256: 'Дисплей: статус доступа изменен', I1335: 'ПО изменено', I1397: 'Fieldbus: статус доступа изменен', I1622: 'Изменение калибровки', I1624: 'Сбросить все сумматоры', I1625: 'Активирована защита от записи', I1626: 'Защита от записи отключена', I1634: 'Сброс к заводским настройкам' };
  const EVENTS_EN = { I1000: 'Device ok', I1089: 'Power on', I1091: 'Configuration changed', I1137: 'Electronic changed', I1256: 'Display: access status changed', I1335: 'Firmware changed', I1397: 'Fieldbus: access status changed', I1622: 'Calibration changed', I1624: 'Reset all totalizers', I1625: 'Write protection activated', I1626: 'Write protection deactivated', I1634: 'Reset to factory settings' };

  const config = () => ({
    tag: '10-FT-106', app: 'air', gas: 'air', dir: 'fwd', factor: 1, shape: 'round', dia: 150, h: 150, w: 150, press: 6, ref: 0,
    fad: 0, gtype: 'single',
    uqm: 'kg/h', uqn: 'Nm³/h', uqv: 'l/h', um: 'kg', uvn: 'Nm³', uvv: 'l', uT: '°C', uP: 'bar a', uv: 'm/s', urho: 'kg/m³',
    ufq: 'm³ FAD/h', ufv: 'm³ FAD', ue: 'kW', uen: 'kWh', ucal: 'kWh/Nm³', uL: 'mm', date: 'EU',
    ovar: 'qm', orange: 'NAMUR', olo: 0, ohi: 4000, odamp: 0, ofail: 'MAX', ofailv: 22.5, ofix: 22.5,
    cvar: 'qm', con: 40, coff: 50,
    t1var: 'qm', t1unit: 'kg', t1mode: 'NET', t1fail: 'STOP', t2var: 'qn', t2unit: 'Nm³', t2mode: 'NET', t2fail: 'STOP', t3var: 'OFF', t3unit: 'kg', t3mode: 'NET', t3fail: 'STOP',
    p1: 0, p2: 0, p3: 0,
    pv: 'qm', sv: 'tot1', tv: 'qv', qv: 'qn', burst: 'OFF', poll: 0,
    fmt: 'BAR', d1: 'qm', d2: 'tot1', d3: 'T', d4: 'out', b0: 0, b100: 4000, n1: 1, n2: 1, n3: 1, n4: 2, dint: 5, head: 'TAG', htext: '------------', sep: '.', ddamp: 0, light: 'ON', contrast: 50, lang: 'ru',
    trim: 0,
  });
  // Параметры: путь: [тип 'n'|'o'|'t', границы | варианты, русское имя, английское имя, единица]
  const pick = (o, f) => Object.entries(o).map(([k, v]) => [k, ...f(v, k)]);
  // FAD есть только у воздуха: РЭ, раздел «Эталонные условия»
  const names = (keys) => (s) => keys.filter((k) => k !== 'qf' || !s || s.c.app === 'air').map((k) => [k, VARS[k][0], VARS[k][1]]);
  const units = (g) => () => Object.keys(UNITS[g]).map((k) => [k, k, k]);
  const OUTV = ['T', 'qm', 'qn', 'qf', 'qv', 'rho', 'v', 'P', 'Te'];
  const PARAMS = {
    tag: ['t', 32, 'Обозначение прибора', 'Device tag'],
    app: ['o', () => [['air', 'Воздух или сжатый воздух', 'Air or compressed air'], ['gas', 'Газ или газовая смесь', 'Gas or gas mixture']], 'Измерительное приложение', 'Measurement application'],
    // РЭ называет ещё Gas mixture и Special gas: на стенде в трубе один газ
    gtype: ['o', () => [['single', 'Чистый газ', 'Single gas']], 'Выбрать тип газа', 'Select gas type'],
    gas: ['o', () => pick(GASES, (g) => [g[0], g[1]]), 'Газ', 'Gas'],
    ref: ['o', () => REFS.map((r, i) => [i, refName(r), refName(r)]), 'Эталонные условия', 'Reference conditions'],
    fad: ['o', () => FADS.map((r, i) => [i, r[2], r[2]]), 'Условия FAD', 'FAD conditions'],
    press: ['n', [0.5, 41], 'Давление', 'Pressure', () => 'bar a'],
    dir: ['o', () => [['fwd', 'Направление потока по стрелке', 'Flow in arrow direction'], ['rev', 'Направление потока против стрелки', 'Flow against arrow direction']], 'Направление установки', 'Installation direction'],
    factor: ['n', [0.01, 100], 'Монтажный коэффициент', 'Installation factor'],
    shape: ['o', () => [['round', 'Круглой формы', 'Circular'], ['rect', 'Прямоугольного сечения', 'Rectangular']], 'Форма трубы', 'Pipe shape'],
    dia: ['n', [50, 5000], 'Внутренний диаметр трубы', 'Pipe inner diameter', (s) => s.c.uL],
    h: ['n', [50, 5000], 'Высота короба', 'Duct height', (s) => s.c.uL],
    w: ['n', [50, 5000], 'Ширина короба', 'Duct width', (s) => s.c.uL],
    uqm: ['o', units('qm'), 'Единица массового расхода', 'Mass flow unit'],
    um: ['o', units('m'), 'Единица массы', 'Mass unit'],
    uqn: ['o', units('qn'), 'Ед. откорректированного объёмного потока', 'Corrected volume flow unit'],
    uvn: ['o', units('vn'), 'Откорректированная единица объёма', 'Corrected volume unit'],
    uqv: ['o', units('qv'), 'Единица объёмного расхода', 'Volume flow unit'],
    uvv: ['o', units('vv'), 'Единица объёма', 'Volume unit'],
    uT: ['o', units('T'), 'Единицы измерения температуры', 'Temperature unit'],
    uP: ['o', units('P'), 'Единица давления', 'Pressure unit'],
    uv: ['o', units('v'), 'Единицы измерения скорости', 'Velocity unit'],
    urho: ['o', units('rho'), 'Единицы плотности', 'Density unit'],
    ufq: ['o', units('fq'), 'Единица объёмного расхода FAD', 'FAD volume flow unit'],
    ufv: ['o', units('fv'), 'Единица объёма FAD', 'FAD volume unit'],
    ue: ['o', units('e'), 'Единица потока энергии', 'Energy flow unit'],
    uen: ['o', units('en'), 'Единица энергии', 'Energy unit'],
    ucal: ['o', units('cal'), 'Единица теплотворной способности', 'Calorific value unit'],
    uL: ['o', units('L'), 'Единица длины', 'Length unit'],
    date: ['o', () => [['EU', 'dd.mm.yy hh:mm', 'dd.mm.yy hh:mm'], ['EU12', 'dd.mm.yy hh:mm am/pm', 'dd.mm.yy hh:mm am/pm'], ['US', 'mm/dd/yy hh:mm', 'mm/dd/yy hh:mm'], ['US12', 'mm/dd/yy hh:mm am/pm', 'mm/dd/yy hh:mm am/pm']], 'Формат даты/времени', 'Date/time format'],
    ovar: ['o', names(OUTV), 'Назначить токовый выход 1', 'Assign current output 1'],
    orange: ['o', () => pick(RANGES, (r, k) => [k === 'FIXED' ? 'Фиксированное значение тока' : r[0] + ' (' + r[1] + '...' + r[2] + ')', r[0]]), 'Диапазон тока', 'Current span'],
    olo: ['n', [-1e6, 1e6], 'Значение 0/4 мА', '0/4 mA value', (s) => unit(s, s.c.ovar)],
    ohi: ['n', [-1e6, 1e6], 'Значение 20 мА', '20 mA value', (s) => unit(s, s.c.ovar)],
    ofix: ['n', [0, 22.5], 'Фиксированное значение тока', 'Fixed current', () => 'mA'],
    odamp: ['n', [0, 999.9], 'Выход демпфирования 1', 'Damping output 1', () => 's'],
    ofail: ['o', () => pick(FAILS, (v) => v), 'Режим отказа', 'Failure mode'],
    ofailv: ['n', [0, 22.5], 'Ток при отказе', 'Failure current', () => 'mA'],
    cvar: ['o', (s) => [['OFF', 'Выключено', 'Off'], ...names(['qm', 'qv', 'qn', 'qf'])(s)], 'Назначить переменную процесса', 'Assign process variable'],
    con: ['n', [0, 1e6], 'Значение вкл. отсеч. при низком расходе', 'On value low flow cutoff', (s) => unit(s, s.c.cvar)],
    coff: ['n', [0, 100], 'Значение выкл. отсеч. при низком расходе', 'Off value low flow cutoff', () => '%'],
    ...Object.fromEntries([1, 2, 3].flatMap((i) => [
      ['t' + i + 'var', ['o', (s) => [['OFF', 'Выключено', 'Off'], ...names(['qm', 'qn', 'qf', 'qv'])(s)], 'Назначить переменную процесса', 'Assign process variable']],
      ['t' + i + 'unit', ['o', (s) => units(FLOWS[s?.c['t' + i + 'var']] || 'm')(), 'Единица сумматора ' + i, 'Unit totalizer ' + i]],
      ['p' + i, ['n', [-1e9, 1e9], 'Предварительно заданное значение ' + i, 'Preset value ' + i, (s) => unit(s, 'tot' + i)]],
      ['t' + i + 'mode', ['o', () => [['NET', 'Чистый расход суммарный', 'Net flow total'], ['FWD', 'Прямой поток сумма', 'Forward flow total'], ['REV', 'Обратный расход суммарный', 'Reverse flow total']], 'Рабочий режим сумматора', 'Totalizer operation mode']],
      ['t' + i + 'fail', ['o', () => [['STOP', 'Останов', 'Stop'], ['ACT', 'Текущее значение', 'Actual value'], ['LAST', 'Последнее значение', 'Last valid value']], 'Режим отказа', 'Failure mode']],
    ])),
    pv: ['o', names(['qm', 'qn', 'T', 'rho', 'v', 'P', 'Te']), 'Назначить PV', 'Assign PV'],
    sv: ['o', names(['qm', 'qn', 'qv', 'T', 'rho', 'v', 'P', 'Te', 'tot1', 'tot2', 'tot3']), 'Назначить SV', 'Assign SV'],
    tv: ['o', names(['qm', 'qn', 'qv', 'T', 'rho', 'v', 'P', 'Te', 'tot1', 'tot2', 'tot3']), 'Назначить TV', 'Assign TV'],
    qv: ['o', names(['qm', 'qn', 'qv', 'T', 'rho', 'v', 'P', 'Te', 'tot1', 'tot2', 'tot3']), 'Назначить QV', 'Assign QV'],
    burst: ['o', () => [['OFF', 'Выключено', 'Off'], ['ON', 'Включено', 'On']], 'Режим Burst 1', 'Burst mode 1'],
    poll: ['n', [0, 63], 'Адрес HART', 'HART address'],
    fmt: ['o', () => [['ONE', '1 значение, макс. размер', '1 value, max. size'], ['BAR', '1 гистограмма + 1 значение', '1 bargraph + 1 value'], ['TWO', '2 значения', '2 values'], ['BIG', '1 значение большое + 2 значения', '1 value large + 2 values'], ['FOUR', '4 значения', '4 values']], 'Форматировать дисплей', 'Format display'],
    ...Object.fromEntries([1, 2, 3, 4].map((i) => ['d' + i, ['o', names(Object.keys(VARS)), 'Значение ' + i + ' дисплей', 'Value ' + i + ' display']])),
    b0: ['n', [-1e6, 1e6], '0% значение столбцовой диаграммы 1', '0% bargraph value 1', (s) => unit(s, s.c.d1)],
    b100: ['n', [-1e6, 1e6], '100% значение столбцовой диаграммы 1', '100% bargraph value 1', (s) => unit(s, s.c.d1)],
    ...Object.fromEntries([1, 2, 3, 4].map((i) => ['n' + i, ['o', () => ['x', 'x.x', 'x.xx', 'x.xxx', 'x.xxxx'].map((x, n) => [n, x, x]), 'Количество знаков после запятой ' + i, 'Decimal places ' + i]])),
    dint: ['n', [1, 10], 'Интервал отображения', 'Display interval', () => 's'],
    head: ['o', () => [['TAG', 'Обозначение прибора', 'Device tag'], ['TEXT', 'Свободный текст', 'Free text']], 'Заголовок', 'Header'],
    htext: ['t', 12, 'Текст заголовка', 'Header text'],
    sep: ['o', () => [['.', '. (точка)', '. (point)'], [',', ', (запятая)', ', (comma)']], 'Разделитель', 'Separator'],
    ddamp: ['n', [0, 999.9], 'Демпфирование отображения', 'Display damping', () => 's'],
    light: ['o', () => [['ON', 'Включено', 'Enable'], ['OFF', 'Выключено', 'Disable']], 'Подсветка', 'Backlight'],
    contrast: ['n', [20, 80], 'Контрастность дисплея', 'Contrast display', () => '%'],
    lang: ['o', () => [['ru', 'русский язык (Russian)', 'Russian'], ['en', 'English', 'English']], 'Display language', 'Display language'],
  };
  // При заданном коде эти параметры на дисплее меняет и оператор: РЭ, с. 132
  const FREE = ['lang', 'fmt', 'contrast', 'd1', 'd2', 'd3', 'd4'];
  const get = (s, k) => s.c[k];
  /** Границы ввода. У размеров трубы они зависят от выбранной единицы длины */
  const bounds = (s, k) => (/^(dia|h|w)$/.test(k) ? PARAMS[k][1].map((x) => +(x * UNITS.L[s.c.uL]).toFixed(2)) : PARAMS[k][1]);
  /** Варианты с учётом настройки: у сумматора единицы того, что он считает */
  const options = (s, k) => PARAMS[k][1](s);

  function init(o = {}) {
    const s = {
      t: 0, ms: 0, q: 2000, T: 25, P: 6, gas: 'air', bore: 150, skew: 0, dirt: 0, wet: false, amb: 25,
      supply: 24, polarity: 1, loopOpen: false, loopR: 250, broken: null, wp: false, role: 'maint', code: '',
      boot: 0, up: 0, life: 7862400, // 91 сутки наработки до начала урока
      c: config(), sim: { proc: null, val: 0, mA: null, alarm: false, event: null },
      tot: [{ sum: 128450, run: true }, { sum: 99340, run: true }, { sum: 0, run: true }],
      G: 0, Tm: 0, outF: null, dispF: null, last: 0, lastQ: null, cutOn: false, log: [], open: [], prev: null, backup: null, saved: null, cmp: null,
    };
    Object.assign(s, o);
    s.backup = { ...s.c };
    s.saved = s.life;
    settle(s);
    s.log = [];
    s.open = scan(s).map((a) => a.code);
    note(s, 'I1089');
    return s;
  }
  const note = (s, code, on = true) => {
    s.log.unshift({ code, on, t: Math.floor(s.life) });
    s.log.length = Math.min(20, s.log.length);
  };
  const powered = (s) => s.supply >= 19.2 && s.supply <= 28.8 && s.polarity > 0 && s.broken !== 'main';
  const alive = (s) => powered(s) && s.boot <= 0;
  const area = (mm) => (Math.PI * (mm / 1000) ** 2) / 4;
  const duct = (c) => (c.shape === 'rect' ? (c.h * c.w) / UNITS.L[c.uL] ** 2 / 1e6 : area(c.dia / UNITS.L[c.uL]));

  // ---------- Датчик
  /** Поток массы у датчика кг/(с·м²): поворот и капли искажают его (условно) */
  function flux(s) {
    const a = ((s.skew || 0) * Math.PI) / 180,
      G = s.q / 3600 / area(s.bore);
    return G * (1 - 0.45 * Math.sin(a) ** 2);
  }
  const heat = (s) => DT * (KA + KB * film(s.gas) * (1 - s.dirt) * Math.sqrt(Math.max(0, flux(s)))) * (s.wet ? 1.09 + 0.07 * Math.sin(s.ms / 1310) + 0.05 * Math.sin(s.ms / 470) : 1);
  /** Что прибор думает о потоке по мощности нагрева и выбранному газу */
  const guess = (s) => (Math.max(0, heat(s) / DT - KA) / (KB * film(s.c.gas))) ** 2;

  function raw(s) {
    const c = s.c,
      A = duct(c),
      qm = s.G * A * 3600 * c.factor,
      sg = c.dir === 'rev' ? -1 : 1,
      rho = density(c.gas, c.press, s.Tm),
      rhoN = density(c.gas, ...REFS[c.ref]);
    const r = { qm: qm * sg, T: s.Tm, P: c.press, rho, rhoN, Te: s.amb + 14 };
    return r;
  }
  function derive(s, r) {
    r.qn = r.qm / r.rhoN;
    r.qv = r.qm / r.rho;
    r.qf = r.qm / density('air', ...FADS[s.c.fad]);
    r.v = r.qv / 3600 / duct(s.c);
    return r;
  }
  /** Измеренные величины с моделированием и отсечкой, основные единицы */
  function measure(s) {
    const r = derive(s, raw(s)),
      p = s.sim.proc;
    if (p) {
      const v = s.sim.val;
      if (p === 'qm') r.qm = v;
      else if (p === 'qn') r.qm = v * r.rhoN;
      else if (p === 'qv') r.qm = v * r.rho;
      else if (p === 'qf') r.qm = v * density('air', ...FADS[s.c.fad]);
      else r[p] = v;
      if (/^q/.test(p)) derive(s, r);
    }
    r.free = r.qm;
    if (s.cutOn) {
      r.qm = 0;
      derive(s, r);
    }
    return r;
  }
  function cutoff(s) {
    const { cvar, con, coff } = s.c;
    if (cvar === 'OFF' || !(con > 0)) return (s.cutOn = false);
    const was = s.cutOn;
    s.cutOn = false;
    const v = Math.abs(toUnit(s, cvar, measure(s)[cvar]));
    s.cutOn = v < con * (was ? 1 + coff / 100 : 1);
  }

  // ---------- Диагностика
  function scan(s) {
    if (!alive(s)) return [];
    const list = [],
      add = (code) => list.push({ code: String(code), key: CODES[code][0] + code, sig: CODES[code][0], sev: CODES[code][1], text: CODES[code][2], fix: CODES[code][3], en: CODES[code][4] }),
      r = measure(s),
      c = s.c,
      dead = s.broken === 'sensor' || s.broken === 'isem';
    if (s.broken === 'sensor') add('004');
    if (s.broken === 'isem') add(262);
    if (s.broken === 'io') add(275);
    if (s.loopOpen) add(803);
    if (s.sim.alarm) add(484);
    const max = limit(c.shape === 'round' ? c.dia / UNITS.L[c.uL] : 150);
    if (Math.abs(r.free) > max * 1.15) add(941);
    if (s.sim.proc) add(485);
    if (s.sim.mA != null) add(491);
    if (s.sim.event) add(495), CODES[s.sim.event] && !list.some((x) => x.code === s.sim.event) && add(s.sim.event);
    if (Math.abs(r.free) > max && Math.abs(r.free) <= max * 1.15) add(976);
    if (c.orange !== 'FIXED' && list.every((x) => x.sev !== AL)) {
      const i = wantmA(s, r);
      if (i > RANGES[c.orange][2] + 1e-9 || i < RANGES[c.orange][1] - 1e-9) add(441);
    }
    if (r.Te > 75) add(832);
    if (r.Te < -26) add(833);
    if (s.Tm > 180) add(834);
    if (s.Tm < -40) add(835);
    if (s.wet) add(979);
    if (s.cutOn && !dead) add(842);
    const rank = (x) => (x.sev === AL ? 0 : 10) + 'FCSM'.indexOf(x.sig);
    return list.filter((x, i) => list.findIndex((y) => y.code === x.code) === i).sort((a, b) => rank(a) - rank(b));
  }
  const failed = (list) => list.some((a) => a.sev === AL);

  // ---------- Выход
  const toUnit = (s, k, v) => {
    if (v == null) return null;
    const g = VARS[k]?.[2];
    if (!g) return v;
    const u = s.c['u' + g];
    return g === 'T' ? (u === '°F' ? v * 1.8 + 32 : v) : v * UNITS[g][u];
  };
  /** Обратно: из единиц прибора в основные */
  const fromUnit = (s, k, v) => {
    const g = VARS[k]?.[2];
    return !g || v == null ? v : g === 'T' ? (s.c.uT === '°F' ? (v - 32) / 1.8 : v) : v / UNITS[g][s.c['u' + g]];
  };
  function unit(s, k) {
    if (/^tot/.test(k)) {
      const v = s.c['t' + k.at(-1) + 'var'];
      return v === 'OFF' ? '' : s.c['t' + k.at(-1) + 'unit'];
    }
    if (k === 'out') return 'mA';
    const g = VARS[k]?.[2];
    return g ? s.c['u' + g] : '';
  }
  function wantmA(s, r) {
    const { ovar, orange, olo, ohi } = s.c,
      z = RANGES[orange][3];
    return z + ((20 - z) * (toUnit(s, ovar, r[ovar]) - olo)) / (ohi - olo || 1);
  }
  function output(s, r, list) {
    const c = s.c,
      [, lo, hi] = RANGES[c.orange];
    if (s.sim.mA != null) return s.sim.mA;
    if (c.orange === 'FIXED') return c.ofix;
    if (failed(list) && c.ofail !== 'ACT') return { MIN: 3.59, MAX: 22.5, LAST: s.last, DEF: c.ofailv }[c.ofail];
    return clamp(s.outF ?? wantmA(s, r), lo, hi);
  }
  /** Ток на клеммах 26–27, если петля цела */
  function current(s) {
    if (!alive(s) || s.loopOpen || s.broken === 'io') return 0;
    const i = output(s, measure(s), scan(s));
    return Math.max(0, i + (s.c.trim || 0));
  }

  // ---------- Время
  function step(s, dt) {
    let n = Math.round(dt * 1000);
    if (!(n > 0)) return s;
    s.ms += n;
    s.t = s.ms / 1000;
    if (!powered(s)) {
      s.boot = BOOT;
      s.up = 0;
      s.outF = null;
      s.sim = { proc: null, val: 0, mA: null, alarm: false, event: null };
      s.open = [];
      return s;
    }
    s.life += n / 1000;
    s.up += n / 1000;
    if (s.boot > 0) {
      s.boot -= n;
      if (s.boot <= 0) {
        s.boot = 0;
        note(s, 'I1089');
      } else return s;
    }
    const alarm = failed(scan(s)),
      kq = 1 - Math.exp(-0.001 / TAU),
      kt = 1 - Math.exp(-0.001 / TAUT),
      ko = s.c.odamp > 0 ? 1 - Math.exp(-0.001 / s.c.odamp) : 1,
      kd = s.c.ddamp > 0 ? 1 - Math.exp(-0.001 / s.c.ddamp) : 1,
      dead = s.broken === 'sensor' || s.broken === 'isem',
      G = guess(s);
    // Быстрая часть — по миллисекунде, отсечка и сообщения — раз за вызов
    let sum = [0, 0, 0];
    const m0 = () => measure(s);
    let r = m0();
    const fold = Math.min(n, 1000);
    const w = n / fold; // длинные промежутки идут крупнее, но не грубее 1000 шагов
    const p = (k) => (w === 1 ? k : 1 - (1 - k) ** w);
    const [a, b, d, e] = [kq, kt, ko, kd].map(p);
    const coarse = Math.max(1, Math.ceil(fold / 20));
    for (let i = 0; i < fold; i++) {
      if (!dead) {
        s.G += (G - s.G) * a;
        s.Tm += (s.T - s.Tm) * b;
      }
      if (i % coarse === 0) {
        cutoff(s);
        r = m0();
      }
      const want = wantmA(s, r);
      s.outF = s.outF == null ? want : s.outF + (want - s.outF) * d;
      const shown = r[s.c.d1] ?? 0;
      s.dispF = s.dispF == null ? shown : s.dispF + (shown - s.dispF) * e;
      for (let j = 0; j < 3; j++) sum[j] += w;
      if (!alarm) {
        s.lastQ = r;
      }
      for (let j = 0; j < 3; j++) count(s, j, r, alarm, w / 3.6e6);
    }
    if (!alarm) s.last = clamp(s.outF, ...RANGES[s.c.orange].slice(1, 3));
    watch(s);
    return s;
  }
  function count(s, j, r, alarm, hours) {
    const v = s.c['t' + (j + 1) + 'var'],
      mode = s.c['t' + (j + 1) + 'mode'],
      fail = s.c['t' + (j + 1) + 'fail'],
      q = s.tot[j];
    if (v === 'OFF' || !q.run || (alarm && fail === 'STOP')) return;
    const x = (alarm && fail === 'LAST' && s.lastQ ? s.lastQ : r)[v];
    if ((mode === 'FWD' && x < 0) || (mode === 'REV' && x > 0)) return;
    q.sum += (mode === 'REV' ? -x : x) * hours; // в кг, Нм³ или м³
  }
  function watch(s) {
    const now = scan(s).map((a) => a.key),
      was = s.open;
    for (const k of now) if (!was.includes(k)) note(s, k);
    for (const k of was)
      if (!now.includes(k)) {
        note(s, k, false);
        s.prev = { key: k, t: Math.floor(s.life) };
      }
    s.open = now;
  }
  function settle(s) {
    if (!powered(s)) return s;
    s.boot = 0;
    if (s.broken !== 'sensor' && s.broken !== 'isem') {
      s.G = guess(s);
      s.Tm = s.T;
    }
    cutoff(s);
    const r = measure(s);
    s.outF = wantmA(s, r);
    s.dispF = r[s.c.d1] ?? 0;
    const list = scan(s);
    if (!failed(list)) {
      s.last = clamp(s.outF, ...RANGES[s.c.orange].slice(1, 3));
      s.lastQ = r;
    }
    watch(s);
    return s;
  }

  // ---------- Показания
  function hart(s) {
    if (!powered(s)) return { ok: false, why: s.supply > 0 ? 'Прибор не запустился: проверьте питание на клеммах 1 и 2' : 'Прибор без питания: у него отдельное питание на клеммах 1 и 2' };
    if (s.boot > 0) return { ok: false, why: 'Прибор запускается' };
    if (s.broken === 'io') return { ok: false, why: 'Модуль ввода-вывода 1 неисправен: HART идёт через него' };
    if (s.loopOpen) return { ok: false, why: 'Обрыв на клеммах 26 и 27' };
    if (s.loopR < 250) return { ok: false, why: 'Сопротивление петли меньше 250 Ом' };
    return { ok: true, why: '' };
  }
  function read(s) {
    const live = alive(s),
      list = scan(s),
      bad = failed(list),
      r = live ? measure(s) : {},
      dead = !live || s.broken === 'sensor' || s.broken === 'isem',
      o = { live, boot: s.boot > 0 && powered(s), alerts: list, alarm: bad, W: live && !dead ? heat(s) * 1000 : 0, dT: live && !dead ? DT : 0, hart: hart(s), cut: s.cutOn && live };
    for (const k of ['qm', 'qn', 'qv', 'qf', 'rho', 'v']) o[k] = dead ? null : r[k];
    o.T = dead ? null : r.T;
    o.P = live ? r.P : null;
    o.Te = live ? r.Te : null;
    o.rhoN = live ? r.rhoN : null;
    o.out = live ? output(s, r, list) : 0;
    o.mA = current(s);
    o.tot = s.tot.map((q) => q.sum);
    o.free = live ? r.free : null;
    const top = list[0];
    o.status = !powered(s) ? 'off' : s.boot > 0 ? 'boot' : top ? (bad ? 'alarm' : 'warn') : 'ok';
    o.sig = top?.sig || '';
    // Светодиоды платы: РЭ, с. 149
    o.led = { power: powered(s) ? 'green' : '', state: !powered(s) ? '' : s.boot > 0 ? 'redgreen' : bad ? 'red' : top ? 'redblink' : 'green', link: '' };
    return o;
  }
  const perUnit = (s, i) => UNITS[FLOWS[s.c['t' + (i + 1) + 'var']]][s.c['t' + (i + 1) + 'unit']];
  /** Величина в единицах прибора */
  function val(s, k, r = read(s)) {
    if (/^tot/.test(k)) {
      const i = +k.at(-1) - 1,
        v = s.c['t' + (i + 1) + 'var'];
      return v === 'OFF' ? null : r.tot[i] * perUnit(s, i);
    }
    if (k === 'out') return r.live ? r.out : null;
    return toUnit(s, k, r[k]);
  }

  // ---------- Запись
  function locked(s, k, from) {
    if (!alive(s)) return s.boot > 0 && powered(s) ? 'Прибор запускается, подождите' : 'Прибор без питания';
    if (s.wp && k !== 'contrast') return 'Заблокировано аппаратно: переключатель WP на плате в положении ON';
    if (from === 'lcd' && s.code && s.role !== 'maint' && !FREE.includes(k)) return 'Уровень доступа «Оператор»: введите код доступа';
    return '';
  }
  function write(s, k, v, from = 'hart') {
    const q = PARAMS[k];
    if (!q) return { ok: false, why: 'Нет такого параметра' };
    const why = locked(s, k, from);
    if (why) return { ok: false, why };
    if (q[0] === 'n') {
      v = typeof v === 'number' ? v : Number(String(v).trim().replace(',', '.').replace('−', '-') || NaN);
      if (!Number.isFinite(v)) return { ok: false, why: 'Введите число' };
      const [lo, hi] = bounds(s, k);
      if (v < lo || v > hi) return { ok: false, why: 'Допустимо от ' + lo + ' до ' + hi };
      if (k === 'poll' && v % 1) return { ok: false, why: 'Адрес — целое число' };
      if ((k === 'ohi' && v === s.c.olo) || (k === 'olo' && v === s.c.ohi)) return { ok: false, why: 'Начало и конец диапазона совпали' };
    } else if (q[0] === 'o') {
      const o = q[1](s).find((x) => String(x[0]) === String(v));
      if (!o) return { ok: false, why: 'Нет такого варианта' };
      v = o[0];
      if (k === 'app' && v === 'air') s.c.gas = 'air';
      if (k === 'gas' && v !== 'air') s.c.app = 'gas';
    } else {
      v = String(v).trim();
      if (!v || v.length > q[1]) return { ok: false, why: 'От 1 до ' + q[1] + ' знаков' };
    }
    const same = s.c[k] === v;
    // Новая единица: шкалы и пороги пересчитываются, физический смысл не меняется
    if (!same && /^u/.test(k)) rescale(s, k, v);
    if (/^t\dvar$/.test(k) && !same && v !== 'OFF') (s.c['t' + k[1] + 'unit'] = s.c['u' + FLOWS[v]]), (s.c['p' + k[1]] = 0);
    if (!same && k === 'ovar') {
      s.c.ovar = v;
      const [lo, hi] = SPAN[v] || [0, 100];
      s.c.olo = +toUnit(s, v, lo).toFixed(3);
      s.c.ohi = +toUnit(s, v, hi).toFixed(3);
    }
    if (!same && k === 'cvar' && v !== 'OFF') s.c.con = +toUnit(s, v, { qm: 40, qn: 31, qv: 5.7, qf: 33.7 }[v]).toFixed(2);
    s.c[k] = v;
    if (/^(ovar|orange|olo|ohi|u)/.test(k)) s.outF = null;
    if (/^(d1|u)/.test(k)) s.dispF = null;
    if (/^t\dvar$/.test(k) && !same) s.tot[+k[1] - 1].sum = 0;
    if (!same) {
      cutoff(s);
      note(s, 'I1091');
    }
    return { ok: true, why: '' };
  }
  const SPAN = { qm: [0, 4000], qn: [0, 3100], qf: [0, 3370], qv: [0, 570], T: [0, 100], rho: [0, 20], v: [0, 20], P: [0, 10], Te: [0, 100] };
  function rescale(s, k, u) {
    const g = k.slice(1),
      f = g === 'T' ? null : UNITS[g][u] / UNITS[g][s.c[k]],
      by = (v) => +(f == null ? (u === '°F' ? v * 1.8 + 32 : (v - 32) / 1.8) : v * f).toPrecision(6),
      of = (x) => VARS[x]?.[2] === g;
    if (g === 'L') for (const x of ['dia', 'h', 'w']) s.c[x] = by(s.c[x]);
    if (of(s.c.ovar)) (s.c.olo = by(s.c.olo)), (s.c.ohi = by(s.c.ohi));
    if (of(s.c.cvar)) s.c.con = by(s.c.con);
    if (of(s.c.d1)) (s.c.b0 = by(s.c.b0)), (s.c.b100 = by(s.c.b100));
  }
  /** Управление сумматором: РЭ, с. 142 */
  const TOTAL = { RUN: ['Суммировать', 'Totalize'], RESET_HOLD: ['Сбросить + удерживать', 'Reset + hold'], PRESET_HOLD: ['Предварительно задать + удерживать', 'Preset + hold'], RESET_RUN: ['Сбросить + суммировать', 'Reset + totalize'], PRESET_RUN: ['Предустановка + суммирование', 'Preset + totalize'], HOLD: ['Удержание', 'Hold'] };
  function total(s, i, act, preset = s.c['p' + (i + 1)]) {
    const why = locked(s, 'fmt', 'hart');
    if (why) return { ok: false, why };
    if (s.c['t' + (i + 1) + 'var'] === 'OFF') return { ok: false, why: 'Сумматор выключен' };
    if (!TOTAL[act]) return { ok: false, why: 'Нет такого действия' };
    const q = s.tot[i],
      k = perUnit(s, i);
    if (/^RESET/.test(act)) q.sum = 0;
    if (/^PRESET/.test(act)) q.sum = preset / k;
    q.run = !/HOLD/.test(act);
    return { ok: true, why: '' };
  }
  function resetAll(s) {
    const why = locked(s, 'fmt', 'hart');
    if (why) return { ok: false, why };
    for (const q of s.tot) (q.sum = 0), (q.run = true);
    note(s, 'I1624');
    return { ok: true, why: '' };
  }
  function simulate(s, patch) {
    const why = locked(s, 'sim', 'hart');
    if (why) return { ok: false, why };
    if (patch.mA != null && !(patch.mA >= 3.59 && patch.mA <= 22.5)) return { ok: false, why: 'Допустимо от 3.59 до 22.5 mA' };
    if (patch.val != null && !Number.isFinite(patch.val)) return { ok: false, why: 'Введите число' };
    if (patch.proc) patch = { ...patch, val: patch.val ?? 0 };
    Object.assign(s.sim, patch);
    cutoff(s);
    watch(s);
    return { ok: true, why: '' };
  }
  function access(s, code) {
    const ok = !s.code || code === s.code;
    if (ok && s.role !== 'maint') note(s, 'I1256');
    if (ok) s.role = 'maint';
    return { ok, why: ok ? '' : 'Неверный код доступа' };
  }
  function setCode(s, code) {
    const why = locked(s, 'code', 'lcd');
    if (why) return { ok: false, why };
    if (code.length > 16) return { ok: false, why: 'Не больше 16 знаков' };
    s.code = code;
    s.role = 'maint';
    note(s, 'I1256');
    return { ok: true, why: '' };
  }
  /** Дисплей вернулся к показаниям: через 60 с запись снова закрыта (РЭ, с. 132) */
  const lock = (s) => s.code && (s.role = 'oper');
  function protect(s, on) {
    if (s.wp === on) return;
    s.wp = on;
    if (alive(s)) note(s, on ? 'I1625' : 'I1626');
  }
  function restart(s) {
    if (!powered(s)) return { ok: false, why: 'Прибор без питания' };
    s.boot = BOOT;
    s.up = 0;
    s.sim = { proc: null, val: 0, mA: null, alarm: false, event: null };
    s.open = [];
    s.outF = null;
    return { ok: true, why: '' };
  }
  function factory(s) {
    const why = locked(s, 'reset', 'hart');
    if (why) return { ok: false, why };
    s.c = config();
    s.code = '';
    s.role = 'maint';
    restart(s);
    note(s, 'I1634');
    return { ok: true, why: '' };
  }
  /** Копия настройки в HistoROM: РЭ, с. 127–128 */
  function store(s, act) {
    const why = locked(s, 'store', 'hart');
    if (why && !/^(compare|look)$/.test(act)) return { ok: false, why };
    if (act === 'save') (s.backup = { ...s.c }), (s.saved = s.life);
    if (act === 'restore') {
      if (!s.backup) return { ok: false, why: 'Нет резервной копии' };
      s.c = { ...s.backup };
      s.outF = s.dispF = null;
      note(s, 'I1091');
    }
    if (act === 'clear') s.backup = null;
    // Копия последнего сравнения: до него прибор пишет «Check not done»
    const diff = s.backup ? Object.keys(s.c).filter((k) => s.c[k] !== s.backup[k]) : null;
    if (act !== 'look') s.cmp = act === 'compare' ? (!diff ? 'none' : diff.length ? 'diff' : 'same') : null;
    return { ok: true, why: '', diff, text: !diff ? 'Нет резервной копии' : diff.length ? 'Настройки не идентичны' : 'Настройки идентичны' };
  }
  /** Наработка: 91d02h10m05s */
  const span = (x) => {
    x = Math.floor(x);
    const p = (v) => String(v).padStart(2, '0');
    return Math.floor(x / 86400) + 'd' + p(Math.floor(x / 3600) % 24) + 'h' + p(Math.floor(x / 60) % 60) + 'm' + p(x % 60) + 's';
  };
  const nameOf = (k, en) => (EVENTS[k] ? (en ? EVENTS_EN : EVENTS)[k] : CODES[k.slice(1)]?.[en ? 4 : 2]);
  /** Глубина врезки: 0,3·A + B + (C1 + C2), не меньше 100 мм (РЭ, с. 21) */
  const depth = (A, B, C) => Math.max(100, 0.3 * A + B + C);
  return { GASES, VARS, PARAMS, UNITS, FLOWS, bounds, options, fromUnit, RANGES, FAILS, CODES, TOTAL, REFS, refName, init, config, step, settle, read, val, unit, toUnit, get, write, total, resetAll, simulate, access, setCode, lock, locked, protect, restart, factory, store, current, powered, alive, density, limit, span, nameOf, depth, film };
})();
if (typeof module !== 'undefined') module.exports = FlowModel;
