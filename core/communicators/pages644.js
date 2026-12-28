/*
Преобразователь температуры Rosemount 644 (HART 7, два входа) на экране AMS Trex. Расчёт — core/temp/model.js.

Меню — РЭ 00809-0200-4728 ред. SF, рис. B-4 (Overview), B-5 (Configure), B-6 (Service Tools), быстрые клавиши — табл. B-1.
Порядок записи — AMS Trex User Guide, с. 90–91: карандаш, OK, жёлтая строка, Send, список изменений.
Условно:
 - «Not Used» в списке типов. В РЭ это слово есть у переменных и индикатора, для входа датчика не показано;
 - состав Configure Device и тексты окон внутри методов: в РЭ они не приведены, кроме вопроса «Are you using an active calibrator?»;
 - Reset/Restore: в дереве меню его нет, есть в табл. B-1 (3, 4, 6);
 - единицы одни на весь прибор, в приборе их можно задать отдельно для каждой переменной.
*/
function Trex644(h) {
  const M = TempModel;
  const { btn, item, info, note, act, form, inpt, put, icon, F } = h;
  const s = () => h.s();
  const ru = (x, n = 2) => F(x, n).replace('.', ',');
  const LOOP_OUT = 'WARNING: Loop should be removed from automatic control',
    LOOP_IN = 'NOTE: Loop may be returned to automatic control';

  // ---------- Названия, как в меню прибора
  const TYPE = {
    PT100_385: 'Pt 100 α=.00385', PT200_385: 'Pt 200 α=.00385', PT500_385: 'Pt 500 α=.00385', PT1000_385: 'Pt 1000 α=.00385',
    PT100_3916: 'Pt 100 α=.003916', PT200_3916: 'Pt 200 α=.003916', PT50_391: 'Pt 50 α=.00391', PT100_391: 'Pt 100 α=.00391',
    CU50_426: 'Cu 50 α=.00426', CU50_428: 'Cu 50 α=.00428', CU100_426: 'Cu 100 α=.00426', CU100_428: 'Cu 100 α=.00428', NI120: 'Ni 120', CU10: 'Cu 10',
    TC_K: 'T/C Type K', TC_L_GOST: 'T/C Type L (GOST)', TC_J: 'T/C Type J', TC_N: 'T/C Type N', TC_S: 'T/C Type S', TC_R: 'T/C Type R', TC_B: 'T/C Type B', TC_E: 'T/C Type E', TC_T: 'T/C Type T',
    TC_L_DIN: 'T/C Type L (DIN)', TC_U: 'T/C Type U (DIN)', TC_C: 'T/C W5Re/W26Re', OHM: 'Ohms', MV: 'Millivolts', OFF: 'Not Used',
  };
  const VAR = { S1: 'Sensor 1', S2: 'Sensor 2', AVG: 'Average Temperature', DIFF: 'Differential Temperature', FIRST: 'First Good Temperature', TERM: 'Terminal Temperature' };
  const UNIT = { C: '°C', F: '°F', R: '°R', K: 'K' };
  const opts = (o) => Object.entries(o);
  const fromUnit = (v, u, d) => (u === 'F' ? (v - (d ? 0 : 32)) / 1.8 : u === 'R' ? v / 1.8 - (d ? 0 : 273.15) : u === 'K' ? v - (d ? 0 : 273.15) : v);
  const uname = (a = s()) => M.UNITS[a.unit] || '°C';
  const T = (v, n = 2, d = false, a = s()) => (v == null ? '—' : F(M.toUnit(v, a.unit, d), n) + ' ' + uname(a));
  const isDiff = (a = s()) => a.pv === 'DIFF';

  // ---------- Состояние прибора
  function init() {
    const a = M.init({
      T: 120, amb: 32, damp: 0, tag: '10TT105', longTag: '10-TT-105', descriptor: 'TEMPERATURE', message: '', date: '01.03.2022',
      s: [{ damp: 5 }, { damp: 5 }],
    });
    return Object.assign(a, {
      stack: ['overview'], online: true, hist: [], events: [], pend: {}, edit: null, m: null, bench: false, tr: 'S1', lid: false,
      ex: { wp: false, asm: '0', tunit: 'C', burst: false, bcmd: 'PV & Loop Current', dvar: 'Sensor 1', ddec: '1', dbar: 'Off', cal: false, r0: [100, 100] },
    });
  }
  const mute = (a = s()) => (a.boot > 0 ? 'Прибор запускается, это 5 с. Подождите.' : '');
  function advance(a, dt) {
    const p = h.pOf(a),
      own = p.on && !p.wrong && p.dev,
      ext = !p.on && p.ext && !p.cut && p.dev;
    a.power = own ? 22.9 : ext ? 24 : 0;
    a.loopR = own ? 289 : 290;
    if (a.bench) for (const q of a.s) q.body = a.T;
    M.step(a, dt);
    if (!a.live) a.ex.cal = false; // Active Calibrator Mode сбрасывается с питанием (РЭ §5.4.4)
  }
  const read = (a = s()) => (a.seen?.t === a.t && a.seen.k === key(a) ? a.seen.r : (a.seen = { t: a.t, k: key(a), r: M.read(a) }).r);
  const key = (a) => [a.fix, a.unit, a.pv, a.lrv, a.urv, a.alarm, a.power, a.f.PV, a.hot, a.lock, a.aoTrim.z, a.aoTrim.g, a.dac.z, a.levels.hiA, a.levels.loA].join();

  // ---------- Сообщения прибора (рис. B-6, §6.4)
  const ALERT = {
    CONFIG: ['Invalid Configuration', 'fail', 'Настройка датчика не соответствует тому, что подключено.', 'Проверьте тип датчика и число проводов.'],
    OPEN: ['Open', 'fail', 'Прибор видит обрыв цепи датчика: провод отсоединён, подключён неверно или датчик неисправен.', 'Проверьте подключение по схеме на корпусе, затем датчик и его провода.'],
    SHORT: ['Shorted', 'fail', 'Прибор видит замыкание датчика.', 'Проверьте температуру процесса, подключение к клеммам, датчик и его провода.'],
    LIMIT: ['Out of Operating Range', 'maint', 'Показание вышло за пределы датчика.', 'Сравните температуру процесса с пределами датчика, проверьте подключение.'],
    HOTBU: ['Hot Backup Active', 'maint', 'Датчик 1 отказал, выход идёт с датчика 2.', 'Замените датчик 1 при первой возможности и сбросьте Hot Backup.'],
    DRIFT: ['Sensor Drift Alert Active', 'maint', 'Разность датчиков больше заданного порога.', 'Проверьте подключение, при необходимости калибровку обоих датчиков. Неисправный замените.'],
    TERM_LIMIT: ['Terminal Temp Out of Range', 'maint', 'Температура клемм вне пределов прибора.', 'Проверьте температуру воздуха у прибора.'],
    AO_SAT: ['Analog Output Saturated', 'maint', 'Переменная вышла за диапазон 4–20 мА.', 'Сравните PV с пределами диапазона.'],
    AO_FIXED: ['Analog Output Fixed', 'maint', 'Выход держит заданный ток и не следует за PV.', 'Проверьте, что это сделано намеренно. Снимите фиксацию в Service Tools.'],
    SIM: ['Simulation Active', 'info', 'Включена имитация, показание не настоящее.', 'Когда проверка закончена, отключите имитацию.'],
  };
  function alerts(a = s()) {
    return read(a).alerts.flatMap((x) => {
      const m = x.code.match(/^S(\d)_(\w+)$/),
        d = ALERT[m ? m[2] : x.code];
      if (!d) return [];
      return [{ code: x.code, t: m ? 'Sensor ' + m[1] + ' ' + d[0] : d[0], sev: x.code === 'DRIFT' && a.drift.mode === 'ALARM' ? 'fail' : d[1], why: d[2], fix: d[3] }];
    });
  }
  function status() {
    if (s().boot > 0) return 'Starting';
    const all = alerts();
    return all.some((x) => x.sev === 'fail') ? 'Failed' : all.some((x) => x.sev === 'maint') ? 'Maintenance' : all.length ? 'Advisory' : 'Good';
  }
  const sensorState = (n) => {
    const a = s(), r = a.raw[n - 1];
    return !a.s[n - 1].on ? 'Not Used' : a.sim[n - 1] != null ? 'Simulated' : r.bad ? 'Bad' : r.limit ? 'Uncertain' : 'Good';
  };
  const pvn = (a) => (a.f.PV == null || a.boot > 0 ? null : a.f.PV);
  function vals() {
    const a = s(), r = read(a), o = { status: status() };
    for (const [k, id] of [['S1', 'S1'], ['S2', 'S2'], ['AVG', 'AVG'], ['DIFF', 'DIFF'], ['FIRST', 'FIRST'], ['TERM', 'terminal']]) o['t' + k] = T(r[id], 2, k === 'DIFF');
    for (const k of ['S1', 'S2', 'DIFF', 'TERM'])
      for (const e of ['min', 'max']) o[e + k] = a.track.on ? T(a.track[e][k] ?? null, 1, k === 'DIFF') : '—';
    for (const k of ['SV', 'TV', 'QV']) o[k] = o['t' + a.map[k]] || '—';
    o.pv = T(pvn(a), 2, isDiff());
    o.pct = r.pct == null ? '—' : F(r.pct, 1) + ' %';
    o.out = r.status === 'off' ? '—' : F(digital(a)) + ' mA';
    o.st1 = sensorState(1);
    o.st2 = sensorState(2);
    o.volt = ru((h.loop().i * 0.25), 3) + ' В';
    o.bath = ru(M.toUnit(a.T, a.unit), 1) + ' ' + uname();
    o.R1 = r.R[0] == null ? '—' : F(r.R[0], 2) + ' Ohm';
    o.R2 = r.R[1] == null ? '—' : F(r.R[1], 2) + ' Ohm';
    o.boot = a.boot > 0 ? 'запуск, ' + ru(a.boot / 1000, 1) + ' с' : 'готов';
    return o;
  }
  // Ток, который прибор считает верным: без погрешности выходного каскада и подстройки
  const digital = (a = s()) => { const m = read(a).mA; return a.fix ?? (m - a.dac.z - a.dac.g * a.aoTrim.z) / (a.dac.g * a.aoTrim.g); };

  // ---------- Параметры с карандашом. v — текущее значение, patch — запись в модель или в ex
  const lim = (lo, hi, t) => (v) => (v >= lo && v <= hi ? '' : t);
  const text = (n, re, t) => (v) => (v.length <= n && (!re || re.test(v)) ? '' : t || 'Не больше ' + n + ' знаков');
  const LAT = /^[\x20-\x7E]*$/;
  const temp = (k, t) => ({ t, u: uname, v: (a) => a[k], d: 2, temp: true, patch: (v) => ({ [k]: v }), loop: true, ok: () => '' });
  const ex = (k, t, o, hint) => ({ t, v: (a) => a.ex[k], o, ex: k, hint });
  const mA = (k, t, lo, hi) => ({ t, u: () => 'mA', v: (a) => a.levels[k], d: 2, patch: (v) => ({ levels: { [k]: v } }), ok: lim(lo, hi, ru(lo, 2) + '–' + ru(hi, 2) + ' мА'), loop: true });
  const P = {
    unit: { t: 'Engineering Units', v: (a) => a.unit, o: () => opts(UNIT), patch: (v) => ({ unit: v }), loop: true, hint: 'Единицы у модели общие для всех переменных.' },
    pv: { t: 'Primary Variable', v: (a) => a.pv, o: () => opts(VAR), patch: (v) => ({ pv: v }), loop: true, hint: 'PV управляет током 4–20 мА.' },
    lrv: temp('lrv', 'Lower Range Value'),
    urv: temp('urv', 'Upper Range Value'),
    hiA: mA('hiA', 'High Alarm', 21, 23), hiS: mA('hiS', 'High Saturation', 20.5, 20.9), loS: mA('loS', 'Low Saturation', 3.7, 3.9), loA: mA('loA', 'Low Alarm', 3.5, 3.75),
    tag: { t: 'Tag', v: (a) => a.tag, patch: (v) => ({ tag: v }), ok: text(8, /^[A-Z0-9 _.\-]*$/, 'До 8 знаков: A–Z, 0–9, дефис'), up: true, n: 8 },
    ltag: { t: 'Long Tag', v: (a) => a.longTag, patch: (v) => ({ longTag: v }), ok: text(32, LAT, 'До 32 знаков латиницей'), n: 32 },
    date: { t: 'Date', v: (a) => a.date, patch: (v) => ({ date: v }), ok: (v) => (/^\d\d\.\d\d\.\d{4}$/.test(v) ? '' : 'ДД.ММ.ГГГГ'), n: 10 },
    desc: { t: 'Description', v: (a) => a.descriptor, patch: (v) => ({ descriptor: v }), ok: text(16, /^[\x20-\x5F]*$/, 'До 16 знаков: заглавные латинские буквы, цифры'), up: true, n: 16 },
    msg: { t: 'Message', v: (a) => a.message, patch: (v) => ({ message: v }), ok: text(32, /^[\x20-\x5F]*$/, 'До 32 знаков: заглавные латинские буквы, цифры'), up: true, n: 32 },
    asm: { ...ex('asm', 'Final Assembly Num'), ok: (v) => (/^\d{1,8}$/.test(v) ? '' : 'До 8 цифр'), n: 8 },
    tunit: ex('tunit', 'Terminal Temp Units', () => opts(UNIT)),
    hold: { t: 'Open Sensor Hold Off', v: (a) => a.hold, o: () => [['NORMAL', 'Normal'], ['FAST', 'Fast']], patch: (v) => ({ hold: v }), hint: 'Normal отсеивает ложное срабатывание аварии при кратковременном обрыве. Fast выдаёт аварию быстрее.' },
    hz: { t: 'AC Power Filter', v: (a) => String(a.hz), o: () => [['50', '50 Hz'], ['60', '60 Hz']], patch: (v) => ({ hz: +v }), hint: 'Частота сети на площадке. С завода 50 Гц.' },
    trans: { t: 'Transient Filter', u: () => '%', v: (a) => a.transient, d: 1, patch: (v) => ({ transient: v }), ok: lim(0, 5, '0–5 %'), hint: 'Порог в процентах от показания. С завода 0,2 %. 0 — выключен.' },
    poll: { t: 'Polling Address', v: (a) => a.poll, d: 0, patch: (v) => ({ poll: v, multidrop: v > 0 }), ok: (v) => (v >= 0 && v <= 63 && v === Math.round(v) ? '' : 'Целое число 0–63'), loop: true, hint: 'С адресом 1–63 прибор переходит в Multidrop: выход стоит на 4 мА и за температурой не следует.' },
    burst: ex('burst', 'Burst Message 1', () => [['false', 'Off'], ['true', 'On']], 'Прибор сам повторяет сообщение без запроса.'),
    bcmd: ex('bcmd', 'Message 1 Content', () => ['PV', 'PV & Loop Current', 'Dynamic Variables', 'Device Variables'].map((x) => [x, x])),
    wp: ex('wp', 'Software Write Protect', () => [['false', 'Off'], ['true', 'On']], 'Прибор отклоняет любую запись настройки, кроме снятия защиты.'),
    dvar: ex('dvar', 'Variables Displayed', () => ['Sensor 1', 'Sensor 2', 'Primary Variable', 'Analog Output'].map((x) => [x, x])),
    ddec: ex('ddec', 'Decimal Places', () => ['0', '1', '2'].map((x) => [x, x])),
    dbar: ex('dbar', 'Bar Graph', () => ['Off', 'On'].map((x) => [x, x])),
    mm: { t: 'Min/Max Mode', v: (a) => String(a.track.on), o: () => [['true', 'Enabled'], ['false', 'Disabled']], patch: (v) => ({ track: { on: v === 'true' } }) },
  };
  for (const k of ['SV', 'TV', 'QV']) P[k] = { t: { SV: 'Second Variable', TV: 'Third Variable', QV: 'Fourth Variable' }[k], v: (a) => a.map[k], o: () => opts(VAR), patch: (v) => ({ map: { [k]: v } }) };
  for (const n of [1, 2]) {
    const q = (a) => a.s[n - 1], w = (o) => ({ ['s' + n]: o });
    P['type' + n] = {
      t: 'Sensor ' + n + ' Type', v: (a) => (q(a).on ? q(a).type : 'OFF'), o: () => [['OFF', TYPE.OFF], ...opts(TYPE).filter(([k]) => k !== 'OFF')], loop: true,
      patch: (v) => w(v === 'OFF' ? { on: false } : { on: true, type: v }),
      hint: 'Not Used выключает вход: прибор перестаёт его опрашивать.' + (n === 1 ? '' : ' Второй вход нужен для разности, среднего, Hot Backup и контроля дрейфа.'),
    };
    P['wires' + n] = { t: 'Sensor ' + n + ' Connection', v: (a) => String(q(a).wires), o: () => [['2', '2-Wire'], ['3', '3-Wire'], ['4', '4-Wire']], patch: (v) => w({ wires: +v }), loop: true, hint: 'Столько же проводов должно быть подключено к клеммам. На двух входах возможны только 2 и 3.' };
    P['damp' + n] = { t: 'Damping', u: () => 's', v: (a) => q(a).damp, d: 1, patch: (v) => w({ damp: v }), ok: (v) => (v === 0 || (v >= 1 && v <= 32) ? '' : '1–32 с, 0 — выключено'), loop: true, hint: 'За это время показание проходит 63 % скачка. С завода 5 с.' };
    P['sn' + n] = { t: 'Serial Number', v: (a) => q(a).sn, patch: (v) => w({ sn: v }), ok: (v) => (/^\d{0,7}$/.test(v) ? '' : 'До 7 цифр'), n: 7 };
    P['off' + n] = { t: '2-Wire Offset', u: () => 'Ohm', v: (a) => q(a).offset, d: 2, patch: (v) => w({ offset: v }), ok: lim(0, 100, '0–100 Ом'), loop: true, hint: 'Сопротивление проводов. Действует только при двухпроводном подключении.' };
  }
  const shape = (k, v, a = s()) => {
    const p = P[k];
    if (p.o) return (p.o().find((x) => x[0] === String(v)) || ['', '—'])[1];
    if (p.temp) return T(v, p.d, isDiff(a), a);
    if (p.d !== undefined) return F(v, p.d) + (p.u ? ' ' + p.u() : '');
    return v || '—';
  };
  const cur = (k) => (k in s().pend ? s().pend[k] : P[k].v(s()));
  const edit = (k, t) => btn('e:' + k, (t || P[k].t) + '<em>' + shape(k, cur(k)) + '</em>' + icon('pen', 15), 'list' + (k in s().pend ? ' edited' : ''));
  const wand = (t, k, v = '') => btn('m:' + k, t + '<em>' + v + '</em>' + icon('wand', 17), 'list');
  // Запись всего списка изменений: прибор принимает её целиком или отклоняет
  function send(pend) {
    const a = s(), patch = {}, own = {};
    for (const [k, v] of Object.entries(pend)) {
      if (P[k].ex) own[P[k].ex] = v === 'true' ? true : v === 'false' ? false : v;
      else for (const [f, x] of Object.entries(P[k].patch(v))) patch[f] = x && typeof x === 'object' ? { ...patch[f], ...x } : x;
    }
    if (a.lock) return { ok: false, why: 'HART Lock: прибор заблокирован, запись отклонена' };
    if (a.ex.wp && !(Object.keys(pend).length === 1 && 'wp' in pend)) return { ok: false, why: 'Write Protected: включена защита от записи' };
    if (Object.keys(patch).length) {
      const r = M.write(a, patch);
      if (!r.ok) return r;
    }
    Object.assign(a.ex, own);
    return { ok: true };
  }
  const guard = () => (s().lock ? 'Прибор заблокирован: HART Lock' : s().ex.wp ? 'Включена защита от записи' : '');

  // ---------- Методы: окна «сообщение — ответ — Next». d — ответы, шаг возвращает имя следующего или {err}
  // Шаг: {msg, u, o: [[значение, подпись]], inp: [подпись, значение, единица], live: [[подпись, переменная]], next(v, d), abort: false}
  const warn = (next) => ({ msg: LOOP_OUT, u: 'Это напоминание. Сам контур в ручной режим переводит оператор РСУ.', warn: true, next: () => next });
  const done = (msg, u, loop = true) => ({ msg, u, good: true, next: () => (loop ? 'back' : null) });
  const back = { msg: LOOP_IN, u: 'Сообщите оператору: контур можно вернуть в автоматический режим.', next: () => null };
  const fail = (d) => ({ msg: d.err, u: 'Прибор не принял запись. Настройка осталась прежней.', warn: true, next: () => null });
  const pickS = (next, msg = 'Select sensor') => ({ msg, o: () => [['1', 'Sensor 1'], ['2', 'Sensor 2']].filter(([k]) => s().s[k - 1].on), next: (v, d) => ((d.n = +v), next) });
  const put1 = (d, r, ok) => (r.ok ? ok : ((d.err = r.why), 'fail'));
  const near = (v, x, e) => Math.abs(v - x) <= e;
  const METHODS = {
    sensors: {
      t: 'Configure Sensors',
      start: () => 'warn',
      warn: warn('t1'),
      t1: { msg: 'Select Sensor 1 Type', u: 'Тип указан на бирке датчика или в опросном листе.', o: () => P.type1.o(), on: () => P.type1.v(s()), next: (v, d) => ((d.type1 = v), v === 'OFF' ? 't2' : 'w1') },
      w1: { msg: 'Select Sensor 1 Connection', u: 'Столько же проводов должно быть на клеммах 1–3.', o: () => P.wires1.o(), on: () => P.wires1.v(s()), next: (v, d) => ((d.wires1 = v), 't2') },
      t2: { msg: 'Select Sensor 2 Type', u: 'Not Used — второй вход не используется.', o: () => P.type2.o(), on: () => P.type2.v(s()), next: (v, d) => ((d.type2 = v), v === 'OFF' ? 'un' : 'w2') },
      w2: { msg: 'Select Sensor 2 Connection', u: 'Провода датчика 2 идут на клеммы 4–6.', o: () => P.wires2.o().slice(0, 2), on: () => P.wires2.v(s()), next: (v, d) => ((d.wires2 = v), 'un') },
      un: { msg: 'Select Engineering Units', o: () => P.unit.o(), on: () => s().unit, next: (v, d) => ((d.unit = v), put1(d, send({ ...d }), 'ok')) },
      ok: done('Sensor configuration complete', 'Сверьте показания датчиков с ожидаемой температурой.'),
    },
    hot: {
      t: 'Configure Hot Backup',
      start: () => (s().s.every((q) => q.on) ? 'warn' : 'one'),
      one: { msg: 'Hot Backup requires two sensors', u: 'Сначала включите и настройте оба датчика.', warn: true, next: () => null },
      warn: warn('on'),
      on: { msg: 'Hot Backup', u: 'При отказе датчика 1 выход без скачка переходит на датчик 2.', o: () => [['1', 'Enable'], ['0', 'Disable']], on: () => String(+s().backup), next: (v, d) => (v === '1' ? 'pv' : put1(d, locked(() => M.write(s(), { backup: false })), 'off')) },
      pv: { msg: 'Select Primary Variable', u: 'С Hot Backup переменной PV может быть только First Good или Average.', o: () => [['FIRST', VAR.FIRST], ['AVG', VAR.AVG]], next: (v, d) => put1(d, locked(() => M.write(s(), { pv: v, backup: true })), 'ok') },
      ok: done('Hot Backup is enabled', 'Обратно на датчик 1 прибор сам не вернётся: нужен сброс Hot Backup или перезапуск питания.'),
      off: done('Hot Backup is disabled', ''),
    },
    drift: {
      t: 'Configure Drift Alert',
      start: () => (s().s.every((q) => q.on) ? 'warn' : 'one'),
      one: { msg: 'Sensor Drift Alert requires two sensors', u: 'Сначала включите и настройте оба датчика.', warn: true, next: () => null },
      warn: warn('on'),
      on: { msg: 'Sensor Drift Alert Mode', u: 'Прибор сравнивает два датчика в одной точке.', o: () => [['1', 'Enable'], ['0', 'Disable']], on: () => String(+s().drift.on), next: (v, d) => (v === '1' ? 'lim' : put1(d, locked(() => M.write(s(), { drift: { on: false } })), 'off')) },
      lim: { msg: 'Enter Sensor Drift Alert Limit', u: 'Наибольшая допустимая разность датчиков. По листу настройки — больше 1 °C, обычно 3 °C.', inp: () => ['Limit', F(M.toUnit(s().drift.limit, s().unit, true), 1), uname()], next: (v, d) => ((d.limit = fromUnit(v, s().unit, true)), d.limit > 1 ? 'mode' : { err: 'Больше 1 °C' }) },
      mode: { msg: 'Select Sensor Drift Alert type', u: 'Warning — только сообщение по HART. Alarm — ток уходит на уровень аварии.', o: () => [['WARN', 'Warning'], ['ALARM', 'Alarm']], on: () => s().drift.mode, next: (v, d) => put1(d, locked(() => M.write(s(), { drift: { on: true, limit: d.limit, mode: v } })), 'ok') },
      ok: done('Sensor Drift Alert is enabled', ''),
      off: done('Sensor Drift Alert is disabled', ''),
    },
    levels: {
      t: 'Config Alarm/Sat Levels',
      start: () => 'warn',
      warn: warn('set'),
      set: { msg: 'Select Alarm and Saturation Levels', u: 'Rosemount: 3,75 / 21,75 и 3,9 / 20,5 мА. NAMUR: 3,6 / 21,0 и 3,8 / 20,5 мА.', o: () => [['ROSEMOUNT', 'Rosemount Standard'], ['NAMUR', 'NAMUR Standard']], next: (v, d) => put1(d, locked(() => M.write(s(), { levels: M.LEVELS[v] })), 'ok') },
      ok: done('Alarm and saturation levels are changed', 'Проверьте, что вход РСУ распознаёт эти уровни как отказ.'),
    },
    lock: {
      t: 'HART Lock',
      start: () => (s().lock ? 'un' : 'lk'),
      lk: { msg: 'Lock the device?', u: 'После блокировки прибор отклоняет все записи по HART и с местного индикатора.', o: () => [['1', 'Lock'], ['0', 'Cancel']], next: (v) => (v === '1' ? (M.write(s(), { lock: true }), 'locked') : null) },
      un: { msg: 'Unlock the device?', o: () => [['1', 'Unlock'], ['0', 'Cancel']], next: (v) => (v === '1' ? (M.write(s(), { lock: false }), 'free') : null) },
      locked: done('Device is locked', '', false),
      free: done('Device is unlocked', '', false),
    },
    cal: {
      t: 'Calibrate Sensors',
      start: () => (guard() ? 'no' : 'warn'),
      no: { msg: 'Write protected', u: 'Снимите защиту: Configure → Manual Setup → Security.', warn: true, next: () => null },
      warn: warn('n'),
      n: pickS('act', 'Select sensor to calibrate'),
      act: { msg: 'Are you using an active calibrator?', u: 'No — к клеммам подключён сам датчик или калибратор принимает импульсный ток. Yes — калибратору нужен постоянный ток.', o: () => [['0', 'No'], ['1', 'Yes']], next: (v) => ((s().ex.cal = v === '1'), 'kind') },
      kind: { msg: 'Select trim type', u: 'Одна точка сдвигает характеристику. Две точки исправляют сдвиг и наклон.', o: () => [['1', 'Single-Point Trim'], ['2', 'Two-Point Trim']], next: (v, d) => ((d.pts = +v), 'lo') },
      lo: { msg: (d) => (d.pts === 2 ? 'Apply lower temperature' : 'Apply temperature') + ', wait until the reading is stable', u: 'Датчик стоит в термостате рядом с эталонным термометром.', live: (d) => [['Sensor ' + d.n, 'tS' + d.n], ['Эталон', 'bath']], next: () => 'lov' },
      lov: { msg: 'Enter actual temperature', u: 'Вводят показание эталона, а не прибора.', live: (d) => [['Sensor ' + d.n, 'tS' + d.n], ['Эталон', 'bath']], inp: () => ['Lower Sensor Trim', '', uname()], next: (v, d) => ((d.lo = { read: s().f['S' + d.n], ref: fromUnit(v, s().unit) }), d.pts === 2 ? 'hi' : trim(d, [d.lo])) },
      hi: { msg: 'Apply upper temperature, wait until the reading is stable', u: 'Точки разносят шире рабочего диапазона или хотя бы на минимальную шкалу.', live: (d) => [['Sensor ' + d.n, 'tS' + d.n], ['Эталон', 'bath']], next: () => 'hiv' },
      hiv: { msg: 'Enter actual temperature', u: '', live: (d) => [['Sensor ' + d.n, 'tS' + d.n], ['Эталон', 'bath']], inp: () => ['Upper Sensor Trim', '', uname()], next: (v, d) => trim(d, [d.lo, { read: s().f['S' + d.n], ref: fromUnit(v, s().unit) }]) },
      ok: { ...done('Sensor trim successful', 'Сравните показание с эталоном ещё раз.'), live: (d) => [['Sensor ' + d.n, 'tS' + d.n], ['Эталон', 'bath']] },
    },
    recall: {
      t: 'Restore Factory Cal',
      start: () => (guard() ? 'no' : 'n'),
      no: { msg: 'Write protected', u: 'Снимите защиту: Configure → Manual Setup → Security.', warn: true, next: () => null },
      n: pickS('warn', 'Select sensor to restore factory calibration'),
      warn: warn('yes'),
      yes: { msg: 'Restore factory calibration?', u: 'Подстройка пользователя будет удалена.', o: () => [['1', 'Yes'], ['0', 'No']], next: (v, d) => (v === '1' ? put1(d, M.recallSensor(s(), d.n - 1), 'ok') : null) },
      ok: { ...done('Factory calibration restored', 'Проверьте показание по эталону.'), live: (d) => [['Sensor ' + d.n, 'tS' + d.n]] },
    },
    ao: {
      t: 'Analog Trim',
      start: () => (guard() ? 'no' : 'warn'),
      no: { msg: 'Write protected', u: 'Снимите защиту: Configure → Manual Setup → Security.', warn: true, next: () => null },
      warn: warn('ref'),
      ref: { msg: 'Connect reference meter', u: 'Образцовый миллиамперметр включают последовательно в петлю.', next: () => ((s().fix = 4), 'm4') },
      m4: { msg: 'Setting device output to 4 mA. Enter meter value', u: 'Впишите показание эталона, а не 4,000.', live: () => [['Эталонный миллиамперметр', 'meter']], inp: () => ['Meter value', '', 'mA'], next: (v, d) => (near(v, 4, 0.5) ? ((d.i4 = v), (s().fix = 20), 'm20') : { err: 'Показание должно быть около 4 мА' }) },
      m20: { msg: 'Setting device output to 20 mA. Enter meter value', live: () => [['Эталонный миллиамперметр', 'meter']], inp: () => ['Meter value', '', 'mA'], next: (v, d) => (near(v, 20, 0.5) ? put1(d, M.trimOutput(s(), d.i4, v), 'eq') : { err: 'Показание должно быть около 20 мА' }) },
      eq: { msg: (d) => 'Is device output ' + (d.eq ? '4' : '20') + '.000 mA equal to reference meter?', live: () => [['Эталонный миллиамперметр', 'meter']], o: () => [['1', 'Yes'], ['0', 'No']], next: (v, d) => (v === '0' ? ((d.eq = 0), (s().fix = 4), 'm4') : d.eq ? ((s().fix = null), 'ok') : ((d.eq = 1), (s().fix = 4), 'eq')) },
      ok: done('Analog trim successful', ''),
    },
    scaled: {
      t: 'Scaled Trim',
      start: () => (guard() ? 'no' : 'warn'),
      no: { msg: 'Write protected', u: 'Снимите защиту: Configure → Manual Setup → Security.', warn: true, next: () => null },
      warn: warn('lo'),
      lo: { msg: 'Enter scale low output value', u: 'Например, вольтметр на резисторе 250 Ом: 4 мА — это 1 В, 20 мА — 5 В.', inp: () => ['4 mA', '1', 'V'], next: (v, d) => ((d.a = v), 'hi') },
      hi: { msg: 'Enter scale high output value', inp: () => ['20 mA', '5', 'V'], next: (v, d) => (v > d.a ? ((d.b = v), 'ref') : { err: 'Больше нижнего значения' }) },
      ref: { msg: 'Connect reference meter', u: 'Вольтметр на резисторе 250 Ом.', next: () => ((s().fix = 4), 'm4') },
      m4: { msg: 'Setting device output to 4 mA. Enter meter value', live: () => [['Вольтметр на 250 Ом', 'volt']], inp: () => ['Meter value', '', 'V'], next: (v, d) => { const i = 4 + (16 * (v - d.a)) / (d.b - d.a); return near(i, 4, 0.5) ? ((d.i4 = i), (s().fix = 20), 'm20') : { err: 'Показание далеко от нижней точки' }; } },
      m20: { msg: 'Setting device output to 20 mA. Enter meter value', live: () => [['Вольтметр на 250 Ом', 'volt']], inp: () => ['Meter value', '', 'V'], next: (v, d) => { const i = 4 + (16 * (v - d.a)) / (d.b - d.a); if (!near(i, 20, 0.5)) return { err: 'Показание далеко от верхней точки' }; const r = M.trimOutput(s(), d.i4, i); s().fix = null; return put1(d, r, 'ok'); } },
      ok: done('Scaled trim successful', ''),
    },
    loop: {
      t: 'Perform Loop Test',
      start: () => 'warn',
      warn: warn('set'),
      set: { msg: 'Choose analog output level', u: 'Сверяйте показание РСУ или эталонного миллиамперметра.', live: () => [['Ток в петле', 'meter']], o: () => [['4', '4 mA'], ['20', '20 mA'], ['x', 'Other'], ['end', 'End']], next: (v) => (v === 'x' ? 'other' : v === 'end' ? ((s().fix = null), 'back') : ((s().fix = +v), 'fixed')) },
      other: { msg: 'Enter desired analog output', u: 'Промежуточная точка или уровень аварии: 3,5–23 мА.', inp: () => ['Output', '12', 'mA'], next: (v) => (v >= 3.5 && v <= 23 ? ((s().fix = v), 'fixed') : { err: '3,5–23 мА' }) },
      fixed: { msg: () => 'Field device output is fixed at ' + F(s().fix ?? 0, 3) + ' mA', u: 'Запишите ток в петле и показание РСУ, затем нажмите Next.', live: () => [['Ток в петле', 'meter']], next: () => 'set' },
    },
    sim: {
      t: 'Device Variables',
      start: () => 'warn',
      warn: warn('n'),
      n: pickS('val', 'Select variable to simulate'),
      val: { msg: (d) => 'Enter simulated value for Sensor ' + d.n, u: 'Проверяется весь путь: HART, расчёт PV и ток. Работает только в HART 7.', inp: () => ['Value', '150', uname()], next: (v, d) => ((s().sim[d.n - 1] = fromUnit(v, s().unit)), 'run') },
      run: { msg: (d) => 'Sensor ' + d.n + ' is simulated', u: 'Сверьте значение и ток в РСУ. Next завершает имитацию.', live: () => [['Primary Variable', 'pv'], ['Ток в петле', 'meter']], next: () => ((s().sim = [null, null]), 'back') },
    },
    reset: {
      t: 'Processor Reset',
      start: () => 'warn',
      warn: warn('yes'),
      yes: { msg: 'Reset the processor?', u: 'Прибор перезапустится, настройка сохранится. На время запуска ток уйдёт вниз.', o: () => [['1', 'Yes'], ['0', 'No']], next: (v) => (v === '1' ? (M.restart(s()), (s().ex.cal = false), 'run') : null) },
      run: { msg: 'Device is restarting', live: () => [['Прибор', 'boot'], ['Ток в петле', 'meter']], next: () => (mute() ? { err: mute() } : 'ok') },
      ok: done('Processor reset complete', 'Hot Backup снова работает с датчика 1, если тот исправен.'),
    },
    locate: {
      t: 'Locate Device',
      start: () => 'a',
      a: { msg: 'Locate device', u: 'По этой команде индикатор прибора показывает знак поиска. На этой таблетке индикатора нет.', next: () => null },
    },
  };
  for (const m of Object.values(METHODS)) ((m.back = back), (m.fail = fail));
  const locked = (f) => (guard() ? { ok: false, why: guard() } : f());
  const trim = (d, pts) => {
    const r = M.trimSensor(s(), d.n - 1, pts);
    return r.ok ? 'ok' : ((d.err = 'Calibration Error'), (d.no = r.why), 'fail');
  };
  const stepOf = (m) => { const x = METHODS[m.k][m.at]; return typeof x === 'function' ? x(m.d) : x; };
  const say = (x, d) => (typeof x === 'function' ? x(d) : x);
  function stopMethod() {
    const a = s();
    if (!a.m) return;
    a.fix = null;
    a.sim = [null, null];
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
    const x = stepOf(m), d = m.d, i = x.inp?.(d);
    return (
      '<div class="wizAsk' + (x.warn ? ' warn' : x.good ? ' success' : '') + '">' + say(x.msg, d) + '</div>' +
      (x.u || d.no ? note((m.at === 'fail' && d.no ? d.no + '. ' : '') + (say(x.u, d) || '')) : '') +
      (x.live ? x.live(d).map(([t, k]) => put(t, k)).join('') : '') +
      (x.o ? x.o().map(([k, t]) => btn('mo:' + k, t + '<em>' + (x.on?.() === k ? '✓' : '') + '</em>', 'list')).join('') : '') +
      form((i ? inpt(i[0], 'mv', i[1], i[2]) : '') + '<div class="wizKeys bare">' + btn('mx', 'Abort', 'soft') + (x.o ? '' : btn('mn', i ? 'Enter' : 'Next', 'act')) + '</div>')
    );
  };

  // ---------- Страницы меню
  const sens = (n) =>
    put('Sensor ' + n + ' Temp', 'tS' + n) + put('Sensor ' + n + ' Status', 'st' + n) + edit('type' + n) + edit('wires' + n) + edit('unit') + edit('damp' + n) + edit('sn' + n) +
    item('Sensor Limits', 'tlim' + n) + item('Sensor Matching-CVD', 'tcvd' + n, s().s[n - 1].cvd ? 'On' : 'Off') + edit('off' + n);
  const limits = (n) => {
    const q = M.TYPES[s().s[n - 1].type];
    return info('Sensor Type', TYPE[s().s[n - 1].type]) + info('Upper Sensor Limit', /mv|ohm/.test(q.kind) ? q.hi : T(q.hi, 0)) + info('Lower Sensor Limit', /mv|ohm/.test(q.kind) ? q.lo : T(q.lo, 0)) + info('Minimum Span', /mv|ohm/.test(q.kind) ? q.span : T(q.span, 0, true)) + note('Пределы и минимальная шкала — таблица 16 листа 00813-0100-4728.');
  };
  const cvd = (n) => {
    const c = s().s[n - 1].cvd || { R0: 100, alpha: 0.00385, delta: 1.4999, beta: 0.10863 };
    return note('Постоянные Каллендара — Ван Дюзена берут из свидетельства датчика. С ними прибор считает по кривой именно этого датчика.') +
      form(inpt('R0', 'cR0', c.R0, 'Ohm') + inpt('Alpha', 'cA', c.alpha) + inpt('Delta', 'cD', c.delta) + inpt('Beta', 'cB', c.beta) + act('Set CVD Coefficients', 'cvd:' + n) + (s().s[n - 1].cvd ? btn('cvd:0' + n, 'Disable', 'soft') : ''));
  };
  const calc = (k) => put(VAR[k], 't' + k) + info('Primary Variable', VAR[s().pv]) + (s().s.every((q) => q.on) ? '' : note('Нужны оба датчика. Включите вход: Manual Setup → Sensor 2.', 'warn')) + edit('pv', 'Primary Variable') +
    note({ DIFF: 'Разность: датчик 1 минус датчик 2.', AVG: 'Среднее двух датчиков. Если один откажет, без Hot Backup прибор уйдёт в аварию.', FIRST: 'Пока датчик 1 исправен, это его показание. При отказе прибор берёт датчик 2.' }[k]);
  const hotText = () => (s().backup ? (s().hot ? 'Active' : 'Enabled') : 'Disabled');
  const driftText = () => (s().drift.on ? 'Enabled' : 'Disabled');
  function body(k) {
    const a = s();
    switch (k) {
      case 'overview':
        return (
          '<div class="tilepair">' +
          btn('alerts', 'Device<b id="health"><span id="statIcon">' + icon('check') + '</span>' + h.live('status') + '</b>') +
          btn('comm', 'Communications<b>' + icon('link') + (a.ex.burst ? 'Burst' : 'Polled') + '</b>') +
          '</div><div class="dials">' +
          h.dial(VAR[a.pv].replace(' Temperature', ''), 1, uname(), M.toUnit(a.lrv, a.unit, isDiff()), M.toUnit(a.urv, a.unit, isDiff()), 'tpv') + h.dial('Analog Output', 2, 'mA', 4, 20, 'tao') +
          '</div>' + btn('more', 'More ' + icon('next', 17), 'more')
        );
      case 'more':
        return item('Active Alerts', 'alerts', h.live('status')) + put('Primary Variable', 'pv') + put('Sensor 1', 'tS1') + put('Sensor 2', 'tS2') + put('Analog Output Value', 'out') + info('Upper Range Value', T(a.urv, 2, isDiff())) + info('Lower Range Value', T(a.lrv, 2, isDiff())) + item('Device Information', 'id', a.tag);
      case 'id':
        return item('Identification', 'tident', a.tag) + item('Revisions', 'trev') + item('Alarm Type and Security', 'tats') + item('Options Ordered', 'topt') + item('Документация', 'help');
      case 'tident':
        return edit('tag') + edit('ltag') + info('Model', '644 Temperature Transmitter') + info('Electronics S/N', 'учебный') + edit('asm') + edit('date') + edit('desc') + edit('msg');
      case 'trev':
        return info('HART Universal Rev', a.hart) + info('Field Device', '9') + info('Hardware', a.hw) + info('Software', a.sw) + note('Учебный профиль. Дерево меню воспроизведено по РЭ, оригинальный DD не загружен.');
      case 'tats':
        return info('Alarm Direction', a.alarm === 'H' ? 'High' : 'Low') + levels() + info('Software Write Protect', a.ex.wp ? 'On' : 'Off') + info('Lock Status', a.lock ? 'Locked' : 'Unlocked') + info('Password Protection', 'Off');
      case 'topt':
        return info('Dual Sensor Option', 'Installed') + info('Hot BU and Sensor Drift', 'Installed') + info('T/C Diag & Min/Max', 'Installed');
      case 'comm':
        return info('Protocol', 'HART 7') + info('Communication', a.ex.burst ? 'Burst' : 'Polled') + info('Polling Address', a.poll) + (a.ex.burst ? note('Прибор сам передаёт сообщения. Перед настройкой Burst обычно выключают.') : '') + item('HART', 'thart') + item('Disconnect', 'disconnect');
      case 'config':
        return item('Guided Setup', 'guided') + item('Manual Setup', 'manual');
      case 'guided':
        return wand('Configure Sensors', 'sensors') + wand('Calibrate Sensors', 'cal') + item('Configure Device', 'tdev') + item('Configure Display', 'tdisp') + wand('Config Hot Backup', 'hot', hotText()) + wand('Config Drift Alert', 'drift', driftText()) + item('Diagnostics Suite', 'tproc');
      case 'manual':
        return (
          item('Sensor 1', 'ts1', shape('type1', P.type1.v(a))) + item('Sensor 2', 'ts2', shape('type2', P.type2.v(a))) + item('Calculated Output', 'tcalc') + item('Diagnostics', 'tdiag') +
          item('Analog Output', 'tao', h.live('out')) + item('Display', 'tdisp') + item('Device', 'tdev', a.tag) + item('HART', 'thart') + item('Security', 'tsec', a.lock ? 'Locked' : a.ex.wp ? 'Write Protected' : '')
        );
      case 'ts1': return sens(1);
      case 'ts2': return sens(2);
      case 'tlim1': return limits(1);
      case 'tlim2': return limits(2);
      case 'tcvd1': return cvd(1);
      case 'tcvd2': return cvd(2);
      case 'tcalc':
        return item('Differential Temperature', 'tdiff', h.live('tDIFF')) + item('First Good Temperature', 'tfirst', h.live('tFIRST')) + item('Average Temperature', 'tavg', h.live('tAVG'));
      case 'tdiff': return calc('DIFF');
      case 'tfirst': return calc('FIRST');
      case 'tavg': return calc('AVG');
      case 'tdiag':
        return item('Hot Backup', 'thot', hotText()) + item('Sensor Drift Alert', 'tdrift', driftText()) + item('Sensor and Process Diagnostics', 'tproc');
      case 'thot':
        return info('Hot Backup', hotText()) + info('Primary Variable', VAR[a.pv]) + put('Sensor 1', 'tS1') + put('Sensor 2', 'tS2') + wand('Configure Hot Backup', 'hot') + (a.hot ? form(act('Reset Hot Backup', 'hbreset')) + note('Сначала почините датчик 1. Без сброса прибор так и будет работать с датчика 2.', 'warn') : '');
      case 'tdrift':
        return info('Sensor Drift Alert', driftText()) + info('Limit', T(a.drift.limit, 1, true)) + info('Type', a.drift.mode === 'WARN' ? 'Warning' : 'Alarm') + put('Differential Temperature', 'tDIFF') + wand('Configure Drift Alert', 'drift');
      case 'tproc':
        return item('Thermocouple Diag Snsr 1', 'ttc') + item('Thermocouple Diag Snsr 2', 'ttc') + item('Min/Max Tracking', 'tmm', a.track.on ? 'Enabled' : 'Disabled');
      case 'ttc':
        return info('Diagnostic', 'Not Available') + note('Диагностика следит за сопротивлением цепи термопары. К обоим входам подключены термометры сопротивления.');
      case 'tao':
        return put('Analog Output Value', 'out') + put('Percent of Range', 'pct') + put('Primary Variable', 'pv') + item('PV Configuration', 'tpv', T(a.lrv, 0, isDiff()) + ' … ' + T(a.urv, 0, isDiff())) + item('Alarm/Sat Levels', 'talm', a.alarm === 'H' ? 'High' : 'Low') + item('Loop Test', 'sim');
      case 'tpv':
        return edit('pv') + edit('urv') + edit('lrv') + info('Minimum Span', T(M.TYPES[a.s[a.pv === 'S2' ? 1 : 0].type].span, 0, true)) + put('Primary Variable', 'pv') + put('Percent of Range', 'pct');
      case 'talm':
        return info('Alarm Direction', a.alarm === 'H' ? 'High' : 'Low') + edit('hiA') + edit('hiS') + edit('loS') + edit('loA') + wand('Config Alarm/Sat Levels', 'levels') + note('Направление аварии по HART не меняется. Его задаёт переключатель H / L на таблетке: Menu → Щупы на приборе.');
      case 'tdisp':
        return edit('dvar') + edit('ddec') + edit('dbar') + note('На этой таблетке индикатора нет. Настройка хранится в приборе и пригодится, когда индикатор поставят.');
      case 'tdev':
        return item('Device Information', 'tdinfo', a.tag) + edit('tunit') + edit('hold') + item('Noise Rejection', 'tnoise', a.hz + ' Hz');
      case 'tdinfo':
        return edit('tag') + edit('ltag') + edit('date') + edit('desc') + edit('msg') + edit('asm');
      case 'tnoise':
        return edit('hz') + edit('trans');
      case 'thart':
        return info('Polling Address', a.poll) + edit('poll', 'Change Polling Address') + info('HART Universal Rev', a.hart) + item('Change HART Rev', 'threv') + item('Burst Mode Config', 'tburst', a.ex.burst ? 'On' : 'Off') + item('Variable Mapping', 'tmap');
      case 'threv':
        return info('HART Universal Rev', a.hart) + note('Прибор умеет переходить с HART 7 на HART 5 для старых систем (РЭ, с. 96). На стенде переход не выполняется: в HART 5 нет длинного тега, блокировки HART и имитации датчика.');
      case 'tburst':
        return edit('burst') + edit('bcmd') + info('1st and Trigger Value', VAR[a.pv]) + info('Second Variable', VAR[a.map.SV]) + info('Third Variable', VAR[a.map.TV]) + info('Fourth Variable', VAR[a.map.QV]);
      case 'tmap':
        return edit('pv') + edit('SV') + edit('TV') + edit('QV') + note('PV идёт на 4–20 мА, остальные переменные РСУ читает по HART.');
      case 'tsec':
        return edit('wp') + wand('HART Lock', 'lock', a.lock ? 'Locked' : 'Unlocked') + info('Local Operator Interface', 'не установлен');
      case 'service':
        return item('Alerts', 'alerts', h.live('status')) + item('Variables', 'vars') + item('Trends', 'trend') + item('Maintenance', 'maint') + item('Simulate', 'sim');
      case 'alerts': {
        const all = alerts();
        if (a.boot > 0) return note('Прибор запускается.', 'warn') + put('Прибор', 'boot');
        const group = { fail: 'Failed', info: 'Advisory', maint: 'Maintenance (Fix Soon)' };
        return (
          (all.length
            ? Object.entries(group).map(([g, t]) => { const x = all.filter((y) => y.sev === g); return x.length ? '<div class="cap">' + t + '</div>' + x.map((y) => note('<b>' + y.t + '</b><br>' + y.why + ' ' + y.fix, 'warn')).join('') : ''; }).join('')
            : note('Good · No Active Alerts', 'success')) +
          put('Primary Variable', 'pv') + put('Analog Output Value', 'out') + (a.hot ? item('Hot Backup', 'thot', hotText()) : '') + item('Журнал', 'record')
        );
      }
      case 'vars':
        return put('Primary Variable · ' + VAR[a.pv], 'pv') + ['SV', 'TV', 'QV'].map((x) => put({ SV: 'Second', TV: 'Third', QV: 'Fourth' }[x] + ' Variable · ' + VAR[a.map[x]], x)).join('') + put('Analog Output', 'out') + put('Percent of Range', 'pct') + put('Sensor 1 Status', 'st1') + put('Sensor 2 Status', 'st2') + put('Вход 1', 'R1') + put('Вход 2', 'R2');
      case 'trend':
        return (
          put(VAR[a.tr], 't' + a.tr) + '<svg viewBox="0 0 360 140" style="background:#102641;width:100%"><path d="M0 8H360M0 68H360M0 128H360" stroke="#49627a"/><polyline id="plot" stroke="#54ddff" fill="none" stroke-width="2"/></svg>' +
          '<div class="pickrow"><div class="row wrap">' + ['S1', 'S2', 'DIFF', 'AVG', 'TERM', 'FIRST'].map((x) => btn('tr:' + x, { S1: 'Sensor 1', S2: 'Sensor 2', DIFF: 'Differential', AVG: 'Average', TERM: 'Terminal', FIRST: 'First Good' }[x], a.tr === x ? 'on' : '')).join('') + '</div></div>' +
          note('Шкала ' + (a.tr === 'DIFF' ? '−10…10 °C' : T(a.lrv, 0) + ' … ' + T(a.urv, 0)) + ', последние 12 с.')
        );
      case 'maint':
        return item('Thermocouple Diag Snsr 1', 'ttc') + item('Thermocouple Diag Snsr 2', 'ttc') + item('Min/Max Tracking', 'tmm') + item('Sensor Calibration', 'tcal') + item('Analog Calibration', 'taoc') + item('Reset/Restore', 'treset');
      case 'tmm':
        return edit('mm') + ['S1', 'S2', 'DIFF', 'TERM'].map((x, j) => info('Parameter ' + (j + 1) + ' · ' + VAR[x], h.live('min' + x) + '<br>' + h.live('max' + x))).join('') + form(act('Reset All Min/Max Values', 'mmreset'));
      case 'tcal':
        return wand('Calibrate Sensors', 'cal') + wand('Restore Factory Cal', 'recall') + [1, 2].map((n) => put('Sensor ' + n, 'tS' + n) + info('Подстройка датчика ' + n, trimText(a.s[n - 1].trim))).join('') + item('Active Calibrator', 'actcal', a.ex.cal ? 'Enabled' : 'Disabled') + note('Режим Active Calibrator сбрасывается при перезапуске питания.');
      case 'taoc':
        return wand('Analog Trim', 'ao') + wand('Scaled Trim', 'scaled') + put('Analog Output Value', 'out') + put('Эталонный миллиамперметр', 'meter');
      case 'treset':
        return wand('Processor Reset', 'reset') + wand('Locate Device', 'locate');
      case 'sim':
        return wand('Perform Loop Test', 'loop') + wand('Device Variables', 'sim');
      case 'tedit': {
        const p = P[a.edit], v = cur(a.edit);
        if (p.o) return (p.hint ? note(p.hint) : '') + p.o().map(([x, t]) => btn('o:' + x, t + '<em>' + (String(v) === x ? '✓' : '') + '</em>', 'list')).join('');
        const shown = p.temp ? +F(M.toUnit(v, a.unit, isDiff()), 2) : v;
        return (p.hint ? note(p.hint) : '') + form(
          (p.d !== undefined
            ? inpt(p.t, 'tv', shown, p.u?.() || '')
            : '<label>' + p.t + '<input id="tv" autocomplete="off" maxlength="' + p.n + '" value="' + String(v).replace(/"/g, '&quot;') + '"></label>') +
            '<div class="wizKeys bare">' + btn('back', 'Cancel', 'soft') + btn('tok', 'OK', 'act') + '</div>',
        );
      }
      case 'tsend': {
        const keys = Object.keys(a.pend);
        return (
          (a.no ? note('<b>Device rejected the change.</b><br>' + a.no, 'warn') : keys.some((x) => P[x].loop) ? note(LOOP_OUT, 'warn') : '') +
          keys.map((x) => info(P[x].t, shape(x, P[x].v(a)) + ' → <b>' + shape(x, a.pend[x]) + '</b>')).join('') +
          form('<div class="wizKeys three">' + btn('sdrop', 'Discard', 'soft') + btn('back', 'Cancel', 'soft') + btn('sgo', 'Send', 'act') + '</div>')
        );
      }
      case 'method':
        return screen();
    }
    return null;
  }
  const levels = () => { const L = s().levels; return info('High Saturation', F(L.hiS) + ' mA') + info('Low Saturation', F(L.loS) + ' mA') + info('High Alarm', F(L.hiA) + ' mA') + info('Low Alarm', F(L.loA) + ' mA'); };
  const trimText = (t) => (near(t.z, 0, 1e-6) && near(t.g, 1, 1e-9) ? 'заводская' : (t.z >= 0 ? '+' : '−') + ru(Math.abs(t.z)) + ' °C, × ' + ru(t.g, 4));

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
      const p = P[a.edit];
      let v = k === 'tok' ? (p.d !== undefined ? number('tv') : document.getElementById('tv').value.trim()) : k.slice(2);
      if (k === 'tok') {
        if (p.d !== undefined && !isFinite(v)) return bad('Введите число'), true;
        if (p.up) v = v.toUpperCase();
        const no = p.ok?.(v);
        if (no) return bad(no), true;
        if (p.temp) v = fromUnit(v, a.unit, isDiff());
      }
      if (String(v) === String(p.v(a))) delete a.pend[a.edit];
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
      const names = Object.keys(a.pend).map((x) => P[x].t + ' · ' + shape(x, a.pend[x])), r = send(a.pend);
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
      const no = go(x.next(v, a.m.d));
      if (no) return bad(no), true;
    } else if (k === 'hbreset') {
      M.resetBackup(a);
      h.log('Hot Backup · сброс');
      h.toast(a.hot ? 'Датчик 1 всё ещё неисправен' : 'Hot Backup сброшен, работает датчик 1');
    } else if (k === 'mmreset') {
      a.track.min = {};
      a.track.max = {};
      h.toast('Минимумы и максимумы сброшены');
    } else if (k === 'actcal') a.ex.cal = !a.ex.cal;
    else if (k.startsWith('tr:')) {
      a.tr = k.slice(3);
      a.hist = [];
    } else if (k.startsWith('cvd:')) {
      const off = k[4] === '0', n = +k.slice(-1), c = { R0: number('cR0'), alpha: number('cA'), delta: number('cD'), beta: number('cB') };
      if (!off && !(c.R0 > 5 && c.R0 < 2100 && c.alpha > 0.003 && c.alpha < 0.007 && Math.abs(c.delta) < 5 && Math.abs(c.beta) < 2)) return bad('Проверьте постоянные'), true;
      const r = locked(() => M.write(a, { ['s' + n]: { cvd: off ? null : c } }));
      if (!r.ok) return bad(r.why), true;
      h.toast(off ? 'Согласование выключено' : 'Постоянные записаны');
      a.stack.pop();
    } else return false;
    h.render();
    return true;
  }
  function paint() {
    const a = s(), d = isDiff();
    h.needle(1, M.toUnit(pvn(a) ?? a.lrv, a.unit, d), M.toUnit(a.lrv, a.unit, d), M.toUnit(a.urv, a.unit, d), 1);
    h.needle(2, digital(a), 4, 20, 2);
    if (pvn(a) == null) { const e = document.getElementById('num1'); if (e) e.textContent = '—'; }
  }
  // ---------- Отказы стенда
  const FAULTS = [
    ['s1open', 'Обрыв датчика 1', 0, 'open'], ['s1short', 'Замыкание датчика 1', 0, 'short'], ['s1comp', 'Обрыв компенсационного провода датчика 1', 0, 'comp'],
    ['s2open', 'Обрыв датчика 2', 1, 'open'], ['s2drift', 'Уход датчика 2 на 6 °C', 1, 'drift'],
  ];
  const faults = () => {
    const a = s();
    return [
      ...FAULTS.map(([k, t, n, f]) => [k, t, a.s[n].fault === f]),
      ['s1err', 'Датчик 1 завышает на 1,5 °C', a.s[0].real.R0 !== 100],
      ['dac', 'Погрешность токового выхода', a.dac.z !== 0],
      ['bench', 'Датчики в калибраторе температуры (время сжато)', a.bench],
    ];
  };
  function fault(k) {
    const a = s(), f = FAULTS.find((x) => x[0] === k);
    if (f) M.setFault(a, f[2], a.s[f[2]].fault === f[3] ? null : f[3]);
    else if (k === 's1err') a.s[0].real.R0 = a.s[0].real.R0 === 100 ? 100.42 : 100;
    else if (k === 'dac') a.dac = a.dac.z ? { z: 0, g: 1 } : { z: 0.08, g: 0.994 };
    else if (k === 'bench') a.bench = !a.bench;
  }
  // Схема прибора, когда нет WebGL
  function scheme(a) {
    const r = read(a), i = h.loop().i;
    const probe = (x, n) => '<path d="M' + x + ' 112v66" stroke="' + (a.s[n - 1].on ? (a.raw[n - 1].bad ? '#e2533f' : '#ffac46') : '#7c8892') + '" stroke-width="5" stroke-linecap="round"/><text x="' + (n === 1 ? 118 : 242) + '" y="170">T' + n + ' ' + T(r['S' + n], 1) + '</text>';
    return '<svg width="100%" height="100%" viewBox="0 0 360 200" xmlns="http://www.w3.org/2000/svg"><g stroke-width="2" stroke="var(--steel)" fill="var(--steel2)"><path d="M60 178h240v14H60z"/><path d="M164 96h32v88h-32z" fill="var(--panel)"/><path d="M150 84h60v14h-60z"/><path d="M124 58a56 30 0 0 1 112 0v28H124z" fill="#4b82b5"/><path d="M112 40a68 22 0 0 1 136 0l-6 18H118z" fill="#5c93c5"/><path d="M236 76h34v-6" fill="none" stroke="#4ccf99"/></g><g font-family="Arial" font-size="13" fill="var(--ink)" text-anchor="middle">' + probe(174, 1) + probe(186, 2) + '<text x="180" y="76" fill="#fff" font-weight="bold">' + T(pvn(a), 1, isDiff()) + '</text><text x="298" y="68">' + ru(i) + ' мА</text><text x="268" y="18">Схема 2D</text></g></svg>';
  }
  // ---------- 3D: прибор целиком и «таблетка» крупным планом для щупов. Рисует core/temp/parts.js
  const D3 = typeof TempParts !== 'undefined';
  if (D3) {
    const spec = TrexHookup.specs[644], at = { plus: 'clipPlus', minus: 'clipMinus' };
    for (const p of spec.pins) p.at = TempParts.POINTS[at[p.id] || +p.id.slice(1)];
  }
  const face = (c) => {
    const q = TempParts.puck({ label: { tag: '10-TT-105', range: '0…300 °C', model: '644', version: '1.1.2' } });
    c.mount(q.group, [0, 0, 0], [0, 0, 0]);
    let was = null;
    return {
      height: 0.072, center: 0, spread: 1, rise: 0, side: 1, elevation: 0.16, azimuth: () => 0, calls: [],
      key: (a) => a.alarm,
      update(a) {
        if (was !== a.alarm) q.dip((was = a.alarm) === 'H');
        return true;
      },
    };
  };
  const canvasEvents = { 'temp:lid': 'lid', 'temp:dip': 'dip' };
  if (typeof document !== 'undefined') for (const n in canvasEvents) document.addEventListener(n, () => h.press(canvasEvents[n]));
  // Крышка головки и переключатель аварии — действия руками, прибор может быть и без связи
  let turned = 0;
  function touch(k) {
    const a = s();
    if (k === 'lid') {
      a.lid = !a.lid;
      turned = a.lid ? performance.now() : 0;
      h.toast(a.lid ? 'Крышка снята' : 'Крышка закрыта и затянута до упора');
    } else if (k === 'dip') {
      a.alarm = a.alarm === 'H' ? 'L' : 'H';
      h.log('Переключатель аварии · ' + a.alarm);
      h.toast(a.alarm === 'H' ? 'Авария вверх (H)' : 'Авария вниз (L)');
    } else return false;
    h.render(true);
    return true;
  }
  return {
    // Клеммник вплотную показываем, когда крышка в 3D уже снята
    touch, lid: () => s().lid, closed: () => !s().lid || performance.now() - turned < 1100, dip: () => s().alarm, cup: D3 ? 'puck' : '', face: D3 ? face : null, build: D3 ? () => TempParts.build : undefined,
    key: '644', name: 'Rosemount 644', short: '644', icon: 'tt', iconPath: 'M7 2h10v6H7zM9 8h6v3H9zM11 11v9a1 1 0 0 0 2 0v-9M4 4h3M4 6h3',
    init, advance, body, action, paint, vals, status, faults, fault, scheme, mute, start: () => M.step(s(), 6),
    output: digital,
    current: (a) => read(a).mA,
    hist(a) {
      const v = a.f[a.tr];
      if (v == null) return 0;
      return a.tr === 'DIFF' ? v + 10 : (20 * (v - a.lrv)) / (a.urv - a.lrv);
    },
    view: () => (pvn(s()) == null ? '---|' : F(M.toUnit(pvn(s()), s().unit, isDiff()), 1) + '|' + uname()),
    changed: () => Object.keys(s().pend).length > 0,
    offline: () => { stopMethod(); s().pend = {}; s().no = ''; },
    sign: (a) => alerts(a).map((x) => x.code + x.sev).join() + (a.boot > 0),
    title: (k) => (k === 'method' ? METHODS[s().m?.k]?.t : k === 'tedit' ? P[s().edit]?.t : { trend: 'Trends', sim: 'Simulate', alerts: 'Active Alerts' }[k]),
    rig: { kind: 'Температура', name: 'Температура процесса', min: -50, max: 400, step: 1, unit: '°C', value: () => s().T, set: (v) => (s().T = v) },
    pages: {
      tident: 'Identification', trev: 'Revisions', tats: 'Alarm Type and Security', topt: 'Options Ordered', ts1: 'Sensor 1', ts2: 'Sensor 2', tlim1: 'Sensor 1 Limits', tlim2: 'Sensor 2 Limits', tcvd1: 'Sensor Matching-CVD', tcvd2: 'Sensor Matching-CVD',
      tcalc: 'Calculated Output', tdiff: 'Differential Temperature', tfirst: 'First Good Temperature', tavg: 'Average Temperature', tdiag: 'Diagnostics', thot: 'Hot Backup', tdrift: 'Sensor Drift Alert', tproc: 'Sensor and Process Diag', ttc: 'Thermocouple Diag',
      tao: 'Analog Output', tpv: 'PV Configuration', talm: 'Alarm/Sat Levels', tdisp: 'Display', tdev: 'Device', tdinfo: 'Device Information', tnoise: 'Noise Rejection', thart: 'HART', threv: 'Change HART Rev', tburst: 'Burst Mode Config', tmap: 'Variable Mapping', tsec: 'Security',
      tmm: 'Min/Max Tracking', tcal: 'Sensor Calibration', taoc: 'Analog Calibration', treset: 'Reset/Restore', tedit: 'Edit', tsend: 'Send to Device', method: 'Method',
    },
    hints: {
      tident: 'Обозначение и заводские номера', trev: 'Версии HART, платы и программы', tats: 'Уровни аварии и защита', topt: 'Заказанные опции', ts1: 'Датчик 1: тип, провода, единицы, демпфирование', ts2: 'Датчик 2: тип, провода, включение и выключение', tcalc: 'Расчётные переменные: разность, среднее, первый исправный',
      tdiag: 'Резерв датчика, контроль дрейфа, диагностика', thot: 'Горячий резерв датчика', tdrift: 'Контроль расхождения датчиков', tproc: 'Диагностика датчика и процесса', tao: 'Токовый выход, диапазон, уровни аварии', tpv: 'Переменная PV и диапазон 4–20 мА', talm: 'Уровни аварии и насыщения', tdisp: 'Индикатор', tdev: 'Тег, фильтры, задержка обрыва',
      tdinfo: 'Тег, описание, сообщение, дата', tnoise: 'Подавление помех', thart: 'Адрес, Burst, переменные HART', tburst: 'Самостоятельная передача сообщений', tmap: 'Какие величины передаются как PV, SV, TV, QV', tsec: 'Защита от записи и блокировка', tmm: 'Минимумы и максимумы температур', tcal: 'Подстройка датчиков', taoc: 'Подстройка токового выхода', treset: 'Перезапуск и поиск прибора',
      'e:type1': 'Тип датчика 1', 'e:type2': 'Тип датчика 2', 'e:wires1': 'Число проводов датчика 1', 'e:wires2': 'Число проводов датчика 2', 'e:damp1': 'Время демпфирования', 'e:damp2': 'Время демпфирования', 'e:off1': 'Поправка на сопротивление двух проводов', 'e:off2': 'Поправка на сопротивление двух проводов', 'e:unit': 'Единицы измерения', 'e:pv': 'Что управляет током 4–20 мА', 'e:lrv': 'Температура для 4 мА', 'e:urv': 'Температура для 20 мА',
      'e:hold': 'Задержка аварии при обрыве', 'e:hz': 'Фильтр частоты сети', 'e:trans': 'Фильтр кратковременных помех', 'e:tag': 'Короткий тег, 8 знаков', 'e:ltag': 'Длинный тег, 32 знака', 'e:wp': 'Программная защита от записи', 'e:poll': 'Адрес опроса HART',
      'm:sensors': 'Пошаговая настройка датчиков', 'm:cal': 'Подстройка датчика по эталону', 'm:hot': 'Настройка горячего резерва', 'm:drift': 'Настройка контроля дрейфа', 'm:levels': 'Выбор уровней аварии', 'm:lock': 'Блокировка записи по HART', 'm:recall': 'Вернуть заводскую калибровку', 'm:ao': 'Подстройка выхода по миллиамперметру', 'm:scaled': 'Подстройка выхода по другой шкале', 'm:loop': 'Проверка контура заданным током', 'm:sim': 'Имитация показания датчика', 'm:reset': 'Перезапуск процессора', 'm:locate': 'Найти прибор', snd: 'Записать изменения в прибор',
    },
  };
}
if (typeof module !== 'undefined') module.exports = Trex644;
