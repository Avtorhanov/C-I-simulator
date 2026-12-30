/*
Тепловой расходомер Proline t-mass (HART 7) на экране AMS Trex. Расчёт — core/flow/model.js.

Экран. У этого прибора Trex открывает не «приборную панель» с Overview и Service Tools, а «Онлайн режим»: внизу только «Меню» и «Онлайн режим»,
 выше — меню самого прибора списком. Вид — по фотографии Trex на t-mass и руководству Trex (ред. 3 на русском, §3.8, 3.14.3, 3.14.4):
 имя пункта слева, значение второй строкой справа, карандаш у того, что меняют; правка жёлтая, запись — «Отпр.» и «Отправить».
Дерево, названия и границы. РЭ t-mass F 300 HART BA01992D/06/EN/01.20: Setup с. 75–112, Simulation с. 120–122, Operation с. 125 и 131,
 Diagnostics с. 126–130 и 149–155, HART с. 69–73. То же по-русски — РЭ I 300 BA01993D/53/RU/03.23-00: её датчик стоит на стенде.
Условно:
 - верхний уровень Expert и то, что повторяется внутри него: РЭ даёт только пути к HART output и Sensor; описание прибора (DD) не загружено;
 - Process pressure в Reference conditions: место параметра в РЭ не указано;
 - токовый выход пассивный: петлю питает шкаф 24 В, прибор питается отдельно с клемм 1 и 2.
Не показаны пункты, которых нет у исполнения стенда: WLAN, входы, импульсный и релейный выходы, архив данных, подстройка по месту.
*/
function TrexTmass(h) {
  const M = FlowModel;
  const { btn, info, note, form, inpt, put, icon } = h;
  const s = () => h.s();
  const num = (x, n = 2) => Number(x).toFixed(n).replace(/^-(0(\.0+)?)$/, '$1');
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

  function init() {
    const a = M.init({ q: 2000 });
    if (typeof FlowMenu !== 'undefined') a.hmi = FlowMenu.init();
    Object.assign(a, { stack: ['overview'], online: true, hist: [], events: [], pend: {}, edit: null, pick: null, pop: null, fav: [], filter: 'ALL', cat: 'P', lid: false, flap: false, failure: 'ok', probing: true });
    // Общая часть Trex показывает s.tag: это тег из настройки прибора
    return Object.defineProperty(a, 'tag', { enumerable: false, get: () => a.c.tag });
  }
  const mute = (a = s()) =>
    !M.powered(a) ? 'Прибор без питания на клеммах 1 и 2. Петля под напряжением, но отвечать некому: у расходомера питание отдельное.' : a.boot > 0 ? 'Прибор запускается, подождите несколько секунд.' : a.broken === 'io' ? 'Модуль ввода-вывода неисправен: HART идёт через него.' : '';
  function advance(a, dt) {
    const p = h.pOf(a);
    a.loopOpen = !(p.dev && ((p.on && !p.wrong) || (!p.on && p.ext && !p.cut)));
    a.com = a.online && !a.loopOpen;
    M.step(a, dt);
  }
  const key = (a) => [a.q, a.failure, a.wp, a.boot, a.loopOpen, JSON.stringify(a.sim), JSON.stringify(a.c)].join();
  const read = (a = s()) => (a.seen?.t === a.ms && a.seen.k === key(a) ? a.seen.r : (a.seen = { t: a.ms, k: key(a), r: M.read(a) }).r);
  const val = (k, a = s(), r = read(a)) => { const v = M.val(a, k, r); return v == null || !isFinite(v) ? '—' : num(v, M.VARS[k][3]) + ' ' + M.unit(a, k); };
  const diag = (x) => (x ? x.key + ' ' + (x.en || M.nameOf(x.key, true)) : '---');
  function vals() {
    const a = s(), r = read(a), o = {};
    for (const k in M.VARS) o['f' + k] = val(k, a, r);
    o.now = diag(r.alerts[0]);
    o.prev = diag(a.prev);
    o.iout = r.live ? num(r.out) + ' mA' : '—';
    o.imeas = num(r.mA) + ' mA';
    for (const k of ['pv', 'sv', 'tv', 'qv']) o['h' + k] = M.VARS[a.c[k]] ? val(a.c[k], a, r) : '—';
    o.up = M.span(a.up);
    o.life = M.span(a.life);
    for (const i of [1, 2, 3, 4, 5]) o['dg' + i] = diag(r.alerts[i - 1]);
    return o;
  }

  // ---------- Параметры: из модели и команды прибора, которые в его меню стоят такими же строками
  const TWO = [['OFF', 'Off'], ['ON', 'On']], CAT = { S: 'Sensor', E: 'Electronics', C: 'Configuration', P: 'Process' };
  // Категория события — по номеру: до 199 сенсор, до 399 электроника, до 599 настройка, дальше процесс (РЭ F 300, с. 146–149)
  const catOf = (c) => (+c < 200 ? 'S' : +c < 400 ? 'E' : +c < 600 ? 'C' : 'P');
  const SIMS = ['484', '485', '491', '495'];
  const act = (en, ru, opts, get, set, more = {}) => ({ type: 'o', en, ru, opts, get, set, ...more });
  const ACTS = {
    xproc: act('Assign simulation process variable', 'Какую величину моделировать', () => [['OFF', 'Off'], ...['T', 'qm', 'qn', 'qf', 'qv', 'rho', 'v'].map((k) => [k, M.VARS[k][1]])], (a) => a.sim.proc || 'OFF', (a, v) => M.simulate(a, { proc: v === 'OFF' ? null : v, val: 0 })),
    xval: { type: 'n', en: 'Process variable value', ru: 'Значение моделируемой величины', lim: [-1e9, 1e9], unit: (a) => M.unit(a, a.sim.proc), get: (a) => M.toUnit(a, a.sim.proc, a.sim.val), set: (a, v) => M.simulate(a, { val: M.fromUnit(a, a.sim.proc, v) }), when: (a) => !!a.sim.proc },
    xcur: act('Current output 1 simulation', 'Моделирование токового выхода 1', () => TWO, (a) => (a.sim.mA == null ? 'OFF' : 'ON'), (a, v) => M.simulate(a, { mA: v === 'ON' ? 3.59 : null })),
    xma: { type: 'n', en: 'Value current output 1', ru: 'Ток, который выдаёт выход 1', lim: [3.59, 22.5], unit: () => 'mA', get: (a) => a.sim.mA, set: (a, v) => M.simulate(a, { mA: v }), when: (a) => a.sim.mA != null },
    xalarm: act('Device alarm simulation', 'Моделирование аварии прибора', () => TWO, (a) => (a.sim.alarm ? 'ON' : 'OFF'), (a, v) => M.simulate(a, { alarm: v === 'ON' })),
    xcat: act('Diagnostic event category', 'Категория диагностического события', () => Object.entries(CAT), (a) => a.cat, (a, v) => ((a.cat = v), { ok: true })),
    xev: act('Diagnostic event simulation', 'Моделирование диагностического события', (a) => [['OFF', 'Off'], ...Object.keys(M.CODES).filter((c) => catOf(c) === a.cat && !SIMS.includes(c)).sort().map((c) => [c, M.CODES[c][0] + c + ' ' + M.CODES[c][4]])], (a) => a.sim.event || 'OFF', (a, v) => M.simulate(a, { event: v === 'OFF' ? null : v })),
    ...Object.fromEntries([1, 2, 3].map((i) => ['xtot' + i, act('Control Totalizer ' + i, 'Управление сумматором ' + i + ': счёт, сброс, останов', () => Object.entries(M.TOTAL).map(([k, x]) => [k, x[1]]), (a) => (a.tot[i - 1].run ? 'RUN' : 'HOLD'), (a, v) => M.total(a, i - 1, v), { when: (a) => a.c['t' + i + 'var'] !== 'OFF' })])),
    xzero: act('Reset all totalizers', 'Сбросить все сумматоры', () => [['NO', 'Cancel'], ['RESET', 'Reset + totalize']], () => 'NO', (a) => M.resetAll(a)),
    xconf: act('Configuration management', 'Копия настройки в памяти прибора: снять, сравнить, вернуть', () => [['NO', 'Cancel'], ['save', 'Execute backup'], ['restore', 'Restore'], ['compare', 'Compare'], ['clear', 'Clear backup data']], () => 'NO', (a, v) => M.store(a, v)),
    xcode: { type: 't', en: 'Enter access code', ru: 'Ввести код доступа', lim: 16, secret: true, get: () => '', set: (a, v) => M.access(a, v) },
    xdef: { type: 't', en: 'Define access code', ru: 'Задать код доступа. Он закрывает настройку с дисплея, на HART не действует', lim: 16, secret: true, get: () => '', set: (a, v, p) => (p.xdef2 === v ? M.setCode(a, v) : { ok: false, why: 'повторите тот же код в Confirm access code' }) },
    xdef2: { type: 't', en: 'Confirm access code', ru: 'Повторить код доступа', lim: 16, secret: true, get: () => '', set: (a, v, p) => (p.xdef === v ? { ok: true } : { ok: false, why: 'коды не совпали' }) },
    xdrop: { type: 't', en: 'Reset access code', ru: 'Сброс кода доступа: код сброса даёт сервисная служба', lim: 32, get: () => '', set: () => ({ ok: false, why: 'неверный код сброса, его выдаёт сервисная служба изготовителя' }) },
    xdev: act('Device reset', 'Сброс настройки или перезапуск прибора', () => [['NO', 'Cancel'], ['factory', 'To delivery settings'], ['restart', 'Restart device']], () => 'NO', (a, v) => (v === 'restart' ? M.restart(a) : M.factory(a))),
    xfilter: act('Filter options', 'Какие события показать в журнале', () => [['ALL', 'All'], ['F', 'Failure (F)'], ['C', 'Function check (C)'], ['S', 'Out of specification (S)'], ['M', 'Maintenance required (M)'], ['I', 'Information (I)']], (a) => a.filter, (a, v) => ((a.filter = v), { ok: true })),
  };
  const HINT = {
    app: 'Воздух — свойства заложены. Для другого газа выберите Gas or gas mixture, затем газ.', gas: 'Каждый газ уносит тепло по-своему. Чужой газ в настройке — ошибка по расходу без сообщений.', press: 'Абсолютное давление в трубе. Нужно для плотности, объёма и скорости. На массу почти не влияет.',
    dia: 'Внутренний диаметр по замеру. Ошибка по расходу растёт как квадрат диаметра.', factor: 'Поправка на монтаж: 1 — без поправки. Уточняют по эталону или балансу.', dir: 'Стрелка на датчике должна смотреть по потоку.', shape: 'Круглая труба или прямоугольный короб.',
    ovar: 'Какая величина управляет током.', orange: 'NAMUR: 3,8–20,5 мА — рабочая область, остальное для аварии.', olo: 'Расход для 4 мА. Должен совпадать со шкалой РСУ.', ohi: 'Расход для 20 мА. Должен совпадать со шкалой РСУ.', odamp: 'Сглаживает ток: 0 — без сглаживания.', ofail: 'Что выдаёт прибор при аварии. Max. — 22,5 мА, Min. — 3,59 мА.', ofailv: 'Ток при аварии, если выбрано Defined value.',
    cvar: 'По какой величине отсекают малый расход.', con: 'Ниже этого значения расход считается нулевым.', coff: 'На сколько процентов расход должен подняться над порогом, чтобы отсечка снялась.', tag: 'До 32 знаков. Виден на дисплее прибора.', poll: 'С завода 0. С другим адресом Trex находит прибор через опрос по адресу.', burst: 'Прибор сам повторяет сообщение без запроса.',
    ddamp: 'Сглаживает цифры на дисплее. На ток не влияет.', lang: 'Язык меню на самом приборе.', uqv: 'Рабочий объём. С завода l/h.', uqn: 'Объём, приведённый к эталонным условиям.', contrast: 'Меняется даже при включённой защите записи.',
  };
  // Подписи Trex там, где они длиннее, чем в меню дисплея
  const NAMES = { press: 'Pressure', poll: 'HART address' };
  const D = (k) => {
    const q = M.PARAMS[k];
    return ACTS[k] || { type: q[0], en: NAMES[k] || q[3], ru: q[2], opts: (a) => M.options(a, k).map((x) => [x[0], x[2] ?? x[1]]), lim: q[0] === 't' ? q[1] : null, unit: q[4], get: (a) => a.c[k], set: (a, v) => M.write(a, k, v, 'hart') };
  };
  const has = (k) => k in s().pend;
  /** Прибор с ещё не отправленными правками: по нему видно, какие строки показать и какие варианты предложить. Единицы меняются последними, поэтому сюда не входят. */
  function ahead() {
    const a = s(), { pend } = a;
    const c = { ...a.c }, sim = { ...a.sim };
    for (const k in pend) if (k in c && !/^u|unit$/.test(k)) c[k] = pend[k];
    if ('app' in pend && pend.app === 'air') c.gas = 'air';
    if ('xproc' in pend) sim.proc = pend.xproc === 'OFF' ? null : pend.xproc;
    if ('xcur' in pend) sim.mA = pend.xcur === 'OFF' ? null : sim.mA ?? 3.59;
    if ('xproc' in pend && !('xval' in pend)) sim.val = 0;
    return { ...a, c, sim, cat: pend.xcat || a.cat };
  }
  const VIEW = {
    dia: (c) => c.shape === 'round', h: (c) => c.shape === 'rect', w: (c) => c.shape === 'rect', gas: (c) => c.app === 'gas', gtype: (c) => c.app === 'gas', fad: (c) => c.app === 'air',
    olo: (c) => c.orange !== 'FIXED', ohi: (c) => c.orange !== 'FIXED', odamp: (c) => c.orange !== 'FIXED', ofail: (c) => c.orange !== 'FIXED', ofix: (c) => c.orange === 'FIXED', ofailv: (c) => c.ofail === 'DEF' && c.orange !== 'FIXED',
    con: (c) => c.cvar !== 'OFF', coff: (c) => c.cvar !== 'OFF', htext: (c) => c.head === 'TEXT',
    ...Object.fromEntries([1, 2, 3].flatMap((i) => ['t' + i + 'unit', 't' + i + 'mode', 't' + i + 'fail', 'p' + i].map((k) => [k, (c) => c['t' + i + 'var'] !== 'OFF']))),
  };
  const seen = (k, x) => (D(k).when ? D(k).when(x) : !VIEW[k] || VIEW[k](x.c));
  const lim = (k, x) => (ACTS[k] ? D(k).lim : M.bounds(x, k));
  const shape = (k, v, x = s()) => {
    const d = D(k);
    if (d.type === 'o') return (d.opts(x).find((o) => String(o[0]) === String(v)) || ['', ''])[1];
    if (d.type === 'n') return +Number(v).toFixed(4) + (d.unit?.(x) ? ' ' + d.unit(x) : '');
    return d.secret && v ? '*'.repeat(String(v).length) : esc(v);
  };
  const cur = (k, x = ahead()) => (has(k) ? s().pend[k] : D(k).get(x));
  const show = (k, x = ahead()) => shape(k, cur(k, x), x);

  // ---------- Дерево меню
  const P = (...k) => k.map((p) => ({ p })), L = (t, v) => ({ t, v }), T = (t, f) => ({ t, f }), G = (g) => ({ g });
  const access = [T('Locking status', (a) => (a.wp ? 'Hardware locked' : 'None')), T('Access status', () => 'Maintenance')];
  const DISP = ['fmt', 'd1', 'b0', 'b100', 'n1', 'd2', 'n2', 'd3', 'n3', 'd4', 'n4', 'lang', 'dint', 'ddamp', 'head', 'htext', 'sep', 'contrast', 'light'];
  // страница: [название на экране, по-русски, строки]
  const TREE = {
    overview: ['Online', 'Меню прибора', [G('foper'), G('fset'), G('fdiag'), G('fexp')]],
    foper: ['Operation', 'Управление: блокировка, дисплей, сумматоры', [...access, G('fdisp'), G('fhand')]],
    fhand: ['Totalizer handling', 'Управление сумматорами', [...[1, 2, 3].flatMap((i) => P('xtot' + i, 'p' + i)), ...P('xzero')]],
    fset: ['Setup', 'Настройка', [...P('tag'), G('fmode'), G('fref'), G('fins'), G('funit'), G('fio'), G('fout'), G('fdisp'), G('fcut'), G('fadv')]],
    fmode: ['Measurement mode', 'Режим измерений: какой газ в трубе', P('app', 'gtype', 'gas')],
    fref: ['Reference conditions', 'Эталонные условия: к ним приводят объём', P('ref', 'fad')],
    fins: ['Sensor adjustment', 'Настройка сенсора: труба, направление, коэффициент', P('dir', 'factor', 'shape', 'dia', 'h', 'w')],
    funit: ['System units', 'Единицы измерения', P('uqm', 'um', 'uqn', 'uvn', 'uqv', 'uvv', 'ufq', 'ufv', 'ue', 'uen', 'ucal', 'urho', 'uT', 'uP', 'uv', 'uL', 'date')],
    fio: ['I/O configuration', 'Какие модули входов и выходов стоят в приборе', [T('I/O module 1 terminal numbers', () => '26-27 (I/O 1)'), T('I/O module 1 information', () => 'HART'), T('I/O module 1 type', () => 'Current output')]],
    fout: ['Current output 1', 'Токовый выход: величина, шкала, режим отказа', [...P('ovar'), T('Terminal number', () => '26-27 (I/O 1)'), ...P('orange'), T('Signal mode', () => 'Passive'), ...P('olo', 'ohi', 'ofix', 'odamp', 'ofail', 'ofailv')]],
    fdisp: ['Display', 'Дисплей прибора', P(...DISP)],
    fcut: ['Low flow cut off', 'Отсечка малого расхода', P('cvar', 'con', 'coff')],
    fadv: ['Advanced setup', 'Расширенная настройка', [...P('xcode'), G('ft1'), G('ft2'), G('ft3'), G('fdisp'), G('fback'), G('fadm')]],
    ...Object.fromEntries([1, 2, 3].map((i) => ['ft' + i, ['Totalizer ' + i, 'Настройка сумматора ' + i, P('t' + i + 'var', 't' + i + 'unit', 't' + i + 'mode', 't' + i + 'fail')]])),
    fback: ['Configuration backup', 'Резервная копия настройки', [L('Operating time', 'life'), T('Last backup', (a) => (a.backup ? M.span(a.saved) : '---')), ...P('xconf'), T('Backup state', () => 'None'), T('Comparison result', (a) => ({ same: 'Settings identical', diff: 'Settings not identical', none: 'No backup available' })[a.cmp] || 'Check not done')]],
    fadm: ['Administration', 'Код доступа и сброс прибора', [G('fdef'), G('fdrop'), ...P('xdev')]],
    fdef: ['Define access code', 'Задать код доступа', P('xdef', 'xdef2')],
    fdrop: ['Reset access code', 'Сбросить код доступа', [L('Operating time', 'life'), ...P('xdrop')]],
    fdiag: ['Diagnostics', 'Диагностика', [L('Actual diagnostics', 'now'), L('Previous diagnostics', 'prev'), L('Operating time from restart', 'up'), L('Operating time', 'life'), G('flist'), G('fbook'), G('finfo'), G('fmeas'), G('fsim')]],
    flist: ['Diagnostic list', 'Все действующие сообщения, до пяти', [1, 2, 3, 4, 5].map((i) => L('Diagnostics' + (i > 1 ? ' ' + i : ''), 'dg' + i))],
    fbook: ['Event logbook', 'Журнал событий', [...P('xfilter'), G('flog')]],
    flog: ['Event list', 'Список событий', []],
    finfo: ['Device information', 'Паспорт прибора', [...P('tag'), T('Serial number', () => 'учебный'), T('Firmware version', () => '01.00.00'), T('Device name', () => 't-mass 300/500'), T('Order code', () => 'учебный'), T('ENP version', () => '2.02.00'), T('Device revision', () => '1'), T('Device type', () => '0x1160'), T('Manufacturer ID', () => '0x11')]],
    fmeas: ['Measured values', 'Измеренные значения', [G('fpv'), G('fsys'), G('fval'), G('ftot')]],
    fpv: ['Process variables', 'Переменные процесса', ['qm', 'qn', 'qv', 'qf', 'T', 'rho', 'v'].map((k) => ({ ...L(M.VARS[k][1], 'f' + k), when: (x) => k !== 'qf' || x.c.app === 'air' })).concat(T('Process pressure', (a) => num(a.c.press) + ' bar a'))],
    fsys: ['System values', 'Температура электроники', [L('Electronic temperature', 'fTe')]],
    fval: ['Output values', 'Что выдаёт выход', [G('fval1')]],
    fval1: ['Current output 1', 'Ток выхода 1', [L('Output current 1', 'iout'), L('Measured current 1', 'imeas')]],
    ftot: ['Totalizer', 'Показания сумматоров', [1, 2, 3].flatMap((i) => [L('Totalizer value ' + i, 'ftot' + i), T('Totalizer overflow ' + i, () => '0')].map((x) => ({ ...x, when: (y) => y.c['t' + i + 'var'] !== 'OFF' })))],
    fsim: ['Simulation', 'Моделирование: проверка петли и аварии', P('xproc', 'xval', 'xcur', 'xma', 'xalarm', 'xcat', 'xev')],
    fexp: ['Expert', 'Все параметры прибора', [...access, G('fxsys'), G('fxsen'), G('fxout'), G('fcom'), G('fxapp'), G('fdiag')]],
    fxsys: ['System', 'Дисплей, копия настройки, администрирование', [G('fdisp'), G('fback'), G('fxdh'), G('fadm')]],
    fxdh: ['Diagnostic handling', 'Обработка сообщений', [T('Alarm delay', () => '0 s')]],
    fxsen: ['Sensor', 'Измерения, единицы, газ, труба, давление', [G('fmeas'), G('funit'), G('fxpro'), G('fxmode'), G('fins'), G('fxext')]],
    fxpro: ['Process parameters', 'Параметры процесса: демпфирование и отсечка', [T('Flow override', () => 'Off'), T('Flow damping', () => '0 s'), G('fcut')]],
    fxmode: ['Measurement mode', 'Режим измерений: газ и эталонные условия', [...P('app', 'gtype', 'gas'), G('fref')]],
    fxext: ['External compensation', 'Внешняя компенсация: давление газа', [T('Pressure compensation', () => 'Fixed value'), ...P('press')]],
    fxout: ['Output', 'Выходы', [G('fout')]],
    fcom: ['Communication', 'Связь', [G('fhart')]],
    fhart: ['HART output', 'Выход HART', [G('fhcfg'), G('fburst'), G('fhinf'), G('fhout')]],
    fhcfg: ['Configuration', 'Тег и адрес HART', [...P('tag', 'poll'), T('No. of preambles', () => '5'), T('Fieldbus writing access', () => 'Read + write')]],
    fburst: ['Burst configuration', 'Пакетный режим HART', [G('fb1')]],
    fb1: ['Burst configuration 1', 'Пакетное сообщение 1', [...P('burst'), T('Burst command 1', () => 'Command 2')]],
    fhinf: ['Information', 'Версии HART', [T('Device revision', () => '1'), T('Device type', () => '0x1160'), T('Manufacturer ID', () => '0x11'), T('HART revision', () => '7')]],
    fhout: ['Output', 'Какие величины уходят в PV, SV, TV, QV', [['pv', 'Primary'], ['sv', 'Secondary'], ['tv', 'Tertiary'], ['qv', 'Quaternary']].flatMap(([k, n]) => [...P(k), L(n + ' variable (' + k.toUpperCase() + ')', 'h' + k)])],
    fxapp: ['Application', 'Сумматоры', [...P('xzero'), G('fa1'), G('fa2'), G('fa3')]],
    ...Object.fromEntries([1, 2, 3].map((i) => ['fa' + i, ['Totalizer ' + i, 'Сумматор ' + i + ': настройка и управление', P('t' + i + 'var', 't' + i + 'unit', 'xtot' + i, 'p' + i, 't' + i + 'fail')]])),
  };
  const RING = '<svg class="ddGo" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.500"/><path d="M10 7.500l4.500 4.500-4.500 4.500"/></svg>';
  const row = (n, x) =>
    n.g ? btn(n.g, '<span>' + TREE[n.g][0] + '</span>' + RING, 'list')
    : n.p ? btn('e:' + n.p, '<span>' + D(n.p).en + '</span><em>' + show(n.p, x) + '</em>' + icon('pen', 18), 'list' + (has(n.p) ? ' edited' : ''))
    : n.v ? put(n.t, n.v) : info(n.t, n.f(s()));
  const rows = (list) => { const x = ahead(); return list.filter((n) => (n.p ? seen(n.p, x) : !n.when || n.when(x))).map((n) => row(n, x)).join(''); };

  function body(k) {
    const a = s();
    if (k === 'flog') {
      const list = a.log.filter((e) => a.filter === 'ALL' || e.code[0] === a.filter);
      return list.map((e) => info((e.on ? '' : '↪ ') + e.code + ' ' + M.nameOf(e.code, true), M.span(e.t))).join('') || info('---', '');
    }
    if (TREE[k]) return rows(TREE[k][2]) + menu();
    if (k === 'ffav') return a.fav.length ? rows(a.fav) + menu() : '<div class="cfNo">Избранных пунктов нет. Удерживайте строку меню: Добав. в Избранное.</div>';
    if (k === 'tedit') {
      const x = ahead(), d = D(a.edit), keys = '<div class="wizKeys bare">' + btn('tok', 'OK', 'act') + btn('back', 'Отмена', 'soft') + '</div>';
      if (d.type === 'o') return '<div class="ddPick">' + d.opts(x).map(([o, w]) => btn('o:' + o, '<i></i><span>' + w + '</span>', 'list' + (String(a.pick) === String(o) ? ' on' : ''))).join('') + '</div>' + form(keys);
      const v = cur(a.edit, x), l = d.type === 'n' ? lim(a.edit, x) : null;
      return form((d.type === 'n' ? inpt(d.en, 'tv', +Number(v).toFixed(4), d.unit?.(x) || '') + (Math.abs(l[1]) < 1e5 ? '<small class="ddLim">' + l.join('…') + '</small>' : '') : '<label>' + d.en + '<input id="tv" autocomplete="off" maxlength="' + d.lim + '" value="' + (d.secret ? '' : esc(v)) + '"></label>') + keys);
    }
    if (k === 'tsend')
      return (a.no ? note('<b>Прибор отклонил изменение.</b><br>' + a.no, 'warn') : '') +
        '<div class="ddSend">' + Object.keys(a.pend).map((x) => info(D(x).en, shape(x, a.pend[x], ahead()))).join('') + '</div>' +
        form('<div class="wizKeys three">' + btn('sdrop', 'Сбросить', 'soft') + btn('back', 'Отмена', 'soft') + btn('sgo', 'Отправить', 'act') + '</div>');
    return null;
  }
  // Долгое нажатие на строку: руководство Trex, §3.14, «Справка» и «Добав. в Избранное»
  const menu = () => {
    const k = s().pop;
    return k ? '<div class="ddPop">' + btn('hp:' + k, 'Справка') + btn('fv:' + k, inFav(k) >= 0 ? 'Удалить из Избранного' : 'Добав. в Избранное') + '</div>' : '';
  };
  const node = (k) => (k.startsWith('e:') ? { p: k.slice(2) } : { g: k });
  const inFav = (k) => s().fav.findIndex((n) => (n.g || 'e:' + n.p) === k);
  const hint = (k) => (k.startsWith('e:') ? (D(k.slice(2)).ru + (HINT[k.slice(2)] ? '. ' + HINT[k.slice(2)] : '')) : TREE[k]?.[1]);
  function hold(k) {
    if (!hint(k)) return false;
    s().pop = k;
    return true;
  }

  /** Список уходит целиком: выбор величин, значения, команды, единицы. Отказ возвращает прежнее состояние. */
  const RANK = (k) => (/^(app|ovar|cvar|xproc|xcur|xcat|t\dvar)$/.test(k) ? 0 : /^(u|t\dunit)/.test(k) ? 3 : k === 'xdev' ? 4 : /^x/.test(k) ? 2 : 1);
  function send(pend) {
    const a = s(), was = { c: { ...a.c }, sim: { ...a.sim }, tot: a.tot.map((x) => ({ ...x })), cat: a.cat };
    for (const k of Object.keys(pend).sort((x, y) => RANK(x) - RANK(y))) {
      const d = D(k), why = k === 'xfilter' ? '' : M.locked(a, k, 'hart'), r = why ? { ok: false, why } : d.set(a, pend[k], pend);
      if (!r.ok) {
        Object.assign(a, was);
        return { ok: false, why: d.en + ': ' + r.why };
      }
    }
    return { ok: true };
  }

  // ---------- Нажатия
  function action(k, { number, fail: bad }) {
    const a = s(), page = h.page(), pop = a.pop;
    a.pop = null;
    if (k.startsWith('hp:')) return h.render(true), h.toast(hint(k.slice(3))), true;
    if (k.startsWith('fv:')) {
      const at = inFav(k.slice(3));
      if (at < 0) a.fav.push(node(k.slice(3)));
      else a.fav.splice(at, 1);
      h.toast(at < 0 ? 'Добавлено в Избранное' : 'Удалено из Избранного');
      return h.render(true), true;
    }
    if (k === 'dtag') return h.toast('На Trex касание тега выбирает, какой тег показать: «Тэг» или «Длинный тэг»'), true;
    if (k.startsWith('e:')) {
      a.edit = k.slice(2);
      a.pick = cur(a.edit);
      a.stack.push('tedit');
    } else if (k.startsWith('o:')) {
      a.pick = k.slice(2);
      return h.render(true), true;
    } else if (k === 'tok') {
      const d = D(a.edit), x = ahead();
      let v = d.type === 'o' ? d.opts(x).find((o) => String(o[0]) === String(a.pick))?.[0] : d.type === 'n' ? number('tv') : document.getElementById('tv').value.trim();
      if (d.type === 'n') {
        const [lo, hi] = lim(a.edit, x);
        if (!isFinite(v)) return bad('Введите число'), true;
        if (v < lo || v > hi) return bad('Допустимо от ' + lo + ' до ' + hi), true;
        if (a.edit === 'poll' && v % 1) return bad('Адрес — целое число'), true;
      } else if (d.type === 't' && !v) return bad('Введите значение'), true;
      if (v === undefined || String(v) === String(D(a.edit).get(a))) delete a.pend[a.edit];
      else a.pend[a.edit] = v;
      // Строка, которая исчезла после выбора, не уходит в прибор
      const y = ahead();
      for (const n of Object.keys(a.pend)) if (!seen(n, y)) delete a.pend[n];
      a.no = '';
      a.stack.pop();
    } else if (k === 'snd') {
      a.no = '';
      if (page === 'tedit') a.stack.pop();
      if (page !== 'tsend') a.stack.push('tsend');
    } else if (k === 'sdrop') {
      a.pend = {};
      a.no = '';
      a.stack.pop();
    } else if (k === 'sgo') {
      const x = ahead(), done = Object.keys(a.pend).map((n) => D(n).en + ' · ' + shape(n, a.pend[n], x)), r = send(a.pend);
      if (r.ok) {
        a.pend = {};
        a.no = '';
        a.stack.pop();
        done.forEach((t) => h.log(t));
        h.choose();
        h.toast('Изменения записаны в прибор');
        return true;
      }
      a.no = r.why;
    } else {
      if (pop) h.render(true);
      return false;
    }
    h.render();
    return true;
  }
  // ---------- Отказы стенда. Обрыв петли есть в общем списке Trex
  const LIST = typeof FlowFaults !== 'undefined' ? FlowFaults : typeof require === 'function' ? require('../flow/faults.js') : null;
  const faults = () => Object.entries(LIST.LIST).filter(([k]) => !['ok', 'loop'].includes(k)).map(([k, x]) => [k, x.name, s().failure === k]);
  function fault(k) {
    const a = s(), { lid, flap } = a;
    LIST.set(a, k === 'ok' || a.failure === k ? 'ok' : k, M);
    Object.assign(a, { lid, flap });
  }
  // Схема, когда нет WebGL
  const scheme = (a) => (typeof FlowScheme !== 'undefined' ? FlowScheme(a, { ...read(a), mA: h.loop().i }, M) : '');

  // ---------- Руки: крышка с дисплеем и крышка клемм открываются вместе, переключатель WP
  let turned = 0;
  function touch(k) {
    const a = s();
    if (k === 'lid') {
      a.lid = a.flap = !a.lid;
      turned = performance.now();
      h.toast(a.lid ? 'Крышка снята, дисплей вынут, клеммы открыты' : 'Клеммы закрыты, дисплей и крышка на месте');
    } else if (k === 'fwp') {
      M.protect(a, !a.wp);
      h.log('Переключатель WP · ' + (a.wp ? 'ON' : 'OFF'));
      h.toast('WP = ' + (a.wp ? 'ON: запись запрещена' : 'OFF: запись разрешена'));
    } else return false;
    h.render(true);
    return true;
  }
  if (typeof document !== 'undefined') {
    for (const [n, k] of [['flow:lid', 'lid'], ['flow:flap', 'lid'], ['flow:wp', 'fwp']]) document.addEventListener(n, () => h.press(k));
    document.addEventListener('flow:key', (e) => typeof FlowMenu !== 'undefined' && FlowMenu.press(s(), e.detail));
  }
  const D3 = typeof FlowParts !== 'undefined';
  if (D3) for (const p of TrexHookup.specs.tmass.pins) p.at = FlowParts.clip(p.no);
  return {
    // Щупы ставят на клеммы самого прибора: отдельной сцены клеммника нет, cup без face указывает на сцену прибора
    touch, lid: () => s().lid, closed: () => !s().lid || performance.now() - turned < 3000, cup: D3 ? 'flow' : '', build: D3 ? () => FlowParts.build : undefined,
    key: 'tmass', name: 'Proline t-mass I 300', short: 't-mass', icon: 'ft', iconPath: 'M2 15h20M2 21h20M10 2h4v4h-4zM11 6h2v10h-2zM6 18h3M15 18h3',
    // Экран: русский Trex, две клавиши внизу, шапка из трёх строк
    ru: true, dd: 't-mass 300 500', nav: [['menu', 'Меню'], ['overview', 'Онлайн режим']],
    init, advance, body, action, vals, faults, fault, scheme, mute, hint, hold,
    dead: () => !M.powered(s()) || s().broken === 'io',
    start: () => s().boot > 0 && M.powered(s()) && M.step(s(), 8),
    output: (a) => read(a).mA,
    current: (a) => M.current({ ...a, loopOpen: false }),
    view: () => (read().live ? val('qm').replace(' ', '|') : ' |'),
    changed: () => Object.keys(s().pend).length > 0,
    offline: () => Object.assign(s(), { pend: {}, no: '', pop: null }),
    // Что меняет сами строки, а не числа в них: экран перерисуется
    sign: (a) => read(a).alerts.map((x) => x.key).join() + (a.boot > 0) + a.wp + a.sim.mA + a.sim.proc + a.sim.alarm + a.log.length + (a.log[0]?.t || ''),
    title: (k) => TREE[k]?.[0] || { menu: 'Меню', ffav: 'Избранное', tedit: s().edit && D(s().edit).en, tsend: 'Отправить', connect: 'Полевой коммуникатор', wiz: 'Подключить-выбрать' }[k],
    rig: { kind: 'Расход', name: 'Расход газа', min: 0, max: 5000, step: 10, unit: 'кг/ч', value: () => s().q, set: (v) => (s().q = v) },
    pages: { ...Object.fromEntries(Object.entries(TREE).filter(([k]) => k !== 'overview').map(([k, x]) => [k, x[0]])), ffav: 'Избранное', tedit: 'Правка', tsend: 'Отправить' },
    copy: ['На стенде «Сохранить конфигурацию» для t-mass не показана.', 'Копию настройки хранит сам прибор: Setup → Advanced setup → Configuration backup.'],
    TREE, seen,
  };
}
if (typeof module !== 'undefined') module.exports = TrexTmass;
