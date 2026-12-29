/*
Тепловой расходомер Proline t-mass I 300 (HART 7) на экране AMS Trex. Расчёт — core/flow/model.js.

Названия параметров, границы, единицы, коды сообщений и меры — РЭ BA01993D/53/RU/03.23-00: настройка с. 81–134, диагностика с. 151–163, HART с. 76–80.
Порядок записи — AMS Trex User Guide, с. 90–91: карандаш, OK, жёлтая строка, Send, список изменений.
Условно:
 - разбивка по страницам Overview, Configure, Service Tools: РЭ даёт меню прибора и веб-сервера, а для коммуникатора только сообщает, что описание прибора есть (с. 76);
 - порядок окон внутри методов;
 - токовый выход пассивный: петлю питает шкаф 24 В, прибор питается отдельно с клемм 1 и 2.
*/
function TrexTmass(h) {
  const M = FlowModel;
  const { btn, item, info, note, act, form, inpt, put, icon, F } = h;
  const s = () => h.s();
  const LOOP_OUT = 'WARNING: Loop should be removed from automatic control',
    LOOP_IN = 'NOTE: Loop may be returned to automatic control';
  const VN = (k) => M.VARS[k][1];

  function init() {
    const a = M.init({ q: 2000 });
    if (typeof FlowMenu !== 'undefined') a.hmi = FlowMenu.init();
    Object.assign(a, { stack: ['overview'], online: true, hist: [], events: [], pend: {}, edit: null, m: null, tr: 'qm', lid: false, flap: false, failure: 'ok', probing: true });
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
  const read = (a = s()) => (a.seen?.t === a.ms && a.seen.k === key(a) ? a.seen.r : (a.seen = { t: a.ms, k: key(a), r: M.read(a) }).r);
  const key = (a) => [a.q, a.failure, a.wp, a.boot, a.loopOpen, a.sim.proc, a.sim.val, a.sim.mA, a.sim.alarm, JSON.stringify(a.c)].join();
  const val = (k, a = s(), r = read(a)) => { const v = M.val(a, k, r); return v == null || !isFinite(v) ? '—' : F(v, M.VARS[k][3]) + ' ' + M.unit(a, k); };

  function status() {
    const r = read();
    return r.status === 'boot' ? 'Starting' : r.status === 'alarm' ? 'Failed' : r.status === 'warn' ? 'Maintenance' : 'Good';
  }
  const SIG = { F: 'Failure (F)', C: 'Function check (C)', S: 'Out of specification (S)', M: 'Maintenance required (M)' };
  function vals() {
    const a = s(), r = read(a), o = { status: status() };
    for (const k in M.VARS) o['f' + k] = val(k, a, r);
    for (const [n, k] of [['PV', 'pv'], ['SV', 'sv'], ['TV', 'tv'], ['QV', 'qv']]) o['d' + n] = val(a.c[k], a, r);
    o.out = F(read(a).mA) + ' mA';
    o.pct = F(pct(a, r), 1) + ' %';
    o.up = M.span(a.up);
    o.life = M.span(a.life);
    o.pow = r.W ? F(r.W, 0) + ' mW' : '—';
    o.boot = a.boot > 0 ? 'запуск' : 'готов';
    for (const i of [1, 2, 3]) o['run' + i] = a.c['t' + i + 'var'] === 'OFF' ? 'Off' : a.tot[i - 1].run && r.status !== 'alarm' ? 'Totalizing' : 'Hold';
    return o;
  }
  const pct = (a, r) => { const v = M.val(a, a.c.ovar, r); return v == null ? 0 : ((v - a.c.olo) / (a.c.ohi - a.c.olo)) * 100; };

  // ---------- Параметры с карандашом: всё описание берётся из модели
  const LOOPY = /^(ovar|orange|olo|ohi|ofix|odamp|ofail|ofailv|cvar|con|coff|app|gas|press|factor|dir|shape|dia|h|w|uq[mvn])$/;
  const HINT = {
    app: 'Воздух — свойства заложены. Для другого газа выберите Gas or gas mixture, затем газ.', gas: 'Каждый газ уносит тепло по-своему. Чужой газ в настройке — ошибка по расходу без сообщений.', press: 'Абсолютное давление в трубе. Нужно для плотности, объёма и скорости. На массу почти не влияет.',
    dia: 'Внутренний диаметр по замеру. Ошибка по расходу растёт как квадрат диаметра.', factor: 'Поправка на монтаж: 1,000 — без поправки. Уточняют по эталону или балансу.', dir: 'Стрелка на датчике должна смотреть по потоку.', shape: 'Круглая труба или прямоугольный короб.',
    ovar: 'Какая величина управляет током.', orange: 'NAMUR: 3,8–20,5 мА — рабочая область, остальное для аварии.', olo: 'Расход для 4 мА. Должен совпадать со шкалой РСУ.', ohi: 'Расход для 20 мА. Должен совпадать со шкалой РСУ.', odamp: 'Сглаживает ток: 0 — без сглаживания.', ofail: 'Что выдаёт прибор при аварии. Max. — 22,5 мА, Min. — 3,59 мА.', ofailv: 'Ток при аварии, если выбрано Defined value.',
    cvar: 'По какой величине отсекают малый расход.', con: 'Ниже этого значения расход считается нулевым.', coff: 'На сколько процентов расход должен подняться над порогом, чтобы отсечка снялась.', tag: 'До 32 знаков. Виден на дисплее прибора.', poll: 'С завода 0. С другим адресом Trex находит прибор через мастер подключения.', burst: 'Прибор сам повторяет сообщение без запроса.',
    ddamp: 'Сглаживает цифры на дисплее. На ток не влияет.', lang: 'Язык меню на самом приборе.',
  };
  const q = (k) => M.PARAMS[k];
  const choices = (k) => q(k)[1]().map((x) => [String(x[0]), String(x[2] ?? x[1])]);
  const units = (k, a = s()) => (q(k)[0] === 'n' && q(k)[4] ? q(k)[4](a) : '');
  const shape = (k, v, a = s()) => (q(k)[0] === 'o' ? (choices(k).find((x) => x[0] === String(v)) || ['', '—'])[1] : q(k)[0] === 'n' ? +Number(v).toFixed(3) + (units(k, a) ? ' ' + units(k, a) : '') : v || '—');
  const cur = (k) => (k in s().pend ? s().pend[k] : s().c[k]);
  const name = (k) => q(k)[3].replace(/ 1$/, '');
  const edit = (k, t) => btn('e:' + k, (t || q(k)[3]) + '<em>' + shape(k, cur(k)) + '</em>' + icon('pen', 15), 'list' + (k in s().pend ? ' edited' : ''));
  const wand = (t, k, v = '') => btn('m:' + k, t + '<em>' + v + '</em>' + icon('wand', 17), 'list');
  const locked = () => (s().wp ? 'Write Protected: переключатель WP на плате стоит в ON' : '');
  /** Список уходит целиком: сначала значения, потом единицы. Отказ возвращает прежнюю настройку. */
  function send(pend) {
    const a = s(), was = { ...a.c }, rank = (k) => (/^u/.test(k) ? 2 : k === 'app' || k === 'ovar' || k === 'cvar' ? 0 : 1);
    for (const k of Object.keys(pend).sort((x, y) => rank(x) - rank(y))) {
      const r = M.write(a, k, pend[k], 'hart');
      if (!r.ok) {
        a.c = was;
        return { ok: false, why: q(k)[3] + ': ' + r.why };
      }
    }
    return { ok: true };
  }

  // ---------- Методы: окна «сообщение — ответ — Next»
  // Шаг: {msg, u, o: [[значение, подпись]], inp: [подпись, значение, единица], live: [[подпись, переменная]], next(v, d) → имя шага, {err} или null}
  const warn = (next) => ({ msg: LOOP_OUT, u: 'Это напоминание. Сам контур в ручной режим переводит оператор РСУ.', warn: true, next: () => next });
  const done = (msg, u, loop = true) => ({ msg, u, good: true, next: () => (loop ? 'back' : null) });
  const no = { msg: 'Write protected', u: 'Снимите защиту: переключатель WP на плате под дисплеем переведите в OFF.', warn: true, next: () => null };
  const begin = (k) => () => (locked() ? 'no' : k);
  const put1 = (d, r, ok) => (r.ok ? ok : ((d.err = r.why), 'fail'));
  const sim = (x) => M.simulate(s(), x);
  // Из единиц прибора в кг/ч и °C
  const base = (k, v) => { const z = M.toUnit(s(), k, 0); return (v - z) / (M.toUnit(s(), k, 1) - z); };
  const ENG = { qm: 'Mass flow', T: 'Temperature' };
  const METHODS = {
    setup: {
      t: 'Commissioning', start: begin('warn'), warn: warn('gas'),
      gas: { msg: 'Select gas', u: 'Газ, который на самом деле идёт по трубе.', o: () => choices('gas'), on: () => s().c.gas, next: (v, d) => ((d.gas = v), (d.app = v === 'air' ? 'air' : 'gas'), 'press') },
      press: { msg: 'Enter process pressure', u: 'Абсолютное давление: манометр + атмосферное.', inp: () => ['Pressure', s().c.press, 'bar a'], next: (v, d) => (v >= 0.5 && v <= 41 ? ((d.press = v), 'dia') : { err: 'Допустимо от 0,5 до 41 бар' }) },
      dia: { msg: 'Enter pipe inner diameter', u: 'По паспорту трубы или замеру: наружный диаметр минус две стенки.', inp: () => ['Pipe inner diameter', s().c.dia, 'mm'], next: (v, d) => (v >= 50 && v <= 5000 ? ((d.dia = v), 'lo') : { err: 'Допустимо от 50 до 5000 мм' }) },
      lo: { msg: 'Enter 4 mA value', inp: () => ['4 mA', s().c.olo, M.unit(s(), s().c.ovar)], next: (v, d) => ((d.olo = v), 'hi') },
      hi: { msg: 'Enter 20 mA value', u: 'Та же шкала должна стоять в РСУ.', inp: () => ['20 mA', s().c.ohi, M.unit(s(), s().c.ovar)], next: (v, d) => { if (!(v > d.olo)) return { err: 'Больше значения для 4 мА' }; d.ohi = v; const { gas, app, press, dia, olo, ohi } = d; return put1(d, send({ app, gas, press, dia, olo, ohi }), 'ok'); } },
      ok: done('Commissioning complete', 'Сверьте расход и ток с РСУ, затем сохраните резервную копию.'),
    },
    loop: {
      t: 'Current output 1 simulation', start: begin('warn'), warn: warn('set'),
      set: { msg: 'Select current output value', u: 'Сверяйте показание РСУ или образцового миллиамперметра.', live: () => [['Ток в петле', 'meter'], ['Diagnostics', 'status']], o: () => [['4', '4 mA'], ['12', '12 mA'], ['20', '20 mA'], ['x', 'Other'], ['end', 'End simulation']], next: (v, d) => (v === 'x' ? 'other' : v === 'end' ? (sim({ mA: null }), 'back') : put1(d, sim({ mA: +v }), 'fixed')) },
      other: { msg: 'Enter current output value', u: 'Например, уровень аварии: 3,59 или 22,5 мА.', inp: () => ['Current', '22.5', 'mA'], next: (v) => (v >= 3.59 && v <= 22.5 ? (sim({ mA: v }), 'fixed') : { err: 'Допустимо от 3,59 до 22,5 мА' }) },
      fixed: { msg: () => 'Current output 1 is simulated: ' + F(s().sim.mA ?? 0, 2) + ' mA', u: 'На приборе горит C491. Запишите ток и показание РСУ, затем нажмите Next.', live: () => [['Ток в петле', 'meter']], next: () => 'set' },
    },
    proc: {
      t: 'Process variable simulation', start: begin('warn'), warn: warn('n'),
      n: { msg: 'Assign simulation process variable', o: () => Object.entries(ENG), next: (v, d) => ((d.k = v), 'val') },
      val: { msg: (d) => 'Enter value: ' + ENG[d.k], u: 'Проверяется весь путь: расчёт, дисплей, HART и ток.', inp: (d) => ['Value', F(M.toUnit(s(), d.k, d.k === 'qm' ? 3000 : 100), 0), M.unit(s(), d.k)], next: (v, d) => put1(d, sim({ proc: d.k, val: base(d.k, v) }), 'run') },
      run: { msg: (d) => ENG[d.k] + ' is simulated', u: 'На приборе горит C485. Next завершает моделирование.', live: () => [['Mass flow', 'fqm'], ['Temperature', 'fT'], ['Ток в петле', 'meter']], next: () => (sim({ proc: null }), 'back') },
    },
    alarm: {
      t: 'Device alarm simulation', start: begin('warn'), warn: warn('yes'),
      yes: { msg: 'Simulate a device alarm?', u: 'Ток уйдёт в режим отказа: проверьте, что РСУ это распознаёт.', o: () => [['1', 'On'], ['0', 'Cancel']], next: (v, d) => (v === '1' ? put1(d, sim({ alarm: true }), 'run') : null) },
      run: { msg: 'Device alarm is simulated', u: 'На приборе красный экран и C484. Next завершает моделирование.', live: () => [['Ток в петле', 'meter'], ['Diagnostics', 'status']], next: () => (sim({ alarm: false }), 'back') },
    },
    restart: {
      t: 'Restart device', start: () => 'warn', warn: warn('yes'),
      yes: { msg: 'Restart the device?', u: 'Настройка сохранится, моделирование снимется. На время запуска ток уйдёт вниз.', o: () => [['1', 'Yes'], ['0', 'No']], next: (v, d) => (v === '1' ? put1(d, M.restart(s()), 'run') : null) },
      run: { msg: 'Device is restarting', live: () => [['Прибор', 'boot'], ['Ток в петле', 'meter']], next: () => (mute() ? { err: mute() } : 'ok') },
      ok: done('Device restarted', 'Наработка после включения считается с нуля.'),
    },
    save: {
      t: 'Configuration management', start: () => 'n',
      n: {
        msg: 'Configuration management', u: 'Копия хранится в самом приборе.', o: () => [['save', 'Execute backup'], ['compare', 'Compare settings'], ['restore', 'Restore']],
        next: (v, d) => { const r = M.store(s(), v); d.r = r; d.a = v; return put1(d, r, v === 'restore' ? 'done' : 'res'); },
      },
      res: { msg: (d) => (d.a === 'save' ? 'Backup complete' : d.r.diff?.length ? 'Settings not identical' : 'Settings identical'), u: (d) => (d.a === 'compare' && d.r.diff?.length ? 'Отличаются: ' + d.r.diff.map((k) => q(k)?.[3] || k).join(', ') : ''), good: true, next: () => null },
      done: done('Settings restored', 'Сверьте расход и ток с РСУ.'),
    },
    tot: {
      t: 'Control totalizer', start: () => (locked() ? 'no' : 'n'),
      n: { msg: 'Select totalizer', o: () => [1, 2, 3].filter((i) => s().c['t' + i + 'var'] !== 'OFF').map((i) => [String(i), 'Totalizer ' + i]), next: (v, d) => ((d.n = +v), 'act') },
      act: { msg: (d) => 'Control totalizer ' + d.n, u: 'Прежнее значение запишите: после сброса его не вернуть.', live: (d) => [['Totalizer ' + d.n, 'ftot' + d.n]], o: () => [['RESET_RUN', 'Reset + totalize'], ['RESET_HOLD', 'Reset + hold'], ['RUN', 'Totalize'], ['HOLD', 'Hold']], next: (v, d) => put1(d, M.total(s(), d.n - 1, v), 'ok') },
      ok: { msg: 'Totalizer command executed', live: (d) => [['Totalizer ' + d.n, 'ftot' + d.n], ['State', 'run' + d.n]], good: true, next: () => null },
    },
  };
  const back = { msg: LOOP_IN, u: 'Сообщите оператору: контур можно вернуть в автоматический режим.', next: () => null },
    fail = { msg: 'Device rejected the command', u: (d) => (d.err || '') + ' Настройка осталась прежней.', warn: true, next: () => null };
  for (const m of Object.values(METHODS)) Object.assign(m, { back, fail, no });
  const say = (x, d) => (typeof x === 'function' ? x(d) : x);
  const stepOf = (m) => METHODS[m.k][m.at];
  function stopMethod() {
    const a = s();
    if (!a.m) return;
    if (['loop', 'proc', 'alarm'].includes(a.m.k) && !['warn', 'no', 'fail', 'n', 'yes'].includes(a.m.at)) Object.assign(a.sim, { proc: null, mA: null, alarm: false });
    a.m = null;
  }
  function go(at) {
    const a = s();
    if (at && at.err) return at.err;
    if (at) a.m.at = at;
    else {
      h.log(METHODS[a.m.k].t);
      stopMethod();
      a.stack.pop();
    }
    return '';
  }
  const screen = () => {
    const m = s().m;
    if (!m) return note('Процедура закончена.');
    const x = stepOf(m), d = m.d, i = x.inp?.(d), u = say(x.u, d);
    return (
      '<div class="wizAsk' + (x.warn ? ' warn' : x.good ? ' success' : '') + '">' + say(x.msg, d) + '</div>' + (u ? note(u) : '') +
      (x.live ? x.live(d).map(([t, k]) => put(t, k)).join('') : '') +
      (x.o ? x.o().map(([k, t]) => btn('mo:' + k, t + '<em>' + (x.on?.() === k ? '✓' : '') + '</em>', 'list')).join('') : '') +
      form((i ? inpt(i[0], 'mv', i[1], i[2]) : '') + '<div class="wizKeys bare">' + btn('mx', 'Abort', 'soft') + (x.o ? '' : btn('mn', i ? 'Enter' : 'Next', 'act')) + '</div>')
    );
  };

  // ---------- Страницы
  const TREND = { qm: [0, 5000], qv: [0, 800], v: [0, 12], T: [-40, 180] };
  const simNote = () => { const x = s().sim; return x.mA != null || x.proc || x.alarm ? note('<b>Simulation active.</b> Прибор показывает не настоящее значение. Выключите моделирование в Service Tools → Simulation.', 'warn') + form(act('End simulation', 'fend')) : ''; };
  function body(k) {
    const a = s(), c = a.c;
    switch (k) {
      case 'overview':
        return (
          '<div class="tilepair">' +
          btn('alerts', 'Device<b id="health"><span id="statIcon">' + icon('check') + '</span>' + h.live('status') + '</b>') +
          btn('comm', 'Communications<b>' + icon('link') + (c.burst === 'ON' ? 'Burst' : 'Polled') + '</b>') +
          '</div><div class="dials">' + h.dial(VN(c.ovar), 1, M.unit(a, c.ovar), c.olo, c.ohi, 'vars') + h.dial('Current output', 2, 'mA', 4, 20, 'fout') +
          '</div>' + btn('more', 'More ' + icon('next', 17), 'more')
        );
      case 'more':
        return item('Active diagnostics', 'alerts', h.live('status')) + put('Mass flow', 'fqm') + put('Corrected volume flow', 'fqn') + put('Temperature', 'fT') + put('Totalizer 1', 'ftot1') + put('Current output 1', 'out') + item('Device Information', 'id', c.tag);
      case 'vars':
        return '<div class="cap">HART variables</div>' + [['PV', 'pv'], ['SV', 'sv'], ['TV', 'tv'], ['QV', 'qv']].map(([n, x]) => put(n + ' · ' + VN(c[x]), 'd' + n)).join('') +
          '<div class="cap">Process variables</div>' + ['qm', 'qn', 'qv', 'v', 'T', 'P', 'rho'].map((x) => put(VN(x), 'f' + x)).join('') +
          '<div class="cap">System values</div>' + put('Electronics temperature', 'fTe') + put('Мощность нагрева · условно', 'pow') + put('Current output 1', 'out') + put('Percent of range', 'pct') + put('Ток в петле', 'meter');
      case 'id':
        return edit('tag') + info('Device name', 't-mass 300') + info('Serial number', 'учебный') + info('Firmware version', '01.00.zz') + info('HART revision', '7') + info('Manufacturer ID', '0x11') + info('Device type', '0x1166') + info('Device revision', '1') +
          note('Учебный профиль. Названия и границы — по РЭ, страницы разложены условно, оригинальное описание прибора (DD) не загружено.') + item('Документация', 'help');
      case 'comm':
        return info('Protocol', 'HART 7') + info('Communication', c.burst === 'ON' ? 'Burst' : 'Polled') + info('Polling Address', c.poll) + item('HART output', 'fhart') + item('Disconnect', 'disconnect');
      case 'config':
        return wand('Commissioning', 'setup') + item('Medium', 'fmed', shape('gas', cur('gas'))) + item('Sensor and pipe', 'fins', shape('dia', cur('dia'))) + item('System units', 'funit') + item('Current output 1', 'fout', shape('ohi', cur('ohi'))) + item('Low flow cut off', 'fcut', shape('con', cur('con'))) +
          item('Totalizer 1 to 3', 'ftot') + item('Display', 'fdisp') + item('HART output', 'fhart') + item('Administration', 'fadm', a.wp ? 'Locked' : '');
      case 'fmed':
        return edit('app') + (cur('app') === 'gas' ? edit('gas') : info('Gas', 'Air')) + edit('press') + edit('ref') + put('Density', 'frho') + put('Mass flow', 'fqm') + note('Массовый расход не зависит от давления. Плотность, объём и скорость прибор считает по введённому давлению и измеренной температуре.');
      case 'fins':
        return edit('shape') + (cur('shape') === 'round' ? edit('dia') : edit('h') + edit('w')) + edit('factor') + edit('dir') + put('Flow velocity', 'fv') + put('Mass flow', 'fqm');
      case 'funit':
        return ['uqm', 'um', 'uqn', 'uvn', 'uqv', 'uvv', 'uT', 'uv', 'urho'].map((x) => edit(x)).join('');
      case 'fout':
        return put('Current output 1', 'out') + put('Percent of range', 'pct') + edit('ovar') + edit('orange') + (cur('orange') === 'FIXED' ? edit('ofix') : edit('olo') + edit('ohi')) + edit('odamp') + edit('ofail') + (cur('ofail') === 'DEF' ? edit('ofailv') : '') + item('Simulation', 'sim');
      case 'fcut':
        return edit('cvar') + (cur('cvar') === 'OFF' ? '' : edit('con') + edit('coff')) + put('Mass flow', 'fqm') + note('Пока расход ниже порога, прибор показывает ноль и выдаёт S842.');
      case 'ftot':
        return [1, 2, 3].map((i) => '<div class="cap">Totalizer ' + i + '</div>' + edit('t' + i + 'var') + (cur('t' + i + 'var') === 'OFF' ? '' : put('Value', 'ftot' + i) + edit('t' + i + 'mode') + edit('t' + i + 'fail'))).join('') + item('Totalizer handling', 'fhand');
      case 'fhand':
        return [1, 2].map((i) => put('Totalizer ' + i, 'ftot' + i) + put('State ' + i, 'run' + i)).join('') + wand('Control totalizer', 'tot') + form(act('Reset all totalizers', 'fzero'));
      case 'fdisp':
        return edit('lang') + edit('fmt') + edit('d1') + edit('d2') + edit('ddamp') + edit('contrast') + edit('light');
      case 'fhart':
        return edit('pv') + edit('sv') + edit('tv') + edit('qv') + edit('burst') + edit('poll') + info('HART revision', '7') + note('PV в списке HART и величина на токовом выходе назначаются отдельно.');
      case 'fadm':
        return info('Locking status', a.wp ? 'Hardware locked' : 'None') + wand('Configuration management', 'save') + wand('Restart device', 'restart') + put('Operating time', 'life') + put('Operating time from restart', 'up') +
          note('Переключатель WP стоит на плате под дисплеем. По HART его не снять.' + (a.wp ? '' : ' Сейчас он в OFF, запись разрешена.'));
      case 'service':
        return item('Active diagnostics', 'alerts', h.live('status')) + item('Variables', 'vars') + item('Totalizer handling', 'fhand') + item('Trends', 'trend') + item('Simulation', 'sim', a.sim.mA != null || a.sim.proc || a.sim.alarm ? 'On' : '') + item('Event logbook', 'flog') + item('Administration', 'fadm');
      case 'alerts': {
        const all = read(a).alerts;
        if (a.boot > 0) return note('Прибор запускается.', 'warn') + put('Прибор', 'boot');
        return (all.length ? all.map((x) => '<div class="cap">' + SIG[x.key[0]] + '</div>' + note('<b>' + x.key + ' ' + x.en + '</b><br>' + x.text + '. ' + x.fix + '.', 'warn')).join('') : note('Good · No active diagnostics', 'success')) +
          put('Mass flow', 'fqm') + put('Current output 1', 'out') + put('Electronics temperature', 'fTe') + (a.sim.mA != null || a.sim.proc || a.sim.alarm ? form(act('End simulation', 'fend')) : '') + item('Event logbook', 'flog');
      }
      case 'flog':
        return a.log.slice(0, 20).map((x) => info((x.on ? '' : '✓ ') + M.nameOf(x.code, 'en'), M.span(x.t))).join('') + note('Последние 20 событий, время — наработка прибора. Галочка: событие закончилось.');
      case 'trend':
        return put(VN(a.tr), 'f' + a.tr) + '<svg viewBox="0 0 360 140" style="background:#102641;width:100%"><path d="M0 8H360M0 68H360M0 128H360" stroke="#49627a"/><polyline id="plot" stroke="#54ddff" fill="none" stroke-width="2"/></svg>' +
          '<div class="pickrow"><div class="row wrap">' + Object.keys(TREND).map((x) => btn('tr:' + x, VN(x), a.tr === x ? 'on' : '')).join('') + '</div></div>' + note('Шкала ' + TREND[a.tr].join('…') + ', последние 12 с.');
      case 'maint':
        return body('fadm');
      case 'sim':
        return simNote() + wand('Current output 1 simulation', 'loop') + wand('Process variable simulation', 'proc') + wand('Device alarm simulation', 'alarm') + put('Current output 1', 'out') + put('Ток в петле', 'meter');
      case 'tedit': {
        const x = a.edit, v = cur(x), t = HINT[x] ? note(HINT[x]) : '';
        if (q(x)[0] === 'o') return t + choices(x).map(([o, w]) => btn('o:' + o, w + '<em>' + (String(v) === o ? '✓' : '') + '</em>', 'list')).join('');
        return t + form((q(x)[0] === 'n' ? inpt(q(x)[3], 'tv', +Number(v).toFixed(3), units(x)) : '<label>' + q(x)[3] + '<input id="tv" autocomplete="off" maxlength="' + q(x)[1] + '" value="' + String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') + '"></label>') +
          '<div class="wizKeys bare">' + btn('back', 'Cancel', 'soft') + btn('tok', 'OK', 'act') + '</div>');
      }
      case 'tsend': {
        const keys = Object.keys(a.pend);
        return (a.no ? note('<b>Device rejected the change.</b><br>' + a.no, 'warn') : keys.some((x) => LOOPY.test(x)) ? note(LOOP_OUT, 'warn') : '') +
          keys.map((x) => info(name(x), shape(x, a.c[x]) + ' → <b>' + shape(x, a.pend[x]) + '</b>')).join('') +
          form('<div class="wizKeys three">' + btn('sdrop', 'Discard', 'soft') + btn('back', 'Cancel', 'soft') + btn('sgo', 'Send', 'act') + '</div>');
      }
      case 'method':
        return screen();
    }
    return null;
  }

  // ---------- Нажатия
  function action(k, { number, fail: bad }) {
    const a = s(), page = h.page();
    if (page === 'method' && (k === 'back' || k.startsWith('root'))) {
      stopMethod();
      if (k !== 'back') return false;
      a.stack.pop();
      return h.render(), true;
    }
    if (k === 'alerts' && page === 'alerts') return true;
    if (k.startsWith('e:')) {
      a.edit = k.slice(2);
      a.stack.push('tedit');
    } else if (k.startsWith('o:') || k === 'tok') {
      const p = q(a.edit);
      let v = k !== 'tok' ? k.slice(2) : p[0] === 'n' ? number('tv') : document.getElementById('tv').value.trim();
      if (p[0] === 'n') {
        if (!isFinite(v)) return bad('Введите число'), true;
        if (v < p[1][0] || v > p[1][1]) return bad('Допустимо от ' + p[1].join(' до ')), true;
        if (a.edit === 'poll' && v % 1) return bad('Адрес — целое число'), true;
      } else if (p[0] === 't' && !v) return bad('Введите обозначение'), true;
      if (String(v) === String(a.c[a.edit])) delete a.pend[a.edit];
      else a.pend[a.edit] = v;
      a.no = '';
      a.stack.pop();
    } else if (k === 'snd') {
      a.no = '';
      if (page !== 'tsend') a.stack.push('tsend');
    } else if (k === 'sdrop') {
      a.pend = {};
      a.no = '';
      a.stack.pop();
    } else if (k === 'sgo') {
      const names = Object.keys(a.pend).map((x) => name(x) + ' · ' + shape(x, a.pend[x])), r = send(a.pend);
      if (r.ok) {
        a.pend = {};
        a.no = '';
        a.stack.pop();
        names.forEach((t) => h.log(t));
        h.choose();
        h.toast('Изменения записаны в прибор');
        return true;
      }
      a.no = r.why;
    } else if (k.startsWith('m:')) {
      const m = METHODS[k.slice(2)];
      a.m = { k: k.slice(2), at: m.start(), d: {} };
      a.stack.push('method');
    } else if (k === 'mx') {
      stopMethod();
      a.stack.pop();
      h.toast('Процедура прервана, выход вернулся к измерению');
    } else if (k === 'mn' || k.startsWith('mo:')) {
      if (!a.m) return true;
      const x = stepOf(a.m);
      let v = k === 'mn' ? undefined : k.slice(3);
      if (k === 'mn' && x.inp && !isFinite((v = number('mv')))) return bad('Введите число'), true;
      const e = go(x.next(v, a.m.d));
      if (e) return bad(e), true;
    } else if (k === 'fend') {
      Object.assign(a.sim, { proc: null, mA: null, alarm: false });
      h.log('Simulation · off');
      h.toast('Моделирование выключено');
    } else if (k === 'fzero') {
      const r = M.resetAll(a);
      if (!r.ok) return bad(r.why), true;
      h.log('Reset all totalizers');
      h.toast('Все сумматоры сброшены');
    } else if (k.startsWith('tr:')) {
      a.tr = k.slice(3);
      a.hist = [];
    } else return false;
    h.render();
    return true;
  }
  function paint() {
    const a = s(), r = read(a), v = M.val(a, a.c.ovar, r);
    h.needle(1, v ?? a.c.olo, a.c.olo, a.c.ohi, a.c.ohi - a.c.olo > 100 ? 0 : 2);
    h.needle(2, r.mA, 4, 20, 2);
    if (v == null) { const e = document.getElementById('num1'); if (e) e.textContent = '—'; }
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
    init, advance, body, action, paint, vals, status, faults, fault, scheme, mute,
    dead: () => !M.powered(s()) || s().broken === 'io',
    start: () => s().boot > 0 && M.powered(s()) && M.step(s(), 8),
    output: (a) => read(a).mA,
    current: (a) => M.current({ ...a, loopOpen: false }),
    hist(a) {
      const v = M.val(a, a.tr, read(a)), [lo, hi] = TREND[a.tr];
      return v == null ? 0 : (20 * (v - lo)) / (hi - lo);
    },
    view: () => (read().live ? val('qm').replace(' ', '|') : ' |'),
    changed: () => Object.keys(s().pend).length > 0,
    offline: () => { stopMethod(); s().pend = {}; s().no = ''; },
    sign: (a) => read(a).alerts.map((x) => x.key).join() + (a.boot > 0) + a.wp,
    title: (k) => (k === 'method' ? METHODS[s().m?.k]?.t : k === 'tedit' ? name(s().edit) : { trend: 'Trends', sim: 'Simulation', alerts: 'Active diagnostics' }[k]),
    rig: { kind: 'Расход', name: 'Расход газа', min: 0, max: 5000, step: 10, unit: 'кг/ч', value: () => s().q, set: (v) => (s().q = v) },
    pages: {
      fmed: 'Medium', fins: 'Sensor and pipe', funit: 'System units', fout: 'Current output 1', fcut: 'Low flow cut off', ftot: 'Totalizer', fhand: 'Totalizer handling', fdisp: 'Display', fhart: 'HART output', fadm: 'Administration', flog: 'Event logbook', tedit: 'Edit', tsend: 'Send to Device', method: 'Method',
    },
    copy: ['На стенде Save Config для t-mass не показан.', 'Копию настройки хранит сам прибор: Service Tools → Administration → Configuration management.'],
    hints: {
      fmed: 'Среда: газ, давление, эталонные условия', fins: 'Датчик и труба: форма, диаметр, коэффициент', funit: 'Единицы измерения', fout: 'Токовый выход: шкала, демпфирование, режим отказа', fcut: 'Отсечка малого расхода', ftot: 'Настройка сумматоров', fhand: 'Управление сумматорами: сброс и останов', fdisp: 'Дисплей прибора', fhart: 'Переменные HART, адрес, Burst', fadm: 'Блокировка, резервная копия, перезапуск, наработка', flog: 'Журнал событий прибора',
      fzero: 'Сбросить все сумматоры', fend: 'Выключить моделирование',
      'e:dia': 'Внутренний диаметр трубы', 'e:gas': 'Измеряемый газ', 'e:app': 'Воздух или другой газ', 'e:press': 'Абсолютное давление', 'e:factor': 'Монтажный коэффициент', 'e:dir': 'Направление потока', 'e:shape': 'Форма трубы', 'e:olo': 'Расход для 4 мА', 'e:ohi': 'Расход для 20 мА', 'e:odamp': 'Демпфирование тока', 'e:ofail': 'Ток при аварии', 'e:orange': 'Диапазон тока', 'e:ovar': 'Величина на выходе', 'e:cvar': 'Величина для отсечки', 'e:con': 'Порог отсечки', 'e:coff': 'Снятие отсечки, %', 'e:tag': 'Обозначение прибора', 'e:poll': 'Адрес опроса HART',
      'm:setup': 'Ввод в работу по шагам', 'm:loop': 'Проверка петли заданным током', 'm:proc': 'Моделирование расхода или температуры', 'm:alarm': 'Моделирование аварии', 'm:restart': 'Перезапуск прибора', 'm:save': 'Резервная копия: снять, сравнить, вернуть', 'm:tot': 'Сброс и останов сумматора',
    },
  };
}
if (typeof module !== 'undefined') module.exports = TrexTmass;
