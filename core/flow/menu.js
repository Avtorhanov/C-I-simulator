/*
Местный дисплей расходомера: меню, клавиши и рисование экрана. Меню и клавиши — РЭ BA01993D, с. 48–62 и 81–145.
Клавиши: '-' вверх / влево, '+' вниз / вправо, 'E' ввод; 'ESC' — «−» и «+» вместе; удержание: 'E2' (2 с) справка или запись,
 'ESC2' (2 с) к показаниям, '-E' (3 с) быстрое меню или снятие блокировки кнопок.
Состояние экрана — s.hmi, создаёт init(). press(s, клавиша), tick(s), view(s) → описание экрана, draw(ctx, w, h, view) — рисунок на холсте.
Показаны не все пункты меню прибора: веб-сервер, WLAN, Heartbeat и дополнительные входы-выходы опущены.
*/
const FlowMenu = (() => {
  const M = typeof FlowModel === 'undefined' ? require('./model.js') : FlowModel;
  const num = (v, n = 1) => (v == null ? '-----' : Number(v).toFixed(n));
  const show = (s, k, r) => num(M.val(s, k, r), M.VARS[k][3]) + ' ' + M.unit(s, k);
  const menu = (ru, en, kids, o = {}) => ({ k: 'menu', ru, en, kids, ...o }),
    par = (p) => ({ k: 'par', p, ru: M.PARAMS[p][2], en: M.PARAMS[p][3] }),
    info = (ru, en, v, o = {}) => ({ k: 'info', ru, en, v, ...o }),
    act = (ru, en, opts, run, o = {}) => ({ k: 'act', ru, en, opts, run, ...o }),
    ask = (ru, en, get, run, o = {}) => ({ k: 'num', ru, en, get, run, ...o }),
    values = (list) => list.map((k) => info(M.VARS[k][0], M.VARS[k][1], (s, r) => show(s, k, r)));
  const keepOut = (s) => (s.wp ? ['Заблокировано аппаратно', 'Hardware locked'] : ['Отсутствует', 'None']);
  const CANCEL = ['no', 'Отмена', 'Cancel'];
  const display = menu('Дисплей', 'Display', ['fmt', 'd1', 'b0', 'b100', 'n1', 'd2', 'n2', 'd3', 'n3', 'd4', 'n4', 'dint', 'ddamp', 'head', 'htext', 'sep', 'light', 'contrast'].map(par));
  const totals = (i) => menu('Сумматор ' + i, 'Totalizer ' + i, ['t' + i + 'var', 't' + i + 'unit', 't' + i + 'mode', 't' + i + 'fail'].map(par));
  const events = (s) => s.log.map((e) => ({ k: 'info', ru: (e.on ? '' : '↪ ') + e.code + ' ' + M.nameOf(e.code), en: (e.on ? '' : '↪ ') + e.code + ' ' + M.nameOf(e.code, true), v: () => M.span(e.t) }));
  const alerts = (s, r) => (r || M.read(s)).alerts.slice(0, 5).map((a, i) => ({ k: 'diag', ru: 'Диагностика ' + (i + 1), en: 'Diagnostics ' + (i + 1), v: () => a.key + ' ' + (s.c.lang === 'en' ? a.en : a.text), a }));
  const simVars = [['OFF', 'Выключено', 'Off'], ...['T', 'qm', 'qn', 'qv', 'rho', 'v'].map((k) => [k, M.VARS[k][0], M.VARS[k][1]])];
  const OO = [['OFF', 'Выключено', 'Off'], ['ON', 'Включено', 'On']];
  const simulation = menu('Моделирование', 'Simulation', [
    act('Назн.перем.смоделированного процесса', 'Assign simulation process variable', simVars, (s, v) => M.simulate(s, { proc: v === 'OFF' ? null : v }), { get: (s) => s.sim.proc || 'OFF' }),
    ask('Значение переменной тех. процесса', 'Process variable value', (s) => M.toUnit(s, s.sim.proc, s.sim.val), (s, v) => M.simulate(s, { val: M.fromUnit(s, s.sim.proc, v) }), { when: (s) => !!s.sim.proc, unit: (s) => M.unit(s, s.sim.proc) }),
    act('Моделир. токовый выход 1', 'Current output 1 simulation', OO, (s, v) => M.simulate(s, { mA: v === 'ON' ? 3.59 : null }), { get: (s) => (s.sim.mA == null ? 'OFF' : 'ON') }),
    ask('Значение токового выхода 1', 'Value current output 1', (s) => s.sim.mA, (s, v) => M.simulate(s, { mA: v }), { when: (s) => s.sim.mA != null, unit: 'mA' }),
    act('Симулир. аварийного сигнала прибора', 'Device alarm simulation', OO, (s, v) => M.simulate(s, { alarm: v === 'ON' }), { get: (s) => (s.sim.alarm ? 'ON' : 'OFF') }),
    act('Моделир. диагностическое событие', 'Diagnostic event simulation', [['OFF', 'Выключено', 'Off'], ...['004', '262', '832', '842', '941'].map((c) => [c, M.CODES[c][0] + c + ' ' + M.CODES[c][2], M.CODES[c][0] + c + ' ' + M.CODES[c][4]])], (s, v) => M.simulate(s, { event: v === 'OFF' ? null : v }), { get: (s) => s.sim.event || 'OFF' }),
  ], { id: 'sim' });
  const backup = menu('Резервное копирование конфигурации', 'Configuration backup', [
    info('Время работы', 'Operating time', (s) => M.span(s.life)),
    info('Последнее резервирование', 'Last backup', (s) => (s.backup ? M.span(s.saved) : '---')),
    act('Управление конфигурацией', 'Configuration management', [CANCEL, ['save', 'Сделать резервную копию', 'Execute backup'], ['restore', 'Восстановить', 'Restore'], ['compare', 'Сравнить', 'Compare'], ['clear', 'Очистить резервные данные', 'Clear backup data']], (s, v) => (v === 'no' ? { ok: true } : M.store(s, v))),
    info('Результат сравнения', 'Comparison result', (s) => ({ same: 'Настройки идентичны', diff: 'Настройки не идентичны', none: 'Нет резервной копии' })[s.cmp] || 'Проверка не выполнена'),
  ], { id: 'backup' });
  const entry = { k: 'text', ru: 'Ввести код доступа', en: 'Enter access code', get: () => '', run: (s, v) => M.access(s, v), secret: true };
  const setup = menu('Настройка', 'Setup', [
    par('tag'),
    menu('Режим измерений', 'Measurement mode', ['app', 'gtype', 'gas'].map(par)),
    menu('Эталонные условия', 'Reference conditions', ['ref', 'fad'].map(par)),
    menu('Настройка сенсора', 'Sensor adjustment', ['dir', 'factor', 'shape', 'dia', 'h', 'w'].map(par)),
    menu('Единицы системы', 'System units', ['uqm', 'um', 'uqn', 'uvn', 'uqv', 'uvv', 'ufq', 'ufv', 'ue', 'uen', 'ucal', 'urho', 'uT', 'uP', 'uv', 'uL', 'date'].map(par)),
    menu('Конфигурация Вв/Выв', 'I/O configuration', [
      info('Номера клемм модуля Вв/Выв 1', 'I/O module 1 terminal numbers', () => '26-27 (I/O 1)'),
      info('Информация о модуле Вв/Выв 1', 'I/O module 1 information', () => 'HART'),
      info('Тип модуля Вв/Выв 1', 'I/O module 1 type', () => 'Токовый выход'),
    ]),
    menu('Токовый выход 1', 'Current output 1', ['ovar', 'orange', 'olo', 'ohi', 'ofix', 'odamp', 'ofail', 'ofailv'].map(par)),
    display,
    menu('Отсечение при низком расходе', 'Low flow cut off', ['cvar', 'con', 'coff'].map(par)),
    menu('Расширенная настройка', 'Advanced setup', [
      entry, totals(1), totals(2), totals(3), display, backup,
      menu('Администрирование', 'Administration', [
        { k: 'text', ru: 'Определить новый код доступа', en: 'Define access code', get: () => '', run: (s, v) => M.setCode(s, v) },
        act('Сброс параметров прибора', 'Device reset', [CANCEL, ['factory', 'К настройкам поставки', 'To delivery settings'], ['restart', 'Перезапуск прибора', 'Restart device']], (s, v) => (v === 'no' ? { ok: true } : v === 'restart' ? M.restart(s) : M.factory(s))),
      ]),
    ]),
  ], { id: 'setup' });
  const totalCtl = Object.entries(M.TOTAL).filter(([k]) => !/PRESET/.test(k)).map(([k, v]) => [k, ...v]);
  const ROOT = menu('Главное меню', 'Main menu', [
    par('lang'),
    menu('Управление', 'Operation', [
      info('Статус доступа', 'Access status', (s) => (s.role === 'maint' ? (s.c.lang === 'en' ? 'Maintenance' : 'Техническое обслуживание') : s.c.lang === 'en' ? 'Operator' : 'Оператор')),
      info('Статус блокировки', 'Locking status', (s) => keepOut(s)[+(s.c.lang === 'en')]),
      display,
      menu('Управление сумматором', 'Totalizer handling', [
        ...[0, 1, 2].flatMap((i) => [
          act('Управление сумматора ' + (i + 1), 'Control totalizer ' + (i + 1), totalCtl, (s, v) => M.total(s, i, v), { get: (s) => (s.tot[i].run ? 'RUN' : 'HOLD') }),
          info('Значение сумматора ' + (i + 1), 'Totalizer value ' + (i + 1), (s, r) => show(s, 'tot' + (i + 1), r)),
        ]),
        act('Сбросить все сумматоры', 'Reset all totalizers', [CANCEL, ['RESET', 'Сбросить + суммировать', 'Reset + totalize']], (s, v) => (v === 'no' ? { ok: true } : M.resetAll(s))),
      ]),
    ], { id: 'oper' }),
    setup,
    menu('Диагностика', 'Diagnostics', [
      info('Текущее сообщение диагностики', 'Actual diagnostics', (s, r) => (r.alerts[0] ? r.alerts[0].key + ' ' + (s.c.lang === 'en' ? r.alerts[0].en : r.alerts[0].text) : '---')),
      info('Предыдущее диагн. сообщение', 'Previous diagnostics', (s) => (s.prev ? s.prev.key + ' ' + M.nameOf(s.prev.key, s.c.lang === 'en') : '---')),
      info('Время работы после перезапуска', 'Operating time from restart', (s) => M.span(s.up)),
      info('Время работы', 'Operating time', (s) => M.span(s.life)),
      menu('Перечень сообщений диагностики', 'Diagnostic list', alerts, { id: 'list' }),
      menu('Журнал событий', 'Event logbook', [menu('Список событий', 'Event list', events)]),
      menu('Информация о приборе', 'Device information', [
        info('Обозначение прибора', 'Device tag', (s) => s.c.tag),
        info('Серийный номер', 'Serial number', () => 'учебный'),
        info('Версия программного обеспечения', 'Firmware version', () => '01.00.00'),
        info('Название прибора', 'Device name', () => 't-mass 300'),
      ]),
      menu('Измеренное значение', 'Measured values', [
        menu('Переменные процесса', 'Process variables', values(['qm', 'qn', 'qv', 'qf', 'T', 'rho', 'v'])),
        menu('Системные значения', 'System values', values(['Te'])),
        menu('Сумматор', 'Totalizer', values(['tot1', 'tot2', 'tot3'])),
        menu('Выходное значение', 'Output values', [info('Выходной ток 1', 'Output current 1', (s, r) => num(r.out, 2) + ' mA'), info('Измеряемый ток 1', 'Measured current 1', (s, r) => num(r.mA, 2) + ' mA')]),
      ]),
      simulation,
    ], { id: 'diag' }),
    menu('Эксперт', 'Expert', [
      menu('Сенсор', 'Sensor', [menu('Внешняя компенсация', 'External compensation', [info('Компенсация давления', 'Pressure compensation', (s) => (s.c.lang === 'en' ? 'Fixed value' : 'Фиксированное значение')), par('press')])]),
      menu('Связь', 'Communication', [menu('Выход HART', 'HART output', [
        ...['poll', 'burst', 'pv', 'sv', 'tv', 'qv'].map(par),
        info('ID производителя', 'Manufacturer ID', () => '0x11'),
        info('Тип прибора', 'Device type', () => '0x1160'),
        info('Версия прибора', 'Device revision', () => '1'),
      ])]),
    ], { id: 'expert' }),
  ]);
  const CONTEXT = [setup, backup, simulation];

  const init = () => ({ path: [], at: [], edit: null, help: null, msg: '', keylock: false, context: null, idle: 0, home: 0 });
  const en = (s) => s.c.lang === 'en',
    name = (s, n) => (en(s) ? n.en : n.ru);
  // Какие параметры видны при выбранных значениях
  const VISIBLE = { dia: (c) => c.shape === 'round', h: (c) => c.shape === 'rect', w: (c) => c.shape === 'rect', gas: (c) => c.app === 'gas', olo: (c) => c.orange !== 'FIXED', ohi: (c) => c.orange !== 'FIXED', odamp: (c) => c.orange !== 'FIXED', ofail: (c) => c.orange !== 'FIXED', ofix: (c) => c.orange === 'FIXED', ofailv: (c) => c.ofail === 'DEF' && c.orange !== 'FIXED', fad: (c) => c.app === 'air', gtype: (c) => c.app === 'gas', htext: (c) => c.head === 'TEXT', ...Object.fromEntries([1, 2, 3].flatMap((i) => ['unit', 'mode', 'fail'].map((k) => ['t' + i + k, (c) => c['t' + i + 'var'] !== 'OFF']))), con: (c) => c.cvar !== 'OFF', coff: (c) => c.cvar !== 'OFF' };
  const visible = (s, p) => !VISIBLE[p] || VISIBLE[p](s.c);
  const kids = (s, node, r) => (typeof node.kids === 'function' ? node.kids(s, r) : node.kids).filter((n) => (n.k !== 'par' || visible(s, n.p)) && (!n.when || n.when(s)));
  const option = (s, o) => (en(s) ? o[2] : o[1]);
  /** Значение параметра словами */
  function text(s, p, english = en(s)) {
    const q = M.PARAMS[p],
      v = s.c[p];
    if (q[0] === 'o') {
      const o = q[1](s).find((x) => x[0] === v);
      return o ? (english ? o[2] : o[1]) : '';
    }
    return q[0] === 'n' ? +Number(v).toFixed(4) + (q[4] ? ' ' + q[4](s) : '') : v;
  }
  const PAL = { n: [...'0123456789', '.', '-', '⌫', '✕', '✓'], t: ['A1', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '⌫', '✕', '✓'], d: ['A1', ...'0123456789-_/. ', '⌫', '✕', '✓'] };
  const palette = (e) => (e.kind === 'num' ? PAL.n : e.page ? PAL.d : PAL.t);

  function open(s, node) {
    const h = s.hmi;
    if (node.k === 'menu') {
      h.path.push(node);
      h.at.push(0);
    } else if (node.k === 'par') {
      const q = M.PARAMS[node.p],
        why = M.locked(s, node.p, 'lcd');
      if (why) return void (h.msg = why);
      if (q[0] === 'o') {
        const o = q[1](s);
        h.edit = { kind: 'list', node, o, i: Math.max(0, o.findIndex((x) => x[0] === s.c[node.p])) };
      } else h.edit = { kind: q[0] === 'n' ? 'num' : 'text', node, v: String(s.c[node.p]), i: 0, page: 0, fresh: true };
    } else if (node.k === 'act') {
      const why = M.locked(s, /умматор/.test(node.ru) ? 'fmt' : 'act', 'lcd');
      if (why) return void (h.msg = why);
      const now = node.get?.(s);
      h.edit = { kind: 'list', node, o: node.opts, i: Math.max(0, node.opts.findIndex((x) => x[0] === now)) };
    } else if (node.k === 'num') h.edit = { kind: 'num', node, v: String(+Number(node.get(s) ?? 0).toFixed(2)), i: 0, fresh: true };
    else if (node.k === 'text') {
      const why = node.secret ? '' : M.locked(s, 'code', 'lcd');
      if (why) return void (h.msg = why);
      h.edit = { kind: 'text', node, v: '', i: 0, page: 0, fresh: true };
    } else if (node.k === 'diag') h.help = { t: node.a.key + ' ' + (en(s) ? node.a.en : node.a.text), x: node.a.fix };
  }
  function accept(s) {
    const h = s.hmi,
      e = h.edit,
      v = e.kind === 'list' ? e.o[e.i][0] : e.v,
      r = e.node.k === 'par' ? M.write(s, e.node.p, v, 'lcd') : e.node.run(s, e.kind === 'num' ? Number(v) : v);
    h.msg = r.ok ? r.text && /compare/.test(v) ? r.text : '' : r.why;
    if (r.ok || e.kind === 'list') h.edit = null;
    if (s.boot > 0) goHome(s);
  }
  const goHome = (s) => Object.assign(s.hmi, { path: [], at: [], edit: null, help: null, context: null, home: s.t });
  const start = (s, node) => {
    goHome(s);
    s.hmi.path = [ROOT, node];
    s.hmi.at = [Math.max(0, ROOT.kids.indexOf(node)), 0];
  };
  function press(s, key) {
    const h = s.hmi;
    if (!M.alive(s)) return;
    h.idle = s.t;
    if (h.keylock) {
      if (key === '-E') h.keylock = false;
      h.msg = h.keylock ? 'Кнопки заблокированы: удерживайте «−» и E 3 с' : 'Кнопки разблокированы';
      return;
    }
    if (h.msg) {
      h.msg = '';
      if (key === 'E') return;
    }
    if (h.help) return void (h.help = null);
    if (h.context) {
      const c = h.context;
      if (key === '-') c.i = Math.max(0, c.i - 1);
      if (key === '+') c.i = Math.min(3, c.i + 1);
      if (/^ESC/.test(key)) h.context = null;
      if (key === 'E') c.i < 3 ? start(s, CONTEXT[c.i]) : ((h.context = null), (h.keylock = true));
      return;
    }
    if (h.edit) {
      const e = h.edit,
        list = e.kind === 'list' ? e.o : palette(e),
        N = list.length;
      if (key === '-') e.i = e.kind === 'list' ? Math.max(0, e.i - 1) : (e.i + N - 1) % N;
      if (key === '+') e.i = e.kind === 'list' ? Math.min(N - 1, e.i + 1) : (e.i + 1) % N;
      if (/^ESC/.test(key)) h.edit = null;
      if (key === 'E2') accept(s);
      if (key === 'E') {
        if (e.kind === 'list') return accept(s);
        const c = list[e.i];
        if (c === '✓') return accept(s);
        if (c === '✕') return void (h.edit = null);
        if (c === 'A1') return void ((e.page = +!e.page), (e.i = 0));
        if (c === '⌫') e.v = e.fresh ? '' : e.v.slice(0, -1);
        else if ((e.fresh ? '' : e.v).length < 16) e.v = (e.fresh ? '' : e.v) + c;
        e.fresh = false;
      }
      return;
    }
    if (key === '-E' && !h.path.length) return void (h.context = { i: 0 });
    if (key === 'ESC2') return goHome(s);
    if (!h.path.length) {
      if (key === 'E') (h.path = [ROOT]), (h.at = [0]);
      // «+» при сообщении открывает перечень с мерами по устранению (РЭ, с. 152)
      if (key === '+' && M.read(s).alerts.length) {
        const diag = ROOT.kids.find((n) => n.id === 'diag');
        h.path = [ROOT, diag, diag.kids.find((n) => n.id === 'list')];
        h.at = [3, 4, 0];
      }
      return;
    }
    const node = h.path.at(-1),
      list = kids(s, node, M.read(s)),
      n = h.at.length - 1;
    h.at[n] = Math.min(h.at[n], Math.max(0, list.length - 1));
    if (key === '-') h.at[n] = Math.max(0, h.at[n] - 1);
    if (key === '+') h.at[n] = Math.min(Math.max(0, list.length - 1), h.at[n] + 1);
    if (key === 'E' && list[h.at[n]]) open(s, list[h.at[n]]);
    if (key === 'E2' && list[h.at[n]]) h.help = { t: name(s, list[h.at[n]]), x: HELP[list[h.at[n]].p] || 'Справки к этому пункту на стенде нет.' };
    if (key === 'ESC') {
      h.path.pop();
      h.at.pop();
      if (!h.path.length) h.home = s.t;
    }
  }
  const HELP = {
    dia: 'Внутренний диаметр трубы круглого сечения на измерительной точке.', factor: 'Коэффициент для компенсации монтажных условий.', dir: 'Направление потока относительно стрелки на датчике.', gas: 'Выберите измеряемый газ.', olo: 'Введите значение для 4 мА.', ohi: 'Введите значение для 20 мА.',
    odamp: 'Время демпфирования сигнала токового выхода.', ofail: 'Характер токового выхода при аварийном состоянии.', con: 'Ниже этого значения расход считается нулевым.', coff: 'На сколько процентов расход должен превысить порог, чтобы отсечение снялось.', tag: 'Название точки измерений, до 32 знаков.', press: 'Давление для вычисления плотности.', ref: 'Условия для приведённого объёма.',
  };
  /** Возврат к показаниям через 10 минут без нажатий и блокировка записи через 60 с на показаниях: РЭ, с. 132 */
  function tick(s) {
    const h = s.hmi;
    if (!M.alive(s)) return void (s.hmi = init());
    if (h.path.length && s.t - h.idle > 600) goHome(s), M.lock(s);
    if (!h.path.length && s.code && s.role === 'maint' && s.t - Math.max(h.home, h.idle) > 60) M.lock(s);
  }

  // ---------- Что на экране
  const ICON = { qm: 'm', qn: 'V', qv: 'V', qf: 'V', T: 't', rho: 'ρ', v: 'v', P: 'p', Te: 't', tot1: 'Σ1', tot2: 'Σ2', tot3: 'Σ3', out: '↦1' };
  function view(s, r = M.read(s)) {
    const h = s.hmi,
      state = r.alerts[0] ? r.sig : '';
    if (r.status === 'off') return { kind: 'off' };
    const base = { state, alarm: r.alarm, lock: s.wp || h.keylock, com: !!s.com, light: s.c.light === 'ON', contrast: s.c.contrast };
    if (r.boot) return { ...base, kind: 'boot', title: 't-mass 300', rows: ['ПО 01.00.00', en(s) ? 'Starting…' : 'Запуск…'] };
    if (h.msg) return { ...base, kind: 'msg', title: en(s) ? 'Message' : 'Сообщение', text: h.msg };
    if (h.help) return { ...base, kind: 'help', title: h.help.t, text: h.help.x };
    if (h.context) return { ...base, kind: 'menu', title: s.c.tag, i: h.context.i, rows: (en(s) ? ['Setup', 'Conf. backup', 'Simulation', 'Keylock on'] : ['Настройка', 'Рез. копия конф.', 'Моделирование', 'Блок. кнопок вкл.']).map((t) => ({ t })) };
    if (h.edit) {
      const e = h.edit;
      if (e.kind === 'list') return { ...base, kind: 'menu', title: name(s, e.node), i: e.i, rows: e.o.map((o) => ({ t: option(s, o), mark: true })) };
      return { ...base, kind: 'edit', title: name(s, e.node), text: e.node.secret ? '*'.repeat(e.v.length) : e.v, unit: e.kind === 'num' ? (typeof e.node.unit === 'function' ? e.node.unit(s) : e.node.unit) || (e.node.k === 'par' && M.PARAMS[e.node.p][4]?.(s)) || '' : '', pal: palette(e), i: e.i };
    }
    if (h.path.length) {
      const node = h.path.at(-1),
        list = kids(s, node, r),
        i = Math.min(h.at.at(-1), Math.max(0, list.length - 1));
      return {
        ...base, kind: 'menu', title: (h.path.length > 1 ? '/../' : '') + name(s, node), i, empty: list.length ? '' : en(s) ? 'No entries' : 'Записей нет',
        rows: list.map((n, j) => ({ t: name(s, n), sub: n.k === 'menu', lock: n.k === 'par' && !!M.locked(s, n.p, 'lcd'), v: j === i ? (n.k === 'par' ? text(s, n.p) : n.v ? n.v(s, r) : n.k === 'act' && n.get ? option(s, n.opts.find((o) => o[0] === n.get(s)) || ['', '', '']) : n.k === 'num' ? num(n.get(s), 2) : '') : '' })),
      };
    }
    // Показания и сообщение сменяют друг друга
    if (r.alerts.length && Math.floor(s.t / 4) % 2) return { ...base, kind: 'alert', title: s.c.tag, code: r.alerts[0].key, text: en(s) ? r.alerts[0].en : r.alerts[0].text };
    const c = s.c,
      row = (i, big, k = c['d' + i]) => ({ icon: ICON[k], v: num(k === c.d1 && c.ddamp > 0 && r[k] != null ? M.toUnit(s, k, s.dispF) : M.val(s, k, r), c['n' + i]).replace('.', c.sep), u: M.unit(s, k), big }),
      rows = { ONE: [row(1, 2)], BAR: [row(1, 1), row(2)], TWO: [row(1, 1), row(2, 1)], BIG: [row(1, 1), row(2), row(3)], FOUR: [1, 2, 3, 4].map((i) => row(i)) }[c.fmt],
      bar = c.fmt === 'BAR' ? Math.max(0, Math.min(1, ((M.val(s, c.d1, r) ?? 0) - c.b0) / (c.b100 - c.b0 || 1))) : null;
    return { ...base, kind: 'home', title: c.head === 'TEXT' ? c.htext : c.tag, rows, bar };
  }
  /** Экран одной строкой: для подписи и проверок */
  const words = (v) => [v.title, v.code, v.text, ...(v.rows || []).map((x) => (typeof x === 'string' ? x : [x.t, x.v, x.u].filter(Boolean).join(' '))), v.pal ? 'символ ' + v.pal[v.i] : ''].filter(Boolean).join(' · ');

  // ---------- Рисунок: жёлто-зелёный экран 240 × 128
  function draw(x, W, H, v) {
    const k = W / 240,
      ink = v.alarm ? '#2a0705' : '#17200a';
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1;
    x.fillStyle = v.kind === 'off' ? '#5d6340' : v.alarm ? '#e2553f' : v.light ? '#c3cf3b' : '#949c52';
    x.fillRect(0, 0, W, H);
    if (v.kind === 'off') return;
    x.setTransform(k, 0, 0, k, 0, 0);
    x.globalAlpha = 0.45 + (v.contrast ?? 50) / 90 > 1 ? 1 : 0.45 + (v.contrast ?? 50) / 90;
    const h = H / k,
      say = (t, px, py, size, o = {}) => {
        x.font = (o.thin ? '500 ' : '700 ') + size + 'px Arial, "Liberation Sans", sans-serif';
        x.textAlign = o.a || 'left';
        x.textBaseline = 'middle';
        x.fillStyle = o.c || ink;
        let q = String(t);
        const max = o.max || 240;
        if (o.cut) while (q.length > 2 && x.measureText(q).width > max) q = q.slice(0, -2) + '…';
        x.fillText(q, px, py, max);
      },
      wrap = (t, px, py, size, max, step, limit = 5) => {
        x.font = '500 ' + size + 'px Arial, "Liberation Sans", sans-serif';
        let line = '', n = 0;
        for (const w of String(t).split(' ')) {
          if (line && x.measureText(line + ' ' + w).width > max) {
            say(line, px, py + n++ * step, size, { thin: true });
            line = '';
            if (n >= limit) return;
          }
          line += (line ? ' ' : '') + w;
        }
        say(line, px, py + n * step, size, { thin: true });
      };
    // Заголовок: тег или путь, справа состояние NE 107 и замок
    say(v.title, 6, 11, 13, { max: 176, cut: true });
    let e = 234;
    if (v.state) {
      say(v.state, e, 11, 14, { a: 'right' });
      e -= 14;
      x.beginPath();
      if (v.alarm) {
        x.arc(e - 6, 11, 6, 0, 7);
        x.moveTo(e - 9, 8), x.lineTo(e - 3, 14), x.moveTo(e - 3, 8), x.lineTo(e - 9, 14);
      } else {
        x.moveTo(e - 6, 4.500), x.lineTo(e + 0.500, 16.500), x.lineTo(e - 12.500, 16.500), x.closePath();
        x.moveTo(e - 6, 8.500), x.lineTo(e - 6, 13);
      }
      x.lineWidth = 1.6;
      x.strokeStyle = ink;
      x.stroke();
      e -= 17;
    }
    x.strokeStyle = x.fillStyle = ink;
    x.lineWidth = 1.5;
    if (v.lock) {
      x.fillRect(e - 10, 10, 10, 7);
      x.beginPath();
      x.arc(e - 5, 10, 3.200, Math.PI, 0);
      x.stroke();
      e -= 14;
    }
    if (v.com) say('⇄', e, 11, 13, { a: 'right' });
    x.fillStyle = ink;
    x.fillRect(4, 21, 232, 1.2);
    const mid = 22 + (h - 22) / 2;
    if (v.kind === 'home') {
      const n = v.rows.length + (v.bar != null ? 1 : 0),
        sizes = v.rows.map((q) => (q.big === 2 ? 46 : q.big ? 32 : n > 3 ? 20 : 21)),
        gap = v.bar != null ? 14 : 0,
        all = sizes.reduce((a, b) => a + b + 4, 0) + gap;
      let y = mid - all / 2;
      v.rows.forEach((q, i) => {
        const s = sizes[i];
        y += s / 2 + 2;
        say(q.icon, 8, y, Math.min(15, s * 0.7));
        say(q.v, 186, y, s, { a: 'right', max: 152 });
        say(q.u, 191, y + (s > 25 ? s * 0.18 : 0), 13, { thin: true, max: 46 });
        y += s / 2 + 2;
        if (!i && v.bar != null) {
          x.strokeRect(34, y + 1, 172, 9);
          x.fillRect(36, y + 3, 168 * v.bar, 5);
          y += gap;
        }
      });
    } else if (v.kind === 'menu') {
      const per = 5;
      if (v.empty) say(v.empty, 120, mid, 15, { a: 'center', thin: true });
      // Значение выбранного пункта стоит строкой под ним
      const lines = [];
      v.rows.forEach((q, i) => {
        lines.push({ ...q, on: i === v.i });
        if (i === v.i && q.v) lines.push({ t: q.v, value: true });
      });
      const at = lines.findIndex((l) => l.on),
        from = Math.max(0, Math.min(at - 1, lines.length - per)),
        dy = (h - 24) / per;
      lines.slice(from, from + per).forEach((l, j) => {
        const y = 24 + dy * (j + 0.5);
        if (l.on) {
          x.fillStyle = ink;
          x.fillRect(3, y - dy / 2 + 0.5, 229, dy - 1);
        }
        const c = l.on ? (v.alarm ? '#e2553f' : '#c3cf3b') : ink;
        if (l.lock) (x.fillStyle = c), x.fillRect(7, y - 1, 8, 6), (x.strokeStyle = c), x.beginPath(), x.arc(11, y - 1, 2.500, Math.PI, 0), x.stroke();
        say(l.t, l.value ? 224 : l.lock ? 19 : 8, y, l.value ? 15 : 14, { c, a: l.value ? 'right' : 'left', thin: !l.on && !l.value, max: l.value ? 214 : 205, cut: true });
        if (l.sub) say('▸', 227, y, 12, { c, a: 'right' });
      });
      if (lines.length > per) {
        const z = (h - 26) * (per / lines.length);
        x.fillStyle = ink;
        x.fillRect(235, 24 + ((h - 26 - z) * from) / (lines.length - per), 2.500, z);
      }
    } else if (v.kind === 'edit') {
      say((v.text || '') + '_', 10, 38, 20, { max: 180 });
      say(v.unit, 232, 38, 14, { a: 'right', thin: true });
      x.fillRect(4, 51, 232, 1);
      const cols = v.pal.length > 20 ? 12 : 8,
        rows = Math.ceil(v.pal.length / cols),
        dx = 228 / cols,
        dy = Math.min(24, (h - 55) / rows);
      v.pal.forEach((c, i) => {
        const cx = 6 + dx * ((i % cols) + 0.5),
          cy = 55 + dy * (Math.floor(i / cols) + 0.5);
        if (i === v.i) x.fillStyle = ink, x.fillRect(cx - dx / 2 + 1, cy - dy / 2 + 1, dx - 2, dy - 2);
        say(c === ' ' ? '␣' : c, cx, cy, Math.min(15, dy * 0.8), { a: 'center', c: i === v.i ? (v.alarm ? '#e2553f' : '#c3cf3b') : ink });
      });
    } else if (v.kind === 'alert') {
      say(v.code, 120, 46, 30, { a: 'center' });
      wrap(v.text, 10, 72, 15, 220, 18, 2);
      say('+ : меры', 232, h - 9, 12, { a: 'right', thin: true });
    } else if (v.kind === 'boot') v.rows.forEach((t, i) => say(t, 120, mid - 10 + i * 24, 17, { a: 'center', thin: true }));
    else wrap(v.text, 8, 36, 14, 224, 17, 6);
  }
  return { init, press, tick, view, draw, words, text, visible, show, num, ROOT, HELP, ICON };
})();
if (typeof module !== 'undefined') module.exports = FlowMenu;
